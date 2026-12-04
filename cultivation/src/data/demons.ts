// HEART DEMONS (CLAUDE.md §6.3, §8.2; pillar 6 "Heaven is not your friend"). Every demon is made of this
// life: what you did (the chronicle), who you left (the people), what you kept (stones, a stolen box, a
// seal). A demon you truly face is settled and never returns. One you push through grows. Some can only
// be settled out in the world: by going home, by giving something away.
import type { GameState, Npc } from '../engine/state';

export interface DemonDef {
  key: string;
  title: string;                                       // for the chronicle: "Set down <title>."
  strength: number;                                     // how hard it is to look at (added to difficulty 45)
  img: string;
  find: (s: GameState) => { who?: Npc; line?: string } | null;   // null: this life has no such demon
  appear: (s: GameState, f: { who?: Npc; line?: string }) => string;
  atone?: { text: string; hint: string; owe?: boolean };          // owe: settled later, in the world
}
const lastLine = (s: GameState, re: RegExp) => [...s.chronicle].reverse().find(e => re.test(e.text))?.text;
const she = (n: Npc) => (n.sex === 'female' ? 'she' : 'he');
const She = (n: Npc) => (n.sex === 'female' ? 'She' : 'He');
/** When you first went away from home (set by flow.after), or joined a sect. */
const leftHome = (s: GameState) => Math.min(s.sect?.joinedT ?? Infinity, s.flags.firstAwayT ?? Infinity);

export const DEMONS: DemonDef[] = [
  { key: 'child', title: 'the child I could not save', strength: 25, img: 'hd-lost',
    find: s => { const l = lastLine(s, /^Killed .* trying to save them/); return l ? { line: l } : null; },
    appear: (s, f) => `A small child is sitting in front of the wall with a fever-flush on its cheeks, holding out its arms to be picked up. Behind it, written on the air in your own hand: "${f.line}"` },
  { key: 'spouse', title: 'the one who waited', strength: 15, img: 'hd-lost',
    find: s => { if (!s.flags.regretSpouse) return null; const n = s.npcs[typeof s.flags.regretSpouse === 'string' ? s.flags.regretSpouse : 'sweetheart']; return n ? { who: n } : null; },
    appear: (_s, f) => `${f.who!.name} is sitting in front of the wall, old, the way ${she(f.who!)} was at the end. ${She(f.who!)} asked for you. ${She(f.who!)} is still asking.`,
    atone: { text: 'Promise to go home and sweep the grave', hint: 'Not settled here. Settled there.', owe: true } },
  { key: 'lost', title: 'the family I was not there for', strength: 10, img: 'hd-lost',
    find: s => { const away = leftHome(s); const n = Object.values(s.npcs).find(n => n.family && !n.alive && (n.deathT || 0) > away && n.role !== 'spouse'); return n ? { who: n } : null; },
    appear: (_s, f) => `${f.who!.name} is sitting in front of the wall, the way ${she(f.who!)} looked the morning you left. "You said you would come back," ${she(f.who!)} says. Not angry. Just saying it.`,
    atone: { text: 'Promise to go home and sweep the grave', hint: 'Not settled here. Settled there.', owe: true } },
  { key: 'blood', title: 'the ones I killed', strength: 10, img: 'hd-blood',
    find: s => { const l = lastLine(s, /^(Killed|Burned|Poisoned)/); return l || s.char.karma >= 3 ? { line: l } : null; },
    appear: (s, f) => `In front of the wall, in rows, kneeling, are the ones you have killed or let die. ${s.char.karma >= 6 ? 'The rows go back further than you can see.' : 'There are more of them than you remember.'} None of them speak. The nearest one holds up a page: "${f.line || 'You know what you did.'}"`,
    atone: { text: 'Kneel down with them, and count them, every one', hint: 'It takes as long as it takes.' } },
  { key: 'betrayal', title: 'the one I betrayed', strength: 15, img: 'hd-self',
    find: s => { const l = lastLine(s, /^(Betrayed|Gave .* to|Sold)/); return l ? { line: l } : null; },
    appear: (_s, f) => `Someone is sitting in front of the wall with their back to you. When they turn around, they have your face, and they are reading aloud from a page: "${f.line}"`,
    atone: { text: 'Say what you did, out loud, in your own voice', hint: 'Nobody will hear it but you. That is the hard part.' } },
  { key: 'left', title: 'the ones I left behind', strength: 5, img: 'hd-lost',
    find: s => { const n = Object.values(s.npcs).find(n => n.alive && n.family && n.opinion < 20 && n.place !== s.location); return n ? { who: n } : null; },
    appear: (_s, f) => `${f.who!.name} is sitting in front of the wall, older than you remember. ${She(f.who!)} does not say anything. ${She(f.who!)} does not need to.`,
    atone: { text: 'Promise to go back to them', hint: 'Not settled here. Settled there.', owe: true } },
  { key: 'greed', title: 'what I kept for myself', strength: 10, img: 'hd-self',
    find: s => { const l = lastLine(s, /^Stole/); return l || s.char.stones >= 300 || s.flags.silkPartner ? { line: l } : null; },
    appear: (s, f) => `You are sitting in front of the wall, and you are richer: fat with it, in silk, a jade box in each hand. "${f.line ? f.line : `${s.char.stones} stones`}," the other you says, smiling, "and you want MORE. I know. I am you."`,
    atone: { text: 'Give half of everything away when you open your eyes', hint: 'Half the stones you carry. Really.' } },
  { key: 'kneel', title: 'the day I knelt', strength: 20, img: 'hd-self',
    find: s => (s.flags.governor ? {} : null),
    appear: () => 'An old woman with a parasol is standing in front of the wall. She does not look at you. She did not look at you then either. Behind her, a whole country is kneeling, and at the front of it, wearing a jade seal, is you.',
    atone: { text: 'Throw the governor\'s seal into the marsh', hint: 'Heng will notice. Heng notices everything.' } },
  { key: 'empty', title: 'the question of what it was for', strength: 0, img: 'demon',
    find: () => ({}),
    appear: s => `There is nobody in front of the wall but you: ${Math.floor(s.char.ageMonths / 12)} years old, tired, alone in a closed room. "What was all of it for?" you ask yourself. You wait for an answer.`,
    atone: { text: 'Answer it', hint: 'Whatever you say, you have to mean it.' } },
];
export const DEMON = Object.fromEntries(DEMONS.map(d => [d.key, d]));
