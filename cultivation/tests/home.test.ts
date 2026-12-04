// A home that lives (update 015): children grow, spouses age, the village has years of its own.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { goto, addNpc } from '../src/engine/core';
import { after } from '../src/data/scenes/flow';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

function family(seed: number, age = 40) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = age * 12; s.char.lifespan = 300; s.char.coins = 300; s.char.roots = { kind: 'three', purity: { fire: 30 } };
  const sp = addNpc(s, 'spouse', 'male', age, 'kind', true, 'Shen Lu', 'sweetheart', 'village'); sp.met = true; sp.opinion = 60; sp.lifespan = 90;
  s.flags.married = true;
  return s;
}
const kid = (s: GameState, years: number, id = `child-k${years}`) => { const k = addNpc(s, 'child', 'male', years, 'new', true, `Gu Xiao${years}`, id, 'village'); k.opinion = 60; return k; };
const run = (s: GameState, scene: string) => { withAction('t', () => goto(s, scene)); return s; };

describe('children grow up', () => {
  it('a fever can take a child, or not, and qi can save or kill', () => {
    const out = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      let s = family(seed); kid(s, 4); s.location = 'village'; run(s, 'fam.fever');
      s = act(s, 'sit'); out.add(s.npcs['child-k4'].alive ? 'lived' : 'died');
    }
    expect([...out].sort()).toEqual(['died', 'lived']);
  });
  it('the stone at twelve: some children have roots, and you decide', () => {
    let rooted = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = family(seed); s.char.manual = 'pineBreath'; kid(s, 13); s.location = 'village'; run(s, 'fam.test');
      if (s.scene.data!.root) { rooted++; s = act(s, seed % 2 ? 'sect' : 'teach'); const k = s.npcs['child-k13']; expect(k.layer).toBeGreaterThan(0); if (seed % 2) expect(k.place).toBe('coldpine'); }
      else { s = act(s, 'home'); }
    }
    expect(rooted).toBeGreaterThan(5); expect(rooted).toBeLessThan(40);
  });
  it('a wedding, and two years later a grandchild', () => {
    let s = family(3, 50); kid(s, 20); s.location = 'village'; run(s, 'fam.wed'); s = act(s, 'pay');
    s.t += 24; s.scene = { id: 'village' };
    withAction('t', () => goto(s, 'fam.grand')); expect(Object.values(s.npcs).some(n => n.role === 'grandchild')).toBe(true);
  });
});

describe('the one you married', () => {
  it('coming home after years: they waited, or they did not', () => {
    const seen = new Set<string>();
    for (const op of [70, 10]) {
      const s = family(4); s.npcs.sweetheart.opinion = op; kid(s, 8);
      s.location = 'village'; s.flags.lastHomeT = s.t - 12 * 15;
      withAction('t', () => after(s, 'village', 0));
      expect(s.scene.id).toBe('fam.home'); seen.add(s.npcs.sweetheart.role);
    }
    expect([...seen].sort()).toEqual(['remarried', 'spouse']);
  });
  it('the last days: stay, and they die holding your hand', () => {
    let s = family(5, 70); s.npcs.sweetheart.bornT = s.t - 70 * 12; s.npcs.sweetheart.lifespan = 72; s.location = 'village'; run(s, 'fam.last');
    s = act(s, 'stay'); expect(s.npcs.sweetheart.alive).toBe(false);
    expect(s.chronicle.some(c => /I was there/.test(c.text))).toBe(true);
  });
});

describe('the village has its own years', () => {
  it('an immortal of the village can be asked for rain, a wolf, or a disciple', () => {
    const asks = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) { const s = family(seed); s.char.realm = 'foundation'; s.char.stage = 1; s.location = 'village'; run(s, 'vil.immortal'); asks.add(s.scene.data!.r); }
    expect(asks.size).toBe(3);
  });
  it('years at home: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [], seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      let s = family(seed * 17, 25); kid(s, 3); kid(s, 11); s.location = 'village'; s.scene = { id: 'village' };
      if (seed % 3 === 0) { s.char.realm = 'foundation'; s.char.stage = 1; s.char.health = s.char.maxHealth = 200; s.char.manual = 'pineBreath'; withAction('k', () => { for (const k of ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation']) learnIn(s, k, { type: 'experience', actionId: 'k' }); }); }
      const p = emptyState(seed);
      for (let i = 0; i < 200 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['riverfork', 'capital', 'test'].includes(c.id));
        expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
        const yr = ch.find(c => c.id === 'year');
        s = act(s, (yr && rand(p) < 0.35 ? yr : ch[Math.floor(rand(p) * ch.length)]).id);
        seen.add(s.scene.id);
        const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
        for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    const homeScenes = [...seen].filter(x => /^(fam|vil)\./.test(x));
    expect(homeScenes.length, homeScenes.join(',')).toBeGreaterThanOrEqual(6);
  }, 120000);
});
