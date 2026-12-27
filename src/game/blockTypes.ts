export const BLOCK_TYPES = [
  { id: 'grass', name: 'Çimen', color: 0x78b85b, cssColor: '#78b85b' },
  { id: 'dirt', name: 'Toprak', color: 0x9a704c, cssColor: '#9a704c' },
  { id: 'stone', name: 'Taş', color: 0x89949b, cssColor: '#89949b' },
  { id: 'wood', name: 'Odun', color: 0x95633e, cssColor: '#95633e' },
  { id: 'leaves', name: 'Yaprak', color: 0x4f995d, cssColor: '#4f995d' },
  { id: 'sand', name: 'Altın Kum', color: 0xe7c47c, cssColor: '#e7c47c' },
  { id: 'snow', name: 'Kar', color: 0xeaf4ff, cssColor: '#eaf4ff' },
  { id: 'crystal', name: 'Yıldız Kristali', color: 0x91e4ef, cssColor: '#91e4ef' },
  { id: 'brick', name: 'Kiremit', color: 0xb96c58, cssColor: '#b96c58' },
  { id: 'marble', name: 'Mermer', color: 0xd9d6cf, cssColor: '#d9d6cf' },
  { id: 'glass', name: 'Cam', color: 0x91d9ee, cssColor: '#91d9ee' },
  { id: 'glowstone', name: 'Işık Taşı', color: 0xf2c76e, cssColor: '#f2c76e' },
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number]['id'];
export const DEFAULT_BLOCK: BlockType = 'grass';
export function isBlockType(value: unknown): value is BlockType {
  return typeof value === 'string' && BLOCK_TYPES.some((block) => block.id === value);
}
