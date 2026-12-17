// Mortal life at home (village or the county back lanes). Standing actions, 6–12 per place.
// Events are chosen by situation (place, age, season, family, what you know), never by story progress.
import { springHuntAction } from './body';
import { practice } from '../../engine/body';
import { defineScene, goto, check, bump, hurt, coins, living, remember, meet, type ChoiceDef, nameOf } from '../../engine/core';
import { say, ageYears, chronicle, npcAge, type GameState } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { learnHere, knows, hasUnlock, disproveHere, statusOf } from '../../engine/knowledge';
import { turnOf, TURNS } from '../../engine/turns';
import { bgById } from '../backgrounds';
import { HERBS } from '../herbs';
import { pickRumor } from '../rumors';

export { HUB, home, after } from './flow';
import { after } from './flow';
import { careerActions } from './careers';
import { breathActions } from './walls';
import { marshTravel } from './blackmarsh';
import { ruinsOpen } from '../../engine/world';

const adult = (s: GameState) => ageYears(s) >= 16;
const ROOT_PLACES = TURNS.root;
const ROOT_WHERE: Record<(typeof TURNS.root)[number], string> = { gully: 'in the burned gully', falls: 'under the little falls', graves: 'among the fox graves' };
const famLiving = (s: GameState) => living(s, n => n.family && n.place !== 'gone');
const sweet = (s: GameState) => s.npcs.sweetheart;
export const placeWord = (s: GameState) => (s.location === 'county' ? 'the back lanes' : 'the village');
const testWindow = (s: GameState) => s.t >= s.world.testT - 1 && s.t <= s.world.testT && !s.flags.wentToTest;

/** Built when asked for, not when this file loads: it includes actions defined in files that load later. */
export const HOME_ACTIONS = (): ChoiceDef[] => [
  { id: 'work', text: s => bgById(s.char.background).work.label + (adult(s) && s.char.background !== 'orphan' ? ' (a full share now)' : ''),
    show: s => !s.flags.familyGone,
    run: s => {
      const w = bgById(s.char.background).work;
      // lines about someone who has died are not said any more; the work goes on without them
      const lines = w.text.filter(t => !Object.values(s.npcs).some(n => !n.alive && n.met && t.includes(n.name.split(' ').slice(-2).join(' '))));
      say(s, pick(s, lines.length ? lines : ['You work alone now. Nobody tells you when to stop, and nobody tells you when you are wrong.']));
      const earned = randInt(s, w.coins[0], w.coins[1]) * (adult(s) ? 2 : 1);
      coins(s, earned);
      if (earned) say(s, `You keep ${earned} copper.`, 'sys');
      if (w.train === 'martial') s.char.martial = Math.min(100, s.char.martial + 1);
      if (w.train === 'learning') s.char.learning = Math.min(100, s.char.learning + 1);
      if (w.stat && chance(s, 0.12)) bump(s, w.stat, 1);
      pass(s, 1); after(s);
    } },
  { id: 'labour', text: 'Hire yourself out for day labour', show: s => !!s.flags.familyGone,
    run: s => { say(s, pick(s, ['You carry other people\'s rice for other people\'s coin.', 'You dig a ditch for the headman. He pays late and short.'])); coins(s, randInt(s, 2, 5)); pass(s, 1); after(s); } },
  { id: 'train', text: 'Train your body on the dike path', hint: 'Stones on your back, until you cannot stand.',
    run: s => {
      say(s, pick(s, ['You run the dike with a sack of river stones. Twice you fall into the mud. The third time you do not.',
        'You punch the old willow until your knuckles bleed.', 'You hold a horse stance until your legs stop feeling like legs.']));
      s.char.martial = Math.min(100, s.char.martial + 2);
      if (chance(s, 0.15)) bump(s, 'constitution', 1);
      practice(s, 0.4);   // with a body method, the dike tempers too (update 047)
      if (chance(s, 0.08)) { say(s, 'Something in your shoulder tears with a wet sound.'); if (hurt(s, 8, 'Torn by training')) return; }
      pass(s, 1); after(s);
    } },
  { id: 'boxer', text: s => `Train under ${nameOf(s, 'boxer', 'Iron Arm Gao')} in the Qingli market (5 copper)`, style: 'force',
    show: s => knows(s, 'people.boxer'), req: s => s.char.coins < 5 ? 'Requires: 5 copper' : null,
    run: s => {
      coins(s, -5);
      const g = meet(s.npcs.boxer) || addBoxer(s);
      if (npcAge(s, g) >= 58) say(s, `${g.name} is old now. ${g.sex === 'female' ? 'She' : 'He'} teaches from a stool, and hits just as hard from there.`);
      say(s, pick(s, [`${g.name} makes you hit a sandbag until your wrists swell. "Again," he says. "Again."`, `${g.name} throws you twenty times. The twenty-first time you land on your feet. He nods once.`, `"Fists are for the weak," ${g.name} says. "The strong use whatever is in reach." He hits you with a stool.`]));
      s.char.martial = Math.min(100, s.char.martial + 4); remember(s, g, 'trained', 3);
      practice(s, 0.7);   // a teacher tempers better than stones (update 047)
      learnHere(s, 'people.boxer', 'experience'); learnHere(s, 'place.qingli', 'observation');
      if (chance(s, 0.1)) { say(s, 'He hits too hard once. You hear a rib.'); if (hurt(s, 9, 'Killed in training')) return; }
      pass(s, 1); after(s);
    } },
  { id: 'study', text: s => s.char.background === 'scholar' && s.npcs.father?.alive ? 'Study with your father' : `Sit at the back of ${nameOf(s, 'teacher', 'Teacher Cen')}\'s class (2 copper)`,
    show: s => !!(s.npcs.teacher?.alive || (s.char.background === 'scholar' && s.npcs.father?.alive)),
    req: s => !(s.char.background === 'scholar' && s.npcs.father?.alive) && s.char.coins < 2 ? 'Requires: 2 copper' : null,
    run: s => {
      if (!(s.char.background === 'scholar' && s.npcs.father?.alive)) { coins(s, -2); meet(s.npcs.teacher); }
      say(s, pick(s, [`Characters on a slate. ${nameOf(s, 'teacher', 'Teacher Cen')} hits the boy next to you for sleeping. Then ${s.npcs.teacher?.sex === 'female' ? 'she' : 'he'} hits you for watching.`,
        `You learn the names of the provinces. Ours is last on the list. ${nameOf(s, 'teacher', 'Teacher Cen')} does not pretend otherwise.`,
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
        // family talk is how a child hears about the world
        if (s.t >= s.world.testT - 6 && s.t <= s.world.testT && chance(s, 0.6)) { say(s, `${n.name} says, not looking at you: "The mountain people are coming to Qingli to look at the children. Before the new moon."`, 'narr', 'notice'); learnHere(s, 'event.recruitment', 'conversation', { npcId: n.id, trusted: true }); }
      }
      if (chance(s, 0.2)) bump(s, 'daoHeart', 1);
      pass(s, 1); after(s);
    } },
  { id: 'sweet', text: s => `Find ${sweet(s).name} by the river`,
    show: s => !!(sweet(s)?.alive && sweet(s).met && !s.flags.married && sweet(s).place === s.location),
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
      if (check(s, s.char.stats.sense + s.char.stats.luck / 4, 55)) {
        const h = pick(s, HERBS);
        const years = h.rare && chance(s, 0.15) ? randInt(s, 50, 120) : randInt(s, 3, 20);
        s.char.herbs.push({ name: h.name, years, value: Math.round(h.value * (1 + years / 20)) });
        say(s, `You find ${h.name}, ${years} years old by the rings of its root.${years >= 50 ? ' Your hands shake a little when you dig it out.' : ''}`);
      } else say(s, 'Nothing but bitterweed and fox dung.');
      // the old root (a turn of the world, engine/turns.ts): now and then an old herb-woman talks about it
      if (!s.flags.rootDug && !ROOT_PLACES.some(p => knows(s, `secret.root_${p}`)) && chance(s, 0.06)) {
        say(s, 'On the way down you share your water with an old herb-woman resting on a stone. She has been coming up here for sixty years, she says. Her grandmother told her there is a root up here older than the village, and told her where. She has never found it. "Maybe you will," she says, and tells you.');
        learnHere(s, `secret.root_${turnOf(s, 'root')}`, 'conversation');
      }
      pass(s, 1);
      after(s, 'hills', 0.28);
    } },
  ...ROOT_PLACES.map((p): ChoiceDef => ({ id: `root_${p}`, style: 'observe', text: `Dig for the old root ${ROOT_WHERE[p]}`,
    show: s => !s.flags.rootDug && knows(s, `secret.root_${p}`), hint: 'If it is there, it is worth more than a year of work.',
    run: s => {
      pass(s, 1); if (s.dead) return;
      if (turnOf(s, 'root') === p) {
        const years = randInt(s, 240, 320), h = HERBS.find(x => x.name === 'blood-vein ginseng') || HERBS[0];
        s.char.herbs.push({ name: h.name, years, value: Math.round(h.value * (1 + years / 20)) });
        s.flags.rootDug = true;
        say(s, `It is there. A ${h.name} as thick as your wrist, ${years} years old by the rings, older than the village. It takes you until dark to dig it out without breaking a single hair of it.`, 'warm');
        learnHere(s, `secret.root_${p}`, 'observation'); chronicle(s, `Dug up a ${years}-year-old root ${ROOT_WHERE[p]}.`);
      } else {
        const dream = s.knowledge.records[`secret.root_${p}`]?.sources.some(x => x.type === 'past_life');
        say(s, dream ? 'You dig where the dream said. Nothing. Not even the hole of something taken. As if it had never grown here. Or had never grown here this time.' : 'You dig until your hands bleed. Nothing. The old woman was wrong, or somebody else was quicker.');
        disproveHere(s, `secret.root_${p}`, 'observation');
      }
      after(s, 'hills', 0.2);
    } })),
  // the black cough (a turn of the world): a dream of a parent coughing blood, before it has happened
  { id: 'medicine', style: 'mercy', text: 'Walk to Qingli and buy the red-paper medicine now, for the cough you dreamed of (20 copper)',
    hint: 'Nobody is ill. Yet.', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null,
    show: s => !s.flags.medicineKept && !s.flags.coughSeen && living(s, n => (n.role === 'mother' || n.role === 'father') && n.place === s.location).length > 0
      && ['mother', 'father'].some(r => ['rumor', 'believed'].includes(statusOf(s, `event.cough_${r}`) || '')),
    run: s => {
      coins(s, -20); s.flags.medicineKept = true; learnHere(s, 'place.qingli', 'observation');
      say(s, 'Three days there, three back, for a sickness nobody has. The pharmacist wraps it in red paper and asks who it is for. You put it on the shelf above the stove and do not explain.');
      pass(s, 1); if (s.dead) return; after(s);
    } },
  // the riders (a turn of the world, engine/turns.ts): only someone who remembers another life can know the year
  ...[15, 18].flatMap((a): ChoiceDef[] => {
    const id = `event.raid_${a}`;
    const before = (s: GameState) => s.location === 'village' && ageYears(s) === a - 1 && !s.world.villageBurned && !s.flags.raidWarned
      && (statusOf(s, id) === 'rumor' || statusOf(s, id) === 'believed') && famLiving(s).some(n => n.place === 'village');
    return [
      { id: `raidAway${a}`, style: 'mercy', text: 'Take your family to Qingli for the year, because of the dream (30 copper)', show: before,
        hint: 'A rented room for a year, over a dream. If the dream is wrong, the money is gone.', req: s => s.char.coins < 30 ? 'Requires: 30 copper' : null,
        run: s => {
          coins(s, -30);
          const fam = famLiving(s).filter(n => n.place === 'village');
          for (const n of fam) { n.place = 'county'; remember(s, n, 'dragged us to Qingli for a year over a dream', -5); }
          s.flags.raidAway = fam.map(n => n.id); s.flags.raidWarned = { age: a, how: 'away' }; s.location = 'county';
          say(s, 'You tell them about the riders. You do not tell them how you know, because you do not know how you know. They think you have a fever. In the end they come, because you will not stop crying, and because the room is cheap.');
          pass(s, 1); if (s.dead) return; after(s);
        } },
      { id: `raidWatch${a}`, style: 'observe', text: 'Beg the village head to keep a watch on the dike this year', show: s => before(s) && !s.flags[`raidAsked${a}`],
        hint: 'He will want a reason. You have a dream.',
        run: s => {
          s.flags[`raidAsked${a}`] = true;
          if (check(s, s.char.stats.daoHeart / 2 + s.char.learning / 2 + (knows(s, 'danger.rogues') ? 15 : 0), 45)) {
            s.flags.raidWarned = { age: a, how: 'watch' };
            say(s, 'He listens longer than you expected. In the end he says the Gourd Hills men have been bold this year anyway, and a watchfire costs only wood. There will be two men on the dike every night until the rice is in.');
          } else say(s, 'He laughs, not unkindly, and tells your mother you have been eating green persimmons again.');
          pass(s, 1); if (s.dead) return; after(s);
        } },
    ];
  }),
  { id: 'sell', text: s => `Carry ${s.char.herbs.length} herb${s.char.herbs.length === 1 ? '' : 's'} to the Qingli herb shop`,
    show: s => s.char.herbs.length > 0,
    run: s => {
      const total = s.char.herbs.reduce((n, h) => n + h.value, 0);
      const cut = check(s, s.char.learning + s.char.stats.luck / 2, 50) ? 1 : 0.7;
      const got = Math.round(total * cut);
      learnHere(s, 'place.qingli', 'observation');
      say(s, cut === 1 ? `The herb shop gives you ${got} copper. You count it twice on the road home.` : `The keeper sniffs your roots and offers ${got} copper. You know it is less than they are worth. You take it.`);
      if (s.char.herbs.some(h => h.years >= 50)) {
        say(s, 'The keeper looks at the old root for a long time, then at your face.');
        learnHere(s, 'item.old_herbs', 'observation');
        if (!hasUnlock(s, { kind: 'choice', choiceTag: 'hide_wealth' }) && chance(s, 0.5)) {
          s.char.herbs = []; coins(s, got); pass(s, 1); if (s.dead) return;
          goto(s, 'ev.robbers', { got }); return;
        }
      }
      s.char.herbs = []; coins(s, got);
      pass(s, 1); after(s);
    } },
  { id: 'tea', text: s => s.location === 'county' ? 'Listen to the talk in the teahouse' : 'Listen to the talk at the tea shed',
    run: s => {
      const r = pickRumor(s, 'teashed');
      say(s, `${r.who[0].toUpperCase()}${r.who.slice(1)}: ${r.text}`, 'talk');
      if (r.teaches) learnHere(s, r.teaches, 'rumor', { npcId: `talk:${r.speaker}` });
      if (chance(s, 0.1)) bump(s, 'sense', 1);
      pass(s, 1); after(s, undefined, 0.35);
    } },
  { id: 'sky', text: 'Look up at the night sky', show: s => (s.cooldowns.sky || 0) <= s.t,
    run: s => { s.cooldowns.sky = s.t + 12; goto(s, 'ev.nightSky'); } },
  { id: 'test', text: 'Walk to Qingli County with the other children, for the test', style: 'plain',
    show: s => knows(s, 'event.recruitment') && testWindow(s),
    hint: 'The mountain people look at children and take some away.',
    run: s => { s.flags.wentToTest = true; goto(s, 'rec.square'); } },
  { id: 'riverfork', to: 'riverfork', text: 'Leave home for Riverfork City', style: 'withdraw', hint: 'A week on a reed barge. Nobody there knows you.',
    show: s => knows(s, 'place.riverfork'), req: s => ageYears(s) < 13 ? 'Requires: age 13. The barge men do not take children without their parents.' : null,
    run: s => {
      for (const n of famLiving(s)) remember(s, n, 'left for Riverfork', -5, 2);
      say(s, 'You go down the river on a reed barge, carrying its cargo for your passage. Seven days. Then roofs, more than you can count, and the smell of a thousand cooking fires.', 'narr', 'riverfork');
      pass(s, 1); if (s.dead) return;
      s.location = 'riverfork'; learnHere(s, 'place.riverfork', 'observation'); chronicle(s, 'Left home for Riverfork City.');
      after(s, 'riverfork', 0.2);
    } },
  { id: 'page', text: 'Try to follow the drawings on the torn page', style: 'special', show: s => !!s.flags.tornPage && !s.char.manual,
    run: s => {
      if (s.char.roots.kind === 'none') { say(s, 'You sit the way the drawing sits. You breathe the way the arrows go. Nothing happens. Nothing will ever happen. You understand that, finally, in the middle of a month of trying.'); bump(s, 'daoHeart', 2); }
      else { s.char.manual = 'tornPage'; say(s, 'You sit the way the drawing sits. You breathe the way the arrows go. On the ninth night, something cold follows your breath in.'); learnHere(s, 'world.cultivators', 'book', { itemId: 'torn-page' }); }
      pass(s, 1); after(s, undefined, 0.2);
    } },
  springHuntAction,
  ...breathActions(['You sit somewhere nobody looks and breathe the way the page shows.', 'You breathe behind the woodpile at night, where nobody comes.'], 'Alone. Slow. The air here is thin.'),
  marshTravel,
  { id: 'ruins', text: 'Walk west to the valley where the ruins are open', style: 'force', show: s => ruinsOpen(s) && s.flags.ruinsToken === s.flags.ruinsOpenings && s.char.realm === 'qi', hint: 'Seven in ten die.', run: s => goto(s, 'ru.gate') },
  { id: 'rest', text: 'Rest and let the wound close', show: s => s.char.health < s.char.maxHealth * 0.7,
    run: s => { say(s, 'You lie on the straw and listen to the rain.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); after(s, undefined, 0.15); } },
  { id: 'marry', text: s => `Ask ${sweet(s).name} to marry you`, style: 'mercy',
    show: s => !!(sweet(s)?.alive && sweet(s).met && !s.flags.married && sweet(s).place === s.location && ageYears(s) >= 17),
    req: s => sweet(s).opinion < 55 ? `Requires: ${sweet(s).name} to trust you more` : null,
    run: s => goto(s, 'ev.marriage') },
  { id: 'year', text: 'Live quietly for a year', style: 'withdraw', hint: 'Time moves. The world does not wait for you.',
    show: s => ageYears(s) >= 15,
    run: s => quietYear(s) },
];

defineScene({ id: 'village', choices: () => [...HOME_ACTIONS(), ...careerActions()] });

export function addBoxer(s: GameState) {
  s.npcs.boxer = { id: 'boxer', name: 'Iron Arm Gao', sex: 'male', role: 'boxer', bornT: s.t - 46 * 12, lifespan: 66, alive: true, opinion: 0, fear: 0, memories: [], trait: 'blunt', family: false, met: true, place: 'county', knows: {}, face: 'npc-boxer' };
  return s.npcs.boxer;
}

function quietYear(s: GameState) {
  const before = new Set(living(s, () => true).map(n => n.id));
  const earned = randInt(s, 15, 35) * (s.char.background === 'merchant' ? 2 : 1);
  coins(s, earned);
  pass(s, 12, { quiet: true });
  if (s.dead) return;
  say(s, pick(s, ['A year goes by the way water goes through reeds.', 'Planting, harvest, tax, winter. The year closes like a door.', 'Nothing happens that anyone will remember. That is a kind of luck.']));
  say(s, `You earn ${earned} copper over the year.`, 'sys');
  const gone = [...before].filter(id => !s.npcs[id].alive);
  for (const id of gone) if (s.npcs[id].family || s.npcs[id].met) say(s, `${s.npcs[id].name} is dead. ${s.npcs[id].deathCause}.`, 'death');
  if (!gone.length && famLiving(s).length) say(s, 'Everyone you love is still alive. You do not think to be grateful.', 'warm');
  for (const n of famLiving(s)) remember(s, n, 'a year at home', 2);
  if (s.flags.married) { const kids = living(s, n => n.role === 'child'); if (chance(s, kids.length ? 0.15 : 0.35) && kids.length < 4) { goto(s, 'ev.child'); return; } }
  if (s.world.testHeld && !s.flags.wentToTest && !s.flags.heardTestOver) { s.flags.heardTestOver = true; say(s, 'Somewhere in that year, the mountain people came to Qingli and went away again. You hear about it afterwards, the way you hear about weather in another county.'); }
  chronicleYear(s);
  after(s, undefined, 0.4);
}
const chronicleYear = (s: GameState) => { if (ageYears(s) % 10 === 0) chronicle(s, `Turned ${ageYears(s)} at home.`); };
