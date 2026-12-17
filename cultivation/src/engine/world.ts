// The world's own default timeline (WORLD_BIBLE §7.3), run once a year as a cheap simulation.
// Not a script: dates drift, and things can fail to happen. Nothing here teaches the player anything;
// the world only changes, and the player learns of it by acting (going, asking, listening).
import { realmYears } from './core';
import type { Npc } from './state';
import type { GameState } from './state';
import { rand, chance, pick } from './rng';
import { npcDies, living, markNpc } from './core';
import { npcLifeYear } from './npclife';
import { turnOf } from './turns';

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

/** Cultivators keep climbing while you live: each at their own pace, and many not at all. Within a realm they grow slower
 *  the higher it is; the gates between realms let few through; and now and then one of them finds something (update 043). */
function npcsClimb(s: GameState) {
  for (const n of Object.values(s.npcs)) {
    if (!n.alive) continue;
    if (n.layer === undefined) assignCultivation(s, n);
    if (!n.layer || !n.growth) continue;
    const L = n.layer, x: any = n, life = (t: string) => (x.life ||= []).push({ t: s.t, text: t });
    // an opportunity: rare, and likelier for those with the talent to use it
    if (rand(s) < 0.015 + n.growth * 0.02) {
      const up = L < 16 ? 1 + Math.floor(rand(s) * 3) : 1;
      n.layer = Math.min(L < 16 ? 15 : L < 26 ? 25 : 35, L + up);
      life(pick(s, ['found an old cultivator\'s cave, and came out of it stronger', 'was given a pill by someone who owed them, and broke through', 'came back from a secret realm, alone, and further along', 'understood something, all at once, after years of not understanding it']));
      continue;
    }
    if (L < 16) {
      const wall = [3, 6, 9, 12].includes(Math.floor(L)) && rand(s) < (n.growth >= 0.5 ? 0.3 : 0.6);   // walls stop them too; less so the gifted
      if (wall && rand(s) < 0.1) markNpc(n, 'deviation');   // some push too hard against it
      if (!wall) n.layer = Math.min(15, L + n.growth * (0.5 + rand(s)));
      if (n.layer >= 15 && rand(s) < 0.1 + n.growth * 0.15) { n.layer = 16; life('reached Foundation'); }   // its years come with it (core.livesTo)
    } else if (L < 26) {
      n.layer = Math.min(25, L + n.growth * 0.25 * rand(s));
      if (n.layer >= 25 && rand(s) < 0.02 + n.growth * 0.05) { n.layer = 26; life('formed a Golden Core'); }
    } else if (L < 36) {
      n.layer = Math.min(35, L + n.growth * 0.08 * rand(s));
      if (n.layer >= 35 && rand(s) < 0.005 + n.growth * 0.01) { n.layer = 36; life('was born again as a Nascent Soul'); }
    }
  }
}
const SECT_PLACES = new Set(['coldpine', 'crimson', 'hollowbell', 'blacksilk', 'sunhall', 'corpsecourt', 'hengcourt', 'yinsha']);
const hash = (id: string) => { let h = 2166136261; for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
/** People of the sects are cultivators: how far depends on their post and their years. Servants stay mortal.
 *  Deterministic from who they are (no dice), so old saves fix themselves the same way every time. */
export function assignCultivation(s: GameState, n: Npc) {
  const r = n.role.toLowerCase(), age = (s.t - n.bornT) / 12, h = hash(n.id);
  let L = 0;
  if (SECT_PLACES.has(n.place) && !/servant|cook|porter|child/.test(r)) {
    if (/master|ancestor|abbot|patriarch/.test(r)) L = age >= 150 ? 27 + Math.floor(h * 6) : 18 + Math.floor(h * 6);
    else if (/elder|alchemist|refiner|maker|steward|teacher|keeper|mistress|nun|buyer|sergeant/.test(r)) L = age >= 90 ? 16 + Math.floor(h * 7) : 8 + Math.floor(h * 6);
    else L = Math.max(1, Math.min(13, Math.floor((age - 10) / 3 + h * 4)));
  } else if (/hermit|rogue|grave robber|cultivator|disciple/.test(r)) L = Math.max(1, Math.min(14, Math.floor(age / 6 + h * 4)));
  n.layer = L;
  if (L) { n.growth = h < 0.35 ? 0 : 0.1 + h * 0.6; n.lifespan = Math.max(n.lifespan, realmYears(L)); }   // a third of them have stopped for good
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
  // the riders from the Gourd Hills (a turn of the world, engine/turns.ts): in some lives they burn the reed village the
  // year you turn fifteen, or eighteen; in most, not before the war does. Only when home is the village.
  const rt = turnOf(s, 'raid'), home = !!s.flags.raidAway || s.location === 'village' || living(s, x => x.family && x.place === 'village').length > 0;
  if (!s.world.villageBurned && rt !== 'quiet' && y >= +rt && !s.flags.raidAge && home) {
    s.flags.raidAge = +rt; s.world.villageBurned = true; s.flags.raidT = s.t;
    s.flags.raidPending = s.flags.raidWarned?.how === 'away' ? 'spared' : s.location === 'village' ? 'present' : 'away';
  }
  // you warned them, and the year came and went: the dream was wrong (said at your next action, flow.after)
  if (s.flags.raidWarned && y > s.flags.raidWarned.age && s.flags.raidAge !== s.flags.raidWarned.age) { s.flags.raidMissed = s.flags.raidWarned; delete s.flags.raidWarned; }
  // the war reaches the reed country: raids, burning, conscription
  if (!s.world.villageBurned) {
    const p = happened(s, 'sunfall') ? 0.05 : happened(s, 'sectWar') ? 0.015 : 0.004;
    if (chance(s, p)) { s.world.villageBurned = true; s.flags.raidPending = s.location === 'village' ? 'present' : 'away'; s.flags.raidT = s.t; }
  }
  // the temple's people do not survive its fall
  if (happened(s, 'hollowBellFell')) for (const n of living(s, x => x.place === 'hollowbell' && !x.family)) if (chance(s, 0.7)) npcDies(s, n, 'Died when Hollow Bell Temple burned');
}
