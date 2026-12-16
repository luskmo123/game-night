// RIVERFORK CITY — the mortal city downriver. Docks, warehouses, thieves, tea houses.
// A second home for lives that leave the village: refugees, runaways, deserters, orphans.
import { defineScene, goto, check, bump, hurt, coins, remember, stat, addNpc, meet } from '../../engine/core';
import { say, ageYears, chronicle, type GameState } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { breathActions } from './walls';
import { remembered } from '../../engine/enemies';
import { capitalTravel } from './capital';
import { pawnPage } from './chances';
import { desertRoad } from './abroad';
import { marshTravel } from './blackmarsh';
import { learnHere, knows } from '../../engine/knowledge';
import { pickRumor } from '../rumors';
import { after } from './flow';
import { careerActions } from './careers';

const back = (s: GameState, p = 0.3) => after(s, 'riverfork', p);

defineScene({
  id: 'riverfork',
  choices: () => [
    ...careerActions(),
    { id: 'docks', text: 'Carry sacks on the docks', run: s => { say(s, pick(s, ['Salt sacks from dawn to dark. The foreman pays by the sack and cheats by the count.', 'A crate slips on the gangplank and takes a man\'s leg off at the knee. Work stops for the time it takes to drag him away.'])); coins(s, randInt(s, 3, 7)); if (chance(s, 0.12)) bump(s, 'constitution', 1); pass(s, 1); back(s); } },
    { id: 'beg', text: 'Beg at the temple gate', show: s => s.char.coins < 10, run: s => { say(s, pick(s, ['A merchant\'s wife drops two coppers without looking.', 'Older beggars move you along with their sticks.'])); coins(s, randInt(s, 0, 3)); pass(s, 1); back(s); } },
    { id: 'tea', text: 'Listen in the dockside tea houses', style: 'observe', run: s => {
      const r = pickRumor(s, 'riverfork');
      say(s, `${r.who[0].toUpperCase()}${r.who.slice(1)}: ${r.text}`, 'talk');
      if (r.teaches) learnHere(s, r.teaches, 'rumor', { npcId: `riverfork:${r.speaker}` });
      pass(s, 1); back(s, 0.3);
    } },
    { id: 'friend', text: s => `Find ${s.npcs.friend?.name} in the alleys`, show: s => !!(s.npcs.friend?.alive && s.npcs.friend.place === 'riverfork'), style: 'mercy', run: s => {
      const f = s.npcs.friend;
      say(s, pick(s, [`${f.name} has a knife now and a crew of three boys who do what she says. She buys you noodles with somebody else\'s money.`, `${f.name} is sick in a doorway with a fever. You sit with her two nights.`]), 'warm');
      remember(s, f, 'found me', 8); pass(s, 1); back(s, 0.25);
    } },
    { id: 'blacksilk', text: 'Ask at the trading house that takes apprentices', style: 'bargain', show: s => knows(s, 'sect.blacksilk') && !s.flags.deserter, hint: 'Nobody asks where you are from. That should worry you.', run: s => {
      say(s, 'A clerk looks at your hands, your teeth, your eyes. He sends for someone. A woman in black silk comes down and looks at you the same way, slower.');
      if (check(s, stat(s, 'sense') + stat(s, 'constitution') / 2 + (ageYears(s) < 20 ? 10 : -20), 55)) { say(s, '"This one," she says.'); goto(s, 'bs.arrive'); }
      else { say(s, '"No," she says, and that is all. The clerk gives you one copper for your time. That is how polite they are.'); coins(s, 1); pass(s, 1); back(s, 0); }
    } },
    { id: 'temple', text: 'Find the grey monks who take orphans', style: 'withdraw', show: s => knows(s, 'sect.hollowbell') && ageYears(s) < 30 && !s.sect && !s.flags.deserter && !s.world.events.includes('hollowBellFell'), run: s => {
      say(s, 'The monk at the river temple looks at you for a long time. "You hear things," he says. "Come."');
      goto(s, 'hb.arrive');
    } },
    ...breathActions(['The city is loud and the air here is thin. You breathe anyway, in a corner of the flophouse.', 'You breathe on a warehouse roof at night, above the smell of fish.'], 'The air in a city is thin. Three months.'),
    { id: 'page', text: 'Try to follow the drawings on the torn page', style: 'special', show: s => !!s.flags.tornPage && !s.char.manual, run: s => {
      if (s.char.roots.kind === 'none') { say(s, 'You sit the way the drawing sits. You breathe the way the arrows go. Nothing happens. Nothing will ever happen. You understand that, finally, in the middle of a month of trying.'); bump(s, 'daoHeart', 2); }
      else { s.char.manual = 'tornPage'; say(s, 'You sit the way the drawing sits. You breathe the way the arrows go. On the ninth night, something cold follows your breath in.'); learnHere(s, 'world.cultivators', 'book', { itemId: 'torn-page' }); }
      pass(s, 1); back(s, 0.2);
    } },
    marshTravel,
    pawnPage,
    desertRoad,
    capitalTravel,
    { id: 'home', to: 'village', text: 'Go back up the river, home', style: 'withdraw', show: s => !s.world.villageBurned, run: s => { say(s, 'Seven days against the current on a reed barge.'); pass(s, 1); if (s.dead) return; s.location = s.char.birthplace === 'Qingli County' ? 'county' : 'village'; after(s, 'village', 0.2); } },
    { id: 'year', text: 'Live a year in the city', style: 'withdraw', show: s => ageYears(s) >= 15, run: s => { coins(s, randInt(s, 20, 45)); pass(s, 12, { quiet: true }); if (s.dead) return; say(s, pick(s, ['A year of docks and noodle stalls. The city does not notice it has kept you.', 'You learn which alleys flood and which landlords lie. That is a year.'])); if (ageYears(s) % 10 === 0) chronicle(s, `Turned ${ageYears(s)} in Riverfork.`); back(s, 0.4); } },
    { id: 'rest', text: 'Rest', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'You rent a mat in a flophouse and lie on it with your boots on.'); coins(s, -1); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); back(s, 0.1); } },
  ],
});

// ---------- city events ----------
defineEvent({ id: 'rfPress', scene: 'rf.press', pool: 'riverfork', weight: 2, cooldown: 24, cond: s => ageYears(s) >= 16 && s.world.events.includes('sunfall') });
defineScene({
  id: 'rf.press',
  enter: s => say(s, 'Soldiers block both ends of the alley. An officer with a list reads names that are not names, only ages. "Sixteen and up. The western passes need you."', 'narr', 'press'),
  choices: () => [
    { id: 'go', text: 'Go with them', style: 'plain', run: s => { say(s, 'A year at the passes. You see what a war looks like when people who stand on air join it on both sides. You come back with a scar and without most of the boys you went with.'); pass(s, 12); if (s.dead) return; learnHere(s, 'world.sunfall', 'observation'); learnHere(s, 'danger.cultivators', 'experience'); if (hurt(s, randInt(s, 5, 30), 'Killed at the western passes')) return; s.char.martial += 8; chronicle(s, 'Served a year at the western passes against Sunfall.'); if (!s.char.manual && chance(s, 0.35)) { say(s, 'On the last day you rob a dead man who fell out of the sky into the mud. In his pouch, under the coins, a page of drawings: a sitting man, arrows for breath.'); if (s.char.roots.kind !== 'none') { s.char.manual = 'tornPage'; say(s, 'Back in the barracks you try it. Something cold follows your breath in.', 'warm'); chronicle(s, 'Took a breathing page from a dead man at the passes.'); } } back(s, 0); } },
    { id: 'bribe', text: 'Bribe the officer (30 copper)', style: 'bargain', req: s => s.char.coins < 30 ? 'Requires: 30 copper' : null, run: s => { coins(s, -30); say(s, 'The officer finds he has miscounted your age.'); back(s, 0); } },
    { id: 'run', text: 'Go over the rooftops', style: 'withdraw', run: s => { if (check(s, stat(s, 'sense') + s.char.martial / 2, 55)) say(s, 'You know these roofs. They don\'t.'); else { say(s, 'A tile breaks. So does your ankle.'); if (hurt(s, 12, 'Fell from a Riverfork rooftop')) return; } back(s, 0); } },
  ],
});

defineEvent({ id: 'rfThief', scene: 'rf.thief', pool: 'riverfork', weight: 2, cooldown: 12, cond: s => s.char.coins > 15 });
defineScene({
  id: 'rf.thief',
  enter: s => say(s, 'A child bumps into you in the crowd, says sorry very politely, and is gone. So is your purse.'),
  choices: () => [
    { id: 'chase', text: 'Chase', style: 'force', run: s => { if (check(s, s.char.martial + stat(s, 'sense') / 2, 55)) { say(s, 'You catch the child in a dead-end alley. She is maybe eight. She holds out the purse and closes her eyes, waiting to be hit.'); goto(s, 'rf.thief2'); } else { say(s, 'Gone. The city swallows children whole.'); s.char.coins = Math.floor(s.char.coins / 3); learnHere(s, 'danger.greed', 'experience'); back(s, 0); } } },
    { id: 'let', text: 'Let it go', style: 'withdraw', run: s => { s.char.coins = Math.floor(s.char.coins / 3); say(s, 'You kept a third in your shoe. You learned that here too.'); learnHere(s, 'danger.greed', 'experience'); back(s, 0); } },
  ],
});
defineScene({
  id: 'rf.thief2',
  choices: () => [
    { id: 'take', text: 'Take the purse and go', run: s => { say(s, 'She opens her eyes, surprised not to be hit, and runs.'); back(s, 0); } },
    { id: 'give', text: 'Take the purse and give her a few coins back', style: 'mercy', run: s => { coins(s, -3); say(s, 'She stares at the coins, then at you, as if you had done something stupid and dangerous. She is right.'); const k = addNpc(s, 'urchin', 'female', 8, 'quick', false, 'Little Flea', 'flea', 'riverfork'); meet(k); remember(s, k, 'gave me coins', 30, 4); chronicle(s, 'Gave coins to a pickpocket child called Little Flea.'); remembered(s, { id: 'flea', name: 'Little Flea', why: 'you gave a thief coins instead of a beating', grudge: false, layer: 1, growth: 0.8 }); back(s, 0); } },
    { id: 'hit', text: 'Hit her, so she remembers', style: 'ruthless', run: s => { say(s, 'She remembers. So do you.'); s.char.karma += 1; back(s, 0); } },
  ],
});

defineEvent({ id: 'rfTaken', scene: 'rf.taken', pool: 'riverfork', weight: 1, once: true, cond: s => ageYears(s) < 17 && !s.sect && !s.flags.deserter });
defineScene({
  id: 'rf.taken',
  enter: s => say(s, 'A woman in black silk stops in front of you in the fish market. She takes your chin in her fingers and turns your face to the light. "This one," she says to nobody. Two men you had not noticed are already standing on either side of you.', 'narr', 'taken'),
  choices: () => [
    { id: 'go', text: 'Go quietly', style: 'withdraw', run: s => { say(s, 'Nobody in the market looks up. That is the most frightening part.'); goto(s, 'bs.arrive'); } },
    { id: 'fight', text: 'Fight', style: 'force', run: s => { if (check(s, s.char.martial + stat(s, 'luck') / 2, 75)) { say(s, 'You get an elbow into one throat and run. You leave Riverfork that night with the clothes on your back.'); s.location = s.char.birthplace === 'Qingli County' ? 'county' : 'village'; if (s.world.villageBurned) s.location = 'riverfork'; pass(s, 1); if (s.dead) return; after(s, s.location === 'riverfork' ? 'riverfork' : 'village', 0); } else { say(s, 'Something thin goes around your wrists and pulls tight. You can\'t see it. You can only feel it.'); if (hurt(s, 8, 'Taken in the fish market')) return; goto(s, 'bs.arrive'); } } },
    { id: 'scream', text: 'Scream for the watch', style: 'plain', run: s => { say(s, 'The watchman at the end of the market sees the woman in black silk, and turns, and walks away down another street.'); goto(s, 'bs.arrive'); } },
  ],
});

export { goto };
