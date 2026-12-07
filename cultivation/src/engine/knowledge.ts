// The player's knowledge store (docs/KNOWLEDGE_AND_DISCOVERY.md §1.5 and §12). No DOM.
//
// Engine rules, enforced here:
//  - learn() needs a source with an actionId; it throws without one.
//  - learn() throws while time is passing (inside a tick), so time alone can never teach anything.
//  - Words (overheard, rumor, conversation, trade, book, remnant_soul) give rumor/believed.
//    Confirmation needs observation/experience/inheritance/interrogation/dao_insight,
//    or 3+ independent word sources for tiers 0–2 only. Tier 3+ needs observation or experience.
//    Tier 4+ needs two independent strong sources. experienceOnly entries need 'experience'.
import { clone, say, yearOf, monthOf, emptyKnowledge, type GameState, type KnowledgeRecord, type KnowledgeSource, type KnowledgeStatus, type SourceType } from './state';
import { KNOW, KNOWLEDGE, SECTION_TITLE, type KnowledgeDef, type JournalSection, type Unlock } from '../data/knowledge';

export const WORD_SOURCES: SourceType[] = ['overheard', 'rumor', 'conversation', 'trade', 'book', 'remnant_soul'];
export const STRONG_SOURCES: SourceType[] = ['observation', 'experience', 'inheritance', 'interrogation', 'dao_insight'];

// ---------- the "who is acting" guard ----------
let currentAction: string | null = null;
let ticking = 0;
/** Run fn as part of a player action (core.act does this for every choice). */
export function withAction<T>(actionId: string, fn: () => T): T {
  const prev = currentAction; currentAction = actionId;
  try { return fn(); } finally { currentAction = prev; }
}
/** Run fn as pure time passage: learning is forbidden inside. */
/** True while time is passing (no player action is happening). */
export const inTick = () => ticking > 0;
export function asTick<T>(fn: () => T): T {
  ticking++;
  try { return fn(); } finally { ticking--; }
}
export const currentActionId = () => currentAction;

// ---------- status ----------
const indepKey = (x: KnowledgeSource) => x.npcId ? `npc:${x.npcId}` : x.itemId ? `item:${x.itemId}` : `${x.type}@${x.locationId || '?'}:${x.actionId}`;
export function computeStatus(def: KnowledgeDef, sources: KnowledgeSource[]): KnowledgeStatus {
  if (!sources.length) return 'rumor';
  const strong = sources.filter(x => STRONG_SOURCES.includes(x.type));
  const obsExp = sources.filter(x => x.type === 'observation' || x.type === 'experience');
  const words = sources.filter(x => WORD_SOURCES.includes(x.type));
  const indepWords = new Set(words.map(indepKey)).size;
  let confirmed = false;
  if (def.experienceOnly) confirmed = sources.some(x => x.type === 'experience');
  else if (def.tier >= 4) confirmed = obsExp.length > 0 && new Set(strong.map(indepKey)).size >= 2;
  else if (def.tier >= 3) confirmed = obsExp.length > 0;
  else confirmed = strong.length > 0 || indepWords >= 3;
  if (confirmed) return 'confirmed';
  if (indepWords >= 2 || sources.some(x => x.trusted) || strong.length > 0) return 'believed';
  return 'rumor';
}

export interface LearnResult { changed: boolean; newStatus: KnowledgeStatus | null; logLines: string[] }
const ensureStore = (s: GameState) => (s.knowledge = s.knowledge || emptyKnowledge());

/** Mutating version used inside actions (the state is already a clone there). */
export function learnIn(s: GameState, id: string, source: Omit<KnowledgeSource, 'year' | 'month'> & Partial<Pick<KnowledgeSource, 'year' | 'month'>>): LearnResult {
  if (!source || !source.actionId) throw new Error(`learn(${id}): source.actionId is required (knowledge must come from a player action)`);
  if (ticking > 0) throw new Error(`learn(${id}): knowledge cannot be gained while time passes`);
  const def = KNOW[id];
  if (!def) throw new Error(`Unknown knowledge id ${id}`);
  const k = ensureStore(s);
  if (def.requires && !def.requires.every(r => knows(s, r))) return { changed: false, newStatus: statusOf(s, id), logLines: [] };
  const when = { year: yearOf(s.t), month: monthOf(s.t) };
  const src: KnowledgeSource = { ...source, year: source.year ?? when.year, month: source.month ?? when.month } as KnowledgeSource;
  const rec: KnowledgeRecord = k.records[id] || { id, status: 'rumor', sources: [], firstLearned: when, lastUpdated: when, seen: false };
  const isNew = !k.records[id];
  const from = isNew ? null : rec.status;
  // don't count the exact same source twice
  if (rec.sources.some(x => x.type === src.type && x.actionId === src.actionId && x.npcId === src.npcId && x.itemId === src.itemId)) return { changed: false, newStatus: rec.status, logLines: [] };
  rec.sources.push(src);
  if (rec.status !== 'false') rec.status = computeStatus(def, rec.sources);
  rec.lastUpdated = when;
  k.records[id] = rec;
  const changed = isNew || from !== rec.status;
  const logLines: string[] = [];
  if (changed) {
    rec.seen = false;
    k.log.push({ id, from, to: rec.status, ...when });
    if (rec.status === 'confirmed') for (const t of def.revealsTerms || []) if (!k.knownTerms.includes(t)) k.knownTerms.push(t);
    if (isNew && def.mystery && !k.mysteries.includes(id)) k.mysteries.push(id);
    const line = journalLine(def, rec.status, isNew);
    logLines.push(line);
    say(s, line, 'journal');
  }
  return { changed, newStatus: rec.status, logLines };
}
function journalLine(def: KnowledgeDef, status: KnowledgeStatus, isNew: boolean) {
  const tag = status === 'confirmed' ? (isNew ? 'Journal' : 'Journal · now I know') : status === 'believed' ? 'Journal · I believe it' : 'Journal · they say';
  return `${tag}: ${textOf(def, status)}`;
}
export const textOf = (def: KnowledgeDef, status: KnowledgeStatus) => (status === 'false' ? def.text.false || def.text.rumor : def.text[status]);

/** Learn as part of the current player action. Throws if no action is running. */
export function learnHere(s: GameState, id: string, type: SourceType, extra: Partial<KnowledgeSource> = {}) {
  const actionId = currentAction;
  if (!actionId) throw new Error(`learn(${id}) called outside a player action`);
  return learnIn(s, id, { type, actionId, locationId: s.location, ...extra });
}

/** Pure version (spec §12.4): returns a new state. */
export function learn(state: GameState, id: string, source: Parameters<typeof learnIn>[2]) {
  const s = clone(state);
  const r = learnIn(s, id, source);
  return { state: s, ...r };
}

export function disproveIn(s: GameState, id: string, source: Omit<KnowledgeSource, 'year' | 'month'>) {
  if (!source?.actionId) throw new Error('disprove needs an actionId');
  const k = ensureStore(s), when = { year: yearOf(s.t), month: monthOf(s.t) };
  const rec = k.records[id] || { id, status: 'rumor' as KnowledgeStatus, sources: [], firstLearned: when, lastUpdated: when, seen: false };
  const from = k.records[id] ? rec.status : null;
  rec.sources.push({ ...source, ...when } as KnowledgeSource);
  rec.status = 'false'; rec.lastUpdated = when; rec.seen = false;
  k.records[id] = rec;
  k.log.push({ id, from, to: 'false', ...when });
  if (KNOW[id]) say(s, `Journal · I was wrong: ${textOf(KNOW[id], 'false')}`, 'journal');
}
export function disproveHere(s: GameState, id: string, type: SourceType) {
  if (!currentAction) throw new Error('disprove called outside a player action');
  disproveIn(s, id, { type, actionId: currentAction, locationId: s.location });
}
export function disprove(state: GameState, id: string, source: Omit<KnowledgeSource, 'year' | 'month'>) { const s = clone(state); disproveIn(s, id, source); return s; }

/** Memory loss: the record is removed and must be re-earned. */
export function forget(state: GameState, id: string, reason: string) {
  const s = clone(state), k = ensureStore(s);
  if (k.records[id]) { delete k.records[id]; k.log.push({ id, from: null, to: 'false', year: yearOf(s.t), month: monthOf(s.t) }); say(s, `You try to remember something, and there is a hole where it was. (${reason})`, 'sys'); }
  return s;
}

// ---------- queries ----------
export const statusOf = (s: GameState, id: string): KnowledgeStatus | null => s.knowledge?.records[id]?.status ?? null;
export const knows = (s: GameState, id: string) => { const st = statusOf(s, id); return st !== null && st !== 'false'; };
export const isConfirmed = (s: GameState, id: string) => statusOf(s, id) === 'confirmed';
export const knowsTerm = (s: GameState, term: string) => !!s.knowledge?.knownTerms.includes(term);
/** The real name once confirmed, otherwise the description. */
export function displayName(s: GameState, id: string, fallback: string) {
  const def = KNOW[id];
  return def?.name && isConfirmed(s, id) ? def.name : fallback;
}
export function hasUnlock(s: GameState, u: Unlock) {
  const key = JSON.stringify(u);
  return KNOWLEDGE.some(d => isConfirmed(s, d.id) && (d.unlocks || []).some(x => JSON.stringify(x) === key));
}
export function addMystery(state: GameState, id: string) { const s = clone(state); const k = ensureStore(s); if (!k.mysteries.includes(id)) k.mysteries.push(id); return s; }
export function resolveMystery(state: GameState, id: string) { const s = clone(state); const k = ensureStore(s); k.mysteries = k.mysteries.filter(x => x !== id); return s; }
export function markSeen(state: GameState, id: string) { const s = clone(state); const r = s.knowledge.records[id]; if (r) r.seen = true; return s; }
export function setPlayerNote(state: GameState, id: string, text: string) { const s = clone(state); const r = s.knowledge.records[id]; if (r) r.playerNote = text.slice(0, 400); return s; }

export interface JournalEntryView { id: string; section: JournalSection; status: KnowledgeStatus; text: string; isNew: boolean; note?: string; learned: string; sources: number; first: number; last: number }
/** Grouped, sorted entries for the Journal screen. Never includes anything the player hasn't learned. */
export function journalView(s: GameState) {
  const recs = Object.values(s.knowledge?.records || {}).filter(r => KNOW[r.id]);
  const order: JournalSection[] = ['people', 'places', 'cultivation', 'dangers', 'mysteries', 'items', 'world'];
  const rank: Record<KnowledgeStatus, number> = { confirmed: 0, believed: 1, rumor: 2, false: 3 };
  return order.map(section => ({
    section, title: SECTION_TITLE[section],
    entries: recs.map(r => ({ r, d: KNOW[r.id] }))
      .filter(({ d, r }) => (d.mystery && s.knowledge.mysteries.includes(r.id) ? 'mysteries' : d.section) === section)
      .sort((a, b) => rank[a.r.status] - rank[b.r.status] || (b.r.lastUpdated.year * 12 + b.r.lastUpdated.month) - (a.r.lastUpdated.year * 12 + a.r.lastUpdated.month))
      .map(({ r, d }): JournalEntryView => ({ id: r.id, section, status: r.status, text: textOf(d, r.status), isNew: !r.seen, note: r.playerNote, learned: `Year ${r.firstLearned.year}`, sources: r.sources.length, first: r.firstLearned.year * 12 + r.firstLearned.month, last: r.lastUpdated.year * 12 + r.lastUpdated.month })),
  })).filter(g => g.entries.length);
}
