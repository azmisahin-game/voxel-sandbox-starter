import { describe, expect, it } from 'vitest';
import { biomeAt, hash2D, terrainHeight, WORLD_RADIUS } from '../src/game/terrain';

describe('deterministic terrain helpers',()=>{
  it('returns a stable height for the same coordinates and seed',()=>{
    expect(terrainHeight(4,-8,77)).toBe(terrainHeight(4,-8,77));
  });

  it('changes hash deterministically with coordinates',()=>{
    expect(hash2D(1,1,10)).not.toBe(hash2D(2,1,10));
  });

  it('keeps generated heights inside the supported island range',()=>{
    for(let x=-WORLD_RADIUS;x<=WORLD_RADIUS;x++) for(let z=-WORLD_RADIUS;z<=WORLD_RADIUS;z++) {
      expect(terrainHeight(x,z,1337)).toBeGreaterThanOrEqual(1);
      expect(terrainHeight(x,z,1337)).toBeLessThanOrEqual(7);
    }
  });

  it('assigns three distinct regions to the intended biomes',()=>{
    expect(biomeAt(0,0)).toBe('meadow');
    expect(biomeAt(-10,8)).toBe('sun-dunes');
    expect(biomeAt(10,-10)).toBe('frost-peaks');
  });

  it('produces repeatable terrain for a different world seed',()=>{
    expect(terrainHeight(8,-12,41)).toBe(terrainHeight(8,-12,41));
  });
});
