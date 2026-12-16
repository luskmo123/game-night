// The heart demon trial: before a breakthrough, the things this life did come and stand in front of the door.
// One demon at a wall (from the sixth layer), two or three at Foundation, up to three before the Golden Core's
// tribulation. Each round: face it (dao heart; settled for good if you hold), push through (it grows), make
// it a promise (settled later, in the world), or stop. The sum of the rounds tilts the breakthrough.
import { defineScene, goto, check, bump, stat } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { learnHere } from '../../engine/knowledge';
import { DEMONS, DEMON } from '../demons';
import { after } from './flow';

export type TrialKind = 'wall' | 'found' | 'core' | 'soul';
/** What happens when the trial is over (registered by walls.ts and core.ts, to avoid import loops). */
export const TRIAL_DONE: Record<TrialKind, (s: GameState, mod: number, data: Record<string, any>) => void> = {} as any;
export const settled = (s: GameState, key: string) => !!s.flags[`hd:settled:${key}`];
const grown = (s: GameState, key: string) => s.flags[`hd:grow:${key}`] || 0;

/** The demons this life has, strongest first, that are not settled (and not already faced at this wall). */
export function demonsFor(s: GameState, kind: TrialKind, wallKey?: string) {
  return DEMONS.filter(d => !settled(s, d.key) && !(wallKey && s.flags[`${wallKey}:${d.key}`]) && !s.flags[`hd:owe:${d.key}`])
    .map(d => ({ d, f: d.find(s) })).filter(x => x.f)
    .filter(x => x.d.key !== 'empty' || kind !== 'wall')
    .sort((a, b) => (b.d.strength + grown(s, b.d.key) * 10) - (a.d.strength + grown(s, a.d.key) * 10));
}
/** Start a trial. If this life has nothing to face, go straight on. */
export function startTrial(s: GameState, kind: TrialKind, data: Record<string, any> = {}) {
  const wallKey = kind === 'wall' ? `hd:wall${data.layer}` : undefined;
  const n = kind === 'wall' ? 1 : kind === 'found' ? (s.char.karma >= 6 ? 3 : 2) : kind === 'soul' ? 4 : 3;
  const list = demonsFor(s, kind, wallKey).slice(0, n).map(x => x.d.key);
  if (kind === 'wall' && (!list.length || list[0] === 'empty')) { TRIAL_DONE[kind](s, 0, data); return; }
  if (!list.length) { TRIAL_DONE[kind](s, 0, data); return; }
  goto(s, 'hd.trial', { kind, list, i: 0, mod: 0, data, wallKey });
}
const strengthOf = (s: GameState, key: string) => (DEMON[key].strength + grown(s, key) * 10 + (s.scene.data!.kind === 'core' ? 10 : s.scene.data!.kind === 'soul' ? 20 : 0)) * (s.flags.gifts?.calm ? 0.9 : 1);   // Calm of Many Deaths (update 058)
function next(s: GameState) {
  const t = s.scene.data!;
  if (t.wallKey) s.flags[`${t.wallKey}:${t.list[t.i]}`] = true;
  t.i += 1;
  if (t.i < t.list.length) { goto(s, 'hd.trial', t); return; }
  const mod = Math.max(-0.4, Math.min(0.25, t.mod));
  if (t.kind !== 'wall') say(s, mod >= 0.1 ? 'The last of them is gone. Behind them the door stands open, and you are lighter than you have been in years.' : mod >= 0 ? 'They are gone, or gone far enough. The door is there.' : 'They are still there when you reach for the door. They will be there when you go through it.', mod >= 0 ? 'warm' : 'death');
  TRIAL_DONE[t.kind as TrialKind](s, mod, t.data);
}
const hold = (s: GameState, key: string, extra = 0) => check(s, stat(s, 'daoHeart') + extra, 45 + strengthOf(s, key));
function settle(s: GameState, key: string) { s.flags[`hd:settled:${key}`] = true; delete s.flags[`hd:grow:${key}`]; chronicle(s, `Set down ${DEMON[key].title}.`); }
function grow(s: GameState, key: string) { s.flags[`hd:grow:${key}`] = grown(s, key) + 1; }

defineScene({
  id: 'hd.trial',
  enter: s => {
    const t = s.scene.data!, d = DEMON[t.list[t.i]], f = d.find(s) || {};
    if (t.i === 0) say(s, t.kind === 'wall' ? 'You push, and the wall is not where it should be. Something is standing in front of it.' : t.kind === 'found' ? 'You reach for the door, and something is standing in front of it.' : 'Before the sky comes, you go inward one last time, to be sure of yourself. You are not alone in there.', 'head', d.img);
    else say(s, 'Behind it, another.', 'narr', d.img);
    say(s, d.appear(s, f));
    if (grown(s, d.key)) say(s, grown(s, d.key) >= 2 ? 'It is bigger than the last time. It has been eating.' : 'You have seen it before. It remembers you pushing past.');
    learnHere(s, 'cult.heart_demon', 'experience');
  },
  choices: s => {
    const d = DEMON[s.scene.data!.list[s.scene.data!.i]];
    return [
      { id: 'face', style: 'mercy', text: 'Look at it. Do not look away.', hint: 'If you can bear it, it is yours to carry, and it will not come back.', run: s => {
        const key = d.key;
        if (hold(s, key)) { say(s, 'You look. It hurts the way pressing a bruise hurts. After a long time it is only a memory again, and you can carry it.', 'warm'); bump(s, 'daoHeart', 3); s.scene.data!.mod += 0.08; settle(s, key); }
        else { say(s, 'You look, and it looks back, and you are the one who looks away.', 'death'); bump(s, 'daoHeart', -2); s.scene.data!.mod -= 0.12; grow(s, key); }
        next(s);
      } },
      ...(d.atone ? [{ id: 'atone', style: 'special' as const, text: d.atone.text, hint: d.atone.hint, run: (s: GameState) => atone(s, d.key) }] : []),
      { id: 'through', style: 'force', text: 'Push straight through it', hint: 'It is only in your head. It will be there next time, bigger.', run: s => { say(s, 'You push through it as if it were smoke. It is not smoke.'); bump(s, 'daoHeart', -1); s.scene.data!.mod -= 0.05; grow(s, d.key); next(s); } },
      { id: 'stop', style: 'withdraw', text: 'Open your eyes and stop', hint: 'Not today. Nothing is lost but the day.', show: s => s.scene.data!.kind !== 'core', run: s => { say(s, 'You open your eyes. Your face is wet. The door will wait. So will it.'); pass(s, 1); if (s.dead) return; after(s, s.sect ? `sect:${s.sect.id}` : s.location, 0); } },
    ];
  },
});

function atone(s: GameState, key: string) {
  const t = s.scene.data!, d = DEMON[key];
  if (d.atone?.owe) { s.flags[`hd:owe:${key}`] = d.find(s)?.who?.id || true; say(s, 'You promise. It hears you. It steps aside, a little, and waits to see if you meant it.'); t.mod += 0.03; next(s); return; }
  if (key === 'blood') {
    if (hold(s, key, 10)) { say(s, 'You kneel with them and count. It takes a very long time. When you reach the end, they stand up, one by one, and go.', 'warm'); s.char.karma = Math.max(0, s.char.karma - 1); t.mod += 0.06; settle(s, key); }
    else { say(s, 'You lose count. You start again. You lose count again.', 'death'); t.mod -= 0.1; grow(s, key); }
  } else if (key === 'betrayal') {
    if (hold(s, key, 10)) { say(s, 'You say it. The other you listens to the end, nods, and has your face no longer.', 'warm'); t.mod += 0.08; settle(s, key); }
    else { say(s, 'Your voice stops halfway. The other you finishes the sentence for you.', 'death'); t.mod -= 0.1; grow(s, key); }
  } else if (key === 'greed') {
    const half = Math.floor(s.char.stones / 2); s.char.stones -= half; s.flags.gaveAway = (s.flags.gaveAway || 0) + half;
    say(s, `When you open your eyes you do it: ${half} stones, to the first poor people you can find, and a few who are not poor. The richer you watches, and thins, and is gone.`, 'warm'); t.mod += 0.06; settle(s, key);
  } else if (key === 'kneel') {
    delete s.flags.governor; s.flags.threwSeal = true; say(s, 'You throw the seal into the marsh. Somewhere east, a clerk writes a line in a ledger. Here, the kneeling country stands up, one person at a time.', 'warm'); t.mod += 0.08; settle(s, key); chronicle(s, 'Threw the governor\'s seal into the marsh.');
  } else if (key === 'empty') {
    if (check(s, stat(s, 'comprehension') + stat(s, 'daoHeart') / 2, 55)) { say(s, 'You answer. You are surprised by what you say. You find you mean it.', 'warm'); t.mod += 0.1; settle(s, key); bump(s, 'comprehension', 2); }
    else { say(s, 'You open your mouth, and nothing comes. You do not know what it was for.'); t.mod -= 0.06; }
  }
  next(s);
}

// ---------- promises kept: the grave, the people you left ----------
defineEvent({ id: 'hdGrave', scene: 'hd.grave', pool: 'village', weight: 40, cond: s => !s.sect && ['spouse', 'lost', 'left'].some(k => s.flags[`hd:owe:${k}`]) });
defineScene({
  id: 'hd.grave',
  enter: s => {
    const key = ['spouse', 'lost', 'left'].find(k => s.flags[`hd:owe:${k}`])!; s.scene.data = { key };
    const n = typeof s.flags[`hd:owe:${key}`] === 'string' ? s.npcs[s.flags[`hd:owe:${key}`]] : undefined;
    say(s, key === 'left' ? `You promised to come back to ${n?.name || 'them'}. Here you are.` : `You promised to sweep the grave. The grave of ${n?.name || 'someone you loved'} is on the dike above the marsh, overgrown, its board half rotted.`, 'narr', 'hd-lost');
  },
  choices: () => [
    { id: 'keep', style: 'mercy', text: 'Keep the promise', run: s => {
      const key = s.scene.data!.key; delete s.flags[`hd:owe:${key}`];
      say(s, key === 'left' ? 'You sit with them a whole day. Not much is said. It is enough to be said at all.' : 'You pull the weeds, one by one, with your hands. You set a new board, and write the name on it yourself. You burn incense until it is dark.', 'warm');
      s.flags[`hd:settled:${key}`] = true; chronicle(s, `Kept my promise and set down ${DEMON[key].title}.`); bump(s, 'daoHeart', 4); pass(s, 1); if (s.dead) return; after(s, 'village', 0);
    } },
    { id: 'later', style: 'withdraw', text: 'Not today', run: s => { const key = s.scene.data!.key; delete s.flags[`hd:owe:${key}`]; s.flags[`hd:grow:${key}`] = (s.flags[`hd:grow:${key}`] || 0) + 1; say(s, 'Not today. It hears that too.', 'death'); after(s, 'village', 0); } },
  ],
});
