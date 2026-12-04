// Ways to live (update 014): nine careers, each a ladder with work, rises, events and a door somewhere.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { goto } from '../src/engine/core';
import { CAREERS, startCareer } from '../src/data/careers';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';
import { migrate } from '../src/save/migrations';

const know = (s: GameState, ids: string[]) => withAction('k', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
function born(seed: number, age = 20) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = age * 12; s.char.roots = { kind: 'three', purity: { fire: 30, water: 20, metal: 10 } }; s.char.coins = 400; s.char.martial = 40; s.char.learning = 40;
  return s;
}
const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
const strip = (x: string) => x.replace(/"[^"]*"/g, '');

describe('careers', () => {
  it('there are nine, each with ranks, and each can be found', () => {
    expect(Object.keys(CAREERS).sort()).toEqual(['alchemist', 'bounty', 'escort', 'hunter', 'merchant', 'official', 'physician', 'talisman', 'tomb']);
    const doors: Record<string, [string, string]> = { physician: ['cr.tan', 'yes'], hunter: ['cr.shan', 'yes'], tomb: ['cr.lou', 'yes'], alchemist: ['cr.ma', 'yes'], talisman: ['cr.zhu', 'yes'] };
    for (const [id, [scene, choice]] of Object.entries(doors)) {
      let s = born(3); s.char.realm = 'qi'; s.char.stage = 2; s.location = id === 'alchemist' || id === 'talisman' ? 'blackmarsh' : 'village';
      withAction('t', () => goto(s, scene)); s = act(s, choice); expect(s.careers[id], id).toBeTruthy();
    }
    let m = born(4); m.location = 'riverfork'; m.scene = { id: 'riverfork' };
    expect(choicesOf(m).map(c => c.id)).toEqual(expect.arrayContaining(['agency', 'peddle']));
    m = act(m, 'peddle'); expect(m.careers.merchant).toBeTruthy();
  });
  it('a merchant buys cheap and sells dear, and rises by paying for a stall', () => {
    let s = born(5); s.char.coins = 300; startCareer(s, 'merchant'); s.location = 'riverfork'; s.scene = { id: 'riverfork' };
    s = act(s, 'buy'); const spent = 300 - s.char.coins; expect(s.careers.merchant.data!.qty).toBeGreaterThan(0);
    s.location = 'capital'; s.scene = { id: 'capital' }; const before = s.char.coins; s = act(s, 'sellgoods');
    expect(s.careers.merchant.data!.qty).toBe(0); expect(s.char.coins - before).toBeGreaterThan(0); expect(spent).toBeGreaterThan(0);
    s.careers.merchant.xp = 10; s.char.coins = 500; s.scene = { id: 'capital' }; s = act(s, 'rise:merchant'); expect(s.careers.merchant.rank).toBe(1);
  });
  it('a master alchemist can make a Foundation Pill with old herbs, and it is hard', () => {
    let made = 0, died = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = born(seed, 40); s.char.realm = 'qi'; s.char.stage = 13; s.char.health = s.char.maxHealth = 200; s.char.stones = 40; s.char.lifespan = 120;
      know(s, ['world.immortals', 'world.cultivators', 'cult.qi', 'item.foundation_pill', 'item.spirit_stone']);
      startCareer(s, 'alchemist'); s.careers.alchemist.rank = 3; s.careers.alchemist.xp = 40;
      for (let i = 0; i < 3; i++) s.char.herbs.push({ name: 'old root', years: 150, value: 100 });
      s.location = 'blackmarsh'; s.scene = { id: 'blackmarsh' };
      expect(choicesOf(s).find(c => c.id === 'bigpill')?.locked, `seed ${seed}`).toBeFalsy();
      s = act(s, 'bigpill'); if (s.dead) died++; else if (s.char.pills.foundation) made++;
    }
    expect(made).toBeGreaterThan(5); expect(made).toBeLessThan(45);
  });
  it('an old save gets an empty career book (schema 7 → 8)', () => {
    const s: any = born(6); s.schema = 7; delete s.careers; s.flags.examPassed = true;
    const m = migrate(JSON.parse(JSON.stringify(s)));
    expect(m.schema).toBeGreaterThanOrEqual(8); expect(m.careers.official.rank).toBe(0);
  });
  for (const [id, place, layer] of [['physician', 'village', 0], ['escort', 'riverfork', 0], ['merchant', 'riverfork', 0], ['hunter', 'village', 0], ['official', 'capital', 0], ['alchemist', 'blackmarsh', 3], ['talisman', 'blackmarsh', 3], ['bounty', 'blackmarsh', 4], ['tomb', 'riverfork', 4]] as const) {
    it(`${id}: years at the trade with no crash, no dead end, no unknown words`, () => {
      const bad: string[] = []; let rose = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let s = born(seed * 31 + id.length);
        if (layer) { s.char.health = s.char.maxHealth = 120; s.char.realm = 'qi'; s.char.stage = layer; s.char.manual = 'pineBreath'; know(s, ['world.immortals', 'world.cultivators', 'cult.qi', 'item.spirit_stone']); s.char.stones = 30; }
        startCareer(s, id); s.location = place; s.scene = { id: place };
        const p = emptyState(seed);
        for (let i = 0; i < 150 && !s.dead; i++) {
          const before = s.log.length;
          const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
          expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
          // lean towards the trade's own actions, as someone living it would
          const mine = ch.filter(c => /^(heal|escort|buy|sellgoods|hunt|court|brew|purgepill|bigpill|draw|board|dig|mountains|rise:)/.test(c.id));
          // in a fight, fight like someone who wants to live: hit while healthy, run when hurt
          const inFight = s.scene.id === 'fight', hurtNow = s.char.health < s.char.maxHealth * 0.4;
          const fightPick = inFight ? ch.filter(c => c.id === (hurtNow ? 'flee' : 'strike')) : [];
          const pickFrom = fightPick.length ? fightPick : mine.length && rand(p) < 0.6 ? mine : ch;
          s = act(s, pickFrom[Math.floor(rand(p) * pickFrom.length)].id);
          const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
          for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
        }
        if ((s.careers[id]?.rank || 0) > 0) rose++;
      }
      expect([...new Set(bad)].slice(0, 10)).toEqual([]);
      expect(rose, 'nobody ever rose').toBeGreaterThan(0);
    }, 120000);
  }
});
