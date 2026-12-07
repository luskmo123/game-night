// MORTAL CAREERS: physician, caravan escort, merchant, hunter, official. A life without qi is still a life,
// and every one of these trades runs into cultivators sooner or later: as patients, cargo, customers, prey
// or masters. Most of them open a side door into cultivation; all of them open doors into trouble.
import { roomForPet } from '../pets';
import { stonesText, knowsStones } from '../../engine/words';
import { defineScene, goto, check, bump, coins, hurt, remember, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, chance, randInt, rand } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, canEstablish } from '../../engine/cultivation';
import { learnHere, knows } from '../../engine/knowledge';
import { startFight, defineFoe } from '../../engine/combat';
import { defineCareer, career, rankOf, startCareer, gainXp, riseAction, alive } from '../careers';
import { person, giveManual } from './sect-common';
import { stonesWord } from './foundation';
import { after } from './flow';

const back = (s: GameState, p = 0.25) => after(s, s.location === 'county' ? 'village' : s.location, p);
const free = (s: GameState) => !s.sect && !s.combat;

// ================= PHYSICIAN =================
defineCareer({ id: 'physician', name: 'physician', ranks: ['herb-runner', 'apprentice healer', 'village doctor', 'county physician', 'famed physician'], need: [6, 14, 28, 50],
  rise: s => s.char.learning + stat(s, 'comprehension') / 2, places: ['village', 'county', 'riverfork', 'capital'],
  riseText: r => r === 'famed physician' ? 'People come from three counties to sit outside your door. Some of them are carried. Some of them are not people you would want to refuse.' : `They call you "${r}" now, and mean it.` });
defineEvent({ id: 'crTan', scene: 'cr.tan', pool: 'village', weight: 4, once: true, cond: s => free(s) && ageYears(s) >= 11 && !career(s, 'physician') });
defineScene({
  id: 'cr.tan',
  enter: s => { person(s, 'tan', 'Granny Tan', 'female', 71, 'herb-woman', 'sharp', 80, 'village'); say(s, 'Granny Tan, who sets bones and pulls teeth for the whole reed country, has fallen on the dike and cracked her hip. She sends for you, of all people. "You have quick legs and no money," she says. "Fetch what I tell you and I will teach you which root kills and which one doesn\'t."', 'narr', 'npc-tan'); },
  choices: () => [
    { id: 'yes', style: 'mercy', text: 'Fetch for her', run: s => { startCareer(s, 'physician'); remember(s, s.npcs.tan, 'came when I called', 10); say(s, 'She makes you repeat every name twice. By the end of the month you know nine roots that kill.'); s.char.learning = Math.min(100, s.char.learning + 2); pass(s, 1); if (s.dead) return; back(s, 0); } },
    { id: 'no', style: 'withdraw', text: 'Say you are busy', run: s => { say(s, 'She looks at you for a long time. "Busy," she says. Somebody else\'s child runs her errands after that.'); back(s, 0); } },
  ],
});
const PHYSICIAN: ChoiceDef[] = [
  { id: 'heal', text: s => rankOf(s, 'physician') === 0 ? 'Run herbs for the healer (a month)' : 'See patients (a month)', show: s => !!career(s, 'physician') && CAREER_PLACES.physician.includes(s.location) && free(s),
    hint: 'Fevers, bones, babies, and the ones you cannot save.', run: s => {
      const r = rankOf(s, 'physician');
      say(s, pick(s, r === 0 ? ['You fetch willow bark, river moss and a root that must be dug at night, and learn what each one tastes like, and which ones you must never taste.', 'You hold a man down while a bone goes back in. He forgives you afterwards. You do not forgive yourself so quickly.']
        : ['A child with a fever that will not break. On the third night it breaks.', 'A farmer\'s hand, crushed under a cart. You save three fingers. He thanks you for the three.', 'An old woman who only wants someone to listen to her chest. You listen for an hour.', 'A boy who drank from the grey marsh. You cannot save him. His mother pays you anyway.']));
      coins(s, randInt(s, 2, 4) + r * randInt(s, 3, 6)); gainXp(s, 'physician', 2); if (chance(s, 0.3)) s.char.learning = Math.min(100, s.char.learning + 1);
      if (s.char.herbs.length && r >= 1 && chance(s, 0.4)) { const h = s.char.herbs.shift()!; coins(s, Math.round(h.value * 0.6)); say(s, `Your ${h.name} goes into a rich man's soup. He pays well for it.`); }
      pass(s, 1); if (s.dead) return; back(s);
    } },
  riseAction('physician', s => back(s, 0)),
];
defineEvent({ id: 'crWounded', scene: 'cr.wounded', pool: 'village', weight: 3, once: true, cond: s => rankOf(s, 'physician') >= 1 && free(s) });
defineEvent({ id: 'crWoundedRf', scene: 'cr.wounded', pool: 'riverfork', weight: 3, once: true, cond: s => rankOf(s, 'physician') >= 1 && free(s) });
defineScene({
  id: 'cr.wounded',
  enter: s => say(s, 'At night someone knocks with the side of a fist. A man in a torn grey robe, white as paper, with a hole in his side you can see the floor through. "Close it," he says. "Ask nothing. I can pay."', 'narr', 'stranger'),
  choices: () => [
    { id: 'heal', style: 'mercy', text: 'Close the wound', run: s => {
      if (check(s, s.char.learning + rankOf(s, 'physician') * 10, 60)) {
        say(s, 'You sew for four hours. He does not make a sound. At dawn he stands, looks at your hands, and then at you, as if measuring something.');
        if (s.char.roots.kind !== 'none' && !s.char.manual) giveManual(s, 'hermitBreath', 'Before he goes, he puts his palm flat on your back. "You have something," he says. "Breathe like this. Don\'t tell anyone who taught you."');
        else { s.char.stones += 5; say(s, `He leaves ${stonesText(s, 5)} on the table. ${knowsStones(s) ? '' : 'You do not know what they are. You know they are worth more than the house.'}`); }
        gainXp(s, 'physician', 5); learnHere(s, 'world.cultivators', 'observation');
      } else { say(s, 'You cannot close it. He dies on your table before dawn, cursing someone whose name you do not know. In the morning two people in grey come and ask if anyone passed this way. You say no. They do not believe you, and they leave anyway.', 'death'); learnHere(s, 'world.cultivators', 'observation'); }
      back(s, 0);
    } },
    { id: 'refuse', style: 'withdraw', text: 'Keep the door shut', run: s => { say(s, 'The knocking stops. In the morning there is blood on the step, and no body. You never learn where it went.'); back(s, 0); } },
  ],
});
defineEvent({ id: 'crPlague', scene: 'cr.plague', pool: 'riverfork', weight: 2, cooldown: 120, cond: s => rankOf(s, 'physician') >= 2 && free(s) });
defineEvent({ id: 'crPlagueV', scene: 'cr.plague', pool: 'village', weight: 2, cooldown: 120, cond: s => rankOf(s, 'physician') >= 2 && free(s) });
defineScene({
  id: 'cr.plague',
  enter: s => say(s, 'The sweating sickness comes up the river. People die in three days, then in two. Everyone who can leave is leaving. The ones who cannot leave are looking at you.', 'narr', 'plague'),
  choices: () => [
    { id: 'stay', style: 'mercy', text: 'Stay and treat them', hint: 'You may catch it. Doctors do.', run: s => {
      pass(s, 3); if (s.dead) return;
      if (chance(s, 0.25)) { say(s, 'You catch it in the second month.'); if (hurt(s, randInt(s, 20, 45), 'Died of the sweating sickness, treating others')) return; }
      say(s, 'You save some. You lose more. When it is over, people cross the street to bow to you, and you cannot remember most of their faces.', 'warm'); gainXp(s, 'physician', 10); bump(s, 'daoHeart', 4); s.char.karma = Math.max(0, s.char.karma - 1); chronicle(s, 'Stayed through the sweating sickness and treated the sick.'); back(s, 0);
    } },
    { id: 'sell', style: 'ruthless', text: 'Sell your cures to whoever pays most', run: s => { pass(s, 3); if (s.dead) return; coins(s, randInt(s, 150, 300)); s.char.karma += 1.5; say(s, 'The rich live. You are rich now too. The poor die in the order you would expect.'); back(s, 0); } },
    { id: 'flee', style: 'withdraw', text: 'Leave with everyone else', run: s => { say(s, 'You leave. Nobody blames you out loud.'); bump(s, 'daoHeart', -2); back(s, 0); } },
  ],
});
defineEvent({ id: 'crPoison', scene: 'cr.poison', pool: 'riverfork', weight: 2, once: true, cond: s => rankOf(s, 'physician') >= 2 && free(s) });
defineScene({
  id: 'cr.poison',
  enter: s => say(s, 'The magistrate\'s wife comes herself, with her face covered. She puts two hundred copper on your table. "My husband\'s heart is weak," she says. "Something to help it stop, gently. Nobody would ever ask a doctor."'),
  choices: () => [
    { id: 'yes', style: 'ruthless', text: 'Mix it for her', run: s => { coins(s, 200); s.char.karma += 3; say(s, 'The magistrate dies in his sleep a month later. The funeral is very grand. She nods to you across the street, once, and never again.', 'death'); chronicle(s, 'Poisoned the magistrate of Riverfork for his wife.'); back(s, 0); } },
    { id: 'no', style: 'mercy', text: 'Push the money back', run: s => { say(s, 'She takes it back without a word. A week later your licence is questioned, and your rent goes up, and nobody will say why.'); coins(s, -30); back(s, 0); } },
    { id: 'tell', style: 'plain', text: 'Take her money, and warn the magistrate', hint: 'Both of them will remember.', run: s => { coins(s, 200); say(s, 'The magistrate thanks you, pays you, and has his wife sent to her family. Then he has your house searched, because a man who warns once will talk once.'); coins(s, 80); s.char.coins = Math.max(0, s.char.coins - 150); back(s, 0); } },
  ],
});

// ================= CARAVAN ESCORT =================
defineCareer({ onRise: (s, r) => { if (r === 1) s.char.items.push('The agency\'s better knife'); }, id: 'escort', name: 'escort', ranks: ['porter', 'caravan guard', 'escort captain', 'agency master'], need: [5, 14, 30],
  rise: s => s.char.martial + stat(s, 'daoHeart') / 3, places: ['riverfork', 'capital'],
  riseText: r => r === 'agency master' ? 'You hang your own banner over a gate in Riverfork: an iron fist on black. Men who used to carry your water now ask you for work.' : `"${r[0].toUpperCase()}${r.slice(1)}," the agency master says, and gives you a better knife.` });
const ESCORT: ChoiceDef[] = [
  { id: 'agency', style: 'force', text: 'Sign on with the Iron Banner escort agency', show: s => !career(s, 'escort') && s.location === 'riverfork' && free(s) && ageYears(s) >= 15 && s.char.martial >= 20,
    hint: 'Caravans need people who can carry, and people who can fight. You start as the first kind.', run: s => { startCareer(s, 'escort'); say(s, 'The agency master looks at your arms and your feet. "Porter," he says. "If you live a year, we will talk."', 'narr', 'caravan'); back(s, 0); } },
  { id: 'escort', style: 'force', text: 'Guard a caravan on the roads (a season)', show: s => !!career(s, 'escort') && CAREER_PLACES.escort.includes(s.location) && free(s), hint: 'Pay, scars, and whatever is in the boxes.', run: s => {
    const r = rankOf(s, 'escort'); pass(s, 3); if (s.dead) return;
    const roll = rand(s);
    if (roll < 0.22) { say(s, 'On the fourth day, in a cut between hills, men come down out of the trees with hooks and axes.'); startFight(s, 'roadBandits', { power: 26 + r * 14, hp: 45 + r * 12, data: { pay: 20 + r * 25 } }); return; }
    if (roll < 0.32 && r >= 1) { goto(s, 'cr.cargo'); return; }
    if (roll < 0.40) { say(s, 'Halfway to the capital a man in grey steps out onto the road, takes one box off the third cart, and walks away with it. Nobody draws. The agency master writes "lost to weather" in the book.'); learnHere(s, 'danger.realm_gap', 'observation'); }
    else say(s, pick(s, ['Three weeks of dust, rain and bad food. Nobody dies. The pay is good.', 'A salt caravan to the capital and back. You learn which inns poison the wine.', 'You walk beside a silk cart for six hundred li. You never see what is inside the silk.']));
    coins(s, 18 + r * randInt(s, 15, 30)); gainXp(s, 'escort', 2); s.char.martial = Math.min(100, s.char.martial + 1);
    back(s, 0.2);
  } },
  riseAction('escort', s => back(s, 0)),
];
defineFoe({
  id: 'roadBandits', name: 'the men from the trees', kind: 'mortal', power: 30, hp: 50, speed: 32, lethal: true, human: true, talk: 'bribe', bribe: 40, fleesAt: 0.3,
  trick: 'Cut the traces and drive the horses into them', deathCause: 'Killed by bandits on the caravan road',
  hits: ['A hook catches your arm and pulls.', 'An axe handle in the ribs.', 'Someone behind you, with a club.'],
  misses: ['You get the cart between you.', 'He slips in the mud.'],
  end: (s, how, data) => {
    if (how === 'fled') say(s, 'You run. The caravan is lost. The agency docks your pay for the horses.');
    else if (how === 'talked') say(s, 'You pay them from the agency\'s purse. The master is not pleased, but he is alive.');
    else { coins(s, data?.pay || 20); gainXp(s, 'escort', 4); say(s, 'The ones who can still run, run. The caravan goes on. The master pays you double, and looks at you differently.'); }
    back(s, 0);
  },
});
defineScene({
  id: 'cr.cargo',
  enter: s => say(s, 'One of the carts carries a long box, nailed shut, paid for in advance by someone nobody met. On the sixth night, from inside the box, something knocks. Three times. Then a voice, a girl\'s: "Please."', 'narr', 'cargo'),
  choices: () => [
    { id: 'open', style: 'mercy', text: 'Pry it open', hint: 'The contract says never.', run: s => {
      if (chance(s, 0.6)) { say(s, 'A girl of about twelve, bound, with a sect mark painted on her forehead in red. Sold. You cut her free and point her at the hills. In the morning the box is empty and the master pretends the box was always empty. Neither of you says anything.', 'warm'); bump(s, 'daoHeart', 4); s.char.karma = Math.max(0, s.char.karma - 1); chronicle(s, 'Let a girl out of a nailed box on the caravan road.'); }
      else { say(s, 'It is not a girl. It only sounds like one.', 'death'); startFight(s, 'boneWalker'); return; }
      back(s, 0);
    } },
    { id: 'no', style: 'withdraw', text: 'Sit with your back to it until dawn', run: s => { say(s, 'It knocks until dawn, then stops. At the capital, two people in red take the box away. You are paid extra. You spend it fast.'); coins(s, 30); bump(s, 'daoHeart', -2); back(s, 0); } },
  ],
});
defineEvent({ id: 'crAgency', scene: 'cr.agency', pool: 'riverfork', weight: 4, cooldown: 12, cond: s => rankOf(s, 'escort') >= 3 && free(s) });
defineScene({
  id: 'cr.agency',
  enter: s => {
    if (chance(s, 0.2)) { const n = randInt(s, 60, 160); coins(s, -n); say(s, `A caravan under your banner was taken in the hills. You pay the merchants ${n} copper, as the banner promises. Two of your men are not coming back. You pay their widows too.`); }
    else { const n = randInt(s, 80, 200); coins(s, n); say(s, `The year's accounts: ${n} copper after wages. Your banner is known on four roads now.`); }
  },
  choices: () => [{ id: 'go', text: 'Go on', run: s => back(s, 0) }],
});

// ================= MERCHANT =================
// Buy what is cheap here, carry it somewhere it is not. Prices move; roads have robbers.
export interface Good { id: string; name: string; cheapAt: string; base: number }
export const GOODS: Good[] = [
  { id: 'reed', name: 'reed mats', cheapAt: 'village', base: 6 },
  { id: 'salt', name: 'river salt', cheapAt: 'riverfork', base: 14 },
  { id: 'silk', name: 'capital silk', cheapAt: 'capital', base: 30 },
  { id: 'iron', name: 'Sunfall iron', cheapAt: 'sunfall', base: 40 },
  { id: 'wax', name: 'corpse wax', cheapAt: 'moling', base: 35 },
  { id: 'jade', name: 'Heng jade', cheapAt: 'heng', base: 90 },
  { id: 'grass', name: 'grey marsh grass', cheapAt: 'blackmarsh', base: 22 },
  { id: 'pearl', name: 'sea pearls', cheapAt: 'wuya', base: 60 },
];
const MARKETS = ['village', 'riverfork', 'capital', 'sunfall', 'moling', 'heng', 'blackmarsh', 'wuya'];
const CAP = [8, 20, 50, 120];
const local = (s: GameState) => GOODS.find(g => g.cheapAt === (s.location === 'county' ? 'village' : s.location));
const priceHere = (s: GameState, g: Good) => Math.max(1, Math.round(g.base * (g.cheapAt === s.location ? 0.6 : 1.2) * (0.85 + ((s.t * 7 + g.base) % 10) / 20)));
const pack = (s: GameState) => career(s, 'merchant')?.data as { good?: string; qty?: number; paid?: number; profit?: number } | undefined;
defineCareer({ id: 'merchant', name: 'merchant', ranks: ['peddler', 'stall-keeper', 'shop-owner', 'trading house'], need: [4, 12, 40], cost: [100, 600, 3000],
  rise: () => 100, places: MARKETS,
  riseText: r => r === 'trading house' ? 'Your name goes over a door on the river front in gold. Four towns owe you money. Two of them owe you favours, which is worse for them.' : r === 'shop-owner' ? 'A shop with a counter and a back room and a lock. You sleep in the back room, next to the lock.' : 'A stall of your own, under an awning, between the fish and the knives.' });
const MERCHANT: ChoiceDef[] = [
  { id: 'peddle', style: 'bargain', text: 'Buy a peddler\'s pack and a licence (50 copper)', show: s => !career(s, 'merchant') && s.location === 'riverfork' && free(s) && ageYears(s) >= 14,
    req: s => s.char.coins < 50 ? 'Requires: 50 copper' : null, hint: 'Buy cheap here, carry it where it is dear.', run: s => { coins(s, -50); startCareer(s, 'merchant'); say(s, 'A frame of bamboo and oiled cloth, and a stamped wooden tag that says you may sell in three counties. It is the heaviest thing you have ever carried, and it is empty.', 'narr', 'market'); back(s, 0); } },
  { id: 'buy', style: 'bargain', text: s => { const g = local(s)!; return `Fill your pack with ${g.name} (${priceHere(s, g)} copper each)`; },
    show: s => !!career(s, 'merchant') && !!local(s) && free(s) && !pack(s)?.qty, req: s => s.char.coins < priceHere(s, local(s)!) ? 'Not enough copper' : null, run: s => {
      const g = local(s)!, p = priceHere(s, g), n = Math.min(CAP[rankOf(s, 'merchant')], Math.floor(s.char.coins / p));
      coins(s, -n * p); Object.assign(pack(s)!, { good: g.id, qty: n, paid: n * p });
      say(s, `You buy ${n} lots of ${g.name} for ${n * p} copper. Now you have to carry them somewhere they are worth more.`); back(s, 0);
    } },
  { id: 'sellgoods', style: 'bargain', text: s => { const g = GOODS.find(x => x.id === pack(s)!.good)!; return `Sell your ${g.name} here (${priceHere(s, g)} copper each)`; },
    show: s => !!pack(s)?.qty && free(s) && MARKETS.includes(s.location === 'county' ? 'village' : s.location) && GOODS.find(x => x.id === pack(s)!.good)?.cheapAt !== s.location, run: s => {
      const k = pack(s)!, g = GOODS.find(x => x.id === k.good)!;
      let qty = k.qty!;
      if (rankOf(s, 'escort') < 1 && chance(s, 0.12)) { const lost = Math.ceil(qty / 2); qty -= lost; say(s, `On the road, men with their faces wrapped took ${lost} lots and your good shoes.`); }
      const got = qty * priceHere(s, g), profit = got - k.paid!;
      coins(s, got); k.qty = 0; k.profit = (k.profit || 0) + profit; gainXp(s, 'merchant', Math.max(0, Math.round(profit / 25)));
      say(s, profit > 0 ? `You sell for ${got} copper. ${profit} of it is yours to keep.` : `You sell for ${got} copper. You paid ${k.paid}. The market does not care what you paid.`);
      pass(s, 1); if (s.dead) return; back(s, 0.2);
    } },
  { id: 'jadebox', style: 'bargain', text: 'Have your agents find a jade box at the Black Marsh auctions (3000 copper)', show: s => rankOf(s, 'merchant') >= 3 && s.location === 'blackmarsh' && canEstablish(s) && free(s),
    req: s => s.char.coins < 3000 ? 'Requires: 3000 copper' : null, hint: 'Copper is nothing to cultivators. Enough copper, carried by enough people, is something.', run: s => {
      coins(s, -3000); s.char.pills.foundation = (s.char.pills.foundation || 0) + 1;
      say(s, 'It takes your agents a year and four bribes. The box arrives inside a sack of rice. Two of your agents do not come back; you do not ask what happened to them.'); learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'merchant:agents' });
      pass(s, 12, { quiet: true }); if (s.dead) return; back(s, 0);
    } },
  riseAction('merchant', s => back(s, 0)),
];
defineEvent({ id: 'crSilk', scene: 'cr.silk', pool: 'riverfork', weight: 3, once: true, cond: s => rankOf(s, 'merchant') >= 2 && free(s) });
defineScene({
  id: 'cr.silk',
  enter: s => say(s, 'A pleasant woman in black silk visits your shop. "We would like some of our goods to travel in your carts," she says. "Small boxes. You will never open them. You will be paid as if they were gold, because they are not."'),
  choices: () => [
    { id: 'yes', style: 'ruthless', text: 'Agree', run: s => { s.flags.silkPartner = true; coins(s, 300); s.char.karma += 1.5; say(s, 'The boxes are light. Every time one is delivered, someone in that town dies within a month. You stop reading the news.', 'death'); back(s, 0); } },
    { id: 'no', style: 'withdraw', text: 'Refuse, politely', run: s => { say(s, 'She smiles. Your warehouse burns that winter. Nobody saw anything.', 'death'); s.char.coins = Math.floor(s.char.coins * 0.6); back(s, 0); } },
  ],
});

// ================= HUNTER =================
defineCareer({ onRise: (s, r) => { if (r <= 2 && s.npcs.shan?.alive && !s.char.items.includes('Old Shan\'s arrow')) s.char.items.push('Old Shan\'s arrow'); }, id: 'hunter', name: 'hunter', ranks: ['trap-setter', 'hunter', 'tracker', 'beast-master'], need: [5, 14, 28],
  rise: s => stat(s, 'sense') + s.char.martial / 2, places: ['village', 'county'],
  riseText: (r, s) => r === 'beast-master' ? 'The animals in the hills know your smell now. Some of them get out of the way. Some of them come closer.' : alive(s, 'shan') ? `Old Shan gives you one of his arrows. That means "${r}".` : `The other hunters start calling you "${r}". Nobody gives you an arrow; the man who would have is dead.` });
defineEvent({ id: 'crShan', scene: 'cr.shan', pool: 'village', weight: 3, once: true, cond: s => free(s) && ageYears(s) >= 12 && !career(s, 'hunter') });
defineScene({
  id: 'cr.shan',
  enter: s => { person(s, 'shan', 'Old Shan', 'male', 64, 'hunter', 'silent', 75, 'village'); say(s, 'Old Shan, the hunter, who comes down from the hills twice a year with pelts and never says more than four words, stops at your door. "Need someone to carry," he says. That is five words. People in the village talk about it for a week.', 'narr', 'npc-shan'); },
  choices: () => [
    { id: 'yes', style: 'force', text: 'Carry for him', run: s => { startCareer(s, 'hunter'); remember(s, s.npcs.shan, 'carried for me', 8); say(s, 'He shows you snares, then deadfalls, then how to sit still for a whole day. The last one is the hardest.'); bump(s, 'sense', 1); pass(s, 1); if (s.dead) return; back(s, 0); } },
    { id: 'no', style: 'withdraw', text: 'Shake your head', run: s => { say(s, 'He nods, once, and goes back up into the hills.'); back(s, 0); } },
  ],
});
const HUNTER: ChoiceDef[] = [
  { id: 'hunt', style: 'force', text: 'Hunt in the hills (a month)', show: s => !!career(s, 'hunter') && CAREER_PLACES.hunter.includes(s.location) && free(s), hint: 'Pelts, meat, and things that hunt back.', run: s => {
    const r = rankOf(s, 'hunter'); pass(s, 1); if (s.dead) return;
    if (chance(s, 0.14 - r * 0.02)) { say(s, 'You are tracking a deer when you notice the wolf has been tracking you.'); startFight(s, 'wolf'); return; }
    if (r >= 2 && chance(s, 0.08) && !s.flags.cubFound) { goto(s, 'cr.cub'); return; }
    say(s, pick(s, ['Two hares and a fox. The fox looks at you while it dies.', 'A boar, at last, after three days. You carry it down in pieces.', 'Nothing for a month. Then a stag on the last morning, standing as if it had been waiting.']));
    coins(s, randInt(s, 3, 7) * (r + 1)); gainXp(s, 'hunter', 2); bump(s, 'sense', chance(s, 0.2) ? 1 : 0); s.char.martial = Math.min(100, s.char.martial + (chance(s, 0.4) ? 1 : 0));
    if (s.char.beast && r >= 3) s.char.beast.power += 2;
    back(s, 0.2);
  } },
  riseAction('hunter', s => back(s, 0)),
];
defineScene({
  id: 'cr.cub',
  enter: s => { s.flags.cubFound = true; say(s, 'High in the hills you find a den, and a great grey fox dead in front of it with a sword wound in her side, and something small and silver crying inside. Its eyes are too clever. Its fur is warm in a way fur should not be.', 'narr', 'fox'); },
  choices: () => [
    { id: 'take', style: 'mercy', text: 'Take the cub home', show: s => roomForPet(s), run: s => { s.char.beast = { name: 'Silver', kind: 'spirit fox', power: 35 + layerOf(s) * 4, bornT: s.t }; say(s, 'It bites you, then sleeps in your shirt. It never bites you again.', 'warm'); chronicle(s, 'Found a spirit fox cub in the hills and raised it.'); back(s, 0); } },
    { id: 'sell', style: 'ruthless', text: 'Sell it at the Black Marsh', show: s => knows(s, 'place.blackmarsh'), run: s => { s.char.stones += 12; s.char.karma += 0.5; say(s, `A woman in the marsh pays twelve ${stonesWord(s)} without haggling, which means it was worth a hundred.`); back(s, 0); } },
    { id: 'leave', style: 'withdraw', text: 'Leave it', run: s => { say(s, 'You walk away. It cries until you are out of earshot. You hear it all night anyway.'); back(s, 0); } },
  ],
});

// ================= OFFICIAL =================
defineCareer({ id: 'official', name: 'official', ranks: ['clerk', 'county magistrate', 'prefect', 'minister'], need: [6, 16, 34],
  rise: s => s.char.learning + stat(s, 'luck') / 2 - s.char.karma, places: ['capital'],
  riseText: r => r === 'minister' ? 'You kneel in the Hall of Nine Gates and the emperor says your name. Then he forgets it, as emperors do. The ministry does not.' : `A new seal, a new hat, a new set of people who hate you: ${r}.` });
const OFFICIAL: ChoiceDef[] = [
  { id: 'court', style: 'plain', text: s => `Serve the court as ${rankOf(s, 'official') === 0 ? 'a clerk' : `a ${['clerk', 'county magistrate', 'prefect', 'minister'][rankOf(s, 'official')]}`} (a season)`, show: s => !!career(s, 'official') && s.location === 'capital' && free(s), hint: 'Paper, bribes, and the sects leaning on everything.', run: s => {
    const r = rankOf(s, 'official'); pass(s, 3); if (s.dead) return;
    say(s, pick(s, ['A season of land deeds and lawsuits. A man offers you his daughter for a better field. You take the field away from him instead.', 'You count taxes that will become a sect\'s pills. Nobody calls it that.', 'A sect steward walks into your office without knocking, takes a ledger, and walks out. You write "examined" in the margin.']));
    coins(s, 30 + r * randInt(s, 30, 60)); gainXp(s, 'official', 2); if (chance(s, 0.3)) s.char.learning = Math.min(100, s.char.learning + 1);
    back(s, 0.25);
  } },
  riseAction('official', s => back(s, 0)),
];
defineEvent({ id: 'crTaxes', scene: 'cr.taxes', pool: 'capital', weight: 3, once: true, cond: s => rankOf(s, 'official') >= 1 && free(s) });
defineScene({
  id: 'cr.taxes',
  enter: s => say(s, `An order with three seals: the reed country is to pay double this year, for the sects' war. The order names ${s.char.birthplace}. It names your own village.`),
  choices: () => [
    { id: 'enforce', style: 'ruthless', text: 'Enforce it', run: s => { gainXp(s, 'official', 6); s.char.karma += 1; say(s, 'You send the collectors. You do not go yourself. Afterwards you hear the names of who could not pay. You know all of them.', 'death'); back(s, 0); } },
    { id: 'fake', style: 'deceive', text: 'Change the figures so the reed country pays nothing extra', hint: 'Somebody checks the books, sometimes.', run: s => {
      if (check(s, s.char.learning + stat(s, 'luck') / 2, 60)) { say(s, 'The figures balance. The village never knows. You never tell them.', 'warm'); bump(s, 'daoHeart', 3); }
      else { say(s, 'Somebody checks the books. You are not dismissed. You are moved to a desk by the latrines, and stay there four years.'); const c = career(s, 'official')!; c.rank = Math.max(0, c.rank - 1); c.xp = 0; }
      back(s, 0);
    } },
  ],
});
defineEvent({ id: 'crChildren', scene: 'cr.children', pool: 'capital', weight: 3, once: true, cond: s => rankOf(s, 'official') >= 2 && free(s) });
defineScene({
  id: 'cr.children',
  enter: s => say(s, 'A sect steward lays a list on your desk: thirty children from your prefecture, "for service". He does not say which sect, and you do not ask. He waits for your seal.'),
  choices: () => [
    { id: 'seal', style: 'ruthless', text: 'Seal it', run: s => { s.char.karma += 1.5; s.char.stones += 10; gainXp(s, 'official', 5); say(s, `He leaves a small pouch on the desk. Ten ${stonesWord(s)}. "For your trouble," he says. Thirty children go up a mountain. Four come down, years later. You do not meet them.`, 'death'); back(s, 0); } },
    { id: 'lose', style: 'mercy', text: 'Lose the register of births', hint: 'Sects do not like to be refused. They like even less to be fooled.', run: s => {
      if (check(s, s.char.learning + stat(s, 'daoHeart') / 2, 65)) { say(s, 'The register burns in an unfortunate lamp accident. The steward takes thirty children from somebody else\'s prefecture.', 'warm'); bump(s, 'daoHeart', 3); }
      else { say(s, 'The steward finds the register in your house. He breaks both your hands, carefully, so that you can still sign things.', 'death'); s.char.health = Math.max(1, s.char.health - 20); s.char.injuredMonths = 6; }
      back(s, 0);
    } },
  ],
});
defineEvent({ id: 'crJade', scene: 'cr.jade', pool: 'capital', weight: 4, once: true, cond: s => rankOf(s, 'official') >= 3 && canEstablish(s) && free(s) });
defineScene({
  id: 'cr.jade',
  enter: s => say(s, 'Once a decade the court buys a single jade box from the sects, to reward a general or bribe a sect. This decade, the box passes through your ministry on its way to the treasury. You have the key to the treasury.'),
  choices: () => [
    { id: 'take', style: 'ruthless', text: 'Take it for yourself', hint: 'The court will look for it. The court is not good at looking.', run: s => { s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; s.char.karma += 2; s.flags.stoleJade = true; say(s, 'A clerk is hanged for it. You sign the order.', 'death'); chronicle(s, 'Stole the court\'s jade box from the treasury.'); learnHere(s, 'item.foundation_pill', 'observation'); back(s, 0); } },
    { id: 'pass', style: 'plain', text: 'Let it go to the treasury', run: s => { say(s, 'It goes to the treasury. A general eats it. He dies in the attempt. The box is very beautiful.'); back(s, 0); } },
  ],
});

// ---------- where each trade can be worked, and the actions, gathered for the hubs ----------
export const CAREER_PLACES: Record<string, string[]> = { physician: ['village', 'county', 'riverfork', 'capital'], escort: ['riverfork', 'capital'], hunter: ['village', 'county'] };
export const MORTAL_CAREER_ACTIONS: ChoiceDef[] = [...PHYSICIAN, ...ESCORT, ...MERCHANT, ...HUNTER, ...OFFICIAL];
