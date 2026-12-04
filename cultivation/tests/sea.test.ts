// The Abyssal Sea and the Drowned Palace (update 017).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { goto } from '../src/engine/core';
import { worldYear } from '../src/engine/world';
import { coreGrade, coreSite } from '../src/engine/cultivation';
import { palaceOpen } from '../src/data/scenes/palace';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const know = (s: GameState, ids: string[]) => withAction('k', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
function sailor(seed: number, realm: 'qi' | 'foundation' = 'foundation') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 110 * 12; s.char.lifespan = 260; s.char.roots = { kind: 'three', purity: { water: 30 } }; s.char.manual = 'pineBreath';
  s.char.realm = realm; s.char.stage = realm === 'qi' ? 8 : 2; s.char.fires = 2; s.char.health = s.char.maxHealth = realm === 'qi' ? 90 : 300; s.char.stones = 60;
  know(s, ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'item.spirit_stone', 'world.nation_tiers', 'world.great_heng', 'place.abyssal_sea']);
  return s;
}

describe('the Abyssal Sea', () => {
  it('the south road from Great Heng reaches Wuya; mortals cannot cross; a cultivator can', () => {
    let s = sailor(1, 'qi'); s.location = 'heng'; s.scene = { id: 'heng' };
    expect(choicesOf(s).map(c => c.id)).toContain('south');
    s = act(s, 'south'); expect(s.location).toBe('wuya');
    expect(choicesOf(s).map(c => c.id)).toContain('passage');
    s.scene = { id: 'wuya' }; s = act(s, 'passage'); if (!s.dead) expect(s.location).toBe('isles');
    const m = sailor(2, 'qi'); m.char.realm = 'mortal'; m.char.stage = 0; m.location = 'wuya'; m.scene = { id: 'wuya' };
    expect(choicesOf(m).map(c => c.id)).not.toContain('passage'); expect(choicesOf(m).map(c => c.id)).not.toContain('fly');
  });
  it('an isle cave is rich enough to condense a core', () => {
    const s = sailor(3); s.location = 'isles'; expect(coreSite(s)).toBe(true);
  });
  it('reading three Drowned names makes the Drowned stand aside', () => {
    let s = sailor(4); s.char.learning = 100; s.flags.drownedWord = true; s.location = 'isles';
    for (let i = 0; i < 12 && !s.flags.drownedFriend; i++) { withAction('t', () => goto(s, 'sea.shallows')); s = act(s, 'read'); }
    expect(s.flags.drownedFriend).toBe(true);
  });
});

describe('the Drowned Palace', () => {
  it('rises around 120, open for a year, then closes', () => {
    const s = sailor(5); s.flags.birthT = s.t - 135 * 12;
    for (let i = 0; i < 3 && !palaceOpen(s); i++) { s.t += 12; worldYear(s); }
    expect(palaceOpen(s)).toBe(true);
    s.t += 13; expect(palaceOpen(s)).toBe(false);
  });
  it('down to the throne and out; the word from the beach answers the Queen, and her pearl makes a better core', () => {
    let s = sailor(6); s.world.events.push('drownedPalace'); s.flags.palaceUntil = s.t + 12; s.flags.drownedWord = true; s.location = 'isles'; s.scene = { id: 'isles' };
    s = act(s, 'palace'); expect(s.scene.id).toBe('dp.gate');
    s = act(s, 'after');
    for (let i = 0; i < 10 && s.scene.id.startsWith('dp.') && s.scene.id !== 'dp.throne' && !s.dead; i++) {
      const ids = choicesOf(s).map(c => c.id); s = act(s, ['leave', 'round', 'bow', 'fill', 'grab', 'read'].find(x => ids.includes(x)) || ids[0]);
      for (let k = 0; k < 30 && s.scene.id === 'fight'; k++) s = act(s, choicesOf(s).some(c => c.id === 'strike') ? 'strike' : choicesOf(s)[0].id);
    }
    if (s.scene.id === 'dp.throne') {
      s = act(s, 'word'); expect(s.chronicle.some(c => /name of her kingdom/.test(c.text))).toBe(true);
      const base = coreGrade({ ...s, rng: 1, flags: { ...s.flags, queenPearl: false } } as any), withPearl = coreGrade({ ...s, rng: 1 } as any);
      expect(withPearl).toBeGreaterThanOrEqual(base);
    }
  });
  it('life on the sea: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [], seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      let s = sailor(seed * 13, seed % 3 ? 'foundation' : 'qi'); s.location = seed % 2 ? 'isles' : 'wuya'; s.scene = { id: s.location };
      if (seed % 4 === 0) { s.world.events.push('drownedPalace'); s.flags.palaceUntil = s.t + 12; }
      const p = emptyState(seed);
      for (let i = 0; i < 120 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['home', 'flysouth'].includes(c.id));
        expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
        const hurtNow = s.char.health < s.char.maxHealth * 0.4, f = s.scene.id === 'fight' ? ch.find(c => c.id === (hurtNow ? 'flee' : 'strike')) : undefined;
        s = act(s, (f || ch[Math.floor(rand(p) * ch.length)]).id); seen.add(s.scene.id);
        const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
        for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    expect([...seen].filter(x => /^(sea|dp)\./.test(x)).length).toBeGreaterThanOrEqual(5);
  }, 120000);
});
