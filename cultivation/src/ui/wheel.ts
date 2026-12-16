// The Wheels of Fate and the Deeds of the Soul: screens (update 059/060; REGRESSION.md §14). HTML renderers only; the
// draw itself is ui/drawanim.ts (loaded when a wheel is cast).
import type { Soul } from '../save/souls';
import { soulLevel, slotsFor, slotsUsed, whyNotFate, countsOf } from '../save/souls';
import { FATES, WHEELS, WHEEL, RARITY_WORD, RARITY_SEAL, RARITIES, PITY_HEAVEN, PITY_EARTH, slotsOf, type FateDef, type WheelId } from '../data/fates';
import { DEEDS, DEED_GROUP, type DeedDef } from '../data/deeds';
import { esc } from './render';

const stars = (n: number) => `<span class="fstars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
const KIND: Record<FateDef['kind'], string> = { root: 'Root', trait: 'Trait', birth: 'Family', gift: 'Fate' };
const top = (soul: Soul, sup: string, title: string, line: string) => `<div class="rk-sup">${sup}</div><h1 class="small-h">${title}</h1><p class="tag">${line}</p>
  <div class="bt-soul"><span class="seal">輪</span><b>${esc(soul.name)}</b><span>Soul Level ${soulLevel(soul)}</span><span class="bt-rem">${soul.remnant} Soul Remnant</span></div>`;

/** One fate as a card: owned (seal, name, stars, what it does) or unknown ("?", only its grade shows). */
export function fateCard(f: FateDef, n: number, opts: { pick?: boolean; on?: boolean; why?: string | null } = {}) {
  if (!n) return `<div class="fcard r-${f.rarity} unknown"><span class="fseal">?</span><b>Unknown fate</b><small>${RARITY_SEAL[f.rarity]} ${RARITY_WORD[f.rarity]}</small></div>`;
  const el = opts.pick ? 'button' : 'div';
  return `<${el} class="fcard r-${f.rarity}${opts.on ? ' on' : ''}${opts.pick && opts.why && !opts.on ? ' shut' : ''}" ${opts.pick ? `data-fate="${f.id}"` : ''}>
    <span class="fseal">${f.seal}</span><b>${esc(f.name)}</b>${stars(n)}
    <small>${RARITY_SEAL[f.rarity]} ${RARITY_WORD[f.rarity]} · ${KIND[f.kind]}${slotsOf(f) > 1 ? ` · ${slotsOf(f)} slots` : ''}</small>
    <span class="fsays">${esc(f.says(n))}</span>${opts.pick && opts.why && !opts.on ? `<span class="fwhy">${esc(opts.why)}</span>` : ''}
  </${el}>`;
}

/** The three wheels and the collection. */
export function wheelsScreen(soul: Soul, living: boolean, tab: WheelId | 'book') {
  const col = soul.collection || {}, owned = FATES.filter(f => col[f.id]).length;
  const tabs = `<div class="bag-tabs wheel-tabs">${WHEELS.map(w => `<button class="${tab === w.id ? 'on' : ''}" data-wtab="${w.id}">${esc(w.name.replace(/^The /, ''))}</button>`).join('')}<button class="${tab === 'book' ? 'on' : ''}" data-wtab="book">Collection · ${owned}/${FATES.length}</button></div>`;
  let body = '';
  if (tab === 'book') body = WHEELS.map(w => `<div class="label gifts-label">${esc(w.name)}</div><div class="fgrid">${RARITIES.slice().reverse().flatMap(r => FATES.filter(f => f.wheel === w.id && f.rarity === r)).map(f => fateCard(f, col[f.id] || 0)).join('')}</div>`).join('');
  else {
    const w = WHEEL[tab], c = countsOf(soul, tab);
    const why = (cost: number) => soul.remnant < cost ? `Needs ${cost}` : '';
    const mine = FATES.filter(f => f.wheel === tab), have = mine.filter(f => col[f.id]).length;
    body = `<div class="wheel-stage w-${tab}"><div class="wheel-ring"></div><div class="wheel-core"><span class="seal">${w.seal}</span></div></div>
      <div class="wheel-name"><b>${esc(w.name)}</b><span>${esc(w.what)} · ${have} of ${mine.length} held</span></div>
      <p class="wheel-pity">Heaven grade within <b>${PITY_HEAVEN - c.heaven}</b> · Earth grade or better within <b>${PITY_EARTH - c.earth}</b></p>
      <div class="wheel-cast">
        <button class="primary" data-cast="1" ${why(w.one) ? 'disabled' : ''}><b>Cast once</b><small>${why(w.one) || `${w.one} Soul Remnant`}</small></button>
        <button class="primary" data-cast="10" ${why(w.ten) ? 'disabled' : ''}><b>Cast ten times</b><small>${why(w.ten) || `${w.ten} Soul Remnant`}</small></button>
      </div>
      <div class="wheel-rates">${RARITIES.slice().reverse().map(r => `<span class="r-${r}">${RARITY_SEAL[r]} ${RARITY_WORD[r]}</span>`).join(' · ')}<br>Ten draws hold a Profound or better. A duplicate raises a fate a star; past three it returns Soul Remnant.</div>
      <div class="fgrid small">${RARITIES.slice().reverse().flatMap(r => mine.filter(f => f.rarity === r)).map(f => fateCard(f, col[f.id] || 0)).join('')}</div>`;
  }
  return `<div class="title-screen soul-screen bridge wheel">${top(soul, 'The Wheels of Fate', 'Cast into the current', living ? 'What the current gives, the soul keeps. It shapes the next birth, not this life.' : 'What the current gives you, the soul keeps, life after life. Equip it on the home of the soul.')}
    ${tabs}${body}
    <div class="ns-acts"><button data-a="fates">Equip fates</button><button class="primary" data-a="home">Back to the soul</button></div></div>`;
}

/** Choosing which fates to bring into the next life (fate slots by Soul Level; one root and one family at most). */
export function fatesScreen(soul: Soul) {
  const col = soul.collection || {}, chosen = soul.fates || [];
  const own = RARITIES.slice().reverse().flatMap(r => FATES.filter(f => f.rarity === r && col[f.id]));
  return `<div class="title-screen soul-screen bridge wheel">${top(soul, 'The Wheels of Fate', 'Fates for the next life', 'The current will arrange the next life around them. Returning as yourself brings none: you are who you were.')}
    <div class="mem-count">Slots <b>${slotsUsed(chosen)}</b> of ${slotsFor(soul)} · more slots come with Soul Level</div>
    ${own.length ? `<div class="fgrid">${own.map(f => fateCard(f, col[f.id], { pick: true, on: chosen.includes(f.id), why: whyNotFate(soul, f.id) })).join('')}</div>` : '<p class="muted home-note">No fates yet. Cast into the current to draw some.</p>'}
    <div class="ns-acts"><button data-a="wheels">The Wheels</button><button class="primary" data-a="home">Back to the soul</button></div></div>`;
}

/** Deeds of the Soul: done once, claimed once. */
export function deedsScreen(soul: Soul) {
  const st = soul.deeds || {}, ready = DEEDS.filter(d => st[d.id] === 'done');
  const row = (d: DeedDef) => { const s = st[d.id];
    return `<div class="deed${s === 'claimed' ? ' claimed' : s === 'done' ? ' ready' : ''}"><div class="dd-text"><b>${esc(d.name)}</b><small>${esc(d.says)}</small></div>
      <div class="dd-act">${s === 'done' ? `<button class="primary" data-claim="${d.id}">Claim ${d.reward}</button>` : s === 'claimed' ? `<span class="dd-got">✓ ${d.reward}</span>` : `<span class="dd-wait">${d.reward}</span>`}</div></div>`; };
  const groups = (Object.keys(DEED_GROUP) as DeedDef['group'][]).map(g => `<div class="label gifts-label">${DEED_GROUP[g]}</div><div class="deeds">${DEEDS.filter(d => d.group === g).map(row).join('')}</div>`).join('');
  const got = DEEDS.filter(d => st[d.id] === 'claimed').length;
  return `<div class="title-screen soul-screen bridge deedsx">${top(soul, 'Deeds of the Soul', 'What the soul has done', `${got} of ${DEEDS.length} claimed. Each is paid once, and counts toward Soul Level.`)}
    ${ready.length ? `<div class="ns-acts"><button class="primary" data-claim="all">Claim all · ${ready.reduce((n, d) => n + d.reward, 0)} Soul Remnant</button></div>` : ''}
    ${groups}
    <div class="ns-acts"><button class="primary" data-a="home">Back to the soul</button></div></div>`;
}
