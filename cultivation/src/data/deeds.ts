// DEEDS OF THE SOUL (update 060; Momo: "make earning easier, and achievements you claim for Soul Remnant"). Each is done
// once per soul, ever, and then claimed on the soul's home. Life deeds are seen in the life being lived or just ended;
// soul deeds in the soul itself. A deed never asks for anything that cannot be done in play.
import type { GameState } from '../engine/state';
import { ageYears } from '../engine/state';
import { furthest, naturalEnd } from '../engine/reckoning';
import { FATES, FATE } from './fates';
import { ATLAS } from './atlas';

export interface DeedCtx { life?: GameState; lives: number; collection: Record<string, number> }
export interface DeedDef { id: string; name: string; says: string; reward: number; group: 'path' | 'people' | 'world' | 'end' | 'soul'; done: (c: DeedCtx) => boolean }
const L = (f: (s: GameState) => boolean) => (c: DeedCtx) => !!c.life && f(c.life);
const steps = ['qi13', 'qi49', 'qi1015', 'foundation', 'core', 'soul', 'forging'];
const atLeast = (s: GameState, step: string) => steps.indexOf(furthest(s)) >= steps.indexOf(step);
const met = (s: GameState) => Object.values(s.npcs).filter(n => n.met);
const bond = (s: GameState, b: string) => met(s).some(n => ((n as any).bonds || []).includes(b));
const lands = (s: GameState) => new Set(Object.keys(s.flags.visits || {}).map(id => ATLAS[id]?.region).filter(Boolean)).size;
const owned = (c: DeedCtx) => FATES.filter(f => c.collection[f.id]).length;

export const DEEDS: DeedDef[] = [
  // the path
  { id: 'first-wall', group: 'path', name: 'The First Wall', says: 'Break your first wall.', reward: 20, done: L(s => s.char.realm !== 'mortal') },
  { id: 'middle-walls', group: 'path', name: 'Past the Middle Walls', says: 'Reach the fourth layer.', reward: 30, done: L(s => atLeast(s, 'qi49')) },
  { id: 'last-walls', group: 'path', name: 'The Last Walls', says: 'Reach the tenth layer.', reward: 50, done: L(s => atLeast(s, 'qi1015')) },
  { id: 'foundation', group: 'path', name: 'Foundation', says: 'Build a Foundation.', reward: 100, done: L(s => atLeast(s, 'foundation')) },
  { id: 'core', group: 'path', name: 'A Golden Core', says: 'Form a Golden Core.', reward: 300, done: L(s => atLeast(s, 'core')) },
  { id: 'lightning', group: 'path', name: "Under Heaven's Lightning", says: 'Survive a heavenly tribulation.', reward: 150, done: L(s => (s.char.core || 0) > 0) },
  { id: 'nascent', group: 'path', name: 'Born Where the Core Was', says: 'Reach Nascent Soul.', reward: 600, done: L(s => atLeast(s, 'soul')) },
  { id: 'art', group: 'path', name: 'An Art Mastered', says: 'Master an art.', reward: 25, done: L(s => s.char.arts.length >= 1) },
  { id: 'arts3', group: 'path', name: 'Three Arts', says: 'Master three arts in one life.', reward: 60, done: L(s => s.char.arts.length >= 3) },
  { id: 'body', group: 'path', name: 'Tempered', says: 'Temper the body past its first wall.', reward: 30, done: L(s => (s.char.body?.level || 0) >= 5) },
  { id: 'sect', group: 'path', name: 'A Sect', says: 'Join a sect.', reward: 20, done: L(s => !!s.sect || !!s.flags.deserter) },
  { id: 'inner', group: 'path', name: 'Inside the Gate', says: 'Become an inner disciple or higher.', reward: 40, done: L(s => /inner|core|elder|master|ancestor/i.test(s.sect?.rank || '')) },
  // people
  { id: 'people20', group: 'people', name: 'Twenty Faces', says: 'Know twenty people in one life.', reward: 15, done: L(s => met(s).length >= 20) },
  { id: 'master', group: 'people', name: 'A Master', says: 'Be taken as someone\'s disciple.', reward: 30, done: L(s => !!s.flags.master) },
  { id: 'sworn', group: 'people', name: 'Sworn', says: 'Swear an oath of brotherhood or sisterhood.', reward: 30, done: L(s => bond(s, 'sworn')) },
  { id: 'married', group: 'people', name: 'Married', says: 'Marry.', reward: 30, done: L(s => !!s.flags.married || met(s).some(n => n.role === 'spouse')) },
  { id: 'disciple', group: 'people', name: 'A Disciple of Your Own', says: 'Take a disciple.', reward: 40, done: L(s => bond(s, 'disciple')) },
  { id: 'beast', group: 'people', name: 'A Beast That Follows', says: 'Have a beast follow you.', reward: 25, done: L(s => !!s.char.beast) },
  // the world
  { id: 'places10', group: 'world', name: 'Ten Roads', says: 'Go to ten places in one life.', reward: 25, done: L(s => Object.keys(s.flags.visits || {}).length >= 10) },
  { id: 'abroad', group: 'world', name: 'Another Country', says: 'Walk in a land beyond the one you were born in.', reward: 40, done: L(s => lands(s) >= 2) },
  { id: 'know30', group: 'world', name: 'Thirty Things Known', says: 'Know thirty things for certain in one life.', reward: 30, done: L(s => Object.values(s.knowledge.records).filter(r => r.status === 'confirmed').length >= 30) },
  { id: 'purse', group: 'world', name: 'A Full Purse', says: 'Hold a thousand copper at once.', reward: 20, done: L(s => s.char.coins >= 1000) },
  { id: 'stones', group: 'world', name: 'Warm Stones', says: 'Hold a hundred spirit stones at once.', reward: 40, done: L(s => s.char.stones >= 100) },
  // the end of a life
  { id: 'sixty', group: 'end', name: 'Sixty Years', says: 'Live to sixty.', reward: 20, done: L(s => ageYears(s) >= 60) },
  { id: 'old-age', group: 'end', name: 'It Ran Its Course', says: 'Die of old age.', reward: 40, done: L(s => s.dead && naturalEnd(s)) },
  { id: 'hundred', group: 'end', name: 'A Hundred Years', says: 'Live to a hundred.', reward: 60, done: L(s => ageYears(s) >= 100) },
  // the soul
  { id: 'as-myself', group: 'soul', name: 'Myself, Again', says: 'Return as yourself.', reward: 20, done: L(s => !!s.flags.asBefore) },
  { id: 'carry3', group: 'soul', name: 'Three Things Kept', says: 'Carry three memories into a life.', reward: 30, done: L(s => (s.flags.heldN || 0) >= 3) },
  { id: 'lives3', group: 'soul', name: 'Three Lives', says: 'Live three lives.', reward: 30, done: c => c.lives >= 3 },
  { id: 'lives10', group: 'soul', name: 'Ten Lives', says: 'Live ten lives.', reward: 100, done: c => c.lives >= 10 },
  { id: 'heaven-fate', group: 'soul', name: 'A Fate of Heaven', says: 'Draw a Heaven-grade fate.', reward: 100, done: c => Object.keys(c.collection).some(id => FATE[id]?.rarity === 'heaven') },
  { id: 'collect25', group: 'soul', name: 'A Quarter of the Fates', says: 'Hold a quarter of all fates.', reward: 50, done: c => owned(c) >= Math.ceil(FATES.length * 0.25) },
  { id: 'collect50', group: 'soul', name: 'Half of the Fates', says: 'Hold half of all fates.', reward: 150, done: c => owned(c) >= Math.ceil(FATES.length * 0.5) },
  { id: 'collect100', group: 'soul', name: 'Every Fate', says: 'Hold every fate.', reward: 500, done: c => owned(c) >= FATES.length },
];
export const DEED = Object.fromEntries(DEEDS.map(d => [d.id, d])) as Record<string, DeedDef>;
export const DEED_GROUP: Record<DeedDef['group'], string> = { path: 'The path', people: 'People', world: 'The world', end: 'A life\'s end', soul: 'The soul' };
