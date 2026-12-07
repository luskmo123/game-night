// PET ACTIONS AND THE PET'S OWN LIFE (update 035). See data/pets.ts for the lines.
import { roomForPet } from '../pets';
import { type ChoiceDef, check, stat } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pass } from '../../engine/time';
import { rand } from '../../engine/rng';
import { addTaint } from '../../engine/cultivation';
import { DENSITY } from '../../engine/cultivation';
import { petOf, lineOf, stageOf, petGrow, newPet, petAge, PET_LINES } from '../pets';
import { after } from './flow';
import { clone } from '../../engine/state';
import { withAction } from '../../engine/knowledge';
import { swapPet, othersOf } from '../pets';

/** From the Inventory window: one of the others walks with you now (update 043). Not in a fight. */
export function callPet(state: GameState, i: number): GameState {
  const s = clone(state); if (s.combat || s.dead) throw new Error('Not now');
  const p = othersOf(s)[i]; if (!p) throw new Error('Nobody there');
  const was = s.char.beast?.name;
  withAction(`pet:call:${i}#${s.actions}`, () => { swapPet(s, i); say(s, `${p.name} comes to walk with you.${was ? ` ${was} goes to wait with the others.` : ''}`, 'sys'); });
  return s;
}

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const grew = (s: GameState, kind: string) => {
  if (!kind) return;
  const b = s.char.beast!;
  say(s, `${b.name} goes still for three days, and does not eat, and you sit up with it. On the fourth morning it stands, and it is not what it was. A ${kind}.`, 'warm');
  chronicle(s, `${b.name} grew into a ${kind}.`);
  if (b.line === 'shadow') rebel(s);
};
/** The shadow, each time it grows, tries to take you. A violet stone holds it down. */
function rebel(s: GameState) {
  const b = s.char.beast!;
  if (s.flags.violetStone) { say(s, `In the night your shadow stands up off the wall and reaches for you. The violet stone in your hand goes cold, and it lies down again, sullen.`); return; }
  s.char.health = Math.max(1, Math.round(s.char.health * 0.6)); b.bond = (b.bond || 50) - 30;
  say(s, `In the night your shadow stands up off the wall and puts its hands round your throat. It takes until dawn to make it lie down again. It is learning.`, 'death');
}

/** Once a month, inside the tick: heal, age, hunger, and whatever the line feeds on by itself. */
export function petMonth(s: GameState) {
  const b = petOf(s); if (!b) return;
  const ln = lineOf(b), st = stageOf(b);
  b.hp = Math.min(b.maxHp || 1, (b.hp || 0) + Math.ceil((b.maxHp || 1) * 0.1));
  // age: some never age; the rest die when their years run out
  if (st.years && petAge(s, b) >= st.years) { petDies(s, `${b.name} is old, and one morning does not wake. It was ${petAge(s, b)}.`, 'old age'); return; }
  // hunger and neglect
  if (!['corpse', 'puppet', 'shadow', 'drowned'].includes(ln.id) && s.t - (b.fedT ?? s.t) > 12) b.bond = (b.bond ?? 60) - 1;
  // what it grows on by itself
  let xp = 0;
  if (ln.id === 'whale' && (DENSITY[s.location] ?? 0.25) >= 1.2) xp += 2;
  if (ln.id === 'drowned' && ['wuya', 'isles'].includes(s.location)) xp += 2;
  if (ln.id === 'shadow' && s.char.taint > 0) { const eaten = Math.min(s.char.taint, 0.6); s.char.taint -= eaten; xp += eaten * 3; }
  if (xp) grew(s, petGrow(s, xp));
  // a bond worn to nothing: it goes
  if ((b.bond ?? 60) <= 0 && s.char.beast) {
    if (ln.id === 'shadow') { addTaint(s, 20); s.char.health = Math.max(1, Math.round(s.char.health * 0.7)); say(s, `${b.name} leaves you, and takes a piece of you with it, and gives you back all the grey it ever ate.`, 'death'); }
    else say(s, `One morning ${b.name} is gone. You were not good to it. It found somewhere better.`, 'death');
    chronicle(s, `${b.name} left me.`); s.char.beast = null;
  }
}
/** It dies. The dead stay dead. */
export function petDies(s: GameState, line: string, cause: string) {
  const b = s.char.beast; if (!b) return;
  say(s, line, 'death'); chronicle(s, `${b.name}, my ${b.kind}, died (${cause}).`);
  (s.flags.petGraves ||= []).push({ name: b.name, kind: b.kind, t: s.t, cause });
  s.char.beast = null;
}

export const petActions: ChoiceDef[] = [
  { id: 'feed', style: 'bargain', text: s => `Feed ${s.char.beast?.name} (${s.char.stones >= 3 ? `3 stones' worth of beast-meat` : '15 copper of market meat'})`,
    show: s => !!s.char.beast && !['corpse', 'puppet', 'shadow', 'drowned', 'swarm'].includes(petOf(s)!.line || ''),
    req: s => s.char.stones < 3 && s.char.coins < 15 ? 'Requires: 3 stones or 15 copper' : null,
    run: s => {
      const b = petOf(s)!, rich = s.char.stones >= 3;
      if (rich) s.char.stones -= 3; else s.char.coins -= 15;
      b.fedT = s.t; b.bond = Math.min(100, (b.bond ?? 60) + 5);
      say(s, `${b.name} eats, and grows, and looks at you afterwards as if measuring what you would taste like.`);
      pass(s, 1); if (s.dead) return; grew(s, petGrow(s, rich ? 12 : 5)); after(s, poolOf(s), 0.2);
    } },
  { id: 'feedCores', style: 'bargain', text: s => `Let ${s.char.beast?.name} devour a beast core`,
    show: s => petOf(s)?.line === 'swarm' && (s.flags.beastCores || 0) > 0,
    run: s => {
      const b = petOf(s)!; s.flags.beastCores -= 1; b.fedT = s.t; b.bond = Math.min(100, (b.bond ?? 60) + 3);
      say(s, `The swarm settles on the core. When it lifts again there is nothing left, not even dust, and the swarm is louder.`);
      grew(s, petGrow(s, 30)); after(s, poolOf(s), 0);
    } },
  { id: 'mendPet', style: 'bargain', text: s => `Mend ${s.char.beast?.name} (3 stones)`,
    show: s => ['puppet', 'corpse'].includes(petOf(s)?.line || '') && (s.char.beast!.hp || 0) < (s.char.beast!.maxHp || 0),
    req: s => s.char.stones < 3 ? 'Requires: 3' : null,
    run: s => { const b = petOf(s)!; s.char.stones -= 3; b.hp = b.maxHp; grew(s, petGrow(s, 6)); say(s, `New thread, new nails. ${b.name} stands straighter.`); pass(s, 1); if (s.dead) return; after(s, poolOf(s), 0.1); } },
  // the Thundering Mountains: a beast reforged by lightning. The horn it comes back with decides how far it can go.
  { id: 'storm', style: 'force', text: s => petOf(s)?.line === 'stormhorn' ? `Lead ${s.char.beast?.name} up into the storm again (a season)` : `Lead ${s.char.beast?.name} up into the storm to be reforged (a season)`,
    show: s => s.location === 'thunder' && !!s.char.beast && !['corpse', 'puppet', 'shadow', 'whale', 'drowned', 'swarm'].includes(petOf(s)!.line || ''),
    hint: 'Most beasts that go up do not come down. The ones that do are something else.',
    run: s => {
      const b = petOf(s)!; pass(s, 3); if (s.dead) return;
      if (b.line === 'stormhorn') { b.hp = Math.max(1, (b.hp || 1) - Math.round((b.maxHp || 1) * 0.3)); grew(s, petGrow(s, 45)); say(s, `It comes down smoking, and prouder.`); after(s, poolOf(s), 0.1); return; }
      if (!check(s, stat(s, 'luck') + (b.bond ?? 60) / 2, 55)) { petDies(s, `The lightning finds ${b.name} on the third day. There is nothing to bury.`, 'the storm'); after(s, poolOf(s), 0.1); return; }
      const roll = rand(s), horn = roll < 0.08 ? 2 : roll < 0.4 ? 1 : 0;
      const old = b.name, base = Math.round((b.base || b.power) * 1.4);
      newPet(s, 'stormhorn', old, base, 0, horn);
      say(s, `${old} comes down off the mountain on the ninth day, and it is not ${old} any more, or not only. A horn has grown from its brow: ${['bronze', 'silver', 'gold'][horn]}.${horn === 2 ? ' The old storm-keepers come out of their huts to look at it, and do not say anything.' : horn === 1 ? ' Silver. Not gold. Still, silver.' : ''}`, 'warm');
      chronicle(s, `${old} was reforged by the storm, with a ${['bronze', 'silver', 'gold'][horn]} horn.`);
      after(s, poolOf(s), 0);
    } },
];
/** Where new lines come from (the old sources keep their own scenes). */
export const swarmJar: ChoiceDef = { id: 'mothjar', style: 'bargain', text: 'A sealed jar that hums, "from the Corpse Mountains, do not open indoors" (150 stones)',
  show: s => s.location === 'blackmarsh' && roomForPet(s) && (s.char.realm !== 'mortal'), req: s => s.char.stones < 150 ? 'Requires: 150' : null,
  run: s => { s.char.stones -= 150; newPet(s, 'swarm', pickName(s, ['Hum', 'the Grey', 'Many']), 40);
    say(s, 'You open it outdoors. A grey cloud of moths, each the size of a fingernail, pours out and settles on you, every one of them, and then goes back into the jar as if it lived there. It does now.', 'warm');
    chronicle(s, 'Bought a jar of ash-moths at the Black Marsh.'); after(s, poolOf(s), 0); } };
const pickName = (s: GameState, l: string[]) => l[Math.floor(rand(s) * l.length)];
/** After killing the grey thing in the Eye's country: sometimes something follows you home. */
export function shadowFollows(s: GameState) {
  if (s.char.beast || rand(s) > 0.4) return;
  newPet(s, 'shadow', 'the shadow', 70);
  say(s, 'Walking home, you notice your shadow is a little longer than it should be, and a little late. When you stop, it stops a moment after. It is hungry. It is not hungry for food.', 'death');
  chronicle(s, 'Something followed me home from the grey, in my shadow.');
}
export { PET_LINES };
