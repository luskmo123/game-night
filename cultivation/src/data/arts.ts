// Arts (techniques, CLAUDE.md §6.4): things you learn to do with your qi. All need qi; none work for a mortal.
// Each has one effect in fights (engine/combat.ts) and some have one outside them.
export type ArtKind = 'strike' | 'guard' | 'flee' | 'sense' | 'hide';
export interface ArtDef {
  id: string; name: string; kind: ArtKind;
  desc: string;                     // what it is, in the character's words
  months: number;                   // months of practice to master, at comprehension 50
  hard: number;                     // comprehension check difficulty per month of practice
  power: number;                    // strength of the effect (meaning depends on kind)
  from: string;                     // where it is found (for the docs)
}
export const ARTS: Record<string, ArtDef> = {
  pinePalm: { id: 'pinePalm', name: 'Falling Pine Palm', kind: 'strike', months: 6, hard: 45, power: 0.25, from: 'Cold Pine merit hall',
    desc: 'A palm strike that drops like snow off a branch: slow to start, then all at once.' },
  cinderFist: { id: 'cinderFist', name: 'Cinder Fist', kind: 'strike', months: 5, hard: 45, power: 0.3, from: 'Crimson Furnace, on credit',
    desc: 'You heat the qi in your fist like a furnace coal. It burns you a little too.' },
  bellTremor: { id: 'bellTremor', name: 'Bell Tremor', kind: 'sense', months: 8, hard: 55, power: 1, from: 'Hollow Bell, taught by Sister Wu',
    desc: 'You ring your own spirit like a bell, into someone else\'s head. It does not care how strong their body is.' },
  silkStep: { id: 'silkStep', name: 'Silk-Thread Step', kind: 'flee', months: 6, hard: 50, power: 0.25, from: 'Black Silk, from Lin Que',
    desc: 'A way of moving that leaves nothing to grab, like a thread pulled out of cloth.' },
  ironHide: { id: 'ironHide', name: 'Iron Hide', kind: 'guard', months: 7, hard: 45, power: 0.3, from: 'Black Marsh Market',
    desc: 'You thicken the qi under your skin until a knife has to work to get in.' },
  hiddenBreath: { id: 'hiddenBreath', name: 'Hidden Breath Art', kind: 'hide', months: 10, hard: 60, power: 1, from: 'Black Marsh Market',
    desc: 'You fold your qi small and keep it there. To anyone who looks, you are a mortal. It takes constant attention, like holding your breath for years.' },
  peakSword: { id: 'peakSword', name: 'Seven Pines Sword', kind: 'strike', months: 8, hard: 50, power: 0.35, from: 'Cold Pine, the Sword Peak',
    desc: 'Seven cuts, each one falling from the last like snow sliding off a branch.' },
  sunFist: { id: 'sunFist', name: 'Burning Sun Fist', kind: 'strike', months: 5, hard: 40, power: 0.3, from: 'Burning Sun Hall, Sergeant Pang',
    desc: 'The heat goes out through the knuckles all at once. It is not clever. It does not need to be.' },
  boneHide: { id: 'boneHide', name: 'Bone Under Skin', kind: 'guard', months: 8, hard: 50, power: 0.35, from: 'Corpse Court, the bone workshop',
    desc: 'You grow a little bone under the skin, where it is useful. It aches when it rains.' },
  skinMask: { id: 'skinMask', name: 'Borrowed Face', kind: 'hide', months: 9, hard: 55, power: 1, from: 'Corpse Court, the skin workshop',
    desc: 'You wear a face over your own breath. To anyone who looks, there is nobody inside.' },
  hengSword: { id: 'hengSword', name: 'Heng Pool Sword', kind: 'strike', months: 10, hard: 60, power: 0.45, from: 'Heng Sword Court, the sword pools',
    desc: 'A sword that moves the way water settles: it was always going to end up where it ends up.' },
  abyssPalm: { id: 'abyssPalm', name: 'Abyss-Rising Palm', kind: 'strike', months: 12, hard: 65, power: 0.55, from: 'the prisoner of the Drowned Palace',
    desc: 'A palm that strikes the way the bottom of the sea would rise, if it rose. It was taught to you by someone a queen chained for ten thousand years.' },
  severingSword: { id: 'severingSword', name: 'Severing Stroke', kind: 'strike', months: 14, hard: 70, power: 0.6, from: 'the cut of the Severed Peak',
    desc: 'There is only one stroke, and it was always going to land. You understood it once, standing in a cut through a mountain.' },
  sunkenSword: { id: 'sunkenSword', name: 'Sunken Sword Intent', kind: 'strike', months: 12, hard: 65, power: 0.5, from: 'the Sunken Ancestor Ruins',
    desc: 'Not a sword. The memory of one, from a dead man who used it for three hundred years. When you strike, his strike comes out with yours.' },
};
