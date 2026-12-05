import { genericFace } from './attire';
import type { GameState, Npc } from '../engine/state';
const age = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
/** Faces change with a life: grown up, an aura after Foundation, a wall broken, a mine survived, old age.
 *  Only changes the game can really cause get a picture. First match wins. */
export const FACES: Record<string, { img: string; when: (s: GameState, n: Npc) => boolean }[]> = {
  rival: [{ img: 'npc-rival-foundation', when: (s, n) => (n.layer ?? 0) >= 16 }, { img: 'npc-rival-grown', when: (s, n) => age(s, n) >= 24 }],
  tielan: [{ img: 'npc-tielan-foundation', when: (s, n) => (n.layer ?? 0) >= 16 }, { img: 'npc-tielan-grown', when: (s, n) => age(s, n) >= 24 }],
  linque: [{ img: 'npc-linque-foundation', when: (s, n) => (n.layer ?? 0) >= 16 }, { img: 'npc-linque-grown', when: (s, n) => age(s, n) >= 28 }],
  ding: [{ img: 'npc-ding-grown', when: (s, n) => age(s, n) >= 23 }],
  flea: [{ img: 'npc-flea-grown', when: (s, n) => age(s, n) >= 17 }],
  lu: [{ img: 'npc-lu-mine', when: s => (s.enemies || []).some(e => e.id === 'lu' && e.grudge) }, { img: 'npc-lu-free', when: (s, n) => (n.layer ?? 0) >= 10 }],
  boxer: [{ img: 'npc-boxer-old', when: (s, n) => age(s, n) >= 58 }],
};
/** The face a person has NOW. */
export function faceOf(s: GameState, n: Npc): string {
  if (!n.face) return genericFace(s, n);   // anyone without their own portrait: the closest from the library (data/attire.ts)
  for (const v of FACES[n.face.replace(/^npc-/, '')] || []) if (v.when(s, n)) return v.img;
  return n.face;
}

// Named people who have a portrait (public/img/npc-<id>.webp). The face belongs to the PERSON (npc.face),
// so a successor who takes the same post does not wear the dead one's face.
export const PORTRAITS = new Set(['lu', 'fan', 'elder', 'guo', 'ding', 'bao', 'yan', 'tielan', 'mao', 'kong', 'wu', 'shu', 'gu', 'nine', 'linque', 'boxer', 'teacher', 'rival', 'flea',
  'tan', 'shan', 'ma', 'zhu', 'lou',
  'chiyang', 'pang', 'shiwu', 'he', 'kulou', 'shuang', 'wei', 'qingxue', 'liu']);
export const faceFor = (id: string) => (PORTRAITS.has(id) ? `npc-${id}` : undefined);
/** Named cultivators keep climbing while you live: [layer at first meeting, layers per year]. */
export const CLIMBERS: Record<string, [number, number]> = {
  rival: [4, 0.6], tielan: [2, 0.5], linque: [3, 0.3], guo: [5, 0.25], lu: [9, 0.05], ding: [1, 0.2], shu: [0, 0],
};
