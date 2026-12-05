// THE BURNING SUN HALL (Sunfall, Tier 8) — an army that is also a sect.
// Tone: loud, brutal, comradely. Everything is shouted. Merit is counted in campaigns and in the dead.
// The newest go first. A Qianyu recruit fights his own country, and everybody watches to see if he will.
import { defineScene, goto, check, bump, hurt, coins, remember, npcDies, stat, die, nameOf, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, canEstablish, takePill } from '../../engine/cultivation';
import { learnHere } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { joinSect, person, cultivateAction, giveManual, desertAction } from './sect-common';
import { giveArt } from './foundation';
import { after } from './flow';

const back = (s: GameState, p = 0.3) => after(s, 'sect:sunhall', p);
const merit = (s: GameState) => s.sect?.contribution || 0;
const FRONT: Record<string, string> = { passes: 'the passes', river: 'the river forts', raiders: 'the raiding columns' };

defineScene({
  id: 'sh.arrive',
  enter: s => {
    say(s, 'THE BURNING SUN HALL', 'head', 'suncamp');
    say(s, 'A camp the size of a city on a red plain. Drums at dawn, drums at noon, drums all night. A scarred captain brands a sun into the back of your hand while a sergeant with an iron bowl shouts your new number into your ear. Nobody asks your name. Your name is "Qianyu".');
    joinSect(s, 'sunhall', 'recruit');
    person(s, 'chiyang', 'Captain Chi Yang', 'male', 44, 'brander', 'cold', 140, 'sunhall');
    person(s, 'pang', 'Sergeant Pang', 'male', 52, 'drill sergeant', 'blunt', 90, 'sunhall');
    person(s, 'shiwu', 'Shi Wu', 'male', 19, 'recruit', 'quiet', 75, 'sunhall');
    learnHere(s, 'sect.sunhall', 'observation');
    if (!s.char.manual && s.char.roots.kind !== 'none') giveManual(s, 'sunBreath', 'That night they teach the recruits to breathe, all at once, a thousand men breathing in time with a drum.');
    else say(s, 'That night a thousand men breathe in time with a drum. You breathe with them.');
    s.flags.sunSoldier = s.t;
  },
  choices: () => [{ id: 'begin', text: 'Find your place in the recruits\' line', run: s => { say(s, `A thin young man with a fresh brand makes room for you. "${nameOf(s, 'shiwu', 'Shi Wu')}," he says, very quietly. "From Qianyu too. Don't let them hear you say it."`); pass(s, 1); if (s.dead) return; goto(s, 'sect.sunhall'); } }],
});

defineScene({
  id: 'sect.sunhall',
  choices: () => [
    { id: 'drill', style: 'force', text: s => `Drill under ${nameOf(s, 'pang', 'Sergeant Pang')}`, run: s => {
      say(s, pick(s, [`${nameOf(s, 'pang', 'Sergeant Pang')} makes the line hold a spear wall for an hour in the sun. The man next to you faints. ${nameOf(s, 'pang', 'Sergeant Pang')} kicks him until he stands.`, 'Run, shout, stab a straw man, run. The whole camp shouts the same word as the spear goes in. You shout it too.', `${nameOf(s, 'pang', 'Sergeant Pang')} eats from his iron bowl while he watches you fight a man twice your size. "Again," he says, chewing.`]));
      s.char.martial = Math.min(100, s.char.martial + 3); s.sect!.contribution += 3; if (chance(s, 0.1)) { if (hurt(s, 8, 'Killed on the drill field')) return; }
      pass(s, 1); if (s.dead) return; back(s);
    } },
    ...cultivateAction('sunhall', ['You breathe with a thousand men to the beat of the camp drum. It is not peaceful. It is fast.', 'You breathe in the barracks while the man on the next mat sharpens a knife, slowly, all night.']),
    { id: 'campaign', style: 'force', text: s => s.sect?.peak ? `March out with ${FRONT[s.sect.peak]} (a season)` : 'March out on campaign (a season)', hint: 'Merit, pills and wounds. Sometimes the village is in Qianyu.', run: s => campaign(s) },
    { id: 'fist', style: 'observe', text: s => `Ask ${nameOf(s, 'pang', 'Sergeant Pang')} to teach you his fist`, show: s => layerOf(s) >= 1 && !s.char.arts.includes('sunFist') && !s.char.scrolls.includes('sunFist') && merit(s) >= 30,
      run: s => { s.sect!.contribution -= 30; giveArt(s, 'sunFist', `${nameOf(s, 'pang', 'Sergeant Pang')} hits you in the chest, gently for him, and you feel how the heat goes out through the knuckles.`); back(s, 0); } },
    { id: 'shiwu', style: 'mercy', text: s => `Share your rations with ${nameOf(s, 'shiwu', 'Shi Wu')}`, show: s => !!s.npcs.shiwu?.alive && s.npcs.shiwu.place === 'sunhall', run: s => {
      const w = s.npcs.shiwu;
      say(s, pick(s, [`${w.name} talks about his mother's noodles in Qianyu until the man on the next mat throws a boot at him.`, `${w.name} cannot sleep before a march. You sit up with him. Neither of you says what you are both thinking.`]), 'warm');
      remember(s, w, 'shared rations with me', 6); pass(s, 1); if (s.dead) return; back(s, 0.25);
    } },
    { id: 'promote', style: 'plain', text: s => s.sect?.rank === 'recruit' ? 'Stand for file-leader (60 merit)' : 'Stand for banner-captain (200 merit)', show: s => s.sect?.rank === 'recruit' || (s.sect?.rank === 'file-leader' && layerOf(s) >= 6),
      req: s => merit(s) < (s.sect?.rank === 'recruit' ? 60 : 200) ? `Requires: ${s.sect?.rank === 'recruit' ? 60 : 200} merit` : null, run: s => {
        const next = s.sect!.rank === 'recruit' ? 'file-leader' : 'banner-captain';
        s.sect!.rank = next; say(s, `${nameOf(s, 'chiyang', 'Captain Chi Yang')} burns a second mark beside the first. "${next}," he says. "Now the men you lead die because of you, not beside you."`); chronicle(s, `Became a ${next} of the Burning Sun Hall.`); back(s, 0);
      } },
    { id: 'foundpill', style: 'bargain', text: 'Claim the jade box given to the bloodiest banner of the year (400 merit)', show: s => canEstablish(s) && s.sect?.rank === 'banner-captain',
      req: s => merit(s) < 400 ? 'Requires: 400 merit' : null, hint: 'They count the dead to decide. Yours and theirs.', run: s => {
        s.sect!.contribution -= 400; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; s.char.karma += 1;
        say(s, `${nameOf(s, 'chiyang', 'Captain Chi Yang')} gives it to you in front of the whole camp. The drums go for an hour. "For the river," he says. Nobody mentions what happened at the river.`);
        learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'chiyang' }); back(s, 0);
      } },
    { id: 'rest', text: 'Lie in the field hospital', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'The surgeon is drunk and good at it. You keep the leg.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 8); pass(s, 1); back(s, 0.1); } },
    desertAction('sunhall', 'Slip out of the camp at night and run for the passes'),
  ],
});

function campaign(s: GameState) {
  pass(s, 3); if (s.dead) return;
  const front = s.sect!.peak, r = randInt(s, 0, 4);
  if (front === 'river' && chance(s, 0.25)) { say(s, 'A river crossing under arrows. The man in front of you goes under and does not come up. You hold your breath and walk on the riverbed.'); if (hurt(s, randInt(s, 8, 20), 'Drowned in a river crossing')) return; s.sect!.contribution += 25; takePill(s, 40, 6); back(s, 0.2); return; }
  if (r === 0) { say(s, 'A border fort. You hold a wall for nine days. On the tenth, the other side stops coming. You are given a pill for every man you killed, and you are given four.'); s.char.qi += 120; s.char.karma += 1; s.sect!.contribution += 20; }
  else if (r === 1) { say(s, 'You are sent first across open ground. Half of the first rank does not reach the trees. You do.'); if (hurt(s, randInt(s, 10, 30), 'Killed in a Sunfall campaign')) return; s.sect!.contribution += 15; }
  else if (r === 2) { say(s, 'Someone on the other side, older and stronger, walks through the line toward you as if it were not there.'); startFight(s, 'enemyOfficer', cultivatorStats(Math.max(2, layerOf(s) + 1))); return; }
  else if (r === 3 && front === 'raiders') { say(s, 'A raid on a farming village. Granaries, cattle, anything that burns. You come back with a sack of someone else\'s silver.'); s.char.karma += 1; s.char.stones += randInt(s, 3, 8); coins(s, randInt(s, 20, 50)); s.sect!.contribution += 12; }
  else { say(s, 'A season of marching and digging and waiting. Nobody dies near you. It is the best season you have had.'); s.sect!.contribution += 8; }
  back(s, 0.25);
}

// ---------- the fronts (the Hall's division) ----------
defineEvent({ id: 'shFront', scene: 'sh.front', pool: 'sect:sunhall', weight: 8, once: true, cond: s => !s.sect?.peak && s.t - (s.sect?.joinedT || 0) >= 4 });
defineScene({
  id: 'sh.front',
  enter: s => say(s, `${nameOf(s, 'chiyang', 'Captain Chi Yang')} reads the postings for the season in front of the whole camp. Nobody is asked. When he reaches your number he looks up, for once. "Qianyu. You know the roads. Where do you want to die?"`),
  choices: () => [
    front('passes', 'The passes', 'Holding walls. Fighting cultivators. Merit, and the dead.'),
    front('river', 'The river forts', 'Crossings under arrows. Pills for the survivors.'),
    front('raiders', 'The raiding columns', 'Villages, granaries, silver. Karma.'),
  ],
});
function front(id: string, text: string, hint: string): ChoiceDef {
  return { id, text, hint, style: id === 'raiders' ? 'ruthless' : 'force', run: s => {
    const got = check(s, merit(s) / 2 + stat(s, 'luck'), 50) ? id : pick(s, ['passes', 'river', 'raiders']);
    s.sect!.peak = got;
    say(s, got === id ? `"${FRONT[got][0].toUpperCase()}${FRONT[got].slice(1)}," he says, and writes it down.` : `"No," he says. "${FRONT[got][0].toUpperCase()}${FRONT[got].slice(1)}. I need Qianyu faces there." He does not say why.`);
    chronicle(s, `Was posted to ${FRONT[got]} with the Burning Sun Hall.`); pass(s, 1); if (s.dead) return; back(s, 0);
  } };
}

// ---------- events ----------
defineEvent({ id: 'shDecimation', scene: 'sh.decimation', pool: 'sect:sunhall', weight: 2, cooldown: 36, cond: s => s.t - (s.sect?.joinedT || 0) >= 6 });
defineScene({
  id: 'sh.decimation',
  enter: s => say(s, 'A company broke and ran at the passes. Today the whole company stands in a line on the drill field, and the camp stands around them, and a captain walks down the line counting to ten. Your company is next to theirs. Then the captain turns, and starts counting your company too.', 'narr', 'decimation'),
  choices: () => [
    { id: 'stand', style: 'plain', text: 'Stand still and look straight ahead', run: s => {
      if (chance(s, 0.1)) { say(s, '"Ten," the captain says, in front of you.', 'death'); goto(s, 'sh.tenth'); return; }
      say(s, 'He counts past you. The ninth man is you. The tenth is the boy beside you, and you hear it, and you do not look.', 'death');
      bump(s, 'daoHeart', -2); s.char.karma += 0; learnHere(s, 'sect.sunhall', 'experience'); back(s, 0);
    } },
    { id: 'swap', style: 'mercy', text: s => `Change places with ${nameOf(s, 'shiwu', 'Shi Wu')} so he is not the tenth`, show: s => !!s.npcs.shiwu?.alive && s.npcs.shiwu.place === 'sunhall', hint: 'You can count too.', run: s => {
      say(s, 'You step sideways while the captain\'s back is turned. Now the tenth is you.', 'death');
      remember(s, s.npcs.shiwu, 'took my place in the count', 60, 6); goto(s, 'sh.tenth');
    } },
  ],
});
defineScene({
  id: 'sh.tenth',
  choices: () => [
    { id: 'speak', style: 'force', text: 'Speak: say you held the line at the fort', run: s => {
      if (check(s, merit(s) / 3 + stat(s, 'daoHeart'), 70)) { say(s, `${nameOf(s, 'chiyang', 'Captain Chi Yang')} looks at you for a long moment. "It did hold," he says. "Next." The man after you is not so lucky.`); back(s, 0); }
      else die(s, 'Counted tenth on the drill field of the Burning Sun Hall', 'The captain does not answer. It is quick. Everyone in the camp watches, as they are meant to.');
    } },
    { id: 'kneel', style: 'withdraw', text: 'Kneel and wait', run: s => die(s, 'Counted tenth on the drill field of the Burning Sun Hall', 'You kneel. You think about the river at home. Then you do not think about anything.') },
  ],
});
defineEvent({ id: 'shQianyu', scene: 'sh.qianyu', pool: 'sect:sunhall', weight: 3, once: true, cond: s => s.world.events.includes('sunfall') && s.sect?.peak === 'raiders' });
defineScene({
  id: 'sh.qianyu',
  enter: s => say(s, 'The column is ordered across the passes into Qianyu. The village you are sent to burn has a dike, and a grey marsh, and reeds. It is not your village. It is so like your village that your hands shake.', 'narr', 'raid'),
  choices: () => [
    { id: 'burn', style: 'ruthless', text: 'Do as you are told', run: s => { say(s, 'You do as you are told. That night you cannot remember any of their faces, and then, for years, you cannot forget them.', 'death'); s.char.karma += 3; s.sect!.contribution += 30; chronicle(s, 'Burned a Qianyu village with the Burning Sun Hall.'); back(s, 0); } },
    { id: 'warn', style: 'mercy', text: 'Go ahead of the column and warn them', hint: 'If anyone sees, it is the rope.', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 60)) { say(s, 'When the column arrives the village is empty. The cattle are gone, the rice is gone. The captain looks at the empty houses for a long time, and then at his men, one by one.', 'warm'); bump(s, 'daoHeart', 5); chronicle(s, 'Warned a Qianyu village before the Burning Sun Hall came.'); back(s, 0); }
      else { say(s, 'Somebody saw.', 'death'); die(s, 'Hanged by the Burning Sun Hall for warning a Qianyu village', 'They hang you from the village gate, in front of the village, so everyone learns something.'); }
    } },
    { id: 'desert', style: 'withdraw', text: 'Walk into the reeds and do not come back', run: s => { say(s, 'You walk into the reeds. Nobody follows. You are home, and a deserter, and a traitor to both sides.'); s.sect!.deserted = true; s.flags.deserter = 'sunhall'; s.sect = null; s.location = 'village'; chronicle(s, 'Walked away from the Burning Sun Hall into the reeds of Qianyu.'); after(s, 'village', 0); } },
  ],
});
defineEvent({ id: 'shShiwu', scene: 'sh.shiwu', pool: 'sect:sunhall', weight: 2, once: true, cond: s => !!s.npcs.shiwu?.alive && s.npcs.shiwu.place === 'sunhall' && s.t - (s.sect?.joinedT || 0) >= 10 });
defineScene({
  id: 'sh.shiwu',
  enter: s => say(s, `${nameOf(s, 'shiwu', 'Shi Wu')} wakes you before dawn. He has his boots on. "I am going home," he whispers. "Tonight. Come with me. Or don't, and don't tell."`),
  choices: () => [
    { id: 'go', style: 'withdraw', text: 'Go with him', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 55)) { say(s, 'Two days over the passes, never speaking. At the border he hugs you, hard, and walks off toward his mother\'s noodles. You never see him again.', 'warm'); s.npcs.shiwu.place = 'gone'; s.sect!.deserted = true; s.flags.deserter = 'sunhall'; s.sect = null; s.location = 'capital'; chronicle(s, 'Deserted the Burning Sun Hall with Shi Wu.'); after(s, 'capital', 0); }
      else { say(s, 'The patrol is waiting at the first ridge. They hang him. They make you watch, and then they give you twenty merit for "bringing him back".', 'death'); npcDies(s, s.npcs.shiwu, 'Hanged as a deserter'); s.sect!.contribution += 20; bump(s, 'daoHeart', -4); back(s, 0); }
    } },
    { id: 'silent', style: 'mercy', text: 'Turn over and say nothing', run: s => { say(s, 'In the morning his mat is empty. Nobody asks you. A month later a merchant from Qianyu mentions a boy who came home with a sun on his hand. You choose to believe it was him.'); s.npcs.shiwu.place = 'gone'; back(s, 0); } },
    { id: 'tell', style: 'ruthless', text: s => `Tell ${nameOf(s, 'pang', 'Sergeant Pang')}`, show: s => !!s.npcs.pang?.alive, run: s => { say(s, 'They hang him at dawn. You get forty merit. He looks for you in the crowd, at the end, and finds you.', 'death'); npcDies(s, s.npcs.shiwu, 'Hanged as a deserter'); s.sect!.contribution += 40; s.char.karma += 2; chronicle(s, `Gave ${nameOf(s, 'shiwu', 'Shi Wu')} to the rope.`); back(s, 0); } },
  ],
});
defineEvent({ id: 'shDuel', scene: 'sh.duel', pool: 'sect:sunhall', weight: 2, cooldown: 18, cond: s => layerOf(s) >= 1 });
defineScene({
  id: 'sh.duel',
  enter: s => say(s, 'A Sunfall-born file-leader with a gold tooth picks you out of the line at evening meal. "Qianyu," he says, for everyone to hear. "Show us what Qianyu breathing is worth."'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Step into the ring', run: s => startFight(s, 'goldTooth', cultivatorStats(layerOf(s) + randInt(s, 0, 2))) },
    { id: 'bow', style: 'withdraw', text: 'Bow and say Qianyu breathing is worth nothing', run: s => { say(s, 'The camp laughs. That is the price. You pay it.'); bump(s, 'daoHeart', -1); back(s, 0); } },
  ],
});
defineFoe({
  id: 'goldTooth', name: 'the file-leader with the gold tooth', kind: 'cultivator', power: 70, hp: 60, speed: 55, layer: 3, lethal: false, human: false,
  trick: 'Kick the cookfire into his face', deathCause: 'Killed in a camp brawl',
  hits: ['A fist like a hot brick.', 'He hits you where the drill sergeant taught him to.', 'The camp cheers every blow.'],
  misses: ['You slip it, and the camp groans.', 'He is drunk, a little.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled') { say(s, 'He goes down. The camp is quiet, then loud. Nobody calls you "Qianyu" for a month.'); s.sect!.contribution += 15; }
    else say(s, 'You go down. They pour wine on you. You are "Qianyu" again.');
    back(s, 0);
  },
});
