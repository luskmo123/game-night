// GOLDEN CORE: five years folding the foundation into a core, then the heavenly tribulation (CLAUDE.md §6.3).
// Heaven sends waves of lightning; heavier karma, more waves. Each wave you choose what to burn to live.
import { defineScene, goto, check, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { condense, condenseChance, pct, canCondense, coreSite, tribulationWaves, wave, formCore, inCore, inSoul, type WaveChoice } from '../../engine/cultivation';
import { palaceCount, palaceCap, palaceQi, anchored } from '../../engine/palaces';
import { pass } from '../../engine/time';
import { rand } from '../../engine/rng';
import { ARTS } from '../arts';
import { GEAR, SLOTS } from '../gear';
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
    say(s, `Chance the core forms: ${pct(condenseChance(s))}. Then the lightning, which is its own danger.`, 'sys');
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

// ---------- heavenly palaces (update 032) ----------
// A year behind a closed door, and something of yours placed inside the core for good. Fires decide how many.
const palaceWord = (s: GameState) => (knowsTerm(s, 'heavenly palace') ? 'a heavenly palace' : 'a room of light inside the core');
export const palaceAction: ChoiceDef = {
  id: 'palace', style: 'special', text: s => `Close the door and open ${palaceWord(s)} (a year)`,
  show: s => inCore(s) && !inSoul(s) && palaceCount(s) < palaceCap(s),
  req: s => s.char.qi < palaceQi(s) ? `Requires: a fuller core (${palaceQi(s)})` : anchorsOf(s).length ? null : 'Requires: something to put in it',
  hint: 'It must hold something of yours, for good. What you put in it, you do not take out.',
  run: s => goto(s, 'gc.palace'),
};
interface Anchor { key: string; name: string; text: string; give: (s: GameState) => void }
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
function anchorsOf(s: GameState): Anchor[] {
  const c = s.char, out: Anchor[] = [];
  for (const id of c.arts) if (ARTS[id] && !anchored(s, `art:${id}`)) out.push({ key: `art:${id}`, name: ARTS[id].name, text: `${ARTS[id].name}, the art your body knows`, give: () => {} });
  if (c.manual && !anchored(s, 'manual')) out.push({ key: 'manual', name: 'the way you breathe',   // never the method's own name: it can carry a sect's name the character has not learned
 text: 'the way you breathe, so the core breathes it with you', give: () => {} });
  for (const slot of SLOTS) { const id = c.gear?.[slot]; const g = id ? GEAR[id] : undefined; if (g?.needsQi && !anchored(s, `gear:${g.id}`)) out.push({ key: `gear:${g.id}`, name: g.name, text: `${g.name}, bound into you; it will never come off again`, give: () => {} }); }
  if (c.beast && !anchored(s, 'beast')) out.push({ key: 'beast', name: c.beast.name, text: `${c.beast.name}: a thread of the ${c.beast.kind} kept in you`, give: s => { s.char.beast!.power = Math.round(s.char.beast!.power * 1.5); } });
  const hi = c.herbs.findIndex(h => h.years >= 300);
  if (hi >= 0) out.push({ key: 'herb', name: `a ${c.herbs[hi].years}-year ${c.herbs[hi].name}`, text: `the ${c.herbs[hi].years}-year ${c.herbs[hi].name}, burned whole into the walls`, give: s => { const i = s.char.herbs.findIndex(h => h.years >= 300); if (i >= 0) s.char.herbs.splice(i, 1); s.char.maxHealth += 60; s.char.health += 60; } });
  for (const n of Object.values(s.npcs)) if (!n.alive && n.heard && (n.family || n.role === 'spouse' || n.opinion >= 40) && !anchored(s, `memory:${n.id}`))
    out.push({ key: `memory:${n.id}`, name: `the memory of ${n.name}`, text: `the memory of ${n.name}, whole, so it can never wear away`, give: s => { s.char.stats.daoHeart = Math.min(100, s.char.stats.daoHeart + 6); } });
  return out;
}
defineScene({
  id: 'gc.palace',
  enter: s => say(s, `The core is full enough. Somewhere inside it there is a wall that is thinner than the rest, and behind it, a room that has never been opened. If you open it, it must hold something of yours, or it falls in on itself. Room ${palaceCount(s) + 1} of the ${palaceCap(s)} your fires allow.`),
  choices: s => [
    ...anchorsOf(s).slice(0, 7).map(a => ({ id: `a:${a.key}`, style: 'special' as const, text: `Place ${a.text}`, run: (s: GameState) => openPalace(s, a) })),
    { id: 'no', style: 'withdraw' as const, text: 'Not yet', run: (s: GameState) => after(s, poolOf(s), 0) },
  ],
});
function openPalace(s: GameState, a: Anchor) {
  const c = s.char;
  pass(s, 12); if (s.dead) return;
  const p = 0.6 + c.core * 0.03 + (c.stats.daoHeart - 50) / 200 - c.taint / 200 - c.meridians * 0.05;
  if (rand(s) >= Math.max(0.15, Math.min(0.95, p))) {
    c.qi = Math.floor(c.qi - palaceQi(s) / 2); c.health = Math.max(1, c.health - 40); c.injuredMonths = Math.max(c.injuredMonths, 6);
    say(s, 'The wall gives, and then closes again, like a mouth. A year, and half the qi you spent, and nothing to show but blood in your mouth.', 'death');
    after(s, poolOf(s), 0.1); return;
  }
  c.qi -= palaceQi(s); a.give(s);
  (c.palaces ||= []).push({ anchor: a.key, name: a.name, t: s.t });
  c.maxHealth += 25; c.health += 25; c.lifespan += 15;
  say(s, `The wall opens. Behind it a room of light, empty and very old, as if it had always been waiting. You put ${a.name} in it, and it stays.`, 'warm');
  learnHere(s, 'cult.palaces', 'experience');
  chronicle(s, `Opened the ${ORD[c.palaces.length - 1]} palace in the core, and placed ${a.name} in it.`);
  after(s, poolOf(s), 0);
}
