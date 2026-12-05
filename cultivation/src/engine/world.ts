// The world's own default timeline (WORLD_BIBLE §7.3), run once a year as a cheap simulation.
// Not a script: dates drift, and things can fail to happen. Nothing here teaches the player anything;
// the world only changes, and the player learns of it by acting (going, asking, listening).
import type { GameState } from './state';
import { rand, chance } from './rng';
import { npcDies, living, markNpc } from './core';
import { npcLifeYear } from './npclife';

export const WORLD_EVENTS = {
  ancestorDead: { name: 'The old one in the capital died', around: 25 },
  sectWar: { name: 'The sects went to war over the succession', around: 26 },
  sunfall: { name: 'Sunfall crossed the western passes', around: 30 },
  hollowBellFell: { name: 'Hollow Bell Temple was destroyed', around: 45 },
  greatHeng: { name: 'Envoys from Great Heng came to absorb Qianyu', around: 60 },
  drownedPalace: { name: 'The Drowned Palace rose out of the Abyssal Sea', around: 120 },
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

/** Named cultivators keep climbing while you live. Most stall; a few break through. */
function npcsClimb(s: GameState) {
  for (const n of Object.values(s.npcs)) {
    if (!n.alive || n.layer === undefined || !n.growth) continue;
    const wall = [3, 6, 9, 12].includes(Math.floor(n.layer)) && rand(s) < (n.growth >= 0.5 ? 0.3 : 0.6);   // walls stop them too; less so the gifted
    if (wall && rand(s) < 0.1) markNpc(n, 'deviation');   // some push too hard against it
    if (!wall) n.layer = Math.min(20, n.layer + n.growth * (0.5 + rand(s)));
    if (n.layer >= 15 && n.layer < 16 && rand(s) < 0.15) n.layer = 16;   // Foundation, at last (its years come with it: core.livesTo)
  }
}
/** Called once per in-game year from time.pass (inside a tick: no learning allowed here). */
export function worldYear(s: GameState) {
  const y = yearsSinceBirth(s);
  npcsClimb(s);
  npcLifeYear(s);   // the people you know live their own year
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
  maybe('greatHeng', 10);
  // the Drowned Palace (data/scenes/palace.ts): up out of the sea for one year, once in an age
  if (!happened(s, 'drownedPalace')) { maybe('drownedPalace', 14); if (happened(s, 'drownedPalace')) s.flags.palaceUntil = s.t + 12; }
  // the review (data/scenes/review.ts): three years after the envoys, Qianyu is weighed
  if (happened(s, 'greatHeng') && !s.flags.qianyuFate) {
    s.flags.reviewT ??= s.t + 36;
    if (s.t >= s.flags.reviewT && !s.flags.assemblyPending) {
      if ((s.flags.reviewChampion || s.flags.reviewHope) && s.char.realm === 'core' && !s.dead) s.flags.assemblyPending = true;
      else if (s.flags.reviewMisled && !s.flags.reviewGuided) s.flags.qianyuFate = 'spared';
      else if (s.flags.reviewBribed && !s.flags.reviewDelayed && rand(s) < 0.5) { s.flags.reviewDelayed = true; s.flags.reviewT += 1200; }
      else s.flags.qianyuFate = 'absorbed';
      if (s.flags.qianyuFate === 'absorbed') s.world.events.push('qianyuAbsorbed');
    }
  }
  // the Eye (WORLD_BIBLE §7.4): somewhere, once in a long while, the sky opens and looks
  if (!s.world.eye) {
    const when = (s.flags.eyeAge ??= 28 + Math.floor(rand(s) * 30));
    if (y >= when) {
      const region = ['hills', 'hills', 'riverfork', 'blackmarsh', 'far', 'far'][Math.floor(rand(s) * 6)];
      s.world.eye = { t: s.t, region }; s.world.events.push('eye');
      const here = region === 'hills' ? ['village', 'county'].includes(s.location) : region === s.location;
      if (region !== 'far') s.flags.eyePending = here ? 'present' : 'away';
      if (here) for (const n of living(s, x => x.place === s.location && !x.family)) { if (chance(s, 0.25)) npcDies(s, n, 'Died in the blood rain'); else if ((n.layer || 0) >= 1) markNpc(n, 'grey', 2); }
    }
  }
  // the war reaches the reed country: raids, burning, conscription
  if (!s.world.villageBurned) {
    const p = happened(s, 'sunfall') ? 0.05 : happened(s, 'sectWar') ? 0.015 : 0.004;
    if (chance(s, p)) { s.world.villageBurned = true; s.flags.raidPending = s.location === 'village' ? 'present' : 'away'; s.flags.raidT = s.t; }
  }
  // the temple's people do not survive its fall
  if (happened(s, 'hollowBellFell')) for (const n of living(s, x => x.place === 'hollowbell' && !x.family)) if (chance(s, 0.7)) npcDies(s, n, 'Died when Hollow Bell Temple burned');
}
