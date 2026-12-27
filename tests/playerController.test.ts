import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../src/game/PlayerController';

function makeBrowserEvents() {
  const browserWindow = new EventTarget();
  const browserDocument = new EventTarget() as EventTarget & { pointerLockElement: Element | null; hidden: boolean };
  browserDocument.pointerLockElement = null;
  browserDocument.hidden = false;
  vi.stubGlobal('window', browserWindow);
  vi.stubGlobal('document', browserDocument);
  return { browserWindow, browserDocument };
}

function pointerEvent(type: string, values: Record<string, unknown>): Event {
  return Object.assign(new Event(type), values);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mobile player controls', () => {
  it('continues touch camera dragging through window pointer events', () => {
    const { browserWindow } = makeBrowserEvents();
    const canvas = new EventTarget() as EventTarget & {
      setPointerCapture: (pointerId: number) => void;
    };
    canvas.setPointerCapture = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    new PlayerController(camera, canvas as unknown as HTMLCanvasElement, () => 0);

    canvas.dispatchEvent(pointerEvent('pointerdown', {
      pointerId: 7, pointerType: 'touch', clientX: 100, clientY: 100,
      preventDefault: vi.fn(),
    }));
    const before = camera.position.clone();
    browserWindow.dispatchEvent(pointerEvent('pointermove', {
      pointerId: 7, pointerType: 'touch', clientX: 145, clientY: 112,
    }));

    expect(camera.position.distanceTo(before)).toBeGreaterThan(0.05);
    expect(canvas.setPointerCapture).toHaveBeenCalledWith(7);
  });

  it('stops camera movement after the touch pointer is released', () => {
    const { browserWindow } = makeBrowserEvents();
    const canvas = new EventTarget() as EventTarget & {
      setPointerCapture: (pointerId: number) => void;
    };
    canvas.setPointerCapture = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    new PlayerController(camera, canvas as HTMLCanvasElement, () => 0);

    canvas.dispatchEvent(pointerEvent('pointerdown', {
      pointerId: 3, pointerType: 'touch', clientX: 50, clientY: 50,
      preventDefault: vi.fn(),
    }));
    browserWindow.dispatchEvent(pointerEvent('pointerup', { pointerId: 3 }));
    const released = camera.position.clone();
    browserWindow.dispatchEvent(pointerEvent('pointermove', {
      pointerId: 3, pointerType: 'touch', clientX: 120, clientY: 50,
    }));

    expect(camera.position.distanceTo(released)).toBe(0);
  });

  it('moves the player with the virtual joystick and resets cleanly', () => {
    makeBrowserEvents();
    const canvas = new EventTarget() as HTMLCanvasElement;
    const player = new PlayerController(new THREE.PerspectiveCamera(), canvas, () => 0);
    const start = player.snapshot();

    player.setJoystick(0, 1);
    player.update(0.05);
    expect(Math.hypot(player.snapshot().x - start.x, player.snapshot().z - start.z)).toBeGreaterThan(0);

    player.setJoystick(0, 0);
    const stopped = player.snapshot();
    player.update(0.05);
    expect(Math.hypot(player.snapshot().x - stopped.x, player.snapshot().z - stopped.z)).toBe(0);
  });
});
