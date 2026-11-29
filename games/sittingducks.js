// SITTING DUCKS GALLERY (Keith Meyers / Playroom Entertainment)
// Rules: futureGame/Sittingduck/Sitting-Ducks.pdf, checked against the published rulebook (RulesPal, UltraBoardGames).
// Six spaces in the duck line (index 0 = front, on the left). Targets belong to spaces, not to ducks.
// Each player has 6 ducks: 1 stays in front of them (their colour marker), 5 go into the duck deck with 5 empty-water cards.
// A player whose 5 ducks have all been shot can't win but keeps playing cards. The last player with ducks left wins.

const CONFIG = {
  LINE: 6,
  DUCKS_IN_DECK: 5,      // per player (the sixth is their marker)
  WATER: 5,
  HAND: 3,
  // Action deck: the real 54-card list (a full card count that matches the BoardGameGeek review; card text from the German cards)
  ACTIONS: {
    takeAim: 11, doubleBarrel: 1, bumpLeft: 2, bumpRight: 2, givePeace: 1,          // aiming (17)
    shoot: 13, quickShot: 1, misfire: 1, twoBirds: 1,                             // shooting (16)
    lineForward: 6, hangBack: 3, moveAhead: 3, fastForward: 1, disorderly: 1, duckShuffle: 1, // moving the line (15)
    duckAndCover: 2, bottomsUp: 3, resurrection: 1,                               // defence (6)
  },
  COLORS: [
    { key: 'yellow', name: 'Yellow', hex: '#ffd23f' }, { key: 'red', name: 'Red', hex: '#f0483e' }, { key: 'orange', name: 'Orange', hex: '#ff9233' },
    { key: 'purple', name: 'Purple', hex: '#9b5cff' }, { key: 'blue', name: 'Blue', hex: '#3d9bff' }, { key: 'green', name: 'Green', hex: '#3ccf6e' },
  ],
};

const CARDS = {
  takeAim:      { name: 'Take Aim',      icon: '🎯', text: 'Put a target over any space that has no target.' },
  shoot:        { name: 'Shoot',         icon: '💥', text: 'Shoot a targeted space. The target is used up.' },
  quickShot:    { name: 'Quick Shot',    icon: '🤠', text: 'Shoot any duck, even one without a target.' },
  doubleBarrel: { name: 'Double Barrel', icon: '🔭', text: 'Put targets over two spaces next to each other (or one, if only one is free).' },
  misfire:      { name: 'Misfire',       icon: '😵', text: 'Shoot a duck next to a targeted card. That target is used up.' },
  twoBirds:     { name: 'Two Birds',     icon: '🦆', text: 'Shoot two targeted cards next to each other at once.' },
  givePeace:    { name: 'Give Peace a Chance', icon: '☮️', text: 'Remove every target from the gallery.' },
  bumpLeft:     { name: 'Bump Left',     icon: '⬅️', text: 'Move a target one space left (not onto another target).' },
  bumpRight:    { name: 'Bump Right',    icon: '➡️', text: 'Move a target one space right (not onto another target).' },
  lineForward:  { name: 'Line Forward',  icon: '⏩', text: 'Every card moves forward one space. The front card goes under the duck deck.' },
  hangBack:     { name: 'Hang Back',     icon: '🐢', text: 'Swap one of your ducks with the card right behind it.' },
  moveAhead:    { name: 'Move Ahead',    icon: '🐇', text: 'Swap one of your ducks with the card right in front of it.' },
  fastForward:  { name: 'Fast Forward',  icon: '🚀', text: 'Move one of your ducks to the front of the line.' },
  disorderly:   { name: 'Disorderly Conduckt', icon: '🔀', text: 'Put the cards in the line in any order you like. Targets stay put.' },
  duckShuffle:  { name: 'Duck Shuffle',  icon: '🌀', text: 'Shuffle the line back into the duck deck and deal 6 new cards. Targets stay put.' },
  duckAndCover: { name: 'Duck and Cover', icon: '🛡️', text: 'Hide one of your ducks behind a duck next to it. If the front duck is shot, yours survives.' },
  bottomsUp:    { name: 'Bottoms Up',    icon: '🙈', text: 'Hide any duck until your next turn. Shots at it only use up the target.' },
  resurrection: { name: 'Resurrection',  icon: '👼', text: 'One of your shot ducks goes back to the bottom of the duck deck.' },
};

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 60) gs.log.shift(); }
const isDuck = c => c && c.kind === 'duck';

// ---------- the line ----------
// line[i] is a slot: null (no card) or { card, under } where under is a duck hiding behind it (Duck and Cover)
function draw(gs) { return gs.duckDeck.length ? gs.duckDeck.shift() : null; }
function refill(gs) {
  const cards = gs.line.filter(Boolean);
  while (cards.length < CONFIG.LINE) { const c = draw(gs); if (!c) break; cards.push({ card: c, under: null }); }
  gs.line = Array.from({ length: CONFIG.LINE }, (_, i) => cards[i] || null);
}
const topOf = (gs, i) => (gs.line[i] ? gs.line[i].card : null);
const mine = (gs, pid, i) => { const c = topOf(gs, i); return isDuck(c) && c.owner === pid; };
const ownerName = (gs, c) => (gs.ps[c.owner] ? gs.ps[c.owner].name : 'someone');
const colorName = (gs, c) => (gs.ps[c.owner] ? gs.ps[c.owner].colorName : '?');

// Shoot several spaces at once. Each targeted space loses its target. Returns what happened.
function shootSpaces(gs, spaces) {
  const hits = [];
  for (const i of spaces) {
    gs.targets[i] = false;
    const slot = gs.line[i];
    if (!slot || !isDuck(slot.card)) { hits.push({ i, what: 'water' }); continue; }
    if (slot.card.hidden) { hits.push({ i, what: 'hidden' }); continue; }
    const duck = slot.card;
    gs.ps[duck.owner].shot += 1;
    hits.push({ i, what: 'duck', owner: duck.owner });
    if (slot.under) gs.line[i] = { card: slot.under, under: null }; // the covered duck stays, now exposed
    else gs.line[i] = null;
  }
  refill(gs);
  gs.lastShot = { id: ++gs.shotId, hits };
  for (const h of hits) {
    if (h.what === 'duck') log(gs, `💥 ${gs.ps[h.owner].colorName} duck shot! (${ownerNameById(gs, h.owner)})`);
    else if (h.what === 'hidden') log(gs, `🙈 The shot misses: that duck was hiding.`);
    else log(gs, `💦 Splash! Empty water.`);
  }
  return hits;
}
const ownerNameById = (gs, id) => (gs.ps[id] ? gs.ps[id].name : '?');

// ---------- legal plays ----------
// Every way a card can be played right now (the client offers exactly these; the server only accepts these).
function options(gs, pid, type) {
  const L = CONFIG.LINE, idx = [...Array(L).keys()], T = gs.targets;
  const card = i => topOf(gs, i);
  switch (type) {
    case 'takeAim': return idx.filter(i => !T[i]).map(i => ({ space: i }));
    case 'shoot': return idx.filter(i => T[i]).map(i => ({ space: i }));
    case 'quickShot': return idx.filter(i => isDuck(card(i))).map(i => ({ space: i }));
    case 'doubleBarrel': return idx.slice(0, -1).filter(i => !T[i] || !T[i + 1]).map(i => ({ space: i }));
    case 'twoBirds': return idx.slice(0, -1).filter(i => T[i] && T[i + 1]).map(i => ({ space: i }));
    case 'givePeace': return T.some(Boolean) ? [{}] : [];
    case 'resurrection': return gs.ps[pid].shot > 0 ? [{}] : [];
    case 'misfire': {
      const out = [];
      for (const t of idx) if (T[t] && gs.line[t]) for (const d of [t - 1, t + 1]) if (d >= 0 && d < L && isDuck(card(d))) out.push({ from: t, space: d });
      return out;
    }
    case 'bumpLeft': return idx.filter(i => T[i] && i > 0 && !T[i - 1]).map(i => ({ space: i }));
    case 'bumpRight': return idx.filter(i => T[i] && i < L - 1 && !T[i + 1]).map(i => ({ space: i }));
    case 'lineForward': return gs.line.some(Boolean) ? [{}] : [];
    case 'duckShuffle': return [{}];
    case 'disorderly': return gs.line.filter(Boolean).length >= 2 ? [{ order: true }] : [];
    case 'hangBack': return idx.filter(i => mine(gs, pid, i) && gs.line[i + 1]).map(i => ({ space: i }));
    case 'moveAhead': return idx.filter(i => mine(gs, pid, i) && i > 0 && gs.line[i - 1]).map(i => ({ space: i }));
    case 'fastForward': return idx.filter(i => mine(gs, pid, i) && i > 0).map(i => ({ space: i }));
    case 'bottomsUp': return idx.filter(i => isDuck(card(i)) && !card(i).hidden).map(i => ({ space: i }));
    case 'duckAndCover': {
      const out = [];
      for (const i of idx) if (mine(gs, pid, i) && !gs.line[i].under)
        for (const j of [i - 1, i + 1]) if (j >= 0 && j < L && isDuck(card(j)) && !gs.line[j].under) out.push({ space: i, cover: j });
      return out;
    }
  }
  return [];
}
const playable = (gs, pid, card) => options(gs, pid, card.type).length > 0;
const sameOpt = (a, b) => ['space', 'from', 'cover'].every(k => (a[k] === undefined ? undefined : +a[k]) === b[k]);

// ---------- resolve a card ----------
function resolve(gs, pid, type, d) {
  const p = gs.ps[pid], name = CARDS[type].name;
  switch (type) {
    case 'takeAim': gs.targets[d.space] = true; log(gs, `🎯 ${p.name} takes aim at space ${d.space + 1}.`); break;
    case 'shoot': case 'quickShot': log(gs, `${CARDS[type].icon} ${p.name}: ${name} at space ${d.space + 1}!`); shootSpaces(gs, [d.space]); break;
    case 'doubleBarrel': gs.targets[d.space] = gs.targets[d.space + 1] = true; log(gs, `🔭 ${p.name}: Double Barrel aims at spaces ${d.space + 1} and ${d.space + 2}.`); break;
    case 'twoBirds': log(gs, `🦆 ${p.name}: Two Birds at spaces ${d.space + 1} and ${d.space + 2}!`); shootSpaces(gs, [d.space, d.space + 1]); break;
    case 'givePeace': gs.targets = gs.targets.map(() => false); log(gs, `☮️ ${p.name}: Give Peace a Chance! All targets are removed.`); break;
    case 'resurrection': p.shot -= 1; gs.duckDeck.push({ kind: 'duck', owner: pid }); log(gs, `👼 ${p.name}: Resurrection! One of their ducks returns to the bottom of the duck deck.`); break;
    case 'misfire':
      gs.targets[d.from] = false;
      log(gs, `😵 ${p.name} misfires from space ${d.from + 1} into space ${d.space + 1}!`);
      shootSpaces(gs, [d.space]);
      break;
    case 'bumpLeft': case 'bumpRight': {
      const to = d.space + (type === 'bumpLeft' ? -1 : 1);
      gs.targets[d.space] = false; gs.targets[to] = true;
      log(gs, `${CARDS[type].icon} ${p.name} bumps a target from space ${d.space + 1} to ${to + 1}.`);
      break;
    }
    case 'lineForward': {
      const front = gs.line[0];
      gs.line[0] = null;
      if (front) { gs.duckDeck.push(front.card); if (front.under) gs.duckDeck.push(front.under); }
      refill(gs);
      log(gs, `⏩ ${p.name}: Line Forward! The front card goes under the duck deck.`);
      break;
    }
    case 'duckShuffle': {
      for (const s of gs.line) if (s) { gs.duckDeck.push(s.card); if (s.under) gs.duckDeck.push(s.under); }
      gs.line = Array(CONFIG.LINE).fill(null);
      for (const c of gs.duckDeck) delete c.hidden;
      shuffle(gs.duckDeck);
      refill(gs);
      log(gs, `🌀 ${p.name}: Duck Shuffle! A whole new line.`);
      break;
    }
    case 'disorderly': {
      const cur = gs.line.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
      const order = Array.isArray(d.order) ? d.order.map(Number) : [];
      if (order.length !== cur.length || [...order].sort((a, b) => a - b).join() !== cur.join()) return 'Put every card in a new place.';
      const slots = order.map(i => gs.line[i]);
      gs.line = Array.from({ length: CONFIG.LINE }, (_, i) => slots[i] || null);
      log(gs, `🔀 ${p.name}: Disorderly Conduckt! The line is rearranged.`);
      break;
    }
    case 'hangBack': case 'moveAhead': {
      const j = d.space + (type === 'hangBack' ? 1 : -1);
      [gs.line[d.space], gs.line[j]] = [gs.line[j], gs.line[d.space]];
      log(gs, `${CARDS[type].icon} ${p.name}: ${name}.`);
      break;
    }
    case 'fastForward': {
      const [slot] = gs.line.splice(d.space, 1);
      gs.line.unshift(slot);
      log(gs, `🚀 ${p.name}: Fast Forward to the front!`);
      break;
    }
    case 'bottomsUp': gs.line[d.space].card.hidden = pid; log(gs, `🙈 ${p.name} hides the ${colorName(gs, gs.line[d.space].card)} duck (Bottoms Up) until their next turn.`); break;
    case 'duckAndCover': {
      const slot = gs.line[d.space];
      gs.line[d.cover].under = slot.card;
      gs.line[d.space] = null;
      refill(gs);
      log(gs, `🛡️ ${p.name}: Duck and Cover! Their duck hides behind the ${colorName(gs, gs.line[d.cover > d.space ? d.cover - 1 : d.cover].card)} duck.`);
      break;
    }
  }
  return null;
}

// ---------- turns ----------
const alive = (gs, id) => gs.ps[id].shot < CONFIG.DUCKS_IN_DECK;
function drawAction(gs) {
  if (!gs.actions.length) { gs.actions = shuffle(gs.discard); gs.discard = []; }
  return gs.actions.pop() || null;
}
function checkEnd(gs) {
  const left = gs.order.filter(id => alive(gs, id));
  if (left.length > 1) return false;
  gs.phase = 'over';
  // if the last ducks of several players went down together, they share the win
  gs.winners = left.length ? left : gs.order.filter(id => gs.ps[id].lastOut === gs.shotId);
  log(gs, `🏆 ${gs.winners.map(id => gs.ps[id].name).join(' & ')} win${gs.winners.length > 1 ? '' : 's'}!`);
  return true;
}
function startTurn(gs) {
  const id = gs.order[gs.turn];
  // Bottoms Up lasts until the start of its owner's next turn
  for (const s of gs.line) { if (!s) continue; if (s.card.hidden === id) delete s.card.hidden; if (s.under && s.under.hidden === id) delete s.under.hidden; }
  gs.turnId += 1;
}
function nextTurn(gs) {
  gs.turn = (gs.turn + 1) % gs.order.length;
  startTurn(gs);
}

module.exports = {
  id: 'sittingducks',
  name: 'Sitting Ducks',
  min: 2,
  max: 6,
  CONFIG,
  CARDS,
  _internals: { options, resolve, shootSpaces, refill },

  start(room) {
    const order = room.players.map(p => p.id);
    const colors = shuffle(CONFIG.COLORS.slice());
    const ps = {}, ducks = [];
    order.forEach((id, i) => {
      const c = colors[i], p = room.players.find(x => x.id === id);
      ps[id] = { name: p.name, color: c.hex, colorKey: c.key, colorName: c.name, shot: 0, hand: [], lastOut: null };
      for (let k = 0; k < CONFIG.DUCKS_IN_DECK; k++) ducks.push({ kind: 'duck', owner: id });
    });
    for (let k = 0; k < CONFIG.WATER; k++) ducks.push({ kind: 'water' });
    let cid = 0;
    const actions = shuffle(Object.entries(CONFIG.ACTIONS).flatMap(([type, n]) => Array.from({ length: n }, () => ({ id: ++cid, type }))));
    const gs = room.gs = { order, ps, duckDeck: shuffle(ducks), line: Array(CONFIG.LINE).fill(null), targets: Array(CONFIG.LINE).fill(false),
      actions, discard: [], turn: 0, turnId: 0, shotId: 0, lastShot: null, lastPlay: null, phase: 'play', winners: null, log: [] };
    refill(gs);
    for (const id of order) for (let k = 0; k < CONFIG.HAND; k++) ps[id].hand.push(drawAction(gs));
    // the colour of the first duck in line goes first
    const first = gs.line.map(s => s && s.card).find(isDuck);
    gs.turn = first ? order.indexOf(first.owner) : Math.floor(Math.random() * order.length);
    startTurn(gs);
    log(gs, `🦆 The shooting gallery opens! ${ps[order[gs.turn]].name} goes first.`);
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
    const p = gs.ps[me.id];
    const card = p.hand.find(c => c.id === +d.card);
    if (!card) return 'Pick a card from your hand.';

    if (type === 'discard') {
      if (p.hand.some(c => playable(gs, me.id, c))) return 'You have a card you can play, so you must play one.';
      log(gs, `🗑️ ${p.name} can't play anything and discards ${CARDS[card.type].name}.`);
    } else if (type === 'play') {
      const opts = options(gs, me.id, card.type);
      if (!opts.length) return `${CARDS[card.type].name} can't be played right now.`;
      // cards without choices ([{}]) and Disorderly Conduckt (checked in resolve) need no match; the rest must match a legal option
      const free = !Object.keys(opts[0]).length || opts[0].order;
      if (!free && !opts.some(o => sameOpt(d, o))) return "That move isn't allowed.";
      const before = gs.order.map(id => [id, alive(gs, id)]);
      const err = resolve(gs, me.id, card.type, d);
      if (err) return err;
      for (const [id, was] of before) if (was && !alive(gs, id)) { gs.ps[id].lastOut = gs.shotId; log(gs, `☠️ All of ${gs.ps[id].name}'s ducks are gone! They keep playing, but can't win.`); }
      gs.lastPlay = { id: gs.turnId, pid: me.id, type: card.type, space: d.space, from: d.from, cover: d.cover };
    } else return 'Unknown action.';

    p.hand = p.hand.filter(c => c !== card);
    gs.discard.push(card);
    const nc = drawAction(gs);
    if (nc) p.hand.push(nc);
    if (checkEnd(gs)) return;
    nextTurn(gs);
  },

  onRemove(room, pid) {
    const gs = room.gs;
    const idx = gs.order.indexOf(pid);
    if (idx < 0) return;
    const p = gs.ps[pid];
    log(gs, `🚪 ${p.name} left the game. Their ducks fly away.`);
    // their ducks leave the line and the deck; their cards are discarded
    gs.duckDeck = gs.duckDeck.filter(c => c.owner !== pid);
    gs.line = gs.line.map(s => {
      if (!s) return s;
      if (s.under && s.under.owner === pid) s.under = null;
      if (s.card.owner === pid) return s.under ? { card: s.under, under: null } : null;
      return s;
    });
    refill(gs);
    gs.discard.push(...p.hand);
    gs.order.splice(idx, 1);
    delete gs.ps[pid];
    if (gs.phase === 'over') return;
    const wasTurn = idx === gs.turn;
    if (idx < gs.turn) gs.turn -= 1;
    if (gs.turn >= gs.order.length) gs.turn = 0;
    if (checkEnd(gs)) return;
    if (wasTurn) startTurn(gs); // the next player in line takes over
  },

  view(room, pid) {
    const gs = room.gs;
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected : false; };
    const cardView = c => (!c ? null : c.kind === 'water' ? { kind: 'water' } : { kind: 'duck', owner: c.owner, hidden: !!c.hidden });
    const me = gs.ps[pid];
    return {
      phase: gs.phase,
      turn: gs.order[gs.turn],
      turnId: gs.turnId,
      line: gs.line.map(s => (s ? { card: cardView(s.card), under: cardView(s.under) } : null)),
      targets: gs.targets,
      duckDeck: gs.duckDeck.length,
      actionDeck: gs.actions.length,
      lastShot: gs.lastShot,
      lastPlay: gs.lastPlay,
      winners: gs.winners,
      cards: CARDS,
      log: gs.log.slice(-30),
      // the card you could play and every legal way to play it (the page only offers these)
      hand: me ? me.hand.map(c => ({ id: c.id, type: c.type, options: gs.phase === 'play' && gs.order[gs.turn] === pid ? options(gs, pid, c.type) : null })) : [],
      players: gs.order.map(id => {
        const p = gs.ps[id];
        return { id, name: p.name, color: p.color, colorName: p.colorName, connected: conn(id), shot: p.shot, ducks: CONFIG.DUCKS_IN_DECK - p.shot,
          out: !alive(gs, id), handCount: p.hand.length };
      }),
    };
  },
};
