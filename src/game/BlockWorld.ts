import * as THREE from 'three';
import { BLOCK_TYPES, type BlockType } from './blockTypes';
import { blockKey, type BlockRecord } from './worldData';
import { hash2D, terrainHeight } from './terrain';
const WORLD_RADIUS = 13;
export class BlockWorld {
  private readonly blocks = new Map<string,BlockRecord>();
  private readonly meshes:THREE.InstancedMesh[] = [];
  private readonly instanceKeys = new Map<THREE.InstancedMesh,string[]>();
  private readonly geometry = new THREE.BoxGeometry(1,1,1);
  private readonly materials = new Map<BlockType,THREE.MeshStandardMaterial>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly center = new THREE.Vector2(0,0);
  private seed = 1337;
  constructor(private readonly scene:THREE.Scene) {
    for (const type of BLOCK_TYPES) this.materials.set(type.id,new THREE.MeshStandardMaterial({
      color:type.color,roughness:type.id==='leaves'?0.92:0.86,
      transparent:type.id==='leaves',opacity:type.id==='leaves'?0.94:1,
    }));
    this.generate(1337);
  }
  generate(seed:number):void {
    this.seed=Math.trunc(seed); this.blocks.clear();
    for(let x=-WORLD_RADIUS;x<=WORLD_RADIUS;x++) for(let z=-WORLD_RADIUS;z<=WORLD_RADIUS;z++) {
      const top=terrainHeight(x,z,this.seed);
      this.add({x,y:top,z,type:'grass'}); this.add({x,y:top-1,z,type:'dirt'}); this.add({x,y:top-2,z,type:'stone'});
      const treeSpot=hash2D(x,z,this.seed)>0.982;
      if(treeSpot&&(Math.abs(x)>3||Math.abs(z)>3)&&Math.abs(x)<WORLD_RADIUS-2&&Math.abs(z)<WORLD_RADIUS-2) this.createTree(x,top+1,z);
    }
    this.createTree(-5,terrainHeight(-5,-3,this.seed)+1,-3);
    this.createTree(6,terrainHeight(6,4,this.seed)+1,4);
    this.rebuildMeshes();
  }
  private createTree(x:number,y:number,z:number):void {
    for(let i=0;i<3;i++) this.add({x,y:y+i,z,type:'wood'});
    for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) for(let dy=1;dy<=3;dy++) {
      if(Math.abs(dx)+Math.abs(dz)+(dy===3?1:0)>4) continue;
      if(dx===0&&dz===0&&dy<3) continue;
      this.add({x:x+dx,y:y+dy,z:z+dz,type:'leaves'});
    }
  }
  private add(block:BlockRecord):void { this.blocks.set(blockKey(block.x,block.y,block.z),block); }
  private rebuildMeshes():void {
    for(const mesh of this.meshes) this.scene.remove(mesh);
    this.meshes.length=0; this.instanceKeys.clear();
    const grouped=new Map<BlockType,BlockRecord[]>();
    for(const block of this.blocks.values()) {
      const group=grouped.get(block.type)??[]; group.push(block); grouped.set(block.type,group);
    }
    const matrix=new THREE.Matrix4();
    for(const type of BLOCK_TYPES) {
      const records=grouped.get(type.id); const material=this.materials.get(type.id);
      if(!records?.length||!material) continue;
      const mesh=new THREE.InstancedMesh(this.geometry,material,records.length);
      mesh.name=`blocks-${type.id}`; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const keys:string[]=[];
      records.forEach((block,index)=>{ matrix.makeTranslation(block.x,block.y,block.z); mesh.setMatrixAt(index,matrix); keys.push(blockKey(block.x,block.y,block.z)); });
      mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere(); this.scene.add(mesh);
      this.meshes.push(mesh); this.instanceKeys.set(mesh,keys);
    }
  }
  surfaceHeight(x:number,z:number):number { return terrainHeight(Math.round(x),Math.round(z),this.seed); }
  castFrom(camera:THREE.Camera):THREE.Intersection<THREE.Object3D>|undefined {
    this.raycaster.setFromCamera(this.center,camera); this.raycaster.far=7;
    return this.raycaster.intersectObjects(this.meshes,false)[0];
  }
  breakTargetRecord(camera:THREE.Camera):BlockRecord|null {
    const hit=this.castFrom(camera);
    if(!hit||hit.instanceId===undefined||!(hit.object instanceof THREE.InstancedMesh)) return null;
    const key=this.instanceKeys.get(hit.object)?.[hit.instanceId]; if(!key) return null;
    const block=this.blocks.get(key); if(!block) return null;
    const removed={...block}; this.blocks.delete(key); this.rebuildMeshes(); return removed;
  }
  breakTarget(camera:THREE.Camera):BlockType|null {
    return this.breakTargetRecord(camera)?.type??null;
  }
  placeTargetRecord(camera:THREE.Camera,type:BlockType):BlockRecord|null {
    const hit=this.castFrom(camera); if(!hit?.face) return null;
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const p=hit.point.clone().addScaledVector(normal,0.51);
    const x=Math.round(p.x),y=Math.round(p.y),z=Math.round(p.z);
    if(Math.abs(x)>WORLD_RADIUS+2||Math.abs(z)>WORLD_RADIUS+2||y < -3||y>24) return null;
    const key=blockKey(x,y,z); if(this.blocks.has(key)) return null;
    const placed={x,y,z,type}; this.add(placed); this.rebuildMeshes(); return placed;
  }
  placeTarget(camera:THREE.Camera,type:BlockType):boolean {
    return this.placeTargetRecord(camera,type)!==null;
  }
  applyRemoteBlockEdit(action:'place'|'remove',block:BlockRecord):void {
    const key=blockKey(block.x,block.y,block.z);
    if(action==='remove') {
      if(this.blocks.delete(key)) this.rebuildMeshes();
      return;
    }
    if(this.blocks.has(key)||Math.abs(block.x)>WORLD_RADIUS+2||Math.abs(block.z)>WORLD_RADIUS+2||block.y < -3||block.y>24) return;
    this.add({...block}); this.rebuildMeshes();
  }
  serialize():BlockRecord[] { return [...this.blocks.values()].map(block=>({...block})); }
  load(records:BlockRecord[],seed:number):void {
    this.seed=seed; this.blocks.clear(); for(const block of records) this.add({...block}); this.rebuildMeshes();
  }
  get count():number { return this.blocks.size; }
}