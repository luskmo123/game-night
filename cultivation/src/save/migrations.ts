// Every save carries a schema version; old saves are upgraded here, never silently broken (CLAUDE.md §3).
import { SCHEMA, type GameState } from '../engine/state';

type Migration = (s: any) => any;
// MIGRATIONS[n] upgrades a save from schema n to n + 1.
const MIGRATIONS: Record<number, Migration> = {
  // 1: s => { ...; s.schema = 2; return s; },
};

export function migrate(raw: any): GameState {
  if (!raw || typeof raw !== 'object' || typeof raw.schema !== 'number' || !raw.char) throw new Error('This is not a Withered Bones save.');
  if (raw.schema > SCHEMA) throw new Error(`This save comes from a newer version of the game (schema ${raw.schema}).`);
  let s = raw;
  while (s.schema < SCHEMA) {
    const m = MIGRATIONS[s.schema];
    if (!m) throw new Error(`No way to upgrade a save from schema ${s.schema}.`);
    s = m(s);
  }
  return s as GameState;
}
