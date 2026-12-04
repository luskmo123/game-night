// PEOPLE LIVE THEIR OWN LIVES (update 027). Once a year, off-screen, the people you have met go on without you:
// they marry, have children, prosper or are ruined, move, fall out and make up with each other, mourn the
// people they knew, and (if they cultivate) break through. Each life event is written into their own record;
// you learn of it when you next see them ("since you last saw her..."). Runs inside the yearly tick: no
// learning here, only the world changing.
import type { GameState, Npc } from './state';
import { rand, pick } from './rng';
import { makeName } from './core';
import { ROLES } from '../data/roles';

export interface LifeEvent { t: number; text: string }
const life = (n: Npc) => ((n as any).life ||= []) as LifeEvent[];
const add = (s: GameState, n: Npc, text: string) => { const l = life(n); l.push({ t: s.t, text }); if (l.length > 14) l.shift(); };
const ageOf = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
const he = (n: Npc) => (n.sex === 'female' ? 'she' : 'he');
const his = (n: Npc) => (n.sex === 'female' ? 'her' : 'his');
/** Where people move to, by country: only between ordinary places (never into or out of a sect). */
const MOVES: Record<string, string[]> = {
  qianyu: ['village', 'county', 'riverfork', 'capital', 'blackmarsh'], heng: ['heng'], central: ['jiulu', 'luoyan', 'chiyuan', 'yunze', 'hanyue'], sea: ['wuya', 'isles'],
};
const countryOf = (p: string) => Object.keys(MOVES).find(k => MOVES[k].includes(p));
/** Friend or rival, between two people you know (not involving you). Kept on both. */
const relOf = (n: Npc) => ((n as any).rel ||= {}) as Record<string, number>;

export function npcLifeYear(s: GameState) {
  const people = Object.values(s.npcs).filter(n => n.alive && (n.met || n.family) && n.role !== 'child' && n.role !== 'grandchild');
  for (const n of people) {
    const a = ageOf(s, n), x: any = n;
    if (a < 15) continue;
    // your parents and elders already have their households: only brothers, sisters and cousins start new ones
    const settled = !!n.family && !/brother|sister|cousin/.test(n.role);
    // marriage (not to you: that is your business, in bonds.ts)
    if (!settled && !x.partner && n.role !== 'spouse' && n.role !== 'former spouse' && a >= 18 && a <= 50 && rand(s) < 0.09) {
      const sex = n.sex === 'female' ? 'male' : 'female';
      x.partner = makeName(s, sex); add(s, n, `married ${x.partner}`);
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
    const other = people.find(o => o !== n && o.place === n.place && !relOf(n)[o.id] && rand(s) < 0.06);
    if (other) {
      const kin = !!n.family && !!other.family;                     // family do not become friends; they quarrel, and it is worse
      const good = !kin && rand(s) < 0.6; relOf(n)[other.id] = good ? 1 : -1; relOf(other)[n.id] = relOf(n)[other.id];
      add(s, n, good ? `became close friends with ${other.name}` : `fell out with ${other.name}, over ${pick(s, kin ? ['money', 'the old house', 'something said at New Year', 'you'] : ['money', 'a field boundary', 'something said at a wedding', 'nothing anyone can remember'])}`);
      add(s, other, good ? `became close friends with ${n.name}` : `fell out with ${n.name}`);
    }
  }
  // grief: those who knew someone who died this year
  for (const d of Object.values(s.npcs).filter(n => !n.alive && (n.deathT || -999) > s.t - 12 && !(n as any).mourned)) {
    (d as any).mourned = true;
    for (const n of people) if (n.alive && (relOf(n)[d.id] > 0 || (n.place === d.place && n.family === d.family && n.family) || (n as any).partnerOf === d.id)) { add(s, n, `mourned ${d.name}`); (n as any).griefT = s.t; }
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
const PLACE_WORDS: Record<string, string> = { village: 'the village', county: 'Qingli County', riverfork: 'Riverfork', capital: 'the capital', blackmarsh: 'the Black Marsh', heng: 'Great Heng', jiulu: 'Jiulu', luoyan: 'Luoyan', chiyuan: 'Chiyuan', yunze: 'Yunze', hanyue: 'Hanyue', wuya: 'Wuya', isles: 'the isles' };
