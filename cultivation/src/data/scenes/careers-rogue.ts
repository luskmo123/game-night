// ROGUE CAREERS: alchemist, talisman maker, bounty hunter, tomb robber. Ways to live past the first layer
// without a sect. Every one of them pays in stones and costs in blood; the alchemist's ladder ends at the
// one thing every rogue wants and no sect will sell: a Foundation Pill you made yourself.
import { defineScene, goto, check, coins, hurt, remember, stat, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, chance, randInt, rand } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, takePill, addTaint, inFoundation, inCore } from '../../engine/cultivation';
import { learnHere, knows } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { remembered } from '../../engine/enemies';
import { ARTS } from '../arts';
import { defineCareer, career, rankOf, startCareer, gainXp, riseAction, alive } from '../careers';
import { person, giveManual } from './sect-common';
import { stonesWord } from './foundation';
import { after } from './flow';

const back = (s: GameState, p = 0.25) => after(s, s.location === 'county' ? 'village' : s.location, p);
const free = (s: GameState) => !s.sect && !s.combat;
const st = (s: GameState) => stonesWord(s);
const deep = (s: GameState) => inFoundation(s) || inCore(s) ? 16 : layerOf(s);

// ================= ALCHEMIST =================
defineCareer({ id: 'alchemist', name: 'alchemist', ranks: ['fire-keeper', 'pill-maker', 'alchemist', 'master alchemist'], need: [6, 16, 34],
  rise: s => stat(s, 'comprehension') + s.char.learning / 3, places: ['blackmarsh'],
  riseText: (r, s) => !alive(s, 'ma') ? `Nobody is left to tell you, so you tell yourself: ${r}. You put your own mark on the pills.` : r === 'master alchemist' ? 'Furnace Ghost Ma watches your last batch come out of the fire, smells it, and laughs until he coughs. "Now you can kill yourself properly," he says. "With the big one."' : `Ma lets you put your own mark on the pills now: ${r}.` });
defineEvent({ id: 'crMa', scene: 'cr.ma', pool: 'blackmarsh', weight: 4, once: true, cond: s => free(s) && layerOf(s) >= 1 && !career(s, 'alchemist') });
defineScene({
  id: 'cr.ma',
  enter: s => { person(s, 'ma', 'Furnace Ghost Ma', 'male', 140, 'alchemist', 'mad', 190, 'blackmarsh'); say(s, 'Behind the last stall there is a man with no eyebrows, no eyelashes, and burn scars where his beard should be, crouched over a cracked bronze furnace. They call him Furnace Ghost Ma. He blew up a whole hall of alchemists on a mountain of chimneys, they say, and walked out of the fire. "You," he says, without looking up. "Keep this fire exactly this size for a month and I will teach you something."', 'narr', 'npc-ma'); },
  choices: () => [
    { id: 'yes', style: 'plain', text: 'Keep the fire', run: s => { startCareer(s, 'alchemist'); remember(s, s.npcs.ma, 'kept my fire', 8); say(s, 'A month of a fire exactly the size of a fist. When it is over, your eyebrows are gone too.'); pass(s, 1); if (s.dead) return; back(s, 0); } },
    { id: 'no', style: 'withdraw', text: 'Walk on', run: s => { say(s, 'Behind you, something in his furnace goes off with a sound like a slammed door. He laughs.'); back(s, 0); } },
  ],
});
const ALCHEMIST: ChoiceDef[] = [
  { id: 'brew', style: 'bargain', text: s => `Refine a batch of breath pills (a month, ${s.char.herbs.length ? 'one herb' : `3 ${st(s)} of herbs`})`, show: s => !!career(s, 'alchemist') && s.location === 'blackmarsh' && free(s),
    req: s => !s.char.herbs.length && s.char.stones < 3 ? 'Requires: a herb, or 3' : null, hint: 'Pills to sell, or to swallow. Furnaces explode.', run: s => {
      const r = rankOf(s, 'alchemist'), h = s.char.herbs.length ? s.char.herbs.shift()! : null; if (!h) s.char.stones -= 3;
      pass(s, 1); if (s.dead) return;
      if (chance(s, 0.12 - r * 0.02)) { say(s, 'The furnace lid lifts off and goes through the roof. So, briefly, do you.', 'death'); if (hurt(s, randInt(s, 8, 22), 'Killed by an exploding pill furnace')) return; back(s, 0); return; }
      if (!check(s, stat(s, 'comprehension') + career(s, 'alchemist')!.xp + r * 10 + (h ? Math.min(30, h.years / 5) : 0), 55)) { say(s, `A month of work comes out as black slag that smells of burnt hair.${alive(s, 'ma') ? ' Ma eats a piece to see what went wrong.' : ''}`); gainXp(s, 'alchemist', 1); back(s, 0.2); return; }
      gainXp(s, 'alchemist', 3); goto(s, 'cr.batch', { n: 2 + r * 2 });
    } },
  { id: 'purgepill', style: 'bargain', text: s => `Refine an ash-washing pill (a season, 15 ${st(s)})`, show: s => rankOf(s, 'alchemist') >= 2 && s.location === 'blackmarsh' && free(s) && s.char.taint >= 10,
    req: s => s.char.stones < 15 ? 'Requires: 15' : null, hint: 'It scours the grey out. Some of you goes with it.', run: s => {
      s.char.stones -= 15; pass(s, 3); if (s.dead) return;
      if (check(s, stat(s, 'comprehension') + rankOf(s, 'alchemist') * 10, 60)) { s.char.pills.purge = (s.char.pills.purge || 0) + 1; say(s, `A white pill that smells of nothing at all.${alive(s, 'ma') ? ' Ma sniffs it and nods, which from him is a hymn.' : ''}`); learnHere(s, 'item.purge_pill', 'experience'); }
      else say(s, 'It comes out grey. You throw it in the marsh, where it belongs.');
      gainXp(s, 'alchemist', 3); back(s, 0.2);
    } },
  { id: 'bigpill', style: 'force', text: s => `Try to refine a Foundation Pill (a year: three old herbs and 30 ${st(s)})`, show: s => rankOf(s, 'alchemist') >= 3 && s.location === 'blackmarsh' && free(s) && knows(s, 'item.foundation_pill'),
    req: s => s.char.herbs.filter(h => h.years >= 60).length < 3 ? 'Requires: three herbs of sixty years or more' : s.char.stones < 30 ? 'Requires: 30' : null,
    hint: 'No sect will sell you one. Most who try this die at the furnace.', run: s => {
      s.char.stones -= 30;
      const old = s.char.herbs.filter(h => h.years >= 60).sort((a, b) => b.years - a.years).slice(0, 3);
      s.char.herbs = s.char.herbs.filter(h => !old.includes(h));
      pass(s, 12, { quiet: true }); if (s.dead) return;
      const quality = old.reduce((n, h) => n + h.years, 0) / 30;
      if (chance(s, 0.2)) { say(s, 'In the eleventh month the furnace screams. You know that sound. You do not get away from it in time.', 'death'); if (hurt(s, randInt(s, 25, 60), 'Killed refining a Foundation Pill')) return; }
      if (check(s, stat(s, 'comprehension') + quality + career(s, 'alchemist')!.xp / 2, 95)) {
        s.char.pills.foundation = (s.char.pills.foundation || 0) + 1; say(s, 'A pill the size of a lotus seed, with nine faint rings in it, sitting in the bottom of the furnace like something asleep.' + (alive(s, 'ma') ? ' Ma will not touch it. "That is yours," he says. "They will kill you for it. Don\'t let them."' : ''), 'warm');
        chronicle(s, 'Refined a Foundation Pill with my own hands.'); learnHere(s, 'item.foundation_pill', 'experience');
      } else say(s, `A year of fire and three old roots, and the furnace gives you back ash.${alive(s, 'ma') ? ' Ma pats your shoulder. It is the first time he has touched you.' : ''}`);
      gainXp(s, 'alchemist', 6); back(s, 0);
    } },
  riseAction('alchemist', s => back(s, 0)),
];
defineScene({
  id: 'cr.batch',
  enter: s => say(s, `${s.scene.data!.n} grey-green pills, warm, smelling of river mud and something sweet underneath. Good enough to sell. Good enough to swallow.`),
  choices: () => [
    { id: 'sell', style: 'bargain', text: s => `Sell them (${s.scene.data!.n * 2} ${st(s)})`, run: s => { s.char.stones += s.scene.data!.n * 2; say(s, 'They are gone from the stall by evening. So is the man who bought most of them. You hope he lives.'); back(s, 0); } },
    { id: 'eat', style: 'force', text: 'Swallow them yourself', run: s => { takePill(s, 30 * s.scene.data!.n, 3 * s.scene.data!.n); if (s.dead) return; say(s, 'They go down like hot stones and spread out cold.'); back(s, 0); } },
  ],
});
defineEvent({ id: 'crPillThief', scene: 'cr.thief', pool: 'blackmarsh', weight: 2, cooldown: 36, cond: s => rankOf(s, 'alchemist') >= 2 && free(s) });
defineScene({
  id: 'cr.thief',
  enter: s => say(s, 'Someone has been in your workshop. Your formula book is gone. In its place: a single copper coin, which in the marsh means "I know where you sleep".'),
  choices: () => [
    { id: 'hunt', style: 'force', text: 'Find out who', run: s => { if (check(s, stat(s, 'sense') + layerOf(s) * 3, 60)) { say(s, 'A pill-seller three stalls down, using your recipes and your mark. He sees you coming.'); startFight(s, 'rogue', { ...cultivatorStats(Math.max(1, layerOf(s))), data: { pillThief: true } }); return; } say(s, 'You never find out. For a year your pills turn up under someone else\'s mark.'); back(s, 0); } },
    { id: 'let', style: 'withdraw', text: 'Write the book again from memory', run: s => { pass(s, 2); if (s.dead) return; say(s, 'It takes two months. The second book is better than the first.'); gainXp(s, 'alchemist', 3); back(s, 0); } },
  ],
});

// ================= TALISMAN MAKER =================
defineCareer({ id: 'talisman', name: 'talisman maker', ranks: ['ink-grinder', 'talisman drawer', 'talisman master'], need: [5, 15],
  rise: s => stat(s, 'comprehension') + s.char.learning / 2, places: ['blackmarsh'],
  riseText: (r, s) => !alive(s, 'zhu') ? `You draw on real paper now, with your own brush. Nobody shouts at you about the strokes any more. You miss it: ${r}.` : r === 'talisman master' ? 'Aunty Zhu gives you her own brush. Then she takes it back, and gives you a worse one. "That one is mine," she says. "Earn your own."' : 'Aunty Zhu lets you draw on real paper now, with real cinnabar, which costs more than you do.' });
defineEvent({ id: 'crZhu', scene: 'cr.zhu', pool: 'blackmarsh', weight: 4, once: true, cond: s => free(s) && layerOf(s) >= 1 && !career(s, 'talisman') });
defineScene({
  id: 'cr.zhu',
  enter: s => { person(s, 'zhu', 'Aunty Zhu', 'female', 90, 'talisman maker', 'blunt', 150, 'blackmarsh'); say(s, 'A small fierce woman at a stall hung with yellow paper is shouting at a customer for holding a talisman upside down. When he has gone, she points her brush at you. "You. Can you sit still? Can you hold your breath for a whole character? Grind ink for me and we will see."', 'narr', 'npc-zhu'); },
  choices: () => [
    { id: 'yes', style: 'plain', text: 'Grind her ink', run: s => { startCareer(s, 'talisman'); remember(s, s.npcs.zhu, 'ground my ink', 8); say(s, 'A month of grinding cinnabar until your fingers are red to the second knuckle. On the last day she lets you draw one stroke. She burns it.'); pass(s, 1); if (s.dead) return; back(s, 0); } },
    { id: 'no', style: 'withdraw', text: 'Walk on', run: s => { say(s, 'She is already shouting at the next customer.'); back(s, 0); } },
  ],
});
const TALISMAN: ChoiceDef[] = [
  { id: 'draw', style: 'plain', text: s => `Draw talismans (a month, 2 ${st(s)} of cinnabar)`, show: s => !!career(s, 'talisman') && s.location === 'blackmarsh' && free(s), req: s => s.char.stones < 2 ? 'Requires: 2' : null,
    hint: 'One wrong stroke and the paper burns, and sometimes your hand with it.', run: s => {
      const r = rankOf(s, 'talisman'); s.char.stones -= 2; pass(s, 1); if (s.dead) return;
      if (!check(s, stat(s, 'comprehension') + career(s, 'talisman')!.xp * 2 + r * 10, 55)) { say(s, 'The last stroke wavers. The whole sheet goes up in your hands.'); s.char.health = Math.max(1, s.char.health - 4); gainXp(s, 'talisman', 1); back(s, 0.2); return; }
      const kinds = r === 0 ? ['fire'] : r === 1 ? ['fire', 'shield'] : ['fire', 'shield', 'escape', 'bell'];
      const k = pick(s, kinds), n = 1 + (r >= 1 ? 1 : 0);
      s.char.talismans[k] = (s.char.talismans[k] || 0) + n; s.char.stones += r * 2 + 1; gainXp(s, 'talisman', 2);
      say(s, `${n === 1 ? 'One' : 'Two'} good ${k} talisman${n === 1 ? '' : 's'} for yourself, and a few more for the stall.`); back(s, 0.2);
    } },
  riseAction('talisman', s => back(s, 0)),
];
defineEvent({ id: 'crOrder', scene: 'cr.order', pool: 'blackmarsh', weight: 2, once: true, cond: s => rankOf(s, 'talisman') >= 1 && free(s) });
defineScene({
  id: 'cr.order',
  enter: s => say(s, 'A woman with a veil orders twenty escape talismans, paid in advance, to be ready by the new moon. Twenty is enough for a whole band to vanish after something. On the new moon, the Black Marsh treasury is going to be very full.'),
  choices: () => [
    { id: 'make', style: 'ruthless', text: 'Make them', run: s => { pass(s, 1); if (s.dead) return; s.char.stones += 30; s.char.karma += 1; say(s, 'On the new moon the treasury is robbed and three guards die. Twenty people vanish. The market hangs a stall-keeper who had nothing to do with it.'); back(s, 0); } },
    { id: 'warn', style: 'mercy', text: 'Warn the market guards', run: s => { say(s, 'The guards wait. Nine of the band die at the treasury door. The woman with the veil is not among them. She will remember your stall.'); remembered(s, { id: `veil:${s.t}`, name: 'the woman with the veil', why: 'you sold her band to the guards', grudge: true, layer: deep(s) + 1, growth: 1.1 }); s.char.stones += 10; back(s, 0); } },
  ],
});

// ================= BOUNTY HUNTER =================
defineCareer({ id: 'bounty', name: 'bounty hunter', ranks: ['nobody', 'a name on the board', 'feared', 'Black Marsh legend'], need: [2, 8, 18],
  rise: s => s.char.martial / 2 + layerOf(s) * 4 + stat(s, 'daoHeart') / 3, places: ['blackmarsh'],
  riseText: r => r === 'Black Marsh legend' ? 'Bounties are taken down from the board when you walk past it. Their targets have heard you are coming, and have left.' : r === 'feared' ? 'People step off the bridges when you cross them.' : 'Somebody writes your name on the board, in the corner, as a hunter. It is spelled wrong.' });
const BOUNTY: ChoiceDef[] = [
  { id: 'board', style: 'force', text: 'Take a bounty from the board', show: s => s.location === 'blackmarsh' && free(s) && layerOf(s) >= 2, hint: 'Killers, thieves, deserters, and people who owe the wrong people. Someone always remembers them.', run: s => {
    startCareer(s, 'bounty'); const r = rankOf(s, 'bounty');
    const l = Math.max(1, deep(s) + randInt(s, -2, r >= 2 ? 2 : 1));
    pass(s, 1); if (s.dead) return;
    say(s, pick(s, ['A deserter from one of the mountain sects, hiding in a reed farmer\'s barn.', 'A woman who poisoned a whole stall-family over a debt.', 'A man who sells fake pills to children. He is better at fighting than at pills.', 'A name with no crime written next to it. Just a price.']));
    startFight(s, 'bountyMark', { ...cultivatorStats(l), data: { reward: 6 + l * 3 + r * 4 } });
  } },
  riseAction('bounty', s => back(s, 0)),
];
defineFoe({
  id: 'bountyMark', name: 'the name from the board', kind: 'cultivator', power: 60, hp: 55, speed: 56, layer: 2, lethal: true, human: true, talk: 'plead', fleesAt: 0.12,
  trick: 'Throw your cloak over their head', deathCause: 'Killed by the name on the bounty board', avenger: 'whoever loved them',
  hits: ['They fight like someone with nothing left to lose. They have nothing left to lose.', 'A knife from a sleeve.', 'Qi slams into your chest like a door.'],
  misses: ['You saw that one coming. You have seen a lot of them.', 'They are tired of running.'],
  end: (s, how, data) => {
    if (how === 'killed' || how === 'won' || how === 'robbed') { s.char.stones += data?.reward || 8; gainXp(s, 'bounty', 2); say(s, `The board pays ${data?.reward || 8} ${st(s)}. Nobody asks how. A clerk wipes the name off with his sleeve.`); }
    else if (how === 'spared') say(s, 'You let them go. The board does not pay for mercy. Somebody else will take the bounty next week.');
    else if (how === 'foeFled') { const half = Math.ceil((data?.reward || 8) / 2); s.char.stones += half; gainXp(s, 'bounty', 1); say(s, `They get away, bleeding, and leave a trail the whole marsh can follow. The board pays half: ${half} ${st(s)}. Somebody else will finish it.`); }
    else if (how === 'fled') say(s, 'You run. Your name on the board gets a small mark next to it. Everyone knows what the mark means.');
    else say(s, 'They get away. The bounty goes up.');
    back(s, 0);
  },
});
defineEvent({ id: 'crMyBounty', scene: 'cr.mybounty', pool: 'blackmarsh', weight: 3, cooldown: 60, cond: s => rankOf(s, 'bounty') >= 2 && free(s) });
defineScene({
  id: 'cr.mybounty',
  enter: s => say(s, 'Your own name is on the board this morning. Not in the corner, as a hunter. In the middle, with a price beside it. Somebody you hunted had somebody.', 'narr', 'bountyboard'),
  choices: () => [
    { id: 'wait', style: 'force', text: 'Stay, and let them come', run: s => { say(s, 'They come on the third night: two of them, from opposite ends of the bridge.'); startFight(s, 'bountyMark', { ...cultivatorStats(deep(s) + 1), data: { reward: 25 } }); } },
    { id: 'pay', style: 'bargain', text: s => `Pay the board to take it down (30 ${st(s)})`, req: s => s.char.stones < 30 ? 'Requires: 30' : null, run: s => { s.char.stones -= 30; say(s, 'The clerk wipes your name off with his sleeve, just like the others. The person who posted it will know. They will post it again somewhere else.'); back(s, 0); } },
    { id: 'leave', style: 'withdraw', text: 'Leave the Black Marsh for a while', run: s => { say(s, 'You go. The price stays up.'); s.location = 'riverfork'; after(s, 'riverfork', 0); } },
  ],
});

// ================= TOMB ROBBER =================
defineCareer({ onRise: (s, r) => { if (r === 2) s.char.items.push('One-Eyed Lou\'s map of the Ten Thousand Corpse Mountains'); }, id: 'tomb', name: 'tomb robber', ranks: ['grave digger', 'grave robber', 'tomb breaker'], need: [5, 14],
  rise: s => stat(s, 'sense') + stat(s, 'luck') / 2, places: ['village', 'county', 'riverfork'],
  riseText: (r, s) => r === 'tomb breaker' ? (alive(s, 'lou') ? 'One-Eyed Lou gives you his map of the Ten Thousand Corpse Mountains. "I never went," he says. "That is why I still have one eye."' : 'In a dead grave-robber\'s pack you find a map of the Ten Thousand Corpse Mountains. Nobody ever went, it says in the margin. That is why they are still alive.') : 'You can tell an old grave from a new one by the smell now. That is the whole trade.' });
defineEvent({ id: 'crLou', scene: 'cr.lou', pool: 'riverfork', weight: 3, once: true, cond: s => free(s) && ageYears(s) >= 14 && !career(s, 'tomb') });
defineEvent({ id: 'crLouV', scene: 'cr.lou', pool: 'village', weight: 2, once: true, cond: s => free(s) && ageYears(s) >= 14 && !career(s, 'tomb') });
defineScene({
  id: 'cr.lou',
  enter: s => { person(s, 'lou', 'One-Eyed Lou', 'male', 58, 'grave robber', 'greedy', 70, s.location); say(s, 'A man with one eye and a shovel over his shoulder buys you a bowl of wine you did not ask for. "The hills are full of people who died with things in their pockets," he says. "They don\'t need them. I need someone young to go in first."', 'narr', 'npc-lou'); },
  choices: () => [
    { id: 'yes', style: 'ruthless', text: 'Go in first', run: s => { startCareer(s, 'tomb'); remember(s, s.npcs.lou, 'went in first', 6); s.char.karma += 0.3; say(s, 'An old grave on a hillside nobody farms. Inside: a skeleton, a rotten box, nine copper coins and a bronze mirror that Lou snatches out of your hand.'); coins(s, 9); pass(s, 1); if (s.dead) return; back(s, 0); } },
    { id: 'no', style: 'withdraw', text: 'Leave the wine', run: s => { say(s, 'He drinks your bowl too.'); back(s, 0); } },
  ],
});
const TOMB: ChoiceDef[] = [
  { id: 'dig', style: 'ruthless', text: 'Open an old grave in the hills (a month)', show: s => !!career(s, 'tomb') && ['village', 'county', 'riverfork'].includes(s.location) && free(s), hint: 'Old dead, old things. Old traps.', run: s => {
    const r = rankOf(s, 'tomb'); pass(s, 1); if (s.dead) return; s.char.karma += 0.2;
    const roll = rand(s);
    if (roll < 0.12) { say(s, 'The floor of the grave is not a floor.', 'death'); if (hurt(s, randInt(s, 10, 25), 'Fell into a trap in an old grave')) return; }
    else if (roll < 0.2) { say(s, 'The one in the coffin is not finished being dead.'); startFight(s, 'boneWalker'); return; }
    else if (roll < 0.28 + r * 0.04) {
      const finds: [string, () => void][] = [
        ['a jade slip', () => { if (s.char.roots.kind !== 'none' && !s.char.manual) giveManual(s, 'graveBreath', 'In the dead man\'s mouth there is a jade slip. You hold it to your forehead without knowing why, and words go in.'); else { s.char.stones += 6; say(s, `A jade slip you cannot read. A dealer pays six ${st(s)} without asking where it was.`); } }],
        ['an old root', () => { s.char.herbs.push({ name: 'grave-root', years: randInt(s, 60, 180), value: 90 }); say(s, 'A root growing through the coffin, through the dead man, very old and very red.'); }],
        ['a scroll', () => { const a = pick(s, Object.keys(ARTS).filter(k => !s.char.arts.includes(k) && !s.char.scrolls.includes(k) && k !== 'sunkenSword')); if (a && layerOf(s) >= 1) { s.char.scrolls.push(a); say(s, `A scroll in oiled silk: ${ARTS[a].name}.`); } else { coins(s, 60); say(s, 'A silver hairpin worth sixty copper.'); } }],
        ['talismans', () => { s.char.talismans.fire = (s.char.talismans.fire || 0) + 2; say(s, 'Two yellow papers, still sharp, in a dead woman\'s sleeve.'); }],
      ];
      const [, f] = pick(s, finds); f(); addTaint(s, 1);
    }
    else { const n = randInt(s, 5, 25) * (r + 1); coins(s, n); say(s, pick(s, [`Coins, rings, a belt buckle: ${n} copper of dead people\'s things.`, `A family grave. You take ${n} copper of grave goods and leave the bones neat.`])); }
    gainXp(s, 'tomb', 2); back(s, 0.2);
  } },
  { id: 'mountains', style: 'force', text: 'Go to the Ten Thousand Corpse Mountains', show: s => rankOf(s, 'tomb') >= 2 && free(s) && ['village', 'riverfork'].includes(s.location) && layerOf(s) >= 3,
    hint: 'A forbidden place. The oldest graves in the country. Nobody comes back the same.', run: s => { pass(s, 2); if (s.dead) return; goto(s, 'cr.corpsemtn', { depth: 0, loot: 0 }); } },
  riseAction('tomb', s => back(s, 0)),
];
defineScene({
  id: 'cr.corpsemtn',
  enter: s => {
    const d = s.scene.data!.depth;
    if (d === 0) { say(s, 'THE TEN THOUSAND CORPSE MOUNTAINS', 'head', 'corpsemountains'); say(s, 'Grey hills made of graves made of hills. Grave mounds on grave mounds, so old that trees grow on them, and graves among the roots of the trees. No birds. A cold that does not come from the weather.'); learnHere(s, 'place.corpse_mountains', 'observation'); }
    else say(s, ['', 'Deeper. The graves here have doors. Some of the doors are open from the inside.', 'Deeper still. The ground under you is warm. Something under it is breathing very slowly.', 'The oldest place. A tomb the size of a village, its gate carved with a face you cannot look at for long.'][d] || 'Deeper.');
  },
  choices: s => [
    { id: 'deeper', style: 'force', text: 'Go deeper', show: () => s.scene.data!.depth < 3, run: s => {
      const d = s.scene.data!.depth + 1; pass(s, 1); if (s.dead) return; addTaint(s, 2 + d);
      if (chance(s, 0.2 + d * 0.12)) { say(s, pick(s, ['Something gets up out of the ground ahead of you.', 'A grave opens. What comes out of it is still wearing armour.'])); startFight(s, 'graveLord', { power: 70 + d * 35, hp: 70 + d * 30, layer: 3 + d * 3, data: { depth: d, loot: s.scene.data!.loot } }); return; }
      const got = randInt(s, 3, 8) * d * 2; s.scene.data!.loot += got; s.scene.data!.depth = d;
      say(s, `You find grave goods no one has touched for a thousand years: about ${got} ${st(s)}' worth.`); goto(s, 'cr.corpsemtn', s.scene.data);
    } },
    { id: 'tomb', style: 'force', text: 'Open the great tomb', show: () => s.scene.data!.depth >= 3, hint: 'Whatever is in there was buried by people who knew what they were doing.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, stat(s, 'luck') + stat(s, 'sense') / 2 + deep(s) * 2, 80)) {
        const a = Object.keys(ARTS).find(k => !s.char.arts.includes(k) && !s.char.scrolls.includes(k));
        if (a) s.char.scrolls.push(a); s.char.stones += 40; addTaint(s, 8);
        say(s, `A king, or something like one, on a stone bed, holding a sword that has rusted into his hands. Under his pillow: forty ${st(s)} and a scroll${a ? `: ${ARTS[a].name}` : ''}. When you leave, his head has turned to watch you go.`, 'warm'); chronicle(s, 'Opened a great tomb in the Ten Thousand Corpse Mountains, and came out.');
      } else { say(s, 'The face on the gate opens its eyes.', 'death'); if (hurt(s, randInt(s, 40, 90), 'Died at the great tomb in the Ten Thousand Corpse Mountains')) return; }
      s.char.stones += s.scene.data!.loot; s.location = 'riverfork'; back(s, 0);
    } },
    { id: 'out', style: 'withdraw', text: s.scene.data!.loot ? `Turn back with what you have (${s.scene.data!.loot} ${st(s)})` : 'Turn back', run: s => { s.char.stones += s.scene.data!.loot; say(s, 'You walk out the way you came. The way you came is longer than you remember.'); gainXp(s, 'tomb', 3); pass(s, 1); if (s.dead) return; back(s, 0); } },
  ],
});
defineFoe({
  id: 'graveLord', img: 'fight-gravelord', name: 'the thing from the grave', kind: 'beast', power: 100, hp: 100, speed: 50, lethal: true, human: false,
  trick: 'Pour lamp oil on it and throw the lamp', deathCause: 'Killed in the Ten Thousand Corpse Mountains',
  hits: ['A hand like a root closes on your arm.', 'Its sword is rust, and still cuts.', 'Cold goes into you where it touches.'],
  misses: ['It is slow; it has been lying down for a long time.', 'You are faster than the dead. Today.'],
  end: (s, how, data) => {
    const loot = data?.loot || 0;
    if (how === 'fled') { say(s, 'You run, and drop half of what you carried.'); s.char.stones += Math.floor(loot / 2); }
    else { s.char.stones += loot + 10 * (data?.depth || 1); say(s, 'It lies down again. In its grave: a little more. You take it, and you go home.'); gainXp(s, 'tomb', 4); }
    s.location = s.location === 'county' ? 'village' : s.location; back(s, 0);
  },
});

export const ROGUE_CAREER_ACTIONS: ChoiceDef[] = [...ALCHEMIST, ...TALISMAN, ...BOUNTY, ...TOMB];
