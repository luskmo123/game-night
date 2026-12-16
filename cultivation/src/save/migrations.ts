// Every save carries a schema version; old saves are upgraded here, never silently broken (CLAUDE.md §3).
import { SCHEMA, emptyKnowledge, type GameState } from '../engine/state';

type Migration = (s: any) => any;
// MIGRATIONS[n] upgrades a save from schema n to n + 1.
const MIGRATIONS: Record<number, Migration> = {
  // 1 → 2: the knowledge store, NPC knowledge, the world state and sect membership.
  1: s => {
    s.knowledge = s.knowledge && typeof s.knowledge === 'object' ? { records: {}, knownTerms: [], mysteries: [], log: [], ...s.knowledge } : emptyKnowledge();
    for (const n of Object.values(s.npcs || {}) as any[]) { n.knows = n.knows || {}; n.met = n.met ?? true; n.place = n.place || s.location || 'village'; }
    s.world = s.world || { testT: s.t, testHeld: true, villageBurned: false, events: [] };
    s.sect = s.sect ?? (s.flags?.joinedSect ? { id: s.flags.joinedSect, rank: s.flags.rank || 'servant', contribution: 0, joinedT: s.t, debt: 0 } : null);
    s.flags = s.flags || {};
    s.flags.birthT = s.flags.birthT ?? s.t - (s.char?.ageMonths || 0);
    if (s.char) { s.char.toxicity ??= 0; s.char.stones ??= 0; s.char.manual ??= null; s.char.rootTested ??= !!s.char.rootsKnown; delete s.char.rootsKnown; }
    // the old Phase-1 "end of the written road" stop no longer exists: put the life back where it stands
    if (s.scene?.id === 'chapter.end') s.scene = { id: s.sect ? `sect.${s.sect.id}` : 'village' };
    if (s.sect && !s.location?.match(/coldpine|crimson|hollowbell|blacksilk/)) s.location = s.sect.id;
    s.schema = 2;
    return s;
  },
  // 2 → 3: walls and insight, meridian damage, pills carried, fights in progress.
  2: s => {
    if (s.char) { s.char.cracks ??= 0; s.char.meridians ??= 0; s.char.pills ??= {}; }
    s.combat ??= null;
    s.schema = 3;
    return s;
  },
  // 3 → 4: taint, life fires, arts, the Sunken Ancestor Ruins schedule.
  3: s => {
    if (s.char) { s.char.taint ??= 0; s.char.fires ??= 0; s.char.arts ??= []; s.char.scrolls ??= []; s.char.studying ??= null; }
    if (s.world) { s.world.ruinsT ??= (s.flags?.birthT ?? 0) + 12 * 20; s.world.ruinsUntil ??= 0; }
    s.schema = 4;
    return s;
  },
  // 4 → 5: the AI narrator's text cache (cosmetic).
  4: s => { s.textCache ??= {}; s.schema = 5; return s; },
  // 5 → 6: the Eye, people who remember you, Cold Pine peaks, talismans, spirit beasts, Golden Core.
  5: s => {
    if (s.world) s.world.eye ??= null;
    s.enemies ??= [];
    if (s.char) { s.char.talismans ??= {}; s.char.beast ??= null; s.char.core ??= 0; }
    s.schema = 6; return s;
  },
  // 6 → 7: portraits belong to people (not ids), the dead you have heard about, people who keep cultivating.
  6: s => {
    const faces = ['lu', 'fan', 'elder', 'guo', 'ding', 'bao', 'yan', 'tielan', 'mao', 'kong', 'wu', 'shu', 'gu', 'nine', 'linque', 'boxer', 'teacher', 'rival', 'flea'];
    for (const n of Object.values(s.npcs || {}) as any[]) { if (faces.includes(n.id)) n.face ??= `npc-${n.id}`; if (!n.alive) n.heard ??= true; }
    s.schema = 7; return s;
  },
  // 7 → 8: careers.
  // 8 → 9: the bag. Old lives get a container big enough for what they already carry.
  // 9 → 10: equipment. A flying sword from Chiyuan becomes a real item, worn.
  9: s => { if (s.char) { s.char.gear ??= {}; s.char.kit ??= []; if (s.flags?.flyingSword && !s.char.gear.weapon) s.char.gear.weapon = 'flyingSword'; } s.schema = 10; return s; },
  8: s => { if (s.char) s.char.container ??= ['qi', 'foundation', 'core'].includes(s.char.realm) ? 'pouch' : 'pack'; s.schema = 9; return s; },
  7: s => { s.careers ??= {}; if (s.flags?.examPassed) s.careers.official ??= { rank: 0, xp: 0, since: s.t }; s.schema = 8; return s; },
  // 10 → 11: lives belong to souls (update 056). Dao Seeker (undo a death) and the old Reincarnation become Regression.
  10: s => { if (s.mode === 'seeker' || s.mode === 'reincarnation') s.mode = 'regression'; s.schema = 11; return s; },
};

export function migrate(raw: any): GameState {
  if (!raw || typeof raw !== 'object' || typeof raw.schema !== 'number' || !raw.char) throw new Error('This is not a Withered Bones save.');
  if (raw.schema > SCHEMA) throw new Error(`This save comes from a newer version of the game (schema ${raw.schema}).`);
  let s = raw;
  while (s.schema < SCHEMA) {
    const m = MIGRATIONS[s.schema];
    if (!m) throw new Error(`No way to upgrade a save from schema ${s.schema}.`);
    s = m(s);
  }
  return s as GameState;
}
