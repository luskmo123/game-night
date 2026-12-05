// Words (update 041): you hear words before you understand them, and what you are told depends on who tells you.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { addNpc } from '../src/engine/core';
import { withAction, knowsTerm } from '../src/engine/knowledge';
import { wordRec, dictionary } from '../src/engine/words';
import { npcDepth, npcKnows } from '../src/data/scenes/words';
import { WORD } from '../src/data/words';
import type { GameState } from '../src/engine/state';

function life(seed = 3) {
  let s = newGame(seed); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  return s;
}
const heard = (s: GameState, ...ws: string[]) => { (s.knowledge as any).words ||= {}; for (const w of ws) (s.knowledge as any).words[w] = { heard: 1, at: ['village'], first: 0 }; };
function someone(s: GameState, trait: string, opts: { role?: string; layer?: number; place?: string; age?: number } = {}) {
  let n: any; withAction('t', () => { n = addNpc(s, opts.role || 'neighbour', 'male', opts.age ?? 40, trait, false, `Test ${trait}`, `t-${trait}-${opts.role || ''}`, opts.place || s.location); });
  n.met = true; if (opts.layer) n.layer = opts.layer; return n;
}
const ask = (s: GameState, id: string, word: string) => { s.scene = { id: 'p.words', data: { id } }; return act(s, `w:${word}`); };

describe('words', () => {
  it('what someone knows comes from who they are: a farmer, a disciple, an elder', () => {
    const s = life();
    const farmer = someone(s, 'gentle'), disciple = someone(s, 'gentle', { role: 'outer disciple', layer: 4, place: 'coldpine' }), elder = someone(s, 'gentle', { role: 'elder', layer: 30, place: 'coldpine', age: 300 });
    expect(npcDepth(s, farmer)).toBe(0); expect(npcDepth(s, disciple)).toBe(2); expect(npcDepth(s, elder)).toBeGreaterThanOrEqual(4);
    expect(npcKnows(s, farmer, WORD['qi'])).toBe(false);
    expect(npcKnows(s, disciple, WORD['qi'])).toBe(true);
    expect(npcKnows(s, disciple, WORD['Golden Core'])).toBe(false);
    expect(npcKnows(s, elder, WORD['Golden Core'])).toBe(true);
    // a word from somewhere else: the desert's words are the desert's
    const local = someone(s, 'gentle', { role: 'camel driver', place: 'kuquan' });
    expect(npcKnows(s, local, WORD['sand-sleep'])).toBe(true);
    expect(npcKnows(s, disciple, WORD['sand-sleep'])).toBe(false);
  });

  it('a mortal passes on what mortals believe; it reads like any answer until it is proven wrong', () => {
    let s = life(); heard(s, 'Golden Core');
    const farmer = someone(s, 'gentle');
    s = ask(s, farmer.id, 'Golden Core');
    expect(wordRec(s, 'Golden Core')!.meaning).toBe('wrong');
    expect(wordRec(s, 'Golden Core')!.text).toBe(WORD['Golden Core'].myth);
    expect(dictionary(s).find(w => w.word === 'Golden Core')!.status).toBe('wrong');   // the Journal shows it as "I was told", like the truth
  });

  it('a gentle elder tells the truth; a proud one mocks you for asking; the proud who do not know make something up', () => {
    let s = life(); heard(s, 'dantian', 'Golden Core');
    const kind = someone(s, 'gentle', { role: 'elder', layer: 30, place: s.location, age: 200 });
    s = ask(s, kind.id, 'dantian');
    expect(wordRec(s, 'dantian')!.meaning).toBe('told'); expect(wordRec(s, 'dantian')!.text).toBe(WORD['dantian'].means);
    expect(knowsTerm(s, 'dantian')).toBe(false);                                         // told is not seen: the narrator keeps your old words
    const proud = someone(s, 'proud', { role: 'outer disciple', layer: 5, place: s.location });
    s = ask(s, proud.id, 'Golden Core');
    expect(wordRec(s, 'Golden Core')!.meaning).toBe('wrong');                          // a disciple does not know; he will not say so
    expect(s.log.slice(-4).some(l => /too quickly/.test(l.t))).toBe(true);
  });

  it('the greedy want paying, the cold will not answer; a stronger asker can make them talk', () => {
    let s = life(); heard(s, 'spirit vein'); s.char.coins = 100;
    const greedy = someone(s, 'greedy', { role: 'steward', layer: 18, place: s.location });
    s = ask(s, greedy.id, 'spirit vein');
    expect(s.scene.id).toBe('p.wordpress');
    s = act(s, 'pay');
    expect(wordRec(s, 'spirit vein')!.meaning).toBe('told'); expect(s.char.coins).toBeLessThan(100);
    // a Foundation cultivator frightens a Qi Refining one
    s = life(5); heard(s, 'bottleneck');
    s.char.realm = 'foundation'; s.char.stage = 1; s.char.fires = 1;
    const cold = someone(s, 'cold', { role: 'outer disciple', layer: 6, place: s.location });
    s = ask(s, cold.id, 'bottleneck');
    expect(s.scene.id).toBe('p.wordpress');
    expect(choicesOf(s).map(c => c.id)).toContain('frighten');
    s = act(s, 'frighten');
    expect(wordRec(s, 'bottleneck')!.meaning).toBe('told');
    expect(s.npcs[cold.id].memories.some(m => /frightened me/.test(m.text))).toBe(true);
  });

  it('you overhear words at the market, notice you do not know them, and can pay to find out', () => {
    let s = life(); s.location = 'blackmarsh'; s.scene = { id: 'blackmarsh' }; s.char.coins = 500;
    let confused = 0;
    for (let i = 0; i < 80 && !s.dead; i++) {
      const before = s.log.length;
      s.scene = { id: 'blackmarsh' }; s.location = 'blackmarsh';
      s = act(s, 'listen');
      if (s.log.slice(before).some(l => l.k === 'sys' && /the word|what it means/.test(l.t))) confused++;
    }
    expect(confused).toBeGreaterThan(0);
    s.scene = { id: 'blackmarsh' }; s.location = 'blackmarsh'; s.dead = false;
    expect(choicesOf(s).map(c => c.id)).toContain('words');
    s = act(s, 'words'); s = act(s, 'teller');
    const w = choicesOf(s).find(c => c.id.startsWith('w:'))!;
    s = act(s, w.id);
    expect(wordRec(s, w.id.slice(2))!.meaning).toBeTruthy();
  });

  it('seeing it yourself makes you sure, and shows you were told wrong', () => {
    let s = life(); heard(s, 'talisman');
    const farmer = someone(s, 'gentle');
    s = ask(s, farmer.id, 'talisman');
    expect(wordRec(s, 'talisman')!.meaning).toBe('wrong');
    s.char.talismans = { fire: 1 }; s.scene = { id: 'village' };
    s = act(s, choicesOf(s).find(c => !c.locked)!.id);
    expect(wordRec(s, 'talisman')!.meaning).toBe('sure');
    expect(s.log.some(l => l.k === 'journal' && /now I know "talisman"/.test(l.t))).toBe(true);
  });

  it('a seller at Black Marsh may oversell; an appraiser tells the truth', () => {
    let s = life(11); s.location = 'blackmarsh'; s.scene = { id: 'gear.shop' }; s.char.coins = 200;
    s = act(s, 'askseller');
    const told = (s.knowledge as any).itemTold as Record<string, { true: boolean }>;
    expect(Object.keys(told).length).toBeGreaterThan(0);
    s = act(s, 'appraise');
    expect(Object.values((s.knowledge as any).itemTold).every((x: any) => x.true)).toBe(true);
  });
});
