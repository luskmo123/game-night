// FINDING OUT WHAT A WORD MEANS (update 041). Ask someone (they answer from what someone like them would know,
// and as the kind of person they are), pay them, frighten them, pay a teahouse storyteller, read at a book stall,
// or read in your sect's library. Mortals pass on what mortals believe. The proud would rather invent than admit
// they do not know. And asking shows that you are new.
import { defineScene, goto, coins, remember, type ChoiceDef } from '../../engine/core';
import { say, type GameState, type Npc } from '../../engine/state';
import { pick, chance } from '../../engine/rng';
import { regardOf, playerLevel } from '../../engine/standing';
import { tierOf } from '../../engine/combat';
import { askable, tell, wordRec } from '../../engine/words';
import { WORD, regionOf, type WordDef, type WordGroup } from '../words';
import { ATLAS } from '../atlas';
import { after } from './flow';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);

// ---------- what someone like them would know ----------
const SECTS = new Set(['coldpine', 'crimson', 'hollowbell', 'blacksilk', 'sunhall', 'corpsecourt', 'hengcourt', 'yinsha']);
/** How deep into the cultivator world this person's knowledge goes (data/words.ts, depth). */
export function npcDepth(s: GameState, n: Npc) {
  const L = n.layer || 0, r = n.role.toLowerCase(), inSect = SECTS.has(n.place), age = (s.t - n.bornT) / 12;
  let d = L >= 36 ? 5 : L >= 26 ? 4 : L >= 16 ? 3 : L >= 1 ? 2 : 0;
  if (inSect) d = Math.max(d, /elder|master|ancestor|steward|alchemist|refiner|maker|keeper|teacher|nun|abbot/.test(r) ? 3 : 2);
  if (/disciple|senior|apprentice|novice|recruit|brander|grave robber|herb|hunter|buyer|broker|cultivator/.test(r)) d = Math.max(d, 1);
  if (r === 'teacher') d = Math.max(d, 1);                                        // he reads; books say a little
  if ((ATLAS[n.place]?.density || 0) >= 0.7) d = Math.max(d, 2);                  // where cultivators are everywhere, everyone knows the words
  if (age >= 100 && d >= 2) d += 1;                                               // the long-lived have heard more
  return d;
}
/** Whether they truly know it. */
export function npcKnows(s: GameState, n: Npc, d: WordDef) {
  const depth = npcDepth(s, n), age = (s.t - n.bornT) / 12;
  if (d.region?.includes(regionOf(n.place))) return true;                                        // locals know their own words
  if (d.region && depth < 3) return false;                                                       // a word from somewhere else: only the strong have travelled
  return depth >= d.depth || (!!d.old && age >= 60 && depth >= d.depth - 1);
}
const MADE_UP: Record<WordGroup, string[]> = {
  realms: ['A sect rank, like a steward. Nothing more than that.', 'A title the sects sell to rich families.'],
  'the body': ['A sickness cultivators get from breathing too much.', 'A part of the liver. Doctors know about it.'],
  people: ['Another word for an official. They all have titles.', 'A kind of servant in the sects.'],
  things: ['A kind of medicine. Expensive, and mostly useless.', 'A charm for luck. The sects sell them to fools.'],
  arts: ['A boxing style. Nothing special.', 'A kind of dance the sects do in the mornings.'],
  'the world': ['A town far to the east.', 'Something the sects made up to frighten people.'],
  places: ['A kind of ghost.', 'An old story to frighten children.'],
};
const LIARS = ['smiling', 'cunning', 'sly'];
const heOf = (n: Npc) => (n.sex === 'female' ? 'she' : 'he');
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const whoOf = (s: GameState) => s.npcs[s.scene.data!.id];
const asked = (n: Npc) => ((n as any).askedWords ||= {}) as Record<string, string>;

/** The truth, as this person would put it. */
function truly(s: GameState, n: Npc, d: WordDef) {
  const t = n.trait;
  if (['proud', 'cruel', 'harsh'].includes(t)) { say(s, `${n.name} laughs first. "You don't know that?" Then ${heOf(n)} tells you, loud enough for the people nearby.`); remember(s, n, `asked me what "${d.word}" means, like a bumpkin`, -3, 1); }
  else if (['blunt', 'strict', 'exact', 'sharp', 'cold'].includes(t)) say(s, `${n.name} tells you in three sentences, and looks at you as if you had wasted two of them.`);
  else if (['gentle', 'patient', 'kind', 'honest', 'serene', 'talkative', 'quiet'].includes(t)) say(s, `${n.name} explains it slowly, the way you would to a child, and does not make you feel like one.`);
  else say(s, `${n.name} tells you.`);
  tell(s, d, 'told', d.means, `${n.name}, ${ATLAS[s.location]?.plain || 'somewhere'}`);
  asked(n)[d.word] = 'true';
}
function wrongly(s: GameState, n: Npc, d: WordDef, line: string) {
  const text = d.myth && npcDepth(s, n) <= 1 ? d.myth : pick(s, MADE_UP[d.group]);   // mortals pass on what mortals believe
  say(s, line);
  tell(s, d, 'wrong', text, `${n.name}, ${ATLAS[s.location]?.plain || 'somewhere'}`);
  asked(n)[d.word] = 'wrong';
}

/** Asking a person. Returns where to go next. */
function askPerson(s: GameState, n: Npc, d: WordDef) {
  const prev = asked(n)[d.word];
  if (prev === 'none') { say(s, `"I told you. I don't know," ${n.name} says.`); return goto(s, 'p.words', s.scene.data); }
  if (prev) { say(s, `"I told you already," ${n.name} says.`); return goto(s, 'p.words', s.scene.data); }
  const reg = regardOf(s, n), knows = npcKnows(s, n, d);
  if (knows) {
    if (d.secret && reg < 30 && !n.family) { say(s, `${n.name}'s face closes. "Where did you hear that?" A long look. "Don't say it again. Not here."`); remember(s, n, 'asked about things outsiders should not', -5, 2); asked(n)[d.word] = 'none'; return goto(s, 'p.words', s.scene.data); }
    if (LIARS.includes(n.trait) && reg < 20) { wrongly(s, n, d, `${n.name} smiles, and explains. It sounds right.`); return goto(s, 'p.words', s.scene.data); }
    if (n.trait === 'greedy' && reg < 40 && !n.family) { say(s, `"Knowing things costs," ${n.name} says, and holds out a hand.`); return goto(s, 'p.wordpress', { ...s.scene.data, word: d.word, price: price(d) }); }
    if (['cold', 'silent'].includes(n.trait) && reg < 20 && !n.family) { say(s, `${n.name} looks at you, and does not answer.`); return goto(s, 'p.wordpress', { ...s.scene.data, word: d.word }); }
    truly(s, n, d); return goto(s, 'p.words', s.scene.data);
  }
  // they do not know
  if (d.myth && npcDepth(s, n) <= 1) wrongly(s, n, d, `"Everyone knows that," ${n.name} says, and tells you what everyone knows.`);
  else if (['proud', 'cruel'].includes(n.trait)) wrongly(s, n, d, `${n.name} answers at once, too quickly. Anything rather than say "I don't know" to you.`);
  else { say(s, npcDepth(s, n) >= d.depth - 1 ? `${n.name} has heard it too, and does not know either.` : `${n.name} has never heard the word. ${cap(heOf(n))} makes you say it twice.`); asked(n)[d.word] = 'none'; }
  return goto(s, 'p.words', s.scene.data);
}
const price = (d: WordDef) => [0, 5, 20, 80, 300, 1000][Math.min(5, d.depth)];
const canFrighten = (s: GameState, n: Npc) => tierOf(playerLevel(s)) > tierOf(n.layer || 0) && !n.family;

const wordChoices = (s: GameState, run: (s: GameState, d: WordDef) => void, req?: (s: GameState, d: WordDef) => string | null): ChoiceDef[] =>
  askable(s).sort((a, b) => (wordRec(s, a.word)?.meaning ? 1 : 0) - (wordRec(s, b.word)?.meaning ? 1 : 0) || (wordRec(s, b.word)!.heard - wordRec(s, a.word)!.heard)).slice(0, 8)
    .map(d => { const r = wordRec(s, d.word)!; return { id: `w:${d.word}`, style: 'observe' as const, text: `What does "${d.word}" mean?`, hint: r.meaning === 'guess' ? 'You have a guess. You could be wrong.' : r.meaning ? 'You were told once. You could check.' : `Heard ${r.heard === 1 ? 'once' : `${r.heard} times`}.`, req: req ? (s: GameState) => req(s, d) : undefined, run: (s: GameState) => run(s, d) }; });

defineScene({
  id: 'p.words',
  choices: s => [
    ...wordChoices(s, (s, d) => askPerson(s, whoOf(s), d)),
    { id: 'back', style: 'withdraw', text: 'Talk about something else', run: s => goto(s, 'p.chat', { id: s.scene.data!.id }) },
  ],
});
defineScene({
  id: 'p.wordpress',
  choices: s => {
    const n = whoOf(s), d = WORD[s.scene.data!.word], p = s.scene.data!.price as number | undefined;
    return [
      ...(p ? [{ id: 'pay', style: 'bargain' as const, text: `Pay ${p} copper`, req: (s: GameState) => (s.char.coins < p ? `Requires: ${p} copper` : null), run: (s: GameState) => { coins(s, -p); remember(s, n, 'paid me for a word', 2); truly(s, n, d); goto(s, 'p.words', { id: n.id }); } }] : []),
      { id: 'frighten', style: 'ruthless', text: 'Make them tell you', show: s => canFrighten(s, n), hint: 'You are stronger. They will remember how you asked.', run: s => {
        n.fear = (n.fear || 0) + 10; remember(s, n, `frightened me over a word ("${d.word}")`, -15, 3);
        say(s, `You let ${n.name} feel what you are. It does not take long.`);
        if (npcKnows(s, n, d)) truly(s, n, d); else wrongly(s, n, d, `${n.name} says whatever comes into ${n.sex === 'female' ? 'her' : 'his'} head, to make you stop.`);
        goto(s, 'p.words', { id: n.id });
      } },
      { id: 'leave', style: 'withdraw', text: 'Let it go', run: s => goto(s, 'p.words', { id: n.id }) },
    ];
  },
});

// ---------- paying for it, or reading it ----------
type Source = { id: string; text: string; hint: string; depth: number; cost: (s: GameState, d: WordDef) => { coins?: number; points?: number }; truthful: boolean };
const TELLERS: Record<string, number> = { county: 1, riverfork: 1, capital: 1, sunfall: 1, moling: 1, heng: 2, wuya: 2, blackmarsh: 2, kuquan: 2, jiulu: 3, luoyan: 3, chiyuan: 3, yunze: 3, hanyue: 3, xuanqiong: 3 };
const BOOKS: Record<string, number> = { riverfork: 1, capital: 1, heng: 3, jiulu: 3, luoyan: 3, xuanqiong: 4 };
function sourcesHere(s: GameState): Source[] {
  const out: Source[] = [];
  const t = TELLERS[s.location];
  if (t) out.push({ id: 'teller', text: 'Pay a teahouse storyteller to explain a word', hint: 'They know a great deal, and make up the rest.', depth: t, cost: (_s, d) => ({ coins: Math.max(3, Math.min(60, price(d))) }), truthful: false });
  const b = BOOKS[s.location];
  if (b) out.push({ id: 'books', text: 'Read at a book stall', hint: b <= 1 ? 'Mortal books. They know what mortals know.' : 'Books written by cultivators, for cultivators.', depth: b, cost: () => ({ coins: b <= 1 ? 8 : 40 }), truthful: true });
  if (s.sect && s.location === s.sect.id) out.push({ id: 'library', text: 'Read in the sect\'s library', hint: 'Two contribution points for an afternoon.', depth: ['hengcourt'].includes(s.sect.id) ? 3 : 2, cost: () => ({ points: 2 }), truthful: true });
  return out;
}
export const wordActions = (): ChoiceDef[] => [{
  id: 'words', style: 'observe', text: 'Find out what a word means', hint: 'A word you have heard and do not understand.',
  show: s => askable(s).length > 0 && sourcesHere(s).length > 0, run: s => goto(s, 'w.find'),
}];
defineScene({
  id: 'w.find',
  choices: s => [
    ...sourcesHere(s).map(src => ({ id: src.id, style: 'observe' as const, text: src.text, hint: src.hint, run: (s: GameState) => goto(s, 'w.pick', { src: src.id }) })),
    { id: 'back', style: 'withdraw', text: 'Leave it', run: (s: GameState) => after(s, poolOf(s), 0) },
  ],
});
defineScene({
  id: 'w.pick',
  choices: s => {
    const src = sourcesHere(s).find(x => x.id === s.scene.data!.src)!;
    return [
      ...wordChoices(s, (s, d) => {
        const c = src.cost(s, d);
        if (c.coins) { if (s.char.coins < c.coins) { say(s, `It costs ${c.coins} copper. You do not have it.`); return goto(s, 'w.pick', s.scene.data); } coins(s, -c.coins); }
        if (c.points && s.sect) { if (s.sect.contribution < c.points) { say(s, 'The keeper looks at your token and shakes his head. Not enough points.'); return goto(s, 'w.pick', s.scene.data); } s.sect.contribution -= c.points; }
        const where = `${src.id === 'teller' ? 'a storyteller' : src.id === 'books' ? 'a book' : 'the sect library'}, ${ATLAS[s.location]?.plain || 'somewhere'}`;
        const reach = d.region && !d.region.includes(regionOf(s.location)) ? src.depth - 1 : src.depth;
        if (reach >= d.depth && (src.truthful || chance(s, 0.85))) { say(s, src.id === 'teller' ? 'The storyteller drinks your tea, and tells you, with a great deal of hand-waving.' : 'It takes a while to find. Then there it is.'); tell(s, d, 'told', d.means, where); }
        else if (d.myth) { say(s, src.id === 'teller' ? 'The storyteller tells you a wonderful story about it.' : 'The book has something. It reads like a story.'); tell(s, d, 'wrong', d.myth, where); }
        else if (src.id === 'teller') { say(s, 'The storyteller has never heard of it, and tells you something anyway.'); tell(s, d, 'wrong', pick(s, MADE_UP[d.group]), where); }
        else say(s, 'Nothing. Whatever it is, nobody here ever wrote it down.');
        goto(s, 'w.pick', s.scene.data);
      }, (s, d) => { const c = src.cost(s, d); return c.coins && s.char.coins < c.coins ? `Requires: ${c.coins} copper` : c.points && (s.sect?.contribution || 0) < c.points ? `Requires: ${c.points} contribution` : null; }),
      { id: 'back', style: 'withdraw', text: 'That is enough for today', run: (s: GameState) => after(s, poolOf(s), 0) },
    ];
  },
});
