import * as THREE from 'three';
import { WORLD_RADIUS } from './terrain';
export class PlayerController {
  private readonly keys=new Set<string>();
  private moveX=0; private moveY=0; private yaw=0.4; private pitch=-0.18;
  private verticalVelocity=0; private jumpQueued=false; private glideHeld=false; private lookPointer:number|null=null;
  private lastTouchX=0; private lastTouchY=0;
  constructor(
    private readonly camera:THREE.PerspectiveCamera,
    private readonly canvas:HTMLCanvasElement,
    private readonly surfaceHeight:(x:number,z:number)=>number,
    private readonly isBlocked:(x:number,z:number,feetY:number)=>boolean=()=>false,
  ) {
    this.camera.position.set(0,this.surfaceHeight(0,0)+2.15,0);
    this.camera.rotation.order='YXZ';
    this.bindEvents();
    this.applyRotation();
  }
  private bindEvents():void {
    window.addEventListener('keydown',event=>{
      const key=event.key.toLowerCase();
      if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) event.preventDefault();
      this.keys.add(key); if(key===' ') this.jumpQueued=true;
    });
    window.addEventListener('keyup',event=>this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur',()=>this.keys.clear());
    document.addEventListener('mousemove',event=>{
      if(document.pointerLockElement!==this.canvas) return;
      this.yaw-=event.movementX*0.0022; this.pitch-=event.movementY*0.0022; this.clampPitch(); this.applyRotation();
    });
    this.canvas.addEventListener('pointerdown',event=>{
      if(event.pointerType==='mouse') { if(document.pointerLockElement!==this.canvas) void this.canvas.requestPointerLock?.(); return; }
      this.lookPointer=event.pointerId; this.lastTouchX=event.clientX; this.lastTouchY=event.clientY;
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove',event=>{
      if(event.pointerId!==this.lookPointer||event.pointerType==='mouse') return;
      const dx=event.clientX-this.lastTouchX,dy=event.clientY-this.lastTouchY;
      this.lastTouchX=event.clientX; this.lastTouchY=event.clientY;
      this.yaw-=dx*0.004; this.pitch-=dy*0.004; this.clampPitch(); this.applyRotation();
    });
    const release=(event:PointerEvent)=>{if(event.pointerId===this.lookPointer)this.lookPointer=null;};
    this.canvas.addEventListener('pointerup',release); this.canvas.addEventListener('pointercancel',release);
  }
  setJoystick(x:number,y:number):void {this.moveX=THREE.MathUtils.clamp(x,-1,1);this.moveY=THREE.MathUtils.clamp(y,-1,1);}
  requestJump():void {this.jumpQueued=true;}
  setGlideHeld(held:boolean):void {this.glideHeld=held;}
  update(deltaSeconds:number):void {
    const dt=Math.min(deltaSeconds,0.05);
    const forward=Math.max(-1,Math.min(1,Number(this.keys.has('w')||this.keys.has('arrowup'))-Number(this.keys.has('s')||this.keys.has('arrowdown'))+this.moveY));
    const side=Math.max(-1,Math.min(1,Number(this.keys.has('d')||this.keys.has('arrowright'))-Number(this.keys.has('a')||this.keys.has('arrowleft'))+this.moveX));
    const length=Math.hypot(forward,side),speed=this.keys.has('shift')?7:4.2;
    if(length>0.01) {
      const f=forward/Math.max(1,length),s=side/Math.max(1,length),sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
      const dx=(-sin*f+cos*s)*speed*dt;
      const dz=(-cos*f-sin*s)*speed*dt;
      const oldGround=this.surfaceHeight(this.camera.position.x,this.camera.position.z);
      const maxStep=this.jumpQueued?2.1:1.1;

      const nextX=THREE.MathUtils.clamp(this.camera.position.x+dx,-WORLD_RADIUS+1,WORLD_RADIUS-1);
      const xGround=this.surfaceHeight(nextX,this.camera.position.z);
      if(Math.abs(xGround-oldGround)<=maxStep&&!this.isBlocked(nextX,this.camera.position.z,xGround+0.5)) {
        this.camera.position.x=nextX;
      }

      const nextZ=THREE.MathUtils.clamp(this.camera.position.z+dz,-WORLD_RADIUS+1,WORLD_RADIUS-1);
      const zGround=this.surfaceHeight(this.camera.position.x,nextZ);
      if(Math.abs(zGround-oldGround)<=maxStep&&!this.isBlocked(this.camera.position.x,nextZ,zGround+0.5)) {
        this.camera.position.z=nextZ;
      }
    }
    this.camera.position.x=THREE.MathUtils.clamp(this.camera.position.x,-WORLD_RADIUS+1,WORLD_RADIUS-1);
    this.camera.position.z=THREE.MathUtils.clamp(this.camera.position.z,-WORLD_RADIUS+1,WORLD_RADIUS-1);
    const floor=this.surfaceHeight(this.camera.position.x,this.camera.position.z)+2.15;
    if(this.jumpQueued&&this.camera.position.y<=floor+0.04)this.verticalVelocity=5.2;
    this.jumpQueued=false;
    const gliding=(this.glideHeld||this.keys.has(' '))&&this.camera.position.y>floor+0.18&&this.verticalVelocity<0;
    if(gliding) {
      this.verticalVelocity=Math.max(this.verticalVelocity-3.6*dt,-2.35);
    } else {
      this.verticalVelocity-=15*dt;
    }
    this.camera.position.y+=this.verticalVelocity*dt;
    if(this.camera.position.y<floor){this.camera.position.y=floor;this.verticalVelocity=0;}
  }
  snapshot():{x:number;y:number;z:number;yaw:number;pitch:number} {
    return {x:this.camera.position.x,y:this.camera.position.y,z:this.camera.position.z,yaw:this.yaw,pitch:this.pitch};
  }
  restore(value:{x:number;y:number;z:number;yaw:number;pitch:number}):void {
    this.camera.position.set(value.x,value.y,value.z);this.yaw=value.yaw;this.pitch=value.pitch;this.clampPitch();this.applyRotation();
  }
  private clampPitch():void {this.pitch=THREE.MathUtils.clamp(this.pitch,-1.2,1.2);}
  private applyRotation():void {this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');}
}