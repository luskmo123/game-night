// Spare dao infants (update 034): each takes one death meant for you. Never old age.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { die } from '../src/engine/core';
import { withAction } from '../src/engine/knowledge';
import { infantCap } from '../src/data/scenes/soul';

function soul(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  const c = s.char; c.realm = 'core'; c.core = 5; c.soul = 2; c.stage = 0; c.qi = 100000; c.ageMonths = 300 * 12; c.lifespan = 1100;
  s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}
describe('dao infants', () => {
  it('one per tribulation survived, and one more per four palaces', () => {
    const s = soul(); expect(infantCap(s)).toBe(2);
    s.char.palaces = Array.from({ length: 4 }, (_, i) => ({ anchor: `x${i}`, name: 'x', t: 0 })); expect(infantCap(s)).toBe(3);
  });
  it('a spare infant takes a killing blow, and is gone', () => {
    const s = soul(); s.char.infants = 1;
    withAction('t', () => die(s, 'Cut down on the road'));
    expect(s.dead).toBe(false); expect(s.char.infants).toBe(0); expect(s.char.health).toBeGreaterThan(0);
    withAction('t', () => die(s, 'Cut down on the road'));
    expect(s.flags.soulFlight || s.dead).toBeTruthy();
  });
  it('it cannot stop old age', () => {
    const s = soul(); s.char.infants = 2;
    withAction('t', () => die(s, 'Old age')); expect(s.dead).toBe(true); expect(s.char.infants).toBe(2);
  });
  it('condensing one takes two years and qi; offered only below the cap', () => {
    const s = soul(); expect(choicesOf(s).some(c => c.id === 'infant')).toBe(true);
    const r = act(s, 'infant'); expect(r.t).toBeGreaterThanOrEqual(s.t + 24); expect(r.char.qi).toBe(70000);
    s.char.infants = 2; expect(choicesOf(s).some(c => c.id === 'infant')).toBe(false);
  });
});
