import { describe, expect, it } from 'vitest';
import { isBirthdayFestivalDate } from '../src/game/birthdayFestival';

describe('birthday festival calendar gate',()=>{
  it('opens on January 30',()=>{
    expect(isBirthdayFestivalDate(new Date(2027,0,30,12))).toBe(true);
  });

  it('stays hidden on adjacent dates',()=>{
    expect(isBirthdayFestivalDate(new Date(2027,0,29,12))).toBe(false);
    expect(isBirthdayFestivalDate(new Date(2027,0,31,12))).toBe(false);
  });

  it('uses the local calendar day every year',()=>{
    expect(isBirthdayFestivalDate(new Date(2028,0,30,12))).toBe(true);
    expect(isBirthdayFestivalDate(new Date(2028,1,1,12))).toBe(false);
  });
});
