export const PHYSICS_COLLISION_CHUNK_SIZE = 8;

export function collisionChunkCoordinate(value: number): number {
  return Math.floor(value / PHYSICS_COLLISION_CHUNK_SIZE);
}

export function collisionChunkKey(x: number, z: number): string {
  return collisionChunkCoordinate(x) + ',' + collisionChunkCoordinate(z);
}
