// Named people who have a portrait (public/img/npc-<id>.webp). The face belongs to the PERSON (npc.face),
// so a successor who takes the same post does not wear the dead one's face.
export const PORTRAITS = new Set(['lu', 'fan', 'elder', 'guo', 'ding', 'bao', 'yan', 'tielan', 'mao', 'kong', 'wu', 'shu', 'gu', 'nine', 'linque', 'boxer', 'teacher', 'rival', 'flea']);
export const faceFor = (id: string) => (PORTRAITS.has(id) ? `npc-${id}` : undefined);
/** Named cultivators keep climbing while you live: [layer at first meeting, layers per year]. */
export const CLIMBERS: Record<string, [number, number]> = {
  rival: [4, 0.6], tielan: [2, 0.5], linque: [3, 0.3], guo: [5, 0.25], lu: [9, 0.05], ding: [1, 0.2], shu: [0, 0],
};
