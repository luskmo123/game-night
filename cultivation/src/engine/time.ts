// Time is the real enemy (Tone pillar 2): months pass, everyone ages, people die while you are busy.
import { say, ageYears, npcAge, type GameState } from './state';
import { rand, chance, pick } from './rng';
import { die, npcDies, living } from './core';
import { asTick } from './knowledge';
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
  // the people around you age and die
  for (const n of living(s, () => true)) {
    const a = npcAge(s, n);
    if (a >= n.lifespan) { npcDies(s, n, 'Old age', n.family ? `${n.name} does not wake one morning. ${pronoun(n)} was ${a}.` : undefined); continue; }
    const risk = a < 30 ? 0.0003 : a < 45 ? 0.0007 : a < 60 ? 0.0018 : 0.006;
    if (rand(s) < risk) {
      const cause = pick(s, ['A fever', 'A cough that would not stop', 'A fall', 'Bad water', 'A wound that festered']);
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
