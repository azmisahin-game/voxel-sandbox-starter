import { describe, expect, it } from 'vitest';
import { ART_PALETTE, MAX_ART_POINTS, isArtStroke, type ArtStroke } from '../src/game/artStudio';

const validStroke:ArtStroke={
  id:'a9db3c20-092d-4b1d-a11c-2e4339fc9c5d',
  color:ART_PALETTE[0],
  width:6,
  points:[{x:0.1,y:0.2},{x:0.8,y:0.9}],
  authorId:'solo-player',
};

describe('shared art stroke validation',()=>{
  it('accepts normalized drawing strokes with a known palette color',()=>{
    expect(isArtStroke(validStroke)).toBe(true);
  });

  it('rejects arbitrary colors and out-of-range coordinates',()=>{
    expect(isArtStroke({...validStroke,color:'#ff00ff'})).toBe(false);
    expect(isArtStroke({...validStroke,points:[{x:1.2,y:0.5}]})).toBe(false);
  });

  it('rejects invalid identifiers, widths and oversized point arrays',()=>{
    expect(isArtStroke({...validStroke,id:'not-a-uuid'})).toBe(false);
    expect(isArtStroke({...validStroke,width:99})).toBe(false);
    expect(isArtStroke({
      ...validStroke,
      points:Array.from({length:MAX_ART_POINTS+1},()=>({x:0.5,y:0.5})),
    })).toBe(false);
  });

  it('rejects arbitrary author labels',()=>{
    expect(isArtStroke({...validStroke,authorId:'someone\nelse'})).toBe(false);
  });
});
