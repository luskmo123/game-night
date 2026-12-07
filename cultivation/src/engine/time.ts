// Time is the real enemy (Tone pillar 2): months pass, everyone ages, people die while you are busy.
import { MONTH_HOOKS } from './hooks';
import { ATLAS } from '../data/atlas';
import { petMonth } from '../data/scenes/pets';
import { say, ageYears, npcAge, type GameState } from './state';
import { rand, chance, pick } from './rng';
import { die, npcDies, living, livesTo, ENDS, markNpc, MARK_ILL, type Mark } from './core';
/** Places that leave something in a cultivator who lives there. */
const PLACE_MARK: Record<string, Mark> = Object.fromEntries(Object.entries(ATLAS).filter(([, p]) => p.mark).map(([id, p]) => [id, p.mark!]));   // data/atlas.ts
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
  for (const h of MONTH_HOOKS) h(s, quiet);
  // healing
  if (c.injuredMonths > 0) c.injuredMonths -= 1;
  // the body path (update 046): bone that does not break heals sooner; quick blood heals much sooner
  const BL = c.body?.level || 0;
  if (c.injuredMonths > 0 && (BL >= 26 || (BL >= 10 && chance(s, 0.5)))) c.injuredMonths -= 1;
  const healRate = (c.injuredMonths > 0 ? 1 : 3 + Math.floor(c.stats.constitution / 25)) * (BL >= 26 ? 2 : 1);
  c.health = Math.min(c.maxHealth, c.health + healRate);
  // pill poison fades slowly on its own
  if (c.toxicity > 0) c.toxicity = Math.max(0, c.toxicity - 0.5 - (BL >= 16 ? 0.3 * Math.min(5, Math.floor((BL - 16) / 2) + 1) : 0));   // each furnace lit burns some off
  if (c.toxicity >= 80 && chance(s, 0.05)) { c.health = Math.max(1, c.health - 5); if (!quiet) say(s, 'Your skin has a grey sheen. In the mornings you cough something dark.'); }
  // winter is hard on the poor
  if ((s.t % 12) === 11 && c.coins < 3 && c.background === 'orphan' && chance(s, 0.25)) {
    c.health = Math.max(1, c.health - 8);
    if (!quiet) say(s, 'The winter is long. You sleep against a dog for warmth. Some mornings you are not sure you will stand up.');
  }
  petMonth(s);   // your companion heals, ages, grows on what it grows on (data/scenes/pets.ts)
  // the people around you age and die. Those close to you fall ill first, so there is time to see it coming
  for (const n of living(s, () => true)) {
    const a = npcAge(s, n);
    if (n.ailing) {
      n.ailing.left -= 1;
      if (n.ailing.left > 0) continue;
      const cause0 = n.ailing.cause;
      // a third get better on their own; care helps more
      if (!ENDS.test(cause0) && rand(s) < Math.min(0.9, 0.35 + (n.ailing.treated || 0) * 0.25)) { delete n.ailing; continue; }   // they get better
      // a cultivator at the end of their years makes one last try for the next realm, and a few make it
      if (cause0 === 'The end of their years') {
        delete n.ailing;
        const L = n.layer || 0;
        if (rand(s) < 0.15 + (n.growth || 0) * 0.1) {
          if (L >= 13 && L < 16) n.layer = 16; else if (L >= 16 && L < 26 && rand(s) < 0.3) n.layer = 26; else { n.layer = L + 1; n.lifespan = livesTo(n) + 10; }
          ((n as any).life ||= []).push({ t: s.t, text: 'went into seclusion at the end of their years, and came out again, younger' });
          continue;
        }
        npcDies(s, n, 'Died in seclusion, trying to break through before the years ran out', n.family ? `${n.name} does not come out of seclusion. When they open the door, ${pronoun(n).toLowerCase()} is sitting upright, and has been dead some time.` : undefined); continue;
      }
      const cause = cause0; delete n.ailing;
      npcDies(s, n, cause, n.family ? `${n.name} dies. ${cause}.` : undefined); continue;
    }
    // nobody simply drops dead (update 034). Age comes as a last year of decline; illness has a course and signs,
    // and may pass. Killings come from what happens between people (engine/npclife.ts), never from a dice roll here.
    const cult = (n.layer || 0) >= 1;
    if (a >= livesTo(n) - 1) { n.ailing = { cause: cult ? 'The end of their years' : 'Old age', left: 12, hidden: cult && rand(s) < 0.5 }; continue; }
    // a cultivator's body does not catch fevers. It fails only from what their life put into it (marks), and rarely.
    if (cult) {
      const where = PLACE_MARK[n.place]; if (where && rand(s) < 0.01) markNpc(n, where);
      const marks = Object.entries(((n as any).marks || {}) as Record<string, number>).filter(([, v]) => v > 0);
      const total = marks.reduce((t, [, v]) => t + v, 0);
      if (total && rand(s) < 0.002 * total) {
        let r = rand(s) * total, m = marks[0][0];
        for (const [k, v] of marks) { if ((r -= v) <= 0) { m = k; break; } }
        (n as any).marks[m] -= 1;
        n.ailing = { cause: MARK_ILL[m as Mark], left: 3 + Math.floor(rand(s) * 9), hidden: rand(s) < (['proud', 'cold', 'silent', 'stubborn'].includes(n.trait) ? 0.7 : 0.4) };
      }
      continue;
    }
    const poor = ((n as any).fortune || 0) < 0 ? 1.5 : 1, part = a / livesTo(n);
    const risk = (part < 0.4 ? 0.0002 : part < 0.6 ? 0.0003 : part < 0.8 ? 0.0007 : 0.002) * poor;
    if (rand(s) < risk) {
      const cause = pick(s, ['A fever', 'A cough that would not stop', 'Bad water', 'A wound that festered', 'A growth in the belly']);
      n.ailing = { cause, left: 2 + Math.floor(rand(s) * 7), hidden: rand(s) < (['proud', 'cold', 'silent', 'stubborn'].includes(n.trait) ? 0.6 : 0.25) };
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
