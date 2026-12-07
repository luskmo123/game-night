// The test in Qingli County: a world event (WORLD_BIBLE §7.3), held whether or not the player comes.
// The child doesn't know the words "sect", "spiritual root" or "Cold Pine": everything is seen, then named.
import { defineScene, goto, check, bump, hurt, coins, living, remember, addNpc, stat, meet, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState, type Element } from '../../engine/state';
import { pick } from '../../engine/rng';
import { pass, pronoun } from '../../engine/time';
import { learnHere, isConfirmed } from '../../engine/knowledge';
import { ROOT_INFO, ELEMENT_COLOR } from '../roots';
import { home, after } from './flow';
import { defineEvent } from '../../engine/events';

const fam = (s: GameState) => living(s, n => n.family && n.role !== 'child' && n.role !== 'spouse' && n.place === s.location);
export const rootLight = (s: GameState) => {
  const r = s.char.roots, cols = (Object.keys(r.purity) as Element[]).map(e => ELEMENT_COLOR[e]);
  return `${ROOT_INFO[r.kind].light}${cols.length ? ` (${cols.join(', ')})` : ''}`;
};

defineScene({
  id: 'rec.square',
  enter: s => {
    const e = addNpc(s, 'elder', 'male', 140, 'cold', false, 'the old man in grey', 'elder', 'coldpine'); e.lifespan = 230; meet(e);
    const r = addNpc(s, 'rival', 'male', 14, 'proud', false, 'Ouyang Zhen', 'rival', 'coldpine'); r.lifespan = 120;
    s.location = 'county';
    say(s, 'Qingli County square is full of children and their mothers. On a wooden platform an old man in a grey robe sits with his eyes closed beside a black stone the size of a drum. Behind him, two youths in pale blue keep order with a look. One of them arrived by stepping down off the town wall, onto nothing, and then onto the ground.', 'narr', 'test');
    say(s, 'A boy in silk with a jade pin in his hair stands apart, with servants. The other children leave a space around him.');
    learnHere(s, 'event.recruitment', 'observation'); learnHere(s, 'world.immortals', 'observation'); learnHere(s, 'place.qingli', 'observation');
  },
  choices: () => [
    { id: 'wait', text: 'Wait your turn quietly', run: s => goto(s, 'rec.test') },
    { id: 'watch', text: 'Watch what the old man does with the others', style: 'observe', run: s => {
      say(s, 'A farm boy touches the stone. Nothing. "Next." The boy does not move until a youth in blue moves him. A girl touches it and a faint colour flickers. The old man opens one eye and says "Servant." She weeps with joy. Her mother weeps for another reason.');
      say(s, 'One of the youths in blue calls the names out to a scribe: "Cold Pine Sect, servant, one." When the boy in silk touches the stone, it fills with red light like a forge. The old man opens both eyes. For the first time, he smiles.');
      learnHere(s, 'cult.root', 'observation'); learnHere(s, 'sect.coldpine', 'observation'); bump(s, 'sense', 1);
      goto(s, 'rec.test');
    } },
    { id: 'push', text: 'Push to the front', style: 'force', run: s => {
      say(s, 'You push through. A youth in blue puts two fingers on your chest, and you are sitting on the ground ten paces back without knowing how. Nobody laughs. They are too afraid to.');
      learnHere(s, 'danger.cultivators', 'experience'); remember(s, s.npcs.elder, 'pushed in line', -5);
      goto(s, 'rec.test');
    } },
    { id: 'rival', text: 'Speak to the boy in silk', style: 'bargain', run: s => {
      const r = meet(s.npcs.rival)!;
      if (check(s, s.char.learning + stat(s, 'luck') / 2, 60)) { say(s, '"Ouyang Zhen," he says, without being asked. "Ouyang clan." He looks you up and down. "You have good eyes. Pity about the rest." It is almost kind.'); remember(s, r, 'spoke to me without fear', 10); }
      else { say(s, 'A servant steps between you. The boy does not look up. The servant says, very politely, "Move along, mud."'); remember(s, r, 'tried to approach me', -5); }
      goto(s, 'rec.test');
    } },
    { id: 'leave', text: 'Turn around and go home before your turn', style: 'withdraw', run: s => { s.location = s.char.birthplace === 'Qingli County' ? 'county' : 'village'; say(s, 'You walk away before your name is called. Behind you, the line moves on without you. It does not notice.'); chronicle(s, 'Walked away from the test before touching the stone.'); pass(s, 1); home(s); } },
  ],
});

function join(s: GameState, sect: 'coldpine' | 'crimson', rank: string) {
  s.flags.chosenSect = sect; s.flags.chosenRank = rank;
  chronicle(s, `Taken by the ${sect === 'coldpine' ? 'people of the seven peaks' : 'people of the chimneys'} as a ${rank}.`);
  goto(s, 'rec.farewell');
}
function goHome(s: GameState, text: string) {
  say(s, text);
  s.location = s.char.birthplace === 'Qingli County' ? 'county' : 'village';
  pass(s, 1); if (s.dead) return;
  home(s);
}

defineScene({
  id: 'rec.test',
  enter: s => {
    const r = s.char.roots;
    s.char.rootTested = true;
    say(s, 'Your turn. The stone is cold and smooth, like the face of still water. You put your hand on it.');
    say(s, rootLight(s), r.kind === 'none' ? 'death' : r.kind === 'heavenly' || r.kind === 'mutated' ? 'warm' : 'narr');
    const verdict: Record<string, string> = {
      none: 'The old man does not open his eyes. "Next." Then, as you turn, without opening them: "There are men who break their bodies instead. It is slower. It is a path."',
      five: 'The old man opens one eye. "Five elements. Fodder." He says it the way you would say "rain".',
      four: 'The old man opens one eye. "Four elements. Servant, if it wants."',
      three: 'The old man looks at you properly. "Three elements. Outer disciple."',
      dual: 'The old man sits up. The two youths behind him exchange a look. "Two elements. Outer disciple. Bring it to me personally."',
      heavenly: 'The square goes silent. The old man stands. Somewhere behind the crowd, someone in crimson robes starts pushing toward the platform.',
      mutated: 'The stone has cracked. The old man is on his feet before the sound fades, and his hand is on your wrist, and it does not let go.',
    };
    say(s, verdict[r.kind]);
    learnHere(s, 'cult.root', 'experience'); learnHere(s, 'cult.my_root', 'experience');
    if (r.kind !== 'none') learnHere(s, 'cult.root_grades', 'overheard', { npcId: 'elder' });
    chronicle(s, `Touched the testing stone. ${r.kind === 'none' ? 'It stayed dark.' : 'It lit.'}`);
  },
  choices: s => {
    const k = s.char.roots.kind;
    const leave: ChoiceDef = { id: 'leave', text: 'Bow, and walk home', style: 'withdraw', run: s => { s.flags.noSect = true; goHome(s, k === 'none' ? 'Three days home. Nobody asks. They can see it in how you walk.' : 'You bow and walk home. Behind you, the old man has already forgotten your face.'); } };
    const porter: ChoiceDef = { id: 'porter', text: 'Offer to carry the tribute up the mountain with the porters', style: 'bargain', hint: 'They need backs, not roots.', run: s => {
      say(s, 'A youth in blue looks at you, then at the stack of tribute rice. "Fine. If you fall behind, you stay behind." Eleven days of stairs. Two porters do not reach the top.');
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'constitution') + s.char.martial / 2, 45)) { say(s, 'You reach the top. They give the porters one bowl of rice and the choice: go home, or stay and carry water for the rest of your life. You stay.'); s.flags.chosenSect = 'coldpine'; s.flags.chosenRank = 'labour servant'; chronicle(s, 'Carried tribute up the seven peaks and stayed as a labour servant.'); goto(s, 'rec.farewell'); }
      else { say(s, 'On the eighth day your legs stop. They leave you on a landing with a gourd of water. You walk home on your own, three weeks, and you are not the same afterwards.'); bump(s, 'daoHeart', 3); if (hurt(s, 10, 'Collapsed on the mountain stairs')) return; goHome(s, 'You get home thin as a reed.'); }
    } };
    if (k === 'none') return [
      leave, porter,
      { id: 'beg', text: 'Kneel and ask to serve in any way at all', style: 'mercy', run: s => {
        say(s, 'You kneel on the platform. The old man finally looks at you. "We take a few without anything inside," he says. "Furnace servants. Firewood." The youths in blue do not smile. "Do you still want it?"');
        learnHere(s, 'sect.firewood', 'overheard', { npcId: 'elder' });
        goto(s, 'rec.medicine');
      } },
      { id: 'sleeve', text: "Grab the old man's sleeve", style: 'force', run: s => {
        if (check(s, stat(s, 'daoHeart'), 80)) { say(s, 'His sleeve is like iron. He looks down at your hand, then at your face. "Stubborn," he says. "Stubborn is useful at the furnace." He does not ask whether you want it.'); join(s, 'coldpine', 'medicine servant'); return; }
        say(s, 'You do not see him move. You are lying in the square with your arm bent the wrong way.');
        learnHere(s, 'danger.cultivators', 'experience');
        if (hurt(s, 18, 'Struck down in Qingli square')) return;
        remember(s, s.npcs.elder, 'grabbed my sleeve', -20); coins(s, -s.char.coins);
        s.flags.noSect = true; goHome(s, 'A bonesetter in Qingli sets your arm for the last of your coins. You walk home with it bound to a stick.');
      } },
    ];
    if (k === 'five' || k === 'four') return [
      { id: 'accept', text: 'Accept. Kneel and touch your head to the platform.', run: s => join(s, 'coldpine', 'servant') },
      { id: 'ask', text: 'Ask what a servant does', style: 'observe', show: s => !s.scene.data?.asked, run: s => {
        say(s, '"Carries water. Tends the herb fields. Cleans the furnaces. Gets the first pages of a breathing method, and a pill a month if the seniors don\'t take it." He closes his eye. "Some climb. I did."');
        learnHere(s, 'danger.seniors', 'conversation', { npcId: 'elder' });
        s.scene.data = { asked: true };
      } },
      { id: 'crimson', text: 'Listen to the fat man in crimson whispering at the edge of the crowd', style: 'bargain', show: s => !s.scene.data?.crimson, run: s => {
        say(s, '"Four colours?" He sniffs. "We don\'t buy fodder. But the furnaces always need hands. You pay your own way. Everyone does." He gives you a red token and walks off.');
        s.char.items.push('A red lacquer token'); learnHere(s, 'sect.crimson', 'conversation', { npcId: 'bao' }); s.scene.data = { ...(s.scene.data || {}), crimson: true };
      } },
      { id: 'crimsongo', text: 'Follow the man in crimson instead', style: 'bargain', show: s => !!s.scene.data?.crimson, run: s => join(s, 'crimson', 'indentured hand') },
      leave,
    ];
    if (k === 'three' || k === 'dual') return [
      { id: 'accept', text: 'Accept the token the youth in blue holds out', run: s => join(s, 'coldpine', 'outer disciple') },
      { id: 'stipend', text: 'Ask for silver for your family first', style: 'bargain', show: s => !s.scene.data?.asked, run: s => {
        if (check(s, stat(s, 'luck') + s.char.learning / 3, k === 'dual' ? 40 : 60)) { say(s, 'The old man considers you. "Bold." He drops two small silver ingots into your hand. "For your family. Do not ask again."'); coins(s, 200); s.flags.stipend = true; }
        else say(s, '"Do you think," he says, "that you are selling something?" You do not ask again.');
        s.scene.data = { asked: true };
      } },
      { id: 'crimson', text: 'Go with the man in crimson, who is offering silver', style: 'bargain', run: s => {
        say(s, '"Fifty taels to the family, today," he says, smelling of cinnabar. "Your own furnace in five years. They will give you a broom." The old man in grey says nothing. His silence is very loud.');
        remember(s, s.npcs.elder, 'chose the chimneys', -20, 3); coins(s, 500); learnHere(s, 'sect.crimson', 'conversation', { npcId: 'bao' });
        join(s, 'crimson', 'bought apprentice');
      } },
      leave,
    ];
    return [
      { id: 'coldpine', text: 'Go with the old man in grey', run: s => { s.flags.genius = true; join(s, 'coldpine', 'inner disciple candidate'); } },
      { id: 'crimson', text: 'Listen to the man in crimson', style: 'bargain', run: s => {
        say(s, 'He is fat and smells of cinnabar. "A hundred taels of silver to your family, today. Your own furnace by sixteen. They will give you a broom." The old man in grey says nothing.');
        s.flags.genius = true; learnHere(s, 'sect.crimson', 'conversation', { npcId: 'bao' });
        remember(s, s.npcs.elder, 'chose the chimneys', -30, 3); coins(s, 1000);
        join(s, 'crimson', 'bought apprentice');
      } },
      { id: 'refuse', text: 'Refuse them both', style: 'withdraw', hint: 'Something everyone wants, with no owner, gets taken.', run: s => {
        say(s, 'The square holds its breath. The old man looks at you for a long time. "As you wish," he says. That night, on the road home, you hear footsteps behind you that stop whenever you stop.');
        s.flags.refusedGenius = true; s.flags.noSect = true; chronicle(s, 'Refused the people from the mountain with a stone that blazed. Someone followed you home.');
        goHome(s, 'You get home. Nothing happens. Nothing happens for a long time.');
      } },
    ];
  },
});

defineScene({
  id: 'rec.medicine',
  choices: () => [
    { id: 'yes', text: '"Yes."', run: s => join(s, 'coldpine', 'medicine servant') },
    { id: 'no', text: 'Get up and walk home', style: 'withdraw', run: s => { s.flags.noSect = true; goHome(s, 'You walk home. Later you will hear what "firewood" means, and you will not know whether you were wise or a coward.'); } },
  ],
});

// ---------- leaving home ----------
defineScene({
  id: 'rec.farewell',
  enter: s => {
    s.location = s.char.birthplace === 'Qingli County' ? 'county' : 'village';
    say(s, 'HOME, ONE LAST MONTH', 'head', 'village');
    say(s, `They give you one month. ${s.flags.chosenSect === 'crimson' ? 'A red carriage will come.' : 'Someone will come for you at the full moon.'}`);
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
      { id: 'sweet', text: `Say goodbye to ${sw?.name}`, style: 'mercy', show: () => !!(sw?.alive && sw.met && !d.sweet && sw.place === s.location), run: s => { s.scene.data!.sweet = true; goto(s, 'rec.sweet', s.scene.data); } },
      { id: 'bully', text: `Pay a visit to ${s.npcs.bully?.name}`, style: 'force', show: () => !!(s.npcs.bully?.alive && s.npcs.bully.met && s.npcs.bully.opinion < 0 && !d.bully), run: s => {
        s.scene.data!.bully = true;
        say(s, `${s.npcs.bully.name} has heard where you are going. He does not come out of his house. When you pass, the door is barred from inside.`);
        s.npcs.bully.fear += 30;
      } },
      { id: 'leave', text: 'Leave', run: s => depart(s) },
      { id: 'night', text: 'Leave at night without saying goodbye', style: 'withdraw', show: () => !d.promise && !d.sweet, run: s => {
        for (const n of kin) remember(s, n, 'left without a word', -15, 3);
        say(s, 'You leave before dawn. The dogs know you and do not bark.'); chronicle(s, 'Left home at night without a word.');
        depart(s);
      } },
      { id: 'stay', text: 'Change your mind. Stay.', style: 'withdraw', hint: 'They may not ask twice.', run: s => {
        say(s, 'When they come for you, you hide in the reeds. They do not search long. They have other children.'); chronicle(s, 'Hid when they came to take you to the mountain.');
        s.flags.noSect = true; delete s.flags.chosenSect; home(s);
      } },
    ];
  },
});
function depart(s: GameState) { for (const n of living(s, x => x.place === s.location && x.family)) n.memories.push({ t: s.t, text: 'went to the mountain', weight: 3 }); goto(s, s.flags.chosenSect === 'crimson' ? 'cf.arrive' : 'cp.arrive'); }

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
export { isConfirmed };

// ---------- a second stone (update 048): the mountain takes servants every few years, from anyone young enough. A root
// that changed after the first test, or a child who never went, can get in this way: at the bottom, below the ones who
// passed at fourteen. ----------
defineEvent({ id: 'servantIntake', scene: 'rec.servants', pool: 'village', weight: 3, cooldown: 36,
  cond: s => !s.sect && !s.flags.deserter && !!s.world.testHeld && ageYears(s) >= 15 && ageYears(s) <= 18 && (s.char.roots.kind === 'none' || !!s.flags.rootWashed || !s.flags.wentToTest) });
defineScene({
  id: 'rec.servants',
  enter: s => say(s, 'Two youths in blue at the Qingli gate, with a grey stone on a stool between them and a list nailed to the gatepost. Not a test. An intake. "Water-carriers, herb-field hands, furnace boys," one reads out, bored. "Fifteen to eighteen. Touch the stone. If it does anything at all, you can carry water on a mountain."'),
  choices: () => [
    { id: 'touch', style: 'plain', text: 'Touch the stone', run: s => {
      s.char.rootTested = true;
      say(s, rootLight(s), s.char.roots.kind === 'none' ? 'death' : 'narr');
      learnHere(s, 'cult.root', 'experience'); learnHere(s, 'cult.my_root', 'experience');
      if (s.char.roots.kind === 'none') { say(s, '"Next."'); chronicle(s, 'Touched the servants\' stone at the Qingli gate. It stayed dark.'); after(s, 'village', 0); return; }
      say(s, s.flags.rootWashed ? 'The youth looks at the stone, and at you, and frowns, as if he remembers a face from a few years ago. He does not ask. "Servant," he says, and writes.' : '"Servant," the youth says, and writes.');
      s.scene.data = { lit: true };
    } , show: s => !s.scene.data?.lit },
    { id: 'go', style: 'plain', text: 'Put your name on the list', show: s => !!s.scene.data?.lit, run: s => join(s, 'coldpine', 'servant') },
    { id: 'leave', style: 'withdraw', text: 'Walk away', run: s => { say(s, 'You walk away. The list on the gatepost is full by evening anyway.'); after(s, 'village', 0); } },
  ],
});
