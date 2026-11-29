// Poker hand evaluator: works on any number of cards (2–7).
// Returns { score, name, best } — higher score = stronger hand.

const RANK_NAME = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const plural = r => (r === 6 ? 'Sixes' : RANK_NAME[r] + 's');

function mk(cat, ranks, best, name) {
  let score = cat * 15 ** 5;
  ranks.slice(0, 5).forEach((r, i) => { score += r * 15 ** (4 - i); });
  return { score, cat, name, best };
}

function straightHigh(list) {
  const has = new Set(list.map(c => c.r));
  if (has.has(14)) has.add(1);
  for (let h = 14; h >= 5; h--) {
    let ok = true;
    for (let k = 0; k < 5; k++) if (!has.has(h - k)) { ok = false; break; }
    if (ok) return h;
  }
  return 0;
}

function pickStraight(list, h) {
  const out = [];
  for (let k = 0; k < 5; k++) {
    const r = h - k === 1 ? 14 : h - k;
    out.push(list.find(c => c.r === r));
  }
  return out;
}

function evaluate(cards) {
  const sorted = [...cards].sort((a, b) => b.r - a.r);
  const bySuit = [[], [], [], []];
  sorted.forEach(c => bySuit[c.s].push(c));
  const flush = bySuit.find(s => s.length >= 5);

  if (flush) {
    const h = straightHigh(flush);
    if (h) return mk(8, [h], pickStraight(flush, h), h === 14 ? 'Royal Flush' : `Straight Flush, ${RANK_NAME[h]} high`);
  }

  const map = new Map();
  sorted.forEach(c => { if (!map.has(c.r)) map.set(c.r, []); map.get(c.r).push(c); });
  const groups = [...map.values()].sort((a, b) => b.length - a.length || b[0].r - a[0].r);
  const kickers = (exclude, n) => sorted.filter(c => !exclude.includes(c.r)).slice(0, n);
  const g0 = groups[0], g1 = groups[1];

  if (g0.length === 4) {
    const k = kickers([g0[0].r], 1);
    return mk(7, [g0[0].r, ...k.map(c => c.r)], [...g0, ...k], `Four ${plural(g0[0].r)}`);
  }
  if (g0.length === 3 && g1 && g1.length >= 2) {
    return mk(6, [g0[0].r, g1[0].r], [...g0, ...g1.slice(0, 2)], `Full House, ${plural(g0[0].r)} full of ${plural(g1[0].r)}`);
  }
  if (flush) {
    const top = flush.slice(0, 5);
    return mk(5, top.map(c => c.r), top, `Flush, ${RANK_NAME[top[0].r]} high`);
  }
  const sh = straightHigh(sorted);
  if (sh) return mk(4, [sh], pickStraight(sorted, sh), `Straight, ${RANK_NAME[sh]} high`);
  if (g0.length === 3) {
    const k = kickers([g0[0].r], 2);
    return mk(3, [g0[0].r, ...k.map(c => c.r)], [...g0, ...k], `Three ${plural(g0[0].r)}`);
  }
  if (g0.length === 2 && g1 && g1.length === 2) {
    const k = kickers([g0[0].r, g1[0].r], 1);
    return mk(2, [g0[0].r, g1[0].r, ...k.map(c => c.r)], [...g0, ...g1, ...k], `Two Pair, ${plural(g0[0].r)} & ${plural(g1[0].r)}`);
  }
  if (g0.length === 2) {
    const k = kickers([g0[0].r], 3);
    return mk(1, [g0[0].r, ...k.map(c => c.r)], [...g0, ...k], `Pair of ${plural(g0[0].r)}`);
  }
  const top = sorted.slice(0, 5);
  return mk(0, top.map(c => c.r), top, `${RANK_NAME[top[0].r]} High`);
}

module.exports = { evaluate };
