// YACHT DICE — rules as in Clubhouse Games: 51 Worldwide Classics
// 5 dice, up to 3 rolls a turn, 12 categories, 12 rounds. +35 bonus if Aces–Sixes total 63 or more.

const ROUNDS = 12;
const BONUS_AT = 63;
const BONUS = 35;
const UPPER = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const LOWER = ['choice', 'fourKind', 'fullHouse', 'smallStraight', 'largeStraight', 'yacht'];
const CATS = [...UPPER, ...LOWER];

const sum = d => d.reduce((a, b) => a + b, 0);
const counts = d => { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => c[v]++); return c; };
const hasRun = (d, run) => run.every(v => d.includes(v));

function scoreFor(cat, dice) {
  const c = counts(dice);
  const i = UPPER.indexOf(cat);
  if (i >= 0) return c[i + 1] * (i + 1);
  switch (cat) {
    case 'choice': return sum(dice);
    case 'fourKind': return c.some(n => n >= 4) ? sum(dice) : 0;
    case 'fullHouse': return c.includes(3) && c.includes(2) ? sum(dice) : 0;
    case 'smallStraight': return [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]].some(r => hasRun(dice, r)) ? 15 : 0;
    case 'largeStraight': return [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6]].some(r => hasRun(dice, r)) ? 30 : 0;
    case 'yacht': return c.includes(5) ? 50 : 0;
  }
  return 0;
}

function totals(sheet) {
  const upper = UPPER.reduce((a, k) => a + (sheet[k] || 0), 0);
  const bonus = upper >= BONUS_AT ? BONUS : 0;
  const lower = LOWER.reduce((a, k) => a + (sheet[k] || 0), 0);
  return { upper, bonus, total: upper + bonus + lower };
}

const LABEL = { ones: 'Aces', twos: 'Deuces', threes: 'Threes', fours: 'Fours', fives: 'Fives', sixes: 'Sixes',
  choice: 'Choice', fourKind: '4 of a Kind', fullHouse: 'Full House', smallStraight: 'S. Straight', largeStraight: 'L. Straight', yacht: 'Yacht' };

function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 40) gs.log.shift(); }
const roll1 = () => 1 + Math.floor(Math.random() * 6);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function startTurn(gs) {
  gs.dice = [0, 0, 0, 0, 0]; // 0 = not rolled yet this turn
  gs.held = [false, false, false, false, false];
  gs.rollsLeft = 3;
  gs.hover = null;
}

function nextTurn(gs) {
  gs.turn += 1;
  if (gs.turn >= gs.order.length) { gs.turn = 0; gs.round += 1; }
  if (gs.round > ROUNDS) return finish(gs);
  startTurn(gs);
}

function finish(gs) {
  gs.phase = 'over';
  gs.hover = null;
  const best = Math.max(...gs.order.map(id => totals(gs.ps[id].sheet).total));
  gs.winners = gs.order.filter(id => totals(gs.ps[id].sheet).total === best);
  log(gs, `🏆 ${gs.winners.map(id => gs.ps[id].name).join(' & ')} win${gs.winners.length > 1 ? '' : 's'} with ${best} points!`);
}

module.exports = {
  id: 'yacht',
  name: 'Yacht Dice',
  min: 1,
  max: 4,

  start(room) {
    const order = shuffle(room.players.map(p => p.id));
    const ps = {};
    for (const p of room.players) ps[p.id] = { name: p.name, sheet: Object.fromEntries(CATS.map(k => [k, null])) };
    room.gs = { order, ps, turn: 0, round: 1, rollId: 0, phase: 'playing', winners: null, last: null, log: [] };
    startTurn(room.gs);
    log(room.gs, `🎲 Game on! ${ps[order[0]].name} rolls first.`);
  },

  action(room, me, type, d = {}) {
    const gs = room.gs;
    if (type === 'restart') {
      if (me.id !== room.hostId) return 'Only the host can restart.';
      if (gs.phase !== 'over') return 'The game is still going.';
      return module.exports.start(room);
    }
    if (gs.phase === 'over') return 'The game is over.';
    if (gs.order[gs.turn] !== me.id) return "It's not your turn.";
    const rolled = gs.rollsLeft < 3;

    if (type === 'roll') {
      if (gs.rollsLeft <= 0) return 'No rolls left. Pick a category.';
      if (rolled && gs.held.every(Boolean)) return 'All dice are kept. Release one to roll it.';
      gs.dice = gs.dice.map((v, i) => (rolled && gs.held[i] ? v : roll1()));
      gs.rollsLeft -= 1;
      gs.rollId += 1;
      return;
    }
    if (type === 'hold') {
      const i = d.index;
      if (!rolled) return 'Roll first.';
      if (!(i >= 0 && i < 5)) return 'No such die.';
      gs.held[i] = !gs.held[i];
      return;
    }
    if (type === 'hover') {
      gs.hover = CATS.includes(d.cat) ? d.cat : null;
      return;
    }
    if (type === 'score') {
      if (!rolled) return 'Roll first.';
      const sheet = gs.ps[me.id].sheet;
      if (!CATS.includes(d.cat)) return 'Unknown category.';
      if (sheet[d.cat] !== null) return 'You already used that one.';
      const pts = scoreFor(d.cat, gs.dice);
      const hadBonus = totals(sheet).bonus > 0;
      sheet[d.cat] = pts;
      gs.last = { pid: me.id, cat: d.cat, pts, id: gs.rollId };
      log(gs, `${d.cat === 'yacht' && pts ? '⛵' : '✏️'} ${me.name}: ${LABEL[d.cat]} for ${pts}.`);
      if (!hadBonus && totals(sheet).bonus) log(gs, `⭐ ${me.name} earns the +${BONUS} bonus!`);
      return nextTurn(gs);
    }
    return 'Unknown action.';
  },

  onRemove(room, pid) {
    const gs = room.gs;
    const idx = gs.order.indexOf(pid);
    if (idx < 0) return;
    log(gs, `🚪 ${gs.ps[pid].name} left the game.`);
    gs.order.splice(idx, 1);
    delete gs.ps[pid];
    if (gs.phase === 'over') return;
    if (idx < gs.turn) gs.turn -= 1;
    else if (idx === gs.turn) {
      gs.turn -= 1; // nextTurn moves on to whoever was after them
      nextTurn(gs);
    }
  },

  view(room, pid) {
    const gs = room.gs;
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected : false; };
    const curDice = gs.dice;
    const canPreview = gs.phase === 'playing' && gs.rollsLeft < 3;
    return {
      phase: gs.phase,
      round: gs.round,
      rounds: ROUNDS,
      turn: gs.order[gs.turn],
      dice: curDice,
      held: gs.held,
      rollsLeft: gs.rollsLeft,
      rollId: gs.rollId,
      hover: gs.hover,
      last: gs.last,
      winners: gs.winners,
      bonusAt: BONUS_AT,
      bonus: BONUS,
      // What the current dice would score in each category (for the active player's open boxes)
      preview: canPreview ? Object.fromEntries(CATS.map(k => [k, scoreFor(k, curDice)])) : null,
      log: gs.log.slice(-25),
      players: gs.order.map(id => ({ id, name: gs.ps[id].name, connected: conn(id), sheet: gs.ps[id].sheet, ...totals(gs.ps[id].sheet) })),
    };
  },
};
