// THE WHEELS OF FATE (update 059/060; docs/REGRESSION.md §14.3). Pure: what a cast of Soul Remnant draws from one wheel.
// The dice are the player's own (crypto in the UI), outside the life's seeded dice. Each wheel keeps its own counts:
// Heaven by the 50th draw at the latest; Earth or better at least every 10th; a ten-draw holds a Profound or better.
// A duplicate raises its fate a star; past three stars it returns Soul Remnant (by rarity, by wheel).
import { FATES, RATES, PITY_HEAVEN, PITY_EARTH, WHEEL, RARITIES, type FateDef, type Rarity, type WheelId } from '../data/fates';

export interface Drawn { id: string; rarity: Rarity; stars: number; isNew: boolean; refund: number }
export interface Counts { heaven: number; earth: number }        // draws since the last Heaven / since the last Earth-or-better
export interface WheelState { collection: Record<string, number>; counts: Counts }
const better = (a: Rarity, b: Rarity) => (RARITIES.indexOf(a) >= RARITIES.indexOf(b) ? a : b);

function rarityOf(roll: () => number, c: Counts): Rarity {
  if (c.heaven + 1 >= PITY_HEAVEN) return 'heaven';
  let x = roll(), r: Rarity = 'yellow';
  for (const [k, p] of RATES) { if (x < p) { r = k; break; } x -= p; }
  if (c.earth + 1 >= PITY_EARTH) r = better(r, 'earth');
  return r;
}
/** A fate of this rarity from this wheel (if the wheel has none of it, the next rarity down that it has). */
function pickOf(wheel: WheelId, rarity: Rarity, roll: () => number): FateDef {
  for (let i = RARITIES.indexOf(rarity); i >= 0; i--) {
    const pool = FATES.filter(f => f.wheel === wheel && f.rarity === RARITIES[i]);
    if (pool.length) return pool[Math.floor(roll() * pool.length) % pool.length];
  }
  throw new Error(`The wheel ${wheel} has no fates`);
}

export function draw(wheel: WheelId, w: WheelState, n: 1 | 10, roll: () => number): { wheel: WheelState; results: Drawn[] } {
  const collection = { ...w.collection }, c: Counts = { ...w.counts };
  const rarities: Rarity[] = [];
  for (let i = 0; i < n; i++) {
    const r = rarityOf(roll, c); rarities.push(r);
    c.heaven = r === 'heaven' ? 0 : c.heaven + 1;
    c.earth = r === 'heaven' || r === 'earth' ? 0 : c.earth + 1;
  }
  if (n === 10 && !rarities.some(r => r !== 'yellow')) rarities[9] = 'profound';   // a ten-draw holds at least a Profound
  const results = rarities.map(r => {
    const f = pickOf(wheel, r, roll), had = collection[f.id] || 0;
    if (had >= 3) return { id: f.id, rarity: f.rarity, stars: 3, isNew: false, refund: WHEEL[wheel].refund[f.rarity] };
    collection[f.id] = had + 1;
    return { id: f.id, rarity: f.rarity, stars: had + 1, isNew: had === 0, refund: 0 };
  });
  return { wheel: { collection, counts: c }, results };
}
