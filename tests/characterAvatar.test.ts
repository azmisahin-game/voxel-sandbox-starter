import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { CharacterAvatar } from '../src/game/CharacterAvatar';

describe('third-person character avatar',()=>{
  let avatar:CharacterAvatar|undefined;

  afterEach(()=>{
    avatar?.dispose();
    avatar=undefined;
  });

  it('adds a stylized animated character to the scene and releases its resources',()=>{
    const scene=new THREE.Scene();
    avatar=new CharacterAvatar(scene,2);
    const group=avatar.group;
    expect(scene.children).toContain(group);

    avatar.setPose({x:3,y:6.15,z:-4},0.6);
    expect(group.position.x).toBe(3);
    expect(group.position.y).toBeCloseTo(4.41);
    expect(group.position.z).toBe(-4);

    avatar.updateAnimation(1200,true,false);
    expect(group.position.y).toBeGreaterThanOrEqual(4);
    avatar.updateAnimation(1400,false,true);
    avatar.setPaletteIndex(5);
    avatar.setHairStyle(1);
    expect(avatar.paletteIndex).toBe(5);
    expect(avatar.hairStyleIndex).toBe(1);
    avatar.setHairStyle(4);
    expect(avatar.hairStyleIndex).toBe(1);

    avatar.dispose();
    avatar=undefined;
    expect(scene.children).not.toContain(group);
  });
});
