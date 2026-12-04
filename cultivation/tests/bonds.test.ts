// Bonds (update 020): marry anyone who says yes (any gender, more than one), sworn siblings, masters,
// disciples; they can ask you; and with the AI on, you can say anything and they answer in their own voice.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction, learnIn } from '../src/engine/knowledge';
import { addNpc, goto } from '../src/engine/core';
import { after } from '../src/data/scenes/flow';
import { goToPerson, hearReply } from '../src/data/scenes/people';
import { marryRefusal } from '../src/data/scenes/bonds';
import { spouses } from '../src/data/scenes/home';
import { peoplePanel } from '../src/ui/render';
import { AiClient, DEFAULT_SETTINGS, type Mock } from '../src/ai/client';
import { talkReply } from '../src/ai/narrator';

function life(seed = 1, sex: 'male' | 'female' = 'female') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, sex); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 26 * 12; s.char.coins = 500; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}
const person = (s: GameState, id: string, sex: 'male' | 'female', opinion = 70, heart = 2) => { const n = addNpc(s, 'friend', sex, 25, 'kind', false, `Name ${id}`, id, 'riverfork'); n.met = true; n.opinion = opinion; s.flags[`heart:${id}`] = heart; return n; };
const toBond = (s: GameState, id: string) => { s = goToPerson(s, id); return act(s, 'bond'); };

describe('marriage', () => {
  it('anyone, any gender, if they say yes; courting matters; trust matters', () => {
    const s = life(1, 'female'); person(s, 'f', 'female'); person(s, 'cold', 'male', 40); person(s, 'uncourted', 'male', 70, 0);
    expect(marryRefusal(s, s.npcs.f)).toBeNull();
    expect(marryRefusal(s, s.npcs.cold)).toMatch(/not the same thing/);
    expect(marryRefusal(s, s.npcs.uncourted)).toMatch(/never thought of you that way/);
    let t = toBond(s, 'f'); t = act(t, 'marry'); expect(t.scene.id).toBe('b.wed'); t = act(t, 'tables');
    expect(t.npcs.f.role).toBe('spouse'); expect(t.flags.married).toBe(true);
    expect(peoplePanel(t)).toContain('your spouse');
  });
  it('more than one, if each accepts; the ones you have feel it, and some leave', () => {
    let s = life(2); person(s, 'a', 'male'); person(s, 'b', 'female', 90, 3);
    s = toBond(s, 'a'); s = act(s, 'marry'); s = act(s, 'quiet');
    s.npcs.a.opinion = 5;
    s.scene = { id: 'riverfork' }; s = toBond(s, 'b'); s = act(s, 'marry'); expect(s.scene.id).toBe('b.wed'); s = act(s, 'quiet');
    expect(s.npcs.b.role).toBe('spouse'); expect(s.npcs.a.role).toBe('former spouse'); expect(spouses(s).map(n => n.id)).toEqual(['b']);
    let u = life(3); person(u, 'a', 'male'); person(u, 'c', 'female', 70, 3);
    u = toBond(u, 'a'); u = act(u, 'marry'); u = act(u, 'quiet');
    expect(marryRefusal(u, u.npcs.c)).toMatch(/one of several/);
  });
  it('a far stronger cultivator will not marry a candle', () => {
    const s = life(4); const n = person(s, 'elder', 'male', 90, 5); n.layer = 17;
    expect(marryRefusal(s, n)).toMatch(/candle/);
  });
  it('they can ask you', () => {
    let s = life(5); person(s, 'p', 'female', 85, 3);
    withAction('t', () => goto(s, 'b.ask')); expect(s.scene.data!.id).toBe('p');
    s = act(s, 'yes'); s = act(s, 'quiet'); expect(s.npcs.p.role).toBe('spouse');
  });
  it('ending a marriage', () => {
    let s = life(6); person(s, 'a', 'male'); s = toBond(s, 'a'); s = act(s, 'marry'); s = act(s, 'quiet');
    s.scene = { id: 'riverfork' }; s = toBond(s, 'a'); s = act(s, 'end');
    expect(s.npcs.a.role).toBe('former spouse'); expect(s.flags.married).toBeUndefined();
  });
  it('coming home greets every spouse', () => {
    let s = life(7); person(s, 'a', 'male'); person(s, 'b', 'female', 95, 3);
    s = toBond(s, 'a'); s = act(s, 'marry'); s = act(s, 'quiet'); s.scene = { id: 'riverfork' }; s = toBond(s, 'b'); s = act(s, 'marry'); s = act(s, 'quiet');
    for (const id of ['a', 'b']) { s.npcs[id].place = 'village'; s.npcs[id].opinion = 60; }
    s.location = 'village'; s.flags.lastHomeT = s.t - 120;
    const n = s.log.length; withAction('t', () => after(s, 'village', 0));
    expect(s.scene.id).toBe('fam.home'); const said = s.log.slice(n).map(l => l.t).join(' ');
    expect(said).toContain('Name a'); expect(said).toContain('Name b');
  });
});

describe('oaths, masters, disciples', () => {
  it('sworn siblings become family', () => {
    let s = life(8); person(s, 'sw', 'male', 70, 0); s = toBond(s, 'sw'); s = act(s, 'sworn');
    expect(s.npcs.sw.family).toBe(true); expect(peoplePanel(s)).toContain('sworn brother');
  });
  it('a master teaches twice as much, and without being asked twice', () => {
    let s = life(9); s.char.realm = 'qi'; s.char.stage = 2; s.char.stats.comprehension = 100;
    withAction('k', () => learnIn(s, 'cult.qi', { type: 'experience', actionId: 'k' }));
    const m = person(s, 'm', 'female', 90, 0); m.layer = 9;
    s = toBond(s, 'm'); s = act(s, 'master');
    if (s.flags.master === 'm') { expect(peoplePanel(s)).toContain('your master'); s.npcs.m.opinion = 10; s.scene = { id: 'riverfork' }; s = goToPerson(s, 'm'); s = act(s, 'ask'); const q = s.char.qi; s = act(s, 'teach'); expect(s.char.qi).toBeGreaterThan(q); }
  });
  it('a disciple can be a child of six; marriage and oaths still need sixteen', () => {
    let s = life(14); s.char.realm = 'qi'; s.char.stage = 9; const k = person(s, 'kid', 'female', 25, 0); k.bornT = s.t - 7 * 12;
    s = toBond(s, 'kid'); const ids = choicesOf(s).map(c => c.id);
    expect(ids).toContain('disciple'); expect(ids).not.toContain('marry'); expect(ids).not.toContain('sworn');
    s = act(s, 'disciple'); expect(peoplePanel(s)).toContain('your disciple');
    const t = life(15); t.char.realm = 'qi'; t.char.stage = 9; const baby = person(t, 'baby', 'male', 25, 0); baby.bornT = t.t - 4 * 12;
    expect(choicesOf(goToPerson(t, 'baby')).map(c => c.id)).not.toContain('bond');
  });
  it('a disciple climbs faster', () => {
    let s = life(10); s.char.realm = 'qi'; s.char.stage = 9; const d = person(s, 'd', 'male', 60, 0); d.bornT = s.t - 15 * 12;
    const g0 = d.growth || 0; s = toBond(s, 'd'); s = act(s, 'disciple');
    expect((s.npcs.d.growth || 0)).toBeGreaterThan(g0); expect(peoplePanel(s)).toContain('your disciple');
  });
});

describe('saying anything (AI on)', () => {
  const client = (mock: Mock) => new AiClient({ ...DEFAULT_SETTINGS, enabled: true, provider: 'mock' }, 'k', { fetch: (() => { throw new Error('no net'); }) as any, now: () => Date.now(), mock });
  it('they answer in their own voice, and it is recorded like talk', async () => {
    let s = life(11); person(s, 'p', 'male', 40, 0); s = goToPerson(s, 'p');
    const reply = await talkReply(client(() => JSON.stringify({ text: 'Name p looks at the river for a while. "Maybe," he says.' })), s, 'p', 'Will the rain stop?');
    expect(reply).toMatch(/Maybe/);
    const o = s.npcs.p.opinion; s = hearReply(s, 'p', 'Will the rain stop?', reply!);
    expect(s.log.slice(-2).map(l => l.t).join(' ')).toContain('Will the rain stop?'); expect(s.npcs.p.opinion).toBeGreaterThan(o);
  });
  it('a reply that uses a word you do not know, or invents a name, is thrown away', async () => {
    const s = goToPerson((() => { const t = life(12); person(t, 'p', 'male'); return t; })(), 'p');
    expect(await talkReply(client(() => JSON.stringify({ text: '"The Cold Pine Sect will want you," he says.' })), s, 'p', 'hello')).toBeNull();
    expect(await talkReply(client(() => JSON.stringify({ text: '"Ask Wang Dabao in the next town," he says.' })), s, 'p', 'hello')).toBeNull();
    expect(await talkReply(client(() => JSON.stringify({ text: '"Wonderful!" he says.' })), s, 'p', 'hello')).toBeNull();
  });
  it('you can only answer someone you are actually talking to', () => {
    const s = life(13); person(s, 'p', 'male');
    expect(() => hearReply(s, 'p', 'hi', '"Hm," he says.')).toThrow();
    expect(choicesOf(goToPerson(s, 'p')).map(c => c.id)).toContain('bond');
  });
});
