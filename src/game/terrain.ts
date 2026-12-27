/** Small deterministic height field for the first playable island. */
export function terrainHeight(x: number, z: number, seed = 1337): number {
  const phase = (seed % 997) * 0.001;
  const rolling = Math.sin((x + phase) * 0.23) * 0.45
    + Math.cos((z - phase) * 0.19) * 0.38
    + Math.sin((x + z) * 0.11) * 0.22;
  return Math.max(0, Math.min(2, Math.round(rolling + 0.7)));
}
export function hash2D(x: number, z: number, seed = 1337): number {
  let value = Math.imul(x ^ seed, 0x45d9f3b) ^ Math.imul(z + seed, 0x27d4eb2d);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 0xffffffff;
}