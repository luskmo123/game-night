// Regression step 3 (REGRESSION.md §10, §12 tests 9 and 10): the leaderboard. What a soul's best is, what the server
// refuses, how it ranks, and that the board speaks only in words the viewing soul has.
import { describe, it, expect } from 'vitest';
// @ts-expect-error: a Node built-in; this project has no @types/node (the server is plain Node, outside src/)
import { createRequire } from 'module';
import { newLife, act, choicesOf } from '../src/engine/game';
import { die } from '../src/engine/core';
import { bestOf, better, notePeak } from '../src/engine/peak';
import { makeSoul, closeLife, type Soul } from '../src/save/souls';
import { entryOf } from '../src/save/board';
import { boardScreen, realmWord } from '../src/ui/souls';
import { REALMS } from '../src/data/realms';
import type { GameState } from '../src/engine/state';

const require = createRequire(import.meta.url);
const lb = require('../../leaderboard.js');

function born(seed: number): GameState {
  let s = newLife(seed, 'regression'); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male');
  if (s.scene.id === 'create.birthplace') { s = act(s, 'reed'); s = act(s, 'hunter'); }
  return s;
}
const at = (s: GameState, realm: string, stage: number, age: number) => { s.char.realm = realm; s.char.stage = stage; s.char.ageMonths = age * 12; notePeak(s); return s; };
const soulId = 'soul-abc123-def456';
const entry = (o: Record<string, unknown> = {}) => ({ soul: soulId, name: 'Old Ash', mode: 'regression', realm: 'qi', stage: 4, life: 2, age: 30, lives: 2, ...o });

describe('a life’s peak and a soul’s best', () => {
  it('a life remembers the age it first stood somewhere, not the age it died', () => {
    const s = born(3);
    at(s, 'qi', 2, 20); at(s, 'qi', 2, 50);
    expect(s.flags.peak).toEqual({ realm: 'qi', stage: 2, age: 20 });
    at(s, 'foundation', 0, 70);
    expect(s.flags.peak).toEqual({ realm: 'foundation', stage: 0, age: 70 });
    at(s, 'qi', 14, 80);   // crippled back down: the peak stays
    expect(s.flags.peak.realm).toBe('foundation');
  });
  it('every action notes the peak', () => {
    let s = born(3); s.char.realm = 'qi'; s.char.stage = 1;
    s = act(s, choicesOf(s).find(c => !c.locked)!.id);
    expect(s.flags.peak?.realm).toBe('qi');
  });
  it('further first, then fewer lives, then younger', () => {
    expect(better({ realm: 'qi', stage: 9, life: 1, age: 20 }, { realm: 'foundation', stage: 0, life: 9, age: 99 })).toBe(true);
    expect(better({ realm: 'qi', stage: 9, life: 2, age: 20 }, { realm: 'qi', stage: 9, life: 1, age: 90 })).toBe(true);
    expect(better({ realm: 'qi', stage: 9, life: 1, age: 20 }, { realm: 'qi', stage: 9, life: 1, age: 21 })).toBe(false);
  });
  it('the best is kept across lives, with the life it happened in', () => {
    let soul = makeSoul('Old Ash', 'regression');
    const a = at(born(3), 'qi', 6, 25); die(a, 'Killed by a wolf'); soul = closeLife(soul, a, 'Spring').soul;
    const b = at(born(4), 'qi', 3, 18); die(b, 'Drowned'); soul = closeLife(soul, b, 'Autumn').soul;
    expect(bestOf(soul.lives)).toEqual({ realm: 'qi', stage: 6, age: 25, life: 1 });
    const c = at(born(5), 'qi', 7, 40);
    expect(entryOf(soul, c)).toMatchObject({ realm: 'qi', stage: 7, life: 3, age: 40, lives: 2 });
    expect(entryOf(soul)).toMatchObject({ realm: 'qi', stage: 6, life: 1, lives: 2 });
  });
  it('a soul that has stood nowhere yet sends nothing', () => {
    expect(entryOf(makeSoul('New', 'regression'))).toBeUndefined();
  });
});

describe('the server (leaderboard.js)', () => {
  it('knows the same ladder as the game', () => {
    expect(lb.REALMS.map((r: { id: string; stages: number; lifespan: number }) => [r.id, r.stages, r.lifespan])).toEqual(REALMS.map(r => [r.id, r.stages.length, r.lifespan]));
  });
  it('refuses impossible entries', () => {
    expect(lb.check(entry()).entry).toBeTruthy();
    for (const bad of [{ realm: 'godhood' }, { realm: '__proto__' }, { stage: 15 }, { stage: -1 }, { stage: 1.5 }, { age: 9999 }, { life: 4 }, { life: 0 }, { mode: 'cheat' }, { soul: 'x' },
      { mode: 'mortal', life: 2 }, { mode: 'mortal', life: 1, lives: 3 }, { realm: 'mortal', stage: 0, age: 200 }]) expect(lb.check(entry(bad)).error, JSON.stringify(bad)).toBeTruthy();
    expect(lb.check(entry({ name: '<b>Ash</b>\n' })).entry.name).toBe('bAsh/b');
  });
  it('one entry per soul per minute; a copy with fewer lives is refused; the best stays', async () => {
    let t = 1_000_000;
    const b = lb.board(lb.memoryStore(), () => t);
    expect((await b.post(entry())).ok).toBe(true);
    expect((await b.post(entry({ stage: 5 }))).status).toBe(429);
    t += 61_000;
    expect((await b.post(entry({ stage: 2, lives: 1, life: 1 }))).status).toBe(409);   // the copy exported before a death
    t += 61_000;
    await b.post(entry({ stage: 2, lives: 3, name: 'Older Ash' }));                       // worse: the best stays, the name and lives follow
    const r = await b.list('regression', soulId);
    expect(r.rows).toEqual([{ rank: 1, name: 'Older Ash', realm: 'qi', stage: 4, life: 2, age: 30, lives: 3, you: true }]);
  });
  it('ranks further, then fewer lives, then younger; never sends soul ids', async () => {
    let t = 0; const b = lb.board(lb.memoryStore(), () => (t += 100_000));
    await b.post(entry({ soul: 'soul-a-1', name: 'A', realm: 'qi', stage: 9, life: 3, lives: 3, age: 40 }));
    await b.post(entry({ soul: 'soul-b-1', name: 'B', realm: 'foundation', stage: 0, life: 9, lives: 9, age: 99 }));
    await b.post(entry({ soul: 'soul-c-1', name: 'C', realm: 'qi', stage: 9, life: 1, lives: 1, age: 60 }));
    await b.post(entry({ soul: 'soul-d-1', name: 'D', realm: 'qi', stage: 9, life: 1, lives: 2, age: 30 }));
    await b.post(entry({ soul: 'soul-e-1', name: 'E', mode: 'mortal', realm: 'qi', stage: 1, life: 1, lives: 1, age: 30 }));
    const r = await b.list('regression', 'soul-c-1');
    expect(r.rows.map((x: { name: string }) => x.name)).toEqual(['B', 'D', 'C', 'A']);
    expect(r.rows[2].you).toBe(true);
    expect(JSON.stringify(r)).not.toContain('soul-');
    expect((await b.list('mortal')).rows.map((x: { name: string }) => x.name)).toEqual(['E']);
    expect((await b.list('cheat')).status).toBe(400);
  });
});

describe('the board in the soul’s words (§12 test 9)', () => {
  const rows = [{ rank: 1, name: 'B', realm: 'nascent', stage: 2, life: 4, age: 300, lives: 5 }, { rank: 2, name: 'A', realm: 'qi', stage: 6, life: 1, age: 30, lives: 1, you: true as const }];
  it('a realm the soul never confirmed has no name', () => {
    const soul: Soul = makeSoul('Old Ash', 'regression');
    const html = boardScreen(soul, 'regression', { mode: 'regression', total: 2, rows });
    expect(html).not.toContain('Nascent Soul'); expect(html).not.toContain('Qi Refining');
    expect(html).toContain('??? (a realm you have not heard of)');
    expect(html).toContain('in its fourth life');
  });
  it('a word confirmed in any life, or a realm stood in, is said', () => {
    const soul: Soul = { ...makeSoul('Old Ash', 'regression'), terms: ['Nascent Soul'] };
    expect(realmWord(soul, 'nascent', 2)).toBe('Nascent Soul, Late');
    expect(realmWord(soul, 'qi', 6)).toContain('???');
    soul.lives = [{ name: 'x', age: 40, realm: 'qi', stage: 2, date: '', epitaph: '', diedAt: 1, remnant: 0 }];
    expect(realmWord(soul, 'qi', 6)).toBe('Qi Refining, Layer 7');
    expect(realmWord(soul, 'mortal', 0)).toBe('Mortal');
  });
  it('says so plainly when the stone cannot be read', () => {
    expect(boardScreen(makeSoul('A', 'mortal'), 'mortal', 'The board cannot be reached. Are you offline?')).toContain('Are you offline?');
  });
});
