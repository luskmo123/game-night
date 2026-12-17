// The leaderboard, from the game's side (Regression step 3; REGRESSION.md §10; the server is leaderboard.js at the repo
// root). The soul sends its best when a life ends, when a breakthrough beats its record, and whenever its home opens
// (so a send that failed, offline or too soon, is tried again later). Nothing about the player is sent but the soul's
// chosen name and its random id; the board never sends ids back.
import type { GameState } from '../engine/state';
import { bestOf } from '../engine/peak';
import type { Soul } from './souls';

const API = '/api/withered';
export interface Entry { soul: string; name: string; mode: Soul['mode']; realm: string; stage: number; life: number; age: number; lives: number }
export interface Row { rank: number; name: string; realm: string; stage: number; life: number; age: number; lives: number; you?: true }
export interface Board { mode: Soul['mode']; total: number; rows: Row[]; you?: Row }

/** What this soul would post now (nothing before it has stood anywhere). Lives: the lives it has ended. */
export function entryOf(soul: Soul, living?: GameState): Entry | undefined {
  const lived = soul.lives.length;
  const live = living && !living.dead && !soul.lives.some(l => l.diedAt === living.t && l.name === living.char.name) ? living : undefined;
  const b = bestOf(soul.lives, live);
  if (!b) return undefined;
  return { soul: soul.id, name: soul.name, mode: soul.mode, realm: b.realm, stage: b.stage, life: soul.mode === 'mortal' ? 1 : b.life, age: b.age, lives: soul.mode === 'mortal' ? Math.min(lived, 1) : lived };
}

const sentKey = (id: string) => `wb:posted:${id}`;
const sameAs = (e: Entry) => JSON.stringify([e.name, e.realm, e.stage, e.life, e.age, e.lives]);
/** Send the soul's best, unless the board already has exactly this. Never throws; answers whether it was sent. */
export async function postBest(soul: Soul, living?: GameState): Promise<boolean> {
  const e = entryOf(soul, living);
  if (!e || typeof fetch === 'undefined') return false;
  try { if (localStorage.getItem(sentKey(soul.id)) === sameAs(e)) return false; } catch { /* storage blocked: send anyway */ }
  try {
    const r = await fetch(`${API}/score`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e) });
    // refused for good (a copy with fewer lives, an impossible entry): remember it too, so it is not sent on every visit
    if (r.ok || r.status === 400 || r.status === 409) { try { localStorage.setItem(sentKey(soul.id), sameAs(e)); } catch { /* ignore */ } }
    return r.ok;
  } catch { return false; }
}

/** One board, and where this soul stands on it. Throws a plain sentence when the board cannot be reached. */
export async function fetchBoard(mode: Soul['mode'], soulId: string): Promise<Board> {
  let r: Response;
  try { r = await fetch(`${API}/board?mode=${mode}&soul=${encodeURIComponent(soulId)}`, { cache: 'no-store' }); }
  catch { throw new Error('The board cannot be reached. Are you offline?'); }
  if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('The board cannot be reached just now.');
  return r.json();
}
