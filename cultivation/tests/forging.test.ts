// Update 051: Soul Forging, the laws a forged soul calls down, the avatar, the Hundred Gates, and the ship from the stars.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { goto, die } from '../src/engine/core';
import { withAction, learnHere } from '../src/engine/knowledge';
import { SOUL_NEED, FORGE_NEED, cultivate, inForging, atWall, wallKey } from '../src/engine/cultivation';
import { qiLevel, readLevel } from '../src/engine/standing';
import { startFight, playerPower } from '../src/engine/combat';
import { bodyTitle } from '../src/data/body';
import type { GameState } from '../src/engine/state';

function life(seed = 3) {
  let s = newGame(seed); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  return s;
}
const run = (s: GameState, fn: () => void) => withAction(`t#${s.actions}`, fn);
function fiveTimesTried(seed = 3) {
  const s = life(seed); const c = s.char;
  c.realm = 'core'; c.stage = 3; c.core = 6; c.soul = 5; c.qi = SOUL_NEED[5]; c.manual = 'pineBreath'; c.roots = { kind: 'three', purity: { wood: 50, fire: 40, water: 30 } };
  c.ageMonths = 600 * 12; c.lifespan = 1100; c.maxHealth = 2000; c.health = 2000; c.stats.daoHeart = 75; s.location = 'moling';
  run(s, () => { for (const k of ['cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core', 'cult.nascent_soul']) learnHere(s, k, 'experience'); });   // what a soul tried five times knows
  return s;
}

describe('Soul Forging', () => {
  it('a soul tried five times can be forged in the Weeping Valley: heat, hammer, quench', () => {
    let done: GameState | null = null;
    for (let seed = 1; seed <= 20 && !done; seed++) {
      let s = fiveTimesTried(seed);
      run(s, () => goto(s, 'fz.weeping'));
      expect(choicesOf(s).map(c => c.id)).toContain('forge');
      s = act(s, 'forge'); s = act(s, 'go'); s = act(s, 'endure'); s = act(s, 'keep'); s = act(s, 'blood');
      if (!s.dead && inForging(s)) done = s;
    }
    expect(done).not.toBeNull();
    const s = done!;
    expect(s.char.forged).toBe(1); expect(s.char.lifespan).toBeGreaterThanOrEqual(2000);
    expect(s.char.secrets).toContain('thunder');
    expect(qiLevel(s)).toBeGreaterThanOrEqual(46);
    expect(s.knowledge.knownTerms).toContain('Soul Forging');
  });
  it('each stage needs one more law, and a wall stands between middle and late', () => {
    const s = fiveTimesTried(); s.char.forged = 3; s.char.secrets = ['thunder', 'sorrow']; s.char.qi = FORGE_NEED[3] - 10; s.location = 'coldpine';
    run(s, () => cultivate(s, 12));
    expect(s.char.forged).toBe(3);                                         // two laws, the third stage wants three
    expect(s.log.some(l => /law to hold/.test(l.t))).toBe(true);
    s.char.forged = 2; s.char.qi = FORGE_NEED[2];
    expect(atWall(s)).toBe(true); expect(wallKey(s)).toBe('forge');
  });
  it('laws are called down in a fight, once each', () => {
    const s = fiveTimesTried(); s.char.forged = 1; s.char.secrets = ['thunder', 'life']; s.knowledge.knownTerms.push('law of heaven');
    run(s, () => startFight(s, 'wolf', { power: playerPower(s), hp: 99999, speed: 50 }));
    const ids = choicesOf(s).map(c => c.id);
    expect(ids).toContain('law-thunder'); expect(ids).toContain('law-life');
    const hp0 = s.combat!.hp;
    const t = act(s, 'law-thunder');
    expect(t.combat!.hp).toBeLessThan(hp0);
    expect(choicesOf(t).map(c => c.id)).not.toContain('law-thunder');
  });
  it('an avatar sits for you, and if the body dies you wake in it, once', () => {
    let s = fiveTimesTried(); s.char.forged = 1; s.char.secrets = ['thunder']; s.char.qi = 200000; s.location = 'coldpine'; s.scene = { id: 'coldpine' };
    run(s, () => goto(s, 'fs.avatar'));
    s = act(s, 'blood');
    expect(s.char.avatar?.path).toBe('sit');
    run(s, () => die(s, 'Cut down on a mountain road'));
    expect(s.dead).toBe(false); expect(s.char.avatar).toBeNull();
  });
  it('a forged soul reads as Soul Forging to those who know the words', () => {
    const s = fiveTimesTried(); s.char.forged = 2; s.knowledge.knownTerms.push('Nascent Soul', 'Soul Forging');
    expect(readLevel(s, 44)).toMatch(/^Nascent Soul/);
    s.char.forged = 1; s.char.soul = 5;
    expect(readLevel(s, 52)).toMatch(/^Soul Forging/);
  });
});

describe('the world above the world', () => {
  it('the ship comes; asking the surveyor teaches you the name of the stars', () => {
    let s = fiveTimesTried(); s.char.soul = 3; s.char.qi = 0;
    run(s, () => goto(s, 'sv.ship'));
    expect(s.flags.surveyShip).toBeDefined();
    s = act(s, 'go'); s = act(s, 'ask');
    expect(s.knowledge.records['world.azure_ember']).toBeTruthy();
  });
});

describe('the Hundred Gates', () => {
  it('a body past the marrow opens gates, and can strike from across the room', () => {
    const s = life(); s.char.body = { level: 47, xp: 0, method: 'hundredGates' };
    expect(bodyTitle(47)).toBe('The Hundred Gates · the Hundred Gates, twenty-seven open, second level');
    run(s, () => startFight(s, 'wolf', { power: 100, hp: 99999, speed: 50 }));
    expect(choicesOf(s).map(c => c.id)).toContain('gatestrike');
  });
});

describe('the gate off Cangwu (update 053)', () => {
  it('the key and the ring are not enough without a forged soul; with one, you come out on Kuanglan, and can go home', () => {
    let s = fiveTimesTried(); s.flags.arrayKey = true; s.location = 'thunder'; s.scene = { id: 'thunder' };
    run(s, () => learnHere(s, 'place.ancient_array', 'experience'));
    const locked = choicesOf(s).find(c => c.id === 'gate')!;
    expect(locked.locked).toMatch(/forged/);
    s.char.forged = 1; s.char.secrets = ['thunder'];
    expect(choicesOf(s).find(c => c.id === 'gate')!.locked).toBeFalsy();
    s = act(s, 'gate'); s = act(s, 'cross');
    expect(s.dead).toBe(false); expect(s.location).toBe('kuanglan');
    expect(s.knowledge.records['place.kuanglan']).toBeTruthy();
    s = act(s, 'ok');
    expect(choicesOf(s).map(c => c.id)).toContain('home');
    s = act(s, 'home'); expect(s.location).toBe('thunder');
  });
});
