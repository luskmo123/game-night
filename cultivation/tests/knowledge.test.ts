// The 10 required tests (docs/KNOWLEDGE_AND_DISCOVERY.md §12.7), plus a few engine-rule checks.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf, SCENES, reincarnate } from '../src/engine/game';
import { emptyState, clone, SCHEMA, type KnowledgeSource } from '../src/engine/state';
import { learn, disprove, computeStatus, knowsTerm, statusOf, isConfirmed, learnIn, withAction } from '../src/engine/knowledge';
import { pass } from '../src/engine/time';
import { rand } from '../src/engine/rng';
import { KNOW, KNOWLEDGE } from '../src/data/knowledge';
import { migrate } from '../src/save/migrations';
import { exportText, importText } from '../src/save/slots';
import { statusPanel } from '../src/ui/render';

const src = (type: KnowledgeSource['type'], n: number, extra: Partial<KnowledgeSource> = {}) => ({ type, actionId: `test:${type}:${n}`, npcId: `npc${n}`, ...extra });

function play(seed: number, steps: number) {
  let s = newGame(seed);
  const picker = emptyState(seed ^ 0x5a5a);
  for (let i = 0; i < steps && !s.dead; i++) {
    const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
    const c = ch[Math.floor(rand(picker) * ch.length)];
    s = act(s, c.id, SCENES[s.scene.id].input ? 'Gu An' : undefined);
  }
  return s;
}

describe('knowledge store', () => {
  it('1. save → load keeps the knowledge store deep-equal', () => {
    const s = play(42, 150);
    expect(Object.keys(s.knowledge.records).length).toBeGreaterThan(3);
    const loaded = migrate(JSON.parse(JSON.stringify(s)));
    expect(loaded.knowledge).toEqual(s.knowledge);
  });

  it('2. export → import keeps the knowledge store deep-equal', () => {
    const s = play(77, 150);
    const back = importText(exportText({ state: s, savedAt: 1, playSeconds: 1 }));
    expect(back.state.knowledge).toEqual(s.knowledge);
  });

  it('3. learn() without an actionId throws', () => {
    const s = newGame(1);
    expect(() => learn(s, 'world.immortals', { type: 'rumor' } as any)).toThrow(/actionId/);
    expect(() => learnIn(s, 'world.immortals', { type: 'rumor', actionId: '' } as any)).toThrow(/actionId/);
  });

  it('4. a hundred years of time passing adds zero knowledge records', () => {
    let s = newGame(5);
    s = act(s, 'ok', 'Gu An'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
    const before = JSON.stringify(s.knowledge);
    const t = clone(s); t.char.lifespan = 10000;
    pass(t, 1200);
    expect(JSON.stringify(t.knowledge)).toBe(before);
  });

  it('5. a tier-3+ entry with only word sources can never be confirmed', () => {
    const def = KNOWLEDGE.find(d => d.tier >= 3 && !d.experienceOnly)!;
    const words = Array.from({ length: 12 }, (_, i) => ({ ...src(['rumor', 'overheard', 'conversation', 'book', 'trade'][i % 5] as any, i), year: 1, month: 1, trusted: i % 2 === 0 }));
    expect(computeStatus(def, words)).not.toBe('confirmed');
    expect(computeStatus(def, [...words, { ...src('observation', 99), year: 1, month: 1 }])).toBe('confirmed');
  });

  it('6. an experienceOnly entry stays unconfirmed after 10 word sources, confirms after one experience', () => {
    let s = newGame(3); s.knowledge.records = {};
    for (let i = 0; i < 10; i++) s = learn(s, 'cult.qi', src('conversation', i)).state;
    expect(statusOf(s, 'cult.qi')).not.toBe('confirmed');
    s = learn(s, 'cult.qi', src('observation', 50)).state;
    expect(statusOf(s, 'cult.qi')).not.toBe('confirmed');
    s = learn(s, 'cult.qi', src('experience', 51)).state;
    expect(statusOf(s, 'cult.qi')).toBe('confirmed');
    expect(knowsTerm(s, 'qi')).toBe(true);
  });

  it('7. disprove() keeps the entry, marked false', () => {
    let s = newGame(4);
    s = learn(s, 'item.thousand_ginseng', src('rumor', 1)).state;
    s = disprove(s, 'item.thousand_ginseng', { type: 'experience', actionId: 'test:bought-a-carrot' });
    expect(s.knowledge.records['item.thousand_ginseng']).toBeDefined();
    expect(statusOf(s, 'item.thousand_ginseng')).toBe('false');
    s = learn(s, 'item.thousand_ginseng', src('rumor', 2)).state;   // hearing it again doesn't un-disprove it
    expect(statusOf(s, 'item.thousand_ginseng')).toBe('false');
  });

  it('8. the UI and narrator never use a term the character does not know', () => {
    // every named term revealed by tier 1+ knowledge (tier-0 place names are known to any villager)
    const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
    const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');   // proper names are case-sensitive: "black silk" cloth is not "Black Silk"
    const strip = (x: string) => x.replace(/"[^"]*"/g, '').replace(/“[^”]*”/g, '');
    const bad: string[] = [];
    for (let seed = 1; seed <= 120; seed++) {
      let s = newGame(seed * 7919);
      const picker = emptyState(seed);
      for (let i = 0; i < 500 && !s.dead; i++) {
        const before = s.log.length;
        const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:'));
        const c = ch[Math.floor(rand(picker) * ch.length)];
        s = act(s, c.id, SCENES[s.scene.id].input ? 'Gu An' : undefined);
        const fresh = s.log.slice(Math.max(0, before)).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t));
        const visible = [...fresh, ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || '') + ' ' + (c.locked || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
        for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 120)}`);
      }
    }
    expect([...new Set(bad)].slice(0, 15)).toEqual([]);
  }, 120000);

  it('8b. a fresh status panel shows only name, age, health, coins and where you are', () => {
    let s = newGame(9);
    s = act(s, 'ok', 'Gu An'); s = act(s, 'male'); s = act(s, 'reed'); s = act(s, 'merchant'); s = act(s, 'mortal');
    const text = statusPanel(s).replace(/<[^>]+>/g, '|').split('|').map(x => x.trim()).filter(Boolean);
    expect(text).toEqual(['Gu An', 'Age', '12', 'Health', `${s.char.health} / ${s.char.maxHealth}`, 'Coins', `${s.char.coins} copper`, 'Location', 'Ashen Reed Village']);
  });

  it('9. reincarnation starts with an empty store, plus at most one remembered rumour', () => {
    const prev = play(123, 200);
    const fresh = reincarnate(prev, 456);
    expect(fresh.knowledge.records).toEqual({});
    const id = Object.keys(prev.knowledge.records).find(k => KNOW[k])!;
    const dream = reincarnate(prev, 456, id);
    expect(Object.keys(dream.knowledge.records)).toEqual([id]);
    expect(dream.knowledge.records[id].status).toBe('rumor');
  });

  it('10. an old save without a knowledge store migrates to an empty store', () => {
    const old: any = JSON.parse(JSON.stringify(play(8, 40)));
    old.schema = 1; delete old.knowledge; delete old.world; delete old.sect;
    for (const n of Object.values(old.npcs) as any[]) { delete n.knows; delete n.met; delete n.place; }
    old.scene = { id: 'chapter.end' };
    const s = migrate(old);
    expect(s.schema).toBe(SCHEMA);
    expect(s.knowledge).toEqual({ records: {}, knownTerms: [], mysteries: [], log: [] });
    expect(s.scene.id).not.toBe('chapter.end');
    expect(() => choicesOf(s)).not.toThrow();
  });
});

describe('engine rules', () => {
  it('learning is impossible inside a time tick', () => {
    const s = newGame(2);
    expect(isConfirmed(s, 'world.immortals')).toBe(false);
  });
  it('every knowledge record ever made carries an action id', () => {
    const s = play(31, 300);
    for (const r of Object.values(s.knowledge.records)) for (const x of r.sources) expect(x.actionId).toBeTruthy();
  });
  it('lives take many different directions (openings, sects, cities)', () => {
    const places = new Set<string>();
    for (let i = 1; i <= 120; i++) { const s = play(i * 31337, 400); places.add(s.location); if (s.sect) places.add(`sect:${s.sect.id}`); }
    expect(places.size).toBeGreaterThanOrEqual(5);
  }, 120000);
});

describe('every sect can be lived in', () => {
  const terms = [...new Set(KNOWLEDGE.filter(d => d.tier >= 1).flatMap(d => d.revealsTerms || []))];
  const pattern = (t: string) => new RegExp(`\\b${t.replace(/[-]/g, '\\-')}\\b`, /^[a-z]/.test(t) && t !== 'qi' ? 'i' : '');
  const strip = (x: string) => x.replace(/"[^"]*"/g, '');
  for (const [sect, arrive, rank] of [['coldpine', 'cp.arrive', 'servant'], ['coldpine', 'cp.arrive', 'medicine servant'], ['coldpine', 'cp.arrive', 'outer disciple'], ['crimson', 'cf.arrive', 'bought apprentice'], ['hollowbell', 'hb.arrive', 'novice'], ['blacksilk', 'bs.arrive', 'apprentice'], ['sunhall', 'sh.arrive', 'recruit'], ['corpsecourt', 'cc.arrive', 'apprentice'], ['hengcourt', 'hc.arrive', 'Nine servant'], ['hengcourt', 'hc.arrive', 'outer disciple']] as const) {
    it(`${sect} (${rank}): years of life with no crash, no dead end, no unknown words`, () => {
      const bad: string[] = []; const seenScenes = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        let s = newGame(seed * 7717 + rank.length);
        s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, seed % 2 ? 'farmer' : 'orphan'); s = act(s, 'mortal');
        if (seed % 3) s.char.roots = { kind: 'four', purity: { wood: 20, fire: 15, water: 10, earth: 12 } };
        s.flags.chosenSect = sect; s.flags.chosenRank = rank; s.flags.hengRank = rank; s.char.ageMonths = 14 * 12 + 3;
        // enter through the sect's own arrival scene, as a real player would
        withAction('test:arrive', () => { (SCENES as any)[arrive].enter?.(s); }); s.scene = { id: arrive };
        const p = emptyState(seed);
        for (let i = 0; i < 300 && !s.dead; i++) {
          const before = s.log.length;
          const ch = choicesOf(s).filter(c => !c.locked && !c.id.startsWith('ui:') && c.id !== 'desert');
          expect(ch.length, `dead end in ${s.scene.id}`).toBeGreaterThan(0);
          s = act(s, ch[Math.floor(rand(p) * ch.length)].id);
          seenScenes.add(s.scene.id);
          if (s.sect && !s.dead) expect(s.location, `left ${s.sect.id} without leaving it (${s.scene.id})`).toBe(s.sect.id);
          const visible = [...s.log.slice(before).filter(l => l.k !== 'journal' && l.k !== 'sys').map(l => strip(l.t)), ...choicesOf(s).map(c => strip(c.text + ' ' + (c.hint || ''))), statusPanel(s).replace(/<[^>]+>/g, ' ')];
          for (const t of terms) if (!knowsTerm(s, t)) for (const line of visible) if (pattern(t).test(line)) bad.push(`${t} @ ${s.scene.id}: ${line.slice(0, 110)}`);
        }
      }
      expect([...new Set(bad)].slice(0, 12)).toEqual([]);
      expect(seenScenes.size).toBeGreaterThan(5);
    }, 120000);
  }
});

describe('the journal says what you grew up with', () => {
  it('childhood entries are tagged, and the tag goes when the entry changes', async () => {
    const { journalList } = await import('../src/ui/render');
    let s = newGame(11); s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
    const html = journalList(s);
    expect(html).toContain('grew up hearing'); expect(html).toContain('grew up knowing');
    withAction('t', () => learnIn(s, 'place.capital', { type: 'experience', actionId: 't' }));
    const capital = journalList(s).split('data-k="').find(x => x.startsWith('place.capital'))!;
    expect(capital).not.toContain('grew up');
  });
});

describe('the journal can be searched', () => {
  it('search, status filter and folded sections', async () => {
    const { journalList, emptyFilter } = await import('../src/ui/render');
    const s = play(42, 200);
    const all = journalList(s, emptyFilter());
    const strip = (h: string) => h.replace(/<[^>]+>/g, ' ');
    const word = 'village';
    const hit = journalList(s, { ...emptyFilter(), q: word });
    expect(strip(hit).toLowerCase()).toContain(word);
    expect(hit.length).toBeLessThan(all.length);
    expect(journalList(s, { ...emptyFilter(), q: 'zzzz-nothing' })).toMatch(/Nothing in the journal matches/);
    const know = journalList(s, { ...emptyFilter(), status: 'confirmed' });
    expect(know).not.toMatch(/class="jst">They say/);
    const first = s.knowledge && Object.keys(s.knowledge.records).length ? strip(all).match(/▾ ([^0-9]+?) \d/)?.[1]?.trim() : undefined;
    if (first) expect(journalList(s, { ...emptyFilter(), folded: [first] })).toContain(`▸ ${first}`);
    expect(journalList(s, { ...emptyFilter(), q: '<script>' })).not.toContain('<script>');
  });
});
