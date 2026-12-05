// Talismans: paper, cinnabar and a little qi, drawn on Cold Pine's Talisman Peak (or bought). One use each.
export interface TalismanDef { id: string; name: string; kind: 'fire' | 'shield' | 'escape' | 'stun' | 'message' | 'seal'; power: number; hint: string; line: string; maker?: number }   // maker: the level of whoever sealed its power in
export const TALISMANS: Record<string, TalismanDef> = {
  fire: { id: 'fire', name: 'fire talisman', kind: 'fire', power: 110, maker: 6, hint: 'One burst of fire, whatever your strength.', line: 'You tear the paper. The characters on it burn first, then the air in front of you.' },
  shield: { id: 'shield', name: 'stone-skin talisman', kind: 'shield', power: 0, hint: 'The next blow lands on stone.', line: 'You tear the paper and your skin goes grey and heavy for the length of three breaths.' },
  bell: { id: 'bell', name: 'holding bell', kind: 'stun', power: 0, hint: 'One thin note. Whatever hears it stops for a breath.', line: 'You strike the little bell with your thumbnail. The note goes into it like a needle, and it stops, mid-movement, listening.' },
  swordSeal: { id: 'swordSeal', name: "elder's sword seal", kind: 'seal', power: 520, maker: 20, hint: 'One stroke of someone far above you, folded into paper. Above your hand, it wakes slowly.', line: 'You tear the seal. A sword that is not there cuts the air in a line you could not have drawn.' },
  thunderSeal: { id: 'thunderSeal', name: "master's thunder seal", kind: 'seal', power: 1700, maker: 30, hint: 'A master\'s lightning, sealed. It does not care who tears it, only how strong they are.', line: 'You tear the seal and the sky answers it: one bolt, out of a clear sky, exactly where it was told to go.' },
  ancestorSeal: { id: 'ancestorSeal', name: 'an ancestor\'s seal', kind: 'seal', power: 5000, maker: 40, hint: 'A sliver of a Nascent Soul\'s will. Whoever made this could kill a country.', line: 'You tear it, and for one breath someone else is standing where you stand, someone very old and very tired, and they lift one finger.' },
  sound: { id: 'sound', name: 'sound-transmission talisman', kind: 'message', power: 0, hint: 'One message, to anyone in the same country. Not for fighting.', line: '' },
  escape: { id: 'escape', name: 'blood-escape talisman', kind: 'escape', power: 0, hint: 'You are simply somewhere else. It costs blood.', line: 'You bite your tongue, spit on the paper and tear it. The world folds. You land in a ditch two valleys away, bleeding from the nose.' },
};

/** 'a fire talisman', 'an elder's sword seal'. */
export const withArticle = (name: string) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
