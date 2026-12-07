// THE HENG SWORD COURT (Great Heng, Tier 6) — a real sect from a higher nation.
// Tone: elite, cold, meritocratic contempt. Qianyu people live in the Nines' quarter and are called "Nine".
// Your Foundation at home is nothing here; a servant's child has three fires. It is also the best place to climb.
import { roomForPet } from '../pets';
import { defineScene, goto, check, bump, remember, stat, nameOf, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, canEstablish, inFoundation, inCore } from '../../engine/cultivation';
import { learnHere } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { joinSect, person, cultivateAction, desertAction } from './sect-common';
import { giveArt, stonesWord } from './foundation';
import { after } from './flow';

const back = (s: GameState, p = 0.3) => after(s, 'sect:hengcourt', p);
const st = (s: GameState) => stonesWord(s);
const nine = (s: GameState) => /Nine/.test(s.sect?.rank || '');
const DUTY: Record<string, string> = { sword: 'the sword pools', library: 'the scripture library', beasts: 'the beast pens' };

/** Asking at the Court's gate, from the city. A genius is taken in; everyone else is a Nine, if young enough. */
export const hengGate: ChoiceDef = {
  id: 'court', style: 'plain', text: 'Ask at the Heng Sword Court\'s servant gate', show: s => !s.sect && !s.flags.hengRefused && ageYears(s) <= 40,
  hint: 'They take Nines for the work Heng people will not do.', run: s => {
    pass(s, 1); if (s.dead) return;
    const genius = ['heavenly', 'mutated'].includes(s.char.roots.kind) || (s.char.roots.kind === 'dual' && ageYears(s) <= 20);
    if (genius) { say(s, 'A steward passes a jade disc over your wrist, and stops, and passes it again. He sends for someone. The someone is an elder who looks at you the way Qianyu people look at gold.'); s.flags.hengRank = 'outer disciple'; goto(s, 'hc.arrive'); return; }
    if (ageYears(s) > 35 && !pastQi(s)) { s.flags.hengRefused = true; say(s, '"Too old for a Nine," the steward says, not unkindly. "Nines must still be useful in thirty years." The gate closes.'); after(s, 'heng', 0); return; }
    s.flags.hengRank = 'Nine servant'; goto(s, 'hc.arrive');
  },
};
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);

defineScene({
  id: 'hc.arrive',
  enter: s => {
    const rank = s.flags.hengRank || 'Nine servant';
    say(s, 'THE HENG SWORD COURT', 'head', 'hengcourt');
    joinSect(s, 'hengcourt', rank);
    person(s, 'wei', 'Steward Wei', 'male', 120, 'steward of the Nines', 'cold', 260, 'hengcourt');
    person(s, 'qingxue', 'Yan Qingxue', 'female', 19, 'outer disciple', 'proud', 300, 'hengcourt');
    person(s, 'liu', 'Old Nine Liu', 'male', 70, 'servant', 'gentle', 85, 'hengcourt');
    learnHere(s, 'sect.hengcourt', 'observation'); learnHere(s, 'world.nation_tiers', 'observation');
    if (nine(s)) say(s, `${nameOf(s, 'wei', 'Steward Wei')} reads your papers to the air above your head. "Tier Nine. Nines' quarter, Nines' work, Nines' food. You will bow to anyone in white. You will bow lower to anyone in blue. You will not be told twice." An old man in grey takes your bundle. "Liu," he says. "Old Nine Liu. From Qianyu too. Forty years. Don't hope. It helps."`, 'narr', 'ninesquarter');
    else say(s, 'They give you a white robe. In the Nines\' quarter below, people from your country bow to you as you pass. You do not know what to do with your face.');
  },
  choices: () => [{ id: 'begin', text: 'Go to where you have been told to sleep', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sect.hengcourt'); } }],
});

defineScene({
  id: 'sect.hengcourt',
  choices: () => [
    { id: 'chores', text: s => nine(s) ? 'Do the Nines\' work: sweep the sword terraces' : 'Train with the outer disciples', run: s => {
      say(s, nine(s) ? pick(s, ['You sweep a terrace where disciples practise. A stray sword-light cuts the broom in half an inch from your hand. Nobody apologises.', 'You polish the stone of the training ground for a month. Every disciple who walks on it is younger than you and stronger than anyone in Qianyu.']) : pick(s, ['You drill with Heng-born disciples. They are polite. They are better. They are always going to be better, and they know it.', 'You spar with a boy of fifteen. He has three fires. You have what you have.']));
      s.sect!.contribution += nine(s) ? 2 : 4; if (!nine(s)) s.char.martial = Math.min(100, s.char.martial + 2);
      pass(s, 1); if (s.dead) return; back(s);
    } },
    ...cultivateAction('hengcourt', ['You breathe in the Nines\' quarter. Even the air down here is richer than any peak in Qianyu. You almost hate it for that.', 'You breathe on a terrace above a spirit vein. The qi here comes in like a river, not a thread.']),
    { id: 'duty', style: 'observe', text: s => `Serve at ${DUTY[s.sect!.peak!]}`, show: s => !!s.sect?.peak, run: s => {
      const d = s.sect!.peak!;
      if (d === 'sword' && layerOf(s) >= 3 && !s.char.arts.includes('hengSword') && !s.char.scrolls.includes('hengSword') && check(s, stat(s, 'comprehension'), 55)) giveArt(s, 'hengSword', 'Washing swords in the pools, you start to feel how they want to move. One night a sword in the water moves for you.');
      else if (d === 'library') {
        const books = [{ t: 'A list of planets with grades beside them. Cangwu is near the bottom, with a note: "re-survey overdue".', k: 'world.planet_grades' }, { t: 'A treatise on the second step, in a hand so fine you can barely read it: Hollow Yin, Solid Yang. Words nobody in Qianyu has ever said.', k: 'cult.golden_core' }];
        const b = pick(s, books); say(s, b.t); learnHere(s, b.k, 'book', { itemId: `heng:${b.k}` });
      } else if (d === 'beasts' && roomForPet(s) && typeof s.flags.beastEgg !== 'number') { s.flags.beastEgg = 0; say(s, 'A beast-keeper tosses you a cracked egg the pens did not want. "Keep it warm, Nine. If it hatches, it is yours. It won\'t."'); }
      else say(s, pick(s, ['A month of work nobody thanks you for.', 'You do your duty. A disciple steps over you as if you were a step.']));
      s.sect!.contribution += 4; pass(s, 1); if (s.dead) return; back(s, 0.2);
    } },
    { id: 'liu', style: 'mercy', text: s => `Sit with ${nameOf(s, 'liu', 'Old Nine Liu')}`, show: s => !!s.npcs.liu?.alive, run: s => {
      say(s, pick(s, [`${nameOf(s, 'liu', 'Old Nine Liu')} tells you about the village he came from forty years ago. He gets the name of the river wrong. He does not notice.`, `"Don't hope," ${nameOf(s, 'liu', 'Old Nine Liu')} says again, and then, very quietly: "But if you do hope, hope in the library. Nobody guards the library from Nines."`]), 'warm');
      remember(s, s.npcs.liu, 'sat with me', 6); pass(s, 1); if (s.dead) return; back(s, 0.25);
    } },
    { id: 'qingxue', style: 'observe', text: s => `Bow to ${nameOf(s, 'qingxue', 'Yan Qingxue')} when she passes`, show: s => !!s.npcs.qingxue?.alive, run: s => {
      const q = s.npcs.qingxue;
      if (q.opinion >= 20) { say(s, `${q.name} stops, for once. "You are the Nine who reads," she says. "Here." She gives you a pill as if it were a coin for a beggar. It is better than any pill in Qianyu.`); s.char.qi += 150; remember(s, q, 'gave a Nine a pill', 2); }
      else { say(s, `${q.name} passes without looking. Her sword hums. You feel it in your teeth.`); remember(s, q, 'bowed', 4); }
      pass(s, 1); if (s.dead) return; back(s, 0.2);
    } },
    { id: 'promote', style: 'plain', text: s => nine(s) && s.sect?.rank === 'Nine servant' ? 'Ask to be made a Nine attendant (100 merit)' : 'Ask to be registered as a disciple', show: s => s.sect?.rank === 'Nine servant' || (s.sect?.rank === 'Nine attendant' && pastQi(s)),
      req: s => s.sect?.rank === 'Nine servant' && (s.sect?.contribution || 0) < 100 ? 'Requires: 100 merit' : null, run: s => {
        const next = s.sect!.rank === 'Nine servant' ? 'Nine attendant' : 'registered disciple';
        s.sect!.rank = next;
        say(s, next === 'registered disciple' ? `${nameOf(s, 'wei', 'Steward Wei')} looks at you, for the first time, directly. "A Nine past the layers," he says. "It happens once in twenty years. Registered disciple. You may wear grey-blue. Nobody will forget what you are."` : `${nameOf(s, 'wei', 'Steward Wei')} writes it without looking up. "Attendant. You may carry things for disciples now, instead of for servants."`);
        chronicle(s, `Became a ${next} of the Heng Sword Court.`); back(s, 0);
      } },
    { id: 'foundpill', style: 'bargain', text: s => `Buy a jade box in the disciples' market (240 ${st(s)}, the Nines' price)`, show: s => canEstablish(s),
      req: s => s.char.stones < 240 ? 'Requires: 240' : null, hint: 'Heng disciples pay 120. Nines pay double. That is the law here.', run: s => {
        s.char.stones -= 240; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1;
        say(s, 'A disciple sells it to you with two fingers, so he does not have to touch your hand.'); learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'heng:market' }); back(s, 0);
      } },
    { id: 'rest', text: 'Rest in the Nines\' infirmary', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'The Nines\' infirmary has Heng medicine, a little out of date. It is better than anything at home.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 10); pass(s, 1); back(s, 0.1); } },
    desertAction('hengcourt', 'Walk out of the servants\' gate and do not come back'),
  ],
});

// ---------- duties (division) ----------
defineEvent({ id: 'hcDuty', scene: 'hc.duty', pool: 'sect:hengcourt', weight: 8, once: true, cond: s => !s.sect?.peak && s.t - (s.sect?.joinedT || 0) >= 4 });
defineScene({
  id: 'hc.duty',
  enter: s => say(s, `${nameOf(s, 'wei', 'Steward Wei')} reads out the year's duties to the air. Nobody is asked. When he reaches you he pauses, as if trying to remember what you are for.`),
  choices: () => [duty('sword', 'Hope for the sword pools'), duty('library', 'Hope for the library'), duty('beasts', 'Hope for the beast pens')],
});
function duty(id: string, text: string): ChoiceDef {
  return { id, text, style: 'plain', run: s => { const got = chance(s, 0.4) ? id : pick(s, ['sword', 'library', 'beasts']); s.sect!.peak = got; say(s, `"${DUTY[got][0].toUpperCase()}${DUTY[got].slice(1)}," he says.${got !== id ? ' You had not said what you wanted. He had not asked.' : ''}`); chronicle(s, `Was given to ${DUTY[got]} of the Heng Sword Court.`); pass(s, 1); if (s.dead) return; back(s, 0); } };
}

// ---------- events ----------
defineEvent({ id: 'hcSlap', scene: 'hc.slap', pool: 'sect:hengcourt', weight: 3, cooldown: 10, cond: s => nine(s) });
defineScene({
  id: 'hc.slap',
  enter: s => say(s, 'A boy in blue, perhaps thirteen, stops in front of you on the terrace. "You did not bow low enough, Nine," he says, and slaps you. It is a child\'s slap. It knocks you down three steps.'),
  choices: () => [
    { id: 'bow', style: 'withdraw', text: 'Get up and bow lower', run: s => { say(s, 'You bow lower. He nods, satisfied, the way a teacher nods. Behind him two other children laugh.'); bump(s, 'daoHeart', -1); back(s, 0); } },
    { id: 'look', style: 'force', text: 'Get up and look him in the eye', hint: 'He is a child. He is also a Heng disciple.', run: s => {
      if (check(s, stat(s, 'daoHeart'), 60)) { say(s, 'He looks back, puzzled, as if a dog had spoken. Then he shrugs and walks on. You count it as a victory. It is a very small one.'); bump(s, 'daoHeart', 3); }
      else { say(s, 'He slaps you again. You wake up in the infirmary. Old Nine Liu is sitting beside you. "Don\'t," he says. "Just don\'t."'); s.char.health = Math.max(1, s.char.health - 15); s.char.injuredMonths = 3; }
      back(s, 0);
    } },
  ],
});
defineEvent({ id: 'hcTrial', scene: 'hc.trial', pool: 'sect:hengcourt', weight: 2, cooldown: 60, cond: s => nine(s) && layerOf(s) >= 3 });
defineScene({
  id: 'hc.trial',
  enter: s => say(s, 'Once in five years, the Court holds a trial for its Nines: servants fight servants on the old terrace, and disciples bet on them. The winner is given a jade box, so the disciples can say the Court is fair.', 'narr', 'ninestrial'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Enter the trial', run: s => startFight(s, 'nineRival', cultivatorStats(layerOf(s) + randInt(s, 0, 2))) },
    { id: 'watch', style: 'withdraw', text: 'Watch from the edge', run: s => { say(s, 'A woman from Sunfall wins. She is given the box in front of everyone. A week later she is found at the bottom of the terrace. The box is not found at all.'); learnHere(s, 'danger.greed', 'observation'); back(s, 0); } },
  ],
});
defineFoe({
  id: 'nineRival', name: 'another Nine', kind: 'cultivator', power: 70, hp: 60, speed: 55, layer: 3, lethal: false, human: false,
  trick: 'Feint the way the disciples do', deathCause: 'Killed in the Nines\' trial',
  hits: ['They fight like someone who has waited five years for this.', 'A Sunfall fist, a Mo Ling kick: every country\'s tricks.', 'They hit you, and the disciples cheer, and money changes hands.'],
  misses: ['You slip it.', 'They are tired from the last round.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled') {
      say(s, 'You are the last one standing. A disciple gives you the jade box with two fingers. Everyone sees.', 'warm');
      if (s.char.realm === 'qi') s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; else s.char.stones += 40;
      chronicle(s, 'Won the Nines\' trial of the Heng Sword Court.'); s.flags.boughtBig = true;
    } else say(s, 'You lose in the second round. Someone you never see again wins.');
    back(s, 0);
  },
});
defineEvent({ id: 'hcQianyu', scene: 'hc.qianyu', pool: 'sect:hengcourt', weight: 4, once: true, cond: s => s.world.events.includes('greatHeng') });
defineScene({
  id: 'hc.qianyu',
  enter: s => say(s, `${nameOf(s, 'wei', 'Steward Wei')} sends for you. "The Court is reviewing Tier Nine Qianyu," he says. "We need a Nine who knows the roads, the sects, which elders are worth keeping. You will guide the reviewers. You will be paid."`),
  choices: () => [
    { id: 'guide', style: 'ruthless', text: 'Guide them', hint: 'Home will be "reviewed". You will be the one who showed them where.', run: s => { say(s, 'You walk the reviewers through Qianyu. They are polite. They take notes. Six months later three of the four sects no longer exist, and the fourth pays tribute to Heng.', 'death'); s.char.stones += 60; s.char.karma += 2; s.sect!.contribution += 60; s.flags.reviewGuided = true; chronicle(s, 'Guided Great Heng\'s reviewers through Qianyu.'); back(s, 0); } },
    { id: 'lie', style: 'deceive', text: 'Guide them, badly, on purpose', hint: 'Heng is not stupid.', run: s => {
      if (check(s, s.char.learning + stat(s, 'luck') / 2, 65)) { say(s, 'You take them up the wrong valleys and through the poorest towns. Their report says Qianyu is not worth absorbing. You have never been so proud of being poor.', 'warm'); bump(s, 'daoHeart', 5); s.flags.reviewMisled = true; }
      else { say(s, 'On the fourth day the senior reviewer stops and looks at you. "Nines," he says, tiredly, and writes something down. You are a Nine servant again, at the bottom, for good.'); s.sect!.rank = 'Nine servant'; s.sect!.contribution = 0; }
      back(s, 0);
    } },
    { id: 'refuse', style: 'mercy', text: 'Refuse', run: s => { say(s, `${nameOf(s, 'wei', 'Steward Wei')} writes your refusal down without a word. You are moved to the latrines for a year. Another Nine guides them.`); s.sect!.contribution = 0; back(s, 0); } },
  ],
});
defineEvent({ id: 'hcSpar', scene: 'hc.spar', pool: 'sect:hengcourt', weight: 3, cooldown: 12, cond: s => !nine(s) });
defineScene({
  id: 'hc.spar',
  enter: s => say(s, `${nameOf(s, 'qingxue', 'Yan Qingxue')} is told to spar with you, so the instructor can show the other disciples "how a lower nation fights". She bows, perfectly. She does not draw her sword. She does not need to.`),
  choices: () => [
    { id: 'all', style: 'force', text: 'Fight with everything you have', run: s => {
      if (check(s, s.char.martial + layerOf(s) * 3 + stat(s, 'daoHeart') / 2, 95)) { say(s, `You touch her sleeve, once. The terrace goes silent. ${nameOf(s, 'qingxue', 'Yan Qingxue')} looks at the sleeve, then at you, as if seeing you for the first time.`, 'warm'); remember(s, s.npcs.qingxue, 'touched my sleeve in a spar', 25, 6); bump(s, 'daoHeart', 4); s.sect!.contribution += 20; }
      else { say(s, 'She takes you apart with an open hand while explaining each mistake to the watching disciples. They take notes.'); s.char.health = Math.max(1, s.char.health - 10); s.char.martial = Math.min(100, s.char.martial + 3); }
      back(s, 0);
    } },
    { id: 'learn', style: 'observe', text: 'Lose slowly, and watch how she moves', run: s => { say(s, 'You lose. You lose slowly. You remember every step she took.'); s.char.martial = Math.min(100, s.char.martial + 4); if (chance(s, 0.3)) bump(s, 'comprehension', 1); back(s, 0); } },
  ],
});
defineEvent({ id: 'hcLiu', scene: 'hc.liu', pool: 'sect:hengcourt', weight: 2, once: true, cond: s => !!s.npcs.liu?.alive && s.t - (s.sect?.joinedT || 0) >= 18 });
defineScene({
  id: 'hc.liu',
  enter: s => say(s, `${nameOf(s, 'liu', 'Old Nine Liu')} is sitting very still on his mat in the morning, with a bundle in his lap and your name written on it.`),
  choices: () => [{ id: 'open', style: 'mercy', text: 'Open the bundle', run: s => {
    const l = s.npcs.liu; l.alive = false; l.deathT = s.t; l.deathCause = 'Forty years of being a Nine'; l.heard = true;
    say(s, 'Inside: forty years of notes in a careful Qianyu hand. Which disciples are kind. Which pools have the richest air at night. Which shelf in the library the stewards never check. And on the last page: "I hoped anyway. Don\'t tell anyone."', 'warm');
    s.flags.luNotes = true; s.char.items.push('Old Nine Liu\'s forty years of notes'); s.char.learning = Math.min(100, s.char.learning + 5); chronicle(s, 'Inherited Old Nine Liu\'s forty years of notes.');
    back(s, 0);
  } }],
});
