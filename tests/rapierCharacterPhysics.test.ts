import { afterEach, describe, expect, it } from 'vitest';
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
