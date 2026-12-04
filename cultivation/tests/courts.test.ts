// The hidden worlds (update 025): the Hidden Courts and the Tomb-World.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { addNpc } from '../src/engine/core';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const ALL = ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core', 'item.spirit_stone', 'world.central_land', 'world.yunze', 'world.xuanqiong', 'world.cangwu_war', 'place.inverted_lake', 'place.tomb_world'];
function elder(seed: number, soul = 0) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 260 * 12; s.char.lifespan = 900; s.char.roots = { kind: 'three', purity: { water: 30 } }; s.char.manual = 'pineBreath';
  s.char.realm = 'core'; s.char.stage = 2; s.char.core = 6; s.char.soul = soul; s.char.health = s.char.maxHealth = 1500; s.char.stones = 100;
  withAction('k', () => { for (const k of ALL) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
  return s;
}
const at = (s: GameState, loc: string) => { s.location = loc; s.scene = { id: loc }; return s; };

describe('the Hidden Courts', () => {
  it('the doors: under Hollow Bell once it has fallen, under the Inverted Lake, under the palace (title-holder or a strong soul)', () => {
    const v = at(elder(1), 'village'); expect(choicesOf(v).map(c => c.id)).not.toContain('court:bells');
    v.world.events.push('hollowBellFell'); expect(choicesOf(v).map(c => c.id)).toContain('court:bells');
    expect(choicesOf(at(elder(2), 'yunze')).map(c => c.id)).toContain('court:moon');
    const x = at(elder(3), 'xuanqiong'); expect(choicesOf(x).find(c => c.id === 'court:emperor')?.locked).toBeTruthy();
    x.flags.titleHolder = 1; expect(choicesOf(x).find(c => c.id === 'court:emperor')?.locked).toBeFalsy();
  });
  it('the bells can be broken (mercy) or eaten (ruin); the queen gives back what was kept; the emperor gives the key', () => {
    let b = at(elder(4), 'village'); b.world.events.push('hollowBellFell'); b.char.karma = 4; b = act(b, 'court:bells'); b = act(b, 'free'); expect(b.char.karma).toBe(1);
    let m = at(elder(5), 'yunze'); m = act(m, 'court:moon'); m = act(m, 'truth'); expect(m.char.manual).toBe('moonBreath');
    let e = at(elder(6, 4), 'xuanqiong'); e = act(e, 'court:emperor'); e = act(e, 'listen');
    expect(e.flags.arrayKey).toBe(true); expect(e.char.items).toContain('A warm black stone with one line on it');
  });
});

describe('the Tomb-World', () => {
  it('you can find someone you lost, once, and it can settle their demon', () => {
    let s = at(elder(7), 'xuanqiong'); const sp = addNpc(s, 'spouse', 'male', 80, 'kind', true, 'He Lu', 'helu', 'village'); sp.alive = false; sp.met = true; sp.opinion = 70; sp.role = 'spouse'; s.flags.regretSpouse = 'helu';
    s = act(s, 'zangjing'); s = act(s, 'in'); expect(s.location).toBe('tomb');
    s.scene = { id: 'tomb' }; s = act(s, 'seek'); s = act(s, 'shade:helu');
    expect(s.flags['hd:settled:spouse']).toBe(true); expect(s.flags['shade:helu']).toBe(true);
    s.scene = { id: 'tomb' }; expect(choicesOf(s).map(c => c.id)).not.toContain('seek');
  });
  it('ten years inside, and the Tomb tries to keep you', () => {
    let s = at(elder(8), 'tomb'); s.flags.tombMonths = 118; s = act(s, 'river');
    if (!s.dead) expect(s.scene.id).toBe('tw.keep');
  });
  it('years among the hidden worlds: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [];
    for (let seed = 1; seed <= 16; seed++) {
      let s = at(elder(seed * 11, seed % 2 ? 4 : 0), ['tomb', 'xuanqiong', 'yunze', 'village'][seed % 4]); s.world.events.push('hollowBellFell'); if (seed % 3 === 0) s.flags.titleHolder = 1;
      const p = emptyState(seed);
      for (let i = 0; i < 60 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['flysouth', 'desert', 'riverfork', 'home', 'jiulu'].includes(c.id));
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
