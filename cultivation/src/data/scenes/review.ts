// THE REVIEW (WORLD_BIBLE §7.3, ~60): Great Heng's envoys come to "absorb" Qianyu, and a Grading Assembly
// is called. A nation's grade is the strength of its strongest person. Qianyu's ancestor is dead; unless
// someone stands for it, Qianyu stops existing. The world decides this on its own (engine/world.ts);
// the player can change it by standing (Golden Core), by misleading the reviewers, by bribing them, or by
// kneeling first and taking the governor's seat. Afterwards the world is different everywhere.
import { defineScene, goto, check, bump, stat, nameOf, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { learnHere } from '../../engine/knowledge';
import { happened } from '../../engine/world';
import { joinSect, SECT_NAME } from './sect-common';
import { stonesWord } from './foundation';
import { after } from './flow';

const fate = (s: GameState) => s.flags.qianyuFate as undefined | 'absorbed' | 'spared' | 'kept' | 'risen';
const open = (s: GameState) => happened(s, 'greatHeng') && !fate(s);
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);
const QIANYU_SECTS = ['coldpine', 'crimson', 'hollowbell', 'blacksilk'];
const backTo = (s: GameState, p = 0) => after(s, s.sect ? `sect:${s.sect.id}` : s.location, p);

// ---------- before the review: the sects look for someone to stand ----------
for (const pool of ['capital', ...QIANYU_SECTS.map(x => `sect:${x}`)])
  defineEvent({ id: `rvCall:${pool}`, scene: 'rv.call', pool, weight: 12, once: true, cond: s => open(s) && pastQi(s) && !s.flags.reviewAsked });
defineScene({
  id: 'rv.call',
  enter: s => {
    s.flags.reviewAsked = true;
    say(s, 'THE PALACE OF LONG BREATH', 'head', 'longbreath');
    say(s, 'Everyone in Qianyu who is past the layers is called to the Palace of Long Breath. There are eleven of you. The heads of the sects that are left sit in a row with nothing in front of them, not even tea.');
    say(s, '"The review is in three years," one of them says. "A nation is what its strongest person is. Our strongest person is dead. Unless someone with a Golden Core stands before the Assembly for Qianyu, there will be no Qianyu." Nobody looks at anybody.');
    learnHere(s, 'world.grading', 'conversation', { npcId: 'sect-heads' });
  },
  choices: () => [
    { id: 'stand', style: 'force', text: 'Say you will stand for Qianyu', show: s => inCore(s), hint: 'Before the Assembly, they weigh you. Everyone watches.', run: s => {
      s.flags.reviewChampion = true; say(s, 'They stand up, all of them, and bow to you. Old men who would have had you killed ten years ago bow to you. It means nothing yet.'); chronicle(s, 'Said I would stand for Qianyu before the Grading Assembly.'); backTo(s);
    } },
    { id: 'try', style: 'plain', text: 'Say you will try to form a core in time', show: s => inFoundation(s), hint: 'Three years. You know how long a core takes.', run: s => {
      s.flags.reviewHope = true; say(s, 'Nobody laughs. That is worse than laughing. "Then go and sit," one of them says, and hands you a pouch. It is the last money in his treasury.'); s.char.stones += 40; backTo(s);
    } },
    { id: 'silent', style: 'withdraw', text: 'Say nothing, and leave when the others leave', run: s => { say(s, 'You leave with the others. Outside, nobody speaks. A few go east that night, to Great Heng, to be early.'); backTo(s); } },
    { id: 'sell', style: 'ruthless', text: 'Go to the envoy\'s house that night and tell her who in Qianyu is worth keeping', hint: 'Heng pays for maps.', run: s => {
      s.flags.reviewGuided = true; s.char.stones += 80; s.char.karma += 2;
      say(s, 'A servant with a parasol takes your list without reading it, and gives you a pouch without counting it. You did not see the envoy. You did not need to.', 'death');
      chronicle(s, 'Sold the names of Qianyu\'s cultivators to Great Heng.'); backTo(s);
    } },
  ],
});

/** In the capital while the review is pending: two quieter ways to change it. */
export const REVIEW_ACTIONS: ChoiceDef[] = [
  { id: 'misguide', style: 'deceive', text: 'Offer to guide Great Heng\'s reviewers', show: s => open(s) && layerOf(s) >= 1 && !s.flags.reviewMisled && !s.flags.reviewCaught && !s.flags.reviewGuided,
    hint: 'They want a local who knows which valleys have veins. You could show them the wrong ones.', run: s => goto(s, 'rv.guide') },
  { id: 'bribe', style: 'bargain', text: s => `Pay the parasol-bearer to lose the file (300 ${stonesWord(s)})`, show: s => open(s) && !s.flags.reviewBribed,
    req: s => s.char.stones < 300 ? 'Requires: 300' : null, hint: 'Heng servants are paid badly, for Heng. It may buy a century. It may buy nothing.', run: s => {
      s.char.stones -= 300; s.flags.reviewBribed = true;
      say(s, 'The parasol-bearer takes the stones into her sleeve without looking at them. "Files get lost," she says. "Sometimes they get found."');
      chronicle(s, 'Bribed a servant of Great Heng to lose Qianyu\'s file.'); after(s, 'capital', 0);
    } },
];
defineScene({
  id: 'rv.guide',
  enter: s => say(s, 'For a season you walk ahead of three reviewers in plain grey. They never sweat, never eat, never get tired. They ask the same question in every valley: "Where is the vein?"'),
  choices: () => [
    { id: 'wrong', style: 'deceive', text: 'Show them the poor valleys and the dead veins', hint: 'If they notice, you will not get a second chance.', run: s => {
      pass(s, 3); if (s.dead) return;
      if (check(s, s.char.learning + stat(s, 'luck') / 2 + (s.flags.luNotes ? 10 : 0), 65)) {
        s.flags.reviewMisled = true; say(s, 'You walk them through every barren place in the country. Their notes get shorter. On the last day the senior reviewer writes one line and closes the book. You read it upside down: "Not worth the trouble."', 'warm');
        bump(s, 'daoHeart', 4); chronicle(s, 'Led Great Heng\'s reviewers through the poorest of Qianyu.');
      } else {
        s.flags.reviewCaught = true; say(s, 'In the ninth valley the senior reviewer stops and puts two fingers on the ground. "Vein," he says. Then he looks at you. He does not do anything else. He does not need to: the next morning you cannot stand.', 'death');
        s.char.health = Math.max(1, s.char.health - 25); s.char.injuredMonths = 12; bump(s, 'daoHeart', -3);
      }
      after(s, 'capital', 0);
    } },
    { id: 'true', style: 'plain', text: 'Show them the truth', run: s => { pass(s, 3); if (s.dead) return; s.flags.reviewGuided = true; s.char.stones += 50; say(s, 'You show them everything. They pay well. They do not thank you.'); after(s, 'capital', 0); } },
  ],
});

// ---------- the Assembly: standing for Qianyu ----------
defineScene({
  id: 'rv.assembly',
  enter: s => {
    delete s.flags.assemblyPending; s.location = 'heng';
    say(s, 'THE GRADING ASSEMBLY', 'head', 'assembly');
    say(s, 'A white hall in Great Heng with no roof and no walls, only pillars and sky. Forty small nations are reviewed today. Each sends its strongest person to the middle of the floor, and the old woman with the parasol looks at them, and they are weighed.');
    say(s, 'The man before you is from a nation you have never heard of. He kneels before she has finished looking. His nation is a province by noon.');
    learnHere(s, 'world.grading', 'observation');
  },
  choices: () => [
    { id: 'stand', style: 'force', text: 'Walk to the middle and stand', run: s => weigh(s, 0) },
    { id: 'burn', style: 'force', text: 'Stand, and burn years of your life to stay standing', hint: 'Decades. Gone.', run: s => { s.char.lifespan = Math.max(Math.ceil(s.char.ageMonths / 12) + 1, s.char.lifespan - 60); weigh(s, 25); } },
    { id: 'kneel', style: 'ruthless', text: 'Kneel first, and offer her Qianyu', hint: 'Heng needs governors for provinces.', run: s => {
      s.flags.qianyuFate = 'absorbed'; s.flags.governor = true; s.char.karma += 3;
      say(s, 'You kneel before she looks at you. She stops, mildly surprised. "Sensible," she says. "Qianyu Province will need someone who knows where the veins are." You are given a jade seal. It is warm.', 'death');
      chronicle(s, 'Knelt at the Grading Assembly and gave Qianyu to Great Heng. Became its governor.'); s.location = 'capital'; after(s, 'capital', 0);
    } },
  ],
});
function weigh(s: GameState, extra: number) {
  const score = s.char.core * 8 + s.char.stage * 5 + stat(s, 'daoHeart') / 2 + extra - s.char.karma * 2;
  say(s, 'She looks at you. It is like the sky leaning on you. Your knees bend. Your core rings like a struck bowl.');
  if (s.char.core >= 7 && check(s, score, 105)) {
    s.flags.qianyuFate = 'risen'; say(s, 'You do not kneel. After a long time she closes the parasol. "Tier Eight," she says, and the hall goes very quiet. A Tier Nine has not risen in this hall in four hundred years.', 'warm');
    chronicle(s, 'Stood before the Grading Assembly. Qianyu rose to Tier Eight.'); bump(s, 'daoHeart', 8);
  } else if (check(s, score, 60)) {
    s.flags.qianyuFate = 'kept'; say(s, 'You do not kneel. Blood runs out of your nose and ears and you do not kneel. "Tier Nine," she says at last, bored, and looks at the next one. Qianyu still exists.', 'warm');
    chronicle(s, 'Stood before the Grading Assembly. Qianyu remained a nation.'); bump(s, 'daoHeart', 5);
    s.char.health = Math.max(1, s.char.health - Math.floor(s.char.maxHealth * 0.3)); s.char.injuredMonths = 6;
  } else {
    s.flags.qianyuFate = 'absorbed'; say(s, 'Your knees reach the floor. You did not decide it. They did. Somewhere a clerk writes "Qianyu Province".', 'death');
    chronicle(s, 'Knelt before the Grading Assembly. Qianyu was absorbed into Great Heng.');
    s.char.health = Math.max(1, s.char.health - Math.floor(s.char.maxHealth * 0.5)); s.char.injuredMonths = 12; bump(s, 'daoHeart', -8);
  }
  s.location = 'capital'; after(s, 'capital', 0);
}

// ---------- afterwards: Qianyu Province ----------
defineEvent({ id: 'rvGoverned', scene: 'rv.governed', pool: 'capital', weight: 20, once: true, cond: s => fate(s) === 'absorbed' });
defineScene({
  id: 'rv.governed',
  enter: s => {
    say(s, 'QIANYU PROVINCE', 'head', 'province');
    say(s, s.flags.governor
      ? 'Your seal hangs from your belt. The emperor kneels to it. The sect heads kneel to it. Heng clerks in grey stand behind your chair and correct your arithmetic.'
      : 'Heng banners hang on the Avenue of Nine Gates. The emperor has a new title, Prefect, and a Heng clerk who stands behind his chair. The sect banners were burned in a pile in the square. Nobody watched.');
    learnHere(s, 'world.grading', 'observation'); chronicle(s, 'Saw Qianyu become a province of Great Heng.');
  },
  choices: () => [{ id: 'go', text: 'Go on', run: s => after(s, 'capital', 0) }],
});
defineEvent({ id: 'rvChildren', scene: 'rv.children', pool: 'village', weight: 20, once: true, cond: s => fate(s) === 'absorbed' });
defineScene({
  id: 'rv.children',
  enter: s => say(s, 'Heng collectors come to the reed country with a black stone, the way the mountain people used to, and test every child. The ones with roots go east in a covered cart. They will be Nines. Their mothers walk behind the cart as far as the county road, and then stand there.', 'narr', 'collectors'),
  choices: () => [
    { id: 'watch', style: 'withdraw', text: 'Watch the cart go', run: s => { bump(s, 'daoHeart', -1); after(s, 'village', 0); } },
    { id: 'hide', style: 'mercy', text: 'Hide a child in the marsh until they leave', hint: 'If they count wrong, they will count again.', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 55)) { say(s, 'You lie in the reeds with a girl of nine until the cart has gone. She does not cry once. Her mother never says thank you. She does not have to.', 'warm'); bump(s, 'daoHeart', 3); }
      else { say(s, 'They count again. They find her. They find you. They do not punish you; they only take her, while you watch. That is the punishment.', 'death'); bump(s, 'daoHeart', -3); }
      after(s, 'village', 0);
    } },
  ],
});
for (const id of QIANYU_SECTS) defineEvent({ id: `rvBranch:${id}`, scene: 'rv.branch', pool: `sect:${id}`, weight: 20, once: true, cond: s => fate(s) === 'absorbed' && s.sect?.id === id });
defineScene({
  id: 'rv.branch',
  enter: s => {
    const lost = Math.floor(s.char.stones * 0.3); s.char.stones -= lost;
    say(s, `A Heng clerk sits in the ${SECT_NAME[s.sect!.id]}'s hall with a ledger. Everything is counted: the veins, the pills, the people. A third of every pouch goes east. ${lost ? `Yours too: ${lost} ${stonesWord(s)}.` : 'Your pouch is too thin to be worth counting.'} The sect is a branch of the Heng Sword Court now. The elders are its servants.`, 'narr', 'province');
  },
  choices: () => [
    { id: 'stay', style: 'withdraw', text: 'Stay, and be a branch disciple', run: s => { say(s, 'Nothing changes, except everything. You still sweep the same floors. Now there is somebody above the people above you.'); after(s, `sect:${s.sect!.id}`, 0); } },
    { id: 'east', style: 'plain', text: 'Go east with the first cart and be a Nine in the real Court', hint: 'Richer air. Lower floor.', run: s => {
      say(s, `The ${SECT_NAME[s.sect!.id]} lets you go without a word. Nobody hunts deserters any more. Nobody cares enough.`);
      s.sect = null; s.flags.hengRank = 'Nine servant'; joinSect(s, 'hengcourt', 'Nine servant'); s.sect!.peak = undefined; pass(s, 1); if (s.dead) return; goto(s, 'hc.arrive');
    } },
    { id: 'leave', style: 'withdraw', text: 'Walk out, and be nobody\'s', run: s => { say(s, 'You walk out of the gate in daylight. A Heng clerk writes down that you left. That is all.'); s.sect = null; s.location = 'riverfork'; after(s, 'riverfork', 0); } },
  ],
});

// ---------- afterwards: Qianyu kept, or risen ----------
defineEvent({ id: 'rvKept', scene: 'rv.kept', pool: 'capital', weight: 20, once: true, cond: s => fate(s) === 'kept' || fate(s) === 'risen' || fate(s) === 'spared' });
defineScene({
  id: 'rv.kept',
  enter: s => {
    const f = fate(s);
    if (f === 'spared') say(s, 'The envoy\'s house in the capital is empty. The review is over. The book said "Not worth the trouble", and so Qianyu is left as it was: poor, small, and its own. The sect heads hold a feast. Nobody at the feast knows who to thank.', 'narr', 'longbreath');
    else {
      say(s, 'THE ANCESTOR OF QIANYU', 'head', 'longbreath');
      say(s, f === 'risen' ? 'The bells of the capital ring for nine days, as they did when the old one died. This time they ring for you. Qianyu is Tier Eight. Sunfall sends an envoy to ask for peace.' : 'The bells of the capital ring once. The sect heads meet you at the gate of the Palace of Long Breath and give you the key. It is yours now: the palace, and the carts of medicine, and the country.');
      s.flags.qianyuAncestor = true; chronicle(s, f === 'risen' ? 'Became the ancestor of Qianyu. Qianyu is Tier Eight.' : 'Became the ancestor of Qianyu.');
    }
    learnHere(s, 'world.grading', 'observation');
  },
  choices: () => [{ id: 'go', text: 'Go on', run: s => after(s, 'capital', 0) }],
});
defineEvent({ id: 'rvTribute', scene: 'rv.tribute', pool: 'capital', weight: 4, cooldown: 12, cond: s => !!s.flags.qianyuAncestor || !!s.flags.governor });
for (const id of QIANYU_SECTS) defineEvent({ id: `rvTribute:${id}`, scene: 'rv.tribute', pool: `sect:${id}`, weight: 3, cooldown: 12, cond: s => !!s.flags.qianyuAncestor || !!s.flags.governor });
defineScene({
  id: 'rv.tribute',
  enter: s => {
    const n = (s.flags.qianyuFate === 'risen' ? 40 : 20) + randInt(s, 0, 10);
    s.char.stones += n;
    say(s, s.flags.governor
      ? pick(s, [`The province's tribute passes through your hands on its way east. ${n} ${stonesWord(s)} stay in them. The Heng clerk does not see. Or he does, and writes it down for later.`, `A county magistrate brings you ${n} ${stonesWord(s)} and a list of names he wants punished. You keep the stones.`])
      : pick(s, [`The sects send the year's tribute to the Palace of Long Breath: ${n} ${stonesWord(s)}, counted twice, and a letter asking you to live a long time.`, `A cart arrives with ${n} ${stonesWord(s)} and a sect head's youngest son, who would like to be your disciple. You send the son back.`]));
    if (s.flags.governor) s.char.karma += 0.5;
  },
  choices: () => [{ id: 'go', text: 'Go on', run: s => backTo(s) }],
});
defineEvent({ id: 'rvHeng', scene: 'rv.hengpost', pool: 'capital', weight: 2, cooldown: 24, cond: s => s.flags.qianyuFate === 'risen' && !!s.flags.qianyuAncestor && !s.flags.hengNoticed });
defineScene({
  id: 'rv.hengpost',
  enter: s => { s.flags.hengNoticed = true; say(s, 'A letter on white jade arrives from Great Heng. It congratulates Qianyu on its new tier. It is signed by the old woman with the parasol. At the bottom, in smaller writing: "We will review it again."'); learnHere(s, 'world.great_heng', 'conversation', { npcId: 'heng:letter' }); },
  choices: () => [{ id: 'go', text: 'Put the letter away', run: s => after(s, 'capital', 0) }],
});

// ---------- the soul you sold (Corpse Court) ----------
defineEvent({ id: 'ccThread', scene: 'cc.thread', pool: 'thread', weight: 1, cooldown: 24 });
defineScene({
  id: 'cc.thread',
  enter: s => { s.flags.threadT = s.t; say(s, `In the middle of the night something pulls at the back of your mind, gently, the way a fisherman tests a line. West. Toward Mo Ling. ${nameOf(s, 'kulou', 'Old Kulou')} does not need you yet. He is only checking the knot.`, 'death', 'corpsewake'); },
  choices: () => [
    { id: 'go', style: 'withdraw', text: 'Follow the thread back to the Court', run: s => {
      say(s, 'You walk west across the bone sand. At the Court nobody punishes you. Refiner He gives you your old apron back. "Everybody comes home," she says.');
      s.flags.deserter = undefined; joinSect(s, 'corpsecourt', 'apprentice'); pass(s, 2); if (s.dead) return; goto(s, 'sect.corpsecourt');
    } },
    { id: 'cut', style: 'force', text: 'Take hold of the thread and cut it', hint: 'It is tied to your soul. So is the knife.', run: s => {
      if (check(s, stat(s, 'daoHeart') + (inCore(s) ? 25 : inFoundation(s) ? 10 : 0), 75)) { say(s, 'You cut it. Far away, under the black city, an old man laughs, delighted. "Good," you hear him say. "Now you are worth refining."', 'warm'); delete s.flags.soulPromised; bump(s, 'daoHeart', 6); chronicle(s, 'Cut the Corpse Court\'s thread from my soul.'); }
      else { say(s, 'The knife goes into you. For a month you do not know your own name. When it comes back, the thread is still there, a little tighter.', 'death'); s.char.qi = Math.floor(s.char.qi * 0.75); s.char.health = Math.max(1, s.char.health - 15); s.char.injuredMonths = 3; }
      backTo(s);
    } },
    { id: 'ignore', style: 'plain', text: 'Lie still until it stops', run: s => { say(s, 'It stops at dawn. It will come again.'); backTo(s); } },
  ],
});
defineEvent({ id: 'rvDelayed', scene: 'rv.delayed', pool: 'capital', weight: 20, once: true, cond: s => !!s.flags.reviewDelayed });
defineScene({
  id: 'rv.delayed',
  enter: s => say(s, 'The envoy\'s house is shut. A notice on the door, in Heng script and then in Qianyu script, says that the file for Tier Nine Qianyu has been mislaid, and the review is postponed. One hundred years. The parasol-bearer is not mentioned.', 'warm'),
  choices: () => [{ id: 'go', text: 'Go on', run: s => after(s, 'capital', 0) }],
});
