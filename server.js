// Board Game Hub — shared multiplayer server (Node.js + Socket.IO)
// Each game lives in /games/<id>.js and has its own page at /public/<id>.html
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const leaderboard = require('./leaderboard');

const GAMES = {
  thegang: require('./games/thegang'),
  coup: require('./games/coup'),
  yacht: require('./games/yacht'),
  lasvegas: require('./games/lasvegas'),
  sittingducks: require('./games/sittingducks'),
  unmatched: require('./games/unmatched'),
  // Add new games here, e.g.  loveletter: require('./games/loveletter'),
};

const PORT = process.env.PORT || 3000;

// ---------- static files ----------
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  // Withered Bones leaderboard: is its storage set up? (safe to open in a browser: it never shows the secrets)
  if (p === '/api/withered/health') {
    leaderboard.health().then(h => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(h, null, 2)); });
    return;
  }
  // Withered Bones leaderboard: GET /api/withered/board, POST /api/withered/score
  if (p.startsWith('/api/withered/') && leaderboard.route(req, res, p)) return;
  if (p === '/') p = '/index.html';
  // folders with their own page (e.g. /cultivation/) serve their index.html
  if (p.endsWith('/')) p += 'index.html';
  else if (!path.extname(p) && fs.existsSync(path.join(PUBLIC, path.normalize(p), 'index.html'))) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
  const file = path.join(PUBLIC, path.normalize(p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});
const io = new Server(server);

// ---------- rooms ----------
const rooms = new Map();

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do { c = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (rooms.has(c));
  return c;
}

function viewFor(room, pid) {
  const game = GAMES[room.game];
  return {
    code: room.code,
    game: room.game,
    gameName: game.name,
    min: game.min,
    max: game.max,
    hostId: room.hostId,
    you: pid,
    phase: room.phase, // 'lobby' | 'playing'
    options: room.options || {}, // per-room game settings chosen by the host in the lobby
    players: room.players.map(p => ({ id: p.id, name: p.name, connected: p.connected })),
    g: room.phase === 'playing' ? game.view(room, pid) : null,
  };
}

function broadcast(room) {
  for (const p of room.players) if (p.socketId) io.to(p.socketId).emit('state', viewFor(room, p.id));
}

function removePlayer(room, id) {
  const p = room.players.find(x => x.id === id);
  if (!p) return;
  room.players = room.players.filter(x => x.id !== id);
  if (room.players.length === 0) { rooms.delete(room.code); return; }
  if (room.hostId === id) room.hostId = room.players[0].id;
  if (room.phase === 'playing') {
    if (room.players.length < GAMES[room.game].min) { room.phase = 'lobby'; room.gs = null; }
    else GAMES[room.game].onRemove(room, id);
  }
}

io.on('connection', socket => {
  const err = msg => socket.emit('errorMsg', msg);
  const cleanName = n => String(n || '').trim().slice(0, 16) || 'Player';

  function attach(room, playerId, name) {
    let p = room.players.find(x => x.id === playerId);
    if (p) {
      p.socketId = socket.id;
      p.connected = true;
      if (name && room.phase === 'lobby') p.name = cleanName(name);
    } else {
      if (room.phase !== 'lobby') return err('That game is already in progress.');
      if (room.players.length >= GAMES[room.game].max) return err('Room is full.');
      p = { id: playerId, name: cleanName(name), socketId: socket.id, connected: true };
      room.players.push(p);
    }
    socket.data.code = room.code;
    socket.data.pid = playerId;
    room.lastActive = Date.now();
    broadcast(room);
  }

  // Hub: find which game a code belongs to
  socket.on('lookup', ({ code }) => {
    const room = rooms.get(String(code || '').toUpperCase().trim());
    socket.emit('lookupResult', room ? { code: room.code, game: room.game } : { error: 'Room not found.' });
  });

  socket.on('create', ({ game, name, playerId }) => {
    if (!GAMES[game]) return err('Unknown game.');
    if (!playerId) return err('Missing player id.');
    const room = { code: makeCode(), game, hostId: playerId, players: [], phase: 'lobby', gs: null, lastActive: Date.now() };
    rooms.set(room.code, room);
    attach(room, playerId, name);
  });

  socket.on('join', ({ code, name, playerId }) => {
    const room = rooms.get(String(code || '').toUpperCase().trim());
    if (!room) return socket.emit('noRoom', 'Room not found.');
    attach(room, playerId, name);
  });

  function inRoom(fn) {
    return (data = {}) => {
      const room = rooms.get(socket.data.code);
      if (!room) return err('You are not in a room.');
      const me = room.players.find(p => p.id === socket.data.pid);
      if (!me) return err('You are not in this room.');
      room.lastActive = Date.now();
      const out = fn(room, me, data);
      if (typeof out === 'string') return err(out);
      if (rooms.has(room.code)) broadcast(room);
    };
  }

  socket.on('start', inRoom((room, me) => {
    const game = GAMES[room.game];
    if (me.id !== room.hostId) return 'Only the host can start.';
    if (room.phase !== 'lobby') return 'Game already started.';
    if (room.players.length < game.min) return `Need at least ${game.min} players.`;
    room.phase = 'playing';
    game.start(room);
  }));

  // All in-game moves: { type, ...data }
  socket.on('action', inRoom((room, me, data) => {
    if (room.phase !== 'playing') return 'The game has not started.';
    return GAMES[room.game].action(room, me, data.type, data);
  }));

  // Host-only game settings in the lobby, e.g. { key: 'royale', value: false }
  socket.on('setOption', inRoom((room, me, { key, value }) => {
    if (me.id !== room.hostId) return 'Only the host can change settings.';
    if (room.phase !== 'lobby') return 'Settings can only change in the lobby.';
    if (typeof key !== 'string' || !/^[a-zA-Z]{1,20}$/.test(key) || !['boolean', 'number', 'string'].includes(typeof value)) return 'Invalid setting.';
    room.options = { ...(room.options || {}), [key]: value };
  }));

  socket.on('backToLobby', inRoom((room, me) => {
    if (me.id !== room.hostId) return 'Only the host can do that.';
    room.phase = 'lobby';
    room.gs = null;
  }));

  socket.on('kick', inRoom((room, me, { targetId }) => {
    if (me.id !== room.hostId) return 'Only the host can remove players.';
    if (targetId === me.id) return 'Use Leave instead.';
    const t = room.players.find(p => p.id === targetId);
    if (!t) return 'No such player.';
    if (t.socketId) io.to(t.socketId).emit('kicked');
    removePlayer(room, targetId);
  }));

  socket.on('leave', inRoom((room, me) => {
    socket.data.code = null;
    removePlayer(room, me.id);
    socket.emit('left');
  }));

  socket.on('disconnect', () => {
    const room = rooms.get(socket.data.code);
    if (!room) return;
    const p = room.players.find(x => x.id === socket.data.pid);
    if (!p || p.socketId !== socket.id) return;
    p.connected = false;
    p.socketId = null;
    if (room.phase === 'lobby') removePlayer(room, p.id);
    if (rooms.has(room.code)) broadcast(room);
  });
});

setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms) if (room.lastActive < cutoff && room.players.every(p => !p.connected)) rooms.delete(code);
}, 10 * 60 * 1000);

server.listen(PORT, () => console.log(`Game hub running → http://localhost:${PORT}`));
