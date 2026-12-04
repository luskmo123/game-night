// Kill named people at random moments in hundreds of lives, and check nothing afterwards treats them as alive.
import { it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { rand } from '../src/engine/rng';
import { withAction, asTick } from '../src/engine/knowledge';
import { npcDies } from '../src/engine/core';

const OK = /the way|holds the post|dead|died|dies|death|grave|corpse|body|bodies|ghost|buried|bury|remember|memory|used to|ashes|funeral|incense|mourn|shrine|was \w+|had been|missing|gone|late |tomb|bones|killed/i;
const named = (s: GameState) => Object.values(s.npcs).filter(n => n.met && !/^(child|sweetheart)/.test(n.id) && n.name.length > 3);
function kill(s: GameState, p: GameState) {
  const live = named(s).filter(n => n.alive);
  if (!live.length) return;
  const n = live[Math.floor(rand(p) * live.length)];
  asTick(() => npcDies(s, n, 'A fever'));
}
it('dead people stay dead: no scene, choice or line treats someone dead as alive', () => {
  const found = new Map<string, string>();
  const starts: [string, string, string][] = [['', '', ''], ['coldpine', 'cp.arrive', 'outer disciple'], ['crimson', 'cf.arrive', 'bought apprentice'], ['hollowbell', 'hb.arrive', 'novice'], ['blacksilk', 'bs.arrive', 'apprentice']];
  for (const [sect, arrive, rank] of starts) for (let seed = 1; seed <= 60; seed++) {
    let s = newGame(seed * 977 + sect.length);
    const p = emptyState(seed);
    for (let i = 0; i < 6 && s.scene.id.startsWith('create'); i++) { const cc = choicesOf(s).filter(c => !c.locked); s = act(s, cc[Math.floor(rand(p) * cc.length)].id, SCENES[s.scene.id].input ? 'Gu An' : undefined); }
    if (sect) { s.flags.chosenSect = sect; s.flags.chosenRank = rank; s.char.ageMonths = 15 * 12; s.char.roots = { kind: 'four', purity: { wood: 20 } }; withAction('t', () => (SCENES as any)[arrive].enter(s)); s.scene = { id: arrive }; }
    for (let i = 0; i < 400 && !s.dead; i++) {
      // people die while time passes, between scenes (never in the middle of a conversation)
      if (i % 25 === 12 && /^(village|riverfork|capital|blackmarsh|sect\.)/.test(s.scene.id)) kill(s, p);
      const dead = Object.values(s.npcs).filter(n => !n.alive && n.met).map(n => n.name);
      const living = Object.values(s.npcs).filter(n => n.alive).map(n => n.name);
      const before = s.log.length;
      const ch = choicesOf(s).filter(c => !c.locked && c.id !== 'desert');
      if (!ch.length) break;
      for (const c of choicesOf(s)) for (const d of dead) if (!/^bag\./.test(s.scene.id) && c.text.includes(d) && !OK.test(c.text) && !living.some(x => x !== d && x.includes(d) && c.text.includes(x))) found.set(`choice ${s.scene.id}/${c.id}`, c.text.slice(0, 120));
      s = act(s, ch[Math.floor(rand(p) * ch.length)].id);
      for (const l of s.log.slice(before)) if (!['death', 'journal', 'sys', 'portrait', 'choice', 'head'].includes(l.k) && !/^(hd\.|bag\.)/.test(s.scene.id)) for (const d of dead) if (l.t.includes(d) && !OK.test(l.t) && !living.some(x => x !== d && x.includes(d) && l.t.includes(x))) found.set(`line ${s.scene.id} :: ${l.t.slice(0, 70)}`, d);
    }
  }
  expect([...found.entries()].map(([k, v]) => `${k}  [${v}]`)).toEqual([]);
}, 300000);
