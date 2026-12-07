// THE BODY PATH (update 043; realms and stages, 045; the whole ladder, 046). For those the testing stone ignored, and for
// anyone else: tempering the flesh until the body itself is a weapon. It needs no spiritual root. It does not grow by
// sitting: it grows by drills, beatings, baths, fights, poison, fire and pressure, and each wall needs hardship to break.
// It runs beside the qi path, never inside it, and anyone can walk both (engine/body.ts: how they help each other).
// Built now: the four realms beside Qi Refining → Nascent Soul, on the same level scale (1–45):
//   Tempering (1–15)        ~ Qi Refining   outside in: skin, flesh, sinew, bone; walls at 3, 6, 9, 12 like the qi walls
//   the Five Furnaces (16–25) ~ Foundation  the organs lit one by one, as the life fires are; three is a hard wall
//   Mercury Blood (26–35)   ~ Golden Core   heavy, fast blood; heaven's lightning at its door, as at the core's
//   Jade Marrow (36–45)     ~ Nascent Soul  five washings, as the soul has five tribulations
// The rest of the ladder (BODY_LADDER) is data until the qi path reaches those realms.
// Our names. The shape is the genre's: the outside-in tempering of countless body novels (skin, flesh, sinew, bone; then
// organs, blood, marrow), the gates and the unbreakable body after it, the ancient races' bloodlines ranked by marks
// (Xian Ni's Ancient Gods, by stars), bodies that become stars and worlds (Stellar Transformations), and one seat at the top.
import type { Quality } from './grades';

export interface BodyMethod { id: string; name: string; desc: string; rank: number; quality: Quality; grade: number; cap: number }
const M = (m: BodyMethod) => m;
export const BODY_METHODS: Record<string, BodyMethod> = Object.fromEntries([
  M({ id: 'ironShirt', name: "the river boxers' Iron Shirt", rank: 0, quality: 'common', grade: 0.8, cap: 6,
    desc: 'No book. A boxer\'s fists, a wet rope, a sack of river sand, and the same thirty movements until you can do them asleep. It goes as far as skin and flesh, and stops.' }),
  M({ id: 'hillLegs', name: 'the hunters\' hill-running', rank: 0, quality: 'common', grade: 0.95, cap: 9,
    desc: 'No book either. Running the ridges with a deer on your shoulders, sleeping in the snow, sitting so still for so long that the body forgets it is a body. It goes as far as the sinew.' }),
  M({ id: 'militiaDrill', name: 'the county militia\'s drill', rank: 1, quality: 'common', grade: 0.9, cap: 12,
    desc: 'Pole-arm drill, stone-lifting, a sergeant with a split bamboo cane. Made to turn farm boys into something that can stand in a line. It goes as far as the bone.' }),
  M({ id: 'hammerBook', name: 'Thirty-Six Hammers (a capital bookstall copy)', rank: 1, quality: 'common', grade: 1.0, cap: 15,
    desc: 'A thin, greasy book from a bookstall by the examination halls, every page a drawing of a man being struck somewhere new. It is complete, which is more than most such books are.' }),
  M({ id: 'marshHide', name: 'Iron-Hide Tempering (a marsh copy)', rank: 1, quality: 'flawed', grade: 0.85, cap: 15,
    desc: 'Grey paper, a recipe for a bath that stinks of iron, and drawings of a man being beaten with a bundle of rods. Copied badly. It works anyway, slowly.' }),
  M({ id: 'bellBody', name: 'Bronze Bell Body', rank: 1, quality: 'fine', grade: 1.15, cap: 15,
    desc: 'The monks stand under the great bell while it is struck, until the sound lives in their bones instead of their ears. The temple keeps it for those the stone ignored.' }),
  M({ id: 'sunBody', name: 'Sun-Forged Body', rank: 1, quality: 'common', grade: 1.1, cap: 15,
    desc: 'Soldiers\' tempering: drills in full armour at noon, iron bars across the shoulders, hot sand. Built to make bodies that keep walking after they should have stopped.' }),
  M({ id: 'boneForge', name: 'Bone-Forge Scripture', rank: 2, quality: 'common', grade: 1.4, cap: 25,
    desc: 'An old man\'s voice and his stick. Break the bone a little, let it heal harder, break it again. Then the organs, one at a time, until each one burns like a furnace.' }),
  M({ id: 'unbroken', name: 'the forge-smiths\' Mercury Blood', rank: 3, quality: 'common', grade: 1.7, cap: 35,
    desc: 'The Chiyuan forge-smiths temper their blood in the earth\'s own fire beside their swords, until it runs heavy and quick as quicksilver. What comes out does not bleed for long. What does not come out is used for slag.' }),
  M({ id: 'hundredGates', name: 'the Hundred Gates (as the Severed Peak teaches them)', rank: 5, quality: 'fine', grade: 2.4, cap: 55,
    desc: 'No book, no teacher: a sword-cut fifty thousand years old that strikes a hundred and eight places on a body standing in it, one at a time, over years. Each place it strikes opens, like a door, and the body\'s own force can go out through it.' }),
  M({ id: 'titanBlood', name: 'the marrow of a giant', rank: 4, quality: 'fine', grade: 2.0, cap: 45,
    desc: 'Not a book. Something still alive inside the marrow of a giant\'s bone, older than anyone has counted: the Titan Kin\'s, some say. Take it into you and your own marrow begins to remember what it was. Some bodies cannot hold it.' }),
].map(m => [m.id, m]));

/** The four realms of the body built now, and the qi realm each one stands beside. */
export const BODY_REALMS: { from: number; to: number; name: string; matches: string }[] = [
  { from: 1, to: 15, name: 'Tempering', matches: 'Qi Refining' },
  { from: 16, to: 25, name: 'the Five Furnaces', matches: 'Foundation' },
  { from: 26, to: 35, name: 'Mercury Blood', matches: 'Golden Core' },
  { from: 36, to: 45, name: 'Jade Marrow', matches: 'Nascent Soul' },
  { from: 46, to: 55, name: 'the Hundred Gates', matches: 'Soul Forging' },
];
/** The stages inside each realm. */
export const BODY_BANDS: { from: number; to: number; name: string }[] = [
  { from: 1, to: 3, name: 'Bronze Skin' }, { from: 4, to: 6, name: 'Iron Flesh' }, { from: 7, to: 9, name: 'Steel Sinew' },
  { from: 10, to: 12, name: 'Iron Bone' }, { from: 13, to: 15, name: 'Jade Bone' },
  { from: 16, to: 17, name: 'the Heart Furnace' }, { from: 18, to: 19, name: 'the Lung Furnace' }, { from: 20, to: 21, name: 'the Liver Furnace' },
  { from: 22, to: 23, name: 'the Spleen Furnace' }, { from: 24, to: 25, name: 'the Kidney Furnace' },
  { from: 26, to: 28, name: 'Mercury Blood, early' }, { from: 29, to: 31, name: 'Mercury Blood, middle' }, { from: 32, to: 34, name: 'Mercury Blood, late' }, { from: 35, to: 35, name: 'Mercury Blood, peak' },
  { from: 36, to: 37, name: 'Jade Marrow, first washing' }, { from: 38, to: 39, name: 'Jade Marrow, second washing' }, { from: 40, to: 41, name: 'Jade Marrow, third washing' },
  { from: 42, to: 43, name: 'Jade Marrow, fourth washing' }, { from: 44, to: 45, name: 'Jade Marrow, fifth washing' },
  { from: 46, to: 48, name: 'the Hundred Gates, twenty-seven open' }, { from: 49, to: 51, name: 'the Hundred Gates, fifty-four open' }, { from: 52, to: 54, name: 'the Hundred Gates, eighty-one open' }, { from: 55, to: 55, name: 'the Hundred Gates, all one hundred and eight' },
];
/** What each stage gives, in the game (shown in the status panel). */
export const BODY_GIFTS: { from: number; text: string }[] = [
  { from: 1, text: 'Blows land softer on hardened skin.' },
  { from: 4, text: 'Dense flesh: you hit harder.' },
  { from: 7, text: 'Sinews like cable: faster, and better at running.' },
  { from: 10, text: 'Bones that do not break: injuries heal faster.' },
  { from: 13, text: 'Bones like jade: you carry what should not be carried.' },
  { from: 16, text: 'Organs that burn: pill poison leaves you faster, a little more with every furnace.' },
  { from: 26, text: 'Heavy, quick blood: wounds close while you watch; you can burn blood in a fight.' },
  { from: 36, text: 'Marrow that makes blood faster than it can be spilled: once in a long while, a blow that should kill you does not.' },
  { from: 46, text: 'Gates open in the body: your force leaves it. You can strike from across a room, even something that steps through space.' },
];
/** The walls of the body. 15, 25 and 35 are doors into the next realm; 21 is the third furnace, as three life fires are
 *  as many as most foundations hold; 30 is the middle of Mercury Blood; 37–43 are the washings of the marrow. */
export const BODY_WALLS = [3, 6, 9, 12, 15, 21, 25, 30, 35, 37, 39, 41, 43, 45, 50];
export const BODY_DOORS = [15, 25, 35, 45];
/** The chance a break succeeds at each wall, by times forged (0–4). The first four match the qi walls (update 044). */
export const BODY_WALL_RATES: Record<number, number[]> = {
  3: [0.55, 0.72, 0.85, 0.92, 0.95], 6: [0.30, 0.50, 0.68, 0.80, 0.88], 9: [0.12, 0.32, 0.52, 0.68, 0.80], 12: [0.04, 0.22, 0.42, 0.60, 0.74],
  15: [0.03, 0.20, 0.38, 0.55, 0.70], 21: [0.04, 0.22, 0.40, 0.58, 0.72], 25: [0.03, 0.18, 0.35, 0.52, 0.66], 30: [0.04, 0.20, 0.38, 0.55, 0.70],
  35: [0.03, 0.15, 0.32, 0.48, 0.62], 37: [0.04, 0.18, 0.36, 0.52, 0.66], 39: [0.04, 0.18, 0.36, 0.52, 0.66], 41: [0.04, 0.18, 0.36, 0.52, 0.66], 43: [0.04, 0.18, 0.36, 0.52, 0.66],
  45: [0.03, 0.15, 0.30, 0.46, 0.60], 50: [0.03, 0.16, 0.33, 0.50, 0.64],
};
export const bandOf = (L: number) => BODY_BANDS.find(b => L >= b.from && L <= b.to);
export const bodyRealmOf = (L: number) => BODY_REALMS.find(r => L >= r.from && L <= r.to);
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
export const bodyName = (L: number) => { const b = bandOf(L); if (!b) return 'an ordinary body'; return b.from === b.to ? b.name : `${b.name}, ${ORD[L - b.from]} level`; };
/** Realm and stage, for the status panel: "Tempering · Iron Bone, second level". */
export const bodyTitle = (L: number) => { const r = bodyRealmOf(L); const n = bodyName(L); return r ? `${r.name[0].toUpperCase()}${r.name.slice(1)} · ${n}` : n; };
/** What the body gives you so far. */
export const bodyGifts = (L: number) => BODY_GIFTS.filter(g => L >= g.from).map(g => g.text);
/** Tempering needed for the next level. */
export const bodyNeed = (L: number) => (L < 16 ? 12 + L * 5 : L < 26 ? 80 + (L - 16) * 15 : L < 36 ? 260 + (L - 26) * 40 : L < 46 ? 900 : 1500);
/** Years a body of this level can hold. */
export const bodyYears = (L: number) => (L >= 46 ? 1600 : L >= 36 ? 800 : L >= 26 ? 400 : L >= 16 ? 200 : L >= 11 ? 95 : L >= 6 ? 85 : L >= 1 ? 75 : 0);
/** What a season's medicinal bath costs at this level: copper below, stones above. */
export const bathCost = (L: number): { coins?: number; stones?: number } => (L < 6 ? { coins: 4 } : L < 11 ? { coins: 15 } : L < 16 ? { stones: 2 } : L < 26 ? { stones: 8 } : L < 36 ? { stones: 30 } : L < 46 ? { stones: 100 } : { stones: 250 });
/** Places hard enough to forge a body that is standing at its wall. */
export const HARSH: Record<string, string> = {
  thunder: 'You stand on the ridge in the storm and let it find you. It finds you.',
  frost: 'You sit in the ice-water until your heart slows to almost nothing, and then you stay.',
  whitesea: 'You walk the bone sea at noon, barefoot, until the sun and the salt have nothing more to take.',
  kuquan: 'You carry stones across the dunes at midday, until you understand why the desert people do not.',
  yinsha: 'You let the sand-wind flay you, a day at a time.',
  tomb: 'The air in the Tomb-World is so heavy it presses on the bone. You let it.',
  isles: 'You swim out past the reef, to where the currents decide who comes back.',
  chiyuan: 'You stand beside the earth-fire vents until your skin stops blistering, and then a little longer.',
};

// ---------- the whole ladder (update 046; docs/CULTIVATION_LADDER.md). Realms 5 onward are data until the qi path reaches them. ----------
export interface BodyRung { name: string; step: string; stages: string; can: string; feeds: string; beside: string; fares: string; built: boolean }
const R = (r: BodyRung) => r;
export const BODY_LADDER: BodyRung[] = [
  R({ name: 'Tempering', step: 'One', stages: 'Bronze Skin, Iron Flesh, Steel Sinew, Iron Bone, Jade Bone', built: true,
    can: 'blows land softer, hits land harder, faster on the road and in flight, injuries heal faster', feeds: 'drills, beatings, medicinal baths, fights',
    beside: 'Qi Refining', fares: 'stronger up close at the same level; no reach' }),
  R({ name: 'the Five Furnaces', step: 'One', stages: 'Heart, Lung, Liver, Spleen, Kidney', built: true,
    can: 'burns off pill poison; eats what kills others; resists poison', feeds: 'beast hearts and organs, earth-fire, poison swallowed on purpose',
    beside: 'Foundation', fares: 'equal' }),
  R({ name: 'Mercury Blood', step: 'One', stages: 'early, middle, late, peak', built: true,
    can: 'wounds close fast; burn blood for a burst in a fight', feeds: 'great beasts\' blood, battles you bleed in; heaven\'s lightning at the door',
    beside: 'Golden Core', fares: 'a little weaker: a core has flying swords and treasures' }),
  R({ name: 'Jade Marrow', step: 'One', stages: 'five washings', built: true,
    can: 'regrows what is lost; long life; once in a long while survives a killing blow', feeds: 'years under crushing pressure (the deep sea, the Tomb-World), marrow-washing springs',
    beside: 'Nascent Soul', fares: 'weaker against the soul\'s arts and its stepping through space; equal otherwise' }),
  R({ name: 'the Hundred Gates', step: 'One', stages: 'a hundred and eight gates, opened in turn', built: true,
    can: 'the first force that leaves the body: blows at a distance; bounding across miles', feeds: 'points struck open in combat; star nights',
    beside: 'Soul Forging', fares: 'equal' }),
  R({ name: 'the Unbroken Body', step: 'One', stages: 'early, middle, late, peak', built: false,
    can: 'lesser weapons do not cut it; lightning does half', feeds: 'lightning and tribulations walked into on purpose',
    beside: 'Soul Transformation', fares: 'stronger: this is where the qi path also wins an immortal body' }),
  R({ name: 'Titan Blood', step: 'One', stages: 'marks one to nine', built: false,
    can: 'the Titan Kin\'s bloodline wakes; a giant\'s form; each mark a great step', feeds: 'giants\' bones, the bloodline\'s trials',
    beside: 'Ascendant', fares: 'high marks can fight Hollow Yin' }),
  R({ name: 'the Star-Forged Body', step: 'Two', stages: 'early, middle, late, peak', built: false,
    can: 'crosses between worlds without an array', feeds: 'star-fire, the void between worlds',
    beside: 'Hollow Yin and Solid Yang', fares: 'spans both' }),
  R({ name: 'Dao-Carved Bones', step: 'Two', stages: 'early, middle, late, peak', built: false,
    can: 'a law carved into the bones; blows that break domains. A stolen piece of authority carved there is the body\'s road to the dark path', feeds: 'laws endured in the flesh',
    beside: 'Dao Glimpse and Dao Cleansing', fares: 'spans both' }),
  R({ name: 'Shattered and Remade', step: 'Two', stages: 'early, middle, late, peak', built: false,
    can: 'breaks its own body and rebuilds it from nothing', feeds: 'its own destruction',
    beside: 'Dao Shattering', fares: 'equal' }),
  R({ name: 'the Inner World Body', step: 'Three', stages: 'early, middle, late, peak', built: false,
    can: 'needs no food, air or qi; carries things and people inside', feeds: 'worlds taken into the flesh',
    beside: 'Spirit Void and Profound Void', fares: 'spans both' }),
  R({ name: 'the Primordial Body', step: 'Three', stages: 'early, middle, late, peak', built: false,
    can: 'reshapes itself at will', feeds: 'what came before the seal',
    beside: 'Void Tribulation', fares: 'equal' }),
  R({ name: '(both paths together)', step: 'Four', stages: 'nine stones', built: false,
    can: 'the stones are walked with body and soul at once', feeds: 'everything',
    beside: 'Heaven-Treading', fares: 'the two roads become one' }),
  R({ name: 'Seal-Torn Flesh', step: 'Beyond the seal', stages: '', built: false,
    can: 'walks through the edge of the seal in the flesh; torn and regrown, again and again', feeds: 'the world striking back',
    beside: 'the threshold', fares: 'equal; the body suffers this crossing least' }),
  R({ name: 'Undecaying Flesh', step: 'Beyond the seal', stages: '', built: false,
    can: 'no longer ages; lifespans in tens of millions; wounds from lesser ranks do not stay', feeds: 'time itself, endured',
    beside: 'an immortal of the Rings', fares: 'equal, weaker in sense' }),
  R({ name: 'the World-Bearing Body', step: 'Beyond the seal', stages: '', built: false,
    can: 'carries the weight of a star system; survives void storms bare', feeds: 'the weight of worlds',
    beside: 'a greater immortal', fares: 'stronger up close, weaker at range' }),
  R({ name: 'the Titan Sovereign', step: 'Beyond the seal', stages: '', built: false,
    can: 'the whole bloodline of the Titan Kin, one of the Three Ancient Bloodlines; its blood can open an era', feeds: 'the bloodline\'s last trial',
    beside: 'the lord of an epoch', fares: 'equal' }),
  R({ name: 'the Body Paragon', step: 'Beyond the seal', stages: 'one seat', built: false,
    can: 'the peak of the flesh. Only one at a time: the one who holds it must die or fall', feeds: 'the one who sits there now',
    beside: 'the Immortal Paragon (its own seat)', fares: 'equal; the two seats have never met' }),
];
