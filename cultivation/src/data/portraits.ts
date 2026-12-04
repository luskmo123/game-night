// Named people who have a portrait (public/img/npc-<id>.webp). Shown the first time you meet them, and in People.
export const PORTRAITS = new Set(['lu', 'fan', 'elder', 'guo', 'ding', 'bao', 'yan', 'tielan', 'mao', 'kong', 'wu', 'shu', 'gu', 'nine', 'linque', 'boxer', 'teacher', 'rival', 'flea']);
export const portraitOf = (id: string) => (PORTRAITS.has(id) ? `npc-${id}` : null);
