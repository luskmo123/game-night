// The Journal screen (KNOWLEDGE §6): the only "lore menu". Reads the knowledge store, never writes it.
// It grows long, so it can be searched, filtered by how sure you are, and folded by section.
import type { GameState } from '../../engine/state';
import { journalView } from '../../engine/knowledge';
import { dictionary } from '../../engine/words';
import { esc } from '../render';

const STATUS_WORD: Record<string, string> = { rumor: 'They say', believed: 'I believe', confirmed: 'I know', false: 'I was wrong' };
/** A small seal for how sure you are (update 055): know, believe, heard, wrong. */
const SEAL: Record<string, string> = { confirmed: '知', believed: '信', rumor: '聞', false: '誤' };
/** Entries the character grew up with, still exactly as they were learned in childhood. */
const childhood = (s: GameState, id: string, status: string) => s.flags.childhood?.[id] === status;
export type JournalSort = 'sure' | 'new' | 'old' | 'az';
export interface JournalFilter { q: string; status: '' | 'rumor' | 'believed' | 'confirmed' | 'false'; folded: string[]; sort?: JournalSort }
export const emptyFilter = (): JournalFilter => ({ q: '', status: '', folded: [], sort: 'sure' });
const SORTS: [JournalSort, string][] = [['sure', 'Most certain first'], ['new', 'Newest first'], ['old', 'Oldest first'], ['az', 'A to Z']];

/** The search box and the filter chips (drawn once; typing only redraws the list below). */
export function journalToolbar(f: JournalFilter) {
  const chip = (v: JournalFilter['status'], label: string) => `<button class="jchip ${f.status === v ? 'on' : ''}" data-jf="${v}">${label}</button>`;
  return `<div class="jtools"><input id="jq" type="search" placeholder="Search the journal…" value="${esc(f.q)}" autocomplete="off">
    <div class="jchips">${chip('', 'All')}${chip('confirmed', 'I know')}${chip('believed', 'I believe')}${chip('rumor', 'They say')}${chip('false', 'I was wrong')}</div>
    <label class="jsort">Sort <select id="jsort">${SORTS.map(([k, l]) => `<option value="${k}"${(f.sort || 'sure') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
}

/** The entries, filtered. Sections can be folded; a search opens every section that has a match. */
export function journalList(s: GameState, f: JournalFilter = emptyFilter()) {
  const view = journalView(s);
  if (!view.length) return '<p class="muted">I know my village, my family and the old stories. Nothing else, yet.</p>';
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (text: string) => words.every(w => text.toLowerCase().includes(w));
  let shown = 0;
  const html = view.map(g => {
    const entries = sortBy(g.entries.filter(e => (!f.status || e.status === f.status) && (!words.length || match(`${g.title} ${e.text} ${e.note || ''}`))), f.sort, e => e.text, e => e.first, e => e.last);
    if (!entries.length) return '';
    shown += entries.length;
    const open = words.length > 0 || !f.folded.includes(g.title);
    return `<div class="jsec"><button class="label jhead" data-jsec="${esc(g.title)}">${open ? '▾' : '▸'} ${esc(g.title)} <span class="jcount">${entries.length}</span></button>${open ? entries.map(e =>
      `<div class="jentry ${e.status}${e.isNew ? ' new' : ''}" data-k="${esc(e.id)}"><span class="jst"><b class="jseal">${SEAL[e.status]}</b>${STATUS_WORD[e.status]}</span>${e.isNew ? '<span class="jnew">new</span>' : ''}${childhood(s, e.id, e.status) ? `<span class="jkid">${e.status === 'confirmed' ? 'grew up knowing' : 'grew up hearing'}</span>` : ''}
        <div class="jt">${highlight(e.text, words)}</div>${e.note ? `<div class="jnote">✎ ${highlight(e.note, words)}</div>` : ''}<button class="jbtn" data-note="${esc(e.id)}">✎ note</button></div>`).join('') : ''}</div>`;
  }).join('');
  // the words you have heard (update 041): only what you know of each; a wrong answer looks like any other until it is proven wrong
  const WSTAT: Record<string, [string, string]> = { sure: ['I know', 'confirmed'], told: ['I was told', 'believed'], wrong: ['I was told', 'believed'], guess: ['I guess', 'rumor'], heard: ['?', 'rumor'] };
  const dict = dictionary(s).filter(w => (!f.status || WSTAT[w.status][1] === f.status) && (!words.length || match(`${w.word} ${w.text} ${w.by}`)));
  if (dict.length) {
    shown += dict.length;
    const title = 'Words I Have Heard', open = words.length > 0 || !f.folded.includes(title);
    return `${html}<div class="jsec"><button class="label jhead" data-jsec="${esc(title)}">${open ? '▾' : '▸'} ${esc(title)} <span class="jcount">${dict.length}</span></button>${open ? (f.sort === 'new' || f.sort === 'old' ? sortBy(dict, f.sort, w => w.word, w => w.first, w => w.first) : dict.sort((a, b) => a.word.localeCompare(b.word))).map(w =>
      `<div class="jentry ${WSTAT[w.status][1]}"><span class="jst"><b class="jseal">${SEAL[WSTAT[w.status][1]]}</b>${WSTAT[w.status][0]}</span><div class="jt"><b>${highlight(w.word, words)}</b>${w.text ? `: ${highlight(w.text, words)}` : ': I do not know what it means.'} <span class="muted">(${esc(w.by)})</span></div></div>`).join('') : ''}</div>`;
  }
  return shown ? html : '<p class="muted">Nothing in the journal matches that.</p>';
}
/** Sort a section: as the journal keeps it (most certain, then newest), newest, oldest, or A to Z (ignoring quote marks). */
function sortBy<T>(xs: T[], sort: JournalSort | undefined, text: (x: T) => string, first: (x: T) => number, last: (x: T) => number) {
  const key = (x: T) => text(x).replace(/^[^A-Za-z0-9]+/, '').toLowerCase();
  if (sort === 'new') return [...xs].sort((a, b) => last(b) - last(a));
  if (sort === 'old') return [...xs].sort((a, b) => first(a) - first(b));
  if (sort === 'az') return [...xs].sort((a, b) => key(a).localeCompare(key(b)));
  return xs;
}
/** Mark the searched words in the text (after escaping, so nothing in a note can inject markup). */
function highlight(text: string, words: string[]) {
  let t = esc(text);
  for (const w of words) { const e = esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (e) t = t.replace(new RegExp(`(${e})`, 'gi'), '<mark>$1</mark>'); }
  return t;
}

/** The whole Journal tab (kept for callers that just want the default view). */
export function journalPanel(s: GameState, f: JournalFilter = emptyFilter()) {
  return `${journalToolbar(f)}<div id="jlist">${journalList(s, f)}</div>`;
}
