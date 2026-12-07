// THE ABYSSAL SEA (WORLD_BIBLE §7.1 south): an ocean of devil cultivators, beast islands, lawless rogue isles,
// and the Drowned, a race of risen sea-corpses born at the edge of an old Eye-zone (§5.3). No nation rules
// it. Mortals can reach the last harbour, Wuya, but cannot cross the water: you need a ship (and luck) or
// to be past the layers and fly. The Drowned Palace (palace.ts) surfaces out there, about once in an age.
import { roomForPet } from '../pets';
import { defineScene, goto, check, bump, coins, hurt, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore, addTaint } from '../../engine/cultivation';
import { learnHere, knows } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats, foundationStats } from '../../engine/combat';
import { remembered } from '../../engine/enemies';
import { breathActions } from './walls';
import { stonesWord } from './foundation';
import { careerActions } from './careers';
import { palaceActions } from './palace';
import { after } from './flow';
import { giveGear } from '../gear';

const back = (s: GameState, p = 0.3) => after(s, s.location, p);
const st = (s: GameState) => stonesWord(s);
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);
const deep = (s: GameState) => (pastQi(s) ? 16 + s.char.stage : layerOf(s));
const goHome = (s: GameState, to: string, months: number, line: string) => { say(s, line); pass(s, months); if (s.dead) return; s.location = to; after(s, to, 0.2); };

// ---------- getting there ----------
export const southRoad: ChoiceDef = {
  id: 'south', to: 'wuya', style: 'withdraw', text: 'Take the south road to the coast (three months)', show: s => knows(s, 'place.abyssal_sea') && !s.sect,
  hint: 'Past the last nation, the land stops. After that, the sea.', run: s => {
    pass(s, 3); if (s.dead) return; s.location = 'wuya';
    say(s, 'WUYA HARBOUR', 'head', 'wuya');
    say(s, 'The road ends at a town built on black rocks and the bones of ships. Crows on every roof. The sea beyond it is not blue and not grey; it is the colour of a deep well, and it goes on to the edge of the sky. Nobody in the town looks at it for long.');
    learnHere(s, 'place.wuya', 'observation'); learnHere(s, 'place.abyssal_sea', 'observation'); chronicle(s, 'Came to Wuya Harbour, at the edge of the Abyssal Sea.');
    after(s, 'wuya', 0);
  },
};
export const flySouth: ChoiceDef = {
  id: 'flysouth', to: 'wuya', style: 'withdraw', text: 'Fly south over the nations to the sea (a season)', show: s => pastQi(s) && knows(s, 'place.abyssal_sea') && !s.sect && !['wuya', 'isles'].includes(s.location),
  hint: 'Nobody below you will look up. If they do, they will kneel.', run: s => { goHome(s, 'wuya', 3, 'You go south on the wind for a season, over nations whose names you never learn. Then the land stops.'); },
};

// ---------- Wuya Harbour ----------
defineScene({
  id: 'wuya',
  choices: () => [
    ...careerActions(),
    { id: 'nets', text: 'Gut sea-beasts on the drying racks', hint: 'Pay in copper, and in smell.', run: s => { say(s, pick(s, ['A fish as long as a boat, with a human hand in its stomach. Nobody remarks on it.', 'You gut sea-beasts for a month. Some of them have teeth on the inside, too.'])); coins(s, randInt(s, 6, 12)); pass(s, 1); back(s); } },
    { id: 'tavern', style: 'observe', text: 'Drink at the Drowned Lantern and listen', run: s => {
      const lines = [
        { t: '"The Drowned come up the beach at the new moon," a one-armed sailor says. "Corpses that walk out of the sea. Don\'t look them in the face. They\'re looking for theirs."', k: 'race.drowned' },
        { t: '"There\'s a palace under the sea," the tavern-keeper says, polishing a cup that will never be clean. "Comes up once in a hundred years, with its lamps lit. Last time, my grandfather saw it. He never went to sea again."', k: 'place.drowned_palace' },
        { t: '"No nation out there," a rogue says. "Isles. Whoever is strongest on an isle owns it, until somebody stronger comes. The Sea Lord of Black Reef owns nine."', k: 'place.isles' },
      ];
      const l = pick(s, lines); say(s, l.t); learnHere(s, l.k, 'overheard', { npcId: `wuya:${l.k}` }); pass(s, 1); back(s, 0.3);
    } },
    { id: 'passage', to: 'isles', style: 'bargain', text: s => `Buy passage to the isles on a sea-junk (20 ${st(s)})`, show: s => !pastQi(s) && layerOf(s) >= 1, req: s => s.char.stones < 20 ? 'Requires: 20' : null,
      hint: 'Mortals are not taken. Ships do not always arrive.', run: s => { s.char.stones -= 20; crossing(s); } },
    { id: 'fly', to: 'isles', style: 'force', text: 'Fly out over the water to the isles', show: s => pastQi(s), run: s => { say(s, 'The harbour falls behind you. Then there is only black water, and wind, and far ahead, a scatter of rocks like teeth.'); pass(s, 1); if (s.dead) return; arriveIsles(s); } },
    { id: 'shore', style: 'observe', text: 'Walk the shore at the new moon', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sea.shore'); } },
    { id: 'cores', style: 'bargain', text: s => `Sell your beast cores (${s.flags.beastCores} for ${s.flags.beastCores * 6} ${st(s)})`, show: s => (s.flags.beastCores || 0) > 0, run: s => { s.char.stones += s.flags.beastCores * 6; say(s, 'A woman with scales tattooed on her neck weighs them on a brass hand and pays without arguing.'); s.flags.beastCores = 0; back(s, 0); } },
    ...breathActions(['You breathe on the black rocks with the sea in front of you. Something comes in with the salt that is not salt.']),
    flySouth,
    { id: 'home', to: 'heng', style: 'withdraw', text: 'Take the long road north to Great Heng (three months)', run: s => goHome(s, 'heng', 3, 'You go north, away from the sea. For a month you hear it in your sleep.') },
  ],
});
function crossing(s: GameState) {
  pass(s, 1); if (s.dead) return;
  const r = randInt(s, 0, 3);
  if (r === 0) { say(s, 'A storm on the fourth night. The junk goes over. You hold on to a spar for two days, and come ashore on an isle with nothing.'); s.char.coins = 0; if (hurt(s, randInt(s, 8, 20), 'Drowned in the Abyssal Sea')) return; }
  else if (r === 1) { say(s, 'Something rises beside the ship in the dark, a long back with lights along it, and goes down again. The sailors pray for an hour. Nobody sleeps.'); }
  else if (r === 2) { say(s, 'Pirates in a black junk. The captain pays them in passengers. You are not chosen. A girl from the hold is.'); bump(s, 'daoHeart', -1); }
  else say(s, 'Nine days of wind and black water, and then the isles.');
  arriveIsles(s);
}
function arriveIsles(s: GameState) {
  s.location = 'isles';
  if (!s.flags.sawIsles) { s.flags.sawIsles = true; say(s, 'THE ROGUE ISLES', 'head', 'isles'); say(s, 'Rocks and reefs and green humps of islands, hundreds of them, out to the horizon. On some of them there are halls. On some of them there are things that are not people. Nobody here asks where you came from. Nobody here would care.'); learnHere(s, 'place.isles', 'observation'); chronicle(s, 'Crossed to the Rogue Isles of the Abyssal Sea.'); }
  after(s, 'isles', 0);
}

// ---------- the Rogue Isles ----------
defineScene({
  id: 'isles',
  choices: () => [
    { id: 'reef', style: 'force', text: 'Hunt sea-beasts on the reefs', hint: 'Their cores sell in Wuya. Some of them hunt back.', run: s => {
      pass(s, 1); if (s.dead) return;
      say(s, pick(s, ['The reef at low tide. Something with too many eyes is waiting in a pool.', 'A shell the size of a cart opens, slowly, as you pass.']));
      const big = pastQi(s);
      startFight(s, 'seaBeast', big ? { ...foundationStats(Math.max(1, s.char.stage), 1), data: { cores: 3 } } : { ...cultivatorStats(Math.max(1, layerOf(s) + 1)), data: { cores: 1 } });
    } },
    { id: 'claim', style: 'force', text: 'Claim a cave on an empty isle', show: s => !s.flags.isleCave, hint: 'Rich air, no landlord. Until someone comes to take it.', run: s => {
      pass(s, 1); if (s.dead) return; s.flags.isleCave = s.t;
      say(s, 'A little isle with one bent tree and a cave that breathes cold, rich air. You scratch your mark on the rock at the entrance. Out here, that is a deed, as long as you can keep it.', 'warm', 'islecave'); chronicle(s, 'Claimed a cave on an empty isle in the Abyssal Sea.');
      back(s, 0);
    } },
    { id: 'reef-lord', style: 'ruthless', text: 'Serve the Sea Lord of Black Reef for a season', show: s => knows(s, 'place.isles'), hint: 'Raiding merchant junks. Stones, and blood on them.', run: s => {
      pass(s, 3); if (s.dead) return;
      if (chance(s, 0.25)) { say(s, 'A merchant junk with someone on board who flies, and does not want to be raided.'); startFight(s, 'junkGuard', { ...cultivatorStats(deep(s) >= 16 ? 14 : layerOf(s) + 1), data: { raid: true } }); return; }
      say(s, pick(s, ['A season of black sails. You take a salt junk, a silk junk, a junk full of children someone was selling. The Sea Lord takes the children.', 'You guard the Black Reef while the Sea Lord\'s people raid. Nobody attacks. You are paid for nothing, and you are glad.']));
      s.char.stones += randInt(s, 8, 20) + (pastQi(s) ? 20 : 0); s.char.karma += 1; s.flags.reefHand = true; back(s, 0.2);
    } },
    { id: 'shallows', style: 'observe', text: 'Wade into the shallows where the Drowned stand', hint: 'They do not attack. Usually.', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sea.shallows'); } },
    { id: 'market', style: 'observe', text: 'Walk the floating market and listen', run: s => {
      const lines = [
        { t: '"The Drowned are what\'s left of a sea kingdom," a pearl-diver says. "The sky looked at it, ten thousand years ago. Everyone in it went into the water, and they are still coming out."', k: 'race.drowned' },
        { t: '"The palace comes up when the tide of the age turns," an old woman with no teeth says. "Its lamps are lit. Its doors are open. Everyone goes in. Not everyone comes out, and the ones who do are rich, or mad."', k: 'place.drowned_palace' },
        { t: '"Heng sends disciples out here to hunt," a rogue says. "They pay the Sea Lord not to notice. The Sea Lord takes their money and then notices anyway."', k: 'world.great_heng' },
      ];
      const l = pick(s, lines); say(s, l.t); learnHere(s, l.k, 'overheard', { npcId: `isles:${l.k}` }); pass(s, 1); back(s, 0.3);
    } },
    ...palaceActions(),
    ...breathActions(s0IsCave()),
    { id: 'home', to: 'wuya', style: 'withdraw', text: s => pastQi(s) ? 'Fly back to Wuya Harbour' : 'Find a junk back to Wuya Harbour', run: s => { if (!pastQi(s)) { const r = randInt(s, 0, 4); if (r === 0) { say(s, 'The junk sinks in sight of the harbour. You swim the last of it.'); if (hurt(s, 10, 'Drowned in sight of Wuya Harbour')) return; } } goHome(s, 'wuya', 1, 'The isles drop behind you. Wuya\'s crows come out to meet the boat.'); } },
  ],
});
function s0IsCave(): string[] { return ['You breathe in your cave on the empty isle. The sea comes in through the rock with every wave, cold and rich.', 'You breathe on a reef while the tide comes in around you. The air out here is as thick as a sect peak\'s.']; }

defineFoe({
  id: 'seaBeast', img: 'fight-seabeast', name: 'the thing from the reef', kind: 'beast', power: 80, hp: 80, speed: 50, lethal: true, human: false, fleesAt: 0.2,
  trick: 'Drive it into the shallows where it cannot turn', deathCause: 'Killed by a sea-beast on the reefs of the Abyssal Sea',
  hits: ['A tentacle like a ship\'s cable.', 'Teeth inside teeth.', 'It drags you under, and lets you go only to drag you again.'],
  misses: ['It is slow out of the water.', 'The tide turns, and so does it.'],
  end: (s, how, data) => {
    if (how === 'won' || how === 'foeFled') { const n = how === 'won' ? data?.cores || 1 : 0; s.flags.beastCores = (s.flags.beastCores || 0) + n; say(s, n ? `You cut ${n === 1 ? 'a core' : `${n} cores`} out of it, pale and warm, the size of a fist.` : 'It goes back into the deep. You keep your legs.'); }
    else if (how === 'fled') say(s, 'You run up the rocks. It watches you from the water until dark.');
    back(s, 0);
  },
});
defineFoe({
  id: 'junkGuard', name: 'the merchant\'s guard', kind: 'cultivator', power: 70, hp: 60, speed: 58, layer: 4, lethal: true, human: true, talk: 'plead', fleesAt: 0.2,
  trick: 'Cut the rigging so the sail comes down on him', deathCause: 'Killed raiding a merchant junk for the Sea Lord', avenger: 'the merchant house that hired him',
  hits: ['A sword that has done this on many decks.', 'He fights like a man defending his own children. Perhaps he is.', 'The deck tilts and his foot does not.'],
  misses: ['The swell takes him off balance.', 'A rope gets between you.'],
  end: (s, how) => {
    if (how === 'killed' || how === 'won' || how === 'robbed') { s.char.stones += randInt(s, 15, 35); s.char.karma += 1; say(s, 'The junk is yours, and everything on it. The Sea Lord takes half. Out here, that is generous.'); }
    else say(s, 'You go back over the side with nothing.');
    back(s, 0);
  },
});

// ---------- the Drowned ----------
defineScene({
  id: 'sea.shore',
  enter: s => say(s, 'At midnight the tide goes out further than tides should, and up the wet black sand, out of the sea, come people. Grey, swollen, slow, with seaweed in their hair and water running from their mouths. They do not look at the town. They walk up to the tide line and stand there, faces to the land, as if waiting for someone to call their names.', 'narr', 'drowned'),
  choices: () => [
    { id: 'watch', style: 'observe', text: 'Stay in the dark and watch until dawn', run: s => { say(s, 'At dawn they turn, all at once, and walk back into the sea. One of them, a child, looks back. At you.'); learnHere(s, 'race.drowned', 'observation'); bump(s, 'sense', 1); back(s, 0); } },
    { id: 'speak', style: 'mercy', text: 'Walk down and ask one of them its name', hint: 'The town would stop you, if anyone in the town were awake.', run: s => {
      learnHere(s, 'race.drowned', 'experience');
      if (check(s, stat(s, 'daoHeart') + s.char.learning / 3, 60)) { say(s, 'An old woman with barnacles on her cheek looks at you for a long time. Her mouth moves. What comes out is water, and then a word, in a language nobody has spoken for ten thousand years. You remember it. You will remember it all your life.', 'warm'); s.flags.drownedWord = true; bump(s, 'daoHeart', 2); }
      else { say(s, 'It opens its mouth, and the sea comes out of it, and keeps coming. You wake up on the sand with your lungs full of salt.', 'death'); s.char.health = Math.max(1, s.char.health - 15); addTaint(s, 2); }
      back(s, 0);
    } },
  ],
});
defineScene({
  id: 'sea.shallows',
  enter: s => say(s, 'Waist-deep, on a sandbar between two isles, the Drowned stand in rows facing the open sea, the way people stand at a funeral. The water around them is very still. Some of them wear things they died in: a jade pin, a bronze bell, a ring with a seal.', 'narr', 'drowned'),
  choices: () => [
    { id: 'read', style: 'mercy', text: 'Read the seals on their rings, and say the names aloud', show: s => s.char.learning >= 40 || !!s.flags.drownedWord, hint: 'Old script. Very old.', run: s => {
      learnHere(s, 'race.drowned', 'experience');
      if (check(s, s.char.learning + (s.flags.drownedWord ? 25 : 0), 65)) {
        s.flags.drownedNamed = (s.flags.drownedNamed || 0) + 1;
        say(s, 'You read a name from a seal, and say it. The Drowned who wears it turns its head, slowly, and the water in its eyes runs out like tears. It puts something in your hand, cold, round, and walks into the deep without looking back.', 'warm');
        s.char.stones += 12; s.flags.drownedPearls = (s.flags.drownedPearls || 0) + 1; bump(s, 'daoHeart', 2);
        if (s.flags.drownedNamed >= 3 && !s.flags.drownedFriend) { s.flags.drownedFriend = true; say(s, 'After the third, the whole sandbar turns to look at you. From then on the Drowned stand aside when you pass. Out here, that is worth more than a sect.'); chronicle(s, 'Gave three of the Drowned back their names.'); }
      } else say(s, 'The script swims in front of your eyes. You say something. It is not the right name. The Drowned does not move.');
      back(s, 0);
    } },
    { id: 'rob', style: 'ruthless', text: 'Take the jade from one of them', hint: 'They are dead. Probably.', run: s => {
      if (chance(s, 0.5)) { s.char.stones += 15; s.char.karma += 1; say(s, 'It lets you take the pin out of its hair. It does not move. Every other Drowned on the sandbar turns, very slowly, and looks at you. You leave quickly.'); s.flags.drownedHate = true; back(s, 0); }
      else { say(s, 'Its hand closes on your wrist like a tide closing on a stone.'); startFight(s, 'drownedOne'); }
    } },
    { id: 'leave', style: 'withdraw', text: 'Wade back out quietly', run: s => back(s, 0) },
  ],
});
defineFoe({
  id: 'drownedOne', img: 'fight-drowned', name: 'one of the Drowned', kind: 'beast', power: 90, hp: 110, speed: 35, lethal: true, human: false,
  trick: 'Drag it up out of the water onto dry sand', deathCause: 'Pulled under by the Drowned',
  hits: ['It holds you under. It is in no hurry.', 'Its grip is the grip of the whole sea.', 'Cold water fills your mouth, from the inside.'],
  misses: ['It is slow, out of the deep.', 'The sand gives under it.'],
  end: (s, how) => { if (how === 'won') { s.char.stones += 15; s.flags.drownedHate = true; say(s, 'It lies down in the shallows, and the sea takes it back. The others watch you all the way to the shore.'); } back(s, 0); },
});

// ---------- events at sea ----------
defineEvent({ id: 'seaTide', scene: 'sea.tide', pool: 'isles', weight: 2, cooldown: 36 });
defineScene({
  id: 'sea.tide',
  enter: s => say(s, 'A beast tide. The sea boils from the horizon to the reef, and the things in it come up onto the isles all at once, the way rats come out of a burning granary. The halls ring their bells. Everyone runs for the highest rock.', 'narr', 'beasttide'),
  choices: () => [
    { id: 'hold', style: 'force', text: 'Hold the rock with the others', run: s => { if (check(s, deep(s) * 3 + s.char.martial / 2, 55)) { say(s, 'Three days and nights. When the sea goes down, the rock is covered in cores. You take your share, and some of the share of people who are not there to take it.'); s.flags.beastCores = (s.flags.beastCores || 0) + randInt(s, 2, 5); } else { say(s, 'Something gets onto the rock.'); if (hurt(s, randInt(s, 15, 40), 'Killed in a beast tide on the Rogue Isles')) return; } back(s, 0); } },
    { id: 'cave', style: 'withdraw', text: 'Seal yourself in your cave', show: s => !!s.flags.isleCave, run: s => { say(s, 'You wall the entrance with stones and sit in the dark for three days while things scratch at the rock. On the fourth day there is silence, and your mark on the cave is gone, scraped off by something with claws.'); back(s, 0); } },
    { id: 'fly', style: 'withdraw', text: 'Fly away and come back when it is over', show: s => pastQi(s), run: s => { say(s, 'You watch it from the clouds: the whole archipelago, writhing.'); back(s, 0); } },
  ],
});
defineEvent({ id: 'seaClaim', scene: 'sea.claim', pool: 'isles', weight: 3, cooldown: 30, cond: s => !!s.flags.isleCave });
defineScene({
  id: 'sea.claim',
  enter: s => say(s, 'When you come back to your isle there is a man sitting in your cave with his feet on your things. A rogue, scarred, with a sea-serpent tattoo. "Finders keepers," he says. "Out here that is the only law."'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Teach him the second law', run: s => startFight(s, 'caveRogue', cultivatorStats(Math.min(15, deep(s) >= 16 ? 14 : layerOf(s) + randInt(s, 0, 2)))) },
    { id: 'leave', style: 'withdraw', text: 'Find another cave', run: s => { delete s.flags.isleCave; say(s, 'There are other isles. There are always other isles, until there are not.'); back(s, 0); } },
  ],
});
defineFoe({
  id: 'caveRogue', name: 'the man in your cave', kind: 'cultivator', power: 70, hp: 60, speed: 58, layer: 4, lethal: true, human: true, talk: 'plead', fleesAt: 0.2,
  trick: 'Kick the cookfire into his face', deathCause: 'Killed over a cave on an empty isle', avenger: 'his brothers of the serpent tattoo',
  hits: ['He fights like a man who has taken a lot of caves.', 'A knife you did not see.', 'The cave is small and he knows it better.'],
  misses: ['You know where the floor is wet.', 'He is overconfident.'],
  end: (s, how) => { if (how === 'fled' || how === 'lost') { delete s.flags.isleCave; say(s, 'The cave is his now.'); } else say(s, 'The cave is yours again. You scratch your mark deeper.'); back(s, 0); },
});
defineEvent({ id: 'seaLord', scene: 'sea.lord', pool: 'isles', weight: 2, once: true, cond: s => pastQi(s) || !!s.flags.reefHand });
defineScene({
  id: 'sea.lord',
  enter: s => say(s, 'A black ship with nine sails comes for you. On its deck, on a chair made of a whale\'s jaw, sits the Sea Lord of Black Reef: a woman, very old, very beautiful, with eyes like a shark\'s, deciding whether you are useful.', 'narr', 'sealord'),
  choices: () => [
    { id: 'serve', style: 'ruthless', text: 'Kneel and be her hand on the isles', run: s => { s.flags.reefHand = true; s.flags.lordFavour = true; s.char.stones += 40; s.char.karma += 1; giveGear(s, 'blackPearl'); say(s, `"Good," she says, and gives you forty ${st(s)} and a black pearl to wear, so everyone on the isles knows whose you are.`); chronicle(s, 'Knelt to the Sea Lord of Black Reef.'); back(s, 0); } },
    { id: 'refuse', style: 'force', text: 'Bow, and say you belong to no one', run: s => { if (check(s, stat(s, 'daoHeart') + deep(s) * 2, 65)) { say(s, 'She laughs, delighted. "Then belong to no one," she says, "far from my reef." The ship sails on. Nobody follows you. Yet.'); } else { say(s, 'She stops laughing. "Then no one will miss you," she says.'); remembered(s, { id: `sealord:${s.t}`, name: 'the Sea Lord of Black Reef', why: 'you would not kneel', grudge: true, layer: Math.max(18, deep(s) + 3), growth: 1 }); } back(s, 0); } },
  ],
});
defineEvent({ id: 'seaChild', scene: 'sea.child', pool: 'isles', weight: 2, once: true, cond: s => !!s.flags.drownedFriend && roomForPet(s) });
defineScene({
  id: 'sea.child',
  enter: s => say(s, 'A Drowned child has been following you for a month: always at the edge of the water, always a little closer. Today it is sitting on the rock outside your shelter, dripping, holding out a shell. It does not speak. It never will.', 'narr', 'drowned'),
  choices: () => [
    { id: 'name', style: 'mercy', text: 'Give it a name', run: s => { s.char.beast = { name: 'Little Tide', kind: 'drowned child', power: 45 + deep(s) * 3, bornT: s.t }; say(s, 'You call it Little Tide. It does not answer to it. It comes when you call anyway.', 'warm'); chronicle(s, 'Was followed home by a Drowned child, and named it.'); back(s, 0); } },
    { id: 'send', style: 'withdraw', text: 'Point to the sea, and wait until it goes', run: s => { say(s, 'It goes. It leaves the shell.'); back(s, 0); } },
  ],
});
