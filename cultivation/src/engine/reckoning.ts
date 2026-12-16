// THE RECKONING (update 057; docs/REGRESSION.md §4, §4.1). When a Regression life ends, what survives the grinding is
// counted: Soul Remnant. What you did and learned counts, never how long you lived. Firsts for the soul count most and
// are paid once per soul, ever. Pure: takes the life and what the soul already has, returns the lines and the new ledger.
import type { GameState } from './state';
import { ageYears } from './state';
import { ATLAS } from '../data/atlas';

/** What a soul remembers having done, across all its lives (for the firsts, and for deeds paying less when repeated). */
export interface Ledger { realms: string[]; regions: string[]; sect: boolean; trib: boolean; confirmed: string[]; deeds: Record<string, number> }
export const emptyLedger = (): Ledger => ({ realms: [], regions: [], sect: false, trib: false, confirmed: [], deeds: {} });
export interface Line { key: string; label: string; amount: number; note?: string }
export interface Reckoning { lines: Line[]; total: number; ledger: Ledger }

/** How far a life got, as a step on the ladder (the realm of REGRESSION.md §4's table). */
export type Step = 'mortal' | 'qi13' | 'qi49' | 'qi1015' | 'foundation' | 'core' | 'soul' | 'forging';
export function furthest(s: GameState): Step {
  const c = s.char;
  if ((c.forged || 0) >= 1) return 'forging';
  if ((c.soul || 0) >= 1) return 'soul';
  if (c.realm === 'core' || (c.core || 0) > 0) return 'core';
  if (c.realm === 'foundation') return 'foundation';
  if (c.realm === 'qi') { const layer = c.stage + 1; return layer >= 10 ? 'qi1015' : layer >= 4 ? 'qi49' : 'qi13'; }
  return 'mortal';
}
// update 060 (Momo: "20–60 a life is too low"): about twice as much, and much more for the deep realms
export const STEP_PAY: Record<Step, number> = { mortal: 0, qi13: 10, qi49: 20, qi1015: 35, foundation: 80, core: 180, soul: 400, forging: 700 };
/** The realms a step means the soul has reached (for "first time the soul ever reaches a realm"). */
const REALMS_OF: Record<Step, string[]> = { mortal: [], qi13: ['qi'], qi49: ['qi'], qi1015: ['qi'], foundation: ['qi', 'foundation'], core: ['qi', 'foundation', 'core'], soul: ['qi', 'foundation', 'core', 'soul'], forging: ['qi', 'foundation', 'core', 'soul', 'forging'] };
export const FIRST_REALM = 50, FIRST_SECT = 15, FIRST_REGION = 8, FIRST_TRIB = 30, NATURAL_END = 15, DEED_CAP = 30, KNOW_CAP = 60, FLOOR = 5, CHILD_FLOOR = 2, DEED_PAY = 3;
const DEED_SHARE = [1, 0.5, 0.25];   // the same kind of deed, in the soul's 1st, 2nd, 3rd+ life

/** Lines of the Chronicle that are deeds: not being born, not dying, not just going somewhere. Their kind is how they begin. */
const NOT_DEEDS = /^(born|died|went |left |came |took a boat|set out|returned|travel|arrived|crossed into|should have died)/i;
export function deedKinds(s: GameState): string[] {
  const kinds = new Set<string>();
  for (const e of s.chronicle) {
    const t = e.text.trim();
    if (!t || NOT_DEEDS.test(t)) continue;
    kinds.add(t.split(/[\s,.;:]+/)[0].toLowerCase());
  }
  return [...kinds];
}
/** The life ended on its own: old age, the years ran out, or past four fifths of its span. */
export function naturalEnd(s: GameState) {
  const cause = String(s.flags.deathCause || s.chronicle[s.chronicle.length - 1]?.text || '');
  return /old age|lifespan|years ran out/i.test(cause) || ageYears(s) >= s.char.lifespan * 0.8;
}

export function reckon(s: GameState, before: Ledger): Reckoning {
  const L: Ledger = { realms: [...before.realms], regions: [...before.regions], sect: before.sect, trib: before.trib, confirmed: [...before.confirmed], deeds: { ...before.deeds } };
  const lines: Line[] = [];
  const add = (key: string, label: string, amount: number, note?: string) => { if (amount > 0) lines.push({ key, label, amount, note }); };
  // the floor: every life gives something; a child's death gives little (§4.1: no farming quick deaths)
  const age = ageYears(s);
  if (age < 16) return { lines: [{ key: 'floor', label: 'A life, too short', amount: CHILD_FLOOR }], total: CHILD_FLOOR, ledger: L };   // §4.1: a little, and nothing else
  add('floor', 'A life, lived', FLOOR);
  // how far it got
  const step = furthest(s);
  add('far', 'How far it got', STEP_PAY[step], step);
  // firsts, once per soul, ever
  for (const r of REALMS_OF[step]) if (!L.realms.includes(r)) { L.realms.push(r); add(`realm:${r}`, 'The first time the soul reached it', FIRST_REALM, r); }
  if ((s.sect || s.flags.deserter) && !L.sect) { L.sect = true; add('sect', 'The first time the soul belonged to a sect', FIRST_SECT); }
  const regions = [...new Set(Object.keys(s.flags.visits || {}).map(id => ATLAS[id]?.region).filter((r): r is string => !!r))];
  const newRegions = regions.filter(r => !L.regions.includes(r));
  if (newRegions.length) { L.regions.push(...newRegions); add('regions', newRegions.length === 1 ? 'A land the soul had never walked' : `${newRegions.length} lands the soul had never walked`, newRegions.length * FIRST_REGION); }
  if (((s.char.core || 0) > 0 || (s.char.soul || 0) >= 1) && !L.trib) { L.trib = true; add('trib', 'The first time the soul stood under heaven\'s lightning, and lived', FIRST_TRIB); }
  // what it learned that the soul had never known
  const known = Object.values(s.knowledge.records).filter(r => r.status === 'confirmed').map(r => r.id);
  const newKnown = known.filter(id => !L.confirmed.includes(id));
  L.confirmed.push(...newKnown);
  add('know', newKnown.length === 1 ? 'One thing the soul had never known' : `${newKnown.length} things the soul had never known`, Math.min(KNOW_CAP, Math.floor(newKnown.length / 2)));
  // deeds: each kind once a life; the same kind pays less in later lives
  let deeds = 0;
  for (const k of deedKinds(s)) { const n = L.deeds[k] || 0; deeds += DEED_SHARE[Math.min(n, DEED_SHARE.length - 1)]; L.deeds[k] = n + 1; }
  add('deeds', 'What it did', Math.min(DEED_CAP, Math.floor(deeds * DEED_PAY)));
  // a life that ran its course is never worth less than one thrown away (§4.1)
  if (naturalEnd(s)) add('natural', 'It ran its course', NATURAL_END);
  return { lines, total: lines.reduce((n, l) => n + l.amount, 0), ledger: L };
}
