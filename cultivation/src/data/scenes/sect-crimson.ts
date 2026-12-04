// THE CRIMSON FURNACE SECT — the rich sect. A hundred chimneys, sulphur, gold leaf on the eaves.
// Tone: commerce and contempt. Nothing is given; everything is lent and written in a ledger with your
// name. Talent is bought like a horse. Those who cannot pay their debt are sold on.
import { defineScene, goto, check, bump, hurt, coins, remember, stat, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { takePill } from '../../engine/cultivation';
import { learnHere, isConfirmed } from '../../engine/knowledge';
import { joinSect, person, cultivateAction, giveManual, desertAction } from './sect-common';
import { after } from './flow';
import { crimsonHall, CRIMSON_HALL_ACTIONS } from './divisions';
import { ruinsSectActions } from './ruins';
import { marshTrip } from './blackmarsh';
import { giveArt } from './foundation';
import { canEstablish, layerOf as lay } from '../../engine/cultivation';

import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { layerOf } from '../../engine/cultivation';

const back = (s: GameState, p = 0.3) => after(s, 'sect:crimson', p);
const debt = (s: GameState) => s.sect?.debt || 0;
const addDebt = (s: GameState, n: number) => { s.sect!.debt = Math.max(0, s.sect!.debt + n); };
const skill = (s: GameState) => s.flags.alchemy || 0;

defineScene({
  id: 'cf.arrive',
  enter: s => {
    say(s, 'THE HUNDRED CHIMNEYS', 'head', 'crimson');
    say(s, 'The carriage has no horses. It flies. You are sick twice out of the window. When you land, the air smells of sulphur and money, and a hundred chimneys breathe red smoke into the clouds. Even the gutters are lacquered.');
    learnHere(s, 'sect.crimson', 'observation');
    const rank = s.flags.chosenRank || 'indentured hand';
    const startDebt = rank === 'bought apprentice' ? (s.flags.genius ? 300 : 100) : 30;
    joinSect(s, 'crimson', rank, startDebt);
    crimsonHall(s);
    person(s, 'bao', 'Master Bao', 'male', 170, 'buyer', 'greedy', 260, 'crimson');
    person(s, 'yan', 'Furnace Master Yan', 'female', 120, 'teacher', 'cold', 240, 'crimson');
    person(s, 'tielan', 'Tie Lan', 'female', 15, 'apprentice', 'proud', 110, 'crimson');
    person(s, 'mao', 'Old Mao', 'male', 88, 'ledger keeper', 'patient', 100, 'crimson');
    say(s, `On the first morning an old man with ink-black fingernails opens a ledger the size of a door and writes your name in it. "${s.npcs.mao.name}," he says. "I keep the book. You owe ${startDebt} taels for the carriage, the robe, the rice and the honour. Interest at the new year." He smiles with no teeth at all.`);
    learnHere(s, 'sect.crimson_debt', 'conversation', { npcId: 'mao' });
    giveManual(s, 'furnaceBreath', `${nameOf(s, 'bao', 'Master Bao')} hands you a copper plate, warm from his sleeve. "Added to your account," he says.`);
    if (s.char.manual) addDebt(s, 10);
  },
  choices: () => [{ id: 'begin', text: 'Go to the apprentices\' hall', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sect.crimson'); } }],
});

defineScene({
  id: 'sect.crimson',
  choices: () => [
    { id: 'grind', text: 'Grind herbs and feed the furnaces (pays down the debt)',
      run: s => {
        say(s, pick(s, ['You grind cinnabar until your fingers are red to the second knuckle. It will not wash off for a year.', 'You watch a furnace fire for a whole night. If the colour changes, you shout. It does not change. You do not sleep.', 'An apprentice two years your senior drops a tray of herbs and blames you. You pay for the herbs.']));
        addDebt(s, -randInt(s, 2, 4)); s.flags.alchemy = skill(s) + 1;
        if (chance(s, 0.1)) { s.char.toxicity = Math.min(100, s.char.toxicity + 4); say(s, 'The cinnabar dust gets into your lungs. You cough red.'); }
        pass(s, 1); back(s);
      } },
    ...cultivateAction('crimson', ['You breathe beside a furnace, the way the copper plate says. The heat goes in with the cold.', 'You cultivate in the apprentices\' hall. Everyone else has bought better pills than you. You can smell them.']),
    { id: 'credit', text: 'Buy a pill on credit (adds 15 taels)', style: 'bargain', show: s => !!s.char.manual, hint: 'Everyone else is buying.',
      run: s => {
        addDebt(s, 15);
        say(s, `${s.npcs.mao.name} writes it down before you have even swallowed it. The pill is red and tastes of rust and honey.`);
        takePill(s, 35, 12); pass(s, 1); back(s, 0.3);
      } },
    { id: 'veinpill', text: 'Buy a pill "for the wall" on credit (adds 60 taels)', style: 'bargain', show: s => isConfirmed(s, 'cult.bottleneck'), hint: 'It does not break the wall. It makes you hit harder, once.',
      run: s => { addDebt(s, 60); s.char.pills.vein = (s.char.pills.vein || 0) + 1; say(s, `${s.npcs.mao.name} writes sixty taels before the pill is even in your hand. "Vein-Opening," he says. "Everyone buys one. Most buy three."`); learnHere(s, 'item.vein_pill', 'trade', { npcId: 'mao' }); back(s, 0); } },
    { id: 'cinder', text: 'Buy a jade slip, Cinder Fist, on credit (adds 30 taels)', style: 'bargain', show: s => lay(s) >= 1 && !s.char.arts.includes('cinderFist') && !s.char.scrolls.includes('cinderFist'),
      run: s => { addDebt(s, 30); giveArt(s, 'cinderFist', `${nameOf(s, 'mao', 'Old Mao')} writes thirty taels and hands you a slip, still warm from someone else\'s forehead.`); back(s, 0); } },
    { id: 'foundpill', text: 'Buy a jade box on credit (adds 400 taels)', style: 'bargain', show: s => canEstablish(s), hint: 'Four hundred taels. If it fails, you will be sold for the rest of your life.',
      run: s => { addDebt(s, 400); s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; say(s, `${s.npcs.mao.name} writes for a long time. "Four hundred," he says. "I have written it in red. Red is for the ones we watch."`); learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'mao' }); back(s, 0); } },
    ...CRIMSON_HALL_ACTIONS,
    ...ruinsSectActions('crimson', ' (adds 40 taels)', s => addDebt(s, 40)),
    marshTrip,
    { id: 'ledger', text: s => `Ask ${nameOf(s, 'mao', 'Old Mao')} to read you your page of the ledger`, style: 'observe',
      run: s => {
        const d = debt(s);
        say(s, `${nameOf(s, 'mao', 'Old Mao')} runs a black fingernail down a column. "${d} taels," he says. "${d > 200 ? 'They will want to sell your contract soon.' : d > 80 ? 'You are a slow investment.' : 'Nearly free. Nobody is ever free.'}" Below your name, crossed out in red, are the names of the apprentice who had your bed before you.`);
        learnHere(s, 'sect.crimson_debt', 'observation'); pass(s, 1); back(s, 0.2);
      } },
    { id: 'watch', text: s => `Watch ${nameOf(s, 'yan', 'Furnace Master Yan')} refine a batch`, style: 'observe',
      run: s => {
        say(s, pick(s, ['She refines with her eyes closed. Nine herbs go in at nine different moments, each one by a sound only she can hear. The pills come out smelling of rain.', 'A batch fails. She does not shout. She takes the apprentice\'s hand and holds it flat on the hot furnace lid for a count of three. "Again," she says.']));
        s.flags.alchemy = skill(s) + 2; bump(s, 'comprehension', chance(s, 0.2) ? 1 : 0);
        pass(s, 1); back(s, 0.25);
      } },
    { id: 'refine', text: 'Refine a batch of your own (sell it against your debt)', style: 'force', show: s => skill(s) >= 12, hint: 'Furnaces explode.',
      run: s => {
        const roll = randInt(s, 0, 30) + skill(s) / 2 + (stat(s, 'comprehension') - 50) / 5;
        if (roll < 12) { say(s, 'The furnace lid lifts off with a sound like a slap. Fire comes after it.'); if (hurt(s, 15, 'A furnace explosion')) return; addDebt(s, 20); chronicle(s, 'Blew up a furnace in the Crimson Furnace.'); }
        else if (roll < 26) { say(s, 'Seven grey pills, lumpy, smelling of smoke. They sell anyway. Everything sells here.'); addDebt(s, -12); s.flags.alchemy = skill(s) + 2; }
        else { say(s, `Nine smooth pills with a faint red sheen. ${nameOf(s, 'yan', 'Furnace Master Yan')} picks one up, smells it, and puts it in her own sleeve. That is praise.`); addDebt(s, -30); s.flags.alchemy = skill(s) + 3; remember(s, s.npcs.yan, 'refined well', 10); }
        pass(s, 1); back(s, 0.3);
      } },
    { id: 'gallery', text: 'Walk the buyers\' gallery where clans come to look at apprentices', style: 'observe',
      run: s => {
        say(s, `Men and women in silk walk slowly along a row of apprentices standing very still. One of them lifts a boy\'s lip to look at his teeth. ${nameOf(s, 'bao', 'Master Bao')} follows them with a little abacus.`);
        learnHere(s, 'sect.crimson_debt', 'observation'); learnHere(s, 'world.four_sects', 'overheard', { npcId: 'crimson:buyer' });
        say(s, '"The Cold Pine take them for free and use them as kindling," a buyer says. "At least here they are priced."');
        pass(s, 1); back(s, 0.2);
      } },
    { id: 'tielan', text: s => `Work beside ${s.npcs.tielan?.name}`, show: s => !!s.npcs.tielan?.alive,
      run: s => {
        const t = s.npcs.tielan;
        say(s, pick(s, [`${t.name} works faster than you and makes sure you see it. Her family paid for her bed. Your family was paid for yours. She never forgets the difference.`, `${t.name} shows you a trick with the fire, then laughs when you burn yourself trying it. Then she shows you again, properly. You don\'t understand her.`]));
        remember(s, t, 'worked beside me', 3); s.flags.alchemy = skill(s) + 1;
        pass(s, 1); back(s, 0.25);
      } },
    { id: 'payoff', text: 'Pay down the debt in coin', style: 'bargain', show: s => s.char.coins >= 10 && debt(s) > 0,
      run: s => { const pay = Math.min(debt(s), Math.floor(s.char.coins / 10)); coins(s, -pay * 10); addDebt(s, -pay); say(s, `Ten copper to the tael. ${pay} taels. ${nameOf(s, 'mao', 'Old Mao')} writes it in very small characters.`); back(s, 0); } },
    { id: 'rest', text: 'Rest in the apprentices\' hall', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'Rest is billed by the day. You rest anyway.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); addDebt(s, 2); pass(s, 1); back(s, 0.1); } },
    desertAction('crimson', 'Climb down the chimney side of the mountain at night and run'),
  ],
});

// ---------- the new year: interest ----------
defineEvent({ id: 'cfInterest', scene: 'cf.interest', pool: 'sect:crimson', weight: s => ((s.t % 12) <= 1 ? 6 : 0), cooldown: 10 });
defineScene({
  id: 'cf.interest',
  enter: s => { const before = debt(s); s.sect!.debt = Math.round(before * 1.2); crimsonHall(s); say(s, `New year. Lanterns everywhere, fireworks over the chimneys. ${nameOf(s, 'mao', 'Old Mao')} comes to every bed with his book. Your debt is ${debt(s)} taels. It was ${before} yesterday.`); },
  choices: () => [
    { id: 'accept', text: 'Bow and thank him', run: s => { say(s, 'He nods. He has heard ten thousand thank-yous. They are all the same weight.'); learnHere(s, 'sect.crimson_debt', 'experience'); back(s, 0); } },
    { id: 'argue', text: 'Ask how the debt can grow when you work every day', style: 'force', run: s => { say(s, `"The book is the book," ${nameOf(s, 'mao', 'Old Mao')} says. A senior apprentice behind him hits you across the ear for insolence. That is added too: one tael, for the trouble.`); addDebt(s, 1); learnHere(s, 'sect.crimson_debt', 'experience'); back(s, 0); } },
    { id: 'bribe', text: s => `Slip ${nameOf(s, 'mao', 'Old Mao')} something to write smaller (20 copper)`, style: 'bargain', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null, run: s => { coins(s, -20); if (check(s, stat(s, 'luck'), 50)) { say(s, `The coins vanish. So do eleven taels from your page. ${nameOf(s, 'mao', 'Old Mao')} never mentions it.`); addDebt(s, -11); remember(s, s.npcs.mao, 'paid me well', 10); } else { say(s, 'He counts the coins and writes them into the book as a gift to the sect.'); } back(s, 0); } },
  ],
});

defineEvent({ id: 'cfSold', scene: 'cf.sold', pool: 'sect:crimson', weight: 2, once: true, cond: s => s.t - (s.sect?.joinedT || 0) > 8 });
defineScene({
  id: 'cf.sold',
  enter: s => say(s, 'In the morning a boy from your hall is led out to the gate in chains, still in his apprentice robe. His debt reached three hundred taels. A man from a mine in the west paid it. The boy looks back once, at all of you. Nobody looks back at him.', 'narr', 'sold'),
  choices: () => [
    { id: 'watch', text: 'Watch until the cart is out of sight', style: 'observe', run: s => { learnHere(s, 'sect.crimson_debt', 'observation'); bump(s, 'daoHeart', 2); say(s, 'You watch. Afterwards you check your own page in the ledger. You don\'t sleep.'); back(s, 0); } },
    { id: 'bread', text: 'Run after the cart and give him your bread', style: 'mercy', run: s => { say(s, 'He takes it without thanks. The man from the mine watches you with interest, the way a buyer watches.'); learnHere(s, 'sect.crimson_debt', 'observation'); back(s, 0); } },
    { id: 'turn', text: 'Turn away and go back to work', style: 'withdraw', run: s => { say(s, 'There are herbs to grind. There are always herbs to grind.'); addDebt(s, -2); back(s, 0); } },
  ],
});

defineEvent({ id: 'cfSabotage', scene: 'cf.sabotage', pool: 'sect:crimson', weight: 2, cooldown: 20, cond: s => !!s.npcs.tielan?.alive && s.npcs.tielan.opinion < 30 });
defineScene({
  id: 'cf.sabotage',
  enter: s => say(s, `Your batch of herbs for the furnace has been switched: the dried ginseng is bitter-root. If you put it in, the furnace will crack. ${s.npcs.tielan.name} is working at the next bench, humming.`),
  choices: () => [
    { id: 'confront', text: 'Confront her in front of everyone', style: 'force', run: s => { if (check(s, stat(s, 'daoHeart') + stat(s, 'sense') / 2, 60)) { say(s, `You hold up the bitter-root. The hall goes quiet. She shrugs. "Better you learn to check now than in front of ${nameOf(s, 'yan', 'Master Yan')}." She is not ashamed. You find you almost respect it.`); remember(s, s.npcs.tielan, 'caught me', 10, 3); } else { say(s, '"Prove it," she says. You can\'t. You are fined for accusing a clan daughter.'); addDebt(s, 5); remember(s, s.npcs.tielan, 'accused me', -10); } back(s, 0); } },
    { id: 'switch', text: 'Quietly switch it with her batch', style: 'ruthless', run: s => { say(s, `Her furnace cracks at noon. ${nameOf(s, 'yan', 'Master Yan')} holds her hand on the lid for a count of five. She looks at you over Yan\'s shoulder, and she knows.`); remember(s, s.npcs.tielan, 'switched my herbs', -40, 5); s.flags.alchemy = skill(s) + 1; back(s, 0); } },
    { id: 'fix', text: 'Fetch the right herb yourself and say nothing', style: 'mercy', run: s => { say(s, 'It costs you a night. Your batch comes out clean. She watches you all week, trying to understand why.'); remember(s, s.npcs.tielan, 'did not report me', 15, 3); pass(s, 1); if (s.dead) return; back(s, 0); } },
  ],
});

defineEvent({ id: 'cfBuyer', scene: 'cf.buyer', pool: 'sect:crimson', weight: 1.5, once: true, cond: s => s.char.roots.kind !== 'none' && s.char.roots.kind !== 'five' });
defineScene({
  id: 'cf.buyer',
  enter: s => say(s, `A woman from the Tie clan stops in front of you in the buyers\' gallery. She takes your wrist, presses two fingers to it, and her eyebrows rise a little. "How much is this one\'s contract?" she asks ${nameOf(s, 'bao', 'Master Bao')}. ${nameOf(s, 'bao', 'Master Bao')} names a number twice your debt.`),
  choices: () => [
    { id: 'still', text: 'Stand still and let them bargain', run: s => { if (chance(s, 0.5)) { say(s, `They don\'t agree on a price. She walks on. ${nameOf(s, 'bao', 'Master Bao')} looks at you afterwards like a man who has just learned his horse is worth more than he thought. Your debt goes up by ten, for the appraisal.`); addDebt(s, 10); } else { say(s, `They don\'t agree on a price. ${nameOf(s, 'bao', 'Master Bao')} is pleased anyway. "Demand," he says, to nobody.`); } back(s, 0); } },
    { id: 'speak', text: s => `Speak up: say you want to stay with ${nameOf(s, 'yan', 'Master Yan')}`, style: 'force', run: s => { say(s, `${nameOf(s, 'bao', 'Master Bao')}\'s smile does not change at all. That night your rice has sand in it, and the next night, and the next.`); remember(s, s.npcs.bao, 'spoke out of turn', -15); remember(s, s.npcs.yan, 'wanted to stay', 10); back(s, 0); } },
    { id: 'charm', text: 'Bow to the Tie woman and ask her name', style: 'bargain', run: s => { if (check(s, s.char.learning + stat(s, 'luck') / 2, 60)) { say(s, 'She looks at you as if a chair had spoken. Then she laughs and tells you. Weeks later a small gift arrives for you from the Tie clan: a pill, and a note with one word. "Later."'); takePill(s, 20, 4); s.flags.tieInterest = true; } else say(s, 'She does not answer chairs.'); back(s, 0); } },
  ],
});

defineEvent({ id: 'cfExplode', scene: 'cf.explode', pool: 'sect:crimson', weight: 1.5, cooldown: 30 });
defineScene({
  id: 'cf.explode',
  enter: s => say(s, 'A furnace on the far side of the hall begins to whistle. Then to scream. Apprentices are already running.'),
  choices: () => [
    { id: 'run', text: 'Run', style: 'withdraw', run: s => { say(s, 'The blast throws you through a paper screen. Three apprentices are carried out. The furnace is the first thing anyone checks.', 'narr', 'explode'); if (hurt(s, 6, 'A furnace explosion')) return; back(s, 0); } },
    { id: 'lid', text: s => `Throw a wet hide over the vent, the way ${nameOf(s, 'yan', 'Master Yan')} showed`, style: 'force', show: s => skill(s) >= 6, run: s => { if (check(s, skill(s) * 3 + stat(s, 'luck') / 2, 60)) { say(s, `The scream drops to a hiss. The furnace survives. ${nameOf(s, 'yan', 'Master Yan')} looks at you for a long moment and says, "Five taels off." It is the warmest thing she has ever said.`); addDebt(s, -5); remember(s, s.npcs.yan, 'saved a furnace', 20, 3); } else { say(s, 'You are too slow.'); if (hurt(s, 20, 'A furnace explosion')) return; } back(s, 0); } },
    { id: 'pull', text: 'Pull the apprentice who froze in front of it', style: 'mercy', run: s => { say(s, 'You both go down under the blast. Your back is burned for a month. The apprentice never thanks you, but leaves food on your mat twice a week for a year.'); if (hurt(s, 14, 'A furnace explosion')) return; bump(s, 'daoHeart', 2); back(s, 0); } },
  ],
});

export const crimsonRank = (s: GameState) => (isConfirmed(s, 'sect.crimson_debt') ? `${s.sect?.rank} · debt ${debt(s)} taels` : s.sect?.rank);
export { chronicle };

// ---------- the debt pit ----------
// Below the apprentices' hall there is a ring of sand. Two apprentices go in. The winner's page in the
// ledger gets lighter. The loser's gets heavier, and the clans watching from the gallery place bets.
defineEvent({ id: 'cfPit', scene: 'cf.pit', pool: 'sect:crimson', weight: 2, cooldown: 12, cond: s => layerOf(s) >= 1 || s.char.martial >= 25 });
defineScene({
  id: 'cf.pit',
  enter: s => say(s, `${s.npcs.mao?.name || 'The ledger keeper'} finds you at the furnace. "The pit, tonight," he says. "Win, and I take thirty taels off your page. Lose, and I add ten for the sand they have to rake." He is already writing something down.`),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Go down to the pit', hint: 'Apprentices have died in the sand. It is written as an accident.', run: s => {
      const t = s.npcs.tielan, vsTie = !!t?.alive && chance(s, 0.4);
      if (vsTie) say(s, `Your opponent steps into the ring. It is ${t.name}. She does not look surprised. She looks like she asked for this.`, 'narr', 'pit');
      startFight(s, 'pitApprentice', { ...cultivatorStats(Math.max(1, layerOf(s) + randInt(s, -1, 1))), name: vsTie ? t.name : 'a bought apprentice from the east hall', npcId: vsTie ? 'tielan' : undefined });
    } },
    { id: 'no', style: 'withdraw', text: 'Refuse', run: s => { addDebt(s, 5); say(s, `"Five taels," ${nameOf(s, 'mao', 'Old Mao')} says, "for the trouble of finding someone else." He writes it down.`); back(s, 0); } },
  ],
});
defineFoe({
  id: 'pitApprentice', name: 'the other apprentice', kind: 'cultivator', power: 60, hp: 50, speed: 50, layer: 2, lethal: false, human: true, talk: 'plead',
  trick: 'Throw a fistful of sand', deathCause: 'Killed in the debt pit', avenger: 'the clan that bought them',
  hits: ['A heel into your stomach. The sand comes up to meet you.', 'Fingers hook into your eye socket and pull.', 'They hit you with an elbow and the gallery cheers.'],
  misses: ['You twist away in the sand.', 'They slip. So nearly do you.'],
  end: (s, how) => {
    if (how === 'won' || how === 'spared' || how === 'robbed' || how === 'killed' || how === 'foeFled') {
      addDebt(s, -30); say(s, `The gallery pays out. ${nameOf(s, 'mao', 'Old Mao')} crosses out thirty taels with a very thin line.`);
      if (how === 'killed') { say(s, `They rake the sand over the place. The ledger writes "accident". The clan who bought the dead apprentice sends a bill for the loss, and ${nameOf(s, 'mao', 'Old Mao')} adds it to your page.`); addDebt(s, 40); }
      if (how === 'spared') say(s, `You step back and let them crawl out of the ring. The gallery boos. ${nameOf(s, 'mao', 'Old Mao')} writes that down too.`);
      chronicle(s, 'Won a fight in the Crimson Furnace debt pit.');
    } else if (how === 'lost' || how === 'talked') { addDebt(s, 10); say(s, 'Someone pours water on your face. The gallery has already gone back upstairs.'); }
    else { addDebt(s, 10); say(s, `You climb out of the pit. The gallery throws peach stones at you. ${nameOf(s, 'mao', 'Old Mao')} adds ten taels for cowardice. It is a real line in the ledger.`); }
    back(s, 0);
  },
});
