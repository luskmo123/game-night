// PEOPLE LIVE THEIR OWN LIVES (update 027). Once a year, off-screen, the people you have met go on without you:
// they marry, have children, prosper or are ruined, move, fall out and make up with each other, mourn the
// people they knew, and (if they cultivate) break through. Each life event is written into their own record;
// you learn of it when you next see them ("since you last saw her..."). Runs inside the yearly tick: no
// learning here, only the world changing.
import { inYourWords } from './plainwords';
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
/** WHO KNOWS WHOM (update 049). Living in the same "place" is not enough: a place can be a whole county, a city, a sect
 *  of thousands. Two things decide it.
 *  How they live: where they spend their days (the market, the street, the schoolroom, the same lane, the servants' hut,
 *  the same peak), whether they are rich or poor, where they came from, how old they are, and above all whether they
 *  cultivate. Most mortals never know a cultivator, and most cultivators never bother with a mortal.
 *  Who they are: an open, talkative nature meets more people and a cold one fewer; a kind cultivator may still befriend a
 *  mortal, a proud or cruel one almost never; a greedy mortal goes looking for a cultivator to serve.
 *  The result is a chance (0–1) and HOW they know each other, which is kept and told. */
const CIRCLES: [string, RegExp, string][] = [
  ['market', /merchant|seller|stall|shop|boxer|herb|smith|buyer|talisman|alchemist|apprentice|inn|physician|butcher|trader|carter|dyer|keeper/, 'from the market'],
  ['street', /beggar|urchin|thief|bully|robber|gang|fence|flea|grave/, 'from the street'],
  ['learned', /teacher|scholar|clerk|ledger|official|magistrate|headman/, 'from the schoolroom and the magistrate\'s hall'],
  ['neighbours', /neighbo/, 'from the same lane'],
];
const circleOf = (n: Npc) => CIRCLES.find(([, re]) => re.test(n.role));
const SMALL = (place: string) => place === 'village' || /village|hamlet|camp|tribe/i.test(ATLAS[place]?.plain || '');
const OPEN = ['talkative', 'smiling', 'kind', 'gentle', 'blunt'], SHUT = ['cold', 'silent', 'mad', 'bitter'];
const WARM = ['kind', 'gentle', 'honest', 'patient', 'serene'], HAUGHTY = ['proud', 'cold', 'cruel', 'harsh'];
export function acquaintance(s: GameState, a: Npc, b: Npc): { p: number; how: string } {
  const none = { p: 0, how: '' };
  if (a.place !== b.place) return none;
  if (a.family && b.family) return { p: 1, how: 'as family' };
  if ((a as any).partner === b.name || (b as any).partner === a.name) return { p: 1, how: 'through a marriage' };
  if (ageOf(s, a) < 16 || ageOf(s, b) < 16) return none;
  const la = a.layer || 0, lb = b.layer || 0, sect = !ATLAS[a.place]?.settled, x: any = a, y: any = b;
  // ---- how they live: every way their days might cross; the likeliest wins ----
  const ways: [number, string][] = [];
  if (la >= 1 && lb >= 1) {
    const gap = Math.abs(la - lb);
    if (sect) ways.push(gap <= 3 ? [0.9, 'from the same peak'] : gap <= 8 ? [0.35, 'from the lecture hall'] : [0.08, 'from a task the sect gave them both']);
    else ways.push([0.5, 'the way cultivators find each other in a mortal town']);
  } else if (la === 0 && lb === 0) {
    if (sect) ways.push([0.8, 'from the servants\' hut']);
    else if (SMALL(a.place)) ways.push([0.9, 'from the village']);
    const ca = circleOf(a); if (ca && ca === circleOf(b)) ways.push([0.7, ca[2]]);
    if ((x.fortune || 0) >= 2 && (y.fortune || 0) >= 2) ways.push([0.3, 'from among the better-off houses']);
    if ((x.fortune || 0) <= -2 && (y.fortune || 0) <= -2) ways.push([0.3, 'from hard times']);
    ways.push([0.06, 'by chance, the way strangers sometimes do']);
  } else {
    const cult = la >= 1 ? a : b, mortal = la >= 1 ? b : a;
    if (sect && (cult.layer || 0) <= 5) ways.push([0.2, 'from waiting on the outer disciples']);
    else if (SMALL(a.place)) ways.push([0.12, 'from before one of them began to cultivate']);
    else ways.push([0.02, 'by a chance that nobody expected']);
    // who they are, across the gap: a warm cultivator remembers being mortal; a haughty one does not see mortals at all
    let k = 1;
    if (WARM.includes(cult.trait)) k *= 3; if (HAUGHTY.includes(cult.trait)) k *= 0.2;
    if (mortal.trait === 'greedy') k *= 1.5;   // looking for someone to serve
    ways[0][0] *= k;
  }
  if (x.movedFrom && x.movedFrom === y.movedFrom) ways.push([0.5, 'from home, before they both moved here']);
  let [p, how] = ways.sort((u, v) => v[0] - u[0])[0] || [0, ''];
  if (la === 0 && lb === 0 && Math.abs(ageOf(s, a) - ageOf(s, b)) > 35) p *= 0.3;   // an old man and a youth rarely fall in together
  // ---- who they are: an open nature meets more people; a closed one fewer ----
  for (const n of [a, b]) { if (OPEN.includes(n.trait)) p *= 1.3; if (SHUT.includes(n.trait)) p *= 0.6; }
  return { p: Math.min(1, p), how };
}
export const couldKnow = (s: GameState, a: Npc, b: Npc) => acquaintance(s, a, b).p > 0;
const howOf = (n: Npc) => ((n as any).how ||= {}) as Record<string, string>;
/** How two people know each other, for the telling ("from the market"). */
export const howTheyKnow = (a: Npc, b: Npc) => ((a as any).how || {})[b.id] as string | undefined;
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
    // first they must have met (how they live, who they are); then their natures decide friend or foe (affinity)
    const other = people.find(o => o !== n && o.place === n.place && !relOf(n)[o.id] && Math.abs(affinity(n, o)) >= 1 && rand(s) < 0.06 * acquaintance(s, n, o).p);
    if (other) {
      const kin = !!n.family && !!other.family;                     // family do not become friends; they quarrel, and it is worse
      const good = !kin && affinity(n, other) > 0; relOf(n)[other.id] = good ? 1 : -1; relOf(other)[n.id] = relOf(n)[other.id];
      const why = good ? '' : pick(s, kin ? ['money', 'the old house', 'something said at New Year', 'who looks after the parents'] : (n.layer || 0) > 0 && (other.layer || 0) > 0 ? ['a spirit herb both of them found', 'a seat in the rich air', 'a pill both of them wanted', 'a slight at the sect gate'] : ['money', 'a field boundary', 'a debt', 'something said at a wedding', 'a woman', 'a man']);
      if (why) whyOf(n)[other.id] = whyOf(other)[n.id] = why;
      const how = acquaintance(s, n, other).how; howOf(n)[other.id] = howOf(other)[n.id] = how;
      const known = how && how !== 'as family' ? ` (they knew each other ${how})` : '';
      add(s, n, good ? `became close friends with ${other.name}${known}` : `fell out with ${other.name}, over ${why}${known}`);
      add(s, other, good ? `became close friends with ${n.name}${known}` : `fell out with ${n.name}${known}`);
    }
  }
  grudgesYear(s, people);
  robberyYear(s, people);
  driftYear(s);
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
    if (!couldKnow(s, a, b)) { delete relOf(a)[bid]; delete relOf(b)[a.id]; continue; }   // a feud between strangers (older saves) fades away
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
  x.seenT = s.t; x.nearT = s.t;
  return news;
}
export const lifeOf = (n: Npc) => life(n);

// ---------- GROWING APART (update 055) ----------
// Time is the enemy of people too. Someone you neither see nor write to slowly stops thinking of you: after six years
// apart, liking fades a little each year, down to a faint warmth, and once they stop asking after you it is written into
// their life. Hatred fades far slower (only after twenty-five years, a little). Blood and oaths do not fade: family
// (sworn siblings are family), a spouse, a dao companion, a master, a disciple, someone whose heart is yours and who is
// waiting (that has its own clock: npclife.patience).
export const DRIFT_AFTER = 6, HATE_COOLS_AFTER = 25;
/** Bonds that time apart does not wear down. */
export function holdsFast(s: GameState, n: Npc) {
  const b: string[] = (n as any).bonds || [];
  return !!n.family || n.role === 'spouse' || b.includes('dao') || b.includes('disciple') || s.flags.master === n.id || (s.flags[`heart:${n.id}`] || 0) >= 1 || n.role === 'sweetheart';
}
/** Years since you last saw them, wrote to them, or lived where they live. */
export const yearsApart = (s: GameState, n: Npc) => Math.floor((s.t - ((n as any).nearT ?? s.t)) / 12);
function driftYear(s: GameState) {
  for (const n of Object.values(s.npcs)) {
    if (!n.alive || !n.met) continue;
    const x: any = n;
    if (x.nearT === undefined || n.place === s.location) { x.nearT = s.t; continue; }   // living where you live: you see them about
    if (holdsFast(s, n)) continue;
    const apart = yearsApart(s, n);
    if (apart >= DRIFT_AFTER && n.opinion > 5) {
      const was = n.opinion; n.opinion = Math.max(5, n.opinion - 2);
      if (was >= 25 && n.opinion < 25 && !x.driftNoted) { x.driftNoted = true; add(s, n, 'stopped asking after you'); }
    } else if (apart >= HATE_COOLS_AFTER && n.opinion < -10) n.opinion += 1;
  }
}
/** What you saw happen to the people around you while time passed (update 055: the recap after letting time pass).
 *  Only people where you are: you were there and saw it. Their news counts as seen. */
export function recapSince(s: GameState, t0: number): string[] {
  const out: string[] = [];
  for (const n of Object.values(s.npcs)) {
    if (!n.met || n.place !== s.location) continue;
    const x: any = n;
    if (!n.alive && (n.deathT ?? -1) > t0) { const c = (n.deathCause || '').replace(/\.$/, ''); out.push(inYourWords(s, `${n.name} died.${c ? ` ${c[0].toUpperCase()}${c.slice(1)}.` : ''}`)); n.heard = true; continue; }
    if (!n.alive) continue;
    const news = life(n).filter(e => e.t > t0 && e.t > (x.seenT ?? -1)).map(e => e.text);
    if (news.length) { out.push(inYourWords(s, `${n.name} ${news.join(', then ')}.`)); x.seenT = s.t; }
  }
  return out;
}
export const lastNews = (n: Npc) => { const l = life(n); const seen = (n as any).seenT ?? -1; const known = l.filter(e => e.t <= seen); return known.length ? known[known.length - 1].text : ''; };
export { he, his };
const PLACE_WORDS: Record<string, string> = Object.fromEntries(Object.entries(ATLAS).filter(([, p]) => p.words).map(([id, p]) => [id, p.words!]));
