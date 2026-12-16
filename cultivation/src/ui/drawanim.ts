// THE DRAW (update 060; Momo chose option B: made in code, free). PixiJS draws the scene on the GPU (the stone, the
// brush, the red thread; the light of the rarity, sparks, Heaven's lightning); GSAP times it and turns the seals and
// scrolls of the reveal. Loaded only when a wheel is cast (a separate chunk), so the game itself stays light.
// Sequence: the wheel's own opening (~1.4 s) → the light rises in the colour of the best rarity (~1 s; Heaven: lightning,
// a flash, the screen shakes) → each seal stamps down and its scroll unrolls (one at a time in a ten-draw).
// Tap or Skip shows everything at once; tap again to close.
import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { gsap } from 'gsap';
import { FATE, RARITY_WORD, RARITY_SEAL, RARITIES, type Rarity, type WheelId } from '../data/fates';
import type { Drawn } from '../engine/wheel';
import { esc } from './render';

const COLOR: Record<Rarity, number> = { yellow: 0xc8c2b4, profound: 0x7cc4a8, earth: 0xa58cf0, heaven: 0xf2cf6b };
const ELEMENTS = [0xd9d4c4, 0x6fbf73, 0x5aa0e0, 0xe0603a, 0xc9a24a];   // metal, wood, water, fire, earth
const stars = (n: number) => `<span class="fstars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;

/** A soft round glow (drawn once on a canvas): the light of every rarity is this, tinted. */
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!, r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return Texture.from(c);
}

// The painted openings (AI clips, update 061): each wheel that has one plays it first, coloured for the best grade
// (public/vid/<name>-<rarity>.mp4, ~400 KB, loaded only when drawn).
const FILMS: Partial<Record<WheelId, { name: string }>> = { stone: { name: 'stone' }, brush: { name: 'brush' }, thread: { name: 'thread' } };

interface Spark { g: Sprite; vx: number; vy: number; life: number; max: number; size: number }

export async function playDraw(wheel: WheelId, results: Drawn[], done: () => void) {
  const best = results.reduce<Rarity>((b, r) => (RARITIES.indexOf(r.rarity) > RARITIES.indexOf(b) ? r.rarity : b), 'yellow');
  const tint = COLOR[best];
  // ---- the layer over the page ----
  const root = document.createElement('div');
  root.className = `drawx w-${wheel} r-${best}${results.length === 1 ? ' one' : ''}`;
  const film = FILMS[wheel];
  root.innerHTML = `<div class="dx-dark"></div>${film ? `<video class="dx-film" muted playsinline preload="auto" poster="vid/${film.name}-poster.webp" src="vid/${film.name}-${best}.mp4"></video>` : ''}<div class="dx-canvas"></div><div class="dx-flash"></div>
    <div class="dx-cards">${results.map((d, i) => { const f = FATE[d.id];
      return `<div class="dx-card r-${d.rarity}" data-i="${i}"><div class="dx-seal"><span>${f.seal}</span></div>
        <div class="dx-scroll"><b>${esc(f.name)}</b>${stars(d.stars)}<small>${RARITY_SEAL[d.rarity]} ${RARITY_WORD[d.rarity]}</small>
        ${d.isNew ? '<i class="dx-new">New</i>' : d.refund ? `<em>Already ★★★ · +${d.refund} Soul Remnant</em>` : '<em>A star more</em>'}</div></div>`; }).join('')}</div>
    <button class="dx-skip">Skip</button><p class="dx-tap">Tap to go on</p>`;
  document.body.appendChild(root);
  const app = new Application();
  await app.init({ resizeTo: window, backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
  root.querySelector('.dx-canvas')!.appendChild(app.canvas);
  const W = () => app.screen.width, H = () => app.screen.height;
  const scene = new Container(); app.stage.addChild(scene);
  const glowTex = glowTexture();
  const sparks: Spark[] = [];
  const spark = (x: number, y: number, color: number, speed: number, size = 2.2) => {
    const g = new Sprite(glowTex); g.anchor.set(0.5); g.tint = color; g.blendMode = 'add'; g.x = x; g.y = y;
    const sz = (size / 128) * (2 + Math.random() * 3); g.scale.set(sz); scene.addChild(g);
    const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random());
    sparks.push({ g, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 55 + Math.random() * 60, size: sz });
  };
  app.ticker.add(t => {
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.life += t.deltaTime; p.g.x += p.vx * t.deltaTime; p.g.y += p.vy * t.deltaTime; p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.04; p.g.alpha = Math.max(0, 1 - p.life / p.max); p.g.scale.set(p.size * (1 - 0.5 * p.life / p.max)); if (p.life >= p.max) { p.g.destroy(); sparks.splice(i, 1); } }
  });
  const video = root.querySelector<HTMLVideoElement>('.dx-film');
  const cx = () => W() / 2, cy = () => H() * 0.5;   // the burst is always in the middle of the screen (Momo, update 061)
  // the air of the current: slow drifting mist, and motes rising (they take the rarity's colour when the light comes)
  const air = new Container(); scene.addChildAt(air, 0);
  const mist = Array.from({ length: 7 }, (_, i) => { const m = new Sprite(glowTex); m.anchor.set(0.5); m.tint = 0x3b3552; m.alpha = 0.35; m.scale.set(3 + Math.random() * 3, 1.4 + Math.random()); m.x = Math.random() * W(); m.y = H() * (0.2 + 0.12 * i); air.addChild(m); return { m, v: 0.15 + Math.random() * 0.3 }; });
  const motes = Array.from({ length: 36 }, () => { const m = new Sprite(glowTex); m.anchor.set(0.5); m.tint = 0x8f8aa8; m.blendMode = 'add'; m.scale.set(0.02 + Math.random() * 0.03); m.x = Math.random() * W(); m.y = Math.random() * H(); m.alpha = 0.2 + Math.random() * 0.5; air.addChild(m); return { m, v: 0.2 + Math.random() * 0.6, f: Math.random() * 6 }; });
  app.ticker.add(t => {
    for (const x of mist) { x.m.x += x.v * t.deltaTime; if (x.m.x - 400 > W()) x.m.x = -400; }
    for (const x of motes) { x.m.y -= x.v * t.deltaTime; x.f += 0.03 * t.deltaTime; x.m.x += Math.sin(x.f) * 0.3; if (x.m.y < -10) { x.m.y = H() + 10; x.m.x = Math.random() * W(); } }
  });
  const tintMotes = () => { for (const x of motes) x.m.tint = tint; };
  const tl = gsap.timeline({ paused: !!video });
  if (video) {
    // the clip plays first; the light bursts over its last moments (or at once, if the clip cannot play)
    let started = false; const go = () => { if (!started) { started = true; tl.play(); } };
    video.addEventListener('timeupdate', () => { if (video.duration && video.currentTime >= video.duration - 0.45) go(); });
    video.addEventListener('ended', go); video.addEventListener('error', go);
    video.play().catch(go); setTimeout(go, 7000);
  }

  // ---- 1. the wheel's own opening ----
  const opening = new Container(); scene.addChild(opening);
  if (video) {
    // the painted clip is the opening; nothing to draw
  } else if (wheel === 'stone') {
    // the testing stone: a round grey stone; the colours of the elements circle it and sink in
    const stone = new Graphics();
    for (let r = 70; r > 0; r -= 7) stone.circle(0, 0, r).fill({ color: 0x3a3836 + Math.round((70 - r) / 7) * 0x050505, alpha: 1 });
    stone.circle(0, 0, 70).stroke({ width: 2, color: 0x8a8273, alpha: 0.6 });
    stone.x = cx(); stone.y = cy(); opening.addChild(stone);
    const inner = new Sprite(glowTex); inner.anchor.set(0.5); inner.tint = tint; inner.blendMode = 'add'; inner.scale.set(0.1); inner.alpha = 0; stone.addChild(inner);
    const motes = ELEMENTS.map((c, i) => { const m = new Sprite(glowTex); m.anchor.set(0.5); m.tint = c; m.blendMode = 'add'; m.scale.set(0.13); opening.addChild(m); return { m, a: (i / ELEMENTS.length) * Math.PI * 2 }; });
    const orbit = { r: 160, spin: 0 };
    const move = () => { for (const { m, a } of motes) { m.x = cx() + Math.cos(a + orbit.spin) * orbit.r; m.y = cy() + Math.sin(a + orbit.spin) * orbit.r * 0.55; } };
    app.ticker.add(move);
    gsap.set(stone.scale, { x: 0.6, y: 0.6 }); stone.alpha = 0;
    tl.to(stone, { alpha: 1, duration: 0.35 }).to(stone.scale, { x: 1, y: 1, duration: 0.5, ease: 'back.out(2)' }, '<')
      .to(orbit, { spin: Math.PI * 3, r: 20, duration: 1.2, ease: 'power2.in' }, '<0.1')
      .to(motes.map(x => x.m), { alpha: 0, duration: 0.2 }, '>-0.15')
      .to(inner, { alpha: 1, duration: 0.3 }, '<').to(inner.scale, { x: 1.1, y: 1.1, duration: 0.5, ease: 'power2.out' }, '<');
  } else if (wheel === 'brush') {
    // the brush: ink strokes painted dab by dab, into a circle (an ensō) around where the figure will be
    const ink = new Graphics(); opening.addChild(ink);
    const N = 420;
    const path = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), a = -Math.PI * 0.6 + t * Math.PI * 1.85, r = 120 + Math.sin(t * 9) * 4;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, w: 22 * Math.pow(1 - t, 0.7) + 2.5, dry: t > 0.7 ? (t - 0.7) / 0.3 : 0 }; });
    const bleed = new Graphics(); opening.addChildAt(bleed, 0);
    const brush = { i: 0 };
    const paint = () => {
      ink.clear(); bleed.clear();
      for (let k = 0; k < Math.floor(brush.i); k++) {
        const p = path[k], x = cx() + p.x, y = cy() + p.y;
        if (k % 3 === 0) bleed.circle(x, y, p.w * 0.9).fill({ color: tint, alpha: 0.05 });                    // the ink bleeding into the paper
        if (p.dry && Math.sin(k * 12.9898) * 0.5 + 0.5 < p.dry * 0.8) continue;                              // the brush runs dry: gaps
        ink.circle(x, y, p.w / 2).fill({ color: 0x08070a, alpha: 0.92 });
      }
      for (let k = 0; k < Math.floor(brush.i); k += 2) { const p = path[k]; ink.circle(cx() + p.x - p.w * 0.18, cy() + p.y - p.w * 0.18, p.w * 0.16).fill({ color: tint, alpha: 0.35 }); }   // a sheen on the wet ink
    };
    app.ticker.add(paint);
    const tip = new Sprite(glowTex); tip.anchor.set(0.5); tip.tint = tint; tip.blendMode = 'add'; tip.scale.set(0.3); opening.addChild(tip);
    app.ticker.add(() => { const p = path[Math.min(N - 1, Math.floor(brush.i))]; tip.x = cx() + p.x; tip.y = cy() + p.y; });
    tl.to(brush, { i: N, duration: 1.5, ease: 'power1.inOut' }).to(tip, { alpha: 0, duration: 0.25 });
  } else {
    // the red thread: pulled up out of dark water, swaying, tied into a knot
    const water = new Graphics(); opening.addChild(water);
    const thread = new Graphics(); opening.addChild(thread);
    const pull = { t: 0, sway: 0 };
    const draw = () => {
      water.clear(); for (let k = 0; k < 4; k++) water.ellipse(cx(), H() * 0.86, 80 + k * 60 + pull.t * 40, 12 + k * 6).stroke({ width: 1.5, color: 0x7f9196, alpha: 0.35 - k * 0.07 });
      thread.clear();
      const top = H() * 0.86 - (H() * 0.86 - cy()) * pull.t;
      thread.moveTo(cx(), H() * 0.86);
      for (let y = H() * 0.86; y >= top; y -= 6) thread.lineTo(cx() + Math.sin(y / 30 + pull.sway) * 14 * (1 - pull.t * 0.6), y);
      thread.stroke({ width: 3, color: best === 'heaven' ? 0xf2cf6b : 0xc23a2e, alpha: 0.95 });
      if (pull.t > 0.95) { thread.circle(cx(), cy(), 16).stroke({ width: 3, color: best === 'heaven' ? 0xf2cf6b : 0xc23a2e }); thread.circle(cx() + 12, cy() + 4, 9).stroke({ width: 3, color: best === 'heaven' ? 0xf2cf6b : 0xc23a2e }); }
    };
    app.ticker.add(draw);
    tl.to(pull, { t: 1, duration: 1.3, ease: 'power2.inOut' }).to(pull, { sway: 12, duration: 1.3, ease: 'none' }, '<');
  }

  // ---- 2. the light of the best rarity ----
  const light = new Sprite(glowTex); light.anchor.set(0.5); light.tint = tint; light.blendMode = 'add'; light.alpha = 0; light.scale.set(0.2); scene.addChild(light);
  const rays = new Graphics(); rays.blendMode = 'add'; rays.alpha = 0; scene.addChild(rays);
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; rays.moveTo(0, 0).lineTo(Math.cos(a - 0.05) * 900, Math.sin(a - 0.05) * 900).lineTo(Math.cos(a + 0.05) * 900, Math.sin(a + 0.05) * 900).closePath().fill({ color: tint, alpha: 0.10 }); }
  app.ticker.add(() => { light.x = rays.x = cx(); light.y = rays.y = cy(); rays.rotation += 0.002; });
  const lift = 1 + RARITIES.indexOf(best);   // 1–4: how much light, how many sparks
  tl.to(light, { alpha: 0.95, duration: 0.5 }, '>-0.1').to(light.scale, { x: 2 + lift * 1.1, y: 2 + lift * 1.1, duration: 0.9, ease: 'power2.out' }, '<')
    .to(rays, { alpha: best === 'yellow' ? 0.3 : 0.8, duration: 0.6 }, '<0.2')
    .to(opening, { alpha: 0.25, duration: 0.6 }, '<')
    .call(() => { tintMotes(); for (let k = 0; k < 40 * lift; k++) spark(cx(), cy(), tint, 2 + lift * 1.6, best === 'heaven' ? 3.2 : 2.4); }, [], '<0.1');
  if (best === 'heaven') {
    // Heaven: lightning across the sky, a white flash, the screen shakes
    const bolt = new Graphics(); bolt.blendMode = 'add'; scene.addChild(bolt);
    const strike = () => { bolt.clear(); for (let b = 0; b < 3; b++) { let x = cx() + (Math.random() - 0.5) * W() * 0.8, y = 0; bolt.moveTo(x, y); while (y < cy()) { x += (Math.random() - 0.5) * 60; y += 20 + Math.random() * 30; bolt.lineTo(x, y); } bolt.stroke({ width: 3, color: 0xfff3c4, alpha: 0.95 }); } bolt.alpha = 1; gsap.to(bolt, { alpha: 0, duration: 0.35 }); };
    const flash = root.querySelector('.dx-flash') as HTMLElement;
    tl.call(strike, [], '<').to(flash, { opacity: 0.85, duration: 0.06 }, '<').to(flash, { opacity: 0, duration: 0.5 })
      .call(strike, [], '<0.2')
      .to(scene, { x: 10, duration: 0.05, repeat: 9, yoyo: true, ease: 'none' }, '<').set(scene, { x: 0 });
  }

  // ---- 3. the reveal: each seal stamps down; its scroll unrolls ----
  const cards = [...root.querySelectorAll<HTMLElement>('.dx-card')];
  gsap.set(cards, { opacity: 0 });
  gsap.set(root.querySelectorAll('.dx-seal'), { scale: 2.6, rotate: -14, opacity: 0 });
  gsap.set(root.querySelectorAll('.dx-scroll'), { clipPath: 'inset(0 50% 0 50%)' });
  gsap.set(root.querySelectorAll('.fstars'), { opacity: 0, y: 6 });
  // the scene steps back so the scrolls can be read; then the seals stamp on a steady beat (ten in about three seconds)
  tl.addLabel('reveal', '>-0.1')
    .to(opening, { alpha: results.length === 1 ? 0.15 : 0.06, duration: 0.5 }, 'reveal')
    .to(rays, { alpha: results.length === 1 ? 0.45 : 0.22, duration: 0.5 }, 'reveal')
    .to(light, { alpha: results.length === 1 ? 0.6 : 0.3, duration: 0.5 }, 'reveal');
  if (video) tl.to(video, { opacity: results.length === 1 ? 0.55 : 0.3, duration: 0.5 }, 'reveal');
  const each = results.length === 1 ? 0 : 0.3;
  cards.forEach((card, i) => {
    const at = `reveal+=${(i * each).toFixed(2)}`;
    tl.set(card, { opacity: 1 }, at)
      .to(card.querySelector('.dx-seal'), { scale: 1, rotate: 0, opacity: 1, duration: 0.28, ease: 'power4.in' }, '<')
      .call(() => { const ring = document.createElement('i'); ring.className = 'dx-ring'; card.querySelector('.dx-seal')!.appendChild(ring); gsap.fromTo(ring, { scale: 0.4, opacity: 0.9 }, { scale: 2.4, opacity: 0, duration: 0.6, ease: 'power2.out', onComplete: () => ring.remove() }); }, [], '>')
      .to(card, { y: 3, duration: 0.05, yoyo: true, repeat: 1 }, '<')
      .to(card.querySelector('.dx-scroll'), { clipPath: 'inset(0 0% 0 0%)', duration: 0.45, ease: 'power2.out' }, '<')
      .to(card.querySelector('.fstars'), { opacity: 1, y: 0, duration: 0.25 }, '<0.25');
    if (results[i].rarity === 'heaven' || results[i].rarity === 'earth') tl.call(() => { const r = card.getBoundingClientRect(); for (let k = 0; k < (results[i].rarity === 'heaven' ? 60 : 25); k++) spark(r.left + r.width / 2, r.top + 30, COLOR[results[i].rarity], 3); }, [], '<');
  });
  tl.call(() => root.classList.add('all'), [], '>0.2');

  // ---- skip, and close ----
  let closing = false;
  root.addEventListener('click', e => {
    if (closing) return;
    if (!root.classList.contains('all')) { video?.pause(); tl.progress(1); root.classList.add('all'); if (!(e.target as HTMLElement).closest('.dx-skip')) return; return; }
    closing = true;
    gsap.to(root, { opacity: 0, duration: 0.3, onComplete: () => { tl.kill(); app.destroy(true, { children: true, texture: true }); root.remove(); done(); } });
  });
}
