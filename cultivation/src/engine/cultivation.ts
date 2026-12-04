// The first steps of cultivation (CLAUDE.md §6.2): breathing the cold in, layer by layer.
// Monthly gain = base × root × manual × place density × (poison, injury). Walls (bottlenecks) at
// layers 3, 6, 9 and 12 cannot be broken by sitting alone. Everything above is data for later phases.
import { say, chronicle, type GameState } from './state';
import { chance } from './rng';
import { pass } from './time';
import { ROOT_INFO } from '../data/roots';
import { MANUALS } from '../data/manuals';
import { learnHere, isConfirmed, knowsTerm, knows } from './knowledge';

export const WALLS = [3, 6, 9, 12];
export const qiNeed = (layer: number) => Math.round(60 * Math.pow(layer, 1.4));   // qi to fill layer `layer`
export const DENSITY: Record<string, number> = { village: 0.15, county: 0.12, riverfork: 0.1, coldpine: 1.0, crimson: 0.9, hollowbell: 0.8, blacksilk: 0.5, road: 0.2 };

export function monthlyGain(s: GameState) {
  const c = s.char, m = c.manual ? MANUALS[c.manual] : null;
  if (!m || c.roots.kind === 'none') return 0;
  const root = ROOT_INFO[c.roots.kind].speed;
  const fit = m.element && c.roots.purity[m.element] ? 1.25 : 1;
  const poison = 1 - Math.min(0.6, c.toxicity / 160);
  const hurt = c.injuredMonths > 0 ? 0.5 : 1;
  return 10 * root * m.grade * fit * (DENSITY[s.location] ?? 0.2) * poison * hurt * (0.7 + c.stats.comprehension / 160);
}

/** Sit and breathe for `months`. Must be called from a player action (it may teach things). */
export function cultivate(s: GameState, months: number) {
  const c = s.char;
  const gain = monthlyGain(s);
  if (!gain) { pass(s, months); say(s, 'You sit with your legs crossed and breathe the way the page says. Nothing gathers. Nothing comes.'); return; }
  const before = c.qi;
  pass(s, months);
  if (s.dead) return;
  c.qi += gain * months;
  const first = !isConfirmed(s, 'cult.qi');
  if (first) {
    say(s, 'On the third night something answers. A thread of cold slides in with your breath and settles below your navel, and stays.');
    learnHere(s, 'cult.qi', 'experience');
  }
  const layer = c.realm === 'mortal' ? 0 : c.stage + 1;
  const need = qiNeed(layer + 1);
  if (c.qi < need) {
    if (!first) say(s, c.qi - before < need / 20 ? 'Months go by. The cold below your navel grows by a hair, if it grows at all.' : 'The cold below your navel is thicker than it was. Not much. Enough to keep going.');
    return;
  }
  // a layer breaks
  if (layer > 0 && WALLS.includes(layer) && !s.flags[`insight:${layer}`]) {
    c.qi = need;
    say(s, 'You are full. The cold presses against something inside you that does not give. You push for a month. It does not give.', 'narr');
    learnHere(s, 'cult.bottleneck', 'experience');
    return;
  }
  c.qi -= need;
  if (c.realm === 'mortal') { c.realm = 'qi'; c.stage = 0; } else c.stage += 1;
  c.maxHealth += 4; c.health = Math.min(c.maxHealth, c.health + 4);
  c.lifespan = Math.max(c.lifespan, layer + 1 >= 3 ? 75 + layer * 2 : c.lifespan);
  const label = knowsTerm(s, 'Qi Refining') ? `Qi Refining, layer ${layer + 1}` : `a ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'][layer]} layer`;
  say(s, layer === 0 ? 'Something gives way inside you, like a dam in spring. The cold floods out through paths you did not know you had. When you open your eyes, you can hear a beetle walking on the far wall.'
    : `Another wall gives way. ${label}. Your body feels lighter and your ears sharper. Nobody notices. Nobody is meant to.`, 'warm');
  chronicle(s, `Broke through to ${knowsTerm(s, 'Qi Refining') ? `Qi Refining, layer ${layer + 1}` : `the ${['first', 'second', 'third'][layer] || `${layer + 1}th`} layer`} at age ${Math.floor(c.ageMonths / 12)}.`);
  if (knows(s, 'cult.qi_refining')) learnHere(s, 'cult.qi_refining', 'experience');
}

/** Swallow a pill: cold now, poison later. */
export function takePill(s: GameState, qi: number, poison: number) {
  s.char.qi += qi; s.char.toxicity = Math.min(100, s.char.toxicity + poison);
  if (s.char.toxicity > 50 && chance(s, 0.5)) {
    say(s, 'The pill goes down like a hot coal and then like lead. Something heavy settles under your ribs and does not leave.');
    learnHere(s, 'cult.pill_poison', 'experience');
  }
}
