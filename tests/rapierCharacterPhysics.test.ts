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

  it('keeps a standing capsule grounded and prevents it crossing a two-block wall', async () => {
    const blocks = makeFloor();
    blocks.push(
      { x: 1, y: 1, z: 0, type: 'stone' },
      { x: 1, y: 2, z: 0, type: 'stone' },
    );
    physics = await RapierCharacterPhysics.create(blocks);

    const result = physics.move(
      { x: 0, y: 2.15, z: 0 },
      { x: 1, y: -0.03, z: 0 },
    );

    expect(result.grounded).toBe(true);
    expect(result.position.x).toBeLessThan(0.25);
    expect(result.position.y).toBeCloseTo(2.15, 1);
  });

  it('updates a changed block column without rebuilding the untouched floor', async () => {
    const floor = makeFloor();
    const blocks = [...floor, { x: 1, y: 1, z: 0, type: 'stone' as const }, { x: 1, y: 2, z: 0, type: 'stone' as const }];
    physics = await RapierCharacterPhysics.create(blocks);

    const blocked = physics.move({ x: 0, y: 2.15, z: 0 }, { x: 1, y: -0.03, z: 0 });
    expect(blocked.position.x).toBeLessThan(0.3);

    physics.syncWorldChanges(
      { reset: false, revision: 2, columns: [{ x: 1, z: 0 }] },
      [],
      (x, z) => floor.filter(block => block.x === x && block.z === z),
    );
    const open = physics.move({ x: 0, y: 2.15, z: 0 }, { x: 1, y: -0.03, z: 0 });
    expect(open.position.x).toBeGreaterThan(0.65);
  });
});
