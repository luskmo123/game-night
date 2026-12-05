// Grades (update 039): one shared scale for everything; using above your rank wakes only part of it.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { startFight, artPower } from '../src/engine/combat';
import { RANKS, NAMES, wieldEff, gradeLine, herbRank, makerRank, schoolFit, SCHOOL_NAMES } from '../src/data/grades';
import { GEAR, giveGear, equip, gearStats } from '../src/data/gear';
import { ARTS } from '../src/data/arts';
import { bagOf } from '../src/data/items';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.location = 'riverfork'; s.scene = { id: 'riverfork' }; return s;
}
describe('the shared scale', () => {
  it('runs from mortal to the one Paragon, and every category names every rank', () => {
    expect(RANKS[0].realm).toBe('mortal'); expect(RANKS[14].realm).toBe('the one Paragon');
    for (const [cat, names] of Object.entries(NAMES)) expect(names.length, cat).toBe(15);
  });
  it('rule 1: at or below your rank, all of it; each rank above, half again', () => {
    expect(wieldEff(2, 2)).toBe(1); expect(wieldEff(2, 1)).toBe(1); expect(wieldEff(1, 3)).toBe(0.25);
  });
  it('herbs by age, talismans by their maker', () => {
    expect(herbRank(50)).toBe(1); expect(herbRank(1200)).toBe(3); expect(makerRank(30)).toBe(3);
    expect(gradeLine('weapon', 3, 'fine', ['lifebound'])).toBe('fine magic treasure · life-bound');
  });
  it('everything we have is placed on it', () => {
    for (const g of Object.values(GEAR)) expect(g.rank, g.id).toBeGreaterThanOrEqual(0);
    for (const a of Object.values(ARTS)) expect(a.rank, a.id).toBeGreaterThanOrEqual(1);
  });
});
describe('using what you have', () => {
  it('a weapon above your rank only partly wakes', () => {
    const s = life(); s.char.realm = 'qi'; s.char.stage = 5; giveGear(s, 'generalBlade'); equip(s, 'generalBlade');
    s.char.realm = 'core'; s.char.stage = 0; s.char.core = 4; const full = gearStats(s).power;
    s.char.realm = 'foundation'; s.char.stage = 3; s.char.fires = 2; const half = gearStats(s).power;
    expect(half).toBeCloseTo(full / 2);
  });
  it('an art above your rank answers only partly; every mastered strike art is its own action', () => {
    const s = life(); s.char.realm = 'qi'; s.char.stage = 8; s.char.arts = ['pinePalm', 'abyssPalm'];
    expect(artPower(s, 'abyssPalm')).toBeCloseTo(ARTS.abyssPalm.power * 0.25);
    withAction('t', () => startFight(s, 'rogue', { power: 120, hp: 100, speed: 60, layer: 8 }));
    const ids = choicesOf(s).map(c => c.id); expect(ids).toContain('strike'); expect(ids.some(i => i.startsWith('art-'))).toBe(true);
  });
  it('the bag says what grade each thing is', () => {
    const s = life(); s.char.herbs.push({ name: 'blood-vein ginseng', years: 300, value: 40 } as any); giveGear(s, 'flyingSword');
    const g = bagOf(s); expect(g.find(e => e.key.startsWith('herb:'))?.grade).toBe('100–1,000 years');
    expect(g.find(e => e.key.startsWith('gear:'))?.grade).toBe('fine magic treasure · life-bound');
  });
  it('every technique has a category; a sword art wants a sword in hand', () => {
    for (const a of Object.values(ARTS)) expect(SCHOOL_NAMES[a.school!], a.id).toBeTruthy();
    expect(schoolFit('sword', undefined)).toBe(0.6); expect(schoolFit('sword', 'sword')).toBe(1.15); expect(schoolFit('fist', undefined)).toBe(1);
    const s = life(); s.char.realm = 'foundation'; s.char.stage = 1; s.char.fires = 2; s.char.arts = ['hengSword'];
    const bare = artPower(s, 'hengSword'); giveGear(s, 'hengBlade'); equip(s, 'hengBlade');
    expect(artPower(s, 'hengSword')).toBeCloseTo(bare / 0.6 * 1.15);
  });
});
