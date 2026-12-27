import { describe, expect, it } from 'vitest';
import { STAR_SHARD_SPOTS } from '../src/game/starShards';
import { WORLD_RADIUS } from '../src/game/terrain';

describe('shared star shard route',()=>{
  it('contains five uniquely named discoveries',()=>{
    expect(STAR_SHARD_SPOTS).toHaveLength(5);
    expect(new Set(STAR_SHARD_SPOTS.map((spot)=>spot.id)).size).toBe(5);
  });

  it('places every discovery inside the generated island',()=>{
    for(const spot of STAR_SHARD_SPOTS) {
      expect(Math.abs(spot.x)).toBeLessThanOrEqual(WORLD_RADIUS);
      expect(Math.abs(spot.z)).toBeLessThanOrEqual(WORLD_RADIUS);
    }
  });
});
