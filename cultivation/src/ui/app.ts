// The UI only reads state and sends choices (CLAUDE.md §0.3). All rules live in src/engine.
import { newGame, act, choicesOf, summary, SCENES } from '../engine/game';
import { STYLE_ICON } from '../engine/core';
import { ageYears, dateText, npcAge, type GameState, type Npc } from '../engine/state';
import { realmText } from '../data/realms';
import { ROOT_INFO } from '../data/roots';
import { bgById } from '../data/backgrounds';
import { listSlots, loadSlot, saveSlot, deleteSlot, lastSlot, exportText, importText, graveyard, bury, SLOTS, type SlotData } from '../save/slots';

const app = document.getElementById('app')!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const img = (key: string) => `img/${key}.webp`;

interface Run { slot: number; state: GameState; prev?: GameState; playSeconds: number; since: number }
let run: Run | null = null;
let tab: 'people' | 'chronicle' | 'items' = 'people';

function toast(msg: string) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}
const secondsNow = () => (run ? run.playSeconds + Math.round((Date.now() - run.since) / 1000) : 0);
async function persist() { if (run) await saveSlot(run.slot, run.state, run.prev, secondsNow()); }
const fmtPlay = (sec = 0) => sec < 3600 ? `${Math.max(1, Math.round(sec / 60))} min` : `${(sec / 3600).toFixed(1)} h`;

// ---------- title ----------
export async function title() {
  run = null;
  const last = await lastSlot(), slots = await listSlots();
  const cont = last != null && slots[last] && !slots[last].empty && !slots[last].info?.dead ? last : slots.find(x => !x.empty && !x.info?.dead)?.slot;
  app.innerHTML = `<div class="title-screen">
    <img class="title-img" src="${img('title')}" alt="" onerror="this.remove()">
    <h1>WITHERED BONES</h1>
    <div class="tag">The qi of the world is dying. You were born at the bottom of it.</div>
    <div class="menu">
      ${cont != null ? `<button class="primary" data-a="continue">Continue · ${esc(slots[cont].info!.name)}</button>` : ''}
      <button data-a="new">New Life</button>
      <button data-a="load">Load</button>
      <button data-a="import">Import Save</button>
      <button data-a="grave">Graveyard</button>
      <a href="/" style="margin-top:14px">← Game Night</a>
    </div>
    <input type="file" id="file" accept=".json,application/json" class="hidden">
  </div>`;
  app.onclick = async e => {
    const a = (e.target as HTMLElement).closest('[data-a]')?.getAttribute('data-a');
    if (a === 'continue') return open(cont!);
    if (a === 'new') return slotsScreen('new');
    if (a === 'load') return slotsScreen('load');
    if (a === 'grave') return graveScreen();
    if (a === 'import') (document.getElementById('file') as HTMLInputElement).click();
  };
  (document.getElementById('file') as HTMLInputElement).onchange = async e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try {
      const d = importText(await f.text());
      const free = (await listSlots()).find(x => x.empty);
      const slot = free ? free.slot : Number(prompt(`All slots are full. Overwrite which slot (1–${SLOTS})?`)) - 1;
      if (!(slot >= 0 && slot < SLOTS)) return;
      await saveSlot(slot, d.state, d.prev, d.playSeconds);
      toast(`Imported into slot ${slot + 1}.`); slotsScreen('load');
    } catch (err) { alert((err as Error).message); }
  };
}

async function slotsScreen(mode: 'new' | 'load') {
  const slots = await listSlots();
  app.innerHTML = `<div class="title-screen"><h1 style="font-size:44px;margin-top:20px">${mode === 'new' ? 'CHOOSE A SLOT' : 'LOAD A LIFE'}</h1>
    <div class="slots">${slots.map(x => {
      if (x.empty) return `<div class="slot empty"><div><div class="nm">Slot ${x.slot + 1}</div><div class="meta">Empty</div></div>
        <div class="acts">${mode === 'new' ? `<button class="primary" data-a="begin" data-s="${x.slot}">Begin here</button>` : ''}</div></div>`;
      if (x.corrupt) return `<div class="slot"><div><div class="nm">Slot ${x.slot + 1}</div><div class="meta">Unreadable: ${esc(x.corrupt)}</div></div><div class="acts"><button class="danger" data-a="del" data-s="${x.slot}">Delete</button></div></div>`;
      const i = x.info!;
      return `<div class="slot ${i.dead ? 'dead' : ''}"><div><div class="nm">${esc(i.name)}${i.mode === 'seeker' ? '<span class="badge seeker">Dao Seeker</span>' : ''}</div>
        <div class="meta">${esc(i.realm)} · age ${i.age} / ~${i.lifespan} · ${esc(i.location)}<br>${esc(i.date)} · ${esc(i.roots)} · played ${fmtPlay(x.playSeconds)} · saved ${new Date(x.savedAt!).toLocaleString()}</div></div>
        <div class="acts">${mode === 'new' ? `<button class="danger" data-a="begin" data-s="${x.slot}">Overwrite</button>` : `<button class="primary" data-a="open" data-s="${x.slot}">${i.dead ? 'Visit the tomb' : 'Load'}</button>`}
          <button data-a="export" data-s="${x.slot}">Export</button><button class="danger" data-a="del" data-s="${x.slot}">Delete</button></div></div>`;
    }).join('')}</div>
    <button class="back" data-a="back">← Back</button></div>`;
  app.onclick = async e => {
    const el = (e.target as HTMLElement).closest('[data-a]'); if (!el) return;
    const a = el.getAttribute('data-a'), slot = Number(el.getAttribute('data-s'));
    if (a === 'back') return title();
    if (a === 'begin') {
      if (!slots[slot].empty && !confirm('Overwrite this life? It will be gone.')) return;
      const seed = (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
      run = { slot, state: newGame(seed), playSeconds: 0, since: Date.now() };
      await persist(); return game();
    }
    if (a === 'open') return open(slot);
    if (a === 'del') { if (confirm('Delete this save for good?')) { await deleteSlot(slot); slotsScreen(mode); } return; }
    if (a === 'export') { const d = await loadSlot(slot); if (d) download(d); }
  };
}

function download(d: SlotData) {
  const blob = new Blob([exportText(d)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `withered-bones-${(d.state.char.name || 'unnamed').replace(/\s+/g, '-').toLowerCase()}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function open(slot: number) {
  const d = await loadSlot(slot); if (!d) return title();
  run = { slot, state: d.state, prev: d.prev, playSeconds: d.playSeconds, since: Date.now() };
  if (d.state.dead && d.state.mode !== 'seeker') return tomb(d.state);
  game();
}

async function graveScreen() {
  const list = await graveyard();
  app.innerHTML = `<div class="title-screen"><h1 style="font-size:44px;margin-top:20px">GRAVEYARD</h1>
    ${list.length ? list.map(g => `<div class="panel-box"><h3>${esc(g.name)} <span class="muted">(${g.age})</span></h3><div class="muted">${esc(g.date)}</div><p><i>${esc(g.epitaph)}</i></p></div>`).join('') : '<p class="muted">No graves yet. Give it time.</p>'}
    <button class="back" data-a="back">← Back</button></div>`;
  app.onclick = e => { if ((e.target as HTMLElement).closest('[data-a="back"]')) title(); };
}

function tomb(s: GameState) {
  app.innerHTML = `<div class="tomb"><h1>${esc(s.char.name)}</h1><div class="muted">${esc(dateText(s.t))}</div>
    <div class="stone">${esc(s.epitaph || '')}</div>
    <div class="label">Chronicle</div>
    <div class="chronicle">${s.chronicle.map(e => `<div class="chron"><span>Age ${e.age}</span> · ${esc(e.text)}</div>`).join('')}</div>
    <button class="back" data-a="back">← Return</button></div>`;
  app.onclick = e => { if ((e.target as HTMLElement).closest('[data-a="back"]')) title(); };
}

// ---------- the game screen ----------
const word = (v: number, words: string[]) => words[Math.min(words.length - 1, Math.floor(v / (100 / words.length)))];
function sidePanel(s: GameState) {
  const c = s.char, age = ageYears(s);
  const started = !!c.background;
  return `<h2>${esc(c.name || '…')}</h2>
    <div class="muted">${started ? esc(bgById(c.background).name) : 'Not yet born'}${s.mode === 'seeker' ? '<span class="badge seeker">Dao Seeker</span>' : ''}</div>
    ${started ? `
    <div class="label">Realm</div><div>${esc(realmText(c.realm, c.stage))}</div>
    <div class="label">Age</div><div>${age} <span class="muted">of about ${c.lifespan} years</span></div>
    <div class="bar age"><i style="width:${Math.min(100, 100 * age / c.lifespan)}%"></i></div>
    <div class="label">Health</div><div>${c.health} / ${c.maxHealth}${c.injuredMonths ? ' <span class="muted">· injured</span>' : ''}</div>
    <div class="bar hp"><i style="width:${100 * c.health / c.maxHealth}%"></i></div>
    <div class="more">
    <div class="row"><span>Coin</span><b>${c.coins} copper</b></div>
    <div class="row"><span>Root</span><b>${c.rootsKnown ? esc(ROOT_INFO[c.roots.kind].name) : 'Untested'}</b></div>
    <div class="row"><span>Body</span><b>${word(c.stats.constitution, ['frail', 'thin', 'ordinary', 'sturdy', 'hard as wood'])}</b></div>
    <div class="row"><span>Mind</span><b>${word(c.stats.comprehension, ['dull', 'slow', 'ordinary', 'quick', 'piercing'])}</b></div>
    <div class="row"><span>Senses</span><b>${word(c.stats.sense, ['clouded', 'dim', 'ordinary', 'sharp', 'uncanny'])}</b></div>
    <div class="row"><span>Fists</span><b>${word(c.martial, ['untrained', 'scrappy', 'trained', 'hard', 'dangerous'])}</b></div>
    <div class="row"><span>Letters</span><b>${word(c.learning, ['illiterate', 'a few characters', 'can read', 'well read', 'learned'])}</b></div>
    <div class="label">Where</div><div>${esc(summary(s).location)}</div>
    <div class="muted" style="font-size:15px">${esc(dateText(s.t))}</div>
    </div>` : ''}
    <div class="label">&nbsp;</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button data-a="save">Save</button><button data-a="export">Export</button><button data-a="title">Title</button></div>`;
}
function rightPanel(s: GameState) {
  const people = Object.values(s.npcs).filter(n => n.family || n.memories.length || ['sweetheart', 'teacher', 'bully', 'master', 'elder', 'rival'].includes(n.role));
  const metSweet = (n: Npc) => n.role !== 'sweetheart' || s.flags.metSweet;
  const feel = (n: Npc) => n.opinion >= 60 ? 'trusts you' : n.opinion >= 25 ? 'likes you' : n.opinion > -10 ? 'indifferent' : n.opinion > -40 ? 'dislikes you' : 'hates you';
  const role = (r: string) => ({ sweetheart: 'from the potter\'s house', bully: 'trouble', elder: 'Cold Pine elder', rival: 'Ouyang clan', master: 'your master' } as Record<string, string>)[r] || r;
  let body = '';
  if (tab === 'people') body = people.filter(metSweet).map(n => `<div class="person ${n.alive ? '' : 'dead'}"><b>${esc(n.name)}</b> <span class="r">· ${esc(role(n.role))} · ${n.alive ? `age ${npcAge(s, n)}` : `died ${Math.floor((n.deathT! - n.bornT) / 12)}`}</span><br><span class="muted">${n.alive ? feel(n) : esc(n.deathCause || '')}</span></div>`).join('') || '<p class="muted">No one.</p>';
  if (tab === 'chronicle') body = s.chronicle.slice().reverse().map(e => `<div class="chron"><span>Age ${e.age}</span> · ${esc(e.text)}</div>`).join('') || '<p class="muted">Nothing worth writing down. Yet.</p>';
  if (tab === 'items') body = `<div class="row"><span>Coin</span><b>${s.char.coins} copper</b></div>
    ${s.char.herbs.map(h => `<div class="row"><span>${esc(h.name)}</span><b>${h.years} yrs</b></div>`).join('')}
    ${s.char.items.map(i => `<div class="row"><span>${esc(i)}</span><b></b></div>`).join('')}
    ${!s.char.herbs.length && !s.char.items.length ? '<p class="muted">Empty hands.</p>' : ''}`;
  return `<div class="tabs">${(['people', 'chronicle', 'items'] as const).map(t => `<button data-tab="${t}" class="${tab === t ? 'on' : ''}">${{ people: 'People', chronicle: 'Chronicle', items: 'Belongings' }[t]}</button>`).join('')}</div>${body}`;
}

function game() {
  if (!run) return title();
  const s = run.state;
  if (!document.getElementById('log')) {
    app.innerHTML = `<div class="game"><aside class="side left" id="left"></aside>
      <main class="main"><div class="topbar"><button data-a="panel">☰ People &amp; Chronicle</button></div><div class="log" id="log"></div><div class="choices" id="choices"></div></main>
      <aside class="side right" id="right"></aside></div>`;
    app.onclick = onGameClick;
  }
  document.getElementById('left')!.innerHTML = sidePanel(s);
  document.getElementById('right')!.innerHTML = rightPanel(s);
  // log: everything before your last choice is dimmed
  let lastChoice = -1;
  s.log.forEach((l, i) => { if (l.k === 'choice') lastChoice = i; });
  document.getElementById('log')!.innerHTML = s.log.map((l, i) =>
    `${l.img ? `<img class="scene-img" src="${img(l.img)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}<p class="line ${l.k} ${i < lastChoice ? 'old' : ''}">${esc(l.t)}</p>`).join('');
  const sc = SCENES[s.scene.id];
  const ch = choicesOf(s);
  document.getElementById('choices')!.innerHTML = (sc.input ? `<div class="input-row"><input id="inp" maxlength="${sc.input.max}" placeholder="${esc(sc.input.placeholder)}" autocomplete="off"></div>` : '')
    + ch.map((c, i) => `<button class="choice ${c.locked ? 'locked' : ''}" data-c="${esc(c.id)}" ${c.locked ? 'disabled' : ''}><span class="n">${i + 1}.</span><span>${c.style !== 'plain' ? `<span class="ic">${STYLE_ICON[c.style]}</span>` : ''}${esc(c.text)}${c.locked ? `<span class="hint">${esc(c.locked)}</span>` : c.hint ? `<span class="hint">${esc(c.hint)}</span>` : ''}</span></button>`).join('');
  const inp = document.getElementById('inp') as HTMLInputElement | null;
  if (inp) { inp.focus(); inp.onkeydown = e => { if (e.key === 'Enter') choose('ok'); }; }
  // scroll so your last choice and what followed are in view
  const marks = document.querySelectorAll('.line.choice');
  const lastEl = marks[marks.length - 1] || document.querySelector('.line.head:last-of-type');
  document.getElementById('choices')!.classList.toggle('many', ch.length > 5);
  const log = document.getElementById('log')!;
  log.scrollTop = lastEl ? (lastEl as HTMLElement).offsetTop - log.offsetTop - 12 : 0;
}

async function onGameClick(e: MouseEvent) {
  const t = e.target as HTMLElement;
  const c = t.closest('[data-c]'); if (c) return choose(c.getAttribute('data-c')!);
  const tb = t.closest('[data-tab]'); if (tb) { tab = tb.getAttribute('data-tab') as typeof tab; return game(); }
  const a = t.closest('[data-a]')?.getAttribute('data-a');
  if (a === 'save') { await persist(); toast('Saved.'); }
  if (a === 'export' && run) download({ state: run.state, prev: run.prev, savedAt: Date.now(), playSeconds: secondsNow() });
  if (a === 'title') { await persist(); title(); }
  if (a === 'panel') { document.getElementById('right')!.classList.toggle('open'); document.getElementById('left')!.classList.toggle('open'); }
}

async function choose(id: string) {
  if (!run) return;
  if (id === 'ui:title') { await persist(); return title(); }
  if (id === 'ui:tomb') { await persist(); await bury(run.state, dateText(run.state.t)); return tomb(run.state); }
  if (id === 'ui:reload') {
    if (!run.prev) return toast('There is no moment before to return to.');
    run.state = run.prev; run.prev = undefined; await persist(); toast('You open your eyes. It has not happened yet.'); return game();
  }
  const inp = document.getElementById('inp') as HTMLInputElement | null;
  try {
    const before = run.state;
    run.state = act(run.state, id, inp ? inp.value : undefined);
    run.prev = before;
  } catch (err) { return toast((err as Error).message); }
  await persist();
  if (run.state.dead && run.state.mode === 'mortal') await bury(run.state, dateText(run.state.t));
  game();
}

document.addEventListener('keydown', e => {
  if (!run || (e.target as HTMLElement).tagName === 'INPUT') return;
  if (/^[1-9]$/.test(e.key)) { const btn = document.querySelectorAll<HTMLButtonElement>('#choices .choice')[Number(e.key) - 1]; if (btn && !btn.disabled) btn.click(); }
  if (e.key === 's' || e.key === 'S') { persist().then(() => toast('Saved.')); }
  if (e.key === 'Escape') { persist().then(title); }
});
