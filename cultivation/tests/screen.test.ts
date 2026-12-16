// Update 055: the new screen (src/ui/shell.ts) and letting time pass (data/scenes/flow.ts waitChoice).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState } from '../src/engine/state';
import { rand } from '../src/engine/rng';
import { KNOWLEDGE } from '../src/data/knowledge';
import { knowsTerm } from '../src/engine/knowledge';
import { HUB } from '../src/data/scenes/flow';
import { headerCard, eventCard, characterSheet, dock, kindOf, climbed, breakthroughScreen, myFace } from '../src/ui/shell';
import { FACE_LIBRARY } from '../src/data/attire';
import { startFight } from '../src/engine/combat';
import { withAction } from '../src/engine/knowledge';

function villager(seed: number) {
  let s = newGame(seed); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  if (s.scene.id.startsWith('open.')) s = act(s, choicesOf(s).find(c => !c.locked)!.id);
  return s;
}
const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('letting time pass', () => {
  it('is offered in a place, not in the middle of something', () => {
    const s = villager(3);
    expect(s.scene.id).toBe(HUB[s.location]);
    expect(choicesOf(s).some(c => c.id === 'time')).toBe(true);
    const f = structuredClone(s); withAction('t', () => startFight(f, 'wolf'));
    expect(choicesOf(f).some(c => c.id === 'time')).toBe(false);
  });
  it('a year passes, or less if something happens first, and it says so before what happened', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = villager(seed * 31), t0 = s.t;
      const after = act(s, 'time', '12');
      const gone = after.t - t0;
      expect(gone).toBeGreaterThanOrEqual(1); expect(gone).toBeLessThanOrEqual(12);
      const line = after.log.find(l => l.a === after.actions && /pass\. /.test(l.t));
      if (!after.dead) expect(line, `seed ${seed}`).toBeTruthy();
    }
  });
  it('an unknown length is a season', () => {
    const s = villager(9), after = act(s, 'time', 'forever');
    expect(after.t - s.t).toBeLessThanOrEqual(3);
  });
});

describe('the new screen', () => {
  it('your face always exists in the library', () => {
    const s = villager(5);
    for (const age of [8, 16, 30, 60, 90]) for (const sex of ['male', 'female'] as const) {
      s.char.ageMonths = age * 12; s.char.sex = sex;
      expect(FACE_LIBRARY.has(myFace(s)), `${sex} ${age}`).toBe(true);
    }
  });
  it('a breakthrough is noticed, a step back or nothing is not', () => {
    const a = villager(5), b = structuredClone(a);
    expect(climbed(a, b)).toBe(false);
    b.char.realm = 'qi'; b.char.stage = 0; expect(climbed(a, b)).toBe(true);
    const c = structuredClone(b); c.char.stage = 1; expect(climbed(b, c)).toBe(true); expect(climbed(c, b)).toBe(false);
    expect(breakthroughScreen(b, c)).toContain('bt-card');
  });
  it('a fight is drawn as a fight', () => {
    const s = villager(7); withAction('t', () => startFight(s, 'wolf'));
    expect(kindOf(s)).toBe('fight');
    expect(eventCard(s, '', '')).toContain('fight-img');
  });
  it('random lives: the header, the card, the sheet and the bar never show a word the character does not know', () => {
    const terms = [...new Set(KNOWLEDGE.flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\b${t.replace(/[-]/g, '\-')}\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
    const bad: string[] = [];
    for (let seed = 1; seed <= 25; seed++) {
      let s = newGame(seed * 7919); const p = emptyState(seed);
      for (let i = 0; i < 250 && !s.dead; i++) {
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
        if (!ch.length) break;
        s = act(s, ch[Math.floor(rand(p) * ch.length)].id, SCENES[s.scene.id].input ? 'Lin Mo' : undefined);
        if (i % 5) continue;
        const shown = text(headerCard(s) + eventCard(s, '', '') + dock(s, true, true, 0) + characterSheet(s));
        for (const t of terms) if (!knowsTerm(s, t) && pattern(t).test(shown)) bad.push(`${t} @ ${s.scene.id}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  }, 300000);
});
