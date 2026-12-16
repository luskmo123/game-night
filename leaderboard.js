// Withered Bones leaderboard storage (docs: futureGame/ForCultivationTextbase/docs/REGRESSION.md §10).
// Online it uses Upstash Redis over its REST API. The two settings live only in the host's environment variables
// (Render → the service → Environment): UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. They are never sent to a
// browser and never written into a reply. For now this file only answers "is the storage set up and reachable?".

const KEYS = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'];

/** Checks the settings and pings the database. Returns a plain object that is safe to show to anyone. */
async function health() {
  const raw = { url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN };
  const missing = KEYS.filter((k, i) => !(i ? raw.token : raw.url));
  if (missing.length) return { storage: 'not set up', problem: `Missing in Render → Environment: ${missing.join(', ')}. Check the spelling of the key names exactly.` };
  if (raw.url !== raw.url.trim() || raw.token !== raw.token.trim()) return { storage: 'error', problem: 'A value has a space or a new line at its start or end. Paste it again without spaces.' };
  if (!/^https:\/\/[^\s/]+\.upstash\.io\/?$/.test(raw.url)) return { storage: 'error', problem: 'UPSTASH_REDIS_REST_URL does not look like an Upstash REST URL (https://<name>.upstash.io). Did the token and the URL get swapped, or is it the redis:// address instead of the REST one?' };
  try {
    const r = await fetch(`${raw.url.replace(/\/$/, '')}/ping`, { headers: { Authorization: `Bearer ${raw.token}` }, signal: AbortSignal.timeout(6000) });
    if (r.status === 401 || r.status === 403) return { storage: 'error', problem: 'Upstash refused the token. Copy the REST token again (not the read-only one).' };
    if (!r.ok) return { storage: 'error', problem: `Upstash answered with status ${r.status}.` };
    const body = await r.json().catch(() => ({}));
    return body.result === 'PONG' ? { storage: 'connected' } : { storage: 'error', problem: 'Upstash answered, but not as expected.' };
  } catch (e) {
    return { storage: 'error', problem: e.name === 'TimeoutError' ? 'Upstash did not answer in time.' : 'Could not reach Upstash. Check the URL.' };
  }
}

module.exports = { health };
