import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BlockWorld } from '../src/game/BlockWorld';
import { collisionChunkCoordinate } from '../src/game/collisionChunks';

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
  it('starts with a flat empty build plot and no generated landmarks or trees',()=>{
    const world=new BlockWorld(new THREE.Scene());
    try {
      const blocks=world.serialize();
      expect(blocks).toHaveLength(39*39*3);
      expect(blocks.every(block=>block.y<=0)).toBe(true);
      expect(blocks.some(block=>block.type==='wood'||block.type==='leaves'||block.type==='crystal')).toBe(false);
      for(const [x,z] of [[-19,-19],[0,0],[19,19]]) {
        expect(world.surfaceHeight(x!,z!)).toBe(0);
      }
      world.applyRemoteBlockEdit('place',{x:0,y:8,z:0,type:'grass'});
      expect(world.surfaceHeight(0,0)).toBe(0);
      const savedBlocks=world.serialize();
      expect(world.load(savedBlocks,1337)).toBe(true);
      expect(world.surfaceHeight(0,0)).toBe(0);
      expect(world.surfaceHeight(25,25)).toBe(-3);
    } finally {
      world.dispose();
    }
  });

  it('preserves the loaded world seed for future saves',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    try {
      expect(world.worldSeed).toBe(1337);
      expect(world.load([{x:0,y:0,z:0,type:'stone'}],98765)).toBe(true);
      expect(world.worldSeed).toBe(98765);
    } finally {
      world.dispose();
    }
  });

  it('keeps collision column and chunk indexes in sync with edits',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    try {
      world.load([
        {x:0,y:0,z:0,type:'stone'},
        {x:0,y:12,z:0,type:'wood'},
        {x:4,y:-4,z:4,type:'sand'},
        {x:8,y:1,z:8,type:'crystal'},
      ],1337);

      const centerChunkX = collisionChunkCoordinate(0);
      const centerChunkZ = collisionChunkCoordinate(0);
      const outsideChunkX = collisionChunkCoordinate(8);
      const outsideChunkZ = collisionChunkCoordinate(8);
      const chunk = world.collisionChunkRecords(centerChunkX,centerChunkZ);
      expect(chunk.map(block=>`${block.x},${block.y},${block.z}`).sort()).toEqual([
        '0,0,0',
        '0,12,0',
        '4,-4,4',
      ]);
      expect(world.collisionColumnRecords(0,0).map(block=>block.y)).toEqual([0,12]);
      expect(world.collisionChunkRecords(outsideChunkX,outsideChunkZ)).toEqual([
        {x:8,y:1,z:8,type:'crystal'},
      ]);

      world.applyRemoteBlockEdit('remove',{x:0,y:0,z:0,type:'stone'});
      world.applyRemoteBlockEdit('place',{x:0,y:6,z:0,type:'glowstone'});

      expect(world.collisionColumnRecords(0,0).map(block=>block.y)).toEqual([6,12]);
      expect(world.collisionChunkRecords(centerChunkX,centerChunkZ).map(block=>block.y).sort((a,b)=>a-b)).toEqual([-4,6,12]);
    } finally {
      world.dispose();
    }
  });

  it('rejects an invalid world load without destroying the current world',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    try {
      world.load([{x:0,y:0,z:0,type:'stone'}],1337);
      const before=world.serialize();
      expect(world.load([
        {x:1,y:0,z:0,type:'grass'},
        {x:1,y:0,z:0,type:'wood'},
      ],99)).toBe(false);
      expect(world.serialize()).toEqual(before);
      expect(world.load([{x:Number.NaN,y:0,z:0,type:'stone'} as never],99)).toBe(false);
      expect(world.serialize()).toEqual(before);
    } finally {
      world.dispose();
    }
  });

  it('ignores malformed remote edits without touching valid world data',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    try {
      world.load([{x:0,y:0,z:0,type:'stone'}],1337);
      const before=world.serialize();
      world.applyRemoteBlockEdit('place',{x:Number.NaN,y:0,z:0,type:'wood'} as never);
      world.applyRemoteBlockEdit('place',{x:0,y:0,z:0,type:'lava'} as never);
      expect(world.serialize()).toEqual(before);
    } finally {
      world.dispose();
    }
  });

  it('breaks the block under the center reticle and updates the world',()=>{
    const {world,camera}=createTargetWorld();
    try {
      expect(world.count).toBeGreaterThan(0);
      const broken=world.breakTargetRecord(camera);
      expect(broken).toEqual({x:0,y:0,z:0,type:'stone'});
      expect(world.serialize()).not.toContainEqual({x:0,y:0,z:0,type:'stone'});
      expect(world.count).toBe(0);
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

  it('allows blocks to be stacked vertically by aiming straight down',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    world.load([{x:0,y:0,z:0,type:'stone'}],1337);
    const camera=new THREE.PerspectiveCamera(60,1,0.1,30);
    camera.up.set(0,0,-1);
    camera.position.set(0,6,0);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    try {
      const first=world.placeTargetRecord(camera,'wood',{x:8,y:8,z:8});
      expect(first).not.toBeNull();
      expect(first!.x).toBe(0);
      expect(first!.y).toBe(1);
      expect(first!.z).toBeCloseTo(0);
      camera.updateMatrixWorld(true);
      scene.updateMatrixWorld(true);
      const second=world.placeTargetRecord(camera,'wood',{x:8,y:8,z:8});
      expect(second).not.toBeNull();
      expect(second!.x).toBe(0);
      expect(second!.y).toBe(2);
      expect(second!.z).toBeCloseTo(0);
    } finally {
      world.dispose();
    }
  });

  it('makes a player-built wood-and-leaves tree sway after block placement',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    try {
      world.load([{x:14,y:0,z:10,type:'stone'}],1337);
      for(let y=1;y<=4;y++) {
        world.applyRemoteBlockEdit('place',{x:10,y,z:10,type:'wood'});
      }
      world.applyRemoteBlockEdit('place',{x:11,y:3,z:10,type:'leaves'});
      world.applyRemoteBlockEdit('place',{x:9,y:5,z:10,type:'leaves'});

      const wood=scene.children.find(item=>item.name==='blocks-wood') as THREE.InstancedMesh;
      const leaves=scene.children.find(item=>item.name==='blocks-leaves') as THREE.InstancedMesh;
      const stone=scene.children.find(item=>item.name==='blocks-stone') as THREE.InstancedMesh;
      expect(wood.count).toBe(4);
      expect(leaves.count).toBe(2);

      const woodBefore=new THREE.Matrix4();
      const leafBefore=new THREE.Matrix4();
      const topLeafBefore=new THREE.Matrix4();
      const stoneBefore=new THREE.Matrix4();
      const woodAfter=new THREE.Matrix4();
      const leafAfter=new THREE.Matrix4();
      const topLeafAfter=new THREE.Matrix4();
      const stoneAfter=new THREE.Matrix4();
      wood.getMatrixAt(3,woodBefore);
      leaves.getMatrixAt(0,leafBefore);
      leaves.getMatrixAt(1,topLeafBefore);
      stone.getMatrixAt(0,stoneBefore);

      expect(world.reactToTreeImpact(10,9,0,1,1000)).toBe(true);
      world.update(1016,0.016);
      wood.getMatrixAt(3,woodAfter);
      leaves.getMatrixAt(0,leafAfter);
      leaves.getMatrixAt(1,topLeafAfter);
      stone.getMatrixAt(0,stoneAfter);

      expect(woodAfter.equals(woodBefore)).toBe(false);
      expect(leafAfter.equals(leafBefore)).toBe(false);
      expect(topLeafAfter.equals(topLeafBefore)).toBe(false);
      expect(stoneAfter.equals(stoneBefore)).toBe(true);
    } finally {
      world.dispose();
    }
  });

  it('makes a contacted tree sway without moving nearby stone blocks',()=>{
    const scene=new THREE.Scene();
    const world=new BlockWorld(scene);
    try {
      world.load([
        {x:0,y:1,z:0,type:'wood'},
        {x:0,y:2,z:0,type:'wood'},
        {x:0,y:3,z:0,type:'wood'},
        {x:0,y:4,z:0,type:'wood'},
        {x:0,y:2,z:1,type:'leaves'},
        {x:0,y:3,z:1,type:'leaves'},
        {x:3,y:0,z:0,type:'stone'},
      ],1337);
      const wood=scene.children.find(item=>item.name==='blocks-wood') as THREE.InstancedMesh;
      const stone=scene.children.find(item=>item.name==='blocks-stone') as THREE.InstancedMesh;
      const woodBefore=new THREE.Matrix4();
      const stoneBefore=new THREE.Matrix4();
      const woodAfter=new THREE.Matrix4();
      const stoneAfter=new THREE.Matrix4();
      wood.getMatrixAt(3,woodBefore);
      stone.getMatrixAt(0,stoneBefore);

      expect(world.reactToTreeImpact(0,-1,0,1,1000)).toBe(true);
      world.update(1016,0.016);
      wood.getMatrixAt(3,woodAfter);
      stone.getMatrixAt(0,stoneAfter);
      expect(woodAfter.equals(woodBefore)).toBe(false);
      expect(stoneAfter.equals(stoneBefore)).toBe(true);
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
