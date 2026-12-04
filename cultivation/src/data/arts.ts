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
  sunkenSword: { id: 'sunkenSword', name: 'Sunken Sword Intent', kind: 'strike', months: 12, hard: 65, power: 0.5, from: 'the Sunken Ancestor Ruins',
    desc: 'Not a sword. The memory of one, from a dead man who used it for three hundred years. When you strike, his strike comes out with yours.' },
};
