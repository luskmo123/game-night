// Nascent Soul (update 021): shatter the core; 1-5 tribulations; the soul outlives the body.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction, learnIn } from '../src/engine/knowledge';
import { addNpc, hurt, goto, defineScene } from '../src/engine/core';
import { canShatter, shatterChance, shatter, soulTribReady, SOUL_NEED, inSoul } from '../src/engine/cultivation';
import { playerPower, tierOf, tierMult } from '../src/engine/combat';
import { playerLevel } from '../src/engine/standing';
import { ways } from '../src/data/scenes/people';
import { statusPanel } from '../src/ui/render';

function ancestor(seed = 1, grade = 7) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 300 * 12; s.char.lifespan = 600; s.char.realm = 'core'; s.char.stage = 3; s.char.qi = 60000; s.char.core = grade;
  s.char.health = s.char.maxHealth = 500; s.char.manual = 'pineBreath'; s.char.roots = { kind: 'three', purity: { fire: 30 } };
  withAction('k', () => { for (const k of ['world.immortals', 'world.cultivators', 'cult.qi', 'cult.qi_refining', 'cult.foundation', 'cult.golden_core']) learnIn(s, k, { type: 'experience', actionId: 'k' }); });
  s.location = 'village'; s.scene = { id: 'village' };
  return s;
}
const born = (seed = 1) => { const s = ancestor(seed); s.char.soul = 1; s.char.qi = 0; return s; };
/** A throwaway scene whose one choice kills the body, so the death happens inside a real action. */
let CAUSE = '';
defineScene({ id: 'test.die', choices: () => [{ id: 'die', text: 'die', run: (x: GameState) => { hurt(x, 99999, CAUSE); } }] });
function killBody(s: GameState, cause: string): GameState { CAUSE = cause; s.scene = { id: 'test.die' }; return act(s, 'die'); }

describe('shattering the core', () => {
  it('only from the core at its peak; a better core makes it likelier, but never safe', () => {
    const s = ancestor(); expect(canShatter(s)).toBe(true);
    const low = ancestor(2, 1), high = ancestor(3, 9);
    expect(shatterChance(high)).toBeGreaterThan(shatterChance(low)); expect(shatterChance(high)).toBeLessThanOrEqual(0.75);
    const results: Record<string, number> = {};
    for (let seed = 1; seed <= 60; seed++) { const t = ancestor(seed, 6); withAction('t', () => { const r = shatter(t); results[r] = (results[r] || 0) + 1; }); }
    expect(Object.keys(results).sort()).toEqual(['born', 'cracked', 'dead']);
  });
  it('a born soul: a thousand years, a new name in the status panel once known, and real power', () => {
    let s = ancestor(4, 9); let r = 'cracked';
    for (let seed = 4; seed < 60 && r !== 'born'; seed++) { s = ancestor(seed, 9); withAction('t', () => { r = shatter(s); }); }
    expect(r).toBe('born'); expect(inSoul(s)).toBe(true); expect(s.char.lifespan).toBeGreaterThanOrEqual(1000);
    withAction('k', () => learnIn(s, 'cult.nascent_soul', { type: 'experience', actionId: 'k' }));
    expect(statusPanel(s)).toContain('Nascent Soul, first tribulation');
    // raw strength may be close; across the Core→Soul boundary the soul is four times what its numbers say (update 038)
    const core = ancestor(5, 9); expect(tierOf(playerLevel(s))).toBe(4); expect(tierOf(playerLevel(core))).toBe(3);
    expect(playerPower(s) * tierMult(4, 3)).toBeGreaterThan(playerPower(core) * 2);
  });
  it('the shattering goes through the heart demons first', () => {
    let s = ancestor(6); s.chronicle.push({ t: 1, age: 50, text: 'Killed a man at the ferry.' }); s.char.karma = 4;
    withAction('t', () => goto(s, 'ns.ready')); s = act(s, 'go');
    expect(s.scene.id).toBe('hd.trial');
  });
});

describe('the soul outlives the body', () => {
  it('a violent death: the soul flees instead of the life ending', () => {
    const s = killBody(born(7), 'Killed by a sea-beast');
    expect(s.dead).toBe(false); expect(s.scene.id).toBe('ns.flee');
    expect(choicesOf(s).map(c => c.id)).toEqual(['seize', 'drift']);
  });
  it('old age, and heaven\'s own lightning, end it anyway', () => {
    expect(killBody(born(8), 'Old age').dead).toBe(true);
    expect(killBody(born(9), 'Struck down by the heavenly tribulation').dead).toBe(true);
  });
  it('seize a stranger (karma), fill your refined corpse, or drift ten years and come back weaker', () => {
    let a = killBody(born(10), 'Killed in a fight'); const k = a.char.karma; a = act(a, 'seize'); expect(a.char.karma).toBe(k + 3); expect(a.dead).toBe(false);
    let b = born(11); b.char.beast = { name: 'Old Bones', kind: 'refined corpse', power: 80, bornT: 0 }; b = killBody(b, 'Killed in a fight');
    expect(choicesOf(b).map(c => c.id)).toContain('corpse'); b = act(b, 'corpse'); expect(b.char.beast).toBeNull();
    let c = born(12); c.char.soul = 3; c = killBody(c, 'Killed in a fight'); const t0 = c.t; c = act(c, 'drift');
    expect(c.t - t0).toBeGreaterThanOrEqual(120); expect(c.char.soul).toBe(2);
  });
  it('a soul sold to the Corpse Court is collected, and put to work', () => {
    let s = born(13); s.flags.soulPromised = true; s = killBody(s, 'Killed in a fight');
    expect(choicesOf(s).map(c => c.id)).toEqual(['thread']); s = act(s, 'thread');
    expect(s.sect?.id).toBe('corpsecourt'); expect(s.sect?.rank).toBe('bound soul');
  });
});

describe('the soul\'s tribulations', () => {
  it('full, then tried by the sky; surviving raises the soul', () => {
    let s = born(14); s.char.qi = SOUL_NEED[1]; s.char.stones = 200; s.char.health = s.char.maxHealth = 2000;
    expect(soulTribReady(s)).toBe(true);
    withAction('t', () => goto(s, 'ns.tribready')); s = act(s, 'go');
    for (let i = 0; i < 12 && s.scene.id === 'ns.wave'; i++) s = act(s, 'stones');
    if (!s.dead) expect(s.char.soul).toBe(2);
  });
  it('a soul\'s sense reaches anyone on this world', () => {
    const s = born(15); const n = addNpc(s, 'friend', 'male', 30, 'kind', false, 'Far Friend', 'far', 'isles'); n.met = true;
    expect(ways(s, n)).toContain('sense');
    const c = ancestor(16); const m = addNpc(c, 'friend', 'male', 30, 'kind', false, 'Far Friend', 'far', 'isles'); m.met = true;
    expect(ways(c, m)).not.toContain('sense');
  });
});
