// The soul screens (update 056; docs/REGRESSION.md §9, §11): what you see outside a life. Pure HTML renderers.
// Outside a life the SOUL is speaking (§1.6), so it may use any word it confirmed in any life; a word it never confirmed
// is not shown. Here that means: no realm names and no place names, only names, ages, lives.
import type { SoulView, Soul, PastLife } from '../save/souls';
import { soulLevel, SOUL_MAX } from '../save/souls';
import { esc } from './render';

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
    const main = v.life && !v.corrupt ? `<button class="primary" data-a="continue" data-id="${esc(s.id)}">Continue</button>`
      : !ended && !v.corrupt ? `<button class="primary" data-a="nextlife" data-id="${esc(s.id)}">${lived ? 'Begin the next life' : 'Begin the first life'}</button>` : '';
    return `<div class="soulcard m-${s.mode}">
      <div class="sc-top"><span class="seal">${ch}</span><div class="sc-name"><b>${esc(s.name)}</b><small>${word} · Soul Level ${soulLevel(s)} · ${s.remnant} Soul Remnant</small></div></div>
      <div class="sc-life">${status}</div>
      <div class="sc-meta">${livesWord(lived)} lived${v.playSeconds ? ` · this life played ${fmtPlay(v.playSeconds)}` : ''}</div>
      <div class="sc-acts">${main}${lived ? `<button data-a="pastlives" data-id="${esc(s.id)}">Past lives</button>` : ''}<button data-a="exportsoul" data-id="${esc(s.id)}">Export</button><button class="danger" data-a="release" data-id="${esc(s.id)}">Release</button></div>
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

/** Making a soul: its name, and how its lives end. */
export function newSoulScreen(mode: Soul['mode']) {
  const opt = (m: Soul['mode'], title: string, text: string, rec = '') => `<button class="mode-card${mode === m ? ' on' : ''}" data-mode="${m}">
    <span class="seal">${MODE[m][0]}</span><span class="mc-text"><b>${title}${rec ? ` <i>${rec}</i>` : ''}</b><small>${text}</small></span></button>`;
  return `<div class="title-screen soul-screen">
    <h1 class="small-h">A NEW SOUL</h1>
    <label class="soul-name"><span class="label">The soul's name</span><input id="soulname" maxlength="32" placeholder="A name for the soul, not for the body" autocomplete="off"></label>
    <p class="muted small">Each life has its own name. This one is the soul's: it is how it is known between lives, and on the board of the highest souls.</p>
    <div class="label">How its lives end</div>
    <div class="mode-pick">
      ${opt('regression', 'Regression', 'When you die, your soul is washed back to the beginning of the world and lives again. What it holds on to, it keeps.', 'the main way')}
      ${opt('mortal', "Mortal's Path", 'One life. When you die, it is over. Nothing carries on. The hardest way.')}
    </div>
    <div class="ns-acts"><button class="primary" data-a="makesoul">Begin</button><button data-a="back">← Back</button></div>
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
