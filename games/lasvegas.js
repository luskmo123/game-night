// LAS VEGAS ROYALE (see docs/las-vegas-royale.md)
// Phase 1: the base "Las Vegas" game. Phases 2-3: all 16 Royale casino tile faces, on 8 double-sided tiles like the box.
// Tile values come from photos of the real tiles. The host can turn tiles off in the lobby (Basic mode).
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
  COLORS: ['#ff4d5e', '#3d8bff', '#ffd23f', '#3ddc6a', '#a660ff'], // red, blue, yellow, green, purple
  NEUTRAL: 'neutral',       // the 2-player dealer
  GREY: 'grey',             // blank grey dice (Block It! / Handicap): another imaginary player

  // ---- Royale tiles ----
  ENABLED_TILES: ['luckyPunch', 'jackpot', 'primeTime', 'fiftyFifty', 'highFive', 'badLuck', 'payDay', 'powerPlay',
    'noEntry', 'knockout', 'blockIt', 'handicap', 'blackBox', 'doubleDown', 'niceDice', 'myChoice'],
  // The 8 physical tiles are double-sided (as in the box): two sides of one tile are never out together
  TILE_SIDES: { A: ['luckyPunch', 'jackpot'], B: ['primeTime', 'fiftyFifty'], C: ['highFive', 'badLuck'], D: ['payDay', 'powerPlay'],
    E: ['noEntry', 'knockout'], F: ['blockIt', 'handicap'], G: ['blackBox', 'doubleDown'], H: ['niceDice', 'myChoice'] },
  TILES_PER_ROUND: 3,       // rulebook variant: the host may choose 3-6 (tiles go on casinos 1, 2, 3, ...)
  MAX_TILES: 6,
  // Rewards are { chips } or { money } ($k)
  LUCKY_PUNCH: { 1: { chips: 2 }, 2: { money: 30 }, 3: { money: 40 } },   // by number of hidden tokens, if the guess is wrong
  JACKPOT_START: 30, JACKPOT_STEP: 10, JACKPOT_MAX: 80,
  FIFTY_FIFTY_TRACK: [{ money: 0 }, { chips: 1 }, { money: 30 }, { money: 40 }, { money: 60 }],
  HIGH_FIVE_DICE: 5, HIGH_FIVE_PRIZE: 100,
  BAD_LUCK_COST: 50,
  PAY_DAY_PER_CASINO: 10,   // $10k or $20k is paid as 1 or 2 chips, more as money
  NO_ENTRY_TRACK: [{ chips: 2 }, { money: 30 }, {}, { chips: 1 }, {}], // ring after the start arrow; the last space is the arrow
  KNOCKOUT_MAX: 2,          // dice per opponent in the bar (the Biggy counts as one)
  BLOCK_IT_CLUSTERS: [1, 1, 2, 2, 3],
  HANDICAP_SETUP: [1, 1, 1, 2, 2, 2], // grey dice per casino 1..6 when Handicap is out
  HANDICAP_GROUPS: [{ size: 2, reward: { chips: 1 } }, { size: 3, reward: { money: 30 } }, { size: 4, reward: { move: true } }],
  // Black Box tokens. The rulebook text lists 2 chips, $40k, $60k, $80k, $100k; its picture shows $0 tokens exist,
  // so the sixth token is $0.
  BLACK_BOX_TOKENS: [{ chips: 2 }, { money: 40 }, { money: 60 }, { money: 80 }, { money: 100 }, { money: 0 }],
  BLACK_BOX_SPLITS: [[3, 3], [4, 2], [5, 1]],
  DOUBLE_DOWN_PRIZES: [60, 30],
  NICE_DICE_SLOTS: { 1: { chips: 1 }, 2: { chips: 2 }, 3: { money: 30 }, 4: { money: 40 }, 5: { money: 50 }, 6: { money: 60 } },
  MY_CHOICE_MONEY: 30,      // result 3
  MY_CHOICE_GOLD: 60,       // result 6: paid at payout
};
const DECK_SIZE = Object.values(CONFIG.DECK).reduce((a, b) => a + b, 0);
const IMAGINARY = [CONFIG.NEUTRAL, CONFIG.GREY];

const money = $k => `$${$k}k`;
const rewardText = r => (r.chips ? `${r.chips} chip${r.chips > 1 ? 's' : ''}` : r.money ? money(r.money) : r.move ? 'move a die' : 'nothing');

const TILES = {
  luckyPunch: { name: 'Lucky Punch', icon: '👊', short: 'Hide 1–3 tokens; if the next player guesses wrong, you win.',
    full: `Secretly hide 1, 2 or 3 tokens in your fist. The player on your left guesses how many. If they're wrong you get: 1 → 2 chips, 2 → $30k, 3 → $40k. If they're right, nothing.` },
  jackpot: { name: 'Jackpot', icon: '💰', short: 'Roll 2 black dice: a 7 or a double wins the jackpot.',
    full: `When you place dice here, roll 2 black dice. A total of 7 or a double wins the jackpot (starts at $${CONFIG.JACKPOT_START}k) and it resets. Otherwise it grows by $${CONFIG.JACKPOT_STEP}k, up to $${CONFIG.JACKPOT_MAX}k.` },
  primeTime: { name: 'Prime Time', icon: '📺', short: 'Before payout, the leader here rolls 2 bonus dice.',
    full: 'Before payout, the player about to win this casino (clear majority) rolls 2 black dice and may add none, one or both to the matching casinos. They count as that player\'s dice.' },
  fiftyFifty: { name: 'Fifty Fifty', icon: '🔀', short: 'Roll, then bet higher or lower to climb the prize track.',
    full: `Roll 2 black dice and move the counter to the first space. Take the prize there, or bet "higher" or "lower" and roll again. Right: move up one space and choose again. Wrong, or the same total: you get nothing. Track: ${CONFIG.FIFTY_FIFTY_TRACK.map(rewardText).join(' → ')}.` },
  highFive: { name: 'High Five', icon: '🖐️', short: `First to ${CONFIG.HIGH_FIVE_DICE} dice here wins $${CONFIG.HIGH_FIVE_PRIZE}k.`,
    full: `The first player with ${CONFIG.HIGH_FIVE_DICE} dice in this casino (the Biggy counts as 2) takes the High Five token, worth $${CONFIG.HIGH_FIVE_PRIZE}k at payout.` },
  badLuck: { name: 'Bad Luck', icon: '🐈‍⬛', short: `Before payout, the fewest dice here pays $${CONFIG.BAD_LUCK_COST}k.`,
    full: `Before payout, every player with the fewest dice here (0 counts, before ties are removed) pays $${CONFIG.BAD_LUCK_COST}k to the bank. If you can't pay, you hand over everything, with chips worth $${CONFIG.CHIP_VALUE}k each.` },
  payDay: { name: 'Pay Day', icon: '💵', short: `$${CONFIG.PAY_DAY_PER_CASINO}k for every casino you're in.`,
    full: `Count the casinos where you have at least 1 die and get $${CONFIG.PAY_DAY_PER_CASINO}k each. $10k or $20k is paid as 1 or 2 chips, more as money from the bank.` },
  powerPlay: { name: 'Power Play', icon: '⚡', short: 'Clear majority here takes the token: place a die as any number.',
    full: 'If you alone have the most dice here, take the Power Play token (from the tile or another player). On any later turn while you hold it, instead of rolling you may turn one of your remaining dice to any number and place it there (its tile activates). If nobody has a clear majority here, the token goes back to the tile.' },
  noEntry: { name: 'No Entry!', icon: '⛔', short: 'Close another casino and take a reward.',
    full: `Put the No Entry token on another casino: nobody can add or remove dice there, tiles included. Then move the counter one space and take its reward (${CONFIG.NO_ENTRY_TRACK.map(rewardText).join(', ')}, then round again). The next activator may leave the token where it is, but then gets nothing.` },
  knockout: { name: 'Knockout?', icon: '🥊', short: 'Every opponent puts a remaining die in the bar.',
    full: `Every opponent must put one of their remaining dice in the bar (max ${CONFIG.KNOCKOUT_MAX} each, the Biggy counts as one). You take all your own dice back from the bar. Dice in the bar don't count at payout.` },
  blockIt: { name: 'Block It!', icon: '🧱', short: 'Move a cluster of grey dice into any casino.',
    full: 'Grey dice sit here in clusters of 1, 1, 2, 2 and 3. Move one whole cluster into any casino. Grey dice play as a neutral player at payout, so they can block or tie.' },
  handicap: { name: 'Handicap', icon: '♿', short: 'Take a grey die from a casino onto the tile for a reward.',
    full: `Grey dice start in the casinos (1 each in casinos 1–3, 2 each in 4–6). Take one grey die from any casino and put it in a group on this tile: ${CONFIG.HANDICAP_GROUPS.map(g => `${g.size} spaces → ${g.reward.move ? 'place one of your dice as any number (no tile) or take one back' : rewardText(g.reward)}`).join('; ')}.` },
  blackBox: { name: 'Black Box', icon: '🎁', short: 'The winner here picks one of two hidden piles of rewards.',
    full: 'At payout, the player to the left of this casino\'s winner splits 6 hidden reward tokens into two piles (3+3, 4+2 or 5+1). The winner picks one pile without looking and gets everything in it.' },
  doubleDown: { name: 'Double Down', icon: '✌️', short: `Move your dice onto the tile: it pays $${CONFIG.DOUBLE_DOWN_PRIZES[0]}k / $${CONFIG.DOUBLE_DOWN_PRIZES[1]}k.`,
    full: `You may move any of your dice from this casino onto the tile. At payout the tile pays like a casino: 1st $${CONFIG.DOUBLE_DOWN_PRIZES[0]}k, 2nd $${CONFIG.DOUBLE_DOWN_PRIZES[1]}k, ties cancel. Dice on the tile don't count for the casino.` },
  niceDice: { name: 'Nice Dice', icon: '🎲', short: 'Put a die you just rolled on its number space for a reward.',
    full: `You may put one die you just rolled onto the space with its number. A die already there goes to its matching casino. At payout each die on the tile pays its space: ${[1, 2, 3, 4, 5, 6].map(n => `${n} → ${rewardText(CONFIG.NICE_DICE_SLOTS[n])}`).join(', ')}.` },
  myChoice: { name: 'My Choice', icon: '🎯', short: 'Roll 2 black dice and pick a reward.',
    full: `Roll 2 black dice and pick one result: 1 = +1 chip, 2 = +2 chips, 3 = +$${CONFIG.MY_CHOICE_MONEY}k, 4 = activate another tile, 5 = turn one of your remaining dice to any number and place it (no tile activation), or take one of your dice back from a casino, 6 = put one of your remaining dice on the gold space, sending back any die already there ($${CONFIG.MY_CHOICE_GOLD}k at payout).` },
};
const MY_CHOICE_TEXT = { 1: '+1 chip', 2: '+2 chips', 3: `+$${CONFIG.MY_CHOICE_MONEY}k`, 4: 'Activate another tile', 5: 'Place a die as any number, or take one back', 6: `Gold space ($${CONFIG.MY_CHOICE_GOLD}k)` };

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const d6 = () => 1 + Math.floor(Math.random() * 6);
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 60) gs.log.shift(); }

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
const countsOf = dice => Object.fromEntries(Object.entries(dice).map(([id, d]) => [id, weight(d)]));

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
function give(gs, id, r) {
  if (!gs.ps[id]) return;
  if (r.chips) gs.ps[id].chips += r.chips;
  if (r.money) receive(gs, id, r.money);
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

// ---------- dice helpers ----------
function addDice(holder, id, small, big, key = 'dice') {
  const d = holder[key][id] || (holder[key][id] = { small: 0, big: 0 });
  d.small += small;
  d.big += big;
}
const hasDice = p => p.small > 0 || p.big > 0;
const dieName = d => (d.big ? 'the Biggy' : 'a die');
const tileAt = (gs, num) => gs.tiles.find(t => t.casino === num);
// No Entry! closes a casino: nobody can add or remove dice there, tile effects included
const isClosed = (gs, num) => gs.tiles.some(t => t.id === 'noEntry' && t.closed === num);
const leftOf = (gs, pid) => gs.order[(gs.order.indexOf(pid) + 1) % gs.order.length];
// Return a die to its owner's supply, or (for imaginary players) just drop it
function toSupply(gs, id, big) { const o = gs.ps[id]; if (o) { if (big) o.big += 1; else o.small += 1; } }

// "Turn one of your remaining dice to any number and place it (no tile), or take one of your dice back" (My Choice 5, Handicap)
function canMoveDie(gs, pid) {
  const p = gs.ps[pid];
  const open = [1, 2, 3, 4, 5, 6].filter(n => !isClosed(gs, n));
  return (hasDice(p) && open.length > 0) || gs.casinos.some(c => !isClosed(gs, c.num) && weight(c.dice[pid]) > 0);
}
function moveDie(gs, pid, d) {
  const p = gs.ps[pid], big = d.big ? 1 : 0;
  if (d.mode === 'rotate') {
    const num = +d.num;
    if (big ? !p.big : !p.small) return 'Pick one of your remaining dice.';
    if (!(num >= 1 && num <= 6)) return 'Pick a number.';
    if (isClosed(gs, num)) return `Casino ${num} is closed.`;
    if (big) p.big -= 1; else p.small -= 1;
    addDice(gs.casinos[num - 1], pid, 1 - big, big);
    log(gs, `🎲 ${p.name} turns ${dieName({ big })} to ${num} and places it on casino ${num}.`);
    return null;
  }
  const c = gs.casinos[+d.casino - 1], mine = c && c.dice[pid];
  if (!mine || (big ? !mine.big : !mine.small)) return 'Pick one of your dice in a casino.';
  if (isClosed(gs, c.num)) return `Casino ${c.num} is closed.`;
  if (big) mine.big -= 1; else mine.small -= 1;
  toSupply(gs, pid, big);
  log(gs, `↩️ ${p.name} takes ${dieName({ big })} back from casino ${c.num}.`);
  return null;
}

// ---------- tiles ----------
function makeTile(id, casino) {
  const t = { id, casino };
  if (id === 'jackpot') t.pot = CONFIG.JACKPOT_START;
  if (id === 'highFive' || id === 'powerPlay') t.holder = null;
  if (id === 'blockIt') t.clusters = CONFIG.BLOCK_IT_CLUSTERS.slice();
  if (id === 'doubleDown') t.dice = {};
  if (id === 'myChoice') t.gold = null;               // one gold space: { id, big }
  if (id === 'noEntry') { t.closed = null; t.pos = CONFIG.NO_ENTRY_TRACK.length - 1; } // counter starts on the arrow
  if (id === 'knockout') t.bar = {};
  if (id === 'handicap') t.groups = CONFIG.HANDICAP_GROUPS.map(() => 0);
  if (id === 'niceDice') t.slots = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
  return t;
}
// Shuffle the physical tiles, take n, and flip each to a random enabled side
function pickTiles(n) {
  const usable = Object.values(CONFIG.TILE_SIDES).map(sides => sides.filter(id => CONFIG.ENABLED_TILES.includes(id))).filter(s => s.length);
  return shuffle(usable).slice(0, n).map(sides => sides[Math.floor(Math.random() * sides.length)]);
}

// What the active player could do with each My Choice result
function myChoiceValid(gs, pid, face, tile) {
  const p = gs.ps[pid];
  if (face === 4) return gs.tiles.some(t => t !== tile && !isClosed(gs, t.casino));
  if (face === 5) return canMoveDie(gs, pid);
  if (face === 6) return hasDice(p);
  return true;
}

// Dice this player rolled this turn that could go on Nice Dice: { face, big, placed }
function niceDiceOptions(gs, pid, tile) {
  const r = gs.turnRoll, p = gs.ps[pid];
  if (!r || r.pid !== pid) return [];
  const out = [], seen = new Set();
  const add = (face, big) => {
    const placed = face === r.placed;
    if (placed && face !== tile.casino) return; // "a die you just placed on this casino" only
    const key = `${face}${big}${placed}`;
    if (seen.has(key)) return;
    const c = gs.casinos[face - 1], mine = c.dice[pid];
    const ok = placed ? (!isClosed(gs, face) && mine && (big ? mine.big : mine.small) > 0) : (big ? p.big : p.small) > 0;
    if (ok) { seen.add(key); out.push({ face, big, placed }); }
  };
  r.small.forEach(f => add(f, 0));
  if (r.big) add(r.big, 1);
  return out;
}

// A tile wakes up when someone places dice in its casino (or via My Choice / Power Play). Some tiles need a choice.
function activate(room, pid, t, after) {
  const gs = room.gs, p = gs.ps[pid], c = gs.casinos[t.casino - 1];
  const idx = gs.tiles.indexOf(t);
  const ask = extra => { gs.pending = { pid, tile: idx, after, ...extra }; };
  switch (t.id) {
    case 'luckyPunch':
      return ask({ kind: 'luckyPunch', stage: 'hide', owner: pid });
    case 'jackpot': {
      const dice = [d6(), d6()];
      const win = dice[0] + dice[1] === 7 || dice[0] === dice[1];
      t.last = { dice, win, rollId: ++gs.blackId };
      if (win) { receive(gs, pid, t.pot); log(gs, `💰 ${p.name} rolls ${dice.join('+')} and hits the JACKPOT: ${money(t.pot)}!`); t.pot = CONFIG.JACKPOT_START; }
      else { t.pot = Math.min(CONFIG.JACKPOT_MAX, t.pot + CONFIG.JACKPOT_STEP); log(gs, `💰 ${p.name} rolls ${dice.join('+')}. No luck: the jackpot grows to ${money(t.pot)}.`); }
      return;
    }
    case 'fiftyFifty': {
      const dice = [d6(), d6()];
      t.last = { dice, rollId: ++gs.blackId };
      log(gs, `🔀 ${p.name} rolls ${dice[0] + dice[1]} for Fifty Fifty.`);
      return ask({ kind: 'fiftyFifty', dice, total: dice[0] + dice[1], pos: 0 });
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
    case 'powerPlay': {
      const ranked = Object.entries(countsOf(c.dice)).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
      const clear = ranked.length && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null;
      if (clear === pid) { t.holder = pid; log(gs, `⚡ ${p.name} has the clear majority and takes the Power Play token!`); }
      else if (!clear) { if (t.holder) log(gs, `⚡ Nobody leads casino ${c.num}: the Power Play token goes back to the tile.`); t.holder = null; }
      return;
    }
    case 'noEntry':
      return ask({ kind: 'noEntry' });
    case 'knockout': {
      const sent = [];
      for (const id of gs.order) {
        if (id === pid) continue;
        const o = gs.ps[id], inBar = t.bar[id] ? t.bar[id].small + t.bar[id].big : 0;
        if (inBar >= CONFIG.KNOCKOUT_MAX || !hasDice(o)) continue;
        const big = o.small ? 0 : 1; // a small die if they have one
        if (big) o.big -= 1; else o.small -= 1;
        addDice(t, id, 1 - big, big, 'bar');
        sent.push(o.name);
      }
      const mine = t.bar[pid];
      if (mine && mine.small + mine.big) { p.small += mine.small; p.big += mine.big; delete t.bar[pid]; }
      log(gs, `🥊 Knockout? ${sent.length ? `${sent.join(', ')} send${sent.length === 1 ? 's' : ''} a die to the bar` : 'Nobody has to go to the bar'}${mine ? `; ${p.name} takes their own dice back` : ''}.`);
      return;
    }
    case 'blockIt':
      if (!t.clusters.length) return log(gs, `🧱 Block It! has no grey dice left.`);
      return ask({ kind: 'blockIt' });
    case 'handicap': {
      const source = gs.casinos.some(x => !isClosed(gs, x.num) && x.dice.grey && x.dice.grey.small > 0);
      const room4 = t.groups.some((n, i) => n < CONFIG.HANDICAP_GROUPS[i].size);
      if (!source || !room4) return log(gs, `♿ Handicap: no grey die can be moved.`);
      return ask({ kind: 'handicap' });
    }
    case 'doubleDown':
      if (!weight(c.dice[pid])) return;
      return ask({ kind: 'doubleDown' });
    case 'niceDice': {
      const options = niceDiceOptions(gs, pid, t);
      if (!options.length) return;
      return ask({ kind: 'niceDice', options });
    }
    case 'myChoice': {
      const dice = [d6(), d6()];
      t.last = { dice, rollId: ++gs.blackId };
      const valid = dice.map(f => myChoiceValid(gs, pid, f, t));
      log(gs, `🎯 ${p.name} rolls ${dice.join(' and ')} for My Choice.`);
      if (!valid.some(Boolean)) return log(gs, `🎯 Neither result can be used.`);
      return ask({ kind: 'myChoice', dice, valid });
    }
    default: // primeTime, badLuck and blackBox act at round end
      log(gs, `${TILES[t.id].icon} ${TILES[t.id].name} is set for casino ${t.casino}.`);
  }
}

// Apply a player's answer to a pending tile choice. Returns an error string or nothing.
function resolve(room, pid, d = {}) {
  const gs = room.gs, pend = gs.pending, p = gs.ps[pid];
  const t = gs.tiles[pend.tile];
  gs.pending = null;
  const fail = msg => { gs.pending = pend; return msg; };
  switch (pend.kind) {
    case 'luckyPunch': {
      const n = Math.floor(+d.count);
      if (!(n >= 1 && n <= 3)) return fail('Pick 1, 2 or 3.');
      if (pend.stage === 'hide') {
        const guesser = leftOf(gs, pid);
        log(gs, `👊 ${p.name} hides some tokens. ${gs.ps[guesser].name} must guess how many.`);
        gs.pending = { ...pend, stage: 'guess', pid: guesser, hidden: n };
        return;
      }
      const owner = gs.ps[pend.owner];
      if (n === pend.hidden) log(gs, `👊 ${p.name} guesses ${n}: right! ${owner.name} gets nothing.`);
      else {
        const r = CONFIG.LUCKY_PUNCH[pend.hidden];
        give(gs, pend.owner, r);
        log(gs, `👊 ${p.name} guesses ${n}, but it was ${pend.hidden}: ${owner.name} gets ${rewardText(r)}.`);
      }
      t.last = { hidden: pend.hidden, guess: n };
      break;
    }
    case 'fiftyFifty': {
      const track = CONFIG.FIFTY_FIFTY_TRACK;
      if (d.take || pend.pos >= track.length - 1) {
        const r = track[pend.pos];
        give(gs, pid, r);
        log(gs, `🔀 ${p.name} stops and takes ${rewardText(r)}.`);
        t.last = { ...t.last, result: rewardText(r) };
        break;
      }
      if (d.bet !== 'higher' && d.bet !== 'lower') return fail('Take the prize or bet higher or lower.');
      const dice = [d6(), d6()], total = dice[0] + dice[1];
      t.last = { dice, rollId: ++gs.blackId };
      const right = d.bet === 'higher' ? total > pend.total : total < pend.total;
      if (total === pend.total || !right) {
        log(gs, `🔀 ${p.name} bets ${d.bet} than ${pend.total} and rolls ${total}: lost, nothing this time.`);
        t.last.result = 'lost';
        break;
      }
      log(gs, `🔀 ${p.name} bets ${d.bet} than ${pend.total} and rolls ${total}: right! Up to ${rewardText(track[pend.pos + 1])}.`);
      gs.pending = { ...pend, dice, total, pos: pend.pos + 1 };
      return;
    }
    case 'noEntry': {
      if (d.keep && t.closed) { log(gs, `⛔ ${p.name} leaves the No Entry token on casino ${t.closed}.`); break; }
      const num = +d.casino;
      if (!(num >= 1 && num <= 6) || num === t.casino || num === t.closed) return fail('Pick another casino to close.');
      t.closed = num;
      t.pos = (t.pos + 1) % CONFIG.NO_ENTRY_TRACK.length;
      const r = CONFIG.NO_ENTRY_TRACK[t.pos];
      give(gs, pid, r);
      log(gs, `⛔ ${p.name} closes casino ${num} and gets ${rewardText(r)}.`);
      break;
    }
    case 'blockIt': {
      const size = t.clusters[d.cluster], num = +d.casino;
      if (!size || !(num >= 1 && num <= 6)) return fail('Pick a cluster and a casino.');
      if (isClosed(gs, num)) return fail(`Casino ${num} is closed.`);
      t.clusters.splice(d.cluster, 1);
      addDice(gs.casinos[num - 1], CONFIG.GREY, size, 0);
      log(gs, `🧱 ${p.name} moves ${size} grey ${size === 1 ? 'die' : 'dice'} into casino ${num}.`);
      break;
    }
    case 'handicap': {
      if (d.none) { log(gs, `♿ ${p.name} leaves the grey dice where they are.`); break; }
      const c = gs.casinos[+d.casino - 1], g = CONFIG.HANDICAP_GROUPS[d.group];
      if (!c || !c.dice.grey || !c.dice.grey.small || isClosed(gs, c.num)) return fail('Pick a casino with a grey die.');
      if (!g || t.groups[d.group] >= g.size) return fail('Pick a group with an empty space.');
      // the 4-space group's reward: { move: { mode: 'rotate', big, num } } or { move: { mode: 'back', casino, big } }
      if (g.reward.move && canMoveDie(gs, pid)) {
        const err = moveDie(gs, pid, d.move || {});
        if (err) return fail(err);
      }
      c.dice.grey.small -= 1;
      t.groups[d.group] += 1;
      if (!g.reward.move) give(gs, pid, g.reward);
      log(gs, `♿ ${p.name} takes a grey die from casino ${c.num}${g.reward.move ? '' : ` and gets ${rewardText(g.reward)}`}.`);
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
    case 'niceDice': {
      if (d.none) break;
      const o = pend.options[d.opt];
      if (!o) return fail('Pick one of the dice.');
      if (o.placed) { const mine = gs.casinos[o.face - 1].dice[pid]; if (o.big) mine.big -= 1; else mine.small -= 1; }
      else if (o.big) p.big -= 1; else p.small -= 1;
      const old = t.slots[o.face];
      if (old) {
        if (gs.ps[old.id] && !isClosed(gs, o.face)) addDice(gs.casinos[o.face - 1], old.id, 1 - old.big, old.big);
        else toSupply(gs, old.id, old.big);
        log(gs, `🎲 ${gs.ps[old.id] ? gs.ps[old.id].name : 'A'}'s die is pushed off space ${o.face}.`);
      }
      t.slots[o.face] = { id: pid, big: o.big };
      log(gs, `🎲 ${p.name} puts ${dieName(o)} on Nice Dice space ${o.face} (${rewardText(CONFIG.NICE_DICE_SLOTS[o.face])} at payout).`);
      break;
    }
    case 'myChoice': {
      const k = d.pick === 1 || d.pick === '1' ? 1 : 0, face = pend.dice[k];
      if (!pend.valid[k]) return fail('That result can\'t be used.');
      if (face === 1 || face === 2) { p.chips += face; log(gs, `🎯 ${p.name} takes ${face} chip${face === 1 ? '' : 's'}.`); }
      else if (face === 3) { receive(gs, pid, CONFIG.MY_CHOICE_MONEY); log(gs, `🎯 ${p.name} takes ${money(CONFIG.MY_CHOICE_MONEY)}.`); }
      else if (face === 4) {
        const other = gs.tiles[d.tile];
        if (!other || other === t || isClosed(gs, other.casino)) return fail('Pick another tile.');
        log(gs, `🎯 ${p.name} activates ${TILES[other.id].name}.`);
        activate(room, pid, other, pend.after);
        if (gs.pending) return; // that tile needs its own choice
      } else if (face === 5) {
        const err = moveDie(gs, pid, d.mode === 'rotate' ? d : { ...d, mode: 'back' });
        if (err) return fail(err);
      } else if (face === 6) {
        const big = d.big ? 1 : 0;
        if (big ? !p.big : !p.small) return fail('Pick one of your remaining dice.');
        if (big) p.big -= 1; else p.small -= 1;
        if (t.gold) { toSupply(gs, t.gold.id, t.gold.big); if (gs.ps[t.gold.id]) log(gs, `🎯 ${gs.ps[t.gold.id].name}'s die goes back to them from the gold space.`); }
        t.gold = { id: pid, big };
        log(gs, `🎯 ${p.name} puts ${dieName({ big })} on the gold space (${money(CONFIG.MY_CHOICE_GOLD)} at payout).`);
      }
      break;
    }
    case 'primeTime': {
      const use = Array.isArray(d.use) ? d.use : [];
      const added = [];
      pend.dice.forEach((f, i) => { if (use[i] && !isClosed(gs, f)) { addDice(gs.casinos[f - 1], pid, 1, 0); added.push(f); } });
      log(gs, `📺 Prime Time: ${p.name} adds ${added.length ? added.map(f => `a die to casino ${f}`).join(' and ') : 'nothing'}.`);
      break;
    }
    case 'bbSplit': {
      const piles = Array.isArray(d.piles) ? d.piles : [];
      const a = piles.filter(x => x === 'A').length, b = piles.filter(x => x === 'B').length;
      if (piles.length !== pend.tokens.length || a + b !== pend.tokens.length || !CONFIG.BLACK_BOX_SPLITS.some(([x, y]) => (a === x && b === y) || (a === y && b === x)))
        return fail('Split the tokens 3+3, 4+2 or 5+1.');
      log(gs, `🎁 ${p.name} splits the Black Box tokens ${a} + ${b}. ${gs.ps[pend.winner].name} picks a pile.`);
      gs.pending = { ...pend, kind: 'bbPick', pid: pend.winner, piles };
      return;
    }
    case 'bbPick': {
      const side = d.pile === 'B' ? 'B' : 'A';
      const got = pend.tokens.filter((x, i) => pend.piles[i] === side);
      got.forEach(r => give(gs, pid, r));
      const chips = got.reduce((n, r) => n + (r.chips || 0), 0), cash = got.reduce((n, r) => n + (r.money || 0), 0);
      t.result = { id: pid, pile: side, got: got.map(rewardText), other: pend.tokens.filter((x, i) => pend.piles[i] !== side).map(rewardText), text: [cash ? money(cash) : '', chips ? `${chips} chips` : ''].filter(Boolean).join(' + ') || 'nothing' };
      log(gs, `🎁 ${p.name} picks pile ${side}: ${t.result.got.join(', ')}.`);
      break;
    }
  }
  return proceed(room, pend.after);
}

// A sensible answer when the chooser has left or disconnected (the host can apply it)
function defaultChoice(gs) {
  const pend = gs.pending, t = gs.tiles[pend.tile], p = gs.ps[pend.pid];
  const anyMove = () => {
    const c = gs.casinos.find(x => !isClosed(gs, x.num) && weight(x.dice[pend.pid]) > 0);
    if (c) return { mode: 'back', casino: c.num, big: !c.dice[pend.pid].small };
    return { mode: 'rotate', big: !p.small, num: [1, 2, 3, 4, 5, 6].find(n => !isClosed(gs, n)) };
  };
  switch (pend.kind) {
    case 'myChoice': {
      const order = [2, 1, 3, 6, 5, 4];
      const k = [0, 1].filter(i => pend.valid[i]).sort((a, b) => order.indexOf(pend.dice[a]) - order.indexOf(pend.dice[b]))[0];
      const face = pend.dice[k];
      const extra = face === 4 ? { tile: gs.tiles.findIndex(x => x !== t && !isClosed(gs, x.casino)) } : face === 5 ? anyMove() : face === 6 ? { big: !p.small } : {};
      return { pick: k, ...extra };
    }
    case 'blockIt': return { cluster: 0, casino: [t.casino, 1, 2, 3, 4, 5, 6].find(n => !isClosed(gs, n)) };
    case 'luckyPunch': return { count: pend.stage === 'hide' ? 1 : 2 };
    case 'fiftyFifty': return { take: true };
    case 'noEntry': return t.closed ? { keep: true } : { casino: [1, 2, 3, 4, 5, 6].find(n => n !== t.casino) };
    case 'handicap': {
      const c = gs.casinos.find(x => !isClosed(gs, x.num) && x.dice.grey && x.dice.grey.small > 0);
      const g = t.groups.findIndex((n, i) => n < CONFIG.HANDICAP_GROUPS[i].size);
      return { casino: c.num, group: g, ...(CONFIG.HANDICAP_GROUPS[g].reward.move && canMoveDie(gs, pend.pid) ? { move: anyMove() } : {}) };
    }
    case 'niceDice': return { none: true };
    case 'primeTime': return { use: [false, false] };
    case 'bbSplit': return { piles: pend.tokens.map((x, i) => (i < 3 ? 'A' : 'B')) };
    case 'bbPick': return { pile: 'A' };
    default: return { small: 0, big: false };
  }
}

// Rulebook: "If at any time during the round no player has a clear dice majority, the token is returned to the tile."
function checkPowerPlay(gs) {
  for (const t of gs.tiles) {
    if (t.id !== 'powerPlay' || !t.holder) continue;
    const ranked = Object.values(countsOf(gs.casinos[t.casino - 1].dice)).filter(n => n > 0).sort((a, b) => b - a);
    if (!ranked.length || ranked[0] === ranked[1]) {
      log(gs, `⚡ Nobody has a clear majority in casino ${t.casino}: the Power Play token goes back to the tile.`);
      t.holder = null;
    }
  }
}

function proceed(room, after) {
  checkPowerPlay(room.gs);
  if (after === 'payout') return endRound(room);
  return nextTurn(room);
}

function nextTurn(room) {
  const gs = room.gs;
  checkPowerPlay(gs);
  gs.roll = null;
  gs.turnRoll = null;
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
  gs.turnRoll = null;
  gs.payout = null;
  gs.pending = null;
  gs.phase = 'roll';
  gs.tiles = gs.royale ? pickTiles(gs.tileCount).map((id, i) => makeTile(id, i + 1)) : [];
  log(gs, `🎰 Round ${gs.round} of ${CONFIG.ROUNDS}. Everyone gets ${CONFIG.CHIPS_PER_ROUND} chips.`);
  if (gs.tiles.length) log(gs, `🃏 Tiles this round: ${gs.tiles.map(t => `${TILES[t.id].name} (casino ${t.casino})`).join(', ')}.`);
  if (gs.tiles.some(t => t.id === 'handicap')) {
    CONFIG.HANDICAP_SETUP.forEach((n, i) => { if (n) addDice(gs.casinos[i], CONFIG.GREY, n, 0); });
    log(gs, `♿ Handicap: grey dice go into the casinos.`);
  }
  // 2 players: a neutral dealer throws all 8 dice into the casinos (this never activates tiles)
  if (gs.order.length === 2) {
    const faces = Array.from({ length: CONFIG.SMALL_DICE }, d6);
    const bigFace = d6();
    faces.forEach(f => addDice(gs.casinos[f - 1], CONFIG.NEUTRAL, 1, 0));
    addDice(gs.casinos[bigFace - 1], CONFIG.NEUTRAL, 0, 1);
    log(gs, `⚪ The neutral dealer throws 8 dice into the casinos.`);
  }
  log(gs, `🎲 ${gs.ps[gs.order[gs.turn]].name} starts.`);
}

// Round end: Prime Time and Black Box choices happen, then Bad Luck and the payout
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
  const box = gs.tiles.find(t => t.id === 'blackBox' && !t.done);
  if (box) {
    box.done = true;
    const c = gs.casinos[box.casino - 1];
    const win = payoutCasino(c.cards, countsOf(c.dice)).winners[0];
    if (win && gs.ps[win.id]) {
      const splitter = leftOf(gs, win.id);
      log(gs, `🎁 Black Box! ${gs.ps[win.id].name} wins casino ${c.num}. ${gs.ps[splitter].name} splits the tokens.`);
      gs.pending = { kind: 'bbSplit', pid: splitter, winner: win.id, tile: gs.tiles.indexOf(box), tokens: shuffle(CONFIG.BLACK_BOX_TOKENS.slice()), after: 'payout' };
      gs.phase = 'tile';
      return;
    }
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
    if (t.id === 'niceDice') {
      const lines = Object.entries(t.slots).filter(([, s]) => s && gs.ps[s.id]).map(([n, s]) => {
        give(gs, s.id, CONFIG.NICE_DICE_SLOTS[n]);
        return { id: s.id, text: `+${rewardText(CONFIG.NICE_DICE_SLOTS[n])} (space ${n})` };
      });
      if (lines.length) tileResults.push({ tile: 'niceDice', casino: t.casino, lines });
    }
    if (t.id === 'blackBox' && t.result && gs.ps[t.result.id]) {
      tileResults.push({ tile: 'blackBox', casino: t.casino, lines: [{ id: t.result.id, text: `pile ${t.result.pile}: ${t.result.got.join(', ')} (other pile: ${t.result.other.join(', ')})` }] });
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

// After dice land on casino num this turn: activate its tile, then move on (or wait for a choice)
function afterPlacing(room, pid, num) {
  const gs = room.gs, t = tileAt(gs, num);
  checkPowerPlay(gs);
  if (t) {
    activate(room, pid, t, 'turn');
    if (gs.pending) { gs.phase = 'tile'; return; }
  }
  return nextTurn(room);
}

// What each viewer may see of a pending choice (hidden Lucky Punch tokens and Black Box values stay secret)
function pendingView(gs, pend, viewer, online) {
  if (!pend) return null;
  const v = { kind: pend.kind, pid: pend.pid, tile: pend.tile, dice: pend.dice, valid: pend.valid, stage: pend.stage, owner: pend.owner,
    total: pend.total, pos: pend.pos, options: pend.options, winner: pend.winner, chooserOnline: online, myChoiceText: MY_CHOICE_TEXT };
  if (pend.kind === 'bbSplit') { v.count = pend.tokens.length; if (viewer === pend.pid) v.tokens = pend.tokens.map(rewardText); }
  if (pend.kind === 'bbPick') v.pileSizes = { A: pend.piles.filter(x => x === 'A').length, B: pend.piles.filter(x => x === 'B').length };
  return v;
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
  _internals: { makeTile, endRound, resolve, charge, isClosed }, // for tests

  start(room) {
    const order = room.players.map(p => p.id);
    const ps = {};
    order.forEach((id, i) => {
      const p = room.players.find(x => x.id === id);
      ps[id] = { name: p.name, color: CONFIG.COLORS[i % CONFIG.COLORS.length], small: 0, big: 0, chips: 0, total: 0, cards: 0, won: 0 };
    });
    const turn = Math.floor(Math.random() * order.length);
    const royale = !(room.options && room.options.royale === false);
    const tileCount = Math.max(1, Math.min(CONFIG.MAX_TILES, Math.floor(+(room.options && room.options.tiles) || CONFIG.TILES_PER_ROUND)));
    room.gs = { order, ps, royale, tileCount, deck: newDeck(), casinos: [], tiles: [], round: 0, turn, roundStart: turn, phase: 'roll', roll: null, turnRoll: null,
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
    if (type === 'powerPlay') {
      // instead of rolling: turn one remaining die to any number and place it (its tile activates)
      if (gs.phase !== 'roll') return 'Use Power Play instead of rolling.';
      if (!gs.tiles.some(t => t.id === 'powerPlay' && t.holder === me.id)) return "You don't hold the Power Play token.";
      const big = d.big ? 1 : 0, num = +d.num;
      if (big ? !p.big : !p.small) return 'Pick one of your remaining dice.';
      if (!(num >= 1 && num <= 6)) return 'Pick a casino.';
      if (isClosed(gs, num)) return `Casino ${num} is closed.`;
      if (big) p.big -= 1; else p.small -= 1;
      addDice(gs.casinos[num - 1], me.id, 1 - big, big);
      gs.turnRoll = { pid: me.id, small: big ? [] : [num], big: big ? num : null, placed: num };
      log(gs, `⚡ Power Play! ${p.name} turns ${dieName({ big })} to ${num} and places it on casino ${num}.`);
      return afterPlacing(room, me.id, num);
    }
    if (type === 'place') {
      if (gs.phase !== 'place') return 'Roll first.';
      const num = +d.num;
      const smallN = gs.roll.small.filter(f => f === num).length;
      const bigN = gs.roll.big === num ? 1 : 0;
      if (!smallN && !bigN) return `You didn't roll a ${num}.`;
      if (isClosed(gs, num)) return `Casino ${num} is closed (No Entry!).`;
      p.small -= smallN;
      p.big -= bigN;
      addDice(gs.casinos[num - 1], me.id, smallN, bigN);
      log(gs, `🎲 ${p.name} puts ${smallN + bigN} ${smallN + bigN === 1 ? 'die' : 'dice'}${bigN ? ' (incl. the Biggy)' : ''} on casino ${num}.`);
      gs.turnRoll = { pid: me.id, ...gs.roll, placed: num };
      gs.roll = null;
      return afterPlacing(room, me.id, num);
    }
    if (type === 'skip') {
      if (gs.phase !== 'place') return 'Roll first.';
      // If every number you rolled is closed, you pass for free
      const rolled = [...gs.roll.small, ...(gs.roll.big ? [gs.roll.big] : [])];
      const stuck = rolled.every(f => isClosed(gs, f));
      if (!stuck && p.chips < 1) return 'You have no chips.';
      if (stuck) log(gs, `⛔ ${p.name} can't place anything (casino closed) and passes.`);
      else { p.chips -= 1; log(gs, `🪙 ${p.name} pays a chip and skips.`); }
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
      if (t.bar) delete t.bar[pid];
      if (t.gold && t.gold.id === pid) t.gold = null;
      if (t.holder === pid) t.holder = null;
      if (t.slots) for (const n in t.slots) if (t.slots[n] && t.slots[n].id === pid) t.slots[n] = null;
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
    const pend = gs.pending;
    if (pend && (pend.pid === pid || pend.owner === pid || pend.winner === pid)) {
      gs.pending = null;
      if (pend.after === 'payout') return endRound(room);
      if (wasTurn) gs.turn = (gs.turn - 1 + gs.order.length) % gs.order.length;
      return nextTurn(room);
    }
    if (wasTurn && gs.phase !== 'tile') { gs.turn = (gs.turn - 1 + gs.order.length) % gs.order.length; return nextTurn(room); }
  },

  view(room, pid) {
    const gs = room.gs;
    const over = gs.phase === 'over';
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected : false; };
    return {
      phase: gs.phase,
      royale: gs.royale,
      tileCount: gs.tileCount,
      round: gs.round,
      rounds: CONFIG.ROUNDS,
      turn: gs.order[gs.turn],
      roll: gs.roll,
      rollId: gs.rollId,
      deckCount: gs.deck.length,
      casinos: gs.casinos.map(c => ({ num: c.num, cards: c.cards, dice: c.dice, closed: isClosed(gs, c.num) })),
      tiles: gs.tiles.map(t => ({ ...TILES[t.id], id: t.id, casino: t.casino, pot: t.pot, holder: t.holder, clusters: t.clusters, dice: t.dice, gold: t.gold,
        last: t.last, closed: t.closed, pos: t.pos, bar: t.bar, groups: t.groups, slots: t.slots,
        tokens: t.id === 'blackBox' && !t.result ? CONFIG.BLACK_BOX_TOKENS.map(rewardText) : undefined })),
      config: { fifty: CONFIG.FIFTY_FIFTY_TRACK.map(rewardText), noEntry: CONFIG.NO_ENTRY_TRACK.map(rewardText),
        handicap: CONFIG.HANDICAP_GROUPS.map(g => ({ size: g.size, text: rewardText(g.reward) })), nice: [1, 2, 3, 4, 5, 6].map(n => rewardText(CONFIG.NICE_DICE_SLOTS[n])),
        lucky: [1, 2, 3].map(n => rewardText(CONFIG.LUCKY_PUNCH[n])), splits: CONFIG.BLACK_BOX_SPLITS },
      pending: pendingView(gs, gs.pending, pid, gs.pending ? conn(gs.pending.pid) : false),
      payout: gs.payout,
      neutral: gs.order.length === 2,
      neutralColor: '#c9cdd4',
      greyColor: '#6b7280',
      winners: gs.winners,
      chipValue: CONFIG.CHIP_VALUE,
      biggyWeight: CONFIG.BIGGY_WEIGHT,
      log: gs.log.slice(-30),
      players: gs.order.map(id => {
        const p = gs.ps[id];
        // Money stays secret: others only see how many cards you hold (everything is revealed at the end)
        const mine = id === pid || over;
        return { id, name: p.name, color: p.color, connected: conn(id), small: p.small, big: p.big, chips: p.chips,
          cards: p.cards, money: mine ? p.total : null, final: over ? p.total + p.chips * CONFIG.CHIP_VALUE : null,
          powerPlay: gs.tiles.some(t => t.id === 'powerPlay' && t.holder === id) };
      }),
    };
  },
};
