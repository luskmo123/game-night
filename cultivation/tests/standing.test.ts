// How people see you (update 028): power, position, age, face, purse and name change how you are treated;
// the person card shows only what you know.
import { describe, it, expect } from 'vitest';
import { newGame, act } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { addNpc } from '../src/engine/core';
import { standing, regardOf, fearOf, looksOf, apparentAge, seenLevel, manner } from '../src/engine/standing';
import { peoplePanel } from '../src/ui/render';
import { TEMPER } from '../src/data/temper';
import { BACKGROUNDS } from '../src/data/backgrounds';
import type { GameState } from '../src/engine/state';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 25 * 12; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}
const person = (s: GameState, trait: string, layer = 0, id = 'x1') => withAction('t', () => { const n = addNpc(s, 'neighbour', 'male', 35, trait, false, 'Hao Ren', id, 'riverfork'); n.met = true; if (layer) n.layer = layer; return n; });
const cultivate = (s: GameState, stage: number) => { s.char.realm = 'qi'; s.char.stage = stage; };

describe('how people see you', () => {
  it('a mortal treats you differently once you cultivate: warmer, and afraid', () => {
    const s = life(); const n = person(s, 'honest');
    const r0 = regardOf(s, n), f0 = fearOf(s, n);
    cultivate(s, 5);
    expect(regardOf(s, n)).toBeGreaterThan(r0); expect(fearOf(s, n)).toBeGreaterThan(f0);
  });
  it('a proud cultivator far above you looks down on you; a kind one does not', () => {
    const s = life();
    const proud = person(s, 'proud', 9, 'p1'), kind = person(s, 'kind', 9, 'k1');
    expect(standing(s, proud).regard).toBeLessThan(standing(s, kind).regard);
    expect(standing(s, proud).factors[0].id).toBe('power');
  });
  it('climbing past someone earns respect, unless they are proud', () => {
    const s = life(); cultivate(s, 12);
    const honest = person(s, 'honest', 4, 'h1'), proud = person(s, 'proud', 4, 'p1');
    expect(standing(s, honest).regard).toBeGreaterThan(0); expect(standing(s, proud).regard).toBeLessThan(standing(s, honest).regard);
  });
  it('a hidden breath shows nothing to anyone not far above you', () => {
    const s = life(); cultivate(s, 8); const n = person(s, 'honest', 0);
    expect(seenLevel(s, n)).toBe(9); s.char.arts.push('hiddenBreath'); expect(seenLevel(s, n)).toBe(0);
  });
  it('position counts: a governor is treated better than nobody, and a greedy man cares more', () => {
    const s = life(); const greedy = person(s, 'greedy', 0, 'g1'), cold = person(s, 'cold', 0, 'c1');
    const g0 = regardOf(s, greedy), c0 = regardOf(s, cold);
    s.flags.governor = true;
    expect(regardOf(s, greedy) - g0).toBeGreaterThan(regardOf(s, cold) - c0);
    expect(regardOf(s, cold)).toBeGreaterThan(c0);
  });
  it('age: a child is talked over; cultivation keeps the face young', () => {
    const s = life(); const n = person(s, 'sharp');
    s.char.ageMonths = 12 * 12; expect(standing(s, n).factors.some(f => f.id === 'age' && f.v < 0)).toBe(true);
    s.char.ageMonths = 60 * 12; const mortalFace = apparentAge(s); cultivate(s, 10);
    expect(apparentAge(s)).toBeLessThan(mortalFace - 10);
  });
  it('a face is stable for a life, and worn down by scars and age', () => {
    const s = life(); const l = looksOf(s); expect(looksOf(s)).toBe(l);
    s.char.items.push('A missing little finger'); s.char.ageMonths = 70 * 12; expect(looksOf(s)).toBeLessThan(l);
  });
  it('fear shows in how they carry themselves', () => {
    const s = life(); cultivate(s, 14); const n = person(s, 'honest'); n.fear = 30;
    expect(manner(s, n)).toMatch(/eyes down|bows lower/);
  });
  it('the words used depend on what you know', () => {
    const s = life(); cultivate(s, 5); const n = person(s, 'honest');
    const text = standing(s, n).factors.map(f => f.text).join(' ');
    expect(text).not.toMatch(/cultivator/);
  });
});

describe('the person card shows only what you know', () => {
  it('every family trait has words for it', () => {
    const traits = Object.values(BACKGROUNDS as any).flatMap((b: any) => (b.family || []).map((f: any) => f.trait));
    for (const tr of traits) expect(TEMPER[tr], tr).toBeTruthy();
  });
  it('before you talk: no temperament; after: temperament, how they see you; unseen news stays hidden', () => {
    const s = life(); const n = person(s, 'proud', 9);
    (n as any).life = [{ t: s.t - 5, text: 'married Lin Yao' }];
    let html = peoplePanel(s, n.id);
    expect(html).toContain('do not know them well enough');
    expect(html).not.toContain(TEMPER.proud); expect(html).not.toContain('married Lin Yao');
    (n as any).talked = true; (n as any).seenT = s.t;
    html = peoplePanel(s, n.id);
    expect(html).toContain(TEMPER.proud); expect(html).toContain('married Lin Yao'); expect(html).toContain('beneath notice');
  });
});
