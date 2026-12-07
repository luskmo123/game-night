// What comes back. The Eye in the sky and the blood rain (WORLD_BIBLE §7.4); people who remember what you did
// (revenge chains and debts of gratitude, CLAUDE.md §8.2); and the stranger from a higher world (§2.3 rule 4).
import { knowsStones } from '../../engine/words';
import { shadowFollows } from './pets';
import { defineScene, check, bump, stat, hurt, living, npcDies, remember } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { addTaint, layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { learnHere, knowsTerm } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats, foundationStats, art } from '../../engine/combat';
import { due, layerNow, yearsSince } from '../../engine/enemies';
import { after, home } from './flow';
import { HERBS } from '../herbs';
import { faceOf } from '../portraits';

const pool = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const done = (s: GameState) => after(s, pool(s), 0);

// ---------- the Eye ----------
defineScene({
  id: 'eye.rain',
  enter: s => {
    say(s, 'THE BLOOD RAIN', 'head', 'bloodrain');
    say(s, 'It begins at noon. The sky does not darken; it goes red, the colour of a wound under water, and then it rains. The rain is warm. Where it touches the ground the grass goes grey. A dog in the lane begins to howl and keeps howling, and its howl changes, and it is not a dog any more.');
    say(s, 'Beyond the last houses the rain falls in a wall, and the wall does not move. Nobody is leaving. Nobody is coming.', 'death');
    learnHere(s, 'world.eye', 'experience');
  },
  choices: () => [
    { id: 'hide', style: 'withdraw', text: 'Shut yourself in and do not breathe more than you must', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'daoHeart') + stat(s, 'constitution') / 2, 60)) { say(s, 'Nine days. On the tenth the rain stops as if a hand had closed. You come out grey to the elbows and alive.'); addTaint(s, 10); }
      else { say(s, 'Nine days. Some time in the middle of them you stop being sure which thoughts are yours. On the tenth you come out, and people step back from you.', 'death'); addTaint(s, 25); bump(s, 'daoHeart', -3); }
      chronicle(s, 'Lived through the blood rain.'); done(s);
    } },
    { id: 'family', style: 'mercy', text: 'Go out into it to find your family', show: s => living(s, n => n.family && n.place === s.location).length > 0, hint: 'The rain touches everything it falls on.', run: s => {
      const fam = living(s, n => n.family && n.place === s.location);
      const n = pick(s, fam);
      if (check(s, stat(s, 'luck') + stat(s, 'constitution') / 2 + layerOf(s) * 2, 55)) { say(s, `You find ${n.name} under a cart, and drag ${n.sex === 'female' ? 'her' : 'him'} inside, and hold on for nine days. When it stops, you are both still yourselves. Mostly.`, 'warm'); remember(s, n, 'came for me in the blood rain', 40, 6); addTaint(s, 18); }
      else { say(s, `You find ${n.name}. ${n.sex === 'female' ? 'She' : 'He'} is standing in the lane with ${n.sex === 'female' ? 'her' : 'his'} face turned up to the rain, smiling, and does not know you. ${n.sex === 'female' ? 'She' : 'He'} walks into the wall of rain and does not come out.`, 'death'); npcDies(s, n, 'Walked into the blood rain'); addTaint(s, 22); }
      chronicle(s, 'Went out into the blood rain.'); if (hurt(s, 8, 'Taken by the blood rain')) return; done(s);
    } },
    { id: 'look', style: 'special', text: 'Go out and look up', hint: '"Don\'t look up too long."', run: s => {
      say(s, 'You look up. The sky is an eye, half-open, grey and enormous, and it is not looking at you. It is looking at the land, the way a farmer looks at a field after a hailstorm, deciding what to plough under. Then, for one moment, it looks at you.', 'death', 'eye');
      addTaint(s, 30); bump(s, 'sense', 4); learnHere(s, 'mystery.looked_back', 'experience');
      chronicle(s, 'Looked up into the Eye during the blood rain.'); done(s);
    } },
  ],
});
defineScene({
  id: 'eye.after',
  enter: s => {
    const r = s.world.eye!.region;
    say(s, r === 'hills' ? 'You come home to find the low hills grey. Not burned: grey, every leaf, every stone, as if drawn in ash. The people who stayed tell you about the red rain, nine days of it. They do not tell you who is missing. You count.' : 'The whole east end of the city is walled off with planks and grey rags. Behind the planks, things are moving that should not be. People tell you about the red rain, and the wall of water nobody could cross, and lower their voices.', 'death', 'greyzone');
    learnHere(s, 'world.eye', 'conversation', { npcId: 'eye:survivors' });
    for (const n of Object.values(s.npcs).filter(n => !n.alive && n.deathCause === 'Died in the blood rain' && n.met)) say(s, `${n.name} is dead. Died in the blood rain.`, 'death');
  },
  choices: () => [{ id: 'on', text: 'Go on', run: s => home(s) }],
});
// The grey hills: a forbidden zone at home. Richer herbs, stranger things.
defineEvent({ id: 'greyHerb', scene: 'eye.grey', pool: 'hills', weight: 4, cooldown: 6, cond: s => s.world.eye?.region === 'hills' });
defineScene({
  id: 'eye.grey',
  enter: s => say(s, 'You go further up than before, into the grey. The herbs here are wrong: too big, too pale, warm to the touch. Something has been eating the grey deer. Its tracks are not any shape you know.', 'narr', 'greyzone'),
  choices: () => [
    { id: 'pick', style: 'force', text: 'Dig the warm herbs, quickly', hint: 'They sell. They also stay in you.', run: s => {
      const h = pick(s, HERBS); const years = randInt(s, 60, 200);
      s.char.herbs.push({ name: `grey ${h.name}`, years, value: Math.round(h.value * (2 + years / 20)) }); addTaint(s, 4);
      say(s, `A grey ${h.name}, ${years} years old by the rings, though it cannot be. It is warm in your hand like something alive.`);
      if (chance(s, 0.35)) { say(s, 'The thing that eats the deer finds you.'); startFight(s, 'greyBeast'); return; }
      done(s);
    } },
    { id: 'back', style: 'withdraw', text: 'Go back down while you can', run: s => { say(s, 'You go back down. Something watches you go.'); done(s); } },
  ],
});
defineFoe({
  id: 'greyBeast', name: 'the thing in the grey', kind: 'beast', power: 80, hp: 70, speed: 60, lethal: true, human: false, fleesAt: 0.2,
  trick: 'Throw the warm herbs away from you', deathCause: 'Eaten in the grey hills', img: 'greyzone',
  hits: ['It was a deer once. It has more teeth than a deer.', 'It hits you with something that is not a hoof.', 'It screams with a voice it stole.'],
  misses: ['It lunges at your shadow.', 'It stops to sniff the air, as if remembering something.'],
  end: (s, how) => {
    if (how === 'won') { say(s, 'It dies slowly, and as it dies it looks more like a deer again.'); chronicle(s, 'Killed something that lived in the grey hills.'); shadowFollows(s); }
    else if (how === 'foeFled') say(s, 'It goes back into the grey.');
    else say(s, 'You run down out of the grey and do not stop.');
    done(s);
  },
});

// ---------- people who remember ----------
defineEvent({ id: 'rvWarn', scene: 'rv.warn', pool: 'fate', weight: 4, cooldown: 12, cond: s => !!due(s, true, 3, false) });
defineScene({
  id: 'rv.warn',
  enter: s => {
    const e = due(s, true, 3, false)!; e.warned = true; s.scene.data = { id: e.id };
    say(s, pick(s, [
      `A pedlar tells you, as if it were nothing: a stranger has been asking about you in three towns. Someone who says ${e.why}.`,
      `An old woman at the well says a hard-faced traveller asked her your name and where you sleep. "${e.name}," the traveller called themselves.`,
      `You find a mark cut into your door in the night: a single stroke, like the first stroke of a name. You know which name.`,
    ]), 'narr', 'warning');
  },
  choices: () => [
    { id: 'ready', style: 'observe', text: 'Sleep lightly from now on', run: s => { say(s, 'You sleep with your back to the wall. It may be months. It may be years. You know now.'); done(s); } },
    { id: 'move', style: 'withdraw', text: 'Leave before they find you', show: s => !s.sect, run: s => {
      const e = s.enemies.find(x => x.id === s.scene.data?.id); if (e && chance(s, 0.5)) { e.since = s.t; e.warned = false; }
      say(s, 'You leave in the night with what you can carry. Maybe they lose the trail. Maybe they are patient.');
      s.location = s.location === 'riverfork' ? (s.world.villageBurned ? 'blackmarsh' : 'village') : 'riverfork'; pass(s, 1); if (s.dead) return; done(s);
    } },
  ],
});
defineEvent({ id: 'rvCome', scene: 'rv.come', pool: 'fate', weight: 5, cooldown: 12, cond: s => !!due(s, true, 4, true) });
defineScene({
  id: 'rv.come',
  enter: s => {
    const e = due(s, true, 4, true)!; s.scene.data = { id: e.id };
    const years = yearsSince(s, e);
    const who = s.npcs[e.id];
    if (who?.face) { const f = faceOf(s, who)!; say(s, `${who.name}`, 'portrait', f); who.seenFace = f; }
    say(s, `${e.name} is standing in the road ahead of you. ${years > 1 ? `${years} years. ` : ''}They do not hurry. "You don't remember me," ${e.name} says. "${cap(e.why)}. I remember."`, 'narr', 'revenge');
  },
  choices: () => [
    { id: 'fight', style: 'force', text: 'Face them', run: s => engage(s, 0) },
    { id: 'run', style: 'withdraw', text: 'Run, now, before it starts', run: s => engage(s, 1) },
    { id: 'pay', style: 'bargain', text: 'Offer everything you have to end it', run: s => {
      const e = s.enemies.find(x => x.id === s.scene.data?.id)!;
      if (check(s, stat(s, 'luck') + s.char.stones, 70)) { s.char.stones = 0; s.char.coins = 0; e.done = true; say(s, `${e.name} looks at it for a long time. "It isn't enough," they say. "It will have to be." They take it and go. You do not see them again.`); done(s); }
      else { say(s, `"I didn't come for money," ${e.name} says.`); engage(s, 0); }
    } },
    { id: 'hide', style: 'deceive', text: 'Fold your breath small and let them see a mortal', show: s => art(s, 'hide') > 0, run: s => {
      const e = s.enemies.find(x => x.id === s.scene.data?.id)!;
      if (chance(s, 0.65)) { say(s, `${e.name} looks straight at you and through you, frowns, and walks on. Somewhere behind you they ask a farmer the same question. The farmer has never heard of you.`); e.since = s.t; e.warned = false; done(s); }
      else { say(s, '"Clever," they say. "Not clever enough."'); engage(s, 0); }
    } },
  ],
});
function engage(s: GameState, firstRun: number) {
  const e = s.enemies.find(x => x.id === s.scene.data?.id)!;
  const l = layerNow(s, e);
  const st = l > 15 ? foundationStats(l - 16, 2) : cultivatorStats(l);
  startFight(s, 'avenger', { ...st, layer: l, name: e.name, data: { enemy: e.id, run: firstRun } });
}
defineFoe({
  id: 'avenger', name: 'the one who remembers', kind: 'cultivator', power: 80, hp: 70, speed: 60, lethal: true, human: true, talk: 'plead', fleesAt: 0.15,
  trick: 'Say the name of the one you killed, and watch them flinch', deathCause: 'Killed by someone who remembered',
  hits: ['They hit you with years of waiting.', 'Something they learned for this exact moment opens you up.', 'They are much better at this than they were.'],
  misses: ['You turn it aside.', 'Rage makes them careless, once.'],
  end: (s, how, data) => {
    const e = s.enemies.find(x => x.id === data.enemy);
    if (e && (how === 'killed' || how === 'won' || how === 'robbed' || how === 'spared')) { e.done = true; chronicle(s, `Settled things with ${e.name}.`); }
    if (how === 'spared') say(s, 'You leave them in the road. It may be over. It may only be paused.');
    if (how === 'fled' && e) { e.since = s.t; e.warned = false; say(s, 'You get away. They will look again. They are good at looking now.'); }
    if (how === 'talked' && e) { e.done = true; say(s, 'They take everything you have, and look at you kneeling, and that seems to be enough.'); }
    done(s);
  },
});
defineEvent({ id: 'rvGift', scene: 'rv.gift', pool: 'fate', weight: 4, cooldown: 24, cond: s => !!due(s, false, 3) });
defineScene({
  id: 'rv.gift',
  enter: s => {
    const e = due(s, false, 3)!; e.done = true; s.scene.data = { id: e.id };
    const l = layerNow(s, e);
    say(s, `A cloth bundle on your mat, tied with grass. Inside: ${l >= 14 ? 'a small jade box' : `a handful of ${knowsStones(s) ? 'spirit stones' : 'warm white stones'} and a pill in red wax paper`}, and a strip of paper with one line on it: "${cap(e.why)}. I have not forgotten." It is signed ${e.name}.`, 'warm');
    if (l >= 14 && s.char.realm === 'qi') s.char.pills.foundation = (s.char.pills.foundation || 0) + 1;
    else { s.char.stones += randInt(s, 5, 15); s.char.pills.vein = (s.char.pills.vein || 0) + 1; }
    chronicle(s, `Received a gift from ${e.name}, who had not forgotten.`);
  },
  choices: () => [{ id: 'keep', text: 'Keep it', run: s => done(s) }],
});

// ---------- the stranger from a higher world (random, once in a life) ----------
for (const p of ['village', 'riverfork', 'blackmarsh', 'capital', 'sect:coldpine', 'sect:crimson', 'sect:blacksilk']) {
  defineEvent({ id: `humble:${p}`, scene: 'hum.stranger', pool: p, weight: 0.6, once: true, cond: s => layerOf(s) >= 6 && !s.flags.humbled && ageYears(s) >= 20 });
}
defineScene({
  id: 'hum.stranger',
  enter: s => {
    s.flags.humbled = true;
    const who = inCore(s) || inFoundation(s) ? 'one of the oldest elders in the country, a man you once knelt to' : 'a sect elder, a man everyone you know kneels to';
    say(s, `A young man in plain travelling clothes stops at a noodle stall and asks the price. Behind him, ${who}, tells him to get out of the way. The young man looks up. That is all he does. The elder falls down dead in the street, and the young man pays for his noodles and eats them, slowly, and leaves.`, 'narr', 'heng');
    say(s, `"From a real country," somebody whispers later, when it is safe. "Out there, that one is nobody."`);
    learnHere(s, 'world.nation_tiers', 'observation'); learnHere(s, 'danger.realm_gap', 'observation');
    chronicle(s, 'Saw a nobody from a higher nation kill with a look.');
  },
  choices: () => [
    { id: 'kneel', style: 'withdraw', text: 'Kneel where you are until he is gone', run: s => { say(s, 'You kneel in the street with everyone else. He never looks at any of you. That is the worst of it.'); bump(s, 'daoHeart', -1); done(s); } },
    { id: 'watch', style: 'observe', text: 'Watch him, carefully, to remember', run: s => { say(s, `You watch him the whole time. Afterwards you cannot remember his face. You remember his ${knowsTerm(s, 'qi') ? 'qi' : 'presence'}: like standing next to the sea.`); bump(s, 'sense', 2); bump(s, 'daoHeart', 2); done(s); } },
  ],
});

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
