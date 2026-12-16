// ECHOES OF PAST LIVES (Regression step 2d; docs REGRESSION.md §5, §6.1). What a life leaves in the soul besides the
// memories it chose: how it ended, the faces it knew well, the arts its hands learned, the places it stood in, the
// walls it broke and the laws it found. The soul keeps all of it; only the gifts decide what comes back, and how.
// Nothing here is power: a warning, a face, a shorter road to what was already earned once. Pure: no UI, no saves.
import type { GameState } from './state';
import { PEOPLE } from '../data/people';

export interface Face { name: string; opinion: number; family?: boolean }
export interface Echo {
  killer?: { foe?: string; npc?: string; name?: string; cause: string };   // the last death only
  faces?: Record<string, Face>;    // named people the soul knew well, by id (the last life that knew them wins)
  arts?: string[];                 // techniques mastered in any life
  places?: string[];               // place records ever confirmed
  walls?: string[];                // walls ever broken (cultivation.wallKey)
  laws?: string[];                 // laws of heaven ever found (data/secrets.ts)
}
const FACES_KEPT = 12;
const uniq = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])];

/** What this life leaves behind. */
export function echoOf(s: GameState): Echo {
  // the fight that killed you, if a fight did (a Nascent Soul that fled its body and died later of something else: not that fight)
  const cause = String(s.flags.deathCause || ''), k0 = s.flags.killer as Echo['killer'] | undefined;
  const k = k0 && k0.cause === cause ? k0 : undefined;
  const faces: Record<string, Face> = {};
  for (const n of Object.values(s.npcs)) {
    if (!n.met || Math.abs(n.opinion) < 30 || !(PEOPLE[n.id] || n.family)) continue;
    faces[n.id] = { name: n.name, opinion: n.opinion, ...(n.family ? { family: true } : {}) };
  }
  return {
    ...(cause ? { killer: { ...(k || {}), cause } } : {}),
    faces,
    arts: [...s.char.arts],
    places: Object.values(s.knowledge.records).filter(r => r.id.startsWith('place.') && r.status === 'confirmed').map(r => r.id),
    walls: [...((s.flags.walls || []) as string[])],
    laws: [...(s.char.secrets || [])],
  };
}

/** The soul's echoes after one more life: the killer is the last one's; the rest add up. */
export function mergeEcho(old: Echo = {}, life: Echo): Echo {
  const faces = Object.entries({ ...(old.faces || {}), ...(life.faces || {}) })
    .sort((a, b) => Math.abs(b[1].opinion) - Math.abs(a[1].opinion)).slice(0, FACES_KEPT);
  return {
    ...(life.killer ? { killer: life.killer } : {}),
    faces: Object.fromEntries(faces),
    arts: uniq(old.arts, life.arts), places: uniq(old.places, life.places),
    walls: uniq(old.walls, life.walls), laws: uniq(old.laws, life.laws),
  };
}

/** What comes back into a new life, by the soul's gifts. Undefined when nothing does. */
export function echoForLife(echo: Echo | undefined, gifts: Record<string, number>): Echo | undefined {
  if (!echo) return undefined;
  const out: Echo = {};
  if (gifts.face && echo.killer) out.killer = { ...echo.killer };
  if (gifts.faces && echo.faces) out.faces = Object.fromEntries(Object.entries(echo.faces).slice(0, gifts.faces >= 2 ? 5 : 2));
  if (gifts.hands && echo.arts?.length) out.arts = [...echo.arts];
  if (gifts.dreams && echo.places?.length) out.places = [...echo.places];
  if (gifts.dao && echo.walls?.length) out.walls = [...echo.walls];
  if ((gifts.dao || 0) >= 2 && echo.laws?.length) out.laws = [...echo.laws];
  return Object.keys(out).length ? out : undefined;
}

/** How someone felt about you, in another life. */
export const feltWord = (opinion: number) =>
  opinion >= 60 ? 'loved you' : opinion >= 30 ? 'was your friend' : opinion <= -60 ? 'wanted you dead' : 'hated you';
/** The echo this life carries (set at birth by game.newLife). */
export const echoIn = (s: GameState) => s.flags.echo as Echo | undefined;
