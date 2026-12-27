import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { BlockWorld } from '../src/game/BlockWorld';

describe('player block collision',()=>{
  let world:BlockWorld|undefined;

  afterEach(()=>{
    if(world) {
      world.dispose();
    }
  });

  it('allows walking on the surface but blocks a placed block at body height',()=>{
    world=new BlockWorld(new THREE.Scene());
    const x=18;
    const z=18;
    const feetY=world.surfaceHeight(x,z)+0.5;
    const blocker={x,y:world.surfaceHeight(x,z)+1,z,type:'wood' as const};

    expect(world.isPlayerBlocked(x,z,feetY)).toBe(false);
    world.applyRemoteBlockEdit('place',blocker);
    expect(world.isPlayerBlocked(x,z,feetY)).toBe(true);
    world.applyRemoteBlockEdit('remove',blocker);
    expect(world.isPlayerBlocked(x,z,feetY)).toBe(false);
  });

  it('detects blocks when the player overlaps the edge of a block cell',()=>{
    world=new BlockWorld(new THREE.Scene());
    const x=18;
    const z=18;
    const feetY=world.surfaceHeight(x,z)+0.5;
    const blocker={x,y:world.surfaceHeight(x,z)+1,z,type:'stone' as const};
    world.applyRemoteBlockEdit('place',blocker);
    expect(world.isPlayerBlocked(x+0.6,z,feetY)).toBe(true);
  });

  it('prevents placing a block inside the player while allowing nearby placement',()=>{
    world=new BlockWorld(new THREE.Scene());
    const x=18;
    const z=18;
    const player={x,y:world.surfaceHeight(x,z)+2.15,z};
    expect(world.canPlaceBlockAt(x,world.surfaceHeight(x,z)+1,z,player)).toBe(false);
    expect(world.canPlaceBlockAt(x+2,world.surfaceHeight(x+2,z)+1,z,player)).toBe(true);
  });

  it('rejects placement in an already occupied cell',()=>{
    world=new BlockWorld(new THREE.Scene());
    const x=18;
    const z=18;
    const y=world.surfaceHeight(x,z)+1;
    world.applyRemoteBlockEdit('place',{x,y,z,type:'stone'});
    expect(world.canPlaceBlockAt(x,y,z)).toBe(false);
  });
});
