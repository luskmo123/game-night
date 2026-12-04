// Foundation, life fires, taint, arts, Black Marsh Market and the Sunken Ancestor Ruins (update 004).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, SCHEMA, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { pass } from '../src/engine/time';
import { cultivate, establish, qiNeed, layerOf, inFoundation } from '../src/engine/cultivation';
import { playerPower } from '../src/engine/combat';
import { migrate } from '../src/save/migrations';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const knowAll = (s: GameState, ids: string[]) => withAction('test:know', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'test:know' }); });
function born(seed: number, bg = 'farmer') {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, bg); s = act(s, 'mortal');
  s.char.roots = { kind: 'four', purity: { wood: 20, fire: 15, water: 10, earth: 12 } };
  s.char.manual = 'pineBreath'; s.char.ageMonths = 30 * 12; s.char.lifespan = 110;
  knowAll(s, ['cult.qi', 'cult.bottleneck']);
  return s;
}
function atLayer(seed: number, layer: number) {
  const s = born(seed); s.char.realm = 'qi'; s.char.stage = layer - 1; s.char.qi = qiNeed(layer + 1); s.location = 'coldpine';
  return s;
}
const inAction = (s: GameState, f: () => void) => withAction(`test:${Math.random()}`, f);

describe('Foundation and life fires', () => {
  it('the pill is always used up, and more layers mean more fires and better odds', () => {
    const tally = (layer: number) => {
      let ok = 0, fires = 0, died = 0;
      for (let i = 0; i < 300; i++) {
        const s = atLayer(100 + i + layer * 1000, layer); s.char.pills.foundation = 1;
        inAction(s, () => establish(s));
        expect(s.char.pills.foundation).toBe(0);
        if (inFoundation(s)) { ok++; fires += s.char.fires; }
        if (s.dead) died++;
      }
      return { ok, fires: ok ? fires / ok : 0, died };
    };
    const l13 = tally(13), l15 = tally(15);
    expect(l15.ok).toBeGreaterThan(l13.ok);
    expect(l15.fires).toBeGreaterThan(l13.fires + 1);
    expect(l13.fires).toBeGreaterThanOrEqual(1);
    expect(l13.died).toBeGreaterThan(0);                                 // it is dangerous
    expect(l13.ok / 300).toBeLessThan(0.6);                               // most who try at thirteen fail
  });

  it('fires never exceed 5, never go below 1, and grey or poison can put one out', () => {
    for (let i = 0; i < 200; i++) {
      const s = atLayer(5000 + i, 15); s.char.pills.foundation = 1; s.char.roots.kind = 'heavenly'; s.char.stats.daoHeart = 90;
      if (i % 2) s.char.taint = 60;
      inAction(s, () => establish(s));
      if (inFoundation(s)) { expect(s.char.fires).toBeGreaterThanOrEqual(1); expect(s.char.fires).toBeLessThanOrEqual(5); if (i % 2) expect(s.char.fires).toBeLessThanOrEqual(3); }
    }
  });

  it('a Foundation cultivator is a different order of being in a fight', () => {
    const qi = atLayer(1, 15); const f = atLayer(1, 15); f.char.realm = 'foundation'; f.char.stage = 0; f.char.fires = 2;
    expect(playerPower(f)).toBeGreaterThan(playerPower(qi) * 1.3);
  });

  it('Foundation stages fill by sitting, and more fires fill them faster', () => {
    const one = atLayer(7, 15), three = atLayer(7, 15);
    for (const [s, n] of [[one, 1], [three, 3]] as const) { s.char.realm = 'foundation'; s.char.stage = 0; s.char.qi = 0; s.char.fires = n; }
    inAction(one, () => cultivate(one, 60)); inAction(three, () => cultivate(three, 60));
    expect(three.char.stage * 100000 + three.char.qi).toBeGreaterThan(one.char.stage * 100000 + one.char.qi);
  });
});

describe('taint', () => {
  it('builds slowly while breathing in a sect, and never fades by itself', () => {
    const s = atLayer(2, 4); s.char.qi = 0;
    for (let i = 0; i < 40; i++) inAction(s, () => cultivate(s, 3));
    expect(s.char.taint).toBeGreaterThan(1);
    expect(s.char.taint).toBeLessThan(10);                                // mild in Qi Refining
    const before = s.char.taint; pass(s, 120);
    expect(s.char.taint).toBe(before);
  });
  it('Foundation breathing builds it faster', () => {
    const a = atLayer(3, 5); a.char.qi = 0;
    const b = atLayer(3, 15); b.char.realm = 'foundation'; b.char.stage = 0; b.char.qi = 0; b.char.fires = 2;
    for (let i = 0; i < 20; i++) { inAction(a, () => cultivate(a, 3)); inAction(b, () => cultivate(b, 3)); }
    expect(b.char.taint).toBeGreaterThan(a.char.taint * 2);
  });
});

describe('the world schedule', () => {
  it('the Sunken Ancestor Ruins first open at 18–22 and then every 30 years, two months each time', () => {
    const s = born(9); s.char.lifespan = 1000; s.char.ageMonths = 12 * 12;
    s.t = s.flags.birthT + 12 * 12;
    const opens: number[] = [];
    let was = false;
    for (let m = 0; m < 12 * 80; m++) { pass(s, 1); const open = s.t < s.world.ruinsUntil; if (open && !was) opens.push(Math.floor((s.t - s.flags.birthT) / 12)); was = open; }
    expect(opens[0]).toBeGreaterThanOrEqual(18); expect(opens[0]).toBeLessThanOrEqual(23);
    expect(opens[1] - opens[0]).toBe(30);
  });
});

describe('saves', () => {
  it('a schema-3 save gains taint, fires, arts and a ruins date', () => {
    const s: any = JSON.parse(JSON.stringify(born(4)));
    s.schema = 3; for (const k of ['taint', 'fires', 'arts', 'scrolls', 'studying']) delete s.char[k]; delete s.world.ruinsT; delete s.world.ruinsUntil;
    const m = migrate(s);
    expect(m.schema).toBe(SCHEMA);
    expect(m.char.taint).toBe(0); expect(m.char.fires).toBe(0); expect(m.char.arts).toEqual([]); expect(m.char.scrolls).toEqual([]);
    expect(m.world.ruinsT).toBeGreaterThan(0);
    expect(() => choicesOf(m)).not.toThrow();
  });
});

// random lives in the new places, checking crashes, dead ends, leftover fights and unknown words
const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
const strip = (x: string) => x.replace(/"[^"]*"/g, '');
function wander(s: GameState, seed: number, steps: number, seen: Set<string>, bad: string[]) {
  const p = emptyState(seed);
  for (let i = 0; i < steps && !s.dead; i++) {
    const before = s.log.length;
    const ch = choicesOf(s).filter(c => !c.locked && c.id !== 'desert');
    expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
    s = act(s, ch[Math.floor(rand(p) * ch.length)].id);
    seen.add(s.scene.id);
    if (!s.scene.id.startsWith('fight')) expect(s.combat, `fight left over in ${s.scene.id}`).toBeNull();
    if (!s.dead && !s.scene.id.startsWith('ru.') && !s.scene.id.startsWith('fight')) expect(s.flags.ru, `still in the ruins at ${s.scene.id}`).toBeUndefined();
    const ids = choicesOf(s).map(c => c.id);
    expect(new Set(ids).size, `two choices share an id in ${s.scene.id}: ${ids.join(',')}`).toBe(ids.length);
    const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
    for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
  }
  return s;
}

describe('new places can be lived in', () => {
  it('Black Marsh Market: a rogue life with stones, slips and danger', () => {
    const seen = new Set<string>(), bad: string[] = [];
    for (let seed = 1; seed <= 30; seed++) {
      const s = atLayer(seed * 17, 9 + (seed % 5)); s.location = 'blackmarsh'; s.scene = { id: 'blackmarsh' }; s.char.stones = 300;
      knowAll(s, ['place.black_marsh']);
      wander(s, seed, 200, seen, bad);
    }
    expect([...new Set(bad)].slice(0, 12)).toEqual([]);
    for (const id of ['bm.shop', 'fight']) expect(seen.has(id), id).toBe(true);
  }, 120000);

  it('the Sunken Ancestor Ruins: in and out, alive or dead, never stuck', () => {
    const seen = new Set<string>(), bad: string[] = [];
    let died = 0, pills = 0;
    for (let seed = 1; seed <= 120; seed++) {
      let s = atLayer(seed * 31, 3 + (seed % 8)); s.location = 'village'; s.sect = null;
      s.flags.ruinsOpenings = 1; s.flags.ruinsToken = 1; s.world.ruinsUntil = s.t + 2;
      s.scene = { id: 'ru.gate' }; withAction('test:in', () => (SCENES as any)['ru.gate'].enter(s));
      const p = emptyState(seed);
      for (let i = 0; i < 40 && !s.dead && (s.scene.id.startsWith('ru.') || s.scene.id.startsWith('fight')); i++) {
        const ch = choicesOf(s).filter(c => !c.locked);
        expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
        s = act(s, ch[Math.floor(rand(p) * ch.length)].id); seen.add(s.scene.id);
      }
      if (s.dead) died++; else { expect(s.flags.ru, `stuck in ${s.scene.id}`).toBeUndefined(); if (s.char.pills.foundation) pills++; }
    }
    expect(died).toBeGreaterThan(5);
    expect(died).toBeLessThan(110);
    expect(pills).toBeGreaterThan(0);
    expect([...seen].filter(x => x.startsWith('ru.')).length).toBeGreaterThanOrEqual(6);
    expect([...new Set(bad)]).toEqual([]);
  }, 120000);

  for (const [sect, arrive, rank] of [['coldpine', 'cp.arrive', 'outer disciple'], ['crimson', 'cf.arrive', 'bought apprentice'], ['hollowbell', 'hb.arrive', 'novice'], ['blacksilk', 'bs.arrive', 'apprentice']] as const) {
    it(`${sect}: late Qi Refining and Foundation life, with arts, pills, ruins and the market`, () => {
      const seen = new Set<string>(), bad: string[] = [];
      for (let seed = 1; seed <= 20; seed++) {
        let s = born(seed * 53 + sect.length);
        s.flags.chosenSect = sect; s.flags.chosenRank = rank; s.char.ageMonths = 15 * 12;
        withAction('test:arrive', () => { (SCENES as any)[arrive].enter?.(s); }); s.scene = { id: arrive };
        s.char.realm = 'qi'; s.char.stage = 12 + (seed % 3); s.char.qi = qiNeed(s.char.stage + 2);
        s.char.pills.foundation = seed % 2; s.char.stones = 40; s.sect!.contribution = 600;
        knowAll(s, ['place.black_marsh', 'cult.qi_refining']);
        if (seed % 4 === 0) { s.flags.ruinsOpenings = 1; s.world.ruinsUntil = s.t + 2; }
        if (seed % 5 === 0) { s.char.realm = 'foundation'; s.char.stage = 0; s.char.qi = 0; s.char.fires = 2; s.char.pills.foundation = 0; s.flags.guBigFavour = 'owed'; }
        s = wander(s, seed, 200, seen, bad);
        if (s.sect && !s.dead && !s.scene.id.startsWith('ru.') && !s.scene.id.startsWith('fight') && !s.scene.id.startsWith('bm.')) expect(s.location).toBe(s.sect.id);
      }
      expect([...new Set(bad)].slice(0, 12)).toEqual([]);
      expect(seen.size).toBeGreaterThan(6);
    }, 120000);
  }

  it('someone, somewhere, establishes Foundation in play', () => {
    let made = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = atLayer(seed * 7, 14); s.sect = { id: 'coldpine', rank: 'outer disciple', contribution: 0, joinedT: s.t, debt: 0 }; s.scene = { id: 'sect.coldpine' };
      s.char.pills.foundation = 1;
      s = act(s, 'establish'); if (s.scene.id === 'fd.ready') s = act(s, 'go');
      while (s.scene.id === 'hd.trial' && !s.dead) s = act(s, 'face');
      if (inFoundation(s)) { made++; expect(s.sect?.rank).toBe('inner disciple'); }
    }
    expect(made).toBeGreaterThan(5);
    expect(layerOf).toBeDefined();
  });
});
