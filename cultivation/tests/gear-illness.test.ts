// Gear (update 026) and falling ill (update 026).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction } from '../src/engine/knowledge';
import { after } from '../src/data/scenes/flow';
import { addNpc } from '../src/engine/core';
import { pass } from '../src/engine/time';
import { playerPower, playerSpeed } from '../src/engine/combat';
import { GEAR, giveGear, equip, gearStats } from '../src/data/gear';
import { wearItem, takeOff } from '../src/data/scenes/bag';
import { goToPerson } from '../src/data/scenes/people';
import { bagOf } from '../src/data/items';
import { belongingsPanel } from '../src/ui/render';
import { migrate } from '../src/save/migrations';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 22 * 12; s.char.coins = 400; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}

describe('gear', () => {
  it('a smith sells it; it goes on if the slot is empty; worn gear changes the numbers', () => {
    let s = life(); expect(choicesOf(s).map(c => c.id)).toContain('smith');
    const p0 = playerPower(s); s = act(s, 'smith'); s = act(s, 'buy:ironbar');
    expect(s.char.gear?.weapon).toBe('ironbar'); expect(playerPower(s)).toBeGreaterThan(p0);
    s = act(s, 'buy:leather'); expect(gearStats(s).guard).toBeCloseTo(0.1); expect(playerSpeed(s)).toBeLessThan(playerSpeed(life()));
  });
  it('put on and take off from the bag; health bonuses come and go with the item', () => {
    let s = life(2); giveGear(s, 'jadePendant'); expect(bagOf(s).some(e => e.key.startsWith('gear:'))).toBe(true);
    const h = s.char.maxHealth; s = wearItem(s, 'jadePendant'); expect(s.char.maxHealth).toBe(h + 20); expect(s.char.kit).toEqual([]);
    s = takeOff(s, 'neck'); expect(s.char.maxHealth).toBe(h); expect(s.char.kit).toEqual(['jadePendant']);
    const k = bagOf(s).find(e => e.key.startsWith('gear:'))!.key; expect(belongingsPanel(s, k)).toContain('data-wear="jadePendant"'); expect(belongingsPanel(s, k)).toContain('Grandmothers say');
  });
  it('spirit gear does nothing for a mortal; a sect dresses you; old flying swords become real swords', () => {
    const s = life(3); giveGear(s, 'spiritSword'); equip(s, 'spiritSword'); expect(gearStats(s).power).toBe(0);
    s.char.realm = 'qi'; s.char.stage = 1; expect(gearStats(s).power).toBeCloseTo(GEAR.spiritSword.power!);
    const old: any = life(4); old.schema = 9; delete old.char.gear; delete old.char.kit; old.flags.flyingSword = true;
    expect(migrate(JSON.parse(JSON.stringify(old))).char.gear?.weapon).toBe('flyingSword');
  });
});

describe('people close to you fall ill before they die', () => {
  const close = (s: GameState, opinion = 70) => { const n = addNpc(s, 'friend', 'female', 50, 'kind', false, 'Lin Yue', 'yue', s.location); n.met = true; n.opinion = opinion; return n; };
  it('a close friend who catches a fever does not die that month: they fall ill, and you are shown it', () => {
    let seen = false;
    for (let seed = 1; seed < 400 && !seen; seed++) {
      const s = life(seed); const n = close(s); n.bornT = s.t - 70 * 12; n.lifespan = 200;
      withAction('t', () => pass(s, 12, { quiet: true }));
      if (n.ailing) { expect(n.alive).toBe(true); seen = true; }
    }
    expect(seen).toBe(true);
  });
  it('old age comes a year early, as a long illness you can sit with', () => {
    const s = life(5); const n = close(s); n.bornT = s.t - 79 * 12; n.lifespan = 80;
    withAction('t', () => pass(s, 1, { quiet: true }));
    expect(n.alive).toBe(true); expect(n.ailing?.cause).toBe('Old age');
  });
  it('if they hide it, you see the signs when you visit, and can ask', () => {
    let s = life(6); const n = close(s); n.ailing = { cause: 'A cough that would not stop', left: 5, hidden: true };
    s = goToPerson(s, 'yue'); expect(s.log.slice(-3).map(l => l.t).join(' ')).toMatch(/coughs into a sleeve/);
    s = act(s, 'chat'); expect(choicesOf(s).map(c => c.id)).toContain('askill'); s = act(s, 'askill');
    expect(s.scene.id).toBe('ail.see'); s = act(s, 'doctor'); expect(s.npcs.yue.ailing?.treated).toBeGreaterThan(0);
  });
  it('word reaches you from far away about family', () => {
    const s = life(7); const m = addNpc(s, 'mother', 'female', 60, 'kind', true, 'Su Ling', 'mum', 'village'); m.ailing = { cause: 'A fever', left: 6, hidden: false };
    withAction('t', () => after(s, 'riverfork', 0.3));
    expect(s.scene.id).toBe('ail.word'); expect(choicesOf(s).map(c => c.id)).toEqual(expect.arrayContaining(['go', 'money', 'cannot'])); void m;
  });
  it('strangers still die suddenly', () => {
    let sudden = false;
    for (let seed = 1; seed < 400 && !sudden; seed++) {
      const s = life(seed); const n = addNpc(s, 'stranger', 'male', 70, 'kind', false, 'Nobody', 'nobody', 'capital'); n.lifespan = 200;
      withAction('t', () => pass(s, 12, { quiet: true }));
      if (!n.alive) { expect(n.ailing).toBeUndefined(); sudden = true; }
    }
    expect(sudden).toBe(true);
  });
});
