// The bag (update 018): one view over everything carried, with a limit, and pictures.
import { describe, it, expect } from 'vitest';
import { newGame, act, choicesOf } from '../src/engine/game';
import { type GameState } from '../src/engine/state';
import { withAction, learnIn } from '../src/engine/knowledge';
import { after } from '../src/data/scenes/flow';
import { bagOf, slotsUsed, containerOf, overfull } from '../src/data/items';
import { belongingsPanel } from '../src/ui/render';
import { migrate } from '../src/save/migrations';
const files = new Set(Object.keys(import.meta.glob('../public/img/*.webp')).map(p => p.replace(/^.*\/(.+)\.webp$/, '$1')));

function carrier(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  s.char.ageMonths = 20 * 12; s.char.coins = 500;
  return s;
}
const fill = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s.char.herbs.push({ name: 'bitter fennel', years: 1, value: 2 }); };

describe('the bag', () => {
  it('a new life carries a cloth bundle with six places, and money takes no room', () => {
    const s = carrier(); s.char.coins = 9999; s.char.stones = 999;
    expect(containerOf(s).slots).toBe(6); expect(slotsUsed(s)).toBe(0);
  });
  it('pills and talismans stack ten to a place; herbs and slips take one each', () => {
    const s = carrier(); s.char.pills.vein = 11; s.char.talismans.fire = 3; fill(s, 2);
    expect(slotsUsed(s)).toBe(2 + 1 + 2);
  });
  it('too much to carry: something has to stay behind, until it fits', () => {
    let s = carrier(); fill(s, 9); s.location = 'village'; s.scene = { id: 'village' };
    withAction('t', () => after(s, 'village', 0));
    expect(s.scene.id).toBe('bag.full');
    for (let i = 0; i < 5 && s.scene.id === 'bag.full'; i++) s = act(s, choicesOf(s)[0].id);
    expect(overfull(s)).toBe(false); expect(s.char.herbs.length).toBe(6); expect(s.scene.id).not.toBe('bag.full');
  });
  it('a pack in town, a pouch where cultivators trade (needs qi), a ring only past the layers', () => {
    let s = carrier(); s.location = 'riverfork'; s.scene = { id: 'riverfork' };
    s = act(s, 'buy:pack'); expect(s.char.container).toBe('pack'); expect(containerOf(s).slots).toBe(12);
    const m = carrier(2); m.char.stones = 50; m.location = 'blackmarsh'; m.scene = { id: 'blackmarsh' };
    expect(choicesOf(m).map(c => c.id)).not.toContain('buy:pouch');
    m.char.realm = 'qi'; m.char.stage = 2; expect(choicesOf(m).map(c => c.id)).toContain('buy:pouch');
  });
  it('the grey pouch that would not open opens the day you have qi', () => {
    const s = carrier(3); s.char.items.push('Grey cloth pouch that will not open'); s.char.realm = 'qi'; s.char.stage = 1; s.location = 'village';
    withAction('k', () => learnIn(s, 'cult.qi', { type: 'experience', actionId: 'k' }));
    withAction('t', () => after(s, 'village', 0));
    expect(s.scene.id).toBe('bag.grey'); expect(s.char.container).toBe('pouch'); expect(s.char.items).not.toContain('Grey cloth pouch that will not open');
  });
  it('marks on your body are not carried', () => {
    const s = carrier(); s.char.items.push('Nine fingers'); expect(bagOf(s).length).toBe(0);
    expect(belongingsPanel(s)).toContain('on your body');
  });
  it('old saves get a container big enough for what they carry (schema 8 → 9)', () => {
    const s: any = carrier(4); s.schema = 8; delete s.char.container; s.char.realm = 'qi';
    expect(migrate(JSON.parse(JSON.stringify(s))).char.container).toBe('pouch');
  });
  it('every thing the bag can show has a picture', () => {
    const s = carrier(5);
    s.char.pills = { vein: 1, foundation: 1, purge: 1 }; s.char.talismans = { fire: 1, shield: 1, bell: 1, escape: 1 }; s.char.scrolls = ['ironHide'];
    s.char.herbs.push({ name: 'blood-vein ginseng', years: 140, value: 1 }, { name: 'red-thread moss', years: 1, value: 1 }, { name: 'grey bitter fennel', years: 9, value: 1 }, { name: 'grave-root', years: 90, value: 1 }, { name: 'stone-lip mushroom', years: 1, value: 1 }, { name: 'cold-stem mint', years: 1, value: 1 });
    s.char.items.push('A letter from a dead boy\'s mother', 'A red lacquer token', 'Ember-edged crane feather', 'Grey cloth pouch that will not open', 'Grey stone with half a character', 'A torn page', 'Scrap of paper: "The sky looks back."', 'Iron Arm Gao\'s scarred leather bracers', 'Teacher Cen\'s annotated classics', 'Lu Heng\'s notes on the wall', 'Brother Kong\'s broom', 'Lin Que\'s plain cup', 'Little Flea\'s knife', 'Something else entirely');
    s.flags.beastCores = 2; s.flags.drownedPearls = 3; s.flags.beastEgg = 0;
    const missing = bagOf(s).map(e => e.img).filter(i => !files.has(i));
    expect(missing).toEqual([]);
    for (const c of ['bundle', 'pack', 'pouch', 'ring']) expect(files.has(`item-${c}`)).toBe(true);
  });
});
