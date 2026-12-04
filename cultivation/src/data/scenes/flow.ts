// Where a life goes after an action that spends time. Kept apart from the scenes so any scene file can use it.
import { goto } from '../../engine/core';
import type { GameState } from '../../engine/state';
import { rollEvent } from '../../engine/events';
import { atWall } from '../../engine/cultivation';

export const HUB: Record<string, string> = { village: 'village', county: 'village', riverfork: 'riverfork',
  coldpine: 'sect.coldpine', crimson: 'sect.crimson', hollowbell: 'sect.hollowbell', blacksilk: 'sect.blacksilk', blackmarsh: 'blackmarsh' };
export const home = (s: GameState) => goto(s, HUB[s.location] || 'village');

/** After an action that spends time: world things that reached you first, then maybe a situational event, else back to where you are. */
export function after(s: GameState, pool?: string, p = 0.3) {
  if (s.dead) return;
  if (s.flags.raidPending === 'present' && (s.location === 'village' || s.location === 'county')) { delete s.flags.raidPending; goto(s, 'ev.raid'); return; }
  if (s.flags.raidPending === 'away' && (s.location === 'village' || s.location === 'county')) { delete s.flags.raidPending; goto(s, 'ev.ashes'); return; }
  // standing at a wall, the world keeps showing you things (only if something else isn't happening)
  if (p > 0 && atWall(s) && rollEvent(s, 'insight', 0.22)) return;
  // the grey in the qi shows itself (WORLD_BIBLE §3.7)
  if (p > 0 && s.char.taint >= 25 && rollEvent(s, 'taint', 0.5)) return;
  if (rollEvent(s, pool || (s.location === 'county' ? 'village' : s.location), p)) return;
  home(s);
}
