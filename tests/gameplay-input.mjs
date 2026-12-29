import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const baseURL = 'http://127.0.0.1:4174';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4174', '--strictPort', '--bypass-lock'], { stdio: 'inherit' });
let ready = false;
for (let i = 0; i < 60; i++) {
  try { const response = await fetch(baseURL); if (response.ok) { ready = true; break; } } catch {}
  await new Promise(resolve => setTimeout(resolve, 1000));
}
if (!ready) { server.kill(); throw new Error('Vite server did not become ready'); }

async function exportWorld(page) {
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export-world').click();
  const download = await downloadPromise;
  const path = await download.path();
  if (!path) throw new Error('World export did not produce a file');
  return JSON.parse(await readFile(path, 'utf8'));
}

async function save(page) {
  return (await exportWorld(page)).player;
}

async function readPhysicsState(page) {
  const diagnostic = await page.locator('[aria-label="Fizik tanılama bilgisi"]').textContent() ?? '';
  const mode = diagnostic.match(/^MODE\s+([^\s|]+)/m)?.[1] ?? 'unknown';
  const simulation = diagnostic.match(/^SIM\s+(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)/m);
  const velocity = diagnostic.match(/^VEL\s+(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)/m);
  if (!simulation || !velocity) throw new Error('Physics diagnostic snapshot is unavailable: ' + diagnostic);
  return {
    mode,
    x: Number(simulation[1]),
    y: Number(simulation[2]),
    z: Number(simulation[3]),
    verticalVelocity: Number(velocity[2]),
  };
}

try {
  // Desktop keyboard movement and jump are verified through the game's real save snapshot.
  const desktop = await chromium.launch({ headless: true, args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await desktop.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${baseURL}/?debug=physics`, { waitUntil: 'networkidle' });
    await page.locator('#start-solo').click();
    await page.locator('#game-hud').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    const initialWorld = await exportWorld(page);
    const initial = initialWorld.player;
    if (!initial) throw new Error('Initial player snapshot was not saved');
    const selectedBeforeWheel=await page.locator('.hotbar-slot.selected').getAttribute('aria-label');
    await page.mouse.wheel(0,80);
    const selectedAfterWheel=await page.locator('.hotbar-slot.selected').getAttribute('aria-label');
    if(!selectedBeforeWheel||!selectedAfterWheel||selectedAfterWheel===selectedBeforeWheel) {
      throw new Error('Mouse wheel did not change the selected building block');
    }
    console.log('PASS desktop mouse wheel changes the selected block');
    const moved = initial;
    console.log('PASS desktop game save snapshot');
    await page.locator('#game-canvas').focus();
    const buildStartCount=initialWorld.blocks.length;
    await page.keyboard.down('e');
    await page.waitForTimeout(560);
    await page.keyboard.up('e');
    const builtWorld=await exportWorld(page);
    const placedAboveGround=builtWorld.blocks.filter(block=>block.y>0);
    if(builtWorld.blocks.length<buildStartCount+2||placedAboveGround.length<2) {
      throw new Error('Holding E did not place blocks repeatedly: '
        +JSON.stringify({before:buildStartCount,after:builtWorld.blocks.length,placedAboveGround:placedAboveGround.length}));
    }
    console.log('PASS desktop hold-to-place builds multiple blocks');
    await page.locator('#game-canvas').focus();
    await page.keyboard.press('Space');
    await page.waitForTimeout(180);
    const jumped = await save(page);
    if (jumped.y < moved.y + 0.15) throw new Error('Space did not make the player jump');
    console.log('PASS desktop jump');

    // The new default world is a clear, flat build plot, so the flight check
    // starts directly on that real floor instead of importing an artificial tower.
    const flightWorld = structuredClone(initialWorld);
    flightWorld.seed = initialWorld.seed + 17;
    flightWorld.player = { x: 0, y: 2.15, z: 0, yaw: 0.4, pitch: -0.18 };
    await page.locator('#import-file').setInputFiles({
      name: 'flight-start.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(flightWorld)),
    });
    await page.waitForTimeout(250);
    const flightStartWorld = await exportWorld(page);
    if (flightStartWorld.seed !== flightWorld.seed) {
      throw new Error('Import/export did not preserve the world seed: ' + JSON.stringify({ expected: flightWorld.seed, actual: flightStartWorld.seed }));
    }
    const flightStart = flightStartWorld.player;
    // The app restores focus to its focusable canvas after an import.
    await page.locator('#game-canvas').focus();
    await page.keyboard.press('r');
    await page.locator('#flight-hud').waitFor({ state: 'visible', timeout: 2000 });
    await page.keyboard.down('Space');
    await page.waitForTimeout(1050);
    await page.keyboard.up('Space');
    const poweredAirborne = await readPhysicsState(page);
    const minimumFlightGain = 0.7;
    if (poweredAirborne.mode !== 'powered-flight' || poweredAirborne.y < flightStart.y + minimumFlightGain) {
      throw new Error('R + Space did not gain enough flight altitude: ' + JSON.stringify({ flightStart, poweredAirborne, minimumFlightGain }));
    }
    // Use the live physics overlay while flying. A world export opens a download
    // and steals keyboard focus, which would make the C hold test meaningless.
    await page.keyboard.down('c');
    await page.waitForTimeout(350);
    const descending = await readPhysicsState(page);
    if (descending.verticalVelocity > -0.5) {
      throw new Error('C did not apply downward flight thrust: ' + JSON.stringify({ poweredAirborne, descending }));
    }
    await page.waitForTimeout(2850);
    await page.keyboard.up('c');
    await page.waitForTimeout(120);
    const flightLanded = await save(page);
    if (Math.abs(flightLanded.y - flightStart.y) > 0.24) {
      throw new Error('Desktop flight did not descend and land on the platform: '
        + JSON.stringify({ flightStart, poweredAirborne, descending, flightLanded }));
    }
    console.log('PASS desktop powered flight, lift and controlled landing');
    await page.locator('#import-file').setInputFiles({
      name: 'restore-original-world.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(initialWorld)),
    });
    await page.waitForTimeout(250);

    const worldSnapshot = await exportWorld(page);
    const surfaceAt = (x, z) => Math.max(...worldSnapshot.blocks
      .filter(block => block.x === x && block.z === z && ['grass', 'sand', 'snow'].includes(block.type))
      .map(block => block.y));
    const hasPlayerOverlap = (state, blocks = worldSnapshot.blocks) => {
      const feet = state.y - 1.65;
      return blocks.some(block =>
        block.type !== 'leaves' &&
        Math.abs(state.x - block.x) < 0.88 &&
        Math.abs(state.z - block.z) < 0.88 &&
        block.y + 0.5 > feet &&
        block.y - 0.5 < feet + 2.3);
    };
    const treeWorldSnapshot=structuredClone(worldSnapshot);
    for(let y=1;y<=4;y++) treeWorldSnapshot.blocks.push({x:-7,y,z:3,type:'wood'});
    const embeddedSnapshot = structuredClone(treeWorldSnapshot);
    embeddedSnapshot.player = { x: -7, y: surfaceAt(-7, 3) + 2.15, z: 3, yaw: 0.4, pitch: -0.18 };
    await page.locator('#import-file').setInputFiles({
      name: 'inside-tree.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(embeddedSnapshot)),
    });
    await page.waitForTimeout(250);
    const recovered = await exportWorld(page);
    if (Math.hypot(recovered.player.x + 7, recovered.player.z - 3) < 0.5 || hasPlayerOverlap(recovered.player,treeWorldSnapshot.blocks)) {
      throw new Error('Loading a player inside the tree did not relocate them to a clear position');
    }
    console.log('PASS embedded saved player is moved to clear ground');

    const approachSnapshot = structuredClone(treeWorldSnapshot);
    let startX = -10;
    while (startX > -16 && hasPlayerOverlap({
      x: startX, y: surfaceAt(startX, 3) + 2.15, z: 3,
    },treeWorldSnapshot.blocks)) startX -= 1;
    if (hasPlayerOverlap({ x: startX, y: surfaceAt(startX, 3) + 2.15, z: 3 },treeWorldSnapshot.blocks)) {
      throw new Error('Could not find a clear starting position beside the tree');
    }
    approachSnapshot.player = { x: startX, y: surfaceAt(startX, 3) + 2.15, z: 3, yaw: -Math.PI / 2, pitch: 0 };
    await page.locator('#import-file').setInputFiles({
      name: 'tree-approach.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(approachSnapshot)),
    });
    await page.waitForTimeout(180);
    await page.keyboard.down('w');
    await page.keyboard.down('Space');
    await page.waitForTimeout(550);
    await page.keyboard.up('Space');
    await page.waitForTimeout(950);
    await page.keyboard.up('w');
    const treeApproach = await exportWorld(page);
    if (hasPlayerOverlap(treeApproach.player,treeWorldSnapshot.blocks) || treeApproach.player.x <= startX + 0.05 || treeApproach.player.x >= -8) {
      throw new Error('Jumping towards the tree allowed the player to enter solid blocks: ' + JSON.stringify(treeApproach.player));
    }
    console.log('PASS desktop jump and movement stay outside solid tree blocks');
    if (errors.length) throw new Error('Desktop browser errors: ' + errors.join(' | '));
  } finally { await desktop.close(); }

  // Touch joystick movement and camera drag are checked on a Pixel 7 browser profile.
  const mobile = await chromium.launch({ headless: true, args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const context = await mobile.newContext({ ...devices['Pixel 7'], isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await page.locator('#start-solo').click();
    await page.locator('#game-hud').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
    const initialWorld = await exportWorld(page);
    const initial = initialWorld.player;
    const joystick = await page.locator('#joystick').boundingBox();
    if (!joystick) throw new Error('Touch joystick is not visible');
    const x = joystick.x + joystick.width / 2;
    const y = joystick.y + joystick.height / 2;
    await page.dispatchEvent('#joystick', 'pointerdown', { pointerId: 81, pointerType: 'touch', isPrimary: true, clientX: x + 30, clientY: y, button: 0, buttons: 1 });
    const knobTransform = await page.locator('#joystick-knob').evaluate(element => getComputedStyle(element).transform);
    if (knobTransform === 'none' || knobTransform === 'matrix(1, 0, 0, 1, 0, 0)') throw new Error('Touch joystick did not respond to pointer down');
    await page.waitForTimeout(900);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 81, pointerType: 'touch', isPrimary: true, bubbles: true })));
    const moved = await save(page);
    if (Math.hypot(moved.x - initial.x, moved.z - initial.z) < 0.2) throw new Error('Touch joystick did not move the player');
    console.log('PASS Android touch joystick movement');

    const beforeLook = moved.yaw;
    const canvas = await page.locator('#game-canvas').boundingBox();
    const lookX = canvas.x + canvas.width * 0.7;
    const lookY = canvas.y + canvas.height * 0.45;
    await page.dispatchEvent('#game-canvas', 'pointerdown', { pointerId: 72, pointerType: 'touch', isPrimary: true, clientX: lookX, clientY: lookY, button: 0, buttons: 1 });
    await page.evaluate(({ x, y }) => window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 72, pointerType: 'touch', isPrimary: true, clientX: x + 65, clientY: y + 10, buttons: 1, bubbles: true })), { x: lookX, y: lookY });
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 72, pointerType: 'touch', isPrimary: true, bubbles: true })));
    const looked = await save(page);
    if (Math.abs(looked.yaw - beforeLook) < 0.1) throw new Error('Touch drag did not rotate the camera');
    console.log('PASS Android touch camera drag');

    await page.locator('#touch-jump').dispatchEvent('pointerdown', { pointerId: 73, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
    await page.waitForTimeout(180);
    await page.locator('#touch-jump').dispatchEvent('pointerup', { pointerId: 73, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });
    const jumped = await save(page);
    if (jumped.y < looked.y + 0.15) throw new Error('Touch jump button did not make the player jump');
    console.log('PASS Android touch jump');

    // Holding the same touch control after takeoff must engage the glide, not just jump once.
    await page.locator('#touch-jump').dispatchEvent('pointerdown', { pointerId: 74, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
    await page.waitForTimeout(650);
    const gliding = await save(page);
    await page.locator('#touch-jump').dispatchEvent('pointerup', { pointerId: 74, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });
    if (gliding.y < initial.y + 0.25) throw new Error('Holding the touch jump control did not sustain the player in the air');
    console.log('PASS Android touch long-press glide');

    await page.locator('#import-file').setInputFiles({
      name: 'mobile-flight-start.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(initialWorld)),
    });
    await page.waitForTimeout(250);
    await page.locator('#touch-flight').click();
    await page.locator('#touch-descend').waitFor({ state: 'visible' });
    if (await page.locator('#touch-flight').getAttribute('aria-pressed') !== 'true') {
      throw new Error('Mobile flight toggle did not enter the flying state');
    }
    await page.locator('#touch-jump').dispatchEvent('pointerdown', { pointerId: 75, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
    await page.waitForTimeout(650);
    await page.locator('#touch-jump').dispatchEvent('pointerup', { pointerId: 75, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });
    const mobileAirborne = await save(page);
    if (mobileAirborne.y < initial.y + 1) throw new Error('Mobile flight lift button did not gain altitude');
    await page.locator('#touch-descend').dispatchEvent('pointerdown', { pointerId: 76, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
    await page.waitForTimeout(1300);
    await page.locator('#touch-descend').dispatchEvent('pointerup', { pointerId: 76, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });
    await page.waitForTimeout(120);
    const mobileLanded = await save(page);
    if (Math.abs(mobileLanded.y - initial.y) > 0.24) throw new Error('Mobile flight did not return to the platform');
    console.log('PASS Android powered flight, lift and controlled landing');
    if (errors.length) throw new Error('Mobile browser errors: ' + errors.join(' | '));
    await context.close();
  } finally { await mobile.close(); }
} finally { server.kill(); }
