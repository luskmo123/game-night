// THE TURNS OF THE WORLD (Regression step 2d; REGRESSION.md §3). Every life is the same world, but a few things in it
// are rolled again each time ("a different turn of it"): where the old root grows, and more as they are written. So a
// memory from another life is a shortcut that can be wrong. Rolled the first time a life asks, with that life's dice,
// and kept for the rest of it. Pure: no UI.
import type { GameState } from './state';
import { rand } from './rng';

export const TURNS = {
  /** Where the old root in the low hills grows this time (data/knowledge.ts secret.root_*). */
  root: ['gully', 'falls', 'graves'],
} as const satisfies Record<string, readonly string[]>;
export type TurnId = keyof typeof TURNS;

/** How this thing turned out in this life (rolled once, the first time it is asked). */
export function turnOf<T extends TurnId>(s: GameState, id: T): (typeof TURNS)[T][number] {
  const t = (s.flags.turn ||= {}) as Record<string, string>;
  if (!t[id]) { const opts = TURNS[id]; t[id] = opts[Math.floor(rand(s) * opts.length)]; }
  return t[id] as (typeof TURNS)[T][number];
}
