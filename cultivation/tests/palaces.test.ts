// Heavenly palaces (update 032): opened one by one inside a Golden Core, each holding an anchor for good.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { palaceCap, palaceQi, palaceCount } from '../src/engine/palaces';
import { art, playerPower } from '../src/engine/combat';
import { giveGear, equip, unequip, gearStats } from '../src/data/gear';
import { knowsTerm, learnHere, withAction } from '../src/engine/knowledge';
import type { GameState } from '../src/engine/state';

function core(seed = 1, fires = 3) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  const c = s.char; c.realm = 'core'; c.core = 5; c.stage = 1; c.fires = fires; c.qi = 50000; 
  c.ageMonths = 120 * 12; c.lifespan = 500; c.stats.daoHeart = 80; c.taint = 0; c.arts = ['pinePalm'];
  withAction('t', () => { for (const k of ['cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core']) learnHere(s, k, 'experience'); });
  s.location = 'coldpine'; s.scene = { id: 'gc.palace' };
  return s;
}
/** Try on fresh copies until the palace opens (the year can fail). */
function opened(s: GameState, choice: string): GameState {
  for (let i = 0; i < 30; i++) { const c = structuredClone(s); c.rng = (c.rng + i * 7919) >>> 0; const r = act(c, choice); if (palaceCount(r) > palaceCount(s)) return r; }
  throw new Error('never opened');
}

describe('heavenly palaces', () => {
  it('your fires decide how many: two each, eight at most', () => {
    expect(palaceCap(core(1, 1))).toBe(2); expect(palaceCap(core(1, 3))).toBe(6); expect(palaceCap(core(1, 5))).toBe(8);
  });
  it('an art placed in a palace hits half again as hard; the word is learned', () => {
    const s = core(); const before = art(s, 'strike'); const p0 = playerPower(s);
    const r = opened(s, 'a:art:pinePalm');
    expect(art(r, 'strike')).toBeCloseTo(before * 1.5); expect(playerPower(r)).toBeGreaterThan(p0);
    expect(knowsTerm(r, 'heavenly palace')).toBe(true); expect(r.char.qi).toBe(50000 - palaceQi(s));
    expect(r.chronicle.some(e => /first palace/.test(e.text))).toBe(true);
  });
  it('a treasure bound into a palace is stronger, and never comes off', () => {
    const s = core(); giveGear(s, 'spiritSword'); equip(s, 'spiritSword'); const g0 = gearStats(s).power;
    const r = opened(s, 'a:gear:spiritSword');
    expect(gearStats(r).power).toBeCloseTo(g0 * 1.5); expect(unequip(r, 'weapon')).toBe(false);
  });
  it('the memory of someone loved and dead can be an anchor; the living cannot', () => {
    const s = core(); const mum = Object.values(s.npcs).find(n => n.family)!;
    expect(choicesOf(s).some(c => c.id === `a:memory:${mum.id}`)).toBe(false);
    mum.alive = false; mum.heard = true; mum.deathT = s.t;
    const d0 = s.char.stats.daoHeart; const r = opened(s, `a:memory:${mum.id}`);
    expect(r.char.stats.daoHeart).toBe(d0 + 6);
  });
  it('a core without enough qi cannot open one', () => {
    const s = core(); s.char.qi = 100; s.scene = { id: 'coldpine' };
    const p = choicesOf(s).find(c => c.id === 'palace');
    if (p) expect(p.locked).toBeTruthy();
  });
});
