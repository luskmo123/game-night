// Update 054: the long centuries (world events at a soul's height), the body path through the gate, a soul as its sect's
// ancestor, and second lives that do not stack.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { goto, die, addNpc } from '../src/engine/core';
import { withAction, learnHere } from '../src/engine/knowledge';
import type { GameState } from '../src/engine/state';

function soul(seed = 4) {
  let s = newGame(seed); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  Object.assign(s.char, { realm: 'core', stage: 3, core: 6, soul: 3, qi: 0, ageMonths: 400 * 12, lifespan: 1200, maxHealth: 3000, health: 3000, manual: 'pineBreath', stones: 2000 });
  s.char.stats.daoHeart = 70; s.char.stats.comprehension = 70;
  return s;
}
const run = (s: GameState, f: () => void) => withAction(`t#${s.actions}`, f);

describe('second lives do not stack', () => {
  it('a spare infant saves you; within ten years, nothing else will (not even the soul fleeing)', () => {
    const s = soul(); s.char.infants = 2; s.char.avatar = { name: 'the other', path: 'sit', born: 0 };
    run(s, () => die(s, 'Cut down on the road'));
    expect(s.dead).toBe(false); expect(s.char.infants).toBe(1);
    run(s, () => die(s, 'Cut down again'));
    expect(s.dead).toBe(true); expect(s.flags.soulFlight).toBeUndefined();
  });
  it('after ten years, a rescue can come again', () => {
    const s = soul(); s.char.infants = 2;
    run(s, () => die(s, 'Cut down on the road')); s.t += 121;
    run(s, () => die(s, 'Cut down again'));
    expect(s.dead).toBe(false); expect(s.char.infants).toBe(0);
  });
});

describe('the gate takes a body, too', () => {
  it('a body at the Hundred Gates can cross without a forged soul', () => {
    let s = soul(); s.char.body = { level: 47, xp: 0, method: 'hundredGates' };
    s.flags.arrayKey = true; s.location = 'thunder'; s.scene = { id: 'thunder' };
    run(s, () => learnHere(s, 'place.ancient_array', 'experience'));
    expect(choicesOf(s).find(c => c.id === 'gate')!.locked).toBeFalsy();
    s = act(s, 'gate'); s = act(s, 'cross');
    expect(s.location).toBe('kuanglan');
    expect(s.log.some(l => /open gates/.test(l.t))).toBe(true);
  });
});

describe('the long centuries', () => {
  for (const [scene, choice] of [['hi.fragment', 'in'], ['hi.fragment', 'door'], ['hi.war', 'peace'], ['hi.war', 'out'], ['hi.blood', 'teach'], ['hi.warden', 'think'], ['hi.warden', 'accept']] as const) {
    it(`${scene}: ${choice} plays through`, () => {
      let s = soul(); s.location = 'xuanqiong'; s.scene = { id: 'xuanqiong' };
      run(s, () => goto(s, scene));
      expect(choicesOf(s).map(c => c.id)).toContain(choice);
      s = act(s, choice);
      expect(s.scene.id).toBeTruthy();
    });
  }
  it('refusing the Hand is a fight, and afterwards the sky knows your name', () => {
    let s = soul(); s.location = 'xuanqiong'; s.scene = { id: 'xuanqiong' };
    run(s, () => { const n = addNpc(s, 'senior brother', 'male', 300, 'gentle', false, 'Lu Wen', 'luw', 'xuanqiong'); n.met = true; n.layer = 40; n.opinion = 80; });
    run(s, () => goto(s, 'hi.warden'));
    expect(s.log.some(l => /Lu Wen/.test(l.t))).toBe(true);
    s = act(s, 'refuse');
    expect(s.scene.id).toBe('fight');
  });
  it('someone you hurt long ago comes back as a power', () => {
    let s = soul(); s.location = 'xuanqiong'; s.scene = { id: 'xuanqiong' };
    run(s, () => { const n = addNpc(s, 'rival', 'female', 30, 'proud', false, 'Ye Ling', 'yel', 'coldpine'); n.met = true; n.layer = 8; n.opinion = -60; });
    run(s, () => goto(s, 'hi.grown'));
    expect(s.npcs.yel.layer).toBeGreaterThanOrEqual(36);
    expect(choicesOf(s).map(c => c.id)).toEqual(expect.arrayContaining(['fight', 'sorry']));
  });
});
