// UNMATCHED: BRAINS & BRAWN (parody edition) — the rules of Unmatched by Restoration Games
// (rulebook in futureGame/Unmatched) with the real Brains and Brawn decks, stats and battlefield,
// under parody names: Spider-Dude, She-Bulk, Doctor Weird & Wonk.
// 2 players. Each turn: take 2 actions (maneuver, scheme, attack, or use a scheme item). Hand limit 7.
// Win by reducing the opposing hero to 0 health.

// ---------- battlefield: the "Sanctum Sanctorum" layout (spaces, lines, zones, starting spaces) ----------
// [label, x, y, zones]  on a 1450 x 940 board
const SP = [
  ['A1', 150, 140, 'blue'], ['A2', 340, 155, 'blue'], ['A3', 530, 140, 'blue'], ['A4', 730, 135, 'blue purple'],
  ['A5', 875, 245, 'purple tan'], ['A6', 1128, 150, 'purple'], ['A7', 1312, 160, 'purple'],
  ['B1', 168, 315, 'blue green'], ['B2', 338, 350, 'blue green'], ['B3', 495, 290, 'blue tan green'], ['B4', 705, 295, 'blue tan'],
  ['B5', 1102, 342, 'purple brown'], ['B6', 1285, 328, 'purple brown'],
  ['C1', 165, 540, 'green red'], ['C2', 330, 525, 'green red'], ['C3', 620, 480, 'tan'], ['C4', 862, 480, 'tan'], ['C5', 832, 655, 'tan brown stone'],
  ['D1', 160, 775, 'red'], ['D2', 320, 710, 'red'], ['D3', 440, 820, 'red'], ['D4', 630, 820, 'red'], ['D5', 860, 825, 'red stone'],
  ['D6', 493, 637, 'green tan red'], ['D7', 650, 660, 'tan red'],
  ['E1', 1106, 560, 'brown stone'], ['E2', 1325, 560, 'brown stone'], ['F1', 1137, 795, 'stone'], ['F2', 1318, 802, 'stone'],
];
const SPACES = SP.map(([label, x, y, z], id) => ({ id, label, x, y, zones: z.split(' ') }));
const L = Object.fromEntries(SPACES.map(s => [s.label, s.id]));
const EDGES = `A1-A2 A2-A3 A3-A4 A4-A5 A5-A6 A6-A7 A1-B1 A2-B1 A2-B3 B1-B2 B2-B3 A3-B3 A4-B4 B3-B4 B4-A5 A5-C4 A5-B5 A6-B5 A6-B6 A7-B6
  B5-B6 B5-E1 B6-E2 E1-E2 E1-F1 E2-F2 E2-F1 F1-F2 F1-D5 D5-D4 D5-C5 C5-C4 C3-C4 B3-C3 B4-C3 B4-C4 C3-D6 C3-D7 C5-D7 D6-D7
  D6-C2 D6-D3 D7-D4 D6-D4 D3-D4 D2-D3 D1-D2 D1-C2 C1-D1 C1-C2 C1-B1 C2-B2 C2-D2 E1-C5`.trim().split(/\s+/).map(e => e.split('-').map(l => L[l]));
const ADJ = SPACES.map(s => EDGES.filter(e => e.includes(s.id)).map(e => (e[0] === s.id ? e[1] : e[0])));
const STARTS = [L.A7, L.D2, L.E1, L.A1];                      // starting spaces 1–4
const ITEM_SPACES = [L.A2, L.A6, L.B3, L.C3, L.C5, L.F1];
const ITEMS = [
  { key: 'bagel', kind: 'scheme', name: 'The Daily Bagel', text: 'Draw 2 cards.' },
  { key: 'lawbook', kind: 'scheme', name: "Blank's Law Dictionary", text: 'This fighter recovers 3 health.' },
  { key: 'ring', kind: 'scheme', name: 'Astral-ish Ring', text: 'Draw 1 card. Gain 1 action.' },
  { key: 'axe', kind: 'combat', value: 2, name: 'Axe of Angry-ruumus', text: '+2 to your combat card.' },
  { key: 'fang', kind: 'combat', value: 1, name: 'Dragon Fang-ish', text: '+1 to your combat card.' },
  { key: 'brazier', kind: 'combat', value: 1, name: 'Brazier of Bom-Gallon', text: '+1 to your combat card.' },
];

// ---------- heroes and decks (the real Brains and Brawn cards, parody names) ----------
// type: attack | defense | versatile | scheme;  who: hero | sidekick | any
const HEROES = {
  spiderdude: {
    name: 'Spider-Dude', color: '#e2312f', hp: 15, move: 3, ranged: false,
    ability: 'Spidey-Tingle', abilityText: 'When an opponent attacks Spider-Dude, before you choose a defense card they must tell you the printed value of their attack card.',
    deck: [
      { key: 'swingKick', name: 'Swinging Kick', type: 'attack', value: 6, boost: 2, n: 3, text: 'AFTER COMBAT: Move the opposing fighter up to as many spaces as the combat damage dealt.' },
      { key: 'thwip', name: 'Thwip!', type: 'attack', value: 4, boost: 1, n: 3, text: 'AFTER COMBAT: If you won the combat, place Spider-Dude in any space in his zone.' },
      { key: 'disarm', name: 'Disarming Shot', type: 'attack', value: 4, boost: 3, n: 2, text: 'AFTER COMBAT: Draw a card for each combat damage dealt to the opposing fighter.' },
      { key: 'inTheFace', name: 'Right in the Face!', type: 'versatile', value: 4, boost: 2, n: 2, text: "IMMEDIATELY: Your opponent can't draw cards this turn." },
      { key: 'snark', name: 'Snark', type: 'versatile', value: 3, boost: 1, n: 2, text: 'AFTER COMBAT: If Spider-Dude is adjacent to the opposing fighter, draw 1 card.' },
      { key: 'wallCrawl', name: 'Wall Crawler', type: 'versatile', value: 3, boost: 1, n: 2, text: 'AFTER COMBAT: Place Spider-Dude in any space in his zone.' },
      { key: 'momentum', name: 'Momentous Shift', type: 'versatile', value: 3, boost: 2, n: 3, text: "DURING COMBAT: If Spider-Dude started this turn in a different space, this card's value is 5." },
      { key: 'tingling', name: 'Spidey-Tingle Tingling!', type: 'versatile', value: 2, boost: 1, n: 3, text: "AFTER COMBAT: If your opponent's card has a value of 4 or more, draw 2 cards." },
      { key: 'counter', name: 'Counter-Attack', type: 'defense', value: 3, boost: 1, n: 3, text: "AFTER COMBAT: If your opponent's card has a value of 4 or more, deal 2 damage to the opposing fighter." },
      { key: 'webShooters', name: 'Web Shooters', type: 'defense', value: 3, boost: 2, n: 3, text: "DURING COMBAT: Spider-Dude can't take more than 2 combat damage this combat." },
      { key: 'neighborhood', name: 'Friendly Neighborhood Spider-Dude', type: 'scheme', boost: 3, n: 2, text: 'Spider-Dude recovers 3 health. Place him in any space in his zone.' },
      { key: 'greatPower', name: 'With Great Power…', type: 'scheme', boost: 3, n: 2, text: "Spider-Dude's attacks this turn are +1 value. Draw 1 card. Gain 1 action." },
    ],
  },
  shebulk: {
    name: 'She-Bulk', color: '#5cb83a', hp: 20, move: 2, ranged: false,
    ability: 'Just Chuck Something', abilityText: 'At the start of your turn, you may discard a card to deal damage equal to its BOOST value to a fighter in your zone.',
    deck: [
      { key: 'omega', name: 'Omega-Level Threat', type: 'attack', value: 5, boost: 2, n: 2, text: 'AFTER COMBAT: If you dealt 2 or more combat damage, your opponent discards 2 random cards.' },
      { key: 'sensational', name: 'Sensational', type: 'attack', value: 4, boost: 2, n: 3, text: 'AFTER COMBAT: If you won the combat, you may shuffle a card from your discard pile into your deck.' },
      { key: 'savage', name: 'The Savage She-Bulk', type: 'attack', value: 3, boost: 3, n: 2, text: "DURING COMBAT: You may spend an additional action to make this card's value 9." },
      { key: 'greenEnergy', name: 'Green Energy', type: 'versatile', value: 4, boost: 1, n: 3, text: 'AFTER COMBAT: If you won the combat, deal 1 damage to each fighter adjacent to She-Bulk.' },
      { key: 'nerve', name: 'Nerve Cluster Strike', type: 'versatile', value: 3, boost: 1, n: 3, text: "IMMEDIATELY: If She-Bulk is adjacent to the opposing fighter, it can't leave its space this turn." },
      { key: 'legalese', name: 'Legalese', type: 'versatile', value: 2, boost: 1, n: 3, text: 'AFTER COMBAT: If you won, your opponent chooses: you both draw 1 card, or you both discard 1 card. If you lost, you choose.' },
      { key: 'cease', name: 'Cease and Desist', type: 'versatile', value: 1, boost: 2, n: 3, text: "IMMEDIATELY: Cancel all effects on your opponent's card. DURING COMBAT: If you are attacking, this card's value is 4." },
      { key: 'defenseRests', name: 'The Defense Rests', type: 'defense', value: 2, boost: 2, n: 2, text: 'AFTER COMBAT: Draw a card for each combat damage you took.' },
      { key: 'ladyJustice', name: 'Lady Justice', type: 'defense', value: 0, boost: 2, n: 3, text: "DURING COMBAT: Discard the top card of your opponent's deck. Add twice its BOOST value to this card." },
      { key: 'esq', name: 'Jen Walters-ish, Esq.', type: 'scheme', boost: 1, n: 2, text: 'Place She-Bulk in a starting space. Draw 1 card. Gain 1 action.' },
      { key: 'leap', name: 'Leap Toward', type: 'scheme', boost: 1, n: 2, text: 'Move She-Bulk up to 4 spaces, even through opposing fighters. Then, if she is adjacent to an opposing fighter, gain 1 action.' },
      { key: 'jeopardy', name: 'Double Jeopardy', type: 'scheme', boost: 2, n: 2, text: 'Draw 2 cards. She-Bulk recovers 2 health.' },
    ],
  },
  docweird: {
    name: 'Doctor Weird', color: '#2f8fc9', hp: 14, move: 2, ranged: true,
    sidekick: { name: 'Wonk', hp: 6, ranged: true },
    ability: 'Shady Pact', abilityText: 'After each combat, if Doctor Weird played a card, you may deal 1 damage to him. If you do, put that card on the bottom of your deck and draw 1 card.',
    deck: [
      { key: 'winds', name: 'Winds of Wa-Tomb', type: 'attack', value: 4, boost: 1, n: 3, who: 'hero', text: 'AFTER COMBAT: Your opponent places Doctor Weird in a starting space. Then place the opposing fighter in another starting space. Both players shuffle their decks.' },
      { key: 'rings', name: 'Rings of Raggedy-Dorr', type: 'attack', value: 4, boost: 1, n: 3, who: 'any', text: 'AFTER COMBAT: If you won, your fighter and each friendly fighter adjacent to them recover health equal to the combat damage dealt.' },
      { key: 'bolts', name: 'Bolts of Baltha-Whatever', type: 'attack', value: 2, boost: 3, n: 4, who: 'any', text: 'DURING COMBAT: You may BLIND BOOST this card. AFTER COMBAT: If you won the combat, gain 1 action.' },
      { key: 'sevenSuns', name: 'Seven Sneezes of Sinnabun', type: 'versatile', value: 3, boost: 2, n: 3, who: 'hero', text: "If this card's value is above 7, it is 0. DURING COMBAT: You may BLIND BOOST this card up to two times." },
      { key: 'feint', name: 'Feint', type: 'versatile', value: 2, boost: 1, n: 2, who: 'any', text: "IMMEDIATELY: Cancel all effects on your opponent's card." },
      { key: 'steadfast', name: 'Steadfast Disciple', type: 'versatile', value: 2, boost: 2, n: 3, who: 'sidekick', text: 'AFTER COMBAT: If Wonk is adjacent to the opposing fighter, deal 1 damage to it and draw 1 card.' },
      { key: 'cloak', name: 'Cape of Levi-Tea-Tion', type: 'versatile', value: 2, boost: 1, n: 2, who: 'hero', text: "DURING COMBAT: If Doctor Weird is adjacent to the opposing fighter, ignore the value of your opponent's card." },
      { key: 'kamarTaj', name: 'Master of Kamar-Tea', type: 'versatile', value: 2, boost: 2, n: 3, who: 'any', text: "DURING COMBAT: If Doctor Weird and Wonk are adjacent, this card's value is 4." },
      { key: 'mists', name: 'Mists of Munno-Poor', type: 'defense', value: 2, boost: 2, n: 3, who: 'hero', text: "IMMEDIATELY: Discard your opponent's card. They reveal cards from their deck until they reveal an attack or versatile card they can use, and play it instead. The rest go to the bottom of their deck." },
      { key: 'eye', name: 'Eye of Ag-a-Lotto', type: 'scheme', boost: 2, n: 2, who: 'hero', text: 'Shuffle your hand into your deck. Draw 5 cards. Gain 1 action.' },
      { key: 'realDoctor', name: "No, Really, I'm a Doctor", type: 'scheme', boost: 3, n: 2, who: 'hero', text: 'Put a card from your hand on top of your deck. Doctor Weird or an adjacent friendly fighter recovers health equal to its BOOST value.' },
    ],
  },
};
for (const h of Object.values(HEROES)) for (const c of h.deck) c.who = c.who || 'hero';

const CONFIG = { ACTIONS: 2, HAND: 5, HAND_LIMIT: 7, EXHAUST_DAMAGE: 2 };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 80) gs.log.shift(); }

// ---------- helpers ----------
const cardDef = (gs, c) => HEROES[gs.ps[c.owner].hero].deck.find(d => d.key === c.key);
const fighter = (gs, id) => gs.fighters.find(f => f.id === id && f.hp > 0);
const fightersOf = (gs, pid) => gs.fighters.filter(f => f.owner === pid && f.hp > 0);
const heroOf = (gs, pid) => gs.fighters.find(f => f.owner === pid && f.hero);
const sidekickOf = (gs, pid) => gs.fighters.find(f => f.owner === pid && !f.hero && f.hp > 0);
const occupant = (gs, space) => gs.fighters.find(f => f.hp > 0 && f.space === space);
const adjacent = (a, b) => ADJ[a].includes(b);
const sameZone = (a, b) => SPACES[a].zones.some(z => SPACES[b].zones.includes(z));
const other = (gs, pid) => gs.order.find(id => id !== pid);
const canUse = (f, def) => def.who === 'any' || (def.who === 'hero' ? f.hero : !f.hero);
const pinned = (gs, f) => gs.pinned.includes(f.id);

// Spaces a fighter can end on: through friendly fighters (and opposing ones if `through`), ending on an empty space
function reachable(gs, f, steps, through = false) {
  if (pinned(gs, f)) return [f.space];
  const seen = new Map([[f.space, 0]]), q = [f.space];
  while (q.length) {
    const s = q.shift(), d = seen.get(s);
    if (d >= steps) continue;
    for (const n of ADJ[s]) {
      if (seen.has(n)) continue;
      const o = occupant(gs, n);
      if (o && o.owner !== f.owner && !through) continue;
      seen.set(n, d + 1); q.push(n);
    }
  }
  return [...seen.keys()].filter(s => s === f.space || !occupant(gs, s));
}
const zoneSpaces = (gs, f) => pinned(gs, f) ? [f.space] : SPACES.filter(s => sameZone(s.id, f.space) && (s.id === f.space || !occupant(gs, s.id))).map(s => s.id);
const freeStarts = (gs, f) => STARTS.filter(s => s === f.space || !occupant(gs, s));

function damage(gs, f, n, why) {
  if (!f || f.hp <= 0 || n <= 0 || gs.phase === 'over') return;
  f.hp = Math.max(0, f.hp - n);
  log(gs, `💥 ${f.name} takes ${n} damage${why ? ` (${why})` : ''}.`);
  if (f.hp === 0) {
    log(gs, `☠️ ${f.name} is defeated!`);
    if (f.hero) { gs.phase = 'over'; gs.pending = null; gs.winner = other(gs, f.owner); log(gs, `🏆 ${gs.ps[gs.winner].name} wins!`); }
  }
}
function heal(gs, f, n) {
  if (!f || f.hp <= 0 || n <= 0) return;
  const before = f.hp;
  f.hp = Math.min(f.maxHp, f.hp + n);
  if (f.hp > before) log(gs, `💚 ${f.name} recovers ${f.hp - before} health.`);
}
function draw(gs, pid, n = 1) {
  const p = gs.ps[pid];
  if (n > 0 && gs.noDraw.includes(pid)) { log(gs, `🚫 ${p.name} can't draw cards this turn.`); return; }
  for (let i = 0; i < n && gs.phase !== 'over'; i++) {
    if (!p.deck.length) {
      log(gs, `😵 ${p.name}'s deck is empty: their fighters are exhausted!`);
      for (const f of fightersOf(gs, pid)) damage(gs, f, CONFIG.EXHAUST_DAMAGE, 'exhausted');
      continue;
    }
    p.hand.push(p.deck.shift());
  }
}
function discardRandom(gs, pid, n) {
  const p = gs.ps[pid], k = Math.min(n, p.hand.length);
  for (let i = 0; i < k; i++) p.discard.push(p.hand.splice(Math.floor(Math.random() * p.hand.length), 1)[0]);
  if (k) log(gs, `🗑️ ${p.name} discards ${k} random card${k > 1 ? 's' : ''}.`);
}
// BLIND BOOST: reveal the top card, add its boost, discard it (0 if the deck is empty; not a draw)
function blindBoost(gs, pid) {
  const p = gs.ps[pid];
  if (!p.deck.length) { log(gs, '🔮 Blind boost: the deck is empty (+0).'); return 0; }
  const c = p.deck.shift(), d = cardDef(gs, c);
  p.discard.push(c);
  log(gs, `🔮 Blind boost: ${d.name} adds ${d.boost}.`);
  return d.boost;
}

// ---------- card effects ----------
// ctx = { gs, pid, opp, me (my fighter), them (opposing fighter), mine/theirs (combat sides), won, dmg, dmgTaken }
// `during` may return a question for the card's owner; `after` may return follow-up steps:
// { run: fn } or a choice { kind, ... } for its pid (defaults to the card's owner).
const placeStep = (f, spaces) => ({ kind: 'place', fighter: f.id, spaces });
const FX = {
  swingKick: { after: c => c.dmg > 0 && c.them.hp > 0 ? [{ kind: 'move', fighter: c.them.id, spaces: () => reachable(c.gs, c.them, c.dmg), optional: true }] : [] },
  thwip: { after: c => c.won ? [placeStep(c.me, () => zoneSpaces(c.gs, c.me))] : [] },
  disarm: { after: c => { draw(c.gs, c.pid, c.dmg); } },
  inTheFace: { immediately: c => { c.gs.noDraw.push(c.opp); log(c.gs, '👊 Right in the face! No drawing this turn.'); } },
  snark: { after: c => { if (c.me.hp > 0 && adjacent(c.me.space, c.them.space)) draw(c.gs, c.pid, 1); } },
  wallCrawl: { after: c => [placeStep(c.me, () => zoneSpaces(c.gs, c.me))] },
  momentum: { during: c => { if (c.gs.startSpace[c.me.id] !== c.me.space) c.mine.value = 5; } },
  tingling: { after: c => { if (c.theirs.final >= 4) draw(c.gs, c.pid, 2); } },
  counter: { after: c => { if (c.theirs.final >= 4) damage(c.gs, c.them, 2, 'Counter-Attack'); } },
  webShooters: { during: c => { c.mine.cap = 2; } },
  omega: { after: c => { if (c.dmg >= 2) discardRandom(c.gs, c.opp, 2); } },
  sensational: { after: c => c.won ? [{ kind: 'recycle' }] : [] },
  savage: { during: c => {
    if (!c.mine.attacker || c.mine.asked || c.gs.actions < 2) return null;
    c.mine.asked = true;
    return { kind: 'savage' };
  } },
  greenEnergy: { after: c => { if (c.won) for (const f of c.gs.fighters.filter(f => f.hp > 0 && adjacent(f.space, c.me.space))) damage(c.gs, f, 1, 'Green Energy'); } },
  nerve: { immediately: c => { if (adjacent(c.me.space, c.them.space)) { c.gs.pinned.push(c.them.id); log(c.gs, `🫳 ${c.them.name} is pinned in place!`); } } },
  legalese: { after: c => [{ kind: 'legalese', pid: c.won ? c.opp : c.pid }] },
  cease: { immediately: c => { c.theirs.cancelled = true; log(c.gs, "✋ Cease and Desist cancels the other card's effects."); }, during: c => { if (c.mine.attacker) c.mine.value = 4; } },
  defenseRests: { after: c => { draw(c.gs, c.pid, c.dmgTaken); } },
  ladyJustice: { during: c => {
    const p = c.gs.ps[c.opp];
    if (!p.deck.length) return;
    const top = p.deck.shift(), b = cardDef(c.gs, top).boost;
    p.discard.push(top);
    c.mine.value += 2 * b;
    log(c.gs, `⚖️ Lady Justice discards ${cardDef(c.gs, top).name}: +${2 * b}.`);
  } },
  winds: { after: c => c.them.hp > 0 && c.me.hp > 0 ? [
    { kind: 'place', pid: c.opp, fighter: c.me.id, spaces: () => freeStarts(c.gs, c.me), why: 'winds1' },
    { kind: 'place', fighter: c.them.id, spaces: () => STARTS.filter(s => (s === c.them.space || !occupant(c.gs, s)) && s !== c.me.space), why: 'winds2' },
    { run: () => { for (const id of c.gs.order) shuffle(c.gs.ps[id].deck); log(c.gs, '🌪️ Both players shuffle their decks.'); } },
  ] : [] },
  rings: { after: c => { if (c.won) for (const f of [c.me, ...fightersOf(c.gs, c.pid).filter(f => f !== c.me && adjacent(f.space, c.me.space))]) heal(c.gs, f, c.dmg); } },
  bolts: {
    during: c => { if (c.mine.blindLeft === undefined) c.mine.blindLeft = 1; return c.mine.blindLeft > 0 && c.gs.ps[c.pid].deck.length ? { kind: 'blind' } : null; },
    after: c => { if (c.won && c.mine.attacker) { c.gs.actions += 1; log(c.gs, '⚡ Bolts: +1 action!'); } },
  },
  sevenSuns: { during: c => {
    if (c.mine.blindLeft === undefined) c.mine.blindLeft = 2;
    if (c.mine.blindLeft > 0 && c.gs.ps[c.pid].deck.length) return { kind: 'blind' };
    if (c.mine.value > 7) { c.mine.value = 0; log(c.gs, '🤧 Too many sneezes! The value is above 7, so it is 0.'); }
    return null;
  } },
  feint: { immediately: c => { c.theirs.cancelled = true; log(c.gs, "🌀 Feint cancels the other card's effects."); } },
  steadfast: { after: c => { if (c.me.hp > 0 && c.them.hp > 0 && adjacent(c.me.space, c.them.space)) { damage(c.gs, c.them, 1, 'Steadfast Disciple'); draw(c.gs, c.pid, 1); } } },
  cloak: { during: c => { if (adjacent(c.me.space, c.them.space)) { c.theirs.ignored = true; log(c.gs, "🧣 The cape ignores the other card's value."); } } },
  kamarTaj: { during: c => { const h = heroOf(c.gs, c.pid), w = sidekickOf(c.gs, c.pid); if (h.hp > 0 && w && adjacent(h.space, w.space)) c.mine.value = 4; } },
  mists: { immediately: c => {
    const opp = c.gs.ps[c.opp], old = c.theirs.card;
    if (!old) return;
    opp.discard.push(old);
    const revealed = [];
    let found = null;
    while (opp.deck.length) {
      const x = opp.deck.shift(), d = cardDef(c.gs, x);
      if ((d.type === 'attack' || d.type === 'versatile') && canUse(c.them, d)) { found = x; break; }
      revealed.push(x);
    }
    opp.deck.push(...shuffle(revealed));
    c.theirs.card = found; c.theirs.def = found ? cardDef(c.gs, found) : null; c.theirs.value = found ? c.theirs.def.value : 0;
    log(c.gs, `🌫️ The mists swap the attack for ${found ? c.theirs.def.name : 'nothing at all'}!`);
  } },
};
// Schemes: `space` lists where the fighter may go (chosen when the card is played); run may return a question
const SCHEMES = {
  neighborhood: { space: (gs, f) => zoneSpaces(gs, f), run: (gs, pid, f, d) => { heal(gs, f, 3); f.space = d.space; } },
  greatPower: { run: (gs, pid) => { gs.attackBonus += 1; draw(gs, pid, 1); gs.actions += 1; } },
  esq: { space: (gs, f) => pinned(gs, f) ? [f.space] : freeStarts(gs, f), run: (gs, pid, f, d) => { f.space = d.space; draw(gs, pid, 1); gs.actions += 1; } },
  leap: { space: (gs, f) => reachable(gs, f, 4, true), run: (gs, pid, f, d) => {
    f.space = d.space;
    if (fightersOf(gs, other(gs, pid)).some(o => adjacent(o.space, f.space))) { gs.actions += 1; log(gs, '⚡ She-Bulk lands next to a foe: +1 action!'); }
  } },
  jeopardy: { run: (gs, pid, f) => { draw(gs, pid, 2); heal(gs, f, 2); } },
  eye: { run: (gs, pid) => { const p = gs.ps[pid]; p.deck.push(...p.hand); p.hand = []; shuffle(p.deck); draw(gs, pid, 5); gs.actions += 1; } },
  realDoctor: { run: (gs, pid, f) => {
    if (!gs.ps[pid].hand.length) return null;
    return { kind: 'realDoctor', targets: [f, ...fightersOf(gs, pid).filter(x => x !== f && adjacent(x.space, f.space))].map(x => x.id) };
  } },
};

// ---------- turn flow ----------
function setup(room) {
  const gs = room.gs;
  gs.fighters = [];
  gs.order.forEach((pid, i) => {
    const p = gs.ps[pid], h = HEROES[p.hero];
    p.deck = shuffle(h.deck.flatMap(d => Array.from({ length: d.n }, () => ({ id: ++gs.cid, key: d.key, owner: pid }))));
    p.hand = []; p.discard = [];
    const hero = { id: `${pid}:h`, owner: pid, hero: true, name: h.name, hp: h.hp, maxHp: h.hp, space: STARTS[i], ranged: h.ranged, color: h.color, key: p.hero };
    gs.fighters.push(hero);
    if (h.sidekick) {
      // the sidekick starts in another space of the hero's zone (the closest free one)
      const d = s => Math.hypot(s.x - SPACES[hero.space].x, s.y - SPACES[hero.space].y);
      const spot = SPACES.filter(s => s.id !== hero.space && !STARTS.includes(s.id) && sameZone(s.id, hero.space)).sort((a, b) => d(a) - d(b))[0];
      gs.fighters.push({ id: `${pid}:s`, owner: pid, hero: false, name: h.sidekick.name, hp: h.sidekick.hp, maxHp: h.sidekick.hp, space: spot.id, ranged: h.sidekick.ranged, color: h.color, key: p.hero + '-sk' });
    }
    for (let k = 0; k < CONFIG.HAND; k++) draw(gs, pid);
  });
  gs.items = Object.fromEntries(shuffle(ITEMS.slice()).map((it, i) => [ITEM_SPACES[i], it]));
  gs.turn = 0;
  log(gs, `⚔️ ${gs.order.map(id => `${gs.ps[id].name} (${HEROES[gs.ps[id].hero].name})`).join(' vs ')}. Fight!`);
  startTurn(gs);
}

function startTurn(gs) {
  const pid = gs.order[gs.turn];
  gs.actions = CONFIG.ACTIONS;
  gs.attackBonus = 0;
  gs.pinned = [];
  gs.noDraw = [];
  gs.startSpace = Object.fromEntries(gs.fighters.map(f => [f.id, f.space]));
  gs.turnId += 1;
  gs.combat = null;
  gs.pending = null;
  log(gs, `▶️ ${gs.ps[pid].name}'s turn.`);
  // She-Bulk's ability happens before the first action
  const h = heroOf(gs, pid);
  if (gs.ps[pid].hero === 'shebulk' && gs.ps[pid].hand.length && gs.fighters.some(f => f.hp > 0 && f !== h && sameZone(f.space, h.space))) {
    gs.phase = 'pending'; gs.pending = { kind: 'chuck', pid };
  } else gs.phase = 'action';
}

function endAction(gs) {
  if (gs.phase === 'over') return;
  gs.actions -= 1;
  gs.combat = null;
  gs.pending = null;
  if (gs.actions > 0) { gs.phase = 'action'; return; }
  const pid = gs.order[gs.turn], p = gs.ps[pid];
  if (p.hand.length > CONFIG.HAND_LIMIT) { gs.phase = 'pending'; gs.pending = { kind: 'discardDown', pid, count: p.hand.length - CONFIG.HAND_LIMIT }; return; }
  nextTurn(gs);
}
function nextTurn(gs) {
  gs.turn = (gs.turn + 1) % gs.order.length;
  startTurn(gs);
}

// Attack targets for a fighter: adjacent opponents, or anyone in the same zone for ranged fighters
function targets(gs, f) {
  return fightersOf(gs, other(gs, f.owner)).filter(o => adjacent(f.space, o.space) || (f.ranged && sameZone(f.space, o.space)));
}

// What a card in hand can do right now: which fighters may play it, at whom (attacks) or where (schemes)
function playOptions(gs, pid, c) {
  const def = cardDef(gs, c), out = [];
  for (const f of fightersOf(gs, pid)) {
    if (!canUse(f, def)) continue;
    if (def.type === 'scheme') { const sc = SCHEMES[c.key]; out.push({ id: f.id, spaces: sc.space ? sc.space(gs, f) : null }); }
    else if (def.type !== 'defense') { const t = targets(gs, f).map(o => o.id); if (t.length) out.push({ id: f.id, targets: t }); }
  }
  return out;
}

// ---------- combat: reveal → immediately → during (may pause) → damage → after (may pause) → cleanup ----------
function ctxFor(gs, side) {
  const cb = gs.combat, att = side === cb.att;
  const me = gs.fighters.find(f => f.id === cb.attFighter), them = gs.fighters.find(f => f.id === cb.defFighter);
  return { gs, pid: side.pid, opp: (att ? cb.def : cb.att).pid, me: att ? me : them, them: att ? them : me, mine: side, theirs: att ? cb.def : cb.att };
}
function runFx(gs, side, step, extra = {}) {
  if (!side.card || side.cancelled) return null;
  const fx = FX[side.card.key];
  return fx && fx[step] ? fx[step]({ ...ctxFor(gs, side), ...extra }) : null;
}
const asking = cb => (cb.step === 0 ? cb.def : cb.att);   // the side whose DURING effect is waiting on a choice

function resolveCombat(gs) {
  const cb = gs.combat, { att, def } = cb;
  if (cb.stage === 'reveal') {
    att.attacker = true;
    for (const side of [att, def]) { side.def = side.card ? cardDef(gs, side.card) : null; side.value = side.def ? side.def.value : 0; }
    cb.revealed = true;
    log(gs, `🃏 Reveal: ${att.def.name} (${att.def.value})${def.def ? ` vs ${def.def.name} (${def.def.value})` : ' vs no defense'}.`);
    // the defender's effects resolve first
    runFx(gs, def, 'immediately'); runFx(gs, att, 'immediately');
    cb.stage = 'during'; cb.step = 0;
  }
  if (cb.stage === 'during') {
    while (cb.step < 2) {
      const side = asking(cb), ask = runFx(gs, side, 'during');
      if (ask) { gs.phase = 'pending'; gs.pending = { ...ask, pid: side.pid, inCombat: true, value: side.value }; return; }
      cb.step++;
    }
    cb.stage = 'damage';
  }
  if (cb.stage === 'damage') {
    const me = gs.fighters.find(f => f.id === cb.attFighter), them = gs.fighters.find(f => f.id === cb.defFighter);
    for (const side of [att, def]) if (side.item && side.card) side.value += side.item.value;
    if (att.card && me.hero && gs.attackBonus) att.value += gs.attackBonus;
    att.final = att.card && !att.ignored ? att.value : 0;
    def.final = def.card && !def.ignored ? def.value : 0;
    let dmg = Math.max(0, att.final - def.final);
    if (def.cap != null) dmg = Math.min(dmg, def.cap);
    cb.result = { attValue: att.final, defValue: def.card ? def.final : null, dmg, attKey: att.card ? att.card.key : null, defKey: def.card ? def.card.key : null };
    gs.phase = 'combat';
    damage(gs, them, dmg, 'combat');
    // after combat: defender first, then Doctor Weird's Shady Pact once everything else is done
    const queue = [];
    if (gs.phase !== 'over') {
      for (const side of [def, att]) {
        const won = side === att ? dmg > 0 : dmg === 0;
        const steps = runFx(gs, side, 'after', { won, dmg: side === att ? dmg : 0, dmgTaken: side === def ? dmg : 0 });
        if (Array.isArray(steps)) for (const s of steps) queue.push({ pid: side.pid, ...s });
      }
      for (const side of [def, att]) {
        const f = side === att ? me : them;
        if (side.card && f.hero && f.key === 'docweird') queue.push({ kind: 'pact', pid: side.pid, card: side.card.id });
      }
    }
    cb.after = queue;
    cb.stage = 'after';
  }
  return nextAfter(gs);
}

// Work through queued after-combat steps, pausing for choices
function nextAfter(gs) {
  const cb = gs.combat;
  while (gs.phase !== 'over' && cb.after.length) {
    const c = cb.after.shift();
    if (c.run) { c.run(); continue; }
    if (c.fighter) {
      const f = fighter(gs, c.fighter);
      if (!f || pinned(gs, f)) continue;
      if (typeof c.spaces === 'function') c.spaces = c.spaces();
      c.spaces = c.spaces.filter(s => s === f.space || !occupant(gs, s));
      if (!c.spaces.length || (c.spaces.length === 1 && c.spaces[0] === f.space)) continue;
    }
    if (c.kind === 'recycle' && !gs.ps[c.pid].discard.length) continue;
    if (c.kind === 'discard1' && !gs.ps[c.pid].hand.length) continue;
    if (c.kind === 'pact' && heroOf(gs, c.pid).hp <= 1) continue;
    gs.phase = 'pending';
    gs.pending = c;
    return;
  }
  finishCombat(gs);
}
function finishCombat(gs) {
  const cb = gs.combat;
  for (const side of [cb.att, cb.def]) {
    if (!side.card || cb.kept.includes(side.card.id)) continue;
    gs.ps[side.card.owner].discard.push(side.card);
  }
  gs.lastCombat = { id: ++gs.eventId, ...cb.result, attacker: cb.att.pid, defender: cb.def.pid, attFighter: cb.attFighter, defFighter: cb.defFighter };
  gs.pending = null;
  if (gs.phase === 'over') return;
  endAction(gs);
}

// ---------- public interface ----------
module.exports = {
  id: 'unmatched',
  name: 'Unmatched: Brains & Brawn',
  min: 2,
  max: 2,
  HEROES, SPACES, ADJ, STARTS, ITEMS, CONFIG,
  _internals: { reachable, targets, schemeSpaces: (gs, key, f) => SCHEMES[key].space ? SCHEMES[key].space(gs, f) : null },

  start(room) {
    const order = shuffle(room.players.map(p => p.id));
    const ps = {};
    for (const p of room.players) ps[p.id] = { name: p.name, hero: null, deck: [], hand: [], discard: [] };
    room.gs = { order, ps, phase: 'pick', fighters: [], items: {}, turn: 0, turnId: 0, actions: 0, attackBonus: 0, pinned: [], noDraw: [], startSpace: {},
      combat: null, pending: null, cid: 0, eventId: 0, lastCombat: null, lastScheme: null, winner: null, log: [] };
    log(room.gs, `🎭 Choose your heroes! ${ps[order[0]].name} picks first.`);
  },

  action(room, me, type, d = {}) {
    const gs = room.gs, pid = me.id, p = gs.ps[pid];
    if (!p) return 'You are not in this duel.';
    if (type === 'restart') {
      if (pid !== room.hostId) return 'Only the host can restart.';
      if (gs.phase !== 'over') return 'The duel is still going.';
      return module.exports.start(room);
    }
    if (gs.phase === 'over') return 'The duel is over.';

    if (type === 'pick') {
      if (gs.phase !== 'pick') return 'Heroes are already chosen.';
      const next = gs.order.find(id => !gs.ps[id].hero);
      if (next !== pid) return 'Wait for your turn to pick.';
      if (!HEROES[d.hero]) return 'Unknown hero.';
      if (Object.values(gs.ps).some(x => x.hero === d.hero)) return 'That hero is taken.';
      p.hero = d.hero;
      log(gs, `🎭 ${p.name} picks ${HEROES[d.hero].name}.`);
      if (gs.order.every(id => gs.ps[id].hero)) setup(room);
      return;
    }

    // the defender answers an attack
    if (type === 'defend') {
      const cb = gs.combat;
      if (gs.phase !== 'defend' || !cb || cb.def.pid !== pid) return 'Nothing to defend.';
      const df = fighter(gs, cb.defFighter);
      let card = null;
      if (d.card != null) {
        card = p.hand.find(c => c.id === +d.card);
        const def = card && cardDef(gs, card);
        if (!card || !['defense', 'versatile'].includes(def.type)) return 'Pick a defense or versatile card.';
        if (!canUse(df, def)) return `${df.name} can't use that card.`;
        p.hand = p.hand.filter(c => c !== card);
      }
      cb.def.card = card;
      const it = gs.items[df.space];
      if (card && it && it.kind === 'combat' && d.item !== false) { cb.def.item = it; delete gs.items[df.space]; }
      cb.stage = 'reveal';
      gs.phase = 'combat';
      return resolveCombat(gs);
    }

    // choices from effects and abilities
    if (type === 'choose') {
      const pe = gs.pending;
      if (gs.phase !== 'pending' || !pe || pe.pid !== pid) return 'Nothing to choose.';
      const resumeAfter = () => { gs.pending = null; gs.phase = 'combat'; return nextAfter(gs); };
      switch (pe.kind) {
        case 'chuck': {
          if (d.skip) { gs.pending = null; gs.phase = 'action'; return; }
          const card = p.hand.find(c => c.id === +d.card), target = fighter(gs, d.target), h = heroOf(gs, pid);
          if (!card || !target || target === h || !sameZone(target.space, h.space)) return "Pick a card and a fighter in She-Bulk's zone.";
          gs.pending = null; gs.phase = 'action';
          p.hand = p.hand.filter(c => c !== card); p.discard.push(card);
          log(gs, `🪨 She-Bulk chucks ${cardDef(gs, card).name}!`);
          damage(gs, target, cardDef(gs, card).boost, 'Just Chuck Something');
          return;
        }
        case 'discardDown': {
          const ids = (d.cards || []).map(Number);
          if (ids.length !== pe.count || new Set(ids).size !== ids.length || !ids.every(id => p.hand.some(c => c.id === id))) return `Discard exactly ${pe.count} card${pe.count > 1 ? 's' : ''}.`;
          for (const id of ids) { const c = p.hand.find(x => x.id === id); p.hand = p.hand.filter(x => x !== c); p.discard.push(c); }
          gs.pending = null;
          return nextTurn(gs);
        }
        case 'blind': case 'savage': {
          const side = asking(gs.combat);
          if (pe.kind === 'blind') {
            if (d.yes) { side.value += blindBoost(gs, pid); side.blindLeft -= 1; } else side.blindLeft = 0;
          } else if (d.yes && gs.actions > 1) { gs.actions -= 1; side.value = 9; log(gs, '💢 She-Bulk spends an extra action: SAVAGE! The value is 9.'); }
          gs.pending = null; gs.phase = 'combat';
          return resolveCombat(gs);
        }
        case 'move': case 'place': {
          const f = fighter(gs, pe.fighter);
          if (!(d.skip && pe.optional)) {
            if (!pe.spaces.includes(+d.space)) return 'Pick a highlighted space.';
            if (f && f.space !== +d.space) { f.space = +d.space; log(gs, `🏃 ${f.name} ${pe.kind === 'place' ? 'is placed' : 'moves'}.`); }
          }
          return resumeAfter();
        }
        case 'recycle': {
          if (!d.skip) {
            const c = p.discard.find(x => x.id === +d.card);
            if (!c) return 'Pick a card from your discard pile.';
            p.discard = p.discard.filter(x => x !== c); p.deck.push(c); shuffle(p.deck);
            log(gs, `♻️ ${p.name} shuffles ${cardDef(gs, c).name} back into their deck.`);
          }
          return resumeAfter();
        }
        case 'legalese': {
          if (d.option !== 'draw' && d.option !== 'discard') return 'Choose draw or discard.';
          log(gs, `📜 Legalese: ${p.name} chooses that both players ${d.option} a card.`);
          const pids = [gs.order[gs.turn], other(gs, gs.order[gs.turn])];
          if (d.option === 'draw') { for (const id of pids) draw(gs, id, 1); }
          else gs.combat.after.unshift(...pids.map(id => ({ kind: 'discard1', pid: id })));
          return resumeAfter();
        }
        case 'discard1': {
          const c = p.hand.find(x => x.id === +d.card);
          if (!c) return 'Pick a card to discard.';
          p.hand = p.hand.filter(x => x !== c); p.discard.push(c);
          return resumeAfter();
        }
        case 'pact': {
          if (d.yes) {
            const cb = gs.combat, h = heroOf(gs, pid);
            const side = [cb.att, cb.def].find(s => s.card && s.card.id === pe.card);
            damage(gs, h, 1, 'Shady Pact');
            if (gs.phase !== 'over' && side) { cb.kept.push(side.card.id); p.deck.push(side.card); log(gs, '🤝 Doctor Weird makes a Shady Pact and keeps his card.'); draw(gs, pid, 1); }
          }
          return resumeAfter();
        }
        case 'realDoctor': {
          const c = p.hand.find(x => x.id === +d.card);
          if (!c || !pe.targets.includes(d.target)) return 'Pick a card and who to heal.';
          p.hand = p.hand.filter(x => x !== c); p.deck.unshift(c);
          log(gs, `🩺 ${p.name} puts ${cardDef(gs, c).name} on top of their deck.`);
          heal(gs, fighter(gs, d.target), cardDef(gs, c).boost);
          return endAction(gs);
        }
      }
      return 'Nothing to choose.';
    }

    if (gs.order[gs.turn] !== pid) return "It's not your turn.";
    if (gs.phase !== 'action') return 'Finish what you are doing first.';

    if (type === 'maneuver') {
      // { boost: cardId|null, moves: [{ fighter, space }] } — draw first, then move each fighter in order
      draw(gs, pid, 1);
      if (gs.phase === 'over') return;
      let move = HEROES[p.hero].move;
      if (d.boost != null) {
        const c = p.hand.find(x => x.id === +d.boost);
        if (c) { p.hand = p.hand.filter(x => x !== c); p.discard.push(c); move += cardDef(gs, c).boost; log(gs, `🚀 ${p.name} boosts movement by ${cardDef(gs, c).boost}.`); }
      }
      const done = new Set();
      for (const m of d.moves || []) {
        const f = fighter(gs, m.fighter);
        if (!f || f.owner !== pid || done.has(f.id)) continue;
        if (!reachable(gs, f, move).includes(+m.space)) continue;
        f.space = +m.space; done.add(f.id);
      }
      log(gs, `🧭 ${p.name} maneuvers.`);
      return endAction(gs);
    }

    if (type === 'scheme') {
      const card = p.hand.find(c => c.id === +d.card), f = fighter(gs, d.fighter);
      const def = card && cardDef(gs, card);
      if (!card || def.type !== 'scheme') return 'Pick a scheme card.';
      if (!f || f.owner !== pid || !canUse(f, def)) return "That fighter can't play this card.";
      const sc = SCHEMES[card.key];
      if (sc.space && !sc.space(gs, f).includes(+d.space)) return 'Pick a highlighted space.';
      p.hand = p.hand.filter(c => c !== card);
      log(gs, `📜 ${p.name} plays ${def.name}.`);
      gs.lastScheme = { id: ++gs.eventId, key: card.key, pid };
      p.discard.push(card);
      const ask = sc.run(gs, pid, f, { space: +d.space });
      if (gs.phase === 'over') return;
      if (ask) { gs.phase = 'pending'; gs.pending = { ...ask, pid }; return; }
      return endAction(gs);
    }

    if (type === 'item') {
      const f = fighter(gs, d.fighter), it = f && gs.items[f.space];
      if (!f || f.owner !== pid || !it || it.kind !== 'scheme') return 'No scheme item here.';
      delete gs.items[f.space];
      log(gs, `🎁 ${f.name} uses ${it.name}.`);
      if (it.key === 'bagel') draw(gs, pid, 2);
      if (it.key === 'lawbook') heal(gs, f, 3);
      if (it.key === 'ring') { draw(gs, pid, 1); gs.actions += 1; }
      return endAction(gs);
    }

    if (type === 'attack') {
      const f = fighter(gs, d.fighter), t = fighter(gs, d.target);
      const card = p.hand.find(c => c.id === +d.card), def = card && cardDef(gs, card);
      if (!f || f.owner !== pid) return 'Pick one of your fighters.';
      if (!t || !targets(gs, f).includes(t)) return 'That target is out of reach.';
      if (!card || !['attack', 'versatile'].includes(def.type)) return 'Pick an attack card.';
      if (!canUse(f, def)) return `${f.name} can't use that card.`;
      p.hand = p.hand.filter(c => c !== card);
      const it = gs.items[f.space], item = it && it.kind === 'combat' && d.item !== false ? it : null;
      if (item) delete gs.items[f.space];
      gs.combat = { attFighter: f.id, defFighter: t.id, att: { pid, card, item }, def: { pid: t.owner, card: null, item: null }, kept: [], after: [], stage: 'defend', revealed: false };
      log(gs, `⚔️ ${f.name} attacks ${t.name}!`);
      gs.phase = 'defend';
      return;
    }
    return 'Unknown action.';
  },

  onRemove(room, pid) {
    const gs = room.gs;
    if (gs.phase === 'over') return;
    gs.phase = 'over';
    gs.pending = null;
    gs.winner = gs.order.find(id => id !== pid) || null;
    log(gs, `🚪 ${gs.ps[pid] ? gs.ps[pid].name : 'A player'} left the duel.`);
  },

  view(room, pid) {
    const gs = room.gs, me = gs.ps[pid];
    const conn = id => { const p = room.players.find(x => x.id === id); return p ? p.connected !== false : false; };
    const cardView = c => ({ id: c.id, key: c.key, owner: c.owner, ...cardDef(gs, c) });
    const myTurn = gs.phase === 'action' && gs.order[gs.turn] === pid;
    const cb = gs.combat;
    const sideView = (s, show) => s && s.card && show ? { ...cardView(s.card), item: s.item || null } : null;
    let pending = null;
    if (gs.pending) {
      const { run, spaces, ...rest } = gs.pending;
      pending = { ...rest, spaces: Array.isArray(spaces) ? spaces : undefined, mine: gs.pending.pid === pid };
      if (rest.kind === 'recycle' && pending.mine) pending.cardList = gs.ps[pid].discard.map(cardView);
      if (rest.inCombat) { const s = asking(cb); pending.cardKey = s.card.key; pending.value = s.value; pending.blindLeft = s.blindLeft; }
    }
    return {
      phase: gs.phase, turn: gs.order[gs.turn], turnId: gs.turnId, actions: gs.actions, attackBonus: gs.attackBonus, winner: gs.winner,
      order: gs.order, board: { spaces: SPACES, adj: ADJ, starts: STARTS }, items: gs.items, heroes: HEROES, pinned: gs.pinned, startSpace: gs.startSpace,
      fighters: gs.fighters.map(f => ({ ...f })),
      hand: me && me.hero ? me.hand.map(c => myTurn ? { ...cardView(c), play: playOptions(gs, pid, c) } : cardView(c)) : [],
      players: gs.order.map(id => { const p = gs.ps[id]; return { id, name: p.name, hero: p.hero, connected: conn(id), handCount: p.hand.length, deckCount: p.deck.length, discard: p.discard.map(cardView) }; }),
      // the attacker's card is face down until the defender answers; Spidey-Tingle shows its printed value early
      combat: cb ? {
        attacker: cb.att.pid, defender: cb.def.pid, attFighter: cb.attFighter, defFighter: cb.defFighter, revealed: cb.revealed,
        att: sideView(cb.att, cb.revealed || cb.att.pid === pid), def: sideView(cb.def, cb.revealed),
        attValue: cb.revealed ? cb.att.value : null, defValue: cb.revealed && cb.def.card ? cb.def.value : null,
        tingle: !cb.revealed && cb.def.pid === pid && gs.fighters.find(f => f.id === cb.defFighter).key === 'spiderdude' ? cardDef(gs, cb.att.card).value : null,
        attItem: cb.att.item, result: cb.result || null,
      } : null,
      lastCombat: gs.lastCombat, lastScheme: gs.lastScheme,
      pending,
      log: gs.log.slice(-40),
    };
  },
};
