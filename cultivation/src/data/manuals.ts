// Breathing methods (the first pages of a cultivation manual). Each sect teaches its own.
import type { Element } from '../engine/state';
export interface Manual { id: string; name: string; desc: string; grade: number; element?: Element; sect?: string }
export const MANUALS: Record<string, Manual> = {
  pineBreath: { id: 'pineBreath', name: 'Cold Pine Breathing, first three layers', desc: 'Six pages of thin paper, the corners soft from a hundred thumbs. Breathe like a pine in winter: slowly, and never all the way.', grade: 1, element: 'wood', sect: 'coldpine' },
  furnaceBreath: { id: 'furnaceBreath', name: 'Furnace Breath', desc: 'A copper plate engraved with nine breaths. Each breath is meant to be taken beside a fire.', grade: 1.15, element: 'fire', sect: 'crimson' },
  bellSilence: { id: 'bellSilence', name: 'The Silence Between Two Bells', desc: 'There is no page. A monk says the words once, and you must remember them.', grade: 1, element: 'metal', sect: 'hollowbell' },
  silkThread: { id: 'silkThread', name: 'Silk-Thread Breathing', desc: 'A strip of black silk with characters woven in, not written. You breathe in thin threads, the way a spider pulls silk.', grade: 1.05, element: 'water', sect: 'blacksilk' },
  tornPage: { id: 'tornPage', name: 'A torn page', desc: 'Half a page from a dead man\'s pouch. Breathing, positions, and then the tear.', grade: 0.5 },
};
