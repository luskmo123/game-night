// Beyond Qianyu: Sunfall, the Bone Wind Desert and Mo Ling, Great Heng (update 011).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { die } from '../src/engine/core';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const know = (s: GameState, ids: string[]) => withAction('k', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
function born(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 22 * 12; s.char.roots = { kind: 'three', purity: { fire: 30, water: 20, metal: 10 } }; s.char.coins = 600; s.char.stones = 260;
  return s;
}
const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
const strip = (x: string) => x.replace(/"[^"]*"/g, '');

describe('the roads out of Qianyu', () => {
  it('east to Great Heng from the capital, west to Sunfall, across the desert to Mo Ling from Riverfork', () => {
    let s = born(1); know(s, ['world.immortals', 'world.cultivators', 'world.sunfall', 'world.nation_tiers', 'world.great_heng', 'place.moling']); s.location = 'capital'; s.scene = { id: 'capital' };
    expect(choicesOf(s).map(c => c.id)).toEqual(expect.arrayContaining(['west', 'heng']));
    s = act(s, 'heng'); expect(s.location).toBe('heng'); expect(s.char.stones).toBe(230);
    let r = born(2); know(r, ['place.moling']); r.location = 'riverfork'; r.scene = { id: 'riverfork' };
    r = act(r, 'desert'); expect(r.scene.id).toBe('ab.desert');
    r = act(r, 'day'); if (!r.dead) expect(r.location).toBe('moling');
  });
});

describe('living abroad', () => {
  for (const place of ['sunfall', 'moling', 'heng']) {
    it(`${place}: no crash, no dead end, no unknown words`, () => {
      const seen = new Set<string>(), bad: string[] = [];
      for (let seed = 1; seed <= 25; seed++) {
        let s = born(seed * 37 + place.length); s.location = place; s.scene = { id: place };
        know(s, ['world.immortals', 'world.sunfall', 'place.moling']);
        if (seed % 2) { s.char.manual = 'pineBreath'; s.char.realm = 'qi'; s.char.stage = 4; know(s, ['cult.qi']); }
        const p = emptyState(seed);
        for (let i = 0; i < 150 && !s.dead; i++) {
          const before = s.log.length;
          const ch = choicesOf(s).filter(c => !c.locked);
          expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
          s = act(s, ch[Math.floor(rand(p) * ch.length)].id); seen.add(s.scene.id);
          if (!s.scene.id.startsWith('fight')) expect(s.combat).toBeNull();
          const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
          for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 100)}`);
        }
      }
      expect([...new Set(bad)].slice(0, 10)).toEqual([]);
      expect(seen.size).toBeGreaterThan(3);
    }, 60000);
  }
  it('Mo Ling teaches the dead way to breathe, and the Corpse Court collects', () => {
    let s = born(9); s.location = 'moling'; s.scene = { id: 'moling' };
    s = act(s, 'apprentice'); s = act(s, 'promise');
    expect(s.char.manual).toBe('corpseBreath');
    withAction('t', () => die(s, 'Old age'));
    expect(s.log.some(l => /stitches across her throat comes for the body/.test(l.t))).toBe(true);
  });
  it('Great Heng sells a better method, and changing methods costs some of what you built', () => {
    let s = born(10); s.location = 'heng'; s.scene = { id: 'heng' };
    s.char.manual = 'pineBreath'; s.char.realm = 'qi'; s.char.stage = 5; s.char.qi = 400; know(s, ['cult.qi']);
    s = act(s, 'manual');
    expect(s.char.manual).toBe('hengBreath'); expect(s.char.qi).toBe(280); expect(s.char.stones).toBe(60);
  });
});
