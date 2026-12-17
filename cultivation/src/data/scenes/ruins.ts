// THE SUNKEN ANCESTOR RUINS — halls under a valley floor that opens for two months every thirty years.
// Only those below Foundation can pass the entrance. Every sect sends its young; seven in ten die.
// The real danger is not the ruins. It is the other people in them, and the people waiting at the exit.
import { defineScene, goto, check, bump, stat, hurt, type ChoiceDef, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { addTaint, layerOf } from '../../engine/cultivation';
import { learnHere, disproveHere, statusOf } from '../../engine/knowledge';
import { turnOf } from '../../engine/turns';
import { ruinsOpen } from '../../engine/world';
import { startFight, defineFoe, cultivatorStats, art, type FightEnd } from '../../engine/combat';
import { giveArt } from './foundation';
import { after, home } from './flow';

interface Run { depth: number; herbs: number; stones: number; pill: number; seen: string[]; ally?: string; wary?: boolean; noticed: number }
const run = (s: GameState): Run => (s.flags.ru ??= { depth: 0, herbs: 0, stones: 0, pill: 0, seen: [], noticed: 0 });
const ROOMS = ['ru.field', 'ru.guardian', 'ru.door', 'ru.pool', 'ru.corpse', 'ru.ally'];
const DEEP = 4;

/** Getting a token and going in, from a sect hall. */
export function ruinsSectActions(sect: string, cost: string, onToken: (s: GameState) => void): ChoiceDef[] {
  return [
    { id: 'ruinsToken', style: 'force', text: `Put your name down for the valley in the west${cost}`, show: s => ruinsOpen(s) && s.char.realm === 'qi' && s.sect?.id === sect && s.flags.ruinsToken !== s.flags.ruinsOpenings,
      hint: 'The hall sends anyone who asks. It does not expect most of them back.', run: s => {
        s.flags.ruinsToken = s.flags.ruinsOpenings; onToken(s);
        say(s, 'A clerk writes your name in a book with a great many names in it, most of them crossed out, and gives you a bronze token with a number on it.');
        learnHere(s, 'place.sunken_ruins', 'conversation', { npcId: `${sect}:clerk` }); home(s);
      } },
    { id: 'ruinsGo', style: 'force', text: 'Go down into the ruins', show: s => ruinsOpen(s) && s.flags.ruinsToken === s.flags.ruinsOpenings && s.char.realm === 'qi', hint: 'Seven in ten die.', run: s => goto(s, 'ru.gate') },
  ];
}

defineScene({
  id: 'ru.gate',
  enter: s => {
    delete s.flags.ru; run(s);
    s.flags.ruinsToken = -1;                             // one way in per opening
    say(s, 'THE SUNKEN ANCESTOR RUINS', 'head', 'ruins');
    say(s, 'The valley floor has split open like a dropped melon. Stone stairs go down into the dark, wider than a road. Three hundred young people stand at the edge in the robes of four sects and none, not looking at each other. When the elders at the rim say "go", nobody moves for a long moment. Then everybody does.');
    chronicle(s, 'Went down into the Sunken Ancestor Ruins.');
  },
  choices: () => [
    { id: 'fast', style: 'force', text: 'Run for the deepest stairs, ahead of everyone', hint: 'The best things are deep. So is everything else.', run: s => { run(s).depth = 1; nextRoom(s); } },
    { id: 'edge', style: 'withdraw', text: 'Keep to the edges and let the crowd go first', hint: 'Slower. Safer. Others will have taken the best.', run: s => { run(s).noticed -= 1; nextRoom(s); } },
  ],
});

function nextRoom(s: GameState) {
  const r = run(s);
  if (r.depth >= DEEP) { goto(s, 'ru.exit'); return; }
  r.depth += 1;
  if (r.depth >= 3 && !r.seen.includes('ru.altar') && chance(s, 0.6)) { r.seen.push('ru.altar'); goto(s, 'ru.altar'); return; }
  const left = ROOMS.filter(x => !r.seen.includes(x));
  const id = pick(s, left.length ? left : ROOMS);
  r.seen.push(id);
  goto(s, id);
}
const onward = (s: GameState) => nextRoom(s);
const leave: ChoiceDef = { id: 'up', style: 'withdraw', text: 'Turn back for the stairs now, with what you have', run: s => goto(s, 'ru.exit') };

defineScene({
  id: 'ru.field',
  enter: s => say(s, 'A hall with no roof, open to a dim red sky that cannot be the real sky. The floor is a field of moss the colour of dried blood, and in it, here and there, a pale flower. Four disciples are already on their knees picking. None of them look up. All of them are watching each other.'),
  choices: () => [
    { id: 'greedy', style: 'ruthless', text: 'Pick fast, as much as you can carry', hint: 'Everybody will see how much you carry.', run: s => { const r = run(s); r.herbs += 3; r.noticed += 2; say(s, 'You fill your shirt. When you stand up, two of the others are looking at your shirt, not your face.'); onward(s); } },
    { id: 'quiet', style: 'observe', text: 'Pick a little, from the edge, and keep your back to the wall', run: s => { const r = run(s); r.herbs += 1; say(s, 'One handful of moss, one pale flower. Nobody looks at you twice.'); onward(s); } },
    { id: 'past', style: 'withdraw', text: 'Go past without stopping', run: s => onward(s) },
    leave,
  ],
});

defineScene({
  id: 'ru.guardian',
  enter: s => say(s, 'A long hall with a bronze figure kneeling at the end of it, its head bowed over a sword laid across its knees. On the floor between you and it lie six disciples. They are very still. Behind the figure there is a door, and through the door, a glint of something.'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Walk up the hall', hint: 'Six people tried.', run: s => startFight(s, 'ruinsGuardian') },
    { id: 'sneak', style: 'deceive', text: 'Creep along the wall, past it, very slowly', run: s => {
      if (check(s, stat(s, 'sense') + art(s, 'hide') * 30 + layerOf(s), 62)) { const r = run(s); const n = randInt(s, 3, 8); r.stones += n; say(s, `It does not lift its head. Behind the door, a dead man's pouch on a shelf: ${n} warm stones. You creep back out the same way.`); onward(s); }
      else { say(s, 'Its head comes up.'); startFight(s, 'ruinsGuardian'); }
    } },
    { id: 'around', style: 'withdraw', text: 'Find another way', run: s => onward(s) },
  ],
});

defineScene({
  id: 'ru.door',
  enter: s => say(s, 'A sealed door, black stone, carved with lines that move if you look at them sideways. Someone has tried it already: what is left of him is stuck to the door, as if the lines had grown into him.'),
  choices: () => [
    { id: 'study', style: 'observe', text: 'Sit and study the lines until you see how they move', hint: 'Takes time. Others will come.', run: s => {
      if (check(s, stat(s, 'comprehension') + stat(s, 'sense') / 2, 70)) {
        say(s, 'After a long time you see it: the lines are a lock, and the lock is a sentence, and the sentence has a gap in it shaped like a breath. You breathe into the gap. The door goes soft.');
        const r = run(s);
        if (!s.char.arts.includes('sunkenSword') && !s.char.scrolls.includes('sunkenSword') && chance(s, 0.6)) giveArt(s, 'sunkenSword', 'Inside, a sword hilt with no blade, and when you touch it, three hundred years of someone else\'s fighting go into your head at once.');
        else { r.stones += randInt(s, 8, 15); say(s, 'Inside, a dead man\'s store: stones, dull with age but still warm.'); }
        if (chance(s, 0.12)) { r.pill += 1; say(s, 'And on the shelf at the back, alone, a small jade box. You do not dare open it here.', 'warm'); }
        onward(s);
      } else { say(s, 'You look until your eyes water. The lines look back. One of them moves toward your hand.'); if (hurt(s, 14, 'Taken by an ancient restriction in the Sunken Ancestor Ruins')) return; onward(s); }
    } },
    { id: 'force', style: 'force', text: 'Put your shoulder to it', run: s => { say(s, 'The lines move into your skin.'); if (hurt(s, 25, 'Taken by an ancient restriction in the Sunken Ancestor Ruins')) return; say(s, 'You tear yourself free and leave part of your sleeve and some of your skin on the door.'); onward(s); } },
    { id: 'leave', style: 'withdraw', text: 'Leave it to the next fool', run: s => onward(s) },
  ],
});

defineScene({
  id: 'ru.pool',
  enter: s => say(s, 'A round pool of grey water in a round room. The air above it shimmers like heat. The qi coming off it is so thick you can taste it, sweet and wrong. A disciple is floating face down in the middle. She looks peaceful.'),
  choices: () => [
    { id: 'drink', style: 'force', text: 'Kneel and drink', hint: 'Sweet and wrong.', run: s => {
      const c = s.char; c.qi += 200 + layerOf(s) * 40; addTaint(s, randInt(s, 6, 12));
      say(s, 'It goes down like honey and settles like lead. The cold below your navel swells. So does something grey behind your eyes.');
      if (chance(s, 0.2)) { say(s, 'You wake on the edge of the pool. You do not remember lying down. Your hands are grey to the wrist.'); addTaint(s, 8); }
      onward(s);
    } },
    { id: 'body', style: 'ruthless', text: 'Pull the dead girl out and search her', run: s => { const r = run(s); const n = randInt(s, 1, 5); r.stones += n; r.herbs += chance(s, 0.4) ? 1 : 0; say(s, `Her pouch has ${n} stones and a letter home she never finished.`); s.char.karma += 0.25; onward(s); } },
    { id: 'past', style: 'withdraw', text: 'Go round the walls, not too close', run: s => onward(s) },
  ],
});

defineScene({
  id: 'ru.corpse',
  enter: s => say(s, 'In a side passage, a boy your age sits against the wall with both hands pressed over his stomach. He is still alive. His pouch is on the ground beside him, open. He sees you see it.'),
  choices: () => [
    { id: 'take', style: 'ruthless', text: 'Take the pouch', run: s => { const r = run(s); r.herbs += 2; r.stones += randInt(s, 2, 6); s.char.karma += 1; say(s, 'He does not try to stop you. He only watches you go. You will see his face for years.', 'death'); onward(s); } },
    { id: 'help', style: 'mercy', text: 'Bind his wound and help him toward the stairs', hint: 'It will cost you time down here.', run: s => {
      say(s, 'He is very light. Halfway up the passage he tells you his name, and that he is from a village you have never heard of. At the stairs he dies anyway.', 'warm');
      bump(s, 'daoHeart', 3); run(s).depth += 1; onward(s);
    } },
    { id: 'past', style: 'withdraw', text: 'Walk past', run: s => { say(s, 'You walk past. He says something. You do not stop to hear it.'); onward(s); } },
  ],
});

defineScene({
  id: 'ru.ally',
  enter: s => say(s, 'A girl in a robe of your own colour falls into step beside you in the dark. "Alone is how you die down here," she says. "Two of us, we watch each other\'s backs. We split everything." She smiles. She has very good teeth.'),
  choices: () => [
    { id: 'yes', style: 'mercy', text: '"Split everything."', run: s => { run(s).ally = turnOf(s, 'ally'); say(s, 'She goes ahead of you, watching the left. You watch the right. It is easier, being two.'); onward(s); } },
    // a face from another life (step 2d): she is the same girl; whether she is the same person is this life's turn (engine/turns.ts)
    { id: 'wary', style: 'deceive', text: '"Split everything." And keep your knife where she cannot see it', hint: 'You know this smile. Or you dreamed it.',
      show: s => ['rumor', 'believed'].includes(statusOf(s, 'people.ruins_traitor') || ''),
      run: s => { const r = run(s); r.ally = turnOf(s, 'ally'); r.wary = true; say(s, 'She goes ahead of you, watching the left. You watch the right, and her, and your own hand on the knife in your sleeve.'); onward(s); } },
    { id: 'no', style: 'withdraw', text: '"Walk ahead of me, then."', run: s => { say(s, 'She laughs, and goes another way. Wise, she says. Wise people die old.'); onward(s); } },
  ],
});

defineScene({
  id: 'ru.altar',
  enter: s => say(s, 'The deepest hall. An altar of black stone with three jade boxes on it, the lids carved with the same character. Around the altar, on the floor, eleven bodies, still warm. Two disciples are still standing, circling each other, both bleeding. Neither of them has noticed you.', 'narr', 'altar'),
  choices: () => [
    { id: 'wait', style: 'observe', text: 'Wait in the dark for one of them to win', hint: 'The winner will be tired. So will you, from waiting.', run: s => {
      if (check(s, stat(s, 'luck') + stat(s, 'sense') / 2, 55)) {
        say(s, 'One of them dies. The other sits down by the altar to catch his breath, and does not get up again. You walk to the altar past both of them.');
        const r = run(s); r.pill += chance(s, 0.6) ? 1 : 0; r.stones += randInt(s, 5, 12);
        say(s, r.pill ? 'Two of the boxes are empty. The third is not.' : 'All three boxes are empty. Someone came before all of them.', r.pill ? 'warm' : 'narr');
        onward(s);
      } else { say(s, 'The winner turns round. He has known you were there all along.'); startFight(s, 'ruinsRival', { ...cultivatorStats(layerOf(s) + 2), hurt: 0.4, data: { altar: true } }); }
    } },
    { id: 'now', style: 'ruthless', text: 'Go for the boxes while they are busy', run: s => { say(s, 'You run for the altar. Both of them stop circling and turn on you.'); startFight(s, 'ruinsRival', { ...cultivatorStats(layerOf(s) + 1), hurt: 0.2, data: { altar: true } }); } },
    { id: 'go', style: 'withdraw', text: 'Back away. Nothing is worth this.', run: s => { say(s, 'You back away. Behind you, someone screams, and then nobody does.'); onward(s); } },
  ],
});

defineScene({
  id: 'ru.exit',
  enter: s => {
    const r = run(s);
    say(s, 'The stairs up. Above, the light is going: the valley is starting to close. Disciples are running up the steps two at a time, carrying what they found, not looking at each other.');
    const haul = r.herbs + r.pill + r.stones / 5;
    if (r.ally === 'false' && haul >= 2 && r.wary) {
      // you knew (step 2d): she makes her move, and your knife is already there
      const st = randInt(s, 3, 8); r.herbs += 2; r.stones += st;
      say(s, 'Halfway up, the girl with the good teeth stops beside you and puts her hand on your arm, almost gently. "I said we would split everything," she says, and her other hand moves, and your knife is already at her ribs. She looks at you for a long moment. Then she laughs, very quietly, and empties her own sleeves onto the step, and walks down into the dark rather than up past you.', 'warm');
      learnHere(s, 'people.ruins_traitor', 'experience'); chronicle(s, 'In the Sunken Ancestor Ruins, the girl with the good teeth turned on me. I was ready.');
    } else if (r.ally === 'false' && haul >= 2) {
      say(s, 'Halfway up, the girl with the good teeth stops beside you and puts her hand on your arm, almost gently. "I said we would split everything," she says. "I meant your share and mine."', 'death');
      learnHere(s, 'people.ruins_traitor', 'experience');
      s.scene.data = { betray: true };
    } else if (r.ally === 'true' && haul >= 2) {
      // she was honest this time; if you came in with a knife for her, she noticed
      const st = randInt(s, 1, 4); r.stones += st;
      if (r.wary) say(s, `At the top of the stairs the girl with the good teeth counts out her half to the last stone and puts it in your hands: ${st} stones. Then she sees where your other hand is. "Oh," she says. "Oh, I see." She does not say anything else, and you never see her again.`);
      else say(s, `At the top of the stairs the girl with the good teeth counts out her half to the last stone and puts it in your hands: ${st} stones. "Told you," she says. "Two of us."`, 'warm');
      if (statusOf(s, 'people.ruins_traitor')) disproveHere(s, 'people.ruins_traitor', 'observation');
      if (r.noticed + r.herbs + r.pill * 3 >= 4 && !(art(s, 'hide') && chance(s, 0.6))) { say(s, 'At the top of the stairs, where everyone has to come out one at a time, two disciples from the field are waiting. They watched what you carried. They have been waiting a long time.', 'death'); s.scene.data = { ambush: true }; }
    } else if (r.noticed + r.herbs + r.pill * 3 >= 4 && !(art(s, 'hide') && chance(s, 0.6))) {
      say(s, 'At the top of the stairs, where everyone has to come out one at a time, two disciples from the field are waiting. They watched what you carried. They have been waiting a long time.', 'death');
      s.scene.data = { ambush: true };
    }
  },
  choices: s => s.scene.data?.betray || s.scene.data?.ambush ? [
    { id: 'fight', style: 'force', text: 'Fight your way out', run: s => startFight(s, 'ruinsRival', { ...cultivatorStats(layerOf(s) + 1), data: { exit: true }, name: s.scene.data?.betray ? 'the girl with the good teeth' : 'the two from the field' }) },
    { id: 'give', style: 'mercy', text: 'Throw down what you carry and run past', run: s => { const r = run(s); r.herbs = 0; r.pill = 0; r.stones = Math.floor(r.stones / 3); say(s, 'You throw it on the stairs. They go for it, not you. You come up into the light with almost nothing, alive.'); finish(s); } },
    { id: 'drop', style: 'withdraw', text: 'Jump off the side of the stairs into the dark', hint: 'You do not know how far down it goes.', run: s => {
      if (check(s, stat(s, 'luck') + layerOf(s) * 2, 55)) { say(s, 'A ledge, three men\'s heights down. Your ankle goes. You climb out by another stair an hour later, as the valley closes behind you like a mouth.'); if (hurt(s, 10, 'Fell in the Sunken Ancestor Ruins')) return; finish(s); }
      else { say(s, 'It goes down a very long way.'); if (hurt(s, 40, 'Fell into the dark of the Sunken Ancestor Ruins')) return; finish(s); }
    } },
  ] : [{ id: 'out', text: 'Climb out into the light', run: s => finish(s) }],
});

/** Out of the ruins: hand in or keep the haul, then back to life. */
function finish(s: GameState) {
  const r = run(s), c = s.char;
  pass(s, 1); if (s.dead) return;
  delete s.flags.ru;
  learnHere(s, 'place.sunken_ruins', 'observation');
  say(s, 'Behind you the valley floor closes with a sound like a held breath let go. It will not open again for thirty years. The elders at the rim count heads. They do not seem surprised by the number.');
  c.stones += r.stones;
  if (r.pill) { c.pills.foundation = (c.pills.foundation || 0) + r.pill; learnHere(s, 'item.foundation_pill', 'observation'); chronicle(s, 'Came up out of the Sunken Ancestor Ruins with a Foundation Pill.'); }
  const sect = s.sect?.id;
  if (r.herbs && sect === 'coldpine') {
    s.sect!.contribution += r.herbs * 15;
    say(s, `You hand ${r.herbs} blood-moss to the hall. ${r.herbs * 15} merit.`);
    if (r.herbs >= 4) { c.pills.foundation = (c.pills.foundation || 0) + 1; say(s, 'An elder looks at the pile, then at you, for the first time. He takes a jade box from his sleeve and puts it in your hands. "The hall pays its debts," he says. "Try not to waste it."', 'warm'); learnHere(s, 'item.foundation_pill', 'trade', { npcId: 'coldpine:elder' }); chronicle(s, 'Earned a Foundation Pill from the Cold Pine hall with blood-moss from the ruins.'); }
  } else if (r.herbs && sect === 'crimson') { s.sect!.debt = Math.max(0, s.sect!.debt - r.herbs * 25); say(s, `${nameOf(s, 'mao', 'Old Mao')} takes the blood-moss and crosses out ${r.herbs * 25} taels.`); }
  else if (r.herbs) { for (let i = 0; i < r.herbs; i++) c.herbs.push({ name: 'blood-moss from the ruins', years: 300, value: 240 }); say(s, 'You keep the blood-moss wrapped in your shirt. Cultivators pay for it. Cultivators also kill for it.'); }
  after(s, sect ? `sect:${sect}` : s.location === 'county' ? 'village' : s.location, 0.1);
}

// ---------- fights in the ruins ----------
const ruinsEnd = (s: GameState, how: FightEnd) => {
  const r = run(s);
  if (how === 'talked') { r.herbs = 0; r.pill = 0; r.stones = 0; }
  return r;
};
defineFoe({
  id: 'ruinsGuardian', name: 'the bronze figure', kind: 'beast', power: 85, hp: 95, speed: 42, lethal: true, human: false,
  trick: 'Throw a dead disciple\'s sword at its face', deathCause: 'Cut down by a bronze guardian in the Sunken Ancestor Ruins', img: 'guardian',
  hits: ['The bronze sword comes down. The floor of the hall comes up.', 'It moves like a man who has done this ten thousand times. It has.', 'It hits you with the flat of the sword, and you hear ribs.'],
  misses: ['The sword strikes sparks from the floor beside you.', 'It is slow. Not slow enough, but slow.'],
  end: (s, how) => {
    const r = ruinsEnd(s, how);
    if (how === 'won') { const n = randInt(s, 6, 14); r.stones += n; say(s, `It stops, and kneels again, and does not get up. Behind the door: a dead man's store, ${n} stones dull with age but still warm.`); chronicle(s, 'Destroyed a bronze guardian in the Sunken Ancestor Ruins.'); }
    else say(s, 'You get out of the hall. It does not follow. It kneels again, and waits for the next one.');
    onward(s);
  },
});
defineFoe({
  id: 'ruinsRival', name: 'the other disciple', kind: 'cultivator', power: 70, hp: 60, speed: 58, layer: 3, lethal: true, human: true, talk: 'plead', fleesAt: 0.15,
  trick: 'Kick a skull at their face', deathCause: 'Killed by another disciple in the Sunken Ancestor Ruins', avenger: 'a senior of their sect',
  hits: ['A palm, full of someone else\'s desperation, hits you in the chest.', 'They fight like someone who has already killed today.', 'A blade of qi opens your thigh.'],
  misses: ['You step back over a body and their strike misses.', 'They slip in someone\'s blood.'],
  end: (s, how, data) => {
    const r = ruinsEnd(s, how);
    if (how === 'killed' || how === 'robbed' || how === 'won') { r.herbs += 1; r.stones += randInt(s, 2, 6); say(s, 'Their pouch is heavier than yours was.'); }
    if (how === 'spared') say(s, 'You leave them in the dark. Maybe they will get out. Maybe they will remember you.');
    if (how === 'talked') say(s, 'They take everything you found and leave you your life. Down here, that is generous.');
    if (how === 'fled') say(s, 'You run into the dark and lose them.');
    if (data.exit) { finish(s); return; }
    if (data.altar && how !== 'fled' && how !== 'talked') { r.pill += chance(s, 0.5) ? 1 : 0; say(s, r.pill ? 'At the altar, one box is still closed.' : 'At the altar, all three boxes are already empty.', r.pill ? 'warm' : 'narr'); }
    onward(s);
  },
});

