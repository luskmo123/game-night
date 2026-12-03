// Phase 1 events: village and hills. Every scene offers several approach styles (NPCS_AND_CHOICES B1).
import { defineScene, check, bump, hurt, coins, living, remember, npcDies, stat, addNpc, makeName } from '../../engine/core';
import { say, chronicle, ageYears, npcAge, type GameState, type Npc } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass, pronoun } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { after } from './village';

const done = (s: GameState) => after(s, 'village', 0);
const parents = (s: GameState) => living(s, n => n.role === 'father' || n.role === 'mother');
const he = (n: Npc) => pronoun(n);
const him = (n: Npc) => (n.sex === 'female' ? 'her' : 'him');
const his = (n: Npc) => (n.sex === 'female' ? 'her' : 'his');

// ---------- the bullies ----------
defineEvent({ id: 'bullies', scene: 'ev.bullies', pool: 'village', weight: 3, cond: s => s.npcs.bully?.alive && ageYears(s) < 18, cooldown: 14 });
defineScene({
  id: 'ev.bullies',
  enter: s => { const b = s.npcs.bully; say(s, `${b.name} and two of his cousins block the dike path. ${b.name} is ${npcAge(s, b)} and already as big as a grown man. He holds out his hand.`); say(s, '"Coins."'); },
  choices: s => [
    { id: 'pay', text: `Give him your coins (${s.char.coins})`, style: 'bargain', run: s => { remember(s, s.npcs.bully, 'paid when told to', 5); s.npcs.bully.fear = Math.max(0, s.npcs.bully.fear - 5); say(s, 'He counts them and pats your cheek. "Good dog." The cousins laugh all the way down the dike.'); coins(s, -s.char.coins); bump(s, 'daoHeart', -1); done(s); } },
    { id: 'half', text: 'Offer him half and look him in the eye', style: 'bargain', run: s => {
      if (check(s, stat(s, 'daoHeart'), 55)) { coins(s, -Math.floor(s.char.coins / 2)); say(s, 'He looks at you for a long moment. Then he takes the half and spits near your feet, not on them.'); remember(s, s.npcs.bully, 'stood his ground', -2); }
      else { say(s, 'He takes all of it, then hits you for the insult.'); coins(s, -s.char.coins); if (hurt(s, 6, 'Beaten on the dike')) return; }
      done(s); } },
    { id: 'run', text: 'Run into the reeds', style: 'withdraw', run: s => {
      if (check(s, stat(s, 'sense') + 10, 50)) say(s, 'You know the reeds better than they do. Their shouts get smaller and stop.');
      else { say(s, 'The mud takes your foot. They catch you. It does not last long, but it lasts long enough.'); coins(s, -s.char.coins); if (hurt(s, 10, 'Beaten in the reeds')) return; }
      done(s); } },
    { id: 'fight', text: 'Hit him first', style: 'force', hint: 'He is twice your weight.', run: s => {
      const b = s.npcs.bully;
      if (check(s, s.char.martial + stat(s, 'constitution') / 2, 70)) {
        say(s, `Your fist catches ${b.name} in the throat. He goes down choking. The cousins stare at you as if you were a stranger. Then they help him up and leave without a word.`);
        remember(s, b, 'humiliated in front of his cousins', -30, 3); b.fear += 25; chronicle(s, `Beat ${b.name} on the dike. He will not forget.`);
      } else { say(s, 'You land one blow. Then all three of them are on you.'); coins(s, -s.char.coins); remember(s, b, 'tried to fight', -10); if (hurt(s, 16, 'Beaten to death on the dike')) return; }
      done(s); } },
    { id: 'lie', text: 'Say your father is right behind you', style: 'deceive', run: s => {
      if (check(s, stat(s, 'luck') + s.char.learning / 3, 55)) say(s, 'The cousins glance up the path. That is enough. You walk past them with your heart in your teeth.');
      else { say(s, `"Your father?" ${s.npcs.bully.name} laughs. Then he takes the coins anyway, and your shoes.`); coins(s, -s.char.coins); }
      done(s); } },
  ],
});

// ---------- a cultivator in the sky ----------
defineEvent({ id: 'overhead', scene: 'ev.overhead', pool: 'village', weight: 2, cooldown: 30 });
defineScene({
  id: 'ev.overhead',
  enter: s => { say(s, 'A streak of light crosses the sky from west to east, so fast the sound comes after it. Around you, every adult in the village drops to their knees.', 'narr', 'sky'); },
  choices: () => [
    { id: 'kneel', text: 'Kneel like the others', run: s => { say(s, 'You press your forehead to the mud until the sound is gone. Nobody gets up for a long time.'); done(s); } },
    { id: 'watch', text: 'Stay standing and watch it', style: 'observe', run: s => {
      say(s, 'You watch the light until it is gone. For a moment, just before it vanishes, you feel it look back at you, the way a man glances at an ant he has decided not to step on.');
      bump(s, 'sense', 1); bump(s, 'daoHeart', 1); s.flags.sawCultivator = (s.flags.sawCultivator || 0) + 1;
      if (chance(s, 0.3)) { const n = pick(s, living(s, x => x.family) .concat([])); if (n) { say(s, `${n.name} drags you down by the collar. "Do you want to die?"`); remember(s, n, 'stared at a cultivator', -2); } }
      done(s); } },
    { id: 'follow', text: 'Run toward where it came down', style: 'force', hint: 'It came down in the hills. Something came down.', run: s => {
      pass(s, 1);
      if (s.dead) return;
      if (check(s, stat(s, 'luck'), 60)) {
        say(s, 'You find a burned circle in the grass and a single crane feather, its edge still glowing like a coal. When you touch it, it is cold.');
        s.char.items.push('Ember-edged crane feather'); chronicle(s, 'Found a glowing crane feather where a cultivator came down.');
      } else if (check(s, stat(s, 'sense'), 55)) say(s, 'You find the place. Burned grass. Two sets of footprints that end in the middle of nowhere. You leave quickly.');
      else { say(s, 'You find the place. A man in grey is sitting there, eating a pear. He looks at you. You forget the walk home. You wake in your own bed with a headache that lasts a month.'); hurt(s, 6, 'Something in the hills'); bump(s, 'sense', 2); }
      done(s); } },
    { id: 'work', text: 'Go back to work', style: 'withdraw', run: s => { say(s, 'What happens in the sky is not your business. That is what everyone says. You say it too.'); done(s); } },
  ],
});

// ---------- illness at home ----------
defineEvent({ id: 'parentIll', scene: 'ev.parentIll', pool: 'village', weight: 2, cond: s => parents(s).length > 0, cooldown: 36 });
defineScene({
  id: 'ev.parentIll',
  enter: s => { const p = pick(s, parents(s)); s.scene.data = { id: p.id }; say(s, `${p.name} coughs blood into a rag and hides the rag. You find it anyway.`); },
  choices: s => {
    const p = s.npcs[s.scene.data!.id];
    const outcome = (s: GameState, bonus: number) => {
      if (check(s, 40 + bonus, 50)) { say(s, `${p.name} recovers slowly. By the end of the season ${he(p).toLowerCase()} is shouting at the chickens again.`, 'warm'); remember(s, p, 'cared for me when I was ill', 15); }
      else { npcDies(s, p, 'Lung sickness', `${p.name} dies before the month is out. ${he(p)} was ${npcAge(s, p)}.`); say(s, 'The village carpenter makes the coffin from your door.'); bump(s, 'daoHeart', 2); }
      pass(s, 1); done(s);
    };
    return [
      { id: 'county', text: 'Walk to Qingli County for real medicine (20 copper)', style: 'bargain', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null, run: s => { coins(s, -20); say(s, 'Three days there, three back. The pharmacist wraps the medicine in red paper.'); outcome(s, 30); } },
      { id: 'healer', text: 'Call the village healer (5 copper)', req: s => s.char.coins < 5 ? 'Requires: 5 copper' : null, run: s => { coins(s, -5); say(s, 'The healer burns mugwort and shakes his head a great deal.'); outcome(s, 10); } },
      { id: 'herb', text: 'Climb the hills for the herb the healer named', style: 'force', hint: 'Wolfbane grows on the north slope. So do wolves.', run: s => {
        if (check(s, stat(s, 'sense') + s.char.martial / 2, 60)) { say(s, 'You find it at dusk in a crack of black rock, and run all the way home.'); outcome(s, 25); }
        else { say(s, 'A wolf finds you before you find the herb.'); if (hurt(s, 14, 'Torn by a wolf on the north slope')) return; outcome(s, 0); } } },
      { id: 'sit', text: `Sit by ${him(p)} and wait`, style: 'mercy', run: s => { say(s, `You sit by ${p.name} every night. ${he(p)} tells you things about ${his(p)} own parents that ${he(p).toLowerCase()} never told anyone.`, 'warm'); remember(s, p, 'sat with me', 20); outcome(s, 0); } },
    ];
  },
});

// ---------- the pedlar's ginseng ----------
defineEvent({ id: 'pedlar', scene: 'ev.pedlar', pool: 'village', weight: 2, cooldown: 30 });
defineScene({
  id: 'ev.pedlar',
  enter: s => { s.scene.data = { real: chance(s, 0.08) }; say(s, 'A pedlar with a cart of pots spreads a cloth by the well. On the cloth: a gnarled root in a lacquer box. "Thousand-year spirit ginseng. Thirty copper, because I like your face."'); },
  choices: s => [
    { id: 'buy', text: 'Buy it (30 copper)', style: 'bargain', req: s => s.char.coins < 30 ? 'Requires: 30 copper' : null, run: s => {
      coins(s, -30);
      if (s.scene.data!.real) { s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 }); say(s, 'The pedlar is gone before you unwrap it. The root is warm in your hand. It is not a thousand years old. It is real.'); chronicle(s, 'Bought a real old ginseng from a pedlar who did not know what he had.'); }
      else say(s, 'The pedlar is gone before you unwrap it. It is a carrot root, dyed with tea and carved with a knife.');
      done(s); } },
    { id: 'look', text: 'Ask to hold it first', style: 'observe', run: s => {
      if (check(s, stat(s, 'sense') + s.char.learning / 3, 55)) say(s, s.scene.data!.real ? 'It is warm, and it is real. The pedlar does not know it. You hand it back slowly and buy it for twenty, haggling as if you did not care.' : 'There are knife marks under the dye. You hand it back. The pedlar smiles as if you had passed a test.');
      else say(s, 'It smells of earth and old tea. You cannot tell.');
      if (s.scene.data!.real && s.char.coins >= 20 && check(s, stat(s, 'sense'), 50)) { coins(s, -20); s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 }); }
      done(s); } },
    { id: 'rob', text: 'Wait until dark and take it from his cart', style: 'ruthless', run: s => {
      if (check(s, stat(s, 'luck') + stat(s, 'sense') / 2, 65)) { s.char.karma += 1; say(s, 'He sleeps under the cart. You take the box. In the morning he is gone, and so is the box\'s weight: it was a carrot root all along. You keep it anyway.'); if (s.scene.data!.real) { s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 }); say(s, 'No. It is real. You do not sleep that night.'); } }
      else { say(s, 'He was not asleep. The pot he breaks over your head is the only thing he sells that night.'); if (hurt(s, 12, 'Caught robbing a pedlar')) return; }
      done(s); } },
    { id: 'ignore', text: 'Walk on', style: 'withdraw', run: s => { say(s, 'Old Lame Bo buys it. He boils it for his wife. Her teeth turn orange.'); done(s); } },
  ],
});

// ---------- flood ----------
defineEvent({ id: 'flood', scene: 'ev.flood', pool: 'village', weight: s => ((s.t % 12) >= 5 && (s.t % 12) <= 7 ? 3 : 0), cooldown: 48 });
defineScene({
  id: 'ev.flood',
  enter: s => say(s, 'The rain does not stop for nine days. On the tenth night the dike breaks with a sound like a door the size of the sky. Water comes through the village in the dark.', 'narr', 'flood'),
  choices: () => [
    { id: 'neighbors', text: 'Pull the neighbours out of the low houses', style: 'mercy', hint: 'The current is strong.', run: s => {
      if (check(s, stat(s, 'constitution') + s.char.martial / 2, 60)) { say(s, 'You drag out the widow Rong and her grandson. The grandson bites you. You do not let go.'); s.flags.floodHero = true; chronicle(s, 'Saved the widow Rong and her grandson from the flood.'); bump(s, 'daoHeart', 2); }
      else { say(s, 'The water takes your legs out from under you. You hit something hard.'); if (hurt(s, 18, 'Drowned in the dike flood')) return; }
      done(s); } },
    { id: 'grain', text: 'Save the family grain', style: 'plain', run: s => { say(s, 'You carry the grain jars up to the loft one by one. The house fills to the window. The grain is dry. You are not.'); coins(s, 10); done(s); } },
    { id: 'shrine', text: 'Climb to the hill shrine and wait it out', style: 'withdraw', run: s => {
      say(s, 'You spend the night with forty others on the shrine steps, listening to the water take things in the dark.');
      const lost = living(s, n => n.family && npcAge(s, n) > 55);
      if (lost.length && chance(s, 0.4)) { const n = pick(s, lost); npcDies(s, n, 'Drowned in the flood', `In the morning, ${n.name} is not on the steps.`); }
      done(s); } },
  ],
});

// ---------- tax collectors ----------
defineEvent({ id: 'tax', scene: 'ev.tax', pool: 'village', weight: 2, cooldown: 24, cond: s => s.char.background !== 'orphan' });
defineScene({
  id: 'ev.tax',
  enter: s => say(s, 'Tax men from the county ride in with a sect disciple behind them, a bored boy of eighteen in a pale blue robe. This year the tax is double. "Tribute," says the clerk. The disciple yawns.'),
  choices: () => [
    { id: 'pay', text: 'Pay it (half your coins)', run: s => { coins(s, -Math.ceil(s.char.coins / 2)); say(s, 'You pay. The disciple does not look at you. You are not worth looking at.'); done(s); } },
    { id: 'hide', text: 'Hide the coin jar in the reeds and claim poverty', style: 'deceive', run: s => {
      if (check(s, stat(s, 'luck') + 10, 55)) say(s, 'The clerk believes your empty house. He beats your neighbour instead.');
      else { say(s, 'The disciple flicks a finger. The coin jar floats out of the reeds and lands at the clerk\'s feet. Nobody speaks. The clerk takes all of it.'); coins(s, -s.char.coins); }
      done(s); } },
    { id: 'plead', text: 'Kneel and beg the disciple to lower it', style: 'mercy', run: s => { say(s, 'The disciple looks at you for the first time. "Do you know how many villages there are?" He rides on. The tax stays double.'); coins(s, -Math.ceil(s.char.coins / 2)); bump(s, 'daoHeart', -1); done(s); } },
    { id: 'watch', text: 'Watch the disciple closely', style: 'observe', run: s => { say(s, 'His hands never touch the reins. The horse goes where he wants anyway. When the clerk is not looking, he takes a small white stone out of his sleeve and holds it, eyes closed, as if it were warm.'); s.flags.sawSpiritStone = true; coins(s, -Math.ceil(s.char.coins / 2)); done(s); } },
  ],
});

// ---------- the sweetheart (Tier S archetype 3: the childhood sweetheart) ----------
defineEvent({ id: 'sweetMeet', scene: 'ev.sweetMeet', pool: 'village', weight: 6, once: true, cond: s => !!s.npcs.sweetheart?.alive && !s.flags.metSweet });
defineScene({
  id: 'ev.sweetMeet',
  enter: s => { const n = s.npcs.sweetheart; say(s, `${n.name} from the potter's house is sitting on the dike with a burned sweet potato, trying to break it in half with ${his(n)} hands. ${he(n)} sees you looking.`); },
  choices: s => {
    const n = s.npcs.sweetheart;
    return [
      { id: 'help', text: `Break it for ${him(n)}`, style: 'mercy', run: s => { s.flags.metSweet = true; remember(s, n, 'broke the sweet potato for me', 15); say(s, `You break it. You give ${him(n)} the bigger half without thinking. ${he(n)} notices. ${he(n)} does not say anything, but ${he(n).toLowerCase()} is there the next day too.`, 'warm'); done(s); } },
      { id: 'take', text: 'Ask for half', style: 'bargain', run: s => { s.flags.metSweet = true; remember(s, n, 'asked for half', 5); say(s, `${he(n)} thinks about it, then hands you the smaller half. Fair.`); done(s); } },
      { id: 'tease', text: `Laugh at ${him(n)}`, style: 'force', run: s => { s.flags.metSweet = true; remember(s, n, 'laughed at me', -10); say(s, `${he(n)} throws the potato at your head. It is still hot.`); done(s); } },
      { id: 'pass', text: 'Walk past', style: 'withdraw', run: s => { s.flags.metSweet = true; say(s, 'You walk past. Behind you, the potato breaks with a soft sound.'); done(s); } },
    ];
  },
});

// ---------- Teacher Cen's warning (seed clue) ----------
defineEvent({ id: 'teacher', scene: 'ev.teacher', pool: 'village', weight: 2, once: true, cond: s => !!s.npcs.teacher?.alive });
defineScene({
  id: 'ev.teacher',
  enter: s => say(s, 'Teacher Cen catches you staring at the stars from the schoolhouse steps. He is drunk, which is rare. "Don\'t look up too long," he says. "The sky looks back. My grandfather said that. His grandfather said it."'),
  choices: () => [
    { id: 'ask', text: 'Ask what it means', style: 'observe', run: s => { say(s, '"Means?" He laughs. "It means old men were afraid of something. Look at the star that never moves, boy. Everything else turns around it. Why does a star not move?" He falls asleep on the steps before you can answer.'); s.flags.clueSky = true; bump(s, 'comprehension', 1); remember(s, s.npcs.teacher, 'listened', 5); done(s); } },
    { id: 'write', text: 'Write the words down', style: 'special', req: s => s.char.learning < 15 ? 'Requires: you to know enough characters' : null, run: s => { s.flags.clueSky = true; s.char.items.push('Scrap of paper: "The sky looks back."'); say(s, 'You write it on a scrap of paper and keep it. You do not know why.'); done(s); } },
    { id: 'laugh', text: 'Laugh and go home', style: 'withdraw', run: s => { say(s, 'He watches you go. "Laugh," he says to nobody. "Everyone laughs."'); done(s); } },
  ],
});

// ---------- a dying beggar ----------
defineEvent({ id: 'beggar', scene: 'ev.beggar', pool: 'village', weight: 1.5, once: true });
defineScene({
  id: 'ev.beggar',
  enter: s => say(s, 'An old beggar lies against the shrine wall, breathing badly. His hands are clamped around something wrapped in rags. His eyes are milky, but they follow you.'),
  choices: () => [
    { id: 'water', text: 'Give him water', style: 'mercy', run: s => { say(s, 'He drinks. "Kind," he says. "Kind is expensive. Remember that." He dies in the night. In his hands: a flat grey stone carved with half a character you cannot read.'); s.char.items.push('Grey stone with half a character'); s.flags.beggarKind = true; chronicle(s, 'Gave water to a dying beggar. He left a carved grey stone.'); done(s); } },
    { id: 'take', text: 'Take what he is holding', style: 'ruthless', run: s => { s.char.karma += 2; say(s, 'His grip is iron, then nothing. In the rags: a flat grey stone carved with half a character. His eyes stay open, on you.'); s.char.items.push('Grey stone with half a character'); chronicle(s, 'Took a carved stone from a dying beggar\'s hands.'); done(s); } },
    { id: 'ask', text: 'Ask him who he is', style: 'observe', run: s => { say(s, '"I was," he says, and that is all. He dies with his hands closed. The village buries him with whatever he held. You will wonder about it for years.'); s.flags.beggarBuried = true; done(s); } },
    { id: 'leave', text: 'Leave him', style: 'withdraw', run: s => { say(s, 'In the morning he is gone. Nobody knows where. There is a dry patch on the wet stones where he lay, the shape of a kneeling man facing east.'); s.flags.clueEast = true; done(s); } },
  ],
});

// ---------- fire ----------
defineEvent({ id: 'fire', scene: 'ev.fire', pool: 'village', weight: 1.5, cooldown: 40 });
defineScene({
  id: 'ev.fire',
  enter: s => say(s, 'Fire in the Song house. The thatch goes up all at once. Someone is screaming that the baby is still inside.'),
  choices: () => [
    { id: 'go', text: 'Go in', style: 'mercy', hint: 'The roof is already sagging.', run: s => {
      if (check(s, stat(s, 'constitution') + stat(s, 'luck') / 2, 65)) { say(s, 'You come out with the baby wrapped in your shirt and your hair on fire. The Song mother kneels to you in the mud. You do not know what to do with your hands.'); chronicle(s, 'Carried the Song baby out of a burning house.'); bump(s, 'daoHeart', 3); s.flags.songDebt = true; }
      else { say(s, 'You get in. The roof comes down. Someone pulls you out by the ankles. The baby does not come out.'); if (hurt(s, 20, 'Burned in the Song house')) return; }
      done(s); } },
    { id: 'water', text: 'Run the bucket line', run: s => { say(s, 'Buckets until your arms give out. The house burns anyway. The baby is found alive under a water jar, by luck.'); done(s); } },
    { id: 'watch', text: 'Stand back and watch', style: 'withdraw', run: s => { say(s, 'You watch with everyone else. Fire is fire. You learn the sound a roof makes before it falls.'); done(s); } },
  ],
});

// ---------- background troubles ----------
defineEvent({ id: 'merchantThugs', scene: 'ev.merchantThugs', pool: 'village', weight: 3, cooldown: 20, cond: s => s.char.background === 'merchant' && !!s.npcs.father?.alive });
defineScene({
  id: 'ev.merchantThugs',
  enter: s => say(s, `Three men from Riverfork come to the stall. They want a "protection fee". Your father ${s.npcs.father.name} smiles and smiles and sweats through his shirt.`),
  choices: () => [
    { id: 'pay', text: 'Pay them from your own savings (20 copper)', style: 'bargain', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null, run: s => { coins(s, -20); remember(s, s.npcs.father, 'paid the thugs for me', 10); say(s, 'They leave. Your father does not thank you. That night he puts an extra piece of pork in your bowl.', 'warm'); done(s); } },
    { id: 'county', text: 'Run to the county constable', style: 'plain', run: s => { if (check(s, stat(s, 'luck'), 50)) say(s, 'The constable comes, eats for free, and the thugs leave. He will want feeding again next month.'); else { say(s, 'The constable is their cousin.'); coins(s, -10); hurt(s, 4, 'Beaten by thugs'); } done(s); } },
    { id: 'trick', text: 'Tell them a sect disciple buys salt here', style: 'deceive', run: s => { if (check(s, s.char.learning + stat(s, 'luck') / 2, 55)) { say(s, 'One of them goes pale. They leave. Your father looks at you the way he looks at a good account book.'); remember(s, s.npcs.father, 'clever lie', 12); } else { say(s, '"Which disciple?" They wait. You cannot name one. They break the scales.'); coins(s, -15); } done(s); } },
  ],
});
defineEvent({ id: 'smithMaster', scene: 'ev.smith', pool: 'village', weight: 3, cooldown: 18, cond: s => s.char.background === 'smith' && !!s.npcs.master?.alive });
defineScene({
  id: 'ev.smith',
  enter: s => say(s, 'You crack a blade in the quench. Old Gou picks it up, looks at it, and very slowly takes off his belt.'),
  choices: () => [
    { id: 'take', text: 'Take the beating', run: s => { say(s, 'Twelve strokes. Afterwards he shows you, without a word, how to read the colour of the steel. You will never crack a blade again.'); s.char.martial += 2; bump(s, 'constitution', 1); if (hurt(s, 6, 'Beaten by Old Gou')) return; done(s); } },
    { id: 'run', text: 'Run to your mother', style: 'withdraw', run: s => { say(s, 'Your mother walks you back to the forge herself. She apologises to Old Gou. She does not look at you.'); if (s.npcs.mother) remember(s, s.npcs.mother, 'ran home', -5); done(s); } },
    { id: 'grab', text: 'Catch the belt', style: 'force', run: s => { if (check(s, s.char.martial + stat(s, 'constitution') / 2, 60)) { say(s, 'You catch it. Old Gou stares at you. Then he laughs, for the first time you can remember. "Fine. Then strike properly." He teaches you the second quench.'); s.char.martial += 3; remember(s, s.npcs.master, 'caught my belt', 20); } else { say(s, 'You miss. The second stroke is worse for it.'); if (hurt(s, 10, 'Beaten by Old Gou')) return; } done(s); } },
  ],
});
defineEvent({ id: 'scholarDebt', scene: 'ev.debt', pool: 'village', weight: 3, cooldown: 20, cond: s => s.char.background === 'scholar' && !!s.npcs.father?.alive });
defineScene({
  id: 'ev.debt',
  enter: s => say(s, `The moneylender's men are in the courtyard. Your father ${s.npcs.father.name} owes forty copper and three years of interest. He offers them his books. They do not want books.`),
  choices: () => [
    { id: 'pay', text: 'Pay what you have', style: 'bargain', run: s => { coins(s, -s.char.coins); say(s, 'It is not enough. It is enough for this month.'); remember(s, s.npcs.father, 'paid my debt', 10); done(s); } },
    { id: 'work', text: 'Offer to work off the debt', style: 'mercy', run: s => { say(s, 'Six months carrying rice sacks for the moneylender. You grow strong and silent. Your father cannot look at you.'); pass(s, 6); if (s.dead) return; s.char.martial += 3; bump(s, 'constitution', 2); remember(s, s.npcs.father, 'worked off my debt', 15); done(s); } },
    { id: 'books', text: "Sell your grandfather's exam essays to the county school", style: 'bargain', run: s => { say(s, 'The county school pays well for a passed exam essay. Your father weeps when he finds the box empty. The debt is gone.'); remember(s, s.npcs.father, 'sold grandfather\'s essays', -15); bump(s, 'comprehension', -1); done(s); } },
  ],
});

// ---------- the hills ----------
defineEvent({ id: 'wolf', scene: 'ev.wolf', pool: 'hills', weight: s => ((s.t % 12) >= 10 || (s.t % 12) <= 1 ? 4 : 2), cooldown: 4 });
defineScene({
  id: 'ev.wolf',
  enter: s => say(s, 'A grey wolf steps out onto the path twenty paces ahead and stops. It is thin. Its eyes are very calm.', 'narr', 'wolf'),
  choices: s => [
    { id: 'tree', text: 'Climb the nearest pine', style: 'withdraw', run: s => { if (check(s, stat(s, 'constitution') + 10, 50)) say(s, 'You climb. The wolf circles until dusk, then leaves. You climb down in the dark with numb hands.'); else { say(s, 'The branch breaks.'); if (hurt(s, 14, 'Killed by a wolf in the hills')) return; } done(s); } },
    { id: 'herbs', text: 'Throw down your basket and back away', style: 'withdraw', show: s => s.char.herbs.length > 0, run: s => { s.char.herbs.pop(); say(s, 'The wolf noses the basket. You back away down the path, one step at a time, and do not run until the bend.'); done(s); } },
    { id: 'fight', text: 'Draw your knife', style: 'force', hint: 'Wolves do not come alone.', run: s => {
      if (check(s, s.char.martial + stat(s, 'constitution') / 2, 72)) { say(s, 'It comes at your throat. Your knife goes in under its jaw. You sit next to it for a long time afterwards, shaking.'); coins(s, 8); s.char.martial += 2; chronicle(s, 'Killed a wolf in the hills with a knife.'); }
      else { say(s, 'It is faster than you. Its teeth meet in your arm.'); if (hurt(s, randInt(s, 14, 26), 'Killed by a wolf in the hills')) return; }
      done(s); } },
    { id: 'still', text: 'Stand very still and meet its eyes', style: 'observe', run: s => { if (check(s, stat(s, 'daoHeart'), 55)) say(s, 'You do not move. It does not move. After a long time it turns and walks into the trees, as if you were not worth the trouble.'); else { say(s, 'It decides you are food.'); if (hurt(s, 16, 'Killed by a wolf in the hills')) return; } done(s); } },
  ],
});
defineEvent({ id: 'corpse', scene: 'ev.corpse', pool: 'hills', weight: 1, once: true });
defineScene({
  id: 'ev.corpse',
  enter: s => say(s, 'In a hollow under an overhang, a corpse kneels in the dead leaves. It is dried like old leather. Its robe was fine once. It faces east, toward nothing.', 'narr', 'corpse'),
  choices: () => [
    { id: 'search', text: 'Search the robe', style: 'ruthless', run: s => { s.char.karma += 1; say(s, 'In the sleeve: a pouch of soft grey cloth that is somehow bigger inside than out. It will not open for you. It is very cold.'); s.char.items.push('Grey cloth pouch that will not open'); chronicle(s, 'Took a pouch from a kneeling corpse in the hills.'); s.flags.clueEast = true; done(s); } },
    { id: 'bury', text: 'Bury it', style: 'mercy', run: s => { say(s, 'It takes all afternoon. When you turn it to lay it down, its face is still turned east, as if its neck refused.'); s.flags.clueEast = true; bump(s, 'daoHeart', 1); done(s); } },
    { id: 'leave', text: 'Back away and never come here again', style: 'withdraw', run: s => { say(s, 'You do not come back. You dream about it for a year.'); done(s); } },
  ],
});
defineEvent({ id: 'fox', scene: 'ev.fox', pool: 'hills', weight: s => (s.char.background === 'hunter' ? 2 : 0.6), once: true });
defineScene({
  id: 'ev.fox',
  enter: s => say(s, 'A white fox is caught in an old snare, its left ear burned black at the tip. It does not struggle. It watches you the way a person would.'),
  choices: () => [
    { id: 'free', text: 'Free it', style: 'mercy', run: s => { say(s, 'It limps three steps, looks back at you once, and is gone. For a moment you could swear it nodded.'); s.flags.foxFreed = true; chronicle(s, 'Freed a white fox with a burned ear from a snare.'); done(s); } },
    { id: 'pelt', text: 'Kill it for the pelt', style: 'ruthless', run: s => { s.char.karma += 1; coins(s, 25); say(s, 'A white pelt sells for twenty-five copper in Qingli. The furrier asks where you found it, then pays more than you asked.'); s.flags.foxKilled = true; done(s); } },
    { id: 'leave', text: 'Leave it to the snare', style: 'withdraw', run: s => { say(s, 'When you pass the place a month later, the snare is empty and gnawed through. Nothing else is there.'); done(s); } },
  ],
});

// ---------- night sky (standing action) ----------
defineScene({
  id: 'ev.nightSky',
  enter: s => { say(s, 'You lie on the dike and look up. The stars turn slowly through the night, all of them, except one. Low in the north there is a small, steady star that never moves.', 'narr', 'sky'); },
  choices: () => [
    { id: 'stare', text: 'Keep looking at the star that does not move', style: 'observe', run: s => {
      bump(s, 'sense', 1);
      if (s.flags.clueSky) say(s, 'The sky looks back, the teacher said. You look until your eyes water. Nothing happens. You are almost sure nothing happens.');
      else say(s, 'You look until your eyes water. You feel, for no reason, that you are being weighed.');
      s.flags.staredSpike = (s.flags.staredSpike || 0) + 1;
      done(s); } },
    { id: 'away', text: 'Close your eyes and listen to the frogs', run: s => { say(s, 'The frogs. The reeds. The water. You fall asleep on the dike and wake up wet with dew.'); done(s); } },
  ],
});

// ---------- marriage and children (mortal path) ----------
defineScene({
  id: 'ev.marriage',
  enter: s => { const n = s.npcs.sweetheart; say(s, `You ask ${n.name} on the dike, at dusk, badly. ${he(n)} looks at the water for a long time.`); },
  choices: s => {
    const n = s.npcs.sweetheart;
    return [
      { id: 'wait', text: 'Wait for the answer', style: 'mercy', run: s => {
        say(s, `"Yes," ${he(n).toLowerCase()} says. "But you build the house." You build the house. It leans a little to the east. You are married in the spring, with three tables and a borrowed pig.`, 'warm');
        s.flags.married = true; n.role = 'spouse'; n.family = true; remember(s, n, 'married', 30, 5); chronicle(s, `Married ${n.name}.`); pass(s, 2); done(s); } },
      { id: 'back', text: 'Laugh it off as a joke', style: 'withdraw', run: s => { remember(s, n, 'proposed as a joke', -20); say(s, `${he(n)} laughs too, after a moment. ${he(n)} does not come to the river for a month.`); done(s); } },
    ];
  },
});
defineScene({
  id: 'ev.child',
  enter: s => { const sex = chance(s, 0.5) ? 'male' : 'female'; const kid = addNpc(s, 'child', sex, 0, 'new', true, makeName(s, sex, s.char.name.split(' ')[0]), `child-${s.t}`); kid.opinion = 60; s.scene.data = { id: kid.id }; say(s, `A ${sex === 'male' ? 'son' : 'daughter'} is born in the house that leans east.`, 'warm'); chronicle(s, `A ${sex === 'male' ? 'son' : 'daughter'} was born.`); },
  choices: s => [
    { id: 'name', text: 'Hold the child', style: 'mercy', run: s => { say(s, `You name the child ${s.npcs[s.scene.data!.id].name}. Small hands. Loud. You did not know you could be this afraid.`, 'warm'); bump(s, 'daoHeart', 1); done(s); } },
  ],
});
