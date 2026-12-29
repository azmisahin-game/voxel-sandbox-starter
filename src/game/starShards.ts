import * as THREE from 'three';

export const STAR_SHARD_SPOTS = [
  {id:'meadow-star',x:-2,z:-10},
  {id:'sun-star',x:-14,z:10},
  {id:'frost-star',x:11,z:-12},
  {id:'ruin-star',x:-15,z:13},
  {id:'glade-star',x:8,z:10},
] as const;

export type StarShardId = (typeof STAR_SHARD_SPOTS)[number]['id'];
export type PlayerPoint = {x:number;y:number;z:number};

export class StarShardHunt {
  private readonly shards=new Map<string,THREE.Group>();
  private readonly collected=new Set<string>();
  private readonly pending=new Set<string>();
  private readonly crystalGeometry=new THREE.OctahedronGeometry(0.38,0);
  private readonly ringGeometry=new THREE.TorusGeometry(0.58,0.035,6,24);
  private readonly crystalMaterial=new THREE.MeshStandardMaterial({
    color:0x9ceaff,emissive:0x3caccd,emissiveIntensity:1.25,
    roughness:0.2,metalness:0.12,
  });
  private readonly ringMaterial=new THREE.MeshBasicMaterial({
    color:0xc4f4ff,transparent:true,opacity:0.78,
  });

  constructor(
    private readonly scene:THREE.Scene,
    surfaceHeight:(x:number,z:number)=>number,
    enabled=true,
  ) {
    if(!enabled) return;
    for(const spot of STAR_SHARD_SPOTS) {
      const group=new THREE.Group();
      const crystal=new THREE.Mesh(this.crystalGeometry,this.crystalMaterial);
      const ring=new THREE.Mesh(this.ringGeometry,this.ringMaterial);
      ring.rotation.x=Math.PI/2;
      group.add(crystal,ring);
      group.position.set(spot.x,surfaceHeight(spot.x,spot.z)+1.45,spot.z);
      group.userData.baseY=group.position.y;
      group.userData.phase=STAR_SHARD_SPOTS.indexOf(spot)*1.37;
      this.scene.add(group);
      this.shards.set(spot.id,group);
    }
  }

  get collectedCount():number { return this.collected.size; }
  get collectedIds():string[] { return [...this.collected]; }
  get totalCount():number { return STAR_SHARD_SPOTS.length; }

  update(timeMs:number,player:PlayerPoint,onCollect:(id:StarShardId)=>void):void {
    const time=timeMs/1000;
    for(const [id,group] of this.shards) {
      const phase=Number(group.userData.phase??0);
      group.position.y=Number(group.userData.baseY??group.position.y)+Math.sin(time*1.8+phase)*0.2;
      group.rotation.y=time*0.8+phase;
      const distance=Math.hypot(
        player.x-group.position.x,
        player.y-group.position.y,
        player.z-group.position.z,
      );
      if(!this.collected.has(id)&&distance<1.65&&!this.pending.has(id)) {
        this.pending.add(id);
        onCollect(id as StarShardId);
      }
    }
  }

  applyCollected(id:string):boolean {
    if(!STAR_SHARD_SPOTS.some((spot)=>spot.id===id)||this.collected.has(id)) return false;
    this.collected.add(id);
    this.pending.delete(id);
    const group=this.shards.get(id);
    if(group) group.visible=false;
    return true;
  }

  reset():void {
    this.collected.clear();
    this.pending.clear();
    for(const group of this.shards.values()) group.visible=true;
  }

  clearPending():void {
    this.pending.clear();
  }

  dispose():void {
    for(const group of this.shards.values()) this.scene.remove(group);
    this.shards.clear();
    this.crystalGeometry.dispose();
    this.ringGeometry.dispose();
    this.crystalMaterial.dispose();
    this.ringMaterial.dispose();
  }
}
