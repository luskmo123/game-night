import type { StatKey } from '../engine/state';

// Family backgrounds (CLAUDE.md §4). Each one costs something.
export interface FamilyMember { role: string; sex: 'male' | 'female'; age: [number, number]; trait: string }
export interface Background {
  id: string; name: string; blurb: string; cost: string;
  coins: number; stats: Partial<Record<StatKey, number>>; martial: number; learning: number;
  family: FamilyMember[];
  work: { label: string; text: string[]; coins: [number, number]; train?: 'martial' | 'learning'; stat?: StatKey };
}

export const BACKGROUNDS: Background[] = [
  { id: 'farmer', name: "Farmer's child", blurb: 'Three mu of wet land by the reeds. Your back already knows the hoe.', cost: 'Poor. A younger brother who eats what you do not.',
    coins: 12, stats: { constitution: 10 }, martial: 5, learning: 0,
    family: [{ role: 'father', sex: 'male', age: [34, 40], trait: 'silent' }, { role: 'mother', sex: 'female', age: [31, 37], trait: 'tired' }, { role: 'brother', sex: 'male', age: [7, 9], trait: 'hungry' }],
    work: { label: 'Work the fields', text: ['You work the paddy from first light. The water is cold to the knee.', 'You cut reeds until your palms split. Your father says nothing. That is praise.', 'The rice is thin this year. You work anyway.'], coins: [2, 4], stat: 'constitution' } },
  { id: 'smith', name: "Blacksmith's apprentice", blurb: 'Old Gou feeds you, beats you, and works you at the bellows. Your mother sold you to him for two years of rice.', cost: 'Your time is not yours. Burns and beatings.',
    coins: 6, stats: { constitution: 15, comprehension: -5 }, martial: 10, learning: 0,
    family: [{ role: 'mother', sex: 'female', age: [33, 40], trait: 'ashamed' }, { role: 'master', sex: 'male', age: [48, 56], trait: 'harsh' }],
    work: { label: 'Work the forge', text: ['You pump the bellows until your arms shake. Old Gou spits on the anvil and calls it a day.', 'A spark takes a coin of skin off your wrist. You keep the rhythm.', 'Old Gou lets you strike the blade once. Then he hits you for striking it wrong.'], coins: [1, 3], train: 'martial', stat: 'constitution' } },
  { id: 'orphan', name: 'Orphan beggar', blurb: 'You sleep under the shrine eaves. You know which dogs bite and which households give rice on the first day of the month.', cost: 'Nothing and no one. Every winter could be the last.',
    coins: 2, stats: { sense: 12, luck: 5, constitution: -10 }, martial: 0, learning: 0,
    family: [{ role: 'friend', sex: 'female', age: [9, 11], trait: 'quick' }],
    work: { label: 'Beg at the crossroads', text: ['A cart passes. Nobody looks down.', 'A woman drops a copper coin and does not wait for thanks.', 'Two older beggars take what you collected. You let them.'], coins: [0, 3], stat: 'sense' } },
  { id: 'merchant', name: 'Minor merchant family', blurb: 'Your father keeps a salt and cloth stall in the village. You have shoes. Other children hate you for the shoes.', cost: 'Money attracts thugs. Soft hands.',
    coins: 60, stats: { constitution: -8, luck: 5 }, martial: 0, learning: 10,
    family: [{ role: 'father', sex: 'male', age: [38, 45], trait: 'greedy' }, { role: 'mother', sex: 'female', age: [34, 40], trait: 'proud' }, { role: 'sister', sex: 'female', age: [15, 17], trait: 'sharp' }],
    work: { label: 'Keep the family stall', text: ['You weigh salt and give short measure because your father is watching.', 'A customer haggles for an hour over a copper. You learn more from him than from any book.', 'Slow day. Your father counts the coins twice.'], coins: [2, 5], train: 'learning', stat: 'luck' } },
  { id: 'scholar', name: 'Fallen scholar family', blurb: 'Your grandfather passed the county exam. Your father failed it eleven times and now coughs over borrowed books.', cost: 'Debts. A sick father. Pride you cannot afford.',
    coins: 8, stats: { comprehension: 15, constitution: -8 }, martial: 0, learning: 25,
    family: [{ role: 'father', sex: 'male', age: [40, 46], trait: 'sick' }, { role: 'mother', sex: 'female', age: [36, 42], trait: 'patient' }],
    work: { label: 'Copy texts for coin', text: ['You copy a funeral couplet for a farmer who cannot read it. He pays in eggs.', 'You copy the same land deed nine times. Your hand cramps into a claw.', 'Your father corrects your strokes from his bed, then coughs for an hour.'], coins: [1, 3], train: 'learning', stat: 'comprehension' } },
  { id: 'hunter', name: "Hunter's child", blurb: 'Your father hunts the reed marsh and the low hills. He taught you to sit still for half a day.', cost: 'The hills take hunters. Your father is not young.',
    coins: 10, stats: { sense: 10, constitution: 5 }, martial: 15, learning: 0,
    family: [{ role: 'father', sex: 'male', age: [42, 50], trait: 'patient' }],
    work: { label: 'Hunt in the reeds', text: ['You wait four hours in the reeds. A heron. You miss.', 'Two marsh hares. You skin them the way your father showed you.', 'Your father points at a print in the mud and says, "Not today." You go home.'], coins: [1, 5], train: 'martial', stat: 'sense' } },
];
export const bgById = (id: string) => BACKGROUNDS.find(b => b.id === id)!;
