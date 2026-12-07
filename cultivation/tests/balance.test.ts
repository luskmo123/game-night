// Balance guard rails (update 022): a diligent Cold Pine disciple who saves merit for the jade box.
// Loose bounds only: this exists so a future change cannot quietly make the later realms unreachable,
// or make them easy. The full measurement (60 lives per root) is in ChangeAndInfo/022.
import { it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState } from '../src/engine/state';
import { rand } from '../src/engine/rng';
import { withAction } from '../src/engine/knowledge';
import { SCENES } from '../src/engine/core';
import { layerOf, atWall, canEstablish, inFoundation, inCore, inSoul } from '../src/engine/cultivation';

const ROOTS: Record<string, any> = {
  five: { kind: 'five', purity: { wood: 10, fire: 10, water: 10, earth: 10, metal: 10 } },
  four: { kind: 'four', purity: { wood: 20, fire: 15, water: 10, earth: 12 } },
  three: { kind: 'three', purity: { wood: 30, fire: 20, water: 15 } },
  dual: { kind: 'dual', purity: { wood: 45, water: 35 } },
  heavenly: { kind: 'heavenly', purity: { wood: 80 } },
};
it('a careful life can climb, and most do not get far', () => {
  const out: Record<string, Record<string, number>> = {};
  for (const [rk, root] of Object.entries(ROOTS).filter(([k]) => ['four', 'heavenly'].includes(k))) {
    const N = 24, ages: Record<string, number[]> = { L3: [], L6: [], L9: [], L13: [], found: [], core: [], soul: [] }, ends: Record<string, number> = {};
    for (let seed = 1; seed <= N; seed++) {
      let s = newGame(seed * 977 + rk.length);
      s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
      s.char.roots = root; s.flags.chosenSect = 'coldpine'; s.flags.chosenRank = 'outer disciple'; s.char.ageMonths = 14 * 12 + 3;
      withAction('t:arrive', () => { (SCENES as any)['cp.arrive'].enter?.(s); }); s.scene = { id: 'cp.arrive' };
      const p = emptyState(seed); const seen = new Set<string>();
      for (let i = 0; i < 4000 && !s.dead; i++) {
        const age = s.char.ageMonths / 12, L = layerOf(s);
        for (const [k, ok] of [['L3', L >= 3], ['L6', L >= 6], ['L9', L >= 9], ['L13', L >= 13], ['found', inFoundation(s) || inCore(s)], ['core', inCore(s)], ['soul', inSoul(s)]] as const) if (ok && !seen.has(k)) { seen.add(k); ages[k].push(age); }
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
        if (!ch.length) break;
        const has = (id: string) => ch.find(c => c.id === id);
        const id = (() => {
          if (s.scene.id === 'fight') return s.char.health < s.char.maxHealth * 0.45 ? (has('flee') ? 'flee' : ch[0].id) : (has('strike') ? 'strike' : ch[0].id);
          if (s.scene.id === 'fight.mercy') return has('spare')?.id || ch[0].id;
          if (s.scene.id === 'hd.trial') return 'face';
          if (s.scene.id === 'rv.branch') return 'stay';
          if (s.scene.id === 'wall.ready') return s.char.cracks >= 2 || rand(p) < 0.15 ? 'push' : 'wait';
          if (['found.ready', 'gc.ready', 'ns.ready', 'ns.tribready'].includes(s.scene.id)) return has('go')?.id || ch[0].id;
          if (s.scene.id === 'gc.wave' || s.scene.id === 'ns.wave') return has('stones')?.id || has('shield')?.id || 'endure';
          if (s.scene.id === 'ns.birth') return 'break';
          if (s.scene.id === 'ns.flee') return has('drift')?.id || ch[0].id;
          for (const k of ['foundpill', 'condense', 'shatter', 'soultrib']) if (has(k)) return k;
          // saving for the jade box: missions and chores from layer 9, never spend merit on anything else
          if (layerOf(s) >= 9 && !s.char.pills.foundation && !atWall(s) && rand(p) < 0.4) { const m = has('mission') || has('chores'); if (m) return m.id; }
          if (canEstablish(s) && !s.char.pills.foundation && rand(p) < 0.7) { const work = ch.filter(c => ['mission', 'chores'].includes(c.id)); if (work.length) return work[Math.floor(rand(p) * work.length)].id; }
          if (s.char.pills.foundation && canEstablish(s) && has('establish')) return 'establish';
          if (atWall(s) && s.char.cracks >= 2 && has('push')) return 'push';
          if (atWall(s) && has('lean')) return 'lean';
          if (has('stones') && s.char.stones >= 6 && rand(p) < 0.5) return 'stones';
          if (has('seclude') && rand(p) < 0.6) return 'seclude';
          if (has('cultivate')) return 'cultivate';
          const safe = ch.filter(c => !['desert', 'leave', 'home', 'volunteer', 'east', 'veinpill', 'pineslip', 'pill'].includes(c.id));
          return (safe.length ? safe : ch)[Math.floor(rand(p) * (safe.length ? safe : ch).length)].id;
        })();
        try { s = act(s, id); } catch { s = act(s, ch[0].id); }
      }
      const end = s.dead ? (s.epitaph || '').replace(/.*\. /, '').slice(0, 38) || 'dead' : `alive at ${Math.floor(s.char.ageMonths / 12)}`;
      const key = s.dead ? (/[Oo]ld age|lifespan/.test(JSON.stringify(s.chronicle.slice(-2))) ? 'old age' : 'killed') : 'still alive';
      ends[key] = (ends[key] || 0) + 1; void end;
    }
    const med = (a: number[]) => a.length ? Math.round(a.sort((x, y) => x - y)[Math.floor(a.length / 2)]) : '-';
    out[rk] = Object.fromEntries(Object.entries(ages).map(([k, v]) => [k, v.length]));
    console.log(`ROOT ${rk.padEnd(9)} reached(median age): L3 ${ages.L3.length}(${med(ages.L3)}) L6 ${ages.L6.length}(${med(ages.L6)}) L9 ${ages.L9.length}(${med(ages.L9)}) L13 ${ages.L13.length}(${med(ages.L13)}) found ${ages.found.length}(${med(ages.found)}) core ${ages.core.length}(${med(ages.core)}) soul ${ages.soul.length}(${med(ages.soul)}) of ${N} | ends ${JSON.stringify(ends)}`);
  }
  // heavenly roots: most reach the late layers, many reach Foundation; pseudo roots: few reach layer 13, none easily reach the core
  expect(out.heavenly.L9).toBeGreaterThanOrEqual(15); expect(out.heavenly.found).toBeGreaterThanOrEqual(4);
  expect(out.four.L9).toBeGreaterThanOrEqual(10); expect(out.four.L13).toBeLessThanOrEqual(22); expect(out.four.core).toBeLessThanOrEqual(2);
}, 600000);
