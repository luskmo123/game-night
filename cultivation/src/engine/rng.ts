// Seeded RNG (mulberry32). The whole state is one uint32 kept in the save,
// so the same seed + the same actions always give the same story.
import type { GameState } from './state';

export function seedFrom(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1;
}

/** A float in [0, 1). Advances the state's RNG. */
export function rand(s: GameState): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (s: GameState, lo: number, hi: number) => lo + Math.floor(rand(s) * (hi - lo + 1));
export const chance = (s: GameState, p: number) => rand(s) < p;
export function pick<T>(s: GameState, list: readonly T[]): T { return list[Math.floor(rand(s) * list.length)]; }
export function weighted<T>(s: GameState, list: readonly { w: number; v: T }[]): T {
  const total = list.reduce((n, x) => n + Math.max(0, x.w), 0);
  let r = rand(s) * total;
  for (const x of list) { r -= Math.max(0, x.w); if (r < 0) return x.v; }
  return list[list.length - 1].v;
}
/** Roughly bell-shaped 1..100 around `mean`. */
export function bell(s: GameState, mean = 50, spread = 15): number {
  const v = mean + ((rand(s) + rand(s) + rand(s)) / 3 - 0.5) * spread * 4;
  return Math.max(1, Math.min(100, Math.round(v)));
}
