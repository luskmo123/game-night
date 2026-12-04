// Every sect's own division (update 008), and talismans and eggs for anyone.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { startFight, cultivatorStats } from '../src/engine/combat';

function born(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.roots = { kind: 'three', purity: { wood: 30, fire: 20, water: 15 } }; s.char.ageMonths = 15 * 12;
  withAction('k', () => learnIn(s, 'cult.qi', { type: 'experience', actionId: 'k' }));
  return s;
}
function inSect(seed: number, sect: string, arrive: string, rank: string) {
  const s = born(seed); s.flags.chosenSect = sect; s.flags.chosenRank = rank;
  withAction('t', () => (SCENES as any)[arrive].enter(s)); s.scene = { id: arrive };
  s.char.realm = 'qi'; s.char.stage = 3; s.char.stones = 60; s.sect!.joinedT -= 12;
  return s;
}
function play(s: GameState, seed: number, steps: number) {
  const p = emptyState(seed); const used = new Set<string>();
  for (let i = 0; i < steps && !s.dead; i++) {
    const ch = choicesOf(s).filter(c => !c.locked && c.id !== 'desert');
    expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
    const c = ch[Math.floor(rand(p) * ch.length)]; used.add(c.id);
    s = act(s, c.id);
  }
  return { s, used };
}

describe('every sect has its own division', () => {
  it('Crimson Furnace: the ledger decides your hall', () => {
    const halls = new Set<string>();
    for (const debt of [30, 150, 320]) {
      const s = inSect(debt, 'crimson', 'cf.arrive', 'bought apprentice');
      s.sect!.debt = debt; s.scene = { id: 'cf.interest' };
      withAction('t', () => (SCENES as any)['cf.interest'].enter(s));
      halls.add(s.sect!.peak!);
    }
    expect([...halls].sort()).toEqual(['iron', 'jade', 'red']);
  });
  for (const [sect, arrive, rank, prefix] of [['hollowbell', 'hb.arrive', 'novice', 'hall-'], ['blacksilk', 'bs.arrive', 'apprentice', 'trade-'], ['crimson', 'cf.arrive', 'bought apprentice', 'hall-']] as const) {
    it(`${sect}: you are given a division and can live in it`, () => {
      let given = 0, worked = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const r = play(inSect(seed * 41, sect, arrive, rank), seed, 200);
        if (r.s.sect?.peak) given++;
        if ([...r.used].some(id => id.startsWith(prefix))) worked++;
      }
      expect(given).toBeGreaterThan(10);                                     // some run away first (Hollow Bell has real exits)
      expect(worked).toBeGreaterThan(10);
    }, 60000);
  }
});

describe('talismans and eggs for anyone', () => {
  it('a market egg can hatch for someone with no sect; a dud never does', () => {
    let hatched = 0, duds = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = born(seed * 5); s.scene = { id: 'village' }; s.char.manual = 'pineBreath'; s.char.realm = 'qi'; s.char.stage = 2;
      s.flags.beastEgg = 0; if (seed % 3 === 0) s.flags.eggDud = true;
      for (let i = 0; i < 8 && s.scene.id === 'village' && choicesOf(s).some(c => c.id === 'egg'); i++) { s = act(s, 'egg'); s.scene = { id: 'village' }; }
      if (s.char.beast) { hatched++; expect(seed % 3).not.toBe(0); }
      if (seed % 3 === 0) duds++;
    }
    expect(hatched).toBeGreaterThan(5);
    expect(duds).toBeGreaterThan(0);
  });
  it('a holding bell stops the enemy for a breath; a fake talisman does nothing', () => {
    let s = born(9); s.scene = { id: 'village' }; s.char.realm = 'qi'; s.char.stage = 5;
    s.char.talismans = { bell: 1 };
    withAction('t', () => startFight(s, 'rogue', cultivatorStats(5)));
    const hp = s.char.health;
    s = act(s, 'tal-bell');
    expect(s.char.health).toBe(hp);                                     // it lost its turn
    expect(s.log.some(l => /stops, mid-movement/.test(l.t))).toBe(true);
    expect(s.char.talismans.bell).toBe(0);
    let t = born(10); t.scene = { id: 'village' }; t.char.realm = 'qi'; t.char.stage = 5;
    t.char.talismans = { escape: 1 }; t.flags.fakeTal = { escape: 1 };
    withAction('t', () => startFight(t, 'rogue', cultivatorStats(5)));
    t = act(t, 'tal-escape');
    expect(t.log.some(l => /only paper/.test(l.t))).toBe(true);
  });
});
