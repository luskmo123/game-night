// THE PEAK (Regression step 3; REGRESSION.md §10). How far a life climbed and how old it was when it got there, and
// from that a soul's best across all its lives: what the leaderboard ranks. Furthest realm and stage first; then the
// fewer lives it took; then the younger age. Pure: no UI, no network.
import { REALMS } from '../data/realms';
import { ageYears, type GameState } from './state';

export interface Peak { realm: string; stage: number; age: number }
/** A soul's best: the peak, and in which of its lives (1 = the first) it was reached. */
export interface Best extends Peak { life: number }

export const realmRank = (id: string) => REALMS.findIndex(r => r.id === id);
/** Is b further up the ladder than a? (Same realm and stage is not further.) */
export function above(a: Pick<Peak, 'realm' | 'stage'> | undefined, b: Pick<Peak, 'realm' | 'stage'>) {
  if (!a) return true;
  const ra = realmRank(a.realm), rb = realmRank(b.realm);
  return rb !== ra ? rb > ra : b.stage > a.stage;
}
/** Does b rank before a on the board? Further, then fewer lives, then younger. */
export function better(a: Best | undefined, b: Best) {
  if (!a) return true;
  if (above(a, b)) return true;
  if (above(b, a)) return false;
  return b.life !== a.life ? b.life < a.life : b.age < a.age;
}

/** Called after every action: the first time this life stands somewhere new, remember how old it was. */
export function notePeak(s: GameState) {
  const now = { realm: s.char.realm, stage: s.char.stage };
  if (realmRank(now.realm) < 0) return;
  if (above(s.flags.peak, now)) s.flags.peak = { ...now, age: ageYears(s) };
}
/** This life's peak (a life from before peaks were kept: where it stood, at the age it is now). */
export const peakOf = (s: GameState): Peak => s.flags.peak ? { ...s.flags.peak } : { realm: s.char.realm, stage: s.char.stage, age: ageYears(s) };

/** The soul's best over the lives it has ended and the one it is living (if any). */
export function bestOf(lives: { realm: string; stage: number; age: number; peak?: Peak }[], living?: GameState): Best | undefined {
  let best: Best | undefined;
  lives.forEach((l, i) => { const p = l.peak || { realm: l.realm, stage: l.stage, age: l.age }; const b = { ...p, life: i + 1 }; if (realmRank(b.realm) >= 0 && better(best, b)) best = b; });
  if (living && !living.dead) { const b = { ...peakOf(living), life: lives.length + 1 }; if (better(best, b)) best = b; }
  return best;
}
