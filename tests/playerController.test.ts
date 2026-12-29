import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../src/game/PlayerController';
import { BlockWorld } from '../src/game/BlockWorld';
import { PLAYER_BODY_HEIGHT, PLAYER_GROUND_OFFSET, PLAYER_STANDING_HEIGHT } from '../src/game/playerBounds';

function installBrowserMocks() {
  const browserWindow = new EventTarget();
  const browserDocument = new EventTarget() as EventTarget & { pointerLockElement: Element | null; hidden: boolean };
  browserDocument.pointerLockElement = null;
  browserDocument.hidden = false;
  vi.stubGlobal('window', browserWindow);
  vi.stubGlobal('document', browserDocument);
  return { browserWindow, browserDocument };
}

function pointer(type: string, values: Record<string, unknown>): Event {
  return Object.assign(new Event(type), values);
}

afterEach(() => vi.unstubAllGlobals());

describe('touch input regression coverage', () => {
  it('orbits the camera from window-level pointer events if capture is unavailable', () => {
    const { browserWindow } = installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement & { setPointerCapture: (id: number) => void };
    canvas.setPointerCapture = vi.fn(() => { throw new Error('capture unavailable'); });
    const camera = new THREE.PerspectiveCamera();
    new PlayerController(camera, canvas, () => 0);
    const initial = camera.position.clone();

    canvas.dispatchEvent(pointer('pointerdown', {
      pointerId: 11, pointerType: 'touch', clientX: 100, clientY: 100, preventDefault: vi.fn(),
    }));
    browserWindow.dispatchEvent(pointer('pointermove', {
      pointerId: 11, pointerType: 'touch', clientX: 145, clientY: 112,
    }));

    expect(camera.position.distanceTo(initial)).toBeGreaterThan(0.05);
  });

  it('allows near-vertical aiming in first-person while preserving third-person limits',()=>{
    const {browserWindow}=installBrowserMocks();
    const canvas=new EventTarget() as unknown as HTMLCanvasElement&{setPointerCapture:(id:number)=>void};
    canvas.setPointerCapture=vi.fn();
    const player=new PlayerController(new THREE.PerspectiveCamera(),canvas,()=>0);
    player.setFirstPersonView(true);
    canvas.dispatchEvent(pointer('pointerdown',{
      pointerId:31,pointerType:'touch',clientX:100,clientY:100,preventDefault:vi.fn(),
    }));
    browserWindow.dispatchEvent(pointer('pointermove',{
      pointerId:31,pointerType:'touch',clientX:100,clientY:400,
    }));
    expect(player.snapshot().pitch).toBeLessThan(-1.2);
    player.setFirstPersonView(false);
    expect(player.snapshot().pitch).toBeCloseTo(-0.95,5);
  });

  it('stops camera orbit after pointer release', () => {
    const { browserWindow } = installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement & { setPointerCapture: (id: number) => void };
    canvas.setPointerCapture = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    new PlayerController(camera, canvas, () => 0);

    canvas.dispatchEvent(pointer('pointerdown', {
      pointerId: 4, pointerType: 'touch', clientX: 50, clientY: 50, preventDefault: vi.fn(),
    }));
    browserWindow.dispatchEvent(pointer('pointerup', { pointerId: 4 }));
    const released = camera.position.clone();
    browserWindow.dispatchEvent(pointer('pointermove', {
      pointerId: 4, pointerType: 'touch', clientX: 120, clientY: 50,
    }));

    expect(camera.position.distanceTo(released)).toBe(0);
  });

  it('stops a jump at the underside of a real overhead world block', () => {
    installBrowserMocks();
    const world = new BlockWorld(new THREE.Scene());
    const camera = new THREE.PerspectiveCamera();
    const ground = world.surfaceHeight(0, 0);
    world.applyRemoteBlockEdit('place', { x: 0, y: ground + 4, z: 0, type: 'stone' });
    const ceilingBottom = ground + 3.5;
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      (x, z) => world.surfaceHeight(x, z),
      (x, z, feetY) => world.isPlayerBlocked(x, z, feetY),
    );
    player.requestJump();

    let highestY = player.snapshot().y;
    for (let frame = 0; frame < 20; frame += 1) {
      player.update(0.02);
      highestY = Math.max(highestY, player.snapshot().y);
      const state = player.snapshot();
      expect(world.isPlayerBlocked(state.x, state.z, state.y - PLAYER_GROUND_OFFSET)).toBe(false);
    }

    expect(highestY).toBeLessThanOrEqual(ceilingBottom + PLAYER_GROUND_OFFSET - PLAYER_BODY_HEIGHT + 0.02);
    expect(highestY).toBeGreaterThan(ground + 2.7);
    world.dispose();
  });

  it('removes velocity into a blocked surface and keeps the camera settled', () => {
    installBrowserMocks();
    const attemptedMoves: Array<{x:number;y:number;z:number}> = [];
    const collisionPhysics = {
      move: (position:{x:number;y:number;z:number}, desired:{x:number;y:number;z:number}) => {
        attemptedMoves.push({...desired});
        return {
          position:{...position},
          grounded:true,
          ceilingHit:false,
          horizontalBlocked:true,
          horizontalBlockNormal:{x:0,z:-1},
        };
      },
    };
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      ()=>0,
      ()=>false,
      collisionPhysics as never,
    );
    player.restore({x:0,y:2.15,z:0,yaw:0,pitch:0});
    player.setJoystick(0,1);
    const initialCamera = camera.position.clone();

    for(let frame=0;frame<90;frame+=1) player.update(1/60);

    const maximumPush = Math.max(...attemptedMoves.slice(10).map(move=>Math.hypot(move.x,move.z)));
    expect(maximumPush).toBeLessThan(0.03);
    expect(player.isMoving).toBe(false);
    expect(camera.position.distanceTo(initialCamera)).toBeLessThan(0.01);
    expect(player.snapshot().z).toBeCloseTo(0,5);
  });

  it('does not teleport the player away during a normal frame near a platform edge', () => {
    installBrowserMocks();
    const isBlocked = vi.fn((x: number, _z: number, feetY: number) =>
      Math.abs(x) < 0.25 && feetY < 0.6
    );
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
      isBlocked,
    );
    const start = player.snapshot();

    player.update(0.016);

    expect(player.snapshot().x).toBeCloseTo(start.x, 5);
    expect(player.snapshot().z).toBeCloseTo(start.z, 5);
    expect(player.snapshot().y).toBeCloseTo(start.y, 5);
  });

  it('allows jumping from the top of a player-built cube', () => {
    installBrowserMocks();
    const world = new BlockWorld(new THREE.Scene());
    const ground = world.surfaceHeight(0, 0);
    const platform = { x: 0, y: ground + 2, z: 0, type: 'stone' as const };
    world.applyRemoteBlockEdit('place', platform);
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      (x, z) => world.surfaceHeight(x, z),
      (x, z, feetY) => world.isPlayerBlocked(x, z, feetY),
    );
    const startY = platform.y + 0.5 + PLAYER_GROUND_OFFSET;
    player.restore({ x: 0, y: startY, z: 0, yaw: 0, pitch: 0 });
    player.requestJump();
    player.update(0.02);

    expect(player.snapshot().y).toBeGreaterThan(startY + 0.05);
    world.dispose();
  });

  it('keeps the player outside a real tree canopy while jumping towards it', () => {
    installBrowserMocks();
    const world = new BlockWorld(new THREE.Scene());
    world.generate(1337);
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      (x, z) => world.surfaceHeight(x, z),
      (x, z, feetY) => world.isPlayerBlocked(x, z, feetY),
    );
    const startX = -10;
    const startZ = 3;
    player.restore({
      x: startX,
      y: world.surfaceHeight(startX, startZ) + PLAYER_STANDING_HEIGHT,
      z: startZ,
      yaw: -Math.PI / 2,
      pitch: 0,
    });
    player.setJoystick(0, 1);
    player.requestJump();

    for (let frame = 0; frame < 90; frame += 1) {
      player.update(0.02);
      const state = player.snapshot();
      expect(world.isPlayerBlocked(state.x, state.z, state.y - PLAYER_GROUND_OFFSET)).toBe(false);
    }
    expect(player.snapshot().x).toBeGreaterThan(startX + 0.05);
    expect(player.snapshot().x).toBeLessThan(-7.7);
    world.dispose();
  });

  it('moves a saved player out of a tree trunk before gameplay resumes', () => {
    installBrowserMocks();
    const world = new BlockWorld(new THREE.Scene());
    world.generate(1337);
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      (x, z) => world.surfaceHeight(x, z),
      (x, z, feetY) => world.isPlayerBlocked(x, z, feetY),
    );
    const treeX = -7;
    const treeZ = 3;
    const groundY=world.serialize().find(block=>
      block.x===treeX&&block.z===treeZ&&['grass','sand','snow'].includes(block.type)
    )?.y??0;
    player.restore({
      x: treeX,
      y: groundY + PLAYER_STANDING_HEIGHT,
      z: treeZ,
      yaw: 0.4,
      pitch: -0.18,
    });
    const state = player.snapshot();
    expect(world.isPlayerBlocked(state.x, state.z, state.y - PLAYER_GROUND_OFFSET)).toBe(false);
    expect(Math.hypot(state.x - treeX, state.z - treeZ)).toBeGreaterThan(0.45);
    world.dispose();
  });

  it('cancels a queued jump when focus is lost or gameplay is paused', () => {
    const { browserWindow } = installBrowserMocks();
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
    );
    const startY = player.snapshot().y;

    browserWindow.dispatchEvent(pointer('keydown', {
      key: ' ', repeat: false, preventDefault: vi.fn(),
    }));
    browserWindow.dispatchEvent(new Event('blur'));
    player.update(1 / 60);
    expect(player.snapshot().y).toBeCloseTo(startY, 5);

    player.requestJump();
    player.setPaused(true);
    player.setPaused(false);
    player.update(1 / 60);
    expect(player.snapshot().y).toBeCloseTo(startY, 5);
  });

  it('clears movement and camera input when the page becomes hidden', () => {
    const { browserWindow, browserDocument } = installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement & { setPointerCapture: (id: number) => void };
    canvas.setPointerCapture = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(camera, canvas, () => 0);
    const start = player.snapshot();
    player.setJoystick(0, 1);
    player.update(0.05);
    expect(Math.hypot(player.snapshot().x - start.x, player.snapshot().z - start.z)).toBeGreaterThan(0);
    player.setJoystick(0, 0);

    browserDocument.hidden = true;
    browserDocument.dispatchEvent(new Event('visibilitychange'));
    const stable = camera.position.clone();
    browserWindow.dispatchEvent(pointer('pointermove', {
      pointerId: 9, pointerType: 'touch', clientX: 200, clientY: 200,
    }));
    expect(camera.position.distanceTo(stable)).toBe(0);
  });
  it('recovers a saved player whose position is below the island', () => {
    installBrowserMocks();
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      x => x > 0 ? -20 : 0,
    );
    player.restore({ x: 1, y: -9, z: 0, yaw: 0.4, pitch: -0.18 });
    player.update(0.05);
    expect(player.snapshot().x).toBe(0);
    expect(player.snapshot().y).toBeCloseTo(2.15, 2);
    expect(player.consumeFallRecoveryEvent()).toBe(true);
    expect(player.consumeFallRecoveryEvent()).toBe(false);
  });

  it('keeps fixed-step movement identical at 30 Hz and 120 Hz render rates', () => {
    installBrowserMocks();
    const createPlayer = () => {
      const physics = {
        move: (position: {x:number;y:number;z:number}, desired: {x:number;y:number;z:number}) => ({
          position: {
            x: position.x + desired.x,
            y: position.y + desired.y,
            z: position.z + desired.z,
          },
          grounded: false,
          ceilingHit: false,
          horizontalBlocked: false,
          horizontalBlockNormal: null,
        }),
      };
      const player = new PlayerController(
        new THREE.PerspectiveCamera(),
        new EventTarget() as unknown as HTMLCanvasElement,
        () => 0,
        () => false,
        physics as never,
      );
      player.restore({x:0,y:12,z:0,yaw:0,pitch:0});
      player.setJoystick(0,1);
      return player;
    };

    const thirtyHz = createPlayer();
    const oneTwentyHz = createPlayer();
    for (let frame = 0; frame < 60; frame += 1) thirtyHz.update(1/30);
    for (let frame = 0; frame < 240; frame += 1) oneTwentyHz.update(1/120);

    const atThirty = thirtyHz.snapshot();
    const atOneTwenty = oneTwentyHz.snapshot();
    expect(atThirty.x).toBeCloseTo(atOneTwenty.x, 5);
    expect(atThirty.y).toBeCloseTo(atOneTwenty.y, 5);
    expect(atThirty.z).toBeCloseTo(atOneTwenty.z, 5);
  });

  it('takes off, climbs while lift is held, and spends wind energy', () => {
    installBrowserMocks();
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
    );
    const start = player.snapshot();

    expect(player.toggleFlight()).toBe(true);
    expect(player.isFlying).toBe(true);
    player.setGlideHeld(true);
    player.setJoystick(0, 1);
    for (let frame = 0; frame < 60; frame += 1) player.update(1 / 60);

    expect(player.snapshot().y).toBeGreaterThan(start.y + 3);
    expect(player.snapshot().z).toBeLessThan(start.z - 3);
    expect(player.flightEnergyPercent).toBeLessThan(100);

    expect(player.toggleFlight()).toBe(false);
    expect(player.isFlying).toBe(false);
  });

  it('lands when downward thrust is held and recharges wind energy on the ground', () => {
    installBrowserMocks();
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
    );
    player.restore({ x: 0, y: 5, z: 0, yaw: 0, pitch: 0 });
    expect(player.toggleFlight()).toBe(true);
    player.setDescendHeld(true);

    for (let frame = 0; frame < 240 && player.isFlying; frame += 1) {
      player.update(1 / 60);
    }

    player.setDescendHeld(false);
    expect(player.isFlying).toBe(false);
    expect(player.snapshot().y).toBeCloseTo(2.15, 2);
    expect(player.flightEnergyPercent).toBeGreaterThan(80);
  });

  it('uses the C keyboard shortcut for powered-flight descent', () => {
    const { browserWindow } = installBrowserMocks();
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
    );
    player.restore({x:0,y:5,z:0,yaw:0,pitch:0});
    expect(player.toggleFlight()).toBe(true);

    browserWindow.dispatchEvent(pointer('keydown', {
      key:'c', repeat:false, preventDefault:vi.fn(),
    }));
    for(let frame=0;frame<180&&player.isFlying;frame+=1) player.update(1/60);
    browserWindow.dispatchEvent(pointer('keyup', {key:'c'}));

    expect(player.isFlying).toBe(false);
    expect(player.snapshot().y).toBeCloseTo(2.15,2);
  });

  it('toggles powered flight from the R keyboard shortcut', () => {
    const { browserWindow } = installBrowserMocks();
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
    );

    browserWindow.dispatchEvent(pointer('keydown', {
      key: 'r', repeat: false, preventDefault: vi.fn(),
    }));
    expect(player.isFlying).toBe(true);

    browserWindow.dispatchEvent(pointer('keyup', { key: 'r' }));
    browserWindow.dispatchEvent(pointer('keydown', {
      key: 'r', repeat: false, preventDefault: vi.fn(),
    }));
    expect(player.isFlying).toBe(false);
  });

});
