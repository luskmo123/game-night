// narrate() and parseIntent() (docs/AI_NARRATOR.md §2, §3). The engine has already decided everything;
// these only produce words. Every failure returns null, and the template text simply stays.
// Never consumes the game's RNG; never changes game state except through applyText (the cosmetic cache).
import type { GameState } from '../engine/state';
import { AiClient } from './client';
import { eventOf, safeContext, lifeContext, talkContext } from './context';
import { NARRATE_SYSTEM, INTENT_SYSTEM, CHRONICLE_SYSTEM, TALK_SYSTEM, narrateUser, chronicleUser, talkUser } from './prompts';
import { validateNarration, validateIntent, validateChronicle, validateTalk } from './validate';

/** Rejections are logged in dev builds only, so prompts can be improved (never the key, never the prompt body). */
export const rejections: string[] = [];
const note = (why: string) => { rejections.push(why); if (rejections.length > 50) rejections.shift(); };

/** Narrate the action that turned `before` into `after`. Resolves to the text, or null (use the template). */
export async function narrate(client: AiClient | null, before: GameState, after: GameState): Promise<{ id: string; text: string } | null> {
  if (!client || !client.ready) return null;
  const ev = eventOf(before, after);
  if (!ev || after.textCache?.[ev.id]) return null;
  const ctx = safeContext(after, ev, client.settings.voices);
  try {
    const raw = await client.generate({ system: NARRATE_SYSTEM, user: narrateUser(ctx), maxTokens: 300, json: true });
    const v = validateNarration(raw, ctx);
    if (!v.ok) { note(v.reason); return null; }
    return { id: ev.id, text: v.text };
  } catch (e) { note((e as Error).message); return null; }
}

/** Store narration in the save's cosmetic cache. Touches nothing else. */
export function applyText(s: GameState, id: string, text: string): GameState {
  return { ...s, textCache: { ...(s.textCache || {}), [id]: text } };
}

/** The Chronicle and epitaph, written once, at death, from the recorded life only. */
export async function writeChronicle(client: AiClient | null, s: GameState): Promise<{ chronicle: string; epitaph: string } | null> {
  if (!client || !client.ready || !s.dead || s.textCache?.chronicle) return null;
  const life = lifeContext(s);
  try {
    const raw = await client.generate({ system: CHRONICLE_SYSTEM, user: chronicleUser(life), maxTokens: 700, json: true, model: client.settings.chronicleModel || undefined, timeoutMs: 30_000 });
    const v = validateChronicle(raw, life);
    if (!v.ok) { note(v.reason); return null; }
    return { chronicle: v.chronicle, epitaph: v.epitaph };
  } catch (e) { note((e as Error).message); return null; }
}

/** Free text → one of the available choices. The engine still checks the result is legal. */
export async function parseIntent(client: AiClient | null, input: string, available: { id: string; text: string }[]) {
  if (!client || !client.ready || !input.trim()) return null;
  try {
    const raw = await client.generate({ system: INTENT_SYSTEM, user: JSON.stringify({ ACTIONS: available, PLAYER: input.slice(0, 300) }), maxTokens: 80, json: true });
    const v = validateIntent(raw, available.map(a => a.id));
    if (!v.ok) { note(v.reason); return null; }
    return v;
  } catch (e) { note((e as Error).message); return null; }
}

/** What a person says back to the player's own words (update 020). Null means they say nothing you can hear. */
export async function talkReply(client: AiClient | null, s: GameState, npcId: string, said: string): Promise<string | null> {
  if (!client || !client.ready || !said.trim() || !s.npcs[npcId]) return null;
  const ctx = talkContext(s, npcId, said);
  try {
    const raw = await client.generate({ system: TALK_SYSTEM, user: talkUser(ctx), maxTokens: 220, json: true });
    const v = validateTalk(raw, ctx, Object.values(s.npcs).filter(n => n.met).map(n => n.name));
    if (!v.ok) { note(v.reason); return null; }
    return v.text;
  } catch (e) { note((e as Error).message); return null; }
}
