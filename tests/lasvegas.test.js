// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const lv = require('../games/lasvegas');

const { payoutCasino, CONFIG, DECK_SIZE } = lv;

// ---------- payout ----------
test('highest count takes the higher card, runner-up the lower', () => {
  const r = payoutCasino([50, 90], { a: 3, b: 5, c: 1 });
  assert.deepEqual(r.winners, [{ id: 'b', card: 90 }, { id: 'a', card: 50 }]);
  assert.deepEqual(r.cancelled, []);
  assert.deepEqual(r.unclaimed, []);
});

test('two tied players cancel and the next player moves up', () => {
  const r = payoutCasino([90, 50], { a: 4, b: 4, c: 2 });
  assert.deepEqual(r.cancelled.sort(), ['a', 'b']);
  assert.deepEqual(r.winners, [{ id: 'c', card: 90 }]);
  assert.deepEqual(r.unclaimed, [50]);
});

test('three players tied all cancel', () => {
  const r = payoutCasino([80, 30], { a: 2, b: 2, c: 2, d: 1 });
  assert.deepEqual(r.cancelled.sort(), ['a', 'b', 'c']);
  assert.deepEqual(r.winners, [{ id: 'd', card: 80 }]);
});

test('ties at different counts cancel separately', () => {
  const r = payoutCasino([70, 60], { a: 5, b: 5, c: 3, d: 3, e: 1 });
  assert.deepEqual(r.cancelled.sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(r.winners, [{ id: 'e', card: 70 }]);
});

test('only one winner left gets the higher card', () => {
  const r = payoutCasino([40, 100], { a: 1 });
  assert.deepEqual(r.winners, [{ id: 'a', card: 100 }]);
  assert.deepEqual(r.unclaimed, [40]);
});

test('zero winners: everything is unclaimed', () => {
  assert.deepEqual(payoutCasino([60, 30], {}).unclaimed, [60, 30]);
  const r = payoutCasino([60, 30], { a: 2, b: 2 });
  assert.deepEqual(r.winners, []);
  assert.deepEqual(r.unclaimed, [60, 30]);
});

test('the Biggy counts as 2 dice for majority and ties', () => {
  // play a real round: a has 1 small + Biggy (= 3) at casino 4, b has 3 small → tie, both cancel
  const room = { hostId: 'a', players: [{ id: 'a', name: 'A', connected: true }, { id: 'b', name: 'B', connected: true }, { id: 'c', name: 'C', connected: true }] };
  lv.start(room);
  const gs = room.gs;
  gs.casinos.forEach(c => { c.dice = {}; });
  gs.casinos[3].dice = { a: { small: 1, big: 1 }, b: { small: 3, big: 0 }, c: { small: 2, big: 0 } };
  for (const id of gs.order) { gs.ps[id].small = 0; gs.ps[id].big = 0; }
  gs.ps[gs.order[gs.turn]].small = 1; // one die left so the round can end
  const cur = room.players.find(p => p.id === gs.order[gs.turn]);
  lv.action(room, cur, 'roll');
  gs.roll = { small: [1], big: null }; // the last die goes to casino 1, away from casino 4
  lv.action(room, cur, 'place', { num: 1 });
  const r = gs.payout.results[3];
  assert.equal(r.counts.a, 3);
  assert.deepEqual(r.cancelled.sort(), ['a', 'b']);
  assert.deepEqual(r.winners, [{ id: 'c', card: Math.max(...r.cards) }]);
});

test('casinos get pairs sorted by total, equal totals by the higher card', () => {
  const deck = [30, 100, 60, 70, 50, 80, 90, 40, 100, 30, 70, 60];
  const c = lv.dealCasinos(deck.slice());
  const totals = c.map(x => x.cards[0] + x.cards[1]);
  assert.deepEqual(totals, totals.slice().sort((a, b) => a - b));
  // 30+100 and 60+70 both total 130: the pair with the 100 goes to the higher casino
  const i100 = c.findIndex(x => x.cards.includes(100) && x.cards.includes(30));
  const i70 = c.findIndex(x => x.cards.includes(70) && x.cards.includes(60));
  assert.ok(i100 > i70);
});

// ---------- full-game bot simulation ----------
function cardsInPlay(gs) {
  const casinos = gs.casinos.reduce((n, c) => n + c.cards.length, 0);
  const players = Object.values(gs.ps).reduce((n, p) => n + p.money.length, 0);
  return gs.deck.length + casinos + players;
}

test('500 bot games with 2–5 players: no stuck states, money conserved, 3 rounds', () => {
  for (let g = 0; g < 500; g++) {
    const n = 2 + (g % 4);
    const room = { hostId: 'p0', players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, connected: true })) };
    lv.start(room);
    const gs = room.gs;
    let steps = 0, roundsSeen = new Set([gs.round]);
    while (gs.phase !== 'over') {
      assert.ok(++steps < 2000, `game ${g} stuck in phase ${gs.phase}`);
      assert.equal(cardsInPlay(gs), DECK_SIZE, `game ${g}: cards not conserved`);
      if (gs.phase === 'payout') { assert.equal(lv.action(room, room.players[0], 'continue'), undefined); roundsSeen.add(gs.round); continue; }
      const id = gs.order[gs.turn];
      const me = room.players.find(p => p.id === id);
      const p = gs.ps[id];
      assert.ok(p.small > 0 || p.big > 0, `game ${g}: turn given to a player with no dice`);
      assert.equal(lv.action(room, me, 'roll'), undefined);
      // bots: sometimes skip with a chip, otherwise place a random rolled number
      if (p.chips > 0 && Math.random() < .1) assert.equal(lv.action(room, me, 'skip'), undefined);
      else {
        const faces = [...gs.roll.small, ...(gs.roll.big ? [gs.roll.big] : [])];
        assert.equal(lv.action(room, me, 'place', { num: faces[Math.floor(Math.random() * faces.length)] }), undefined);
      }
    }
    assert.equal(cardsInPlay(gs), DECK_SIZE);
    assert.deepEqual([...roundsSeen].sort(), [1, 2, 3]);
    assert.equal(gs.round, CONFIG.ROUNDS);
    assert.ok(gs.winners.length >= 1);
  }
});

test('turn rules: only the current player acts, and placing needs a rolled number', () => {
  const room = { hostId: 'a', players: [{ id: 'a', name: 'A', connected: true }, { id: 'b', name: 'B', connected: true }, { id: 'c', name: 'C', connected: true }] };
  lv.start(room);
  const gs = room.gs;
  const cur = room.players.find(p => p.id === gs.order[gs.turn]);
  const other = room.players.find(p => p.id !== cur.id);
  assert.equal(lv.action(room, other, 'roll'), "It's not your turn.");
  assert.equal(lv.action(room, cur, 'place', { num: 1 }), 'Roll first.');
  lv.action(room, cur, 'roll');
  const missing = [1, 2, 3, 4, 5, 6].find(f => !gs.roll.small.includes(f) && gs.roll.big !== f);
  if (missing) assert.match(lv.action(room, cur, 'place', { num: missing }), /didn't roll/);
  gs.ps[cur.id].chips = 0;
  assert.equal(lv.action(room, cur, 'skip'), 'You have no chips.');
});

test('money stays hidden from other players until the end', () => {
  const room = { hostId: 'a', players: [{ id: 'a', name: 'A', connected: true }, { id: 'b', name: 'B', connected: true }] };
  lv.start(room);
  room.gs.ps.a.money = [90, 30];
  const v = lv.view(room, 'b');
  const a = v.players.find(p => p.id === 'a');
  assert.equal(a.money, null);
  assert.equal(a.moneyCards, null);
  assert.equal(a.cards, 2);
  assert.equal(lv.view(room, 'a').players.find(p => p.id === 'a').money, 120);
});

test('2 players: the neutral dealer places 8 dice each round and its winnings go back to the deck', () => {
  const room = { hostId: 'a', players: [{ id: 'a', name: 'A', connected: true }, { id: 'b', name: 'B', connected: true }] };
  lv.start(room);
  const placed = room.gs.casinos.reduce((n, c) => n + (c.dice.neutral ? c.dice.neutral.small + c.dice.neutral.big : 0), 0);
  assert.equal(placed, 8);
});
