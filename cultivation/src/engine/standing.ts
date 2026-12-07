// HOW PEOPLE SEE YOU (update 028). Nobody meets "the player": they meet someone of a certain power, position,
// age, face and purse, and they treat that person according to who THEY are. A proud man resents a stronger
// junior; a greedy woman warms to a good robe; a kind one is kind to a child and a mortal alike.
// `standing(s, n)` is read-only: it never changes state, so the UI can call it freely.
import type { GameState, Npc } from './state';
import { knowsTerm } from './knowledge';
import { gearGrace } from '../data/gear';

export type FactorId = 'power' | 'position' | 'age' | 'looks' | 'purse' | 'name';
/** One reason they treat you as they do. `v` changes how warm they are; `f` how afraid. `text` is how it shows. */
export interface Factor { id: FactorId; v: number; f: number; text: string }

// ---------- you, as others see you ----------
const hash = (t: string) => [...t].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 17);
/** How far you have climbed, on the same scale as an NPC's `layer` (1–15 the first realm, 16+ beyond). */
export function playerLevel(s: GameState): number { return Math.max(qiLevel(s), s.char.body?.level || 0); }
/** The qi path alone. */
export function qiLevel(s: GameState): number {
  const c = s.char;
  if (c.realm === 'mortal') return 0;
  if (c.realm === 'qi') return c.stage + 1;
  // a level always stays inside its realm: Foundation 16–25, Golden Core 26–35, Nascent Soul 36–44 (minor stages move it within)
  if (c.realm === 'foundation') return 16 + Math.min(3, c.stage) * 2 + Math.min(3, Math.floor((c.fires || 1) / 2));
  if (c.forged) return 46 + Math.min(3, c.forged - 1) * 2 + Math.min(3, Math.floor((c.secrets?.length || 0) / 2));   // Soul Forging 46–55 (update 051)
  if (c.soul) return 36 + Math.min(4, c.soul - 1) * 2;
  return 26 + Math.min(3, c.stage) * 2 + Math.min(3, Math.floor(((c.core || 0) + (c.palaces?.length || 0)) / 6));
}
const hidden = (s: GameState) => s.char.arts.includes('hiddenBreath');
/** The level this person can read off you. A hidden breath shows nothing to anyone not far above you. */
export function seenLevel(s: GameState, n: Npc): number {
  const pl = playerLevel(s), nl = n.layer || 0;
  return hidden(s) && nl < pl + 6 ? 0 : pl;
}
// ---------- reading someone else's cultivation (update 050) ----------
// Spiritual sense reads what is below you clearly, what is near you roughly, one realm up only as a realm, and
// anything further up not at all. A mortal, or a body cultivator without qi, reads nothing: only what the eyes see.
// Sharp senses (70+) reach one step further. Someone hiding their breath shows nothing unless you are far above them.
const REALM_T = (L: number) => (L < 1 ? 0 : L < 16 ? 1 : L < 26 ? 2 : L < 36 ? 3 : L < 46 ? 4 : 5);
const REALM_TERM = ['', 'Qi Refining', 'Foundation', 'Golden Core', 'Nascent Soul', 'Soul Forging'];
const REALM_PLAIN = ['', 'the cold, gathered', 'something settled and heavy, like a house on stone', 'something round and hot, turning', 'something with a face of its own, sitting inside', 'something hammered hard and bright, that rings'];
const STAGES = ['early', 'middle', 'late', 'peak'];
function exactName(s: GameState, L: number) {
  const t = REALM_T(L);
  if (!knowsTerm(s, REALM_TERM[t])) return REALM_PLAIN[t];
  if (t === 1) return `Qi Refining, layer ${Math.floor(L)}`;
  if (t === 4) return `Nascent Soul, ${['first', 'second', 'third', 'fourth', 'fifth'][Math.min(4, Math.floor((L - 36) / 2))]} tribulation`;
  return `${REALM_TERM[t]}, ${STAGES[Math.min(3, Math.floor((L - (t === 2 ? 16 : t === 3 ? 26 : 46)) / 2.5))]} stage`;
}
/** What you can read off someone of level L, or null if you cannot read cultivation at all. */
export function readLevel(s: GameState, L: number, concealed = false): string | null {
  const me = qiLevel(s);
  if (me <= 0) return null;
  if (L < 1) return 'nothing: no cultivation at all';
  if (concealed && me < L + 6) return 'nothing you can feel. They might be anyone';
  const reach = s.char.stats.sense >= 70 ? 1 : 0, t = REALM_T(L), myT = REALM_T(me);
  if (L <= me) return exactName(s, L);
  if (t === myT && L - me <= 2 + reach * 2) return t === 1 && knowsTerm(s, 'Qi Refining') ? `around the ${Math.floor(L)}th layer, a little above you` : `${exactName(s, L)}, or near it`;
  if (t - myT <= 1 + reach) return knowsTerm(s, REALM_TERM[t]) ? `${REALM_TERM[t]}; how far into it, you cannot tell` : `${REALM_PLAIN[t]}; more than that you cannot tell`;
  return 'unfathomable: like looking down a well with no bottom';
}
/** Years you look. Cultivation slows the face; each realm more. */
export function apparentAge(s: GameState): number {
  const real = s.char.ageMonths / 12, pl = playerLevel(s);
  if (real <= 20 || pl === 0) return real;
  const slow = pl >= 26 ? 0.15 : pl >= 16 ? 0.3 : 0.6;
  return 20 + (real - 20) * slow;
}
/** 0–100. Born with it (stable per life), then worn down by age and scars, lifted by clothes. */
export function looksOf(s: GameState): number {
  const c = s.char;
  let v = 25 + (hash(`${s.seed}:${c.name}`) % 55);
  const a = apparentAge(s);
  if (a > 40) v -= (a - 40) * 0.8;
  if (c.items.some(i => /finger/i.test(i))) v -= 6;
  if (c.meridians > 0) v -= c.meridians * 2;                      // the grey that failed walls leave in the face
  if (c.taint >= 40) v -= 8;
  v += gearGrace(s);                                              // what you wear, as others see it
  if (!c.gear?.body) v -= 4;
  return Math.max(0, Math.min(100, Math.round(v)));
}
export const looksWord = (s: GameState) => { const l = looksOf(s); return l >= 80 ? 'beautiful, the kind people turn to look at' : l >= 62 ? 'good-looking' : l >= 40 ? 'ordinary-looking' : l >= 22 ? 'plain, worn' : 'hard to look at'; };
/** Your position: sect rank, titles, a trade. Higher is grander. */
export function positionOf(s: GameState): { score: number; text: string } {
  const f = s.flags;
  if (f.titleHolder) return { score: 6, text: 'holder of a title in Xuanqiong' };
  if (f.qianyuAncestor) return { score: 5, text: 'the Ancestor of Qianyu' };
  if (f.governor) return { score: 4, text: 'the governor of Qianyu Province' };
  const r = s.sect && !s.sect.deserted ? s.sect.rank : '';
  if (r) {
    if (/elder/i.test(r)) return { score: 4, text: `an elder of a sect` };
    if (/core|true|inner/i.test(r)) return { score: 3, text: `an inner disciple of a sect` };
    if (/servant|recruit|attendant|taster|apprentice|stitcher/i.test(r)) return { score: 0.5, text: `a ${r} in a sect, the bottom of it` };
    return { score: 2, text: `a disciple of a sect` };
  }
  if (s.char.gear?.body === 'courtRobe') return { score: 3, text: 'dressed as a court cultivator of Xuanqiong' };
  const best = Object.values(s.careers || {}).reduce((m, c) => Math.max(m, c.rank), 0);
  if (best >= 4) return { score: 2, text: 'a master of your trade' };
  if (best >= 2) return { score: 1, text: 'someone with a trade and a name in it' };
  return { score: 0, text: 'nobody in particular' };
}
const wealthy = (s: GameState) => s.char.coins >= 600 || s.char.stones >= 50 || gearGrace(s) >= 6;
const poor = (s: GameState) => s.char.coins < 15 && s.char.stones < 3 && !s.char.gear?.body;

// ---------- them, looking at you ----------
const T = (n: Npc, ...traits: string[]) => traits.includes(n.trait);
const ageOf = (s: GameState, n: Npc) => (s.t - n.bornT) / 12;
const cult = (s: GameState) => (knowsTerm(s, 'cultivator') ? 'a cultivator' : 'one of the people who are not like other people');

/** Every reason this person treats you the way they do, strongest first. */
export function standing(s: GameState, n: Npc): { regard: number; fear: number; factors: Factor[] } {
  const out: Factor[] = [], pl = seenLevel(s, n), nl = n.layer || 0, add = (id: FactorId, v: number, f: number, text: string) => out.push({ id, v: Math.round(v), f: Math.round(f), text });
  const close = n.family || n.role === 'spouse';
  // power: the first thing anyone in this world measures
  if (pl > 0 && nl === 0) {
    if (close) add('power', 0, 4, `you are ${cult(s)} now, and family is not sure how to sit with you`);
    else if (T(n, 'bitter', 'proud')) add('power', -6, 18, `you are ${cult(s)}, and ${n.name} resents having to bow`);
    else if (T(n, 'cruel', 'greedy', 'smiling')) add('power', 14, 22, `you are ${cult(s)}; ${n.name} is eager to be useful`);
    else add('power', 8, 20, `you are ${cult(s)}, and ${n.name} is a mortal`);
  } else if (pl === 0 && nl > 0 && !close) {
    if (T(n, 'kind', 'gentle', 'patient', 'serene')) add('power', 0, 0, `${n.name} is far above you, and does not make you feel it`);
    else add('power', T(n, 'proud', 'cruel', 'cold') ? -18 : -10, 0, `to ${n.name} you are a mortal, beneath notice`);
  } else if (pl > 0 && nl > 0) {
    const d = pl - nl;
    if (d >= 3) add('power', T(n, 'proud', 'bitter') ? -4 : Math.min(20, d * 3), Math.min(35, d * 4), T(n, 'proud', 'bitter') ? `you have climbed past ${n.name}, who has not forgiven you for it` : `you are stronger than ${n.name}, and ${n.name} knows it`);
    else if (d <= -3) add('power', (T(n, 'proud', 'cruel') ? -2.5 : T(n, 'kind', 'gentle') ? -0.5 : -1.5) * Math.min(12, -d), 0, T(n, 'kind', 'gentle') ? `${n.name} is well above you, and patient with it` : `${n.name} is well above you, and treats you so`);
    else add('power', T(n, 'proud', 'sharp') ? -3 : 3, 0, `you stand about level with ${n.name}`);
  }
  // position
  const pos = positionOf(s);
  if (pos.score >= 1 && !close) {
    const w = T(n, 'greedy', 'proud', 'smiling') ? 1.5 : T(n, 'cold', 'mad', 'serene') ? 0.4 : 1;
    add('position', pos.score * 4 * w, pos.score >= 4 ? pos.score * 4 : 0, `you are ${pos.text}`);
  } else if (pos.score === 0.5 && nl > 0) add('position', -4, 0, `you are ${pos.text}`);
  // age (what you look, not what you are)
  const a = apparentAge(s), real = s.char.ageMonths / 12, theirs = ageOf(s, n);
  if (a < 16 && theirs >= 20) add('age', T(n, 'kind', 'gentle', 'patient') ? 4 : T(n, 'proud', 'cruel', 'sharp', 'cold') ? -6 : -2, 0, T(n, 'kind', 'gentle', 'patient') ? `you are a child, and ${n.name} is gentle with children` : `you are a child; ${n.name} talks over your head`);
  else if (a >= 55 && nl === 0 && theirs < a - 10) add('age', 6, 0, `you are old, and ${n.name} was raised to respect that`);
  else if (real - a >= 15 && (n.family || theirs >= real - 5) && n.met) add('age', -2, 8, `you have not aged as you should, and it unsettles ${n.name}`);
  else if (a < 22 && nl > 0 && pl > 0 && pl >= nl) add('age', T(n, 'proud', 'bitter') ? -6 : 0, 0, `you are young to be so strong`);
  // face
  const l = looksOf(s);
  if (!close && theirs >= 14) {
    if (l >= 70) add('looks', T(n, 'bitter', 'cold') ? -2 : T(n, 'smiling', 'talkative', 'greedy', 'quick') ? (l - 60) / 2.5 : (l - 60) / 4, 0, T(n, 'bitter') ? `you are ${looksWord(s)}, and ${n.name} holds it against you` : `you are ${looksWord(s)}`);
    else if (l < 30) add('looks', T(n, 'kind', 'gentle', 'honest', 'serene') ? 0 : -(30 - l) / 4, 0, `you are ${looksWord(s)}`);
  }
  // purse
  if (!close && T(n, 'greedy', 'smiling', 'cruel')) {
    if (wealthy(s)) add('purse', 8, 0, `you look like money, and ${n.name} has noticed`);
    else if (poor(s)) add('purse', -6, 0, `you look poor, and ${n.name} has noticed that too`);
  }
  // name: what is said about you where they live
  if (s.char.karma >= 25 && !close && n.met) add('name', T(n, 'cruel') ? 4 : -Math.min(15, s.char.karma / 4), Math.min(30, s.char.karma / 2), `people say things about you, and ${n.name} has heard them`);
  out.sort((x, y) => Math.abs(y.v) + y.f - (Math.abs(x.v) + x.f));
  return { regard: out.reduce((t, f) => t + f.v, 0), fear: out.reduce((t, f) => t + f.f, 0), factors: out };
}
/** How warm they are to you: what you did (their memory, `opinion`) plus who you are to them. */
export const regardOf = (s: GameState, n: Npc) => n.opinion + standing(s, n).regard;
export const fearOf = (s: GameState, n: Npc) => (n.fear || 0) + standing(s, n).fear;
/** How it shows, in one line. */
export function manner(s: GameState, n: Npc): string {
  const r = regardOf(s, n), f = fearOf(s, n), he = n.sex === 'female' ? 'She' : 'He';
  if (f >= 40 && r < 25) return `${he} keeps ${n.sex === 'female' ? 'her' : 'his'} eyes down and answers quickly, the way people answer a blade.`;
  if (f >= 30) return `${he} bows lower than is needed, and watches your hands.`;
  if (r >= 60) return `${he} is glad to see you, and does not hide it.`;
  if (r >= 25) return `${he} nods to you, warmly enough.`;
  if (r > -10) return `${he} looks at you the way one looks at weather.`;
  if (r > -40) return `${he} does not want you here, and lets it show.`;
  return `${he} would like you dead, and is deciding whether it is worth the trouble.`;
}
