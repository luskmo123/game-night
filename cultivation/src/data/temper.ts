// What people are like, and what they want (update 027). A temperament you can read in a line, and one want
// at a time: you find it out by talking, and a gift that meets it counts for far more than one that doesn't.
import type { GameState, Npc } from '../engine/state';

export const TEMPER: Record<string, string> = {
  kind: 'is kind in small, unremarked ways, and notices when others are not',
  gentle: 'speaks softly, and is harder to move than people think',
  greedy: 'counts things: coins, favours, who owes whom',
  proud: 'carries pride like a full bowl, careful never to spill it',
  cold: 'gives nothing away, not even a look',
  cruel: 'enjoys other people\'s fear a little more than is safe to show',
  bitter: 'remembers every wrong ever done, and keeps a careful list',
  blunt: 'says exactly what is thought, usually too early',
  quiet: 'listens more than speaks, and remembers everything heard',
  silent: 'almost never speaks; when it happens, people stop to listen',
  honest: 'cannot lie well, and has stopped trying',
  smiling: 'smiles all the time, which is not the same as being happy',
  sharp: 'is quick, and impatient with anyone who is not',
  stubborn: 'decides once, and then the matter is closed',
  talkative: 'talks to fill silences, and sometimes says more than meant',
  serene: 'is calm in a way that makes others want to break it',
  patient: 'waits, for anything, for as long as it takes',
  quick: 'is always half a step ahead, and slightly out of breath',
  mad: 'follows a logic that makes perfect sense to exactly one person',
  strict: 'keeps rules, and expects others to',
  exact: 'wants things done exactly right, and notices when they are not',
  new: 'is still learning what kind of person to be',
  tired: 'has been tired for so long it has become a kind of patience',
  ashamed: 'carries an old shame quietly, and flinches when it is touched',
  harsh: 'is hard on everyone, and hardest where it is meant kindly',
  hungry: 'is always hungry, for food and for more than food',
  sick: 'has been ill a long time, and has stopped expecting to be well',
  curious: 'asks about everything, and listens to the answers',
  loyal: 'chooses people once, and stands by them after it stops being wise',
  brave: 'goes first, and does not think about it until afterwards',
  shy: 'hides behind the nearest grown-up, then watches you from there',
  bright: 'notices everything, and says most of it out loud',
  kindly: 'is kind in small, unremarked ways',
};
export const temperOf = (n: Npc) => TEMPER[n.trait] || 'is hard to read';

/** A want, and how a gift (bag key, or 'copper' / 'stones') can meet it. */
export interface Want { id: string; text: string; meets: (key: string) => boolean }
export const WANTS: Want[] = [
  { id: 'money', text: 'is worried about money, and trying not to show it', meets: k => k === 'copper' || k === 'stones' },
  { id: 'medicine', text: 'has someone at home who is unwell', meets: k => k.startsWith('herb:') || k.startsWith('pill:') },
  { id: 'weapon', text: 'is afraid on the roads at night, and has nothing to defend with', meets: k => k.startsWith('gear:') && /weapon/.test(k) || k.startsWith('tal:') },
  { id: 'warmth', text: 'is cold all the time, and has been for years', meets: k => k.startsWith('gear:') && /body/.test(k) },
  { id: 'learning', text: 'is hungry for something to read', meets: k => k.startsWith('scroll:') || (/^item:/.test(k) && /book|classics|notes|slip|page|letter/i.test(k)) },
  { id: 'luck', text: 'could use a little luck, or a charm against bad luck', meets: k => k.startsWith('gear:') && /neck|ring/.test(k) || k === 'pearls' },
  { id: 'company', text: 'is lonely, though would never say so', meets: () => false },
];
const hash = (t: string) => [...t].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
/** What they want right now. It changes once met (the next one along), so it stays stable between saves. */
export function wantOf(n: Npc): Want {
  const x: any = n, base = hash(n.id) + (x.wantsMet || 0) * 3;
  const pool = WANTS.filter(w => !(w.id === 'weapon' && (n.trait === 'gentle' || n.trait === 'serene')));
  return pool[base % pool.length];
}
/** The gift's key with its slot, so wants can see what kind of gear it is. */
export const giftKey = (s: GameState, key: string) => {
  if (key.startsWith('item:')) return `item:${s.char.items[+key.split(':')[1]] || ''}`;
  if (!key.startsWith('gear:')) return key;
  const id = s.char.kit?.[+key.split(':')[1]]; const slot = id ? (GEAR_SLOT[id] || '') : '';
  return `gear:${slot}`;
};
import { GEAR } from './gear';
const GEAR_SLOT: Record<string, string> = Object.fromEntries(Object.values(GEAR).map(g => [g.id, g.slot]));
