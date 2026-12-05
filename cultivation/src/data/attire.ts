// HOW PEOPLE LOOK, AND WHAT THEIR CLOTHES SAY (update 038). What someone wears comes from all of them: their realm
// sets the material they can have; their temper decides whether they show it; where they come from gives it its
// colours; what they have lived through marks it. And clothes can lie: a deep cultivator who keeps a low profile
// dresses like a servant, and a nobody in borrowed silk bluffs. The eye that has seen enough notices.
import type { GameState, Npc } from '../engine/state';
import { playerLevel } from '../engine/standing';

const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 13);
const LOWKEY = ['cold', 'quiet', 'silent', 'patient', 'serene', 'kind', 'gentle', 'honest', 'tired', 'stubborn'];
const SHOWY = ['proud', 'greedy', 'smiling', 'talkative', 'sharp'];
const RICH_ROLES = /merchant|landlord|steward|magistrate|official|governor|lord|banker|broker/;
const POOR_ROLES = /beggar|farmer|porter|peasant|orphan|labourer|picker|servant|fisher/;
/** Where a cultivator comes from, as colours. */
const THEME: Record<string, string> = { coldpine: 'coldpine', crimson: 'crimson', hollowbell: 'monk', blacksilk: 'blacksilk', sunhall: 'sun', sunfall: 'sun', corpsecourt: 'corpse', moling: 'corpse', yinsha: 'corpse', hengcourt: 'heng', heng: 'heng', wuya: 'sea', isles: 'sea' };
const ageOf = (s: GameState, n: Npc) => (s.t - n.bornT) / 12;
/** The age a face shows: cultivation slows it. */
function looksAge(s: GameState, n: Npc) {
  const a = ageOf(s, n), l = n.layer || 0;
  if (a <= 20 || l < 1) return a;
  return 20 + (a - 20) * (l >= 26 ? 0.15 : l >= 16 ? 0.3 : 0.6);
}
export type Lie = 'hide' | 'bluff' | null;
/** Which way their clothes point, and whether they are lying. */
export function dressOf(s: GameState, n: Npc): { group: string; lie: Lie } {
  const cult = (n.layer || 0) >= 1, h = hash(n.id), fortune = (n as any).fortune || 0;
  // a deep cultivator who does not want to be noticed dresses like nobody
  if (cult && (n.layer || 0) >= 16 && LOWKEY.includes(n.trait) && h % 3 === 0) return { group: h % 2 ? 'poor' : 'plain', lie: 'hide' };
  // a nobody in borrowed silk
  if ((!cult || (n.layer || 0) < 6) && SHOWY.includes(n.trait) && fortune >= 0 && h % 5 === 0) return { group: 'cshow', lie: 'bluff' };
  if (cult) return { group: THEME[n.place] || (SHOWY.includes(n.trait) ? 'cshow' : 'cplain'), lie: null };
  if (fortune > 0 || RICH_ROLES.test(n.role)) return { group: 'rich', lie: null };
  if (fortune < 0 || POOR_ROLES.test(n.role)) return { group: 'poor', lie: null };
  return { group: 'plain', lie: null };
}
/** The shared portrait library (public/img/gf-*): mortals by means, cultivators by path, by sex and the age a face shows. */
export const FACE_LIBRARY = new Set([
  'gf-child-m', 'gf-child-f',
  'gf-poor-m-y', 'gf-poor-m-m', 'gf-poor-m-o', 'gf-poor-f-y', 'gf-poor-f-m', 'gf-poor-f-o',
  'gf-plain-m-y', 'gf-plain-m-m', 'gf-plain-m-o', 'gf-plain-f-y', 'gf-plain-f-m', 'gf-plain-f-o',
  'gf-rich-m-y', 'gf-rich-m-m', 'gf-rich-m-o', 'gf-rich-f-y', 'gf-rich-f-m', 'gf-rich-f-o',
  'gf-cplain-m-y', 'gf-cplain-m-o', 'gf-cplain-f-y', 'gf-cplain-f-o', 'gf-cshow-m-y', 'gf-cshow-m-o',
  'gf-cshow-f-y', 'gf-cshow-f-o', 'gf-coldpine-m-y', 'gf-coldpine-m-o', 'gf-coldpine-f-y', 'gf-coldpine-f-o',
  'gf-crimson-m-y', 'gf-crimson-m-o', 'gf-crimson-f-y', 'gf-crimson-f-o', 'gf-monk-m-y', 'gf-monk-m-o',
  'gf-monk-f-y', 'gf-monk-f-o', 'gf-blacksilk-m-y', 'gf-blacksilk-m-o', 'gf-blacksilk-f-y', 'gf-blacksilk-f-o',
  'gf-sun-m-y', 'gf-sun-m-o', 'gf-sun-f-y', 'gf-sun-f-o', 'gf-corpse-m-y', 'gf-corpse-m-o',
  'gf-corpse-f-y', 'gf-corpse-f-o', 'gf-heng-m-y', 'gf-heng-m-o', 'gf-heng-f-y', 'gf-heng-f-o',
  'gf-sea-m-y', 'gf-sea-m-o', 'gf-sea-f-y', 'gf-sea-f-o',
]);
/** The portrait from the shared library (public/img/gf-*), for anyone without their own. */
export function genericFace(s: GameState, n: Npc) {
  const { group } = dressOf(s, n), a = looksAge(s, n), sx = n.sex === 'female' ? 'f' : 'm';
  const mortal = ['poor', 'plain', 'rich'].includes(group);
  const age = mortal ? (a < 30 ? 'y' : a < 55 ? 'm' : 'o') : (a < 45 ? 'y' : 'o');
  if (ageOf(s, n) < 14) return `gf-child-${sx}`;   // a child is a child, whatever their family has
  const key = `gf-${group}-${sx}-${age}`;
  return FACE_LIBRARY.has(key) ? key : `gf-plain-${sx}-${mortal ? 'm' : 'y'}`;
}
const BASE: Record<string, string> = {
  poor: 'Patched hemp, faded to no colour at all, and sandals mended with string',
  plain: 'Plain clean cotton, nothing to remember it by',
  rich: 'Good silk in a sober colour, and a jade ornament worn where it will be seen',
  cplain: 'An undyed robe, simple to the point of being a statement',
  cshow: 'A flowing robe of fine silk with clouds worked at the hem, a jade pin, a jade pendant',
  coldpine: 'Grey-green, with pine needles worked along the hem',
  crimson: 'Crimson gone brown with soot, a leather apron, burn scars on both hands',
  monk: 'A shaved head and a faded saffron robe; prayer beads worn smooth',
  blacksilk: 'Close-fitting black silk, a closed fan, and a smile that stays where it is put',
  sun: 'Red and gold lacquer over a red robe, a falling sun on the breast',
  corpse: 'Black and funeral grey, a strip of yellow paper at the belt, skin that has not seen the sun in years',
  heng: 'A plain white robe, close-fitting, a sword on the back, standing very straight',
  sea: 'Salt-stained dark blue, a coral earring, skin burned dark by the sea',
};
/** The cloth itself: what a realm can afford to wear (only when they are not hiding it). */
const MATERIAL = (l: number) => l >= 36 ? 'It is hard to say what colour the cloth is; it seems to change when you look away.'
  : l >= 26 ? 'The thread moves a little when there is no wind.'
  : l >= 16 ? 'Dust does not settle on it.'
  : l >= 6 ? 'The cloth has a faint cold sheen, like frost on a window.'
  : '';
/** One look at someone: how they dress, what has marked them, and (if you can see it) what does not fit. */
export function attireOf(s: GameState, n: Npc): string {
  const { group, lie } = dressOf(s, n), x: any = n, bits: string[] = [BASE[group] || BASE.plain];
  if (!lie && (n.layer || 0) >= 6) bits.push(MATERIAL(n.layer || 0));
  if (x.griefT !== undefined && s.t - x.griefT <= 12) bits.push('A strip of mourning white is tied at one sleeve.');
  if (n.ailing && !n.ailing.hidden) bits.push('The clothes hang as if they were made for someone heavier.');
  if ((x.marks?.grey || 0) > 0) bits.push('There is a grey sheen at the collar that does not wash out.');
  if ((x.marks?.corpse || 0) > 0 && group !== 'corpse') bits.push('A faint smell of cold earth.');
  if ((x.fortune || 0) >= 2 && group !== 'rich') bits.push('Rings on most fingers.');
  if ((x.fortune || 0) <= -2 && group !== 'poor') bits.push('Patched at both elbows.');
  const recentMove = ((x.life || []) as { t: number; text: string }[]).some(e => /moved away|left in a hurry/.test(e.text) && s.t - e.t <= 12);
  if (recentMove) bits.push('Travel-dust is still in the hems.');
  // the lie, if you have the eye for it
  const sharp = playerLevel(s) >= (n.layer || 0) - 4 || s.char.stats.sense >= 70;
  if (lie === 'hide' && sharp) bits.push('But the hands are too steady for those clothes, and the eyes miss nothing.');
  if (lie === 'bluff' && sharp) bits.push('The robe fits the way borrowed clothes fit.');
  return bits.filter(Boolean).join('. ').replace(/\.\./g, '.').replace(/\. ([A-Z])/g, '. $1') + (bits[bits.length - 1].endsWith('.') ? '' : '.');
}
