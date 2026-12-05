// THE BAG (update 018). Everything the character carries, in one place, with a limit. Coins and stones live in
// the purse and take no room. Things are still stored where they always were (char.herbs, pills, talismans,
// scrolls, items, a few counters), so every scene that gives you something keeps working; this file is the
// view over them: what each thing is called, what it looks like, how much room it takes, and how to put it down.
import { gradeLine, herbRank, makerRank, SCHOOL_NAMES, type Quality, type Mark } from './grades';
import { petCarry } from './pets';
import type { GameState } from '../engine/state';
import { isConfirmed } from '../engine/knowledge';
import { PILLS } from './pills';
import { TALISMANS } from './talismans';
import { ARTS } from './arts';
import { GEAR, SLOT_NAME, works, plain } from './gear';

/** What you carry things in. A cultivator's pouch needs qi to open; a ring needs much more. */
export interface Container { rank?: number; id: string; name: string; slots: number; img: string; desc: string }
export const CONTAINERS: Record<string, Container> = {
  bundle: { id: 'bundle', rank: 0, name: 'a cloth bundle', slots: 6, img: 'item-bundle', desc: 'A square of cloth with the corners knotted. What does not fit in it, you carry in your hands, which is to say, not for long.' },
  pack: { id: 'pack', rank: 0, name: 'a traveller\'s pack', slots: 12, img: 'item-pack', desc: 'A bamboo frame and oiled cloth. Heavy, but it holds a life.' },
  pouch: { id: 'pouch', rank: 1, name: 'a storage pouch', slots: 24, img: 'item-pouch', desc: 'A small grey pouch that is much bigger inside than out. It opens only to qi, and only to yours.' },
  ring: { id: 'ring', rank: 2, name: 'a storage ring', slots: 48, img: 'item-ring', desc: 'A plain ring with a room inside it. People are killed for the room, not the ring.' },
};
export const containerOf = (s: GameState) => { const b = CONTAINERS[s.char.container || 'bundle'] || CONTAINERS.bundle, extra = petCarry(s); return extra ? { ...b, slots: b.slots + extra } : b; };

/** One line in the bag. `key` says where it lives, so it can be taken out again. */
export interface BagEntry { key: string; name: string; note: string; n: number; slots: number; img: string; desc: string; giftable: boolean; fixed?: boolean; grade?: string }   // grade: its place on the shared scale (data/grades.ts)   // fixed: cannot simply be put down

const HERB_IMG = (name: string) => /ginseng/.test(name) ? 'item-ginseng' : /moss/.test(name) ? 'item-moss' : /^grey/.test(name) ? 'item-greyherb' : /root|solomon|seal/.test(name) ? 'item-root' : /mushroom/.test(name) ? 'item-mushroom' : 'item-herb';
/** Things in char.items, by their text. `mark` means it is a mark on your body, not something you carry. */
const ITEM_INFO: { re: RegExp; img: string; desc: string; mark?: boolean }[] = [
  { re: /finger/i, img: '', desc: '', mark: true },
  { re: /letter/i, img: 'item-letter', desc: 'Folded small, and unfolded so many times the creases have gone soft.' },
  { re: /token/i, img: 'item-token', desc: 'Red lacquer, with a character you are not sure you should be carrying.' },
  { re: /feather/i, img: 'item-feather', desc: 'A crane feather whose edge glows like a coal. Warm, always.' },
  { re: /pouch that will not open/i, img: 'item-greypouch', desc: 'A small grey cloth pouch, tied with nothing, that will not open however you pull.' },
  { re: /stone with half a character/i, img: 'item-greystone', desc: 'A grey pebble with half of a character cut into it. You keep looking for the other half.' },
  { re: /map of the Ten Thousand/i, img: 'item-map', desc: 'Drawn by someone who never went. The worst places are marked with a little skull, and there are a great many skulls.' },
  { re: /arrow/i, img: 'item-arrow', desc: 'A hunter\'s arrow, fletched with grey goose feathers. Among hunters it means: you are one of us.' },
  { re: /better knife/i, img: 'item-knife', desc: 'The agency gives these to people it expects to keep. It is a very good knife.' },
  { re: /paper with a sun/i, img: 'item-pass', desc: 'A Sunfall pass, stamped with a falling sun. Patrols let you through. Qianyu people spit at it.' },
  { re: /black stone with one line/i, img: 'item-blackstone', desc: 'Warm, always. The line on it matches a line on a ring of stones in the Thundering Mountains. The Last Emperor said: not yet.' },
  { re: /forty years of notes/i, img: 'item-notes', desc: 'Forty years in a careful Qianyu hand. Which disciples are kind. Which pools are richest at night. On the last page: I hoped anyway.' },
  { re: /torn page/i, img: 'item-page', desc: 'A page of drawings: a person sitting, lines through their body, arrows.' },
  { re: /scrap of paper/i, img: 'item-scrap', desc: '"The sky looks back," in a child\'s hand.' },
  { re: /bracers/i, img: 'item-bracers', desc: 'Scarred old leather, shaped to someone else\'s arms. Yours now.' },
  { re: /classics|books/i, img: 'item-books', desc: 'The margins are full of drunken notes about the stars.' },
  { re: /notes/i, img: 'item-notes', desc: 'Years of someone else\'s failing, written down so you would not have to.' },
  { re: /broom/i, img: 'item-broom', desc: 'Worn to the shape of one pair of hands.' },
  { re: /cup/i, img: 'item-cup', desc: 'A plain cup. Thumb over the rim. Always.' },
  { re: /knife/i, img: 'item-knife', desc: 'A small, sharp, ugly knife. Somebody loved it.' },
];
const info = (text: string) => ITEM_INFO.find(i => i.re.test(text));
const stacks = (n: number, per: number) => Math.ceil(n / per);
const PILL_IMG: Record<string, string> = { vein: 'item-pill-vein', foundation: 'item-pill-foundation', purge: 'item-pill-purge' };
const TAL_IMG: Record<string, string> = { fire: 'item-tal-fire', shield: 'item-tal-shield', bell: 'item-tal-bell', escape: 'item-tal-escape', sound: 'item-tal-sound' };

/** Everything in the bag, in a stable order. */
export function bagOf(s: GameState): BagEntry[] {
  const c = s.char, out: BagEntry[] = [];
  c.herbs.forEach((h, i) => out.push({ key: `herb:${i}`, name: h.name, note: `${h.years} years`, n: 1, slots: 1, img: HERB_IMG(h.name), desc: h.years >= 100 ? 'Old. Older than anyone you know. People would kill for it.' : 'Dried, wrapped, smelling of the hills.', giftable: true }));
  for (const [id, n] of Object.entries(c.pills || {})) if (n > 0 && PILLS[id]) {
    const known = isConfirmed(s, PILLS[id].know) && (id !== 'foundation' || isConfirmed(s, 'cult.foundation'));   // the pill's name says the realm's word
    out.push({ key: `pill:${id}`, name: known ? PILLS[id].name : PILLS[id].unknown, note: '', n, slots: stacks(n, 10), img: PILL_IMG[id] || 'item-keepsake', desc: known ? PILLS[id].desc : 'You do not know what it does. You know it is worth something.', giftable: true });
  }
  for (const [id, n] of Object.entries(c.talismans || {})) if (n > 0 && TALISMANS[id]) out.push({ key: `tal:${id}`, name: TALISMANS[id].name, note: '', n, slots: stacks(n, 10), img: TAL_IMG[id] || 'item-keepsake', desc: TALISMANS[id].hint, giftable: true });
  c.scrolls.forEach((id, i) => ARTS[id] && out.push({ key: `scroll:${i}`, name: `Slip: ${ARTS[id].name}`, note: c.studying?.id === id ? 'practising' : 'unread', n: 1, slots: 1, img: 'item-slip', desc: ARTS[id].desc, giftable: c.studying?.id !== id }));
  c.items.forEach((t, i) => { const f = info(t); if (f?.mark) return; out.push({ key: `item:${i}`, name: t, note: '', n: 1, slots: 1, img: f?.img || 'item-keepsake', desc: f?.desc || 'You keep it. You are not always sure why.', giftable: true }); });
  (c.kit || []).forEach((id, i) => { const g = GEAR[id]; if (g) out.push({ key: `gear:${i}`, name: g.name, note: plain(s, `${SLOT_NAME[g.slot].toLowerCase()}${works(s, g) ? '' : ' · needs qi'}`), n: 1, slots: 1, img: g.img, desc: plain(s, g.desc), giftable: true }); });
  if ((s.flags.beastCores || 0) > 0) out.push({ key: 'cores', name: 'beast cores', note: '', n: s.flags.beastCores, slots: stacks(s.flags.beastCores, 5), img: 'item-core', desc: 'Pale and warm, the size of a fist. They sell in Wuya.', giftable: true });
  if ((s.flags.drownedPearls || 0) > 0) out.push({ key: 'pearls', name: 'pearls that glow in the dark', note: '', n: s.flags.drownedPearls, slots: stacks(s.flags.drownedPearls, 10), img: 'item-pearl', desc: 'From the Drowned. Cold, round, and faintly green at night.', giftable: true });
  if ((s.flags.bodies || 0) > 0) out.push({ key: 'bodies', name: 'bodies for the Court', note: 'in the cold room', n: s.flags.bodies, slots: 0, img: 'item-body', desc: 'Wrapped, labelled, waiting on a cold shelf under Mo Ling to be refined. They are very patient.', giftable: false, fixed: true });
  if (typeof s.flags.ruinsToken === 'number' && s.flags.ruinsToken >= 0) out.push({ key: 'ruinstoken', name: 'a bronze token with a number', note: s.flags.ruinsToken === s.flags.ruinsOpenings ? 'for the valley in the west' : 'the valley has closed', n: 1, slots: 0, img: 'item-bronzetoken', desc: 'One way into the ruins in the west, while the valley is open. A clerk wrote your name in a book with a great many crossed-out names.', giftable: false, fixed: true });
  if (s.flags.lifeLamp) out.push({ key: 'lamp', name: 'a dead general\'s life lamp', note: s.flags.lampSpent ? 'its fire is in you now' : 'burning', n: 1, slots: 0, img: 'item-lifelamp', desc: 'A small bronze lamp that has burned for three thousand years. Lamps like this pass on only when their owner dies. At Foundation it is worth two fires; inside a core, two more palaces.', giftable: false, fixed: true });
  if (s.flags.violetStone) out.push({ key: 'violet', name: 'a violet stone', note: 'cold, always', n: 1, slots: 0, img: 'item-violetstone', desc: 'Heavy for its size, and cold whatever the weather. Your shadow will not touch it. While you carry it, it cannot stand up.', giftable: false, fixed: true });
  if (s.flags.rentedVein) out.push({ key: 'veinkey', name: 'the key to a leased vein cave', note: '', n: 1, slots: 0, img: 'item-key', desc: 'An iron key on a string. The landlord keeps the other one. You have learned not to keep anything there you cannot carry.', giftable: false, fixed: true });
  if (s.flags.governor) out.push({ key: 'seal', name: 'the governor\'s jade seal', note: 'Qianyu Province', n: 1, slots: 0, img: 'item-seal', desc: 'Warm jade. The emperor kneels to it. Heng clerks stand behind your chair and correct your arithmetic.', giftable: false, fixed: true });
  if (typeof s.flags.beastEgg === 'number' && !s.char.beast) out.push({ key: 'egg', name: 'a grey egg', note: '', n: 1, slots: 1, img: 'item-egg', desc: 'Warm against your skin. Something in it is listening.', giftable: false });
  for (const e of out) e.grade = gradeFor(s, e.key);   // every line in the bag says what grade it is
  return out;
}
export const slotsUsed = (s: GameState) => bagOf(s).reduce((n, e) => n + e.slots, 0);
export const overfull = (s: GameState) => slotsUsed(s) > containerOf(s).slots;

/** Take n of an entry out of the bag (to leave behind, or to give away). Returns false if there was nothing. */
export function takeOut(s: GameState, key: string, n = 1): boolean {
  const c = s.char, [kind, id] = key.split(':');
  if (kind === 'herb') { const i = +id; if (!c.herbs[i]) return false; c.herbs.splice(i, 1); return true; }
  if (kind === 'pill') { if (!(c.pills[id] > 0)) return false; c.pills[id] = Math.max(0, c.pills[id] - n); return true; }
  if (kind === 'tal') { if (!(c.talismans[id] > 0)) return false; c.talismans[id] = Math.max(0, c.talismans[id] - n); return true; }
  if (kind === 'scroll') { const i = +id; if (!c.scrolls[i]) return false; c.scrolls.splice(i, 1); return true; }
  if (kind === 'item') { const i = +id; if (c.items[i] === undefined) return false; c.items.splice(i, 1); return true; }
  if (kind === 'cores') { if (!(s.flags.beastCores > 0)) return false; s.flags.beastCores = Math.max(0, s.flags.beastCores - n); return true; }
  if (kind === 'pearls') { if (!(s.flags.drownedPearls > 0)) return false; s.flags.drownedPearls = Math.max(0, s.flags.drownedPearls - n); return true; }
  if (kind === 'egg') { delete s.flags.beastEgg; return true; }
  if (kind === 'gear') { const i = +id; if (!c.kit?.[i]) return false; c.kit.splice(i, 1); return true; }
  return false;
}
/** How many units to put down to free one slot (a stack of ten pills is one slot). */
export const unitsPerSlot = (key: string) => key.startsWith('pill:') || key.startsWith('tal:') || key === 'pearls' ? 10 : key === 'cores' ? 5 : 1;

/** The grade of one line in the bag, in the words of its category (data/grades.ts). '' when it has none, or you cannot tell. */
export function gradeFor(s: GameState, key: string): string {
  const [kind, id] = key.split(':');
  if (kind === 'herb') { const h = s.char.herbs[+id]; return h ? gradeLine('herb', herbRank(h.years)) : ''; }
  if (kind === 'pill') { const p = PILLS[id]; return p && isConfirmed(s, p.know) ? gradeLine('pill', p.rank ?? 1) : ''; }
  if (kind === 'tal') { const t = TALISMANS[id]; return t ? gradeLine('talisman', makerRank(t.maker ?? 6)) : ''; }
  if (kind === 'scroll') { const a = ARTS[s.char.scrolls[+id]]; return a ? `${SCHOOL_NAMES[a.school || 'fist']} · ${gradeLine('art', a.rank ?? 1, a.quality)}` : ''; }
  if (kind === 'gear') { const g = GEAR[s.char.kit?.[+id] || '']; return g ? gearGrade(g) : ''; }
  if (kind === 'lamp') return 'relic';
  return '';
}
/** Weapons and things worn at the neck or finger are treasures; robes are raiment. */
export const gearGrade = (g: { slot: string; rank?: number; quality?: Quality; marks?: Mark[] }) => gradeLine(g.slot === 'body' ? 'robe' : 'weapon', g.rank ?? 0, g.quality, g.marks);
