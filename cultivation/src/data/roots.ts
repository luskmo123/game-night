import type { Element, RootKind } from '../engine/state';

export const ELEMENTS: Element[] = ['metal', 'wood', 'water', 'fire', 'earth'];
export const MUTATED: Element[] = ['thunder', 'wind', 'ice'];

// How common each root is among village children (CLAUDE.md §4: pseudo roots are most likely)
export const ROOT_WEIGHTS: { w: number; v: RootKind }[] = [
  { w: 28, v: 'none' }, { w: 30, v: 'five' }, { w: 22, v: 'four' },
  { w: 12, v: 'three' }, { w: 6, v: 'dual' }, { w: 1.5, v: 'heavenly' }, { w: 0.5, v: 'mutated' },
];

export const ROOT_INFO: Record<RootKind, { name: string; speed: number; light: string }> = {
  none: { name: 'No spiritual root', speed: 0, light: 'The stone stays dark.' },
  five: { name: 'Five-element pseudo root', speed: 0.2, light: 'Five colours flicker in the stone, each as faint as breath on cold glass.' },
  four: { name: 'Four-element pseudo root', speed: 0.3, light: 'Four dim colours crawl through the stone and fight each other.' },
  three: { name: 'Three-element root', speed: 0.55, light: 'Three colours rise in the stone, steady, like lamps behind paper.' },
  dual: { name: 'Dual root', speed: 0.8, light: 'Two colours flood the stone and hold.' },
  heavenly: { name: 'Single-element heavenly root', speed: 1.5, light: 'One colour fills the stone so completely that it hurts to look at.' },
  mutated: { name: 'Mutated root', speed: 1.8, light: 'The stone cracks. Something that is not one of the five elements crawls out of the crack.' },
};

export const ELEMENT_COLOR: Record<Element, string> = {
  metal: 'pale gold', wood: 'green', water: 'black-blue', fire: 'red', earth: 'yellow-brown',
  thunder: 'violet', wind: 'grey-white', ice: 'blue-white',
};
