// GOLDEN CORE: five years folding the foundation into a core, then the heavenly tribulation (CLAUDE.md §6.3).
// Heaven sends waves of lightning; heavier karma, more waves. Each wave you choose what to burn to live.
import { defineScene, goto, check, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { condense, canCondense, coreSite, tribulationWaves, wave, formCore, type WaveChoice } from '../../engine/cultivation';
import { learnHere, knowsTerm } from '../../engine/knowledge';
import { after, home } from './flow';
import { startTrial, TRIAL_DONE } from './heartdemons';
import { stonesWord } from './foundation';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location);

export const condenseAction: ChoiceDef = {
  id: 'condense', style: 'special', text: s => knowsTerm(s, 'Golden Core') ? 'Close the door and begin to condense a Golden Core (five years)' : 'Close the door and fold the foundation into something smaller (five years)',
  show: s => canCondense(s), req: s => coreSite(s) ? null : 'Requires: air rich enough (a sect peak, or a leased vein)', hint: 'Five years. Then heaven will notice.',
  run: s => goto(s, 'gc.ready'),
};

defineScene({
  id: 'gc.ready',
  enter: s => {
    say(s, 'The foundation is full to its edges. If you are going to do this, it will take years, and when it is done, the sky will come for you. Everyone knows that much. Nobody you have met has seen it and lived to describe it well.');
    say(s, `You count what you have against it: ${s.char.stones} stones to burn, ${s.char.talismans?.shield || 0} stone-skin talismans${s.sect?.peak === 'formation' ? ', and the peak\'s formation, once' : ''}.`, 'sys');
  },
  choices: () => [
    { id: 'go', style: 'force', text: 'Begin', run: s => {
      say(s, 'You close the door.');
      if (!condense(s)) { if (s.dead) return; after(s, poolOf(s), 0.1); return; }
      startTrial(s, 'core');
    } },
    { id: 'wait', style: 'withdraw', text: 'Not yet', run: s => { say(s, 'You open the door again. The sky is ordinary. For now.'); home(s); } },
  ],
});

defineScene({
  id: 'gc.wave',
  enter: s => {
    const t = s.flags.trib;
    if (t.n === 1) {
      say(s, 'THE TRIBULATION', 'head', 'tribulation');
      say(s, `Clouds gather over the peak from a clear sky, black, turning slowly, and in the middle of them something like an eye that is not quite open. ${t.waves > 5 ? 'They keep gathering long after any sane cloud would stop.' : ''}`);
      learnHere(s, 'cult.tribulation', 'experience');
    }
    say(s, `The ${['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'][t.n]} wave${t.n === t.waves ? ', and you know somehow that it is the last' : ''}.`, 'sys');
  },
  choices: () => [
    { id: 'endure', style: 'force', text: 'Take it on your body', hint: 'Your bones against the sky.', run: s => strike(s, 'endure') },
    { id: 'stones', style: 'bargain', text: s => `Burn ten ${stonesWord(s)} around you as a shield`, show: s => s.char.stones >= 10, run: s => strike(s, 'stones') },
    { id: 'shield', style: 'special', text: 'Tear a stone-skin talisman', show: s => (s.char.talismans?.shield || 0) > 0, run: s => strike(s, 'shield') },
    { id: 'formation', style: 'special', text: s => s.flags.arrayLore && !(s.sect?.peak === 'formation' && s.location === 'coldpine') ? 'Draw a Luoyan array around yourself' : 'Wake the peak\'s formation', show: s => ((s.sect?.peak === 'formation' && s.location === 'coldpine') || !!s.flags.arrayLore) && !s.flags.formationUsed, hint: 'Once.', run: s => strike(s, 'formation') },
  ],
});
// after the heart demons: a clear heart makes the sky's work harder; a crowded one calls more lightning
TRIAL_DONE.core = (s, mod) => {
  const extra = mod <= -0.2 ? 2 : mod < 0 ? 1 : 0;
  s.flags.trib = { n: 1, waves: tribulationWaves(s) + extra };
  if (extra) say(s, 'What you could not face goes up with you, and the sky sees it. The clouds keep gathering.', 'death');
  if (mod >= 0.1) { s.char.health = Math.min(s.char.maxHealth, s.char.health + Math.floor(s.char.maxHealth * 0.2)); say(s, 'Your heart is clear. Whatever comes down, it will find nothing in you to hold on to.', 'warm'); }
  goto(s, 'gc.wave');
};
function strike(s: GameState, how: WaveChoice) {
  const t = s.flags.trib;
  say(s, pick3(s, [
    'The lightning comes down white and then black. When you can see again, your robe is ash and your skin is smoking.',
    'It does not strike once. It strikes and stays, a river of light standing on you, and somewhere inside it something is looking.',
    'The wave hits the ground first and climbs up through you from below. Every one of your teeth hurts.',
  ]), 'death');
  if (!wave(s, t.n, how)) return;
  if (t.n >= t.waves) { delete s.flags.trib; delete s.flags.formationUsed; finishCore(s); return; }
  t.n += 1; goto(s, 'gc.wave');
}
function finishCore(s: GameState) {
  formCore(s);
  say(s, 'The clouds stop turning. They thin. They are gone, and the sky over the peak is an ordinary evening sky with one star in it, low in the north, that does not move. Below your navel, where the foundation was, there is something round, and hot, and heavy as a world.', 'warm', 'goldencore');
  say(s, `A core of the ${['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'][s.char.core]} grade.${s.char.core >= 7 ? ' Somewhere far off, in more than one hall, old people look up from what they are doing.' : ''}`, 'sys');
  learnHere(s, 'cult.golden_core', 'experience');
  if (s.sect) { s.sect.rank = 'elder'; say(s, 'When you come down, the whole sect is on the stairs. Not to greet you. To see. In this country, nobody has done this in four hundred years.'); chronicle(s, 'Became an elder.'); }
  after(s, poolOf(s), 0);
}
const pick3 = (s: GameState, l: string[]) => l[check(s, stat(s, 'luck'), 50) ? 0 : check(s, stat(s, 'luck'), 50) ? 1 : 2];
