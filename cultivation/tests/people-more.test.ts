// Update 055: growing apart, the recap after letting time pass, other people's news in your own words, the People screen.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, type GameState, type Npc } from '../src/engine/state';
import { rand } from '../src/engine/rng';
import { npcLifeYear, recapSince, holdsFast, DRIFT_AFTER } from '../src/engine/npclife';
import { inYourWords } from '../src/engine/plainwords';
import { knowsTerm, withAction, learnHere } from '../src/engine/knowledge';
import { KNOWLEDGE } from '../src/data/knowledge';
import { peoplePanel, rememberers } from '../src/ui/render';
import { remembered } from '../src/engine/enemies';

function villager(seed = 3) {
  let s = newGame(seed); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  if (s.scene.id.startsWith('open.')) s = act(s, choicesOf(s).find(c => !c.locked)!.id);
  return s;
}
/** A friend made for the test: met, not family, living somewhere else. */
function friend(s: GameState, id: string, opinion: number, place = 'riverfork'): Npc {
  const n: Npc = { id, name: `Friend ${id}`, sex: 'male', role: 'friend', bornT: s.t - 30 * 12, lifespan: 70, alive: true, opinion, fear: 0, memories: [], trait: 'honest', family: false, met: true, place, knows: {} };
  s.npcs[id] = n; return n;
}
const years = (s: GameState, y: number) => { for (let i = 0; i < y; i++) { s.t += 12; npcLifeYear(s); } };

describe('growing apart', () => {
  it('a friend you never see or write to fades, to a faint warmth, and stops asking after you once', () => {
    const s = villager(6), n = friend(s, 'tf1', 60);   // seed 3 → 6 (update 062): with the new dice, seed 3's friend moved away, which restarts the clock
    npcLifeYear(s);                                  // the clock starts
    years(s, DRIFT_AFTER - 1); expect(n.opinion).toBe(60);
    years(s, 30);
    expect(n.opinion).toBe(5);
    expect(((n as any).life || []).filter((e: any) => e.text === 'stopped asking after you').length).toBe(1);
  });
  it('blood and oaths do not fade: family, a spouse, a master', () => {
    const s = villager(), fam = friend(s, 'tf2', 60), sp = friend(s, 'tf3', 60), m = friend(s, 'tf4', 60);
    fam.family = true; sp.role = 'spouse'; s.flags.master = 'tf4';
    expect([fam, sp, m].every(n => holdsFast(s, n))).toBe(true);
    npcLifeYear(s); years(s, 30);
    expect([fam.opinion, sp.opinion, m.opinion]).toEqual([60, 60, 60]);
  });
  it('someone living where you live does not fade; a letter keeps the bond', () => {
    const s = villager(), near = friend(s, 'tf5', 40, s.location), far = friend(s, 'tf6', 40);
    near.face = far.face = 'rival';   // people with a face stay where the story needs them (they do not move house)
    npcLifeYear(s);
    for (let i = 0; i < 20; i++) { s.t += 12; (far as any).nearT = s.t; npcLifeYear(s); }   // writing every year
    expect([near.opinion, far.opinion]).toEqual([40, 40]);
  });
  it('hatred cools far slower', () => {
    const s = villager(), n = friend(s, 'tf7', -60);
    npcLifeYear(s); years(s, 20); expect(n.opinion).toBe(-60);
    years(s, 15); expect(n.opinion).toBeGreaterThan(-60); expect(n.opinion).toBeLessThan(-40);
  });
});

describe('the recap after letting time pass', () => {
  it('tells what happened to people where you are, and only them, and counts it as seen', () => {
    const s = villager(), here = friend(s, 'tr1', 30, s.location), far = friend(s, 'tr2', 30);
    const t0 = s.t; s.t += 12;
    (here as any).life = [{ t: s.t - 3, text: 'married Wu Lan' }]; (far as any).life = [{ t: s.t - 3, text: 'married Bai Su' }];
    const lines = recapSince(s, t0);
    expect(lines).toEqual(['Friend tr1 married Wu Lan.']);
    expect((here as any).seenT).toBe(s.t);
    expect(recapSince(s, t0)).toEqual([]);           // told once
  });
  it('a death where you are is told, and you know of it', () => {
    const s = villager(), n = friend(s, 'tr3', 30, s.location), t0 = s.t;
    s.t += 6; n.alive = false; n.deathT = s.t; n.deathCause = 'a fever that would not break';
    expect(recapSince(s, t0)).toEqual(['Friend tr3 died. A fever that would not break.']);
    expect(n.heard).toBe(true);
  });
});

describe("other people's news, in your own words", () => {
  it('a word you do not know is never said; once known, it is', () => {
    const s = villager();
    expect(knowsTerm(s, 'Foundation')).toBe(false);
    const said = inYourWords(s, "reached Foundation, then found an old cultivator's cave");
    expect(said).not.toMatch(/Foundation|cultivator/);
    expect(said).toContain('immortal');
    const k = KNOWLEDGE.find(d => (d.revealsTerms || []).includes('Foundation'))!;
    withAction('t', () => learnHere(s, k.id, 'experience'));
    if (knowsTerm(s, 'Foundation')) expect(inYourWords(s, 'reached Foundation')).toBe('reached Foundation');
  });
});

describe('the People screen', () => {
  it('those who remember you: only the ones you know of', () => {
    const s = villager();
    withAction('t', () => { remembered(s, { id: 'stranger:1', name: 'a man with a scar', why: 'you took his purse', grudge: true, layer: 2 }); });
    expect(rememberers(s)).toEqual([]);
    s.enemies[0].warned = true;
    expect(rememberers(s).length).toBe(1);
    expect(peoplePanel(s, '', 'remember')).toContain('you took his purse');
  });
  it('filters show only their group', () => {
    const s = villager(); friend(s, 'pf1', 10);
    const fam = peoplePanel(s, '', 'family'), others = peoplePanel(s, '', 'others');
    expect(fam).not.toContain('Friend pf1'); expect(others).toContain('Friend pf1');
  });
  it('random lives: the People screen never names a word the character does not know', () => {
    const terms = [...new Set(KNOWLEDGE.flatMap(d => d.revealsTerms || []))];
    const bad: string[] = [];
    for (let seed = 1; seed <= 16; seed++) {
      let s = newGame(seed * 6151); const p = emptyState(seed);
      for (let i = 0; i < 300 && !s.dead; i++) {
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:')); if (!ch.length) break;
        s = act(s, ch[Math.floor(rand(p) * ch.length)].id, SCENES[s.scene.id].input ? 'Lin Mo' : undefined);
        if (i % 10) continue;
        const shown = peoplePanel(s, Object.values(s.npcs).find(n => n.met)?.id || '', 'all').replace(/<[^>]+>/g, ' ').replace(/"[^"]*"|“[^”]*”/g, ' ');
        for (const t of terms) if (!knowsTerm(s, t) && new RegExp(`\\b${t}\\b`, /^[a-z]/.test(t) ? 'i' : '').test(shown)) bad.push(`${t} @ ${s.scene.id}`);
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  }, 300000);
});
