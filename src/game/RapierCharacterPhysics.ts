import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER_BODY_HEIGHT, PLAYER_COLLISION_RADIUS, PLAYER_GROUND_OFFSET } from './playerBounds';
import type { BlockRecord } from './worldData';

type RapierWorld = InstanceType<typeof RAPIER.World>;
type RapierCollider = InstanceType<typeof RAPIER.Collider>;
type RapierController = InstanceType<typeof RAPIER.KinematicCharacterController>;

export interface CharacterPosition { x: number; y: number; z: number }
export interface CharacterMoveResult {
  position: CharacterPosition;
  grounded: boolean;
  ceilingHit: boolean;
}
export interface CollisionChangeSet {
  reset: boolean;
  revision: number;
  columns: Array<{ x: number; z: number }>;
}

const columnKey = (x: number, z: number): string => `${x},${z}`;
let initialization: Promise<void> | null = null;

/** Rapier-backed kinematic capsule; gameplay coordinates remain at the avatar pivot. */
export class RapierCharacterPhysics {
  private readonly collidersByColumn = new Map<string, RapierCollider[]>();

  private constructor(
    private readonly physicsWorld: RapierWorld,
    private readonly characterController: RapierController,
    private readonly characterCollider: RapierCollider,
  ) {}

  static async create(blocks: BlockRecord[]): Promise<RapierCharacterPhysics> {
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

    const physics = new RapierCharacterPhysics(physicsWorld, characterController, characterCollider);
    physics.rebuildAll(blocks);
    return physics;
  }

  /** Compute a safe movement against the current static world and return the corrected position. */
  move(position: CharacterPosition, desired: CharacterPosition): CharacterMoveResult {
    const capsuleCenter = {
      x: position.x,
      y: position.y - PLAYER_GROUND_OFFSET + PLAYER_BODY_HEIGHT / 2,
      z: position.z,
    };
    this.characterCollider.setTranslation(capsuleCenter);
    this.characterController.computeColliderMovement(this.characterCollider, desired);
    const movement = this.characterController.computedMovement();
    const corrected = { x: movement.x, y: movement.y, z: movement.z };
    this.characterCollider.setTranslation({
      x: capsuleCenter.x + corrected.x,
      y: capsuleCenter.y + corrected.y,
      z: capsuleCenter.z + corrected.z,
    });

    return {
      position: {
        x: position.x + corrected.x,
        y: position.y + corrected.y,
        z: position.z + corrected.z,
      },
      grounded: this.characterController.computedGrounded(),
      ceilingHit: desired.y > 0.001 && corrected.y < desired.y - 0.002,
    };
  }

  /** Update only changed voxel columns so a normal block edit does not rebuild the island. */
  syncWorldChanges(
    changes: CollisionChangeSet,
    allBlocks: BlockRecord[],
    getColumnBlocks: (x: number, z: number) => BlockRecord[],
  ): void {
    if (changes.reset) {
      this.rebuildAll(allBlocks);
      return;
    }
    for (const column of changes.columns) {
      this.replaceColumn(column.x, column.z, getColumnBlocks(column.x, column.z));
    }
    if (changes.columns.length > 0) this.physicsWorld.step();
  }

  private rebuildAll(blocks: BlockRecord[]): void {
    for (const colliders of this.collidersByColumn.values()) {
      for (const collider of colliders) this.physicsWorld.removeCollider(collider, true);
    }
    this.collidersByColumn.clear();

    const columns = new Map<string, { x: number; z: number; blocks: BlockRecord[] }>();
    for (const block of blocks) {
      const key = columnKey(block.x, block.z);
      let column = columns.get(key);
      if (!column) {
        column = { x: block.x, z: block.z, blocks: [] };
        columns.set(key, column);
      }
      column.blocks.push(block);
    }
    for (const column of columns.values()) this.replaceColumn(column.x, column.z, column.blocks);
    // Rapier refreshes its broadphase/query structures during step(); KCC queries
    // must see freshly inserted static colliders before the first movement.
    this.physicsWorld.step();
  }

  private replaceColumn(x: number, z: number, blocks: BlockRecord[]): void {
    const key = columnKey(x, z);
    const existing = this.collidersByColumn.get(key);
    if (existing) {
      for (const collider of existing) this.physicsWorld.removeCollider(collider, true);
      this.collidersByColumn.delete(key);
    }
    if (blocks.length === 0) return;

    // Merge vertically adjacent voxels into one collider to avoid seams between layers.
    const levels = [...new Set(blocks.map(block => block.y))].sort((a, b) => a - b);
    const colliders: RapierCollider[] = [];
    let start = levels[0]!;
    let end = start;
    const addSegment = (minY: number, maxY: number): void => {
      const descriptor = RAPIER.ColliderDesc.cuboid(0.5, (maxY - minY + 1) / 2, 0.5)
        .setTranslation(x, (minY + maxY) / 2, z)
        .setFriction(0.85)
        .setRestitution(0);
      colliders.push(this.physicsWorld.createCollider(descriptor));
    };

    for (let index = 1; index < levels.length; index += 1) {
      const level = levels[index]!;
      if (level === end + 1) {
        end = level;
      } else {
        addSegment(start, end);
        start = level;
        end = level;
      }
    }
    addSegment(start, end);
    this.collidersByColumn.set(key, colliders);
  }

  dispose(): void {
    this.physicsWorld.removeCharacterController(this.characterController);
    this.physicsWorld.free();
    this.collidersByColumn.clear();
  }
}
