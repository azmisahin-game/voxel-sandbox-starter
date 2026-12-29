import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER_BODY_HEIGHT, PLAYER_COLLISION_RADIUS, PLAYER_GROUND_OFFSET } from './playerBounds';
import { collisionChunkCoordinate, collisionChunkKey } from './collisionChunks';
import type { BlockRecord } from './worldData';

type RapierWorld = InstanceType<typeof RAPIER.World>;
type RapierCollider = InstanceType<typeof RAPIER.Collider>;
type RapierController = InstanceType<typeof RAPIER.KinematicCharacterController>;

export interface CharacterPosition { x: number; y: number; z: number }
export interface CharacterMoveResult {
  position: CharacterPosition;
  grounded: boolean;
  ceilingHit: boolean;
  horizontalBlocked: boolean;
  horizontalBlockNormal: { x: number; z: number } | null;
  horizontalBlockNormals?: Array<{ x: number; z: number }>;
}
export interface CollisionChangeSet {
  reset: boolean;
  revision: number;
  columns: Array<{ x: number; z: number }>;
}

type VerticalSegment = { minY: number; maxY: number; columns: Set<string> };
const columnKey = (x: number, z: number): string => x + ',' + z;
let initialization: Promise<void> | null = null;

/** Rapier-backed kinematic capsule; gameplay coordinates remain at the avatar pivot. */
export class RapierCharacterPhysics {
  private readonly collidersByChunk = new Map<string, RapierCollider[]>();

  private constructor(
    private readonly physicsWorld: RapierWorld,
    private readonly characterController: RapierController,
    private readonly characterCollider: RapierCollider,
    private readonly surfaceHeightAt: (x: number, z: number) => number,
  ) {}

  static async create(blocks: BlockRecord[], surfaceHeightAt: (x: number, z: number) => number = () => Number.NEGATIVE_INFINITY): Promise<RapierCharacterPhysics> {
    initialization ??= RAPIER.init();
    await initialization;

    const physicsWorld = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const characterController = physicsWorld.createCharacterController(0.035);
    characterController.setUp({ x: 0, y: 1, z: 0 });
    characterController.setSlideEnabled(true);
    characterController.setMaxSlopeClimbAngle(48 * Math.PI / 180);
    characterController.setMinSlopeSlideAngle(58 * Math.PI / 180);
    characterController.enableAutostep(1.05, 0.12, false);
    characterController.enableSnapToGround(0.28);

    const capsuleHalfHeight = Math.max(0.05, PLAYER_BODY_HEIGHT / 2 - PLAYER_COLLISION_RADIUS);
    const characterCollider = physicsWorld.createCollider(
      RAPIER.ColliderDesc.capsule(capsuleHalfHeight, PLAYER_COLLISION_RADIUS),
    );
    const physics = new RapierCharacterPhysics(physicsWorld, characterController, characterCollider, surfaceHeightAt);
    physics.rebuildAll(blocks);
    return physics;
  }

  get colliderCount(): number {
    let count = 0;
    for (const colliders of this.collidersByChunk.values()) count += colliders.length;
    return count;
  }

  move(position: CharacterPosition, desired: CharacterPosition, groundedBefore = false): CharacterMoveResult {
    const capsuleCenter = {
      x: position.x,
      y: position.y - PLAYER_GROUND_OFFSET + PLAYER_BODY_HEIGHT / 2,
      z: position.z,
    };
    const moveOnce = (
      origin: CharacterPosition,
      delta: CharacterPosition,
    ): {
      movement: CharacterPosition;
      grounded: boolean;
      ceilingHit: boolean;
      contactNormals: Array<{ x: number; z: number }>;
    } => {
      this.characterCollider.setTranslation(origin);
      this.characterController.computeColliderMovement(this.characterCollider, delta);
      const movement = this.characterController.computedMovement();
      const contactNormals: Array<{ x: number; z: number }> = [];
      const collisionCount = this.characterController.numComputedCollisions();
      for (let index = 0; index < collisionCount; index += 1) {
        // Use each real contact normal: at a corner, both wall constraints must
        // survive instead of being averaged into one unstable diagonal normal.
        const collision = this.characterController.computedCollision(index);
        if (!collision) continue;
        const normal = collision.normal2;
        if (Math.abs(normal.y) > 0.55) continue;
        const length = Math.hypot(normal.x, normal.z);
        if (length < 0.25) continue;
        let x = normal.x / length;
        let z = normal.z / length;
        if (x * delta.x + z * delta.z < 0) {
          x = -x;
          z = -z;
        }
        if (!contactNormals.some(existing => existing.x * x + existing.z * z > 0.94)) {
          contactNormals.push({ x, z });
        }
      }
      return {
        movement: { x: movement.x, y: movement.y, z: movement.z },
        grounded: this.characterController.computedGrounded(),
        ceilingHit: delta.y > 0.001 && movement.y < delta.y - 0.002,
        contactNormals,
      };
    };

    // Sweep horizontal motion and gravity separately. A downward ground-contact
    // query must never be mistaken for a horizontal wall, otherwise the player
    // receives a false contact normal while standing on a perfectly flat floor.
    const horizontalDelta = { x: desired.x, y: 0, z: desired.z };
    let horizontal: ReturnType<typeof moveOnce>;
    let vertical: ReturnType<typeof moveOnce> = {
      movement: { x: 0, y: 0, z: 0 },
      grounded: false,
      ceilingHit: false,
      contactNormals: [],
    };
    if (desired.y > 0.001) {
      // On a jump, rise first so a low obstacle does not block the take-off.
      vertical = moveOnce(capsuleCenter, { x: 0, y: desired.y, z: 0 });
      const raisedCenter = {
        x: capsuleCenter.x + vertical.movement.x,
        y: capsuleCenter.y + vertical.movement.y,
        z: capsuleCenter.z + vertical.movement.z,
      };
      horizontal = moveOnce(raisedCenter, horizontalDelta);
    } else {
      // While grounded/falling, resolve walls first, then settle vertically.
      horizontal = moveOnce(capsuleCenter, horizontalDelta);
    }

    const wantedHorizontal = Math.hypot(horizontalDelta.x, horizontalDelta.z);
    const rejectedX = horizontalDelta.x - horizontal.movement.x;
    const rejectedZ = horizontalDelta.z - horizontal.movement.z;
    const rejectedHorizontal = Math.hypot(rejectedX, rejectedZ);
    const movedHorizontal = Math.hypot(horizontal.movement.x, horizontal.movement.z);
    // A diagonal impact can still move tangentially along a wall. Treat that
    // partial rejection as contact too, otherwise the controller re-pushes into
    // the same surface every frame instead of retaining its contact plane.
    const horizontalBlocked = wantedHorizontal > 0.001
      && rejectedHorizontal > 0.003
      && movedHorizontal < wantedHorizontal * 0.92;
    const fallbackNormal = horizontalBlocked && rejectedHorizontal > 0
      ? { x: rejectedX / rejectedHorizontal, z: rejectedZ / rejectedHorizontal }
      : null;
    const horizontalBlockNormals = horizontalBlocked
      ? (horizontal.contactNormals.length > 0
        ? horizontal.contactNormals
        : fallbackNormal ? [fallbackNormal] : [])
      : [];
    const horizontalBlockNormal = horizontalBlockNormals[0] ?? null;
    const blockedByObstacle = wantedHorizontal > 0.04 && movedHorizontal < wantedHorizontal - 0.025;

    // Native autostep is kept enabled; a grounded-only fallback helps clear
    // single-block ledges without allowing airborne wall climbing.
    if (groundedBefore && desired.y <= 0.02 && blockedByObstacle) {
      const maxStepHeight = 1.05;
      const raised = moveOnce(capsuleCenter, { x: 0, y: maxStepHeight, z: 0 });
      if (!raised.ceilingHit && raised.movement.y >= maxStepHeight - 0.04) {
        const raisedCenter = {
          x: capsuleCenter.x + raised.movement.x,
          y: capsuleCenter.y + raised.movement.y,
          z: capsuleCenter.z + raised.movement.z,
        };
        const crossed = moveOnce(raisedCenter, horizontalDelta);
        const crossedCenter = {
          x: raisedCenter.x + crossed.movement.x,
          y: raisedCenter.y + crossed.movement.y,
          z: raisedCenter.z + crossed.movement.z,
        };
        const crossedHorizontal = Math.hypot(crossed.movement.x, crossed.movement.z);
        const enoughHorizontalClearance = crossedHorizontal >= wantedHorizontal * 0.82;
        if (enoughHorizontalClearance) {
          const landed = moveOnce(crossedCenter, { x: 0, y: -(maxStepHeight + 0.22), z: 0 });
          if (landed.grounded) {
            const finalPosition = {
              x: position.x + raised.movement.x + crossed.movement.x + landed.movement.x,
              y: position.y + raised.movement.y + crossed.movement.y + landed.movement.y,
              z: position.z + raised.movement.z + crossed.movement.z + landed.movement.z,
            };
            const stepUp = finalPosition.y - position.y;
            if (stepUp > 0.45 && stepUp <= maxStepHeight) {
              this.characterCollider.setTranslation({
                x: capsuleCenter.x + finalPosition.x - position.x,
                y: capsuleCenter.y + finalPosition.y - position.y,
                z: capsuleCenter.z + finalPosition.z - position.z,
              });
              return {
                position: finalPosition,
                grounded: true,
                ceilingHit: false,
                horizontalBlocked: false,
                horizontalBlockNormal: null,
                horizontalBlockNormals: [],
              };
            }
          }
        }
      }
    }

    if (desired.y <= 0.001) {
      const horizontalCenter = {
        x: capsuleCenter.x + horizontal.movement.x,
        y: capsuleCenter.y + horizontal.movement.y,
        z: capsuleCenter.z + horizontal.movement.z,
      };
      vertical = moveOnce(horizontalCenter, { x: 0, y: desired.y, z: 0 });
      // Rapier can return a tiny positive separation correction while grounded.
      // Reapplying that epsilon every frame slowly lifts the camera, so absorb it.
      if (groundedBefore && vertical.grounded && Math.abs(vertical.movement.y) < 0.002) {
        vertical.movement.y = 0;
      }
    }

    const finalCenter = {
      x: capsuleCenter.x + horizontal.movement.x + vertical.movement.x,
      y: capsuleCenter.y + horizontal.movement.y + vertical.movement.y,
      z: capsuleCenter.z + horizontal.movement.z + vertical.movement.z,
    };
    this.characterCollider.setTranslation(finalCenter);
    return {
      position: {
        x: position.x + horizontal.movement.x + vertical.movement.x,
        y: position.y + horizontal.movement.y + vertical.movement.y,
        z: position.z + horizontal.movement.z + vertical.movement.z,
      },
      grounded: vertical.grounded || horizontal.grounded,
      ceilingHit: vertical.ceilingHit || horizontal.ceilingHit,
      horizontalBlocked,
      horizontalBlockNormal,
      horizontalBlockNormals,
    };
  }

  /** Rebuild only touched 8x8 regions after block edits; a loaded world resets all regions. */
  syncWorldChanges(
    changes: CollisionChangeSet,
    allBlocks: BlockRecord[],
    getChunkBlocks: (chunkX: number, chunkZ: number) => BlockRecord[],
  ): void {
    if (changes.reset) {
      this.rebuildAll(allBlocks);
      return;
    }
    const dirtyChunks = new Set<string>();
    for (const column of changes.columns) dirtyChunks.add(collisionChunkKey(column.x, column.z));
    for (const key of dirtyChunks) {
      const coordinates = key.split(',').map(Number);
      const chunkX = coordinates[0]!;
      const chunkZ = coordinates[1]!;
      this.replaceChunk(chunkX, chunkZ, getChunkBlocks(chunkX, chunkZ));
    }
    if (dirtyChunks.size > 0) this.physicsWorld.step();
  }

  private rebuildAll(blocks: BlockRecord[]): void {
    for (const colliders of this.collidersByChunk.values()) {
      for (const collider of colliders) this.physicsWorld.removeCollider(collider, true);
    }
    this.collidersByChunk.clear();

    const chunks = new Map<string, { chunkX: number; chunkZ: number; blocks: BlockRecord[] }>();
    for (const block of blocks) {
      const chunkX = collisionChunkCoordinate(block.x);
      const chunkZ = collisionChunkCoordinate(block.z);
      const key = chunkX + ',' + chunkZ;
      let chunk = chunks.get(key);
      if (!chunk) {
        chunk = { chunkX, chunkZ, blocks: [] };
        chunks.set(key, chunk);
      }
      chunk.blocks.push(block);
    }
    for (const chunk of chunks.values()) this.replaceChunk(chunk.chunkX, chunk.chunkZ, chunk.blocks);
    // Refresh Rapier's broadphase/query data before the first character-controller query.
    this.physicsWorld.step();
  }

  private replaceChunk(chunkX: number, chunkZ: number, blocks: BlockRecord[]): void {
    const key = chunkX + ',' + chunkZ;
    const existing = this.collidersByChunk.get(key);
    if (existing) {
      for (const collider of existing) this.physicsWorld.removeCollider(collider, true);
      this.collidersByChunk.delete(key);
    }
    if (blocks.length === 0) return;

    // Collect contiguous vertical runs per column. Adjacent columns with the same run
    // are greedily merged into one rectangular cuboid collider.
    const levelsByColumn = new Map<string, number[]>();
    for (const block of blocks) {
      // Tree canopies are visual cover, not solid walls. Keep the trunk collidable.
      if (block.type === 'leaves') continue;
      const column = columnKey(block.x, block.z);
      let levels = levelsByColumn.get(column);
      if (!levels) {
        levels = [];
        levelsByColumn.set(column, levels);
      }
      levels.push(block.y);
    }

    const segments = new Map<string, VerticalSegment>();
    for (const [column, rawLevels] of levelsByColumn) {
      const levels = Array.from(new Set(rawLevels)).sort((a, b) => a - b);
      const columnCoordinates = column.split(',').map(Number);
      const surfaceY = this.surfaceHeightAt(columnCoordinates[0]!, columnCoordinates[1]!);
      if (levels.length === 0) continue;
      let startY = levels[0]!;
      let endY = startY;
      const addSegment = (): void => {
        const segmentKey = startY + ':' + endY;
        let segment = segments.get(segmentKey);
        if (!segment) {
          segment = { minY: startY, maxY: endY, columns: new Set<string>() };
          segments.set(segmentKey, segment);
        }
        segment.columns.add(column);
      };
      for (let index = 1; index < levels.length; index += 1) {
        const level = levels[index]!;
        const startsPlacedStructure = endY === surfaceY && level === surfaceY + 1;
        if (level === endY + 1 && !startsPlacedStructure) {
          endY = level;
        } else {
          addSegment();
          startY = level;
          endY = level;
        }
      }
      addSegment();
    }

    const colliders: RapierCollider[] = [];
    for (const segment of segments.values()) {
      const remaining = new Set(segment.columns);
      while (remaining.size > 0) {
        let firstX = Infinity;
        let firstZ = Infinity;
        for (const cell of remaining) {
          const coordinates = cell.split(',').map(Number);
          const x = coordinates[0]!;
          const z = coordinates[1]!;
          if (z < firstZ || (z === firstZ && x < firstX)) {
            firstX = x;
            firstZ = z;
          }
        }

        let width = 1;
        while (remaining.has(columnKey(firstX + width, firstZ))) width += 1;
        let depth = 1;
        while (true) {
          const nextZ = firstZ + depth;
          let completeRow = true;
          for (let offsetX = 0; offsetX < width; offsetX += 1) {
            if (!remaining.has(columnKey(firstX + offsetX, nextZ))) {
              completeRow = false;
              break;
            }
          }
          if (!completeRow) break;
          depth += 1;
        }

        for (let offsetX = 0; offsetX < width; offsetX += 1) {
          for (let offsetZ = 0; offsetZ < depth; offsetZ += 1) {
            remaining.delete(columnKey(firstX + offsetX, firstZ + offsetZ));
          }
        }

        const descriptor = RAPIER.ColliderDesc.cuboid(
          width / 2,
          (segment.maxY - segment.minY + 1) / 2,
          depth / 2,
        )
          .setTranslation(
            firstX + (width - 1) / 2,
            (segment.minY + segment.maxY) / 2,
            firstZ + (depth - 1) / 2,
          )
          .setFriction(0.85)
          .setRestitution(0);
        colliders.push(this.physicsWorld.createCollider(descriptor));
      }
    }

    if (colliders.length > 0) this.collidersByChunk.set(key, colliders);
  }

  dispose(): void {
    this.physicsWorld.removeCharacterController(this.characterController);
    this.physicsWorld.free();
    this.collidersByChunk.clear();
  }
}
