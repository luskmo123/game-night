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
export const deleteSlot = (slot: number) => del(`slot:${slot}`);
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
