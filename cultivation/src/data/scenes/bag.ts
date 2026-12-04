// The bag (update 018): carrying has a limit. When something will not fit, something stays behind.
// Better containers are bought (a pack in any town; a storage pouch where cultivators trade; a ring, rarely),
// taken from the dead, or, once, a grey pouch you carried for years opens the day you have qi.
import { defineScene, goto, coins, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { bagOf, overfull, slotsUsed, containerOf, takeOut, unitsPerSlot, CONTAINERS } from '../items';
import { stonesWord } from './foundation';
import { after } from './flow';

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
const dropChoices = (s: GameState, done: (s: GameState) => void): ChoiceDef[] => bagOf(s).map(e => ({
  id: `drop:${e.key}`, style: 'withdraw' as const, text: `Leave ${e.n > 1 ? `${Math.min(e.n, unitsPerSlot(e.key))} of the ` : ''}${e.name} behind`, hint: e.note || undefined,
  run: (s: GameState) => { takeOut(s, e.key, unitsPerSlot(e.key)); say(s, `You leave the ${e.name} behind. You do not look back at it, much.`); done(s); },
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
  { id: 'sort', style: 'plain', text: 'Go through your bag', show: s => bagOf(s).length > 0, run: s => goto(s, 'bag.sort') },
];
