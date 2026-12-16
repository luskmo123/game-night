// Hearing words (update 041). Words you do not know still reach you: people say them. The first time you hear one,
// you notice you do not know it. Hear it often enough and you start to guess. Someone can tell you (truly or not),
// a book can, or you see it for yourself. The dictionary (Journal · Words) holds only what you have heard.
import { say, type GameState } from './state';
import { knowsTerm } from './knowledge';
import { WORDS, WORD_FORMS, OVERHEARD, OVERHEARD_AT, type WordDef } from '../data/words';

export type Meaning = 'guess' | 'told' | 'wrong' | 'sure';
export interface WordRec { heard: number; at: string[]; first: number; meaning?: Meaning; text?: string; by?: string }

const store = (s: GameState): Record<string, WordRec> => ((s.knowledge as any).words ||= {});
export const wordRec = (s: GameState, word: string): WordRec | undefined => (s.knowledge as any).words?.[word];
const forms = (d: WordDef) => [d.word, ...(d.also || [])];

/** You have seen it for yourself, or the old knowledge system already taught you the word. */
export const sureOf = (s: GameState, d: WordDef) => forms(d).some(f => knowsTerm(s, f)) || !!d.evident?.(s);
/** You think you know what it means (rightly or not). */
export const understands = (s: GameState, d: WordDef) => d.depth === 0 || sureOf(s, d) || ['told', 'wrong', 'sure'].includes(wordRec(s, d.word)?.meaning || '');


/** Someone has told you what it means (or what they think it means). */
export function tell(s: GameState, d: WordDef, meaning: 'told' | 'wrong', text: string, by: string) {
  const r = store(s)[d.word] ||= { heard: 1, at: [s.location], first: s.t };
  if (r.meaning === 'sure') return;
  const was = r.meaning, before = r.by;
  r.meaning = meaning; r.text = text; r.by = by;
  hearIn(s, text);   // being told is not knowing: the narrator keeps your old words until you see it (knownTerms is the knowledge system's)
  if ((was === 'wrong' || was === 'told') && meaning === 'told' && r.text !== text) say(s, `That is not what ${before || 'you were told before'} said.`, 'sys');
  say(s, `Words · "${d.word}": ${text}`, 'journal');
}
/** Words inside what you were told: heard, not understood. */
function hearIn(s: GameState, text: string) {
  for (const m of text.matchAll(FIND)) { const d = BY_FORM.get(m[1]); if (!d || d.depth === 0 || understands(s, d)) continue; const r = store(s)[d.word] ||= { heard: 0, at: [], first: s.t }; r.heard++; if (!r.at.includes(s.location)) r.at.push(s.location); }
}
/** You see it for yourself. */
export function makeSure(s: GameState, d: WordDef, quiet = false) {
  const r = store(s)[d.word] ||= { heard: 1, at: [s.location], first: s.t };
  if (r.meaning === 'sure') return;
  const wasWrong = r.meaning === 'wrong';
  r.meaning = 'sure'; r.text = d.means; r.by = 'what I have seen myself';
  if (!quiet) say(s, `Words · now I know "${d.word}"${wasWrong ? ` (and ${r.by && r.by !== 'what I have seen myself' ? 'what I was told' : 'what I believed'} was wrong)` : ''}: ${d.means}`, 'journal');
}

const ALT = WORD_FORMS.map(f => f.form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const FIND = new RegExp(`(?<![A-Za-z-])(${ALT})(?![A-Za-z-])`, 'g');
const BY_FORM = new Map(WORD_FORMS.map(f => [f.form, f.def]));
const CONFUSED = [
  'You do not know the word "{w}". Nobody stops to explain it.',
  'You keep the word "{w}" the way you would keep a strange coin. You do not know what it means.',
  'Everyone else here seems to know the word "{w}". You do not.',
  'You have never heard the word "{w}". You nod as if you had.',
  '"{w}": you do not know what it means. Asking would show that.',
];
const SKIP = new Set(['choice', 'journal', 'portrait', 'sys']);

/** At a hub, now and then, you overhear people saying words you do not know (before hearWords, which then hears them). */
/** Its own dice (from the moment, not the game's RNG), so hearing words never changes what else happens. */
const roll = (s: GameState, k: number) => {
  let h = Math.imul(s.actions + 1, 0x9e3779b1) ^ Math.imul(s.t + 7, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};
const choose = <T>(s: GameState, k: number, xs: T[]) => xs[Math.floor(roll(s, k) * xs.length)];
export function overhear(s: GameState) {
  const at = s.location, hub = s.scene.id === at || s.scene.id === `sect.${at}` || (at === 'county' && s.scene.id === 'village');
  if (!hub || s.dead || s.combat || roll(s, 1) >= 0.15) return;
  const pool = (OVERHEARD[at] || OVERHEARD[OVERHEARD_AT[at]] || []).filter(l => [...l.matchAll(FIND)].some(m => { const d = BY_FORM.get(m[1]); return !!d && !understands(s, d); }));
  if (pool.length) say(s, choose(s, 2, pool), 'talk');
}
/** After every action: the words in what was said. Called by core.act. */
export function hearWords(s: GameState) {
  const lines = s.log.filter(l => l.a === s.actions && !SKIP.has(l.k));
  let confused = false;
  for (const l of lines) {
    const quoted = [...l.t.matchAll(/["“]([^"”]+)["”]/g)].map(m => m[1]).join(' | ');
    for (const [text, spoken] of [[quoted, true], [l.t.replace(/["“][^"”]+["”]/g, ' '), false]] as const) {
      for (const m of text.matchAll(FIND)) {
        const d = BY_FORM.get(m[1]); if (!d || d.depth === 0) continue;
        if (understands(s, d)) continue;
        const r = store(s)[d.word] ||= { heard: 0, at: [], first: s.t };
        r.heard++; if (!r.at.includes(s.location)) r.at.push(s.location);
        if (spoken && r.heard === 1 && !confused) { confused = true; say(s, choose(s, 3, CONFUSED).replace('{w}', m[1]), 'sys'); }
        if (!r.meaning && d.guess && (r.heard >= 4 || r.at.length >= 3)) { r.meaning = 'guess'; r.text = d.guess; r.by = 'hearing it again and again'; say(s, `Words · you have heard "${d.word}" enough times to guess: ${d.guess}`, 'journal'); }
      }
    }
  }
  // what you have now seen for yourself
  const st = (s.knowledge as any).words as Record<string, WordRec> | undefined;
  if (st) for (const d of WORDS) { const r = st[d.word]; if (r && r.meaning !== 'sure' && sureOf(s, d)) makeSure(s, d, forms(d).some(f => knowsTerm(s, f)) && !d.evident?.(s)); }
  // the stones are the one word that is yours as soon as you believe it: you handle them, you count them, you are paid in them
  if (knowsStones(s)) for (const w of ['spirit stone', 'spirit stones']) if (!s.knowledge.knownTerms.includes(w)) s.knowledge.knownTerms.push(w);
}

/** You know what spirit stones are (from the journal, the words, or holding them in a sect): the narrator stops saying "warm white stones". */
export const knowsStones = (s: GameState) => ['spirit stones', 'spirit stone'].some(t => knowsTerm(s, t)) || ['told', 'sure'].includes(wordRec(s, 'spirit stone')?.meaning || '')
  || ['believed', 'confirmed'].includes(s.knowledge?.records['item.spirit_stone']?.status || '');
/** "3 spirit stones" / "3 warm white stones"; one: "a spirit stone" / "a small white stone, warm". */
export const stonesText = (s: GameState, n: number) => (knowsStones(s) ? (n === 1 ? 'a spirit stone' : `${n} spirit stones`) : n === 1 ? 'a small white stone, warm' : `${n} warm white stones`);

export interface WordView { word: string; group: string; status: Meaning | 'heard'; text: string; by: string; heard: number; first: number }
/** The dictionary: every word you have heard or know, and only what you know of it. */
export function dictionary(s: GameState): WordView[] {
  const out: WordView[] = [];
  for (const d of WORDS) {
    if (d.depth === 0) continue;
    const r = wordRec(s, d.word);
    if (sureOf(s, d)) out.push({ word: d.word, group: d.group, status: 'sure', text: d.means, by: r?.by && r.meaning === 'sure' ? r.by : 'what I have seen myself', heard: r?.heard || 0, first: r?.first ?? 0 });
    else if (r?.meaning) out.push({ word: d.word, group: d.group, status: r.meaning, text: r.text || '', by: r.by || '', heard: r.heard, first: r.first });
    else if (r) out.push({ word: d.word, group: d.group, status: 'heard', text: '', by: `heard ${r.heard === 1 ? 'once' : `${r.heard} times`}`, heard: r.heard, first: r.first });
  }
  return out;
}
/** Words you have heard and want explained (guesses and things you were told still count: you may want to check). */
export const askable = (s: GameState) => WORDS.filter(d => { const r = wordRec(s, d.word); return !!r && !sureOf(s, d) && r.meaning !== 'sure'; });
