// Update 065 (Regression step 4): great foes and their habits. A tell before each blow, one right answer, learned by
// seeing it once, carried into the next life as a memory, and in some lives a different habit behind the same tell.
import { describe, it, expect } from 'vitest';
import { newLife, act, choicesOf } from '../src/engine/game';
import { startFight, nextMove } from '../src/engine/combat';
import { withAction, statusOf } from '../src/engine/knowledge';
import { die } from '../src/engine/core';
import { memoryOptions } from '../src/save/souls';
import { HABITS, HABIT, habitId } from '../src/data/habits';
import { KNOW } from '../src/data/knowledge';
import { FOES } from '../src/engine/combat';
import type { GameState } from '../src/engine/state';

function born(seed: number, start: Parameters<typeof newLife>[2] = {}): GameState {
  let s = newLife(seed, 'regression', start); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male');
  if (s.scene.id === 'create.birthplace') { s = act(s, 'reed'); s = act(s, 'hunter'); }
  s.char.health = s.char.maxHealth = 1000;
  return s;
}
const said = (s: GameState, from = 0) => s.log.slice(from).map(l => l.t).join('\n');
/** A fight with this foe, its next move set to this one, in a life where its habits turned this way. */
function facing(foe: string, move: string, turn: Record<string, string> = {}, held: { id: string; believed: boolean }[] = [], seed = 7) {
  const s = born(seed, { held }); s.flags.turn = { ...(s.flags.turn || {}), ...turn };
  withAction('t', () => startFight(s, foe, { hp: 5000 }));
  s.combat!.data!.next = move;
  return s;
}

describe('the habits are whole', () => {
  it('every great foe exists, every move has a knowledge entry, and the other ways have their turn', () => {
    for (const h of HABITS) {
      expect(FOES[h.foe], h.foe).toBeTruthy();
      expect(h.moves.length).toBeGreaterThanOrEqual(2);
      for (const m of h.moves) {
        expect(KNOW[habitId(h.foe, m.id)]?.section).toBe('dangers');
        if (m.alt) { expect(KNOW[habitId(h.foe, m.id, true)]).toBeTruthy(); expect(m.alt.answer).not.toBe(m.answer); }
      }
    }
  });
});

describe('a tell, and one right answer', () => {
  it('a great foe shows a tell in the first round; later, some rounds are plain blows, never two running', () => {
    let s = born(7);
    withAction('t', () => startFight(s, 'wolf', { hp: 5000 }));
    expect(nextMove(s)).toBeTruthy();
    expect(choicesOf(s).map(c => c.id)).toContain('step');
    let plain = 0, told = 0, prevPlain = false;
    for (let i = 0; i < 40 && s.combat; i++) {
      s.char.health = 1000; s.combat.stunned = 0;
      s = act(s, 'guard');
      if (!s.combat) break;
      const p = !nextMove(s);
      if (p) { plain++; expect(prevPlain).toBe(false); expect(choicesOf(s).map(c => c.id)).not.toContain('step'); } else told++;
      prevPlain = p;
    }
    expect(plain).toBeGreaterThan(3); expect(told).toBeGreaterThan(plain);
  });
  it('an ordinary foe has no tell, and no step aside', () => {
    const s = born(7);
    withAction('t', () => startFight(s, 'robbers', { hp: 5000 }));
    expect(nextMove(s)).toBeUndefined();
    expect(choicesOf(s).map(c => c.id)).not.toContain('step');
  });
  it('the leap: stepping aside costs nothing; a guard does not stop it', () => {
    const a = act(facing('wolf', 'leap', { habitWolf: 'usual' }), 'step');
    expect(a.char.health).toBe(1000);
    expect(said(a)).toContain('goes past you, all teeth');
    const b = act(facing('wolf', 'leap', { habitWolf: 'usual' }), 'guard');
    expect(b.char.health).toBeLessThan(1000);
    expect(said(b)).toContain('takes you down');
  });
  it('an opening: hit it now and it never lands; let it pass and it does', () => {
    const a = facing('centipede', 'rear'), hp = a.combat!.hp;
    const b = act(a, 'strike');
    expect(b.combat!.hp).toBeLessThan(hp);
    expect(b.char.health).toBe(1000);
    expect(said(b)).toContain('screams like a kettle');
    const c = act(facing('centipede', 'rear'), 'guard');
    expect(c.char.health).toBeLessThan(1000);
  });
  it('the drawing breath mends him if it is not broken', () => {
    const s = facing('rogue', 'breath'); s.combat!.hp = 2000;
    const t = act(s, 'guard');
    expect(t.combat!.hp).toBeGreaterThan(2000);
  });
  it('the coil holds you: the next round you cannot run', () => {
    const t = act(facing('centipede', 'coil'), 'guard');
    expect(t.combat!.data!.held).toBe(t.combat!.round);
    const u = act(t, 'flee');
    expect(said(u, t.log.length)).toContain('nowhere to run to');
  });
});

describe('learned by living through it', () => {
  it('seen once, it is known: the tell names it and the answer is marked', () => {
    const t = act(facing('wolf', 'leap', { habitWolf: 'usual' }), 'guard');
    expect(statusOf(t, habitId('wolf', 'leap'))).toBe('confirmed');
    t.combat!.data!.next = 'circle';
    const u = act(t, 'guard');   // the wolf never does the same thing twice running, so the next tell is the leap again
    expect(u.combat!.data!.next).toBe('leap');
    expect(said(u, t.log.length)).toContain('You know this one: the leap. Step aside');
    expect(choicesOf(u).find(c => c.id === 'step')!.hint).toContain('This is the answer');
  });
  it('a life that died to it can hold it', () => {
    const t = act(facing('wolf', 'leap', { habitWolf: 'usual' }), 'guard');
    die(t, 'Killed by a wolf in the hills');
    expect(memoryOptions(t).map(o => o.id)).toContain(habitId('wolf', 'leap'));
  });
  it('carried into the next life, it is only something remembered', () => {
    const s = facing('wolf', 'leap', { habitWolf: 'usual' }, [{ id: habitId('wolf', 'leap'), believed: false }]);
    s.combat!.data!.next = 'circle';
    const t = act(s, 'guard');   // the tell for the next move is said at the end of the round
    t.combat!.data!.next = 'leap';
    expect(choicesOf(t).find(c => c.id === 'step')!.hint).toContain('Something in you says');
  });
});

describe('the other habit (a turn of the world)', () => {
  it('in a life where the leap is a feint, guarding is right, stepping is not, and the old memory is proved wrong', () => {
    const held = [{ id: habitId('wolf', 'leap'), believed: true }];
    const a = act(facing('wolf', 'leap', { habitWolf: 'other' }, held), 'step');
    expect(a.char.health).toBeLessThan(1000);
    expect(said(a)).toContain('leaps short');
    expect(statusOf(a, habitId('wolf', 'leap'))).toBe('false');
    expect(statusOf(a, habitId('wolf', 'leap', true))).toBe('confirmed');
    const b = act(facing('wolf', 'leap', { habitWolf: 'other' }), 'guard');
    expect(said(b)).toContain('gets a mouthful of basket');
  });
  it('the bronze figure\'s winding: an opening in most lives, a trap in some', () => {
    const a = act(facing('ruinsGuardian', 'wind', { habitGuardian: 'usual' }), 'strike');
    expect(a.char.health).toBe(1000);
    const b = act(facing('ruinsGuardian', 'wind', { habitGuardian: 'other' }), 'strike');
    expect(b.char.health).toBeLessThan(1000);
    expect(said(b)).toContain('arm springing');
  });
  it('each other-way habit has its turn rolled once a life', () => {
    for (const h of HABITS) for (const m of h.moves) if (m.alt) expect(['habitWolf', 'habitRogue', 'habitGuardian']).toContain(m.alt.turn);
    expect(HABIT.wolf.moves.find(m => m.id === 'leap')!.alt).toBeTruthy();
  });
});
