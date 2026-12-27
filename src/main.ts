import * as THREE from 'three';
import { BLOCK_TYPES, DEFAULT_BLOCK, type BlockType } from './game/blockTypes';
import { BlockWorld } from './game/BlockWorld';
import { FriendlyCreatures } from './game/creatures';
import { BirthdayFestival } from './game/birthdayFestival';
import { StarShardHunt, type StarShardId } from './game/starShards';
import { GuideSpirit } from './game/guideSpirit';
import { PlayerController } from './game/PlayerController';
import { loadWorld, saveWorld } from './game/storage';
import { isWorldSnapshot, type BlockRecord, type WorldSnapshot } from './game/worldData';
import { MultiplayerClient, isMultiplayerConfigured, pickSafePlayerName, type RoomMessage, type RoomPlayer } from './game/multiplayer';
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
const friendsPanel=$('#friends-panel');
const friendsStatus=$('#friends-status');
const friendsPlayersArea=$('#friends-players-area');
const friendsPlayerList=$('#friends-player-list');
const friendsLock=$('#friends-lock') as HTMLButtonElement;
const friendsCloseRoom=$('#friends-close-room') as HTMLButtonElement;
const questHud=$('#quest-hud');
const questProgress=$('#quest-progress');
const guideTalk=$('#guide-talk') as HTMLButtonElement;
const guideDialog=$('#guide-dialog');
const guideDialogText=$('#guide-dialog-text');
const guideDialogClose=$('#guide-dialog-close') as HTMLButtonElement;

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
const daySky=new THREE.Color(0x9bd7f5);
const duskSky=new THREE.Color(0xf4b58f);
const nightSky=new THREE.Color(0x172748);
const currentSky=new THREE.Color();
const worldFog=new THREE.Fog(daySky,34,76);
scene.background=daySky.clone();
scene.fog=worldFog;
const camera=new THREE.PerspectiveCamera(72,window.innerWidth/window.innerHeight,0.1,120);
const hemisphere=new THREE.HemisphereLight(0xe5f7ff,0x71895a,2);
scene.add(hemisphere);
const sun=new THREE.DirectionalLight(0xfff3d7,2.2);
sun.position.set(-12,24,10);
scene.add(sun);

const cloudGeometry=new THREE.SphereGeometry(1,10,8);
const cloudMaterial=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.78,depthWrite:false});
const clouds:Array<{group:THREE.Group;speed:number}>=[];
for(let index=0;index<7;index++) {
  const group=new THREE.Group();
  const width=1.8+(index%3)*0.55;
  for(let puff=0;puff<5;puff++) {
    const mesh=new THREE.Mesh(cloudGeometry,cloudMaterial);
    mesh.scale.set(width*(puff===2?1.25:0.78),0.42+(puff%2)*0.12,0.62);
    mesh.position.set((puff-2)*0.78,(puff%2)*0.13,0);
    group.add(mesh);
  }
  group.position.set(-24+index*8,12+(index%3)*2,-17+(index%4)*11);
  scene.add(group);
  clouds.push({group,speed:0.22+(index%3)*0.07});
}

const world=new BlockWorld(scene);
const creatures=new FriendlyCreatures(scene,(x,z)=>world.surfaceHeight(x,z));
const birthdayFestival=new BirthdayFestival(scene,(x,z)=>world.surfaceHeight(x,z));
const starShardHunt=new StarShardHunt(scene,(x,z)=>world.surfaceHeight(x,z));
const guideSpirit=new GuideSpirit(scene,(x,z)=>world.surfaceHeight(x,z));
const player=new PlayerController(
  camera,
  renderer.domElement,
  (x,z)=>world.surfaceHeight(x,z),
  (x,z,feetY)=>world.isPlayerBlocked(x,z,feetY),
);
let selectedBlock:BlockType=DEFAULT_BLOCK;
let active=false;
let lastSave=0;
let toastTimer=0;
let installPrompt:BeforeInstallPromptEvent|null=null;
interface BeforeInstallPromptEvent extends Event { prompt():Promise<void> }
const multiplayer=new MultiplayerClient();
let lastMovementSent=0;
let incomingWorldTransfer:{seed:number;totalChunks:number;chunks:Map<number,BlockRecord[]>}|null=null;
type RemoteAvatar={group:THREE.Group;target:THREE.Vector3;yaw:number;dispose:()=>void};
const remoteAvatars=new Map<string,RemoteAvatar>();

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
function createPlayerNameTag(name:string):{sprite:THREE.Sprite;dispose:()=>void} {
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=112;
  const context=canvas.getContext('2d');
  if(!context) {
    const material=new THREE.SpriteMaterial({color:0xffffff});
    const sprite=new THREE.Sprite(material);
    sprite.scale.set(2.2,0.62,1);
    return {sprite,dispose:()=>material.dispose()};
  }
  context.beginPath();
  context.moveTo(44,7);context.lineTo(340,7);context.quadraticCurveTo(377,7,377,44);
  context.lineTo(377,68);context.quadraticCurveTo(377,105,340,105);
  context.lineTo(44,105);context.quadraticCurveTo(7,105,7,68);
  context.lineTo(7,44);context.quadraticCurveTo(7,7,44,7);
  context.closePath();
  context.fillStyle='rgba(31,57,76,0.78)';
  context.fill();
  context.strokeStyle='rgba(255,255,255,0.82)';
  context.lineWidth=5;
  context.stroke();
  context.font='bold 38px system-ui, sans-serif';
  context.textAlign='center';
  context.textBaseline='middle';
  context.fillStyle='#fffdf5';
  context.fillText(name,192,57,330);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
  const sprite=new THREE.Sprite(material);
  sprite.scale.set(2.35,0.69,1);
  sprite.position.y=0.55;
  return {sprite,dispose:()=>{texture.dispose();material.dispose();}};
}
function clearRemoteAvatars():void {
  for(const avatar of remoteAvatars.values()) {
    scene.remove(avatar.group);
    avatar.dispose();
  }
  remoteAvatars.clear();
}
function updateFriendsPlayers(players:RoomPlayer[]):void {
  const visibleIds=new Set(players.filter(item=>item.status==='approved'&&item.id!==multiplayer.currentPlayerId).map(item=>item.id));
  for(const [id,avatar] of remoteAvatars) {
    if(!visibleIds.has(id)) {
      scene.remove(avatar.group);
      avatar.dispose();
      remoteAvatars.delete(id);
    }
  }
  for(const item of players) {
    if(item.id===multiplayer.currentPlayerId||item.status!=='approved'||!item.position) continue;
    let avatar=remoteAvatars.get(item.id);
    if(!avatar) {
      const group=new THREE.Group();
      const colors=[0x56a7ce,0xeca85b,0x8cbd83,0xa58bd1];
      const hash=Array.from(item.id).reduce((value,char)=>((value*31+char.charCodeAt(0))>>>0),7);
      const color=colors[hash%colors.length]??0x56a7ce;
      const bodyGeometry=new THREE.BoxGeometry(0.48,0.95,0.34);
      const bodyMaterial=new THREE.MeshStandardMaterial({color,roughness:0.8});
      const body=new THREE.Mesh(bodyGeometry,bodyMaterial);
      body.position.y=-0.92;
      const headGeometry=new THREE.SphereGeometry(0.23,12,10);
      const headMaterial=new THREE.MeshStandardMaterial({color:0xf0c7a5,roughness:0.9});
      const head=new THREE.Mesh(headGeometry,headMaterial);
      head.position.y=-0.25;
      const scarfGeometry=new THREE.BoxGeometry(0.5,0.13,0.38);
      const scarfMaterial=new THREE.MeshStandardMaterial({color:0xffd66e,roughness:0.62});
      const scarf=new THREE.Mesh(scarfGeometry,scarfMaterial);
      scarf.position.y=-0.57;
      const nameTag=createPlayerNameTag(item.name);
      group.add(body,head,scarf,nameTag.sprite);
      scene.add(group);
      avatar={
        group,
        target:new THREE.Vector3(item.position.x,item.position.y,item.position.z),
        yaw:item.position.yaw,
        dispose:()=>{
          bodyGeometry.dispose();bodyMaterial.dispose();
          headGeometry.dispose();headMaterial.dispose();
          scarfGeometry.dispose();scarfMaterial.dispose();
          nameTag.dispose();
        },
      };
      remoteAvatars.set(item.id,avatar);
    } else {
      avatar.target.set(item.position.x,item.position.y,item.position.z);
      avatar.yaw=item.position.yaw;
    }
  }

  friendsPlayerList.textContent='';
  for(const item of players) {
    const row=document.createElement('li');
    const description=document.createElement('span');
    const state=item.status==='pending'?'Onay bekliyor':item.status==='approved'?'Dünyada':item.status==='disconnected'?'Bağlantısı kesildi':'Çıkarıldı';
    description.textContent=item.name+(item.role==='host'?' · Oda sahibi':'')+' — '+state;
    row.appendChild(description);
    if(multiplayer.isHost&&item.role==='guest'&&item.status==='approved') {
      const kick=document.createElement('button');
      kick.type='button';kick.textContent='Çıkar';
      kick.addEventListener('click',()=>multiplayer.kick(item.id));
      row.appendChild(kick);
    }
    friendsPlayerList.appendChild(row);
  }
  friendsPlayersArea.hidden=false;
  friendsLock.hidden=!multiplayer.isHost;
  friendsCloseRoom.hidden=!multiplayer.isHost;
  friendsLock.textContent=multiplayer.isLocked?'Odanın kilidini aç':'Odayı kilitle';
}
const SOLO_SHARD_PROGRESS_KEY='little-realms-solo-stars-v1';
function loadSoloShardProgress():void {
  try {
    const value:unknown=JSON.parse(localStorage.getItem(SOLO_SHARD_PROGRESS_KEY)??'[]');
    if(Array.isArray(value)) for(const id of value) if(typeof id==='string') starShardHunt.applyCollected(id);
  } catch {
    // Local quest progress is an optional convenience; the world remains playable if storage is unavailable.
  }
}
function saveSoloShardProgress():void {
  try {
    localStorage.setItem(SOLO_SHARD_PROGRESS_KEY,JSON.stringify(starShardHunt.collectedIds));
  } catch {
    // Storage can be full or disabled on private browsing sessions.
  }
}
function updateQuestProgress():void {
  questProgress.textContent=`${starShardHunt.collectedCount}/${starShardHunt.totalCount}`;
}
function speakToGuide():void {
  guideDialogText.textContent=guideSpirit.nextDialogueLine();
  guideDialog.hidden=false;
  guideTalk.hidden=true;
}
guideTalk.addEventListener('click',speakToGuide);
guideDialogClose.addEventListener('click',()=>{guideDialog.hidden=true;});
window.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()==='f'&&!guideTalk.hidden&&!guideDialog.hidden===false) {
    event.preventDefault();
    speakToGuide();
  }
});
function collectStarShard(id:StarShardId):void {
  if(multiplayer.isConnected) {
    multiplayer.collectShard(id);
  } else if(starShardHunt.applyCollected(id)) {
    saveSoloShardProgress();
    updateQuestProgress();
    message('Yıldız kristalini buldun!');
  }
}
function handleRoomMessage(event:RoomMessage):void {
  if(event.type==='room:host-ready') {
    friendsStatus.textContent='Odan hazır. Siteye giren diğer oyuncular otomatik olarak buraya katılabilir.';
    friendsPlayersArea.hidden=false;
  } else if(event.type==='room:approved') {
    if(Array.isArray(event.collectedShards)) {
      for(const id of event.collectedShards) if(typeof id==='string') starShardHunt.applyCollected(id);
      updateQuestProgress();
    }
    if(typeof event.seed==='number'&&Number.isInteger(event.totalChunks)&&Number(event.totalChunks)>0) {
      incomingWorldTransfer={seed:event.seed,totalChunks:Number(event.totalChunks),chunks:new Map()};
      friendsStatus.textContent='Ortak dünya yükleniyor…';
    } else if(Array.isArray(event.blocks)&&typeof event.seed==='number') {
      const blocks=event.blocks as BlockRecord[];
      world.load(blocks,event.seed);
      if(multiplayer.isHost) {
        friendsStatus.textContent='Oda dünyası hazır. Başka oyuncular otomatik katılabilir.';
        friendsPlayersArea.hidden=false;
      } else {
        player.restore({x:0,y:world.surfaceHeight(0,0)+2.15,z:0,yaw:0.4,pitch:-0.18});
        friendsPanel.hidden=true;
        startGame();
        message('Çevrimiçi dünyaya katıldın. İyi eğlenceler!');
      }
    } else if(multiplayer.isHost) {
      friendsStatus.textContent='Oda hazır. Başka oyuncular otomatik katılabilir.';
      friendsPlayersArea.hidden=false;
    }
  } else if(event.type==='players') {
    if(Array.isArray(event.players)) {
      updateFriendsPlayers(event.players as RoomPlayer[]);
      friendsStatus.textContent=`${event.players.length}/4 oyuncu aynı odada. Başka oyuncular da eşleşmeye katılabilir.`;
    }
    if(typeof event.locked==='boolean') friendsLock.textContent=event.locked?'Odanın kilidini aç':'Odayı kilitle';
  } else if(event.type==='world:chunk') {
    if(!incomingWorldTransfer||!Number.isInteger(event.index)||!Array.isArray(event.blocks)) return;
    const index=event.index as number;
    if(index<0||index>=incomingWorldTransfer.totalChunks) return;
    incomingWorldTransfer.chunks.set(index,event.blocks as BlockRecord[]);
    if(incomingWorldTransfer.chunks.size===incomingWorldTransfer.totalChunks) {
      const blocks:BlockRecord[]=[];
      for(let part=0;part<incomingWorldTransfer.totalChunks;part++) {
        const chunk=incomingWorldTransfer.chunks.get(part);
        if(!chunk) return;
        blocks.push(...chunk);
      }
      const seed=incomingWorldTransfer.seed;
      incomingWorldTransfer=null;
      world.load(blocks,seed);
      player.restore({x:0,y:world.surfaceHeight(0,0)+2.15,z:0,yaw:0.4,pitch:-0.18});
      friendsPanel.hidden=true;
      startGame();
      message('Ortak çevrimiçi dünyaya katıldın!');
    }
  } else if(event.type==='shard:collected'&&typeof event.id==='string') {
    if(starShardHunt.applyCollected(event.id)) {
      updateQuestProgress();
      message('Yıldız kristali bulundu! Birlikte keşfe devam edin.');
    }
  } else if(event.type==='block:edit') {
    const block=event.block as BlockRecord|undefined;
    if(block&&Number.isInteger(block.x)&&Number.isInteger(block.y)&&Number.isInteger(block.z)) {
      world.applyRemoteBlockEdit(event.action==='remove'?'remove':'place',block);
    }
  } else if(event.type==='room:locked') {
    friendsLock.textContent=event.locked?'Odanın kilidini aç':'Odayı kilitle';
    friendsStatus.textContent=event.locked?'Oda yeni oyunculara kapatıldı.':'Oda yeniden oyuncu kabul ediyor.';
  } else if(event.type==='room:kicked') {
    multiplayer.disconnect();clearRemoteAvatars();friendsStatus.textContent='Oda sahibi seni odadan çıkardı.';friendsPanel.hidden=false;
  } else if(event.type==='room:closed') {
    multiplayer.disconnect();clearRemoteAvatars();friendsStatus.textContent='Oda kapandı. Yeniden oynamak için sayfayı yenile.';
  } else if(event.type==='connection:closed'||event.type==='connection:error') {
    starShardHunt.clearPending();
    friendsStatus.textContent=typeof event.message==='string'?event.message:'Oda bağlantısı kesildi. Yeniden eşleşmek için sayfayı yenile.';
  } else if(event.type==='error'&&typeof event.message==='string') {
    friendsStatus.textContent=event.message;
  }
}
multiplayer.onMessage=handleRoomMessage;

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
  active=true; startScreen.hidden=true; gameHud.hidden=false; hotbar.hidden=false;friendsPanel.hidden=true;
  const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  touchControls.hidden=!touch; desktopHint.hidden=touch; questHud.hidden=false; updateHotbar();
  message(touch?'Sola dokunup hareket et, ekranda sürükleyerek bak.':'WASD ile yürü, fare ile etrafa bak.');
}
function returnToMenu():void {
  if(multiplayer.isHost) multiplayer.closeRoom();
  multiplayer.disconnect();clearRemoteAvatars();friendsPanel.hidden=true;
  active=false; document.exitPointerLock?.();
  startScreen.hidden=false; gameHud.hidden=true; hotbar.hidden=true; touchControls.hidden=true; desktopHint.hidden=true; questHud.hidden=true; guideTalk.hidden=true; guideDialog.hidden=true;
}
function breakBlock():void {
  const broken=world.breakTargetRecord(camera);
  if(broken) {
    multiplayer.editBlock('remove',broken);
    message(`${BLOCK_TYPES.find(block=>block.id===broken.type)?.name??'Blok'} kırıldı`);
  }
}
function placeBlock():void {
  const placed=world.placeTargetRecord(camera,selectedBlock);
  if(placed) {
    multiplayer.editBlock('place',placed);
    const item=BLOCK_TYPES.find(block=>block.id===selectedBlock);
    if(item) showSaveStatus(`${item.name} yerleştirildi`);
  }
}
$('#start-creative').addEventListener('click',()=>{
  starShardHunt.reset();
  updateQuestProgress();
  startGame();
  if(!isMultiplayerConfigured()) {
    friendsStatus.textContent='Bu tarayıcı çevrimiçi bağlantıyı desteklemiyor. Tek kişilik oyun açık.';
    return;
  }
  friendsStatus.textContent='Yakındaki çevrimiçi oyuncular aranıyor…';
  void multiplayer.quickPlay({seed:1337,blocks:world.serialize()},pickSafePlayerName())
    .then(()=>{
      message(multiplayer.isHost
        ?'Odan açıldı. Başka oyuncular otomatik katılacak!'
        :'Çevrimiçi oyun odasına katıldın. İyi eğlenceler!');
    })
    .catch(error=>{
      friendsStatus.textContent=error instanceof Error?error.message:'Çevrimiçi eşleşme kurulamadı.';
      loadSoloShardProgress();
      updateQuestProgress();
      message('Şimdilik tek kişilik dünyada oynuyorsun.');
    });
});
$('#start-solo').addEventListener('click',()=>{
  starShardHunt.reset();
  loadSoloShardProgress();
  updateQuestProgress();
  startGame();
});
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
const touchJump=$('#touch-jump') as HTMLButtonElement;
let glidePointer:number|null=null;
touchJump.addEventListener('pointerdown',event=>{
  event.preventDefault();
  glidePointer=event.pointerId;
  touchJump.setPointerCapture(event.pointerId);
  player.requestJump();
  player.setGlideHeld(true);
});
const releaseGlide=(event:PointerEvent)=>{
  if(event.pointerId!==glidePointer) return;
  glidePointer=null;
  player.setGlideHeld(false);
};
touchJump.addEventListener('pointerup',releaseGlide);
touchJump.addEventListener('pointercancel',releaseGlide);

$('#friends-room').addEventListener('click',()=>{
  friendsPanel.hidden=false;
  friendsPlayersArea.hidden=false;
  if(!multiplayer.isConnected) {
    friendsStatus.textContent='Çevrimiçi oda bağlantısı yok. Menüden “Hemen çevrimiçi oyna” düğmesine basarak yeniden eşleşebilirsin.';
  } else if(multiplayer.isHost) {
    friendsStatus.textContent='Bu odanın kurucususun. Diğer oyuncular otomatik olarak katılıyor.';
  } else {
    friendsStatus.textContent='Çevrimiçi odadasın. Aynı odada en fazla dört kişi oynayabilir.';
  }
  friendsLock.hidden=!multiplayer.isHost;
  friendsCloseRoom.hidden=!multiplayer.isHost;
});
friendsLock.addEventListener('click',()=>{
  multiplayer.setLocked(!multiplayer.isLocked);
});
friendsCloseRoom.addEventListener('click',()=>{
  if(multiplayer.isHost) multiplayer.closeRoom();
  multiplayer.disconnect();
  clearRemoteAvatars();
  friendsStatus.textContent='Çevrimiçi odadan ayrıldın. Oyuna tek başına devam edebilirsin.';
  friendsPlayersArea.hidden=true;
  friendsPanel.hidden=true;
  message('Çevrimiçi odadan ayrıldın.');
});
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
  const dt=Math.min((now-previousTime)/1000,0.05);previousTime=now;

  const worldTime=Date.now();
  const cycle=(worldTime%360_000)/360_000*Math.PI*2;
  const sunHeight=Math.sin(cycle);
  const daylight=THREE.MathUtils.clamp((sunHeight+0.16)/0.72,0.1,1);
  const goldenHour=THREE.MathUtils.clamp(1-Math.abs(sunHeight)*2.3,0,1);
  currentSky.copy(nightSky).lerp(daySky,daylight).lerp(duskSky,goldenHour*0.52);
  scene.background=currentSky;
  worldFog.color.copy(currentSky);
  sun.position.set(Math.cos(cycle)*34,Math.max(-7,sunHeight*34),Math.sin(cycle)*34);
  sun.intensity=0.22+daylight*1.9;
  hemisphere.intensity=0.42+daylight*1.55;
  world.update(worldTime);
  creatures.update(worldTime);
  birthdayFestival.update(worldTime);
  guideSpirit.update(worldTime);
  if(active) {
    starShardHunt.update(worldTime,player.snapshot(),collectStarShard);
    if(guideDialog.hidden) guideTalk.hidden=!guideSpirit.isNearby(player.snapshot());
  }

  for(const cloud of clouds) {
    cloud.group.position.x+=cloud.speed*dt;
    if(cloud.group.position.x>28) cloud.group.position.x=-28;
  }

  if(active) {
    player.update(dt);
    if(multiplayer.isApproved&&now-lastMovementSent>100) {
      multiplayer.sendMove(player.snapshot());lastMovementSent=now;
    }
    if(now-lastSave>30_000){lastSave=now;void saveCurrentWorld(true);}
  }
  for(const avatar of remoteAvatars.values()) {
    avatar.group.position.lerp(avatar.target,Math.min(dt*8,1));
    avatar.group.rotation.y=avatar.yaw;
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
