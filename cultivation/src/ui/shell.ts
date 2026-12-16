// THE NEW SCREEN (update 055). Pure HTML renderers, no DOM access, so they can be tested.
// Layout and functions after the reference game the project was given (a header card, the moment as a framed card with
// its choices inside, a bar of big buttons at the bottom, a character sheet with the body in the middle and the worn
// things around it, a breakthrough screen with what changed). Our own look: dark lacquer, gold edges, ink.
// The knowledge rules still hold everywhere: every label comes from the same gated helpers as the old panels.
import { ageYears, type GameState, type Npc } from '../engine/state';
import { qiView, placeName, statusPanel, esc, relationOf } from './render';
import { FACE_LIBRARY } from '../data/attire';
import { faceOf } from '../data/portraits';
import { bgById } from '../data/backgrounds';
import { GEAR, SLOTS, SLOT_NAME, gearStats, plain, type Slot } from '../data/gear';
import { FOES, playerPower, playerSpeed } from '../engine/combat';
import { hasUnlock, knowsTerm } from '../engine/knowledge';
import { knowsStones } from '../engine/words';
import { regardOf, fearOf } from '../engine/standing';
import { petOf, stageOf } from '../data/pets';
import { HUB, WAITS } from '../data/scenes/flow';
import { bodyTitle } from '../data/body';

const img = (key: string) => `img/${key}.webp`;
const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);

// ---------- your own face ----------
const SECT_THEME: Record<string, string> = { coldpine: 'coldpine', crimson: 'crimson', hollowbell: 'monk', blacksilk: 'blacksilk', sunhall: 'sun', corpsecourt: 'corpse', hengcourt: 'heng' };
/** Your face, from the shared portrait library: by sex, the age your face shows, and what you are (a child; a sect's
 *  colours; a cultivator; a mortal's means). */
export function myFace(s: GameState): string {
  const c = s.char, x = c.sex === 'female' ? 'f' : 'm', age = ageYears(s);
  if (age < 14) return `gf-child-${x}`;
  const cult = c.realm !== 'mortal' || (c.body?.level || 0) >= 1;
  const looks = !cult || age <= 20 ? age : 20 + (age - 20) * (inDeep(s) ? 0.15 : c.realm === 'foundation' ? 0.3 : 0.6);
  const group = s.sect && SECT_THEME[s.sect.id] ? SECT_THEME[s.sect.id] : cult ? 'cplain' : c.coins >= 300 ? 'rich' : ['orphan'].includes(c.background) ? 'poor' : 'plain';
  const band = looks < 32 ? 'y' : looks < 55 && ['plain', 'poor', 'rich'].includes(group) ? 'm' : 'o';
  const key = `gf-${group}-${x}-${band}`;
  return FACE_LIBRARY.has(key) ? key : FACE_LIBRARY.has(`gf-${group}-${x}-y`) ? `gf-${group}-${x}-y` : `gf-plain-${x}-y`;
}
const inDeep = (s: GameState) => s.char.realm === 'core' || (s.char.core || 0) > 0;

/** What you are, in one short line under your face. */
function rankLine(s: GameState) {
  if (s.sect) return s.sect.rank;
  const b = s.char.background ? bgById(s.char.background) : undefined;
  return b ? b.name : '';
}
function purse(s: GameState) {
  const c = s.char, stones = c.stones > 0 ? `<span class="coin stone" title="${hasUnlock(s, { kind: 'ui_label', target: 'stones' }) || knowsStones(s) ? 'Spirit stones' : 'Warm white stones'}">${c.stones}</span>` : '';
  return `<span class="coin" title="Copper coins">${c.coins}</span>${stones}`;
}

/** Line icons for the bar and the header, drawn in the gold (no coloured emoji). */
const ICON: Record<string, string> = {
  self: '<path d="M12 3a9 9 0 1 0 0 18 4.5 4.5 0 0 1 0-9 4.5 4.5 0 0 0 0-9z"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="12" cy="16.5" r="1.3" fill="none"/><circle cx="12" cy="12" r="9"/>',
  bag: '<path d="M8 7c0-2 1.8-3.5 4-3.5S16 5 16 7"/><path d="M5.5 9.5c0-1.3 1-2.5 2.5-2.5h8c1.5 0 2.5 1.2 2.5 2.5L18 18.5c0 1.4-1.1 2.5-2.5 2.5h-7C7.1 21 6 19.9 6 18.5z"/><path d="M9.5 12.5h5"/>',
  time: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9"/><path d="M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.4c2.9-.4 5.5 1.7 5.5 5.6"/>',
  journal: '<path d="M6 4h11a2 2 0 0 1 2 2v12"/><path d="M6 4a2 2 0 0 0-2 2v1h3"/><path d="M7 7v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1H11v1a2 2 0 0 1-4 0"/><path d="M10 9h6M10 12h6M10 15h4"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const svg = (k: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="svg-i">${ICON[k]}</svg>`;

// ---------- the header card ----------
export function headerCard(s: GameState) {
  const c = s.char;
  if (!c.background) return `<header class="hc"><div class="hc-main"><div class="hc-name">${esc(c.name || '…')}</div><div class="hc-sub">Not yet born</div></div></header>`;
  const q = qiView(s), hp = Math.max(0, Math.min(100, 100 * c.health / c.maxHealth));
  const body = c.body?.method && c.body.level ? bodyTitle(c.body.level) : '';
  const realm = q ? q.label : body || 'Mortal';
  return `<header class="hc">
    <button class="hc-face" data-a="stats" title="Your self (C)"><img src="${img(myFace(s))}" alt="" onerror="this.style.visibility='hidden'"><span class="hc-rank">${esc(rankLine(s))}</span></button>
    <div class="hc-main">
      <div class="hc-top"><span class="hc-name">${esc(c.name)}</span><span class="hc-icons"><button class="ico" data-a="map" title="Map (M)">${svg('map')}</button><button class="ico" data-a="menu" title="Menu">${svg('menu')}</button></span></div>
      <div class="hc-realm"><span class="hc-rl">${esc(cap(realm))}${q?.wall ? `<i> · ${esc(q.wall)}</i>` : ''}</span><span class="hc-age">age ${ageYears(s)}</span></div>
      <div class="hbar qi" title="${esc(q ? q.head : '')}"><i style="width:${q ? q.pct : 0}%"></i></div>
      <div class="hc-row">
        <div class="hc-hp" title="Health ${c.health} / ${c.maxHealth}"><span>♥ ${c.health}<small>/${c.maxHealth}</small></span><div class="hbar hp"><i style="width:${hp}%"></i></div></div>
        <div class="hc-purse">${purse(s)}</div>
      </div>
      <div class="hc-where">${esc(placeName(s))}${c.injuredMonths ? ' · <b class="hurt">hurt</b>' : ''}</div>
    </div>
  </header>`;
}

// ---------- the moment, as a card ----------
export type Kind = 'place' | 'people' | 'fight' | 'danger' | 'heaven' | 'sect' | 'fate' | 'death' | 'birth';
export function kindOf(s: GameState): Kind {
  const id = s.scene.id;
  if (s.dead || id === 'death') return 'death';
  if (s.combat || id === 'fight') return 'fight';
  if (id.startsWith('create') || id.startsWith('open.')) return 'birth';
  if (id === HUB[s.location]) return id.startsWith('sect.') ? 'sect' : 'place';
  if (/^(gc|ns|fg|trib|hd)\.|wave|tribulation|heart/.test(id)) return 'heaven';
  if (/^(eye|ev\.raid|ev\.ashes)|ambush|raid/.test(id)) return 'danger';
  if (id.startsWith('p.') || personOf(s)) return 'people';
  if (id.startsWith('sect') || id.startsWith('sc.')) return 'sect';
  return 'fate';
}
/** Each kind of moment has a seal (one character in red paste, like the seals on the paintings) and a word. */
const TAG: Record<Kind, [string, string]> = { place: ['地', 'Here'], people: ['人', 'People'], fight: ['戰', 'Encounter'], danger: ['危', 'Danger'], heaven: ['天', 'Heaven'], sect: ['宗', 'Sect'], fate: ['命', 'Fate'], death: ['終', 'The end'], birth: ['生', 'A life begins'] };
/** The person this moment is with, if it is with someone. */
export function personOf(s: GameState): Npc | undefined {
  const id = s.scene.data?.id ?? s.scene.data?.npc ?? s.combat?.npcId;
  const n = typeof id === 'string' ? s.npcs[id] : undefined;
  return n && n.met ? n : undefined;
}
function feelOf(s: GameState, n: Npc) {
  const f = fearOf(s, n), o = regardOf(s, n);
  return f >= 40 && o < 25 ? 'afraid of you' : o >= 60 ? 'trusts you' : o >= 25 ? 'likes you' : o > -10 ? 'indifferent' : o > -40 ? 'dislikes you' : 'hates you';
}
/** The top of the card: who it is with, or what it is. */
function cardHead(s: GameState, kind: Kind) {
  const n = personOf(s);
  if (n) { const o = regardOf(s, n), lvl = o >= 60 ? 4 : o >= 25 ? 3 : o > -10 ? 2 : o > -40 ? 1 : 0;
    return `<div class="ec-with"><img src="${img(n.alive ? faceOf(s, n) : (n.seenFace || faceOf(s, n)))}" alt="" onerror="this.style.visibility='hidden'"><div><small>with</small><b>${esc(n.name)}</b><em>${esc(relationOf(s, n))}</em>${n.alive ? `<div class="pfeel f${lvl}"><span class="dots"><i></i><i></i><i></i><i></i><i></i></span><span>${esc(feelOf(s, n))}</span></div>` : ''}</div></div>`; }
  if (kind === 'place' || kind === 'sect') return `<div class="ec-title">${esc(placeName(s))}</div>`;
  return '';
}
/** The fight, drawn: what you face and how it stands, how you stand. Words for them, numbers only for you. */
function fightBlock(s: GameState) {
  const c = s.combat; if (!c) return '';
  const f = FOES[c.foe], n = c.npcId ? s.npcs[c.npcId] : undefined;
  const pic = f?.img ? img(f.img) : n ? img(faceOf(s, n)) : '';
  const r = c.hp / c.maxHp, state = r > 0.8 ? 'unhurt' : r > 0.55 ? 'bleeding' : r > 0.3 ? 'badly hurt' : 'barely standing';
  const me = Math.max(0, Math.min(100, 100 * s.char.health / s.char.maxHealth));
  return `<div class="fight">${pic ? `<img class="fight-img${n && !f?.img ? ' face' : ''}" src="${pic}" alt="" onerror="this.remove()">` : ''}
    <div class="fbar foe"><span>${esc(cap(c.name))}</span><em>${state}</em><div class="hbar foe"><i style="width:${Math.round(r * 100)}%"></i></div></div>
    <div class="fbar me"><span>You</span><em>${s.char.health} / ${s.char.maxHealth}</em><div class="hbar hp"><i style="width:${me}%"></i></div></div>
    <div class="fround">Exchange ${c.round}</div></div>`;
}
/** The card: its frame by kind, who or what, the passage since your last choice, and the choices. */
export function eventCard(s: GameState, passage: string, choices: string) {
  const kind = kindOf(s);
  return `<section class="ec k-${kind}" id="card">
    ${kind === 'fight' || kind === 'danger' || kind === 'death' ? '<i class="ec-splat" aria-hidden="true"></i>' : ''}
    <div class="ec-tag"><span class="seal">${TAG[kind][0]}</span><span>${TAG[kind][1]}</span></div>${cardHead(s, kind)}
    ${kind === 'fight' ? fightBlock(s) : ''}
    <div class="ec-body">${passage}</div>
    <div class="ec-choices" id="choices">${choices}</div>
  </section>`;
}

// ---------- the bar at the bottom ----------
export function dock(s: GameState, canWait: boolean, waitOpen: boolean, unseen: number) {
  const pick = waitOpen ? `<div class="waitpick">${WAITS.map(([m, t]) => `<button data-wait="${m}">${esc(cap(t))}</button>`).join('')}<p>Stops at the first thing that happens.</p></div>` : '';
  return `${pick}<nav class="dock">
    <button data-a="stats"><span class="di">${svg('self')}</span><span>Self</span></button>
    <button data-a="inv"><span class="di">${svg('bag')}</span><span>Bag</span></button>
    <button class="dock-time${waitOpen ? ' on' : ''}" data-a="time" ${canWait ? '' : 'disabled'} title="${canWait ? 'Let time pass' : 'Not now'}"><span class="di">${svg('time')}</span><span>Time</span></button>
    <button data-a="people"><span class="di">${svg('people')}</span><span>People</span></button>
    <button data-a="panel"><span class="di">${svg('journal')}</span><span>Journal</span>${unseen ? `<b class="badge-n">${unseen}</b>` : ''}</button>
  </nav>`;
}

// ---------- the character sheet ----------
export function characterSheet(s: GameState) {
  const c = s.char, gs = gearStats(s), pet = petOf(s);
  const robe = c.gear?.body ? GEAR[c.gear.body] : undefined;
  const figure = robe?.look ? `<img class="cs-fig tall" src="${img(robe.look)}" alt="">` : `<img class="cs-fig" src="${img(myFace(s))}" alt="">`;
  const slot = (sl: Slot) => { const g = c.gear?.[sl] ? GEAR[c.gear[sl]!] : undefined;
    return `<button class="cs-slot${g ? ' on' : ''}" ${g ? `data-wornsel="worn:${sl}"` : 'data-a="inv"'} title="${esc(g ? g.name : SLOT_NAME[sl])}">${g ? `<img src="${img(g.img)}" alt="">` : '<span class="cs-empty"></span>'}<b>${esc(SLOT_NAME[sl])}</b><small>${esc(g ? plain(s, g.name) : 'nothing')}</small></button>`; };
  const petSlot = pet ? `<button class="cs-slot on" data-wornsel="pet"><img src="${img(stageOf(pet).img)}" alt=""><b>Companion</b><small>${esc(pet.name)}</small></button>` : `<div class="cs-slot"><span class="cs-empty"></span><b>Companion</b><small>none</small></div>`;
  const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;
  const stats = `<div class="cs-stats"><div><span>Attack</span><b>${Math.round(playerPower(s))}</b>${gs.power ? `<i>${pct(gs.power)}</i>` : ''}</div><div><span>Guard</span><b>${Math.round(gs.guard * 100)}%</b></div><div><span>Speed</span><b>${Math.round(playerSpeed(s))}</b>${gs.speed ? `<i>${pct(gs.speed)}</i>` : ''}</div><div><span>Health</span><b>${c.health} / ${c.maxHealth}</b></div></div>`;
  const [l1, l2, r1, r2] = [SLOTS[0], SLOTS[1], SLOTS[2], SLOTS[3]];
  return `<div class="sheet-head"><h2>${esc(c.name)}</h2><button class="closebtn" data-a="stats">✕</button></div>
    <div class="cs-sub">Age ${ageYears(s)} · ${esc(rankLine(s))}</div>
    <div class="cs-doll"><div class="cs-col">${slot(l1)}${slot(l2)}</div><div class="cs-mid">${figure}</div><div class="cs-col">${slot(r1)}${slot(r2)}${petSlot}</div></div>
    ${stats}
    <div class="cs-panel">${statusPanel(s)}</div>`;
}

// ---------- a breakthrough ----------
/** Did this action take you up a realm, a stage, a core grade, a tribulation, a body level? */
export function climbed(a: GameState, b: GameState) {
  const x = a.char, y = b.char;
  const rank = (c: GameState['char']) => [c.realm === 'mortal' ? 0 : c.realm === 'qi' ? 1 : c.realm === 'foundation' ? 2 : 3, c.stage, c.core || 0, c.soul || 0, c.forged || 0];
  const ra = rank(x), rb = rank(y);
  for (let i = 0; i < ra.length; i++) if (rb[i] !== ra[i]) return rb[i] > ra[i] && rb.slice(0, i).every((v, j) => v === ra[j]);
  return (y.body?.level || 0) > (x.body?.level || 0);
}
/** The screen after a breakthrough: the new name for what you are, and what changed, before → after. */
export function breakthroughScreen(a: GameState, b: GameState) {
  const qa = qiView(a), qb = qiView(b);
  const ba = a.char.body?.level ? bodyTitle(a.char.body.level) : '', bb = b.char.body?.level ? bodyTitle(b.char.body.level) : '';
  const title = qb && qb.label !== qa?.label ? qb.label : bb && bb !== ba ? bb : qb?.label || bb || '';
  const row = (k: string, x: number, y: number) => x === y ? '' : `<div class="bt-row"><span>${k}</span><b>${x} → ${y}</b><i class="${y > x ? 'up' : 'down'}">${y > x ? '+' : ''}${y - x}</i></div>`;
  return `<div class="bt"><div class="bt-glow"></div><div class="bt-card">
    <div class="bt-sup">${knowsTerm(b, 'cultivation') ? 'Breakthrough' : 'Something gave way'}</div>
    <h2>${esc(cap(title))}</h2>
    ${row('Health', a.char.maxHealth, b.char.maxHealth)}${row('Attack', Math.round(playerPower(a)), Math.round(playerPower(b)))}${row('Speed', Math.round(playerSpeed(a)), Math.round(playerSpeed(b)))}
    <p class="bt-tap">Tap anywhere to go on</p></div></div>`;
}

// ---------- the menu ----------
export function menuSheet() {
  return `<div class="sheet-head"><h2>Menu</h2><button class="closebtn" data-a="closeall">✕</button></div>
    <div class="menu-list"><button data-a="save">Save now <small>(it also saves after every choice)</small></button><button data-a="export">Export this soul <small>(a backup file)</small></button><button data-a="title">Back to your souls</button></div>
    <p class="muted small menu-note">There is no going back to an earlier moment. What is done is done.</p>`;
}
