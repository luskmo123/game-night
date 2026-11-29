// UNMATCHED (parody edition) — the rules of Unmatched by Restoration Games (rulebook in futureGame/Unmatched)
// with real hero decks and stats under parody names, on the Sanctum Sanctorum battlefield.
// Modes: 1v1 (2 players), free-for-all (3–4), 2v2 teams (4). Each turn: take 2 actions
// (maneuver, scheme, attack, or use a scheme item). Hand limit 7. Defeat the opposing hero(es) to win.
//
// Engine: everything that happens is a queue of steps (gs.q). A step may stop to ask a player something
// (gs.pending + gs.cont); the answer runs the continuation and the queue carries on.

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
const PCOLORS = ['#ff4d6d', '#4dabff', '#ffd23f', '#3ddc84'];
const MK_IDS = ['Noon Knight', 'Khon-shoe', 'Mr. Nite'];

// ---------- heroes and decks (real decks and stats, parody names) ----------
// type: attack | defense | versatile | scheme;  who: hero | sidekick | any
// flags: elder (◉ Elder Blood), trick (Loki), jkd (Jeet Kune Do), ongoing
const HEROES = {
  spiderdude: {
    name: 'Spider-Dude', set: 'Brains & Brawn', color: '#e2312f', hp: 15, move: 3, ranged: false,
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
    name: 'She-Bulk', set: 'Brains & Brawn', color: '#5cb83a', hp: 20, move: 2, ranged: false,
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
    name: 'Doctor Weird', set: 'Brains & Brawn', color: '#2f8fc9', hp: 14, move: 2, ranged: true,
    sidekick: { name: 'Wonk', hp: 6, ranged: true },
    ability: 'Shady Pact', abilityText: 'After each combat, if Doctor Weird played a card, you may deal 1 damage to him. If you do, put that card on the bottom of your deck and draw 1 card.',
    deck: [
      { key: 'winds', name: 'Winds of Wa-Tomb', type: 'attack', value: 4, boost: 1, n: 3, who: 'hero', text: 'AFTER COMBAT: Your opponent places Doctor Weird in a starting space. Then place the opposing fighter in another starting space. All players shuffle their decks.' },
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
  brutelee: {
    name: 'Brute Lee', set: 'Brute Lee', color: '#f0a400', hp: 14, move: 3, ranged: false,
    ability: 'Be Like Water', abilityText: 'At the end of your turn, you may move Brute Lee 1 space.',
    deck: [
      { key: 'jkdJab', name: 'Jeet Kune Do: Corkscrew Finger Jab', type: 'attack', value: 3, boost: 2, n: 1, jkd: true, text: 'AFTER COMBAT: Deal 1 damage to the opposing fighter. Gain 1 action.' },
      { key: 'jkdKick', name: 'Jeet Kune Do: Downward Side Kick', type: 'attack', value: 3, boost: 2, n: 1, jkd: true, text: 'AFTER COMBAT: Your opponent discards 1 random card. Gain 1 action.' },
      { key: 'jkdFist', name: 'Jeet Kune Do: Intercepting Fist', type: 'attack', value: 3, boost: 2, n: 1, jkd: true, text: "IMMEDIATELY: Cancel all effects on your opponent's card. AFTER COMBAT: Gain 1 action." },
      { key: 'jkdLock', name: 'Jeet Kune Do: Wrist Lock', type: 'attack', value: 3, boost: 2, n: 1, jkd: true, text: 'AFTER COMBAT: Draw 1 card. Gain 1 action.' },
      { key: 'jkdLead', name: 'Jeet Kune Do: High Straight Lead', type: 'attack', value: 3, boost: 3, n: 1, jkd: true, text: "DURING COMBAT: If either fighter started the turn in a different space, this card's value is 5. AFTER COMBAT: Gain 1 action." },
      { key: 'jkdHook', name: 'Jeet Kune Do: Short Lead Hook', type: 'attack', value: 3, boost: 3, n: 1, jkd: true, text: 'AFTER COMBAT: Brute Lee may swap spaces with the opposing fighter. Gain 1 action.' },
      { key: 'skirmish', name: 'Skirmish', type: 'versatile', value: 4, boost: 1, n: 3, text: 'AFTER COMBAT: If you won the combat, choose one of the fighters in the combat and move them up to 2 spaces.' },
      { key: 'blMomentum', name: 'Momentous Shift', type: 'versatile', value: 3, boost: 1, n: 3, text: "DURING COMBAT: If Brute Lee started this turn in a different space, this card's value is 5." },
      { key: 'littleDragon', name: 'Little Dragon', type: 'versatile', value: 2, boost: 3, n: 2, text: "DURING COMBAT: If your hand is empty, this card's value is 6. AFTER COMBAT: Draw 2 cards." },
      { key: 'blFeint', name: 'Feint', type: 'versatile', value: 2, boost: 2, n: 3, text: "IMMEDIATELY: Cancel all effects on your opponent's card." },
      { key: 'regroup', name: 'Regroup', type: 'versatile', value: 1, boost: 2, n: 3, text: 'AFTER COMBAT: Draw 1 card. If you won the combat, draw 2 cards instead.' },
      { key: 'likeWater', name: 'Be Like Water', type: 'defense', value: 3, boost: 4, n: 4, text: 'AFTER COMBAT: Choose a JEET KUNE DO card in your discard pile and add it to your hand.' },
      { key: 'tasteBlood', name: 'Taste of Blood', type: 'defense', value: 3, boost: 3, n: 1, text: 'AFTER COMBAT: If Brute Lee has 5 or less health, draw 3 cards.' },
      { key: 'oneInch', name: 'One-Inch Punch', type: 'scheme', boost: 3, n: 1, text: 'Deal 2 damage to an adjacent fighter. If this defeats that fighter, return this card to your hand instead of discarding it.' },
      { key: 'hooWha', name: '"HOO! WHAAAAAA!"', type: 'scheme', boost: 3, n: 1, text: 'Choose a JEET KUNE DO card in your discard pile and add it to your hand. Gain 1 action.' },
      { key: 'bringIt', name: 'Bring It On', type: 'scheme', boost: 3, n: 1, text: "Choose an opposing fighter in Brute Lee's zone. Place them in any space adjacent to Brute Lee. Gain 1 action." },
      { key: 'nunchaku', name: 'Nunchaku', type: 'scheme', boost: 3, n: 2, text: "All of Brute Lee's attacks this turn are +1 value. Gain 1 action." },
    ],
  },
  kiri: {
    name: 'Kiri', set: 'Steel & Silver-ish', color: '#2bb3a3', hp: 15, move: 2, ranged: false,
    sidekick: { name: 'Huarra-Quacks', hp: 7, ranged: false },
    ability: 'Uncontainable Power', abilityText: '◉7: While you have 7 or more ◉ cards in your discard pile, effects on Kiri\'s cards cannot be canceled. (◉N on a card: active while you have at least N ◉ cards in your discard pile.)',
    deck: [
      { key: 'bane', name: 'Bane of the Aen Smelly', type: 'attack', value: 4, boost: 4, n: 3, who: 'sidekick', text: 'AFTER COMBAT: Move Huarra-Quacks up to 4 spaces. He may move through opposing fighters. Then, deal 1 damage to an opposing fighter he moved through.' },
      { key: 'lionCub', name: 'Lion Cub of Cinnamon', type: 'attack', value: 2, boost: 2, n: 3, elder: true, text: "DURING COMBAT: ◉1 This card's value is 4. ◉5 This card's value is 7." },
      { key: 'channel', name: 'Channel the Source', type: 'attack', value: 2, boost: 3, n: 3, text: "DURING COMBAT: You may discard any number of ◉ cards from your hand. Add +2 to this card's value for each one." },
      { key: 'blink', name: 'Blink', type: 'versatile', value: 4, boost: 1, n: 3, text: 'AFTER COMBAT: Move Kiri up to 3 spaces. She may move through opposing fighters.' },
      { key: 'pushed', name: 'Pushed to the Brink', type: 'versatile', value: 3, boost: 2, n: 3, elder: true, text: 'AFTER COMBAT: ◉2 Deal 1 damage to the opposing fighter. ◉7 Deal 2 damage to an opposing fighter within 3 spaces of Kiri.' },
      { key: 'searching', name: 'Searching Strike', type: 'versatile', value: 3, boost: 3, n: 3, who: 'sidekick', text: 'AFTER COMBAT: If you won the combat, you may search your deck for a ◉ card, reveal it, and add it to your hand.' },
      { key: 'zireael', name: 'Zire-eel', type: 'versatile', value: 2, boost: 2, n: 3, elder: true, text: "DURING COMBAT: ◉3 This card's value is 4. ◉5 This card's value is 4, and your opponent discards 1 random card." },
      { key: 'lady', name: 'The Lady of Space and Thyme', type: 'versatile', value: 2, boost: 2, n: 2, elder: true, text: 'AFTER COMBAT: ◉3 Return a card from your discard pile to the top of your deck. ◉8 Return a card from your discard pile to your hand. Draw 1 card.' },
      { key: 'parry', name: 'Parry', type: 'defense', value: 3, boost: 1, n: 3, who: 'any', text: "IMMEDIATELY: Cancel all effects on your opponent's card." },
      { key: 'child', name: 'Child of the Elder Flood', type: 'scheme', boost: 2, n: 2, elder: true, text: "◉4 Deal 1 damage to each other fighter in Kiri's zone. ◉9 Deal 3 damage to each other fighter in Kiri's zone." },
      { key: 'unicorn', name: 'Unicorn Ally', type: 'scheme', boost: 2, n: 2, who: 'any', ongoing: true, text: 'Kiri recovers 2 health. ONGOING: After each combat your fighter is in, draw 1 card. Discard this card at the end of your turn if you have 5 or more cards in your hand.' },
    ],
  },
  loki: {
    name: 'Loki', set: 'Battle of Legends', color: '#5f9a3a', hp: 16, move: 2, ranged: false,
    ability: 'Mischief-Monger', abilityText: "After you play a TRICK, put it into your opponent's hand instead of your discard pile. If an opponent discards a TRICK from their hand, it returns to your hand. Add +1 to your move value for each TRICK in your opponents' hands.",
    deck: [
      { key: 'baldr', name: "Trick: Baldr's Downfall", type: 'attack', value: 4, boost: null, n: 3, who: 'any', trick: true, text: 'LOKI — AFTER COMBAT: Draw 1 card. NOT LOKI — AFTER COMBAT: Deal 2 damage to your hero.' },
      { key: 'trouble', name: 'Looking for Trouble', type: 'attack', value: 4, boost: 3, n: 3, text: 'IMMEDIATELY: If your opponent played a card, return it to their hand, look at their hand, and choose a card for them to play.' },
      { key: 'shapeshifter', name: 'Shapeshifter', type: 'attack', value: 0, boost: 2, n: 4, text: "DURING COMBAT: Choose one: add +1 to this card's value for each card in your opponent's hand; or gain 1 action." },
      { key: 'ragnarok', name: 'Ragnarök', type: 'attack', value: 0, boost: 3, n: 2, text: "This card's effects cannot be canceled. DURING COMBAT: Add +3 to this card's value for each TRICK in your opponent's hand." },
      { key: 'flyting', name: 'Malicious Flyting', type: 'versatile', value: 3, boost: 3, n: 3, text: 'AFTER COMBAT: Draw 1 card. If your opponent played a TRICK, draw 2 cards instead.' },
      { key: 'underhanded', name: 'Underhanded', type: 'versatile', value: 3, boost: 2, n: 3, text: "DURING COMBAT: If your opponent has more cards in their hand than you, this card's value is 6." },
      { key: 'freyja', name: "Trick: Freyja's Rescue", type: 'versatile', value: 2, boost: null, n: 2, who: 'any', trick: true, text: "LOKI — DURING COMBAT: Swap the values of your card and your opponent's card. NOT LOKI — AFTER COMBAT: Loki recovers 3 health." },
      { key: 'mischief', name: 'God of Mischief', type: 'versatile', value: 2, boost: 3, n: 3, text: "IMMEDIATELY: If your opponent played a TRICK, ignore that card's value. Otherwise, cancel all effects on your opponent's card." },
      { key: 'laevateinn', name: 'Lævateinn', type: 'versatile', value: 2, boost: 3, n: 3, text: "DURING COMBAT: Reveal a card in your opponent's hand. Add its BOOST value to this card's value. If you reveal a TRICK, put it in your hand." },
      { key: 'sindri', name: "Trick: Sindri's Bet", type: 'defense', value: 3, boost: null, n: 2, who: 'any', trick: true, text: "LOKI — DURING COMBAT: Your opponent may discard a card. If they don't, subtract 3 from their card's value. NOT LOKI — AFTER COMBAT: Loki returns the top card of their discard pile to their hand." },
      { key: 'lure', name: "Trick: Svaðilfari's Lure", type: 'scheme', boost: null, n: 2, who: 'any', trick: true, text: 'LOKI — Place an opposing fighter adjacent to Loki. NOT LOKI — Loki reveals a card in your hand. Discard that card.' },
    ],
  },
  noonknight: {
    name: 'Noon Knight', set: 'Redemption Row-ish', color: '#c9d3dc', hp: 16, move: 3, ranged: false,
    ability: 'Three Identities', abilityText: 'NOON KNIGHT: at the start of your turn, move up to 2 spaces. KHON-SHOE: +2 to the value of his attack cards; takes no damage from effects other than combat damage. MR. NITE: +1 to all his defense values. At the end of your turn, change to your next identity (Noon Knight → Khon-shoe → Mr. Nite → …).',
    deck: [
      { key: 'notReal', name: "I'm Not Real", type: 'attack', value: 4, boost: 2, n: 3, who: 'any', text: 'AFTER COMBAT: You may change to your next identity.' },
      { key: 'alwaysWin', name: "That's Why I Always Win", type: 'attack', value: 3, boost: 2, n: 3, who: 'any', text: 'DURING COMBAT: You may BOOST this attack.' },
      { key: 'goodEnough', name: 'Good Enough For Us', type: 'versatile', value: 4, boost: 1, n: 2, who: 'any', text: 'AFTER COMBAT: You may draw 2 cards. If you do, take 2 damage.' },
      { key: 'partILike', name: "That's The Part I Like", type: 'versatile', value: 3, boost: 2, n: 2, who: 'any', text: "AFTER COMBAT: If you won the combat, you may look at the top 3 cards of your opponent's deck and discard one of them. Put the other 2 back." },
      { key: 'fist', name: 'Fist of Khon-shoe', type: 'versatile', value: 3, boost: 2, n: 2, who: 'any', text: 'AFTER COMBAT: If you won the combat, move the opposing fighter up to 4 spaces.' },
      { key: 'sane', name: 'A Totally Sane Thing To Do', type: 'versatile', value: 2, boost: 1, n: 3, who: 'any', text: 'AFTER COMBAT: You may deal 2 damage to both fighters in the combat.' },
      { key: 'pastPresent', name: 'Past and Present Intermingle', type: 'versatile', value: 2, boost: 2, n: 3, who: 'any', text: "DURING COMBAT: Add the BOOST value of the top card of your discard pile to this card's value." },
      { key: 'nkFeint', name: 'Feint', type: 'versatile', value: 2, boost: 1, n: 3, who: 'any', text: "IMMEDIATELY: Cancel all effects on your opponent's card." },
      { key: 'insanity', name: 'Let Your Insanity Guide You', type: 'versatile', value: 1, boost: 2, n: 2, who: 'any', text: "AFTER COMBAT: Discard the top card of your deck. Draw cards equal to that card's BOOST value." },
      { key: 'together', name: "We're All In This Together", type: 'defense', value: 3, boost: 2, n: 3, who: 'any', text: 'AFTER COMBAT: If you won the combat, draw 1 card.' },
      { key: 'travelers', name: 'Travelers of the Night', type: 'scheme', boost: 3, n: 2, who: 'any', text: 'Move your fighter up to 4 spaces. They may move through opposing fighters. Gain 1 action.' },
      { key: 'madness', name: 'Madness Will Keep You Alive', type: 'scheme', boost: 3, n: 2, who: 'any', text: 'Recover 2 health. If you started your turn in a different space, gain 1 action.' },
    ],
  },
};
for (const h of Object.values(HEROES)) for (const c of h.deck) c.who = c.who || 'hero';

const CONFIG = { ACTIONS: 2, HAND: 5, HAND_LIMIT: 7, EXHAUST_DAMAGE: 2 };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function log(gs, msg) { gs.log.push(msg); if (gs.log.length > 100) gs.log.shift(); }

// ---------- helpers ----------
const cardDef = (gs, c) => HEROES[gs.ps[c.owner].hero].deck.find(d => d.key === c.key);
const boostOf = (gs, c) => cardDef(gs, c).boost || 0;
const fighter = (gs, id) => gs.fighters.find(f => f.id === id && f.hp > 0);
const anyFighter = (gs, id) => gs.fighters.find(f => f.id === id);
const fightersOf = (gs, pid) => gs.fighters.filter(f => f.owner === pid && f.hp > 0);
const heroOf = (gs, pid) => gs.fighters.find(f => f.owner === pid && f.hero);
const sidekickOf = (gs, pid) => gs.fighters.find(f => f.owner === pid && !f.hero && f.hp > 0);
const occupant = (gs, space) => gs.fighters.find(f => f.hp > 0 && f.space === space);
const adjacent = (a, b) => ADJ[a].includes(b);
const sameZone = (a, b) => SPACES[a].zones.some(z => SPACES[b].zones.includes(z));
const friendly = (gs, a, b) => gs.team[a] === gs.team[b];
const enemiesOf = (gs, pid) => gs.fighters.filter(f => f.hp > 0 && !friendly(gs, f.owner, pid));
const canUse = (f, def) => def.who === 'any' || (def.who === 'hero' ? f.hero : !f.hero);
const pinned = (gs, f) => gs.pinned.includes(f.id);
const isOut = (gs, pid) => gs.out.includes(pid);
const heroKey = (gs, pid) => gs.ps[pid].hero;
const elder = (gs, pid) => gs.ps[pid].discard.filter(c => cardDef(gs, c).elder).length;
const tricksIn = (gs, pid) => gs.ps[pid].hand.filter(c => c.owner !== pid && cardDef(gs, c).trick).length;
function dist(a, b) {
  const seen = new Map([[a, 0]]), q = [a];
  while (q.length) { const s = q.shift(); if (s === b) return seen.get(s); for (const n of ADJ[s]) if (!seen.has(n)) { seen.set(n, seen.get(s) + 1); q.push(n); } }
  return Infinity;
}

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
      if (o && !friendly(gs, o.owner, f.owner) && !through) continue;
      seen.set(n, d + 1); q.push(n);
    }
  }
  return [...seen.keys()].filter(s => s === f.space || !occupant(gs, s));
}
const zoneSpaces = (gs, f) => pinned(gs, f) ? [f.space] : SPACES.filter(s => sameZone(s.id, f.space) && (s.id === f.space || !occupant(gs, s.id))).map(s => s.id);
const freeStarts = (gs, f) => STARTS.slice(0, Math.max(2, gs.order.length)).filter(s => s === f.space || !occupant(gs, s));
const freeAdjacent = (gs, space) => ADJ[space].filter(s => !occupant(gs, s));
function moveValue(gs, pid) {
  const h = HEROES[heroKey(gs, pid)];
  let m = h.move;
  if (heroKey(gs, pid) === 'loki') for (const id of gs.order) if (!friendly(gs, id, pid)) m += tricksIn(gs, id);
  return m;
}

// ---------- the step queue ----------
const front = (gs, ...fns) => gs.q.unshift(...fns);
// Ask a player something; `cont(answer)` runs when they answer. Players who are out are never asked.
function ask(gs, pid, spec, cont) {
  if (isOut(gs, pid) || gs.phase === 'over') return;
  gs.pending = { ...spec, pid };
  gs.cont = cont;
  gs.phase = 'pending';
}
function run(gs) {
  while (gs.q.length && !gs.pending && gs.phase !== 'over' && gs.phase !== 'defend') gs.q.shift()(gs);
  if (!gs.pending && gs.phase === 'busy') gs.phase = 'action';
}

// ---------- damage, healing, cards ----------
function damage(gs, f, n, why) {
  if (!f || f.hp <= 0 || n <= 0 || gs.phase === 'over') return;
  // Khon-shoe ignores damage from anything but combat
  if (f.key === 'noonknight' && f.identity === 1 && why !== 'combat') { log(gs, `🌙 Khon-shoe shrugs off the ${why || 'effect'}.`); return; }
  f.hp = Math.max(0, f.hp - n);
  log(gs, `💥 ${f.name} takes ${n} damage${why ? ` (${why})` : ''}.`);
  if (f.hp === 0) defeated(gs, f);
}
function defeated(gs, f) {
  log(gs, `☠️ ${f.name} is defeated!`);
  const pid = f.owner;
  if (f.hero && gs.mode !== 'teams') { for (const s of gs.fighters) if (s.owner === pid) s.hp = 0; }
  if (!fightersOf(gs, pid).length || (f.hero && gs.mode !== 'teams')) {
    if (!gs.out.includes(pid)) { gs.out.push(pid); log(gs, `🚪 ${gs.ps[pid].name} is out of the fight.`); }
  }
  // the fight is over when only one side still has a hero standing
  const sides = [...new Set(gs.order.filter(id => heroOf(gs, id).hp > 0).map(id => gs.team[id]))];
  if (sides.length <= 1) {
    gs.phase = 'over'; gs.pending = null; gs.cont = null; gs.q = [];
    gs.winners = sides.length ? gs.order.filter(id => gs.team[id] === sides[0]) : [];
    gs.winner = gs.winners[0] || null;
    log(gs, `🏆 ${gs.winners.map(id => gs.ps[id].name).join(' & ')} win${gs.winners.length > 1 ? '' : 's'}!`);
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
// A card leaves a player's hand for the discard pile (Loki's tricks go back to Loki instead)
function discardFromHand(gs, pid, card) {
  const p = gs.ps[pid];
  p.hand = p.hand.filter(c => c !== card);
  if (cardDef(gs, card).trick && card.owner !== pid && !isOut(gs, card.owner)) {
    gs.ps[card.owner].hand.push(card);
    log(gs, `🐍 The trick ${cardDef(gs, card).name} slips back into ${gs.ps[card.owner].name}'s hand.`);
  } else gs.ps[card.owner === pid ? pid : card.owner].discard.push(card);
}
function discardRandom(gs, pid, n) {
  const p = gs.ps[pid], k = Math.min(n, p.hand.length);
  for (let i = 0; i < k; i++) discardFromHand(gs, pid, p.hand[Math.floor(Math.random() * p.hand.length)]);
  if (k) log(gs, `🗑️ ${p.name} discards ${k} random card${k > 1 ? 's' : ''}.`);
}
// After a card is played: Loki's own tricks go to the opponent's hand; everything else to its owner's discard pile
function cardDone(gs, playerPid, card, oppPid) {
  const d = cardDef(gs, card);
  if (d.trick && playerPid === card.owner && oppPid && !isOut(gs, oppPid)) {
    gs.ps[oppPid].hand.push(card);
    log(gs, `🐍 Loki slips ${d.name} into ${gs.ps[oppPid].name}'s hand.`);
  } else gs.ps[card.owner].discard.push(card);
}
function blindBoost(gs, pid) {
  const p = gs.ps[pid];
  if (!p.deck.length) { log(gs, '🔮 Blind boost: the deck is empty (+0).'); return 0; }
  const c = p.deck.shift(), b = boostOf(gs, c);
  p.discard.push(c);
  log(gs, `🔮 Blind boost: ${cardDef(gs, c).name} adds ${b}.`);
  return b;
}
const nextAlive = (gs, pid) => { const i = gs.order.indexOf(pid); for (let k = 1; k <= gs.order.length; k++) { const id = gs.order[(i + k) % gs.order.length]; if (!isOut(gs, id)) return id; } return pid; };

// ---------- card effects ----------
// ctx c = { gs, pid, opp, me, them, mine, theirs, won, dmg, dmgTaken, loki (played by the card's owner) }
const ask1 = (c, spec, cont) => ask(c.gs, c.pid, spec, cont);
const moveAsk = (gs, pid, f, spaces, text, optional = true, kind = 'move') => {
  if (!f || f.hp <= 0 || pinned(gs, f)) return;
  const sp = spaces.filter(s => s === f.space || !occupant(gs, s));
  if (!sp.some(s => s !== f.space)) return;
  ask(gs, pid, { kind: 'space', text, fighter: f.id, spaces: sp, optional }, a => { if (!a.skip && a.space !== f.space) { f.space = a.space; log(gs, `🏃 ${f.name} ${kind === 'place' ? 'is placed' : 'moves'}.`); } });
};
const cancel = (gs, side) => {
  if (!side.card || !canCancel(gs, side)) { if (side.card) log(gs, `🛡️ ${cardDef(gs, side.card).name}'s effects can't be canceled!`); return; }
  side.cancelled = true;
};
function canCancel(gs, side) {
  if (side.card.key === 'ragnarok') return false;
  if (heroKey(gs, side.card.owner) === 'kiri' && side.card.owner === side.pid && elder(gs, side.pid) >= 7) return false;
  return true;
}
const actionUp = (gs, why) => { gs.actions += 1; log(gs, `⚡ ${why}: +1 action!`); };
const pickDiscard = (c, filter, text, cont, optional = false) => {
  const cards = c.gs.ps[c.pid].discard.filter(filter);
  if (!cards.length) return;
  ask1(c, { kind: 'cards', text, cards, min: optional ? 0 : 1, max: 1 }, a => { const x = cards.find(k => k.id === (a.cards || [])[0]); if (x) cont(x); });
};
const fromDiscard = (gs, pid, card) => { const p = gs.ps[pid]; p.discard = p.discard.filter(x => x !== card); };

const FX = {
  // --- Spider-Dude
  swingKick: { after: c => { if (c.dmg > 0 && c.them.hp > 0) moveAsk(c.gs, c.pid, c.them, reachable(c.gs, c.them, c.dmg), `Swinging Kick: move ${c.them.name} up to ${c.dmg} spaces.`); } },
  thwip: { after: c => { if (c.won) moveAsk(c.gs, c.pid, c.me, zoneSpaces(c.gs, c.me), 'Thwip! Place Spider-Dude in any space in his zone.', true, 'place'); } },
  disarm: { after: c => draw(c.gs, c.pid, c.dmg) },
  inTheFace: { immediately: c => { c.gs.noDraw.push(c.opp); log(c.gs, '👊 Right in the face! No drawing this turn.'); } },
  snark: { after: c => { if (c.me.hp > 0 && c.them.hp > 0 && adjacent(c.me.space, c.them.space)) draw(c.gs, c.pid, 1); } },
  wallCrawl: { after: c => moveAsk(c.gs, c.pid, c.me, zoneSpaces(c.gs, c.me), 'Wall Crawler: place Spider-Dude in any space in his zone.', true, 'place') },
  momentum: { during: c => { if (c.gs.startSpace[c.me.id] !== c.me.space) c.mine.value = 5; } },
  tingling: { after: c => { if (c.theirs.final >= 4) draw(c.gs, c.pid, 2); } },
  counter: { after: c => { if (c.theirs.final >= 4) damage(c.gs, c.them, 2, 'Counter-Attack'); } },
  webShooters: { during: c => { c.mine.cap = 2; } },
  // --- She-Bulk
  omega: { after: c => { if (c.dmg >= 2) discardRandom(c.gs, c.opp, 2); } },
  sensational: { after: c => { if (c.won) pickDiscard(c, () => true, 'Sensational: shuffle a card from your discard pile back into your deck?', x => { fromDiscard(c.gs, c.pid, x); c.gs.ps[c.pid].deck.push(x); shuffle(c.gs.ps[c.pid].deck); log(c.gs, `♻️ ${cardDef(c.gs, x).name} goes back into the deck.`); }, true); } },
  savage: { during: c => {
    if (!c.mine.attacker || c.gs.actions < 2) return;
    ask1(c, { kind: 'yesno', text: 'Go savage? Spend your other action to make this attack worth 9.', yes: '💢 SAVAGE!', no: 'No' }, a => {
      if (a.yes && c.gs.actions > 1) { c.gs.actions -= 1; c.mine.value = 9; log(c.gs, '💢 She-Bulk spends an extra action: SAVAGE! The value is 9.'); }
    });
  } },
  greenEnergy: { after: c => { if (c.won) for (const f of c.gs.fighters.filter(f => f.hp > 0 && f !== c.me && adjacent(f.space, c.me.space))) damage(c.gs, f, 1, 'Green Energy'); } },
  nerve: { immediately: c => { if (adjacent(c.me.space, c.them.space)) { c.gs.pinned.push(c.them.id); log(c.gs, `🫳 ${c.them.name} is pinned in place!`); } } },
  legalese: { after: c => {
    const chooser = c.won ? c.opp : c.pid, both = [c.pid, c.opp];
    ask(c.gs, chooser, { kind: 'options', text: 'Legalese: choose for both players.', options: ['Both draw a card', 'Both discard a card'] }, a => {
      log(c.gs, `📜 Legalese: both players ${a.option === 0 ? 'draw' : 'discard'} a card.`);
      if (a.option === 0) for (const id of both) draw(c.gs, id, 1);
      else front(c.gs, ...both.map(id => gs => { const p = gs.ps[id]; if (!p.hand.length) return;
        ask(gs, id, { kind: 'hand', text: 'Legalese: discard a card.', ids: p.hand.map(x => x.id), min: 1, max: 1 }, b => discardFromHand(gs, id, p.hand.find(x => x.id === b.cards[0]))); }));
    });
  } },
  cease: { immediately: c => { cancel(c.gs, c.theirs); log(c.gs, '✋ Cease and Desist!'); }, during: c => { if (c.mine.attacker) c.mine.value = 4; } },
  defenseRests: { after: c => draw(c.gs, c.pid, c.dmgTaken) },
  ladyJustice: { during: c => {
    const p = c.gs.ps[c.opp];
    if (!p.deck.length) return;
    const top = p.deck.shift(), b = boostOf(c.gs, top);
    p.discard.push(top);
    c.mine.value += 2 * b;
    log(c.gs, `⚖️ Lady Justice discards ${cardDef(c.gs, top).name}: +${2 * b}.`);
  } },
  // --- Doctor Weird
  winds: { after: c => {
    if (c.them.hp <= 0 || c.me.hp <= 0) return;
    const gs = c.gs;
    front(gs,
      gs => moveAsk(gs, c.opp, c.me, freeStarts(gs, c.me), 'Winds of Wa-Tomb: place Doctor Weird in a starting space.', false, 'place'),
      gs => moveAsk(gs, c.pid, c.them, freeStarts(gs, c.them).filter(s => s !== c.me.space), `Winds of Wa-Tomb: place ${c.them.name} in another starting space.`, false, 'place'),
      gs => { for (const id of gs.order) shuffle(gs.ps[id].deck); log(gs, '🌪️ All players shuffle their decks.'); });
  } },
  rings: { after: c => { if (c.won) for (const f of [c.me, ...c.gs.fighters.filter(f => f.hp > 0 && f !== c.me && friendly(c.gs, f.owner, c.pid) && adjacent(f.space, c.me.space))]) heal(c.gs, f, c.dmg); } },
  bolts: {
    during: c => blindAsk(c, 1),
    after: c => { if (c.won && c.mine.attacker) actionUp(c.gs, 'Bolts'); },
  },
  sevenSuns: { during: c => blindAsk(c, 2, () => { if (c.mine.value > 7) { c.mine.value = 0; log(c.gs, '🤧 Too many sneezes! The value is above 7, so it is 0.'); } }) },
  feint: { immediately: c => cancel(c.gs, c.theirs) },
  steadfast: { after: c => { if (c.me.hp > 0 && c.them.hp > 0 && adjacent(c.me.space, c.them.space)) { damage(c.gs, c.them, 1, 'Steadfast Disciple'); draw(c.gs, c.pid, 1); } } },
  cloak: { during: c => { if (adjacent(c.me.space, c.them.space)) { c.theirs.ignored = true; log(c.gs, "🧣 The cape ignores the other card's value."); } } },
  kamarTaj: { during: c => { const h = heroOf(c.gs, c.pid), w = sidekickOf(c.gs, c.pid); if (h.hp > 0 && w && adjacent(h.space, w.space)) c.mine.value = 4; } },
  mists: { immediately: c => {
    const gs = c.gs, opp = gs.ps[c.opp], old = c.theirs.card;
    if (!old) return;
    cardDone(gs, c.opp, old, null);
    const revealed = [];
    let found = null;
    while (opp.deck.length) {
      const x = opp.deck.shift(), d = cardDef(gs, x);
      if ((d.type === 'attack' || d.type === 'versatile') && canUse(c.them, d)) { found = x; break; }
      revealed.push(x);
    }
    opp.deck.push(...shuffle(revealed));
    setCard(gs, c.theirs, found);
    log(gs, `🌫️ The mists swap the attack for ${found ? cardDef(gs, found).name : 'nothing at all'}!`);
  } },
  // --- Brute Lee
  jkdJab: { after: c => { damage(c.gs, c.them, 1, 'Finger Jab'); actionUp(c.gs, 'Jeet Kune Do'); } },
  jkdKick: { after: c => { discardRandom(c.gs, c.opp, 1); actionUp(c.gs, 'Jeet Kune Do'); } },
  jkdFist: { immediately: c => cancel(c.gs, c.theirs), after: c => actionUp(c.gs, 'Jeet Kune Do') },
  jkdLock: { after: c => { draw(c.gs, c.pid, 1); actionUp(c.gs, 'Jeet Kune Do'); } },
  jkdLead: { during: c => { if (c.gs.startSpace[c.me.id] !== c.me.space || c.gs.startSpace[c.them.id] !== c.them.space) c.mine.value = 5; }, after: c => actionUp(c.gs, 'Jeet Kune Do') },
  jkdHook: { after: c => {
    actionUp(c.gs, 'Jeet Kune Do');
    if (c.me.hp <= 0 || c.them.hp <= 0 || pinned(c.gs, c.me) || pinned(c.gs, c.them)) return;
    ask1(c, { kind: 'yesno', text: `Short Lead Hook: swap spaces with ${c.them.name}?`, yes: 'Swap', no: 'Stay' }, a => { if (a.yes) { [c.me.space, c.them.space] = [c.them.space, c.me.space]; log(c.gs, '🔄 Brute Lee swaps places!'); } });
  } },
  skirmish: { after: c => {
    if (!c.won) return;
    const fs = [c.me, c.them].filter(f => f.hp > 0 && !pinned(c.gs, f));
    if (!fs.length) return;
    ask1(c, { kind: 'fighter', text: 'Skirmish: choose a fighter in the combat to move up to 2 spaces.', fighters: fs.map(f => f.id), optional: true }, a => {
      const f = fighter(c.gs, a.fighter); if (f) front(c.gs, gs => moveAsk(gs, c.pid, f, reachable(gs, f, 2), `Skirmish: move ${f.name} up to 2 spaces.`));
    });
  } },
  blMomentum: { during: c => { if (c.gs.startSpace[c.me.id] !== c.me.space) c.mine.value = 5; } },
  littleDragon: { during: c => { if (!c.gs.ps[c.pid].hand.length) c.mine.value = 6; }, after: c => draw(c.gs, c.pid, 2) },
  blFeint: { immediately: c => cancel(c.gs, c.theirs) },
  regroup: { after: c => draw(c.gs, c.pid, c.won ? 2 : 1) },
  likeWater: { after: c => pickDiscard(c, x => cardDef(c.gs, x).jkd, 'Be Like Water: add a Jeet Kune Do card from your discard pile to your hand.', x => { fromDiscard(c.gs, c.pid, x); c.gs.ps[c.pid].hand.push(x); }) },
  tasteBlood: { after: c => { if (heroOf(c.gs, c.pid).hp > 0 && heroOf(c.gs, c.pid).hp <= 5) draw(c.gs, c.pid, 3); } },
  // --- Kiri
  bane: { after: c => {
    const f = c.me, gs = c.gs, from = f.space;
    if (f.hp <= 0 || pinned(gs, f)) return;
    moveAsk(gs, c.pid, f, reachable(gs, f, 4, true), 'Bane: move Huarra-Quacks up to 4 spaces, even through enemies.');
    front(gs, gs => {
      // an enemy he could have run through on the way
      const hit = enemiesOf(gs, c.pid).filter(e => e.space !== f.space && dist(from, e.space) + dist(e.space, f.space) <= 4 && from !== f.space);
      if (!hit.length) return;
      ask(gs, c.pid, { kind: 'fighter', text: 'Bane: deal 1 damage to an enemy he ran through.', fighters: hit.map(e => e.id) }, a => damage(gs, fighter(gs, a.fighter), 1, 'Bane'));
    });
  } },
  lionCub: { during: c => { const e = elder(c.gs, c.pid); if (e >= 5) c.mine.value = 7; else if (e >= 1) c.mine.value = 4; } },
  channel: { during: c => {
    const p = c.gs.ps[c.pid], ids = p.hand.filter(x => cardDef(c.gs, x).elder).map(x => x.id);
    if (!ids.length) return;
    ask1(c, { kind: 'hand', text: 'Channel the Source: discard any number of ◉ cards for +2 each.', ids, min: 0, max: ids.length }, a => {
      for (const id of a.cards || []) { const x = p.hand.find(k => k.id === id); if (x) { discardFromHand(c.gs, c.pid, x); c.mine.value += 2; } }
      if ((a.cards || []).length) log(c.gs, `✨ Kiri channels ${a.cards.length} card(s): +${2 * a.cards.length}.`);
    });
  } },
  blink: { after: c => moveAsk(c.gs, c.pid, c.me, reachable(c.gs, c.me, 3, true), 'Blink: move Kiri up to 3 spaces, even through enemies.') },
  pushed: { after: c => {
    const e = elder(c.gs, c.pid);
    if (e >= 2) damage(c.gs, c.them, 1, 'Pushed to the Brink');
    if (e >= 7 && c.me.hp > 0) {
      const ts = enemiesOf(c.gs, c.pid).filter(x => dist(c.me.space, x.space) <= 3);
      if (ts.length) ask1(c, { kind: 'fighter', text: 'Pushed to the Brink: deal 2 damage to an enemy within 3 spaces.', fighters: ts.map(x => x.id) }, a => damage(c.gs, fighter(c.gs, a.fighter), 2, 'Pushed to the Brink'));
    }
  } },
  searching: { after: c => {
    if (!c.won) return;
    const p = c.gs.ps[c.pid], cards = p.deck.filter(x => cardDef(c.gs, x).elder);
    if (!cards.length) return;
    ask1(c, { kind: 'cards', text: 'Searching Strike: take a ◉ card from your deck?', cards: uniqueByKey(c.gs, cards), min: 0, max: 1 }, a => {
      const x = p.deck.find(k => k.id === (a.cards || [])[0]); if (!x) return;
      p.deck = p.deck.filter(k => k !== x); p.hand.push(x); shuffle(p.deck);
      log(c.gs, `🔎 Kiri finds ${cardDef(c.gs, x).name}.`);
    });
  } },
  zireael: { during: c => { const e = elder(c.gs, c.pid); if (e >= 3) c.mine.value = 4; if (e >= 5) discardRandom(c.gs, c.opp, 1); } },
  lady: { after: c => {
    const e = elder(c.gs, c.pid), gs = c.gs, p = gs.ps[c.pid];
    const steps = [];
    if (e >= 3) steps.push(gs => pickDiscard(c, () => true, 'Lady of Space and Thyme: put a card from your discard pile on top of your deck.', x => { fromDiscard(gs, c.pid, x); p.deck.unshift(x); }));
    if (e >= 8) steps.push(gs => pickDiscard(c, () => true, 'Lady of Space and Thyme: return a card from your discard pile to your hand.', x => { fromDiscard(gs, c.pid, x); p.hand.push(x); draw(gs, c.pid, 1); }));
    front(gs, ...steps);
  } },
  parry: { immediately: c => cancel(c.gs, c.theirs) },
  // --- Loki
  baldr: { after: c => { if (c.loki) draw(c.gs, c.pid, 1); else damage(c.gs, heroOf(c.gs, c.pid), 2, "Baldr's Downfall"); } },
  trouble: { immediately: c => {
    const gs = c.gs, t = c.theirs;
    if (!t.card) return;
    const p = gs.ps[t.pid];
    p.hand.push(t.card); setCard(gs, t, null);
    const ok = p.hand.filter(x => { const d = cardDef(gs, x); return (t.attacker ? ['attack', 'versatile'] : ['defense', 'versatile']).includes(d.type) && canUse(c.them, d); });
    log(gs, `👀 Loki looks at ${p.name}'s hand and picks their card…`);
    if (!ok.length) return;
    ask1(c, { kind: 'cards', text: `Looking for Trouble: choose the card ${p.name} must play.`, cards: p.hand.slice(), min: 1, max: 1, allowed: ok.map(x => x.id) }, a => {
      const x = ok.find(k => k.id === (a.cards || [])[0]) || ok[0];
      p.hand = p.hand.filter(k => k !== x); setCard(gs, t, x);
      log(gs, `🃏 Loki makes them play ${cardDef(gs, x).name}.`);
      runFx(gs, t, 'immediately');
    });
  } },
  shapeshifter: { during: c => ask1(c, { kind: 'options', text: 'Shapeshifter: choose one.', options: [`+1 per card in their hand (+${c.gs.ps[c.opp].hand.length})`, 'Gain 1 action'] }, a => {
    if (a.option === 0) c.mine.value += c.gs.ps[c.opp].hand.length; else actionUp(c.gs, 'Shapeshifter');
  }) },
  ragnarok: { during: c => { const n = tricksIn(c.gs, c.opp); c.mine.value += 3 * n; if (n) log(c.gs, `🔥 Ragnarök: +${3 * n}!`); } },
  flyting: { after: c => draw(c.gs, c.pid, c.theirs.card && cardDef(c.gs, c.theirs.card).trick ? 2 : 1) },
  underhanded: { during: c => { if (c.gs.ps[c.opp].hand.length > c.gs.ps[c.pid].hand.length) c.mine.value = 6; } },
  freyja: {
    during: c => { if (c.loki) { [c.mine.value, c.theirs.value] = [c.theirs.value, c.mine.value]; log(c.gs, "🔁 Freyja's Rescue swaps the values!"); } },
    after: c => { if (!c.loki) heal(c.gs, heroOf(c.gs, c.mine.card.owner), 3); },
  },
  mischief: { immediately: c => { if (c.theirs.card && cardDef(c.gs, c.theirs.card).trick) c.theirs.ignored = true; else cancel(c.gs, c.theirs); } },
  laevateinn: { during: c => {
    const op = c.gs.ps[c.opp];
    if (!op.hand.length) return;
    const x = op.hand[Math.floor(Math.random() * op.hand.length)], d = cardDef(c.gs, x);
    c.mine.value += d.boost || 0;
    log(c.gs, `🗡️ Lævateinn reveals ${d.name}: +${d.boost || 0}.`);
    if (d.trick) { op.hand = op.hand.filter(k => k !== x); c.gs.ps[c.pid].hand.push(x); log(c.gs, '🐍 …and Loki takes the trick back.'); }
  } },
  sindri: {
    during: c => {
      if (!c.loki) return;
      const op = c.gs.ps[c.opp];
      if (!op.hand.length) { c.theirs.value -= 3; return; }
      ask(c.gs, c.opp, { kind: 'hand', text: "Sindri's Bet: discard a card, or your card loses 3 value.", ids: op.hand.map(x => x.id), min: 0, max: 1 }, a => {
        const x = op.hand.find(k => k.id === (a.cards || [])[0]);
        if (x) discardFromHand(c.gs, c.opp, x); else { c.theirs.value -= 3; log(c.gs, "🎲 Sindri's Bet: −3!"); }
      });
    },
    after: c => { if (!c.loki) { const lp = c.gs.ps[c.mine.card.owner], top = lp.discard.pop(); if (top) { lp.hand.push(top); log(c.gs, `🐍 Loki takes ${cardDef(c.gs, top).name} back from the discard pile.`); } } },
  },
  // --- Noon Knight
  notReal: { after: c => { if (c.me.key === 'noonknight' && c.me.hp > 0) ask1(c, { kind: 'yesno', text: `I'm Not Real: change to ${MK_IDS[(c.me.identity + 1) % 3]}?`, yes: 'Change', no: 'Stay' }, a => { if (a.yes) nextIdentity(c.gs, c.me); }); } },
  alwaysWin: { during: c => {
    const p = c.gs.ps[c.pid];
    if (!p.hand.length) return;
    ask1(c, { kind: 'hand', text: "That's Why I Always Win: discard a card to BOOST this attack?", ids: p.hand.map(x => x.id), min: 0, max: 1 }, a => {
      const x = p.hand.find(k => k.id === (a.cards || [])[0]); if (!x) return;
      c.mine.value += boostOf(c.gs, x); log(c.gs, `🚀 Boost +${boostOf(c.gs, x)}.`); discardFromHand(c.gs, c.pid, x);
    });
  } },
  goodEnough: { after: c => ask1(c, { kind: 'yesno', text: 'Good Enough For Us: draw 2 cards and take 2 damage?', yes: 'Draw 2', no: 'No' }, a => { if (a.yes) { draw(c.gs, c.pid, 2); damage(c.gs, c.me, 2, 'Good Enough For Us'); } }) },
  partILike: { after: c => {
    if (!c.won) return;
    const op = c.gs.ps[c.opp], top = op.deck.slice(0, 3);
    if (!top.length) return;
    ask1(c, { kind: 'cards', text: "That's The Part I Like: discard one of the top 3 cards of their deck?", cards: top, min: 0, max: 1 }, a => {
      const x = top.find(k => k.id === (a.cards || [])[0]); if (!x) return;
      op.deck = op.deck.filter(k => k !== x); op.discard.push(x); log(c.gs, `🗑️ ${cardDef(c.gs, x).name} is discarded from ${op.name}'s deck.`);
    });
  } },
  fist: { after: c => { if (c.won && c.them.hp > 0) moveAsk(c.gs, c.pid, c.them, reachable(c.gs, c.them, 4), `Fist of Khon-shoe: move ${c.them.name} up to 4 spaces.`); } },
  sane: { after: c => ask1(c, { kind: 'yesno', text: 'A Totally Sane Thing To Do: deal 2 damage to both fighters?', yes: 'Do it', no: 'No' }, a => { if (a.yes) { damage(c.gs, c.them, 2, 'Totally Sane'); damage(c.gs, c.me, 2, 'Totally Sane'); } }) },
  pastPresent: { during: c => { const d = c.gs.ps[c.pid].discard; if (d.length) { const b = boostOf(c.gs, d[d.length - 1]); c.mine.value += b; log(c.gs, `⏳ Past and Present: +${b}.`); } } },
  nkFeint: { immediately: c => cancel(c.gs, c.theirs) },
  insanity: { after: c => { const p = c.gs.ps[c.pid]; if (!p.deck.length) return; const x = p.deck.shift(); p.discard.push(x); const b = boostOf(c.gs, x); log(c.gs, `🌀 Insanity discards ${cardDef(c.gs, x).name}: draw ${b}.`); draw(c.gs, c.pid, b); } },
  together: { after: c => { if (c.won) draw(c.gs, c.pid, 1); } },
};
function blindAsk(c, times, done) {
  let left = times;
  const go = () => {
    if (left > 0 && c.gs.ps[c.pid].deck.length) {
      ask1(c, { kind: 'yesno', text: `Blind boost? Your card is worth ${c.mine.value} now.${c.mine.card.key === 'sevenSuns' ? ` Above 7 it becomes 0! (${left} left)` : ''}`, yes: '🔮 Blind boost', no: 'Keep it' }, a => {
        if (a.yes) { c.mine.value += blindBoost(c.gs, c.pid); left--; go(); } else { left = 0; if (done) done(); }
      });
    } else if (done) done();
  };
  go();
}
const uniqueByKey = (gs, cards) => { const seen = new Set(); return cards.filter(x => !seen.has(x.key) && seen.add(x.key)); };
function setCard(gs, side, card) { side.card = card; side.value = card ? cardDef(gs, card).value : 0; side.cancelled = false; }
function nextIdentity(gs, f) { f.identity = (f.identity + 1) % 3; log(gs, `🌗 Noon Knight becomes ${MK_IDS[f.identity]}.`); }

// Schemes: `space`/`target` options are chosen when the card is played; run may ask more
const SCHEMES = {
  neighborhood: { space: (gs, f) => zoneSpaces(gs, f), run: (gs, pid, f, d) => { heal(gs, f, 3); f.space = d.space; } },
  greatPower: { run: (gs, pid) => { gs.attackBonus += 1; draw(gs, pid, 1); actionUp(gs, 'With Great Power'); } },
  esq: { space: (gs, f) => pinned(gs, f) ? [f.space] : freeStarts(gs, f), run: (gs, pid, f, d) => { f.space = d.space; draw(gs, pid, 1); actionUp(gs, 'Esq.'); } },
  leap: { space: (gs, f) => reachable(gs, f, 4, true), run: (gs, pid, f, d) => {
    f.space = d.space;
    if (enemiesOf(gs, pid).some(o => adjacent(o.space, f.space))) actionUp(gs, 'She-Bulk lands next to a foe');
  } },
  jeopardy: { run: (gs, pid, f) => { draw(gs, pid, 2); heal(gs, f, 2); } },
  eye: { run: (gs, pid) => { const p = gs.ps[pid]; p.deck.push(...p.hand); p.hand = []; shuffle(p.deck); draw(gs, pid, 5); actionUp(gs, 'Eye of Ag-a-Lotto'); } },
  realDoctor: { run: (gs, pid, f) => {
    const p = gs.ps[pid];
    if (!p.hand.length) return;
    const targets = [f, ...gs.fighters.filter(x => x.hp > 0 && x !== f && friendly(gs, x.owner, pid) && adjacent(x.space, f.space))];
    ask(gs, pid, { kind: 'hand', text: "No, Really, I'm a Doctor: put a card on top of your deck (heal = its boost).", ids: p.hand.map(x => x.id), min: 1, max: 1 }, a => {
      const c = p.hand.find(x => x.id === a.cards[0]);
      p.hand = p.hand.filter(x => x !== c); p.deck.unshift(c);
      const go = t => heal(gs, t, boostOf(gs, c));
      if (targets.length === 1) go(f);
      else ask(gs, pid, { kind: 'fighter', text: 'Who recovers health?', fighters: targets.map(x => x.id) }, b => go(fighter(gs, b.fighter)));
    });
  } },
  oneInch: { target: (gs, f) => gs.fighters.filter(x => x.hp > 0 && x !== f && adjacent(x.space, f.space)).map(x => x.id), run: (gs, pid, f, d, card) => {
    const t = fighter(gs, d.target);
    damage(gs, t, 2, 'One-Inch Punch');
    if (t && t.hp <= 0) { card.keep = true; gs.ps[pid].hand.push(card); log(gs, '👊 The One-Inch Punch returns to the hand!'); }
  } },
  hooWha: { run: (gs, pid) => {
    actionUp(gs, 'HOO! WHAAAAAA!');
    const p = gs.ps[pid], cards = p.discard.filter(x => cardDef(gs, x).jkd);
    if (cards.length) ask(gs, pid, { kind: 'cards', text: 'HOO! WHAAAAAA!: take a Jeet Kune Do card from your discard pile.', cards, min: 1, max: 1 }, a => { const x = cards.find(k => k.id === a.cards[0]); fromDiscard(gs, pid, x); p.hand.push(x); });
  } },
  bringIt: { run: (gs, pid, f) => {
    actionUp(gs, 'Bring It On');
    const ts = enemiesOf(gs, pid).filter(x => sameZone(x.space, f.space) && !pinned(gs, x));
    if (!ts.length || !freeAdjacent(gs, f.space).length) return;
    ask(gs, pid, { kind: 'fighter', text: "Bring It On: choose an enemy in Brute Lee's zone.", fighters: ts.map(x => x.id) }, a => {
      const t = fighter(gs, a.fighter);
      front(gs, gs => moveAsk(gs, pid, t, freeAdjacent(gs, f.space), `Bring It On: place ${t.name} next to Brute Lee.`, false, 'place'));
    });
  } },
  nunchaku: { run: (gs, pid) => { gs.attackBonus += 1; actionUp(gs, 'Nunchaku'); } },
  child: { run: (gs, pid, f) => {
    const e = elder(gs, pid), k = heroOf(gs, pid);
    const n = (e >= 4 ? 1 : 0) + (e >= 9 ? 3 : 0);
    if (!n || k.hp <= 0) { log(gs, '✨ Not enough Elder Blood yet…'); return; }
    for (const x of gs.fighters.filter(x => x.hp > 0 && x !== k && sameZone(x.space, k.space))) damage(gs, x, n, 'Child of the Elder Flood');
  } },
  unicorn: { run: (gs, pid, f, d, card) => { heal(gs, heroOf(gs, pid), 2); card.keep = true; gs.ps[pid].ongoing.push(card); log(gs, '🦄 The Unicorn Ally stays in play.'); } },
  lure: { run: (gs, pid, f, d, card, sc) => {
    const loki = card.owner === pid;
    if (loki) {
      const ts = enemiesOf(gs, pid).filter(x => !pinned(gs, x));
      if (!ts.length || !freeAdjacent(gs, f.space).length) return;
      ask(gs, pid, { kind: 'fighter', text: "Svaðilfari's Lure: choose an enemy to pull next to Loki.", fighters: ts.map(x => x.id) }, a => {
        const t = fighter(gs, a.fighter); sc.opp = t.owner;
        front(gs, gs => moveAsk(gs, pid, t, freeAdjacent(gs, f.space), `Place ${t.name} next to Loki.`, false, 'place'));
      });
    } else discardRandom(gs, pid, 1);
  } },
  travelers: { space: (gs, f) => reachable(gs, f, 4, true), run: (gs, pid, f, d) => { f.space = d.space; actionUp(gs, 'Travelers of the Night'); } },
  madness: { run: (gs, pid, f) => { heal(gs, f, 2); if (gs.startSpace[f.id] !== f.space) actionUp(gs, 'Madness'); } },
};

// ---------- turn flow ----------
function setup(room) {
  const gs = room.gs;
  gs.fighters = [];
  gs.order.forEach((pid, i) => {
    const p = gs.ps[pid], h = HEROES[p.hero];
    p.deck = shuffle(h.deck.flatMap(d => Array.from({ length: d.n }, () => ({ id: ++gs.cid, key: d.key, owner: pid }))));
    p.hand = []; p.discard = []; p.ongoing = [];
    const hero = { id: `${pid}:h`, owner: pid, hero: true, name: h.name, hp: h.hp, maxHp: h.hp, space: STARTS[i], ranged: h.ranged, color: h.color, key: p.hero };
    if (p.hero === 'noonknight') hero.identity = 0;
    gs.fighters.push(hero);
    if (h.sidekick) {
      const d = s => Math.hypot(s.x - SPACES[hero.space].x, s.y - SPACES[hero.space].y);
      const spot = SPACES.filter(s => s.id !== hero.space && !STARTS.includes(s.id) && !gs.fighters.some(f => f.space === s.id) && sameZone(s.id, hero.space)).sort((a, b) => d(a) - d(b))[0];
      gs.fighters.push({ id: `${pid}:s`, owner: pid, hero: false, name: h.sidekick.name, hp: h.sidekick.hp, maxHp: h.sidekick.hp, space: spot.id, ranged: h.sidekick.ranged, color: h.color, key: p.hero + '-sk' });
    }
    for (let k = 0; k < CONFIG.HAND; k++) draw(gs, pid);
  });
  gs.items = Object.fromEntries(shuffle(ITEMS.slice()).map((it, i) => [ITEM_SPACES[i], it]));
  gs.turn = 0;
  const who = id => `${gs.ps[id].name} (${HEROES[gs.ps[id].hero].name})`;
  if (gs.mode === 'teams') log(gs, `⚔️ Team ${who(gs.order[0])} & ${who(gs.order[2])} vs ${who(gs.order[1])} & ${who(gs.order[3])}. Fight!`);
  else log(gs, `⚔️ ${gs.order.map(who).join(' vs ')}. Fight!`);
  gs.phase = 'busy';
  gs.q.push(startTurn);
  run(gs);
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
  gs.phase = 'busy';
  log(gs, `▶️ ${gs.ps[pid].name}'s turn.`);
  const h = heroOf(gs, pid);
  // She-Bulk: Just Chuck Something
  if (gs.ps[pid].hero === 'shebulk' && h.hp > 0 && gs.ps[pid].hand.length && gs.fighters.some(f => f.hp > 0 && f !== h && sameZone(f.space, h.space))) {
    gs.q.push(gs => ask(gs, pid, { kind: 'hand', text: 'Just Chuck Something: throw a card? It deals damage equal to its boost to a fighter in your zone.', ids: gs.ps[pid].hand.map(x => x.id), min: 0, max: 1 }, a => {
      const card = gs.ps[pid].hand.find(x => x.id === (a.cards || [])[0]);
      if (!card) return;
      const ts = gs.fighters.filter(f => f.hp > 0 && f !== h && sameZone(f.space, h.space));
      ask(gs, pid, { kind: 'fighter', text: `Throw ${cardDef(gs, card).name} (${boostOf(gs, card)} damage) at…`, fighters: ts.map(f => f.id) }, b => {
        discardFromHand(gs, pid, card);
        log(gs, `🪨 She-Bulk chucks ${cardDef(gs, card).name}!`);
        damage(gs, fighter(gs, b.fighter), boostOf(gs, card), 'Just Chuck Something');
      });
    }));
  }
  // Noon Knight: move up to 2 at the start of the turn
  if (h.key === 'noonknight' && h.hp > 0 && h.identity === 0) gs.q.push(gs => moveAsk(gs, pid, h, reachable(gs, h, 2), 'Noon Knight: move up to 2 spaces before your first action?'));
  gs.q.push(gs => { gs.phase = 'action'; });
}

function endAction(gs) {
  const pid = gs.order[gs.turn];
  gs.combat = null;
  if (isOut(gs, pid)) { gs.q.push(nextTurn); return; }
  gs.actions -= 1;
  if (gs.actions > 0) { gs.phase = 'action'; return; }
  gs.q.push(...endTurnSteps(gs, pid));
}
function endTurnSteps(gs, pid) {
  const h = heroOf(gs, pid), p = gs.ps[pid];
  return [
    gs => { if (h.key === 'brutelee' && h.hp > 0) moveAsk(gs, pid, h, reachable(gs, h, 1), 'Be Like Water: move Brute Lee 1 space?'); },
    gs => { if (p.ongoing.length && p.hand.length >= 5) { for (const c of p.ongoing) p.discard.push(c); p.ongoing = []; log(gs, '🦄 The Unicorn Ally leaves (5+ cards in hand).'); } },
    gs => { if (h.key === 'noonknight' && h.hp > 0) nextIdentity(gs, h); },
    gs => { const n = p.hand.length - CONFIG.HAND_LIMIT; if (n > 0) ask(gs, pid, { kind: 'hand', text: `Hand limit: discard ${n} card${n > 1 ? 's' : ''}.`, ids: p.hand.map(x => x.id), min: n, max: n }, a => { for (const id of a.cards) discardFromHand(gs, pid, p.hand.find(x => x.id === id)); }); },
    nextTurn,
  ];
}
function nextTurn(gs) {
  if (gs.phase === 'over') return;
  gs.tookTurn.includes(gs.order[gs.turn]) || gs.tookTurn.push(gs.order[gs.turn]);
  for (let k = 0; k < gs.order.length; k++) { gs.turn = (gs.turn + 1) % gs.order.length; if (!isOut(gs, gs.order[gs.turn])) break; }
  gs.q.push(startTurn);
}

// Attack targets: enemies adjacent, or anywhere in the same zone for ranged fighters.
// Free-for-all, first turn: only the next player or players who already had a turn.
function targets(gs, f) {
  const first = gs.mode === 'ffa' && gs.order.length > 2 && !gs.tookTurn.includes(f.owner);
  return enemiesOf(gs, f.owner).filter(o => (adjacent(f.space, o.space) || (f.ranged && sameZone(f.space, o.space)))
    && (!first || gs.tookTurn.includes(o.owner) || o.owner === nextAlive(gs, f.owner)));
}
function playOptions(gs, pid, c) {
  const def = cardDef(gs, c), out = [];
  for (const f of fightersOf(gs, pid)) {
    if (!canUse(f, def)) continue;
    if (def.type === 'scheme') {
      const sc = SCHEMES[c.key], o = { id: f.id, spaces: sc.space ? sc.space(gs, f) : null, targets: sc.target ? sc.target(gs, f) : null };
      if (!o.targets || o.targets.length) out.push(o);
    } else if (def.type !== 'defense') { const t = targets(gs, f).map(o => o.id); if (t.length) out.push({ id: f.id, targets: t }); }
  }
  return out;
}

// ---------- combat ----------
function ctxFor(gs, side, extra = {}) {
  const cb = gs.combat, att = side === cb.att;
  const me = anyFighter(gs, cb.attFighter), them = anyFighter(gs, cb.defFighter);
  return { gs, pid: side.pid, opp: (att ? cb.def : cb.att).pid, me: att ? me : them, them: att ? them : me, mine: side, theirs: att ? cb.def : cb.att,
    loki: side.card && side.card.owner === side.pid, ...extra };
}
function runFx(gs, side, step, extra) {
  if (!side.card || side.cancelled) return;
  const fx = FX[side.card.key];
  if (fx && fx[step]) fx[step](ctxFor(gs, side, extra));
}
function combatSteps(gs) {
  const cb = gs.combat, { att, def } = cb;
  return [
    gs => {
      att.attacker = true;
      setCard(gs, att, att.card); setCard(gs, def, def.card);
      cb.revealed = true;
      log(gs, `🃏 Reveal: ${cardDef(gs, att.card).name} (${att.value})${def.card ? ` vs ${cardDef(gs, def.card).name} (${def.value})` : ' vs no defense'}.`);
    },
    gs => runFx(gs, def, 'immediately'), gs => runFx(gs, att, 'immediately'),
    gs => runFx(gs, def, 'during'), gs => runFx(gs, att, 'during'),
    gs => {
      const me = anyFighter(gs, cb.attFighter), them = anyFighter(gs, cb.defFighter);
      for (const side of [att, def]) if (side.item && side.card) side.value += side.item.value;
      if (att.card && me.hero && gs.attackBonus) att.value += gs.attackBonus;
      if (att.card && me.key === 'noonknight' && me.identity === 1) att.value += 2;      // Khon-shoe
      if (def.card && them.key === 'noonknight' && them.identity === 2) def.value += 1;  // Mr. Nite
      att.final = att.card && !att.ignored ? Math.max(0, att.value) : 0;
      def.final = def.card && !def.ignored ? Math.max(0, def.value) : 0;
      let dmg = Math.max(0, att.final - def.final);
      if (def.cap != null) dmg = Math.min(dmg, def.cap);
      cb.dmg = dmg;
      cb.result = { attValue: att.final, defValue: def.card ? def.final : null, dmg };
      damage(gs, them, dmg, 'combat');
    },
    gs => runFx(gs, def, 'after', { won: cb.dmg === 0, dmg: 0, dmgTaken: cb.dmg }),
    gs => runFx(gs, att, 'after', { won: cb.dmg > 0, dmg: cb.dmg, dmgTaken: 0 }),
    // Unicorn Ally: draw after each combat your fighter is in
    gs => { for (const side of [att, def]) { const n = gs.ps[side.pid].ongoing.length; if (n && !isOut(gs, side.pid)) { log(gs, `🦄 ${gs.ps[side.pid].name} draws (Unicorn Ally).`); draw(gs, side.pid, n); } } },
    // Doctor Weird's Shady Pact, once everything else is done
    ...[def, att].map(side => gs => {
      const f = anyFighter(gs, side === att ? cb.attFighter : cb.defFighter);
      if (!side.card || !f.hero || f.key !== 'docweird' || f.hp <= 1) return;
      ask(gs, side.pid, { kind: 'yesno', text: 'Shady Pact: Doctor Weird takes 1 damage to put the card he played on the bottom of your deck and draw a card.', yes: 'Make the pact (−1 ❤️)', no: 'No thanks' }, a => {
        if (!a.yes) return;
        damage(gs, f, 1, 'Shady Pact');
        if (gs.phase === 'over') return;
        side.card.keep = true; gs.ps[side.pid].deck.push(side.card);
        log(gs, '🤝 Doctor Weird makes a Shady Pact and keeps his card.');
        draw(gs, side.pid, 1);
      });
    }),
    gs => {
      for (const side of [att, def]) {
        if (!side.card) continue;
        if (side.card.keep) { delete side.card.keep; continue; }
        cardDone(gs, side.pid, side.card, (side === att ? def : att).pid);
      }
      gs.lastCombat = { id: ++gs.eventId, ...cb.result, attacker: att.pid, defender: def.pid, attFighter: cb.attFighter, defFighter: cb.defFighter,
        attCard: att.card ? { key: att.card.key, owner: att.card.owner } : null, defCard: def.card ? { key: def.card.key, owner: def.card.owner } : null };
    },
    endAction,
  ];
}

// ---------- public interface ----------
module.exports = {
  id: 'unmatched',
  name: 'Unmatched',
  min: 2,
  max: 4,
  HEROES, SPACES, ADJ, STARTS, ITEMS, CONFIG,
  _internals: { reachable, targets, playOptions, elder, moveValue },

  start(room) {
    const n = room.players.length;
    const mode = n === 2 ? 'duel' : n === 3 ? 'ffa' : (room.options && room.options.mode === 'teams' ? 'teams' : 'ffa');
    // teams sit in alternating order: A, B, A, B
    const order = shuffle(room.players.map(p => p.id));
    const ps = {}, team = {};
    order.forEach((id, i) => { const p = room.players.find(x => x.id === id); ps[id] = { name: p.name, hero: null, deck: [], hand: [], discard: [], ongoing: [], color: PCOLORS[i] }; team[id] = mode === 'teams' ? i % 2 : i; });
    room.gs = { mode, order, ps, team, phase: 'pick', fighters: [], items: {}, turn: 0, turnId: 0, actions: 0, attackBonus: 0, pinned: [], noDraw: [], startSpace: {},
      combat: null, pending: null, cont: null, q: [], out: [], tookTurn: [], cid: 0, eventId: 0, lastCombat: null, lastScheme: null, winner: null, winners: [], log: [] };
    log(room.gs, `🎭 ${mode === 'duel' ? '1 vs 1' : mode === 'ffa' ? 'Free-for-all' : '2 vs 2'}! Choose your heroes. ${ps[order[0]].name} picks first.`);
  },

  action(room, me, type, d = {}) {
    const gs = room.gs, pid = me.id, p = gs.ps[pid];
    if (!p) return 'You are not in this fight.';
    if (type === 'restart') {
      if (pid !== room.hostId) return 'Only the host can restart.';
      if (gs.phase !== 'over') return 'The fight is still going.';
      return module.exports.start(room);
    }
    if (gs.phase === 'over') return 'The fight is over.';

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
      gs.phase = 'busy';
      gs.q.push(...combatSteps(gs));
      return run(gs);
    }

    // answering a question
    if (type === 'choose') {
      const pe = gs.pending;
      if (gs.phase !== 'pending' || !pe || pe.pid !== pid) return 'Nothing to choose.';
      const a = {};
      switch (pe.kind) {
        case 'yesno': a.yes = !!d.yes; break;
        case 'options': if (!(d.option >= 0 && d.option < pe.options.length)) return 'Pick an option.'; a.option = +d.option; break;
        case 'hand': case 'cards': {
          const ids = (d.cards || []).map(Number), pool = pe.kind === 'hand' ? pe.ids : (pe.allowed || pe.cards.map(c => c.id));
          if (ids.length < pe.min || ids.length > pe.max || new Set(ids).size !== ids.length || !ids.every(id => pool.includes(id))) return pe.min === pe.max ? `Pick ${pe.min} card${pe.min > 1 ? 's' : ''}.` : 'Pick the cards you want.';
          a.cards = ids; break;
        }
        case 'fighter': if (d.skip && pe.optional) { a.skip = true; break; } if (!pe.fighters.includes(d.fighter)) return 'Pick a highlighted fighter.'; a.fighter = d.fighter; break;
        case 'space': if (d.skip && pe.optional) { a.skip = true; break; } if (!pe.spaces.includes(+d.space)) return 'Pick a highlighted space.'; a.space = +d.space; break;
        default: return 'Nothing to choose.';
      }
      const cont = gs.cont;
      gs.pending = null; gs.cont = null; gs.phase = 'busy';
      cont(a);
      return run(gs);
    }

    if (gs.order[gs.turn] !== pid) return "It's not your turn.";
    if (gs.phase !== 'action') return 'Finish what you are doing first.';

    if (type === 'maneuver') {
      // { boost: cardId|null, moves: [{ fighter, space }] } — draw first, then move each fighter in order
      gs.phase = 'busy';
      draw(gs, pid, 1);
      if (gs.phase === 'over') return;
      let move = moveValue(gs, pid);
      if (d.boost != null) {
        const c = p.hand.find(x => x.id === +d.boost);
        if (c) { move += boostOf(gs, c); log(gs, `🚀 ${p.name} boosts movement by ${boostOf(gs, c)}.`); discardFromHand(gs, pid, c); }
      }
      const done = new Set();
      for (const m of d.moves || []) {
        const f = fighter(gs, m.fighter);
        if (!f || f.owner !== pid || done.has(f.id)) continue;
        if (!reachable(gs, f, move).includes(+m.space)) continue;
        f.space = +m.space; done.add(f.id);
      }
      log(gs, `🧭 ${p.name} maneuvers.`);
      gs.q.push(endAction);
      return run(gs);
    }

    if (type === 'scheme') {
      const card = p.hand.find(c => c.id === +d.card), f = fighter(gs, d.fighter);
      const def = card && cardDef(gs, card);
      if (!card || def.type !== 'scheme') return 'Pick a scheme card.';
      if (!f || f.owner !== pid || !canUse(f, def)) return "That fighter can't play this card.";
      const sc = SCHEMES[card.key];
      if (sc.space && !sc.space(gs, f).includes(+d.space)) return 'Pick a highlighted space.';
      if (sc.target && !sc.target(gs, f).includes(d.target)) return 'Pick a highlighted fighter.';
      p.hand = p.hand.filter(c => c !== card);
      log(gs, `📜 ${p.name} plays ${def.name}.`);
      gs.lastScheme = { id: ++gs.eventId, key: card.key, owner: card.owner, pid };
      const ctx = { opp: null };
      gs.phase = 'busy';
      gs.q.push(
        gs => sc.run(gs, pid, f, { space: +d.space, target: d.target }, card, ctx),
        gs => { if (card.keep) { delete card.keep; return; } cardDone(gs, pid, card, ctx.opp || (gs.order.length === 2 ? gs.order.find(id => id !== pid) : null)); },
        endAction);
      return run(gs);
    }

    if (type === 'item') {
      const f = fighter(gs, d.fighter), it = f && gs.items[f.space];
      if (!f || f.owner !== pid || !it || it.kind !== 'scheme') return 'No scheme item here.';
      delete gs.items[f.space];
      log(gs, `🎁 ${f.name} uses ${it.name}.`);
      gs.phase = 'busy';
      if (it.key === 'bagel') draw(gs, pid, 2);
      if (it.key === 'lawbook') heal(gs, f, 3);
      if (it.key === 'ring') { draw(gs, pid, 1); gs.actions += 1; }
      gs.q.push(endAction);
      return run(gs);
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
      gs.combat = { attFighter: f.id, defFighter: t.id, att: { pid, card, item }, def: { pid: t.owner, card: null, item: null }, revealed: false };
      log(gs, `⚔️ ${f.name} attacks ${t.name}!`);
      gs.phase = 'defend';
      return;
    }
    return 'Unknown action.';
  },

  onRemove(room, pid) {
    const gs = room.gs;
    if (gs.phase === 'over' || !gs.ps[pid]) return;
    log(gs, `🚪 ${gs.ps[pid].name} left the fight.`);
    if (gs.phase === 'pick') { gs.phase = 'over'; gs.winners = []; gs.winner = null; return; }
    const h = heroOf(gs, pid);
    for (const f of gs.fighters) if (f.owner === pid) f.hp = 0;
    if (!gs.out.includes(pid)) gs.out.push(pid);
    defeated(gs, { ...h, hp: 0, name: h.name, hero: true, owner: pid });
    if (gs.phase === 'over') return;
    // if they were in the middle of something, move on
    if (gs.pending && gs.pending.pid === pid) { gs.pending = null; gs.cont = null; gs.phase = 'busy'; run(gs); }
    if (gs.combat && gs.phase === 'defend' && gs.combat.def.pid === pid) { gs.ps[gs.combat.att.pid].hand.push(gs.combat.att.card); gs.combat = null; gs.phase = 'action'; }
    if (gs.order[gs.turn] === pid && gs.phase !== 'over') { gs.pending = null; gs.cont = null; gs.q = [nextTurn]; gs.phase = 'busy'; run(gs); }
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
      pending = { ...gs.pending, mine: gs.pending.pid === pid };
      if (pending.cards) pending.cards = pending.mine ? pending.cards.map(cardView) : undefined;
    }
    const mate = gs.mode === 'teams' ? gs.order.find(id => id !== pid && gs.team[id] === gs.team[pid]) : null;
    return {
      mode: gs.mode, phase: gs.phase, turn: gs.order[gs.turn], turnId: gs.turnId, actions: gs.actions, attackBonus: gs.attackBonus,
      winner: gs.winner, winners: gs.winners, out: gs.out, team: gs.team, tookTurn: gs.tookTurn,
      order: gs.order, board: { spaces: SPACES, adj: ADJ, starts: STARTS }, items: gs.items, heroes: HEROES, pinned: gs.pinned, startSpace: gs.startSpace,
      fighters: gs.fighters.map(f => ({ ...f })),
      hand: me && me.hero ? me.hand.map(c => myTurn ? { ...cardView(c), play: playOptions(gs, pid, c) } : cardView(c)) : [],
      move: me && me.hero ? moveValue(gs, pid) : 0,
      mateHand: mate && gs.ps[mate].hero ? gs.ps[mate].hand.map(cardView) : null,
      players: gs.order.map(id => { const p = gs.ps[id]; return { id, name: p.name, hero: p.hero, color: p.color, connected: conn(id), handCount: p.hand.length, deckCount: p.deck.length,
        discard: p.discard.map(cardView), ongoing: p.ongoing.map(cardView), elder: p.hero ? elder(gs, id) : 0, tricks: p.hero ? tricksIn(gs, id) : 0 }; }),
      // the attacker's card is face down until the defender answers; Spidey-Tingle shows its printed value early
      combat: cb ? {
        attacker: cb.att.pid, defender: cb.def.pid, attFighter: cb.attFighter, defFighter: cb.defFighter, revealed: cb.revealed,
        att: sideView(cb.att, cb.revealed || cb.att.pid === pid), def: sideView(cb.def, cb.revealed),
        attValue: cb.revealed ? cb.att.value : null, defValue: cb.revealed && cb.def.card ? cb.def.value : null,
        tingle: !cb.revealed && cb.def.pid === pid && anyFighter(gs, cb.defFighter).key === 'spiderdude' ? cardDef(gs, cb.att.card).value : null,
        attItem: cb.att.item, result: cb.result || null,
      } : null,
      lastCombat: gs.lastCombat, lastScheme: gs.lastScheme,
      pending,
      log: gs.log.slice(-40),
    };
  },
};
