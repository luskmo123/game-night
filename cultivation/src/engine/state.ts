// GameState: everything about one life, in one plain JSON-safe object.
// Engine functions take a clone and change it; the UI only reads it.

export const SCHEMA = 1;
export const EPOCH_YEAR = 4819;           // the Withered Era year when the player is born

export type Sex = 'male' | 'female';
export type Element = 'metal' | 'wood' | 'water' | 'fire' | 'earth' | 'thunder' | 'wind' | 'ice';
export type RootKind = 'none' | 'five' | 'four' | 'three' | 'dual' | 'heavenly' | 'mutated';
export type Mode = 'mortal' | 'seeker' | 'reincarnation';
export type StatKey = 'comprehension' | 'constitution' | 'daoHeart' | 'luck' | 'sense';

export interface Roots { kind: RootKind; purity: Partial<Record<Element, number>> }

export interface Herb { name: string; years: number; value: number }

export interface Char {
  name: string; sex: Sex; birthplace: string; background: string;
  ageMonths: number; lifespan: number;           // lifespan in years
  health: number; maxHealth: number; injuredMonths: number;
  realm: string; stage: number; qi: number;
  coins: number; herbs: Herb[]; items: string[];
  stats: Record<StatKey, number>;                // hidden 1..100
  martial: number; learning: number;             // trained mortal skills 0..100
  roots: Roots; rootsKnown: boolean;
  karma: number;
}

export interface Memory { t: number; text: string; weight: number }
export interface Npc {
  id: string; name: string; sex: Sex; role: string;   // mother, father, sibling, friend, bully, teacher, master, spouse, child…
  bornT: number; lifespan: number; alive: boolean; deathT?: number; deathCause?: string;
  opinion: number; fear: number; memories: Memory[];
  trait: string; family: boolean;
}

export type LineKind = 'narr' | 'sys' | 'head' | 'death' | 'warm' | 'choice';
export interface Line { k: LineKind; t: string; img?: string }
export interface ChronicleEntry { t: number; age: number; text: string }

export interface GameState {
  schema: number;
  id: string;                    // unique per life
  seed: number; rng: number;
  mode: Mode;
  t: number;                     // months since year 0 of the Withered Era
  char: Char;
  npcs: Record<string, Npc>;
  location: string;
  scene: { id: string; data?: Record<string, any> };
  log: Line[];
  chronicle: ChronicleEntry[];
  flags: Record<string, any>;
  cooldowns: Record<string, number>;   // event id → month it may fire again
  dead: boolean; epitaph?: string;
  playMonths: number;            // in-game months lived this run
  actions: number;
}

export const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
export const yearOf = (t: number) => Math.floor(t / 12);
export const monthOf = (t: number) => (t % 12) + 1;
export const ageYears = (s: GameState) => Math.floor(s.char.ageMonths / 12);
export const npcAge = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
export function dateText(t: number) { return `Year ${yearOf(t)} of the Withered Era, Month ${monthOf(t)}`; }

export function emptyState(seed: number): GameState {
  return {
    schema: SCHEMA, id: `life-${seed.toString(36)}`, seed, rng: seed >>> 0, mode: 'mortal', t: 0,
    char: {
      name: '', sex: 'male', birthplace: 'Ashen Reed Village', background: '',
      ageMonths: 0, lifespan: 65, health: 40, maxHealth: 40, injuredMonths: 0,
      realm: 'mortal', stage: 0, qi: 0, coins: 0, herbs: [], items: [],
      stats: { comprehension: 50, constitution: 50, daoHeart: 50, luck: 50, sense: 50 },
      martial: 0, learning: 0, roots: { kind: 'none', purity: {} }, rootsKnown: false, karma: 0,
    },
    npcs: {}, location: 'village', scene: { id: 'create.name' }, log: [], chronicle: [], flags: {}, cooldowns: {},
    dead: false, playMonths: 0, actions: 0,
  };
}

export const MAX_LOG = 400;
export function say(s: GameState, t: string, k: LineKind = 'narr', img?: string) {
  s.log.push(img ? { k, t, img } : { k, t });
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}
export function chronicle(s: GameState, text: string) { s.chronicle.push({ t: s.t, age: ageYears(s), text }); }
