import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { BlockWorld } from '../src/game/BlockWorld';
import { PLAYER_GROUND_OFFSET, PLAYER_STANDING_HEIGHT } from '../src/game/playerBounds';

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

  it('keeps the trunk solid while allowing the soft canopy to be crossed',()=>{
    world=new BlockWorld(new THREE.Scene());
    world.generate(1337);
    const x=-7;
    const z=3;
    const feetY=world.surfaceHeight(x,z)+0.5;
    expect(world.isPlayerBlocked(x,z,feetY)).toBe(true);
    const leaf=world.serialize().find(block=>block.type==='leaves'&&block.x===x+1&&block.z===z);
    expect(leaf).toBeDefined();
    expect(world.isPlayerBlocked(leaf!.x,leaf!.z,leaf!.y-0.25)).toBe(false);
  });

  it('uses the shared player ground offset when checking saved positions',()=>{
    world=new BlockWorld(new THREE.Scene());
    const x=18;
    const z=18;
    const playerY=world.surfaceHeight(x,z)+PLAYER_STANDING_HEIGHT;
    expect(world.isPlayerBlocked(x,z,playerY-PLAYER_GROUND_OFFSET)).toBe(false);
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

  it('can target and break a block beyond the old seven-unit third-person ray limit',()=>{
    const scene=new THREE.Scene();
    world=new BlockWorld(scene);
    const target={x:0,y:16,z:0,type:'stone' as const};
    world.applyRemoteBlockEdit('place',target);
    const camera=new THREE.PerspectiveCamera(72,1,0.1,120);
    camera.position.set(0,16,12);
    camera.lookAt(0,16,0);
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);

    expect(world.castFrom(camera)).toBeDefined();
    expect(world.breakTargetRecord(camera)).toMatchObject(target);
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
