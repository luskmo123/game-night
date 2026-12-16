// Other people's news, in the words YOU have (update 055; KNOWLEDGE §1: unknown things are described, not named).
// NPC life events are written plainly once ("reached Foundation", "found an old cultivator's cave"). Before you know
// those words, you hear them as a villager would: immortals, a wall most never pass, something you have no name for.
import type { GameState } from './state';
import { knowsTerm } from './knowledge';
import { KNOWLEDGE } from '../data/knowledge';

const TERMS = [...new Set(KNOWLEDGE.flatMap(d => d.revealsTerms || []))].sort((a, b) => b.length - a.length);
const re = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) ? 'gi' : 'g');
/** Whole phrases first (they read better than word swaps), then single words, then whatever is still unnamed. */
const PHRASES: [RegExp, string, string][] = [
  [/reached Foundation/g, 'Foundation', 'broke through a wall that holds most people for life'],
  [/formed a Golden Core/g, 'Golden Core', 'went somewhere far beyond the walls, where few ever go'],
  [/was born again as a Nascent Soul/g, 'Nascent Soul', 'became something you have no word for'],
];
/** [the word as written, the term that unlocks it, how it is said before]. */
const WORDS: [string, string, string][] = [
  ['cultivators', 'cultivator', 'immortals'], ['cultivator', 'cultivator', 'immortal'], ['cultivation', 'cultivation', "the immortals' arts"], ['qi', 'qi', 'the cold inside'],
  ['spirit stones', 'spirit stones', 'warm white stones'], ['spirit stone', 'spirit stone', 'warm white stone'], ['spiritual root', 'spiritual root', 'what the testing stone sees in a child'],
];
const REALMS = new Set(['Qi Refining', 'Foundation', 'Foundation Establishment', 'Nascent Soul', 'Soul Forging']);
const PLACES = new Set(['Ashen Reed Village', 'Qingli County', 'Riverfork City', 'Qianyu', 'Kuquan', 'White Sea of Bone']);
/** How a word you do not have is said, by what kind of thing it is. */
const fallback = (term: string) => REALMS.has(term) ? 'a stage you have no word for' : PLACES.has(term) ? 'a place you have not heard of'
  : /Sect|Temple|Gate|Furnace|Pine|Silk|Bell|Shade-Sand/.test(term) ? 'one of the immortal houses' : 'something you have no word for';

/** The text, said in the words this character knows. */
export function inYourWords(s: GameState, text: string): string {
  let t = text;
  for (const [r, term, plain] of PHRASES) if (!knowsTerm(s, term)) t = t.replace(r, plain);
  for (const [word, term, plain] of WORDS) if (!knowsTerm(s, term)) t = t.replace(re(word), plain);
  for (const term of TERMS) if (!knowsTerm(s, term) && re(term).test(t)) t = t.replace(re(term), fallback(term));
  return t;
}
