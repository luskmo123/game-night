// Entry point of the engine: registers all content and exposes the pure API the UI uses.
import type { Echo } from './echoes';
import { FATE } from '../data/fates';
import { ATLAS } from '../data/atlas';
import '../data/scenes/creation';
import '../data/scenes/openings';
import '../data/scenes/village';
import '../data/scenes/events';
import '../data/scenes/recruit';
import '../data/scenes/riverfork';
import '../data/scenes/sect-coldpine';
import '../data/scenes/sect-crimson';
import '../data/scenes/sect-hollowbell';
import '../data/scenes/sect-blacksilk';
import '../data/scenes/walls';
import '../data/scenes/foundation';
import '../data/scenes/blackmarsh';
import '../data/scenes/ruins';
import '../data/scenes/fate';
import '../data/scenes/capital';
import '../data/scenes/core';
import '../data/scenes/divisions';
import '../data/scenes/aftermath';
import '../data/scenes/chances';
import '../data/scenes/abroad';
import '../data/scenes/sect-sunhall';
import '../data/scenes/sect-corpsecourt';
import '../data/scenes/sect-hengcourt';
import '../data/scenes/review';
import '../data/scenes/home';
import '../data/scenes/heartdemons';
import '../data/scenes/sea';
import '../data/scenes/palace';
import '../data/scenes/bag';
import '../data/scenes/people';
import '../data/scenes/bonds';
import '../data/scenes/soul';
import '../data/scenes/central';
import '../data/scenes/north';
import '../data/scenes/courts';
import '../data/scenes/illness';
import '../data/scenes/knock';
import '../data/scenes/desert';
import '../data/scenes/words';
import '../data/scenes/body';
import '../data/scenes/highworld';
import '../data/scenes/fight';
import '../data/scenes/endings';
import { emptyState, emptyKnowledge, ageYears, dateText, clone, type GameState } from './state';
import { goto, act, choicesOf } from './core';
import { realmText } from '../data/realms';
import { KNOW } from '../data/knowledge';

export { act, choicesOf };
export { SCENES } from './core';

/** Who a life was born as: enough to be born as them again (update 058, "Return as myself"). */
export interface Birth { seed: number; name: string; sex: 'male' | 'female'; place: 'reed' | 'county'; background: string; village?: boolean }   // village: the name was the village's choice (replayed the same way, so the dice match)
/** How a life inside a soul begins (REGRESSION.md §2, §5, §6, §7). */
export interface LifeStart {
  gifts?: Record<string, number>;                 // the soul's gifts: what they do at birth and after
  held?: { id: string; believed: boolean }[];     // memories the soul refused to forget
  fate?: { place: 'reed' | 'county'; background: string };   // a cradle chosen by fate (or picked): the player names the child and chooses son or daughter
  fates?: { id: string; stars: number }[];       // fates from the Wheel the soul brings (update 059)
  echo?: Echo;                                    // what comes back of past lives, by the gifts (step 2d, engine/echoes.ts)
}
/** A life begun inside a soul (update 056): the soul already chose how lives end, so creation does not ask. */
export function newLife(seed: number, mode: 'regression' | 'mortal', start: LifeStart = {}): GameState {
  const s = newGame(seed);
  s.mode = mode; s.flags.modeChosen = true;
  if (start.gifts && Object.keys(start.gifts).length) s.flags.gifts = { ...start.gifts };
  if (start.held?.length) s.flags.held = start.held.map(h => ({ ...h }));
  if (start.fate) s.flags.fate = { ...start.fate };
  if (start.echo) s.flags.echo = JSON.parse(JSON.stringify(start.echo));
  if (start.fates?.length) {
    s.flags.fates = start.fates.map(f => ({ ...f }));
    // a birth fate: the family is the one it gives (in a cradle's place, or the reed village)
    const birth = start.fates.map(f => FATE[f.id]).find(f => f?.kind === 'birth');
    if (birth?.family) s.flags.fate = { place: start.fate?.place || 'reed', background: birth.family };
  }
  return s;
}
/** Return as myself (REGRESSION.md §7): the same birth (same name, family, body, root), replayed from the same seed;
 *  then new dice for everything after (s.flags.reseed, applied at the end of the birth). */
export function returnAsBefore(birth: Birth, mode: 'regression' | 'mortal', newSeed: number, start: LifeStart = {}): GameState {
  // the same body and family: fates from the Wheel do not apply (they would make you someone else)
  let s = newLife(birth.seed, mode, { gifts: start.gifts, held: start.held, echo: start.echo });
  s.flags.reseed = newSeed >>> 0 || 1; s.flags.asBefore = true;
  s = birth.village ? act(s, 'random') : act(s, 'ok', birth.name); s = act(s, birth.sex); s = act(s, birth.place); s = act(s, birth.background);
  return s;
}
export function newGame(seed: number): GameState {
  const s = emptyState(seed);
  goto(s, 'create.name');
  return s;
}

/** Reincarnation (KNOWLEDGE §12.6): a new life starts with an EMPTY knowledge store;
 *  at most one remembered entry carries over, and only as a rumour ("a dream you can't explain"). */
export function reincarnate(prev: GameState, seed: number, remnantId?: string): GameState {
  const s = newGame(seed);
  s.mode = 'reincarnation';
  s.knowledge = emptyKnowledge();
  if (remnantId && prev.knowledge.records[remnantId] && KNOW[remnantId]) {
    const when = prev.knowledge.records[remnantId].lastUpdated;
    s.knowledge.records[remnantId] = { id: remnantId, status: 'rumor', sources: [{ type: 'dao_insight', actionId: 'reincarnation:remnant', year: when.year, month: when.month }], firstLearned: when, lastUpdated: when, seen: false, playerNote: 'A dream I can\'t explain.' };
  }
  s.flags.previousLife = clone(prev).char.name;
  return s;
}

export const PLACE_NAMES: Record<string, string> = Object.fromEntries(Object.entries(ATLAS).map(([id, p]) => [id, p.name]));   // data/atlas.ts

/** What the save list shows about a life (outside the game, for the player, so real names are fine). */
export function summary(s: GameState) {
  const c = s.char;
  return {
    name: c.name || '(unnamed)', realm: c.realm === 'mortal' ? 'Mortal' : realmText(c.realm, c.stage), age: ageYears(s), lifespan: c.lifespan,
    location: PLACE_NAMES[s.location] || s.location,
    date: c.name ? dateText(s.t) : '', dead: s.dead, mode: s.mode, playMonths: s.playMonths,
    learned: Object.keys(s.knowledge?.records || {}).length,
  };
}
