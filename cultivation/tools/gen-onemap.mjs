// One prompt, one whole map (update 052): the model composes the picture freely; afterwards the place markers in
// data/maps.ts are moved to fit what it painted.  node tools/gen-onemap.mjs <model> <out> <promptfile> [seed]
// model: nano-banana (Google's Gemini image model on Replicate, ~$0.039) | flux-pro (flux-1.1-pro, ~$0.04) | schnell (flux-schnell, ~$0.003)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [model, out, promptFile, seed, ...refs] = process.argv.slice(2);   // refs: style reference pictures (nano-banana only)
let token = process.env.REPLICATE_API_TOKEN;
const envFile = join(root, '.env.local');
if (!token && existsSync(envFile)) { const m = readFileSync(envFile, 'utf8').match(/^\s*REPLICATE_API_TOKEN\s*=\s*(\S+)/m); if (m) token = m[1].replace(/^['"]|['"]$/g, ''); }
if (!token) { console.log('No token.'); process.exit(1); }
const prompt = readFileSync(promptFile, 'utf8').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(url, init = {}) {
  for (let i = 0; ; i++) {
    let res; try { res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) } }); }
    catch (e) { if (i < 4) { await sleep(3000); continue; } throw e; }
    if (res.status === 429 && i < 5) { await sleep(5000 * (i + 1)); continue; }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${res.status} ${body.detail || body.title || ''}`);
    return body;
  }
}
const path = model === 'nano-banana' ? 'google/nano-banana' : model === 'schnell' ? 'black-forest-labs/flux-schnell' : 'black-forest-labs/flux-1.1-pro';
const mime = (f) => (/\.jpe?g$/i.test(f) ? 'image/jpeg' : /\.webp$/i.test(f) ? 'image/webp' : 'image/png');
const image_input = refs.map(f => `data:${mime(f)};base64,${readFileSync(f).toString('base64')}`);
const input = model === 'nano-banana' ? { prompt, aspect_ratio: '16:9', output_format: 'png', ...(image_input.length ? { image_input } : {}) } : { prompt, aspect_ratio: '16:9', output_format: 'png', ...(seed && seed !== '-' ? { seed: Number(seed) } : {}) };
let p = await call(`https://api.replicate.com/v1/models/${path}/predictions`, { method: 'POST', headers: { Prefer: 'wait' }, body: JSON.stringify({ input }) });
while (['starting', 'processing'].includes(p.status)) { await sleep(1500); p = await call(p.urls.get); }
if (p.status !== 'succeeded') { console.log('FAILED', p.error || p.status); process.exit(1); }
const url = Array.isArray(p.output) ? p.output[0] : p.output;
writeFileSync(out, Buffer.from(await (await fetch(url)).arrayBuffer()));
console.log('done', out);
