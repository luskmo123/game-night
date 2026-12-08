// THE NORTH, THE EAST, AND THE FORBIDDEN ZONES (WORLD_BIBLE §7.1). Part 2 of finishing Cangwu.
//  · The Frost Wastes (north of Hanyue): ice tribes, and the sealed Ruin-Beast burial ground.
//  · The Thundering Mountains (east of Jiulu): thunder cultivators, and an ancient teleport array off-planet,
//    found here but dead for now (the hook for leaving the world, much later).
//  · Forbidden zones: the Weeping Valley (souls sing), the Inverted Lake (the sky is below you), the Severed
//    Peak (a mountain cut in half by one sword 50,000 years ago; the intent still kills).
import { defineScene, goto, check, bump, hurt, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore, inSoul, inForging, crack, atWall, addTaint, cultivate, monthlyGain, canForge } from '../../engine/cultivation';
import { bodyLevel, bodyMethod, learnBody } from '../../engine/body';
import { learnHere, knows } from '../../engine/knowledge';
import { startFight, defineFoe } from '../../engine/combat';
import { breathActions } from './walls';
import { stonesWord } from './foundation';
import { WORDS } from '../words';
import { makeSure } from '../../engine/words';
import { after } from './flow';

const back = (s: GameState, p = 0.3) => after(s, s.location, p);
const deep = (s: GameState) => (inSoul(s) ? 30 + (s.char.soul || 0) : inCore(s) ? 22 + s.char.stage : inFoundation(s) ? 16 + s.char.stage : layerOf(s));
const arrive = (s: GameState, to: string, months: number, head: string, img: string, line: string, k: string) => {
  pass(s, months); if (s.dead) return; s.location = to;
  if (!s.flags[`seen:${to}`]) { s.flags[`seen:${to}`] = true; say(s, head, 'head', img); chronicle(s, `Came to ${head[0]}${head.slice(1).toLowerCase()}.`); }
  say(s, line); learnHere(s, k, 'observation'); back(s, 0.2);
};

// ---------- the roads ----------
export const northGate: ChoiceDef = {
  id: 'frost', to: 'frost', style: 'withdraw', text: 'Go out through the northern gate into the Frost Wastes', show: s => s.location === 'hanyue' && knows(s, 'place.frost_wastes'),
  hint: 'The cold out there kills Foundation cultivators in a night.', run: s => arrive(s, 'frost', 1, 'THE FROST WASTES', 'frost', 'White, to the end of the world, and a wind with teeth. Out here the snow does not fall; it is already everywhere, and it moves. Far off, a column of smoke: people live here, somehow.', 'place.frost_wastes'),
};
export const thunderRoad: ChoiceDef = {
  id: 'thunder', to: 'thunder', style: 'withdraw', text: 'Take the road east into the Thundering Mountains (two months)', show: s => s.location === 'jiulu' && knows(s, 'place.thunder_mountains'),
  req: s => deep(s) >= 16 ? null : 'The lightning there kills anyone below the layers.', run: s => arrive(s, 'thunder', 2, 'THE THUNDERING MOUNTAINS', 'thunder', 'Black peaks under a sky that never stops. Lightning walks the ridges like a living thing, looking for something. The cultivators who live here have scars like branches all over their skin, and are proud of them.', 'place.thunder_mountains'),
};

// ---------- the Frost Wastes ----------
defineScene({
  id: 'frost',
  choices: () => [
    { id: 'tribe', style: 'mercy', text: 'Winter with an ice tribe', hint: 'They live in houses of snow, and breathe the cold.', run: s => {
      pass(s, 6); if (s.dead) return;
      if (!s.flags.iceTribe) { s.flags.iceTribe = true; say(s, 'A tribe of the ice takes you in for no reason you can see. They feed you seal fat and say nothing for a month. Then an old woman sits behind you and breathes, and you learn that the cold is not your enemy. It is only waiting to be asked.', 'warm', 'frosttribe'); learnHere(s, 'place.frost_wastes', 'experience'); if (s.char.roots.kind !== 'none') { s.flags.frostBreathOffered = true; } }
      else say(s, pick(s, ['A winter of seal fat and silence. The children have stopped staring at you.', 'You help bury an old man under the ice, standing up, facing north. They do not say why. You do not ask.']));
      bump(s, 'constitution', 1); back(s, 0.2);
    } },
    { id: 'frostbreath', style: 'special', text: 'Ask the old woman to teach you the ice breathing', show: s => !!s.flags.frostBreathOffered && s.char.manual !== 'frostBreath', hint: 'A new way to breathe. Changing costs some of what you built.', run: s => {
      s.char.manual = 'frostBreath'; s.char.qi = Math.floor(s.char.qi * 0.75);
      say(s, 'She breathes, and you breathe with her, and the cold comes in like a guest who knows where everything is.', 'warm'); chronicle(s, 'Learned the ice breathing of the Frost Wastes.'); back(s, 0);
    } },
    { id: 'hunt', style: 'force', text: 'Hunt the white beasts on the ice', run: s => { pass(s, 1); if (s.dead) return; startFight(s, 'frostBeast', { power: Math.max(260, deep(s) * 24), hp: Math.max(220, deep(s) * 15), speed: Math.max(140, deep(s) * 8), data: { cores: 2 } }); } },
    { id: 'burial', style: 'force', text: 'Go to the burial ground nobody goes near', show: s => !!s.flags.iceTribe, hint: 'The tribe will not take you. They will point.', run: s => goto(s, 'fw.burial') },
    ...breathActions(['You breathe on the open ice. The cold comes in, clean and enormous, and does not ask your permission.']),
    { id: 'home', to: 'hanyue', style: 'withdraw', text: 'Go back south to Hanyue', run: s => { pass(s, 1); if (s.dead) return; s.location = 'hanyue'; back(s, 0.2); } },
  ],
});
defineFoe({
  id: 'frostBeast', img: 'fight-frostbeast', name: 'the white thing on the ice', kind: 'beast', power: 300, hp: 240, speed: 150, lethal: true, human: false, fleesAt: 0.2,
  trick: 'Lead it onto thin ice', deathCause: 'Killed by a beast on the Frost Wastes',
  hits: ['Claws like icicles, and as many.', 'It comes out of the snow under your feet.', 'Its breath freezes your arm to your side.'],
  misses: ['It is white on white; so, now, are you.', 'The wind takes its charge sideways.'],
  end: (s, how, data) => { if (how === 'won') { s.flags.beastCores = (s.flags.beastCores || 0) + (data?.cores || 1); say(s, 'Its cores are blue and so cold they burn.'); } back(s, 0); },
});
defineScene({
  id: 'fw.burial',
  enter: s => { say(s, 'THE RUIN-BEAST BURIAL GROUND', 'head', 'burial'); say(s, 'A valley of ribs. Each rib is the size of a hall. Something died here before there were nations, and was buried under the ice by somebody who wanted it to stay buried: there are seals cut into every bone, still faintly warm. In the middle, frozen in the ice, an eye the size of a lake. Closed. Mostly.'); learnHere(s, 'place.ruin_burial', 'observation'); },
  choices: () => [
    { id: 'blood', style: 'force', text: 'Cut into a bone where the seal is broken, and drink what is inside', show: s => !s.flags.ruinBlood, hint: 'Old blood. Very old. It may remake you, or unmake you.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'constitution') + stat(s, 'daoHeart') / 2 + deep(s), 85)) { s.flags.ruinBlood = true; s.char.maxHealth += 200; s.char.stats.constitution = Math.min(100, s.char.stats.constitution + 10); addTaint(s, 10); say(s, 'It goes down like molten iron. For nine days you are something else, something very large, lying in the ice, remembering being alive. When you come back to yourself your bones are heavier and your skin does not cut.', 'warm'); chronicle(s, 'Drank the blood of a Ruin-Beast under the Frost Wastes.'); }
      else if (hurt(s, Math.floor(s.char.maxHealth * 0.7), 'Unmade by the blood of a Ruin-Beast')) return;
      else say(s, 'It is too much. You vomit black ice for a month. You live. That is all.', 'death');
      back(s, 0);
    } },
    { id: 'eye', style: 'observe', text: 'Look into the eye', hint: 'It is closed. Mostly.', run: s => { say(s, 'You look. Far down in the ice, behind the lid, something moves. You get the feeling, very clearly, that it has noticed you, and that it is patient, and that it has been patient for a long time.', 'death'); s.flags.ruinNoticed = true; bump(s, 'sense', 3); back(s, 0); } },
    { id: 'leave', style: 'withdraw', text: 'Leave the bones as they are', run: s => back(s, 0) },
  ],
});

// ---------- the Thundering Mountains ----------
defineScene({
  id: 'thunder',
  choices: () => [
    { id: 'temper', style: 'force', text: 'Stand on a ridge in the storm and let it strike you (a season)', hint: 'Your body learns lightning. Heaven\'s will hurt less.', run: s => {
      pass(s, 3); if (s.dead) return;
      if (hurt(s, Math.floor(s.char.maxHealth * (0.2 + (s.char.roots.kind === 'mutated' ? 0 : 0.15))), 'Struck down on a ridge of the Thundering Mountains')) return;
      s.flags.thunderTemper = Math.min(3, (s.flags.thunderTemper || 0) + 1);
      say(s, ['The first time, it knocks you off the ridge. You climb back up.', 'The lightning knows you now. It still hurts. It hurts in a way your body has started to understand.', 'You stand in the storm and it goes through you like a river through a gorge, and out the other side. Your skin is all branches.'][s.flags.thunderTemper - 1], 'warm');
      if (s.flags.thunderTemper === 3) chronicle(s, 'Tempered my body in the Thundering Mountains.');
      back(s, 0.2);
    } },
    { id: 'temple', style: 'observe', text: 'Sit with the scarred cultivators in their storm temple', run: s => {
      const lines = [
        { t: '"Somewhere in these peaks is a gate older than the world\'s grading," an old thunder-cultivator says. "It leads off the world. It has not opened in thirty thousand years."', k: 'place.ancient_array' },
        { t: '"Lightning is heaven\'s judgement in a hurry," a young woman says. "Here it has all the time in the world. We learn to answer it."', k: 'cult.tribulation' },
      ];
      const l = pick(s, lines); say(s, l.t); learnHere(s, l.k, 'conversation', { npcId: `thunder:${l.k}` }); pass(s, 1); back(s, 0.3);
    } },
    // the gate off the world (update 053): the Last Emperor's key wakes it; only a forged soul survives the crossing
    { id: 'gate', to: 'kuanglan', style: 'special', text: s => s.flags.gateCrossed ? 'Wake the old gate with the key, and cross again' : 'Set the warm black stone into the ring of the old gate', show: s => !!s.flags.arrayKey && knows(s, 'place.ancient_array'),
      req: s => (inForging(s) || bodyLevel(s) >= 46 ? null : 'The ring would carry you, and the carrying would take you apart. It needs a soul that has been forged, or a body that cannot be taken apart.'), hint: s => (s.flags.gateCrossed ? 'A month. It still hurts.' : 'It leads off the world. Nobody knows what is on the other side.'), run: s => goto(s, 'tm.gate') },
    { id: 'array', style: 'force', text: 'Search the deepest peaks for the old gate', show: s => knows(s, 'place.ancient_array') && !s.flags.ancientArray, hint: 'Where the lightning is thickest.', run: s => goto(s, 'tm.array') },
    ...breathActions(['You breathe in the lee of a peak while the storm walks overhead. Every breath tastes of iron and ozone.']),
    { id: 'home', to: 'jiulu', style: 'withdraw', text: 'Go back west to the Nine Roads', run: s => { pass(s, 2); if (s.dead) return; s.location = 'jiulu'; back(s, 0.2); } },
  ],
});
defineScene({
  id: 'tm.array',
  enter: s => say(s, 'A month of climbing toward the place where the lightning never stops. At the top: a ring of black stones a hundred paces across, each one carved with characters no one on this world can read. The lightning strikes the ring, over and over, and the ring drinks it, and does nothing.', 'narr', 'thunderarray'),
  choices: () => [
    { id: 'study', style: 'observe', text: 'Study the ring until you understand what it is', run: s => {
      pass(s, 2); if (s.dead) return; s.flags.ancientArray = true;
      say(s, 'It is a gate. You are almost sure of it. A gate to somewhere that is not this world, built by people who could move between worlds. It is dead, or sleeping: it needs something to wake it that this world does not have any more. You memorise every line of it, for later.', 'warm');
      learnHere(s, 'place.ancient_array', 'observation'); chronicle(s, 'Found the ancient array in the Thundering Mountains. It leads off the world. It is asleep.'); back(s, 0);
    } },
    { id: 'wake', style: 'force', text: 'Pour your own qi into the ring', hint: 'It drinks lightning. What will it do with you?', run: s => {
      if (hurt(s, Math.floor(s.char.maxHealth * 0.45), 'Drained by the ancient array in the Thundering Mountains')) return;
      s.flags.ancientArray = true; say(s, 'The ring takes everything you give it, and more, and for one heartbeat a line of it glows. Far away, past the sky, something answers. Then nothing. You lie on the black stone for a day before you can stand. It is not dead. It is waiting for something much stronger than you.', 'death');
      learnHere(s, 'place.ancient_array', 'experience'); chronicle(s, 'Woke one line of the ancient array, for one heartbeat.'); back(s, 0);
    } },
  ],
});

defineScene({
  id: 'tm.gate',
  enter: s => {
    if (s.flags.gateCrossed) { say(s, 'The ring knows the stone now. It wakes at a touch, all its lines at once, and the lightning above it stops, as if holding its breath.'); return; }
    // the Last Emperor named this world when he gave the key; whoever holds it knows what Cangwu is
    { const w = WORDS.find(x => x.word === 'Cangwu'); if (w) makeSure(s, w, true); }
    say(s, 'You climb to the ring through a storm that seems to lean away from you. When you set the black stone into the one place on the ring where it fits, the lightning above the peak stops. For the first time in thirty thousand years, the Thundering Mountains are silent.');
    say(s, 'Then the lines on the black stones light, one after another, around the whole ring, and the air in the middle of it turns to glass, and behind the glass there are stars.', 'warm');
  },
  choices: () => [
    { id: 'cross', style: 'force', text: 'Step through', run: s => {
      const first = !s.flags.gateCrossed;
      pass(s, 1); if (s.dead) return;
      if (hurt(s, Math.floor(s.char.maxHealth * (first ? 0.35 : 0.15)), 'Torn apart crossing the ancient gate')) return;
      s.flags.gateCrossed = (s.flags.gateCrossed || 0) + 1; s.location = 'kuanglan';
      if (first) {
        say(s, inForging(s) ? 'There is no road. There is a long fall sideways through something that is not a place, and the forged soul in you rings the whole way like a struck bell, and holds. Something in your chest tears anyway. Then red sand, under a sky with two suns.' : 'There is no road. There is a long fall sideways through something that is not a place, and it tries to take you apart, and your body, through every one of its open gates, refuses. Something tears anyway. Then red sand, under a sky with two suns.', 'death');
        chronicle(s, `Crossed the ancient gate off Cangwu at ${Math.floor(s.char.ageMonths / 12)}. Came out on another world.`);
        goto(s, 'kl.arrive'); return;
      }
      say(s, 'The long fall sideways, and the bell in your soul, and red sand again.');
      after(s, 'kuanglan', 0.1);
    } },
    { id: 'wait', style: 'withdraw', text: 'Take the stone back out', run: s => { say(s, 'The lines go dark one by one. The lightning remembers itself.'); back(s, 0); } },
  ],
});

// ---------- Kuanglan: the first world off Cangwu (update 053; WORLD_BIBLE §2.3, §6.2: the humbling meeting with a higher layer) ----------
defineScene({
  id: 'kl.arrive',
  enter: s => {
    say(s, 'KUANGLAN', 'head');
    say(s, 'A plain of red sand, and on it a low city of white stone built around a great hall with no roof, where rings of light stand open on the floor like doors. People step out of the rings carrying crates, and step into others, and nobody looks up at the sky, because to them it is only a sky.');
    say(s, `A clerk in grey is waiting for you by the dead gate you came through, as if it were her job to wait there, and perhaps it is. "Arrival through the old Cangwu array," she says, writing. "First in four thousand years. Grade-three native. ${inForging(s) ? 'Soul Forging, early' : 'Body tempered past the marrow'}." She looks at you, briefly. "Adequate. Register at the hall. Do not fight anyone. They are all stronger than you."`);
    for (const k of ['world.cultivators', 'world.nation_tiers', 'world.planet_grades', 'world.alliance', 'world.azure_ember', 'place.kuanglan']) learnHere(s, k, 'experience');   // standing on another world proves the whole chain
  },
  choices: () => [{ id: 'ok', text: 'Look up at the two suns, and then go in', run: s => after(s, 'kuanglan', 0) }],
});
defineScene({
  id: 'kuanglan',
  choices: () => [
    { id: 'hall', style: 'observe', text: 'Watch the array hall', run: s => {
      pass(s, 1); if (s.dead) return;
      say(s, pick(s, [
        'A family steps through a ring with their whole house in a sleeve, and out of another a man who stands on nothing, a foot above the floor, and does not seem to notice. Nobody stares at him. Somebody stares at you.',
        'A board of jade lists the rings and where they go: worlds you have never heard of, each with a grade beside it. Five. Six. Seven. One, at the top, simply says the seat. None of them says Cangwu.',
        'Two cultivators argue over a fare. Either of them, you understand slowly, could have ended the Cangwu War in an afternoon.',
      ]));
      after(s, 'kuanglan', 0.2);
    } },
    { id: 'register', style: 'bargain', text: s => `Register with the Alliance (100 ${stonesWord(s)})`, show: s => !s.flags.allianceRegistered, req: s => (s.char.stones < 100 ? 'Requires: 100' : null),
      hint: 'Without a token, the rings will not take you anywhere.', run: s => {
        s.char.stones -= 100; s.flags.allianceRegistered = s.t;
        say(s, 'The clerk gives you a token of grey jade with your name on it, misspelled. "Cangwu," she says. "We will need to look that up." The token is warm. It is the first thing anyone off your world has ever given you.');
        chronicle(s, 'Registered with the Thousand-Star Alliance at Kuanglan.'); after(s, 'kuanglan', 0);
      } },
    { id: 'rings', style: 'withdraw', text: 'Ask about passage through the rings', show: s => !!s.flags.allianceRegistered, run: s => {
      say(s, '"Grade-three natives travel on a provisional token," the clerk says, "to grade-four and five worlds only, and pay double." She looks at a list. "The rings beyond the frontier are not open to you yet." Somewhere a ring hums. It is not for you.');
      after(s, 'kuanglan', 0);
    } },
    ...breathActions(['You breathe on a roof of white stone under two suns. The air here is rich, and strange, and it does not know you.']),
    { id: 'home', to: 'thunder', style: 'withdraw', text: 'Go back through the old gate to Cangwu', run: s => {
      pass(s, 1); if (s.dead) return;
      if (hurt(s, Math.floor(s.char.maxHealth * 0.15), 'Torn apart crossing the ancient gate')) return;
      s.location = 'thunder'; say(s, 'The long fall sideways, the bell, and then the storm again, and the lightning, and the black peaks of home, which look very small now.'); back(s, 0.1);
    } },
  ],
});

// ---------- the forbidden zones (excursions from nearby places) ----------
export const forbiddenRoads: ChoiceDef[] = [
  { id: 'weeping', style: 'force', text: 'Go into the Weeping Valley', show: s => ['moling', 'corpsecourt'].includes(s.location) && knows(s, 'place.weeping_valley'), hint: 'The souls there sing. Some people stay to listen.', run: s => goto(s, 'fz.weeping') },
  { id: 'lake', style: 'force', text: 'Go out to the Inverted Lake', show: s => s.location === 'yunze' && knows(s, 'place.inverted_lake'), hint: 'The sky is below you there.', run: s => goto(s, 'fz.lake') },
  { id: 'severed', style: 'force', text: 'Climb the Severed Peak', show: s => ['chiyuan', 'luoyan'].includes(s.location) && knows(s, 'place.severed_peak'), hint: 'A mountain cut in half by one sword. The cut still cuts.', run: s => goto(s, 'fz.severed') },
];
defineScene({
  id: 'fz.weeping',
  enter: s => { say(s, 'THE WEEPING VALLEY', 'head', 'weeping'); say(s, 'A narrow valley of grey grass, and the sound. Thousands of voices, singing, very softly, a song with no words that is the saddest thing you have ever heard. You cannot see them. The singing is coming from the grass, the stones, the air in your own mouth.'); learnHere(s, 'place.weeping_valley', 'observation'); },
  choices: () => [
    { id: 'listen', style: 'observe', text: 'Sit down and listen', hint: 'Some people never get up.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'daoHeart') + (inSoul(s) ? 25 : 0), 65)) { if (inSoul(s)) { s.char.qi += 20000; say(s, 'The song goes into the small thing inside you that has your face, and it sings back, and grows.', 'warm'); } else { bump(s, 'comprehension', 3); say(s, 'You listen until you understand that it is not sad. It is only very, very old. You get up, eventually.', 'warm'); } }
      else { bump(s, 'daoHeart', -6); s.char.ageMonths += 60; say(s, 'You sit and listen. When you get up, five years have gone, and your hair has grey in it, and you cannot remember the faces of the people you loved. They come back, slowly. Not all of them.', 'death'); }
      back(s, 0);
    } },
    { id: 'forge', style: 'special', text: 'Give your soul to the song, and let it be forged', show: s => canForge(s), hint: 'Everyone who ever sang here was hammered here. Not all of them came out.', run: s => goto(s, 'fs.ready') },
    { id: 'singer', style: 'observe', text: 'Listen for the one voice that is not part of the song', show: s => inSoul(s) && (s.char.soul || 0) >= 4 && !s.flags.singerDone, run: s => goto(s, 'fs.singer') },
    { id: 'leave', style: 'withdraw', text: 'Put your fingers in your ears and walk out', run: s => { say(s, 'It follows you for a mile, inside your head.'); back(s, 0); } },
  ],
});
defineScene({
  id: 'fz.lake',
  enter: s => { say(s, 'THE INVERTED LAKE', 'head', 'invertedlake'); say(s, 'A lake as still as glass. In it, perfectly reflected, the sky. Then you look up, and the sky is not there: there is water, hanging above you, with fish in it. You are standing on the sky. If you fall, you will fall up, forever.'); learnHere(s, 'place.inverted_lake', 'observation'); },
  choices: () => [
    { id: 'sit', style: 'observe', text: 'Sit on the sky and breathe', run: s => {
      pass(s, 3); if (s.dead) return;
      if (chance(s, 0.12)) { say(s, 'You lose your balance. You fall upward for a very long time, through water, through cloud, through cold, and land, somehow, on the shore, a year later, with no memory of the year.', 'death'); pass(s, 12, { quiet: true }); if (s.dead) return; back(s, 0); return; }
      if (atWall(s)) crack(s, 'Upside down, your wall is upside down too, and from this side you can see where it was never finished.', 2);
      else cultivate(s, 0, monthlyGain(s) * 3 * 2);
      back(s, 0);
    } },
    { id: 'leave', style: 'withdraw', text: 'Walk back to the shore very carefully', run: s => back(s, 0) },
  ],
});
defineScene({
  id: 'fz.severed',
  enter: s => { say(s, 'THE SEVERED PEAK', 'head', 'severedpeak'); say(s, 'A mountain, cut in half from summit to root by a single stroke, fifty thousand years ago. The two halves lean apart. The cut between them is smooth as a mirror, and the air in the cut is still sharp: a bird that flies through it comes out the other side in two pieces.'); learnHere(s, 'place.severed_peak', 'observation'); },
  choices: () => [
    { id: 'walk', style: 'force', text: 'Walk into the cut, and feel the intent', hint: 'It killed a mountain. It can kill you.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'comprehension') + s.char.martial / 2 + deep(s), 95)) { if (!s.char.scrolls.includes('severingSword') && !s.char.arts.includes('severingSword')) s.char.scrolls.push('severingSword'); say(s, 'You walk into the cut, and the intent of the stroke goes through you, and you do not die. For one moment you understand exactly what the swordsman understood: that there was only one stroke, and it was always going to land. You carry the understanding out like a coal in your hands.', 'warm'); chronicle(s, 'Walked the cut of the Severed Peak and understood the stroke.'); }
      else if (hurt(s, Math.floor(s.char.maxHealth * 0.6), 'Cut in half by the intent in the Severed Peak')) return;
      else say(s, 'Three steps in, the intent finds you, and opens your arm from shoulder to wrist without touching it. You get out. You do not try again for a long time.', 'death');
      back(s, 0);
    } },
    // the Hundred Gates (update 051): a body at the end of its marrow can stand in the cut, and let it strike its gates open
    { id: 'gates', style: 'force', text: 'Stand in the cut with your body, not your soul, and let it strike', show: s => bodyLevel(s) >= 40 && (!bodyMethod(s) || bodyMethod(s)!.cap < 55),
      hint: 'A body that has reached the marrow might survive it. Might.', run: s => {
        pass(s, 12); if (s.dead) return;
        if (check(s, stat(s, 'constitution') + bodyLevel(s), 100)) learnBody(s, 'hundredGates', 'A year in the cut. The intent strikes you, again and again, always in a new place, and every place it strikes, something opens instead of breaking.');
        else if (hurt(s, Math.floor(s.char.maxHealth * 0.5), 'Cut open by the intent in the Severed Peak')) return;
        else say(s, 'The intent strikes. Your body does not open. It splits. You crawl out of the cut, and it takes a year to close.', 'death');
        back(s, 0);
      } },
    { id: 'leave', style: 'withdraw', text: 'Look, and leave', run: s => { bump(s, 'sense', 1); back(s, 0); } },
  ],
});
// the forbidden zones are rumoured where their neighbours drink
const ZONE_RUMORS = [
  ['moling', 'place.weeping_valley', '"North of the desert there is a valley where the dead sing," a corpse-master says. "Bad for business. Nobody can work there."'],
  ['yunze', 'place.inverted_lake', '"Our whales will not fly over the Inverted Lake," a herder says. "The sky is the wrong way up there."'],
  ['chiyuan', 'place.severed_peak', '"The best swords ever made were made to answer the Severed Peak," an old smith says. "None of them could."'],
] as const;
for (const [pool, k, line] of ZONE_RUMORS) {
  defineEvent({ id: `fzRumor:${pool}`, scene: `fz.rumor:${pool}`, pool, weight: 3, once: true, cond: s => !knows(s, k) });
  defineScene({ id: `fz.rumor:${pool}`, enter: s => { say(s, line); learnHere(s, k, 'overheard', { npcId: `fz:${k}` }); }, choices: () => [{ id: 'ok', text: 'Remember it', run: s => back(s, 0) }] });
}
