import * as THREE from 'three';
import { WORLD_RADIUS } from './terrain';

export class PlayerController {
  private readonly keys = new Set<string>();
  private readonly position = new THREE.Vector3();
  private moveX = 0;
  private moveY = 0;
  private yaw = 0.4;
  private pitch = -0.18;
  private verticalVelocity = 0;
  private jumpQueued = false;
  private jumpEvent = false;
  private glideHeld = false;
  private gliding = false;
  private moving = false;
  private paused = false;
  private lookPointer: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    private readonly surfaceHeight: (x: number, z: number) => number,
    private readonly isBlocked: (x: number, z: number, feetY: number) => boolean = () => false,
  ) {
    this.position.set(0, this.surfaceHeight(0, 0) + 2.15, 0);
    this.camera.rotation.order = 'YXZ';
    this.bindEvents();
    this.syncCamera();
  }

  get isGliding(): boolean {
    return this.gliding;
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
      if (key === ' ' && !event.repeat) this.jumpQueued = true;
    });
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    const clearInput = () => {
      this.keys.clear();
      this.glideHeld = false;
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
      this.moveX = 0;
      this.moveY = 0;
      this.glideHeld = false;
      this.moving = false;
    }
  }

  setJoystick(x: number, y: number): void {
    this.moveX = THREE.MathUtils.clamp(x, -1, 1);
    this.moveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  requestJump(): void {
    this.jumpQueued = true;
  }

  consumeJumpEvent(): boolean {
    const jumped = this.jumpEvent;
    this.jumpEvent = false;
    return jumped;
  }

  setGlideHeld(held: boolean): void {
    this.glideHeld = held;
  }

  update(deltaSeconds: number): void {
    if (this.paused) return;
    const dt = Math.min(deltaSeconds, 0.05);
    const forward = Math.max(
      -1,
      Math.min(
        1,
        Number(this.keys.has('w') || this.keys.has('arrowup'))
          - Number(this.keys.has('s') || this.keys.has('arrowdown'))
          + this.moveY,
      ),
    );
    const side = Math.max(
      -1,
      Math.min(
        1,
        Number(this.keys.has('d') || this.keys.has('arrowright'))
          - Number(this.keys.has('a') || this.keys.has('arrowleft'))
          + this.moveX,
      ),
    );

    const floor = this.surfaceHeight(this.position.x, this.position.z) + 2.15;
    if (this.jumpQueued && this.position.y <= floor + 0.04) {
      this.verticalVelocity = 6.2;
      this.jumpEvent = true;
    }
    const jumpRequested = this.jumpQueued;
    this.jumpQueued = false;
    this.gliding = (this.glideHeld || this.keys.has(' '))
      && this.position.y > floor + 0.18
      && this.verticalVelocity < 5.3;

    const glideForward = this.gliding ? (forward >= 0 ? Math.max(forward, 0.55) : forward * 0.45) : forward;
    const travelLength = Math.hypot(glideForward, side);
    this.moving = travelLength > 0.01;
    if (this.moving) {
      const f = glideForward / Math.max(1, travelLength);
      const s = side / Math.max(1, travelLength);
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      const speed = this.gliding ? 5.6 : this.keys.has('shift') ? 6.8 : 4.6;
      const dx = (-sin * f + cos * s) * speed * dt;
      const dz = (-cos * f - sin * s) * speed * dt;
      const oldGround = this.surfaceHeight(this.position.x, this.position.z);
      const maxStep = jumpRequested ? 2.1 : 1.1;

      const nextX = THREE.MathUtils.clamp(this.position.x + dx, -WORLD_RADIUS + 1, WORLD_RADIUS - 1);
      const xGround = this.surfaceHeight(nextX, this.position.z);
      const playerFeet = this.position.y - 1.65;
      if (Math.abs(xGround - oldGround) <= maxStep && !this.isBlocked(nextX, this.position.z, playerFeet)) {
        this.position.x = nextX;
      }

      const nextZ = THREE.MathUtils.clamp(this.position.z + dz, -WORLD_RADIUS + 1, WORLD_RADIUS - 1);
      const zGround = this.surfaceHeight(this.position.x, nextZ);
      if (Math.abs(zGround - oldGround) <= maxStep && !this.isBlocked(this.position.x, nextZ, playerFeet)) {
        this.position.z = nextZ;
      }
    }

    const currentFloor = this.surfaceHeight(this.position.x, this.position.z) + 2.15;
    if (this.gliding) {
      this.verticalVelocity = Math.max(this.verticalVelocity - 3.6 * dt, -1.15);
    } else {
      this.verticalVelocity -= 15 * dt;
    }
    this.position.y += this.verticalVelocity * dt;
    if (this.position.y < currentFloor) {
      this.position.y = currentFloor;
      this.verticalVelocity = 0;
      this.gliding = false;
    }
    this.syncCamera();
  }

  snapshot(): { x: number; y: number; z: number; yaw: number; pitch: number } {
    return { x: this.position.x, y: this.position.y, z: this.position.z, yaw: this.yaw, pitch: this.pitch };
  }

  restore(value: { x: number; y: number; z: number; yaw: number; pitch: number }): void {
    this.position.set(value.x, value.y, value.z);
    this.yaw = value.yaw;
    this.pitch = value.pitch;
    this.verticalVelocity = 0;
    this.gliding = false;
    this.clampPitch();
    this.syncCamera();
  }

  private clampPitch(): void {
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.95, 0.45);
  }

  private syncCamera(): void {
    // A shoulder camera keeps the avatar out of the center reticle while
    // preserving the familiar orbit controls of a third-person sandbox.
    const focus = new THREE.Vector3(this.position.x, this.position.y - 0.78, this.position.z);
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
