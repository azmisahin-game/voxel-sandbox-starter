import { isBlockType, type BlockType } from './blockTypes';
export interface BlockRecord { x:number; y:number; z:number; type:BlockType }
export interface WorldSnapshot {
  schemaVersion: 1; name: string; seed: number; savedAt: string;
  blocks: BlockRecord[];
  player: { x:number; y:number; z:number; yaw:number; pitch:number };
}
export const MAX_WORLD_BLOCKS = 100_000;
export function blockKey(x:number,y:number,z:number): string { return `${x},${y},${z}`; }

export function isBlockRecord(value: unknown): value is BlockRecord {
  if (!value || typeof value !== 'object') return false;
  const block = value as Partial<BlockRecord>;
  return Number.isSafeInteger(block.x) && Number.isSafeInteger(block.y) && Number.isSafeInteger(block.z)
    && Math.abs(block.x ?? 999) <= 512 && Math.abs(block.z ?? 999) <= 512
    && (block.y ?? -999) >= -64 && (block.y ?? 999) <= 256
    && isBlockType(block.type);
}

/** A canonical world cannot contain two records for the same voxel coordinate. */
export function isBlockRecordList(value: unknown): value is BlockRecord[] {
  if (!Array.isArray(value) || value.length > MAX_WORLD_BLOCKS) return false;
  const seen = new Set<string>();
  for (const block of value) {
    if (!isBlockRecord(block)) return false;
    const key = blockKey(block.x, block.y, block.z);
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

export function isWorldSnapshot(value: unknown): value is WorldSnapshot {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<WorldSnapshot>;
  if (data.schemaVersion !== 1 || typeof data.name !== 'string'
    || data.name.trim().length === 0 || data.name.length > 80) return false;
  if (!Number.isSafeInteger(data.seed)) return false;
  if (typeof data.savedAt !== 'string' || data.savedAt.length > 64 || !Number.isFinite(Date.parse(data.savedAt))) return false;
  if (!data.player || typeof data.player !== 'object') return false;
  const player = data.player as WorldSnapshot['player'];
  if (![player.x,player.y,player.z,player.yaw,player.pitch].every(Number.isFinite)) return false;
  if (Math.abs(player.x)>512 || Math.abs(player.z)>512 || player.y < -64 || player.y > 256
    || Math.abs(player.yaw)>1_000_000 || player.pitch < -Math.PI/2 || player.pitch > Math.PI/2) return false;
  return isBlockRecordList(data.blocks);
}
