// The robe ladder (update 030): each grade is better, needs a deeper base, is sold where its tier lives,
// and makes you look finer to the people who see you.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { GEAR, SHOP, giveGear, equip, gearStats, works, whyNot } from '../src/data/gear';
import { looksOf, positionOf } from '../src/engine/standing';
import type { GameState } from '../src/engine/state';

const LADDER = ['quilted', 'sectRobe', 'spiritRobe', 'cloudRobe', 'starRobe', 'frostSilk', 'courtRobe'];
function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 30 * 12; s.char.stones = 9999;
  return s;
}
const deep = (s: GameState, realm: string, stage: number) => { s.char.realm = realm; s.char.stage = stage; };

describe('the robe ladder', () => {
  it('each grade guards better and looks finer than the one below', () => {
    for (let i = 1; i < LADDER.length; i++) {
      const lo = GEAR[LADDER[i - 1]], hi = GEAR[LADDER[i]];
      expect(hi.guard!, hi.id).toBeGreaterThan(lo.guard!); expect(hi.grace || 0, hi.id).toBeGreaterThan(lo.grace || 0);
      if (lo.minLevel) expect(hi.minLevel!, hi.id).toBeGreaterThanOrEqual(lo.minLevel);
    }
  });
  it('a robe too deep for you does nothing, and says why', () => {
    const s = life(); deep(s, 'qi', 5); giveGear(s, 'frostSilk'); equip(s, 'frostSilk');
    expect(works(s, GEAR.frostSilk)).toBe(false); expect(whyNot(s, GEAR.frostSilk)).toBe('beyond you yet'); expect(gearStats(s).guard).toBe(0);
    deep(s, 'foundation', 6); expect(works(s, GEAR.frostSilk)).toBe(true); expect(gearStats(s).guard).toBeCloseTo(0.15);   // a rank-3 robe on a rank-2 body wakes half (update 039)
    deep(s, 'core', 0); s.char.core = 4; expect(gearStats(s).guard).toBeCloseTo(0.3);
  });
  it('the stalls of a high nation will not sell to a shallow base', () => {
    let s = life(); deep(s, 'qi', 8); s.location = 'xuanqiong'; s.scene = { id: 'gear.shop' };
    const buy = choicesOf(s).find(c => c.id === 'buy:courtRobe')!;
    expect(buy.locked).toBeTruthy();
    deep(s, 'core', 0); s.char.core = 3;
    expect(choicesOf(s).find(c => c.id === 'buy:courtRobe')!.locked).toBeFalsy();
    s = act(s, 'buy:courtRobe'); expect(s.char.gear?.body === 'courtRobe' || s.char.kit?.includes('courtRobe')).toBe(true);
  });
  it('every new robe is sold somewhere in its own tier', () => {
    const where = (id: string) => Object.keys(SHOP).filter(k => SHOP[k].includes(id));
    expect(where('cloudRobe')).toEqual(expect.arrayContaining(['heng', 'jiulu']));
    expect(where('starRobe')).toContain('luoyan'); expect(where('emberMantle')).toContain('chiyuan');
    expect(where('frostSilk')).toContain('hanyue'); expect(where('courtRobe')).toEqual(['xuanqiong']);
  });
  it('a finer robe makes you look finer; the court robe is a rank of its own', () => {
    const s = life(); deep(s, 'core', 0); s.char.core = 3; const plain = looksOf(s);
    giveGear(s, 'courtRobe'); equip(s, 'courtRobe');
    expect(looksOf(s)).toBeGreaterThan(plain + 15); expect(positionOf(s).text).toMatch(/Xuanqiong/);
  });
});
