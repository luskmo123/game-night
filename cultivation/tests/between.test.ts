// Update 058 (REGRESSION.md §5, §6, §7, §12 tests 1, 2, 4, 6): between lives. Gifts, held memories, how to return.
import { describe, it, expect } from 'vitest';
import { newLife, returnAsBefore, act, type Birth } from '../src/engine/game';
import { computeStatus } from '../src/engine/knowledge';
import { KNOW } from '../src/data/knowledge';
import { monthlyGain } from '../src/engine/cultivation';
import { die } from '../src/engine/core';
import { rand } from '../src/engine/rng';
import { makeSoul, closeLife, buyGift, whyNotGift, holdMemories, memoryOptions, cradlesFor } from '../src/save/souls';
import { GIFT, memorySlots } from '../src/data/gifts';
import type { GameState } from '../src/engine/state';

function born(seed: number, start: Parameters<typeof newLife>[2] = {}, name = 'Lin Mo'): GameState {
  let s = newLife(seed, 'regression', start); s = act(s, 'ok', name); s = act(s, 'male');
  if (s.scene.id === 'create.birthplace') { s = act(s, 'reed'); s = act(s, 'hunter'); }
  return s;
}
/** A memory this child did not already grow up knowing (so what comes back is only what was held). */
const unknownTo = (seed: number) => { const s = born(seed); return Object.keys(KNOW).find(k => KNOW[k].tier <= 2 && !KNOW[k].experienceOnly && !KNOW[k].requires && !s.knowledge.records[k])!; };
const kin = (s: GameState) => Object.values(s.npcs).filter(n => n.family).map(n => `${n.role}:${n.name}`).sort();

describe('return as myself', () => {
  it('the same birth (name, family, body, root), then new dice', () => {
    const first = born(77);
    const birth = first.flags.birth as Birth;
    expect(birth).toMatchObject({ seed: 77, name: 'Lin Mo', sex: 'male', place: 'reed', background: 'hunter' });
    const again = returnAsBefore(birth, 'regression', 999);
    expect(again.char.name).toBe(first.char.name);
    expect(again.char.birthplace).toBe(first.char.birthplace);
    expect(again.char.background).toBe(first.char.background);
    expect(again.char.roots).toEqual(first.char.roots);
    expect(again.char.stats).toEqual(first.char.stats);
    expect(kin(again)).toEqual(kin(first));
    expect(again.rng).not.toBe(first.rng); expect(again.id).not.toBe(first.id);
    const a = structuredClone(first), b = structuredClone(again);
    expect([rand(a), rand(a)]).not.toEqual([rand(b), rand(b)]);   // from here on the world goes another way
  });
  it('a village-given name is replayed the same way, so the family still matches', () => {
    let s = newLife(31, 'regression'); s = act(s, 'random'); s = act(s, 'female'); s = act(s, 'county'); s = act(s, 'merchant');
    const again = returnAsBefore(s.flags.birth as Birth, 'regression', 5);
    expect(again.char.name).toBe(s.char.name); expect(kin(again)).toEqual(kin(s));
  });
});

describe('a stranger\'s cradle', () => {
  it('fate (or a chosen cradle) decides where and into what family; you name the child and choose son or daughter', () => {
    let s = newLife(8, 'regression', { fate: { place: 'county', background: 'orphan' } });
    s = act(s, 'ok', 'Bai Su'); s = act(s, 'female');
    expect(s.scene.id).not.toMatch(/^create\./);
    expect([s.char.name, s.char.sex, s.char.birthplace, s.char.background]).toEqual(['Bai Su', 'female', 'Qingli County', 'orphan']);
  });
  it('cradles are rolled once and kept (no rolling again by looking again)', () => {
    let soul = makeSoul('x', 'regression'); soul.gifts.cradles = 1;
    let n = 0; const roll = () => ((n += 0.37) % 1);
    soul = cradlesFor(soul, roll, ['farmer', 'smith', 'orphan', 'merchant', 'scholar', 'hunter']);
    expect(soul.cradles!.length).toBe(3);
    expect(new Set(soul.cradles!.map(c => `${c.place}:${c.background}`)).size).toBe(3);
    expect(cradlesFor(soul, Math.random, ['farmer']).cradles).toEqual(soul.cradles);
    soul.gifts.cradles = 2; expect(cradlesFor(soul, roll, ['farmer', 'smith', 'orphan', 'merchant', 'scholar', 'hunter']).cradles!.length).toBe(5);
  });
});

describe('memories the soul refused to forget', () => {
  it('come back as rumours (dreams), from a past life, and never as certainty by themselves', () => {
    const id = unknownTo(12);
    const s = born(12, { held: [{ id, believed: false }] });
    const rec = s.knowledge.records[id];
    expect(rec.status).toBe('rumor');
    expect(rec.sources.some(x => x.type === 'past_life')).toBe(true);
    expect(s.log.some(l => /dream of/.test(l.t))).toBe(true);
    const def = KNOW[id];
    expect(computeStatus(def, Array.from({ length: 6 }, (_, i) => ({ type: 'past_life' as const, actionId: `r${i}`, year: 1, month: 1, trusted: true })))).toBe('believed');
  });
  it('with Clear Remembering, as something believed', () => {
    const id = unknownTo(13);
    expect(born(13, { held: [{ id, believed: true }] }).knowledge.records[id].status).toBe('believed');
  });
  it('a dying life offers what it knew for certain, not what it grew up knowing; the soul holds up to its slots', () => {
    const s = born(14);
    const child = Object.keys(s.flags.childhood || {});
    const id = Object.keys(KNOW).find(k => !child.includes(k) && KNOW[k].tier <= 2 && !KNOW[k].requires)!;
    s.knowledge.records[id] = { id, status: 'confirmed', sources: [], firstLearned: { year: 1, month: 1 }, lastUpdated: { year: 1, month: 1 }, seen: true };
    const opts = memoryOptions(s).map(o => o.id);
    expect(opts).toContain(id);
    for (const c of child) if (s.flags.childhood[c] === 'confirmed') expect(opts).not.toContain(c);
    die(s, 'Killed by a wolf');
    let soul = closeLife(makeSoul('x', 'regression'), s, 'Year 1').soul;
    expect(soul.choose!.options.map(o => o.id)).toContain(id);
    soul = holdMemories(soul, [id, 'not.a.real.memory', id]);
    expect(soul.held).toEqual([{ id, believed: false }]);
    expect(soul.choose).toBeUndefined();
    expect(memorySlots({ deeper: 3 })).toBe(4);
  });
});

describe('gifts', () => {
  it('cost Soul Remnant, rise rank by rank, wait for their Soul Level, stop at their last rank', () => {
    let soul = makeSoul('x', 'regression'); soul.remnant = 1000; soul.earned = 0;
    soul = buyGift(soul, 'bones'); expect(soul.gifts.bones).toBe(1); expect(soul.remnant).toBe(1000 - GIFT.bones.costs[0]);
    expect(whyNotGift(soul, 'clear')).toMatch(/Soul Level 2/);
    soul.earned = 80; expect(whyNotGift(soul, 'clear')).toBeNull();
    soul = buyGift(buyGift(soul, 'bones'), 'bones');
    expect(whyNotGift(soul, 'bones')).toMatch(/firmly/); expect(() => buyGift(soul, 'bones')).toThrow();
    soul.remnant = 1; expect(whyNotGift(soul, 'hardy')).toMatch(/Needs/);
    expect(whyNotGift(makeSoul('m', 'mortal'), 'bones')).toMatch(/returns/);
  });
  it('Old Bones and Hardy Vessel shape the body at birth; Steady Breath and Calm work after', () => {
    const plain = born(40), strong = born(40, { gifts: { bones: 3, hardy: 2 } });
    // +6 each at birth; the opening scene right after birth may nudge a stat by one through its own events
    for (const k of Object.keys(plain.char.stats) as (keyof GameState['char']['stats'])[]) expect(Math.abs(strong.char.stats[k] - Math.min(95, plain.char.stats[k] + 6))).toBeLessThanOrEqual(1);
    // +10 from Hardy Vessel; Old Bones' stronger constitution can add one more year by itself
    expect(strong.char.lifespan - plain.char.lifespan).toBeGreaterThanOrEqual(10); expect(strong.char.lifespan - plain.char.lifespan).toBeLessThanOrEqual(11);
    const a = born(41), b = born(41, { gifts: { breath: 2 } });
    for (const s of [a, b]) Object.assign(s.char, { realm: 'qi', stage: 2, manual: 'pineBreath', roots: { kind: 'three', purity: { wood: 40 } } });
    expect(monthlyGain(b)).toBeCloseTo(monthlyGain(a) * 1.1, 6);
  });
});
