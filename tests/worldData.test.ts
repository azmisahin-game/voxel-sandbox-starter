import { describe, expect, it } from 'vitest';
import { blockKey, isWorldSnapshot } from '../src/game/worldData';
describe('world save data validation',()=>{
  it('builds stable coordinate keys',()=>{expect(blockKey(-2,4,7)).toBe('-2,4,7');});
  it('accepts a valid snapshot',()=>{
    expect(isWorldSnapshot({
      schemaVersion:1,name:'Test world',seed:1337,savedAt:new Date().toISOString(),
      blocks:[{x:0,y:1,z:2,type:'grass'}],player:{x:0,y:2,z:0,yaw:0,pitch:0},
    })).toBe(true);
  });
  it('rejects unknown block types and malformed positions',()=>{
    expect(isWorldSnapshot({
      schemaVersion:1,name:'Bad',seed:1,savedAt:'',
      blocks:[{x:0,y:0,z:0,type:'lava'}],player:{x:0,y:1,z:0,yaw:0,pitch:0},
    })).toBe(false);
  });
});