import * as THREE from 'three';
import { BLOCK_TYPES, type BlockType } from './blockTypes';
import { blockKey, type BlockRecord } from './worldData';
import { biomeAt, hash2D, terrainHeight, WORLD_RADIUS } from './terrain';
import { PLAYER_BODY_HEIGHT, PLAYER_COLLISION_RADIUS, PLAYER_GROUND_OFFSET } from './playerBounds';
import { PHYSICS_COLLISION_CHUNK_SIZE, collisionChunkStart } from './collisionChunks';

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
  private readonly targetOutline:THREE.LineSegments;
  private readonly placementPreview:THREE.Mesh<THREE.BoxGeometry,THREE.MeshBasicMaterial>;
  private seed = 1337;
  private collisionRevisionValue = 0;
  private collisionResetRequired = true;
  private readonly changedCollisionColumns = new Set<string>();

  get collisionRevision(): number { return this.collisionRevisionValue; }

  consumeCollisionChanges(): { reset: boolean; revision: number; columns: Array<{ x: number; z: number }> } {
    const reset = this.collisionResetRequired;
    const columns = [...this.changedCollisionColumns].map(key => {
      const [x, z] = key.split(',').map(Number);
      return { x: x!, z: z! };
    });
    this.collisionResetRequired = false;
    this.changedCollisionColumns.clear();
    return { reset, revision: this.collisionRevisionValue, columns };
  }

  collisionChunkRecords(chunkX: number, chunkZ: number): BlockRecord[] {
    const records: BlockRecord[] = [];
    const minX = collisionChunkStart(chunkX);
    const minZ = collisionChunkStart(chunkZ);
    const maxX = minX + PHYSICS_COLLISION_CHUNK_SIZE - 1;
    const maxZ = minZ + PHYSICS_COLLISION_CHUNK_SIZE - 1;
    for (let x = minX; x <= maxX; x += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let y = -64; y <= 256; y += 1) {
          const block = this.blocks.get(blockKey(x, y, z));
          if (block) records.push({ ...block });
        }
      }
    }
    return records;
  }

  collisionColumnRecords(x: number, z: number): BlockRecord[] {
    const records: BlockRecord[] = [];
    for (let y = -64; y <= 256; y += 1) {
      const block = this.blocks.get(blockKey(x, y, z));
      if (block) records.push({ ...block });
    }
    return records;
  }

  private markCollisionColumnChanged(x: number, z: number): void {
    this.changedCollisionColumns.add(`${x},${z}`);
    this.collisionRevisionValue += 1;
  }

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

    const outlineBox=new THREE.BoxGeometry(1.035,1.035,1.035);
    const outlineGeometry=new THREE.EdgesGeometry(outlineBox);
    outlineBox.dispose();
    const outlineMaterial=new THREE.LineBasicMaterial({color:0xffd66e,transparent:true,opacity:0.98,depthTest:true});
    this.targetOutline=new THREE.LineSegments(outlineGeometry,outlineMaterial);
    this.targetOutline.visible=false;
    this.targetOutline.renderOrder=5;
    this.scene.add(this.targetOutline);

    const previewGeometry=new THREE.BoxGeometry(0.96,0.96,0.96);
    const previewMaterial=new THREE.MeshBasicMaterial({
      color:0x75d99a,transparent:true,opacity:0.38,depthWrite:false,
    });
    this.placementPreview=new THREE.Mesh(previewGeometry,previewMaterial);
    this.placementPreview.visible=false;
    this.placementPreview.renderOrder=4;
    this.scene.add(this.placementPreview);

    this.generate(1337);
  }

  generate(seed:number):void {
    this.seed=Math.trunc(seed); this.blocks.clear();
    this.collisionResetRequired=true; this.changedCollisionColumns.clear(); this.collisionRevisionValue+=1;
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
    this.markCollisionColumnChanged(block.x,block.z);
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

  /** Test the player's full body volume against every solid block it overlaps. */
  isPlayerBlocked(x:number,z:number,feetY:number):boolean {
    const minX=Math.floor(x-PLAYER_COLLISION_RADIUS-0.5);
    const maxX=Math.ceil(x+PLAYER_COLLISION_RADIUS+0.5);
    const minZ=Math.floor(z-PLAYER_COLLISION_RADIUS-0.5);
    const maxZ=Math.ceil(z+PLAYER_COLLISION_RADIUS+0.5);
    const minY=Math.floor(feetY-0.5);
    const maxY=Math.ceil(feetY+PLAYER_BODY_HEIGHT+0.5);

    for(let blockX=minX;blockX<=maxX;blockX++) {
      if(x+PLAYER_COLLISION_RADIUS<=blockX-0.5||x-PLAYER_COLLISION_RADIUS>=blockX+0.5) continue;
      for(let blockZ=minZ;blockZ<=maxZ;blockZ++) {
        if(z+PLAYER_COLLISION_RADIUS<=blockZ-0.5||z-PLAYER_COLLISION_RADIUS>=blockZ+0.5) continue;
        for(let blockY=minY;blockY<=maxY;blockY++) {
          const block=this.blocks.get(blockKey(blockX,blockY,blockZ));
          if(!block||block.type==='leaves') continue;
          if(blockY+0.5>feetY && blockY-0.5<feetY+PLAYER_BODY_HEIGHT) return true;
        }
      }
    }
    return false;
  }

  castFrom(camera:THREE.Camera):THREE.Intersection<THREE.Object3D>|undefined {
    this.raycaster.setFromCamera(this.center,camera);
    // The third-person camera sits behind the avatar; include that offset plus a useful reach.
    this.raycaster.far=13.5;
    return this.raycaster.intersectObjects(this.meshes,false)[0];
  }

  private recordFromHit(hit:THREE.Intersection<THREE.Object3D>):BlockRecord|null {
    if(hit.instanceId===undefined||!(hit.object instanceof THREE.InstancedMesh)) return null;
    const key=this.instanceKeys.get(hit.object)?.[hit.instanceId];
    return key?this.blocks.get(key)??null:null;
  }

  private placementFromHit(hit:THREE.Intersection<THREE.Object3D>):BlockRecord|null {
    if(!hit.face) return null;
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const point=hit.point.clone().addScaledVector(normal,0.51);
    return {x:Math.round(point.x),y:Math.round(point.y),z:Math.round(point.z),type:'grass'};
  }

  private isValidPlacement(block:BlockRecord,playerPosition?:{x:number;y:number;z:number}):boolean {
    if(Math.abs(block.x)>WORLD_RADIUS+2||Math.abs(block.z)>WORLD_RADIUS+2||block.y < -3||block.y>32) return false;
    if(this.blocks.has(blockKey(block.x,block.y,block.z))) return false;
    if(playerPosition) {
      const playerFeet=playerPosition.y-PLAYER_GROUND_OFFSET;
      const playerHead=playerFeet+PLAYER_BODY_HEIGHT;
      const blockBottom=block.y-0.5;
      const blockTop=block.y+0.5;
      const closestX=THREE.MathUtils.clamp(playerPosition.x,block.x-0.5,block.x+0.5);
      const closestZ=THREE.MathUtils.clamp(playerPosition.z,block.z-0.5,block.z+0.5);
      const overlapsHorizontally=Math.abs(playerPosition.x-closestX)<PLAYER_COLLISION_RADIUS
        &&Math.abs(playerPosition.z-closestZ)<PLAYER_COLLISION_RADIUS;
      const overlapsVertically=blockTop>playerFeet&&blockBottom<playerHead;
      if(overlapsHorizontally&&overlapsVertically) return false;
    }
    return true;
  }

  canPlaceBlockAt(x:number,y:number,z:number,playerPosition?:{x:number;y:number;z:number}):boolean {
    return this.isValidPlacement({x,y,z,type:'grass'},playerPosition);
  }

  /** Keeps a visible target and a validity-colored ghost block under the crosshair. */
  updateInteractionPreview(camera:THREE.Camera,type:BlockType,playerPosition:{x:number;y:number;z:number}):void {
    const hit=this.castFrom(camera);
    const target=hit?this.recordFromHit(hit):null;
    this.targetOutline.visible=!!target;
    if(target) this.targetOutline.position.set(target.x,target.y,target.z);

    const candidate=hit?this.placementFromHit(hit):null;
    if(!candidate) {
      this.placementPreview.visible=false;
      return;
    }
    candidate.type=type;
    this.placementPreview.visible=true;
    this.placementPreview.position.set(candidate.x,candidate.y,candidate.z);
    this.placementPreview.material.color.setHex(this.isValidPlacement(candidate,playerPosition)?0x75d99a:0xe77a70);
  }

  breakTargetRecord(camera:THREE.Camera):BlockRecord|null {
    const hit=this.castFrom(camera);
    if(!hit) return null;
    const block=this.recordFromHit(hit);
    if(!block) return null;
    const removed={...block};
    this.blocks.delete(blockKey(block.x,block.y,block.z));
    this.markCollisionColumnChanged(block.x,block.z);
    this.rebuildMeshes([block.type]);
    return removed;
  }

  breakTarget(camera:THREE.Camera):BlockType|null {
    return this.breakTargetRecord(camera)?.type??null;
  }

  placeTargetRecord(camera:THREE.Camera,type:BlockType,playerPosition?:{x:number;y:number;z:number}):BlockRecord|null {
    const hit=this.castFrom(camera);
    if(!hit) return null;
    const candidate=this.placementFromHit(hit);
    if(!candidate) return null;
    const placed={...candidate,type};
    if(!this.isValidPlacement(placed,playerPosition)) return null;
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
      if(existing&&this.blocks.delete(key)) {
        this.markCollisionColumnChanged(existing.x,existing.z);
        this.rebuildMeshes([existing.type]);
      }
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
    this.collisionResetRequired=true;
    this.changedCollisionColumns.clear();
    this.collisionRevisionValue+=1;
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
    this.scene.remove(this.targetOutline);
    this.targetOutline.geometry.dispose();
    (this.targetOutline.material as THREE.Material).dispose();
    this.scene.remove(this.placementPreview);
    this.placementPreview.geometry.dispose();
    this.placementPreview.material.dispose();
    this.geometry.dispose();
    this.water.geometry.dispose();
    this.water.material.dispose();
    for(const material of this.materials.values()) material.dispose();
    this.materials.clear();
    this.blocks.clear();
  }

  get count():number { return this.blocks.size; }
}
