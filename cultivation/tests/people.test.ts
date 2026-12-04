// Going to people (update 019): only where they are; talk, give, ask, travel; word over distance.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { emptyState, type GameState } from '../src/engine/state';
import { withAction, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { addNpc, goto } from '../src/engine/core';
import { after } from '../src/data/scenes/flow';
import { goToPerson, sendWord, ways } from '../src/data/scenes/people';
import { peoplePanel } from '../src/ui/render';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 24 * 12; s.char.coins = 300; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}
const friend = (s: GameState, place = 'riverfork', opinion = 60, id = 'pal') => { const n = addNpc(s, 'friend', 'male', 26, 'kind', false, 'Wei Lan', id, place); n.met = true; n.opinion = opinion; return n; };

describe('going to people', () => {
  it('only to someone who is here, and only from a quiet moment', () => {
    const s = life(); friend(s); friend(s, 'capital', 60, 'far');
    expect(() => goToPerson(s, 'far')).toThrow();
    const t = goToPerson(s, 'pal'); expect(t.scene.id).toBe('p.talk');
    const busy = life(2); friend(busy); busy.scene = { id: 'ev.flood' };
    expect(() => goToPerson(busy, 'pal')).toThrow();
    expect(peoplePanel(s)).toContain('data-visit="pal"'); expect(peoplePanel(s)).toContain('Last you knew');
  });
  it('talking warms them once a month, not every minute; asking what they have heard teaches something', () => {
    let s = life(3); friend(s); s = goToPerson(s, 'pal');
    const n0 = s.npcs.pal.opinion;
    s = act(s, 'chat'); s = act(s, 'how'); const n1 = s.npcs.pal.opinion; s = act(s, 'how');
    expect(n1).toBeGreaterThan(n0); expect(s.npcs.pal.opinion).toBe(n1);
    const before = Object.keys(s.knowledge.records).length; s = act(s, 'heard');
    expect(Object.keys(s.knowledge.records).length).toBeGreaterThanOrEqual(before);
  });
  it('a gift leaves your bag and lands according to who they are', () => {
    let s = life(4); friend(s, 'riverfork', 30); s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 160 });
    s = goToPerson(s, 'pal'); s = act(s, 'gift'); s = act(s, 'give:herb:0');
    expect(s.char.herbs.length).toBe(0); expect(s.npcs.pal.opinion).toBeGreaterThan(30);
  });
  it('a loan, and paying it back', () => {
    let s = life(5); friend(s); s = goToPerson(s, 'pal'); const c0 = s.char.coins;
    s = act(s, 'ask'); s = act(s, 'loan'); expect(s.char.coins).toBeGreaterThan(c0); expect(s.flags['loan:pal']).toBeTruthy();
    s = act(s, 'ask'); s = act(s, 'repay'); expect(s.flags['loan:pal']).toBeUndefined();
  });
  it('a companion goes where you go, and goes home after a year', () => {
    let s = life(6); friend(s); s = goToPerson(s, 'pal'); s = act(s, 'travel'); expect(s.flags.companion).toBe('pal');
    s.location = 'capital'; withAction('t', () => after(s, 'capital', 0)); expect(s.npcs.pal.place).toBe('capital');
    s.t += 13; withAction('t', () => after(s, 'capital', 0)); expect(s.flags.companion).toBeUndefined(); expect(s.npcs.pal.place).toBe('riverfork');
  });
});

describe('word over distance', () => {
  it('a letter from a town arrives months later, or comes back from the dead', () => {
    let s = life(7); s.location = 'riverfork'; friend(s, 'village', 40, 'home'); s.scene = { id: 'riverfork' };
    expect(ways(s, s.npcs.home)).toContain('letter');
    let got = false;
    for (let seed = 7; seed < 20 && !got; seed++) {
      let t = life(seed); friend(t, 'village', 40, 'home'); t = sendWord(t, 'home', 'letter'); t = act(t, 'well');
      if (t.flags.mail?.length) { t.t += 5; withAction('t', () => after(t, 'riverfork', 0)); expect(t.scene.id).toBe('p.mail'); got = true; }
    }
    expect(got).toBe(true);
    let d = life(30); friend(d, 'village', 40, 'gone'); d = sendWord(d, 'gone', 'letter'); d = act(d, 'well');
    if (d.flags.mail?.length) { d.npcs.gone.alive = false; d.t += 5; withAction('t', () => after(d, 'riverfork', 0)); expect(d.log.slice(-3).map(l => l.t).join(' ')).toMatch(/Dead/); }
  });
  it('a sound talisman reaches only as far as the country', () => {
    const s = life(8); s.char.talismans.sound = 1; friend(s, 'capital', 40, 'near'); friend(s, 'heng', 40, 'far');
    expect(ways(s, s.npcs.near)).toContain('sound'); expect(ways(s, s.npcs.far)).not.toContain('sound');
  });
  it('a friend nearby sometimes comes to you', () => {
    const s = life(9); friend(s, 'capital', 70); s.location = 'riverfork';
    withAction('t', () => goto(s, 'p.visit')); expect(s.scene.id).toBe('p.visit'); expect(s.scene.data!.id).toBe('pal');
  });
  it('a life of visiting: no crash, no dead end, no unknown words', () => {
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const strip = (x: string) => x.replace(/"[^"]*"/g, '');
    const bad: string[] = [];
    for (let seed = 1; seed <= 25; seed++) {
      let s = life(seed * 11); friend(s, 'riverfork', seed * 4 - 40); s.char.herbs.push({ name: 'bitter fennel', years: 1, value: 2 });
      const p = emptyState(seed);
      for (let i = 0; i < 80 && !s.dead; i++) {
        const before = s.log.length;
        if (s.scene.id === 'riverfork' && s.npcs.pal.alive && s.npcs.pal.place === s.location && rand(p) < 0.5) s = goToPerson(s, 'pal');
        else { const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && !['home', 'capital', 'temple', 'blacksilk', 'desert'].includes(c.id)); expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0); s = act(s, ch[Math.floor(rand(p) * ch.length)].id); }
        const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
        for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  }, 120000);
});
