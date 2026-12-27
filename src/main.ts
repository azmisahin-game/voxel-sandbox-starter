import * as THREE from 'three';
import { BLOCK_TYPES, DEFAULT_BLOCK, type BlockType } from './game/blockTypes';
import { BlockWorld } from './game/BlockWorld';
import { PlayerController } from './game/PlayerController';
import { loadWorld, saveWorld } from './game/storage';
import { isWorldSnapshot, type WorldSnapshot } from './game/worldData';
import './style.css';

const $ = <T extends HTMLElement>(selector:string):T => {
  const item=document.querySelector<T>(selector);
  if(!item) throw new Error(`Missing UI element: ${selector}`);
  return item;
};
const stage=$('#game-stage');
const startScreen=$('#start-screen');
const gameHud=$('#game-hud');
const helpPanel=$('#help-panel');
const toast=$('#toast');
const hotbar=$('#hotbar');
const touchControls=$('#touch-controls');
const desktopHint=$('#desktop-hint');
const saveIndicator=$('#save-indicator');

let renderer:THREE.WebGLRenderer;
try {
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
} catch {
  stage.innerHTML='<div class="graphics-error"><h2>3D desteği bulunamadı</h2><p>Bu tarayıcı WebGL 2 desteği sunmuyor. Lütfen iPadOS Safari veya güncel Chrome / Edge kullan.</p></div>';
  throw new Error('WebGL 2 renderer could not be initialized.');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
renderer.domElement.id='game-canvas';
renderer.domElement.setAttribute('aria-label','Oyun görünümü. Dokunmatik cihazlarda ekranı sürükleyerek etrafa bak.');
stage.appendChild(renderer.domElement);

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9bd7f5);
scene.fog=new THREE.Fog(0x9bd7f5,24,56);
const camera=new THREE.PerspectiveCamera(72,window.innerWidth/window.innerHeight,0.1,100);
scene.add(new THREE.HemisphereLight(0xe5f7ff,0x71895a,2));
const sun=new THREE.DirectionalLight(0xfff3d7,2.2);
sun.position.set(-12,24,10);
scene.add(sun);
const world=new BlockWorld(scene);
const player=new PlayerController(camera,renderer.domElement,(x,z)=>world.surfaceHeight(x,z));
let selectedBlock:BlockType=DEFAULT_BLOCK;
let active=false;
let lastSave=0;
let toastTimer=0;
let installPrompt:BeforeInstallPromptEvent|null=null;
interface BeforeInstallPromptEvent extends Event { prompt():Promise<void> }

function message(text:string):void {
  toast.textContent=text; toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer=window.setTimeout(()=>toast.classList.remove('visible'),2200);
}
function showSaveStatus(text:string):void {
  saveIndicator.textContent=text; saveIndicator.classList.add('visible');
  window.setTimeout(()=>saveIndicator.classList.remove('visible'),1800);
}
function updateHotbar():void {
  hotbar.innerHTML='';
  BLOCK_TYPES.forEach((block,index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.className=`hotbar-slot${selectedBlock===block.id?' selected':''}`;
    button.setAttribute('aria-label',`${index+1}: ${block.name}`);
    button.title=`${index+1} · ${block.name}`;
    button.innerHTML=`<span class="block-swatch" style="--block-color:${block.cssColor}"></span><small>${index+1}</small>`;
    button.addEventListener('click',()=>selectBlock(block.id));
    hotbar.appendChild(button);
  });
}
function selectBlock(type:BlockType):void {
  selectedBlock=type; updateHotbar();
  const block=BLOCK_TYPES.find(item=>item.id===type);
  if(block) message(`${block.name} seçildi`);
}
function snapshot():WorldSnapshot {
  return {schemaVersion:1,name:'Benim Dünyam',seed:1337,savedAt:new Date().toISOString(),blocks:world.serialize(),player:player.snapshot()};
}
async function saveCurrentWorld(quiet=false):Promise<void> {
  try {
    await saveWorld(snapshot());
    if(!quiet) { showSaveStatus('✓ Dünya kaydedildi'); message('Dünyan bu cihaza kaydedildi.'); }
  } catch { message('Kayıt yapılamadı. Cihazında boş alan olduğundan emin ol.'); }
}
function startGame():void {
  active=true; startScreen.hidden=true; gameHud.hidden=false; hotbar.hidden=false;
  const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  touchControls.hidden=!touch; desktopHint.hidden=touch; updateHotbar();
  message(touch?'Sola dokunup hareket et, ekranda sürükleyerek bak.':'WASD ile yürü, fare ile etrafa bak.');
}
function returnToMenu():void {
  active=false; document.exitPointerLock?.();
  startScreen.hidden=false; gameHud.hidden=true; hotbar.hidden=true; touchControls.hidden=true; desktopHint.hidden=true;
}
function breakBlock():void {
  const broken=world.breakTarget(camera);
  if(broken) message(`${BLOCK_TYPES.find(block=>block.id===broken)?.name??'Blok'} kırıldı`);
}
function placeBlock():void {
  if(world.placeTarget(camera,selectedBlock)) {
    const item=BLOCK_TYPES.find(block=>block.id===selectedBlock);
    if(item) showSaveStatus(`${item.name} yerleştirildi`);
  }
}
$('#start-creative').addEventListener('click',startGame);
$('#how-to-play').addEventListener('click',()=>{helpPanel.hidden=false;});
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(button=>{
  button.addEventListener('click',()=>{const panel=button.dataset.close;if(panel) $(`#${panel}`).hidden=true;});
});
$('#save-world').addEventListener('click',()=>void saveCurrentWorld());
$('#back-to-menu').addEventListener('click',()=>{void saveCurrentWorld(true);returnToMenu();});
$('#export-world').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='little-realms-world.json';link.click();URL.revokeObjectURL(url);
  message('Dünya yedeği indirildi.');
});
$('#import-world').addEventListener('click',()=>$('#import-file').click());
$('#import-file').addEventListener('change',async event=>{
  const input=event.target as HTMLInputElement; const file=input.files?.[0]; if(!file)return;
  try {
    const data:unknown=JSON.parse(await file.text());
    if(!isWorldSnapshot(data)) throw new Error('Invalid snapshot');
    world.load(data.blocks,data.seed);player.restore(data.player);await saveWorld(data);message('Dünya yedeği yüklendi.');
  } catch { message('Bu dosya geçerli bir Little Realms dünya yedeği değil.'); }
  input.value='';
});
$('#touch-break').addEventListener('click',breakBlock);
$('#touch-place').addEventListener('click',placeBlock);
$('#touch-jump').addEventListener('pointerdown',event=>{event.preventDefault();player.requestJump();});

const joystick=$('#joystick');
const knob=$('#joystick-knob');
let joystickPointer:number|null=null;
function updateJoystick(event:PointerEvent):void {
  const rect=joystick.getBoundingClientRect();
  const dx=event.clientX-(rect.left+rect.width/2);
  const dy=event.clientY-(rect.top+rect.height/2);
  const max=rect.width*0.29;const length=Math.hypot(dx,dy);const scale=length>max?max/length:1;
  const x=dx*scale,y=dy*scale;knob.style.transform=`translate(${x}px,${y}px)`;player.setJoystick(x/max,-y/max);
}
joystick.addEventListener('pointerdown',event=>{event.preventDefault();joystickPointer=event.pointerId;joystick.setPointerCapture(event.pointerId);updateJoystick(event);});
joystick.addEventListener('pointermove',event=>{if(event.pointerId===joystickPointer)updateJoystick(event);});
const releaseJoystick=(event:PointerEvent)=>{
  if(event.pointerId!==joystickPointer)return;
  joystickPointer=null;player.setJoystick(0,0);knob.style.transform='translate(0,0)';
};
joystick.addEventListener('pointerup',releaseJoystick);
joystick.addEventListener('pointercancel',releaseJoystick);

renderer.domElement.addEventListener('contextmenu',event=>event.preventDefault());
renderer.domElement.addEventListener('mousedown',event=>{
  if(event.button===2)placeBlock();
  if(event.button===0&&document.pointerLockElement===renderer.domElement)breakBlock();
});
window.addEventListener('keydown',event=>{
  const key=Number(event.key);
  if(key>=1&&key<=BLOCK_TYPES.length)selectBlock(BLOCK_TYPES[key-1]!.id);
  if(event.key.toLowerCase()==='e')placeBlock();
  if(event.key.toLowerCase()==='q')breakBlock();
});
const resize=()=>{
  camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.setSize(window.innerWidth,window.innerHeight);
};
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>window.setTimeout(resize,120));

let previousTime=performance.now();
renderer.setAnimationLoop(now=>{
  const dt=(now-previousTime)/1000;previousTime=now;
  if(active) {
    player.update(dt);
    if(now-lastSave>30_000){lastSave=now;void saveCurrentWorld(true);}
  }
  renderer.render(scene,camera);
});
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPrompt=event as BeforeInstallPromptEvent;
  const button=$('#install-app');button.hidden=false;
  button.addEventListener('click',async()=>{
    if(!installPrompt)return;await installPrompt.prompt();installPrompt=null;button.hidden=true;
  },{once:true});
});
const installButton=$('#install-app');
const isAppleTouchDevice=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(isAppleTouchDevice){
  installButton.hidden=false;
  installButton.addEventListener('click',()=>message('Safari’de Paylaş düğmesine dokun, ardından Ana Ekrana Ekle’yi seç.'));
}
if('serviceWorker' in navigator&&import.meta.env.PROD) {
  window.addEventListener('load',()=>{void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(()=>message('Çevrimdışı kullanım etkinleştirilemedi.'));});
}
void loadWorld().then(saved=>{
  if(!saved)return;world.load(saved.blocks,saved.seed);player.restore(saved.player);message('Son dünyan bulundu. Devam edebilirsin.');
}).catch(()=>message('Kayıtlı dünya okunamadı; yeni bir dünya hazır.'));
