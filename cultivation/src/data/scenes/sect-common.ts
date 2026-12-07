// Shared pieces for sect life. Each sect has its own file with its own tone, people and dangers;
// only the plumbing lives here (joining, cultivating, deserting).
import { learnBody } from '../../engine/body';
import { goto, addNpc, meet, check, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState, type Sex } from '../../engine/state';
import { pass } from '../../engine/time';
import { breathActions } from './walls';
import { learnHere, knowsTerm } from '../../engine/knowledge';
import { MANUALS } from '../manuals';
import { after } from './flow';
import { GEAR, giveGear, equip } from '../gear';

/** Every sect's proper name, and the town you end up in if you leave it. */
export const SECT_NAME: Record<string, string> = {
  coldpine: 'Cold Pine Sect', crimson: 'Crimson Furnace Sect', hollowbell: 'Hollow Bell Temple', blacksilk: 'Black Silk Gate',
  sunhall: 'Burning Sun Hall', corpsecourt: 'Corpse Court', hengcourt: 'Heng Sword Court',
};
const OUTSIDE: Record<string, string> = { blacksilk: 'riverfork', sunhall: 'sunfall', corpsecourt: 'moling', hengcourt: 'heng' };
export function joinSect(s: GameState, id: string, rank: string, debt = 0) {
  s.sect = { id, rank, contribution: 0, joinedT: s.t, debt };
  s.location = id;
  chronicle(s, `Entered the ${SECT_NAME[id]} as a ${rank}.`);
  if (id === 'sunhall') learnBody(s, 'sunBody', 'The drill-sergeants do not ask about your root. They put an iron bar across your shoulders and point at the sun.');
  // the sect dresses you, and some of them arm you
  for (const g of ['sectRobe', ...(({ sunhall: ['sunSpear'], corpsecourt: ['boneBlade'] } as Record<string, string[]>)[id] || [])]) if (!(s.char.kit || []).includes(g) && !Object.values(s.char.gear || {}).includes(g)) { giveGear(s, g); if (!s.char.gear?.[GEAR[g].slot]) equip(s, g); }
}
/** Create a sect person (once), at that sect. */
export function person(s: GameState, id: string, name: string, sex: Sex, age: number, role: string, trait: string, lifespan: number, sect: string) {
  if (!s.npcs[id]) { const n = addNpc(s, role, sex, age, trait, false, name, id, sect); n.lifespan = lifespan; }
  return meet(s.npcs[id])!;
}
export const qiWord = (s: GameState) => (knowsTerm(s, 'qi') ? 'qi' : 'the cold');
export const rankOf = (s: GameState) => s.sect?.rank || '';

/** Sitting, closing the door for a year, and pushing against the wall (data/scenes/walls.ts). */
export const cultivateAction = (_id: string, flavor: string[]): ChoiceDef[] => breathActions(flavor);
export function giveManual(s: GameState, manual: string, how: string) {
  if (s.char.roots.kind === 'none' || s.char.manual) return;
  s.char.manual = manual;
  say(s, `${how} ${MANUALS[manual].desc}`);
  learnHere(s, 'world.cultivators', 'conversation', { npcId: `manual:${manual}` });
}
/** Running away: sects hunt deserters. */
export function desertAction(id: string, text: string): ChoiceDef {
  return {
    id: 'desert', text, style: 'withdraw', hint: 'Nobody leaves without permission.',
    run: s => {
      pass(s, 1); if (s.dead) return;
      // hidden check: wits and luck against the sect's patience
      if (!check(s, (s.char.martial + s.char.stats.sense + s.char.stats.luck) / 3, 58)) {
        say(s, 'You make it two days down the mountain. On the third morning a youth you have never seen is sitting on the path ahead of you, eating rice. He walks you back. He breaks two of your fingers on the way, politely, one for each day.');
        learnHere(s, 'danger.deserters', 'experience');
        s.char.health = Math.max(1, s.char.health - 10); s.char.injuredMonths = 3;
        goto(s, `sect.${id}`);
        return;
      }
      say(s, 'You go at night, carrying nothing that is theirs. Nobody stops you. That frightens you more than being stopped.');
      learnHere(s, 'danger.deserters', 'conversation', { npcId: 'deserter-rumour' });
      chronicle(s, `Ran away from the ${SECT_NAME[id]}.`);
      s.sect!.deserted = true; s.flags.deserter = id; s.sect = null;
      s.location = OUTSIDE[id] || (s.char.birthplace === 'Qingli County' ? 'county' : 'village');
      if (s.world.villageBurned && (s.location === 'village' || s.location === 'county')) s.location = 'riverfork';
      after(s, s.location === 'county' ? 'village' : s.location, 0.1);
    },
  };
}
