import * as THREE from "three";
import { PLAYER_AVATAR_ROOT_OFFSET } from "./playerBounds";

const PALETTES = [
  { coat: 0x56a8c0, trim: 0xf2d7a0, cape: 0x327b94, hair: 0x28384d },
  { coat: 0xd47c78, trim: 0xffd7b6, cape: 0x9d5368, hair: 0x51404a },
  { coat: 0x71aa91, trim: 0xe8d9a5, cape: 0x3f806b, hair: 0x344b43 },
  { coat: 0x9b86c6, trim: 0xe8d4f1, cape: 0x625087, hair: 0x403a5d },
  { coat: 0xd3a85e, trim: 0xffebbd, cape: 0x98713b, hair: 0x50352d },
  { coat: 0x5f82b9, trim: 0xd4e4fa, cape: 0x405c91, hair: 0x302d42 },
  { coat: 0xb987a9, trim: 0xf5dce8, cape: 0x8e5b7b, hair: 0x493448 },
  { coat: 0x8d9a9d, trim: 0xe5e7df, cape: 0x56676f, hair: 0x29343a },
] as const;

export type CharacterAppearance = { palette: number; hair: number };

type Limb = {
  pivot: THREE.Group;
};

export class CharacterAvatar {
  readonly group = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly coatMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  private readonly trimMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 });
  private readonly capeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide,
  });
  private readonly hairMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 });
  private readonly skinMaterial = new THREE.MeshStandardMaterial({ color: 0xf0c9ad, roughness: 0.96 });
  private readonly bootMaterial = new THREE.MeshStandardMaterial({ color: 0x394656, roughness: 0.9 });
  private readonly eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x293443 });
  private readonly wingMaterial = new THREE.MeshStandardMaterial({
    color: 0xb7e8ed,
    emissive: 0x397c91,
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    roughness: 0.42,
  });
  private readonly leftLeg: Limb;
  private readonly rightLeg: Limb;
  private readonly leftArm: Limb;
  private readonly rightArm: Limb;
  private readonly hairStyleGroups: THREE.Group[] = [];
  private readonly cape: THREE.Mesh;
  private readonly glider: THREE.Group;
  private readonly leftWing: THREE.Mesh;
  private readonly rightWing: THREE.Mesh;
  private baseY = 0;
  private currentPaletteIndex = 0;
  private currentHairStyle = 0;

  get paletteIndex(): number {
    return this.currentPaletteIndex;
  }

  get hairStyleIndex(): number {
    return this.currentHairStyle;
  }

  constructor(scene: THREE.Scene, paletteIndex = 0) {
    this.materials.push(
      this.coatMaterial, this.trimMaterial, this.capeMaterial, this.hairMaterial,
      this.skinMaterial, this.bootMaterial, this.eyeMaterial,
      this.wingMaterial,
    );

    const torso = this.mesh(new THREE.CapsuleGeometry(0.255, 0.58, 4, 10), this.coatMaterial);
    torso.position.set(0, 1.23, 0);
    this.group.add(torso);

    const tunicHem = this.mesh(new THREE.CylinderGeometry(0.27, 0.37, 0.48, 10), this.coatMaterial);
    tunicHem.position.y = 0.91;
    this.group.add(tunicHem);

    const belt = this.mesh(new THREE.TorusGeometry(0.27, 0.045, 6, 16), this.trimMaterial);
    belt.position.y = 0.91;
    belt.rotation.x = Math.PI / 2;
    this.group.add(belt);

    const head = this.mesh(new THREE.SphereGeometry(0.235, 16, 12), this.skinMaterial);
    head.position.set(0, 1.86, 0.015);
    this.group.add(head);

    for (let style = 0; style < 3; style += 1) this.createHairStyle(style);

    for (const side of [-1, 1]) {
      const eye = this.mesh(new THREE.SphereGeometry(0.025, 8, 6), this.eyeMaterial);
      eye.position.set(side * 0.085, 1.855, 0.222);
      this.group.add(eye);
    }

    this.leftLeg = this.createLimb(-0.13, 0.68, this.bootMaterial, 0.105, 0.52);
    this.rightLeg = this.createLimb(0.13, 0.68, this.bootMaterial, 0.105, 0.52);
    this.leftArm = this.createLimb(-0.31, 1.45, this.coatMaterial, 0.085, 0.48);
    this.rightArm = this.createLimb(0.31, 1.45, this.coatMaterial, 0.085, 0.48);

    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.22, 0.23);
    capeShape.quadraticCurveTo(0, 0.13, 0.22, 0.23);
    capeShape.lineTo(0.34, -0.58);
    capeShape.quadraticCurveTo(0, -0.48, -0.34, -0.58);
    capeShape.closePath();
    this.cape = this.mesh(new THREE.ShapeGeometry(capeShape), this.capeMaterial);
    this.cape.position.set(0, 1.49, -0.19);
    this.group.add(this.cape);

    this.glider = new THREE.Group();
    this.glider.position.set(0, 1.55, -0.22);
    this.glider.visible = false;
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(-0.2, 0.48, -0.72, 0.58);
    wingShape.quadraticCurveTo(-0.77, 0.24, -0.42, -0.08);
    wingShape.closePath();
    const wingGeometry = this.geometry(new THREE.ShapeGeometry(wingShape));
    this.leftWing = new THREE.Mesh(wingGeometry, this.wingMaterial);
    this.rightWing = new THREE.Mesh(wingGeometry, this.wingMaterial);
    this.leftWing.position.x = -0.06;
    this.rightWing.position.x = 0.06;
    this.rightWing.scale.x = -1;
    this.glider.add(this.leftWing, this.rightWing);
    this.group.add(this.glider);

    this.setPaletteIndex(paletteIndex);
    this.setHairStyle(0);
    scene.add(this.group);
  }

  private createHairStyle(style: number): void {
    const group = new THREE.Group();
    const cap = this.mesh(new THREE.SphereGeometry(0.25, 14, 10), this.hairMaterial);
    cap.scale.set(1.05, style === 2 ? 0.58 : 0.72, 1.08);
    cap.position.set(0, 1.98, -0.025);
    group.add(cap);

    const fringe = this.mesh(new THREE.SphereGeometry(0.16, 12, 8), this.hairMaterial);
    fringe.scale.set(style === 2 ? 1.25 : 1.15, 0.45, 0.48);
    fringe.position.set(style === 2 ? -0.045 : 0, 1.92, 0.18);
    group.add(fringe);

    if (style === 0) {
      const ponytail = this.mesh(new THREE.CapsuleGeometry(0.085, 0.25, 3, 7), this.hairMaterial);
      ponytail.position.set(0, 1.73, -0.22);
      ponytail.rotation.x = -0.25;
      group.add(ponytail);
    } else if (style === 1) {
      for (const side of [-1, 1]) {
        const lock = this.mesh(new THREE.CapsuleGeometry(0.075, 0.34, 3, 7), this.hairMaterial);
        lock.position.set(side * 0.2, 1.67, -0.015);
        lock.rotation.z = side * -0.08;
        group.add(lock);
      }
    } else {
      const sweptLock = this.mesh(new THREE.SphereGeometry(0.105, 10, 8), this.hairMaterial);
      sweptLock.scale.set(0.85, 0.55, 1.5);
      sweptLock.position.set(-0.14, 1.91, 0.13);
      group.add(sweptLock);
    }

    this.hairStyleGroups.push(group);
    this.group.add(group);
  }

  private geometry<T extends THREE.BufferGeometry>(value: T): T {
    this.geometries.push(value);
    return value;
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    return new THREE.Mesh(this.geometry(geometry), material);
  }

  private createLimb(
    x: number,
    y: number,
    material: THREE.Material,
    radius: number,
    length: number,
  ): Limb {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const limb = this.mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), material);
    limb.position.y = -length * 0.43;
    pivot.add(limb);

    if (material === this.bootMaterial) {
      const boot = this.mesh(new THREE.SphereGeometry(radius * 1.12, 8, 6), this.bootMaterial);
      boot.scale.set(1, 0.66, 1.38);
      boot.position.set(0, -length * 0.83, 0.06);
      pivot.add(boot);
    }

    this.group.add(pivot);
    return { pivot };
  }

  setPaletteIndex(index: number): void {
    const selected = ((Math.trunc(index) % PALETTES.length) + PALETTES.length) % PALETTES.length;
    this.currentPaletteIndex = selected;
    const palette = PALETTES[selected]!;
    this.coatMaterial.color.setHex(palette.coat);
    this.trimMaterial.color.setHex(palette.trim);
    this.capeMaterial.color.setHex(palette.cape);
    this.hairMaterial.color.setHex(palette.hair);
    this.wingMaterial.color.setHex(palette.trim);
    this.wingMaterial.emissive.setHex(palette.cape);
  }

  setHairStyle(index: number): void {
    const selected = ((Math.trunc(index) % this.hairStyleGroups.length) + this.hairStyleGroups.length)
      % this.hairStyleGroups.length;
    this.currentHairStyle = selected;
    this.hairStyleGroups.forEach((group, style) => {
      group.visible = style === selected;
    });
  }

  setPose(position: { x: number; y: number; z: number }, yaw: number): void {
    this.baseY = position.y - PLAYER_AVATAR_ROOT_OFFSET;
    this.group.position.set(position.x, this.baseY, position.z);
    this.group.rotation.y = yaw + Math.PI;
  }

  updateAnimation(timeMs: number, moving: boolean, gliding: boolean): void {
    const phase = timeMs * 0.008;
    const stride = moving && !gliding ? Math.sin(phase) * 0.62 : Math.sin(phase * 0.35) * 0.025;
    this.leftLeg.pivot.rotation.x = stride;
    this.rightLeg.pivot.rotation.x = -stride;
    this.leftArm.pivot.rotation.x = moving && !gliding ? -stride * 0.62 : 0;
    this.rightArm.pivot.rotation.x = moving && !gliding ? stride * 0.62 : 0;
    this.leftArm.pivot.rotation.z = gliding ? -0.46 : -0.06;
    this.rightArm.pivot.rotation.z = gliding ? 0.46 : 0.06;
    this.group.position.y = this.baseY + (moving && !gliding ? Math.abs(Math.sin(phase * 2)) * 0.035 : 0);
    this.cape.rotation.x = gliding ? -0.32 + Math.sin(phase * 0.7) * 0.035 : 0.025;
    this.glider.visible = gliding;
    this.glider.rotation.z = gliding ? Math.sin(timeMs * 0.002) * 0.035 : 0;
    this.leftWing.rotation.z = gliding ? 0.035 + Math.sin(timeMs * 0.003) * 0.025 : 0;
    this.rightWing.rotation.z = -this.leftWing.rotation.z;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
