import { describe, expect, it } from 'vitest';
import { blockKey, isBlockRecordList, isWorldSnapshot } from '../src/game/worldData';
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
      schemaVersion:1,name:'Bad',seed:1,savedAt:new Date().toISOString(),
      blocks:[{x:0,y:0,z:0,type:'lava'}],player:{x:0,y:1,z:0,yaw:0,pitch:0},
    })).toBe(false);
  });

  it('rejects duplicate voxel coordinates instead of accepting ambiguous worlds',()=>{
    expect(isBlockRecordList([
      {x:1,y:2,z:3,type:'stone'},
      {x:1,y:2,z:3,type:'wood'},
    ])).toBe(false);
  });

  it('rejects non-finite and out-of-range block coordinates',()=>{
    expect(isBlockRecordList([{x:Number.NaN,y:0,z:0,type:'stone'}])).toBe(false);
    expect(isBlockRecordList([{x:513,y:0,z:0,type:'stone'}])).toBe(false);
    expect(isBlockRecordList([{x:0,y:257,z:0,type:'stone'}])).toBe(false);
  });

  it('rejects snapshots with invalid timestamps, seeds or camera pitch',()=>{
    const base={
      schemaVersion:1,name:'Good',seed:1,savedAt:new Date().toISOString(),
      blocks:[],player:{x:0,y:2,z:0,yaw:0,pitch:0},
    };
    expect(isWorldSnapshot({...base,savedAt:'not-a-date'})).toBe(false);
    expect(isWorldSnapshot({...base,seed:Number.MAX_SAFE_INTEGER+1})).toBe(false);
    expect(isWorldSnapshot({...base,player:{...base.player,pitch:Math.PI}})).toBe(false);
  });
});