// Tiny key-value store: IndexedDB when available, localStorage as fallback (CLAUDE.md §1).
const DB = 'withered-bones', STORE = 'kv';
let dbp: Promise<IDBDatabase> | null = null;

let idbBroken = false;
// Some browsers (private modes, locked-down profiles) never answer indexedDB.open; give up after 1.5 s.
function openDb(): Promise<IDBDatabase> {
  if (!dbp) dbp = new Promise((res, rej) => {
    const timer = setTimeout(() => { idbBroken = true; rej(new Error('IndexedDB did not answer')); }, 1500);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => { clearTimeout(timer); res(r.result); };
    r.onerror = () => { clearTimeout(timer); idbBroken = true; rej(r.error); };
  });
  return dbp;
}
async function tx<T>(mode: IDBTransactionMode, fn: (st: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((res, rej) => { const r = fn(db.transaction(STORE, mode).objectStore(STORE)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
const hasIdb = () => { try { return !idbBroken && typeof indexedDB !== 'undefined'; } catch { return false; } };
const LS = 'wb:';

export async function get<T>(key: string): Promise<T | undefined> {
  if (hasIdb()) { try { return await tx<T>('readonly', st => st.get(key) as IDBRequest<T>); } catch { /* fall through */ } }
  try { const v = localStorage.getItem(LS + key); return v ? JSON.parse(v) : undefined; } catch { return undefined; }
}
export async function set(key: string, value: unknown): Promise<void> {
  if (hasIdb()) { try { await tx('readwrite', st => st.put(value, key)); return; } catch { /* fall through */ } }
  try { localStorage.setItem(LS + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}
export async function del(key: string): Promise<void> {
  if (hasIdb()) { try { await tx('readwrite', st => st.delete(key)); return; } catch { /* fall through */ } }
  try { localStorage.removeItem(LS + key); } catch { /* ignore */ }
}
