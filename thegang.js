// THE GANG — co-op poker heist rules
const { evaluate } = require('./poker');

const WIN_VAULTS = 3;
const LOSE_ALARMS = 3;
const ROUND_NAMES = ['Pre-flop', 'Flop', 'Turn', 'River'];
const range = n => Array.from({ length: n }, (_, i) => i + 1);

function newDeck() {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 40) gs.log.shift(); }
const ids = room => room.players.map(p => p.id);
const nameOf = (room, id) => (room.players.find(p => p.id === id) || {}).name || '?';
function resetReady(room) { ids(room).forEach(id => { room.gs.ps[id].ready = false; }); }

function startHeist(room) {
  const gs = room.gs;
  gs.deck = newDeck();
  gs.community = [];
  gs.round = 0;
  gs.heist += 1;
  gs.result = null;
  gs.phase = 'playing';
  gs.ps = {};
  for (const id of ids(room)) gs.ps[id] = { hole: [gs.deck.pop(), gs.deck.pop()], chips: [null, null, null, null], ready: false };
  gs.center = range(room.players.length);
  log(gs, `🃏 Heist #${gs.heist} begins. Take a ⚪ white chip.`);
}

function advance(room) {
  const gs = room.gs;
  if (gs.round < 3) {
    gs.round += 1;
    const n = gs.round === 1 ? 3 : 1;
    for (let i = 0; i < n; i++) gs.community.push(gs.deck.pop());
    gs.center = range(room.players.length);
    resetReady(room);
    log(gs, `➡️ ${ROUND_NAMES[gs.round]} dealt. Take a ${['⚪', '🟡', '🟠', '🔴'][gs.round]} chip.`);
  } else showdown(room);
}

function showdown(room) {
  const gs = room.gs;
  const order = ids(room).sort((a, b) => gs.ps[a].chips[3] - gs.ps[b].chips[3]);
  const reveal = order.map(id => {
    const p = gs.ps[id];
    const ev = evaluate([...p.hole, ...gs.community]);
    return { id, name: nameOf(room, id), chip: p.chips[3], hole: p.hole, handName: ev.name, score: ev.score, best: ev.best, wrong: false };
  });
  let success = true;
  for (let i = 1; i < reveal.length; i++) {
    if (reveal[i].score < reveal[i - 1].score) { success = false; reveal[i].wrong = true; reveal[i - 1].wrong = true; }
  }
  if (success) gs.vaults += 1; else gs.alarms += 1;
  gs.result = { success, reveal };
  gs.phase = 'showdown';
  log(gs, success ? '💰 Vault cracked!' : '🚨 Alarm triggered!');
  if (gs.vaults >= WIN_VAULTS) { gs.gameOver = 'win'; log(gs, '🏆 The Gang pulled off the big score!'); }
  else if (gs.alarms >= LOSE_ALARMS) { gs.gameOver = 'lose'; log(gs, '🚓 Busted. The Gang is going to jail.'); }
}

module.exports = {
  id: 'thegang',
  name: 'The Gang',
  min: 2,
  max: 6,

  start(room) {
    room.gs = { heist: 0, vaults: 0, alarms: 0, gameOver: null, log: [] };
    startHeist(room);
  },

  action(room, me, type, data = {}) {
    const gs = room.gs;
    const p = gs.ps[me.id];
    const r = gs.round;
    const playing = gs.phase === 'playing';
    switch (type) {
      case 'takeCenter': {
        if (!playing) return 'Not now.';
        const idx = gs.center.indexOf(data.num);
        if (idx < 0) return 'That chip is no longer in the middle.';
        gs.center.splice(idx, 1);
        if (p.chips[r] != null) gs.center.push(p.chips[r]);
        p.chips[r] = data.num;
        resetReady(room);
        log(gs, `${me.name} took ${data.num} from the middle.`);
        return;
      }
      case 'steal': {
        if (!playing) return 'Not now.';
        const t = gs.ps[data.targetId];
        if (!t || data.targetId === me.id) return 'Invalid target.';
        if (t.chips[r] == null) return 'They have no chip to take.';
        const num = t.chips[r];
        if (p.chips[r] != null) gs.center.push(p.chips[r]);
        t.chips[r] = null;
        p.chips[r] = num;
        resetReady(room);
        log(gs, `🫳 ${me.name} took ${num} from ${nameOf(room, data.targetId)}.`);
        return;
      }
      case 'returnChip': {
        if (!playing) return 'Not now.';
        if (p.chips[r] == null) return 'You have no chip.';
        gs.center.push(p.chips[r]);
        log(gs, `${me.name} put ${p.chips[r]} back.`);
        p.chips[r] = null;
        resetReady(room);
        return;
      }
      case 'ready': {
        if (!playing) return 'Not now.';
        if (p.chips[r] == null) return 'Take a chip first.';
        p.ready = !!data.value;
        if (ids(room).every(id => gs.ps[id].chips[r] != null && gs.ps[id].ready)) advance(room);
        return;
      }
      case 'nextHeist': {
        if (me.id !== room.hostId) return 'Only the host can deal the next heist.';
        if (gs.phase !== 'showdown' || gs.gameOver) return 'Not now.';
        startHeist(room);
        return;
      }
      case 'restart': {
        if (me.id !== room.hostId) return 'Only the host can restart.';
        if (!gs.gameOver) return 'Not now.';
        module.exports.start(room);
        return;
      }
    }
    return 'Unknown action.';
  },

  // Called after the player is removed from room.players
  onRemove(room, pid) {
    const gs = room.gs;
    delete gs.ps[pid];
    if (gs.gameOver) return;
    gs.heist -= 1;
    startHeist(room);
    log(gs, '🔁 Heist redealt for the remaining crew.');
  },

  view(room, pid) {
    const gs = room.gs;
    const me = gs.ps[pid];
    return {
      phase: gs.phase,
      round: gs.round,
      roundName: ROUND_NAMES[gs.round],
      heist: gs.heist,
      community: gs.community,
      center: [...gs.center].sort((a, b) => a - b),
      vaults: gs.vaults,
      alarms: gs.alarms,
      winVaults: WIN_VAULTS,
      loseAlarms: LOSE_ALARMS,
      gameOver: gs.gameOver,
      result: gs.result,
      log: gs.log.slice(-15),
      myHand: me ? evaluate([...me.hole, ...gs.community]).name : null,
      players: room.players.map(p => {
        const s = gs.ps[p.id] || { chips: [null, null, null, null], ready: false, hole: null };
        return { id: p.id, name: p.name, connected: p.connected, ready: s.ready, chips: s.chips, hole: (p.id === pid || gs.phase === 'showdown') ? s.hole : null };
      }),
    };
  },
};
