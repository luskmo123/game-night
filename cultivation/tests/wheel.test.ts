// Update 059/060 (REGRESSION.md §14): the Wheels of Fate and the fates they give.
import { describe, it, expect } from 'vitest';
import { draw } from '../src/engine/wheel';
import { FATES, WHEELS, WHEEL, RARITIES, PITY_HEAVEN, PITY_EARTH, fateSlots } from '../src/data/fates';
import { makeSoul, castWheel, toggleFate, whyNotFate, fatesForLife, slotsFor } from '../src/save/souls';
import { newLife, act } from '../src/engine/game';
import type { GameState } from '../src/engine/state';

/** Dice that always land low (Yellow), or a fixed sequence. */
const always = (x: number) => () => x;
const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
const fresh = () => ({ collection: {}, counts: { heaven: 0, earth: 0 } });

describe('the wheels', () => {
  it('three wheels, each with a fate of every rarity, and the Testing Stone cheapest', () => {
    expect(WHEELS.map(w => w.id)).toEqual(['stone', 'brush', 'thread']);
    for (const w of WHEELS) for (const r of RARITIES) expect(FATES.some(f => f.wheel === w.id && f.rarity === r), `${w.id} ${r}`).toBe(true);
    expect(WHEEL.stone.one).toBeLessThan(WHEEL.brush.one);
    expect(WHEEL.stone.ten).toBe(WHEEL.stone.one * 9);
  });
  it('a draw gives only fates of its own wheel', () => {
    for (const w of WHEELS) for (const f of draw(w.id, fresh(), 10, Math.random).results) expect(FATES.find(x => x.id === f.id)!.wheel).toBe(w.id);
  });
  it('Earth or better at least every tenth draw; a ten-draw holds a Profound or better', () => {
    const r = draw('brush', fresh(), 10, always(0.99));   // the dice would give only Yellow
    expect(r.results[9].rarity).toBe('earth');
    expect(r.results.slice(0, 9).every(x => x.rarity === 'yellow')).toBe(true);
    expect(PITY_EARTH).toBe(10);
  });
  it('Heaven by the 50th draw at the latest, and the count starts again', () => {
    let w = fresh(), heaven = -1;
    for (let i = 1; i <= PITY_HEAVEN && heaven < 0; i++) { const r = draw('stone', w, 1, always(0.99)); w = r.wheel; if (r.results[0].rarity === 'heaven') heaven = i; }
    expect(heaven).toBe(PITY_HEAVEN);
    expect(w.counts.heaven).toBe(0);
  });
  it('a duplicate raises a star; past three it returns Soul Remnant', () => {
    let w = fresh();
    const one = seq([0.99, 0]);   // Yellow, and the first fate of that rarity
    const stars: number[] = [];
    for (let i = 0; i < 4; i++) { const r = draw('brush', w, 1, one); w = r.wheel; stars.push(r.results[0].stars); if (i === 3) expect(r.results[0].refund).toBe(WHEEL.brush.refund.yellow); }
    expect(stars).toEqual([1, 2, 3, 3]);
  });
});

describe('a soul and its fates', () => {
  it('casting costs Soul Remnant, keeps the collection and each wheel\'s counts', () => {
    let soul = makeSoul('x', 'regression'); soul.remnant = 1000;
    const r = castWheel(soul, 'stone', 10, Math.random);
    expect(r.soul.remnant).toBe(1000 - WHEEL.stone.ten + r.results.reduce((n, d) => n + d.refund, 0));
    expect(Object.keys(r.soul.collection || {}).length).toBeGreaterThan(0);
    expect(r.soul.wheels?.stone).toBeTruthy(); expect(r.soul.wheels?.brush).toBeUndefined();
    soul.remnant = 1; expect(() => castWheel(soul, 'brush', 1, Math.random)).toThrow(/Needs/);
    expect(() => castWheel(makeSoul('m', 'mortal'), 'stone', 1, Math.random)).toThrow();
  });
  it('fates chosen for a life: slots by Soul Level, Heaven takes two, one root and one family', () => {
    let soul = makeSoul('x', 'regression');
    soul.collection = { 'root-heavenly': 1, 'root-three': 2, 'iron-bones': 1, 'born-merchant': 1, 'born-hunter': 1 };
    expect(slotsFor(soul)).toBe(1);
    expect(whyNotFate(soul, 'root-heavenly')).toMatch(/slots/);
    soul.earned = 300; expect(slotsFor(soul)).toBe(fateSlots(4));   // Soul Level 4: three slots
    soul = toggleFate(soul, 'root-heavenly');
    expect(whyNotFate(soul, 'root-three')).toMatch(/one root/);
    soul = toggleFate(soul, 'born-merchant');
    expect(whyNotFate(soul, 'born-hunter')).toMatch(/slots|one family/);
    expect(fatesForLife(soul)).toEqual([{ id: 'root-heavenly', stars: 1 }, { id: 'born-merchant', stars: 1 }]);
    expect(whyNotFate(soul, 'night-eyes')).toMatch(/collection/);
  });
  it('a life is born with its fates: the root, the family, the body, the torn page, the catch', () => {
    let s: GameState = newLife(21, 'regression', { fates: [{ id: 'root-dual', stars: 2 }, { id: 'born-merchant', stars: 1 }, { id: 'torn-page', stars: 1 }, { id: 'spike-born', stars: 1 }] });
    s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male');
    expect(s.char.background).toBe('merchant');
    expect(s.char.roots.kind).toBe('dual');
    expect(s.flags.tornPage).toBe(true); expect(s.char.items).toContain('A torn page');
    expect(s.char.taint).toBeGreaterThan(0);
  });
});
