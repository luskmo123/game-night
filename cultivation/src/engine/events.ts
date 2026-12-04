// Data-driven random events: { id, scene, weight, cond, cooldown, once }.
import type { GameState } from './state';
import { rand, chance } from './rng';
import { goto } from './core';

export interface EventDef {
  id: string;
  scene: string;                     // the scene that plays the event
  pool: string;               // where it can happen: a location id, 'hills', or 'sect:<id>'
  weight: number | ((s: GameState) => number);
  cond?: (s: GameState) => boolean;
  cooldown?: number;                 // months before it may happen again
  once?: boolean;
}
export const EVENTS: EventDef[] = [];
export function defineEvent(e: EventDef) { EVENTS.push(e); return e; }

export function eligible(s: GameState, pool: string) {
  return EVENTS.filter(e => e.pool === pool && (!e.once || !s.flags[`ev:${e.id}`]) && (s.cooldowns[e.id] || 0) <= s.t && (!e.cond || e.cond(s)));
}
/** With probability p, start a random eligible event from the pool. Returns true if one started. */
export function rollEvent(s: GameState, pool: string, p: number): boolean {
  if (!chance(s, p)) return false;
  const list = eligible(s, pool).map(e => ({ e, w: typeof e.weight === 'function' ? e.weight(s) : e.weight })).filter(x => x.w > 0);
  if (!list.length) return false;
  let r = rand(s) * list.reduce((n, x) => n + x.w, 0), ev = list[0].e;
  for (const x of list) { r -= x.w; if (r < 0) { ev = x.e; break; } }
  s.flags[`ev:${ev.id}`] = (s.flags[`ev:${ev.id}`] || 0) + 1;
  s.cooldowns[ev.id] = s.t + (ev.cooldown ?? 24);
  goto(s, ev.scene);
  return true;
}
