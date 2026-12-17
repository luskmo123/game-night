// Regression step 2d (REGRESSION.md §5, §6.1): the echoes of past lives. What a life leaves in the soul, what the gifts
// let back in, and that none of it is power: a warning, a face, a shorter road to what was already earned once.
import { describe, it, expect } from 'vitest';
import { newLife, returnAsBefore, act, choicesOf, type Birth } from '../src/engine/game';
import { echoOf, mergeEcho, echoForLife, type Echo } from '../src/engine/echoes';
import { startFight, FOES } from '../src/engine/combat';
import { wallRemembered, qiNeed, breakChance } from '../src/engine/cultivation';
import { withAction } from '../src/engine/knowledge';
import { die, goto } from '../src/engine/core';
import { makeSoul, closeLife, echoForNext } from '../src/save/souls';
import { GIFT } from '../src/data/gifts';
import type { GameState } from '../src/engine/state';

function born(seed: number, start: Parameters<typeof newLife>[2] = {}): GameState {
  let s = newLife(seed, 'regression', start); s = act(s, 'ok', 'Lin Mo'); s = act(s, 'male');
  if (s.scene.id === 'create.birthplace') { s = act(s, 'reed'); s = act(s, 'hunter'); }
  return s;
}
const said = (s: GameState) => s.log.map(l => l.t).join('\n');
const ALL = { face: 1, faces: 2, hands: 1, dreams: 1, dao: 2 };

describe('what a life leaves', () => {
  it('the killer is the last death only; arts, places, walls and laws add up', () => {
    const a: Echo = { killer: { foe: 'wolf', cause: 'Killed by a wolf' }, arts: ['x'], walls: ['3'], laws: ['frost'], places: ['place.a'], faces: {} };
    const b: Echo = { arts: ['y'], walls: ['6'], places: ['place.a', 'place.b'], faces: {} };
    const m = mergeEcho(a, b);
    expect(m.killer).toBeUndefined();   // the second life ended some other way
    expect(m.arts).toEqual(['x', 'y']); expect(m.walls).toEqual(['3', '6']); expect(m.laws).toEqual(['frost']); expect(m.places).toEqual(['place.a', 'place.b']);
  });
  it('keeps the faces felt most strongly, twelve at most', () => {
    const faces = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`p${i}`, { name: `P${i}`, opinion: i % 2 ? 30 + i : -30 - i }]));
    const m = mergeEcho({}, { faces });
    expect(Object.keys(m.faces!)).toHaveLength(12);
    expect(Object.values(m.faces!).every(f => Math.abs(f.opinion) >= 38)).toBe(true);
  });
  it('a Regression soul keeps the echo of each life it closes; a mortal soul keeps none', () => {
    let s = born(5); s.char.arts.push('test-art'); die(s, 'Killed by a wolf in the hills');
    const r = closeLife(makeSoul('Old Ash', 'regression'), s, 'Spring');
    expect(r.soul.echo?.arts).toContain('test-art');
    expect(r.soul.echo?.killer?.cause).toBe('Killed by a wolf in the hills');
    expect(closeLife(makeSoul('Dust', 'mortal'), s, 'Spring').soul.echo).toBeUndefined();
  });
});

describe('the gifts decide what comes back', () => {
  const echo: Echo = { killer: { foe: 'wolf', cause: 'x' }, faces: { a: { name: 'A', opinion: 90 }, b: { name: 'B', opinion: -80 }, c: { name: 'C', opinion: 70 }, d: { name: 'D', opinion: 50 }, e: { name: 'E', opinion: 40 }, f: { name: 'F', opinion: 35 } }, arts: ['x'], places: ['place.a'], walls: ['3'], laws: ['frost'] };
  it('nothing without gifts', () => { expect(echoForLife(echo, {})).toBeUndefined(); expect(echoForLife(undefined, ALL)).toBeUndefined(); });
  it('each gift lets its own part in, and its ranks how much', () => {
    expect(echoForLife(echo, { face: 1 })).toEqual({ killer: echo.killer });
    expect(Object.keys(echoForLife(echo, { faces: 1 })!.faces!)).toHaveLength(2);
    expect(Object.keys(echoForLife(echo, { faces: 2 })!.faces!)).toHaveLength(5);
    expect(echoForLife(echo, { dao: 1 })).toEqual({ walls: ['3'] });   // laws only at the second rank
    expect(echoForLife(echo, { dao: 2 })).toEqual({ walls: ['3'], laws: ['frost'] });
    expect(echoForLife(echo, { hands: 1, dreams: 1 })).toEqual({ arts: ['x'], places: ['place.a'] });
  });
  it('a mortal soul gets nothing back, even with gifts', () => {
    expect(echoForNext({ ...makeSoul('Dust', 'mortal'), gifts: ALL, echo })).toBeUndefined();
    expect(echoForNext({ ...makeSoul('Ash', 'regression'), gifts: ALL, echo })).toBeTruthy();
  });
  it('the new gifts are sold, with their Soul Levels', () => {
    for (const id of ['face', 'faces', 'hands', 'dreams', 'dao']) expect(GIFT[id]?.kind).toBe('memory');
    expect(GIFT.hands.level).toEqual([3]); expect(GIFT.dao.level).toEqual([3, 5]);
  });
});

describe('in the next life', () => {
  it('the Map of Dreams: places come back as rumours from a past life, never as certainty', () => {
    const s = born(11, { echo: { places: ['place.black_marsh', 'place.sunfall'] } });
    for (const id of ['place.black_marsh', 'place.sunfall']) {
      const r = s.knowledge.records[id];
      expect(r?.status).toBe('rumor');
      expect(r!.sources.every(x => x.type === 'past_life')).toBe(true);
    }
    expect(said(s)).toMatch(/roads you have never walked/);
  });
  it('the Face That Killed You: a dream at birth, and a warning when the same death comes again', () => {
    const foe = Object.keys(FOES)[0];
    const s = born(12, { echo: { killer: { foe, cause: 'Killed by a wolf in the hills' } } });
    expect(said(s)).toMatch(/killed by a wolf in the hills/);
    const t = structuredClone(s); t.log = [];
    withAction('test', () => startFight(t, foe));
    expect(said(t)).toMatch(/Something in you says: run/);
    const other = Object.keys(FOES).find(f => f !== foe)!, u = structuredClone(s); u.log = [];
    withAction('test', () => startFight(u, other));
    expect(said(u)).not.toMatch(/says: run/);
  });
  it('the fight that killed you is remembered by its foe; a later death of something else is not blamed on it', () => {
    const s = born(13);
    s.flags.killer = { foe: 'wolf', name: 'a wolf', cause: 'Killed by a wolf' }; s.flags.deathCause = 'Old age';
    expect(echoOf(s).killer).toEqual({ cause: 'Old age' });
    s.flags.deathCause = 'Killed by a wolf';
    expect(echoOf(s).killer).toMatchObject({ foe: 'wolf' });
  });
  it('Echoes of the Dao: a wall broken before shows its first seam on arrival, once, and only the first', () => {
    const at = (echo?: Echo) => { const s = born(14, { echo }); s.char.realm = 'qi'; s.char.stage = 2; s.char.qi = qiNeed(4); s.char.cracks = 0; return s; };
    const s = at({ walls: ['3'] }), before = breakChance(s);
    expect(withAction('t', () => wallRemembered(s))).toBe(true);
    expect(s.char.cracks).toBe(1); expect(breakChance(s)).toBeGreaterThan(before);
    s.char.cracks = 0;
    expect(withAction('t', () => wallRemembered(s))).toBe(false);   // once per wall per life
    const n = at({ walls: ['6'] });
    expect(withAction('t', () => wallRemembered(n))).toBe(false);   // a different wall
    expect(n.char.cracks).toBe(0);
    const none = at(undefined);
    expect(withAction('t', () => wallRemembered(none))).toBe(false);
  });
  it('Faces From Before: your own family again only when you return as yourself', () => {
    const first = born(77);
    const faces = echoOf(first).faces!;
    const fam = Object.entries(faces).filter(([, f]) => f.family);
    expect(fam.length).toBeGreaterThan(0);
    const again = returnAsBefore(first.flags.birth as Birth, 'regression', 999, { echo: { faces } });
    expect(said(again)).toMatch(/You know this face/);
    expect(again.flags.recognised).toEqual(expect.arrayContaining(fam.map(([id]) => id).filter(id => again.npcs[id])));
    const stranger = born(78, { echo: { faces } });
    expect(said(stranger)).not.toMatch(/You know this face/);
  });
  it('none of it is power: no echo changes the body, the root, the qi or the stats at birth', () => {
    const echo: Echo = { killer: { foe: 'wolf', cause: 'x' }, arts: Object.keys({}), places: ['place.black_marsh'], walls: ['3', '6', '9', '12', 'found'], laws: ['frost'], faces: {} };
    const a = born(21), b = born(21, { echo });
    expect(b.char.stats).toEqual(a.char.stats); expect(b.char.roots).toEqual(a.char.roots);
    expect(b.char.qi).toBe(a.char.qi); expect(b.char.lifespan).toBe(a.char.lifespan); expect(b.char.arts).toEqual(a.char.arts);
  });
});

describe('the world turns a little differently each life (REGRESSION.md §3)', () => {
  it('a turn is rolled once in a life and kept; across lives it lands everywhere', async () => {
    const { turnOf, TURNS } = await import('../src/engine/turns');
    const s = born(30), first = turnOf(s, 'root');
    expect(TURNS.root).toContain(first);
    for (let i = 0; i < 5; i++) expect(turnOf(s, 'root')).toBe(first);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => turnOf(born(100 + i), 'root')));
    expect(seen.size).toBe(3);
  });
  it('a root remembered from another life: right in some lives, and proved false in others', async () => {
    const { turnOf } = await import('../src/engine/turns');
    const { HOME_ACTIONS } = await import('../src/data/scenes/village');
    const dig = (s: GameState, p: string) => withAction('t', () => HOME_ACTIONS().find(c => c.id === `root_${p}`)!.run(s));
    let right = 0, wrong = 0;
    for (let i = 0; i < 12; i++) {
      const s = born(200 + i, { held: [{ id: 'secret.root_gully', believed: true }] });
      expect(s.knowledge.records['secret.root_gully']?.status).toBe('believed');   // a memory, never certainty
      const here = turnOf(s, 'root') === 'gully', herbs = s.char.herbs.length;
      dig(s, 'gully');
      if (here) { right++; expect(s.knowledge.records['secret.root_gully'].status).toBe('confirmed'); expect(s.char.herbs.length).toBe(herbs + 1); expect(s.flags.rootDug).toBe(true); }
      else { wrong++; expect(s.knowledge.records['secret.root_gully'].status).toBe('false'); expect(s.char.herbs.length).toBe(herbs); expect(said(s)).toMatch(/never grown here this time/); }
    }
    expect(right).toBeGreaterThan(0); expect(wrong).toBeGreaterThan(0);
  });
});

describe('more turns of the world: the riders, the girl in the ruins, the pedlar', () => {
  const villageLife = async (seed: number, raid: string, held: { id: string; believed: boolean }[] = []) => {
    const s = born(seed, { held }); s.flags.turn = { ...(s.flags.turn || {}), raid };
    s.location = 'village'; s.scene = { id: 'village' }; s.world.villageBurned = false; s.char.coins = 100;
    for (const n of Object.values(s.npcs)) if (n.family) n.place = 'village';
    return s;
  };
  const toAge = async (s: GameState, age: number) => { const { worldYear } = await import('../src/engine/world'); s.t = s.flags.birthT + age * 12; withAction('tick', () => worldYear(s)); };
  const choices = async (s: GameState) => (await import('../src/engine/game')).choicesOf(s).map(c => c.id);

  it('the riders come the year of this life\'s turn, and living through it is something the soul can hold', async () => {
    const s = await villageLife(40, '15');
    await toAge(s, 14); expect(s.world.villageBurned).toBe(false);
    await toAge(s, 15); expect(s.world.villageBurned).toBe(true); expect(s.flags.raidPending).toBe('present');
    const q = await villageLife(41, 'quiet'); await toAge(q, 15); await toAge(q, 18);
    expect(q.flags.raidAge).toBeUndefined();
  });
  it('with the memory, a year before: take the family to Qingli, and the dream is right: they live', async () => {
    const { after } = await import('../src/data/scenes/flow');
    let s = await villageLife(42, '15', [{ id: 'event.raid_15', believed: true }]);
    s.char.ageMonths = 14 * 12;
    expect(await choices(s)).toEqual(expect.arrayContaining(['raidAway15', 'raidWatch15']));
    expect(await choices(s)).not.toContain('raidAway18');
    s = act(s, 'raidAway15');
    const fam = (s.flags.raidAway as string[]);
    expect(fam.length).toBeGreaterThan(0); expect(fam.every(id => s.npcs[id].place === 'county')).toBe(true);
    await toAge(s, 15); expect(s.flags.raidPending).toBe('spared');
    withAction('t', () => after(s));
    expect(s.scene.id).toBe('ev.raidSpared');
    expect(fam.every(id => s.npcs[id].alive)).toBe(true);
    expect(s.knowledge.records['event.raid_15'].status).toBe('confirmed');
  });
  it('the dream is wrong this time: the year passes, the money is gone, the memory is proved false', async () => {
    const { after } = await import('../src/data/scenes/flow');
    let s = await villageLife(43, 'quiet', [{ id: 'event.raid_15', believed: true }]);
    s.char.ageMonths = 14 * 12; s = act(s, 'raidAway15');
    const fam = s.flags.raidAway as string[];
    await toAge(s, 15); await toAge(s, 16);
    expect(s.flags.raidMissed).toBeTruthy();
    withAction('t', () => after(s));
    expect(s.knowledge.records['event.raid_15'].status).toBe('false');
    expect(fam.every(id => s.npcs[id].place === 'village')).toBe(true);
    expect(said(s)).toMatch(/comes and goes/);
  });
  it('a watch on the dike: when the riders come, the village is ready', async () => {
    const s = await villageLife(44, '15');
    s.flags.raidWarned = { age: 15, how: 'watch' };
    await toAge(s, 15); expect(s.flags.raidPending).toBe('present');
    withAction('t', () => goto(s, 'ev.raid'));
    expect(said(s)).toMatch(/watchfire on the dike/);
  });
  it('no warning without a memory, and not in the wrong year', async () => {
    const s = await villageLife(45, '15'); s.char.ageMonths = 14 * 12;
    expect(await choices(s)).not.toContain('raidAway15');
    const t = await villageLife(46, '15', [{ id: 'event.raid_15', believed: true }]); t.char.ageMonths = 12 * 12;
    expect(await choices(t)).not.toContain('raidAway15');
  });
  it('the girl with the good teeth: with the memory you are ready, and the same girl may be honest this time', async () => {
    const ruins = (ally: string) => { const s = born(50 + ally.length, { held: [{ id: 'people.ruins_traitor', believed: true }] }); s.char.realm = 'qi'; s.char.stage = 3; s.flags.turn = { ...(s.flags.turn || {}), ally }; withAction('t', () => goto(s, 'ru.ally')); return s; };
    let s = ruins('false');
    expect(choicesOf(s).map(c => c.id)).toContain('wary');
    s = act(s, 'wary');
    s.flags.ru.herbs = 3; s.log = []; withAction('t', () => goto(s, 'ru.exit'));
    expect(said(s)).toMatch(/your knife is already at her ribs/);
    expect(s.knowledge.records['people.ruins_traitor'].status).toBe('confirmed');
    expect(s.scene.data?.betray).toBeFalsy();
    let h = ruins('true'); h = act(h, 'wary'); h.flags.ru.herbs = 3; h.log = []; withAction('t', () => goto(h, 'ru.exit'));
    expect(said(h)).toMatch(/Then she sees where your other hand is/);
    expect(h.knowledge.records['people.ruins_traitor'].status).toBe('false');
  });
  it('the first pedlar: his root is real in some lives; a memory of it can cost thirty copper', async () => {
    const pedlar = (p: string, seed: number) => { const s = born(seed, { held: [{ id: 'secret.pedlar_real', believed: true }] }); s.char.coins = 60; s.flags.turn = { ...(s.flags.turn || {}), pedlar: p }; delete s.flags.pedlarSeen; withAction('t', () => goto(s, 'ev.pedlar')); return s; };
    let r = pedlar('real', 60);
    expect(said(r)).toMatch(/You know that lacquer box/);
    r = act(r, 'buy');
    expect(r.char.herbs.some(h => h.years === 140)).toBe(true);
    expect(r.knowledge.records['secret.pedlar_real'].status).toBe('confirmed');
    let f = pedlar('fake', 61); f = act(f, 'buy');
    expect(f.knowledge.records['secret.pedlar_real'].status).toBe('false');
    expect(f.char.coins).toBe(30);
  });
});

describe('the stranger in the ravine, and the black cough', () => {
  const life = (seed: number, turn: Record<string, string>, held: { id: string; believed: boolean }[] = []) => { const s = born(seed, { held }); s.flags.turn = { ...(s.flags.turn || {}), ...turn }; s.location = 'village'; s.char.coins = 100; return s; };
  it('hide him from the ones who follow him: the dream right (five stones) or wrong (nobody comes)', () => {
    let s = life(70, { stranger: 'hunted' }, [{ id: 'secret.stranger_hunted', believed: true }]); withAction('t', () => goto(s, 'ev.crash'));
    expect(choicesOf(s).map(c => c.id)).toContain('hide');
    const st = s.char.stones; s = act(s, 'hide');
    expect(s.char.stones).toBe(st + 5); expect(s.knowledge.records['secret.stranger_hunted'].status).toBe('confirmed');
    let w = life(71, { stranger: 'alone' }, [{ id: 'secret.stranger_hunted', believed: true }]); withAction('t', () => goto(w, 'ev.crash')); w = act(w, 'hide');
    expect(w.knowledge.records['secret.stranger_hunted'].status).toBe('false');
    const none = life(72, { stranger: 'hunted' }); withAction('t', () => goto(none, 'ev.crash'));
    expect(choicesOf(none).map(c => c.id)).not.toContain('hide');
  });
  it('take his pouch in a hunted life, and two men in blue come asking', () => {
    let s = life(73, { stranger: 'hunted' }); withAction('t', () => goto(s, 'ev.crash')); s = act(s, 'pouch');
    expect(s.flags.hunted).toBeTruthy();
    s.t += 3; withAction('t', () => goto(s, 'ev.hunters')); s = act(s, 'give');
    expect(s.char.items).not.toContain('A torn page'); expect(s.flags.hunted).toBeUndefined();
    expect(s.knowledge.records['secret.stranger_hunted'].status).toBe('confirmed');
    let q = life(74, { stranger: 'alone' }); withAction('t', () => goto(q, 'ev.crash')); q = act(q, 'pouch');
    expect(q.flags.hunted).toBeUndefined();
  });
  it('the black cough comes first for this life\'s parent; medicine bought before, because of a dream', () => {
    const parentsHere = (s: GameState) => Object.values(s.npcs).filter(n => n.alive && (n.role === 'mother' || n.role === 'father'));
    for (const who of ['mother', 'father'] as const) {
      let s = life(80, { cough: who }, [{ id: 'event.cough_mother', believed: true }]); s.scene = { id: 'village' };
      for (const n of parentsHere(s)) n.place = 'village';
      if (parentsHere(s).length < 2) continue;
      expect(choicesOf(s).map(c => c.id)).toContain('medicine');
      s = act(s, 'medicine'); expect(s.flags.medicineKept).toBe(true);
      s.location = 'village'; for (const n of parentsHere(s)) n.place = 'village';
      withAction('t', () => goto(s, 'ev.parentIll'));
      expect(s.npcs[s.scene.data!.id].role).toBe(who);
      expect(choicesOf(s).map(c => c.id)).toContain('kept');
      expect(s.knowledge.records['event.cough_mother'].status).toBe(who === 'mother' ? 'confirmed' : 'false');
    }
  });
});
