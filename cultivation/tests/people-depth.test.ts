// People live their own lives; what they want; every announced thing is in the bag; the item card (update 027).
import { describe, it, expect } from 'vitest';
import { newGame, act } from '../src/engine/game';
import { withAction } from '../src/engine/knowledge';
import { addNpc } from '../src/engine/core';
import { npcLifeYear, sinceLastSeen, lastNews } from '../src/engine/npclife';
import { wantOf, WANTS } from '../src/data/temper';
import { bagOf } from '../src/data/items';
import { belongingsPanel } from '../src/ui/render';
import { dropItem } from '../src/data/scenes/bag';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 30 * 12; s.location = 'riverfork'; s.scene = { id: 'riverfork' };
  return s;
}

describe('people live their own lives', () => {
  it('over the years the people you know marry, have children, prosper or fall, and you hear of it when you next see them', () => {
    const s = life(3);
    const ids = Array.from({ length: 12 }, (_, i) => withAction('t', () => { const n = addNpc(s, 'neighbour', i % 2 ? 'male' : 'female', 25, 'kind', false, `Person ${i}`, `p${i}`, 'riverfork'); n.met = true; n.lifespan = 99; return n.id; }));
    for (let y = 0; y < 15; y++) { s.t += 12; npcLifeYear(s); }
    const all = ids.flatMap(id => (s.npcs[id] as any).life || []);
    expect(all.length).toBeGreaterThan(10);
    expect(all.some((e: any) => /^married /.test(e.text))).toBe(true);
    const n = s.npcs[ids.find(id => ((s.npcs[id] as any).life || []).length)!];
    expect(lastNews(n)).toBe('');                 // nothing known before you see them again
    expect(sinceLastSeen(s, n).length).toBeGreaterThan(0);
    expect(lastNews(n)).not.toBe('');             // now you know the latest
    expect(sinceLastSeen(s, n)).toEqual([]);      // and it is not news twice
  });
  it('your parents do not remarry while both live', () => {
    const s = life(5); const parents = Object.values(s.npcs).filter(n => n.family && /father|mother/.test(n.role));
    expect(parents.length).toBeGreaterThan(0);
    for (const n of parents) { n.lifespan = 200; }
    for (let y = 0; y < 30; y++) { s.t += 12; npcLifeYear(s); }
    for (const n of parents) expect(((n as any).life || []).some((e: any) => /^married|^had a (son|daughter)/.test(e.text))).toBe(false);
  });
  it('everyone wants something; it is stable, and it changes once met', () => {
    const s = life();
    const n = withAction('t', () => addNpc(s, 'neighbour', 'female', 30, 'kind', false, 'Wen', 'w1', 'riverfork'));
    const w = wantOf(n); expect(WANTS).toContain(w); expect(wantOf(n)).toBe(w);
    (n as any).wantsMet = 1; expect(wantOf(n)).not.toBe(w);
  });
});

describe('every thing you are told you have is in the bag', () => {
  it('flags that are things show as bag entries; fixed ones cannot be left behind', () => {
    const s = life();
    s.flags.ruinsToken = 2; s.flags.ruinsOpenings = 2; s.flags.rentedVein = true; s.flags.governor = true; s.flags.bodies = 3;
    const keys = bagOf(s).map(e => e.key);
    for (const k of ['ruinstoken', 'veinkey', 'seal', 'bodies']) expect(keys).toContain(k);
    expect(() => dropItem(s, 'seal')).toThrow();
  });
  it('tapping an item shows it large with its description; it can be left behind', () => {
    let s = life(); s.char.items.push('A paper with a sun on it');
    const e = bagOf(s).find(x => /sun/.test(x.name))!;
    const html = belongingsPanel(s, e.key);
    expect(html).toContain('itemcard'); expect(html).toContain('Sunfall pass'); expect(html).toContain(`data-drop="${e.key}"`);
    s = dropItem(s, e.key); expect(s.char.items).not.toContain('A paper with a sun on it');
  });
});
