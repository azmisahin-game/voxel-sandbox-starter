import { isBlockType, type BlockType } from './blockTypes';
export interface BlockRecord { x:number; y:number; z:number; type:BlockType }
export interface WorldSnapshot {
  schemaVersion: 1; name: string; seed: number; savedAt: string;
  blocks: BlockRecord[];
  player: { x:number; y:number; z:number; yaw:number; pitch:number };
}
export function blockKey(x:number,y:number,z:number): string { return `${x},${y},${z}`; }
export function isWorldSnapshot(value: unknown): value is WorldSnapshot {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<WorldSnapshot>;
  if (data.schemaVersion !== 1 || typeof data.name !== 'string' || data.name.length > 80) return false;
  if (typeof data.seed !== 'number' || !Number.isInteger(data.seed)) return false;
  if (typeof data.savedAt !== 'string' || data.savedAt.length > 64) return false;
  if (!Array.isArray(data.blocks) || !data.player || typeof data.player !== 'object') return false;
  if (data.blocks.length > 100_000) return false;
  const player = data.player as WorldSnapshot['player'];
  if (![player.x,player.y,player.z,player.yaw,player.pitch].every(Number.isFinite)) return false;
  if (Math.abs(player.x)>512 || Math.abs(player.z)>512 || player.y < -64 || player.y > 256) return false;
  return data.blocks.every((block) => Boolean(block)
    && Number.isInteger(block.x) && Number.isInteger(block.y) && Number.isInteger(block.z)
    && Math.abs(block.x)<=512 && Math.abs(block.z)<=512 && block.y>=-64 && block.y<=256
    && isBlockType(block.type));
}