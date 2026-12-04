// Entry point of the engine: registers all content and exposes the pure API the UI uses.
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
import '../data/scenes/fight';
import '../data/scenes/endings';
import { emptyState, emptyKnowledge, ageYears, dateText, clone, type GameState } from './state';
import { goto, act, choicesOf } from './core';
import { realmText } from '../data/realms';
import { KNOW } from '../data/knowledge';

export { act, choicesOf };
export { SCENES } from './core';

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

export const PLACE_NAMES: Record<string, string> = { village: 'Ashen Reed Village', county: 'Qingli County', riverfork: 'Riverfork City', coldpine: 'Cold Pine Sect', crimson: 'Crimson Furnace Sect', hollowbell: 'Hollow Bell Temple', blacksilk: 'Black Silk Gate', blackmarsh: 'Black Marsh Market', capital: 'Jiangyue', sunfall: 'Sunfall', moling: 'Mo Ling', heng: 'Great Heng', wuya: 'Wuya Harbour', isles: 'the Rogue Isles', jiulu: 'Jiulu', luoyan: 'Luoyan', chiyuan: 'Chiyuan', yunze: 'Yunze', hanyue: 'Hanyue', xuanqiong: 'Xuanqiong', frost: 'the Frost Wastes', thunder: 'the Thundering Mountains', tomb: 'the Tomb-World', sunhall: 'Burning Sun Hall', corpsecourt: 'Corpse Court', hengcourt: 'Heng Sword Court' };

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
