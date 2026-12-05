// Pets (update 035): lines with stages, a hidden potential, abilities, health, a bond, an age.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { pass } from '../src/engine/time';
import { petOf, newPet, petGrow, petCarry, PET_LINES, XP_NEED } from '../src/data/pets';
import { petMonth } from '../src/data/scenes/pets';
import { containerOf } from '../src/data/items';
import { belongingsPanel } from '../src/ui/render';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 30 * 12; s.char.stones = 500; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}

describe('pets', () => {
  it('an old companion is brought up to date: a line, a stage, a potential, health and a bond', () => {
    const s = life(); s.char.beast = { name: 'Silver', kind: 'spirit fox', power: 40, bornT: s.t };
    const b = petOf(s)!; expect(b.line).toBe('fox'); expect(b.stage).toBe(0); expect(b.hp).toBeGreaterThan(0); expect(b.potential).toBeGreaterThanOrEqual(0);
  });
  it('it grows only as far as its potential allows', () => {
    const s = life(); const b = newPet(s, 'cat', 'Ash', 30, 0, 1);
    expect(petGrow(s, XP_NEED[0])).toBe('ghost-step lynx'); expect(b.power).toBeGreaterThan(30);
    expect(petGrow(s, 9999)).toBe(''); expect(b.stage).toBe(1);
  });
  it('a pet can die of old age; some never age', () => {
    const s = life(); const b = newPet(s, 'weasel', 'Smoke', 30); b.bornT = s.t - 13 * 12;
    withAction('t', () => petMonth(s)); expect(s.char.beast).toBeNull(); expect(s.flags.petGraves?.[0]?.name).toBe('Smoke');
    const t = life(); const c = newPet(t, 'corpse', 'Old Bones', 50); c.bornT = t.t - 900 * 12;
    withAction('t', () => petMonth(t)); expect(t.char.beast).not.toBeNull();
  });
  it('neglected long enough, it leaves', () => {
    const s = life(); const b = newPet(s, 'hawk', 'Pine', 30); b.bond = 1; b.fedT = s.t - 24;
    withAction('t', () => { petMonth(s); petMonth(s); }); expect(s.char.beast).toBeNull();
  });
  it('the shadow eats the grey in you, and grows on it', () => {
    const s = life(); s.char.realm = 'qi'; s.char.stage = 5; s.char.taint = 40; newPet(s, 'shadow', 'the shadow', 70, 0, 2);
    withAction('t', () => pass(s, 24, { quiet: true }));
    expect(s.char.taint).toBeLessThan(40);
  });
  it('the whale carries', () => {
    const s = life(); const before = containerOf(s).slots; newPet(s, 'whale', 'Drift', 140);
    expect(petCarry(s)).toBe(8); expect(containerOf(s).slots).toBe(before + 8);
  });
  it('the storm reforges a beast; the horn decides how far it can go', () => {
    const horns = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const s = life(i + 1); newPet(s, 'cat', 'Ash', 40); s.location = 'thunder'; s.scene = { id: 'thunder' }; s.char.stats.luck = 90;
      if (!choicesOf(s).some(c => c.id === 'storm')) continue;
      const r = act(s, 'storm'); const b = r.char.beast;
      if (b?.line === 'stormhorn') horns.add(b.potential!);
    }
    expect(horns.size).toBeGreaterThan(0); expect([...horns].every(h => h >= 0 && h <= 2)).toBe(true);
  });
  it('the card shows the picture, the stage, and never the potential as a number', () => {
    const s = life(); newPet(s, 'swarm', 'Hum', 40, 0, 3);
    const html = belongingsPanel(s, 'pet');
    expect(html).toContain('pet-swarm-1'); expect(html).toContain('stage 1 of 4'); expect(html).toContain('It could still grow');
    expect(Object.keys(PET_LINES).length).toBe(12);
  });
});
