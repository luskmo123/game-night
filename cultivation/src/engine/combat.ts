// Fights (CLAUDE.md §7): text, turn by turn. The realm gap is brutal: one layer is a fight, three is
// a beating, a step above is death. Fleeing is a first-class choice, and usually the right one.
// The fight itself lives in s.combat (JSON-safe). What a foe is and what happens afterwards lives in
// FOES, defined next to the events that start each fight (like defineEvent).
import { petOf, lineOf, petGrow } from '../data/pets';
import { petDies } from '../data/scenes/pets';
import { anchorBoost, palaceCount } from './palaces';
import { say, chronicle, type GameState, type CombatState } from './state';
import { rand, chance, pick, randInt } from './rng';
import { goto, die, check, npcDies } from './core';
import { learnHere, knowsTerm } from './knowledge';
import { crack, layerOf, inFoundation, inCore } from './cultivation';
import { remembered } from './enemies';
import { TALISMANS } from '../data/talismans';
import { ARTS, type ArtKind } from '../data/arts';
import { gearStats, giveGear, lootTable, GEAR } from '../data/gear';

export type FightEnd = 'killed' | 'spared' | 'robbed' | 'won' | 'foeFled' | 'fled' | 'talked' | 'lost';
export interface FoeDef {
  id: string;
  name: string;                                    // as the character would call it ("the grey wolf", "the man at the ferry")
  kind: 'beast' | 'mortal' | 'cultivator';
  power: number; hp: number; speed: number;        // see playerPower() for the scale
  layer?: number;                                  // for cultivators: how deep they are (for the sense read)
  lethal: boolean;                                 // losing means dying (beasts, killers) or only being beaten and robbed
  human: boolean;                                  // a beaten human can be killed, spared or robbed
  fleesAt?: number;                                // fraction of hp at which it runs
  talk?: 'bribe' | 'plead';                        // what talking can do
  bribe?: number;                                  // copper it takes
  trick: string;                                   // the dirty-trick choice, in words that fit the place
  hits: string[]; misses: string[];                // its blows
  deathCause: string;
  img?: string;                                    // a picture shown when the fight starts
  avenger?: string;                                // who comes for you if you kill this one (a human with people)
  end: (s: GameState, how: FightEnd, data: Record<string, any>) => void;   // must move the scene on; data = startFight's data
}
export const FOES: Record<string, FoeDef> = {};
export function defineFoe(f: FoeDef) { FOES[f.id] = f; return f; }

/** A cultivator of a given layer, on the same scale as the player. */
export const cultivatorStats = (layer: number) => ({ power: 45 + layer * 10, hp: 40 + layer * 5, speed: 40 + layer * 6, layer });
/** Someone in Foundation: a different order of being. */
export const foundationStats = (stage: number, fires = 2) => ({ power: 230 + stage * 30 + fires * 25, hp: 160 + stage * 25, speed: 140 + stage * 10, layer: 16 + stage });
/** The strongest mastered art of a kind (0 if none). */
export const art = (s: GameState, kind: ArtKind) => Math.max(0, ...s.char.arts.map(id => ARTS[id]).filter(a => a?.kind === kind).map(a => a.power * anchorBoost(s, `art:${a.id}`)));   // an art in a palace hits half again as hard

// ---------- the player's side ----------
export function playerPower(s: GameState) {
  const c = s.char, layer = layerOf(s);
  let p = inCore(s) && (c.soul || 0) >= 1 ? 1400 + (c.soul || 1) * 200 + c.core * 50 + palaceCount(s) * 70 + c.martial * 0.15
    : inCore(s) ? 600 + c.core * 40 + c.stage * 60 + palaceCount(s) * 60 + c.martial * 0.15
    : inFoundation(s) ? 230 + c.stage * 30 + c.fires * 25 + Math.max(0, (c.orifices ?? 0) - (c.firesLit ?? c.fires) * 30) * 0.5 + c.martial * 0.15
    : layer > 0 ? 45 + layer * 10 + c.martial * 0.15 : 8 + c.martial * 0.45 + (c.stats.constitution - 50) * 0.15;
  p -= (c.meridians || 0) * 5;
  if (c.injuredMonths > 0) p *= 0.85;
  if (s.combat?.burning) p *= 1.7;
  return (Math.max(4, p)) * powerBonus(s);
}
/** Things that carry over every fight: a flying sword (Chiyuan), the Xuanqiong title. */
export const powerBonus = (s: GameState) => (1 + gearStats(s).power) * (s.flags.titleHolder ? 1.3 : 1);   // what you wear, and the title
export const playerSpeed = (s: GameState) => (20 + s.char.martial * 0.3 + s.char.stats.sense * 0.1 + layerOf(s) * 6 + (inCore(s) ? 160 + s.char.stage * 15 : inFoundation(s) ? 60 + s.char.stage * 10 : 0)) * (1 + gearStats(s).speed) * scoutK(s);
/** A hawk flying ahead: you see trouble sooner, and run better. */
const scoutK = (s: GameState) => (s.char.beast && petOf(s) && lineOf(s.char.beast).ability === 'scout' ? 1.15 + 0.1 * (s.char.beast.stage || 0) : 1);
const qiWord = (s: GameState) => (knowsTerm(s, 'qi') ? 'qi' : 'the cold');

function damage(s: GameState, atk: number, def: number) {
  const gap = Math.max(0.08, Math.min(8, Math.pow(atk / def, 1.3)));
  return Math.max(1, Math.round((4 + atk * 0.15) * gap * (0.75 + rand(s) * 0.5)));
}
const hitChance = (mine: number, theirs: number) => Math.max(0.2, Math.min(0.92, 0.72 + (mine - theirs) / 120));

/** What the character can tell about the foe before the first blow. The warning sign (CLAUDE.md §13). */
export function readFoe(s: GameState, f: FoeDef, power: number) {
  const r = power / playerPower(s);
  const gap = r < 0.6 ? 'weaker than you' : r < 0.9 ? 'a little weaker than you' : r < 1.15 ? 'about your equal' : r < 1.6 ? 'stronger than you'
    : r < 2.5 ? 'much stronger than you. Running would be sensible' : 'not something you can fight. If you stay, you die';
  if (f.kind !== 'cultivator') return `It is ${gap}.`;
  const me = layerOf(s);
  if (!me) return `You cannot tell what this is. Only that the air around it is wrong, and that it is ${gap}.`;
  if (knowsTerm(s, 'Qi Refining') && f.layer && check(s, s.char.stats.sense, 45 + f.layer * 3)) {
    const guess = Math.max(1, f.layer + (s.char.stats.sense >= 70 ? 0 : randInt(s, -1, 1)));
    return `You let your senses brush against it. Qi Refining, layer ${guess}${s.char.stats.sense >= 70 ? '' : ', or near it'}. It is ${gap}.`;
  }
  return `Its ${qiWord(s)} is unclear to you, like a shape under water. It is ${gap}.`;
}

// ---------- starting and ending ----------
export function startFight(s: GameState, foeId: string, opts: { npcId?: string; name?: string; power?: number; hp?: number; hurt?: number; speed?: number; layer?: number; data?: Record<string, any> } = {}) {
  const f = FOES[foeId];
  if (!f) throw new Error(`Unknown foe ${foeId}`);
  const power = opts.power ?? f.power, hp = opts.hp ?? f.hp;
  s.combat = {
    foe: foeId, name: opts.name || f.name, hp: Math.max(1, Math.round(hp * (1 - (opts.hurt || 0)))), maxHp: hp, power, speed: opts.speed ?? f.speed,
    round: 1, footing: 0, stunned: 0, tricked: false, burning: false, scared: false,
    startHealth: s.char.health, playerPower: playerPower(s), npcId: opts.npcId, data: { ...(opts.data || {}), layer: opts.layer ?? f.layer },
  };
  say(s, readFoe(s, { ...f, layer: opts.layer ?? f.layer }, power), 'sys', f.img);
  goto(s, 'fight');
}
const foeOf = (s: GameState) => FOES[s.combat!.foe];
const foeState = (c: CombatState) => { const r = c.hp / c.maxHp; return r > 0.8 ? 'unhurt' : r > 0.55 ? 'bleeding' : r > 0.3 ? 'badly hurt' : 'barely standing'; };

function finish(s: GameState, how: FightEnd) {
  const c = s.combat!, f = foeOf(s);
  const real = c.power >= c.playerPower * 0.9 || s.char.health < s.char.maxHealth * 0.35;
  if (c.power >= c.playerPower * 1.5) learnHere(s, 'danger.realm_gap', 'experience');
  s.combat = null;
  if (s.dead) return;
  // a fight together: the bond, the growth, and what the weasel finds
  if (s.char.beast && (how === 'won' || how === 'killed' || how === 'robbed') && petOf(s)) {
    const b = s.char.beast; b.bond = Math.min(100, (b.bond ?? 60) + 1);
    if (lineOf(b).ability === 'thief' && chance(s, 0.5)) { const st = 1 + Math.floor(rand(s) * 4 * ((b.stage || 0) + 1)); s.char.stones += st; say(s, `${b.name} comes back from the body with something in its mouth: ${st} warm white stones.`); }
    const k = petGrow(s, 5); if (k) { say(s, `After the fight ${b.name} sleeps for three days, and wakes a ${k}.`, 'warm'); chronicle(s, `${b.name} grew into a ${k}.`); }
  }
  if (real && how !== 'talked') crack(s, 'Later, in the dark, your hands still shaking, you notice the wall inside you has a seam in it that was not there this morning. Fear did that.');
  f.end(s, how, c.data || {});
}

function lose(s: GameState) {
  const f = foeOf(s);
  // the fox knows a way out
  if (s.char.beast && petOf(s) && lineOf(s.char.beast).ability === 'trick' && chance(s, 0.7)) {
    s.char.health = 1; say(s, `${s.char.beast.name} is at your sleeve, pulling. You follow it, half-blind, by ways you would never have found. Behind you, nothing follows.`, 'warm');
    finish(s, 'fled'); return;
  }
  if (f.lethal) {
    const fight = s.combat; s.combat = null; die(s, f.deathCause, `${pick(s, f.hits).replace(/\.$/, '')}. You do not get up.`);
    if (s.dead) return;
    s.combat = fight;   // a spare infant took it: the fight ends as a loss, not a death
  }
  s.char.health = 1; s.char.injuredMonths = Math.max(s.char.injuredMonths, 4);
  say(s, 'You are on the ground and cannot get up. The rest happens to you.', 'death');
  finish(s, 'lost');
}

/** The foe's half of a round. Returns true if the fight ended. */
function foeTurn(s: GameState, guarding = false): boolean {
  const c = s.combat!, f = foeOf(s);
  if (c.stunned > 0) { c.stunned -= 1; return false; }
  if (f.fleesAt && c.hp / c.maxHp <= f.fleesAt) { say(s, f.kind === 'beast' ? 'It turns and is gone into the trees, leaving a trail of blood.' : `${cap(c.name)} backs away, then runs.`); finish(s, 'foeFled'); return true; }
  if (!chance(s, hitChance(c.speed, playerSpeed(s)))) { say(s, pick(s, f.misses)); return false; }
  let d = damage(s, c.power, playerPower(s));
  // your companion: some take the blow for you, all can be hit, and can die
  const pet = s.char.beast ? petOf(s) : null;
  if (pet) {
    const ab = lineOf(pet).ability;
    if (chance(s, ab === 'standin' || ab === 'decoy' ? 0.45 : 0.2)) {
      pet.hp = (pet.hp ?? 1) - Math.ceil(d * 0.8);
      say(s, `It goes for ${pet.name} instead.`);
      if (pet.hp <= 0) petDies(s, ['corpse', 'puppet'].includes(pet.line || '') ? `${pet.name} comes apart, and does not get up again.` : `${pet.name} does not get up. You know before you reach it.`, 'killed in a fight');
      return false;
    }
    if (ab === 'shield') d = Math.ceil(d * (1 - [0.1, 0.15, 0.25][pet.stage || 0]));
  }
  if (guarding) d = Math.ceil(d * 0.45 * (1 - art(s, 'guard')));
  else d = Math.ceil(d * (1 - art(s, 'guard') / 3));
  d = Math.ceil(d * (1 - gearStats(s).guard));   // what you are wearing
  say(s, `${pick(s, f.hits)}${guarding ? ' Your guard takes the worst of it.' : ''}`);
  s.char.health = Math.max(0, s.char.health - d);
  s.char.injuredMonths = Math.max(s.char.injuredMonths, Math.ceil(d / 6));
  if (s.char.health <= 0) { lose(s); return true; }
  return false;
}

function after(s: GameState) {
  if (!s.combat || s.dead) return;
  const c = s.combat;
  c.round += 1;
  say(s, `${cap(c.name)}: ${foeState(c)}. You: ${s.char.health} of ${s.char.maxHealth}.`, 'sys');
}
/** The foe goes down. Beasts die; people are at your mercy. */
function foeDown(s: GameState) {
  const f = foeOf(s);
  if (f.human) { say(s, `${cap(s.combat!.name)} is on the ground and not getting up.`); goto(s, 'fight.mercy'); return; }
  finish(s, 'won');
}

// ---------- the player's choices ----------
export function strike(s: GameState) {
  const c = s.combat!;
  if (chance(s, hitChance(playerSpeed(s) + (c.stunned ? 40 : 0), c.speed))) {
    const d = Math.round(damage(s, playerPower(s), c.power) * (1 + c.footing) * (1 + art(s, 'strike')));
    c.hp -= d; c.footing = 0;
    if (s.char.beast && c.hp > d) {
      const b = s.char.beast, ab = petOf(s) ? lineOf(b).ability : '';
      const k = (ab === 'hunter' ? 1.4 : 1) * (ab === 'deep' && ['wuya', 'isles'].includes(s.location) ? 1.5 : 1) * (ab === 'devour' ? 1 + 0.15 * ((b.stage || 0) + 1) : 1);
      const bd = Math.round(damage(s, b.power, c.power) * 0.6 * k); c.hp -= bd;
      say(s, ab === 'lightning' ? `Your ${b.kind} strikes, and lightning goes with it.` : ab === 'devour' ? `Your ${b.kind} covers it, and eats.` : `Your ${b.kind} goes for it at the same moment.`);
      if (ab === 'lightning' && chance(s, 0.1 + 0.08 * (b.stage || 0))) c.stunned = Math.max(c.stunned, 1);
    }
    say(s, layerOf(s) ? pick(s, [`You put ${qiWord(s)} into your fist and hit. Something gives.`, 'You strike, and the cold goes out with the blow.', 'You hit it where it is soft.'])
      : pick(s, ['You hit it as hard as you can.', 'You land one. It is not enough. It is something.', 'Your blow lands.']));
    if (c.hp <= 0) { foeDown(s); return; }
  } else { c.footing = 0; say(s, pick(s, ['You miss.', 'It is not where you struck.', 'You swing at air.'])); }
  if (!foeTurn(s)) after(s);
}
export function guard(s: GameState) {
  const c = s.combat!;
  say(s, 'You keep your guard up and watch how it moves.');
  c.footing = Math.min(0.8, c.footing + 0.4);
  if (!foeTurn(s, true)) after(s);
}
export function trick(s: GameState) {
  const c = s.combat!; c.tricked = true;
  if (check(s, s.char.stats.sense + s.char.stats.luck / 2 + (layerOf(s) ? 10 : 0), 55 + (c.data?.layer || 0) * 4)) {
    c.stunned = 1; say(s, 'It works. For one breath, it cannot see you.');
  } else say(s, 'It does not work. It was ready for that.');
  if (!foeTurn(s)) after(s);
}
export function flee(s: GameState) {
  const c = s.combat!, f = foeOf(s);
  const p = Math.max(0.05, Math.min(0.92, 0.55 * Math.pow(playerSpeed(s) / c.speed, 1.2) + art(s, 'flee') + (c.round === 1 ? 0.2 : 0) + (c.stunned ? 0.3 : 0) + (f.kind === 'beast' ? -0.05 : 0)));
  if (chance(s, p)) { say(s, pick(s, ['You run. You do not look back until your lungs give out.', 'You run, and keep running, and it does not follow far.', 'You are gone before it understands you are going.'])); finish(s, 'fled'); return; }
  say(s, 'You turn to run. It is faster than you.');
  if (!foeTurn(s)) after(s);
}
export function talk(s: GameState) {
  const c = s.combat!, f = foeOf(s);
  if (f.talk === 'bribe') {
    const want = f.bribe || 20;
    if (s.char.coins >= want) { s.char.coins -= want; say(s, `You hold out ${want} copper. ${cap(c.name)} takes it and looks at you a moment longer than you like. Then the moment is over.`); finish(s, 'talked'); return; }
    say(s, 'You hold out what you have. It is not enough, and now they know it.');
  } else if (f.talk === 'plead') {
    if (check(s, s.char.stats.daoHeart / 2 + s.char.stats.luck / 2, 50 + (c.hp / c.maxHp) * 10)) {
      say(s, 'You kneel and put everything you own on the ground in front of you. It looks at it, and at you, and decides you are not worth the effort of killing.');
      s.char.coins = 0; s.char.stones = 0; s.char.herbs = []; s.char.pills = {};
      finish(s, 'talked'); return;
    }
    say(s, 'You kneel. It does not care.');
  }
  if (!foeTurn(s)) after(s);
}
/** A spirit strike (Bell Tremor): it goes into the head, past the body's strength. Once per fight. */
export function soulStrike(s: GameState) {
  const c = s.combat!; c.data = { ...(c.data || {}), soul: true };
  const f = foeOf(s);
  if (f.kind === 'beast' && f.id !== 'looseSoul') say(s, 'You ring your spirit into its head. There is not much in there to ring. It shakes itself and comes on.');
  else {
    const d = Math.round((6 + s.char.stats.sense * 0.5 + layerOf(s) * 3) * Math.max(0.4, Math.min(2, (s.char.stats.sense + layerOf(s) * 8) / (c.power * 0.6))));
    c.hp -= d; c.stunned = Math.max(c.stunned, 1);
    say(s, 'You ring your spirit like a bell, into its head. It staggers as if struck from inside.');
    if (c.hp <= 0) { foeDown(s); return; }
  }
  if (!foeTurn(s)) after(s);
}
/** A one-use talisman (data/talismans.ts). */
export function useTalisman(s: GameState, id: string) {
  const c = s.combat!, t = TALISMANS[id];
  s.char.talismans[id] = Math.max(0, (s.char.talismans[id] || 0) - 1);
  const fakes = s.flags.fakeTal || {};
  if (fakes[id] > 0 && rand(s) < fakes[id] / ((s.char.talismans[id] || 0) + fakes[id])) {
    fakes[id] -= 1; s.flags.fakeTal = fakes;
    say(s, 'You tear the paper. It is only paper. Somewhere in Black Marsh, a stall-keeper is laughing.');
    if (!foeTurn(s)) after(s); return;
  }
  say(s, t.line);
  if (t.kind === 'stun') { c.stunned = Math.max(c.stunned, 1); if (!foeTurn(s)) after(s); return; }
  if (t.kind === 'escape') { finish(s, 'fled'); return; }
  if (t.kind === 'fire') { c.hp -= Math.round(damage(s, Math.max(playerPower(s), t.power), c.power) * 1.5); if (c.hp <= 0) { foeDown(s); return; } }
  if (t.kind === 'shield') { c.footing = Math.min(0.8, c.footing + 0.4); if (!foeTurn(s, true)) after(s); return; }
  if (!foeTurn(s)) after(s);
}
export function burn(s: GameState) {
  const c = s.combat!, years = randInt(s, 2, 5);
  c.burning = true; s.char.lifespan = Math.max(1, s.char.lifespan - years);
  s.char.health = Math.max(1, s.char.health - 5);
  say(s, `You stop guarding ${qiWord(s)} and set it on fire, all of it, through the blood instead of the paths. It feels like being skinned from the inside. Somewhere far off, years of your life go up like dry grass.`, 'death');
  learnHere(s, 'cult.blood_burning', 'experience');
  chronicle(s, 'Burned years of life in a fight.');
  if (!foeTurn(s)) after(s);
}

// ---------- after a human foe goes down ----------
export function mercy(s: GameState, how: 'killed' | 'spared' | 'robbed') {
  const c = s.combat!, f = foeOf(s);
  const layer = Math.max(1, c.data?.layer || Math.round((c.power - 45) / 10));
  if (how === 'killed') {
    s.char.karma += 1;
    if (c.npcId && s.npcs[c.npcId]) npcDies(s, s.npcs[c.npcId], 'Killed by you');
    chronicle(s, `Killed ${c.name}.`);
    if (f.avenger) remembered(s, { id: `avenge:${f.id}:${s.t}`, name: f.avenger, why: `you killed ${c.name}`, grudge: true, layer: layer + 2, growth: 1.5 });
  }
  // a dead or robbed cultivator's storage pouch is better than a bundle
  if ((how === 'killed' || how === 'robbed') && f.kind === 'cultivator' && !['pouch', 'ring'].includes(s.char.container || '') && (layerOf(s) >= 1 || inFoundation(s) || inCore(s)) && chance(s, 0.35)) {
    s.char.container = 'pouch';
    say(s, 'At their belt, a small grey storage pouch. It opens to your qi now that its owner\'s is gone. You tip your own things into it.', 'warm', 'item-pouch');
  }
  // what they were carrying
  if ((how === 'killed' || how === 'robbed') && f.kind === 'cultivator' && chance(s, 0.25)) { const g = pick(s, lootTable(layer)); giveGear(s, g); say(s, `Among their things: ${GEAR[g].name}. You take it.`); }
  if (how === 'robbed') { s.char.karma += 0.5; if (f.kind === 'cultivator') remembered(s, { id: `robbed:${f.id}:${s.t}`, name: c.name, why: 'you beat them and took everything they carried', grudge: true, layer, growth: 1.2 }); }
  // the spared: some never forgive the humiliation, some never forget the mercy
  if (how === 'spared' && f.kind === 'cultivator') remembered(s, { id: `spared:${f.id}:${s.t}`, name: c.name, why: 'you had them on the ground and walked away', grudge: rand(s) < 0.5, layer, growth: 1.3 });
  finish(s, how);
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
export { cap };
