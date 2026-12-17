// Withered Bones leaderboard (docs: futureGame/ForCultivationTextbase/docs/REGRESSION.md §10).
// Online it uses Upstash Redis over its REST API. The two settings live only in the host's environment variables
// (Render → the service → Environment): UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. They are never sent to a
// browser and never written into a reply. Without them (a computer at home) the board is a file in the temp folder.
//
// What it ranks: each soul's furthest realm and stage; ties go to fewer lives, then the younger age. Two boards:
// Regression and the Mortal's Path. One record per soul (its best). The game runs in the browser, so a score can be
// faked; for friends that is fine, but impossible entries are refused, and so is a soul copy with fewer lives than
// that soul already posted (exporting before danger and importing after death).

const fs = require('fs');
const os = require('os');
const path = require('path');

const KEYS = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'];

// The realm ladder, as cultivation/src/data/realms.ts has it (tests/board.test.ts checks they match): id, stages, lifespan.
const REALMS = [
  ['mortal', 1, 65], ['qi', 15, 120], ['foundation', 4, 250], ['core', 4, 500], ['nascent', 4, 1000], ['soulForging', 4, 2000],
  ['soulTransformation', 4, 4000], ['ascendant', 4, 6000], ['hollowYin', 4, 10000], ['solidYang', 4, 15000], ['daoGlimpse', 4, 20000],
  ['daoCleansing', 4, 30000], ['daoShattering', 4, 50000], ['spiritVoid', 4, 100000], ['profoundVoid', 4, 200000],
  ['voidTribulation', 4, 500000], ['heavenTreading', 9, Infinity],
].map(([id, stages, lifespan]) => ({ id, stages, lifespan }));
const RANK = Object.fromEntries(REALMS.map((r, i) => [r.id, i]));
const MODES = ['regression', 'mortal'];
const WAIT_MS = 60 * 1000;    // one entry per soul per minute
const SHOW = 50;              // how many rows a board shows

// ---------- storage: one hash per board, field = soul id, value = the record as JSON ----------
function upstash(url, token) {
  const call = async (...cmd) => {
    const r = await fetch(url.replace(/\/$/, ''), { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd), signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`storage answered ${r.status}`);
    return (await r.json()).result;
  };
  return {
    get: (board, id) => call('HGET', `wb:${board}`, id).then(v => v ? JSON.parse(v) : null),
    set: (board, id, rec) => call('HSET', `wb:${board}`, id, JSON.stringify(rec)),
    all: async board => { const flat = (await call('HGETALL', `wb:${board}`)) || []; const out = []; for (let i = 1; i < flat.length; i += 2) out.push(JSON.parse(flat[i])); return out; },
  };
}
function fileStore(file) {
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
  return {
    get: async (board, id) => (read()[board] || {})[id] || null,
    set: async (board, id, rec) => { const d = read(); (d[board] ||= {})[id] = rec; fs.writeFileSync(file, JSON.stringify(d)); },
    all: async board => Object.values(read()[board] || {}),
  };
}
/** Memory only (the tests). */
function memoryStore() {
  const d = {};
  return { get: async (b, id) => (d[b] || {})[id] || null, set: async (b, id, rec) => { (d[b] ||= {})[id] = JSON.parse(JSON.stringify(rec)); }, all: async b => Object.values(d[b] || {}) };
}
function defaultStore() {
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? upstash(url.trim(), token.trim()) : fileStore(process.env.WITHERED_BOARD_FILE || path.join(os.tmpdir(), 'withered-board.json'));
}

// ---------- the rules ----------
/** b ranks before a: further up, then fewer lives, then younger. */
function before(a, b) {
  if (RANK[b.realm] !== RANK[a.realm]) return RANK[b.realm] > RANK[a.realm];
  if (b.stage !== a.stage) return b.stage > a.stage;
  if (b.life !== a.life) return b.life < a.life;
  return b.age < a.age;
}
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
/** The entry, cleaned, or the reason it is refused. */
function check(e) {
  if (!e || typeof e !== 'object') return { error: 'Not an entry.' };
  if (typeof e.soul !== 'string' || !/^soul-[a-z0-9]{1,16}-[a-z0-9]{1,16}$/.test(e.soul)) return { error: 'Not a soul.' };
  if (!MODES.includes(e.mode)) return { error: 'Unknown mode.' };
  const realm = REALMS[RANK[e.realm]];
  if (!realm || !Object.prototype.hasOwnProperty.call(RANK, e.realm)) return { error: 'Unknown realm.' };
  if (!int(e.stage, 0, realm.stages - 1)) return { error: 'No such stage.' };
  if (!int(e.lives, 0, 100000)) return { error: 'Impossible number of lives.' };
  if (!int(e.life, 1, e.lives + 1)) return { error: 'Impossible life.' };
  if (e.mode === 'mortal' && (e.life !== 1 || e.lives > 1)) return { error: "The Mortal's Path has one life." };
  // pills and arts stretch a lifespan, but not past twice what the realm gives (and a mortal past 130)
  if (!int(e.age, 0, Math.min(realm.lifespan === Infinity ? 1e7 : realm.lifespan * 2, 1e7))) return { error: 'No one lives that long there.' };
  const name = typeof e.name === 'string' ? e.name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 32) : '';
  return { entry: { soul: e.soul, name: name || 'A nameless soul', mode: e.mode, realm: e.realm, stage: e.stage, life: e.life, age: e.age, lives: e.lives } };
}

function board(store = defaultStore(), now = () => Date.now()) {
  const ranked = async mode => (await store.all(mode)).sort((a, b) => before(a, b) ? 1 : before(b, a) ? -1 : a.at - b.at);
  return {
    /** Post a soul's best. Answers { ok, rank } or { error, status }. */
    async post(raw) {
      const c = check(raw);
      if (c.error) return { error: c.error, status: 400 };
      const e = c.entry, old = await store.get(e.mode, e.soul), t = now();
      if (old) {
        if (t - old.at < WAIT_MS) return { error: 'Too soon. Wait a minute.', status: 429 };
        if (e.lives < old.lives) return { error: 'This soul has already lived more lives than that. A copy cannot go back.', status: 409 };
      }
      const keep = old && !before(old, e) ? { ...old, name: e.name, lives: e.lives } : e;   // the best stays; the name and lives follow the soul
      await store.set(e.mode, e.soul, { ...keep, at: t });
      const list = await ranked(e.mode);
      return { ok: true, rank: list.findIndex(r => r.soul === e.soul) + 1, of: list.length };
    },
    /** The top of a board; with a soul id, also where that soul stands. Soul ids are never sent back. */
    async list(mode, soul) {
      if (!MODES.includes(mode)) return { error: 'Unknown mode.', status: 400 };
      const list = await ranked(mode);
      const row = (r, i) => ({ rank: i + 1, name: r.name, realm: r.realm, stage: r.stage, life: r.life, age: r.age, lives: r.lives, ...(r.soul === soul ? { you: true } : {}) });
      const top = list.slice(0, SHOW).map(row);
      const mine = list.findIndex(r => r.soul === soul);
      return { mode, total: list.length, rows: top, ...(mine >= SHOW ? { you: row(list[mine], mine) } : {}) };
    },
  };
}

/** Checks the settings and pings the database. Returns a plain object that is safe to show to anyone. */
async function health() {
  const raw = { url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN };
  const missing = KEYS.filter((k, i) => !(i ? raw.token : raw.url));
  if (missing.length) return { storage: 'not set up', problem: `Missing in Render → Environment: ${missing.join(', ')}. Check the spelling of the key names exactly.` };
  if (raw.url !== raw.url.trim() || raw.token !== raw.token.trim()) return { storage: 'error', problem: 'A value has a space or a new line at its start or end. Paste it again without spaces.' };
  if (!/^https:\/\/[^\s/]+\.upstash\.io\/?$/.test(raw.url)) return { storage: 'error', problem: 'UPSTASH_REDIS_REST_URL does not look like an Upstash REST URL (https://<name>.upstash.io). Did the token and the URL get swapped, or is it the redis:// address instead of the REST one?' };
  try {
    const r = await fetch(`${raw.url.replace(/\/$/, '')}/ping`, { headers: { Authorization: `Bearer ${raw.token}` }, signal: AbortSignal.timeout(6000) });
    if (r.status === 401 || r.status === 403) return { storage: 'error', problem: 'Upstash refused the token. Copy the REST token again (not the read-only one).' };
    if (!r.ok) return { storage: 'error', problem: `Upstash answered with status ${r.status}.` };
    const body = await r.json().catch(() => ({}));
    return body.result === 'PONG' ? { storage: 'connected' } : { storage: 'error', problem: 'Upstash answered, but not as expected.' };
  } catch (e) {
    return { storage: 'error', problem: e.name === 'TimeoutError' ? 'Upstash did not answer in time.' : 'Could not reach Upstash. Check the URL.' };
  }
}

// ---------- the two routes (server.js hands them every request under /api/withered/) ----------
let live;
/** Answers GET /api/withered/board?mode=…&soul=… and POST /api/withered/score. Returns false if the path is not ours. */
function route(req, res, p) {
  const send = (status, { status: _, ...body }) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  const fail = () => send(503, { error: 'The board cannot be reached just now.' });
  if (p === '/api/withered/board' && req.method === 'GET') {
    const q = new URL(req.url, 'http://x').searchParams;
    (live ||= board()).list(q.get('mode') || 'regression', q.get('soul') || '').then(r => send(r.status || 200, r), fail);
    return true;
  }
  if (p === '/api/withered/score' && req.method === 'POST') {
    let body = '', big = false;
    req.on('data', d => { body += d; if (body.length > 2000) { big = true; req.destroy(); } });
    req.on('end', () => {
      if (big) return;
      let e; try { e = JSON.parse(body); } catch { return send(400, { error: 'Not JSON.' }); }
      (live ||= board()).post(e).then(r => send(r.status || 200, r), fail);
    });
    return true;
  }
  return false;
}

module.exports = { health, board, route, check, memoryStore, REALMS };
