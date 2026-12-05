// EQUIPMENT (update 026; the slots idea from Tales of Immortal, our own items). Four places on the body:
// a weapon, a robe, something at the neck, a ring. Each item changes attack, guard (less damage taken),
// speed (getting away) or health. Owned-but-not-worn gear sits in the bag (char.kit) and takes room there.
import { wieldEff, type Quality, type Mark, type WeaponType, type TreasureForm } from './grades';
import type { GameState } from '../engine/state';
import { knowsTerm } from '../engine/knowledge';
import { playerLevel } from '../engine/standing';
/** Your rank on the shared scale (0 mortal … 4 Nascent Soul). */
export const rankOfPlayer = (s: GameState) => { const l = playerLevel(s); return l < 1 ? 0 : l < 16 ? 1 : l < 26 ? 2 : l < 36 ? 3 : 4; };
import { anchorBoost, anchored } from '../engine/palaces';

/** Gear text says 'qi' only to someone who knows the word. */
export const plain = (s: GameState, text: string) => (knowsTerm(s, 'qi') ? text : text.replace(/\bqi\b/g, 'the cold inside'));

export type Slot = 'weapon' | 'body' | 'neck' | 'ring';
export const SLOTS: Slot[] = ['weapon', 'body', 'neck', 'ring'];
export const SLOT_NAME: Record<Slot, string> = { weapon: 'Weapon', body: 'Robe', neck: 'Neck', ring: 'Ring' };
export interface GearDef {
  id: string; name: string; slot: Slot; img: string; desc: string;
  power?: number; guard?: number; speed?: number; health?: number;   // power/guard/speed are fractions (0.1 = +10%)
  rank?: number; quality?: Quality; marks?: Mark[];
  wtype?: WeaponType | TreasureForm;                                   // what kind of weapon or treasure, for the arts that want one                  // data/grades.ts: its grade on the shared scale (default 0, common)
  needsQi?: boolean;                                                   // useless to a mortal: it answers only to qi
  minLevel?: number;                                                   // too deep for a shallow base (playerLevel scale: 1–15 the first realm, 16+ beyond)
  look?: string;                                                       // a full-figure picture of it worn (shown when you look at it closely)
  grace?: number;                                                      // how fine it looks on you: others see it (engine/standing.ts)
  price?: number; currency?: 'copper' | 'stones';                     // when sold in a shop
}
const G = (d: GearDef) => d;
export const GEAR: Record<string, GearDef> = Object.fromEntries([
  G({ id: 'ironbar', wtype: 'staff', rank: 0, quality: 'common', name: 'an iron bar', slot: 'weapon', img: 'item-ironbar', power: 0.08, price: 30, currency: 'copper', desc: 'A length of iron with a rag wound round one end. It does not care who swings it.' }),
  G({ id: 'spiritSword', wtype: 'sword', rank: 1, quality: 'common', name: 'a spirit-steel sword', slot: 'weapon', img: 'item-spiritsword', power: 0.2, needsQi: true, price: 90, currency: 'stones', desc: 'Grey steel that hums when qi runs into the grip. In a mortal hand it is just a sword.' }),
  G({ id: 'sunSpear', wtype: 'spear', rank: 1, quality: 'fine', name: 'a Burning Sun spear', slot: 'weapon', img: 'item-sunspear', power: 0.18, desc: 'A red-shafted spear, the sun burned into the blade. Sunfall gives them to people it expects to die.' }),
  G({ id: 'boneBlade', wtype: 'saber', rank: 1, quality: 'fine', name: 'a bone blade', slot: 'weapon', img: 'item-boneblade', power: 0.18, desc: 'A blade grown, not forged, from someone\'s thigh bone. It is very sharp, and a little warm.' }),
  G({ id: 'hengBlade', wtype: 'sword', rank: 2, quality: 'common', name: 'a Heng outer-disciple sword', slot: 'weapon', img: 'item-hengblade', power: 0.26, needsQi: true, price: 150, currency: 'stones', desc: 'Plain, perfect, white. In Heng it marks you as nobody much. Anywhere else, as someone to avoid.' }),
  G({ id: 'flyingSword', wtype: 'flyingsword', rank: 3, quality: 'fine', marks: ['lifebound'], name: 'your flying sword', slot: 'weapon', img: 'item-flyingsword', power: 0.35, speed: 0.1, needsQi: true, desc: 'Forged in Chiyuan, bound with your blood three times. It turns in the air to point away from your heart.' }),
  G({ id: 'quilted', rank: 0, quality: 'common', look: 'outfit-quilted', name: 'a quilted jacket', slot: 'body', img: 'item-quilted', guard: 0.05, price: 40, currency: 'copper', desc: 'Three layers of cotton and one of hope. It turns a dog\'s teeth, sometimes.' }),
  G({ id: 'leather', rank: 0, quality: 'fine', name: 'a boiled-leather coat', slot: 'body', img: 'item-leather', guard: 0.1, grace: -2, speed: -0.03, price: 120, currency: 'copper', desc: 'Caravan guards wear these. It is hot, stiff, and it has kept men alive.' }),
  G({ id: 'sectRobe', rank: 1, quality: 'common', look: 'outfit-sectrobe', name: 'a sect robe', slot: 'body', img: 'item-sectrobe', guard: 0.08, grace: 2, desc: 'Grey cloth with threads of qi in the weave. Everyone who sees it knows whose you are.' }),
  G({ id: 'spiritRobe', rank: 1, quality: 'fine', look: 'outfit-spiritrobe', name: 'a spirit-silk robe', slot: 'body', img: 'item-spiritrobe', guard: 0.15, grace: 6, needsQi: true, price: 60, currency: 'stones', desc: 'Silk spun from something that was not a worm. It goes hard as horn where it is struck.' }),
  G({ id: 'whaleHide', rank: 2, quality: 'fine', name: 'a cloud-whale hide coat', slot: 'body', img: 'item-whalehide', guard: 0.22, grace: 6, price: 160, currency: 'stones', desc: 'From a whale that died of old age, a mile up. It is light as a cloud, and nothing gets through it.' }),
  G({ id: 'jadePendant', wtype: 'bead', rank: 1, quality: 'common', name: 'a jade pendant', slot: 'neck', img: 'item-jadependant', health: 20, price: 80, currency: 'copper', desc: 'Green jade on a red cord. Grandmothers say it keeps illness off. It does, a little.' }),
  G({ id: 'tigerTooth', rank: 0, quality: 'fine', name: 'a tiger-tooth charm', slot: 'neck', img: 'item-tigertooth', power: 0.05, price: 50, currency: 'copper', desc: 'A hunter\'s charm. Wear the tooth of what tried to kill you.' }),
  G({ id: 'drownedPearl', wtype: 'bead', rank: 3, quality: 'fine', marks: ['relic'], name: 'a Drowned pearl on a cord', slot: 'neck', img: 'item-drownedpearl', health: 60, desc: 'Cold against your throat, and faintly green at night. The Drowned stand aside for it.' }),
  G({ id: 'blackPearl', wtype: 'bead', rank: 2, quality: 'common', name: 'the Sea Lord\'s black pearl', slot: 'neck', img: 'item-blackpearl', guard: 0.05, desc: 'A black pearl on a cord, so everyone on the isles knows whose you are. Some of them step aside. Some of them do the opposite.' }),
  G({ id: 'cloudRobe', rank: 2, quality: 'common', look: 'outfit-cloudrobe', name: 'a drifting-cloud robe', slot: 'body', img: 'item-cloudrobe', guard: 0.2, speed: 0.03, grace: 9, needsQi: true, minLevel: 10, price: 220, currency: 'stones', desc: 'Blue-grey, wide-sleeved, clouds worked along the hem in thread that is a little colder than thread. Dust will not settle on it. In Heng it says: not a beginner.' }),
  G({ id: 'starRobe', rank: 3, quality: 'common', look: 'outfit-starrobe', name: 'a star-chart robe', slot: 'body', img: 'item-starrobe', guard: 0.24, speed: 0.1, grace: 12, needsQi: true, minLevel: 16, price: 600, currency: 'stones', desc: 'Luoyan indigo, stitched with the sky in silver: every star a node of an array. When you are struck, the stars turn a little, and the blow lands somewhere you are not.' }),
  G({ id: 'emberMantle', rank: 3, quality: 'common', look: 'outfit-embermantle', name: 'an ember-feather mantle', slot: 'body', img: 'item-embermantle', guard: 0.24, power: 0.08, grace: 12, needsQi: true, minLevel: 16, price: 650, currency: 'stones', desc: 'A black robe of Chiyuan under a mantle of fire-bird feathers whose edges never stop smouldering. Your strikes come out of it hot.' }),
  G({ id: 'frostSilk', rank: 3, quality: 'fine', look: 'outfit-frostsilk', name: 'a frost-gauze robe', slot: 'body', img: 'item-frostsilk', guard: 0.3, speed: 0.05, health: 30, grace: 16, needsQi: true, minLevel: 21, price: 1500, currency: 'stones', desc: 'Hanyue weaves it from the frost on the moon-pool, nine layers, each thinner than breath. It is never warm. Nothing gets through all nine.' }),
  G({ id: 'courtRobe', rank: 4, quality: 'fine', look: 'outfit-courtrobe', name: 'a Xuanqiong court robe', slot: 'body', img: 'item-courtrobe', guard: 0.36, health: 60, grace: 22, needsQi: true, minLevel: 26, price: 4000, currency: 'stones', desc: 'Black and violet brocade, suns and clouds in gold thread, a belt of white jade, and a crown. In Xuanqiong it is a rank. Anywhere lower, people kneel before they know why.' }),
  G({ id: 'warSpear', wtype: 'spear', rank: 2, quality: 'common', marks: ['ancient'], name: 'a spearhead from the old war', slot: 'weapon', img: 'item-warspear', power: 0.24, needsQi: true, minLevel: 6, desc: 'Bronze gone green, and still sharp enough to shave with. Somebody fought the sky with this. You can feel them in it, still angry.' }),
  G({ id: 'generalBlade', wtype: 'saber', rank: 3, quality: 'fine', marks: ['ancient'], name: 'a dead commander\'s blade', slot: 'weapon', img: 'item-generalblade', power: 0.34, speed: 0.04, needsQi: true, minLevel: 16, desc: 'Black iron with a gold line down the spine, taken from a commander who sat upright in the White Sea for three thousand years. It cuts as if it remembers what it was for.' }),
  G({ id: 'boneCoat', rank: 2, quality: 'common', marks: ['ancient'], name: 'a coat of lacquered bone', slot: 'body', img: 'item-bonecoat', guard: 0.18, grace: -6, needsQi: true, minLevel: 6, desc: 'Plates of someone\'s bone, lacquered black, laced with hair. It turns blades. People step back from you when you wear it, and not out of respect.' }),
  G({ id: 'ironRing', rank: 0, quality: 'common', name: 'an iron ring', slot: 'ring', img: 'item-ironring', power: 0.04, price: 25, currency: 'copper', desc: 'A plain iron ring. It makes a fist a little worse to be hit by.' }),
  G({ id: 'jadeRing', wtype: 'ring', rank: 1, quality: 'fine', name: 'a warm jade ring', slot: 'ring', img: 'item-jadering', health: 40, needsQi: true, price: 40, currency: 'stones', desc: 'A ring that drinks a thread of your qi and gives it back as warmth in the blood.' }),
].map(g => [g.id, g]));

/** Shops: what a smith or stall sells, by place. */
export const SHOP: Record<string, string[]> = {
  county: ['ironbar', 'quilted', 'jadePendant', 'ironRing'],
  riverfork: ['ironbar', 'quilted', 'leather', 'jadePendant', 'tigerTooth', 'ironRing'],
  capital: ['ironbar', 'quilted', 'leather', 'jadePendant', 'ironRing'],
  blackmarsh: ['spiritSword', 'spiritRobe', 'jadeRing', 'tigerTooth'],
  heng: ['spiritSword', 'hengBlade', 'spiritRobe', 'cloudRobe', 'jadeRing'],
  jiulu: ['spiritSword', 'hengBlade', 'spiritRobe', 'cloudRobe', 'jadeRing', 'leather'],
  luoyan: ['starRobe', 'cloudRobe', 'jadeRing'],
  chiyuan: ['emberMantle', 'cloudRobe', 'spiritSword'],
  hanyue: ['frostSilk', 'starRobe', 'jadeRing'],
  xuanqiong: ['courtRobe', 'frostSilk'],
  yunze: ['whaleHide', 'spiritRobe'],
  wuya: ['leather', 'spiritRobe', 'jadeRing'],
};
const worn = (s: GameState) => (s.char.gear ||= {});
/** Usable right now? Things that answer only to qi do nothing for a mortal. */
export const works = (s: GameState, g: GearDef) => (!g.needsQi || s.char.realm !== 'mortal') && (!g.minLevel || playerLevel(s) >= g.minLevel);
/** Why it does nothing for you yet, in a few words ('' if it works). */
export const whyNot = (s: GameState, g: GearDef) => (g.needsQi && s.char.realm === 'mortal' ? 'needs qi' : g.minLevel && playerLevel(s) < g.minLevel ? 'beyond you yet' : '');
/** How fine you look in what you wear (robes count most). */
export const gearGrace = (s: GameState) => SLOTS.reduce((t, sl) => { const id = s.char.gear?.[sl]; return t + (id ? GEAR[id]?.grace || 0 : 0); }, 0);
/** The sum of what you are wearing. Anything above your rank only partly wakes (data/grades.ts). */
export function gearStats(s: GameState) {
  const out = { power: 0, guard: 0, speed: 0, health: 0 };
  for (const slot of SLOTS) { const id = s.char.gear?.[slot]; const g = id ? GEAR[id] : undefined; if (!g || !works(s, g)) continue; const k = anchorBoost(s, `gear:${g.id}`) * wieldEff(rankOfPlayer(s), g.rank ?? 0); out.power += (g.power || 0) * k; out.guard += (g.guard || 0) * k; out.speed += (g.speed || 0) * k; out.health += g.health || 0; }
  out.guard = Math.min(0.5, out.guard);
  return out;
}
/** Into the bag (worn later). */
export function giveGear(s: GameState, id: string) { if (GEAR[id]) (s.char.kit ||= []).push(id); }
/** Put it on: anything already in that slot goes back in the bag. Health bonuses come and go with the item. */
export function equip(s: GameState, id: string): boolean {
  const kit = s.char.kit || [], i = kit.indexOf(id), g = GEAR[id];
  if (i < 0 || !g) return false;
  kit.splice(i, 1);
  const old = worn(s)[g.slot]; if (old) unequip(s, g.slot);
  worn(s)[g.slot] = id;
  if (g.health) { s.char.maxHealth += g.health; s.char.health += g.health; }
  return true;
}
export function unequip(s: GameState, slot: Slot): boolean {
  const id = worn(s)[slot]; if (!id) return false;
  if (anchored(s, `gear:${id}`)) return false;   // bound into a palace: it does not come off
  const g = GEAR[id]; delete worn(s)[slot]; (s.char.kit ||= []).push(id);
  if (g?.health) { s.char.maxHealth = Math.max(1, s.char.maxHealth - g.health); s.char.health = Math.min(s.char.health, s.char.maxHealth); }
  return true;
}
/** What a defeated cultivator might have been carrying, by how deep they were. */
export const lootTable = (layer: number) => layer >= 22 ? ['hengBlade', 'starRobe', 'emberMantle', 'frostSilk', 'jadeRing'] : layer >= 16 ? ['hengBlade', 'spiritRobe', 'cloudRobe', 'jadeRing'] : layer >= 6 ? ['spiritSword', 'spiritRobe', 'jadeRing', 'leather'] : ['ironbar', 'quilted', 'leather', 'ironRing'];
