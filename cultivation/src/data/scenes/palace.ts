// THE DROWNED PALACE (WORLD_BIBLE §7.3 ~120): the palace of a sea kingdom the sky looked at, ten thousand
// years ago. Once in an age the tide of the age turns and it rises, lamps lit, doors open, for one year.
// Foundation to Golden Core. Everyone on the sea goes in. Down through the halls to the throne, where the
// Queen still sits. Every room has a price. The real danger is the others, and the door closing behind you.
import { defineScene, goto, check, bump, stat, hurt, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { inFoundation, inCore, addTaint } from '../../engine/cultivation';
import { learnHere } from '../../engine/knowledge';
import { happened } from '../../engine/world';
import { startFight, defineFoe, foundationStats } from '../../engine/combat';
import { stonesWord } from './foundation';
import { after } from './flow';
import { giveGear } from '../gear';

interface Dive { depth: number; stones: number; pearls: number; seen: string[] }
const dive = (s: GameState): Dive => (s.flags.dp ??= { depth: 0, stones: 0, pearls: 0, seen: [] });
const st = (s: GameState) => stonesWord(s);
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);
const ROOMS = ['dp.court', 'dp.rivals', 'dp.library', 'dp.bath', 'dp.prison'];
export const palaceOpen = (s: GameState) => happened(s, 'drownedPalace') && s.t < (s.flags.palaceUntil || 0);

export const palaceActions = (): ChoiceDef[] => [
  { id: 'palace', style: 'force', text: 'Go down into the Drowned Palace', show: s => palaceOpen(s) && s.location === 'isles' && !s.flags.palaceDone,
    req: s => pastQi(s) ? null : 'Requires: to be past the layers. The water pressure alone would kill you.', hint: 'Lamps lit, doors open. For one year.', run: s => goto(s, 'dp.gate') },
];

defineScene({
  id: 'dp.gate',
  enter: s => {
    delete s.flags.dp; dive(s); s.flags.palaceDone = true;
    say(s, 'THE DROWNED PALACE', 'head', 'drownedpalace');
    say(s, 'Out past the last reef the sea has opened like a mouth. In the bottom of it, dry, dripping, lit by ten thousand green lamps that have been burning under the water for ten thousand years, stands a palace. Ships from every isle ring the hole. Heng disciples on swords. The Sea Lord\'s black sails. Rogues on rafts. Nobody goes in first.');
    learnHere(s, 'place.drowned_palace', 'observation'); chronicle(s, 'Went down into the Drowned Palace.');
  },
  choices: () => [
    { id: 'first', style: 'force', text: 'Go in first, before the crowd', hint: 'The best rooms. The first traps.', run: s => { dive(s).stones += 10; if (chance(s, 0.3)) { say(s, 'The first hall has teeth in its floor. You learn where they are by finding them.'); if (hurt(s, randInt(s, 20, 50), 'Killed by the first hall of the Drowned Palace')) return; } onward(s); } },
    { id: 'after', style: 'withdraw', text: 'Wait, and go in behind the Heng disciples', hint: 'Let them find the traps.', run: s => { say(s, 'You follow the white robes down the great stair, three halls behind. Twice you step over what is left of someone who went first.'); onward(s); } },
  ],
});
const out: ChoiceDef = { id: 'up', style: 'withdraw', text: 'Turn back now, with what you have', run: s => leave(s, false) };
function onward(s: GameState) {
  const d = dive(s); d.depth += 1;
  if (d.depth >= 4) { pass(s, 1); if (s.dead) return; goto(s, 'dp.throne'); return; }
  const left = ROOMS.filter(r => !d.seen.includes(r)); const r = pick(s, left); d.seen.push(r);
  pass(s, 1); if (s.dead) return; goto(s, r);
}
function leave(s: GameState, deepest: boolean) {
  const d = dive(s);
  say(s, deepest ? 'You climb the great stair with the palace groaning around you.' : 'You turn back up the great stair.');
  // the people waiting at the top know what comes out of the hole
  if ((d.stones + d.pearls * 20) > 40 && chance(s, 0.35)) { say(s, 'At the lip of the hole, three rafts are waiting. They have been watching who comes up heavy.'); startFight(s, 'holeWaiters', { ...foundationStats(Math.max(1, s.char.stage), 2), data: { exit: true } }); return; }
  exit(s);
}
function exit(s: GameState) {
  const d = dive(s);
  s.char.stones += d.stones; s.flags.drownedPearls = (s.flags.drownedPearls || 0) + d.pearls;
  say(s, `You come up into daylight with ${d.stones} ${st(s)}${d.pearls ? ` and ${d.pearls} pearl${d.pearls > 1 ? 's' : ''} that glow in the dark` : ''}. Behind you, a long time later, the sea closes over the palace like a hand.`);
  delete s.flags.dp; s.location = 'isles'; after(s, 'isles', 0);
}

defineScene({
  id: 'dp.court',
  enter: s => say(s, 'A throne hall the size of a valley, full of courtiers. Hundreds of them, Drowned, frozen mid-bow toward a door at the far end, in rotted silk with jade at their belts. When you step onto the floor, every head turns a little, very slowly, and stops.', 'narr', 'drownedcourt'),
  choices: () => [
    { id: 'bow', style: 'mercy', text: 'Bow, as they are bowing, and walk through slowly', hint: 'Courtesy is older than death.', run: s => { if (check(s, stat(s, 'daoHeart') + (s.flags.drownedFriend ? 30 : 0), 55)) { say(s, 'You bow, and walk, and bow. The heads turn back. At the far door a courtier, without moving anything but its hand, gives you its jade.', 'warm'); dive(s).stones += 20; } else { say(s, 'Your bow is wrong, somehow. They rise.'); startFight(s, 'drownedCourtier', { ...foundationStats(2, 1), data: {} }); return; } onward(s); } },
    { id: 'loot', style: 'ruthless', text: 'Take the jade off their belts as you go', run: s => { dive(s).stones += 35; s.char.karma += 1; say(s, 'Forty jade pendants. Forty heads turn to follow you. At the door, they start to walk.'); startFight(s, 'drownedCourtier', { ...foundationStats(3, 2), data: {} }); } },
    out,
  ],
});
defineScene({
  id: 'dp.rivals',
  enter: s => say(s, 'In a hall of pillars carved with sea-serpents, three Heng disciples in white are prying a sealed door open, and the Sea Lord\'s people, five of them, are watching from the dark. Nobody has seen you yet.', 'narr', 'hengcourt'),
  choices: () => [
    { id: 'wait', style: 'observe', text: 'Wait for them to kill each other', hint: 'Patience is a cultivation method.', run: s => { pass(s, 1); if (s.dead) return; if (chance(s, 0.6)) { say(s, 'They do. It takes a long time and a lot of screaming. When it is quiet, the door is open and nobody is standing. You go through it and take what is inside.'); dive(s).stones += 40; dive(s).pearls += 1; s.char.karma += 0.5; } else say(s, 'They make a truce, and go through together. When you get there, the room is bare.'); onward(s); } },
    { id: 'heng', style: 'force', text: 'Join the Heng disciples against the reef', run: s => { say(s, 'The white robes look at you with surprise, then with calculation. "Fine," the eldest says. Afterward they give you a share, a small one, as if to a servant who helped.'); dive(s).stones += 15; if (hurt(s, randInt(s, 10, 30), 'Killed in a fight in the Drowned Palace')) return; onward(s); } },
    { id: 'round', style: 'withdraw', text: 'Find another way around', run: s => onward(s) },
  ],
});
defineScene({
  id: 'dp.library',
  enter: s => say(s, 'A room of jade slips in a dry air bubble, sealed against the sea for ten thousand years. Most of them have gone to dust at a breath. A few are whole, humming faintly, in a script older than any you know.', 'narr', 'drownedlibrary'),
  choices: () => [
    { id: 'read', style: 'observe', text: 'Sit and read until you understand one', hint: 'Time is short in here.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'comprehension') + s.char.learning / 3 + (s.flags.drownedWord ? 20 : 0), 70)) {
        say(s, 'One slip opens. It is about the tide: how the sea breathes, slowly, a breath an age. How a person could breathe like that. It is better than anything you have.', 'warm');
        if (s.char.manual !== 'tideBreath') { s.char.manual = 'tideBreath'; s.char.qi = Math.floor(s.char.qi * 0.8); chronicle(s, 'Learned the Drowned Palace\'s tide breathing.'); }
        learnHere(s, 'world.planet_grades', 'book', { itemId: 'dp:slip' });
      } else say(s, 'The script swims. The slip goes to dust in your hand while you are still trying.');
      onward(s);
    } },
    { id: 'grab', style: 'ruthless', text: 'Sweep the whole slips into your sleeve and go', run: s => { dive(s).stones += 30; say(s, 'Half of them are dust by the time you reach the stair. The other half will sell, to someone who can read them.'); onward(s); } },
    out,
  ],
});
defineScene({
  id: 'dp.bath',
  enter: s => say(s, 'The Queen\'s bath: a pool of water so clear it is almost invisible, warm, with a smell like the first day of spring. Around its edge, kneeling, a dozen cultivators who drank from it. They are very young, and very still, and their eyes are open.', 'narr', 'drownedbath'),
  choices: () => [
    { id: 'drink', style: 'force', text: 'Kneel and drink one mouthful', hint: 'Years. Or forever.', run: s => {
      if (check(s, stat(s, 'daoHeart') + stat(s, 'constitution') / 2, 70)) { s.char.lifespan += 30; addTaint(s, 8); say(s, 'It goes down like spring. For a moment you are twenty years old. When you stand up, you are not, but you have thirty more years than you did, and something grey in them.', 'warm'); chronicle(s, 'Drank from the Queen\'s bath in the Drowned Palace.'); onward(s); }
      else { say(s, 'You drink, and kneel, and it is so peaceful there by the water that you do not want to get up. You do not get up.', 'death'); s.char.health = 1; s.char.lifespan = Math.max(Math.ceil(s.char.ageMonths / 12) + 1, s.char.lifespan - 40); say(s, 'Someone drags you up by the collar a day later. Forty years of you stayed by the pool.'); onward(s); }
    } },
    { id: 'fill', style: 'bargain', text: 'Fill a flask to sell', run: s => { dive(s).stones += 25; say(s, 'Nobody will ever know whether they should drink it. You will be gone.'); onward(s); } },
    out,
  ],
});
defineScene({
  id: 'dp.prison',
  enter: s => say(s, 'A cell at the bottom of a shaft, and in it, chained with chains of black water, a man who is not Drowned. Alive. Thin as a reed. "Ten thousand years," he says, in a voice like a cracked bell. "Cut the chains and I will teach you the thing I was imprisoned for."', 'narr', 'drownedprison'),
  choices: () => [
    { id: 'free', style: 'force', text: 'Cut the chains', hint: 'The Queen put him here. She must have had a reason.', run: s => {
      if (chance(s, 0.5)) { say(s, 'He keeps his word. For one hour he speaks into your ear, and his voice goes into your bones: a palm that strikes like the bottom of the sea rising. Then he walks up the shaft and is gone. Somewhere above, people begin to scream.', 'warm'); if (!s.char.scrolls.includes('abyssPalm') && !s.char.arts.includes('abyssPalm')) s.char.scrolls.push('abyssPalm'); s.char.karma += 2; chronicle(s, 'Freed a prisoner of the Drowned Queen.'); }
      else { say(s, 'He keeps his word in his own way. He teaches you, by doing it to you.', 'death'); if (hurt(s, Math.floor(s.char.maxHealth * 0.6), 'Killed by the prisoner of the Drowned Palace')) return; }
      onward(s);
    } },
    { id: 'leave', style: 'withdraw', text: 'Leave him where the Queen put him', run: s => { say(s, '"They all leave," he says, not angrily. You hear him laughing all the way up the shaft.'); onward(s); } },
  ],
});
defineScene({
  id: 'dp.throne',
  enter: s => { say(s, 'THE THRONE', 'head', 'drownedqueen'); say(s, 'At the bottom of everything, a throne of white coral, and on it a woman in green with a crown of pearls, who is not Drowned and not alive. She has been waiting for ten thousand years for someone to come and answer one question. "Tell me," she says, and the whole palace listens. "What was the name of my kingdom?"'); },
  choices: () => [
    { id: 'word', style: 'mercy', text: 'Say the word the old woman on the beach gave you', show: s => !!s.flags.drownedWord, run: s => {
      say(s, 'You say it. The Queen closes her eyes. "Yes," she says. "Yes. That was it." She takes off her crown of pearls and puts the largest pearl in your hand, and then, quite slowly, she is not there. All over the palace, the lamps begin to go out.', 'warm');
      s.flags.queenPearl = true; dive(s).pearls += 2; giveGear(s, 'drownedPearl'); chronicle(s, 'Told the Drowned Queen the name of her kingdom.'); bump(s, 'daoHeart', 6); learnHere(s, 'race.drowned', 'experience'); leave(s, true);
    } },
    { id: 'guess', style: 'deceive', text: 'Guess', run: s => { say(s, 'You say a name. She looks at you with ten thousand years of patience. "No," she says. "No one remembers." The lamps flicker.'); bump(s, 'daoHeart', -2); goto(s, 'dp.wrath'); } },
    { id: 'kneel', style: 'withdraw', text: 'Kneel, and say no one remembers', run: s => { say(s, '"No," she says. "No one does." She lets you go. As you reach the stair she says, to nobody, "Thank you for not lying."'); dive(s).pearls += 1; leave(s, true); } },
  ],
});
defineScene({
  id: 'dp.wrath',
  enter: s => say(s, 'The water comes back into the palace. All of it, at once, from every door.', 'death'),
  choices: () => [
    { id: 'swim', style: 'withdraw', text: 'Swim for the surface', run: s => { if (hurt(s, Math.floor(s.char.maxHealth * 0.3) + randInt(s, 5, 25), 'Drowned in the Drowned Palace')) return; dive(s).stones = Math.floor(dive(s).stones / 2); say(s, 'You come up into the sun with half of what you carried. The sea closes behind you with a sound like a door.'); exit(s); } },
  ],
});
defineFoe({
  id: 'drownedCourtier', img: 'fight-drownedcourt', name: 'the Drowned court', kind: 'beast', power: 280, hp: 200, speed: 120, lethal: true, human: false,
  trick: 'Bow to them, very low, and run while they bow back', deathCause: 'Taken by the Drowned court',
  hits: ['A hundred cold hands at once.', 'They do not hit; they hold, and the sea comes in.', 'Jade and bone and water.'],
  misses: ['They move as if through deep water.', 'Courtesy holds them for a breath.'],
  end: (s, how) => { if (how === 'won' || how === 'fled' || how === 'foeFled') { if (how === 'won') dive(s).stones += 20; onward(s); } else leave(s, false); },
});
defineFoe({
  id: 'holeWaiters', name: 'the rafts at the lip of the hole', kind: 'cultivator', power: 260, hp: 190, speed: 150, lethal: true, human: true, talk: 'plead', fleesAt: 0.25,
  trick: 'Throw a handful of pearls into the sea behind them', deathCause: 'Robbed and killed at the lip of the Drowned Palace', avenger: 'the raft crews',
  hits: ['Three of them at once.', 'A sword from a raft, a spear from another.', 'They know exactly how tired you are.'],
  misses: ['Their rafts rock.', 'They each want the others to go first.'],
  end: (s, how) => {
    const d = dive(s);
    if (how === 'lost' || how === 'talked') { d.stones = Math.floor(d.stones / 3); d.pearls = 0; say(s, 'They take most of it and leave you on the rock.'); }
    exit(s);
  },
});
