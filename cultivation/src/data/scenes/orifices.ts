// ORIFICES (update 033; from the Er Gen reference: Beyond the Timescape's Foundation). A Foundation body has
// 121 orifices. The fires lit at the breakthrough opened thirty each; the rest are opened by hand, a season at
// a time, at a cost. Every thirty more lights one more fire than the breakthrough gave you (one, at most). The
// fifth fire needs the hundred and twenty-first: the orifice between life and death. It can kill you.
import { type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pass } from '../../engine/time';
import { rand, randInt } from '../../engine/rng';
import { inFoundation } from '../../engine/cultivation';
import { learnHere, knowsTerm, isConfirmed } from '../../engine/knowledge';
import { die } from '../../engine/core';
import { after } from './flow';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
export const ORIFICES = 120;   // and one more, the last
/** Orifices open now. Saves from before this update: the fires lit, thirty each. */
export const orificesOf = (s: GameState) => s.char.orifices ?? (s.char.fires || 0) * 30;
/** The fires the breakthrough lit (fixed), and so the most orifices can ever bring: one more, and never past four. */
const litAt = (s: GameState) => (s.char.firesLit ??= s.char.fires || 1);
export const fireLimit = (s: GameState) => Math.min(4, litAt(s) + 1);
const word = (s: GameState) => (knowsTerm(s, 'orifice') ? 'orifices' : 'the closed places in you');
/** The qi one season of opening costs: taken from the Foundation's own fill. */
const COST = 500;

export const orificeActions: ChoiceDef[] = [
  { id: 'orifice', style: 'special', text: s => `Open ${word(s)}, one by one (a season)`,
    show: s => inFoundation(s) && orificesOf(s) < ORIFICES && isConfirmed(s, 'cult.life_fires'),
    req: s => s.char.qi < COST ? `Requires: more in the foundation (${COST})` : null,
    hint: 'Slow and painful. Every thirty may light another fire. Sometimes something tears.',
    run: s => openSome(s, false) },
  { id: 'orificePill', style: 'special', text: s => `Swallow a Vein-Opening Pill and force ${word(s)} open (a season)`,
    show: s => inFoundation(s) && orificesOf(s) < ORIFICES && isConfirmed(s, 'cult.life_fires') && (s.char.pills.vein || 0) > 0,
    req: s => s.char.qi < COST ? `Requires: more in the foundation (${COST})` : null,
    hint: 'Twice as many, and twice the chance of tearing.',
    run: s => openSome(s, true) },
  { id: 'lastOrifice', style: 'force', text: s => knowsTerm(s, 'orifice') ? 'Open the last orifice, the one between life and death' : 'Open the last closed place, the one that feels like a grave',
    show: s => inFoundation(s) && orificesOf(s) >= ORIFICES && (s.char.fires || 0) === 4 && !s.flags.lastOrifice,
    hint: 'A fifth fire. Almost no one has ever done it. Most who try are not there afterwards.',
    run: s => lastOrifice(s) },
];

function openSome(s: GameState, pill: boolean) {
  const c = s.char;
  pass(s, 3); if (s.dead) return;
  c.qi = Math.max(0, c.qi - COST); if (pill) c.pills.vein -= 1;
  const n = Math.max(1, Math.round((randInt(s, 2, 5) + c.stats.constitution / 25) * (pill ? 2 : 1)));
  if (rand(s) < (pill ? 0.16 : 0.08)) {
    c.meridians += 1; c.injuredMonths = Math.max(c.injuredMonths, 3); c.health = Math.max(1, c.health - 20);
    say(s, 'Something gives that should not have. A thread of pain runs from the place you were working, out along your arm, and stays.', 'death');
    chronicle(s, `Tore a meridian opening ${word(s)} at age ${ageYears(s)}.`);
    after(s, poolOf(s), 0.1); return;
  }
  const before = orificesOf(s); c.orifices = Math.min(ORIFICES, before + n);
  say(s, n >= 6 ? `${c.orifices - before} of them open in one season, one after another, like doors down a long corridor.` : 'A few open, each one like pulling a nail out of your own bone with your fingers.');
  learnHere(s, 'cult.orifices', 'experience');
  // every thirty: another fire, up to one more than the breakthrough gave
  const fires = Math.min(fireLimit(s), Math.floor(c.orifices / 30));
  if (fires > c.fires) {
    c.fires = fires; c.lifespan += 15;
    say(s, `Behind the last one, something catches. ${['', '', 'A second fire', 'A third fire', 'A fourth fire'][fires]}, small at first, then not small. The others lean towards it.`, 'warm');
    chronicle(s, `Lit a ${['', '', 'second', 'third', 'fourth'][fires]} life fire, at age ${ageYears(s)}, by opening ${word(s)}.`);
  } else if (Math.floor(c.orifices / 30) > c.fires && c.fires >= fireLimit(s) && !s.flags.fireCeilingSaid) {
    s.flags.fireCeilingSaid = true;
    say(s, 'Thirty more are open, and nothing catches. Whatever your breakthrough decided, it decided. The rest only make the fires you have burn cleaner.');
  }
  after(s, poolOf(s), 0.2);
}
function lastOrifice(s: GameState) {
  const c = s.char; s.flags.lastOrifice = true;
  pass(s, 12); if (s.dead) return;
  const p = 0.3 + (c.stats.daoHeart - 50) / 150 + (c.stats.constitution - 50) / 200 - c.taint / 150 - c.meridians * 0.05;
  if (rand(s) < Math.max(0.05, Math.min(0.7, p))) {
    c.orifices = ORIFICES + 1; c.fires = 5; c.lifespan += 40; c.maxHealth += 60; c.health = c.maxHealth;
    say(s, 'It does not open. You go through it. For a year you are on the far side of something, and the dead there are very polite. Then you are back, and there are five fires in you, and one of them is a colour fire is not.', 'warm');
    chronicle(s, `Opened the orifice between life and death at age ${ageYears(s)}. Five life fires.`);
  } else if (rand(s) < 0.45) {
    die(s, 'Went through the orifice between life and death, and did not come back', 'You go through it. On the far side the dead are very polite, and they do not let you leave.');
    return;
  } else {
    c.orifices = ORIFICES - 10; c.meridians += 2; c.injuredMonths = Math.max(c.injuredMonths, 24); c.health = 1;
    say(s, 'It throws you back. Ten of the others close again behind you, and you lie on the floor for two years learning to breathe.', 'death');
    chronicle(s, `Tried the orifice between life and death at age ${ageYears(s)}, and was thrown back.`);
  }
  after(s, poolOf(s), 0.1);
}
