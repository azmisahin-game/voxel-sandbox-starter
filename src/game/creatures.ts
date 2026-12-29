import * as THREE from 'three';
import { hash2D } from './terrain';

type Wanderer = {
  group: THREE.Group;
  originX: number;
  originZ: number;
  phase: number;
  speed: number;
  radius: number;
  kind: 'bunny' | 'butterfly';
};

export class FriendlyCreatures {
  private readonly wanderers: Wanderer[] = [];
  private readonly bunnyBody = new THREE.SphereGeometry(0.34,12,10);
  private readonly bunnyHead = new THREE.SphereGeometry(0.23,12,10);
  private readonly bunnyEar = new THREE.SphereGeometry(0.075,8,8);
  private readonly bunnyFoot = new THREE.SphereGeometry(0.105,8,8);
  private readonly wing = new THREE.SphereGeometry(0.17,10,8);
  private readonly bunnyMaterials = [
    new THREE.MeshStandardMaterial({color:0xf8f0df,roughness:0.92}),
    new THREE.MeshStandardMaterial({color:0xe8d8c3,roughness:0.92}),
    new THREE.MeshStandardMaterial({color:0xc9d8e2,roughness:0.92}),
  ];
  private readonly pinkMaterial = new THREE.MeshStandardMaterial({color:0xe99ab2,roughness:0.85});
  private readonly eyeMaterial = new THREE.MeshBasicMaterial({color:0x34404d});
  private readonly wingMaterials = [
    new THREE.MeshStandardMaterial({color:0xbda1ed,roughness:0.55,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:0xffd27b,roughness:0.55,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:0x91d9cd,roughness:0.55,side:THREE.DoubleSide}),
  ];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly surfaceHeight: (x:number,z:number)=>number,
    enabled=true,
  ) {
    if(!enabled) return;
    const bunnySpots = [
      {x:-2,z:-8},
      {x:4,z:8},
      {x:-1,z:11},
      {x:8,z:2},
      {x:-8,z:-5},
    ];
    bunnySpots.forEach((spot,index)=>{
      if(hash2D(spot.x,spot.z,2027)>0.99) return;
      const group=this.createBunny(index);
      this.scene.add(group);
      this.wanderers.push({
        group,originX:spot.x,originZ:spot.z,phase:index*1.71,
        speed:0.42+(index%3)*0.1,radius:0.8+(index%2)*0.45,kind:'bunny',
      });
    });

    const butterflySpots = [
      {x:2,z:-2},
      {x:-3,z:5},
      {x:7,z:10},
      {x:-7,z:-7},
    ];
    butterflySpots.forEach((spot,index)=>{
      const group=this.createButterfly(index);
      this.scene.add(group);
      this.wanderers.push({
        group,originX:spot.x,originZ:spot.z,phase:index*1.4+0.8,
        speed:0.8+(index%2)*0.18,radius:1.5,kind:'butterfly',
      });
    });
    this.update(0);
  }

  private createBunny(index:number):THREE.Group {
    const group=new THREE.Group();
    const coat=this.bunnyMaterials[index%this.bunnyMaterials.length]!;
    const body=new THREE.Mesh(this.bunnyBody,coat);
    body.scale.set(1.15,0.85,1.45);
    body.position.y=0.34;
    const head=new THREE.Mesh(this.bunnyHead,coat);
    head.position.set(0.03,0.68,0.42);
    const tail=new THREE.Mesh(this.bunnyFoot,coat);
    tail.position.set(0,0.33,-0.48);
    group.add(body,head,tail);

    for(const side of [-1,1]) {
      const ear=new THREE.Mesh(this.bunnyEar,coat);
      ear.scale.set(0.76,2.7,0.68);
      ear.position.set(side*0.105,1.02,0.42);
      ear.rotation.z=side*-0.12;
      group.add(ear);

      const inner=new THREE.Mesh(this.bunnyEar,this.pinkMaterial);
      inner.scale.set(0.4,1.9,0.24);
      inner.position.set(side*0.105,1.04,0.49);
      inner.rotation.z=side*-0.12;
      group.add(inner);

      const eye=new THREE.Mesh(this.bunnyFoot,this.eyeMaterial);
      eye.scale.set(0.25,0.34,0.22);
      eye.position.set(side*0.17,0.72,0.62);
      group.add(eye);
    }
    return group;
  }

  private createButterfly(index:number):THREE.Group {
    const group=new THREE.Group();
    const material=this.wingMaterials[index%this.wingMaterials.length]!;
    const left=new THREE.Mesh(this.wing,material);
    const right=new THREE.Mesh(this.wing,material);
    left.scale.set(1.05,0.78,0.16);
    right.scale.set(1.05,0.78,0.16);
    left.position.x=-0.15;
    right.position.x=0.15;
    group.add(left,right);
    const body=new THREE.Mesh(
      new THREE.SphereGeometry(0.055,8,6),
      new THREE.MeshStandardMaterial({color:0x5b506e,roughness:0.7}),
    );
    body.scale.y=1.8;
    group.add(body);
    group.userData.wings=[left,right];
    return group;
  }

  update(timeMs:number):void {
    const time=timeMs/1000;
    for(const creature of this.wanderers) {
      const angle=time*creature.speed+creature.phase;
      const x=creature.originX+Math.sin(angle)*creature.radius;
      const z=creature.originZ+Math.cos(angle*0.83)*creature.radius*0.72;
      const ground=this.surfaceHeight(x,z)+0.5;
      if(creature.kind==='bunny') {
        const hopping=Math.pow(Math.max(0,Math.sin(angle*2.1)),5)*0.34;
        creature.group.position.set(x,ground+0.05+hopping,z);
        creature.group.rotation.y=Math.atan2(Math.cos(angle)*creature.radius,-Math.sin(angle*0.83)*creature.radius*0.6);
      } else {
        creature.group.position.set(x,ground+1.25+Math.sin(angle*2.4)*0.28,z);
        creature.group.rotation.y=-angle*0.7;
        const wings=creature.group.userData.wings as THREE.Mesh[];
        const flap=0.55+Math.abs(Math.sin(time*13+creature.phase))*0.9;
        wings[0]!.scale.y=flap;
        wings[1]!.scale.y=flap;
      }
    }
  }

  dispose():void {
    for(const creature of this.wanderers) this.scene.remove(creature.group);
    this.wanderers.length=0;
    this.bunnyBody.dispose();
    this.bunnyHead.dispose();
    this.bunnyEar.dispose();
    this.bunnyFoot.dispose();
    this.wing.dispose();
    for(const material of [...this.bunnyMaterials,this.pinkMaterial,this.eyeMaterial,...this.wingMaterials]) material.dispose();
  }
}
