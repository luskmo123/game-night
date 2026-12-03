// Mortal life in the village: the standing actions (6–12 per location, NPCS_AND_CHOICES B3).
import { defineScene, goto, check, bump, hurt, coins, living, remember, type ChoiceDef } from '../../engine/core';
import { say, ageYears, type GameState } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { rollEvent } from '../../engine/events';
import { bgById } from '../backgrounds';
import { HERBS } from '../herbs';
import { rumorFor } from '../rumors';

/** After any action that spends time: fixed timeline events first, then maybe a random event, else back home. */
export function after(s: GameState, pool: 'village' | 'hills' = 'village', p = 0.3) {
  if (s.dead) return;
  if (!s.flags.recruitDone && s.char.ageMonths >= 14 * 12 + 2) { s.flags.recruitDone = true; goto(s, 'rec.notice'); return; }
  if (rollEvent(s, pool, p)) return;
  goto(s, 'village');
}

const adult = (s: GameState) => ageYears(s) >= 16;
const famLiving = (s: GameState) => living(s, n => n.family);
const sweet = (s: GameState) => s.npcs.sweetheart;

export const VILLAGE_ACTIONS: ChoiceDef[] = [
  { id: 'work', text: s => bgById(s.char.background).work.label + (adult(s) && s.char.background !== 'orphan' ? ' (a full share now)' : ''),
    run: s => {
      const w = bgById(s.char.background).work;
      say(s, pick(s, w.text));
      const earned = randInt(s, w.coins[0], w.coins[1]) * (adult(s) ? 2 : 1);
      coins(s, earned);
      if (earned) say(s, `You keep ${earned} copper.`, 'sys');
      if (w.train === 'martial') s.char.martial = Math.min(100, s.char.martial + 1);
      if (w.train === 'learning') s.char.learning = Math.min(100, s.char.learning + 1);
      if (w.stat && chance(s, 0.12)) bump(s, w.stat, 1);
      pass(s, 1); after(s);
    } },
  { id: 'train', text: 'Train your body on the dike path', hint: 'Stones on your back, until you cannot stand.',
    run: s => {
      say(s, pick(s, ['You run the dike with a sack of river stones. Twice you fall into the mud. The third time you do not.',
        'You punch the old willow until your knuckles bleed, the way the travelling boxer did last spring.',
        'You hold a horse stance until your legs stop feeling like legs.']));
      s.char.martial = Math.min(100, s.char.martial + 2);
      if (chance(s, 0.15)) bump(s, 'constitution', 1);
      if (chance(s, 0.08)) { say(s, 'Something in your shoulder tears with a wet sound.'); hurt(s, 8, 'Torn by training'); }
      pass(s, 1); after(s);
    } },
  { id: 'study', text: s => s.char.background === 'scholar' ? 'Study with your father' : 'Sit at the back of Teacher Cen\'s class (2 copper)',
    show: s => s.npcs.teacher?.alive || s.char.background === 'scholar',
    req: s => s.char.background !== 'scholar' && s.char.coins < 2 ? 'Requires: 2 copper' : null,
    run: s => {
      if (s.char.background !== 'scholar') coins(s, -2);
      say(s, pick(s, ['Characters on a slate. Teacher Cen hits the boy next to you for sleeping. Then he hits you for watching.',
        'You learn the names of the Nine Graded Nations. Qianyu is last on the list. Teacher Cen does not pretend otherwise.',
        'A text about the duties of children to parents. You copy it twice. Something stays.']));
      s.char.learning = Math.min(100, s.char.learning + 2);
      if (chance(s, 0.15)) bump(s, 'comprehension', 1);
      pass(s, 1); after(s);
    } },
  { id: 'family', text: s => famLiving(s).length ? 'Spend the month with your family' : 'Sit with the people you still have',
    run: s => {
      const fam = famLiving(s);
      if (!fam.length) { say(s, 'You sit by the river. Nobody comes to call you home for dinner.'); bump(s, 'daoHeart', 1); }
      else {
        const n = pick(s, fam);
        say(s, pick(s, [`You mend the roof with ${n.name}. Neither of you says much. It is a good month.`,
          `${n.name} is ill for a week. You carry water and cook badly. ${n.sex === 'female' ? 'She' : 'He'} eats it anyway.`,
          `You walk to the market with ${n.name}. Nothing is bought. Something is shared.`]), 'warm');
        for (const f of fam) remember(s, f, 'spent a month at home', 4);
      }
      if (chance(s, 0.2)) bump(s, 'daoHeart', 1);
      pass(s, 1); after(s);
    } },
  { id: 'sweet', text: s => `Find ${sweet(s).name} by the river`,
    show: s => sweet(s)?.alive && s.flags.metSweet && !s.flags.married,
    run: s => {
      const n = sweet(s);
      say(s, pick(s, [`${n.name} is washing clothes at the flat stones. You help. You are bad at it. ${n.sex === 'female' ? 'She' : 'He'} laughs at you once, quietly.`,
        `You sit on the dike with ${n.name} and watch the reed fires across the marsh. Neither of you speaks. It is not awkward.`,
        `${n.name} asks what you will do when you are grown. You do not have an answer.`]), 'warm');
      remember(s, n, 'spent time by the river', 6);
      pass(s, 1); after(s);
    } },
  { id: 'hills', text: 'Gather herbs in the low hills', hint: 'Wolves come down in the cold months.',
    run: s => {
      say(s, pick(s, ['You climb into the low hills with a basket and a knife.', 'Mist on the hill path. You go anyway.']));
      const found = check(s, s.char.stats.sense + s.char.stats.luck / 4, 55);
      if (found) {
        const h = pick(s, HERBS);
        const years = h.rare && chance(s, 0.15) ? randInt(s, 50, 120) : randInt(s, 3, 20);
        s.char.herbs.push({ name: h.name, years, value: Math.round(h.value * (1 + years / 20)) });
        say(s, `You find ${h.name}, ${years} years old by the rings of its root.${years >= 50 ? ' Your hands shake a little when you dig it out.' : ''}`);
      } else say(s, 'Nothing but bitterweed and fox dung.');
      pass(s, 1);
      after(s, 'hills', 0.28);
    } },
  { id: 'sell', text: s => `Carry ${s.char.herbs.length} herb${s.char.herbs.length === 1 ? '' : 's'} to the Qingli County market`,
    show: s => s.char.herbs.length > 0,
    run: s => {
      const total = s.char.herbs.reduce((n, h) => n + h.value, 0);
      const cut = check(s, s.char.learning + s.char.stats.luck / 2, 50) ? 1 : 0.7;
      const got = Math.round(total * cut);
      say(s, cut === 1 ? `The herb shop in Qingli gives you ${got} copper. You count it twice on the road home.` : `The herb shop keeper sniffs your roots and offers ${got} copper. You know it is less than they are worth. You take it.`);
      if (s.char.herbs.some(h => h.years >= 50)) say(s, 'The keeper looks at the old root for a long time, then at your face. You leave quickly.', 'sys');
      s.char.herbs = []; coins(s, got);
      pass(s, 1); after(s);
    } },
  { id: 'tea', text: 'Listen to the talk at the tea shed',
    run: s => { say(s, rumorFor(s)); if (chance(s, 0.1)) bump(s, 'sense', 1); pass(s, 1); after(s, 'village', 0.35); } },
  { id: 'sky', text: 'Look up at the night sky',
    show: s => (s.cooldowns.sky || 0) <= s.t,
    run: s => { s.cooldowns.sky = s.t + 12; goto(s, 'ev.nightSky'); } },
  { id: 'rest', text: 'Rest and let the wound close', show: s => s.char.health < s.char.maxHealth * 0.7,
    run: s => { say(s, 'You lie on the straw and listen to the rain.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); after(s, 'village', 0.15); } },
  { id: 'marry', text: s => `Ask ${sweet(s).name} to marry you`, style: 'mercy',
    show: s => !!(sweet(s)?.alive && s.flags.metSweet && !s.flags.married && !s.flags.joinedSect && ageYears(s) >= 17),
    req: s => sweet(s).opinion < 55 ? `Requires: ${sweet(s).name} to trust you more` : null,
    run: s => goto(s, 'ev.marriage') },
  { id: 'year', text: 'Live quietly for a year', style: 'withdraw', hint: 'Time moves. The world does not wait for you.',
    show: s => ageYears(s) >= 15,
    run: s => quietYear(s) },
];

defineScene({ id: 'village', choices: () => VILLAGE_ACTIONS });

function quietYear(s: GameState) {
  const before = new Set(living(s, () => true).map(n => n.id));
  const earned = randInt(s, 15, 35) * (s.char.background === 'merchant' ? 2 : 1);
  coins(s, earned);
  pass(s, 12, { quiet: true });
  if (s.dead) return;
  say(s, pick(s, ['A year goes by the way water goes through reeds.', 'Planting, harvest, tax, winter. The year closes like a door.', 'Nothing happens that anyone will remember. That is a kind of luck.']));
  say(s, `You earn ${earned} copper over the year.`, 'sys');
  const gone = [...before].filter(id => !s.npcs[id].alive);
  if (!gone.length && famLiving(s).length) say(s, 'Everyone you love is still alive. You do not think to be grateful.', 'warm');
  for (const n of famLiving(s)) remember(s, n, 'a year at home', 2);
  if (s.flags.married) { const kids = living(s, n => n.role === 'child'); if (chance(s, kids.length ? 0.15 : 0.35) && kids.length < 4) goto(s, 'ev.child'); else after(s, 'village', 0.4); return; }
  after(s, 'village', 0.4);
}
