// Heart demons (update 016): made of this life, faced or grown, settled here or out in the world.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction, learnIn } from '../src/engine/knowledge';
import { goto, addNpc } from '../src/engine/core';
import { startTrial, demonsFor } from '../src/data/scenes/heartdemons';

function life(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 40 * 12; s.char.lifespan = 300; s.char.roots = { kind: 'three', purity: { fire: 30 } }; s.char.manual = 'pineBreath';
  s.char.realm = 'qi'; s.char.stage = 13; s.char.health = s.char.maxHealth = 300; s.char.pills.foundation = 1;
  withAction('k', () => { for (const k of ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'item.foundation_pill']) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
  s.location = 'village'; s.scene = { id: 'village' };
  return s;
}
const keys = (s: GameState, kind: 'wall' | 'found' | 'core' = 'found') => demonsFor(s, kind).map(x => x.d.key);

describe('heart demons are made of this life', () => {
  it('a clean life meets only the question of what it was for; a bloody one meets its dead', () => {
    const clean = life(1); expect(keys(clean)).toEqual(['empty']);
    const bloody = life(2); bloody.chronicle.push({ t: 1, age: 30, text: 'Killed the man in the grey robe at the ferry.' }); bloody.char.karma = 4;
    expect(keys(bloody)).toContain('blood');
    withAction('t', () => startTrial(bloody, 'found'));
    expect(bloody.scene.id).toBe('hd.trial');
    expect(bloody.log.slice(-3).map(l => l.t).join(' ')).toContain('Killed the man in the grey robe at the ferry.');
  });
  it('a child killed with qi is the strongest demon, and has no shortcut', () => {
    const s = life(3); s.chronicle.push({ t: 1, age: 30, text: 'Killed Gu Bao trying to save them.' });
    expect(keys(s)[0]).toBe('child');
    withAction('t', () => startTrial(s, 'found'));
    expect(choicesOf(s).map(c => c.id)).toEqual(['face', 'through', 'stop']);
  });
  it('facing it with a steady heart settles it for good; pushing through makes it grow', () => {
    let a = life(4); a.char.karma = 4; a.chronicle.push({ t: 1, age: 30, text: 'Killed a bandit.' }); a.char.stats.daoHeart = 100;
    withAction('t', () => startTrial(a, 'found'));
    a = act(a, 'face');
    expect(a.flags['hd:settled:blood']).toBe(true); expect(keys(a)).not.toContain('blood');
    let b = life(5); b.char.karma = 4; b.chronicle.push({ t: 1, age: 30, text: 'Killed a bandit.' });
    withAction('t', () => startTrial(b, 'found'));
    b = act(b, 'through');
    expect(b.flags['hd:grow:blood']).toBe(1); expect(keys(b)[0]).toBe('blood');
  });
  it('a promise to sweep the grave is kept at home, and then the demon is gone', () => {
    let s = life(6); const sp = addNpc(s, 'spouse', 'male', 70, 'kind', true, 'He Lu', 'sweetheart', 'village'); sp.alive = false; sp.deathT = s.t - 5; s.flags.regretSpouse = true;
    expect(keys(s)[0]).toBe('spouse');
    withAction('t', () => startTrial(s, 'found'));
    s = act(s, 'atone'); expect(s.flags['hd:owe:spouse']).toBeTruthy();
    s.scene = { id: 'village' }; s.location = 'village';
    withAction('t', () => goto(s, 'hd.grave')); s = act(s, 'keep');
    expect(s.flags['hd:settled:spouse']).toBe(true); expect(keys(s)).not.toContain('spouse');
  });
  it('greed is settled by giving half away', () => {
    let s = life(7); s.char.stones = 400;
    expect(keys(s)).toContain('greed');
    withAction('t', () => startTrial(s, 'found'));
    while (s.scene.id === 'hd.trial' && DEMONkey(s) !== 'greed') s = act(s, 'through');
    if (s.scene.id === 'hd.trial') { s = act(s, 'atone'); expect(s.char.stones).toBeLessThanOrEqual(200); expect(s.flags['hd:settled:greed']).toBe(true); }
  });
  it('the trial ends in the breakthrough itself, and walls with nothing to face go straight on', () => {
    let s = life(8); s.char.stats.daoHeart = 100;
    withAction('t', () => startTrial(s, 'found'));
    let guard = 0; while (s.scene.id === 'hd.trial' && guard++ < 6) s = act(s, 'face');
    expect(s.char.realm === 'foundation' || s.char.pills.foundation === 0 || s.dead).toBe(true);
    const w = life(9); w.char.stage = 6; w.char.realm = 'qi';
    withAction('t', () => startTrial(w, 'wall', { layer: 6 }));
    expect(w.scene.id).not.toBe('hd.trial');
  });
  it('before the tribulation, a crowded heart calls more lightning', () => {
    const waves = (mod: 'face' | 'through') => {
      let s = life(10); s.char.realm = 'foundation'; s.char.stage = 4; s.char.fires = 3; s.char.karma = 4; s.char.stats.daoHeart = mod === 'face' ? 100 : 10;
      s.chronicle.push({ t: 1, age: 30, text: 'Killed a bandit.' }, { t: 2, age: 31, text: 'Betrayed my friend.' });
      withAction('t', () => startTrial(s, 'core'));
      let g = 0; while (s.scene.id === 'hd.trial' && g++ < 6) s = act(s, mod);
      expect(s.scene.id).toBe('gc.wave');
      return s.flags.trib.waves;
    };
    expect(waves('through')).toBeGreaterThan(waves('face'));
  });
});
const DEMONkey = (s: GameState) => s.scene.data!.list[s.scene.data!.i];
