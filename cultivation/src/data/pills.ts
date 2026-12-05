// Pills the character can carry (char.pills). Breath pills are swallowed on the spot and are not carried.
// `unknown` is how the character describes a pill before they have confirmed what it is.
export interface PillDef { id: string; name: string; unknown: string; know: string; desc: string; taint: number; rank?: number }   // rank: data/grades.ts
export const PILLS: Record<string, PillDef> = {
  vein: {
    id: 'vein', rank: 1, name: 'Vein-Opening Pill', unknown: 'A pill in red wax paper, "for the wall"', know: 'item.vein_pill', taint: 2,
    desc: 'Swallowed just before pushing against a wall. It does not break the wall. It makes you hit harder, once.',
  },
  foundation: {
    id: 'foundation', rank: 2, name: 'Foundation Pill', unknown: 'A pill in a small jade box that everyone looks at', know: 'item.foundation_pill', taint: 8,
    desc: 'Without one, nobody in the first step can even try for what comes after. With one, most still fail.',
  },
  purge: {
    id: 'purge', rank: 2, name: 'Ash-Washing Pill', unknown: 'A white pill that smells of nothing at all', know: 'item.purge_pill', taint: 0,
    desc: 'It scours the grey out of your qi, and some of you with it.',
  },
};
