// GOING TO PEOPLE (update 019). From the People tab you can go to anyone who is where you are, and talk,
// give, ask, spar, travel together, or worse. Anyone somewhere else can only be reached by sending word:
// a letter from a town (slow, can be lost), a sound-transmission talisman (same region, at once), or, at
// the Golden Core, your own spiritual sense. People act too: friends visit, send gifts, ask favours.
import { inYourWords } from '../../engine/plainwords';
import { attireOf } from '../attire';
import { ATLAS } from '../atlas';
import { regardOf, fearOf, standing, manner, looksOf, qiLevel } from '../../engine/standing';
import { temperOf, wantOf, giftKey } from '../temper';
import { sinceLastSeen } from '../../engine/npclife';
import { signOf } from './illness';
import { defineScene, goto, check, bump, coins, remember, stat, living } from '../../engine/core';
import { say, chronicle, clone, ageYears, type GameState, type Npc } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inCore, crack, atWall } from '../../engine/cultivation';
import { learnHere, knows, withAction } from '../../engine/knowledge';
import { startFight, defineFoe, cultivatorStats } from '../../engine/combat';
import { KNOWLEDGE } from '../knowledge';
import { PEOPLE } from '../people';
import { RUMORS } from '../rumors';
import { bagOf, takeOut } from '../items';
import { PLACE_NAMES } from '../../engine/game';
import { faceOf } from '../portraits';
import { HUB, after } from './flow';
import { askable } from '../../engine/words';

// ---------- where people are, and who can be reached ----------
export const REGION: Record<string, string> = Object.fromEntries(Object.entries(ATLAS).map(([id, p]) => [id, p.region]));   // data/atlas.ts
const here = (s: GameState, n: Npc) => n.alive && n.place === s.location;
const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
/** You can only start a visit from a quiet moment: a hub, not the middle of something. */
export const atHub = (s: GameState) => !s.dead && !s.combat && Object.values(HUB).includes(s.scene.id);
export const canVisit = (s: GameState, n?: Npc) => !!n && n.met && here(s, n) && atHub(s);
export const ways = (s: GameState, n: Npc) => {
  const w: string[] = [];
  if (!n.alive || here(s, n)) return w;
  if (['village', 'county', 'riverfork', 'capital', 'heng', 'sunfall', 'moling', 'wuya'].includes(s.location)) w.push('letter');   // the village teacher writes letters too
  if ((s.char.talismans.sound || 0) > 0 && REGION[n.place] === REGION[s.location]) w.push('sound');
  if (inCore(s) && ((s.char.soul || 0) >= 1 || REGION[n.place] === REGION[s.location])) w.push('sense');   // a Nascent Soul's sense reaches anywhere on this world
  return w;
};
/** Start a visit or a message from the People tab (the UI calls these; they are actions, like a choice). */
export function goToPerson(state: GameState, id: string): GameState {
  const s = clone(state), n = s.npcs[id];
  if (!canVisit(s, n)) throw new Error(`Cannot go to ${id} now`);
  s.actions += 1; say(s, `Go to ${n.name}`, 'choice');
  withAction(`people:visit:${id}#${s.actions}`, () => goto(s, 'p.talk', { id }));
  return s;
}
export function sendWord(state: GameState, id: string, how: string): GameState {
  const s = clone(state), n = s.npcs[id];
  if (!atHub(s) || !ways(s, n).includes(how)) throw new Error(`Cannot send word to ${id} by ${how}`);
  s.actions += 1; say(s, `Send word to ${n.name}`, 'choice');
  (n as any).nearT = s.t;   // keeping in touch: a letter keeps a bond from fading (update 055)
  withAction(`people:word:${id}#${s.actions}`, () => goto(s, 'p.word', { id, how }));
  return s;
}

// ---------- what they are like, what they know ----------
const who = (s: GameState) => s.npcs[s.scene.data!.id];
const look = (n: Npc) => PEOPLE[n.id]?.look;
const him = (n: Npc) => (n.sex === 'female' ? 'her' : 'him');
const heOf = (n: Npc) => (n.sex === 'female' ? 'she' : 'he');
const isCultivator = (n: Npc) => (n.layer || 0) >= 1;
const adult = (s: GameState, n: Npc) => (s.t - n.bornT) / 12 >= 16;
/** Something this person might have heard, that you have not confirmed. Only what someone like them would know. */
function hearsay(s: GameState, n: Npc): string | null {
  const ok = (k: string) => { const d = KNOWLEDGE.find(x => x.id === k); return !!d && !knows(s, k) && (d.requires || []).every(r => knows(s, r)); };
  const place = n.place;
  let pool: string[] = [];
  if (['village', 'county'].includes(place)) pool = RUMORS.teashed.filter(r => r.teaches && (!r.when || r.when(s))).map(r => r.teaches!);
  else if (place === 'riverfork') pool = RUMORS.riverfork.filter(r => r.teaches && (!r.when || r.when(s))).map(r => r.teaches!);
  else if (place === 'capital') pool = ['world.ancestor', 'world.great_heng', 'world.nation_tiers', 'place.black_marsh'];
  else if (['heng', 'hengcourt'].includes(place)) pool = ['world.planet_grades', 'world.grading', 'place.abyssal_sea'];
  else if (['wuya', 'isles'].includes(place)) pool = ['race.drowned', 'place.drowned_palace', 'place.isles'];
  else if (place === 'blackmarsh') pool = ['place.sunken_ruins', 'danger.marsh_gate', 'item.foundation_pill'];
  else pool = [`sect.${place}`, 'place.sunken_ruins'];
  if (isCultivator(n)) pool.push('cult.qi', 'cult.qi_refining', ...((n.layer || 0) >= 9 ? ['cult.foundation', 'item.foundation_pill'] : []), ...((n.layer || 0) >= 16 ? ['cult.golden_core'] : []));
  const k = pick(s, pool.filter(ok).length ? pool.filter(ok) : ['']);
  return k || null;
}
/** How much a gift is worth to this particular person (copper-ish), and how they take it. */
function giftWorth(s: GameState, n: Npc, key: string): number {
  const e = bagOf(s).find(x => x.key === key)!;
  const [kind, id] = key.split(':');
  let v = kind === 'herb' ? s.char.herbs[+id].value * (s.char.herbs[+id].years >= 100 ? 8 : 1) : kind === 'pill' ? (id === 'foundation' ? 3000 : 120) : kind === 'tal' ? 60 : kind === 'scroll' ? 200 : kind === 'cores' ? 50 : kind === 'pearls' ? 70 : 15;
  if (kind === 'item' && /bracers|classics|notes|broom|cup|knife/.test(e.name) && n.met) v = 40;
  if (!isCultivator(n) && ['pill', 'tal', 'scroll', 'cores'].includes(kind)) v = Math.min(v, 30);          // they do not know what it is
  if (n.trait === 'greedy') v *= 1.5;
  return v;
}

// ---------- the person screen ----------
defineScene({
  id: 'p.talk',
  enter: s => {
    const n = who(s), x: any = n;
    // coming back to them from another topic in the same visit: no second greeting (update 043)
    if (x.greetT === s.t && s.actions - (x.greetA ?? -99) <= 30) return;
    x.greetT = s.t; x.greetA = s.actions;
    say(s, `${n.name}${look(n) ? `: ${look(n)}` : ''}. ${manner(s, n)}`, 'narr', faceOf(s, n));
    if (!look(n)) say(s, attireOf(s, n), 'sys');
    const why = standing(s, n).factors.filter(f => Math.abs(f.v) + f.f >= 6).slice(0, 2).map(f => f.text);
    if (why.length) say(s, `You can see why: ${why.join('; ')}.`, 'sys');
    (n as any).talked = true;
    if (n.ailing && !n.ailing.told) { say(s, signOf(n)); (n as any).signSeen = true; }   // they may not say. You can still see.
    // what they are like, what has happened to them since you last saw them, and what they remember of you
    const news = sinceLastSeen(s, n);
    say(s, inYourWords(s, `${n.name} ${temperOf(n)}.${news.length ? ` Since you last saw ${him(n)}, ${heOf(n)} ${news.join('; ')}.` : ''}`));
    const mem = n.memories.slice(-3).map(m => m.text).filter(Boolean);
    if (mem.length) say(s, `What ${n.name} remembers of you: ${mem.map(m => `"${m}"`).join(', ')}.`, 'sys');
  },
  choices: s => {
    const n = who(s);
    return [
      { id: 'chat', style: 'mercy', text: 'Sit and talk', hint: 'News, gossip, what they think.', run: s => goto(s, 'p.chat', s.scene.data) },
      { id: 'gift', style: 'bargain', text: 'Give them something', show: s => bagOf(s).some(e => e.giftable) || s.char.coins >= 10 || s.char.stones >= 5, run: s => goto(s, 'p.gift', s.scene.data) },
      { id: 'ask', style: 'plain', text: 'Ask them for something', run: s => goto(s, 'p.ask', s.scene.data) },
      { id: 'bond', style: 'mercy', text: 'Speak about what you are to each other', show: () => (s.t - n.bornT) / 12 >= 6, hint: 'Marriage, an oath, a master, a disciple.', run: s => goto(s, 'p.bond', s.scene.data) },
      { id: 'spar', style: 'force', text: 'Ask them to spar', show: () => adult(s, n) && (isCultivator(n) || ['boxer', 'bully', 'rival', 'friend'].includes(n.role) || n.trait === 'blunt'), run: s => spar(s, who(s)) },
      { id: 'travel', style: 'mercy', text: s.flags.companion === n.id ? 'Tell them they can go home now' : 'Ask them to travel with you for a while', show: () => adult(s, n) && n.role !== 'child', run: s => travel(s, who(s)) },
      { id: 'insult', style: 'ruthless', text: 'Insult them', run: s => { const n = who(s); remember(s, n, 'insulted me', -20, 3); n.fear = (n.fear || 0) + 5; say(s, regardOf(s, n) < -40 ? `${n.name} goes white, and says nothing, and you know you have made something that will last.` : `${n.name} stares at you. "I will remember that," ${n.name} says.`); back(s); } },
      { id: 'attack', style: 'ruthless', text: 'Attack them', hint: 'Here, in front of everyone.', show: () => adult(s, n), run: s => { const n = who(s); s.char.karma += 0.5; say(s, `You go for ${n.name}.`, 'death'); startFight(s, 'person', { npcId: n.id, name: n.name, ...(isCultivator(n) ? cultivatorStats(Math.min(15, Math.floor(n.layer!))) : { power: 22 + randInt(s, 0, 10), hp: 40, speed: 30 }) }); } },
      { id: 'bye', style: 'withdraw', text: 'Take your leave', run: s => back(s) },
    ];
  },
});
const back = (s: GameState) => after(s, poolOf(s), 0);
/** A want met: worth far more than a gift of the same price. Then they want something else. */
function meetWant(s: GameState, n: Npc, line: string) { const x: any = n; x.wantsMet = (x.wantsMet || 0) + 1; remember(s, n, 'gave me what I needed', 12, 5); say(s, line, 'warm'); }
/** Talking is free the first time in a month; after that it does not help (time is the real currency). */
const fresh = (s: GameState, n: Npc, what: string) => { const k = `${what}T:${n.id}`; const ok = s.t - (s.flags[k] ?? -99) >= 1; if (ok) s.flags[k] = s.t; return ok; };

defineScene({
  id: 'p.chat',
  choices: s => {
    const n = who(s);
    return [
      { id: 'how', style: 'mercy', text: 'Ask how they have been', run: s => {
        const n = who(s), a = Math.floor((s.t - n.bornT) / 12);
        const lines = regardOf(s, n) >= 40 ? [`"Better, now you are here," ${n.name} says, and seems to mean it.`, `${n.name} tells you about the year: small things, a roof, a quarrel, a good harvest. It is the most anyone has told you in a long time.`] : [`"Well enough," ${n.name} says. That is all.`, `${n.name} talks about the weather for a while, and then stops.`];
        say(s, a >= 60 ? `${pick(s, lines)} ${n.name} is ${a} now, and slower than you remember.` : pick(s, lines));
        let justMet = false;
        if (fresh(s, n, 'chat')) { remember(s, n, 'sat and talked', 3); if (wantOf(n).id === 'company' && regardOf(s, n) >= 20) { meetWant(s, n, 'Being asked was what was missing.'); justMet = true; } }
        if (!justMet && regardOf(s, n) > -10 && wantOf(n).id !== 'company') { const x: any = n; if (x.wantKnown !== (x.wantsMet || 0)) { x.wantKnown = x.wantsMet || 0; say(s, `Somewhere in the talk you understand that ${n.name} ${wantOf(n).text}.`); } }
        pass(s, 0); goto(s, 'p.chat', s.scene.data);
      } },
      { id: 'askill', style: 'mercy', text: 'Ask what is wrong', show: () => !!n.ailing && !n.ailing.told, hint: 'They have not said anything. They may not want to.', run: s => {
        const n = who(s);
        if (regardOf(s, n) >= 30 || n.family) { n.ailing!.told = true; say(s, `${n.name} is quiet for a long time. Then: "${n.ailing!.cause}," ${n.name} says. "Since the spring. I didn't want you to worry."`); goto(s, 'ail.see', { id: n.id }); }
        else { say(s, `"Nothing," ${n.name} says. "It's nothing." It is not nothing.`); goto(s, 'p.chat', s.scene.data); }
      } },
      { id: 'words', style: 'observe', text: 'Ask what a word means', show: () => askable(s).length > 0, hint: 'A word you have heard. They may know it, or think they do.', run: s => goto(s, 'p.words', s.scene.data) },
      { id: 'heard', style: 'observe', text: 'Ask what they have heard lately', run: s => {
        const n = who(s), k = regardOf(s, n) > -10 ? hearsay(s, n) : null;
        if (!k) say(s, regardOf(s, n) <= -10 ? `${n.name} does not tell you anything. Not to you.` : `${n.name} thinks, and shrugs. Nothing you have not heard.`);
        else { say(s, `${n.name} leans closer, and tells you what people are saying, and who is saying it.`); learnHere(s, k, 'conversation', { npcId: n.id }); }
        goto(s, 'p.chat', s.scene.data);
      } },
      { id: 'path', style: 'observe', text: 'Talk with them about breathing, and the walls', show: () => isCultivator(n) && layerOf(s) >= 1, hint: 'Someone who has been where you are.', run: s => {
        const n = who(s);
        if (!fresh(s, n, 'path')) { say(s, `"We talked about this," ${n.name} says. "Go and sit."`); goto(s, 'p.chat', s.scene.data); return; }
        if ((n.layer || 0) > qiLevel(s) && regardOf(s, n) >= 25 && atWall(s) && check(s, stat(s, 'comprehension') + regardOf(s, n) / 4, 60)) crack(s, `${n.name} tells you how their own wall gave way. It is nothing like yours. Halfway through, something in yours shifts anyway.`);
        else if ((n.layer || 0) > layerOf(s)) { say(s, `${n.name} explains it the way ${n.name} was taught. Some of it you understand.`); if (chance(s, 0.3)) bump(s, 'comprehension', 1); }
        else say(s, `${n.name} listens to you more than you listen to ${n.name}. You find you understand your own wall better for saying it out loud.`);
        remember(s, n, 'talked about the path', 2); goto(s, 'p.chat', s.scene.data);
      } },
      { id: 'flirt', style: 'mercy', text: 'Say something you would not say to just anyone', show: () => adult(s, n) && !n.family && ageYears(s) >= 16, hint: 'It may be welcome. It may not.', run: s => {
        const n = who(s);
        if (regardOf(s, n) >= 30 && check(s, stat(s, 'luck') + regardOf(s, n) / 2 + (looksOf(s) - 50) / 2, 55)) { s.flags[`heart:${n.id}`] = (s.flags[`heart:${n.id}`] || 0) + 1; remember(s, n, 'said something tender', 4, 3); say(s, `${n.name} looks at you for a moment longer than needed, and then away, and the corner of ${n.name}'s mouth gives something away.`, 'warm'); }
        else { remember(s, n, 'said something unwanted', -4); say(s, `${n.name} looks at you as if you had spoken in another language. Perhaps you had.`); }
        goto(s, 'p.chat', s.scene.data);
      } },
      { id: 'back', text: 'Talk about something else', run: s => goto(s, 'p.talk', s.scene.data) },
    ];
  },
});

defineScene({
  id: 'p.gift',
  enter: s => say(s, `What do you give ${who(s).name}?`, 'sys'),
  choices: s => [
    ...bagOf(s).filter(e => e.giftable).slice(0, 10).map(e => ({ id: `give:${e.key}`, style: 'bargain' as const, text: `${e.name}${e.n > 1 ? ' (one)' : ''}`, run: (s: GameState) => giveItem(s, e.key, e.name) })),
    { id: 'copper', style: 'bargain', text: 'Ten copper', show: s => s.char.coins >= 10, run: s => { coins(s, -10); react(s, 10, 'ten copper', 'copper'); } },
    { id: 'stones', style: 'bargain', text: 'Five stones', show: s => s.char.stones >= 5, run: s => { s.char.stones -= 5; react(s, 60, 'five stones', 'stones'); } },
    { id: 'back', text: 'Nothing, after all', run: s => goto(s, 'p.talk', s.scene.data) },
  ],
});
function giveItem(s: GameState, key: string, name: string) {
  const n = who(s), worth = giftWorth(s, n, key), gk = giftKey(s, key);
  takeOut(s, key, 1);
  (n as any).has = [...((n as any).has || []), name].slice(-12);
  react(s, worth, name, gk);
}
function react(s: GameState, worth: number, name: string, key = '') {
  const n = who(s), station = isCultivator(n) ? 200 : 40;
  if (key && wantOf(n).meets(key)) meetWant(s, n, `It is exactly what ${n.name} needed. ${n.name} does not say so. ${n.name} does not have to.`);
  const fresh1 = fresh(s, n, 'gift');
  const gain = Math.round(Math.min(25, 3 + Math.sqrt(worth) * 1.5)) * (fresh1 ? 1 : 0.3);
  if (worth > station * 15 && !isCultivator(n) && n.trait === 'greedy') { remember(s, n, `gave me ${name}`, gain, 4); s.flags[`covets:${n.id}`] = true; say(s, `${n.name} takes ${name} very quickly, and thanks you, and looks at your bag a moment too long.`); }
  else if (worth > station * 15) { remember(s, n, `gave me ${name}`, Math.round(gain / 2), 4); n.fear = (n.fear || 0) + 3; say(s, `${n.name} does not want to take ${name}. "What do you want for this?" ${n.name} asks, and does not believe you when you say nothing.`); }
  else { remember(s, n, `gave me ${name}`, Math.round(gain), 3); say(s, gain >= 15 ? `${n.name} holds ${name} in both hands for a while without saying anything.` : `${n.name} thanks you for ${name}.`, gain >= 15 ? 'warm' : 'narr'); }
  goto(s, 'p.talk', s.scene.data);
}

defineScene({
  id: 'p.ask',
  choices: s => {
    const n = who(s);
    return [
      { id: 'loan', style: 'bargain', text: 'Ask for a loan', show: () => adult(s, n) && !s.flags[`loan:${n.id}`], hint: 'They will remember the amount better than you.', run: s => {
        const n = who(s);
        const scared = regardOf(s, n) < 40 && fearOf(s, n) >= 30;
        if (regardOf(s, n) < 40 && !scared) { say(s, `"No," ${n.name} says.`); remember(s, n, 'asked me for money', -2); goto(s, 'p.talk', s.scene.data); return; }
        if (scared) { say(s, `${n.name} does not dare say no. You both know it.`); remember(s, n, 'made me lend money I could not refuse', -6, 4); }
        const amt = isCultivator(n) ? 0 : randInt(s, 20, 60), st = isCultivator(n) ? randInt(s, 5, 15) : 0;
        coins(s, amt); s.char.stones += st; s.flags[`loan:${n.id}`] = { copper: amt, stones: st, t: s.t };
        say(s, `${n.name} counts it out for you${amt ? `: ${amt} copper` : `: ${st} stones`}. "Bring it back," ${n.name} says. It is not a joke.`); remember(s, n, `lent me money`, -1); goto(s, 'p.talk', s.scene.data);
      } },
      { id: 'repay', style: 'bargain', text: 'Pay back what you borrowed', show: () => !!s.flags[`loan:${n.id}`], req: s => { const l = s.flags[`loan:${who(s).id}`]; return s.char.coins < l.copper || s.char.stones < l.stones ? 'Not enough' : null; }, run: s => {
        const n = who(s), l = s.flags[`loan:${n.id}`]; coins(s, -l.copper); s.char.stones -= l.stones; delete s.flags[`loan:${n.id}`];
        remember(s, n, 'paid me back', 8, 3); say(s, `${n.name} counts it, twice, and then smiles for the first time today.`, 'warm'); goto(s, 'p.talk', s.scene.data);
      } },
      { id: 'teach', style: 'observe', text: 'Ask them to teach you what they know', show: () => adult(s, n), hint: 'A month of their time. They have to like you.', run: s => {
        const n = who(s);
        const mine = s.flags.master === n.id;
        if ((regardOf(s, n) < 45 && !mine) || !fresh(s, n, 'teach')) { say(s, regardOf(s, n) < 45 ? `"Why would I?" ${n.name} says.` : `"Not again so soon," ${n.name} says.`); goto(s, 'p.talk', s.scene.data); return; }
        pass(s, 1); if (s.dead) return;
        if (isCultivator(n) && (n.layer || 0) > layerOf(s) && layerOf(s) >= 1) { s.char.qi += (40 + Math.floor(n.layer!) * 5) * (mine ? 2 : 1); say(s, `${n.name} sits behind you for a month and corrects your breathing with two fingers on your spine.`, 'warm'); }
        else if (['boxer', 'bully', 'rival'].includes(n.role) || n.trait === 'blunt') { s.char.martial = Math.min(100, s.char.martial + 3); say(s, `${n.name} knocks you down every day for a month, and every day explains why.`); }
        else { s.char.learning = Math.min(100, s.char.learning + 2); say(s, `${n.name} teaches you what ${n.name} knows: how things are done, who to trust, which roads flood.`); }
        remember(s, n, 'taught me', 4, 3); back(s);
      } },
      { id: 'back', text: 'Never mind', run: s => goto(s, 'p.talk', s.scene.data) },
    ];
  },
});
function spar(s: GameState, n: Npc) {
  if (regardOf(s, n) < 0) { say(s, `"Gladly," ${n.name} says, too quickly.`); startFight(s, 'person', { npcId: n.id, name: n.name, ...(isCultivator(n) ? cultivatorStats(Math.min(15, Math.floor(n.layer!))) : { power: 26, hp: 45, speed: 32 }), data: { spar: true } }); return; }
  pass(s, 0);
  const mine = layerOf(s) * 10 + s.char.martial, theirs = (n.layer || 0) * 10 + 30;
  if (check(s, mine, theirs + 10)) say(s, `You put ${n.name} on the ground, twice. ${n.name} gets up laughing the second time.`);
  else say(s, `${n.name} puts you on the ground and keeps you there until you tap the dirt.`);
  s.char.martial = Math.min(100, s.char.martial + 1); remember(s, n, 'sparred with me', 3); s.char.health = Math.max(1, s.char.health - randInt(s, 0, 4));
  goto(s, 'p.talk', s.scene.data);
}
function travel(s: GameState, n: Npc) {
  if (s.flags.companion === n.id) { delete s.flags.companion; say(s, `${n.name} goes home. You find you keep turning to say things to nobody.`); back(s); return; }
  if (regardOf(s, n) < 50) { say(s, `"I have a life here," ${n.name} says.`); goto(s, 'p.talk', s.scene.data); return; }
  s.flags.companion = n.id; s.flags.companionT = s.t; s.flags.companionHome = n.place;
  say(s, `${n.name} thinks about it for a day, then shows up at dawn with a bundle. "For a while," ${n.name} says.`, 'warm'); chronicle(s, `${n.name} came travelling with me.`); back(s);
}
defineFoe({
  id: 'person', name: 'them', kind: 'mortal', power: 26, hp: 45, speed: 32, lethal: false, human: true, talk: 'plead', fleesAt: 0.25,
  trick: 'Throw dust in their eyes', deathCause: 'Killed in a fight you started',
  hits: ['A fist you did not expect.', 'They fight like someone with something to lose.', 'Elbow, knee, and a lot of rage.'],
  misses: ['You slip it.', 'They hesitate.'],
  end: (s, how, data) => {
    if (data?.spar) say(s, how === 'won' || how === 'foeFled' ? 'It was not a spar. Both of you knew it. You won it anyway.' : 'It was not a spar. You lost it.');
    else if (how === 'won' || how === 'foeFled') say(s, 'People step back from you in the street afterwards.');
    after(s, poolOf(s), 0);
  },
});

// ---------- sending word ----------
defineScene({
  id: 'p.word',
  enter: s => {
    const n = who(s), how = s.scene.data!.how;
    say(s, how === 'letter' ? `You pay someone who can write five copper to write to ${n.name}, somewhere in ${PLACE_NAMES[n.place] || 'the world'}.` : how === 'sound' ? `You tear a sound-transmission talisman and speak into the light it makes. Somewhere far off, ${n.name} hears your voice in an empty room.` : `You let your sense go out across the whole country until it finds ${n.name}, and speak.`);
    if (how === 'letter') coins(s, -5); if (how === 'sound') s.char.talismans.sound = Math.max(0, (s.char.talismans.sound || 0) - 1);
  },
  choices: () => [
    { id: 'well', style: 'mercy', text: 'Ask after them, and say you are well', run: s => word(s, 'well') },
    { id: 'come', style: 'plain', text: 'Ask them to come to you', run: s => word(s, 'come') },
    { id: 'sorry', style: 'mercy', text: 'Say you are sorry', show: s => who(s).opinion < 20, run: s => word(s, 'sorry') },
  ],
});
function word(s: GameState, what: string) {
  const n = who(s), how = s.scene.data!.how;
  if (how === 'letter') {
    if (chance(s, 0.15)) { say(s, 'The letter is gone, with the courier, into the world. You will never know whether it arrived.'); back(s); return; }
    (s.flags.mail ??= []).push({ id: n.id, what, t: s.t + randInt(s, 1, 4) });
    say(s, 'The letter-writer seals it with rice paste and puts it on a pile of other people\'s letters. Months, he says. Maybe.'); back(s); return;
  }
  deliver(s, n, what, true); back(s);
}
/** What happens when word reaches someone. */
function deliver(s: GameState, n: Npc, what: string, now: boolean) {
  if (!n.alive) { say(s, now ? 'Nobody answers.' : `Your letter to ${n.name} comes back unopened. On the back, in a stranger's hand: "Dead. We buried them."`, 'death'); n.heard = true; return; }
  if (what === 'well') { remember(s, n, 'sent word', 4, 2); say(s, now ? `"${pick(s, ['Good,', 'About time,', 'I worried,'])}" ${n.name}'s voice says, very small, and then is gone.` : `A letter from ${n.name}, in answer to yours. It is mostly about the weather. At the end: "Come home sometime."`, 'warm'); }
  else if (what === 'sorry') { remember(s, n, 'said sorry', 10, 4); say(s, now ? `A long silence. Then: "I heard you."` : `${n.name}'s answer is three words long. "I know. Come."`, 'warm'); }
  else if (what === 'come') {
    if (regardOf(s, n) >= 55 && REGION[n.place] === REGION[s.location] && n.role !== 'child') { n.place = s.location; say(s, `${now ? `"I'm coming," ${n.name} says.` : `A letter from ${n.name}: "I'm coming."`} Not long after, ${n.name} is here.`, 'warm'); }
    else say(s, now ? `"I can't," ${n.name} says. "Not now."` : `${n.name} writes back: "I can't. Not now." The ink is smudged in one place.`);
  }
}
/** Letters on the road arrive, or come back. Called from flow.after. */
export function mailDue(s: GameState): boolean {
  const due = (s.flags.mail || []).find((m: any) => s.t >= m.t);
  if (!due) return false;
  s.flags.mail = s.flags.mail.filter((m: any) => m !== due);
  goto(s, 'p.mail', due); return true;
}
defineScene({
  id: 'p.mail',
  enter: s => { const m = s.scene.data!; deliver(s, s.npcs[m.id], m.what, false); },
  choices: () => [{ id: 'ok', text: 'Fold the letter away', run: s => back(s) }],
});

// ---------- people come to you ----------
const friendNear = (s: GameState) => living(s, n => n.met && !n.family && regardOf(s, n) >= 55 && n.place !== s.location && REGION[n.place] === REGION[s.location] && adult(s, n))[0];
for (const pool of ['village', 'riverfork', 'capital', 'blackmarsh', 'heng', 'sunfall', 'moling', 'wuya'])
  defineEvent({ id: `pVisit:${pool}`, scene: 'p.visit', pool, weight: 2, cooldown: 30, cond: s => !s.sect && !!friendNear(s) });
defineScene({
  id: 'p.visit',
  enter: s => {
    const n = friendNear(s)!; s.scene.data = { id: n.id };
    const gift = pick(s, ['a jar of pickled melon', 'a pair of straw sandals', 'a packet of good tea', 'a small knife', 'a letter of introduction']);
    say(s, `${n.name} has come all this way to see you, with ${gift} wrapped in cloth. "I was passing," ${n.name} says. Nobody passes this way.`, 'warm');
    if (/knife|letter/.test(gift)) s.char.items.push(`${gift[0].toUpperCase()}${gift.slice(1)} from ${n.name}`);
  },
  choices: () => [
    { id: 'stay', style: 'mercy', text: 'Spend a few days with them', run: s => { const n = who(s); remember(s, n, 'spent days together', 6, 3); say(s, 'A few days of eating and walking and saying very little. It is enough.'); back(s); } },
    { id: 'busy', style: 'withdraw', text: 'Thank them, and send them home', run: s => { const n = who(s); remember(s, n, 'sent me home', -4); say(s, `${n.name} goes. ${n.name} does not come again for a long time.`); back(s); } },
  ],
});
/** A companion goes where you go, for about a year, then home. Called from flow.after. */
export function companionFollows(s: GameState) {
  const n = s.flags.companion ? s.npcs[s.flags.companion] : undefined;
  if (!n) return;
  if (!n.alive) { delete s.flags.companion; return; }
  if (s.t - (s.flags.companionT || s.t) >= 12 || regardOf(s, n) < 30) { n.place = s.flags.companionHome || n.place; delete s.flags.companion; say(s, `${n.name} goes home, as ${n.name} said ${n.name} would. "Come and see me," ${n.name} says.`); return; }
  if (!s.sect) n.place = s.location;
}

/** You said something in your own words, and they answered (the AI wrote the answer; the game only records it).
 *  Counts as talking: it warms them once a month, like any talk. */
export function hearReply(state: GameState, id: string, said: string, reply: string): GameState {
  const s = clone(state), n = s.npcs[id];
  if (!n || !['p.talk', 'p.chat'].includes(s.scene.id) || s.scene.data?.id !== id) throw new Error('Not talking to them now');
  s.actions += 1;
  say(s, `You say: "${said.slice(0, 200).replace(/"/g, "'")}"`, 'choice');
  withAction(`people:say:${id}#${s.actions}`, () => { say(s, reply, 'narr'); if (fresh(s, n, 'chat')) remember(s, n, 'talked with me', 2); });
  return s;
}
