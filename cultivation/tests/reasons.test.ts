// Every death has a reason (update 034): age with a last year of decline, an illness with a course,
// or someone who killed them, and why. Nobody simply drops dead.
import { describe, it, expect } from 'vitest';
import { newGame, act } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { addNpc, livesTo, realmYears, markNpc, QI_ILLS } from '../src/engine/core';
import { pass } from '../src/engine/time';
import { npcLifeYear } from '../src/engine/npclife';
import type { GameState } from '../src/engine/state';

const REASON = /^(Old age|A fever|A cough that would not stop|Bad water|A wound that festered|A growth in the belly|Qi deviation|Corruption from the grey|A curse|Corpse poison|A heart demon|An old wound from a fight that never closed|A breakthrough that went wrong|Died in seclusion, trying to break through before the years ran out|Died in the blood rain|Killed by .+, over .+)$/;
const MORTAL_ILLS = /^(A fever|A cough that would not stop|Bad water|A wound that festered|A growth in the belly)$/;
function town(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.location = 'riverfork'; s.scene = { id: 'riverfork' }; s.char.lifespan = 999;
  const traits = ['honest', 'kind', 'greedy', 'proud', 'bitter', 'cruel', 'quiet', 'harsh'];
  for (let i = 0; i < 16; i++) withAction('t', () => { const n = addNpc(s, 'neighbour', i % 2 ? 'male' : 'female', 18 + (i * 3) % 40, traits[i % traits.length], false, `Townsman ${i}`, `t${i}`, 'riverfork'); n.met = true; });
  return s;
}
function years(s: GameState, n: number) { for (let y = 0; y < n && !s.dead; y++) withAction('t', () => { pass(s, 12, { quiet: true }); npcLifeYear(s); }); }

describe('every death has a reason', () => {
  it('over sixty years in a town, each death is age, an illness, or a named killer with a motive', () => {
    let deaths = 0, killings = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = town(seed); years(s, 60);
      for (const n of Object.values(s.npcs).filter(x => !x.alive && x.deathCause)) {
        deaths++;
        expect(n.deathCause, `${n.name}: ${n.deathCause}`).toMatch(REASON);
        if (/^Killed by/.test(n.deathCause!)) {
          killings++;
          const k = s.npcs[(n as any).killedBy];
          expect(k, 'the killer is a real person').toBeTruthy();
          expect((k as any).killed).toContain(n.id);
        }
      }
    }
    expect(deaths).toBeGreaterThan(10);
    expect(killings).toBeLessThan(deaths / 2);   // killing is the rare way to die, not the common one
  });
  it('the old fall ill for a year before they die; nobody dies on the spot', () => {
    const s = town(3); const old = Object.values(s.npcs).find(n => n.id === 't0')!; old.lifespan = Math.floor((s.t - old.bornT) / 12) + 1;
    withAction('t', () => pass(s, 1, { quiet: true })); expect(old.alive).toBe(true); expect(old.ailing?.cause).toBe('Old age');
  });
});

describe('cultivators live and die as cultivators', () => {
  it('a realm gives its years: about 120 at the top of the first realm, 250 at Foundation, 500 at a core', () => {
    expect(realmYears(15)).toBeGreaterThanOrEqual(120); expect(realmYears(16)).toBe(250); expect(realmYears(26)).toBe(500);
    const s = town(1); const n = s.npcs.t0; n.layer = 16; expect(livesTo(n)).toBe(250);
  });
  it('they never die of a mortal illness, and old age comes as a last seclusion', () => {
    let lastTries = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = town(seed);
      for (const n of Object.values(s.npcs).filter(x => /^t\d+$/.test(x.id))) { n.layer = 8; n.growth = 0.1; n.bornT = s.t - 95 * 12; n.lifespan = 60; }
      years(s, 60);
      for (const n of Object.values(s.npcs).filter(x => /^t\d+$/.test(x.id) && !x.alive)) {
        expect(n.deathCause!, n.deathCause).not.toMatch(MORTAL_ILLS);
        if (/^Died in seclusion/.test(n.deathCause!)) lastTries++;
      }
    }
    expect(lastTries).toBeGreaterThan(0);
  });
  it('a cultivator falls ill only from what their life left in them', () => {
    let clean = 0, marked = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const s = town(seed);
      const a = s.npcs.t1, b = s.npcs.t2;
      for (const n of [a, b]) { n.layer = 9; n.growth = 0; n.bornT = s.t - 30 * 12; n.lifespan = 60; n.place = 'riverfork'; }
      markNpc(b, 'curse', 6);
      for (let m = 0; m < 30 * 12; m++) withAction('t', () => pass(s, 1, { quiet: true }));
      // ill with nothing behind it would break the rule; ill after a fight or a killing in town is the rule working
      clean += [a].filter(n => (!!n.ailing || (!!n.deathCause && QI_ILLS.includes(n.deathCause))) && !(n as any).marks).length;
      marked += [b].filter(n => (n.deathCause === 'A curse') || ((n as any).marks?.curse ?? 6) < 6).length;
    }
    expect(clean).toBe(0); expect(marked).toBeGreaterThan(0);
  });
});

