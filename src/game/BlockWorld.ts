import * as THREE from 'three';
import { BLOCK_TYPES, type BlockType } from './blockTypes';
import { blockKey, type BlockRecord } from './worldData';
import { biomeAt, hash2D, terrainHeight, WORLD_RADIUS } from './terrain';

export class BlockWorld {
  private readonly blocks = new Map<string,BlockRecord>();
  private readonly meshes:THREE.InstancedMesh[] = [];
  private readonly instanceKeys = new Map<THREE.InstancedMesh,string[]>();
  private readonly meshTypes = new Map<THREE.InstancedMesh,BlockType>();
  private readonly geometry = new THREE.BoxGeometry(1,1,1);
  private readonly materials = new Map<BlockType,THREE.MeshStandardMaterial>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly center = new THREE.Vector2(0,0);
  private readonly water:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshStandardMaterial>;
  private seed = 1337;

  constructor(private readonly scene:THREE.Scene) {
    for (const type of BLOCK_TYPES) this.materials.set(type.id,new THREE.MeshStandardMaterial({
      color:type.color,
      roughness:type.id==='leaves'?0.92:type.id==='crystal'?0.24:type.id==='glass'?0.16:type.id==='glowstone'?0.38:0.86,
      metalness:type.id==='crystal'?0.18:type.id==='glass'?0.08:0,
      transparent:type.id==='leaves'||type.id==='glass',
      opacity:type.id==='leaves'?0.94:type.id==='glass'?0.38:1,
      depthWrite:type.id!=='glass',
      emissive:type.id==='crystal'?0x1a7788:type.id==='glowstone'?0x9a641d:0x000000,
      emissiveIntensity:type.id==='crystal'?0.72:type.id==='glowstone'?0.85:0,
    }));
    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(120,120),
      new THREE.MeshStandardMaterial({
        color:0x48b5c5,roughness:0.2,metalness:0.12,transparent:true,opacity:0.82,
        emissive:0x0b596b,emissiveIntensity:0.16,
      }),
    );
    this.water.name='lagoon-water';
    this.water.rotation.x=-Math.PI/2;
    this.water.position.y=-0.43;
    this.scene.add(this.water);
    this.generate(1337);
  }

  generate(seed:number):void {
    this.seed=Math.trunc(seed); this.blocks.clear();
    for(let x=-WORLD_RADIUS;x<=WORLD_RADIUS;x++) for(let z=-WORLD_RADIUS;z<=WORLD_RADIUS;z++) {
      const top=terrainHeight(x,z,this.seed);
      const biome=biomeAt(x,z);
      const surface:BlockType=biome==='sun-dunes'?'sand':biome==='frost-peaks'&&top>=4?'snow':'grass';
      const underlay:BlockType=surface==='sand'?'sand':'dirt';
      this.add({x,y:top,z,type:surface});
      this.add({x,y:top-1,z,type:underlay});
      this.add({x,y:top-2,z,type:'stone'});

      const treeSpot=hash2D(x,z,this.seed)>0.991;
      if(treeSpot&&biome==='meadow'&&(Math.abs(x)>4||Math.abs(z)>4)
        &&Math.abs(x)<WORLD_RADIUS-3&&Math.abs(z)<WORLD_RADIUS-3) {
        this.createTree(x,top+1,z);
      }
    }

    this.createTree(-7,terrainHeight(-7,3,this.seed)+1,3);
    this.createTree(6,terrainHeight(6,6,this.seed)+1,6);
    this.createCrystalSanctuary(10,-10);
    this.createSunstoneRuins(-11,8);
    this.rebuildMeshes();
  }

  private createTree(x:number,y:number,z:number):void {
    for(let i=0;i<4;i++) this.add({x,y:y+i,z,type:'wood'});
    for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) for(let dy=1;dy<=3;dy++) {
      if(Math.abs(dx)+Math.abs(dz)+(dy===3?1:0)>4) continue;
      if(dx===0&&dz===0&&dy<3) continue;
      this.add({x:x+dx,y:y+dy,z:z+dz,type:'leaves'});
    }
  }

  private createCrystalSanctuary(x:number,z:number):void {
    const base=terrainHeight(x,z,this.seed)+1;
    for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) {
      if(Math.abs(dx)+Math.abs(dz)>3) continue;
      this.add({x:x+dx,y:base,z:z+dz,type:'stone'});
    }
    for(let i=0;i<6;i++) {
      this.add({x,y:base+1+i,z,type:'crystal'});
      if(i<3) this.add({x:x+1,y:base+1+i,z:z+1,type:'crystal'});
    }
    this.add({x:x-1,y:base+1,z,type:'crystal'});
    this.add({x:x+1,y:base+1,z,type:'crystal'});
  }

  private createSunstoneRuins(x:number,z:number):void {
    const base=terrainHeight(x,z,this.seed)+1;
    for(let dx=-2;dx<=2;dx++) this.add({x:x+dx,y:base,z,type:'stone'});
    for(const offset of [-2,2]) {
      for(let y=1;y<=3;y++) this.add({x:x+offset,y:base+y,z,type:'sand'});
    }
    this.add({x:x-1,y:base+4,z,type:'sand'});
    this.add({x,y:base+4,z,type:'sand'});
    this.add({x:x+1,y:base+4,z,type:'sand'});
  }

  private add(block:BlockRecord):void {
    this.blocks.set(blockKey(block.x,block.y,block.z),block);
  }

  /** Rebuild only the affected material batch when a single block changes. */
  private rebuildMeshes(onlyTypes?:BlockType[]):void {
    const types=onlyTypes??BLOCK_TYPES.map((block)=>block.id);
    for(const type of types) {
      for(let index=this.meshes.length-1;index>=0;index--) {
        const old=this.meshes[index]!;
        if(this.meshTypes.get(old)!==type) continue;
        this.scene.remove(old);
        old.dispose();
        this.instanceKeys.delete(old);
        this.meshTypes.delete(old);
        this.meshes.splice(index,1);
      }

      const records=[...this.blocks.values()].filter((block)=>block.type===type);
      const material=this.materials.get(type);
      if(!records.length||!material) continue;
      const mesh=new THREE.InstancedMesh(this.geometry,material,records.length);
      mesh.name=`blocks-${type}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const keys:string[]=[];
      const matrix=new THREE.Matrix4();
      records.forEach((block,index)=>{
        matrix.makeTranslation(block.x,block.y,block.z);
        mesh.setMatrixAt(index,matrix);
        keys.push(blockKey(block.x,block.y,block.z));
      });
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
      this.meshes.push(mesh);
      this.instanceKeys.set(mesh,keys);
      this.meshTypes.set(mesh,type);
    }
  }

  surfaceHeight(x:number,z:number):number {
    return terrainHeight(Math.round(x),Math.round(z),this.seed);
  }

  /** Test the player's small horizontal footprint against solid blocks above the ground. */
  isPlayerBlocked(x:number,z:number,feetY:number):boolean {
    const minX=Math.floor(x-0.34);
    const maxX=Math.ceil(x+0.34);
    const minZ=Math.floor(z-0.34);
    const maxZ=Math.ceil(z+0.34);
    const minY=Math.floor(feetY);
    const maxY=Math.ceil(feetY+1.8);

    for(let blockX=minX;blockX<=maxX;blockX++) {
      if(Math.abs(blockX-x)>0.84) continue;
      for(let blockZ=minZ;blockZ<=maxZ;blockZ++) {
        if(Math.abs(blockZ-z)>0.84) continue;
        for(let blockY=minY;blockY<=maxY;blockY++) {
          const block=this.blocks.get(blockKey(blockX,blockY,blockZ));
          if(!block) continue;
          if(blockY+0.5>feetY && blockY-0.5<feetY+1.8) return true;
        }
      }
    }
    return false;
  }

  castFrom(camera:THREE.Camera):THREE.Intersection<THREE.Object3D>|undefined {
    this.raycaster.setFromCamera(this.center,camera);
    this.raycaster.far=7;
    return this.raycaster.intersectObjects(this.meshes,false)[0];
  }

  breakTargetRecord(camera:THREE.Camera):BlockRecord|null {
    const hit=this.castFrom(camera);
    if(!hit||hit.instanceId===undefined||!(hit.object instanceof THREE.InstancedMesh)) return null;
    const key=this.instanceKeys.get(hit.object)?.[hit.instanceId];
    if(!key) return null;
    const block=this.blocks.get(key);
    if(!block) return null;
    const removed={...block};
    this.blocks.delete(key);
    this.rebuildMeshes([block.type]);
    return removed;
  }

  breakTarget(camera:THREE.Camera):BlockType|null {
    return this.breakTargetRecord(camera)?.type??null;
  }

  placeTargetRecord(camera:THREE.Camera,type:BlockType):BlockRecord|null {
    const hit=this.castFrom(camera);
    if(!hit?.face) return null;
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const p=hit.point.clone().addScaledVector(normal,0.51);
    const x=Math.round(p.x),y=Math.round(p.y),z=Math.round(p.z);
    if(Math.abs(x)>WORLD_RADIUS+2||Math.abs(z)>WORLD_RADIUS+2||y < -3||y>32) return null;
    const key=blockKey(x,y,z);
    if(this.blocks.has(key)) return null;
    const placed={x,y,z,type};
    this.add(placed);
    this.rebuildMeshes([type]);
    return placed;
  }

  placeTarget(camera:THREE.Camera,type:BlockType):boolean {
    return this.placeTargetRecord(camera,type)!==null;
  }

  applyRemoteBlockEdit(action:'place'|'remove',block:BlockRecord):void {
    const key=blockKey(block.x,block.y,block.z);
    if(action==='remove') {
      const existing=this.blocks.get(key);
      if(existing&&this.blocks.delete(key)) this.rebuildMeshes([existing.type]);
      return;
    }
    if(this.blocks.has(key)||Math.abs(block.x)>WORLD_RADIUS+2||Math.abs(block.z)>WORLD_RADIUS+2||block.y < -3||block.y>32) return;
    this.add({...block});
    this.rebuildMeshes([block.type]);
  }

  serialize():BlockRecord[] {
    return [...this.blocks.values()].map(block=>({...block}));
  }

  load(records:BlockRecord[],seed:number):void {
    this.seed=seed;
    this.blocks.clear();
    for(const block of records) this.add({...block});
    this.rebuildMeshes();
  }

  update(timeMs:number):void {
    this.water.position.y=-0.43+Math.sin(timeMs*0.00055)*0.018;
    this.water.material.opacity=0.79+Math.sin(timeMs*0.00032)*0.035;
  }

  dispose():void {
    for(const mesh of this.meshes) {
      this.scene.remove(mesh);
      mesh.dispose();
    }
    this.meshes.length=0;
    this.instanceKeys.clear();
    this.meshTypes.clear();
    this.scene.remove(this.water);
    this.geometry.dispose();
    this.water.geometry.dispose();
    this.water.material.dispose();
    for(const material of this.materials.values()) material.dispose();
    this.materials.clear();
    this.blocks.clear();
  }

  get count():number { return this.blocks.size; }
}
