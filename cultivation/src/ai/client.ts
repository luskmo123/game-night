// The only code that talks to an AI service (docs/AI_NARRATOR.md §1.1, §3).
// Provider-agnostic: generate({ system, user, maxTokens, json }) → text. Timeout, usage and budget live here.
// The player's key is passed in per call and never stored, logged or put into game state from here.

export type ProviderId = 'anthropic' | 'gemini' | 'openai_compatible' | 'mock';
export interface AiSettings {
  enabled: boolean;                 // AI narrator on/off (default off)
  provider: ProviderId;
  model: string;                    // model id for the chosen provider
  baseUrl: string;                  // openai_compatible only, e.g. http://localhost:11434/v1
  monthlyBudget: number;            // USD; calls stop when the estimate reaches it
  timeoutMs: number;
  voices: boolean;                  // NPCs speak in their own voices (personality + memories of you)
  freeText: boolean;                // a box to type what you want to do
  chronicleModel: string;           // model for the Chronicle and epitaph at death ('' = same model)
}
export const DEFAULT_SETTINGS: AiSettings = { enabled: false, provider: 'anthropic', model: 'claude-haiku-5-5', baseUrl: '', monthlyBudget: 2, timeoutMs: 8000, voices: true, freeText: false, chronicleModel: '' };
export const DEFAULT_MODEL: Record<ProviderId, string> = {
  anthropic: 'claude-haiku-5-5', gemini: 'gemini-flash-lite-latest', openai_compatible: '', mock: 'mock',
};

/** USD per million tokens. Estimates from AI_NARRATOR.md §1; check the provider's pricing page before release. */
export const PRICES: Record<string, { input: number; output: number; cached: number }> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cached: 0.01 },
  'claude-sonnet-5-5': { input: 2, output: 10, cached: 0.1 },
};
export interface Usage { month: string; calls: number; inputTokens: number; outputTokens: number; cost: number; warned?: boolean }
export const monthKey = (now: number) => new Date(now).toISOString().slice(0, 7);
export const emptyUsage = (now: number): Usage => ({ month: monthKey(now), calls: 0, inputTokens: 0, outputTokens: 0, cost: 0 });
export function priceOf(model: string, input: number, output: number, cached = 0) {
  const p = PRICES[model];
  if (!p) return 0;                                       // free tiers, local models: tokens are counted, cost is not
  return ((input - cached) * p.input + cached * p.cached + output * p.output) / 1e6;
}

export interface GenerateRequest { system: string; user: string; maxTokens: number; json?: boolean; model?: string; timeoutMs?: number }
export interface GenerateResult { text: string; inputTokens: number; outputTokens: number; cachedTokens: number }
export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;
export type Mock = (req: GenerateRequest) => Promise<string> | string;

export class AiError extends Error { constructor(msg: string, public status = 0) { super(msg); } }

export interface ClientDeps { fetch: FetchLike; now: () => number; mock?: Mock }
export class AiClient {
  usage: Usage;
  private coolUntil = 0;
  constructor(public settings: AiSettings, private key: string, private deps: ClientDeps, usage?: Usage) {
    this.usage = usage && usage.month === monthKey(deps.now()) ? { ...usage } : emptyUsage(deps.now());
  }
  /** True if the budget is spent this month (calls stop). */
  get overBudget() { return this.usage.cost >= this.settings.monthlyBudget; }
  get ready() { return this.settings.enabled && (this.settings.provider === 'mock' || !!this.key) && !this.overBudget && this.deps.now() >= this.coolUntil; }

  async generate(req: GenerateRequest): Promise<string> {
    if (this.usage.month !== monthKey(this.deps.now())) this.usage = emptyUsage(this.deps.now());
    if (this.overBudget) throw new AiError('budget');
    if (this.deps.now() < this.coolUntil) throw new AiError('cooling down', 429);
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, rej) => { timer = setTimeout(() => { ctrl?.abort(); rej(new AiError('timeout')); }, req.timeoutMs ?? this.settings.timeoutMs); });
    try {
      const r = await Promise.race([this.call(req, ctrl?.signal), timeout]);
      this.usage.calls += 1; this.usage.inputTokens += r.inputTokens; this.usage.outputTokens += r.outputTokens;
      this.usage.cost += priceOf(req.model || this.settings.model, r.inputTokens, r.outputTokens, r.cachedTokens);
      return r.text;
    } catch (e) {
      // rate limits: back off quietly for a minute and let the templates carry the game
      if (e instanceof AiError && e.status === 429) this.coolUntil = this.deps.now() + 60_000;
      throw e;
    } finally { if (timer) clearTimeout(timer); }
  }

  private async call(req: GenerateRequest, signal?: AbortSignal): Promise<GenerateResult> {
    const { provider } = this.settings, model = req.model || this.settings.model;
    if (provider === 'mock') {
      if (!this.deps.mock) throw new AiError('no mock');
      const text = await this.deps.mock(req);
      return { text, inputTokens: Math.ceil((req.system.length + req.user.length) / 4), outputTokens: Math.ceil(text.length / 4), cachedTokens: 0 };
    }
    const post = async (url: string, headers: Record<string, string>, body: unknown) => {
      const res = await this.deps.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
      if (!res.ok) throw new AiError(`HTTP ${res.status}`, res.status);
      return res.json();
    };
    if (provider === 'anthropic') {
      const d = await post('https://api.anthropic.com/v1/messages', {
        'x-api-key': this.key, 'anthropic-version': '2023-06-01',
        // allowed only because the key is the player's own (AI_NARRATOR.md §7)
        'anthropic-dangerous-direct-browser-access': 'true',
      }, { model, max_tokens: req.maxTokens, system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: req.user }] });
      const text = (d.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
      return { text, inputTokens: (d.usage?.input_tokens || 0) + (d.usage?.cache_read_input_tokens || 0), outputTokens: d.usage?.output_tokens || 0, cachedTokens: d.usage?.cache_read_input_tokens || 0 };
    }
    if (provider === 'gemini') {
      const d = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': this.key }, {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: 'user', parts: [{ text: req.user }] }],
        generationConfig: { maxOutputTokens: req.maxTokens, ...(req.json ? { responseMimeType: 'application/json' } : {}) },
      });
      const text = (d.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
      return { text, inputTokens: d.usageMetadata?.promptTokenCount || 0, outputTokens: d.usageMetadata?.candidatesTokenCount || 0, cachedTokens: d.usageMetadata?.cachedContentTokenCount || 0 };
    }
    // openai_compatible: any service speaking the chat-completions format, including local servers
    const base = this.settings.baseUrl.replace(/\/+$/, '');
    if (!base) throw new AiError('no base URL');
    const d = await post(`${base}/chat/completions`, this.key ? { authorization: `Bearer ${this.key}` } : {}, {
      model, max_tokens: req.maxTokens, messages: [{ role: 'system', content: req.system }, { role: 'user', content: req.user }],
    });
    return { text: d.choices?.[0]?.message?.content || '', inputTokens: d.usage?.prompt_tokens || 0, outputTokens: d.usage?.completion_tokens || 0, cachedTokens: 0 };
  }
}
