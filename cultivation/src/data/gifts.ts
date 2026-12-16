// GIFTS (update 058; docs/REGRESSION.md §6). What a soul holds on to between lives, bought with Soul Remnant. Ranks,
// a cost per rank, a Soul Level before some open. Mostly memory and choice; a little power, always capped. Objects can
// never cross (they do not exist yet in the past). Step 2d added the echoes (engine/echoes.ts): the face that killed
// you, faces from before, old hands, a map of dreams, echoes of the Dao.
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
  { id: 'face', name: 'The Face That Killed You', kind: 'memory', costs: [25],
    says: r => r ? 'You remember how the last life ended. Meet the same death again and something in you says: run.' : 'You do not remember how the last life ended.', story: 'The last thing a soul sees is the hardest thing to forget.' },
  { id: 'faces', name: 'Faces From Before', kind: 'memory', costs: [30, 60],
    says: r => r ? `You know ${r === 1 ? 'two' : 'five'} of the people you knew best, and how they felt about you. They do not know you.` : 'Every face is a stranger\'s.', story: 'A face you loved, or feared, across a market. They look straight through you.' },
  { id: 'hands', name: 'Old Hands', kind: 'memory', costs: [50], level: [3],
    says: r => r ? 'An art you mastered in any life is learned twice as fast, once you find it again.' : 'Every art is learned from nothing.', story: 'The hands get there before the mind does.' },
  { id: 'dreams', name: 'Map of Dreams', kind: 'memory', costs: [40],
    says: r => r ? 'Places you were sure of in any life come back as dreams: faint marks on the map.' : 'The map is empty past what you are told.', story: 'Some nights you walk roads you have never walked.' },
  { id: 'dao', name: 'Echoes of the Dao', kind: 'memory', costs: [60, 140], level: [3, 5],
    says: r => r === 0 ? 'Each wall is met as if for the first time.' : r === 1 ? 'A wall you broke in any life shows you its first seam as soon as you reach it.' : 'A wall you broke shows you its first seam; a law of heaven you found before comes easier.', story: 'What the soul understood once, it understands a little faster.' },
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
