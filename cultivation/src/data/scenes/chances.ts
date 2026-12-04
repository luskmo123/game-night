// Later chances. Missing the test at fourteen should not shut cultivation forever for someone with a root:
// buyers come through the towns, monks take strays, and dead men's pages turn up in pawnshops.
// None of them are kind. All of them cost something.
import { defineScene, goto, coins, check, stat, bump, hurt, die, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { learnHere } from '../../engine/knowledge';
import { layerOf } from '../../engine/cultivation';
import { startFight, defineFoe } from '../../engine/combat';
import { MANUALS } from '../manuals';
import { rootLight } from './recruit';
import { after } from './flow';

const pool = (s: GameState) => (s.location === 'county' ? 'village' : s.location);
const searching = (s: GameState) => !s.sect && !s.char.manual && !s.flags.deserter && ageYears(s) >= 15 && ageYears(s) <= 35;

// ---------- the Crimson Furnace buyers (every few years, anyone, for a copper) ----------
for (const p of ['village', 'riverfork']) defineEvent({ id: `buyers:${p}`, scene: 'ch.buyers', pool: p, weight: 2.5, cooldown: 48, cond: s => searching(s) && s.world.testHeld });
defineScene({
  id: 'ch.buyers',
  enter: s => say(s, 'A carriage with red lacquer wheels stops in the square. A fat man in crimson silk sets a black stone on a folding table and calls out: "One copper to touch it. Any age. The Furnace pays good money for anything with a light in it." A line forms anyway: old men, widows, a cripple. Nobody expects anything. That is why they line up.', 'narr', 'test'),
  choices: () => [
    { id: 'touch', style: 'plain', text: 'Pay a copper and touch the stone', run: s => {
      coins(s, -1); s.char.rootTested = true;
      say(s, rootLight(s), s.char.roots.kind === 'none' ? 'death' : 'narr');
      learnHere(s, 'cult.root', 'experience'); learnHere(s, 'cult.my_root', 'experience');
      if (s.char.roots.kind === 'none') { say(s, '"Next," the fat man says, without looking up.'); chronicle(s, 'Touched the buyers\' stone. It stayed dark.'); after(s, pool(s), 0); return; }
      say(s, 'The fat man looks up. He looks at you for a long time, the way a man looks at a horse. "Indentured hand," he says. "We pay your family ten taels. You owe us thirty. The carriage leaves at dawn."');
      chronicle(s, 'Touched the buyers\' stone. It lit.');
      goto(s, 'ch.bought');
    } },
    { id: 'watch', style: 'observe', text: 'Watch the others touch it', run: s => { say(s, 'An old woman touches it and it stays dark, and she laughs, relieved. A boy touches it and it flickers, and his mother starts to cry, and you cannot tell which kind of crying it is.'); learnHere(s, 'cult.root', 'observation'); after(s, pool(s), 0); } },
    { id: 'leave', style: 'withdraw', text: 'Walk away', run: s => { say(s, 'You walk away. Whatever is or is not inside you, you will not find out today.'); after(s, pool(s), 0); } },
  ],
});
defineScene({
  id: 'ch.bought',
  choices: () => [
    { id: 'go', style: 'plain', text: 'Get in the carriage at dawn', run: s => { s.flags.chosenSect = 'crimson'; s.flags.chosenRank = 'indentured hand'; goto(s, 'cf.arrive'); } },
    { id: 'no', style: 'withdraw', text: 'Do not be there at dawn', run: s => { say(s, 'At dawn you are in the reeds. The carriage waits an hour and leaves. You know now that there is something in you. You do not know what to do with it.'); after(s, pool(s), 0); } },
  ],
});

// ---------- the pawnshop page (Riverfork) ----------
export const pawnPage: ChoiceDef = {
  id: 'pawn', style: 'bargain', text: 'Look at the pawnshop\'s "immortal\'s page" (40 copper)', show: s => !s.char.manual && !s.flags.pawnTried && ageYears(s) >= 14,
  req: s => s.char.coins < 40 ? 'Requires: 40 copper' : null, hint: 'The pawnbroker swears a dying man sold it. Every pawnbroker swears that.',
  run: s => {
    coins(s, -40); s.flags.pawnTried = true;
    const real = chance(s, 0.4);
    say(s, 'A sheet of old paper behind glass: a sitting figure, arrows for breath, a line of characters nobody in the shop can read. You buy it. You go home and sit the way the drawing sits.');
    pass(s, 1); if (s.dead) return;
    if (!real) { say(s, 'For a month you breathe the way the arrows go. Nothing comes. Later, at a stall, you see the same drawing for sale, twelve copies, still wet.'); learnHere(s, 'danger.pedlars', 'experience'); }
    else if (s.char.roots.kind === 'none') say(s, 'For a month you breathe the way the arrows go. Nothing comes. Nothing will. The page may be real. You are not.');
    else { s.char.manual = 'tornPage'; say(s, 'On the eleventh night, something cold follows your breath in, and stays.', 'warm'); learnHere(s, 'world.cultivators', 'book', { itemId: 'pawn-page' }); chronicle(s, 'Bought a real breathing page from a Riverfork pawnshop.'); }
    after(s, 'riverfork', 0.1);
  },
};

/** Give a breathing method to someone who has none. Says what happens if there is nothing inside to move. */
function teach(s: GameState, manual: string, how: string, where: string) {
  say(s, `${how} ${MANUALS[manual].desc}`);
  if (s.char.roots.kind === 'none') { say(s, 'You breathe the way you were shown for a month. Nothing gathers. Nothing will. You understand that now, finally, and it is almost a relief.'); bump(s, 'daoHeart', 2); return false; }
  s.char.manual = manual;
  learnHere(s, 'world.cultivators', 'conversation', { npcId: `teach:${manual}` });
  chronicle(s, `Was given a way to breathe: ${where}.`);
  return true;
}

// ---------- the old beggar under the willow (feed him three times) ----------
defineEvent({ id: 'hermit', scene: 'ch.hermit', pool: 'village', weight: 2.5, cooldown: 3, cond: s => !s.char.manual && !s.sect && ageYears(s) >= 12 && ageYears(s) <= 40 && (s.flags.hermitFed ?? 0) < 3 && !s.flags.hermitGone });
defineScene({
  id: 'ch.hermit',
  enter: s => say(s, (s.flags.hermitFed ?? 0) === 0
    ? 'An old beggar has been sitting under the willow by the dike for three days. He coughs, and does not ask anyone for anything. Nobody gives him anything. His eyes follow you when you pass, and they are not a beggar\'s eyes.'
    : 'The old beggar is still under the willow. He looks thinner. He nods to you, slightly, as if you had an appointment.', 'narr', (s.flags.hermitFed ?? 0) === 0 ? 'hermit' : undefined),
  choices: () => [
    { id: 'feed', style: 'mercy', text: 'Share your food with him', run: s => {
      s.flags.hermitFed = (s.flags.hermitFed ?? 0) + 1; coins(s, -1);
      if (s.flags.hermitFed < 3) { say(s, 'He eats slowly, like someone who has eaten well before and remembers it. "Again tomorrow?" he says. It is not quite a question.'); pass(s, 1); if (s.dead) return; after(s, 'village', 0); return; }
      s.flags.hermitGone = s.t;
      say(s, 'On the third day he catches your wrist when you set down the bowl. His grip is like a manacle. He holds it for a long time, eyes closed, listening to something.');
      if (s.char.roots.kind === 'none') { say(s, '"Nothing," he says at last, and lets go, and for the first time he sounds sorry. "Nothing in you at all. Live well, then. That is also a road." He is gone in the morning. He leaves you a pill wrapped in a leaf, which makes you stronger, and nothing else.', 'warm'); bump(s, 'constitution', 4); }
      else { teach(s, 'hermitBreath', '"There is something," he says. "Thin. But something." He teaches you to breathe, there under the willow, for nine nights. Then he is gone.', 'an old beggar under the willow'); s.flags.hermitTaught = s.t; }
      pass(s, 1); if (s.dead) return; after(s, 'village', 0);
    } },
    { id: 'ignore', style: 'withdraw', text: 'Walk past', run: s => { say(s, 'You walk past. Behind you he coughs, and coughs.'); after(s, 'village', 0); } },
    { id: 'chase', style: 'ruthless', text: 'Tell him to move on', run: s => { s.flags.hermitGone = s.t; say(s, 'He looks at you for a long moment, then gets up and goes, quite easily for an old man. You do not see him again. You think about that, later.'); after(s, 'village', 0); } },
  ],
});
// the catch: he was never a beggar, and he did not teach you for nothing
for (const p of ['village', 'riverfork', 'blackmarsh', 'sect:coldpine', 'sect:crimson', 'sect:hollowbell', 'sect:blacksilk']) {
  defineEvent({ id: `hermitBack:${p}`, scene: 'ch.hermitBack', pool: p, weight: 6, once: true, cond: s => !!s.flags.hermitTaught && layerOf(s) >= 3 && !s.flags.hermitBackDone });
}
defineScene({
  id: 'ch.hermitBack',
  enter: s => { s.flags.hermitBackDone = true; say(s, 'The old man from under the willow is sitting on your bed when you come in. He is not coughing now. "Layer three," he says, pleased, as a farmer is pleased with a pig. "Good. I was afraid you would be too slow. This body of mine will not last the winter, you see. Yours will last a long time."', 'death', 'hermitback'); },
  choices: () => [
    { id: 'fight', style: 'force', text: 'Fight him', hint: 'He is far stronger than you. He is also dying.', run: s => startFight(s, 'hermit', { power: 120, hp: 70, speed: 70, layer: 12 }) },
    { id: 'will', style: 'mercy', text: 'Sit, close your eyes, and hold on to yourself', hint: 'He will come in through the eyes. Everything you are will have to hold.', run: s => {
      if (check(s, stat(s, 'daoHeart') + stat(s, 'sense') / 2 + layerOf(s), 70)) {
        say(s, 'He comes in like cold water through a crack. You hold. You hold the river, your mother\'s voice, the taste of rice, your own name. When you open your eyes the old man is slumped on the bed, and he is only an old man now, and he is dead.', 'warm');
        bump(s, 'daoHeart', 5); bump(s, 'sense', 3); s.char.stones += 12; chronicle(s, 'Held on to my own body when an old man tried to take it.');
      } else { die(s, 'Lost my body to the old man from under the willow', 'He comes in like cold water through a crack, and you are the crack. The last thing you feel is your own hand, lifting, not because you moved it.'); return; }
      after(s, s.sect ? `sect:${s.sect.id}` : s.location, 0);
    } },
    { id: 'run', style: 'withdraw', text: 'Run', run: s => startFight(s, 'hermit', { power: 120, hp: 70, speed: 70, layer: 12, data: { ranAt: true } }) },
  ],
});
defineFoe({
  id: 'hermit', name: 'the old man from under the willow', kind: 'cultivator', power: 120, hp: 70, speed: 70, layer: 12, lethal: true, human: true, fleesAt: 0,
  trick: 'Throw the bowl you fed him with into his face', deathCause: 'Lost my body to the old man from under the willow',
  hits: ['His hand closes on your skull and something cold pushes in behind your eyes.', 'He hits you with a body that is falling apart, and it still breaks things.', 'He laughs, and coughs blood, and hits you again.'],
  misses: ['He staggers. The body is failing him.', 'He misses, and swears in a dialect nobody has spoken for a hundred years.'],
  end: (s, how) => {
    if (how === 'won' || how === 'killed' || how === 'robbed' || how === 'spared') { say(s, 'He dies the way old men die, all at once. In his sleeve: a jade box, and a note in an old hand: "For the body I meant to take."', 'warm'); if (s.char.realm === 'qi') s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; else s.char.stones += 20; chronicle(s, 'Killed the old man who taught me to breathe, before he could take my body.'); }
    else say(s, 'You run, and he does not follow. You hear later that an old beggar was found dead under the willow, very peaceful, his hand stretched out toward the road you took.');
    after(s, s.sect ? `sect:${s.sect.id}` : s.location, 0);
  },
});

// ---------- a grave opened by the rain ----------
defineEvent({ id: 'tomb', scene: 'ch.tomb', pool: 'hills', weight: 1.5, once: true, cond: s => !s.char.manual && ageYears(s) >= 13 });
defineScene({
  id: 'ch.tomb',
  enter: s => say(s, 'The spring rain has taken half a hillside away, and behind the mud there is a stone door no bigger than a cupboard, with lines carved round its edge that the rain has washed clean. They look very old. They look as if they are moving.', 'narr', 'corpse'),
  choices: () => [
    { id: 'in', style: 'force', text: 'Open it', hint: 'Lines that move are not decoration.', run: s => {
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 55)) {
        say(s, 'The door opens on the second push. Inside, a skeleton sits cross-legged with a green jade slip on its knees. When you touch the slip, words go into your head without passing your eyes.');
        teach(s, 'graveBreath', 'Somebody buried this here meaning it to be found, or meaning it never to be.', 'a jade slip in a grave the rain opened');
        learnHere(s, 'world.cultivators', 'observation');
      } else { say(s, 'The lines move. Something goes up your arm like a burn that is cold. You wake in the mud an hour later. The door is shut again and the lines are still.'); if (hurt(s, 14, 'Taken by an old seal in the hills')) return; }
      after(s, 'village', 0);
    } },
    { id: 'tell', style: 'plain', text: 'Fetch the headman', run: s => { say(s, 'The headman looks, goes pale, and has the whole hillside filled in with stones by evening. He pays you three copper to say nothing. You say nothing.'); coins(s, 3); after(s, 'village', 0); } },
    { id: 'leave', style: 'withdraw', text: 'Leave it shut', run: s => { say(s, 'You leave it. When you come back a month later, the mud has covered it again, as if it had changed its mind.'); after(s, 'village', 0); } },
  ],
});

// ---------- serving the Ouyang household in the capital ----------
export const ouyangService: ChoiceDef = {
  id: 'ouyang', style: 'plain', text: 'Serve in the Ouyang household (a season)', show: s => !s.sect && !s.char.manual && ageYears(s) >= 14 && ageYears(s) <= 40,
  hint: 'A family of people who stand on air, with a mansion in the capital. They hire mortals for the work they will not do themselves.', run: s => {
    s.flags.ouyangSeasons = (s.flags.ouyangSeasons || 0) + 1;
    say(s, ['You scrub the courtyards of a house where the servants never look up and the masters never look down.', 'A young master tests a new art on the servants\' quarter wall. Two servants are under it. You help carry them out.', 'You serve tea to people who stand on the air above the garden. Nobody spills it. Nobody would dare.'][s.flags.ouyangSeasons % 3]);
    coins(s, 12); pass(s, 3); if (s.dead) return;
    if (s.flags.ouyangSeasons >= 4 && !s.flags.ouyangTaught && check(s, stat(s, 'daoHeart') + stat(s, 'luck') / 2, 55)) {
      s.flags.ouyangTaught = true;
      teach(s, 'clanBreath', 'The old steward of the house calls you in. "You have been here a year and stolen nothing," he says. "The family gives its loyal servants the first page. Do not make me regret it."', 'the Ouyang family, for a year of loyal service');
    }
    after(s, 'capital', 0.2);
  },
};
