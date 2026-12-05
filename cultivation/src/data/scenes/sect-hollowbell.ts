// HOLLOW BELL TEMPLE — the quiet sect. Bells in mist, incense, monks who never raise their voices.
// Tone: gentleness with something wrong underneath. They take orphans and children who "hear too much".
// The criminals brought to the lower hall are "released". Their souls are not.
import { defineScene, goto, check, bump, hurt, remember, npcDies, stat, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { learnHere, knowsTerm } from '../../engine/knowledge';
import { happened } from '../../engine/world';
import { joinSect, person, cultivateAction, giveManual, desertAction } from './sect-common';
import { after } from './flow';
import { BELL_HALL_ACTIONS } from './divisions';
import { giveArt } from './foundation';
import { canEstablish, layerOf as lay } from '../../engine/cultivation';
import { addTaint } from '../../engine/cultivation';

import { startFight, defineFoe } from '../../engine/combat';
import { bellHelp } from './walls';

const back = (s: GameState, p = 0.3) => after(s, 'sect:hollowbell', p);
const temple = (s: GameState) => (knowsTerm(s, 'Hollow Bell') ? 'Hollow Bell' : 'the temple');

defineScene({
  id: 'hb.arrive',
  enter: s => {
    say(s, 'THE TEMPLE IN THE MIST', 'head', 'hollowbell');
    say(s, 'Nine days on foot behind the monk, who never seems to walk faster than you and is always ahead. The temple is built into a cliff above a gorge so deep the river is only a sound. Bells hang everywhere: in doorways, from eaves, from the branches of dead trees. When the wind moves, they ring. One of them, somewhere deep in the rock, rings when the wind does not move.');
    learnHere(s, 'sect.hollowbell', 'observation');
    joinSect(s, 'hollowbell', 'novice');
    person(s, 'kong', 'Brother Kong', 'male', 79, 'sweeper monk', 'gentle', 90, 'hollowbell');
    person(s, 'wu', 'Sister Wu', 'female', 60, 'soul nun', 'serene', 180, 'hollowbell');
    person(s, 'shu', 'Little Shu', 'female', 11, 'novice', 'quiet', 70, 'hollowbell');
    say(s, 'They shave your head. Nobody hits you. Nobody shouts. A nun with a voice like warm water asks you about every night you have ever had a nightmare, and writes nothing down, and remembers all of it.');
    giveManual(s, 'bellSilence', `On the seventh night ${nameOf(s, 'wu', 'Sister Wu')} says a string of words into your ear, once, and walks away.`);
  },
  choices: () => [{ id: 'begin', text: 'Take the broom you are given', run: s => { pass(s, 1); if (s.dead) return; goto(s, 'sect.hollowbell'); } }],
});

defineScene({
  id: 'sect.hollowbell',
  choices: () => [
    { id: 'sweep', text: s => `Sweep the courtyards with ${nameOf(s, 'kong', 'Brother Kong')}`, show: s => !!s.npcs.kong?.alive, run: s => {
      const k = s.npcs.kong;
      say(s, pick(s, [`${k.name} sweeps with three fingers on his left hand. Nobody tells you where the other two went. He hums while he sweeps, the same four notes, always.`, `"Sweep the leaves toward the gorge," ${k.name} says. "Never toward the lower hall." He doesn\'t explain. He never explains.`, 'You sweep from dawn to noon. The leaves fall faster than you can sweep. That is the point, a monk tells you. You don\'t think it is.']));
      remember(s, k, 'swept with me', 3); s.sect!.contribution += 2; pass(s, 1); back(s);
    } },
    { id: 'chant', text: 'Chant for the dead in the main hall', style: 'observe', run: s => {
      say(s, pick(s, ['Two hundred voices, one sound. After an hour you stop hearing your own voice. After two you stop hearing anything at all, and something hears you.', 'You chant for a magistrate\'s mother. Her family paid in silver. The magistrate sits at the back and yawns.']));
      bump(s, 'daoHeart', 1); if (chance(s, 0.3)) bump(s, 'sense', 1); s.sect!.contribution += 2; pass(s, 1); back(s, 0.3);
    } },
    ...cultivateAction('hollowbell', ['You sit in the silence between two bells, as the nun told you. It is never quite silent.', 'You breathe in the bell cave. The deep bell rings once, from somewhere below, and the cold in your belly moves toward it like a dog to its master.']),
    { id: 'listen', text: 'Sit by yourself and listen to the deep bell', style: 'observe', show: s => s.char.roots.kind === 'none' || !s.char.manual, run: s => {
      say(s, 'You have nothing inside you for the words to move. But you can listen. The deep bell has more than one voice. Some of them are screaming, very far away.');
      bump(s, 'sense', 2); s.flags.heardBellVoices = (s.flags.heardBellVoices || 0) + 1;
      if (s.flags.heardBellVoices >= 3) learnHere(s, 'sect.hollowbell_souls', 'overheard', { npcId: 'the-bell' });
      pass(s, 1); back(s, 0.3);
    } },
    { id: 'wu', text: s => `Confess to ${nameOf(s, 'wu', 'Sister Wu')}`, style: 'mercy', show: s => !!s.npcs.wu?.alive, run: s => {
      const w = s.npcs.wu;
      say(s, pick(s, [`${w.name} listens to everything you have ever done wrong. When you finish she holds your hands. "There," she says. "Now I carry it." You feel lighter. You also feel, very faintly, that something was taken.`, `${w.name} asks about the people you have lost. She asks their names twice, as if memorising them.`]));
      remember(s, w, 'confessed', 8); bump(s, 'daoHeart', 2); s.char.karma = Math.max(0, s.char.karma - 1);
      pass(s, 1); back(s, 0.25);
    } },
    { id: 'shu', text: s => `Look after ${s.npcs.shu?.name}`, show: s => !!s.npcs.shu?.alive, style: 'mercy', run: s => {
      const sh = s.npcs.shu;
      say(s, pick(s, [`${sh.name} is eleven and has not spoken since she came. She follows you while you sweep. When you hum ${nameOf(s, 'kong', 'Brother Kong')}\'s four notes, she hums the fifth.`, `${sh.name} wakes screaming. You sit with her until the bell stops. She holds two of your fingers so hard they go white.`]), 'warm');
      remember(s, sh, 'looked after me', 12); pass(s, 1); back(s, 0.25);
    } },
    { id: 'alms', text: 'Go down to the villages with a begging bowl', run: s => {
      say(s, pick(s, ['Villagers kneel to the grey robe, not to you. They give rice, eggs, and once a child, which you are told to bring back.', 'An old woman fills your bowl and asks you to chant for her son. You don\'t know the words for a son. You make them up. She cries anyway.']));
      learnHere(s, 'sect.hollowbell', 'observation'); pass(s, 1); back(s, 0.2);
    } },
    bellHelp,
    ...BELL_HALL_ACTIONS,
    { id: 'tremor', style: 'mercy', text: s => `Ask ${s.npcs.wu?.name || 'the nun'} to teach you how the bells are rung`, show: s => lay(s) >= 1 && !!s.npcs.wu?.alive && (s.npcs.wu.opinion || 0) >= 25 && !s.char.arts.includes('bellTremor') && !s.char.scrolls.includes('bellTremor'),
      run: s => { giveArt(s, 'bellTremor', `${s.npcs.wu.name} puts two fingers on your forehead and hums one note into them.`); back(s, 0); } },
    { id: 'wash', style: 'special', text: 'Sit under the deep bell and let it take the grey out of you', show: s => s.char.taint >= 15 && !!s.npcs.wu?.alive, hint: 'It takes the grey. It always takes something else too.',
      run: s => { addTaint(s, -20); bump(s, 'daoHeart', -2); s.char.lifespan = Math.max(1, s.char.lifespan - 3); say(s, `The bell rings once, inside you, and the grey goes out of ${knowsTerm(s, 'qi') ? 'your qi' : 'the cold inside you'} like smoke out of a room. Something else goes with it. Three years, you think, from the way your hands look afterwards.`); learnHere(s, 'sect.hollowbell_souls', 'experience'); pass(s, 1); if (s.dead) return; back(s, 0); } },
    { id: 'soulpill', style: 'special', text: s => `Ask ${s.npcs.wu?.name || 'the nun'} for help with the door after the last layer`, show: s => canEstablish(s) && !!s.npcs.wu?.alive && !s.flags.soulPill,
      req: s => (s.npcs.wu?.opinion || 0) < 40 ? `Requires: ${nameOf(s, 'wu', 'Sister Wu')} to trust you more` : null, hint: 'The temple has no pills. Everyone says so.',
      run: s => {
        s.flags.soulPill = true; s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; s.char.karma += 2;
        say(s, `${s.npcs.wu.name} brings you a jade box from the lower hall. The pill inside is warm, the way a hand is warm. When you hold it to your ear, something inside it is crying, very far away. "Thirty souls," she says gently. "Bad men, all of them. Don't waste them."`, 'death');
        learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'wu' }); learnHere(s, 'sect.hollowbell_souls', 'experience'); chronicle(s, 'Was given a Foundation Pill refined from thirty souls.'); back(s, 0);
      } },
    { id: 'lower', text: 'Carry rice down to the lower hall', style: 'observe', hint: 'Novices are not allowed past the second door.', run: s => goto(s, 'hb.lower') },
    { id: 'rest', text: 'Rest', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'A monk brings you broth without being asked. Nobody here is ever unkind. You are beginning to find that frightening.'); s.char.health = Math.min(s.char.maxHealth, s.char.health + 8); pass(s, 1); back(s, 0.1); } },
    desertAction('hollowbell', 'Walk out through the mist one night and keep walking'),
  ],
});

defineScene({
  id: 'hb.lower',
  enter: s => say(s, 'The stair goes down into the rock, cold enough to see your breath. At the second door a monk takes the rice from you and waits for you to leave. Behind him, through the crack, there is a room with a bell as tall as three men hanging over a stone table with straps.', 'narr', 'lowerhall'),
  choices: () => [
    { id: 'leave', text: 'Leave the rice and go back up', style: 'withdraw', run: s => { say(s, 'You go back up. The cold follows you halfway.'); back(s, 0.1); } },
    { id: 'peek', text: 'Find a reason to linger and watch', style: 'observe', hint: 'If they see you, they will be gentle about it.', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 62)) {
        say(s, `They bring in a man in chains, a bandit, they say, who burned a village. ${nameOf(s, 'wu', 'Sister Wu')} puts her hand on his head and speaks softly. The great bell rings without anyone touching it. The man stops struggling. His eyes stay open. They do not bury him. They hang a small new bell in the corridor, and it begins, faintly, to ring.`);
        learnHere(s, 'sect.hollowbell_souls', 'observation'); bump(s, 'daoHeart', 3);
        chronicle(s, 'Saw what happens in the lower hall of Hollow Bell.');
      } else {
        say(s, `A hand on your shoulder: ${nameOf(s, 'wu', 'Sister Wu')}, smiling. "You are curious," she says. "Curiosity is a kind of hunger. We will feed it, when you are ready." She walks you back up herself.`);
        remember(s, s.npcs.wu, 'saw me at the lower door', -5, 3); s.flags.wuWatching = true;
      }
      pass(s, 1); if (s.dead) return; back(s, 0);
    } },
  ],
});

// ---------- events in the mist ----------
defineEvent({ id: 'hbShu', scene: 'hb.shu', pool: 'sect:hollowbell', weight: 2, once: true, cond: s => !!s.npcs.shu?.alive && s.t - (s.sect?.joinedT || 0) > 10 });
defineScene({
  id: 'hb.shu',
  enter: s => { const sh = s.npcs.shu; say(s, `${sh.name} is gone. Her mat is folded. The monks say she has been "called to the lower hall for her gift". She heard things too, like you. Two days later, in the corridor of small bells, there is a new one. When you walk past, it rings five notes.`, 'narr', 'newbell'); },
  choices: () => [
    { id: 'kong', text: s => `Ask ${nameOf(s, 'kong', 'Brother Kong')}`, style: 'observe', show: s => !!s.npcs.kong?.alive, run: s => {
      say(s, `${s.npcs.kong.name} stops sweeping. He looks at you for a long time. "Sweep toward the gorge," he says. "Not toward the lower hall. Did you never wonder why?" He holds up his hand with three fingers. "I wondered. Once."`);
      npcDies(s, s.npcs.shu, 'Called to the lower hall of Hollow Bell'); learnHere(s, 'sect.hollowbell_souls', 'conversation', { npcId: 'kong', trusted: s.npcs.kong.opinion > 20 }); back(s, 0);
    } },
    { id: 'bell', text: 'Stand by the new bell at night', style: 'observe', run: s => {
      say(s, 'You hum the four notes. The bell hums the fifth.');
      npcDies(s, s.npcs.shu, 'Called to the lower hall of Hollow Bell'); learnHere(s, 'sect.hollowbell_souls', 'observation'); bump(s, 'daoHeart', 4);
      chronicle(s, `${s.npcs.shu.name} was taken to the lower hall. Her bell still hums.`); back(s, 0);
    } },
    { id: 'accept', text: 'Accept what the monks say', style: 'withdraw', run: s => { npcDies(s, s.npcs.shu, 'Called to the lower hall of Hollow Bell'); say(s, 'It is easier. Everything here is easier if you accept it.'); back(s, 0); } },
  ],
});

defineEvent({ id: 'hbChosen', scene: 'hb.chosen', pool: 'sect:hollowbell', weight: 1.5, once: true, cond: s => s.char.stats.sense >= 55 && s.t - (s.sect?.joinedT || 0) > 20 });
defineScene({
  id: 'hb.chosen',
  enter: s => say(s, `${nameOf(s, 'wu', 'Sister Wu')} sits down beside you after evening chant. "You hear very well," she says. "The lower hall needs someone to carry the lamp. It is an honour. You would learn things no novice learns." Her hand is on yours. It is warm. It is always warm.`),
  choices: () => [
    { id: 'yes', text: 'Accept the honour', style: 'plain', hint: 'You know what happened to the last one who heard well. Or you think you do.', run: s => {
      if (check(s, stat(s, 'daoHeart') + stat(s, 'luck') / 2, 65)) {
        say(s, `You carry the lamp for a year. You see the straps used eleven times. You learn the words that make a soul stay. On the last night ${nameOf(s, 'wu', 'Sister Wu')} tells you that you are ready to be "given to the bell". You run before dawn and do not stop for nine days.`);
        learnHere(s, 'sect.hollowbell_souls', 'observation'); bump(s, 'sense', 4); s.sect!.contribution += 30;
        chronicle(s, 'Carried the lamp in the lower hall for a year, then ran.');
        pass(s, 12); if (s.dead) return;
        s.sect = null; s.flags.deserter = 'hollowbell'; s.location = 'riverfork'; goto(s, 'riverfork');
      } else {
        say(s, `The lamp is heavy. The room is cold. The straps are your size. ${nameOf(s, 'wu', 'Sister Wu')} holds your hand the whole time and tells you it is a gift.`, 'death');
        hurt(s, 999, 'Given to the bell in the lower hall');
      }
    } },
    { id: 'no', text: 'Say you are not worthy', style: 'deceive', run: s => {
      if (check(s, s.char.learning + stat(s, 'daoHeart') / 2, 55)) { say(s, '"Humble," she says. "That is a good sign too." She lets go of your hand. She does not ask again, yet.'); }
      else { say(s, 'She smiles. "Everyone says that." She will ask again in a year.'); s.flags.wuWatching = true; }
      back(s, 0);
    } },
    { id: 'flee', text: 'Thank her, and leave the temple that same night', style: 'withdraw', run: s => {
      say(s, 'You walk out through the mist with nothing. Behind you, very faintly, every bell in the temple rings once, all together, though there is no wind.');
      learnHere(s, 'danger.deserters', 'experience'); s.sect = null; s.flags.deserter = 'hollowbell'; chronicle(s, `Fled Hollow Bell Temple the night ${nameOf(s, 'wu', 'Sister Wu')} chose you.`);
      pass(s, 1); if (s.dead) return; s.location = 'riverfork'; goto(s, 'riverfork');
    } },
  ],
});

defineEvent({ id: 'hbCriminal', scene: 'hb.criminal', pool: 'sect:hollowbell', weight: 2, cooldown: 16 });
defineScene({
  id: 'hb.criminal',
  enter: s => say(s, 'Soldiers bring a prisoner up the gorge path: a young woman, chained, who killed a magistrate\'s son. "For release," the officer says, and the monks bow. As she passes you she says, very quietly, "They don\'t let you go. Do you know that? They don\'t let you go."'),
  choices: () => [
    { id: 'water', text: 'Give her water', style: 'mercy', run: s => { say(s, 'She drinks. "Remember my name," she says, and tells you. Nobody else in the world will remember it.'); bump(s, 'daoHeart', 2); learnHere(s, 'sect.hollowbell_souls', 'conversation', { npcId: 'prisoner' }); back(s, 0); } },
    { id: 'look', text: 'Look away', style: 'withdraw', run: s => { say(s, 'You look away. The monks take her down the stair. That night there is a new bell.'); back(s, 0); } },
    { id: 'tell', text: s => `Tell ${nameOf(s, 'wu', 'Sister Wu')} what the prisoner said`, style: 'ruthless', show: s => !!s.npcs.wu?.alive, run: s => { say(s, `${nameOf(s, 'wu', 'Sister Wu')} thanks you warmly. "Fear makes people say strange things." You are given an extra bowl of rice. You eat it.`); remember(s, s.npcs.wu, 'reported to me', 10); back(s, 0); } },
  ],
});

defineEvent({ id: 'hbFall', scene: 'hb.fall', pool: 'sect:hollowbell', weight: s => (happened(s, 'hollowBellFell') ? 50 : 0), once: true });
defineScene({
  id: 'hb.fall',
  enter: s => say(s, 'Fire in the night. People in black silk come down the cliff on threads too thin to see. They do not fight like soldiers. Monks fall in the corridors without a mark on them. The great bell rings and rings and then, for the first time, stops.', 'death', 'templefire'),
  choices: () => [
    { id: 'run', text: 'Run for the gorge path', style: 'withdraw', run: s => { if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 50)) { say(s, 'You get out. Behind you the temple burns all night. In the morning a thousand small bells lie in the ash, cracked, silent.'); chronicle(s, `Escaped when ${temple(s)} burned.`); s.sect = null; s.location = 'riverfork'; pass(s, 1); if (s.dead) return; goto(s, 'riverfork'); } else { say(s, 'A thread catches your throat in the dark.'); hurt(s, 999, `Killed when ${temple(s)} burned`); } } },
    { id: 'kong', text: s => `Go back for ${nameOf(s, 'kong', 'Brother Kong')}`, style: 'mercy', show: s => !!s.npcs.kong?.alive, run: s => { say(s, `${s.npcs.kong.name} is in the courtyard, sweeping, as the roof burns. "Toward the gorge," he says, and pushes you that way with his three-fingered hand.`, 'warm'); npcDies(s, s.npcs.kong, 'Died sweeping as the temple burned'); s.sect = null; s.location = 'riverfork'; pass(s, 1); if (s.dead) return; goto(s, 'riverfork'); } },
    { id: 'bells', text: 'Smash the corridor of small bells', style: 'force', run: s => { say(s, 'You break them one by one with a broom handle. With each one, something rushes past you in the smoke, cold, and gone. The last one is Shu\'s. Then the corridor collapses behind you.'); bump(s, 'daoHeart', 6); s.char.karma = Math.max(0, s.char.karma - 5); chronicle(s, 'Broke the small bells as the temple burned.'); s.sect = null; s.location = 'riverfork'; if (hurt(s, 12, 'Burned in the bell corridor')) return; pass(s, 1); if (s.dead) return; goto(s, 'riverfork'); } },
  ],
});

// ---------- something gets out of a bell ----------
defineEvent({ id: 'hbLoose', scene: 'hb.loose', pool: 'sect:hollowbell', weight: 1.5, cooldown: 30, cond: s => !s.world.events.includes('hollowBellFell') });
defineScene({
  id: 'hb.loose',
  enter: s => say(s, 'In the night one of the small bells in the lower corridor falls. You hear it hit the stone and crack. Then you hear something in the corridor that is not walking, coming up the stairs toward the novices\' hall.', 'narr', 'loose'),
  choices: () => [
    { id: 'stand', style: 'force', text: 'Stand in the doorway with a lamp', hint: 'There are children asleep behind you.', run: s => { s.char.karma = Math.max(0, s.char.karma - 0.5); startFight(s, 'looseSoul'); } },
    { id: 'wu', style: 'withdraw', text: s => `Run for ${nameOf(s, 'wu', 'Sister Wu')}`, run: s => {
      if (check(s, s.char.martial / 2 + stat(s, 'sense'), 55)) { say(s, 'You find her already on the stairs, as if she had been waiting. She puts a hand on your shoulder, moves you aside, and walks down into the dark, humming. In the morning the corridor has a new small bell. You do not ask where the old one\'s person went.'); learnHere(s, 'sect.hollowbell_souls', 'observation'); }
      else { say(s, 'It passes through you on the stairs. It is like being drowned for a moment in someone else\'s worst day. When you can stand again, it is gone, and so is a year of your memories. You only notice later, when you reach for them.'); bump(s, 'daoHeart', -3); s.char.health = Math.max(1, s.char.health - 8); }
      back(s, 0);
    } },
    { id: 'hide', style: 'withdraw', text: 'Pull the blanket over your head', run: s => { say(s, 'It passes the door. In the morning, one of the younger novices does not wake up. The monks are very gentle with the others all day.'); back(s, 0); } },
  ],
});
defineFoe({
  id: 'looseSoul', img: 'fight-loosesoul', name: 'the thing from the bell', kind: 'beast', power: 62, hp: 45, speed: 70, lethal: true, human: false, fleesAt: 0.2,
  trick: 'Ring the hand bell from the shrine at it', deathCause: 'Taken by a soul that got out of a bell',
  hits: ['It goes through you, cold as a river, and takes something with it.', 'A hand that is not a hand closes around your heart and squeezes.', 'You see its face. It was a man once. It screams in your ear without a sound.'],
  misses: ['The lamp flares and it flinches.', 'It passes beside you, not through you.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled') {
      say(s, `It comes apart like smoke in wind, or goes back down the stairs. ${nameOf(s, 'wu', 'Sister Wu')} is suddenly beside you. She looks at you for a long time. "You are braver than is useful," she says, and there is something new in her voice. In the morning the corridor has a new small bell.`);
      remember(s, s.npcs.wu, 'stood against a loose soul', 15); learnHere(s, 'sect.hollowbell_souls', 'experience'); s.sect!.contribution += 15;
      chronicle(s, 'Stood in a doorway against a soul that got out of a bell.');
    } else say(s, 'You run, and it does not follow you. It goes into the novices\' hall instead. In the morning one of the youngest does not wake up. Nobody blames you. Nobody needs to.');
    back(s, 0);
  },
});
