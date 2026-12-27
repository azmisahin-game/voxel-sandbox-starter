import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { GuideSpirit } from '../src/game/guideSpirit';

describe('Pırıltı world guide',()=>{
  let guide:GuideSpirit|undefined;

  afterEach(()=>{
    guide?.dispose();
    guide=undefined;
  });

  it('can be approached and spoken to',()=>{
    guide=new GuideSpirit(new THREE.Scene(),()=>3);
    expect(guide.isNearby({x:2,y:4,z:2})).toBe(true);
    expect(guide.isNearby({x:15,y:4,z:15})).toBe(false);
  });

  it('gives the exploration and glide hints in sequence',()=>{
    guide=new GuideSpirit(new THREE.Scene(),()=>3);
    expect(guide.nextDialogueLine()).toContain('Pırıltı');
    const explorationHint=guide.nextDialogueLine();
    expect(explorationHint).toContain('Yıldız Parçası');
    expect(explorationHint).toContain('üç bölge');
    expect(guide.nextDialogueLine()).toContain('süzülerek');
  });
});
