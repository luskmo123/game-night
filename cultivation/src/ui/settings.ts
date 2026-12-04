// Settings screen: the optional AI narrator (docs/AI_NARRATOR.md §7). Off by default.
import { loadSettings, saveSettings, loadKey, saveKey, loadUsage } from '../ai/settings';
import { AiClient, DEFAULT_MODEL, monthKey, type ProviderId } from '../ai/client';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const NOTES: Record<ProviderId, string> = {
  anthropic: 'Claude (Anthropic). Paid per use; the default model is cheap. Get a key from the Claude Console.',
  gemini: 'Gemini (Google). Has a free tier with rate limits. On the free tier, Google may use prompts to improve its models.',
  openai_compatible: 'Any service that speaks the OpenAI chat format, or a model on your own computer (for example Ollama or LM Studio, free and offline). Some services block calls from a web page; local servers may need CORS turned on.',
  mock: 'Test mode.',
};

export async function settingsScreen(app: HTMLElement, back: () => void) {
  const s = await loadSettings(), key = await loadKey(), usage = await loadUsage();
  const u = usage && usage.month === monthKey(Date.now()) ? usage : undefined;
  app.innerHTML = `<div class="settings">
    <h1 style="font-size:36px">SETTINGS</h1>
    <h3>AI narrator (optional)</h3>
    <p class="note">The game decides everything. The AI only rewrites what already happened, in the same cold voice, using only words your character knows. If it is slow, fails or writes something wrong, you see the normal text. The game is complete without it.</p>
    <label class="check"><input type="checkbox" id="ai-on" ${s.enabled ? 'checked' : ''}> Turn the AI narrator on</label>
    <label for="ai-prov">Provider</label>
    <select id="ai-prov">${(['anthropic', 'gemini', 'openai_compatible'] as ProviderId[]).map(p => `<option value="${p}" ${s.provider === p ? 'selected' : ''}>${{ anthropic: 'Claude (Anthropic)', gemini: 'Gemini (Google, free tier)', openai_compatible: 'Custom / local (OpenAI format)', mock: 'Mock' }[p]}</option>`).join('')}</select>
    <p class="note" id="ai-note">${esc(NOTES[s.provider])}</p>
    <label for="ai-model">Model</label>
    <input type="text" id="ai-model" value="${esc(s.model)}" autocomplete="off">
    <div id="ai-base-wrap" ${s.provider === 'openai_compatible' ? '' : 'hidden'}><label for="ai-base">Base URL</label><input type="text" id="ai-base" value="${esc(s.baseUrl)}" placeholder="http://localhost:11434/v1" autocomplete="off"></div>
    <label for="ai-key">Your API key</label>
    <input type="password" id="ai-key" value="${esc(key)}" placeholder="${key ? '' : 'Paste your own key'}" autocomplete="off">
    <p class="note">Your key stays on this device. It is never put in a save, an export or a log.</p>
    <label class="check"><input type="checkbox" id="ai-voices" ${s.voices ? 'checked' : ''}> People speak in their own voices (how they talk, how they feel about you, what they remember)</label>
    <label class="check"><input type="checkbox" id="ai-free" ${s.freeText ? 'checked' : ''}> Let me type what I want to do</label>
    <label for="ai-chron">Model for the Chronicle at death (optional)</label>
    <input type="text" id="ai-chron" value="${esc(s.chronicleModel)}" placeholder="same model (for Claude, claude-sonnet-5-5 writes better)" autocomplete="off">
    <label for="ai-budget">Monthly budget (USD)</label>
    <input type="number" id="ai-budget" min="0" step="0.5" value="${s.monthlyBudget}">
    <p class="note">This month: ${u ? `${u.calls} calls, ${u.inputTokens + u.outputTokens} tokens, about $${u.cost.toFixed(3)}` : 'nothing yet'}. Costs are estimates; free and local models count as $0.</p>
    <div class="row2"><button class="primary" data-a="save">Save</button><button data-a="test">Test the connection</button><button data-a="back">← Back</button></div>
    <p class="note" id="ai-msg"></p>
  </div>`;
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  $<HTMLSelectElement>('ai-prov').onchange = () => {
    const p = $<HTMLSelectElement>('ai-prov').value as ProviderId;
    $('ai-note').textContent = NOTES[p];
    $<HTMLInputElement>('ai-model').value = DEFAULT_MODEL[p];
    $('ai-base-wrap').hidden = p !== 'openai_compatible';
  };
  const read = () => ({
    enabled: $<HTMLInputElement>('ai-on').checked, provider: $<HTMLSelectElement>('ai-prov').value as ProviderId,
    model: $<HTMLInputElement>('ai-model').value.trim(), baseUrl: $<HTMLInputElement>('ai-base').value.trim(),
    monthlyBudget: Math.max(0, Number($<HTMLInputElement>('ai-budget').value) || 0), timeoutMs: s.timeoutMs,
    voices: $<HTMLInputElement>('ai-voices').checked, freeText: $<HTMLInputElement>('ai-free').checked, chronicleModel: $<HTMLInputElement>('ai-chron').value.trim(),
  });
  app.onclick = async e => {
    const a = (e.target as HTMLElement).closest('[data-a]')?.getAttribute('data-a');
    if (a === 'back') return back();
    if (a === 'save') { await saveSettings(read()); await saveKey($<HTMLInputElement>('ai-key').value.trim()); $('ai-msg').textContent = 'Saved.'; }
    if (a === 'test') {
      $('ai-msg').textContent = 'Asking…';
      const c = new AiClient({ ...read(), enabled: true }, $<HTMLInputElement>('ai-key').value.trim(), { fetch: (url, init) => fetch(url, init) as any, now: () => Date.now() });
      try {
        const t = await c.generate({ system: 'Reply with JSON only: {"text": "..."}', user: 'Write the single word: ready', maxTokens: 20, json: true });
        $('ai-msg').textContent = t ? 'It answered. The narrator is ready.' : 'It answered with nothing.';
      } catch (err) { $('ai-msg').textContent = `No answer: ${(err as Error).message}. Check the key, the model name, and (for custom services) the base URL.`; }
    }
  };
}
