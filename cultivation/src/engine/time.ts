// Time is the real enemy (Tone pillar 2): months pass, everyone ages, people die while you are busy.
import { say, ageYears, npcAge, type GameState } from './state';
import { rand, chance, pick } from './rng';
import { die, npcDies, living } from './core';
import { asTick } from './knowledge';

/** Family, spouses, sworn bonds, a master or disciple, or anyone who likes you and whom you have met. */
export const closeTo = (s: GameState, n: { family: boolean; role: string; met: boolean; opinion: number; id: string; bonds?: string[] } & Record<string, any>) =>
  n.family || n.role === 'spouse' || (n.met && n.opinion >= 40) || s.flags.master === n.id || ((n as any).bonds || []).length > 0;
import { worldYear, worldMonth } from './world';

/** Advance time month by month. Stops early if the player dies. Returns months actually passed. */
export function pass(s: GameState, months: number, opts: { quiet?: boolean } = {}): number {
  let done = 0;
  // pure time passage: the knowledge engine refuses to learn anything inside a tick
  asTick(() => {
    for (let i = 0; i < months && !s.dead; i++) {
      s.t += 1; s.char.ageMonths += 1; s.playMonths += 1; done++;
      monthTick(s, opts.quiet === true);
      worldMonth(s);
      if (s.t % 12 === 0) worldYear(s);
    }
  });
  return done;
}

function monthTick(s: GameState, quiet: boolean) {
  const c = s.char;
  // healing
  if (c.injuredMonths > 0) c.injuredMonths -= 1;
  const healRate = c.injuredMonths > 0 ? 1 : 3 + Math.floor(c.stats.constitution / 25);
  c.health = Math.min(c.maxHealth, c.health + healRate);
  // pill poison fades slowly on its own
  if (c.toxicity > 0) c.toxicity = Math.max(0, c.toxicity - 0.5);
  if (c.toxicity >= 80 && chance(s, 0.05)) { c.health = Math.max(1, c.health - 5); if (!quiet) say(s, 'Your skin has a grey sheen. In the mornings you cough something dark.'); }
  // winter is hard on the poor
  if ((s.t % 12) === 11 && c.coins < 3 && c.background === 'orphan' && chance(s, 0.25)) {
    c.health = Math.max(1, c.health - 8);
    if (!quiet) say(s, 'The winter is long. You sleep against a dog for warmth. Some mornings you are not sure you will stand up.');
  }
  // the people around you age and die. Those close to you fall ill first, so there is time to see it coming
  for (const n of living(s, () => true)) {
    const a = npcAge(s, n);
    if (n.ailing) {
      n.ailing.left -= 1;
      if (n.ailing.left > 0) continue;
      const curable = n.ailing.cause !== 'Old age';
      if (curable && rand(s) < Math.min(0.85, 0.15 + (n.ailing.treated || 0) * 0.3)) { delete n.ailing; continue; }   // they get better
      const cause = n.ailing.cause; delete n.ailing;
      npcDies(s, n, cause, n.family ? `${n.name} dies. ${cause}.` : undefined); continue;
    }
    if (closeTo(s, n) && a >= n.lifespan - 1) { n.ailing = { cause: 'Old age', left: 12, hidden: false }; continue; }
    if (a >= n.lifespan) { npcDies(s, n, 'Old age', n.family ? `${n.name} does not wake one morning. ${pronoun(n)} was ${a}.` : undefined); continue; }
    const risk = a < 30 ? 0.0003 : a < 45 ? 0.0007 : a < 60 ? 0.0018 : 0.006;
    if (rand(s) < risk) {
      const cause = pick(s, ['A fever', 'A cough that would not stop', 'A fall', 'Bad water', 'A wound that festered']);
      if (closeTo(s, n)) { n.ailing = { cause, left: 2 + Math.floor(rand(s) * 7), hidden: rand(s) < (['proud', 'cold', 'silent', 'stubborn'].includes(n.trait) ? 0.6 : 0.25) }; continue; }
      npcDies(s, n, cause, n.family ? `${n.name} dies. ${cause}. It took eleven days.` : undefined);
    }
  }
  // old age: the last tenth of a lifespan is twilight
  const age = ageYears(s);
  if (age >= c.lifespan) { die(s, 'Old age', 'You lie down in the afternoon sun and do not get up. Your lifespan has run out.'); return; }
  if (age >= c.lifespan * 0.9 && !s.flags.twilight) {
    s.flags.twilight = true;
    say(s, 'You notice you can no longer hear the river from the door. Your hands shake when you hold the bowl. Somewhere, a date has been set.');
  }
}

export const pronoun = (n: { sex: string }) => (n.sex === 'female' ? 'She' : 'He');
