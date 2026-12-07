// THE LAWS A FORGED SOUL CAN CALL DOWN (update 051; CULTIVATION_LADDER: Soul Forging's "secrets", after Beyond the
// Timescape's Spirit Trove). A forged soul is hard enough to hold a law of heaven inside it, and to let it out. Which
// laws it can find depend on the life it has lived: nobody learns Sorrow from a book. Each stage of Soul Forging needs one
// more. Our names; the idea that a comprehension grows out of what you lived is WORLD_BIBLE §4.
import type { GameState } from '../engine/state';
import { isConfirmed } from '../engine/knowledge';

export type LawKind = 'strike' | 'still' | 'drain' | 'ward';
export interface Law { id: string; name: string; from: (s: GameState) => boolean; hint: string; found: string; call: string; kind: LawKind; k: number }
const lost = (s: GameState) => Object.values(s.npcs).filter(n => !n.alive && n.met && (n.family || n.opinion >= 30)).length;
const killed = (s: GameState) => s.chronicle.filter(c => /^Killed /.test(c.text)).length;
const L = (l: Law) => l;
export const LAWS: Record<string, Law> = Object.fromEntries([
  L({ id: 'thunder', name: 'Thunder', kind: 'strike', k: 2.2, from: s => (s.char.soul || 0) >= 5 || !!s.flags.thunderTemper,
    hint: 'the lightning that tried you', found: 'You remember the tribulations: not the pain, the shape. Lightning is not angry. It is only the shortest way down. Something in your soul learns the way, and keeps it.',
    call: 'You open your hand, and the sky closes it for you: a white line from the clouds to the ground, through what was standing there.' }),
  L({ id: 'sorrow', name: 'Sorrow', kind: 'drain', k: 1.4, from: s => lost(s) >= 3,
    hint: 'the graves you have stood at', found: 'You count them, the people you outlived, one by one, until the counting stops hurting and becomes something else: a weight that can be put down on someone.',
    call: 'You let it out, all of it, everyone you ever buried. It lands on them like a hand on the back of the neck. Some of what it takes comes back to you.' }),
  L({ id: 'slaughter', name: 'Slaughter', kind: 'strike', k: 2.6, from: s => killed(s) >= 8 || s.char.karma >= 8,
    hint: 'the people you have killed', found: 'You do not count them. They count themselves, in you, every one, and the sum of them is a law: everything that lives can be ended.',
    call: 'The air goes red and thick and smells of iron. Everything you have ever killed is in the blow.' }),
  L({ id: 'stillness', name: 'Stillness', kind: 'still', k: 1.2, from: s => s.char.ageMonths / 12 >= 250,
    hint: 'the centuries behind a closed door', found: 'So many years of sitting that sitting has become a place. You can take that place with you now, and put someone else in it.',
    call: 'You stop. Then everything near you stops, the dust, the wind, the thing that was coming for you, and stays stopped for a breath too long.' }),
  L({ id: 'frost', name: 'Frost', kind: 'still', k: 1.6, from: s => isConfirmed(s, 'place.frost_wastes') || !!s.flags.iceTribe,
    hint: 'the white north', found: 'You remember the Frost Wastes, the cold that is not weather but a decision. Your soul makes the same decision, quietly, and keeps it.',
    call: 'White spreads from your feet in every direction. What it touches stops being in a hurry.' }),
  L({ id: 'rot', name: 'Rot', kind: 'drain', k: 1.5, from: s => s.char.taint >= 35,
    hint: 'the grey inside you', found: 'The grey in your qi was never only poison. It is the law that everything ends by going soft. You stop fighting it, for a moment, and it stops fighting you.',
    call: 'You breathe out, and what you breathe out is grey. Their skin goes soft where it touches. Something of what leaves them comes to you.' }),
  L({ id: 'life', name: 'Life', kind: 'ward', k: 1.0, from: s => Object.values(s.npcs).some(n => (n as any).childNamed) || (s.careers?.physician?.rank ?? -1) >= 2 || Object.values(s.npcs).some(n => n.role === 'child' && n.alive),
    hint: 'the lives that began near you', found: 'A child you named, a fever you broke, a son who grew. Life is a law too, and the stubbornest one. It comes when you call it.',
    call: 'Green, and warm, and very old. It goes through you and puts back what was taken.' }),
  L({ id: 'weight', name: 'Weight', kind: 'strike', k: 2.0, from: s => (s.char.body?.level || 0) >= 26,
    hint: 'the body you tempered', found: 'All those years of breaking the body to build it: the body learned something the soul never did, that everything has weight, and weight can be given. The soul learns it now.',
    call: 'You lean on the world. The ground under them gives first, and then they do.' }),
].map(l => [l.id, l]));
/** Laws your life has earned and you have not yet found. */
export const lawsWithin = (s: GameState) => Object.values(LAWS).filter(l => l.from(s) && !(s.char.secrets || []).includes(l.id));
