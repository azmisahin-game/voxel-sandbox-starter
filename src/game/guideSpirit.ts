import * as THREE from 'three';

export type GuidePoint={x:number;y:number;z:number};

export class GuideSpirit {
  private readonly group=new THREE.Group();
  private readonly bodyGeometry=new THREE.IcosahedronGeometry(0.52,1);
  private readonly faceGeometry=new THREE.SphereGeometry(0.24,12,10);
  private readonly earGeometry=new THREE.ConeGeometry(0.13,0.5,7);
  private readonly eyeGeometry=new THREE.SphereGeometry(0.045,8,8);
  private readonly ringGeometry=new THREE.TorusGeometry(0.72,0.035,6,36);
  private readonly bodyMaterial=new THREE.MeshStandardMaterial({
    color:0xb7e8f2,roughness:0.35,metalness:0.08,
    emissive:0x397f9b,emissiveIntensity:0.56,
  });
  private readonly faceMaterial=new THREE.MeshStandardMaterial({color:0xf5eee7,roughness:0.8});
  private readonly earMaterial=new THREE.MeshStandardMaterial({
    color:0xcbb7ed,roughness:0.55,emissive:0x47386f,emissiveIntensity:0.18,
  });
  private readonly eyeMaterial=new THREE.MeshBasicMaterial({color:0x34485d});
  private readonly ringMaterial=new THREE.MeshBasicMaterial({
    color:0xc3f4ff,transparent:true,opacity:0.74,
  });
  private readonly light=new THREE.PointLight(0x79cdeb,0.8,5,2);
  private readonly baseY:number;
  private readonly dialogue=[
    'Merhaba, gezgin! Ben Pırıltı. Bu adanın eski ışıklarını korurum.',
    'Beş Yıldız Parçası üç bölgeye dağıldı: çiçekli çayırlar, altın kumlar ve buzlu tepeler. Hepsini bulabilir misin?',
    'Uzak bir yere gitmen gerekirse zıpla, sonra havadayken zıplama tuşunu basılı tut. Rüzgâr seni nazikçe süzülerek taşıyacak!',
  ];
  private dialogueIndex=0;

  constructor(
    private readonly scene:THREE.Scene,
    surfaceHeight:(x:number,z:number)=>number,
    private readonly enabled=true,
  ) {
    const body=new THREE.Mesh(this.bodyGeometry,this.bodyMaterial);
    body.scale.set(1,1.08,0.9);
    const face=new THREE.Mesh(this.faceGeometry,this.faceMaterial);
    face.position.set(0,-0.02,0.34);
    face.scale.set(0.92,0.78,0.68);
    this.group.add(body,face);

    for(const side of [-1,1]) {
      const ear=new THREE.Mesh(this.earGeometry,this.earMaterial);
      ear.position.set(side*0.28,0.58,0.06);
      ear.rotation.z=side*-0.18;
      this.group.add(ear);

      const eye=new THREE.Mesh(this.eyeGeometry,this.eyeMaterial);
      eye.position.set(side*0.105,0.015,0.55);
      this.group.add(eye);
    }

    const tail=new THREE.Mesh(this.ringGeometry,this.ringMaterial);
    tail.position.set(0,-0.3,-0.47);
    tail.rotation.x=0.82;
    tail.rotation.y=0.35;
    this.group.add(tail);

    const halo=new THREE.Mesh(this.ringGeometry,this.ringMaterial);
    halo.scale.set(0.68,0.68,0.68);
    halo.position.y=0.58;
    halo.rotation.x=Math.PI/2.7;
    this.group.add(halo);
    this.group.add(this.light);

    this.baseY=surfaceHeight(2,2)+1.35;
    this.group.position.set(2,this.baseY,2);
    this.group.rotation.y=-0.55;
    if(this.enabled) this.scene.add(this.group);
  }

  isNearby(player:GuidePoint):boolean {
    if(!this.enabled) return false;
    return Math.hypot(player.x-this.group.position.x,player.z-this.group.position.z)<3.6
      &&Math.abs(player.y-this.group.position.y)<4.5;
  }

  nextDialogueLine():string {
    const line=this.dialogue[this.dialogueIndex%this.dialogue.length]!;
    this.dialogueIndex=(this.dialogueIndex+1)%this.dialogue.length;
    return line;
  }

  update(timeMs:number):void {
    if(!this.enabled) return;
    const time=timeMs/1000;
    this.group.position.y=this.baseY+Math.sin(time*1.65)*0.16;
    this.group.rotation.y=-0.55+Math.sin(time*0.42)*0.24;
    this.light.intensity=0.62+Math.sin(time*2.1)*0.18;
    this.group.scale.setScalar(1+Math.sin(time*2.5)*0.018);
  }

  dispose():void {
    this.scene.remove(this.group);
    this.bodyGeometry.dispose();
    this.faceGeometry.dispose();
    this.earGeometry.dispose();
    this.eyeGeometry.dispose();
    this.ringGeometry.dispose();
    this.bodyMaterial.dispose();
    this.faceMaterial.dispose();
    this.earMaterial.dispose();
    this.eyeMaterial.dispose();
    this.ringMaterial.dispose();
  }
}
