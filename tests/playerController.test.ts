import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../src/game/PlayerController';

function installBrowserMocks() {
  const browserWindow = new EventTarget();
  const browserDocument = new EventTarget() as EventTarget & { pointerLockElement: Element | null; hidden: boolean };
  browserDocument.pointerLockElement = null;
  browserDocument.hidden = false;
  vi.stubGlobal('window', browserWindow);
  vi.stubGlobal('document', browserDocument);
  return { browserWindow, browserDocument };
}

function pointer(type: string, values: Record<string, unknown>): Event {
  return Object.assign(new Event(type), values);
}

afterEach(() => vi.unstubAllGlobals());

describe('touch input regression coverage', () => {
  it('orbits the camera from window-level pointer events if capture is unavailable', () => {
    const { browserWindow } = installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement & { setPointerCapture: (id: number) => void };
    canvas.setPointerCapture = vi.fn(() => { throw new Error('capture unavailable'); });
    const camera = new THREE.PerspectiveCamera();
    new PlayerController(camera, canvas, () => 0);
    const initial = camera.position.clone();

    canvas.dispatchEvent(pointer('pointerdown', {
      pointerId: 11, pointerType: 'touch', clientX: 100, clientY: 100, preventDefault: vi.fn(),
    }));
    browserWindow.dispatchEvent(pointer('pointermove', {
      pointerId: 11, pointerType: 'touch', clientX: 145, clientY: 112,
    }));

    expect(camera.position.distanceTo(initial)).toBeGreaterThan(0.05);
  });

  it('stops camera orbit after pointer release', () => {
    const { browserWindow } = installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement & { setPointerCapture: (id: number) => void };
    canvas.setPointerCapture = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    new PlayerController(camera, canvas, () => 0);

    canvas.dispatchEvent(pointer('pointerdown', {
      pointerId: 4, pointerType: 'touch', clientX: 50, clientY: 50, preventDefault: vi.fn(),
    }));
    browserWindow.dispatchEvent(pointer('pointerup', { pointerId: 4 }));
    const released = camera.position.clone();
    browserWindow.dispatchEvent(pointer('pointermove', {
      pointerId: 4, pointerType: 'touch', clientX: 120, clientY: 50,
    }));

    expect(camera.position.distanceTo(released)).toBe(0);
  });

  it('can jump over a one-block obstacle instead of colliding at ground height', () => {
    installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(camera, canvas, () => 0, (_x, _z, feetY) => feetY < 1.5);
    player.setJoystick(0, 1);
    player.requestJump();

    for (let frame = 0; frame < 30; frame += 1) player.update(0.02);

    expect(player.snapshot().y).toBeGreaterThan(2.8);
    expect(player.snapshot().x).toBeLessThan(-0.2);
  });

  it('clears movement and camera input when the page becomes hidden', () => {
    const { browserWindow, browserDocument } = installBrowserMocks();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement & { setPointerCapture: (id: number) => void };
    canvas.setPointerCapture = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(camera, canvas, () => 0);
    const start = player.snapshot();
    player.setJoystick(0, 1);
    player.update(0.05);
    expect(Math.hypot(player.snapshot().x - start.x, player.snapshot().z - start.z)).toBeGreaterThan(0);
    player.setJoystick(0, 0);

    browserDocument.hidden = true;
    browserDocument.dispatchEvent(new Event('visibilitychange'));
    const stable = camera.position.clone();
    browserWindow.dispatchEvent(pointer('pointermove', {
      pointerId: 9, pointerType: 'touch', clientX: 200, clientY: 200,
    }));
    expect(camera.position.distanceTo(stable)).toBe(0);
  });
});
