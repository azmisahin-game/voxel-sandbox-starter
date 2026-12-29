import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../src/game/PlayerController';
import type { BlockRecord } from '../src/game/worldData';
import { RapierCharacterPhysics } from '../src/game/RapierCharacterPhysics';

const makeFloor = (): BlockRecord[] => {
  const blocks: BlockRecord[] = [];
  for (let x = -2; x <= 2; x += 1) {
    for (let z = -2; z <= 2; z += 1) blocks.push({ x, y: 0, z, type: 'grass' });
  }
  return blocks;
};

describe('Rapier character physics', () => {
  let physics: RapierCharacterPhysics | null = null;
  afterEach(() => {
    physics?.dispose();
    physics = null;
    vi.unstubAllGlobals();
  });

  it('merges adjacent equal-height voxel columns into a small collider set', async () => {
    const blocks = makeFloor();
    blocks.push(
      { x: 1, y: 1, z: 0, type: 'stone' },
      { x: 1, y: 2, z: 0, type: 'stone' },
    );
    physics = await RapierCharacterPhysics.create(blocks,() => 0);
    expect(physics.colliderCount).toBe(2);
  });

  it('keeps a standing capsule grounded and prevents it crossing a two-block wall', async () => {
    const blocks = makeFloor();
    blocks.push(
      { x: 1, y: 1, z: 0, type: 'stone' },
      { x: 1, y: 2, z: 0, type: 'stone' },
    );
    physics = await RapierCharacterPhysics.create(blocks,() => 0);
    const result = physics.move({ x: 0, y: 2.15, z: 0 }, { x: 1, y: -0.03, z: 0 }, true);
    expect(result.grounded).toBe(true);
    expect(result.horizontalBlocked).toBe(true);
    expect(result.position.x).toBeLessThan(0.25);
    expect(result.position.y).toBeCloseTo(2.15, 1);
  });

  it('reports a diagonal wall contact even when most of the movement slides along the wall', async () => {
    const platform = [
      ...makeFloor(),
      { x: -1, y: 1, z: -1, type: 'stone' as const },
      { x: -1, y: 2, z: -1, type: 'stone' as const },
      { x: 0, y: 1, z: -1, type: 'stone' as const },
      { x: 0, y: 2, z: -1, type: 'stone' as const },
      { x: 1, y: 1, z: -1, type: 'stone' as const },
      { x: 1, y: 2, z: -1, type: 'stone' as const },
    ];
    physics = await RapierCharacterPhysics.create(platform, () => 0);

    const start = { x: 0, y: 2.15, z: 0.05 };
    const result = physics.move(start, { x: 0.3, y: -0.03, z: -0.3 }, true);
    const movedX = result.position.x - start.x;
    const movedZ = result.position.z - start.z;

    expect(movedX).toBeGreaterThan(0.2);
    expect(Math.abs(movedZ)).toBeLessThan(0.2);
    expect(result.horizontalBlocked).toBe(true);
    expect(result.horizontalBlockNormal).not.toBeNull();
    expect(result.horizontalBlockNormal!.z).toBeLessThan(-0.85);
  });

  it('stays stable when pressing diagonally into a two-wall corner', async () => {
    const fakeWindow = new EventTarget();
    const fakeDocument = Object.assign(new EventTarget(), { pointerLockElement: null, hidden: false });
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', fakeDocument);

    const blocks: BlockRecord[] = [];
    for (let x = -3; x <= 3; x += 1) {
      for (let z = -3; z <= 3; z += 1) blocks.push({ x, y: 0, z, type: 'grass' });
    }
    for (let y = 1; y <= 3; y += 1) {
      for (let z = -3; z <= 3; z += 1) blocks.push({ x: 1, y, z, type: 'stone' });
      for (let x = -3; x <= 3; x += 1) blocks.push({ x, y, z: -1, type: 'stone' });
    }
    physics = await RapierCharacterPhysics.create(blocks, () => 0);
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
      () => false,
      physics,
    );
    player.restore({ x: 0, y: 2.15, z: 0, yaw: 0, pitch: 0 });
    player.setJoystick(1, 1);

    for (let frame = 0; frame < 120; frame += 1) player.update(1 / 60);
    const settled = player.snapshot();
    let largestPlayerStep = 0;
    let largestCameraStep = 0;
    for (let frame = 0; frame < 90; frame += 1) {
      const before = player.snapshot();
      const cameraBefore = camera.position.clone();
      player.update(1 / 60);
      const after = player.snapshot();
      largestPlayerStep = Math.max(largestPlayerStep, Math.hypot(
        after.x - before.x, after.y - before.y, after.z - before.z,
      ));
      largestCameraStep = Math.max(largestCameraStep, camera.position.distanceTo(cameraBefore));
    }

    const final = player.snapshot();
    const contacts = player.debugSnapshot().contactNormals;
    expect(settled.x).toBeGreaterThan(-0.25);
    expect(settled.x).toBeLessThan(0.25);
    expect(settled.z).toBeGreaterThan(-0.25);
    expect(settled.z).toBeLessThan(0.25);
    expect(contacts.length).toBeGreaterThanOrEqual(2);
    const drift = Math.hypot(final.x - settled.x, final.y - settled.y, final.z - settled.z);
    console.log('DIAGONAL CORNER DIAGNOSTIC', JSON.stringify({
      settled, final, drift, contacts, largestPlayerStep, largestCameraStep,
    }));
    expect(drift).toBeLessThan(0.004);
    expect(largestPlayerStep).toBeLessThan(0.002);
    expect(largestCameraStep).toBeLessThan(0.003);
    expect(player.isMoving).toBe(false);
  });

  it('lets the player pass through leaves but keeps wooden trunks solid', async () => {
    const leaves = [
      ...makeFloor(),
      { x: 1, y: 1, z: 0, type: 'leaves' as const },
      { x: 1, y: 2, z: 0, type: 'leaves' as const },
    ];
    physics = await RapierCharacterPhysics.create(leaves, () => 0);
    const throughCanopy = physics.move(
      { x: 0, y: 2.15, z: 0 },
      { x: 1, y: -0.03, z: 0 },
      true,
    );
    expect(throughCanopy.position.x).toBeGreaterThan(0.65);
    expect(throughCanopy.horizontalBlocked).toBe(false);

    physics.dispose();
    physics = await RapierCharacterPhysics.create([
      ...makeFloor(),
      { x: 1, y: 1, z: 0, type: 'wood' },
      { x: 1, y: 2, z: 0, type: 'wood' },
    ], () => 0);
    const atTrunk = physics.move(
      { x: 0, y: 2.15, z: 0 },
      { x: 1, y: -0.03, z: 0 },
      true,
    );
    expect(atTrunk.position.x).toBeLessThan(0.3);
    expect(atTrunk.horizontalBlocked).toBe(true);
  });

  it('steps onto a single block from the ground without snagging on its edge', async () => {
    const blocks = makeFloor();
    blocks.push({ x: 1, y: 1, z: 0, type: 'stone' });
    physics = await RapierCharacterPhysics.create(blocks,() => 0);
    const result = physics.move({ x: 0, y: 2.15, z: 0 }, { x: 1, y: -0.03, z: 0 }, true);
    expect(result.grounded).toBe(true);
    expect(result.horizontalBlocked).toBe(false);
    expect(result.position.x).toBeGreaterThan(0.65);
    expect(result.position.y).toBeGreaterThan(2.8);
  });

  it('keeps the camera and player still after walking into one wall on an otherwise empty platform', async () => {
    const fakeWindow = new EventTarget();
    const fakeDocument = Object.assign(new EventTarget(), { pointerLockElement: null, hidden: false });
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', fakeDocument);

    const platform: BlockRecord[] = [];
    for (let x = -3; x <= 3; x += 1) {
      for (let z = -3; z <= 3; z += 1) platform.push({ x, y: 0, z, type: 'grass' });
    }
    // A single two-block-high wall is the only obstacle in this test world.
    platform.push(
      { x: -1, y: 1, z: -1, type: 'stone' },
      { x: -1, y: 2, z: -1, type: 'stone' },
      { x: 0, y: 1, z: -1, type: 'stone' },
      { x: 0, y: 2, z: -1, type: 'stone' },
      { x: 1, y: 1, z: -1, type: 'stone' },
      { x: 1, y: 2, z: -1, type: 'stone' },
    );
    physics = await RapierCharacterPhysics.create(platform, () => 0);
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
      () => false,
      physics,
    );
    player.restore({ x: 0, y: 2.15, z: 1, yaw: 0, pitch: 0 });
    player.setJoystick(0, 1);

    for (let frame = 0; frame < 120; frame += 1) player.update(1 / 60);
    const settledPosition = player.snapshot();
    const settledCamera = camera.position.clone();

    let largestPlayerStep = 0;
    let largestCameraStep = 0;
    for (let frame = 0; frame < 60; frame += 1) {
      const previousPosition = player.snapshot();
      const previousCamera = camera.position.clone();
      player.update(1 / 60);
      const currentPosition = player.snapshot();
      largestPlayerStep = Math.max(largestPlayerStep, Math.hypot(
        currentPosition.x - previousPosition.x,
        currentPosition.y - previousPosition.y,
        currentPosition.z - previousPosition.z,
      ));
      largestCameraStep = Math.max(largestCameraStep, camera.position.distanceTo(previousCamera));
    }
    const finalPosition = player.snapshot();

    expect(settledPosition.z).toBeLessThan(0.1);
    expect(Math.abs(finalPosition.z - settledPosition.z)).toBeLessThan(0.002);
    expect(Math.abs(finalPosition.x - settledPosition.x)).toBeLessThan(0.002);
    expect(largestPlayerStep).toBeLessThan(0.002);
    expect(largestCameraStep).toBeLessThan(0.002);
    expect(camera.position.distanceTo(settledCamera)).toBeLessThan(0.002);
    expect(player.isMoving).toBe(false);

    // The player must still be able to slide along the wall and then walk away.
    player.setJoystick(1, 1);
    for (let frame = 0; frame < 30; frame += 1) player.update(1 / 60);
    const slidPosition = player.snapshot();
    expect(slidPosition.x).toBeGreaterThan(finalPosition.x + 0.1);
    expect(Math.abs(slidPosition.z - finalPosition.z)).toBeLessThan(0.02);

    player.setJoystick(0, -1);
    for (let frame = 0; frame < 30; frame += 1) player.update(1 / 60);
    expect(player.snapshot().z).toBeGreaterThan(slidPosition.z + 0.1);
  });

  it('supports powered takeoff, horizontal flight and a controlled landing on a real Rapier platform', async () => {
    const fakeWindow = new EventTarget();
    const fakeDocument = Object.assign(new EventTarget(), { pointerLockElement: null, hidden: false });
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', fakeDocument);

    physics = await RapierCharacterPhysics.create(makeFloor(), () => 0);
    const player = new PlayerController(
      new THREE.PerspectiveCamera(),
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
      () => false,
      physics,
    );
    player.restore({ x: 0, y: 2.15, z: 0, yaw: 0, pitch: 0 });

    expect(player.toggleFlight()).toBe(true);
    player.setGlideHeld(true);
    player.setJoystick(0, 0.15);
    for (let frame = 0; frame < 60; frame += 1) player.update(1 / 60);

    const airborne = player.snapshot();
    expect(airborne.y).toBeGreaterThan(4);
    expect(airborne.z).toBeLessThan(-0.45);
    expect(player.isFlying).toBe(true);

    player.setGlideHeld(false);
    player.setJoystick(0, 0);
    player.setDescendHeld(true);
    for (let frame = 0; frame < 240 && player.isFlying; frame += 1) {
      player.update(1 / 60);
    }
    player.setDescendHeld(false);

    expect(player.isFlying).toBe(false);
    expect(player.snapshot().y).toBeGreaterThan(2.0);
    expect(player.snapshot().y).toBeLessThan(2.3);
    expect(player.flightEnergyPercent).toBeLessThan(100);
  });

  it('keeps horizontal player and camera motion settled against a tall wall during powered flight', async () => {
    const fakeWindow = new EventTarget();
    const fakeDocument = Object.assign(new EventTarget(), { pointerLockElement: null, hidden: false });
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', fakeDocument);

    const platform: BlockRecord[] = [];
    for (let x = -3; x <= 3; x += 1) {
      for (let z = -3; z <= 3; z += 1) platform.push({ x, y: 0, z, type: 'grass' });
    }
    // Tall enough that the flight ascent cannot fly over it during this contact test.
    for (let x = -3; x <= 3; x += 1) {
      for (let y = 1; y <= 30; y += 1) platform.push({ x, y, z: -1, type: 'stone' });
    }
    physics = await RapierCharacterPhysics.create(platform, () => 0);
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(
      camera,
      new EventTarget() as unknown as HTMLCanvasElement,
      () => 0,
      () => false,
      physics,
    );
    player.restore({ x: 0, y: 2.15, z: 1, yaw: 0, pitch: 0 });
    expect(player.toggleFlight()).toBe(true);
    player.setGlideHeld(true);
    player.setJoystick(0, 1);

    for (let frame = 0; frame < 60; frame += 1) player.update(1 / 60);
    const settledPosition = player.snapshot();
    const settledCamera = camera.position.clone();

    let largestPlayerHorizontalStep = 0;
    let largestCameraHorizontalStep = 0;
    for (let frame = 0; frame < 60; frame += 1) {
      const before = player.snapshot();
      const cameraBefore = camera.position.clone();
      player.update(1 / 60);
      const after = player.snapshot();
      largestPlayerHorizontalStep = Math.max(largestPlayerHorizontalStep, Math.hypot(
        after.x - before.x,
        after.z - before.z,
      ));
      largestCameraHorizontalStep = Math.max(largestCameraHorizontalStep, Math.hypot(
        camera.position.x - cameraBefore.x,
        camera.position.z - cameraBefore.z,
      ));
    }
    const finalPosition = player.snapshot();

    expect(player.isFlying).toBe(true);
    expect(settledPosition.z).toBeGreaterThan(-0.25);
    expect(settledPosition.z).toBeLessThan(0.1);
    expect(Math.abs(finalPosition.z - settledPosition.z)).toBeLessThan(0.002);
    expect(Math.abs(finalPosition.x - settledPosition.x)).toBeLessThan(0.002);
    expect(largestPlayerHorizontalStep).toBeLessThan(0.002);
    expect(largestCameraHorizontalStep).toBeLessThan(0.002);
    expect(player.isMoving).toBe(false);
    expect(camera.position.x).toBeCloseTo(settledCamera.x, 3);
    expect(camera.position.z).toBeCloseTo(settledCamera.z, 3);
  });


  it('keeps real Rapier wall contact and camera position consistent at 30 Hz and 120 Hz', async () => {
    const fakeWindow = new EventTarget();
    const fakeDocument = Object.assign(new EventTarget(), { pointerLockElement: null, hidden: false });
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', fakeDocument);

    const blocks = makeFloor();
    for (let x = -2; x <= 2; x += 1) {
      for (let y = 1; y <= 8; y += 1) blocks.push({ x, y, z: -1, type: 'stone' });
    }
    physics = await RapierCharacterPhysics.create(blocks, () => 0);

    const runAtRenderRate = (rate: number) => {
      const camera = new THREE.PerspectiveCamera();
      const player = new PlayerController(
        camera,
        new EventTarget() as unknown as HTMLCanvasElement,
        () => 0,
        () => false,
        physics!,
      );
      player.restore({ x: 0, y: 2.15, z: 1, yaw: 0, pitch: 0 });
      player.setJoystick(0, 1);
      for (let frame = 0; frame < rate * 2; frame += 1) player.update(1 / rate);
      return { position: player.snapshot(), camera: camera.position.clone(), mode: player.movementMode };
    };

    const atThirty = runAtRenderRate(30);
    const atOneTwenty = runAtRenderRate(120);
    expect(atThirty.mode).toBe('grounded');
    expect(atOneTwenty.mode).toBe('grounded');
    expect(atThirty.position.x).toBeCloseTo(atOneTwenty.position.x, 4);
    expect(atThirty.position.y).toBeCloseTo(atOneTwenty.position.y, 4);
    expect(atThirty.position.z).toBeCloseTo(atOneTwenty.position.z, 4);
    expect(atThirty.camera.distanceTo(atOneTwenty.camera)).toBeLessThan(0.002);
    expect(atThirty.position.z).toBeGreaterThan(-0.25);
    expect(atThirty.position.z).toBeLessThan(0.1);
  });
  it('updates a changed block chunk without rebuilding untouched chunks', async () => {
    const floor = makeFloor();
    const blocks = [...floor, { x: 1, y: 1, z: 0, type: 'stone' as const }, { x: 1, y: 2, z: 0, type: 'stone' as const }];
    physics = await RapierCharacterPhysics.create(blocks,() => 0);
    const blocked = physics.move({ x: 0, y: 2.15, z: 0 }, { x: 1, y: -0.03, z: 0 }, true);
    expect(blocked.position.x).toBeLessThan(0.3);

    physics.syncWorldChanges(
      { reset: false, revision: 2, columns: [{ x: 1, z: 0 }] },
      [],
      (chunkX, chunkZ) => floor.filter(block => Math.floor((block.x + 19) / 8) === chunkX && Math.floor((block.z + 19) / 8) === chunkZ),
    );
    expect(physics.colliderCount).toBe(1);
    const open = physics.move({ x: 0, y: 2.15, z: 0 }, { x: 1, y: -0.03, z: 0 });
    expect(open.position.x).toBeGreaterThan(0.65);
  });
});
