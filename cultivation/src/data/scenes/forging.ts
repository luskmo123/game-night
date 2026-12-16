// SOUL FORGING (update 051; WORLD_BIBLE §3.1, CULTIVATION_LADDER). A soul tried five times is whole, and soft. In the
// Weeping Valley, where the dead sing, it can be forged: heated, hammered, quenched. Each stage after that needs one more
// law of heaven, found in the life you have lived (data/secrets.ts). A forged soul can be split into a second body.
// And this is the realm where the world above the world first comes down to look at this one: the survey ship.
// Our names. The shape: Xian Ni's Soul Formation (an avatar; intent from what you lived), Beyond the Timescape's Spirit
// Trove (secrets that hold laws), and WORLD_BIBLE §2.3 (every layer believes it is the whole world; the first meeting
// with a higher layer is a humiliation; it comes as a world event, not a story beat).
import { defineScene, goto, check, stat, bump, die, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pass } from '../../engine/time';
import { rand, pick } from '../../engine/rng';
import { defineEvent } from '../../engine/events';
import { learnHere, knowsTerm, knows } from '../../engine/knowledge';
import { inSoul, inForging, forgeChance, becomeForged, pct, chanceLine, SOUL_NEED } from '../../engine/cultivation';
import { ATLAS } from '../atlas';
import { LAWS, lawsWithin } from '../secrets';
import { echoIn } from '../../engine/echoes';
import { stonesWord } from './foundation';
import { after } from './flow';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const forged = (s: GameState) => (knowsTerm(s, 'Soul Forging') ? 'the forged soul' : 'the hammered soul');
const onCangwu = (s: GameState) => (ATLAS[s.location]?.planet ?? 'cangwu') === 'cangwu';

// ---------- what a forged soul can do, wherever you can breathe ----------
export const forgingActions: ChoiceDef[] = [
  { id: 'seeklaw', style: 'observe', text: 'Sit with what your life has been, and look for a law in it (a year)', show: s => inForging(s) && (s.char.secrets?.length || 0) < 5 && lawsWithin(s).length > 0,
    hint: s => `Somewhere in ${pick(s, lawsWithin(s)).hint}.`, run: s => {
      pass(s, 12); if (s.dead) return;
      const have = s.char.secrets?.length || 0, open = lawsWithin(s);
      // Echoes of the Dao, second rank (step 2d): a law found in another life, if this life has lived its way to it too, comes easier
      const known = open.filter(l => (echoIn(s)?.laws || []).includes(l.id)), pool = known.length ? known : open;
      if (open.length && check(s, stat(s, 'comprehension') + stat(s, 'daoHeart') / 2 + (known.length ? 20 : 0), 55 + have * 8)) {
        const l = pool[Math.floor(rand(s) * pool.length)];
        if (known.includes(l)) say(s, 'It is not like finding something. It is like remembering where you put it.', 'warm');
        (s.char.secrets ||= []).push(l.id);
        say(s, l.found, 'warm');
        learnHere(s, 'cult.laws', 'experience');
        say(s, knowsTerm(s, 'law of heaven') ? `The law of ${l.name}. Your soul holds ${s.char.secrets.length} now.` : `${l.name}. You can feel it in you, the way you can feel a stone in your shoe.`, 'sys');
        chronicle(s, `Found the law of ${l.name} in my own life, at ${ageYears(s)}.`);
      } else say(s, 'A year of looking at your own life, the way you would look at a map of a country you lived in. You see a great deal. Not the thing you were looking for. Not yet.');
      after(s, poolOf(s), 0.2);
    } },
  { id: 'avatar', style: 'special', text: s => `Split ${forged(s)} into a second body`, show: s => inForging(s) && !s.char.avatar, hint: 'There would be two of you. One could wait while the other lives.', run: s => goto(s, 'fs.avatar') },
  { id: 'avatarpath', style: 'plain', text: s => s.char.avatar!.path === 'sit' ? `Send ${s.char.avatar!.name} to temper a body instead of sitting` : `Set ${s.char.avatar!.name} to sit and breathe for you`, show: s => !!s.char.avatar,
    run: s => { const a = s.char.avatar!; a.path = a.path === 'sit' ? 'body' : 'sit'; say(s, a.path === 'sit' ? `${a.name} sits down somewhere quiet and begins to breathe. While you live your life, it gathers for you.` : `${a.name} goes out to the cruel places and begins to break its body, and yours remembers it.${s.char.body?.method ? '' : ' It will do nothing until you know a way to temper one.'}`); after(s, poolOf(s), 0); } },
];

// ---------- the forging, in the Weeping Valley ----------
defineScene({
  id: 'fs.ready',
  enter: s => {
    say(s, 'You sit down in the grey grass. The singing goes into you the way water goes into a cracked pot, and finds the soul, soft and whole and five times tried, and closes around it. It is not a song. It is a forge. Everyone who ever sang here was hammered here.');
    say(s, `It will heat the soul, and strike it, and quench it, and you will choose how at each step. ${chanceLine(forgeChance(s))} If it fails: one chance in seven that you are unmade; otherwise the soul cracks, and falls back to its fourth trial.`, 'sys');
  },
  choices: () => [
    { id: 'go', style: 'force', text: 'Let the song take it', run: s => goto(s, 'fs.heat', { mod: 0 }) },
    { id: 'wait', style: 'withdraw', text: 'Not yet', run: s => { say(s, 'You get up. The song lets you go, this time.'); after(s, poolOf(s), 0); } },
  ],
});
const mod = (s: GameState) => (s.scene.data?.mod as number) || 0;
defineScene({
  id: 'fs.heat',
  enter: s => say(s, 'THE HEAT', 'head', 'weeping'),
  choices: s => [
    { id: 'endure', style: 'force', text: 'Hold still and let it burn', hint: 'Constitution.', run: s => { const ok = check(s, stat(s, 'constitution') + 20, 60); say(s, ok ? 'It burns until there is nothing left in you that can burn. Then it keeps burning, and you keep still.' : 'You flinch. Only once. The heat goes in crooked.', ok ? 'warm' : 'death'); goto(s, 'fs.hammer', { mod: mod(s) + (ok ? 0.06 : -0.06) }); } },
    { id: 'stones', style: 'bargain', text: `Burn three hundred ${stonesWord(s)} around you to steady it`, show: s => s.char.stones >= 300, run: s => { s.char.stones -= 300; say(s, 'The stones go grey all at once, in a ring around you, and the heat comes evenly.'); goto(s, 'fs.hammer', { mod: mod(s) + 0.05 }); } },
  ],
});
defineScene({
  id: 'fs.hammer',
  enter: s => { say(s, 'THE HAMMER', 'head', 'weeping'); say(s, 'Every blow drives something out of the soul. Impurities, the old slips say. They do not say that a memory is an impurity too, to a hammer.'); },
  choices: s => {
    const dear = Object.values(s.npcs).filter(n => n.met && (n.family || n.opinion >= 40)).sort((a, b) => b.opinion - a.opinion)[0];
    return [
      { id: 'let', style: 'ruthless', text: dear ? `Let it strike out what it wants, even ${dear.name}` : 'Let it strike out whatever it wants', hint: 'A soul with less in it is harder.', run: s => {
        if (dear) { dear.met = false; (dear as any).forgotten = s.t; say(s, `The hammer comes down, and when it lifts, there is a face you cannot find. You know there was someone. You know their name was ${dear.name}. You cannot remember why that mattered.`, 'death'); chronicle(s, `Forgot ${dear.name} in the forging.`); }
        else say(s, 'There is very little in you for the hammer to find. It finds it anyway.', 'death');
        goto(s, 'fs.quench', { mod: mod(s) + 0.12 });
      } },
      { id: 'keep', style: 'mercy', text: 'Hold on to every memory, and take the blows around them', hint: 'Dao heart. The soul stays softer where you held on.', run: s => { const ok = check(s, stat(s, 'daoHeart'), 55); say(s, ok ? 'You hold on. The hammer goes around what you hold, and the soul takes the shape of everything you would not let go.' : 'You hold on, and the blows land crooked around what you hold.', ok ? 'warm' : 'narr'); goto(s, 'fs.quench', { mod: mod(s) + (ok ? 0.02 : -0.05) }); } },
    ];
  },
});
defineScene({
  id: 'fs.quench',
  enter: s => { say(s, 'THE QUENCH', 'head', 'weeping'); say(s, 'Hot iron has to be quenched, or it stays soft. The soul has to be cooled in something, all at once.'); },
  choices: s => [
    { id: 'song', style: 'mercy', text: 'In the song she taught you', show: s => !!s.flags.singerTaught, hint: 'The singer showed you how.', run: s => finishForge(s, mod(s) + 0.15, 'You cool it in her song. It hisses, and goes quiet, and rings.') },
    { id: 'blood', style: 'force', text: 'In your own blood', hint: 'It will take a great deal of it.', run: s => { s.char.health = Math.max(1, Math.round(s.char.health * 0.4)); finishForge(s, mod(s) + 0.06, 'You open your wrists, and your soul goes down into the blood, and the blood boils, and then it does not.'); } },
    { id: 'cold', style: 'plain', text: 'In the cold of the valley floor', run: s => finishForge(s, mod(s), 'You put it down into the cold ground under the grey grass, where the dead are.') },
  ],
});
function finishForge(s: GameState, m: number, line: string) {
  const p = forgeChance(s, m);
  say(s, line);
  pass(s, 12); if (s.dead) return;
  if (rand(s) < p) {
    becomeForged(s);
    say(s, 'It rings. Somewhere in you, something that was soft is hard, and bright, and rings when anything touches it, like a struck bell, and goes on ringing. The singing in the valley rises for a moment, every voice at once. It is the sound they make for one who came out.', 'warm');
    learnHere(s, 'cult.soul_forging', 'experience');
    if (!(s.char.secrets || []).includes('thunder')) { (s.char.secrets ||= []).push('thunder'); say(s, LAWS.thunder.found, 'warm'); learnHere(s, 'cult.laws', 'experience'); }
    say(s, knowsTerm(s, 'Soul Forging') ? 'Soul Forging. On this whole world, perhaps a handful. Perhaps fewer.' : `${forged(s)[0].toUpperCase()}${forged(s).slice(1)}. There is no word you know for what you are now.`, 'warm');
  } else {
    say(s, `The chance was ${pct(p)}. This time it was not enough.`, 'sys');
    if (rand(s) < 1 / 7) { die(s, 'Unmade in the Weeping Valley', 'The soul does not ring. It sings. It goes out of you into the grey grass, one more voice, very soft, in a song with no words.'); return; }
    s.char.soul = 4; s.char.qi = 0; s.char.injuredMonths = Math.max(s.char.injuredMonths, 36); s.char.health = Math.max(1, Math.round(s.char.health * 0.5));
    say(s, 'It does not ring. It cracks, along the line where the hammer came down crooked, and falls back into what it was before the fifth trial. Years, undone. The song goes on without you.', 'death');
    chronicle(s, `Failed to forge the soul at ${ageYears(s)}. It cracked back to its fourth trial.`);
  }
  after(s, poolOf(s), 0);
}

// ---------- the singer: someone who did not come out ----------
defineScene({
  id: 'fs.singer',
  enter: s => { s.flags.singerMet = true; say(s, 'One voice in the valley is not like the others. It is not part of the song. It is trying to finish one. When you listen to it with your soul instead of your ears, it has a shape: a woman sitting cross-legged in the grass, made of nothing, singing the same four bars over and over. "Three thousand years," she says, without stopping. "I lost the end. They hammered it out of me. I cannot go until I find it."'); },
  choices: () => [
    { id: 'help', style: 'mercy', text: 'Sit with her and help her find the end', hint: 'Years, perhaps. Dao heart.', run: s => {
      pass(s, 24); if (s.dead) return;
      if (check(s, stat(s, 'daoHeart') + stat(s, 'comprehension') / 2, 65)) {
        s.flags.singerDone = true; s.flags.singerTaught = true; s.char.karma = Math.max(0, s.char.karma - 1);
        say(s, 'Two years of four bars. Then, one night, you hum a fifth, without thinking, and she stops. "Oh," she says. "Yes. That was it." She sings it through once, all of it, and the valley goes quiet to listen, and then she is not there. In the place where she sat, she has left you the way she would have cooled her soul, if they had let her finish.', 'warm');
        chronicle(s, 'Helped a singer in the Weeping Valley finish her song, after three thousand years.');
      } else say(s, 'Two years of four bars. You cannot find the fifth. She does not blame you. She does not stop, either.');
      after(s, poolOf(s), 0);
    } },
    { id: 'take', style: 'ruthless', text: 'Take her song into your own soul', hint: 'She has been singing for three thousand years. That much sorrow is worth something.', run: s => {
      s.flags.singerDone = true; s.char.karma += 3;
      if (!(s.char.secrets || []).includes('sorrow') && inForging(s)) { (s.char.secrets ||= []).push('sorrow'); learnHere(s, 'cult.laws', 'experience'); say(s, 'You take it. She does not fight; she has nothing to fight with. Three thousand years of not being finished go into you all at once, and your soul learns the law of Sorrow from them, and the valley is one voice quieter.', 'death'); }
      else { s.char.qi = Math.min(s.char.qi + 60000, inForging(s) ? s.char.qi + 60000 : SOUL_NEED[5]); say(s, 'You take it. She does not fight. Three thousand years of not being finished go into you, and the valley is one voice quieter.', 'death'); }
      chronicle(s, 'Took the song of a singer in the Weeping Valley.'); after(s, poolOf(s), 0);
    } },
    { id: 'leave', style: 'withdraw', text: 'Leave her to it', run: s => { say(s, 'Four bars. Four bars. You can still hear them a mile away.'); after(s, poolOf(s), 0); } },
  ],
});

// ---------- the avatar ----------
defineScene({
  id: 'fs.avatar',
  enter: s => say(s, `A forged soul can be split, the old slips say, if you are willing to be less for a while, and if you have somewhere to put the other half. ${knowsTerm(s, 'avatar') ? 'An avatar.' : ''}`),
  choices: s => [
    { id: 'blood', style: 'force', text: 'Grow it from your own blood (five years)', req: s => (s.char.qi < 150000 ? 'Requires: 150000 in the soul' : null), run: s => {
      s.char.qi -= 150000; pass(s, 60); if (s.dead) return;
      makeAvatar(s, 'your other self', 'Five years of bleeding into a shape, a cup a month. At the end of them it opens its eyes, and they are yours, and it is very quiet.');
    } },
    { id: 'corpse', style: 'plain', text: s => `Put half of yourself into ${s.char.beast?.name || 'your refined corpse'} (a year)`, show: s => s.char.beast?.kind === 'refined corpse', run: s => {
      const name = s.char.beast!.name; s.char.beast = null; pass(s, 12); if (s.dead) return;
      makeAvatar(s, name, `${name} kneels. You go half into it. When it stands up again, it stands the way you stand.`);
    } },
    { id: 'seize', style: 'ruthless', text: 'Take a living body for it (a year)', hint: 'Someone else is in it now.', run: s => {
      s.char.karma += 4; pass(s, 12); if (s.dead) return;
      makeAvatar(s, 'the stranger\'s body', 'A cultivator on a mountain road, strong, alone. Half of you goes into him, and he goes out. It takes a month. He does not go quietly.');
      bump(s, 'daoHeart', -5);
    } },
    { id: 'no', style: 'withdraw', text: 'Not yet', run: s => after(s, poolOf(s), 0) },
  ],
});
function makeAvatar(s: GameState, name: string, line: string) {
  s.char.avatar = { name, path: 'sit', born: s.t };
  say(s, line, 'warm');
  learnHere(s, 'cult.avatar', 'experience');
  say(s, 'It sits down somewhere quiet and begins to breathe. While you live your life, it gathers for you. If this body dies, you will open your eyes in that one, once.', 'sys');
  chronicle(s, `Split the soul into an avatar (${name}) at ${ageYears(s)}.`);
  after(s, poolOf(s), 0);
}

// ---------- the survey ship: the world above the world comes to look (WORLD_BIBLE §2.3, §7.3 "~300") ----------
// it comes in the world's own time (WORLD_BIBLE §7.3, "~300"), not when the player is ready; only a cultivator lives to see it
defineEvent({ id: 'svShip', scene: 'sv.ship', pool: 'fortune', weight: 40, once: true, cond: s => onCangwu(s) && ageYears(s) >= 280 && s.char.realm !== 'mortal' });
defineScene({
  id: 'sv.ship',
  enter: s => {
    s.flags.surveyShip = s.t;
    say(s, 'THE SHIP', 'head', 'surveyship');
    say(s, inSoul(s) ? 'Every cultivator on the world feels it at once, the way a pond feels a stone.' : 'Every cultivator on the world feels it at once, even you, the way a pond feels a stone.');
    say(s, 'Something comes down through the sky over Xuanqiong: a ship, if a ship could be made of white bone and silver and be the size of a city. It does not land. It stops, and waits, and the clouds under it go flat.');
    say(s, s.flags.titleHolder ? 'And then a voice, polite and bored, says a name in your head: the name of the title you hold. It is asking for you.' : `The holder of the Xuanqiong title, the strongest person on this world, goes up to meet it. ${inSoul(s) ? 'Through your soul you feel them arrive on the deck, and stop, and then, slowly, kneel. A voice, polite and bored, says:' : 'Word comes down after, the way word does, until every tea house on the world has it: the title-holder knelt. And someone on the ship said:'} "Cangwu. Grade three. Survey overdue by four thousand years. Downgrade to two recommended."`);
    // the ship itself is the proof: worlds are graded, and something among the stars grades them
    for (const k of ['world.cultivators', 'world.nation_tiers', 'world.planet_grades', 'world.alliance']) learnHere(s, k, 'experience');
  },
  choices: s => [
    { id: 'go', style: 'force', text: s.flags.titleHolder ? 'Go up, since you are called' : 'Go up to the ship yourself', show: s => inSoul(s) || !!s.flags.titleHolder, run: s => goto(s, 'sv.deck') },
    { id: 'watch', style: 'observe', text: 'Look up at it for as long as it stays', show: s => !inSoul(s) && !s.flags.titleHolder, run: s => { pass(s, 1); if (s.dead) return; say(s, 'You could not fly that high. If you could, you would not be let near. You watch it for a month, the whole world under it holding its breath, and then it rises and is gone, and the sky is just the sky again, and it will never be just the sky again.'); learnHere(s, 'world.azure_ember', 'overheard', { npcId: 'rumor:ship' }); after(s, poolOf(s), 0); } },
    { id: 'hide', style: 'withdraw', text: 'Hide your breath and wait for it to leave', run: s => { pass(s, 12); if (s.dead) return; say(s, 'A year. Then the ship rises, without hurry, and the clouds close over the hole it leaves. Everyone on this world who felt it pretends, afterwards, that they did not.'); after(s, poolOf(s), 0); } },
  ],
});
defineScene({
  id: 'sv.deck',
  enter: s => {
    say(s, 'The deck is white bone, polished, warm. Most of the crew do not look up. The one who does is young, or looks young, with a ledger of jade slips under one arm. When you try to read her with your soul, it is like looking down a well with no bottom.');
    say(s, s.flags.titleHolder ? '"You hold the title here," she says. "Kneel, please. It is a formality. Grade-three worlds usually kneel at once."' : '"Another one," she says, to nobody. "Name? No, never mind. Surveyor Qiao. You may ask me one question, if it is quick."');
  },
  choices: s => [
    { id: 'kneel', style: 'plain', text: 'Kneel', show: s => !!s.flags.titleHolder, run: s => { bump(s, 'daoHeart', -3); say(s, 'You kneel, on behalf of a whole world. She writes something. "Thank you. The downgrade stands." It is the shortest conversation anyone has ever had about your world\'s future.'); chronicle(s, 'Knelt on the deck of a ship from the stars, for Cangwu.'); stars(s); } },
    { id: 'stand', style: 'force', text: 'Do not kneel', show: s => !!s.flags.titleHolder, run: s => { s.char.health = Math.max(1, Math.round(s.char.health * 0.3)); bump(s, 'daoHeart', 4); say(s, 'She looks at you for a moment, then touches one finger to the air above your head, and you are on your knees, and your knees are broken. "Good," she says, writing. "It is useful to know which worlds still have a spine. The downgrade stands."', 'death'); chronicle(s, 'Would not kneel on the deck of the ship from the stars. Was made to.'); stars(s); } },
    { id: 'ask', style: 'observe', text: 'Ask her what is above the sky', show: s => !s.flags.titleHolder, run: s => { say(s, '"Above the sky?" She almost smiles. "A star system called the Azure Ember. The Thousand-Star Alliance, which grades worlds. And above that, more. There is always more." She turns a page. "That was your question."'); stars(s); } },
    { id: 'guide', style: 'ruthless', text: 'Offer to show them the doors of the Hidden Courts', show: s => knows(s, 'world.cangwu_war') && (!s.flags['court:bells'] || !s.flags['court:moon']), hint: 'The old rulers hid in those little worlds, and took everything with them. The ship would empty them.', run: s => {
      s.char.karma += 2; s.flags.surveyGuide = true; s.char.stones += 1500; s.char.items.push('A star chart on a silver plate');
      s.flags['court:bells'] = s.flags['court:moon'] = true;   // emptied: there is nothing left behind those doors for anyone on this world
      say(s, 'For a month you take a polite young woman from the stars from door to door. Doors that crushed anyone on this world below the core, she walks through as if they were curtains. Whatever the old rulers hid for thirty thousand years, and whoever was still alive in there, goes up into the ship in crates. She pays you in stones, and a chart of stars you have never seen. "Useful," she says. "Not many grade-three natives are."');
      chronicle(s, 'Showed a surveyor from the stars the doors of the Hidden Courts.'); stars(s);
    } },
    { id: 'fight', style: 'force', text: 'Test her', hint: 'She is a stranger on your world.', run: s => { s.char.health = 1; s.char.injuredMonths = Math.max(s.char.injuredMonths, 24); bump(s, 'daoHeart', 5); learnHere(s, 'danger.realm_gap', 'experience');
      say(s, 'You put everything you are into one blow. She does not move. The blow arrives, and stops, an inch from her sleeve, and comes back to you, all of it. When you can see again, she is writing. "Every world thinks it is the whole world," she says, not unkindly. "Then a ship comes."', 'death'); chronicle(s, 'Struck at a surveyor from the stars. It came back.'); stars(s); } },
    { id: 'leave', style: 'withdraw', text: 'Bow, and go', run: s => { say(s, 'She does not notice you leave.'); stars(s); } },
  ],
});
function stars(s: GameState) {
  learnHere(s, 'world.azure_ember', 'conversation', { npcId: 'surveyor' });
  if (s.flags.arrayKey) say(s, 'As you go, she says, without looking up: "There is a gate in your eastern mountains. It still works, if anyone still has its key. Most worlds lost theirs." Something warm in your sleeve, a black stone with one line on it, is suddenly heavier.', 'warm');
  pass(s, 1); if (s.dead) return;
  after(s, poolOf(s), 0);
}

// ---------- every layer believes it is the whole world ----------
defineEvent({ id: 'svAncestor', scene: 'sv.ancestor', pool: 'fortune', weight: 4, once: true, cond: s => onCangwu(s) && inForging(s) });
defineScene({
  id: 'sv.ancestor',
  enter: s => say(s, 'An ancestor of one of the Central Land\'s great clans holds a feast for his thousandth year, and you are passing, and are asked in. He is a Nascent Soul, tried three times, and in his hall he is a god. Halfway through the night he stands and says, to everyone: "There is nothing above the soul. I have looked. The rest is stories for children." Everyone applauds. He looks at you, the stranger, to see if you applaud.'),
  choices: () => [
    { id: 'show', style: 'force', text: 'Let him feel what you are', run: s => { say(s, 'You stop hiding your soul, for one breath. The cups on every table crack. The ancestor sits down, slowly, very white, and does not speak again that night. In the morning his clan sends you gifts, and asks you to leave.'); s.char.stones += 400; after(s, poolOf(s), 0); } },
    { id: 'clap', style: 'mercy', text: 'Applaud', hint: 'You were him once.', run: s => { bump(s, 'daoHeart', 2); say(s, 'You applaud. You remember saying something like it yourself, about the core, about the soul. He looks pleased. Let him have his world. It is the only one he will ever see.', 'warm'); after(s, poolOf(s), 0); } },
    { id: 'tell', style: 'observe', text: 'Tell him about the ship', show: s => !!s.flags.surveyShip, run: s => { say(s, 'You tell him about the ship, quietly, at the end of the night. He laughs, too loudly, and calls for more wine. Three years later you hear that he has gone into closed-door cultivation, and does not come out.'); after(s, poolOf(s), 0); } },
  ],
});
