import { describe, expect, it } from 'vitest';
import { hash2D, terrainHeight } from '../src/game/terrain';
describe('deterministic terrain helpers',()=>{
  it('returns a stable height for the same coordinates and seed',()=>{
    expect(terrainHeight(4,-8,77)).toBe(terrainHeight(4,-8,77));
  });
  it('changes hash deterministically with coordinates',()=>{
    expect(hash2D(1,1,10)).not.toBe(hash2D(2,1,10));
  });
  it('keeps generated surface heights in the supported range',()=>{
    for(let x=-40;x<=40;x++) for(let z=-40;z<=40;z++){
      expect(terrainHeight(x,z,1337)).toBeGreaterThanOrEqual(0);
      expect(terrainHeight(x,z,1337)).toBeLessThanOrEqual(2);
    }
  });
});