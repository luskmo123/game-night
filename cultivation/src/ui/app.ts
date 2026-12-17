// The UI only reads state and sends choices (CLAUDE.md §0.3). All rules live in src/engine.
import { callPet } from '../data/scenes/pets';
import { HUB } from '../data/scenes/flow';
import { planTo } from '../data/maps';
import { wearItem, takeOff, dropItem } from '../data/scenes/bag';
/** The item tapped in the Inventory window (UI only; never saved). */
let sel = '';
/** The person tapped in the People tab (UI only; never saved). */
let psel = '';
/** The People filter (update 055; UI only). */
let pfilt: PeopleFilter = 'all';
import type { Slot } from '../data/gear';
import { goToPerson, sendWord, hearReply } from '../data/scenes/people';
import { newLife, returnAsBefore, act, choicesOf, SCENES, type LifeStart } from '../engine/game';
import { STYLE_ICON } from '../engine/core';
import { dateText, type GameState } from '../engine/state';
import { setPlayerNote, markSeen, journalView } from '../engine/knowledge';
import { mapPanel, placeLabel, placesPanel, type PeopleFilter, peoplePanel, belongingsPanel, chroniclePanel, journalPanel, journalList, emptyFilter, type JournalFilter } from './render';
import { graveyard, bury } from '../save/slots';
import { castWheel, toggleFate, fatesForLife, noteDeeds, claimDeeds, claimable, echoForNext } from '../save/souls';
import { listSouls, loadSoul, saveSoul, releaseSoul, lastSoul, setLastSoul, canMakeSoul, makeSoul, keepLife, closeLife, exportSoulText, importSoulText, buyGift, holdMemories, cradlesFor, type Soul, type SoulSlot } from '../save/souls';
import { BACKGROUNDS } from '../data/backgrounds';
import { memorySlots } from '../data/gifts';
import type { Line } from '../engine/reckoning';
import { postBest, fetchBoard } from '../save/board';
import { boardScreen, soulScreen, newSoulScreen, pastLivesScreen, reckoningScreen, bridgeScreen, forgetScreen, soulHomeScreen } from './souls';
import { wheelsScreen, fatesScreen, deedsScreen } from './wheel';
import type { WheelId } from '../data/fates';
import { narrate, applyText, writeChronicle, parseIntent, talkReply } from '../ai/narrator';
import { makeClient, saveUsage } from '../ai/settings';
import type { AiClient } from '../ai/client';
import { settingsScreen } from './settings';
import { headerCard, eventCard, dock, characterSheet, climbed, breakthroughScreen, menuSheet } from './shell';

const app = document.getElementById('app')!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const img = (key: string) => `img/${key}.webp`;

/** The life being played, and the soul it belongs to (update 056). `ended`: the life is over and kept by the soul. */
interface Run { soul: Soul; state: GameState; prev?: GameState; playSeconds: number; since: number; ended?: boolean }
let run: Run | null = null;
let tab: 'journal' | 'people' | 'places' | 'chronicle' = 'journal';
let invOpen = false, invf = 'all';
let waitOpen = false, menuOpen = false;   // the time picker above the bottom bar; the menu sheet (update 055)
let mapOpen = false, mapId = '', mapSel = '', journey = '';   // the map window, and where a journey of several roads is going (update 052; UI only)   // the save points window (update 043)   // the Inventory window (update 042)
/** The place tapped in the Places tab (UI only; never saved). */
let plsel = '';
// Journal search and folding (a per-viewer convenience: the folded sections are remembered in the browser)
const jf: JournalFilter = emptyFilter();
try { jf.folded = JSON.parse(localStorage.getItem('wb:journalFolded') || '[]'); } catch { /* storage blocked */ }
const saveFolded = () => { try { localStorage.setItem('wb:journalFolded', JSON.stringify(jf.folded)); } catch { /* ignore */ } };
function redrawJournalList() { const el = document.getElementById('jlist'); if (el && run) el.innerHTML = journalList(run.state, jf); }
// the optional AI narrator (docs/AI_NARRATOR.md): null when off. Made once per visit to the game screen.
let ai: AiClient | null | undefined;
let fresh = '';                                    // action whose AI text just arrived (fades in once)
export const resetAi = () => { ai = undefined; };

function toast(msg: string) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}
const secondsNow = () => (run ? run.playSeconds + Math.round((Date.now() - run.since) / 1000) : 0);
/** Autosave: the soul and the life as it is now. Nothing older is kept (no going back). Once a life has ended, only the soul. */
async function persist() { if (run) await saveSoul(run.ended ? { soul: run.soul } : { soul: run.soul, life: { state: run.state, savedAt: Date.now(), playSeconds: secondsNow() } }); }

// ---------- opening the game (update 058; Momo chose one soul, and one slot for the Mortal's Path) ----------
/** The soul this browser plays: the last one opened if it returns, else the first that does. */
async function mainSoul() {
  const souls = await listSouls(), last = await lastSoul();
  const regs = souls.filter(v => v.soul.mode === 'regression');
  const main = regs.find(v => v.soul.id === last) || regs[0];
  const mortals = souls.filter(v => v.soul.mode === 'mortal');
  const mortal = mortals.find(v => v.life && !v.life.dead) || mortals[0];
  return { souls, main, mortal };
}
/** Opening the game goes straight to the soul's home; a new player names their soul first. */
export async function title() {
  run = null;
  const { main } = await mainSoul();
  return main ? soulHome(main.soul.id) : newSoul();
}
/** Read a soul file into this browser (a new place; never over a soul that is here). */
function wireImport(after: () => void) {
  const file = document.getElementById('file') as HTMLInputElement | null; if (!file) return;
  file.onchange = async e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try {
      let d = await importSoulText(await f.text());
      if (d.life?.state.dead) d = { soul: keepLife(d.soul, d.life.state, dateText(d.life.state.t)) };   // a life that had already ended
      await saveSoul(d); toast(`The soul ${d.soul.name} has come back.`); after();
    } catch (err) { alert((err as Error).message); }
  };
}
function newSoul() {
  app.innerHTML = newSoulScreen();
  const nameEl = document.getElementById('soulname') as HTMLInputElement; nameEl.focus();
  app.onclick = async e => {
    const a = (e.target as HTMLElement).closest('[data-a]')?.getAttribute('data-a');
    if (a === 'import') return (document.getElementById('file') as HTMLInputElement).click();
    if (a === 'settings') return settingsScreen(app, () => { resetAi(); title(); });
    if (a === 'makesoul') {
      if (!(await canMakeSoul())) { toast('There is no room for another soul.'); return otherSouls(); }
      const soul = makeSoul(nameEl.value, 'regression');
      await saveSoul({ soul }); return soulHome(soul.id);
    }
  };
  nameEl.onkeydown = e => { if (e.key === 'Enter') (app.querySelector('[data-a="makesoul"]') as HTMLElement)?.click(); };
  wireImport(title);
}
/** Souls kept from before (old saves became souls, or imports): open one, export it, or release it. */
async function otherSouls() {
  const { souls, main, mortal } = await mainSoul();
  const list = souls.filter(v => v.soul.id !== main?.soul.id && v.soul.id !== mortal?.soul.id);
  if (!list.length) return title();
  app.innerHTML = soulScreen(list, undefined, false).replace('<div class="title-links">', '<div class="title-links"><button data-a="back">← Back to my soul</button>');
  app.onclick = async e => {
    const el = (e.target as HTMLElement).closest('[data-a]'); if (!el) return;
    const a = el.getAttribute('data-a'), id = el.getAttribute('data-id') || '';
    if (a === 'back') return title();
    if (a === 'continue') return open(id);
    if (a === 'home') { const d = await loadSoul(id); if (d?.soul.mode === 'regression') { await setLastSoul(id); return soulHome(id); } return d?.life && !d.life.state.dead ? open(id) : toast('That mortal life is over.'); }
    if (a === 'exportsoul') { const d = await loadSoul(id); if (d) download(d); return; }
    if (a === 'release') {
      const d = await loadSoul(id); if (!d) return;
      if (!confirm(`Release the soul ${d.soul.name}? Its lives and everything it carries will be gone. This cannot be undone.`)) return;
      if (!confirm('Truly? Export it first if you might want it back.')) return;
      await releaseSoul(id); toast('The soul is released.'); return otherSouls();
    }
    if (a === 'grave') return graveScreen();
    if (a === 'settings') return settingsScreen(app, () => { resetAi(); title(); });
    if (a === 'import') (document.getElementById('file') as HTMLInputElement).click();
  };
  wireImport(otherSouls);
}
/** The Mortal's Path: one life, its own slot; earns nothing and costs the soul nothing. A new one may begin when it ends. */
async function mortalLife() {
  const { mortal } = await mainSoul();
  if (mortal?.life && !mortal.life.dead) return open(mortal.soul.id);
  let soul = mortal?.soul;
  if (!soul) { soul = makeSoul("The Mortal's Path", 'mortal'); await saveSoul({ soul }); }
  return startLife(soul);
}
// ---------- the soul's home and between lives (update 058; REGRESSION.md §5, §6, §7; after the reference game's home) ----------
let picked: string[] = [];
/** A soul's home: how the next life begins (tap a card to be born), the Bridge, the soul. A death's memories, if still to
 *  be chosen, come first: you choose from what that life knew. */
async function soulHome(id: string): Promise<void> {
  const d = await loadSoul(id); if (!d) return title();
  let soul = d.soul;
  const living = d.life && !d.life.state.dead ? { name: d.life.state.char.name, age: Math.floor(d.life.state.char.ageMonths / 12) } : undefined;
  if (d.life?.state.dead) return open(id);                                   // a life that ended while away is kept first
  if (!living && soul.mode === 'regression' && soul.choose?.options.length) return between(id, 'forget');
  if (!living && soul.mode === 'regression' && soul.lives.length) {           // the cradles: rolled once, kept until a life begins
    const c = cradlesFor(soul, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, BACKGROUNDS.map(b => b.id));
    if (c !== soul) { soul = c; await saveSoul({ soul }); }
  }
  await setLastSoul(id);
  { const n = noteDeeds(soul, d.life && !d.life.state.dead ? d.life.state : undefined); if (n !== soul) { soul = n; await saveSoul(d.life ? { soul, life: d.life } : { soul }); } }
  const { souls, mortal } = await mainSoul();
  const mortalLiving = mortal?.life && !mortal.life.dead ? { name: mortal.life.name, age: mortal.life.age } : null;
  const others = souls.filter(v => v.soul.id !== id && v.soul.id !== mortal?.soul.id).length;
  void postBest(soul, d.life?.state);   // a send that failed before (offline, too soon) goes now
  app.innerHTML = soulHomeScreen(soul, living, mortalLiving, others); window.scrollTo(0, 0);
  app.onclick = async e => {
    const t = e.target as HTMLElement;
    const born = t.closest('[data-born]')?.getAttribute('data-born');
    if (born) return born === 'first' ? startLife(soul) : bornAgain(soul, born);
    const a = t.closest('[data-a]')?.getAttribute('data-a');
    if (a === 'continue') return open(id);
    if (a === 'mortal') return mortalLife();
    if (a === 'others') return otherSouls();
    if (a === 'grave') return graveScreen();
    if (a === 'settings') return settingsScreen(app, () => { resetAi(); title(); });
    if (a === 'exportsoul') { const x = await loadSoul(id); if (x) download(x); return; }
    if (a === 'import') return (document.getElementById('file') as HTMLInputElement).click();
    if (a === 'bridge' && soul.mode === 'regression') return between(id, 'bridge');
    if ((a === 'wheels' || a === 'fates' || a === 'deeds') && soul.mode === 'regression') return fateRoom(id, a === 'wheels' ? 'stone' : a);
    if (a === 'board') return stoneOfNames(soul, soul.mode, () => soulHome(id));
    if (a === 'pastlives') { if (soul.lives.length) { app.innerHTML = pastLivesScreen(soul); app.onclick = ev => { if ((ev.target as HTMLElement).closest('[data-a="back"]')) soulHome(id); }; } return; }
    if (a === 'memories') return toast(soul.held?.length ? `You will carry ${soul.held.length} ${soul.held.length === 1 ? 'memory' : 'memories'} into the next life.` : 'You hold no memories. When a life ends, you choose what to refuse to forget.');
    if (a === 'level') return toast('Soul Level comes from all the Soul Remnant the soul has ever earned. Spending it does not lower it.');
  };
  wireImport(title);
}
/** The leaderboard (REGRESSION.md §10): read when opened, and again when the other board is chosen. */
async function stoneOfNames(soul: Soul, mode: Soul['mode'], back: () => void): Promise<void> {
  app.innerHTML = boardScreen(soul, mode, 'loading'); window.scrollTo(0, 0);
  app.onclick = e => {
    const t = e.target as HTMLElement;
    const m = t.closest('[data-mode]')?.getAttribute('data-mode') as Soul['mode'] | null;
    if (m && m !== mode) return void stoneOfNames(soul, m, back);
    if (t.closest('[data-a="back"]')) back();
  };
  let shown: Parameters<typeof boardScreen>[2];
  try { shown = await fetchBoard(mode, soul.id); } catch (err) { shown = (err as Error).message; }
  if (app.querySelector('.board-screen .bd-tabs .on')?.getAttribute('data-mode') === mode) app.querySelector('.board-screen')!.outerHTML = boardScreen(soul, mode, shown);
}
/** The Bridge (gifts; buying only between lives), or what to refuse to forget after a death. Both lead back home. */
async function between(id: string, page: 'bridge' | 'forget'): Promise<void> {
  const d = await loadSoul(id); if (!d) return title();
  let soul = d.soul;
  const living = !!d.life && !d.life.state.dead;
  if (page === 'forget' && (living || !soul.choose?.options.length)) return soulHome(id);
  const draw = () => { app.innerHTML = page === 'bridge' ? bridgeScreen(soul, living) : forgetScreen(soul, picked); };
  draw(); window.scrollTo(0, 0);
  const keepPlace = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
  app.onclick = async e => {
    const t = e.target as HTMLElement;
    const buy = t.closest('[data-buy]'); if (buy && !living) { try { soul = buyGift(soul, buy.getAttribute('data-buy')!); await saveSoul({ soul }); toast('Held.'); } catch (err) { toast((err as Error).message); } return keepPlace(); }
    const mem = t.closest('[data-mem]'); if (mem) {
      const m = mem.getAttribute('data-mem')!, slots = memorySlots(soul.gifts);
      if (picked.includes(m)) picked = picked.filter(x => x !== m);
      else if (picked.length < slots) picked = [...picked, m];
      else { toast(slots === 1 ? 'You can hold only one. Let another go first.' : `You can hold only ${slots}. Let another go first.`); return; }
      return keepPlace();
    }
    const a = t.closest('[data-a]')?.getAttribute('data-a');
    if (a === 'holddone') { soul = holdMemories(soul, picked); picked = []; await saveSoul({ soul }); return soulHome(id); }
    if (a === 'home' || a === 'back') return soulHome(id);
  };
}
/** The Wheels of Fate, the fates for the next life, the Deeds of the Soul (update 059/060). */
async function fateRoom(id: string, page: WheelId | 'book' | 'fates' | 'deeds'): Promise<void> {
  const d = await loadSoul(id); if (!d) return title();
  let soul = d.soul;
  const living = !!d.life && !d.life.state.dead;
  const save = async () => { await saveSoul(d.life && living ? { soul, life: d.life } : { soul }); };
  const draw = () => { const y = window.scrollY; app.innerHTML = page === 'fates' ? fatesScreen(soul) : page === 'deeds' ? deedsScreen(soul) : wheelsScreen(soul, living, page); window.scrollTo(0, y); };
  window.scrollTo(0, 0); draw();
  app.onclick = async e => {
    const t = e.target as HTMLElement;
    const tab = t.closest('[data-wtab]')?.getAttribute('data-wtab'); if (tab) { page = tab as WheelId | 'book'; window.scrollTo(0, 0); return draw(); }
    const cast = t.closest('[data-cast]')?.getAttribute('data-cast');
    if (cast && page !== 'book' && page !== 'fates' && page !== 'deeds') {
      const wheel = page;
      try {
        const r = castWheel(soul, wheel, cast === '10' ? 10 : 1, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
        soul = noteDeeds(r.soul); await save();
        const { playDraw } = await import('./drawanim');
        return playDraw(wheel, r.results, () => draw());
      } catch (err) { return toast((err as Error).message); }
    }
    const fate = t.closest('[data-fate]')?.getAttribute('data-fate');
    if (fate) { try { soul = toggleFate(soul, fate); await save(); } catch (err) { toast((err as Error).message); } return draw(); }
    const claim = t.closest('[data-claim]')?.getAttribute('data-claim');
    if (claim) { const r = claimDeeds(soul, claim === 'all' ? claimable(soul) : [claim]); soul = r.soul; await save(); if (r.total) toast(`+${r.total} Soul Remnant`); return draw(); }
    const a = t.closest('[data-a]')?.getAttribute('data-a');
    if (a === 'fates') { page = 'fates'; window.scrollTo(0, 0); return draw(); }
    if (a === 'wheels') { page = 'stone'; window.scrollTo(0, 0); return draw(); }
    if (a === 'home') return soulHome(id);
  };
}
/** Be born again: as yourself (the same birth, new dice), or into a stranger's cradle (fate's, or the one you chose). */
async function bornAgain(soul: Soul, way: string) {
  const d = await loadSoul(soul.id);
  if (d?.life && !d.life.state.dead) return open(soul.id);
  soul = d?.soul || soul;
  const seed = (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
  const start: LifeStart = { gifts: soul.gifts, held: soul.held || [], fates: way === 'self' ? [] : fatesForLife(soul), echo: echoForNext(soul) };
  const last = [...soul.lives].reverse().find(l => l.birth);
  let state;
  if (way === 'self' && last?.birth) state = returnAsBefore(last.birth, 'regression', seed, start);
  else {
    const c = way.startsWith('c') ? soul.cradles?.[+way.slice(1)] : undefined;
    const r = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    const fate = c || { place: r() < 0.5 ? 'reed' as const : 'county' as const, background: BACKGROUNDS[Math.floor(r() * BACKGROUNDS.length)].id };
    state = newLife(seed, 'regression', { ...start, fate });
  }
  const { cradles: _c, choose: _m, ...rest } = soul;
  const fresh: Soul = { ...rest, held: [] };   // what was held now lives in this life; the cradles are spent
  run = { soul: fresh, state, playSeconds: 0, since: Date.now() };
  if (ai === undefined) ai = await makeClient();
  await persist(); game();
}

/** A new life for this soul: new dice, a fresh world (REGRESSION.md §2). Never over a life still being lived. */
async function startLife(soul: Soul) {
  const d = await loadSoul(soul.id);
  if (d?.life && !d.life.state.dead) return open(soul.id);
  const seed = (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
  run = { soul, state: soul.mode === 'regression' ? newLife(seed, 'regression', { gifts: soul.gifts, fates: fatesForLife(soul) }) : newLife(seed, soul.mode), playSeconds: 0, since: Date.now() };
  if (ai === undefined) ai = await makeClient();
  await persist(); game();
}

function download(d: SoulSlot) {
  const blob = new Blob([exportSoulText(d)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `withered-bones-soul-${(d.soul.name || 'nameless').replace(/\s+/g, '-').toLowerCase()}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function open(id: string) {
  const d = await loadSoul(id); if (!d) return title();
  if (!d.life) return title();
  run = { soul: d.soul, state: d.life.state, playSeconds: d.life.playSeconds, since: Date.now() };
  if (d.life.state.dead) return endLife();   // it ended while away (or was imported dead): the soul keeps it now
  if (ai === undefined) ai = await makeClient();
  game();
}

async function graveScreen() {
  const list = await graveyard();
  app.innerHTML = `<div class="title-screen"><h1 style="font-size:44px;margin-top:20px">GRAVEYARD</h1>
    ${list.length ? list.map(g => `<div class="panel-box"><h3>${esc(g.name)} <span class="muted">(${g.age})</span></h3><div class="muted">${esc(g.date)}</div><p><i>${esc(g.epitaph)}</i></p></div>`).join('') : '<p class="muted">No graves yet. Give it time.</p>'}
    <button class="back" data-a="back">← Back</button></div>`;
  app.onclick = e => { if ((e.target as HTMLElement).closest('[data-a="back"]')) title(); };
}

/** A life has ended: the soul keeps it, the graveyard has its stone, and the tomb is shown. */
async function endLife() {
  if (!run) return title();
  const s = run.state;
  await bury(s, dateText(s.t));
  const r = closeLife(run.soul, s, dateText(s.t));
  run.soul = r.soul; run.ended = true; await persist();
  void postBest(run.soul);
  reckoned = r.lines.length ? { lines: r.lines, total: r.total, levelBefore: r.levelBefore } : null;
  tomb(s);
}
/** What the last death earned, shown after the tomb (update 057). */
let reckoned: { lines: Line[]; total: number; levelBefore: number } | null = null;
function reckoning() {
  if (!run || !reckoned) return title();
  app.innerHTML = reckoningScreen(run.soul, run.state, reckoned.lines, reckoned.total, reckoned.levelBefore);
  reckoned = null;
  const soulId = run.soul.id, returns = run.soul.mode === 'regression';
  app.onclick = e => { if ((e.target as HTMLElement).closest('[data-a="back"]')) { if (returns) soulHome(soulId); else title(); } };
}
function tomb(s: GameState) {
  const told = s.textCache?.chronicle, soul = run?.soul;
  const next = !soul ? 'Return' : soul.mode === 'regression' ? 'Let go' : 'Return';
  const after = soul?.mode === 'regression' ? '<p class="tomb-after">Something of you does not go into the ground. It is pulled away, backwards, the way water runs back into a cup.</p>' : '';
  app.innerHTML = `<div class="tomb"><h1>${esc(s.char.name)}</h1><div class="muted">${esc(dateText(s.t))}</div>
    <div class="stone">${esc(s.textCache?.epitaph || s.epitaph || '')}</div>
    ${told ? `<div class="label">The life</div><p class="told">${esc(told)}</p>` : ''}
    <div class="label">Chronicle</div>
    <div class="chronicle">${s.chronicle.map(e => `<div class="chron"><span>Age ${e.age}</span> · ${esc(e.text)}</div>`).join('')}</div>
    <div class="label">What they learned in life</div>
    <div class="chronicle">${journalView(s).flatMap(g => g.entries.filter(e => e.status === 'confirmed').map(e => `<div class="chron">${esc(e.text)}</div>`)).join('') || '<div class="chron muted">Nothing beyond the village.</div>'}</div>
    ${after}<button class="back" data-a="back">← ${next}</button></div>`;
  app.onclick = e => { if ((e.target as HTMLElement).closest('[data-a="back"]')) { if (reckoned) reckoning(); else title(); } };
  if (!told) void chronicleLater(s);
}
/** At death, the AI may write the life as a last page. The plain Chronicle is already on the stone. */
async function chronicleLater(s: GameState) {
  if (ai === undefined) ai = await makeClient();
  const r = await writeChronicle(ai ?? null, s);
  if (ai) await saveUsage(ai.usage);
  if (!r) return;
  const done = applyText(applyText(s, 'chronicle', r.chronicle), 'epitaph', r.epitaph);
  if (run && run.state.id === s.id) {
    run.state = done;
    run.soul = { ...run.soul, lives: run.soul.lives.map(l => (l.diedAt === done.t && l.name === done.char.name ? { ...l, epitaph: r.epitaph || l.epitaph } : l)) };
    await persist();
  }
  await bury(done, dateText(done.t));
  if (document.querySelector('.tomb')) tomb(done);
}

// ---------- the game screen (update 055: header card, the moment as a card, the bottom bar, sheets) ----------
function rightPanel(s: GameState) {
  const unseen = Object.values(s.knowledge.records).filter(r => !r.seen).length;
  const body = tab === 'journal' ? journalPanel(s, jf) : tab === 'people' ? peoplePanel(s, psel, pfilt) : tab === 'places' ? placesPanel(s, plsel) : chroniclePanel(s);
  // People is its own sheet (the People button); the Journal sheet keeps the journal, the places and the chronicle (update 055)
  if (tab === 'people') return `<div class="sheet-head"><h2>People</h2><button class="closebtn" data-a="closeall">✕</button></div>${body}`;
  const names = { journal: `Journal${unseen ? ` (${unseen})` : ''}`, places: 'Places', chronicle: 'Chronicle' };
  return `<div class="sheet-head"><h2>Journal</h2><button class="closebtn" data-a="closeall">✕</button></div><div class="tabs">${(['journal', 'places', 'chronicle'] as const).map(t => `<button data-tab="${t}" class="${tab === t ? 'on' : ''}">${names[t]}</button>`).join('')}</div>${body}`;
}

/** The Inventory window: drawn over the game when open (button, the I key; closed by ✕, Escape or tapping outside). */
function drawInv(s: GameState) {
  const el = document.getElementById('inv'); if (!el) return;
  el.classList.toggle('open', invOpen || mapOpen);
  if (mapOpen) { el.innerHTML = `<div class="inv-win mapwin">${mapPanel(s, mapId, mapSel, journey)}</div>`; return; }
  el.innerHTML = invOpen ? `<div class="inv-win bagwin">${belongingsPanel(s, sel, invf)}</div>` : '';
}
function game() {
  if (!run) return title();
  const s = run.state;
  if (!document.getElementById('story')) {
    app.innerHTML = `<div class="shell"><div id="hc"></div>
      <main class="story" id="story"><div class="log" id="log"></div><div id="cardwrap"></div></main>
      <div class="dockwrap" id="dockwrap"></div></div>
      <aside class="sheet left" id="left"></aside><aside class="sheet right" id="right"></aside><aside class="sheet menu" id="menu"></aside>
      <div class="backdrop" id="backdrop" data-a="closeall"></div><div class="inv" id="inv"></div><div class="btwrap" id="bt" data-a="btclose"></div>`;
    app.onclick = onGameClick;
  }
  document.getElementById('hc')!.innerHTML = headerCard(s);
  document.getElementById('left')!.innerHTML = characterSheet(s);
  document.getElementById('right')!.innerHTML = rightPanel(s);
  const M = document.getElementById('menu')!; M.innerHTML = menuSheet(); M.classList.toggle('open', menuOpen);
  drawInv(s);
  const jq = document.getElementById('jq') as HTMLInputElement | null;
  if (jq) jq.oninput = () => { jf.q = jq.value; redrawJournalList(); };
  const js = document.getElementById('jsort') as HTMLSelectElement | null;
  if (js) js.onchange = () => { jf.sort = js.value as JournalFilter['sort']; redrawJournalList(); };
  // the log: everything before your last choice is the story so far; from your last choice on is the moment, in the card
  let lastChoice = -1;
  s.log.forEach((l, i) => { if (l.k === 'choice') lastChoice = i; });
  const told = new Set<string>();
  const line = (l: GameState['log'][number], old: boolean) => {
    const pic = l.img && l.k !== 'portrait' ? `<img class="scene-img${/^npc-/.test(l.img) ? ' tall' : ''}" src="${img(l.img)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : '';
    const key = l.a != null ? String(l.a) : '', aiText = key ? s.textCache?.[key] : undefined;
    if (aiText && (l.k === 'narr' || l.k === 'warm' || l.k === 'death')) {
      if (told.has(key)) return pic;                 // the AI passage stands for all the narration of that action
      told.add(key);
      return `${pic}<p class="line narr ai ${key === fresh ? 'fresh' : ''} ${old ? 'old' : ''}">${esc(aiText)}</p>`;
    }
    // speech (update 055): who is talking, small and gold; then what they said
    if (l.k === 'talk') { const m = /^([^":]{2,90}): (.*)$/s.exec(l.t); if (m) return `${pic}<div class="talk ${old ? 'old' : ''}"><div class="talk-who">${esc(m[1])}</div><p class="talk-say">${esc(m[2])}</p></div>`; }
    if (l.k === 'portrait') return `<figure class="portrait ${old ? 'old' : ''}"><img src="${img(l.img!)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.remove()"><figcaption>${esc(l.t)}</figcaption></figure>`;
    return `${pic}<p class="line ${l.k} ${old ? 'old' : ''}">${esc(l.t)}</p>`;
  };
  const from = Math.max(0, lastChoice);
  document.getElementById('log')!.innerHTML = s.log.slice(0, from).map(l => line(l, true)).join('');
  const passage = s.log.slice(from).map(l => line(l, false)).join('');
  fresh = '';
  const sc = SCENES[s.scene.id];
  const all = choicesOf(s), atHubScene = s.scene.id === HUB[s.location];
  const canWait = all.some(c => c.id === 'time' && !c.locked);
  const ch = (atHubScene ? all.filter(c => !c.to) : all).filter(c => c.id !== 'time');   // roads live on the map (update 052); time lives on the bottom bar (055)
  // a journey of several roads: arrived, go on, or the way has closed
  let travelBar = '';
  if (journey && journey === s.location) { toast(`You have come to ${placeLabel(s, journey)}.`); journey = ''; }
  if (journey && atHubScene && !s.dead) {
    const plan = planTo(s, journey);
    if (plan.ok) travelBar = `<button class="choice journey" data-go="${esc(plan.choiceId!)}" data-dest="${esc(journey)}"><span class="n">↦</span><span>Go on toward ${esc(placeLabel(s, journey))}<span class="hint">${esc(all.find(c => c.id === plan.choiceId)?.text || '')}</span></span></button>`;
    else { travelBar = `<p class="line sys">The way to ${esc(placeLabel(s, journey))} is closed: ${esc(plan.why || '')}</p>`; journey = ''; }
  }
  const roadsHere = atHubScene && all.some(c => c.to && c.to !== s.location);
  const mapBtn = atHubScene && !s.dead ? `<button class="choice maplink" data-a="map"><span class="n">🗺</span><span>Travel: open the map${roadsHere ? '' : ' <span class="hint">No road leads out from here that you can take now.</span>'}</span></button>` : '';
  const choices = travelBar + (sc.input ? `<div class="input-row"><input id="inp" maxlength="${sc.input.max}" placeholder="${esc(sc.input.placeholder)}" autocomplete="off"></div>` : '')
    + (ch.map((c, i) => `<button class="choice st-${c.style} ${c.locked ? 'locked' : ''}" data-c="${esc(c.id)}" ${c.locked ? 'disabled' : ''}><span class="n">${c.style !== 'plain' ? STYLE_ICON[c.style] : i + 1}</span><span>${esc(c.text)}${c.locked ? `<span class="hint">${esc(c.locked)}</span>` : c.hint ? `<span class="hint">${esc(c.hint)}</span>` : ''}</span><kbd>${i + 1}</kbd></button>`).join('')) + mapBtn;
  document.getElementById('cardwrap')!.innerHTML = eventCard(s, passage, choices);
  const unseen = Object.values(s.knowledge.records).filter(r => !r.seen).length;
  if (!canWait) waitOpen = false;
  document.getElementById('dockwrap')!.innerHTML = s.char.background ? dock(s, canWait, waitOpen, unseen) : '';
  const inp = document.getElementById('inp') as HTMLInputElement | null;
  if (inp) { inp.focus(); inp.onkeydown = e => { if (e.key === 'Enter') choose('ok'); }; }
  // optional: type what you want to do (AI matches it to one of the choices above; the game still checks it)
  // talking to someone: say anything, in your own words, and they answer (AI on; update 020)
  const talking = ['p.talk', 'p.chat'].includes(s.scene.id) && s.npcs[s.scene.data?.id];
  if (talking && ai?.ready && !s.dead) {
    const n = s.npcs[s.scene.data!.id];
    const box = document.createElement('div'); box.className = 'input-row free';
    box.innerHTML = `<input id="say" maxlength="200" placeholder="Say something to ${esc(n.name)}…" autocomplete="off">`;
    document.getElementById('choices')!.appendChild(box);
    const said = document.getElementById('say') as HTMLInputElement;
    said.onkeydown = e => { if (e.key === 'Enter' && said.value.trim()) void sayTo(n.id, said.value.trim()); };
  } else if (!sc.input && ai?.ready && ai.settings.freeText && !s.dead) {
    const box = document.createElement('div'); box.className = 'input-row free';
    box.innerHTML = '<input id="free" maxlength="200" placeholder="Or say what you do…" autocomplete="off">';
    document.getElementById('choices')!.appendChild(box);
    const free = document.getElementById('free') as HTMLInputElement;
    free.onkeydown = e => { if (e.key === 'Enter' && free.value.trim()) void freeText(free.value); };
  }
  // scroll so the card (the moment) starts at the top of the view; the story so far is above it
  const story = document.getElementById('story')!, card = document.getElementById('card')!;
  story.scrollTop = Math.max(0, card.offsetTop - story.offsetTop - 6);
}

async function onGameClick(e: MouseEvent) {
  const t = e.target as HTMLElement;
  const c = t.closest('[data-c]'); if (c) { if (journey && !c.closest('.journey')) journey = ''; return choose(c.getAttribute('data-c')!); }   // choosing anything else ends a journey
  // the map (update 052): look, pick a place, set out. Setting out runs the scene's own road choice, so every rule still holds.
  const mt = t.closest('[data-maptab]'); if (mt && run) { mapId = mt.getAttribute('data-maptab')!; mapSel = ''; mapOpen = true; return drawInv(run.state); }
  const ms = t.closest('[data-mapsel]'); if (ms && run) { const v = ms.getAttribute('data-mapsel')!; mapSel = mapSel === v ? '' : v; return drawInv(run.state); }
  const go = t.closest('[data-go]'); if (go && run) {
    const id = go.getAttribute('data-go')!, dest = go.getAttribute('data-dest')!;
    const plan = planTo(run.state, dest);
    if (!plan.ok || plan.choiceId !== id) { toast(plan.why || 'You cannot go that way now.'); return drawInv(run.state); }   // never trust a stale button
    journey = dest; mapOpen = false; mapSel = ''; drawInv(run.state); return choose(id);
  }
  // the People tab: going to someone, or sending word, is an action like a choice
  // the Inventory window: tap to look closely; put on, take off, leave behind (free; no time passes)
  const pfb = t.closest('[data-pf]'); if (pfb && run) { pfilt = pfb.getAttribute('data-pf') as PeopleFilter; psel = ''; document.getElementById('right')!.innerHTML = rightPanel(run.state); return; }
  const pl = t.closest('[data-plsel]'); if (pl && run) { const v = pl.getAttribute('data-plsel')!; plsel = plsel === v ? '' : v; document.getElementById('right')!.innerHTML = rightPanel(run.state); return; }
  const pg = t.closest('[data-psel-go]'); if (pg && run) { tab = 'people'; psel = pg.getAttribute('data-psel-go')!; document.getElementById('right')!.innerHTML = rightPanel(run.state); return; }
  const ps = t.closest('[data-psel]'); if (ps && run) { const v = ps.getAttribute('data-psel')!; psel = psel === v ? '' : v; document.getElementById('right')!.innerHTML = rightPanel(run.state); return; }
  // a worn thing tapped on the Self sheet: the Bag opens with its card (update 055)
  const ws = t.closest('[data-wornsel]'); if (ws && run) { sel = ws.getAttribute('data-wornsel')!; invOpen = true; mapOpen = false; document.getElementById('left')?.classList.remove('open'); document.getElementById('backdrop')?.classList.remove('on'); return drawInv(run.state); }
  const sl = t.closest('[data-sel]'); if (sl && run) { const v = sl.getAttribute('data-sel')!; sel = sel === v ? '' : v; drawInv(run.state); if (sel) document.querySelector('#inv .itemcard')?.scrollIntoView({ block: 'nearest' }); return; }
  const cp = t.closest('[data-callpet]'); if (cp) { sel = ''; return meta(st => callPet(st, Number(cp.getAttribute('data-callpet')))); }
  const fi = t.closest('[data-invf]'); if (fi && run) { invf = fi.getAttribute('data-invf')!; drawInv(run.state); return; }
  if (t.id === 'inv') { invOpen = false; mapOpen = false; sel = ''; if (run) drawInv(run.state); return; }   // tapping outside the window closes it
  const dr = t.closest('[data-drop]'); if (dr) { sel = ''; return meta(st => dropItem(st, dr.getAttribute('data-drop')!)); }
  const wr = t.closest('[data-wear]'); if (wr) sel = ''; if (wr) return meta(st => wearItem(st, wr.getAttribute('data-wear')!));
  const tk = t.closest('[data-takeoff]'); if (tk) sel = ''; if (tk) return meta(st => takeOff(st, tk.getAttribute('data-takeoff') as Slot));
  const pv = t.closest('[data-visit]'); if (pv) return meta(st => goToPerson(st, pv.getAttribute('data-visit')!));
  const pw = t.closest('[data-word]'); if (pw) return meta(st => sendWord(st, pw.getAttribute('data-word')!, pw.getAttribute('data-how')!));
  const chipEl = t.closest('[data-jf]'); if (chipEl) { jf.status = chipEl.getAttribute('data-jf') as JournalFilter['status']; document.querySelectorAll('[data-jf]').forEach(b => b.classList.toggle('on', b === chipEl)); redrawJournalList(); return; }
  const secEl = t.closest('[data-jsec]'); if (secEl) {
    const title = secEl.getAttribute('data-jsec')!;
    jf.folded = jf.folded.includes(title) ? jf.folded.filter(x => x !== title) : [...jf.folded, title];
    saveFolded(); redrawJournalList(); return;
  }
  const tb = t.closest('[data-tab]'); if (tb) {
    tab = tb.getAttribute('data-tab') as typeof tab;
    game();
    // opening the Journal marks its entries as read (after drawing, so the "new" markers show once)
    if (tab === 'journal' && run) { for (const id of Object.keys(run.state.knowledge.records)) if (!run.state.knowledge.records[id].seen) run.state = markSeen(run.state, id); await persist(); }
    return;
  }
  const nb = t.closest('[data-note]'); if (nb && run) {
    const id = nb.getAttribute('data-note')!, cur = run.state.knowledge.records[id]?.playerNote || '';
    const text = prompt('Your note:', cur); if (text === null) return;
    run.state = setPlayerNote(run.state, id, text); await persist(); return game();
  }
  const wt = t.closest('[data-wait]'); if (wt) { waitOpen = false; return choose('time', wt.getAttribute('data-wait')!); }
  const a = t.closest('[data-a]')?.getAttribute('data-a');
  if (a === 'btclose') { document.getElementById('bt')?.classList.remove('open'); return; }
  if (a === 'time' && run) { waitOpen = !waitOpen; return game(); }
  if (a === 'menu' && run) { menuOpen = !menuOpen; document.getElementById('menu')?.classList.toggle('open', menuOpen); document.getElementById('backdrop')?.classList.toggle('on', menuOpen); return; }
  if (a && a !== 'time' && waitOpen) { waitOpen = false; document.querySelector('.waitpick')?.remove(); document.querySelector('.dock-time')?.classList.remove('on'); }
  if (a === 'save') { await persist(); toast('Saved.'); }
  if (a === 'export' && run) { await persist(); download({ soul: run.soul, life: { state: run.state, savedAt: Date.now(), playSeconds: secondsNow() } }); }
  if (a === 'title') { menuOpen = false; await persist(); title(); }
  // the side panels on small screens: open one at a time, and always closable (button, or tap the dark backdrop)
  const L = document.getElementById('left'), R = document.getElementById('right'), B = document.getElementById('backdrop');
  const sync = () => B?.classList.toggle('on', !!(L?.classList.contains('open') || R?.classList.contains('open') || document.getElementById('menu')?.classList.contains('open')));
  const M = document.getElementById('menu');
  if (a === 'panel' || a === 'people') {
    L?.classList.remove('open'); M?.classList.remove('open'); menuOpen = false;
    const want = a === 'people' ? 'people' : 'journal', showing = R?.classList.contains('open') && (tab === 'people') === (want === 'people');
    if (showing) R?.classList.remove('open');
    else { if ((tab === 'people') !== (want === 'people')) tab = want; if (run) R!.innerHTML = rightPanel(run.state); R?.classList.add('open'); }
    sync();
  }
  if (a === 'map' && run) { M?.classList.remove('open'); menuOpen = false; mapOpen = !mapOpen; invOpen = false; mapSel = ''; L?.classList.remove('open'); R?.classList.remove('open'); sync(); return drawInv(run.state); }
  if (a === 'journeystop' && run) { journey = ''; toast('You stop where you are.'); drawInv(run.state); return game(); }
  if ((a === 'inv' || a === 'invclose') && run) { M?.classList.remove('open'); menuOpen = false; invOpen = a === 'inv'; mapOpen = false; sel = ''; L?.classList.remove('open'); R?.classList.remove('open'); sync(); drawInv(run.state); }
  if (a === 'stats') { R?.classList.remove('open'); M?.classList.remove('open'); menuOpen = false; L?.classList.toggle('open'); sync(); }
  if (a === 'closeall') { L?.classList.remove('open'); R?.classList.remove('open'); M?.classList.remove('open'); menuOpen = false; sync(); }
}

/** Run an action that is not one of the scene's choices (from the People tab), with the same saving and undo. */
async function meta(fn: (s: GameState) => GameState) {
  if (!run) return;
  try { const before = run.state; run.state = fn(run.state); run.prev = before; } catch (err) { return toast((err as Error).message); }
  await persist(); game(); void narrateLater(run.prev ?? run.state, run.state);
}
async function choose(id: string, given?: string) {
  if (!run) return;
  if (id === 'ui:title') { await persist(); return title(); }
  if (id === 'ui:tomb') return endLife();
  const inp = document.getElementById('inp') as HTMLInputElement | null;
  try {
    const before = run.state;
    run.state = act(run.state, id, given ?? (inp ? inp.value : undefined));
    run.prev = before;   // only for the breakthrough screen and the narrator; never saved
  } catch (err) { return toast((err as Error).message); }
  await persist();
  if (climbed(run.prev!, run.state)) { const bt = document.getElementById('bt'); if (bt) { bt.innerHTML = breakthroughScreen(run.prev!, run.state); bt.classList.add('open'); } void postBest(run.soul, run.state); }
  game();
  void narrateLater(run.prev ?? run.state, run.state);
}

async function sayTo(id: string, text: string) {
  if (!run || !ai) return;
  toast('…');
  const reply = await talkReply(ai, run.state, id, text);
  await saveUsage(ai.usage);
  if (!reply) return toast('They look at you, and say nothing you can hear.');
  return meta(st => hearReply(st, id, text, reply));
}
async function freeText(text: string) {
  if (!run || !ai) return;
  const avail = choicesOf(run.state).filter(c => !c.locked && !c.id.startsWith('ui:')).map(c => ({ id: c.id, text: c.text }));
  toast('…');
  const r = await parseIntent(ai, text, avail);
  await saveUsage(ai.usage);
  if (r && r.actionId && r.confidence >= 0.6 && avail.some(a => a.id === r.actionId)) return choose(r.actionId);
  const close = r ? [r.actionId, ...r.alternatives].filter((x): x is string => !!x) : [];
  document.querySelectorAll('#choices .choice').forEach(b => b.classList.toggle('suggest', close.includes(b.getAttribute('data-c')!)));
  toast(close.length ? 'Not sure what you mean. Perhaps one of these.' : 'Nothing here fits that.');
}

/** Ask the AI for a better telling of what just happened. Never awaited by play: the template is already on screen. */
async function narrateLater(before: GameState, after: GameState) {
  if (ai === undefined) ai = await makeClient();
  if (!ai) return;
  const wasOver = ai.overBudget;
  const r = await narrate(ai, before, after);
  await saveUsage(ai.usage);
  if (ai.overBudget && !wasOver && !ai.usage.warned) { ai.usage.warned = true; await saveUsage(ai.usage); toast('The narrator falls silent for the rest of the month (budget reached).'); }
  if (!r || !run || run.state.id !== after.id) return;
  run.state = applyText(run.state, r.id, r.text);
  if (run.prev && run.prev.actions >= Number(r.id)) run.prev = applyText(run.prev, r.id, r.text);
  await persist();
  if (document.getElementById('log')) { fresh = r.id; game(); }
}

document.addEventListener('keydown', e => {
  if (!run || (e.target as HTMLElement).tagName === 'INPUT') return;
  if (/^[1-9]$/.test(e.key)) { const btn = document.querySelectorAll<HTMLButtonElement>('#choices .choice')[Number(e.key) - 1]; if (btn && !btn.disabled) btn.click(); }
  if (e.key === 's' || e.key === 'S') { persist().then(() => toast('Saved.')); }
  if ((e.key === 'i' || e.key === 'I') && document.getElementById('log')) { invOpen = !invOpen; mapOpen = false; sel = ''; drawInv(run.state); }
  if ((e.key === 'm' || e.key === 'M') && document.getElementById('log')) { mapOpen = !mapOpen; invOpen = false; mapSel = ''; drawInv(run.state); }
  const sheetOpen = !!document.querySelector('.sheet.open') || waitOpen || !!document.querySelector('.btwrap.open');
  if ((e.key === 'c' || e.key === 'C') && document.getElementById('story')) (document.querySelector('.dock [data-a="stats"]') as HTMLElement | null)?.click();
  if ((e.key === 'j' || e.key === 'J') && document.getElementById('story')) (document.querySelector('.dock [data-a="panel"]') as HTMLElement | null)?.click();
  if (e.key === 'Escape' && sheetOpen) { waitOpen = false; menuOpen = false; document.querySelectorAll('.sheet.open, .btwrap.open').forEach(x => x.classList.remove('open')); document.getElementById('backdrop')?.classList.remove('on'); document.querySelector('.waitpick')?.remove(); document.querySelector('.dock-time')?.classList.remove('on'); return; }
  if (e.key === 'Escape') { if (invOpen || mapOpen) { invOpen = false; mapOpen = false; sel = ''; drawInv(run.state); return; } persist().then(title); }
});
