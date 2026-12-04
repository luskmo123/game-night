// The review and the Grading Assembly (update 013): Qianyu's fate is decided by the world, unless you change it.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { worldYear } from '../src/engine/world';
import { die, goto } from '../src/engine/core';
import { after } from '../src/data/scenes/flow';
import { KNOWLEDGE } from '../src/data/knowledge';

const know = (s: GameState, ids: string[]) => withAction('k', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
function born(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 62 * 12; s.char.lifespan = 400; s.char.roots = { kind: 'three', purity: { fire: 30 } };
  s.world.events.push('greatHeng');
  return s;
}
/** Run the world's yearly clock until the review has been held (or is waiting for you). */
function review(s: GameState) {
  for (let i = 0; i < 6 && !s.flags.qianyuFate && !s.flags.assemblyPending && !s.flags.reviewDelayed; i++) { s.t += 12; worldYear(s); }
  return s;
}

describe('the review of Qianyu', () => {
  it('if nobody does anything, Qianyu is absorbed, and the world shows it', () => {
    const s = review(born(1));
    expect(s.flags.qianyuFate).toBe('absorbed');
    expect(s.world.events).toContain('qianyuAbsorbed');
    s.location = 'capital'; withAction('t', () => goto(s, 'rv.governed')); expect(s.scene.id).toBe('rv.governed');
  });
  it('misleading the reviewers spares it; guiding them truly does not', () => {
    const a = born(2); a.flags.reviewMisled = true; expect(review(a).flags.qianyuFate).toBe('spared');
    const b = born(3); b.flags.reviewMisled = true; b.flags.reviewGuided = true; expect(review(b).flags.qianyuFate).toBe('absorbed');
  });
  it('a bribe either buys a century or buys nothing', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) { const s = born(seed); s.flags.reviewBribed = true; review(s); seen.add(s.flags.reviewDelayed ? 'delayed' : s.flags.qianyuFate); }
    expect([...seen].sort()).toEqual(['absorbed', 'delayed']);
  });
  it('a Golden Core who said they would stand is called to the Assembly, and can keep Qianyu alive', () => {
    const results = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      let s = born(seed); s.char.realm = 'core'; s.char.stage = 1; s.char.core = 5 + (seed % 5); s.char.health = s.char.maxHealth = 400; s.flags.reviewChampion = true;
      know(s, ['world.immortals', 'world.cultivators', 'world.nation_tiers', 'world.great_heng']);
      review(s); expect(s.flags.assemblyPending).toBe(true);
      s.location = 'capital'; s.scene = { id: 'capital' };
      withAction('t', () => after(s, 'capital', 0)); expect(s.scene.id).toBe('rv.assembly');
      expect(choicesOf(s).map(c => c.id)).toEqual(['stand', 'burn', 'kneel']);
      s = act(s, seed % 2 ? 'stand' : 'burn');
      results.add(s.flags.qianyuFate);
      expect(s.location).toBe('capital');
    }
    expect(results.has('kept') || results.has('risen')).toBe(true);
    expect(results.has('absorbed')).toBe(true);   // standing is not a guarantee
  });
  it('kneeling first makes you its governor, and the tribute comes', () => {
    let s = born(5); s.char.realm = 'core'; s.char.core = 3; s.flags.reviewChampion = true; review(s);
    s.scene = { id: 'rv.assembly' }; s = act(s, 'kneel');
    expect(s.flags.qianyuFate).toBe('absorbed'); expect(s.flags.governor).toBe(true);
    const before = s.char.stones; withAction('t', () => goto(s, 'rv.tribute')); expect(s.char.stones).toBeGreaterThan(before);
  });
  it('an absorbed sect becomes a branch: you can go east as a Nine', () => {
    let s = born(6); s.flags.qianyuFate = 'absorbed'; s.char.stones = 100;
    s.sect = { id: 'coldpine', rank: 'outer disciple', contribution: 0, joinedT: 0, debt: 0 }; s.location = 'coldpine';
    withAction('t', () => goto(s, 'rv.branch')); expect(s.char.stones).toBe(70);
    s = act(s, 'east'); expect(s.sect?.id).toBe('hengcourt'); expect(s.sect?.rank).toBe('Nine servant');
  });
  it('the review text never shows a word the character does not know', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    for (const scene of ['rv.call', 'rv.assembly', 'rv.governed', 'rv.children', 'rv.kept', 'rv.tribute', 'rv.delayed', 'cc.thread']) {
      const s = born(7); s.char.realm = 'qi'; s.char.stage = 5; s.flags.qianyuFate = 'kept';
      const n = s.log.length; withAction('t', () => goto(s, scene));
      const seen = [...s.log.slice(n).map(l => l.t), ...choicesOf(s).map(c => c.text + ' ' + (c.hint || ''))].map(x => x.replace(/"[^"]*"/g, ''));
      for (const t of terms) if (!knowsTerm(s, t)) for (const line of seen) expect(new RegExp(`\\b${t}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '').test(line), `${t} in ${scene}: ${line}`).toBe(false);
    }
  });
});

describe('the soul sold to the Corpse Court', () => {
  it('is collected at death, and the thread can be cut', () => {
    const s = born(8); s.flags.soulPromised = true;
    withAction('t', () => die(s, 'test'));
    expect(s.chronicle.some(c => /collected the soul/.test(c.text))).toBe(true);
    let r = born(9); r.flags.soulPromised = true; r.flags.deserter = 'corpsecourt'; r.location = 'riverfork';
    withAction('t', () => goto(r, 'cc.thread'));
    r = act(r, 'go'); expect(r.sect?.id).toBe('corpsecourt');
  });
});
