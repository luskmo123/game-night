// Update 060: Deeds of the Soul. Done once per soul, claimed once, paid in Soul Remnant that also counts toward Soul Level.
import { describe, it, expect } from 'vitest';
import { newLife, act, choicesOf } from '../src/engine/game';
import { die } from '../src/engine/core';
import { makeSoul, closeLife, noteDeeds, claimable, claimDeeds } from '../src/save/souls';
import { DEEDS, DEED } from '../src/data/deeds';
import { FATES } from '../src/data/fates';
import type { GameState } from '../src/engine/state';

function life(seed = 5): GameState {
  let s = newLife(seed, 'regression'); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'hunter');
  if (s.scene.id.startsWith('open.')) s = act(s, choicesOf(s).find(c => !c.locked)!.id);
  return s;
}

describe('Deeds of the Soul', () => {
  it('every deed has a reward and a check; ids are unique', () => {
    expect(new Set(DEEDS.map(d => d.id)).size).toBe(DEEDS.length);
    for (const d of DEEDS) { expect(d.reward).toBeGreaterThan(0); expect(typeof d.done).toBe('function'); }
    expect(DEEDS.length).toBeGreaterThanOrEqual(30);
  });
  it('a life\'s deeds are seen when it ends, and wait to be claimed', () => {
    const s = life(); s.char.ageMonths = 40 * 12; s.char.realm = 'foundation'; s.char.stage = 0; die(s, 'Killed by a wolf');
    const soul = closeLife(makeSoul('Old Ash', 'regression'), s, 'Y').soul;
    for (const id of ['first-wall', 'middle-walls', 'last-walls', 'foundation']) expect(soul.deeds?.[id], id).toBe('done');
    expect(soul.deeds?.core).toBeUndefined();
    expect(claimable(soul)).toContain('foundation');
  });
  it('claiming pays once, into Soul Remnant and toward Soul Level; a claimed deed cannot be claimed again', () => {
    let soul = makeSoul('x', 'regression'); soul.deeds = { foundation: 'done', 'first-wall': 'done', sixty: 'claimed' };
    const r = claimDeeds(soul, ['foundation', 'first-wall', 'sixty', 'nonsense']);
    expect(r.total).toBe(DEED.foundation.reward + DEED['first-wall'].reward);
    expect(r.soul.remnant).toBe(r.total); expect(r.soul.earned).toBe(r.total);
    expect(claimDeeds(r.soul, ['foundation']).total).toBe(0);
  });
  it('the soul\'s own deeds: a Heaven-grade fate, a quarter of the collection', () => {
    const soul = makeSoul('x', 'regression');
    soul.collection = Object.fromEntries(FATES.slice(0, Math.ceil(FATES.length * 0.25)).map(f => [f.id, 1]));
    soul.collection['root-heavenly'] = 1;
    const n = noteDeeds(soul);
    expect(n.deeds?.['collect25']).toBe('done'); expect(n.deeds?.['heaven-fate']).toBe('done'); expect(n.deeds?.['collect100']).toBeUndefined();
  });
  it("the Mortal's Path earns no deeds", () => {
    const s = life(); s.char.realm = 'qi'; die(s, 'x');
    expect(noteDeeds(makeSoul('m', 'mortal'), s).deeds).toBeUndefined();
  });
});
