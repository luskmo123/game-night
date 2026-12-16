// FATES (update 059/060; docs/REGRESSION.md §14). What the Wheels of Fate give. A soul casts Soul Remnant into the current
// between lives and draws fates. Each is kept forever in the soul's collection; a duplicate raises it a star (★ → ★★★);
// before a life the soul brings a few, as fate slots allow. Nothing physical crosses back: the current arranges the next
// life around the fate (you are born with the root; your family is the one it gives you; the page is in the wall).
// Three wheels (Momo): the Testing Stone (roots), the Brush of the Body (traits), the Red Thread (families and fates).
// Rarities named like the game's grades: Yellow, Profound, Earth, Heaven.
export type Rarity = 'yellow' | 'profound' | 'earth' | 'heaven';
export type WheelId = 'stone' | 'brush' | 'thread';
export type FateKind = 'root' | 'trait' | 'birth' | 'gift';
export interface FateDef {
  id: string; name: string; wheel: WheelId; kind: FateKind; rarity: Rarity;
  seal: string;                       // one character, for its card
  story: string;                      // what it is, in the world
  says: (stars: number) => string;    // what it does at 1–3 stars
  slots?: number;                     // fate slots it takes (default 1; Heaven 2)
  root?: 'five' | 'four' | 'three' | 'dual' | 'heavenly' | 'mutated';
  stat?: 'constitution' | 'comprehension' | 'daoHeart' | 'luck' | 'sense';
  stat2?: 'constitution' | 'comprehension' | 'daoHeart' | 'luck' | 'sense';
  bonus?: [number, number, number];   // by stars: stat points, or years, or skill points
  skill?: 'martial' | 'learning'; years?: [number, number, number];
  family?: string; coins?: [number, number, number];
  page?: boolean;                     // the torn page is in your home (data/scenes/events.ts: flags.tornPage)
  taint?: number;                     // the catch: grey in the qi from birth (WORLD_BIBLE §3.7)
}
const purity = (n: number) => `The root runs ${['', 'a little', 'clearly', 'much'][n]} purer than it would.`;
const plus = (b: [number, number, number], n: number) => b[n - 1];
export const FATES: FateDef[] = [
  // ---- the Testing Stone: the root you are born with (the stone will show it, if you go to the test) ----
  { id: 'root-five', name: 'Five Faint Colours', wheel: 'stone', kind: 'root', rarity: 'yellow', seal: '五', root: 'five', story: 'A root of all five elements, each as faint as breath on cold glass. Better than none.', says: n => `Born with a five-element root. ${purity(n)}` },
  { id: 'root-four', name: 'Four Dim Colours', wheel: 'stone', kind: 'root', rarity: 'yellow', seal: '四', root: 'four', story: 'Four colours that crawl through the stone and fight each other.', says: n => `Born with a four-element root. ${purity(n)}` },
  { id: 'root-three', name: 'Three Steady Colours', wheel: 'stone', kind: 'root', rarity: 'profound', seal: '三', root: 'three', story: 'Three colours that hold still. A sect will take you as more than a servant.', says: n => `Born with a three-element root. ${purity(n)}` },
  { id: 'root-dual', name: 'Two Strong Colours', wheel: 'stone', kind: 'root', rarity: 'earth', seal: '雙', root: 'dual', story: 'Two colours, bright. Elders will remember your name. So will their other disciples.', says: n => `Born with a dual root. ${purity(n)}` },
  { id: 'root-heavenly', name: 'One Blinding Colour', wheel: 'stone', kind: 'root', rarity: 'heaven', seal: '天', root: 'heavenly', story: 'A heavenly root. Sects fight over children like you, and geniuses who are not like you wait for a chance.', says: n => `Born with a heavenly root. ${purity(n)}` },
  { id: 'root-mutated', name: 'The Cracked Stone', wheel: 'stone', kind: 'root', rarity: 'heaven', seal: '異', root: 'mutated', story: 'Thunder: a root that should not exist. The stone cracks when it reads you.', says: n => `Born with a thunder root. ${purity(n)}` },
  // ---- the Brush of the Body: the body and the mind you are born with ----
  { id: 'iron-bones', name: 'Iron Bones', wheel: 'brush', kind: 'trait', rarity: 'yellow', seal: '骨', stat: 'constitution', bonus: [4, 7, 10], story: 'Bones that do not break the first time.', says: n => `+${plus([4, 7, 10], n)} constitution at birth.` },
  { id: 'night-eyes', name: 'Night Eyes', wheel: 'brush', kind: 'trait', rarity: 'yellow', seal: '夜', stat: 'sense', bonus: [4, 7, 10], story: 'You see what moves at the edge of the lamp.', says: n => `+${plus([4, 7, 10], n)} to your senses at birth.` },
  { id: 'fighter', name: "Fighter's Hands", wheel: 'brush', kind: 'trait', rarity: 'yellow', seal: '拳', skill: 'martial', bonus: [8, 14, 20], story: 'Your hands know where to go before you do.', says: n => `Born knowing a little of fighting (+${plus([8, 14, 20], n)}).` },
  { id: 'scholar', name: 'Ink in the Blood', wheel: 'brush', kind: 'trait', rarity: 'yellow', seal: '墨', skill: 'learning', bonus: [8, 14, 20], story: 'Letters come to you like old friends.', says: n => `Born knowing a little of letters (+${plus([8, 14, 20], n)}).` },
  { id: 'quick', name: 'Quick Learner', wheel: 'brush', kind: 'trait', rarity: 'profound', seal: '慧', stat: 'comprehension', bonus: [4, 7, 10], story: 'You understand the second time what others need ten.', says: n => `+${plus([4, 7, 10], n)} comprehension at birth.` },
  { id: 'cold-heart', name: 'Cold Heart', wheel: 'brush', kind: 'trait', rarity: 'profound', seal: '冷', stat: 'daoHeart', bonus: [4, 7, 10], story: 'Little shakes you. Little warms you either.', says: n => `+${plus([4, 7, 10], n)} to the dao heart at birth.` },
  { id: 'thread', name: "Fortune's Thread", wheel: 'brush', kind: 'trait', rarity: 'profound', seal: '運', stat: 'luck', bonus: [4, 7, 10], story: 'Things fall your way a little more often than they should.', says: n => `+${plus([4, 7, 10], n)} luck at birth.` },
  { id: 'long-breath', name: 'Long Breath', wheel: 'brush', kind: 'trait', rarity: 'earth', seal: '壽', years: [4, 6, 8], story: 'The body was made to last a little longer.', says: n => `+${plus([4, 6, 8], n)} years of life at birth.` },
  { id: 'heaven-frame', name: "Heaven's Frame", wheel: 'brush', kind: 'trait', rarity: 'heaven', seal: '體', stat: 'constitution', bonus: [10, 14, 18], years: [4, 6, 8], story: 'A body cut from better stone than the people around it. They notice.', says: n => `+${plus([10, 14, 18], n)} constitution and +${plus([4, 6, 8], n)} years of life at birth.` },
  // ---- the Red Thread: the family the current gives you, and what waits in the life (not when you return as yourself) ----
  { id: 'born-hunter', name: "The Hunter's Child", wheel: 'thread', kind: 'birth', rarity: 'yellow', seal: '獵', family: 'hunter', coins: [10, 20, 30], story: 'You learned to sit still for half a day before you learned to read.', says: n => `Born a hunter's child, with ${plus([10, 20, 30], n)} more copper.` },
  { id: 'born-scholar', name: "A Fallen Scholar's House", wheel: 'thread', kind: 'birth', rarity: 'yellow', seal: '書', family: 'scholar', coins: [10, 20, 30], story: 'Books and debts, in equal piles.', says: n => `Born into a fallen scholar's family, with ${plus([10, 20, 30], n)} more copper.` },
  { id: 'born-smith', name: "The Smith's Bellows", wheel: 'thread', kind: 'birth', rarity: 'yellow', seal: '鐵', family: 'smith', coins: [10, 20, 30], story: 'Old Gou feeds you, beats you, and teaches you to stand the heat.', says: n => `Born to work a smith's bellows, with ${plus([10, 20, 30], n)} more copper.` },
  { id: 'born-merchant', name: "A Merchant's House", wheel: 'thread', kind: 'birth', rarity: 'profound', seal: '商', family: 'merchant', coins: [40, 80, 120], story: 'Shoes, a full bowl, and a father who counts.', says: n => `Born into a merchant family, with ${plus([40, 80, 120], n)} more copper.` },
  { id: 'born-rich', name: 'A Rich House', wheel: 'thread', kind: 'birth', rarity: 'earth', seal: '富', family: 'merchant', coins: [150, 250, 350], skill: 'learning', bonus: [10, 15, 20], story: 'A house with a tutor and a strongbox. Everyone in the village knows which one.', says: n => `Born into a wealthy merchant house: ${plus([150, 250, 350], n)} more copper, and some letters (+${plus([10, 15, 20], n)}).` },
  { id: 'torn-page', name: 'The Torn Page', wheel: 'thread', kind: 'gift', rarity: 'earth', seal: '頁', page: true, stat: 'comprehension', bonus: [2, 4, 6], story: 'A page torn from something old, folded into a gap in the wall of your house. Drawings of someone sitting, and arrows for the breath.', says: n => `The torn page is in your home from the start${n > 1 ? `, and you read it better (+${plus([2, 4, 6], n)} comprehension)` : ''}.` },
  { id: 'spike-born', name: 'Born Under the Spike', wheel: 'thread', kind: 'gift', rarity: 'heaven', seal: '星', stat: 'luck', stat2: 'sense', bonus: [8, 12, 16], taint: 8, story: 'Born on the night the star in the north that never moves burned brighter. Something up there marked it.', says: n => `+${plus([8, 12, 16], n)} luck and senses at birth. The catch: a little grey is in your qi from the first breath.` },
];
export const FATE = Object.fromEntries(FATES.map(f => [f.id, f])) as Record<string, FateDef>;
export const slotsOf = (f: FateDef) => f.slots ?? (f.rarity === 'heaven' ? 2 : 1);
export const RARITY_WORD: Record<Rarity, string> = { yellow: 'Yellow grade', profound: 'Profound grade', earth: 'Earth grade', heaven: 'Heaven grade' };
export const RARITY_SEAL: Record<Rarity, string> = { yellow: '黃', profound: '玄', earth: '地', heaven: '天' };
export const RARITIES: Rarity[] = ['yellow', 'profound', 'earth', 'heaven'];
/** Rates (REGRESSION.md §14.3; Momo 2026-12-16): Yellow 60%, Profound 28%, Earth 10%, Heaven 2%. */
export const RATES: [Rarity, number][] = [['heaven', 0.02], ['earth', 0.10], ['profound', 0.28], ['yellow', 0.60]];
/** Heaven by the 50th draw; Earth or better at least every 10th; a ten-draw holds a Profound or better. */
export const PITY_HEAVEN = 50, PITY_EARTH = 10;
export interface WheelDef { id: WheelId; name: string; what: string; seal: string; one: number; ten: number; refund: Record<Rarity, number> }
const REFUND: Record<Rarity, number> = { yellow: 5, profound: 10, earth: 25, heaven: 60 };
export const WHEELS: WheelDef[] = [
  { id: 'stone', name: 'The Testing Stone', what: 'The root you are born with', seal: '石', one: 15, ten: 135, refund: { yellow: 2, profound: 5, earth: 12, heaven: 30 } },   // cheaper: the story can raise a root too
  { id: 'brush', name: 'The Brush of the Body', what: 'The body and mind you are born with', seal: '筆', one: 30, ten: 270, refund: REFUND },
  { id: 'thread', name: 'The Red Thread', what: 'The family, and what waits in the life', seal: '緣', one: 30, ten: 270, refund: REFUND },
];
export const WHEEL = Object.fromEntries(WHEELS.map(w => [w.id, w])) as Record<WheelId, WheelDef>;
/** Fate slots by Soul Level: 1, then 2 at level 2, 3 at level 4, 4 at level 7. */
export const fateSlots = (level: number) => (level >= 7 ? 4 : level >= 4 ? 3 : level >= 2 ? 2 : 1);
