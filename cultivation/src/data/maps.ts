// THE MAPS (update 052). One painted map per layer of the world, with no writing on it; the game draws the names, and
// only for places the character knows. A village child has one map. The next one opens when they learn the world is
// bigger, and the old map becomes a single mark on the new one (WORLD_BIBLE §2.3: every layer believes it is the
// whole world). Coordinates are percentages of the picture: x west→east, y north→south.
// The roads are the game's own road choices (tagged `to:` in the scenes); the map only shows them and runs them, so
// every journey keeps its own story. ROADS below is the network for planning a longer route, hop by hop.
import type { GameState } from '../engine/state';
import { knows } from '../engine/knowledge';
import { choicesOf } from '../engine/game';
import type { ChoiceView } from '../engine/core';
import { HUB } from './scenes/flow';
import { ATLAS } from './atlas';
import { visitOf } from './places';

export interface Mark { x: number; y: number; group?: string; planet?: string; size?: number }   // planet: a sprite drawn under the mark (star maps); size: % of the map's width
/** What the map is painted with (drawn in code, so the land is always where the story says it is). x, y are 0–100. */
export type Terrain = { k: 'desert' | 'sea' | 'ice' | 'marsh' | 'plain' | 'hills' | 'lake' | 'isle'; pts: number[][] } | { k: 'mount'; at: number[]; n: number; r: number } | { k: 'river'; pts: number[][] };
export interface MapDef { id: string; name: string; img?: string; title?: Mark; glimmers?: number[][]; terrain: Terrain[]; opens: (s: GameState) => boolean; marks: Record<string, Mark>; spots?: Record<string, Mark & { name: string; know: string; from: string }> }
const seen = (s: GameState, ...ids: string[]) => ids.some(id => !!visitOf(s, id));

export const MAPS: MapDef[] = [
  // a painted map (update 052: Gemini's image model, given Momo's reference picture; the marks sit on what it painted)
  { id: 'qianyu', name: 'Qianyu', img: 'map-qianyu', title: { x: 13.6, y: 10.5 }, terrain: [], opens: () => true,
    marks: {
      // each on a landmark the painting really has (checked on enlarged crops of the picture)
      coldpine: { x: 25.7, y: 14.5 },     // the red pagoda high in the north-west mountains
      hollowbell: { x: 69, y: 18.5 },     // the hall on the northern hill, behind its wall
      crimson: { x: 87, y: 23 },          // the red-roofed halls on the north-eastern hills
      village: { x: 17.7, y: 48.6 },      // the small cluster of humble roofs below the waterfall, south-west of the mountains
      county: { x: 43, y: 37.5 },         // the cluster of roofs around a hall further down
      capital: { x: 55, y: 41.5 },        // the great walled palace city
      riverfork: { x: 55.5, y: 73 },      // the walled town and its gate on the water
      blackmarsh: { x: 44, y: 82 },       // the houses at the edge of the marsh pools
      blacksilk: { x: 82, y: 71.5 },      // the manor hidden in the dark south-east hills
      // the roads out, at the edges: the neighbours, drawn as the way to them
      sunfall: { x: 8, y: 58, group: 'out' }, heng: { x: 96, y: 50, group: 'out' }, moling: { x: 9, y: 84, group: 'out' },
    } },
  { id: 'west', name: 'The western nations', img: 'map-west', terrain: [], opens: s => knows(s, 'place.moling') || knows(s, 'world.great_heng') || knows(s, 'world.sunfall') || seen(s, 'sunfall', 'heng', 'moling'),
    marks: {
      qianyu: { x: 48, y: 57, group: 'map' },                 // the green river country in the middle
      moling: { x: 9.5, y: 11.5 }, corpsecourt: { x: 13, y: 20 },   // the black city with green lanterns, and the court beside it
      kuquan: { x: 37.5, y: 44.5 }, yinsha: { x: 28.5, y: 54 },      // the round oasis; the dark huts west of it
      whitesea: { x: 10, y: 59 },                              // the field of bones
      sunfall: { x: 22, y: 80 }, sunhall: { x: 19, y: 68.5 },  // the walled pass in the red mountains; the camp with red flags
      heng: { x: 70, y: 50 }, hengcourt: { x: 82, y: 37 },     // the great walled kingdom; the white halls inside its wall
      wuya: { x: 52, y: 90, group: 'out' }, jiulu: { x: 96, y: 41, group: 'out' },
    },
    spots: { weeping: { x: 44, y: 12, name: 'the Weeping Valley', know: 'place.weeping_valley', from: 'moling' } } },
  { id: 'cangwu', name: 'Cangwu', img: 'map-cangwu', title: { x: 18, y: 6 }, terrain: [], opens: s => knows(s, 'world.central_land') || seen(s, 'jiulu', 'wuya') || !!s.flags.gateCrossed,   // whoever crossed the gate knows the world they came from
    marks: {
      west: { x: 9, y: 49, group: 'map' },                    // the small green lands at the west edge
      jiulu: { x: 52, y: 27 },                                 // the walled city at the north of the plain, where the roads meet
      luoyan: { x: 45, y: 44 }, chiyuan: { x: 25, y: 68 }, yunze: { x: 35, y: 58 },
      hanyue: { x: 61, y: 13.5 }, xuanqiong: { x: 68.5, y: 37 },
      frost: { x: 46, y: 6 }, thunder: { x: 88, y: 35 }, tomb: { x: 77, y: 67 },
      wuya: { x: 47, y: 78 }, isles: { x: 74, y: 81 },
    },
    spots: {
      severed: { x: 33, y: 80, name: 'the Severed Peak', know: 'place.severed_peak', from: 'chiyuan' },
      lake: { x: 56, y: 70, name: 'the Inverted Lake', know: 'place.inverted_lake', from: 'yunze' },
      weeping: { x: 14, y: 24, name: 'the Weeping Valley', know: 'place.weeping_valley', from: 'moling' },
    } },
  // the stars (update 052): the Azure Ember, once you know the stars have masters. For now only Cangwu is on it; the worlds
  // you reach through the gate will be added as they are built. Unknown worlds are only faint glimmers.
  { id: 'stars', name: 'The Azure Ember', img: 'map-stars', title: { x: 24, y: 11 }, terrain: [], opens: s => knows(s, 'world.azure_ember') || knows(s, 'world.alliance') || s.location === 'kuanglan',
    // sizes follow the World Bible plan: Cangwu medium; Kuanglan, the frontier desert world, a little smaller
    marks: { cangwu: { x: 17, y: 74, group: 'map', planet: 'planet-cangwu', size: 5.5 }, kuanglan: { x: 28, y: 50, planet: 'planet-desert', size: 4.6 } },
    glimmers: [[31, 63, 1.1], [53, 51, 1.8], [78, 34, 2.6], [66, 17, 1.2], [88, 70, 2.1], [22, 27, 1.5], [62, 80, 0.9], [38, 19, 1.9], [46, 34, 0.8], [84, 50, 1.0]] },
];
/** Which map a place belongs on (its own map, not a mark standing for a whole map). */
export const mapOf = (place: string) => MAPS.find(m => m.marks[place] && !m.marks[place].group)?.id;
/** A mark that stands for a whole map ("qianyu" on the western map, "west" on Cangwu's). */
export const MAP_MARKS: Record<string, string> = { qianyu: 'qianyu', west: 'west', cangwu: 'cangwu' };

/** The road network, for planning a route of several roads. `id` is the road choice in the scene at `from`. */
export interface Road { from: string; to: string; id: string; months: number }
const R = (from: string, to: string, id: string, months: number): Road => ({ from, to, id, months });
export const ROADS: Road[] = [
  R('village', 'riverfork', 'riverfork', 1), R('village', 'blackmarsh', 'marsh', 1), R('county', 'riverfork', 'riverfork', 1), R('county', 'blackmarsh', 'marsh', 1),
  R('riverfork', 'village', 'home', 1), R('riverfork', 'blackmarsh', 'marsh', 1), R('riverfork', 'capital', 'capital', 1), R('riverfork', 'moling', 'desert', 2),
  R('blackmarsh', 'riverfork', 'riverfork', 1), R('blackmarsh', 'village', 'home', 1),
  R('capital', 'riverfork', 'leave', 1), R('capital', 'sunfall', 'west', 1), R('capital', 'heng', 'heng', 2), R('capital', 'wuya', 'flysouth', 3),
  R('sunfall', 'capital', 'home', 1),
  R('moling', 'kuquan', 'kuquan', 1), R('moling', 'riverfork', 'home', 2), R('kuquan', 'moling', 'moling', 1), R('kuquan', 'riverfork', 'east', 1),
  R('heng', 'capital', 'home', 2), R('heng', 'wuya', 'south', 3), R('heng', 'jiulu', 'jiulu', 2),
  R('wuya', 'heng', 'home', 3), R('wuya', 'isles', 'fly', 1), R('isles', 'wuya', 'home', 1),
  R('jiulu', 'heng', 'home', 2), R('jiulu', 'thunder', 'thunder', 2),
  ...['luoyan', 'chiyuan', 'yunze', 'hanyue', 'xuanqiong'].flatMap(n => [R('jiulu', n, `to:${n}`, n === 'xuanqiong' ? 3 : n === 'yunze' || n === 'hanyue' ? 2 : 1), R(n, 'jiulu', 'jiulu', 1)]),
  R('thunder', 'kuanglan', 'gate', 1), R('kuanglan', 'thunder', 'home', 1),
  R('hanyue', 'frost', 'frost', 1), R('frost', 'hanyue', 'home', 1), R('thunder', 'jiulu', 'home', 2),
];
/** The shortest route in months over the road network: the list of roads, or null. */
export function route(from: string, to: string): Road[] | null {
  if (from === to) return [];
  const dist: Record<string, number> = { [from]: 0 }, prev: Record<string, Road> = {}, open = new Set([from]);
  while (open.size) {
    const here = [...open].sort((a, b) => dist[a] - dist[b])[0]; open.delete(here);
    if (here === to) break;
    for (const r of ROADS.filter(r => r.from === here)) {
      const d = dist[here] + r.months;
      if (dist[r.to] === undefined || d < dist[r.to]) { dist[r.to] = d; prev[r.to] = r; open.add(r.to); }
    }
  }
  if (!prev[to]) return null;
  const path: Road[] = []; for (let at = to; at !== from; at = prev[at].from) path.unshift(prev[at]);
  return path;
}

// ---------- travelling by the map (update 052) ----------
// The map never moves anyone itself. It finds the road choice the scene would offer right now, and runs that, so every
// rule a road has (a nation's gate, a writ, a ship fare, a sect that will not let you go, a fight in progress) still holds.
export const knownPlace = (s: GameState, id: string) => id === s.location || !!visitOf(s, id) || (!!ATLAS[id]?.know && knows(s, ATLAS[id].know!)) || roadsOut(s).has(id);
/** Where the roads you can see from here go. You are standing on them, so you know where they lead, even to a place you
 *  never heard of (someone carried to the desert still knows the road east goes back toward Riverfork). Fixes 2026-12-16:
 *  without this, every route home from such a place was "You do not know where that is". */
const outCache = new WeakMap<GameState, { key: string; out: Set<string> }>();
export function roadsOut(s: GameState): Set<string> {
  const key = `${s.location}|${s.scene.id}|${s.t}|${s.actions}`;
  const hit = outCache.get(s); if (hit && hit.key === key) return hit.out;
  let out = new Set<string>();
  if (!s.dead && s.scene.id === HUB[s.location]) { try { out = new Set(choicesOf(s).filter(c => c.to && c.to !== s.location).map(c => c.to!)); } catch { /* a scene that cannot list its choices offers no roads */ } }
  outCache.set(s, { key, out }); return out;
}
/** Whether you can set out at all from where you stand, and the roads the scene offers. */
export function travelFrom(s: GameState): { ok: boolean; why?: string; roads: ChoiceView[] } {
  if (s.dead) return { ok: false, why: 'You are dead.', roads: [] };
  if (s.combat) return { ok: false, why: 'You are in a fight.', roads: [] };
  if (s.scene.id !== HUB[s.location]) return { ok: false, why: 'Finish what is in front of you first.', roads: [] };
  const roads = choicesOf(s).filter(c => c.to && c.to !== s.location);
  if (!roads.length && s.sect) return { ok: false, why: 'You live at the sect now. Leaving it is not a road. It is a decision, and it has a price.', roads };
  return { ok: true, roads };
}
export interface Plan { ok: boolean; why?: string; choiceId?: string; route?: Road[]; months?: number }
/** Would the scene at `road.from` offer you this road, as you are now? (It asks the place's own scene: the same gates,
 *  fares, writs and sect rules.) Returns null if open, else why not. */
export function roadClosed(s: GameState, road: Road): string | null {
  const there = road.from === s.location ? s : ({ ...s, location: road.from, scene: { id: HUB[road.from] } } as GameState);
  let c: ChoiceView | undefined;
  try { c = choicesOf(there).find(x => x.id === road.id && x.to === road.to); } catch { return 'That road is not open to you.'; }
  if (!c) return 'That road is not open to you.';
  return c.locked || null;
}
/** How to get from here to `dest`, if you can: the first road to take, and the whole route. Every road on the way must be
 *  open to you as you are now (each place's scene is asked), and run through places you know. Each road is checked again
 *  when you get there, in case something changed on the way. */
export function planTo(s: GameState, dest: string): Plan {
  if (dest === s.location) return { ok: false, why: 'You are here.' };
  if (!knownPlace(s, dest)) return { ok: false, why: 'You do not know where that is.' };
  if (HUB[dest] && HUB[dest] === HUB[s.location]) return { ok: false, why: 'It is close enough to walk to and back. What there is to do there, you do from here.' };
  const from = travelFrom(s);
  if (!from.ok) return { ok: false, why: from.why };
  // shortest route over roads that are open and lead through known places
  const dist: Record<string, number> = { [s.location]: 0 }, prev: Record<string, Road> = {}, open = new Set([s.location]), done = new Set<string>();
  while (open.size) {
    const here = [...open].sort((a, b) => dist[a] - dist[b])[0]; open.delete(here); done.add(here);
    if (here === dest) break;
    for (const r of ROADS.filter(r => r.from === here && !done.has(r.to) && knownPlace(s, r.to))) {
      const d = dist[here] + r.months;
      if ((dist[r.to] === undefined || d < dist[r.to]) && roadClosed(s, r) === null) { dist[r.to] = d; prev[r.to] = r; open.add(r.to); }
    }
  }
  if (prev[dest]) {
    const path: Road[] = []; for (let at = dest; at !== s.location; at = prev[at].from) path.unshift(prev[at]);
    return { ok: true, choiceId: path[0].id, route: path, months: dist[dest] };
  }
  // why not: the plain route, and the first road on it that is closed to you
  const plain = route(s.location, dest);
  if (!plain) return { ok: false, why: 'You know of no road from here that leads there.' };
  if (plain.some(x => !knownPlace(s, x.to))) return { ok: false, why: 'You do not know the way. You have never heard what lies between here and there.' };
  if (!from.roads.length) return { ok: false, why: s.sect ? 'You belong to the sect. You cannot just leave.' : 'No road leads out from here that you can take now.' };
  for (const r of plain) { const why = roadClosed(s, r); if (why) return { ok: false, why: r.from === s.location ? why : `On the way there: ${why}`, route: plain }; }
  return { ok: false, why: 'That road is not open to you from here, not now.' };
}
