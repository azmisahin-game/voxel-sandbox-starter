import * as THREE from 'three';

export function isBirthdayFestivalDate(date:Date=new Date()):boolean {
  return date.getMonth()===0&&date.getDate()===30;
}

/** A tiny local-date celebration. It uses only procedural meshes and a canvas texture. */
export class BirthdayFestival {
  private readonly root=new THREE.Group();
  private readonly floaters:Array<{group:THREE.Group;phase:number;speed:number;originY:number}>=[];
  private readonly rotatingStars:THREE.Mesh[]=[];
  private active=false;

  constructor(
    private readonly scene:THREE.Scene,
    surfaceHeight:(x:number,z:number)=>number,
    date:Date=new Date(),
    enabled=true,
  ) {
    if(!enabled||!isBirthdayFestivalDate(date)) return;
    this.active=true;
    this.createBanner(surfaceHeight);
    this.createCake(surfaceHeight);
    this.createBalloons(surfaceHeight);
    this.createConfetti();
    this.scene.add(this.root);
  }

  private createBanner(surfaceHeight:(x:number,z:number)=>number):void {
    const canvas=document.createElement('canvas');
    canvas.width=1024;
    canvas.height=256;
    const context=canvas.getContext('2d');
    if(!context) return;
    context.fillStyle='#fff3d6';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.strokeStyle='#e8b65f';
    context.lineWidth=16;
    context.strokeRect(10,10,canvas.width-20,canvas.height-20);
    const gradient=context.createLinearGradient(160,0,860,0);
    gradient.addColorStop(0,'#5b9bd4');
    gradient.addColorStop(0.52,'#a777d2');
    gradient.addColorStop(1,'#e78f9c');
    context.textAlign='center';
    context.font='bold 100px system-ui, sans-serif';
    context.fillStyle=gradient;
    context.fillText('İyi ki doğdun!',512,142);
    context.font='bold 42px system-ui, sans-serif';
    context.fillStyle='#6c8490';
    context.fillText('Bugün yıldızlar senin için parlıyor',512,210);

    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
    const banner=new THREE.Sprite(material);
    banner.scale.set(10.5,2.65,1);
    banner.position.set(0,surfaceHeight(0,-6)+8,-6);
    this.root.add(banner);
  }

  private createCake(surfaceHeight:(x:number,z:number)=>number):void {
    const cake=new THREE.Group();
    const baseMaterial=new THREE.MeshStandardMaterial({color:0xf4c7a2,roughness:0.7});
    const icingMaterial=new THREE.MeshStandardMaterial({color:0xfff0dc,roughness:0.55});
    const candleColors=[0x7cc9d8,0xc7a5ec,0xf3bd72,0xe99db3,0x91c99b];
    const base=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.12,0.72,18),baseMaterial);
    base.position.y=0.36;
    const icing=new THREE.Mesh(new THREE.CylinderGeometry(1.08,1.08,0.2,18),icingMaterial);
    icing.position.y=0.75;
    cake.add(base,icing);
    candleColors.forEach((color,index)=>{
      const angle=(index/candleColors.length)*Math.PI*2;
      const candle=new THREE.Mesh(
        new THREE.CylinderGeometry(0.055,0.055,0.52,8),
        new THREE.MeshStandardMaterial({color,roughness:0.6}),
      );
      candle.position.set(Math.cos(angle)*0.45,1.08,Math.sin(angle)*0.45);
      cake.add(candle);
      const flame=new THREE.Mesh(
        new THREE.SphereGeometry(0.095,8,8),
        new THREE.MeshBasicMaterial({color:0xffd66e}),
      );
      flame.scale.set(0.72,1.35,0.72);
      flame.position.set(candle.position.x,1.39,candle.position.z);
      cake.add(flame);
      this.rotatingStars.push(flame);
    });
    cake.position.set(6,surfaceHeight(6,1)+0.5,1);
    this.root.add(cake);
  }

  private createBalloons(surfaceHeight:(x:number,z:number)=>number):void {
    const colors=[0x88cce2,0xc9a7ed,0xf2b0bb,0xf3d27c,0x9dceb0,0xf2c6a0];
    colors.forEach((color,index)=>{
      const group=new THREE.Group();
      const balloon=new THREE.Mesh(
        new THREE.SphereGeometry(0.38,12,10),
        new THREE.MeshStandardMaterial({color,roughness:0.48,metalness:0.03}),
      );
      balloon.scale.set(0.82,1.15,0.82);
      balloon.position.y=0.38;
      const knot=new THREE.Mesh(
        new THREE.ConeGeometry(0.08,0.16,6),
        new THREE.MeshStandardMaterial({color,roughness:0.7}),
      );
      knot.position.y=-0.04;
      knot.rotation.x=Math.PI;
      const stringGeometry=new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0,-0.08,0),
        new THREE.Vector3(0,-1.1,0),
      ]);
      const string=new THREE.Line(stringGeometry,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0.75}));
      group.add(balloon,knot,string);
      const x=-3.4+(index%3)*3.4;
      const z=-8-Math.floor(index/3)*1.2;
      const originY=surfaceHeight(x,z)+4.4+(index%2)*0.55;
      group.position.set(x,originY,z);
      this.root.add(group);
      this.floaters.push({group,phase:index*0.9,speed:0.8+(index%3)*0.12,originY});
    });
  }

  private createConfetti():void {
    const geometry=new THREE.BufferGeometry();
    const positions=new Float32Array(90*3);
    const colors=new Float32Array(90*3);
    const palette=[
      new THREE.Color(0x79c6df),
      new THREE.Color(0xd0a6ec),
      new THREE.Color(0xf0bb75),
      new THREE.Color(0xed9cab),
      new THREE.Color(0x9bcf9e),
    ];
    for(let index=0;index<90;index++) {
      positions[index*3]=(Math.random()-0.5)*16;
      positions[index*3+1]=3+Math.random()*8;
      positions[index*3+2]=-12+Math.random()*12;
      const color=palette[index%palette.length]!;
      colors[index*3]=color.r;
      colors[index*3+1]=color.g;
      colors[index*3+2]=color.b;
    }
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const confetti=new THREE.Points(
      geometry,
      new THREE.PointsMaterial({size:0.16,vertexColors:true,transparent:true,opacity:0.9,depthWrite:false}),
    );
    confetti.name='birthday-confetti';
    this.root.add(confetti);
    this.rotatingStars.push(confetti as unknown as THREE.Mesh);
  }

  update(timeMs:number):void {
    if(!this.active) return;
    const time=timeMs/1000;
    for(const floater of this.floaters) {
      floater.group.position.y=floater.originY+Math.sin(time*floater.speed+floater.phase)*0.22;
      floater.group.rotation.z=Math.sin(time*0.7+floater.phase)*0.08;
    }
    for(const star of this.rotatingStars) {
      star.rotation.y=time*0.75;
      star.scale.y=1+Math.sin(time*3.2)*0.08;
    }
  }

  dispose():void {
    this.scene.remove(this.root);
    this.root.traverse((object)=>{
      if(object instanceof THREE.Mesh||object instanceof THREE.Points||object instanceof THREE.Line) {
        object.geometry.dispose();
        const material=object.material;
        if(Array.isArray(material)) material.forEach((item)=>item.dispose());
        else material.dispose();
      }
      if(object instanceof THREE.Sprite) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
    this.floaters.length=0;
    this.rotatingStars.length=0;
  }
}
