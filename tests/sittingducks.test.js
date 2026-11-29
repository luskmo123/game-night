// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const sd = require('../games/sittingducks');
const { options, resolve, refill } = sd._internals;
const { CONFIG } = sd;

function mkRoom(n) {
  const ids = 'abcdef'.split('').slice(0, n);
  const room = { hostId: 'a', players: ids.map(id => ({ id, name: id.toUpperCase(), connected: true })) };
  sd.start(room);
  return room;
}
const duck = owner => ({ kind: 'duck', owner });
const water = () => ({ kind: 'water' });
// A room with a chosen line (front first) and an empty duck deck unless given
function lineRoom(cards, deck = []) {
  const room = mkRoom(3);
  const gs = room.gs;
  gs.line = cards.map(c => (c ? { card: c, under: null } : null));
  while (gs.line.length < CONFIG.LINE) gs.line.push(null);
  gs.targets = Array(CONFIG.LINE).fill(false);
  gs.duckDeck = deck;
  return { room, gs };
}
const owners = gs => gs.line.map(s => (!s ? '-' : s.card.kind === 'water' ? 'w' : s.card.owner));
const totalDucks = gs => gs.duckDeck.filter(c => c.kind === 'duck').length
  + gs.line.reduce((n, s) => n + (s ? (s.card.kind === 'duck') + (s.under ? 1 : 0) : 0), 0)
  + Object.values(gs.ps).reduce((n, p) => n + p.shot, 0);

test('setup: 5 ducks per player + 5 water, 6 in line, 3 cards each, 54 action cards', () => {
  const room = mkRoom(4), gs = room.gs;
  assert.equal(gs.line.filter(Boolean).length, 6);
  assert.equal(gs.duckDeck.length + 6, 4 * 5 + 5);
  for (const id of gs.order) assert.equal(gs.ps[id].hand.length, 3);
  assert.equal(gs.actions.length + 12, 54);
  // the colour of the first duck in line starts
  const first = gs.line.map(s => s.card).find(c => c.kind === 'duck');
  assert.equal(gs.order[gs.turn], first.owner);
});

test('Take Aim then Shoot: the duck is shot, the line moves up, the target is used', () => {
  const { gs } = lineRoom([duck('a'), duck('b'), water(), duck('c'), duck('a'), duck('b')], [duck('c')]);
  resolve(gs, 'a', 'takeAim', { space: 1 });
  assert.equal(gs.targets[1], true);
  assert.deepEqual(options(gs, 'a', 'shoot'), [{ space: 1 }]);
  resolve(gs, 'a', 'shoot', { space: 1 });
  assert.equal(gs.ps.b.shot, 1);
  assert.deepEqual(owners(gs), ['a', 'w', 'c', 'a', 'b', 'c']);
  assert.equal(gs.targets[1], false);
});

test('shooting empty water only uses up the target', () => {
  const { gs } = lineRoom([duck('a'), water(), duck('b')]);
  gs.targets[1] = true;
  resolve(gs, 'a', 'shoot', { space: 1 });
  assert.deepEqual([owners(gs).slice(0, 3), gs.targets[1]], [['a', 'w', 'b'], false]);
});

test('Quick Shot removes any duck, targeted or not (never water)', () => {
  const { gs } = lineRoom([duck('a'), water(), duck('b')]);
  assert.deepEqual(options(gs, 'a', 'quickShot'), [{ space: 0 }, { space: 2 }]);
  gs.targets[2] = true;
  resolve(gs, 'a', 'quickShot', { space: 2 });
  assert.deepEqual([gs.ps.b.shot, gs.targets[2]], [1, false]);
});

test('Double Barrel aims at two neighbouring spaces (or one, if the other already has a target)', () => {
  const { gs } = lineRoom([duck('a'), water(), duck('b'), duck('c')]);
  gs.targets[2] = true;
  resolve(gs, 'a', 'doubleBarrel', { space: 0 });
  resolve(gs, 'a', 'doubleBarrel', { space: 2 });
  assert.deepEqual(gs.targets.slice(0, 4), [true, true, true, true]);
  assert.equal(gs.ps.b.shot, 0); // aiming only, nothing is shot
  assert.deepEqual(options(gs, 'a', 'doubleBarrel'), [{ space: 3 }, { space: 4 }]);
});

test('Two Birds shoots two neighbouring targeted cards, ducks if any', () => {
  const { gs } = lineRoom([duck('a'), water(), duck('b'), duck('c'), duck('a'), duck('b')]);
  gs.targets[1] = gs.targets[2] = true;
  assert.deepEqual(options(gs, 'c', 'twoBirds'), [{ space: 1 }]);
  resolve(gs, 'c', 'twoBirds', { space: 1 }); // water stays, b's duck is shot
  assert.deepEqual([owners(gs).slice(0, 5), gs.ps.b.shot, gs.targets.slice(1, 3)], [['a', 'w', 'c', 'a', 'b'], 1, [false, false]]);
});

test('Give Peace a Chance removes every target', () => {
  const { gs } = lineRoom([duck('a'), duck('b')]);
  assert.deepEqual(options(gs, 'a', 'givePeace'), []);
  gs.targets[0] = gs.targets[4] = true;
  resolve(gs, 'a', 'givePeace', {});
  assert.deepEqual(gs.targets, Array(6).fill(false));
});

test('Resurrection returns one of your shot ducks to the bottom of the duck deck', () => {
  const { gs } = lineRoom([duck('b')], [duck('c')]);
  assert.deepEqual(options(gs, 'a', 'resurrection'), []);
  gs.ps.a.shot = 2;
  resolve(gs, 'a', 'resurrection', {});
  assert.deepEqual([gs.ps.a.shot, gs.duckDeck.at(-1)], [1, { kind: 'duck', owner: 'a' }]);
});

test('Misfire shoots the duck next to a targeted duck and uses that target', () => {
  const { gs } = lineRoom([duck('a'), duck('b'), duck('c')]);
  gs.targets[1] = true;
  assert.deepEqual(options(gs, 'a', 'misfire'), [{ from: 1, space: 0 }, { from: 1, space: 2 }]);
  resolve(gs, 'a', 'misfire', { from: 1, space: 2 });
  assert.deepEqual([gs.ps.c.shot, gs.targets[1], owners(gs).slice(0, 2)], [1, false, ['a', 'b']]);
  // the target may also be on water
  const w = lineRoom([duck('a'), water(), duck('c')]).gs; w.targets[1] = true;
  assert.deepEqual(options(w, 'a', 'misfire'), [{ from: 1, space: 0 }, { from: 1, space: 2 }]);
});

test('Bump Left/Right move a target one space, never off the edge or onto another target', () => {
  const { gs } = lineRoom([duck('a'), duck('b'), duck('c')]);
  gs.targets[0] = gs.targets[1] = true;
  assert.deepEqual(options(gs, 'a', 'bumpLeft'), []);
  assert.deepEqual(options(gs, 'a', 'bumpRight'), [{ space: 1 }]);
  resolve(gs, 'a', 'bumpRight', { space: 1 });
  assert.deepEqual(gs.targets.slice(0, 3), [true, false, true]);
});

test('Line Forward: the front card goes under the duck deck, the next one fills the end', () => {
  const { gs } = lineRoom([duck('a'), duck('b'), water(), duck('c'), duck('a'), duck('b')], [duck('c')]);
  resolve(gs, 'a', 'lineForward', {});
  assert.deepEqual(owners(gs), ['b', 'w', 'c', 'a', 'b', 'c']);
  assert.equal(gs.duckDeck.at(-1).owner, 'a');
});

test('Hang Back, Move Ahead and Fast Forward only move your own ducks', () => {
  const { gs } = lineRoom([duck('b'), duck('a'), duck('c'), duck('a')]);
  assert.deepEqual(options(gs, 'a', 'hangBack'), [{ space: 1 }]); // the duck on space 4 is last
  assert.deepEqual(options(gs, 'a', 'moveAhead'), [{ space: 1 }, { space: 3 }]);
  resolve(gs, 'a', 'hangBack', { space: 1 });
  assert.deepEqual(owners(gs).slice(0, 4), ['b', 'c', 'a', 'a']);
  resolve(gs, 'a', 'fastForward', { space: 3 });
  assert.deepEqual(owners(gs).slice(0, 4), ['a', 'b', 'c', 'a']);
});

test('Disorderly Conduckt rearranges the cards; targets stay on their spaces', () => {
  const { gs } = lineRoom([duck('a'), duck('b'), duck('c')]);
  gs.targets[0] = true;
  assert.match(resolve(gs, 'a', 'disorderly', { order: [0, 0, 1] }), /every card/);
  resolve(gs, 'a', 'disorderly', { order: [2, 0, 1] });
  assert.deepEqual([owners(gs).slice(0, 3), gs.targets[0]], [['c', 'a', 'b'], true]);
});

test('Duck Shuffle deals a fresh line from the shuffled deck, keeping every duck', () => {
  const room = mkRoom(4), gs = room.gs, before = totalDucks(gs);
  gs.targets[2] = true;
  resolve(gs, gs.order[0], 'duckShuffle', {});
  assert.equal(gs.line.filter(Boolean).length, 6);
  assert.equal(totalDucks(gs), before);
  assert.equal(gs.targets[2], true);
});

test('Duck and Cover: your duck hides behind a neighbour and survives when the front duck is shot', () => {
  const { gs } = lineRoom([duck('b'), duck('a'), water(), duck('c')], [duck('c')]);
  assert.deepEqual(options(gs, 'a', 'duckAndCover'), [{ space: 1, cover: 0 }]); // space 2 is water
  resolve(gs, 'a', 'duckAndCover', { space: 1, cover: 0 });
  assert.deepEqual([owners(gs).slice(0, 4), gs.line[0].under.owner], [['b', 'w', 'c', 'c'], 'a']);
  gs.targets[0] = true;
  resolve(gs, 'c', 'shoot', { space: 0 });
  assert.deepEqual([gs.ps.b.shot, gs.ps.a.shot, owners(gs)[0], gs.line[0].under], [1, 0, 'a', null]);
});

test('Bottoms Up hides a duck until the start of its owner\'s next turn', () => {
  const room = mkRoom(3), gs = room.gs;
  gs.line = [duck('a'), duck('b'), duck('c'), water(), water(), water()].map(c => ({ card: c, under: null }));
  gs.targets = Array(6).fill(false);
  gs.turn = gs.order.indexOf('a');
  gs.ps.a.hand = [{ id: 901, type: 'bottomsUp' }];
  sd.action(room, room.players[0], 'play', { card: 901, space: 0 });
  assert.equal(gs.line[0].card.hidden, 'a');
  gs.targets[0] = true;
  resolve(gs, 'b', 'shoot', { space: 0 });
  assert.deepEqual([gs.ps.a.shot, gs.targets[0], owners(gs)[0]], [0, false, 'a']);
  // play goes round until it's a's turn again: the duck comes out of hiding
  while (gs.order[gs.turn] !== 'a') {
    const id = gs.order[gs.turn], p = gs.ps[id];
    p.hand = [{ id: 950 + gs.turn, type: 'takeAim' }];
    sd.action(room, room.players.find(x => x.id === id), 'play', { card: p.hand[0].id, space: gs.targets.indexOf(false) });
  }
  assert.equal(gs.line[0].card.hidden, undefined);
});

test('you must play a playable card; you may only discard when nothing can be played', () => {
  const room = mkRoom(3), gs = room.gs, id = gs.order[gs.turn], me = room.players.find(p => p.id === id);
  gs.targets = Array(6).fill(false);
  gs.ps[id].hand = [{ id: 801, type: 'shoot' }, { id: 802, type: 'takeAim' }];
  assert.match(sd.action(room, me, 'discard', { card: 801 }), /must play/);
  assert.match(sd.action(room, me, 'play', { card: 801, space: 0 }), /can't be played/);
  gs.targets = Array(6).fill(true);
  gs.ps[id].hand = [{ id: 803, type: 'takeAim' }];
  assert.equal(sd.action(room, me, 'discard', { card: 803 }), undefined);
});

test('a player whose ducks are all shot keeps playing; the last player with ducks wins', () => {
  const room = mkRoom(3), gs = room.gs;
  gs.ps.b.shot = 5;
  gs.ps.c.shot = 4;
  gs.duckDeck = [];
  gs.line = [duck('c'), duck('a'), water(), water(), water(), water()].map(c => ({ card: c, under: null }));
  gs.targets = [true, false, false, false, false, false];
  gs.turn = gs.order.indexOf('b');
  gs.ps.b.hand = [{ id: 700, type: 'shoot' }];
  assert.equal(sd.action(room, room.players[1], 'play', { card: 700, space: 0 }), undefined);
  assert.deepEqual([gs.phase, gs.winners], ['over', ['a']]);
});

test('an empty duck deck leaves the end of the line empty', () => {
  const { gs } = lineRoom([duck('a'), duck('b'), duck('c'), water(), water(), water()], []);
  gs.targets[0] = true;
  resolve(gs, 'b', 'shoot', { space: 0 });
  assert.deepEqual(owners(gs), ['b', 'c', 'w', 'w', 'w', '-']);
});

// ---------- full games ----------
function botPlay(room) {
  const gs = room.gs, id = gs.order[gs.turn], me = room.players.find(p => p.id === id), hand = gs.ps[id].hand;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const can = hand.filter(c => options(gs, id, c.type).length);
  if (!can.length) return sd.action(room, me, 'discard', { card: pick(hand).id });
  // lean towards shooting so games finish
  const shots = can.filter(c => ['shoot', 'quickShot', 'twoBirds', 'misfire'].includes(c.type));
  const c = shots.length && Math.random() < .7 ? pick(shots) : pick(can);
  const o = pick(options(gs, id, c.type));
  if (o.order) { const cur = gs.line.map((s, i) => (s ? i : -1)).filter(i => i >= 0); return sd.action(room, me, 'play', { card: c.id, order: cur.slice().reverse() }); }
  return sd.action(room, me, 'play', { card: c.id, ...o });
}

test('500 bot games with 2–6 players: always legal, cards conserved, a winner every time', () => {
  for (let g = 0; g < 500; g++) {
    const n = 2 + (g % 5), room = mkRoom(n), gs = room.gs;
    const ducks0 = totalDucks(gs), water0 = 5;
    let steps = 0;
    while (gs.phase !== 'over') {
      assert.ok(++steps < 4000, `game ${g} never ended`);
      assert.equal(botPlay(room), undefined, `game ${g}: illegal move`);
      assert.equal(totalDucks(gs), ducks0, `game ${g}: ducks not conserved`);
      const w = gs.duckDeck.filter(c => c.kind === 'water').length + gs.line.filter(s => s && s.card.kind === 'water').length;
      assert.equal(w, water0, `game ${g}: water not conserved`);
      const actions = gs.actions.length + gs.discard.length + Object.values(gs.ps).reduce((a, p) => a + p.hand.length, 0);
      assert.equal(actions, 54, `game ${g}: action cards not conserved`);
    }
    assert.ok(gs.winners.length >= 1);
    for (const id of gs.winners) assert.ok(gs.ps[id].shot <= CONFIG.DUCKS_IN_DECK);
  }
});
