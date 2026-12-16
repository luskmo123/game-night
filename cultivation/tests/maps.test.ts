// Update 052: the maps. Every place is on a map; every road the map plans is a real road choice that goes where it says.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { withAction, learnHere } from '../src/engine/knowledge';
import { KNOWLEDGE } from '../src/data/knowledge';
import { ATLAS } from '../src/data/atlas';
import { HUB } from '../src/data/scenes/flow';
import { MAPS, ROADS, route, mapOf, planTo, travelFrom, knownPlace, roadClosed } from '../src/data/maps';
import { goto } from '../src/engine/core';
import { rand } from '../src/engine/rng';
import { emptyState } from '../src/engine/state';

function wellTravelled() {
  let s = newGame(5); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  withAction('k', () => { for (const k of KNOWLEDGE) if (k.id.startsWith('place.') || k.id.startsWith('world.')) learnHere(s, k.id, 'experience'); });
  Object.assign(s.char, { coins: 5000, stones: 5000, ageMonths: 400 * 12, realm: 'core', stage: 3, core: 6, soul: 2, manual: 'pineBreath' });
  s.flags.arrayKey = true;   // the gate's choice shows only to someone who holds the key
  return s;
}

describe('the maps', () => {
  it('every place with its own scene comes back to it after an action (no more waking up at home in the desert)', () => {
    for (const id of Object.keys(ATLAS)) if (id !== 'tomb') expect(HUB[id], id).toBeTruthy();
  });
  it('every place in the atlas is on exactly one map', () => {
    for (const id of Object.keys(ATLAS)) expect(mapOf(id), id).toBeTruthy();
    const counts: Record<string, number> = {};
    for (const m of MAPS) for (const [id, mk] of Object.entries(m.marks)) if (!mk.group) counts[id] = (counts[id] || 0) + 1;
    for (const [id, n] of Object.entries(counts)) expect(n, id).toBe(1);
  });
  it('every road the map plans is a real choice at its start, and goes where it says', () => {
    const base = wellTravelled();
    for (const r of ROADS) {
      const s = structuredClone(base); s.location = r.from; s.scene = { id: HUB[r.from] };
      const c = choicesOf(s).find(x => x.id === r.id);
      expect(c, `${r.from} -> ${r.to} (${r.id})`).toBeTruthy();
      expect(c!.to, `${r.from} -> ${r.to} (${r.id})`).toBe(r.to);
    }
  });
  it('carried to the desert without ever seeing Riverfork, the road home still leads to Riverfork and on to the market (fix 2026-12-16)', () => {
    let s = newGame(5); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
    withAction('k', () => learnHere(s, 'place.black_marsh', 'experience'));
    Object.assign(s.char, { ageMonths: 20 * 12 });
    s.flags.visits = { village: { first: 0, last: 0, n: 1 }, moling: { first: s.t, last: s.t, n: 1 } };
    s.location = 'moling'; s.scene = { id: HUB.moling };
    expect(knownPlace(s, 'riverfork')).toBe(true);
    const p = planTo(s, 'blackmarsh');
    expect(p.ok, p.why).toBe(true);
    expect(p.route!.map(r => r.to)).toEqual(['riverfork', 'blackmarsh']);
  });
  it('a child is told why the market road is closed', () => {
    let s = newGame(5); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
    withAction('k', () => learnHere(s, 'place.black_marsh', 'experience'));
    s.location = 'village'; s.scene = { id: HUB.village }; s.char.ageMonths = 10 * 12;
    expect(planTo(s, 'blackmarsh').why).toMatch(/age 14/);
  });
  it('a long journey is planned road by road', () => {
    const p = route('village', 'thunder')!;
    expect(p.map(r => r.to)).toEqual(['riverfork', 'capital', 'heng', 'jiulu', 'thunder']);
    expect(route('village', 'nowhere')).toBeNull();
  });
});

function child(seed = 7) {
  let s = newGame(seed); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  return s;
}
describe('travelling by the map never breaks a rule', () => {
  it('you cannot set out in a fight, in the middle of something, or dead', () => {
    const s = child(); s.char.ageMonths = 20 * 12; withAction('k', () => learnHere(s, 'place.riverfork', 'experience'));
    withAction('x', () => goto(s, 'ch.buyers'));
    expect(planTo(s, 'riverfork').ok).toBe(false); expect(planTo(s, 'riverfork').why).toMatch(/Finish/);
    const d = structuredClone(s); d.dead = true; expect(planTo(d, 'riverfork').why).toMatch(/dead/);
    const f = structuredClone(s); f.combat = { foe: 'wolf' } as any; expect(planTo(f, 'riverfork').why).toMatch(/fight/);
  });
  it('a place you have never heard of cannot be chosen, and you must know the way between', () => {
    const s = wellTravelled(); s.location = 'village'; s.scene = { id: 'village' }; s.sect = null;
    const t2 = structuredClone(s); delete (t2.knowledge.records as any)['world.great_heng']; t2.flags.visits = {};
    for (const k of Object.keys(t2.knowledge.records)) if (/heng|central|jiulu/.test(k)) delete (t2.knowledge.records as any)[k];
    expect(knownPlace(t2, 'heng')).toBe(false);
    const plan = planTo(t2, 'jiulu');
    expect(plan.ok).toBe(false);
  });
  it('a sect member cannot just walk off by the map', () => {
    const s = wellTravelled(); s.sect = { id: 'coldpine', rank: 'outer disciple', contribution: 0, joinedT: 0, debt: 0 } as any; s.location = 'coldpine'; s.scene = { id: HUB.coldpine };
    const p = planTo(s, 'riverfork'); expect(p.ok).toBe(false); expect(p.why).toMatch(/sect/);
  });
  it('a nation\'s gate still stops you: the map shows why instead of letting you through', () => {
    const s = wellTravelled(); Object.assign(s.char, { realm: 'qi', stage: 4, core: 0, soul: 0, stones: 0 }); s.location = 'jiulu'; s.scene = { id: HUB.jiulu }; s.sect = null;
    const p = planTo(s, 'xuanqiong'); expect(p.ok).toBe(false); expect(p.why).toBeTruthy();
  });
  it('two roads the same way: the one you can take is used', () => {
    const s = wellTravelled(); Object.assign(s.char, { realm: 'qi', stage: 4, core: 0, soul: 0 }); s.location = 'heng'; s.scene = { id: HUB.heng }; s.sect = null;
    const p = planTo(s, 'wuya'); expect(p.ok).toBe(true); expect(p.choiceId).toBe('south');
  });
  it('over many lives and places: whenever the map says go, the road is really there and open, and taking it works', () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let s = wellTravelled(); s.location = ['village', 'riverfork', 'capital', 'heng', 'jiulu', 'moling', 'wuya', 'hanyue', 'kuquan', 'blackmarsh', 'sunfall', 'thunder'][seed - 1]; s.scene = { id: HUB[s.location] }; s.sect = null;
      if (seed % 3 === 0) Object.assign(s.char, { realm: 'qi', stage: seed, core: 0, soul: 0, stones: 10, coins: 10 });
      const p = emptyState(seed);
      for (let step = 0; step < 25 && !s.dead; step++) {
        const from = travelFrom(s);
        for (const dest of Object.keys(ATLAS)) {
          const plan = planTo(s, dest);
          if (!plan.ok) continue;
          checked++;
          expect(from.ok, `${s.location} -> ${dest}`).toBe(true);
          const c = choicesOf(s).find(x => x.id === plan.choiceId);
          expect(c && !c.locked && c.to === plan.route![0].to, `${s.location} -> ${dest} by ${plan.choiceId}`).toBe(true);
          expect(() => act(structuredClone(s), plan.choiceId!)).not.toThrow();
          for (const hop of plan.route!) expect(roadClosed(s, hop), `${s.location} -> ${dest}: ${hop.from} -> ${hop.to}`).toBeNull();
          for (const hop of plan.route!) expect(knownPlace(s, hop.to)).toBe(true);
        }
        // walk on: sometimes by the map, sometimes by a choice
        const dests = Object.keys(ATLAS).filter(d => planTo(s, d).ok);
        if (dests.length && rand(p) < 0.6) s = act(s, planTo(s, dests[Math.floor(rand(p) * dests.length)]).choiceId!);
        else { const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:')); if (!ch.length) break; s = act(s, ch[Math.floor(rand(p) * ch.length)].id); }
        if (s.scene.id === 'fight') { const fl = choicesOf(s).find(c => c.id === 'flee' || c.id === 'strike'); if (fl) s = act(s, fl.id); }
      }
    }
    expect(checked).toBeGreaterThan(100);
  }, 180000);
});
