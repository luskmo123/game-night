// Things that happen every month but live in other modules (update 051). This file imports nothing but a type, so any
// module can register here without an import cycle; engine/time.ts runs them in its monthly tick.
import type { GameState } from './state';
export const MONTH_HOOKS: ((s: GameState, quiet: boolean) => void)[] = [];
