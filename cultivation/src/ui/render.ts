// Pure HTML renderers for the game screen (no DOM access here, so they can be tested).
// Rule (KNOWLEDGE §7): the status panel starts with Name, Age, Health, Coins and Location only,
// and grows as Confirmed knowledge unlocks labels. Unknown things are described, never named.
import { SOUL_NEED } from '../engine/cultivation';
import { canVisit, ways, atHub } from '../data/scenes/people';
import { PLACE_NAMES } from '../engine/game';
import { CAREERS } from '../data/careers';
import { bagOf, slotsUsed, containerOf } from '../data/items';
import { ageYears, npcAge, type GameState, type Npc } from '../engine/state';
import { isConfirmed, hasUnlock, displayName, knowsTerm } from '../engine/knowledge';
import { realmText } from '../data/realms';
import { ROOT_INFO } from '../data/roots';
import { qiNeed, atWall, atPeak, inFoundation, inCore, FOUNDATION_NEED, CORE_NEED } from '../engine/cultivation';
import { ARTS } from '../data/arts';
import { faceOf } from '../data/portraits';
const img = (key: string) => `img/${key}.webp`;
import { rootLight } from '../data/scenes/recruit';

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const PLACE: Record<string, [string, string]> = {
  village: ['place.village', 'the village'], county: ['place.qingli', 'the county town'], riverfork: ['place.riverfork', 'the city downriver'],
  coldpine: ['sect.coldpine', 'the seven grey peaks'], crimson: ['sect.crimson', 'the mountain of chimneys'],
  hollowbell: ['sect.hollowbell', 'the temple in the mist'], blacksilk: ['sect.blacksilk', 'the trading house'],
  blackmarsh: ['place.black_marsh', 'the market in the marsh'],
  capital: ['place.capital', 'the capital'],
  sunfall: ['place.sunfall', 'the country over the passes'], moling: ['place.moling', 'the black city'], heng: ['world.great_heng', 'the country in the east'],
  wuya: ['place.wuya', 'the harbour at the edge of the sea'], isles: ['place.isles', 'the islands out on the sea'],
  sunhall: ['sect.sunhall', 'the army camp'], corpsecourt: ['sect.corpsecourt', 'the court of the dead'], hengcourt: ['sect.hengcourt', 'the sword court'],
};
export const placeName = (s: GameState, id = s.location) => { const p = PLACE[id]; return p ? displayName(s, p[0], p[1]) : id; };
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'];

/** The left panel. Every line beyond the first five is gated by Confirmed knowledge. */
export function statusPanel(s: GameState) {
  const c = s.char, age = ageYears(s);
  if (!c.background) return `<h2>${esc(c.name || '…')}</h2><div class="muted">Not yet born</div>`;
  const rows: string[] = [];
  const row = (k: string, v: string) => rows.push(`<div class="row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`);
  // --- the five basics
  let html = `<h2>${esc(c.name)}</h2>${s.mode === 'seeker' ? '<span class="badge seeker">Dao Seeker</span>' : ''}
    <div class="label">Age</div><div>${age}</div>
    <div class="label">Health</div><div>${c.health} / ${c.maxHealth}${c.injuredMonths ? ' <span class="muted">· hurt</span>' : ''}</div>
    <div class="bar hp"><i style="width:${100 * c.health / c.maxHealth}%"></i></div>`;
  row('Coins', `${c.coins} copper`);
  row('Where', placeName(s));
  // --- grows with knowledge
  if (c.stones > 0) row(hasUnlock(s, { kind: 'ui_label', target: 'stones' }) ? 'Spirit stones' : 'Warm white stones', String(c.stones));
  if (s.sect) row(displayName(s, PLACE[s.sect.id][0], PLACE[s.sect.id][1]), s.sect.id === 'crimson' && isConfirmed(s, 'sect.crimson_debt') ? `${s.sect.rank} · owes ${s.sect.debt} taels` : s.sect.rank);
  if (s.sect && s.sect.contribution) row('Merit', String(s.sect.contribution));
  for (const [id, c] of Object.entries(s.careers || {})) if (CAREERS[id]) row(CAREERS[id].name[0].toUpperCase() + CAREERS[id].name.slice(1), CAREERS[id].ranks[c.rank]);
  if (c.rootTested && isConfirmed(s, 'cult.my_root')) row('The stone', isConfirmed(s, 'cult.root_grades') ? ROOT_INFO[c.roots.kind].name : shortLight(s));
  if (isConfirmed(s, 'cult.qi')) {
    const layer = c.realm === 'mortal' ? 0 : c.stage + 1;
    const label = (c.soul || 0) >= 1 ? (knowsTerm(s, 'Nascent Soul') ? `Nascent Soul, ${['', 'first', 'second', 'third', 'fourth', 'fifth'][c.soul!]} tribulation` : 'something born where the core was') : inFoundation(s) ? `${knowsTerm(s, 'Foundation') ? realmText(c.realm, c.stage) : 'past the last layer'}` : hasUnlock(s, { kind: 'ui_label', target: 'realm' }) && layer > 0 ? realmText(c.realm, c.stage) : layer > 0 ? `the ${ORD[layer - 1]} wall broken` : 'something cold below the navel';
    const wall = atWall(s) && isConfirmed(s, 'cult.bottleneck') ? ` <span class="muted">· at a wall${c.cracks ? `, ${c.cracks === 1 ? 'one seam' : `${c.cracks} seams`}` : ''}</span>` : atPeak(s) ? ` <span class="muted">· ${inFoundation(s) || inCore(s) ? 'full to the edges' : 'the last layer'}</span>` : '';
    html += `<div class="label">${knowsTerm(s, 'qi') ? 'Qi' : 'The cold inside'}</div><div>${esc(label)}${wall}</div><div class="bar"><i style="width:${Math.min(100, 100 * c.qi / ((c.soul || 0) >= 1 ? SOUL_NEED[c.soul!] : inCore(s) ? CORE_NEED[c.stage] : inFoundation(s) ? FOUNDATION_NEED[c.stage] : qiNeed(layer + 1)))}%"></i></div>`;
  }
  if (c.core > 0) row(isConfirmed(s, 'cult.golden_core') ? 'Core grade' : 'The round thing inside', String(c.core));
  if (s.char.beast) row('Beast', `${s.char.beast.name} (${s.char.beast.kind})`);
  if (Object.values(c.talismans || {}).some(n => n > 0)) row('Talismans', Object.entries(c.talismans).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', '));
  if (c.fires > 0) row(isConfirmed(s, 'cult.life_fires') ? 'Life fires' : 'Fires inside', String(c.fires));
  if (c.taint >= 1 && isConfirmed(s, 'cult.taint')) row(knowsTerm(s, 'qi') ? 'Grey in the qi' : 'Grey inside', c.taint >= 65 ? 'deep' : c.taint >= 40 ? 'heavy' : c.taint >= 20 ? 'showing' : 'faint');
  if (c.arts.length) row('Arts', c.arts.map(a => ARTS[a].name).join(', '));
  if (c.meridians > 0 && isConfirmed(s, 'cult.meridian_damage')) row('Torn inside', c.meridians === 1 ? 'one path' : `${c.meridians} paths`);
  if (s.combat) row('Fighting', `${s.combat.name} (${s.combat.hp / s.combat.maxHp > 0.8 ? 'unhurt' : s.combat.hp / s.combat.maxHp > 0.55 ? 'bleeding' : s.combat.hp / s.combat.maxHp > 0.3 ? 'badly hurt' : 'barely standing'})`);
  if (c.toxicity >= 1 && hasUnlock(s, { kind: 'ui_label', target: 'toxicity' })) row('Pill poison', c.toxicity >= 60 ? 'heavy' : c.toxicity >= 25 ? 'noticeable' : 'faint');
  return `${html}<div class="more">${rows.join('')}</div>`;
}
function shortLight(s: GameState) {
  const k = s.char.roots.kind;
  return k === 'none' ? 'stayed dark' : k === 'five' ? 'five faint colours' : k === 'four' ? 'four dim colours' : k === 'three' ? 'three steady colours' : k === 'dual' ? 'two strong colours' : k === 'heavenly' ? 'one blinding colour' : 'it cracked';
}

const ROLE: Record<string, string> = { sweetheart: "from the potter's house", bully: 'trouble', elder: 'the old man from the mountain', rival: 'Ouyang clan', master: 'your master', boxer: 'the boxer', friend: 'friend' };
const feel = (n: Npc) => n.opinion >= 60 ? 'trusts you' : n.opinion >= 25 ? 'likes you' : n.opinion > -10 ? 'indifferent' : n.opinion > -40 ? 'dislikes you' : 'hates you';
const HOW: Record<string, string> = { letter: 'Write a letter (5 copper)', sound: 'Use a sound talisman', sense: 'Reach them with your sense' };
/** On each living person's card: go to them if they are here, or send word if you have a way to. */
function personActions(s: GameState, n: Npc) {
  if (n.place === s.location) return canVisit(s, n) ? `<div class="pact"><button data-visit="${esc(n.id)}">Go to ${esc(n.name)}</button></div>` : '';
  const where = `<div class="pwhere">Last you knew: ${esc(PLACE_NAMES[n.place] || 'somewhere you do not know')}</div>`;
  const w = atHub(s) ? ways(s, n) : [];
  return where + (w.length ? `<div class="pact">${w.map(h => `<button data-word="${esc(n.id)}" data-how="${h}">${HOW[h]}</button>`).join('')}</div>` : '');
}
/** What you are to each other, if anything (update 020). */
function bondText(s: GameState, n: Npc) {
  const b = ((n as any).bonds || []) as string[];
  if (n.role === 'spouse') return b.includes('dao') ? 'your dao companion' : 'your spouse';
  if (n.role === 'former spouse') return 'once your spouse';
  if (s.flags.master === n.id) return 'your master';
  if (b.includes('sworn')) return n.sex === 'female' ? 'your sworn sister' : 'your sworn brother';
  if (b.includes('disciple')) return 'your disciple';
  return '';
}
export function peoplePanel(s: GameState) {
  const people = Object.values(s.npcs).filter(n => n.met);
  const climb = (n: Npc) => {
    if (n.layer === undefined || !n.alive || n.layer < 1) return '';
    if (n.layer >= 16) return knowsTerm(s, 'Foundation') ? ' · Foundation' : ' · walks on air now';
    return knowsTerm(s, 'Qi Refining') ? ` · Qi Refining, about layer ${Math.floor(n.layer)}` : n.layer >= 9 ? ' · far above you' : '';
  };
  return people.map(n => `<div class="person ${n.alive ? '' : 'dead'}">${n.face ? `<img class="face" src="img/${n.alive ? faceOf(s, n) : (n.seenFace || n.face)}.webp" alt="" loading="lazy" onerror="this.remove()">` : ''}<b>${esc(n.name)}</b> <span class="r">· ${esc(bondText(s, n) || ROLE[n.role] || n.role)} · ${n.alive ? `about ${npcAge(s, n)}` : `died at ${Math.floor((n.deathT! - n.bornT) / 12)}`}${esc(climb(n))}</span><br><span class="muted">${n.alive ? feel(n) : esc(n.deathCause || '')}</span>${n.alive ? personActions(s, n) : ''}</div>`).join('') || '<p class="muted">No one.</p>';
}
export function belongingsPanel(s: GameState) {
  const c = s.char, box = containerOf(s), bag = bagOf(s), used = slotsUsed(s);
  const purse = `<div class="row"><span>Copper coins</span><b>${c.coins}</b></div>${c.stones ? `<div class="row"><span>${hasUnlock(s, { kind: 'ui_label', target: 'stones' }) ? 'Spirit stones' : 'Small white stones, warm to the touch'}</span><b>${c.stones}</b></div>` : ''}`;
  const head = `<div class="bagbox"><img src="${img(box.img)}" alt="" onerror="this.remove()"><div><b>${esc(box.name[0].toUpperCase() + box.name.slice(1))}</b><div class="muted">${used} of ${box.slots} places taken</div><div class="bagbar"><i style="width:${Math.min(100, used / box.slots * 100)}%"></i></div></div></div>`;
  const tiles = bag.map(e => `<div class="bagtile" title="${esc(e.desc)}"><img src="${img(e.img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">${e.n > 1 ? `<span class="bagn">${e.n}</span>` : ''}<div class="bagname">${esc(e.name)}</div>${e.note ? `<div class="bagnote">${esc(e.note)}</div>` : ''}</div>`).join('');
  const marks = c.items.filter(i => /finger/i.test(i));
  const known = c.manual ? `<div class="row"><span>${c.manual === 'tornPage' ? 'The drawings on the torn page' : 'The way you breathe'}</span><b>by heart</b></div>` : '';
  return `${head}<div class="label">Purse</div>${purse}<div class="label">In the bag</div>${tiles ? `<div class="baggrid">${tiles}</div>` : '<p class="muted">Empty hands.</p>'}${known || marks.length ? `<div class="label">Carried another way</div>${known}${marks.map(m => `<div class="row"><span>${esc(m)}</span><b>on your body</b></div>`).join('')}` : ''}`;
}
export function chroniclePanel(s: GameState) {
  return s.chronicle.slice().reverse().map(e => `<div class="chron"><span>Age ${e.age}</span> · ${esc(e.text)}</div>`).join('') || '<p class="muted">Nothing worth writing down. Yet.</p>';
}
export { rootLight };
export { journalPanel, journalList, emptyFilter, type JournalFilter } from './journal/journal';
