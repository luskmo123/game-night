// THE WALLS. Sitting fills you to a wall. Only a push breaks it, and a push only works if something
// has cracked the wall first: a fight you barely lived through, a death, a thing you finally understood.
// Insight events (pool 'insight') happen only while you stand at a wall, and each place has its own.
import { defineScene, goto, check, bump, remember, stat, living, type ChoiceDef, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { cultivate, seclude, atWall, atPeak, crack, push, breakChance, feel, feelDoor, layerOf, establish, establishChance, canEstablish } from '../../engine/cultivation';
import { extraBreath } from './foundation';
import { learnHere, isConfirmed, knowsTerm } from '../../engine/knowledge';
import { PILLS } from '../pills';
import { after, home } from './flow';

const cold = (s: GameState) => (knowsTerm(s, 'qi') ? 'qi' : 'the cold');
const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
export const pillName = (s: GameState, id: string) => (isConfirmed(s, PILLS[id].know) ? PILLS[id].name : PILLS[id].unknown);

/** Sit for a season, close the door for a year, or push against the wall. Every place that lets you breathe uses these. */
export function breathActions(flavor: string[], hint = 'Three months. Nothing else gets done.'): ChoiceDef[] {
  const can = (s: GameState) => !!s.char.manual && s.char.roots.kind !== 'none';
  return [
    { id: 'cultivate', text: s => isConfirmed(s, 'cult.qi') ? `Sit and breathe ${cold(s)} in (a season)` : 'Sit and breathe the way you were shown (a season)',
      show: can, hint, run: s => { say(s, pick(s, flavor)); cultivate(s, 3); if (s.dead) return; after(s, poolOf(s), 0.35); } },
    { id: 'seclude', style: 'withdraw', text: 'Close the door and breathe for a whole year',
      show: s => can(s) && isConfirmed(s, 'cult.qi') && !atWall(s) && !atPeak(s), hint: 'A year. The world goes on without you, and does not wait.',
      run: s => { say(s, 'You close the door. You eat what is pushed under it. The seasons are a change in the light.'); seclude(s, 12); if (s.dead) return; after(s, poolOf(s), 0.5); } },
    { id: 'push', style: 'special', text: 'Push against the wall inside you',
      show: s => can(s) && atWall(s) && isConfirmed(s, 'cult.bottleneck'), hint: 'If it does not break, something else will.',
      run: s => goto(s, 'wall.ready') },
    ...extraBreath(),
  ];
}

// ---------- the door: Foundation ----------
defineScene({
  id: 'fd.ready',
  enter: s => {
    say(s, 'You set the jade box on the floor in front of you and do not open it for a long time.');
    say(s, layerOf(s) >= 15 ? 'Fifteen layers, full to the brim. If anyone was ever ready, you are.' : layerOf(s) === 14 ? 'Fourteen layers. One short of full. Most people try at thirteen.' : 'Thirteen layers. Most people try at thirteen, and most of them fail.');
    say(s, feelDoor(s, establishChance(s)), 'sys');
  },
  choices: () => [
    { id: 'go', style: 'force', text: 'Open the box and swallow it', run: s => beginFoundation(s) },
    { id: 'wait', style: 'withdraw', text: 'Close the box. Not yet.', hint: canEstablishHint, run: s => { say(s, 'You put the box back in your sleeve. Your hands are shaking.'); home(s); } },
  ],
});
const canEstablishHint = 'Another layer would mean another fire. If you live long enough to fill it.';
function beginFoundation(s: GameState) {
  const r = regret(s);
  if (r && !s.flags[`demon:found:${r.key}`]) { goto(s, 'wall.demon', { found: true, key: r.key }); return; }
  finishFoundation(s, 0);
}
function finishFoundation(s: GameState, demon: number) {
  if (!canEstablish(s)) { home(s); return; }
  const res = establish(s, demon);
  if (s.dead) return;
  if (res === 'established' && s.sect) {
    const rank = ({ coldpine: 'inner disciple', crimson: 'furnace hall disciple', hollowbell: 'bell keeper', blacksilk: 'house hand' } as Record<string, string>)[s.sect.id] || 'inner disciple';
    s.sect.rank = rank;
    if (s.sect.id === 'crimson') { s.sect.debt = Math.floor(s.sect.debt / 2); say(s, `${nameOf(s, 'mao', 'Old Mao')} crosses out half your debt himself. "An investment that matured," he says. The other half stays.`); }
    else say(s, 'By evening everyone who used to step over you steps around you. Nobody says anything. They do not need to.');
    chronicle(s, `Became a ${rank}.`);
  }
  after(s, poolOf(s), 0.1);
}

// ---------- the push ----------
defineScene({
  id: 'wall.ready',
  enter: s => {
    say(s, `You sit and turn your attention inward, to the place where ${cold(s)} stops.`);
    const cracks = s.char.cracks;
    say(s, cracks === 0 ? 'Nothing has touched this wall. It is smooth, and it is yours, and it is very high.' : cracks === 1 ? 'There is one seam in it, thin as a hair.' : cracks === 2 ? 'There are seams in it now, crossing each other.' : 'It is crazed all over with seams, like old porcelain.');
    say(s, feel(s, breakChance(s)), 'sys');
  },
  choices: () => [
    { id: 'push', style: 'force', text: 'Push. Now.', run: s => begin(s, false) },
    { id: 'pill', style: 'special', text: s => `Swallow ${isConfirmed(s, PILLS.vein.know) ? `the ${PILLS.vein.name}` : 'the pill in red wax paper'} first, then push`, show: s => (s.char.pills.vein || 0) > 0,
      hint: 'Poison now, a harder push.', run: s => begin(s, true) },
    { id: 'wait', style: 'withdraw', text: 'Not yet', hint: 'The wall will still be there. So will you, for now.', run: s => { say(s, 'You open your eyes. Not yet.'); home(s); } },
  ],
});

/** What a heart demon can be made of: the things this life did and did not do. */
export function regret(s: GameState): { text: string; key: string } | null {
  const away = s.sect?.joinedT ?? Infinity;
  const lost = Object.values(s.npcs).find(n => n.family && !n.alive && (n.deathT || 0) > away);
  if (lost) return { key: `lost:${lost.id}`, text: `${lost.name} is sitting in front of the wall. ${lost.sex === 'female' ? 'She' : 'He'} looks the way ${lost.sex === 'female' ? 'she' : 'he'} looked the morning you left. "You said you would come back," ${lost.sex === 'female' ? 'she' : 'he'} says. "Where were you?"` };
  const betrayed = s.chronicle.find(e => /Betrayed|Gave up .* name/.test(e.text));
  if (betrayed) return { key: 'betrayal', text: 'Someone is sitting in front of the wall with their back to you. You know the back. When they turn around, they have your face, and they say his name.' };
  if (s.char.karma >= 2) return { key: 'blood', text: 'In front of the wall, in rows, kneeling, are the ones you have killed or let die. None of them speak. All of them are looking at you.' };
  const left = living(s, n => n.family && n.place !== s.location && n.opinion < 20);
  if (left.length) return { key: 'left', text: `${left[0].name} is sitting in front of the wall, older than you remember. ${left[0].sex === 'female' ? 'She' : 'He'} does not say anything. ${left[0].sex === 'female' ? 'She' : 'He'} does not need to.` };
  return null;
}
function begin(s: GameState, pill: boolean) {
  const r = layerOf(s) >= 6 ? regret(s) : null;
  if (r && !s.flags[`demon:${layerOf(s)}:${r.key}`]) { goto(s, 'wall.demon', { pill, key: r.key }); return; }
  finishPush(s, pill, 0);
}
function finishPush(s: GameState, pill: boolean, demon: number) {
  const res = push(s, { pill, demon });
  if (s.dead) return;
  if (res === 'broke') bump(s, 'daoHeart', 1);
  after(s, poolOf(s), 0.15);
}

const resolve = (s: GameState, d: Record<string, any>, demon: number) => (d.found ? finishFoundation(s, demon) : finishPush(s, !!d.pill, demon));
defineScene({
  id: 'wall.demon',
  enter: s => {
    const r = regret(s);
    say(s, s.scene.data?.found ? 'You reach for the door, and something is standing in front of it.' : 'You push, and the wall is not where it should be. Something is standing in front of it.', 'head', 'demon');
    say(s, r ? r.text : 'A shape you almost know. It waits.');
    learnHere(s, 'cult.heart_demon', 'experience');
  },
  choices: () => [
    { id: 'face', style: 'mercy', text: 'Look at it. Do not look away.', hint: 'If you cannot bear it, it will stay.', run: s => {
      const d = s.scene.data || {};
      s.flags[`demon:${layerOf(s)}:${d.key}`] = true;
      if (d.found) s.flags[`demon:found:${d.key}`] = true;
      if (check(s, stat(s, 'daoHeart'), 55)) { say(s, 'You look. It hurts the way pressing a bruise hurts. After a long time it is only a memory again, and you can carry it. The way is right behind it.', 'warm'); bump(s, 'daoHeart', 3); resolve(s, d, 0.1); }
      else { say(s, 'You look, and it looks back, and you are the one who looks away. It follows you in.'); bump(s, 'daoHeart', -2); resolve(s, d, -0.15); }
    } },
    { id: 'through', style: 'force', text: 'Push straight through it', hint: 'It is only in your head. Probably.', run: s => {
      const d = s.scene.data || {};
      say(s, 'You push through it as if it were smoke. It is not smoke.'); bump(s, 'daoHeart', -1); resolve(s, d, -0.06);
    } },
    { id: 'stop', style: 'withdraw', text: 'Open your eyes and stop', run: s => { say(s, 'You open your eyes. Your face is wet. The wall will wait. So will it.'); pass(s, 1); if (s.dead) return; home(s); } },
  ],
});

// ---------- insight: what cracks a wall ----------
const sit = (s: GameState) => after(s, poolOf(s), 0);
const atWallIn = (...places: string[]) => (s: GameState) => atWall(s) && places.includes(s.location);
function contemplate(s: GameState, ok: string, fail: string, hard = 55, k: 'comprehension' | 'sense' | 'daoHeart' = 'comprehension') {
  if (check(s, stat(s, k) + s.char.cracks * -5, hard)) crack(s, ok);
  else say(s, fail);
}

defineEvent({ id: 'insPine', scene: 'ins.pine', pool: 'insight', weight: 3, cooldown: 18, cond: atWallIn('coldpine') });
defineScene({
  id: 'ins.pine',
  enter: s => say(s, 'Snow all night. In the morning the black pines below the ledge are bent under it. You watch one branch bend lower, and lower, until you are sure it will break. It does not break. It tips, and the snow slides off, and it springs back.', 'narr', 'pinesnow'),
  choices: () => [
    { id: 'watch', style: 'observe', text: 'Sit in the snow and watch the pines until dark', hint: 'Cold. A whole day.', run: s => { pass(s, 1); if (s.dead) return; contemplate(s, 'Somewhere around dusk you understand that the branch never fought the snow. Something in the wall inside you shifts, very slightly, the way snow shifts before it slides.', 'By dark you are only cold. The branch was only a branch.'); sit(s); } },
    { id: 'work', text: 'Go back to work', run: s => { say(s, 'The stairs do not sweep themselves.'); sit(s); } },
  ],
});

defineEvent({ id: 'insLu', scene: 'ins.lu', pool: 'insight', weight: 4, once: true, cond: s => atWall(s) && s.location === 'coldpine' && !!s.npcs.lu?.alive && s.npcs.lu.place === 'coldpine' && s.npcs.lu.opinion >= 20 });
defineScene({
  id: 'ins.lu',
  enter: s => { const lu = s.npcs.lu; say(s, `${lu.name} sees it on your face before you say anything. "The wall," he says. He sits down beside you on the ledge, slowly, like an old man. "Twenty years I have sat in front of mine. Let me tell you everything I did wrong. It might save you ten of them."`, 'warm'); },
  choices: () => [
    { id: 'listen', style: 'mercy', text: 'Listen to all of it', run: s => {
      const lu = s.npcs.lu;
      say(s, `He talks until the moon is down. About pushing too early. About pushing out of fear. About the year he pushed because a junior passed him, and what it tore. "The wall is not in front of you," he says at the end. "It is the shape of you. Find out what shape you are."`, 'warm');
      learnHere(s, 'cult.wall_insight', 'conversation', { npcId: 'lu', trusted: true });
      crack(s, 'You do not understand him. But the next time you sit, the wall is not quite where it was.');
      remember(s, lu, 'told me about the wall', 10); pass(s, 1); if (s.dead) return; sit(s);
    } },
    { id: 'no', style: 'withdraw', text: '"I will find my own way, senior brother."', run: s => { say(s, `${s.npcs.lu.name} nods. "Everyone does," he says. "That is why everyone takes so long."`); remember(s, s.npcs.lu, 'did not want my help', -5); sit(s); } },
  ],
});

defineEvent({ id: 'insFurnace', scene: 'ins.furnace', pool: 'insight', weight: 3, cooldown: 18, cond: atWallIn('crimson') });
defineScene({
  id: 'ins.furnace',
  enter: s => say(s, `A batch is going wrong in the great furnace. ${s.npcs.yan?.name || 'The furnace master'} does not add fire. She takes fire away, almost all of it, until the furnace is nearly dark, and waits. Then she gives it back all at once, and the whole hall shakes, and the pills inside come out perfect.`),
  choices: () => [
    { id: 'think', style: 'observe', text: 'Stay after the others and think about what you saw', run: s => { pass(s, 1); if (s.dead) return; contemplate(s, 'Starve it, then feed it. You stop breathing in for a whole night, and then you breathe in once, and the wall inside you rings like the furnace lid.', 'You think until your head aches. Fire is fire. You are not a furnace.'); sit(s); } },
    { id: 'ask', style: 'bargain', text: 'Ask her how she knew when (it will be billed)', run: s => {
      s.sect && (s.sect.debt += 10);
      say(s, `"When it is almost too late," she says. "Never before." ${nameOf(s, 'mao', 'Old Mao')} writes ten taels for the answer.`);
      contemplate(s, 'Almost too late. You think you know what she means. You think it means you.', 'You do not see how it helps.', 50);
      sit(s);
    } },
  ],
});

defineEvent({ id: 'insBell', scene: 'ins.bell', pool: 'insight', weight: 3, cooldown: 18, cond: atWallIn('hollowbell') });
defineScene({
  id: 'ins.bell',
  enter: s => say(s, 'Two bells ring, one far, one near, and between them there is a silence. Tonight the silence is longer than it should be. You can hear things in it.'),
  choices: () => [
    { id: 'listen', style: 'observe', text: 'Listen into the silence', run: s => { pass(s, 1); if (s.dead) return; contemplate(s, 'In the silence, for a moment, you hear your own wall. It has a sound. Anything with a sound can be broken.', 'Only the gorge, and the wind, and someone weeping in the lower hall.', 55, 'sense'); sit(s); } },
    { id: 'sleep', text: 'Pull the blanket over your head', run: s => { say(s, 'You sleep badly. Everyone does here.'); sit(s); } },
  ],
});
/** Hollow Bell has no pills. It has Sister Wu, and the deep bell, and a price. */
export const bellHelp: ChoiceDef = {
  id: 'wallhelp', style: 'special', text: s => `Ask ${s.npcs.wu?.name || 'the nun'} to help you with the wall`, show: s => atWall(s) && isConfirmed(s, 'cult.bottleneck') && !!s.npcs.wu?.alive && s.char.cracks < 4,
  hint: 'The bell helps everyone. The bell is never paid in coin.', run: s => goto(s, 'hb.wallhelp'),
};
defineScene({
  id: 'hb.wallhelp',
  enter: s => say(s, `${s.npcs.wu.name} takes you down to the bell cave and sits you under the deep bell, so close you could touch its lip. "When it rings," she says, "let it take what is in the way. It always takes something. It will not be what you would choose."`),
  choices: () => [
    { id: 'yes', style: 'special', text: 'Let it ring', run: s => {
      const fam = Object.values(s.npcs).filter(n => n.family && !s.flags[`forgot:${n.id}`]);
      const n = fam.length ? pick(s, fam) : null;
      say(s, 'It rings. It rings inside you. When it stops, the wall has a great crack across it, and something else is gone.', 'narr', 'deepbell');
      crack(s, 'You can feel the crack in the wall from across the room.', 2);
      if (n) { s.flags[`forgot:${n.id}`] = true; say(s, `Later you try to remember ${n.name}'s face. You remember that ${n.sex === 'female' ? 'she' : 'he'} had one.`, 'death'); chronicle(s, `Gave the deep bell the memory of ${n.name}'s face.`); }
      else { bump(s, 'daoHeart', -4); say(s, 'Later you try to remember why you wanted any of this. It takes you a long time.', 'death'); }
      remember(s, s.npcs.wu, 'helped me with the wall', 5); learnHere(s, 'sect.hollowbell_souls', 'experience');
      pass(s, 1); if (s.dead) return; sit(s);
    } },
    { id: 'no', style: 'withdraw', text: 'Get up before it rings', run: s => { say(s, `${s.npcs.wu.name} does not stop you. "Next time, then," she says, as if there will certainly be a next time.`); sit(s); } },
  ],
});

defineEvent({ id: 'insSpider', scene: 'ins.spider', pool: 'insight', weight: 3, cooldown: 18, cond: atWallIn('blacksilk') });
defineScene({
  id: 'ins.spider',
  enter: s => say(s, `A spider in the corner of the cellar has built its web across the door ${nameOf(s, 'nine', 'Uncle Nine')} uses. He walks through it every morning. Every night it builds it again, the same, thread for thread. You have counted seven nights.`, 'narr', 'spiderweb'),
  choices: () => [
    { id: 'watch', style: 'observe', text: 'Watch it build, all night', run: s => { pass(s, 1); if (s.dead) return; contemplate(s, 'It never builds the web the same way twice. It only looks the same. Around dawn you understand that you have been pushing at your wall in the same place every time.', `It builds. You watch. In the morning, ${nameOf(s, 'nine', 'Uncle Nine')} walks through it.`); sit(s); } },
    { id: 'kill', style: 'ruthless', text: 'Kill it', run: s => { say(s, 'One less thing in the house that watches you.'); sit(s); } },
  ],
});

defineEvent({ id: 'insRiver', scene: 'ins.river', pool: 'insight', weight: 3, cooldown: 18, cond: atWallIn('village', 'county', 'riverfork') });
defineScene({
  id: 'ins.river',
  enter: s => say(s, 'The river ice breaks in the night. You hear it from your bed: not a crack but a long groan, then a sound like the whole world shrugging. In the morning the river is running again, carrying the ice away in pieces bigger than houses.', 'narr', 'riverice'),
  choices: () => [
    { id: 'walk', style: 'observe', text: 'Walk the bank and watch it go', run: s => { pass(s, 1); if (s.dead) return; contemplate(s, 'The ice did not break where it was thinnest. It broke where the water pushed longest. You go home and sit, and push in one place only.', 'Ice, water, mud. It is only spring.'); sit(s); } },
    { id: 'work', text: 'There is work to do', run: s => { say(s, 'Spring is work.'); sit(s); } },
  ],
});

defineEvent({ id: 'insGrave', scene: 'ins.grave', pool: 'insight', weight: 5, cooldown: 24, cond: s => atWall(s) && Object.values(s.npcs).some(n => !n.alive && n.met && (n.deathT || 0) > s.t - 18) });
defineScene({
  id: 'ins.grave',
  enter: s => {
    const n = Object.values(s.npcs).filter(n => !n.alive && n.met && (n.deathT || 0) > s.t - 18).sort((a, b) => (b.deathT || 0) - (a.deathT || 0))[0];
    s.scene.data = { who: n.id };
    say(s, `You keep thinking about ${n.name}. Not about the death. About something small: the way ${n.sex === 'female' ? 'she' : 'he'} ate, or stood, or said your name. It will not leave you alone.`);
  },
  choices: () => [
    { id: 'grieve', style: 'mercy', text: 'Let yourself grieve, properly, for once', run: s => { pass(s, 1); if (s.dead) return; contemplate(s, 'You grieve for a month. At the end of it something in you has moved that sitting never moved. Life is short. It was always going to be short. The wall knows it too.', 'You grieve. It does not help anything. It was not supposed to.', 50, 'daoHeart'); sit(s); } },
    { id: 'bury', style: 'withdraw', text: 'Push it down and get on with things', run: s => { say(s, 'You push it down. It goes, for now.'); bump(s, 'daoHeart', -1); sit(s); } },
  ],
});

// a heavier insight anywhere: the fear of the end
defineEvent({ id: 'insOld', scene: 'ins.old', pool: 'insight', weight: 4, once: true, cond: s => atWall(s) && s.char.ageMonths / 12 >= s.char.lifespan * 0.6 });
defineScene({
  id: 'ins.old',
  enter: s => say(s, 'You find a white hair. Then another. You sit with the two hairs on your palm for a long time, doing sums you do not like the answers to.', 'narr', 'whitehair'),
  choices: () => [
    { id: 'face', style: 'observe', text: 'Do the sums properly, all of them', run: s => { contemplate(s, 'Years left, layers left, walls left. The numbers do not work. Something in you goes very cold and very calm, and the wall cracks under the weight of it.', 'The numbers do not work. You put the hairs in the fire.', 45, 'daoHeart'); sit(s); } },
    { id: 'no', style: 'withdraw', text: 'Throw them in the fire', run: s => { say(s, 'They burn with a small stink. You do not think about it again until you do.'); sit(s); } },
  ],
});

