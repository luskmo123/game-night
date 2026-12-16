// SOULS (update 056; docs/REGRESSION.md §9). A soul is what plays: its name, how its lives end (Regression or Mortal's
// Path), its Soul Remnant and Soul Level (step 2b), the lives it has lived, and the life in progress, if any.
// Autosave after every action, Continue to exactly that moment; no loading of older moments. Old save slots become
// souls once, and nothing is lost.
import { get, set, del } from './store';
import { migrate } from './migrations';
import { summary } from '../engine/game';
import type { GameState } from '../engine/state';
import type { SlotData } from './slots';
import { reckon, emptyLedger, type Ledger, type Line } from '../engine/reckoning';
import type { Birth } from '../engine/game';
import { GIFT, memorySlots } from '../data/gifts';
import { KNOW } from '../data/knowledge';
import { textOf } from '../engine/knowledge';

export const SOUL_MAX = 5;
export type SoulMode = 'regression' | 'mortal';
/** One life that has ended, as the soul keeps it. */
export interface PastLife { name: string; age: number; realm: string; stage: number; date: string; epitaph: string; diedAt: number; remnant: number; lines?: Line[]; birth?: Birth }
/** A memory the soul holds for the next life (believed: Clear Remembering). */
export interface Held { id: string; believed: boolean }
export interface Soul {
  id: string; name: string; mode: SoulMode; created: number;
  remnant: number;          // Soul Remnant to spend (step 2b/2c)
  earned: number;           // all Soul Remnant ever earned: Soul Level comes from this (REGRESSION.md §8)
  gifts: Record<string, number>;
  lives: PastLife[];        // oldest first
  terms: string[];          // every word the soul ever confirmed, in any life (§1.6: the soul may use them outside a life)
  ledger?: Ledger;          // what the soul has done across its lives: firsts are paid once, repeated deeds less (engine/reckoning.ts)
  held?: Held[];            // what it refused to forget, for the next life (update 058)
  choose?: { life: string; options: { id: string; text: string }[] };   // a death's memories, still to be chosen from
  cradles?: Cradle[];       // cradles offered for the next life: rolled once, kept until it begins (no rolling again by looking again)
}
export interface Cradle { place: 'reed' | 'county'; background: string }
/** A soul and the life it is living now (none between lives, or after a Mortal's one life). */
export interface SoulSlot { soul: Soul; life?: SlotData }

const KEY = (id: string) => `soul:${id}`;
const newId = () => `soul-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
const index = async () => (await get<string[]>('souls')) || [];

export function makeSoul(name: string, mode: SoulMode): Soul {
  return { id: newId(), name: name.trim().slice(0, 32) || 'A nameless soul', mode, created: Date.now(), remnant: 0, earned: 0, gifts: {}, lives: [], terms: [] };
}
/** Soul Level from all Soul Remnant ever earned (REGRESSION.md §8; to tune). */
export const LEVELS = [0, 30, 80, 160, 300, 500, 800, 1200, 1700, 2400];
export const soulLevel = (s: Soul) => LEVELS.filter(x => s.earned >= x).length - 1;

export interface SoulView { soul: Soul; life?: ReturnType<typeof summary>; savedAt?: number; playSeconds?: number; corrupt?: string }
export async function listSouls(): Promise<SoulView[]> {
  await migrateOldSlots();
  const out: SoulView[] = [];
  for (const id of await index()) {
    const d = await get<SoulSlot>(KEY(id));
    if (!d) continue;
    if (!d.life) { out.push({ soul: d.soul }); continue; }
    try { out.push({ soul: d.soul, life: summary(migrate(d.life.state)), savedAt: d.life.savedAt, playSeconds: d.life.playSeconds }); }
    catch (e) { out.push({ soul: d.soul, corrupt: (e as Error).message }); }
  }
  return out;
}
export async function loadSoul(id: string): Promise<SoulSlot | undefined> {
  const d = await get<SoulSlot>(KEY(id));
  if (!d) return undefined;
  return d.life ? { soul: d.soul, life: { ...d.life, state: migrate(d.life.state), prev: undefined } } : { soul: d.soul };
}
/** Save the soul (and its life). There is no "moment before": nothing older is ever kept. */
export async function saveSoul(d: SoulSlot) {
  const ids = await index();
  if (!ids.includes(d.soul.id)) await set('souls', [...ids, d.soul.id]);
  await set(KEY(d.soul.id), d.life ? { soul: d.soul, life: { state: d.life.state, savedAt: Date.now(), playSeconds: d.life.playSeconds } } : { soul: d.soul });
  await set('lastSoul', d.soul.id);
}
export async function canMakeSoul() { return (await index()).length < SOUL_MAX; }
export async function releaseSoul(id: string) {
  await set('souls', (await index()).filter(x => x !== id));
  await del(KEY(id));
  if ((await get<string>('lastSoul')) === id) await del('lastSoul');
}
export const lastSoul = () => get<string>('lastSoul');
export const setLastSoul = (id: string) => set('lastSoul', id);

/** Has the soul already kept this life? (Then it is never counted twice.) */
export const keeps = (soul: Soul, s: GameState) => soul.lives.some(l => l.diedAt === s.t && l.name === s.char.name);
/** A life has ended: the soul keeps it (and the words it confirmed). */
export function keepLife(soul: Soul, s: GameState, date: string, remnant = 0, lines?: Line[]): Soul {
  if (keeps(soul, s)) return soul;
  const terms = [...new Set([...soul.terms, ...(s.knowledge?.knownTerms || [])])];
  return { ...soul, terms, lives: [...soul.lives, { name: s.char.name, age: Math.floor(s.char.ageMonths / 12), realm: s.char.realm, stage: s.char.stage, date, epitaph: s.textCache?.epitaph || s.epitaph || '', diedAt: s.t, remnant, ...(lines ? { lines } : {}), ...(s.flags.birth ? { birth: { ...s.flags.birth } } : {}) }] };
}
/** The end of a life, for the soul: a Regression soul is reckoned (Soul Remnant earned, the ledger grows); a Mortal
 *  soul keeps the life and earns nothing (REGRESSION.md §4). Counted once: a life already kept is returned unchanged. */
export function closeLife(soul: Soul, s: GameState, date: string): { soul: Soul; lines: Line[]; total: number; levelBefore: number } {
  const levelBefore = soulLevel(soul);
  if (keeps(soul, s)) return { soul, lines: [], total: 0, levelBefore };
  if (soul.mode !== 'regression') return { soul: keepLife(soul, s, date), lines: [], total: 0, levelBefore };
  const r = reckon(s, soul.ledger || emptyLedger());
  const kept = keepLife({ ...soul, remnant: soul.remnant + r.total, earned: soul.earned + r.total, ledger: r.ledger, held: [], choose: { life: s.char.name, options: memoryOptions(s) } }, s, date, r.total, r.lines);
  return { soul: kept, lines: r.lines, total: r.total, levelBefore };
}
/** What a dying life may hold on to: what it knew for certain that it did not simply grow up knowing (REGRESSION.md §5). */
export function memoryOptions(s: GameState) {
  const childhood = (s.flags.childhood || {}) as Record<string, string>;
  return Object.values(s.knowledge.records).filter(r => r.status === 'confirmed' && childhood[r.id] !== 'confirmed' && KNOW[r.id])
    .map(r => ({ id: r.id, text: textOf(KNOW[r.id], 'confirmed') }));
}
/** Choose what to refuse to forget (up to the slots the soul has). The first ranks of Clear Remembering make them believed. */
export function holdMemories(soul: Soul, ids: string[]): Soul {
  const allowed = new Set((soul.choose?.options || []).map(o => o.id));
  const pick = [...new Set(ids)].filter(id => allowed.has(id)).slice(0, memorySlots(soul.gifts));
  const clear = soul.gifts.clear || 0;
  const { choose: _gone, ...rest } = soul;
  return { ...rest, held: pick.map((id, i) => ({ id, believed: i < clear })) };
}
// ---------- gifts (REGRESSION.md §6) ----------
export const giftRank = (soul: Soul, id: string) => soul.gifts[id] || 0;
/** Why the next rank of a gift cannot be bought now, or null if it can. */
export function whyNotGift(soul: Soul, id: string): string | null {
  const g = GIFT[id]; if (!g) return 'There is no such gift.';
  if (soul.mode !== 'regression') return 'Only a soul that returns can hold on to anything.';
  const r = giftRank(soul, id);
  if (r >= g.costs.length) return 'Held as firmly as it can be.';
  const need = g.level?.[r] || 0;
  if (soulLevel(soul) < need) return `Opens at Soul Level ${need}.`;
  if (soul.remnant < g.costs[r]) return `Needs ${g.costs[r]} Soul Remnant.`;
  return null;
}
export function buyGift(soul: Soul, id: string): Soul {
  const why = whyNotGift(soul, id); if (why) throw new Error(why);
  const r = giftRank(soul, id);
  return { ...soul, remnant: soul.remnant - GIFT[id].costs[r], gifts: { ...soul.gifts, [id]: r + 1 } };
}

// ---------- old saves become souls (once) ----------
const OLD_SLOTS = 10;
/** Every life in the old save slots becomes a soul with that life, named after its character. A life that had ended
 *  becomes the soul's first past life (a Regression soul is then between lives; a Mortal one has lived its life).
 *  Save points were for loading older moments, which souls do not do; they are left where they are, unused. */
export async function migrateOldSlots(): Promise<number> {
  if (await get<boolean>('souls:migrated')) return 0;
  let made = 0;
  for (let i = 0; i < OLD_SLOTS; i++) {
    const d = await get<SlotData>(`slot:${i}`);
    if (!d) continue;
    let state: GameState;
    try { state = migrate(d.state); } catch { continue; }   // unreadable: left untouched, never deleted
    const mode: SoulMode = state.mode === 'mortal' ? 'mortal' : 'regression';
    state.mode = mode;
    let soul = makeSoul(state.char.name || `Soul ${i + 1}`, mode);
    soul.created = d.savedAt || Date.now();
    if (state.dead) { soul = keepLife(soul, state, ''); await saveSoul({ soul }); }
    else await saveSoul({ soul, life: { state, savedAt: d.savedAt, playSeconds: d.playSeconds || 0 } });
    made++;
  }
  await set('souls:migrated', true);
  return made;
}

// ---------- export / import of a whole soul ----------
export function exportSoulText(d: SoulSlot) {
  return JSON.stringify({ game: 'withered-bones', kind: 'soul', soul: d.soul, life: d.life ? { state: d.life.state, savedAt: d.life.savedAt, playSeconds: d.life.playSeconds } : undefined }, null, 1);
}
/** Read a soul file (or an old single-life save, which becomes a new soul). It always goes into a new place: an import
 *  never replaces a soul that is already here (REGRESSION.md §4.1). */
export async function importSoulText(text: string): Promise<SoulSlot> {
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error('That file is not a save (it is not JSON).'); }
  if (raw?.game !== 'withered-bones') throw new Error('That file is not a Withered Bones save.');
  if (!(await canMakeSoul())) throw new Error(`There is room for ${SOUL_MAX} souls. Release one first.`);
  if (raw.kind === 'soul' && raw.soul?.id) {
    if ((await index()).includes(raw.soul.id)) throw new Error('This soul is already here. A soul cannot be in two places.');
    const life = raw.life?.state ? { state: migrate(raw.life.state), savedAt: raw.life.savedAt || Date.now(), playSeconds: raw.life.playSeconds || 0 } : undefined;
    const soul: Soul = { ...makeSoul(raw.soul.name || 'A soul', raw.soul.mode === 'mortal' ? 'mortal' : 'regression'), ...raw.soul };
    return { soul, life };
  }
  if (!raw.state) throw new Error('That file is not a Withered Bones save.');
  const state = migrate(raw.state);
  const soul = makeSoul(state.char.name || 'A soul', state.mode === 'mortal' ? 'mortal' : 'regression');
  state.mode = soul.mode;
  return { soul, life: { state, savedAt: raw.savedAt || Date.now(), playSeconds: raw.playSeconds || 0 } };
}

/** The cradles this soul is offered for its next life (Three Cradles: 3, then 5). Rolled once and kept on the soul. */
export function cradlesFor(soul: Soul, roll: () => number, backgrounds: string[]): Soul {
  const n = (soul.gifts.cradles || 0) >= 2 ? 5 : (soul.gifts.cradles || 0) >= 1 ? 3 : 0;
  if (!n || (soul.cradles && soul.cradles.length === n)) return soul;
  const all: Cradle[] = backgrounds.flatMap(b => (['reed', 'county'] as const).map(place => ({ place, background: b })));
  const out: Cradle[] = [];
  while (out.length < Math.min(n, all.length)) { const c = all.splice(Math.floor(roll() * all.length), 1)[0]; out.push(c); }
  return { ...soul, cradles: out };
}
