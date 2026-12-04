// The Central Land and the ruling nation (update 023).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { goto } from '../src/engine/core';
import { breakChance } from '../src/engine/cultivation';
import { playerPower } from '../src/engine/combat';
import { giveGear, equip } from '../src/data/gear';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const know = (s: GameState, ids: string[]) => withAction('k', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
const ALL = ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core', 'item.spirit_stone', 'world.nation_tiers', 'world.great_heng', 'world.central_land', 'world.luoyan', 'world.chiyuan', 'world.yunze', 'world.hanyue', 'world.xuanqiong'];
function traveller(seed: number, realm: 'qi' | 'foundation' | 'core' | 'soul' = 'foundation') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 150 * 12; s.char.lifespan = 900; s.char.roots = { kind: 'three', purity: { fire: 30 } }; s.char.manual = 'pineBreath'; s.char.stones = 400;
  s.char.realm = realm === 'soul' ? 'core' : realm; s.char.stage = realm === 'qi' ? 10 : 2; if (realm === 'core' || realm === 'soul') s.char.core = 6; if (realm === 'soul') s.char.soul = 3;
  s.char.health = s.char.maxHealth = realm === 'soul' ? 2000 : 400;
  know(s, ALL); s.location = 'heng'; s.scene = { id: 'heng' };
  return s;
}

describe('the Central Land', () => {
  it('east from Heng to Jiulu; each nation lets in only what it thinks you are worth', () => {
    let s = traveller(1, 'foundation'); expect(choicesOf(s).map(c => c.id)).toContain('jiulu');
    s = act(s, 'jiulu'); expect(s.location).toBe('jiulu');
    const ids = (t: GameState) => Object.fromEntries(choicesOf(t).filter(c => c.id.startsWith('to:')).map(c => [c.id, !c.locked]));
    expect(ids(s)).toMatchObject({ 'to:luoyan': true, 'to:chiyuan': true, 'to:hanyue': false, 'to:xuanqiong': false });
    const q = traveller(2, 'qi'); q.char.stones = 0; q.location = 'jiulu'; q.scene = { id: 'jiulu' };
    expect(ids(q)['to:luoyan']).toBe(true); expect(ids(q)['to:chiyuan']).toBe(false);
    const g = traveller(3, 'soul'); g.location = 'jiulu'; g.scene = { id: 'jiulu' }; expect(ids(g)['to:xuanqiong']).toBe(true);
  });
  it('Luoyan arrays steady a push and shield one tribulation wave; a Chiyuan sword makes you stronger', () => {
    const s = traveller(4, 'qi'); s.char.stage = 8; s.char.cracks = 2;
    const before = breakChance(s); s.flags.arrayLore = true; expect(breakChance(s)).toBeGreaterThan(before);
    const t = traveller(5, 'foundation'); t.flags.arrayLore = true; t.flags.trib = { n: 1, waves: 3 }; withAction('t', () => goto(t, 'gc.wave'));
    expect(choicesOf(t).map(c => c.id)).toContain('formation');
    const u = traveller(6, 'core'); const p = playerPower(u); giveGear(u, 'flyingSword'); equip(u, 'flyingSword'); expect(playerPower(u)).toBeGreaterThan(p);
  });
});

describe('Xuanqiong', () => {
  it('a Nascent Soul can make an absorbed Qianyu a nation again', () => {
    let s = traveller(7, 'soul'); s.flags.qianyuFate = 'absorbed'; s.flags.governor = true; s.location = 'xuanqiong'; s.scene = { id: 'xuanqiong' };
    s = act(s, 'apply'); s = act(s, 'stand');
    expect(s.flags.qianyuFate).toBe('risen'); expect(s.flags.qianyuTier).toBeLessThanOrEqual(5); expect(s.flags.governor).toBeUndefined();
    expect(s.chronicle.some(c => /a nation again/.test(c.text))).toBe(true);
  });
  it('the title: the strongest on the world contest it; winning makes the world lean toward you', () => {
    let won = false;
    for (let seed = 8; seed < 40 && !won; seed++) {
      let s = traveller(seed, 'soul'); s.char.soul = 5; s.char.health = s.char.maxHealth = 6000; s.location = 'xuanqiong';
      withAction('t', () => goto(s, 'xq.title')); s = act(s, 'contest');
      for (let i = 0; i < 40 && s.scene.id === 'fight'; i++) s = act(s, choicesOf(s).some(c => c.id === 'strike') ? 'strike' : choicesOf(s)[0].id);
      if (s.flags.titleHolder) { won = true; const p = playerPower(s); delete s.flags.titleHolder; expect(p).toBeGreaterThan(playerPower(s)); }
    }
    expect(won).toBe(true);
  });
});

describe('living in the Central Land', () => {
  it('years among the nations: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [], seen = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      let s = traveller(seed * 7, (['foundation', 'core', 'soul'] as const)[seed % 3]);
      s.location = ['jiulu', 'luoyan', 'chiyuan', 'yunze', 'hanyue', 'xuanqiong'][seed % 6]; s.scene = { id: s.location };
      const p = emptyState(seed);
      for (let i = 0; i < 90 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['home', 'flysouth'].includes(c.id));
        expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
        const f = s.scene.id === 'fight' ? ch.find(c => c.id === (s.char.health < s.char.maxHealth * 0.4 ? 'flee' : 'strike')) : undefined;
        s = act(s, (f || ch[Math.floor(rand(p) * ch.length)]).id); seen.add(s.scene.id);
        const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
        for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    expect([...seen].filter(x => ['jiulu', 'luoyan', 'chiyuan', 'yunze', 'hanyue', 'xuanqiong'].includes(x)).length).toBeGreaterThanOrEqual(5);
  }, 180000);
});
