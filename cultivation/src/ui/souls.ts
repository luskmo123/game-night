// The soul screens (update 056; docs/REGRESSION.md §9, §11): what you see outside a life. Pure HTML renderers.
// Outside a life the SOUL is speaking (§1.6), so it may use any word it confirmed in any life; a word it never confirmed
// is not shown. Here that means: no realm names and no place names, only names, ages, lives.
import type { SoulView, Soul, PastLife } from '../save/souls';
import { soulLevel, SOUL_MAX } from '../save/souls';
import { esc } from './render';
import { realmById, realmText } from '../data/realms';
import { bestOf, realmRank } from '../engine/peak';
import type { Board, Row } from '../save/board';

const img = (key: string) => `img/${key}.webp`;
const fmtPlay = (sec = 0) => sec < 3600 ? `${Math.max(1, Math.round(sec / 60))} min` : `${(sec / 3600).toFixed(1)} h`;
const livesWord = (n: number) => `${n} ${n === 1 ? 'life' : 'lives'}`;
const MODE: Record<Soul['mode'], [string, string]> = { regression: ['輪', 'Regression'], mortal: ['凡', "Mortal's Path"] };

/** The soul screen: Continue, your souls, a new soul, and the rest. */
export function soulScreen(souls: SoulView[], lastId: string | undefined, canNew: boolean) {
  const living = (v: SoulView) => !!v.life && !v.life.dead;
  const cont = souls.find(v => v.soul.id === lastId && living(v)) || souls.find(living);
  const contCard = cont ? `<button class="cont-card" data-a="continue" data-id="${esc(cont.soul.id)}"><span class="seal">續</span>
    <span class="cc-text"><b>Continue</b><small>${esc(cont.life!.name)}, ${cont.life!.age} · the soul ${esc(cont.soul.name)}</small></span></button>` : '';
  const card = (v: SoulView) => {
    const s = v.soul, [ch, word] = MODE[s.mode], lived = s.lives.length;
    const ended = !v.life && s.mode === 'mortal' && lived > 0;
    const status = v.corrupt ? `<span class="bad">This life cannot be read: ${esc(v.corrupt)}</span>`
      : v.life ? `Living: <b>${esc(v.life.name)}</b>, ${v.life.age}`
      : ended ? 'This soul has lived its one life.' : lived ? 'Between lives.' : 'Not yet born.';
    const main = (v.life && !v.corrupt ? `<button class="primary" data-a="continue" data-id="${esc(s.id)}">Continue</button>` : '')
      + `<button class="${v.life ? '' : 'primary'}" data-a="home" data-id="${esc(s.id)}">Open the soul</button>`;
    return `<div class="soulcard m-${s.mode}">
      <div class="sc-top"><span class="seal">${ch}</span><div class="sc-name"><b>${esc(s.name)}</b><small>${word} · Soul Level ${soulLevel(s)} · ${s.remnant} Soul Remnant</small></div></div>
      <div class="sc-life">${status}</div>
      <div class="sc-meta">${livesWord(lived)} lived${v.playSeconds ? ` · this life played ${fmtPlay(v.playSeconds)}` : ''}</div>
      <div class="sc-acts">${main}<button data-a="exportsoul" data-id="${esc(s.id)}">Export</button><button class="danger" data-a="release" data-id="${esc(s.id)}">Release</button></div>
    </div>`;
  };
  return `<div class="title-screen soul-screen">
    <img class="title-img" src="${img('title')}" alt="" onerror="this.remove()">
    <h1>WITHERED BONES</h1>
    <div class="tag">The qi of the world is dying. You were born at the bottom of it.</div>
    ${contCard}
    <div class="label souls-label">Your souls <span class="jcount">${souls.length} / ${SOUL_MAX}</span></div>
    <div class="souls">${souls.map(card).join('') || '<p class="muted">No soul has come into this world yet.</p>'}</div>
    ${canNew ? '<button class="soul-new" data-a="newsoul"><span>+</span> A new soul</button>' : `<p class="muted small">There is room for ${SOUL_MAX} souls. Release one to make another.</p>`}
    <div class="title-links"><button data-a="grave">Graveyard</button><button data-a="import">Import a soul</button><button data-a="settings">Settings</button><a href="/">← Game Night</a></div>
    <input type="file" id="file" accept=".json,application/json" class="hidden">
  </div>`;
}

/** Making the soul: only its name (a soul always returns; the Mortal's Path is a slot of its own on the home). */
export function newSoulScreen() {
  return `<div class="title-screen soul-screen">
    <img class="title-img" src="${img('title')}" alt="" onerror="this.remove()">
    <h1>WITHERED BONES</h1>
    <div class="tag">The qi of the world is dying. You were born at the bottom of it.</div>
    <label class="soul-name"><span class="label">Name your soul</span><input id="soulname" maxlength="32" placeholder="A name for the soul, not for the body" autocomplete="off"></label>
    <p class="muted small">Each life has its own name. This one is the soul's. When a life ends, the soul is washed back to the beginning of the world and lives again, and keeps what it holds on to. It is how the soul is known between lives, and on the board of the highest souls.</p>
    <div class="ns-acts"><button class="primary" data-a="makesoul">Begin</button></div>
    <div class="title-links"><button data-a="import">Import a soul</button><button data-a="settings">Settings</button><a href="/">← Game Night</a></div>
    <input type="file" id="file" accept=".json,application/json" class="hidden">
  </div>`;
}

// ---------- the leaderboard (Regression step 3; REGRESSION.md §10) ----------
/** A realm in the words this soul has (§1.6): one it confirmed in any life, or stood in itself; otherwise unnamed. */
export function realmWord(soul: Soul, realm: string, stage: number) {
  if (realm === 'mortal') return 'Mortal';
  if (realmRank(realm) < 0) return '???';
  const own = bestOf(soul.lives), name = realmById(realm).name;
  const known = soul.terms.includes(name) || (realm === 'foundation' && soul.terms.includes('Foundation')) || (!!own && realmRank(own.realm) >= realmRank(realm));
  return known ? realmText(realm, stage) : '??? (a realm you have not heard of)';
}
const ordinal = (n: number) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n - 1]
  || `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
/** The board: the furthest each soul has gone. state: the board, 'loading', or why it could not be read. */
export function boardScreen(soul: Soul, mode: Soul['mode'], state: Board | 'loading' | string) {
  const row = (r: Row) => `<div class="bd-row${r.you ? ' you' : ''}"><span class="bd-n">${r.rank}</span><span class="bd-body"><b>${esc(r.name)}${r.you ? ' <small>(this soul)</small>' : ''}</b>
    <span class="bd-realm">${esc(realmWord(soul, r.realm, r.stage))}</span>
    <small>${mode === 'regression' ? `in its ${ordinal(r.life)} life, ` : ''}at the age of ${r.age}${mode === 'regression' ? ` · ${livesWord(r.lives)} ended` : ''}</small></span></div>`;
  let body: string;
  if (state === 'loading') body = '<p class="muted bd-note">Reading the stone…</p>';
  else if (typeof state === 'string') body = `<p class="muted bd-note">${esc(state)}</p>`;
  else if (!state.rows.length) body = '<p class="muted bd-note">No name is cut into this stone yet.</p>';
  else body = state.rows.map(row).join('') + (state.you ? `<div class="bd-gap">⋮</div>${row(state.you)}` : '')
    + `<p class="muted bd-note">${state.total} ${state.total === 1 ? 'soul' : 'souls'} in all. The furthest step first; ${mode === 'regression' ? 'then fewer lives; ' : ''}then the younger age.</p>`;
  const tab = (m: Soul['mode'], label: string) => `<button data-mode="${m}" class="${m === mode ? 'on' : ''}">${label}</button>`;
  return `<div class="title-screen soul-screen board-screen">
    <div class="rk-sup">The Stone of Names</div>
    <h1 class="small-h">How far the souls have gone</h1>
    <p class="tag">Every soul in this world, by the furthest step it ever stood on. What ${esc(soul.name)} has never heard of has no name here.</p>
    <div class="tabs bd-tabs">${tab('regression', 'Regression')}${tab('mortal', "The Mortal's Path")}</div>
    <div class="bd-list">${body}</div>
    <button class="back" data-a="back">← Back</button>
  </div>`;
}

/** The lives a soul has lived, newest first. */
export function pastLivesScreen(soul: Soul) {
  const row = (l: PastLife, i: number) => `<div class="pastlife"><div class="pl-n">${i + 1}</div><div class="pl-body"><b>${esc(l.name)}</b> <span class="muted">· died at ${l.age}${l.date ? ` · ${esc(l.date)}` : ''}</span>
    ${l.epitaph ? `<p>${esc(l.epitaph)}</p>` : ''}${l.remnant ? `<div class="pl-rem">${l.remnant} Soul Remnant</div>` : ''}</div></div>`;
  return `<div class="title-screen soul-screen">
    <h1 class="small-h">${esc(soul.name.toUpperCase())}</h1>
    <div class="tag">${livesWord(soul.lives.length)} lived · ${MODE[soul.mode][1]}</div>
    <div class="pastlives">${soul.lives.map(row).reverse().join('') || '<p class="muted">No life has ended yet.</p>'}</div>
    <button class="back" data-a="back">← Back</button>
  </div>`;
}

// ---------- the reckoning (update 057; REGRESSION.md §4) ----------
/** A step on the ladder, in the words the soul has (it may use any word it confirmed in any life, §1.6). */
function stepName(step: string, terms: string[]) {
  const k = (t: string) => terms.includes(t);
  const qi = k('Qi Refining') ? 'Qi Refining' : 'The cold inside';
  return ({ mortal: 'No further than a mortal', qi13: `${qi}, the first walls`, qi49: `${qi}, the middle walls`, qi1015: `${qi}, the last walls`, qi: qi,
    foundation: k('Foundation') ? 'Foundation' : 'Past the last wall', core: 'A Golden Core', soul: k('Nascent Soul') ? 'Nascent Soul' : 'Something born where the core was',
    forging: k('Soul Forging') ? 'Soul Forging' : 'A soul hammered until it rang' } as Record<string, string>)[step] || step;
}
export function reckoningScreen(soul: Soul, s: { char: { name: string } }, lines: { key: string; label: string; amount: number; note?: string }[], total: number, levelBefore: number) {
  const after = soulLevel(soul), up = after > levelBefore;
  const row = (l: typeof lines[number], i: number) => {
    const note = l.key === 'far' ? stepName(l.note || '', soul.terms) : l.key.startsWith('realm:') ? stepName(l.note || '', soul.terms) : '';
    return `<div class="rk-row" style="animation-delay:${0.35 + i * 0.45}s"><span class="rk-label">${esc(l.label)}${note ? `<small>${esc(note)}</small>` : ''}</span><b>+${l.amount}</b></div>`;
  };
  const end = 0.35 + lines.length * 0.45;
  return `<div class="title-screen soul-screen reckoning">
    <div class="rk-sup">The reckoning</div>
    <h1 class="small-h">What survives the grinding</h1>
    <p class="tag">${esc(s.char.name)} is gone. Something of the soul is not. It is counted.</p>
    <div class="rk-lines">${lines.map(row).join('')}</div>
    <div class="rk-total" style="animation-delay:${end}s"><span>Soul Remnant</span><b>+${total}</b></div>
    <div class="rk-soul" style="animation-delay:${end + 0.4}s">${esc(soul.name)} now holds <b>${soul.remnant}</b> Soul Remnant · Soul Level <b>${after}</b>${up ? `<div class="rk-up">The soul is harder now. Soul Level ${levelBefore} → ${after}.</div>` : ''}</div>
    <button class="back primary rk-go" style="animation-delay:${end + 0.8}s" data-a="back">Go on</button>
  </div>`;
}

// ---------- between lives (update 058; REGRESSION.md §6, §5, §7) ----------
import { GIFTS, memorySlots } from '../data/gifts';
import { giftRank, whyNotGift, type Cradle } from '../save/souls';
import { BACKGROUNDS } from '../data/backgrounds';

const head = (soul: Soul, sup: string, title: string, line: string) => `<div class="rk-sup">${sup}</div><h1 class="small-h">${title}</h1>
  <p class="tag">${line}</p><div class="bt-soul"><span class="seal">輪</span><b>${esc(soul.name)}</b><span>Soul Level ${soulLevel(soul)}</span><span class="bt-rem">${soul.remnant} Soul Remnant</span></div>`;

/** The menu between lives: spend Soul Remnant on what to hold on to. */
export function bridgeScreen(soul: Soul, living = false) {
  const card = (g: typeof GIFTS[number]) => {
    const r = giftRank(soul, g.id), max = g.costs.length, why = whyNotGift(soul, g.id);
    const dots = Array.from({ length: max }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
    const now = r ? g.says(r) : '', then = r < max ? g.says(r + 1) : '';
    return `<div class="gift${r ? ' held' : ''}${why && r < max ? ' shut' : ''}">
      <div class="gf-top"><b>${esc(g.name)}</b><span class="gf-dots">${dots}</span></div>
      <p class="gf-story">${esc(g.story)}</p>
      ${now ? `<div class="gf-now">Now: ${esc(now)}</div>` : ''}${then ? `<div class="gf-next">${r ? 'Next' : 'Gives'}: ${esc(then)}</div>` : ''}
      <div class="gf-act">${r >= max ? '<span class="gf-full">Held as firmly as it can be</span>' : living ? `<span class="gf-why">Only between lives${g.costs[r] ? ` · ${g.costs[r]}` : ''}</span>` : why ? `<span class="gf-why">${esc(why)}</span>` : `<button class="primary" data-buy="${g.id}">Hold on to it · ${g.costs[r]}</button>`}</div>
    </div>`;
  };
  const kind = (k: 'memory' | 'power', title: string) => `<div class="label gifts-label">${title}</div><div class="gifts">${GIFTS.filter(g => g.kind === k).map(card).join('')}</div>`;
  return `<div class="title-screen soul-screen bridge">${head(soul, 'The Bridge Between Lives', 'What will you hold on to?', living ? 'A life is being lived. Only between lives can the soul hold on to anything new.' : 'The current grinds. What you pay for, it cannot take.')}
    ${kind('memory', 'Memory and choice')}${kind('power', 'A little strength (it has an end)')}
    <div class="ns-acts"><button class="primary" data-a="home">Back to the soul</button></div></div>`;
}

/** What will you refuse to forget? Pick up to the soul's slots from what the life knew for certain. */
export function forgetScreen(soul: Soul, picked: string[]) {
  const c = soul.choose!, slots = memorySlots(soul.gifts);
  const row = (o: { id: string; text: string }) => `<button class="mem${picked.includes(o.id) ? ' on' : ''}" data-mem="${esc(o.id)}"><span class="mem-box"></span><span>${esc(o.text)}</span></button>`;
  return `<div class="title-screen soul-screen bridge">${head(soul, 'Between lives', 'What will you refuse to forget?', `${esc(c.life)} knew these things for certain. Almost all of it will be ground away.`)}
    <div class="mem-count">Holding <b>${picked.length}</b> of ${slots} ${slots === 1 ? 'memory' : 'memories'}${(soul.gifts.clear || 0) ? ` · the first ${soul.gifts.clear === 1 ? '' : 'two '}will come back as belief` : ' · they come back as dreams'}</div>
    <div class="mems">${c.options.map(row).join('')}</div>
    <div class="ns-acts"><button class="primary" data-a="holddone">${picked.length ? 'Keep these' : 'Let it all go'}</button></div></div>`;
}


// ---------- the soul's home (update 058, after the reference game's home screen): before any life is made ----------
import { LEVELS, claimable, slotsFor, slotsUsed } from '../save/souls';
import { FATES, FATE, slotsOf } from '../data/fates';
import { GIFT } from '../data/gifts';
import { echoForNext } from '../save/souls';
/** What of past lives comes back with the next birth (step 2d), or a hint that more could (outside a life: plain words). */
function echoLine(soul: Soul) {
  const e = echoForNext(soul), n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (!e) {
    const has = soul.echo && (soul.echo.killer || Object.keys(soul.echo.faces || {}).length || soul.echo.arts?.length || soul.echo.places?.length || soul.echo.walls?.length);
    return has ? '<div class="lo-gifts lo-echo"><span class="lo-gl">Your past lives left echoes. Gifts on the Bridge let them back in.</span></div>' : '';
  }
  const parts = [
    e.killer ? 'how the last life ended' : '',
    e.faces && Object.keys(e.faces).length ? n(Object.keys(e.faces).length, 'face', 'faces') : '',
    e.arts?.length ? n(e.arts.length, 'art in the hands', 'arts in the hands') : '',
    e.places?.length ? n(e.places.length, 'place in dreams', 'places in dreams') : '',
    (e.walls?.length || 0) + (e.laws?.length || 0) ? n((e.walls?.length || 0) + (e.laws?.length || 0), 'thing understood', 'things understood') : '',
  ].filter(Boolean);
  return `<div class="lo-gifts lo-echo"><span class="lo-gl">Echoes that come back:</span> ${parts.map(p => `<span>${esc(p)}</span>`).join('')}</div>`;
}
/** A soul's home: how the next life begins (tap a card to be born), the Bridge Between Lives, and the soul itself. */
/** mortal: the Mortal's Path slot (its living life, if any); others: how many other souls this browser keeps. */
export function soulHomeScreen(soul: Soul, living?: { name: string; age: number }, mortal?: { name: string; age: number } | null, others = 0) {
  const lvl = soulLevel(soul), next = LEVELS[lvl + 1], prev = LEVELS[lvl];
  const pct = next ? Math.round(100 * (soul.earned - prev) / (next - prev)) : 100;
  const k = (t: string) => soul.terms.includes(t);
  const place = (p: Cradle['place']) => p === 'county' ? (k('Qingli County') ? 'Qingli County town' : 'the back lanes of a county town') : (k('Ashen Reed Village') ? 'Ashen Reed Village' : 'a village in the reeds');
  const bg = (id: string) => BACKGROUNDS.find(b => b.id === id);
  const last = [...soul.lives].reverse().find(l => l.birth);
  const card = (way: string, pic: string, title: string, sub: string, cls = '') => `<button class="life-card ${cls}" data-born="${way}"><img src="${img(pic)}" alt="" onerror="this.style.visibility='hidden'"><span class="lc-text"><b>${esc(title)}</b><small>${esc(sub)}</small></span></button>`;
  let lives = '';
  if (living) lives = `<div class="label home-label">This life</div><div class="life-cards one">${`<button class="life-card cont" data-a="continue"><img src="${img('title')}" alt=""><span class="lc-text"><b>Continue</b><small>${esc(living.name)}, ${living.age}</small></span></button>`}</div>`;
  else if (soul.mode === 'mortal' && soul.lives.length) lives = '<p class="muted home-note">This soul has lived its one life.</p>';
  else if (!soul.lives.length) lives = `<div class="label home-label">Begin the first life</div><div class="life-cards one">${card('first', 'village', 'Be born', 'Choose who you are, and where. The first life is yours to shape.')}</div><p class="home-tap">Tap to be born.</p>`;
  else {
    const cards = [last ? card('self', `gf-child-${last.birth!.sex === 'female' ? 'f' : 'm'}`, 'Return as myself', `${last.birth!.name} again. The same family, the same body, the same root. New dice.`, 'self') : ''];
    if (soul.cradles?.length) soul.cradles.forEach((c, i) => cards.push(card(`c${i}`, c.place === 'county' ? 'county' : 'village', bg(c.background)?.name || c.background, place(c.place))));
    else cards.push(card('new', 'village', 'Enter a new life', 'A stranger\'s cradle. Fate chooses where, and into what family.'));
    lives = `<div class="label home-label">Choose how you return</div><div class="life-cards">${cards.join('')}</div><p class="home-tap">Tap to be born. ${soul.held?.length ? `You carry ${soul.held.length} ${soul.held.length === 1 ? 'memory' : 'memories'} with you.` : ''}</p>`;
  }
  const ranks = Object.entries(soul.gifts).filter(([id, r]) => r > 0 && GIFT[id]);
  const tile = (a: string, ch: string, title: string, sub: string, bar?: number) => `<button class="soul-tile" data-a="${a}"><span class="st-seal"><span class="seal">${ch}</span></span><span class="st-text"><b>${title}</b><small>${sub}</small>${bar !== undefined ? `<span class="st-bar"><i style="width:${bar}%"></i></span>` : ''}</span></button>`;
  const shop = soul.mode === 'regression'
    ? `<button class="bridge-banner" data-a="bridge"><span class="bb-seal"><span class="seal">橋</span></span><span class="bb-text"><b>The Bridge Between Lives</b><small>What the soul holds on to: memory, choice, a little strength</small></span><span class="bb-rem">${soul.remnant}<small>Soul Remnant</small></span></button>`
    : '<div class="bridge-banner shut"><span class="bb-seal"><span class="seal">橋</span></span><span class="bb-text"><b>The Bridge Between Lives</b><small>The Mortal\'s Path holds on to nothing.</small></span></div>';
  const owned = FATES.filter(f => (soul.collection || {})[f.id]).length;
  const wheels = soul.mode === 'regression' ? `<button class="bridge-banner wheels-banner" data-a="wheels"><span class="bb-seal"><span class="seal">命</span></span><span class="bb-text"><b>The Wheels of Fate</b><small>The Testing Stone · the Brush of the Body · the Red Thread</small></span><span class="bb-rem">${owned}<small>of ${FATES.length} fates</small></span></button>` : '';
  const ready = claimable(soul).length;
  // what this soul brings into its next birth: fates equipped from the Wheels (slots by Soul Level), gifts from the Bridge
  let loadout = '';
  if (soul.mode === 'regression') {
    const eq = (soul.fates || []).filter(id => FATE[id]), total = slotsFor(soul), used = slotsUsed(eq);
    const chips = eq.map(id => { const f = FATE[id], n = (soul.collection || {})[id] || 1;
      return `<button class="lo-slot r-${f.rarity}${slotsOf(f) > 1 ? ' wide' : ''}" data-a="fates"><span class="fseal">${f.seal}</span><span><b>${esc(f.name)}</b><small>${'★'.repeat(n)}</small></span></button>`; });
    for (let i = used; i < total; i++) chips.push('<button class="lo-slot empty" data-a="fates"><span class="lo-plus">+</span><span><b>Empty slot</b><small>Equip a fate</small></span></button>');
    const unlocks = [[2, 2], [3, 4], [4, 7]].filter(([n]) => n > total);
    for (const [, lvlNeed] of unlocks) chips.push(`<div class="lo-slot locked"><span class="lo-plus">鎖</span><span><b>Locked</b><small>Soul Level ${lvlNeed}</small></span></div>`);
    loadout = `<div class="label home-label">${living ? 'Equipped for the next life' : 'Equipped for this birth'} · ${used} of ${total}</div>
      <div class="loadout">${chips.join('')}</div>
      <div class="lo-gifts">${ranks.length ? `<span class="lo-gl">Gifts, always held:</span> ${ranks.map(([id, r]) => `<span>${esc(GIFT[id].name)}${GIFT[id].costs.length > 1 ? ` ${r}` : ''}</span>`).join('')}` : '<span class="lo-gl">No gifts yet. The Bridge sells them.</span>'}</div>
      ${echoLine(soul)}
      <p class="home-tap">${living ? 'This life is already born; what you equip now shapes the next one.' : 'Tap a slot to equip. Returning as yourself brings no fates: you are who you were.'}</p>`;
  }
  const mortalCard = `<div class="label home-label">The Mortal's Path</div><div class="life-cards one">${mortal
    ? `<button class="life-card mortal" data-a="mortal"><img src="${img('county')}" alt=""><span class="lc-text"><b>Continue the mortal life</b><small>${esc(mortal.name)}, ${mortal.age}. One life. Nothing carries on.</small></span></button>`
    : `<button class="life-card mortal" data-a="mortal"><img src="${img('county')}" alt=""><span class="lc-text"><b>A mortal life</b><small>One life, the hardest way. It earns nothing and costs the soul nothing.</small></span></button>`}</div>`;
  return `<div class="title-screen soul-screen soul-home">
    <div class="home-top"><span class="home-game">WITHERED BONES</span><span class="home-rem" title="Soul Remnant">${soul.remnant}</span></div>
    <img class="title-img home-img" src="${img('title')}" alt="" onerror="this.remove()">
    <span class="seal home-seal">${MODE[soul.mode][0]}</span>
    <h1 class="small-h">${esc(soul.name.toUpperCase())}</h1>
    <div class="tag">${livesWord(soul.lives.length)} lived · Soul Level ${soulLevel(soul)}</div>
    ${loadout}
    ${lives}
    ${shop}
    ${wheels}
    <div class="label home-label">Your soul</div>
    <div class="soul-tiles">
      ${tile('level', '級', `Soul Level ${lvl}`, next ? `${soul.earned} of ${next} to the next` : 'As hard as a soul becomes', pct)}
      ${tile('memories', '憶', 'Memories held', soul.choose?.options.length ? 'A death waits for you to choose' : soul.held?.length ? `${soul.held.length} for the next life` : 'None held')}
      ${tile('board', '榜', 'The Stone of Names', 'How far the souls have gone')}
      ${tile('pastlives', '世', 'Past lives', soul.lives.length ? `${livesWord(soul.lives.length)}, remembered` : 'Not yet')}
      ${tile('bridge', '持', 'Gifts held', ranks.length ? ranks.map(([id, r]) => `${GIFT[id].name}${GIFT[id].costs.length > 1 ? ` ${r}` : ''}`).join(', ') : 'None yet')}
      ${soul.mode === 'regression' ? tile('deeds', '績', ready ? `Deeds · ${ready} to claim` : 'Deeds of the Soul', ready ? 'Something you did is waiting' : `${Object.values(soul.deeds || {}).filter(x => x === 'claimed').length} claimed`) : ''}
    </div>
    ${mortalCard}
    <div class="title-links home-links"><button data-a="grave">Graveyard</button><button data-a="exportsoul">Export the soul</button><button data-a="import">Import</button><button data-a="settings">Settings</button>${others ? `<button data-a="others">Other souls (${others})</button>` : ''}<a href="/">← Game Night</a></div>
    <input type="file" id="file" accept=".json,application/json" class="hidden">
  </div>`;
}
