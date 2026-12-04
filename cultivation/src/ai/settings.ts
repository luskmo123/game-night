// AI settings, the player's key and monthly usage. Stored on this device only, apart from every save
// (docs/AI_NARRATOR.md §7): the key is never part of GameState, saves, exports or logs.
import { get, set, del } from '../save/store';
import { AiClient, DEFAULT_SETTINGS, type AiSettings, type Usage, type FetchLike } from './client';

const K_SETTINGS = 'ai:settings', K_KEY = 'ai:key', K_USAGE = 'ai:usage';

export async function loadSettings(): Promise<AiSettings> { return { ...DEFAULT_SETTINGS, ...((await get<AiSettings>(K_SETTINGS)) || {}) }; }
export async function saveSettings(s: AiSettings) { await set(K_SETTINGS, s); }
export async function loadKey(): Promise<string> { return (await get<string>(K_KEY)) || ''; }
export async function saveKey(k: string) { if (k) await set(K_KEY, k); else await del(K_KEY); }
export async function loadUsage(): Promise<Usage | undefined> { return get<Usage>(K_USAGE); }
export async function saveUsage(u: Usage) { await set(K_USAGE, u); }

/** A client for this session, or null when the narrator is off. */
export async function makeClient(): Promise<AiClient | null> {
  const s = await loadSettings();
  if (!s.enabled) return null;
  const f: FetchLike = (url, init) => fetch(url, init) as any;
  return new AiClient(s, await loadKey(), { fetch: f, now: () => Date.now() }, await loadUsage());
}
