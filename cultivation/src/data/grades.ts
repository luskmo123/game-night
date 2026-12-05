// GRADES (update 039; the plan is futureGame/ForCultivationTextbase/docs/GRADES.md). One shared scale, Rank, for
// everything a cultivator owns or knows, tied to the cultivation ladder and the cosmos: 0 mortal · 1 Qi Refining ·
// 2 Foundation · 3 Golden Core · 4 Nascent Soul · 5 Soul Forging … 12–14 the immortal path · D1–D6 the gods (a
// parallel ladder) · and one-of-a-kind relics at the Source. Each category keeps its own names for the ranks;
// the number underneath is shared, so two rules hold everywhere:
//  1. using something above your rank wakes only part of it (half per rank above);
//  2. its power comes from its rank (through the realm gaps fights already use).
// Pure data and small helpers, no imports from scenes, so anything can read it.

export type Quality = 'flawed' | 'common' | 'fine' | 'perfect';
export const QUALITY_K: Record<Quality, number> = { flawed: 0.75, common: 1, fine: 1.15, perfect: 1.35 };
/** Extras that are not ranks: from a lost age, grown into you, or one of a kind. */
export type Mark = 'ancient' | 'lifebound' | 'relic';

/** Who each rank belongs to, and where in the world. Ranks 5+ are for realms and places still to come. */
export const RANKS: { rank: number; realm: string; world: string }[] = [
  { rank: 0, realm: 'mortal', world: 'a village' },
  { rank: 1, realm: 'Qi Refining', world: 'a Tier-9 nation' },
  { rank: 2, realm: 'Foundation', world: 'a strong nation' },
  { rank: 3, realm: 'Golden Core', world: 'the ruling nation of a planet' },
  { rank: 4, realm: 'Nascent Soul', world: 'the top of a Grade-3 planet' },
  { rank: 5, realm: 'Soul Forging', world: 'a higher planet' },
  { rank: 6, realm: 'Soul Transformation', world: 'a star domain' },
  { rank: 7, realm: 'Ascendant', world: 'the top of a star domain' },
  { rank: 8, realm: 'Hollow Yin, Solid Yang', world: 'a star system' },
  { rank: 9, realm: 'Dao Glimpse to Dao Shattering', world: 'the Three Star Systems' },
  { rank: 10, realm: 'Spirit Void to Void Tribulation', world: 'the Sealed Heavens' },
  { rank: 11, realm: 'the one seat, Heaven-Treading', world: 'the edge of the seal' },
  { rank: 12, realm: 'an immortal of the Rings', world: 'the Rings of Heaven' },
  { rank: 13, realm: 'the lord of an epoch', world: 'a whole ring' },
  { rank: 14, realm: 'the one Paragon', world: 'above the rings' },
];
/** The gods' parallel ladder (D1–D6); a true god (D3) stands about level with rank 12. */
export const DIVINE = ['divine fire', 'divine platform', 'true god', 'god lord', 'god venerable', 'the highest god'];

/** A technique's category (update 040; the full catalogue is futureGame/.../docs/TECHNIQUES_AND_ARMS.md). */
export type School =
  // body martial
  | 'fist' | 'finger' | 'leg' | 'claw'
  // weapon arts
  | 'sword' | 'saber' | 'spear' | 'halberd' | 'staff' | 'axe' | 'hammer' | 'whip' | 'dagger' | 'paired' | 'bow' | 'hidden'
  // treasure arts
  | 'flyingsword' | 'treasure'
  // movement
  | 'movement' | 'escape' | 'flight'
  // body & life
  | 'body' | 'protective' | 'healing'
  // spirit & mind
  | 'spirit' | 'soul' | 'eye' | 'illusion' | 'sound'
  // concealment
  | 'concealment' | 'disguise'
  // spells
  | 'fire' | 'water' | 'wood' | 'metal' | 'earth' | 'thunder' | 'wind' | 'ice'
  // crafts that fight
  | 'formation' | 'talisman' | 'alchemy' | 'refining' | 'puppetry' | 'taming' | 'poison' | 'curse' | 'corpse'
  // secret & forbidden
  | 'secret' | 'forbidden' | 'devil'
  // higher
  | 'divine' | 'intent' | 'dao' | 'origin' | 'immortal' | 'authority';
export const SCHOOL_NAMES: Record<School, string> = {
  fist: 'fist & palm', finger: 'finger', leg: 'leg & kick', claw: 'claw & grapple',
  sword: 'sword', saber: 'saber', spear: 'spear', halberd: 'halberd & polearm', staff: 'staff', axe: 'axe', hammer: 'hammer & mace', whip: 'whip & chain', dagger: 'dagger', paired: 'paired weapons', bow: 'bow & crossbow', hidden: 'hidden weapons',
  flyingsword: 'flying-sword control', treasure: 'treasure control',
  movement: 'footwork', escape: 'escape art', flight: 'flight',
  body: 'body tempering', protective: 'protective', healing: 'healing',
  spirit: 'spiritual-sense attack', soul: 'soul art', eye: 'eye art', illusion: 'illusion', sound: 'sound & music',
  concealment: 'concealment', disguise: 'disguise',
  fire: 'fire spell', water: 'water spell', wood: 'wood spell', metal: 'metal spell', earth: 'earth spell', thunder: 'thunder spell', wind: 'wind spell', ice: 'ice spell',
  formation: 'formation', talisman: 'talisman', alchemy: 'alchemy', refining: 'refining', puppetry: 'puppetry', taming: 'beast taming', poison: 'poison & gu', curse: 'curse', corpse: 'corpse refining',
  secret: 'secret art', forbidden: 'forbidden art', devil: 'devil art',
  divine: 'divine art', intent: 'Intent & domain', dao: 'Dao art', origin: 'Origin art', immortal: 'immortal art', authority: 'divine authority',
};
/** Mortal arms and artifacts (the eighteen arms and their families). */
export type WeaponType =
  | 'spear' | 'lance' | 'halberd' | 'longsaber' | 'staff' | 'trident' | 'rake' | 'poleaxe'          // long
  | 'sword' | 'saber' | 'dagger' | 'axe' | 'hooksword' | 'rod' | 'hammer' | 'crutch'                // short
  | 'whip' | 'chain' | 'meteor' | 'ropedart'                                                         // soft
  | 'twinsabers' | 'twinhooks' | 'twinrods'                                                          // paired
  | 'bow' | 'crossbow' | 'sling'                                                                     // ranged
  | 'needles' | 'darts' | 'knives'                                                                   // hidden
  | 'gauntlets' | 'claws' | 'shield';                                                                // worn
/** Treasure forms (cultivators only): the shape decides its nature (TECHNIQUES_AND_ARMS.md §3). */
export type TreasureForm = 'flyingsword' | 'seal' | 'bell' | 'mirror' | 'cauldron' | 'pagoda' | 'banner' | 'flag' | 'bead' | 'ring' | 'umbrella' | 'gourd' | 'fan' | 'zither' | 'brush' | 'ruler' | 'net' | 'lamp' | 'chart' | 'shuttle' | 'needle' | 'puppet';
/** Which weapons each weapon art wants. */
const WANTS: Partial<Record<School, (WeaponType | TreasureForm)[]>> = {
  sword: ['sword', 'flyingsword'], saber: ['saber', 'longsaber', 'twinsabers'], spear: ['spear', 'lance'], halberd: ['halberd', 'poleaxe', 'longsaber', 'trident'], staff: ['staff', 'rod', 'crutch'],
  axe: ['axe', 'poleaxe'], hammer: ['hammer', 'rod', 'meteor'], whip: ['whip', 'chain', 'meteor', 'ropedart'], dagger: ['dagger', 'knives'], paired: ['twinsabers', 'twinhooks', 'twinrods', 'hooksword'],
  bow: ['bow', 'crossbow', 'sling'], hidden: ['needles', 'darts', 'knives', 'needle'], flyingsword: ['flyingsword'], claw: ['claws', 'gauntlets'], sound: ['zither', 'bell'],
};
/** A weapon art in the wrong hand: 60%. With its own weapon: 115%. Arts that want nothing do not care. */
export const schoolFit = (school: School | undefined, wtype: WeaponType | TreasureForm | undefined) => {
  const w = school ? WANTS[school] : undefined;
  return !w ? 1 : wtype && w.includes(wtype) ? 1.15 : 0.6;
};
export type Category = 'weapon' | 'robe' | 'pill' | 'herb' | 'art' | 'method' | 'formation' | 'talisman' | 'storage' | 'beast' | 'stone';
/** Each category's name for each rank (index = rank). Past the end, the last name holds until new rows are added. */
export const NAMES: Record<Category, string[]> = {
  weapon: ['tool', 'artifact', 'refined artifact', 'magic treasure', 'spirit treasure', 'heaven-reaching treasure', 'heaven-reaching treasure', 'heaven-reaching treasure', 'Dao treasure', 'Dao treasure', 'profound-heaven treasure', 'profound-heaven treasure', 'immortal artifact', 'immortal artifact', 'immortal artifact'],
  robe: ['cloth', 'spirit-silk', 'refined robe', 'treasure robe', 'spirit robe', 'domain robe', 'domain robe', 'domain robe', 'Dao raiment', 'Dao raiment', 'void raiment', 'void raiment', 'immortal raiment', 'immortal raiment', 'immortal raiment'],
  pill: ['remedy', 'pill (grade 1–3)', 'pill (grade 4–5)', 'pill (grade 6–7)', 'pill (grade 8–9)', 'Dao-touched pill', 'Dao-touched pill', 'Dao-touched pill', 'Origin pill', 'Origin pill', 'void elixir', 'void elixir', 'immortal elixir', 'immortal elixir', 'immortal elixir'],
  herb: ['common herb', '10–100 years', '100–1,000 years', '1,000 years', '10,000 years', 'world-born', 'world-born', 'world-born', 'an Origin', 'an Origin', 'a dead world\'s fragment', 'a dead world\'s fragment', 'an immortal herb', 'an immortal herb', 'an immortal herb'],
  art: ['mortal', 'Yellow grade', 'Profound grade', 'Earth grade', 'Heaven grade', 'Intent art', 'Intent art', 'Intent art', 'Dao art', 'Dao art', 'Void art', 'Void art', 'immortal art', 'immortal art', 'immortal art'],
  method: ['none', 'Yellow method', 'Profound method', 'Earth method', 'Heaven method', 'Intent method', 'Intent method', 'Intent method', 'Dao method', 'Dao method', 'Void method', 'Void method', 'immortal method', 'immortal method', 'immortal method'],
  formation: ['a fence', 'a gathering array', 'a killing array', 'a mountain\'s guard', 'a city\'s array', 'a planet array', 'a planet array', 'a planet array', 'a law-writing array', 'a law-writing array', 'an array hidden from heaven', 'an array hidden from heaven', 'a ring-spanning array', 'a ring-spanning array', 'a ring-spanning array'],
  talisman: ['a charm', 'a talisman', 'an elder\'s seal', 'a master\'s seal', 'an ancestor\'s seal', 'a sovereign\'s seal', 'a sovereign\'s seal', 'a sovereign\'s seal', 'a Dao seal', 'a Dao seal', 'a void seal', 'a void seal', 'an immortal seal', 'an immortal seal', 'an immortal seal'],
  storage: ['a bundle', 'a storage pouch', 'a storage ring', 'a ring with a hall in it', 'a pocket world', 'a small world', 'a small world', 'a small world', 'a carried domain', 'a carried domain', 'a world inside you', 'a world inside you', 'an immortal\'s world', 'an immortal\'s world', 'an immortal\'s world'],
  beast: ['a wild animal', 'a spirit beast', 'a demon beast', 'a great beast', 'an ancient beast', 'a sovereign beast', 'a sovereign beast', 'a sovereign beast', 'a primordial beast', 'a primordial beast', 'a primordial beast', 'a primordial beast', 'an immortal beast', 'an immortal beast', 'an immortal beast'],
  stone: ['copper', 'low-grade stone', 'mid-grade stone', 'high-grade stone', 'top-grade stone', 'origin crystal', 'origin crystal', 'origin crystal', 'origin crystal', 'origin crystal', 'origin crystal', 'origin crystal', 'immortal jade', 'immortal jade', 'immortal jade'],
};
export const rankName = (cat: Category, rank: number) => { const l = NAMES[cat]; return l[Math.max(0, Math.min(l.length - 1, rank))]; };
/** How an item is named on its card: its grade, its quality, and what else it is. */
export function gradeLine(cat: Category, rank: number, quality: Quality = 'common', marks: Mark[] = []) {
  const q = quality === 'common' ? '' : `${quality} `;
  const m = marks.map(x => (x === 'lifebound' ? 'life-bound' : x)).join(', ');
  return `${q}${rankName(cat, rank)}${m ? ` · ${m}` : ''}`;
}
/** Rule 1: what part of something you can wake. Your own rank or below: all of it. Each rank above: half again. */
export const wieldEff = (userRank: number, itemRank: number) => (itemRank <= userRank ? 1 : Math.pow(0.5, itemRank - userRank));
/** A realm tier (engine/combat.tierOf: 0 mortal … 4 Nascent Soul) is a rank, for everything built so far. */
export const rankOfTier = (tier: number) => tier;
/** Herbs and materials: their age is their rank. */
export const herbRank = (years: number) => (years >= 10000 ? 4 : years >= 1000 ? 3 : years >= 100 ? 2 : years >= 10 ? 1 : 0);
/** A talisman is the rank of whoever made it (a level on the NPC scale). */
export const makerRank = (makerLevel: number) => (makerLevel < 1 ? 0 : makerLevel < 16 ? 1 : makerLevel < 26 ? 2 : makerLevel < 36 ? 3 : 4);
