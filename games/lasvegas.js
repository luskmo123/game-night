// LAS VEGAS ROYALE — Phase 1: the base "Las Vegas" game (see docs/las-vegas-royale.md)
// Money is in $1,000s throughout (a 60 card is $60,000).

const CONFIG = {
  ROUNDS: 3,
  SMALL_DICE: 7,            // plus one Biggy per player
  BIGGY_WEIGHT: 2,          // the Biggy counts as this many dice for majority and ties
  CHIPS_PER_ROUND: 2,
  CHIP_VALUE: 10,           // each leftover chip is worth $10k at the end
  CARDS_PER_CASINO: 2,
  DECK: { 30: 11, 40: 11, 50: 13, 60: 15, 70: 13, 80: 11, 90: 9, 100: 7 }, // value: count (90 cards)
  COLORS: ['#ff3b6b', '#2ec5ff', '#ffd23f', '#3dff8b', '#b56bff'],
  NEUTRAL: 'neutral',
};
const DECK_SIZE = Object.values(CONFIG.DECK).reduce((a, b) => a + b, 0);

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const d6 = () => 1 + Math.floor(Math.random() * 6);
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 50) gs.log.shift(); }
const money = $k => `$${$k}k`;

function newDeck() {
  const d = [];
  for (const [v, n] of Object.entries(CONFIG.DECK)) for (let i = 0; i < n; i++) d.push(+v);
  return shuffle(d);
}

// Deal 6 pairs and sort them onto casinos 1..6 (highest total at 6; equal totals: higher single card goes higher)
function dealCasinos(deck) {
  const pairs = [];
  for (let i = 0; i < 6; i++) pairs.push(deck.splice(0, CONFIG.CARDS_PER_CASINO).sort((a, b) => b - a));
  const total = p => p.reduce((a, b) => a + b, 0);
  pairs.sort((a, b) => total(a) - total(b) || a[0] - b[0]);
  return pairs.map((cards, i) => ({ num: i + 1, cards, dice: {} }));
}

const weight = d => (d ? d.small + d.big * CONFIG.BIGGY_WEIGHT : 0);

// Pay out one casino. counts: { id: dice weight }. Returns who was cancelled by ties and who won which card.
function payoutCasino(cards, counts) {
  const entries = Object.entries(counts).filter(([, n]) => n > 0);
  const byCount = {};
  for (const [id, n] of entries) (byCount[n] = byCount[n] || []).push(id);
  const cancelled = entries.filter(([, n]) => byCount[n].length > 1).map(([id]) => id);
  const ranked = entries.filter(([, n]) => byCount[n].length === 1).sort((a, b) => b[1] - a[1]);
  const sorted = cards.slice().sort((a, b) => b - a);
  const winners = ranked.slice(0, sorted.length).map(([id], i) => ({ id, card: sorted[i] }));
  const unclaimed = sorted.slice(winners.length);
  return { cancelled, winners, unclaimed };
}

function startRound(room) {
  const gs = room.gs;
  gs.round += 1;
  // cards from the casinos last round that nobody claimed already went to the bottom of the deck
  gs.casinos = dealCasinos(gs.deck);
  for (const id of gs.order) {
    const p = gs.ps[id];
    p.small = CONFIG.SMALL_DICE;
    p.big = 1;
    p.chips += CONFIG.CHIPS_PER_ROUND;
  }
  gs.roll = null;
  gs.payout = null;
  gs.phase = 'roll';
  log(gs, `🎰 Round ${gs.round} of ${CONFIG.ROUNDS}. Everyone gets ${CONFIG.CHIPS_PER_ROUND} chips.`);
  // 2 players: a neutral grey player throws all 8 dice into the casinos
  if (gs.order.length === 2) {
    const faces = Array.from({ length: CONFIG.SMALL_DICE }, d6);
    const bigFace = d6();
    faces.forEach(f => addDice(gs.casinos[f - 1], CONFIG.NEUTRAL, 1, 0));
    addDice(gs.casinos[bigFace - 1], CONFIG.NEUTRAL, 0, 1);
    gs.neutralRoll = { small: faces, big: bigFace };
    log(gs, `⚪ The neutral dealer throws 8 dice into the casinos.`);
  }
  log(gs, `🎲 ${gs.ps[gs.order[gs.turn]].name} starts.`);
}

function addDice(casino, id, small, big) {
  const d = casino.dice[id] || (casino.dice[id] = { small: 0, big: 0 });
  d.small += small;
  d.big += big;
}

const hasDice = p => p.small > 0 || p.big > 0;

function nextTurn(room) {
  const gs = room.gs;
  gs.roll = null;
  const n = gs.order.length;
  for (let k = 1; k <= n; k++) {
    const idx = (gs.turn + k) % n;
    if (hasDice(gs.ps[gs.order[idx]])) { gs.turn = idx; gs.phase = 'roll'; return; }
  }
  endRound(room);
}

function endRound(room) {
  const gs = room.gs;
  const results = gs.casinos.map(c => {
    const counts = Object.fromEntries(Object.entries(c.dice).map(([id, d]) => [id, weight(d)]));
    const r = payoutCasino(c.cards, counts);
    for (const w of r.winners) {
      if (w.id === CONFIG.NEUTRAL) gs.deck.push(w.card);
      else gs.ps[w.id].money.push(w.card);
    }
    gs.deck.push(...r.unclaimed);
    return { num: c.num, cards: c.cards, dice: c.dice, counts, ...r };
  });
  gs.payout = { round: gs.round, results };
  for (const c of gs.casinos) c.cards = [];
  // Next start player: whoever took the top card at the highest casino a player won
  let starter = null;
  for (let i = results.length - 1; i >= 0 && starter === null; i--) {
    const top = results[i].winners[0];
    if (top && top.id !== CONFIG.NEUTRAL && gs.ps[top.id]) starter = top.id;
  }
  gs.nextStart = starter !== null ? gs.order.indexOf(starter) : (gs.roundStart + 1) % gs.order.length;
  results.forEach(r => {
    const names = r.winners.map(w => `${w.id === CONFIG.NEUTRAL ? 'Neutral' : gs.ps[w.id].name} ${money(w.card)}`).join(', ');
    log(gs, `🏦 Casino ${r.num}: ${names || 'no winner'}`);
  });
  gs.phase = 'payout';
}

function finish(gs) {
  gs.phase = 'over';
  const score = id => { const p = gs.ps[id]; return p.money.reduce((a, b) => a + b, 0) + p.chips * CONFIG.CHIP_VALUE; };
  const tieBreak = id => gs.ps[id].money.length + gs.ps[id].chips;
  const ranked = gs.order.slice().sort((a, b) => score(b) - score(a) || tieBreak(b) - tieBreak(a));
  const best = ranked[0];
  gs.winners = ranked.filter(id => score(id) === score(best) && tieBreak(id) === tieBreak(best));
  log(gs, `🏆 ${gs.winners.map(id => gs.ps[id].name).join(' & ')} win${gs.winners.length > 1 ? '' : 's'} with ${money(score(best))}!`);
}

module.exports = {
  id: 'lasvegas',
  name: 'Las Vegas Royale',
  min: 2,
  max: 5,
  CONFIG,
  DECK_SIZE,
  payoutCasino,
  dealCasinos,

  start(room) {
    const order = room.players.map(p => p.id);
    const ps = {};
    order.forEach((id, i) => {
      const p = room.players.find(x => x.id === id);
      ps[id] = { name: p.name, color: CONFIG.COLORS[i % CONFIG.COLORS.length], small: 0, big: 0, chips: 0, money: [] };
    });
    const turn = Math.floor(Math.random() * order.length);
    room.gs = { order, ps, deck: newDeck(), casinos: [], round: 0, turn, roundStart: turn, phase: 'roll', roll: null, rollId: 0,
      payout: null, nextStart: null, neutralRoll: null, winners: null, log: [] };
    startRound(room);
  },

  action(room, me, type, d = {}) {
    const gs = room.gs;
    if (type === 'restart') {
      if (me.id !== room.hostId) return 'Only the host can restart.';
      if (gs.phase !== 'over') return 'The game is still going.';
      return module.exports.start(room);
    }
    if (type === 'continue') {
      if (gs.phase !== 'payout') return 'Nothing to continue.';
      if (gs.round >= CONFIG.ROUNDS) return finish(gs);
      for (const c of gs.casinos) c.dice = {};
      gs.turn = gs.roundStart = gs.nextStart;
      return startRound(room);
    }
    if (gs.phase === 'over') return 'The game is over.';
    if (gs.order[gs.turn] !== me.id) return "It's not your turn.";
    const p = gs.ps[me.id];

    if (type === 'roll') {
      if (gs.phase !== 'roll') return 'You already rolled.';
      gs.roll = { small: Array.from({ length: p.small }, d6), big: p.big ? d6() : null };
      gs.rollId += 1;
      gs.phase = 'place';
      return;
    }
    if (type === 'place') {
      if (gs.phase !== 'place') return 'Roll first.';
      const num = +d.num;
      const smallN = gs.roll.small.filter(f => f === num).length;
      const bigN = gs.roll.big === num ? 1 : 0;
      if (!smallN && !bigN) return `You didn't roll a ${num}.`;
      p.small -= smallN;
      p.big -= bigN;
      addDice(gs.casinos[num - 1], me.id, smallN, bigN);
      log(gs, `🎲 ${p.name} puts ${smallN + bigN} ${smallN + bigN === 1 ? 'die' : 'dice'}${bigN ? ' (incl. the Biggy)' : ''} on casino ${num}.`);
      return nextTurn(room);
    }
    if (type === 'skip') {
      if (gs.phase !== 'place') return 'Roll first.';
      if (p.chips < 1) return 'You have no chips.';
      p.chips -= 1;
      log(gs, `🪙 ${p.name} pays a chip and skips.`);
      return nextTurn(room);
    }
    return 'Unknown action.';
  },

  onRemove(room, pid) {
    const gs = room.gs;
    const idx = gs.order.indexOf(pid);
    if (idx < 0) return;
    const p = gs.ps[pid];
    log(gs, `🚪 ${p.name} left the game.`);
    gs.deck.push(...p.money);
    for (const c of gs.casinos) delete c.dice[pid];
    gs.order.splice(idx, 1);
    delete gs.ps[pid];
    const fix = i => (i > idx ? i - 1 : i) % gs.order.length;
    gs.roundStart = fix(gs.roundStart);
    if (gs.nextStart !== null) gs.nextStart = fix(gs.nextStart);
    if (gs.phase === 'over' || gs.phase === 'payout') return;
    if (idx < gs.turn) gs.turn -= 1;
    else if (idx === gs.turn) { gs.turn = (gs.turn - 1 + gs.order.length) % gs.order.length; return nextTurn(room); }
    gs.turn %= gs.order.length;
  },

  view(room, pid) {
    const gs = room.gs;
    const over = gs.phase === 'over';
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected : false; };
    return {
      phase: gs.phase,
      round: gs.round,
      rounds: CONFIG.ROUNDS,
      turn: gs.order[gs.turn],
      roll: gs.roll,
      rollId: gs.rollId,
      deckCount: gs.deck.length,
      casinos: gs.casinos.map(c => ({ num: c.num, cards: c.cards, dice: c.dice })),
      payout: gs.payout,
      neutral: gs.order.length === 2,
      neutralColor: '#9aa0aa',
      winners: gs.winners,
      chipValue: CONFIG.CHIP_VALUE,
      biggyWeight: CONFIG.BIGGY_WEIGHT,
      log: gs.log.slice(-30),
      players: gs.order.map(id => {
        const p = gs.ps[id];
        const total = p.money.reduce((a, b) => a + b, 0);
        // Money stays secret: others only see how many cards you hold (everything is revealed at the end)
        const mine = id === pid || over;
        return { id, name: p.name, color: p.color, connected: conn(id), small: p.small, big: p.big, chips: p.chips,
          cards: p.money.length, money: mine ? total : null, moneyCards: mine ? p.money.slice().sort((a, b) => b - a) : null,
          final: over ? total + p.chips * CONFIG.CHIP_VALUE : null };
      }),
    };
  },
};
