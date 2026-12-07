// THE CENTRAL LAND (WORLD_BIBLE §7.1): hundreds of graded nations, Tier 9 to Tier 1, and over all of them the
// ruling nation, Xuanqiong, whose ruler holds a title that carries power and passes to a chosen successor.
// Reached east of Great Heng through Jiulu, the Nine Roads market. Every nation lets in only people whose
// cultivation is worth something to it. Two late goals live here: raise (or restore) Qianyu at the Grading
// Assembly, and the Xuanqiong title itself. Later steps (the Alliance, other worlds) are only rumours here.
import { rootPillAction } from './body';
import { roomForPet } from '../pets';
import { defineScene, goto, check, bump, coins, stat, addNpc, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore, inSoul, crack, atWall } from '../../engine/cultivation';
import { learnHere, knows } from '../../engine/knowledge';
import { startFight, defineFoe } from '../../engine/combat';
import { breathActions } from './walls';
import { stonesWord } from './foundation';
import { careerActions } from './careers';
import { after } from './flow';
import { giveGear, equip } from '../gear';
import { northGate, thunderRoad, forbiddenRoads } from './north';
import { courtDoors } from './courts';
import { bagActions } from './bag';

const st = (s: GameState) => stonesWord(s);
const back = (s: GameState, p = 0.3) => after(s, s.location, p);
const deep = (s: GameState) => (inSoul(s) ? 30 + (s.char.soul || 0) : inCore(s) ? 22 + s.char.stage : inFoundation(s) ? 16 + s.char.stage : layerOf(s));
const travel = (s: GameState, to: string, months: number, head: string, img: string, line: string, k: string) => {
  pass(s, months); if (s.dead) return; s.location = to;
  if (!s.flags[`seen:${to}`]) { s.flags[`seen:${to}`] = true; say(s, head, 'head', img); chronicle(s, `Came to ${head[0]}${head.slice(1).toLowerCase()}.`); }
  say(s, line); learnHere(s, k, 'observation'); back(s, 0.2);
};
/** A nation's border: what your cultivation is worth to it. */
interface Nation { id: string; name: string; tier: number; know: string; img: string; minDeep: number; writ?: number; gate: string; arrive: string; months: number }
export const NATIONS: Nation[] = [
  { id: 'luoyan', name: 'Luoyan', tier: 5, know: 'world.luoyan', img: 'luoyan', minDeep: 9, writ: 80, months: 1, gate: 'Luoyan\'s gate-wardens read your breath like a document.', arrive: 'A city that is one great formation: every street a line, every square a node, every lantern a light in a pattern you are standing inside. Children here draw arrays in the dust before they can read.' },
  { id: 'chiyuan', name: 'Chiyuan', tier: 4, know: 'world.chiyuan', img: 'chiyuan', minDeep: 16, months: 1, gate: 'The border of Chiyuan is a line of forge-fires. Nobody below the layers is let through the heat.', arrive: 'Red iron mountains, red iron rivers of slag, and ten thousand hammers. The air tastes of blood and coins. Everything here that is not a weapon is for making weapons.' },
  { id: 'yunze', name: 'Yunze', tier: 3, know: 'world.yunze', img: 'yunze', minDeep: 17, months: 2, gate: 'Yunze\'s border is the sky. You have to be able to stand on it.', arrive: 'Marshes under a sky full of whales: great grey cloud-whales, herded by clans who live on their backs and come down only to trade and bury their dead.' },
  { id: 'hanyue', name: 'Hanyue', tier: 2, know: 'world.hanyue', img: 'hanyue', minDeep: 22, months: 2, gate: 'At Hanyue\'s gate a girl of nine looks at you, decides you are a Golden Core, and lets you pass, bored.', arrive: 'White palaces on white mountains under a moon that never quite sets. The clans of Hanyue are older than most nations, and say so. Beyond their northern walls, the Frost Wastes begin.' },
  { id: 'xuanqiong', name: 'Xuanqiong', tier: 1, know: 'world.xuanqiong', img: 'xuanqiong', minDeep: 31, months: 3, gate: 'There is no gate to Xuanqiong. There is a cloud. If you are worth letting in, it lets you in.', arrive: 'A city under a cloud that has not moved in nine thousand years. Its shadow is the shape of the nation. Nobody here hurries. Nobody here needs to. Somewhere at the centre of it is the one who holds the title.' },
];
const roadTo = (n: Nation): ChoiceDef => ({
  id: `to:${n.id}`, to: n.id, style: 'withdraw', text: `Take the road to ${n.name} (Tier ${n.tier})`, show: s => knows(s, n.know) && s.location !== n.id && !s.sect,
  req: s => deep(s) >= n.minDeep || (n.writ && s.char.stones >= n.writ) ? null : `${n.gate}`, hint: n.writ ? (s: GameState) => `Or a writ of passage: ${n.writ} ${st(s)}.` : undefined,
  run: s => { if (deep(s) < n.minDeep && n.writ) s.char.stones -= n.writ; travel(s, n.id, n.months, n.name.toUpperCase(), n.img, n.arrive, n.know); },
});

// ---------- getting there: east of Heng ----------
export const eastRoad: ChoiceDef = {
  id: 'jiulu', to: 'jiulu', style: 'withdraw', text: 'Take the long road east to Jiulu, where the Nine Roads meet (two months)', show: s => knows(s, 'world.central_land') && !s.sect,
  req: s => deep(s) >= 9 || s.char.stones >= 40 ? null : `Requires: the ninth layer, or a road-writ (40 ${st(s)})`, run: s => {
    if (deep(s) < 9) s.char.stones -= 40;
    travel(s, 'jiulu', 2, 'JIULU', 'jiulu', 'Nine roads, nine banners, nine languages. A market the size of Qianyu\'s capital, in the middle of nowhere, because nowhere is where every nation\'s road meets. Caravans from Tier-Two nations park next to beggars from Tier-Nine ones. The beggars move.', 'world.central_land');
  },
};

// ---------- Jiulu ----------
defineScene({
  id: 'jiulu',
  choices: () => [
    ...careerActions(),
    { id: 'haul', text: 'Unload caravans for copper', run: s => { say(s, pick(s, ['You unload a caravan from a Tier-Four nation. Its mules are better fed than you are.', 'A crate of something that hums. You do not ask. You are paid not to.'])); coins(s, randInt(s, 8, 16)); pass(s, 1); back(s); } },
    { id: 'listen', style: 'observe', text: 'Listen at the Nine Roads teahouse', run: s => {
      const lines = [
        { t: '"Xuanqiong rules everything," a merchant says, low. "Not with armies. With a title. Whoever holds it, the planet bends a little toward."', k: 'world.xuanqiong' },
        { t: '"Every nation here is graded," a scholar says. "Luoyan Five, Chiyuan Four, Yunze Three, Hanyue Two. Xuanqiong One. And you, judging by your shoes, Nine."', k: 'world.luoyan' },
        { t: '"The old rulers of this world did not die in the war," an old woman says. "They hid. In little worlds of their own. They took the best of everything and closed the door."', k: 'world.cangwu_war' },
        { t: '"East of here the mountains never stop thundering," a caravan master says. "Thunder-rooted cultivators go there on purpose. The rest of us go around."', k: 'place.thunder_mountains' },
        { t: '"Chiyuan forges swords that fly," a guard says. "Yunze herds whales in the sky. I have seen both. I still do not believe either."', k: 'world.chiyuan' },
        { t: '"Above the planets there is something that grades them," a drunk says. "An alliance, among the stars." He laughs. Nobody else does.', k: 'world.alliance' },
      ];
      const l = pick(s, lines); say(s, l.t); learnHere(s, l.k, 'overheard', { npcId: `jiulu:${l.k}` }); pass(s, 1); back(s, 0.3);
    } },
    { id: 'humble', style: 'observe', text: 'Ask a road-clerk where Qianyu is', run: s => { say(s, 'The clerk looks it up. It takes a long time. "Qianyu," he says at last. "Tier Nine. Next to Mo Ling." He does not write anything down. Behind you, someone laughs.'); learnHere(s, 'world.nation_tiers', 'observation'); bump(s, 'daoHeart', -1); back(s, 0); } },
    ...NATIONS.map(roadTo), thunderRoad, rootPillAction,
    ...bagActions(), ...breathActions(['You breathe in a rented room above the Nine Roads. The air is rich, and smells of nine kinds of road dust.']),
    { id: 'home', to: 'heng', style: 'withdraw', text: 'Take the road back west to Great Heng (two months)', run: s => { pass(s, 2); if (s.dead) return; s.location = 'heng'; say(s, 'West again, toward the small nations.'); back(s, 0.2); } },
  ],
});
const homeToJiulu: ChoiceDef = { id: 'jiulu', to: 'jiulu', style: 'withdraw', text: 'Go back to the Nine Roads', run: s => { pass(s, 1); if (s.dead) return; s.location = 'jiulu'; back(s, 0.2); } };

// ---------- Luoyan (Tier 5): formations ----------
defineScene({
  id: 'luoyan',
  choices: () => [
    { id: 'arrays', style: 'observe', text: s => `Study arrays at a formation school (a year, 30 ${st(s)})`, show: s => !s.flags.arrayLore, req: s => s.char.stones < 30 ? 'Requires: 30' : null, hint: 'A wall is a formation too, if you can see its lines.', run: s => {
      s.char.stones -= 30; pass(s, 12, { quiet: true }); if (s.dead) return;
      if (check(s, stat(s, 'comprehension') + s.char.learning / 3, 60)) { s.flags.arrayLore = true; say(s, 'A year of drawing lines in sand until one evening the lines draw back. You will never look at a wall, or a sky full of lightning, the same way.', 'warm'); chronicle(s, 'Learned the arrays of Luoyan.'); }
      else say(s, 'A year of drawing lines in sand. The lines stay lines. Your teacher, kindly, suggests farming.');
      back(s, 0);
    } },
    { id: 'walk', style: 'observe', text: 'Walk the streets and read the city', run: s => { if (atWall(s)) crack(s, 'You walk the city\'s lines for a month and understand, suddenly, why your wall stands where it stands.'); else say(s, 'A month of walking a city that is a sentence you cannot finish reading.'); pass(s, 1); back(s, 0.2); } },
    ...forbiddenRoads,
    { id: 'violet', style: 'bargain', text: s => `Buy a violet stone that holds things down (300 ${st(s)})`, show: s => !s.flags.violetStone && s.char.beast?.line === 'shadow', req: s => s.char.stones < 300 ? 'Requires: 300' : null, hint: 'The array masters do not ask why you want one. That is how you know they know.',
      run: s => { s.char.stones -= 300; s.flags.violetStone = true; say(s, 'It is cold, and heavy for its size, and your shadow will not touch it.'); back(s, 0); } },
    { id: 'buy-thunderSeal', style: 'bargain', text: s => `Buy a master's thunder seal (400 ${st(s)})`, req: s => s.char.stones < 400 ? 'Requires: 400' : null, hint: 'A master sealed one stroke of lightning into it. Whoever tears it, it strikes like the master.', run: s => { s.char.stones -= 400; s.char.talismans['thunderSeal'] = (s.char.talismans['thunderSeal'] || 0) + 1; say(s, 'It is warm, and heavier than paper should be.'); back(s, 0); } },
    ...bagActions(), ...breathActions(['You breathe in a room whose floor is a small gathering array. The air comes to you as if called.']),
    homeToJiulu,
  ],
});
defineEvent({ id: 'lyMaze', scene: 'ly.maze', pool: 'luoyan', weight: 3, cooldown: 24 });
defineScene({
  id: 'ly.maze',
  enter: s => say(s, 'You take a short cut through an old quarter, and the street does not end. Every turning brings you back to the same well, with the same old man sitting by it, a little older each time.', 'narr', 'luoyan'),
  choices: () => [
    { id: 'sit', style: 'observe', text: 'Sit by the well and ask the old man', run: s => { say(s, '"You are walking a closed loop," he says. "Everyone does, the first time. Step on the cracked stone, not around it." You do, and you are out, and the sun has moved a whole season.'); pass(s, 3); if (s.dead) return; bump(s, 'comprehension', 1); back(s, 0); } },
    { id: 'force', style: 'force', text: 'Break the array with force', show: s => deep(s) >= 22, run: s => { say(s, 'You put your hand flat on the street and push. The quarter shudders, and opens. Nine Luoyan wardens arrive within the hour, and fine you for vandalism, politely, heavily.'); s.char.stones = Math.max(0, s.char.stones - 40); back(s, 0); } },
  ],
});

// ---------- Chiyuan (Tier 4): forges ----------
defineScene({
  id: 'chiyuan',
  choices: () => [
    { id: 'sword', style: 'bargain', text: s => `Commission a flying sword (300 ${st(s)})`, show: s => !s.flags.flyingSword, req: s => s.char.stones < 300 ? 'Requires: 300' : null, hint: 'Bound to your qi. It fights beside you and carries you.', run: s => {
      s.char.stones -= 300; pass(s, 6); if (s.dead) return; s.flags.flyingSword = true; giveGear(s, 'flyingSword'); equip(s, 'flyingSword');
      say(s, 'Six months. The smith makes you bleed on it three times. When it is done it lifts off the anvil by itself, turns once, and points at your heart, and then, slowly, away.', 'warm', 'flyingsword'); chronicle(s, 'Had a flying sword forged in Chiyuan.'); back(s, 0);
    } },
    { id: 'hammer', text: 'Pump bellows in a forge', run: s => { say(s, 'A month of heat. You come out lean, scorched, and paid.'); s.char.stones += randInt(s, 3, 8); s.char.martial = Math.min(100, s.char.martial + 1); pass(s, 1); back(s); } },
    { id: 'cores', style: 'bargain', text: s => `Sell beast cores to the forges (${(s.flags.beastCores || 0) * 9} ${st(s)})`, show: s => (s.flags.beastCores || 0) > 0, run: s => { s.char.stones += s.flags.beastCores * 9; s.flags.beastCores = 0; say(s, 'The forges pay better than Wuya. They put the cores in the steel.'); back(s, 0); } },
    ...forbiddenRoads,
    ...bagActions(), ...breathActions(['You breathe beside a forge-vent where the earth\'s heat comes up. It is rich and harsh and burns going in.']),
    homeToJiulu,
  ],
});
defineEvent({ id: 'cyDuel', scene: 'cy.duel', pool: 'chiyuan', weight: 2, cooldown: 30 });
defineScene({
  id: 'cy.duel',
  enter: s => say(s, 'A smith\'s son with a new sword wants to know if it is any good. He has decided to find out on you. Half the street stops working to watch.'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Show him', run: s => startFight(s, 'smithSon', { power: Math.max(260, deep(s) * 22), hp: Math.max(180, deep(s) * 14), speed: Math.max(150, deep(s) * 9), layer: Math.min(30, deep(s)) }) },
    { id: 'no', style: 'withdraw', text: 'Tell him it is a beautiful sword, and walk away', run: s => { say(s, 'He looks disappointed, and then flattered, and goes to find somebody else.'); back(s, 0); } },
  ],
});
defineFoe({
  id: 'smithSon', name: 'the smith\'s son', kind: 'cultivator', power: 300, hp: 200, speed: 160, layer: 18, lethal: false, human: false,
  trick: 'Let his new sword overextend, then step inside it', deathCause: 'Cut down by a new sword in Chiyuan',
  hits: ['The sword is very good.', 'It sings as it cuts.', 'He is better than his sword. Barely.'],
  misses: ['He is watching the sword, not you.', 'The sword is faster than his feet.'],
  end: (s, how) => { if (how === 'won' || how === 'foeFled') { s.char.stones += 20; say(s, 'He sits down in the street and laughs, and his father pays you to go away before you ruin his reputation.'); } else say(s, 'He lowers the sword, satisfied. "It is good," he says. Everyone agrees.'); back(s, 0); },
});

// ---------- Yunze (Tier 3): the cloud-whale clans ----------
defineScene({
  id: 'yunze',
  choices: () => [
    { id: 'herd', style: 'force', text: 'Ride a season with the whale-herders', hint: 'Wind, height, and beasts that sing.', run: s => {
      pass(s, 3); if (s.dead) return;
      if (s.char.beast) { s.char.beast.power += 25; say(s, `${s.char.beast.name} learns more from the whales in a season than in years with you. It comes back bigger, and quieter.`); }
      else say(s, 'A season on a whale\'s back, a mile up. The herders teach you to sleep roped to the hide and to wake before the whale dives.');
      if (atWall(s) && chance(s, 0.4)) crack(s, 'At night the whales sing, low enough that you hear it in your bones. Something in your wall answers.');
      back(s, 0.2);
    } },
    { id: 'calf', style: 'bargain', text: s => `Buy a cloud-whale calf (200 ${st(s)})`, show: s => roomForPet(s), req: s => s.char.stones < 200 ? 'Requires: 200' : null, run: s => {
      s.char.stones -= 200; s.char.beast = { name: 'Drift', kind: 'cloud-whale calf', power: 140, bornT: s.t };
      say(s, 'It is the size of a house and it is a baby. It follows you like a duckling, forty feet above your head.', 'warm', 'yunze'); chronicle(s, 'Bought a cloud-whale calf in Yunze.'); back(s, 0);
    } },
    ...forbiddenRoads, ...courtDoors, ...bagActions(),
    ...breathActions(['You breathe on a whale\'s back above the clouds. The air up here has never been breathed by anyone.']),
    homeToJiulu,
  ],
});

// ---------- Hanyue (Tier 2): the old clans; the road north ----------
defineScene({
  id: 'hanyue',
  choices: () => [
    { id: 'court', style: 'observe', text: 'Pay your respects at a clan court', run: s => {
      say(s, pick(s, ['A clan matriarch older than Qianyu receives you for exactly as long as courtesy requires, and asks nothing about where you come from. That is the insult.', 'You are offered tea from a pot older than your nation. You are not offered a second cup.']));
      learnHere(s, 'world.hanyue', 'conversation', { npcId: 'hanyue:clan' }); pass(s, 1); back(s, 0.3);
    } },
    northGate,
    { id: 'north', style: 'observe', text: 'Stand on the northern wall and look at the Frost Wastes', run: s => { say(s, 'White to the end of the world. Far out on it, something moves that is the size of a hill. The wall-guards do not look at it. They have learned not to.'); learnHere(s, 'place.frost_wastes', 'observation'); back(s, 0); } },
    ...bagActions(), ...breathActions(['You breathe in a snow palace where the cold is so pure it rings.']),
    homeToJiulu,
  ],
});
defineEvent({ id: 'hyMatch', scene: 'hy.match', pool: 'hanyue', weight: 2, once: true, cond: s => inCore(s) });
defineScene({
  id: 'hy.match',
  enter: s => {
    const sex = chance(s, 0.5) ? 'female' : 'male';
    const n = addNpc(s, 'clan heir', sex, 140, 'proud', false, pick(s, ['Han Liyue', 'Bai Shuang', 'Han Qingyin', 'Su Hanzhi']), `hanyue-heir-${s.t}`, 'hanyue');
    n.met = true; n.layer = 23; n.opinion = 50; s.flags[`heart:${n.id}`] = 2; s.scene.data = { id: n.id };
    say(s, `A clan of Hanyue sends a go-between with a scroll and a proposal: their heir, ${n.name}, a Golden Core of three hundred years' lineage, and you. "An outsider of your strength is rare," the scroll says. "Rarer still from so low a nation. The clan would like your blood in it." ${n.name} has not been asked either, you suspect.`);
  },
  choices: () => [
    { id: 'meet', style: 'mercy', text: 'Agree to meet the heir', run: s => { const n = s.npcs[s.scene.data!.id]; n.opinion = 62; say(s, `${n.name} meets you in a snow garden and is exactly as proud as you feared, and then, near the end, says something dry and funny that you were not expecting. You find you want to know them. People in Hanyue live a long time. There is time.`, 'warm'); back(s, 0); } },
    { id: 'decline', style: 'withdraw', text: 'Decline, with every courtesy', run: s => { say(s, 'The go-between bows exactly as deeply as you did. The clan will not forget that you said no. Neither will it say so.'); back(s, 0); } },
  ],
});

// ---------- Xuanqiong (Tier 1): the ruling nation, the Assembly seat, the title ----------
defineScene({
  id: 'xuanqiong',
  choices: () => [
    { id: 'listen', style: 'observe', text: 'Sit in a shadowed teahouse and listen', run: s => {
      const lines = [
        { t: '"The title is older than the nation," a scholar says. "It chooses. The holder only names someone; the title decides whether to go."', k: 'world.xuanqiong_title' },
        { t: '"The Cangwu War cracked the veins of the whole world," an archivist says. "The old rulers took what was left into their hidden courts. Xuanqiong rose on what they abandoned."', k: 'world.cangwu_war' },
        { t: '"Above the planets, an alliance among the stars grades worlds the way we grade nations," a very old man says. "They graded us Three, and forgot us. Be glad. Being remembered by them is worse."', k: 'world.alliance' },
      ];
      const l = pick(s, lines); say(s, l.t); learnHere(s, l.k, 'overheard', { npcId: `xq:${l.k}` }); pass(s, 1); back(s, 0.3);
    } },
    ...courtDoors,
    { id: 'apply', style: 'force', text: 'Apply at the Grading Assembly for Qianyu', show: s => (inSoul(s) || (inCore(s) && s.char.core >= 7)) && !s.flags.qianyuApplied, hint: 'A nation is what its strongest person is. You are Qianyu\'s strongest now.', run: s => goto(s, 'xq.apply') },
    { id: 'buy-ancestorSeal', style: 'bargain', text: s => `Buy an ancestor's seal (2500 ${st(s)})`, req: s => s.char.stones < 2500 ? 'Requires: 2500' : null, hint: 'A sliver of an ancestor\'s will. People have bought countries for less.', run: s => { s.char.stones -= 2500; s.char.talismans['ancestorSeal'] = (s.char.talismans['ancestorSeal'] || 0) + 1; say(s, 'It is warm, and heavier than paper should be.'); back(s, 0); } },
    ...bagActions(), ...breathActions(['You breathe under the cloud of Xuanqiong. The air is so rich it is almost a liquid, and it knows you are a guest.']),
    homeToJiulu,
  ],
});
defineScene({
  id: 'xq.apply',
  enter: s => say(s, 'The Assembly\'s seat in Xuanqiong is a hall the size of a valley, with one chair at the far end and the title-holder\'s shadow on it, though the chair is empty. A clerk with eyes like still water asks what nation you stand for. "Qianyu," you say. He has to look it up.', 'head', 'assembly'),
  choices: () => [{ id: 'stand', style: 'force', text: 'Stand, and let them weigh you', run: s => {
    s.flags.qianyuApplied = true;
    const tier = inSoul(s) ? Math.max(3, 7 - (s.char.soul || 1)) : 8;
    const wasGone = s.flags.qianyuFate === 'absorbed';
    s.flags.qianyuTier = tier; s.flags.qianyuFate = 'risen'; s.flags.qianyuAncestor = true; delete s.flags.governor;
    say(s, wasGone
      ? `They weigh you. It takes a long time. At the end the clerk writes, in a small neat hand, that the province formerly called Qianyu is a nation again: Tier ${tier}. Great Heng is informed. Great Heng does not argue with Xuanqiong.`
      : `They weigh you. At the end the clerk writes a new number beside Qianyu's name: Tier ${tier}. In the small nations of the west, envoys will be choosing new robes for the next time they meet Qianyu's.`, 'warm');
    chronicle(s, wasGone ? `Stood before the Assembly in Xuanqiong. Qianyu became a nation again, Tier ${tier}.` : `Stood before the Assembly in Xuanqiong. Qianyu rose to Tier ${tier}.`);
    learnHere(s, 'world.grading', 'experience'); bump(s, 'daoHeart', 6); back(s, 0);
  } }],
});
defineEvent({ id: 'xqTitle', scene: 'xq.title', pool: 'xuanqiong', weight: 6, cooldown: 120, cond: s => inSoul(s) && (s.char.soul || 0) >= 3 && !s.flags.titleHolder });
defineScene({
  id: 'xq.title',
  enter: s => { say(s, 'THE TITLE', 'head', 'xuanqiong'); say(s, 'The holder of the Xuanqiong title is dying, after four thousand years. The title has not chosen. Three others have come for it, as you have: a Tier-Two clan ancestor, a beast that took human shape, and a woman nobody can name. The holder looks at all four of you from a bed of white jade and says, very quietly: "Well. Show it."', 'narr'); learnHere(s, 'world.xuanqiong_title', 'experience'); },
  choices: () => [
    { id: 'contest', style: 'force', text: 'Show it', hint: 'They are the strongest on this world. So, perhaps, are you.', run: s => startFight(s, 'titleRival', { power: 2800 + randInt(s, 0, 1000), hp: 1300, speed: 420, layer: 34 }) },
    { id: 'withdraw', style: 'withdraw', text: 'Bow out, and live', run: s => { say(s, 'You bow and leave. Behind you the contest begins. The palace shakes for nine days. When it stops, someone else\'s shadow lies over the world.'); back(s, 0); } },
  ],
});
defineFoe({
  id: 'titleRival', name: 'the other three', kind: 'cultivator', power: 3200, hp: 1500, speed: 420, layer: 42, lethal: true, human: false,
  trick: 'Let the other three turn on each other first', deathCause: 'Killed contesting the Xuanqiong title',
  hits: ['The beast in human shape forgets to be human.', 'The clan ancestor\'s palm comes down like a mountain range.', 'The woman nobody can name does something you do not see, and you are bleeding.'],
  misses: ['They are watching each other more than you.', 'You are faster than you have ever been.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled') {
      s.flags.titleHolder = s.t; giveGear(s, 'courtRobe');
      say(s, 'When it is over you are the only one standing in front of the white jade bed. The dying holder looks at you for a long time. Then the title goes, the way a held breath goes: out of them, and into you. You feel the whole world lean, very slightly, toward where you stand.', 'warm');
      chronicle(s, 'Took the Xuanqiong title. The world leans toward where I stand.');
    } else say(s, 'You go down. When you can stand again, someone else holds the title, and lets you leave, which is the most generous thing anyone on this world has ever done for you.');
    back(s, 0);
  },
});
