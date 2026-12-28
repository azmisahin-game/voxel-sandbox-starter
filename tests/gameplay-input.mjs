import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';

const baseURL = 'http://127.0.0.1:4174';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4174', '--strictPort', '--bypass-lock'], { stdio: 'inherit' });
let ready = false;
for (let i = 0; i < 60; i++) {
  try { const response = await fetch(baseURL); if (response.ok) { ready = true; break; } } catch {}
  await new Promise(resolve => setTimeout(resolve, 1000));
}
if (!ready) { server.kill(); throw new Error('Vite server did not become ready'); }

async function readSavedPlayer(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('little-realms', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const get = db.transaction('worlds', 'readonly').objectStore('worlds').get('last-played');
      get.onsuccess = () => { resolve(get.result?.player ?? null); db.close(); };
      get.onerror = () => { reject(get.error); db.close(); };
    };
  }));
}
async function save(page) {
  await page.locator('#save-world').click();
  await page.waitForFunction(() => document.querySelector('#save-indicator')?.classList.contains('visible'), null, { timeout: 3000 });
  return readSavedPlayer(page);
}

try {
  // Desktop keyboard movement and jump are verified through the game's real save snapshot.
  const desktop = await chromium.launch({ headless: true, args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await desktop.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await page.locator('#start-solo').click();
    await page.locator('#game-hud').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    const initial = await save(page);
    if (!initial) throw new Error('Initial player snapshot was not saved');
    await page.keyboard.down('w');
    await page.waitForTimeout(900);
    await page.keyboard.up('w');
    const moved = await save(page);
    if (Math.hypot(moved.x - initial.x, moved.z - initial.z) < 0.5) throw new Error('W key did not move the player');
    console.log('PASS desktop WASD movement');
    await page.keyboard.press('Space');
    await page.waitForTimeout(180);
    const jumped = await save(page);
    if (jumped.y < moved.y + 0.15) throw new Error('Space did not make the player jump');
    console.log('PASS desktop jump');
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
    const initial = await save(page);
    const joystick = await page.locator('#joystick').boundingBox();
    if (!joystick) throw new Error('Touch joystick is not visible');
    const x = joystick.x + joystick.width / 2;
    const y = joystick.y + joystick.height / 2;
    await page.dispatchEvent('#joystick', 'pointerdown', { pointerId: 71, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: 0, buttons: 1 });
    await page.evaluate(({ x, y }) => window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 71, pointerType: 'touch', isPrimary: true, clientX: x + 35, clientY: y, buttons: 1, bubbles: true })), { x, y });
    await page.waitForTimeout(900);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 71, pointerType: 'touch', isPrimary: true, bubbles: true })));
    const moved = await save(page);
    if (Math.hypot(moved.x - initial.x, moved.z - initial.z) < 0.35) throw new Error('Touch joystick did not move the player');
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
    if (errors.length) throw new Error('Mobile browser errors: ' + errors.join(' | '));
    await context.close();
  } finally { await mobile.close(); }
} finally { server.kill(); }
