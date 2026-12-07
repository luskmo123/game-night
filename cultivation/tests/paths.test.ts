// Update 043: the body path, luck that improves a root, walls that tell you when pushing is the wrong way, sect people
// who cultivate, marriages that are their own story, several companions, method grades, and the stones' name.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { addNpc } from '../src/engine/core';
import { withAction } from '../src/engine/knowledge';
import { learnBody, temper, atBodyWall, breakBody, bodyLevel } from '../src/engine/body';
import { playerLevel } from '../src/engine/standing';
import { playerPower } from '../src/engine/combat';
import { improveRoot } from '../src/data/scenes/body';
import { marryRefusal } from '../src/data/scenes/bonds';
import { patience } from '../src/engine/npclife';
import { methodGrade, MANUALS } from '../src/data/manuals';
import { newPet, swapPet, othersOf, keepOthers } from '../src/data/pets';
import { callPet } from '../src/data/scenes/pets';
import { push, qiNeed } from '../src/engine/cultivation';
import { goto } from '../src/engine/core';
import { knowsStones, stonesText } from '../src/engine/words';
import type { GameState } from '../src/engine/state';

function life(seed = 3) {
  let s = newGame(seed); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  return s;
}
const run = (s: GameState, fn: () => void) => withAction(`t#${s.actions}`, fn);

describe('the body path', () => {
  it('needs no root, climbs on the same scale as qi, and makes you stronger', () => {
    const s = life(); s.char.roots = { kind: 'none', purity: {} }; s.char.coins = 9999; s.char.stones = 9999;
    const p0 = playerPower(s);
    run(s, () => learnBody(s, 'bellBody', 'test'));
    for (let i = 0; i < 40 && !atBodyWall(s); i++) run(s, () => temper(s, 3, true));
    expect(bodyLevel(s)).toBe(5);
    expect(atBodyWall(s)).toBe(true);
    expect(playerLevel(s)).toBe(5);
    expect(playerPower(s)).toBeGreaterThan(p0 * 3);
    s.char.body!.forge = 4;
    let broke = false; for (let i = 0; i < 6 && !broke && !s.dead; i++) run(s, () => { broke = breakBody(s); });
    expect(broke).toBe(true); expect(bodyLevel(s)).toBe(6);
  });
  it('a method carries you only so far', () => {
    const s = life(); s.char.coins = 9999;
    run(s, () => learnBody(s, 'ironShirt', 'test'));
    for (let i = 0; i < 80; i++) run(s, () => temper(s, 3, true));
    expect(bodyLevel(s)).toBe(5); expect(atBodyWall(s)).toBe(false);
    expect(s.log.some(l => /nothing more to teach/.test(l.t))).toBe(true);
  });
  it('the testing stone points the dark-stone ones to it, and anyone can find a method', () => {
    const s = life(); s.char.roots = { kind: 'none', purity: {} };
    s.location = 'blackmarsh'; s.scene = { id: 'blackmarsh' }; s.char.coins = 100;
    expect(choicesOf(s).map(c => c.id)).toContain('marshhide');
  });
});

describe('luck', () => {
  it('a root can be washed clearer: none → five → four → three → dual', () => {
    const s = life(); s.char.roots = { kind: 'none', purity: {} };
    for (const k of ['five', 'four', 'three', 'dual']) { run(s, () => improveRoot(s, 'test')); expect(s.char.roots.kind).toBe(k); }
    expect(Object.keys(s.char.roots.purity).length).toBe(2);
  });
});

describe('walls', () => {
  it('after failing the same wall twice, the narrator says pushing is not the way', () => {
    let s = life(7); s.char.realm = 'qi'; s.char.stage = 11; s.char.qi = 99999; s.char.cracks = 0; s.char.stats.daoHeart = 50;
    let tries = 0;
    for (let i = 0; i < 12 && !s.dead && tries < 3; i++) run(s, () => { const r = push(s); if (r !== 'broke') tries++; s.char.cracks = 0; s.char.qi = 99999; if (r === 'regress') { s.char.realm = 'qi'; s.char.stage = 11; } });
    if (!s.dead) expect(s.log.some(l => /pushing harder may not be the answer|does not care how hard you push/.test(l.t))).toBe(true);
  });
});

describe('the chance is shown (update 044)', () => {
  it('the wall says its chance, the push button carries it, and a failure says it again', () => {
    const s = life(5); s.char.realm = 'qi'; s.char.stage = 11; s.char.qi = qiNeed(13); s.char.cracks = 0;
    run(s, () => goto(s, 'wall.ready'));
    expect(s.log.some(l => /Chance: \d+%\./.test(l.t))).toBe(true);
    expect(choicesOf(s).find(c => c.id === 'push')!.hint).toMatch(/Chance: \d+%/);
    let failed = false; for (let i = 0; i < 10 && !failed && !s.dead; i++) run(s, () => { const r = push(s); s.char.cracks = 0; if (r !== 'broke') failed = true; });
    if (failed && !s.dead) expect(s.log.some(l => /The chance was \d+%/.test(l.t))).toBe(true);
  });
});

describe('people', () => {
  it('everyone at a sect cultivates (servants excepted); a court master is not a mortal', () => {
    const s = life();
    let master: any, servant: any, disciple: any;
    run(s, () => { master = addNpc(s, 'master of the Court', 'male', 260, 'cold', false, 'Test Master', 'tmaster', 'corpsecourt'); servant = addNpc(s, 'servant', 'male', 30, 'quiet', false, 'Test Servant', 'tservant', 'coldpine'); disciple = addNpc(s, 'outer disciple', 'female', 19, 'proud', false, 'Test Disciple', 'tdisc', 'coldpine'); });
    expect(master.layer).toBeGreaterThanOrEqual(26);
    expect(servant.layer || 0).toBe(0);
    expect(disciple.layer).toBeGreaterThanOrEqual(1);
  });
  it('how long someone waits for you depends on how long they have: a mortal a few years, a cultivator far longer', () => {
    const s = life();
    for (let i = 0; i < 12; i++) {
      let m: any, c: any;
      run(s, () => { m = addNpc(s, 'neighbour', 'female', 22, 'proud', false, `Mortal ${i}`, `tm${i}`, s.location); c = addNpc(s, 'outer disciple', 'female', 22, 'proud', false, `Cult ${i}`, `tc${i}`, 'coldpine'); });
      m.layer = 0; c.layer = 6;
      expect(patience(s, m)).toBeGreaterThanOrEqual(1); expect(patience(s, m)).toBeLessThanOrEqual(7);
      expect(patience(s, c)).toBeGreaterThanOrEqual(10);
    }
  });
  it('you cannot marry someone who is already married', () => {
    const s = life();
    let n: any; run(s, () => { n = addNpc(s, 'neighbour', 'female', 25, 'gentle', false, 'Test Wife', 'twife', s.location); });
    n.partner = 'Someone Else'; n.opinion = 100; s.flags[`heart:${n.id}`] = 3;
    expect(marryRefusal(s, n)).toMatch(/I am married/);
  });
});

describe('companions', () => {
  it('a second companion does not replace the first: the first waits with the others, and can be called back', () => {
    const a = life(); run(a, () => { newPet(a, 'cat', 'Ash', 30); });
    const b = structuredClone(a); run(b, () => { newPet(b, 'hawk', 'Wind', 30); });
    expect(keepOthers(a, b)).toBe(true);
    expect(b.char.beast!.name).toBe('Wind'); expect(othersOf(b).map(p => p.name)).toEqual(['Ash']);
    expect(keepOthers(a, b)).toBe(false);                                          // never twice
    const c = callPet(b, 0);
    expect(c.char.beast!.name).toBe('Ash'); expect(othersOf(c).map(p => p.name)).toEqual(['Wind']);
    expect(swapPet(c, 0)).toBe(true); expect(c.char.beast!.name).toBe('Wind');
  });
});

describe('small things', () => {
  it('breathing methods have grades', () => {
    expect(methodGrade(MANUALS.pineBreath).rank).toBe(1);
    expect(methodGrade(MANUALS.hengBreath).rank).toBe(2);
    expect(methodGrade(MANUALS.marshBreath).quality).toBe('flawed');
  });
  it('once you know the word, the stones are spirit stones', () => {
    const s = life();
    expect(stonesText(s, 3)).toBe('3 warm white stones');
    (s.knowledge as any).words = { 'spirit stone': { heard: 1, at: [], first: 0, meaning: 'told', text: 'x', by: 'y' } };
    expect(knowsStones(s)).toBe(true); expect(stonesText(s, 3)).toBe('3 spirit stones');
  });
});
