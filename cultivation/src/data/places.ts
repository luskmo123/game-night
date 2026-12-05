// PLACES (update 031). Every place a life has been to, or only heard of: what the character knows about it, and
// nothing more. The knowledge entry is what they have learned; visits and the chronicle are what they lived there.
import { ATLAS } from './atlas';
import type { GameState } from '../engine/state';

export interface PlaceInfo { know: string; img: string; land: string }
/** location id → the journal entry about it, its picture, and the country it belongs to (from data/atlas.ts). */
export const PLACES: Record<string, PlaceInfo> = Object.fromEntries(Object.entries(ATLAS).filter(([, p]) => p.know && p.img).map(([id, p]) => [id, { know: p.know!, img: p.img!, land: p.land || '' }]));
export interface Visit { first: number; last: number; n: number }
const visits = (s: GameState) => (s.flags.visits ||= {}) as Record<string, Visit>;
/** Called after every action: where you are now goes into the record (a new stay when you have just arrived). */
export function markVisit(s: GameState, before: string) {
  if (!PLACES[s.location]) return;
  const v = visits(s)[s.location];
  if (!v) visits(s)[s.location] = { first: s.t, last: s.t, n: 1 };
  else { if (before !== s.location) v.n += 1; v.last = s.t; }
}
export const visitOf = (s: GameState, id: string): Visit | undefined => (s.flags.visits || {})[id];
