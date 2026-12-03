// Entry point of the engine: registers all content and exposes the pure API the UI uses.
import '../data/scenes/creation';
import '../data/scenes/village';
import '../data/scenes/events';
import '../data/scenes/recruit';
import '../data/scenes/endings';
import { emptyState, ageYears, dateText, type GameState } from './state';
import { goto, act, choicesOf } from './core';
import { realmText } from '../data/realms';
import { ROOT_INFO } from '../data/roots';
import { bgById } from '../data/backgrounds';

export { act, choicesOf };
export { SCENES } from './core';

export function newGame(seed: number): GameState {
  const s = emptyState(seed);
  goto(s, 'create.name');
  return s;
}

export const LOCATIONS: Record<string, string> = { village: 'Ashen Reed Village', county: 'Qingli County', gate: 'Cold Pine Sect' };

/** What the save list shows about a life. */
export function summary(s: GameState) {
  const c = s.char;
  return {
    name: c.name || '(unnamed)', realm: realmText(c.realm, c.stage), age: ageYears(s), lifespan: c.lifespan,
    location: s.flags.joinedSect ? (s.flags.joinedSect === 'crimson' ? 'Crimson Furnace Sect' : 'Cold Pine Sect') : c.birthplace,
    date: c.name ? dateText(s.t) : '', dead: s.dead, mode: s.mode, playMonths: s.playMonths,
    background: c.background ? bgById(c.background).name : '', roots: c.rootsKnown ? ROOT_INFO[c.roots.kind].name : 'Untested',
  };
}
