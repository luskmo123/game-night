const test = require('node:test');
const assert = require('node:assert');
const um = require('../games/unmatched');

const NAMES = ['Ann', 'Ben', 'Cat', 'Dan'];
function mkRoom(n = 2, options = {}) {
  const room = { hostId: 'a', options, players: NAMES.slice(0, n).map((name, i) => ({ id: 'abcd'[i], name, connected: true })) };
  um.start(room);
  return room;
}
const me = id => ({ id });
function pickAll(room, ...heroes) {
  room.gs.order.forEach((id, i) => assert.strictEqual(um.action(room, me(id), 'pick', { hero: heroes[i] }), undefined));
  return room.gs.order;
}
const pickBoth = (room, h1 = 'spiderdude', h2 = 'shebulk') => pickAll(room, h1, h2);
// answer any start-of-turn question with "no thanks"
function settle(room) {
  const g = room.gs;
  while (g.phase === 'pending') {
    const pe = g.pending, ans = pe.kind === 'yesno' ? { yes: false } : pe.optional ? { skip: true } : pe.kind === 'hand' && pe.min === 0 ? { cards: [] } : null;
    if (!ans) break;
    um.action(room, me(pe.pid), 'choose', ans);
  }
}
const give = (room, pid, key, id) => { room.gs.ps[pid].hand.push({ id, key, owner: pid }); return id; };
const sp = label => um.SPACES.find(s => s.label === label).id;
const hero = (room, pid) => room.gs.fighters.find(f => f.owner === pid && f.hero);
function faceOff(room, a, b) {
  const g = room.gs, A = g.fighters.find(f => f.id === a), B = g.fighters.find(f => f.id === b);
  const far = ['F2', 'F1', 'E2', 'A1', 'A2'].map(sp);
  for (const f of g.fighters) if (f !== A && f !== B) f.space = far.shift();
  A.space = sp('D3'); B.space = sp('D4');
  g.items = {};
}
const totalCards = room => room.gs.order.reduce((n, id) => { const p = room.gs.ps[id]; return n + p.deck.length + p.hand.length + p.discard.length + p.ongoing.length; }, 0);

test('every deck has 30 cards; stats match; the board is connected', () => {
  for (const h of Object.values(um.HEROES)) assert.strictEqual(h.deck.reduce((n, c) => n + c.n, 0), 30, h.name);
  const H = um.HEROES;
  assert.deepStrictEqual([H.spiderdude.hp, H.shebulk.hp, H.docweird.hp, H.docweird.sidekick.hp, H.brutelee.hp, H.kiri.hp, H.kiri.sidekick.hp, H.loki.hp, H.noonknight.hp], [15, 20, 14, 6, 14, 15, 7, 16, 16]);
  assert.strictEqual(um.SPACES.length, 29);
  const seen = new Set([0]), q = [0];
  while (q.length) for (const n of um.ADJ[q.shift()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
  assert.strictEqual(seen.size, um.SPACES.length);
});

test('modes: 2 players duel, 3 free-for-all, 4 free-for-all or teams', () => {
  assert.strictEqual(mkRoom(2).gs.mode, 'duel');
  assert.strictEqual(mkRoom(3).gs.mode, 'ffa');
  assert.strictEqual(mkRoom(4).gs.mode, 'ffa');
  const t = mkRoom(4, { mode: 'teams' });
  assert.strictEqual(t.gs.mode, 'teams');
  const o = t.gs.order;
  assert.strictEqual(t.gs.team[o[0]], t.gs.team[o[2]]);
  assert.notStrictEqual(t.gs.team[o[0]], t.gs.team[o[1]]);
});

test('picking heroes deals 5 cards and places fighters on the starting spaces', () => {
  const room = mkRoom(4);
  const o = pickAll(room, 'docweird', 'spiderdude', 'kiri', 'loki');
  const g = room.gs;
  o.forEach((id, i) => { assert.strictEqual(g.ps[id].hand.length, 5); assert.strictEqual(hero(room, id).space, um.STARTS[i]); });
  assert.strictEqual(g.fighters.length, 6);
  const spaces = g.fighters.map(f => f.space);
  assert.strictEqual(new Set(spaces).size, spaces.length);
});

test('maneuver draws, moves within range and uses an action', () => {
  const room = mkRoom(), [p1] = pickBoth(room);
  const g = room.gs, f = hero(room, p1);
  const far = um._internals.reachable(g, f, 3).find(s => s !== f.space);
  um.action(room, me(p1), 'maneuver', { moves: [{ fighter: f.id, space: far }] });
  assert.strictEqual(f.space, far);
  assert.strictEqual(g.ps[p1].hand.length, 6);
  assert.strictEqual(g.actions, 1);
});

test('combat: attack minus defense; Counter-Attack; Spidey-Tingle; Omega discards', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'shebulk', 'spiderdude');
  settle(room);
  const g = room.gs, sb = hero(room, p1), sd = hero(room, p2);
  faceOff(room, sb.id, sd.id);
  give(room, p1, 'omega', 900); give(room, p2, 'counter', 901);
  um.action(room, me(p1), 'attack', { fighter: sb.id, target: sd.id, card: 900 });
  assert.strictEqual(um.view(room, p2).combat.att, null);
  assert.strictEqual(um.view(room, p2).combat.tingle, 5);
  const hand = g.ps[p2].hand.length;
  um.action(room, me(p2), 'defend', { card: 901 });
  assert.strictEqual(sd.hp, 15 - 2);
  assert.strictEqual(sb.hp, 20 - 2);
  assert.strictEqual(g.ps[p2].hand.length, hand - 1 - 2);
  assert.strictEqual(g.actions, 1);
});

test('Savage She-Bulk: spend an action for 9', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'shebulk', 'spiderdude');
  settle(room);
  const g = room.gs, sb = hero(room, p1), sd = hero(room, p2);
  faceOff(room, sb.id, sd.id);
  give(room, p1, 'savage', 900);
  um.action(room, me(p1), 'attack', { fighter: sb.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(g.pending.kind, 'yesno');
  um.action(room, me(p1), 'choose', { yes: true });
  assert.strictEqual(sd.hp, 15 - 9);
  assert.strictEqual(g.order[g.turn], p2);
});

test('Seven Sneezes: blind boost twice, over 7 becomes 0', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'docweird', 'shebulk');
  const g = room.gs, dw = hero(room, p1), sb = hero(room, p2);
  faceOff(room, dw.id, sb.id);
  give(room, p1, 'sevenSuns', 900);
  g.ps[p1].deck.unshift({ id: 950, key: 'eye', owner: p1 }, { id: 951, key: 'realDoctor', owner: p1 });
  um.action(room, me(p1), 'attack', { fighter: dw.id, target: sb.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  um.action(room, me(p1), 'choose', { yes: true });
  um.action(room, me(p1), 'choose', { yes: true });            // 3 + 2 + 3 = 8 > 7 → 0
  assert.strictEqual(sb.hp, 20);
});

test('Winds of Wa-Tomb: both fighters go to starting spaces', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'docweird', 'spiderdude');
  const g = room.gs, dw = hero(room, p1), sd = hero(room, p2);
  faceOff(room, dw.id, sd.id);
  give(room, p1, 'winds', 900);
  um.action(room, me(p1), 'attack', { fighter: dw.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.deepStrictEqual([g.pending.kind, g.pending.pid], ['space', p2]);
  um.action(room, me(p2), 'choose', { space: um.STARTS[0] });
  assert.deepStrictEqual([g.pending.kind, g.pending.pid], ['space', p1]);
  assert.ok(!g.pending.spaces.includes(um.STARTS[0]));
  um.action(room, me(p1), 'choose', { space: um.STARTS[1] });
  assert.strictEqual(dw.space, um.STARTS[0]);
  assert.strictEqual(sd.space, um.STARTS[1]);
});

test('Loki: tricks go into the opponent\'s hand and hurt them when they play them', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'loki', 'spiderdude');
  const g = room.gs, lk = hero(room, p1), sd = hero(room, p2);
  faceOff(room, lk.id, sd.id);
  give(room, p1, 'baldr', 900);
  um.action(room, me(p1), 'attack', { fighter: lk.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(sd.hp, 11);
  assert.ok(g.ps[p2].hand.some(c => c.id === 900), 'the trick is now in the opponent\'s hand');
  assert.strictEqual(um._internals.moveValue(g, p1), 3);        // +1 move per trick in their hands
  // next turn Spider-Dude plays the trick: it hits his own hero
  um.action(room, me(p1), 'maneuver', {});
  settle(room);
  assert.strictEqual(g.order[g.turn], p2);
  lk.space = sp('D3'); sd.space = sp('D4');
  um.action(room, me(p2), 'attack', { fighter: sd.id, target: lk.id, card: 900 });
  um.action(room, me(p1), 'defend', {});
  assert.strictEqual(lk.hp, 12);
  assert.strictEqual(sd.hp, 9);                                   // NOT LOKI: 2 damage to your hero
  assert.ok(g.ps[p1].discard.some(c => c.id === 900));
  assert.strictEqual(totalCards(room), 61);                      // 60 + the trick the test added
});

test('Loki: a trick discarded by an opponent returns to Loki', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'spiderdude', 'loki');
  const g = room.gs, sd = hero(room, p1);
  g.ps[p1].hand = [{ id: 900, key: 'lure', owner: p2 }];
  const before = g.ps[p2].hand.length;
  um.action(room, me(p1), 'maneuver', { boost: 900 });
  assert.ok(g.ps[p2].hand.some(c => c.id === 900));
  assert.strictEqual(g.ps[p2].hand.length, before + 1);
});

test('Kiri: Elder Blood thresholds and uncancellable at 7', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'kiri', 'brutelee');
  const g = room.gs, k = hero(room, p1), bl = hero(room, p2);
  faceOff(room, k.id, bl.id);
  for (let i = 0; i < 7; i++) g.ps[p1].discard.push({ id: 800 + i, key: 'pushed', owner: p1 });
  assert.strictEqual(um._internals.elder(g, p1), 7);
  give(room, p1, 'lionCub', 900); give(room, p2, 'blFeint', 901);
  um.action(room, me(p1), 'attack', { fighter: k.id, target: bl.id, card: 900 });
  um.action(room, me(p2), 'defend', { card: 901 });
  assert.strictEqual(bl.hp, 14 - (7 - 2));                       // ◉5: value 7, Feint can't cancel it
});

test('Noon Knight: identities change each turn; Khon-shoe ignores effect damage and hits +2', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'noonknight', 'spiderdude');
  const g = room.gs, nk = hero(room, p1), sd = hero(room, p2);
  settle(room);
  assert.strictEqual(nk.identity, 0);
  um.action(room, me(p1), 'maneuver', {}); um.action(room, me(p1), 'maneuver', {});
  settle(room);
  assert.strictEqual(nk.identity, 1);
  g.ps[p2].deck = [];
  um.action(room, me(p2), 'maneuver', {}); um.action(room, me(p2), 'maneuver', {});
  settle(room);
  assert.strictEqual(sd.hp, 11);                                   // exhausted twice
  faceOff(room, nk.id, sd.id);
  give(room, p1, 'notReal', 900);
  um.action(room, me(p1), 'attack', { fighter: nk.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(sd.hp, 11 - 6);
});

test('Brute Lee: Jeet Kune Do gains an action; may move 1 at the end of the turn', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'brutelee', 'shebulk');
  const g = room.gs, bl = hero(room, p1), sb = hero(room, p2);
  faceOff(room, bl.id, sb.id);
  give(room, p1, 'jkdLock', 900);
  um.action(room, me(p1), 'attack', { fighter: bl.id, target: sb.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(g.actions, 2);
  um.action(room, me(p1), 'maneuver', {}); um.action(room, me(p1), 'maneuver', {});
  assert.deepStrictEqual([g.pending.kind, g.pending.pid], ['space', p1]);
});

test('free-for-all: first turn may only attack the next player; a defeated hero is out', () => {
  const room = mkRoom(3), [p1, p2, p3] = pickAll(room, 'spiderdude', 'shebulk', 'brutelee');
  const g = room.gs, a = hero(room, p1), b = hero(room, p2), c = hero(room, p3);
  a.space = sp('D3'); c.space = sp('D4'); b.space = sp('D6'); g.items = {};
  const ts = um._internals.targets(g, a).map(f => f.owner);
  assert.ok(ts.includes(p2) && !ts.includes(p3));
  c.hp = 1;
  give(room, p1, 'swingKick', 900);
  assert.strictEqual(um.action(room, me(p1), 'attack', { fighter: a.id, target: c.id, card: 900 }), 'That target is out of reach.');
  // knock out Brute Lee (the third player) with an effect: he is out, his turns are skipped
  um.action(room, me(p1), 'attack', { fighter: a.id, target: b.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  settle(room);
  g.ps[p3].deck = [];
  c.hp = 1;
  um.action(room, me(p1), 'maneuver', {}); settle(room);
  while (g.order[g.turn] !== p3 && g.phase !== 'over') { const t = g.order[g.turn]; um.action(room, me(t), 'maneuver', {}); settle(room); }
  // Brute Lee draws from an empty deck → exhausted → defeated
  um.action(room, me(p3), 'maneuver', {});
  assert.ok(g.out.includes(p3));
  assert.notStrictEqual(g.phase, 'over');
  assert.notStrictEqual(g.order[g.turn], p3);
});

test('teams: teammates are friendly; a team wins when both enemy heroes fall', () => {
  const room = mkRoom(4, { mode: 'teams' }), o = pickAll(room, 'spiderdude', 'shebulk', 'brutelee', 'loki');
  const g = room.gs, A = hero(room, o[0]), mate = hero(room, o[2]), B1 = hero(room, o[1]), B2 = hero(room, o[3]);
  A.space = sp('D3'); mate.space = sp('D4'); B1.space = sp('D2'); B2.space = sp('F2'); g.items = {};
  const ts = um._internals.targets(g, A).map(f => f.id);
  assert.ok(!ts.includes(mate.id) && ts.includes(B1.id));
  assert.ok(um._internals.reachable(g, A, 2).includes(sp('D7')), 'moves through a teammate');
  B2.hp = 1; B1.hp = 1;
  give(room, o[0], 'swingKick', 900);
  um.action(room, me(o[0]), 'attack', { fighter: A.id, target: B1.id, card: 900 });
  um.action(room, me(o[1]), 'defend', {});
  assert.notStrictEqual(g.phase, 'over');
  assert.ok(g.out.includes(o[1]));
  assert.ok(um.view(room, o[0]).mateHand.length >= 5, 'you can see your teammate\'s hand');
});

test('hand limit: discard down to 7 at the end of the turn', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room);
  const g = room.gs;
  for (let i = 0; i < 4; i++) g.ps[p1].hand.push(g.ps[p1].deck.shift());
  um.action(room, me(p1), 'maneuver', {});
  um.action(room, me(p1), 'maneuver', {});
  assert.deepStrictEqual([g.pending.kind, g.pending.min], ['hand', 4]);
  um.action(room, me(p1), 'choose', { cards: g.ps[p1].hand.slice(0, 4).map(c => c.id) });
  assert.strictEqual(g.ps[p1].hand.length, 7);
  assert.strictEqual(g.order[g.turn], p2);
});

test('defeating the opposing hero wins', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room);
  const g = room.gs, sd = hero(room, p1), sb = hero(room, p2);
  faceOff(room, sd.id, sb.id); sb.hp = 2;
  give(room, p1, 'swingKick', 900);
  um.action(room, me(p1), 'attack', { fighter: sd.id, target: sb.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(g.phase, 'over');
  assert.deepStrictEqual(g.winners, [p1]);
});

// ---------- random bots: every game must end, with no stuck states or broken rules ----------
function botStep(room) {
  const g = room.gs, pick = a => a[Math.floor(Math.random() * a.length)];
  const defOf = c => um.HEROES[g.ps[c.owner].hero].deck.find(x => x.key === c.key);
  const usable = (f, d) => d.who === 'any' || (d.who === 'hero') === f.hero;
  if (g.phase === 'defend') {
    const pid = g.combat.def.pid, f = g.fighters.find(x => x.id === g.combat.defFighter);
    const ok = g.ps[pid].hand.filter(c => ['defense', 'versatile'].includes(defOf(c).type) && usable(f, defOf(c)));
    return um.action(room, me(pid), 'defend', ok.length && Math.random() < .7 ? { card: pick(ok).id } : {});
  }
  if (g.phase === 'pending') {
    const pe = g.pending, ch = d => um.action(room, me(pe.pid), 'choose', d);
    switch (pe.kind) {
      case 'yesno': return ch({ yes: Math.random() < .5 });
      case 'options': return ch({ option: Math.floor(Math.random() * pe.options.length) });
      case 'hand': case 'cards': {
        const pool = pe.kind === 'hand' ? pe.ids.slice() : (pe.allowed || pe.cards.map(c => c.id));
        const n = pe.min + Math.floor(Math.random() * (Math.min(pe.max, pool.length) - pe.min + 1));
        return ch({ cards: pool.sort(() => Math.random() - .5).slice(0, n) });
      }
      case 'fighter': return ch(pe.optional && Math.random() < .3 ? { skip: true } : { fighter: pick(pe.fighters) });
      case 'space': return ch(pe.optional && Math.random() < .3 ? { skip: true } : { space: pick(pe.spaces) });
    }
  }
  const pid = g.order[g.turn], p = g.ps[pid], mine = g.fighters.filter(f => f.owner === pid && f.hp > 0);
  const opts = p.hand.map(c => ({ c, o: um._internals.playOptions(g, pid, c) })).filter(x => x.o.length);
  const atk = opts.filter(x => defOf(x.c).type !== 'scheme');
  if (atk.length && Math.random() < .8) { const x = pick(atk), o = pick(x.o); return um.action(room, me(pid), 'attack', { fighter: o.id, target: pick(o.targets), card: x.c.id }); }
  const items = mine.filter(f => g.items[f.space] && g.items[f.space].kind === 'scheme');
  if (items.length && Math.random() < .5) return um.action(room, me(pid), 'item', { fighter: items[0].id });
  const sch = opts.filter(x => defOf(x.c).type === 'scheme');
  if (sch.length && Math.random() < .35) {
    const x = pick(sch), o = pick(x.o);
    return um.action(room, me(pid), 'scheme', { card: x.c.id, fighter: o.id, space: o.spaces ? pick(o.spaces) : undefined, target: o.targets ? pick(o.targets) : undefined });
  }
  const foes = g.fighters.filter(x => x.hp > 0 && g.team[x.owner] !== g.team[pid]);
  const d = (a, b) => Math.hypot(um.SPACES[a].x - um.SPACES[b].x, um.SPACES[a].y - um.SPACES[b].y);
  const near = s => Math.min(...foes.map(f => d(s, f.space)));
  const moves = mine.map(f => ({ fighter: f.id, space: um._internals.reachable(g, f, um._internals.moveValue(g, pid)).sort((a, b) => near(a) - near(b))[0] }));
  return um.action(room, me(pid), 'maneuver', { moves });
}

test('random games (2, 3 and 4 players, all heroes, teams) always finish cleanly', () => {
  const heroes = Object.keys(um.HEROES);
  for (let n = 0; n < 400; n++) {
    const players = 2 + (n % 3), teams = players === 4 && n % 2 === 0;
    const room = mkRoom(players, teams ? { mode: 'teams' } : {});
    const hs = heroes.slice().sort(() => Math.random() - .5).slice(0, players);
    pickAll(room, ...hs);
    let steps = 0;
    while (room.gs.phase !== 'over' && steps++ < 6000) {
      const snap = () => JSON.stringify([room.gs.phase, room.gs.actions, room.gs.turnId, room.gs.pending && room.gs.pending.kind, room.gs.log.length]);
      const before = snap(), err = botStep(room);
      if (err && before === snap()) assert.fail(`stuck (${hs}): ${err} in ${room.gs.phase} ${JSON.stringify(room.gs.pending && { ...room.gs.pending, cards: undefined })}`);
      for (const id of room.gs.order) um.view(room, id);
      for (const f of room.gs.fighters) assert.ok(f.hp >= 0 && f.hp <= f.maxHp, `${f.name} hp ${f.hp}`);
      const occ = room.gs.fighters.filter(f => f.hp > 0).map(f => f.space);
      assert.strictEqual(new Set(occ).size, occ.length, `two fighters on one space (${hs})`);
      if (room.gs.phase === 'action') {
        const all = room.gs.order.flatMap(id => { const p = room.gs.ps[id]; return [...p.deck, ...p.hand, ...p.discard, ...p.ongoing].map(c => c.id); });
        assert.strictEqual(all.length, 30 * players, `cards lost or duplicated (${hs})`);
        assert.strictEqual(new Set(all).size, all.length, 'duplicate card');
      }
    }
    assert.strictEqual(room.gs.phase, 'over', `game ${n} (${hs}${teams ? ' teams' : ''}) did not finish`);
  }
});
