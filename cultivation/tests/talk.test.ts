// Update 055: what people say sounds like a person saying it, and is shown as speech.
import { describe, it, expect } from 'vitest';
import { OVERHEARD, WORD_FORMS } from '../src/data/words';
import { RUMORS } from '../src/data/rumors';
import { KNOWLEDGE } from '../src/data/knowledge';
import { newGame, act, choicesOf } from '../src/engine/game';

const ALT = WORD_FORMS.map(f => f.form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const FIND = new RegExp(`(?<![A-Za-z-])(${ALT})(?![A-Za-z-])`, 'g');
const TERMS = [...new Set(KNOWLEDGE.flatMap(d => d.revealsTerms || []))];
const outsideQuotes = (t: string) => t.replace(/"[^"]*"/g, ' ');
/** A place is not a person: a line must not open on where it was said. */
const PLACE_START = /^(At|In|Outside|Inside|On|By|Near|Someone)\b/;

describe('what people say', () => {
  it('every overheard line is "Someone: what they said", spoken by a person', () => {
    for (const [k, lines] of Object.entries(OVERHEARD)) for (const l of lines) {
      expect(l, k).toMatch(/^[A-Z][^":]*: "/);
      expect(PLACE_START.test(l), `${k}: ${l.slice(0, 50)}`).toBe(false);
    }
  });
  it('the words a line teaches are inside what was said, not in who said it', () => {
    for (const [k, lines] of Object.entries(OVERHEARD)) for (const l of lines)
      expect([...outsideQuotes(l).matchAll(FIND)].map(m => m[1]), `${k}: ${l.slice(0, 50)}`).toEqual([]);
  });
  it('who said it never names a word the character might not know yet', () => {
    const lines = [...Object.values(OVERHEARD).flat(), ...Object.values(RUMORS).flat().map(r => `${r.who}: ${r.text}`)];
    for (const l of lines) for (const t of TERMS)
      expect(new RegExp(`\\b${t}\\b`, /^[a-z]/.test(t) ? 'i' : '').test(outsideQuotes(l)), `${t} in: ${l.slice(0, 60)}`).toBe(false);
  });
  it('gossip at the tea shed is written as talk, with the speaker first', () => {
    let s = newGame(11); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
    if (s.scene.id.startsWith('open.')) s = act(s, choicesOf(s).find(c => !c.locked)!.id);
    expect(choicesOf(s).some(c => c.id === 'tea')).toBe(true);
    const after = act(s, 'tea');
    const talk = after.log.filter(l => l.a === after.actions && l.k === 'talk');
    expect(talk.length).toBeGreaterThanOrEqual(1);
    for (const l of talk) expect(l.t).toMatch(/^[A-Z][^":]{1,90}: /);
  });
});
