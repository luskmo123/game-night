// What comes after a death, people who change, and the roads from mortal to cultivation (update 009).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction, learnIn, asTick } from '../src/engine/knowledge';
import { npcDies } from '../src/engine/core';
import { pass } from '../src/engine/time';
import { after } from '../src/data/scenes/flow';
import { peoplePanel } from '../src/ui/render';

function born(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 18 * 12; s.char.coins = 200; s.scene = { id: 'village' };
  withAction('k', () => learnIn(s, 'people.boxer', { type: 'experience', actionId: 'k' }));
  return s;
}
const home = (s: GameState) => { s.scene = { id: 'village' }; withAction('t', () => after(s, 'village', 0)); };

describe('after a death', () => {
  it('Iron Arm Gao dies; you hear of it; his student teaches now; the dead stay in People', () => {
    let s = born(1);
    s = act(s, 'boxer');                                         // meet him
    s.scene = { id: 'village' };
    expect(s.npcs.boxer.name).toBe('Iron Arm Gao');
    asTick(() => npcDies(s, s.npcs.boxer, 'A fever'));           // he dies while time passes
    expect(s.npcs.boxer.name).toBe('Hu Shan');                   // the post goes on
    expect(s.npcs.boxer.alive).toBe(true);
    const dead = Object.values(s.npcs).find(n => n.name === 'Iron Arm Gao')!;
    expect(dead.alive).toBe(false); expect(dead.face).toBe('npc-boxer'); expect(s.npcs.boxer.face).toBeUndefined();
    home(s);
    expect(s.scene.id).toBe('news.post');                        // you find out when you are back
    expect(s.log.slice(-3).map(l => l.t).join(' ')).toMatch(/Iron Arm Gao is dead.*Hu Shan/s);
    s = act(s, 'bow');
    const boxer = choicesOf(s).find(c => c.id === 'boxer')!;
    expect(boxer.text).toMatch(/Hu Shan/);                       // you train with the one who is alive
    s = act(s, 'boxer');
    expect(s.log.slice(-4).map(l => l.t).join(' ')).not.toMatch(/Iron Arm Gao (makes|throws|says)/);
    expect(peoplePanel(s)).toMatch(/Iron Arm Gao[\s\S]*died at/);
  });

  it('someone you knew dies while you are away; a friend leaves you something', () => {
    let s = born(2);
    s = act(s, 'boxer'); s.scene = { id: 'village' };
    const t = s.npcs.teacher; t.met = true; t.opinion = 50;
    asTick(() => npcDies(s, t, 'Drink, in the end'));
    let saw = false;
    for (let i = 0; i < 3 && !saw; i++) { home(s); if (s.scene.id === 'news.post') s = act(s, 'bow'); if (s.scene.id === 'news.death') saw = true; }
    if (saw) { s = act(s, 'grave'); expect(s.char.items.join(' ')).toMatch(/classics/); }
    else expect(Object.values(s.npcs).some(n => n.name === 'Teacher Ji')).toBe(true);   // the teacher's post passed on instead
  });

  it('people keep climbing while you live', () => {
    const s = born(3);
    withAction('t', () => { s.npcs.rival = { ...s.npcs.teacher, id: 'rival', name: 'Ouyang Zhen', layer: 4, growth: 0.6, alive: true, family: false, met: true, bornT: s.t - 14 * 12, lifespan: 150 }; });
    s.char.lifespan = 200;
    pass(s, 12 * 20);
    expect(s.npcs.rival.layer!).toBeGreaterThan(8);
  });
});

describe('roads from mortal to cultivation', () => {
  it('the buyers test anyone; a root is bought for the Crimson Furnace', () => {
    let bought = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let s = born(seed * 3); s.char.roots = { kind: seed % 2 ? 'four' : 'none', purity: { wood: 20 } }; s.world.testHeld = true;
      s.scene = { id: 'ch.buyers' }; s = act(s, 'touch');
      if (s.scene.id === 'ch.bought') { s = act(s, 'go'); s = act(s, 'begin'); if (s.sect?.id === 'crimson') bought++; }
    }
    expect(bought).toBe(10);
  });
  it('the old beggar teaches someone who feeds him, and comes back for the body at layer three', () => {
    let s = born(5); s.char.roots = { kind: 'three', purity: { earth: 30 } };
    for (let i = 0; i < 3; i++) { s.scene = { id: 'ch.hermit' }; s = act(s, 'feed'); }
    expect(s.char.manual).toBe('hermitBreath');
    s.char.realm = 'qi'; s.char.stage = 2; s.scene = { id: 'ch.hermitBack' };
    s = act(s, 'will');
    expect(s.dead || s.char.stats.daoHeart > 50).toBe(true);
  });
  it('a pawnshop page, a grave slip, a year with the Ouyang family, a marsh page: each can teach', () => {
    const got = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      let s = born(seed * 11); s.char.roots = { kind: 'four', purity: { wood: 20 } }; s.char.coins = 500; s.char.stats.luck = 80; s.char.stats.sense = 80; s.char.stats.daoHeart = 80;
      s.location = 'riverfork'; s.scene = { id: 'riverfork' }; s = act(s, 'pawn'); if (s.char.manual) got.add(s.char.manual);
      s = born(seed * 13); s.char.roots = { kind: 'four', purity: { wood: 20 } }; s.char.stats.sense = 80; s.scene = { id: 'ch.tomb' }; s = act(s, 'in'); if (s.char.manual) got.add(s.char.manual);
      s = born(seed * 17); s.char.roots = { kind: 'four', purity: { wood: 20 } }; s.char.stats.daoHeart = 80; s.location = 'capital'; s.scene = { id: 'capital' };
      for (let i = 0; i < 6 && !s.char.manual && !s.dead; i++) { s.scene = { id: 'capital' }; s = act(s, 'ouyang'); } if (s.char.manual) got.add(s.char.manual);
      s = born(seed * 19); s.char.roots = { kind: 'four', purity: { wood: 20 } }; s.location = 'blackmarsh'; s.scene = { id: 'bm.shop' }; s = act(s, 'page'); if (s.char.manual) got.add(s.char.manual);
    }
    expect([...got].sort()).toEqual(['clanBreath', 'graveBreath', 'marshBreath', 'tornPage']);
  });
});

describe('faces change with a life', () => {
  it('a boy in silk grows up, then gains an aura; Lu Heng breaks his wall; the People tab shows the face of now', async () => {
    const { faceOf } = await import('../src/data/portraits');
    const s = born(21);
    const r = { ...s.npcs.teacher, id: 'rival', name: 'Ouyang Zhen', face: 'npc-rival', layer: 5, growth: 0.6, alive: true, family: false, met: true, bornT: s.t - 14 * 12, lifespan: 150 };
    s.npcs.rival = r;
    expect(faceOf(s, r)).toBe('npc-rival');
    r.bornT = s.t - 25 * 12;
    expect(faceOf(s, r)).toBe('npc-rival-grown');
    r.layer = 16;
    expect(faceOf(s, r)).toBe('npc-rival-foundation');
    expect(peoplePanel(s)).toContain('npc-rival-foundation');
    const lu = { ...r, id: 'lu', name: 'Lu Heng', face: 'npc-lu', layer: 9 };
    expect(faceOf(s, lu)).toBe('npc-lu');
    lu.layer = 10; expect(faceOf(s, lu)).toBe('npc-lu-free');
    s.enemies.push({ id: 'lu', name: 'Lu Heng', why: 'x', grudge: true, since: s.t, layer: 9, growth: 0.5, warned: false, done: false });
    expect(faceOf(s, lu)).toBe('npc-lu-mine');
  });
});
