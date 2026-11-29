// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const lv = require('../games/lasvegas');

const { payoutCasino, CONFIG, DECK_SIZE, weight } = lv;
const { makeTile, endRound, resolve, charge, isClosed } = lv._internals;

function mkRoom(n, royale = false) {
  const ids = 'abcde'.split('').slice(0, n);
  const room = { hostId: 'a', options: { royale }, players: ids.map(id => ({ id, name: id.toUpperCase(), connected: true })) };
  lv.start(room);
  return room;
}
const player = (room, id) => room.players.find(p => p.id === id);
// Make the next d6() calls return these faces
function withDice(faces, fn) {
  const orig = Math.random;
  const q = faces.slice();
  Math.random = () => (q.length ? (q.shift() - 1) / 6 + .01 : orig());
  try { return fn(); } finally { Math.random = orig; }
}
// A room with exactly the given tiles on casinos 1, 2, 3, every casino empty and everyone holding 1 die
// (so resolving a tile moves to the next turn instead of ending the round)
function tileRoom(tiles, n = 3) {
  const room = mkRoom(n, true);
  const gs = room.gs;
  gs.tiles = tiles.map((id, i) => makeTile(id, i + 1));
  gs.casinos.forEach(c => { c.dice = {}; });
  for (const id of gs.order) Object.assign(gs.ps[id], { small: 1, big: 0, chips: 0, total: 0, cards: 0 });
  return room;
}
const put = (gs, num, id, small, big = 0) => { gs.casinos[num - 1].dice[id] = { small, big }; };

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
  const room = mkRoom(3);
  const gs = room.gs;
  gs.casinos.forEach(c => { c.dice = {}; });
  gs.casinos[3].dice = { a: { small: 1, big: 1 }, b: { small: 3, big: 0 }, c: { small: 2, big: 0 } };
  for (const id of gs.order) { gs.ps[id].small = 0; gs.ps[id].big = 0; }
  gs.ps[gs.order[gs.turn]].small = 1; // one die left so the round can end
  const cur = player(room, gs.order[gs.turn]);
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
  const i100 = c.findIndex(x => x.cards.includes(100) && x.cards.includes(30));
  const i70 = c.findIndex(x => x.cards.includes(70) && x.cards.includes(60));
  assert.ok(i100 > i70);
});

test('turn rules: only the current player acts, and placing needs a rolled number', () => {
  const room = mkRoom(3);
  const gs = room.gs;
  const cur = player(room, gs.order[gs.turn]);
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
  const room = mkRoom(2);
  Object.assign(room.gs.ps.a, { total: 120, cards: 2 });
  const a = lv.view(room, 'b').players.find(p => p.id === 'a');
  assert.equal(a.money, null);
  assert.equal(a.cards, 2);
  assert.equal(lv.view(room, 'a').players.find(p => p.id === 'a').money, 120);
});

test('2 players: the neutral dealer places 8 dice each round', () => {
  const room = mkRoom(2);
  const placed = room.gs.casinos.reduce((n, c) => n + (c.dice.neutral ? c.dice.neutral.small + c.dice.neutral.big : 0), 0);
  assert.equal(placed, 8);
});

test('Basic mode has no tiles; Royale deals 3 tiles onto casinos 1-3', () => {
  assert.equal(mkRoom(3, false).gs.tiles.length, 0);
  const t = mkRoom(3, true).gs.tiles;
  assert.deepEqual(t.map(x => x.casino), [1, 2, 3]);
  assert.equal(new Set(t.map(x => x.id)).size, 3);
});

// ---------- tiles ----------
test('Jackpot: a 7 or a double wins the pot and resets it; otherwise it grows to the max', () => {
  const room = tileRoom(['jackpot', 'payDay', 'badLuck']);
  const gs = room.gs, t = gs.tiles[0];
  withDice([2, 3], () => lv.activate(room, 'a', t, 'turn'));
  assert.equal(t.pot, 40);
  for (let i = 0; i < 6; i++) withDice([1, 2], () => lv.activate(room, 'a', t, 'turn'));
  assert.equal(t.pot, CONFIG.JACKPOT_MAX);
  withDice([3, 4], () => lv.activate(room, 'b', t, 'turn'));
  assert.equal(gs.ps.b.total, CONFIG.JACKPOT_MAX);
  assert.equal(t.pot, CONFIG.JACKPOT_START);
  withDice([5, 5], () => lv.activate(room, 'c', t, 'turn'));
  assert.equal(gs.ps.c.total, CONFIG.JACKPOT_START);
});

test('High Five: the first player to reach 5 dice (Biggy = 2) takes it, and it pays $100k', () => {
  const room = tileRoom(['payDay', 'highFive', 'badLuck']);
  const gs = room.gs, t = gs.tiles[1];
  put(gs, 2, 'a', 2, 1);   // 4: not yet
  lv.activate(room, 'a', t, 'turn');
  assert.equal(t.holder, null);
  put(gs, 2, 'b', 3, 1);   // 5
  lv.activate(room, 'b', t, 'turn');
  put(gs, 2, 'a', 6, 1);   // 8, but too late
  lv.activate(room, 'a', t, 'turn');
  assert.equal(t.holder, 'b');
  endRound(room);
  assert.ok(gs.payout.tiles.some(r => r.tile === 'highFive' && r.lines[0].id === 'b'));
});

test('Bad Luck: the fewest dice here (0 counts, before ties) pay $50k; short players hand over money then chips', () => {
  const room = tileRoom(['badLuck', 'payDay', 'jackpot']);
  const gs = room.gs;
  put(gs, 1, 'b', 2);
  Object.assign(gs.ps.a, { total: 30, cards: 1, chips: 3 });  // short: pays 30 + 2 chips
  Object.assign(gs.ps.c, { total: 100, cards: 2, chips: 0 });
  endRound(room);
  assert.equal(gs.ps.a.total, 0);
  assert.equal(gs.ps.a.chips, 1);
  assert.equal(gs.ps.c.total, 50);
  assert.equal(gs.ps.b.total >= 0, true);
  const lines = gs.payout.tiles.find(r => r.tile === 'badLuck').lines.map(l => l.id).sort();
  assert.deepEqual(lines, ['a', 'c']);
});

test('Bad Luck: a player who can\'t pay at all loses everything, chips included', () => {
  const room = tileRoom(['badLuck', 'payDay', 'jackpot']);
  const gs = room.gs;
  Object.assign(gs.ps.a, { total: 10, cards: 1, chips: 2 });
  assert.equal(charge(gs, 'a', 50), 30);
  assert.deepEqual([gs.ps.a.total, gs.ps.a.cards, gs.ps.a.chips], [0, 0, 0]);
});

test('Pay Day: $10k per casino you are in, paid as chips up to $20k', () => {
  const room = tileRoom(['payDay', 'jackpot', 'badLuck']);
  const gs = room.gs, t = gs.tiles[0];
  put(gs, 1, 'a', 1);
  lv.activate(room, 'a', t, 'turn');
  assert.deepEqual([gs.ps.a.chips, gs.ps.a.total], [1, 0]);
  put(gs, 4, 'b', 1); put(gs, 1, 'b', 1);
  lv.activate(room, 'b', t, 'turn');
  assert.equal(gs.ps.b.chips, 2);
  [1, 3, 5, 6].forEach(n => put(gs, n, 'c', 1));
  lv.activate(room, 'c', t, 'turn');
  assert.deepEqual([gs.ps.c.chips, gs.ps.c.total, gs.ps.c.cards], [0, 40, 1]);
});

test('Block It!: a whole cluster of grey dice moves into a casino and plays as a neutral player', () => {
  const room = tileRoom(['jackpot', 'payDay', 'blockIt']);
  const gs = room.gs, t = gs.tiles[2];
  lv.activate(room, 'a', t, 'turn');
  assert.equal(gs.pending.kind, 'blockIt');
  gs.phase = 'tile';
  assert.match(resolve(room, 'a', { cluster: 9, casino: 5 }), /Pick a cluster/);
  resolve(room, 'a', { cluster: 4, casino: 5 }); // the 3-cluster
  assert.deepEqual(gs.casinos[4].dice.grey, { small: 3, big: 0 });
  assert.deepEqual(t.clusters, [1, 1, 2, 2]);
  // grey dice tie with a, so both cancel and b wins with 1 die; grey winnings go back to the deck
  put(gs, 5, 'a', 3); put(gs, 5, 'b', 1);
  const deckBefore = gs.deck.length;
  endRound(room);
  const r = gs.payout.results[4];
  assert.deepEqual(r.cancelled.sort(), ['a', 'grey']);
  assert.equal(r.winners[0].id, 'b');
  assert.ok(gs.deck.length > deckBefore);
});

test('Double Down: dice moved to the tile leave the casino and the tile pays $60k / $30k', () => {
  const room = tileRoom(['doubleDown', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  put(gs, 1, 'a', 3, 1); put(gs, 1, 'b', 2); put(gs, 1, 'c', 1);
  lv.activate(room, 'a', t, 'turn');
  assert.match(resolve(room, 'a', { small: 9 }), /don't have/);
  resolve(room, 'a', { small: 2, big: true });   // a moves 2 + Biggy (4) to the tile, keeps 1 in the casino
  gs.pending = { kind: 'doubleDown', pid: 'b', tile: 0, after: 'turn' };
  resolve(room, 'b', { small: 1 });              // b moves 1
  assert.deepEqual(gs.casinos[0].dice.a, { small: 1, big: 0 });
  endRound(room);
  const dd = gs.payout.tiles.find(r => r.tile === 'doubleDown');
  assert.deepEqual(dd.lines.map(l => [l.id, l.text]), [['a', '+$60k'], ['b', '+$30k']]);
  // in the casino a (1), b (1) and c (1) all tie
  assert.deepEqual(gs.payout.results[0].cancelled.sort(), ['a', 'b', 'c']);
});

test('My Choice: each result does what it says', () => {
  const run = (faces, answer, setup) => {
    const room = tileRoom(['myChoice', 'payDay', 'jackpot']);
    const gs = room.gs, t = gs.tiles[0];
    gs.ps.a.small = 3; gs.ps.a.big = 1;
    if (setup) setup(gs);
    withDice(faces, () => lv.activate(room, 'a', t, 'turn'));
    if (!gs.pending) return { gs, t };
    gs.phase = 'tile';
    const err = resolve(room, 'a', answer);
    return { gs, t, err };
  };
  assert.equal(run([1, 1], { pick: 0 }).gs.ps.a.chips, 1);
  assert.equal(run([2, 1], { pick: 0 }).gs.ps.a.chips, 2);
  assert.equal(run([3, 1], { pick: 0 }).gs.ps.a.total, CONFIG.MY_CHOICE_MONEY);
  // 4: activate Pay Day (tile index 1); a is in 1 casino -> 1 chip
  assert.equal(run([4, 1], { pick: 0, tile: 1 }, gs => put(gs, 1, 'a', 1)).gs.ps.a.chips, 1);
  // 5: a die comes back from casino 4
  const five = run([5, 1], { pick: 0, casino: 4, big: false }, gs => put(gs, 4, 'a', 2));
  assert.deepEqual([five.gs.casinos[3].dice.a.small, five.gs.ps.a.small], [1, 4]); // had 3 in supply
  // 5 (other option): turn a remaining die to 4 and place it, without activating anything
  const turn = run([5, 1], { pick: 0, mode: 'rotate', big: false, num: 4 });
  assert.deepEqual([turn.gs.casinos[3].dice.a, turn.gs.ps.a.small], [{ small: 1, big: 0 }, 2]);
  // 6: the Biggy goes on the gold space and pays at payout
  const six = run([6, 1], { pick: 0, big: true });
  assert.equal(six.gs.ps.a.big, 0);
  assert.deepEqual(six.t.gold, { id: 'a', big: 1 });
  endRound({ gs: six.gs });
  assert.ok(six.gs.payout.tiles.some(r => r.tile === 'myChoice'));
  // 6 with an empty supply can't be used; with neither result usable there is nothing to choose
  const bad = run([6, 6], { pick: 0 }, gs => { gs.ps.a.small = 0; gs.ps.a.big = 0; });
  assert.equal(bad.gs.pending, null);
});

test('My Choice: there is one gold space, and a new die sends the old one back to its owner', () => {
  const room = tileRoom(['myChoice', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  gs.ps.a.small = 2; gs.ps.b.small = 2;
  withDice([6, 1], () => lv.activate(room, 'a', t, 'turn'));
  resolve(room, 'a', { pick: 0, big: false });
  withDice([6, 1], () => lv.activate(room, 'b', t, 'turn'));
  resolve(room, 'b', { pick: 0, big: false });
  assert.deepEqual(t.gold, { id: 'b', big: 0 });
  assert.equal(gs.ps.a.small, 2); // a's die came back
  endRound(room);
  assert.deepEqual(gs.payout.tiles.find(r => r.tile === 'myChoice').lines.map(l => l.id), ['b']);
});

test('tiles are double-sided like the real ones: two sides of one tile never appear together', () => {
  const sideOf = {};
  for (const [k, sides] of Object.entries(CONFIG.TILE_SIDES)) sides.forEach(id => { sideOf[id] = k; });
  for (let i = 0; i < 300; i++) {
    const t = mkRoom(3, true).gs.tiles;
    assert.equal(new Set(t.map(x => sideOf[x.id])).size, 3);
    assert.ok(t.every(x => CONFIG.ENABLED_TILES.includes(x.id)));
  }
});

test('Prime Time: the clear leader adds black dice before payout', () => {
  const room = tileRoom(['primeTime', 'payDay', 'jackpot']);
  const gs = room.gs;
  put(gs, 1, 'b', 3); put(gs, 1, 'c', 1);
  withDice([6, 2], () => endRound(room));
  assert.equal(gs.pending.kind, 'primeTime');
  assert.equal(gs.pending.pid, 'b');
  assert.equal(gs.phase, 'tile');
  assert.equal(lv.action(room, player(room, 'c'), 'tileChoice', { use: [true, true] }), "It's not your choice.");
  lv.action(room, player(room, 'b'), 'tileChoice', { use: [true, false] });
  assert.equal(gs.phase, 'payout');
  assert.equal(gs.payout.results[5].counts.b, 1); // the black 6 counted as b's die in casino 6
  assert.equal(gs.payout.results[1].counts.b, undefined); // the 2 was not used
});

test('Prime Time: nothing happens without a clear leader', () => {
  const room = tileRoom(['primeTime', 'payDay', 'jackpot']);
  const gs = room.gs;
  put(gs, 1, 'b', 2); put(gs, 1, 'c', 2);
  endRound(room);
  assert.equal(gs.phase, 'payout');
});

test('the host can resolve a choice for a player who went offline', () => {
  const room = tileRoom(['blockIt', 'payDay', 'jackpot']);
  const gs = room.gs;
  lv.activate(room, 'b', gs.tiles[0], 'turn');
  gs.phase = 'tile';
  assert.match(lv.action(room, player(room, 'a'), 'forceResolve'), /still choosing/);
  player(room, 'b').connected = false;
  assert.equal(lv.action(room, player(room, 'a'), 'forceResolve'), undefined);
  assert.equal(gs.pending, null);
});


// ---------- phase 3 tiles (values from photos of the real tiles) ----------
test('Lucky Punch: the left player guesses; a wrong guess pays by the number hidden', () => {
  const room = tileRoom(['luckyPunch', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  const guesser = gs.order[(gs.order.indexOf('a') + 1) % gs.order.length];
  lv.activate(room, 'a', t, 'turn'); gs.phase = 'tile';
  assert.equal(lv.action(room, player(room, guesser), 'tileChoice', { count: 1 }), "It's not your choice.");
  lv.action(room, player(room, 'a'), 'tileChoice', { count: 2 });
  assert.equal(gs.pending.pid, guesser);
  assert.equal(lv.view(room, guesser).pending.hidden, undefined); // the hidden number never reaches the guesser
  lv.action(room, player(room, guesser), 'tileChoice', { count: 3 });
  assert.equal(gs.ps.a.total, 30); // 2 hidden -> $30k
  // right guess: nothing
  gs.phase = 'tile'; gs.pending = { kind: 'luckyPunch', stage: 'guess', pid: guesser, owner: 'a', hidden: 1, tile: 0, after: 'turn' };
  lv.action(room, player(room, guesser), 'tileChoice', { count: 1 });
  assert.equal(gs.ps.a.chips, 0);
  gs.phase = 'tile'; gs.pending = { kind: 'luckyPunch', stage: 'guess', pid: guesser, owner: 'a', hidden: 1, tile: 0, after: 'turn' };
  lv.action(room, player(room, guesser), 'tileChoice', { count: 3 });
  assert.equal(gs.ps.a.chips, 2); // 1 hidden -> 2 chips
});

test('Fifty Fifty: climb the track by guessing higher/lower; a wrong guess or the same total loses', () => {
  const room = tileRoom(['fiftyFifty', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  withDice([3, 3], () => lv.activate(room, 'a', t, 'turn'));   // total 6, on the $0 space
  assert.deepEqual([gs.pending.total, gs.pending.pos], [6, 0]);
  withDice([5, 5], () => resolve(room, 'a', { bet: 'higher' }));  // 10 > 6: up to 1 chip
  assert.equal(gs.pending.pos, 1);
  withDice([2, 3], () => resolve(room, 'a', { bet: 'lower' }));   // 5 < 10: up to $30k
  withDice([4, 4], () => resolve(room, 'a', { bet: 'higher' }));  // 8 > 5: up to $40k
  resolve(room, 'a', { take: true });
  assert.equal(gs.ps.a.total, 40);
  // the same total loses
  withDice([3, 3], () => lv.activate(room, 'b', t, 'turn'));
  withDice([2, 4], () => resolve(room, 'b', { bet: 'higher' }));
  assert.deepEqual([gs.pending, gs.ps.b.total, gs.ps.b.chips], [null, 0, 0]);
});

test('Power Play: a clear majority takes the token; it lets you place a die as any number instead of rolling', () => {
  const room = tileRoom(['powerPlay', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  put(gs, 1, 'a', 2); put(gs, 1, 'b', 2);
  lv.activate(room, 'a', t, 'turn');
  assert.equal(t.holder, null); // tie at the top: no clear majority
  put(gs, 1, 'a', 3);
  lv.activate(room, 'a', t, 'turn');
  assert.equal(t.holder, 'a');
  // a uses it: the die lands on casino 2, which activates Pay Day (a is now in casinos 1 and 2 -> 2 chips)
  gs.turn = gs.order.indexOf('a'); gs.phase = 'roll'; gs.ps.a.small = 2;
  assert.equal(lv.action(room, player(room, 'a'), 'powerPlay', { big: false, num: 2 }), undefined);
  assert.equal(gs.casinos[1].dice.a.small, 1);
  assert.equal(gs.ps.a.chips, 2);
  gs.turn = gs.order.indexOf('b'); gs.phase = 'roll';
  assert.match(lv.action(room, player(room, 'b'), 'powerPlay', { num: 3 }), /don't hold/);
});

test('No Entry!: closes another casino (no adding or removing dice) and pays from the ring track', () => {
  const room = tileRoom(['noEntry', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  lv.activate(room, 'a', t, 'turn');
  assert.match(resolve(room, 'a', { casino: 1 }), /another casino/);  // not its own casino
  resolve(room, 'a', { casino: 5 });
  assert.equal(isClosed(gs, 5), true);
  assert.equal(gs.ps.a.chips, 2); // first space: 2 chips
  lv.activate(room, 'b', t, 'turn');
  resolve(room, 'b', { casino: 4 });
  assert.equal(gs.ps.b.total, 30); // second space: $30k
  lv.activate(room, 'c', t, 'turn');
  resolve(room, 'c', { keep: true });  // leaving it: no move, no reward
  assert.deepEqual([t.closed, t.pos, gs.ps.c.chips, gs.ps.c.total], [4, 1, 0, 0]);
  // placing on the closed casino is refused; if everything rolled is closed you pass for free
  gs.turn = gs.order.indexOf('a'); gs.phase = 'place'; gs.roll = { small: [4, 4], big: null }; gs.ps.a.chips = 0;
  assert.match(lv.action(room, player(room, 'a'), 'place', { num: 4 }), /closed/);
  assert.equal(lv.action(room, player(room, 'a'), 'skip'), undefined);
});

test('Knockout?: every opponent sends a remaining die to the bar (max 2); you take yours back', () => {
  const room = tileRoom(['knockout', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  Object.assign(gs.ps.b, { small: 3, big: 1 }); Object.assign(gs.ps.c, { small: 0, big: 1 });
  lv.activate(room, 'a', t, 'turn');
  assert.deepEqual([t.bar.b, t.bar.c], [{ small: 1, big: 0 }, { small: 0, big: 1 }]); // small first; c only had the Biggy
  lv.activate(room, 'a', t, 'turn');
  lv.activate(room, 'a', t, 'turn');
  assert.equal(t.bar.b.small, 2); // never more than 2
  lv.activate(room, 'b', t, 'turn');
  assert.equal(t.bar.b, undefined);
  assert.equal(gs.ps.b.small, 3); // b took both back
});

test('Handicap: grey dice start in the casinos; moving one onto a group pays that group', () => {
  const room = mkRoom(3, true);
  const gs = room.gs;
  gs.tiles = [makeTile('handicap', 1), makeTile('payDay', 2), makeTile('jackpot', 3)];
  gs.casinos.forEach(c => { c.dice = {}; });
  lv.CONFIG.HANDICAP_SETUP.forEach((n, i) => { gs.casinos[i].dice.grey = { small: n, big: 0 }; });
  Object.assign(gs.ps.a, { small: 2, big: 0, chips: 0, total: 0 });
  const t = gs.tiles[0];
  lv.activate(room, 'a', t, 'turn');
  resolve(room, 'a', { casino: 6, group: 0 });
  assert.deepEqual([gs.casinos[5].dice.grey.small, t.groups[0], gs.ps.a.chips], [1, 1, 1]);
  lv.activate(room, 'a', t, 'turn');
  resolve(room, 'a', { casino: 6, group: 1 });
  assert.equal(gs.ps.a.total, 30);
  lv.activate(room, 'a', t, 'turn');
  resolve(room, 'a', { casino: 5, group: 2, move: { mode: 'rotate', big: false, num: 3 } });
  assert.deepEqual([gs.casinos[2].dice.a, gs.ps.a.small], [{ small: 1, big: 0 }, 1]);
  lv.activate(room, 'a', t, 'turn');
  resolve(room, 'a', { casino: 4, group: 0 });
  lv.activate(room, 'a', t, 'turn');
  assert.match(resolve(room, 'a', { casino: 4, group: 0 }), /empty space/); // the 2-space group is full
});

test('Black Box: the left player splits the hidden tokens, the winner picks a pile blind', () => {
  const room = tileRoom(['blackBox', 'payDay', 'jackpot']);
  const gs = room.gs;
  put(gs, 1, 'b', 3); put(gs, 1, 'c', 1);
  for (const id of gs.order) gs.ps[id].small = 0;
  endRound(room);
  const splitter = gs.order[(gs.order.indexOf('b') + 1) % gs.order.length];
  assert.deepEqual([gs.pending.kind, gs.pending.pid], ['bbSplit', splitter]);
  assert.equal(lv.view(room, splitter).pending.tokens.length, 6);
  assert.equal(lv.view(room, 'b').pending.tokens, undefined); // the winner can't see them
  assert.match(lv.action(room, player(room, splitter), 'tileChoice', { piles: ['A', 'A', 'A', 'A', 'A', 'A'] }), /3\+3/);
  lv.action(room, player(room, splitter), 'tileChoice', { piles: ['A', 'A', 'A', 'A', 'A', 'B'] });
  assert.deepEqual(lv.view(room, 'b').pending.pileSizes, { A: 5, B: 1 });
  const got = gs.pending.tokens[5];
  const chipsBefore = gs.ps.b.chips;
  lv.action(room, player(room, 'b'), 'tileChoice', { pile: 'B' });
  assert.equal(gs.phase, 'payout');
  assert.ok(gs.payout.tiles.some(r => r.tile === 'blackBox' && r.lines[0].id === 'b'));
  assert.equal(gs.ps.b.chips, chipsBefore + (got.chips || 0));
});

test('Nice Dice: a just-rolled die goes on its number space, bumping any die there to its casino', () => {
  const room = tileRoom(['niceDice', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  // a rolled 1,1,5 and placed the two 1s on casino 1
  gs.ps.a.small = 1; put(gs, 1, 'a', 2);
  gs.turnRoll = { pid: 'a', small: [1, 1, 5], big: null, placed: 1 };
  lv.activate(room, 'a', t, 'turn');
  assert.deepEqual(gs.pending.options.map(o => [o.face, o.placed]), [[1, true], [5, false]]);
  resolve(room, 'a', { opt: 1 }); // the unplaced 5 goes on space 5
  assert.deepEqual([t.slots[5], gs.ps.a.small], [{ id: 'a', big: 0 }, 0]);
  // b bumps it: a's die goes to casino 5
  gs.ps.b.small = 1; gs.turnRoll = { pid: 'b', small: [5], big: null, placed: 2 };
  lv.activate(room, 'b', t, 'turn');
  resolve(room, 'b', { opt: 0 });
  assert.deepEqual([t.slots[5].id, gs.casinos[4].dice.a.small], ['b', 1]);
  for (const id of gs.order) { gs.ps[id].small = 0; gs.ps[id].big = 0; }
  endRound(room);
  assert.equal(gs.payout.tiles.find(r => r.tile === 'niceDice').lines[0].id, 'b');
});


// ---------- rulebook details (from the official PDF) ----------
test('Handicap: taking a grey die is optional (and then there is no reward)', () => {
  const room = tileRoom(['handicap', 'payDay', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  gs.casinos[5].dice.grey = { small: 2, big: 0 };
  lv.activate(room, 'a', t, 'turn');
  resolve(room, 'a', { none: true });
  assert.deepEqual([gs.casinos[5].dice.grey.small, t.groups, gs.ps.a.chips], [2, [0, 0, 0], 0]);
});

test('Power Play: the token goes back as soon as nobody has a clear majority (e.g. after Block It!)', () => {
  // the rulebook example: casino 2 has Power Play with 1 blue, 1 yellow, 2 red; adding 2 blank dice returns red's token
  const room = tileRoom(['blockIt', 'powerPlay', 'jackpot']);
  const gs = room.gs, pp = gs.tiles[1];
  put(gs, 2, 'a', 2); put(gs, 2, 'b', 1); put(gs, 2, 'c', 1);
  lv.activate(room, 'a', pp, 'turn');
  assert.equal(pp.holder, 'a');
  lv.activate(room, 'b', gs.tiles[0], 'turn');
  resolve(room, 'b', { cluster: 2, casino: 2 }); // a 2-cluster of grey dice into casino 2
  assert.equal(pp.holder, null);
});

test('Nice Dice: an already-placed die only counts if it went into this casino', () => {
  const room = tileRoom(['niceDice', 'myChoice', 'jackpot']);
  const gs = room.gs, t = gs.tiles[0];
  // a placed two 3s on casino 3 (My Choice), then activates Nice Dice through My Choice: only the unplaced 5 qualifies
  gs.ps.a.small = 1; put(gs, 3, 'a', 2);
  gs.turnRoll = { pid: 'a', small: [3, 3, 5], big: null, placed: 3 };
  lv.activate(room, 'a', t, 'turn');
  assert.deepEqual(gs.pending.options.map(o => [o.face, o.placed]), [[5, false]]);
});

test('Variant: the host can play with more tiles per round, one per casino', () => {
  const room = { hostId: 'a', options: { royale: true, tiles: 6 }, players: 'abc'.split('').map(id => ({ id, name: id, connected: true })) };
  lv.start(room);
  assert.deepEqual(room.gs.tiles.map(t => t.casino), [1, 2, 3, 4, 5, 6]);
  const sideOf = {};
  for (const [k, sides] of Object.entries(CONFIG.TILE_SIDES)) sides.forEach(id => { sideOf[id] = k; });
  assert.equal(new Set(room.gs.tiles.map(t => sideOf[t.id])).size, 6);
  // a tile on casino 5 activates when dice are placed there
  const gs = room.gs, p5 = gs.tiles[4];
  gs.turn = gs.order.indexOf('a'); gs.phase = 'place'; gs.roll = { small: [5, 5], big: null };
  gs.ps.a.small = 2; gs.ps.a.big = 0;
  lv.action(room, room.players[0], 'place', { num: 5 });
  assert.ok(gs.log.some(l => l.includes(lv.TILES[p5.id].name) || l.includes(lv.TILES[p5.id].icon)) || gs.phase === 'tile');
});

// ---------- full-game bot simulations ----------
const cardsInPlay = gs => gs.deck.length + gs.casinos.reduce((n, c) => n + c.cards.length, 0) + Object.values(gs.ps).reduce((n, p) => n + p.won, 0);

const shuffleArr = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// A bot's "turn a die to any number and place it / take one back" answer
function botMove(gs, pid) {
  const p = gs.ps[pid], pick = a => a[Math.floor(Math.random() * a.length)];
  const placed = gs.casinos.filter(x => !isClosed(gs, x.num) && weight(x.dice[pid]) > 0);
  const open = [1, 2, 3, 4, 5, 6].filter(n => !isClosed(gs, n));
  if (placed.length && (!(p.small || p.big) || Math.random() < .5)) {
    const c = pick(placed), m = c.dice[pid];
    return { mode: 'back', casino: c.num, big: m.small ? (m.big > 0 && Math.random() < .5) : true };
  }
  return { mode: 'rotate', big: p.small ? (p.big > 0 && Math.random() < .5) : true, num: pick(open) };
}
// A bot's random answer to whatever tile is waiting on it
function botAnswer(gs) {
  const pend = gs.pending, t = gs.tiles[pend.tile], pid = pend.pid, p = gs.ps[pid];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const open = [1, 2, 3, 4, 5, 6].filter(n => !isClosed(gs, n));
  switch (pend.kind) {
    case 'luckyPunch': return { count: 1 + Math.floor(Math.random() * 3) };
    case 'fiftyFifty': return Math.random() < .4 ? { take: true } : { bet: pend.total >= 7 ? 'lower' : 'higher' };
    case 'noEntry': return t.closed && Math.random() < .3 ? { keep: true } : { casino: pick([1, 2, 3, 4, 5, 6].filter(n => n !== t.casino && n !== t.closed)) };
    case 'handicap': {
      if (Math.random() < .15) return { none: true };
      const c = pick(gs.casinos.filter(x => !isClosed(gs, x.num) && x.dice.grey && x.dice.grey.small > 0));
      const g = pick(t.groups.map((n, i) => i).filter(i => t.groups[i] < lv.CONFIG.HANDICAP_GROUPS[i].size));
      return { casino: c.num, group: g, move: botMove(gs, pid) };
    }
    case 'niceDice': return Math.random() < .3 ? { none: true } : { opt: Math.floor(Math.random() * pend.options.length) };
    case 'bbSplit': { const n = pick([3, 4, 5]); return { piles: shuffleArr(pend.tokens.map((x, i) => (i < n ? 'A' : 'B'))) }; }
    case 'bbPick': return { pile: pick(['A', 'B']) };
    case 'blockIt': return { cluster: Math.floor(Math.random() * t.clusters.length), casino: pick(open) };
  }
  if (pend.kind === 'doubleDown') { const m = gs.casinos[t.casino - 1].dice[pid]; return { small: Math.floor(Math.random() * (m.small + 1)), big: m.big > 0 && Math.random() < .5 }; }
  if (pend.kind === 'primeTime') return { use: [Math.random() < .5, Math.random() < .5] };
  const k = pick([0, 1].filter(i => pend.valid[i])), face = pend.dice[k];
  if (face === 4) return { pick: k, tile: pick(gs.tiles.map((x, i) => i).filter(i => i !== pend.tile && !isClosed(gs, gs.tiles[i].casino))) };
  if (face === 5) return { pick: k, ...botMove(gs, pid) };
  if (face === 6) return { pick: k, big: p.small ? (p.big > 0 && Math.random() < .5) : true };
  return { pick: k };
}

function simulate(games, royale, tiles = 3) {
  for (let g = 0; g < games; g++) {
    const n = 2 + (g % 4);
    const room = royale && tiles !== 3
      ? (() => { const r = { hostId: 'a', options: { royale, tiles }, players: 'abcde'.split('').slice(0, n).map(id => ({ id, name: id, connected: true })) }; lv.start(r); return r; })()
      : mkRoom(n, royale);
    const gs = room.gs;
    let steps = 0;
    const rounds = new Set([gs.round]);
    while (gs.phase !== 'over') {
      assert.ok(++steps < 3000, `game ${g} stuck in phase ${gs.phase}`);
      assert.equal(cardsInPlay(gs), DECK_SIZE, `game ${g}: casino cards not conserved`);
      for (const p of Object.values(gs.ps)) assert.ok(p.total >= 0 && p.chips >= 0 && p.small >= 0 && p.big >= 0, `game ${g}: negative counts`);
      if (gs.phase === 'payout') { assert.equal(lv.action(room, room.players[0], 'continue'), undefined); rounds.add(gs.round); continue; }
      if (gs.phase === 'tile') { assert.equal(lv.action(room, player(room, gs.pending.pid), 'tileChoice', botAnswer(gs)), undefined, `game ${g}: bad tile answer`); continue; }
      const id = gs.order[gs.turn], me = player(room, id), p = gs.ps[id];
      assert.ok(p.small > 0 || p.big > 0, `game ${g}: turn given to a player with no dice`);
      const open = [1, 2, 3, 4, 5, 6].filter(n => !isClosed(gs, n));
      if (gs.tiles.some(t => t.id === 'powerPlay' && t.holder === id) && Math.random() < .5) {
        assert.equal(lv.action(room, me, 'powerPlay', { big: !p.small, num: open[Math.floor(Math.random() * open.length)] }), undefined);
        continue;
      }
      assert.equal(lv.action(room, me, 'roll'), undefined);
      const faces = [...gs.roll.small, ...(gs.roll.big ? [gs.roll.big] : [])].filter(f => !isClosed(gs, f));
      if (!faces.length || (p.chips > 0 && Math.random() < .1)) assert.equal(lv.action(room, me, 'skip'), undefined);
      else assert.equal(lv.action(room, me, 'place', { num: faces[Math.floor(Math.random() * faces.length)] }), undefined);
    }
    assert.equal(cardsInPlay(gs), DECK_SIZE);
    assert.deepEqual([...rounds].sort(), [1, 2, 3]);
    assert.ok(gs.winners.length >= 1);
  }
}

test('500 bot games, Basic (2–5 players): no stuck states, cards conserved, 3 rounds', () => simulate(500, false));
test('500 bot games, Royale with all 16 tile faces (2–5 players): no stuck states, cards conserved, 3 rounds', () => simulate(500, true));
test('500 bot games, Royale variant with 6 tiles per round (2–5 players)', () => simulate(500, true, 6));
