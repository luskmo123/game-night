// COUP — bluffing game rules
const ROLES = ['Duke', 'Assassin', 'Captain', 'Ambassador', 'Contessa'];

// What each action costs, which character it claims, and who can block it
const ACTIONS = {
  income:      { label: 'Income',      cost: 0, claim: null,         target: false, block: [] },
  foreignAid:  { label: 'Foreign Aid', cost: 0, claim: null,         target: false, block: ['Duke'], anyoneBlocks: true },
  coup:        { label: 'Coup',        cost: 7, claim: null,         target: true,  block: [] },
  tax:         { label: 'Tax',         cost: 0, claim: 'Duke',       target: false, block: [] },
  assassinate: { label: 'Assassinate', cost: 3, claim: 'Assassin',   target: true,  block: ['Contessa'] },
  steal:       { label: 'Steal',       cost: 0, claim: 'Captain',    target: true,  block: ['Captain', 'Ambassador'] },
  exchange:    { label: 'Exchange',    cost: 0, claim: 'Ambassador', target: false, block: [] },
};

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 60) gs.log.shift(); }

const alive = (gs, id) => !!gs.ps[id] && gs.ps[id].cards.some(c => !c.dead);
const influence = (gs, id) => gs.ps[id].cards.filter(c => !c.dead).length;
const hasRole = (gs, id, role) => gs.ps[id].cards.some(c => !c.dead && c.role === role);
const nm = (gs, id) => gs.ps[id] ? gs.ps[id].name : '?';
const aliveIds = gs => gs.order.filter(id => alive(gs, id));
const othersAlive = (gs, id) => aliveIds(gs).filter(x => x !== id);

function checkWinner(gs) {
  const a = aliveIds(gs);
  if (a.length <= 1) {
    gs.phase = 'over';
    gs.winner = a[0] || null;
    gs.waiting = [];
    if (gs.winner) log(gs, `🏆 ${nm(gs, gs.winner)} rules the court!`);
    return true;
  }
  return false;
}

function nextTurn(gs) {
  if (checkWinner(gs)) return;
  const n = gs.order.length;
  do { gs.turn = (gs.turn + 1) % n; } while (!alive(gs, gs.order[gs.turn]));
  gs.phase = 'action';
  gs.act = null;
  gs.block = null;
  gs.waiting = [];
  gs.exchange = null;
}

// ---- losing influence (player picks which card to flip) ----
function queueLose(gs, id) { gs.loseQueue.push(id); }

function processLoses(gs) {
  while (gs.loseQueue.length) {
    const id = gs.loseQueue[0];
    if (!alive(gs, id)) { gs.loseQueue.shift(); continue; }
    if (influence(gs, id) === 1) {
      const c = gs.ps[id].cards.find(x => !x.dead);
      c.dead = true;
      log(gs, `💀 ${nm(gs, id)} loses their ${c.role} and is out!`);
      gs.loseQueue.shift();
      continue;
    }
    gs.phase = 'lose';
    gs.waiting = [id];
    return;
  }
  if (checkWinner(gs)) return;
  runCont(gs);
}

function runCont(gs) {
  const c = gs.cont;
  gs.cont = null;
  switch (c) {
    case 'endTurn': return nextTurn(gs);
    case 'resolve': return resolveAction(gs);
    case 'actionProven': {
      const a = gs.act;
      const meta = ACTIONS[a.type];
      if (meta.block.length && !meta.anyoneBlocks && a.target && alive(gs, a.target)) {
        gs.phase = 'blockWindow';
        gs.waiting = [a.target];
        return;
      }
      return resolveAction(gs);
    }
    case 'actionFailed': return nextTurn(gs);
    case 'blockProven':
      log(gs, `🛡️ ${nm(gs, gs.block.by)}'s block stands. ${ACTIONS[gs.act.type].label} fails.`);
      return nextTurn(gs);
    case 'blockFailed': return resolveAction(gs);
    default: return nextTurn(gs);
  }
}

// ---- challenges ----
function doChallenge(gs, challenger, claimant, role, isBlock) {
  log(gs, `⚔️ ${nm(gs, challenger)} challenges ${nm(gs, claimant)}'s ${role}!`);
  if (hasRole(gs, claimant, role)) {
    // Claim was true: reveal, shuffle it back, draw a replacement
    const card = gs.ps[claimant].cards.find(c => !c.dead && c.role === role);
    gs.deck.push(card.role);
    shuffle(gs.deck);
    card.role = gs.deck.pop();
    log(gs, `✅ ${nm(gs, claimant)} reveals a ${role}! ${nm(gs, challenger)} loses the challenge.`);
    gs.cont = isBlock ? 'blockProven' : 'actionProven';
    queueLose(gs, challenger);
  } else {
    log(gs, `🤥 ${nm(gs, claimant)} was bluffing about ${role}!`);
    if (!isBlock) {
      const cost = ACTIONS[gs.act.type].cost;
      if (cost && gs.act.type !== 'coup') { gs.ps[claimant].coins += cost; }
      gs.cont = 'actionFailed';
    } else gs.cont = 'blockFailed';
    queueLose(gs, claimant);
  }
  gs.waiting = [];
  processLoses(gs);
}

function startBlock(gs, blocker, role) {
  gs.block = { by: blocker, role };
  log(gs, `🛡️ ${nm(gs, blocker)} blocks with ${role}.`);
  gs.phase = 'blockRespond';
  gs.waiting = othersAlive(gs, blocker);
}

function resolveAction(gs) {
  const a = gs.act;
  const me = gs.ps[a.actor];
  if (!alive(gs, a.actor)) return nextTurn(gs);
  switch (a.type) {
    case 'foreignAid': me.coins += 2; log(gs, `💰 ${me.name} takes Foreign Aid (+2).`); break;
    case 'tax': me.coins += 3; log(gs, `💰 ${me.name} collects Tax (+3).`); break;
    case 'steal': {
      const t = gs.ps[a.target];
      const amt = Math.min(2, t.coins);
      t.coins -= amt; me.coins += amt;
      log(gs, `🪝 ${me.name} steals ${amt} from ${t.name}.`);
      break;
    }
    case 'assassinate':
      if (alive(gs, a.target)) {
        log(gs, `🗡️ ${me.name} assassinates ${nm(gs, a.target)}!`);
        gs.cont = 'endTurn';
        queueLose(gs, a.target);
        return processLoses(gs);
      }
      break;
    case 'exchange': {
      const drawn = [gs.deck.pop(), gs.deck.pop()];
      const mine = me.cards.filter(c => !c.dead).map(c => c.role);
      gs.exchange = { pid: a.actor, options: [...mine, ...drawn], keep: mine.length };
      gs.phase = 'exchange';
      gs.waiting = [a.actor];
      log(gs, `🔄 ${me.name} is exchanging cards with the court deck…`);
      return;
    }
  }
  nextTurn(gs);
}

function allPassed(gs) {
  if (gs.phase === 'respond' || gs.phase === 'blockWindow') return resolveAction(gs);
  if (gs.phase === 'blockRespond') { gs.cont = 'blockProven'; return runCont(gs); }
}

module.exports = {
  id: 'coup',
  name: 'Coup',
  min: 2,
  max: 6,
  ACTIONS,

  start(room) {
    const deck = shuffle(ROLES.flatMap(r => [r, r, r]));
    const order = shuffle(room.players.map(p => p.id));
    const ps = {};
    for (const p of room.players) {
      ps[p.id] = { name: p.name, coins: 2, cards: [{ role: deck.pop(), dead: false }, { role: deck.pop(), dead: false }] };
    }
    if (order.length === 2) ps[order[0]].coins = 1; // official 2-player rule
    room.gs = { deck, order, ps, turn: 0, phase: 'action', act: null, block: null, waiting: [], loseQueue: [], cont: null, exchange: null, winner: null, log: [] };
    log(room.gs, `🎭 The game begins. ${ps[order[0]].name} goes first.`);
  },

  action(room, me, type, d = {}) {
    const gs = room.gs;
    const id = me.id;
    if (type === 'restart') {
      if (id !== room.hostId) return 'Only the host can restart.';
      if (gs.phase !== 'over') return 'Game is still going.';
      module.exports.start(room);
      return;
    }
    if (gs.phase === 'over') return 'The game is over.';
    if (!alive(gs, id)) return 'You are out of the game.';

    // ---- take an action on your turn ----
    if (type === 'declare') {
      if (gs.phase !== 'action' || gs.order[gs.turn] !== id) return "It's not your turn.";
      const meta = ACTIONS[d.action];
      if (!meta) return 'Unknown action.';
      const p = gs.ps[id];
      if (p.coins >= 10 && d.action !== 'coup') return 'You have 10+ coins. You must Coup!';
      if (p.coins < meta.cost) return `You need ${meta.cost} coins.`;
      if (meta.target) {
        if (!d.target || d.target === id || !alive(gs, d.target)) return 'Pick a valid target.';
      }
      p.coins -= meta.cost;
      gs.act = { type: d.action, actor: id, target: meta.target ? d.target : null };
      gs.block = null;

      if (d.action === 'income') {
        p.coins += 1;
        log(gs, `🪙 ${p.name} takes Income (+1).`);
        return nextTurn(gs);
      }
      if (d.action === 'coup') {
        log(gs, `💥 ${p.name} launches a Coup against ${nm(gs, d.target)}!`);
        gs.cont = 'endTurn';
        queueLose(gs, d.target);
        return processLoses(gs);
      }
      const tgt = meta.target ? ` on ${nm(gs, d.target)}` : '';
      log(gs, meta.claim
        ? `🎭 ${p.name} claims ${meta.claim}: ${meta.label}${tgt}.`
        : `🙏 ${p.name} asks for Foreign Aid (+2).`);
      gs.phase = 'respond';
      gs.waiting = othersAlive(gs, id);
      return;
    }

    if (type === 'pass') {
      if (!['respond', 'blockWindow', 'blockRespond'].includes(gs.phase)) return 'Nothing to pass on.';
      if (!gs.waiting.includes(id)) return 'You already responded.';
      gs.waiting = gs.waiting.filter(x => x !== id);
      if (!gs.waiting.length) allPassed(gs);
      return;
    }

    if (type === 'challenge') {
      if (!gs.waiting.includes(id)) return 'You cannot challenge now.';
      if (gs.phase === 'respond') {
        const claim = ACTIONS[gs.act.type].claim;
        if (!claim) return 'That action claims no character.';
        return doChallenge(gs, id, gs.act.actor, claim, false);
      }
      if (gs.phase === 'blockRespond') return doChallenge(gs, id, gs.block.by, gs.block.role, true);
      return 'You cannot challenge now.';
    }

    if (type === 'block') {
      if (!gs.waiting.includes(id)) return 'You cannot block now.';
      if (gs.phase !== 'respond' && gs.phase !== 'blockWindow') return 'You cannot block now.';
      const meta = ACTIONS[gs.act.type];
      if (!meta.block.includes(d.role)) return `${meta.label} can't be blocked by ${d.role}.`;
      if (!meta.anyoneBlocks && gs.act.target !== id) return 'Only the target can block this.';
      return startBlock(gs, id, d.role);
    }

    if (type === 'lose') {
      if (gs.phase !== 'lose' || gs.loseQueue[0] !== id) return 'You are not losing a card.';
      const c = gs.ps[id].cards[d.index];
      if (!c || c.dead) return 'Pick one of your face-down cards.';
      c.dead = true;
      log(gs, `💀 ${me.name} reveals and loses ${c.role}.`);
      gs.loseQueue.shift();
      gs.waiting = [];
      return processLoses(gs);
    }

    if (type === 'exchange') {
      const ex = gs.exchange;
      if (gs.phase !== 'exchange' || !ex || ex.pid !== id) return 'Not now.';
      const pick = d.keep;
      if (!Array.isArray(pick) || pick.length !== ex.keep || new Set(pick).size !== pick.length || pick.some(i => !(i >= 0 && i < ex.options.length)))
        return `Choose exactly ${ex.keep} card(s).`;
      const kept = pick.map(i => ex.options[i]);
      ex.options.forEach((r, i) => { if (!pick.includes(i)) gs.deck.push(r); });
      shuffle(gs.deck);
      let k = 0;
      gs.ps[id].cards.forEach(c => { if (!c.dead) c.role = kept[k++]; });
      log(gs, `🔄 ${me.name} finished exchanging.`);
      return nextTurn(gs);
    }
    return 'Unknown action.';
  },

  onRemove(room, pid) {
    const gs = room.gs;
    const p = gs.ps[pid];
    if (!p || gs.phase === 'over') return;
    p.cards.forEach(c => { c.dead = true; });
    log(gs, `🚪 ${p.name} left and is out of the game.`);
    gs.waiting = gs.waiting.filter(x => x !== pid);
    gs.loseQueue = gs.loseQueue.filter(x => x !== pid);
    if (checkWinner(gs)) return;
    const involved = gs.order[gs.turn] === pid || (gs.act && gs.act.actor === pid) || (gs.block && gs.block.by === pid) || (gs.exchange && gs.exchange.pid === pid);
    if (involved) return nextTurn(gs);
    if (gs.phase === 'lose') return processLoses(gs);
    if (['respond', 'blockWindow', 'blockRespond'].includes(gs.phase) && !gs.waiting.length) return allPassed(gs);
  },

  view(room, pid) {
    const gs = room.gs;
    const over = gs.phase === 'over';
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected : false; };
    return {
      phase: gs.phase,
      turn: gs.order[gs.turn],
      act: gs.act,
      actMeta: gs.act ? ACTIONS[gs.act.type] : null,
      block: gs.block,
      waiting: gs.waiting,
      loser: gs.phase === 'lose' ? gs.loseQueue[0] : null,
      exchange: gs.exchange && gs.exchange.pid === pid ? { options: gs.exchange.options, keep: gs.exchange.keep } : (gs.exchange ? { pid: gs.exchange.pid } : null),
      winner: gs.winner,
      deckCount: gs.deck.length,
      log: gs.log.slice(-25),
      order: gs.order.map(id => {
        const p = gs.ps[id];
        return {
          id, name: p.name, coins: p.coins, alive: alive(gs, id), connected: conn(id),
          cards: p.cards.map(c => (c.dead || id === pid || over) ? { role: c.role, dead: c.dead } : { hidden: true }),
        };
      }),
    };
  },
};
