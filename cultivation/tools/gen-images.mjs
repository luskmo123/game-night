// Generate the game's illustrations with Replicate, ONCE, and save them as files (never at play time).
//
//   1. Put your token in cultivation/.env.local (this file is git-ignored):
//        REPLICATE_API_TOKEN=r8_xxxxxxxxxxxxxxxx
//   2. Run from the cultivation folder:
//        npm run images                        → every image that doesn't exist yet
//        npm run images -- --only village,gate → just these
//        npm run images -- --force             → redo existing ones too
//        npm run images -- --draft             → cheap, fast test pictures (flux-schnell)
//        npm run images -- --draft --out drafts → …saved in cultivation/drafts/ instead of the game
//        npm run images -- --prompts clothing-prompts.json --out ../futureGame/... → design sheets (not used by the game)
//   Prompts and the shared art style live in tools/image-prompts.json.
//   Output: public/img/<id>.webp (shipped with the game by Vite).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = name => args.includes(`--${name}`);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

// token: environment first, then .env.local
let token = process.env.REPLICATE_API_TOKEN;
const envFile = join(root, '.env.local');
if (!token && existsSync(envFile)) {
  const m = readFileSync(envFile, 'utf8').match(/^\s*REPLICATE_API_TOKEN\s*=\s*(\S+)/m);
  if (m) token = m[1].replace(/^['"]|['"]$/g, '');
}
if (!token) {
  console.error('No Replicate token. Create cultivation/.env.local with a line:\n  REPLICATE_API_TOKEN=r8_...\n(get one at replicate.com → Account → API tokens)');
  process.exit(1);
}

const model = opt('model') || (flag('draft') ? 'black-forest-labs/flux-schnell' : 'black-forest-labs/flux-dev');
const { style, portraitStyle, itemStyle, outfitStyle, illusStyle, faceStyle, mapStyle, images } = JSON.parse(readFileSync(join(root, 'tools', opt('prompts') || 'image-prompts.json'), 'utf8'));   // --prompts clothing-prompts.json → design pictures, not the game's
const only = opt('only') ? opt('only').split(',') : null;
const outDir = opt('out') ? join(root, opt('out')) : join(root, 'public', 'img');   // --out drafts → keep test pictures out of the game
mkdirSync(outDir, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(url, init = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
    if (res.status === 429 && attempt < 5) { await sleep(5000 * (attempt + 1)); continue; }   // rate limited
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${res.status} ${body.detail || body.title || JSON.stringify(body)}`);
    return body;
  }
}

let made = 0, skipped = 0, failed = 0;
for (const im of images) {
  if (only && !only.includes(im.id)) continue;
  const file = join(outDir, `${im.id}.webp`);
  if (existsSync(file) && !flag('force')) { skipped++; continue; }
  const prompt = `${im.prompt}. ${im.kind === 'portrait' && portraitStyle ? portraitStyle : im.kind === 'item' && itemStyle ? itemStyle : im.kind === 'outfit' && outfitStyle ? outfitStyle : im.kind === 'illus' && illusStyle ? illusStyle : im.kind === 'gface' && faceStyle ? faceStyle : im.kind === 'map' && mapStyle ? mapStyle : style}`;
  process.stdout.write(`• ${im.id} … `);
  try {
    let p = await call(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method: 'POST', headers: { Prefer: 'wait' },
      body: JSON.stringify({ input: { prompt, aspect_ratio: im.aspect || '16:9', output_format: 'webp', output_quality: 85, num_outputs: 1 } }),
    });
    while (['starting', 'processing'].includes(p.status)) { await sleep(1500); p = await call(p.urls.get); }
    if (p.status !== 'succeeded') throw new Error(p.error || p.status);
    const url = Array.isArray(p.output) ? p.output[0] : p.output;
    const img = await fetch(url);
    writeFileSync(file, Buffer.from(await img.arrayBuffer()));
    made++; console.log('done');
  } catch (e) {
    failed++; console.log(`FAILED: ${e.message}`);
    // no point trying the rest: bad token or no credit
    if (/^(401|402|403) /.test(e.message)) {
      console.log(e.message.startsWith('402') ? '\nAdd credit at replicate.com → Account → Billing, then run this again.' : '\nThe token was refused. Check cultivation/.env.local.');
      break;
    }
  }
}
console.log(`\n${made} made, ${skipped} already there, ${failed} failed. Model: ${model}`);
console.log('Next: npm run build (copies the pictures into the website).');
