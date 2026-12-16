// Update 057 (REGRESSION.md §4, §4.1, §12 tests 5 and 11): the reckoning at the end of a Regression life.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { die } from '../src/engine/core';
import { reckon, emptyLedger, furthest, STEP_PAY, FIRST_REALM, NATURAL_END, FLOOR, CHILD_FLOOR, deedKinds } from '../src/engine/reckoning';
import { makeSoul, closeLife } from '../src/save/souls';
import { chronicle, type GameState } from '../src/engine/state';

function life(seed = 3, age = 30): GameState {
  let s = newGame(seed); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'regression');
  if (s.scene.id.startsWith('open.')) s = act(s, choicesOf(s).find(c => !c.locked)!.id);
  s.char.ageMonths = age * 12; s.char.lifespan = 70;
  return s;
}
const total = (s: GameState, l = emptyLedger()) => reckon(s, l).total;

describe('the reckoning', () => {
  it('a death before sixteen earns only the small floor, and nothing else', () => {
    const s = life(3, 12); s.char.realm = 'qi'; s.char.stage = 5;
    const r = reckon(s, emptyLedger());
    expect(r.total).toBe(CHILD_FLOOR); expect(r.lines.map(l => l.key)).toEqual(['floor']);
  });
  it('every life from sixteen on earns at least the floor', () => {
    const s = life(3, 20); s.knowledge.records = {}; s.chronicle = []; s.flags.visits = {};
    expect(total(s)).toBe(FLOOR);
  });
  it('years lived are worth nothing: the same life, older (but not at its end), earns the same', () => {
    const a = life(4, 25), b = structuredClone(a); b.char.ageMonths = 50 * 12;
    expect(total(b)).toBe(total(a));
  });
  it('how far it got, by the table', () => {
    const s = life(5, 30);
    const cases: [Partial<GameState['char']>, string][] = [[{ realm: 'qi', stage: 1 }, 'qi13'], [{ realm: 'qi', stage: 6 }, 'qi49'], [{ realm: 'qi', stage: 12 }, 'qi1015'], [{ realm: 'foundation', stage: 0 }, 'foundation'], [{ realm: 'core', stage: 0, core: 3 }, 'core']];
    for (const [c, step] of cases) { const x = structuredClone(s); Object.assign(x.char, c); expect(furthest(x)).toBe(step); }
    expect(STEP_PAY.foundation).toBe(80); expect(STEP_PAY.soul).toBe(400);
  });
  it('a first is paid once per soul, ever', () => {
    const s = life(6, 30); s.char.realm = 'foundation'; s.char.stage = 0;
    const r1 = reckon(s, emptyLedger());
    expect(r1.lines.filter(l => l.key.startsWith('realm:')).map(l => l.amount)).toEqual([FIRST_REALM, FIRST_REALM]);
    const r2 = reckon(s, r1.ledger);
    expect(r2.lines.some(l => l.key.startsWith('realm:'))).toBe(false);
    expect(r2.lines.some(l => l.key === 'know' || l.key === 'regions')).toBe(false);   // the same knowledge and lands, again: nothing
    expect(r2.total).toBeLessThan(r1.total);
  });
  it('the same kind of deed pays 100%, then 50%, then 25% (3 each at first)', () => {
    const s = life(7, 30); s.chronicle = [];
    for (const t of ['Killed a wolf.', 'Married Wu Lan.', 'Saved a child from the river.', 'Bought a field.']) chronicle(s, t);
    expect(deedKinds(s).sort()).toEqual(['bought', 'killed', 'married', 'saved']);
    const pay = (l: ReturnType<typeof reckon>) => l.lines.find(x => x.key === 'deeds')?.amount || 0;
    const r1 = reckon(s, emptyLedger()), r2 = reckon(s, r1.ledger), r3 = reckon(s, r2.ledger);
    expect([pay(r1), pay(r2), pay(r3)]).toEqual([12, 6, 3]);
  });
  it('going somewhere, being born and dying are not deeds', () => {
    const s = life(8, 30); s.chronicle = [];
    for (const t of ['Born in Ashen Reed Village.', 'Went to Black Marsh Market.', 'Left home for Riverfork City.', 'Died at 30. Killed by a wolf.']) chronicle(s, t);
    expect(deedKinds(s)).toEqual([]);
  });
  it('a life that runs its course gets +5', () => {
    const s = life(9, 66); s.flags.deathCause = 'Old age';
    expect(reckon(s, emptyLedger()).lines.find(l => l.key === 'natural')?.amount).toBe(NATURAL_END);
    const t = life(9, 30); t.flags.deathCause = 'Killed by a wolf';
    expect(reckon(t, emptyLedger()).lines.some(l => l.key === 'natural')).toBe(false);
  });
});

describe('closing a life, for the soul', () => {
  it('a Regression soul earns its Soul Remnant once; counting again changes nothing', () => {
    const s = life(10, 30); die(s, 'Killed by a wolf');
    const soul = makeSoul('Old Ash', 'regression');
    const a = closeLife(soul, s, 'Year 4840');
    expect(a.total).toBeGreaterThanOrEqual(FLOOR);
    expect(a.soul.remnant).toBe(a.total); expect(a.soul.earned).toBe(a.total);
    expect(a.soul.lives[0].remnant).toBe(a.total);
    const b = closeLife(a.soul, s, 'Year 4840');
    expect(b.total).toBe(0); expect(b.soul).toBe(a.soul);
  });
  it("the Mortal's Path earns nothing", () => {
    const s = life(11, 30); die(s, 'Killed by a wolf');
    const r = closeLife(makeSoul('One life', 'mortal'), s, 'Year 4840');
    expect(r.total).toBe(0); expect(r.soul.remnant).toBe(0); expect(r.soul.lives.length).toBe(1);
  });
});
