// THE BONE WIND DESERT (update 037). The last big region of Cangwu (WORLD_BIBLE §7.1; Reference/WorldBuilding:
// "a big part of Cangwu is one huge forbidden region ruled by a being born of the Skywarden's aura").
//  · Kuquan, the Dry Spring: an oasis halfway across. Caravans, and bone-pickers who scavenge the old war.
//  · The Shade-Sand Sect: corpse cultivators in a fortress buried since the Cangwu War. Their master, Old
//    Hollow-Eye, refines the dead and fears nothing except the sky.
//  · The White Sea of Bone: where the Eye opened, long ago, over the war's dead. The Bone Mother was born of it.
//    The war's relics lie there; once in a long while, a dead general's life lamp. The longer you stay, the
//    more she notices you.
import { roomForPet } from '../pets';
import { knowsStones } from '../../engine/words';
import { defineScene, goto, check, hurt, stat, coins, die, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, chance, randInt, rand } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore, crack, atWall, addTaint } from '../../engine/cultivation';
import { learnHere, knowsTerm, knows } from '../../engine/knowledge';
import { startFight, defineFoe } from '../../engine/combat';
import { breathActions } from './walls';
import { bagActions } from './bag';
import { after } from './flow';
import { person } from './sect-common';
import { giveGear } from '../gear';
import { newPet, petOf, petGrow } from '../pets';

const back = (s: GameState, p = 0.3) => after(s, s.location, p);
const st = (s: GameState) => (knowsStones(s) ? 'stones' : 'white stones');
const deep = (s: GameState) => layerOf(s) + (inFoundation(s) ? 6 : 0) + (inCore(s) ? 14 : 0);
const goTo = (s: GameState, loc: string, months: number, line: string, img?: string) => { pass(s, months); if (s.dead) return; s.location = loc; say(s, line, 'narr', img); back(s, 0.1); };

// ---------- the way in ----------
/** From the desert crossing: stop at the oasis instead of going on to Mo Ling. */
export const oasisStop: ChoiceDef = { id: 'oasis', to: 'kuquan', style: 'observe', text: s => knows(s, 'place.kuquan') ? 'Stop at Kuquan, the oasis halfway' : 'Stop at the oasis the caravans talk about, halfway across', hint: 'Halfway. Water that tastes of iron, and people who pick bones for a living.',
  run: s => { pass(s, 1); if (s.dead) return; s.location = 'kuquan'; arriveKuquan(s); } };
/** From Mo Ling: back east to the oasis. */
export const toKuquan: ChoiceDef = { id: 'kuquan', to: 'kuquan', style: 'withdraw', text: 'Ride east with a caravan, to the oasis of Kuquan', show: s => knows(s, 'place.kuquan'),
  run: s => { pass(s, 1); if (s.dead) return; s.location = 'kuquan'; arriveKuquan(s); } };
function arriveKuquan(s: GameState) {
  say(s, 'KUQUAN', 'head', 'kuquan');
  say(s, 'A ring of mud walls around a well, and around the walls, white dunes to every edge of the world. The water tastes of iron. Everyone here has bone dust in the creases of their hands.');
  learnHere(s, 'place.kuquan', 'observation'); learnHere(s, 'place.bone_wind', 'experience');
  back(s, 0.1);
}

// ---------- Kuquan ----------
defineScene({
  id: 'kuquan',
  choices: () => [
    { id: 'pick', style: 'plain', text: 'Go out with the bone-pickers into the near dunes (a month)', hint: 'Copper for old buckles, more for old blades. The dunes do not always give back the people who go into them.', run: s => {
      pass(s, 1); if (s.dead) return;
      const r = rand(s);
      if (r < 0.14) { say(s, 'At dusk the dune you are digging in sits up.'); startFight(s, 'duneWalker'); return; }
      if (r < 0.24) { const g = pick(s, ['warSpear', 'boneCoat']); giveGear(s, g); say(s, g === 'warSpear' ? 'Under a skull wearing a bronze helmet: a spear, the shaft long gone, the head still sharp enough to shave with.' : 'A coat of lacquered bone plates, laced with something that was once a person\'s hair. It fits you. That is the worst part.', 'warm'); chronicle(s, 'Dug a relic of the old war out of the dunes near Kuquan.'); back(s, 0.2); return; }
      const c = randInt(s, 3, 25); coins(s, c);
      say(s, pick(s, [`Buckles, arrowheads, a tooth with gold in it. The buyer at the well gives you ${c} copper and does not ask whose tooth.`, `A whole day for a handful of rings. ${c} copper. Bone-picker Wei says it was a good day.`, `You find a hand still holding a coin. You take the coin. You leave the hand. ${c} copper, all told.`]));
      if (chance(s, 0.25)) learnHere(s, 'world.cangwu_war', 'observation');
      back(s, 0.3);
    } },
    { id: 'yinsha', style: 'ruthless', text: s => knowsTerm(s, 'Shade-Sand Sect') ? 'Go down into the buried fortress of the Shade-Sand Sect' : 'Go down into the fortress the caravan masters say is buried under the sand', show: s => knows(s, 'sect.yinsha'), hint: 'They trade with anyone who comes down. Not everyone who comes down comes up.',
      run: s => goTo(s, 'yinsha', 0, 'Twenty steps down through the sand, then two hundred down through stone. Lanterns of green fire. Things in the side rooms that stand very still while you pass.', 'yinsha') },
    { id: 'whitesea', style: 'force', text: s => knowsTerm(s, 'White Sea of Bone') ? 'Go out past the last cairn, into the White Sea of Bone' : 'Go out past the last cairn, into the white the caravans will not cross', show: s => knows(s, 'place.white_sea'), hint: 'Mortals who go out there do not come back. Cultivators sometimes do.',
      run: s => { pass(s, 1); if (s.dead) return; s.location = 'whitesea'; s.flags.motherEyes = 0; say(s, 'THE WHITE SEA OF BONE', 'head', 'whitesea'); say(s, 'Past the last cairn the dunes stop being sand. They are bone, all of it, ground fine and piled in waves as high as hills, and it is warm underfoot, as if something under it were breathing.'); if (layerOf(s) === 0 && !inFoundation(s) && !inCore(s)) say(s, 'You are mortal. You feel it notice that.', 'death'); back(s, 0); } },
    { id: 'well', style: 'observe', text: 'Sit by the well and listen to the caravans', run: s => { pass(s, 0); say(s, pick(s, ['The caravan masters argue about water, prices and whether the walking dead are worse this year. They agree that they are.', 'A bone-picker says the sect below pays well for whole bodies, and spits. He knows a man who sold his brother.', 'Someone says the white sea past the cairns is breathing again. Nobody laughs.'])); learnHere(s, 'sect.yinsha', 'conversation'); if (chance(s, 0.5)) learnHere(s, 'place.white_sea', 'conversation'); back(s, 0.3); } },
    { id: 'moling', to: 'moling', style: 'withdraw', text: 'Go on west to Mo Ling (a month)', run: s => { learnHere(s, 'place.moling', 'conversation'); goTo(s, 'moling', 1, 'Four more nights across the bone. Black walls, green lanterns.', 'moling'); } },
    { id: 'east', to: 'riverfork', style: 'withdraw', text: 'Go back east to Riverfork (a month)', run: s => goTo(s, 'riverfork', 1, 'You come out of the white with a caravan of salt, and the first green field looks like a lie.', 'riverfork') },
    ...bagActions(),
    ...breathActions(['You breathe by the well at night. Under the iron of the water there is something thin and cold that might be qi, or might be the dead.']),
  ],
});
defineFoe({
  id: 'duneWalker', img: 'bonewind', name: 'the thing in the dune', kind: 'beast', power: 60, hp: 70, speed: 40, lethal: true, human: false, fleesAt: 0.15,
  trick: 'Throw sand in its eye sockets', deathCause: 'Became part of the Bone Wind Desert',
  hits: ['It holds you with too many hands.', 'A jaw that does not belong to it closes on your shoulder.', 'It drags you down into the warm bone.'],
  misses: ['It is slow, and it does not mind.', 'It gropes where you were.'],
  end: (s, how) => { say(s, how === 'won' ? 'It comes apart into the bones of five people. The other pickers sort them by value before they are cold.' : how === 'fled' ? 'You run until the well is in sight. It does not follow past the cairns.' : 'It sinks back into the dune.'); if (how === 'won') coins(s, randInt(s, 5, 15)); back(s, 0); },
});

// ---------- the Shade-Sand Sect ----------
defineScene({
  id: 'yinsha',
  enter: s => { person(s, 'hollow', 'Old Hollow-Eye', 'male', 300, 'corpse refiner', 'cold', 600, 'yinsha'); s.npcs.hollow.layer ??= 24; learnHere(s, 'sect.yinsha', 'observation'); },
  choices: s => {
    const pet = petOf(s), h = s.npcs.hollow;
    return [
      { id: 'sell', style: 'ruthless', text: s => `Sell the bodies you carry (${s.flags.bodies} for ${s.flags.bodies * 6} ${st(s)})`, show: s => (s.flags.bodies || 0) > 0, hint: 'They will not ask where. That is what you are paying for.', run: s => {
        const n = s.flags.bodies; s.char.stones += n * 6; s.char.karma += 0.5 * n; s.flags.bodies = 0;
        say(s, 'A woman with stitched lips weighs each one like rice, and writes. She pays exactly what she said she would. That is the most frightening thing about her.'); back(s, 0); } },
      { id: 'refine', style: 'ruthless', text: `Have ${h?.name || 'Old Hollow-Eye'} refine ${pet?.line === 'corpse' ? pet.name : 'a corpse for you'} with marrow from the old war (20 ${st(s)})`,
        show: s => (petOf(s)?.line === 'corpse') || (roomForPet(s) && (s.flags.bodies || 0) > 0), req: s => s.char.stones < 20 ? 'Requires: 20' : null, hint: 'Grey. Karma. A servant that will not leave you, because it cannot.', run: s => {
          s.char.stones -= 20; s.char.karma += 1; addTaint(s, 3); pass(s, 1); if (s.dead) return;
          if (petOf(s)?.line === 'corpse') { const k = petGrow(s, 50); say(s, `He works on ${s.char.beast!.name} for a month with needles of bone from the old war. ${k ? `It stands up a ${k}.` : 'It stands up straighter.'}`); }
          else { s.flags.bodies -= 1; newPet(s, 'corpse', pick(s, ['Dust', 'the Quiet Soldier', 'Old Salt']), 60); say(s, 'He takes the body you brought and keeps it a month. When you come back it is standing by the door, waiting for you. It will always wait for you.'); chronicle(s, 'Old Hollow-Eye of the Shade-Sand Sect refined a corpse for me.'); }
          back(s, 0.1); } },
      { id: 'art', style: 'bargain', text: `Ask ${h?.name || 'Old Hollow-Eye'} for the Sand-Burial Step (60 ${st(s)})`, show: s => layerOf(s) + (inFoundation(s) || inCore(s) ? 15 : 0) >= 3 && !s.char.arts.includes('sandStep') && !s.char.scrolls.includes('sandStep'),
        req: s => s.char.stones < 60 ? 'Requires: 60' : null, hint: 'A way of leaving that the sand closes over behind you.', run: s => {
          s.char.stones -= 60; s.char.scrolls.push('sandStep');
          say(s, '"For running," he says, handing you a strip of skin with characters burned into it. "Everyone should learn one way of running from the thing they cannot fight." He does not look up at the ceiling when he says it. He very carefully does not look up.'); back(s, 0); } },
      { id: 'sky', style: 'observe', text: `Ask ${h?.name || 'Old Hollow-Eye'} what he is afraid of`, show: s => !s.flags.hollowSky, run: s => {
        s.flags.hollowSky = true;
        say(s, `"Nothing down here," he says. "The dead are the most honest people I know." He is quiet for a long time. "The sky," he says at last. "I lived above ground for a hundred years, and one night it opened, over the white sea, and looked. I have not been up the stairs since. Neither should you, if you are wise. You are not."`);
        learnHere(s, 'world.eye', 'conversation', { npcId: 'hollow' }); learnHere(s, 'place.white_sea', 'conversation', { npcId: 'hollow' });
        back(s, 0); } },
      { id: 'up', style: 'withdraw', text: s => knowsTerm(s, 'Kuquan') ? 'Climb back up to Kuquan' : 'Climb back up to the oasis', run: s => goTo(s, 'kuquan', 0, 'Two hundred steps up through stone, twenty through sand. The sky is very wide.', 'kuquan') },
      ...breathActions(['You breathe in a cell the sect rents to visitors. The air down here is cold, rich, and tastes faintly of cellars.']),
    ];
  },
});

// ---------- the White Sea of Bone ----------
defineScene({
  id: 'whitesea',
  choices: () => [
    { id: 'search', style: 'force', text: 'Search the war-field for what the dead left behind (a season)', hint: 'Relics of the old war. Things the Eye made. And her.', run: s => {
      pass(s, 3); if (s.dead) return;
      addTaint(s, 4); s.flags.motherEyes = (s.flags.motherEyes || 0) + 1;
      const mortal = deep(s) === 0;
      if (mortal && hurt(s, randInt(s, 20, 60), 'Walked into the White Sea of Bone, mortal')) return;
      const r = rand(s);
      if (r < 0.25) { say(s, 'Something climbs out of the bone that was a man once, and a horse, and something else. The Eye made it. It knows what you are.'); startFight(s, 'eyeborn', { layer: 18 }); return; }
      if (r < 0.4) { if (hurt(s, Math.round(s.char.maxHealth * (0.1 + rand(s) * 0.15)), 'Buried in a bone storm in the White Sea')) return; say(s, 'A storm of bone dust for three days. You lie under your coat with your mouth full of the dead.'); }
      else if (r < 0.62) { const n = randInt(s, 1, 3); s.flags.beastCores = (s.flags.beastCores || 0) + n; say(s, `The remains of things the Eye made. Inside them, ${n} cores, warm and grey.`); }
      else if (r < 0.78) { const g = pick(s, ['warSpear', 'boneCoat', 'generalBlade']); giveGear(s, g); say(s, 'Under a ring of skulls in bronze helmets, sitting upright, a dead commander of the old war. What he carried is yours now. He does not object.', 'warm'); chronicle(s, 'Took a relic of the Cangwu War from the White Sea of Bone.'); learnHere(s, 'world.cangwu_war', 'observation'); }
      else if (r < 0.81 && !s.flags.lifeLamp) { findLamp(s); }
      else if (r < 0.88) { const id = pick(s, ['swordSeal', 'swordSeal', 'thunderSeal']); s.char.talismans[id] = (s.char.talismans[id] || 0) + 1; say(s, "In a dead officer's sleeve, folded small: a seal, still warm, with someone's strength still in it.", 'warm'); }
      else { const c = randInt(s, 15, 60); s.char.stones += c; say(s, `A soldier's purse, never spent: ${c} ${st(s)}, still warm.`); }
      if (s.dead) return;
      if ((s.flags.motherEyes || 0) >= 3 && chance(s, 0.5)) { goto(s, 'ws.mother'); return; }
      back(s, 0);
    } },
    { id: 'leave', style: 'withdraw', text: 'Walk back to the last cairn, and the well', run: s => goTo(s, 'kuquan', 1, 'You walk out of the white. Behind you, the bone smooths itself over where you were, like water.', 'kuquan') },
  ],
});
/** A dead general's life lamp: one lamp counts as two fires at Foundation; in a core, two more palaces. */
function findLamp(s: GameState) {
  s.flags.lifeLamp = true;
  say(s, 'In the ribcage of something enormous, a small bronze lamp, burning. It has been burning for three thousand years. Its owner is long dead, which is the only way a lamp like this is ever passed on.', 'warm');
  chronicle(s, 'Found a dead general\'s life lamp in the White Sea of Bone.');
  if (inFoundation(s)) { s.char.fires = Math.min(5, s.char.fires + 2); s.char.firesLit = s.char.fires; s.flags.lampSpent = true; say(s, 'You hold it to your chest. Two new fires catch from it, as if they had been waiting.', 'warm'); }
  else if (inCore(s)) say(s, 'Inside your core, two more rooms you had not known were there begin, very faintly, to glow.', 'warm');
  else say(s, 'You do not know what to do with it. Not yet. You keep it close.');
}
defineFoe({
  id: 'eyeborn', img: 'eyeborn', name: 'the thing the Eye made', kind: 'beast', power: 280, hp: 260, speed: 90, lethal: true, human: false, fleesAt: 0.1,
  trick: 'Show it your own blood', deathCause: 'Killed by a thing the Eye made, in the White Sea of Bone',
  hits: ['It hits you with a limb that has too many joints.', 'It screams with three mouths at once, and something in your ears gives.', 'It bites, and the bite is cold, and stays cold.'],
  misses: ['It turns its head to the sky, as if listening, and misses you.', 'It is fast, and wrong, and just slightly too late.'],
  end: (s, how) => { if (how === 'won') { s.flags.beastCores = (s.flags.beastCores || 0) + 2; say(s, 'It comes apart. Inside it, two cores, and a small bone carved with a picture of an eye.'); } else say(s, how === 'fled' ? 'You run until the bone is sand again. It does not follow.' : 'It goes back under the bone.'); back(s, 0); },
});
defineScene({
  id: 'ws.mother',
  enter: s => { say(s, 'THE BONE MOTHER', 'head', 'bonemother'); say(s, 'The dunes move. Not the wind: the dunes. A shape rises under them, larger than a mountain, made of everyone who died here, and turns towards you the way a sleeper turns towards a sound. Somewhere in it, very far up, something like a face. It is looking at you.'); learnHere(s, 'world.bone_mother', 'experience'); },
  choices: () => [
    { id: 'run', style: 'withdraw', text: 'Run', hint: 'She does not leave the white sea. Get out of it.', run: s => {
      if (hurt(s, Math.round(s.char.maxHealth * 0.3), 'Swallowed by the Bone Mother')) return;
      s.flags.motherEyes = 0; s.location = 'kuquan'; pass(s, 1); if (s.dead) return;
      say(s, 'You run for three days. On the third the bone under your feet turns to sand, and behind you the white sea settles, and is still.'); back(s, 0); } },
    { id: 'still', style: 'observe', text: 'Lie still, and be nothing', hint: 'She has a great many dead to remember. Perhaps she will forget one living.', run: s => {
      if (check(s, stat(s, 'daoHeart') + stat(s, 'luck') / 2 + (s.char.arts.includes('hiddenBreath') ? 30 : 0), 75)) { s.flags.motherEyes = 1; say(s, 'You lie still for a day and a night. The shape sinks back down, slowly, the way a tide goes out. She has forgotten you. For now.'); back(s, 0); }
      else { s.flags.motherEyes = 3; say(s, 'She does not forget you.', 'death'); goto(s, 'ws.mother'); } } },
    { id: 'kneel', style: 'mercy', text: 'Kneel, and speak to her', hint: 'She was all of them, once. Perhaps some of them listen.', run: s => {
      const r = rand(s);
      if (r < 0.3) { s.char.stats.daoHeart = Math.min(100, s.char.stats.daoHeart + 8); s.flags.motherEyes = 0; s.location = 'kuquan'; say(s, 'You speak to her the way you would speak to a grave. The shape listens. Something falls out of it at your feet: a single finger bone, warm. Then she sinks, and you walk out of the white sea with your heart strangely quiet.', 'warm'); chronicle(s, 'Spoke to the Bone Mother, and lived.'); back(s, 0); }
      else if (r < 0.7) { s.char.lifespan = Math.max(ageYears(s) + 1, s.char.lifespan - 10); s.flags.motherEyes = 0; s.location = 'kuquan'; say(s, 'She listens. Then she takes something from you, gently, the way the old take sweets from children: ten years. You feel them go.', 'death'); chronicle(s, 'The Bone Mother took ten years of my life.'); back(s, 0); }
      else die(s, 'Taken by the Bone Mother, in the White Sea of Bone', 'She listens. Then she reaches down, very gently, and takes all of you. The white sea is a little higher where you knelt.'); } },
  ],
});
// ---------- what is said at the well ----------
defineEvent({ id: 'kqWind', scene: 'kq.wind', pool: 'kuquan', weight: 3, cooldown: 24 });
defineScene({
  id: 'kq.wind',
  enter: s => say(s, 'At night the wind comes across the dunes and through the bones, and the bones sing. Not a tune. Something older, like a crowd of people all saying the same word at once, and nearly getting it right.'),
  choices: () => [
    { id: 'listen', style: 'observe', text: 'Listen until dawn', run: s => { pass(s, 0); if (atWall(s)) crack(s, 'Towards dawn you understand the word. It is not a word. It is the shape of giving way. Something in your own wall gives, a little, in sympathy.'); else say(s, 'You do not understand it. You are not sure you want to.'); back(s, 0); } },
    { id: 'sleep', style: 'withdraw', text: 'Stop your ears and sleep', run: s => { say(s, 'You sleep badly, and dream of a war.'); back(s, 0); } },
  ],
});
defineEvent({ id: 'kqMirage', scene: 'kq.mirage', pool: 'kuquan', weight: 2, cooldown: 36 });
defineScene({
  id: 'kq.mirage',
  enter: s => say(s, 'At noon the air over the dunes shivers, and for an hour there is an army on the horizon: banners, chariots, ten thousand soldiers, all moving without a sound towards something in the sky. Then the heat shifts and there is only sand. The bone-pickers do not even look up. "Every summer," says one.'),
  choices: () => [{ id: 'ok', text: 'Remember it', run: s => { learnHere(s, 'world.cangwu_war', 'observation'); back(s, 0); } }],
});
defineEvent({ id: 'kqCaravan', scene: 'kq.caravan', pool: 'kuquan', weight: 2, cooldown: 24 });
defineScene({
  id: 'kq.caravan',
  enter: s => say(s, 'A caravan comes in with half its camels and none of its guards. The master is shaking. "Bandits," he says. "At the dry wash. They are still there, going through what is left. My daughter is still there."'),
  choices: () => [
    { id: 'go', style: 'force', text: 'Go to the dry wash', run: s => { if (check(s, deep(s) * 8 + s.char.martial, 50)) { const c = randInt(s, 20, 60); coins(s, c); s.char.karma -= 0.5; say(s, `There are six of them. There are fewer when you leave. The daughter rides back in front of you, not speaking. Her father gives you ${c} copper and does not let go of your hand for a long time.`, 'warm'); chronicle(s, 'Brought a caravan master\'s daughter back from bandits at the dry wash.'); } else { if (hurt(s, randInt(s, 15, 35), 'Killed by bandits at the dry wash')) return; say(s, 'There are more of them than he said. You come back with a cut across your ribs and nothing else.'); } back(s, 0.1); } },
    { id: 'no', style: 'withdraw', text: 'It is not your caravan', run: s => { say(s, 'He goes from door to door. Nobody else goes either.'); back(s, 0); } },
  ],
});
