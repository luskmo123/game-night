// Talismans: paper, cinnabar and a little qi, drawn on Cold Pine's Talisman Peak (or bought). One use each.
export interface TalismanDef { id: string; name: string; kind: 'fire' | 'shield' | 'escape' | 'stun' | 'message'; power: number; hint: string; line: string }
export const TALISMANS: Record<string, TalismanDef> = {
  fire: { id: 'fire', name: 'fire talisman', kind: 'fire', power: 110, hint: 'One burst of fire, whatever your strength.', line: 'You tear the paper. The characters on it burn first, then the air in front of you.' },
  shield: { id: 'shield', name: 'stone-skin talisman', kind: 'shield', power: 0, hint: 'The next blow lands on stone.', line: 'You tear the paper and your skin goes grey and heavy for the length of three breaths.' },
  bell: { id: 'bell', name: 'holding bell', kind: 'stun', power: 0, hint: 'One thin note. Whatever hears it stops for a breath.', line: 'You strike the little bell with your thumbnail. The note goes into it like a needle, and it stops, mid-movement, listening.' },
  sound: { id: 'sound', name: 'sound-transmission talisman', kind: 'message', power: 0, hint: 'One message, to anyone in the same country. Not for fighting.', line: '' },
  escape: { id: 'escape', name: 'blood-escape talisman', kind: 'escape', power: 0, hint: 'You are simply somewhere else. It costs blood.', line: 'You bite your tongue, spit on the paper and tear it. The world folds. You land in a ditch two valleys away, bleeding from the nose.' },
};
