import { careerActions } from './careers';
// BLACK MARSH MARKET — a town on stilts in a grey marsh, for those without a sect. No law inside the gate
// except that you do not fight inside the gate. Outside the gate, everything is allowed, and people wait there.
// Tone: Mortal's Journey caution. Everything can be bought. Nothing you buy is safe to carry home.
import { roomForPet } from '../pets';
import { stonesText } from '../../engine/words';
import { swarmJar } from './pets';
import { defineScene, goto, check, stat, coins, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { cultivate, monthlyGain, addTaint, layerOf } from '../../engine/cultivation';
import { learnHere, knows, isConfirmed } from '../../engine/knowledge';
import { ruinsOpen } from '../../engine/world';
import { startFight, defineFoe, cultivatorStats, art } from '../../engine/combat';
import { PILLS } from '../pills';
import { TALISMANS, withArticle } from '../talismans';
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
import { ARTS } from '../arts';
import { after, home } from './flow';
import { breathActions } from './walls';
import { giveArt, stonesWord } from './foundation';

const back = (s: GameState, p = 0.3) => after(s, s.sect ? `sect:${s.sect.id}` : 'blackmarsh', p);
const st = (s: GameState) => stonesWord(s);

/** Going to the market from wherever you live (not from inside a sect: that is a trip, see bm.trip). */
export const marshTravel: ChoiceDef = {
  id: 'marsh', to: 'blackmarsh', text: 'Go to Black Marsh Market', style: 'withdraw', show: s => knows(s, 'place.black_marsh') && !s.sect,
  req: s => ageYears(s) < 14 ? 'Requires: age 14. Nobody takes a child ten days through the reeds.' : null,
  hint: 'Ten days through the reeds. No sect, no law.', run: s => {
    say(s, 'Ten days through reed country, then a town on black stilts over grey water, with one gate. A sign over it says only: NOT INSIDE.', 'narr', 'blackmarsh');
    pass(s, 1); if (s.dead) return;
    s.location = 'blackmarsh'; learnHere(s, 'place.black_marsh', 'observation'); chronicle(s, 'Went to Black Marsh Market.');
    after(s, 'blackmarsh', 0.2);
  },
};
/** From inside a sect: a month away, then back. */
export const marshTrip: ChoiceDef = {
  id: 'marsh', text: 'Take a month away at Black Marsh Market', style: 'bargain', show: s => !!s.sect && s.sect.id !== 'hollowbell' && knows(s, 'place.black_marsh') && layerOf(s) >= 1,
  hint: 'Disciples go. Not all come back.', run: s => {
    pass(s, 1); if (s.dead) return;
    say(s, 'You go down to the marsh with your sect robe rolled up in your pack. Inside the gate, nobody wears one.', 'narr', 'blackmarsh');
    learnHere(s, 'place.black_marsh', 'observation');
    goto(s, 'bm.trip');
  },
};

defineScene({
  id: 'blackmarsh',
  choices: () => [
    ...careerActions(),
    { id: 'shop', style: 'bargain', text: 'Walk the stalls', run: s => goto(s, 'bm.shop') },
    { id: 'sell', style: 'bargain', text: s => `Sell your herbs at the stalls that pay in ${st(s)}`, show: s => s.char.herbs.length > 0, run: s => { sellHerbs(s); back(s, 0.2); } },
    { id: 'reeds', text: 'Cut grey reed in the marsh for the stall-keepers', hint: 'Pays almost nothing. The water stings.', run: s => {
      say(s, pick(s, ['You cut grey reed up to your waist in grey water. Leeches. The pay is one stone, warm, for a month.', 'Something under the water brushes your leg twice. You keep cutting.']));
      s.char.stones += randInt(s, 1, 2); addTaint(s, 1); pass(s, 1); back(s);
    } },
    { id: 'escort', style: 'force', text: 'Take an escort job through the marsh', hint: 'Five stones. Sometimes the people you escort are the bait.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (chance(s, 0.45)) { say(s, 'On the third day, in the reeds, three men stand up out of the water.'); startFight(s, 'marshBandit', cultivatorStats(Math.max(1, layerOf(s) + randInt(s, -1, 2)))); return; }
      say(s, 'Ten days through the reeds with a nervous pill merchant. Nothing happens. You are paid five stones and a look of surprise.'); s.char.stones += 5; back(s);
    } },
    { id: 'hunt', style: 'force', text: 'Hunt the thing in the east channel (the board offers 10 stones)', hint: 'Three hunters went before you. The board still offers 10 stones.', run: s => { pass(s, 1); if (s.dead) return; say(s, 'The east channel is quiet in the way places are quiet when something big lives there.'); startFight(s, 'marshBeast'); } },
    { id: 'cave', style: 'bargain', text: s => `Rent a cave over a thin spirit vein and breathe (a season, 2 ${st(s)})`, show: s => !!s.char.manual && s.char.roots.kind !== 'none' && isConfirmed(s, 'cult.qi'),
      req: s => s.char.stones < 2 ? `Requires: 2 ${st(s)}` : null, hint: 'Better air than any town. The landlord has a key too.', run: s => {
        s.char.stones -= 2;
        say(s, 'A hole in the bank above a thin vein. The air tastes faintly of iron and something sweet.');
        cultivate(s, 3, monthlyGain(s) * 3 * 2.4); addTaint(s, 0.6); if (s.dead) return;
        if (chance(s, 0.1)) { say(s, 'When you come out, your bundle has been gone through. The landlord shrugs. "Marsh."'); s.char.coins = Math.floor(s.char.coins / 2); }
        back(s, 0.35);
      } },
    { id: 'vein', style: 'bargain', text: s => `Lease a thin spirit vein for good (40 ${st(s)})`, show: s => !s.flags.rentedVein && s.char.realm !== 'qi' && s.char.realm !== 'mortal',
      req: s => s.char.stones < 40 ? 'Requires: 40' : null, hint: 'Enough air to fold a foundation into something smaller. The landlord will want more, later.',
      run: s => { s.char.stones -= 40; s.flags.rentedVein = true; say(s, 'A cave in the bank above a vein thin as a hair, but a vein. The landlord gives you a key, and keeps one.'); back(s, 0); } },
    ...breathActions(['You breathe on a stilt-house porch above grey water. The air is a little richer here than in any town.', 'You breathe in a rented corner. Through the wall, two people are counting stones.'], 'Three months. The air is thin, but less thin than a village.'),
    { id: 'listen', style: 'observe', text: 'Drink at the stilt-house and listen', run: s => {
      const lines = [
        { t: '"Never buy anything big at the market," an old woman says. "Buy it, then live outside the gate for ten years. That\'s the real price."', k: 'danger.marsh_gate' },
        { t: '"A Foundation Pill went at the last auction for two hundred stones," a man says. "The buyer got as far as the second bridge."', k: 'item.foundation_pill' },
        { t: '"How many fires?" a woman asks a young man in a fine robe. "Two," he says, and everyone at the table goes quiet with envy.', k: 'cult.life_fires' },
        { t: '"The white pills from the south stall wash the ash out of you," a pedlar says. "Ask anyone. Ask her." The woman he points at has grey eyes.', k: 'item.purge_pill' },
        { t: '"The valley in the west opens every thirty years," a scarred man says. "I went down at fourteen. Came up with this." He shows you his hand. Two fingers.', k: 'place.sunken_ruins' },
        { t: '"Tier Nine," a traveller from the east says, about this country, and laughs, and does not explain.', k: 'world.nation_tiers' },
      ].filter(l => !isConfirmed(s, l.k));
      const l = pick(s, lines.length ? lines : [{ t: 'Tonight there is only dice, and a fight that stops at the gate.', k: '' }]);
      say(s, l.t); if (l.k) learnHere(s, l.k, 'overheard', { npcId: `marsh:${l.k}` });
      pass(s, 1); back(s, 0.35);
    } },
    { id: 'ruins', style: 'force', text: 'Go west to the valley where the ruins are open', show: s => ruinsOpen(s) && s.flags.ruinsToken === s.flags.ruinsOpenings && s.char.realm === 'qi', hint: 'Seven in ten die.', run: s => goto(s, 'ru.gate') },
    { id: 'riverfork', to: 'riverfork', style: 'withdraw', text: 'Leave for Riverfork', run: s => { say(s, 'You go out of the gate quickly, and keep going.'); pass(s, 1); if (s.dead) return; s.location = 'riverfork'; learnHere(s, 'place.riverfork', 'observation'); after(s, 'riverfork', 0.2); } },
    { id: 'home', to: 'village', style: 'withdraw', text: 'Go back home', show: s => !s.world.villageBurned, run: s => { pass(s, 1); if (s.dead) return; s.location = s.char.birthplace === 'Qingli County' ? 'county' : 'village'; after(s, 'village', 0.2); } },
    { id: 'rest', text: 'Rest', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'You rent a hammock and sleep with your hand on your bundle.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); back(s, 0.1); } },
  ],
});

defineScene({
  id: 'bm.trip',
  choices: () => [
    { id: 'shop', style: 'bargain', text: 'Walk the stalls', run: s => goto(s, 'bm.shop') },
    { id: 'sell', style: 'bargain', text: s => `Sell your herbs (for ${st(s)})`, show: s => s.char.herbs.length > 0, run: s => { sellHerbs(s); goto(s, 'bm.trip'); } },
    { id: 'listen', style: 'observe', text: 'Listen at the stilt-house', run: s => { say(s, '"Never buy anything big at the market," an old woman says. "Buy it, then live outside the gate for ten years."'); learnHere(s, 'danger.marsh_gate', 'overheard', { npcId: 'marsh:oldwoman' }); goto(s, 'bm.trip'); } },
    { id: 'back', style: 'withdraw', text: 'Go back to the sect', run: s => leaveGate(s) },
  ],
});

function sellHerbs(s: GameState) {
  const total = s.char.herbs.reduce((n, h) => n + h.value, 0);
  const stones = Math.max(1, Math.round(total / 30));
  s.char.stones += stones; s.char.herbs = [];
  say(s, `A woman with ink-stained fingers weighs your roots in her palm and pays in ${st(s)}: ${stones}. She does not haggle. That means you sold too cheap.`);
  learnHere(s, 'item.spirit_stone', 'trade', { npcId: 'marsh:herbwoman' });
}

/** Leaving with something worth killing for: someone is waiting outside the gate. */
function leaveGate(s: GameState) {
  const worth = (s.char.pills.foundation || 0) * 10 + s.char.stones / 10 + (s.flags.boughtBig ? 3 : 0);
  delete s.flags.boughtBig;
  if (worth >= 3 && !(art(s, 'hide') && chance(s, 0.7))) { goto(s, 'bm.followed'); return; }
  if (s.sect) { say(s, 'You go back the long way, and change into your robe a day from the mountain.'); home(s); return; }
  back(s, 0.2);
}

defineScene({
  id: 'bm.shop',
  enter: s => say(s, `Stalls on stilts, lamps on poles, prices chalked in ${st(s)}. Nobody gives their name. Everybody looks at your hands to see how much you can pay.`),
  choices: () => [
    buy('vein', 25, 'A pill "for the wall"'),
    buy('purge', 40, 'A white pill that "washes the ash out"'),
    buyArt('ironHide', 30), buyArt('hiddenBreath', 60),
    { id: 'page', style: 'bargain', text: 'A grey breathing page (120 copper)', show: s => !s.char.manual, req: s => s.char.coins < 120 ? 'Requires: 120 copper' : null,
      hint: 'Mortals buy them. Mortals mostly waste them.', run: s => {
        coins(s, -120);
        if (s.char.roots.kind === 'none') { say(s, 'You breathe the way the arrows go for a month. Nothing comes. The stall-keeper shrugs when you come back. "It works," he says. "Not for you."'); goto(s, 'bm.shop'); return; }
        s.char.manual = 'marshBreath'; say(s, 'On the fourth night, something cold follows your breath in.', 'warm'); learnHere(s, 'world.cultivators', 'book', { itemId: 'marsh-page' }); chronicle(s, 'Bought a breathing page at Black Marsh Market.'); goto(s, 'bm.shop');
      } },
    buyTalisman('fire', 10), buyTalisman('shield', 12), buyTalisman('escape', 28), buyTalisman('swordSeal', 90), buyTalisman('sound', 3),
    swarmJar,
    { id: 'egg', style: 'bargain', text: 'A grey egg, warm, "a hawk, the seller swears" (50)', show: s => roomForPet(s) && typeof s.flags.beastEgg !== 'number' && layerOf(s) >= 1,
      req: s => s.char.stones < 50 ? 'Requires: 50' : null, hint: 'Keep it against your skin. If it hatches, it is yours.',
      run: s => { s.char.stones -= 50; s.flags.beastEgg = 0; if (chance(s, 0.4)) s.flags.eggDud = true; say(s, 'The seller wraps it in straw and will not meet your eyes.'); goto(s, 'bm.shop'); } },
    { id: 'token', style: 'bargain', text: 'A bronze token: "for the valley in the west" (15)', show: s => ruinsOpen(s) && s.char.realm === 'qi' && s.flags.ruinsToken !== s.flags.ruinsOpenings,
      req: s => s.char.stones < 15 ? 'Requires: 15' : null, hint: 'Entry to the ruins. Seven in ten die.',
      run: s => { s.char.stones -= 15; s.flags.ruinsToken = s.flags.ruinsOpenings; say(s, 'The token is warm and has a number on it that is not yours. Its owner, the seller says, "will not be needing it".'); learnHere(s, 'place.sunken_ruins', 'trade', { npcId: 'marsh:token' }); goto(s, 'bm.shop'); } },
    { id: 'done', style: 'withdraw', text: 'Leave the stalls', run: s => (s.sect ? goto(s, 'bm.trip') : leaveGate(s)) },
  ],
});
function buy(id: string, price: number, unknown: string): ChoiceDef {
  return {
    id: `buy-${id}`, style: 'bargain', text: s => `${isConfirmed(s, PILLS[id].know) ? PILLS[id].name : unknown} (${price})`,
    req: s => s.char.stones < price ? `Requires: ${price}` : null,
    run: s => { s.char.stones -= price; s.char.pills[id] = (s.char.pills[id] || 0) + 1; say(s, `You pay ${price}. The stall-keeper wraps it in old paper and watches you put it away.`); learnHere(s, PILLS[id].know, 'trade', { npcId: 'marsh:stall' }); goto(s, 'bm.shop'); },
  };
}
function buyTalisman(id: string, price: number): ChoiceDef {
  return {
    id: `tal-${id}`, style: 'bargain', text: `${cap(withArticle(TALISMANS[id].name))} (${price})`, show: s => layerOf(s) >= 1,
    req: s => s.char.stones < price ? `Requires: ${price}` : null, hint: 'Some of the paper in this market is only paper.',
    run: s => {
      s.char.stones -= price; s.char.talismans[id] = (s.char.talismans[id] || 0) + 1;
      if (chance(s, 0.25)) { const f = (s.flags.fakeTal ??= {}); f[id] = (f[id] || 0) + 1; }
      say(s, 'Red characters on yellow paper. It looks like every other one on the stall.'); goto(s, 'bm.shop');
    },
  };
}
function buyArt(id: string, price: number): ChoiceDef {
  return {
    id: `art-${id}`, style: 'bargain', text: `A jade slip: ${ARTS[id].name} (${price})`, show: s => !s.char.arts.includes(id) && !s.char.scrolls.includes(id) && layerOf(s) >= 1,
    req: s => s.char.stones < price ? `Requires: ${price}` : null,
    run: s => { s.char.stones -= price; giveArt(s, id, 'You press the slip to your forehead and the words go in.'); goto(s, 'bm.shop'); },
  };
}

defineScene({
  id: 'bm.followed',
  enter: s => say(s, 'Ten steps outside the gate you hear it: nothing. The frogs have stopped. Somebody is standing very still in the reeds on either side of the causeway.'),
  choices: () => [
    { id: 'run', style: 'withdraw', text: 'Run for the second bridge', run: s => {
      if (check(s, stat(s, 'sense') + s.char.martial / 3 + layerOf(s) * 2 + art(s, 'flee') * 100, 65)) { say(s, 'You run before they move. Feet splash behind you, then stop at the bridge. Whoever they were, they were not paid enough to chase you into the open.'); learnHere(s, 'danger.marsh_gate', 'experience'); finishTrip(s); return; }
      say(s, 'They are faster.'); startFight(s, 'gateAmbush', { ...cultivatorStats(layerOf(s) + randInt(s, 1, 3)) });
    } },
    { id: 'back', style: 'observe', text: 'Walk back inside the gate and wait', hint: 'They can wait longer than you.', run: s => {
      pass(s, 1); if (s.dead) return;
      say(s, 'You wait a month inside the gate. On the thirtieth night a barge leaves for Riverfork and you go with it, lying under the cargo. You never see who was waiting.');
      learnHere(s, 'danger.marsh_gate', 'experience'); s.char.stones = Math.max(0, s.char.stones - 4); finishTrip(s);
    } },
    { id: 'fight', style: 'force', text: 'Call them out', run: s => startFight(s, 'gateAmbush', { ...cultivatorStats(layerOf(s) + randInt(s, 1, 3)) }) },
  ],
});
function finishTrip(s: GameState) {
  if (s.sect) { home(s); return; }
  if (s.location === 'blackmarsh') { s.location = 'riverfork'; }
  after(s, s.location, 0.1);
}

// ---------- the market's own events ----------
defineEvent({ id: 'bmGate', scene: 'bm.gate', pool: 'blackmarsh', weight: 3, cooldown: 12 });
defineScene({
  id: 'bm.gate',
  enter: s => say(s, 'A young man in a good robe walks out of the gate with a parcel under his arm. Ten steps later he is lying face down in the shallows, and the parcel is gone, and so are the two people who were mending a net nearby. Inside the gate, nobody looks up.'),
  choices: () => [
    { id: 'search', style: 'ruthless', text: 'Go out and search the body before anyone else does', run: s => {
      if (chance(s, 0.6)) { const n = randInt(s, 2, 6); s.char.stones += n; s.char.karma += 0.5; say(s, `They missed his boot. ${stonesText(s, n)} in it. You walk back inside the gate with them.`); }
      else { say(s, 'Someone else had the same idea. He is already there, and he is not alone.'); startFight(s, 'marshBandit', cultivatorStats(Math.max(1, layerOf(s) + 1))); return; }
      learnHere(s, 'danger.marsh_gate', 'observation'); back(s, 0);
    } },
    { id: 'watch', style: 'observe', text: 'Watch who comes for the body', run: s => { say(s, 'Nobody comes. The marsh takes it by morning. You remember the faces of the two net-menders.'); learnHere(s, 'danger.marsh_gate', 'observation'); back(s, 0); } },
  ],
});

defineEvent({ id: 'bmFake', scene: 'bm.fake', pool: 'blackmarsh', weight: 2, once: true, cond: s => s.char.realm === 'qi' && layerOf(s) >= 6 });
defineScene({
  id: 'bm.fake',
  enter: s => say(s, 'A thin man with very clean hands catches your sleeve. He opens a small jade box just enough for you to see the pill inside: round, golden, faintly warm. "Foundation," he whispers. "Thirty stones. My master died. I need to leave tonight."'),
  choices: () => [
    { id: 'buy', style: 'bargain', text: 'Pay him thirty', req: s => s.char.stones < 30 ? 'Requires: 30' : null, run: s => {
      s.char.stones -= 30;
      say(s, 'In your room you open the box properly. The pill is a ball of rice flour rolled in gold leaf. It is a very good fake. The man is gone from the market before you get back to the stall.');
      learnHere(s, 'danger.pedlars', 'experience'); learnHere(s, 'item.foundation_pill', 'conversation', { npcId: 'marsh:fake' }); back(s, 0);
    } },
    { id: 'smell', style: 'observe', text: 'Ask to hold it', run: s => {
      if (check(s, stat(s, 'sense'), 50)) say(s, 'You hold it under your nose. Rice and glue. He snatches it back and is gone before you can say so.');
      else say(s, 'It smells of something. You can\'t tell what. He snatches it back. "Thirty," he says, "or nothing." You choose nothing.');
      learnHere(s, 'danger.pedlars', 'observation'); back(s, 0);
    } },
    { id: 'no', style: 'withdraw', text: 'Pull your sleeve free', run: s => { say(s, 'He lets go at once, and catches the next sleeve.'); back(s, 0); } },
  ],
});

defineEvent({ id: 'bmAuction', scene: 'bm.auction', pool: 'blackmarsh', weight: 2, cooldown: 36, cond: s => s.char.realm === 'qi' && layerOf(s) >= 9 });
defineScene({
  id: 'bm.auction',
  enter: s => say(s, 'A bell on the main platform. An auction, the first in three years. The last lot is brought out under a cloth, and when the cloth comes off, the whole crowd breathes in at once. A jade box. "Foundation," the auctioneer says. "One. Bidding starts at a hundred."', 'narr', 'auction'),
  choices: () => [
    bid(110, 0.2), bid(160, 0.5), bid(230, 0.85),
    { id: 'watch', style: 'observe', text: 'Watch who wins it, and who follows them out', run: s => {
      say(s, 'A woman in a plain robe wins it at two hundred and ten. She leaves by the main gate. Three people at different tables stand up, not together, and leave a little after her.');
      learnHere(s, 'danger.marsh_gate', 'observation'); learnHere(s, 'item.foundation_pill', 'observation'); back(s, 0);
    } },
  ],
});
function bid(n: number, p: number): ChoiceDef {
  return {
    id: `bid${n}`, style: 'bargain', text: `Bid ${n}`, req: s => s.char.stones < n ? `Requires: ${n}` : null, hint: 'Everyone in the room will see who wins.',
    run: s => {
      if (!chance(s, p)) { say(s, `Someone at the back says ${n + 20} without looking up. Then ${n + 60}. You stop.`); back(s, 0); return; }
      s.char.stones -= n; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; s.flags.boughtBig = true;
      say(s, 'The hammer comes down. The jade box is in your hands. Every head in the room turns to look at your face, and memorise it.');
      learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'marsh:auction' }); chronicle(s, `Bought a Foundation Pill at the Black Marsh auction for ${n} stones.`);
      leaveGate(s);
    },
  };
}

defineEvent({ id: 'bmDeserter', scene: 'bm.deserter', pool: 'blackmarsh', weight: 3, once: true, cond: s => !!s.flags.deserter });
defineScene({
  id: 'bm.deserter',
  enter: s => say(s, 'A man at the next table looks at you for a long time, then smiles. "I know your face," he says. "From the mountain. They pay for faces like yours."'),
  choices: () => [
    { id: 'pay', style: 'bargain', text: s => `Pay him to forget (10 ${st(s)})`, req: s => s.char.stones < 10 ? 'Requires: 10' : null, run: s => { s.char.stones -= 10; say(s, 'He forgets. For now. He has a good memory for faces, he says, and a bad one for prices.'); back(s, 0); } },
    { id: 'outside', style: 'ruthless', text: 'Invite him outside the gate', run: s => { say(s, 'He comes, smiling. He thinks you are weaker than he is.'); startFight(s, 'marshBandit', { ...cultivatorStats(Math.max(1, layerOf(s))), name: 'the man who knew your face' }); } },
    { id: 'leave', style: 'withdraw', text: 'Leave the market tonight', run: s => { say(s, 'You leave by barge before dawn.'); s.location = 'riverfork'; pass(s, 1); if (s.dead) return; after(s, 'riverfork', 0); } },
  ],
});

// ---------- marsh fights ----------
defineFoe({
  id: 'marshBeast', img: 'fight-marshbeast', name: 'the thing in the east channel', kind: 'beast', power: 95, hp: 90, speed: 55, lethal: true, human: false, fleesAt: 0.2,
  trick: 'Throw a lantern into the reeds behind it', deathCause: 'Dragged under in the east channel of Black Marsh',
  hits: ['A tail as thick as a man comes out of the water and breaks you in half, nearly.', 'It drags you under. Grey water, a mouth, the light very far away.', 'Its jaws close on your leg and shake.'],
  misses: ['The water heaves where you were.', 'It surfaces, sinks, and is somewhere else.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled') { s.char.stones += how === 'won' ? 10 : 4; say(s, how === 'won' ? 'It floats up belly-white at dawn. The board pays ten stones and does not ask how.' : 'It sinks away bleeding. The board pays four stones "for the blood".'); if (how === 'won') chronicle(s, 'Killed the thing in the east channel of Black Marsh.'); }
    else say(s, 'You crawl out on the far bank and lie in the reeds until your heart slows down. The board does not pay for running.');
    back(s, 0);
  },
});
defineFoe({
  id: 'marshBandit', name: 'the men in the reeds', kind: 'cultivator', power: 60, hp: 55, speed: 52, layer: 2, lethal: true, human: true, talk: 'plead', fleesAt: 0.25,
  trick: 'Kick marsh water into their eyes', deathCause: 'Killed in the reeds of Black Marsh', avenger: 'the rest of their crew',
  hits: ['A blade made of water cuts you along the ribs.', 'They hit you from two sides at once.', 'Something cold goes into your shoulder and stays there.'],
  misses: ['You slip in the mud and their strike passes over you.', 'The reeds take the blow meant for you.'],
  end: (s, how) => {
    if (how === 'killed' || how === 'robbed' || how === 'won') { const n = randInt(s, 2, 8); s.char.stones += n; say(s, `They carried ${n} stones between them. You take them. Somebody will be taking yours one day.`); }
    else if (how === 'talked') say(s, 'They take everything and leave you standing in the water.');
    else if (how === 'spared' || how === 'foeFled') say(s, 'They go back into the reeds. They know your face now.');
    else say(s, 'You run, and the reeds close behind you.');
    back(s, 0);
  },
});
defineFoe({
  id: 'gateAmbush', name: 'the people in the reeds', kind: 'cultivator', power: 80, hp: 70, speed: 64, layer: 4, lethal: true, human: true, talk: 'plead', fleesAt: 0.2,
  trick: 'Throw what you bought into the water and run the other way', deathCause: 'Killed ten steps outside the Black Marsh gate', avenger: 'the one who paid them',
  hits: ['Something thin goes around your throat from behind.', 'Two of them hit you together, and the causeway comes up.', 'A blade of grey light opens your arm.'],
  misses: ['You duck under the wire.', 'You step back off the causeway and their blow hits planks.'],
  end: (s, how) => {
    learnHere(s, 'danger.marsh_gate', 'experience');
    if (how === 'talked') say(s, 'They take everything you carry, the jade box first. Then they let you walk away, because it is cheaper.');
    else if (how === 'killed' || how === 'robbed' || how === 'won') { const n = randInt(s, 3, 12); s.char.stones += n; say(s, `They had been waiting a long time; their purses are fat from other people. ${n} stones.`); }
    else if (how === 'fled') say(s, 'You get away with your life and most of what you carried.');
    else say(s, 'They let you go. You will not use this gate again.');
    finishTrip(s);
  },
});

