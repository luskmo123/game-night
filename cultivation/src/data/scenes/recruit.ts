// Year 14: the Cold Pine Sect recruitment test in Qingli County (World Bible §7.3).
import { defineScene, goto, check, bump, hurt, coins, living, remember, addNpc, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState, type Element } from '../../engine/state';
import { pick } from '../../engine/rng';
import { pass, pronoun } from '../../engine/time';
import { ROOT_INFO, ELEMENT_COLOR } from '../roots';
import { after } from './village';

const fam = (s: GameState) => living(s, n => n.family && n.role !== 'child' && n.role !== 'spouse');

defineScene({
  id: 'rec.notice',
  enter: s => {
    say(s, 'THE COLD PINE SECT', 'head', 'notice');
    say(s, 'The headman beats the gong in the square until everyone comes. A notice in red ink is nailed to the shrine door. The Cold Pine Sect will test children of twelve to sixteen in Qingli County, at the next new moon. Those with spiritual roots will be taken. Those without will be sent home.');
    say(s, 'Nobody in Ashen Reed Village has been taken in eleven years.');
  },
  choices: s => [
    { id: 'go', text: 'Walk to Qingli County for the test', run: s => { say(s, 'Three days on the county road, with a bundle of rice cakes and every other child from the marsh.'); goto(s, 'rec.square'); } },
    { id: 'ask', text: 'Ask your family what they want', style: 'observe', show: s => fam(s).length > 0 && !s.scene.data?.asked, run: s => {
      const n = pick(s, fam(s));
      const want = { silent: 'He says one word: "Go."', tired: '"If they take you, you eat every day," she says. "Go."', hungry: '"Can I have your bowl?" your brother asks.', ashamed: '"Go," she says, and turns away so you will not see her face.', harsh: '"Go," says Old Gou. "You were never any good at the anvil."', quick: '"Take me with you," she says. You both know they won\'t.', greedy: '"A sect disciple in the family," your father breathes. "Do you know what that is worth?"', proud: '"Of course you will go," your mother says.', sharp: '"Go," your sister says, "and don\'t come back for anyone. Least of all them."', sick: 'Your father props himself up. "Go. Do not be like me."', patient: '"Whatever you choose," your mother says, "choose it with your whole heart."' } as Record<string, string>;
      say(s, `${n.name}: ${want[n.trait] || '"Go."'}`);
      s.scene.data = { asked: true };
      remember(s, n, 'asked my opinion', 5);
    } },
    { id: 'stay', text: 'Stay home. The fields do not care about immortals.', style: 'withdraw', run: s => {
      s.flags.refusedTest = true;
      say(s, 'The other children leave on the county road. Three days later, two of them come back. The rest do not, and their families light lamps for them, not knowing whether to be proud or to grieve.');
      chronicle(s, 'Did not go to the Cold Pine Sect test.');
      after(s);
    } },
  ],
});

defineScene({
  id: 'rec.square',
  enter: s => {
    const e = addNpc(s, 'elder', 'male', 140, 'cold', false, 'Elder Qiu', 'elder'); e.lifespan = 230;
    const r = addNpc(s, 'rival', 'male', 14, 'proud', false, 'Ouyang Zhen', 'rival'); r.lifespan = 120;
    say(s, 'Qingli County square is full of children and their mothers. On a platform, an old man in a grey robe sits with his eyes closed beside a black stone the size of a drum. Behind him, two young disciples in pale blue keep order with a look.', 'narr', 'test');
    say(s, 'A boy in silk with a jade pin in his hair stands apart, with servants. The other children leave a space around him.');
  },
  choices: () => [
    { id: 'wait', text: 'Wait your turn quietly', run: s => goto(s, 'rec.test') },
    { id: 'watch', text: 'Watch how the old man treats the others', style: 'observe', run: s => {
      say(s, 'A farm boy touches the stone. Nothing. "Next." The boy does not move until a disciple moves him. A girl touches it and a faint colour flickers. The old man opens one eye and says "Servant." She weeps with joy. Her mother weeps for another reason.');
      say(s, 'When the boy in silk touches the stone, it fills with red light like a forge. The old man opens both eyes. For the first time, he smiles.');
      s.flags.watchedTest = true; bump(s, 'sense', 1);
      goto(s, 'rec.test');
    } },
    { id: 'push', text: 'Push to the front', style: 'force', run: s => {
      say(s, 'You push through. A disciple puts two fingers on your chest, and you are sitting on the ground ten paces back without knowing how. Nobody laughs. They are too afraid to.');
      remember(s, s.npcs.elder, 'pushed in line', -5);
      goto(s, 'rec.test');
    } },
    { id: 'rival', text: 'Speak to the boy in silk', style: 'bargain', run: s => {
      const r = s.npcs.rival;
      if (check(s, s.char.learning + stat(s, 'luck') / 2, 60)) { say(s, `"Ouyang Zhen," he says, without being asked. "Ouyang clan." He looks you up and down. "You have good eyes. Pity about the rest." It is almost kind.`); remember(s, r, 'spoke to me without fear', 10); }
      else { say(s, 'A servant steps between you. The boy does not look up. The servant says, very politely, "Move along, mud."'); remember(s, r, 'tried to approach me', -5); }
      goto(s, 'rec.test');
    } },
  ],
});

function revealLine(s: GameState) {
  const r = s.char.roots, cols = (Object.keys(r.purity) as Element[]).map(e => ELEMENT_COLOR[e]);
  return `${ROOT_INFO[r.kind].light}${cols.length ? ` (${cols.join(', ')})` : ''}`;
}
function join(s: GameState, sect: 'coldpine' | 'crimson', rank: string) {
  s.flags.joinedSect = sect; s.flags.rank = rank;
  chronicle(s, `Taken by the ${sect === 'coldpine' ? 'Cold Pine Sect' : 'Crimson Furnace Sect'} as a ${rank}.`);
  goto(s, 'rec.farewell');
}
function goHome(s: GameState, text: string) {
  say(s, text);
  pass(s, 0);
  goto(s, 'village');
}

defineScene({
  id: 'rec.test',
  enter: s => {
    const r = s.char.roots;
    s.char.rootsKnown = true;
    say(s, 'Your turn. The stone is cold and smooth, like the face of still water. You put your hand on it.');
    say(s, revealLine(s), r.kind === 'none' ? 'death' : r.kind === 'heavenly' || r.kind === 'mutated' ? 'warm' : 'narr');
    const verdict: Record<string, string> = {
      none: 'The old man does not open his eyes. "Next."',
      five: 'The old man opens one eye. "Five elements. Fodder." He says it the way you would say "rain".',
      four: 'The old man opens one eye. "Four elements. Servant disciple, if you want it."',
      three: 'The old man looks at you properly. "Three elements. Outer disciple."',
      dual: 'The old man sits up. The two disciples behind him exchange a look. "Dual root. Outer disciple. Report to me personally."',
      heavenly: 'The square goes silent. The old man stands. Somewhere behind the crowd, someone in crimson robes starts pushing toward the platform.',
      mutated: 'The stone has cracked. The old man is on his feet before the sound fades, and his hand is on your wrist, and it does not let go.',
    };
    say(s, verdict[r.kind]);
    chronicle(s, `Spiritual root test: ${ROOT_INFO[r.kind].name}.`);
  },
  choices: s => {
    const k = s.char.roots.kind;
    const leave: ChoiceDef = { id: 'leave', text: 'Bow, and walk home', style: 'withdraw', run: s => { s.flags.noSect = true; goHome(s, k === 'none' ? 'Three days home. Nobody asks. They can see it in how you walk.' : 'You bow and walk home. Behind you, the old man has already forgotten your face.'); } };
    if (k === 'none') return [
      leave,
      { id: 'beg', text: 'Kneel and ask to serve in any way at all', style: 'mercy', run: s => {
        say(s, 'You kneel on the platform. The old man finally looks at you. "We take a few without roots," he says. "Medicine servants. They test new pills for the alchemy hall. Most of them are dead within five years. Do you still want it?"');
        goto(s, 'rec.medicine');
      } },
      { id: 'sleeve', text: "Grab the old man's sleeve", style: 'force', run: s => {
        if (check(s, stat(s, 'daoHeart'), 80)) { say(s, 'His sleeve is like iron. He looks down at your hand, then at your face. "Stubborn," he says. "Stubborn is useful in a medicine servant." He does not ask whether you want it.'); join(s, 'coldpine', 'medicine servant'); return; }
        say(s, 'You do not see him move. You are lying in the square with your arm bent the wrong way.');
        if (hurt(s, 18, 'Struck down in Qingli square')) return;
        remember(s, s.npcs.elder, 'grabbed my sleeve', -20);
        s.flags.noSect = true; goHome(s, 'A bonesetter in Qingli sets your arm for the last of your coins. You walk home with it bound to a stick.'); coins(s, -s.char.coins);
      } },
      { id: 'watch', text: 'Stay and watch the others', style: 'observe', run: s => { say(s, 'You watch until sunset. Eleven are taken out of six hundred. The boy in silk is taken with a red stone and a smile. On the road home, you notice that you are not sad. You are something else.'); bump(s, 'daoHeart', 2); s.flags.noSect = true; goHome(s, 'You walk home in the dark.'); } },
    ];
    if (k === 'five' || k === 'four') return [
      { id: 'accept', text: 'Accept. Kneel and touch your head to the platform.', run: s => join(s, 'coldpine', k === 'five' ? 'servant disciple (five-element)' : 'servant disciple') },
      { id: 'ask', text: 'Ask what a servant disciple does', style: 'observe', show: s => !s.scene.data?.asked, run: s => {
        say(s, '"Carries water. Tends herb fields. Cleans the alchemy furnaces. Gets a cultivation manual for the first three layers of Qi Refining and a pill every month, if the outer disciples do not take it." He closes his eye. "Some reach Foundation. I did."');
        s.scene.data = { asked: true }; bump(s, 'sense', 1);
      } },
      leave,
    ];
    if (k === 'three' || k === 'dual') return [
      { id: 'accept', text: 'Accept the outer disciple token', run: s => join(s, 'coldpine', 'outer disciple') },
      { id: 'stipend', text: 'Ask for silver for your family first', style: 'bargain', show: s => !s.scene.data?.asked, run: s => {
        if (check(s, stat(s, 'luck') + s.char.learning / 3, k === 'dual' ? 40 : 60)) { say(s, 'The old man considers you. "Bold." He drops two small silver ingots into your hand. "For your family. Do not ask again."'); coins(s, 200); s.flags.stipend = true; }
        else say(s, '"Do you think," he says, "that you are selling something?" You do not ask again.');
        s.scene.data = { asked: true };
      } },
      leave,
    ];
    // heavenly or mutated
    return [
      { id: 'coldpine', text: 'Go with the Cold Pine Sect', run: s => { s.flags.genius = true; join(s, 'coldpine', 'inner disciple candidate'); } },
      { id: 'crimson', text: 'Listen to the man in crimson', style: 'bargain', run: s => {
        say(s, 'He is fat and smells of cinnabar. "Crimson Furnace Sect. A hundred taels of silver to your family, today. Your own furnace by sixteen. The Cold Pine Sect will give you a broom." Elder Qiu says nothing. His silence is very loud.');
        s.flags.genius = true; s.flags.crimsonOffer = true;
        say(s, 'You go with the man in crimson. Elder Qiu watches you leave the square. He does not forget faces.'); remember(s, s.npcs.elder, 'chose the Crimson Furnace', -30, 3);
        coins(s, 1000);
        join(s, 'crimson', 'inner disciple candidate');
      } },
      { id: 'refuse', text: 'Refuse them both', style: 'withdraw', hint: 'A root like yours is a treasure. Treasures without owners get taken.', run: s => {
        say(s, 'The square holds its breath. Elder Qiu looks at you for a long time. "As you wish," he says. That night, on the road home, you hear footsteps behind you that stop whenever you stop.');
        s.flags.refusedGenius = true; s.flags.noSect = true; chronicle(s, 'Refused two sects with a rare root. Someone followed you home.');
        goHome(s, 'You get home. Nothing happens. Nothing happens for a long time.');
      } },
    ];
  },
});

defineScene({
  id: 'rec.medicine',
  choices: () => [
    { id: 'yes', text: '"Yes."', run: s => { s.char.karma += 0; join(s, 'coldpine', 'medicine servant'); } },
    { id: 'no', text: 'Get up and walk home', style: 'withdraw', run: s => { s.flags.noSect = true; goHome(s, 'You walk home. Later you will hear what happens to medicine servants, and you will not know whether you were wise or a coward.'); } },
  ],
});

// ---------- leaving home ----------
defineScene({
  id: 'rec.farewell',
  enter: s => {
    say(s, 'HOME, ONE LAST MONTH', 'head', 'village');
    say(s, `The sect gives you one month to settle your affairs. ${s.flags.joinedSect === 'crimson' ? 'A crimson carriage will come for you.' : 'A disciple will come for you at the next full moon.'}`);
    pass(s, 1);
  },
  choices: s => {
    const kin = fam(s), sw = s.npcs.sweetheart, d = (s.scene.data = s.scene.data || {});
    return [
      { id: 'promise', text: 'Promise your family you will come back', style: 'mercy', show: () => kin.length > 0 && !d.promise, run: s => {
        s.scene.data!.promise = true; s.flags.promisedReturn = true;
        for (const n of kin) remember(s, n, 'promised to come back', 15, 5);
        say(s, `${pick(s, kin).name} holds your face in both hands and says nothing at all.`, 'warm'); chronicle(s, 'Promised the family to come back.');
      } },
      { id: 'coins', text: `Leave your coins at home (${s.char.coins})`, style: 'mercy', show: () => kin.length > 0 && s.char.coins > 0 && !d.coins, run: s => {
        s.scene.data!.coins = true; s.flags.leftCoins = s.char.coins; coins(s, -s.char.coins);
        for (const n of kin) remember(s, n, 'left us money', 10);
        say(s, 'You leave the coins in the rice jar, where they will be found after you are gone.', 'warm');
      } },
      { id: 'sweet', text: `Say goodbye to ${sw?.name}`, style: 'mercy', show: () => !!(sw?.alive && s.flags.metSweet && !d.sweet), run: s => { s.scene.data!.sweet = true; goto(s, 'rec.sweet', s.scene.data); } },
      { id: 'bully', text: `Pay a visit to ${s.npcs.bully?.name}`, style: 'force', show: () => !!(s.npcs.bully?.alive && s.npcs.bully.opinion < 0 && !d.bully), run: s => {
        s.scene.data!.bully = true;
        say(s, `${s.npcs.bully.name} hears that you are going to the sect. He does not come out of his house. When you pass, the door is barred from inside.`);
        s.npcs.bully.fear += 30;
      } },
      { id: 'leave', text: 'Leave', run: s => goto(s, 'rec.depart') },
      { id: 'night', text: 'Leave at night without saying goodbye', style: 'withdraw', show: () => !d.promise && !d.sweet, run: s => {
        for (const n of kin) remember(s, n, 'left without a word', -15, 3);
        say(s, 'You leave before dawn. The dogs know you and do not bark.'); s.flags.leftAtNight = true; chronicle(s, 'Left home at night without a word.');
        goto(s, 'rec.depart');
      } },
    ];
  },
});

defineScene({
  id: 'rec.sweet',
  enter: s => { const n = s.npcs.sweetheart; say(s, `${n.name} is at the flat stones, washing nothing. ${pronoun(n)} already knows.`); },
  choices: s => {
    const n = s.npcs.sweetheart, back = (s: GameState) => goto(s, 'rec.farewell', s.scene.data), them = n.sex === 'female' ? 'her' : 'him';
    return [
      { id: 'wait', text: `Ask ${them} to wait for you`, style: 'mercy', run: s => { s.flags.askedToWait = true; remember(s, n, 'asked me to wait', 25, 5); say(s, `"How long?" ${pronoun(n).toLowerCase()} asks. You do not know. ${pronoun(n)} nods as if that were an answer.`, 'warm'); chronicle(s, `Asked ${n.name} to wait.`); back(s); } },
      { id: 'free', text: `Tell ${them} not to wait`, style: 'mercy', run: s => { remember(s, n, 'told me not to wait', 5, 4); say(s, `"I know," ${pronoun(n).toLowerCase()} says. "I wasn't going to." ${pronoun(n)} was.`, 'warm'); back(s); } },
      { id: 'gift', text: `Give ${them} something of yours`, style: 'mercy', show: s => s.char.items.length > 0, run: s => { const it = s.char.items.shift()!; remember(s, n, `kept my ${it}`, 15, 4); s.flags.gaveSweet = it; say(s, `You give ${n.name} the ${it.toLowerCase()}. ${pronoun(n)} closes ${n.sex === 'female' ? 'her' : 'his'} hand around it and does not look at it.`, 'warm'); back(s); } },
      { id: 'nothing', text: 'Say nothing. Just sit.', run: s => { say(s, 'You sit on the stones until the light goes. It is enough, or it has to be.'); back(s); } },
    ];
  },
});

defineScene({
  id: 'rec.depart',
  enter: s => {
    const crimson = s.flags.joinedSect === 'crimson';
    say(s, crimson ? 'THE CRIMSON FURNACE' : 'THE SEVEN PEAKS', 'head', crimson ? 'crimson' : 'gate');
    if (crimson) say(s, 'The carriage has no horses. It flies. You are sick twice out of the window. When you land, the air smells of sulphur and money, and a hundred chimneys breathe red smoke into the clouds.');
    else say(s, 'The disciple who comes for you does not give his name. He takes you by the collar, and the ground falls away. Hours later, seven grey peaks rise out of a sea of cloud, with pines black as ink on every ridge. Long stone stairs climb into the mist. At the bottom, a gate. Above the gate, two words cut so deep they seem to bleed shadow: COLD PINE.');
    say(s, `You are fourteen. You are a ${s.flags.rank}. Behind you, the world you knew has already started to forget you.`);
    goto(s, 'chapter.end');
  },
  choices: () => [],
});
