// The body path's rules (update 043; data/body.ts). Tempering fills levels; a wall at the end of each band needs
// forging (a hard fight won, a harsh place endured) before a break can work. It does not need a root. It kills less often
// than a qi wall, and hurts more.
import { say, chronicle, ageYears, type GameState } from './state';
import { rand, chance } from './rng';
import { pass } from './time';
import { die } from './core';
import { BODY_METHODS, BODY_WALLS, HARSH, bandOf, bodyName, bodyNeed, bodyYears } from '../data/body';

export type BodyState = NonNullable<GameState['char']['body']>;
export const bodyOf = (s: GameState): BodyState | undefined => s.char.body;
export const bodyLevel = (s: GameState) => s.char.body?.level || 0;
export const bodyMethod = (s: GameState) => (s.char.body?.method ? BODY_METHODS[s.char.body.method] : undefined);
/** Full, and the next level is behind a wall. */
export const atBodyWall = (s: GameState) => { const b = bodyOf(s), m = bodyMethod(s); return !!b && !!m && BODY_WALLS.includes(b.level) && b.level < m.cap && b.xp >= bodyNeed(b.level); };
/** The method has taught everything it knows. */
export const atBodyCap = (s: GameState) => { const b = bodyOf(s), m = bodyMethod(s); return !!b && !!m && b.level >= m.cap && !atBodyWall(s); };

/** Learn a body method. A better one carries you further; the level you have stays (a body remembers). */
export function learnBody(s: GameState, id: string, how: string) {
  const m = BODY_METHODS[id], b = (s.char.body ||= { level: 0, xp: 0 });
  if (b.method && BODY_METHODS[b.method].cap >= m.cap) return false;
  b.method = id; say(s, `${how} ${m.desc}`);
  chronicle(s, `Began tempering the body: ${m.name}.`);
  return true;
}

function levelUp(s: GameState) {
  const b = bodyOf(s)!, c = s.char, before = bandOf(b.level);
  b.level += 1; b.xp = 0;
  const hp = b.level < 16 ? 6 : b.level < 26 ? 15 : 30;
  c.maxHealth += hp; c.health = Math.min(c.maxHealth, c.health + hp);
  c.lifespan = Math.max(c.lifespan, bodyYears(b.level));
  const now = bandOf(b.level);
  if (now && now !== before) { say(s, `${bodyName(b.level)}. Your body is not the one you were born with any more.`, 'warm'); chronicle(s, `Reached ${now.name} at age ${ageYears(s)}.`); }
  else say(s, `${bodyName(b.level)}.`, 'sys');
}

/** A season or more of tempering. With a medicinal bath it goes almost twice as fast; without, it sometimes injures you. */
export function temper(s: GameState, months: number, bath: boolean) {
  const c = s.char, b = bodyOf(s), m = bodyMethod(s);
  if (!b || !m) return;
  pass(s, months); if (s.dead) return;
  if (!bath && chance(s, 0.12)) { c.health = Math.max(1, c.health - Math.round(c.maxHealth * 0.1)); c.injuredMonths = Math.max(c.injuredMonths, 2); say(s, 'Without the bath to draw the bruising out, something tears that should not. Two months of limping.'); }
  const age = ageYears(s), con = c.stats.constitution;
  let gain = (months / 3) * 3.5 * m.grade * (0.6 + con / 100) * (bath ? 1.8 : 1) * (c.injuredMonths > 0 ? 0.5 : 1) * (age > c.lifespan * 0.6 ? 0.6 : 1);
  while (gain > 0) {
    if (atBodyWall(s) || b.level >= m.cap && b.xp >= bodyNeed(b.level)) break;
    const need = bodyNeed(b.level) - b.xp;
    if (gain >= need) { gain -= need; b.xp = bodyNeed(b.level); if (!BODY_WALLS.includes(b.level) && b.level < m.cap) levelUp(s); }
    else { b.xp += gain; gain = 0; }
  }
  if (atBodyWall(s)) {
    say(s, 'The body has taken all it can at this level. Something has to be broken before it will take more.', 'sys');
    const harsh = HARSH[s.location];
    if (harsh && (b.forge || 0) < 4 && chance(s, 0.4)) { b.forge = (b.forge || 0) + 1; say(s, `${harsh} When it is over, something in you has been forged harder.`, 'warm'); }
  } else if (b.level >= m.cap && b.xp >= bodyNeed(b.level)) say(s, `${m.name} has nothing more to teach you. A better method would carry you further.`, 'sys');
}

/** Win a hard fight while standing at the wall: that forges it. Called from combat. */
export function forgeByFight(s: GameState, foeLevel: number) {
  const b = bodyOf(s);
  if (!b || !atBodyWall(s) || (b.forge || 0) >= 4 || foeLevel < b.level - 2) return;
  b.forge = (b.forge || 0) + 1;
  say(s, 'Afterwards, sitting in the dirt, you feel it: the fight went into your bones and stayed there. The wall in your body is thinner.', 'warm');
}

export function breakBodyChance(s: GameState) {
  const b = bodyOf(s)!, depth = Math.max(0, BODY_WALLS.indexOf(b.level));
  let p = [0.08, 0.35, 0.55, 0.7, 0.82][Math.min(4, b.forge || 0)] - depth * 0.04 + (s.char.stats.constitution - 50) / 250;
  if (s.char.injuredMonths > 0) p -= 0.15;
  return Math.max(0.03, Math.min(0.92, p));
}
/** Try to break the body's wall. A month of it. Failing hurts; it rarely kills (only at the deepest walls). */
export function breakBody(s: GameState): boolean {
  const b = bodyOf(s)!, c = s.char, p = breakBodyChance(s), depth = BODY_WALLS.indexOf(b.level);
  pass(s, 1); if (s.dead) return false;
  if (rand(s) < p) {
    b.forge = 0; b.tries = 0;
    say(s, pickOne(s, ['Something gives way inside you with a sound like a green branch breaking. Then the heat comes, from the bone outwards, and you are bigger inside your skin.', 'You break. And you heal, in an hour, harder than you were. You did not know a body could do that.']), 'warm');
    b.xp = bodyNeed(b.level); levelUp(s);
    chronicle(s, `Broke the body's wall into ${bandOf(b.level)?.name || 'something new'}.`);
    return true;
  }
  b.tries = (b.tries || 0) + 1;
  if (rand(s) < 0.5) b.forge = Math.max(0, (b.forge || 0) - 1);
  b.xp = Math.round(b.xp * 0.8);
  const hurt = Math.round(c.maxHealth * (0.15 + depth * 0.05));
  c.health = Math.max(1, c.health - hurt); c.injuredMonths = Math.max(c.injuredMonths, 3 + depth);
  say(s, 'The wall holds. Your body does not. You lie where you fell and listen to things inside you that should not be making sounds.', 'death');
  if (depth >= 3 && rand(s) < 0.04) { die(s, 'Broke against the wall of the body', 'Something in the blood gives way that cannot be tempered back. You are found sitting against the wall of your room, very straight, and very still.'); return false; }
  if (b.tries >= 2 && (b.forge || 0) <= 1) say(s, `${b.tries} times. Throwing yourself at it does not forge it. Hardship does: a fight you win against someone who should have beaten you, or a place cruel enough to temper you: the storm ridges, the ice, the desert at noon.`, 'warm');
  return false;
}
const pickOne = (s: GameState, xs: string[]) => xs[Math.floor(rand(s) * xs.length)];
/** Raw strength from the body, on the same footing as qi (combat.playerPower takes the better, and a little of the other). */
export function bodyPower(s: GameState) {
  const L = bodyLevel(s), m = s.char.martial || 0;
  return L <= 0 ? 0 : L < 16 ? 50 + L * 11 + m * 0.15 : L < 26 ? 250 + (L - 16) * 28 + m * 0.15 : L < 36 ? 650 + (L - 26) * 60 : 1500 + (L - 36) * 120;
}
