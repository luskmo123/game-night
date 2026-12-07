// Paint a map over a layout sketch (image-to-image), so the painting keeps our geography.
//   node tools/gen-map.mjs <layout.png> <out.webp> <strength 0..1 | canny | kontext> [seed]
// The layout is drawn from data/maps.ts (where each mountain, river and town is); the AI only paints it.
// Token: REPLICATE_API_TOKEN, or cultivation/.env.local (git-ignored). Never printed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [layout, out, strength = '0.8', seed] = process.argv.slice(2);
let token = process.env.REPLICATE_API_TOKEN;
const envFile = join(root, '.env.local');
if (!token && existsSync(envFile)) { const m = readFileSync(envFile, 'utf8').match(/^\s*REPLICATE_API_TOKEN\s*=\s*(\S+)/m); if (m) token = m[1].replace(/^['"]|['"]$/g, ''); }
if (!token) { console.log('No token.'); process.exit(1); }

const prompt = [
  'an illustrated map of a small ancient Chinese country, painted as one continuous traditional Chinese ink-brush landscape painting (shan shui), seen from a high bird\'s-eye view as on a classical scroll map',
  'chains of mountains of many shapes, steep karst pillars, rounded ridges and sharp peaks, with ink-washed faces and bands of white mist between them, in jade green and blue-grey with ink outlines',
  'a wide winding river of blue-green water with ripples and soft ink banks, rice fields and farmland on the plains as fine brushed rows, small groves of trees as tiny ink dots, a grey reed marsh with pools',
  'tiny clustered grey-tiled rooftops for villages and towns, a small walled city, a few small temple halls among the mountains, tiny brushed dots of trees in groups',
  'everything in the same brush and the same palette: warm aged rice paper, ochre, jade green, teal, ink black, a touch of vermilion; consistent fine ink linework; the land fills the whole picture',
  'no text, no letters, no characters, no labels, no seals, no compass, no border',
].join('. ');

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
const image = `data:image/png;base64,${readFileSync(layout).toString('base64')}`;
// strength "canny": the layout is ink line art, and a model that follows its edges paints everything else freely
const canny = strength === 'canny', kontext = strength === 'kontext';
const editPrompt = 'Repaint this rough sketch map as a finished, richly detailed illustrated map in traditional Chinese ink-brush landscape painting style (shan shui), on aged warm rice paper, seen from a high bird-eye view. Keep every element exactly where it is: the mountain ranges in the north-west, north-east, west and south-east become chains of ink-washed jade and blue-grey mountains with white mist between them; the blue line becomes a wide winding river of blue-green water with ripples; the green area becomes plains with brushed rice fields and small groves; the grey-green area becomes a reed marsh with pools; the small dark rectangles become tiny clusters of grey-tiled rooftops; the rectangle outline becomes a small walled city; the pale yellow corner becomes desert sand. One consistent brush and palette everywhere. Do not add any text, letters, labels, seals, borders or compass.';
let p = await call(`https://api.replicate.com/v1/models/black-forest-labs/${kontext ? 'flux-kontext-pro' : canny ? 'flux-canny-dev' : 'flux-dev'}/predictions`, {
  method: 'POST', headers: { Prefer: 'wait' },
  body: JSON.stringify({ input: kontext
    ? { prompt: editPrompt, input_image: image, aspect_ratio: 'match_input_image', output_format: 'png', safety_tolerance: 2, ...(seed ? { seed: Number(seed) } : {}) }
    : canny
    ? { prompt, control_image: image, guidance: 30, num_inference_steps: 40, output_format: 'webp', output_quality: 90, ...(seed ? { seed: Number(seed) } : {}) }
    : { prompt, image, prompt_strength: Number(strength), num_inference_steps: 40, guidance: 3.5, output_format: 'webp', output_quality: 90, ...(seed ? { seed: Number(seed) } : {}) } }),
});
while (['starting', 'processing'].includes(p.status)) { await sleep(1500); p = await call(p.urls.get); }
if (p.status !== 'succeeded') { console.log('FAILED', p.error || p.status); process.exit(1); }
const url = Array.isArray(p.output) ? p.output[0] : p.output;
writeFileSync(out, Buffer.from(await (await fetch(url)).arrayBuffer()));
console.log('done', out);
