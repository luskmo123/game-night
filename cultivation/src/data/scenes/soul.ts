// NASCENT SOUL (update 021; Er Gen cultivation reference: "shatter the core and, against heaven, give birth to
// a nascent soul"; sub-stages are 1-5 tribulations survived). WORLD_BIBLE §3.1: the soul can leave the body,
// flee, or take another body. Lifespan ~1000. On Cangwu, a Nascent Soul is a sect ancestor; in Qianyu, a god.
import { defineScene, goto, bump, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pass } from '../../engine/time';
import { rand } from '../../engine/rng';
const rngOk = (s: GameState, p: number) => rand(s) < Math.max(0.1, Math.min(0.9, p));
import { chanceLine, canShatter, shatter, shatterChance, soulTribReady, soulWaves, soulRise, wave, addTaint, inSoul, type WaveChoice } from '../../engine/cultivation';
import { learnHere, knowsTerm } from '../../engine/knowledge';
import { startTrial, TRIAL_DONE } from './heartdemons';
import { joinSect } from './sect-common';
import { stonesWord } from './foundation';
import { after, home } from './flow';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const named = (s: GameState) => knowsTerm(s, 'Nascent Soul');
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];

/** On the breathing menu at the core's peak, and when the soul is full. */
/** Spare dao infants (update 034, from Beyond the Timescape): one per tribulation survived, one more per four palaces. */
export const infantCap = (s: GameState) => (s.char.soul || 0) + Math.floor((s.char.palaces?.length || 0) / 4);
const INFANT_QI = 30000;
const infantWord = (s: GameState) => (knowsTerm(s, 'dao infant') ? 'a spare dao infant' : 'a second small self');
export const soulActions: ChoiceDef[] = [
  { id: 'infant', style: 'special', text: s => `Close the door and condense ${infantWord(s)} (two years)`, show: s => inSoul(s) && (s.char.infants || 0) < infantCap(s),
    req: s => s.char.qi < INFANT_QI ? `Requires: ${INFANT_QI} in the soul` : null, hint: 'Each one can take a death meant for you. Once.',
    run: s => {
      const c = s.char; pass(s, 24); if (s.dead) return;
      c.qi -= INFANT_QI;
      if (rngOk(s, 0.55 + (c.stats.daoHeart - 50) / 150 - c.taint / 200)) {
        c.infants = (c.infants || 0) + 1;
        say(s, 'Two years of pouring yourself out, very slowly, into a shape. At the end of them there is another small figure sitting inside you, eyes closed, with your face. It is not you. It would die for you. That is all it is for.', 'warm');
        learnHere(s, 'cult.dao_infants', 'experience'); chronicle(s, `Condensed a spare infant at ${Math.floor(c.ageMonths / 12)}. ${c.infants} now.`);
      } else { c.health = Math.max(1, c.health - 60); say(s, 'The shape will not hold. It comes apart in your hands like wet sand, and the qi you poured into it goes with it.', 'death'); }
      after(s, poolOf(s), 0.1);
    } },
  { id: 'shatter', style: 'special', text: s => named(s) ? 'Shatter the core, and give birth to a Nascent Soul' : 'Break the core open, and see what is inside', show: s => canShatter(s), hint: 'Most who try lose the core. Some lose more.', run: s => goto(s, 'ns.ready') },
  { id: 'soultrib', style: 'force', text: s => `Go up to meet the soul's ${ORD[(s.char.soul || 1)]} tribulation`, show: s => soulTribReady(s), hint: 'The sky has been waiting.', run: s => goto(s, 'ns.tribready') },
];

defineScene({
  id: 'ns.ready',
  enter: s => {
    say(s, 'The core is full. It turns in you like a millstone, slower every year. There is a way past it, in the oldest slips, written by people who did not live to see it copied: you break the thing you spent a life making, and hope that something is born from the pieces.');
    const p = shatterChance(s);
    say(s, `${p >= 0.5 ? 'You feel, faintly, that you might.' : p >= 0.3 ? 'You do not know. Nobody does.' : 'Something in you says no. It may be fear. It may be wisdom.'} ${chanceLine(p)} If it fails: one chance in four that you die; otherwise the core cracks.`, 'sys');
  },
  choices: () => [
    { id: 'go', style: 'force', text: 'Close the door, and break it', run: s => startTrial(s, 'soul') },
    { id: 'wait', style: 'withdraw', text: 'Not yet', run: s => { say(s, 'You open your eyes. The core turns on, heavy, whole, and yours.'); home(s); } },
  ],
});
TRIAL_DONE.soul = (s, mod) => goto(s, 'ns.birth', { mod });
defineScene({
  id: 'ns.birth',
  enter: s => say(s, 'You reach inside, to the hot round weight you made, and you take hold of it, and you close your hand.', 'head', 'soulbirth'),
  choices: () => [{ id: 'break', style: 'force', text: 'Break it', run: s => {
    const r = shatter(s, s.scene.data!.mod || 0);
    if (r === 'dead') return;
    if (r === 'born') {
      say(s, 'It cracks. Light comes out of the cracks, and then something small comes out of the light: a figure the size of your thumb, sitting cross-legged, eyes closed, with your face. It opens its eyes. You are looking out of them.', 'warm');
      learnHere(s, 'cult.nascent_soul', 'experience');
      // what the world makes of it (update 054): a sect with a soul in it has an ancestor; a nation with one is a different nation
      if (s.sect) { s.sect.rank = 'ancestor'; say(s, 'When you come out, the sect master is waiting at the door, and kneels, and does not get up until you tell him to. You are not an elder of this sect any more. You are what it is built around.', 'warm'); chronicle(s, `Became the ancestor of the sect at ${Math.floor(s.char.ageMonths / 12)}.`); }
      else { say(s, 'Word goes out, the way it does. Within a year, envoys from three nations have come to ask whether you would consider being their ancestor. They bring gifts that would have bought your village a thousand times.'); s.char.stones += 500; }
      say(s, named(s) ? 'A Nascent Soul. In this country, there is nobody else. In this part of the world, very few.' : 'Something has been born where the core was.', 'warm');
    } else say(s, 'It cracks, and nothing comes out of the cracks but heat, and then not even that. The core is still there, smaller, broken through the middle. You will carry the crack for the rest of your life.', 'death');
    after(s, poolOf(s), 0);
  } }],
});

// ---------- the soul's tribulations ----------
defineScene({
  id: 'ns.tribready',
  enter: s => say(s, `The soul is full. You go up to a high, bare place, because the sky will come wherever you are, and it is better that it does not come down on anyone else. ${soulWaves(s) > 6 ? 'The clouds are already gathering when you get there.' : ''}`),
  choices: () => [
    { id: 'go', style: 'force', text: 'Sit, and wait for it', run: s => { s.flags.strib = { n: 1, waves: soulWaves(s) }; goto(s, 'ns.wave'); } },
    { id: 'wait', style: 'withdraw', text: 'Not yet', run: s => home(s) },
  ],
});
defineScene({
  id: 'ns.wave',
  enter: s => {
    const t = s.flags.strib;
    if (t.n === 1) say(s, 'THE SOUL\'S TRIBULATION', 'head', 'soultrib');
    say(s, `The ${ORD[t.n]} wave${t.n === t.waves ? ', and the last' : ''}. It does not come for your body this time. It comes for the small thing inside.`, 'sys');
  },
  choices: () => [
    { id: 'endure', style: 'force', text: 'Hold the soul still and let it pass through', run: s => strike(s, 'endure') },
    { id: 'stones', style: 'bargain', text: s => `Burn ten ${stonesWord(s)} around you`, show: s => s.char.stones >= 10, run: s => strike(s, 'stones') },
    { id: 'shield', style: 'special', text: 'Tear a stone-skin talisman', show: s => (s.char.talismans?.shield || 0) > 0, run: s => strike(s, 'shield') },
  ],
});
function strike(s: GameState, how: WaveChoice) {
  const t = s.flags.strib;
  say(s, 'The lightning goes into you and looks for the soul, and finds it, and holds it up to the sky like a coin to the light.', 'death');
  // the soul's waves strike as later waves would. Struck down: the tribulation is over. Saved from it (a spare infant took the
  // blow): you are still on the peak and the same wave comes again, as in the core's tribulation (fix 2026-12-16: this used
  // to clear the tribulation and leave you on its page with nothing to answer).
  if (!wave(s, t.n + 2, how)) { if (s.dead) delete s.flags.strib; return; }
  if (t.n >= t.waves) { delete s.flags.strib; soulRise(s); say(s, `The sky lets go. The soul is heavier now, and clearer, and has been tried ${ORD[s.char.soul!]} time${s.char.soul! > 1 ? 's' : ''}.`, 'warm'); after(s, poolOf(s), 0); return; }
  t.n += 1; goto(s, 'ns.wave');
}

// ---------- the body dies; the soul does not ----------
defineScene({
  id: 'ns.flee',
  enter: s => {
    s.flags.fled = (s.flags.fled || 0) + 1;
    say(s, 'YOUR BODY IS DEAD', 'head', 'soulflee');
    say(s, `${s.scene.data!.cause}. Your body is on the ground, and you are not in it. You are small, and light, and cold, and the wind is already pulling at you. A soul without a body lasts days. Perhaps a season.`);
  },
  choices: s => s.flags.soulPromised ? [
    { id: 'thread', style: 'withdraw', text: 'Feel the thread at the back of you pull', run: s => {
      delete s.flags.soulPromised; s.char.beast = null; addTaint(s, 20); s.char.maxHealth = Math.round(s.char.maxHealth * 0.7); s.char.health = Math.round(s.char.maxHealth * 0.5);
      say(s, 'It pulls you west, over the desert, down through the rock under Mo Ling, into a body on a cold table that someone has been keeping for you. Old Kulou leans over you as you open your new eyes. "Welcome home," he says. "You are ours now. You always were."', 'death');
      chronicle(s, 'My body died. The Corpse Court collected my soul and put it in another.'); s.sect = null; s.location = 'moling'; joinSect(s, 'corpsecourt', 'bound soul'); after(s, 'sect:corpsecourt', 0);
    } },
  ] : [
    { id: 'seize', style: 'ruthless', text: 'Find a body nearby, and push its owner out', hint: 'Someone is going to die so that you do not.', run: s => {
      s.char.karma += 3; s.char.maxHealth = Math.round(s.char.maxHealth * 0.6); s.char.health = Math.round(s.char.maxHealth * 0.6); s.char.stats.constitution = Math.max(15, s.char.stats.constitution - 15);
      say(s, 'There is a man on the road, alone. He feels you come into him like cold water into a boat. He fights for a long time, longer than you thought a mortal could. Then he does not. You stand up in him. His hands are wrong. His knees hurt. You will get used to it.', 'death');
      chronicle(s, 'My body died. I took the body of a stranger on the road.'); bump(s, 'daoHeart', -6); after(s, poolOf(s), 0);
    } },
    { id: 'corpse', style: 'plain', text: s => `Pour yourself into ${s.char.beast?.name || 'your refined corpse'}`, show: s => s.char.beast?.kind === 'refined corpse', run: s => {
      const name = s.char.beast!.name; s.char.beast = null; addTaint(s, 15); s.char.maxHealth = Math.round(s.char.maxHealth * 0.8); s.char.health = Math.round(s.char.maxHealth * 0.6);
      say(s, `${name} has been waiting by your body the whole time. It kneels. You go into it the way you would go into a cold house: the threads are yours, the bones are yours, the face is not. It is very strong, and it does not feel anything at all.`, 'death');
      chronicle(s, `My body died. I went into my refined corpse, ${name}.`); after(s, poolOf(s), 0);
    } },
    { id: 'drift', style: 'withdraw', text: 'Drift, and grow a body back from nothing (ten years)', hint: 'The soul will not come back as strong.', run: s => {
      pass(s, 120, { quiet: true }); if (s.dead) return;
      s.char.soul = Math.max(1, (s.char.soul || 1) - 1); s.char.meridians += 1; s.char.maxHealth = Math.round(s.char.maxHealth * 0.7); s.char.health = Math.round(s.char.maxHealth * 0.5);
      say(s, 'Ten years as a wisp in a cave nobody visits, drinking the cold, growing flesh around yourself the way an oyster grows a pearl: one layer at a time, around something that hurts. When you walk out, you are thin and new and wrong, and the world has moved on without you.', 'warm');
      chronicle(s, 'My body died. I spent ten years growing a new one.'); after(s, poolOf(s), 0);
    } },
  ],
});

// the soul carries further than the body: from here on, word reaches anyone, anywhere on this world
export const soulSense = (s: GameState) => inSoul(s);
