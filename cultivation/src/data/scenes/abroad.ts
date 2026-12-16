// BEYOND QIANYU — the first layer up (WORLD_BIBLE §7.2): three neighbours, three ways to learn how small home is.
//  · Sunfall (Tier 8), west over the passes: a soldier nation that wants Qianyu.
//  · Mo Ling (Tier 9), north-west across the Bone Wind Desert: ruled by a corpse sect.
//  · Great Heng (Tier 6), east along the Heng road: a real cultivation nation. In Great Heng, you are dirt.
import { oasisStop, toKuquan } from './desert';
import { defineScene, goto, check, bump, stat, hurt, coins, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { happened } from '../../engine/world';
import { cultivate, monthlyGain, addTaint, layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { learnHere, knows, knowsTerm, isConfirmed } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { MANUALS } from '../manuals';
import { after } from './flow';
import { hengGate } from './sect-hengcourt';
import { careerActions } from './careers';
import { southRoad, flySouth } from './sea';
import { eastRoad } from './central';
import { forbiddenRoads } from './north';
import { breathActions } from './walls';
import { stonesWord } from './foundation';

const back = (s: GameState, p = 0.3) => after(s, s.sect ? `sect:${s.sect.id}` : s.location, p);
const st = (s: GameState) => stonesWord(s);
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);
const goHome = (s: GameState, to: string, line: string) => { say(s, line); pass(s, 1); if (s.dead) return; s.location = to; after(s, to, 0.2); };

// ---------- the roads out ----------
export const westPass: ChoiceDef = {
  id: 'west', to: 'sunfall', style: 'withdraw', text: 'Take the western passes into Sunfall', show: s => knows(s, 'world.sunfall') && !s.sect, req: s => ageYears(s) < 16 ? 'Requires: age 16. The road is no place for a child.' : null,
  hint: s => happened(s, 'sunfall') ? 'There is a war. They hang Qianyu people at the passes.' : 'A month over the mountains. They do not like Qianyu people there.', run: s => {
    pass(s, 1); if (s.dead) return;
    if (happened(s, 'sunfall') && !check(s, stat(s, 'sense') + stat(s, 'luck') / 2 + layerOf(s) * 2, 55)) { say(s, 'A Sunfall patrol takes you on the second day.'); goto(s, 'ab.spy'); return; }
    s.location = 'sunfall';
    say(s, 'The passes, then a red plain under a low red sun, and a city of baked brick with banners on every roof: a sun, falling. Soldiers everywhere. Even the children march.', 'narr', 'sunfall');
    learnHere(s, 'world.sunfall', 'observation'); learnHere(s, 'place.sunfall', 'observation'); chronicle(s, 'Crossed the western passes into Sunfall.');
    back(s, 0.2);
  },
};
export const desertRoad: ChoiceDef = {
  id: 'desert', to: 'moling', style: 'withdraw', text: 'Cross the Bone Wind Desert to Mo Ling', show: s => knows(s, 'place.moling') && !s.sect, req: s => ageYears(s) < 16 ? 'Requires: age 16. The road is no place for a child.' : null,
  hint: 'Every grain of sand out there was somebody. Some of them still walk.', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'ab.desert'); },
};
export const hengRoad: ChoiceDef = {
  id: 'heng', to: 'heng', style: 'withdraw', text: 'Take the Heng road east, to Great Heng', show: s => knows(s, 'world.great_heng') && !s.sect,
  req: s => ageYears(s) < 16 ? 'Requires: age 16. The road is no place for a child.' : pastQi(s) || s.char.stones >= 30 || s.char.coins >= 300 ? null : `Requires: a border writ (30 ${st(s)}, or 300 copper), or to be past the layers`,
  hint: 'Two months on the road. At the border they weigh you, and decide what you are worth.', run: s => {
    if (!pastQi(s)) { if (s.char.stones >= 30) s.char.stones -= 30; else coins(s, -300); }
    pass(s, 2); if (s.dead) return;
    s.location = 'heng';
    say(s, 'At the border a clerk in silk passes a jade disc over you without looking up. "Tier Nine," he says to the clerk beside him, and they both smile. The city behind him has walls that float. The air tastes like the inside of a sect.', 'narr', 'heng-city');
    learnHere(s, 'world.great_heng', 'observation'); learnHere(s, 'world.nation_tiers', 'observation'); chronicle(s, 'Went east to Great Heng.');
    back(s, 0.2);
  },
};

// ---------- the Bone Wind Desert ----------
defineScene({
  id: 'ab.desert',
  enter: s => say(s, 'THE BONE WIND DESERT', 'head', 'bonewind'),
  choices: () => [
    { id: 'night', style: 'observe', text: 'Travel by night, the way the caravans do', hint: 'Cooler. Other things travel by night too.', run: s => {
      if (chance(s, 0.4)) { say(s, 'Something walks beside the caravan for an hour, just outside the lantern light, keeping pace. Then it comes in.'); startFight(s, 'boneWalker'); return; }
      arrive(s, 'Nine nights of walking on bone that crunches like snow. On the tenth night: black walls and green lanterns.');
    } },
    { id: 'day', style: 'force', text: 'Push through by day', hint: 'The wind carries bone dust. It gets into everything.', run: s => {
      say(s, 'The wind takes the skin off any part of you it can find. The dust is fine as flour and tastes of old graves.');
      if (hurt(s, randInt(s, 4, 12), 'Died in the Bone Wind Desert')) return; addTaint(s, 2);
      arrive(s, 'Six days. When you reach the black walls your eyes are swollen half shut.');
    } },
    oasisStop,
    { id: 'turn', style: 'withdraw', text: 'Turn back', run: s => { say(s, 'You turn back. Behind you, the wind fills in your footprints with something white.'); pass(s, 1); if (s.dead) return; back(s, 0); } },
  ],
});
function arrive(s: GameState, line: string) {
  pass(s, 1); if (s.dead) return;
  s.location = 'moling';
  say(s, line);
  say(s, 'MO LING', 'head', 'moling');
  say(s, 'A city of black stone with green lanterns. Most of the porters do not breathe. Their masters walk behind them, alive and well-dressed, talking prices.');
  learnHere(s, 'place.moling', 'observation'); learnHere(s, 'place.bone_wind', 'experience'); chronicle(s, 'Crossed the Bone Wind Desert to Mo Ling.');
  back(s, 0.1);
}
defineFoe({
  id: 'boneWalker', name: 'the thing outside the lantern light', kind: 'beast', power: 70, hp: 80, speed: 45, lethal: true, human: false, fleesAt: 0.15,
  trick: 'Throw the lantern at it', deathCause: 'Became part of the Bone Wind Desert', img: 'bonewind',
  hits: ['Fingers made of other people\'s fingers close on your arm.', 'It hits you with a thigh bone it is still wearing.', 'It falls on you, light as a basket, and bites.'],
  misses: ['It is slow, and it does not mind.', 'It walks into the lantern light and flinches.'],
  end: (s, how) => {
    if (how === 'fled') { say(s, 'You run back toward Qianyu. It does not follow past the edge of the bone.'); pass(s, 1); if (s.dead) return; back(s, 0); return; }
    say(s, how === 'won' ? 'It comes apart into bones of six different people. The caravan master nods. "They do that," he says.' : 'It wanders off into the dark, as if it had forgotten you.');
    if (s.sect) { say(s, 'You carry what is left of it back to the Court. Refiner He is delighted with the bones.'); s.flags.bodies = (s.flags.bodies || 0) + 1; back(s, 0); return; }
    arrive(s, 'The rest of the way is quiet. On the ninth night: black walls and green lanterns.');
  },
});

// ---------- Sunfall ----------
defineScene({
  id: 'sunfall',
  choices: () => [
    ...careerActions(),
    { id: 'drill', style: 'force', text: 'Hire on as a drill-yard porter', run: s => { say(s, pick(s, ['You carry spears for men who practise killing people from your country. They pay well, for Sunfall.', 'A drill sergeant hits you with a staff for walking like a Qianyu farmer. Then he shows you how a soldier walks.'])); coins(s, randInt(s, 6, 12)); s.char.martial = Math.min(100, s.char.martial + 2); pass(s, 1); back(s); } },
    { id: 'army', style: 'force', text: 'Enlist with the Burning Sun Hall', show: s => !s.flags.sunSoldier && !s.sect && ageYears(s) <= 40, hint: 'Sunfall\'s soldier-cultivators. They train anyone who will fight for them, and send them first.', run: s => goto(s, 'ab.enlist') },
    { id: 'listen', style: 'observe', text: 'Drink in a soldiers\' tavern and listen', run: s => {
      const lines = [
        { t: '"Qianyu?" a veteran laughs. "Tier Nine. We are Tier Eight. You know what one tier is? It is the difference between eating and being eaten."', k: 'world.nation_tiers' },
        { t: '"Great Heng sends a grader every five hundred years," an officer says. "Last time, our old king knelt for three days. This time, he says, he will not kneel."', k: 'world.great_heng' },
        { t: '"The corpse people in Mo Ling buy our dead," a widow says. "By the cartload. Nobody asks what for."', k: 'place.moling' },
      ].filter(l => !isConfirmed(s, l.k));
      const l = pick(s, lines.length ? lines : [{ t: 'Tonight they only sing about the war.', k: '' }]); say(s, l.t); if (l.k) learnHere(s, l.k, 'overheard', { npcId: `sunfall:${l.k}` });
      pass(s, 1); back(s, 0.3);
    } },
    ...breathActions(['You breathe in a rented room above a forge. The air is a little richer than Qianyu\'s, and it smells of hot iron.']),
    { id: 'home', to: 'capital', style: 'withdraw', text: 'Go back east over the passes', run: s => goHome(s, 'capital', 'You go back over the passes, quickly, and do not look back.') },
  ],
});
defineScene({
  id: 'ab.enlist',
  enter: s => say(s, 'A recruiting officer with a sun burned into the back of each hand looks at your teeth, your hands, your eyes. "Qianyu," he says. "Good. You will know the roads. You will be in the first rank, you understand. The first rank gets the first pills."'),
  choices: () => [
    { id: 'yes', style: 'force', text: 'Swear to the falling sun', hint: 'You will be fighting your own country. They will give you a way to breathe, if you can.', run: s => {
      s.char.karma += 0.5; goto(s, 'sh.arrive');
    } },
    { id: 'no', style: 'withdraw', text: 'Walk away', run: s => { say(s, '"Then go home," he says. "We will see you there."'); back(s, 0); } },
  ],
});
defineScene({
  id: 'ab.spy',
  enter: s => say(s, 'They tie your hands to a horse and walk you to a fort. An officer asks you, very politely, which sect sent you. You say none. He does not believe you, because nobody would come here for no reason.'),
  choices: () => [
    { id: 'talk', style: 'deceive', text: 'Tell him you came to enlist', run: s => { if (check(s, s.char.learning + stat(s, 'luck') / 2, 55)) { say(s, 'He laughs, and lets you go, and gives you a paper with a sun on it. "Then enlist," he says. "Or I will find you again."'); s.char.items.push('A paper with a sun on it'); s.location = 'sunfall'; back(s, 0); } else { say(s, 'He does not believe that either. They keep you for a season, then throw you back over the passes without your boots.'); pass(s, 3); if (s.dead) return; s.location = 'capital'; if (hurt(s, 12, 'Died in a Sunfall fort')) return; back(s, 0); } } },
    { id: 'break', style: 'force', text: 'Break free in the night', run: s => startFight(s, 'enemyOfficer', cultivatorStats(Math.max(2, layerOf(s) + 2))) },
  ],
});
defineFoe({
  id: 'enemyOfficer', name: 'the Sunfall officer', kind: 'cultivator', power: 70, hp: 60, speed: 58, layer: 3, lethal: true, human: true, talk: 'plead', fleesAt: 0.2,
  trick: 'Throw sand in his eyes and go for the horse', deathCause: 'Killed by a Sunfall officer', avenger: 'his brothers of the Burning Sun Hall',
  hits: ['A palm like a hot iron lands on your chest.', 'He fights like a man who has done this every day for twenty years.', 'Fire runs up his arm and into you.'],
  misses: ['You get under the blow.', 'His foot slips on blood that is not yours.'],
  end: (s, how) => {
    if (how === 'killed' || how === 'robbed' || how === 'won') { s.char.stones += randInt(s, 3, 9); say(s, 'You take his pouch, and his horse if there is one.'); }
    if (how === 'fled') say(s, 'You get away into the hills.');
    if (!s.sect && s.location !== 'sunfall' && s.location !== 'capital') s.location = 'capital';
    back(s, 0);
  },
});

// ---------- Mo Ling ----------
defineScene({
  id: 'moling',
  choices: () => [
    ...careerActions(), ...forbiddenRoads,
    { id: 'haul', text: 'Lead a dead porter for a corpse-master', run: s => { say(s, pick(s, ['The porter walks where you walk and stops where you stop. Its eyes follow you, a little late.', 'Your porter was a woman once. Her sandals are still good. Nobody else has noticed.'])); coins(s, randInt(s, 5, 10)); pass(s, 1); back(s); } },
    { id: 'apprentice', style: 'ruthless', text: 'Apprentice yourself to a corpse refiner', show: s => !s.flags.corpseApprentice, hint: 'The Corpse Court teaches anyone who pays, and keeps anyone who fails.', run: s => goto(s, 'ab.corpse') },
    { id: 'refine', style: 'ruthless', text: s => s.char.beast?.kind === 'refined corpse' ? `Refine ${s.char.beast.name} further (5 ${st(s)})` : 'Refine a corpse of your own', show: s => !!s.flags.corpseApprentice,
      req: s => s.char.beast?.kind === 'refined corpse' && s.char.stones < 5 ? 'Requires: 5' : null, hint: 'Karma. Grey. Strength that never tires.', run: s => {
        pass(s, 1); if (s.dead) return; s.char.karma += 0.5; addTaint(s, 2);
        if (s.char.beast?.kind === 'refined corpse') { s.char.stones -= 5; s.char.beast.power += 15; say(s, `${s.char.beast.name} stands a little straighter. Its nails grow back black.`); }
        else if (check(s, stat(s, 'comprehension') + stat(s, 'daoHeart') / 2, 55)) { s.char.beast = { name: pick(s, ['Silent One', 'the Porter', 'Old Bones']), kind: 'refined corpse', power: 50 + layerOf(s) * 5, bornT: s.t }; say(s, 'For a month you work on a man nobody claimed. On the last night, he sits up when you say his new name.', 'death', 'corpsemaster'); chronicle(s, 'Refined a corpse in Mo Ling.'); }
        else say(s, 'The corpse sits up, looks at you, and lies back down. It will not get up again. Your master laughs for a long time.');
        back(s, 0.2);
      } },
    { id: 'listen', style: 'observe', text: 'Listen in the green-lantern teahouse', run: s => {
      const lines = [
        { t: '"The desert is the oldest battlefield on Cangwu," an old refiner says. "Nobody knows who fought. Everybody knows who lost: all of them."', k: 'place.bone_wind' },
        { t: '"Above the nations, there is the planet," a merchant from the east says, lowering his voice. "And they say even the planet is graded, by someone, somewhere." Nobody at the table believes him.', k: 'world.planet_grades' },
        { t: '"Great Heng sends people to buy our corpses for their formations," a corpse-master says. "They pay well and spit after."', k: 'world.great_heng' },
        { t: '"The best bodies come from the south," a refiner says. "From the edge of the sea nobody owns. Some of them walk up out of it by themselves."', k: 'place.abyssal_sea' },
      ].filter(l => !isConfirmed(s, l.k));
      const l = pick(s, lines.length ? lines : [{ t: 'Tonight the talk is only prices: a strong back, a clean skull, a good set of teeth.', k: '' }]); say(s, l.t); if (l.k) learnHere(s, l.k, 'overheard', { npcId: `moling:${l.k}` });
      pass(s, 1); back(s, 0.3);
    } },
    ...breathActions(['You breathe in the Corpse Court\'s guest rooms. The air is thick with something cold that is not quite qi.']),
    toKuquan,
    { id: 'home', to: 'riverfork', style: 'withdraw', text: 'Cross the desert back to Riverfork', run: s => goHome(s, 'riverfork', 'You cross back with a caravan of empty carts. They will come back full.') },
  ],
});
defineScene({
  id: 'ab.corpse',
  enter: s => say(s, 'A corpse refiner of the Corpse Court, a cheerful round woman with stitches across her own throat, looks you over. "Ten stones," she says, "or a promise of your body when you die. Most people choose the promise. Nobody keeps their body anyway."', 'narr', 'corpsemaster'),
  choices: () => [
    { id: 'pay', style: 'bargain', text: s => `Pay ten ${st(s)}`, req: s => s.char.stones < 10 ? 'Requires: 10' : null, run: s => { s.char.stones -= 10; apprentice(s); } },
    { id: 'promise', style: 'ruthless', text: 'Promise her your body when you die', hint: 'The Corpse Court always collects.', run: s => { s.flags.bodyPromised = true; apprentice(s); } },
    { id: 'no', style: 'withdraw', text: 'Walk out', run: s => { say(s, 'She waves cheerfully. "Come back when you are dead," she says. "Or before."'); back(s, 0); } },
  ],
});
function apprentice(s: GameState) {
  s.flags.corpseApprentice = s.t; goto(s, 'cc.arrive');
}

// ---------- Great Heng ----------
defineScene({
  id: 'heng',
  choices: () => [
    ...careerActions(),
    { id: 'dirt', text: 'Work as a Tier-Nine labourer', hint: 'Lowest pay, lowest street, no name.', run: s => { say(s, pick(s, ['You clean the gutters of a street where servants walk on the air. Your wage is a day\'s rice. Everybody calls you "Nine".', 'A Heng child throws a stone at you, and a Heng guard fines you for being hit by it.'])); coins(s, randInt(s, 2, 5)); bump(s, 'daoHeart', chance(s, 0.3) ? 1 : 0); pass(s, 1); back(s); } },
    { id: 'gate', style: 'observe', text: 'Watch the gate of the Heng Sword Court', run: s => {
      say(s, 'The outer disciples of the Heng Sword Court come and go on swords. Every one of them is past the layers. Every one of them is younger than you. One of them glances at you and you feel it in your bones, like the weight of a mountain leaning.', 'narr', 'hengcourt');
      if (layerOf(s) >= 1) { say(s, knowsTerm(s, 'Foundation') ? 'Foundation, all of them. Outer disciples. In Qianyu each of them would be an elder.' : 'At home, any one of them would be an elder.'); learnHere(s, 'cult.foundation', 'observation'); }
      learnHere(s, 'danger.realm_gap', 'observation'); learnHere(s, 'world.nation_tiers', 'observation'); bump(s, 'daoHeart', -1);
      pass(s, 1); back(s, 0.2);
    } },
    hengGate,
    southRoad, flySouth, eastRoad,
    { id: 'cave', style: 'bargain', text: s => `Rent a cave on a Heng spirit vein (a season, 6 ${st(s)})`, show: s => !!s.char.manual && s.char.roots.kind !== 'none' && isConfirmed(s, 'cult.qi'),
      req: s => s.char.stones < 6 ? 'Requires: 6' : null, hint: 'Air richer than any peak in Qianyu. The landlord treats you like a stray dog.', run: s => {
        s.char.stones -= 6; say(s, 'A cave on a real vein. The air is so rich it makes your teeth ache. A sign on the door says: NINES PAY DOUBLE.');
        cultivate(s, 3, monthlyGain(s) * 3 * 3); addTaint(s, 1); if (s.dead) return; s.flags.rentedVein = true; back(s, 0.25);
      } },
    { id: 'manual', style: 'bargain', text: s => `Buy the Heng outer method from the slip-market (200 ${st(s)})`, show: s => !!s.char.manual && s.char.manual !== 'hengBreath' && s.char.roots.kind !== 'none' && isConfirmed(s, 'cult.qi'),
      req: s => s.char.stones < 200 ? 'Requires: 200' : null, hint: 'The outer disciples\' method. Better than anything taught in Qianyu. Changing your method costs some of what you have built.', run: s => {
        s.char.stones -= 200; s.char.manual = 'hengBreath'; s.char.qi = Math.floor(s.char.qi * 0.7);
        say(s, `The slip is cold and the words go in like needles. ${MANUALS.hengBreath.desc} The breath you had to unlearn hurts more than the new one.`);
        chronicle(s, 'Bought the Heng Sword Court\'s outer method in Great Heng.'); back(s, 0);
      } },
    { id: 'listen', style: 'observe', text: 'Listen in a Heng teahouse (they let Nines stand at the back)', run: s => {
      const lines = [
        { t: '"Cangwu is a Grade Three planet," a scholar says to his students, as if it were nothing. "It was Grade Seven once, before the war. Nobody out there remembers it now."', k: 'world.planet_grades' },
        { t: '"There is one nation that rules the whole planet," a merchant says. "When its envoys come, even our old ancestor stands up."', k: 'world.planet_grades' },
        { t: '"The valley in the west, the Sunken Ruins? A children\'s game," a young disciple says. "Our ruins eat Foundation cultivators."', k: 'place.sunken_ruins' },
        { t: '"East of us is the Central Land," a merchant says. "Hundreds of nations, all of them above us, all of them graded. And over all of them, one that rules the world."', k: 'world.central_land' },
        { t: '"South of us the land just stops," an old sailor says. "Then the Abyssal Sea. No nation, no law. Our disciples go there to hunt, and to die where nobody will report it."', k: 'place.abyssal_sea' },
      ].filter(l => !isConfirmed(s, l.k));
      const l = pick(s, lines.length ? lines : [{ t: 'They are talking about a war between two nations whose names you have never heard. It is a small war, they say.', k: '' }]); say(s, l.t); if (l.k) learnHere(s, l.k, 'overheard', { npcId: `heng:${l.k}` });
      pass(s, 1); back(s, 0.3);
    } },
    ...breathActions(['You breathe in a Nines\' lodging house, ten to a room. Even here, the air is richer than any peak at home.']),
    { id: 'home', to: 'capital', style: 'withdraw', text: 'Take the Heng road back west to Qianyu', run: s => goHome(s, 'capital', 'Two months west. Each day the air gets thinner, and you understand a little better why everyone at home is so poor.') },
  ],
});
defineEvent({ id: 'hengCarriage', scene: 'ab.carriage', pool: 'heng', weight: 3, cooldown: 12 });
defineScene({
  id: 'ab.carriage',
  enter: s => say(s, 'A flying carriage comes down too low over the Nines\' street and its shadow passes over a porter, and the porter falls down and does not get up. The carriage does not stop. A Heng woman steps around the body, and then sees you looking, and frowns, as if you had done it.'),
  choices: () => [
    { id: 'help', style: 'mercy', text: 'Go to the porter', run: s => { say(s, 'He is dead without a mark on him. Just the shadow. You close his eyes. A guard fines you two copper for "obstructing".'); coins(s, -2); bump(s, 'daoHeart', 2); back(s, 0); } },
    { id: 'look', style: 'observe', text: 'Look at the carriage until it is out of sight', run: s => { say(s, 'You try to sense who is in it. For a moment, something in the carriage turns toward you, the way a man turns toward a fly, and turns away again. You find you have sat down in the street.'); learnHere(s, 'danger.realm_gap', 'experience'); back(s, 0); } },
    { id: 'away', style: 'withdraw', text: 'Keep your head down and walk on', run: s => { say(s, 'You walk on, like everyone. That is how you stay alive here.'); back(s, 0); } },
  ],
});
defineEvent({ id: 'hengPapers', scene: 'ab.papers', pool: 'heng', weight: 2, cooldown: 18 });
defineScene({
  id: 'ab.papers',
  enter: s => say(s, 'Two Heng guards stop you. "Papers, Nine." They pass a jade disc over your face. It glows faintly. "Tier Nine, and carrying more than a Nine should." They look at your bundle.'),
  choices: () => [
    { id: 'pay', style: 'bargain', text: s => `Pay the "carrying tax" (3 ${st(s)})`, req: s => s.char.stones < 3 ? 'Requires: 3' : null, run: s => { s.char.stones -= 3; say(s, 'They take it, and the papers are suddenly in order.'); back(s, 0); } },
    { id: 'argue', style: 'force', text: 'Argue', run: s => { say(s, 'One of them hits you once, not hard. It is enough. You wake in the gutter with your bundle gone through.'); s.char.stones = Math.floor(s.char.stones / 2); if (hurt(s, 10, 'Beaten to death by Heng guards')) return; back(s, 0); } },
  ],
});
