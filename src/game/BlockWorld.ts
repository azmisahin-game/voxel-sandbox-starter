import * as THREE from 'three';
import { BLOCK_TYPES, type BlockType } from './blockTypes';
import { blockKey, isBlockRecord, isBlockRecordList, type BlockRecord } from './worldData';
import { biomeAt, hash2D, terrainHeight, WORLD_RADIUS } from './terrain';
import { PLAYER_BODY_HEIGHT, PLAYER_COLLISION_RADIUS, PLAYER_GROUND_OFFSET } from './playerBounds';
import { PHYSICS_COLLISION_CHUNK_SIZE, collisionChunkStart } from './collisionChunks';

type TreeMotion = {
  x: number;
  y: number;
  z: number;
  angleX: number;
  angleZ: number;
  velocityX: number;
  velocityZ: number;
  lastImpactAt: number;
  active: boolean;
};
type TreeInstanceRef = { mesh: THREE.InstancedMesh; index: number; block: BlockRecord };
const collisionColumnKey = (x: number, z: number): string => `${x},${z}`;

export class BlockWorld {
  private readonly blocks = new Map<string,BlockRecord>();
  private readonly blocksByColumn = new Map<string, Map<number, BlockRecord>>();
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
  private readonly terrainSurfaceByColumn = new Map<string,number>();
  private readonly treeMotions = new Map<string, TreeMotion>();
  private readonly treeRootByBlockKey = new Map<string, string>();
  private readonly treeInstancesByRoot = new Map<string, TreeInstanceRef[]>();

  get collisionRevision(): number { return this.collisionRevisionValue; }
  get worldSeed(): number { return this.seed; }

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
        const column = this.blocksByColumn.get(collisionColumnKey(x, z));
        if (!column) continue;
        for (const block of column.values()) records.push({ ...block });
      }
    }
    return records;
  }

  collisionColumnRecords(x: number, z: number): BlockRecord[] {
    const column = this.blocksByColumn.get(collisionColumnKey(x, z));
    return column
      ? [...column.values()].sort((a, b) => a.y - b.y).map(block => ({ ...block }))
      : [];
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

    this.generateBuildWorld(1337);
  }

  /** A level, empty 39×39 plot: players decide what belongs in their world. */
  generateBuildWorld(seed:number):void {
    this.seed=Math.trunc(seed);
    this.blocks.clear();
    this.blocksByColumn.clear();
    this.terrainSurfaceByColumn.clear();
    this.treeMotions.clear();
    this.treeRootByBlockKey.clear();
    this.treeInstancesByRoot.clear();
    this.collisionResetRequired=true;
    this.changedCollisionColumns.clear();
    this.collisionRevisionValue+=1;
    for(let x=-WORLD_RADIUS;x<=WORLD_RADIUS;x++) {
      for(let z=-WORLD_RADIUS;z<=WORLD_RADIUS;z++) {
        this.add({x,y:0,z,type:'grass'});
        this.terrainSurfaceByColumn.set(collisionColumnKey(x,z),0);
        this.add({x,y:-1,z,type:'dirt'});
        this.add({x,y:-2,z,type:'stone'});
      }
    }
    this.rebuildMeshes();
  }

  generate(seed:number):void {
    this.seed=Math.trunc(seed); this.blocks.clear(); this.blocksByColumn.clear();
    this.terrainSurfaceByColumn.clear();
    this.treeMotions.clear(); this.treeRootByBlockKey.clear(); this.treeInstancesByRoot.clear();
    this.collisionResetRequired=true; this.changedCollisionColumns.clear(); this.collisionRevisionValue+=1;
    for(let x=-WORLD_RADIUS;x<=WORLD_RADIUS;x++) for(let z=-WORLD_RADIUS;z<=WORLD_RADIUS;z++) {
      const top=terrainHeight(x,z,this.seed);
      const biome=biomeAt(x,z);
      const surface:BlockType=biome==='sun-dunes'?'sand':biome==='frost-peaks'&&top>=4?'snow':'grass';
      const underlay:BlockType=surface==='sand'?'sand':'dirt';
      this.add({x,y:top,z,type:surface});
      this.terrainSurfaceByColumn.set(collisionColumnKey(x,z),top);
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
    const treeBlocks:BlockRecord[]=[];
    for(let i=0;i<4;i++) treeBlocks.push({x,y:y+i,z,type:'wood'});
    for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) for(let dy=1;dy<=3;dy++) {
      if(Math.abs(dx)+Math.abs(dz)+(dy===3?1:0)>4) continue;
      if(dx===0&&dz===0&&dy<3) continue;
      treeBlocks.push({x:x+dx,y:y+dy,z:z+dz,type:'leaves'});
    }
    this.registerTree(x,y,z,treeBlocks);
    for(const block of treeBlocks) this.add(block);
  }

  private registerTree(x:number,y:number,z:number,blocks:BlockRecord[]):void {
    const rootKey=blockKey(x,y,z);
    this.treeMotions.set(rootKey,{x,y,z,angleX:0,angleZ:0,velocityX:0,velocityZ:0,lastImpactAt:Number.NEGATIVE_INFINITY,active:false});
    for(const block of blocks) this.treeRootByBlockKey.set(blockKey(block.x,block.y,block.z),rootKey);
  }

  /** Reconstructs generated tree groups after loading a saved or shared world. */
  private rebuildTreeMetadata(records:BlockRecord[]):void {
    this.treeMotions.clear();
    this.treeRootByBlockKey.clear();
    this.treeInstancesByRoot.clear();
    const woodColumns=new Map<string,{x:number;z:number;levels:number[]}>();
    const recordByKey=new Map(records.map(block=>[blockKey(block.x,block.y,block.z),block]));
    for(const block of records) {
      if(block.type!=='wood') continue;
      const key=block.x+','+block.z;
      let column=woodColumns.get(key);
      if(!column) { column={x:block.x,z:block.z,levels:[]}; woodColumns.set(key,column); }
      column.levels.push(block.y);
    }
    const roots:Array<{x:number;y:number;z:number;blocks:BlockRecord[]}> = [];
    for(const column of woodColumns.values()) {
      const levels=[...new Set(column.levels)].sort((a,b)=>a-b);
      let run:number[]=[];
      const finishRun=()=>{
        if(run.length>=3) {
          const blocks=run.map(level=>recordByKey.get(blockKey(column.x,level,column.z))).filter((block):block is BlockRecord=>Boolean(block));
          roots.push({x:column.x,y:run[0]!,z:column.z,blocks});
        }
        run=[];
      };
      for(const level of levels) {
        if(run.length>0&&level!==run[run.length-1]!+1) finishRun();
        run.push(level);
      }
      finishRun();
    }
    for(const block of records) {
      if(block.type!=='leaves') continue;
      let best:{root:typeof roots[number];distance:number}|null=null;
      for(const root of roots) {
        const dx=Math.abs(block.x-root.x); const dz=Math.abs(block.z-root.z);
        // Include leaves at the crown of taller player-built trunks, not only
        // foliage beside the lower half of the trunk.
        if(dx>2||dz>2||block.y<root.y+1||block.y>root.y+6) continue;
        const distance=dx*dx+dz*dz;
        if(!best||distance<best.distance) best={root,distance};
      }
      best?.root.blocks.push(block);
    }
    // A vertical wood pillar alone is not treated as a tree. Require at least
    // one nearby foliage block so player-built structures stay rigid.
    for(const root of roots) {
      if(root.blocks.some(block=>block.type==='leaves')) this.registerTree(root.x,root.y,root.z,root.blocks);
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
    const key = blockKey(block.x, block.y, block.z);
    const existing = this.blocks.get(key);
    if (existing) {
      const previousColumn = this.blocksByColumn.get(collisionColumnKey(existing.x, existing.z));
      previousColumn?.delete(existing.y);
      if (previousColumn?.size === 0) this.blocksByColumn.delete(collisionColumnKey(existing.x, existing.z));
    }
    this.blocks.set(key, block);
    const columnKey = collisionColumnKey(block.x, block.z);
    let column = this.blocksByColumn.get(columnKey);
    if (!column) {
      column = new Map<number, BlockRecord>();
      this.blocksByColumn.set(columnKey, column);
    }
    column.set(block.y, block);
    this.markCollisionColumnChanged(block.x, block.z);
  }

  private remove(block:BlockRecord):boolean {
    const key = blockKey(block.x, block.y, block.z);
    if (!this.blocks.delete(key)) return false;
    const columnKey = collisionColumnKey(block.x, block.z);
    if(this.terrainSurfaceByColumn.get(columnKey)===block.y
      &&(block.type==='grass'||block.type==='sand'||block.type==='snow')) {
      const below=this.blocks.get(blockKey(block.x,block.y-1,block.z));
      const foundation=this.blocks.get(blockKey(block.x,block.y-2,block.z));
      if((below?.type==='dirt'||below?.type==='sand')) this.terrainSurfaceByColumn.set(columnKey,below.y);
      else if(foundation?.type==='stone') this.terrainSurfaceByColumn.set(columnKey,foundation.y);
      else this.terrainSurfaceByColumn.delete(columnKey);
    }
    const column = this.blocksByColumn.get(columnKey);
    column?.delete(block.y);
    if (column?.size === 0) this.blocksByColumn.delete(columnKey);
    this.markCollisionColumnChanged(block.x, block.z);
    return true;
  }

  /** Tree sway metadata must be refreshed when players add/remove wood or foliage. */
  private rebuildAfterBlockEdit(type:BlockType):void {
    if(type==='wood'||type==='leaves') {
      this.rebuildTreeMetadata([...this.blocks.values()]);
      this.rebuildMeshes();
      return;
    }
    this.rebuildMeshes([type]);
  }

  /** Rebuild only the affected material batch when a single block changes. */
  private rebuildMeshes(onlyTypes?:BlockType[]):void {
    const types=onlyTypes??BLOCK_TYPES.map((block)=>block.id);
    for(const type of types) {
      for(const [rootKey,refs] of this.treeInstancesByRoot) {
        const retained=refs.filter(ref=>this.meshTypes.get(ref.mesh)!==type);
        if(retained.length===0) this.treeInstancesByRoot.delete(rootKey);
        else if(retained.length!==refs.length) this.treeInstancesByRoot.set(rootKey,retained);
      }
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
        const key=blockKey(block.x,block.y,block.z);
        keys.push(key);
        const rootKey=this.treeRootByBlockKey.get(key);
        if(rootKey) {
          const refs=this.treeInstancesByRoot.get(rootKey)??[];
          refs.push({mesh,index,block});
          this.treeInstancesByRoot.set(rootKey,refs);
        }
      });
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
      this.meshes.push(mesh);
      this.instanceKeys.set(mesh,keys);
      this.meshTypes.set(mesh,type);
    }
  }

  /** Returns the original ground level, independently of player-built structures. */
  surfaceHeight(x:number,z:number):number {
    return this.terrainSurfaceByColumn.get(collisionColumnKey(Math.round(x),Math.round(z)))??-3;
  }

  /** Reconstruct original terrain columns from their surface + two foundation layers. */
  private rebuildTerrainSurfaceIndex(records:BlockRecord[]):void {
    this.terrainSurfaceByColumn.clear();
    const byKey=new Map(records.map(block=>[blockKey(block.x,block.y,block.z),block]));
    const setHighest=(x:number,z:number,y:number)=>{
      const key=collisionColumnKey(x,z);
      const current=this.terrainSurfaceByColumn.get(key);
      if(current===undefined||y>current) this.terrainSurfaceByColumn.set(key,y);
    };
    for(const block of records) {
      if(block.type!=='grass'&&block.type!=='sand'&&block.type!=='snow') continue;
      const underlay=byKey.get(blockKey(block.x,block.y-1,block.z));
      const foundation=byKey.get(blockKey(block.x,block.y-2,block.z));
      if((underlay?.type==='dirt'||underlay?.type==='sand')&&foundation?.type==='stone') {
        setHighest(block.x,block.z,block.y);
      }
    }
    // If the original surface block was mined, its dirt/sand underlay becomes ground.
    for(const block of records) {
      if(block.type!=='dirt'&&block.type!=='sand') continue;
      const above=byKey.get(blockKey(block.x,block.y+1,block.z));
      const foundation=byKey.get(blockKey(block.x,block.y-1,block.z));
      if(!above&&foundation?.type==='stone') setHighest(block.x,block.z,block.y);
    }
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
    this.remove(block);
    this.rebuildAfterBlockEdit(block.type);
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
    this.rebuildAfterBlockEdit(type);
    return placed;
  }

  placeTarget(camera:THREE.Camera,type:BlockType):boolean {
    return this.placeTargetRecord(camera,type)!==null;
  }

  applyRemoteBlockEdit(action:'place'|'remove',block:BlockRecord):void {
    if ((action !== 'place' && action !== 'remove') || !isBlockRecord(block)) return;
    const key=blockKey(block.x,block.y,block.z);
    if(action==='remove') {
      const existing=this.blocks.get(key);
      if(existing&&this.remove(existing)) {
        this.rebuildAfterBlockEdit(existing.type);
      }
      return;
    }
    if(this.blocks.has(key)||Math.abs(block.x)>WORLD_RADIUS+2||Math.abs(block.z)>WORLD_RADIUS+2||block.y < -3||block.y>32) return;
    this.add({...block});
    this.rebuildAfterBlockEdit(block.type);
  }

  serialize():BlockRecord[] {
    return [...this.blocks.values()].map(block=>({...block}));
  }

  load(records:BlockRecord[],seed:number):boolean {
    // Validate the whole payload before touching the current world. This keeps
    // imports and multiplayer transfers atomic when a packet is malformed.
    if (!Number.isSafeInteger(seed) || !isBlockRecordList(records)) return false;
    this.seed=seed;
    this.blocks.clear();
    this.blocksByColumn.clear();
    this.terrainSurfaceByColumn.clear();
    this.collisionResetRequired=true;
    this.changedCollisionColumns.clear();
    this.collisionRevisionValue+=1;
    for(const block of records) this.add({...block});
    this.rebuildTerrainSurfaceIndex(records);
    this.rebuildTreeMetadata(records);
    this.rebuildMeshes();
    return true;
  }

  /** A trunk impact gives its own tree a small, damped physical-looking sway. */
  reactToTreeImpact(playerX:number,playerZ:number,directionX:number,directionZ:number,timeMs:number):boolean {
    const directionLength=Math.hypot(directionX,directionZ);
    if(directionLength<0.001) return false;
    const dxDirection=directionX/directionLength;
    const dzDirection=directionZ/directionLength;
    let nearest:TreeMotion|undefined;
    let nearestDistance=Infinity;
    for(const tree of this.treeMotions.values()) {
      const dx=tree.x-playerX; const dz=tree.z-playerZ;
      const distance=Math.hypot(dx,dz);
      if(distance>1.42||distance<0.05) continue;
      const facing=(dx*dxDirection+dz*dzDirection)/distance;
      if(facing<0.38||distance>=nearestDistance) continue;
      nearest=tree;
      nearestDistance=distance;
    }
    if(!nearest||timeMs-nearest.lastImpactAt<260) return false;
    nearest.lastImpactAt=timeMs;
    nearest.velocityX+=dzDirection*0.92;
    nearest.velocityZ-=dxDirection*0.92;
    return true;
  }

  update(timeMs:number,deltaSeconds=1/60):void {
    const dt=Math.min(Math.max(deltaSeconds,0),0.05);
    const changedMeshes=new Set<THREE.InstancedMesh>();
    for(const [rootKey,tree] of this.treeMotions) {
      const wasActive=tree.active;
      tree.velocityX+=(-tree.angleX*38-tree.velocityX*8.5)*dt;
      tree.velocityZ+=(-tree.angleZ*38-tree.velocityZ*8.5)*dt;
      tree.angleX+=tree.velocityX*dt;
      tree.angleZ+=tree.velocityZ*dt;
      tree.active=Math.abs(tree.angleX)+Math.abs(tree.angleZ)+Math.abs(tree.velocityX)+Math.abs(tree.velocityZ)>0.0006;
      if(!wasActive&&!tree.active) continue;
      const refs=this.treeInstancesByRoot.get(rootKey);
      if(!refs?.length) continue;
      const rotation=new THREE.Euler(tree.angleX,0,tree.angleZ);
      const quaternion=new THREE.Quaternion().setFromEuler(rotation);
      const local=new THREE.Vector3();
      const worldPosition=new THREE.Vector3();
      const matrix=new THREE.Matrix4();
      const scale=new THREE.Vector3(1,1,1);
      for(const ref of refs) {
        local.set(ref.block.x-tree.x,ref.block.y-tree.y,ref.block.z-tree.z).applyQuaternion(quaternion);
        worldPosition.set(tree.x+local.x,tree.y+local.y,tree.z+local.z);
        matrix.compose(worldPosition,quaternion,scale);
        ref.mesh.setMatrixAt(ref.index,matrix);
        changedMeshes.add(ref.mesh);
      }
    }
    for(const mesh of changedMeshes) mesh.instanceMatrix.needsUpdate=true;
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
    this.blocksByColumn.clear();
  }

  get count():number { return this.blocks.size; }
}
