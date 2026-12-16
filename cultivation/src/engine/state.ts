// GameState: everything about one life, in one plain JSON-safe object.
// Engine functions take a clone and change it; the UI only reads it.

export const SCHEMA = 11;                 // 11: lives belong to souls (REGRESSION.md); Dao Seeker and Reincarnation become Regression · 2: knowledge store, npc.knows, world, sect · 3: walls, pills, combat · 4: taint, fires, arts, ruins · 5: AI text cache · 6: the Eye, enemies, peaks, talismans, beasts, Golden Core · 7: faces, heard, successors, npc layers · 8: careers · 9: the bag · 10: gear
export const EPOCH_YEAR = 4819;           // the year (by the dynasty calendar) the player is born

export type Sex = 'male' | 'female';
export type Element = 'metal' | 'wood' | 'water' | 'fire' | 'earth' | 'thunder' | 'wind' | 'ice';
export type RootKind = 'none' | 'five' | 'four' | 'three' | 'dual' | 'heavenly' | 'mutated';
export type Mode = 'mortal' | 'regression' | 'seeker' | 'reincarnation';   // seeker / reincarnation: old saves only (migrated to regression, schema 11)
export type StatKey = 'comprehension' | 'constitution' | 'daoHeart' | 'luck' | 'sense';

export interface Roots { kind: RootKind; purity: Partial<Record<Element, number>> }
export interface Herb { name: string; years: number; value: number }
/** One way of making a living (data/careers.ts). `data` holds what the trade needs (a merchant's goods). */
export interface Career { rank: number; xp: number; since: number; data?: Record<string, any> }

export interface Char {
  name: string; sex: Sex; birthplace: string; background: string;
  ageMonths: number; lifespan: number;           // lifespan in years (hidden from the player)
  health: number; maxHealth: number; injuredMonths: number;
  realm: string; stage: number; qi: number;      // realm 'mortal' until the first layer
  toxicity: number;                              // pill poison in the body, 0..100
  coins: number; stones: number;                 // copper coins; spirit stones (named only once known)
  herbs: Herb[]; items: string[];
  container?: string;                            // what you carry things in (data/items.ts); a cloth bundle if unset
  gear?: Partial<Record<'weapon' | 'body' | 'neck' | 'ring', string>>;   // what you wear (data/gear.ts)
  kit?: string[];                                // gear you own but are not wearing (in the bag)
  manual: string | null;                         // breathing method the character can use
  cracks: number;                                // insight gathered against the current wall (0..4)
  meridians: number;                             // permanent damage from failed breakthroughs (each slows the breath)
  pills: Record<string, number>;                 // pills carried, by id (data/pills.ts)
  taint: number;                                 // the Skywarden's mark in the qi, 0..100; does not fade by itself
  fires: number;                                 // Foundation life fires (0 before Foundation)
  arts: string[];                                // techniques mastered (data/arts.ts)
  scrolls: string[];                             // techniques owned (slip, page, teacher) but not mastered yet
  studying: { id: string; months: number } | null;   // practice put into the current one
  talismans: Record<string, number>;             // one-use talismans carried (data/talismans.ts)
  beast: { name: string; kind: string; power: number; bornT: number; line?: string; stage?: number; potential?: number; base?: number; xp?: number; hp?: number; maxHp?: number; bond?: number; fedT?: number } | null;   // a companion (data/pets.ts)
  pets?: NonNullable<GameState['char']['beast']>[];
  body?: { level: number; xp: number; method?: string; forge?: number; tries?: number; kindle?: boolean };   // the body path (update 043; engine/body.ts)   // the others (update 043): they wait, heal, and can be called to walk with you
  core: number;                                  // Golden Core grade 1–9 (0 before)
  infants?: number;                              // spare dao infants at Nascent Soul: each takes one killing blow (data/scenes/soul.ts)
  orifices?: number;                             // Foundation orifices open, of 121 (data/scenes/orifices.ts); unset = fires × 30
  firesLit?: number;                             // the fires the Foundation breakthrough itself lit
  palaces?: { anchor: string; name: string; t: number }[];   // heavenly palaces opened in the core (engine/palaces.ts)
  soul?: number;                                 // Nascent Soul: tribulations survived, 1–5 (0 or unset before). Still realm 'core'.
  forged?: number;                               // Soul Forging (update 051): stage 1–4 (early → peak), on a soul tried five times. Still realm 'core'.
  secrets?: string[];                            // laws of heaven a forged soul can call down (data/secrets.ts)
  avatar?: { name: string; path: 'sit' | 'body'; born: number } | null;   // a second body (Soul Forging)
  stats: Record<StatKey, number>;                // hidden 1..100
  martial: number; learning: number;             // trained mortal skills 0..100
  roots: Roots; rootTested: boolean;
  karma: number;
}

export interface Memory { t: number; text: string; weight: number }
export type KnowledgeStatus = 'rumor' | 'believed' | 'confirmed' | 'false';
export interface Npc {
  id: string; name: string; sex: Sex; role: string;
  bornT: number; lifespan: number; alive: boolean; deathT?: number; deathCause?: string;
  opinion: number; fear: number; memories: Memory[];
  trait: string; family: boolean;
  met: boolean;                                  // the player has met them (People I Know)
  place: string;                                 // where they usually are
  knows: Record<string, KnowledgeStatus>;        // what THEY know (never merged into the player's store)
  face?: string;                                 // portrait key, if this person has one (successors don't)
  seenFace?: string;                             // the face the player last saw (to show it again when it changes)
  heard?: boolean;                               // the player knows they are dead
  layer?: number;                                // for cultivators: how far they have climbed (16+ = Foundation)
  growth?: number;                               // layers a year, off-screen
  /** Falling ill (update 026): people close to you do not die out of nowhere. Months left; hidden = they will not say. */
  ailing?: { cause: string; left: number; hidden: boolean; told?: boolean; treated?: number };
}

// ---------- knowledge (docs/KNOWLEDGE_AND_DISCOVERY.md §12.3) ----------
export type SourceType = 'overheard' | 'rumor' | 'conversation' | 'trade' | 'book'
  | 'observation' | 'experience' | 'interrogation' | 'remnant_soul' | 'inheritance' | 'dao_insight'
  | 'past_life';   // update 058: a held memory (REGRESSION.md §5). Counts as neither words nor experience: alone it can never confirm
export interface KnowledgeSource {
  type: SourceType; actionId: string;
  npcId?: string; itemId?: string; locationId?: string;
  year: number; month: number; trusted?: boolean;
}
export interface KnowledgeRecord {
  id: string; status: KnowledgeStatus; sources: KnowledgeSource[];
  firstLearned: { year: number; month: number }; lastUpdated: { year: number; month: number };
  playerNote?: string; seen: boolean;
}
export interface KnowledgeStore {
  records: Record<string, KnowledgeRecord>;
  knownTerms: string[];
  mysteries: string[];
  log: { id: string; from: KnowledgeStatus | null; to: KnowledgeStatus; year: number; month: number }[];
}
export const emptyKnowledge = (): KnowledgeStore => ({ records: {}, knownTerms: [], mysteries: [], log: [] });

// ---------- the world's own state (a default simulation, not a script) ----------
export interface World {
  testT: number;                                 // month the Cold Pine test is held in Qingli County
  testHeld: boolean;
  villageBurned: boolean;
  events: string[];                              // world events that have happened (for rumours)
  ruinsT: number;                                // month the Sunken Ancestor Ruins next open
  ruinsUntil: number;                            // while s.t < ruinsUntil, they are open
  eye: { t: number; region: string } | null;     // where and when the Eye last opened (WORLD_BIBLE §7.4)
}

/** Someone who remembers what you did to them (CLAUDE.md §8.2 revenge chains), or what you did for them. */
export interface Enemy {
  id: string; name: string;
  why: string;                                   // what you did, in their words
  grudge: boolean;                               // true: revenge; false: a debt of gratitude
  since: number;                                 // month it began
  layer: number;                                 // their strength then (Qi Refining layer; 16+ = Foundation)
  growth: number;                                // layers they gain per 10 years, off-screen
  warned: boolean;                               // the rumour that they are coming has reached you
  done: boolean;
}

/** A fight in progress (engine/combat.ts). The foe's behaviour lives in data/foes.ts under `foe`. */
export interface CombatState {
  foe: string; name: string;
  hp: number; maxHp: number; power: number; speed: number;
  round: number; footing: number;               // footing: bonus from guarding, used by the next strike
  stunned: number; tricked: boolean; burning: boolean; scared: boolean;
  startHealth: number; playerPower: number;      // to judge afterwards whether this was a real fight
  npcId?: string; data?: Record<string, any>;
}

export interface SectState { id: string; rank: string; contribution: number; joinedT: number; debt: number; deserted?: boolean; peak?: string }

export type LineKind = 'narr' | 'sys' | 'head' | 'death' | 'warm' | 'choice' | 'journal' | 'portrait' | 'talk';   // talk: "Speaker: what they said" (update 055)
export interface Line { k: LineKind; t: string; img?: string; a?: number }   // a: the action that wrote it (for AI narration)
export interface ChronicleEntry { t: number; age: number; text: string; where?: string }   // where: the location (update 031; older entries have none)

export interface GameState {
  schema: number;
  id: string;
  seed: number; rng: number;
  mode: Mode;
  t: number;                     // months since year 0 of the dynasty calendar
  char: Char;
  npcs: Record<string, Npc>;
  location: string;
  scene: { id: string; data?: Record<string, any> };
  log: Line[];
  chronicle: ChronicleEntry[];
  flags: Record<string, any>;    // world/story state ONLY — never knowledge (that lives in `knowledge`)
  cooldowns: Record<string, number>;
  knowledge: KnowledgeStore;
  world: World;
  sect: SectState | null;
  combat: CombatState | null;
  enemies: Enemy[];
  careers: Record<string, Career>;      // ways of making a living, each with its own rank (data/careers.ts)
  dead: boolean; epitaph?: string;
  textCache: Record<string, string>;   // AI-written text by action number. Cosmetic only: the engine never reads it.
  playMonths: number;
  actions: number;
}

export const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
export const yearOf = (t: number) => Math.floor(t / 12);
export const monthOf = (t: number) => (t % 12) + 1;
export const ageYears = (s: GameState) => Math.floor(s.char.ageMonths / 12);
export const npcAge = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
const SEASON = ['deep winter', 'late winter', 'early spring', 'spring', 'late spring', 'early summer', 'summer', 'late summer', 'early autumn', 'autumn', 'late autumn', 'early winter'];
export const seasonOf = (t: number) => SEASON[t % 12];
/** The date as a villager would say it. */
export function dateText(t: number) { return `Year ${yearOf(t)} of the dynasty, ${seasonOf(t)}`; }

export function emptyState(seed: number): GameState {
  return {
    schema: SCHEMA, id: `life-${seed.toString(36)}`, seed, rng: seed >>> 0, mode: 'mortal', t: 0,
    char: {
      name: '', sex: 'male', birthplace: 'Ashen Reed Village', background: '',
      ageMonths: 0, lifespan: 65, health: 40, maxHealth: 40, injuredMonths: 0,
      realm: 'mortal', stage: 0, qi: 0, toxicity: 0, coins: 0, stones: 0, herbs: [], items: [], container: 'bundle', manual: null, cracks: 0, meridians: 0, pills: {}, taint: 0, fires: 0, arts: [], scrolls: [], studying: null, talismans: {}, beast: null, core: 0,
      stats: { comprehension: 50, constitution: 50, daoHeart: 50, luck: 50, sense: 50 },
      martial: 0, learning: 0, roots: { kind: 'none', purity: {} }, rootTested: false, karma: 0,
    },
    npcs: {}, location: 'village', scene: { id: 'create.name' }, log: [], chronicle: [], flags: {}, cooldowns: {},
    knowledge: emptyKnowledge(),
    world: { testT: 0, testHeld: false, villageBurned: false, events: [], ruinsT: 0, ruinsUntil: 0, eye: null },
    sect: null, combat: null, enemies: [], careers: {},
    dead: false, textCache: {}, playMonths: 0, actions: 0,
  };
}

export const MAX_LOG = 400;
export function say(s: GameState, t: string, k: LineKind = 'narr', img?: string) {
  const line: Line = { k, t, a: s.actions };
  if (img) line.img = img;
  s.log.push(line);
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}
export function chronicle(s: GameState, text: string) { s.chronicle.push({ t: s.t, age: ageYears(s), text, where: s.location }); }
