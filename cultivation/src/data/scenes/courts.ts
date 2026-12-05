// THE HIDDEN WORLDS (WORLD_BIBLE §7.1). Part 3 of finishing Cangwu.
//  · The Hidden Courts: in the Cangwu War the old rulers sealed themselves and their chosen into pocket worlds
//    and abandoned everyone else. Their doors are the best and deadliest secret realms on the planet. Three here.
//  · The Tomb-World under Mount Zangjing: a whole world inside the planet, with its own sky. It grows as souls
//    are added: the dead of Cangwu go there. You can enter and leave only through the mountain.
// The dead stay dead: in the Tomb you can speak with a shade once. It is not them coming back.
import { defineScene, goto, check, bump, hurt, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState, type Npc } from '../../engine/state';
import { chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { inCore, inSoul, addTaint } from '../../engine/cultivation';
import { learnHere, knows } from '../../engine/knowledge';
import { startFight, defineFoe } from '../../engine/combat';
import { happened } from '../../engine/world';
import { ARTS } from '../arts';
import { breathActions } from './walls';
import { after } from './flow';

const back = (s: GameState, p = 0) => after(s, s.location, p);
const ready = (s: GameState) => inCore(s);               // a pocket world's pressure crushes anyone below the core

// ---------- the doors ----------
export const courtDoors: ChoiceDef[] = [
  { id: 'court:bells', style: 'force', text: 'Go down through the ruins of the burned temple to the door beneath it', show: s => s.location === 'village' && happened(s, 'hollowBellFell') && knows(s, 'world.cangwu_war') && !s.flags['court:bells'],
    req: s => ready(s) ? null : 'The pressure behind the door would crush anyone below the core.', hint: 'The temple was built on top of something.', run: s => goto(s, 'hc.bells') },
  { id: 'court:moon', style: 'force', text: 'Dive through the Inverted Lake, up, to the door at the bottom of the sky', show: s => s.location === 'yunze' && knows(s, 'place.inverted_lake') && knows(s, 'world.cangwu_war') && !s.flags['court:moon'],
    req: s => ready(s) ? null : 'The pressure behind the door would crush anyone below the core.', run: s => goto(s, 'hc.moon') },
  { id: 'court:emperor', style: 'force', text: 'Ask to be shown the door under the title-holder\'s palace', show: s => s.location === 'xuanqiong' && knows(s, 'world.cangwu_war') && !s.flags['court:emperor'],
    req: s => s.flags.titleHolder || (inSoul(s) && (s.char.soul || 0) >= 4) ? null : 'Only the title-holder, or someone the title fears, is shown that door.', run: s => goto(s, 'hc.emperor') },
  { id: 'zangjing', style: 'force', text: 'Climb Mount Zangjing, to the mouth of the Tomb', show: s => s.location === 'xuanqiong' && knows(s, 'place.tomb_world'), req: s => ready(s) ? null : 'The living below the core do not come back out.', run: s => goto(s, 'tw.mouth') },
];
// where the doors are whispered about
defineEvent({ id: 'hcRumor', scene: 'hc.rumor', pool: 'xuanqiong', weight: 4, once: true, cond: s => !knows(s, 'place.tomb_world') });
defineScene({
  id: 'hc.rumor',
  enter: s => { say(s, 'An archivist of Xuanqiong, very drunk, very old, tells you two things he should not. "The old rulers\' doors are still here," he says. "One under a temple in a little nation in the west, built to feed it. One at the bottom of a lake that is the wrong way up. One under our own palace." And then: "And the dead of this whole world go into Mount Zangjing, and do not come out. There is a world in there. It gets bigger every year."'); learnHere(s, 'world.cangwu_war', 'conversation', { npcId: 'xq:archivist' }); learnHere(s, 'place.tomb_world', 'conversation', { npcId: 'xq:archivist' }); },
  choices: () => [{ id: 'ok', text: 'Remember every word', run: s => back(s) }],
});

// ---------- the Court of Nine Bells: everyone inside is dead, and kept ----------
defineScene({
  id: 'hc.bells',
  enter: s => { s.flags['court:bells'] = true; say(s, 'THE COURT OF NINE BELLS', 'head', 'courtbells'); say(s, 'Under the burned temple, a stair; under the stair, a door of bronze; behind the door, a whole sky, grey and still, and a palace hung with nine great bells. Everyone in the palace is dead. They have been dead for thirty thousand years. Their souls are not: they hang inside the bells like moths in lanterns. This is what the temple above was gathering souls for, all those years. It was feeding this.'); learnHere(s, 'world.cangwu_war', 'experience'); chronicle(s, 'Opened the Court of Nine Bells, under the burned temple.'); },
  choices: () => [
    { id: 'free', style: 'mercy', text: 'Break the bells, and let them go', hint: 'Thirty thousand years is long enough.', run: s => { say(s, 'You break the bells one by one. Each one lets out a sound like a long breath, and then nothing. When the ninth breaks, the court\'s sky begins to come down, slowly, like snow. You get out with nothing but your life and a lighter heart than you came in with.', 'warm'); bump(s, 'daoHeart', 8); s.char.karma = Math.max(0, s.char.karma - 3); chronicle(s, 'Broke the nine bells and let the court\'s dead go.'); back(s); } },
    { id: 'take', style: 'ruthless', text: 'Take the bells\' souls for yourself', hint: 'Thirty thousand years of souls. Something born from a core could eat them.', run: s => {
      s.char.karma += 5; addTaint(s, 20);
      if (inSoul(s)) { s.char.qi += 80000; say(s, 'You open the bells and the soul inside you eats. It eats for a month. When it stops it is larger, and it does not look quite like you any more.', 'death'); }
      else { s.char.stones += 300; say(s, 'You cannot eat them yet. You sell three bells to people who can, for more stones than Qianyu has seen in a century.', 'death'); }
      chronicle(s, 'Took the souls of the Court of Nine Bells.'); back(s);
    } },
    { id: 'slip', style: 'observe', text: 'Search the court\'s library', run: s => { const a = Object.keys(ARTS).find(k => !s.char.arts.includes(k) && !s.char.scrolls.includes(k) && ARTS[k].kind === 'sense'); if (a) s.char.scrolls.push(a); s.char.stones += 80; say(s, `Slips on soul-craft, mostly dust. One whole one${a ? `: ${ARTS[a].name}` : ''}, and a chest of old stones.`); back(s); } },
  ],
});

// ---------- the Court of the Jade Moon: its ruler is alive, and mad ----------
defineScene({
  id: 'hc.moon',
  enter: s => { s.flags['court:moon'] = true; say(s, 'THE COURT OF THE JADE MOON', 'head', 'courtmoon'); say(s, 'You fall upward through the lake, through the hanging water, and out the bottom of the sky into a garden under a jade-green moon. A woman in robes thirty thousand years out of fashion is pruning a tree that has been dead longer than your nation has existed. She turns. "A guest," she says, delighted. "The first. Have they forgiven us yet, outside?"'); learnHere(s, 'world.cangwu_war', 'experience'); chronicle(s, 'Found the Court of the Jade Moon, and its queen, alive.'); },
  choices: () => [
    { id: 'truth', style: 'plain', text: '"No. They remember being left."', run: s => { say(s, 'Her face does not change. "Good," she says. "They should." Then she gives you a slip of green jade from her sleeve. "Take that out to them. It is the best of what we kept. It was always theirs."', 'warm'); if (s.char.manual !== 'moonBreath') { s.char.manual = 'moonBreath'; s.char.qi = Math.floor(s.char.qi * 0.8); } chronicle(s, 'Was given the Jade Moon breathing by the queen who abandoned the world.'); bump(s, 'daoHeart', 3); back(s); } },
    { id: 'lie', style: 'deceive', text: '"Yes. Long ago."', run: s => { say(s, 'She looks at you for a long time. "You are lying," she says, "kindly." She lets you go, and nothing else. At the door, you look back. She is crying, and pruning.'); back(s); } },
    { id: 'rob', style: 'ruthless', text: 'Take the court\'s treasury while she prunes', run: s => { s.char.karma += 3; say(s, 'She notices. She was always going to notice.'); startFight(s, 'moonQueen', { power: 1700, hp: 1400, speed: 380, layer: 33 }); } },
  ],
});
defineFoe({
  id: 'moonQueen', name: 'the queen of the Jade Moon', kind: 'cultivator', power: 3700, hp: 1500, speed: 400, layer: 40, lethal: true, human: false,
  trick: 'Cut her dead tree', deathCause: 'Killed by the queen of the Jade Moon in her hidden court',
  hits: ['Thirty thousand years of loneliness, in one palm.', 'The jade moon\'s light cuts like glass.', 'She is still pruning. You are the tree.'],
  misses: ['She is grieving more than fighting.', 'She does not really want to.'],
  end: (s, how) => { if (how === 'won' || how === 'foeFled') { s.char.stones += 600; say(s, 'Her treasury: more stones than the Central Land sees in a year, and things you do not have names for. Behind you, the dead tree finally falls over.', 'death'); chronicle(s, 'Robbed the Court of the Jade Moon.'); } else say(s, 'She puts you out of her garden like a cat. Upside down. You wake on the shore of the Inverted Lake.'); s.location = 'yunze'; back(s); },
});

// ---------- the Court of the Last Emperor: the truth, and a key ----------
defineScene({
  id: 'hc.emperor',
  enter: s => { s.flags['court:emperor'] = true; say(s, 'THE LAST EMPEROR', 'head', 'courtemperor'); say(s, 'Under the palace of Xuanqiong, a door no title-holder has opened in four thousand years. Behind it, a throne room with a sky for a ceiling, full of stars that are not Cangwu\'s. On the throne, an old man who was old when the war began. He was the one who closed the doors. "Sit," he says. "You have come for the truth. It is not worth the walk."'); chronicle(s, 'Stood before the Last Emperor of Cangwu, in his hidden court.'); },
  choices: () => [
    { id: 'listen', style: 'observe', text: 'Sit, and listen', run: s => {
      say(s, '"The war was not a rebellion," he says. "That is what we told you. Something outside the sky looked at this world, and found it worth eating. We could not stop it. We could only hide, and make this world too poor to be worth looking at again. We cracked its veins ourselves. We made it Grade Three. You are alive because we made your world worthless."', 'narr');
      say(s, 'He holds out a small black stone, warm, with a line carved on it that matches a line on a ring of stones in the Thundering Mountains. "The key to the gate," he says. "Not for you. Not yet. One day someone from this world will be strong enough to go out there and look back. Give it to them. Or be them."', 'warm');
      s.flags.arrayKey = true; s.char.items.push('A warm black stone with one line on it'); learnHere(s, 'world.cangwu_war', 'experience'); learnHere(s, 'world.alliance', 'conversation', { npcId: 'emperor' });
      chronicle(s, 'Was given the key to the gate off the world by the Last Emperor.'); back(s);
    } },
    { id: 'judge', style: 'force', text: 'Tell him what his hiding cost everyone outside', run: s => { say(s, 'He listens to all of it. "Yes," he says at the end. "All of that. And they are alive." He gives you the key anyway, and does not look at you again.'); s.flags.arrayKey = true; s.char.items.push('A warm black stone with one line on it'); bump(s, 'daoHeart', 4); chronicle(s, 'Told the Last Emperor what his hiding cost.'); back(s); } },
  ],
});

// ---------- the Tomb-World ----------
defineScene({
  id: 'tw.mouth',
  enter: s => { say(s, 'MOUNT ZANGJING', 'head', 'tombmountain'); say(s, 'A grey mountain with one door in it, wide as a valley, and a slow wind going in. Only going in. People leave food at the door for the ones they have lost. Inside, they say, there is a whole world with its own sky, and it is bigger every year, because every year more of the dead go in.'); learnHere(s, 'place.tomb_world', 'observation'); },
  choices: () => [
    { id: 'in', style: 'force', text: 'Go in with the wind', hint: 'You can leave only by the same door. The Tomb counts the years you stay.', run: s => { pass(s, 1); if (s.dead) return; s.location = 'tomb'; if (!s.flags.tombIn) { s.flags.tombIn = true; chronicle(s, 'Went into the Tomb-World under Mount Zangjing.'); } say(s, 'A sky the colour of old pewter, a sun that gives no heat, rivers that run without sound, and people: everywhere, people, walking slowly, doing the things they did when they were alive, a little less each year.', 'narr', 'tombworld'); back(s); } },
    { id: 'leave', style: 'withdraw', text: 'Leave food at the door, and go', run: s => { say(s, 'You leave a bowl of rice for everyone you have lost. It is a very large bowl.'); s.location = 'xuanqiong'; back(s); } },
  ],
});
const shades = (s: GameState) => Object.values(s.npcs).filter(n => !n.alive && (n.met || n.family) && !s.flags[`shade:${n.id}`]);
defineScene({
  id: 'tomb',
  choices: () => [
    { id: 'seek', style: 'mercy', text: 'Look for someone you lost', show: s => shades(s).length > 0, hint: 'Once each. They are not coming back. They may not remember all of you.', run: s => goto(s, 'tw.seek') },
    { id: 'river', style: 'observe', text: 'Walk the silent rivers', run: s => {
      pass(s, 3); if (s.dead) return; addTaint(s, 2);
      if (chance(s, 0.3)) { const a = Object.keys(ARTS).find(k => !s.char.arts.includes(k) && !s.char.scrolls.includes(k)); if (a) { s.char.scrolls.push(a); say(s, `A dead swordsman on a riverbank is practising, slowly, a form you have never seen. He lets you watch. You write it down: ${ARTS[a].name}.`); } else say(s, 'The rivers run without sound for a season.'); }
      else { s.char.stones += randInt(s, 20, 60); say(s, 'Grave goods on the riverbed, thousands of years of them. The dead do not mind. The dead do not mind anything.'); }
      if (!tombYears(s)) back(s, 0.2);
    } },
    ...breathActions(['You breathe in the Tomb. The air is thick with everything the dead no longer need. It is very rich. It is very cold.']).map(c => ({ ...c, run: (s: GameState, i?: string) => { c.run(s, i); if (!s.dead && s.location === 'tomb') tombYears(s); } })),
    { id: 'out', style: 'withdraw', text: 'Walk back against the wind, to the door', run: s => { say(s, 'It is much harder going out than coming in. The wind leans on you the whole way, gently, the way someone leans on a door to keep it shut.'); pass(s, 1); if (s.dead) return; s.location = 'xuanqiong'; back(s); } },
  ],
});
/** Every season inside, the Tomb counts you a little more. Ten years in, it tries to keep you. */
function tombYears(s: GameState): boolean {
  s.flags.tombMonths = (s.flags.tombMonths || 0) + 3;
  if (s.flags.tombMonths >= 120 && !s.flags.tombKept) { s.flags.tombKept = true; goto(s, 'tw.keep'); return true; }
  return false;
}
defineScene({
  id: 'tw.keep',
  enter: s => say(s, 'You notice that you have stopped noticing the cold. That the people around you nod to you as one of them. That you cannot remember, for a moment, the colour of the real sky. The Tomb has started to count you among its dead.', 'death'),
  choices: () => [
    { id: 'hold', style: 'force', text: 'Hold on to your name, and walk out now', run: s => { if (check(s, stat(s, 'daoHeart') + (inSoul(s) ? 20 : 0), 70)) { say(s, 'You say your name out loud, over and over, all the way to the door. At the door you remember the sky. You go out into it, and weep.', 'warm'); s.location = 'xuanqiong'; s.flags.tombMonths = 0; delete s.flags.tombKept; back(s); } else { say(s, 'You say your name. It sounds like someone else\'s. You sit down by a silent river to rest for a moment.', 'death'); hurt(s, 999999, 'Kept by the Tomb-World under Mount Zangjing'); } } },
  ],
});
defineScene({
  id: 'tw.seek',
  enter: s => say(s, 'You walk among the dead, looking. They step aside for you, politely, the way people step aside for someone who is lost.'),
  choices: s => [...shades(s).slice(0, 6).map(n => ({ id: `shade:${n.id}`, style: 'mercy' as const, text: `Look for ${n.name}`, run: (s: GameState) => meet(s, n) })), { id: 'stop', text: 'Stop looking', run: (s: GameState) => back(s) }],
});
function meet(s: GameState, n: Npc) {
  s.flags[`shade:${n.id}`] = true;
  pass(s, 1); if (s.dead) return;
  const fond = n.opinion >= 30;
  say(s, fond
    ? `You find ${n.name} sitting by a river, doing something with their hands that they did every day when they were alive. ${n.name} looks up, and knows you, slowly, the way you recognise a song. "You came," ${n.name} says. "You were always late." You sit together for a long time. When you get up to go, ${n.name} has already forgotten you were there, and is smiling at the river.`
    : `You find ${n.name}. ${n.name} looks at you without knowing you, and then with knowing you, and turns away. Even here.`, fond ? 'warm' : 'death', 'shade');
  // a promise to the dead, kept where the dead are: this settles their demon
  for (const k of ['spouse', 'lost']) if (s.flags[`hd:owe:${k}`] === n.id || (k === 'spouse' && s.flags.regretSpouse === n.id) || (k === 'lost' && n.family)) { if (fond) { s.flags[`hd:settled:${k}`] = true; delete s.flags[`hd:owe:${k}`]; } }
  if (fond) { bump(s, 'daoHeart', 3); chronicle(s, `Found ${n.name} in the Tomb-World. They knew me, for a while.`); }
  back(s);
}
