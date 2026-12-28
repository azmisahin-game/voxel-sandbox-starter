import { chromium, webkit, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const baseURL = 'http://127.0.0.1:4173';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'inherit' });
let serverReady = false;
for (let attempt = 0; attempt < 60; attempt++) {
  try { const response = await fetch(baseURL); if (response.ok) { serverReady = true; break; } } catch {}
  await new Promise(resolve => setTimeout(resolve, 1000));
}
if (!serverReady) { server.kill(); throw new Error('Vite server did not become ready'); }
await mkdir('artifacts/device-layout', { recursive: true });

const failures = [];
async function verify(name, browserType, contextOptions, viewports, touchExpected) {
  const browser = await browserType.launch({ headless: true, ...(browserType === chromium ? { args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] } : {}) });
  try {
    const context = await browser.newContext({ ...contextOptions, viewport: viewports[0], ignoreHTTPSErrors: true });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') pageErrors.push(message.text()); });
    const response = await page.goto(baseURL, { waitUntil: 'networkidle', timeout: 60000 });
    if (!response?.ok()) throw new Error(name + ': app did not load');
    await page.locator('#start-solo').click();
    await page.locator('#game-hud').waitFor({ state: 'visible' });
    await page.waitForTimeout(700);
    // The app requests fullscreen on touch devices; leave fullscreen so Playwright can emulate rotation.
    await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
    await page.waitForTimeout(150);
    for (let index = 0; index < viewports.length; index++) {
      const viewport = viewports[index];
      await page.setViewportSize(viewport);
      await page.waitForFunction(({ width, height }) => {
        const canvas = document.querySelector('#game-canvas');
        if (!canvas) return false;
        const rect = canvas.getBoundingClientRect();
        return Math.abs(rect.width - width) <= 2 && Math.abs(rect.height - height) <= 2;
      }, viewport, { timeout: 10000 });
      const state = await page.evaluate(() => {
        const rect = selector => {
          const element = document.querySelector(selector);
          if (!element || element.hidden) return null;
          const r = element.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
        };
        const canvas = rect('#game-canvas');
        const app = rect('#app');
        const visible = selector => {
          const element = document.querySelector(selector);
          return !!element && !element.hidden && getComputedStyle(element).display !== 'none';
        };
        return {
          width: innerWidth, height: innerHeight, orientation: matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait',
          app, canvas, touchControls: visible('#touch-controls'), joystick: rect('#joystick'),
          jump: rect('#touch-jump'), mine: rect('#touch-break'), place: rect('#touch-place'),
          hotbar: rect('#hotbar'), hud: rect('#game-hud'), graphicsError: visible('.graphics-error'),
          hotbarSlots: document.querySelectorAll('.hotbar-slot').length,
        };
      });
      if (state.graphicsError || !state.canvas || !state.app) throw new Error(name + ': 3D scene failed to initialize at ' + JSON.stringify(viewport));
      if (Math.abs(state.canvas.width - viewport.width) > 2 || Math.abs(state.canvas.height - viewport.height) > 2) throw new Error(name + ': canvas does not fill viewport: ' + JSON.stringify(state));
      if (touchExpected) {
        for (const key of ['joystick', 'jump', 'mine', 'place', 'hotbar']) {
          const r = state[key];
          if (!state.touchControls || !r || r.x < -1 || r.y < -1 || r.right > viewport.width + 1 || r.bottom > viewport.height + 1) {
            throw new Error(name + ': touch control ' + key + ' is missing or clipped: ' + JSON.stringify(state));
          }
        }
        const overlap = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
        if (overlap(state.joystick, state.hotbar) || overlap(state.hotbar, state.jump) || overlap(state.hotbar, state.mine) || overlap(state.hotbar, state.place)) {
          throw new Error(name + ': hotbar overlaps primary touch controls: ' + JSON.stringify(state));
        }
      } else if (state.touchControls) {
        throw new Error(name + ': desktop unexpectedly shows touch controls');
      }
      await page.screenshot({ path: 'artifacts/device-layout/' + name + '-' + state.orientation + '.png', fullPage: true, timeout: 60000 });
      console.log('PASS ' + name + ' ' + state.orientation + ' ' + viewport.width + 'x' + viewport.height);
    }
    if (pageErrors.length) throw new Error(name + ': browser errors: ' + pageErrors.join(' | '));
    await context.close();
  } finally {
    await browser.close();
  }
}

try {
  await verify('android-chromium', chromium, { ...devices['Pixel 7'], isMobile: true, hasTouch: true }, [{ width: 412, height: 915 }, { width: 915, height: 412 }], true);
  await verify('ipad-webkit', webkit, { ...devices['iPad (gen 7)'], isMobile: true, hasTouch: true }, [{ width: 810, height: 1080 }, { width: 1080, height: 810 }], true);
  await verify('windows-chromium', chromium, { viewport: { width: 1280, height: 720 } }, [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 900, height: 600 }], false);
} catch (error) {
  failures.push(error instanceof Error ? error.stack ?? error.message : String(error));
} finally {
  server.kill();
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
