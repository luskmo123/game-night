// THE BODY PATH, AND LUCK (update 043). Where body methods are found, tempering and breaking the body's walls, and the
// rare fortunes that find people the stone ignored: an old man breaking stones by the road, a spring that washes
// marrow, a dying stranger's pill. Nobody is shut out of the climb by the colour of a stone; they are only made to pay
// more for it, in other coin.
import { rankOf } from '../careers';
import { chanceLine } from '../../engine/cultivation';
import { defineScene, goto, coins, check, stat, hurt, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState, type RootKind, type Element } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { knows } from '../../engine/knowledge';
import { nameOf } from '../../engine/core';
import { BODY_METHODS, HARSH, bathCost, bodyName, bodyRealmOf } from '../body';
import { bodyOf, learnBody, temper, atBodyWall, breakBody, breakBodyChance, bodyMethod, needsKindling, bodyLevel } from '../../engine/body';
import { ELEMENTS } from '../roots';
import { stonesWord } from './foundation';
import { after } from './flow';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const costText = (s: GameState, c: { coins?: number; stones?: number }) => (c.coins ? `${c.coins} copper` : `${c.stones} ${stonesWord(s)}`);
const canPay = (s: GameState, c: { coins?: number; stones?: number }) => (c.coins ? s.char.coins >= c.coins : s.char.stones >= (c.stones || 0));
const pay = (s: GameState, c: { coins?: number; stones?: number }) => { if (c.coins) coins(s, -c.coins); else s.char.stones -= c.stones || 0; };
const better = (s: GameState, id: string) => !bodyMethod(s) || bodyMethod(s)!.cap < BODY_METHODS[id].cap;

/** Every place you can breathe, you can also temper (walls.ts breathActions includes these). */
export function bodyActions(): ChoiceDef[] {
  const has = (s: GameState) => !!bodyOf(s)?.method;
  return [
    { id: 'temper', style: 'force', text: 'Temper your body (a season)', show: s => has(s) && !atBodyWall(s), hint: 'Pain, and no medicine for it. It works. Sometimes it tears.',
      run: s => { say(s, pick(s, ['Rope, sand, stone, and your own fists against a post until the post is smooth.', 'You carry what should not be carried, up and down, until your body stops arguing.', 'Cold water, hot sand, and the same movements ten thousand times.'])); temper(s, 3, false); if (s.dead) return; after(s, poolOf(s), 0.35); } },
    { id: 'temperbath', style: 'bargain', text: s => `Temper with a medicinal bath (a season, ${costText(s, bathCost(bodyOf(s)?.level || 0))})`, show: s => has(s) && !atBodyWall(s),
      req: s => (canPay(s, bathCost(bodyOf(s)?.level || 0)) ? null : `Requires: ${costText(s, bathCost(bodyOf(s)?.level || 0))}`), hint: 'The bath draws the bruising out and drives the medicine in. Almost twice as fast.',
      run: s => { pay(s, bathCost(bodyOf(s)!.level)); say(s, 'The bath is black and stinks of iron and bitter root. You sit in it until your skin stops screaming, and then you train.'); temper(s, 3, true); if (s.dead) return; after(s, poolOf(s), 0.35); } },
    // at a wall: hardship forges it (update 045). A cruel place, or a year of grinding at it, so nobody is stuck for ever.
    { id: 'bodyendure', style: 'force', text: 'Give your body to this place, and let it do its worst (a season)', show: s => has(s) && atBodyWall(s) && !!HARSH[s.location] && (bodyOf(s)!.forge || 0) < 4,
      hint: 'It forges, or it breaks you a little.', run: s => {
        pass(s, 3); if (s.dead) return;
        const b = bodyOf(s)!;
        if (chance(s, 0.5 + s.char.stats.constitution / 400)) { b.forge = (b.forge || 0) + 1; say(s, `${HARSH[s.location]} When it is over, something in you has been forged harder.`, 'warm'); }
        else { s.char.health = Math.max(1, s.char.health - Math.round(s.char.maxHealth * 0.2)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 3); say(s, `${HARSH[s.location]} This time it only hurts.`); }
        if (needsKindling(s) && s.location === 'chiyuan') { b.kindle = true; say(s, 'And the earth\'s fire, let in a breath at a time, catches under your ribs.', 'warm'); }
        after(s, poolOf(s), 0.3);
      } },
    { id: 'bodygrind', style: 'withdraw', text: 'Grind at the wall in your body for a whole year', show: s => has(s) && atBodyWall(s) && (bodyOf(s)!.forge || 0) < 4,
      hint: 'Slow. A year of the same pain wears a wall down too, sometimes.', run: s => {
        pass(s, 12); if (s.dead) return;
        const b = bodyOf(s)!;
        if (chance(s, 0.3 + s.char.stats.constitution / 400)) { b.forge = (b.forge || 0) + 1; say(s, 'A year of the same blows in the same places. Somewhere in the second winter, the wall in you gives a little, like a post that has been hit long enough.', 'warm'); }
        else say(s, 'A year of the same blows in the same places. The wall does not notice.');
        after(s, poolOf(s), 0.4);
      } },
    { id: 'bodybreak', style: 'special', text: 'Break the wall in your body', show: s => has(s) && atBodyWall(s), hint: 'If it does not break, you will.', run: s => goto(s, 'body.ready') },
    // where body methods are found
    { id: 'boxerteach', style: 'force', text: s => `Ask ${nameOf(s, 'boxer', 'Iron Arm Gao')} to teach you his Iron Shirt properly (40 copper)`, show: s => ['county', 'village'].includes(s.location) && knows(s, 'people.boxer') && !!s.npcs.boxer?.alive && better(s, 'ironShirt'),
      req: s => (s.char.coins < 40 ? 'Requires: 40 copper' : null), hint: 'Mortal tempering. It goes as far as skin and flesh.',
      run: s => { coins(s, -40); learnBody(s, 'ironShirt', `${nameOf(s, 'boxer', 'Iron Arm Gao')} looks at you for a long time. "The stone stayed dark for me too," he says. "Forty copper, and you do what I say."`); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0); } },
    // more ways in close to home (update 050): a hunter's legs, a militia's drill, a book from the capital
    { id: 'hilllegs', style: 'force', text: s => `Ask ${nameOf(s, 'shan', 'Old Shan')} how hunters harden their bodies`, show: s => s.location === 'village' && rankOf(s, 'hunter') >= 1 && !!s.npcs.shan?.alive && better(s, 'hillLegs'),
      hint: 'He has carried deer down from the ridges for fifty years.', run: s => { learnBody(s, 'hillLegs', `${nameOf(s, 'shan', 'Old Shan')} looks at you for a long time. Then he hands you the deer.`); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0); } },
    { id: 'militia', style: 'force', text: 'Sign on at the county militia\'s drill yard (20 copper)', show: s => s.location === 'county' && age(s) >= 16 && !s.sect && better(s, 'militiaDrill'),
      req: s => (s.char.coins < 20 ? 'Requires: 20 copper' : null), hint: 'The sergeant does not care what the stone said. He cares whether you can stand in a line.',
      run: s => { coins(s, -20); learnBody(s, 'militiaDrill', 'The sergeant takes your coins, looks at your hands, and puts a stone the size of a pig in front of you.'); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0); } },
    { id: 'hammerbook', style: 'bargain', text: 'Buy a tempering book from a bookstall by the examination halls (120 copper)', show: s => s.location === 'capital' && better(s, 'hammerBook'),
      req: s => (s.char.coins < 120 ? 'Requires: 120 copper' : null), hint: 'Greasy, thin, and, the seller swears, complete.',
      run: s => { coins(s, -120); learnBody(s, 'hammerBook', 'The seller wraps it in an old exam paper, as if it were something to be ashamed of.'); after(s, poolOf(s), 0); } },
    { id: 'marshhide', style: 'bargain', text: 'Buy a copy of Iron-Hide Tempering from a slip-stall (30 copper)', show: s => s.location === 'blackmarsh' && better(s, 'marshHide'),
      req: s => (s.char.coins < 30 ? 'Requires: 30 copper' : null), hint: 'Badly copied. Body tempering, for those without a root.',
      run: s => { coins(s, -30); learnBody(s, 'marshHide', 'The stall-keeper does not even look up. "For the dark-stone ones," he says. "Half of them die of it. The other half you do not want to meet."'); after(s, poolOf(s), 0); } },
    { id: 'bellbody', style: 'mercy', text: 'Ask the monks to teach you the Bronze Bell Body', show: s => s.location === 'hollowbell' && better(s, 'bellBody'),
      hint: 'The temple keeps it for those the stone ignored.',
      run: s => { learnBody(s, 'bellBody', 'An old monk takes you down to the deep bell, and stands you under it, and nods to the boy with the beam.'); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0); } },
    { id: 'titan', style: 'force', text: 'Search the giant\'s bones for the marrow still alive in them', show: s => s.location === 'tomb' && bodyLevel(s) >= 26 && better(s, 'titanBlood'),
      hint: 'Some bodies cannot hold it.', run: s => {
        pass(s, 6); if (s.dead) return;
        if (!check(s, stat(s, 'constitution') + bodyLevel(s), 75)) { s.char.health = Math.max(1, Math.round(s.char.health * 0.4)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 12); say(s, 'You find it, inside a thigh-bone the length of a boat: marrow that is still, faintly, warm. You take it in, and your body throws it out again through every pore. A year of lying still. It is still there, in the bone, waiting for a body that can hold it.', 'death'); after(s, poolOf(s), 0); return; }
        learnBody(s, 'titanBlood', 'Six months among the bones. Then a thigh-bone the length of a boat, and inside it, marrow that is still, faintly, warm. You take it into you. For a month you burn. Then you do not.');
        after(s, poolOf(s), 0);
      } },
    { id: 'unbroken', style: 'bargain', text: s => `Buy the forge-smiths' Mercury Blood method (300 ${stonesWord(s)})`, show: s => s.location === 'chiyuan' && better(s, 'unbroken') && (bodyOf(s)?.level || 0) >= 16,
      req: s => (s.char.stones < 300 ? 'Requires: 300' : null), hint: 'They sell it only to bodies whose furnaces are already lit.',
      run: s => { s.char.stones -= 300; learnBody(s, 'unbroken', 'The smith-master tests your forearm with a hammer before he takes your stones. He seems pleased by the sound.'); after(s, poolOf(s), 0); } },
  ];
}

defineScene({
  id: 'body.ready',
  enter: s => {
    const b = bodyOf(s)!, f = b.forge || 0;
    const next = bodyRealmOf(b.level + 1), door = next && next !== bodyRealmOf(b.level);
    say(s, door ? `You stand at the end of ${bodyRealmOf(b.level)!.name}. Beyond it is ${next!.name}, and it is a door, not a wall.` : `You stand at the edge of ${bodyName(b.level).split(',')[0]} and feel for what comes after.`);
    if (b.level === 15) say(s, b.kindle ? 'Something under your ribs is already burning. It is waiting to be let in.' : 'The blood is changed, and it is cold. To light the first furnace you need a fire from outside: the heart-blood of a great beast, killed with your own hands, or the earth\'s own fire where it comes up through the rock.', 'sys');
    if (b.level === 25) say(s, 'You know, the way animals know weather, that if you go through this one the sky will notice.', 'sys');
    if (b.level === 35) say(s, 'Past the blood is the marrow, and nothing reaches the marrow but pressure: years of it, and something older than you to show it the way.', 'sys');
    say(s, f === 0 ? 'Nothing has forged it. It is smooth and it is very thick.' : f === 1 ? 'Something has forged it once. It is thinner.' : 'It has been forged and forged again. It is ready, or nearly.');
    const p = breakBodyChance(s);
    say(s, `${p < 0.15 ? 'It feels like breaking your own back on purpose.' : p < 0.4 ? 'You are not sure your body will hold.' : p < 0.65 ? 'There is a give in it. Somewhere.' : 'It is already cracking. You can feel it when you walk.'} ${chanceLine(p)}`, 'sys');
  },
  choices: () => [
    { id: 'go', style: 'force', text: 'Break it. Now.', req: s => (needsKindling(s) ? 'Requires: a fire to light the first furnace' : null), hint: s => chanceLine(breakBodyChance(s)), run: s => { breakBody(s); if (s.dead) return; after(s, poolOf(s), 0.15); } },
    { id: 'wait', style: 'withdraw', text: 'Not yet', hint: 'A hard fight won, or a cruel place endured, forges it.', run: s => { say(s, 'Not yet.'); after(s, poolOf(s), 0); } },
  ],
});

// ---------- improving a root (rare): none → five → four → three → dual. Heaven decides the rest. ----------
const LADDER: RootKind[] = ['none', 'five', 'four', 'three', 'dual'];
export function improveRoot(s: GameState, line: string) {
  const r = s.char.roots, i = LADDER.indexOf(r.kind);
  if (i < 0 || i >= LADDER.length - 1) { for (const e of Object.keys(r.purity) as Element[]) r.purity[e] = Math.min(100, (r.purity[e] || 0) + 8); say(s, `${line} It does not change what you are. It makes it clearer.`, 'warm'); return; }
  const next = LADDER[i + 1];
  if (r.kind === 'none') { r.purity = {}; for (const e of ELEMENTS) r.purity[e] = randInt(s, 6, 14); }
  else { const els = (Object.keys(r.purity) as Element[]).sort((a, b) => (r.purity[a] || 0) - (r.purity[b] || 0)); delete r.purity[els[0]]; for (const e of els.slice(1)) r.purity[e] = Math.min(100, (r.purity[e] || 0) + 8); }
  const wasNone = r.kind === 'none';
  r.kind = next; s.flags.rootWashed = true;
  say(s, line, 'warm');
  say(s, r.kind === 'five' ? 'For the first time in your life, when you breathe, something cold answers.' : 'When you breathe now, the cold comes in cleaner, and more of it stays.', 'sys');
  chronicle(s, r.kind === 'five' ? 'Something in my bones woke. The stone would not stay dark now.' : 'My root was washed clearer.');
  // what to do with it (update 048): a root is no use without someone to show you how to breathe
  if (wasNone) say(s, 'The stone would not stay dark now. But a root is no use without someone to show you how to breathe. The buyers with the red-wheeled carriage still come through the villages every few years, a copper a touch. And the mountain people take servants in Qingli when they are short of backs, from anyone young enough.', 'warm');
  else if (!s.char.manual) say(s, 'Whatever the stone said before, it would say something better now. Someone would have to teach you to use it.', 'warm');
}
const weak = (s: GameState) => ['none', 'five', 'four'].includes(s.char.roots.kind);
const age = (s: GameState) => s.char.ageMonths / 12;

// ---------- the fortunes (pool 'fortune', rolled in flow.after) ----------
const ROADS = ['village', 'county', 'riverfork', 'capital', 'blackmarsh', 'sunfall', 'moling', 'heng'];
defineEvent({ id: 'fBoneHermit', scene: 'f.hermit', pool: 'fortune', weight: 3, once: true, cond: s => ROADS.includes(s.location) && age(s) >= 12 && age(s) <= 45 && (weak(s) || !s.char.manual) && better(s, 'boneForge') });
defineScene({
  id: 'f.hermit',
  enter: s => say(s, 'By the road, an old man is breaking stones. Not with a hammer: with the side of his forearm, one blow each, the way you would crack walnuts. A pile of gravel the height of a man stands beside him. He does not look up.'),
  choices: () => [
    { id: 'carry', style: 'mercy', text: 'Carry the gravel for him, without being asked', hint: 'A season of it, perhaps.', run: s => {
      pass(s, 3); if (s.dead) return;
      say(s, 'Three months. He never thanks you. On the last day he hits you across the shins with his stick, hard, and watches what you do. You do not fall down.');
      learnBody(s, 'boneForge', '"Good," he says. "The bones are stupid. They have to be taught." Then he teaches you.');
      after(s, poolOf(s), 0);
    } },
    { id: 'ask', style: 'plain', text: 'Ask him how he does it', run: s => { say(s, '"Every day for sixty years," he says, and breaks another stone. That is all he says.'); after(s, poolOf(s), 0); } },
    { id: 'go', style: 'withdraw', text: 'Walk on', run: s => after(s, poolOf(s), 0) },
  ],
});

const WILD = ['thunder', 'frost', 'kuquan', 'isles', 'north', 'hills'];
// ---------- a lead near home (update 048): every child the stone passed over gets at least one real chance ----------
defineEvent({ id: 'fSpringLead', scene: 'f.lead', pool: 'village', weight: 2, once: true, cond: s => weak(s) && !!s.char.rootTested && age(s) >= 14 && age(s) <= 40 && !s.flags.springFound });
defineScene({
  id: 'f.lead',
  enter: s => say(s, 'The old herb-woman who sells dried roots by the dike watches you for a long time, the way she watches weather. "You touched the stone," she says. "I saw your face after. Mine was the same, sixty years ago." She spits. "There is water in the marsh hills that the deer will not drink. My brother went in it. He came out different. He also came out with no skin on his back."'),
  choices: () => [
    { id: 'ask', style: 'mercy', text: 'Ask her where', run: s => { s.flags.springLead = 1; say(s, '"Up past the last dike, where the reeds turn to rock. Follow the place where nothing grows." She will not say more. "If it was easy to find, there would be a road to it."'); chronicle(s, 'An old herb-woman spoke of a spring in the marsh hills.'); after(s, 'village', 0); } },
    { id: 'pay', style: 'bargain', text: 'Pay her to draw you the way (5 copper)', req: s => (s.char.coins < 5 ? 'Requires: 5 copper' : null), run: s => { coins(s, -5); s.flags.springLead = 2; say(s, 'She draws it in the mud with a stick: the last dike, the split rock, the gully where the bones are. "Go in spring," she says. "In winter the hills kill people for less."'); chronicle(s, 'An old herb-woman drew the way to a spring in the marsh hills.'); after(s, 'village', 0); } },
    { id: 'go', style: 'withdraw', text: 'Thank her and walk on', run: s => after(s, 'village', 0) },
  ],
});
export const springHuntAction: ChoiceDef = {
  id: 'springhunt', style: 'force', text: 'Go up into the marsh hills to look for the spring (a season)', show: s => ['village', 'county'].includes(s.location) && !!s.flags.springLead && !s.flags.springFound,
  hint: s => (s.flags.springLead === 2 ? 'You have her map. The hills are still the hills.' : 'No map. Only "where nothing grows".'), run: s => {
    pass(s, 3); if (s.dead) return;
    if (chance(s, s.flags.springLead === 2 ? 0.2 : 0.35)) { if (hurt(s, randInt(s, 8, 16), 'Lost in the marsh hills')) return; say(s, pick(s, ['A rock gives under your foot on the second day. You spend the rest of the season getting home.', 'Something in the reeds follows you for three nights. On the fourth it stops following and comes closer. You get away. Mostly.'])); after(s, 'village', 0); return; }
    if (!chance(s, s.flags.springLead === 2 ? 0.6 : 0.35)) { say(s, 'You find rocks, and reeds, and more rocks. Everything grows. You come home thinner.'); after(s, 'village', 0); return; }
    s.flags.springFound = true; say(s, 'On the last day, past a split rock, the reeds stop. So does everything else.'); goto(s, 'f.spring');
  },
};
defineEvent({ id: 'fMarrowSpring', scene: 'f.spring', pool: 'fortune', weight: 2, once: true, cond: s => WILD.includes(s.location) && weak(s) });
defineScene({
  id: 'f.spring',
  enter: s => say(s, 'Between two rocks, a spring that steams in the cold. The water is milky, and smells of iron and of something sweet underneath. Nothing grows around it. Animal bones lie at the bottom, very white, very clean.'),
  choices: () => [
    { id: 'bathe', style: 'force', text: 'Get in', hint: 'Constitution. It may wash you, or strip you.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'constitution') + stat(s, 'daoHeart') / 2, 60)) improveRoot(s, 'It burns all the way to the marrow. You do not get out. When at last you do, something that was asleep in your bones is awake.');
      else { s.char.health = Math.max(1, s.char.health - Math.round(s.char.maxHealth * 0.3)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 3); say(s, 'It burns, and keeps burning, and you get out before it finishes whatever it was doing. Your skin peels for a month. Nothing else changes.', 'death'); }
      after(s, poolOf(s), 0);
    } },
    { id: 'go', style: 'withdraw', text: 'Leave it. The bones are clean for a reason.', run: s => after(s, poolOf(s), 0) },
  ],
});

defineEvent({ id: 'fWashPill', scene: 'f.pill', pool: 'fortune', weight: 2, once: true, cond: s => ['riverfork', 'heng', 'blackmarsh', 'moling', 'sunfall'].includes(s.location) && weak(s) && age(s) >= 14 });
defineScene({
  id: 'f.pill',
  enter: s => say(s, 'A man in a good robe lies in the ditch, run through, still breathing. In his hand, shut tight, a small jade box. When he sees you he laughs, and blood comes out with the laugh. "Root-washing," he says. "Paid three hundred stones. Never got to swallow it."'),
  choices: () => [
    { id: 'stay', style: 'mercy', text: 'Stay with him until it is over', run: s => {
      pass(s, 0); s.char.karma = Math.max(0, s.char.karma - 0.5);
      say(s, 'It does not take long. Before the end he opens his hand. "You," he says. "Someone should."');
      improveRoot(s, 'The pill goes down like cold fire, and spreads, and for a night you dream of rivers being dug.');
      after(s, poolOf(s), 0);
    } },
    { id: 'take', style: 'ruthless', text: 'Take the box out of his hand', run: s => {
      s.char.karma += 1;
      say(s, 'His fingers are strong for a dying man. Then they are not.');
      improveRoot(s, 'The pill goes down like cold fire. You try not to think about the hand.');
      after(s, poolOf(s), 0);
    } },
    { id: 'go', style: 'withdraw', text: 'Walk on. Whoever did this is still near.', run: s => after(s, poolOf(s), 0) },
  ],
});

defineEvent({ id: 'fThunderHeart', scene: 'f.thunder', pool: 'fortune', weight: 2, once: true, cond: s => s.location === 'thunder' && s.char.roots.kind !== 'mutated' });
defineScene({
  id: 'f.thunder',
  enter: s => say(s, 'A tree on the ridge has been struck so many times it is more glass than wood. At its heart, where the trunk split, something glows blue, and hums when you come near.'),
  choices: () => [
    { id: 'eat', style: 'force', text: 'Break it out and swallow it', hint: 'Thunder does not ask whether you are ready.', run: s => {
      if (s.char.roots.kind !== 'heavenly' && chance(s, 0.12)) {
        s.char.roots = { kind: 'mutated', purity: { thunder: randInt(s, 70, 90) } };
        say(s, 'Lightning goes through you from the inside. When you can see again, your hair is standing up and will not lie down. Something in your bones crackles when you breathe.', 'warm');
        chronicle(s, 'Swallowed a thunder-heart. My root is thunder now.');
      } else if (check(s, stat(s, 'constitution'), 55)) improveRoot(s, 'It goes through you like a storm through a house, and leaves the windows open.');
      else { s.char.health = Math.max(1, s.char.health - Math.round(s.char.maxHealth * 0.4)); say(s, 'It goes through you like a storm through a house, and takes the roof.', 'death'); }
      after(s, poolOf(s), 0);
    } },
    { id: 'go', style: 'withdraw', text: 'Leave it on the ridge', run: s => after(s, poolOf(s), 0) },
  ],
});

// a root-washing pill can also be bought, at a price that says what it is worth
export const rootPillAction: ChoiceDef = {
  id: 'rootpill', style: 'bargain', text: s => `Buy a Root-Washing Pill (500 ${stonesWord(s)})`, show: s => s.location === 'jiulu' && (s.flags.rootPills || 0) < 2 && s.char.roots.kind !== 'heavenly' && s.char.roots.kind !== 'mutated',
  req: s => (s.char.stones < 500 ? 'Requires: 500' : null), hint: 'It works twice in a life, they say. The third time it only washes your purse.',
  run: s => { s.char.stones -= 500; s.flags.rootPills = (s.flags.rootPills || 0) + 1; improveRoot(s, 'You swallow it in your rented room, and lie awake all night feeling something being scrubbed.'); after(s, poolOf(s), 0); },
};
