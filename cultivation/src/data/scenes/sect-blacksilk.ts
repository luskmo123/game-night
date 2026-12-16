// THE BLACK SILK GATE — a trading house in Riverfork with very quiet servants and a very deep cellar.
// Tone: polite commerce on top, honest cruelty underneath. Nobody here pretends to be good, which makes
// it the only place where promises are kept. Poison, puppets, "gifts" delivered to people who owe.
import { defineScene, goto, check, bump, hurt, coins, remember, npcDies, stat, living, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { learnHere, disproveHere, knows, knowsTerm, isConfirmed } from '../../engine/knowledge';
import { joinSect, person, cultivateAction, giveManual, desertAction } from './sect-common';
import { after } from './flow';
import { SILK_TRADE_ACTIONS } from './divisions';
import { ruinsSectActions } from './ruins';
import { marshTrip } from './blackmarsh';
import { giveArt } from './foundation';
import { canEstablish, layerOf as lay } from '../../engine/cultivation';

import { startFight, defineFoe, foundationStats } from '../../engine/combat';
import { pickRumor } from '../rumors';

const back = (s: GameState, p = 0.3) => after(s, 'sect:blacksilk', p);
const house = (s: GameState) => (knowsTerm(s, 'Black Silk') ? 'the Black Silk house' : 'the trading house');
const resist = (s: GameState) => s.flags.poisonResist || 0;
function seeTheTruth(s: GameState) {
  if (!isConfirmed(s, 'sect.blacksilk_devils')) { learnHere(s, 'sect.blacksilk_devils', 'observation'); if (knows(s, 'sect.blacksilk_merchants')) disproveHere(s, 'sect.blacksilk_merchants', 'observation'); }
}

defineScene({
  id: 'bs.arrive',
  enter: s => {
    say(s, 'THE TRADING HOUSE', 'head', 'blacksilk');
    say(s, 'A tall house of black wood on the best street in Riverfork. Bolts of silk in the windows. Clerks who bow very low and never smile. You are taken through the shop, through the warehouse, and down a stair you would not have noticed, into a cellar that is much larger than the house above it.');
    s.location = 'blacksilk';
    learnHere(s, 'sect.blacksilk', 'observation'); learnHere(s, 'place.riverfork', 'observation');
    joinSect(s, 'blacksilk', 'apprentice');
    person(s, 'gu', 'Madam Gu', 'female', 95, 'house mistress', 'smiling', 200, 'blacksilk');
    person(s, 'nine', 'Uncle Nine', 'male', 130, 'puppet maker', 'silent', 220, 'blacksilk');
    person(s, 'linque', 'Lin Que', 'male', 17, 'apprentice', 'honest', 90, 'blacksilk');
    say(s, `A woman in black silk looks you over the way you would look at a new knife. "${s.npcs.gu.name}," she says. "Here is the only rule of this house: everything has a price, and every price is paid. If you keep that rule, you will be safer here than anywhere in the world. If you break it, you will be a lesson for the others."`);
    if (s.char.roots.kind !== 'none') giveManual(s, 'silkThread', 'In the second month she gives you a strip of black silk with characters woven into it.');
    else say(s, '"Nothing inside you," she says, touching your wrist. "Good. You will be a taster. Tasters with nothing inside them live longer. Usually."');
  },
  choices: () => [{ id: 'begin', text: s => `Bow to ${nameOf(s, 'gu', 'Madam Gu')}`, run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sect.blacksilk'); } }],
});

defineScene({
  id: 'sect.blacksilk',
  choices: () => [
    { id: 'errand', text: 'Run errands across Riverfork for the house', run: s => {
      say(s, pick(s, ['A sealed box to a magistrate\'s back door. A bolt of silk to a widow. A jar of tea to a man who owes. You are told never to ask which is which.', 'You carry a letter to a ship\'s captain. He reads it and goes white, and pays you a silver piece to say you never found him.']));
      coins(s, randInt(s, 3, 8)); s.sect!.contribution += 2; pass(s, 1); back(s);
    } },
    { id: 'taste', text: 'Sit at the tasting table', style: 'force', hint: 'Every cup is a lesson. Some lessons are fatal.', run: s => {
      const roll = randInt(s, 0, 20) + resist(s) + (stat(s, 'constitution') - 50) / 10;
      if (roll < 4) { say(s, 'The third cup tastes of nothing at all. You wake on the floor four hours later, in your own vomit. Lin Que is holding your head. "Nothing is the worst taste," he says. "Remember nothing."'); if (hurt(s, 18, 'Poisoned at the tasting table')) return; }
      else if (roll < 12) { say(s, 'Bitter almond. Grave moss. A sweetness that makes your tongue go numb. You name them all, slowly. Your gums bleed for a week.'); if (hurt(s, 6, 'Poisoned at the tasting table')) return; }
      else say(s, `You name every cup before it reaches your lips. ${nameOf(s, 'gu', 'Madam Gu')} nods once. That is all the praise anyone ever gets.`);
      s.flags.poisonResist = resist(s) + 1; s.sect!.contribution += 4;
      learnHere(s, 'danger.poison', 'experience'); pass(s, 1); back(s, 0.3);
    } },
    ...cultivateAction('blacksilk', ['You breathe in thin threads in the dark of the cellar, the way the silk says, like a spider pulling silk.', 'You cultivate in a room full of hanging silk. Every thread moves when you breathe.']),
    { id: 'ledgers', text: 'Copy the house ledgers', style: 'observe', show: s => s.char.learning >= 10, run: s => {
      say(s, pick(s, ['Names, debts, dates. Beside some names, a small black thread is sewn into the page. You notice that the black-thread names never appear again.', 'A whole page for a county magistrate: every bribe, every mistress, every son. The house doesn\'t want his money. It wants him.']));
      s.char.learning += 2; s.sect!.contribution += 3; seeTheTruth(s); pass(s, 1); back(s, 0.25);
    } },
    { id: 'nine', text: s => `Watch ${nameOf(s, 'nine', 'Uncle Nine')} work in his room`, style: 'observe', hint: 'He doesn\'t mind you watching. That is what is frightening.', run: s => {
      say(s, pick(s, [`${s.npcs.nine.name} is sewing a face. It is a very good face. It was somebody's.`, `${s.npcs.nine.name} pulls one thread and a figure in the corner stands up, walks three steps, and pours tea. Its eyes are glass. Its hands are not.`]));
      remember(s, s.npcs.nine, 'watched', 3); seeTheTruth(s); bump(s, 'sense', 1); pass(s, 1); back(s, 0.25);
    } },
    { id: 'lin', text: s => `Share a meal with ${s.npcs.linque?.name}`, show: s => !!s.npcs.linque?.alive, run: s => {
      const l = s.npcs.linque;
      say(s, pick(s, [`${l.name} has killed four people for the house. He tells you so the way you would mention the weather. "I don't lie," he says. "Lying costs more than killing."`, `${l.name} teaches you to hold a cup so nobody sees your thumb go over the rim. "If anyone gives you something to drink," he says, "they've already decided."`]));
      remember(s, l, 'ate together', 8); pass(s, 1); back(s, 0.25);
    } },
    { id: 'street', text: 'Spend your free day in the dockside tea houses', style: 'observe', run: s => {
      const r = pickRumor(s, 'riverfork');
      say(s, 'The city looks different now. You count the doors you have delivered to.');
      say(s, `${r.who[0].toUpperCase()}${r.who.slice(1)}: ${r.text}`, 'talk');
      if (r.teaches) learnHere(s, r.teaches, 'rumor', { npcId: `riverfork:${r.speaker}` });
      pass(s, 1); if (s.dead) return; back(s, 0.2);
    } },
    { id: 'veinpill', text: s => `Ask ${s.npcs.gu?.name || 'the mistress'} for something for the wall`, style: 'bargain', show: s => isConfirmed(s, 'cult.bottleneck') && !!s.npcs.gu?.alive && (s.flags.guFavour || 0) <= (s.flags.guPaid || 0),
      hint: 'Everything has a price. She will name it later.', run: s => {
        s.flags.guFavour = (s.flags.guFavour || 0) + 1; s.char.pills.vein = (s.char.pills.vein || 0) + 1;
        say(s, `${s.npcs.gu.name} gives it to you at once, a pill in red wax paper, and does not mention a price. That is how you know the price will be high.`);
        learnHere(s, 'item.vein_pill', 'trade', { npcId: 'gu' }); back(s, 0);
      } },
    { id: 'silkstep', text: s => `Ask ${s.npcs.linque?.name || 'Lin Que'} to teach you how he walks`, show: s => lay(s) >= 1 && !!s.npcs.linque?.alive && s.npcs.linque.opinion >= 20 && !s.char.arts.includes('silkStep') && !s.char.scrolls.includes('silkStep'),
      run: s => { giveArt(s, 'silkStep', `${s.npcs.linque.name} walks across the room in front of you three times. "Like that," he says. "Leave nothing to grab."`); back(s, 0); } },
    { id: 'foundpill', text: s => `Ask ${s.npcs.gu?.name || 'the mistress'} for the jade box everyone wants`, style: 'bargain', show: s => canEstablish(s) && !!s.npcs.gu?.alive && !s.flags.guBigFavour,
      hint: 'She will give it to you. That is the frightening part.', run: s => {
        s.flags.guBigFavour = 'owed'; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1;
        say(s, `${s.npcs.gu.name} gives it to you at once, and pours you tea. "When it works," she says, "you will do one thing for me. I will tell you what, when it is time." She does not ask whether you agree. She does not need to.`);
        learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'gu' }); back(s, 0);
      } },
    ...SILK_TRADE_ACTIONS,
    ...ruinsSectActions('blacksilk', '', () => {}),
    marshTrip,
    { id: 'rest', text: 'Rest', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'A servant brings broth. You smell it for a long time before you drink it.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); back(s, 0.1); } },
    desertAction('blacksilk', 'Leave the house and never come back'),
  ],
});

// ---------- events in the cellar ----------
defineEvent({ id: 'bsGift', scene: 'bs.gift', pool: 'sect:blacksilk', weight: 3, cooldown: 14 });
defineScene({
  id: 'bs.gift',
  enter: s => say(s, `${s.npcs.gu.name} hands you a lacquered box of tea, tied with black thread. "A gift for a merchant on Willow Street. He owes us patience, and we have run out of it. Wait while he drinks the first cup. Bring back the cup."`),
  choices: () => [
    { id: 'deliver', text: 'Deliver it, and wait', style: 'ruthless', run: s => {
      say(s, 'He is fat and kind and pours a cup for you too. You hold it the way Lin Que showed you. He drinks. He talks about his granddaughter for a while, and then he stops talking. You bring back the cup.');
      s.char.karma += 4; s.sect!.contribution += 15; coins(s, 20); seeTheTruth(s); chronicle(s, 'Delivered a box of tea to a merchant on Willow Street, and waited until he finished the cup.'); back(s, 0);
    } },
    { id: 'warn', text: 'Deliver it, but knock the cup out of his hand', style: 'mercy', hint: 'Every price is paid.', run: s => {
      say(s, `The cup shatters. The merchant stares at you. You run. Two days later he is found in the river anyway, and ${nameOf(s, 'gu', 'Madam Gu')} is waiting for you at the top of the cellar stair.`);
      seeTheTruth(s); goto(s, 'bs.price');
    } },
    { id: 'spill', text: '"Trip" on the way and lose the tea in the river', style: 'deceive', run: s => {
      if (check(s, s.char.learning / 2 + stat(s, 'luck'), 65)) { say(s, `${s.npcs.gu.name} listens to your story and looks at you for a long moment. "Clumsy," she says. "Clumsiness has a price too." It is a month without pay. The merchant dies the following week anyway, of something else.`); s.sect!.contribution = Math.max(0, s.sect!.contribution - 15); }
      else { say(s, 'She already knows. She always already knows.'); goto(s, 'bs.price'); return; }
      seeTheTruth(s); back(s, 0);
    } },
  ],
});
defineScene({
  id: 'bs.price',
  enter: s => say(s, `"You broke the only rule," ${s.npcs.gu.name} says kindly. "So you will pay. The price is a finger, or a friend. Choose." Lin Que is standing behind her, very still.`),
  choices: () => [
    { id: 'finger', text: 'Hold out your hand', style: 'force', run: s => { say(s, `${nameOf(s, 'nine', 'Uncle Nine')} does it, quickly, cleanly, and gives you something for the pain. ${nameOf(s, 'gu', 'Madam Gu')} nods. "Paid," she says, and means it. Nobody mentions it again, ever.`); if (hurt(s, 10, 'The price of the Black Silk house')) return; s.char.items.push('A missing little finger'); chronicle(s, 'Paid a finger to the Black Silk house.'); remember(s, s.npcs.gu, 'paid the price', 10); back(s, 0); } },
    { id: 'friend', text: 'Look at Lin Que', style: 'ruthless', run: s => { say(s, `Lin Que looks back at you. He does not run. He holds out his own hand. ${nameOf(s, 'nine', 'Uncle Nine')} takes two fingers from it, because a friend\'s price is double. Lin Que never speaks to you again. He also never lies about why.`); remember(s, s.npcs.linque, 'gave me up', -70, 6); chronicle(s, 'Let Lin Que pay the Black Silk price.'); back(s, 0); } },
    { id: 'run', text: 'Run for the stair', style: 'withdraw', run: s => { say(s, 'There are threads across the stair. You don\'t see them until they are around your ankles.'); if (hurt(s, 30, 'Caught on the Black Silk threads')) return; s.char.items.push('A missing little finger'); say(s, 'They take the finger anyway, and one more for running.'); back(s, 0); } },
  ],
});

defineEvent({ id: 'bsTest', scene: 'bs.test', pool: 'sect:blacksilk', weight: 2, once: true, cond: s => !!s.npcs.linque?.alive && s.t - (s.sect?.joinedT || 0) > 12 });
defineScene({
  id: 'bs.test',
  enter: s => say(s, `${s.npcs.gu.name} calls you into her room. "Lin Que has been selling our tea to the Cold Pine," she says. "Perhaps. Perhaps not. Bring me proof either way within the month. Or bring me his cup." She smiles. "There is a price for the truth, too."`),
  choices: () => [
    { id: 'truth', text: 'Watch Lin Que for a month and find the truth', style: 'observe', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'sense') + s.char.learning / 3, 55)) { say(s, `He is not selling tea. He is sending money to a sister in a fishing village, against the rules. You tell ${nameOf(s, 'gu', 'Madam Gu')} exactly that. "Truth," she says. "Good." Lin Que pays a small price. He knows who told the truth. He thanks you for it.`); remember(s, s.npcs.linque, 'told the truth about me', 40, 5); }
      else { say(s, `You find nothing. ${nameOf(s, 'gu', 'Madam Gu')} takes "nothing" as an answer and charges you for the month.`); s.sect!.contribution = Math.max(0, s.sect!.contribution - 10); }
      back(s, 0);
    } },
    { id: 'cup', text: 'Bring her his cup', style: 'ruthless', run: s => { say(s, `He drinks. He looks at you over the rim. "I see," he says, and finishes it anyway, because the price is already paid. ${nameOf(s, 'gu', 'Madam Gu')} gives you his room.`); npcDies(s, s.npcs.linque, 'Poisoned in the Black Silk house'); s.char.karma += 6; s.sect!.contribution += 40; chronicle(s, `Poisoned Lin Que for ${nameOf(s, 'gu', 'Madam Gu')}.`); back(s, 0); } },
    { id: 'warn', text: 'Warn Lin Que', style: 'mercy', run: s => { say(s, `Lin Que listens. "You know she'll know you told me," he says. "Yes," you say. He nods. Then he goes to ${s.npcs.gu.name} himself, tells her everything, and pays his own price. Afterwards he would die for you, and says so, plainly, once.`); remember(s, s.npcs.linque, 'warned me', 60, 6); remember(s, s.npcs.gu, 'warned him', -10); back(s, 0); } },
  ],
});

defineEvent({ id: 'bsCellar', scene: 'bs.cellar', pool: 'sect:blacksilk', weight: 1.5, once: true });
defineScene({
  id: 'bs.cellar',
  enter: s => say(s, 'Deeper than the cellar there is another cellar. You are sent down with a lamp to fetch a jar. Rows of people stand along the walls, very still, in fine clothes, with their eyes open. One of them is the merchant from Willow Street.', 'narr', 'cellar'),
  choices: () => [
    { id: 'jar', text: 'Fetch the jar and don\'t look again', style: 'withdraw', run: s => { say(s, 'You fetch the jar. Your hands don\'t shake until you are back upstairs.'); seeTheTruth(s); back(s, 0); } },
    { id: 'touch', text: 'Touch the merchant\'s hand', style: 'observe', run: s => { say(s, 'It is cool and soft and there are threads under the skin, thin as hair, running up the arm to somewhere you cannot see. The fingers close, very slowly, around yours. Then open again.'); seeTheTruth(s); bump(s, 'sense', 2); bump(s, 'daoHeart', 2); back(s, 0); } },
    { id: 'ask', text: s => `Ask ${nameOf(s, 'nine', 'Uncle Nine')} who they were`, style: 'observe', run: s => { say(s, `"Customers," ${s.npcs.nine.name} says. It is the first word he has ever said to you.`); remember(s, s.npcs.nine, 'asked me', 5); seeTheTruth(s); back(s, 0); } },
  ],
});

export const tasterLevel = (s: GameState) => resist(s);
export { living, house };

// ---------- every price is paid ----------
defineEvent({ id: 'bsFavour', scene: 'bs.favour', pool: 'sect:blacksilk', weight: 6, cooldown: 6, cond: s => (s.flags.guFavour || 0) > (s.flags.guPaid || 0) && !!s.npcs.gu?.alive });
defineScene({
  id: 'bs.favour',
  enter: s => say(s, `${s.npcs.gu.name} sends for you. She pours you tea herself, which she has never done. "The pill for your wall," she says. "Its price is due. There is a captain on the east dock whose daughter takes her tea at the Willow House every afternoon. She is eight. Her father has forgotten what he owes. He needs to be reminded." She slides a small paper packet across the table.`),
  choices: () => [
    { id: 'do', style: 'ruthless', text: 'Take the packet', hint: 'Every price is paid.', run: s => {
      s.flags.guPaid = (s.flags.guPaid || 0) + 1; s.char.karma += 2;
      say(s, 'The Willow House. A small girl in a yellow coat, swinging her feet. Her cup is on the edge of the table. You walk past. That is all it takes. You do not look back. Two days later the captain pays the house everything he owns.', 'death', 'willow');
      chronicle(s, `Paid ${nameOf(s, 'gu', 'Madam Gu')}\'s price: a girl at the Willow House.`); remember(s, s.npcs.gu, 'paid the price', 15);
      learnHere(s, 'sect.blacksilk_devils', 'experience'); pass(s, 1); if (s.dead) return; back(s, 0);
    } },
    { id: 'swap', style: 'deceive', text: 'Take the packet, and pour it into the river instead', hint: 'The house notices everything. Almost.', run: s => {
      s.flags.guPaid = (s.flags.guPaid || 0) + 1;
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 68)) { say(s, `You pour it into the river from the east bridge. A week later the captain pays the house anyway, out of fear. ${nameOf(s, 'gu', 'Madam Gu')} nods to you in the corridor. You think she believes it. You think.`); bump(s, 'daoHeart', 3); }
      else { say(s, `${s.npcs.gu.name} is waiting in your room when you come back. "The girl is still drinking tea," she says, not angry. "So the price is still owed. A finger or a friend. Choose."`); goto(s, 'bs.price'); return; }
      pass(s, 1); if (s.dead) return; back(s, 0);
    } },
    { id: 'refuse', style: 'mercy', text: 'Push the packet back across the table', run: s => { s.flags.guPaid = (s.flags.guPaid || 0) + 1; say(s, `${s.npcs.gu.name} does not stop smiling. "Then the price is still owed," she says. "A finger or a friend. Choose."`); goto(s, 'bs.price'); } },
  ],
});
defineScene({
  id: 'bs.price',
  choices: () => [
    { id: 'finger', style: 'force', text: 'Put your hand on the table', run: s => {
      say(s, 'She does it herself, with a silk-cutting knife, quickly and well. She bandages it too. "There," she says. "Paid. You are clean again." She means it.', 'death');
      s.char.martial = Math.max(0, s.char.martial - 8); s.char.health = Math.max(1, s.char.health - 10); s.char.injuredMonths = Math.max(s.char.injuredMonths, 3);
      s.char.items.push('Nine fingers'); chronicle(s, `Paid ${nameOf(s, 'gu', 'Madam Gu')} with a finger.`); back(s, 0);
    } },
    { id: 'friend', style: 'ruthless', text: s => s.npcs.linque?.alive ? `Say Lin Que's name` : 'Say the name of someone else in the house', run: s => {
      const l = s.npcs.linque;
      if (l?.alive) { say(s, `${s.npcs.gu.name} nods. That night ${l.name} does not come to dinner. The next morning his mat is rolled up. He never lied to you once.`, 'death'); npcDies(s, l, 'A price paid to the Black Silk house'); chronicle(s, `Paid ${nameOf(s, 'gu', 'Madam Gu')}'s price with ${l.name}.`); s.char.karma += 2; }
      else say(s, 'She nods. Somebody in the house will not come to dinner. You never find out who. That is somehow worse.');
      back(s, 0);
    } },
  ],
});

defineEvent({ id: 'bsJob', scene: 'bs.job', pool: 'sect:blacksilk', weight: 2, cooldown: 14, cond: s => s.t - (s.sect?.joinedT || 0) > 10 });
defineScene({
  id: 'bs.job',
  enter: s => say(s, 'A salt merchant owes the house and has hired a bodyguard instead of paying: a mortal boxer, scarred, very good. The house does not send poison to people who are expecting it. It sends an apprentice. You.'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Go through the bodyguard', hint: 'He has killed men. He will try to kill you.', run: s => startFight(s, 'bodyguard') },
    { id: 'wait', style: 'observe', text: 'Wait for the bodyguard to sleep', hint: 'Takes a month. He might never sleep.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'sense') + (s.flags.poisonResist || 0) * 2, 60)) { say(s, 'On the twenty-sixth night he drinks. On the twenty-seventh he sleeps. The salt merchant pays the house in full the next morning, with his hands shaking.'); coins(s, 15); s.sect!.contribution += 10; }
      else { say(s, `He never sleeps. On the thirtieth night he comes and sits beside you in your hiding place. "Go home," he says. "Tell her I said no." You go home. ${nameOf(s, 'gu', 'Madam Gu')} adds it to your price.`); s.flags.guFavour = (s.flags.guFavour || 0) + 1; }
      back(s, 0);
    } },
  ],
});
defineFoe({
  id: 'bodyguard', name: 'the scarred bodyguard', kind: 'mortal', power: 52, hp: 55, speed: 48, lethal: true, human: true, fleesAt: 0.15,
  trick: 'Throw the tea in his eyes, cup and all', deathCause: 'Killed by a salt merchant\'s bodyguard', avenger: "the bodyguard's son",
  hits: ['His fist breaks something in your face.', 'He hits like a man who has been paid to.', 'An elbow to the throat. You cannot breathe for a long moment.'],
  misses: ['You get out of the way.', 'His fist splinters the doorframe beside your head.'],
  end: (s, how) => {
    if (how === 'fled') { say(s, `You run. ${nameOf(s, 'gu', 'Madam Gu')} hears about it before you get back. "A finger or a friend," she says, "or a better result next time." She lets you choose next time.`); s.flags.guFavour = (s.flags.guFavour || 0) + 1; back(s, 0); return; }
    if (how === 'killed') chronicle(s, 'Killed a salt merchant\'s bodyguard for the Black Silk house.');
    say(s, how === 'spared' ? 'You leave him breathing. The salt merchant pays the house the next morning anyway. The bodyguard leaves Riverfork. You hope.' : 'The salt merchant pays the house in full the next morning.');
    coins(s, how === 'robbed' ? 25 : 15); s.sect!.contribution += 15; back(s, 0);
  },
});

// ---------- the price of the jade box ----------
defineEvent({ id: 'bsBigPrice', scene: 'bs.bigprice', pool: 'sect:blacksilk', weight: 8, once: true, cond: s => s.flags.guBigFavour === 'owed' && s.char.realm === 'foundation' && !!s.npcs.gu?.alive });
defineScene({
  id: 'bs.bigprice',
  enter: s => say(s, `${s.npcs.gu.name} sends for you on the first night after your fires catch. "Congratulations," she says, and means it. "Now. The Crimson Furnace keeps a ledger-keeper called ${s.npcs.mao?.name || 'Old Mao'}. He knows too much about the house's debts. He walks to the river every morning to wash his inkstone. He is old, and he has no guards, and he is in Foundation, like you. That is the price."`, 'narr', 'riverbank'),
  choices: () => [
    { id: 'do', style: 'ruthless', text: 'Go to the river', hint: 'He is old. He is also not a fool.', run: s => { s.flags.guBigFavour = 'paying'; startFight(s, 'ledgerKeeper', { ...foundationStats(1, 2), npcId: 'mao' }); } },
    { id: 'refuse', style: 'mercy', text: '"No."', hint: 'Every price is paid.', run: s => {
      s.flags.guBigFavour = 'refused';
      say(s, `${s.npcs.gu.name} nods slowly, as if you had confirmed something. "Then you are a lesson," she says. Behind you, very quietly, ${nameOf(s, 'nine', 'Uncle Nine')}'s door opens, and something that used to be a person walks out of it on silk threads.`, 'death');
      startFight(s, 'puppet', foundationStats(0, 2));
    } },
  ],
});
defineFoe({
  id: 'ledgerKeeper', name: 'the old ledger-keeper', kind: 'cultivator', power: 300, hp: 190, speed: 150, layer: 17, lethal: true, human: true, talk: 'plead',
  trick: 'Knock his inkstone into the river', deathCause: 'Killed on the riverbank by an old man with ink-black fingernails', avenger: 'the Crimson Furnace',
  hits: ['He flicks ink off his brush. Each drop goes through you like a nail.', 'His black fingernail touches your chest, and your fires gutter.', 'He moves exactly as fast as he needs to, and no faster.'],
  misses: ['You get the river between you.', 'He is old, and for one moment it shows.'],
  end: (s, how) => {
    if (how === 'killed' || how === 'won') { s.flags.guBigFavour = 'paid'; s.char.karma += 2; chronicle(s, `Paid ${nameOf(s, 'gu', 'Madam Gu')}\'s price: the Crimson Furnace\'s ledger-keeper, on the riverbank.`); say(s, `His ledger is in his sleeve. Your own name is in it, on a page about the Black Silk house, with a small black thread sewn beside it. ${nameOf(s, 'gu', 'Madam Gu')} takes the ledger and gives you nothing. Nothing is what freedom costs here.`); }
    else if (how === 'spared' || how === 'robbed') { s.flags.guBigFavour = 'paid'; say(s, `You take his ledger and leave him in the reeds. ${nameOf(s, 'gu', 'Madam Gu')} reads it all night. In the morning she says, "Good enough." Somewhere, an old man with no ledger is going to remember you for the rest of a very long life.`); }
    else { s.flags.guBigFavour = 'owed'; say(s, `You come back with nothing. ${nameOf(s, 'gu', 'Madam Gu')} pours you tea. "Then it is still owed," she says.`); }
    back(s, 0);
  },
});
defineFoe({
  id: 'puppet', name: 'the thing on silk threads', kind: 'beast', power: 260, hp: 170, speed: 160, lethal: true, human: false,
  trick: 'Cut at the threads above it instead of the body', deathCause: 'Made into a lesson by the Black Silk house', img: 'puppet',
  hits: ['Its hands are not its hands. They are very strong.', 'It folds around you like wet silk and squeezes.', 'It moves when the puppet-maker\'s fingers move, and those fingers are very fast.'],
  misses: ['A thread catches on a lamp and it stumbles.', 'It reaches where you were.'],
  end: (s, how) => {
    if (how === 'fled') {
      say(s, 'You go through a window, and then through Riverfork, and then out of it, and do not stop. The house has many threads. You will feel them tugging for the rest of your life.', 'death');
      chronicle(s, 'Fled the Black Silk house, a price unpaid.'); s.sect!.deserted = true; s.flags.deserter = 'blacksilk'; s.sect = null; s.location = 'riverfork';
      after(s, 'riverfork', 0); return;
    }
    say(s, `The threads go slack. ${s.npcs.gu?.name || 'Madam Gu'} looks at what is left of ${nameOf(s, 'nine', 'Uncle Nine')}'s work for a long moment. "Paid," she says at last. "You paid it with him." She does not say whether that makes you clean.`);
    s.flags.guBigFavour = 'paid'; back(s, 0);
  },
});
