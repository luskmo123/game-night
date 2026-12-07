// Update 043: the body path, luck that improves a root, walls that tell you when pushing is the wrong way, sect people
// who cultivate, marriages that are their own story, several companions, method grades, and the stones' name.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { addNpc } from '../src/engine/core';
import { withAction, learnHere } from '../src/engine/knowledge';
import { addBoxer } from '../src/data/scenes/village';
import { learnBody, temper, atBodyWall, breakBody, bodyLevel, needsKindling, forgeByFight, trainByFight, bodyGuard, otherShare } from '../src/engine/body';
import { die } from '../src/engine/core';
import { pass } from '../src/engine/time';
import { bodyTitle } from '../src/data/body';
import { playerLevel, readLevel } from '../src/engine/standing';
import { playerPower } from '../src/engine/combat';
import { improveRoot } from '../src/data/scenes/body';
import { marryRefusal } from '../src/data/scenes/bonds';
import { patience, acquaintance } from '../src/engine/npclife';
import { methodGrade, MANUALS } from '../src/data/manuals';
import { newPet, swapPet, othersOf, keepOthers } from '../src/data/pets';
import { callPet } from '../src/data/scenes/pets';
import { push, qiNeed, monthlyGain, cultivate, atWall, wallKey, breakChance } from '../src/engine/cultivation';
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
    expect(bodyLevel(s)).toBe(3);                                                  // the first wall, where the qi path has its own
    expect(atBodyWall(s)).toBe(true);
    expect(playerLevel(s)).toBe(3);
    expect(playerPower(s)).toBeGreaterThan(p0 * 2);
    s.char.body!.forge = 4;
    let broke = false; for (let i = 0; i < 6 && !broke && !s.dead; i++) run(s, () => { broke = breakBody(s); });
    expect(broke).toBe(true); expect(bodyLevel(s)).toBe(4);
  });
  it('a method carries you only so far', () => {
    const s = life(); s.char.coins = 9999;
    run(s, () => learnBody(s, 'ironShirt', 'test'));
    s.char.body!.level = 6; s.char.body!.xp = 0;
    for (let i = 0; i < 40; i++) run(s, () => temper(s, 3, true));
    expect(bodyLevel(s)).toBe(6); expect(atBodyWall(s)).toBe(false);
    expect(s.log.some(l => /nothing more to teach/.test(l.t))).toBe(true);
  });
  it('the realms stand beside the qi realms, with stages of their own', () => {
    expect(bodyTitle(2)).toBe('Tempering · Bronze Skin, second level');
    expect(bodyTitle(8)).toBe('Tempering · Steel Sinew, second level');
    expect(bodyTitle(14)).toBe('Tempering · Jade Bone, second level');
    expect(bodyTitle(16)).toBe('The Five Furnaces · the Heart Furnace, first level');
    expect(bodyTitle(35)).toBe('Mercury Blood · Mercury Blood, peak');
    expect(bodyTitle(44)).toBe('Jade Marrow · Jade Marrow, fifth washing, first level');
  });
  it('the door into the Five Furnaces needs a fire from outside', () => {
    const s = life(); s.char.stones = 9999;
    run(s, () => learnBody(s, 'boneForge', 'test'));
    s.char.body!.level = 15; s.char.body!.xp = 99999; s.char.body!.forge = 4;
    expect(atBodyWall(s)).toBe(true); expect(needsKindling(s)).toBe(true);
    run(s, () => goto(s, 'body.ready'));
    expect(choicesOf(s).find(c => c.id === 'go')!.locked).toMatch(/fire/);
    run(s, () => forgeByFight(s, 12, true));
    expect(needsKindling(s)).toBe(false);
  });
  it('the testing stone points the dark-stone ones to it, and anyone can find a method', () => {
    const s = life(); s.char.roots = { kind: 'none', purity: {} };
    s.location = 'blackmarsh'; s.scene = { id: 'blackmarsh' }; s.char.coins = 100;
    expect(choicesOf(s).map(c => c.id)).toContain('marshhide');
  });
});

describe('what each stage gives, and walking both paths (update 046)', () => {
  it('fights temper a body; skin softens blows', () => {
    const s = life(); run(s, () => learnBody(s, 'bellBody', 'test'));
    s.char.body!.level = 4; s.char.body!.xp = 0;
    run(s, () => trainByFight(s, 8, true));
    expect(s.char.body!.xp).toBeGreaterThan(0);
    expect(bodyGuard(s)).toBeGreaterThan(0.05);
  });
  it('the furnaces burn off pill poison', () => {
    const a = life(), b = life();
    a.char.toxicity = 60; b.char.toxicity = 60; b.char.body = { level: 25, xp: 0, method: 'boneForge' };
    run(a, () => pass(a, 12)); run(b, () => pass(b, 12));
    expect(b.char.toxicity).toBeLessThan(a.char.toxicity - 10);
  });
  it('the marrow refuses a killing blow, once in fifty years, never old age', () => {
    const s = life(); s.char.body = { level: 36, xp: 0, method: 'titanBlood' };
    run(s, () => die(s, 'Cut down on the road'));
    expect(s.dead).toBe(false);
    run(s, () => die(s, 'Cut down again'));
    expect(s.dead).toBe(true);
    const o = life(); o.char.body = { level: 40, xp: 0, method: 'titanBlood' };
    run(o, () => die(o, 'Died of old age'));
    expect(o.dead).toBe(true);
  });
  it('two paths close together count for more in a fight', () => {
    const s = life(); s.char.body = { level: 10, xp: 0, method: 'bellBody' };
    expect(otherShare(s, 9)).toBe(0.4); expect(otherShare(s, 2)).toBe(0.2);
  });
});

describe('training at home (update 047)', () => {
  it('Gao offers his Iron Shirt in the village too, and once you have it the dike tempers the body', () => {
    const s = life(); s.char.coins = 100;
    s.location = 'village'; s.scene = { id: 'village' };
    (s.knowledge as any).entries = (s.knowledge as any).entries || {};
    run(s, () => { learnHere(s, 'people.boxer', 'observation'); });
    if (!s.npcs.boxer) run(s, () => addBoxer(s));
    expect(choicesOf(s).map(c => c.id)).toContain('boxerteach');
    let t = act(s, 'boxerteach');
    t.scene = { id: 'village' }; t.location = 'village';
    const xp0 = t.char.body!.xp, L0 = t.char.body!.level;
    t = act(t, 'train');
    expect(t.char.body!.level > L0 || t.char.body!.xp > xp0).toBe(true);
  });
});

describe('changing fate, and a root that fades (update 048)', () => {
  it('the root counts in full low down and fades in the Core: a dual root is far less ahead there', () => {
    const mk = (kind: any, realm: 'qi' | 'core') => { const s = life(); s.char.roots = { kind, purity: {} }; s.char.manual = 'pineBreath'; s.char.realm = realm; s.char.stage = realm === 'qi' ? 5 : 0; if (realm === 'core') s.char.core = 3; return monthlyGain(s); };
    const low = mk('dual', 'qi') / mk('five', 'qi'), high = mk('dual', 'core') / mk('five', 'core');
    expect(low).toBeCloseTo(4, 1);
    expect(high).toBeLessThan(2);
  });
  it('a washed root is told where to go, and the servants\' stone takes it', () => {
    const s = life(); s.char.roots = { kind: 'none', purity: {} }; s.char.rootTested = true;
    run(s, () => improveRoot(s, 'test'));
    expect(s.log.some(l => /red-wheeled carriage/.test(l.t))).toBe(true);
    s.char.ageMonths = 16 * 12; s.world.testHeld = true;
    run(s, () => goto(s, 'rec.servants'));
    let t = act(s, 'touch');
    expect(choicesOf(t).map(c => c.id)).toContain('go');
    t = act(t, 'go');
    expect(t.flags.chosenSect).toBe('coldpine'); expect(t.flags.chosenRank).toBe('servant');
  });
  it('the herb-woman gives a lead near home, and the hills can be searched for it', () => {
    const s = life(); s.char.roots = { kind: 'none', purity: {} }; s.char.rootTested = true; s.char.coins = 50;
    run(s, () => goto(s, 'f.lead'));
    let t = act(s, 'pay'); t.location = 'village'; t.scene = { id: 'village' };
    expect(choicesOf(t).map(c => c.id)).toContain('springhunt');
    for (let i = 0; i < 30 && !t.flags.springFound && !t.dead; i++) { t.location = 'village'; t.scene = { id: 'village' }; t = act(t, 'springhunt'); }
    if (!t.dead) expect(t.flags.springFound).toBe(true);
  });
});

describe('who can know whom (update 049)', () => {
  it('a village knows itself; a town mostly within a trade; a mortal and a cultivator only rarely', () => {
    const s = life();
    let a: any, b: any, c: any, d: any, e: any, f: any;
    run(s, () => {
      a = addNpc(s, 'neighbour', 'female', 30, 'gentle', false, 'Village A', 'tva', 'village'); b = addNpc(s, 'neighbour', 'male', 35, 'proud', false, 'Village B', 'tvb', 'village');
      c = addNpc(s, 'boxer', 'male', 40, 'blunt', false, 'Town C', 'ttc', 'county'); d = addNpc(s, 'widow', 'female', 38, 'quiet', false, 'Town D', 'ttd', 'county');
      e = addNpc(s, 'servant', 'male', 20, 'quiet', false, 'Sect E', 'tse', 'coldpine'); f = addNpc(s, 'elder', 'male', 150, 'cold', false, 'Sect F', 'tsf', 'coldpine');
    });
    expect(acquaintance(s, a, b).p).toBeGreaterThan(0.8); expect(acquaintance(s, a, b).how).toBe('from the village');   // a village knows itself
    expect(acquaintance(s, c, d).p).toBeGreaterThan(0); expect(acquaintance(s, c, d).p).toBeLessThan(0.15);   // a boxer and a widow in a county town: rarely
    expect(f.layer).toBeGreaterThanOrEqual(10);
    expect(acquaintance(s, e, f).p).toBeLessThan(0.05);                    // a servant and an elder: almost never
  });
  it('who they are matters across the gap: a kind cultivator may know a mortal, a proud one hardly ever', () => {
    const s = life(); let m: any, kind: any, proud: any;
    run(s, () => { m = addNpc(s, 'neighbour', 'male', 30, 'honest', false, 'Mortal M', 'tmm', 'county'); kind = addNpc(s, 'wanderer', 'female', 32, 'kind', false, 'Kind K', 'tkk', 'county'); proud = addNpc(s, 'wanderer', 'male', 32, 'proud', false, 'Proud P', 'tpp', 'county'); });
    kind.layer = 8; proud.layer = 8;
    expect(acquaintance(s, m, kind).p).toBeGreaterThan(acquaintance(s, m, proud).p * 10);
    expect(acquaintance(s, m, kind).p).toBeLessThan(0.1);
  });
});

describe('walls inside the realms (update 050)', () => {
  it('Foundation stops at the middle stage until the wall breaks, and the chance is shown', () => {
    const s = life(); s.char.roots = { kind: 'three', purity: { wood: 50, fire: 40, water: 30 } }; s.char.manual = 'pineBreath';
    s.char.realm = 'foundation'; s.char.stage = 1; s.char.fires = 2; s.char.qi = 4400; s.location = 'coldpine';
    run(s, () => cultivate(s, 12));
    expect(s.char.stage).toBe(1); expect(atWall(s)).toBe(true); expect(wallKey(s)).toBe('found');
    run(s, () => goto(s, 'wall.ready'));
    expect(choicesOf(s).find(c => c.id === 'push')!.hint).toMatch(/Chance: \d+%/);
    s.char.cracks = 4; s.char.stats.daoHeart = 80;
    let broke = false; for (let i = 0; i < 8 && !broke && !s.dead; i++) run(s, () => { if (push(s) === 'broke') broke = true; else { s.char.cracks = 4; s.char.qi = 4500; if (s.char.stage !== 1) { s.char.stage = 1; } } });
    if (!s.dead) { expect(broke).toBe(true); expect(s.char.stage).toBe(2); }
  });
  it('the Core has its own, harder wall', () => {
    const s = life(); s.char.realm = 'core'; s.char.stage = 1; s.char.core = 4; s.char.qi = 30000; s.char.cracks = 0;
    expect(atWall(s)).toBe(true); expect(wallKey(s)).toBe('core');
    expect(breakChance(s)).toBeLessThan(0.05);
  });
});

describe('more ways onto the body path (update 050)', () => {
  it('the county militia, a capital bookstall, and the hunter all teach', () => {
    const s = life(); s.char.coins = 500; s.char.ageMonths = 17 * 12;
    s.location = 'county'; s.scene = { id: 'village' };   // the county town shares the village's hub
    expect(choicesOf(s).map(c => c.id)).toContain('militia');
    const c = structuredClone(s); c.location = 'capital'; c.scene = { id: 'capital' };
    expect(choicesOf(c).map(x => x.id)).toContain('hammerbook');
  });
});

describe('reading another\'s cultivation (update 050)', () => {
  it('below you clearly, near you roughly, a realm up only as a realm, beyond that nothing; a mortal reads nothing', () => {
    const s = life(); s.char.stats.sense = 40;
    expect(readLevel(s, 5)).toBeNull();                                    // a mortal
    s.char.realm = 'qi'; s.char.stage = 7;                                 // layer 8
    s.knowledge.knownTerms.push('Qi Refining', 'Foundation', 'Golden Core');
    expect(readLevel(s, 6)).toBe('Qi Refining, layer 6');
    expect(readLevel(s, 10)).toMatch(/around the 10th layer/);
    expect(readLevel(s, 14)).toMatch(/^Qi Refining; how far/);
    expect(readLevel(s, 20)).toMatch(/^Foundation; how far/);
    expect(readLevel(s, 30)).toMatch(/unfathomable/);
    s.char.stats.sense = 80;
    expect(readLevel(s, 30)).toMatch(/^Golden Core; how far/);              // sharp senses reach one step further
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
