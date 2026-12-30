// Decorations: things the child can put in the park from the "place" tray.
// Tap a picture and one more of it appears at a free spot on the rim (nothing to
// aim); drag the picture, or a decoration that already stands in the park, and
// it goes exactly where the finger lets go. Dragged onto the toy box at the
// bottom of the screen it is tidied away. A tap on a decoration in the park
// makes it do its little trick.
import * as THREE from '../three.js';
import { GeoBuf, frond, fern, trunk, col, makeRng } from './props.js';
import { fxTexture } from './fx.js';

const V3 = THREE.Vector3;
const mats = new Map();
const M = (hex, o = {}) => {
  const k = hex + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0, ...o }));
  return mats.get(k);
};
const add = (g, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  m.castShadow = true;
  g.add(m);
  return m;
};
const sphere = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

// (for the holiday things) a lumpy ball: oliebollen, twigs
const fluffGeo = (r, seed = 0) => {
  const geo = new THREE.IcosahedronGeometry(r, 2), p = geo.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(Math.round(v.x * 400) * 12.9898 + Math.round(v.y * 400) * 78.233 + Math.round(v.z * 400) * 37.719 + seed * 3.1) * 43758.5453;
    v.multiplyScalar(0.9 + 0.2 * (h - Math.floor(h)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
};
// a smiling moon face for the lantern, flat, facing +z
const moonFace = () => {
  const sh = new THREE.Shape(), n = 14, R = 0.13;
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (i / n) * Math.PI; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); }
  for (let i = n - 1; i > 0; i--) { const a = Math.PI / 2 + (i / n) * Math.PI; sh.lineTo(Math.cos(a) * R * 0.4 + R * 0.1, Math.sin(a) * R * 0.9); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false });
  geo.translate(0, 0, -0.01);
  return geo;
};

// The dinosaurs' favourite things are "triangle soup" like the scenery (props.js): one mesh
// with vertex colours each, so a thing costs a single draw call.
const soupMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
const glossyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0 });
const wetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, side: THREE.DoubleSide });
const soup = (g, fn, mat = soupMat) => {
  const b = new GeoBuf();
  fn(b);
  const m = new THREE.Mesh(b.build(), mat);
  m.castShadow = true; m.receiveShadow = mat === wetMat;
  g.add(m);
  return m;
};
const ICO = new THREE.IcosahedronGeometry(1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0); // (20 triangles: knobs, pebbles, little bones)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); // a unit stick for `stick()`
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const mixc = (a, b, t) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
const _up = new V3(0, 1, 0);
/** A round stick from a to c (posts, ropes, bones). pre = a matrix applied after (a tilted slab). */
function stick(b, a, c, r, ca, cc = ca, pre = null) {
  const d = new V3().subVectors(c, a), len = d.length();
  const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()), new V3(r, len, r));
  if (pre) m.premultiply(pre);
  b.add(CYL, m, (v) => (v.y > 0 ? cc : ca));
}
/** A boulder (#111, the bonk stone): a lumpy icosahedron with a few faces cut flat, flat-shaded; its foot cut flat too. */
const BOULDER = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new V3();
  const cuts = [[0.75, 0.35, 0.55, 0.8], [-0.65, 0.3, -0.6, 0.82], [0.15, 0.55, -0.85, 0.84], [-0.7, 0.2, 0.65, 0.86], [0, 1, 0, 0.9], [0, -1, 0, 0.86]].map(([x, y, z, d]) => [new V3(x, y, z).normalize(), d]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(Math.round(v.x * 50) * 12.9898 + Math.round(v.y * 50) * 78.233 + Math.round(v.z * 50) * 37.719) * 43758.5453;
    v.multiplyScalar(0.9 + 0.18 * (h - Math.floor(h)));
    for (const [n, d] of cuts) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); // (not indexed: one normal a face, the facets show)
  return g;
})();
/** A lumpy ball: an icosahedron pushed in and out by a hash of the corner (the same corner moves the same way, so there are no cracks). The clipped hedge. */
const LEAFY = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(Math.round(v.x * 50) * 12.9898 + Math.round(v.y * 50) * 78.233 + Math.round(v.z * 50) * 37.719) * 43758.5453;
    v.multiplyScalar(0.9 + 0.2 * (h - Math.floor(h)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
})();
/** A smooth ball (shared normals: a soft cloud, not a faceted rock): the blossom tree's crown. */
const BLOOM = new THREE.SphereGeometry(1, 12, 9);
/**
 * A soup material whose glow takes the colour of each vertex (the lanterns: a red one glows red).
 * `emissiveIntensity` is the glow; every lantern string has its own copy (they share one shader).
 */
const glowShader = (s) => { s.fragmentShader = s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb;'); };
const glowMat = () => { // (a new one each time: `clone()` would leave the shader change behind)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = glowShader;
  return m;
};
/** The soft round spot of the fx (a radial fade), made on first use: the lanterns' light on the ground and their halos. */
let softTex = null;
const soft = () => (softTex ??= fxTexture('puff'));
const SPH = new THREE.SphereGeometry(1, 10, 8); // a paper lantern
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** Falling water: light blue with white and darker streaks, repeating both ways (every waterfall scrolls its own copy). */
let waterTexture = null;
function waterTex() {
  if (waterTexture) return waterTexture;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const c = cv.getContext('2d'), rnd = makeRng(7);
  c.fillStyle = '#7fd0f4'; c.fillRect(0, 0, 64, 128);
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 64, y = rnd() * 128, len = 14 + rnd() * 34, white = i % 3 !== 0;
    c.strokeStyle = white ? 'rgba(255,255,255,0.9)' : 'rgba(47,151,207,0.8)'; c.lineWidth = white ? 3 + rnd() * 4 : 2 + rnd() * 2;
    for (const dy of [0, -128, 128]) for (const dx of [0, -64, 64]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx, y + dy + len); c.stroke(); } // (drawn wrapped, so the picture repeats without a seam)
  }
  waterTexture = new THREE.CanvasTexture(cv);
  waterTexture.colorSpace = THREE.SRGBColorSpace;
  waterTexture.wrapS = waterTexture.wrapT = THREE.RepeatWrapping;
  return waterTexture;
}
/** The lighthouse's beam: bright at the lamp (the cone's tip, v = 1), fading to nothing at its far end (added light: black adds nothing). */
let beamTexture = null;
function beamTex() {
  if (beamTexture) return beamTexture;
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
  const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.2, '#999'); gr.addColorStop(0.5, '#333'); gr.addColorStop(0.75, '#080808'); gr.addColorStop(0.88, '#000');
  c.fillStyle = gr; c.fillRect(0, 0, 4, 64);
  beamTexture = new THREE.CanvasTexture(cv);
  beamTexture.colorSpace = THREE.SRGBColorSpace;
  return beamTexture;
}
/**
 * A little garden bird for the bird bath (beak to +z, feet at y = 0): a round body, a head with a beak and two eyes, a
 * tail, and two wings in groups of their own that flap (`userData.s`: the side). Cartoon size, so it reads from afar.
 */
function bird(parent, body, breast, wing) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; parent.add(g); // (yaw, then a nod: the dip)
  const beak = col(0xffa02e), eye = col(0x222026), legs = col(0xd08a3a);
  const inner = new THREE.Group(); inner.scale.setScalar(1.35); g.add(inner);
  soup(inner, (b) => {
    b.add(ICO, M4([0, 0.075, 0], [0.065, 0.058, 0.085]), (v) => (v.y < 0.1 && v.z > -0.2 ? breast : body));
    b.add(ICO, M4([0, 0.14, 0.06], [0.046, 0.044, 0.046]), (v) => (v.y < -0.3 && v.z > 0.2 ? breast : body));
    b.add(ICO0, M4([0, 0.135, 0.112], [0.013, 0.013, 0.028]), () => beak);
    for (const s of [-1, 1]) b.add(ICO0, M4([s * 0.033, 0.152, 0.088], [0.011, 0.012, 0.011]), () => eye);
    b.add(ICO0, M4([0, 0.095, -0.1], [0.032, 0.011, 0.055], [0.45, 0, 0]), () => wing); // the tail, cocked up
    for (const s of [-1, 1]) b.add(ICO0, M4([s * 0.022, 0.014, 0.012], [0.007, 0.02, 0.007]), () => legs);
  }).castShadow = false;
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.05, 0.095, 0); w.userData.s = s; inner.add(w);
    soup(w, (b) => b.add(ICO0, M4([s * 0.03, 0, -0.012], [0.036, 0.009, 0.058]), () => wing)).castShadow = false;
    return w;
  });
  return { g, wings };
}
const _bb = new V3();

/**
 * A faceted mound / slab / boulder: rings [radius, y] from the ground up, closed with a flat
 * top. wob(angle, ring) pushes the outline in and out; sz squashes it front to back.
 */
function mound(b, rings, seg, colAt, wob = () => 0, sz = 1, at = [0, 0, 0]) {
  const pt = (i, j) => { const a = (j / seg) * Math.PI * 2, r = rings[i][0] * (1 + wob(a, i)); return new V3(at[0] + Math.cos(a) * r, at[1] + rings[i][1], at[2] + Math.sin(a) * r * sz); };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) b.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), colAt(i, j), colAt(i + 1, j), colAt(i + 1, j + 1), colAt(i, j + 1));
  const top = rings.length - 1, c = new V3(at[0], at[1] + rings[top][1], at[2]);
  for (let j = 0; j < seg; j++) b.tri(c, pt(top, j + 1), pt(top, j), colAt(top + 1, j), colAt(top, j + 1), colAt(top, j));
}

/**
 * A little pool of soft cloud puffs (sprites) for a thing that smokes (the train, the little volcano): puff() sends one
 * up from a spot (in the parent's space), tick() moves them, dispose() frees their materials.
 */
function puffer(parent, n = 8) {
  const list = Array.from({ length: n }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false; s.scale.setScalar(0.001); s.position.y = 0.5; parent.add(s); // (tiny until used: no room in a picture's frame)
    return { s, age: 1, life: 1, p0: new V3(), size: 0.2, up: 0.5, dx: 0, dz: 0 };
  });
  return {
    puff(p, size, color = 0xffffff, up = 0.5, life = 1.6) {
      const P = list.find((q) => q.age >= q.life) ?? list.reduce((a, q) => (q.age / q.life > a.age / a.life ? q : a));
      P.p0.copy(p); P.size = size; P.up = up; P.age = 0; P.life = life; P.dx = (Math.random() - 0.5) * 0.2; P.dz = (Math.random() - 0.5) * 0.2;
      P.s.material.color.set(color); P.s.visible = true;
    },
    tick(dt) {
      for (const P of list) {
        if (P.age >= P.life) continue;
        P.age += dt;
        const k = Math.min(1, P.age / P.life);
        P.s.position.set(P.p0.x + P.dx * k, P.p0.y + P.up * k, P.p0.z + P.dz * k);
        P.s.scale.setScalar(P.size * (0.6 + 1.6 * k));
        P.s.material.opacity = 0.95 * (1 - k) * Math.min(1, k * 8);
        if (k >= 1) P.s.visible = false;
      }
    },
    dispose() { for (const P of list) P.s.material.dispose(); },
  };
}

/**
 * A monkey-puzzle cone (#111, the Iguanodon's heap): a round ball of big scales, brown, tan and a little green, face by face.
 * m = where it goes and how big (radius 1 before m).
 */
const CONE_COL = [col(0x8a5a2e), col(0xb98a4e), col(0x9a8a40), col(0xa8703a)];
const CONE_GEO = new THREE.IcosahedronGeometry(1, 1);
function cone(b, m) { b.add(CONE_GEO, m, (v, i) => CONE_COL[(Math.floor(i / 3) * 7) % 4]); }
/** The cones in the heap: [x, y, z, radius, turn]. */
const CONE_HEAP = [[0.18, 0.17, 0.1, 0.15, 0.3], [-0.12, 0.17, 0.16, 0.15, 1.7], [0.02, 0.17, -0.16, 0.15, 2.9], [0.4, 0.14, -0.12, 0.12, 4.1], [-0.38, 0.14, -0.05, 0.12, 5.2], [0.04, 0.38, 0.02, 0.14, 0.9]];

/**
 * One cone for the Iguanodon to crack (favourites.js): two halves in groups of their own (`userData.halves`), round the
 * middle, radius `CONE_R`, standing on y = 0. Opened (`open(k)`, 0 … 1) they fall apart and show the nuts inside.
 */
export function makeCone() {
  const g = new THREE.Group(), cream = col(0xf3e2b8), nut = col(0xd9a85a);
  const HALF = new THREE.SphereGeometry(1, 8, 6, 0, Math.PI), CAP = new THREE.CircleGeometry(1, 10);
  const halves = [1, -1].map((s) => {
    const h = new THREE.Group(); h.rotation.y = s > 0 ? 0 : Math.PI; g.add(h);
    const inner = new THREE.Group(); inner.position.y = CONE_R; h.add(inner);
    soup(inner, (b) => {
      b.add(HALF, M4([0, 0, 0], [CONE_R, CONE_R * 1.08, CONE_R]), (v, i) => CONE_COL[(Math.floor(i / 3) * 5) % 4]);
      b.add(CAP, M4([0, 0, 0.002], [CONE_R * 0.98, CONE_R * 1.06, 1], [0, Math.PI, 0]), () => cream); // (faces the cut)
      for (const [x, y] of [[-0.35, 0.3], [0.35, 0.25], [0, -0.05], [-0.3, -0.4], [0.32, -0.38]]) b.add(ICO0, M4([x * CONE_R, y * CONE_R, -0.01], [CONE_R * 0.16, CONE_R * 0.24, CONE_R * 0.08]), () => nut);
    });
    return { h, inner };
  });
  HALF.dispose(); CAP.dispose();
  g.userData.halves = halves.map((o) => o.h);
  g.userData.open = (k) => { // they fall away from each other, cut side up
    for (const { inner } of halves) { inner.position.z = k * CONE_R * 1.1; inner.rotation.x = k * 1.35; inner.position.y = CONE_R * (1 - 0.15 * k); }
  };
  return g;
}

/**
 * Builders return a Group standing on y = 0, roughly 1–2 m big.
 * userData.tick(group, time, dt) animates it; userData.poke = what a tap does.
 */
/**
 * One balloon (the balloons decoration's; also the balloon a dinosaur can wear, dino/outfits.js): radius r, its knot at
 * the origin and the balloon above it. Added to `parent` if given.
 */
export function balloonMesh(hex, r = 0.27, parent = null) {
  const g = new THREE.Group();
  add(g, sphere(r), M(hex, { roughness: 0.3 }), [0, r * (0.34 / 0.27), 0], [0, 0, 0], [1, 1.18, 1]);
  add(g, new THREE.ConeGeometry(r * (0.05 / 0.27), r * (0.08 / 0.27), 6), M(hex));
  parent?.add(g);
  return g;
}

const BUILD = {
  balloons() {
    const g = new THREE.Group();
    add(g, sphere(0.14, 8, 6), M(0x8a8f99), [0, 0.08, 0], [0, 0, 0], [1, 0.6, 1]);
    const cols = [0xff4f5e, 0xffd23f, 0x3f8fff];
    const list = [];
    cols.forEach((c, i) => {
      const b = new THREE.Group();
      const a = (i / 3) * Math.PI * 2;
      const top = new V3(Math.cos(a) * 0.3, 1.5 + i * 0.22, Math.sin(a) * 0.2);
      balloonMesh(c, 0.27, b).position.set(top.x, top.y - 0.34, top.z);
      const len = top.length();
      const s = add(b, new THREE.CylinderGeometry(0.006, 0.006, len, 4), M(0xffffff), [top.x / 2, top.y / 2, top.z / 2]);
      s.quaternion.setFromUnitVectors(new V3(0, 1, 0), top.clone().normalize());
      s.castShadow = false;
      b.userData.phase = i * 2.1;
      g.add(b); list.push(b);
    });
    g.userData.tick = (_, t) => { for (const b of list) { b.rotation.z = Math.sin(t * 1.3 + b.userData.phase) * 0.09; b.rotation.x = Math.cos(t * 1.1 + b.userData.phase) * 0.07; } };
    g.userData.poke = 'pop';
    return g;
  },

  nest() {
    const g = new THREE.Group();
    const twig = M(0x8a6238), dark = M(0x6b4a2a);
    add(g, new THREE.TorusGeometry(0.5, 0.17, 7, 16), twig, [0, 0.16, 0], [Math.PI / 2, 0, 0]);
    add(g, new THREE.TorusGeometry(0.44, 0.12, 6, 12), dark, [0, 0.27, 0], [Math.PI / 2, 0, 0.4]);
    add(g, new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), M(0xc9ad7a), [0, 0.1, 0]);
    const egg = (x, z, c, r) => add(g, sphere(0.15), M(c, { roughness: 0.4 }), [x, 0.27, z], [0.3, r, 0.5], [0.8, 1.05, 0.8]);
    egg(-0.14, 0.05, 0xfff4d6, 0); egg(0.14, -0.04, 0xd6f0ff, 1); egg(0.02, 0.17, 0xffe0e8, 2);
    g.userData.poke = 'wobble';
    return g;
  },

  flowerbed() {
    // seven flowers, each a stem (with its leaf) and a head on the upper half of the stem: one mesh each, so
    // a thirsty bed (world/garden.js, userData.droop) can lean its stems and hang its heads, and bloom when watered
    const g = new THREE.Group();
    const cols = [0xff6f91, 0xffd23f, 0xffffff, 0xc58bff, 0xff9f43, 0x6fd3ff, 0xff6f91];
    const stem = col(0x3f9a45), leaf = col(0x4fae4f), mid = col(0xffc93f);
    const headMat = soupMat.clone(); // (its own: the colours fade while it is thirsty)
    const cyl = new THREE.CylinderGeometry(0.0225, 0.0225, 1, 5);
    const flowers = [];
    cols.forEach((c, i) => {
      const a = i * 2.4, r = i === 0 ? 0 : 0.28 + (i % 3) * 0.14, h = 0.4 + (i % 3) * 0.16;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
      const F = new THREE.Group(), top = new THREE.Group();
      F.position.set(x, 0, z);
      soup(F, (b) => {
        b.add(cyl, M4([0, h / 4, 0], [1, h / 2, 1]), () => stem);
        b.add(ICO, M4([0.07, h * 0.35, 0], [0.09, 0.027, 0.054], [0, 0, 0.6]), () => leaf);
      });
      top.position.y = h / 2;
      soup(top, (b) => {
        b.add(cyl, M4([0, h / 4, 0], [1, h / 2, 1]), () => stem);
        b.add(ICO, M4([0, h / 2 + 0.02, 0], [0.055, 0.055, 0.055]), () => mid);
        for (let k = 0; k < 6; k++) { const p = (k / 6) * Math.PI * 2; b.add(ICO, M4([Math.cos(p) * 0.09, h / 2, Math.sin(p) * 0.09], [0.07, 0.032, 0.07]), () => col(c)); }
      }, headMat);
      F.add(top); g.add(F);
      // a thirsty flower leans away from the middle (the one in the middle: towards the front)
      const out = r ? new V3(x, 0, z).normalize() : new V3(0.3, 0, 1).normalize();
      flowers.push({ F, top, axis: new V3(out.z, 0, -out.x), k: 0.85 + 0.3 * ((i * 0.37) % 1) });
    });
    cyl.dispose();
    const dry = new THREE.Color(0xa08a66);
    g.userData.droop = 0; g.userData.bloom = 0;
    let cur = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      cur += (o.userData.droop - cur) * Math.min(1, dt * 2.5);
      o.userData.bloom = Math.max(0, o.userData.bloom - dt * 0.8);
      const bl = 1 + 0.35 * Math.sin(Math.PI * Math.min(1, o.userData.bloom));
      o.rotation.z = Math.sin(t * 1.2) * 0.03 * (1 - cur);
      for (const f of flowers) {
        f.F.quaternion.setFromAxisAngle(f.axis, 0.42 * cur * f.k);
        f.top.quaternion.setFromAxisAngle(f.axis, 1.6 * cur * f.k); // the head hangs down
        f.top.scale.setScalar(bl * (1 - 0.25 * cur)); // and the petals close a little
      }
      headMat.color.setRGB(1, 1, 1).lerp(dry, cur * 0.85);
    };
    g.userData.poke = 'petals';
    return g;
  },

  mushrooms() {
    const g = new THREE.Group();
    const one = (x, z, s) => {
      add(g, new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.42 * s, 10), M(0xfff3dc), [x, 0.21 * s, z]);
      add(g, new THREE.SphereGeometry(0.34 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xe8423f, { roughness: 0.45 }), [x, 0.38 * s, z], [0, 0, 0], [1, 0.75, 1]);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + s, r = 0.2 * s; add(g, sphere(0.05 * s, 6, 5), M(0xffffff), [x + Math.cos(a) * r, 0.38 * s + 0.17 * s, z + Math.sin(a) * r], [0, 0, 0], [1, 0.5, 1]).castShadow = false; }
      add(g, sphere(0.06 * s, 6, 5), M(0xffffff), [x, 0.38 * s + 0.25 * s, z], [0, 0, 0], [1, 0.5, 1]).castShadow = false;
    };
    one(0, 0, 1.5); one(0.48, 0.2, 0.95); one(-0.4, 0.26, 0.7);
    g.userData.poke = 'boing';
    return g;
  },

  pond() {
    const g = new THREE.Group();
    const rim = add(g, new THREE.CylinderGeometry(0.98, 1.05, 0.07, 22), M(0xb99a6b), [0, 0.035, 0], [0, 0, 0], [1, 1, 0.72]);
    rim.castShadow = false; rim.receiveShadow = true;
    const water = add(g, new THREE.CylinderGeometry(0.86, 0.86, 0.02, 22), M(0x49b9e6, { roughness: 0.15, metalness: 0.1 }), [0, 0.075, 0], [0, 0, 0], [1, 1, 0.72]);
    water.castShadow = false;
    const pad = (x, z, r) => { const p = add(g, new THREE.CylinderGeometry(r, r, 0.015, 10, 1, false, 0.4, Math.PI * 1.8), M(0x49a84a), [x, 0.09, z]); p.castShadow = false; return p; };
    pad(-0.3, 0.12, 0.2); pad(0.35, -0.15, 0.16);
    add(g, sphere(0.06, 8, 6), M(0xffb3d6), [-0.3, 0.13, 0.12]);
    add(g, sphere(0.2, 7, 5), M(0x8a8f99), [0.78, 0.1, 0.42], [0, 0.5, 0], [1, 0.6, 0.8]);
    g.userData.poke = 'splash';
    g.userData.low = true;
    return g;
  },

  pinwheel() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.03, 0.035, 1.5, 6), M(0xf2e6d0), [0, 0.75, 0]);
    const wheel = new THREE.Group();
    wheel.position.set(0, 1.45, 0.06);
    const cols = [0xff4f5e, 0xffd23f, 0x3f8fff, 0x4fd06a, 0xff9f43, 0xb57bff];
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 3), M(cols[i], { side: THREE.DoubleSide }));
      const a = (i / 6) * Math.PI * 2;
      blade.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0);
      blade.rotation.z = a - Math.PI / 2;
      blade.scale.set(1, 1, 0.25);
      blade.castShadow = true;
      wheel.add(blade);
    }
    add(wheel, sphere(0.06, 8, 6), M(0xffffff), [0, 0, 0.04]);
    g.add(wheel);
    g.userData.spin = 1.5;
    g.userData.tick = (o, t, dt) => { o.userData.spin += (1.5 - o.userData.spin) * Math.min(1, dt * 0.6); wheel.rotation.z -= dt * o.userData.spin; };
    g.userData.poke = 'spin';
    return g;
  },

  snowman() {
    const g = new THREE.Group();
    const snow = M(0xffffff, { roughness: 0.9 });
    add(g, sphere(0.42), snow, [0, 0.38, 0]);
    add(g, sphere(0.31), snow, [0, 0.95, 0]);
    add(g, sphere(0.23), snow, [0, 1.4, 0]);
    add(g, new THREE.ConeGeometry(0.045, 0.24, 8), M(0xff8a3c), [0, 1.4, 0.3], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) add(g, sphere(0.03, 6, 5), M(0x22262e), [s * 0.085, 1.47, 0.2]);
    for (let i = 0; i < 3; i++) add(g, sphere(0.032, 6, 5), M(0x22262e), [0, 0.8 + i * 0.14, 0.29 - Math.abs(i - 1) * 0.03]);
    add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14), M(0x22262e), [0, 1.59, 0]);
    add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.2, 14), M(0x22262e), [0, 1.7, 0]);
    add(g, new THREE.TorusGeometry(0.2, 0.05, 6, 14), M(0xe8425a), [0, 1.2, 0], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) add(g, new THREE.CylinderGeometry(0.015, 0.02, 0.5, 5), M(0x6b4a2a), [s * 0.45, 1.05, 0], [0, 0, -s * 1.0]);
    g.userData.poke = 'boing';
    return g;
  },

  sandcastle() {
    const g = new THREE.Group();
    const sand = M(0xe9c98a), dark = M(0xd7b372);
    add(g, new THREE.CylinderGeometry(0.62, 0.7, 0.3, 16), sand, [0, 0.15, 0]);
    add(g, new THREE.CylinderGeometry(0.3, 0.34, 0.5, 12), sand, [0, 0.55, 0]);
    add(g, new THREE.ConeGeometry(0.34, 0.3, 12), dark, [0, 0.95, 0]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78, x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52;
      add(g, new THREE.CylinderGeometry(0.14, 0.16, 0.5, 10), sand, [x, 0.25, z]);
      add(g, new THREE.ConeGeometry(0.17, 0.2, 10), dark, [x, 0.6, z]);
    }
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), M(0xffffff), [0, 1.25, 0]);
    const flag = add(g, new THREE.ConeGeometry(0.09, 0.22, 3), M(0xff4f5e, { side: THREE.DoubleSide }), [0.11, 1.36, 0], [0, 0, -Math.PI / 2], [1, 1, 0.1]);
    g.userData.tick = (_, t) => { flag.rotation.y = Math.sin(t * 3) * 0.4; };
    g.userData.poke = 'boing';
    return g;
  },

  rainbow() {
    const g = new THREE.Group();
    const cols = [0xff4f5e, 0xff9f43, 0xffe14f, 0x4fd06a, 0x3f9bff, 0xa56bff];
    cols.forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(3.3 - i * 0.26, 0.135, 6, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, fog: false }));
      g.add(m);
    });
    const cloud = M(0xffffff, { roughness: 1 });
    for (const s of [1, -1]) for (const [dx, dy, r] of [[0, 0.1, 0.55], [0.5, 0, 0.42], [-0.5, 0, 0.42], [0.15, 0.4, 0.4]]) add(g, sphere(r, 10, 8), cloud, [s * 2.65 + dx, dy + 0.15, 0.1]).castShadow = false;
    g.userData.poke = 'sparkle';
    g.userData.far = true; // stands well behind the park instead of on a rim spot
    return g;
  },

  // ---- the long gift ladder (#106): more to unwrap, nothing more on the ground. Each has its own
  // silhouette from across the room, and a tap sets it off (`userData.kick` is set by `poke`). ----

  /** Round paper lanterns on a string between two posts. At night they glow in their own colours and light the ground. */
  lanterns() {
    const g = new THREE.Group();
    const wood = col(0x8a5a34), woodL = col(0xb98a55), stone = col(0x8b8f96), rope = col(0x4a3a30), cap = col(0x3c3430);
    const H = 1.95, X = 0.95, SAG = 0.3;
    soup(g, (b) => {
      for (const s of [-1, 1]) {
        stick(b, new V3(s * X, 0, 0), new V3(s * X, H + 0.03, 0), 0.055, wood, woodL);
        b.add(ICO, M4([s * X, H + 0.06, 0], [0.085, 0.085, 0.085]), () => woodL);
        b.add(ICO0, M4([s * X, 0.03, 0], [0.18, 0.08, 0.16], [0, s, 0]), () => stone);
      }
    });
    const line = new THREE.Group(); // the string and its lanterns sway about the tops of the posts
    line.position.y = H; g.add(line);
    const y = (x) => -SAG * (1 - (x / X) ** 2);
    const cols = [0xff5a4e, 0xffa53a, 0xff7fb0, 0xffd03a], xs = [-0.62, -0.21, 0.21, 0.62];
    const mat = glowMat(), halo = [];
    soup(line, (b) => {
      const N = 10;
      for (let i = 0; i < N; i++) { const x0 = -X + (2 * X * i) / N, x1 = x0 + (2 * X) / N; stick(b, new V3(x0, y(x0), 0), new V3(x1, y(x1), 0), 0.013, rope); }
      xs.forEach((x, k) => {
        const r = k % 2 ? 0.18 : 0.2, top = y(x) - (k % 2 ? 0.14 : 0.05), c = col(cols[k]), rib = c.clone().multiplyScalar(0.78), cy = top - 0.04 - r * 0.86;
        stick(b, new V3(x, y(x), 0), new V3(x, top, 0), 0.009, rope);
        b.add(SPH, M4([x, cy, 0], [r, r * 0.86, r]), (v) => (Math.abs(v.y) > 0.9 ? cap : Math.abs(v.y) > 0.6 && Math.abs(v.y) < 0.8 ? rib : c));
        for (const d of [1, -1]) b.add(CYL, M4([x, cy + d * r * 0.86, 0], [r * 0.5, 0.06, r * 0.5]), () => cap); // the little rims top and bottom
        stick(b, new V3(x, cy - r * 0.86 - 0.03, 0), new V3(x, cy - r * 0.86 - 0.13, 0), 0.012, c); // a tassel
        const h = c.clone().lerp(col(0xfff2c0), 0.45);
        halo.push([x, cy, r + 0.05, h]); // (in front of it, so the lantern itself does not hide its glow)
      });
    }, mat);
    let lit = null; // the light: a warm patch on the ground and a soft halo round every lantern (made the first night)
    const light = () => {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.6), new THREE.MeshBasicMaterial({ map: soft(), color: 0xff9640, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.04, 0.15); pool.renderOrder = 1;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(halo.flatMap((h) => h.slice(0, 3)), 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(halo.flatMap((h) => [h[3].r, h[3].g, h[3].b]), 3));
      const glow = new THREE.Points(geo, new THREE.PointsMaterial({ map: soft(), size: 1.8, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(pool); line.add(glow);
      return { pool, glow };
    };
    let ang = 0, vel = 0, flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; vel += 1.1; flash = 1; }
      vel += (-14 * ang - 2.2 * vel) * dt; ang += vel * dt; // a nudge rocks the string, and it settles
      line.rotation.x = ang + Math.sin(t * 1.1) * 0.04;
      flash = Math.max(0, flash - dt * 0.7);
      mat.emissiveIntensity = night * 0.6 + flash * 0.45;
      mat.color.setScalar(1 - 0.45 * night); // (lit from inside, not from the moon: they keep their colours instead of going white)
      if (night > 0.01 || flash > 0) {
        lit ??= light();
        lit.pool.material.opacity = night;
        lit.glow.material.opacity = Math.min(1, night * 0.6 + flash * 0.5);
        lit.pool.visible = lit.glow.visible = true;
      } else if (lit) lit.pool.visible = lit.glow.visible = false;
    };
    g.userData.dispose = () => { mat.dispose(); if (lit) { lit.pool.material.dispose(); lit.glow.material.dispose(); } };
    g.userData.poke = 'glow';
    g.userData.pickY = 1.1; // (they hang high: a finger on a lantern picks them)
    return g;
  },

  /** A long-neck's skeleton in a slab of sandstone, like in a museum: round bones, a round head, no teeth. And a bone in the sand. */
  fossil() {
    const g = new THREE.Group();
    const lo = col(0x9c7350), hi = col(0xcf9f6c), bone = col(0xfdf3dc), boneD = col(0xe9d5ab), eye = col(0x8a6444), sand = col(0xe6cc98), sandD = col(0xcfae76), peb = col(0x968b7e);
    const W = 1.05, HS = 0.78, HT = 0.74, D = 0.24, FZ = D / 2 + 0.06; // half width, straight sides, the round top, thickness; FZ = the front face
    const shape = new THREE.Shape();
    shape.moveTo(-W, 0); shape.lineTo(W, 0); shape.lineTo(W, HS); shape.absellipse(0, HS, W, HT, 0, Math.PI, false); shape.lineTo(-W, 0);
    const slab = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 9 });
    const T = M4([0, -0.02, -0.12], [1, 1, 1], [-0.1, 0, 0]); // (leaning back a little)
    const S = T.clone().multiply(M4([-0.05, -0.03, 0], [1.06, 1.08, 1])); // the skeleton on its face
    soup(g, (b) => {
      b.add(slab, M4([0, 0, -D / 2], [1, 1, 1]).premultiply(T), (v) => mixc(lo, hi, v.y / (HS + HT) + ((Math.round(v.x * 4) + Math.round(v.y * 4)) % 2) * 0.08));
      const at = (x, y) => new V3(x, y, FZ + 0.01);
      const blob = (geo, x, y, s, rot = [0, 0, 0], c = bone) => b.add(geo, M4([x, y, FZ + s[2] * 0.4], s, rot).premultiply(S), (v) => (v.z > 0.3 ? c : boneD));
      // the spine, tail tip → hips → shoulders → neck: a row of chunky round vertebrae
      const path = [[-0.88, 0.4, 0.038], [-0.63, 0.56, 0.055], [-0.37, 0.71, 0.068], [-0.23, 0.77, 0.074], [0.05, 0.81, 0.076], [0.18, 0.79, 0.07], [0.28, 0.88, 0.064], [0.43, 1.06, 0.056]];
      for (let k = 0; k < path.length - 1; k++) {
        const [x0, y0, r0] = path[k], [x1, y1, r1] = path[k + 1], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 0.1)), a = Math.atan2(y1 - y0, x1 - x0);
        for (let i = 0; i < n; i++) { const t = i / n, r = r0 + (r1 - r0) * t; blob(ICO0, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, [r * 0.72, r, 0.05], [0, 0, a]); }
      }
      blob(ICO, -0.24, 0.73, [0.12, 0.08, 0.05]); // hip
      blob(ICO, 0.16, 0.74, [0.1, 0.075, 0.05]); // shoulder
      for (const x of [-0.15, -0.05, 0.05]) { // ribs
        stick(b, at(x, 0.76), at(x + 0.045, 0.62), 0.03, bone, bone, S);
        stick(b, at(x + 0.045, 0.62), at(x + 0.01, 0.49), 0.027, bone, bone, S);
      }
      for (const [x0, x1, x2] of [[-0.24, -0.2, -0.25], [0.16, 0.2, 0.17]]) { // legs: thigh, knee, shin, foot
        stick(b, at(x0, 0.72), at(x1, 0.5), 0.04, bone, bone, S);
        stick(b, at(x1, 0.5), at(x2, 0.27), 0.035, bone, bone, S);
        blob(ICO0, x1, 0.5, [0.05, 0.05, 0.045]);
        blob(ICO0, x2 + 0.04, 0.245, [0.09, 0.036, 0.045]);
      }
      // the head: round, nose a little down, a round eye (no teeth)
      blob(ICO, 0.53, 1.12, [0.15, 0.1, 0.06], [0, 0, -0.2]);
      blob(ICO, 0.645, 1.075, [0.085, 0.066, 0.055], [0, 0, -0.3]);
      b.add(ICO0, M4([0.52, 1.14, FZ + 0.07], [0.034, 0.034, 0.02]).premultiply(S), () => eye);
      // sand heaped at its foot, a few pebbles and a bone lying in front
      mound(b, [[1.18, 0], [1.08, 0.1], [0.9, 0.16]], 12, (i) => (i ? sand : sandD), (a) => 0.06 * Math.sin(a * 4 + 1), 0.42, [0, 0, -0.08]);
      b.add(ICO0, M4([-0.95, 0.06, 0.38], [0.12, 0.08, 0.1], [0, 0.7, 0]), () => peb);
      b.add(ICO0, M4([1.05, 0.05, 0.25], [0.09, 0.06, 0.08], [0, 0.2, 0]), () => peb);
      const B = M4([0.5, 0.05, 0.55], [1, 1, 1], [0, 0.45, 0]);
      stick(b, new V3(-0.2, 0, 0), new V3(0.2, 0, 0), 0.04, bone, bone, B);
      for (const x of [-0.21, 0.21]) for (const z of [-0.045, 0.045]) b.add(ICO0, B.clone().multiply(M4([x, 0.01, z], [0.06, 0.055, 0.06])), (v) => (v.y > 0 ? bone : boneD));
    });
    slab.dispose();
    g.userData.poke = 'dust';
    return g;
  },

  /** A little waterfall: a rock with a spring on top, the water tumbling down into a round basin with foam and splashes. */
  waterfall() {
    const g = new THREE.Group();
    const lo = col(0x6f7680), hi = col(0xa9b0b8), top = col(0xc4cad0), moss = col(0x6fae4f), water = col(0x5cc4ec), deep = col(0x2f97cf), rimL = col(0xb4bac1), rimD = col(0x858c95);
    const BZ = 0.48, BR = 0.5; // the basin: where, how big
    soup(g, (b) => {
      const w = (a, i) => 0.08 * Math.sin(a * 3 + i) + 0.05 * Math.sin(a * 5 + 1 + i);
      mound(b, [[0.68, 0], [0.63, 0.45], [0.5, 0.9], [0.34, 1.18], [0.22, 1.26]], 9, (i, j) => (i > 4 ? top : mixc(lo, hi, i / 4 + ((j * 7) % 3) * 0.07)), w, 0.8, [0, 0, -0.36]);
      mound(b, [[0.32, 0], [0.28, 0.3], [0.16, 0.42]], 7, (i) => mixc(lo, hi, i / 2), (a) => 0.1 * Math.sin(a * 3), 0.9, [0.58, 0, -0.22]); // a smaller rock beside it
      b.add(ICO, M4([-0.12, 1.255, -0.44], [0.15, 0.035, 0.12], [0, 0.4, 0]), () => moss);
      b.add(ICO, M4([0.56, 0.42, -0.22], [0.13, 0.03, 0.1]), () => moss);
      const disc = (cx, cy, cz, r, n, sz = 1) => { for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2; b.tri(new V3(cx, cy, cz), new V3(cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r * sz), new V3(cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r * sz), deep, water, water); } };
      disc(0, 1.265, -0.3, 0.15, 8); // the spring on top
      disc(0, 0.1, BZ, BR, 18, 0.85); // the basin
      for (let k = 0; k < 13; k++) { // its ring of round stones
        const a = (k / 13) * Math.PI * 2 + 0.2, r = BR + 0.04;
        b.add(ICO0, M4([Math.cos(a) * r, 0.07, BZ + Math.sin(a) * r * 0.85], [0.12 + 0.03 * Math.sin(k * 2.3), 0.1, 0.1], [0, -a, 0]), (v) => (v.y > 0.3 ? rimL : rimD));
      }
    });
    // the falling water: a curved sheet with a streaky picture that runs down it
    const geo = new THREE.PlaneGeometry(1, 1, 1, 10), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const s = 1 - uv.getY(i), wd = 0.34 + 0.18 * s;
      p.setXYZ(i, (uv.getX(i) - 0.5) * wd, 1.25 - 1.15 * s, -0.13 + 0.56 * Math.sqrt(s));
    }
    geo.computeVertexNormals();
    const tex = waterTex().clone(); tex.needsUpdate = true; tex.repeat.set(1, 1.6);
    const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0x3a4a55, roughness: 0.25, metalness: 0, side: THREE.DoubleSide }));
    g.add(sheet);
    const foam = soup(g, (b) => { // where it lands: a ring of foam, and drops that jump
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; b.add(ICO0, M4([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.12], [0.1, 0.07, 0.09], [0, a, 0]), () => col(0xffffff)); }
      b.add(ICO0, M4([0, 0.02, 0], [0.16, 0.08, 0.12]), () => col(0xf2fbff));
    });
    foam.position.set(0, 0.11, 0.43); foam.castShadow = false;
    const drops = soup(g, (b) => { for (let k = 0; k < 5; k++) { const a = k * 1.26; b.add(ICO0, M4([Math.cos(a) * 0.3, (k % 2) * 0.08, Math.sin(a) * 0.2], [0.04, 0.05, 0.04]), () => col(0xe4f6ff)); } });
    drops.position.set(0, 0.16, 0.43); drops.castShadow = false;
    let off = 0, gush = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      if (o.userData.kick) { o.userData.kick = 0; gush = 1; }
      gush = Math.max(0, gush - dt * 0.4);
      off = (off + dt * (1.1 + gush * 2.2)) % 1;
      tex.offset.y = off;
      const f = 1 + gush * 0.5;
      foam.scale.set(f * (1 + 0.08 * Math.sin(t * 11)), f * (1 + 0.3 * Math.sin(t * 13 + 1)), f * (1 + 0.08 * Math.cos(t * 9)));
      drops.position.y = 0.14 + Math.abs(Math.sin(t * 5.5)) * (0.12 + gush * 0.2);
      drops.rotation.y = t * 1.7;
      drops.scale.setScalar(f);
    };
    g.userData.dispose = () => { sheet.material.dispose(); tex.dispose(); };
    g.userData.poke = 'splash';
    return g;
  },

  /** A hedge clipped into a long-neck dinosaur, standing on four stumpy legs in a bed of earth with a few flowers. */
  hedge() {
    const g = new THREE.Group();
    const dark = col(0x2b7333), light = col(0x7cc44e), earth = col(0x6b4a2c), earthL = col(0x86603a), eyeC = col(0x262220);
    const leaf = (v) => { const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453; return mixc(dark, light, 0.25 + 0.45 * (h - Math.floor(h)) + 0.3 * v.y); };
    soup(g, (b) => {
      mound(b, [[0.98, 0], [0.9, 0.06]], 12, (i) => (i ? earthL : earth), (a) => 0.06 * Math.sin(a * 3), 0.55);
      const ball = (x, y, z, s, rot = [0, 0, 0]) => b.add(LEAFY, M4([x, y, z], s, rot), leaf);
      ball(-0.05, 0.9, 0, [0.6, 0.4, 0.36]); // body
      for (const [x, z] of [[0.3, 0.19], [0.3, -0.19], [-0.38, 0.19], [-0.38, -0.19]]) ball(x, 0.32, z, [0.15, 0.36, 0.15]); // legs
      const limb = (pts) => { // a neck or a tail: long lumpy pieces from one point to the next, overlapping, thinner towards the end
        for (let k = 0; k < pts.length - 1; k++) {
          const [x0, y0, r0] = pts[k], [x1, y1, r1] = pts[k + 1], len = Math.hypot(x1 - x0, y1 - y0);
          ball((x0 + x1) / 2, (y0 + y1) / 2, 0, [len * 0.68, (r0 + r1) / 2, (r0 + r1) / 2], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
        }
      };
      limb([[0.3, 1.0, 0.24], [0.5, 1.3, 0.19], [0.62, 1.55, 0.165], [0.7, 1.74, 0.15]]); // neck
      ball(0.84, 1.8, 0, [0.24, 0.155, 0.155], [0, 0, -0.12]); // head
      limb([[-0.45, 0.92, 0.25], [-0.78, 0.76, 0.2], [-1.04, 0.58, 0.14], [-1.24, 0.44, 0.08]]); // tail
      for (const s of [1, -1]) b.add(ICO0, M4([0.95, 1.85, s * 0.125], [0.035, 0.035, 0.025]), () => eyeC); // two dark berry eyes
      [[0.75, 0.3, 0xff6f91], [-0.8, 0.28, 0xffd23f], [0.05, 0.44, 0xffffff], [-0.5, -0.4, 0xff6f91], [0.6, -0.36, 0xffd23f]].forEach(([x, z, c]) => {
        b.add(ICO0, M4([x, 0.1, z], [0.06, 0.04, 0.06]), () => col(c));
        b.add(ICO0, M4([x - 0.06, 0.05, z + 0.03], [0.06, 0.02, 0.035], [0, 0.6, 0]), () => dark);
      });
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 1.1) * 0.008; };
    g.userData.poke = 'leaves';
    return g;
  },

  /** A wooden swing: two A-frames and a beam, a red seat on two ropes that sways in the wind. A tap gives it a big push. */
  swing() {
    const g = new THREE.Group(), s = new THREE.Group();
    s.rotation.y = -0.5; // (turned a little: from the front both the A-frames and the swinging show, in the tray picture too)
    g.add(s);
    const wood = col(0xb5793f), woodL = col(0xd9a05e), woodD = col(0x86562e), rope = col(0xf3d891), seat = col(0xe8423f), seatL = col(0xff7a62);
    const H = 1.95, X = 0.8, SP = 0.62, L = 1.45;
    soup(s, (b) => {
      for (const x of [-X, X]) {
        const fx = x * 1.07;
        for (const z of [-SP, SP]) { stick(b, new V3(fx, 0, z), new V3(x, H, 0), 0.065, woodD, woodL); b.add(ICO0, M4([fx, 0.03, z], [0.09, 0.05, 0.09]), () => woodD); }
        const cz = SP * (1 - 0.7 / H);
        stick(b, new V3(x * 1.045, 0.7, -cz), new V3(x * 1.045, 0.7, cz), 0.04, wood); // a cross bar
      }
      stick(b, new V3(-X - 0.14, H, 0), new V3(X + 0.14, H, 0), 0.08, wood, woodL); // the beam
      for (const x of [-X - 0.14, X + 0.14]) b.add(ICO, M4([x, H, 0], [0.085, 0.085, 0.085]), () => woodL);
    });
    const hang = new THREE.Group(); // the ropes and the seat swing about the beam
    hang.position.y = H; s.add(hang);
    soup(hang, (b) => {
      for (const x of [-0.28, 0.28]) {
        stick(b, new V3(x, 0, 0), new V3(x, -L, 0), 0.026, rope);
        b.add(ICO0, M4([x, 0, 0], [0.09, 0.09, 0.09]), () => rope); // the knot round the beam
      }
      b.add(BOX, M4([0, -L - 0.035, 0], [0.74, 0.09, 0.34]), (v) => (v.y > 0 ? seatL : seat));
    });
    let ang = 0, vel = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; vel = (vel < 0 ? -1 : 1) * Math.min(2.4, Math.abs(vel) + 2.1); } // a push, with the swing
      vel += (-6.8 * ang - 0.45 * vel + 0.09 * Math.sin(t * 2.6)) * dt; // a pendulum, damped, with a breath of wind
      ang += vel * dt;
      hang.rotation.x = ang;
    };
    g.userData.poke = 'swing';
    return g;
  },

  // ---- the gift ladder, second block (#106): each alive in a small way ----

  /**
   * A stone bird bath. Now and then a little bird flies in, sits on the rim, hops along it and dips in for a splash; a tap
   * (or a dinosaur that comes for a drink: dino/favourites.js VISITS) sends them off. No birds at night.
   */
  birdbath() {
    const g = new THREE.Group();
    const lo = col(0x8f897d), hi = col(0xcfc8b8), rim = col(0xd8d1c1), rimD = col(0xa9a294), moss = col(0x79a84e), water = col(0x7fd3f2), deep = col(0x3c9fd6), peb = col(0x968b7e);
    const Y = BATH_Y, R = BATH_R;
    soup(g, (b) => {
      // a round foot, a slim stem and a wide shallow bowl, all one stone
      mound(b, [[0.33, 0], [0.31, 0.07], [0.19, 0.1], [0.11, 0.17], [0.09, Y - 0.25], [0.12, Y - 0.12], [R - 0.04, Y - 0.04], [R + 0.03, Y + 0.02]], 10,
        (i, j) => mixc(lo, hi, i / 7 + ((j * 7) % 3) * 0.05), (a, i) => (i > 5 ? 0 : 0.04 * Math.sin(a * 3 + i)));
      b.add(new THREE.TorusGeometry(1, 0.11, 5, 18), M4([0, Y + 0.025, 0], [R, R, 0.42], [Math.PI / 2, 0, 0]), (v) => (v.z < 0 ? rim : rimD)); // its lip
      b.add(ICO, M4([0.3, Y + 0.05, -0.3], [0.1, 0.03, 0.06], [0, 0.78, 0]), () => moss); // (on the lip)
      for (const [x, z, r] of [[0.42, 0.18, 0.08], [-0.38, 0.3, 0.06], [0.12, -0.42, 0.07]]) b.add(ICO0, M4([x, 0.04, z], [r, r * 0.6, r], [0, x * 4, 0]), () => peb);
    });
    soup(g, (b) => { // the water
      for (let k = 0; k < 16; k++) { const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2, r = R - 0.03; b.tri(new V3(0, Y + 0.03, 0), new V3(Math.cos(a1) * r, Y + 0.03, Math.sin(a1) * r), new V3(Math.cos(a0) * r, Y + 0.03, Math.sin(a0) * r), deep, water, water); }
    }, wetMat).castShadow = false;
    const splash = soup(g, (b) => { for (let k = 0; k < 5; k++) { const a = k * 1.26; b.add(ICO0, M4([Math.cos(a) * 0.09, (k % 2) * 0.04, Math.sin(a) * 0.09], [0.022, 0.03, 0.022]), () => col(0xe4f6ff)); } });
    splash.castShadow = false; splash.visible = false;
    const kinds = [[0x8a5a3a, 0xff8a3d, 0x6b4428], [0x4f8fe0, 0xffd23f, 0x2f62b0]]; // a robin and a blue tit (body, breast, wings)
    const birds = kinds.map(([c, br, w], k) => {
      const B = bird(g, col(c), col(br), col(w));
      return { ...B, st: k ? 'away' : 'sit', t: 0, wait: k ? 5 : 0, sitFor: 9, ang: k ? 2.4 : -0.9, act: 1.2, hop: null, dip: 0, from: new V3(), to: new V3() };
    });
    const rimAt = (a, out) => out.set(Math.cos(a) * (R - 0.01), Y + 0.07, Math.sin(a) * (R - 0.01));
    let splT = 0;
    const doSplash = (p) => { splash.position.set(p.x * 0.85, Y + 0.04, p.z * 0.85); splash.visible = true; splT = 0; };
    const place = (B) => { rimAt(B.ang, B.g.position); B.g.rotation.y = Math.atan2(-Math.cos(B.ang), -Math.sin(B.ang)) + B.face; }; // facing the water (face: a little turn)
    birds.forEach((B) => { B.face = 0; if (B.st === 'sit') place(B); else B.g.visible = false; });
    g.userData.birds = birds; // (tests: where each bird is)
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      const kick = o.userData.kick; o.userData.kick = 0;
      if (kick) doSplash(_bb.set(0, 0, 0));
      for (const B of birds) {
        B.t += dt;
        if (B.st === 'away') {
          B.g.visible = false;
          if ((B.wait -= dt) > 0 || night > 0.3) continue;
          B.ang = Math.random() * Math.PI * 2; B.face = 0;
          if (birds.some((o2) => o2 !== B && o2.st !== 'away' && Math.abs(Math.atan2(Math.sin(o2.ang - B.ang), Math.cos(o2.ang - B.ang))) < 1)) B.ang += Math.PI; // (not on top of the other one)
          const d = Math.random() * Math.PI * 2;
          rimAt(B.ang, B.to); B.from.set(B.to.x + Math.cos(d) * 2.6, B.to.y + 1.8, B.to.z + Math.sin(d) * 2.6);
          B.st = 'in'; B.t = 0; B.g.visible = true;
        }
        if (B.st === 'in' || B.st === 'out') { // flying: an arc, wings a blur
          const k = Math.min(1, B.t / 1.1), e = B.st === 'in' ? 1 - (1 - k) * (1 - k) : k * k;
          B.g.position.lerpVectors(B.from, B.to, e); B.g.position.y += Math.sin(k * Math.PI) * 0.3;
          B.g.rotation.y = Math.atan2(B.to.x - B.from.x, B.to.z - B.from.z);
          for (const w of B.wings) w.rotation.z = w.userData.s * (0.2 + 0.9 * Math.abs(Math.sin(B.t * 38)));
          if (k >= 1) {
            if (B.st === 'in') { B.st = 'sit'; B.t = 0; B.sitFor = 7 + Math.random() * 9; B.act = 0.6; place(B); o.userData.sfx = 'tweet'; }
            else { B.st = 'away'; B.wait = 9 + Math.random() * 16; }
          }
          continue;
        }
        // sitting on the rim: a hop along it, a dip in the water (splash!), a look round
        const leave = kick || night > 0.3 || B.t > B.sitFor;
        if (leave) {
          B.from.copy(B.g.position); const d = Math.random() * Math.PI * 2;
          B.to.set(B.from.x + Math.cos(d) * 2.8, B.from.y + 1.9, B.from.z + Math.sin(d) * 2.8);
          B.st = 'out'; B.t = 0; B.hop = null;
          continue;
        }
        B.act -= dt; B.dip = Math.max(0, B.dip - dt);
        if (B.act < 0 && !B.hop) {
          B.act = 1 + Math.random() * 1.6;
          const r = Math.random();
          if (r < 0.4) B.hop = { a0: B.ang, a1: B.ang + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.4), t: 0 };
          else if (r < 0.75) { B.dip = 0.5; doSplash(B.g.position); }
          else B.face = (Math.random() - 0.5) * 2.2;
        }
        if (B.hop) {
          B.hop.t += dt;
          const k = Math.min(1, B.hop.t / 0.28);
          B.ang = B.hop.a0 + (B.hop.a1 - B.hop.a0) * k;
          place(B); B.g.position.y += Math.sin(k * Math.PI) * 0.07;
          if (k >= 1) B.hop = null;
        } else place(B);
        const dip = Math.sin(Math.PI * Math.min(1, (0.5 - B.dip) / 0.5)) * (B.dip > 0 ? 1 : 0);
        B.g.rotation.x = 0.7 * dip; // head down into the water…
        for (const w of B.wings) w.rotation.z = w.userData.s * (dip > 0.3 ? 0.6 * Math.abs(Math.sin(B.t * 30)) : 0); // …and a flutter of the wings
      }
      if (splash.visible) {
        splT += dt;
        const k = splT / 0.5;
        splash.scale.setScalar(0.6 + k * 1.2); splash.position.y = Y + 0.04 + Math.sin(Math.min(1, k) * Math.PI) * 0.12;
        if (k >= 1) splash.visible = false;
      }
    };
    g.userData.poke = 'birds';
    g.userData.pickY = 0.45;
    return g;
  },

  /** A small windmill: a striped tower with a red cap and four coloured sails that turn slowly (faster under a rain cloud). A tap spins them fast. */
  windmill() {
    const g = new THREE.Group();
    const wall = col(0xf6f1e6), wallD = col(0xe6dcc8), roof = col(0xe8423f), roofD = col(0xc23532), stone = col(0x8b8f96), stoneL = col(0xaab0b8), door = col(0x3f7fe0), doorD = col(0x2f5fb0), win = col(0xffd96a), wood = col(0x7a4f2c), white = col(0xffffff);
    const HY = 1.2, HZ = 0.43; // the hub
    soup(g, (b) => {
      mound(b, [[0.52, 0], [0.5, 0.07], [0.43, 0.1], [0.35, 1.12], [0.33, 1.16]], 8, (i, j) => (i < 2 ? (j % 2 ? stone : stoneL) : j % 2 ? wall : wallD));
      mound(b, [[0.43, 1.1], [0.39, 1.22], [0.25, 1.42], [0.03, 1.62]], 8, (i, j) => (j % 2 ? roof : roofD), () => 0, 1, [0, 0, 0]); // the cap
      b.add(BOX, M4([0, 0.27, 0.42], [0.24, 0.38, 0.05]), (v) => (v.x > 0.3 ? doorD : door)); // a blue door with a round top
      b.add(new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, -Math.PI / 2, Math.PI), M4([0, 0.46, 0.42], [0.12, 0.05, 0.12], [Math.PI / 2, 0, 0]), () => door);
      b.add(BOX, M4([0, 0.78, 0.38], [0.17, 0.17, 0.04]), () => win); // a little window with its cross
      b.add(BOX, M4([0, 0.78, 0.402], [0.025, 0.17, 0.01]), () => white);
      b.add(BOX, M4([0, 0.78, 0.402], [0.17, 0.025, 0.01]), () => white);
      stick(b, new V3(0, HY, 0.2), new V3(0, HY, HZ + 0.05), 0.05, wood); // the axle
      for (const [x, z, c] of [[0.34, 0.36, 0xff6f91], [-0.38, 0.32, 0xffd23f]]) { b.add(ICO, M4([x, 0.08, z], [0.16, 0.09, 0.11]), (v) => mixc(col(0x2f7a35), col(0x6fc24e), v.y + 0.5)); for (let k = 0; k < 3; k++) b.add(ICO0, M4([x - 0.07 + k * 0.07, 0.17, z + 0.03 * (k % 2)], [0.035, 0.03, 0.035]), () => col(c)); } // two flower bushes by the door
    });
    const sails = new THREE.Group(); sails.name = 'sails';
    sails.position.set(0, HY, HZ + 0.06);
    g.add(sails);
    soup(sails, (b) => {
      const cols = [0xf0362a, 0xffc21a, 0x1f7fff, 0x26b84a];
      cols.forEach((c, k) => {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4, d = new V3(Math.cos(a), Math.sin(a), 0), n = new V3(-Math.sin(a), Math.cos(a), 0), C = col(c), CL = mixc(C, col(0xffffff), 0.12);
        const p = (r, w) => d.clone().multiplyScalar(r).addScaledVector(n, w);
        stick(b, p(0.04, 0), p(0.94, 0), 0.025, wood);
        b.quad(p(0.2, 0.03), p(0.92, 0.03), p(0.92, 0.27), p(0.2, 0.27), CL, C, C, CL);
        for (const r of [0.45, 0.7]) stick(b, p(r, 0.03), p(r, 0.27), 0.012, white);
        stick(b, p(0.2, 0.27), p(0.92, 0.27), 0.012, white);
      });
      b.add(ICO, M4([0, 0, 0.03], [0.09, 0.09, 0.07]), () => roof);
    });
    let boost = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0, wind = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; boost = Math.max(boost, 11); }
      boost *= Math.exp(-dt * 0.7);
      sails.rotation.z -= dt * (0.7 + 2.6 * wind + boost);
    };
    g.userData.poke = 'windmill';
    g.userData.pickY = 1.0;
    return g;
  },

  /**
   * A little striped camping tent with its flaps tied half open. A tap throws them open (and a giggle comes out); a baby
   * dinosaur now and then crawls in, peeks out and comes out again (dino/favourites.js VISITS). The door is dark inside,
   * so what is in the tent is hidden.
   */
  tent() {
    const g = new THREE.Group();
    const { w: W, h: H, d: D } = TENT;
    const s1 = col(0xff6b4a), s2 = col(0xfff2d8), backC = col(0xf0b23a), dark = col(0x2c2530), peg = col(0x7a4f2c), rope = col(0xf3d891), mat = col(0x5f9f4a), pole = col(0xffffff), flagC = col(0xffd23f);
    soup(g, (b) => {
      const N = 7;
      for (const s of [-1, 1]) for (let k = 0; k < N; k++) { // the two sides, striped from the ridge to the grass
        const z0 = -D + (2 * D * k) / N, z1 = -D + (2 * D * (k + 1)) / N, c = k % 2 ? s2 : s1;
        b.quad(new V3(0, H, z0), new V3(0, H, z1), new V3(s * W, 0, z1), new V3(s * W, 0, z0), c, c, c, c);
      }
      b.tri(new V3(-W, 0, -D), new V3(W, 0, -D), new V3(0, H, -D), backC);
      b.tri(new V3(-W * 0.97, 0.005, D - 0.04), new V3(W * 0.97, 0.005, D - 0.04), new V3(0, H * 0.97, D - 0.04), dark); // inside: dark
      b.quad(new V3(-W - 0.05, 0.01, D + 0.42), new V3(W + 0.05, 0.01, D + 0.42), new V3(W + 0.05, 0.01, -D - 0.05), new V3(-W - 0.05, 0.01, -D - 0.05), mat); // a ground sheet with a porch
      stick(b, new V3(0, H - 0.02, -D - 0.02), new V3(0, H - 0.02, D + 0.02), 0.03, pole); // the ridge pole
      for (const z of [-1, 1]) {
        stick(b, new V3(0, H, z * D), new V3(0, 0, z * (D + 0.55)), 0.012, rope); // guy ropes to a peg
        b.add(ICO0, M4([0, 0.04, z * (D + 0.55)], [0.035, 0.07, 0.035]), () => peg);
        for (const s of [-1, 1]) b.add(ICO0, M4([s * (W + 0.06), 0.03, z * (D - 0.05)], [0.03, 0.05, 0.03]), () => peg);
      }
      stick(b, new V3(0, H, D + 0.02), new V3(0, H + 0.42, D + 0.02), 0.014, pole); // a flagpole
    });
    const flag = new THREE.Group(); flag.position.set(0, H + 0.4, D + 0.02); g.add(flag);
    soup(flag, (b) => { b.tri(new V3(0, 0, 0), new V3(0, -0.16, 0), new V3(0, -0.08, -0.26), flagC); });
    // the two flaps, each hinged on its edge of the door (pivot at the bottom corner)
    const len = Math.hypot(W, H), flaps = [-1, 1].map((s) => {
      const f = new THREE.Group(); f.position.set(s * W, 0, D + 0.005); g.add(f);
      soup(f, (b) => {
        b.tri(new V3(0, 0, 0), new V3(-s * W, H, 0), new V3(-s * W, 0, 0), s1, s1, s2);
        stick(b, new V3(0, 0.002, 0.004), new V3(-s * W, H, 0.004), 0.015, s2); // its hem
      });
      return { f, s, axis: new V3(-s * W / len, H / len, 0) };
    });
    let ang = 0.8, openT = 0;
    for (const F of flaps) F.f.quaternion.setFromAxisAngle(F.axis, F.s * ang); // (open from the start: the pocket picture and the gift show the door)
    g.userData.open = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; openT = 2.2; }
      openT -= dt;
      const want = openT > 0 || o.userData.open ? 1.75 : 0.8 + 0.07 * Math.sin(t * 1.7); // (wide open: they stand out to the front, the door all dark)
      ang += (want - ang) * Math.min(1, dt * (want > ang ? 7 : 2.2));
      for (const F of flaps) F.f.quaternion.setFromAxisAngle(F.axis, F.s * ang); // (outwards: the left one the other way round)
      flag.rotation.y = 0.35 * Math.sin(t * 3.1) + 0.15 * Math.sin(t * 7.3);
    };
    g.userData.poke = 'tent';
    g.userData.pickY = 0.5;
    return g;
  },

  /**
   * The perch (#110): a craggy rock column in layers, with a flat ledge on top and a bleached dead branch sticking out.
   * A Pteranodon now and then flies in and sits on the ledge (world/visitors.js): pterosaurs were cliff dwellers, so a
   * rock, not a tree. Put out with a tap it stands just inside the fence near the back (`add`), where the visitor on
   * top is in the picture on every screen; it can be dragged anywhere like any decoration.
   */
  perch() {
    const g = new THREE.Group();
    const T = PERCH_TOP, lo = col(0x8f8478), hi = col(0xbdb2a2), band = col(0xe0cfae), top = col(0xd2c6b2), moss = col(0x79a84e), wood = col(0xd8cbb4), woodD = col(0xa99a84), peb = col(0x8c857c);
    soup(g, (b) => {
      // a craggy column in layers (pale bands of sandstone between grey rock), worn in at the middle, a ledge on top
      const rings = [[0.62, 0], [0.56, 0.12], [0.47, 0.28], [0.44, 0.4], [0.37, 0.56], [0.4, 0.66], [0.33, 0.8], [0.35, 0.92], [0.38, T - 0.22], [0.46, T - 0.1], [0.47, T - 0.04], [0.42, T]];
      mound(b, rings, 9, (i, j) => (i >= rings.length - 1 ? top : i === 3 || i === 5 || i === 8 ? band : mixc(lo, hi, i / 11 + ((j * 5) % 3) * 0.08)), (a, i) => (i >= rings.length - 2 ? 0.04 * Math.sin(a * 2) : 0.11 * Math.sin(a * 3 + i * 1.7) + 0.06 * Math.sin(a * 5 + 2 * i)));
      mound(b, [[0.34, 0], [0.3, 0.16], [0.18, 0.3]], 7, (i, j) => mixc(lo, hi, i / 3 + (j % 2) * 0.08), (a) => 0.1 * Math.sin(a * 3), 0.9, [0.5, 0, 0.32]); // a fallen chunk at its foot
      // a dead branch wedged in a crack, bleached grey, forking up (it reads as a perch from afar)
      const root = new V3(-0.3, T - 0.32, 0.05), elbow = new V3(-0.62, T - 0.12, 0.1), tip = new V3(-0.8, T + 0.22, 0.06);
      stick(b, root, elbow, 0.045, woodD, wood); stick(b, elbow, tip, 0.032, wood);
      stick(b, elbow.clone().lerp(tip, 0.3), new V3(-0.9, T - 0.02, 0.18), 0.022, wood);
      b.add(ICO, M4([0.12, T + 0.005, -0.18], [0.2, 0.03, 0.13], [0, 0.5, 0]), () => moss); // a cushion of moss on the ledge
      for (const [x, z, r] of [[-0.55, 0.3, 0.08], [0.7, -0.1, 0.06], [-0.2, -0.6, 0.07], [0.15, 0.62, 0.05]]) b.add(ICO0, M4([x, 0.04, z], [r, r * 0.6, r], [0, x * 4, 0]), () => peb);
      for (const [x, z] of [[-0.48, -0.2], [0.42, 0.42], [-0.1, 0.55]]) b.add(ICO, M4([x, 0.04, z], [0.12, 0.07, 0.09]), () => moss);
    });
    g.userData.poke = 'perch';
    g.userData.pickY = 0.8;
    return g;
  },

  // ---- the gift ladder, third block (#106) ----

  /**
   * Three tall sunflowers in a little heap of earth. Their big heads turn to watch the nearest dinosaur go by (slowly,
   * as flowers do, never right round: Decor.update tells them who is near), sway a little when nobody is, and hang their heads asleep at
   * night. A tap: they all nod "hello" with a wiggle.
   */
  sunflowers() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.15); g.add(w); // (built at 1, shown a little bigger)
    const stemC = col(0x3f9a3a), stemL = col(0x7ccc52), leaf = col(0x4fae3f), leafD = col(0x2f7f30), soil = col(0x7a5232), soilL = col(0x9a6a40);
    const petal = col(0xffd21f), petalD = col(0xffa81f), seed = col(0x5a3418), seedL = col(0x8a5426), back = col(0x4f9a3a);
    soup(w, (b) => { mound(b, [[0.42, 0], [0.38, 0.06], [0.2, 0.11]], 10, (i, j) => (j % 2 ? soil : soilL), (a, i) => 0.06 * Math.sin(a * 3 + i)); });
    const DISC = new THREE.CylinderGeometry(1, 1, 1, 18, 1);
    const heads = [[-0.2, 0.06, 1.2, 0.3], [0.2, -0.1, 1.5, 0.34], [0.03, 0.2, 0.92, 0.27]].map(([x, z, h, r], k) => {
      soup(w, (b) => {
        stick(b, new V3(x, 0.05, z), new V3(x * 1.08, h, z), 0.04, stemC, stemL);
        for (const [f, s] of [[0.38, 1], [0.6, -1]]) { // two broad leaves
          const y = h * f, a = s * 0.9 + k;
          b.add(ICO, M4([x + Math.cos(a) * 0.16, y, z + Math.sin(a) * 0.16], [0.17, 0.025, 0.09], [0, -a, -s * 0.5]), (v) => (v.y > 0 ? leaf : leafD));
        }
      });
      const yaw = new THREE.Group(); yaw.position.set(x * 1.08, h, z); w.add(yaw);
      const nod = new THREE.Group(); nod.rotation.order = 'YXZ'; yaw.add(nod);
      soup(nod, (b) => { // the head looks along +z: a brown seed disc in a ring of yellow petals, green at the back
        b.add(DISC, M4([0, 0, 0.04], [r * 0.46, 0.07, r * 0.46], [Math.PI / 2, 0, 0]), (v) => (v.y > 0.4 && Math.hypot(v.x, v.z) < 0.8 ? ((Math.round(v.x * 5) + Math.round(v.z * 5)) % 2 ? seed : seedL) : seed));
        b.add(DISC, M4([0, 0, -0.02], [r * 0.55, 0.05, r * 0.55], [Math.PI / 2, 0, 0]), () => back);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          b.add(ICO, M4([Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 0.02 - (i % 2) * 0.012], [r * 0.36, r * 0.15, 0.025], [0, 0, a]), () => (i % 2 ? petalD : petal));
        }
      });
      return { yaw, nod, y: 0, p: 0, ph: k * 1.7, x: x * 1.08, z, h };
    });
    let wig = 0;
    const loc = new V3();
    g.userData.watch = true; // (Decor.update: o.userData.near is the nearest dinosaur's head, or null)
    g.userData.heads = heads; // (tests)
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; wig = 1.6; }
      wig = Math.max(0, wig - dt);
      const near = night < 0.5 ? o.userData.near : null;
      if (near) { loc.copy(near); w.worldToLocal(loc); }
      for (const H of heads) {
        let wy = 0.18 * Math.sin(t * 0.35 + H.ph), wp = -0.1;
        if (near) { wy = Math.max(-1.25, Math.min(1.25, Math.atan2(loc.x - H.x, loc.z - H.z))); wp = -Math.atan2(loc.y - H.h, Math.hypot(loc.x - H.x, loc.z - H.z)) * 0.6; } // (never quite round: their faces stay in sight)
        wp = Math.max(-0.5, Math.min(0.6, wp));
        if (night > 0.5) wp = 1.0; // asleep: heads down
        let d = wy - H.y; d = Math.atan2(Math.sin(d), Math.cos(d)); // (the short way round)
        H.y += d * Math.min(1, dt * 1.6);
        H.p += (wp - H.p) * Math.min(1, dt * 1.2);
        const w = wig > 0 ? Math.sin((1.6 - wig) * 9 + H.ph) * Math.min(1, wig) : 0;
        H.yaw.rotation.y = H.y + 0.25 * w;
        H.nod.rotation.x = H.p + 0.35 * Math.abs(w) + 0.04 * Math.sin(t * 1.3 + H.ph);
      }
    };
    g.userData.poke = 'sunflowers';
    g.userData.pickY = 1.0;
    return g;
  },

  /**
   * A round pool with a ring of blue and white tiles, and in it a little stone long-neck on a rock that spouts an arc of
   * water from its mouth. A tap: a big high spout with a splash.
   */
  fountain() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.25); g.add(w);
    const stone = col(0xd9d2c2), stoneD = col(0xb3ab98), tile = col(0x3f9fe8), tileW = col(0xffffff), water = col(0x7fd3f2), deep = col(0x3c9fd6);
    const statue = col(0x6cc4a6), statueD = col(0x4f9e86), eye = col(0x24323a), rock = col(0x9a948a);
    const RO = 0.74, RI = 0.6, WY = 0.2;
    soup(w, (b) => {
      mound(b, [[RO, 0], [RO + 0.02, 0.2], [RO - 0.01, 0.27], [RI + 0.02, 0.28], [RI, 0.15]], 24, (i, j) => (i === 0 ? (j % 2 ? tile : tileW) : i < 3 ? stone : stoneD));
      mound(b, [[0.22, 0.1], [0.24, 0.24], [0.17, 0.36], [0.12, 0.4]], 8, (i, j) => (j % 2 ? rock : stoneD), (a, i) => 0.08 * Math.sin(a * 3 + i), 1, [0, 0, -0.2]); // the rock it stands on
      // the little long-neck, facing the front
      const Y = 0.52, Z = -0.22;
      b.add(ICO, M4([0, Y, Z], [0.15, 0.14, 0.24]), (v) => (v.y > 0.2 ? statue : statueD));
      for (const [x, z] of [[-0.08, 0.12], [0.08, 0.12], [-0.08, -0.12], [0.08, -0.12]]) stick(b, new V3(x, Y - 0.05, Z + z), new V3(x, 0.37, Z + z * 1.1), 0.045, statueD, statue);
      stick(b, new V3(0, Y + 0.05, Z + 0.15), new V3(0, 0.98, Z + 0.36), 0.06, statue); // the neck
      stick(b, new V3(0, Y, Z - 0.2), new V3(0, 0.42, Z - 0.48), 0.05, statue, statueD); // the tail
      b.add(ICO, M4([0, 0.42, Z - 0.5], [0.04, 0.04, 0.05]), () => statueD);
      b.add(ICO, M4([0, 1.0, Z + 0.42], [0.075, 0.07, 0.115]), (v) => (v.y > 0 ? statue : statueD)); // the head
      for (const s of [-1, 1]) b.add(ICO0, M4([s * 0.06, 1.03, Z + 0.45], [0.02, 0.022, 0.02]), () => eye);
    });
    soup(w, (b) => { // the water
      for (let k = 0; k < 24; k++) { const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2, r = RI + 0.01; b.tri(new V3(0, WY, 0), new V3(Math.cos(a1) * r, WY, Math.sin(a1) * r), new V3(Math.cos(a0) * r, WY, Math.sin(a0) * r), deep, water, water); }
    }, wetMat).castShadow = false;
    // the spout: drops along an arc from the mouth into the pool
    const mouth = new V3(0, 0.97, -0.22 + 0.53), land = new V3(0, WY, 0.34);
    const dropGeo = new THREE.SphereGeometry(1, 8, 6), dropMat = M(0xbfeaff, { roughness: 0.15, emissive: 0x2a6f90, emissiveIntensity: 0.35 });
    const N = 16, drops = Array.from({ length: N }, () => { const m = new THREE.Mesh(dropGeo, dropMat); m.castShadow = false; w.add(m); return m; });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 4, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }));
    ring.rotation.x = Math.PI / 2; w.add(ring);
    let boost = 0, flow = 0;
    const at = (u, H, out = new V3()) => out.set(0, mouth.y + (land.y - mouth.y) * u + H * 4 * u * (1 - u), mouth.z + (land.z + boost * 0.12 - mouth.z) * u);
    const place = (t) => {
      const H = 0.12 + 0.5 * boost;
      drops.forEach((m, k) => { const u = (flow + k / N) % 1; at(u, H, m.position); m.scale.set(0.035, 0.045, 0.06).multiplyScalar(1 + boost * 0.4); });
      const k = (t * 1.4) % 1; ring.position.set(0, WY + 0.01, land.z + boost * 0.12); ring.scale.setScalar(0.05 + k * 0.16 * (1 + boost)); ring.material.opacity = 0.7 * (1 - k);
    };
    place(0);
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; boost = 1; }
      boost = Math.max(0, boost - dt * 0.4);
      flow = (flow + dt * (0.9 + 1.2 * boost)) % 1;
      place(t);
    };
    g.userData.spout = () => boost; // (tests)
    g.userData.dispose = () => { ring.material.dispose(); ring.geometry.dispose(); dropGeo.dispose(); };
    g.userData.poke = 'fountain';
    g.userData.pickY = 0.5;
    return g;
  },

  /**
   * A little toy train that goes round and round a track about a grassy hill: a red engine that puffs, a yellow wagon with
   * balls and a green one with a big spotted egg. A dinosaur coming by gets a "toot toot" (now and then); a tap: toot toot
   * and a quick lap. At night it stops and rests.
   */
  train() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.2); g.add(w);
    const R = 0.74;
    const grass = col(0x6fbf4a), grassD = col(0x4f9a3a), ballast = col(0xb9ab94), ballastD = col(0x9a8e7a), sleeper = col(0x8a5a34), rail = col(0x8a95a3), railL = col(0xd0d8e0);
    soup(w, (b) => {
      for (let k = 0; k < 40; k++) { // the bed of the track
        const a0 = (k / 40) * Math.PI * 2, a1 = ((k + 1) / 40) * Math.PI * 2, r0 = R - 0.15, r1 = R + 0.15, c = k % 2 ? ballast : ballastD;
        b.quad(new V3(Math.cos(a0) * r0, 0.02, Math.sin(a0) * r0), new V3(Math.cos(a0) * r1, 0.02, Math.sin(a0) * r1), new V3(Math.cos(a1) * r1, 0.02, Math.sin(a1) * r1), new V3(Math.cos(a1) * r0, 0.02, Math.sin(a1) * r0), c);
      }
      for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2; b.add(BOX, M4([Math.cos(a) * R, 0.035, Math.sin(a) * R], [0.3, 0.03, 0.06], [0, -a, 0]), () => sleeper); }
      for (const r of [R - 0.08, R + 0.08]) b.add(new THREE.TorusGeometry(r, 0.016, 4, 48), M4([0, 0.06, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), (v) => (v.z < 0 ? railL : rail));
      mound(b, [[0.52, 0], [0.46, 0.1], [0.32, 0.22], [0.14, 0.29]], 14, (i, j) => (j % 2 ? grass : grassD), (a, i) => 0.05 * Math.sin(a * 4 + i)); // the hill in the middle
      for (const [x, z, c] of [[0.12, 0.1, 0xff6f91], [-0.18, -0.05, 0xffd23f], [0.05, -0.22, 0xffffff]]) for (let k = 0; k < 3; k++) b.add(ICO0, M4([x + (k - 1) * 0.05, 0.27 - Math.hypot(x, z) * 0.25, z + (k % 2) * 0.04], [0.035, 0.03, 0.035]), () => col(c));
    });
    // the cars, each built along +z (its front) and put on the track by the tick
    const red = col(0xe8303c), redD = col(0xb8262f), blue = col(0x2f6fe0), yellow = col(0xffd21f), green = col(0x3fbf5a), black = col(0x2a2d36), gold = col(0xffc21f), dark = col(0x3a4458);
    const wheels = [];
    const car = (len, body) => {
      const c = new THREE.Group(); w.add(c);
      soup(c, (b) => { b.add(BOX, M4([0, 0.1, 0], [0.24, 0.05, len]), () => dark); body(b); });
      for (const z of [-len * 0.3, len * 0.3]) for (const s of [-1, 1]) {
        const wh = new THREE.Group(); wh.position.set(s * 0.13, 0.08, z); c.add(wh); wheels.push(wh);
        soup(wh, (b) => { b.add(new THREE.CylinderGeometry(1, 1, 1, 10), M4([0, 0, 0], [0.065, 0.04, 0.065], [0, 0, Math.PI / 2]), (v) => (Math.abs(v.y) > 0.4 && Math.hypot(v.x, v.z) < 0.45 ? red : black)); b.add(BOX, M4([0, 0, 0], [0.042, 0.1, 0.02]), () => gold); });
      }
      return c;
    };
    const engine = car(0.5, (b) => {
      b.add(new THREE.CylinderGeometry(1, 1, 1, 14), M4([0, 0.24, 0.07], [0.11, 0.32, 0.11], [Math.PI / 2, 0, 0]), (v) => (Math.abs(v.y) > 0.3 && Math.abs(v.y) < 0.38 ? gold : red)); // the boiler, with gold bands
      b.add(new THREE.CylinderGeometry(1, 1, 1, 14), M4([0, 0.24, 0.235], [0.105, 0.02, 0.105], [Math.PI / 2, 0, 0]), () => black); // its round front
      b.add(new THREE.CylinderGeometry(1, 0.7, 1, 10), M4([0, 0.39, 0.16], [0.055, 0.16, 0.055]), () => black); // the chimney
      b.add(ICO, M4([0, 0.36, 0.0], [0.045, 0.04, 0.045]), () => gold); // a dome
      b.add(BOX, M4([0, 0.27, -0.15], [0.26, 0.24, 0.17]), (v) => (v.y > 0.1 && Math.abs(v.z) < 0.3 && Math.abs(v.x) > 0.45 ? col(0xbfe6ff) : blue)); // the cab with its windows
      b.add(BOX, M4([0, 0.405, -0.15], [0.3, 0.035, 0.23]), () => yellow); // its roof
      b.add(new THREE.ConeGeometry(1, 1, 4), M4([0, 0.1, 0.29], [0.13, 0.1, 0.09], [-Math.PI / 2, Math.PI / 4, 0]), () => yellow); // the cow-catcher
      b.add(ICO, M4([0, 0.3, 0.245], [0.03, 0.03, 0.02]), () => col(0xfff2a0)); // a lamp
    });
    const wagon1 = car(0.34, (b) => {
      b.add(BOX, M4([0, 0.19, 0], [0.25, 0.13, 0.32]), (v) => (v.y > 0.45 ? col(0xffe27a) : yellow));
      [[0xe8303c, -0.06, 0.07], [0x2f9bff, 0.06, 0], [0xff6fb0, -0.04, -0.08]].forEach(([c, x, z]) => b.add(ICO, M4([x, 0.29, z], [0.065, 0.065, 0.065]), () => col(c)));
    });
    const wagon2 = car(0.34, (b) => {
      b.add(BOX, M4([0, 0.17, 0], [0.25, 0.09, 0.32]), (v) => (v.y > 0.45 ? col(0x7fe08a) : green));
      b.add(ICO, M4([0, 0.3, 0], [0.1, 0.13, 0.1]), (v) => ((Math.round(v.x * 3) + Math.round(v.y * 3) + Math.round(v.z * 3)) % 3 === 0 ? col(0x6fb0ff) : col(0xfff6e0))); // a big spotted egg
    });
    const cars = [[engine, 0], [wagon1, 0.62], [wagon2, 1.1]];
    const smoke = puffer(w, 7), chim = new V3();
    let ang = 0.6, speed = 0.45, boost = 0, puffT = 0, tootCool = 4;
    const lay = () => { for (const [c, off] of cars) { const a = ang - off; c.position.set(Math.cos(a) * R, 0.02, Math.sin(a) * R); c.rotation.y = -a; } };
    lay();
    g.userData.watch = true;
    g.userData.toots = 0; g.userData.laps = () => ang / (Math.PI * 2); // (tests)
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      tootCool -= dt;
      const toot = () => { o.userData.sfx = 'toot'; o.userData.toots++; tootCool = 14; for (let k = 0; k < 3; k++) smoke.puff(chim, 0.16 + k * 0.04, 0xffffff, 0.5 + k * 0.1, 1.5); };
      if (o.userData.kick) { o.userData.kick = 0; boost = 1; toot(); tootCool = 6; }
      boost = Math.max(0, boost - dt * 0.3);
      const want = night > 0.5 ? 0 : 0.45 + 1.4 * boost;
      speed += (want - speed) * Math.min(1, dt * 1.2);
      ang += speed * dt;
      lay();
      for (const wh of wheels) wh.rotation.x += (speed * R / 0.065) * dt;
      engine.localToWorld(chim.set(0, 0.48, 0.16)); w.worldToLocal(chim);
      if (speed > 0.15 && (puffT -= dt) < 0) { puffT = 0.9 / (0.6 + speed); smoke.puff(chim, 0.13, 0xffffff, 0.45, 1.3); }
      const near = o.userData.near;
      if (near && night < 0.5 && tootCool < 0 && o.userData.nearD < R * 1.2 + 1.2) toot(); // somebody is coming by: "toot toot!"
      smoke.tick(dt);
    };
    g.userData.dispose = () => smoke.dispose();
    g.userData.poke = 'train';
    g.userData.pickY = 0.25;
    g.userData.low = true; // (it is flat: the pocket picture shows it from above)
    return g;
  },

  /**
   * A small round volcano with grass round its foot and a warm orange glow in its crater (brighter at night). Now and
   * then it puffs a little white cloud; a tap: "pfft!" and a bigger puff with a few warm sparks. Never anything more.
   */
  minivolcano() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.25); g.add(w);
    const grass = col(0x5fb04a), grassD = col(0x3f8f3a), rockA = col(0x8a4e36), rockB = col(0xa8603e), rockD = col(0x6e3c2c), peb = col(0x8f8a80);
    soup(w, (b) => {
      mound(b, [[0.66, 0], [0.62, 0.07], [0.5, 0.2], [0.38, 0.42], [0.26, 0.64], [0.2, 0.72], [0.15, 0.7], [0.12, 0.62]], 16,
        (i, j) => (i < 2 ? (j % 2 ? grass : grassD) : i > 5 ? rockD : (i + j) % 3 ? rockA : rockB), (a, i) => (i > 0 && i < 6 ? 0.06 * Math.sin(a * 3 + i * 1.3) : 0));
      for (const [x, z, r] of [[0.6, 0.32, 0.09], [-0.55, 0.4, 0.07], [0.2, 0.66, 0.06], [-0.4, -0.5, 0.08]]) b.add(ICO0, M4([x, 0.04, z], [r, r * 0.6, r]), () => peb);
      for (const [x, z, c] of [[0.5, 0.5, 0xffd23f], [-0.62, 0.15, 0xff6f91], [0.1, 0.72, 0xffffff]]) for (let k = 0; k < 3; k++) b.add(ICO0, M4([x + (k - 1) * 0.06, 0.06, z + (k % 2) * 0.05], [0.04, 0.035, 0.04]), () => col(c));
    });
    const mat = glowMat(); // the warm glow: the crater and two little lava streaks
    const lava = col(0xff7a1f), lavaL = col(0xffc23a);
    soup(w, (b) => {
      b.add(new THREE.CylinderGeometry(1, 1, 1, 14), M4([0, 0.635, 0], [0.13, 0.02, 0.13]), (v) => (Math.hypot(v.x, v.z) < 0.5 ? lavaL : lava));
      for (const a of [0.5, 2.4]) b.add(ICO, M4([Math.cos(a) * 0.24, 0.6, Math.sin(a) * 0.24], [0.045, 0.12, 0.03], [0, -a + Math.PI / 2, -0.55]), () => lava);
    }, mat).castShadow = false;
    const smoke = puffer(w, 8), top = new V3(0, 0.75, 0);
    let next = 2.5, flare = 0;
    g.userData.puffs = 0; // (tests)
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; flare = 1; o.userData.puffs++; for (let k = 0; k < 5; k++) smoke.puff(top, 0.26 + k * 0.05, [0xffffff, 0xfff0e0, 0xffe0f0][k % 3], 0.7 + k * 0.12, 1.9); }
      if ((next -= dt) < 0) { next = 5 + Math.random() * 4; o.userData.puffs++; for (let k = 0; k < 2; k++) smoke.puff(top, 0.2 + k * 0.05, 0xf4f4f4, 0.55 + k * 0.1, 1.7); }
      flare = Math.max(0, flare - dt * 0.8);
      mat.emissiveIntensity = 0.55 + 0.15 * Math.sin(t * 2.1) + 0.9 * night + 0.8 * flare;
      smoke.tick(dt);
    };
    g.userData.dispose = () => { mat.dispose(); smoke.dispose(); };
    g.userData.poke = 'volcano';
    g.userData.pickY = 0.45;
    return g;
  },

  // ---- the longer ladder (December 2026) ----

  /**
   * A toy rocket on a launch pad: white with a red nose and fins and a round blue window. A tap: whoosh, smoke puffs, up it
   * goes about two metres, a striped parachute pops open at the top and it floats back down, swaying, onto its pad.
   */
  rocket() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.3); g.add(w);
    const grey = col(0x9aa3ad), greyD = col(0x6f7882), yel = col(0xffd23f), white = col(0xf6f6f8), red = col(0xe8323c), blue = col(0x52b8ff), dark = col(0x3a3f48);
    soup(w, (b) => { // the pad: a round grey stand with yellow lights round its rim
      b.add(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 20), M4([0, 0.04, 0], [1, 1, 1]), (v) => (v.y > 0 ? grey : greyD));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; b.add(ICO, M4([Math.cos(a) * 0.38, 0.09, Math.sin(a) * 0.38], [0.04, 0.03, 0.04]), () => yel); }
    });
    const ship = new THREE.Group(); w.add(ship);
    soup(ship, (b) => {
      b.add(new THREE.CylinderGeometry(0.1, 0.13, 0.1, 14), M4([0, 0.13, 0], [1, 1, 1]), () => dark); // the nozzle
      b.add(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 18), M4([0, 0.49, 0], [1, 1, 1]), (v) => (v.y > 0.18 && v.y < 0.24 ? red : white));
      b.add(new THREE.ConeGeometry(0.17, 0.34, 18), M4([0, 0.97, 0], [1, 1, 1]), () => red);
      b.add(new THREE.CylinderGeometry(1, 1, 1, 16), M4([0, 0.55, 0.17], [0.085, 0.03, 0.085], [Math.PI / 2, 0, 0]), (v) => (v.y > 0.3 && Math.hypot(v.x, v.z) < 0.75 ? blue : grey)); // the window
      for (let i = 0; i < 3; i++) { // three fins
        const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
        b.add(BOX, M4([Math.cos(a) * 0.22, 0.27, Math.sin(a) * 0.22], [0.14, 0.26, 0.03], [0, -a, 0]).multiply(M4([0, 0, 0], [1, 1, 1], [0, 0, 0.35])), () => red);
      }
    });
    const chute = new THREE.Group(); chute.position.y = 1.55; chute.visible = false; ship.add(chute);
    soup(chute, (b) => { // a striped dome and four strings down to the nose
      const dome = new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
      const C = [red, white, yel, white];
      b.add(dome, M4([0, 0, 0], [1, 0.7, 1]), (v) => C[Math.floor(((Math.atan2(v.z, v.x) / (Math.PI * 2)) * 8 + 8.5)) % 4]);
      dome.dispose();
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; stick(b, new V3(Math.cos(a) * 0.48, 0.02, Math.sin(a) * 0.48), new V3(0, -0.42, 0), 0.008, white); }
    });
    const smoke = puffer(w, 12), base = new V3();
    let phase = 'rest', T = 0, y = 0, open = 0, trail = 0, sway = 0;
    g.userData.launches = 0; // (tests)
    g.userData.height = () => y;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) {
        o.userData.kick = 0;
        if (phase === 'rest') { phase = 'up'; T = 0; o.userData.launches++; for (let k = 0; k < 6; k++) smoke.puff(base.set((k % 3 - 1) * 0.15, 0.12, (k % 2 - 0.5) * 0.2), 0.3 + k * 0.04, k % 2 ? 0xffffff : 0xfff0d8, 0.25 + k * 0.05, 1.4); }
        else sway = 1; // (in the air: it wiggles under its parachute; the poke sparkles)
      }
      T += dt;
      if (phase === 'up') {
        const k = Math.min(1, T / 0.9);
        y = 2 * (1 - (1 - k) * (1 - k));
        if ((trail -= dt) < 0) { trail = 0.07; smoke.puff(base.set(0, y + 0.1, 0), 0.18, 0xffffff, -0.1, 0.9); }
        ship.rotation.z = 0.05 * Math.sin(T * 30);
        if (k >= 1) { phase = 'down'; T = 0; chute.visible = true; o.userData.sfx = 'pop'; }
      } else if (phase === 'down') {
        open = Math.min(1, open + dt * 4);
        y = Math.max(0, y - dt * (0.25 + 0.3 * open));
        sway *= Math.exp(-dt * 1.5);
        ship.rotation.z = (0.12 + 0.2 * sway) * Math.sin(T * 2.4);
        ship.rotation.x = 0.06 * Math.cos(T * 1.9);
        if (y <= 0) { phase = 'rest'; o.userData.sfx = 'bounce'; smoke.puff(base.set(0, 0.1, 0), 0.32, 0xf4f4f4, 0.2, 1.1); }
      } else {
        open = Math.max(0, open - dt * 5);
        ship.rotation.z *= Math.exp(-dt * 8); ship.rotation.x *= Math.exp(-dt * 8);
      }
      chute.visible = open > 0.01;
      chute.scale.set(0.2 + 0.8 * open, open, 0.2 + 0.8 * open);
      ship.position.y = y;
      smoke.tick(dt);
    };
    g.userData.dispose = () => smoke.dispose();
    g.userData.poke = 'rocket';
    g.userData.pickY = 0.5;
    return g;
  },

  /**
   * A playground slide: a ladder at the back, a little platform, a red chute down to the front (along +x). A baby or a kid
   * now and then climbs up and slides down (dino/favourites.js VISITS); a grown-up gives the ball on the platform a nudge
   * and it rolls down the chute. A tap: whoever is near comes (a little one rides, a grown-up nudges the ball); nobody
   * free: the ball rolls down by itself.
   */
  slide() {
    const g = new THREE.Group(), S = SLIDE;
    const red = col(0xf0443c), redD = col(0xc8302e), yel = col(0xffd23f), blue = col(0x3f8fe0), blueD = col(0x2f6fb8), white = col(0xffffff);
    soup(g, (b) => {
      const N = 14, W = S.w;
      for (let i = 0; i < N; i++) { // the chute: a trough with low sides
        const xa = S.x0 + ((S.x1 - S.x0) * i) / N, xb = S.x0 + ((S.x1 - S.x0) * (i + 1)) / N, ya = slideY(xa), yb = slideY(xb);
        b.quad(new V3(xa, ya, -W), new V3(xa, ya, W), new V3(xb, yb, W), new V3(xb, yb, -W), i % 2 ? red : col(0xff5a4e));
        for (const s of [-1, 1]) {
          b.quad(new V3(xa, ya, s * W), new V3(xb, yb, s * W), new V3(xb, yb + 0.12, s * W), new V3(xa, ya + 0.12, s * W), redD);
          stick(b, new V3(xa, ya + 0.12, s * W), new V3(xb, yb + 0.12, s * W), 0.022, yel);
        }
        b.quad(new V3(xa, ya - 0.03, W), new V3(xa, ya - 0.03, -W), new V3(xb, yb - 0.03, -W), new V3(xb, yb - 0.03, W), redD); // (its underside)
      }
      const P0 = S.ladder + 0.18, P1 = S.x0; // the platform
      b.add(BOX, M4([(P0 + P1) / 2, S.top - 0.03, 0], [P1 - P0 + 0.04, 0.06, W * 2 + 0.16]), (v) => (v.y > 0 ? yel : col(0xd9a92a)));
      for (const x of [P0, P1]) for (const z of [-1, 1]) stick(b, new V3(x, 0, z * (W + 0.06)), new V3(x, S.top + 0.32, z * (W + 0.06)), 0.035, blue, blueD); // posts, up past the platform for the rails
      for (const z of [-1, 1]) { stick(b, new V3(P0, S.top + 0.3, z * (W + 0.06)), new V3(P1, S.top + 0.3, z * (W + 0.06)), 0.025, blue); b.add(ICO, M4([P1, S.top + 0.33, z * (W + 0.06)], [0.05, 0.05, 0.05]), () => yel); }
      for (const z of [-1, 1]) stick(b, new V3(S.ladder - 0.22, 0, z * (W + 0.06)), new V3(P0, S.top, z * (W + 0.06)), 0.03, blue, blueD); // the ladder
      for (let k = 1; k <= 4; k++) { const u = k / 5, x = S.ladder - 0.22 + (P0 - S.ladder + 0.22) * u; stick(b, new V3(x, S.top * u, -(W + 0.06)), new V3(x, S.top * u, W + 0.06), 0.022, white); }
      for (const z of [-1, 1]) stick(b, new V3(S.x1 - 0.05, slideY(S.x1) - 0.02, z * W), new V3(S.x1 - 0.05, 0, z * W), 0.03, blue, blueD); // a foot at the bottom
    });
    // the ball: it waits on the platform; a nudge rolls it down the chute, off the end, a bounce, and it pops back up there
    const ball = new THREE.Group(); g.add(ball);
    const BR = 0.12;
    soup(ball, (b) => b.add(ICO, M4([0, 0, 0], [BR, BR, BR]), (v) => (v.y > 0.35 ? col(0x3fa0ff) : v.y < -0.35 ? col(0xffd23f) : col(0xff4f8a))), glossyMat);
    const rest = new V3(S.x0 - 0.18, S.top + BR, 0.08);
    let roll = -1, pop = 1, spin = 0;
    g.userData.rolls = 0; // (tests)
    g.userData.ball = ball;
    g.userData.rolling = () => roll >= 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.roll) { o.userData.roll = 0; if (roll < 0) { roll = 0; o.userData.rolls++; o.userData.sfx = 'whee'; } }
      if (roll >= 0) {
        roll += dt;
        const k1 = 0.25, k2 = k1 + 0.95, k3 = k2 + 0.55; // along the platform, down the chute, a bounce off the end
        if (roll < k1) ball.position.set(rest.x + (S.x0 - rest.x) * (roll / k1), S.top + BR, rest.z * (1 - roll / k1));
        else if (roll < k2) { const u = (roll - k1) / (k2 - k1), e = u * u * (1.6 - 0.6 * u), x = S.x0 + (S.x1 - S.x0) * e; ball.position.set(x, slideY(x) + BR, 0); }
        else if (roll < k3) { const u = (roll - k2) / (k3 - k2), x = S.x1 + 0.7 * u; ball.position.set(x, BR + Math.sin(u * Math.PI) * 0.28 + (slideY(S.x1) * (1 - u) * (1 - u)), 0); if (u > 0.5 && pop === 1) o.userData.sfx = 'bounce'; if (u > 0.5) pop = 0.999; }
        else { pop = Math.max(0, pop - dt * 4); if (pop <= 0) { roll = -1; ball.position.copy(rest); } }
        spin += dt * 9;
      } else pop = Math.min(1, pop + dt * 3);
      if (roll < 0) ball.position.copy(rest);
      ball.rotation.z = -spin;
      ball.scale.setScalar(Math.max(0.01, pop));
    };
    g.userData.poke = 'slide';
    g.userData.pickY = 0.55;
    g.userData.pickR = 1.05; // (it is long: a finger anywhere on it)
    g.userData.alongRim = true; // (turned along the fence: Decor._turn)
    return g;
  },

  /** A cluster of purple crystals on a rock: a tap and they chime and light up; at night they glow softly. */
  crystals() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.3); g.add(w);
    const rockA = col(0x8a8296), rockB = col(0x6e6680), rockC = col(0xa59cb2);
    soup(w, (b) => {
      for (const [x, z, s, r] of [[0, 0, 0.42, 0], [0.32, 0.12, 0.24, 1], [-0.3, 0.16, 0.22, 2], [0.06, -0.26, 0.24, 3], [-0.18, -0.2, 0.18, 4]]) b.add(ICO0, M4([x, 0.04, z], [s, s * 0.45, s * 0.9], [0, r, 0]), (v, i) => [rockA, rockB, rockC][Math.floor(i / 3) % 3]);
    });
    const mat = glowMat();
    const P = [0xa35cff, 0xc59bff, 0x8a3ff0, 0xe2c9ff].map(col);
    const shards = [[0, 0, 0.95, 0.12, 0.05, 0.08, 0], [0.2, 0.08, 0.62, 0.09, 0.35, 0.25, 1], [-0.2, 0.1, 0.7, 0.1, -0.3, 0.3, 2], [0.08, -0.16, 0.5, 0.08, 0.15, -0.4, 3], [-0.12, -0.12, 0.42, 0.07, -0.2, -0.35, 1], [0.32, -0.05, 0.36, 0.065, 0.55, -0.1, 2], [-0.34, 0.0, 0.32, 0.06, -0.6, 0.05, 3]];
    soup(w, (b) => {
      const prism = new THREE.CylinderGeometry(1, 1.05, 1, 6), tip = new THREE.ConeGeometry(1, 1.5, 6);
      for (const [x, z, h, r, tz, tx, c] of shards) {
        const base = M4([x, 0.06, z], [1, 1, 1], [tx, 0, tz]), C = P[c], L = C.clone().lerp(col(0xffffff), 0.35);
        b.add(prism, base.clone().multiply(M4([0, h / 2, 0], [r, h, r])), (v) => (v.y > 0.3 ? L : C));
        b.add(tip, base.clone().multiply(M4([0, h + r * 0.75, 0], [r, r, r])), (v) => (v.y > 0.2 ? col(0xffffff).lerp(C, 0.4) : L));
      }
      prism.dispose(); tip.dispose();
    }, mat);
    let lit = null, flash = 0;
    const light = () => { // a soft purple light on the grass round it (made the first time it glows)
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: soft(), color: 0xb070ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.03; pool.renderOrder = 1; g.add(pool);
      return pool;
    };
    g.userData.chimes = 0; // (tests)
    g.userData.glow = () => mat.emissiveIntensity;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; flash = 1; o.userData.chimes++; }
      flash = Math.max(0, flash - dt * 0.6);
      mat.emissiveIntensity = 0.08 + night * (0.45 + 0.08 * Math.sin(t * 1.3)) + flash * 0.85;
      mat.color.setScalar(1 - 0.35 * night);
      const want = night * 0.55 + flash * 0.5;
      if (want > 0.01) { lit ??= light(); lit.visible = true; lit.material.opacity = want; } else if (lit) lit.visible = false;
    };
    g.userData.dispose = () => { mat.dispose(); if (lit) lit.material.dispose(); };
    g.userData.poke = 'chime';
    g.userData.pickY = 0.45;
    return g;
  },

  /** A round cactus in a pot: a tap and it wobbles, and a pink flower pops open on top (it closes again after a while). */
  cactus() {
    const g = new THREE.Group(), w = new THREE.Group(); g.add(w);
    const pot = col(0xd8743e), potD = col(0xb85a2c), soil = col(0x5a3a24), g1 = col(0x4fae4a), g2 = col(0x3a8f3c), spine = col(0xfff6dc);
    const R = 0.34, cy = 0.33 + R * 0.9;
    soup(w, (b) => {
      b.add(new THREE.CylinderGeometry(0.3, 0.23, 0.3, 18), M4([0, 0.15, 0], [1, 1, 1]), (v) => (v.y < -0.1 ? potD : pot));
      b.add(new THREE.CylinderGeometry(0.34, 0.33, 0.07, 18), M4([0, 0.3, 0], [1, 1, 1]), () => potD);
      b.add(new THREE.CylinderGeometry(0.31, 0.31, 0.02, 18), M4([0, 0.33, 0], [1, 1, 1]), () => soil);
      const body = new THREE.SphereGeometry(1, 24, 14), p = body.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), k = 1 + 0.07 * Math.cos(a * 8) * Math.sqrt(1 - v.y * v.y); p.setXYZ(i, v.x * k, v.y, v.z * k); } // eight soft ribs
      body.computeVertexNormals();
      b.add(body, M4([0, cy, 0], [R, R * 0.92, R]), (q) => (Math.cos(Math.atan2(q.z, q.x) * 8) > 0.3 ? g1 : g2));
      body.dispose();
      for (let r = 0; r < 8; r++) for (const yy of [-0.45, 0, 0.45]) { // little white spine tufts on the ribs
        const a = (r / 8) * Math.PI * 2, c = Math.sqrt(1 - yy * yy);
        b.add(ICO0, M4([Math.cos(a) * R * 1.06 * c, cy + yy * R * 0.92, Math.sin(a) * R * 1.06 * c], [0.022, 0.022, 0.022]), () => spine);
      }
      b.add(new THREE.SphereGeometry(1, 12, 8), M4([R * 0.86, cy - R * 0.25, R * 0.3], [0.1, 0.1, 0.1]), () => g1); // a little bud on its side
    });
    const flower = new THREE.Group(); flower.position.y = cy + R * 0.88; w.add(flower);
    const fl = new THREE.Group(); fl.scale.setScalar(1.7); flower.add(fl); // (big: it has to read from across the room)
    const petals = [];
    for (let i = 0; i < 7; i++) {
      const piv = new THREE.Group(); piv.rotation.y = (i / 7) * Math.PI * 2; fl.add(piv);
      const p = new THREE.Group(); piv.add(p); petals.push(p);
      soup(p, (b) => b.add(ICO, M4([0, 0.1, 0], [0.05, 0.11, 0.025]), (v) => (v.y > 0.3 ? col(0xff8fc8) : col(0xff4fa0))));
    }
    soup(fl, (b) => b.add(ICO, M4([0, 0.02, 0], [0.045, 0.035, 0.045]), () => col(0xffd23f)));
    let bloom = 0, openT = 0, tilt = 0, tv = 0;
    g.userData.blooms = 0; // (tests)
    g.userData.bloom = () => bloom;
    const shape = () => { for (const p of petals) p.rotation.x = 0.15 + 1.25 * bloom; flower.scale.setScalar(0.35 + 0.65 * Math.min(1, bloom * 1.6)); };
    shape();
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; openT = 7; tv += 3.2; o.userData.blooms++; }
      openT -= dt;
      const want = openT > 0 ? 1 : 0;
      bloom += (want - bloom) * Math.min(1, dt * (want > bloom ? 9 : 1.5));
      tv += (-30 * tilt - 3 * tv) * dt; tilt += tv * dt; // (a wobble that settles)
      w.rotation.z = tilt * 0.35; w.rotation.x = tilt * 0.12;
      shape();
    };
    g.userData.poke = 'cactus';
    g.userData.pickY = 0.5;
    return g;
  },

  // ---- the longer ladder's second wave (rungs 73–84) ----

  /**
   * A hot-air balloon on a short rope: a striped balloon over a little wicker basket, tied to a peg in the grass. It
   * floats a hand above the ground and bobs. A tap: the burner goes "fwoosh" (a flame and a puff), it rises as far as
   * its rope lets it, bobs up there a while and comes gently back down. Tall: it stands at the back (Decor.add).
   */
  hotairballoon() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.3); g.add(w);
    const wick = col(0xc08a4a), wickD = col(0x8f6234), rope = col(0xf2e6c8), peg = col(0x7a5636);
    soup(w, (b) => { // the peg in the grass the rope is tied to
      b.add(new THREE.CylinderGeometry(0.035, 0.03, 0.16, 6), M4([0.32, 0.06, 0.12], [1, 1, 1]), () => peg);
      b.add(new THREE.TorusGeometry(0.05, 0.015, 4, 10), M4([0.32, 0.12, 0.12], [1, 1, 1], [Math.PI / 2, 0, 0]), () => rope);
    });
    const air = new THREE.Group(); w.add(air);
    const BR = 0.62, BY = 0.98; // the balloon's radius and the height of its middle over the basket's floor
    const stripes = [0xe8323c, 0xffd23f, 0x2f8fe0, 0xffffff, 0xe8323c, 0xffd23f, 0x5fc04a, 0xffffff].map(col);
    soup(air, (b) => {
      b.add(new THREE.CylinderGeometry(0.17, 0.14, 0.2, 10), M4([0, 0.1, 0], [1, 1, 1]), (v) => (Math.abs(v.y) > 0.4 ? wickD : (Math.round((v.y + 0.5) * 4) % 2 ? wick : wickD)));
      b.add(new THREE.TorusGeometry(0.17, 0.025, 5, 12), M4([0, 0.2, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), () => wickD);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; stick(b, new V3(Math.cos(a) * 0.15, 0.2, Math.sin(a) * 0.15), new V3(Math.cos(a) * 0.17, BY - BR * 0.72, Math.sin(a) * 0.17), 0.009, rope); }
      b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), M4([0, 0.36, 0], [1, 1, 1]), () => col(0x5a5f68)); // the burner
      // the balloon: a ball that narrows to a neck at the bottom, in eight coloured gores
      const env = new THREE.SphereGeometry(1, 24, 16), p = env.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.y < 0 ? 1 - 0.62 * v.y * v.y : 1; p.setXYZ(i, v.x * k, v.y * (v.y < 0 ? 1.25 : 1), v.z * k); }
      env.computeVertexNormals();
      b.add(env, M4([0, BY, 0], [BR, BR, BR]), (q) => stripes[Math.floor(((Math.atan2(q.z, q.x) / (Math.PI * 2)) * 8 + 8)) % 8]);
      env.dispose();
      b.add(new THREE.CylinderGeometry(0.15, 0.13, 0.05, 12), M4([0, BY - BR * 1.24, 0], [1, 1, 1]), () => col(0xc0392b)); // its neck
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 8), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9, depthWrite: false }));
    flame.position.y = 0.5; flame.visible = false; air.add(flame);
    const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), M(0xf2e6c8));
    w.add(tether);
    const smoke = puffer(w, 6), top = new V3(), a0 = new V3(0.32, 0.12, 0.12), a1 = new V3(), mid = new V3();
    let phase = 'rest', T = 0, y = 0.18, burn = 0;
    g.userData.rises = 0; // (tests)
    g.userData.height = () => y;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) {
        o.userData.kick = 0; burn = 0.8;
        smoke.puff(top.set(0, y + 0.55, 0), 0.22, 0xfff0d8, 0.5, 1.2);
        if (phase !== 'up') { phase = 'up'; T = 0; o.userData.rises++; }
      }
      T += dt;
      const bob = 0.05 * Math.sin(t * 1.3);
      let want = 0.18 + bob;
      if (phase === 'up') { want = 0.95 + bob; if (T > 5) phase = 'rest'; }
      y += (want - y) * Math.min(1, dt * (want > y ? 1.4 : 0.55));
      burn = Math.max(0, burn - dt);
      flame.visible = burn > 0;
      flame.scale.setScalar(0.6 + 0.6 * Math.min(1, burn * 3) + 0.15 * Math.sin(t * 40));
      air.position.y = y;
      air.rotation.z = 0.04 * Math.sin(t * 0.9); air.rotation.x = 0.03 * Math.cos(t * 0.7);
      a1.set(0.12, y + 0.08, 0.05); // the rope: from the peg up to the basket's rim, a little slack when it is low
      mid.addVectors(a0, a1).multiplyScalar(0.5);
      tether.position.copy(mid); tether.scale.set(1, a0.distanceTo(a1), 1);
      tether.quaternion.setFromUnitVectors(_up, a1.clone().sub(a0).normalize());
      o.userData.pickY = (y + BY * 0.8) * 1.3;
      smoke.tick(dt);
    };
    g.userData.dispose = () => { smoke.dispose(); flame.material.dispose(); };
    g.userData.poke = 'hotair';
    g.userData.pickY = 1.4; g.userData.pickR = 0.9;
    return g;
  },

  /**
   * A big spiral seashell on a little patch of sand, its pink mouth to the front. A tap: the soft whoosh of the sea,
   * and a little hermit crab peeks out of the mouth, waves a claw hello and ducks back in.
   */
  conch() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.15); g.add(w);
    const sand = col(0xf0dca8), sandD = col(0xdcc48a), cream = col(0xfde2c4), tan = col(0xf2ad7e), brown = col(0xd9824e), pink = col(0xff9eb5), pinkD = col(0xf06a8e);
    soup(w, (b) => {
      mound(b, [[0.62, 0], [0.56, 0.03], [0.4, 0.05]], 14, (i, j) => (j % 2 ? sand : sandD), (a, i) => 0.08 * Math.sin(a * 3 + i));
      // the spire: whorls that get smaller up and back
      for (let k = 0; k < 9; k++) {
        const s = 0.26 * Math.pow(0.8, k), z = -0.16 - k * 0.07 + k * k * 0.003, y = 0.26 + k * 0.055;
        b.add(new THREE.SphereGeometry(1, 14, 10), M4([0.03 * Math.sin(k * 2.2), y, z], [s, s * 0.7, s * 0.9], [0.7, k * 0.8, 0]), (v) => (v.y > 0.5 ? cream : v.y > 0 ? tan : brown));
      }
      b.add(new THREE.SphereGeometry(1, 18, 12), M4([0, 0.24, 0.06], [0.33, 0.24, 0.38], [0.2, 0, 0]), (v) => (v.y > 0.5 ? cream : v.y > -0.2 ? (Math.round(v.z * 5) % 2 ? tan : cream) : brown)); // the big body whorl
      for (let i = 0; i < 7; i++) { const a = -0.3 + (i / 6) * 3.6; b.add(new THREE.ConeGeometry(1, 1, 6), M4([Math.cos(a) * 0.26, 0.42, 0.02 + Math.sin(a) * 0.12], [0.045, 0.12, 0.045], [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.6]), () => cream); } // knobs on its shoulder
      // the mouth: a wide pink lip at the front, darker inside
      b.add(new THREE.SphereGeometry(1, 16, 10), M4([0.04, 0.2, 0.36], [0.2, 0.17, 0.08], [0, 0.25, 0]), () => pink);
      b.add(new THREE.SphereGeometry(1, 12, 8), M4([0.04, 0.2, 0.39], [0.13, 0.11, 0.05], [0, 0.25, 0]), () => pinkD);
      b.add(new THREE.TorusGeometry(0.19, 0.035, 6, 18), M4([0.04, 0.2, 0.37], [1, 0.86, 1], [0, 0.25, 0]), () => cream);
      for (const [x, z, c] of [[0.45, 0.25, 0xffffff], [-0.42, 0.3, 0xffc8d8], [0.3, -0.42, 0xffe2a8]]) b.add(ICO0, M4([x, 0.05, z], [0.04, 0.02, 0.05]), () => col(c)); // little shells and pebbles
    });
    // the hermit crab, inside the mouth (it comes out along +z)
    const crab = new THREE.Group(); crab.position.set(0.04, 0.14, 0.3); crab.rotation.y = 0.25; crab.scale.setScalar(1.7); w.add(crab); // (big: it has to read from across the room)
    const body = new THREE.Group(); crab.add(body);
    const red = col(0xff6a3a), redL = col(0xff9a6a), eye = col(0x222026), white = col(0xffffff);
    soup(body, (b) => {
      b.add(ICO, M4([0, 0.02, 0], [0.09, 0.06, 0.07]), (v) => (v.y > 0.3 ? redL : red));
      for (const s of [-1, 1]) {
        stick(b, new V3(s * 0.03, 0.05, 0.04), new V3(s * 0.045, 0.13, 0.05), 0.01, red);
        b.add(ICO, M4([s * 0.045, 0.14, 0.055], [0.028, 0.028, 0.028]), () => white);
        b.add(ICO0, M4([s * 0.045, 0.142, 0.078], [0.014, 0.014, 0.01]), () => eye);
        for (let k = 0; k < 2; k++) stick(b, new V3(s * 0.06, 0, -0.01 + k * 0.03), new V3(s * 0.13, -0.05, k * 0.04), 0.012, red); // little legs
      }
    });
    const claws = [-1, 1].map((s) => {
      const c = new THREE.Group(); c.position.set(s * 0.08, 0.03, 0.06); body.add(c);
      const big = s > 0 ? 1.4 : 1;
      soup(c, (b) => {
        stick(b, new V3(0, 0, 0), new V3(s * 0.04, 0.03, 0.06), 0.014, red);
        b.add(ICO, M4([s * 0.05, 0.04, 0.09], [0.035 * big, 0.028 * big, 0.04 * big]), () => redL);
        b.add(ICO0, M4([s * 0.05, 0.07 * big, 0.11], [0.015 * big, 0.022 * big, 0.02 * big]), () => redL);
      });
      return c;
    });
    let out = 0, T = 9;
    g.userData.peeks = 0; // (tests)
    g.userData.out = () => out;
    const lay = () => { crab.visible = out > 0.02; body.position.set(0, -0.04 + 0.04 * out, 0.12 * out - 0.06); body.scale.setScalar(0.5 + 0.5 * out); };
    lay();
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (T > 0.6) { T = 0; o.userData.peeks++; } }
      T += dt;
      const want = T > 0.5 && T < 3.2 ? 1 : 0;
      out += (want - out) * Math.min(1, dt * (want ? 5 : 7));
      const wave = T > 1 && T < 2.8 ? Math.sin((T - 1) * 9) : 0;
      claws[1].rotation.z = -0.3 - 0.6 * Math.max(0, wave) * out; claws[1].rotation.x = -0.4 * Math.abs(wave) * out; // the big claw waves hello
      claws[0].rotation.z = 0.15 * Math.sin(t * 3) * out;
      body.rotation.z = 0.08 * Math.sin(T * 5) * out;
      if (T > 1 && T < 1.05 && want) o.userData.sfx = 'boop';
      lay();
    };
    g.userData.poke = 'conch';
    g.userData.pickY = 0.3;
    return g;
  },

  /**
   * A little merry-go-round: a round stage, a striped roof on a gold pole, and four toy dinosaurs on poles to ride. A tap:
   * it plays a short fairground tune and goes round, the toy dinosaurs going up and down, then slows to a stop.
   */
  carousel() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.1); g.add(w);
    const red = col(0xe8323c), white = col(0xfff6ea), gold = col(0xffc21f), blue = col(0x2f8fe0), wood = col(0xb98a5a), dark = col(0x6a4a34);
    soup(w, (b) => { // the stage, which stays still
      b.add(new THREE.CylinderGeometry(0.66, 0.7, 0.1, 24), M4([0, 0.05, 0], [1, 1, 1]), (v, i) => (i >= 24 * 6 ? (v.y > 0 ? wood : dark) : Math.floor(i / 6) % 2 ? red : white)); // (by face: a stripe a face)
      b.add(new THREE.CylinderGeometry(0.72, 0.72, 0.03, 24), M4([0, 0.015, 0], [1, 1, 1]), () => dark);
    });
    const rot = new THREE.Group(); w.add(rot);
    const H = 1.05;
    soup(rot, (b) => {
      b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 24), M4([0, 0.115, 0], [1, 1, 1]), () => col(0xd9a46a)); // the turning floor
      for (let k = 0; k < 7; k++) b.add(new THREE.CylinderGeometry(0.06, 0.06, H / 7, 10, 1, true), M4([0, 0.1 + (H * (k + 0.5)) / 7, 0], [1, 1, 1]), () => (k % 2 ? gold : white)); // the middle pole, in gold and white bands
      b.add(new THREE.ConeGeometry(0.74, 0.32, 16), M4([0, H + 0.26, 0], [1, 1, 1]), (v, i) => (i < 16 * 6 && Math.floor(i / 6) % 2 ? red : white)); // the roof, a stripe a face
      b.add(new THREE.CylinderGeometry(0.74, 0.74, 0.07, 16, 1, true), M4([0, H + 0.08, 0], [1, 1, 1]), () => blue);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; b.add(ICO, M4([Math.cos(a) * 0.74, H + 0.03, Math.sin(a) * 0.74], [0.06, 0.05, 0.06]), () => (i % 2 ? gold : red)); } // a scalloped edge
      b.add(ICO, M4([0, H + 0.46, 0], [0.06, 0.06, 0.06]), () => gold);
      b.add(BOX, M4([0.08, H + 0.58, 0], [0.14, 0.09, 0.01]), () => col(0xffd23f)); // a little flag
      stick(b, new V3(0, H + 0.46, 0), new V3(0, H + 0.64, 0), 0.008, gold);
    });
    const SEAT_COLS = [[0x6fd06a, 0x4fae4a], [0xffa8d0, 0xf07aa8], [0x7fc6ff, 0x4f9ae0], [0xffd23f, 0xf0a81f]];
    const seats = SEAT_COLS.map(([c1, c2], i) => {
      const a = (i / 4) * Math.PI * 2, s = new THREE.Group();
      s.position.set(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46); s.rotation.y = -a; rot.add(s); // facing along the way it goes round
      soup(s, (b) => stick(b, new V3(0, 0.12, 0), new V3(0, H + 0.06, 0), 0.016, gold));
      const toy = new THREE.Group(); s.add(toy);
      const A = col(c1), B = col(c2), eye = col(0x222026);
      soup(toy, (b) => { // a round little toy dinosaur, nose to -z (the way the carousel turns)
        b.add(ICO, M4([0, 0, 0], [0.09, 0.08, 0.15]), (v) => (v.y > 0.2 ? A : B));
        b.add(ICO, M4([0, 0.1, -0.15], [0.065, 0.06, 0.08]), () => A); // the head
        b.add(new THREE.ConeGeometry(1, 1, 6), M4([0, 0.02, 0.2], [0.04, 0.16, 0.04], [Math.PI / 2 - 0.3, 0, 0]), () => B); // the tail
        for (const sx of [-1, 1]) b.add(ICO0, M4([sx * 0.04, 0.13, -0.2], [0.014, 0.014, 0.014]), () => eye);
        for (const z of [-0.08, 0.08]) for (const sx of [-1, 1]) b.add(new THREE.CylinderGeometry(1, 1, 1, 5), M4([sx * 0.05, -0.08, z], [0.022, 0.08, 0.022]), () => B); // legs
        b.add(BOX, M4([0, 0.075, 0], [0.12, 0.03, 0.1]), () => red); // a red saddle
      });
      return toy;
    });
    let spin = 0, T = 9, ang = 0;
    g.userData.spins = 0; // (tests)
    g.userData.speed = () => spin;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (T > 1.5) { T = 0; o.userData.spins++; } }
      T += dt;
      const want = T < 3.2 ? 1.8 : 0;
      spin += (want - spin) * Math.min(1, dt * (want > spin ? 2 : 0.8));
      ang += spin * dt;
      rot.rotation.y = ang;
      seats.forEach((s, i) => { s.position.y = 0.42 + 0.08 * Math.sin(ang * 3 + i * 1.6) * Math.min(1, spin); s.rotation.z = 0; });
    };
    g.userData.poke = 'carousel';
    g.userData.pickY = 0.6; g.userData.pickR = 0.8;
    return g;
  },

  /**
   * A small red-and-white lighthouse on a heap of rocks. A tap: a soft "hoooo" and its lamp sweeps a beam once round.
   * At night the lamp glows and the beam turns slowly round all the time.
   */
  lighthouse() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.2); g.add(w);
    const rockA = col(0x8f8a80), rockB = col(0x6f6a62), red = col(0xe8323c), white = col(0xfaf6ee), dark = col(0x3a3f48), redD = col(0xb8262f);
    const TOWER = 1.0, LAMP = 0.2 + TOWER + 0.12;
    soup(w, (b) => {
      for (const [x, z, s, r] of [[0, 0, 0.36, 0], [0.26, 0.12, 0.2, 1], [-0.24, 0.16, 0.18, 2], [0.05, -0.26, 0.2, 3]]) b.add(ICO0, M4([x, 0.06, z], [s, s * 0.55, s * 0.9], [0, r, 0]), (v, i) => (Math.floor(i / 3) % 2 ? rockA : rockB));
      for (let k = 0; k < 5; k++) { const r0 = 0.24 - 0.014 * k, r1 = 0.24 - 0.014 * (k + 1); b.add(new THREE.CylinderGeometry(r1, r0, TOWER / 5, 16, 1, true), M4([0, 0.2 + (TOWER * (k + 0.5)) / 5, 0], [1, 1, 1]), () => (k % 2 ? white : red)); } // red and white bands
      b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8), M4([0, 0.38, 0.215], [1, 1, 1], [Math.PI / 2, 0, 0]), () => dark); // a little door
      b.add(BOX, M4([0, 0.32, 0.225], [0.1, 0.18, 0.02]), () => dark);
      b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16), M4([0, 0.2 + TOWER + 0.01, 0], [1, 1, 1]), () => dark); // the gallery
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; stick(b, new V3(Math.cos(a) * 0.24, 0.2 + TOWER + 0.04, Math.sin(a) * 0.24), new V3(Math.cos(a) * 0.24, 0.2 + TOWER + 0.13, Math.sin(a) * 0.24), 0.008, dark); }
      b.add(new THREE.TorusGeometry(0.24, 0.01, 4, 20), M4([0, 0.2 + TOWER + 0.13, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), () => dark);
      b.add(new THREE.ConeGeometry(0.17, 0.2, 14), M4([0, LAMP + 0.2, 0], [1, 1, 1]), () => red); // the roof
      b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 14), M4([0, LAMP + 0.1, 0], [1, 1, 1]), () => redD);
      b.add(ICO, M4([0, LAMP + 0.32, 0], [0.035, 0.035, 0.035]), () => redD);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; stick(b, new V3(Math.cos(a) * 0.12, LAMP - 0.1, Math.sin(a) * 0.12), new V3(Math.cos(a) * 0.12, LAMP + 0.1, Math.sin(a) * 0.12), 0.01, dark); }
    });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffd860, emissiveIntensity: 0.3, roughness: 0.3, metalness: 0 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12), lampMat); lamp.position.y = LAMP; w.add(lamp);
    const beamMat = new THREE.MeshBasicMaterial({ map: beamTex(), color: 0xfff2c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beamGeo = new THREE.ConeGeometry(0.32, 1.7, 16, 1, true); beamGeo.translate(0, -0.85, 0); beamGeo.rotateZ(Math.PI / 2); // (its tip at the lamp, opening along +x)
    const beam = new THREE.Group(); beam.position.y = LAMP; beam.visible = false; w.add(beam);
    for (const s of [1, -1]) { const m = new THREE.Mesh(beamGeo, beamMat); m.scale.x = s; m.renderOrder = 2; beam.add(m); } // two beams, back to back
    let sweep = 0, ang = 0;
    g.userData.sweeps = 0; // (tests)
    g.userData.glow = () => lampMat.emissiveIntensity;
    g.userData.beam = () => (beam.visible ? beamMat.opacity : 0);
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; sweep = Math.max(sweep, 1); o.userData.sweeps++; }
      ang += dt * (0.5 + 3.6 * Math.min(1, sweep));
      sweep = Math.max(0, sweep - dt * 0.55);
      beam.rotation.y = ang;
      lampMat.emissiveIntensity = 0.3 + night * 1.3 + Math.min(1, sweep * 2) * 1.2;
      const op = Math.max(night * 0.6, Math.min(1, sweep * 2.5) * 0.75);
      beamMat.opacity = op; beam.visible = op > 0.01;
    };
    g.userData.dispose = () => { lampMat.dispose(); beamMat.dispose(); beamGeo.dispose(); lamp.geometry.dispose(); };
    g.userData.poke = 'lighthouse';
    g.userData.pickY = 0.9; g.userData.pickR = 0.65;
    return g;
  },

  /**
   * A toy digger by a little heap of sand: yellow, on black tracks, with an arm and a bucket. A tap: putt-putt, the arm
   * goes down into the heap, scoops, swings round and tips the sand out (a little shower of sand), and swings back.
   */
  digger() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.15); g.add(w);
    const yel = col(0xffc21f), yelD = col(0xe09a10), black = col(0x2a2d36), grey = col(0x6f7882), glass = col(0xbfe6ff), sand = col(0xf0d08a), sandD = col(0xd8b46a);
    soup(w, (b) => { // the heap of sand, in front and to its right
      mound(b, [[0.34, 0], [0.28, 0.08], [0.16, 0.17], [0.05, 0.2]], 12, (i, j) => ((i + j) % 2 ? sand : sandD), (a, i) => 0.08 * Math.sin(a * 3 + i), 1, [0.42, 0, 0.3]);
      for (const s of [-1, 1]) { // the tracks
        b.add(new THREE.CapsuleGeometry(0.07, 0.36, 4, 10), M4([s * 0.17, 0.08, -0.05], [1, 1, 1], [Math.PI / 2, 0, 0]), () => black);
        for (const z of [-0.2, -0.05, 0.1]) b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), M4([s * 0.215, 0.08, z], [1, 1, 1], [0, 0, Math.PI / 2]), () => grey);
      }
    });
    const turret = new THREE.Group(); turret.position.set(0, 0.17, -0.05); w.add(turret);
    soup(turret, (b) => {
      b.add(BOX, M4([0, 0.07, -0.02], [0.34, 0.14, 0.4]), (v) => (v.y > 0.3 ? yel : yelD));
      b.add(BOX, M4([-0.07, 0.25, 0.0], [0.2, 0.22, 0.2]), (v) => (v.y > -0.1 && v.y < 0.4 && (Math.abs(v.x) > 0.45 || v.z > 0.45) ? glass : yel)); // the cab with its windows
      b.add(BOX, M4([-0.07, 0.37, 0.0], [0.24, 0.03, 0.24]), () => yelD);
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), M4([0.1, 0.22, -0.16], [1, 1, 1]), () => black); // a little exhaust
      b.add(ICO, M4([-0.07, 0.41, 0.0], [0.03, 0.025, 0.03]), () => col(0xff8a1f)); // an orange lamp on the roof
    });
    const boom = new THREE.Group(); boom.position.set(0.1, 0.12, 0.12); turret.add(boom);
    const BL = 0.38, SL = 0.26;
    soup(boom, (b) => b.add(BOX, M4([0, 0, BL / 2], [0.06, 0.06, BL]), () => yel));
    const stick2 = new THREE.Group(); stick2.position.z = BL; boom.add(stick2);
    soup(stick2, (b) => b.add(BOX, M4([0, -SL / 2, 0], [0.05, SL, 0.05]), () => yelD));
    const bucket = new THREE.Group(); bucket.position.y = -SL; stick2.add(bucket);
    soup(bucket, (b) => {
      b.add(BOX, M4([0, -0.02, 0.05], [0.13, 0.03, 0.12]), () => grey); // its floor
      b.add(BOX, M4([0, 0.03, -0.005], [0.13, 0.1, 0.02]), () => grey); // its back
      for (const s of [-1, 1]) b.add(BOX, M4([s * 0.065, 0.02, 0.04], [0.01, 0.08, 0.1]), () => grey);
      for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(0.012, 0.04, 4), M4([(i - 1) * 0.045, -0.02, 0.12], [1, 1, 1], [Math.PI / 2, 0, 0]), () => grey); // teeth
    });
    const load = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M(0xf0d08a)); load.position.set(0, 0.01, 0.05); load.scale.set(1, 0.6, 1); load.visible = false; bucket.add(load);
    const grains = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(ICO0, M(0xe8c47a)); m.scale.setScalar(0.045); m.visible = false; w.add(m); return { m, v: new V3(), life: 0 }; });
    const _p = new V3();
    // the dig, as poses over time: [time, turret turn, boom lift, stick bend, bucket curl]
    const KEYS = [[0, 0, 0, 0, 0], [0.7, 0.55, -0.55, 0.5, -0.4], [1.3, 0.55, -0.6, 0.7, 0.9], [2.0, 0.4, 0.15, 0.3, 0.9], [2.8, -0.8, 0.1, 0.25, 0.9], [3.3, -0.8, 0.0, 0.3, -1.1], [4.2, 0, 0, 0, 0]];
    const pose = (T) => {
      let i = 0; while (i < KEYS.length - 2 && T > KEYS[i + 1][0]) i++;
      const A = KEYS[i], B = KEYS[i + 1], k = Math.min(1, Math.max(0, (T - A[0]) / (B[0] - A[0]))), s = k * k * (3 - 2 * k);
      const L = (j) => A[j] + (B[j] - A[j]) * s;
      turret.rotation.y = L(1); boom.rotation.x = -0.35 - L(2); stick2.rotation.x = L(3) - 0.2; bucket.rotation.x = L(4);
    };
    let T = 9, dumped = true;
    pose(0);
    g.userData.scoops = 0; // (tests)
    g.userData.busy = () => T < KEYS[KEYS.length - 1][0];
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (T > 3.4) { T = 0; dumped = false; o.userData.scoops++; } }
      T += dt;
      pose(Math.min(T, KEYS[KEYS.length - 1][0]));
      load.visible = T > 1.25 && T < 3.1;
      if (!dumped && T > 3.05) { // tip it out: a little shower of sand
        dumped = true; o.userData.sfx = 'sand';
        bucket.getWorldPosition(_p); w.worldToLocal(_p);
        grains.forEach((G, i) => { G.m.position.copy(_p); G.v.set((Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5); G.life = 1.2; G.m.visible = true; });
      }
      for (const G of grains) {
        if (G.life <= 0) continue;
        G.life -= dt; G.v.y -= 3 * dt; G.m.position.addScaledVector(G.v, dt);
        if (G.m.position.y < 0.02) { G.m.position.y = 0.02; G.v.set(0, 0, 0); }
        if (G.life <= 0) G.m.visible = false;
      }
      w.position.y = T < 4.2 ? 0.004 * Math.sin(t * 50) : 0; // (a little rumble while it works)
    };
    g.userData.poke = 'digger';
    g.userData.pickY = 0.35;
    return g;
  },

  // ---- the longer ladder's third wave (rungs 85–90, December 2026) ----

  /**
   * A pirate's treasure chest (goes with the pirate hat): brown planks with gold bands, a big gold lock and a round lid,
   * a few gold coins and a red jewel in the sand in front of it. A tap: the lid pops open with a creak, gold coins sparkle
   * up out of it (it is full of them), and after a couple of seconds it shuts again with a soft clunk.
   */
  treasure() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.15); g.add(w);
    const wood = col(0x9a5a2e), woodD = col(0x6e3c1c), woodL = col(0xb87440), gold = col(0xffc21f), goldD = col(0xd8960e), sand = col(0xf0d8a0), sandD = col(0xdcc086), red = col(0xe8233c), black = col(0x2a2026);
    const W = 0.62, D = 0.4, H = 0.3; // the box
    soup(w, (b) => {
      mound(b, [[0.6, 0], [0.54, 0.025], [0.38, 0.04]], 14, (i, j) => (j % 2 ? sand : sandD), (a, i) => 0.07 * Math.sin(a * 3 + i), 0.85); // a patch of sand
      for (let k = 0; k < 4; k++) b.add(BOX, M4([0, 0.04 + H * (k + 0.5) / 4, 0], [W, H / 4 - 0.006, D]), () => (k % 2 ? wood : woodL)); // planks
      for (const x of [-W * 0.36, W * 0.36]) b.add(BOX, M4([x, 0.04 + H / 2, 0], [0.06, H + 0.012, D + 0.016]), () => goldD); // gold bands round it
      b.add(BOX, M4([0, 0.04 + H - 0.01, 0], [W + 0.014, 0.025, D + 0.014]), () => woodD); // its rim
      // coins and a jewel lying in the sand in front
      for (const [x, z, r, tl] of [[0.3, 0.32, 0.055, 0.2], [0.4, 0.2, 0.05, -0.4], [-0.34, 0.3, 0.05, 0.5], [0.18, 0.42, 0.045, 0.9], [-0.42, 0.12, 0.045, -0.2]]) b.add(new THREE.CylinderGeometry(1, 1, 1, 12), M4([x, 0.045, z], [r, 0.012, r], [tl * 0.3, 0, tl * 0.2]), (v) => (v.y > 0.4 ? gold : goldD));
      b.add(ICO0, M4([-0.2, 0.06, 0.38], [0.05, 0.04, 0.05]), () => red);
    });
    // the coins inside: a heap that shows when the lid is up
    const heap = new THREE.Group(); heap.position.y = 0.04 + H - 0.03; w.add(heap);
    soup(heap, (b) => {
      b.add(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M4([0, -0.02, 0], [W * 0.46, 0.09, D * 0.44]), () => goldD);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, rr = 0.05 + (i % 5) * 0.045; b.add(new THREE.CylinderGeometry(1, 1, 1, 10), M4([Math.cos(a) * rr * 1.3, 0.04 + 0.03 * Math.cos(rr * 9), Math.sin(a) * rr * 0.75], [0.045, 0.01, 0.045], [Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5]), (v) => (v.y > 0.4 ? gold : goldD)); }
      for (const [x, z, c] of [[0.12, 0.02, red], [-0.14, -0.05, col(0x3fa0ff)], [0.02, -0.08, col(0x5fe05a)]]) b.add(ICO0, M4([x, 0.08, z], [0.035, 0.03, 0.035]), () => c); // jewels on top
    });
    // the lid: a half-round top, hinged at the back edge
    const lid = new THREE.Group(); lid.position.set(0, 0.04 + H, -D / 2); w.add(lid);
    soup(lid, (b) => {
      b.add(new THREE.CylinderGeometry(D / 2, D / 2, W, 16, 1, false, 0, Math.PI), M4([0, 0, D / 2], [0.75, 1, 1], [0, 0, Math.PI / 2]), (v, i) => (Math.floor(i / 6) % 2 ? wood : woodL));
      for (const x of [-W * 0.36, W * 0.36]) b.add(new THREE.CylinderGeometry(D / 2 + 0.01, D / 2 + 0.01, 0.065, 16, 1, true, 0, Math.PI), M4([x, 0, D / 2], [0.75, 1, 1], [0, 0, Math.PI / 2]), () => goldD);
      b.add(BOX, M4([0, -0.005, D / 2], [W + 0.014, 0.025, D + 0.014]), () => woodD);
      // the big gold lock in front, with its keyhole
      b.add(BOX, M4([0, -0.03, D + 0.012], [0.13, 0.15, 0.03]), () => gold);
      b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 8), M4([0, -0.015, D + 0.03], [1, 1, 1], [Math.PI / 2, 0, 0]), () => black);
      b.add(BOX, M4([0, -0.05, D + 0.03], [0.012, 0.03, 0.01]), () => black);
    });
    let T = 9, open = 0;
    g.userData.opens = 0; // (tests)
    g.userData.lid = () => open;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (T > 0.8) { T = 0; o.userData.opens++; } }
      const was = T < 2.6;
      T += dt;
      const want = T < 2.6 ? 1 : 0;
      open += (want - open) * Math.min(1, dt * (want ? 9 : 4));
      lid.rotation.x = -1.9 * open + (T < 2.6 ? 0.04 * Math.sin(T * 30) * Math.max(0, 1 - T * 2) : 0); // (it pops: a little rattle as it flies up)
      heap.visible = open > 0.08;
      if (was && T >= 2.6) o.userData.sfx = 'tap'; // (shut: a soft clunk)
    };
    g.userData.poke = 'treasure';
    g.userData.pickY = 0.3;
    return g;
  },

  /**
   * A big snow globe on a red wooden base with a gold band: inside, a snowy hill with a little pine tree and a tiny green
   * dinosaur looking out. A tap: a soft music-box twinkle, the snow swirls up round the little dinosaur and slowly
   * settles again.
   */
  snowglobe() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.1); g.add(w);
    const red = col(0xd8283a), redD = col(0xa81e2c), gold = col(0xffc21f), snow = col(0xffffff), snowS = col(0xe2eef8), pine = col(0x2f7a4a), pineD = col(0x1f5a36), bark = col(0x6b4a30);
    const R = 0.42, C = 0.2 + R * 0.86; // the glass ball's radius and middle
    soup(w, (b) => {
      b.add(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 24), M4([0, 0.08, 0], [1, 1, 1]), (v) => (v.y > 0.45 ? red : redD)); // the base
      b.add(new THREE.CylinderGeometry(0.37, 0.37, 0.04, 24, 1, true), M4([0, 0.12, 0], [1, 1, 1]), () => gold);
      b.add(new THREE.CylinderGeometry(0.3, 0.36, 0.05, 24), M4([0, 0.185, 0], [1, 1, 1]), () => redD);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.add(ICO, M4([Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4], [0.025, 0.025, 0.025]), () => gold); } // gold studs round its foot
      // inside: a snowy hill, a little pine tree and a tiny dinosaur
      b.add(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), M4([0, C - R * 0.5, 0], [R * 0.86, 0.12, R * 0.86]), (v) => (v.y > 0.5 ? snow : snowS));
      stick(b, new V3(-0.15, C - R * 0.45, -0.1), new V3(-0.15, C - R * 0.3, -0.1), 0.02, bark);
      for (let k = 0; k < 3; k++) b.add(new THREE.ConeGeometry(0.11 - k * 0.025, 0.12, 8), M4([-0.15, C - R * 0.28 + k * 0.07, -0.1], [1, 1, 1]), (v) => (v.y > 0.3 ? snow : k % 2 ? pine : pineD));
      const A = col(0x6fd06a), B = col(0x4fae4a), eye = col(0x222026);
      const at = (x, y, z) => [0.06 + x, C - R * 0.36 + y, 0.06 + z];
      b.add(ICO, M4(at(0, 0.07, 0), [0.07, 0.065, 0.1], [0, 0.5, 0]), (v) => (v.y > 0.2 ? A : B)); // body
      b.add(ICO, M4(at(0.05, 0.15, 0.07), [0.05, 0.05, 0.06], [0, 0.5, 0]), () => A); // head, looking out
      b.add(new THREE.ConeGeometry(1, 1, 6), M4(at(-0.07, 0.05, -0.1), [0.03, 0.12, 0.03], [-1.2, 0.5, 0]), () => B); // tail
      for (const s of [-1, 1]) b.add(ICO0, M4(at(0.05 + s * 0.03, 0.18, 0.12), [0.012, 0.012, 0.012]), () => eye);
      for (const [x, z] of [[-0.04, -0.03], [0.05, 0.03], [-0.01, 0.07], [0.08, -0.03]]) b.add(new THREE.CylinderGeometry(1, 1, 1, 5), M4(at(x, 0.0, z), [0.016, 0.05, 0.016]), () => B); // legs
    });
    // the snow: little flakes that lie on the hill, swirl up when it is tapped and settle again
    const N = 42, flake = new THREE.InstancedMesh(ICO0, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    flake.frustumCulled = false; w.add(flake);
    const F = Array.from({ length: N }, (_, i) => ({ a: i * 2.39996, r: 0.06 + ((i * 37) % 23) / 23 * (R * 0.7), y: 0, vy: 0, s: 0.012 + (i % 4) * 0.003 }));
    const floor = (r) => C - R * 0.5 + 0.12 * Math.sqrt(Math.max(0, 1 - (r / (R * 0.86)) ** 2)) + 0.01;
    for (const f of F) f.y = floor(f.r);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), ps = new V3();
    const lay = () => { F.forEach((f, i) => { ps.set(Math.cos(f.a) * f.r, f.y, Math.sin(f.a) * f.r); sc.setScalar(f.s); flake.setMatrixAt(i, m4.compose(ps, q, sc)); }); flake.instanceMatrix.needsUpdate = true; };
    lay();
    // the glass, drawn after what is inside it, with a white glint
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18), glassMat); glass.position.y = C; glass.renderOrder = 3; w.add(glass);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glintMat); glint.position.set(-R * 0.45, C + R * 0.5, R * 0.6); glint.scale.set(1, 1.6, 0.3); glint.rotation.z = -0.5; glint.renderOrder = 4; w.add(glint);
    let swirl = 0;
    g.userData.swirls = 0; // (tests)
    g.userData.up = () => F.reduce((n, f) => n + (f.y > floor(f.r) + 0.06 ? 1 : 0), 0) / N; // (how much of the snow is in the air)
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) {
        o.userData.kick = 0; o.userData.swirls++; swirl = 1;
        for (const f of F) f.vy = 0.5 + Math.random() * 0.7;
      }
      if (swirl <= 0 && F.every((f) => f.vy === 0)) return;
      swirl = Math.max(0, swirl - dt * 0.35);
      for (const f of F) {
        f.a += dt * swirl * (3 + 2 * (f.r / R));
        f.vy = f.vy > 0 ? f.vy - dt * 1.6 : Math.max(-0.12 - 0.05 * (f.s * 60 - 0.7), f.vy - dt * 0.5); // up it goes, then drifts down slowly
        f.y += f.vy * dt;
        const top = C + Math.sqrt(Math.max(0, R * R * 0.8 - (f.r * f.r))) - 0.03;
        if (f.y > top) { f.y = top; f.vy = Math.min(0, f.vy); }
        if (f.y <= floor(f.r)) { f.y = floor(f.r); f.vy = 0; }
      }
      lay();
    };
    g.userData.dispose = () => { glassMat.dispose(); glintMat.dispose(); flake.material.dispose(); flake.dispose(); glass.geometry.dispose(); glint.geometry.dispose(); };
    g.userData.poke = 'snowglobe';
    g.userData.pickY = 0.55; g.userData.pickR = 0.55;
    return g;
  },

  // ---- the favourite things (dino/favourites.js): each is what one species loves and uses ----

  /** Brachiosaurus: a tall tree with leaves at three heights, so the baby, the kid and the grown-up each reach a helping. */
  tree() {
    const g = new THREE.Group();
    const dark = col(0x2f8a3c), light = col(0x9be05a), bark = col(0x7a5636), barkL = col(0xa98560), fruit = col(0xff8a3c);
    soup(g, (b) => {
      const top = trunk(b, new V3(0, 0, 0), TREE_TOP, 0.21, 0.07, new V3(0.06, 0, 0), bark, barkL, 6, 7);
      TREE_TIERS.forEach((y, k) => { // a whorl of fronds at each height
        const n = 7, len = 0.92 - k * 0.06;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + k * 0.5;
          frond(b, new V3(0.06 * (y / TREE_TOP) ** 2 * TREE_TOP, y, 0), new V3(Math.cos(a), 0.42, Math.sin(a)).normalize(), new V3(0, 1, 0), len, 0.2, 0.95, dark, light, 5);
        }
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + k; b.add(ICO, M4([Math.cos(a) * 0.2, y + 0.02, Math.sin(a) * 0.2], [0.085, 0.085, 0.085]), () => fruit); }
      });
      for (let i = 0; i < 8; i++) { // the crown
        const a = (i / 8) * Math.PI * 2;
        frond(b, top, new V3(Math.cos(a), 0.9 + (i % 2) * 0.5, Math.sin(a)).normalize(), new V3(0, 1, 0), 0.95, 0.2, 0.9, dark, light, 5);
      }
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 0.9) * 0.012; };
    g.userData.poke = 'leaves';
    return g;
  },

  /** Triceratops: a patch of juicy ferns to rummage in and munch. */
  ferns() {
    const g = new THREE.Group();
    const pal = { leafDark: col(0x2c8a3a), leaf: col(0xa6e85c) }, earth = col(0x5d6b34), earthL = col(0x7a5a3a);
    soup(g, (b) => {
      const rnd = makeRng(11);
      mound(b, [[0.84, 0], [0.74, 0.035]], 11, (i) => (i > 1 ? earthL : earth), (a) => 0.07 * Math.sin(a * 3), 0.8);
      fern(b, new V3(0, 0.03, 0), 0.82, rnd, pal);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; fern(b, new V3(Math.cos(a) * 0.48, 0.03, Math.sin(a) * 0.38), 0.56, rnd, pal); }
    });
    g.userData.poke = 'leaves';
    return g;
  },

  /** Stegosaurus: a flat, sun-warmed stone to lie on. */
  sunrock() {
    const g = new THREE.Group();
    const lo = col(0xc98f4e), hi = col(0xedbf73), top = col(0xffdf94), peb = col(0xb7b2a6), stem = col(0x3f9a45), sun = col(0xffd23f);
    soup(g, (b) => {
      mound(b, [[1.08, 0], [1.02, SUNROCK_TOP * 0.6], [0.9, SUNROCK_TOP]], 10, (i, j) => (i > 2 ? top : mixc(lo, hi, i / 2 + (j % 2) * 0.12)), (a, i) => 0.06 * Math.sin(a * 3 + 1) + (i ? 0 : 0.03 * Math.sin(a * 7)), 0.74);
      b.add(ICO, M4([1.0, 0.07, 0.5], [0.17, 0.1, 0.14], [0, 0.6, 0]), () => peb);
      b.add(ICO, M4([-1.06, 0.06, 0.34], [0.12, 0.08, 0.1], [0, 1.3, 0]), () => peb);
      for (const [x, z] of [[-0.86, 0.62], [-0.68, 0.72], [0.74, 0.7]]) { // dandelions: it is sunny here
        b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 4), M4([x, 0.12, z], [1, 1, 1]), () => stem);
        b.add(ICO, M4([x, 0.26, z], [0.075, 0.045, 0.075]), () => sun);
      }
    });
    g.userData.poke = 'warm';
    g.userData.flat = true; // (its picture is taken from above, like the pond's)
    return g;
  },

  /** Ankylosaurus: a mud puddle to roll in. */
  mud() {
    const g = new THREE.Group();
    const rim = col(0x6b4a2c), mud = col(0x8a6238), wet = col(0xa87c4a), shine = col(0xc79a62);
    soup(g, (b) => {
      const w = (a) => 0.1 * Math.sin(a * 3 + 0.5) + 0.06 * Math.sin(a * 5 + 2);
      mound(b, [[1.25, 0], [1.16, 0.035], [0.72, 0.05], [0.34, 0.055]], 24, (i) => [rim, mud, wet, shine, shine][i], w, 0.72);
      for (const [x, z, r] of [[1.3, 0.56, 0.13], [-1.38, 0.3, 0.1], [-1.0, -0.74, 0.09], [0.98, -0.72, 0.08]]) b.add(ICO, M4([x, 0.012, z], [r, 0.025, r * 0.8]), () => mud); // splashes round it
      for (const [x, z, r] of [[0.3, 0.2, 0.09], [-0.36, -0.12, 0.07], [0.02, -0.3, 0.055]]) b.add(ICO, M4([x, 0.05, z], [r, r * 0.7, r]), (v) => (v.y > 0.4 ? shine : wet)); // bubbles
    }, wetMat).castShadow = false;
    g.userData.poke = 'mud';
    g.userData.low = true;
    return g;
  },

  /** T. rex: a rock to climb on and roar from. */
  roarrock() {
    const g = new THREE.Group();
    const lo = col(0x6f7078), hi = col(0xa3a6ad), top = col(0xc3c6cc), moss = col(0x6fae4f);
    soup(g, (b) => {
      const w = (a, i) => 0.07 * Math.sin(a * 3 + i) + 0.05 * Math.sin(a * 5 + 2 * i);
      mound(b, [[1.0, 0], [0.96, ROARROCK_TOP * 0.45], [0.8, ROARROCK_TOP * 0.85], [0.7, ROARROCK_TOP]], 9, (i, j) => (i > 3 ? top : mixc(lo, hi, i / 3 + ((j * 7) % 3) * 0.08)), w, 0.9);
      mound(b, [[0.46, 0], [0.42, 0.2], [0.3, 0.26]], 7, (i, j) => (i > 2 ? hi : mixc(lo, hi, i / 2 + (j % 2) * 0.1)), (a) => 0.08 * Math.sin(a * 3), 0.9, [0.95, 0, 0.5]); // a step up
      b.add(ICO, M4([-0.3, ROARROCK_TOP + 0.005, 0.34], [0.3, 0.035, 0.2], [0, 0.4, 0]), () => moss);
      b.add(ICO, M4([-0.96, 0.08, -0.2], [0.2, 0.12, 0.17], [0, 0.5, 0]), () => lo);
    });
    g.userData.poke = 'knock';
    return g;
  },

  /** Velociraptor: tall grass to hide in – and pounce out of. */
  grass() {
    const g = new THREE.Group();
    const dark = col(0x3f8f3a), light = col(0xd2ea7c), seed = col(0xe9cf8a);
    soup(g, (b) => {
      const rnd = makeRng(5);
      for (let i = 0; i < 70; i++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.82, len = 1.1 + rnd() * 0.55 - r * 0.35;
        const at = new V3(Math.cos(a) * r, 0, Math.sin(a) * r * 0.8);
        const dir = new V3(Math.cos(a) * (0.1 + r * 0.28), 1, Math.sin(a) * (0.1 + r * 0.28)).normalize();
        frond(b, at, dir, new V3(Math.cos(a + 1.3), 0, Math.sin(a + 1.3)), len, 0.09, 0.28, dark, light, 4);
        if (i % 6 === 0) b.add(ICO, M4([at.x + dir.x * len * 0.93, len * 0.9, at.z + dir.z * len * 0.93], [0.05, 0.12, 0.05]), () => seed); // seed heads
      }
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 1.4) * 0.025; };
    g.userData.poke = 'leaves';
    return g;
  },

  /** Parasaurolophus: a hollow log to toot through. It lies along x; both ends are open. */
  log() {
    const g = new THREE.Group();
    const bark = col(0x7a5636), barkD = col(0x5e4028), wood = col(0xe2c391), ring = col(0xc49a62), inside = col(0x2e2016), moss = col(0x6fae4f), cap = col(0xe8423f), stalk = col(0xfff3dc);
    soup(g, (b) => {
      const R = LOG_R, L = LOG_LEN / 2, seg = 10;
      const pt = (x, r, j) => { const a = (j / seg) * Math.PI * 2; return new V3(x, R + Math.cos(a) * r, Math.sin(a) * r); };
      for (let j = 0; j < seg; j++) {
        const c = j % 3 ? bark : barkD;
        b.quad(pt(-L, R, j), pt(-L, R, j + 1), pt(L, R, j + 1), pt(L, R, j), c); // bark
        b.quad(pt(-L, R * 0.74, j), pt(L, R * 0.74, j), pt(L, R * 0.74, j + 1), pt(-L, R * 0.74, j + 1), inside); // the dark inside
        for (const x of [-L, L]) b.quad(pt(x, R, j), pt(x, R, j + 1), pt(x, R * 0.74, j + 1), pt(x, R * 0.74, j), wood, wood, ring, ring); // the cut ends
      }
      b.add(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 6), M4([0.34, R * 1.9, -0.12], [1, 1, 1], [-0.5, 0, 0.2]), () => bark); // a branch stub
      b.add(ICO, M4([-0.3, R * 1.96, 0.05], [0.34, 0.05, 0.2]), () => moss);
      b.add(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6), M4([-0.62, R * 2 + 0.05, 0.02], [1, 1, 1]), () => stalk); // and a little toadstool
      b.add(ICO, M4([-0.62, R * 2 + 0.13, 0.02], [0.1, 0.055, 0.1]), () => cap);
    });
    g.userData.poke = 'knock';
    return g;
  },

  // ---- #111: the favourite things of the two species after the first eight ----

  /**
   * Pachycephalosaurus: a squat, lumpy granite boulder with a few flat faces and a band of moss round its foot, a roly-poly:
   * it rocks back and forth when its dinosaur bonks it with its dome (favourites.js, `userData.hit` = the push in world
   * x/z) or a finger taps it. It never falls over. (A round pale stone on a bed of moss ringed with flowers was a big grey
   * egg in a nest: #111 review.)
   */
  bonkstone() {
    const g = new THREE.Group();
    const lo = col(0x5d6270), hi = col(0x878d9c), speck = col(0xb3b8c3), dark = col(0x454955), moss = col(0x5f9c43), mossL = col(0x8cc25c), peb = col(0x7d828e);
    const R = BONK_R, Y = BONK_Y, H = BONK_H;
    const rock = new THREE.Group(); rock.position.y = 0; g.add(rock); // (it rocks about the point it sits on)
    soup(rock, (b) => {
      const bp = BOULDER.attributes.position, f = new V3(), q = new V3();
      b.add(BOULDER, M4([0, Y, 0], [R, H, R * 0.94], [0, 0.4, 0]), (_, i) => { // one colour a face (on a low stone a colour per corner smeared into mush)
        f.set(0, 0, 0); for (let k = i - (i % 3); k < i - (i % 3) + 3; k++) f.add(q.fromBufferAttribute(bp, k)); f.multiplyScalar(1 / 3);
        const w = 0.1 * Math.sin(f.x * 6 + f.z * 4) + 0.06 * Math.sin(f.z * 11 - f.x * 3); // a wavy band of moss round its middle, not a cap
        if (f.y < 0.06 + w && f.y > -0.5 + w * 0.5) return f.y > -0.22 + w ? mossL : moss;
        const h = Math.sin(Math.round(f.x * 40) * 12.9898 + Math.round(f.y * 40) * 78.233 + Math.round(f.z * 40) * 37.719) * 43758.5453;
        const n = h - Math.floor(h);
        return n > 0.9 ? speck : n < 0.06 ? dark : mixc(lo, hi, 0.35 + 0.3 * f.y + 0.3 * n);
      });
    });
    soup(g, (b) => { // a few pebbles round it on the grass (they stay put while it rocks)
      for (const [x, z, r] of [[0.56, 0.22, 0.07], [-0.5, 0.34, 0.05], [0.18, -0.55, 0.06]]) b.add(ICO0, M4([x, r * 0.4, z], [r, r * 0.6, r * 0.8], [0, x * 3, 0]), () => peb);
    });
    let wob = 0, t0 = 0, dx = 0, dz = 1;
    g.userData.rocks = 0; // (tests: how often it was set rocking)
    g.userData.tick = (o, t, dt = 0.016) => {
      const ud = o.userData;
      if (ud.kick || ud.hit) { // a tap rocks it towards the back; a bonk away from the dinosaur
        const h = ud.hit ?? [-Math.sin(o.rotation.y), -Math.cos(o.rotation.y)], ry = o.rotation.y;
        const l = Math.hypot(h[0], h[1]) || 1;
        dx = (h[0] * Math.cos(ry) - h[1] * Math.sin(ry)) / l; dz = (h[0] * Math.sin(ry) + h[1] * Math.cos(ry)) / l; // (into its own frame)
        wob = 1; t0 = t; ud.kick = 0; ud.hit = null; ud.rocks++;
      }
      wob *= Math.exp(-Math.min(dt, 0.05) * 1.4);
      const a = 0.32 * wob * Math.sin((t - t0) * 7.5);
      rock.rotation.x = dz * a; rock.rotation.z = -dx * a;
    };
    g.userData.poke = 'wobble';
    return g;
  },

  /** Iguanodon: a heap of big round monkey-puzzle cones under a fallen branch. One gets cracked open with a stamp, the nuts eaten. */
  cones() {
    const g = new THREE.Group();
    const needle = col(0x6f8a3c), needleL = col(0x9cb85a), earth = col(0x7a5a3a), bark = col(0x7a5636), barkL = col(0xa98560), dark = col(0x2f7a3c), light = col(0x7cc65a);
    soup(g, (b) => {
      mound(b, [[0.72, 0], [0.64, 0.04], [0.4, 0.06]], 12, (i, j) => (i > 1 ? needleL : j % 2 ? needle : earth), (a) => 0.07 * Math.sin(a * 3 + 0.6), 0.85);
      for (const [x, y, z, r, ry] of CONE_HEAP) cone(b, M4([x, y, z], [r, r, r], [0.15 * Math.sin(ry * 3), ry, 0.2 * Math.cos(ry * 2)]));
      stick(b, new V3(-0.62, 0.05, -0.2), new V3(0.1, 0.12, -0.5), 0.045, bark, barkL); // the fallen branch, a few spiky fronds on it
      for (const [x, z, a] of [[-0.42, -0.28, 2.2], [-0.18, -0.38, 1.6], [0.05, -0.47, 2.6]]) frond(b, new V3(x, 0.1, z), new V3(Math.cos(a), 0.35, Math.sin(a)).normalize(), new V3(0, 1, 0), 0.4, 0.1, 0.5, dark, light, 4);
    });
    g.userData.poke = 'cones';
    return g;
  },

  // ---- December 2026: the favourite things of the four species after the first ten ----

  /**
   * Allosaurus: a giant cartoon chew bone on a patch of dug-up earth. It picks it up, lies down and gnaws it like a dog
   * (favourites.js: the act hides this bone, `userData.held`, and holds one of its own, makeBone(), at its mouth). A tap: a squeak.
   */
  bone() {
    const g = new THREE.Group();
    const earth = col(0x7a5a3a), earthL = col(0x9a7650), grass = col(0x6fae4f);
    soup(g, (b) => {
      mound(b, [[0.62, 0], [0.55, 0.025], [0.3, 0.035]], 12, (i, j) => (i > 1 ? earthL : j % 2 ? earth : earthL), (a) => 0.1 * Math.sin(a * 3 + 1), 0.62);
      for (const [x, z] of [[0.66, 0.2], [-0.62, -0.26], [0.2, 0.42]]) b.add(ICO0, M4([x, 0.03, z], [0.07, 0.05, 0.06], [0, x * 4, 0]), () => earth); // clods
      for (const [x, z, a] of [[-0.5, 0.3, 0.4], [0.52, -0.3, 2.4]]) frond(b, new V3(x, 0, z), new V3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), new V3(0, 0, 1), 0.22, 0.03, 0.4, grass, grass, 3);
    });
    const bone = makeBone(); bone.position.y = BONE.r1 * 0.95; bone.rotation.y = 0.25; g.add(bone);
    g.userData.tick = (o) => { bone.visible = !o.userData.held; };
    g.userData.poke = 'squeak';
    return g;
  },

  /** Styracosaurus: a thick old tree stump with rough bark and a cut top, to rub its side on like a bear (bark flakes fly). */
  stump() {
    const g = new THREE.Group();
    const bark = col(0x6b4a30), barkD = col(0x4f3522), barkL = col(0x8a6440), wood = col(0xe6c793), ring = col(0xc49a62), moss = col(0x6fae4f), cap = col(0xffb02e), stalk = col(0xfff3dc);
    soup(g, (b) => {
      const R = STUMP_R, H = STUMP_H, seg = 12;
      const wob = (a, y) => 1 + 0.07 * Math.sin(a * 5 + y * 3) + (y < 0.15 ? 0.25 * (0.15 - y) / 0.15 * (0.6 + 0.4 * Math.sin(a * 3)) : 0); // (roots flare out at the foot)
      const pt = (a, y, r) => new V3(Math.cos(a) * r * wob(a, y), y, Math.sin(a) * r * wob(a, y));
      const ys = [0, 0.08, 0.3, 0.55, H];
      for (let i = 0; i < ys.length - 1; i++) for (let j = 0; j < seg; j++) {
        const a0 = (j / seg) * Math.PI * 2, a1 = ((j + 1) / seg) * Math.PI * 2, c = j % 3 === 0 ? barkD : j % 3 === 1 ? bark : barkL;
        b.quad(pt(a0, ys[i], R), pt(a0, ys[i + 1], R), pt(a1, ys[i + 1], R), pt(a1, ys[i], R), c);
      }
      for (let j = 0; j < seg; j++) { // the cut top: pale wood with rings
        const a0 = (j / seg) * Math.PI * 2, a1 = ((j + 1) / seg) * Math.PI * 2;
        for (const [r0, r1, c] of [[1, 0.72, wood], [0.72, 0.62, ring], [0.62, 0.36, wood], [0.36, 0.28, ring], [0.28, 0, wood]]) {
          if (r1 === 0) b.tri(new V3(0, H, 0), pt(a1, H, R * r0), pt(a0, H, R * r0), c);
          else b.quad(pt(a0, H, R * r0), pt(a0, H, R * r1), pt(a1, H, R * r1), pt(a1, H, R * r0), c);
        }
      }
      b.add(ICO, M4([-0.17, H * 0.3, 0.3], [0.13, 0.09, 0.03], [0, -0.55, 0]), () => moss); // a patch of moss
      b.add(new THREE.CylinderGeometry(0.025, 0.03, 0.12, 6), M4([0.36, 0.06, 0.18], [1, 1, 1]), () => stalk); // and a little toadstool at its foot
      b.add(ICO, M4([0.36, 0.13, 0.18], [0.08, 0.045, 0.08]), () => cap);
    });
    g.userData.poke = 'wobble';
    return g;
  },

  /** Diplodocus: a big soft pile of autumn leaves, red, orange and yellow. Its tail swishes through it and the leaves fly up. */
  leafpile() {
    const g = new THREE.Group();
    const cols = [col(0xd8321e), col(0xf08a2a), col(0xffd21f), col(0x9a4a22), col(0xf2a93a)];
    soup(g, (b) => {
      const rnd = makeRng(23);
      mound(b, [[0.78, 0], [0.7, 0.12], [0.5, 0.26], [0.22, 0.33]], 14, (i, j) => [cols[1], cols[4], cols[0]][(i + j) % 3], (a, i) => 0.08 * Math.sin(a * 4 + i), 0.82);
      const R = [[0.78, 0], [0.7, 0.12], [0.5, 0.26], [0.22, 0.33], [0, 0.33]];
      const hAt = (r) => { for (let k = 0; k < R.length - 1; k++) if (r >= R[k + 1][0]) return R[k + 1][1] + (R[k][1] - R[k + 1][1]) * (r - R[k + 1][0]) / (R[k][0] - R[k + 1][0]); return 0.33; };
      for (let i = 0; i < 60; i++) { // the leaves on top of it, each a flat lozenge lying on the heap
        const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.72, y = hAt(rr * 1.04) + 0.02;
        b.add(ICO0, M4([Math.cos(a) * rr, y, Math.sin(a) * rr * 0.82], [0.11, 0.016, 0.065], [rnd() * 0.5 - 0.25, rnd() * 6.3, rnd() * 0.5 - 0.25]), () => cols[i % 5]);
      }
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3, r = 0.9 + 0.2 * Math.sin(i * 7); b.add(ICO0, M4([Math.cos(a) * r, 0.012, Math.sin(a) * r * 0.85], [0.08, 0.012, 0.05], [0, a * 2, 0]), () => cols[(i + 2) % 5]); } // a few blown off
    });
    g.userData.poke = 'leafpile';
    return g;
  },

  /** Corythosaurus: a little blossom tree, a crown of pink and white flowers; petals shower down when it is shaken. */
  blossom() {
    const g = new THREE.Group();
    const bark = col(0x6b4a3a), barkL = col(0x8e6a55), pink = col(0xff86bf), pinkL = col(0xffbfdc), pinkD = col(0xf06aa6), white = col(0xfffafc), grass = col(0x6fae4f);
    const crown = new THREE.Group(); crown.position.y = BLOSSOM_Y; g.add(crown); // (it sways about the top of the trunk)
    soup(g, (b) => {
      const top = trunk(b, new V3(0, 0, 0), BLOSSOM_Y, 0.17, 0.09, new V3(0.04, 0, 0), bark, barkL, 5, 7);
      for (const [dx, dz, up] of [[0.42, 0.12, 0.3], [-0.4, 0.15, 0.36], [0.06, -0.4, 0.32]]) stick(b, new V3(top.x * 0.7, BLOSSOM_Y - 0.35, 0), new V3(top.x + dx, BLOSSOM_Y + up - 0.1, dz), 0.04, bark, barkL); // branches
      for (const [x, z, a] of [[0.25, 0.2, 0.3], [-0.22, 0.25, 2.2], [0.05, -0.28, 4.1]]) frond(b, new V3(x, 0, z), new V3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), new V3(0, 0, 1), 0.2, 0.03, 0.4, grass, grass, 3);
    });
    soup(crown, (b) => {
      const rnd = makeRng(31), q = new V3();
      const balls = [[0.04, 0.32, 0, 0.5], [0.48, 0.12, 0.1, 0.38], [-0.44, 0.16, 0.12, 0.38], [0.06, 0.1, -0.4, 0.38], [0, 0.66, 0.02, 0.32]];
      for (const [x, y, z, r] of balls) b.add(BLOOM, M4([x, y, z], [r, r * 0.86, r]), (v) => mixc(pink, pinkL, 0.5 + 0.5 * v.y)); // soft round clouds of blossom
      for (let i = 0; i < 40; i++) { // and the flowers on them: round white blobs with a pink heart
        const [x, y, z, r] = balls[i % balls.length], a = rnd() * Math.PI * 2, e = rnd() * 1.2 - 0.2;
        q.set(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.86, Math.sin(a) * Math.cos(e)).multiplyScalar(r * 0.97).add(new V3(x, y, z));
        b.add(ICO, M4([q.x, q.y, q.z], [0.075, 0.06, 0.075], [0, a, 0]), (v) => (v.y > 0.6 ? pinkD : i % 4 ? white : pinkD));
      }
    });
    g.userData.tick = (o, t) => { const w = o.userData.shake ?? 0; crown.rotation.z = Math.sin(t * 0.8) * 0.015 + w * 0.05 * Math.sin(t * 18); crown.rotation.x = w * 0.04 * Math.sin(t * 15 + 1); if (w) o.userData.shake = Math.max(0, w - 0.02); };
    g.userData.poke = 'blossom';
    return g;
  },

  // ---- December 2026, the second wave: the Dilophosaurus' and the Therizinosaurus' favourite things ----

  /**
   * Dilophosaurus: five flat round stepping stones in a row, red, orange, yellow, green and blue. It hops along them and each
   * one lights up and sings a note, one step higher each (favourites.js). A tap sings the stone under the finger (Decor.poke
   * gets the finger's ray from the tap). Each stone has its own glow material: `userData.chime(i)`.
   */
  stones() {
    const g = new THREE.Group(), grass = col(0x6fae4f), mats = [], tops = [], light = new Float32Array(STONES.n);
    const cols = [0xff5a4e, 0xffa23a, 0xffd84a, 0x6fd06a, 0x5ab0ff].map(col), white = col(0xffffff);
    for (let i = 0; i < STONES.n; i++) {
      const st = new THREE.Group(), [x, z] = stoneXZ(i), c = cols[i], cd = mixc(c, col(0x3a3a3a), 0.25), cl = mixc(c, white, 0.35), R = STONES.r * (1 + 0.06 * Math.sin(i * 2.3)), H = STONES.h;
      st.position.set(x, 0, z); g.add(st);
      const mat = glowMat(); mats.push(mat); tops.push(st);
      soup(st, (b) => mound(b, [[R * 1.04, 0], [R, H * 0.6], [R * 0.86, H], [R * 0.5, H * 1.06]], 14, (r) => (r === 0 ? cd : r < 3 ? c : cl), (a) => 0.05 * Math.sin(a * 3 + i)), mat);
    }
    soup(g, (b) => { // a few tufts of grass between them
      for (let i = 0; i < STONES.n - 1; i++) { const [x0, z0] = stoneXZ(i), [x1, z1] = stoneXZ(i + 1), a = i * 2.1; frond(b, new V3((x0 + x1) / 2, 0, (z0 + z1) / 2 + (i % 2 ? 0.2 : -0.2)), new V3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), new V3(0, 0, 1), 0.16, 0.03, 0.4, grass, grass, 3); }
    });
    const wait = new Float32Array(STONES.n).fill(-1);
    g.userData.chime = (i, delay = 0) => { if (i >= 0 && i < STONES.n) { if (delay > 0) wait[i] = delay; else light[i] = 1; } }; // (delay: seconds, a run up the row)
    g.userData.lit = (i) => light[i];
    g.userData.tick = (o, t, dt) => {
      for (let i = 0; i < STONES.n; i++) {
        if (wait[i] >= 0) { wait[i] -= dt || 0.016; if (wait[i] < 0) light[i] = 1; }
        light[i] = Math.max(0, light[i] - (dt || 0.016) * 1.4);
        const k = light[i];
        mats[i].emissiveIntensity = 0.08 + 0.85 * k * k;
        tops[i].position.y = 0.035 * Math.sin(Math.min(1, (1 - k) * 4) * Math.PI) * (k > 0 ? 1 : 0);
        tops[i].scale.set(1 + 0.12 * k, 1 + 0.5 * k, 1 + 0.12 * k);
      }
    };
    g.userData.flat = true; g.userData.pickY = 0.05; g.userData.pickR = STONES.r + 0.12; g.userData.spots = Array.from({ length: STONES.n }, (_, i) => stoneXZ(i)); // (a finger on any stone)
    g.userData.dispose = () => mats.forEach((m) => m.dispose());
    g.userData.poke = 'stones';
    return g;
  },

  /**
   * Therizinosaurus: a little fruit tree with one long springy branch held out to the side (its own x), red fruit at the end.
   * It hooks the branch down with a claw (`userData.pull` 0 … 1, favourites.js), munches, lets go, and the branch boings back,
   * the leaves shiver. A tap: the branch boings by itself (`userData.pluck`).
   */
  fruittree() {
    const g = new THREE.Group();
    const bark = col(0x6b4a3a), barkL = col(0x8e6a55), leaf = col(0x4f9a3c), leafL = col(0x7cc556), leafD = col(0x3a7a2e), red = col(0xe8402e), redL = col(0xff7a5a), grass = col(0x6fae4f);
    const crown = new THREE.Group(); crown.position.y = FRUIT.top; g.add(crown);
    const branch = new THREE.Group(); branch.position.set(FRUIT.x0, FRUIT.y, 0); g.add(branch);
    soup(g, (b) => {
      trunk(b, new V3(0, 0, 0), FRUIT.top, 0.17, 0.09, new V3(-0.05, 0, 0), bark, barkL, 6, 7);
      for (const [x, z, a] of [[0.25, 0.2, 0.3], [-0.22, 0.25, 2.2], [0.05, -0.28, 4.1]]) frond(b, new V3(x, 0, z), new V3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), new V3(0, 0, 1), 0.2, 0.03, 0.4, grass, grass, 3);
    });
    soup(crown, (b) => {
      for (const [x, y, z, r] of [[0, 0.2, 0, 0.6], [-0.45, 0.05, 0.14, 0.42], [0.36, 0.1, -0.18, 0.42], [0.02, 0.6, 0.05, 0.38]]) b.add(LEAFY, M4([x, y, z], [r, r * 0.85, r]), (v) => (v.y > 0.5 ? leafL : v.y < -0.3 ? leafD : leaf));
      for (const [x, y, z] of [[0.36, 0.34, 0.4], [-0.42, 0.24, 0.45], [0.12, 0.05, 0.58], [-0.1, 0.55, 0.42]]) b.add(ICO, M4([x, y, z], [0.08, 0.08, 0.08]), (v) => (v.y > 0.4 ? redL : red)); // a few fruit in the crown
    });
    soup(branch, (b) => { // the branch, curving a little up to its tip, a tuft of leaves and three fruit hanging there
      stick(b, new V3(0, 0, 0), new V3(FRUIT.len * 0.55, 0.06, 0), 0.045, bark, barkL);
      stick(b, new V3(FRUIT.len * 0.55, 0.06, 0), new V3(FRUIT.len, 0.1, 0), 0.032, barkL, barkL);
      for (const [x, y, z, r] of [[FRUIT.len * 0.92, 0.17, 0, 0.17], [FRUIT.len * 0.7, 0.14, 0.08, 0.12]]) b.add(LEAFY, M4([x, y, z], [r, r * 0.7, r]), (v) => (v.y > 0.3 ? leafL : leaf));
      for (const [dx, dz] of [[0, 0.08], [0.08, -0.05], [-0.07, -0.04]]) {
        stick(b, new V3(FRUIT.len * 0.92 + dx, 0.08, dz), new V3(FRUIT.len * 0.92 + dx, -0.04, dz), 0.008, barkL, barkL);
        b.add(ICO, M4([FRUIT.len * 0.92 + dx, -0.1, dz], [0.075, 0.08, 0.075]), (v) => (v.y > 0.4 ? redL : red));
      }
    });
    let ang = 0, vel = 0, shiver = 0;
    g.userData.tick = (o, t, dt) => {
      const d = Math.min(0.05, dt || 0.016), pull = o.userData.pull;
      if (o.userData.pluck) { vel -= 3.2; o.userData.pluck = 0; shiver = 1; } // (a tap: down … and boing)
      if (pull != null) { ang += (-FRUIT.bend * pull - ang) * Math.min(1, d * 8); vel = 0; o.userData.held = true; }
      else {
        if (o.userData.held) { o.userData.held = false; shiver = 1; } // (let go: boing!)
        vel += (-70 * ang - 3.2 * vel) * d; ang += vel * d;
      }
      shiver = Math.max(0, shiver - d * 0.7);
      branch.rotation.z = ang + Math.sin(t * 1.1) * 0.01;
      crown.rotation.z = Math.sin(t * 0.8) * 0.012 + shiver * 0.06 * Math.sin(t * 21);
      crown.rotation.x = shiver * 0.04 * Math.sin(t * 17 + 1);
    };
    g.userData.tipY = () => FRUIT.y + Math.sin(ang) * FRUIT.len; // (the fruit at the tip, how high now)
    g.userData.pickY = 1.3; g.userData.pickR = 1.0; // (the trunk and the crown)
    g.userData.poke = 'fruittree'; g.userData.branchIn = true; // (Decor turns it so the branch points into the park)
    return g;
  },

  // ---- holiday gifts (src/holidays.js): they come the week round a holiday, outside the ladder ----
  /** A little Christmas tree: three green tiers, red, gold and blue baubles that twinkle (and glow at night), a gold star on top. */
  xmastree() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.1, 0.13, 0.4, 10), M(0x7a5230, { roughness: 0.9 }), [0, 0.2, 0]);
    const green = M(0x1f8a3f, { roughness: 0.8 }), tiers = [[0.78, 0.8, 0.72], [0.6, 0.72, 1.18], [0.4, 0.62, 1.6]];
    for (const [r, h, y] of tiers) add(g, new THREE.ConeGeometry(r, h, 16), green, [0, y, 0]);
    // own materials: they light up (the shared M() ones must not)
    const glowing = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.15, roughness: 0.3 });
    const baubles = [0xff3b4a, 0xffc21f, 0x3f8fff, 0xff6fd0].map(glowing), star = glowing(0xffd83a);
    let k = 0;
    tiers.forEach(([r, h, y], t) => {
      const n = 7 - t * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * 0.7, yy = y - h / 2 + 0.12, rr = r * (1 - 0.12 / h) * 0.96 + 0.03;
        add(g, sphere(0.075, 10, 8), baubles[k++ % baubles.length], [Math.cos(a) * rr, yy, Math.sin(a) * rr]);
      }
    });
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? 0.08 : 0.19; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    sg.translate(0, 0, -0.03);
    const top = add(g, sg, star, [0, 2.05, 0]);
    let flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      if (o.userData.kick) { o.userData.kick = 0; flash = 1; }
      flash = Math.max(0, flash - Math.min(dt, 0.05) * 0.8);
      baubles.forEach((m, i) => { m.emissiveIntensity = (0.12 + night * 0.75 + flash * 0.6) * (0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.6)); });
      star.emissiveIntensity = 0.3 + night * 0.9 + flash * 0.7;
      top.rotation.y = Math.sin(t * 0.8) * 0.5;
    };
    g.userData.dispose = () => { for (const m of baubles) m.dispose(); star.dispose(); };
    g.userData.poke = 'sparkle';
    return g;
  },

  /** A big round pumpkin with a friendly carved smile (round eyes, nothing scary); a candle inside makes the face glow at night. */
  pumpkin() {
    const g = new THREE.Group();
    const R = 0.46, SY = 0.78, rib = (a) => 1 - 0.07 * Math.pow(Math.abs(Math.sin(a * 4)), 0.6); // eight deep ribs
    const body = new THREE.SphereGeometry(R, 32, 18), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = rib(a); p.setXYZ(i, p.getX(i) * k, p.getY(i) * SY, p.getZ(i) * k); }
    body.computeVertexNormals();
    add(g, body, M(0xff8a1f, { roughness: 0.6 }), [0, R * SY, 0]);
    add(g, new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8), M(0x5c8a2e, { roughness: 0.8 }), [0.02, R * SY * 2 + 0.06, 0], [0, 0, -0.25]);
    add(g, sphere(0.09, 8, 6), M(0x6fbf3a, { roughness: 0.8 }), [0.14, R * SY * 2 - 0.02, 0.06], [0, 0.4, 0], [1.3, 0.3, 0.8]); // a leaf
    const face = new THREE.MeshStandardMaterial({ color: 0x4a2306, emissive: 0xffb02e, emissiveIntensity: 0, roughness: 0.9 });
    // the face lies on the skin: every piece is put just outside the pumpkin where it is
    const on = (x, y) => { const yy = y / (R * SY), r = Math.sqrt(Math.max(0, 1 - yy * yy)) * R; const a = Math.atan2(Math.sqrt(Math.max(0, r * r - x * x)), x); return Math.sqrt(Math.max(0, r * r - x * x)) * rib(a) + 0.004; };
    const cy = R * SY;
    for (const sd of [1, -1]) { const x = sd * 0.15, y = 0.1; add(g, sphere(0.065, 12, 8), face, [x, cy + y, on(x, y) - 0.02], [0, sd * 0.32, 0], [1, 1.15, 0.45]); }
    const pts = [];
    for (let i = 0; i <= 12; i++) { const x = -0.2 + (i / 12) * 0.4, y = -0.1 - 0.12 * Math.cos((x / 0.2) * Math.PI / 2); pts.push(new V3(x, cy + y, on(x, y) - 0.012)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.032, 6), face); // the big smile
    let flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      if (o.userData.kick) { o.userData.kick = 0; flash = 1; }
      flash = Math.max(0, flash - Math.min(dt, 0.05) * 0.9);
      face.emissiveIntensity = night * (1.1 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3)) + flash; // (a candle flickers)
    };
    g.userData.dispose = () => face.dispose();
    g.userData.poke = 'knock';
    return g;
  },

  // ---- Dutch holidays through the year (src/holidays.js) ----
  /** New Year: a dish piled high with oliebollen under powdered sugar; a tap puffs up the sugar. */
  oliebollen() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.5, 0.36, 0.08, 26), M(0xf4f6fa, { roughness: 0.35 }), [0, 0.04, 0]);
    add(g, new THREE.TorusGeometry(0.48, 0.025, 6, 30), M(0x3f6fd8, { roughness: 0.4 }), [0, 0.08, 0], [Math.PI / 2, 0, 0]);
    const ball = M(0xb8742e, { roughness: 0.85 }), sugar = M(0xffffff, { roughness: 1 }), raisin = M(0x4a2a1a, { roughness: 0.7 });
    const pile = [[0, 0.17, 0], [0.24, 0.16, 0.06], [-0.2, 0.16, 0.14], [0.04, 0.16, -0.24], [-0.16, 0.16, -0.16], [0.18, 0.16, -0.2], [0.06, 0.34, 0.02], [-0.08, 0.33, -0.08], [0.14, 0.32, 0.12], [0.02, 0.5, 0]];
    pile.forEach(([x, y, z], i) => {
      const r = 0.13 + (i % 3) * 0.01;
      add(g, fluffGeo(r, i), ball, [x, y, z]);
      add(g, sphere(r * 0.86, 12, 6), sugar, [x, y + r * 0.22, z], [0, i, 0], [1, 0.6, 1]); // (the sugar on top)
      add(g, sphere(0.022, 6, 4), raisin, [x + r * 0.7, y - r * 0.1, z + r * 0.55]);
    });
    g.userData.poke = 'dust';
    return g;
  },

  /** Three Kings: a big golden paper star on a pole, turning slowly; it lights up at night and spins when tapped. */
  kingstar() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.04, 0.05, 1.5, 8), M(0x8a5a32, { roughness: 0.9 }), [0, 0.75, 0]);
    add(g, new THREE.CylinderGeometry(0.2, 0.24, 0.08, 14), M(0x6b4a2c, { roughness: 0.9 }), [0, 0.04, 0]);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb81f, emissiveIntensity: 0.1, roughness: 0.35, metalness: 0.3 });
    const sh = new THREE.Shape();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? 0.17 : 0.42; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1 });
    sg.translate(0, 0, -0.04);
    const star = new THREE.Group(); star.position.y = 1.8; g.add(star);
    add(star, sg, gold);
    const ribbons = [0xe8303c, 0x3f8fff, 0x2fa84f].map((c) => M(c, { roughness: 0.6, side: THREE.DoubleSide }));
    ribbons.forEach((m, i) => add(g, new THREE.PlaneGeometry(0.06, 0.5), m, [Math.cos(i * 2.1) * 0.06, 1.33, Math.sin(i * 2.1) * 0.06], [0, i * 2.1, 0.12 * (i - 1)]));
    let spin = 0, flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      const d = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; spin = 14; flash = 1; }
      spin = Math.max(0, spin - d * 6); flash = Math.max(0, flash - d);
      star.rotation.y += d * (0.6 + spin);
      gold.emissiveIntensity = 0.1 + night * 0.9 + flash * 0.6;
    };
    g.userData.dispose = () => gold.dispose();
    g.userData.poke = 'glow';
    return g;
  },

  /** Palm Sunday: a palmpasen stick, a cross of sticks with green twigs, a garland of sweets and a bread rooster on the top. */
  palmstick() {
    const g = new THREE.Group();
    const wood = M(0xc8955a, { roughness: 0.85 });
    add(g, new THREE.CylinderGeometry(0.035, 0.045, 1.4, 8), wood, [0, 0.7, 0]);
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), wood, [0, 1.05, 0], [0, 0, Math.PI / 2]);
    add(g, new THREE.CylinderGeometry(0.18, 0.22, 0.08, 14), M(0x8a6238, { roughness: 0.9 }), [0, 0.04, 0]);
    const green = M(0x2f8f3f, { roughness: 0.85 });
    for (const sd of [1, -1]) for (let i = 0; i < 4; i++) add(g, fluffGeo(0.07, i), green, [sd * (0.12 + i * 0.08), 1.06, 0.02]); // box twigs along the arms
    const sweets = [0xff3b4a, 0xffd23f, 0x3f8fff, 0xff8a1f, 0x8a4fd8].map((c) => M(c, { roughness: 0.3 }));
    for (const sd of [1, -1]) for (let i = 0; i <= 8; i++) { const u = i / 8, x = sd * u * 0.38, y = 1.0 - Math.sin(u * Math.PI) * 0.18; add(g, sphere(0.035, 8, 6), sweets[i % 5], [x, y - 0.02, 0.05]); } // a garland hanging under each arm
    for (const sd of [1, -1]) add(g, sphere(0.06, 10, 8), M(0xff6f3a, { roughness: 0.5 }), [sd * 0.42, 0.98, 0]); // an orange on each end
    const bread = M(0xd9964a, { roughness: 0.8 }), cock = new THREE.Group(); cock.position.y = 1.52; g.add(cock); // the bread rooster
    add(cock, sphere(0.14, 14, 10), bread, [0, 0, 0], [0, 0, 0], [1.2, 0.9, 0.7]);
    add(cock, sphere(0.08, 12, 8), bread, [0.13, 0.13, 0]);
    add(cock, new THREE.ConeGeometry(0.03, 0.07, 6), M(0xffb02e), [0.22, 0.13, 0], [0, 0, -Math.PI / 2]);
    add(cock, sphere(0.035, 8, 6), M(0xe8303c), [0.13, 0.22, 0]);
    add(cock, sphere(0.1, 10, 8), bread, [-0.16, 0.08, 0], [0, 0, 0.6], [0.6, 1.2, 0.5]); // the tail
    for (const sd of [1, -1]) add(cock, sphere(0.012, 6, 4), M(0x2a1a10), [0.17, 0.15, sd * 0.05]);
    g.userData.poke = 'wobble';
    return g;
  },

  /** Liberation Day: the Dutch flag waving on a white pole with an orange pennant. */
  dutchflag() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.035, 0.045, 2.2, 10), M(0xf4f4f8, { roughness: 0.5 }), [0, 1.1, 0]);
    add(g, sphere(0.07, 12, 8), M(0xffcf3f, { metalness: 0.5, roughness: 0.3 }), [0, 2.24, 0]);
    add(g, new THREE.CylinderGeometry(0.22, 0.26, 0.1, 16), M(0x9aa3ad, { roughness: 0.7 }), [0, 0.05, 0]);
    const W = 1.0, H = 0.66, flag = new THREE.Group(); flag.position.y = 1.85; g.add(flag);
    // three stripes, each its own cloth (one cloth with vertex colours blurs them into pink and lilac)
    const stripes = [0xd8283a, 0xffffff, 0x1f4fb8].map((c, i) => {
      const geo = new THREE.PlaneGeometry(W, H / 3, 12, 1);
      geo.translate(W / 2 + 0.04, H / 3 - (i * H) / 3, 0);
      add(flag, geo, M(c, { roughness: 0.7, side: THREE.DoubleSide }));
      return { p: geo.attributes.position, geo, base: Float32Array.from(geo.attributes.position.array) };
    });
    const pen = add(g, new THREE.ConeGeometry(0.1, 0.7, 3), M(0xff7a00, { roughness: 0.7 }), [0.38, 1.4, 0], [0, 0, Math.PI / 2], [1, 1, 0.12]);
    let flap = 0, frame = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      if (o.userData.kick) { o.userData.kick = 0; flap = 1; }
      flap = Math.max(0, flap - Math.min(dt, 0.05) * 0.5);
      const sp = 3 + flap * 6, amp = 0.06 + flap * 0.06;
      const shade = (frame = (frame + 1) % 4) === 0; // (the light on the cloth every fourth frame: computeVertexNormals makes garbage)
      for (const { p, geo, base } of stripes) { for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 5 - t * sp) * amp * x); } p.needsUpdate = true; if (shade) geo.computeVertexNormals(); }
      pen.rotation.x = Math.sin(t * sp * 0.8) * 0.4;
    };
    g.userData.dispose = () => { for (const st of stripes) st.geo.dispose(); };
    g.userData.poke = 'swing';
    return g;
  },

  /** Mother's Day: a zinc bucket full of tulips, red, yellow, pink and orange. */
  tulips() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.34, 0.26, 0.5, 22, 1, true), M(0xaeb8c4, { metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }), [0, 0.25, 0]);
    add(g, new THREE.CylinderGeometry(0.26, 0.26, 0.03, 22), M(0x9aa4b0, { metalness: 0.6, roughness: 0.4 }), [0, 0.015, 0]);
    add(g, new THREE.TorusGeometry(0.34, 0.02, 6, 26), M(0xc4ccd6, { metalness: 0.6, roughness: 0.3 }), [0, 0.5, 0], [Math.PI / 2, 0, 0]);
    add(g, new THREE.CylinderGeometry(0.32, 0.32, 0.02, 22), M(0x5a3c22, { roughness: 1 }), [0, 0.44, 0]);
    const stem = M(0x3f9f3a, { roughness: 0.8 }), cols = [0xe8303c, 0xffd23f, 0xff6fae, 0xff8a1f, 0xffffff, 0xc58bff];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = i ? 0.18 + (i % 2) * 0.06 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.95 + ((i * 7) % 5) * 0.06, lean = r * 0.6;
      const f = new THREE.Group(); f.position.set(x, 0.44, z); f.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean); g.add(f);
      add(f, new THREE.CylinderGeometry(0.015, 0.018, h - 0.44, 6), stem, [0, (h - 0.44) / 2, 0]);
      add(f, sphere(0.06, 8, 6), stem, [0.04, 0.18, 0], [0, a, 0.5], [0.4, 2.2, 0.25]); // a leaf
      const head = M(cols[i % cols.length], { roughness: 0.5 });
      add(f, new THREE.SphereGeometry(0.085, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.75), head, [0, h - 0.44 + 0.07, 0], [0, 0, 0], [1, 1.35, 1]);
      for (let k = 0; k < 3; k++) { const b = (k / 3) * Math.PI * 2; add(f, new THREE.ConeGeometry(0.035, 0.09, 4), head, [Math.cos(b) * 0.05, h - 0.44 + 0.17, Math.sin(b) * 0.05]); } // the pointed tips
    }
    g.userData.poke = 'petals';
    return g;
  },

  /** Ascension Day: out early for a picnic (dauwtrappen): a checked blanket, a basket, a bottle of milk and a sandwich. */
  picnic() {
    const g = new THREE.Group(), n = 8, W = 1.3, geo = new THREE.PlaneGeometry(W, W, n, n).toNonIndexed();
    geo.rotateX(-Math.PI / 2);
    const cols = [], p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const u = Math.floor((cx / W + 0.5) * n), v = Math.floor((cz / W + 0.5) * n), c = new THREE.Color((u + v) % 2 ? 0xffffff : 0xe8303c);
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const cloth = new THREE.Mesh(geo, M(0xffffff, { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    cloth.position.y = 0.02; cloth.rotation.y = 0.3; cloth.receiveShadow = true; g.add(cloth);
    const wicker = M(0xc8955a, { roughness: 0.95 }), basket = new THREE.Group(); basket.position.set(-0.22, 0.02, -0.15); g.add(basket);
    add(basket, new THREE.BoxGeometry(0.46, 0.26, 0.32), wicker, [0, 0.13, 0]);
    add(basket, new THREE.BoxGeometry(0.48, 0.04, 0.34), M(0xa8743e, { roughness: 0.9 }), [0, 0.28, 0]);
    add(basket, new THREE.TorusGeometry(0.17, 0.02, 6, 16, Math.PI), M(0xa8743e, { roughness: 0.9 }), [0, 0.3, 0]);
    add(g, new THREE.CylinderGeometry(0.06, 0.07, 0.26, 12), M(0xffffff, { roughness: 0.3 }), [0.3, 0.15, -0.2]); // the milk
    add(g, new THREE.CylinderGeometry(0.035, 0.05, 0.06, 10), M(0x3f8fff, { roughness: 0.4 }), [0.3, 0.31, -0.2]);
    add(g, new THREE.BoxGeometry(0.24, 0.05, 0.18), M(0xf2c27a, { roughness: 0.9 }), [0.2, 0.05, 0.25], [0, 0.5, 0]); // a sandwich
    add(g, new THREE.BoxGeometry(0.22, 0.02, 0.16), M(0xffd23f, { roughness: 0.6 }), [0.2, 0.085, 0.25], [0, 0.5, 0]);
    add(g, new THREE.BoxGeometry(0.24, 0.05, 0.18), M(0xf2c27a, { roughness: 0.9 }), [0.2, 0.12, 0.25], [0, 0.5, 0]);
    add(g, sphere(0.08, 12, 8), M(0xe8303c, { roughness: 0.35 }), [-0.3, 0.09, 0.3]); // an apple
    g.userData.poke = 'warm';
    return g;
  },

  /** Pentecost: a Pinksterkroon, two crossed hoops wound with green and flowers, on a pole with a little flag. */
  pentecostcrown() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.04, 0.05, 1.3, 8), M(0xf4f4f8, { roughness: 0.5 }), [0, 0.65, 0]);
    add(g, new THREE.CylinderGeometry(0.2, 0.24, 0.08, 14), M(0x8a6238, { roughness: 0.9 }), [0, 0.04, 0]);
    const green = M(0x3f9f3a, { roughness: 0.8 }), crown = new THREE.Group(); crown.position.y = 1.3; g.add(crown);
    for (const a of [0, Math.PI / 2]) add(crown, new THREE.TorusGeometry(0.4, 0.045, 8, 28, Math.PI), green, [0, 0, 0], [0, a, 0]);
    add(crown, new THREE.TorusGeometry(0.4, 0.05, 8, 30), green, [0, 0, 0], [Math.PI / 2, 0, 0]);
    const fl = [0xff6fae, 0xffd23f, 0xffffff, 0xe8303c, 0xc58bff].map((c) => M(c, { roughness: 0.5 }));
    let k = 0;
    for (const a of [0, Math.PI / 2]) for (let i = 1; i < 8; i++) { const t = (i / 8) * Math.PI; add(crown, sphere(0.05, 8, 6), fl[k++ % 5], [Math.cos(t) * 0.4 * Math.cos(a), Math.sin(t) * 0.4, Math.cos(t) * 0.4 * Math.sin(a)]); }
    for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2; add(crown, sphere(0.05, 8, 6), fl[k++ % 5], [Math.cos(t) * 0.4, 0, Math.sin(t) * 0.4]); }
    const gold = M(0xffcf3f, { metalness: 0.55, roughness: 0.3 }); // little bells hang from the hoop (not eggs: a toddler would take them for dino eggs)
    const bell = new THREE.CylinderGeometry(0.02, 0.06, 0.09, 12, 1, true);
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((t) => { const x = Math.cos(t + 0.78) * 0.4, z = Math.sin(t + 0.78) * 0.4; add(crown, new THREE.CylinderGeometry(0.004, 0.004, 0.14, 4), M(0xffffff), [x, -0.07, z]); add(crown, bell, M(0xffcf3f, { metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide }), [x, -0.17, z]); add(crown, sphere(0.022, 8, 6), gold, [x, -0.22, z]); });
    add(crown, new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6), M(0xf4f4f8), [0, 0.55, 0]);
    add(crown, new THREE.ConeGeometry(0.09, 0.26, 3), M(0xff7a00, { roughness: 0.7 }), [0.13, 0.62, 0], [0, 0, Math.PI / 2], [1, 1, 0.15]);
    g.userData.tick = (o, t) => { crown.rotation.y = Math.sin(t * 0.5) * 0.25; };
    g.userData.poke = 'petals';
    return g;
  },

  /** Keti Koti, the festival of freedom: two poles with a long line of bright little flags that flutter in the wind. */
  bunting() {
    const g = new THREE.Group(), wood = M(0xc8955a, { roughness: 0.85 }), S = 0.75;
    for (const sd of [1, -1]) { add(g, new THREE.CylinderGeometry(0.035, 0.045, 1.5, 8), wood, [sd * S, 0.75, 0]); add(g, sphere(0.06, 10, 8), M(0xffd23f, { roughness: 0.4 }), [sd * S, 1.53, 0]); }
    const rope = [], n = 9;
    for (let i = 0; i <= 20; i++) { const u = i / 20; rope.push(new V3(-S + u * 2 * S, 1.42 - Math.sin(u * Math.PI) * 0.28, 0)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope), 30, 0.008, 4), M(0xffffff, { roughness: 0.6 }));
    const cols = [0xe8303c, 0xffd23f, 0x2fa84f, 0xff8a1f, 0x3f8fff, 0xff6fae].map((c) => M(c, { roughness: 0.7, side: THREE.DoubleSide }));
    const tri = new THREE.Shape(); tri.moveTo(-0.09, 0); tri.lineTo(0.09, 0); tri.lineTo(0, -0.24); tri.lineTo(-0.09, 0);
    const tg = new THREE.ShapeGeometry(tri), flags = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, pv = new THREE.Group(); pv.position.set(-S + u * 2 * S, 1.42 - Math.sin(u * Math.PI) * 0.28, 0); g.add(pv);
      add(pv, tg, cols[i % cols.length]); flags.push(pv);
    }
    let flap = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      if (o.userData.kick) { o.userData.kick = 0; flap = 1; }
      flap = Math.max(0, flap - Math.min(dt, 0.05) * 0.6);
      flags.forEach((f, i) => { f.rotation.x = Math.sin(t * (2.2 + flap * 5) + i * 0.8) * (0.25 + flap * 0.5); });
    };
    g.userData.poke = 'swing';
    return g;
  },

  /** Animal Day: a treat for the animals (the dinosaurs too): a big cake with a bone on top and one candle. */
  petcake() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.46, 0.46, 0.04, 26), M(0xf4f6fa, { roughness: 0.35 }), [0, 0.02, 0]);
    add(g, new THREE.CylinderGeometry(0.36, 0.36, 0.32, 26), M(0xc8955a, { roughness: 0.8 }), [0, 0.2, 0]);
    add(g, new THREE.CylinderGeometry(0.37, 0.37, 0.06, 26), M(0xff8fb8, { roughness: 0.5 }), [0, 0.37, 0]); // icing
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; add(g, sphere(0.05, 8, 6), M(0xff8fb8, { roughness: 0.5 }), [Math.cos(a) * 0.35, 0.33, Math.sin(a) * 0.35], [0, 0, 0], [1, 1.4, 1]); } // drips
    const bone = new THREE.Group(); bone.position.set(0, 0.45, 0); bone.rotation.y = 0.5; g.add(bone);
    const white = M(0xfff8ea, { roughness: 0.6 });
    add(bone, new THREE.CylinderGeometry(0.045, 0.045, 0.36, 10), white, [0, 0, 0], [0, 0, Math.PI / 2]);
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(bone, sphere(0.06, 10, 8), white, [sx * 0.19, 0, sz * 0.045]);
    const sprinkles = [0x3f8fff, 0xffd23f, 0x2fa84f, 0xffffff];
    for (let i = 0; i < 16; i++) { const a = i * 2.39, r = 0.1 + (i % 4) * 0.06; add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.04, 4), M(sprinkles[i % 4]), [Math.cos(a) * r, 0.405, Math.sin(a) * r], [Math.PI / 2, a, 0]); }
    add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), M(0x3f8fff, { roughness: 0.4 }), [0.18, 0.49, -0.12]);
    const flame = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa21f, emissiveIntensity: 0.8, roughness: 0.4 });
    const fl = add(g, sphere(0.03, 8, 6), flame, [0.18, 0.61, -0.12], [0, 0, 0], [1, 1.7, 1]);
    g.userData.tick = (o, t, dt, night = 0) => { fl.scale.y = 1.7 + Math.sin(t * 11) * 0.25; flame.emissiveIntensity = 0.8 + night * 0.8; };
    g.userData.dispose = () => flame.dispose();
    g.userData.poke = 'warm';
    return g;
  },

  /** St Martin: a round paper lantern (a smiling moon on it) hanging from a stick; it swings, and glows at night. */
  lampion() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.03, 0.04, 1.5, 8), M(0x8a5a32, { roughness: 0.9 }), [0, 0.75, 0], [0, 0, -0.18]);
    add(g, new THREE.CylinderGeometry(0.2, 0.24, 0.08, 14), M(0x6b4a2c, { roughness: 0.9 }), [0, 0.04, 0]);
    add(g, sphere(0.04, 8, 6), M(0xe8303c), [0.27, 1.49, 0]);
    const paper = new THREE.MeshStandardMaterial({ color: 0xffa21f, emissive: 0xff8a1f, emissiveIntensity: 0.05, roughness: 0.8 });
    const face = new THREE.MeshStandardMaterial({ color: 0xfff2a8, emissive: 0xffe27a, emissiveIntensity: 0.05, roughness: 0.8 });
    const hang = new THREE.Group(); hang.position.set(0.27, 1.47, 0); g.add(hang);
    add(hang, new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), M(0x2a2a2a), [0, -0.15, 0]);
    const ball = new THREE.SphereGeometry(0.26, 24, 16), bp = ball.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), k = 1 - 0.06 * Math.abs(Math.sin(y * 40)); bp.setX(i, bp.getX(i) * k); bp.setZ(i, bp.getZ(i) * k); } // the paper's folds
    ball.computeVertexNormals();
    add(hang, ball, paper, [0, -0.55, 0], [0, 0, 0], [1, 0.85, 1]);
    for (const y of [-0.33, -0.77]) add(hang, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), M(0x3f8fff, { roughness: 0.5 }), [0, y, 0]);
    add(hang, moonFace(), face, [0.05, -0.55, 0.24]);
    let push = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      if (o.userData.kick) { o.userData.kick = 0; push = 1; }
      push = Math.max(0, push - Math.min(dt, 0.05) * 0.5);
      hang.rotation.z = Math.sin(t * 1.6) * (0.06 + push * 0.4);
      paper.emissiveIntensity = 0.05 + night * (0.85 + 0.1 * Math.sin(t * 8) * Math.sin(t * 5.1)) + push * 0.4;
      face.emissiveIntensity = 0.05 + night * 0.9 + push * 0.4;
    };
    g.userData.dispose = () => { paper.dispose(); face.dispose(); };
    g.userData.poke = 'glow';
    return g;
  },

  /** Sinterklaas: a big wooden clog put out for him, with a carrot for his horse sticking out (and a few pepernoten). */
  shoe() {
    const g = new THREE.Group();
    const wood = M(0xffd23f, { roughness: 0.6 }), dark = M(0xe8a21f, { roughness: 0.6 });
    // a clog: a long rounded body with a flat sole, the toe pointing up a little at the front
    const body = new THREE.SphereGeometry(1, 28, 16), bp = body.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      y = Math.max(y, -0.55); // the flat sole
      const front = Math.max(0, x); // (towards the toe it narrows and lifts)
      bp.setXYZ(i, x * 0.42, y * 0.2 + 0.2 + front * front * 0.12, z * 0.2 * (1 - front * 0.35));
    }
    body.computeVertexNormals();
    add(g, body, wood);
    add(g, sphere(1, 18, 10), M(0x5a3a1e, { roughness: 1 }), [-0.13, 0.37, 0], [0, 0, 0.08], [0.17, 0.03, 0.13]); // the dark opening
    add(g, new THREE.TorusGeometry(1, 0.15, 6, 22), dark, [-0.13, 0.37, 0], [Math.PI / 2, 0.08, 0], [0.17, 0.13, 0.17]);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(g, sphere(0.03, 8, 6), M(0xe8303c), [0.16 + Math.cos(a) * 0.045, 0.26 + Math.sin(a) * 0.045, 0.17]); } // a painted flower on the side
    add(g, sphere(0.025, 8, 6), M(0x3f8fff), [0.16, 0.26, 0.185]);
    const carrot = new THREE.Group(); carrot.position.set(-0.13, 0.36, 0); carrot.rotation.set(0.25, 0, 0.5); g.add(carrot);
    add(carrot, new THREE.ConeGeometry(0.06, 0.42, 10), M(0xff7a1f, { roughness: 0.6 }), [0, 0.12, 0], [Math.PI, 0, 0]);
    for (let i = 0; i < 3; i++) add(carrot, new THREE.ConeGeometry(0.025, 0.18, 4), M(0x3f9f3a), [Math.cos(i * 2.1) * 0.02, 0.4, Math.sin(i * 2.1) * 0.02], [Math.cos(i * 2.1) * 0.4, 0, Math.sin(i * 2.1) * 0.4]);
    const nut = M(0xa8642e, { roughness: 0.9 });
    [[0.4, 0.3], [0.55, -0.2], [-0.45, 0.35], [0.1, -0.4], [-0.3, -0.35]].forEach(([x, z], i) => add(g, sphere(0.04, 8, 6), nut, [x, 0.03, z], [i, 0, 0], [1, 0.75, 1]));
    g.userData.poke = 'knock';
    return g;
  },

  /** The Sugar Feast and the Feast of the Sacrifice: a golden lantern with coloured windows and a crescent moon on top; it glows at night. */
  crescentlantern() {
    const g = new THREE.Group();
    const gold = M(0xe8b32f, { metalness: 0.6, roughness: 0.3 });
    const glass = [0x3fd0c8, 0xff6fae, 0xffd23f, 0x8a6fff, 0x3fd0c8, 0xff6fae].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.3, transparent: true, opacity: 0.85 }));
    add(g, new THREE.CylinderGeometry(0.22, 0.28, 0.08, 6), gold, [0, 0.04, 0]);
    add(g, new THREE.CylinderGeometry(0.2, 0.22, 0.05, 6), gold, [0, 0.1, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6, r = 0.2 * Math.cos(Math.PI / 6);
      add(g, new THREE.PlaneGeometry(0.2, 0.46), glass[i], [Math.sin(a) * r, 0.36, Math.cos(a) * r], [0, a, 0]);
      add(g, new THREE.BoxGeometry(0.025, 0.48, 0.025), gold, [Math.sin(a + Math.PI / 6) * 0.2, 0.36, Math.cos(a + Math.PI / 6) * 0.2]);
    }
    const light = new THREE.MeshStandardMaterial({ color: 0xfff2a8, emissive: 0xffd23f, emissiveIntensity: 0.2, roughness: 0.4 });
    add(g, sphere(0.07, 10, 8), light, [0, 0.33, 0], [0, 0, 0], [1, 1.4, 1]);
    add(g, new THREE.ConeGeometry(0.26, 0.26, 6), gold, [0, 0.72, 0]);
    add(g, sphere(0.04, 8, 6), gold, [0, 0.87, 0]);
    const ms = new THREE.Shape(), n = 16, R = 0.16;
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (i / n) * Math.PI; ms[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); }
    for (let i = n - 1; i > 0; i--) { const a = Math.PI / 2 + (i / n) * Math.PI; ms.lineTo(Math.cos(a) * R * 0.45 + R * 0.12, Math.sin(a) * R * 0.85); }
    const mg = new THREE.ExtrudeGeometry(ms, { depth: 0.03, bevelEnabled: false });
    mg.translate(0.04, 0, -0.015);
    const moon = add(g, mg, gold, [0, 1.04, 0], [0, 0, -0.4]);
    add(g, new THREE.TorusGeometry(0.07, 0.012, 6, 14), gold, [0, 0.93, 0]);
    let flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      if (o.userData.kick) { o.userData.kick = 0; flash = 1; }
      flash = Math.max(0, flash - Math.min(dt, 0.05));
      const f = 1 + 0.08 * Math.sin(t * 7) * Math.sin(t * 4.3);
      glass.forEach((m) => { m.emissiveIntensity = (0.05 + night * 0.7 + flash * 0.5) * f; });
      light.emissiveIntensity = (0.2 + night * 1.2 + flash) * f;
      moon.rotation.y = Math.sin(t * 0.7) * 0.4;
    };
    g.userData.dispose = () => { for (const m of glass) m.dispose(); light.dispose(); };
    g.userData.poke = 'glow';
    return g;
  },

  /** The Sugar Feast: a cake stand piled with colourful sweets and dates. */
  sweets() {
    const g = new THREE.Group(), gold = M(0xe8b32f, { metalness: 0.5, roughness: 0.3 });
    add(g, new THREE.CylinderGeometry(0.16, 0.22, 0.06, 18), gold, [0, 0.03, 0]);
    add(g, new THREE.CylinderGeometry(0.04, 0.06, 0.3, 10), gold, [0, 0.2, 0]);
    add(g, new THREE.CylinderGeometry(0.46, 0.4, 0.05, 26), gold, [0, 0.37, 0]);
    add(g, new THREE.TorusGeometry(0.46, 0.025, 6, 30), gold, [0, 0.4, 0], [Math.PI / 2, 0, 0]);
    const cols = [0xff6fae, 0x3fd0c8, 0xffd23f, 0xffffff, 0xc58bff, 0x7cf03a].map((c) => M(c, { roughness: 0.35 })), date = M(0x6b3a1a, { roughness: 0.5 });
    let k = 0;
    for (const [r, y, n] of [[0.32, 0.45, 11], [0.17, 0.53, 6], [0, 0.6, 1]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (k % 4 === 3) add(g, sphere(0.06, 10, 8), date, [x, y, z], [0, a, 0], [1.6, 0.8, 0.8]);
      else add(g, sphere(0.065, 10, 8), cols[k % cols.length], [x, y, z], [0, 0, 0], [1, 0.8, 1]);
      k++;
    }
    g.userData.poke = 'pop';
    return g;
  },

  /** Divali, the festival of lights: little clay lamps (diyas) round a bright flower pattern on the ground; their flames glow at night. */
  diyas() {
    const g = new THREE.Group();
    const cols = [0xff3b6a, 0xffd23f, 0xff8a1f, 0x3fc8e8, 0x8a4fd8];
    cols.forEach((c, i) => add(g, new THREE.CylinderGeometry(0.62 - i * 0.12, 0.62 - i * 0.12, 0.012, 24 - i * 2), M(c, { roughness: 0.9 }), [0, 0.006 + i * 0.004, 0], [0, i * 0.3, 0])); // the rangoli
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(g, sphere(0.1, 10, 6), M(cols[i % 2 ? 1 : 0], { roughness: 0.9 }), [Math.cos(a) * 0.62, 0.008, Math.sin(a) * 0.62], [0, -a, 0], [1.4, 0.06, 0.7]); } // petals round it
    const clay = M(0xc25a2a, { roughness: 0.85 }), flames = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3, r = 0.42, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const lamp = new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      add(g, lamp, M(0xc25a2a, { roughness: 0.85, side: THREE.DoubleSide }), [x, 0.12, z], [0, a, 0], [1.3, 0.9, 1]);
      add(g, new THREE.ConeGeometry(0.035, 0.07, 6), clay, [x + Math.cos(a) * 0.13, 0.11, z + Math.sin(a) * 0.13], [0, 0, 0], [1, 1, 1]);
      const m = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa21f, emissiveIntensity: 0.6, roughness: 0.4 });
      flames.push([add(g, new THREE.ConeGeometry(0.035, 0.12, 8), m, [x + Math.cos(a) * 0.13, 0.2, z + Math.sin(a) * 0.13]), m]);
    }
    let flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      if (o.userData.kick) { o.userData.kick = 0; flash = 1; }
      flash = Math.max(0, flash - Math.min(dt, 0.05));
      flames.forEach(([f, m], i) => { f.scale.set(1, 1 + 0.25 * Math.sin(t * 10 + i * 2) + flash * 0.6, 1); m.emissiveIntensity = 0.6 + night * 1.0 + flash; });
    };
    g.userData.dispose = () => { for (const [, m] of flames) m.dispose(); };
    g.userData.poke = 'glow';
    return g;
  },

  // ---- the games' prizes (src/prizes.js): the tenth game of a kind played well, outside the ladder ----
  /**
   * Hide and seek's prize: a round leafy bush with a pair of big eyes peeking out of its leaves (now and then they blink and
   * look round). A tap: the leaves rustle, and the little green dinosaur the eyes belong to pops its head up out of the top,
   * "boo!", giggles, and ducks back in (its peeking eyes come back).
   */
  peekbush() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.2); g.add(w);
    const hash = (x) => { const h = Math.sin(x * 12.9898) * 43758.5453; return h - Math.floor(h); };
    const L = [col(0x4f9a3c), col(0x6fbf4a), col(0x3a8a32), col(0x5aae42)];
    const leaves = new THREE.Group(); w.add(leaves);
    soup(leaves, (b) => {
      for (const [x, y, z, r, k] of [[0, 0.4, 0, 0.44, 0], [0.32, 0.3, 0.06, 0.3, 1], [-0.33, 0.29, 0.05, 0.3, 2], [0.18, 0.58, -0.12, 0.3, 3], [-0.2, 0.6, -0.08, 0.28, 1], [0.24, 0.24, 0.27, 0.24, 2], [-0.25, 0.24, 0.26, 0.24, 3], [0, 0.7, 0.02, 0.24, 0]]) b.add(LEAFY, M4([x, y, z], [r, r * 0.92, r]), (v, i) => L[(k + Math.floor(i / 9)) % 4]);
    });
    const white = M(0xffffff, { roughness: 0.3 }), black = M(0x1c1f26, { roughness: 0.3 }), green = M(0x7cc94e, { roughness: 0.6 }), greenD = M(0x5aa83c, { roughness: 0.6 });
    // the eyes peeking out of the front leaves (pupils that look round, lids that blink: the eye's own scale)
    const peek = new THREE.Group(); peek.position.set(0, 0.47, 0.38); w.add(peek);
    const pupils = [];
    for (const sd of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(sd * 0.13, 0, 0); peek.add(eye);
      add(eye, sphere(0.115, 16, 12), white, [0, 0, 0], [0, 0, 0], [1, 1.15, 0.8]);
      pupils.push(add(eye, sphere(0.062, 12, 10), black, [0, -0.01, 0.07]));
    }
    // the head that pops up out of the top: round, green, a snout, two eyes and a smile
    const head = new THREE.Group(); head.position.set(0, 0.6, 0.05); w.add(head);
    add(head, sphere(0.2, 18, 14), green, [0, 0, 0], [0, 0, 0], [1, 0.95, 1]);
    add(head, sphere(0.13, 14, 10), green, [0, -0.05, 0.16], [0, 0, 0], [1.05, 0.8, 1]);
    for (const sd of [-1, 1]) {
      add(head, sphere(0.065, 12, 10), white, [sd * 0.09, 0.08, 0.15]);
      add(head, sphere(0.035, 10, 8), black, [sd * 0.09, 0.08, 0.205]);
      add(head, sphere(0.016, 6, 5), greenD, [sd * 0.04, -0.01, 0.285]); // the nostrils
    }
    add(head, new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), black, [0, -0.08, 0.26], [0, 0, Math.PI]); // the smile
    head.visible = false;
    let popT = 9, look = 0, lookTo = 0, lookT = 2, blinkT = 3, shake = 0;
    g.userData.pops = 0; // (tests)
    g.userData.up = () => head.visible && head.position.y > 0.8;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (popT > 1.2) { popT = 0; o.userData.pops++; } shake = 1; }
      popT += dt; shake = Math.max(0, shake - dt * 1.6);
      // up in 0.25 s, a moment up there (a little bob), down again; the peeking eyes away meanwhile
      const u = popT < 0.25 ? popT / 0.25 : popT < 1.6 ? 1 : popT < 1.9 ? 1 - (popT - 1.6) / 0.3 : 0;
      const e = u * u * (3 - 2 * u);
      head.visible = e > 0.02;
      head.position.y = 0.55 + e * 0.5 + (u === 1 ? 0.02 * Math.sin(popT * 14) : 0);
      head.rotation.z = u === 1 ? 0.12 * Math.sin(popT * 7) : 0;
      peek.visible = e < 0.05;
      leaves.rotation.z = shake * 0.06 * Math.sin(popT * 40); leaves.rotation.x = shake * 0.04 * Math.cos(popT * 33);
      // the peeking eyes look round now and then, and blink
      if ((lookT -= dt) <= 0) { lookT = 1.5 + 2.5 * hash(t); lookTo = (hash(t + 7.3) - 0.5) * 0.06; } // (a hash of the clock, never the game's random numbers: same-park.test)
      look += (lookTo - look) * Math.min(1, dt * 8);
      for (const p of pupils) p.position.x = look;
      if ((blinkT -= dt) <= 0) blinkT = 2.5 + 3 * hash(t + 3.1);
      peek.scale.y = blinkT < 0.12 ? 0.15 : 1;
    };
    g.userData.poke = 'peekbush';
    g.userData.pickY = 0.45;
    return g;
  },

  /**
   * The jigsaw's prize: a rug of four big jigsaw pieces, red, blue, yellow and green, lying flat on the grass, put together.
   * A tap: one after another they hop up and settle with a click.
   */
  puzzlerug() {
    const g = new THREE.Group();
    const S = 0.56, H = 0.045, cols = [0xe8423c, 0x3a7ee0, 0xffc928, 0x5abf4a];
    // an edge from p to q with a knob (+1, out to the left of the way), a hole (-1) or straight (0): the classic round knob on a neck
    const edge = (sh, p, q, k) => {
      const dx = q[0] - p[0], dy = q[1] - p[1], nx = -dy, ny = dx; // (left of the way, as long as the edge)
      const at = (u, v) => [p[0] + dx * u + nx * v * k, p[1] + dy * u + ny * v * k];
      if (!k) { sh.lineTo(...q); return; }
      sh.lineTo(...at(0.38, 0));
      for (let i = 1; i <= 16; i++) { const a = Math.PI * 1.25 - (i / 16) * Math.PI * 1.5; sh.lineTo(...at(0.5 + 0.17 * Math.cos(a), 0.12 + 0.17 * Math.sin(a))); }
      sh.lineTo(...q);
    };
    // pieces at (ix, iz) in a 2 × 2; the joints: the left piece's knob into the right one, the back piece's into the front one
    const pieces = [];
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([ix, iz], i) => {
      const x0 = (ix - 1) * S, y0 = (iz - 1) * S, x1 = x0 + S, y1 = y0 + S; // (shape coordinates: x along x, y along −z)
      const sh = new THREE.Shape(); sh.moveTo(x0, y0);
      // counter-clockwise: bottom (y0), right (x1), top (y1), left (x0); outward is to the right of the way, so "out" is k = -1
      edge(sh, [x0, y0], [x1, y0], iz === 1 ? 1 : 0); // (the bottom edge of a back piece meets the front piece: its hole)
      edge(sh, [x1, y0], [x1, y1], ix === 0 ? -1 : 0); // (the left piece's knob, out to the right)
      edge(sh, [x1, y1], [x0, y1], iz === 0 ? -1 : 0); // (a front piece's knob, out to the back)
      edge(sh, [x0, y1], [x0, y0], ix === 1 ? 1 : 0); // (the right piece's hole)
      const geo = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 4 });
      geo.rotateX(-Math.PI / 2); // (the shape's y becomes −z, its depth up)
      const p = new THREE.Group(); g.add(p);
      const m = add(p, geo, M(cols[i], { roughness: 0.75 }), [0, 0.012, 0]);
      m.receiveShadow = true;
      // a little dinosaur footprint on each piece, in white (the game's own pictures are dinosaurs)
      const cx = (x0 + x1) / 2, cz = -(y0 + y1) / 2, wm = M(0xffffff, { roughness: 0.8, transparent: true, opacity: 0.85 });
      add(p, new THREE.CircleGeometry(0.075, 14), wm, [cx, H + 0.03, cz + 0.03], [-Math.PI / 2, 0, 0]).castShadow = false;
      for (const k of [-1, 0, 1]) add(p, new THREE.CircleGeometry(0.032, 10), wm, [cx + k * 0.07, H + 0.031, cz - 0.08 + Math.abs(k) * 0.03], [-Math.PI / 2, 0, 0]).castShadow = false;
      pieces.push(p);
    });
    let T = 9;
    g.userData.hops = 0; // (tests)
    g.userData.hop = () => Math.max(...pieces.map((p) => p.position.y));
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (T > 0.6) { T = 0; o.userData.hops++; } }
      T += dt;
      pieces.forEach((p, i) => { const u = (T - i * 0.14) / 0.32; p.position.y = u > 0 && u < 1 ? 0.14 * Math.sin(u * Math.PI) : 0; p.rotation.z = u > 0 && u < 1 ? 0.08 * Math.sin(u * Math.PI * 2) : 0; });
    };
    g.userData.poke = 'puzzlerug';
    g.userData.low = true; // (it is flat: the pocket picture shows it from above, a finger anywhere on it)
    return g;
  },

  /**
   * Copy the song's prize: a little bell tree: a round green tree whose branches hold big bells in the song's stone colours
   * (red, orange, green, blue, purple). A tap: the bells swing one after another and ring a little tune up the scale.
   */
  belltree() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.35); g.add(w);
    const bark = col(0x8a5a32), barkD = col(0x6e4426), L = [col(0x4fae4a), col(0x6fc75a), col(0x3f9a40)];
    soup(w, (b) => {
      b.add(new THREE.CylinderGeometry(0.07, 0.1, 0.62, 10), M4([0, 0.31, 0], [1, 1, 1]), (v) => (v.y > 0 ? bark : barkD)); // the trunk
      b.add(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 14), M4([0, 0.03, 0], [1, 1, 1]), () => barkD); // its foot
      for (const [x, y, z, r, k] of [[0, 0.88, 0, 0.36, 0], [0.24, 0.78, 0.06, 0.24, 1], [-0.25, 0.78, 0.04, 0.24, 2], [0.04, 1.08, -0.04, 0.24, 1], [0.02, 0.78, 0.25, 0.22, 2], [0, 0.78, -0.24, 0.22, 0]]) b.add(LEAFY, M4([x, y, z], [r, r * 0.9, r]), (v, i) => L[(k + Math.floor(i / 11)) % 3]);
    });
    const gold = M(0xffc928, { metalness: 0.55, roughness: 0.28 });
    const RIB = [0xff5a4e, 0xff9a3c, 0x6fd06a, 0x5ab0ff, 0xa77bff]; // (the song's stones: red, orange, green, blue, purple)
    const bells = [];
    RIB.forEach((c, i) => {
      const a = (i / RIB.length) * Math.PI * 2 + Math.PI / 2, r = 0.36, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9; // (the first one at the front)
      const piv = new THREE.Group(); piv.position.set(x, 0.7 - (i % 2) * 0.05, z); w.add(piv);
      add(piv, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5), gold, [0, -0.05, 0]); // its golden string
      const prof = [[0.001, 0.012], [0.03, 0.01], [0.055, -0.01], [0.075, -0.05], [0.085, -0.1], [0.11, -0.14], [0.125, -0.165], [0.118, -0.18], [0.001, -0.16]].map(([rr, y]) => new THREE.Vector2(rr, y));
      add(piv, new THREE.LatheGeometry(prof, 20), M(c, { roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide }), [0, -0.1, 0]);
      add(piv, sphere(0.022, 8, 6), gold, [0, -0.095, 0]); // the knob on top
      add(piv, sphere(0.032, 8, 6), gold, [0, -0.285, 0]); // the clapper
      bells.push({ piv, ph: i * 1.3, kick: -9 });
    });
    let T = 9;
    g.userData.rings = 0; // (tests)
    g.userData.swing = () => Math.max(...bells.map((b) => Math.abs(b.piv.rotation.x) + Math.abs(b.piv.rotation.z)));
    g.userData.tick = (o, t, dt = 0.016, night = 0, wind = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; T = 0; o.userData.rings++; }
      T += dt;
      bells.forEach((b, i) => {
        const s = T - i * 0.16, k = s > 0 ? Math.exp(-s * 2.2) : 0; // (each its turn, as its note rings: poke())
        const breeze = 0.04 + wind * 0.1;
        b.piv.rotation.x = breeze * Math.sin(t * 1.7 + b.ph) + k * 0.5 * Math.sin(s * 11);
        b.piv.rotation.z = breeze * 0.6 * Math.cos(t * 1.3 + b.ph) + k * 0.25 * Math.cos(s * 9);
      });
    };
    g.userData.poke = 'belltree';
    g.userData.pickY = 0.8;
    return g;
  },

  /**
   * Connect four's prize: a big four-in-a-row tower: the game's blue frame standing up on its two feet, five columns and
   * five rows, with his yellow counters and its red ones in it, and his four in a row across the bottom shining. A tap: a
   * yellow counter drops in at the top with a clack, the row of four flashes, and the counter is gone again.
   */
  fourtower() {
    const g = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(1.05); g.add(w);
    const N = 5, C = 0.2, R = 0.075, W = N * C + 0.08, H = N * C + 0.08, D = 0.09, y0 = 0.16; // columns and rows, a cell, a counter
    const blue = M(0x2f6fd6, { roughness: 0.45 }), blueD = M(0x1d4fa8, { roughness: 0.5 });
    // the frame: a board with round holes (a shape with holes), between two posts on wide feet
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.lineTo(-W / 2, 0);
    const cell = (c, r) => [(c - (N - 1) / 2) * C, 0.04 + (r + 0.5) * C];
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) { const p = new THREE.Path(), [x, y] = cell(c, r); p.absarc(x, y, R * 1.12, 0, Math.PI * 2, true); sh.holes.push(p); }
    const board = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 });
    board.translate(0, y0, -D / 2);
    add(w, board, blue);
    for (const sd of [-1, 1]) {
      add(w, new THREE.BoxGeometry(0.07, H + y0 + 0.06, D + 0.05), blueD, [sd * (W / 2 + 0.03), (H + y0 + 0.06) / 2, 0]); // a post
      add(w, new THREE.BoxGeometry(0.12, 0.07, 0.42), blueD, [sd * (W / 2 + 0.03), 0.035, 0]); // its foot
    }
    // the counters in it: his yellow, its red (rows from the bottom); his four in a row across the bottom shines
    const HIS = 0xffd21f, ITS = 0xcc1f4a;
    const grid = ['YYYYR', 'RRYR.', 'YR.R.', 'R....', '.....'];
    const shine = new THREE.MeshStandardMaterial({ color: HIS, roughness: 0.35, emissive: 0xffc21f, emissiveIntensity: 0.15 });
    const disc = new THREE.CylinderGeometry(R, R, D * 0.75, 20);
    grid.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const [x, y] = cell(c, r);
      add(w, disc, ch === 'Y' ? (r === 0 && c < 4 ? shine : M(HIS, { roughness: 0.35 })) : M(ITS, { roughness: 0.35 }), [x, y0 + y, 0], [Math.PI / 2, 0, 0]);
    }));
    // the counter that drops in when tapped (its column: the empty middle one, from the top)
    const drop = add(w, disc, M(HIS, { roughness: 0.35 }), [cell(2, 4)[0], y0 + H + 0.2, 0], [Math.PI / 2, 0, 0]);
    drop.visible = false;
    let T = 9;
    g.userData.drops = 0; // (tests)
    g.userData.glow = () => shine.emissiveIntensity;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; if (T > 1) { T = 0; o.userData.drops++; } }
      const was = T;
      T += dt;
      // it falls from over the top into the free hole of the middle column (row 2), stays a moment, and fades out of sight
      const top = y0 + H + 0.2, to = y0 + cell(2, 2)[1];
      drop.visible = T < 1.6;
      drop.position.y = T < 0.35 ? top - (top - to) * (T / 0.35) ** 2 : to;
      if (was < 0.35 && T >= 0.35) o.userData.sfx = 'tap'; // (the clack as it lands)
      shine.emissiveIntensity = 0.15 + 0.12 * Math.sin(t * 2.2) ** 2 + (T > 0.35 && T < 1.6 ? 0.7 * Math.abs(Math.sin((T - 0.35) * 8)) : 0);
    };
    g.userData.dispose = () => shine.dispose();
    g.userData.poke = 'fourtower';
    g.userData.pickY = 0.65;
    return g;
  },
};

/** Sizes of the favourite things that the acts in dino/favourites.js need to know. */
export const TREE_TOP = 4.25, TREE_TIERS = [1.55, 2.55, 3.72]; // heights of the leaf whorls: baby, kid, grown-up Brachiosaurus
export const SUNROCK_TOP = 0.18, ROARROCK_TOP = 0.52; // how high one stands on them
export const LOG_R = 0.36, LOG_LEN = 1.7;
/** The bird bath's water level and the bowl's radius (a dinosaur drinks there: favourites.js VISITS). */
export const BATH_Y = 0.6, BATH_R = 0.42;
/** The tent's half width, ridge height and half depth (a baby crawls in: favourites.js VISITS). The door faces +z. */
export const TENT = { w: 0.8, h: 1.08, d: 0.85 };
/**
 * The slide (favourites.js VISITS rides it): along its own +x the ladder's top (`ladder`), the platform's height (`top`), the
 * chute from x0 (top) to x1 (bottom) and its half width.
 */
export const SLIDE = { top: 0.95, ladder: -1.0, x0: -0.5, x1: 1.0, w: 0.3, end: 0.14 };
/** The chute's height at x (local): flat at the top, steep in the middle, flat at the bottom. */
export const slideY = (x) => { const u = Math.min(1, Math.max(0, (x - SLIDE.x0) / (SLIDE.x1 - SLIDE.x0))); return SLIDE.end + (SLIDE.top - SLIDE.end) * (1 - u * u * (3 - 2 * u)); };
/** The height of the perch's ledge, where the Pteranodon sits (world/visitors.js). */
export const PERCH_TOP = 1.3;
/** The Pachycephalosaurus' stone (#111): its radius and the height of its middle; the Iguanodon's cones' radius. */
export const BONK_R = 0.46, BONK_H = 0.38, BONK_Y = 0.33, CONE_R = 0.14; // (BONK_H: its half height, squat: ~0.75 as tall as wide)

/** The four favourite things of December 2026: the bone's knobs and shaft, the stump, the blossom tree's crown height. */
export const BONE = { len: 1.0, r0: 0.075, r1: 0.12 }, STUMP_R = 0.34, STUMP_H = 0.72, BLOSSOM_Y = 1.5;
/**
 * The second wave (December 2026): the stepping stones (how many, how far apart along the row's own x, their radius and height),
 * and the fruit tree (its crown's height; the springy branch: where on the trunk, how high, how long, how far it bends down).
 */
export const STONES = { n: 5, gap: 0.7, r: 0.31, h: 0.08 }, FRUIT = { top: 2.35, x0: 0.07, y: 2.0, len: 1.2, bend: 0.85 };
/** Where stone i of the row lies, in the decoration's own space ([x, z]). */
export const stoneXZ = (i) => [(i - (STONES.n - 1) / 2) * STONES.gap, i % 2 ? 0.06 : -0.06];

/**
 * A giant cartoon chew bone (the Allosaurus'): a round shaft and two double knobs at each end, ivory, lying along x, its middle at the
 * origin. The decoration has one; the Allosaurus' act holds one of its own at its mouth (scaled per stage).
 */
export function makeBone() {
  const g = new THREE.Group(), ivory = col(0xf6ecd2), shade = col(0xe0d0ac), L = BONE.len / 2;
  soup(g, (b) => {
    stick(b, new V3(-L * 0.8, 0, 0), new V3(L * 0.8, 0, 0), BONE.r0, shade, ivory);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(ICO, M4([sx * L, 0, sz * BONE.r1 * 0.62], [BONE.r1, BONE.r1 * 0.95, BONE.r1]), (v) => (v.y > 0.2 ? ivory : shade));
  });
  return g;
}

/** Catalogue in tray order; the first two are available from the start. */
export const DECOR_IDS = Object.keys(BUILD);
/**
 * Decorations that look like food (#156: a child puts down the oliebollen and waits for somebody to eat them): a dinosaur
 * passing by comes and sniffs one, happily (a heart over its head). Nobody eats one, and it never goes away.
 */
export const TREATS = ['oliebollen', 'petcake', 'sweets', 'picnic', 'shoe'];
export const STARTER_DECOR = ['balloons', 'nest'];
/** How many copies of one decoration, and how many decorations in all, the park holds. */
// (10, was 16: a full park of 16 on a tablet had some 25 pairs touching, a jumble; at 10 it stays readable. A new one past
// the cap sends one home with a hop, #115. Owner, 28 Dec 2026, #167: "a readable maximum … replace old ones with new ones")
export const MAX_COPIES = 3, MAX_DECOR = 10;
const MAX_SAVED = 16; // (an older save may hold up to 16: the extra ones go home when it opens, quietly; they stay in the pocket)
/** How much room a decoration takes on the ground (dinosaurs walk around it). */
const SOLID = { xmastree: 0.7, pumpkin: 0.45, oliebollen: 0.5, kingstar: 0.25, palmstick: 0.3, dutchflag: 0.3, tulips: 0.4, picnic: 0.7, pentecostcrown: 0.3, bunting: 0.3, petcake: 0.45, lampion: 0.3, shoe: 0.5, crescentlantern: 0.35, sweets: 0.45, diyas: 0.6, balloons: 0.3, nest: 0.6, flowerbed: 0.5, mushrooms: 0.6, pinwheel: 0.25, snowman: 0.5, sandcastle: 0.75, tree: 0.3, ferns: 0.5, sunrock: 0.85, roarrock: 0.95, log: 0.55, lanterns: 0.85, fossil: 0.9, waterfall: 0.85, hedge: 0.85, swing: 0.85, birdbath: 0.42, windmill: 0.55, tent: 0.9, sunflowers: 0.45, fountain: 0.9, train: 1.05, minivolcano: 0.7, perch: 0.6, bonkstone: 0.5, cones: 0.55, rocket: 0.45, slide: 0.9, crystals: 0.5, cactus: 0.42, hotairballoon: 0.45, conch: 0.5, carousel: 0.78, lighthouse: 0.45, digger: 0.55, treasure: 0.5, snowglobe: 0.48, bone: 0.55, stump: 0.42, leafpile: 0.62, blossom: 0.35, fruittree: 0.36, peekbush: 0.5, belltree: 0.36, fourtower: 0.45 }; // (the games' prizes: the jigsaw rug lies flat, walked over)
/** Positions are stored as fractions of the paddock (u = x / rx, v = z / rz), so they keep their place when it grows. */
const REACH = 1.3; // … and may stand this far out: on the rim just outside the fence
const FRONT = 0.9; // but not in front of it, where presents are opened
/**
 * A thing a dinosaur goes to and uses (some species' favourite: dino/favourites.js) stands
 * inside the paddock, where the dinosaurs can walk: never out on the rim.
 */
const INSIDE = 0.76;
const INSIDE_IDS = new Set(['pond', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log', 'birdbath', 'tent', 'bonkstone', 'cones', 'slide', 'bone', 'stump', 'leafpile', 'blossom', 'stones', 'fruittree']); // (and the bird bath, the tent and the slide: a dinosaur drinks there, a baby crawls in, a kid slides down; and the favourite things a dinosaur walks into)

/**
 * A rain puddle (world/weather.js, #74): the mud puddle's shape (a low wet mound with splashes
 * and bubbles, so it is always the same "puddle" to him), in the colours of the place: brown mud
 * in the valley, dark wet sand on the beach, slush in a ring of snow, red clay in the desert.
 * The middle stays darker than the ground so the dinosaurs' brown mud splotches make sense.
 */
const PUDDLE = {
  valley: { rim: 0x6b4a2c, mud: 0x8a6238, wet: 0xa87c4a, shine: 0xc79a62, splash: 0x8a6238 },
  beach: { rim: 0xc9a86a, mud: 0x8f7448, wet: 0x7d8f8a, shine: 0xb9d6d8, splash: 0xb08f58, bank: 0xe3cc92 },
  snow: { rim: 0xc6d4df, mud: 0x6a5a4c, wet: 0x7d8796, shine: 0xc4dcef, splash: 0xffffff, bank: 0xf4f8fb },
  desert: { rim: 0x9a5a34, mud: 0xa4603a, wet: 0xbf7a4c, shine: 0xe0a874, splash: 0xa4603a },
  jungle: { rim: 0x4a3020, mud: 0x5a3a24, wet: 0x6e4a30, shine: 0x9a7452, splash: 0x5a3a24 },
  island: { rim: 0x45403c, mud: 0x3a3430, wet: 0x55585e, shine: 0x9aa8b4, splash: 0x5e5650, bank: 0x7d746c }, // (dark wet volcanic sand)
};
export function makePuddle(theme = 'valley') {
  const P = PUDDLE[theme] ?? PUDDLE.valley, g = new THREE.Group();
  const rim = col(P.rim), mud = col(P.mud), wet = col(P.wet), shine = col(P.shine), splash = col(P.splash);
  soup(g, (b) => {
    const w = (a) => 0.1 * Math.sin(a * 3 + 0.5) + 0.06 * Math.sin(a * 5 + 2);
    mound(b, [[1.25, 0], [1.16, 0.035], [0.72, 0.05], [0.34, 0.055]], 24, (i) => [rim, mud, wet, shine, shine][i], w, 0.72);
    for (const [x, z, r] of [[1.3, 0.56, 0.13], [-1.38, 0.3, 0.1], [-1.0, -0.74, 0.09], [0.98, -0.72, 0.08]]) b.add(ICO, M4([x, 0.012, z], [r, 0.025, r * 0.8]), () => splash); // splashes round it
    if (P.bank) { // a soft bank round it: heaped snow, dry sand
      const bank = col(P.bank);
      for (let k = 0; k < 9; k++) { const a = k * 0.72 + 0.3, r = 1.22 + 0.06 * Math.sin(k * 2.1); b.add(ICO, M4([Math.cos(a) * r, 0.02, Math.sin(a) * r * 0.72], [0.2 + 0.05 * Math.sin(k * 1.7), 0.07, 0.15], [0, -a, 0]), () => bank); }
    }
    for (const [x, z, r] of [[0.3, 0.2, 0.09], [-0.36, -0.12, 0.07], [0.02, -0.3, 0.055]]) b.add(ICO, M4([x, 0.05, z], [r, r * 0.7, r]), (v) => (v.y > 0.4 ? shine : wet)); // bubbles
  }, wetMat).castShadow = false;
  g.userData.low = true;
  g.userData.id = 'puddle';
  g.userData.theme = theme;
  return g;
}

export function makeDecor(id) {
  const g = BUILD[id]?.() ?? new THREE.Group();
  g.userData.id = id;
  return g;
}


/** The decorations standing in the park. */
export class Decor {
  constructor(game) {
    this.game = game;
    this.group = game.world.decor;
    this.list = []; // { id, obj, pos, u, v, far, low, solid, pop, wob, wobT, held, lift }
  }

  count(id) { let n = 0; for (const it of this.list) if (it.id === id) n++; return n; }
  has(id) { return this.count(id) > 0; }
  /** Whether this copy of the game can build it (false: a newer game's decoration, kept in the save untouched). */
  knows(id) { return !!BUILD[id]; }

  /** What goes into the save. */
  toSave() { return [...this.list.map((it) => ({ id: it.id, u: +it.u.toFixed(3), v: +it.v.toFixed(3) })), ...(this.unknown ?? [])]; }

  /** Rebuild from the save (no fanfare). */
  load(arr) {
    for (const it of [...this.list]) this._drop(it);
    this.list.length = 0; // (switching areas loads another park's decorations)
    // one this copy cannot build (a newer game's) is kept as it was and written back, never dropped (review 26 Dec 2026)
    this.unknown = arr.filter((d) => d && typeof d.id === 'string' && !BUILD[d.id]).slice(0, MAX_SAVED).map((d) => ({ ...d }));
    for (const d of arr) {
      if (!BUILD[d.id] || this.list.length >= MAX_SAVED || this.count(d.id) >= MAX_COPIES) continue;
      this._make(d.id, d.u, d.v, false);
    }
    while (this.list.length > MAX_DECOR) this._drop(this._roomFor()); // (the cap came down from 16: the same choice as a full park makes, a favourite thing stays)
    this.layout(true);
  }

  _make(id, u, v, animate) {
    const obj = makeDecor(id);
    const far = !!obj.userData.far, low = !!obj.userData.low;
    const it = { id, obj, pos: new V3(), u: 0, v: 0, far, low, inside: INSIDE_IDS.has(id), user: null, solid: SOLID[id] ?? 0, pop: animate ? 0.01 : 1, wob: animate ? 1 : 0, wobT: 0, held: false, lift: 0 };
    this._setUV(it, u, v);
    this.list.push(it);
    this.group.add(obj);
    this._place(it);
    obj.position.copy(it.pos);
    this._turn(it);
    return it;
  }

  _drop(it) {
    this.group.remove(it.obj);
    it.obj.traverse((c) => c.geometry?.dispose());
    it.obj.userData.dispose?.(); // (its own materials, if it has any: the lanterns, the waterfall)
    this.list.splice(this.list.indexOf(it), 1);
  }

  /** Keep a wanted spot inside the area where decorations may stand. */
  _setUV(it, u, v) {
    if (it.far) { it.u = 0; it.v = -2; return; }
    if (!Number.isFinite(u) || !Number.isFinite(v)) { u = 0; v = -1.2; }
    const k = Math.hypot(u, v), max = it.inside ? INSIDE : REACH;
    if (k > max) { u *= max / k; v *= max / k; }
    it.u = u; it.v = Math.min(FRONT, v);
  }

  _place(it) {
    const b = this.game.world.bounds;
    if (it.far) it.pos.set(0, 0, -(b.rz + 3.2));
    else it.pos.set(it.u * b.rx, 0, it.v * b.rz);
  }

  _turn(it) {
    // (a row of parts standing inside, the stepping stones' 2.8 m: turned a little towards the middle like the rest, unless
    // an end would stick out through the fence, as in a one-dinosaur park in 50 of 200 placings (the #207 review); then
    // along the fence like the slide)
    if (it.obj.userData.spots && it.inside && !it.far && !this._rowFits(it, it.far ? 0 : Math.atan2(-it.pos.x, -it.pos.z + 0.01) * 0.5)) return this._alongRim(it);
    if (it.obj.userData.alongRim && !it.far) return this._alongRim(it);
    if (it.obj.userData.branchIn && !it.far && Math.hypot(it.pos.x, it.pos.z) > 0.3) { // (the fruit tree: its branch, along its own x, held out into the park, where the Therizinosaurus can stand under it; turned a little towards the middle it pointed at the fence on the right half, review 27 Dec 2026)
      it.obj.rotation.y = Math.atan2(it.pos.z, -it.pos.x);
      return;
    }
    it.obj.rotation.y = it.far ? 0 : Math.atan2(-it.pos.x, -it.pos.z + 0.01) * 0.5; // a little towards the middle
  }

  /** Its length along the fence, so both ends stay in the park; seen from the side where it can be (the slide). */
  _alongRim(it) {
    const b = this.game.world.bounds, nx = it.pos.x / (b.rx * b.rx), nz = it.pos.z / (b.rz * b.rz);
    let tx = -nz, tz = nx;
    if (tx < 0 || (Math.abs(tx) < 1e-6 && tz > 0)) { tx = -tx; tz = -tz; }
    if (Math.hypot(tx, tz) < 1e-9) { tx = 1; tz = 0; } // (in the very middle: across the picture)
    it.obj.rotation.y = Math.atan2(-tz, tx);
  }

  /** Every part of a row (userData.spots, its own x and z) inside the fence when turned by ry (a part's own radius in). */
  _rowFits(it, ry) {
    const b = this.game.world.bounds, c = Math.cos(ry), s = Math.sin(ry), r = it.obj.userData.pickR ?? 0.3;
    return it.obj.userData.spots.every(([x, z]) => {
      const wx = it.pos.x + x * c + z * s, wz = it.pos.z - x * s + z * c;
      return (wx / Math.max(0.5, b.rx - r)) ** 2 + (wz / Math.max(0.5, b.rz - r)) ** 2 <= 1;
    });
  }

  /**
   * A free place on the rim at the back or the sides: where a decoration goes when nobody says where.
   * inside: for a thing the dinosaurs use – the same arc, but within the paddock. mid: how much nearer the middle
   * of the back counts, room: more room than this counts no more (the perch: its Pteranodon must be in the picture
   * on a sideways phone too, so any spot with room at the back beats a roomier one at the side). it: the one that
   * goes there (its size: a spot where it would stand under the buttons, or hide another one, or be hidden by
   * one, counts less: _unseen).
   */
  _freeSpot(inside = false, mid = 0.05, room = Infinity, it = null) {
    const b = this.game.world.bounds, view = it && this._view(), rIt = it ? this._size(it).r : 0;
    let best = [0, -1.2], bd = -Infinity;
    for (let k = 0; k < 26; k++) { // (26 spots along the rim, every 6.5°: a park holds 16, and with 13 two could stand on one spot, review 26 Dec 2026)
      const i = k / 2, th = ((12 + i * 13) * Math.PI) / 180;
      const u = Math.cos(th) * (inside ? INSIDE : 1 + 0.95 / b.rx), v = -Math.sin(th) * (inside ? INSIDE : 1 + 0.95 / b.rz);
      let d = 1e9;
      // (the room between their edges, not their middles: the stepping stones' 2.8 m row, the tent or the slide overlapped
      // their neighbours in a full park, #167)
      for (const o of this.list) if (!o.far && o !== it) d = Math.min(d, Math.hypot((u - o.u) * b.rx, (v - o.v) * b.rz) - rIt - this._size(o).r);
      d = Math.min(d, room) - Math.abs(i - 6) * mid; // all else equal: nearer the middle
      if (view) d -= this._unseen(view, it, u * b.rx, v * b.rz);
      if (d > bd) { bd = d; best = [u, v]; }
    }
    return best;
  }

  /** The park's overview camera and what the buttons cover on this screen (null: not laid out yet, or no buttons). */
  _view() {
    const G = this.game, cam = G.world.overviewCam, V = G.world.view, cover = G.hud?.screenCover?.();
    if (!cam || !V?.width || !cover) return null;
    cam.updateMatrixWorld();
    return { cam, W: V.width, H: V.height, cover, right: new V3().setFromMatrixColumn(cam.matrixWorld, 0) };
  }

  /** Its height and half-width (m), measured once at full size. */
  _size(it) {
    if (it.size) return it.size;
    const o = it.obj, sc = o.scale.clone(), ry = o.rotation.y, box = new THREE.Box3(), d = new V3();
    o.scale.setScalar(1); o.rotation.y = 0; o.updateMatrixWorld(true);
    box.setFromObject(o).getSize(d);
    o.scale.copy(sc); o.rotation.y = ry; o.updateMatrixWorld(true);
    return (it.size = { h: Math.min(Math.max(d.y, 0.15), 4), r: Math.min(Math.max(d.x, d.z) / 2, 2) });
  }

  /** Where it shows on the screen standing at (x, z): its box in pixels and how far it is from the camera. */
  _rect(view, it, x, z) {
    const { cam, W, H } = view, s = this._size(it), p = _v.set(x, 0, z);
    const depth = p.distanceTo(cam.position);
    p.project(cam); const cx = (p.x * 0.5 + 0.5) * W, y1 = (-p.y * 0.5 + 0.5) * H;
    p.set(x, s.h, z).project(cam); const y0 = (-p.y * 0.5 + 0.5) * H;
    p.set(x, s.h * 0.5, z).project(cam); const mx = (p.x * 0.5 + 0.5) * W; // (half-way up: a pole at the side of the picture leans)
    p.set(x, s.h * 0.5, z).addScaledVector(view.right, s.r).project(cam); const hw = Math.abs((p.x * 0.5 + 0.5) * W - mx);
    return { x0: Math.min(cx, mx) - hw, x1: Math.max(cx, mx) + hw, y0, y1, depth, a: Math.max(1, (2 * hw + Math.abs(mx - cx)) * (y1 - y0)) };
  }

  /**
   * How much of it, standing at (x, z), he would not see (0 … 5.5, in metres of room), for _freeSpot (UX review: on a phone new
   * decorations landed under the buttons): the share of it under the strips of buttons down the left and the right
   * edges, in the top right corner or off the picture (counts most: 4 m of room), and the share it would hide of another one
   * or another one of it. A tall one behind a short one hides little of it; in front, it would hide it all: so tall
   * things go to the back. (Only where it picks its own spot: one he drags stays where he puts it.)
   */
  _unseen(view, it, x, z) {
    const r = this._rect(view, it, x, z), { W, cover: c } = view;
    const span = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    let under = span(r.x0, r.x1, -1e5, c.left) + span(r.x0, r.x1, c.right, 1e5); // (the strips, and off the picture beyond them)
    under = Math.min(w, under) * h + span(r.x0, r.x1, Math.max(c.topX, c.left), c.right) * span(r.y0, r.y1, -1e5, c.topY);
    let hid = 0;
    for (const o of this.list) {
      if (o.far || o === it) continue;
      const q = this._rect(view, o, o.pos.x, o.pos.z), A = span(r.x0, r.x1, q.x0, q.x1) * span(r.y0, r.y1, q.y0, q.y1);
      if (A > 0) hid += A / (q.depth < r.depth ? r.a : q.a); // (the one behind is the one hidden)
    }
    return 4 * Math.min(1, under / r.a) + 1.5 * Math.min(1, hid);
  }

  /**
   * Put one (more) of `id` in the park. ground = where on the ground (null: a free rim spot).
   * When the park is full, the oldest copy of this kind moves there instead: never a "no".
   */
  add(id, ground = null) {
    const G = this.game, b = G.world.bounds;
    if (!BUILD[id]) return null;
    const far = id === 'rainbow';
    let it = null;
    if ((far && this.has(id)) || this.count(id) >= MAX_COPIES || this.list.length >= MAX_DECOR) {
      it = this.list.find((o) => o.id === id) ?? null;
      if (!it) this._goHome(this._roomFor()); // the park is full: one of the others goes home to the pocket (#115)
      else if (far) { this.poke(it); return it; }
      else { // the oldest one hops over (and becomes the newest)
        G.fx.puff(it.pos.clone().setY(0.6), 5);
        this.list.splice(this.list.indexOf(it), 1); this.list.push(it);
        it.pop = 0.01; it.wob = 1;
      }
    }
    it ??= this._make(id, 0, -1.2, true); // (made first, so the spot can be chosen for its size)
    // (the perch: just inside the fence at the back, where its visitor is seen on every screen; it may be dragged out.
    // The hot-air balloon, as tall, just outside it at the back: it hides nobody there)
    const [u, v] = ground ? [ground.x / b.rx, ground.z / b.rz] : id === 'perch' ? this._freeSpot(true, 0.3, 1.6, it) : id === 'hotairballoon' ? this._freeSpot(false, 0.3, 1.6, it) : this._freeSpot(it.inside, 0.05, Infinity, it);
    this._setUV(it, u, v); this._place(it); it.obj.position.copy(it.pos);
    this._turn(it);
    const p = it.pos.clone().setY(0.8);
    G.fx.puff(p, 6); G.fx.stars(p, 6);
    G.audio.sfx('plop'); G.audio.sfx('star', { delay: 0.15 });
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = it.pos; a.lookTime = 3; }
    G.favourites?.placed(it); // somebody's favourite thing? It comes to use it (and a wish for it is done)
    this._smell(it);
    return it;
  }

  /**
   * Food-looking, just put down (#156): the nearest one standing or sitting about comes over for a sniff. Only one that
   * is free: never one on its way somewhere (to food, to ask for a plaster, called in), never one with a wish (hearts are
   * "you did it": a hungry one sniffing pretend food with hearts reads as fed), never in a big moment (#156 review).
   */
  _smell(it) {
    if (!TREATS.includes(it.id) || it.far) return;
    const G = this.game;
    if (G.mode !== 'play' || G.night || G.rewards?.active || G.travelling) return;
    let best = null, bd = 1e9;
    for (const a of G.actors) {
      if (!this._free(a)) continue;
      const d = a.distTo(it.pos); if (d < bd) { bd = d; best = a; }
    }
    if (best) { best.stop(); best._goDecor(it); }
  }

  /** Free for a sniff at a treat (#156): standing or sitting about, nothing to ask, nowhere to go. */
  _free(a) {
    return !a.removed && !a.outside && !a.watching && !a.asleep && !a.busy && !a.script && !a.data.ouch && !a.favNow
      && (a.state === 'idle' || a.state === 'sit') && !this.game.wishes?.of(a);
  }

  /** A food-looking decoration close by worth a sniff for this one, now and then (#156): not one sniffed a moment ago. */
  treatFor(actor) {
    const G = this.game, T = G.time;
    if (G.mode !== 'play' || G.night || G.wishes?.of(actor) || actor.data.ouch) return null;
    let best = null, bd = 6;
    for (const it of this.list) {
      if (it.far || it.held || it.user || !TREATS.includes(it.id) || T - (it.sniffAt ?? -1e9) < 25) continue;
      const d = actor.distTo(it.pos); if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  /**
   * The park holds MAX_DECOR and a new kind comes in: which one makes room? A copy of the kind with the most
   * copies, the oldest of those; never one in a hand or in use, never the last one of somebody's favourite thing.
   */
  _roomFor() {
    const F = this.game.favourites;
    const ok = (o) => !o.far && !o.held && !o.user && !(this.count(o.id) === 1 && F?.wanted(o.id));
    let best = null, bn = 0;
    for (const o of this.list) if (ok(o) && this.count(o.id) > bn) { best = o; bn = this.count(o.id); } // (the list is oldest first)
    return best ?? this.list.find((o) => !o.far && !o.held) ?? this.list.find((o) => !o.far) ?? this.list[0];
  }

  /**
   * One goes home: it hops up and its picture flies into the decorations tile (it is still there, in the
   * pocket: nothing is lost). Never a puff, which in this game means "gone" (UX review, #115).
   */
  _goHome(it) {
    if (!it) return;
    const G = this.game, p = it.obj.position.clone().setY(0.6).project(G.camera);
    G.audio.sfx('pop', { gain: 0.6 });
    if (p.z < 1) G.hud.flyHome?.(it.id, (p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight);
    this.homed = (this.homed ?? 0) + 1; // (tests)
    this._drop(it);
  }

  /** Tidy one away. */
  remove(it) {
    const G = this.game;
    if (!this.list.includes(it)) return;
    G.fx.puff(it.obj.position.clone().setY(0.6), 8);
    G.audio.sfx('poof');
    this._drop(it);
  }

  // ------------------------------------------------------------ dragging
  /** A finger picked this one up. */
  grab(it) { if (it.far) return false; it.held = true; it.wob = 0.6; this.game.audio.sfx('pop', { gain: 0.5 }); return true; }

  /** …and carries it over the ground. away = it hovers over the toy box (it will be tidied away). */
  carry(it, ground, away = false) {
    const b = this.game.world.bounds;
    this._setUV(it, ground.x / b.rx, ground.z / b.rz);
    this._place(it);
    it.away = away;
  }

  /** The finger let go. */
  release(it) {
    const G = this.game;
    it.held = false;
    if (it.away) { this.remove(it); return false; }
    this._place(it);
    this._turn(it);
    it.wob = 0.8;
    G.audio.sfx('plop');
    G.fx.puff(it.pos.clone().setY(0.15), 5);
    if (G.time - (it.sniffAt ?? -1e9) >= 25) this._smell(it); // (carried somewhere new: it smells good there too, not again for 25 s)
    return true;
  }

  /** Paddock changed size: decorations slide to their new spots. */
  layout(instant = false) {
    for (const it of this.list) { this._place(it); if (instant) it.obj.position.copy(it.pos); }
  }

  /** Ray pick for touches. Returns the decoration or null. */
  pick(ray) {
    let best = null, bt = 1e9;
    for (const it of this.list) {
      if (it.far) continue;
      const U = it.obj.userData, r = it.low ? 0.9 : U.pickR ?? 0.75, ry = it.obj.rotation.y, cs = Math.cos(ry), sn = Math.sin(ry);
      for (const [x, z] of U.spots ?? [[0, 0]]) { // (a thing of several parts in a row, the stepping stones: a ball round each)
        const c = _v.set(it.pos.x + cs * x + sn * z, it.low ? 0.1 : U.pickY ?? 0.7, it.pos.z - sn * x + cs * z);
        _w.subVectors(c, ray.origin);
        const t = _w.dot(ray.direction);
        if (t < 0) continue;
        if (_w.lengthSq() - t * t < r * r && t < bt) { bt = t; best = it; }
      }
    }
    return best;
  }

  /** One to go and look at (for a curious dinosaur). */
  random() {
    const c = this.list.filter((it) => !it.far && !it.held && !it.user);
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }

  /**
   * A finger (or a curious nose) touched a decoration. `ray`: the finger's (Game's tap): where it came down matters to the
   * stepping stones, which sing the stone under it. A nose's poke has none: the whole row sings (#167: pick() kept the
   * spot of every pick, drags included, and a later nose-poke sang that one old stone).
   */
  poke(it, ray = null) {
    if (!it || !this.list.includes(it)) return;
    const G = this.game, kind = it.obj.userData.poke;
    const top = it.pos.clone().setY(1.2);
    it.wob = 1;
    it.obj.userData.kick = 1; // (for a thing whose tick plays its own trick: the swing's push, the lanterns' flash)
    if (kind === 'pop') { G.audio.sfx('boing'); G.fx.confetti(top.setY(1.7), 10); }
    else if (kind === 'splash') { G.audio.sfx('plop'); G.fx.burst('crumb', it.pos.clone().setY(0.2), 10, { speed: 1.4, up: 2.6, gravity: -8, life: 0.7, size: 0.12, color: 0x9fdcff }); G.fx.ripple(it.pos, 0xffffff, 2.2); }
    else if (kind === 'petals') { G.audio.sfx('pop', { gain: 0.6 }); G.fx.burst('crumb', top.setY(0.6), 10, { speed: 1, up: 1.8, gravity: -3, life: 1.2, size: 0.12, colors: [0xff6f91, 0xffd23f, 0xffffff, 0xc58bff] }); }
    else if (kind === 'spin') { it.obj.userData.spin = 16; G.audio.sfx('whoosh'); }
    else if (kind === 'sparkle') { G.audio.sfx('star'); G.fx.sparkle(top.setY(2.5), 12, 0.7); }
    else if (kind === 'leaves') { G.audio.sfx('pop', { gain: 0.5 }); G.fx.burst('crumb', top.setY(it.id === 'tree' ? 2.4 : it.id === 'hedge' ? 1.4 : 0.6), 10, { speed: 1, up: 1.4, gravity: -3, life: 1.2, size: 0.13, spread: 0.6, colors: [0x58a646, 0x9be05a, 0x2f8a3c] }); }
    else if (kind === 'mud') { G.audio.sfx('plop'); G.fx.burst('crumb', it.pos.clone().setY(0.15), 10, { speed: 1.4, up: 2.4, gravity: -8, life: 0.7, size: 0.13, colors: [0x8a6238, 0x6b4a2c] }); }
    else if (kind === 'warm') { G.audio.sfx('heart'); G.fx.burst('spark', top.setY(0.4), 9, { speed: 0.5, up: 1.1, life: 1, size: 0.3, additive: true, spread: 1, color: 0xffe27a }); }
    else if (kind === 'knock') { G.audio.sfx('tap'); G.audio.sfx('bounce', { delay: 0.12 }); G.fx.stars(top.setY(0.9), 3); }
    else if (kind === 'glow') { G.audio.sfx('star'); G.fx.sparkle(top.setY(1.55), 10, 0.45); }
    else if (kind === 'dust') { G.audio.sfx('tap'); G.audio.sfx('star', { delay: 0.15 }); G.fx.puff(it.pos.clone().setY(0.3), 6, 0xead6ac, 0.7); G.fx.sparkle(top.setY(1.1), 8, 0.4); }
    else if (kind === 'swing') { G.audio.sfx('whoosh'); G.audio.sfx('whoosh', { delay: 0.6, gain: 0.5 }); }
    else if (kind === 'birds') { G.audio.sfx('plop', { gain: 0.6 }); G.audio.sfx('tweet', { delay: 0.1 }); G.fx.drops(it.pos.clone().setY(BATH_Y + 0.1), 8, { speed: 0.9, up: 1.6, spread: 0.3 }); } // (the birds fly off: its tick)
    else if (kind === 'windmill') { G.audio.sfx('whoosh'); G.audio.sfx('whoosh', { delay: 0.3, gain: 0.7 }); G.audio.sfx('whoosh', { delay: 0.6, gain: 0.5 }); G.fx.stars(top.setY(1.3), 3); }
    else if (kind === 'perch') { G.audio.sfx('tap'); G.audio.sfx('bounce', { delay: 0.12 }); G.fx.stars(top.setY(PERCH_TOP + 0.2), 3); G.visitors?.perchPoked(it); } // (the Pteranodon on it flaps and calls)
    else if (kind === 'sunflowers') { G.audio.sfx('heart', { gain: 0.8 }); G.fx.burst('crumb', top.setY(1.3), 6, { speed: 0.8, up: 1.2, gravity: -2.5, life: 1.3, size: 0.12, spread: 0.5, colors: [0xffd21f, 0xffa81f] }); } // (they nod hello: its tick)
    else if (kind === 'fountain') { G.audio.sfx('gush', { gain: 0.6 }); G.fx.drops(it.pos.clone().setY(0.5), 10, { speed: 1, up: 2.2, spread: 0.4 }); G.fx.ripple(it.pos, 0xffffff, 1.6); } // (the big spout: its tick)
    else if (kind === 'train') { G.fx.stars(top.setY(0.7), 3); } // (toot toot and a quick lap: its tick)
    else if (kind === 'cones') { G.audio.sfx('tap'); G.audio.sfx('pop', { gain: 0.4, delay: 0.1 }); G.fx.burst('crumb', top.setY(0.5), 7, { speed: 0.8, up: 1.6, gravity: -6, life: 0.8, size: 0.1, spread: 0.3, colors: [0x8a5a2e, 0xb98a4e, 0xd9a85a] }); } // (a cone hops: its wobble)
    else if (kind === 'squeak') { G.audio.sfx('boop'); G.audio.sfx('boop', { delay: 0.16, gain: 0.7 }); G.fx.stars(top.setY(0.5), 3); } // (December 2026: the chew bone squeaks like a dog's toy)
    else if (kind === 'leafpile') { G.audio.sfx('pop', { gain: 0.45 }); G.audio.sfx('whoosh', { gain: 0.35 }); G.fx.burst('crumb', top.setY(0.4), 14, { speed: 1.1, up: 2.2, gravity: -2.2, life: 1.6, size: 0.14, spread: 0.5, colors: LEAFPILE_COLS }); }
    else if (kind === 'blossom') { it.obj.userData.shake = 1; G.audio.sfx('heart', { gain: 0.7 }); G.fx.burst('crumb', top.setY(BLOSSOM_Y + 0.1), 14, { speed: 0.6, up: 0.4, gravity: -1.1, life: 2.4, size: 0.12, spread: 0.8, colors: BLOSSOM_COLS }); }
    else if (kind === 'stones') { // (the second wave) the stone under the finger lights up and sings its note; a nose's poke: the whole row, up the scale
      const S = it.obj.userData, at = ray && ray.direction.y < -1e-3 ? ray.origin.clone().addScaledVector(ray.direction, (0.05 - ray.origin.y) / ray.direction.y) : null; it.wob = 0;
      let best = -1;
      if (at) { const r = it.obj.rotation.y, dx = at.x - it.pos.x, dz = at.z - it.pos.z, lx = Math.cos(r) * dx - Math.sin(r) * dz, lz = Math.sin(r) * dx + Math.cos(r) * dz; let bd = 1e9; for (let i = 0; i < STONES.n; i++) { const [x, z] = stoneXZ(i), d = Math.hypot(lx - x, lz - z); if (d < bd) { bd = d; best = i; } } }
      const list = best >= 0 ? [best] : [0, 1, 2, 3, 4];
      list.forEach((i, k) => { G.audio.sfx('note', { n: i, delay: k * 0.16 }); S.chime?.(i, k * 0.16); });
      G.fx.sparkle(top.setY(0.3), 6, 0.3);
    }
    else if (kind === 'fruittree') { it.obj.userData.pluck = 1; G.audio.sfx('boing'); G.fx.burst('crumb', top.setY(FRUIT.top + 0.2), 10, { speed: 0.7, up: 0.8, gravity: -2.5, life: 1.4, size: 0.12, spread: 0.7, colors: [0x4f9a3c, 0x7cc556, 0x3a7a2e] }); }
    else if (kind === 'volcano') { G.audio.sfx('pfft'); G.fx.sparkle(top.setY(0.9), 8, 0.35); } // (a big puff: its tick)
    else if (kind === 'rocket') { G.audio.sfx('whoosh'); G.audio.sfx('pfft', { gain: 0.7 }); G.fx.sparkle(top.setY(1.0 + (it.obj.userData.height?.() ?? 0)), 6, 0.35); } // (up it goes, or a wiggle under its parachute: its tick)
    else if (kind === 'chime') { G.audio.sfx('chime'); G.fx.sparkle(top.setY(0.9), 12, 0.45); } // (they light up: its tick)
    else if (kind === 'cactus') { G.audio.sfx('wobble'); G.audio.sfx('pop', { gain: 0.6, delay: 0.15 }); G.fx.burst('crumb', top.setY(0.95), 6, { speed: 0.7, up: 1.3, gravity: -2.5, life: 1.1, size: 0.1, spread: 0.2, colors: [0xff8fc8, 0xff4fa0, 0xffd23f] }); } // (a wobble and a flower: its tick)
    else if (kind === 'hotair') { G.audio.sfx('burner'); G.fx.sparkle(top.setY(1.4 + (it.obj.userData.height?.() ?? 0)), 6, 0.4); } // (fwoosh, and up it goes on its rope: its tick)
    else if (kind === 'conch') { G.audio.sfx('sea'); G.fx.burst('crumb', it.pos.clone().setY(0.3), 6, { speed: 0.6, up: 1.2, gravity: -2, life: 1, size: 0.08, spread: 0.3, colors: [0x9fdcff, 0xffffff] }); } // (the sea's whoosh; the crab peeks out: its tick)
    else if (kind === 'carousel') { G.audio.sfx('tune'); G.fx.stars(top.setY(1.6), 4); } // (round it goes: its tick)
    else if (kind === 'lighthouse') { G.audio.sfx('horn'); G.fx.sparkle(top.setY(1.45), 8, 0.35); } // (the lamp sweeps round: its tick)
    else if (kind === 'treasure') { G.audio.sfx('creak'); G.audio.sfx('coins', { delay: 0.15 }); G.fx.burst('crumb', it.pos.clone().setY(0.55), 12, { speed: 0.9, up: 2.6, gravity: -5, life: 1.1, size: 0.1, spread: 0.25, colors: [0xffd23f, 0xffc21f, 0xffe98a] }); G.fx.sparkle(top.setY(0.9), 10, 0.4); } // (the lid pops open, coins fly up: its tick)
    else if (kind === 'snowglobe') { G.audio.sfx('twinkle'); G.fx.sparkle(top.setY(1.2), 6, 0.35); } // (the snow swirls inside: its tick)
    else if (kind === 'digger') { G.audio.sfx('putt'); G.fx.puff(it.pos.clone().setY(0.6), 2, 0xf4f4f4, 0.4); } // (it scoops and tips out the sand: its tick)
    else if (kind === 'peekbush') { G.audio.sfx('pop', { gain: 0.5 }); G.audio.voice('chirp', 0, 'giggle'); G.fx.burst('crumb', top.setY(0.8), 8, { speed: 0.8, up: 1.4, gravity: -3, life: 1.1, size: 0.11, spread: 0.5, colors: [0x4f9a3c, 0x6fbf4a, 0x3a8a32] }); } // (the games' prizes) the little head pops up, "boo!": its tick
    else if (kind === 'puzzlerug') { for (let i = 0; i < 4; i++) G.audio.sfx('tap', { delay: i * 0.14, gain: 0.7 }); G.fx.sparkle(it.pos.clone().setY(0.4), 8, 0.5); } // (the four pieces hop in turn: its tick)
    else if (kind === 'belltree') { for (let i = 0; i < 5; i++) G.audio.sfx('note', { n: i, delay: i * 0.16 }); G.fx.sparkle(top.setY(1.0), 8, 0.5); } // (the bells swing in turn: its tick)
    else if (kind === 'fourtower') { G.audio.sfx('twinkle', { delay: 0.35 }); G.fx.stars(top.setY(1.4), 3); } // (a counter drops in with a clack, the four shine: its tick)
    else if (kind === 'slide') G.favourites?.slideTap?.(it); // somebody small rides it, a grown-up nudges the ball, or the ball rolls down by itself (favourites.js)
    else if (kind === 'tent') { // the flaps fly open and somebody giggles: the baby in it, if there is one (then out it comes: favourites.js)
      const F = it.user?.fav, a = F?.it === it ? it.user : null;
      if (a) { a.say('giggle'); F.boo = true; } else G.audio.voice('chirp', 0, 'giggle');
      G.audio.sfx('pop', { gain: 0.5 });
      G.fx.stars(it.pos.clone().setY(0.9).addScaledVector(_w.set(Math.sin(it.obj.rotation.y), 0, Math.cos(it.obj.rotation.y)), TENT.d), 3);
    }
    else { G.audio.sfx(kind === 'wobble' ? 'wobble' : 'boing'); G.fx.stars(top, 3); }
  }

  /** The head of the nearest awake dinosaur within 6 m of a decoration that watches (o.userData.near, nearD), or null. */
  _near(it) {
    const o = it.obj;
    let best = null, bd = 6;
    for (const a of this.game.actors) {
      if (a.asleep || a.removed || a.outside) continue;
      const d = Math.hypot(a.pos.x - it.pos.x, a.pos.z - it.pos.z);
      if (d < bd) { bd = d; best = a; }
    }
    if (!best) { o.userData.near = null; o.userData.nearD = Infinity; return; }
    const h = best.model.dims.height * best.model.scale;
    o.userData.near = (it.nearV ??= new V3()).set(best.pos.x, Math.max(0.3, h * 0.85), best.pos.z);
    o.userData.nearD = bd;
  }

  update(dt, time) {
    const night = this.game.world.night; // (0 day … 1 night, smoothed: the lanterns glow)
    const wind = this.game.world.gloom ?? 0; // (0 … 1 under a rain cloud: the windmill turns faster)
    for (const it of this.list) {
      const o = it.obj;
      it.pop += ((it.away ? 0.5 : 1) - it.pop) * Math.min(1, dt * 9);
      it.wob *= Math.exp(-dt * 3);
      it.wobT += dt;
      it.lift += ((it.held ? 0.45 : 0) - it.lift) * Math.min(1, dt * 10);
      const k = Math.min(1, dt * (it.held ? 18 : 3));
      o.position.x += (it.pos.x - o.position.x) * k; o.position.z += (it.pos.z - o.position.z) * k;
      o.position.y = it.lift;
      const sq = 1 + Math.sin(it.wobT * 16) * (it.wob + (it.held ? 0.25 : 0)) * 0.12;
      o.scale.set(it.pop / Math.sqrt(sq), it.pop * sq, it.pop / Math.sqrt(sq));
      if (o.userData.watch) this._near(it); // (who is near: the sunflowers watch them, the train toots)
      o.userData.tick?.(o, time, dt, night, wind);
      if (o.userData.sfx) { if (this.game.mode === 'play') this.game.audio.sfx(o.userData.sfx, { gain: 0.6 }); o.userData.sfx = null; } // (a sound a tick asks for: a bird lands)
    }
  }
}

const _v = new V3();
const _w = new V3();
/** The colours of the leaves that fly from the leaf pile, and of the blossom's petals (favourites.js uses them too). */
export const LEAFPILE_COLS = [0xe8452a, 0xf08a2a, 0xf5c518, 0xc2582a], BLOSSOM_COLS = [0xff9cc8, 0xfff2f8, 0xf06aa6, 0xffd0e4];
