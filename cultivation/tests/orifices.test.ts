// Foundation orifices (update 033): opened a season at a time; every thirty may light one more fire.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { orificesOf, fireLimit } from '../src/data/scenes/orifices';
import { learnHere, withAction, knowsTerm } from '../src/engine/knowledge';
import type { GameState } from '../src/engine/state';

function found(seed = 1, fires = 2) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  const c = s.char; c.realm = 'foundation'; c.stage = 1; c.fires = fires; c.firesLit = fires; c.orifices = fires * 30; c.qi = 5000;
  c.ageMonths = 60 * 12; c.lifespan = 260; c.stats.constitution = 80; c.taint = 0; c.manual = c.manual || 'pine';
  withAction('t', () => { for (const k of ['cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.life_fires']) learnHere(s, k, 'experience'); });
  s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}
const open = (s: GameState) => { s.char.qi = 5000; s.scene = { id: 'riverfork' }; s.char.injuredMonths = 0; return act(s, 'orifice'); };

describe('orifices', () => {
  it('old saves count thirty for each fire', () => {
    const s = found(); delete s.char.orifices; expect(orificesOf(s)).toBe(60);
  });
  it('opening takes a season and qi; the word is learned', () => {
    const s = found(); expect(choicesOf(s).some(c => c.id === 'orifice')).toBe(true);
    const r = open(structuredClone(s));
    expect(r.t).toBeGreaterThanOrEqual(s.t + 3); expect(r.char.qi).toBeLessThan(5000);
    expect(orificesOf(r) > 60 || r.char.meridians > s.char.meridians).toBe(true);
  });
  it('thirty more lights one more fire, and only one more', () => {
    let s = found(1, 2);
    for (let i = 0; i < 80 && orificesOf(s) < 120; i++) s = open(s);
    expect(orificesOf(s)).toBe(120); expect(s.char.fires).toBe(3); expect(fireLimit(s)).toBe(3);
    expect(knowsTerm(s, 'orifice')).toBe(true);
    expect(s.chronicle.some(e => /Lit a third life fire/.test(e.text))).toBe(true);
  });
  it('the last orifice is offered only at four fires with all one hundred and twenty open', () => {
    const s = found(1, 4); s.char.orifices = 120;
    expect(choicesOf(s).some(c => c.id === 'lastOrifice')).toBe(true);
    const t = found(1, 3); t.char.orifices = 120;
    expect(choicesOf(t).some(c => c.id === 'lastOrifice')).toBe(false);
  });
  it('the last orifice: a fifth fire, or thrown back, or dead', () => {
    const outcomes = new Set<string>();
    for (let i = 0; i < 40; i++) { const s = found(1, 4); s.char.orifices = 120; s.rng = (s.rng + i * 7919) >>> 0; const r = act(s, 'lastOrifice');
      outcomes.add(r.dead ? 'dead' : r.char.fires === 5 ? 'five' : 'back'); }
    expect(outcomes.has('five')).toBe(true); expect(outcomes.size).toBeGreaterThan(1);
  });
});
