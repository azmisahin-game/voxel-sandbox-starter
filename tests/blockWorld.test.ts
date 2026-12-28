import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BlockWorld } from '../src/game/BlockWorld';

function createTargetWorld():{world:BlockWorld;camera:THREE.PerspectiveCamera;scene:THREE.Scene} {
  const scene=new THREE.Scene();
  const world=new BlockWorld(scene);
  world.load([{x:0,y:0,z:0,type:'stone'}],1337);
  const camera=new THREE.PerspectiveCamera(60,1,0.1,30);
  camera.position.set(0,0,5);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  return {world,camera,scene};
}

describe('voxel block interactions',()=>{
  it('breaks the block under the center reticle and updates the world',()=>{
    const {world,camera}=createTargetWorld();
    try {
      expect(world.count).toBeGreaterThan(0);
      const broken=world.breakTargetRecord(camera);
      expect(broken).toEqual({x:0,y:0,z:0,type:'stone'});
      expect(world.serialize()).not.toContainEqual({x:0,y:0,z:0,type:'stone'});
      expect(world.count).toBeGreaterThan(0);
    } finally {
      world.dispose();
    }
  });

  it('places the selected block on the face under the center reticle',()=>{
    const {world,camera}=createTargetWorld();
    try {
      const placed=world.placeTargetRecord(camera,'wood',{x:8,y:8,z:8});
      expect(placed).toEqual({x:0,y:0,z:1,type:'wood'});
      expect(world.serialize()).toContainEqual({x:0,y:0,z:1,type:'wood'});
    } finally {
      world.dispose();
    }
  });

  it('does not place a block inside the player collision space',()=>{
    const {world,camera}=createTargetWorld();
    try {
      const placed=world.placeTargetRecord(camera,'wood',{x:0,y:0,z:1});
      expect(placed).toBeNull();
      expect(world.serialize()).not.toContainEqual({x:0,y:0,z:1,type:'wood'});
    } finally {
      world.dispose();
    }
  });
});
