// THE COLD PINE SECT — righteous in name. Seven grey peaks, black pines, nine hundred steps.
// Tone: cold order and polite cruelty. Juniors pay seniors. Weak-rooted servants are "firewood":
// they swallow the alchemy hall's new pills so the elders can see what kills.
import { defineScene, goto, check, bump, hurt, coins, remember, npcDies, stat, living, die, type ChoiceDef, nameOf } from '../../engine/core';
import { TALISMANS, withArticle } from '../talismans';
import { remembered } from '../../engine/enemies';
import { say, chronicle, ageYears, npcAge, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { takePill, layerOf } from '../../engine/cultivation';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { learnHere, knows, knowsTerm, isConfirmed } from '../../engine/knowledge';
import { joinSect, person, cultivateAction, giveManual, desertAction } from './sect-common';
import { after } from './flow';
import { ruinsSectActions } from './ruins';
import { marshTrip } from './blackmarsh';
import { giveArt } from './foundation';
import { canEstablish, layerOf as lay } from '../../engine/cultivation';


const back = (s: GameState, p = 0.3) => after(s, 'sect:coldpine', p);
const servant = (s: GameState) => /servant/.test(s.sect?.rank || '');
export const coldPineName = (s: GameState) => (knowsTerm(s, 'Cold Pine') ? 'the Cold Pine' : 'the seven peaks');

defineScene({
  id: 'cp.arrive',
  enter: s => {
    say(s, 'THE SEVEN PEAKS', 'head', 'gate');
    say(s, 'The youth who comes for you does not give his name. He takes you by the collar and the ground falls away. Hours later, seven grey peaks rise out of a sea of cloud, black pines on every ridge, stone stairs climbing into the mist. Over the gate, two words are cut so deep they seem to bleed shadow.');
    learnHere(s, 'sect.coldpine', 'observation');
    say(s, 'COLD PINE.', 'sys');
    const rank = s.flags.chosenRank || 'servant';
    joinSect(s, 'coldpine', rank);
    const elder = s.npcs.elder; if (elder) { elder.name = 'Elder Qiu'; elder.place = 'coldpine'; }
    person(s, 'lu', 'Lu Heng', 'male', 38, 'senior brother', 'gentle', 95, 'coldpine');
    person(s, 'fan', 'Steward Fan', 'male', 61, 'steward', 'greedy', 110, 'coldpine');
    person(s, 'ding', 'Pockmark Ding', 'male', 15, 'servant', 'talkative', 60, 'coldpine');
    if (servant(s)) say(s, 'The servants live in a long hut on the lowest peak, forty to a room. A boy with a pockmarked face shows you your mat. "Ding," he says. "Don\'t sleep by the door. The door is for the ones who won\'t be here long."', 'narr', 'longhut');
    else say(s, 'Outer disciples sleep four to a stone room on the third peak. Through the wall you can hear the servants\' hut below, coughing all night.');
    if (s.flags.chosenRank === 'medicine servant') learnHere(s, 'sect.firewood', 'overheard', { npcId: 'ding' });
    giveManual(s, 'pineBreath', 'On the third day a steward drops six thin pages on your mat.');
  },
  choices: () => [{ id: 'begin', text: 'Lie down on your mat', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sect.coldpine'); } }],
});

defineScene({
  id: 'sect.coldpine',
  choices: () => [
    { id: 'chores', text: s => s.sect?.rank === 'medicine servant' ? 'Tend the furnaces in the alchemy hall' : servant(s) ? 'Carry water up the nine hundred steps' : 'Work the spirit-herb terraces for contribution',
      run: s => {
        const t = s.sect!.rank === 'medicine servant'
          ? [`You feed the furnaces all day. The fumes make your eyes stream and your gums bleed. ${nameOf(s, 'elder', 'Elder Qiu')} walks past twice and does not see you.`, 'A furnace cracks. The servant beside you loses his eyebrows and most of his face. You are told to clean it up.']
          : servant(s) ? ['Two buckets, nine hundred steps, forty times a day. By evening your shoulders are raw meat.', 'You slip on the frozen steps and save the buckets with your knees. The buckets are worth more than your knees.']
            : ['You weed the terraces where the strange herbs grow. Some of them hum when you touch them.', 'An outer disciple of the inner peaks watches you work and eats a peach. When he leaves, he drops the stone on your row.'];
        say(s, pick(s, t));
        s.sect!.contribution += servant(s) ? 2 : 3;
        if (s.sect!.rank === 'medicine servant' && chance(s, 0.15)) { s.char.toxicity += 5; if (hurt(s, 4, 'Furnace fumes')) return; }
        if (chance(s, 0.15)) bump(s, 'constitution', 1);
        pass(s, 1); back(s);
      } },
    ...cultivateAction('coldpine', ['You sit on the cold stone of the meditation ledge with the others, breathing like a pine in winter.', 'You cultivate in the long hut at night, while forty people snore and one cries.']),
    { id: 'pill', text: s => `Queue at ${nameOf(s, 'fan', 'Steward Fan')}\'s window for the month\'s pill`, show: s => !!s.char.manual,
      run: s => {
        const fan = s.npcs.fan;
        if (chance(s, s.sect?.peak === 'pill' ? 0 : 0.4)) { say(s, `${fan.name} looks at your token for a long time. "Short this month," he says. Your pill goes into his sleeve. Everyone in the queue sees it. Nobody sees it.`); remember(s, fan, 'took my pill', 0); learnHere(s, 'danger.seniors', 'experience'); }
        else { say(s, 'One grey pill in a twist of paper. It tastes of ash and iron. Something warm spreads below your navel.'); takePill(s, 15, 6); }
        pass(s, 1); back(s, 0.4);
      } },
    { id: 'hut', text: 'Lie awake and listen to the long hut talk', style: 'observe',
      run: s => {
        const lines = [
          { who: 'ding', t: '"Lu Heng\'s been stuck at layer nine of Qi Refining for twenty years," Ding whispers. "Twenty years. He\'ll die there."', k: 'cult.qi_refining' },
          { who: 'old servant', t: '"Foundation," an old servant says, as if the word were warm food. "Get to Foundation and you don\'t walk anywhere ever again."', k: 'cult.foundation' },
          { who: 'girl', t: `"Spirit stones," a girl says. "Ten would buy my whole village. ${nameOf(s, 'fan', 'Steward Fan')} has a drawer full."`, k: 'item.spirit_stone' },
          { who: 'cook', t: '"There\'s four sects in this country," the cook says. "Us, the chimney people, the bell monks, and the merchants nobody talks about."', k: 'world.four_sects' },
          { who: 'runaway', t: '"Black Marsh Market," someone says from the dark. "No sect, no rules. If I ever get off this mountain."', k: 'place.black_marsh' },
          { who: 'ding2', t: '"Ding says above Foundation there\'s a Golden Core," a boy says. "Ding says the old one in the capital has one. Ding says a lot of things."', k: 'cult.golden_core' },
          { who: 'old servant2', t: '"The old ones say the air on this peak used to taste sweeter," an old servant mumbles. "Everyone old says that."', k: 'world.qi_thinning' },
        ].filter(l => (!l.k || !isConfirmed(s, l.k)) && !Object.values(s.npcs).some(n => !n.alive && n.met && l.t.includes(n.name)));
        const l = pick(s, lines.length ? lines : [{ who: 'snore', t: 'Only snoring tonight, and someone crying very quietly into a sleeve.', k: '' }]);
        say(s, l.t);
        if (l.k) learnHere(s, l.k, 'overheard', { npcId: `coldpine:${l.who}` });
        if (l.k === 'cult.golden_core' && !knows(s, 'cult.foundation')) say(s, 'You don\'t understand half the words. You remember them anyway.', 'sys');
        pass(s, 1); back(s, 0.35);
      } },
    { id: 'lu', text: s => `Find ${s.npcs.lu?.name} on the practice ledge`, show: s => !!s.npcs.lu?.alive,
      run: s => {
        const lu = s.npcs.lu;
        const opts = [
          `${lu.name} is thirty-eight and looks fifty. He shows you how to sit so your knees stop screaming. "Breathe less," he says. "Everyone breathes too much."`,
          `${lu.name} shares his rice with you, then his pickled radish. He asks about your family. He listens to the answers. Nobody here does that.`,
          `${lu.name} is staring at nothing on the ledge. "Twenty years at the same wall," he says, not to you. "If I had one good pill. Just one."`,
        ];
        say(s, pick(s, opts), 'warm'); remember(s, lu, 'sat with me', 6);
        if (chance(s, 0.3) && s.char.manual) { say(s, `${lu.name} presses a pill into your hand. "I won't need it as much as you." It is the only kindness on the mountain this month.`, 'warm'); takePill(s, 20, 5); remember(s, lu, 'gave a pill', 4); s.flags.luDebt = (s.flags.luDebt || 0) + 1; }
        if (chance(s, 0.3)) { say(s, `"Layer nine of Qi Refining," ${lu.name} says when you ask. "Fifteen layers. Then Foundation. Then a life worth living, maybe."`); learnHere(s, 'cult.qi_refining', 'conversation', { npcId: 'lu', trusted: lu.opinion >= 40 }); }
        pass(s, 1); back(s, 0.25);
      } },
    { id: 'edge', text: 'Stand at the edge of the peak and watch the sky', style: 'observe',
      run: s => {
        say(s, 'An old woman in white walks down the air between two peaks, unhurried, the way you would walk down a lane. Every disciple on every ledge kneels. You kneel too, late.');
        learnHere(s, 'world.cultivators', 'observation');
        if (knows(s, 'cult.foundation')) { say(s, 'Someone near you whispers: "Foundation. That is what Foundation looks like."'); learnHere(s, 'cult.foundation', 'observation'); }
        pass(s, 1); back(s, 0.3);
      } },
    { id: 'volunteer', text: 'Volunteer to taste the alchemy hall\'s new pills (contribution)', style: 'force', hint: 'They pay well. Ding says nobody asks what happens to the ones who stop coming back.',
      run: s => goto(s, 'cp.firewood') },
    { id: 'mission', text: 'Take a mission from the hall: gather herbs in the Misty Ravine', style: 'force', show: s => !servant(s), hint: 'Beasts. Other disciples. Contribution.',
      run: s => {
        say(s, 'Three days in the ravine with two other outer disciples. The mist is so thick you hold the rope of the one in front.');
        pass(s, 1); if (s.dead) return;
        const r = randInt(s, 0, 2);
        if (r === 0) { say(s, 'You come back with a basket of glow-moss and a scratch you don\'t remember getting.'); s.sect!.contribution += 12; }
        else if (r === 1) { say(s, 'Something with too many legs takes the disciple at the back of the rope. You only feel the rope go slack, then go away. Then the mist in front of you moves, and it is coming back for the rest of the rope.'); startFight(s, 'centipede'); return; }
        else { say(s, 'The disciple ahead of you finds a hundred-year herb and does not tell you. You see him put it in his sleeve. He sees you see.'); remember(s, s.npcs.lu, 'heard about the ravine', 0); s.flags.ravineWitness = s.t; s.sect!.contribution += 6; }
        back(s, 0.2);
      } },
    { id: 'veinpill', style: 'bargain', text: s => `Trade ${servant(s) ? 80 : 60} merit at the merit hall for a pill "for the wall"`, show: s => isConfirmed(s, 'cult.bottleneck'),
      req: s => (s.sect?.contribution || 0) < (servant(s) ? 80 : 60) ? `Requires: ${servant(s) ? 80 : 60} merit` : null, hint: 'The steward says it like a joke. It is not a joke to anyone in the queue.',
      run: s => {
        s.sect!.contribution -= servant(s) ? 80 : 60; s.char.pills.vein = (s.char.pills.vein || 0) + 1;
        say(s, `${s.npcs.fan?.name || 'The steward'} counts your merit twice and hands over one pill in red wax paper. "Vein-Opening," he says. "For the wall. It won't break it for you. Nothing will."`);
        learnHere(s, 'item.vein_pill', 'trade', { npcId: 'fan' }); pass(s, 1); back(s, 0.2);
      } },
    { id: 'pineslip', style: 'bargain', text: 'Trade 40 merit for a jade slip: Falling Pine Palm', show: s => lay(s) >= 1 && !s.char.arts.includes('pinePalm') && !s.char.scrolls.includes('pinePalm'),
      req: s => (s.sect?.contribution || 0) < 40 ? 'Requires: 40 merit' : null, run: s => { s.sect!.contribution -= 40; giveArt(s, 'pinePalm', 'The merit hall clerk presses a jade slip to your forehead without looking up.'); back(s, 0); } },
    { id: 'foundpill', style: 'bargain', text: 'Trade 500 merit for a jade box from the inner treasury', show: s => canEstablish(s),
      req: s => (s.sect?.contribution || 0) < 500 ? 'Requires: 500 merit' : null, hint: 'Ten years of merit. The hall gives three a generation this way.',
      run: s => { s.sect!.contribution -= 500; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; say(s, 'An elder you have never seen brings the box himself and watches you take it. "Most people who buy one this way," he says, "are too old to use it well."'); learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'coldpine:elder' }); back(s, 0); } },
    ...PEAK_ACTIONS,
    ...ruinsSectActions('coldpine', '', () => {}),
    marshTrip,
    { id: 'home', text: 'Ask leave to visit home (20 contribution)', style: 'mercy', show: s => ageYears(s) >= 15,
      req: s => (s.sect?.contribution || 0) < 20 ? 'Requires: 20 contribution' : null,
      run: s => { s.sect!.contribution -= 20; goto(s, 'cp.homevisit'); } },
    { id: 'rest', text: 'Rest. Let the body mend.', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'You lie on your mat with your face to the wall. Nobody brings you water.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); back(s, 0.1); } },
    desertAction('coldpine', 'Slip down the nine hundred steps at night and run'),
  ],
});

// ---------- the furnace hall ----------
defineScene({
  id: 'cp.firewood',
  enter: s => say(s, `A small room behind the alchemy hall, warm and quiet. Six servants sit on a bench. A disciple with a brush and ledger hands each of you a pill, a different colour each. "Swallow. Sit. Tell me what you feel. Do not lie, it wastes the pill." ${nameOf(s, 'elder', 'Elder Qiu')} watches from the doorway with his arms folded.`, 'narr', 'firewood'),
  choices: () => [
    { id: 'swallow', text: 'Swallow it', run: s => firewood(s, false) },
    { id: 'cheek', text: 'Hold it in your cheek and pretend', style: 'deceive', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 70)) { say(s, 'You spit it into your sleeve while the boy next to you starts screaming and everyone looks at him. You report a warmth in the belly. The disciple writes it down.'); s.sect!.contribution += 10; learnHere(s, 'sect.firewood', 'observation'); pass(s, 1); back(s); }
      else { say(s, `${nameOf(s, 'elder', 'Elder Qiu')} is beside you before you see him move. He puts two fingers under your jaw and your mouth opens by itself. "Again," he says, and hands you two.`); firewood(s, true); }
    } },
    { id: 'refuse', text: 'Stand up and say you have changed your mind', style: 'withdraw', run: s => { say(s, `${nameOf(s, 'elder', 'Elder Qiu')} does not look at you. "Then the next one will have two." The servant beside you looks at you with pure hatred. You leave. Your name is written down anyway.`); remember(s, s.npcs.elder, 'refused the pill', -10); pass(s, 1); back(s); } },
  ],
});
function firewood(s: GameState, double: boolean) {
  const roll = randInt(s, 0, 9) - (double ? 3 : 0) + Math.floor((stat(s, 'constitution') - 50) / 20);
  if (roll <= 1) {
    say(s, 'It is cold, then it is fire. You hear yourself screaming from very far away. When you wake it is three days later, the bench is empty except for you, and your hands do not stop shaking for a month.');
    s.char.toxicity = Math.min(100, s.char.toxicity + 35); if (hurt(s, 25, 'Firewood: a pill in the alchemy hall')) return;
    bump(s, 'constitution', -2);
  } else if (roll <= 5) {
    say(s, 'Heat, nausea, a taste of copper. Two of the six on the bench do not wake up. They are carried out by the ankles. Nobody writes down their names.');
    s.char.toxicity = Math.min(100, s.char.toxicity + 15); if (hurt(s, 8, 'Firewood: a pill in the alchemy hall')) return;
  } else {
    say(s, `Warmth, then a strange clarity, as if a window opened in your head. The disciple writes for a long time. ${nameOf(s, 'elder', 'Elder Qiu')} looks at you, once, the way a farmer looks at a calf.`);
    takePill(s, 30, 10); remember(s, s.npcs.elder, 'survived a new pill well', 10);
  }
  s.sect!.contribution += double ? 25 : 15;
  learnHere(s, 'sect.firewood', 'experience');
  chronicle(s, 'Swallowed a new pill for the alchemy hall.');
  pass(s, 1); if (s.dead) return; back(s, 0.2);
}

// ---------- going home ----------
defineScene({
  id: 'cp.homevisit',
  enter: s => {
    const years = Math.floor((s.t - (s.sect?.joinedT || s.t)) / 12);
    say(s, `You walk down the nine hundred steps and three days through the hills. ${years >= 1 ? `It has been ${years} year${years > 1 ? 's' : ''}.` : ''}`);
    pass(s, 1); if (s.dead) return;
    if (s.world.villageBurned) { say(s, 'There is nothing at the end of the road but black stumps and a new shrine with too many names on it.', 'death'); return; }
    const fam = living(s, n => n.family && n.place !== 'gone' && n.place !== 'coldpine');
    const dead = Object.values(s.npcs).filter(n => n.family && !n.alive && (n.deathT || 0) > (s.sect?.joinedT || 0));
    for (const n of dead) say(s, `${n.name} is dead. ${n.deathCause}. ${s.flags.promisedReturn ? 'You promised to come back. You did, too late.' : 'Nobody wrote to tell you.'}`, 'death');
    if (fam.length) say(s, `${fam.map(n => n.name).join(', ')} ${fam.length > 1 ? 'look' : 'looks'} at your grey robe as if you were a stranger who knows their names.`);
    const sw = s.npcs.sweetheart;
    if (sw?.alive && sw.met) say(s, s.flags.askedToWait && sw.opinion > 40 ? `${sw.name} is at the flat stones. Still waiting. Older.` : `${sw.name} is married now, with a child on ${sw.sex === 'female' ? 'her' : 'his'} hip. ${sw.sex === 'female' ? 'She' : 'He'} nods to you, politely.`, 'warm');
  },
  choices: () => [
    { id: 'coins', text: 'Leave what you have with them', style: 'mercy', run: s => { for (const n of living(s, x => x.family)) remember(s, n, 'came home with money', 10); say(s, 'You leave your coins in the rice jar. You do not tell them what you do on the mountain.'); coins(s, -s.char.coins); pass(s, 1); if (s.dead) return; goto(s, 'sect.coldpine'); } },
    { id: 'stay', text: 'Stay a season before going back', style: 'mercy', hint: 'The steward counts days.', run: s => { say(s, `You plant rice with your hands for the first time in years. It is the best season of your life. When you climb back up the steps, ${nameOf(s, 'fan', 'Steward Fan')} has given your mat away.`); s.sect!.contribution = Math.max(0, s.sect!.contribution - 30); pass(s, 3); if (s.dead) return; goto(s, 'sect.coldpine'); } },
    { id: 'back', text: 'Go back to the mountain at once', style: 'withdraw', run: s => { say(s, 'You go back up the steps the same day. It is easier not to stay.'); pass(s, 1); if (s.dead) return; goto(s, 'sect.coldpine'); } },
  ],
});

// ---------- events on the seven peaks ----------
defineEvent({ id: 'cpExtort', scene: 'cp.extort', pool: 'sect:coldpine', weight: 3, cooldown: 8, cond: s => !s.flags.guoBeaten && s.npcs.guo?.alive !== false });
defineScene({
  id: 'cp.extort',
  enter: s => { const g = person(s, 'guo', 'Guo Bing', 'male', 22, 'senior', 'cruel', 100, 'coldpine'); say(s, `${g.name}, an outer disciple with a burn scar across his chin, is waiting in the corridor. He holds out his hand without looking at you. "Your share of the month. Juniors pay for the air on this peak."`); },
  choices: () => [
    { id: 'pay', text: 'Pay him (half your contribution)', style: 'bargain', run: s => { s.sect!.contribution = Math.floor(s.sect!.contribution / 2); remember(s, s.npcs.guo, 'paid', 3); learnHere(s, 'danger.seniors', 'experience'); say(s, 'He takes it and pats your head like a dog. Behind him, the next junior is already waiting.'); back(s, 0); } },
    { id: 'refuse', text: 'Refuse', style: 'force', run: s => {
      say(s, `${s.npcs.guo.name} smiles. He does not hit you. He tells the stewards you stole from the herb terraces. You spend a month cleaning the latrines of the inner peak.`);
      remember(s, s.npcs.guo, 'refused me', -25, 3); learnHere(s, 'danger.seniors', 'experience'); pass(s, 1); if (s.dead) return; back(s, 0);
    } },
    { id: 'lu', text: `Say ${'Lu Heng'} is your senior brother`, style: 'deceive', show: s => !!s.npcs.lu?.alive && s.npcs.lu.opinion > 20, run: s => {
      if (check(s, s.npcs.lu.opinion, 50)) { say(s, `${s.npcs.guo.name} hesitates. Lu Heng is weak, but he is old, and he knows people. "Next month," Guo says.`); }
      else { say(s, `"Lu Heng?" ${s.npcs.guo.name} laughs. "The man who's been dying at layer nine since before you were born?" He takes double.`); s.sect!.contribution = Math.floor(s.sect!.contribution / 3); }
      back(s, 0);
    } },
    { id: 'fight', text: 'Hit him', style: 'force', hint: 'Fighting on the peak is forbidden. Killing on the peak is death.', run: s => { say(s, `${s.npcs.guo.name} looks almost pleased. "Good," he says. "I was bored."`); startFight(s, 'guo', { npcId: 'guo', ...cultivatorStats(Math.max(4, layerOf(s) + 2)) }); } },
    { id: 'report', text: 'Report him to the discipline hall', style: 'plain', run: s => { say(s, 'The discipline hall listens politely and writes nothing down. That night your mat is soaked in urine. Everyone knows who reported whom.'); remember(s, s.npcs.guo, 'reported me', -40, 4); back(s, 0); } },
  ],
});

defineEvent({ id: 'cpDing', scene: 'cp.ding', pool: 'sect:coldpine', weight: 2, once: true, cond: s => !!s.npcs.ding?.alive && s.t - (s.sect?.joinedT || 0) > 6 });
defineScene({
  id: 'cp.ding',
  enter: s => { const d = s.npcs.ding; say(s, `${d.name}'s mat is empty in the morning. His sandals are still under it. A steward comes, rolls the mat up, and gives it to a new boy that afternoon.`); },
  choices: () => [
    { id: 'ask', text: 'Ask the steward where Ding went', style: 'observe', run: s => {
      say(s, '"Firewood," the steward says, as if you had asked the time. "Don\'t ask again."');
      npcDies(s, s.npcs.ding, 'Firewood: a pill in the alchemy hall'); learnHere(s, 'sect.firewood', 'conversation', { npcId: 'steward' }); back(s, 0);
    } },
    { id: 'look', text: 'Go behind the alchemy hall at night and look', style: 'observe', hint: 'Servants are not allowed there.', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 55)) {
        say(s, 'Behind the hall, under a tarp, there are eleven shapes. One of them has Ding\'s pockmarked face. His lips are blue. In his hand there is still the twist of paper the pill came in.', 'narr', 'dingbody');
        npcDies(s, s.npcs.ding, 'Firewood: a pill in the alchemy hall'); learnHere(s, 'sect.firewood', 'observation'); bump(s, 'daoHeart', 3);
        chronicle(s, `Found ${s.npcs.ding.name}'s body behind the alchemy hall.`);
      } else { say(s, `A hand closes on the back of your neck. It is ${nameOf(s, 'elder', 'Elder Qiu')}. "Curious," he says. "Curious servants make good firewood." He lets go. You are not sure he will forget.`); remember(s, s.npcs.elder, 'caught snooping', -20, 4); npcDies(s, s.npcs.ding, 'Firewood: a pill in the alchemy hall'); }
      back(s, 0);
    } },
    { id: 'nothing', text: 'Say nothing. Take his sandals.', style: 'ruthless', run: s => { say(s, 'They fit. You try not to think about that.'); npcDies(s, s.npcs.ding, 'Firewood: a pill in the alchemy hall'); back(s, 0); } },
  ],
});

defineEvent({ id: 'cpRival', scene: 'cp.rival', pool: 'sect:coldpine', weight: 1.5, once: true, cond: s => !!s.npcs.rival?.alive });
defineScene({
  id: 'cp.rival',
  enter: s => { const r = s.npcs.rival; r.place = 'coldpine'; r.met = true; say(s, `On the stairs you meet ${r.name}, the boy in silk from the test. He is in an inner-peak robe now and walks a hand's width above the steps. He stops. "You," he says. "The one with good eyes." He looks at your hands, cracked from the buckets. "Still carrying water?"`); },
  choices: s => [
    { id: 'bow', text: 'Bow and step aside', run: s => { say(s, 'He passes. He does not look back. Two years ago you stood in the same square.'); remember(s, s.npcs.rival, 'bowed', 5); back(s, 0); } },
    { id: 'answer', text: '"Still breathing, too."', style: 'force', run: s => {
      if (check(s, stat(s, 'daoHeart'), 55)) { say(s, 'He laughs, genuinely surprised. "Good," he says. "Keep breathing. I want to see how far it gets you." Something changes in how he looks at you.'); remember(s, s.npcs.rival, 'answered me back', 15, 3); }
      else { say(s, 'He flicks a finger. Your bucket bursts. "Carry it again," he says, and goes on up the stairs.'); remember(s, s.npcs.rival, 'insolent', -10); }
      back(s, 0);
    } },
    { id: 'look', text: 'Look at how his feet don\'t touch the stairs', style: 'observe', run: s => { { const r = s.npcs.rival; say(s, `"Layer ${Math.max(1, Math.floor(r.layer ?? 7))}," he says, noticing. "At ${npcAge(s, r)}. You?" He doesn't wait for an answer.`); } learnHere(s, 'cult.qi_refining', 'conversation', { npcId: 'rival' }); learnHere(s, 'cult.root_grades', 'observation'); back(s, 0); } },
  ],
});

defineEvent({ id: 'cpSword', scene: 'cp.sword', pool: 'sect:coldpine', weight: 1.5, cooldown: 30 });
defineScene({
  id: 'cp.sword',
  enter: s => say(s, 'A sword passes over the stairs at the height of a man\'s head, so fast it sings. Nobody is holding it. The wind of it lifts every servant on the stairs off their feet.', 'narr', 'sword'),
  choices: () => [
    { id: 'flat', text: 'Throw yourself flat', style: 'withdraw', run: s => { say(s, 'You eat stone. The sword is already a glint on the far peak. Somebody\'s bucket rolls all the way down, nine hundred steps.'); learnHere(s, 'danger.cultivators', 'experience'); back(s, 0); } },
    { id: 'stand', text: 'Hold on to your buckets', style: 'force', run: s => { say(s, 'The wind takes you down eleven steps. You keep the buckets. You lose a tooth.'); learnHere(s, 'danger.cultivators', 'experience'); if (hurt(s, 10, 'Thrown down the stairs by a passing sword')) return; s.sect!.contribution += 1; back(s, 0); } },
    { id: 'watch', text: 'Watch where it goes', style: 'observe', run: s => { say(s, 'It lands in the hand of a man on the far peak. He does not look back at the stairs. He did not know they were there.'); learnHere(s, 'world.cultivators', 'observation'); bump(s, 'sense', 1); back(s, 0); } },
  ],
});

defineEvent({ id: 'cpDeadGoods', scene: 'cp.deadgoods', pool: 'sect:coldpine', weight: 1.5, cooldown: 24 });
defineScene({
  id: 'cp.deadgoods',
  enter: s => say(s, 'Behind the long hut, at night, two older servants are selling the things of a boy who died last week: his good sandals, a wooden comb, a letter from his mother nobody can read.'),
  choices: () => [
    { id: 'buy', text: 'Buy the letter and keep it (2 copper)', style: 'mercy', req: s => s.char.coins < 2 ? 'Requires: 2 copper' : null, run: s => { coins(s, -2); s.char.items.push('A letter from a dead boy\'s mother'); say(s, 'You keep it under your mat. You don\'t know why.'); bump(s, 'daoHeart', 1); back(s, 0); } },
    { id: 'sandals', text: 'Buy the sandals', style: 'bargain', run: s => { coins(s, -Math.min(3, s.char.coins)); say(s, 'Good sandals. You need them more than he does.'); back(s, 0); } },
    { id: 'report', text: 'Tell them it\'s wrong', style: 'force', run: s => { say(s, '"Wrong?" the older one says. "When you die, we\'ll sell yours too." He is not being cruel. He is being exact.'); back(s, 0); } },
  ],
});

defineEvent({ id: 'cpLuAsk', scene: 'cp.luask', pool: 'sect:coldpine', weight: 2, once: true, cond: s => !!s.npcs.lu?.alive && (s.flags.luDebt || 0) >= 2 && s.t - (s.sect?.joinedT || 0) > 18 });
defineScene({
  id: 'cp.luask',
  enter: s => { const lu = s.npcs.lu; say(s, `${lu.name} finds you at night. He has not slept; you can see it. "There is a pill," he says. "In ${nameOf(s, 'fan', 'Steward Fan')}'s drawer. One pill that could take me past the wall. He would never miss it from a servant's mat. Do you understand what I'm asking?"`, 'narr', 'luask'); },
  choices: () => [
    { id: 'yes', text: 'Steal it for him', style: 'ruthless', hint: 'If you are caught, it is your hand, not his.', run: s => {
      const lu = s.npcs.lu;
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 60)) { say(s, `You get it. ${lu.name} weeps when you give it to him, silently, the way men do here. A month later he walks on the air for the first time in his life, and he looks for you in the crowd.`, 'warm'); remember(s, lu, 'stole the pill that saved me', 60, 6); lu.layer = 10; lu.growth = 0.2; chronicle(s, `Stole a pill from ${nameOf(s, 'fan', 'Steward Fan')} for ${lu.name}.`); s.char.karma += 1; }
      else { say(s, `${nameOf(s, 'fan', 'Steward Fan')} is sitting in the dark of his office, waiting. He doesn\'t call anyone. He breaks three fingers on your left hand, one by one, and asks each time who sent you.`); if (hurt(s, 14, `Beaten by ${nameOf(s, 'fan', 'Steward Fan')}`)) return; goto(s, 'cp.fanask'); return; }
      back(s, 0);
    } },
    { id: 'no', text: 'Refuse him gently', style: 'mercy', run: s => { say(s, `${s.npcs.lu.name} nods. "You're right," he says. "Of course you're right." He doesn't sit with you on the ledge again.`); remember(s, s.npcs.lu, 'refused me', -20, 4); back(s, 0); } },
    { id: 'tell', text: s => `Tell ${nameOf(s, 'fan', 'Steward Fan')} what he asked`, style: 'ruthless', run: s => { say(s, `${nameOf(s, 'fan', 'Steward Fan')} listens and gives you twenty contribution. ${s.npcs.lu.name} is sent to guard a mine in the north. You never see him again.`); s.sect!.contribution += 20; remember(s, s.npcs.lu, 'betrayed me', -80, 6); s.npcs.lu.place = 'gone'; chronicle(s, `Betrayed ${s.npcs.lu.name} to ${nameOf(s, 'fan', 'Steward Fan')}.`); remembered(s, { id: 'lu', name: s.npcs.lu.name, why: 'you sold me to the steward for twenty merit', grudge: true, layer: 9, growth: 0.6 }); back(s, 0); } },
  ],
});
defineScene({
  id: 'cp.fanask',
  enter: s => say(s, `"Who," ${nameOf(s, 'fan', 'Steward Fan')} says, very gently, holding your fourth finger.`),
  choices: () => [
    { id: 'name', text: 'Say Lu Heng\'s name', style: 'ruthless', run: s => { say(s, `He lets go. Lu Heng is sent to a mine in the north. ${nameOf(s, 'fan', 'Steward Fan')} pats your cheek. "Good," he says. "Honest."`); remember(s, s.npcs.lu, 'gave my name', -90, 6); s.npcs.lu.place = 'gone'; chronicle(s, 'Gave up Lu Heng\'s name under the steward\'s hand.'); remembered(s, { id: 'lu', name: s.npcs.lu.name, why: `you gave my name to ${nameOf(s, 'fan', 'Steward Fan')}`, grudge: true, layer: 9, growth: 0.6 }); back(s, 0); } },
    { id: 'silent', text: 'Say nothing', style: 'mercy', run: s => { say(s, 'He breaks the fourth finger. Then he lets you go. "Loyal," he says. "Loyal servants are rare. Rare things get used up." Lu Heng never knows what you did.'); if (hurt(s, 8, `Beaten by ${nameOf(s, 'fan', 'Steward Fan')}`)) return; remember(s, s.npcs.fan, 'kept silent', 5); bump(s, 'daoHeart', 4); back(s, 0); } },
  ],
});

// ---------- fights on the seven peaks ----------
defineFoe({
  id: 'centipede', name: 'the thing in the mist', kind: 'beast', power: 70, hp: 70, speed: 50, lethal: true, human: false, fleesAt: 0.25,
  trick: 'Swing the lantern into its eyes', deathCause: 'Eaten in the Misty Ravine', img: 'centipede',
  hits: ['Legs, dozens of them, close around you and squeeze.', 'Its jaws open your shoulder to the bone.', 'It goes over you like a river of knives.'],
  misses: ['It strikes where you were a moment ago.', 'Its jaws close on the rope instead of you.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled') {
      say(s, how === 'won' ? 'It stops moving one section at a time. The other disciple stares at you. On the way back he carries your basket without being asked.' : 'It pours itself back into the mist. You find what is left of the disciple at the back of the rope, and bring back his token for the hall.');
      s.sect!.contribution += how === 'won' ? 25 : 14;
      chronicle(s, how === 'won' ? 'Killed a ravine centipede in the Misty Ravine.' : 'Drove off a ravine centipede in the Misty Ravine.');
    } else { say(s, 'You run with the mist in your mouth and the sound of legs behind you, and then not behind you. You come back alone. The hall gives you four merit for the herbs. Nobody asks about the others.'); s.sect!.contribution += 4; }
    back(s, 0);
  },
});
defineFoe({
  id: 'guo', name: 'Guo Bing', kind: 'cultivator', power: 85, hp: 60, speed: 64, layer: 4, lethal: false, human: true, talk: 'plead',
  trick: 'Kick grit from the stair into his face', deathCause: 'Beaten to death on the stairs', avenger: 'Guo Bing\'s elder brother from the inner peaks',
  hits: ['His palm hits your chest and the stairs come up to meet you.', 'He hits you without seeming to move.', 'He kicks your knee sideways. Something in it says no.'],
  misses: ['You get your arm up in time. Barely.', 'He feints. You do not fall for it, for once.'],
  end: (s, how) => {
    const g = s.npcs.guo;
    if (how === 'killed') {
      say(s, 'Nobody saw. You tell yourself nobody saw.');
      if (chance(s, 0.55)) { say(s, 'Three days later the discipline hall comes for you. Someone always sees.', 'death'); die(s, 'Executed by the discipline hall for killing a fellow disciple', 'They do it in the courtyard of the first peak, in front of the servants, so everyone can learn. It is quick. That is the only mercy in it.'); return; }
      s.flags.guoBeaten = true; say(s, 'His body is found at the bottom of a ravine. The hall writes "fell". You do not sleep well for a year.');
    } else if (how === 'spared' || how === 'robbed') {
      s.flags.guoBeaten = true; remember(s, g, how === 'robbed' ? 'beat me and robbed me' : 'beat me', -50, 6); if (g) g.fear += 40;
      if (how === 'robbed') coins(s, randInt(s, 5, 20));
      say(s, `${g?.name || 'He'} does not ask for your share again. He does not forget, either. You see him watching you on the stairs, doing sums.`);
    } else if (how === 'lost' || how === 'talked') {
      s.sect!.contribution = 0; remember(s, g, 'put me in my place', 5);
      say(s, 'He takes everything. Then he takes his time. Juniors watch from the doorways and learn.'); learnHere(s, 'danger.seniors', 'experience');
    } else if (how === 'fled') say(s, 'You run down the stairs. Behind you, he laughs. Next month he will want double.');
    else say(s, 'He walks away.');
    back(s, 0);
  },
});

defineEvent({ id: 'cpSpar', scene: 'cp.spar', pool: 'sect:coldpine', weight: 2, cooldown: 12, cond: s => layerOf(s) >= 1 });
defineScene({
  id: 'cp.spar',
  enter: s => say(s, 'On the practice ledge the seniors are "teaching" juniors: one blow each, then another, until one side stops getting up. A senior with a shaved head points at you. "You. Come and learn something."'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Step onto the ledge', hint: 'Win and the hall notices you. Lose and everyone does.', run: s => startFight(s, 'sparSenior', cultivatorStats(layerOf(s) + randInt(s, 0, 2))) },
    { id: 'bow', style: 'withdraw', text: 'Bow and say you are not worthy', run: s => { say(s, '"No," he agrees, "you aren\'t," and picks someone else. The someone else is carried off the ledge an hour later.'); back(s, 0); } },
  ],
});
defineFoe({
  id: 'sparSenior', name: 'the shaved senior', kind: 'cultivator', power: 70, hp: 55, speed: 56, layer: 3, lethal: false, human: false,
  trick: 'Feint low, then go high', deathCause: 'Killed on the practice ledge',
  hits: ['His knuckles find your ribs.', 'He throws you onto the stone without effort.', 'A palm to the ear. The world rings.'],
  misses: ['You slip it.', 'He overreaches. You see it.'],
  end: (s, how) => {
    if (how === 'won') { say(s, 'He goes down and stays down a moment too long. When he gets up, he bows to you, very slightly. Someone in the crowd asks your name.'); s.sect!.contribution += 15; chronicle(s, 'Beat a senior on the practice ledge.'); }
    else if (how === 'lost') say(s, 'You are carried off the ledge. Nobody is unkind about it. Nobody is kind, either.');
    else if (how === 'foeFled') { say(s, 'He steps back and bows, as if that had been the lesson.'); s.sect!.contribution += 5; }
    else say(s, 'You step off the ledge. The crowd jeers. It is cheaper than bleeding.');
    back(s, 0);
  },
});

// ---------- the seven peaks (WORLD_BIBLE §7.2): each outer disciple is sent up one of them ----------
const PEAK_NAME: Record<string, string> = { sword: 'Sword Peak', pill: 'Pill Peak', talisman: 'Talisman Peak', beast: 'Beast Peak', formation: 'Formation Peak', scripture: 'Scripture Peak' };
export const peakName = (s: GameState) => (s.sect?.peak ? PEAK_NAME[s.sect.peak] : '');
defineEvent({ id: 'cpPeaks', scene: 'cp.peaks', pool: 'sect:coldpine', weight: 8, once: true, cond: s => !servant(s) && !s.sect?.peak && s.t - (s.sect?.joinedT || 0) >= 6 });
defineScene({
  id: 'cp.peaks',
  enter: s => say(s, 'A notice goes up in the outer court: the outer disciples of this year will be sent up the peaks. Six of the seven peaks take disciples; nobody goes up the seventh, where the ancestor sits, and nobody asks why. You are allowed to ask for one. You may not get it.', 'narr', 'peaks'),
  choices: () => [
    peakChoice('sword', 'Ask for the Sword Peak', 'Fighting. More fights. A sword art.'),
    peakChoice('pill', 'Ask for the Pill Peak', 'Furnaces, pills, poison. Your monthly pill is never "short".'),
    peakChoice('talisman', 'Ask for the Talisman Peak', 'Paper, cinnabar and patience. Talismans to tear in a fight.'),
    peakChoice('beast', 'Ask for the Beast Peak', 'An egg, if you are lucky. Something to feed for the rest of your life.'),
    peakChoice('formation', 'Ask for the Formation Peak', 'The peak\'s formations help those who sit inside them. Slow, quiet, safe.'),
    peakChoice('scripture', 'Ask for the Scripture Peak', 'The library. Things nobody else on the mountain knows.'),
  ],
});
function peakChoice(id: string, text: string, hint: string): ChoiceDef {
  return { id, text, hint, style: 'plain', run: s => {
    const wanted = id, got = check(s, (s.sect?.contribution || 0) / 2 + stat(s, 'luck'), 55) ? wanted : pick(s, ['pill', 'talisman', 'formation', 'scripture', 'sword', 'beast']);
    s.sect!.peak = got;
    say(s, got === wanted ? `You are sent up the ${PEAK_NAME[got]}.` : `You asked for the ${PEAK_NAME[wanted]}. You are sent up the ${PEAK_NAME[got]}. Nobody explains.`);
    if (got === 'sword') giveArt(s, 'peakSword', 'The Sword Peak\'s instructor presses a slip to your forehead on the first day:');
    if (got === 'beast') { s.flags.beastEgg = 0; say(s, 'They give you an egg the size of a fist, grey and warm. "Keep it against your skin," the keeper says. "If it hatches, it is yours. If not, we eat it."'); }
    chronicle(s, `Was sent up the ${PEAK_NAME[got]} of the Cold Pine.`);
    pass(s, 1); if (s.dead) return; back(s, 0);
  } };
}
export const PEAK_ACTIONS: ChoiceDef[] = [
  { id: 'peak-sword', style: 'force', text: 'Drill on the Sword Peak', show: s => s.sect?.peak === 'sword', run: s => {
    say(s, pick(s, ['A thousand cuts at a post until your arms are lead. The instructor says "no" to each one.', 'Pairs drill on the edge of the cliff. Somebody always goes over. This month, not you.']));
    s.char.martial = Math.min(100, s.char.martial + 3); s.sect!.contribution += 3;
    pass(s, 1); if (s.dead) return;
    if (lay(s) >= 1 && chance(s, 0.3)) { startFight(s, 'sparSenior', cultivatorStats(lay(s) + randInt(s, 0, 2))); return; }
    back(s, 0.2);
  } },
  { id: 'peak-pill', style: 'observe', text: 'Tend the Pill Peak furnaces', show: s => s.sect?.peak === 'pill', run: s => {
    say(s, pick(s, ['You feed nine furnaces at once and learn which one is lying to you.', 'A batch comes out perfect. The elder gives you one, as a lesson in what perfect tastes like.']));
    takePill(s, 25, 4); s.flags.alchemy = (s.flags.alchemy || 0) + 2; s.sect!.contribution += 3;
    pass(s, 1); if (s.dead) return; back(s, 0.25);
  } },
  { id: 'peak-talisman', style: 'observe', text: 'Draw talismans on the Talisman Peak (a month)', show: s => s.sect?.peak === 'talisman', run: s => {
    pass(s, 1); if (s.dead) return;
    if (check(s, stat(s, 'comprehension') + lay(s) * 2, 55)) {
      const id = pick(s, ['fire', 'shield', 'escape', 'fire', 'shield']); s.char.talismans[id] = (s.char.talismans[id] || 0) + 1;
      say(s, `Thirty sheets ruined. The thirty-first holds: ${withArticle(TALISMANS[id].name)}. You may keep one in three.`);
    } else say(s, 'A month of sheets, and every one of them is only paper with red ink on it.');
    s.sect!.contribution += 2; back(s, 0.25);
  } },
  { id: 'peak-formation', style: 'observe', text: 'Help maintain the Formation Peak\'s formations', show: s => s.sect?.peak === 'formation', run: s => {
    say(s, pick(s, ['You re-cut a groove in the stone that has worn shallow in four hundred years of rain. The air on the peak hums a note higher.', 'You walk the formation lines at night, carrying a lamp, looking for cracks. You find one. The elder nods.']));
    s.sect!.contribution += 4; pass(s, 1); if (s.dead) return; back(s, 0.2);
  } },
  { id: 'peak-scripture', style: 'observe', text: 'Read in the Scripture Pavilion', show: s => s.sect?.peak === 'scripture', run: s => {
    const books = [
      { t: 'A treatise on the second step, mostly crossed out by later hands: "Above the core, a soul is born. Above the soul…" The rest is torn away.', k: 'cult.golden_core' },
      { t: 'A record of the Grading Assembly five hundred years ago. Qianyu\'s line is the shortest on the page.', k: 'world.nation_tiers' },
      { t: 'A manual called "On the Foundation" by an elder who reached it with three fires. He spends two pages on the fires and forty on regret.', k: 'cult.life_fires' },
      { t: 'An old elder\'s diary: "The air was sweeter when I was young. My master said the same. His master said the same."', k: 'world.qi_thinning' },
      { t: 'A list of the dead from the last opening of the valley in the west. It is a long list.', k: 'place.sunken_ruins' },
    ];
    const b = pick(s, books); say(s, b.t); learnHere(s, b.k, 'book', { itemId: `scripture:${b.k}` });
    if (chance(s, 0.25)) bump(s, 'comprehension', 1);
    pass(s, 1); if (s.dead) return; back(s, 0.2);
  } },
];
