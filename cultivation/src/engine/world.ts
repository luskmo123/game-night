// The world's own default timeline (WORLD_BIBLE §7.3), run once a year as a cheap simulation.
// Not a script: dates drift, and things can fail to happen. Nothing here teaches the player anything;
// the world only changes, and the player learns of it by acting (going, asking, listening).
import type { GameState } from './state';
import { rand, chance } from './rng';
import { npcDies, living } from './core';

export const WORLD_EVENTS = {
  ancestorDead: { name: 'The old one in the capital died', around: 25 },
  sectWar: { name: 'The sects went to war over the succession', around: 26 },
  sunfall: { name: 'Sunfall crossed the western passes', around: 30 },
  hollowBellFell: { name: 'Hollow Bell Temple was destroyed', around: 45 },
} as const;
export type WorldEventId = keyof typeof WORLD_EVENTS;

const yearsSinceBirth = (s: GameState) => Math.floor((s.t - s.flags.birthT) / 12);
export const happened = (s: GameState, id: WorldEventId) => s.world.events.includes(id);

/** Called every month from time.pass. The Sunken Ancestor Ruins open for two months, then every 30 years. */
export function worldMonth(s: GameState) {
  if (s.world.ruinsT && s.t >= s.world.ruinsT && s.t >= s.world.ruinsUntil) {
    s.world.ruinsUntil = s.t + 2; s.world.ruinsT += 360;
    s.flags.ruinsOpenings = (s.flags.ruinsOpenings || 0) + 1;
  }
}
export const ruinsOpen = (s: GameState) => s.t < (s.world.ruinsUntil || 0);

/** Called once per in-game year from time.pass (inside a tick: no learning allowed here). */
export function worldYear(s: GameState) {
  const y = yearsSinceBirth(s);
  if (!s.world.testHeld && s.t > s.world.testT + 1) s.world.testHeld = true;
  const maybe = (id: WorldEventId, spread: number, after?: WorldEventId) => {
    if (happened(s, id) || (after && !happened(s, after))) return;
    const target = WORLD_EVENTS[id].around + (s.flags[`drift:${id}`] ??= Math.round((rand(s) - 0.5) * spread));
    if (y >= target) { s.world.events.push(id); s.flags[`year:${id}`] = s.t; }
  };
  maybe('ancestorDead', 6);
  maybe('sectWar', 2, 'ancestorDead');
  maybe('sunfall', 8);
  maybe('hollowBellFell', 10, 'sectWar');
  // the war reaches the reed country: raids, burning, conscription
  if (!s.world.villageBurned) {
    const p = happened(s, 'sunfall') ? 0.05 : happened(s, 'sectWar') ? 0.015 : 0.004;
    if (chance(s, p)) { s.world.villageBurned = true; s.flags.raidPending = s.location === 'village' ? 'present' : 'away'; s.flags.raidT = s.t; }
  }
  // the temple's people do not survive its fall
  if (happened(s, 'hollowBellFell')) for (const n of living(s, x => x.place === 'hollowbell' && !x.family)) if (chance(s, 0.7)) npcDies(s, n, 'Died when Hollow Bell Temple burned');
}
