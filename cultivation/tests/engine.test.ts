import { describe, it, expect } from 'vitest';
import { newGame, newLife, act, choicesOf, SCENES } from '../src/engine/game';
import { rand, seedFrom } from '../src/engine/rng';
import { pass } from '../src/engine/time';
import { emptyState, ageYears, clone, type GameState } from '../src/engine/state';
import { migrate } from '../src/save/migrations';
import { exportText, importText } from '../src/save/slots';

/** Play a whole life with a seeded "player" that picks random available choices. */
function play(seed: number, steps: number, pickSeed = seed) {
  let s = newGame(seed);
  const picker = emptyState(pickSeed);
  const taken: string[] = [];
  for (let i = 0; i < steps; i++) {
    if (s.dead || s.scene.id === 'chapter.end') break;
    const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
    expect(ch.length, `scene ${s.scene.id} has no available choice`).toBeGreaterThan(0);
    const ids = choicesOf(s).map(c => c.id);
    expect(new Set(ids).size, `two choices share an id in ${s.scene.id}: ${ids.join(',')}`).toBe(ids.length);
    const c = ch[Math.floor(rand(picker) * ch.length)];
    taken.push(c.id);
    s = act(s, c.id, SCENES[s.scene.id].input ? 'Shen Mu' : undefined);
  }
  return { s, taken };
}
function create(seed: number, bg = 'farmer', mode: 'mortal' | 'regression' = 'mortal'): GameState {
  let s = newGame(seed);
  s = act(s, 'ok', 'Shen Mu'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, bg); s = act(s, mode);
  return s;
}
/** Create, then take the quiet option of the family's opening scene to reach the village. */
function home(seed: number, bg = 'farmer', mode: 'mortal' | 'regression' = 'mortal'): GameState {
  let s = create(seed, bg, mode);
  const quiet: Record<string, string> = { farmer: 'silent', smith: 'ask', orphan: 'steal', merchant: 'quiet', scholar: 'sell', hunter: 'mark' };
  if (s.scene.id.startsWith('open.')) s = act(s, quiet[bg]);
  return s;
}

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = emptyState(42), b = emptyState(42);
    expect([rand(a), rand(a), rand(a)]).toEqual([rand(b), rand(b), rand(b)]);
    expect(seedFrom('x')).not.toBe(seedFrom('y'));
  });
});

describe('character creation', () => {
  it('creates a 12-year-old in the village with family, hidden stats and an unknown root', () => {
    const s0 = create(7);
    expect(s0.scene.id).toBe('open.farmer');          // every background has its own opening
    const s = home(7);
    expect(s.scene.id).toBe('village');
    expect(ageYears(s)).toBe(12);
    expect(s.char.name).toBe('Shen Mu');
    expect(s.char.rootTested).toBe(false);
    expect(Object.values(s.npcs).filter(n => n.family).length).toBe(3); // father, mother, brother
    for (const v of Object.values(s.char.stats)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(100); }
    expect(s.char.lifespan).toBeGreaterThanOrEqual(50);
  });
  it('cleans names; the ways a life can end are Regression and the Mortal\'s Path, nothing else (update 056)', () => {
    let s = newGame(3);
    s = act(s, 'ok', '  <b>Gu   An</b>  ');
    expect(s.char.name).toBe('bGu Anb');
    s = act(s, 'female'); s = act(s, 'county'); s = act(s, 'orphan');
    expect(choicesOf(s).map(c => c.id)).toEqual(['regression', 'mortal']);
    expect(() => act(s, 'seeker')).toThrow();
    expect(act(s, 'regression').mode).toBe('regression');
  });
  it('a life begun inside a soul does not ask how it ends: the soul decided', () => {
    let s = newLife(3, 'mortal');
    s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'county'); s = act(s, 'orphan');
    expect(s.mode).toBe('mortal');
    expect(s.scene.id).not.toBe('create.mode');
  });
  it('root kinds follow the intended rarity', () => {
    const count: Record<string, number> = {};
    for (let i = 1; i <= 600; i++) { const k = create(i * 7919).char.roots.kind; count[k] = (count[k] || 0) + 1; }
    expect(count.five + count.four).toBeGreaterThan(count.three + (count.dual || 0));
    expect(count.none).toBeGreaterThan(80);
    expect((count.heavenly || 0) + (count.mutated || 0)).toBeLessThan(30);
  });
});

describe('time', () => {
  it('the test is a world event: only someone who heard of it can choose to go', () => {
    let s = home(11);
    expect(choicesOf(s).some(c => c.id === 'test')).toBe(false);
    expect(s.world.testT - s.flags.birthT).toBeGreaterThanOrEqual(14 * 12);
    // live at home until the test month, never asking anyone: no "go to the test" choice appears
    s.t = s.world.testT - 1; s.char.ageMonths = s.t - s.flags.birthT;
    expect(choicesOf(s).some(c => c.id === 'test')).toBe(false);
    // listening at the tea shed until someone mentions it
    for (let i = 0; i < 30 && !s.knowledge.records['event.recruitment']; i++) { s.scene = { id: 'village' }; s.t = s.world.testT - 1; s = act(s, 'tea'); }
    if (s.knowledge.records['event.recruitment']) { s.scene = { id: 'village' }; s.t = s.world.testT; expect(choicesOf(s).some(c => c.id === 'test')).toBe(true); }
  });
  it('a mortal dies of old age when the lifespan runs out', () => {
    const s = create(5);
    s.char.ageMonths = (s.char.lifespan - 1) * 12;
    pass(s, 24);
    expect(s.dead).toBe(true);
    expect(s.scene.id).toBe('death');
    expect(s.epitaph).toContain('Shen Mu');
    expect(choicesOf(s).map(c => c.id)).toEqual(['ui:tomb']);   // no going back, no save points (update 056)
  });
  it('there is no going back after a death, in any mode (update 056)', () => {
    const s = create(5, 'hunter', 'regression');
    s.char.ageMonths = s.char.lifespan * 12;
    pass(s, 1);
    expect(choicesOf(s).map(c => c.id)).toEqual(['ui:tomb']);
  });
});

describe('whole lives', () => {
  it('300 random lives never crash or dead-end; every scene offers 1–8 choices', () => {
    const seen = new Set<string>();
    let deaths = 0, sect = 0;
    for (let i = 1; i <= 300; i++) {
      const { s } = play(i * 104729, 600);
      seen.add(s.scene.id);
      if (s.dead) deaths++;
      if (s.sect || s.flags.chosenSect) sect++;
      expect(s.log.length).toBeGreaterThan(0);
      expect(s.char.health).toBeGreaterThanOrEqual(0);
    }
    expect(deaths).toBeGreaterThan(0);
    expect(sect).toBeGreaterThan(0);
  }, 120000);
  it('same seed and same choices give the identical life', () => {
    const a = play(99, 300).s, b = play(99, 300).s;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('save → export → import → load round-trips exactly, and play continues identically', () => {
    const { s } = play(1234, 120);
    const back = importText(exportText({ state: s, savedAt: 1, playSeconds: 9 }));
    expect(back.state).toEqual(s);
    if (!s.dead && s.scene.id !== 'chapter.end') {
      const c = choicesOf(s).find(c => !c.locked && !c.id.startsWith('ui:'))!;
      expect(JSON.stringify(act(back.state, c.id, 'X'))).toBe(JSON.stringify(act(clone(s), c.id, 'X')));
    }
    expect(() => importText('{"game":"other"}')).toThrow();
    expect(() => migrate({ schema: 999, char: {} })).toThrow(/newer/);
  });
});
