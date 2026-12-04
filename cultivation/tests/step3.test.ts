// Step 3: the Eye, people who remember, Cold Pine's peaks, the capital, Golden Core (update 007).
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES } from '../src/engine/game';
import { emptyState, SCHEMA, type GameState } from '../src/engine/state';
import { withAction, learnIn, knowsTerm } from '../src/engine/knowledge';
import { rand } from '../src/engine/rng';
import { pass } from '../src/engine/time';
import { qiNeed, FOUNDATION_NEED, inCore } from '../src/engine/cultivation';
import { playerPower, startFight, cultivatorStats } from '../src/engine/combat';
import { remembered } from '../src/engine/enemies';
import { after } from '../src/data/scenes/flow';
import { migrate } from '../src/save/migrations';
import { KNOWLEDGE } from '../src/data/knowledge';
import { statusPanel } from '../src/ui/render';

const knowAll = (s: GameState, ids: string[]) => withAction('test:know', () => { for (const k of ids) learnIn(s, k, { type: 'experience', actionId: 'test:know' }); });
function born(seed: number) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.roots = { kind: 'three', purity: { wood: 30, fire: 20, water: 15 } }; s.char.manual = 'pineBreath'; s.char.ageMonths = 25 * 12; s.char.lifespan = 120;
  knowAll(s, ['cult.qi', 'cult.bottleneck']);
  s.scene = { id: 'village' };
  return s;
}
const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
const strip = (x: string) => x.replace(/"[^"]*"/g, '');
function wander(s: GameState, seed: number, steps: number, seen: Set<string>, bad: string[]) {
  const p = emptyState(seed);
  for (let i = 0; i < steps && !s.dead; i++) {
    const before = s.log.length;
    const ch = choicesOf(s).filter(c => !c.locked && c.id !== 'desert');
    expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
    const ids = choicesOf(s).map(c => c.id);
    expect(new Set(ids).size, `duplicate ids in ${s.scene.id}`).toBe(ids.length);
    s = act(s, ch[Math.floor(rand(p) * ch.length)].id);
    seen.add(s.scene.id);
    if (!s.scene.id.startsWith('fight')) expect(s.combat, `fight left over in ${s.scene.id}`).toBeNull();
    const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
    for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
  }
  return s;
}

describe('the Eye', () => {
  it('opens once, somewhere, between about 28 and 58; if it opens over you, the blood rain plays', () => {
    let opened = 0, here = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = born(seed * 13); s.char.lifespan = 1000; s.t = s.flags.birthT + 12 * 25; s.char.ageMonths = 300;
      pass(s, 12 * 40);
      if (s.world.eye) { opened++; const age = Math.floor((s.world.eye.t - s.flags.birthT) / 12); expect(age).toBeGreaterThanOrEqual(28); expect(age).toBeLessThanOrEqual(60); }
      if (s.flags.eyePending === 'present') { here++; delete s.flags.raidPending; withAction('t', () => after(s, 'village', 0.3)); expect(s.scene.id).toBe('eye.rain'); }
    }
    expect(opened).toBe(60);
    expect(here).toBeGreaterThan(0);
  });
  it('living through it: no dead ends, no unknown words, the grey hills afterwards', () => {
    const seen = new Set<string>(), bad: string[] = [];
    for (let seed = 1; seed <= 25; seed++) {
      let s = born(seed * 7); s.char.realm = 'qi'; s.char.stage = 3;
      s.world.eye = { t: s.t, region: 'hills' }; s.flags.eyePending = 'present';
      withAction('t', () => after(s, 'village', 0.3)); seen.add(s.scene.id);
      s = wander(s, seed, 120, seen, bad);
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    expect(seen.has('eye.rain')).toBe(true);
  }, 60000);
});

describe('people who remember', () => {
  it('kill a man with people, and someone comes years later, stronger', () => {
    let s = born(3); s.char.realm = 'qi'; s.char.stage = 6;
    withAction('t', () => startFight(s, 'rogue', cultivatorStats(3)));
    s.scene = { id: 'fight.mercy' };
    s = act(s, 'kill');
    const e = s.enemies.find(x => x.grudge);
    expect(e?.name).toMatch(/Fourth Brother/);
    pass(s, 12 * 6);
    let warned = false, came = false;
    for (let i = 0; i < 200 && !came; i++) {
      s.scene = { id: 'village' }; s.cooldowns = {};
      withAction('t', () => after(s, 'village', 0.3));
      if (s.scene.id === 'rv.warn') { warned = true; s = act(s, 'ready'); }
      if (s.scene.id === 'rv.come') { came = true; expect(warned).toBe(true); s = act(s, 'fight'); expect(s.combat!.power).toBeGreaterThan(cultivatorStats(5).power - 1); }
    }
    expect(came).toBe(true);
  });
  it('mercy can come back as a gift', () => {
    let s = born(4);
    withAction('t', () => remembered(s, { id: 'flea', name: 'Little Flea', why: 'you gave a thief coins', grudge: false, layer: 1 }));
    pass(s, 12 * 4);
    const stones = s.char.stones;
    let got = false;
    for (let i = 0; i < 200 && !got; i++) { s.scene = { id: 'village' }; s.cooldowns = {}; withAction('t', () => after(s, 'village', 0.3)); if (s.scene.id === 'rv.gift') got = true; }
    expect(got).toBe(true);
    expect(s.char.stones).toBeGreaterThan(stones);
  });
});

describe('Golden Core', () => {
  it('from the peak of Foundation: five years, then the tribulation; some live, some do not', () => {
    let formed = 0, died = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = born(seed * 17); s.location = 'coldpine'; s.sect = { id: 'coldpine', rank: 'inner disciple', contribution: 0, joinedT: s.t, debt: 0 };
      s.char.realm = 'foundation'; s.char.stage = 3; s.char.qi = FOUNDATION_NEED[3]; s.char.fires = 2; s.char.ageMonths = 90 * 12; s.char.lifespan = 260;
      s.char.maxHealth = 166; s.char.health = 166; s.char.stones = seed % 3 ? 40 : 0; s.char.karma = seed % 4;
      s.scene = { id: 'sect.coldpine' }; knowAll(s, ['cult.foundation']);
      s = act(s, 'condense'); expect(s.scene.id).toBe('gc.ready'); s = act(s, 'go');
      for (let i = 0; i < 4 && s.scene.id === 'hd.trial'; i++) s = act(s, 'face');
      for (let i = 0; i < 12 && s.scene.id === 'gc.wave' && !s.dead; i++) s = act(s, choicesOf(s).find(c => c.id === 'stones') ? 'stones' : 'endure');
      if (inCore(s)) { formed++; expect(s.char.core).toBeGreaterThanOrEqual(1); expect(s.sect?.rank).toBe('elder'); s.char.injuredMonths = 0; expect(playerPower(s)).toBeGreaterThan(600); }
      if (s.dead) died++;
    }
    expect(formed).toBeGreaterThan(5);
    expect(died).toBeGreaterThan(0);
  });
});

describe('new places and peaks can be lived in', () => {
  it('Cold Pine outer disciples go up a peak and live there', () => {
    const seen = new Set<string>(), bad: string[] = []; const peaks = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      let s = born(seed * 29); s.char.ageMonths = 15 * 12;
      s.flags.chosenSect = 'coldpine'; s.flags.chosenRank = 'outer disciple';
      withAction('t', () => (SCENES as any)['cp.arrive'].enter(s)); s.scene = { id: 'cp.arrive' };
      s.char.realm = 'qi'; s.char.stage = 4; s.char.stones = 30; s.sect!.joinedT -= 12;
      s = wander(s, seed, 250, seen, bad);
      if (s.sect?.peak) peaks.add(s.sect.peak);
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    expect(peaks.size).toBeGreaterThanOrEqual(3);
  }, 60000);
  it('the capital: work, the examination, the avenue, Great Heng', () => {
    const seen = new Set<string>(), bad: string[] = [];
    for (let seed = 1; seed <= 25; seed++) {
      let s = born(seed * 31); s.location = 'capital'; s.scene = { id: 'capital' }; s.char.learning = 60;
      knowAll(s, ['place.capital']);
      if (seed % 2) s.world.events.push('greatHeng', 'ancestorDead');
      s = wander(s, seed, 150, seen, bad);
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    expect(seen.has('cap.heng')).toBe(true);
  }, 60000);
});

describe('saves', () => {
  it('a schema-5 save gains the Eye, enemies, talismans, a beast slot and a core grade', () => {
    const s: any = JSON.parse(JSON.stringify(born(5)));
    s.schema = 5; delete s.enemies; delete s.world.eye; delete s.char.talismans; delete s.char.beast; delete s.char.core;
    const m = migrate(s);
    expect(m.schema).toBe(SCHEMA);
    expect(m.enemies).toEqual([]); expect(m.world.eye).toBeNull(); expect(m.char.talismans).toEqual({}); expect(m.char.beast).toBeNull(); expect(m.char.core).toBe(0);
    expect(qiNeed(1)).toBeGreaterThan(0);
  });
});
