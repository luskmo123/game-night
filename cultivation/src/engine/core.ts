// The scene machine. Every situation is a scene with 3–7 choices (NPCS_AND_CHOICES B1).
// act(state, choiceId) → new state. Pure: it clones, never touches the DOM.
import { keepOthers } from '../data/pets';
import { assignCultivation } from './world';
import { hearWords, overhear } from './words';
import { attireOf } from '../data/attire';
import { markVisit } from '../data/places';
import { clone, say, chronicle, ageYears, type GameState, type Npc, type Sex, type StatKey } from './state';
import { rand, pick } from './rng';
import { withAction } from './knowledge';
import { SURNAMES, MALE, FEMALE } from '../data/names';
import { faceFor, faceOf, CLIMBERS } from '../data/portraits';
import { ROLES } from '../data/roles';
import { inTick } from './knowledge';
import { echoIn, feltWord } from './echoes';
import { notePeak } from './peak';

export type Style = 'force' | 'ruthless' | 'mercy' | 'deceive' | 'bargain' | 'observe' | 'withdraw' | 'special' | 'plain';
export const STYLE_ICON: Record<Style, string> = { force: '⚔', ruthless: '🗡', mercy: '🕊', deceive: '🎭', bargain: '💰', observe: '👁', withdraw: '🏃', special: '🔮', plain: '' };

export interface ChoiceDef {
  id: string;
  text: string | ((s: GameState) => string);
  style?: Style;
  hint?: string | ((s: GameState) => string);      // italic risk hint, only what the character would know
  to?: string;                                      // a road: the place it leads (the map shows it there instead of in the list; update 052)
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
export interface ChoiceView { id: string; text: string; style: Style; hint?: string; locked?: string; to?: string }

export const SCENES: Record<string, Scene> = {};
export function defineScene(sc: Scene) { SCENES[sc.id] = sc; return sc; }
/** Choices every place's own hub scene offers on top of its own (update 055: letting time pass). Set by data/scenes/flow.ts,
 *  which knows which scene is a place's hub; the engine only asks. */
export const HUB_EXTRAS: { isHub: (s: GameState) => boolean; choices: ChoiceDef[] } = { isHub: () => false, choices: [] };
const sceneChoices = (s: GameState, sc: Scene): ChoiceDef[] => (HUB_EXTRAS.isHub(s) ? [...sc.choices(s), ...HUB_EXTRAS.choices] : sc.choices(s));

export function goto(s: GameState, id: string, data?: Record<string, any>) {
  if (!SCENES[id]) throw new Error(`Unknown scene ${id}`);
  s.scene = data ? { id, data } : { id };
  SCENES[id].enter?.(s);
}

export function choicesOf(s: GameState): ChoiceView[] {
  const sc = SCENES[s.scene.id];
  if (!sc) return [];
  return sceneChoices(s, sc).filter(c => !c.show || c.show(s)).map(c => {
    const locked = c.req ? c.req(s) : null;
    return { id: c.id, text: typeof c.text === 'function' ? c.text(s) : c.text, style: c.style || 'plain', hint: typeof c.hint === 'function' ? c.hint(s) : c.hint, locked: locked || undefined, to: c.to };
  });
}

/** Apply one player choice. Returns a NEW state, or throws on an invalid choice. */
export function act(state: GameState, choiceId: string, input?: string): GameState {
  const s = clone(state);
  const sc = SCENES[s.scene.id];
  if (!sc) throw new Error(`Unknown scene ${s.scene.id}`);
  const c = sceneChoices(s, sc).find(x => x.id === choiceId && (!x.show || x.show(s)));
  if (!c) throw new Error(`No choice ${choiceId} in ${s.scene.id}`);
  const locked = c.req ? c.req(s) : null;
  if (locked) throw new Error(`Locked: ${locked}`);
  const label = typeof c.text === 'function' ? c.text(s) : c.text;
  if (!sc.input) say(s, label, 'choice');
  s.actions += 1;
  // every choice is a player action: knowledge learned inside it records this action id
  const metBefore = new Set(Object.values(s.npcs).filter(n => n.met).map(n => n.id)), wasAt = s.location;
  withAction(`${s.scene.id}:${c.id}#${s.actions}`, () => c.run(s, input));
  // the body died, but a Nascent Soul does not die with it (data/scenes/soul.ts)
  if (s.dead && s.flags.soulFlight) { const cause = s.flags.soulFlight; delete s.flags.soulFlight; s.dead = false; s.combat = null; s.char.health = 1; withAction(`soul:flee#${s.actions}`, () => goto(s, 'ns.flee', { cause })); }
  if (!s.dead) notePeak(s);   // how far this life has climbed, and how old it was (the leaderboard, engine/peak.ts)
  markVisit(s, wasAt);   // the places this life has been (data/places.ts)
  if (keepOthers(state, s)) say(s, `${state.char.beast!.name} goes to wait with the others. ${s.char.beast!.name} walks with you now.`, 'sys');
  overhear(s); hearWords(s);   // words you heard and do not know (engine/words.ts)
  // first meetings: the face of anyone who has a portrait
  // first meetings: their face. Meeting someone again after their face has changed: the new face.
  const written = s.log.filter(l => l.a === s.actions).map(l => l.t).join(' ');
  for (const n of Object.values(s.npcs)) {
    if (!n.met || !n.alive) continue;
    const now = faceOf(s, n);
    if (!metBefore.has(n.id)) { say(s, n.name, 'portrait', now); say(s, attireOf(s, n), 'sys'); n.seenFace = now; knownBefore(s, n); }
    else if (!n.seenFace) n.seenFace = now;
    else if (now !== n.seenFace && written.includes(n.name)) { say(s, `${n.name}, changed`, 'portrait', now); n.seenFace = now; }
  }
  return s;
}

/** Faces From Before (step 2d, engine/echoes.ts): someone the soul knew well, met for the first time in this life.
 *  You know them; they do not know you. Family only when the soul came back as the same child (another cradle's family
 *  are other people). Nothing changes in them: the dice are new, and who they become this time is up to this life. */
function knownBefore(s: GameState, n: Npc) {
  const f = echoIn(s)?.faces?.[n.id];
  if (!f || (f.family && !s.flags.asBefore) || (!f.family && n.family)) return;
  ((s.flags.recognised ||= []) as string[]).push(n.id);
  say(s, `You know this face. In another life, ${n.name} ${feltWord(f.opinion)}. ${f.opinion >= 30 ? 'They look at you the way you look at a stranger. It hurts more than you expected.' : 'They look at you the way you look at a stranger. Your hand has already closed into a fist.'}`, f.opinion >= 30 ? 'warm' : 'death');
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
const PLACE_LIKE = ['Mo Ling', 'Great Heng', 'Qing Li', 'Jiang Yue'];
export function makeName(s: GameState, sex: Sex, surname?: string) {
  const sur = surname || pick(s, SURNAMES);
  const given = () => `${pick(s, sex === 'male' ? MALE : FEMALE)}${rand(s) < 0.35 ? pick(s, sex === 'male' ? MALE : FEMALE).toLowerCase() : ''}`;
  let name = `${sur} ${given()}`;
  for (let i = 0; i < 5 && PLACE_LIKE.includes(name); i++) name = `${sur} ${given()}`;   // a person should not share a name with a country
  return name;
}
/** A name nobody else in this life already has: two people with one name confuse the living with the dead. */
export function freshName(s: GameState, sex: Sex, surname?: string) { const taken = new Set([...Object.values(s.npcs).map(n => n.name), s.char?.name]); let nm = makeName(s, sex, surname); for (let i = 0; i < 20 && taken.has(nm); i++) nm = makeName(s, sex, surname); return nm; }
export function addNpc(s: GameState, role: string, sex: Sex, ageYearsNow: number, trait: string, family: boolean, name?: string, id?: string, place?: string): Npc {
  const n: Npc = {
    id: id || `${role}-${Object.keys(s.npcs).length}`, name: name || freshName(s, sex), sex, role,
    bornT: s.t - ageYearsNow * 12 - Math.floor(rand(s) * 12), lifespan: 55 + Math.floor(rand(s) * 20), alive: true,
    opinion: family ? 40 : 0, fear: 0, memories: [], trait, family,
    met: family, place: place || s.location, knows: {},
  };
  const face = faceFor(n.id); if (face) n.face = face;
  const climb = CLIMBERS[n.id]; if (climb) { n.layer = climb[0]; n.growth = climb[1]; } else if (!family) assignCultivation(s, n);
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
/** Years an NPC can live: a mortal span, or what their realm gives (Qi Refining up to ~120, Foundation ~250, Core ~500, Soul ~1000). */
export const realmYears = (layer = 0) => layer >= 36 ? 1000 : layer >= 26 ? 500 : layer >= 16 ? 250 : layer >= 1 ? Math.round(70 + layer * 3.5) : 0;
export const livesTo = (n: Npc) => Math.max(n.lifespan, realmYears(n.layer || 0));
/** The afflictions of a body that holds qi: no fevers, no bad water. */
/** What a cultivator's life leaves in them (update 035). A mark is not an illness: it may become one, years later. */
export type { Mark } from '../data/atlas';
import type { Mark } from '../data/atlas';
export const MARK_ILL: Record<Mark, string> = {
  deviation: 'Qi deviation', wound: 'An old wound from a fight that never closed', demon: 'A heart demon',
  grey: 'Corruption from the grey', curse: 'A curse', corpse: 'Corpse poison',
};
export const QI_ILLS = [...Object.values(MARK_ILL), 'A breakthrough that went wrong'];
export function markNpc(n: Npc, m: Mark, w = 1) { const x = ((n as any).marks ||= {}) as Record<string, number>; x[m] = (x[m] || 0) + w; }
/** Old age, and a cultivator's end of years: neither can be cured. */
export const ENDS = /^(Old age|The end of their years)$/;
export function npcDies(s: GameState, n: Npc, cause: string, line?: string) {
  if (!n.alive) return;
  n.alive = false; n.deathT = s.t; n.deathCause = cause;
  // a death inside your own action is one you saw or caused; a death while time passes, you hear about later
  n.heard = !inTick() || !!line || n.family;
  if (line) say(s, line, 'death');
  if (n.family || n.opinion >= 40) chronicle(s, `${n.name} (${n.role}) died. ${cause}.`);
  succeed(s, n);
}
/** Someone who held a post is dead: the post passes on. The dead keep their own record under a new key. */
function succeed(s: GameState, n: Npc) {
  const role = ROLES[n.id];
  if (!role || s.npcs[n.id] !== n || s.world?.events?.includes('hollowBellFell') && n.place === 'hollowbell') return;
  const k = Object.keys(s.npcs).filter(id => id.startsWith(`${n.id}~`)).length + 1;
  const archive = `${n.id}~${k}`;
  const post = n.id;
  n.id = archive; s.npcs[archive] = n;
  const taken = new Set(Object.values(s.npcs).map(x => x.name));
  let next = role.successors[k - 1];
  if (!next || taken.has(next.name)) {
    const sex = rand(s) < 0.5 ? 'male' : 'female';
    let name = makeName(s, sex);
    for (let i = 0; i < 20 && taken.has(name); i++) name = makeName(s, sex);
    next = { name, sex, age: 40, trait: n.trait, note: `The new ${role.title.replace(/^the /, '')}.` };
  }
  const heir: Npc = {
    id: post, name: next.name, sex: next.sex, role: n.role, bornT: s.t - next.age * 12, lifespan: Math.max(next.age + 20, n.lifespan), alive: true,
    opinion: 0, fear: 0, memories: [], trait: next.trait, family: false, met: false, place: n.place, knows: {},
  };
  s.npcs[post] = heir;
  (s.flags.news ??= []).push({ post, dead: archive, note: next.note, place: n.place });
}
/** The living holder of a post, by name (for text). */
export const nameOf = (s: GameState, id: string, fallback = '') => s.npcs[id]?.name || fallback;

// ---------- death ----------
export function die(s: GameState, cause: string, line?: string) {
  if (s.dead) return;
  // one rescue per near-death (update 054): spare infants, the avatar, the marrow and the soul's flight do not stack.
  // Whatever saved you, nothing else will for ten years.
  const spent = s.t - (s.flags.savedT ?? -99999) < 120, rescue = () => { s.flags.savedT = s.t; };
  // a spare dao infant takes the blow, and is gone (update 034). Age and spent lifespan cannot be cheated this way.
  if (!spent && (s.char.infants || 0) > 0 && !/old age|lifespan/i.test(cause)) {
    rescue();
    s.char.infants! -= 1; s.char.health = Math.max(1, Math.round(s.char.maxHealth * 0.25)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 6);
    say(s, `It should have killed you. ${cause}. Instead, one of the small figures that sit inside you stands up, steps in front of it, and is gone. ${s.char.infants ? `${s.char.infants} left.` : 'That was the last one.'}`, 'death');
    chronicle(s, `Should have died at ${ageYears(s)} (${cause.toLowerCase()}). A spare infant died instead.`);
    return;
  }
  // an avatar (update 051): the body dies, and you open your eyes in the other one. It is used up; you are not.
  if (!spent && s.char.avatar && !/old age|lifespan|tribulation|wall/i.test(cause)) {
    rescue();
    const a = s.char.avatar; s.char.avatar = null; s.char.health = Math.max(1, Math.round(s.char.maxHealth * 0.4)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 12);
    say(s, `It should have killed you. ${cause}. It does kill the body. Far away, ${a.name} opens its eyes, and they are yours now, and there is only one of you again.`, 'death');
    chronicle(s, `My body died at ${ageYears(s)} (${cause.toLowerCase()}). I woke in my avatar.`);
    return;
  }
  // Jade Marrow (update 046): the marrow makes blood faster than it can be spilled; once in fifty years, a killing blow is not
  if (!spent && (s.char.body?.level || 0) >= 36 && !/old age|lifespan|tribulation|soul|wall/i.test(cause) && s.t - (s.flags.marrowSaved ?? -9999) >= 600) {
    rescue();
    s.flags.marrowSaved = s.t; s.char.health = Math.max(1, Math.round(s.char.maxHealth * 0.1)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 12);
    say(s, `It should have killed you. ${cause}. You lie in what came out of you, and the marrow goes on making more, and more, until you can stand.`, 'death');
    chronicle(s, `Should have died at ${ageYears(s)} (${cause.toLowerCase()}). The marrow would not let it.`);
    return;
  }
  s.dead = true;
  s.char.health = 0;
  s.flags.deathCause = cause;   // what ended it, for the reckoning (update 057)
  say(s, line || `You die. ${cause}.`, 'death');
  // a Nascent Soul leaves the dying body (unless age or heaven itself ended it); act() lets it flee afterwards
  if (!spent && (s.char.soul || 0) >= 1 && !/old age|lifespan|tribulation|soul/i.test(cause)) { rescue(); s.flags.soulFlight = cause; return; }
  chronicle(s, `Died at ${ageYears(s)}. ${cause}.`);
  if (s.flags.bodyPromised) { say(s, 'Three days later, a cheerful woman with stitches across her throat comes for the body, as promised. It walks home with her.', 'death'); chronicle(s, 'The Corpse Court of Mo Ling collected the body, as promised.'); }
  if (s.flags.soulPromised) { say(s, 'Your soul does not get far. Something tied to the back of it pulls, gently, west, and down into the rock under Mo Ling. Somebody there is pleased.', 'death'); chronicle(s, 'The Corpse Court collected the soul, as signed.'); }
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
