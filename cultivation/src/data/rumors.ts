// Tea-shed talk. The world reaches the village only as rumour: late, distorted, sometimes false (World Bible §12).
// Timeline years are counted from the player's birth (World Bible §7.3).
import { ageYears, type GameState } from '../engine/state';
import { pick, chance } from '../engine/rng';

const ALWAYS = [
  'Old Lame Bo says a cultivator once drank tea right here, forty years ago. He paid with a silver leaf. Bo still has the leaf. He shows it to anyone who will look.',
  'They say the Cold Pine Sect takes children with roots and sends back the ones who fail. Nobody has seen one sent back.',
  'A tinker swears the grey marsh had fish as long as a man when his grandfather was young. Now the fish are the length of a hand.',
  'Someone says the Zhou family bought a "spirit pill" from a pedlar and their grandmother grew a beard. Everyone laughs. The Zhous do not come to the tea shed any more.',
  'Two old men argue about whether cultivators can die of old age. One says no. The other says his uncle buried one.',
  '"Don\'t look up too long," the old women say when the children stare at the stars. "The sky looks back." Nobody remembers who said it first.',
  'The county magistrate raised the salt tax again. "For the sect\'s tribute," the clerk said. Nobody asked which sect.',
  'A hunter found a corpse in the hills, dried like a leaf, kneeling and facing east. He buried it. The next day the grave was open and empty.',
];
const BY_AGE: { from: number; to: number; text: string[] }[] = [
  { from: 0, to: 25, text: [
    "They say Qianyu's Golden Core ancestor is four hundred and eighty years old, and that every ten years a city's taxes are melted down into pills to keep him breathing.",
    'The Crimson Furnace Sect bought a girl from Riverfork for a hundred taels, just because a stone glowed when she touched it.'] },
  { from: 25, to: 31, text: [
    'Bells rang in the capital for nine days. The ancestor is dead. The Four Sects have stopped pretending to be friends.',
    'A cultivator fell out of the sky over Qingli County with half his body burned off. The other half was still screaming.'] },
  { from: 30, to: 46, text: [
    'Sunfall has crossed the border. The sects are sending their outer disciples to the front. Farm boys with roots, a year of training, and a sword.',
    'The army took every third young man from Riverfork. The sect took the rest.'] },
  { from: 45, to: 61, text: [
    'Hollow Bell Temple is gone. Burned, they say, by the Black Silk merchants. Merchants. Nobody believes it, and everyone is afraid.'] },
  { from: 60, to: 999, text: [
    'Envoys from Great Heng came to the capital in a ship that sails on clouds. Our sect elders knelt to them. Elders. Knelt.'] },
];

export function rumorFor(s: GameState): string {
  const a = ageYears(s);
  const timed = BY_AGE.filter(r => a >= r.from && a < r.to).flatMap(r => r.text);
  return chance(s, timed.length ? 0.45 : 0) ? pick(s, timed) : pick(s, ALWAYS);
}
