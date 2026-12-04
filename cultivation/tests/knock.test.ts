// People come to you (update 029): what happens in their lives arrives at your door.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { addNpc } from '../src/engine/core';
import { knockCheck } from '../src/data/scenes/knock';
import type { GameState, Npc } from '../src/engine/state';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 25 * 12; s.char.coins = 200; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  for (const n of Object.values(s.npcs)) n.place = 'village';     // family stays home, out of the way
  return s;
}
const person = (s: GameState, id: string, trait = 'honest', opinion = 40) => withAction('t', () => { const n = addNpc(s, 'neighbour', 'male', 35, trait, false, `Name ${id}`, id, 'riverfork'); n.met = true; n.opinion = opinion; return n; });
const event = (s: GameState, n: Npc, text: string) => { ((n as any).life ||= []).push({ t: s.t - 2, text }); };
/** Knock until someone comes (the 60% roll), on fresh copies. */
function knocked(s: GameState): GameState {
  for (let i = 0; i < 40; i++) { const c = structuredClone(s); c.rng = (c.rng + i * 7919) >>> 0; if (withAction('t', () => knockCheck(c, 1))) return c; }
  throw new Error('nobody came');
}

describe('people come to you', () => {
  it('a friend who was robbed comes; going with them changes what they remember', () => {
    let s = life(); const n = person(s, 'f1'); event(s, n, 'was robbed on the road home');
    s = knocked(s); expect(s.scene.id).toBe('kn.trouble');
    expect(choicesOf(s).map(c => c.id)).toEqual(expect.arrayContaining(['money', 'go', 'no']));
    s = act(s, 'money'); expect(s.npcs.f1.memories.some(m => /nothing/.test(m.text))).toBe(true); expect(s.char.coins).toBe(170);
  });
  it('the same trouble does not come twice', () => {
    let s = life(); const n = person(s, 'f1'); event(s, n, 'was robbed on the road home');
    s = knocked(s); s = act(s, 'no'); s.t += 12;
    expect(withAction('t', () => knockCheck(structuredClone(s), 1)) && s.scene.id === 'kn.trouble').toBe(false);
  });
  it('two people who fell out each want you; taking a side costs you the other', () => {
    let s = life(); const a = person(s, 'a1'), b = person(s, 'b1');
    (a as any).rel = { b1: -1 }; (b as any).rel = { a1: -1 };
    s = knocked(s); expect(s.scene.id).toBe('kn.feud');
    const before = s.npcs[s.scene.data!.id2].opinion;
    s = act(s, 'a'); expect(s.npcs.b1.opinion < before || s.npcs.a1.opinion < 40).toBe(true);
  });
  it('a close friend with a new child asks you to name it', () => {
    let s = life(); const n = person(s, 'c1', 'kind', 80); event(s, n, 'had a daughter');
    s = knocked(s); expect(s.scene.id).toBe('kn.child');
    s = act(s, 'own'); expect((s.npcs.c1 as any).childNamed).toBe('An');
    expect(s.chronicle.some(c => /Named/.test(c.text))).toBe(true);
  });
  it('a wedding invitation', () => {
    let s = life(); const n = person(s, 'w1', 'kind', 30); (n as any).partner = 'Lin Yao'; event(s, n, 'married Lin Yao');
    s = knocked(s); expect(s.scene.id).toBe('kn.wedding'); s = act(s, 'no'); expect(s.npcs.w1.opinion).toBeLessThan(30);
  });
  it('mortals who fear you bring what they cannot spare; you can send it back', () => {
    let s = life(); s.char.realm = 'qi'; s.char.stage = 12; const n = person(s, 't1', 'honest', 0); n.fear = 30;
    s = knocked(s); expect(s.scene.id).toBe('kn.tribute');
    s = act(s, 'refuse'); expect(s.npcs.t1.fear).toBeLessThan(30); expect(s.npcs.t1.opinion).toBeGreaterThan(0);
  });
  it('someone bitter who dislikes you talks, and the town listens', () => {
    let s = life(); person(s, 'r1', 'bitter', -30); const o = person(s, 'o1', 'honest', 10);
    s = knocked(s); expect(s.scene.id).toBe('kn.talk'); expect(s.npcs.o1.opinion).toBeLessThan(o.opinion);
  });
  it('nobody comes when nothing is happening', () => {
    const s = life(); person(s, 'q1');
    for (let i = 0; i < 10; i++) { const c = structuredClone(s); c.rng = (c.rng + i * 31) >>> 0; expect(withAction('t', () => knockCheck(c, 1))).toBe(false); }
  });
});
