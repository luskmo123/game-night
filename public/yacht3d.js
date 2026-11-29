// Yacht Dice: physics dice on the felt (Three.js + cannon-es).
// The server decides each roll. Every screen runs the same seeded throw, then relabels each die's faces
// so the face that landed on top shows the server's number. If WebGL or the libraries fail, the page
// keeps its CSS dice (window.Dice3D is never marked ok).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const STEP = 1 / 60;
const MAX_STEPS = 60 * 5;
const SNAP_FRAMES = 14;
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

function faceTexture(v) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#d8d3c7'; x.fillRect(0, 0, 128, 128);
  const g = x.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ece8df');
  x.fillStyle = g;
  x.beginPath(); x.roundRect(5, 5, 118, 118, 22); x.fill();
  x.fillStyle = '#151515';
  const r = v === 1 ? 15 : 11;
  for (const i of PIPS[v]) {
    x.beginPath(); x.arc(32 + (i % 3) * 32, 32 + Math.floor(i / 3) * 32, r, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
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

const Dice3D = {
  ok: false,

  init(canvas, { onPick, onSettle, canHover }) {
    this.canvas = canvas;
    this.onPick = onPick;
    this.onSettle = onSettle;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-3, 10, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
    sun.shadow.radius = 4;
    this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .35 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.mats = [null, 1, 2, 3, 4, 5, 6].map(v => v && new THREE.MeshStandardMaterial({ map: faceTexture(v), roughness: .45 }));
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.dice = [0, 1, 2, 3, 4].map(() => {
      const mesh = new THREE.Mesh(geo, this.mats.slice(1));
      mesh.castShadow = true;
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, labels: null, value: 0, pos: null, quat: null };
    });

    this.ray = new THREE.Raycaster();
    this.mark = document.createElement('div');
    this.mark.className = 'keepmark hidden';
    this.mark.innerHTML = '<span>Keep</span>';
    canvas.parentElement.appendChild(this.mark);
    this.hover = -1;
    this.canHold = false;
    this.playing = false;
    this.rollId = null;

    canvas.addEventListener('click', e => {
      const i = this.pick(e);
      if (i >= 0 && this.canHold && !this.playing) this.onPick(i);
    });
    if (canHover) {
      canvas.addEventListener('pointermove', e => this.setHover(this.playing || !this.canHold ? -1 : this.pick(e)));
      canvas.addEventListener('pointerleave', () => this.setHover(-1));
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
    // Keep dice roughly the same on-screen size whatever the felt width
    const worldW = Math.max(7, w / 54);
    const d = worldW / (this.camera.aspect * 2 * Math.tan(THREE.MathUtils.degToRad(16)) * 1.06);
    this.camera.position.set(0, d, d * .35);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(); // the raycasts below need the new camera pose before the first render
    this.bounds = this.groundBounds();
    this.render();
  },

  // The visible rectangle of the felt on the ground plane (uses the narrower near edge for x)
  groundBounds() {
    const hit = (x, y) => {
      this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
      const r = this.ray.ray, t = -r.origin.y / r.direction.y;
      return r.origin.clone().addScaledVector(r.direction, t);
    };
    const bl = hit(-1, -1), br = hit(1, -1), tl = hit(-1, 1), bottom = hit(0, -1);
    // the far edge gets extra room because a die's height pokes up past it on screen
    return { minX: bl.x + .2, maxX: br.x - .2, minZ: tl.z + .75, maxZ: bottom.z - .15 };
  },

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const meshes = this.dice.map(d => d.mesh).filter(m => m.visible);
    const hit = this.ray.intersectObjects(meshes)[0];
    return hit ? this.dice.findIndex(d => d.mesh === hit.object) : -1;
  },

  setHover(i) {
    if (i === this.hover) return;
    this.hover = i;
    this.canvas.style.cursor = i >= 0 ? 'pointer' : '';
    this.placeMark();
  },

  placeMark() {
    const i = this.hover;
    if (i < 0 || !this.dice[i].mesh.visible) { this.mark.classList.add('hidden'); return; }
    const p = this.dice[i].mesh.position.clone().project(this.camera);
    const el = this.canvas.parentElement;
    this.mark.style.left = `${(p.x + 1) / 2 * el.clientWidth}px`;
    this.mark.style.top = `${(1 - p.y) / 2 * el.clientHeight}px`;
    this.mark.classList.remove('hidden');
  },

  busy() { return this.playing; },

  hideAll() {
    this.stop();
    this.dice.forEach(d => { d.mesh.visible = false; });
    this.setHover(-1);
    this.render();
  },

  // Called on every render of the page with the current dice
  update({ dice, held, rollId, throwNow, canHold }) {
    this.canHold = canHold;
    if (!canHold) this.setHover(-1);
    if (rollId !== this.rollId) {
      this.rollId = rollId;
      this.throwDice(dice, held, rollId, throwNow);
    } else if (!this.playing) {
      // Same roll: dice may have been kept or put back
      held.forEach((h, i) => {
        const d = this.dice[i];
        if (h) d.mesh.visible = false;
        else if (!d.mesh.visible) this.putBack(i, dice[i]);
      });
    }
    this.render();
  },

  // Simulate the throw for the loose dice, record every frame, then play it back (or jump to the end)
  throwDice(dice, held, rollId, animate) {
    this.stop();
    const rng = mulberry32(rollId * 7919 + 13);
    const b = this.bounds || this.groundBounds();
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -50, 0), allowSleep: true });
    const dieMat = new CANNON.Material('die'), floorMat = new CANNON.Material('floor');
    world.addContactMaterial(new CANNON.ContactMaterial(dieMat, floorMat, { friction: .35, restitution: .35 }));
    world.addContactMaterial(new CANNON.ContactMaterial(dieMat, dieMat, { friction: .3, restitution: .4 }));
    const ground = new CANNON.Body({ mass: 0, material: floorMat, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(ground);
    const wall = (x, z, hx, hz) => {
      const w = new CANNON.Body({ mass: 0, material: floorMat, shape: new CANNON.Box(new CANNON.Vec3(hx, 6, hz)) });
      w.position.set(x, 3, z);
      world.addBody(w);
    };
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, W = b.maxX - b.minX, D = b.maxZ - b.minZ;
    wall(b.minX - 1, cz, 1, D); wall(b.maxX + 1, cz, 1, D); wall(cx, b.minZ - 1, W, 1); wall(cx, b.maxZ + 1, W, 1);

    const loose = [0, 1, 2, 3, 4].filter(i => !held[i]);
    const bodies = loose.map((i, k) => {
      const body = new CANNON.Body({ mass: 1, material: dieMat, shape: new CANNON.Box(new CANNON.Vec3(.5, .5, .5)),
        linearDamping: .12, angularDamping: .12, sleepSpeedLimit: .25, sleepTimeLimit: .25 });
      // Staggered start near the right edge (as if tipped out of a cup), spaced so no two dice overlap;
      // they start nearly square and the spin comes from angular velocity
      // lanes spread over the felt's depth; alternate columns keep same-column dice at least 1.3 apart
      const gap = Math.min(1.4, Math.max(.65, (D - 1.6) / Math.max(1, loose.length - 1)));
      body.position.set(b.maxX - .8 - (k % 2) * 1.3, 1 + k * .55, cz + (k - (loose.length - 1) / 2) * gap);
      body.quaternion.setFromEuler((rng() - .5) * .4, rng() * 6.28, (rng() - .5) * .4);
      body.velocity.set(-(8 + rng() * 11), rng() * 3, (rng() - .5) * 9);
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
    // Ease any die that came to rest tilted onto a flat face, so the top number is clear
    // (and pull back any die that somehow ended outside the felt)
    const last = frames[frames.length - 1];
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const finals = last.map(f => {
      const q = new THREE.Quaternion(f[3], f[4], f[5], f[6]);
      return { from: q, to: flatten(q), x: clamp(f[0], b.minX + .55, b.maxX - .55), z: clamp(f[2], b.minZ + .55, b.maxZ - .55) };
    });
    // Dice that came to rest touching (or stacked) slide apart a little so each one is easy to read and tap
    const MIN_GAP = 1.55;
    for (let it = 0; it < 30; it++) {
      let moved = false;
      for (let a = 0; a < finals.length; a++) for (let c = a + 1; c < finals.length; c++) {
        const A = finals[a], C = finals[c];
        let dx = C.x - A.x, dz = C.z - A.z, dist = Math.hypot(dx, dz);
        if (dist >= MIN_GAP) continue;
        if (dist < 1e-3) { dx = 1; dz = 0; dist = 1; }
        const push = (MIN_GAP - dist) / 2 + .01;
        A.x -= dx / dist * push; A.z -= dz / dist * push;
        C.x += dx / dist * push; C.z += dz / dist * push;
        moved = true;
      }
      finals.forEach(F => { F.x = clamp(F.x, b.minX + .55, b.maxX - .55); F.z = clamp(F.z, b.minZ + .55, b.maxZ - .55); });
      if (!moved) break;
    }
    for (let s = 1; s <= SNAP_FRAMES; s++) {
      const t = s / SNAP_FRAMES;
      frames.push(last.map((f, k) => {
        const F = finals[k], q = F.from.clone().slerp(F.to, t);
        return [f[0] + (F.x - f[0]) * t, f[1] + (.5 - f[1]) * t, f[2] + (F.z - f[2]) * t, q.x, q.y, q.z, q.w];
      }));
    }

    this.dice.forEach((d, i) => { if (held[i]) d.mesh.visible = false; });
    loose.forEach((i, k) => {
      const d = this.dice[i], f = frames[frames.length - 1][k];
      d.value = dice[i];
      d.quat = new THREE.Quaternion(f[3], f[4], f[5], f[6]);
      d.pos = new THREE.Vector3(f[0], .5, f[2]);
      d.labels = labelsFor(d.quat, dice[i], rng);
      d.mesh.material = d.labels.map(v => this.mats[v]);
      d.mesh.visible = true;
    });
    this.setHover(-1);
    const apply = fr => loose.forEach((i, k) => {
      const m = this.dice[i].mesh, f = fr[k];
      m.position.set(f[0], f[1], f[2]);
      m.quaternion.set(f[3], f[4], f[5], f[6]);
    });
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
      const idx = Math.max(0, Math.min(frames.length - 1, Math.floor((now - start) / 1000 / STEP)));
      if (idx >= frames.length - 1) return finish();
      apply(frames[idx]);
      this.render();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    // Browsers pause animation frames in background tabs; don't leave the turn waiting on the throw
    this.safety = setTimeout(finish, frames.length * STEP * 1000 + 600);
  },

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    clearTimeout(this.safety);
    this.raf = null;
    this.playing = false;
  },

  // A kept die comes back to the felt: its old spot if still free, otherwise the nearest free spot
  putBack(i, value) {
    const d = this.dice[i];
    const b = this.bounds;
    if (!d.labels || d.value !== value) {
      const rng = mulberry32(i * 31 + value);
      d.quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * 6.28, 0));
      d.labels = labelsFor(d.quat, value, rng);
      d.value = value;
      d.mesh.material = d.labels.map(v => this.mats[v]);
    }
    const others = this.dice.filter((o, k) => k !== i && o.mesh.visible).map(o => o.mesh.position);
    const free = p => others.every(o => Math.hypot(o.x - p.x, o.z - p.z) > 1.6);
    let pos = d.pos && free(d.pos) && d.pos.x > b.minX + .5 && d.pos.x < b.maxX - .5 ? d.pos : null;
    for (let r = 0; !pos && r < 12; r++) {
      for (let a = 0; a < 12 && !pos; a++) {
        const p = new THREE.Vector3((b.minX + b.maxX) / 2 + Math.cos(a / 12 * 6.28) * r * .6, .5, (b.minZ + b.maxZ) / 2 + Math.sin(a / 12 * 6.28) * r * .45);
        if (p.x > b.minX + .6 && p.x < b.maxX - .6 && p.z > b.minZ + .6 && p.z < b.maxZ - .6 && free(p)) pos = p;
      }
    }
    d.pos = pos || new THREE.Vector3(0, .5, 0);
    d.mesh.position.copy(d.pos);
    d.mesh.quaternion.copy(flatten(d.quat));
    d.mesh.visible = true;
  },

  render() {
    if (this.renderer) this.renderer.render(this.scene, this.camera);
    if (this.hover >= 0) this.placeMark();
  },
};

try {
  window.Dice3D = Dice3D;
  window.dispatchEvent(new Event('dice3d-loaded'));
} catch (e) {
  console.warn('3D dice unavailable', e);
}
