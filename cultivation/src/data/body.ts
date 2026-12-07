// THE BODY PATH (update 043). For those the testing stone ignored, and for anyone else: tempering the flesh, bone, marrow
// and blood until the body itself is a weapon. It needs no spiritual root. It needs pain, years, a strong constitution,
// medicine for the baths, and hardship to break each wall. On the same level scale as qi (1–15 the first realm,
// 16–25, 26–35, 36–45), so the world sees a Blood Furnace body cultivator as it sees a Foundation cultivator.
// Our names. The shape comes from the body cultivators of the genre (the ancient-god tempering of Xian Ni; the
// body refiners of A Record of a Mortal's Journey): skin, then bone, then marrow, then blood, then something older.
import type { Quality } from './grades';

export interface BodyMethod { id: string; name: string; desc: string; rank: number; quality: Quality; grade: number; cap: number }
const M = (m: BodyMethod) => m;
export const BODY_METHODS: Record<string, BodyMethod> = Object.fromEntries([
  M({ id: 'ironShirt', name: "the river boxers' Iron Shirt", rank: 0, quality: 'common', grade: 0.8, cap: 5,
    desc: 'No book. A boxer\'s fists, a wet rope, a sack of river sand, and the same thirty movements until you can do them asleep. It goes as far as skin, and stops.' }),
  M({ id: 'marshHide', name: 'Iron-Hide Tempering (a marsh copy)', rank: 1, quality: 'flawed', grade: 0.85, cap: 15,
    desc: 'Grey paper, a recipe for a bath that stinks of iron, and drawings of a man being beaten with a bundle of rods. Copied badly. It works anyway, slowly.' }),
  M({ id: 'bellBody', name: 'Bronze Bell Body', rank: 1, quality: 'fine', grade: 1.15, cap: 15,
    desc: 'The monks stand under the great bell while it is struck, until the sound lives in their bones instead of their ears. The temple keeps it for those the stone ignored.' }),
  M({ id: 'sunBody', name: 'Sun-Forged Body', rank: 1, quality: 'common', grade: 1.1, cap: 15,
    desc: 'Soldiers\' tempering: drills in full armour at noon, iron bars across the shoulders, hot sand. Built to make bodies that keep walking after they should have stopped.' }),
  M({ id: 'boneForge', name: 'Bone-Forge Scripture', rank: 2, quality: 'common', grade: 1.4, cap: 25,
    desc: 'An old man\'s voice and his stick. Break the bone a little, let it heal harder, break it again. Then the marrow, then the blood, which he says is the real furnace.' }),
  M({ id: 'unbroken', name: 'the Unbroken Body', rank: 3, quality: 'common', grade: 1.7, cap: 35,
    desc: 'The Chiyuan forge-smiths temper themselves in the earth\'s own fire beside their swords. What comes out does not break. What does not come out is used for slag.' }),
].map(m => [m.id, m]));

export const BODY_BANDS: { from: number; to: number; name: string }[] = [
  { from: 1, to: 5, name: 'Bronze Skin' }, { from: 6, to: 10, name: 'Iron Bone' }, { from: 11, to: 15, name: 'Jade Marrow' },
  { from: 16, to: 25, name: 'Blood Furnace' }, { from: 26, to: 35, name: 'Unbroken Body' }, { from: 36, to: 45, name: 'Ancient Body' },
];
/** The walls of the body: the end of each band. */
export const BODY_WALLS = [5, 10, 15, 25, 35];
export const bandOf = (L: number) => BODY_BANDS.find(b => L >= b.from && L <= b.to);
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
export const bodyName = (L: number) => { const b = bandOf(L); return b ? `${b.name}, ${ORD[L - b.from] || `${L - b.from + 1}th`} level` : 'an ordinary body'; };
/** Tempering needed for the next level. */
export const bodyNeed = (L: number) => (L < 16 ? 12 + L * 5 : L < 26 ? 80 + (L - 16) * 15 : L < 36 ? 260 + (L - 26) * 40 : 900);
/** Years a body of this level can hold. */
export const bodyYears = (L: number) => (L >= 36 ? 800 : L >= 26 ? 400 : L >= 16 ? 200 : L >= 11 ? 95 : L >= 6 ? 85 : L >= 1 ? 75 : 0);
/** What a season's medicinal bath costs at this level: copper below, stones above. */
export const bathCost = (L: number): { coins?: number; stones?: number } => (L < 6 ? { coins: 4 } : L < 11 ? { coins: 15 } : L < 16 ? { stones: 2 } : L < 26 ? { stones: 8 } : L < 36 ? { stones: 30 } : { stones: 100 });
/** Places hard enough to forge a body that is standing at its wall. */
export const HARSH: Record<string, string> = {
  thunder: 'You stand on the ridge in the storm and let it find you. It finds you.',
  frost: 'You sit in the ice-water until your heart slows to almost nothing, and then you stay.',
  whitesea: 'You walk the bone sea at noon, barefoot, until the sun and the salt have nothing more to take.',
  kuquan: 'You carry stones across the dunes at midday, until you understand why the desert people do not.',
  yinsha: 'You let the sand-wind flay you, a day at a time.',
  tomb: 'The air in the Tomb-World is so heavy it presses on the bone. You let it.',
  isles: 'You swim out past the reef, to where the currents decide who comes back.',
  chiyuan: 'You stand beside the earth-fire vents until your skin stops blistering, and then a little longer.',
};
