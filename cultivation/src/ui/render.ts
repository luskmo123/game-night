// Pure HTML renderers for the game screen (no DOM access here, so they can be tested).
// Rule (KNOWLEDGE §7): the status panel starts with Name, Age, Health, Coins and Location only,
// and grows as Confirmed knowledge unlocks labels. Unknown things are described, never named.
import { inYourWords } from '../engine/plainwords';
import { bodyTitle, bodyNeed, bodyGifts } from '../data/body';
import { atBodyWall } from '../engine/body';
import { PET_LINES } from '../data/pets';
import { knowsStones } from '../engine/words';
import { tierOf, levelFromPower } from '../engine/combat';
import { gearGrade } from '../data/items';
import { rankName, SCHOOL_NAMES, gradeLine } from '../data/grades';
import { attireOf } from '../data/attire';
import { ATLAS } from '../data/atlas';
import { petOf, stageOf, lineOf, petAge, atCeiling } from '../data/pets';
import { palaceCap } from '../engine/palaces';
import { PLACES, visitOf } from '../data/places';
import { MAPS, MAP_MARKS, knownPlace, planTo, type MapDef, type Terrain } from '../data/maps';
import { KNOWLEDGE } from '../data/knowledge';
import { DENSITY } from '../engine/cultivation';
import { SHOP } from '../data/gear';
import { statusOf, knows } from '../engine/knowledge';
import { standing, regardOf, fearOf, readLevel } from '../engine/standing';
import { temperOf } from '../data/temper';
import { PEOPLE } from '../data/people';
import { lastNews } from '../engine/npclife';
import { wantOf } from '../data/temper';
import { SOUL_NEED, FORGE_NEED, FORGE_STAGES } from '../engine/cultivation';
import { LAWS } from '../data/secrets';
import { canVisit, ways, atHub } from '../data/scenes/people';
import { PLACE_NAMES } from '../engine/game';
import { CAREERS } from '../data/careers';
import { bagOf, slotsUsed, containerOf } from '../data/items';
import { GEAR, SLOT_NAME, whyNot, plain, type Slot, type GearDef } from '../data/gear';
import { MANUALS, methodGrade } from '../data/manuals';
import { ageYears, npcAge, type GameState, type Npc } from '../engine/state';
import { isConfirmed, hasUnlock, displayName, knowsTerm } from '../engine/knowledge';
import { realmText } from '../data/realms';
import { ROOT_INFO } from '../data/roots';
import { qiNeed, atWall, atPeak, inFoundation, inCore, FOUNDATION_NEED, CORE_NEED } from '../engine/cultivation';
import { ARTS } from '../data/arts';
import { faceOf } from '../data/portraits';
const img = (key: string) => `img/${key}.webp`;
import { rootLight } from '../data/scenes/recruit';

/** Talismans in a few words, for the status line (an id is never shown). */
const TAL_SHORT: Record<string, string> = { fire: 'fire', shield: 'stone-skin', bell: 'bell', sound: 'sound', escape: 'escape', swordSeal: 'sword seal', thunderSeal: 'thunder seal', ancestorSeal: "ancestor's seal" };
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Where you are, in the words the character has for it (data/atlas.ts: the journal entry names it once known). */
const PLACE: Record<string, [string, string]> = Object.fromEntries(Object.entries(ATLAS).map(([id, p]) => [id, [p.know || '', p.plain]]));
export const placeName = (s: GameState, id = s.location) => { const p = PLACE[id]; return p ? displayName(s, p[0], p[1]) : id; };
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'];

/** What the character can say about their own cultivation (null until they know they have any): the heading, the realm in
 *  the words they have for it, a note about a wall, and how full it is. Shared by the old panel and the new header (update 055). */
export function qiView(s: GameState): { head: string; label: string; wall: string; pct: number } | null {
  const c = s.char;
  if (!isConfirmed(s, 'cult.qi')) return null;
  const layer = c.realm === 'mortal' ? 0 : c.stage + 1;
  const label = (c.forged || 0) >= 1 ? (knowsTerm(s, 'Soul Forging') ? `Soul Forging, ${FORGE_STAGES[c.forged!]} stage` : 'a soul hammered hard, that rings') : (c.soul || 0) >= 1 ? (knowsTerm(s, 'Nascent Soul') ? `Nascent Soul, ${['', 'first', 'second', 'third', 'fourth', 'fifth'][c.soul!]} tribulation` : 'something born where the core was') : inFoundation(s) ? `${knowsTerm(s, 'Foundation') ? realmText(c.realm, c.stage) : 'past the last layer'}` : hasUnlock(s, { kind: 'ui_label', target: 'realm' }) && layer > 0 ? realmText(c.realm, c.stage) : layer > 0 ? `the ${ORD[layer - 1]} wall broken` : 'something cold below the navel';
  const wall = atWall(s) && isConfirmed(s, 'cult.bottleneck') ? `at a wall${c.cracks ? `, ${c.cracks === 1 ? 'one seam' : `${c.cracks} seams`}` : ''}` : atPeak(s) ? (inFoundation(s) || inCore(s) ? 'full to the edges' : 'the last layer') : '';
  const need = (c.forged || 0) >= 1 ? FORGE_NEED[Math.min(4, c.forged!)] : (c.soul || 0) >= 1 ? SOUL_NEED[c.soul!] : inCore(s) ? CORE_NEED[c.stage] : inFoundation(s) ? FOUNDATION_NEED[c.stage] : qiNeed(layer + 1);
  return { head: knowsTerm(s, 'qi') ? 'Qi' : 'The cold inside', label, wall, pct: Math.max(0, Math.min(100, 100 * c.qi / need)) };
}

/** The left panel. Every line beyond the first five is gated by Confirmed knowledge. */
export function statusPanel(s: GameState) {
  const c = s.char, age = ageYears(s);
  if (!c.background) return `<h2>${esc(c.name || '…')}</h2><div class="muted">Not yet born</div>`;
  const rows: string[] = [];
  const row = (k: string, v: string) => rows.push(`<div class="row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`);
  // --- the five basics
  let html = `<h2>${esc(c.name)}</h2>
    <div class="label">Age</div><div>${age}</div>
    <div class="label">Health</div><div>${c.health} / ${c.maxHealth}${c.injuredMonths ? ' <span class="muted">· hurt</span>' : ''}</div>
    <div class="bar hp"><i style="width:${100 * c.health / c.maxHealth}%"></i></div>`;
  row('Coins', `${c.coins} copper`);
  row('Location', placeName(s));
  if (c.martial >= 5) row('Fists', fists(c.martial));   // fighting skill, in words (update 047)
  // --- grows with knowledge
  if (c.stones > 0) row(hasUnlock(s, { kind: 'ui_label', target: 'stones' }) || knowsStones(s) ? 'Spirit stones' : 'Warm white stones', String(c.stones));
  if (s.sect) row(displayName(s, PLACE[s.sect.id][0], PLACE[s.sect.id][1]), s.sect.id === 'crimson' && isConfirmed(s, 'sect.crimson_debt') ? `${s.sect.rank} · owes ${s.sect.debt} taels` : s.sect.rank);
  if (s.sect && s.sect.contribution) row('Merit', String(s.sect.contribution));
  for (const [id, c] of Object.entries(s.careers || {})) if (CAREERS[id]) row(CAREERS[id].name[0].toUpperCase() + CAREERS[id].name.slice(1), CAREERS[id].ranks[c.rank]);
  if (c.rootTested && isConfirmed(s, 'cult.my_root')) row('The stone', isConfirmed(s, 'cult.root_grades') ? ROOT_INFO[c.roots.kind].name : shortLight(s));
  const q = qiView(s);
  if (q) html += `<div class="label">${q.head}</div><div>${esc(q.label)}${q.wall ? ` <span class="muted">· ${esc(q.wall)}</span>` : ''}</div><div class="bar"><i style="width:${q.pct}%"></i></div>`;
  if (c.body?.method) {
    const b = c.body, need = bodyNeed(b.level), wall = atBodyWall(s);
    html += `<div class="label">The body</div><div>${esc(b.level ? bodyTitle(b.level) : 'not yet tempered')}${wall ? ` <span class="muted">· at a wall${b.forge ? `, forged ${b.forge === 1 ? 'once' : `${b.forge} times`}` : ''}</span>` : ''}</div><div class="bar body"><i style="width:${Math.min(100, 100 * b.xp / need)}%"></i></div>${b.level ? `<ul class="gifts muted small">${bodyGifts(b.level).map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}`;
  }
  if (c.core > 0) row(isConfirmed(s, 'cult.golden_core') ? 'Core grade' : 'The round thing inside', String(c.core));
  if ((c.secrets?.length || 0) > 0) row(knowsTerm(s, 'law of heaven') ? 'Laws of heaven' : 'What the soul holds', c.secrets!.map(id => LAWS[id]?.name || id).join(', '));
  if (c.avatar) row(knowsTerm(s, 'avatar') ? 'Avatar' : 'The other you', `${c.avatar.name} · ${c.avatar.path === 'sit' ? 'sitting and breathing' : 'tempering a body'}`);
  if ((c.infants || 0) > 0) row(isConfirmed(s, 'cult.dao_infants') ? 'Spare dao infants' : 'Small selves inside', String(c.infants));
  if (c.core > 0 && (c.palaces?.length || isConfirmed(s, 'cult.palaces'))) row(isConfirmed(s, 'cult.palaces') ? 'Heavenly palaces' : 'Rooms of light inside', `${c.palaces?.length || 0} / ${palaceCap(s)}`);
  if (s.char.beast) row('Beast', `${s.char.beast.name} (${s.char.beast.kind})`);
  if (Object.values(c.talismans || {}).some(n => n > 0)) row('Talismans', Object.entries(c.talismans).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${TAL_SHORT[k] || k}`).join(', '));
  if (c.fires > 0) row(isConfirmed(s, 'cult.life_fires') ? 'Life fires' : 'Fires inside', String(c.fires));
  if (c.realm === 'foundation' && (c.orifices ?? 0) > (c.firesLit ?? c.fires) * 30) row(isConfirmed(s, 'cult.orifices') ? 'Orifices open' : 'Closed places opened', `${c.orifices} / 121`);
  if (c.taint >= 1 && isConfirmed(s, 'cult.taint')) row(knowsTerm(s, 'qi') ? 'Grey in the qi' : 'Grey inside', c.taint >= 65 ? 'deep' : c.taint >= 40 ? 'heavy' : c.taint >= 20 ? 'showing' : 'faint');
  if (c.manual && MANUALS[c.manual] && isConfirmed(s, 'cult.qi') && c.manual !== 'tornPage') { const g = methodGrade(MANUALS[c.manual]); row('Breathing', `${[...TERMS].some(w => MANUALS[c.manual!].name.includes(w) && !knowsTerm(s, w)) ? 'The way you breathe' : MANUALS[c.manual].name} (${gradeLine('method', g.rank, g.quality)})`); }
  if (c.arts.length) row('Arts', c.arts.map(a => `${ARTS[a].name} (${SCHOOL_NAMES[ARTS[a].school || 'fist']} · ${rankName('art', ARTS[a].rank ?? 1)}${ARTS[a].quality && ARTS[a].quality !== 'common' ? `, ${ARTS[a].quality}` : ''})`).join(', '));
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
/** How they feel about you on a scale of five (0 hates … 4 trusts), for the dots on a person's card. */
const feelLevel = (s: GameState, n: Npc) => { const o = regardOf(s, n); return o >= 60 ? 4 : o >= 25 ? 3 : o > -10 ? 2 : o > -40 ? 1 : 0; };
const feel = (s: GameState, n: Npc) => { const f = fearOf(s, n), o = regardOf(s, n); return f >= 40 && o < 25 ? 'afraid of you' : o >= 60 ? 'trusts you' : o >= 25 ? 'likes you' : o > -10 ? 'indifferent' : o > -40 ? 'dislikes you' : 'hates you'; };
/** The latest thing you know about their life, and what they want, once you know it. */
function personNews(s: GameState, n: Npc) {
  const x: any = n, news = lastNews(n), want = x.wantKnown === (x.wantsMet || 0) && x.wantKnown !== undefined ? wantOf(n).text : '';
  return `${news ? `<div class="pnews">Lately: ${esc(inYourWords(s, news))}</div>` : ''}${want ? `<div class="pnews">${esc(n.name)} ${esc(want)}.</div>` : ''}`;
}
/** Everything you know about one person, and nothing you do not (update 028). */
function profileCard(s: GameState, n: Npc, climb: (n: Npc) => string) {
  const x: any = n, row = (k: string, v: string) => v ? `<div class="pc-row"><span>${k}</span><div>${v}</div></div>` : '';
  const talked = !!x.talked || n.family;
  const known = ((x.life || []) as { t: number; text: string }[]).filter(e => e.t <= (x.seenT ?? -1));
  const age = n.alive ? `about ${npcAge(s, n)}` : `died at ${Math.floor((n.deathT! - n.bornT) / 12)}`;
  const power = climb(n).replace(/^ · /, '');
  const st = n.alive && talked ? standing(s, n) : null;
  const health = n.ailing && n.alive ? (n.ailing.told ? esc(n.ailing.cause) : x.signSeen ? 'unwell, though not saying so' : '') : '';
  const want = x.wantKnown === (x.wantsMet || 0) && x.wantKnown !== undefined ? `${esc(n.name)} ${esc(wantOf(n).text)}.` : '';
  const mem = n.memories.slice(-5).reverse().map(m => `<li>“${esc(m.text)}”</li>`).join('');
  return `<div class="itemcard profile"><button class="ic-close" data-psel="">✕</button><img src="img/${n.alive ? faceOf(s, n) : (n.seenFace || faceOf(s, n))}.webp" alt="" onerror="this.style.visibility='hidden'"><div class="ic-body">
    <b>${esc(n.name)}</b><div class="muted">${esc(bondText(s, n) || ROLE[n.role] || n.role)} · ${age}</div>
    ${PEOPLE[n.id]?.look ? `<p>${esc(PEOPLE[n.id]!.look!)}</p>` : ''}
    ${row('Dressed', n.alive ? esc(attireOf(s, n)) : '')}
    ${row('Like', talked ? `${esc(n.name)} ${esc(temperOf(n))}.` : '<i class="muted">You do not know them well enough to say.</i>')}
    ${row('Strength', esc(power))}
    ${row('Location', n.alive ? esc(n.place === s.location ? 'here' : PLACE_NAMES[n.place] ? placeName(s, n.place) : 'somewhere you do not know') : '')}
    ${row('Health', health)}
    ${row('Wants', want)}
    ${row('Their life', known.length ? `<ul class="timeline">${known.slice(-6).map(e => `<li><span>${esc(yearsAgo(s, e.t))}</span>${esc(inYourWords(s, e.text))}</li>`).join('')}</ul>` : '')}
    ${st ? row('To you', `${esc(feel(s, n))}${st.factors.length ? `<ul>${st.factors.slice(0, 4).map(f => `<li class="${f.v > 0 ? 'up' : f.v < 0 ? 'down' : ''}">${esc(f.text)}</li>`).join('')}</ul>` : ''}`) : ''}
    ${row('Remembers', mem ? `<ul class="quotes">${mem}</ul>` : '')}
    ${!talked && n.alive ? `<p class="muted small">Talk with ${him(n)} and you will learn more.</p>` : ''}
  </div></div>`;
  function him(n: Npc) { return n.sex === 'female' ? 'her' : 'him'; }
}
const HOW: Record<string, string> = { letter: 'Write a letter (5 copper)', sound: 'Use a sound talisman', sense: 'Reach them with your sense' };
/** On each living person's card: go to them if they are here, or send word if you have a way to. */
function personActions(s: GameState, n: Npc) {
  if (n.place === s.location) return canVisit(s, n) ? `<div class="pact"><button data-visit="${esc(n.id)}">Go to ${esc(n.name)}</button></div>` : '';
  const where = `<div class="pwhere">Last you knew: ${esc(PLACE_NAMES[n.place] ? placeName(s, n.place) : 'somewhere you do not know')}</div>`;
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
/** The People filters (update 055). */
export type PeopleFilter = 'all' | 'family' | 'others' | 'remember' | 'dead';
/** What you are to each other, in a word or two (a bond, else their place in your life). Shared with the event card. */
export const relationOf = (s: GameState, n: Npc) => bondText(s, n) || ROLE[n.role] || n.role;
/** The records of people who remember what you did (engine/enemies.ts) that you know of: you met them, or word reached you. */
export function rememberers(s: GameState) {
  return (s.enemies || []).filter(e => !e.done && (e.warned || !!s.npcs[e.id]?.met) && !(s.npcs[e.id] && !s.npcs[e.id].alive));
}
/** Small marks on a card: here with you, ill (as far as you know), wanting something you know of. */
function marks(s: GameState, n: Npc) {
  const x: any = n, m: string[] = [];
  if (n.place === s.location) m.push('<i class="mk-here">here</i>');
  if (n.ailing && (n.ailing.told || x.signSeen)) m.push('<i class="mk-ill">ill</i>');
  if (x.wantKnown === (x.wantsMet || 0) && x.wantKnown !== undefined) m.push('<i class="mk-want">wants something</i>');
  return m.length ? `<span class="pmarks">${m.join('')}</span>` : '';
}
export function peoplePanel(s: GameState, psel = '', pf: PeopleFilter = 'all') {
  const people = Object.values(s.npcs).filter(n => n.met);
  // what your own senses can read off them (engine/standing.readLevel); without qi, only what the eyes see
  const climb = (n: Npc) => {
    if (n.layer === undefined || !n.alive || n.layer < 1) return '';
    const r = readLevel(s, n.layer);
    if (r === null) return n.layer >= 16 ? ' · walks on air' : '';
    return ` · ${r}`;
  };
  const card = psel && s.npcs[psel]?.met ? profileCard(s, s.npcs[psel], climb) : '';
  // a card per person (face in a brush ring, name, what you are to each other, how they feel, marks, the latest news)
  const row = (n: Npc) => { const f = n.alive ? feelLevel(s, n) : -1;
    return `<div class="pcard${n.alive ? '' : ' dead'}${psel === n.id ? ' sel' : ''}"><button class="pface" data-psel="${esc(n.id)}"><img src="img/${n.alive ? faceOf(s, n) : (n.seenFace || faceOf(s, n))}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></button>
    <div class="pinfo"><div class="pline"><button class="pname" data-psel="${esc(n.id)}">${esc(n.name)}</button><span class="prel">${esc(relationOf(s, n))}</span>${n.alive ? marks(s, n) : ''}</div>
    <div class="pmeta">${n.alive ? `about ${npcAge(s, n)}` : `died at ${Math.floor((n.deathT! - n.bornT) / 12)}`}${esc(climb(n))}</div>
    ${n.alive ? `<div class="pfeel f${f}${fearOf(s, n) >= 40 && regardOf(s, n) < 25 ? ' afraid' : ''}"><span class="dots"><i></i><i></i><i></i><i></i><i></i></span><span>${esc(feel(s, n))}</span></div>` : `<div class="pmeta">${esc(n.deathCause || '')}</div>`}
    ${n.alive ? personNews(s, n) + personActions(s, n) : ''}</div></div>`; };
  // those who remember what you did: a grudge to settle, or a debt to repay (only the ones you know of)
  const rem = rememberers(s);
  const remRow = (e: ReturnType<typeof rememberers>[number]) => { const n = s.npcs[e.id];
    return `<div class="pcard rem ${e.grudge ? 'grudge' : 'debt'}">${n ? `<button class="pface" data-psel="${esc(n.id)}"><img src="img/${faceOf(s, n)}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></button>` : '<div class="pface none"><span class="seal">' + (e.grudge ? '仇' : '恩') + '</span></div>'}
    <div class="pinfo"><div class="pline">${n ? `<button class="pname" data-psel="${esc(n.id)}">${esc(e.name)}</button>` : `<b class="pname">${esc(e.name)}</b>`}<span class="prel">${e.grudge ? 'remembers it against you' : 'owes you'}</span></div>
    <div class="pwhy">“${esc(inYourWords(s, e.why))}”</div>
    <div class="pmeta">${yearsAgo(s, e.since)}${e.warned && e.grudge ? ' · word has reached you that they are coming' : ''}</div></div></div>`; };
  const fam = people.filter(n => n.family && n.alive), others = people.filter(n => !n.family && n.alive), dead = people.filter(n => !n.alive);
  const group = (title: string, list: string[]) => list.length ? `<div class="pgroup"><div class="label">${title} <span class="jcount">${list.length}</span></div>${list.join('')}</div>` : '';
  const chips: [PeopleFilter, string, number][] = [['all', 'All', people.length], ['family', 'Family', fam.length], ['others', 'Others', others.length], ['remember', 'Remember you', rem.length], ['dead', 'The dead', dead.length]];
  const bar = `<div class="ptabs">${chips.filter(([k, , n]) => k === 'all' || n > 0).map(([k, label]) => `<button class="${pf === k ? 'on' : ''}" data-pf="${k}">${label}</button>`).join('')}</div>`;
  const show = (k: PeopleFilter) => pf === 'all' || pf === k;
  const body = (show('family') ? group('Family', fam.map(row)) : '') + (show('others') ? group('People I know', others.map(row)) : '')
    + (show('remember') ? group('Those who remember you', rem.map(remRow)) : '') + (show('dead') ? group('The dead', dead.map(row)) : '');
  return card + bar + (body || '<p class="muted">No one.</p>');
}
const yearsAgo = (s: GameState, t: number) => { const y = Math.floor((s.t - t) / 12); return y < 1 ? 'this year' : y === 1 ? 'a year ago' : `${y} years ago`; };
/** The Bag (update 055, option 1): the whole screen is what you carry. Its name and how full it is, the purse, filter tabs,
 *  big tiles; tapping one slides its card up from the bottom. What you wear lives on the Self sheet; tapping a worn thing
 *  there opens this window with that thing's card ("worn:<slot>", "pet", "pet:<n>"), so taking it off still works here. */
export function belongingsPanel(s: GameState, sel = '', filter = 'all') {
  const c = s.char, box = containerOf(s), bag = bagOf(s), used = slotsUsed(s);
  const pet = petOf(s);
  // what was tapped: its card, with what you can do with it
  let detail = '';
  if (sel.startsWith('worn:')) { const slot = sel.slice(5) as Slot, id = c.gear?.[slot], g = id ? GEAR[id] : undefined;
    if (g) detail = itemCard(g.look || g.img, g.name, plain(s, `${gearGrade(g)} · ${SLOT_NAME[slot]} · worn${whyNot(s, g) ? ` · ${whyNot(s, g)}` : ''}`), plain(s, g.desc), gearLine(g), `<button data-takeoff="${slot}">Take it off</button>`); }
  else if (sel === 'pet' && pet) detail = petCard(s, pet);
  else if (sel.startsWith('pet:')) { const i = +sel.slice(4), o = (c.pets || [])[i]; if (o) detail = petCard(s, o, `<button data-callpet="${i}">Take ${esc(o.name)} with you</button>`); }
  else if (sel) { const e = bag.find(x => x.key === sel);
    if (e) { const gi = e.key.startsWith('gear:') ? c.kit?.[+e.key.split(':')[1]] : undefined, g = gi ? GEAR[gi] : undefined;
      detail = itemCard(g?.look || e.img, e.name + (e.n > 1 ? ` ×${e.n}` : ''), [e.grade, e.note].filter(Boolean).join(' · '), e.desc, g ? gearLine(g) : '', `${gi ? `<button data-wear="${esc(gi)}">Wear it</button>` : ''}${e.fixed ? '' : `<button data-drop="${esc(e.key)}">Leave it behind</button>`}`); } }
  const stonesName = hasUnlock(s, { kind: 'ui_label', target: 'stones' }) || knowsStones(s) ? 'spirit stones' : 'warm white stones';
  const purse = `<div class="bag-purse"><span class="coin" title="Copper coins">${c.coins} <small>copper</small></span>${c.stones ? `<span class="coin stone" title="${stonesName}">${c.stones} <small>${stonesName}</small></span>` : ''}</div>`;
  const head = `<div class="bag-top"><img src="${img(box.img)}" alt="" onerror="this.remove()"><div class="bag-what"><b>${esc(box.name[0].toUpperCase() + box.name.slice(1))}</b><div class="bagbar"><i style="width:${Math.min(100, used / box.slots * 100)}%"></i></div><small>${used} of ${box.slots} places taken</small></div>${purse}</div>`;
  const kinds = INV_KINDS.filter(([k]) => k === 'all' || bag.some(e => e.key.startsWith(`${k}:`)));
  const f = kinds.some(([k]) => k === filter) ? filter : 'all';
  const shown = f === 'all' ? bag : bag.filter(e => e.key.startsWith(`${f}:`));
  const tiles = shown.map(e => `<button class="bagtile${sel === e.key ? ' sel' : ''}${e.key.startsWith('gear:') ? ' wear' : ''}" data-sel="${esc(e.key)}"><img src="${img(e.img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">${e.n > 1 ? `<span class="bagn">${e.n}</span>` : ''}${e.slots > 1 ? `<span class="bagsl">${e.slots} places</span>` : ''}<div class="bagname">${esc(e.name)}</div>${e.note ? `<div class="bagnote">${esc(e.note)}</div>` : ''}</button>`).join('');
  const empty = f === 'all' ? '<div class="bagtile emptyslot"></div>'.repeat(Math.max(0, Math.min(48, box.slots - used))) : '';
  const chips = `<div class="bag-tabs">${kinds.map(([k, label]) => `<button class="${k === f ? 'on' : ''}" data-invf="${k}">${label}</button>`).join('')}</div>`;
  // carried another way: the breathing method by heart, companions, palaces inside you, marks on the body
  const marks = c.items.filter(i => /finger/i.test(i));
  const mg = c.manual && MANUALS[c.manual] ? methodGrade(MANUALS[c.manual]) : null;
  const way = c.manual ? `<div class="row"><span>${c.manual === 'tornPage' ? 'The drawings on the torn page' : isConfirmed(s, 'cult.qi') && MANUALS[c.manual] && ![...TERMS].some(w => MANUALS[c.manual!].name.includes(w) && !knowsTerm(s, w)) ? esc(MANUALS[c.manual].name) : 'The way you breathe'}${mg ? ` <i class="muted">(${gradeLine('method', mg.rank, mg.quality)})</i>` : ''}</span><b>by heart</b></div>` : '';
  const beast = pet ? `<button class="bagtile pettile${sel === 'pet' ? ' sel' : ''}" data-sel="pet"><img src="${img(stageOf(pet).img)}" alt="" onerror="this.style.visibility='hidden'"><div class="bagname">${esc(pet.name)}</div><div class="bagnote">${esc(pet.kind)}</div></button>` : '';
  const others = (c.pets || []).map((o, i) => { const ln = PET_LINES[(o.line || 'cat') as keyof typeof PET_LINES]; const st = ln?.stages[o.stage || 0]; return `<button class="bagtile pettile${sel === `pet:${i}` ? ' sel' : ''}" data-sel="pet:${i}"><img src="${img(st?.img || 'pet-cat-1')}" alt="" onerror="this.style.visibility='hidden'"><div class="bagname">${esc(o.name)}</div><div class="bagnote">waiting</div></button>`; }).join('');
  const held = (c.palaces || []).map((p, i) => `<div class="row"><span>${esc(p.name)}</span><b>${isConfirmed(s, 'cult.palaces') ? `palace ${i + 1}` : 'inside you'}</b></div>`).join('');
  const other = way || beast || others || held || marks.length ? `<div class="label">Carried another way</div>${beast || others ? `<div class="baggrid small">${beast}${others}</div>` : ''}${way}${held}${marks.map(m => `<div class="row"><span>${esc(m)}</span><b>on your body</b></div>`).join('')}` : '';
  return `<div class="inv-head"><h2>The Bag</h2><button class="inv-close" data-a="invclose">✕ Close</button></div>
    ${head}${kinds.length > 2 ? chips : ''}
    ${tiles || empty ? `<div class="baggrid">${tiles}${empty}</div>` : '<p class="muted">Empty hands.</p>'}
    ${other}
    <p class="muted small bag-hint">Tap anything to look at it closely. What you wear is on your Self page.</p>
    ${detail ? `<div class="bag-detail">${detail}</div>` : ''}`;
}
const INV_KINDS: [string, string][] = [['all', 'All'], ['gear', 'To wear'], ['pill', 'Pills'], ['herb', 'Herbs'], ['tal', 'Talismans'], ['scroll', 'Slips'], ['item', 'Keepsakes']];
const gearLine = (g: GearDef) => [g.power ? `attack ${g.power > 0 ? '+' : ''}${Math.round(g.power * 100)}%` : '', g.guard ? `guard +${Math.round(g.guard * 100)}%` : '', g.speed ? `speed ${g.speed > 0 ? '+' : ''}${Math.round(g.speed * 100)}%` : '', g.health ? `health +${g.health}` : ''].filter(Boolean).join(' · ');
/** Your companion, closely (update 035). The potential is never shown as a number: only whether it has stopped growing. */
function petCard(s: GameState, b: NonNullable<ReturnType<typeof petOf>>, actions = '') {
  const ln = lineOf(b), st = stageOf(b), n = (b.stage || 0) + 1, age = petAge(s, b);
  const bond = (b.bond ?? 60) >= 80 ? 'would die for you' : (b.bond ?? 60) >= 50 ? 'trusts you' : (b.bond ?? 60) >= 25 ? 'puts up with you' : 'is thinking about leaving';
  const grow = atCeiling(b) ? 'It has grown as far as it ever will.' : `It could still grow. It grows on ${ln.grows}.`;
  const life = st.years ? `${age} of about ${st.years} years` : `${age} years; it does not age`;
  return itemCard(st.img, `${b.name}, ${b.kind}`, `${rankName('beast', tierOf(levelFromPower(b.power)))} · stage ${n} of ${ln.stages.length} · ${bond}`, `${ln.abilityText[b.stage || 0]} ${grow}`, `strength ${b.power} · health ${Math.max(0, b.hp ?? 0)} / ${b.maxHp ?? 0} · ${life}`, actions);
}
function itemCard(image: string, name: string, note: string, desc: string, effect: string, actions: string) {
  return `<div class="itemcard${image.startsWith('outfit-') ? ' tall' : ''}"><button class="ic-close" data-sel="">✕</button><img src="${img(image)}" alt="" onerror="this.style.visibility='hidden'"><div class="ic-body"><b>${esc(name[0].toUpperCase() + name.slice(1))}</b>${note ? `<div class="muted">${esc(note)}</div>` : ''}<p>${esc(desc)}</p>${effect ? `<div class="ic-eff">${esc(effect)}</div>` : ''}<div class="ic-act">${actions}</div></div></div>`;
}
/** The Places tab (update 031): everywhere this life has been or heard of. Tap one for what you know of it. */
export function placesPanel(s: GameState, sel = '') {
  const ids = Object.keys(PLACES).filter(id => visitOf(s, id) || knows(s, PLACES[id].know));
  // a place only heard of goes by how the rumour begins (the journal already shows the whole rumour)
  const heardAs = (id: string) => { const st = statusOf(s, PLACES[id].know), d = KNOWLEDGE.find(x => x.id === PLACES[id].know); const txt = st && st !== 'false' && d ? d.text[st] : ''; const head = txt.split(/[.,;:!?]/)[0].replace(/^"|"$/g, '').trim(); return head && head.length <= 44 ? head : 'a place people talk about'; };
  const nameOf = (id: string) => (visitOf(s, id) || isConfirmed(s, PLACES[id].know)) ? PLACE_NAMES[id] || id : heardAs(id);
  const line = (id: string) => { const v = visitOf(s, id);
    return id === s.location ? 'you are here' : v ? `been ${v.n === 1 ? 'once' : `${v.n} times`} · last at ${ageAt(s, v.last)}` : 'only heard of it'; };
  const card = sel && ids.includes(sel) ? placeCard(s, sel, nameOf(sel)) : '';
  const rows = ids.sort((a, b) => (visitOf(s, b)?.last ?? -1) - (visitOf(s, a)?.last ?? -1)).map(id => `<div class="place${sel === id ? ' sel' : ''}"><img src="${img(PLACES[id].img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><button class="pname" data-plsel="${id}">${esc(nameOf(id))}</button><div class="muted small">${esc(line(id))}</div></div></div>`).join('');
  return card + (rows || '<p class="muted">Nowhere yet.</p>');
}
/** Every word the journal keeps hidden until learned. */
const TERMS = new Set(KNOWLEDGE.flatMap(d => d.revealsTerms || []));
const ageAt = (s: GameState, t: number) => `age ${Math.floor((s.char.ageMonths - (s.t - t)) / 12)}`;
const AIR = (d: number) => d >= 2 ? 'so thick with qi it is hard to breathe slowly' : d >= 1.2 ? 'rich: qi comes to you here almost by itself' : d >= 0.8 ? 'good for breathing qi in' : d >= 0.4 ? 'thin' : 'nearly empty of qi';
function placeCard(s: GameState, id: string, name: string) {
  const p = PLACES[id], v = visitOf(s, id), k = statusOf(s, p.know), def = KNOWLEDGE.find(d => d.id === p.know);
  const row = (h: string, body: string) => body ? `<div class="pc-row"><span>${h}</span><div>${body}</div></div>` : '';
  const know = def && k && k !== 'false' ? `${esc(def.text[k])}${k === 'rumor' ? ' <i class="muted">(only rumour)</i>' : k === 'believed' ? ' <i class="muted">(I believe)</i>' : ''}` : '';
  const been = id === s.location ? `You are here. First came at ${ageAt(s, v?.first ?? s.t)}.` : v ? `${v.n === 1 ? 'Once' : `${v.n} times`}: first at ${ageAt(s, v.first)}, last at ${ageAt(s, v.last)}.` : 'Never. You have only heard of it.';
  const air = v && knowsTerm(s, 'qi') ? `The air is ${AIR(DENSITY[id] ?? 0.25)}.` : '';
  const ppl = Object.values(s.npcs).filter(n => n.met && n.place === id);
  const living = ppl.filter(n => n.alive).map(n => `<button class="pname" data-psel-go="${esc(n.id)}">${esc(n.name)}</button>`).join(', ');
  const graves = ppl.filter(n => !n.alive && n.heard).map(n => esc(n.name)).join(', ');
  const done = s.chronicle.filter(e => e.where === id).slice(-6).reverse().map(e => `<li>Age ${e.age}: ${esc(e.text)}</li>`).join('');
  const sold = v ? (SHOP[id] || []).map(g => esc(GEAR[g].name)).join(', ') : '';
  return `<div class="itemcard profile place-card"><button class="ic-close" data-plsel="">✕</button><img class="wide" src="${img(p.img)}" alt="" onerror="this.remove()"><div class="ic-body">
    <b>${esc(name)}</b><div class="muted">${(v || isConfirmed(s, p.know)) && (!TERMS.has(p.land) || knowsTerm(s, p.land)) ? esc(p.land) : ''}</div>
    ${row('Known', know)}${row('Been', been)}${row('Air', air)}${row('People', living)}${row('Graves', graves)}${row('Sold', sold)}
    ${row('Your days', done ? `<ul>${done}</ul>` : '')}
  </div></div>`;
}
export function chroniclePanel(s: GameState) {
  return s.chronicle.slice().reverse().map(e => `<div class="chron"><span>Age ${e.age}</span> · ${esc(e.text)}</div>`).join('') || '<p class="muted">Nothing worth writing down. Yet.</p>';
}
export { rootLight };
export { journalPanel, journalList, emptyFilter, type JournalFilter } from './journal/journal';
/** Fighting skill as the character would put it. */
function fists(m: number) {
  return m < 10 ? 'You know which end of a fist to use.' : m < 25 ? 'You can hold your own in a brawl.' : m < 45 ? 'Trained. Most village toughs would lose to you.' : m < 70 ? 'Few mortals can stand against you.' : 'A master of the mortal fighting arts.';
}

// ---------- the map (update 052) ----------
/** A place as the character would name it: its name once known, else how the rumour begins. */
export function placeLabel(s: GameState, id: string) {
  if (!PLACES[id]) return PLACE_NAMES[id] || id;
  if (visitOf(s, id) || isConfirmed(s, PLACES[id].know) || id === s.location) return PLACE_NAMES[id] || id;
  const st = statusOf(s, PLACES[id].know), d = KNOWLEDGE.find(x => x.id === PLACES[id].know);
  const txt = st && st !== 'false' && d ? d.text[st] : '';
  const head = txt.split(/[.,;:!?]/)[0].replace(/^"|"$/g, '').trim();
  return head && head.length <= 44 ? head : 'a place people talk about';
}
const INK: Record<string, string> = { desert: 'var(--map-sand)', sea: 'var(--map-sea)', ice: 'var(--map-ice)', marsh: 'var(--map-marsh)', plain: 'var(--map-plain)', hills: 'var(--map-hills)', lake: 'var(--map-sea)', isle: 'var(--map-plain)' };
const X = (x: number) => (x * 1.6).toFixed(1), Y = (y: number) => (y * 0.9).toFixed(1);
/** The land, drawn in ink: soft blotted shapes, brushed peaks, a river line. */
function terrainSvg(m: MapDef) {
  const land = m.terrain.filter(f => f.k !== 'mount' && f.k !== 'river'), lines = m.terrain.filter(f => f.k === 'mount' || f.k === 'river');
  const draw = (fs: Terrain[]) => fs.map((f, i) => {
    if (f.k === 'mount') {
      const offs = [[0, 0], [-0.8, 0.5], [0.9, 0.6], [-0.4, -0.7], [0.6, -0.6], [-1, -0.1], [1, 0.1], [0.2, 0.9]];
      return offs.slice(0, Math.max(1, f.n)).map(([dx, dy]) => { const x = f.at[0] + dx * f.r, y = f.at[1] + dy * f.r * 0.8;
        return `<path d="M${X(x - 1.6)} ${Y(y + 1.4)} L${X(x)} ${Y(y - 2.6)} L${X(x + 1.6)} ${Y(y + 1.4)}" class="mt"/>`; }).join('');
    }
    if (f.k === 'river') return `<polyline points="${f.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}" class="rv"/>`;
    return `<polygon points="${f.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}" fill="${INK[f.k]}" class="ld ld-${f.k}" data-i="${i}"/>`;
  }).join('');
  return `<svg viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="ink" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3.2"/><feGaussianBlur stdDeviation="0.5"/></filter><filter id="brush"><feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="0.6"/></filter></defs><g filter="url(#ink)">${draw(land)}</g><g filter="url(#brush)">${draw(lines)}</g></svg>`;
}
/** The map window: the maps you have, the land, the places you know, and the way there from here. */
export function mapPanel(s: GameState, mapId: string, sel: string, journey: string) {
  const open = MAPS.filter(m => m.opens(s));
  const m = open.find(x => x.id === mapId) || open.find(x => x.marks[s.location] && !x.marks[s.location].group) || open[0];
  const tabs = open.length > 1 ? `<div class="maptabs">${open.map(x => `<button data-maptab="${x.id}" class="${x.id === m.id ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>` : '';
  const here = Object.entries(m.marks).filter(([id, mk]) => mk.group === 'map' ? open.some(x => x.id === MAP_MARKS[id]) : knownPlace(s, id));
  const spots = Object.entries(m.spots || {}).filter(([, sp]) => knows(s, sp.know));
  // a place known only from a dream of another life (Map of Dreams, step 2d): fainter than a rumour
  const dreamt = (id: string) => { const k = ATLAS[id]?.know || PLACES[id]?.know, r = k ? s.knowledge.records[k] : undefined; return !!r && r.status === 'rumor' && r.sources.every(x => x.type === 'past_life'); };
  const cls = (id: string) => (id === s.location ? 'here' : visitOf(s, id) ? 'been' : dreamt(id) ? 'heard dream' : 'heard');
  const marks = here.map(([id, mk]) => mk.group === 'map'
    ? `${mk.planet ? `<img class="planet" src="${img(mk.planet)}" alt="" style="left:${mk.x}%;top:${mk.y}%;width:${(mk.size || 8) * 2.6}%">` : ''}<button class="mk mapmk${mk.planet ? ' onplanet' : ''}" style="left:${mk.x}%;top:${mk.y}%" data-maptab="${MAP_MARKS[id]}"><i></i><span>${esc(MAPS.find(x => x.id === MAP_MARKS[id])!.name)}</span></button>`
    : `${mk.planet ? `<img class="planet" src="${img(mk.planet)}" alt="" style="left:${mk.x}%;top:${mk.y}%;width:${(mk.size || 8) * 2.6}%">` : ''}<button class="mk ${cls(id)}${mk.planet ? ' onplanet' : ''}${sel === id ? ' sel' : ''}${journey === id ? ' goal' : ''}" style="left:${mk.x}%;top:${mk.y}%" data-mapsel="${id}"><i></i><span>${esc(placeLabel(s, id))}</span></button>`).join('')
    + spots.map(([id, sp]) => `<button class="mk spot${sel === `spot:${id}` ? ' sel' : ''}" style="left:${sp.x}%;top:${sp.y}%" data-mapsel="spot:${id}"><i></i><span>${esc(sp.name)}</span></button>`).join('');
  // the card for what you tapped
  let card = '';
  if (sel) {
    const spot = sel.startsWith('spot:') ? m.spots?.[sel.slice(5)] : undefined, dest = spot ? spot.from : sel;
    const name = spot ? spot.name : placeLabel(s, sel), plan = planTo(s, dest);
    const st = PLACES[dest] ? statusOf(s, PLACES[dest].know) : undefined, def = PLACES[dest] ? KNOWLEDGE.find(d => d.id === PLACES[dest].know) : undefined;
    const known = spot ? `It lies near ${esc(placeLabel(s, dest))}. From there, it is something you can do.` : def && st && st !== 'false' ? `${esc(def.text[st])}${st === 'rumor' ? (dreamt(dest) ? ' <i class="muted">(a dream from another life)</i>' : ' <i class="muted">(only rumour)</i>') : ''}` : '';
    const via = plan.route && plan.route.length > 1 ? ` By way of ${plan.route.slice(0, -1).map(r => esc(placeLabel(s, r.to))).join(', ')}.` : '';
    const long = plan.months ? `About ${plan.months} month${plan.months > 1 ? 's' : ''} on the road, if nothing goes wrong.${via}` : '';
    card = `<div class="mapcard"><b>${esc(name)}</b>${known ? `<div class="small">${known}</div>` : ''}
      ${dest === s.location && !spot ? '<div class="muted small">You are here.</div>' : plan.ok ? `<div class="small">${long}</div><div class="pact"><button data-go="${esc(plan.choiceId!)}" data-dest="${esc(dest)}">Set out</button></div>` : `<div class="muted small">${esc(plan.why || '')}${plan.route && plan.why ? ` ${via}` : ''}</div>`}</div>`;
  }
  const glim = (m.glimmers || []).map(([x, y, sz]) => `<i class="glimmer" style="left:${x}%;top:${y}%;width:${sz}%"></i>`).join('');
  const fog = Object.entries(m.marks).filter(([id, mk]) => !mk.group && !knownPlace(s, id)).map(([, mk]) => `<i class="fog" style="left:${mk.x}%;top:${mk.y}%"></i>`).join('');
  const list = here.filter(([, mk]) => mk.group !== 'map').map(([id]) => `<button class="maprow ${cls(id)}${sel === id ? ' sel' : ''}" data-mapsel="${id}">${esc(placeLabel(s, id))}<span class="muted small">${id === s.location ? 'you are here' : visitOf(s, id) ? 'been there' : 'only heard of it'}</span></button>`).join('');
  const goal = journey && journey !== s.location ? `<div class="small mapgoal">On the way to ${esc(placeLabel(s, journey))}. <button data-a="journeystop">Stop the journey</button></div>` : '';
  return `<div class="inv-head"><h2>${esc(m.name)}</h2><button class="inv-close" data-a="invclose">✕ Close</button></div>${tabs}${goal}
    <div class="mapbox${m.img ? ' painted' : ''}">${m.img ? `<img class="mapimg" src="${img(m.img)}" alt="" draggable="false">` : terrainSvg(m)}${fog}${glim}${m.title ? `<div class="maptitle" style="left:${m.title.x}%;top:${m.title.y}%">${esc(m.name)}</div>` : ''}${marks}</div>${card}<div class="maplist">${list}</div>`;
}
