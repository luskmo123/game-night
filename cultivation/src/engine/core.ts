// The scene machine. Every situation is a scene with 3–7 choices (NPCS_AND_CHOICES B1).
// act(state, choiceId) → new state. Pure: it clones, never touches the DOM.
import { clone, say, chronicle, ageYears, type GameState, type Npc, type Sex, type StatKey } from './state';
import { rand, pick } from './rng';
import { withAction } from './knowledge';
import { SURNAMES, MALE, FEMALE } from '../data/names';
import { portraitOf } from '../data/portraits';

export type Style = 'force' | 'ruthless' | 'mercy' | 'deceive' | 'bargain' | 'observe' | 'withdraw' | 'special' | 'plain';
export const STYLE_ICON: Record<Style, string> = { force: '⚔', ruthless: '🗡', mercy: '🕊', deceive: '🎭', bargain: '💰', observe: '👁', withdraw: '🏃', special: '🔮', plain: '' };

export interface ChoiceDef {
  id: string;
  text: string | ((s: GameState) => string);
  style?: Style;
  hint?: string;                                   // italic risk hint, only what the character would know
  show?: (s: GameState) => boolean;                // hidden entirely when false
  req?: (s: GameState) => string | null;           // null = available, otherwise the locked hint
  run: (s: GameState, input?: string) => void;
}
export interface Scene {
  id: string;
  enter?: (s: GameState) => void;                  // text printed when the scene starts
  input?: { label: string; placeholder: string; max: number };
  choices: (s: GameState) => ChoiceDef[];
}
export interface ChoiceView { id: string; text: string; style: Style; hint?: string; locked?: string }

export const SCENES: Record<string, Scene> = {};
export function defineScene(sc: Scene) { SCENES[sc.id] = sc; return sc; }

export function goto(s: GameState, id: string, data?: Record<string, any>) {
  if (!SCENES[id]) throw new Error(`Unknown scene ${id}`);
  s.scene = data ? { id, data } : { id };
  SCENES[id].enter?.(s);
}

export function choicesOf(s: GameState): ChoiceView[] {
  const sc = SCENES[s.scene.id];
  if (!sc) return [];
  return sc.choices(s).filter(c => !c.show || c.show(s)).map(c => {
    const locked = c.req ? c.req(s) : null;
    return { id: c.id, text: typeof c.text === 'function' ? c.text(s) : c.text, style: c.style || 'plain', hint: c.hint, locked: locked || undefined };
  });
}

/** Apply one player choice. Returns a NEW state, or throws on an invalid choice. */
export function act(state: GameState, choiceId: string, input?: string): GameState {
  const s = clone(state);
  const sc = SCENES[s.scene.id];
  if (!sc) throw new Error(`Unknown scene ${s.scene.id}`);
  const c = sc.choices(s).find(x => x.id === choiceId && (!x.show || x.show(s)));
  if (!c) throw new Error(`No choice ${choiceId} in ${s.scene.id}`);
  const locked = c.req ? c.req(s) : null;
  if (locked) throw new Error(`Locked: ${locked}`);
  const label = typeof c.text === 'function' ? c.text(s) : c.text;
  if (!sc.input) say(s, label, 'choice');
  s.actions += 1;
  // every choice is a player action: knowledge learned inside it records this action id
  const metBefore = new Set(Object.values(s.npcs).filter(n => n.met).map(n => n.id));
  withAction(`${s.scene.id}:${c.id}#${s.actions}`, () => c.run(s, input));
  // first meetings: the face of anyone who has a portrait
  for (const n of Object.values(s.npcs)) if (n.met && !metBefore.has(n.id) && portraitOf(n.id)) say(s, n.name, 'portrait', portraitOf(n.id)!);
  return s;
}

// ---------- checks ----------
/** Hidden check: higher value vs difficulty. 50 vs 50 is a coin flip; clamped to 5%..95%. */
export function check(s: GameState, value: number, difficulty: number) {
  const p = Math.max(0.05, Math.min(0.95, 0.5 + (value - difficulty) / 80));
  return rand(s) < p;
}
export const stat = (s: GameState, k: StatKey) => s.char.stats[k];
export function bump(s: GameState, k: StatKey, n: number) { s.char.stats[k] = Math.max(1, Math.min(100, s.char.stats[k] + n)); }
export function hurt(s: GameState, n: number, cause: string): boolean {
  s.char.health = Math.max(0, s.char.health - n);
  s.char.injuredMonths = Math.max(s.char.injuredMonths, Math.ceil(n / 4));
  if (s.char.health <= 0) { die(s, cause); return true; }
  return false;
}
export function coins(s: GameState, n: number) { s.char.coins = Math.max(0, s.char.coins + n); }

// ---------- people ----------
export function makeName(s: GameState, sex: Sex, surname?: string) {
  const sur = surname || pick(s, SURNAMES);
  return `${sur} ${pick(s, sex === 'male' ? MALE : FEMALE)}${rand(s) < 0.35 ? pick(s, sex === 'male' ? MALE : FEMALE).toLowerCase() : ''}`;
}
export function addNpc(s: GameState, role: string, sex: Sex, ageYearsNow: number, trait: string, family: boolean, name?: string, id?: string, place?: string): Npc {
  const n: Npc = {
    id: id || `${role}-${Object.keys(s.npcs).length}`, name: name || makeName(s, sex), sex, role,
    bornT: s.t - ageYearsNow * 12 - Math.floor(rand(s) * 12), lifespan: 55 + Math.floor(rand(s) * 20), alive: true,
    opinion: family ? 40 : 0, fear: 0, memories: [], trait, family,
    met: family, place: place || s.location, knows: {},
  };
  s.npcs[n.id] = n;
  return n;
}
export const npc = (s: GameState, id: string) => s.npcs[id];
export const living = (s: GameState, pred: (n: Npc) => boolean) => Object.values(s.npcs).filter(n => n.alive && pred(n));
export function meet(n: Npc | undefined) { if (n) n.met = true; return n; }
export function remember(s: GameState, n: Npc | undefined, text: string, opinion = 0, weight = 1) {
  if (!n) return;                      // someone this life never met
  n.met = true;
  n.memories.push({ t: s.t, text, weight });
  n.opinion = Math.max(-100, Math.min(100, n.opinion + opinion));
}
export function npcDies(s: GameState, n: Npc, cause: string, line?: string) {
  if (!n.alive) return;
  n.alive = false; n.deathT = s.t; n.deathCause = cause;
  if (line) say(s, line, 'death');
  if (n.family || n.opinion >= 40) chronicle(s, `${n.name} (${n.role}) died. ${cause}.`);
}

// ---------- death ----------
export function die(s: GameState, cause: string, line?: string) {
  if (s.dead) return;
  s.dead = true;
  s.char.health = 0;
  say(s, line || `You die. ${cause}.`, 'death');
  chronicle(s, `Died at ${ageYears(s)}. ${cause}.`);
  s.epitaph = epitaphFor(s, cause);
  s.scene = { id: 'death' };
}
function epitaphFor(s: GameState, cause: string) {
  const a = ageYears(s), c = s.char;
  const parts = [`${c.name}, of ${c.birthplace}.`, `Lived ${a} years.`];
  if (c.realm !== 'mortal') parts.push('Something cold had gathered below the navel.');
  parts.push(`${cause}.`);
  if (!s.chronicle.some(e => /married|child/i.test(e.text))) parts.push('No one burned incense.');
  return parts.join(' ');
}
