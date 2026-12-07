// Breathing methods (the first pages of a cultivation manual). Each sect teaches its own.
import type { Element } from '../engine/state';
export interface Manual { id: string; name: string; desc: string; grade: number; element?: Element; sect?: string; taint?: number }   // taint: how much grey it pulls in (1 = normal)
/** A breathing method's grade (update 043), from how fast it carries you: below 0.8 a flawed Yellow, to 1.2 Yellow,
 *  to 1.6 Profound, to 1.9 Earth, above that Heaven. Torn or copied pages are flawed; the best of a grade is fine or perfect. */
export function methodGrade(m: Manual): { rank: number; quality: 'flawed' | 'common' | 'fine' | 'perfect' } {
  const g = m.grade;
  const rank = g < 1.25 ? 1 : g < 1.65 ? 2 : g < 1.95 ? 3 : 4;
  const quality = g < 0.8 ? 'flawed' : (rank === 1 && g >= 1.1) || (rank === 2 && g >= 1.5) ? 'fine' : 'common';
  return { rank, quality };
}
export const MANUALS: Record<string, Manual> = {
  pineBreath: { id: 'pineBreath', name: 'Cold Pine Breathing, first three layers', desc: 'Six pages of thin paper, the corners soft from a hundred thumbs. Breathe like a pine in winter: slowly, and never all the way.', grade: 1, element: 'wood', sect: 'coldpine' },
  furnaceBreath: { id: 'furnaceBreath', name: 'Furnace Breath', desc: 'A copper plate engraved with nine breaths. Each breath is meant to be taken beside a fire.', grade: 1.15, element: 'fire', sect: 'crimson' },
  bellSilence: { id: 'bellSilence', name: 'The Silence Between Two Bells', desc: 'There is no page. A monk says the words once, and you must remember them.', grade: 1, element: 'metal', sect: 'hollowbell' },
  silkThread: { id: 'silkThread', name: 'Silk-Thread Breathing', desc: 'A strip of black silk with characters woven in, not written. You breathe in thin threads, the way a spider pulls silk.', grade: 1.05, element: 'water', sect: 'blacksilk' },
  hermitBreath: { id: 'hermitBreath', name: 'The old man\'s breathing', desc: 'No page. Nine nights of an old voice in the dark, and his hand on your back, pressing where the breath should go.', grade: 1.1 },
  graveBreath: { id: 'graveBreath', name: 'Grave-Earth Breathing', desc: 'A jade slip from a grave. The words smell of wet earth. Breathe the way roots drink.', grade: 0.9, element: 'earth' },
  clanBreath: { id: 'clanBreath', name: 'Ouyang Family Breathing, first page', desc: 'One page, copied by a servant\'s hand, with the family seal at the bottom like a warning.', grade: 0.9, element: 'water' },
  marshBreath: { id: 'marshBreath', name: 'A marsh-stall breathing page', desc: 'Grey paper, cheap ink, a drawing of a sitting man with arrows. The stall-keeper swears it works. It mostly does.', grade: 0.7 },
  sunBreath: { id: 'sunBreath', name: 'Burning Sun Breathing', desc: 'Soldiers\' breathing: short, hot, in time with marching feet. It is built for fighting, not for living long.', grade: 1.1, element: 'fire' },
  corpseBreath: { id: 'corpseBreath', name: 'Corpse-Qi Breathing', desc: 'You breathe as the dead would, slow and cold, and something old and grey comes in with it. It is fast. It is very fast.', grade: 1.5, element: 'water', taint: 3 },
  frostBreath: { id: 'frostBreath', name: 'Ice Breathing of the Wastes', desc: 'An old woman\'s breath on the back of your neck, and the cold coming in like a guest who knows where everything is.', grade: 1.6, element: 'ice' },
  moonBreath: { id: 'moonBreath', name: 'Jade Moon Breathing', desc: 'The best of what the old rulers kept, given back by one of them: breathe the way the moon pulls the sea, slowly, and all of it.', grade: 2.0 },
  tideBreath: { id: 'tideBreath', name: 'Tide Breathing', desc: 'A slip from the Drowned Palace. The sea breathes once an age; you learn to breathe a little like that: slow, deep, and very much.', grade: 1.7, element: 'water' },
  hengBreath: { id: 'hengBreath', name: 'Heng Sword Court outer method', desc: 'Every Heng outer disciple learns this at twelve. In Qianyu it would found a sect.', grade: 1.5, element: 'metal' },
  tornPage: { id: 'tornPage', name: 'A torn page', desc: 'Half a page from a dead man\'s pouch. Breathing, positions, and then the tear.', grade: 0.5 },
};
