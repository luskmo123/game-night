// Cultivation (CLAUDE.md §6.2, §6.3): breathing the cold in, layer by layer, and the walls.
// Monthly gain = base × root × manual × place density × (poison, injury, torn meridians).
// Walls stand at layers 3, 6, 9 and 12. Sitting fills you to the wall and no further. A wall breaks only
// when you push against it, and pushing only works if something has cracked it first: a fight you barely
// survived, a death you watched, a thing you finally understood (each is a "crack", char.cracks).
// A failed push costs qi, blood, the meridians themselves, a layer, your mind, or your life.
import { ATLAS, ROAD_DENSITY } from '../data/atlas';
import { anchorBoost, palaceCount } from './palaces';
import { say, chronicle, ageYears, type GameState } from './state';
import { chance, rand, weighted, randInt } from './rng';
import { pass } from './time';
import { MONTH_HOOKS } from './hooks';
import { die, bump } from './core';
import { ROOT_INFO } from '../data/roots';
import { MANUALS } from '../data/manuals';
import { learnHere, isConfirmed, knowsTerm, knows } from './knowledge';
import { echoIn } from './echoes';

export const WALLS = [3, 6, 9, 12];
export const PEAK = 15;                                                          // the last layer of the first step
export const qiNeed = (layer: number) => Math.round(60 * Math.pow(layer, 1.12));  // qi to fill layer `layer` (balance pass: exponent was 1.2)
export const DENSITY: Record<string, number> = { ...Object.fromEntries(Object.entries(ATLAS).map(([id, p]) => [id, p.density])), road: ROAD_DENSITY };   // data/atlas.ts
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'];

export const inFoundation = (s: GameState) => s.char.realm === 'foundation';
export const inCore = (s: GameState) => s.char.realm === 'core';
/** Nascent Soul (update 021): the core shattered and a soul was born. Still realm 'core' to everything else. */
export const inSoul = (s: GameState) => inCore(s) && (s.char.soul || 0) >= 1;
/** Soul Forging (update 051): a soul tried five times, then forged in the Weeping Valley. Still a soul to everything else. */
export const inForging = (s: GameState) => inSoul(s) && (s.char.forged || 0) >= 1;
/** Qi Refining layer (0 for a mortal). Someone past Qi Refining counts as 15 here. */
export const layerOf = (s: GameState) => (s.char.realm === 'mortal' ? 0 : s.char.realm === 'qi' ? s.char.stage + 1 : PEAK);
/** Qi needed to fill each Foundation stage (early → mid → late → peak). */
export const FOUNDATION_NEED = [3000, 4500, 6500, 9000];
export const FOUNDATION_STAGES = ['early', 'middle', 'late', 'peak'];
/** Standing at a wall: full, and the next layer will not come by sitting. */
/** A wall inside a realm (update 050): between the middle and late stages of Foundation, and of the Golden Core. Above
 *  Qi Refining the climb was only waiting; now each realm has one place where sitting stops working. */
export const innerWall = (s: GameState) => (inForging(s) && s.char.forged === 2 && s.char.qi >= FORGE_NEED[2]) || (!inSoul(s) && s.char.stage === 1 && ((inFoundation(s) && s.char.qi >= FOUNDATION_NEED[1]) || (inCore(s) && s.char.qi >= CORE_NEED[1])));
export const atWall = (s: GameState) => { const l = layerOf(s); return (s.char.realm === 'qi' && WALLS.includes(l) && s.char.qi >= qiNeed(l + 1)) || innerWall(s); };
/** Which wall you stand at: a Qi Refining layer, or 'found' / 'core'. */
export const wallKey = (s: GameState) => (inForging(s) ? 'forge' : inCore(s) ? 'core' : inFoundation(s) ? 'found' : String(layerOf(s)));
export const atPeak = (s: GameState) => (inSoul(s) ? false : inCore(s) ? s.char.stage >= 3 && s.char.qi >= 60000 : inFoundation(s) ? s.char.stage >= 3 && s.char.qi >= FOUNDATION_NEED[3] : layerOf(s) >= PEAK);
/** Can try for Foundation: layer 13 or higher in Qi Refining. */
export const canEstablish = (s: GameState) => s.char.realm === 'qi' && layerOf(s) >= 13;
const layerName = (s: GameState, layer: number) => (knowsTerm(s, 'Qi Refining') ? `Qi Refining, layer ${layer}` : `the ${ORD[layer - 1] || `${layer}th`} layer`);

/** How far the root has faded (update 048): the genre's pattern. A root is the size of your bucket at the start; higher up,
 *  what you understand and how hard you hold on decide it. Full through Foundation, half in the Core, a quarter left in the Soul. */
export const rootFade = (s: GameState) => (inForging(s) ? 1 : inSoul(s) ? 0.75 : inCore(s) ? 0.5 : 0);
const ROOT_MIDDLE = 0.55;   // what a faded root tends to: a three-element root's speed
export function monthlyGain(s: GameState) {
  const c = s.char, m = c.manual ? MANUALS[c.manual] : null;
  if (!m || c.roots.kind === 'none') return 0;
  const f = rootFade(s);
  const root = ROOT_INFO[c.roots.kind].speed * (1 - f) + ROOT_MIDDLE * f;
  const mind = Math.max(0.5, 1 + f * ((c.stats.daoHeart - 50) / 100 + (c.stats.comprehension - 50) / 150));   // what replaces it
  const fit = m.element && c.roots.purity[m.element] ? 1.25 : 1;
  const poison = 1 - Math.min(0.6, c.toxicity / 160);
  const hurt = c.injuredMonths > 0 ? 0.5 : 1;
  const torn = Math.max(0.25, 1 - 0.15 * (c.meridians || 0));
  const grey = 1 - Math.min(0.4, c.taint / 250);
  const found = inForging(s) ? 9 * (1 + 0.08 * c.core) * (1 + 0.1 * (c.secrets?.length || 0)) : inSoul(s) ? 6 * (1 + 0.08 * c.core) : inCore(s) ? 4 * (1 + 0.08 * c.core) : inFoundation(s) ? 1.6 * (1 + 0.18 * c.fires) : 1;              // a Foundation body draws harder; each fire more
  const breath = 1 + 0.05 * Math.min(2, s.flags.gifts?.breath || 0);   // Steady Breath (update 058)
  return 70 * root * mind * m.grade * fit * anchorBoost(s, 'manual', 1.12) * (DENSITY[s.location] ?? 0.25) * poison * hurt * torn * grey * found * (0.7 + c.stats.comprehension / 160) * breath;
}

/** Sit and breathe for `months`. Must be called from a player action (it may teach things). */
export function cultivate(s: GameState, months: number, extra = 0) {
  breathe(s, months, extra);
  if (!s.dead) wallRemembered(s);
}
/** Echoes of the Dao (step 2d, engine/echoes.ts): a wall this soul broke in another life shows its first seam as soon
 *  as you reach it. Once per wall per life; never more than the first seam (the rest is still this life's work). */
export function wallRemembered(s: GameState) {
  const key = wallKey(s), done = (s.flags.wallEcho ||= []) as string[];
  if (!atWall(s) || s.char.cracks > 0 || done.includes(key) || !(echoIn(s)?.walls || []).includes(key)) return false;
  done.push(key);
  return crack(s, 'You have stood in front of this wall before, in a life you do not remember living. Your mind finds the seam before your eyes do.');
}
function breathe(s: GameState, months: number, extra: number) {
  const c = s.char;
  const gain = monthlyGain(s);
  if (!gain) { pass(s, months); say(s, 'You sit with your legs crossed and breathe the way the page says. Nothing gathers. Nothing comes.'); return; }
  const before = c.qi, wasWall = atWall(s);
  pass(s, months);
  if (s.dead) return;
  // the qi of this world carries the Skywarden's grey; the richer the air, the more of it (WORLD_BIBLE §3.7)
  addTaint(s, months * (DENSITY[s.location] ?? 0.25) * 0.035 * (inCore(s) ? 4 : inFoundation(s) ? 2.5 : 1) * (MANUALS[c.manual!]?.taint ?? 1));
  if (inSoul(s)) { sitSoul(s, gain * months + extra); return; }
  if (inCore(s)) { sitCore(s, gain * months + extra); return; }
  if (inFoundation(s)) { sitFoundation(s, gain * months + extra); return; }
  const first = !isConfirmed(s, 'cult.qi');
  if (first) {
    say(s, 'On the third night something answers. A thread of cold slides in with your breath and settles below your navel, and stays.');
    learnHere(s, 'cult.qi', 'experience');
  }
  let layer = layerOf(s);
  if (layer >= PEAK) { c.qi = qiNeed(PEAK); say(s, (c.pills.foundation || 0) > 0 ? 'Fifteen layers. There is nothing more to fill. Only the door, and the jade box in your sleeve.' : 'Fifteen layers. Above the last one there is no wall. There is a door, and you have nothing to open it with.'); learnHere(s, 'cult.qr_peak', 'experience'); return; }
  c.qi += gain * months + extra;
  if (wasWall) { c.qi = qiNeed(layer + 1); say(s, pick3(s, ['You sit. The cold has nowhere to go. It presses against the wall and goes back the way it came.', 'Months of breathing, and none of it stays. You are a full jar. Pouring more in only wets the table.', 'You sit until your knees go numb. The wall does not care how long you sit.'])); return; }
  let broke = 0;
  // fill layers until a wall stops you (a season can be enough for more than one low layer)
  while (c.qi >= qiNeed(layer + 1) && layer < PEAK) {
    if (WALLS.includes(layer)) {
      c.qi = qiNeed(layer + 1);
      say(s, 'You are full. The cold presses against something inside you that does not give. You push for a month. It does not give.');
      if (!isConfirmed(s, 'cult.bottleneck')) learnHere(s, 'cult.bottleneck', 'experience');
      break;
    }
    c.qi -= qiNeed(layer + 1);
    riseOne(s, layer);
    layer += 1; broke += 1;
  }
  if (!broke && !first && layer === 0) { const f = c.qi / qiNeed(1); say(s, f < 0.25 ? 'The cold below your navel is a thread. It is growing. Slowly. A quarter of the way to something, perhaps less.' : f < 0.5 ? 'The cold has a weight now. You can feel it when you breathe. Perhaps halfway to something.' : f < 0.8 ? 'The cold presses outward, as if it wants to go somewhere. Not long now.' : 'The cold is full and trembling. One more push, one more season.'); return; }
  if (!broke && !first && !atWall(s)) say(s, c.qi - before < qiNeed(layer + 1) / 20 ? 'Months go by. The cold below your navel grows by a hair, if it grows at all.' : 'The cold below your navel is thicker than it was. Not much. Enough to keep going.');
}

/** One layer gained (by sitting, or by breaking a wall). `from` is the layer you were at. */
function riseOne(s: GameState, from: number, wall = false) {
  const c = s.char;
  if (c.realm === 'mortal') { c.realm = 'qi'; c.stage = 0; } else c.stage += 1;
  const now = from + 1;
  c.maxHealth += 4; c.health = Math.min(c.maxHealth, c.health + 4);
  c.lifespan = Math.max(c.lifespan, Math.round(65 + now * 3.6));                 // hidden: the first step adds decades, slowly
  if (!wall) say(s, from === 0 ? 'Something gives way inside you, like a dam in spring. The cold floods out through paths you did not know you had. When you open your eyes, you can hear a beetle walking on the far wall.'
    : `Another layer fills. ${knowsTerm(s, 'Qi Refining') ? `Qi Refining, layer ${now}.` : ''} Your body feels lighter and your ears sharper. Nobody notices. Nobody is meant to.`, 'warm');
  chronicle(s, `Reached ${layerName(s, now)} at age ${ageYears(s)}.`);
  if (knows(s, 'cult.qi_refining')) learnHere(s, 'cult.qi_refining', 'experience');
}

/** Close the door for a year. Returns names of the people who died meanwhile. */
export function seclude(s: GameState, months: number) {
  const alive = Object.values(s.npcs).filter(n => n.alive && (n.met || n.family)).map(n => n.id);
  cultivate(s, months);
  if (s.dead) return;
  // years pressed against the same place wear it down: patience cracks walls too, slowly (balance pass, update 022)
  if (atWall(s) && months >= 12 && s.char.cracks < 4 && chance(s, Math.min(0.6, 0.25 + s.char.stats.comprehension / 300) * Math.floor(months / 12)))
    crack(s, pickWear(s));
  for (const id of alive) { const n = s.npcs[id]; if (!n.alive) say(s, `When you open the door, ${n.name} is dead. ${n.deathCause}. Nobody thought to knock.`, 'death'); }
}

const pickWear = (s: GameState) => ['A year of pressing against the same place. At the end of it, a seam, thin as a hair.', 'Somewhere in the second winter of sitting, the wall gives a little, the way ice gives before it breaks.', 'You have stared at it so long you can see its grain now. And along the grain, a crack.'][Math.floor(rand(s) * 3)];
// ---------- cracks: what breaks a wall ----------
/** Something shook you. If you stand at a wall, it cracks a little. Call from a player action. */
export function crack(s: GameState, line: string, n = 1) {
  if (!atWall(s) || s.char.cracks >= 4) return false;
  s.char.cracks = Math.min(4, s.char.cracks + n);
  say(s, line, 'warm');
  learnHere(s, 'cult.wall_insight', 'experience');
  return true;
}

// ---------- the push ----------
/** The chance a push breaks each wall, by seams (0–4), for a five-element root with a steady heart (update 044):
 *  the first wall is easy, the last is not. Rows: the walls at layers 3, 6, 9, 12. */
export const WALL_RATES = [
  [0.55, 0.72, 0.85, 0.92, 0.95],
  [0.30, 0.50, 0.68, 0.80, 0.88],
  [0.12, 0.32, 0.52, 0.68, 0.80],
  [0.04, 0.22, 0.42, 0.60, 0.74],
];
/** A chance as the player sees it (update 044: shown, so a failure reads as luck, not as a cheat). */
export const pct = (p: number) => `${Math.round(p * 100)}%`;
export const chanceLine = (p: number) => `Chance: ${pct(p)}.`;
/** Chance a push against the current wall succeeds (0..1). */
/** The inner walls, by seams (0–4): harder than the last wall of Qi Refining, and the Core's harder still. */
export const INNER_RATES: Record<string, number[]> = { found: [0.03, 0.18, 0.36, 0.54, 0.68], core: [0.02, 0.15, 0.32, 0.50, 0.64], forge: [0.02, 0.12, 0.28, 0.45, 0.60] };
export function breakChance(s: GameState, pill = false, demon = 0) {
  const c = s.char, key = wallKey(s), depth = Math.max(0, WALLS.indexOf(layerOf(s)));
  let p = INNER_RATES[key] ? INNER_RATES[key][Math.min(4, c.cracks)] : WALL_RATES[Math.min(3, depth)][Math.min(4, c.cracks)];
  p += (ROOT_INFO[c.roots.kind].speed - 0.2) * 0.12 * (1 - rootFade(s));
  p += (c.stats.daoHeart - 50) / 300;
  p -= c.toxicity / 220 + c.taint / 200;
  p -= c.meridians * 0.05;
  if (c.injuredMonths > 0) p -= 0.15;
  if (ageYears(s) >= c.lifespan * 0.9) p -= 0.1;
  if ((DENSITY[s.location] ?? 0.25) >= 0.8) p += 0.04;
  if (pill) p += 0.18;
  if (s.flags.luNotes) p += 0.05;
  if (s.flags.arrayLore) p += 0.05;                                                // you can see the wall's lines (Luoyan)                                                 // twenty years of someone else's failing
  if (s.sect?.peak === 'formation' && s.location === 'coldpine') p += 0.05;
  p += demon;
  return Math.max(0.02, Math.min(0.97, p));
}
/** How the push feels, and the chance itself (update 044: always shown; CLAUDE.md §6.3 used to keep it rough). */
export function feel(s: GameState, p: number) {
  return `${feelText(p)} ${chanceLine(p)}`;
}
function feelText(p: number) {
  const text = p < 0.15 ? 'The wall feels like the side of a mountain. You can find no seam in it anywhere.'
    : p < 0.35 ? 'You feel unsure. Somewhere in the wall there might be a seam. You cannot find it.'
      : p < 0.6 ? 'You sense a sliver of hope. There is a seam, thin as a hair.'
        : p < 0.8 ? 'The wall feels thin. Something has worn it from the other side.'
          : 'You can almost hear it cracking already.';
  return text;
}

/** How the door to Foundation feels before you open the box. */
export function feelDoor(s: GameState, p: number) {
  const text = p < 0.15 ? 'You can feel the door. It is the size of a mountain, and it does not know you are there.'
    : p < 0.35 ? 'The door is heavy. You are not sure you are heavy enough.'
      : p < 0.6 ? 'The door is heavy, but it moves a little when you lean on it in your mind.'
        : 'The door feels as if it is already standing ajar, waiting for you.';
  return `${text} ${chanceLine(p)}`;
}

export type PushResult = 'broke' | 'qi' | 'injury' | 'meridian' | 'regress' | 'deviation' | 'death';
/** Push against the wall. One month. Must be called from a player action. */
export function push(s: GameState, opts: { pill?: boolean; demon?: number } = {}): PushResult {
  const c = s.char, layer = layerOf(s), key = wallKey(s), inner = !!INNER_RATES[key], depth = inner ? (key === 'forge' ? 6 : key === 'core' ? 5 : 4) : Math.max(0, WALLS.indexOf(layer));
  if (opts.pill) { c.pills.vein = Math.max(0, (c.pills.vein || 0) - 1); c.toxicity = Math.min(100, c.toxicity + 8); addTaint(s, 2); learnHere(s, 'item.vein_pill', 'experience'); }
  const p = breakChance(s, !!opts.pill, opts.demon || 0);
  pass(s, 1);
  if (s.dead) return 'death';
  learnHere(s, 'cult.bottleneck', 'experience');
  const tries = ((c as any).wallTries ||= {}) as Record<string, number>;
  if (rand(s) < p) {
    c.qi = 0; c.cracks = 0; delete tries[key]; delete (c as any).wallPills;
    { const w = (s.flags.walls ||= []) as string[]; if (!w.includes(key)) w.push(key); }   // the walls this life broke (the soul's echoes, step 2d)
    say(s, pick3(s, [
      'You push. The wall pushes back. You push again, and something on the far side gives, all at once, like river ice in spring. The cold pours through. For a long time you can only sit and shake.',
      'There is no sound. There is only a moment when the wall is there and a moment when it is not. Your whole body is wet with sweat that smells of iron.',
      'It breaks the way a bone breaks: you feel it before you hear it. Then the cold rushes into places that were never open, and you are bigger inside than you were.',
    ]), 'warm');
    if (inner) {
      if (key === 'forge') c.forged = (c.forged || 2) + 1; else c.stage += 1;
      const hp = key === 'forge' ? 120 : key === 'core' ? 40 : 15; c.maxHealth += hp; c.health = Math.min(c.maxHealth, c.health + hp);
      say(s, `${wallLabel(s)}.`, 'sys');
      chronicle(s, `Broke the wall inside ${key === 'forge' ? 'the forged soul' : key === 'core' ? 'the core' : 'the foundation'} at age ${ageYears(s)}.`);
      return 'broke';
    }
    riseOne(s, layer, true);
    say(s, `${layerName(s, layer + 1)}.`, 'sys');
    chronicle(s, `Broke the wall at ${layerName(s, layer)}.`);
    return 'broke';
  }
  // failure: what it costs depends on how deep the wall is, how poisoned and torn you are, and how little cracked it was
  // what a failure costs: little at the first wall, a great deal at the last (update 044)
  const bad = depth * 1.3 + (c.cracks === 0 ? 0.5 + depth * 0.4 : 0) + c.toxicity / 40 + c.meridians * 0.5;
  const kind = weighted<PushResult>(s, [
    { w: 6, v: 'qi' }, { w: 3 + bad, v: 'injury' }, { w: 0.5 + bad, v: 'meridian' }, { w: 0.3 + bad * 0.6, v: 'regress' },
    { w: 0.3 + bad * 0.5, v: 'deviation' }, { w: (0.05 + bad * 0.35 + (ageYears(s) >= c.lifespan * 0.9 ? 1 : 0)) * ((c.body?.level || 0) >= layer ? 0.5 : 1), v: 'death' },   // a body as tempered as the qi in it holds together (update 046)
  ]);
  if (rand(s) < 0.5) c.cracks = Math.max(0, c.cracks - 1);   // a failed push sometimes keeps the seams it found
  tries[key] = (tries[key] || 0) + 1; if (opts.pill) (c as any).wallPills = ((c as any).wallPills || 0) + 1;
  learnHere(s, 'cult.breakthrough_failure', 'experience');
  say(s, `The chance was ${pct(p)}. This time it was not enough.`, 'sys');
  chronicle(s, `Failed to break the wall ${inner ? `inside ${key === 'forge' ? 'the forged soul' : key === 'core' ? 'the core' : 'the foundation'}` : `at ${layerName(s, layer)}`}.`);
  switch (kind) {
    case 'qi':
      c.qi = Math.floor(c.qi * (0.4 + rand(s) * 0.2));
      say(s, 'The wall does not move. The cold you pushed with has to go somewhere. It goes out through your skin, all at once, like water from a split bucket. Years of sitting, gone in a breath.');
      break;
    case 'injury':
      c.qi = Math.floor(c.qi * 0.7);
      say(s, 'The cold turns back on you. It goes through your insides like a fist through paper. You cough blood onto your knees and keep coughing.');
      c.health = Math.max(1, c.health - randInt(s, 10, 20)); c.injuredMonths = Math.max(c.injuredMonths, randInt(s, 4, 8));
      break;
    case 'meridian':
      c.qi = Math.floor(c.qi * 0.5); c.meridians += 1; bump(s, 'constitution', -3);
      say(s, 'Something inside you tears. Not flesh. One of the paths the cold walks along. You feel it go like a rope snapping in the dark, and you know at once that it will not grow back.', 'death');
      learnHere(s, 'cult.meridian_damage', 'experience');
      c.health = Math.max(1, c.health - 8); c.injuredMonths = Math.max(c.injuredMonths, 6);
      break;
    case 'regress':
      if (key === 'forge') c.forged = Math.max(1, (c.forged || 2) - 1); else if (c.stage > 0) c.stage -= 1; else c.realm = 'mortal';
      c.qi = 0; c.maxHealth = Math.max(30, c.maxHealth - 4); c.health = Math.min(c.health, c.maxHealth);
      say(s, `The wall does not break. You do. The cold pours back down, through the layer below, and keeps falling. When it stops, you are at ${layerOf(s) ? layerName(s, layerOf(s)) : 'nothing'}. Years, undone.`, 'death');
      break;
    case 'deviation': {
      const months = randInt(s, 3, 7);
      say(s, `The cold goes the wrong way. After that you remember very little. They tell you later that you sat for ${months} months, laughing at nothing, and bit the hand of anyone who brought you rice.`, 'death');
      pass(s, months); if (s.dead) return 'death';
      c.qi = Math.floor(c.qi * 0.5); bump(s, 'daoHeart', -5); c.health = Math.max(1, c.health - 10);
      chronicle(s, `Lost ${months} months to madness after a failed push.`);
      break;
    }
    case 'death':
      die(s, 'Broke against a wall inside', 'The cold goes the wrong way and does not stop. It goes into your heart and stays there. You are found sitting up, very straight, frost in your eyebrows, in the middle of summer.');
      break;
  }
  if (!s.dead) wallThought(s, tries[key]);
  return kind;
}
/** After failing the same wall again and again, you stop and think (update 043): pushing harder is not the way. */
function wallThought(s: GameState, n: number) {
  const c = s.char;
  if (n < 2 || c.cracks >= 2) return;
  const pills = (c as any).wallPills || 0;
  const lines = [
    n === 2 ? 'Twice now. You sit with the taste of blood and think, for the first time, that pushing harder may not be the answer.' : `${n} times against the same wall. The wall does not care how hard you push. It never did.`,
    pills >= 2 ? 'The pills made you push harder. They did not make the wall any thinner.' : '',
    'What cracks a wall is something that shakes you: a year of leaning on it, a fight you barely live through, a death, a thing you finally understand, the words of someone who has already crossed it.',
    c.cracks === 0 ? 'There is not a single seam in it yet. Pushing a smooth wall is how people break.' : 'There is one seam. One is not enough.',
  ].filter(Boolean);
  say(s, lines.join(' '), 'warm');
}

const pick3 = (s: GameState, l: string[]) => l[Math.floor(rand(s) * l.length)];
/** Where you stand now, for the line after a broken inner wall. */
const wallLabel = (s: GameState) => (inForging(s) ? (knowsTerm(s, 'Soul Forging') ? `Soul Forging, ${FOUNDATION_STAGES[(s.char.forged || 1) - 1]} stage` : 'The soul rings, deeper') : inCore(s) ? (knowsTerm(s, 'Golden Core') ? `Golden Core, ${FOUNDATION_STAGES[s.char.stage]} stage` : 'The core turns again, deeper') : knowsTerm(s, 'Foundation') ? `Foundation, ${FOUNDATION_STAGES[s.char.stage]} stage` : 'The foundation settles again, deeper');

// ---------- taint (WORLD_BIBLE §3.7) ----------
/** The grey in the qi. Only goes down when something pays to take it out. */
export function addTaint(s: GameState, n: number) { s.char.taint = Math.max(0, Math.min(100, s.char.taint + n)); }

// ---------- Foundation (WORLD_BIBLE §3.2) ----------
function sitFoundation(s: GameState, gain: number) {
  const c = s.char;
  if (atPeak(s)) { c.qi = FOUNDATION_NEED[3]; say(s, 'The foundation is full to its edges. Above it, far above, there is something round and heavy you can feel but not reach.'); return; }
  if (innerWall(s)) { say(s, pick3(s, ['Months of breathing, and the foundation will not take another drop. It is not full. It is stopped.', 'The fires burn. The foundation does not settle. Something under it is solid, and it is not yours yet.'])); return; }
  c.qi += gain;
  if (c.stage === 1 && c.qi >= FOUNDATION_NEED[1]) {   // the wall inside the foundation (update 050)
    c.qi = FOUNDATION_NEED[1];
    say(s, 'The foundation drinks and drinks, and then, halfway down, it stops. Not full. Stopped, against something under it that will not give. You know this feeling. You had hoped you were past it.');
    learnHere(s, 'cult.bottleneck', 'experience');
    return;
  }
  if (c.qi >= FOUNDATION_NEED[c.stage] && c.stage < 3) {
    c.qi -= FOUNDATION_NEED[c.stage]; c.stage += 1;
    c.maxHealth += 12; c.health = Math.min(c.maxHealth, c.health + 12);
    say(s, `The foundation settles deeper, like a house into wet ground. ${knowsTerm(s, 'Foundation') ? `Foundation, ${FOUNDATION_STAGES[c.stage]} stage.` : ''} The fires inside you burn steadier.`, 'warm');
    chronicle(s, `Reached the ${FOUNDATION_STAGES[c.stage]} stage of Foundation at age ${ageYears(s)}.`);
  } else say(s, 'Months of breathing, and the foundation drinks all of it, the way dry earth drinks rain.');
}

/** Chance the breakthrough to Foundation succeeds (never shown as a number). */
export function establishChance(s: GameState, demon = 0) {
  const c = s.char, layer = layerOf(s);
  let p = 0.35 + (layer - 13) * 0.12;
  p += (ROOT_INFO[c.roots.kind].speed - 0.4) * 0.1;
  p += (c.stats.daoHeart - 50) / 250;
  p -= c.toxicity / 150 + c.taint / 150 + c.meridians * 0.08;
  if (c.injuredMonths > 0) p -= 0.2;
  if (ageYears(s) >= c.lifespan * 0.9) p -= 0.15;
  if ((DENSITY[s.location] ?? 0.25) >= 0.8) p += 0.05;
  if (s.sect?.peak === 'formation' && s.location === 'coldpine') p += 0.05;
  return Math.max(0.03, Math.min(0.9, p + demon));
}

export type EstablishResult = 'established' | 'injury' | 'meridian' | 'regress' | 'deviation' | 'death';
/** Swallow the Foundation Pill and try. Three months. Must be called from a player action. */
export function establish(s: GameState, demon = 0): EstablishResult {
  const c = s.char, layer = layerOf(s);
  c.pills.foundation = Math.max(0, (c.pills.foundation || 0) - 1);
  c.toxicity = Math.min(100, c.toxicity + 10); addTaint(s, 8);
  learnHere(s, 'item.foundation_pill', 'experience');
  const p = establishChance(s, demon);
  pass(s, 3);
  if (s.dead) return 'death';
  if (rand(s) < p) {
    let fires = Math.max(1, layer - 12);
    const lucky = 0.08 + (c.roots.kind === 'heavenly' || c.roots.kind === 'mutated' ? 0.25 : c.roots.kind === 'dual' ? 0.12 : 0) + (c.stats.daoHeart >= 70 ? 0.08 : 0);
    if (rand(s) < lucky) fires += 1;
    const dimmed = c.toxicity > 40 || c.taint > 40;
    if (dimmed) fires -= 1;
    if (s.flags.lifeLamp && !s.flags.lampSpent) { fires += 2; s.flags.lampSpent = true; }   // a life lamp counts as two fires
    c.fires = Math.max(1, Math.min(5, fires)); c.firesLit = c.fires; c.orifices = c.fires * 30;   // each fire lit opens thirty orifices
    c.realm = 'foundation'; c.stage = 0; c.qi = 0;
    c.maxHealth += 30; c.health = c.maxHealth;
    c.lifespan = Math.max(c.lifespan, 200 + c.fires * 15);
    say(s, 'The pill goes down like a swallowed sun. For three months you do not move. Everything you have gathered in all your years of breathing runs down into you at once, past the place where the cold used to stop, and keeps going, into the bone, into the marrow, and pools there, and sets like stone.', 'warm', 'foundation');
    const words = ['', 'One fire. It catches, small and blue, and holds.', 'Two fires catch, one after the other, and hold.', 'Three fires. That is as many as anyone you have ever heard of.', 'Four fires. You can hear them. Someone in a far room drops a cup.', 'Five fires. The sky goes quiet over you for a moment, as if something up there had turned to look.'];
    say(s, words[c.fires] + (dimmed ? ' There should have been one more. Something grey in you put it out before it could catch.' : ''), 'warm');
    learnHere(s, 'cult.foundation', 'experience'); learnHere(s, 'cult.life_fires', 'experience');
    chronicle(s, `Established Foundation at age ${ageYears(s)}, with ${c.fires} life fire${c.fires > 1 ? 's' : ''}.`);
    return 'established';
  }
  const bad = 1 + c.toxicity / 40 + c.taint / 40 + c.meridians * 0.5 + (layer === 13 ? 0.5 : 0);
  const kind = weighted<EstablishResult>(s, [
    { w: 4, v: 'injury' }, { w: 1.5 + bad, v: 'meridian' }, { w: 1.5 + bad * 0.5, v: 'regress' }, { w: 1 + bad * 0.5, v: 'deviation' },
    { w: 1.2 + bad * 0.6 + (ageYears(s) >= c.lifespan * 0.9 ? 1.5 : 0), v: 'death' },
  ]);
  chronicle(s, `Failed to establish Foundation at age ${ageYears(s)}. The pill was wasted.`);
  learnHere(s, 'cult.breakthrough_failure', 'experience');
  say(s, 'The pill goes down like a swallowed sun, and the sun does not set. Everything you gathered runs down into you, reaches the place where it should pool, and finds nothing there to hold it.', 'death');
  switch (kind) {
    case 'injury':
      c.qi = Math.floor(c.qi * 0.4); c.health = Math.max(1, c.health - randInt(s, 15, 30)); c.injuredMonths = Math.max(c.injuredMonths, 12);
      say(s, 'It comes back up through you as blood. You lie on the floor for a long time. A year, maybe, before you can sit properly again. The pill is gone.');
      break;
    case 'meridian':
      c.qi = Math.floor(c.qi * 0.3); c.meridians += 1; bump(s, 'constitution', -4); c.injuredMonths = Math.max(c.injuredMonths, 10);
      say(s, 'Two of the paths inside you split lengthways, like green wood in a fire. You hear it. They will not grow back.', 'death');
      learnHere(s, 'cult.meridian_damage', 'experience');
      break;
    case 'regress': {
      const fall = randInt(s, 1, 3);
      c.stage = Math.max(0, c.stage - fall); c.qi = 0; c.maxHealth = Math.max(30, c.maxHealth - 4 * fall); c.health = Math.min(c.health, c.maxHealth);
      say(s, `It all drains away, and takes more with it. When it stops you are ${fall} layer${fall > 1 ? 's' : ''} lower than when you started. Years. Decades, maybe.`, 'death');
      break;
    }
    case 'deviation': {
      const months = randInt(s, 6, 18);
      say(s, `After that there is a long time you do not remember. ${months} months, they tell you. You talked to people who were not there. You hurt someone who was.`, 'death');
      pass(s, months); if (s.dead) return 'death';
      c.qi = Math.floor(c.qi * 0.5); bump(s, 'daoHeart', -8); c.karma += 1;
      chronicle(s, `Lost ${months} months to madness after the failed Foundation.`);
      break;
    }
    case 'death':
      die(s, 'Died trying to establish Foundation', 'The sun does not set. It burns down through you and out through the floor. They find a sitting shape of ash, and in its lap, the empty jade box.');
      break;
  }
  return kind;
}


/** Swallow a pill: cold now, poison later. */
export function takePill(s: GameState, qi: number, poison: number) {
  const c = s.char;
  c.toxicity = Math.min(100, c.toxicity + poison); addTaint(s, 0.4);
  const l = layerOf(s);
  if (inFoundation(s)) c.qi += qi * 0.3;                                         // breath pills barely touch a foundation
  else if (!atWall(s) && l < PEAK) c.qi += qi;                                        // at a wall, the pill's cold has nowhere to go
  if (c.toxicity > 50 && chance(s, 0.5)) {
    say(s, 'The pill goes down like a hot coal and then like lead. Something heavy settles under your ribs and does not leave.');
    learnHere(s, 'cult.pill_poison', 'experience');
  }
}

// ---------- Golden Core (WORLD_BIBLE §3.1, CLAUDE.md §6.3) ----------
// From the peak of Foundation: years of condensing in rich air, then heaven tries to kill you.
// In a Tier-9 nation, a Golden Core is a living legend. Almost nobody gets here.
export const CORE_NEED = [20000, 30000, 45000, 60000];
/** Rich enough air to condense a core: a sect peak, or a rented vein. */
export const coreSite = (s: GameState) => (DENSITY[s.location] ?? 0.25) >= 0.8 || (s.location === 'blackmarsh' && !!s.flags.rentedVein);
export const canCondense = (s: GameState) => inFoundation(s) && atPeak(s);

/** Chance the five years of condensing make a core (the tribulation comes after, and is its own danger). */
export function condenseChance(s: GameState) {
  const c = s.char;
  let p = 0.45 + c.fires * 0.08 + (c.stats.daoHeart - 50) / 200 - c.taint / 150 - c.toxicity / 200 - c.meridians * 0.1;
  if (ageYears(s) >= c.lifespan * 0.9) p -= 0.2;
  return Math.max(0.05, Math.min(0.9, p));
}
/** Five years behind a closed door. Returns false if the condensing failed (and what it cost). */
export function condense(s: GameState): boolean {
  const c = s.char;
  pass(s, 60);
  if (s.dead) return false;
  addTaint(s, 4);
  if (rand(s) < condenseChance(s)) {
    say(s, 'For five years you fold the foundation in on itself, the way a smith folds steel, again and again, smaller and smaller and heavier. One morning there is something round below your navel, the size of a longan seed, and it is hot.', 'warm');
    return true;
  }
  c.qi = Math.floor(c.qi * 0.6); c.health = Math.max(1, c.health - 30); c.injuredMonths = Math.max(c.injuredMonths, 12);
  say(s, 'For five years you fold the foundation in on itself. In the fifth year it will not fold any more. It cracks instead, all along one side, and you lose a year lying on the floor of the cave.', 'death');
  chronicle(s, `Failed to condense a core at age ${ageYears(s)}.`);
  return false;
}
/** The core's grade, 1–9, set once when the tribulation is survived. */
export function coreGrade(s: GameState) {
  const c = s.char;
  return Math.max(1, Math.min(9, Math.round(c.fires * 1.5 + (c.stats.daoHeart - 50) / 20 + rand(s) * 2 - c.taint / 30 - c.meridians + (s.flags.queenPearl ? 2 : 0))));
}
/** How many waves of lightning heaven sends: more for a better core, more for a heavier karma. */
export const tribulationWaves = (s: GameState) => Math.min(9, 3 + (s.char.fires >= 3 ? 1 : 0) + (s.char.karma >= 4 ? 1 : 0) + (s.char.karma >= 8 ? 2 : 0));
export type WaveChoice = 'endure' | 'stones' | 'shield' | 'formation';
/** One wave. Returns true if the character is still alive. */
export function wave(s: GameState, n: number, how: WaveChoice): boolean {
  const c = s.char;
  // each wave takes a share of you; more for later waves and heavier karma; heaven is not exact
  let d = Math.round(c.maxHealth * (0.27 + n * 0.045 + Math.max(0, c.karma) * 0.04) * (0.6 + rand(s) * 0.8) * (1 - 0.05 * (s.flags.thunderTemper || 0)) * (1 - Math.min(0.3, (c.body?.level || 0) * 0.008)));   // a body tempered in the Thundering Mountains; a tempered body (update 046)
  if (how === 'endure') d = Math.round(d * (1.1 - c.stats.constitution / 200));
  if (how === 'stones') { c.stones = Math.max(0, c.stones - 10); d = Math.round(d * 0.65); }
  if (how === 'shield') { c.talismans.shield = Math.max(0, (c.talismans.shield || 0) - 1); d = Math.round(d * 0.45); }
  if (how === 'formation') { s.flags.formationUsed = true; d = Math.round(d * 0.35); }
  c.health -= d; c.injuredMonths = Math.max(c.injuredMonths, 6);
  if (c.health <= 0) { die(s, 'Struck down by the heavenly tribulation', 'The lightning comes down, and it has eyes in it, and it looks at you, and then there is nothing left on the peak but a black mark the shape of a person sitting.'); return false; }
  return true;
}
/** All waves survived: the core is formed. */
export function formCore(s: GameState) {
  const c = s.char;
  c.core = coreGrade(s); c.realm = 'core'; c.stage = 0; c.qi = 0; delete s.flags.queenPearl;   // the Drowned Queen's pearl is spent
  c.maxHealth += 100; c.health = Math.max(c.health, Math.round(c.maxHealth * 0.3));
  c.lifespan = Math.max(c.lifespan, 450 + c.core * 15);
  chronicle(s, `Formed a Golden Core of the ${['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'][c.core]} grade at age ${ageYears(s)}.`);
}
function sitCore(s: GameState, gain: number) {
  const c = s.char;
  if (c.stage >= 3 && c.qi >= CORE_NEED[3]) { c.qi = CORE_NEED[3]; say(s, 'The core is full and heavy and turns slowly in you like a millstone. Beyond it there is something that would have to be born. You do not know how.'); return; }
  if (innerWall(s)) { say(s, 'The core turns, and stops turning, as if it had come up against the inside of a shell. Years go in, and stay outside it.'); return; }
  c.qi += gain;
  if (c.stage === 1 && c.qi >= CORE_NEED[1]) {   // the wall inside the core (update 050)
    c.qi = CORE_NEED[1];
    say(s, 'The core grows, and grows, and then it does not. It turns against something you cannot see: a shell around it, or a shell around you. Sitting will not open it.');
    learnHere(s, 'cult.bottleneck', 'experience');
    return;
  }
  if (c.qi >= CORE_NEED[c.stage] && c.stage < 3) { c.qi -= CORE_NEED[c.stage]; c.stage += 1; c.maxHealth += 30; say(s, `The core turns over once in its sleep and settles deeper. ${knowsTerm(s, 'Golden Core') ? `Golden Core, ${FOUNDATION_STAGES[c.stage]} stage.` : ''}`, 'warm'); chronicle(s, `Reached the ${FOUNDATION_STAGES[c.stage]} stage of the core at age ${ageYears(s)}.`); }
  else say(s, 'Years go into the core like water into sand.');
}

// ---------- Nascent Soul (Er Gen reference: shatter the core; 1-5 tribulations) ----------
// The core is broken on purpose and a soul is born from it, against heaven. Each further stage is a tribulation
// survived, not just qi gathered. The soul can leave a dying body (data/scenes/soul.ts).
export const SOUL_NEED = [0, 90000, 130000, 180000, 240000, 240000];
export const canShatter = (s: GameState) => inCore(s) && !inSoul(s) && s.char.stage >= 3 && s.char.qi >= 60000;
export const soulTribReady = (s: GameState) => inSoul(s) && !inForging(s) && (s.char.soul || 0) < 5 && s.char.qi >= SOUL_NEED[s.char.soul || 1];
export function shatterChance(s: GameState, mod = 0) {
  const c = s.char;
  return Math.max(0.05, Math.min(0.75, 0.15 + c.core * 0.06 + palaceCount(s) * 0.03 + (c.stats.daoHeart - 50) / 200 - Math.max(0, c.karma) * 0.02 - c.meridians * 0.05 + mod));
}
export type ShatterResult = 'born' | 'cracked' | 'dead';
/** Break the core. Most who try lose the core, or their life. */
export function shatter(s: GameState, mod = 0): ShatterResult {
  const c = s.char;
  if (rand(s) < shatterChance(s, mod)) {
    c.soul = 1; c.qi = 0; c.maxHealth += 300; c.health = Math.max(c.health, Math.round(c.maxHealth * 0.4));
    c.lifespan = Math.max(c.lifespan, 1000 + c.core * 20);
    chronicle(s, `Shattered the core and gave birth to a soul at age ${ageYears(s)}.`);
    return 'born';
  }
  if (rand(s) < 0.25) { die(s, 'The core broke, and nothing was born from it', 'The core breaks. You wait for what should come out of it. Nothing comes out of it. Then nothing at all.'); return 'dead'; }
  c.core = Math.max(1, c.core - 2); c.qi = 0; c.stage = Math.max(0, c.stage - 1); c.meridians += 1; c.injuredMonths = Math.max(c.injuredMonths, 24);
  chronicle(s, `Tried to shatter the core at age ${ageYears(s)}, and failed. The core is cracked now.`);
  return 'cracked';
}
function sitSoul(s: GameState, gain: number) {
  const c = s.char, n = c.soul || 1;
  if (inForging(s)) { sitForge(s, gain); return; }
  if (n >= 5) { c.qi = Math.min(c.qi + gain, SOUL_NEED[5]); say(s, c.qi >= SOUL_NEED[5] ? 'The soul is whole, all five times tried, and full. It is soft, the way new iron is soft. Something would have to forge it. Somewhere, people say, there is a valley where the dead sing, and souls are hammered there.' : 'The soul is whole, all five times tried. What comes after this is not in any book you have read.'); return; }
  if (c.qi >= SOUL_NEED[n]) { c.qi = SOUL_NEED[n]; say(s, 'The soul is full. Above you, far off, something in the sky has turned to look, and is waiting for you to be ready.'); return; }
  c.qi += gain * 0.9;
  say(s, c.qi >= SOUL_NEED[n] ? 'The soul is full. Somewhere above, the sky has noticed.' : 'The small thing inside you, which has your face, breathes when you breathe. It is growing.');
}
// ---------- Soul Forging (update 051; WORLD_BIBLE §3.1, CULTIVATION_LADDER) ----------
// The soul, tried five times, is hammered hard in the Weeping Valley (data/scenes/forging.ts). Its stages are filled
// with qi, and each one past the first needs one more law of heaven found in your own life (data/secrets.ts). A wall
// stands between the middle and late stages, as in every realm. Lifespan ~2,000.
export const FORGE_NEED = [0, 320000, 420000, 560000, 720000];
// the avatar (update 051): a second body that sits in seclusion for you while you live your life
MONTH_HOOKS.push(s => {
  const a = s.char.avatar; if (!a || a.path !== 'sit' || !inSoul(s)) return;
  const g = monthlyGain(s) * 0.3;
  if (inForging(s)) { const n = s.char.forged || 1; if (!innerWall(s) && s.char.qi < FORGE_NEED[Math.min(4, n)]) s.char.qi = Math.min(FORGE_NEED[Math.min(4, n)], s.char.qi + g); }
  else s.char.qi = Math.min(SOUL_NEED[Math.min(5, s.char.soul || 1)], s.char.qi + g);
});
export const FORGE_STAGES = ['', 'early', 'middle', 'late', 'peak'];
export const canForge = (s: GameState) => inSoul(s) && !inForging(s) && (s.char.soul || 0) >= 5 && s.char.qi >= SOUL_NEED[5];
/** Chance the forging takes, before the choices in the valley add to it. */
export function forgeChance(s: GameState, mod = 0) {
  const c = s.char;
  return Math.max(0.05, Math.min(0.85, 0.3 + (c.stats.daoHeart - 50) / 250 + c.core * 0.02 + palaceCount(s) * 0.01 - c.taint / 200 - Math.max(0, c.karma) * 0.02 - c.meridians * 0.04 + mod));
}
/** The soul is forged. */
export function becomeForged(s: GameState) {
  const c = s.char;
  c.forged = 1; c.qi = 0; c.maxHealth += 400; c.health = Math.max(c.health, Math.round(c.maxHealth * 0.5));
  c.lifespan = Math.max(c.lifespan, 2000 + c.core * 30);
  chronicle(s, `Forged the soul in the Weeping Valley at age ${ageYears(s)}.`);
}
function sitForge(s: GameState, gain: number) {
  const c = s.char, n = c.forged || 1, have = c.secrets?.length || 0;
  if (n >= 4 && c.qi >= FORGE_NEED[4]) { c.qi = FORGE_NEED[4]; say(s, 'The forged soul is full, and rings when anything touches it. What comes after it, the old slips say, is a body that is not mortal any more. They do not say how.'); return; }
  if (innerWall(s)) { say(s, 'The forged soul rings, and goes on ringing, and takes nothing in. It has come up against something. Sitting will not move it.'); return; }
  c.qi += gain;
  if (c.qi < FORGE_NEED[n]) { say(s, 'Years go into the forged soul like water into hot iron: a hiss, and then it is harder than it was.'); return; }
  if (n === 2) { c.qi = FORGE_NEED[2]; say(s, 'The forged soul fills, and then it rings like a struck bell and will not take another breath. A wall, here too. You had begun to think you were past walls.'); learnHere(s, 'cult.bottleneck', 'experience'); return; }
  if (have < n) { c.qi = FORGE_NEED[n]; say(s, `The forged soul is full, and waits. It wants something you have not given it: ${have ? 'another' : 'a'} law to hold. Sit with what your life has been. It is in there somewhere.`, 'warm'); return; }
  c.qi -= FORGE_NEED[n]; c.forged = n + 1; c.maxHealth += 120;
  say(s, `The forged soul settles deeper, and rings lower. ${knowsTerm(s, 'Soul Forging') ? `Soul Forging, ${FORGE_STAGES[c.forged]} stage.` : ''}`, 'warm');
  chronicle(s, `Reached the ${FORGE_STAGES[c.forged]} stage of the forged soul at age ${ageYears(s)}.`);
}
/** Waves for the soul's next tribulation: heavier than the core's, and heavier again each time. */
export const soulWaves = (s: GameState) => Math.min(9, 3 + (s.char.soul || 1) + (s.char.karma >= 4 ? 1 : 0) + (s.char.karma >= 8 ? 2 : 0));
export function soulRise(s: GameState) {
  const c = s.char; c.soul = Math.min(5, (c.soul || 1) + 1); c.qi = 0; c.maxHealth += 80;
  chronicle(s, `Survived the soul's ${['', 'first', 'second', 'third', 'fourth', 'fifth'][c.soul - 1]} tribulation at age ${ageYears(s)}.`);
}
