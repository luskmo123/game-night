// HEAVENLY PALACES (update 032; from the Er Gen reference: Beyond the Timescape's Golden Core). A core is not
// only a grade. Inside it, one by one, a cultivator opens palaces of light, and each palace must hold an anchor:
// a mastered art, the breathing method, a spirit treasure, a beast, an ancient herb, or the memory of someone
// loved and dead. What is anchored stays anchored. Your Foundation fires decide how many palaces you can ever open.
import type { GameState } from './state';

export interface Palace { anchor: string; name: string; t: number }
/** Anchor keys: art:<id> · manual · gear:<id> · beast · herb · memory:<npcId> */
export const palacesOf = (s: GameState): Palace[] => s.char.palaces || [];
export const palaceCount = (s: GameState) => palacesOf(s).length;
/** Two palaces for each fire you lit at Foundation, eight at most. */
export const palaceCap = (s: GameState) => Math.min(8, (s.char.fires || 1) * 2) + (s.flags.lifeLamp && !s.flags.lampSpent ? 2 : 0);   // a life lamp opens two more
/** The qi a palace costs: the same qi your core's stages need, so every palace delays the peak. */
export const palaceQi = (s: GameState) => 8000 + 4000 * palaceCount(s);
export const anchored = (s: GameState, key: string) => palacesOf(s).some(p => p.anchor === key);
/** Multiplier for something that may sit in a palace. */
export const anchorBoost = (s: GameState, key: string, by = 1.5) => (anchored(s, key) ? by : 1);
