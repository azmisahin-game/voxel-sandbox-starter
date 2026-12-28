import { WORLD_RADIUS } from './terrain';

export const PHYSICS_COLLISION_CHUNK_SIZE = 8;

export function collisionChunkCoordinate(value: number): number {
  return Math.floor((value + WORLD_RADIUS) / PHYSICS_COLLISION_CHUNK_SIZE);
}

export function collisionChunkStart(chunkCoordinate: number): number {
  return chunkCoordinate * PHYSICS_COLLISION_CHUNK_SIZE - WORLD_RADIUS;
}

export function collisionChunkKey(x: number, z: number): string {
  return collisionChunkCoordinate(x) + ',' + collisionChunkCoordinate(z);
}
