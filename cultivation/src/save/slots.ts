// Ten save slots, autosave, a "moment before" copy for Dao Seekers, export/import, and the graveyard.
import { get, set, del } from './store';
import { migrate } from './migrations';
import { summary } from '../engine/game';
import type { GameState } from '../engine/state';

export const SLOTS = 10;
export interface SlotData { state: GameState; prev?: GameState; savedAt: number; playSeconds: number }
export interface SlotInfo { slot: number; empty: boolean; info?: ReturnType<typeof summary>; savedAt?: number; playSeconds?: number; corrupt?: string }
export interface Grave { name: string; epitaph: string; age: number; date: string; diedAt: number; chronicle: string[] }

export async function listSlots(): Promise<SlotInfo[]> {
  const out: SlotInfo[] = [];
  for (let i = 0; i < SLOTS; i++) {
    const d = await get<SlotData>(`slot:${i}`);
    if (!d) { out.push({ slot: i, empty: true }); continue; }
    try { out.push({ slot: i, empty: false, info: summary(migrate(d.state)), savedAt: d.savedAt, playSeconds: d.playSeconds }); }
    catch (e) { out.push({ slot: i, empty: false, corrupt: (e as Error).message }); }
  }
  return out;
}
export async function loadSlot(slot: number): Promise<SlotData | undefined> {
  const d = await get<SlotData>(`slot:${slot}`);
  if (!d) return undefined;
  return { ...d, state: migrate(d.state), prev: d.prev ? migrate(d.prev) : undefined };
}
/** Save a state; `prev` is the state before the last action, kept so a Dao Seeker can undo a death. */
export async function saveSlot(slot: number, state: GameState, prev: GameState | undefined, playSeconds: number) {
  await set(`slot:${slot}`, { state, prev: state.mode === 'seeker' ? prev : undefined, savedAt: Date.now(), playSeconds } satisfies SlotData);
  await set('lastSlot', slot);
}
export const deleteSlot = async (slot: number) => { await del(`slot:${slot}`); await del(`marks:${slot}`); };

// ---------- save points (update 043, 044): numbered slots like a visual novel's. Save the moment of a choice into as
// many as you like, try one road, come back and try another. Each life (save slot) has its own row of them. ----------
export interface SavePoint { id: number; pos: number; label: string; choosing?: string; savedAt: number; state: GameState; playSeconds: number }
export const MAX_POINTS = 24;
export async function listPoints(slot: number): Promise<SavePoint[]> {
  const list = (await get<SavePoint[]>(`marks:${slot}`)) || [];
  list.forEach((p, i) => { if (p.pos === undefined) p.pos = i; });              // update-043 points had no numbers: keep their order
  return list.sort((a, b) => a.pos - b.pos);
}
/** Save into a numbered place, overwriting whatever was there. */
export async function savePointAt(slot: number, pos: number, state: GameState, label: string, choosing: string, playSeconds: number) {
  const list = (await listPoints(slot)).filter(p => p.pos !== pos);
  list.push({ id: Date.now(), pos, label, choosing, savedAt: Date.now(), state, playSeconds });
  await set(`marks:${slot}`, list.sort((a, b) => a.pos - b.pos));
}
/** The first empty place (or the oldest, if all are full). */
export async function freePos(slot: number) {
  const list = await listPoints(slot);
  for (let i = 0; i < MAX_POINTS; i++) if (!list.some(p => p.pos === i)) return i;
  return list.reduce((a, b) => (a.savedAt <= b.savedAt ? a : b)).pos;
}
export async function loadPoint(slot: number, id: number) { const p = (await listPoints(slot)).find(x => x.id === id); return p ? { ...p, state: migrate(p.state) } : undefined; }
export async function deletePoint(slot: number, id: number) { await set(`marks:${slot}`, (await listPoints(slot)).filter(x => x.id !== id)); }
export const clearPoints = (slot: number) => del(`marks:${slot}`);
export const lastSlot = () => get<number>('lastSlot');

export function exportText(d: SlotData) {
  return JSON.stringify({ game: 'withered-bones', ...d }, null, 1);
}
export function importText(text: string): SlotData {
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error('That file is not a save (it is not JSON).'); }
  if (raw.game !== 'withered-bones' || !raw.state) throw new Error('That file is not a Withered Bones save.');
  return { state: migrate(raw.state), prev: raw.prev ? migrate(raw.prev) : undefined, savedAt: raw.savedAt || Date.now(), playSeconds: raw.playSeconds || 0 };
}

export async function graveyard(): Promise<Grave[]> { return (await get<Grave[]>('graveyard')) || []; }
export async function bury(s: GameState, date: string) {
  const list = await graveyard();
  const epitaph = s.textCache?.epitaph || s.epitaph || '';
  const old = list.find(g => g.diedAt === s.t && g.name === s.char.name);
  if (old) { if (old.epitaph !== epitaph) { old.epitaph = epitaph; await set('graveyard', list); } return; }
  list.unshift({ name: s.char.name, epitaph, age: Math.floor(s.char.ageMonths / 12), date, diedAt: s.t, chronicle: s.chronicle.map(e => `Age ${e.age}: ${e.text}`) });
  await set('graveyard', list.slice(0, 100));
}
