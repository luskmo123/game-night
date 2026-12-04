// The whole realm ladder (World Bible §3). Phase 1 only implements "mortal";
// the rest is data so later phases can switch it on without touching the engine.

export interface Realm { id: string; name: string; step: number; stages: string[]; lifespan: number; note: string }

const EMLP = ['Early', 'Mid', 'Late', 'Peak'];
const layers = (n: number) => Array.from({ length: n }, (_, i) => `Layer ${i + 1}`);

export const REALMS: Realm[] = [
  { id: 'mortal', name: 'Mortal', step: 0, stages: [''], lifespan: 65, note: 'Flesh and bone. The world does not notice you.' },
  { id: 'qi', name: 'Qi Refining', step: 1, stages: layers(15), lifespan: 120, note: 'Layers 13–15 are rare.' },
  { id: 'foundation', name: 'Foundation Establishment', step: 1, stages: EMLP, lifespan: 250, note: 'Graded by life fires, 1–5 (set by the Qi Refining layer reached, pills, luck).' },
  { id: 'core', name: 'Golden Core', step: 1, stages: EMLP, lifespan: 500, note: 'Core grade 1–9.' },
  { id: 'nascent', name: 'Nascent Soul', step: 1, stages: EMLP, lifespan: 1000, note: 'The soul can leave the body.' },
  { id: 'soulForging', name: 'Soul Forging', step: 1, stages: EMLP, lifespan: 2000, note: 'One avatar.' },
  { id: 'soulTransformation', name: 'Soul Transformation', step: 1, stages: EMLP, lifespan: 4000, note: 'First touch of Dao.' },
  { id: 'ascendant', name: 'Ascendant', step: 1, stages: EMLP, lifespan: 6000, note: 'Searching for an Ascension Opportunity.' },
  { id: 'hollowYin', name: 'Hollow Yin', step: 2, stages: EMLP, lifespan: 10000, note: 'Gather Yin Origin.' },
  { id: 'solidYang', name: 'Solid Yang', step: 2, stages: EMLP, lifespan: 15000, note: 'Yang Origin, usually stolen.' },
  { id: 'daoGlimpse', name: 'Dao Glimpse', step: 2, stages: EMLP, lifespan: 20000, note: 'One Dao Origin.' },
  { id: 'daoCleansing', name: 'Dao Cleansing', step: 2, stages: EMLP, lifespan: 30000, note: 'Refine away what the Dao rejects.' },
  { id: 'daoShattering', name: 'Dao Shattering', step: 2, stages: EMLP, lifespan: 50000, note: 'Shatter your Dao and rebuild it.' },
  { id: 'spiritVoid', name: 'Spirit Void', step: 3, stages: EMLP, lifespan: 100000, note: "Slipping out of the Skywarden's laws." },
  { id: 'profoundVoid', name: 'Profound Void', step: 3, stages: EMLP, lifespan: 200000, note: 'You sense the edges of the seal.' },
  { id: 'voidTribulation', name: 'Void Tribulation', step: 3, stages: EMLP, lifespan: 500000, note: 'Tribulations become hunts.' },
  { id: 'heavenTreading', name: 'Heaven-Treading', step: 4, stages: layers(9).map(x => x.replace('Layer', 'Stone')), lifespan: Infinity, note: 'Nine stones. No one living has crossed.' },
];
export const realmById = (id: string) => REALMS.find(r => r.id === id)!;
export function realmText(id: string, stage: number) {
  const r = realmById(id);
  return r.stages[stage] ? `${r.name}, ${r.stages[stage]}` : r.name;
}
