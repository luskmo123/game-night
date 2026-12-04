// What the AI may see (docs/AI_NARRATOR.md §4). Built ONLY from what the character knows.
// The EventResult is made automatically from one action: the template lines it wrote, the choice taken,
// and what visibly changed. No hidden stats, no true realms, no secrets, no future.
import { ageYears, type GameState, type Line } from '../engine/state';
import { knowsTerm } from '../engine/knowledge';
import { KNOWLEDGE } from '../data/knowledge';
import { placeName } from '../ui/render';
import { PEOPLE } from '../data/people';

export interface EventResult {
  id: string;                       // the action number; the cache key
  choice: string;                   // the choice the player took, as shown
  template: string[];               // the template narration this action produced (what to rewrite)
  changes: string[];                // plain facts the engine decided, in words the character could use
}
export interface SafeContext {
  character: { name: string; age: number; sex: string; background: string; visibleCondition: string };
  knownTerms: string[];
  forbiddenTerms: string[];
  location: { displayName: string };
  presentNpcs: { displayName: string; speechStyle: string; knownRelationship: string }[];
  speakers: { displayName: string; looks: string; voice: string; feelsAboutYou: string; remembers: string[] }[];   // people in this moment (voices on)
  recentLog: string[];
  eventResult: EventResult;
  tone: 'cold';
}

const NARRATED: Line['k'][] = ['narr', 'warm', 'death'];
/** All restricted world terms (tier 1+ names) — the AI must not use the unknown ones. */
export const ALL_TERMS = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];

/** Build the EventResult for the action that turned `before` into `after`, or null if nothing is worth narrating. */
export function eventOf(before: GameState, after: GameState): EventResult | null {
  const id = after.actions;
  if (id === before.actions) return null;
  if (after.scene.id.startsWith('create.') || before.scene.id.startsWith('create.')) return null;
  const mine = after.log.filter(l => l.a === id);
  const template = mine.filter(l => NARRATED.includes(l.k)).map(l => l.t);
  if (!template.length || template.join(' ').length < 40) return null;
  const choice = mine.find(l => l.k === 'choice')?.t || '';
  const b = before.char, a = after.char, changes: string[] = [];
  if (a.health < b.health) changes.push(a.health <= 0 ? 'the character dies' : `the character is hurt${a.health < a.maxHealth * 0.3 ? ' badly' : ''}`);
  if (a.coins !== b.coins) changes.push(a.coins > b.coins ? 'the character gains some copper' : 'the character loses some copper');
  if (a.stones !== b.stones && knowsTerm(after, 'spirit stones')) changes.push(a.stones > b.stones ? 'the character gains spirit stones' : 'the character spends spirit stones');
  for (const n of Object.values(after.npcs)) if (!n.alive && before.npcs[n.id]?.alive && (n.met || n.family)) changes.push(`${n.name} dies`);
  if (after.location !== before.location) changes.push(`the character is now in ${placeName(after)}`);
  if (after.dead && !before.dead) changes.push('the character dies');
  return { id: String(id), choice, template, changes };
}

const feel = (o: number) => (o >= 60 ? 'trusts you' : o >= 25 ? 'likes you' : o > -10 ? 'indifferent' : o > -40 ? 'dislikes you' : 'hates you');
const SPEECH: Record<string, string> = {
  gentle: 'quiet, kind, tired', greedy: 'smooth, counting', cruel: 'mocking, short', blunt: 'blunt, few words', cold: 'cold, exact',
  proud: 'sharp, proud', smiling: 'pleasant, never says the real thing', silent: 'almost nothing', honest: 'plain, flat, honest',
  serene: 'soft, warm, unhurried', talkative: 'fast, gossiping', patient: 'slow, dry', quiet: 'barely speaks',
};

/** The life, for the Chronicle and epitaph: only what was recorded, in the words the character knew at death. */
export interface LifeContext { name: string; sex: string; birthplace: string; ageAtDeath: number; cause: string; chronicle: string[]; epitaph: string; knownTerms: string[]; forbiddenTerms: string[] }
export function lifeContext(s: GameState): LifeContext {
  const c = s.char;
  return {
    name: c.name, sex: c.sex, birthplace: c.birthplace, ageAtDeath: ageYears(s), cause: s.chronicle[s.chronicle.length - 1]?.text || '',
    chronicle: s.chronicle.map(e => `Age ${e.age}: ${e.text}`), epitaph: s.epitaph || '',
    knownTerms: s.knowledge.knownTerms.slice(), forbiddenTerms: ALL_TERMS.filter(t => !knowsTerm(s, t)),
  };
}

export function safeContext(s: GameState, ev: EventResult, voices = false): SafeContext {
  const c = s.char;
  const known = s.knowledge.knownTerms.slice();
  return {
    character: {
      name: c.name, age: ageYears(s), sex: c.sex, background: c.background,
      visibleCondition: s.dead ? 'dead' : c.health < c.maxHealth * 0.3 ? 'badly hurt' : c.health < c.maxHealth * 0.7 ? 'hurt' : 'well',
    },
    knownTerms: known,
    forbiddenTerms: ALL_TERMS.filter(t => !knowsTerm(s, t)),
    location: { displayName: placeName(s) },
    presentNpcs: Object.values(s.npcs).filter(n => n.alive && n.met && n.place === s.location)
      .map(n => ({ displayName: n.name, speechStyle: SPEECH[n.trait] || 'ordinary', knownRelationship: n.family ? `${n.role}, ${feel(n.opinion)}` : feel(n.opinion) })),
    // NPC voices: personality, look, how they feel and what they remember of YOU. Never what they know or hide.
    speakers: voices ? Object.values(s.npcs).filter(n => n.met && ev.template.some(t => t.includes(n.name))).slice(0, 3).map(n => ({
      displayName: n.name, looks: PEOPLE[n.id]?.look || '', voice: PEOPLE[n.id]?.voice || SPEECH[n.trait] || 'ordinary',
      feelsAboutYou: feel(n.opinion), remembers: n.memories.slice(-3).map(m => m.text),
    })) : [],
    recentLog: s.log.filter(l => NARRATED.includes(l.k) && l.a !== Number(ev.id)).slice(-5).map(l => l.t),
    eventResult: ev,
    tone: 'cold',
  };
}

/** Talking to one person (update 020): who they are, how they feel about you, what they remember of you,
 *  what was just said. Never what they know or hide; never anything the character has not learned. */
export interface TalkContext {
  character: { name: string; age: number };
  knownTerms: string[]; forbiddenTerms: string[];
  location: string;
  person: { name: string; looks: string; voice: string; feelsAboutYou: string; remembers: string[]; bond: string };
  recent: string[];
  playerSays: string;
}
export function talkContext(s: GameState, npcId: string, said: string): TalkContext {
  const n = s.npcs[npcId];
  const bond = n.role === 'spouse' ? 'married to you' : s.flags.master === n.id ? 'your master' : ((n as any).bonds || []).join(', ') || (n.family ? n.role : 'no bond');
  return {
    character: { name: s.char.name, age: ageYears(s) },
    knownTerms: s.knowledge.knownTerms.slice(), forbiddenTerms: ALL_TERMS.filter(t => !knowsTerm(s, t)),
    location: placeName(s),
    person: { name: n.name, looks: PEOPLE[n.id]?.look || '', voice: PEOPLE[n.id]?.voice || SPEECH[n.trait] || 'ordinary', feelsAboutYou: feel(n.opinion), remembers: n.memories.slice(-4).map(m => m.text), bond },
    recent: s.log.filter(l => NARRATED.includes(l.k)).slice(-4).map(l => l.t),
    playerSays: said.slice(0, 200),
  };
}
