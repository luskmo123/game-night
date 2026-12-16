// GIFTS (update 058; docs/REGRESSION.md §6). What a soul holds on to between lives, bought with Soul Remnant. Ranks,
// a cost per rank, a Soul Level before some open. Mostly memory and choice; a little power, always capped. Objects can
// never cross (they do not exist yet in the past). Gifts whose effects arrive with the memories of step 2d (the face
// that killed you, faces from before, old hands, a map of dreams) are added then, so nothing here does nothing.
export type GiftKind = 'memory' | 'power';
export interface GiftDef {
  id: string; name: string; kind: GiftKind;
  costs: number[];             // Soul Remnant for each rank (its length is the number of ranks)
  level?: number[];            // the Soul Level each rank needs (missing: 0)
  says: (rank: number) => string;   // what it does at this rank, plainly
  story: string;               // what it is, in the world
}
export const GIFTS: GiftDef[] = [
  { id: 'deeper', name: 'Deeper Remembering', kind: 'memory', costs: [20, 40, 80, 150], level: [0, 0, 3, 3],
    says: r => `You may hold ${1 + r} memor${1 + r === 1 ? 'y' : 'ies'} when a life ends.`, story: 'The grip of the soul on what it knew, made stronger.' },
  { id: 'clear', name: 'Clear Remembering', kind: 'memory', costs: [60, 150], level: [2, 2],
    says: r => r ? `${r === 1 ? 'One held memory comes' : 'Two held memories come'} back as something you believe, not just a dream.` : 'Held memories come back as dreams (rumours).', story: 'Some things come back with their edges still sharp.' },
  { id: 'cradles', name: 'Three Cradles', kind: 'memory', costs: [40, 100], level: [2, 2],
    says: r => r ? `When you enter a new life, choose among ${r === 1 ? 'three' : 'five'} cradles.` : 'When you enter a new life, fate chooses the cradle.', story: 'The current slows, a little, before it lets you go.' },
  { id: 'bones', name: 'Old Bones', kind: 'power', costs: [30, 60, 120],
    says: r => `+${2 * r} to each of the hidden gifts you are born with (most is +6).`, story: 'The body remembers a little of every body the soul has worn.' },
  { id: 'hardy', name: 'Hardy Vessel', kind: 'power', costs: [40, 90],
    says: r => `+${5 * r} years of life, at birth (most is +10).`, story: 'A worn soul builds a sturdier vessel.' },
  { id: 'breath', name: 'Steady Breath', kind: 'power', costs: [50, 120],
    says: r => `+${5 * r}% to what breathing gathers (most is +10%).`, story: 'The breath has been taken ten thousand times before.' },
  { id: 'calm', name: 'Calm of Many Deaths', kind: 'power', costs: [80], level: [4],
    says: r => r ? 'The demons of the heart come at you a tenth weaker.' : 'The demons of the heart come at their full strength.', story: 'Having died enough, some fears lose their teeth.' },
];
export const GIFT = Object.fromEntries(GIFTS.map(g => [g.id, g])) as Record<string, GiftDef>;
/** Memories a soul may hold at a death: 1, and 1 more per rank of Deeper Remembering. */
export const memorySlots = (gifts: Record<string, number>) => 1 + (gifts.deeper || 0);
