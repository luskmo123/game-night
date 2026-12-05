// The gap between realms, and clothes that tell and lie (update 038).
import { describe, it, expect } from 'vitest';
import { newGame, act } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { addNpc } from '../src/engine/core';
import { startFight, foundationStats, tierMult, tierOf } from '../src/engine/combat';
import { attireOf, dressOf, genericFace } from '../src/data/attire';
import { faceOf } from '../src/data/portraits';
import type { GameState } from '../src/engine/state';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.location = 'riverfork'; s.scene = { id: 'riverfork' }; s.char.martial = 20;
  return s;
}
function duel(s: GameState, foe: { power: number; hp: number; speed: number; layer: number }) {
  withAction('t', () => startFight(s, 'rogue', foe));
  for (let r = 0; r < 60 && s.scene.id === 'fight' && !s.dead; r++) s = act(s, 'strike');
  return !s.dead && s.char.health > 1 && s.scene.id !== 'fight';
}

describe('the gap between realms', () => {
  it('each boundary multiplies; Golden Core to Nascent Soul most of all', () => {
    expect(tierOf(0)).toBe(0); expect(tierOf(15)).toBe(1); expect(tierOf(16)).toBe(2); expect(tierOf(26)).toBe(3); expect(tierOf(36)).toBe(4);
    expect(tierMult(2, 1)).toBeCloseTo(1.4); expect(tierMult(4, 3)).toBeCloseTo(4); expect(tierMult(1, 4)).toBeLessThan(0.1);
  });
  it('a peak cultivator of one realm does not beat the next realm head-on', () => {
    let wins = 0;
    for (let i = 0; i < 20; i++) { const s = life(i + 1); s.char.realm = 'qi'; s.char.stage = 14; s.char.maxHealth = s.char.health = 200; if (duel(s, { ...foundationStats(0, 2) })) wins++; }
    expect(wins).toBe(0);
  });
  it('an early Nascent Soul crushes a peak Golden Core, and the soul can always step away from lower realms', () => {
    let wins = 0;
    for (let i = 0; i < 20; i++) { const s = life(i + 1); s.char.realm = 'core'; s.char.soul = 1; s.char.core = 5; s.char.maxHealth = s.char.health = 860; if (duel(s, { power: 1250, hp: 560, speed: 280, layer: 33 })) wins++; }
    expect(wins).toBe(20);
    let s = life(3); s.char.realm = 'core'; s.char.soul = 1; s.char.core = 5; s.char.maxHealth = s.char.health = 860;
    withAction('t', () => startFight(s, 'rogue', { power: 1250, hp: 560, speed: 2000, layer: 33 }));
    s = act(s, 'flee'); expect(s.scene.id).not.toBe('fight');
  });
});

describe('circumstances: the only way up', () => {
  const qiPeak = (seed: number) => { const s = life(seed); s.char.realm = 'qi'; s.char.stage = 14; s.char.maxHealth = s.char.health = 200; return s; };
  const fightWith = (seed: number, seals: number) => {
    let s = qiPeak(seed); s.char.talismans.swordSeal = seals; withAction('t', () => startFight(s, 'rogue', { ...foundationStats(0, 2) }));
    for (let r = 0; r < 80 && s.scene.id === 'fight' && !s.dead; r++) s = act(s, (s.char.talismans.swordSeal || 0) > 0 ? 'tal-swordSeal' : 'strike');
    return s.scene.id === 'fight.mercy';
  };
  it('a seal made by someone above you can, rarely, let you kill above your realm', () => {
    let bare = 0, sealed = 0;
    for (let i = 0; i < 60; i++) { if (fightWith(i + 1, 0)) bare++; if (fightWith(i + 1, 2)) sealed++; }
    expect(bare).toBe(0); expect(sealed).toBeGreaterThan(0); expect(sealed).toBeLessThan(30);
  });
  it('running from above is possible, and an escape art makes it likelier', () => {
    const away = (art: boolean) => { let n = 0; for (let i = 0; i < 40; i++) { let s = qiPeak(i + 1); if (art) s.char.arts.push('silkStep'); withAction('t', () => startFight(s, 'rogue', { ...foundationStats(0, 2) }));
      for (let r = 0; r < 40 && s.scene.id === 'fight' && !s.dead; r++) s = act(s, 'flee'); if (!s.dead && s.char.health > 1) n++; } return n; };
    const bare = away(false), art = away(true);
    expect(bare).toBeGreaterThan(5); expect(art).toBeGreaterThanOrEqual(bare);
  });
});

describe('clothes tell, and lie', () => {
  it('everyone has a face: their own, or one from the library that fits them', () => {
    const s = life(); const n = withAction('t', () => addNpc(s, 'neighbour', 'female', 70, 'kind', false, 'Old Yu', 'yu1', 'riverfork'));
    expect(faceOf(s, n)).toBe(genericFace(s, n)); expect(faceOf(s, n)).toMatch(/^gf-(poor|plain|rich)-f-o$/);
  });
  it('a cultivator\'s clothes show their path and their realm', () => {
    const s = life(); const n = withAction('t', () => addNpc(s, 'disciple', 'male', 25, 'honest', false, 'Pine Boy', 'pb1', 'coldpine')); n.layer = 9;
    expect(dressOf(s, n).group).toBe('coldpine'); expect(attireOf(s, n)).toMatch(/pine needles/); expect(attireOf(s, n)).toMatch(/cold sheen/);
  });
  it('a deep cultivator who keeps a low profile dresses like nobody; only a sharp eye notices', () => {
    const s = life();
    let hidden: ReturnType<typeof addNpc> | undefined;
    for (let i = 0; i < 40 && !hidden; i++) { const n = withAction('t', () => addNpc(s, 'sweeper', 'male', 120, 'quiet', false, `Sweeper ${i}`, `sw${i}`, 'riverfork')); n.layer = 24; if (dressOf(s, n).lie === 'hide') hidden = n; }
    expect(hidden).toBeTruthy();
    expect(attireOf(s, hidden!)).not.toMatch(/too steady/);   // a mortal sees a servant
    s.char.stats.sense = 90; expect(attireOf(s, hidden!)).toMatch(/too steady/);
  });
  it('mourning and corruption mark what someone wears', () => {
    const s = life(); const n = withAction('t', () => addNpc(s, 'neighbour', 'male', 40, 'kind', false, 'Wen', 'w2', 'riverfork'));
    (n as any).griefT = s.t; expect(attireOf(s, n)).toMatch(/mourning white/);
  });
});
