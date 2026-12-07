// PETS (update 035). Every companion belongs to a line with stages it can grow into, a hidden potential (how far
// it can ever go), an ability, a lifespan, health and a bond. Pets are hurt in fights and can die, and the dead
// stay dead. Ideas from the Er Gen novels (a swarm that devours and changes colour; a beast reforged by lightning
// whose horn decides its ceiling; a shadow holding a dead god's will), all ours in name and detail.
import type { GameState } from '../engine/state';
import { rand } from '../engine/rng';

export type PetLineId = 'hawk' | 'weasel' | 'lizard' | 'cat' | 'fox' | 'whale' | 'drowned' | 'corpse' | 'puppet' | 'swarm' | 'stormhorn' | 'shadow';
export type Ability = 'scout' | 'thief' | 'shield' | 'hunter' | 'trick' | 'carry' | 'deep' | 'standin' | 'decoy' | 'devour' | 'lightning' | 'eatgrey';
export interface Stage { kind: string; img: string; years: number }   // years: how long a pet of this stage lives (0 = never ages)
export interface PetLine { id: PetLineId; stages: Stage[]; ability: Ability; abilityText: string[]; grows: string; potential: number[] }   // potential: weights for the highest stage it can reach
const L = (d: PetLine) => d;
export const PET_LINES: Record<PetLineId, PetLine> = Object.fromEntries([
  L({ id: 'hawk', ability: 'scout', grows: 'meat, and fights', potential: [35, 45, 20], abilityText: ['It flies ahead: you see danger sooner and run faster.', 'It flies ahead: you see danger sooner and run faster.', 'It sees everything for a hundred li. Nothing reaches you unseen.'],
    stages: [{ kind: 'grey-winged hawk', img: 'pet-hawk-1', years: 20 }, { kind: 'wind-cutter hawk', img: 'pet-hawk-2', years: 90 }, { kind: 'sky-splitting roc', img: 'pet-hawk-3', years: 600 }] }),
  L({ id: 'weasel', ability: 'thief', grows: 'meat, and fights', potential: [40, 45, 15], abilityText: ['After a fight it finds what the dead were hiding.', 'After a fight it finds what the dead were hiding.', 'Nothing hidden stays hidden from it.'],
    stages: [{ kind: 'ash weasel', img: 'pet-weasel-1', years: 12 }, { kind: 'soot marten', img: 'pet-weasel-2', years: 80 }, { kind: 'ember marten', img: 'pet-weasel-3', years: 500 }] }),
  L({ id: 'lizard', ability: 'shield', grows: 'meat, and fights', potential: [35, 45, 20], abilityText: ['It puts its back between you and the blow.', 'Its scales turn blades.', 'A mountain walks beside you.'],
    stages: [{ kind: 'stone-backed lizard', img: 'pet-lizard-1', years: 30 }, { kind: 'iron-scaled lizard', img: 'pet-lizard-2', years: 150 }, { kind: 'mountain-backed drake', img: 'pet-lizard-3', years: 1000 }] }),
  L({ id: 'cat', ability: 'hunter', grows: 'meat, and fights', potential: [35, 45, 20], abilityText: ['It goes for the throat.', 'It is behind them before they turn.', 'The passes go silent when it hunts.'],
    stages: [{ kind: 'pale mountain cat', img: 'pet-cat-1', years: 15 }, { kind: 'ghost-step lynx', img: 'pet-cat-2', years: 90 }, { kind: 'white tiger of the passes', img: 'pet-cat-3', years: 700 }] }),
  L({ id: 'fox', ability: 'trick', grows: 'meat, and fights', potential: [30, 45, 25], abilityText: ['When a fight goes wrong, it leads you out by ways no one else sees.', 'When a fight goes wrong, it leads you out by ways no one else sees.', 'Nine tails, nine ways out of anything.'],
    stages: [{ kind: 'spirit fox', img: 'pet-fox-1', years: 18 }, { kind: 'silver spirit fox', img: 'pet-fox-2', years: 120 }, { kind: 'nine-tailed fox', img: 'pet-fox-3', years: 1500 }] }),
  L({ id: 'whale', ability: 'carry', grows: 'time in the high air', potential: [20, 50, 30], abilityText: ['It carries what you cannot.', 'It carries a house on its back.', 'It carries a town.'],
    stages: [{ kind: 'cloud-whale calf', img: 'pet-whale-1', years: 400 }, { kind: 'cloud-whale', img: 'pet-whale-2', years: 2000 }, { kind: 'sky-whale elder', img: 'pet-whale-3', years: 10000 }] }),
  L({ id: 'drowned', ability: 'deep', grows: 'the sea', potential: [40, 60], abilityText: ['In the sea, it is very strong.', 'The sea itself seems to listen to it.'],
    stages: [{ kind: 'drowned child', img: 'pet-drowned-1', years: 0 }, { kind: 'tide-walker', img: 'pet-drowned-2', years: 0 }] }),
  L({ id: 'corpse', ability: 'standin', grows: 'refining, and stones', potential: [15, 40, 30, 15], abilityText: ['It stands in front of you and takes it.', 'It stands in front of you and takes it.', 'Bronze does not bleed.', 'Silver does not bleed, or tire, or stop.'],
    stages: [{ kind: 'refined corpse', img: 'pet-corpse-1', years: 0 }, { kind: 'iron corpse', img: 'pet-corpse-2', years: 0 }, { kind: 'bronze corpse', img: 'pet-corpse-3', years: 0 }, { kind: 'silver corpse', img: 'pet-corpse-4', years: 0 }] }),
  L({ id: 'puppet', ability: 'decoy', grows: 'mending, and new thread', potential: [40, 60], abilityText: ['It draws the blow to itself.', 'It draws the blow to itself, and gives one back.'],
    stages: [{ kind: 'puppet on silk threads', img: 'pet-puppet-1', years: 0 }, { kind: 'war puppet', img: 'pet-puppet-2', years: 0 }] }),
  L({ id: 'swarm', ability: 'devour', grows: 'beast cores, devoured', potential: [20, 40, 30, 10], abilityText: ['It eats what you fight, from the inside.', 'It eats what you fight, from the inside.', 'Whole beasts vanish into it.', 'Its presence alone presses on the soul. Things weaken just being near it.'],
    stages: [{ kind: 'grey ash-moth swarm', img: 'pet-swarm-1', years: 50 }, { kind: 'red ash-moth swarm', img: 'pet-swarm-2', years: 300 }, { kind: 'violet moth swarm', img: 'pet-swarm-3', years: 1500 }, { kind: 'golden moth queen', img: 'pet-swarm-4', years: 10000 }] }),
  L({ id: 'stormhorn', ability: 'lightning', grows: 'lightning, in the Thundering Mountains', potential: [60, 32, 8], abilityText: ['Every strike carries lightning.', 'Every strike carries lightning, and stuns.', 'Heaven\'s own lightning answers it.'],
    stages: [{ kind: 'bronze-horned storm beast', img: 'pet-storm-1', years: 300 }, { kind: 'silver-horned storm beast', img: 'pet-storm-2', years: 1500 }, { kind: 'golden-horned storm beast', img: 'pet-storm-3', years: 5000 }] }),
  L({ id: 'shadow', ability: 'eatgrey', grows: 'the grey in you', potential: [20, 40, 40], abilityText: ['It eats the grey in you.', 'It eats the grey in you, and is hungry for more.', 'It eats the grey, and thinks, and wants.'],
    stages: [{ kind: 'a shadow that is not yours', img: 'pet-shadow-1', years: 0 }, { kind: 'a hungry shadow', img: 'pet-shadow-2', years: 0 }, { kind: 'a shadow with a will', img: 'pet-shadow-3', years: 0 }] }),
].map(l => [l.id, l])) as Record<PetLineId, PetLine>;
/** Old companions (from before this update) by what they were called. */
const BY_KIND: Record<string, PetLineId> = { 'grey-winged hawk': 'hawk', 'ash weasel': 'weasel', 'stone-backed lizard': 'lizard', 'pale mountain cat': 'cat', 'spirit fox': 'fox', 'cloud-whale calf': 'whale', 'drowned child': 'drowned', 'refined corpse': 'corpse', 'puppet on silk threads': 'puppet' };
export type Pet = NonNullable<GameState['char']['beast']>;
const MULT = [1, 2.2, 5, 11];
export const XP_NEED = [60, 180, 400];

/** The companion, brought up to date (old saves get a line, a potential, health and a bond). */
export function petOf(s: GameState): Pet | null {
  const b = s.char.beast; if (!b) return null;
  if (!b.line) {
    b.line = BY_KIND[b.kind] || 'cat'; const ln = PET_LINES[b.line as PetLineId];
    // decided from the pet itself, not the world's dice: this can first run while the screen is drawn
    b.stage = Math.max(0, ln.stages.findIndex(x => x.kind === b.kind)); b.potential = Math.max(b.stage, fixedPotential(`${b.name}:${b.bornT}`, ln));
    b.base = b.power; b.xp = 0; b.bond = 60; b.maxHp = Math.round(b.power * 1.2); b.hp = b.maxHp; b.fedT = s.t;
  }
  return b;
}
export const lineOf = (b: Pet) => PET_LINES[(b.line || 'cat') as PetLineId];
export const stageOf = (b: Pet) => lineOf(b).stages[b.stage || 0];
function fixedPotential(key: string, ln: PetLine) {
  const h = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11), w = ln.potential, tot = w.reduce((a, b) => a + b, 0);
  let r = (h % 1000) / 1000 * tot;
  for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return i; }
  return w.length - 1;
}
function rollPotential(s: GameState, ln: PetLine) {
  const w = ln.potential, luck = (s.char.stats.luck - 50) / 200, tot = w.reduce((a, b) => a + b, 0);
  let r = Math.max(0, Math.min(0.999, rand(s) + luck)) * tot;
  for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return i; }
  return w.length - 1;
}
/** A new companion. */
export function newPet(s: GameState, line: PetLineId, name: string, base: number, stage = 0, potential?: number): Pet {
  const ln = PET_LINES[line], st = ln.stages[stage];
  const p: Pet = { name, kind: st.kind, power: Math.round(base * MULT[stage]), bornT: s.t, line, stage, potential: Math.max(stage, potential ?? rollPotential(s, ln)), base, xp: 0, bond: 70, fedT: s.t } as Pet;
  p.maxHp = Math.round(p.power * 1.2); p.hp = p.maxHp;
  s.char.beast = p; return p;
}
/** Up to six companions in all; one walks with you (update 043). */
export const MAX_PETS = 6;
export const othersOf = (s: GameState) => (s.char.pets ||= []);
export const roomForPet = (s: GameState) => (s.char.beast ? 1 : 0) + othersOf(s).length < MAX_PETS;
/** Called after every action: if a new companion took the old one's place, the old one joins the others. */
export function keepOthers(before: GameState, s: GameState) {
  const a = before.char.beast, b = s.char.beast;
  if (!a || !b || (a.name === b.name && a.bornT === b.bornT)) return false;
  if (othersOf(s).some(p => p.name === a.name && p.bornT === a.bornT)) return false;
  othersOf(s).push(a);
  return true;
}
/** Call one of the others to walk with you; the one with you goes to wait. */
export function swapPet(s: GameState, i: number) {
  const o = othersOf(s), p = o[i]; if (!p) return false;
  o.splice(i, 1); if (s.char.beast) o.push(s.char.beast); s.char.beast = p; petOf(s); return true;
}
export const hasAbility = (s: GameState, a: Ability) => { const b = petOf(s); return !!b && lineOf(b).ability === a; };
/** Room it carries in the bag (the whale). */
export const petCarry = (s: GameState) => { const b = s.char.beast; return b && (b.line === 'whale' || BY_KIND[b.kind] === 'whale') ? [8, 16, 30][b.stage || 0] : 0; };
/** Experience: when there is enough, and the potential allows, it grows. Returns the new stage kind, or ''. */
export function petGrow(s: GameState, xp: number): string {
  const b = petOf(s); if (!b) return '';
  b.xp = (b.xp || 0) + xp;
  const st = b.stage || 0;
  if (st >= (b.potential || 0) || st >= lineOf(b).stages.length - 1 || b.xp < XP_NEED[st]) return '';
  b.xp -= XP_NEED[st]; b.stage = st + 1;
  const ns = lineOf(b).stages[b.stage];
  b.kind = ns.kind; b.power = Math.round((b.base || b.power) * MULT[b.stage]); b.maxHp = Math.round(b.power * 1.2); b.hp = b.maxHp;
  return ns.kind;
}
/** Has it gone as far as it ever will? (Only shown once it has stopped growing.) */
export const atCeiling = (b: Pet) => (b.stage || 0) >= (b.potential || 0) && (b.xp || 0) >= XP_NEED[b.stage || 0];
export const petAge = (s: GameState, b: Pet) => Math.floor((s.t - b.bornT) / 12);
