// Text quality (update 040): mid and late game in every place; no broken words, leftover code, internal ids,
// doubled words, or dead ends.
import { it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { rand } from '../src/engine/rng';
import { withAction, learnIn } from '../src/engine/knowledge';
import { KNOWLEDGE } from '../src/data/knowledge';
import { ATLAS } from '../src/data/atlas';
import { SCENES } from '../src/engine/core';
import { statusPanel, peoplePanel, placesPanel, belongingsPanel } from '../src/ui/render';
const BAD: [string, RegExp][] = [
  ['undefined', /\bundefined\b/], ['NaN', /\bNaN\b/], ['object', /\[object/], ['null', /\bnull\b/], ['template', /\$\{/],
  ['double word', /\b(the|a|an|to|of|and|is)\s+\1\b/i], ['camelId', /\b[a-z]+[A-Z][a-z]+[A-Za-z]*\b/], ['imgkey', /\b(gf|pet|item|outfit|fight|npc)-[a-z0-9-]+\b/], ['space-punct', / [,.;:!?](?!\.)/], ['empty paren', /\(\s*\)/],
];
function mk(seed: number, realm: 'qi' | 'foundation' | 'core' | 'soul', loc: string): GameState {
  let s = newGame(seed); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  const c = s.char; c.ageMonths = 120 * 12; c.lifespan = 900; c.roots = { kind: 'three', purity: { water: 30 } }; c.manual = 'pineBreath'; c.stones = 3000; c.coins = 2000;
  if (realm === 'qi') { c.realm = 'qi'; c.stage = 9; } else if (realm === 'foundation') { c.realm = 'foundation'; c.stage = 2; c.fires = 3; } else { c.realm = 'core'; c.stage = 2; c.core = 6; if (realm === 'soul') c.soul = 2; }
  c.maxHealth = c.health = realm === 'qi' ? 220 : realm === 'foundation' ? 320 : realm === 'core' ? 520 : 900;
  c.arts = ['pinePalm', 'hengSword', 'silkStep']; c.talismans = { fire: 2, swordSeal: 1, escape: 1 };
  withAction('k', () => { for (const k of KNOWLEDGE.filter(d => d.isTrue).map(d => d.id)) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
  s.location = loc; s.scene = { id: SCENES[loc] ? loc : 'riverfork' }; if (!SCENES[loc]) s.location = 'riverfork';
  return s;
}
it('text quality: every place, every realm, no broken text and no dead ends', () => {
  const found = new Map<string, string>(); const deadEnds = new Set<string>();
  const check = (where: string, text: string) => { const t = text.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    for (const [k, re] of BAD) { const m = t.match(re); if (m && !found.has(`${k}:${m[0]}`)) found.set(`${k}:${m[0]}`, `${where} :: ${t.slice(Math.max(0, (m.index || 0) - 60), (m.index || 0) + 60)}`); } };
  const places = Object.keys(ATLAS); let n = 0;
  for (const realm of ['qi', 'foundation', 'core', 'soul'] as const) for (let i = 0; i < places.length; i++) {
    let s = mk(i * 31 + realm.length, realm, places[i]); const p = emptyState(i + 1);
    for (let k = 0; k < 90 && !s.dead; k++) {
      const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
      if (!ch.length) { deadEnds.add(`${s.scene.id} (${realm} @ ${places[i]})`); break; }
      const before = s.log.length; const pick = s.scene.id === 'fight' ? (ch.find(c => c.id === (s.char.health < s.char.maxHealth * 0.4 ? 'flee' : 'strike')) || ch[0]) : ch[Math.floor(rand(p) * ch.length)];
      try { s = act(s, pick.id, 'Probe Lin'); } catch (e) { found.set(`crash:${s.scene.id}/${pick.id}`, String(e).slice(0, 200)); break; }
      n++;
      for (const l of s.log.slice(before)) if (l.k !== 'portrait') check(`${s.scene.id}/${l.k}`, l.t);
      for (const c of choicesOf(s)) check(`choice ${s.scene.id}/${c.id}`, `${c.text}. ${c.hint || ''}`);
      if (k % 30 === 0) { check('status', statusPanel(s)); check('people', peoplePanel(s)); check('places', placesPanel(s)); check('bag', belongingsPanel(s)); }
    }
  }
  expect(n).toBeGreaterThan(5000);
  expect([...deadEnds]).toEqual([]);
  expect([...found.entries()].map(([k, v]) => `${k}  =>  ${v}`)).toEqual([]);
}, 900000);
