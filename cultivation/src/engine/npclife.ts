// PEOPLE LIVE THEIR OWN LIVES (update 027). Once a year, off-screen, the people you have met go on without you:
// they marry, have children, prosper or are ruined, move, fall out and make up with each other, mourn the
// people they knew, and (if they cultivate) break through. Each life event is written into their own record;
// you learn of it when you next see them ("since you last saw her..."). Runs inside the yearly tick: no
// learning here, only the world changing.
import { ATLAS } from '../data/atlas';
import type { GameState, Npc } from './state';
import { rand, pick } from './rng';
import { makeName, npcDies, markNpc, livesTo } from './core';
import { ROLES } from '../data/roles';

export interface LifeEvent { t: number; text: string }
const life = (n: Npc) => ((n as any).life ||= []) as LifeEvent[];
const add = (s: GameState, n: Npc, text: string) => { const l = life(n); l.push({ t: s.t, text }); if (l.length > 14) l.shift(); };
const ageOf = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
const he = (n: Npc) => (n.sex === 'female' ? 'she' : 'he');
const his = (n: Npc) => (n.sex === 'female' ? 'her' : 'his');
/** Where people move to, by country: only between ordinary places (never into or out of a sect). */
const MOVES: Record<string, string[]> = {};
for (const [id, p] of Object.entries(ATLAS)) if (p.settled) (MOVES[p.region] ||= []).push(id);   // data/atlas.ts
const countryOf = (p: string) => Object.keys(MOVES).find(k => MOVES[k].includes(p));
/** Friend or rival, between two people you know (not involving you). Kept on both. */
const relOf = (n: Npc) => ((n as any).rel ||= {}) as Record<string, number>;
/** How many years someone whose heart is yours will wait for you while you are away (update 044). It depends on how long
 *  they have: a mortal's life is short, and a village will not let a woman of twenty-five wait for long; a cultivator
 *  has centuries, and some of them will wait until they die. Fixed for each person (their own hash), never random. */
export function patience(s: GameState, n: Npc) {
  const left = livesTo(n) - ageOf(s, n);
  const h = (Math.imul(n.id.split('').reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261), 2654435761) >>> 0) / 4294967296;
  if ((n.layer || 0) < 1) return Math.max(1, Math.min(left, (ageOf(s, n) >= 28 ? 2 : 4) + Math.floor(h * 4)));   // 2–7 years
  if (h < 0.4 || /patient|serene|honest|quiet|gentle/.test(n.trait)) return Infinity;                          // until they die
  return Math.max(10, Math.round(left * (0.3 + h * 0.4)));                                                     // a good part of a long life
}
/** How likely someone is to marry this year (update 043, 044). Cultivators rarely do. Someone whose heart is yours waits
 *  (see patience): only if you married someone else, or stayed away longer than they could bear, do they give up, and
 *  even then slowly. A former spouse takes years before anyone else. */
function marryChance(s: GameState, n: Npc) {
  const x: any = n, cult = (n.layer || 0) >= 1;
  let p = cult ? 0.02 : 0.07;
  if (n.role === 'former spouse') p *= 0.3;
  const yours = (s.flags[`heart:${n.id}`] || 0) >= 1 || n.role === 'sweetheart' || (!n.family && n.opinion >= 50);
  if (yours) {
    const married = Object.values(s.npcs).some(o => o.alive && o.role === 'spouse');
    const away = (s.t - (x.seenT ?? s.t)) / 12;
    if (married) return cult && patience(s, n) === Infinity ? 0 : p * 0.5;   // some cultivators wait even then
    if (away < patience(s, n)) return 0;
    p *= 0.25;
  }
  return p;
}
const waitedYears = (s: GameState, n: Npc) => ((s.flags[`heart:${n.id}`] || 0) >= 1 || n.role === 'sweetheart' ? Math.round((s.t - ((n as any).seenT ?? s.t)) / 12) : 0);
/** How two people take to each other: their natures, their posts, their kind of life (update 043). Not a coin toss, and not about you. */
const KIND = ['gentle', 'patient', 'kind', 'honest', 'serene', 'talkative', 'quiet', 'smiling'];
const HARD = ['cruel', 'proud', 'greedy', 'harsh', 'bitter', 'cold', 'mad', 'sharp'];
function affinity(n: Npc, o: Npc) {
  let a = 0;
  if (KIND.includes(n.trait) && KIND.includes(o.trait)) a += 2;
  if (HARD.includes(n.trait) && HARD.includes(o.trait)) a -= 2;          // two proud people in one courtyard
  if (KIND.includes(n.trait) !== KIND.includes(o.trait)) a -= 0.5;
  if (n.trait === 'greedy' || o.trait === 'greedy') a -= 1;
  const ln = n.layer || 0, lo = o.layer || 0;
  if (ln >= 1 && lo >= 1 && Math.abs(ln - lo) <= 2) a -= 1;              // climbing side by side: rivals for the same pills and seats
  if (ln >= 1 && lo >= 1 && Math.abs(ln - lo) >= 6) a += 0.5;            // a senior and a junior, if neither is proud
  if (Math.abs((n.bornT - o.bornT) / 12) <= 6) a += 0.5;                 // the same age, the same years
  return a;
}

export function npcLifeYear(s: GameState) {
  const people = Object.values(s.npcs).filter(n => n.alive && (n.met || n.family) && n.role !== 'child' && n.role !== 'grandchild');
  for (const n of people) {
    const a = ageOf(s, n), x: any = n;
    if (a < 15) continue;
    // your parents and elders already have their households: only brothers, sisters and cousins start new ones
    const settled = !!n.family && !/brother|sister|cousin/.test(n.role);
    // marriage (not to you: that is your business, in bonds.ts)
    if (!settled && !x.partner && !x.wasMarried && n.role !== 'spouse' && a >= 18 && a <= ((n.layer || 0) >= 1 ? Math.max(50, livesTo(n) * 0.8) : 50) && rand(s) < marryChance(s, n)) {
      const sex = n.sex === 'female' ? 'male' : 'female';
      x.partner = makeName(s, sex); x.wasMarried = true;
      const waited = waitedYears(s, n);
      add(s, n, waited ? `waited ${waited} years for you, and then married ${x.partner}` : `married ${x.partner}`);
      continue;
    }
    // children
    if (x.partner && a <= 45 && rand(s) < 0.13) { x.children = (x.children || 0) + 1; add(s, n, `had a ${rand(s) < 0.5 ? 'son' : 'daughter'}`); continue; }
    // fortune
    if (rand(s) < 0.07) {
      if (rand(s) < 0.55) { x.fortune = (x.fortune || 0) + 1; add(s, n, pick(s, ['had a good year, and bought a second ox', 'was paid a debt everyone thought was lost', 'was made foreman', 'opened a little shop of ' + his(n) + ' own'])); }
      else { x.fortune = (x.fortune || 0) - 1; add(s, n, pick(s, ['lost everything when the river flooded', 'was cheated by a partner', 'lost ' + his(n) + ' place, and had to start again', 'was robbed on the road home'])); }
      continue;
    }
    // moving (ordinary people in ordinary places only; family stay where you left them)
    const c = countryOf(n.place);
    // people who hold a post, or a story's own people (with a face), stay where the story needs them
    if (c && !n.family && n.role !== 'spouse' && !n.face && !ROLES[n.id] && rand(s) < 0.04 && MOVES[c].length > 1) { const to = pick(s, MOVES[c].filter(p => p !== n.place)); x.movedFrom = n.place; n.place = to; add(s, n, `moved away, to ${PLACE_WORDS[to] || 'somewhere else'}`); continue; }
    // between people: friendship or a falling-out with someone else you know in the same place
    const other = people.find(o => o !== n && o.place === n.place && !relOf(n)[o.id] && rand(s) < 0.06 && Math.abs(affinity(n, o)) >= 1);
    if (other) {
      const kin = !!n.family && !!other.family;                     // family do not become friends; they quarrel, and it is worse
      const good = !kin && affinity(n, other) > 0; relOf(n)[other.id] = good ? 1 : -1; relOf(other)[n.id] = relOf(n)[other.id];
      const why = good ? '' : pick(s, kin ? ['money', 'the old house', 'something said at New Year', 'who looks after the parents'] : (n.layer || 0) > 0 && (other.layer || 0) > 0 ? ['a spirit herb both of them found', 'a seat in the rich air', 'a pill both of them wanted', 'a slight at the sect gate'] : ['money', 'a field boundary', 'a debt', 'something said at a wedding', 'a woman', 'a man']);
      if (why) whyOf(n)[other.id] = whyOf(other)[n.id] = why;
      add(s, n, good ? `became close friends with ${other.name}` : `fell out with ${other.name}, over ${why}`);
      add(s, other, good ? `became close friends with ${n.name}` : `fell out with ${n.name}`);
    }
  }
  grudgesYear(s, people);
  robberyYear(s, people);
  // grief: those who knew someone who died this year
  for (const d of Object.values(s.npcs).filter(n => !n.alive && (n.deathT || -999) > s.t - 12 && !(n as any).mourned)) {
    (d as any).mourned = true;
    for (const n of people) if (n.alive && (relOf(n)[d.id] > 0 || (n.place === d.place && n.family === d.family && n.family) || (n as any).partnerOf === d.id)) { add(s, n, `mourned ${d.name}`); (n as any).griefT = s.t; }
  }
}
// ---------- WHY PEOPLE KILL EACH OTHER (update 034) ----------
// Nobody dies for no reason. A grudge between two people deepens or cools a little each year; only a deep one
// turns violent, and even then it is usually a beating. The stronger or more ruthless one strikes. Desperate,
// greedy people rob those who are doing well, and sometimes kill them for it. Every killing remembers who and why.
const whyOf = (n: Npc) => ((n as any).why ||= {}) as Record<string, string>;
const RUTHLESS = ['cruel', 'bitter', 'greedy', 'proud', 'harsh', 'mad'];
/** Who strikes first: the stronger; between equals, the more ruthless. */
const strikerOf = (a: Npc, b: Npc) => ((a.layer || 0) !== (b.layer || 0) ? ((a.layer || 0) > (b.layer || 0) ? a : b) : RUTHLESS.includes(b.trait) && !RUTHLESS.includes(a.trait) ? b : a);
export function killedBy(s: GameState, victim: Npc, killer: Npc, reason: string) {
  npcDies(s, victim, `Killed by ${killer.name}, over ${reason}`);
  (victim as any).killedBy = killer.id;
  add(s, killer, `killed ${victim.name}, over ${reason}`);
  ((killer as any).killed ||= []).push(victim.id);   // never forgotten, however long the life
  if ((killer.layer || 0) >= 1) markNpc(killer, 'demon');   // a cultivator who kills carries it
  const c = countryOf(killer.place);
  if (c && !killer.family && !killer.face && !ROLES[killer.id] && rand(s) < 0.5 && MOVES[c].length > 1) { killer.place = pick(s, MOVES[c].filter(p => p !== killer.place)); add(s, killer, 'left in a hurry, and did not say where'); }
}
function grudgesYear(s: GameState, people: Npc[]) {
  const seen = new Set<string>();
  for (const a of people) for (const [bid, v] of Object.entries(relOf(a))) {
    const b = s.npcs[bid], key = [a.id, bid].sort().join(':');
    if (v >= 0 || !b?.alive || seen.has(key) || b.place !== a.place) continue;
    seen.add(key);
    const why = whyOf(a)[bid] || 'an old quarrel';
    const r = rand(s);
    if (r < 0.2 && v < 0) { relOf(a)[bid] = relOf(b)[a.id] = v + 1; if (v + 1 === 0) { delete relOf(a)[bid]; delete relOf(b)[a.id]; add(s, a, `made up with ${b.name}`); add(s, b, `made up with ${a.name}`); } continue; }
    if (r < 0.5) { relOf(a)[bid] = relOf(b)[a.id] = Math.max(-4, v - 1); continue; }
    // only a deep grudge turns to violence, and not often
    if (v > -3 || rand(s) > 0.15) continue;
    const hit = strikerOf(a, b), hurt = hit === a ? b : a;
    const kin = !!a.family && !!b.family;
    const lethal = !kin && rand(s) < 0.25 + (hit.trait === 'cruel' ? 0.25 : 0) + ((hit.layer || 0) > (hurt.layer || 0) + 3 ? 0.3 : 0);
    if (lethal) killedBy(s, hurt, hit, why);
    else { if ((hurt.layer || 0) >= 1) markNpc(hurt, 'wound'); add(s, hurt, `was beaten by ${hit.name}, over ${why}`); add(s, hit, `beat ${hurt.name}, over ${why}`); (hurt as any).fortune = ((hurt as any).fortune || 0) - 1; }
  }
}
function robberyYear(s: GameState, people: Npc[]) {
  for (const thief of people) {
    const x: any = thief;
    if (!['greedy', 'cruel'].includes(thief.trait) || (x.fortune || 0) >= 0 || thief.family || rand(s) > 0.05) continue;
    const mark = people.find(o => o !== thief && o.alive && o.place === thief.place && ((o as any).fortune || 0) > 0 && !o.family);
    if (!mark) continue;
    (mark as any).fortune -= 1; x.fortune = (x.fortune || 0) + 1;
    relOf(mark)[thief.id] = relOf(thief)[mark.id] = -2; whyOf(mark)[thief.id] = whyOf(thief)[mark.id] = 'what was stolen';
    if (rand(s) < 0.25 + ((thief.layer || 0) > (mark.layer || 0) ? 0.25 : 0)) killedBy(s, mark, thief, 'a full purse');
    else { add(s, mark, `was robbed by ${thief.name}`); add(s, thief, `robbed ${mark.name}`); }
  }
}
/** Life events since the player last saw this person (and mark them seen now). */
export function sinceLastSeen(s: GameState, n: Npc): string[] {
  const x: any = n, from = x.seenT ?? -1;
  const news = life(n).filter(e => e.t > from).map(e => e.text);
  x.seenT = s.t;
  return news;
}
export const lifeOf = (n: Npc) => life(n);
export const lastNews = (n: Npc) => { const l = life(n); const seen = (n as any).seenT ?? -1; const known = l.filter(e => e.t <= seen); return known.length ? known[known.length - 1].text : ''; };
export { he, his };
const PLACE_WORDS: Record<string, string> = Object.fromEntries(Object.entries(ATLAS).filter(([, p]) => p.words).map(([id, p]) => [id, p.words!]));
