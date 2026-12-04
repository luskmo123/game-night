// The Journal screen (KNOWLEDGE §6): the only "lore menu". Reads the knowledge store, never writes it.
import type { GameState } from '../../engine/state';
import { journalView } from '../../engine/knowledge';
import { esc } from '../render';

const STATUS_WORD: Record<string, string> = { rumor: 'They say', believed: 'I believe', confirmed: 'I know', false: 'I was wrong' };
/** The Journal: first person, only what has been learned. */
export function journalPanel(s: GameState) {
  const view = journalView(s);
  if (!view.length) return '<p class="muted">I know my village, my family and the old stories. Nothing else, yet.</p>';
  return view.map(g => `<div class="jsec"><div class="label">${esc(g.title)}</div>${g.entries.map(e =>
    `<div class="jentry ${e.status}${e.isNew ? ' new' : ''}" data-k="${esc(e.id)}"><span class="jst">${STATUS_WORD[e.status]}</span>${e.isNew ? '<span class="jnew">new</span>' : ''}
      <div class="jt">${esc(e.text)}</div>${e.note ? `<div class="jnote">✎ ${esc(e.note)}</div>` : ''}<button class="jbtn" data-note="${esc(e.id)}">✎ note</button></div>`).join('')}</div>`).join('');
}
