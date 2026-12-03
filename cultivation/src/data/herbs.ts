// Mortal-grade herbs from the low hills (value in copper at 10 years old; age multiplies it).
export interface HerbDef { name: string; value: number; rare?: boolean }
export const HERBS: HerbDef[] = [
  { name: 'grey-reed root', value: 1 },
  { name: 'bitter fennel', value: 2 },
  { name: 'cold-stem mint', value: 2 },
  { name: 'wolfbane flower', value: 3 },
  { name: 'red-thread moss', value: 4 },
  { name: 'stone-lip mushroom', value: 5 },
  { name: 'blood-vein ginseng', value: 12, rare: true },
  { name: 'nine-knot solomon seal', value: 10, rare: true },
];
