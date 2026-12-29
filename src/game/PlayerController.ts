import * as THREE from 'three';
import { WORLD_RADIUS } from './terrain';
import { RapierCharacterPhysics } from './RapierCharacterPhysics';
import { PLAYER_GROUND_OFFSET, PLAYER_GROUND_CLEARANCE, PLAYER_STANDING_HEIGHT, PLAYER_CAMERA_FOCUS_OFFSET, PLAYER_SUPPORT_PROBE } from './playerBounds';

export interface PlayerBumpEvent {
  x: number;
  z: number;
  directionX: number;
  directionZ: number;
}

export class PlayerController {
  private readonly keys = new Set<string>();
  private readonly position = new THREE.Vector3();
  private readonly horizontalVelocity = new THREE.Vector2();
  private grounded = true;
  private readonly lastSafePosition = new THREE.Vector3();
  private stableGroundSeconds = 0;
  private fallRecoveryEvent = false;
  private bumpEvent: PlayerBumpEvent | null = null;
  private wasHorizontallyBlocked = false;
  private readonly horizontalContactNormal = new THREE.Vector2();
  private readonly horizontalContactNormals: THREE.Vector2[] = [];
  private readonly contactProjectionScratch = new THREE.Vector2();
  private hasHorizontalContact = false;
  private moveX = 0;
  private moveY = 0;
  private yaw = 0.4;
  private pitch = -0.18;
  private verticalVelocity = 0;
  private flying = false;
  private flightEnergy = 100;
  private descendHeld = false;
  private jumpQueued = false;
  private jumpEvent = false;
  private glideHeld = false;
  private gliding = false;
  private moving = false;
  private paused = false;
  private firstPersonView = false;
  private lookPointer: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private readonly previousPosition = new THREE.Vector3();
  private readonly renderPosition = new THREE.Vector3();
  private readonly fixedStepSeconds = 1 / 60;
  private readonly maximumSubSteps = 6;
  private simulationAccumulator = 0;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    private readonly surfaceHeight: (x: number, z: number) => number,
    private readonly isBlocked: (x: number, z: number, feetY: number) => boolean = () => false,
    private readonly physics?: RapierCharacterPhysics,
  ) {
    this.position.set(0, this.surfaceHeight(0, 0) + PLAYER_STANDING_HEIGHT, 0);
    this.lastSafePosition.copy(this.position);
    this.previousPosition.copy(this.position);
    this.renderPosition.copy(this.position);
    this.camera.rotation.order = 'YXZ';
    this.bindEvents();
    this.syncCamera();
  }

  get isGliding(): boolean {
    return this.gliding;
  }

  get isFirstPersonView():boolean {
    return this.firstPersonView;
  }

  setFirstPersonView(enabled:boolean):void {
    if(this.firstPersonView===enabled) return;
    this.firstPersonView=enabled;
    this.clampPitch();
    this.syncCamera(this.renderPosition);
  }

  get isFlying(): boolean {
    return this.flying;
  }

  get flightEnergyPercent(): number {
    return Math.round(this.flightEnergy);
  }

  get isMoving(): boolean {
    return this.moving;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', event => {
      if (this.paused) return;
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
      this.keys.add(key);
      if (key === 'r' && !event.repeat) this.toggleFlight();
      if (key === ' ' && !event.repeat && !this.flying) this.jumpQueued = true;
    });
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    const clearInput = () => {
      this.keys.clear();
      this.jumpQueued = false;
      this.glideHeld = false;
      this.descendHeld = false;
      this.lookPointer = null;
      this.moveX = 0;
      this.moveY = 0;
    };
    window.addEventListener('blur', clearInput);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearInput();
    });
    document.addEventListener('mousemove', event => {
      if (this.paused || document.pointerLockElement !== this.canvas) return;
      this.yaw -= event.movementX * 0.0022;
      this.pitch -= event.movementY * 0.0022;
      this.clampPitch();
      this.syncCamera();
    });
    this.canvas.addEventListener('pointerdown', event => {
      if (this.paused) return;
      if (event.pointerType === 'mouse') {
        if (document.pointerLockElement !== this.canvas) void this.canvas.requestPointerLock?.();
        return;
      }
      if (this.lookPointer !== null) return;
      event.preventDefault();
      this.lookPointer = event.pointerId;
      this.lastTouchX = event.clientX;
      this.lastTouchY = event.clientY;
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch {
        // Window-level pointer tracking remains available on Android WebViews.
      }
    });
    window.addEventListener('pointermove', event => {
      if (event.pointerId !== this.lookPointer || event.pointerType === 'mouse') return;
      event.preventDefault();
      const dx = event.clientX - this.lastTouchX;
      const dy = event.clientY - this.lastTouchY;
      this.lastTouchX = event.clientX;
      this.lastTouchY = event.clientY;
      this.yaw -= dx * 0.004;
      this.pitch -= dy * 0.004;
      this.clampPitch();
      this.syncCamera();
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId === this.lookPointer) this.lookPointer = null;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    this.canvas.addEventListener('lostpointercapture', release);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.jumpQueued = false;
      this.horizontalVelocity.set(0, 0);
      this.moveX = 0;
      this.moveY = 0;
      this.glideHeld = false;
      this.descendHeld = false;
      this.moving = false;
      this.wasHorizontallyBlocked = false;
      this.hasHorizontalContact = false;
      this.horizontalContactNormals.length = 0;
      this.horizontalContactNormal.set(0, 0);
      this.bumpEvent = null;
    }
    this.simulationAccumulator = 0;
    this.previousPosition.copy(this.position);
    this.renderPosition.copy(this.position);
    this.syncCamera(this.renderPosition);
  }

  setJoystick(x: number, y: number): void {
    this.moveX = THREE.MathUtils.clamp(x, -1, 1);
    this.moveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  requestJump(): void {
    if (!this.flying) this.jumpQueued = true;
  }

  /** Toggles powered flight. Holding the jump/glide input provides lift; C or the
   * touch descend control adds downward thrust. Releasing lift gives a gentle descent. */
  toggleFlight(): boolean {
    if (this.paused) return false;
    if (this.flying) {
      this.flying = false;
      this.gliding = false;
      return false;
    }
    if (this.flightEnergy < 18) return false;

    const floor = this.surfaceHeight(this.position.x, this.position.z) + PLAYER_STANDING_HEIGHT;
    const onGround = this.physics ? this.grounded : this.position.y <= floor + 0.04 && this.verticalVelocity <= 0;
    this.flying = true;
    this.gliding = false;
    this.jumpQueued = false;
    this.verticalVelocity = onGround ? 5.4 : Math.max(this.verticalVelocity, 1.8);
    this.grounded = false;
    this.jumpEvent = onGround;
    return true;
  }

  consumeJumpEvent(): boolean {
    const jumped = this.jumpEvent;
    this.jumpEvent = false;
    return jumped;
  }

  consumeFallRecoveryEvent(): boolean {
    const recovered = this.fallRecoveryEvent;
    this.fallRecoveryEvent = false;
    return recovered;
  }

  consumeBumpEvent(): PlayerBumpEvent | null {
    const event = this.bumpEvent;
    this.bumpEvent = null;
    return event;
  }

  setGlideHeld(held: boolean): void {
    this.glideHeld = held;
  }

  setDescendHeld(held: boolean): void {
    this.descendHeld = held;
  }

  update(deltaSeconds: number): void {
    if (this.paused) return;
    const elapsed = Math.min(Math.max(deltaSeconds, 0), this.fixedStepSeconds * this.maximumSubSteps);
    if (elapsed <= 0) return;

    // Simulate movement at a stable rate. Rendering can run at 30, 60, 90 or 120 Hz
    // without changing collision resolution or gravity integration.
    this.simulationAccumulator = Math.min(
      this.simulationAccumulator + elapsed,
      this.fixedStepSeconds * this.maximumSubSteps,
    );
    let steps = 0;
    while (this.simulationAccumulator + 1e-9 >= this.fixedStepSeconds && steps < this.maximumSubSteps) {
      this.previousPosition.copy(this.position);
      this.simulateFixedStep(this.fixedStepSeconds);
      this.simulationAccumulator -= this.fixedStepSeconds;
      steps += 1;
    }

    const alpha = THREE.MathUtils.clamp(this.simulationAccumulator / this.fixedStepSeconds, 0, 1);
    this.renderPosition.lerpVectors(this.previousPosition, this.position, alpha);
    this.syncCamera(this.renderPosition);
  }

  /** Projects a requested horizontal velocity onto the cone allowed by all
   * active contact planes. This avoids alternating wall normals at voxel corners. */
  private constrainVelocityToContactNormals(velocity: THREE.Vector2): void {
    if (this.horizontalContactNormals.length === 0) return;
    const originalX = velocity.x;
    const originalZ = velocity.y;
    const isFeasible = (x: number, z: number): boolean => {
      for (const normal of this.horizontalContactNormals) {
        if (x * normal.x + z * normal.y > 1e-5) return false;
      }
      return true;
    };
    if (isFeasible(originalX, originalZ)) return;

    // Zero is always feasible; test the orthogonal projection onto each contact
    // boundary and keep the closest candidate that also satisfies every other
    // boundary. In 2D this is the exact projection onto the feasible cone.
    let bestX = 0;
    let bestZ = 0;
    let bestDistanceSquared = originalX * originalX + originalZ * originalZ;
    for (const normal of this.horizontalContactNormals) {
      const intoSurface = originalX * normal.x + originalZ * normal.y;
      if (intoSurface <= 0) continue;
      const candidateX = originalX - normal.x * intoSurface;
      const candidateZ = originalZ - normal.y * intoSurface;
      if (!isFeasible(candidateX, candidateZ)) continue;
      const distanceSquared = (candidateX - originalX) ** 2 + (candidateZ - originalZ) ** 2;
      if (distanceSquared < bestDistanceSquared) {
        bestX = candidateX;
        bestZ = candidateZ;
        bestDistanceSquared = distanceSquared;
      }
    }
    velocity.set(bestX, bestZ);
  }

  private simulateFixedStep(dt: number): void {
    const forward = THREE.MathUtils.clamp(
      Number(this.keys.has('w') || this.keys.has('arrowup'))
        - Number(this.keys.has('s') || this.keys.has('arrowdown')) + this.moveY,
      -1, 1,
    );
    const side = THREE.MathUtils.clamp(
      Number(this.keys.has('d') || this.keys.has('arrowright'))
        - Number(this.keys.has('a') || this.keys.has('arrowleft')) + this.moveX,
      -1, 1,
    );

    const floor = this.surfaceHeight(this.position.x, this.position.z) + PLAYER_STANDING_HEIGHT;
    const terrainGrounded = this.position.y <= floor + 0.04 && this.verticalVelocity <= 0;
    const supportedByBlock = this.verticalVelocity <= 0
      && this.isBlocked(
        this.position.x,
        this.position.z,
        this.position.y - PLAYER_GROUND_OFFSET - PLAYER_SUPPORT_PROBE,
      );
    const wasGrounded = this.physics ? this.grounded : terrainGrounded || supportedByBlock;
    const jumpStarted = this.jumpQueued && wasGrounded;
    if (jumpStarted) {
      this.verticalVelocity = 6.2;
      this.jumpEvent = true;
    }
    this.jumpQueued = false;

    const glideForward = this.gliding ? (forward >= 0 ? Math.max(forward, 0.55) : forward * 0.45) : forward;
    const travelLength = Math.hypot(glideForward, side);
    this.moving = travelLength > 0.01;
    let desiredMoveX = 0;
    let desiredMoveZ = 0;
    if (this.moving) {
      const f = glideForward / Math.max(1, travelLength);
      const s = side / Math.max(1, travelLength);
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      const speed = this.flying ? 7.2 : this.gliding ? 5.6 : this.keys.has('shift') ? 6.8 : 4.6;
      desiredMoveX = (-sin * f + cos * s) * speed * dt;
      desiredMoveZ = (-cos * f - sin * s) * speed * dt;
    }

    if (this.physics) {
      const response = this.moving ? 13 : 19;
      let targetVelocityX = desiredMoveX / dt;
      let targetVelocityZ = desiredMoveZ / dt;
      if (this.hasHorizontalContact) {
        if (travelLength <= 0.01) {
          this.horizontalContactNormals.length = 0;
        } else {
          for (let index = this.horizontalContactNormals.length - 1; index >= 0; index -= 1) {
            const normal = this.horizontalContactNormals[index]!;
            const requestedIntoContact = targetVelocityX * normal.x + targetVelocityZ * normal.y;
            if (requestedIntoContact < -0.15) this.horizontalContactNormals.splice(index, 1);
          }
          this.contactProjectionScratch.set(targetVelocityX, targetVelocityZ);
          this.constrainVelocityToContactNormals(this.contactProjectionScratch);
          targetVelocityX = this.contactProjectionScratch.x;
          targetVelocityZ = this.contactProjectionScratch.y;
        }
        this.hasHorizontalContact = this.horizontalContactNormals.length > 0;
        this.horizontalContactNormal.copy(this.horizontalContactNormals[0] ?? new THREE.Vector2());
      }
      this.horizontalVelocity.x = THREE.MathUtils.damp(this.horizontalVelocity.x, targetVelocityX, response, dt);
      this.horizontalVelocity.y = THREE.MathUtils.damp(this.horizontalVelocity.y, targetVelocityZ, response, dt);
      desiredMoveX = this.horizontalVelocity.x * dt;
      desiredMoveZ = this.horizontalVelocity.y * dt;
    } else if (this.moving) {
      const oldGround = this.surfaceHeight(this.position.x, this.position.z);
      const maxStep = jumpStarted ? 2.1 : 1.1;
      const playerFeet = this.position.y - PLAYER_GROUND_OFFSET;
      const substepCount = Math.max(1, Math.ceil(Math.max(Math.abs(desiredMoveX), Math.abs(desiredMoveZ)) / 0.045));
      const stepX = desiredMoveX / substepCount;
      const stepZ = desiredMoveZ / substepCount;
      for (let step = 0; step < substepCount; step += 1) {
        const nextX = THREE.MathUtils.clamp(this.position.x + stepX, -WORLD_RADIUS + 1, WORLD_RADIUS - 1);
        const xGround = this.surfaceHeight(nextX, this.position.z);
        const xFeet = terrainGrounded && !jumpStarted ? xGround + PLAYER_GROUND_CLEARANCE : playerFeet;
        if (Math.abs(xGround - oldGround) > maxStep || this.isBlocked(nextX, this.position.z, xFeet)) break;
        this.position.x = nextX;
      }
      for (let step = 0; step < substepCount; step += 1) {
        const nextZ = THREE.MathUtils.clamp(this.position.z + stepZ, -WORLD_RADIUS + 1, WORLD_RADIUS - 1);
        const zGround = this.surfaceHeight(this.position.x, nextZ);
        const zFeet = terrainGrounded && !jumpStarted ? zGround + PLAYER_GROUND_CLEARANCE : playerFeet;
        if (Math.abs(zGround - oldGround) > maxStep || this.isBlocked(this.position.x, nextZ, zFeet)) break;
        this.position.z = nextZ;
      }
    }

    if (this.flying) {
      const liftHeld = this.glideHeld || this.keys.has(' ');
      const descendHeld = this.descendHeld || this.keys.has('c') || this.keys.has('control');
      const targetVerticalSpeed = liftHeld ? 4.8 : descendHeld ? -3.8 : -0.65;
      const response = liftHeld || descendHeld ? 6 : 3.2;
      this.verticalVelocity = THREE.MathUtils.damp(this.verticalVelocity, targetVerticalSpeed, response, dt);
      this.flightEnergy = Math.max(0, this.flightEnergy - 4.5 * dt);
      this.gliding = false;
      if (this.flightEnergy <= 0) {
        this.flying = false;
        this.gliding = true;
        this.verticalVelocity = Math.min(this.verticalVelocity, -0.7);
      }
    } else {
      this.gliding = (this.glideHeld || this.keys.has(' '))
        && !wasGrounded
        && this.verticalVelocity < 5.3;
      if (this.gliding) {
        this.verticalVelocity = Math.max(this.verticalVelocity - 3.6 * dt, -1.15);
      } else {
        this.verticalVelocity -= 15 * dt;
      }
    }

    if (this.physics) {
      const previousX = this.position.x;
      const previousZ = this.position.z;
      const attemptedHorizontal = Math.hypot(desiredMoveX, desiredMoveZ);
      const result = this.physics.move(this.position, {
        x: desiredMoveX,
        y: this.verticalVelocity * dt,
        z: desiredMoveZ,
      }, wasGrounded);
      if (result.horizontalBlocked && attemptedHorizontal > 0.04 && !this.wasHorizontallyBlocked) {
        this.bumpEvent = {
          x: previousX,
          z: previousZ,
          directionX: desiredMoveX / attemptedHorizontal,
          directionZ: desiredMoveZ / attemptedHorizontal,
        };
      }
      this.wasHorizontallyBlocked = result.horizontalBlocked;
      const actualMoveX = result.position.x - previousX;
      const actualMoveZ = result.position.z - previousZ;
      this.moving = Math.hypot(actualMoveX, actualMoveZ) > 0.002;
      if (result.horizontalBlocked && attemptedHorizontal > 0.001) {
        const reportedNormals = result.horizontalBlockNormals?.length
          ? result.horizontalBlockNormals
          : result.horizontalBlockNormal ? [result.horizontalBlockNormal] : [];
        for (const reported of reportedNormals) {
          const normal = new THREE.Vector2(reported.x, reported.z);
          if (normal.lengthSq() < 0.25) continue;
          normal.normalize();
          const existing = this.horizontalContactNormals.find(candidate => candidate.dot(normal) > 0.94);
          if (existing) {
            existing.lerp(normal, 0.25).normalize();
          } else if (this.horizontalContactNormals.length < 3) {
            this.horizontalContactNormals.push(normal);
          }
        }
        this.hasHorizontalContact = this.horizontalContactNormals.length > 0;
        this.horizontalContactNormal.copy(this.horizontalContactNormals[0] ?? new THREE.Vector2());
        this.constrainVelocityToContactNormals(this.horizontalVelocity);
      }
      this.position.set(result.position.x, result.position.y, result.position.z);
      this.grounded = result.grounded;
      if (result.ceilingHit) {
        this.verticalVelocity = 0;
        this.gliding = false;
      } else if (result.grounded && this.verticalVelocity < 0) {
        this.verticalVelocity = 0;
        this.gliding = false;
        this.flying = false;
        this.descendHeld = false;
      }
    } else {
      const currentFloor = this.surfaceHeight(this.position.x, this.position.z) + PLAYER_STANDING_HEIGHT;
      const previousY = this.position.y;
      const nextY = previousY + this.verticalVelocity * dt;
      if (this.isBlocked(this.position.x, this.position.z, nextY - PLAYER_GROUND_OFFSET)) {
        let safeY = previousY;
        let blockedY = nextY;
        for (let iteration = 0; iteration < 14; iteration += 1) {
          const middleY = (safeY + blockedY) * 0.5;
          if (this.isBlocked(this.position.x, this.position.z, middleY - PLAYER_GROUND_OFFSET)) {
            blockedY = middleY;
          } else {
            safeY = middleY;
          }
        }
        this.position.y = safeY;
        this.verticalVelocity = 0;
        this.gliding = false;
        this.flying = false;
      } else {
        this.position.y = nextY;
      }
      if (this.position.y < currentFloor) {
        this.position.y = currentFloor;
        this.verticalVelocity = 0;
        this.gliding = false;
        this.flying = false;
        this.descendHeld = false;
      }
      this.grounded = this.position.y <= currentFloor + 0.04 && this.verticalVelocity <= 0;
    }
    if (this.grounded && this.verticalVelocity <= 0) {
      this.flightEnergy = Math.min(100, this.flightEnergy + 16 * dt);
      this.stableGroundSeconds += dt;
      if (this.stableGroundSeconds >= 0.35) this.lastSafePosition.copy(this.position);
    } else {
      this.stableGroundSeconds = 0;
    }
    if (this.position.y < -8) this.recoverAfterFall();
  }

  snapshot(): { x: number; y: number; z: number; yaw: number; pitch: number } {
    return { x: this.position.x, y: this.position.y, z: this.position.z, yaw: this.yaw, pitch: this.pitch };
  }

  /** Render-only pose interpolated between fixed physics steps. */
  renderSnapshot(): { x: number; y: number; z: number; yaw: number; pitch: number } {
    return {
      x: this.renderPosition.x,
      y: this.renderPosition.y,
      z: this.renderPosition.z,
      yaw: this.yaw,
      pitch: this.pitch,
    };
  }

  get movementMode(): 'paused' | 'grounded' | 'rising' | 'falling' | 'gliding' | 'powered-flight' {
    if (this.paused) return 'paused';
    if (this.flying) return 'powered-flight';
    if (this.gliding) return 'gliding';
    if (this.grounded) return 'grounded';
    return this.verticalVelocity > 0.05 ? 'rising' : 'falling';
  }

  /** Optional diagnostics used by the in-game physics overlay. */
  debugSnapshot(): {
    mode: 'paused' | 'grounded' | 'rising' | 'falling' | 'gliding' | 'powered-flight';
    grounded: boolean;
    flying: boolean;
    gliding: boolean;
    position: { x: number; y: number; z: number };
    renderPosition: { x: number; y: number; z: number };
    velocity: { x: number; y: number; z: number };
    contactNormal: { x: number; z: number } | null;
    contactNormals: Array<{ x: number; z: number }>;
    accumulatorSeconds: number;
  } {
    return {
      mode: this.movementMode,
      grounded: this.grounded,
      flying: this.flying,
      gliding: this.gliding,
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      renderPosition: { x: this.renderPosition.x, y: this.renderPosition.y, z: this.renderPosition.z },
      velocity: { x: this.horizontalVelocity.x, y: this.verticalVelocity, z: this.horizontalVelocity.y },
      contactNormal: this.hasHorizontalContact
        ? { x: this.horizontalContactNormal.x, z: this.horizontalContactNormal.y }
        : null,
      contactNormals: this.horizontalContactNormals.map(normal => ({ x: normal.x, z: normal.y })),
      accumulatorSeconds: this.simulationAccumulator,
    };
  }

  restore(value: { x: number; y: number; z: number; yaw: number; pitch: number }): void {
    this.position.set(
      THREE.MathUtils.clamp(value.x, -WORLD_RADIUS + 1, WORLD_RADIUS - 1),
      value.y,
      THREE.MathUtils.clamp(value.z, -WORLD_RADIUS + 1, WORLD_RADIUS - 1),
    );
    this.recoverFromBlockedPosition();
    this.yaw = value.yaw;
    this.pitch = value.pitch;
    this.verticalVelocity = 0;
    this.flying = false;
    this.flightEnergy = 100;
    this.descendHeld = false;
    this.horizontalVelocity.set(0, 0);
    this.wasHorizontallyBlocked = false;
    this.hasHorizontalContact = false;
    this.horizontalContactNormals.length = 0;
    this.horizontalContactNormal.set(0, 0);
    this.bumpEvent = null;
    this.grounded = Math.abs(this.position.y - (this.surfaceHeight(this.position.x, this.position.z) + PLAYER_STANDING_HEIGHT)) < 0.12
      || this.isBlocked(this.position.x, this.position.z, this.position.y - PLAYER_GROUND_OFFSET - PLAYER_SUPPORT_PROBE);
    this.stableGroundSeconds = 0;
    if (this.grounded) this.lastSafePosition.copy(this.position);
    if (this.position.y < -8) this.recoverAfterFall();
    this.gliding = false;
    this.clampPitch();
    this.simulationAccumulator = 0;
    this.previousPosition.copy(this.position);
    this.renderPosition.copy(this.position);
    this.syncCamera(this.renderPosition);
  }

  private recoverAfterFall(): void {
    const safe = this.lastSafePosition.clone();
    if (this.isBlocked(safe.x, safe.z, safe.y - PLAYER_GROUND_OFFSET)) {
      safe.set(0, this.surfaceHeight(0, 0) + PLAYER_STANDING_HEIGHT, 0);
    }
    this.position.copy(safe);
    this.previousPosition.copy(this.position);
    this.renderPosition.copy(this.position);
    this.verticalVelocity = 0;
    this.flying = false;
    this.descendHeld = false;
    this.horizontalVelocity.set(0, 0);
    this.grounded = true;
    this.gliding = false;
    this.moving = false;
    this.jumpQueued = false;
    this.stableGroundSeconds = 0;
    this.fallRecoveryEvent = true;
  }

  private recoverFromBlockedPosition(): void {
    const blockedAt = (x: number, y: number, z: number) =>
      this.isBlocked(x, z, y - PLAYER_GROUND_OFFSET);
    if (!blockedAt(this.position.x, this.position.y, this.position.z)) return;

    const originX = this.position.x;
    const originZ = this.position.z;
    // Prefer the nearest clear patch of ground instead of leaving a loaded player
    // embedded in a tree, a placed cube or a ceiling.
    for (let radius = 0.5; radius <= WORLD_RADIUS * 2; radius += 0.5) {
      for (let sample = 0; sample < 16; sample += 1) {
        const angle = (sample / 16) * Math.PI * 2;
        const x = THREE.MathUtils.clamp(originX + Math.cos(angle) * radius, -WORLD_RADIUS + 1, WORLD_RADIUS - 1);
        const z = THREE.MathUtils.clamp(originZ + Math.sin(angle) * radius, -WORLD_RADIUS + 1, WORLD_RADIUS - 1);
        const y = this.surfaceHeight(x, z) + PLAYER_STANDING_HEIGHT;
        if (!blockedAt(x, y, z)) {
          this.position.set(x, y, z);
          return;
        }
      }
    }

    // If the surrounding ground is enclosed, try rising above the obstruction.
    for (let lift = 0.25; lift <= 12; lift += 0.25) {
      const y = this.position.y + lift;
      if (!blockedAt(originX, y, originZ)) {
        this.position.y = y;
        return;
      }
    }

    // The generated starting meadow is intentionally kept clear.
    this.position.set(0, this.surfaceHeight(0, 0) + PLAYER_STANDING_HEIGHT, 0);
  }

  private clampPitch(): void {
    // Build view needs a near-vertical aim range for precise top-face placement.
    const minimum=this.firstPersonView?-1.48:-0.95;
    const maximum=this.firstPersonView?1.2:0.45;
    this.pitch=THREE.MathUtils.clamp(this.pitch,minimum,maximum);
  }

  private syncCamera(position: THREE.Vector3 = this.renderPosition): void {
    // The camera follows the interpolated render pose, never the raw fixed-step
    // simulation position. Small collision corrections therefore do not shake
    // the whole rendered world from one frame to the next.
    if(this.firstPersonView) {
      const eye=new THREE.Vector3(position.x,position.y+0.12,position.z);
      const direction=new THREE.Vector3(
        -Math.sin(this.yaw)*Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw)*Math.cos(this.pitch),
      );
      this.camera.position.copy(eye);
      this.camera.lookAt(eye.add(direction));
      return;
    }
    const focus = new THREE.Vector3(position.x, position.y - PLAYER_CAMERA_FOCUS_OFFSET, position.z);
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const aim = focus.clone().addScaledVector(forward, 2.35);
    aim.y += Math.sin(this.pitch) * 2.35;
    const distance = 5.55;
    const horizontal = Math.cos(this.pitch) * distance;
    const vertical = 1.05 - Math.sin(this.pitch) * distance;
    const cameraPosition = focus.clone()
      .addScaledVector(forward, -horizontal)
      .addScaledVector(right, 0.82);
    cameraPosition.y += vertical;
    this.camera.position.copy(cameraPosition);
    this.camera.lookAt(aim);
  }
}
