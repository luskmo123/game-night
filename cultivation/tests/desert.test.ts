// The Bone Wind Desert (update 037): Kuquan, the Shade-Sand Sect, the White Sea of Bone and the Bone Mother.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';
import { palaceCap } from '../src/engine/palaces';

const ALL = ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core', 'item.spirit_stone', 'place.moling', 'place.bone_wind'];
function wanderer(seed: number, realm: 'qi' | 'foundation' | 'core' = 'foundation') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 90 * 12; s.char.lifespan = 400; s.char.roots = { kind: 'three', purity: { water: 30 } }; s.char.manual = 'pineBreath'; s.char.stones = 300;
  s.char.realm = realm; s.char.stage = realm === 'qi' ? 8 : 2; if (realm === 'core') s.char.core = 5; s.char.fires = 2; s.char.health = s.char.maxHealth = 600;
  withAction('k', () => { for (const k of ALL) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
  return s;
}
const at = (s: GameState, loc: string) => { s.location = loc; s.scene = { id: loc }; return s; };
const knowAll = (s: GameState) => withAction('k', () => { for (const k of ['place.kuquan', 'sect.yinsha', 'place.white_sea']) learnIn(s, k, { type: 'experience', actionId: 'k' }); });

describe('the Bone Wind Desert', () => {
  it('the desert crossing can stop at the oasis; Mo Ling can ride back to it', () => {
    let s = wanderer(1); s.scene = { id: 'ab.desert' }; s.location = 'riverfork';
    expect(choicesOf(s).map(c => c.id)).toContain('oasis'); s = act(s, 'oasis');
    expect(s.location).toBe('kuquan'); expect(knowsTerm(s, 'Kuquan')).toBe(true);
    const m = at(wanderer(2), 'moling'); expect(choicesOf(m).map(c => c.id)).not.toContain('kuquan');   // not before you know it is there
    knowAll(m); expect(choicesOf(m).map(c => c.id)).toContain('kuquan');
  });
  it('the bone-pickers dig up copper, and sometimes a relic of the old war', () => {
    let got = 0, relic = 0;
    for (let i = 0; i < 30; i++) { const s = at(wanderer(i + 3), 'kuquan'); const c0 = s.char.coins; const r = act(s, 'pick'); if (r.char.coins > c0) got++; if ((r.char.kit || []).some(k => ['warSpear', 'boneCoat'].includes(k))) relic++; }
    expect(got).toBeGreaterThan(10); expect(relic).toBeGreaterThan(0);
  });
  it('the Shade-Sand Sect refines a corpse from a body you bring, and buys the rest', () => {
    let s = at(wanderer(40), 'yinsha'); knowAll(s); s.flags.bodies = 2;
    s = act(s, 'refine'); expect(s.char.beast?.line).toBe('corpse'); expect(s.flags.bodies).toBe(1);
    s.scene = { id: 'yinsha' }; s = act(s, 'sell'); expect(s.flags.bodies).toBe(0);
  });
  it('a life lamp counts as two fires at Foundation, two palaces in a core', () => {
    const a = wanderer(41, 'core'); const cap = palaceCap(a); a.flags.lifeLamp = true; expect(palaceCap(a)).toBe(cap + 2);
  });
  it('the white sea gives and takes; stay long enough and she looks at you', () => {
    let mother = false, lamp = false;
    for (let i = 0; i < 40 && !(mother && lamp); i++) {
      let s = at(wanderer(i + 50, 'core'), 'whitesea'); knowAll(s);
      for (let k = 0; k < 6 && !s.dead; k++) {
        if (s.scene.id === 'ws.mother') { mother = true; s = act(s, 'run'); break; }
        if (s.scene.id === 'fight') { s = act(s, 'flee'); continue; }
        if (s.scene.id !== 'whitesea') { s.scene = { id: 'whitesea' }; s.location = 'whitesea'; }
        s = act(s, 'search'); if (s.flags.lifeLamp) lamp = true;
      }
    }
    expect(mother).toBe(true);
  });
  it('years in the desert: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [];
    for (let seed = 1; seed <= 16; seed++) {
      let s = at(wanderer(seed * 17, (['qi', 'foundation', 'core'] as const)[seed % 3]), ['kuquan', 'yinsha', 'whitesea'][seed % 3]);
      const p = emptyState(seed);
      for (let i = 0; i < 70 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['desert', 'flysouth', 'jiulu', 'heng'].includes(c.id));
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
