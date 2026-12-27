import * as THREE from 'three';
import { BLOCK_TYPES, DEFAULT_BLOCK, type BlockType } from './game/blockTypes';
import { BlockWorld } from './game/BlockWorld';
import { PlayerController } from './game/PlayerController';
import { loadWorld, saveWorld } from './game/storage';
import { isWorldSnapshot, type BlockRecord, type WorldSnapshot } from './game/worldData';
import { MultiplayerClient, isMultiplayerConfigured, pickSafePlayerName, readRoomInviteFromHash, type RoomMessage, type RoomPlayer } from './game/multiplayer';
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
const friendsCreate=$('#friends-create') as HTMLButtonElement;
const friendsResume=$('#friends-resume') as HTMLButtonElement;
const friendsInviteArea=$('#friends-invite-area');
const friendsInviteLink=$('#friends-invite-link') as HTMLInputElement;
const friendsAnswerArea=$('#friends-answer-area');
const friendsAnswerCode=$('#friends-answer-code') as HTMLTextAreaElement;
const friendsHostAnswerArea=$('#friends-host-answer-area');
const friendsHostAnswer=$('#friends-host-answer') as HTMLTextAreaElement;
const friendsPlayersArea=$('#friends-players-area');
const friendsPlayerList=$('#friends-player-list');
const friendsNewInvite=$('#friends-new-invite') as HTMLButtonElement;
const friendsLock=$('#friends-lock') as HTMLButtonElement;
const friendsCloseRoom=$('#friends-close-room') as HTMLButtonElement;
const joinInviteButton=$('#join-invite') as HTMLButtonElement;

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
const multiplayer=new MultiplayerClient();
const incomingInvite=readRoomInviteFromHash();
let lastMovementSent=0;
let incomingWorldTransfer:{seed:number;totalChunks:number;chunks:Map<number,BlockRecord[]>}|null=null;
type RemoteAvatar={group:THREE.Group;target:THREE.Vector3;yaw:number};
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
function clearRemoteAvatars():void {
  for(const avatar of remoteAvatars.values()) scene.remove(avatar.group);
  remoteAvatars.clear();
}
function updateFriendsPlayers(players:RoomPlayer[]):void {
  const visibleIds=new Set(players.filter(item=>item.status==='approved'&&item.id!==multiplayer.currentPlayerId).map(item=>item.id));
  for(const [id,avatar] of remoteAvatars) {
    if(!visibleIds.has(id)) {scene.remove(avatar.group);remoteAvatars.delete(id);}
  }
  for(const item of players) {
    if(item.id===multiplayer.currentPlayerId||item.status!=='approved'||!item.position) continue;
    let avatar=remoteAvatars.get(item.id);
    if(!avatar) {
      const group=new THREE.Group();
      const colors=[0x56a7ce,0xeca85b,0x8cbd83,0xa58bd1];
      const color=colors[remoteAvatars.size%colors.length]??0x56a7ce;
      const body=new THREE.Mesh(new THREE.BoxGeometry(0.48,0.95,0.34),new THREE.MeshStandardMaterial({color,roughness:0.8}));
      body.position.y=-0.92;
      const head=new THREE.Mesh(new THREE.SphereGeometry(0.23,12,10),new THREE.MeshStandardMaterial({color:0xf0c7a5,roughness:0.9}));
      head.position.y=-0.25;
      group.add(body,head);scene.add(group);
      avatar={group,target:new THREE.Vector3(item.position.x,item.position.y,item.position.z),yaw:item.position.yaw};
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
    if(multiplayer.isHost&&item.role==='guest'&&item.status==='pending') {
      const approve=document.createElement('button');
      approve.type='button';approve.textContent='Onayla';
      approve.addEventListener('click',()=>multiplayer.approve(item.id));
      row.appendChild(approve);
    } else if(multiplayer.isHost&&item.role==='guest'&&(item.status==='approved'||item.status==='disconnected')) {
      const kick=document.createElement('button');
      kick.type='button';kick.textContent='Çıkar';
      kick.addEventListener('click',()=>multiplayer.kick(item.id));
      row.appendChild(kick);
    }
    friendsPlayerList.appendChild(row);
  }
  friendsPlayersArea.hidden=false;
  friendsNewInvite.hidden=!multiplayer.isHost;
  friendsLock.hidden=!multiplayer.isHost;
  friendsCloseRoom.hidden=!multiplayer.isHost;
  friendsLock.textContent=multiplayer.isLocked?'Odanın kilidini aç':'Odayı kilitle';
}
function handleRoomMessage(event:RoomMessage):void {
  if(event.type==='room:waiting') {
    friendsStatus.textContent='Davetin oda sahibine ulaştı. Onay verildiğinde dünyaya gireceksin.';
    friendsPanel.hidden=false;
    friendsPlayersArea.hidden=true;
  } else if(event.type==='room:approved') {
    if(typeof event.seed==='number'&&Number.isInteger(event.totalChunks)&&Number(event.totalChunks)>0) {
      incomingWorldTransfer={seed:event.seed,totalChunks:Number(event.totalChunks),chunks:new Map()};
      friendsStatus.textContent='Ortak dünya yükleniyor…';
    } else if(Array.isArray(event.blocks)&&typeof event.seed==='number') {
      const blocks=event.blocks as BlockRecord[];
      world.load(blocks,event.seed);
      if(multiplayer.isHost) {
        friendsStatus.textContent='Özel dünyan geri yüklendi. Yeni davet bağlantısını arkadaşlarına gönderebilirsin.';
        friendsPlayersArea.hidden=false;
      } else {
        player.restore({x:0,y:world.surfaceHeight(0,0)+2.1,z:0,yaw:0.4,pitch:-0.18});
        friendsPanel.hidden=true;
        startGame();
        message('Oda sahibi seni onayladı. Birlikte inşa edebilirsiniz!');
      }
    } else if(multiplayer.isHost) {
      friendsStatus.textContent='Özel odan hazır. Davet bağlantısını arkadaşlarına gönder.';
      friendsPlayersArea.hidden=false;
    }
  } else if(event.type==='players') {
    if(Array.isArray(event.players)) updateFriendsPlayers(event.players as RoomPlayer[]);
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
      player.restore({x:0,y:world.surfaceHeight(0,0)+2.1,z:0,yaw:0.4,pitch:-0.18});
      friendsPanel.hidden=true;
      startGame();
      message('Arkadaşının dünyasına bağlandın. Birlikte inşa edebilirsiniz!');
    }
  } else if(event.type==='block:edit') {
    const block=event.block as BlockRecord|undefined;
    if(block&&Number.isInteger(block.x)&&Number.isInteger(block.y)&&Number.isInteger(block.z)) {
      world.applyRemoteBlockEdit(event.action==='remove'?'remove':'place',block);
    }
  } else if(event.type==='room:locked') {
    friendsLock.textContent=event.locked?'Odanın kilidini aç':'Odayı kilitle';
    friendsStatus.textContent=event.locked?'Oda kilitlendi. Yeni davetler kabul edilmiyor.':'Oda yeniden davetlere açık.';
  } else if(event.type==='room:kicked') {
    multiplayer.disconnect();clearRemoteAvatars();friendsStatus.textContent='Oda sahibi seni odadan çıkardı.';friendsPanel.hidden=false;
  } else if(event.type==='room:closed') {
    multiplayer.disconnect();clearRemoteAvatars();friendsStatus.textContent='Oda sahibi dünyayı kapattı.';friendsCreate.hidden=false;friendsInviteArea.hidden=true;
  } else if(event.type==='connection:closed'||event.type==='connection:error') {
    friendsStatus.textContent=typeof event.message==='string'?event.message:'Arkadaş bağlantısı kapandı. Yeni bir davet oluşturabilirsin.';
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
  touchControls.hidden=!touch; desktopHint.hidden=touch; updateHotbar();
  message(touch?'Sola dokunup hareket et, ekranda sürükleyerek bak.':'WASD ile yürü, fare ile etrafa bak.');
}
function returnToMenu():void {
  if(multiplayer.isHost) multiplayer.closeRoom();
  multiplayer.disconnect();clearRemoteAvatars();friendsPanel.hidden=true;
  active=false; document.exitPointerLock?.();
  startScreen.hidden=false; gameHud.hidden=true; hotbar.hidden=true; touchControls.hidden=true; desktopHint.hidden=true;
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

$('#friends-room').addEventListener('click',()=>{
  friendsPanel.hidden=false;
  friendsResume.hidden=true;
  if(!isMultiplayerConfigured()) {
    friendsStatus.textContent='Bu tarayıcı doğrudan arkadaş bağlantısını desteklemiyor. Güncel iPad Safari, Chrome veya Edge kullan.';
    friendsCreate.disabled=true;
    friendsCreate.hidden=false;
    friendsPlayersArea.hidden=true;
    friendsAnswerArea.hidden=true;
    friendsHostAnswerArea.hidden=true;
  } else if(multiplayer.isConnected) {
    friendsStatus.textContent=multiplayer.isHost
      ?'Odan açık. Arkadaşlarınla aynı Wi-Fi ağında olun. Davet bağlantısı gönder; arkadaşın oluşturduğu katılım kodunu aşağıya yapıştır.'
      :'Oda bağlantın açık. Oda sahibinin onayıyla birlikte inşa edebilirsiniz.';
    friendsCreate.hidden=true;
    friendsResume.hidden=true;
    friendsPlayersArea.hidden=false;
    friendsAnswerArea.hidden=true;
    friendsHostAnswerArea.hidden=!multiplayer.isHost;
  } else {
    friendsCreate.hidden=false;
    friendsCreate.disabled=false;
    friendsResume.hidden=true;
    friendsInviteArea.hidden=true;
    friendsAnswerArea.hidden=true;
    friendsHostAnswerArea.hidden=true;
    friendsPlayersArea.hidden=true;
  }
});
friendsCreate.addEventListener('click',async()=>{
  if(!isMultiplayerConfigured()) return;
  friendsCreate.disabled=true;friendsStatus.textContent='Özel oda hazırlanıyor…';
  try {
    const inviteUrl=await multiplayer.createRoom({seed:1337,blocks:world.serialize()},pickSafePlayerName());
    friendsInviteLink.value=inviteUrl;friendsInviteArea.hidden=false;friendsCreate.hidden=true;friendsResume.hidden=true;
    friendsAnswerArea.hidden=true;friendsHostAnswerArea.hidden=false;
    friendsPlayersArea.hidden=false;friendsStatus.textContent='Sunucusuz odan hazır. Arkadaşınla aynı Wi-Fi ağına bağlanın. Davet bağlantısını gönder; ondan gelen katılım kodunu aşağıya yapıştırıp bağla.';
  } catch(error) {
    friendsStatus.textContent=error instanceof Error?error.message:'Oda oluşturulamadı.';
    friendsCreate.disabled=false;
  }
});
friendsResume.addEventListener('click',async()=>{
  friendsResume.disabled=true;friendsStatus.textContent='Önceki özel dünyan açılıyor…';
  try {
    await multiplayer.resumeHostRoom(pickSafePlayerName());
    friendsInviteArea.hidden=true;
    friendsResume.hidden=true;friendsCreate.hidden=true;friendsPlayersArea.hidden=false;
    friendsStatus.textContent='Bu sürümde sunucusuz oda yalnızca oda sahibi oyunda açık kaldığı sürece yaşar.';
  } catch(error) {
    friendsStatus.textContent=error instanceof Error?error.message:'Özel dünya açılamadı.';
    friendsResume.disabled=false;
  }
});
friendsNewInvite.addEventListener('click',async()=>{
  friendsNewInvite.disabled=true;friendsStatus.textContent='Yeni davet bağlantısı hazırlanıyor…';
  try {
    const inviteUrl=await multiplayer.createInviteLink();
    friendsInviteLink.value=inviteUrl;friendsInviteArea.hidden=false;
    friendsStatus.textContent='Yeni davet bağlantın hazır. Arkadaşın aynı Wi-Fi ağına bağlı olmalı; oluşturduğu katılım kodunu sana geri gönderecek.';
  } catch(error) {
    friendsStatus.textContent=error instanceof Error?error.message:'Davet bağlantısı oluşturulamadı.';
  } finally {
    friendsNewInvite.disabled=false;
  }
});
$('#friends-copy-link').addEventListener('click',()=>{
  if(!friendsInviteLink.value) return;
  void navigator.clipboard.writeText(friendsInviteLink.value)
    .then(()=>message('Davet bağlantısı kopyalandı.'))
    .catch(()=>{friendsInviteLink.focus();friendsInviteLink.select();message('Bağlantıyı seçip kopyalayabilirsin.');});
});
friendsLock.addEventListener('click',()=>multiplayer.setLocked(!multiplayer.isLocked));
friendsCloseRoom.addEventListener('click',()=>{
  multiplayer.closeRoom();multiplayer.disconnect();clearRemoteAvatars();
  friendsPanel.hidden=true;friendsCreate.hidden=false;friendsCreate.disabled=false;friendsResume.hidden=true;
  friendsInviteArea.hidden=true;friendsPlayersArea.hidden=true;message('Özel oda kapatıldı.');
});
if(incomingInvite) {
  joinInviteButton.hidden=false;
  joinInviteButton.addEventListener('click',async()=>{
    joinInviteButton.disabled=true;friendsPanel.hidden=false;friendsCreate.hidden=true;
    friendsStatus.textContent='Doğrudan bağlantı hazırlanıyor…';
    try {
      const answerCode=await multiplayer.joinRoom(incomingInvite,pickSafePlayerName());
      friendsAnswerCode.value=answerCode;
      friendsAnswerArea.hidden=false;
      friendsHostAnswerArea.hidden=true;
      friendsStatus.textContent='Katılım kodun hazır. Kodu kopyalayıp oda sahibine gönder. İkiniz de aynı Wi-Fi ağında kalın; oda sahibi kodu kabul edince bağlanacaksınız.';
    } catch(error) {
      friendsStatus.textContent=error instanceof Error?error.message:'Odaya katılınamadı.';
      joinInviteButton.disabled=false;friendsCreate.hidden=true;
    }
  });
}
$('#friends-copy-answer').addEventListener('click',()=>{
  if(!friendsAnswerCode.value) return;
  void navigator.clipboard.writeText(friendsAnswerCode.value)
    .then(()=>message('Katılım kodu kopyalandı.'))
    .catch(()=>{friendsAnswerCode.focus();friendsAnswerCode.select();message('Kodu seçip kopyalayabilirsin.');});
});
$('#friends-accept-answer').addEventListener('click',async()=>{
  if(!friendsHostAnswer.value.trim()) { message('Önce arkadaşının katılım kodunu yapıştır.'); return; }
  const accept=$('#friends-accept-answer') as HTMLButtonElement;
  accept.disabled=true;friendsStatus.textContent='Arkadaşın bağlanıyor…';
  try {
    await multiplayer.acceptAnswer(friendsHostAnswer.value);
    friendsHostAnswer.value='';
    friendsStatus.textContent='Bağlantı kuruluyor. Arkadaşın şimdi oda listesinde “Onay bekliyor” olarak görünecek.';
  } catch(error) {
    friendsStatus.textContent=error instanceof Error?error.message:'Katılım kodu kabul edilemedi.';
  } finally {
    accept.disabled=false;
  }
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
  const dt=(now-previousTime)/1000;previousTime=now;
  if(active) {
    player.update(dt);
    if(multiplayer.isApproved&&now-lastMovementSent>500) {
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
