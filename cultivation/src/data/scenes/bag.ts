// The bag (update 018): carrying has a limit. When something will not fit, something stays behind.
// Better containers are bought (a pack in any town; a storage pouch where cultivators trade; a ring, rarely),
// taken from the dead, or, once, a grey pouch you carried for years opens the day you have qi.
import { playerLevel } from '../../engine/standing';
import { defineScene, goto, coins, type ChoiceDef } from '../../engine/core';
import { say, chronicle, clone, type GameState } from '../../engine/state';
import { layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { bagOf, overfull, slotsUsed, containerOf, takeOut, unitsPerSlot, CONTAINERS } from '../items';
import { GEAR, SHOP, SLOT_NAME, giveGear, equip, unequip, whyNot, plain, type Slot } from '../gear';
import { withAction } from '../../engine/knowledge';
import { stonesWord } from './foundation';
import { after } from './flow';
import { gearGrade } from '../items';
import { chance } from '../../engine/rng';
import { wordActions } from './words';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);
const rank = (id?: string) => ['bundle', 'pack', 'pouch', 'ring'].indexOf(id || 'bundle');
const GREY = 'Grey cloth pouch that will not open';

/** Called from flow.after before anything else can happen: too much to carry, or the grey pouch opens. */
export function bagCheck(s: GameState): boolean {
  if (s.combat) return false;
  if (layerOf(s) >= 1 && s.char.items.includes(GREY) && rank(s.char.container) < rank('pouch')) { goto(s, 'bag.grey'); return true; }
  if (overfull(s)) { goto(s, 'bag.full'); return true; }
  return false;
}
const dropChoices = (s: GameState, done: (s: GameState) => void): ChoiceDef[] => bagOf(s).filter(e => !e.fixed).map(e => ({
  id: `drop:${e.key}`, style: 'withdraw' as const, text: `Leave ${e.n > 1 ? `${Math.min(e.n, unitsPerSlot(e.key))} of the ` : ''}${e.name} behind`, hint: e.note || undefined,
  run: (s: GameState) => { takeOut(s, e.key, unitsPerSlot(e.key)); say(s, `You leave ${/^(a|an|the|some) /i.test(e.name) ? e.name.replace(/^(a|an) /i, 'the ') : `the ${e.name}`} behind. You do not look back at it, much.`); done(s); },
}));

defineScene({
  id: 'bag.full',
  enter: s => say(s, `${containerOf(s).name[0].toUpperCase()}${containerOf(s).name.slice(1)} will not hold all of this (${slotsUsed(s)} things, room for ${containerOf(s).slots}). Something has to stay behind.`, 'narr'),
  choices: s => dropChoices(s, s => (overfull(s) ? goto(s, 'bag.full') : after(s, poolOf(s), 0))),
});
defineScene({
  id: 'bag.sort',
  enter: s => say(s, `You empty ${containerOf(s).name} onto the ground and look at what your life has collected (${slotsUsed(s)} of ${containerOf(s).slots}).`),
  choices: s => [{ id: 'done', text: 'Pack it all up again', run: (s: GameState) => after(s, poolOf(s), 0) }, ...dropChoices(s, s => goto(s, 'bag.sort'))],
});
defineScene({
  id: 'bag.grey',
  enter: s => {
    const i = s.char.items.indexOf(GREY); if (i >= 0) s.char.items.splice(i, 1);
    s.char.container = 'pouch';
    say(s, 'The grey cloth pouch you have carried for years, the one that would not open, is warm against your hip. You touch it with a little of the cold inside you, the way you would knock on a door, and it opens. Inside it is a room. An empty room, bigger than your house, and dark.', 'warm', 'item-greypouch');
    chronicle(s, 'The grey pouch opened. It was a storage pouch all along.');
  },
  choices: () => [{ id: 'ok', style: 'mercy', text: 'Put your things inside', run: s => after(s, poolOf(s), 0) }],
});

const buy = (id: string, price: number, currency: 'copper' | 'stones', places: string[], show: (s: GameState) => boolean, line: string): ChoiceDef => ({
  id: `buy:${id}`, style: 'bargain', text: s => `Buy ${CONTAINERS[id].name} (${price} ${currency === 'copper' ? 'copper' : stonesWord(s)})`,
  show: s => !s.sect && places.includes(s.location) && rank(s.char.container) < rank(id) && show(s),
  req: s => (currency === 'copper' ? s.char.coins : s.char.stones) < price ? `Requires: ${price}` : null, hint: `Room for ${CONTAINERS[id].slots} things.`,
  run: s => { if (currency === 'copper') coins(s, -price); else s.char.stones -= price; s.char.container = id; say(s, line); after(s, poolOf(s), 0); },
});
/** For the hubs: better containers, and going through what you carry. */
export const bagActions = (): ChoiceDef[] => [
  buy('pack', 40, 'copper', ['county', 'riverfork', 'capital', 'sunfall', 'heng', 'wuya', 'moling'], () => true, 'A bamboo frame, oiled cloth, two straps that will wear your shoulders raw for a month. Then they will not.'),
  buy('pouch', 30, 'stones', ['blackmarsh', 'heng', 'wuya', 'isles'], s => layerOf(s) >= 1 || pastQi(s), 'A grey pouch the size of your palm. You put a little qi into it, and it opens on a dark room. You put your whole life in it, and it is still light.'),
  buy('ring', 400, 'stones', ['heng', 'isles'], s => pastQi(s), 'A plain iron ring. Inside it, a hall. You turn it on your finger for a long time, and think about who you would have killed for this when you were young.'),
  { id: 'stalls', style: 'bargain', text: s => ['blackmarsh', 'heng', 'jiulu', 'yunze', 'wuya', 'luoyan', 'chiyuan', 'hanyue', 'xuanqiong'].includes(s.location) ? 'Look at the stalls that sell things to wear and wield' : 'Visit the smith and the clothier', show: s => !s.sect && !!SHOP[s.location], run: s => goto(s, 'gear.shop') },
  ...wordActions(),
  { id: 'sort', style: 'plain', text: 'Go through your bag', show: s => bagOf(s).length > 0, run: s => goto(s, 'bag.sort') },
];

// ---------- buying things to wear (update 026) ----------
const owns = (s: GameState, id: string) => (s.char.kit || []).includes(id) || Object.values(s.char.gear || {}).includes(id);
defineScene({
  id: 'gear.shop',
  enter: s => say(s, 'Things to wear and things to hit people with, laid out on cloth. The seller watches your hands, not your face.'),
  choices: s => [
    ...(SHOP[s.location] || []).filter(id => !owns(s, id)).map(id => { const g = GEAR[id]; const cur = g.currency === 'stones' ? stonesWord(s) : 'copper'; return {
      id: `buy:${id}`, style: 'bargain' as const, text: `${g.name[0].toUpperCase()}${g.name.slice(1)} (${SLOT_NAME[g.slot].toLowerCase()}, ${g.price} ${cur})`,
      hint: plain(s, `${g.desc}${whyNot(s, g) === 'needs qi' ? ' It answers only to qi.' : ''}${told(s)[id] ? ` ${told(s)[id].by === 'the seller' ? 'The seller says' : 'The appraiser says'}: ${told(s)[id].grade}.` : ''}`), req: (s: GameState) => g.minLevel && playerLevel(s) < g.minLevel ? 'Your base is too shallow to wear it' : (g.currency === 'stones' ? s.char.stones : s.char.coins) < (g.price || 0) ? `Requires: ${g.price}` : null,
      run: (s: GameState) => { if (g.currency === 'stones') s.char.stones -= g.price!; else coins(s, -g.price!); giveGear(s, id); if (!s.char.gear?.[g.slot]) { equip(s, id); say(s, `You put it on there and then. ${g.name[0].toUpperCase()}${g.name.slice(1)}.`); } else say(s, `It goes in your bag. ${g.name[0].toUpperCase()}${g.name.slice(1)}.`); goto(s, 'gear.shop'); },
    }; }),
    { id: 'askseller', style: 'observe', text: 'Ask the seller what these things are', show: s => (SHOP[s.location] || []).some(id => !owns(s, id) && !told(s)[id]), hint: 'Sellers say what sells.', run: (s: GameState) => {
      const sly = ['blackmarsh', 'isles', 'wuya', 'kuquan'].includes(s.location);
      for (const id of (SHOP[s.location] || []).filter(id => !owns(s, id) && !told(s)[id])) {
        const g = GEAR[id], up = sly && (g.rank ?? 0) < 4 && chance(s, 0.6);
        const grade = gearGrade({ ...g, rank: (g.rank ?? 0) + (up ? 1 : 0) });
        told(s)[id] = { grade, by: 'the seller', true: !up };
        say(s, `"${g.name[0].toUpperCase()}${g.name.slice(1)}," the seller says. "${grade[0].toUpperCase()}${grade.slice(1)}.${up ? ' Better than it looks.' : ''}"`);
      }
      goto(s, 'gear.shop');
    } },
    { id: 'appraise', style: 'bargain', text: 'Pay an appraiser to look them over (30 copper)', show: s => APPRAISERS.includes(s.location) && (SHOP[s.location] || []).some(id => !owns(s, id) && !told(s)[id]?.true), hint: 'Someone who has nothing to sell you.', req: s => (s.char.coins < 30 ? 'Requires: 30 copper' : null), run: (s: GameState) => {
      coins(s, -30);
      const lied = (SHOP[s.location] || []).filter(id => told(s)[id] && !told(s)[id].true);
      for (const id of SHOP[s.location] || []) told(s)[id] = { grade: gearGrade(GEAR[id]), by: 'an appraiser', true: true };
      say(s, `An old woman with a loupe goes along the cloth, touching nothing. She tells you what each thing is.${lied.length ? ` When she comes to ${GEAR[lied[0]].name}, she looks at the seller, and the seller looks away.` : ''}`);
      goto(s, 'gear.shop');
    } },
    { id: 'done', text: 'Leave the stalls', run: (s: GameState) => after(s, poolOf(s), 0) },
  ],
});
/** What you have been told each thing for sale is (update 041): a seller may lie; an appraiser does not. */
const told = (s: GameState): Record<string, { grade: string; by: string; true: boolean }> => ((s.knowledge as any).itemTold ||= {});
const APPRAISERS = ['blackmarsh', 'heng', 'jiulu', 'xuanqiong', 'isles', 'luoyan'];
/** Put something on, or take it off (from the Inventory window). No time passes; not in the middle of a fight. */
export function wearItem(state: GameState, id: string): GameState {
  const s = clone(state); if (s.combat || s.dead) throw new Error('Not now');
  withAction(`gear:wear:${id}#${s.actions}`, () => { if (!equip(s, id)) throw new Error('You do not have that'); const w = whyNot(s, GEAR[id]); say(s, plain(s, `You put on ${GEAR[id].name}.${w === 'needs qi' ? ' It does nothing for you yet: it answers only to qi.' : w ? ' It hangs on you like a borrowed coat. Your base is too shallow for it to answer you.' : ''}`), 'sys'); });
  return s;
}
export function takeOff(state: GameState, slot: Slot): GameState {
  const s = clone(state); if (s.combat || s.dead) throw new Error('Not now');
  const id = s.char.gear?.[slot];
  withAction(`gear:off:${slot}#${s.actions}`, () => { if (!unequip(s, slot)) throw new Error('Nothing there'); say(s, `You take off ${GEAR[id!].name}, and put it in your bag.`, 'sys'); });
  return s;
}

/** Leave one of something behind, from the Inventory window (free; not in a fight). */
export function dropItem(state: GameState, key: string): GameState {
  const s = clone(state); if (s.combat || s.dead) throw new Error('Not now');
  const e = bagOf(s).find(x => x.key === key); if (!e || e.fixed) throw new Error('You cannot put that down');
  withAction(`bag:drop:${key}#${s.actions}`, () => { takeOut(s, key, 1); say(s, `You leave ${e.n > 1 ? 'one of the ' : ''}${e.name} behind.`, 'sys'); });
  return s;
}
