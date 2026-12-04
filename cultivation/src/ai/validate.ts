// Checks every AI output before the player sees it (docs/AI_NARRATOR.md §6). Anything doubtful → template.
import type { SafeContext, LifeContext, TalkContext } from './context';
import { HYPE_WORDS, LIMITS } from './prompts';

export type Verdict = { ok: true; text: string } | { ok: false; reason: string };
const quoted = (t: string) => (t.match(/"[^"]*"|“[^”]*”/g) || []).join(' ');
const unquoted = (t: string) => t.replace(/"[^"]*"|“[^”]*”/g, ' ');
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
/** A restricted term, with simple variants (plural, possessive). Proper names are case-sensitive, like the render test. */
export function termRegex(term: string) {
  return new RegExp(`\\b${esc(term)}(s|es|'s)?\\b`, /^[a-z]/.test(term) ? 'i' : '');
}
function parseJson(raw: string): any {
  const t = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { return undefined; }
}

export function validateNarration(raw: string, ctx: SafeContext): Verdict {
  const j = parseJson(raw);
  if (!j || typeof j.text !== 'string') return { ok: false, reason: 'not JSON {text}' };
  const text = j.text.trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > LIMITS.narrateChars) return { ok: false, reason: 'too long' };
  if ((text.match(/[.?…]+(\s|$)/g) || []).length > LIMITS.narrateSentences + 1) return { ok: false, reason: 'too many sentences' };
  if (text.includes('!')) return { ok: false, reason: 'exclamation mark' };
  const low = text.toLowerCase();
  const hype = HYPE_WORDS.find(w => new RegExp(`\\b${esc(w)}\\b`).test(low));
  if (hype) return { ok: false, reason: `hype word: ${hype}` };
  const template = ctx.eventResult.template.join(' ');
  // forbidden terms: never outside quotes; inside quotes only if the template quoted that word too
  for (const term of ctx.forbiddenTerms) {
    const re = termRegex(term);
    if (re.test(unquoted(text))) return { ok: false, reason: `forbidden term: ${term}` };
    if (re.test(quoted(text)) && !re.test(quoted(template))) return { ok: false, reason: `forbidden term in a new quote: ${term}` };
  }
  // nothing new: every number and every name must already be in the facts
  const facts = [template, ctx.eventResult.changes.join(' '), ctx.eventResult.choice, ctx.character.name, ctx.location.displayName, ...ctx.presentNpcs.map(n => n.displayName), ...ctx.knownTerms].join(' ');
  for (const n of text.match(/\d+/g) || []) if (!new RegExp(`\\b${n}\\b`).test(facts)) return { ok: false, reason: `new number: ${n}` };
  const words = new Set(facts.match(/[A-Za-z][A-Za-z'-]*/g)?.map(w => w.toLowerCase()) || []);
  for (const m of text.matchAll(/(?<![.?!…"“]\s|^)(?<!\n)\b([A-Z][a-z'-]+)/g)) {
    const w = m[1];
    if (['I', 'You', 'Your', 'He', 'She', 'They', 'It', 'The', 'A', 'An'].includes(w)) continue;
    if (!words.has(w.toLowerCase())) return { ok: false, reason: `new name: ${w}` };
  }
  return { ok: true, text };
}

export function validateIntent(raw: string, available: string[]): { ok: true; actionId: string | null; confidence: number; alternatives: string[] } | { ok: false; reason: string } {
  const j = parseJson(raw);
  if (!j || !('actionId' in j)) return { ok: false, reason: 'not JSON {actionId}' };
  const alternatives = Array.isArray(j.alternatives) ? j.alternatives.filter((a: unknown) => typeof a === 'string' && available.includes(a as string)).slice(0, 3) : [];
  if (j.actionId === null) return { ok: true, actionId: null, confidence: 0, alternatives };
  if (typeof j.actionId !== 'string' || !available.includes(j.actionId)) return { ok: false, reason: `unavailable action: ${j.actionId}` };
  const confidence = Math.max(0, Math.min(1, Number(j.confidence) || 0));
  return { ok: true, actionId: j.actionId, confidence, alternatives: alternatives.filter((a: string) => a !== j.actionId) };
}

/** The Chronicle at death: same rules, measured against the recorded life. */
export function validateChronicle(raw: string, life: LifeContext): { ok: true; chronicle: string; epitaph: string } | { ok: false; reason: string } {
  const j = parseJson(raw);
  if (!j || typeof j.chronicle !== 'string' || typeof j.epitaph !== 'string') return { ok: false, reason: 'not JSON {chronicle, epitaph}' };
  const chronicle = j.chronicle.trim(), epitaph = j.epitaph.trim();
  if (!chronicle || !epitaph) return { ok: false, reason: 'empty' };
  if (chronicle.length > LIMITS.chronicleChars || epitaph.length > 300) return { ok: false, reason: 'too long' };
  const both = `${chronicle} ${epitaph}`;
  if (both.includes('!')) return { ok: false, reason: 'exclamation mark' };
  const hype = HYPE_WORDS.find(w => new RegExp(`\\b${esc(w)}\\b`).test(both.toLowerCase()));
  if (hype) return { ok: false, reason: `hype word: ${hype}` };
  for (const term of life.forbiddenTerms) if (termRegex(term).test(both)) return { ok: false, reason: `forbidden term: ${term}` };
  const facts = [life.name, life.birthplace, life.cause, life.epitaph, ...life.chronicle, ...life.knownTerms, String(life.ageAtDeath)].join(' ');
  for (const n of both.match(/\d+/g) || []) if (!new RegExp(`\\b${n}\\b`).test(facts)) return { ok: false, reason: `new number: ${n}` };
  const words = new Set(facts.match(/[A-Za-z][A-Za-z'-]*/g)?.map(w => w.toLowerCase()) || []);
  for (const m of both.matchAll(/(?<![.?!…"“]\s|^)\b([A-Z][a-z'-]+)/g)) {
    const w = m[1];
    if (['I', 'He', 'She', 'They', 'It', 'The', 'A', 'An', 'His', 'Her', 'Their'].includes(w)) continue;
    if (!words.has(w.toLowerCase())) return { ok: false, reason: `new name: ${w}` };
  }
  return { ok: true, chronicle, epitaph };
}

/** A person's spoken reply: short, cold, nothing forbidden anywhere (not even quoted), nothing invented. */
export function validateTalk(raw: string, ctx: TalkContext, knownNames: string[]): Verdict {
  const j = parseJson(raw);
  if (!j || typeof j.text !== 'string') return { ok: false, reason: 'not JSON {text}' };
  const text = j.text.trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > 420) return { ok: false, reason: 'too long' };
  if (text.includes('!')) return { ok: false, reason: 'exclamation mark' };
  const low = text.toLowerCase();
  const hype = HYPE_WORDS.find(w => new RegExp(`\\b${esc(w)}\\b`).test(low));
  if (hype) return { ok: false, reason: `hype word: ${hype}` };
  for (const term of ctx.forbiddenTerms) if (termRegex(term).test(text)) return { ok: false, reason: `forbidden term: ${term}` };
  if (/\d/.test(text)) return { ok: false, reason: 'a number' };
  if (/\b(AI|language model|assistant|game)\b/i.test(text)) return { ok: false, reason: 'broke character' };
  const facts = [ctx.person.name, ctx.character.name, ctx.location, ctx.playerSays, ...ctx.knownTerms, ...knownNames, ...ctx.recent].join(' ');
  const words = new Set(facts.match(/[A-Za-z][A-Za-z'-]*/g)?.map(w => w.toLowerCase()) || []);
  for (const m of text.matchAll(/(?<![.?…"“]\s|^|")\b([A-Z][a-z'-]+)/g)) {
    const w = m[1];
    if (['I', 'You', 'Your', 'He', 'She', 'They', 'It', 'The', 'A', 'An', 'We', 'My', 'Not', 'No', 'Yes'].includes(w)) continue;
    if (!words.has(w.toLowerCase())) return { ok: false, reason: `new name: ${w}` };
  }
  return { ok: true, text };
}
