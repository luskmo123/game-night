// LAS VEGAS ROYALE (see docs/las-vegas-royale.md)
// Phase 1: the base "Las Vegas" game. Phase 2: the first 8 Royale casino tiles (host can turn tiles off in the lobby).
// Money is in $1,000s throughout (a 60 card is $60,000). Each player's money is a total plus a card count,
// because tile rewards and payments to the bank can need change.

const CONFIG = {
  ROUNDS: 3,
  SMALL_DICE: 7,            // plus one Biggy per player
  BIGGY_WEIGHT: 2,          // the Biggy counts as this many dice for majority and ties
  CHIPS_PER_ROUND: 2,
  CHIP_VALUE: 10,           // each leftover chip is worth $10k at the end
  CARDS_PER_CASINO: 2,
  DECK: { 30: 11, 40: 11, 50: 13, 60: 15, 70: 13, 80: 11, 90: 9, 100: 7 }, // value: count (90 cards)
  COLORS: ['#ff3b6b', '#2ec5ff', '#ffd23f', '#3dff8b', '#b56bff'],
  NEUTRAL: 'neutral',       // the 2-player dealer
  GREY: 'grey',             // Block It! dice: another imaginary player

  // ---- Royale tiles ----
  ENABLED_TILES: ['jackpot', 'primeTime', 'highFive', 'badLuck', 'payDay', 'blockIt', 'doubleDown', 'myChoice'],
  // The 8 physical tiles are double-sided (as in the box): two sides of one tile are never out together
  TILE_SIDES: { A: ['luckyPunch', 'jackpot'], B: ['primeTime', 'fiftyFifty'], C: ['highFive', 'badLuck'], D: ['payDay', 'powerPlay'],
    E: ['noEntry', 'knockout'], F: ['blockIt', 'handicap'], G: ['blackBox', 'doubleDown'], H: ['niceDice', 'myChoice'] },
  TILES_PER_ROUND: 3,
  TILE_CASINOS: [1, 2, 3],
  JACKPOT_START: 30, JACKPOT_STEP: 10, JACKPOT_MAX: 80,
  HIGH_FIVE_DICE: 5, HIGH_FIVE_PRIZE: 100,
  BAD_LUCK_COST: 50,
  PAY_DAY_PER_CASINO: 10,   // $10k or $20k is paid as 1 or 2 chips, more as money
  BLOCK_IT_CLUSTERS: [1, 1, 2, 2, 3],
  DOUBLE_DOWN_PRIZES: [60, 30],
  MY_CHOICE_MONEY: 30,      // result 3
  MY_CHOICE_GOLD: 60,       // result 6: paid at payout
};
const DECK_SIZE = Object.values(CONFIG.DECK).reduce((a, b) => a + b, 0);
const IMAGINARY = [CONFIG.NEUTRAL, CONFIG.GREY];

const TILES = {
  jackpot: { name: 'Jackpot', icon: '💰', short: 'Roll 2 black dice: a 7 or a double wins the jackpot.',
    full: `When you place dice here, roll 2 black dice. A total of 7 or a double wins the jackpot (starts at $${CONFIG.JACKPOT_START}k) and it resets. Otherwise it grows by $${CONFIG.JACKPOT_STEP}k, up to $${CONFIG.JACKPOT_MAX}k.` },
  primeTime: { name: 'Prime Time', icon: '📺', short: 'Before payout, the leader here rolls 2 bonus dice.',
    full: 'Before payout, the player about to win this casino (clear majority) rolls 2 black dice and may add none, one or both to the matching casinos. They count as that player\'s dice.' },
  highFive: { name: 'High Five', icon: '🖐️', short: `First to ${CONFIG.HIGH_FIVE_DICE} dice here wins $${CONFIG.HIGH_FIVE_PRIZE}k.`,
    full: `The first player with ${CONFIG.HIGH_FIVE_DICE} dice in this casino (the Biggy counts as 2) takes the High Five token, worth $${CONFIG.HIGH_FIVE_PRIZE}k at payout.` },
  badLuck: { name: 'Bad Luck', icon: '🐈‍⬛', short: `Before payout, the fewest dice here pays $${CONFIG.BAD_LUCK_COST}k.`,
    full: `Before payout, every player with the fewest dice here (0 counts, before ties are removed) pays $${CONFIG.BAD_LUCK_COST}k to the bank. If you can't pay, you hand over everything, with chips worth $${CONFIG.CHIP_VALUE}k each.` },
  payDay: { name: 'Pay Day', icon: '💵', short: `$${CONFIG.PAY_DAY_PER_CASINO}k for every casino you're in.`,
    full: `Count the casinos where you have at least 1 die and get $${CONFIG.PAY_DAY_PER_CASINO}k each. $10k or $20k is paid as 1 or 2 chips, more as money from the bank.` },
  blockIt: { name: 'Block It!', icon: '🧱', short: 'Move a cluster of grey dice into any casino.',
    full: 'Grey dice sit here in clusters of 1, 1, 2, 2 and 3. Move one whole cluster into any casino. Grey dice play as a neutral player at payout, so they can block or tie.' },
  doubleDown: { name: 'Double Down', icon: '✌️', short: `Move your dice onto the tile: it pays $${CONFIG.DOUBLE_DOWN_PRIZES[0]}k / $${CONFIG.DOUBLE_DOWN_PRIZES[1]}k.`,
    full: `You may move any of your dice from this casino onto the tile. At payout the tile pays like a casino: 1st $${CONFIG.DOUBLE_DOWN_PRIZES[0]}k, 2nd $${CONFIG.DOUBLE_DOWN_PRIZES[1]}k, ties cancel. Dice on the tile don't count for the casino.` },
  myChoice: { name: 'My Choice', icon: '🎯', short: 'Roll 2 black dice and pick a reward.',
    full: `Roll 2 black dice and pick one result: 1 = +1 chip, 2 = +2 chips, 3 = +$${CONFIG.MY_CHOICE_MONEY}k, 4 = activate another tile, 5 = turn one of your remaining dice to any number and place it (no tile activation), or take one of your dice back from a casino, 6 = put one of your remaining dice on the gold space, sending back any die already there ($${CONFIG.MY_CHOICE_GOLD}k at payout).` },
};
const MY_CHOICE_TEXT = { 1: '+1 chip', 2: '+2 chips', 3: `+$${CONFIG.MY_CHOICE_MONEY}k`, 4: 'Activate another tile', 5: 'Place a die as any number, or take one back', 6: `Gold space ($${CONFIG.MY_CHOICE_GOLD}k)` };

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const d6 = () => 1 + Math.floor(Math.random() * 6);
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 60) gs.log.shift(); }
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

// Pay out one casino (or a tile that pays like one). counts: { id: dice weight }; prizes: highest first.
function payoutCasino(prizes, counts) {
  const entries = Object.entries(counts).filter(([, n]) => n > 0);
  const byCount = {};
  for (const [id, n] of entries) (byCount[n] = byCount[n] || []).push(id);
  const cancelled = entries.filter(([, n]) => byCount[n].length > 1).map(([id]) => id);
  const ranked = entries.filter(([, n]) => byCount[n].length === 1).sort((a, b) => b[1] - a[1]);
  const sorted = prizes.slice().sort((a, b) => b - a);
  const winners = ranked.slice(0, sorted.length).map(([id], i) => ({ id, card: sorted[i] }));
  const unclaimed = sorted.slice(winners.length);
  return { cancelled, winners, unclaimed };
}

// ---------- money with the bank ----------
function receive(gs, id, amount) {
  const p = gs.ps[id];
  if (!p || amount <= 0) return;
  p.total += amount;
  p.cards += 1;
}
// Pay the bank; anyone short hands over all their money, then chips at $10k each (chips are never given as change)
function charge(gs, id, amount) {
  const p = gs.ps[id];
  if (p.total >= amount) {
    p.total -= amount;
    p.cards = p.total > 0 ? Math.max(1, p.cards - 1) : 0;
    return amount;
  }
  let paid = p.total;
  const chipsNeeded = Math.ceil((amount - paid) / CONFIG.CHIP_VALUE);
  const chips = Math.min(p.chips, chipsNeeded);
  paid += chips * CONFIG.CHIP_VALUE;
  p.chips -= chips;
  p.total = 0;
  p.cards = 0;
  return Math.min(paid, amount);
}

// ---------- tiles ----------
function makeTile(id, casino) {
  const t = { id, casino };
  if (id === 'jackpot') t.pot = CONFIG.JACKPOT_START;
  if (id === 'highFive') t.holder = null;
  if (id === 'blockIt') t.clusters = CONFIG.BLOCK_IT_CLUSTERS.slice();
  if (id === 'doubleDown') t.dice = {};
  if (id === 'myChoice') t.gold = null; // one gold space: { id, big }
  return t;
}
// Shuffle the physical tiles, take 3, and flip each to a random enabled side
function pickTiles() {
  const usable = Object.values(CONFIG.TILE_SIDES).map(sides => sides.filter(id => CONFIG.ENABLED_TILES.includes(id))).filter(s => s.length);
  return shuffle(usable).slice(0, CONFIG.TILES_PER_ROUND).map(sides => sides[Math.floor(Math.random() * sides.length)]);
}
const tileAt = (gs, num) => gs.tiles.find(t => t.casino === num);
const dieName = d => (d.big ? 'the Biggy' : 'a die');

// What the active player could do with each My Choice result
function myChoiceValid(gs, pid, face, tile) {
  const p = gs.ps[pid];
  if (face === 4) return gs.tiles.some(t => t !== tile);
  if (face === 5) return p.small > 0 || p.big > 0 || gs.casinos.some(c => weight(c.dice[pid]) > 0);
  if (face === 6) return p.small > 0 || p.big > 0;
  return true;
}

// A tile wakes up when its owner places dice in its casino (or via My Choice). Some tiles need a choice.
function activate(room, pid, t, after) {
  const gs = room.gs, p = gs.ps[pid], c = gs.casinos[t.casino - 1];
  const name = TILES[t.id].name;
  switch (t.id) {
    case 'jackpot': {
      const dice = [d6(), d6()];
      const win = dice[0] + dice[1] === 7 || dice[0] === dice[1];
      t.last = { dice, win, rollId: ++gs.blackId };
      if (win) { receive(gs, pid, t.pot); log(gs, `💰 ${p.name} rolls ${dice.join('+')} and hits the JACKPOT: ${money(t.pot)}!`); t.pot = CONFIG.JACKPOT_START; }
      else { t.pot = Math.min(CONFIG.JACKPOT_MAX, t.pot + CONFIG.JACKPOT_STEP); log(gs, `💰 ${p.name} rolls ${dice.join('+')}. No luck: the jackpot grows to ${money(t.pot)}.`); }
      return;
    }
    case 'highFive':
      if (!t.holder && weight(c.dice[pid]) >= CONFIG.HIGH_FIVE_DICE) { t.holder = pid; log(gs, `🖐️ ${p.name} takes the High Five token (${money(CONFIG.HIGH_FIVE_PRIZE)} at payout)!`); }
      return;
    case 'payDay': {
      const k = gs.casinos.filter(x => weight(x.dice[pid]) > 0).length;
      const amt = k * CONFIG.PAY_DAY_PER_CASINO;
      if (amt <= 2 * CONFIG.PAY_DAY_PER_CASINO) { p.chips += amt / CONFIG.PAY_DAY_PER_CASINO; log(gs, `💵 Pay Day: ${p.name} is in ${k} casino${k === 1 ? '' : 's'} and gets ${amt / CONFIG.PAY_DAY_PER_CASINO} chip${k === 1 ? '' : 's'}.`); }
      else { receive(gs, pid, amt); log(gs, `💵 Pay Day: ${p.name} is in ${k} casinos and gets ${money(amt)}.`); }
      return;
    }
    case 'blockIt':
      if (!t.clusters.length) return log(gs, `🧱 Block It! has no grey dice left.`);
      gs.pending = { kind: 'blockIt', pid, tile: gs.tiles.indexOf(t), after };
      return;
    case 'doubleDown':
      if (!weight(c.dice[pid])) return;
      gs.pending = { kind: 'doubleDown', pid, tile: gs.tiles.indexOf(t), after };
      return;
    case 'myChoice': {
      const dice = [d6(), d6()];
      t.last = { dice, rollId: ++gs.blackId };
      const valid = dice.map(f => myChoiceValid(gs, pid, f, t));
      log(gs, `🎯 ${p.name} rolls ${dice.join(' and ')} for My Choice.`);
      if (!valid.some(Boolean)) return log(gs, `🎯 Neither result can be used.`);
      gs.pending = { kind: 'myChoice', pid, tile: gs.tiles.indexOf(t), dice, valid, after };
      return;
    }
    default: // primeTime and badLuck act just before payout
      log(gs, `${TILES[t.id].icon} ${name} is set for ${p.name}'s casino ${t.casino}.`);
  }
}

// Apply a player's answer to a pending tile choice. Returns an error string or nothing.
function resolve(room, pid, d) {
  const gs = room.gs, pend = gs.pending, p = gs.ps[pid];
  const t = gs.tiles[pend.tile];
  gs.pending = null;
  const fail = msg => { gs.pending = pend; return msg; };
  switch (pend.kind) {
    case 'blockIt': {
      const size = t.clusters[d.cluster], num = +d.casino;
      if (!size || !(num >= 1 && num <= 6)) return fail('Pick a cluster and a casino.');
      t.clusters.splice(d.cluster, 1);
      addDice(gs.casinos[num - 1], CONFIG.GREY, size, 0);
      log(gs, `🧱 ${p.name} moves ${size} grey ${size === 1 ? 'die' : 'dice'} into casino ${num}.`);
      break;
    }
    case 'doubleDown': {
      const c = gs.casinos[t.casino - 1], mine = c.dice[pid] || { small: 0, big: 0 };
      const small = Math.max(0, Math.floor(+d.small || 0)), big = d.big ? 1 : 0;
      if (small > mine.small || big > mine.big) return fail("You don't have those dice here.");
      if (small + big) {
        mine.small -= small; mine.big -= big;
        addDice(t, pid, small, big, 'dice');
        log(gs, `✌️ ${p.name} doubles down with ${small + big} ${small + big === 1 ? 'die' : 'dice'}.`);
      }
      break;
    }
    case 'myChoice': {
      const k = d.pick === 1 ? 1 : 0, face = pend.dice[k];
      if (!pend.valid[k]) return fail('That result can\'t be used.');
      if (face === 1 || face === 2) { p.chips += face; log(gs, `🎯 ${p.name} takes ${face} chip${face === 1 ? '' : 's'}.`); }
      else if (face === 3) { receive(gs, pid, CONFIG.MY_CHOICE_MONEY); log(gs, `🎯 ${p.name} takes ${money(CONFIG.MY_CHOICE_MONEY)}.`); }
      else if (face === 4) {
        const other = gs.tiles[d.tile];
        if (!other || other === t) return fail('Pick another tile.');
        log(gs, `🎯 ${p.name} activates ${TILES[other.id].name}.`);
        activate(room, pid, other, pend.after);
        if (gs.pending) return; // that tile needs its own choice
      } else if (face === 5 && d.mode === 'rotate') {
        // turn one remaining die to any number and place it there, without activating that casino's tile
        const big = d.big ? 1 : 0, num = +d.num;
        if (big ? !p.big : !p.small) return fail('Pick one of your remaining dice.');
        if (!(num >= 1 && num <= 6)) return fail('Pick a number.');
        if (big) p.big -= 1; else p.small -= 1;
        addDice(gs.casinos[num - 1], pid, 1 - big, big);
        log(gs, `🎯 ${p.name} turns ${dieName({ big })} to ${num} and places it on casino ${num}.`);
      } else if (face === 5) {
        const c = gs.casinos[+d.casino - 1], mine = c && c.dice[pid];
        const big = d.big ? 1 : 0;
        if (!mine || (big ? !mine.big : !mine.small)) return fail('Pick one of your dice in a casino.');
        if (big) { mine.big -= 1; p.big += 1; } else { mine.small -= 1; p.small += 1; }
        log(gs, `🎯 ${p.name} takes ${dieName({ big })} back from casino ${c.num}.`);
      } else if (face === 6) {
        const big = d.big ? 1 : 0;
        if (big ? !p.big : !p.small) return fail('Pick one of your remaining dice.');
        if (big) p.big -= 1; else p.small -= 1;
        if (t.gold && gs.ps[t.gold.id]) {
          const o = gs.ps[t.gold.id];
          if (t.gold.big) o.big += 1; else o.small += 1;
          log(gs, `🎯 ${o.name}'s die goes back to them from the gold space.`);
        }
        t.gold = { id: pid, big };
        log(gs, `🎯 ${p.name} puts ${dieName({ big })} on the gold space (${money(CONFIG.MY_CHOICE_GOLD)} at payout).`);
      }
      break;
    }
    case 'primeTime': {
      const use = Array.isArray(d.use) ? d.use : [];
      pend.dice.forEach((f, i) => { if (use[i]) addDice(gs.casinos[f - 1], pid, 1, 0); });
      const added = pend.dice.filter((f, i) => use[i]);
      log(gs, `📺 Prime Time: ${p.name} adds ${added.length ? added.map(f => `a die to casino ${f}`).join(' and ') : 'nothing'}.`);
      t.done = true;
      break;
    }
  }
  return proceed(room, pend.after);
}

// A sensible answer when the chooser has left or disconnected (the host can apply it)
function defaultChoice(gs) {
  const pend = gs.pending;
  if (pend.kind === 'myChoice') {
    const order = [2, 1, 3, 6, 5, 4];
    const k = [0, 1].filter(i => pend.valid[i]).sort((a, b) => order.indexOf(pend.dice[a]) - order.indexOf(pend.dice[b]))[0];
    const face = pend.dice[k], t = gs.tiles[pend.tile], p = gs.ps[pend.pid];
    const extra = face === 4 ? { tile: gs.tiles.findIndex(x => x !== t) }
      : face === 5 ? (() => {
        const c = gs.casinos.find(x => weight(x.dice[pend.pid]) > 0);
        return c ? { mode: 'back', casino: c.num, big: !c.dice[pend.pid].small } : { mode: 'rotate', big: !p.small, num: t.casino };
      })()
      : face === 6 ? { big: !p.small } : {};
    return { pick: k, ...extra };
  }
  if (pend.kind === 'blockIt') return { cluster: 0, casino: gs.tiles[pend.tile].casino };
  return pend.kind === 'primeTime' ? { use: [false, false] } : { small: 0, big: false };
}

function addDice(holder, id, small, big, key = 'dice') {
  const d = holder[key][id] || (holder[key][id] = { small: 0, big: 0 });
  d.small += small;
  d.big += big;
}

const hasDice = p => p.small > 0 || p.big > 0;

function proceed(room, after) {
  if (after === 'payout') return endRound(room);
  return nextTurn(room);
}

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

function startRound(room) {
  const gs = room.gs;
  gs.round += 1;
  gs.casinos = dealCasinos(gs.deck);
  for (const id of gs.order) {
    const p = gs.ps[id];
    p.small = CONFIG.SMALL_DICE;
    p.big = 1;
    p.chips += CONFIG.CHIPS_PER_ROUND;
  }
  gs.roll = null;
  gs.payout = null;
  gs.pending = null;
  gs.phase = 'roll';
  gs.tiles = [];
  if (gs.royale) {
    gs.tiles = pickTiles().map((id, i) => makeTile(id, CONFIG.TILE_CASINOS[i]));
  }
  log(gs, `🎰 Round ${gs.round} of ${CONFIG.ROUNDS}. Everyone gets ${CONFIG.CHIPS_PER_ROUND} chips.`);
  if (gs.tiles.length) log(gs, `🃏 Tiles this round: ${gs.tiles.map(t => `${TILES[t.id].name} (casino ${t.casino})`).join(', ')}.`);
  // 2 players: a neutral grey dealer throws all 8 dice into the casinos (this never activates tiles)
  if (gs.order.length === 2) {
    const faces = Array.from({ length: CONFIG.SMALL_DICE }, d6);
    const bigFace = d6();
    faces.forEach(f => addDice(gs.casinos[f - 1], CONFIG.NEUTRAL, 1, 0));
    addDice(gs.casinos[bigFace - 1], CONFIG.NEUTRAL, 0, 1);
    log(gs, `⚪ The neutral dealer throws 8 dice into the casinos.`);
  }
  log(gs, `🎲 ${gs.ps[gs.order[gs.turn]].name} starts.`);
}

const countsOf = dice => Object.fromEntries(Object.entries(dice).map(([id, d]) => [id, weight(d)]));

// Round end: Prime Time and Bad Luck happen just before the casinos pay out
function endRound(room) {
  const gs = room.gs;
  const prime = gs.tiles.find(t => t.id === 'primeTime' && !t.done);
  if (prime) {
    prime.done = true;
    const c = gs.casinos[prime.casino - 1];
    const lead = payoutCasino([1], countsOf(c.dice)).winners[0];
    if (lead && gs.ps[lead.id]) {
      const dice = [d6(), d6()];
      prime.last = { dice, rollId: ++gs.blackId };
      log(gs, `📺 Prime Time! ${gs.ps[lead.id].name} leads casino ${c.num} and rolls ${dice.join(' and ')}.`);
      gs.pending = { kind: 'primeTime', pid: lead.id, tile: gs.tiles.indexOf(prime), dice, after: 'payout' };
      gs.phase = 'tile';
      return;
    }
    log(gs, `📺 Prime Time: nobody has a clear lead in casino ${c.num}.`);
  }
  payout(room);
}

function payout(room) {
  const gs = room.gs;
  const tileResults = [];
  // Bad Luck: the fewest dice here (0 counts, before ties are removed) pay the bank
  for (const t of gs.tiles.filter(x => x.id === 'badLuck')) {
    const c = gs.casinos[t.casino - 1];
    const counts = gs.order.map(id => [id, weight(c.dice[id])]);
    const least = Math.min(...counts.map(([, n]) => n));
    const losers = counts.filter(([, n]) => n === least).map(([id]) => id);
    const paid = losers.map(id => [id, charge(gs, id, CONFIG.BAD_LUCK_COST)]);
    tileResults.push({ tile: 'badLuck', casino: t.casino, lines: paid.map(([id, amt]) => ({ id, text: `pays ${money(amt)}`, bad: true })) });
    log(gs, `🐈‍⬛ Bad Luck at casino ${t.casino}: ${losers.map(id => gs.ps[id].name).join(', ')} pay${losers.length === 1 ? 's' : ''} the bank.`);
  }

  const results = gs.casinos.map(c => {
    const counts = countsOf(c.dice);
    const r = payoutCasino(c.cards, counts);
    for (const w of r.winners) {
      if (IMAGINARY.includes(w.id)) gs.deck.push(w.card);
      else { receive(gs, w.id, w.card); gs.ps[w.id].won += 1; }
    }
    gs.deck.push(...r.unclaimed);
    return { num: c.num, cards: c.cards, counts, ...r };
  });

  for (const t of gs.tiles) {
    if (t.id === 'highFive' && t.holder && gs.ps[t.holder]) {
      receive(gs, t.holder, CONFIG.HIGH_FIVE_PRIZE);
      tileResults.push({ tile: 'highFive', casino: t.casino, lines: [{ id: t.holder, text: `+${money(CONFIG.HIGH_FIVE_PRIZE)}` }] });
    }
    if (t.id === 'doubleDown') {
      const r = payoutCasino(CONFIG.DOUBLE_DOWN_PRIZES, countsOf(t.dice));
      r.winners.forEach(w => receive(gs, w.id, w.card));
      if (r.winners.length || r.cancelled.length) tileResults.push({ tile: 'doubleDown', casino: t.casino,
        lines: [...r.winners.map(w => ({ id: w.id, text: `+${money(w.card)}` })), ...r.cancelled.map(id => ({ id, text: 'tie', tie: true }))] });
    }
    if (t.id === 'myChoice' && t.gold && gs.ps[t.gold.id]) {
      receive(gs, t.gold.id, CONFIG.MY_CHOICE_GOLD);
      tileResults.push({ tile: 'myChoice', casino: t.casino, lines: [{ id: t.gold.id, text: `+${money(CONFIG.MY_CHOICE_GOLD)} (gold)` }] });
    }
  }

  gs.payout = { round: gs.round, results, tiles: tileResults };
  for (const c of gs.casinos) c.cards = [];
  // Next start player: whoever took the top card at the highest casino a player won
  let starter = null;
  for (let i = results.length - 1; i >= 0 && starter === null; i--) {
    const top = results[i].winners[0];
    if (top && gs.ps[top.id]) starter = top.id;
  }
  gs.nextStart = starter !== null ? gs.order.indexOf(starter) : (gs.roundStart + 1) % gs.order.length;
  results.forEach(r => {
    const names = r.winners.map(w => `${gs.ps[w.id] ? gs.ps[w.id].name : 'Neutral'} ${money(w.card)}`).join(', ');
    log(gs, `🏦 Casino ${r.num}: ${names || 'no winner'}`);
  });
  gs.phase = 'payout';
}

function finish(gs) {
  gs.phase = 'over';
  const score = id => gs.ps[id].total + gs.ps[id].chips * CONFIG.CHIP_VALUE;
  const tieBreak = id => gs.ps[id].cards + gs.ps[id].chips;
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
  TILES,
  DECK_SIZE,
  payoutCasino,
  dealCasinos,
  activate,
  defaultChoice,
  weight,
  _internals: { makeTile, endRound, resolve, charge }, // for tests

  start(room) {
    const order = room.players.map(p => p.id);
    const ps = {};
    order.forEach((id, i) => {
      const p = room.players.find(x => x.id === id);
      ps[id] = { name: p.name, color: CONFIG.COLORS[i % CONFIG.COLORS.length], small: 0, big: 0, chips: 0, total: 0, cards: 0, won: 0 };
    });
    const turn = Math.floor(Math.random() * order.length);
    const royale = !(room.options && room.options.royale === false);
    room.gs = { order, ps, royale, deck: newDeck(), casinos: [], tiles: [], round: 0, turn, roundStart: turn, phase: 'roll', roll: null,
      rollId: 0, blackId: 0, pending: null, payout: null, nextStart: null, winners: null, log: [] };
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
      gs.turn = gs.roundStart = gs.nextStart;
      return startRound(room);
    }
    if (type === 'forceResolve') {
      if (me.id !== room.hostId) return 'Only the host can do that.';
      if (gs.phase !== 'tile' || !gs.pending) return 'Nobody is choosing.';
      const chooser = room.players.find(p => p.id === gs.pending.pid);
      if (chooser && chooser.connected) return `${chooser.name} is still choosing.`;
      return resolve(room, gs.pending.pid, defaultChoice(gs));
    }
    if (type === 'tileChoice') {
      if (gs.phase !== 'tile' || !gs.pending) return 'Nothing to choose.';
      if (gs.pending.pid !== me.id) return "It's not your choice.";
      return resolve(room, me.id, d);
    }
    if (gs.phase === 'over') return 'The game is over.';
    if (gs.order[gs.turn] !== me.id) return "It's not your turn.";
    const p = gs.ps[me.id];

    if (type === 'roll') {
      if (gs.phase !== 'roll') return gs.phase === 'tile' ? 'Finish the tile first.' : 'You already rolled.';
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
      gs.roll = null;
      const t = tileAt(gs, num);
      if (t) {
        activate(room, me.id, t, 'turn');
        if (gs.pending) { gs.phase = 'tile'; return; }
      }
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
    for (const c of gs.casinos) delete c.dice[pid];
    for (const t of gs.tiles) {
      if (t.dice) delete t.dice[pid];
      if (t.gold && t.gold.id === pid) t.gold = null;
      if (t.holder === pid) t.holder = null;
    }
    gs.order.splice(idx, 1);
    delete gs.ps[pid];
    const fix = i => (i > idx ? i - 1 : i) % gs.order.length;
    gs.roundStart = fix(gs.roundStart);
    if (gs.nextStart !== null) gs.nextStart = fix(gs.nextStart);
    if (gs.phase === 'over' || gs.phase === 'payout') return;
    const wasTurn = idx === gs.turn;
    if (idx < gs.turn) gs.turn -= 1;
    gs.turn = (gs.turn + gs.order.length) % gs.order.length;
    if (gs.pending && gs.pending.pid === pid) {
      const after = gs.pending.after;
      gs.pending = null;
      if (after === 'payout') return payout(room);
      if (wasTurn) gs.turn = (gs.turn - 1 + gs.order.length) % gs.order.length;
      return nextTurn(room);
    }
    if (wasTurn && gs.phase !== 'tile') { gs.turn = (gs.turn - 1 + gs.order.length) % gs.order.length; return nextTurn(room); }
  },

  view(room, pid) {
    const gs = room.gs;
    const over = gs.phase === 'over';
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected : false; };
    const pend = gs.pending;
    return {
      phase: gs.phase,
      royale: gs.royale,
      round: gs.round,
      rounds: CONFIG.ROUNDS,
      turn: gs.order[gs.turn],
      roll: gs.roll,
      rollId: gs.rollId,
      deckCount: gs.deck.length,
      casinos: gs.casinos.map(c => ({ num: c.num, cards: c.cards, dice: c.dice })),
      tiles: gs.tiles.map(t => ({ ...TILES[t.id], id: t.id, casino: t.casino, pot: t.pot, holder: t.holder, clusters: t.clusters, dice: t.dice, gold: t.gold, last: t.last })),
      pending: pend ? { kind: pend.kind, pid: pend.pid, tile: pend.tile, dice: pend.dice, valid: pend.valid,
        chooserOnline: conn(pend.pid), myChoiceText: MY_CHOICE_TEXT } : null,
      payout: gs.payout,
      neutral: gs.order.length === 2,
      neutralColor: '#9aa0aa',
      greyColor: '#5d6470',
      winners: gs.winners,
      chipValue: CONFIG.CHIP_VALUE,
      biggyWeight: CONFIG.BIGGY_WEIGHT,
      log: gs.log.slice(-30),
      players: gs.order.map(id => {
        const p = gs.ps[id];
        // Money stays secret: others only see how many cards you hold (everything is revealed at the end)
        const mine = id === pid || over;
        return { id, name: p.name, color: p.color, connected: conn(id), small: p.small, big: p.big, chips: p.chips,
          cards: p.cards, money: mine ? p.total : null, final: over ? p.total + p.chips * CONFIG.CHIP_VALUE : null };
      }),
    };
  },
};
