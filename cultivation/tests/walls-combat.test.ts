// Walls, breakthroughs and fights (CLAUDE.md §6.2, §6.3, §7).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, SCHEMA, type GameState } from '../src/engine/state';
import { withAction, isConfirmed, learnIn } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { cultivate, push, crack, atWall, qiNeed, layerOf, breakChance } from '../src/engine/cultivation';
import { startFight, cultivatorStats, playerPower } from '../src/engine/combat';
import { migrate } from '../src/save/migrations';

function born(seed: number, bg = 'farmer') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, bg); s = act(s, 'mortal');
  s.char.roots = { kind: 'four', purity: { wood: 20, fire: 15, water: 10, earth: 12 } };
  s.char.manual = 'pineBreath'; s.char.ageMonths = 16 * 12;
  return s;
}
/** A character standing full at the wall of `layer`. */
function atTheWall(seed: number, layer = 3) {
  const s = born(seed);
  s.char.realm = 'qi'; s.char.stage = layer - 1; s.char.qi = qiNeed(layer + 1);
  s.location = 'coldpine';
  return s;
}
const inAction = (s: GameState, f: () => void) => withAction(`test:${Math.random()}`, f);

describe('walls', () => {
  it('sitting fills you to a wall and no further', () => {
    const s = atTheWall(1);
    inAction(s, () => cultivate(s, 24));
    expect(layerOf(s)).toBe(3);
    expect(s.char.qi).toBe(qiNeed(4));
    expect(atWall(s)).toBe(true);
  });

  it('the first wall is easy, the last is not; seams help at every wall (update 044)', () => {
    const rate = (layer: number, cracks: number, seed: number) => {
      let broke = 0;
      for (let i = 0; i < 300; i++) { const a = atTheWall(seed + i, layer); a.char.cracks = cracks; inAction(a, () => push(a)); if (layerOf(a) === layer + 1) broke++; }
      return broke / 300;
    };
    expect(rate(3, 0, 1000)).toBeGreaterThan(0.4);
    expect(rate(12, 0, 2000)).toBeLessThan(0.12);
    expect(rate(12, 3, 3000)).toBeGreaterThan(0.45);
  });

  it('a failed push always costs something, and deeper walls cost more lives', () => {
    const deaths = (layer: number) => {
      let d = 0;
      for (let i = 0; i < 400; i++) {
        const s = atTheWall(9000 + i, layer); const before = JSON.stringify(s.char);
        let r = ''; inAction(s, () => { r = push(s); });
        if (r !== 'broke') expect(JSON.stringify(s.char)).not.toBe(before);
        if (s.dead) d++;
      }
      return d;
    };
    const shallow = deaths(3), deep = deaths(12);
    expect(shallow).toBeLessThan(30);
    expect(deep).toBeGreaterThan(shallow);
  });

  it('cracks only form while standing at a wall', () => {
    const s = born(3);
    inAction(s, () => { crack(s, 'x'); });
    expect(s.char.cracks).toBe(0);
    const w = atTheWall(3);
    inAction(w, () => { learnIn(w, 'cult.qi', { type: 'experience', actionId: 'test:felt-it' }); crack(w, 'x'); });
    expect(w.char.cracks).toBe(1);
    expect(isConfirmed(w, 'cult.wall_insight')).toBe(true);
  });

  it('a pill makes a push likelier, a torn path less', () => {
    const s = atTheWall(4); s.char.cracks = 1;
    expect(breakChance(s, true)).toBeGreaterThan(breakChance(s));
    const t = atTheWall(4); t.char.cracks = 1; t.char.meridians = 2;
    expect(breakChance(t)).toBeLessThan(breakChance(s));
  });

  it('pace: a four-element root sitting at Cold Pine reaches its first wall in a few years, not a lifetime', () => {
    const s = born(11); s.location = 'coldpine';
    let months = 0;
    while (!atWall(s) && months < 600) { inAction(s, () => cultivate(s, 3)); months += 3; }
    expect(layerOf(s)).toBe(3);
    expect(months / 12).toBeGreaterThan(1);
    expect(months / 12).toBeLessThan(10);
  });
});

describe('fights', () => {
  function fightUntilDone(s: GameState, choose: (ids: string[]) => string) {
    for (let i = 0; i < 60 && s.scene.id.startsWith('fight') && !s.dead; i++) {
      const ids = choicesOf(s).filter(c => !c.locked).map(c => c.id);
      s = act(s, choose(ids));
    }
    return s;
  }
  const setup = (seed: number, foe: string, opts: any = {}) => { const s = born(seed); s.scene = { id: 'village' }; inAction(s, () => startFight(s, foe, opts)); return s; };

  it('the realm gap is brutal: a mortal who stands and fights a layer-6 cultivator almost always loses', () => {
    let won = 0;
    for (let i = 0; i < 100; i++) {
      const s = fightUntilDone(setup(200 + i, 'rogue', cultivatorStats(6)), ids => ids.includes('strike') ? 'strike' : ids[0]);
      if (!s.dead && s.combat === null && s.scene.id !== 'fight.mercy' && s.char.health > 1) won++;
      if (s.scene.id === 'fight.mercy') won++;
    }
    expect(won).toBeLessThan(5);
  });

  it('running at once is the best chance against something far stronger', () => {
    let fled = 0, stood = 0;
    for (let i = 0; i < 200; i++) {
      const a = atTheWall(700 + i); a.scene = { id: 'village' }; inAction(a, () => startFight(a, 'rogue', cultivatorStats(6)));
      if (!fightUntilDone(a, () => 'flee').dead) fled++;
      const b = atTheWall(700 + i); b.scene = { id: 'village' }; inAction(b, () => startFight(b, 'rogue', cultivatorStats(6)));
      if (!fightUntilDone(b, ids => (ids.includes('strike') ? 'strike' : ids[0])).dead) stood++;
    }
    expect(fled).toBeGreaterThan(60);
    expect(fled).toBeGreaterThan(stood * 2);
  });

  it('a trained mortal has a real chance against a wolf', () => {
    let won = 0;
    for (let i = 0; i < 200; i++) {
      const s0 = born(3000 + i); s0.char.martial = 45; s0.scene = { id: 'village' }; inAction(s0, () => startFight(s0, 'wolf'));
      const s = fightUntilDone(s0, ids => (ids.includes('strike') ? 'strike' : ids[0]));
      if (!s.dead) won++;
    }
    expect(won).toBeGreaterThan(60);
    expect(won).toBeLessThan(195);
  });

  it('every fight ends: no fight is left hanging outside the fight screen', () => {
    for (let i = 0; i < 150; i++) {
      const foe = ['wolf', 'robbers', 'rogue', 'guo', 'centipede', 'bodyguard'][i % 6];
      let s = setup(4000 + i, foe, foe === 'rogue' || foe === 'guo' ? cultivatorStats(1 + (i % 5)) : {});
      if (foe === 'guo') { s.npcs.guo = { ...s.npcs[Object.keys(s.npcs)[0]], id: 'guo', name: 'Guo Bing', family: false }; s.combat!.npcId = 'guo'; }
      if (foe === 'centipede' || foe === 'guo') { s.sect = { id: 'coldpine', rank: 'servant', contribution: 10, joinedT: s.t, debt: 0 }; s.location = 'coldpine'; }
      if (foe === 'bodyguard') { s.sect = { id: 'blacksilk', rank: 'apprentice', contribution: 10, joinedT: s.t, debt: 0 }; s.location = 'blacksilk'; }
      const p = emptyState(i);
      for (let k = 0; k < 80 && !s.dead && (s.scene.id.startsWith('fight')); k++) {
        const ids = choicesOf(s).filter(c => !c.locked).map(c => c.id);
        s = act(s, ids[Math.floor(rand(p) * ids.length)]);
      }
      if (!s.dead) { expect(s.scene.id.startsWith('fight'), `${foe} still fighting`).toBe(false); expect(s.combat).toBeNull(); }
    }
  });

  it('a fight that nearly kills you cracks the wall you stand at', () => {
    let cracked = 0;
    for (let i = 0; i < 60; i++) {
      const s0 = atTheWall(6000 + i); s0.sect = { id: 'coldpine', rank: 'outer disciple', contribution: 0, joinedT: s0.t, debt: 0 };
      inAction(s0, () => startFight(s0, 'sparSenior', cultivatorStats(4)));
      const s = fightUntilDone(s0, ids => (ids.includes('strike') ? 'strike' : ids[0]));
      if (s.char.cracks > 0) cracked++;
    }
    expect(cracked).toBeGreaterThan(20);
  });

  it('a stronger character hits harder (power grows with layers)', () => {
    const a = born(1), b = atTheWall(1, 6);
    expect(playerPower(b)).toBeGreaterThan(playerPower(a) * 2);
  });
});

describe('saves', () => {
  it('a schema-2 save gains walls, pills and an empty fight', () => {
    const s: any = JSON.parse(JSON.stringify(born(5)));
    s.schema = 2; delete s.char.cracks; delete s.char.meridians; delete s.char.pills; delete s.combat;
    const m = migrate(s);
    expect(m.schema).toBe(SCHEMA);
    expect(m.char.cracks).toBe(0); expect(m.char.meridians).toBe(0); expect(m.char.pills).toEqual({}); expect(m.combat).toBeNull();
    expect(() => choicesOf(m)).not.toThrow();
  });
});

describe('lives at the wall, in every place', () => {
  for (const [place, arrive, rank] of [['coldpine', 'cp.arrive', 'outer disciple'], ['crimson', 'cf.arrive', 'bought apprentice'], ['hollowbell', 'hb.arrive', 'novice'], ['blacksilk', 'bs.arrive', 'apprentice'], ['village', '', ''], ['riverfork', '', '']] as const) {
    it(`${place}: insight, pushes and fights happen without crashes or dead ends`, () => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 25; seed++) {
        let s = born(seed * 131 + place.length);
        s.char.ageMonths = 15 * 12;
        if (arrive) { s.flags.chosenSect = place; s.flags.chosenRank = rank; withAction('test:arrive', () => { (SCENES as any)[arrive].enter?.(s); }); s.scene = { id: arrive }; }
        else { s.location = place; s.scene = { id: place === 'riverfork' ? 'riverfork' : 'village' }; }
        s.char.manual = s.char.manual || 'tornPage';
        s.char.realm = 'qi'; s.char.stage = 2; s.char.qi = qiNeed(4);
        withAction('test:knows', () => { /* the character has felt the wall before */ });
        s.knowledge.records['cult.bottleneck'] = { id: 'cult.bottleneck', status: 'confirmed', sources: [{ type: 'experience', actionId: 'test', year: 0, month: 1 }], firstLearned: { year: 0, month: 1 }, lastUpdated: { year: 0, month: 1 }, seen: true };
        const p = emptyState(seed);
        for (let i = 0; i < 250 && !s.dead; i++) {
          const ch = choicesOf(s).filter(c => !c.locked && c.id !== 'desert');
          expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
          s = act(s, ch[Math.floor(rand(p) * ch.length)].id);
          seen.add(s.scene.id);
          if (!s.scene.id.startsWith('fight')) expect(s.combat, `fight left over in ${s.scene.id}`).toBeNull();
        }
      }
      expect([...seen].some(id => id.startsWith('ins.') || id === 'wall.ready' || id === 'hb.wallhelp')).toBe(true);
    }, 120000);
  }
});
