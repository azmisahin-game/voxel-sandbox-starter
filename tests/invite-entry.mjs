import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const baseURL = 'http://127.0.0.1:4175';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4175', '--strictPort', '--bypass-lock'], { stdio: 'inherit' });
let ready = false;
for (let attempt = 0; attempt < 60; attempt++) {
  try { const response = await fetch(baseURL); if (response.ok) { ready = true; break; } } catch {}
  await new Promise(resolve => setTimeout(resolve, 1000));
}
if (!ready) { server.kill(); throw new Error('Vite server did not become ready'); }

try {
  const browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const invite = new URLSearchParams({
      join: 'little-realms-private-12345678-1234-4234-8234-123456789abc',
      key: 'abcdefab-cdef-4abc-8def-abcdefabcdef',
    });
    await page.goto(baseURL + '/#' + invite.toString(), { waitUntil: 'networkidle' });
    await page.locator('#invite-welcome').waitFor({ state: 'visible' });
    const buildLabel = await page.locator('.version-tag').textContent();
    const expectedBuildId = process.env.GITHUB_SHA?.slice(0, 7) ?? 'local';
    if (!buildLabel?.includes(expectedBuildId)) throw new Error('HUD does not show this build identifier: ' + buildLabel);
    const join = page.locator('#join-invite');
    if (!(await join.isVisible())) throw new Error('Invite join action is not visible');
    if (!(await join.isEnabled())) throw new Error('Invite join action is disabled');
    if (!(await join.getAttribute('class'))?.includes('primary-button')) throw new Error('Invite join action is not the primary button');
    if (!(await join.textContent())?.includes('Arkadaşımın dünyasına katıl')) throw new Error('Invite join action label is unclear');
    if (await page.locator('#start-creative').isVisible()) throw new Error('Invite screen still prioritizes creating a new room');
    if (!(await page.locator('#start-note').textContent())?.includes('Oda sahibi oyundaysa')) throw new Error('Invite screen does not explain room availability');
    console.log('PASS invite link opens a clear join-first screen');

    await page.goto(baseURL, { waitUntil: 'networkidle' });
    if (!(await page.locator('#start-creative').isVisible())) throw new Error('Normal start screen lost the create-room action');
    if (await page.locator('#join-invite').isVisible()) throw new Error('Normal start screen shows a join action without an invite');
    console.log('PASS normal start screen keeps create-room flow');
    if (errors.length) throw new Error('Browser errors: ' + errors.join(' | '));
  } finally { await browser.close(); }
} finally { server.kill(); }
