// Ways of making a living (CLAUDE.md §9–10, NPCS_AND_CHOICES: "every life is valid"). Each career is a ladder
// with its own ranks, a door into it (usually a person you meet), work that takes months, and events of its
// own. None of them is the main path; most of them open a side door into cultivation, or into trouble.
// The scenes live in data/scenes/careers-mortal.ts and careers-rogue.ts; this file holds the ladders.
import type { GameState } from '../engine/state';
import { check, type ChoiceDef } from '../engine/core';
import { say, chronicle } from '../engine/state';

export interface CareerDef {
  id: string; name: string;
  ranks: string[];
  need: number[];                                    // xp to try for the next rank (need[r] = from rank r to r + 1)
  rise: (s: GameState) => number;                    // how good your try is (against difficulty 60)
  riseText: (rank: string, s: GameState) => string;  // what happens when you rise
  places: string[];                                  // where you can work at it
  cost?: number[];                                   // copper to pay for the next rank (merchants rent stalls)
  onRise?: (s: GameState, rank: number) => void;     // something you are given when you rise
}
export const CAREERS: Record<string, CareerDef> = {};
export const defineCareer = (d: CareerDef) => (CAREERS[d.id] = d);

/** A teacher in a trade, if they are still alive to be mentioned. */
export const alive = (s: GameState, id: string) => !!s.npcs[id]?.alive;
export const career = (s: GameState, id: string) => s.careers?.[id];
export const rankOf = (s: GameState, id: string) => s.careers?.[id]?.rank ?? -1;
export const rankName = (s: GameState, id: string) => { const c = career(s, id); return c ? CAREERS[id].ranks[c.rank] : ''; };
export function startCareer(s: GameState, id: string) {
  s.careers ??= {};
  if (s.careers[id]) return;
  s.careers[id] = { rank: 0, xp: 0, since: s.t, data: {} };
  chronicle(s, `Became a ${CAREERS[id].ranks[0]}.`);
}
export function gainXp(s: GameState, id: string, n: number) { const c = career(s, id); if (c) c.xp += n; }

/** "Try for the next rank": shown when you have done enough; it can fail, and failing costs the time. */
export function riseAction(id: string, done: (s: GameState) => void): ChoiceDef {
  return {
    id: `rise:${id}`, style: 'plain',
    text: s => { const d = CAREERS[id], c = career(s, id)!; const r = d.ranks[c.rank + 1]; return `Try to become ${/^(a|an|the) /i.test(r) ? r : `${/^[aeiou]/i.test(r) ? 'an' : 'a'} ${r}`}${d.cost ? ` (${d.cost[c.rank]} copper)` : ''}`; },
    show: s => { const d = CAREERS[id], c = career(s, id); return !!c && c.rank < d.ranks.length - 1 && c.xp >= d.need[c.rank] * 0.6 && d.places.includes(s.location) && !s.sect; },
    req: s => { const d = CAREERS[id], c = career(s, id)!; return c.xp < d.need[c.rank] ? 'Not yet: you need more time at the work' : d.cost && s.char.coins < d.cost[c.rank] ? `Requires: ${d.cost[c.rank]} copper` : null; },
    run: s => {
      const d = CAREERS[id], c = career(s, id)!;
      if (d.cost) s.char.coins -= d.cost[c.rank];
      if (d.cost || check(s, d.rise(s) + (c.xp - d.need[c.rank]) * 2, 60)) {
        c.rank += 1; say(s, d.riseText(d.ranks[c.rank], s), 'warm'); chronicle(s, `Became a ${d.ranks[c.rank]}.`); d.onRise?.(s, c.rank);
      } else { c.xp = Math.floor(c.xp * 0.8); say(s, 'Not this time. People who are better at it than you are say so, and they are right.'); }
      done(s);
    },
  };
}
