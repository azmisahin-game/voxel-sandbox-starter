/** Deterministic world generation helpers shared by the renderer and tests. */
export const WORLD_RADIUS = 19;

export type Biome = 'meadow' | 'sun-dunes' | 'frost-peaks';

export function biomeAt(x: number, z: number): Biome {
  if (x >= 4 && z <= -3) return 'frost-peaks';
  if (x <= -5 && z >= 1) return 'sun-dunes';
  return 'meadow';
}

/** Gentle rolling hills with a taller ridge in the northern frost biome. */
export function terrainHeight(x: number, z: number, seed = 1337): number {
  const phase = (seed % 997) * 0.001;
  const rolling = Math.sin((x + phase) * 0.23) * 0.72
    + Math.cos((z - phase) * 0.19) * 0.64
    + Math.sin((x + z) * 0.11) * 0.38;
  const ridgeDistance = Math.hypot(x - 10, z + 10);
  const ridge = Math.max(0, 1 - ridgeDistance / 13) * 2.7;
  const edgeDistance = Math.hypot(x, z);
  const shoreFade = Math.max(0, (edgeDistance - (WORLD_RADIUS - 5)) / 5) * 2.1;
  const biomeLift = biomeAt(x, z) === 'frost-peaks' ? 0.8 : 0;
  const height = Math.round(2.7 + rolling + ridge + biomeLift - shoreFade);
  return Math.max(1, Math.min(7, height));
}

export function hash2D(x: number, z: number, seed = 1337): number {
  let value = Math.imul(x ^ seed, 0x45d9f3b) ^ Math.imul(z + seed, 0x27d4eb2d);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 0xffffffff;
}
