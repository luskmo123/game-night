// Consequences persist (CLAUDE.md §2.7, §8.2): kill a man and his people remember; spare one and he may
// come back a century later, stronger, to repay you or to finish it. They cultivate off-screen while you live.
import type { GameState, Enemy } from './state';

/** Record someone who will remember. Returns the record (one per id; a new deed replaces the old one). */
export function remembered(s: GameState, e: { id: string; name: string; why: string; grudge: boolean; layer: number; growth?: number }): Enemy {
  s.enemies ??= [];
  const old = s.enemies.find(x => x.id === e.id && !x.done);
  if (old) { Object.assign(old, { why: e.why, grudge: e.grudge }); return old; }
  const rec: Enemy = { id: e.id, name: e.name, why: e.why, grudge: e.grudge, since: s.t, layer: e.layer, growth: e.growth ?? 1.2, warned: false, done: false };
  s.enemies.push(rec);
  return rec;
}
/** How strong they are now: they kept cultivating while you lived your life. 16+ means Foundation. */
export const layerNow = (s: GameState, e: Enemy) => Math.min(22, Math.round(e.layer + (e.growth * (s.t - e.since)) / 120));
export const yearsSince = (s: GameState, e: Enemy) => Math.floor((s.t - e.since) / 12);
/** The one whose time has come, if any (oldest first). */
export function due(s: GameState, grudge: boolean, minYears: number, warned?: boolean) {
  // the dead send nothing (records made in fights are keyed like 'spared:x:t', so match the person by name too)
  const deadNames = new Set(Object.values(s.npcs).filter(n => !n.alive).map(n => n.name)), liveNames = new Set(Object.values(s.npcs).filter(n => n.alive).map(n => n.name));
  for (const e of s.enemies || []) if (!e.done && ((s.npcs[e.id] && !s.npcs[e.id].alive) || (deadNames.has(e.name) && !liveNames.has(e.name)))) e.done = true;
  return (s.enemies || []).find(e => !e.done && e.grudge === grudge && yearsSince(s, e) >= minYears && (warned === undefined || e.warned === warned));
}
