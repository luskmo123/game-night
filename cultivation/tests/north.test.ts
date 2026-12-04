// The North, the East and the forbidden zones (update 024).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, clone, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { goto } from '../src/engine/core';
import { wave } from '../src/engine/cultivation';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const ALL = ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core', 'item.spirit_stone', 'world.nation_tiers', 'world.central_land', 'world.luoyan', 'world.chiyuan', 'world.yunze', 'world.hanyue', 'place.frost_wastes', 'place.thunder_mountains', 'place.weeping_valley', 'place.inverted_lake', 'place.severed_peak', 'place.moling'];
function wanderer(seed: number, realm: 'foundation' | 'core' = 'core') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 180 * 12; s.char.lifespan = 700; s.char.roots = { kind: 'three', purity: { water: 30 } }; s.char.manual = 'pineBreath'; s.char.stones = 200;
  s.char.realm = realm; s.char.stage = 2; if (realm === 'core') s.char.core = 6; s.char.health = s.char.maxHealth = 800;
  withAction('k', () => { for (const k of ALL) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
  return s;
}
const at = (s: GameState, loc: string) => { s.location = loc; s.scene = { id: loc }; return s; };

describe('the north and the east', () => {
  it('the Frost Wastes open from Hanyue; the Thundering Mountains from Jiulu, only past the layers', () => {
    let s = at(wanderer(1), 'hanyue'); expect(choicesOf(s).map(c => c.id)).toContain('frost'); s = act(s, 'frost'); expect(s.location).toBe('frost');
    const j = at(wanderer(2), 'jiulu'); expect(choicesOf(j).find(c => c.id === 'thunder')?.locked).toBeFalsy();
  });
  it('an ice tribe teaches its breathing; the burial ground\'s blood can remake a body', () => {
    let s = at(wanderer(3), 'frost'); s = act(s, 'tribe'); s.scene = { id: 'frost' };
    expect(choicesOf(s).map(c => c.id)).toContain('frostbreath'); s = act(s, 'frostbreath'); expect(s.char.manual).toBe('frostBreath');
    let made = false;
    for (let seed = 4; seed < 30 && !made; seed++) { let t = at(wanderer(seed), 'frost'); t.flags.iceTribe = true; t.char.stats.constitution = 90; t.char.stats.daoHeart = 90; const h = t.char.maxHealth; withAction('t', () => goto(t, 'fw.burial')); t = act(t, 'blood'); if (t.flags.ruinBlood) { made = true; expect(t.char.maxHealth).toBeGreaterThan(h); } }
    expect(made).toBe(true);
  });
  it('a body tempered in the storms takes less from heaven', () => {
    const a = wanderer(5), b = clone(a); b.flags.thunderTemper = 3;
    withAction('t', () => { wave(a, 2, 'endure'); wave(b, 2, 'endure'); });
    expect(b.char.health).toBeGreaterThan(a.char.health);
  });
  it('the gate off the world is found, and is asleep', () => {
    let s = at(wanderer(6), 'thunder'); withAction('k', () => learnIn(s, 'place.ancient_array', { type: 'conversation', npcId: 'x', actionId: 'k' }));
    s = act(s, 'array'); s = act(s, 'study'); expect(s.flags.ancientArray).toBe(true);
    expect(s.chronicle.some(c => /It leads off the world/.test(c.text))).toBe(true);
  });
});

describe('the forbidden zones', () => {
  it('each is reached from its neighbour, and each can give or take', () => {
    expect(choicesOf(at(wanderer(7), 'moling')).map(c => c.id)).toContain('weeping');
    expect(choicesOf(at(wanderer(8), 'yunze')).map(c => c.id)).toContain('lake');
    expect(choicesOf(at(wanderer(9), 'chiyuan')).map(c => c.id)).toContain('severed');
    let learned = false;
    for (let seed = 10; seed < 40 && !learned; seed++) { let s = at(wanderer(seed), 'chiyuan'); s.char.stats.comprehension = 95; s.char.martial = 90; s = act(s, 'severed'); s = act(s, 'walk'); if (s.char.scrolls.includes('severingSword')) learned = true; }
    expect(learned).toBe(true);
  });
  it('years in the north, the east and the zones: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      let s = at(wanderer(seed * 13, seed % 2 ? 'core' : 'foundation'), ['frost', 'thunder', 'moling', 'yunze', 'chiyuan'][seed % 5]);
      const p = emptyState(seed);
      for (let i = 0; i < 80 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['flysouth', 'desert', 'jiulu'].includes(c.id));
        expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
        const f = s.scene.id === 'fight' ? ch.find(c => c.id === (s.char.health < s.char.maxHealth * 0.4 ? 'flee' : 'strike')) : undefined;
        s = act(s, (f || ch[Math.floor(rand(p) * ch.length)]).id);
        const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
        for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  }, 180000);
});
