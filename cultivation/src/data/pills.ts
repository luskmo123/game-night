// Pills the character can carry (char.pills). Breath pills are swallowed on the spot and are not carried.
// `unknown` is how the character describes a pill before they have confirmed what it is.
export interface PillDef { id: string; name: string; unknown: string; know: string; desc: string }
export const PILLS: Record<string, PillDef> = {
  vein: {
    id: 'vein', name: 'Vein-Opening Pill', unknown: 'A pill in red wax paper, "for the wall"', know: 'item.vein_pill',
    desc: 'Swallowed just before pushing against a wall. It does not break the wall. It makes you hit harder, once.',
  },
};
