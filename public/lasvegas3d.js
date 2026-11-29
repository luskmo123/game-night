// Las Vegas Royale: physics dice thrown into the gold hexagon tray (Three.js + cannon-es).
// The server decides the roll. Each screen runs a seeded throw, then relabels every die so the face that
// landed on top shows the server's number. Dice that end up touching are eased apart. If WebGL or the
// libraries fail, the page keeps its flat dice (window.VegasDice is never marked ok).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const STEP = 1 / 60;
const MAX_STEPS = 60 * 5;
const SNAP_FRAMES = 16;
const BIG = 1.32;          // the Biggy's size
const GAP = 1.5;           // finished dice are at least this many die-widths apart (centre to centre)
// BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (opposite faces are index ^ 1)
const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(...a));
const UP = new THREE.Vector3(0, 1, 0);

function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Player-coloured face with white pips
const matCache = new Map();
function faceMat(color, v) {
  const key = color + v;
  if (matCache.has(key)) return matCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const base = new THREE.Color(color);
  const light = '#' + base.clone().lerp(new THREE.Color('#ffffff'), .3).getHexString();
  const dark = '#' + base.clone().lerp(new THREE.Color('#000000'), .22).getHexString();
  const g = x.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const r = v === 1 ? 15 : 11.5;
  for (const i of PIPS[v] || []) { // v = 0: a blank grey die
    const cx = 32 + (i % 3) * 32, cy = 32 + Math.floor(i / 3) * 32;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(cx + 1.5, cy + 2, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .32, metalness: .05 });
  matCache.set(key, m);
  return m;
}

// Face labels for a die resting with orientation q so that its top face shows v
function labelsFor(q, v, rng) {
  let up = 0, best = -2;
  NORMALS.forEach((n, i) => { const d = n.clone().applyQuaternion(q).y; if (d > best) { best = d; up = i; } });
  const labels = [];
  labels[up] = v; labels[up ^ 1] = 7 - v;
  const pairs = [[1, 6], [2, 5], [3, 4]].filter(p => !p.includes(v));
  const axes = [0, 2, 4].filter(a => a !== (up & ~1));
  if (rng() < .5) pairs.reverse();
  axes.forEach((a, k) => { const [p, o] = rng() < .5 ? pairs[k] : pairs[k].slice().reverse(); labels[a] = p; labels[a + 1] = o; });
  return labels;
}

// Rotate q the least amount so its most-upward face points straight up
function flatten(q) {
  let bestN = null, best = -2;
  for (const n of NORMALS) { const w = n.clone().applyQuaternion(q); if (w.y > best) { best = w.y; bestN = w; } }
  return new THREE.Quaternion().setFromUnitVectors(bestN, UP).multiply(q);
}

const VegasDice = {
  ok: false,

  init(canvas, { onPick, onHover, onSettle, canHover, hexInset, zone }) {
    Object.assign(this, { canvas, onPick, onHover, onSettle, hexInset, zone });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.scene.add(new THREE.AmbientLight(0xfff4e0, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-4, 12, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    sun.shadow.radius = 4;
    this.scene.add(sun);
    const gold = new THREE.PointLight(0xffc860, 18, 30);
    gold.position.set(0, 5, 0);
    this.scene.add(gold);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .45 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.geo = new RoundedBoxGeometry(1, 1, 1, 4, .13);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffd76a, side: THREE.BackSide });
    this.dice = [];
    this.ray = new THREE.Raycaster();
    this.hover = null;
    this.rollId = null;
    this.playing = false;

    canvas.addEventListener('click', e => { const d = this.pick(e); if (d && !this.playing) this.onPick(d.value); });
    if (canHover) {
      canvas.addEventListener('pointermove', e => { const d = this.playing ? null : this.pick(e); this.onHover(d ? d.value : null); canvas.style.cursor = d ? 'pointer' : ''; });
      canvas.addEventListener('pointerleave', () => { this.onHover(null); canvas.style.cursor = ''; });
    }
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.ok = true;
  },

  resize() {
    const el = this.canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // about 46px per small die whatever the tray size
    const worldW = Math.max(7, w / 46);
    const d = worldW / (this.camera.aspect * 2 * Math.tan(THREE.MathUtils.degToRad(16)) * 1.04);
    this.camera.position.set(0, d, d * .32);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.size = { w, h };
    this.bounds = this.groundBounds();
    this.render();
  },

  groundBounds() {
    const hit = (x, y) => {
      this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
      const r = this.ray.ray, t = -r.origin.y / r.direction.y;
      return r.origin.clone().addScaledVector(r.direction, t);
    };
    const bl = hit(-1, -1), br = hit(1, -1), tl = hit(-1, 1), bottom = hit(0, -1);
    return { minX: bl.x, maxX: br.x, minZ: tl.z, maxZ: bottom.z };
  },

  // The hexagon (same shape as the tray's clip-path) and the band between the message and the buttons
  shape() {
    const b = this.bounds, f = this.hexInset();
    const W = b.maxX - b.minX, cz = (b.minZ + b.maxZ) / 2;
    const v = [[b.minX + f * W, b.minZ], [b.maxX - f * W, b.minZ], [b.maxX, cz], [b.maxX - f * W, b.maxZ], [b.minX + f * W, b.maxZ], [b.minX, cz]];
    const cx = (b.minX + b.maxX) / 2;
    const edges = v.map((p, i) => {
      const q = v[(i + 1) % v.length];
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
      let n = [dz / len, -dx / len];
      const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (n[0] * (mid[0] - cx) + n[1] * (mid[1] - cz) < 0) n = [-n[0], -n[1]];
      return { p, q, n, d: n[0] * p[0] + n[1] * p[1], len, mid, angle: Math.atan2(dz, dx) };
    });
    const u = (b.maxZ - b.minZ) / this.size.h;
    const z = this.zone();
    return { edges, cx, cz, band: { minZ: b.minZ + z.top * u, maxZ: b.maxZ - z.bottom * u } };
  },

  // Keep a point inside the hexagon and the band, with margin m
  clampIn(p, m, sh) {
    for (let it = 0; it < 6; it++) {
      for (const e of sh.edges) {
        const s = e.n[0] * p.x + e.n[1] * p.z - (e.d - m);
        if (s > 0) { p.x -= e.n[0] * s; p.z -= e.n[1] * s; }
      }
      p.z = Math.min(sh.band.maxZ - m, Math.max(sh.band.minZ + m * 1.7, p.z));
    }
  },

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.dice.map(d => d.mesh))[0];
    return hit ? this.dice.find(d => d.mesh === hit.object) : null;
  },

  // Light up every die showing n (from hovering a die or a group button)
  highlight(n) {
    if (this.hl === n) return;
    this.hl = n;
    this.dice.forEach(d => { d.ring.visible = n !== null && d.value === n; });
    this.render();
  },

  busy() { return this.playing; },

  clear() {
    this.stop();
    this.dice.forEach(d => this.scene.remove(d.mesh));
    this.dice = [];
    this.rollId = null;
    this.hl = null;
    this.render();
  },

  // roll: { small: [faces], big: face|null }
  show(roll, color, rollId, animate) {
    if (rollId === this.rollId) return;
    this.clear();
    this.rollId = rollId;
    const list = [...roll.small.map(v => ({ value: v, s: 1 })), ...(roll.big ? [{ value: roll.big, s: BIG }] : [])];
    if (!list.length) return;
    const rng = mulberry32(rollId * 7919 + 13);
    const sh = this.shape();
    const b = this.bounds;
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -50, 0), allowSleep: true });
    const dieMat = new CANNON.Material('die'), wallMat = new CANNON.Material('wall');
    world.addContactMaterial(new CANNON.ContactMaterial(dieMat, wallMat, { friction: .32, restitution: .38 }));
    world.addContactMaterial(new CANNON.ContactMaterial(dieMat, dieMat, { friction: .3, restitution: .42 }));
    const ground = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(ground);
    // the six gold walls of the tray
    for (const e of sh.edges) {
      const w = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Box(new CANNON.Vec3(e.len / 2 + 1, 6, .5)) });
      w.position.set(e.mid[0] + e.n[0] * .5, 3, e.mid[1] + e.n[1] * .5);
      w.quaternion.setFromEuler(0, -e.angle, 0);
      world.addBody(w);
    }
    const bandMid = (sh.band.minZ + sh.band.maxZ) / 2, bandD = sh.band.maxZ - sh.band.minZ;
    const W = b.maxX - b.minX;
    const gap = Math.min(1.3, Math.max(.7, (bandD - 1) / Math.max(1, list.length - 1)));
    // tipped in from the right point of the hexagon, spinning
    const bodies = list.map((d, k) => {
      const half = d.s / 2;
      const body = new CANNON.Body({ mass: d.s ** 3, material: dieMat, shape: new CANNON.Box(new CANNON.Vec3(half, half, half)),
        linearDamping: .12, angularDamping: .12, sleepSpeedLimit: .25, sleepTimeLimit: .25 });
      body.position.set(sh.cx + W * .3 - (k % 2) * 1.4, 1.2 + k * .6, bandMid + (k - (list.length - 1) / 2) * gap);
      body.quaternion.setFromEuler((rng() - .5) * .4, rng() * 6.28, (rng() - .5) * .4);
      body.velocity.set(-(5 + rng() * 8), rng() * 3, (rng() - .5) * 7);
      body.angularVelocity.set((rng() - .5) * 30, (rng() - .5) * 30, (rng() - .5) * 30);
      world.addBody(body);
      return body;
    });
    const frames = [];
    for (let s = 0; s < MAX_STEPS; s++) {
      world.step(STEP);
      frames.push(bodies.map(bd => [bd.position.x, bd.position.y, bd.position.z, bd.quaternion.x, bd.quaternion.y, bd.quaternion.z, bd.quaternion.w]));
      if (s > 30 && bodies.every(bd => bd.sleepState === CANNON.Body.SLEEPING)) break;
    }
    // Settle: each die flat on a face, inside the tray and the clear band, and spaced apart from the others
    const last = frames[frames.length - 1];
    const fin = last.map((f, k) => {
      const q = new THREE.Quaternion(f[3], f[4], f[5], f[6]);
      return { from: q, to: flatten(q), x: f[0], z: f[2], s: list[k].s };
    });
    for (let it = 0; it < 60; it++) {
      let moved = false;
      for (let a = 0; a < fin.length; a++) for (let c = a + 1; c < fin.length; c++) {
        const A = fin[a], C = fin[c], need = (A.s + C.s) / 2 * GAP;
        let dx = C.x - A.x, dz = C.z - A.z, dist = Math.hypot(dx, dz);
        if (dist >= need) continue;
        if (dist < 1e-3) { dx = rng() - .5; dz = rng() - .5; dist = Math.hypot(dx, dz); }
        const push = (need - dist) / 2 + .01;
        A.x -= dx / dist * push; A.z -= dz / dist * push;
        C.x += dx / dist * push; C.z += dz / dist * push;
        moved = true;
      }
      fin.forEach(F => { const p = { x: F.x, z: F.z }; this.clampIn(p, F.s * .75, sh); F.x = p.x; F.z = p.z; });
      if (!moved) break;
    }
    // Still too close (pinned against a wall)? Move that die to the nearest free spot in the tray
    const clear = (F, x, z) => fin.every(O => O === F || Math.hypot(O.x - x, O.z - z) >= (O.s + F.s) / 2 * GAP);
    for (const F of fin) {
      if (clear(F, F.x, F.z)) continue;
      let best = null;
      for (let r = .3; r < 12 && !best; r += .3) {
        for (let a = 0; a < 24; a++) {
          const p = { x: F.x + Math.cos(a / 24 * 6.283) * r, z: F.z + Math.sin(a / 24 * 6.283) * r };
          const q = { ...p };
          this.clampIn(q, F.s * .75, sh);
          if (Math.hypot(q.x - p.x, q.z - p.z) < 1e-3 && clear(F, p.x, p.z)) { best = p; break; }
        }
      }
      if (best) { F.x = best.x; F.z = best.z; }
    }
    for (let s = 1; s <= SNAP_FRAMES; s++) {
      const t = s / SNAP_FRAMES, e = t * t * (3 - 2 * t);
      frames.push(last.map((f, k) => {
        const F = fin[k], q = F.from.clone().slerp(F.to, e);
        return [f[0] + (F.x - f[0]) * e, f[1] + (F.s / 2 - f[1]) * e, f[2] + (F.z - f[2]) * e, q.x, q.y, q.z, q.w];
      }));
    }

    this.dice = list.map((d, k) => {
      const q = fin[k].to;
      const labels = labelsFor(q, d.value, rng);
      const mesh = new THREE.Mesh(this.geo, labels.map(v => faceMat(color, v)));
      mesh.scale.setScalar(d.s);
      mesh.castShadow = true;
      const ring = new THREE.Mesh(this.geo, this.ringMat);
      ring.scale.setScalar(1.14);
      ring.visible = false;
      mesh.add(ring);
      this.scene.add(mesh);
      return { mesh, ring, value: d.value, s: d.s };
    });
    const apply = fr => this.dice.forEach((d, k) => { const f = fr[k]; d.mesh.position.set(f[0], f[1], f[2]); d.mesh.quaternion.set(f[3], f[4], f[5], f[6]); });
    if (!animate) { apply(frames[frames.length - 1]); return this.render(); }

    this.playing = true;
    const start = performance.now();
    const finish = () => {
      if (!this.playing) return;
      this.stop();
      apply(frames[frames.length - 1]);
      this.render();
      this.onSettle();
    };
    const tick = now => {
      const i = Math.max(0, Math.min(frames.length - 1, Math.floor((now - start) / 1000 / STEP)));
      if (i >= frames.length - 1) return finish();
      apply(frames[i]);
      this.render();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    // animation frames pause in background tabs; never leave the turn waiting on the throw
    this.safety = setTimeout(finish, frames.length * STEP * 1000 + 600);
  },

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    clearTimeout(this.safety);
    this.raf = null;
    this.playing = false;
  },

  render() { if (this.renderer) this.renderer.render(this.scene, this.camera); },
};

// ---------- dice resting on the casinos ----------
// One transparent canvas over the whole board. The page lays out invisible placeholders (.dw[data-face]) in each casino's pile;
// every placeholder becomes a real 3D die lying on the table at that spot, its number facing up, turned a little.
// Newly placed dice fall in and settle. The canvas only redraws when something changes.
const OPP = { 0: 0, 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1 };
const RING = { 1: [2, 3], 2: [3, 1], 3: [1, 2], 4: [5, 6], 5: [6, 4], 6: [4, 5], 0: [0, 0] };
const items_flat = m => [...m.values()].flat();
const VegasBoard = {
  ok: false,
  init(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    // orthographic so dice keep the same size everywhere; tilted so the top and a bit of the sides show
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
    this.tilt = THREE.MathUtils.degToRad(20);
    this.camera.position.set(0, Math.cos(this.tilt) * 1000, Math.sin(this.tilt) * 1000);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.HemisphereLight(0xfff6e8, 0x302040, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-300, 900, 400);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    this.sun = sun;
    this.scene.add(sun, sun.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.ShadowMaterial({ opacity: .5 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    this.geo = new RoundedBoxGeometry(1, 1, 1, 4, .14);
    this.dice = new Map();     // key -> { mesh, ... }
    this.anims = [];
    new ResizeObserver(() => this.sync()).observe(canvas.parentElement);
    this.ok = true;
  },
  resize() {
    const el = this.canvas.parentElement, w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return false;
    if (this.w !== w || this.h !== h) {
      this.w = w; this.h = h;
      this.renderer.setSize(w, h, false);
      Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      const s = this.sun.shadow.camera, r = Math.max(w, h);
      Object.assign(s, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 4000 });
      s.updateProjectionMatrix();
    }
    return true;
  },
  // screen point (relative to the board) -> spot on the table
  ground(px, py) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, -(py / this.h) * 2 + 1), this.camera);
    const r = ray.ray, t = -r.origin.y / r.direction.y;
    return r.origin.clone().addScaledVector(r.direction, t);
  },
  makeDie(face, color) {
    const [a, b] = RING[face];
    // BoxGeometry faces: +X, -X, +Y (top), -Y, +Z (front), -Z
    const labels = [a, OPP[a], face, OPP[face], b, OPP[b]];
    const mesh = new THREE.Mesh(this.geo, labels.map(v => faceMat(color, face ? v : 0)));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  },
  // Read every placeholder on the board and match the 3D dice to them
  sync() {
    if (!this.ok || !this.resize()) return;
    const box = this.canvas.parentElement.getBoundingClientRect();
    const seen = new Set();
    const now = performance.now();
    const bySeg = new Map();
    for (const el of this.canvas.parentElement.querySelectorAll('.dw[data-key]')) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const key = el.dataset.key, face = +el.dataset.face, color = el.dataset.color;
      seen.add(key);
      let d = this.dice.get(key);
      if (!d || d.face !== face || d.color !== color) {
        if (d) this.scene.remove(d.mesh);
        d = { mesh: this.makeDie(face, color), face, color };
        this.dice.set(key, d);
        if (el.classList.contains('drop')) d.drop = { start: now + (+el.dataset.delay || 0), spin: (Math.random() - .5) * 8 };
      }
      d.yaw = THREE.MathUtils.degToRad(+el.dataset.yaw || 0);
      const seg = el.closest('.seg') || el.parentElement;
      if (!bySeg.has(seg)) bySeg.set(seg, []);
      bySeg.get(seg).push({ d, sx: r.left - box.left + r.width / 2, sy: r.top - box.top + r.height / 2, size: r.width * 1.02 });
    }
    for (const [seg, items] of bySeg) this.layoutSeg(seg, items, box);
    for (const it of items_flat(bySeg)) {
      const p = this.ground(it.sx, it.sy + it.size * .25);
      it.d.size = it.size;
      it.d.pos = new THREE.Vector3(p.x, it.size / 2, p.z);
      if (!it.d.drop) this.place(it.d, 1);
    }
    for (const [key, d] of this.dice) if (!seen.has(key)) { this.scene.remove(d.mesh); this.dice.delete(key); }
    const falling = [...this.dice.values()].filter(d => d.drop);
    if (!falling.length) return this.render();
    this.loop();
    // animation frames pause in background tabs: make sure every die has landed shortly after it should have
    clearTimeout(this.safety);
    this.safety = setTimeout(() => {
      for (const d of this.dice.values()) if (d.drop) { delete d.drop; this.place(d, 1); }
      this.render();
    }, Math.max(...falling.map(d => d.drop.start - now)) + 900);
  },
  // Spread one casino's dice so no two touch (a turned die needs ~1.35x its size), keeping them inside the casino.
  // If they don't fit, make them a little smaller and try again.
  layoutSeg(seg, items, box) {
    const cs = getComputedStyle(seg), rot = cs.transform === 'none' ? 0 : parseFloat(cs.getPropertyValue('--rot')) || 0;
    const a = rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const sr = seg.getBoundingClientRect(), cx = sr.left - box.left + sr.width / 2, cy = sr.top - box.top + sr.height / 2;
    const W = seg.offsetWidth / 2, H = seg.offsetHeight / 2;
    // the pile area: below the casino name, across the casino's width
    const pile = seg.querySelector('.pile');
    let top = -H, bottom = H;
    if (pile && rot) { top = pile.offsetTop - H - 4; bottom = pile.offsetTop + pile.offsetHeight - H + 4; }
    else if (pile) { const pr = pile.getBoundingClientRect(); top = pr.top - sr.top - H - 4; bottom = pr.bottom - sr.top - H + 4; }
    bottom = Math.max(bottom, top + 10);
    // On the ring each casino is a trapezoid between two hexagons (inner/outer "radius" 236/372 on a 1200-wide board):
    // keep dice between them, and narrower near the tray.
    const ring = cs.position === 'absolute';
    const bw = this.canvas.parentElement.clientWidth, bh = this.canvas.parentElement.clientHeight, sc = bw / 1200;
    const dist = Math.hypot(cx - bw / 2, cy - bh / 2), apo = Math.cos(Math.PI / 6), tan30 = Math.tan(Math.PI / 6);
    const dIn = 236 * apo * sc, dOut = 372 * apo * sc;
    const toLocal = it => { const dx = it.sx - cx, dy = it.sy - cy; it.u = dx * cos + dy * sin; it.v = -dx * sin + dy * cos; };
    items.forEach(toLocal);
    const inward = ring ? Math.sign((-(cx - bw / 2) * -sin + -(cy - bh / 2) * cos) || 1) : 1; // which way (in v) the tray is
    const start = items.map(it => [it.u, it.v, it.size]);
    for (let shrink = 0; shrink < 6; shrink++) {
      const k = Math.pow(.9, shrink);
      items.forEach((it, i) => { it.u = start[i][0]; it.v = start[i][1]; it.size = start[i][2] * k; });
      let ok = false;
      for (let iter = 0; iter < 80 && !ok; iter++) {
        ok = true;
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          const A = items[i], C = items[j], need = (A.size + C.size) / 2 * 1.35;
          let du = C.u - A.u, dv = C.v - A.v, dist = Math.hypot(du, dv);
          if (dist >= need) continue;
          ok = false;
          if (dist < 1e-3) { du = 1; dv = 0; dist = 1; }
          const push = (need - dist) / 2 + .2;
          A.u -= du / dist * push; A.v -= dv / dist * push;
          C.u += du / dist * push; C.v += dv / dist * push;
        }
        for (const it of items) {
          const m = it.size * .7;
          it.u = Math.min(W - m, Math.max(-W + m, it.u));
          it.v = Math.min(bottom - m * .6, Math.max(top + m * .6, it.v));
          if (ring) {
            const d = Math.min(dOut - m, Math.max(dIn + m, dist - inward * it.v)); // distance from the board centre
            it.v = (dist - d) * inward;
            const half = d * tan30 - m;                                             // the casino is narrower nearer the tray
            it.u = Math.min(half, Math.max(-half, it.u));
          }
        }
      }
      if (ok) break;
    }
    for (const it of items) { it.sx = cx + it.u * cos - it.v * sin; it.sy = cy + it.u * sin + it.v * cos; }
  },
  // t = 0 high above with a spin, t = 1 resting on the table
  place(d, t) {
    const e = 1 - Math.pow(1 - t, 3), bounce = t < 1 ? Math.abs(Math.sin(t * Math.PI * 2.2)) * (1 - t) * .5 : 0;
    d.mesh.scale.setScalar(d.size);
    d.mesh.position.set(d.pos.x, d.pos.y + (1 - e) * d.size * 5 + bounce * d.size, d.pos.z);
    const spin = d.drop ? d.drop.spin * (1 - e) : 0;
    d.mesh.rotation.set(spin * .7, d.yaw + spin, spin * .4);
  },
  loop() {
    if (this.raf) return;
    const tick = () => {
      const now = performance.now();
      let busy = false;
      for (const d of this.dice.values()) {
        if (!d.drop) continue;
        const t = Math.min(1, Math.max(0, (now - d.drop.start) / 650));
        this.place(d, t);
        if (t >= 1) delete d.drop; else busy = true;
      }
      this.render();
      this.raf = busy ? requestAnimationFrame(tick) : null;
    };
    this.raf = requestAnimationFrame(tick);
  },
  render() { this.renderer.render(this.scene, this.camera); },
};

window.VegasBoard = VegasBoard;
window.VegasDice = VegasDice;
window.dispatchEvent(new Event('vegasdice-loaded'));
