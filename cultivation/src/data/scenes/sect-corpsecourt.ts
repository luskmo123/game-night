// THE CORPSE COURT (Mo Ling, Tier 9) — devil cultivators who are honest about it.
// Tone: cheerful, practical, nobody lies. They talk about the dead the way farmers talk about vegetables.
// Rank is counted in the corpses you have refined. The price of everything is, in the end, your body.
import { roomForPet } from '../pets';
import { defineScene, goto, check, bump, remember, stat, nameOf, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, canEstablish, addTaint, inFoundation } from '../../engine/cultivation';
import { learnHere } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { joinSect, person, cultivateAction, giveManual, desertAction } from './sect-common';
import { giveArt, stonesWord } from './foundation';
import { after } from './flow';

const back = (s: GameState, p = 0.3) => after(s, 'sect:corpsecourt', p);
const st = (s: GameState) => stonesWord(s);
const refined = (s: GameState) => s.flags.corpsesRefined || 0;
const WORKSHOP: Record<string, string> = { bone: 'the bone workshop', skin: 'the skin workshop', thread: 'the thread workshop' };

defineScene({
  id: 'cc.arrive',
  enter: s => {
    say(s, 'THE CORPSE COURT', 'head', 'corpsemaster');
    say(s, 'The Court is under the black city, in halls cut into cold rock. Bodies on hooks, bodies on tables, bodies walking past carrying other bodies. A cheerful round woman with stitches across her throat takes your arm like an aunt. "Mind the drains," she says. "Everything here is useful. Even you."');
    joinSect(s, 'corpsecourt', 'apprentice');
    person(s, 'he', 'Refiner He', 'female', 70, 'refiner', 'smiling', 200, 'corpsecourt');
    person(s, 'kulou', 'Old Kulou', 'male', 260, 'master of the Court', 'cold', 400, 'corpsecourt');
    person(s, 'shuang', 'Little Shuang', 'female', 16, 'apprentice', 'honest', 120, 'corpsecourt');
    learnHere(s, 'sect.corpsecourt', 'observation');
    if (!s.char.manual && s.char.roots.kind !== 'none') giveManual(s, 'corpseBreath', `${nameOf(s, 'he', 'Refiner He')} teaches you to breathe the way the dead would, if they could.`);
    s.flags.corpseApprentice = s.flags.corpseApprentice || s.t;
  },
  choices: () => [{ id: 'begin', text: 'Take the apron you are given', run: s => { say(s, `A girl with bone dust in her hair waves from across the hall. "${nameOf(s, 'shuang', 'Little Shuang')}," she calls. "You can have the table next to mine. The last one walked off."`); pass(s, 1); if (s.dead) return; goto(s, 'sect.corpsecourt'); } }],
});

defineScene({
  id: 'sect.corpsecourt',
  choices: () => [
    { id: 'buy', style: 'bargain', text: s => `Buy a body from the Sunfall carts (3 ${st(s)})`, req: s => s.char.stones < 3 ? 'Requires: 3' : null, hint: 'Sunfall sells its dead by the cartload. Nobody asks.', run: s => {
      s.char.stones -= 3; s.flags.bodies = (s.flags.bodies || 0) + 1;
      say(s, pick(s, ['A soldier, young, with a sun branded on his hand. You check: it is not anyone you know.', 'An old woman, light as a bundle of sticks. Good bones, the carter says. He is right.']));
      pass(s, 1); if (s.dead) return; back(s, 0.2);
    } },
    { id: 'dig', style: 'ruthless', text: 'Go out into the Bone Wind Desert for bodies', hint: 'Free. The desert has its own opinion.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (chance(s, 0.35)) { say(s, 'The body you dig up sits up before you have finished digging.'); startFight(s, 'boneWalker'); return; }
      s.flags.bodies = (s.flags.bodies || 0) + 1; say(s, 'Three days of digging in bone sand. You bring back someone very old and very dry. Refiner He is delighted.'); back(s, 0.2);
    } },
    { id: 'refine', style: 'ruthless', text: 'Refine a body at your table', show: s => (s.flags.bodies || 0) > 0, hint: 'Karma. Grey. Rank.', run: s => {
      s.flags.bodies -= 1; pass(s, 1); if (s.dead) return; s.char.karma += 0.5; addTaint(s, 2);
      if (check(s, stat(s, 'comprehension') + stat(s, 'daoHeart') / 2 + refined(s) * 3, 55)) {
        s.flags.corpsesRefined = refined(s) + 1; s.sect!.contribution += 10;
        if (!s.char.beast && roomForPet(s)) { s.char.beast = { name: pick(s, ['Silent One', 'the Porter', 'Old Bones']), kind: 'refined corpse', power: 50 + layerOf(s) * 5, bornT: s.t }; say(s, `It sits up when you say its new name: ${s.char.beast.name}. It will follow you now.`, 'death'); chronicle(s, 'Refined my first corpse in the Corpse Court.'); }
        else if (s.char.beast) { s.char.beast.power += 12; s.char.stones += 4; say(s, `It sits up. It is sold before supper to a Sunfall officer for four ${st(s)}. ${s.char.beast.name} watches it go.`); }
      } else say(s, 'It sits up, looks at you, and lies down again forever. Refiner He pats your shoulder. "Everyone ruins their first dozen," she says.');
      back(s, 0.2);
    } },
    ...cultivateAction('corpsecourt', ['You breathe in the cold rock under the city. Something old and grey comes in with every breath, fast and heavy.', 'You breathe at your table, between two bodies that are waiting for you. They are very patient.']),
    { id: 'kulou', style: 'observe', text: s => `Sit at ${nameOf(s, 'kulou', 'Old Kulou')}'s feet while he talks`, show: s => !!s.npcs.kulou?.alive, run: s => {
      const lines = [
        { t: `"Righteous sects use corpses too," ${nameOf(s, 'kulou', 'Old Kulou')} says, picking his teeth with a finger bone. "For formations. For pills. They just say a prayer first."`, k: '' },
        { t: `"Above the core there is a soul that can leave the body," he says. "I have one. You can see where it came out." He taps the bare bone of his face.`, k: 'cult.nascent_soul' },
        { t: `"Cangwu is a Grade Three world," he says. "The dead here are Grade Three dead. Out there, among the stars, there are dead worth more than this whole country."`, k: 'world.planet_grades' },
      ];
      const l = pick(s, lines); say(s, l.t); if (l.k) learnHere(s, l.k, 'conversation', { npcId: 'kulou' });
      if (chance(s, 0.2)) bump(s, 'comprehension', 1); pass(s, 1); if (s.dead) return; back(s, 0.25);
    } },
    { id: 'shuang', style: 'mercy', text: s => `Work beside ${nameOf(s, 'shuang', 'Little Shuang')}`, show: s => !!s.npcs.shuang?.alive, run: s => {
      say(s, pick(s, [`${nameOf(s, 'shuang', 'Little Shuang')} explains, with great joy, how the knee works. She has never been happier. You find you like her.`, `${nameOf(s, 'shuang', 'Little Shuang')} asks you what it is like to have a mother. She is not being cruel. She has never had one, and she is curious.`]), 'warm');
      remember(s, s.npcs.shuang, 'worked beside me', 6); pass(s, 1); if (s.dead) return; back(s, 0.25);
    } },
    { id: 'workshop', style: 'observe', text: s => `Work in ${WORKSHOP[s.sect!.peak!]}`, show: s => !!s.sect?.peak, run: s => {
      const w = s.sect!.peak!;
      if (w === 'bone' && !s.char.arts.includes('boneHide') && !s.char.scrolls.includes('boneHide') && layerOf(s) >= 1) giveArt(s, 'boneHide', 'The bone workshop teaches its people to grow a little bone under the skin, where it is useful.');
      else if (w === 'skin' && !s.char.arts.includes('skinMask') && !s.char.scrolls.includes('skinMask') && layerOf(s) >= 1) giveArt(s, 'skinMask', 'The skin workshop teaches you to wear a face over your own breath, so nobody can see what is inside.');
      else if (w === 'thread' && s.char.beast) { s.char.beast.power += 8; say(s, `You re-thread ${s.char.beast.name}'s soul a little tighter. It moves faster now, and looks at you more.`); }
      else say(s, pick(s, ['A month of sorting knuckle bones by size.', 'You scrape a skin for a month. It is good skin.', 'You learn which threads in a body are for walking and which are for remembering.']));
      s.sect!.contribution += 4; pass(s, 1); if (s.dead) return; back(s, 0.2);
    } },
    { id: 'promote', style: 'plain', text: s => s.sect?.rank === 'apprentice' ? 'Present your first corpse to the Court (stitcher)' : s.sect?.rank === 'stitcher' ? 'Present three corpses to the Court (refiner)' : 'Stand before Old Kulou as a corpse master',
      show: s => ['apprentice', 'stitcher'].includes(s.sect?.rank || '') || (s.sect?.rank === 'refiner' && inFoundation(s)),
      req: s => { const r = s.sect?.rank; const need = r === 'apprentice' ? 1 : r === 'stitcher' ? 3 : 0; return refined(s) < need ? `Requires: ${need} corpse${need > 1 ? 's' : ''} refined` : r === 'stitcher' && layerOf(s) < 5 ? 'Requires: the fifth layer' : null; },
      run: s => { const r = s.sect!.rank, next = r === 'apprentice' ? 'stitcher' : r === 'stitcher' ? 'refiner' : 'corpse master'; s.sect!.rank = next; say(s, `${nameOf(s, 'kulou', 'Old Kulou')} looks at your work for a long time and then laughs, delighted. "${next}," he says. "Good. Now you are useful, and so you are safe. For now."`); chronicle(s, `Became a ${next} of the Corpse Court.`); back(s, 0); } },
    { id: 'foundpill', style: 'ruthless', text: 'Sign your body over to the Court, now, for a jade box', show: s => canEstablish(s) && !s.flags.courtPill,
      hint: 'Nobody keeps their body anyway, Refiner He says. She means it kindly.', run: s => {
        s.flags.courtPill = true; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1;
        if (s.flags.bodyPromised) { s.char.karma += 3; say(s, `"Your body is already ours," ${nameOf(s, 'kulou', 'Old Kulou')} says. "So this time, the soul." He writes it down. You feel it, like a thread tied to the back of your mind.`, 'death'); s.flags.soulPromised = true; }
        else { s.flags.bodyPromised = true; say(s, `${nameOf(s, 'he', 'Refiner He')} measures you from head to foot, writes it all down, and gives you the box. "Don't damage it," she says. "It's ours now."`); }
        learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'kulou' }); chronicle(s, 'Signed myself over to the Corpse Court for a Foundation Pill.'); back(s, 0);
      } },
    { id: 'rest', text: 'Rest in the cold room', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'The cold room keeps the bodies fresh. It works on you too.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 8); pass(s, 1); back(s, 0.1); } },
    desertAction('corpsecourt', 'Walk out into the desert and keep walking'),
  ],
});

// ---------- the workshops (division) ----------
defineEvent({ id: 'ccWorkshop', scene: 'cc.workshop', pool: 'sect:corpsecourt', weight: 8, once: true, cond: s => !s.sect?.peak && s.t - (s.sect?.joinedT || 0) >= 4 });
defineScene({
  id: 'cc.workshop',
  enter: s => say(s, `${nameOf(s, 'he', 'Refiner He')} walks you through the three workshops, cheerfully, holding your elbow. "Bone, skin or thread," she says. "Bone makes you hard. Skin makes you anyone. Thread makes your dead love you. Choose, and then I will choose."`),
  choices: () => [ws('bone', 'Bone', 'Hard, slow, patient.'), ws('skin', 'Skin', 'Faces, and the breath under them.'), ws('thread', 'Thread', 'Your dead get stronger, and more attached.')],
});
function ws(id: string, text: string, hint: string): ChoiceDef {
  return { id, text, hint, style: 'plain', run: s => { const got = check(s, refined(s) * 10 + stat(s, 'luck'), 45) ? id : pick(s, ['bone', 'skin', 'thread']); s.sect!.peak = got; say(s, got === id ? '"Good choice," she says. "I would have chosen it too."' : `"No," she says, kindly. "${WORKSHOP[got]}. Trust me."`); chronicle(s, `Was given to ${WORKSHOP[got]} of the Corpse Court.`); pass(s, 1); if (s.dead) return; back(s, 0); } };
}

// ---------- events ----------
defineEvent({ id: 'ccWakes', scene: 'cc.wakes', pool: 'sect:corpsecourt', weight: 3, cooldown: 24, cond: s => !!s.char.beast && s.char.beast.kind === 'refined corpse' });
defineScene({
  id: 'cc.wakes',
  enter: s => say(s, `In the night ${s.char.beast!.name} stands at the end of your mat and says, quite clearly, a woman's name. Then it says, "Please." Then it says nothing at all, and waits for an order.`, 'narr', 'corpsewake'),
  choices: () => [
    { id: 'free', style: 'mercy', text: 'Cut its threads and let it go', hint: 'You will have to begin again.', run: s => { say(s, `It lies down. For a moment, before it is only a body, it looks grateful. ${nameOf(s, 'shuang', 'Little Shuang')} does not understand why you did it, and asks, and you cannot tell her.`, 'warm'); s.char.beast = null; bump(s, 'daoHeart', 4); s.char.karma = Math.max(0, s.char.karma - 1); chronicle(s, 'Let a refined corpse go when it remembered a name.'); back(s, 0); } },
    { id: 'keep', style: 'ruthless', text: 'Tighten the thread of remembering', run: s => { say(s, 'You tighten it. The name goes away. It is a very good corpse after that.'); s.char.beast!.power += 6; s.char.karma += 1; back(s, 0); } },
  ],
});
defineEvent({ id: 'ccShuang', scene: 'cc.shuang', pool: 'sect:corpsecourt', weight: 2, once: true, cond: s => !!s.npcs.shuang?.alive && s.t - (s.sect?.joinedT || 0) >= 12 });
defineScene({
  id: 'cc.shuang',
  enter: s => say(s, `${nameOf(s, 'shuang', 'Little Shuang')} is crying at her table, which you have never seen. The body on it is a boy of about ten. "My brother," she says. "From the carts. I never met him. They told me today. I am going to make him perfect."`),
  choices: () => [
    { id: 'help', style: 'mercy', text: 'Help her', run: s => { say(s, 'You work all night together. In the morning the boy sits up and holds her hand, because that is what she made him to do. She is happier than you have ever seen anyone.', 'warm'); remember(s, s.npcs.shuang, 'helped me make my brother', 30, 6); back(s, 0); } },
    { id: 'bury', style: 'mercy', text: 'Tell her she could bury him instead', run: s => { say(s, `${nameOf(s, 'shuang', 'Little Shuang')} stares at you. "Bury him?" she says. "Waste him?" She does not speak to you for a month. Then one day she asks what burying is like, and listens to the answer for a long time.`); remember(s, s.npcs.shuang, 'told me to bury him', 5, 4); bump(s, 'daoHeart', 2); back(s, 0); } },
  ],
});
defineEvent({ id: 'ccRaid', scene: 'cc.raid', pool: 'sect:corpsecourt', weight: 2, cooldown: 36, cond: s => layerOf(s) >= 1 });
defineScene({
  id: 'cc.raid',
  enter: s => say(s, 'Bells in the black city. Righteous cultivators from a sect in Sunfall have come down the stairs into the Court to "cleanse" it, with white banners and burning swords. The dead are getting up off the tables to meet them.'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Fight beside the dead', run: s => startFight(s, 'cleanser', cultivatorStats(layerOf(s) + randInt(s, 0, 2))) },
    { id: 'hide', style: 'withdraw', text: 'Hide in the cold room among the bodies', run: s => { if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 50)) say(s, 'You lie very still among the bodies. A cleanser walks down the row, stabbing each one. He stops one body before you. The bells stop.'); else { say(s, 'He does not stop one body before you.'); s.char.health = Math.max(1, s.char.health - 18); s.char.injuredMonths = 6; } back(s, 0); } },
  ],
});
defineFoe({
  id: 'cleanser', name: 'a cleanser in white', kind: 'cultivator', power: 70, hp: 60, speed: 60, layer: 3, lethal: true, human: true, talk: 'plead', fleesAt: 0.2,
  trick: 'Throw a corpse at him', deathCause: 'Cleansed by a righteous sect in the Corpse Court', avenger: 'his sect, who keep lists',
  hits: ['A burning sword opens you from shoulder to hip.', 'He says a prayer while he hits you.', 'White fire runs along the blade and into you.'],
  misses: ['A dead man steps between you and takes it.', 'He hesitates, looking at what you are.'],
  end: (s, how) => {
    if (how === 'killed' || how === 'won' || how === 'robbed') { s.char.stones += randInt(s, 3, 8); s.flags.bodies = (s.flags.bodies || 0) + 1; say(s, `Afterwards ${nameOf(s, 'he', 'Refiner He')} looks at his body with professional interest. "Righteous bones," she says. "They always set so well." He is yours to refine.`); s.sect!.contribution += 20; }
    else say(s, 'The raid ends the way they all do: the cleansers go home, fewer, and the Court sweeps up, and keeps what is useful.');
    back(s, 0);
  },
});
