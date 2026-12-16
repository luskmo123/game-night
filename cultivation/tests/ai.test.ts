// The AI narrator (docs/AI_NARRATOR.md §9): the 7 required tests, plus checks on the safe context and validation.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { rand } from '../src/engine/rng';
import { AiClient, DEFAULT_SETTINGS, type AiSettings, type Mock, type FetchLike } from '../src/ai/client';
import { narrate, applyText, parseIntent, writeChronicle, rejections } from '../src/ai/narrator';
import { eventOf, safeContext, lifeContext } from '../src/ai/context';
import { validateNarration, validateChronicle } from '../src/ai/validate';
import { exportText } from '../src/save/slots';
import { migrate } from '../src/save/migrations';

const KEY = 'sk-test-SECRET-KEY-1234567890';
const settings = (over: Partial<AiSettings> = {}): AiSettings => ({ ...DEFAULT_SETTINGS, enabled: true, provider: 'mock', model: 'claude-haiku-5-5', ...over });
const mockClient = (mock: Mock, over: Partial<AiSettings> = {}) => new AiClient(settings(over), KEY, { fetch: (() => { throw new Error('no network in tests'); }) as any, now: () => Date.now(), mock });
/** A mock that rewrites the template faithfully (first sentence of it, slightly reworded). */
const faithful: Mock = req => { const ev = JSON.parse(req.user).EVENT_RESULT; return JSON.stringify({ text: ev.template[0] }); };

function born(seed = 11) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  return s;
}
/** Play `steps` random choices; for each action, optionally run the narrator the way the UI does. */
async function play(seed: number, steps: number, client: AiClient | null) {
  let s = born(seed);
  const picker = emptyState(seed ^ 77);
  for (let i = 0; i < steps && !s.dead; i++) {
    const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
    const before = s;
    s = act(s, ch[Math.floor(rand(picker) * ch.length)].id, SCENES[s.scene.id].input ? 'Gu An' : undefined);
    const r = await narrate(client, before, s);
    if (r) s = applyText(s, r.id, r.text);
  }
  return s;
}
const withoutCache = (s: GameState) => ({ ...s, textCache: {} });
afterEach(() => { vi.useRealTimers(); });

describe('AI narrator: required tests', () => {
  it('1. with AI off, the full game runs and every narrated action keeps its template text', async () => {
    const s = await play(5, 300, null);
    expect(s.textCache).toEqual({});
    const actions = new Set(s.log.filter(l => l.k === 'narr' || l.k === 'warm' || l.k === 'death').map(l => l.a));
    expect(actions.size).toBeGreaterThan(20);
    expect(s.log.every(l => typeof l.t === 'string' && l.t.length > 0)).toBe(true);
  });

  it('2. a mocked response with a forbidden term is rejected and the template stays', async () => {
    let s = born(3); s.scene = { id: 'village' };
    const before = s; s = act(s, 'train');
    const client = mockClient(() => JSON.stringify({ text: 'You train on the dike. Your Qi Refining grows. The Cold Pine Sect will want you.' }));
    expect(await narrate(client, before, s)).toBeNull();
    expect(rejections[rejections.length - 1]).toMatch(/forbidden term/);
    expect(s.textCache).toEqual({});
  });

  it('3. a mocked parseIntent naming an unavailable action is rejected', async () => {
    const available = [{ id: 'work', text: 'Work the fields' }, { id: 'train', text: 'Train your body' }];
    const bad = mockClient(() => JSON.stringify({ actionId: 'fly_to_heaven', params: {}, confidence: 0.99 }));
    expect(await parseIntent(bad, 'I fly to heaven', available)).toBeNull();
    const good = mockClient(() => JSON.stringify({ actionId: 'train', params: {}, confidence: 0.8 }));
    expect(await parseIntent(good, 'I run the dike with stones', available)).toMatchObject({ ok: true, actionId: 'train' });
  });

  it('4. the engine state after every action is identical with AI on and AI off (same seed)', async () => {
    const off = await play(24, 250, null);   // seed 21 → 24 (update 062): the new dig actions changed the random path; 21 now narrates exactly 10
    const on = await play(24, 250, mockClient(faithful));
    expect(Object.keys(on.textCache).length).toBeGreaterThan(10);    // the narrator really ran
    expect(withoutCache(on)).toEqual(withoutCache(off));             // and changed nothing else, not even the RNG
  });

  it('5. the API key never appears in saves, exports or logs', async () => {
    const logs: string[] = [];
    const spy = ['log', 'warn', 'error', 'info', 'debug'].map(m => vi.spyOn(console, m as 'log').mockImplementation((...a: unknown[]) => { logs.push(a.map(String).join(' ')); }));
    // also exercise a real provider path with a failing fetch, which is where a key could leak into an error
    const failing: FetchLike = async () => ({ ok: false, status: 401, json: async () => ({ error: 'bad key' }) });
    const anth = new AiClient(settings({ provider: 'anthropic' }), KEY, { fetch: failing, now: () => Date.now() });
    const s = await play(8, 120, mockClient(faithful));
    let t = born(9); t.scene = { id: 'village' }; const b = t; t = act(t, 'train'); await narrate(anth, b, t);
    spy.forEach(x => x.mockRestore());
    const saved = JSON.stringify(s) + exportText({ state: s, savedAt: 1, playSeconds: 1 }) + JSON.stringify(migrate(JSON.parse(JSON.stringify(s))));
    expect(saved.includes(KEY)).toBe(false);
    expect(logs.join('\n').includes(KEY)).toBe(false);
    expect(rejections.join('\n').includes(KEY)).toBe(false);
  });

  it('6. the monthly budget stops calls', async () => {
    let calls = 0;
    const big = 'x'.repeat(4000);
    const client = mockClient(req => { calls++; void req; return JSON.stringify({ text: big }); }, { monthlyBudget: 0.0005 });
    let s = born(4);
    for (let i = 0; i < 40; i++) { const b = s; s = act(s, choicesOf(s).filter(c => !c.locked)[0].id); await narrate(client, b, s); }
    expect(client.overBudget).toBe(true);
    const at = calls;
    for (let i = 0; i < 10; i++) { const b = s; s = act(s, choicesOf(s).filter(c => !c.locked)[0].id); await narrate(client, b, s); }
    expect(calls).toBe(at);
  });

  it('7. a 10-second response falls back without blocking input', async () => {
    vi.useFakeTimers();
    const slow = mockClient(() => new Promise<string>(res => setTimeout(() => res(JSON.stringify({ text: 'Too late.' })), 10_000)), { timeoutMs: 8000 });
    let s = born(6); s.scene = { id: 'village' }; const b = s; s = act(s, 'train');
    const pending = narrate(slow, b, s);
    // input is not blocked: the player can act again at once, while the narrator is still waiting
    const next = act(s, choicesOf(s).filter(c => !c.locked)[0].id);
    expect(next.actions).toBe(s.actions + 1);
    await vi.advanceTimersByTimeAsync(8001);
    expect(await pending).toBeNull();
    expect(rejections[rejections.length - 1]).toMatch(/timeout/);
  });
});

describe('AI narrator: safe context and validation', () => {
  it('the context never carries hidden stats, true realms, lifespan or unknown terms', () => {
    let s = born(12); s.scene = { id: 'village' };
    s.char.realm = 'qi'; s.char.stage = 4; s.char.stats.luck = 97;
    const b = s; s = act(s, 'train');
    const ev = eventOf(b, s)!; expect(ev).toBeTruthy();
    const ctx = safeContext(s, ev), text = JSON.stringify({ ...ctx, forbiddenTerms: [] });
    expect(text).not.toMatch(/Qi Refining|lifespan|luck|comprehension|daoHeart|"stage"|"qi"/);
    expect(ctx.forbiddenTerms).toContain('Qi Refining');
    expect(ctx.forbiddenTerms).toContain('Cold Pine Sect');
  });

  const ctxFor = (template: string[], forbidden: string[] = ['Foundation', 'qi']) => ({
    character: { name: 'Gu An', age: 15, sex: 'female', background: 'farmer', visibleCondition: 'well' }, knownTerms: [], forbiddenTerms: forbidden,
    location: { displayName: 'Ashen Reed Village' }, presentNpcs: [], speakers: [], recentLog: [], tone: 'cold' as const,
    eventResult: { id: '9', choice: 'Listen', template, changes: [] },
  });
  it('a word the character does not know may appear only in a quote the template already had', () => {
    const ctx = ctxFor(['A man whispers: "Foundation," and holds out a jade box.']);
    expect(validateNarration(JSON.stringify({ text: 'A man leans close. "Foundation," he whispers, and shows you a jade box.' }), ctx).ok).toBe(true);
    expect(validateNarration(JSON.stringify({ text: 'The man offers you Foundation in a jade box.' }), ctx).ok).toBe(false);
    expect(validateNarration(JSON.stringify({ text: 'He shows you a jade box. "It is Foundation," you think.' }), ctxFor(['He shows you a jade box.'])).ok).toBe(false);
  });
  it('no new numbers, no new names, no hype, no exclamation marks, no long essays', () => {
    const ctx = ctxFor(['You carry seven sacks. Teacher Cen watches.']);
    expect(validateNarration(JSON.stringify({ text: 'You carry seven sacks while Teacher Cen watches from the door.' }), ctx).ok).toBe(true);
    expect(validateNarration(JSON.stringify({ text: 'You carry 9 sacks.' }), ctx).ok).toBe(false);
    expect(validateNarration(JSON.stringify({ text: 'You carry sacks while Elder Mo watches.' }), ctx).ok).toBe(false);
    expect(validateNarration(JSON.stringify({ text: 'You carry seven sacks!' }), ctx).ok).toBe(false);
    expect(validateNarration(JSON.stringify({ text: 'An epic day of sacks.' }), ctx).ok).toBe(false);
    expect(validateNarration(JSON.stringify({ text: 'Sacks. '.repeat(200) }), ctx).ok).toBe(false);
    expect(validateNarration('not json at all', ctx).ok).toBe(false);
  });
  it('rate limits make the client back off quietly', async () => {
    let n = 0;
    const limited: FetchLike = async () => { n++; return { ok: false, status: 429, json: async () => ({}) }; };
    const c = new AiClient(settings({ provider: 'anthropic' }), KEY, { fetch: limited, now: () => 1_000_000 });
    let s = born(2); s.scene = { id: 'village' }; const b = s; s = act(s, 'train');
    expect(await narrate(c, b, s)).toBeNull();
    expect(c.ready).toBe(false);
    expect(await narrate(c, b, s)).toBeNull();
    expect(n).toBe(1);
  });
});

describe('AI narrator: voices, the Chronicle, free text', () => {
  it('speakers get look, voice, feelings and memories of the player — never what they know', () => {
    let s = born(14); s.scene = { id: 'village' };
    const fam = Object.values(s.npcs).find(n => n.family)!;
    fam.knows = { 'world.ancestor': 'confirmed' }; fam.memories.push({ t: s.t, text: 'you mended the roof with me', weight: 1 });
    const b = s; s = act(s, 'family');
    const ev = eventOf(b, s); if (!ev) return;
    const ctx = safeContext(s, ev, true);
    const me = ctx.speakers.find(x => x.displayName === fam.name);
    if (ev.template.some(l => l.includes(fam.name))) {
      expect(me).toBeTruthy();
      expect(me!.remembers.join(' ')).toMatch(/mended the roof/);
    }
    expect(JSON.stringify(ctx.speakers)).not.toMatch(/world\.ancestor|knows/);
    expect(safeContext(s, ev, false).speakers).toEqual([]);
  });

  it('the Chronicle is written once at death, from the recorded life only', async () => {
    let s = born(15); s.chronicle.push({ t: s.t, age: 15, text: 'Killed a wolf in the hills with a knife.' });
    s.dead = true; s.epitaph = 'Gu An, of Ashen Reed Village. Lived 15 years.';
    const life = lifeContext(s);
    expect(validateChronicle(JSON.stringify({ chronicle: 'Gu An was born in Ashen Reed Village. At fifteen she killed a wolf in the hills with a knife.', epitaph: 'She lived fifteen years.' }), life).ok).toBe(true);
    expect(validateChronicle(JSON.stringify({ chronicle: 'Gu An joined the Cold Pine Sect.', epitaph: 'Gone.' }), life).ok).toBe(false);   // a word she never knew
    expect(validateChronicle(JSON.stringify({ chronicle: 'Gu An married Wei Lan.', epitaph: 'Gone.' }), life).ok).toBe(false);          // a person who never existed
    const c = mockClient(() => JSON.stringify({ chronicle: 'Gu An was born in Ashen Reed Village. She killed a wolf in the hills with a knife.', epitaph: 'Lived 15 years.' }));
    const r = await writeChronicle(c, s);
    expect(r?.epitaph).toBe('Lived 15 years.');
    const done = applyText(s, 'chronicle', r!.chronicle);
    expect(await writeChronicle(c, done)).toBeNull();                 // never twice
    expect(await writeChronicle(c, { ...s, dead: false })).toBeNull(); // only at death
  });

  it('free text: unsure answers come back as suggestions, all of them real choices', async () => {
    const available = [{ id: 'work', text: 'Work the fields' }, { id: 'train', text: 'Train your body' }, { id: 'tea', text: 'Listen at the tea shed' }];
    const c = mockClient(() => JSON.stringify({ actionId: 'tea', confidence: 0.4, alternatives: ['work', 'steal_a_horse'] }));
    const r = await parseIntent(c, 'hang about and hear gossip', available);
    expect(r).toMatchObject({ ok: true, actionId: 'tea', confidence: 0.4, alternatives: ['work'] });
  });
});

