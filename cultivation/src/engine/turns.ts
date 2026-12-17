// THE TURNS OF THE WORLD (Regression step 2d; REGRESSION.md §3). Every life is the same world, but a few things in it
// are rolled again each time ("a different turn of it"): where the old root grows, and more as they are written. So a
// memory from another life is a shortcut that can be wrong. Rolled the first time a life asks, with that life's dice,
// and kept for the rest of it. Pure: no UI.
import type { GameState } from './state';
import { rand } from './rng';

export const TURNS = {
  /** Where the old root in the low hills grows this time (data/knowledge.ts secret.root_*). */
  root: ['gully', 'falls', 'graves'],
  /** Whether the riders from the Gourd Hills burn the reed village before the war does: the year you turn 15, 18, or
   *  not at all (a third of lives). engine/world.ts; event.raid_*. */
  raid: ['15', '18', 'quiet', 'quiet', 'quiet', 'quiet'],
  /** The girl with the good teeth in the Sunken Ruins: does she mean "split everything" (data/scenes/ruins.ts). */
  ally: ['false', 'false', 'true', 'true', 'true'],
  /** The first pedlar's "thousand-year ginseng": real (not a thousand years, but old) in one life in four. */
  pedlar: ['real', 'fake', 'fake', 'fake'],
  /** The young man who fell into the ravine: do the ones who did that to him come after whoever took his pouch. */
  stranger: ['hunted', 'alone', 'alone'],
  /** Which parent the black cough takes hold of first (data/scenes/events.ts ev.parentIll). */
  cough: ['mother', 'father'],
  /** Great foes' habits (data/habits.ts): in one life in three, this tell means something else. */
  habitWolf: ['usual', 'usual', 'other'],
  habitRogue: ['usual', 'usual', 'other'],
  habitGuardian: ['usual', 'usual', 'other'],
} as const satisfies Record<string, readonly string[]>;
export type TurnId = keyof typeof TURNS;

/** How this thing turned out in this life (rolled once, the first time it is asked). */
export function turnOf<T extends TurnId>(s: GameState, id: T): (typeof TURNS)[T][number] {
  const t = (s.flags.turn ||= {}) as Record<string, string>;
  if (!t[id]) { const opts = TURNS[id]; t[id] = opts[Math.floor(rand(s) * opts.length)]; }
  return t[id] as (typeof TURNS)[T][number];
}
