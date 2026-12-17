// Home and hill events, written from what the character knows. Knowledge only comes from the choice taken.
import { stonesText } from '../../engine/words';
import { defineScene, check, bump, hurt, coins, living, remember, npcDies, stat, addNpc, meet, goto, nameOf, freshName } from '../../engine/core';
import { say, chronicle, ageYears, npcAge, type GameState, type Npc } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass, pronoun } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { learnHere, disproveHere, knows, knowsTerm, statusOf } from '../../engine/knowledge';
import { turnOf } from '../../engine/turns';
import { after } from './flow';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { layerOf } from '../../engine/cultivation';

const done = (s: GameState) => after(s, undefined, 0);
const parents = (s: GameState) => living(s, n => n.role === 'father' || n.role === 'mother');
const he = (n: Npc) => pronoun(n);
const him = (n: Npc) => (n.sex === 'female' ? 'her' : 'him');
const his = (n: Npc) => (n.sex === 'female' ? 'her' : 'his');
export const flyer = (s: GameState) => (knowsTerm(s, 'cultivator') ? 'a cultivator' : 'one of the people who stand on air');

// ---------- the bullies ----------
defineEvent({ id: 'bullies', scene: 'ev.bullies', pool: 'village', weight: 3, cond: s => !!s.npcs.bully?.alive && ageYears(s) < 18 && s.npcs.bully.place === s.location, cooldown: 14 });
defineScene({
  id: 'ev.bullies',
  enter: s => { const b = meet(s.npcs.bully)!; say(s, `${b.name} and two of his cousins block the dike path. ${b.name} is ${npcAge(s, b)} and already as big as a grown man. He holds out his hand.`); say(s, '"Coins."'); },
  choices: s => [
    { id: 'pay', text: `Give him your coins (${s.char.coins})`, style: 'bargain', run: s => { remember(s, s.npcs.bully, 'paid when told to', 5); say(s, 'He counts them and pats your cheek. "Good dog." The cousins laugh all the way down the dike.'); coins(s, -s.char.coins); bump(s, 'daoHeart', -1); learnHere(s, 'danger.seniors', 'experience'); done(s); } },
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

// ---------- a light crosses the sky ----------
defineEvent({ id: 'overhead', scene: 'ev.overhead', pool: 'village', weight: 2, cooldown: 30 });
defineScene({
  id: 'ev.overhead',
  enter: s => say(s, 'A streak of light crosses the sky from west to east, so fast the sound comes after it. Around you, every grown-up drops to their knees.', 'narr', 'sky'),
  choices: () => [
    { id: 'kneel', text: 'Kneel like the others', run: s => { say(s, 'You press your forehead to the mud until the sound is gone. Nobody gets up for a long time.'); learnHere(s, 'danger.cultivators', 'observation'); done(s); } },
    { id: 'watch', text: 'Stay standing and watch it', style: 'observe', run: s => {
      say(s, 'You watch the light until it is gone. For a moment, just before it vanishes, you feel it look back at you, the way a man glances at an ant he has decided not to step on.');
      bump(s, 'sense', 1); bump(s, 'daoHeart', 1);
      learnHere(s, 'mystery.looked_back', 'experience');
      const fam = living(s, x => x.family && x.place === s.location);
      if (fam.length && chance(s, 0.4)) { const n = pick(s, fam); say(s, `${n.name} drags you down by the collar. "Do you want to die?"`); remember(s, n, 'stared at the light', -2); }
      done(s); } },
    { id: 'follow', text: 'Run toward where it came down', style: 'force', hint: 'It came down in the hills.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'luck'), 60)) {
        say(s, 'You find a burned circle in the grass and a single crane feather, its edge still glowing like a coal. When you touch it, it is cold.');
        s.char.items.push('Ember-edged crane feather'); chronicle(s, 'Found a glowing crane feather where something came down out of the sky.');
        learnHere(s, 'world.immortals', 'observation');
      } else if (check(s, stat(s, 'sense'), 55)) { say(s, 'You find the place. Burned grass. Two sets of footprints that end in the middle of nowhere, as if both walkers stepped up into the air. You leave quickly.'); learnHere(s, 'world.immortals', 'observation'); }
      else { say(s, 'You find the place. A man in grey is sitting there, eating a pear, a hand\'s width above the ground. He looks at you. You forget the walk home. You wake in your own bed with a headache that lasts a month.'); if (hurt(s, 6, 'Something in the hills')) return; bump(s, 'sense', 2); learnHere(s, 'world.immortals', 'observation'); learnHere(s, 'danger.cultivators', 'experience'); }
      done(s); } },
    { id: 'work', text: 'Go back to work', style: 'withdraw', run: s => { say(s, 'What happens in the sky is not your business. That is what everyone says. You say it too.'); done(s); } },
  ],
});

// ---------- something falls out of the sky (the hunter's opening can lead straight here) ----------
defineEvent({ id: 'crash', scene: 'ev.crash', pool: 'hills', weight: 0.7, once: true, cond: s => ageYears(s) >= 13 });
defineScene({
  id: 'ev.crash',
  enter: s => say(s, 'In a ravine of broken pines lies a young man in a torn blue robe, bleeding from the mouth. His left arm is gone at the elbow, the stump black, as if burned. A small pouch hangs at his waist. He sees you and tries to lift his remaining hand, and cannot.', 'narr', 'stranger'),
  choices: () => [
    { id: 'help', text: 'Give him water and bind the stump', style: 'mercy', run: s => {
      say(s, 'He drinks. "Kind," he says, in an accent you have never heard. "Stupid, but kind." He presses something into your hand: a small white stone, warm. "Run," he says. "They are following me." In the morning there are two sets of new footprints at the ravine, and he is gone.');
      s.char.stones += 1; learnHere(s, 'world.immortals', 'observation'); learnHere(s, 'item.white_stone', 'observation');
      chronicle(s, 'Gave water to a wounded stranger who fell out of the sky. He gave a warm white stone.'); bump(s, 'daoHeart', 2); done(s); } },
    { id: 'pouch', text: 'Take the pouch while he can\'t stop you', style: 'ruthless', run: s => {
      s.char.karma += 2;
      say(s, 'He watches you do it. He doesn\'t have the strength to look away. Inside the pouch: three small white stones, warm to the touch, and half of a torn page covered in drawings of a sitting man with arrows pointing into his belly.');
      s.char.stones += 3; s.char.items.push('A torn page'); s.flags.tornPage = true;
      learnHere(s, 'item.white_stone', 'observation');
      chronicle(s, 'Took the pouch of a wounded stranger in the hills and left him there.');
      if (turnOf(s, 'stranger') === 'hunted') { s.flags.hunted = s.t; say(s, 'As you climb out of the ravine you hear voices behind you, very calm, very close. You do not look back.'); }
      else if (statusOf(s, 'secret.stranger_hunted')) { say(s, 'You wait at the lip of the ravine until dark, the way the dream said, for the ones who walk on nothing. Nobody comes. Nobody was ever following him.'); disproveHere(s, 'secret.stranger_hunted', 'observation'); }
      done(s); } },
    // you remember who comes for him (step 2d): hide him, and see if the dream was right
    { id: 'hide', text: 'Drag him under the fallen pines and cover him, before they come', style: 'mercy', hint: 'You dreamed of the ones who follow him. Dreams can be wrong.',
      show: s => ['rumor', 'believed'].includes(statusOf(s, 'secret.stranger_hunted') || ''),
      run: s => {
        if (turnOf(s, 'stranger') === 'hunted') {
          say(s, 'You have him under the dead pines and yourself under him when they come: two men in blue, walking a hand\'s width above the ravine floor, very calm. They look at the blood for a long time. They look at the pines. Then they go on, toward the river. When you dare to breathe again, the young man is looking at you. "How did you know?" he says. You do not have an answer he would believe.', 'warm');
          say(s, 'He is gone in the morning. Where he lay there are five warm white stones in a row, and a pine needle laid across them like a word.', 'warm');
          s.char.stones += 5; s.flags.pineFriend = true; s.char.karma -= 1;
          learnHere(s, 'secret.stranger_hunted', 'observation'); learnHere(s, 'world.immortals', 'observation'); learnHere(s, 'item.white_stone', 'observation');
          chronicle(s, 'Hid a wounded stranger from the men who were hunting him. He left five warm white stones.'); bump(s, 'daoHeart', 3);
        } else {
          say(s, 'You hide him, and wait with him until the stars come out. Nobody comes. Nobody was ever following him. At dawn he can stand. He looks at you oddly, as if you had saved him from something he did not know about. "Kind," he says. "Strange, but kind." He leaves you one warm white stone.');
          s.char.stones += 1; learnHere(s, 'world.immortals', 'observation'); learnHere(s, 'item.white_stone', 'observation');
          disproveHere(s, 'secret.stranger_hunted', 'observation'); bump(s, 'daoHeart', 1);
        }
        done(s);
      } },
    { id: 'finish', text: 'End it, and take everything', style: 'ruthless', hint: 'He can\'t fight. Somebody did this to him.', run: s => {
      s.char.karma += 6;
      say(s, 'It is easier than it should be. Afterwards you sit beside him for a long time. In the pouch: three warm white stones and half of a torn page. His robe has a small pine embroidered at the collar.');
      s.char.stones += 3; s.char.items.push('A torn page'); s.flags.tornPage = true; s.flags.killedDisciple = s.t;
      learnHere(s, 'item.white_stone', 'observation'); learnHere(s, 'world.immortals', 'observation');
      chronicle(s, 'Killed a wounded stranger in a ravine and took his pouch. His collar had a pine on it.');
      if (turnOf(s, 'stranger') === 'hunted') s.flags.hunted = s.t;
      done(s); } },
    { id: 'leave', text: 'Back away before anyone sees you here', style: 'withdraw', run: s => { say(s, 'You climb out of the ravine without a sound. Behind you, very faintly, someone else arrives, walking on nothing.'); learnHere(s, 'danger.cultivators', 'observation'); done(s); } },
  ],
});

// ---------- the ones who were following him (when this life's turn says someone was) ----------
defineEvent({ id: 'hunters', scene: 'ev.hunters', pool: 'village', weight: 8, once: true, cond: s => !!s.flags.hunted && s.t - s.flags.hunted >= 2 });
defineScene({
  id: 'ev.hunters',
  enter: s => {
    say(s, 'Two men in blue robes are standing at the well when you come back, as if they had always been standing there. There is a small pine stitched at each collar. Nobody in the village will look at them. The older one looks at you. "A pouch," he says pleasantly. "Half a page. Some stones. You know the one."', 'narr', 'stranger');
    learnHere(s, 'secret.stranger_hunted', 'observation');
  },
  choices: () => [
    { id: 'give', text: 'Give back the page and the stones', style: 'mercy', run: s => {
      const st = Math.min(3, s.char.stones); s.char.stones -= st; s.char.items = s.char.items.filter(i => i !== 'A torn page'); s.flags.tornPage = false;
      say(s, `You bring them the half page and ${st ? `${st} warm stone${st > 1 ? 's' : ''}` : 'nothing else; the stones are gone'}. The older one takes them without touching your hand. ${s.flags.killedDisciple ? '"And him?" he asks. You say nothing. He looks at you as if memorising your face, and then they are not there.' : '"He lived," he says, as if you had asked. Then they are not there.'}`);
      if (s.flags.killedDisciple) s.char.karma += 1;
      delete s.flags.hunted; done(s); } },
    { id: 'lie', text: 'Say you have never seen any pouch', style: 'deceive', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, s.flags.killedDisciple ? 80 : 60)) { say(s, 'They believe you, or they decide you are not worth the trouble of not believing. Either way, they go.'); }
      else {
        say(s, 'The younger one sighs and puts two fingers on your chest, very gently, and you are on the ground with no air in you. They find the page in under a minute. They take the stones too.', 'death');
        s.char.stones = Math.max(0, s.char.stones - 3); s.char.items = s.char.items.filter(i => i !== 'A torn page'); s.flags.tornPage = false;
        if (hurt(s, s.flags.killedDisciple ? 40 : 18, 'Killed by the men in blue who came for the pouch')) return;
      }
      delete s.flags.hunted; done(s); } },
    { id: 'run', text: 'Run for the marsh', style: 'withdraw', run: s => {
      say(s, 'You run. They do not chase you. They do not need to. When you come back at dark your door is open, the page is gone, and nothing else in the house has been touched, which is worse.');
      s.char.items = s.char.items.filter(i => i !== 'A torn page'); s.flags.tornPage = false; learnHere(s, 'danger.cultivators', 'experience');
      delete s.flags.hunted; done(s); } },
  ],
});

// ---------- illness at home ----------
defineEvent({ id: 'parentIll', scene: 'ev.parentIll', pool: 'village', weight: 2, cond: s => parents(s).some(p => p.place === s.location), cooldown: 36 });
defineScene({
  id: 'ev.parentIll',
  enter: s => {
    // the first time, the black cough takes hold of this life's turn of parent (engine/turns.ts), if they are here
    const here = parents(s).filter(p => p.place === s.location), first = !s.flags.coughSeen;
    const p = (first && here.find(x => x.role === turnOf(s, 'cough'))) || pick(s, here);
    s.flags.coughSeen = true; s.scene.data = { id: p.id, first };
    say(s, `${p.name} coughs blood into a rag and hides the rag. You find it anyway.`, 'narr', 'sickbed');
    if (first && (p.role === 'mother' || p.role === 'father')) {
      learnHere(s, `event.cough_${p.role}`, 'experience');
      const other = p.role === 'mother' ? 'father' : 'mother';
      if (['rumor', 'believed'].includes(statusOf(s, `event.cough_${other}`) || '')) disproveHere(s, `event.cough_${other}`, 'observation');
      if (s.flags.medicineKept) say(s, 'The medicine in red paper is still wrapped, on the shelf above the stove, where you put it the day you bought it for this.', 'sys');
    }
  },
  choices: s => {
    const p = s.npcs[s.scene.data!.id];
    const outcome = (s: GameState, bonus: number) => {
      if (check(s, 40 + bonus, 50)) { say(s, `${p.name} recovers slowly. By the end of the season ${he(p).toLowerCase()} is shouting at the chickens again.`, 'warm'); remember(s, p, 'cared for me when I was ill', 15); }
      else { npcDies(s, p, 'Lung sickness', `${p.name} dies before the month is out. ${he(p)} was ${npcAge(s, p)}.`); say(s, 'The carpenter makes the coffin from your door.'); bump(s, 'daoHeart', 2); }
      pass(s, 1); done(s);
    };
    return [
      // bought before the cough began, because of a dream (step 2d): the first days count most
      { id: 'kept', text: 'Unwrap the medicine you bought before the cough began', style: 'mercy', show: s => !!s.flags.medicineKept, run: s => {
        delete s.flags.medicineKept; say(s, `The first dose goes in on the first night, not after six days on the road. ${p.name} asks how you knew. You say you did not.`); outcome(s, 45); } },
      { id: 'county', text: 'Walk to Qingli for real medicine (20 copper)', style: 'bargain', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null, run: s => { coins(s, -20); say(s, 'Three days there, three back. The pharmacist wraps the medicine in red paper.'); learnHere(s, 'place.qingli', 'observation'); outcome(s, 30); } },
      { id: 'healer', text: 'Call the village healer (5 copper)', req: s => s.char.coins < 5 ? 'Requires: 5 copper' : null, run: s => { coins(s, -5); say(s, 'The healer burns mugwort and shakes his head a great deal.'); outcome(s, 10); } },
      { id: 'herb', text: 'Climb the hills for the herb the healer named', style: 'force', hint: 'It grows on the north slope. So do wolves.', run: s => {
        if (check(s, stat(s, 'sense') + s.char.martial / 2, 60)) { say(s, 'You find it at dusk in a crack of black rock, and run all the way home.'); outcome(s, 25); }
        else { say(s, 'A wolf finds you before you find the herb.'); learnHere(s, 'danger.wolves', 'experience'); if (hurt(s, 14, 'Torn by a wolf on the north slope')) return; outcome(s, 0); } } },
      { id: 'sit', text: `Sit by ${him(p)} and wait`, style: 'mercy', run: s => { say(s, `You sit by ${p.name} every night. ${he(p)} tells you things about ${his(p)} own parents that ${he(p).toLowerCase()} never told anyone.`, 'warm'); remember(s, p, 'sat with me', 20); outcome(s, 0); } },
    ];
  },
});

// ---------- the pedlar's ginseng ----------
/** The first pedlar's root, once you know what it was: something a soul can hold (or a memory proved wrong). */
function pedlarKnown(s: GameState) {
  if (!s.scene.data?.first) return;
  if (s.scene.data.real) learnHere(s, 'secret.pedlar_real', 'observation');
  else if (statusOf(s, 'secret.pedlar_real')) disproveHere(s, 'secret.pedlar_real', 'observation');
}
defineEvent({ id: 'pedlar', scene: 'ev.pedlar', pool: 'village', weight: 2, cooldown: 30 });
defineScene({
  id: 'ev.pedlar',
  enter: s => {
    // the first pedlar of a life carries this life's turn (engine/turns.ts): real in one life in four; later ones, rarely
    const first = !s.flags.pedlarSeen; s.flags.pedlarSeen = true;
    s.scene.data = { real: first ? turnOf(s, 'pedlar') === 'real' : chance(s, 0.08), first };
    say(s, 'A pedlar with a cart of pots spreads a cloth by the well. On the cloth: a gnarled root in a lacquer box. "Thousand-year ginseng. Thirty copper, because I like your face."');
    if (first && ['rumor', 'believed'].includes(statusOf(s, 'secret.pedlar_real') || '')) say(s, 'You know that lacquer box. You have never seen it in your life.', 'sys');
  },
  choices: () => [
    { id: 'buy', text: 'Buy it (30 copper)', style: 'bargain', req: s => s.char.coins < 30 ? 'Requires: 30 copper' : null, run: s => {
      coins(s, -30);
      if (s.scene.data!.real) { s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 }); say(s, 'The pedlar is gone before you unwrap it. The root is warm in your hand. It is not a thousand years old. It is real, and old.'); learnHere(s, 'item.old_herbs', 'observation'); chronicle(s, 'Bought a real old ginseng from a pedlar who did not know what he had.'); }
      else { say(s, 'The pedlar is gone before you unwrap it. It is a carrot root, dyed with tea and carved with a knife.'); disproveHere(s, 'item.thousand_ginseng', 'experience'); learnHere(s, 'danger.pedlars', 'experience'); }
      pedlarKnown(s);
      done(s); } },
    { id: 'look', text: 'Ask to hold it first', style: 'observe', run: s => {
      if (check(s, stat(s, 'sense') + s.char.learning / 3, 55)) {
        say(s, s.scene.data!.real ? 'It is warm, and it is real. The pedlar does not know it. You haggle as if you did not care.' : 'There are knife marks under the dye. You hand it back. The pedlar smiles as if you had passed a test.');
        if (s.scene.data!.real) { if (s.char.coins >= 20) { coins(s, -20); s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 }); } learnHere(s, 'item.old_herbs', 'observation'); }
        else { disproveHere(s, 'item.thousand_ginseng', 'observation'); learnHere(s, 'danger.pedlars', 'observation'); }
        pedlarKnown(s);
      } else say(s, 'It smells of earth and old tea. You cannot tell.');
      done(s); } },
    { id: 'rob', text: 'Wait until dark and take it from his cart', style: 'ruthless', run: s => {
      if (check(s, stat(s, 'luck') + stat(s, 'sense') / 2, 65)) { s.char.karma += 1; say(s, 'He sleeps under the cart. You take the box.'); if (s.scene.data!.real) { s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 }); say(s, 'In the morning you see it is real. You do not sleep the next night either.'); } else { say(s, 'In the morning you see the knife marks. You stole a carrot.'); disproveHere(s, 'item.thousand_ginseng', 'observation'); } pedlarKnown(s); }
      else { say(s, 'He was not asleep. The pot he breaks over your head is the only thing he sells that night.'); if (hurt(s, 12, 'Caught robbing a pedlar')) return; }
      done(s); } },
    { id: 'ignore', text: 'Walk on', style: 'withdraw', run: s => { say(s, 'Lame Bo buys it. He boils it for his wife. Her teeth turn orange.'); done(s); } },
  ],
});

// ---------- flood ----------
defineEvent({ id: 'flood', scene: 'ev.flood', pool: 'village', weight: s => ((s.t % 12) >= 5 && (s.t % 12) <= 7 && s.location === 'village' ? 3 : 0), cooldown: 48 });
defineScene({
  id: 'ev.flood',
  enter: s => say(s, 'The rain does not stop for nine days. On the tenth night the dike breaks with a sound like a door the size of the sky. Water comes through the village in the dark.', 'narr', 'flood'),
  choices: () => [
    { id: 'neighbors', text: 'Pull the neighbours out of the low houses', style: 'mercy', hint: 'The current is strong.', run: s => {
      if (check(s, stat(s, 'constitution') + s.char.martial / 2, 60)) { say(s, 'You drag out the widow Rong and her grandson. The grandson bites you. You do not let go.'); s.flags.floodHero = true; chronicle(s, 'Saved the widow Rong and her grandson from the flood.'); bump(s, 'daoHeart', 2); }
      else { say(s, 'The water takes your legs out from under you. You hit something hard.'); if (hurt(s, 18, 'Drowned in the dike flood')) return; }
      done(s); } },
    { id: 'grain', text: 'Save the family grain', run: s => { say(s, 'You carry the grain jars up to the loft one by one. The house fills to the window. The grain is dry. You are not.'); coins(s, 10); done(s); } },
    { id: 'shrine', text: 'Climb to the hill shrine and wait it out', style: 'withdraw', run: s => {
      say(s, 'You spend the night with forty others on the shrine steps, listening to the water take things in the dark.');
      const lost = living(s, n => n.family && npcAge(s, n) > 55 && n.place === s.location);
      if (lost.length && chance(s, 0.4)) { const n = pick(s, lost); npcDies(s, n, 'Drowned in the flood', `In the morning, ${n.name} is not on the steps.`); }
      done(s); } },
  ],
});

// ---------- tax collectors ----------
defineEvent({ id: 'tax', scene: 'ev.tax', pool: 'village', weight: 2, cooldown: 24, cond: s => s.char.background !== 'orphan' && !s.flags.familyGone });
defineScene({
  id: 'ev.tax',
  enter: s => say(s, 'Tax men from the county ride in, and behind them a bored youth of eighteen in a pale blue robe whose horse has no reins. This year the tax is double. "For the mountain," says the clerk. The youth yawns.'),
  choices: () => [
    { id: 'pay', text: 'Pay it (half your coins)', run: s => { coins(s, -Math.ceil(s.char.coins / 2)); say(s, 'You pay. The youth does not look at you. You are not worth looking at.'); done(s); } },
    { id: 'hide', text: 'Hide the coin jar in the reeds and claim poverty', style: 'deceive', run: s => {
      if (check(s, stat(s, 'luck') + 10, 55)) say(s, 'The clerk believes your empty house. He beats your neighbour instead.');
      else { say(s, 'The youth flicks a finger. The coin jar floats out of the reeds and lands at the clerk\'s feet. Nobody speaks. The clerk takes all of it.'); coins(s, -s.char.coins); learnHere(s, 'world.immortals', 'observation'); }
      done(s); } },
    { id: 'plead', text: 'Kneel and beg the youth in blue to lower it', style: 'mercy', run: s => { say(s, 'The youth looks at you for the first time. "Do you know how many villages there are?" He rides on. The tax stays double.'); coins(s, -Math.ceil(s.char.coins / 2)); bump(s, 'daoHeart', -1); done(s); } },
    { id: 'watch', text: 'Watch the youth in blue closely', style: 'observe', run: s => {
      say(s, 'His hands never touch the reins. The horse goes where he wants anyway. When the clerk is not looking, he takes a small white stone out of his sleeve and holds it, eyes closed, as if it were warm.');
      learnHere(s, 'item.white_stone', 'observation'); learnHere(s, 'world.immortals', 'observation');
      coins(s, -Math.ceil(s.char.coins / 2)); done(s); } },
  ],
});

// ---------- the sweetheart ----------
defineEvent({ id: 'sweetMeet', scene: 'ev.sweetMeet', pool: 'village', weight: 6, once: true, cond: s => !!s.npcs.sweetheart?.alive && !s.npcs.sweetheart.met && s.npcs.sweetheart.place === s.location });
defineScene({
  id: 'ev.sweetMeet',
  enter: s => { const n = meet(s.npcs.sweetheart)!; say(s, `${n.name} from the potter's house is sitting on the dike with a burned sweet potato, trying to break it in half with ${his(n)} hands. ${he(n)} sees you looking.`, 'narr', 'sweetmeet'); },
  choices: s => {
    const n = s.npcs.sweetheart;
    return [
      { id: 'help', text: `Break it for ${him(n)}`, style: 'mercy', run: s => { remember(s, n, 'broke the sweet potato for me', 15); say(s, `You break it. You give ${him(n)} the bigger half without thinking. ${he(n)} notices. ${he(n)} does not say anything, but ${he(n).toLowerCase()} is there the next day too.`, 'warm'); done(s); } },
      { id: 'take', text: 'Ask for half', style: 'bargain', run: s => { remember(s, n, 'asked for half', 5); say(s, `${he(n)} thinks about it, then hands you the smaller half. Fair.`); done(s); } },
      { id: 'tease', text: `Laugh at ${him(n)}`, style: 'force', run: s => { remember(s, n, 'laughed at me', -10); say(s, `${he(n)} throws the potato at your head. It is still hot.`); done(s); } },
      { id: 'pass', text: 'Walk past', style: 'withdraw', run: s => { say(s, 'You walk past. Behind you, the potato breaks with a soft sound.'); done(s); } },
    ];
  },
});

// ---------- Teacher Cen and the star ----------
defineEvent({ id: 'teacher', scene: 'ev.teacher', pool: 'village', weight: 2, once: true, cond: s => !!s.npcs.teacher?.alive && s.npcs.teacher.place === s.location });
defineScene({
  id: 'ev.teacher',
  enter: s => { meet(s.npcs.teacher); say(s, `${nameOf(s, 'teacher', 'Teacher Cen')} catches you staring at the stars from the schoolhouse steps. He is drunk, which is rare. "Don\'t look up too long," he says. "The sky looks back. My grandfather said that. His grandfather said it."`); },
  choices: () => [
    { id: 'ask', text: 'Ask what it means', style: 'observe', run: s => {
      say(s, '"Means?" He laughs. "It means old men were afraid of something. Look at the star that never moves. Everything else turns around it. Why does a star not move?" He falls asleep on the steps before you can answer.');
      learnHere(s, 'mystery.sky_saying', 'conversation', { npcId: 'teacher' }); learnHere(s, 'mystery.still_star', 'conversation', { npcId: 'teacher' });
      bump(s, 'comprehension', 1); remember(s, s.npcs.teacher, 'listened', 5); done(s); } },
    { id: 'write', text: 'Write the words down', style: 'special', req: s => s.char.learning < 15 ? 'Requires: knowing more characters' : null, run: s => { s.char.items.push('Scrap of paper: "The sky looks back."'); learnHere(s, 'mystery.sky_saying', 'conversation', { npcId: 'teacher' }); say(s, 'You write it on a scrap of paper and keep it. You do not know why.'); done(s); } },
    { id: 'laugh', text: 'Laugh and go home', style: 'withdraw', run: s => { say(s, 'He watches you go. "Laugh," he says to nobody. "Everyone laughs."'); done(s); } },
  ],
});

// ---------- a dying beggar ----------
defineEvent({ id: 'beggar', scene: 'ev.beggar', pool: 'village', weight: 1.5, once: true });
defineScene({
  id: 'ev.beggar',
  enter: s => say(s, 'An old beggar lies against the shrine wall, breathing badly. His hands are clamped around something wrapped in rags. His eyes are milky, but they follow you.', 'narr', 'beggar'),
  choices: () => [
    { id: 'water', text: 'Give him water', style: 'mercy', run: s => { say(s, 'He drinks. "Kind," he says. "Kind is expensive. Remember that." He dies in the night. In his hands: a flat grey stone carved with half a character you cannot read.'); s.char.items.push('Grey stone with half a character'); learnHere(s, 'mystery.grey_stone', 'observation'); chronicle(s, 'Gave water to a dying beggar. He left a carved grey stone.'); done(s); } },
    { id: 'take', text: 'Take what he is holding', style: 'ruthless', run: s => { s.char.karma += 2; say(s, 'His grip is iron, then nothing. In the rags: a flat grey stone carved with half a character. His eyes stay open, on you.'); s.char.items.push('Grey stone with half a character'); learnHere(s, 'mystery.grey_stone', 'observation'); chronicle(s, 'Took a carved stone from a dying beggar\'s hands.'); done(s); } },
    { id: 'ask', text: 'Ask him who he is', style: 'observe', run: s => { say(s, '"I was," he says, and that is all. He dies with his hands closed. They bury him with whatever he held.'); done(s); } },
    { id: 'leave', text: 'Leave him', style: 'withdraw', run: s => { say(s, 'In the morning he is gone. Nobody knows where. There is a dry patch on the wet stones where he lay, the shape of a kneeling man facing east.'); learnHere(s, 'mystery.kneeling_dead', 'observation'); done(s); } },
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
    { id: 'watch', text: 'Stand back and watch', style: 'withdraw', run: s => { say(s, 'You watch with everyone else. You learn the sound a roof makes before it falls.'); done(s); } },
  ],
});

// ---------- background troubles ----------
defineEvent({ id: 'merchantThugs', scene: 'ev.merchantThugs', pool: 'village', weight: 3, cooldown: 20, cond: s => s.char.background === 'merchant' && !!s.npcs.father?.alive && s.npcs.father.place === s.location });
defineScene({
  id: 'ev.merchantThugs',
  enter: s => say(s, `Three men from Riverfork come to the stall. They want a "protection fee". Your father ${s.npcs.father.name} smiles and smiles and sweats through his shirt.`),
  choices: () => [
    { id: 'pay', text: 'Pay them from your own savings (20 copper)', style: 'bargain', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null, run: s => { coins(s, -20); remember(s, s.npcs.father, 'paid the thugs for me', 10); say(s, 'They leave. Your father does not thank you. That night he puts an extra piece of pork in your bowl.', 'warm'); done(s); } },
    { id: 'county', text: 'Run to the county constable', run: s => { if (check(s, stat(s, 'luck'), 50)) say(s, 'The constable comes, eats for free, and the men leave. He will want feeding again next month.'); else { say(s, 'The constable is their cousin.'); coins(s, -10); if (hurt(s, 4, 'Beaten by thugs')) return; } done(s); } },
    { id: 'trick', text: 'Tell them an immortal from the mountain buys salt here', style: 'deceive', run: s => { if (check(s, s.char.learning + stat(s, 'luck') / 2, 55)) { say(s, 'One of them goes pale. They leave. Your father looks at you the way he looks at a good account book.'); remember(s, s.npcs.father, 'clever lie', 12); } else { say(s, '"Which one?" They wait. You cannot name one. They break the scales.'); coins(s, -15); } done(s); } },
  ],
});
defineEvent({ id: 'smithMaster', scene: 'ev.smith', pool: 'village', weight: 3, cooldown: 18, cond: s => s.char.background === 'smith' && !!s.npcs.master?.alive && s.npcs.master.place === s.location });
defineScene({
  id: 'ev.smith',
  enter: s => { meet(s.npcs.master); say(s, 'You crack a blade in the quench. Old Gou picks it up, looks at it, and very slowly takes off his belt.'); },
  choices: () => [
    { id: 'take', text: 'Take the beating', run: s => { say(s, 'Twelve strokes. Afterwards he shows you, without a word, how to read the colour of the steel. You will never crack a blade again.'); s.char.martial += 2; bump(s, 'constitution', 1); if (hurt(s, 6, 'Beaten by Old Gou')) return; done(s); } },
    { id: 'run', text: 'Run to your mother', style: 'withdraw', run: s => { say(s, 'Your mother walks you back to the forge herself. She apologises to Old Gou. She does not look at you.'); if (s.npcs.mother) remember(s, s.npcs.mother, 'ran home', -5); done(s); } },
    { id: 'grab', text: 'Catch the belt', style: 'force', run: s => { if (check(s, s.char.martial + stat(s, 'constitution') / 2, 60)) { say(s, 'You catch it. Old Gou stares at you. Then he laughs, for the first time you can remember. "Fine. Then strike properly." He teaches you the second quench.'); s.char.martial += 3; remember(s, s.npcs.master, 'caught my belt', 20); } else { say(s, 'You miss. The second stroke is worse for it.'); if (hurt(s, 10, 'Beaten by Old Gou')) return; } done(s); } },
  ],
});
defineEvent({ id: 'scholarDebt', scene: 'ev.debt', pool: 'village', weight: 3, cooldown: 20, cond: s => s.char.background === 'scholar' && !!s.npcs.father?.alive && s.npcs.father.place === s.location });
defineScene({
  id: 'ev.debt',
  enter: s => say(s, `The moneylender's men are in the courtyard. Your father ${s.npcs.father.name} owes forty copper and three years of interest. He offers them his books. They do not want books.`),
  choices: () => [
    { id: 'pay', text: 'Pay what you have', style: 'bargain', run: s => { coins(s, -s.char.coins); say(s, 'It is not enough. It is enough for this month.'); remember(s, s.npcs.father, 'paid my debt', 10); done(s); } },
    { id: 'work', text: 'Offer to work off the debt', style: 'mercy', run: s => { say(s, 'Six months carrying rice sacks for the moneylender. You grow strong and silent. Your father cannot look at you.'); pass(s, 6); if (s.dead) return; s.char.martial += 3; bump(s, 'constitution', 2); remember(s, s.npcs.father, 'worked off my debt', 15); done(s); } },
    { id: 'books', text: "Sell your grandfather's exam essays", style: 'bargain', run: s => { say(s, 'The county school pays well for a passed exam essay. Your father weeps when he finds the box empty. The debt is gone.'); remember(s, s.npcs.father, 'sold grandfather\'s essays', -15); done(s); } },
  ],
});

// ---------- the hills ----------
defineEvent({ id: 'wolf', scene: 'ev.wolf', pool: 'hills', weight: s => ((s.t % 12) >= 10 || (s.t % 12) <= 1 ? 4 : 2), cooldown: 4 });
defineScene({
  id: 'ev.wolf',
  enter: s => say(s, 'A grey wolf steps out onto the path twenty paces ahead and stops. It is thin. Its eyes are very calm.', 'narr', 'wolf'),
  choices: () => [
    { id: 'tree', text: 'Climb the nearest pine', style: 'withdraw', run: s => { if (check(s, stat(s, 'constitution') + 10, 50)) say(s, 'You climb. The wolf circles until dusk, then leaves. You climb down in the dark with numb hands.'); else { say(s, 'The branch breaks.'); if (hurt(s, 14, 'Killed by a wolf in the hills')) return; } learnHere(s, 'danger.wolves', 'experience'); done(s); } },
    { id: 'herbs', text: 'Throw down your basket and back away', style: 'withdraw', show: s => s.char.herbs.length > 0, run: s => { s.char.herbs.pop(); say(s, 'The wolf noses the basket. You back away down the path, one step at a time, and do not run until the bend.'); learnHere(s, 'danger.wolves', 'experience'); done(s); } },
    { id: 'fight', text: 'Draw your knife', style: 'force', hint: 'Wolves do not come alone.', run: s => startFight(s, 'wolf') },
    { id: 'still', text: 'Stand very still and meet its eyes', style: 'observe', run: s => { if (check(s, stat(s, 'daoHeart'), 55)) say(s, 'You do not move. It does not move. After a long time it turns and walks into the trees, as if you were not worth the trouble.'); else { say(s, 'It decides you are food.'); if (hurt(s, 16, 'Killed by a wolf in the hills')) return; } learnHere(s, 'danger.wolves', 'experience'); done(s); } },
  ],
});
defineEvent({ id: 'corpse', scene: 'ev.corpse', pool: 'hills', weight: 1, once: true });
defineScene({
  id: 'ev.corpse',
  enter: s => say(s, 'In a hollow under an overhang, a corpse kneels in the dead leaves. It is dried like old leather. Its robe was fine once. It faces east, toward nothing.', 'narr', 'corpse'),
  choices: () => [
    { id: 'search', text: 'Search the robe', style: 'ruthless', run: s => { s.char.karma += 1; say(s, 'In the sleeve: a pouch of soft grey cloth that is somehow bigger inside than out. It will not open for you. It is very cold.'); s.char.items.push('Grey cloth pouch that will not open'); chronicle(s, 'Took a pouch from a kneeling corpse in the hills.'); learnHere(s, 'mystery.kneeling_dead', 'observation'); done(s); } },
    { id: 'bury', text: 'Bury it', style: 'mercy', run: s => { say(s, 'It takes all afternoon. When you turn it to lay it down, its face is still turned east, as if its neck refused.'); learnHere(s, 'mystery.kneeling_dead', 'observation'); bump(s, 'daoHeart', 1); done(s); } },
    { id: 'leave', text: 'Back away and never come here again', style: 'withdraw', run: s => { say(s, 'You do not come back. You dream about it for a year.'); done(s); } },
  ],
});
defineEvent({ id: 'fox', scene: 'ev.fox', pool: 'hills', weight: s => (s.char.background === 'hunter' ? 2 : 0.6), once: true });
defineScene({
  id: 'ev.fox',
  enter: s => say(s, 'A white fox is caught in an old snare, its left ear burned black at the tip. It does not struggle. It watches you the way a person would.', 'narr', 'fox'),
  choices: () => [
    { id: 'free', text: 'Free it', style: 'mercy', run: s => { say(s, 'It limps three steps, looks back at you once, and is gone. For a moment you could swear it nodded.'); s.flags.foxFreed = true; chronicle(s, 'Freed a white fox with a burned ear from a snare.'); done(s); } },
    { id: 'pelt', text: 'Kill it for the pelt', style: 'ruthless', run: s => { s.char.karma += 1; coins(s, 25); say(s, 'A white pelt sells for twenty-five copper in Qingli. The furrier asks where you found it, then pays more than you asked.'); s.flags.foxKilled = true; done(s); } },
    { id: 'leave', text: 'Leave it to the snare', style: 'withdraw', run: s => { say(s, 'When you pass the place a month later, the snare is empty and gnawed through. Nothing else is there.'); done(s); } },
  ],
});

// ---------- night sky (standing action) ----------
defineScene({
  id: 'ev.nightSky',
  enter: s => say(s, 'You lie on your back and look up. The stars turn slowly through the night, all of them, except one. Low in the north there is a small, steady star that never moves.', 'narr', 'sky'),
  choices: () => [
    { id: 'stare', text: 'Keep looking at the star that does not move', style: 'observe', run: s => {
      bump(s, 'sense', 1);
      say(s, knows(s, 'mystery.sky_saying') ? 'The sky looks back, the old people say. You look until your eyes water. Nothing happens. You are almost sure nothing happens.' : 'You look until your eyes water. You feel, for no reason, that you are being weighed.');
      learnHere(s, 'mystery.still_star', 'observation');
      done(s); } },
    { id: 'away', text: 'Close your eyes and listen to the frogs', run: s => { say(s, 'The frogs. The reeds. The water. You fall asleep outside and wake up wet with dew.'); done(s); } },
  ],
});

// ---------- marriage and children ----------
defineScene({
  id: 'ev.marriage',
  enter: s => { const n = s.npcs.sweetheart; say(s, `You ask ${n.name} on the dike, at dusk, badly. ${he(n)} looks at the water for a long time.`, 'narr', 'marriage'); },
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
  enter: s => { const sex = chance(s, 0.5) ? 'male' : 'female'; const kid = addNpc(s, 'child', sex, 0, 'new', true, freshName(s, sex, s.char.name.split(' ')[0]), `child-${s.t}`); kid.opinion = 60; s.scene.data = { id: kid.id }; say(s, `A ${sex === 'male' ? 'son' : 'daughter'} is born in the house that leans east.`, 'warm', 'birth'); chronicle(s, `A ${sex === 'male' ? 'son' : 'daughter'} was born.`); },
  choices: () => [
    { id: 'name', text: 'Hold the child', style: 'mercy', run: s => { say(s, `You name the child ${s.npcs[s.scene.data!.id].name}. Small hands. Loud. You did not know you could be this afraid.`, 'warm'); bump(s, 'daoHeart', 1); done(s); } },
    { id: 'away', text: 'Go back out to work', style: 'withdraw', run: s => { say(s, 'There is another mouth now. You go back out before the sun is up.'); coins(s, 3); done(s); } },
    { id: 'name2', text: 'Ask the old women for a name that will keep the child safe', run: s => { say(s, 'They give you an ugly name, so the sky will not want the child. You use the real name only at night.'); learnHere(s, 'mystery.sky_saying', 'conversation', { npcId: 'old-women' }); done(s); } },
  ],
});

// ---------- the world arrives: the village burns ----------
defineScene({
  id: 'ev.raid',
  enter: s => {
    if (s.flags.raidWarned?.how === 'watch' && s.flags.raidAge === s.flags.raidWarned.age) {
      s.flags.raidWatched = true;
      say(s, 'The watchfire on the dike goes up an hour before midnight, the way you begged them to set it. By the time the riders come down out of the dark, the lanes are full of men with hoes and fish spears, and the children are already in the reeds.', 'narr', 'raid');
    } else say(s, 'You wake to screaming and the smell of burning thatch. Riders in the lanes, faces wrapped in cloth, torches. Somebody is breaking down doors one by one.', 'narr', 'raid');
  },
  choices: () => [
    { id: 'family', text: 'Get your family out through the reeds', style: 'mercy', run: s => raidOutcome(s, 'family') },
    { id: 'fight', text: 'Pick up a hoe and fight', style: 'force', run: s => raidOutcome(s, 'fight') },
    { id: 'hide', text: 'Hide in the marsh until it is over', style: 'withdraw', run: s => raidOutcome(s, 'hide') },
    { id: 'loot', text: 'Use the chaos: take the landlord\'s strongbox', style: 'ruthless', run: s => raidOutcome(s, 'loot') },
  ],
});
function raidOutcome(s: GameState, how: string) {
  const fam = living(s, n => n.family && n.place === s.location);
  const watched = !!s.flags.raidWatched;   // the village was ready (you warned them): far fewer die
  let saved = 0;
  for (const n of fam) {
    const p = (how === 'family' ? 0.35 : how === 'fight' ? 0.55 : 0.6) * (watched ? 0.3 : 1);
    if (chance(s, p)) npcDies(s, n, 'Killed when the village burned', `${n.name} does not come out of the smoke.`); else saved++;
  }
  if (how === 'fight') { if (check(s, s.char.martial + stat(s, 'constitution') / 2, 70)) { say(s, 'You break a rider\'s arm with the hoe and drag him off his horse. The others ride on to easier doors.'); s.char.martial += 4; chronicle(s, 'Fought the raiders when the village burned.'); } else if (hurt(s, 22, 'Cut down when the village burned')) return; }
  if (how === 'loot') { s.char.karma += 2; coins(s, randInt(s, 40, 90)); say(s, 'The landlord\'s strongbox is heavier than it looks. Nobody sees you. Nobody is looking at anything.'); }
  if (how === 'hide') say(s, 'You lie in black water up to your nose and listen to it all.');
  say(s, `By morning it is ash. ${saved ? `${saved} of your family came out alive.` : 'None of your family came out.'}`);
  s.flags.familyGone = !saved; s.world.villageBurned = true;
  chronicle(s, watched ? 'The village was burned, but it was ready.' : 'The village was burned.');
  for (const n of living(s, x => !x.family && x.place === s.location)) if (chance(s, watched ? 0.12 : 0.4)) npcDies(s, n, 'Killed when the village burned');
  raidLearned(s, 'experience');
  goto(s, 'ev.afterRaid');
}
/** The riders of this life's turn (engine/turns.ts): living through it (or coming home to it) is what a soul can hold. */
function raidLearned(s: GameState, how: 'experience' | 'observation') {
  const a = s.flags.raidAge as number | undefined;
  if (a && (a === 15 || a === 18)) learnHere(s, `event.raid_${a}`, how);
  delete s.flags.raidWarned; delete s.flags.raidWatched; delete s.flags.raidAway;
}
// you took your family to Qingli for the year, because of a dream (step 2d), and the dream was right
defineScene({
  id: 'ev.raidSpared',
  enter: s => {
    say(s, 'Word comes up the county road at a run: riders out of the Gourd Hills burned the reed village two nights ago. Nobody knows how many are dead.', 'death', 'ashes');
    const home = living(s, x => !x.family && x.place === 'village');
    for (const n of home) if (chance(s, 0.4)) npcDies(s, n, 'Killed when the village burned');
    const fam = ((s.flags.raidAway || []) as string[]).map(id => s.npcs[id]).filter(n => n?.alive);
    say(s, fam.length ? `${fam.map(n => n.name).join(' and ')} ${fam.length === 1 ? 'is' : 'are'} here, in a rented room in Qingli that smells of other people's cooking, alive. Nobody says anything about the rent. Nobody says anything about your dreams, either. They look at you differently now.` : 'You are alone in a rented room in Qingli. You got out. That is something.', 'warm');
    for (const n of fam) remember(s, n, 'got us out before the village burned', 25, 4);
    chronicle(s, 'The reed village burned. I had taken my family to Qingli the season before, because of a dream.');
    s.flags.familyGone = !fam.length;
    raidLearned(s, 'observation');
  },
  choices: () => [
    { id: 'stay', text: 'Stay in Qingli with them', style: 'mercy', run: s => { s.location = 'county'; say(s, 'There is nothing to go back to. You find work. They find work. Qingli is loud and expensive, and everyone you love is in it.'); pass(s, 1); if (s.dead) return; goto(s, 'village'); } },
    { id: 'look', text: 'Walk back to the reeds and see it', style: 'observe', run: s => { say(s, 'Black stumps and the smell. Under the shrine roof, the only roof left, they have laid out the ones who did not have dreams. You know most of the faces.'); bump(s, 'daoHeart', 2); s.location = 'county'; pass(s, 1); if (s.dead) return; goto(s, 'village'); } },
  ],
});
defineScene({
  id: 'ev.ashes',
  enter: s => {
    say(s, 'The road home ends in black stumps. It burned while you were gone. Somebody has stacked the bodies under the shrine roof, the only roof left.', 'death', 'ashes');
    for (const n of living(s, x => (x.family || x.met) && x.place === s.location)) if (chance(s, 0.5)) npcDies(s, n, 'Killed when the village burned');
    const left = living(s, x => x.family && x.place === s.location);
    say(s, left.length ? `Of your family, ${left.map(n => n.name).join(' and ')} survived.` : 'Of your family, nobody is left to find you.');
    s.flags.familyGone = !left.length;
    chronicle(s, 'Came home to find it burned.');
    raidLearned(s, 'observation');
  },
  choices: () => [
    { id: 'stay', text: 'Stay and help rebuild', style: 'mercy', run: s => { say(s, 'You cut reeds and pack mud for a year. Something smaller grows on the ash.'); pass(s, 12); if (s.dead) return; goto(s, 'village'); } },
    { id: 'river', text: 'Go down the river to Riverfork', style: 'withdraw', run: s => { s.location = 'riverfork'; learnHere(s, 'place.riverfork', 'observation'); pass(s, 1); if (s.dead) return; goto(s, 'riverfork'); } },
    { id: 'bodies', text: 'Look at the bodies, all of them', style: 'observe', run: s => { say(s, 'Most are cut. Some are not cut at all, only dried out, faces grey, as if something drank them. You will remember those faces.'); learnHere(s, 'danger.cultivators', 'observation'); bump(s, 'daoHeart', 2); goto(s, 'village'); } },
  ],
});
defineScene({
  id: 'ev.afterRaid',
  choices: () => [
    { id: 'stay', text: 'Stay and rebuild with whoever is left', style: 'mercy', run: s => { say(s, 'You cut reeds and pack mud. Something smaller grows on the ash.'); pass(s, 6); if (s.dead) return; goto(s, 'village'); } },
    { id: 'river', text: 'Go down the river to Riverfork', style: 'withdraw', run: s => { s.location = 'riverfork'; learnHere(s, 'place.riverfork', 'observation'); for (const n of living(s, x => x.family)) n.place = 'riverfork'; pass(s, 1); if (s.dead) return; goto(s, 'riverfork'); } },
    { id: 'county', text: 'Walk to Qingli and beg', style: 'withdraw', show: s => s.location === 'village', run: s => { s.location = 'county'; learnHere(s, 'place.qingli', 'observation'); for (const n of living(s, x => x.family)) n.place = 'county'; pass(s, 1); if (s.dead) return; goto(s, 'village'); } },
  ],
});

// ---------- fights on the road ----------
defineFoe({
  id: 'wolf', img: 'fight-wolf', name: 'the grey wolf', kind: 'beast', power: 30, hp: 30, speed: 45, lethal: true, human: false, fleesAt: 0.3,
  trick: 'Throw your basket in its face', deathCause: 'Killed by a wolf in the hills',
  hits: ['Its teeth meet in your arm.', 'It hits you in the chest and you go down with it on top of you.', 'It tears your calf open and backs away to watch you bleed.'],
  misses: ['It snaps at the air beside your throat.', 'You get the knife between you and it backs off.'],
  end: (s, how) => {
    learnHere(s, 'danger.wolves', 'experience');
    if (how === 'won') { say(s, 'It goes still at last. You sit next to it for a long time afterwards, shaking. The pelt sells in Qingli for eight copper.'); coins(s, 8); s.char.martial = Math.min(100, s.char.martial + 2); chronicle(s, 'Killed a wolf in the hills with a knife.'); }
    else if (how === 'foeFled') say(s, 'It limps off into the trees. You go home the long way, holding your knife until your fingers cramp.');
    else say(s, 'You run downhill through the bracken and do not stop until you see roofs.');
    done(s);
  },
});

defineScene({
  id: 'ev.robbers',
  enter: s => say(s, `Two men from the herb shop follow you out of town. On the empty stretch of road past the ferry, they stop following and start walking faster. One of them has a hatchet. "The money," the other says, quite politely. "And then you can keep walking."`),
  choices: () => [
    { id: 'pay', style: 'bargain', text: 'Give them the money', run: s => { coins(s, -Math.floor((s.scene.data?.got || 0) * 0.8)); say(s, 'They count it in front of you, take most of it, and give you back a few coins "for the road". You walk on. Your legs shake for a mile.'); learnHere(s, 'danger.greed', 'experience'); done(s); } },
    { id: 'fight', style: 'force', text: 'Fight', hint: 'Two of them. One has a hatchet.', run: s => startFight(s, 'robbers', { data: { got: s.scene.data?.got || 0 } }) },
    { id: 'run', style: 'withdraw', text: 'Run for the ferry', run: s => {
      if (check(s, s.char.martial / 2 + stat(s, 'sense') + layerOf(s) * 10, 55)) { say(s, 'You are faster than men who sit in a shop all day. The ferryman pushes off with you on board and does not ask why.'); }
      else { say(s, 'The hatchet catches you across the back as you run. When you wake up in the ditch, the money is gone.'); coins(s, -Math.floor((s.scene.data?.got || 0) * 0.8)); if (hurt(s, 10, 'Robbed on the county road')) return; }
      learnHere(s, 'danger.greed', 'experience'); done(s);
    } },
  ],
});
defineFoe({
  id: 'robbers', name: 'the two men from the shop', kind: 'mortal', power: 26, hp: 45, speed: 30, lethal: false, human: true, talk: 'bribe', bribe: 20, fleesAt: 0.25,
  trick: 'Throw a handful of road dust in their eyes', deathCause: 'Robbed and killed on the county road',
  hits: ['The hatchet handle cracks against your skull.', 'One holds you while the other hits you.', 'A boot in the ribs. Another.'],
  misses: ['The hatchet bites the road where your foot was.', 'You duck the wild swing.'],
  end: (s, how) => {
    learnHere(s, 'danger.greed', 'experience');
    if (how === 'lost') { coins(s, -s.char.coins); say(s, 'They take everything, including your sandals. You walk home barefoot with your head ringing.'); }
    else if (how === 'killed') { say(s, 'The road is empty. The ditch is deep. You walk home with your money and the hatchet, and you throw the hatchet in the river.'); }
    else if (how === 'robbed') { coins(s, 12); say(s, 'Their purses have more in them than yours did. You leave them in the ditch and walk on.'); }
    else if (how === 'fled') { coins(s, -Math.floor(s.char.coins * 0.5)); say(s, 'You run. You drop half the money doing it.'); }
    else if (how === 'talked') say(s, 'They take the coins and let you go. Robbery is cheaper than murder, for everyone.');
    else say(s, 'They pick each other up and go back the way they came. One of them looks back at you twice.');
    done(s);
  },
});

// A lone cultivator on the road. Every death needs a warning (CLAUDE.md §13): he looks at you too long.
defineEvent({ id: 'rogue', scene: 'ev.rogue', pool: 'village', weight: 1.2, cooldown: 30, cond: s => layerOf(s) >= 1 && !s.sect });
defineEvent({ id: 'rogueHills', scene: 'ev.rogue', pool: 'hills', weight: 1.5, cooldown: 30, cond: s => layerOf(s) >= 1 });
defineEvent({ id: 'rogueCity', scene: 'ev.rogue', pool: 'riverfork', weight: 1.2, cooldown: 30, cond: s => layerOf(s) >= 1 && !s.sect });
defineScene({
  id: 'ev.rogue',
  enter: s => {
    const layer = Math.max(1, layerOf(s) + randInt(s, -2, 3));
    s.scene.data = { layer };
    say(s, `A man in a patched grey robe is sitting on a milestone by the road, eating a pear. He has no sword and no bundle. As you pass, he stops chewing. His eyes go to your belly, below the navel, and stay there a moment too long. Then he smiles at you with the pear in his mouth.`, 'narr', 'rogue');
  },
  choices: () => [
    { id: 'walk', style: 'plain', text: 'Keep walking, eyes down', hint: 'Maybe he was only looking.', run: s => {
      if (check(s, stat(s, 'luck') + (s.char.stones || 0) * -5 + 10, 55)) { say(s, 'You feel him watching you all the way to the bend in the road. At the bend you look back. The milestone is empty.'); done(s); return; }
      say(s, 'Footsteps behind you, unhurried. "Friend," he says. "Let me see what\'s in your sleeves."');
      startFight(s, 'rogue', { ...cultivatorStats(s.scene.data!.layer), layer: s.scene.data!.layer });
    } },
    { id: 'turn', style: 'withdraw', text: 'Turn around and walk back the way you came, now', hint: 'Before anything starts is the best time.', run: s => {
      if (check(s, playerSpeedLike(s) + stat(s, 'sense') / 2, 50 + s.scene.data!.layer * 3)) { say(s, 'You turn around at once and walk, then run, and do not stop. Whatever he wanted, he does not want it enough to chase you through a village.'); learnHere(s, 'danger.rogues', 'experience'); done(s); return; }
      say(s, 'You have taken ten steps when he is in front of you, still holding the pear.');
      startFight(s, 'rogue', { ...cultivatorStats(s.scene.data!.layer), layer: s.scene.data!.layer });
    } },
    { id: 'first', style: 'ruthless', text: 'Walk past him, then strike first', hint: 'If he is what you think, he will not expect a junior to try.', run: s => {
      say(s, 'You walk past him, and turn, and hit him in the back of the head with everything you have.');
      const st = cultivatorStats(s.scene.data!.layer);
      startFight(s, 'rogue', { ...st, hurt: 0.4, layer: s.scene.data!.layer });
    } },
  ],
});
const playerSpeedLike = (s: GameState) => s.char.martial * 0.3 + layerOf(s) * 6 + 20;
defineFoe({
  id: 'rogue', name: 'the man in the grey robe', kind: 'cultivator', power: 65, hp: 50, speed: 58, layer: 2, lethal: true, human: true, talk: 'plead', fleesAt: 0.2,
  trick: 'Throw the dust of the road in his face', deathCause: 'Killed on the road for whatever was in a sleeve', avenger: 'his sworn brother, the one he called Fourth Brother',
  hits: ['He flicks two fingers and something cuts you from shoulder to hip.', 'His palm lands on your chest and the cold inside you goes out like a lamp.', 'He hits you once, almost lazily, and you hear your arm break.'],
  misses: ['You throw yourself sideways and it misses.', 'He is slower than he looks. Not by much.'],
  end: (s, how) => {
    learnHere(s, 'danger.rogues', 'experience');
    if (how === 'killed' || how === 'robbed') {
      const stones = randInt(s, 1, 6); s.char.stones += stones;
      say(s, `His sleeve holds ${stonesText(s, stones)}, half a pear, and a letter to someone called "Fourth Brother" that he never sent.`);
      if (chance(s, 0.35)) { s.char.pills.vein = (s.char.pills.vein || 0) + 1; say(s, 'And a pill in red wax paper. He was saving it for his own wall.'); }
      if (how === 'killed') { say(s, 'You drag him into the reeds. Nobody will look for a man like that. Probably.'); s.flags.rogueKilled = (s.flags.rogueKilled || 0) + 1; }
    } else if (how === 'spared') say(s, 'You leave him on the road. He watches you go with no expression at all. You will think about that face for years.');
    else if (how === 'foeFled') say(s, 'He goes off through the fields, holding his side, faster than a horse. He will remember you.');
    else if (how === 'talked') say(s, 'He takes everything and pats your head. "Good," he says. "You\'ll live longer than most." He is right.');
    else say(s, 'You run until the road is empty behind you. You do not use that road again.');
    done(s);
  },
});
