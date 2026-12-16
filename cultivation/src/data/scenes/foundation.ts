// Things you can do with qi besides sitting: breathe through spirit stones, practise an art, wash out the grey.
// And the grey itself (taint, WORLD_BIBLE §3.7): what the Skywarden's qi does to a body, year after year.
import { roomForPet } from '../pets';
import { knowsStones } from '../../engine/words';
import { petActions } from './pets';
import { newPet } from '../pets';
import { defineScene, goto, check, bump, stat, living, remember, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { cultivate, addTaint, atWall, atPeak, layerOf, canEstablish } from '../../engine/cultivation';
import { learnHere, isConfirmed, knowsTerm, hasUnlock } from '../../engine/knowledge';
import { ARTS } from '../arts';
import { echoIn } from '../../engine/echoes';
import { PILLS } from '../pills';
import { after } from './flow';
import { condenseAction, palaceAction } from './core';
import { soulActions } from './soul';
import { forgingActions } from './forging';
import { orificeActions } from './orifices';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
export const stonesWord = (s: GameState) => (hasUnlock(s, { kind: 'ui_label', target: 'stones' }) || knowsStones(s) ? 'spirit stones' : 'warm white stones');
const can = (s: GameState) => !!s.char.manual && s.char.roots.kind !== 'none' && isConfirmed(s, 'cult.qi');

/** Give the character an art to learn (a slip, a page, a teacher). */
export function giveArt(s: GameState, id: string, how: string) {
  const c = s.char;
  if (c.arts.includes(id) || c.scrolls.includes(id)) return false;
  c.scrolls.push(id);
  say(s, `${how} ${ARTS[id].name}: ${ARTS[id].desc}`);
  learnHere(s, 'cult.arts', 'conversation', { npcId: `art:${id}` });
  return true;
}

/** Extra choices wherever you can breathe (added to breathActions). */
export function extraBreath(): ChoiceDef[] {
  return [
    { id: 'stones', style: 'bargain', text: s => `Breathe with ${stonesWord(s)} in your hands (a season, 3 of them)`,
      show: s => can(s) && s.char.stones >= 3 && !atWall(s) && !atPeak(s), hint: 'Much faster. The stones go grey and crumble. Something of the grey stays in you.',
      run: s => {
        s.char.stones -= 3;
        say(s, 'You hold the stones until they are cold and grey and crumble between your fingers. The qi in them goes into you like hot soup into an empty belly.');
        cultivate(s, 3, 3 * 45); addTaint(s, 1.5);
        if (s.dead) return; after(s, poolOf(s), 0.3);
      } },
    { id: 'practise', style: 'observe', text: s => `Practise ${ARTS[s.char.scrolls[0]].name} (a season)`,
      show: s => can(s) && s.char.scrolls.length > 0 && layerOf(s) > 0, hint: 'Months of getting it wrong, until one day the body understands.',
      run: s => {
        const c = s.char, a = ARTS[c.scrolls[0]];
        // Old Hands (step 2d): an art mastered in another life comes back twice as fast
        const old = (echoIn(s)?.arts || []).includes(a.id);
        if (!c.studying || c.studying.id !== a.id) {
          c.studying = { id: a.id, months: 0 };
          if (old) say(s, 'Your hands know this before you have finished reading the first line. You have done it before. Not in this body.', 'warm');
        }
        pass(s, 3); if (s.dead) return;
        const good = check(s, stat(s, 'comprehension') + layerOf(s), a.hard);
        c.studying.months += (good ? 3 * Math.max(0.5, Math.min(2, stat(s, 'comprehension') / 50)) : 1) * (old ? 2 : 1);
        if (c.studying.months >= a.months) {
          c.arts.push(a.id); c.scrolls.shift(); c.studying = null;
          say(s, `One morning your body does it before you think of it. ${a.name}. It is yours now.`, 'warm');
          learnHere(s, 'cult.arts', 'experience'); chronicle(s, `Mastered ${a.name}.`);
        } else say(s, good ? pick(s, ['It almost comes. Almost.', 'You can feel the shape of it now, like a word on the tip of your tongue.']) : pick(s, ['Nothing. Your hands do what hands do. The art stays on the page.', 'You get it wrong for three months straight.']));
        after(s, poolOf(s), 0.3);
      } },
    { id: 'purge', style: 'special', text: s => `Swallow ${isConfirmed(s, PILLS.purge.know) ? `the ${PILLS.purge.name}` : 'the white pill that smells of nothing'}`,
      show: s => (s.char.pills.purge || 0) > 0 && s.char.taint >= 5, hint: 'It hurts. It is meant to.',
      run: s => {
        const c = s.char; c.pills.purge -= 1;
        say(s, 'It goes through you like lye through a drain. For nine days everything you eat comes back up grey. On the tenth day you can see more clearly than you have in years.');
        addTaint(s, -15); c.health = Math.max(1, c.health - 10); c.toxicity = Math.min(100, c.toxicity + 5);
        learnHere(s, 'item.purge_pill', 'experience'); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0.1);
      } },
    { id: 'establish', style: 'special', text: s => knowsTerm(s, 'Foundation') ? 'Open the jade box: try for Foundation' : 'Open the jade box and try for what comes after',
      show: s => canEstablish(s) && (s.char.pills.foundation || 0) > 0, hint: 'Three months. Most who try, fail. Some die.',
      run: s => goto(s, 'fd.ready') },
    ...orificeActions, condenseAction, palaceAction, ...soulActions, ...forgingActions,
    ...BEAST_ACTIONS, ...petActions,
  ];
}
// eggs and beasts, for anyone who has one (Cold Pine's Beast Peak, or the Black Marsh stalls)
const BEAST_ACTIONS: ChoiceDef[] = [
  { id: 'egg', style: 'mercy', text: 'Keep the grey egg warm against your skin (a month)', show: s => roomForPet(s) && typeof s.flags.beastEgg === 'number', run: s => {
    pass(s, 1); if (s.dead) return;
    s.flags.beastEgg = (s.flags.beastEgg || 0) + 1;
    if (s.flags.beastEgg >= 3 && !s.flags.eggDud && check(s, stat(s, 'luck') + stat(s, 'daoHeart') / 2, 50)) {
      const kind = pick(s, ['grey-winged hawk', 'ash weasel', 'stone-backed lizard', 'pale mountain cat']), name = pick(s, ['Ash', 'Little Stone', 'Smoke', 'Pine', 'Cinder']);
      newPet(s, ({ 'grey-winged hawk': 'hawk', 'ash weasel': 'weasel', 'stone-backed lizard': 'lizard', 'pale mountain cat': 'cat' } as const)[kind as 'ash weasel'], name, 30 + layerOf(s) * 4);
      say(s, `One night the egg cracks against your chest. What climbs out is a ${kind}, wet and furious, and it bites your thumb to the bone and then falls asleep on it. You call it ${name}.`, 'warm');
      chronicle(s, `Hatched a ${kind} and called it ${name}.`);
    } else if (s.flags.beastEgg >= 6) { s.flags.beastEgg = 'dead'; say(s, s.flags.eggDud ? 'The egg goes cold. When you crack it, there is only grey dust inside. It never had anything in it.' : 'The egg goes cold in the night. Whatever was in it did not want to be born.'); delete s.flags.eggDud; }
    else say(s, 'Something inside the egg moves when you hum.');
    after(s, s.sect ? `sect:${s.sect.id}` : s.location, 0.2);
  } },
];

// ---------- the grey (taint) ----------
const greyIn = (min: number) => (s: GameState) => s.char.taint >= min;
defineEvent({ id: 'tnNails', scene: 'tn.nails', pool: 'taint', weight: 5, once: true, cond: greyIn(25) });
defineScene({
  id: 'tn.nails',
  enter: s => say(s, 'You notice your fingernails one morning. They have gone the colour of old ash, all ten of them, from the root out. They do not hurt. When you breathe in deeply, something faintly grey moves under them.', 'narr', 'greynails'),
  choices: () => [
    { id: 'look', style: 'observe', text: 'Sit and follow the grey back to where it comes from', run: s => {
      say(s, `It comes from ${knowsTerm(s, 'qi') ? 'the qi' : 'the cold you breathe in'}. All of it. Every breath you have ever taken in has had a little of it in it, the way river water has a little silt. It has been settling in you for years. It is not leaving.`);
      learnHere(s, 'cult.taint', 'experience'); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0);
    } },
    { id: 'hide', style: 'withdraw', text: 'Wear gloves. Tell nobody.', run: s => { say(s, 'You buy gloves. People notice the gloves instead.'); learnHere(s, 'cult.taint', 'experience'); after(s, poolOf(s), 0); } },
  ],
});
defineEvent({ id: 'tnEyes', scene: 'tn.eyes', pool: 'taint', weight: 4, once: true, cond: greyIn(45) });
defineScene({
  id: 'tn.eyes',
  enter: s => {
    const n = living(s, x => x.met && x.place === s.location && !x.family)[0] || living(s, x => x.family)[0];
    s.scene.data = { who: n?.id };
    say(s, `${n ? n.name : 'Someone'} stops in the middle of a sentence and looks at your eyes. In the water bucket, later, you see why. In certain light they reflect wrong, the way a cat's do at night, but grey.`, 'narr', 'greyeyes');
  },
  choices: () => [
    { id: 'ok', text: 'Laugh it off', style: 'deceive', run: s => { const n = s.npcs[s.scene.data?.who]; if (n) { n.fear += 15; remember(s, n, 'saw the grey in my eyes', -5); } say(s, 'They laugh too. Afterwards they find reasons not to sit near you.'); after(s, poolOf(s), 0); } },
    { id: 'away', text: 'Keep away from people for a while', style: 'withdraw', run: s => { say(s, 'You eat alone for a season. It is easier than being looked at.'); bump(s, 'daoHeart', -1); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0); } },
  ],
});
defineEvent({ id: 'tnVoices', scene: 'tn.voices', pool: 'taint', weight: 3, cooldown: 24, cond: greyIn(65) });
defineScene({
  id: 'tn.voices',
  enter: s => say(s, 'In the night the grey talks. Not in words. In a kind of pressure behind the eyes that wants things. Tonight it wants you to go outside and look up.'),
  choices: () => [
    { id: 'resist', style: 'mercy', text: 'Hold on to the bed frame until morning', run: s => {
      if (check(s, stat(s, 'daoHeart'), 60)) say(s, 'You hold on. In the morning your hands are bleeding from the frame. You are still inside.');
      else { say(s, 'You wake up outside, on your back, looking up. You do not remember going out. Your throat is raw, as if you had been shouting at the sky all night.', 'death'); bump(s, 'daoHeart', -3); s.char.health = Math.max(1, s.char.health - 6); }
      after(s, poolOf(s), 0);
    } },
    { id: 'go', style: 'special', text: 'Go outside and look up', hint: '"Don\'t look up too long."', run: s => {
      say(s, 'You look up. For a moment the whole sky is one grey eye, half-open, looking at something far away. Then it is only clouds. The grey in you is very quiet afterwards, like a dog that has been fed.', 'death', 'eye');
      addTaint(s, 3); bump(s, 'sense', 2); learnHere(s, 'mystery.looked_back', 'experience');
      chronicle(s, 'Looked up at the sky one night, and something was there.');
      after(s, poolOf(s), 0);
    } },
  ],
});

