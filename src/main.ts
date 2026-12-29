import * as THREE from 'three';
import { BLOCK_TYPES, DEFAULT_BLOCK, type BlockType } from './game/blockTypes';
import { BlockWorld } from './game/BlockWorld';
import { FriendlyCreatures } from './game/creatures';
import { BirthdayFestival } from './game/birthdayFestival';
import { StarShardHunt, type StarShardId } from './game/starShards';
import { GuideSpirit } from './game/guideSpirit';
import { PlayerController } from './game/PlayerController';
import { RapierCharacterPhysics } from './game/RapierCharacterPhysics';
import { PLAYER_AVATAR_ROOT_OFFSET, PLAYER_STANDING_HEIGHT } from './game/playerBounds';
import { CharacterAvatar, type CharacterAppearance } from './game/CharacterAvatar';
import { GameAudio } from './game/audio';
import { ArtStudio, ART_PALETTE } from './game/artStudio';
import { loadWorld, saveWorld } from './game/storage';
import { isBlockRecordList, isWorldSnapshot, type BlockRecord, type WorldSnapshot } from './game/worldData';
import {
  MAX_MULTIPLAYER_BLOCKS, MAX_MULTIPLAYER_WORLD_CHUNKS, MULTIPLAYER_WORLD_CHUNK_SIZE,
  MultiplayerClient, isMultiplayerConfigured, pickSafePlayerName, type RoomMessage, type RoomPlayer,
} from './game/multiplayer';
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
const flightHud=$('#flight-hud');
const flightEnergyFill=$('#flight-energy-fill') as HTMLElement;
const flightEnergyValue=$('#flight-energy-value');
const flightTouch=$('#touch-flight') as HTMLButtonElement;
const touchDescend=$('#touch-descend') as HTMLButtonElement;
const touchBreak=$('#touch-break') as HTMLButtonElement;
const touchPlace=$('#touch-place') as HTMLButtonElement;
const viewToggle=$('#toggle-view') as HTMLButtonElement;
const continueWorldButton=$('#continue-world') as HTMLButtonElement;
const touchJumpButton=$('#touch-jump') as HTMLButtonElement;
const guideTalk=$('#guide-talk') as HTMLButtonElement;
const guideDialog=$('#guide-dialog');
const guideDialogText=$('#guide-dialog-text');
const guideDialogClose=$('#guide-dialog-close') as HTMLButtonElement;
const inviteJoinButton=$('#join-invite') as HTMLButtonElement;
const inviteWelcome=$('#invite-welcome');
const friendsInviteArea=$('#friends-invite-area');
const friendsInviteLink=$('#friends-invite-link') as HTMLInputElement;
const copyInviteButton=$('#copy-invite') as HTMLButtonElement;
const audioButton=$('#toggle-audio') as HTMLButtonElement;
const fullscreenButton=$('#toggle-fullscreen') as HTMLButtonElement;
const appRoot=$('#app');
const artPanel=$('#art-studio-panel');
const artCanvas=$('#art-canvas') as HTMLCanvasElement;
const artPalette=$('#art-palette');
const artWidth=$('#art-width') as HTMLInputElement;
const artUndoButton=$('#art-undo') as HTMLButtonElement;
const artClearButton=$('#art-clear') as HTMLButtonElement;
const outfitSelect=$('#appearance-outfit') as HTMLSelectElement;
const hairSelect=$('#appearance-hair') as HTMLSelectElement;
$('.version-tag').textContent=`v${__APP_VERSION__} · ${__APP_BUILD_ID__}`;

const coarseInput=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
const renderPixelRatio=coarseInput?1.15:1.6;
let renderer:THREE.WebGLRenderer;
try {
  renderer=new THREE.WebGLRenderer({antialias:!coarseInput,alpha:false,powerPreference:'high-performance'});
} catch {
  stage.innerHTML='<div class="graphics-error"><h2>3D desteği bulunamadı</h2><p>Bu tarayıcı WebGL 2 desteği sunmuyor. Lütfen iPadOS Safari veya güncel Chrome / Edge kullan.</p></div>';
  throw new Error('WebGL 2 renderer could not be initialized.');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,renderPixelRatio));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
renderer.domElement.id='game-canvas';
renderer.domElement.tabIndex=0;
renderer.domElement.setAttribute('aria-label','Oyun görünümü. Klavyeyle hareket etmek için oyun alanına odaklan. Dokunmatik cihazlarda ekranı sürükleyerek etrafa bak.');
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
scene.add(camera);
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
const playerPhysics=await RapierCharacterPhysics.create(world.serialize(),(x,z)=>world.surfaceHeight(x,z));
world.consumeCollisionChanges();
let physicsCollisionRevision=world.collisionRevision;
const creatures=new FriendlyCreatures(scene,(x,z)=>world.surfaceHeight(x,z),false);
const birthdayFestival=new BirthdayFestival(scene,(x,z)=>world.surfaceHeight(x,z),new Date(),false);
const starShardHunt=new StarShardHunt(scene,(x,z)=>world.surfaceHeight(x,z),false);
const guideSpirit=new GuideSpirit(scene,(x,z)=>world.surfaceHeight(x,z),false);
const player=new PlayerController(
  camera,
  renderer.domElement,
  (x,z)=>world.surfaceHeight(x,z),
  (x,z,feetY)=>world.isPlayerBlocked(x,z,feetY),
  playerPhysics,
);
const APPEARANCE_STORAGE_KEY='little-realms-avatar-style-v1';
function readAppearancePreference():CharacterAppearance {
  try {
    const value:unknown=JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)??'null');
    if(value&&typeof value==='object') {
      const item=value as Partial<CharacterAppearance>;
      if(Number.isInteger(item.palette)&&Number(item.palette)>=0&&Number(item.palette)<8
        &&Number.isInteger(item.hair)&&Number(item.hair)>=0&&Number(item.hair)<3) {
        return {palette:Number(item.palette),hair:Number(item.hair)};
      }
    }
  } catch {
    // Appearance preferences are optional.
  }
  return {palette:0,hair:0};
}
let selectedAppearance=readAppearancePreference();
outfitSelect.value=String(selectedAppearance.palette);
hairSelect.value=String(selectedAppearance.hair);
function saveAppearancePreference():void {
  try { localStorage.setItem(APPEARANCE_STORAGE_KEY,JSON.stringify(selectedAppearance)); } catch {
    // The selected appearance remains active for this session if storage is unavailable.
  }
}
const localAvatar=new CharacterAvatar(scene,selectedAppearance.palette);
localAvatar.setHairStyle(selectedAppearance.hair);
localAvatar.setPose(player.snapshot(),0.4);

// First-person build tool: a forearm and the currently selected voxel attached to the camera.
const heldBlockView=new THREE.Group();
let heldActionAt=Number.NEGATIVE_INFINITY;
function swingHeldBlock():void {
  heldActionAt=performance.now();
}
function updateHeldBlockSwing(timeMs:number):void {
  const elapsed=timeMs-heldActionAt;
  const swing=elapsed>=0&&elapsed<230?Math.sin((elapsed/230)*Math.PI):0;
  heldBlockView.rotation.x=-0.38*swing;
  heldBlockView.rotation.z=0.14*swing;
  heldBlockView.position.y=-0.07*swing;
}
const heldArmMaterial=new THREE.MeshStandardMaterial({color:0x4b7891,roughness:0.86});
const heldBlockMaterial=new THREE.MeshStandardMaterial({
  color:BLOCK_TYPES.find(block=>block.id===DEFAULT_BLOCK)?.color??0x78b85b,
  roughness:0.82,
});
const heldArm=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.42,0.18),heldArmMaterial);
heldArm.position.set(0.16,-0.51,-0.78);
heldArm.rotation.z=-0.22;
const heldVoxel=new THREE.Mesh(new THREE.BoxGeometry(0.27,0.27,0.27),heldBlockMaterial);
heldVoxel.position.set(0.17,-0.32,-0.74);
heldVoxel.rotation.set(0.16,0.38,0.12);
heldBlockView.add(heldArm,heldVoxel);
heldBlockView.visible=false;
camera.add(heldBlockView);

const audio=new GameAudio();
let selectedBlock:BlockType=DEFAULT_BLOCK;
let active=false;
let lastSave=0;
let savedWorldSnapshot:WorldSnapshot|null=null;
let hasStartedFreshWorld=false;
let toastTimer=0;
let installPrompt:BeforeInstallPromptEvent|null=null;
interface BeforeInstallPromptEvent extends Event { prompt():Promise<void> }
const multiplayer=new MultiplayerClient();
const artStudio=new ArtStudio(artCanvas,(stroke)=>{
  if(multiplayer.isApproved) multiplayer.sendArtStroke(stroke);
  else saveSoloArt();
});
artStudio.setAuthorId('solo-player');
let selectedArtColor:string=ART_PALETTE[0];
let artEraserActive=false;
let lastMovementSent=0;
let incomingWorldTransfer:{seed:number;totalChunks:number;chunks:Map<number,BlockRecord[]>;receivedBlockCount:number}|null=null;
type RemoteAvatar={
  model:CharacterAvatar;
  target:THREE.Vector3;
  yaw:number;
  lastPosition:THREE.Vector3;
  isMoving:boolean;
  nameTag:{sprite:THREE.Sprite;dispose:()=>void};
};
const remoteAvatars=new Map<string,RemoteAvatar>();
const inviteParams=new URLSearchParams(window.location.hash.replace(/^#/,''));
const incomingInvite=(()=>{
  const peerId=inviteParams.get('join')??'';
  const token=inviteParams.get('key')??'';
  return /^little-realms-private-[a-f0-9-]{36}$/i.test(peerId)&&/^[a-f0-9-]{36}$/i.test(token)
    ? {peerId,token}
    : null;
})();
inviteJoinButton.hidden=!incomingInvite;
startScreen.classList.toggle('invite-mode',Boolean(incomingInvite));
inviteWelcome.hidden=!incomingInvite;
if(incomingInvite) {
  ($('#start-creative') as HTMLButtonElement).hidden=true;
  inviteJoinButton.textContent='Arkadaşımın dünyasına katıl';
  inviteJoinButton.classList.remove('secondary-button');
  inviteJoinButton.classList.add('primary-button');
  $('#start-note').textContent='Oda sahibi oyundaysa hemen katılabilirsin. Oda kapalıysa arkadaşından oyunu yeniden açmasını iste; aynı davet bağlantısı kullanılabilir.';
}

function message(text:string,duration=2200):void {
  toast.textContent=text; toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer=window.setTimeout(()=>toast.classList.remove('visible'),duration);
}
function showSaveStatus(text:string):void {
  saveIndicator.textContent=text; saveIndicator.classList.add('visible');
  window.setTimeout(()=>saveIndicator.classList.remove('visible'),1800);
}
function updateHotbar():void {
  const keyLabels=['1','2','3','4','5','6','7','8','9','0','-','='];
  hotbar.innerHTML='';
  BLOCK_TYPES.forEach((block,index)=>{
    const keyLabel=keyLabels[index]??String(index+1);
    const button=document.createElement('button');
    button.type='button';
    button.className=`hotbar-slot${selectedBlock===block.id?' selected':''}`;
    button.setAttribute('aria-label',`${keyLabel}: ${block.name}`);
    button.title=`${keyLabel} · ${block.name}`;
    button.innerHTML=`<span class="block-swatch" style="--block-color:${block.cssColor}"></span><small>${keyLabel}</small>`;
    button.addEventListener('click',()=>selectBlock(block.id));
    hotbar.appendChild(button);
  });
}
function selectBlock(type:BlockType):void {
  selectedBlock=type; updateHotbar();
  const block=BLOCK_TYPES.find(item=>item.id===type);
  if(block) {
    heldBlockMaterial.color.setHex(block.color);
    message(`${block.name} seçildi`);
  }
}
function updateViewModeUI():void {
  const firstPerson=player.isFirstPersonView;
  localAvatar.group.visible=!firstPerson;
  heldBlockView.visible=firstPerson&&!player.isFlying;
  viewToggle.textContent=firstPerson?'1. şahıs':'3. şahıs';
  viewToggle.setAttribute('aria-label',firstPerson?'Birinci şahıs görünüm. Üçüncü şahsa geç.':'Üçüncü şahıs görünüm. Birinci şahsa geç.');
  viewToggle.setAttribute('aria-pressed',String(firstPerson));
}
function toggleViewMode():void {
  player.setFirstPersonView(!player.isFirstPersonView);
  updateViewModeUI();
  message(player.isFirstPersonView?'Birinci şahıs: blokları hizalamak daha kolay.':'Üçüncü şahıs: karakterini görebilirsin.');
}
viewToggle.addEventListener('click',toggleViewMode);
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
  sprite.position.y=2.46;
  return {sprite,dispose:()=>{texture.dispose();material.dispose();}};
}
function clearRemoteAvatars():void {
  for(const avatar of remoteAvatars.values()) {
    avatar.model.dispose();
    avatar.nameTag.dispose();
  }
  remoteAvatars.clear();
}
function updateFriendsPlayers(players:RoomPlayer[]):void {
  const approvedPlayers=players.filter(item=>item.status==='approved');
  const localPlayer=approvedPlayers.find(item=>item.id===multiplayer.currentPlayerId);
  localAvatar.setPaletteIndex(localPlayer?.appearance?.palette??selectedAppearance.palette);
  localAvatar.setHairStyle(localPlayer?.appearance?.hair??selectedAppearance.hair);
  const visibleIds=new Set(approvedPlayers.filter(item=>item.id!==multiplayer.currentPlayerId).map(item=>item.id));
  for(const [id,avatar] of remoteAvatars) {
    if(!visibleIds.has(id)) {
      avatar.model.dispose();
      avatar.nameTag.dispose();
      remoteAvatars.delete(id);
    }
  }
  for(const item of approvedPlayers) {
    if(item.id===multiplayer.currentPlayerId||!item.position) continue;
    const paletteIndex=approvedPlayers.findIndex(playerItem=>playerItem.id===item.id);
    const target=new THREE.Vector3(item.position.x,item.position.y-PLAYER_AVATAR_ROOT_OFFSET,item.position.z);
    let avatar=remoteAvatars.get(item.id);
    if(!avatar) {
      const model=new CharacterAvatar(scene,item.appearance?.palette??paletteIndex);
      model.setHairStyle(item.appearance?.hair??0);
      model.setPose(item.position,item.position.yaw);
      const nameTag=createPlayerNameTag(item.name);
      model.group.add(nameTag.sprite);
      avatar={model,target:target.clone(),yaw:item.position.yaw,lastPosition:target.clone(),isMoving:false,nameTag};
      remoteAvatars.set(item.id,avatar);
    } else {
      avatar.isMoving=target.distanceToSquared(avatar.lastPosition)>0.0005;
      avatar.lastPosition.copy(target);
      avatar.target.copy(target);
      avatar.yaw=item.position.yaw;
      avatar.model.setPaletteIndex(item.appearance?.palette??paletteIndex);
      avatar.model.setHairStyle(item.appearance?.hair??0);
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
const SOLO_ART_KEY='little-realms-solo-art-v1';
function saveSoloArt():void {
  try {
    localStorage.setItem(SOLO_ART_KEY,JSON.stringify(artStudio.getStrokes()));
  } catch {
    // Local drawings are optional; the game remains playable if storage is unavailable.
  }
}
function loadSoloArt():void {
  artStudio.setAuthorId('solo-player');
  try {
    const value:unknown=JSON.parse(localStorage.getItem(SOLO_ART_KEY)??'[]');
    artStudio.loadStrokes(value);
  } catch {
    artStudio.loadStrokes([]);
  }
}
function updateArtStudioControls():void {
  artUndoButton.disabled=!artStudio.lastLocalStrokeId();
  artClearButton.disabled=multiplayer.isApproved&&!multiplayer.isHost;
  $('#art-studio-status').textContent=multiplayer.isApproved
    ?'Bu tuval özel odadaki oyuncularla paylaşılıyor.'
    :'Çizimlerin bu cihazda saklanır; çevrimiçi odaya girince ortak tuvale geçilir.';
}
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
  if(!artPanel.hidden) return;
  guideDialogText.textContent=guideSpirit.nextDialogueLine();
  guideDialog.hidden=false;
  guideTalk.hidden=true;
}
guideTalk.addEventListener('click',speakToGuide);
guideDialogClose.addEventListener('click',()=>{guideDialog.hidden=true;});
window.addEventListener('keydown',event=>{
  if(artPanel.hidden&&event.key.toLowerCase()==='f'&&!guideTalk.hidden&&guideDialog.hidden) {
    event.preventDefault();
    speakToGuide();
  }
});
function collectStarShard(id:StarShardId):void {
  if(multiplayer.isConnected) {
    multiplayer.collectShard(id);
  } else if(starShardHunt.applyCollected(id)) {
    saveSoloShardProgress();
    audio.play('collect');
    updateQuestProgress();
    message('Yıldız kristalini buldun!');
  }
}
function handleRoomMessage(event:RoomMessage):void {
  if(event.type==='room:host-ready') {
    artStudio.setAuthorId(multiplayer.currentPlayerId);
    artStudio.loadStrokes([]);
    updateArtStudioControls();
    friendsStatus.textContent='Özel odan hazır. Bu davet bağlantısını sakla; aynı bağlantıyı ileride de kullanabilirsin. Arkadaşların oda açıkken katılabilir.';
    if(typeof event.inviteUrl==='string') {
      friendsInviteLink.value=event.inviteUrl;
      friendsInviteArea.hidden=false;
      friendsPanel.hidden=false;
    }
    friendsPlayersArea.hidden=false;
  } else if(event.type==='room:approved') {
    artStudio.setAuthorId(multiplayer.currentPlayerId);
    if(Array.isArray(event.artStrokes)) artStudio.loadStrokes(event.artStrokes);
    updateArtStudioControls();
    if(Array.isArray(event.collectedShards)) {
      for(const id of event.collectedShards) if(typeof id==='string') starShardHunt.applyCollected(id);
      updateQuestProgress();
    }
    if(Number.isSafeInteger(event.seed)&&Number.isSafeInteger(event.totalChunks)
      &&Number(event.totalChunks)>0&&Number(event.totalChunks)<=MAX_MULTIPLAYER_WORLD_CHUNKS) {
      incomingWorldTransfer={seed:Number(event.seed),totalChunks:Number(event.totalChunks),chunks:new Map(),receivedBlockCount:0};
      friendsStatus.textContent='Ortak dünya yükleniyor…';
    } else if(Array.isArray(event.blocks)&&Number.isSafeInteger(event.seed)) {
      const blocks=event.blocks as BlockRecord[];
      if(!world.load(blocks,Number(event.seed))) {
        friendsStatus.textContent='Oda dünyası geçersiz veya çok büyük. Mevcut dünya korunuyor.';
        message('Ortak dünya doğrulanamadı; mevcut dünyan korundu.');
        return;
      }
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
      updateArtStudioControls();
      friendsStatus.textContent=`${event.players.length}/4 oyuncu aynı odada. Arkadaşların davet bağlantısıyla katılabilir.`;
    }
    if(typeof event.locked==='boolean') friendsLock.textContent=event.locked?'Odanın kilidini aç':'Odayı kilitle';
  } else if(event.type==='world:chunk') {
    if(!incomingWorldTransfer) return;
    const index=event.index;
    const chunk=event.blocks;
    if(!Number.isSafeInteger(index)||!Array.isArray(chunk)
      ||event.totalChunks!==incomingWorldTransfer.totalChunks
      ||Number(index)<0||Number(index)>=incomingWorldTransfer.totalChunks
      ||chunk.length>MULTIPLAYER_WORLD_CHUNK_SIZE
      ||!isBlockRecordList(chunk)) {
      incomingWorldTransfer=null;
      friendsStatus.textContent='Dünya aktarımı doğrulanamadı. Yeniden bağlanmayı dene.';
      message('Ortak dünya aktarımı güvenlik kontrolünden geçemedi.');
      return;
    }
    const chunkIndex=Number(index);
    if(incomingWorldTransfer.chunks.has(chunkIndex)) return;
    if(incomingWorldTransfer.receivedBlockCount+chunk.length>MAX_MULTIPLAYER_BLOCKS) {
      incomingWorldTransfer=null;
      friendsStatus.textContent='Dünya aktarımı izin verilen blok sınırını aştı.';
      return;
    }
    incomingWorldTransfer.receivedBlockCount+=chunk.length;
    incomingWorldTransfer.chunks.set(chunkIndex,chunk as BlockRecord[]);
    if(incomingWorldTransfer.chunks.size===incomingWorldTransfer.totalChunks) {
      const blocks:BlockRecord[]=[];
      for(let part=0;part<incomingWorldTransfer.totalChunks;part++) {
        const chunk=incomingWorldTransfer.chunks.get(part);
        if(!chunk) return;
        blocks.push(...chunk);
      }
      const seed=incomingWorldTransfer.seed;
      incomingWorldTransfer=null;
      if(!world.load(blocks,seed)) {
        friendsStatus.textContent='Aktarılan dünya doğrulanamadı. Mevcut dünya korunuyor.';
        message('Ortak dünya yüklenemedi; mevcut dünyan korundu.');
        return;
      }
      player.restore({x:0,y:world.surfaceHeight(0,0)+2.15,z:0,yaw:0.4,pitch:-0.18});
      friendsPanel.hidden=true;
      startGame();
      message('Ortak çevrimiçi dünyaya katıldın!');
    }
  } else if(event.type==='art:stroke') {
    if(artStudio.applyStroke(event.stroke)) updateArtStudioControls();
  } else if(event.type==='art:undo'&&typeof event.id==='string') {
    artStudio.removeStroke(event.id);
    updateArtStudioControls();
  } else if(event.type==='art:clear') {
    artStudio.clear();
    updateArtStudioControls();
  } else if(event.type==='shard:collected'&&typeof event.id==='string') {
    if(starShardHunt.applyCollected(event.id)) {
      audio.play('collect');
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
  return {schemaVersion:1,name:'Benim Dünyam',seed:world.worldSeed,savedAt:new Date().toISOString(),blocks:world.serialize(),player:player.snapshot()};
}
function updateContinueWorldButton():void {
  continueWorldButton.hidden=!savedWorldSnapshot;
}
function resetToFreshBuildWorld():void {
  hasStartedFreshWorld=true;
  world.generateBuildWorld(1337);
  player.restore({
    x:0,y:world.surfaceHeight(0,0)+PLAYER_STANDING_HEIGHT,z:0,yaw:0.4,pitch:-0.34,
  });
  player.setFirstPersonView(true);
  selectedBlock=DEFAULT_BLOCK;
  updateHotbar();
  updateViewModeUI();
  starShardHunt.reset();
  savedWorldSnapshot=null;
  updateContinueWorldButton();
}
async function saveCurrentWorld(quiet=false):Promise<void> {
  try {
    const current=snapshot();
    await saveWorld(current);
    savedWorldSnapshot=current;
    updateContinueWorldButton();
    if(!quiet) { showSaveStatus('✓ Dünya kaydedildi'); message('Dünyan bu cihaza kaydedildi.'); }
  } catch { message('Kayıt yapılamadı. Cihazında boş alan olduğundan emin ol.'); }
}
function updateFullscreenButton():void {
  const isFullscreen=Boolean(document.fullscreenElement);
  fullscreenButton.textContent=isFullscreen?'Tam ekrandan çık':'Tam ekran';
  fullscreenButton.setAttribute('aria-label',isFullscreen?'Tam ekrandan çık':'Tam ekranı aç');
}
async function enterFullscreen():Promise<void> {
  if(document.fullscreenElement) return;
  if(typeof appRoot.requestFullscreen!=='function') {
    const standalone=matchMedia('(display-mode: standalone)').matches
      ||('standalone' in navigator&&Boolean((navigator as Navigator&{standalone?:boolean}).standalone));
    message(standalone?'Uygulama zaten tam ekran modunda.':'iPhone/iPad’de Paylaş → Ana Ekrana Ekle ile tarayıcı çubukları olmadan açabilirsin.');
    return;
  }
  try {
    await appRoot.requestFullscreen({navigationUI:'hide'});
  } catch {
    message('Tam ekran açılamadı. Tarayıcı menüsünden tam ekranı veya Ana Ekrana Ekle seçeneğini kullan.');
  }
}
async function toggleFullscreen():Promise<void> {
  if(document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch { message('Tam ekrandan çıkılamadı.'); }
    return;
  }
  await enterFullscreen();
}
fullscreenButton.addEventListener('click',()=>{void toggleFullscreen();});
document.addEventListener('fullscreenchange',updateFullscreenButton);
function startGame():void {
  player.setFirstPersonView(true);
  updateViewModeUI();
  active=true; startScreen.hidden=true; gameHud.hidden=false; hotbar.hidden=false;friendsPanel.hidden=true;
  const touch=coarseInput;
  touchControls.hidden=!touch; desktopHint.hidden=touch; questHud.hidden=true; guideTalk.hidden=true; updateHotbar();
  if(!touch) renderer.domElement.focus({preventScroll:true});
  message(
    touch
      ?'Sol alttan yürü, ekranı sürükleyerek bak. Koy düğmesini basılı tutarak blokları seri yerleştir; görünüm düğmesi karakter kamerasına döner.'
      :'WASD ile yürü, fareyle bak. Sağ tık veya E basılı tut: seri blok koy. Sol tık: kır. V: 1. / 3. şahıs görünümü.',
    touch?6500:5200,
  );
}
function returnToMenu():void {
  if(multiplayer.isHost) multiplayer.closeRoom();
  multiplayer.disconnect();clearRemoteAvatars();friendsPanel.hidden=true;artPanel.hidden=true;player.setPaused(false);
  active=false; document.exitPointerLock?.();
  player.setFirstPersonView(false);
  updateViewModeUI();
  startScreen.hidden=false; gameHud.hidden=true; hotbar.hidden=true; touchControls.hidden=true; desktopHint.hidden=true; questHud.hidden=true; guideTalk.hidden=true; guideDialog.hidden=true;
}
function breakBlock():void {
  const broken=world.breakTargetRecord(camera);
  if(broken) {
    multiplayer.editBlock('remove',broken);
    audio.play('break');
    swingHeldBlock();
    message(`${BLOCK_TYPES.find(block=>block.id===broken.type)?.name??'Blok'} kırıldı`);
  }
}
function placeBlock():void {
  const placed=world.placeTargetRecord(camera,selectedBlock,player.snapshot());
  if(placed) {
    multiplayer.editBlock('place',placed);
    audio.play('place');
    swingHeldBlock();
    const item=BLOCK_TYPES.find(block=>block.id===selectedBlock);
    if(item) showSaveStatus(`${item.name} yerleştirildi`);
  }
}
let placeRepeatTimer=0;
function stopRepeatingPlace():void {
  if(placeRepeatTimer) window.clearInterval(placeRepeatTimer);
  placeRepeatTimer=0;
}
function startRepeatingPlace():void {
  stopRepeatingPlace();
  placeBlock();
  placeRepeatTimer=window.setInterval(placeBlock,145);
}
continueWorldButton.addEventListener('click',()=>{
  const saved=savedWorldSnapshot;
  if(!saved) return;
  if(!world.load(saved.blocks,saved.seed)) {
    message('Kayıtlı dünya doğrulanamadı; boş inşa alanı korundu.');
    return;
  }
  hasStartedFreshWorld=false;
  player.restore(saved.player);
  loadSoloArt();
  startGame();
  if(coarseInput) void enterFullscreen();
});
$('#start-creative').addEventListener('click',()=>{
  resetToFreshBuildWorld();
  starShardHunt.reset();
  artStudio.loadStrokes([]);
  updateQuestProgress();
  void audio.enable();
  startGame();
  void saveCurrentWorld(true);
  if(coarseInput) void enterFullscreen();
  if(!isMultiplayerConfigured()) {
    friendsStatus.textContent='Bu tarayıcı çevrimiçi bağlantıyı desteklemiyor. Tek kişilik oyun açık.';
    return;
  }
  friendsStatus.textContent='Sana özel arkadaş odası açılıyor…';
  void multiplayer.createPrivateRoom({seed:1337,blocks:world.serialize()},pickSafePlayerName(),selectedAppearance)
    .then(()=>message('Özel odan hazır. Davet bağlantısını arkadaşlarınla paylaş!'))
    .catch(error=>{
      friendsStatus.textContent=error instanceof Error?error.message:'Özel oda açılamadı.';
      loadSoloShardProgress();
      updateQuestProgress();
      message('Şimdilik tek kişilik dünyada oynuyorsun.');
    });
});
inviteJoinButton.addEventListener('click',()=>{
  if(!incomingInvite) return;
  starShardHunt.reset();
  updateQuestProgress();
  void audio.enable();
  startGame();
  if(coarseInput) void enterFullscreen();
  artStudio.loadStrokes([]);
  friendsStatus.textContent='Arkadaşının özel odasına bağlanılıyor…';
  void multiplayer.joinPrivateRoom(incomingInvite.peerId,incomingInvite.token,pickSafePlayerName(),selectedAppearance)
    .then(()=>message('Arkadaşının özel dünyasına katıldın!'))
    .catch(error=>{
      friendsPanel.hidden=false;
      friendsStatus.textContent=error instanceof Error?error.message:'Davet bağlantısıyla odaya katılınamadı.';
      message('Özel odaya bağlanılamadı.');
    });
});
$('#start-solo').addEventListener('click',()=>{
  resetToFreshBuildWorld();
  localAvatar.setPaletteIndex(selectedAppearance.palette);
  localAvatar.setHairStyle(selectedAppearance.hair);
  loadSoloArt();
  updateQuestProgress();
  void audio.enable();
  startGame();
  void saveCurrentWorld(true);
  if(coarseInput) void enterFullscreen();
});
outfitSelect.addEventListener('change',()=>{
  const palette=Number(outfitSelect.value);
  if(!Number.isInteger(palette)||palette<0||palette>=8) return;
  selectedAppearance={...selectedAppearance,palette};
  localAvatar.setPaletteIndex(palette);
  saveAppearancePreference();
});
hairSelect.addEventListener('change',()=>{
  const hair=Number(hairSelect.value);
  if(!Number.isInteger(hair)||hair<0||hair>=3) return;
  selectedAppearance={...selectedAppearance,hair};
  localAvatar.setHairStyle(hair);
  saveAppearancePreference();
});
audioButton.addEventListener('click',()=>{
  const muted=!audio.isMuted;
  audio.setMuted(muted);
  if(!muted) void audio.enable();
  audioButton.textContent=muted?'Ses: kapalı':'Ses: açık';
});
$('#open-art-studio').addEventListener('click',()=>{
  artPanel.hidden=false;
  player.setPaused(true);
  artStudio.refreshSize();
  updateArtStudioControls();
});
$('#close-art-studio').addEventListener('click',()=>{
  artPanel.hidden=true;
  player.setPaused(false);
});
ART_PALETTE.forEach((color)=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='art-color-button';
  button.style.backgroundColor=color;
  button.setAttribute('aria-label',`Çizim rengi ${color}`);
  button.title=color;
  button.addEventListener('click',()=>{
    selectedArtColor=color;
    artEraserActive=false;
    artStudio.setColor(color);
    refreshArtPalette();
  });
  artPalette.appendChild(button);
});
function refreshArtPalette():void {
  artPalette.querySelectorAll<HTMLButtonElement>('.art-color-button').forEach((button)=>{
    button.classList.toggle('selected',!artEraserActive&&button.title===selectedArtColor);
  });
  $('#art-eraser').classList.toggle('selected',artEraserActive);
}
$('#art-eraser').addEventListener('click',()=>{
  artEraserActive=true;
  artStudio.setEraser();
  refreshArtPalette();
});
artWidth.addEventListener('input',()=>artStudio.setWidth(Number(artWidth.value)));
artUndoButton.addEventListener('click',()=>{
  const id=artStudio.lastLocalStrokeId();
  if(!id) return;
  if(multiplayer.isApproved) multiplayer.undoArtStroke(id);
  else {
    artStudio.removeStroke(id);
    saveSoloArt();
  }
  updateArtStudioControls();
});
artClearButton.addEventListener('click',()=>{
  if(multiplayer.isApproved) {
    if(multiplayer.isHost) multiplayer.clearArtBoard();
    else return;
  } else {
    artStudio.clear();
    saveSoloArt();
  }
  updateArtStudioControls();
});
$('#art-export').addEventListener('click',()=>{
  try {
    const link=document.createElement('a');
    link.href=artCanvas.toDataURL('image/png');
    link.download='little-realms-artwork.png';
    link.click();
    message('Çizimin PNG olarak kaydedildi.');
  } catch {
    message('Çizim dışa aktarılamadı.');
  }
});
refreshArtPalette();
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
  renderer.domElement.focus({preventScroll:true});
});
let mineRepeatTimer=0;
const stopTouchMining=()=>{
  if(mineRepeatTimer) window.clearInterval(mineRepeatTimer);
  mineRepeatTimer=0;
};
touchBreak.addEventListener('pointerdown',event=>{
  event.preventDefault();
  try { touchBreak.setPointerCapture(event.pointerId); } catch {
    // Global pointer listeners keep the action lifecycle reliable.
  }
  breakBlock();
  stopTouchMining();
  mineRepeatTimer=window.setInterval(breakBlock,260);
});
touchBreak.addEventListener('pointerup',stopTouchMining);
touchBreak.addEventListener('pointercancel',stopTouchMining);
touchBreak.addEventListener('lostpointercapture',stopTouchMining);
window.addEventListener('pointerup',stopTouchMining);
window.addEventListener('pointercancel',stopTouchMining);
touchPlace.addEventListener('pointerdown',event=>{
  event.preventDefault();
  try { touchPlace.setPointerCapture(event.pointerId); } catch {
    // Global pointer listeners release the repeat action if capture is unavailable.
  }
  startRepeatingPlace();
});
touchPlace.addEventListener('pointerup',stopRepeatingPlace);
touchPlace.addEventListener('pointercancel',stopRepeatingPlace);
touchPlace.addEventListener('lostpointercapture',stopRepeatingPlace);
touchPlace.addEventListener('click',event=>{
  if(event.detail===0) placeBlock();
});
window.addEventListener('pointerup',stopRepeatingPlace);
window.addEventListener('pointercancel',stopRepeatingPlace);
window.addEventListener('blur',stopRepeatingPlace);
const touchJump=touchJumpButton;
let glidePointer:number|null=null;
touchJump.addEventListener('pointerdown',event=>{
  event.preventDefault();
  glidePointer=event.pointerId;
  try { touchJump.setPointerCapture(event.pointerId); } catch {
    // Window pointer listeners handle release if capture is unavailable.
  }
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
touchJump.addEventListener('lostpointercapture',releaseGlide);
window.addEventListener('pointerup',releaseGlide);
window.addEventListener('pointercancel',releaseGlide);
flightTouch.addEventListener('click',()=>{
  const wasFlying=player.isFlying;
  const started=player.toggleFlight();
  if(!started&&!wasFlying) message('Uçuş enerjin azaldı. Yeniden dolması için yere in.');
});
let descendPointer:number|null=null;
touchDescend.addEventListener('pointerdown',event=>{
  event.preventDefault();
  descendPointer=event.pointerId;
  try { touchDescend.setPointerCapture(event.pointerId); } catch {
    // Window-level release listeners keep this control reliable without pointer capture.
  }
  player.setDescendHeld(true);
});
const releaseDescend=(event:PointerEvent)=>{
  if(event.pointerId!==descendPointer) return;
  descendPointer=null;
  player.setDescendHeld(false);
};
touchDescend.addEventListener('pointerup',releaseDescend);
touchDescend.addEventListener('pointercancel',releaseDescend);
touchDescend.addEventListener('lostpointercapture',releaseDescend);
window.addEventListener('pointerup',releaseDescend);
window.addEventListener('pointercancel',releaseDescend);

copyInviteButton.addEventListener('click',async()=>{
  if(!friendsInviteLink.value) return;
  try {
    await navigator.clipboard.writeText(friendsInviteLink.value);
    message('Davet bağlantısı kopyalandı. Yalnızca tanıdığın arkadaşlarınla paylaş.');
  } catch {
    friendsInviteLink.focus();
    friendsInviteLink.select();
    message('Bağlantı seçildi; kopyalamak için Ctrl+C veya Kopyala’ya dokun.');
  }
});
$('#friends-room').addEventListener('click',()=>{
  friendsPanel.hidden=false;
  friendsPlayersArea.hidden=false;
  if(!multiplayer.isConnected) {
    friendsStatus.textContent='Özel oda bağlantısı yok. Menüden “Arkadaşlarınla özel oda aç” düğmesine basabilirsin.';
  } else if(multiplayer.isHost) {
    friendsStatus.textContent='Bu özel odanın kurucususun. Arkadaşların davet bağlantısıyla katılabilir.';
  } else {
    friendsStatus.textContent='Arkadaşının özel odasındasın. Aynı odada en fazla dört kişi oynayabilir.';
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
joystick.addEventListener('pointerdown',event=>{event.preventDefault();joystickPointer=event.pointerId;try { joystick.setPointerCapture(event.pointerId); } catch {
  // Global pointer tracking is used when pointer capture is unavailable.
}updateJoystick(event);});
window.addEventListener('pointermove',event=>{if(event.pointerId===joystickPointer)updateJoystick(event);});
const releaseJoystick=(event:PointerEvent)=>{
  if(event.pointerId!==joystickPointer)return;
  joystickPointer=null;player.setJoystick(0,0);knob.style.transform='translate(0,0)';
};
joystick.addEventListener('pointerup',releaseJoystick);
joystick.addEventListener('pointercancel',releaseJoystick);
window.addEventListener('pointerup',releaseJoystick);
window.addEventListener('pointercancel',releaseJoystick);
const resetTouchInput=()=>{
  stopTouchMining();
  glidePointer=null;
  player.setGlideHeld(false);
  descendPointer=null;
  player.setDescendHeld(false);
  joystickPointer=null;
  player.setJoystick(0,0);
  knob.style.transform='translate(0,0)';
};
window.addEventListener('blur',resetTouchInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetTouchInput();});

renderer.domElement.addEventListener('contextmenu',event=>event.preventDefault());
renderer.domElement.addEventListener('mousedown',event=>{
  if(event.button===0) {
    event.preventDefault();
    breakBlock();
  }
  if(event.button===2) {
    event.preventDefault();
    startRepeatingPlace();
  }
});
window.addEventListener('mouseup',event=>{
  if(event.button===2) stopRepeatingPlace();
});
let blockWheelRemainder=0;
window.addEventListener('wheel',event=>{
  if(!active||!artPanel.hidden||event.ctrlKey||Math.abs(event.deltaY)<1) return;
  blockWheelRemainder+=event.deltaY;
  const steps=Math.trunc(blockWheelRemainder/60);
  if(steps===0) return;
  blockWheelRemainder-=steps*60;
  const current=BLOCK_TYPES.findIndex(block=>block.id===selectedBlock);
  const next=(current+steps+BLOCK_TYPES.length)%BLOCK_TYPES.length;
  selectBlock(BLOCK_TYPES[next]!.id);
},{passive:true});
window.addEventListener('keydown',event=>{
  if(!artPanel.hidden) return;
  const keyLabels=['1','2','3','4','5','6','7','8','9','0','-','='];
  const blockIndex=keyLabels.indexOf(event.key);
  if(blockIndex>=0&&blockIndex<BLOCK_TYPES.length)selectBlock(BLOCK_TYPES[blockIndex]!.id);
  if(event.key.toLowerCase()==='e') {
    event.preventDefault();
    if(!event.repeat) startRepeatingPlace();
  }
  if(event.key.toLowerCase()==='v'&&!event.repeat) toggleViewMode();
  if(event.key.toLowerCase()==='q')breakBlock();
});
window.addEventListener('keyup',event=>{
  if(event.key.toLowerCase()==='e') stopRepeatingPlace();
});
const resize=()=>{
  const width=Math.max(1,stage.clientWidth||window.innerWidth);
  const height=Math.max(1,stage.clientHeight||window.innerHeight);
  camera.aspect=width/height;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,renderPixelRatio));
  renderer.setSize(width,height);
};
window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>window.setTimeout(resize,180));
const stageResizeObserver=new ResizeObserver(resize);
stageResizeObserver.observe(stage);
resize();

let previousTime=performance.now();
let lastInteractionPreviewAt=0;
const debugMode=new URLSearchParams(window.location.search).get('debug');
const performanceOverlay = debugMode==='perf'
  ? document.createElement('output') : null;
if(performanceOverlay) {
  performanceOverlay.setAttribute('aria-label','Performans ölçümü');
  performanceOverlay.style.cssText='position:fixed;top:8px;left:8px;z-index:9999;padding:7px 10px;border-radius:8px;background:rgba(12,24,36,.78);color:#eff7ff;font:12px/1.5 ui-monospace,monospace;pointer-events:none;white-space:pre;';
  document.body.appendChild(performanceOverlay);
}
const physicsDebugOverlay=debugMode==='physics' ? document.createElement('output') : null;
if(physicsDebugOverlay) {
  physicsDebugOverlay.setAttribute('aria-label','Fizik tanılama bilgisi');
  physicsDebugOverlay.style.cssText='position:fixed;top:8px;left:8px;z-index:9999;max-width:min(96vw,520px);padding:8px 10px;border-radius:8px;background:rgba(12,24,36,.86);color:#eff7ff;font:11px/1.5 ui-monospace,monospace;pointer-events:none;white-space:pre;';
  document.body.appendChild(physicsDebugOverlay);
}
let lastPhysicsDebugAt=0;
let perfWindowStarted=performance.now();
let perfFrames=0;
let lastFlightUiUpdate=0;
let lastFlightUiState:boolean|null=null;
let perfWorstFrame=0;
let perfSlowFrames=0;
renderer.setAnimationLoop(now=>{
  const frameMilliseconds=now-previousTime;
  const dt=Math.min(frameMilliseconds/1000,0.05);previousTime=now;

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
  world.update(worldTime,dt);
  if(world.collisionRevision!==physicsCollisionRevision) {
    const changes=world.consumeCollisionChanges();
    playerPhysics.syncWorldChanges(changes,changes.reset?world.serialize():[],(chunkX,chunkZ)=>world.collisionChunkRecords(chunkX,chunkZ));
    physicsCollisionRevision=changes.revision;
  }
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
    updateHeldBlockSwing(now);
    const flying=player.isFlying;
    if(flying!==lastFlightUiState) {
      if(lastFlightUiState===false&&flying) message('Rüzgâr pelerinini açtın. Gökyüzü seni bekliyor!');
      if(lastFlightUiState===true&&!flying) message('Uçuş sona erdi. Yere indiğinde enerjin yenilenir.');
      flightTouch.classList.toggle('selected',flying);
      flightTouch.setAttribute('aria-pressed',String(flying));
      flightTouch.innerHTML=flying?'✧<small>Uçuşu bırak</small>':'✦<small>Uçuş</small>';
      touchDescend.hidden=!flying;
      touchBreak.hidden=flying;
      touchPlace.hidden=flying;
      updateViewModeUI();
      const jumpLabel=touchJumpButton.querySelector('small');
      if(jumpLabel) jumpLabel.textContent=flying?'Yüksel':'Zıpla / Süzül';
      lastFlightUiState=flying;
    }
    if(now-lastFlightUiUpdate>=100) {
      const energy=player.flightEnergyPercent;
      flightHud.hidden=!flying&&energy>=100;
      flightEnergyFill.style.width=`${energy}%`;
      flightEnergyValue.textContent=`${energy}%`;
      lastFlightUiUpdate=now;
    }
    const bump=player.consumeBumpEvent();
    if(bump) world.reactToTreeImpact(bump.x,bump.z,bump.directionX,bump.directionZ,now);
    // Keep the placement ghost responsive while aiming at voxel faces.
    if(now-lastInteractionPreviewAt>=50) {
      world.updateInteractionPreview(camera,selectedBlock,player.snapshot());
      lastInteractionPreviewAt=now;
    }
    if(player.consumeFallRecoveryEvent()) {
      audio.play('collect');
      message('Pırıltı seni güvenli bir yere geri getirdi. Eşyaların kaybolmadı.');
    }
    if(player.consumeJumpEvent()) audio.play('jump');
    if(multiplayer.isApproved&&now-lastMovementSent>100) {
      multiplayer.sendMove(player.snapshot());lastMovementSent=now;
    }
    if(now-lastSave>30_000){lastSave=now;void saveCurrentWorld(true);}
  }
  if(active) {
    const localPosition=player.renderSnapshot();
    localAvatar.setPose(localPosition,localPosition.yaw);
    localAvatar.updateAnimation(worldTime,player.isMoving,player.isGliding||player.isFlying);
    audio.setGliding(player.isGliding||player.isFlying);
  }
  for(const avatar of remoteAvatars.values()) {
    avatar.model.group.position.lerp(avatar.target,Math.min(dt*8,1));
    avatar.model.group.rotation.y=avatar.yaw+Math.PI;
    const terrain=world.surfaceHeight(avatar.target.x,avatar.target.z);
    const gliding=avatar.target.y>terrain+0.85;
    avatar.model.updateAnimation(worldTime,avatar.isMoving,gliding);
  }
  if(physicsDebugOverlay && active && now-lastPhysicsDebugAt>=100) {
    const state=player.debugSnapshot();
    const cameraPosition=camera.position;
    const fmt=(value:number)=>value.toFixed(3);
    const contact=state.contactNormal
      ? fmt(state.contactNormal.x)+', '+fmt(state.contactNormal.z)
      : 'none';
    physicsDebugOverlay.textContent=[
      'MODE '+state.mode+' | grounded '+state.grounded+' | flying '+state.flying+' | gliding '+state.gliding,
      'SIM  '+fmt(state.position.x)+', '+fmt(state.position.y)+', '+fmt(state.position.z),
      'VIEW '+fmt(state.renderPosition.x)+', '+fmt(state.renderPosition.y)+', '+fmt(state.renderPosition.z),
      'CAM  '+fmt(cameraPosition.x)+', '+fmt(cameraPosition.y)+', '+fmt(cameraPosition.z),
      'VEL  '+fmt(state.velocity.x)+', '+fmt(state.velocity.y)+', '+fmt(state.velocity.z),
      'CONTACT '+contact+' | accumulator '+fmt(state.accumulatorSeconds)+'s',
    ].join('\n');
    lastPhysicsDebugAt=now;
  }
  renderer.render(scene,camera);
  if(performanceOverlay) {
    perfFrames+=1;
    perfWorstFrame=Math.max(perfWorstFrame,frameMilliseconds);
    if(frameMilliseconds>28) perfSlowFrames+=1;
    if(now-perfWindowStarted>=1000) {
      const fps=Math.round(perfFrames*1000/(now-perfWindowStarted));
      performanceOverlay.textContent=`${fps} FPS · en yavaş ${perfWorstFrame.toFixed(1)} ms
Yavaş kare: ${perfSlowFrames} · çizim çağrısı: ${renderer.info.render.calls}
Üçgen: ${renderer.info.render.triangles.toLocaleString('tr-TR')} · geometri: ${renderer.info.memory.geometries}`;
      perfWindowStarted=now;
      perfFrames=0;
      perfWorstFrame=0;
      perfSlowFrames=0;
    }
  }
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
  if(!saved||hasStartedFreshWorld)return;
  savedWorldSnapshot=saved;
  updateContinueWorldButton();
  message('Önceki dünyan duruyor. Menüden “Son dünyama devam et” seçebilirsin.');
}).catch(()=>message('Kayıtlı dünya okunamadı; boş inşa alanı hazır.'));
