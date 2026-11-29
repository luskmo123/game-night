const test = require('node:test');
const assert = require('node:assert');
const um = require('../games/unmatched');

function mkRoom() {
  const room = { hostId: 'a', players: [{ id: 'a', name: 'Ann', connected: true }, { id: 'b', name: 'Ben', connected: true }] };
  um.start(room);
  return room;
}
const me = id => ({ id });
function pickBoth(room, h1 = 'spiderdude', h2 = 'shebulk') {
  const [p1, p2] = room.gs.order;
  assert.strictEqual(um.action(room, me(p1), 'pick', { hero: h1 }), undefined);
  assert.strictEqual(um.action(room, me(p2), 'pick', { hero: h2 }), undefined);
  return [p1, p2];
}
// skip She-Bulk's start-of-turn ability if it is offered
const skipChuck = room => { const g = room.gs; if (g.pending && g.pending.kind === 'chuck') um.action(room, me(g.pending.pid), 'choose', { skip: true }); };
const give = (room, pid, key, id) => { room.gs.ps[pid].hand.push({ id, key, owner: pid }); return id; };
const sp = label => um.SPACES.find(s => s.label === label).id;
// put two fighters next to each other, everyone else far away, no items
function faceOff(room, a, b) {
  const g = room.gs, A = g.fighters.find(f => f.id === a), B = g.fighters.find(f => f.id === b);
  for (const f of g.fighters) if (f !== A && f !== B) f.space = sp('F2');
  A.space = sp('D3'); B.space = sp('D4');
  g.items = {};
}

test('decks have 30 cards, stats match, the board is connected', () => {
  for (const h of Object.values(um.HEROES)) assert.strictEqual(h.deck.reduce((n, c) => n + c.n, 0), 30, h.name);
  assert.deepStrictEqual([um.HEROES.spiderdude.hp, um.HEROES.shebulk.hp, um.HEROES.docweird.hp, um.HEROES.docweird.sidekick.hp], [15, 20, 14, 6]);
  assert.strictEqual(um.SPACES.length, 29);
  const seen = new Set([0]), q = [0];
  while (q.length) for (const n of um.ADJ[q.shift()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
  assert.strictEqual(seen.size, um.SPACES.length);
});

test('picking heroes deals 5 cards and places fighters on the starting spaces', () => {
  const room = mkRoom();
  const [p1, p2] = pickBoth(room, 'docweird', 'spiderdude');
  assert.strictEqual(um.action(room, me(p2), 'pick', { hero: 'shebulk' }), 'Heroes are already chosen.');
  const g = room.gs;
  assert.strictEqual(g.ps[p1].hand.length, 5);
  assert.strictEqual(g.ps[p1].deck.length, 25);
  assert.strictEqual(g.fighters.length, 3);
  assert.strictEqual(g.fighters.find(f => f.id === `${p1}:h`).space, um.STARTS[0]);
  assert.strictEqual(g.fighters.find(f => f.id === `${p2}:h`).space, um.STARTS[1]);
  const wonk = g.fighters.find(f => !f.hero);
  assert.ok(um.SPACES[wonk.space].zones.some(z => um.SPACES[um.STARTS[0]].zones.includes(z)));
});

test('maneuver draws, moves within range and uses an action', () => {
  const room = mkRoom(), [p1] = pickBoth(room);
  const g = room.gs, f = g.fighters.find(x => x.owner === p1);
  const far = um._internals.reachable(g, f, 3).find(s => s !== f.space);
  um.action(room, me(p1), 'maneuver', { moves: [{ fighter: f.id, space: far }] });
  assert.strictEqual(f.space, far);
  assert.strictEqual(g.ps[p1].hand.length, 6);
  assert.strictEqual(g.actions, 1);
});

test('combat: attack minus defense; Counter-Attack hits back; Spidey-Tingle', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'shebulk', 'spiderdude');
  skipChuck(room);
  const g = room.gs, sb = g.fighters.find(x => x.owner === p1), sd = g.fighters.find(x => x.owner === p2);
  faceOff(room, sb.id, sd.id);
  give(room, p1, 'omega', 900); give(room, p2, 'counter', 901);
  um.action(room, me(p1), 'attack', { fighter: sb.id, target: sd.id, card: 900 });
  assert.strictEqual(um.view(room, p2).combat.att, null);      // face down
  assert.strictEqual(um.view(room, p2).combat.tingle, 5);      // Spidey-Tingle
  const hand = g.ps[p2].hand.length;
  um.action(room, me(p2), 'defend', { card: 901 });
  assert.strictEqual(sd.hp, 15 - 2);
  assert.strictEqual(sb.hp, 20 - 2);                          // value 5 ≥ 4
  assert.strictEqual(g.ps[p2].hand.length, hand - 1 - 2);     // Omega: 2 random discards
  assert.strictEqual(g.actions, 1);
});

test('Rings heal; Web Shooters cap damage; Feint cancels effects', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'docweird', 'spiderdude');
  const g = room.gs, dw = g.fighters.find(x => x.id === `${p1}:h`), sd = g.fighters.find(x => x.owner === p2);
  faceOff(room, dw.id, sd.id);
  give(room, p1, 'rings', 900); give(room, p2, 'tingling', 901);
  dw.hp = 10;
  um.action(room, me(p1), 'attack', { fighter: dw.id, target: sd.id, card: 900 });
  const hand = g.ps[p2].hand.length;
  um.action(room, me(p2), 'defend', { card: 901 });
  assert.strictEqual(sd.hp, 15 - 2);
  assert.strictEqual(dw.hp, 12);                              // Rings heals the damage dealt
  assert.strictEqual(g.ps[p2].hand.length, hand - 1 + 2);     // Tingling: opponent's value 4 → draw 2
  assert.strictEqual(g.pending.kind, 'pact');
  um.action(room, me(p1), 'choose', { yes: false });
  give(room, p1, 'bolts', 902); give(room, p2, 'webShooters', 903);
  g.ps[p1].deck.unshift({ id: 950, key: 'realDoctor', owner: p1 }, { id: 951, key: 'realDoctor', owner: p1 });
  um.action(room, me(p1), 'attack', { fighter: dw.id, target: sd.id, card: 902 });
  um.action(room, me(p2), 'defend', { card: 903 });
  um.action(room, me(p1), 'choose', { yes: true });            // blind boost +3 → 5 vs 3 = 2
  assert.strictEqual(sd.hp, 13 - 2);
});

test('Feint cancels Counter-Attack', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'docweird', 'spiderdude');
  const g = room.gs, wonk = g.fighters.find(x => x.id === `${p1}:s`), sd = g.fighters.find(x => x.owner === p2);
  faceOff(room, wonk.id, sd.id);
  give(room, p1, 'feint', 900); give(room, p2, 'counter', 901);
  um.action(room, me(p1), 'attack', { fighter: wonk.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', { card: 901 });
  assert.strictEqual(wonk.hp, 6);
  assert.strictEqual(sd.hp, 15);
});

test('Savage She-Bulk: spend an action for 9', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'shebulk', 'spiderdude');
  skipChuck(room);
  const g = room.gs, sb = g.fighters.find(x => x.owner === p1), sd = g.fighters.find(x => x.owner === p2);
  faceOff(room, sb.id, sd.id);
  give(room, p1, 'savage', 900);
  um.action(room, me(p1), 'attack', { fighter: sb.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(g.pending.kind, 'savage');
  um.action(room, me(p1), 'choose', { yes: true });
  assert.strictEqual(sd.hp, 15 - 9);
  assert.strictEqual(g.order[g.turn], p2);                    // both actions used
});

test('Seven Sneezes: blind boost twice, over 7 becomes 0', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'docweird', 'shebulk');
  const g = room.gs, dw = g.fighters.find(x => x.id === `${p1}:h`), sb = g.fighters.find(x => x.owner === p2);
  faceOff(room, dw.id, sb.id);
  give(room, p1, 'sevenSuns', 900);
  g.ps[p1].deck.unshift({ id: 950, key: 'eye', owner: p1 }, { id: 951, key: 'realDoctor', owner: p1 }); // boosts 2 + 3
  um.action(room, me(p1), 'attack', { fighter: dw.id, target: sb.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(g.pending.kind, 'blind');
  um.action(room, me(p1), 'choose', { yes: true });
  assert.strictEqual(um.view(room, p1).pending.value, 5);
  um.action(room, me(p1), 'choose', { yes: true });            // 3 + 2 + 3 = 8 > 7 → 0
  assert.strictEqual(sb.hp, 20);
});

test('Mists swap the attack card for the next usable one', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'shebulk', 'docweird');
  skipChuck(room);
  const g = room.gs, sb = g.fighters.find(x => x.owner === p1), dw = g.fighters.find(x => x.id === `${p2}:h`);
  faceOff(room, sb.id, dw.id);
  give(room, p1, 'omega', 900); give(room, p2, 'mists', 901);
  g.ps[p1].deck.unshift({ id: 950, key: 'jeopardy', owner: p1 }, { id: 951, key: 'cease', owner: p1 });
  um.action(room, me(p1), 'attack', { fighter: sb.id, target: dw.id, card: 900 });
  um.action(room, me(p2), 'defend', { card: 901 });
  // Cease and Desist (attacking → 4) replaced Omega
  assert.strictEqual(dw.hp, 14 - 2);
  assert.ok(g.ps[p1].discard.some(c => c.id === 900));
  assert.strictEqual(g.ps[p1].deck[g.ps[p1].deck.length - 1].id, 950);
});

test('Winds of Wa-Tomb: both fighters go to starting spaces', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'docweird', 'spiderdude');
  const g = room.gs, dw = g.fighters.find(x => x.id === `${p1}:h`), sd = g.fighters.find(x => x.owner === p2);
  faceOff(room, dw.id, sd.id);
  give(room, p1, 'winds', 900);
  um.action(room, me(p1), 'attack', { fighter: dw.id, target: sd.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.deepStrictEqual([g.pending.kind, g.pending.pid], ['place', p2]);
  um.action(room, me(p2), 'choose', { space: um.STARTS[3] });
  assert.deepStrictEqual([g.pending.kind, g.pending.pid], ['place', p1]);
  assert.ok(!g.pending.spaces.includes(um.STARTS[3]));
  um.action(room, me(p1), 'choose', { space: um.STARTS[2] });
  assert.strictEqual(dw.space, um.STARTS[3]);
  assert.strictEqual(sd.space, um.STARTS[2]);
  assert.strictEqual(g.pending.kind, 'pact');
});

test('Right in the Face stops drawing; exhaustion deals 2', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room, 'spiderdude', 'shebulk');
  const g = room.gs, sd = g.fighters.find(x => x.owner === p1), sb = g.fighters.find(x => x.owner === p2);
  faceOff(room, sd.id, sb.id);
  give(room, p1, 'inTheFace', 900); give(room, p2, 'defenseRests', 901);
  um.action(room, me(p1), 'attack', { fighter: sd.id, target: sb.id, card: 900 });
  const hand = g.ps[p2].hand.length;
  um.action(room, me(p2), 'defend', { card: 901 });
  assert.strictEqual(sb.hp, 18);
  assert.strictEqual(g.ps[p2].hand.length, hand - 1);          // no draw from The Defense Rests
  g.ps[p1].deck = [];
  um.action(room, me(p1), 'maneuver', {});
  assert.strictEqual(sd.hp, 13);
});

test('hand limit: discard down to 7 at the end of the turn', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room);
  const g = room.gs;
  for (let i = 0; i < 4; i++) g.ps[p1].hand.push(g.ps[p1].deck.shift());
  um.action(room, me(p1), 'maneuver', {});
  um.action(room, me(p1), 'maneuver', {});
  assert.deepStrictEqual([g.pending.kind, g.pending.count], ['discardDown', 4]);
  um.action(room, me(p1), 'choose', { cards: g.ps[p1].hand.slice(0, 4).map(c => c.id) });
  assert.strictEqual(g.ps[p1].hand.length, 7);
  assert.strictEqual(g.order[g.turn], p2);
});

test('defeating the opposing hero wins', () => {
  const room = mkRoom(), [p1, p2] = pickBoth(room);
  const g = room.gs, sd = g.fighters.find(x => x.owner === p1), sb = g.fighters.find(x => x.owner === p2);
  faceOff(room, sd.id, sb.id); sb.hp = 2;
  give(room, p1, 'swingKick', 900);
  um.action(room, me(p1), 'attack', { fighter: sd.id, target: sb.id, card: 900 });
  um.action(room, me(p2), 'defend', {});
  assert.strictEqual(g.phase, 'over');
  assert.strictEqual(g.winner, p1);
});

// ---------- random bots: every game must end, with no stuck states or broken rules ----------
function botStep(room) {
  const g = room.gs, pick = a => a[Math.floor(Math.random() * a.length)];
  const defOf = (pid, c) => um.HEROES[g.ps[pid].hero].deck.find(x => x.key === c.key);
  const usable = (f, d) => d.who === 'any' || (d.who === 'hero') === f.hero;
  if (g.phase === 'defend') {
    const pid = g.combat.def.pid, f = g.fighters.find(x => x.id === g.combat.defFighter);
    const ok = g.ps[pid].hand.filter(c => ['defense', 'versatile'].includes(defOf(pid, c).type) && usable(f, defOf(pid, c)));
    return um.action(room, me(pid), 'defend', ok.length && Math.random() < .7 ? { card: pick(ok).id } : {});
  }
  if (g.phase === 'pending') {
    const pe = g.pending, p = g.ps[pe.pid], ch = d => um.action(room, me(pe.pid), 'choose', d);
    switch (pe.kind) {
      case 'discardDown': return ch({ cards: p.hand.slice(0, pe.count).map(c => c.id) });
      case 'chuck': {
        const h = g.fighters.find(x => x.owner === pe.pid && x.hero);
        const t = g.fighters.find(x => x.hp > 0 && x.owner !== pe.pid && um.SPACES[x.space].zones.some(z => um.SPACES[h.space].zones.includes(z)));
        return ch(t && Math.random() < .6 ? { card: p.hand[0].id, target: t.id } : { skip: true });
      }
      case 'move': case 'place': return ch({ space: pick(pe.spaces) });
      case 'blind': case 'savage': case 'pact': return ch({ yes: Math.random() < .5 });
      case 'recycle': return ch(Math.random() < .5 ? { skip: true } : { card: pick(p.discard).id });
      case 'legalese': return ch({ option: pick(['draw', 'discard']) });
      case 'discard1': return ch({ card: pick(p.hand).id });
      case 'realDoctor': return ch({ card: pick(p.hand).id, target: pick(pe.targets) });
    }
  }
  const pid = g.order[g.turn], p = g.ps[pid], mine = g.fighters.filter(f => f.owner === pid && f.hp > 0);
  for (const f of mine) {
    const ts = um._internals.targets(g, f), atk = p.hand.filter(c => ['attack', 'versatile'].includes(defOf(pid, c).type) && usable(f, defOf(pid, c)));
    if (ts.length && atk.length && Math.random() < .8) return um.action(room, me(pid), 'attack', { fighter: f.id, target: pick(ts).id, card: pick(atk).id });
  }
  const items = mine.filter(f => g.items[f.space] && g.items[f.space].kind === 'scheme');
  if (items.length && Math.random() < .5) return um.action(room, me(pid), 'item', { fighter: items[0].id });
  const sch = p.hand.filter(c => defOf(pid, c).type === 'scheme');
  if (sch.length && Math.random() < .3) {
    const c = pick(sch), f = mine.find(x => usable(x, defOf(pid, c)));
    if (f) {
      const opts = um._internals.schemeSpaces(g, c.key, f);
      const err = um.action(room, me(pid), 'scheme', { card: c.id, fighter: f.id, space: opts ? pick(opts) : undefined });
      if (!err) return;
    }
  }
  const foe = g.fighters.find(x => x.owner !== pid && x.hero);
  const dist = (a, b) => Math.hypot(um.SPACES[a].x - um.SPACES[b].x, um.SPACES[a].y - um.SPACES[b].y);
  const moves = mine.map(f => ({ fighter: f.id, space: um._internals.reachable(g, f, um.HEROES[p.hero].move).sort((a, b) => dist(a, foe.space) - dist(b, foe.space))[0] }));
  return um.action(room, me(pid), 'maneuver', { moves });
}

test('300 random games always finish cleanly', () => {
  const heroes = Object.keys(um.HEROES);
  for (let n = 0; n < 300; n++) {
    const room = mkRoom(), a = heroes[n % 3], b = heroes[(n + 1 + (n % 2)) % 3];
    pickBoth(room, a, b);
    let steps = 0;
    while (room.gs.phase !== 'over' && steps++ < 4000) {
      const snap = () => JSON.stringify([room.gs.phase, room.gs.actions, room.gs.turnId, room.gs.pending && room.gs.pending.kind, room.gs.log.length]);
      const before = snap(), err = botStep(room);
      if (err && before === snap()) assert.fail(`stuck (${a} vs ${b}): ${err} in ${room.gs.phase} ${JSON.stringify(room.gs.pending)}`);
      um.view(room, room.gs.order[0]); um.view(room, room.gs.order[1]);
      for (const f of room.gs.fighters) assert.ok(f.hp >= 0 && f.hp <= f.maxHp, `${f.name} hp ${f.hp}`);
      const occ = room.gs.fighters.filter(f => f.hp > 0).map(f => f.space);
      assert.strictEqual(new Set(occ).size, occ.length, 'two fighters on one space');
      if (room.gs.phase === 'action') for (const id of room.gs.order) {
        const p = room.gs.ps[id], ids = [...p.deck, ...p.hand, ...p.discard].map(c => c.id);
        assert.strictEqual(ids.length, 30, `cards lost or duplicated (${a} vs ${b})`);
        assert.strictEqual(new Set(ids).size, 30, 'duplicate card');
      }
    }
    assert.strictEqual(room.gs.phase, 'over', `game ${n} (${a} vs ${b}) did not finish`);
  }
});
