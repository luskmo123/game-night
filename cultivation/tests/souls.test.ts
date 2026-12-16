// Update 056 (REGRESSION.md §9): souls instead of save slots. Old saves become souls and nothing is lost; there is no
// going back; an import never replaces a soul that is here.
import { describe, it, expect, beforeEach } from 'vitest';

// the browser's storage, in memory (the store falls back to localStorage when there is no IndexedDB, as here)
const mem = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };

import { newGame, act, choicesOf } from '../src/engine/game';
import { set, get } from '../src/save/store';
import { listSouls, loadSoul, saveSoul, releaseSoul, canMakeSoul, makeSoul, keepLife, exportSoulText, importSoulText, migrateOldSlots, soulLevel, SOUL_MAX } from '../src/save/souls';
import { exportText } from '../src/save/slots';
import { migrate } from '../src/save/migrations';
import { die } from '../src/engine/core';
import type { GameState } from '../src/engine/state';

function life(seed: number, mode: 'mortal' | 'regression' = 'mortal', name = 'Lin Mo'): GameState {
  let s = newGame(seed); s = act(s, 'ok', name); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, mode);
  if (s.scene.id.startsWith('open.')) s = act(s, choicesOf(s).find(c => !c.locked)!.id);
  return s;
}
beforeEach(() => mem.clear());

describe('old saves become souls', () => {
  it('every old life becomes a soul; Dao Seeker becomes Regression; a dead life becomes the first past life; once only', async () => {
    const a = life(1, 'mortal', 'Gu An'), b = life(2, 'mortal', 'Shen Mu'), c = life(3, 'mortal', 'Bai Lu');
    (b as any).mode = 'seeker'; (c as any).mode = 'seeker'; die(c, 'Killed by a wolf');
    await set('slot:0', { state: a, savedAt: 1, playSeconds: 60 });
    await set('slot:3', { state: b, savedAt: 2, playSeconds: 90 });
    await set('slot:7', { state: c, savedAt: 3, playSeconds: 30 });
    const souls = await listSouls();
    expect(souls.map(v => v.soul.name)).toEqual(['Gu An', 'Shen Mu', 'Bai Lu']);
    expect(souls.map(v => v.soul.mode)).toEqual(['mortal', 'regression', 'regression']);
    expect(souls[0].life?.name).toBe('Gu An');
    expect(souls[1].life?.mode).toBe('regression');
    expect(souls[2].life).toBeUndefined();
    expect(souls[2].soul.lives.map(l => l.name)).toEqual(['Bai Lu']);
    expect(await get('slot:0')).toBeTruthy();        // the old saves are left where they were, never deleted
    await migrateOldSlots(); expect((await listSouls()).length).toBe(3);   // once only
  });
  it('a schema-10 Dao Seeker save migrates to Regression', () => {
    const s: any = life(4); s.schema = 10; s.mode = 'seeker';
    expect(migrate(s).mode).toBe('regression');
  });
});

describe('souls', () => {
  it('save and load: the life comes back exactly; nothing older is kept', async () => {
    const soul = makeSoul('Old Ash', 'regression'), s = life(5, 'regression');
    await saveSoul({ soul, life: { state: s, prev: life(6), savedAt: 1, playSeconds: 10 } as any });
    const d = await loadSoul(soul.id);
    expect(d!.life!.state).toEqual(s);
    expect(d!.life!.prev).toBeUndefined();
    expect(JSON.stringify(await get(`soul:${soul.id}`))).not.toContain('"prev"');
  });
  it('a life that ends is kept once, with the words it confirmed', () => {
    const soul = makeSoul('Old Ash', 'regression'), s = life(7, 'regression');
    s.knowledge.knownTerms = ['qi'];
    die(s, 'Killed by a wolf');
    const k1 = keepLife(soul, s, 'Year 4840'), k2 = keepLife(k1, s, 'Year 4840');
    expect(k2.lives.length).toBe(1);
    expect(k2.terms).toContain('qi');
  });
  it(`at most ${SOUL_MAX} souls`, async () => {
    for (let i = 0; i < SOUL_MAX; i++) await saveSoul({ soul: makeSoul(`S${i}`, 'mortal') });
    expect(await canMakeSoul()).toBe(false);
    await expect(importSoulText(exportSoulText({ soul: makeSoul('One more', 'mortal') }))).rejects.toThrow(/room/);
  });
  it('Soul Level comes from all Soul Remnant ever earned', () => {
    const s = makeSoul('x', 'regression');
    expect(soulLevel(s)).toBe(0); s.earned = 80; expect(soulLevel(s)).toBe(2); s.earned = 5000; expect(soulLevel(s)).toBe(9);
  });
});

describe('export and import', () => {
  it('a soul comes back whole; a soul that is here cannot be imported again (no undoing a death by a copy)', async () => {
    const soul = makeSoul('Old Ash', 'regression'), s = life(8, 'regression');
    await saveSoul({ soul, life: { state: s, savedAt: 1, playSeconds: 5 } });
    const text = exportSoulText((await loadSoul(soul.id))!);
    await expect(importSoulText(text)).rejects.toThrow(/already here/);
    await releaseSoul(soul.id);
    const back = await importSoulText(text);
    expect(back.soul.id).toBe(soul.id);
    expect(back.life!.state).toEqual(s);
  });
  it('an old one-life export becomes a new soul', async () => {
    const s = life(9, 'mortal', 'Wu Ren');
    const d = await importSoulText(exportText({ state: s, savedAt: 1, playSeconds: 3 }));
    expect(d.soul.name).toBe('Wu Ren'); expect(d.soul.mode).toBe('mortal'); expect(d.life!.state.char.name).toBe('Wu Ren');
  });
  it('something else is refused', async () => {
    await expect(importSoulText('{"hello":1}')).rejects.toThrow(/not a Withered Bones save/);
    await expect(importSoulText('not json')).rejects.toThrow(/not JSON/);
  });
});
