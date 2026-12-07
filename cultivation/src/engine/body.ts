// The body path's rules (update 043, 045, 046; data/body.ts). Tempering fills levels, and so does every hard fight; a wall
// needs forging (a hard fight won, a harsh place endured, a year of grinding) before a break can work. It does not need a
// root. It kills less often than a qi wall, and hurts more.
// Walking both paths (update 046): time is the cost, since every season goes to one or the other. In return they help:
// a fight takes the better path whole and more of the other when the two are close; a tempered body softens a failed qi
// push and heaven's lightning; the furnaces burn off pill poison; qi drives a bath's medicine deeper.
import { say, chronicle, ageYears, type GameState } from './state';
import { rand, chance } from './rng';
import { pass } from './time';
import { MONTH_HOOKS } from './hooks';
import { die } from './core';
import { BODY_METHODS, BODY_WALLS, BODY_WALL_RATES, HARSH, bandOf, bodyRealmOf, bodyName, bodyNeed, bodyYears } from '../data/body';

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
  const b = bodyOf(s)!, c = s.char, before = bandOf(b.level), realm0 = bodyRealmOf(b.level);
  b.level += 1; b.xp = 0;
  const hp = b.level < 16 ? 6 : b.level < 26 ? 15 : b.level < 46 ? 30 : 80;
  c.maxHealth += hp; c.health = Math.min(c.maxHealth, c.health + hp);
  c.lifespan = Math.max(c.lifespan, bodyYears(b.level));
  const now = bandOf(b.level);
  const realm = bodyRealmOf(b.level);
  if (realm && realm !== realm0) { say(s, `${realm.name[0].toUpperCase()}${realm.name.slice(1)}. ${REALM_LINE[realm.from] || ''}`, 'warm'); chronicle(s, `Entered ${realm.name} at age ${ageYears(s)}: ${bodyName(b.level)}.`); }
  else if (now && now !== before) { say(s, `${bodyName(b.level)}. Your body is not the one you were born with any more.`, 'warm'); chronicle(s, `Reached ${now.name} at age ${ageYears(s)}.`); }
  else say(s, `${bodyName(b.level)}.`, 'sys');
}

const REALM_LINE: Record<number, string> = {
  1: 'The first thing tempering teaches is that skin is a thing you can change.',
  16: 'Something low in your chest catches like a coal and does not go out. Your heart is a furnace now, and the blood it pushes is hot.',
  26: 'Your blood runs heavy and quick, like quicksilver. A cut closes while you watch it.',
  36: 'Your marrow has turned clear and cool as jade. It makes new blood faster than anything could spill it.',
  46: 'Twenty-seven places in your body are open now, like doors in a house that was always shut. Your strength goes out through them, and does not need your fist to carry it.',
};
/** The door into the Five Furnaces needs a fire from outside to light the first one. */
export const needsKindling = (s: GameState) => { const b = bodyOf(s); return !!b && b.level === 15 && !b.kindle; };
/** A season or more of tempering. With a medicinal bath it goes almost twice as fast; without, it sometimes injures you. */
export function temper(s: GameState, months: number, bath: boolean) {
  const c = s.char, b = bodyOf(s), m = bodyMethod(s);
  if (!b || !m) return;
  pass(s, months); if (s.dead) return;
  if (!bath && chance(s, 0.12)) { c.health = Math.max(1, c.health - Math.round(c.maxHealth * 0.1)); c.injuredMonths = Math.max(c.injuredMonths, 2); say(s, 'Without the bath to draw the bruising out, something tears that should not. Two months of limping.'); }
  const age = ageYears(s), con = c.stats.constitution;
  // qi drives a bath's medicine deeper (both paths, update 046)
  const gain = (months / 3) * 3.5 * m.grade * (0.6 + con / 100) * (bath ? (c.realm !== 'mortal' ? 2.1 : 1.8) : 1) * (c.injuredMonths > 0 ? 0.5 : 1) * (age > c.lifespan * 0.6 ? 0.6 : 1);
  addXp(s, gain);
  if (atBodyWall(s)) {
    say(s, 'The body has taken all it can at this level. Something has to be broken before it will take more.', 'sys');
    if (needsKindling(s) && s.location === 'chiyuan') { b.kindle = true; say(s, 'You sit beside the vents where the earth\'s fire comes up through the rock, and let it into you, a breath at a time, until something under your ribs catches.', 'warm'); }
    const harsh = HARSH[s.location];
    if (harsh && (b.forge || 0) < 4 && chance(s, 0.4)) { b.forge = (b.forge || 0) + 1; say(s, `${harsh} When it is over, something in you has been forged harder.`, 'warm'); }
  } else if (b.level >= m.cap && b.xp >= bodyNeed(b.level)) say(s, `${m.name} has nothing more to teach you. A better method would carry you further.`, 'sys');
}

/** Tempering gained, levels filled, up to the next wall or the method's end. */
function addXp(s: GameState, gain: number) {
  const b = bodyOf(s), m = bodyMethod(s);
  if (!b || !m) return;
  while (gain > 0) {
    if (atBodyWall(s) || b.level >= m.cap && b.xp >= bodyNeed(b.level)) break;
    const need = bodyNeed(b.level) - b.xp;
    if (gain >= need) { gain -= need; b.xp = bodyNeed(b.level); if (!BODY_WALLS.includes(b.level) && b.level < m.cap) levelUp(s); }
    else { b.xp += gain; gain = 0; }
  }
}
/** Ordinary training (the dike, a boxer's yard) counts once you have a method (update 047). `k` is a share of what a
 *  season of tempering gives: the dike a little, a teacher more. The caller passes the time. */
export function practice(s: GameState, k: number) {
  const b = bodyOf(s), m = bodyMethod(s);
  if (!b || !m || atBodyWall(s)) return false;
  addXp(s, 3.5 * m.grade * (0.6 + s.char.stats.constitution / 100) * k);
  return true;
}
/** Every fight won tempers a body (update 046): a fight against someone your equal or above, most of all. */
export function trainByFight(s: GameState, foeLevel: number, hard: boolean) {
  const b = bodyOf(s);
  if (!b?.method || atBodyWall(s)) return;
  const k = Math.max(0, Math.min(0.35, 0.06 + (foeLevel - b.level) * 0.04)) * (hard ? 2 : 1);
  if (k <= 0) return;
  const before = b.level; addXp(s, bodyNeed(b.level) * k);
  if (b.level === before && k >= 0.2) say(s, 'The fight goes into your body and stays there, the way a good beating does.', 'sys');
}
// ---------- what each stage gives (data/body.ts BODY_GIFTS) ----------
/** Hardened skin: a share of every blow that does not land. */
export const bodyGuard = (s: GameState) => { const L = bodyLevel(s); return L < 1 ? 0 : Math.min(0.3, 0.04 + L * 0.006); };
/** Furnaces lit (0–5): each burns off pill poison. */
export const furnacesLit = (s: GameState) => { const L = bodyLevel(s); return L < 16 ? 0 : Math.min(5, Math.floor((L - 16) / 2) + 1); };
/** Mercury Blood can be burned in a fight. */
export const canBurnBlood = (s: GameState) => bodyLevel(s) >= 26;
/** The Hundred Gates: force that leaves the body (update 051). */
export const canGateStrike = (s: GameState) => bodyLevel(s) >= 46;
/** In a fight, how much of the weaker path adds to the stronger: a fifth, or two fifths when the two are close. */
export const otherShare = (s: GameState, qiL: number) => { const L = bodyLevel(s); return L > 0 && qiL > 0 && Math.abs(L - qiL) <= 5 ? 0.4 : 0.2; };
/** Win a hard fight while standing at the wall: that forges it. Called from combat. A great beast's heart-blood lights
 *  the first furnace. */
export function forgeByFight(s: GameState, foeLevel: number, beast = false) {
  const b = bodyOf(s);
  if (b && needsKindling(s) && beast && foeLevel >= 10) { b.kindle = true; say(s, 'You cut out its heart while it is still hot and drink what is in it. It goes down like molten iron, and stays there, burning.', 'warm'); }
  if (!b || !atBodyWall(s) || (b.forge || 0) >= 4 || foeLevel < b.level - 2) return;
  b.forge = (b.forge || 0) + 1;
  say(s, 'Afterwards, sitting in the dirt, you feel it: the fight went into your bones and stayed there. The wall in your body is thinner.', 'warm');
}

export function breakBodyChance(s: GameState) {
  const b = bodyOf(s)!;
  let p = (BODY_WALL_RATES[b.level] || BODY_WALL_RATES[43])[Math.min(4, b.forge || 0)] + (s.char.stats.constitution - 50) / 250;
  if (s.char.injuredMonths > 0) p -= 0.15;
  return Math.max(0.02, Math.min(0.97, p));
}
/** Try to break the body's wall. A month of it. Failing hurts; it rarely kills (only at the deepest walls). */
export function breakBody(s: GameState): boolean {
  const b = bodyOf(s)!, c = s.char, p = breakBodyChance(s), depth = Math.min(4, Math.floor(BODY_WALLS.indexOf(b.level) / 2));
  pass(s, 1); if (s.dead) return false;
  if (rand(s) < p) {
    b.forge = 0; b.tries = 0;
    if (b.level === 25) say(s, 'The sky notices. It does not care that you have no core: a body this hard is a theft from heaven too. The lightning comes down on you three times, and the third time you stand up inside it.', 'warm');
    else say(s, pickOne(s, ['Something gives way inside you with a sound like a green branch breaking. Then the heat comes, from the bone outwards, and you are bigger inside your skin.', 'You break. And you heal, in an hour, harder than you were. You did not know a body could do that.']), 'warm');
    b.xp = bodyNeed(b.level); levelUp(s);
    chronicle(s, `Broke the body's wall into ${bandOf(b.level)?.name || 'something new'}.`);
    return true;
  }
  b.tries = (b.tries || 0) + 1;
  if (rand(s) < 0.5) b.forge = Math.max(0, (b.forge || 0) - 1);
  b.xp = Math.round(b.xp * 0.8);
  const hurt = Math.round(c.maxHealth * (0.15 + depth * 0.05));
  c.health = Math.max(1, c.health - hurt); c.injuredMonths = Math.max(c.injuredMonths, 3 + depth);
  say(s, b.level === 25 ? 'The lightning comes down on you, and you do not stand up inside it. You lie in the black circle it made and listen to your bones.' : 'The wall holds. Your body does not. You lie where you fell and listen to things inside you that should not be making sounds.', 'death');
  say(s, `The chance was ${Math.round(p * 100)}%. This time it was not enough.`, 'sys');
  if (b.level >= 21 && rand(s) < (b.level >= 25 ? 0.04 : 0.02)) { die(s, 'Broke against the wall of the body', 'Something in the blood gives way that cannot be tempered back. You are found sitting against the wall of your room, very straight, and very still.'); return false; }
  if (b.tries >= 2 && (b.forge || 0) <= 1) say(s, `${b.tries} times. Throwing yourself at it does not forge it. Hardship does: a fight you win against someone who should have beaten you, or a place cruel enough to temper you: the storm ridges, the ice, the desert at noon.`, 'warm');
  return false;
}
const pickOne = (s: GameState, xs: string[]) => xs[Math.floor(rand(s) * xs.length)];
// an avatar that walks the body path tempers it while you do other things (update 051)
MONTH_HOOKS.push(s => { if (s.char.avatar?.path === 'body') practice(s, 0.25); });
/** Raw strength from the body, on the same footing as qi (combat.playerPower takes the better, and a little of the other). */
export function bodyPower(s: GameState) {
  const L = bodyLevel(s), m = s.char.martial || 0;
  // Mercury Blood a little under a core (no flying swords, no treasures); Jade Marrow under a soul in reach, not in weight
  return L <= 0 ? 0 : L < 16 ? 50 + L * 11 + m * 0.15 : L < 26 ? 250 + (L - 16) * 28 + m * 0.15 : L < 36 ? 580 + (L - 26) * 55 : L < 46 ? 1300 + (L - 36) * 110 : 5200 + (L - 46) * 420;
}
