// Sights: things worth finding with the binoculars. Some are far away (the
// long-necks on the far hill, the Pteranodon and its nest on the rock, the
// volcano, the moon), some are small and live on the ground just behind the park
// (a turtle, a lizard on its stone, a snail, a little mammal in its burrow …):
// those also make the park a little livelier without binoculars.
// Every sight has a level: 1 easy (big or moving, in the open), 2 medium
// (smaller, further, in a tree, or it comes and goes), 3 hard (tiny and still,
// or only there now and then). See scenes/lookout.js for the looking and
// notes/architecture.md ("Binoculars") for how to add one.
// A new park has the first fourteen. The later ones (LATER_SIGHTS in engine/save.js: a giant
// flying reptile, a geyser, runners on the far hill, butterflies, lava, …) arrive one at a time
// on the play clock (#109, "The later sights" below), so there is always something new to find.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';
import { THEMES } from './world.js';
import { fxTexture } from './fx.js';
import { LATER_SIGHTS } from '../engine/save.js';
import { XP_KID, XP_ADULT } from '../dino/growth.js';

const V3 = THREE.Vector3;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const ico = new THREE.IcosahedronGeometry(1, 2), ico1 = new THREE.IcosahedronGeometry(1, 1), ico0 = new THREE.IcosahedronGeometry(1, 0); // 320, 80, 20 triangles
const P = (x, y, z) => new V3(x, y, z);
const Y = new V3(0, 1, 0), X = new V3(1, 0, 0);

/**
 * What there is to find. level: 1 easy, 2 medium, 3 hard. when: only by 'day' or at 'night'
 * (nothing = always). needs: a theme flag the place must have; not: a theme flag it must not have.
 * The texts are `sight_<id>` and `sightfact_<id>` in engine/i18n.js.
 */
export const SIGHTS = {
  pteranodon: { level: 1, when: 'day' },
  dragonfly: { level: 1, when: 'day' },
  volcano: { level: 1, needs: 'volcano' },
  moon: { level: 1, when: 'night' },
  turtle: { level: 1, not: 'snowfall' },
  longnecks: { level: 2, when: 'day' },
  nest: { level: 2 },
  archaeopteryx: { level: 2 },
  lizard: { level: 2, when: 'day', not: 'snowfall' },
  plesiosaur: { level: 2, when: 'day', needs: 'water' },
  snail: { level: 3, not: 'snowfall' },
  ammonite: { level: 3 },
  mammal: { level: 3 },
  shootingstar: { level: 3, when: 'night' },
  // the later sights (#109): they arrive one at a time as he plays (`Sights._clock`), in the order of LATER_SIGHTS
  quetzalcoatlus: { level: 1, when: 'day' },
  geyser: { level: 2, not: 'water' },
  gallimimus: { level: 2, when: 'day' },
  butterflies: { level: 2, when: 'day', not: 'snowfall' },
  lava: { level: 1, needs: 'volcano' },
  compsognathus: { level: 3, when: 'day' },
  mammals: { level: 2 },
  deinosuchus: { level: 3, when: 'day', needs: 'water' },
  fireflies: { level: 2, when: 'night', not: 'snowfall' },
  // the second five (December 2026), after the ninth: one for the jungle, two for the sea, one for the snow, one for the warm places
  microraptor: { level: 2, when: 'day', needs: 'canopy' },
  mosasaur: { level: 1, when: 'day', needs: 'water' },
  rhamphorhynchus: { level: 2, when: 'day', needs: 'water' },
  pachyrhinosaurus: { level: 2, when: 'day', needs: 'snowfall' },
  dimetrodon: { level: 2, when: 'day', not: 'snowfall' },
};

/**
 * The later sights' clock (#109; the plan in #112): minutes of play (`save.playT`: play in the park, not the night, a
 * present, a close-up's … time standing still or a hidden page) at which the n-th is due. The first at 150 minutes,
 * then the gap grows from about half an hour to three quarters, so the ninth arrives around hour eight; the second five
 * (December 2026) keep growing it, 50 to 70 minutes, so the last comes near hour thirteen (a carrot that comes a little
 * slower as he gets better at the game, never a grind). APPEND ONLY, like LATER_SIGHTS.
 */
export const SIGHT_DUE = [150, 182, 217, 255, 295, 337, 381, 426, 471, 521, 576, 636, 701, 771];
/** Minutes of play at least between two arrivals; a park from before (sanitize sets sightAt = playT) also waits this long. */
export const SIGHT_GAP = 30;
/** Minutes of play in which nothing else new happened (a gift box, a hatch, growing up, a learned trick) before one may arrive: a gap filler, never on top of a gift. */
export const SIGHT_QUIET = 4;
/** When the n-th later sight is due, in seconds of play. */
export const sightDue = (n) => 60 * (SIGHT_DUE[n] ?? SIGHT_DUE[SIGHT_DUE.length - 1] + 45 * (n - SIGHT_DUE.length + 1));

// ------------------------------------------------------------------ building blocks
/** A squashed ball. c = one colour, or a function of the point on the unit ball. */
export const blob = (b, pos, scl, c, rot = [0, 0, 0], geo = ico1) => b.add(geo, M4(pos, scl, rot), typeof c === 'function' ? c : () => c);

const _e1 = new V3(), _e2 = new V3();
/** A triangle with smooth normals; the winding is put right by itself (the material is two-sided, a wrong one would be lit from inside). */
function triN(b, A, B, C, ca, cb, cc) {
  _e1.subVectors(B.p, A.p); _e2.subVectors(C.p, A.p); _e1.cross(_e2);
  if (_e1.dot(A.n) + _e1.dot(B.n) + _e1.dot(C.n) < 0) b.tri(A.p, C.p, B.p, ca, cc, cb, A.n, C.n, B.n);
  else b.tri(A.p, B.p, C.p, ca, cb, cc, A.n, B.n, C.n);
}

/**
 * A round, tapering tube along a line of points: necks, tails, legs, branches, a snail-shell coil.
 * colAt(i) = colour of ring i. ref = a direction the tube never runs along (keeps the rings from twisting).
 */
export function tube(b, pts, radii, colAt, radial = 6, ref = null) {
  const rings = [], t = new V3(), side = new V3(), up = new V3(), n = pts.length;
  for (let i = 0; i < n; i++) {
    t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(t, ref ?? (Math.abs(t.y) > 0.9 ? X : Y)).normalize();
    up.crossVectors(side, t);
    const ring = [];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const nn = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      ring.push({ p: pts[i].clone().addScaledVector(nn, radii[i]), n: nn });
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) {
    const c0 = colAt(i), c1 = colAt(i + 1), r0 = rings[i], r1 = rings[i + 1];
    for (let j = 0; j < radial; j++) { triN(b, r0[j], r0[j + 1], r1[j + 1], c0, c0, c1); triN(b, r0[j], r1[j + 1], r1[j], c0, c1, c1); }
  }
  for (const [i, dir] of [[0, -1], [n - 1, 1]]) { // closed ends
    if (radii[i] < 0.004) continue;
    t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize().multiplyScalar(dir);
    const mid = { p: pts[i].clone().addScaledVector(t, radii[i] * 0.5), n: t.clone() }, c = colAt(i);
    for (let j = 0; j < radial; j++) triN(b, rings[i][j], rings[i][j + 1], mid, c, c, c);
  }
}

/** A lumpy, flat-faced stone standing on y = 0 around `at` (half sunk). flat < 1 cuts the top off: a slab to sit on. */
function stone(b, at, sx, sy, sz, cA, cB, seed = 1, flat = 1) {
  const p = ico1.attributes.position, v = [new V3(), new V3(), new V3()];
  for (let i = 0; i < p.count; i += 3) {
    let h = 0;
    for (let k = 0; k < 3; k++) {
      const q = v[k].fromBufferAttribute(p, i + k);
      q.multiplyScalar(1 + 0.2 * Math.sin(q.x * 12.9 + seed) * Math.cos(q.y * 7.3 + seed * 1.7) * Math.sin(q.z * 9.1 + seed * 0.3));
      q.set(at.x + q.x * sx, at.y + sy * 0.25 + Math.min(q.y, flat) * sy * 0.75, at.z + q.z * sz);
      h += q.y / 3;
    }
    const shade = clamp((h - at.y) / sy * 0.8 + 0.15 * Math.sin(i * 1.7 + seed), 0, 1);
    b.tri(v[0].clone(), v[1].clone(), v[2].clone(), cA.clone().lerp(cB, shade));
  }
}

/** Copy everything in `src` into `dst`, moved by a matrix (many small things, one draw call). */
function put(dst, src, m) {
  const nm = new THREE.Matrix3().getNormalMatrix(m), v = new V3();
  for (let i = 0; i < src.pos.length; i += 3) {
    v.set(src.pos[i], src.pos[i + 1], src.pos[i + 2]).applyMatrix4(m); dst.pos.push(v.x, v.y, v.z);
    v.set(src.nor[i], src.nor[i + 1], src.nor[i + 2]).applyMatrix3(nm).normalize(); dst.nor.push(v.x, v.y, v.z);
  }
  for (const c of src.col) dst.col.push(c);
}

// ------------------------------------------------------------------ the old sights
/** A Pteranodon seen from afar: body, long beak and crest, two-part wings that flap. Nose at +Z, wing span ≈ 6. */
function makePteranodon() {
  const skin = col(0xc98a4b), pale = col(0xf2dfb8), dark = col(0x8a5a2e), beak = col(0xf0c75a), red = col(0xe0603f);
  // unlit: it is always seen from below against the sky, where a lit wing would be a black shape
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  const g = new THREE.Group();
  const b = new GeoBuf();
  b.add(ico, M4([0, 0, 0], [0.24, 0.2, 0.62]), (v) => (v.y < -0.3 ? pale : skin));
  b.add(ico, M4([0, 0.12, 0.74], [0.11, 0.11, 0.3], [-0.5, 0, 0]), () => skin); // neck
  b.add(ico, M4([0, 0.3, 1.0], [0.13, 0.13, 0.24]), (v) => (v.y < -0.2 ? pale : skin)); // head
  const tip = new V3(0, 0.2, 1.95);
  for (const s of [1, -1]) { // beak: a long wedge
    b.tri(new V3(0.09 * s, 0.34, 1.15), new V3(0, 0.22, 1.15), tip, beak);
    b.tri(new V3(0.09 * s, 0.34, 1.15), tip, new V3(0, 0.4, 1.15), beak);
  }
  b.tri(new V3(0, 0.4, 1.1), new V3(0, 0.36, 0.86), new V3(0, 0.86, 0.36), red); // the crest, sweeping back
  b.tri(new V3(0, 0.36, 0.86), new V3(0, 0.3, 0.8), new V3(0, 0.86, 0.36), red);
  for (const s of [1, -1]) b.tri(new V3(0.1 * s, -0.05, -0.5), new V3(0.16 * s, -0.12, -1.0), new V3(0.02 * s, -0.05, -0.6), dark); // feet trailing
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const inner = new THREE.Group(); inner.position.set(0.18 * s, 0.06, 0.2);
    const ib = new GeoBuf();
    ib.tri(new V3(0, 0, 0.18), new V3(1.5 * s, 0, 0.3), new V3(0, 0, -0.62), skin, skin, pale);
    ib.tri(new V3(1.5 * s, 0, 0.3), new V3(1.35 * s, 0, -0.4), new V3(0, 0, -0.62), skin, pale, pale);
    inner.add(new THREE.Mesh(ib.build(), mat));
    const outer = new THREE.Group(); outer.position.set(1.5 * s, 0, 0.3);
    const ob = new GeoBuf();
    ob.tri(new V3(0, 0, 0), new V3(1.5 * s, 0, -0.5), new V3(-0.15 * s, 0, -0.7), skin, dark, pale);
    outer.add(new THREE.Mesh(ob.build(), mat));
    inner.add(outer);
    g.add(inner);
    g.userData.wings.push({ inner, outer, s });
  }
  return g;
}

/** A giant dragonfly (Meganeura lived long before the dinosaurs – close enough for a park). Nose at +Z, ≈ 1 long. */
function makeDragonfly() {
  const teal = col(0x1fb5a8), blue = col(0x2f6fd0), eye = col(0x2a2a33);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, fog: false });
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const g = new THREE.Group();
  const b = new GeoBuf();
  b.add(ico, M4([0, 0, 0.22], [0.09, 0.09, 0.16]), () => teal);
  for (let i = 0; i < 6; i++) b.add(ico, M4([0, 0, 0.02 - i * 0.12], [0.045, 0.045, 0.075]), () => (i % 2 ? blue : teal));
  for (const s of [1, -1]) b.add(ico, M4([0.06 * s, 0.03, 0.38], [0.065, 0.065, 0.065]), () => eye);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  const wg = new THREE.PlaneGeometry(0.62, 0.16);
  for (const s of [1, -1]) for (const z of [0.24, 0.1]) {
    const w = new THREE.Group(); w.position.set(0.05 * s, 0.06, z);
    const m = new THREE.Mesh(wg, wingMat); m.rotation.x = -Math.PI / 2; m.position.x = 0.31 * s;
    w.add(m); g.add(w);
    g.userData.wings.push({ w, s, z });
  }
  return g;
}

// ------------------------------------------------------------------ the animals
// All of them are vertex-coloured and share the scenery's material (no new shader, no textures).
const dot = (b, x, y, z, r, c) => { for (const s of [1, -1]) blob(b, [x * s, y, z], [r, r, r], c, [0, 0, 0], ico0); }; // a pair of eyes

/** A long-neck (a sauropod), 8 m to the top of its head, nose at +Z. Three meshes: the body and two pairs of legs that swing. */
function makeLongneck(mat) {
  const skin = col(0x66793f), dark = col(0x46582e), belly = col(0xb0a670), eye = col(0x22262b); // (a little dark: the haze of the distance lightens them)
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 3.5, 0], [1.25, 1.3, 2.5], (v) => (v.y < -0.4 ? belly : v.y > 0.5 ? dark : skin), [0, 0, 0], ico);
  tube(b, [P(0, 3.8, 1.6), P(0, 4.9, 2.8), P(0, 6.2, 3.7), P(0, 7.3, 4.2), P(0, 7.85, 4.5)], [0.9, 0.62, 0.47, 0.38, 0.33], (i) => (i < 1 ? skin : i % 2 ? skin : dark), 7);
  blob(b, [0, 7.95, 4.85], [0.3, 0.27, 0.52], (v) => (v.y < -0.3 ? belly : skin), [0.2, 0, 0]);
  dot(b, 0.22, 8.06, 4.95, 0.07, eye);
  tube(b, [P(0, 3.7, -1.9), P(0, 3.3, -3.4), P(0, 2.6, -5.0), P(0, 2.0, -6.4), P(0, 1.7, -7.6)], [1.0, 0.62, 0.36, 0.18, 0.03], (i) => (i % 2 ? skin : dark), 7);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.legs = [];
  for (const set of [1, -1]) { // diagonal pairs step together
    const lb = new GeoBuf();
    for (const [x, z] of [[0.82 * set, 1.45], [-0.82 * set, -1.45]]) {
      tube(lb, [P(x, 3.3, z), P(x, 1.7, z + 0.06), P(x, 0.25, z), P(x, 0, z + 0.05)], [0.56, 0.42, 0.4, 0.5], (i) => (i > 1 ? dark : skin), 6);
    }
    const m = new THREE.Mesh(lb.build(), mat);
    m.matrixAutoUpdate = false;
    g.add(m);
    g.userData.legs.push(m);
  }
  return g;
}
const HIP = 3.3;
/** Swing a pair of legs: the feet go `off` metres forward and `lift` up, the hips (at `hip`) stay where they are (a shear, so one mesh does two legs). */
function swingLegs(mesh, off, lift, hip = HIP) {
  const sy = 1 - lift / hip;
  mesh.matrix.set(1, 0, 0, 0, 0, sy, 0, hip * (1 - sy), 0, -off / hip, 1, off, 0, 0, 0, 1);
}

/** What shows of a plesiosaur: the long neck, the small head, the back. Nose at +Z, the water line at y = 0. */
function makePlesiosaur(mat) {
  const back = col(0x3d6f8c), mid = col(0x5f93ab), pale = col(0xe4ede2), eye = col(0x1c2126);
  const b = new GeoBuf();
  blob(b, [0, -0.25, -1.5], [1.05, 0.62, 2.3], (v) => (v.y > 0.55 ? back : mid), [0, 0, 0], ico);
  tube(b, [P(0, -0.5, 0.3), P(0, 0.7, 1.0), P(0, 1.9, 1.3), P(0, 2.8, 1.65), P(0, 3.1, 2.1)], [0.6, 0.42, 0.31, 0.25, 0.21], (i) => (i % 2 ? mid : back), 7);
  blob(b, [0, 3.12, 2.5], [0.23, 0.17, 0.44], (v) => (v.y < -0.25 ? pale : back), [0.12, 0, 0]);
  dot(b, 0.17, 3.2, 2.6, 0.05, eye);
  for (const s of [1, -1]) b.tri(P(0.9 * s, -0.2, -0.5), P(2.0 * s, 0.22, -1.3), P(1.0 * s, -0.2, -1.7), mid, back, mid); // the tip of a flipper
  return new THREE.Mesh(b.build(), mat);
}

/** Archaeopteryx: a small feathered dinosaur with a long tail fan. Faces +Z, feet at y = 0. Body + two wings that can fold. */
function makeArchaeopteryx(mat) {
  const rust = col(0xd0622c), navy = col(0x22355c), blue = col(0x3f62a8), cream = col(0xf4e6c4), eye = col(0xffd23f), snout = col(0xe2bd77), leg = col(0x6b5a45);
  const g = new THREE.Group();
  const b = new GeoBuf();
  const y0 = 0.2;
  blob(b, [0, y0, 0], [0.085, 0.09, 0.165], (v) => (v.y < -0.25 ? cream : rust), [-0.35, 0, 0], ico);
  blob(b, [0, y0 + 0.105, 0.14], [0.048, 0.07, 0.055], rust, [0.5, 0, 0]);
  blob(b, [0, y0 + 0.18, 0.2], [0.052, 0.05, 0.068], (v) => (v.y > 0.45 ? navy : rust));
  const tip = P(0, y0 + 0.16, 0.37); // a snout with teeth, not a beak (too small to see them)
  for (const s of [1, -1]) { b.tri(P(0.035 * s, y0 + 0.19, 0.25), P(0, y0 + 0.14, 0.25), tip, snout); b.tri(P(0.035 * s, y0 + 0.19, 0.25), tip, P(0, y0 + 0.205, 0.25), snout); }
  dot(b, 0.043, y0 + 0.2, 0.225, 0.016, eye);
  // the long bony tail with a row of feathers on each side
  const t0 = P(0, y0 - 0.04, -0.12), t1 = P(0, y0 - 0.02, -0.62);
  // (the feathers stand up a little, like a V: flat ones would be a line when seen from the side)
  for (const s of [1, -1]) { b.tri(t0, P(0.1 * s, y0 + 0.05, -0.44), t1, navy, navy, cream); b.tri(t0, P(0.055 * s, y0 + 0.0, -0.2), P(0.1 * s, y0 + 0.05, -0.44), rust, navy, navy); }
  b.tri(t0, P(0, y0 - 0.1, -0.4), t1, navy, navy, cream);
  for (const s of [1, -1]) tube(b, [P(0.035 * s, y0 - 0.05, 0.0), P(0.045 * s, 0.07, 0.04), P(0.045 * s, 0, 0.02)], [0.022, 0.012, 0.014], () => leg, 4);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const w = new THREE.Group(); w.position.set(0.07 * s, y0 + 0.05, 0.07);
    const wb = new GeoBuf();
    const a = P(0, 0, 0.05), c = P(0.3 * s, 0, 0.07), d = P(0.27 * s, 0, -0.17), e = P(0, 0, -0.15);
    wb.tri(a, c, d, rust, navy, navy); wb.tri(a, d, e, rust, navy, navy);
    wb.tri(c, P(0.5 * s, 0, 0.0), d, navy, blue, navy); wb.tri(d, P(0.5 * s, 0, 0.0), P(0.44 * s, 0, -0.2), navy, blue, cream); wb.tri(d, P(0.44 * s, 0, -0.2), P(0.2 * s, 0, -0.26), navy, cream, navy);
    wb.tri(c, P(0.33 * s, 0.01, 0.13), P(0.27 * s, 0, 0.07), cream); // the claws on its wing
    w.add(new THREE.Mesh(wb.build(), mat));
    g.add(w);
    g.userData.wings.push({ w, s });
  }
  return g;
}

/** A Pteranodon chick in its nest: all fluff, beak and a first bit of crest. Faces +Z, sits on y = 0, ≈ 1.1 tall. */
function makeChick(mat) {
  const fluff = col(0xe9dcc0), tan = col(0xc9955a), beak = col(0xf2c24e), red = col(0xe0603f), eye = col(0x22262b);
  const b = new GeoBuf();
  blob(b, [0, 0.36, -0.05], [0.36, 0.38, 0.36], (v) => (v.y > 0.3 ? tan : fluff), [0, 0, 0], ico);
  blob(b, [0, 0.86, 0.1], [0.2, 0.2, 0.23], (v) => (v.y > 0.2 ? tan : fluff));
  const tip = P(0, 0.78, 0.86);
  for (const s of [1, -1]) { b.tri(P(0.1 * s, 0.9, 0.26), P(0, 0.76, 0.26), tip, beak); b.tri(P(0.1 * s, 0.9, 0.26), tip, P(0, 0.96, 0.26), beak); }
  b.tri(P(0, 1.02, 0.12), P(0, 0.95, -0.06), P(0, 1.2, -0.2), red);
  dot(b, 0.15, 0.93, 0.2, 0.04, eye);
  for (const s of [1, -1]) b.tri(P(0.3 * s, 0.5, 0.0), P(0.62 * s, 0.34, -0.12), P(0.3 * s, 0.24, -0.1), tan, fluff, tan); // wing stubs
  return new THREE.Mesh(b.build(), mat);
}

/** A turtle, nose at +Z, ≈ 0.8 long, walking on y = 0. */
function makeTurtle(mat) {
  const shell = col(0x5b7a3c), scute = col(0x8fae52), rim = col(0x3f5a2c), skin = col(0xb9c46a), under = col(0xe2d59a), eye = col(0x1c2126);
  const b = new GeoBuf();
  blob(b, [0, 0.2, 0], [0.29, 0.19, 0.35], (v) => {
    if (v.y < -0.15) return under;
    if (v.y < 0.12) return rim;
    return Math.sin(v.x * 6.5) * Math.sin(v.z * 6.5 + 1.2) > 0.12 ? scute : shell;
  }, [0, 0, 0], ico);
  blob(b, [0, 0.19, 0.36], [0.06, 0.055, 0.1], skin);
  blob(b, [0, 0.22, 0.46], [0.08, 0.07, 0.1], skin);
  dot(b, 0.058, 0.255, 0.5, 0.02, eye);
  for (const sx of [1, -1]) for (const sz of [1, -1]) blob(b, [0.27 * sx, 0.06, 0.22 * sz], [0.12, 0.055, 0.075], skin, [0, -0.6 * sx * sz, 0]);
  b.tri(P(0.04, 0.1, -0.33), P(-0.04, 0.1, -0.33), P(0, 0.06, -0.46), skin);
  return new THREE.Mesh(b.build(), mat);
}

/** A lizard basking: the hind legs are at the origin (it does push-ups around them), nose at +Z, ≈ 0.6 long. */
function makeLizard(mat) {
  const green = col(0x35b06a), lime = col(0xd7e04a), throat = col(0xff8a3d), eye = col(0x1c2126);
  const b = new GeoBuf();
  const band = (i) => (i % 2 ? lime : green);
  tube(b, [P(0, 0.075, 0.36), P(0, 0.085, 0.27), P(0, 0.08, 0.12), P(0, 0.06, 0), P(0.03, 0.045, -0.14), P(0.1, 0.035, -0.26), P(0.2, 0.03, -0.34), P(0.31, 0.03, -0.36)],
    [0.028, 0.045, 0.048, 0.04, 0.026, 0.017, 0.01, 0.002], band, 6);
  blob(b, [0, 0.095, 0.42], [0.04, 0.032, 0.06], (v) => (v.y < -0.2 ? throat : green));
  dot(b, 0.03, 0.115, 0.44, 0.012, eye);
  for (const s of [1, -1]) {
    tube(b, [P(0.035 * s, 0.07, 0.27), P(0.11 * s, 0.065, 0.3), P(0.135 * s, 0.005, 0.34)], [0.016, 0.012, 0.014], () => green, 4);
    tube(b, [P(0.035 * s, 0.055, 0.0), P(0.12 * s, 0.06, -0.03), P(0.15 * s, 0.005, 0.03)], [0.018, 0.013, 0.015], () => green, 4);
  }
  return new THREE.Mesh(b.build(), mat);
}

/** A snail, creeping towards +Z on y = 0, ≈ 0.34 long. */
function makeSnail(mat) {
  const body = col(0xf0dfa6), shellA = col(0xd9792b), shellB = col(0xffe3a8), eye = col(0x22262b);
  const b = new GeoBuf();
  blob(b, [0, 0.035, 0.02], [0.05, 0.036, 0.17], body);
  blob(b, [0, 0.07, 0.15], [0.04, 0.045, 0.05], body);
  for (const s of [1, -1]) { // the eyes on their stalks
    tube(b, [P(0.02 * s, 0.09, 0.17), P(0.035 * s, 0.17, 0.21)], [0.009, 0.007], () => body, 4);
    blob(b, [0.035 * s, 0.18, 0.212], [0.015, 0.015, 0.015], eye, [0, 0, 0], ico0);
  }
  blob(b, [0, 0.135, -0.04], [0.062, 0.105, 0.11], (v) => (Math.sin(Math.atan2(v.y, v.z) * 2 + Math.hypot(v.y, v.z) * 9) > 0 ? shellA : shellB), [0, 0, 0], ico);
  return new THREE.Mesh(b.build(), mat);
}

/** A little furry mammal looking out of its hole: head, ears, whiskers, shoulders. Faces +Z; y = 0 is the edge of the hole. */
function makeMammal(mat) {
  const fur = col(0x9a7a5c), pale = col(0xefe0c8), pink = col(0xf3a79c), eye = col(0x15171a), white = col(0xffffff);
  const b = new GeoBuf();
  blob(b, [0, -0.13, -0.01], [0.085, 0.17, 0.08], fur);
  blob(b, [0, 0.07, 0.03], [0.078, 0.07, 0.086], (v) => (v.z > 0.45 && v.y < 0.25 ? pale : fur), [0, 0, 0], ico);
  blob(b, [0, 0.05, 0.115], [0.03, 0.027, 0.042], pale);
  blob(b, [0, 0.056, 0.158], [0.014, 0.012, 0.012], pink, [0, 0, 0], ico0);
  for (const s of [1, -1]) {
    blob(b, [0.066 * s, 0.135, 0.0], [0.042, 0.046, 0.012], fur);
    blob(b, [0.066 * s, 0.135, 0.009], [0.027, 0.03, 0.008], pink, [0, 0, 0], ico0);
    blob(b, [0.036 * s, 0.092, 0.093], [0.015, 0.016, 0.012], eye, [0, 0, 0], ico0);
    b.tri(P(0.025 * s, 0.05, 0.13), P(0.14 * s, 0.075, 0.1), P(0.14 * s, 0.065, 0.1), white);
    b.tri(P(0.025 * s, 0.045, 0.13), P(0.14 * s, 0.03, 0.1), P(0.14 * s, 0.02, 0.1), white);
    blob(b, [0.05 * s, -0.03, 0.075], [0.02, 0.016, 0.026], pink, [0, 0, 0], ico0); // paws on the edge
  }
  return new THREE.Mesh(b.build(), mat);
}

/** A streak of light with its head at the origin and the tail along −X (additive: black is see-through). */
function makeStreak(mat) {
  const hot = col(0xffffff), warm = col(0xffe9a8), off = col(0x000000);
  const b = new GeoBuf();
  b.tri(P(0, 0.22, 0), P(0, -0.22, 0), P(-9, 0, 0), warm, warm, off);
  b.tri(P(0.5, 0, 0), P(0, 0.22, 0), P(0, -0.22, 0), hot, warm, warm);
  for (const [dx, dy] of [[0.9, 0.06], [0.06, 0.9]]) { b.tri(P(-dx, -dy, 0), P(dx, dy, 0), P(dy * 0.2, -dx * 0.2, 0), off, off, hot); b.tri(P(-dx, -dy, 0), P(dx, dy, 0), P(-dy * 0.2, dx * 0.2, 0), off, off, hot); }
  return new THREE.Mesh(b.build(), mat);
}

/** A four-pointed glint (additive). */
function makeGlint(mat) {
  const hot = col(0xffffff), off = col(0x000000);
  const b = new GeoBuf();
  for (const [dx, dy] of [[1, 0], [0, 1]]) for (const s of [1, -1]) {
    b.tri(P(0, 0, 0), P(dy * 0.09 * s, dx * 0.09 * s, 0), P(dx, dy, 0), hot, hot, off);
    b.tri(P(0, 0, 0), P(dy * 0.09 * s, dx * 0.09 * s, 0), P(-dx, -dy, 0), hot, hot, off);
  }
  return new THREE.Mesh(b.build(), mat);
}

// ------------------------------------------------------------------ the later sights' animals (#109)
/**
 * Quetzalcoatlus, the biggest flying reptile (a pterosaur, not a dinosaur): a long stiff neck, a huge beak, a small
 * crest, very long wings. Nose at +Z, wing span ≈ 13. Unlit like the Pteranodon (always seen from below against the sky).
 */
function makeQuetzal() {
  const grey = col(0xd9d4c8), pale = col(0xf6f1e4), wing = col(0x9a6a46), tip = col(0x5e3f2a), beak = col(0xeedfb6), red = col(0xe2573b), eye = col(0x2a2a33);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  const g = new THREE.Group();
  const b = new GeoBuf();
  b.add(ico, M4([0, 0, 0], [0.32, 0.27, 0.8]), (v) => (v.y < -0.2 ? pale : grey));
  tube(b, [P(0, 0.08, 0.6), P(0, 0.22, 1.4), P(0, 0.34, 2.2)], [0.17, 0.12, 0.1], () => grey, 5);
  b.add(ico, M4([0, 0.38, 2.42], [0.15, 0.17, 0.3]), (v) => (v.y < -0.2 ? pale : grey)); // head
  const tipP = new V3(0, 0.12, 4.1);
  for (const s of [1, -1]) { // the beak: a long wedge, red at the root
    b.tri(new V3(0.1 * s, 0.44, 2.6), new V3(0, 0.26, 2.6), tipP, red, red, beak);
    b.tri(new V3(0.1 * s, 0.44, 2.6), tipP, new V3(0, 0.5, 2.6), red, beak, red);
  }
  b.tri(new V3(0, 0.52, 2.55), new V3(0, 0.5, 2.25), new V3(0, 0.95, 2.05), red); // the crest
  for (const s of [1, -1]) b.add(ico0, M4([0.13 * s, 0.45, 2.5], [0.04, 0.04, 0.04]), () => eye);
  for (const s of [1, -1]) b.tri(new V3(0.12 * s, -0.05, -0.6), new V3(0.18 * s, -0.1, -1.25), new V3(0.03 * s, -0.05, -0.7), tip); // feet trailing
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const inner = new THREE.Group(); inner.position.set(0.22 * s, 0.08, 0.25);
    const ib = new GeoBuf();
    ib.tri(new V3(0, 0, 0.4), new V3(3.0 * s, 0, 0.45), new V3(0, 0, -1.25), wing, wing, pale);
    ib.tri(new V3(3.0 * s, 0, 0.45), new V3(2.6 * s, 0, -0.95), new V3(0, 0, -1.25), wing, pale, pale);
    inner.add(new THREE.Mesh(ib.build(), mat));
    const outer = new THREE.Group(); outer.position.set(3.0 * s, 0, 0.35);
    const ob = new GeoBuf();
    ob.tri(new V3(0, 0, 0), new V3(3.4 * s, 0, -0.85), new V3(-0.4 * s, 0, -1.4), wing, tip, pale);
    outer.add(new THREE.Mesh(ob.build(), mat));
    inner.add(outer);
    g.add(inner);
    g.userData.wings.push({ inner, outer, s });
  }
  return g;
}

/**
 * A small fast runner on two long legs, nose at +Z, feet at y = 0, ≈ 2.8 tall: Gallimimus (sandy, like an ostrich
 * without feathers to fly) and, much smaller, Compsognathus (green). The body and two legs that swing at the hip.
 */
function makeRunner(mat, c) {
  const skin = col(c.skin), back = col(c.back), belly = col(c.belly), eye = col(0x1c2126), beak = col(c.beak ?? c.belly);
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 1.55, 0], [0.36, 0.4, 0.72], (v) => (v.y < -0.35 ? belly : v.y > 0.55 ? back : skin), [-0.08, 0, 0], ico);
  tube(b, [P(0, 1.68, 0.5), P(0, 2.05, 0.82), P(0, 2.45, 1.0), P(0, 2.62, 1.06)].map((p) => p.setY(1.55 + (p.y - 1.55) * c.neck)), [0.17, 0.12, 0.09, 0.08], (i) => (i % 2 ? skin : back), 6);
  const hy = 1.55 + 1.12 * c.neck;
  blob(b, [0, hy + 0.06, 1.12], [0.11, 0.1, 0.17], (v) => (v.y < -0.3 ? belly : skin));
  const tip = P(0, hy, 1.46);
  for (const s of [1, -1]) { b.tri(P(0.06 * s, hy + 0.08, 1.22), P(0, hy - 0.03, 1.22), tip, beak); b.tri(P(0.06 * s, hy + 0.08, 1.22), tip, P(0, hy + 0.12, 1.22), beak); }
  dot(b, 0.075, hy + 0.11, 1.15, 0.03, eye);
  tube(b, [P(0, 1.62, -0.55), P(0, 1.6, -1.3), P(0, 1.55, -2.1), P(0, 1.5, -2.85)], [0.3, 0.19, 0.1, 0.02], (i) => (i % 2 ? skin : back), 6);
  for (const s of [1, -1]) tube(b, [P(0.22 * s, 1.5, 0.45), P(0.27 * s, 1.28, 0.62), P(0.24 * s, 1.2, 0.8)], [0.06, 0.045, 0.03], () => skin, 4); // little arms
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.legs = [];
  for (const s of [1, -1]) {
    const hip = new THREE.Group(); hip.position.set(0.2 * s, 1.42, 0.02);
    const lb = new GeoBuf();
    tube(lb, [P(0, 0.1, 0), P(0, -0.55, 0.16), P(0, -1.08, -0.14), P(0, -1.4, -0.06), P(0, -1.42, 0.2)], [0.19, 0.11, 0.065, 0.05, 0.05], (i) => (i < 2 ? skin : back), 5);
    hip.add(new THREE.Mesh(lb.build(), mat));
    g.add(hip);
    g.userData.legs.push(hip);
  }
  return g;
}
/** Run (speed 0 … 1): the legs swing. ph: the stride's phase in radians. Returns how far the body bobs up (in its own units). */
function runPose(g, ph, speed) {
  g.userData.legs.forEach((hip, i) => { hip.rotation.x = Math.sin(ph + i * Math.PI) * 0.75 * speed; });
  return Math.abs(Math.cos(ph)) * 0.1 * speed;
}

/** What shows of a Deinosuchus (a giant crocodile): its snout, its eyes and a few bumps of its back. Nose at +Z, the water line at y = 0. */
function makeCroc(mat) {
  const olive = col(0x55643a), light = col(0x7d8a52), dark = col(0x3a4527), eyeY = col(0xe9cf45), pupil = col(0x15171a);
  const b = new GeoBuf();
  blob(b, [0, -0.04, 0], [0.32, 0.14, 0.38], (v) => (v.y > 0.4 ? olive : light), [0, 0, 0], ico);
  blob(b, [0, -0.03, 0.62], [0.2, 0.1, 0.62], (v) => (v.y > 0.3 ? olive : light), [0.03, 0, 0]);
  blob(b, [0, 0.02, 1.2], [0.1, 0.07, 0.09], dark); // the nose bump
  for (const s of [1, -1]) {
    blob(b, [0.14 * s, 0.1, -0.06], [0.1, 0.1, 0.11], olive);
    blob(b, [0.16 * s, 0.15, -0.01], [0.06, 0.06, 0.05], eyeY, [0, 0, 0], ico0);
    blob(b, [0.17 * s, 0.155, 0.03], [0.02, 0.045, 0.02], pupil, [0, 0, 0], ico0);
    for (let k = 0; k < 4; k++) blob(b, [0.1 * s, -0.01, -0.55 - k * 0.38], [0.05, 0.07, 0.11], dark, [0, 0, 0], ico0); // its back
  }
  return new THREE.Mesh(b.build(), mat);
}

/** A butterfly: a little body and two wings (each a fore and a hind wing) that clap. Faces +Z, ≈ 0.3 across. */
function makeButterfly(mat, hex) {
  const c = col(hex), edge = col(hex).multiplyScalar(0.45), body = col(0x2c2433);
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 0, 0], [0.018, 0.018, 0.07], body, [0, 0, 0], ico0);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const w = new THREE.Group();
    const wb = new GeoBuf();
    wb.tri(P(0, 0, 0.03), P(0.16 * s, 0, 0.1), P(0.15 * s, 0, -0.02), c, edge, c);
    wb.tri(P(0, 0, -0.01), P(0.11 * s, 0, -0.04), P(0.06 * s, 0, -0.11), c, c, edge);
    w.add(new THREE.Mesh(wb.build(), mat));
    g.add(w);
    g.userData.wings.push({ w, s });
  }
  return g;
}

/** The geyser's water: a foamy column one unit tall (scaled to its height), a crown of spray on top. */
function makeSpout() {
  const white = col(0xffffff), blue = col(0xa9dcf2), foam = (v) => (v.y > -0.2 ? white : blue);
  const b = new GeoBuf();
  tube(b, [P(0, 0, 0), P(0, 0.35, 0), P(0, 0.7, 0), P(0, 1, 0)], [0.24, 0.18, 0.15, 0.17], (i) => (i % 2 ? white : blue), 7);
  for (let i = 0; i < 9; i++) { const y = 0.08 + i * 0.1, a = i * 2.2, r = 0.13 - i * 0.004; blob(b, [Math.sin(a) * 0.08, y, Math.cos(a) * 0.08], [r, 0.07, r], foam); } // lumps of foam up the column
  for (const [x, y, z, r] of [[0, 1.02, 0, 0.26], [0.2, 0.96, 0.08, 0.17], [-0.18, 0.97, -0.06, 0.19], [0.04, 0.93, -0.2, 0.16], [-0.06, 1.1, 0.14, 0.15], [0.12, 0.9, 0.2, 0.12]]) blob(b, [x, y, z], [r, r * 0.55, r], foam);
  return new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, transparent: true, opacity: 0.93 }));
}

// ------------------------------------------------------------------ the second five later sights (December 2026)
/**
 * Microraptor: a small dark dinosaur with four feathered wings (on its arms and on its legs) and a fan at the end of its
 * tail. Nose at +Z, the body's middle at the origin, ≈ 0.95 long. Body + four wings that fold (clinging to a trunk) or
 * spread (gliding).
 */
function makeMicroraptor(mat) {
  const ink = col(0x262b3d), sheen = col(0x3d66c0), teal = col(0x48b4c4), pale = col(0x9aa3b8), eye = col(0xffd23f), snout = col(0x3c4256);
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 0, 0], [0.075, 0.08, 0.16], (v) => (v.y < -0.45 ? pale : ink), [0, 0, 0], ico);
  tube(b, [P(0, 0.03, 0.11), P(0, 0.075, 0.18), P(0, 0.095, 0.22)], [0.048, 0.038, 0.034], () => ink, 5);
  blob(b, [0, 0.105, 0.25], [0.046, 0.044, 0.064], (v) => (v.y < -0.4 ? pale : ink));
  const tip = P(0, 0.085, 0.36);
  for (const s of [1, -1]) { b.tri(P(0.03 * s, 0.11, 0.29), P(0, 0.07, 0.29), tip, snout); b.tri(P(0.03 * s, 0.11, 0.29), tip, P(0, 0.125, 0.29), snout); }
  dot(b, 0.036, 0.122, 0.265, 0.014, eye);
  for (const [z, h] of [[0.24, 0.07], [0.215, 0.06], [0.19, 0.045]]) b.tri(P(0, 0.14, z + 0.02), P(0, 0.135, z - 0.03), P(0, 0.14 + h, z - 0.05), sheen); // a little crest of feathers
  // the long tail, and the fan of feathers at its end (standing a little up, like a V, so it shows from the side too)
  tube(b, [P(0, 0.0, -0.12), P(0, 0.01, -0.3), P(0, 0.015, -0.5), P(0, 0.02, -0.62)], [0.036, 0.022, 0.012, 0.004], () => ink, 5);
  for (const s of [1, -1]) { b.tri(P(0, 0.02, -0.42), P(0.075 * s, 0.045, -0.6), P(0, 0.02, -0.74), sheen, teal, ink); b.tri(P(0, 0.02, -0.42), P(0.03 * s, 0.03, -0.5), P(0.075 * s, 0.045, -0.6), ink, sheen, teal); }
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const [arm, s] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
    const w = new THREE.Group(); w.position.set(0.055 * s, arm ? 0.035 : -0.035, arm ? 0.08 : -0.07);
    const wb = new GeoBuf();
    if (arm) { // the big front wing: dark at the arm, blue feathers, teal tips
      const a = P(0, 0, 0.03), c = P(0.3 * s, 0, 0.05), t = P(0.4 * s, 0, -0.04), d = P(0.24 * s, 0, -0.15), e = P(0, 0, -0.1);
      wb.tri(a, c, d, ink, sheen, sheen); wb.tri(a, d, e, ink, sheen, ink); wb.tri(c, t, d, sheen, teal, sheen);
    } else { // the smaller hind wing on its leg
      const a = P(0, 0, 0.02), c = P(0.17 * s, 0, -0.01), t = P(0.24 * s, 0, -0.12), e = P(0.03 * s, 0, -0.16);
      wb.tri(a, c, t, ink, sheen, teal); wb.tri(a, t, e, ink, teal, sheen);
    }
    w.add(new THREE.Mesh(wb.build(), mat));
    g.add(w);
    g.userData.wings.push({ w, s, arm });
  }
  return g;
}
/** Spread (k = 1, gliding) or fold (k = 0, clinging) the Microraptor's four wings. */
function raptorWings(g, k, t) {
  for (const { w, s, arm } of g.userData.wings) {
    const flut = k * Math.sin(t * 9 + (arm ? 0 : 1)) * 0.04; // (the feathers tremble a little in the air)
    w.rotation.set(-(arm ? 0.9 : 0.5) * (1 - k), s * (arm ? 1.3 : 0.9) * (1 - k), s * (k * (arm ? 0.12 : 0.05) + flut), 'YXZ');
    w.scale.set(lerp(0.55, 1, k), 1, lerp(0.7, 1, k));
  }
}

/** A Mosasaurus: a big, friendly sea reptile with flippers and a tail fin. Nose at +Z, ≈ 10 long; the origin is 1.6 in front of its hips (it pivots there to breach). */
function makeMosasaur(mat) {
  const back = col(0x3c6582), mid = col(0x5a88a4), belly = col(0xe7ede4), eye = col(0x1a1f24), shine = col(0xffffff), fin = col(0x2f5571), mouth = col(0x2a3f50);
  const sh = (v) => (v.y < -0.3 ? belly : v.y > 0.45 ? back : mid);
  const b = new GeoBuf(), z0 = 1.6;
  blob(b, [0, 0, 0.3 + z0], [0.85, 0.8, 2.4], sh, [0, 0, 0], ico);
  blob(b, [0, 0.12, 2.9 + z0], [0.6, 0.55, 1.0], sh, [0.05, 0, 0], ico);
  blob(b, [0, -0.02, 3.75 + z0], [0.4, 0.32, 0.8], sh, [0.08, 0, 0], ico);
  for (const s of [1, -1]) { // big kind eyes with a glint, and a closed, smiling mouth
    blob(b, [0.43 * s, 0.38, 3.05 + z0], [0.11, 0.12, 0.11], eye, [0, 0, 0], ico0);
    blob(b, [0.5 * s, 0.43, 3.1 + z0], [0.035, 0.035, 0.035], shine, [0, 0, 0], ico0);
    tube(b, [P(0.33 * s, -0.12, 4.35 + z0), P(0.42 * s, -0.12, 3.7 + z0), P(0.5 * s, -0.02, 3.1 + z0)], [0.025, 0.025, 0.02], () => mouth, 4);
  }
  tube(b, [P(0, 0, -1.8 + z0), P(0, -0.08, -3.0 + z0), P(0, -0.18, -4.2 + z0), P(0, -0.25, -5.2 + z0)], [0.78, 0.55, 0.32, 0.14], (i) => (i % 2 ? mid : back), 7);
  // the tail fin: a crescent, the lower lobe the bigger
  b.tri(P(0, -0.25, -5.0 + z0), P(0, 0.55, -5.75 + z0), P(0, -0.15, -5.6 + z0), fin);
  b.tri(P(0, -0.25, -5.0 + z0), P(0, -0.15, -5.6 + z0), P(0, -1.25, -6.1 + z0), fin);
  b.tri(P(0, -0.15, -5.6 + z0), P(0, 0.55, -5.75 + z0), P(0, -1.25, -6.1 + z0), fin);
  b.tri(P(0, 0.7, -0.6 + z0), P(0, 1.05, -1.4 + z0), P(0, 0.62, -1.9 + z0), fin); // a low fin on its back
  for (const s of [1, -1]) for (const [z, len] of [[1.3, 1.25], [-1.2, 1.0]]) { // four flippers
    blob(b, [(0.75 + len * 0.45) * s, -0.45, z + z0 - 0.2], [len * 0.55, 0.07, 0.28], mid, [0, 0.45 * s, -0.25 * s]);
  }
  return new THREE.Mesh(b.build(), mat);
}

/**
 * Rhamphorhynchus: a small flying reptile with narrow wings and a long tail with a diamond at its end, and a little fish
 * once it has caught one. Nose at +Z, wing span ≈ 1.9.
 */
function makeRhampho(mat) {
  const skin = col(0xc9763a), pale = col(0xf3dcae), wing = col(0xe0a25e), dark = col(0x7a4124), red = col(0xe2463a), eye = col(0x1c2126), beak = col(0xe9c47c);
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 0, 0], [0.075, 0.07, 0.17], (v) => (v.y < -0.3 ? pale : skin), [0, 0, 0], ico);
  blob(b, [0, 0.04, 0.19], [0.055, 0.055, 0.075], (v) => (v.y < -0.3 ? pale : skin));
  const tip = P(0, -0.01, 0.46);
  for (const s of [1, -1]) { b.tri(P(0.035 * s, 0.06, 0.24), P(0, 0.0, 0.24), tip, beak); b.tri(P(0.035 * s, 0.06, 0.24), tip, P(0, 0.075, 0.24), beak); }
  dot(b, 0.04, 0.07, 0.21, 0.014, eye);
  tube(b, [P(0, 0, -0.15), P(0, 0.005, -0.4), P(0, 0.01, -0.62), P(0, 0.015, -0.78)], [0.026, 0.014, 0.009, 0.006], () => dark, 4);
  for (const s of [1, -1]) b.tri(P(0, 0.015, -0.7), P(0, 0.015 + 0.075 * s, -0.79), P(0, 0.015, -0.9), red); // the diamond at the end of its tail (upright)
  for (const s of [1, -1]) b.tri(P(0.035 * s, -0.04, -0.12), P(0.05 * s, -0.06, -0.26), P(0.01 * s, -0.04, -0.16), dark); // feet trailing
  g.add(new THREE.Mesh(b.build(), mat));
  const fb = new GeoBuf(), silver = col(0xd6e2ea), blue = col(0x6f93b5);
  blob(fb, [0, 0, 0], [0.12, 0.045, 0.03], (v) => (v.y > 0.2 ? blue : silver), [0, 0, 0], ico0);
  fb.tri(P(-0.1, 0, 0), P(-0.19, 0.05, 0), P(-0.19, -0.05, 0), blue);
  const fish = new THREE.Mesh(fb.build(), mat); fish.position.set(0.02, -0.015, 0.4); fish.visible = false;
  g.add(fish); g.userData.fish = fish;
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const inner = new THREE.Group(); inner.position.set(0.06 * s, 0.03, 0.06);
    const ib = new GeoBuf();
    ib.tri(P(0, 0, 0.07), P(0.45 * s, 0, 0.07), P(0, 0, -0.2), skin, wing, pale);
    ib.tri(P(0.45 * s, 0, 0.07), P(0.4 * s, 0, -0.1), P(0, 0, -0.2), wing, pale, pale);
    inner.add(new THREE.Mesh(ib.build(), mat));
    const outer = new THREE.Group(); outer.position.set(0.45 * s, 0, 0.06);
    const ob = new GeoBuf();
    ob.tri(P(0, 0, 0.01), P(0.5 * s, 0, -0.16), P(-0.05 * s, 0, -0.17), wing, dark, pale);
    outer.add(new THREE.Mesh(ob.build(), mat));
    inner.add(outer); g.add(inner);
    g.userData.wings.push({ inner, outer, s });
  }
  return g;
}

/**
 * Pachyrhinosaurus: a stocky horned dinosaur with a big flat bump on its nose instead of a horn, and a frill with two
 * little spikes. Nose at +Z, feet at y = 0, ≈ 5 long and 2.5 high. The body and two pairs of legs that swing (shear).
 */
const PACHY_HIP = 1.35;
function makePachy(mat) {
  // (a little dark and warm: the haze of the distance lightens them, and on a white hill they must stand out)
  const skin = col(0x6c543c), back = col(0x4a3a2a), belly = col(0xb59c74), frill = col(0xb8401f), rim = col(0xf6d27e), boss = col(0xeedcae), eye = col(0x1c2126), shine = col(0xffffff);
  const sh = (v) => (v.y < -0.4 ? belly : v.y > 0.55 ? back : skin);
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 1.5, 0], [1.02, 0.95, 1.75], sh, [0, 0, 0], ico);
  tube(b, [P(0, 1.6, -1.5), P(0, 1.35, -2.45), P(0, 1.0, -3.25), P(0, 0.8, -3.65)], [0.58, 0.38, 0.17, 0.03], (i) => (i % 2 ? skin : back), 6);
  blob(b, [0, 1.5, 2.0], [0.62, 0.64, 0.76], sh, [0.15, 0, 0], ico);
  blob(b, [0, 1.25, 2.65], [0.42, 0.42, 0.5], sh, [0.2, 0, 0]);
  blob(b, [0, 1.76, 2.62], [0.4, 0.3, 0.5], boss, [0.1, 0, 0]); // the big thick bump on its nose
  blob(b, [0, 1.02, 3.08], [0.16, 0.14, 0.14], back, [0, 0, 0], ico0); // its beak
  for (const s of [1, -1]) { blob(b, [0.44 * s, 1.7, 2.18], [0.08, 0.085, 0.08], eye, [0, 0, 0], ico0); blob(b, [0.5 * s, 1.74, 2.22], [0.028, 0.028, 0.028], shine, [0, 0, 0], ico0); }
  // the frill: a thick shield behind the head, leaning back, with a pale rim, and two spikes on top that show from the side
  blob(b, [0, 2.05, 1.45], [1.1, 1.0, 0.4], (v) => (Math.hypot(v.x, v.y) > 0.86 ? rim : frill), [-0.45, 0, 0], ico);
  for (const s of [1, -1]) tube(b, [P(0.3 * s, 2.86, 1.08), P(0.4 * s, 3.28, 0.85), P(0.46 * s, 3.6, 0.55)], [0.14, 0.09, 0.02], () => rim, 5);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.legs = [];
  for (const set of [1, -1]) { // diagonal pairs step together
    const lb = new GeoBuf();
    for (const [x, z] of [[0.6 * set, 1.0], [-0.6 * set, -0.95]]) tube(lb, [P(x, PACHY_HIP, z), P(x, 0.7, z + 0.04), P(x, 0.12, z), P(x, 0, z + 0.05)], [0.34, 0.27, 0.26, 0.3], (i) => (i > 1 ? back : skin), 6);
    const m = new THREE.Mesh(lb.build(), mat);
    m.matrixAutoUpdate = false;
    g.add(m);
    g.userData.legs.push(m);
  }
  return g;
}

/**
 * Dimetrodon: a sail-backed basker (it lived long before the dinosaurs). Low on four sprawling legs, a tall striped sail,
 * a long tail. Faces +Z, feet at y = 0, ≈ 1.15 long. The body and its head (which turns).
 */
function makeDimetrodon(mat) {
  const skin = col(0x8c7848), back = col(0x635232), belly = col(0xdccb9c), sail = col(0xe5703f), stripe = col(0xb4482c), spine = col(0xf5e6c4), eye = col(0x1c2126), shine = col(0xffffff);
  const sh = (v) => (v.y < -0.35 ? belly : v.y > 0.5 ? back : skin);
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 0.12, 0], [0.15, 0.105, 0.3], sh, [0, 0, 0], ico);
  tube(b, [P(0, 0.11, -0.25), P(0.03, 0.07, -0.48), P(0.1, 0.04, -0.66), P(0.19, 0.03, -0.78)], [0.08, 0.048, 0.022, 0.004], (i) => (i % 2 ? skin : back), 6);
  for (const [z, s] of [[0.17, 1], [0.17, -1], [-0.15, 1], [-0.15, -1]]) // sprawling legs: out to the side, elbows up, feet flat
    tube(b, [P(0.1 * s, 0.1, z), P(0.21 * s, 0.12, z + 0.02), P(0.25 * s, 0.03, z + 0.05), P(0.27 * s, 0.0, z + 0.1)], [0.042, 0.034, 0.03, 0.03], () => skin, 5);
  // the sail: spines from its back, a membrane between them, in stripes
  const N = 9, sp = [];
  for (let i = 0; i <= N; i++) { const u = i / N; sp.push([lerp(0.2, -0.22, u), 0.2 - 0.02 * Math.abs(u - 0.5), 0.21 + 0.36 * Math.sin(Math.PI * (0.08 + u * 0.84)) ** 0.8]); }
  for (let i = 0; i < N; i++) {
    const [z0, y0, t0] = sp[i], [z1, y1, t1] = sp[i + 1], c = i % 2 ? stripe : sail;
    b.quad(P(0, y0, z0), P(0, t0, z0), P(0, t1, z1), P(0, y1, z1), c);
  }
  for (const [z, y, t] of sp) tube(b, [P(0, y, z), P(0, t + 0.035, z)], [0.012, 0.004], () => spine, 3);
  g.add(new THREE.Mesh(b.build(), mat));
  const head = new THREE.Group(); head.position.set(0, 0.14, 0.27);
  const hb = new GeoBuf();
  tube(hb, [P(0, -0.01, -0.06), P(0, 0.0, 0.04)], [0.08, 0.07], () => skin, 6);
  blob(hb, [0, 0.02, 0.1], [0.075, 0.085, 0.12], sh, [0.1, 0, 0], ico);
  blob(hb, [0, -0.01, 0.19], [0.05, 0.055, 0.07], sh, [0.15, 0, 0]);
  for (const s of [1, -1]) { blob(hb, [0.06 * s, 0.06, 0.12], [0.02, 0.022, 0.02], eye, [0, 0, 0], ico0); blob(hb, [0.073 * s, 0.068, 0.128], [0.007, 0.007, 0.007], shine, [0, 0, 0], ico0); }
  head.add(new THREE.Mesh(hb.build(), mat));
  g.add(head); g.userData.head = head;
  return g;
}

// ------------------------------------------------------------------ what they sit on (rebuilt for every place: its rock and bark colours)
/** Each returns a GeoBuf around the origin, the camera side at +Z, plus where its animal goes. */
const PERCH = {
  lizard(T) { // a flat stone in the sun
    const b = new GeoBuf();
    stone(b, P(0, 0, 0), 0.85, 0.5, 0.66, col(T.rock[0]), col(T.rock[1]), 3.1, 0.5);
    return { b, seat: P(-0.2, 0.315, -0.12), h: 0.6 };
  },
  mammal(T) { // a mound of earth with a hole in it
    const b = new GeoBuf();
    const dirt = col(T.dirt).multiplyScalar(0.8), dark = col(T.dirt).multiplyScalar(0.5), hole = col(0x1d1410);
    blob(b, [0, 0.02, 0], [0.62, 0.24, 0.56], (v) => (v.y > 0.6 ? dirt : dark), [0, 0, 0], ico);
    const c = P(0, 0.262, 0.06);
    for (let j = 0; j < 10; j++) { const a0 = (j / 10) * Math.PI * 2, a1 = ((j + 1) / 10) * Math.PI * 2; b.tri(c, P(Math.sin(a0) * 0.21, 0.262, 0.06 + Math.cos(a0) * 0.19), P(Math.sin(a1) * 0.21, 0.262, 0.06 + Math.cos(a1) * 0.19), hole); }
    for (const [x, z, r] of [[0.5, 0.3, 0.1], [-0.55, 0.15, 0.13], [0.3, -0.5, 0.09]]) blob(b, [x, r * 0.5, z], [r, r * 0.7, r], dirt); // crumbs it dug out
    return { b, seat: P(0, 0.27, 0.06), h: 0.6 };
  },
  snail(T) { // a fallen log
    const b = new GeoBuf();
    const bark = col(T.bark), light = col(T.barkLight), wood = col(0xd9b98a);
    tube(b, [P(-0.85, 0.2, -0.08), P(-0.3, 0.2, 0), P(0.3, 0.2, 0.02), P(0.85, 0.2, -0.05)], [0.2, 0.19, 0.2, 0.18], (i) => (i % 2 ? bark : light), 7);
    for (const s of [1, -1]) { const x = 0.86 * s, z = s > 0 ? -0.05 : -0.08; for (let j = 0; j < 7; j++) { const a0 = (j / 7) * Math.PI * 2, a1 = ((j + 1) / 7) * Math.PI * 2; b.tri(P(x + 0.09 * s, 0.2, z), P(x, 0.2 + Math.sin(a0) * 0.17, z + Math.cos(a0) * 0.17), P(x, 0.2 + Math.sin(a1) * 0.17, z + Math.cos(a1) * 0.17), wood); } }
    tube(b, [P(0.45, 0.3, -0.05), P(0.55, 0.5, -0.2), P(0.5, 0.62, -0.32)], [0.05, 0.035, 0.01], () => bark, 4);
    return { b, seat: P(-0.1, 0.39, 0.01), h: 0.6 };
  },
  archaeopteryx(T) { // a dead tree with one good branch
    const b = new GeoBuf();
    const bark = col(T.bark), light = col(T.barkLight);
    const c = (i) => (i % 2 ? bark : light);
    tube(b, [P(0, 0, 0), P(0.03, 0.9, 0), P(-0.05, 1.8, 0.02), P(-0.02, 2.6, 0), P(0.06, 3.1, -0.03)], [0.24, 0.19, 0.16, 0.12, 0.03], c, 7);
    tube(b, [P(-0.03, 1.75, 0.03), P(0.4, 1.98, 0.22), P(0.85, 2.02, 0.42), P(1.25, 2.12, 0.6)], [0.09, 0.07, 0.055, 0.015], c, 5); // its perch
    tube(b, [P(-0.03, 2.3, 0), P(-0.45, 2.75, -0.1), P(-0.7, 3.25, -0.12)], [0.075, 0.05, 0.012], c, 5);
    tube(b, [P(0.7, 2.0, 0.35), P(0.86, 2.3, 0.3)], [0.03, 0.006], c, 4);
    return { b, seat: P(0.72, 2.07, 0.36), h: 2.4 };
  },
  // ---- the later sights' (#109)
  geyser(T) { // a low ring of crusted stone round a pool of hot water
    const b = new GeoBuf();
    stone(b, P(0, 0, 0), 0.95, 0.34, 0.85, col(0xe9e0c6), col(T.rock[0]), 5.3, 0.42);
    const deep = col(0x1f86b3), blue = col(0x56c3e3), c = P(0, 0.29, 0);
    for (let j = 0; j < 12; j++) {
      const a0 = (j / 12) * Math.PI * 2, a1 = ((j + 1) / 12) * Math.PI * 2;
      b.tri(c, P(Math.sin(a0) * 0.55, 0.29, Math.cos(a0) * 0.5), P(Math.sin(a1) * 0.55, 0.29, Math.cos(a1) * 0.5), deep, blue, blue);
    }
    for (let j = 0; j < 9; j++) { const a = (j / 9) * Math.PI * 2 + 0.3; blob(b, [Math.sin(a) * 0.62, 0.27, Math.cos(a) * 0.57], [0.11, 0.06, 0.11], col(0xf5efdc), [0, 0, 0], ico0); } // the white crust
    return { b, seat: P(0, 0.3, 0), h: 2.6 };
  },
  bush(T) { // a low round bush in flower: butterflies by day, fireflies at night
    const b = new GeoBuf();
    const leaf = col(T.leaf), dark = col(T.leafDark), petals = [0xff7eb6, 0xffffff, 0xffd84a, 0xb98cff].map(col), eye = col(0xffd84a);
    for (const [x, y, z, r] of [[0, 0.34, 0, 0.4], [0.27, 0.26, 0.06, 0.28], [-0.29, 0.25, 0.03, 0.29], [0.06, 0.52, -0.06, 0.26]]) {
      blob(b, [x, y, z], [r, r * 0.85, r], (v) => (v.y > 0.1 ? leaf : dark), [x * 3, y, z * 3], ico);
    }
    for (let i = 0; i < 18; i++) { // flowers over its front and top: a coloured ball with a yellow middle
      const a = ((i * 2.4) % (Math.PI * 1.6)) - Math.PI * 0.8, h = ((i * 0.37) % 1), r = 0.42 * Math.sqrt(1 - h * h * 0.75);
      const x = Math.sin(a) * r, y = 0.22 + h * 0.48, z = Math.cos(a) * r * 0.85 + 0.04;
      blob(b, [x, y, z], [0.055, 0.055, 0.055], petals[i % petals.length], [0, 0, 0], ico1);
      blob(b, [x * 1.08, y + 0.01, z * 1.08], [0.022, 0.022, 0.022], eye, [0, 0, 0], ico0);
    }
    return { b, seat: P(0, 0.75, 0.03), h: 0.8 };
  },
  mammals(T) { // a bigger mound: a family's burrow, one wide hole
    const b = new GeoBuf();
    const dirt = col(T.dirt).multiplyScalar(0.78), dark = col(T.dirt).multiplyScalar(0.48), hole = col(0x1d1410);
    blob(b, [0, 0.02, 0], [0.8, 0.26, 0.62], (v) => (v.y > 0.6 ? dirt : dark), [0, 0, 0], ico);
    const c = P(0, 0.285, 0.08);
    for (let j = 0; j < 12; j++) { const a0 = (j / 12) * Math.PI * 2, a1 = ((j + 1) / 12) * Math.PI * 2; b.tri(c, P(Math.sin(a0) * 0.36, 0.285, 0.08 + Math.cos(a0) * 0.22), P(Math.sin(a1) * 0.36, 0.285, 0.08 + Math.cos(a1) * 0.22), hole); }
    for (const [x, z, r] of [[0.62, 0.32, 0.11], [-0.66, 0.2, 0.13], [0.2, -0.5, 0.1], [-0.35, 0.5, 0.08]]) blob(b, [x, r * 0.5, z], [r, r * 0.7, r], dirt);
    return { b, seat: P(0, 0.29, 0.08), h: 0.6 };
  },
  dimetrodon(T) { // a broad flat rock in the sun, warm to lie on (December 2026)
    const b = new GeoBuf();
    stone(b, P(0, 0, 0), 1.2, 0.46, 0.85, col(T.rock[0]), col(T.rock[1]), 9.4, 0.45);
    return { b, seat: P(0.05, 0.27, -0.05), h: 1.15 };
  },
  ammonite(T) { // a boulder with a coiled shell in it
    const b = new GeoBuf();
    stone(b, P(0, 0, 0), 0.78, 0.95, 0.6, col(T.rock[0]), col(T.rock[1]), 7.7);
    const shellA = col(0xf3e2b3), shellB = col(0xc99a55);
    const pts = [], rad = [], N = 44, m = M4([0.02, 0.6, 0.5], [1, 1, 1], [-0.42, 0.1, 0]);
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * Math.PI * 4.6, R = 0.05 * Math.exp(0.128 * th);
      pts.push(P(Math.cos(th) * R, Math.sin(th) * R, 0).applyMatrix4(m)); rad.push(R * 0.4);
    }
    tube(b, pts, rad, (i) => (i % 2 ? shellA : shellB), 5, P(0, 0, 1).transformDirection(m));
    return { b, seat: P(0.02, 0.6, 0.56), h: 0.95 };
  },
};

/** Where the things on the ground stand: deg 0 = right of the park, 90 = straight behind it, 180 = left; out = metres behind the fence. */
const RIM = [
  { id: 'lizard', deg: 36, out: 2.6 },
  { id: 'mammal', deg: 62, out: 2.9 },
  { id: 'snail', deg: 97, out: 2.8 },
  { id: 'archaeopteryx', deg: 127, out: 3.1 },
  { id: 'ammonite', deg: 147, out: 2.5 },
  // the later sights' (#109): only there once one of their sights has arrived (`ids`: the sights that use it)
  { id: 'geyser', deg: 80, out: 3.0 },
  { id: 'bush', ids: ['butterflies', 'fireflies'], deg: 112, out: 2.8 },
  { id: 'mammals', deg: 166, out: 2.6 },
  { id: 'dimetrodon', deg: 54, out: 3.6 }, // (the second five, December 2026)
];
/** Where round the rim a perch may move to (degrees from its own place), nearest first, to be seen (more room towards the back: the left edge holds the areas' windows). */
const NEAR = [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30, -36, -42, -48, -54, -60];
const TURTLE_OUT = 1.75; // the turtle walks in front of them (and behind the decorations, which reach about a metre out)

// the far hill of the long-necks: a long ridge behind the trees, high enough to show above them
export const RIDGE = { x0: -58, x1: 8, z: -55, w: 13, h: 14 };
export const ridgeY = (x) => { const s = (x - RIDGE.x0) / (RIDGE.x1 - RIDGE.x0); return RIDGE.h * smooth(s / 0.22) * smooth((1 - s) / 0.22) * (1 + 0.07 * Math.sin(s * 9)); };
export const ridgeZ = (x) => RIDGE.z + Math.sin(x * 0.11) * 2; // the line along its back
/** The height of the hill, `d` metres in front of (+) or behind the line along its back. */
export const ridgeAt = (x, d = 0) => { const k = Math.cos(clamp(d / RIDGE.w, -1, 1) * Math.PI / 2); return ridgeY(x) * k * k - 0.6; };
const GALLI_STOP = -20; // where the Gallimimus leader stops for a look (x on the far hill: the lane through the trees aims at −22)
const HERD = [{ k: 1, back: 0 }, { k: 0.52, back: 8.5 }, { k: 0.88, back: 17 }]; // size, metres behind the leader
// the Pachyrhinosaurus herd walks the Gallimimus' lane on the far hill (they take turns: never both at once), the young one on the near side of its mother
const PACHY_HERD = [{ k: 1, back: 0, d: 3.4 }, { k: 0.9, back: 4.4, d: 3.6 }, { k: 0.55, back: 5, d: 5.1 }];
// the rock of the Pteranodon nest: it stands among the trees and is taller than any of them
// (to the right, clear of the volcano and the moon; the Pteranodon's loop passes right over it)
const TOWER = { x: 23, z: -20, h: 15.2 };

export class Sights {
  constructor(game) {
    this.game = game;
    this.flyer = makePteranodon();
    this.flyer.scale.setScalar(1.25);
    this.bug = makeDragonfly();
    this.bug.scale.setScalar(0.55);
    game.scene.add(this.flyer, this.bug);
    this.bugHome = new V3(3, 1.2, -2);
    this.t = Math.random() * 100;
    this._v = new V3();

    const mat = game.world.sceneryMat; // lit, vertex-coloured, two-sided: shared with the plants
    const glow = (this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const add = (o, s = 1) => { o.scale.setScalar(s); o.visible = false; game.scene.add(o); return o; };
    this.herd = HERD.map((h) => add(makeLongneck(mat), h.k));
    this.herdU = 0.3; // 0 … 1 along the ridge, then a rest out of sight
    this.herdPos = new V3();
    this.plesio = add(makePlesiosaur(mat), 0.8);
    this.sea = { up: 0, t: 4, phase: 'down', pos: new V3(0, 0, -34), yaw: 0 };
    this.bird = add(makeArchaeopteryx(mat), 1.3);
    this.chick = add(makeChick(mat), 1.45);
    this.turtle = add(makeTurtle(mat), 0.95);
    this.turtleYaw = 0; this.turtleT = 20; this.turtleTo = 132;
    this.lizard = add(makeLizard(mat), 1.35);
    this.snail = add(makeSnail(mat), 1.25);
    this.mammal = add(makeMammal(mat), 1.5);
    this.mam = { up: 0, t: 5, out: false };
    this.star = add(makeStreak(glow));
    this.starT = 6; this.starLife = -1; this.starYaw = 0; this.starPitch = 0;
    this.glint = add(makeGlint(glow), 0.3);
    // the later sights (#109): built now, shown once they have arrived
    this.quetzal = makeQuetzal(); this.quetzal.scale.setScalar(1.05); this.quetzal.visible = false; game.scene.add(this.quetzal);
    this.qz = { t: 30, dir: 1, u: -1 }; // u: 0 … 1 across the sky (−1: resting out of sight)
    this.gallis = [1, 0.92, 0.85, 0.96, 0.7].map((k) => add(makeRunner(mat, { skin: 0xc9a46a, back: 0x8f6c40, belly: 0xf2e4c2, neck: 1 }), k));
    this.gal = { t: 12, u: -1 }; this.galPos = new V3();
    this.compy = add(makeRunner(mat, { skin: 0x76a24c, back: 0x3f6030, belly: 0xe6e2a6, beak: 0x76a24c, neck: 0.75 }), 0.2);
    this.cg = { deg: 40, dir: 1, run: 0, t: 6, hide: 0 };
    this.croc = add(makeCroc(mat), 1.6);
    this.ripple = add(new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })));
    this.crocS = { up: 0, t: 14, phase: 'down', pos: new V3(0, 0, -16), yaw: 0 };
    this.flies = [0xff8a1f, 0xffd23f, 0x4aa8ff, 0xff6fb5].map((c) => add(makeButterfly(mat, c), 1.3));
    { // fireflies round the bush at night
      const n = 22, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      this.glow = add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.42, map: fxTexture('puff'), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
      this.glow.frustumCulled = false;
    }
    this.spout = add(makeSpout());
    { // the spray falling round it
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(28 * 3), 3));
      this.spray = add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, map: fxTexture('puff'), color: 0xeaf8ff, transparent: true, opacity: 0.9, depthWrite: false })));
      this.spray.frustumCulled = false;
    }
    this.steam = [0, 1, 2].map((i) => { const m = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTexture('puff'), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))); m.userData.t = i / 3; return m; });
    this.gy = { t: 9, phase: 'rest', h: 0, k: 0 };
    this.family = [1.5, 0.95, 0.95].map((k) => add(makeMammal(mat), k));
    this.fam = { up: 0, t: 4, out: false };
    this.lava = null; // (built per place, on its volcano)
    this.lavaGlow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTexture('puff'), color: 0xff6a1a, transparent: true, depthWrite: false, fog: false })));
    this.burp = [0, 1, 2].map(() => add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTexture('puff'), color: 0x8a8079, transparent: true, opacity: 0, depthWrite: false, fog: false }))));
    this.burpT = 12;
    // the second five (December 2026)
    this.raptor = add(makeMicroraptor(mat), 1.45);
    this.mr = { phase: 'off', t: 0, tree: null, from: new V3(), to: new V3(), side: 1, y: 0, top: 0, dur: 1 };
    this.mosa = add(new THREE.Group());
    this.mosa.add(makeMosasaur(mat));
    this.ms = { phase: 'down', t: 10, u: 0, pos: new V3(0, 0, -24), yaw: 0, splash: new V3(), splashT: -1 };
    { // the splash of a breaching mosasaur: drops thrown up and out, and rings on the water
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
      this.msSpray = add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, map: fxTexture('puff'), color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false })));
      this.msSpray.frustumCulled = false;
      this.msFoam = [0, 1, 2].map(() => add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTexture('puff'), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))));
      this.msRings = [0, 1, 2].map(() => add(new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))));
    }
    this.rhampho = add(makeRhampho(mat), 1.6);
    this.rh = { phase: 'away', t: 8, x: 0, dir: 1, z: -17, dip: 0, dipped: false };
    this.rhRing = add(new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })));
    this.pachys = PACHY_HERD.map((h) => add(makePachy(mat), h.k));
    this.pc = { t: 20, u: -1, stop: -1 }; this.pcPos = new V3();
    this.dimetro = add(makeDimetrodon(mat), 1.45);
    this.clockT = 0; this.news = null; this.newsAt = -Infinity; // (what was new, and when: the gap-filler rule)
    this.rim = RIM.map((r) => ({ ...r, pos: new V3(), seat: new V3(), yaw: 0, on: false, h: 1 }));
    this.spot = Object.fromEntries(this.rim.map((r) => [r.id, r]));
    this.near = null; this.far = null; // the things they sit on: two meshes
    this.themeId = null; this.key = ''; this.keyT = 0;
    this.pos = {}; // id → where to aim at it
    for (const id of Object.keys(SIGHTS)) this.pos[id] = new V3();
    this.update(0);
  }

  /** Does this sight exist in this place at this time of day? (A later one only once it has arrived.) */
  here(id) { return this.arrived(id) && this._fits(id); }

  /** Could this sight live in this place (and, with `time`, at this time of day)? */
  _fits(id, time = true) {
    const S = SIGHTS[id], T = this.game.world.theme, night = this.game.world.night;
    if (!S || !T) return false;
    if ((S.needs && !T[S.needs]) || (S.not && T[S.not])) return false;
    if (!time) return true;
    return S.when === 'day' ? night < 0.6 : S.when === 'night' ? night > 0.6 : true;
  }

  // ---------------------------------------------------------------- the later sights (#109)
  /** Is it in his world? The first fourteen always are; a later one once it has arrived (`save.sights`). */
  arrived(id) { return !LATER_SIGHTS.includes(id) || (this.game.save.sights ?? []).includes(id); }

  /** The later sights that have arrived and that he has not found yet: the binoculars twinkle for them. */
  // (only those he can find here and now: a beach sight does not make the binoculars twinkle in the snow, nor the fireflies by day)
  unseen() { const S = this.game.save; return (S.sights ?? []).filter((id) => !(S.found ?? []).includes(id) && this._fits(id)); }

  /**
   * Which comes next: the first not yet arrived that lives here and can be seen now; else one that lives here (the
   * fireflies come by day and twinkle at night). None that lives here: none comes now (it comes where it lives).
   */
  nextLater() {
    const left = LATER_SIGHTS.filter((id) => !this.arrived(id));
    return left.find((id) => this._fits(id)) ?? left.find((id) => this._fits(id, false)) ?? null;
  }

  /**
   * Something new happened that is his to enjoy: a gift box, a new dinosaur, growing up, a learned trick, a new
   * place. Read from the save (one number each), so nothing else has to tell the sights.
   */
  _newsKey() {
    const S = this.game.save;
    let grown = 0, tricks = 0;
    for (const d of S.dinos) { grown += (d.xp >= XP_KID) + (d.xp >= XP_ADULT); tricks += (d.tricks ?? []).length; }
    return `${S.rewards}|${S.unlocked.length}|${S.dinos.length}|${grown}|${tricks}`;
  }

  /**
   * The play clock (#109): the next later sight arrives when `save.playT` has reached its time (`sightDue`), at least
   * SIGHT_GAP minutes after the last one, and only in a quiet moment: SIGHT_QUIET minutes of play with nothing else
   * new, in the park, no present waiting or flying, no nest. Checked once a second.
   */
  _clock(dt) {
    const G = this.game, S = G.save;
    if ((this.clockT -= dt) > 0) return;
    this.clockT = 1;
    const key = this._newsKey(), now = S.playT ?? 0;
    const tw = G.hud?.lookBtn; if (tw && tw.classList.contains('new') !== this.unseen().length > 0) G.hud.refreshNew(); // (where he is and day or night decide whether the binoculars twinkle)
    if (key !== this.news) { this.newsAt = now; this.news = key; } // (the start counts too: right after a reload a gift may just have opened)
    if (G.present || G.presentFlying) this.newsAt = now;
    const n = (S.sights ?? []).length;
    if (n >= LATER_SIGHTS.length || !G.started || G.mode !== 'play' || G.night || G.still || G.travelling || G.rewards.active || G.growShow || G.here?.pending) return;
    if (G.hud.overlay && !G.hud.overlay.classList.contains('hidden')) return; // (not under the album or the grown-ups' panel)
    if (now < sightDue(n) || now - (S.sightAt ?? 0) < SIGHT_GAP * 60 || now - this.newsAt < SIGHT_QUIET * 60) return;
    const id = this.nextLater();
    if (id) this.arrive(id);
  }

  /** The next later sight arrives now (tests, the scenarios page, the grown-ups' tools): its id, or null when all are here. */
  arriveNext() { return this.arrive(this.nextLater()); }

  /** A later sight arrives: it is in his world from now on (saved), and the binoculars twinkle until he finds it. */
  arrive(id) {
    const G = this.game, S = G.save;
    if (!id || !LATER_SIGHTS.includes(id) || this.arrived(id)) return null;
    (S.sights ??= []).push(id);
    S.sightAt = Math.max(0, S.playT ?? 0);
    this.key = ''; // (its perch, if it has one, finds its spot)
    G.persistSoon();
    G.hud.sightArrived?.();
    return id;
  }

  /**
   * Everything that can be found right now: { id, pos (world), r (how big it is, for aiming), level, sky }.
   * sky: nothing can stand in front of it (the binoculars skip the "is it hidden?" test).
   */
  all() {
    const out = [], at = this.pos, W = this.game.world;
    const add = (id, r, on = true, sky = false) => { if (on && this.here(id)) out.push({ id, pos: at[id], r, level: SIGHTS[id].level, sky }); };
    at.pteranodon = this.flyer.position; add('pteranodon', 3.4, true, true);
    at.dragonfly = this.bug.position; add('dragonfly', 0.45);
    if (W.volcanoTop) { at.volcano = W.volcanoTop; add('volcano', 9); }
    at.moon = W.moon.position; add('moon', 6, true, true);
    // the later ones (#109)
    at.quetzalcoatlus = this.quetzal.position; add('quetzalcoatlus', 4.5, this.quetzal.visible, true);
    add('gallimimus', 4, this.gallis.some((g) => g.visible));
    add('geyser', 1.2, this.spot.geyser.on && this.gy.h > 1.6);
    add('butterflies', 0.6, this.spot.bush.on);
    add('fireflies', 0.8, this.spot.bush.on && this.glow.visible);
    add('lava', 4, !!this.lava?.visible);
    add('compsognathus', 0.35, this.compy.visible);
    add('mammals', 0.42, this.spot.mammals.on && this.fam.up > 0.7);
    add('deinosuchus', 1.2, this.crocS.up > 0.75);
    add('microraptor', 0.55, this.raptor.visible);
    add('mosasaur', 3, this.mosa.visible || (this.ms.splashT >= 0 && this.ms.splashT < 2));
    add('rhamphorhynchus', 1, this.rhampho.visible);
    add('pachyrhinosaurus', 3, this.pachys.some((g) => g.visible));
    add('dimetrodon', 0.6, this.dimetro.visible);
    add('turtle', 0.5);
    add('longnecks', 6, this.herdPos.y > 7 && this.herd.some((g) => g.visible));
    add('nest', 1.5);
    add('archaeopteryx', 0.5, this.spot.archaeopteryx.on);
    add('lizard', 0.4, this.spot.lizard.on);
    add('plesiosaur', 1.6, this.sea.up > 0.75);
    add('snail', 0.28, this.spot.snail.on);
    add('ammonite', 0.42, this.spot.ammonite.on);
    add('mammal', 0.3, this.spot.mammal.on && this.mam.up > 0.7);
    add('shootingstar', 7, this.starLife > 0.08 && this.starLife < 0.92, true);
    return out;
  }

  // ---------------------------------------------------------------- where things stand
  /** A point behind the fence: `deg` round the park, `out` metres outside it (less where the trees begin). */
  _rimPoint(deg, out, v) {
    const b = this.game.world.bounds, th = (deg * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
    for (let o = out; ; o *= 0.8) {
      v.set(c * (b.rx + o), 0, -s * (b.rz + o));
      if (o < 0.3 || (v.x * v.x) / (9.5 * 9.5) + ((v.z + 0.5) * (v.z + 0.5)) / (6.2 * 6.2) < 1) return v;
    }
  }

  /** How much of something `h` tall standing at p shows from where the child stands: 0 … 3 (trees, rocks and decorations can be in the way). */
  _shows(p, h) {
    const G = this.game, from = G.world.camBase, to = this._v;
    let n = 0;
    for (const k of [0.35, 0.7, 1]) if (clearLine(G, from, to.set(p.x, h * k, p.z), false)) n++;
    return n;
  }

  /** The place, the size of the park or the decorations changed: everybody finds a spot where it can be seen. */
  _settle() {
    const G = this.game, W = G.world, T = W.theme;
    const cam = W.camBase, taken = [], p = new V3();
    const b = new GeoBuf();
    for (const R of this.rim) {
      R.on = (R.ids ?? [R.id]).some((id) => this.arrived(id) && this._fits(id, false)); // (in this place, and arrived: #109)
      if (!R.on) continue;
      const perch = this.perch[R.id];
      // the nearest spot to its own place that can be seen (or the best seen): seen comes first (it must be
      // found with the binoculars), then how much of it shows.
      let best = -1, room = -1;
      for (let i = 0; i < NEAR.length; i++) {
        if (i === 7 && best >= 8) break; // (further than 18° only when nothing nearer can be seen: the others stay where they always were)
        this._rimPoint(R.deg + NEAR[i], R.out, p);
        const near = taken.reduce((m, q) => Math.min(m, q.distanceTo(p)), 9);
        // (no spot 1.5 m from the others in a small park: the roomiest one, never the middle of the park, #109)
        if (near < 1.5) { if (best < 0 && near > room) { room = near; R.pos.copy(p); } continue; }
        const n = this._shows(p, perch.h), score = (n > 0) * 8 + n;
        if (score > best) { best = score; R.pos.copy(p); }
        if (n === 3) break;
      }
      taken.push(R.pos);
      R.yaw = Math.atan2(cam.x - R.pos.x, cam.z - R.pos.z) * 0.8; // turned (mostly) towards the child
      R.h = perch.h;
      const m = new THREE.Matrix4().makeRotationY(R.yaw).setPosition(R.pos);
      put(b, perch.b, m);
      R.seat.copy(perch.seat).applyMatrix4(m);
    }
    // the turtle's stretch of the rim: from 48° round to 132°
    this.turtleTo = 132;
    if (this.near) { G.scene.remove(this.near); this.near.geometry.dispose(); }
    this.near = new THREE.Mesh(b.build(), W.sceneryMat);
    this.near.castShadow = true; this.near.receiveShadow = true;
    G.scene.add(this.near);
  }

  /** A new place: its colours for the rocks and the wood, and the far hill and the nest rock. */
  _theme() {
    const G = this.game, W = G.world, T = W.theme;
    this.themeId = W.themeId;
    this.perch = Object.fromEntries(Object.entries(PERCH).map(([id, f]) => [id, f(T)]));
    for (const P of Object.values(this.perch)) { let r = 0; for (let i = 0; i < P.b.pos.length; i += 3) r = Math.max(r, Math.hypot(P.b.pos[i], P.b.pos[i + 2])); P.r = r; } // (how far it reaches out on the ground)
    const b = new GeoBuf();
    // the far hill
    const lo = col(T.hills[0]), hi = col(T.hills[1]), NX = 26, NZ = 8;
    const at = (i, j) => { const x = lerp(RIDGE.x0, RIDGE.x1, i / NX), d = ((j / NZ) * 2 - 1) * RIDGE.w; return P(x, ridgeAt(x, d), ridgeZ(x) + d); };
    const cAt = (v) => lo.clone().lerp(hi, clamp(v.y / RIDGE.h, 0, 1));
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const p0 = at(i, j), p1 = at(i + 1, j), p2 = at(i + 1, j + 1), p3 = at(i, j + 1);
      b.quad(p0, p3, p2, p1, cAt(p0), cAt(p3), cAt(p2), cAt(p1));
    }
    // the nest rock
    const rA = col(T.rock[0]), rB = col(T.rock[1]), hs = [0, 3, 6, 9, 12, 14.3, TOWER.h], rs = [4.0, 3.2, 2.7, 2.35, 2.1, 1.95, 1.7], seg = 9;
    const tp = (i, j) => { const a = (j / seg) * Math.PI * 2, r = rs[i] * (1 + 0.13 * Math.sin(j * 2.3 + i * 1.7) + 0.06 * Math.sin(j * 5.1 + i)); return P(TOWER.x + Math.cos(a) * r, hs[i], TOWER.z + Math.sin(a) * r); };
    for (let i = 0; i < hs.length - 1; i++) for (let j = 0; j < seg; j++) {
      const c = rA.clone().lerp(rB, clamp(0.25 + 0.5 * ((i + j) % 2) + 0.2 * Math.sin(i * 3.3 + j), 0, 1));
      b.quad(tp(i, j), tp(i + 1, j), tp(i + 1, j + 1), tp(i, j + 1), c);
    }
    const top = P(TOWER.x, TOWER.h + 0.1, TOWER.z);
    for (let j = 0; j < seg; j++) b.tri(top, tp(hs.length - 1, j + 1), tp(hs.length - 1, j), rB);
    // the nest: a ring of sticks, two eggs
    const twig = col(0x8a6238), twigD = col(0x5f4226), egg = col(0xf3ecd8), speck = col(0xbfd4d0);
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2, a2 = a + 0.75, r = 1.2, y = TOWER.h + 0.18 + (j % 3) * 0.12;
      tube(b, [P(TOWER.x + Math.cos(a) * r, y, TOWER.z + Math.sin(a) * r), P(TOWER.x + Math.cos(a2) * (r + 0.12), y + 0.1, TOWER.z + Math.sin(a2) * (r + 0.12))], [0.11, 0.08], () => (j % 2 ? twig : twigD), 4);
    }
    // (seen from far below: the eggs lie on the front edge, or the sticks would hide them)
    for (const [x, z, y] of [[-0.8, 0.95, 0.56], [0.9, 0.85, 0.6]]) blob(b, [TOWER.x + x, TOWER.h + y, TOWER.z + z], [0.22, 0.28, 0.22], (v) => (Math.sin(v.x * 9) * Math.sin(v.y * 8) > 0.5 ? speck : egg), [0.3, 0, 0.3], ico);
    if (this.far) { G.scene.remove(this.far); this.far.geometry.dispose(); }
    this.far = new THREE.Mesh(b.build(), W.sceneryMat);
    G.scene.add(this.far);
    // the lava (#109): two glowing streams down the side of the volcano that faces the park, on its real slope
    if (this.lava) { G.scene.remove(this.lava); this.lava.geometry.dispose(); this.lava.material.dispose(); this.lava = null; }
    if (T.volcano && W.volcanoTop && W.far) {
      const ray = new THREE.Raycaster(), lb = new GeoBuf(), hot = col(0xffa21c), red = col(0xe02a0a), V = W.volcanoTop;
      const on = (x, y) => { ray.set(P(x, y, V.z + 45), P(0, 0, -1)); const h = ray.intersectObject(W.far)[0]; return h && h.point.z > V.z ? h.point.add(P(0, 0, 0.6)) : null; };
      for (const [x0, drift] of [[-1.8, -0.55], [1.6, 0.4]]) {
        const pts = [];
        for (let k = 0; k <= 9; k++) { const p = on(V.x + x0 + drift * k * (1 + k * 0.08), V.y - 0.6 - k * 1.25); if (p) pts.push(p); }
        for (let k = 0; k + 1 < pts.length; k++) {
          const a = pts[k], c = pts[k + 1], w0 = 0.55 + k * 0.12, w1 = w0 + 0.12, c0 = hot.clone().lerp(red, k / 9), c1 = hot.clone().lerp(red, (k + 1) / 9);
          lb.quad(P(a.x - w0, a.y, a.z), P(a.x + w0, a.y, a.z), P(c.x + w1, c.y, c.z), P(c.x - w1, c.y, c.z), c0, c0, c1, c1);
        }
      }
      if (lb.pos.length) {
        // (unlit and solid: added light on the hazy grey slope came out white by day; unlit, it glows by itself at night)
        this.lava = new THREE.Mesh(lb.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, side: THREE.DoubleSide }));
        this.lava.visible = false;
        G.scene.add(this.lava);
      }
    }
    this.chick.position.set(TOWER.x, TOWER.h + 0.35, TOWER.z + 0.45);
    this.pos.nest.set(TOWER.x, TOWER.h + 1.0, TOWER.z + 0.4);
    this.sea.phase = 'down'; this.sea.up = 0; this.sea.t = 3;
  }

  // ---------------------------------------------------------------- every frame
  /** The creatures that move about (no cover for hide and seek: scenes/games/hide.js measure). */
  movers() {
    return [this.flyer, this.bug, ...this.herd, this.plesio, this.bird, this.chick, this.turtle, this.lizard, this.snail, this.mammal, this.quetzal, ...(this.gallis ?? []),
      ...(this.flies ?? []), this.compy, this.croc, ...(this.family ?? [])].filter(Boolean);
  }

  /**
   * Has the park changed (its place, its size, the decorations, the sights he found)? Then what stands round the rim
   * settles again (_settle). Every 0.5 s from update, and at once when asked: hide and seek measures its hiders the frame
   * the screen turns, and a rim rebuilt up to 0.5 s later left one a sliver behind it (#210's second review).
   */
  relayout() {
    const G = this.game, W = G.world, b = W.bounds;
    if (!W.theme) return;
    this.keyT = 0.5;
    let sig = 0;
    for (const d of G.decor?.list ?? []) if (!d.far && !d.held) sig += d.pos.x * 13.7 + d.pos.z * 7.1 + 1;
    const key = `${W.themeId}|${b.rx.toFixed(2)}|${b.rz.toFixed(2)}|${W.camBase.z.toFixed(1)}|${sig.toFixed(1)}|${(G.save.sights ?? []).length}`;
    if (key !== this.key) { this.key = key; this._settle(); }
  }

  update(dt) {
    const G = this.game, W = G.world, night = W.night; // 0 day … 1 night
    this.t += dt;
    const t = this.t, day = night < 0.6;
    // the Pteranodon glides a wide, lazy loop behind the park (it sleeps at night)
    const F = this.flyer;
    const a = t * 0.075; // slow enough to keep in a pair of binoculars
    F.visible = day;
    F.position.set(Math.sin(a) * 20, 22 + Math.sin(t * 0.37) * 2, -22 + Math.cos(a) * 8); // high: clear of the tree tops
    const vx = Math.cos(a) * 20, vz = -Math.sin(a) * 8;
    F.rotation.set(0, Math.atan2(vx, vz), 0, 'YXZ');
    F.rotation.z = -Math.cos(a) * 0.22; // banks into the turn
    const glide = Math.sin(t * 0.5) > 0.55 ? 0.15 : 1; // now and then it just sails
    const flap = Math.sin(t * 3.1) * glide;
    for (const w of F.userData.wings) { w.inner.rotation.z = w.s * (0.12 + flap * 0.42); w.outer.rotation.z = w.s * (Math.sin(t * 3.1 - 0.7) * glide * 0.5 - 0.1); }
    // the dragonfly hums about just outside the paddock, by the bushes on the right
    const b = W.bounds, B = this.bug;
    this.bugHome.set(b.rx + 1.3, 1.25, -b.rz * 0.35);
    const px = this.bugHome.x + Math.sin(t * 0.7) * 0.9 + Math.sin(t * 2.3) * 0.15;
    const py = this.bugHome.y + Math.sin(t * 1.1) * 0.35;
    const pz = this.bugHome.z + Math.sin(t * 0.45 + 1) * 1.2;
    this._v.set(px - B.position.x, 0, pz - B.position.z);
    if (this._v.lengthSq() > 1e-6) B.rotation.y = Math.atan2(this._v.x, this._v.z);
    B.position.set(px, py, pz);
    B.visible = day;
    for (const w of B.userData.wings) w.w.rotation.z = w.s * (0.1 + Math.sin(t * 60 + w.z * 20) * 0.5);

    if (!W.theme) return; // (the park is still being built)
    if (W.themeId !== this.themeId) { this._theme(); this.key = ''; }
    this._clock(dt); // (the later sights arrive on the play clock, #109)
    // has the park changed? (not while somebody is looking: nothing may hop away under the glass)
    this.keyT -= dt;
    if (!this.key || (this.keyT < 0 && G.mode !== 'look')) this.relayout();
    const S = this.spot, cam = W.camBase;

    // the long-necks: up the far hill, along its back, down the other side; then a rest out of sight
    {
      const len = RIDGE.x1 - RIDGE.x0, v = 0.85, walk = (len + 17) / v, rest = 22;
      this.herdU = (this.herdU + dt / (walk + rest)) % 1;
      const lead = RIDGE.x0 + this.herdU * (walk + rest) * v;
      const show = day && this.herdU < walk / (walk + rest);
      this.herd.forEach((g, i) => {
        const H = HERD[i], x = lead - H.back;
        g.visible = show && x > RIDGE.x0 && x < RIDGE.x1;
        if (!g.visible) return;
        const d = i === 1 ? 1.6 : 0, slope = ridgeY(x + 0.5) - ridgeY(x - 0.5); // (the little one walks beside its mother)
        g.position.set(x, ridgeAt(x, d) - 0.15 * H.k, ridgeZ(x) + d);
        g.rotation.set(-Math.atan(slope) * 0.8, Math.PI / 2, Math.sin(t * 1.9 / H.k + i) * 0.02, 'YXZ');
        const T = 3.4 * Math.sqrt(H.k), ph = (t / T + i * 0.37) % 1, reach = (0.3 * v * T) / H.k;
        g.userData.legs.forEach((m, s) => {
          const q = (ph + s * 0.5) % 1;
          if (q < 0.6) swingLegs(m, reach * (1 - (2 * q) / 0.6), 0);
          else { const u = (q - 0.6) / 0.4; swingLegs(m, reach * (2 * u - 1), Math.sin(Math.PI * u) * 0.35); }
        });
      });
      const mid = this.herd[2].visible ? lead - 8.5 : lead; // the middle of the family, at the height of their necks
      this.herdPos.set(mid, ridgeY(mid) + 4, ridgeZ(mid));
      this.pos.longnecks.copy(this.herdPos);
    }

    // the plesiosaur comes up for air where it can be seen, looks about, and dives again
    {
      const Sea = this.sea, on = this.here('plesiosaur');
      Sea.t -= dt;
      if (Sea.phase === 'down' && Sea.t < 0 && on && G.mode !== 'intro') {
        // the lagoon between the palms and the hills: a patch of open water that no tree hides (if there is one)
        const v = this._v, up = _up;
        for (let i = 0; i < 40; i++) {
          const x = -24 + Math.random() * 54, z = -13.5 - Math.random() * 8.5; // where its neck will be
          if (this.ms.phase !== 'down' && this._apart(x, z, this.ms.pos) < 0.3) continue; // (not in front of the Mosasaurus, or behind it)
          const dir = x > 0 ? -1 : 1; // it looks across the water, towards the middle
          Sea.yaw = (dir * Math.PI) / 2;
          Sea.pos.set(x - dir * 1.1, 0, z);
          if ([-2.6, -1.3, 0, 1.3].some((d) => W.blocked(up.set(x + d * dir, 30, z), v.set(x + d * dir, 0.3, z)))) continue; // a hill or a tree stands here
          if (!W.blocked(cam, v.set(x, 2.2, z)) && !W.blocked(cam, v.set(x, 1.0, z)) && !W.blocked(cam, v.set(x + dir * 0.9, 2.5, z))) break;
        }
        Sea.phase = 'up'; Sea.t = 15 + Math.random() * 8;
      } else if (Sea.phase === 'up' && (Sea.t < 0 || !on)) { Sea.phase = 'down'; Sea.t = 5 + Math.random() * 5; }
      Sea.up = clamp(Sea.up + (Sea.phase === 'up' ? dt * 0.55 : -dt * 0.7), 0, 1);
      const M = this.plesio;
      M.visible = Sea.up > 0.01;
      if (M.visible) {
        Sea.pos.x += Math.sin(Sea.yaw) * dt * 0.06; // (hardly: the next tree is never far)
        const k = smooth(Sea.up);
        M.position.set(Sea.pos.x, (W.water?.position.y ?? 0) - 3.6 * (1 - k) + Math.sin(t * 1.3) * 0.08, Sea.pos.z);
        M.rotation.set(Math.sin(t * 0.9) * 0.05 - (1 - k) * 0.5, Sea.yaw + Math.sin(t * 0.5) * 0.12, Math.sin(t * 0.7) * 0.05, 'YXZ');
        this.pos.plesiosaur.set(M.position.x + Math.sin(Sea.yaw) * 1.2, M.position.y + 1.6, M.position.z + Math.cos(Sea.yaw) * 1.2);
      }
    }

    // the chick in the nest stretches and looks about; when its parent glides near it gets excited
    {
      const C = this.chick, near = day && Math.hypot(F.position.x - TOWER.x, F.position.z - TOWER.z) < 11 ? 1 : 0;
      C.visible = true;
      const sleep = smooth((night - 0.5) * 4);
      const bob = Math.max(0, Math.sin(t * (near ? 7 : 1.7))) * (near ? 0.22 : 0.1) * (1 - sleep);
      C.scale.set(1.45, 1.45 * (1 + bob - sleep * 0.25), 1.45);
      C.rotation.set(-bob * 1.2 + sleep * 0.5, Math.atan2(cam.x - TOWER.x, cam.z - TOWER.z) + Math.sin(t * 0.6) * 0.9 * (1 - sleep), 0, 'YXZ');
    }

    // Archaeopteryx on its branch: looks about, flicks its tail, and now and then beats its wings
    {
      const R = S.archaeopteryx, A = this.bird;
      A.visible = R.on;
      if (R.on) {
        const cyc = t % 9, flap = day && cyc < 1.5 ? Math.sin((cyc / 1.5) * Math.PI) : 0; // a burst every nine seconds
        const sleep = smooth((night - 0.5) * 4);
        A.position.copy(R.seat); A.position.y += flap * 0.12 + Math.abs(Math.sin(t * 2.2)) * 0.008;
        A.rotation.set(Math.sin(t * 1.3) * 0.06 - flap * 0.25 + sleep * 0.35, R.yaw + Math.PI / 2 + Math.round(Math.sin(t * 0.43) * 1.4) * 0.22 * (1 - sleep), 0, 'YXZ');
        // folded: swung back along its side and turned on edge; open: out to the sides and beating
        for (const w of A.userData.wings) {
          w.w.rotation.set(-0.95 * (1 - flap), w.s * 1.32 * (1 - flap), w.s * flap * Math.sin(t * 17) * 0.75, 'YXZ');
          w.w.scale.set(lerp(0.6, 1, flap), 1, lerp(0.7, 1, flap));
        }
        this.pos.archaeopteryx.set(A.position.x, A.position.y + 0.3, A.position.z);
      }
    }

    // the turtle plods to and fro behind the fence (at night it stays where it is)
    {
      const Tu = this.turtle, on = !(W.theme.snowfall);
      Tu.visible = on;
      if (on) {
        this.turtleT += dt * (1 - smooth((night - 0.3) * 3));
        const w = 0.04, tt = this.turtleT, deg = (48 + this.turtleTo) / 2 + ((this.turtleTo - 48) / 2) * Math.sin(tt * w), moving = Math.abs(Math.cos(tt * w));
        this._rimPoint(deg, TURTLE_OUT, Tu.position);
        this._rimPoint(deg + (Math.cos(tt * w) > 0 ? 1 : -1), TURTLE_OUT, this._v);
        let dy = Math.atan2(this._v.x - Tu.position.x, this._v.z - Tu.position.z) - this.turtleYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.turtleYaw += clamp(dy, -dt * 1.1, dt * 1.1);
        const step = Math.sin(tt * 5.2) * Math.min(1, moving * 3) * (night < 0.5 ? 1 : 0);
        Tu.position.y = Math.abs(step) * 0.012;
        Tu.rotation.set(0, this.turtleYaw + step * 0.05, step * 0.07, 'YXZ');
        this.pos.turtle.set(Tu.position.x, 0.22, Tu.position.z);
      }
    }

    // the lizard does its push-ups on the warm stone
    {
      const R = S.lizard, L = this.lizard;
      L.visible = R.on && day;
      if (L.visible) {
        const cyc = t % 6.5, push = cyc < 2.4 ? Math.max(0, Math.sin((cyc / 0.6) * Math.PI)) : 0;
        L.position.copy(R.seat);
        L.rotation.set(-push * 0.22 - 0.03, R.yaw + 0.9 + (cyc > 4.2 && cyc < 5.4 ? 0.3 : 0), 0, 'YXZ');
        this.pos.lizard.set(R.seat.x, R.seat.y + 0.1, R.seat.z).addScaledVector(this._v.set(Math.sin(L.rotation.y), 0, Math.cos(L.rotation.y)), 0.25);
      }
    }

    // the snail creeps along its log
    {
      const R = S.snail, N = this.snail;
      N.visible = R.on;
      if (R.on) {
        const u = Math.sin(t * 0.045), dir = Math.cos(t * 0.045) > 0 ? 1 : -1, pulse = Math.sin(t * 2.4);
        const ax = Math.cos(R.yaw), az = -Math.sin(R.yaw); // the log lies along its own x
        N.position.set(R.seat.x + ax * u * 0.5, R.seat.y, R.seat.z + az * u * 0.5);
        N.rotation.y = R.yaw + (dir * Math.PI) / 2;
        N.scale.set(1.25, 1.25 * (1 + pulse * 0.03), 1.25 * (1 - pulse * 0.06));
        this.pos.snail.set(N.position.x, N.position.y + 0.14, N.position.z);
      }
    }

    // the little mammal looks out of its hole now and then (more often after dark: it is a night animal)
    {
      const R = S.mammal, M = this.mammal, Q = this.mam;
      Q.t -= dt;
      if (Q.t < 0) { Q.out = !Q.out; Q.t = Q.out ? 6 + Math.random() * 3 : lerp(9, 4, night) + Math.random() * lerp(7, 3, night); }
      Q.up = clamp(Q.up + (Q.out && R.on ? dt * 2.6 : -dt * 4), 0, 1);
      M.visible = R.on && Q.up > 0.01;
      if (M.visible) {
        const k = smooth(Q.up);
        M.position.set(R.seat.x, R.seat.y - 0.42 * (1 - k) + Math.sin(t * 9) * 0.004, R.seat.z);
        M.rotation.set(-0.15 + Math.sin(t * 11) * 0.03, R.yaw + Math.round(Math.sin(t * 0.9) * 1.3) * 0.5 * k, 0, 'YXZ');
        this.pos.mammal.set(R.seat.x, R.seat.y + 0.12, R.seat.z);
      }
    }

    // the ammonite does not move (it is stone), but the sun catches it now and then
    {
      const R = S.ammonite, Gl = this.glint, cyc = t % 7;
      this.pos.ammonite.copy(R.seat);
      Gl.visible = R.on && day && cyc < 0.9;
      if (Gl.visible) {
        Gl.position.copy(R.seat).addScaledVector(this._v.subVectors(G.camera.position, R.seat).normalize(), 0.12);
        Gl.position.x += 0.12; Gl.position.y += 0.1;
        Gl.quaternion.copy(G.camera.quaternion);
        Gl.rotateZ(cyc * 0.8);
        Gl.scale.setScalar(0.34 * Math.sin((cyc / 0.9) * Math.PI));
      }
    }

    // a shooting star: at night, every so often, always through the same patch of sky (so he can wait for it)
    {
      const St = this.star;
      if (this.starLife < 0) {
        this.starT -= dt;
        if (this.starT < 0 && night > 0.8) { this.starLife = 0; this.starYaw = -0.62 + Math.random() * 0.12; this.starPitch = 0.6 + Math.random() * 0.05; }
      } else {
        this.starLife += dt / 3.4;
        if (this.starLife >= 1 || night < 0.5) { this.starLife = -1; this.starT = 7 + Math.random() * 7; }
      }
      St.visible = this.starLife >= 0;
      if (St.visible) {
        const u = this.starLife, yaw = this.starYaw + u * 0.24, pitch = this.starPitch - u * 0.1, cp = Math.cos(pitch), R = 96;
        St.position.set(cam.x + Math.sin(yaw) * cp * R, cam.y + Math.sin(pitch) * R, cam.z - Math.cos(yaw) * cp * R);
        St.lookAt(cam);
        St.rotateZ(-0.4);
        St.scale.setScalar(1.5 * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.5);
        this.pos.shootingstar.copy(St.position);
      }
    }
    this._later(dt, t, day, night, cam);
  }

  /** The later sights (#109), every frame: hidden until they have arrived. */
  _later(dt, t, day, night, cam) {
    const G = this.game, W = G.world, S = this.spot, has = (id) => this.here(id);

    // Quetzalcoatlus: very high, in long straight glides right across the sky, now and then two slow beats of its wings
    {
      const Q = this.quetzal, q = this.qz, on = has('quetzalcoatlus');
      if (q.u < 0) { q.t -= dt; if (q.t < 0 && on) { q.u = 0; q.dir = -q.dir; q.z = -38 - Math.random() * 8; } }
      else { q.u += dt * 3.2 / 170; if (q.u > 1 || !on) { q.u = -1; q.t = 18 + Math.random() * 14; } }
      Q.visible = on && q.u >= 0;
      if (Q.visible) {
        const x = q.dir * (q.u * 170 - 85);
        Q.position.set(x, 33 + Math.sin(t * 0.21) * 1.5, q.z + Math.sin(q.u * 5) * 3);
        Q.rotation.set(Math.sin(t * 0.3) * 0.04, q.dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(t * 0.17) * 0.12, 'YXZ');
        const beat = (t % 11) < 2.6 ? Math.sin(((t % 11) / 2.6) * Math.PI * 2) : 0; // (two slow beats, then it sails on)
        for (const w of Q.userData.wings) { w.inner.rotation.z = w.s * (0.06 + beat * 0.35); w.outer.rotation.z = w.s * (beat * 0.25 - 0.05); }
      }
    }

    // Gallimimus: a little herd runs along the far hill (in front of the long-necks' path), stops in the lane to look, and runs on
    {
      const Gm = this.gal, on = has('gallimimus');
      if (Gm.u < 0) { Gm.t -= dt; if (Gm.t < 0 && on && !(this.pc.u >= 0)) { Gm.u = 0; Gm.stop = -1; } } // (not while the Pachyrhinosaurus walk their lane)
      else {
        // (they stop for a few seconds where the lane through the trees lets him see them from a small park)
        if (Gm.stop < 0 && RIDGE.x1 + 6 - Gm.u < GALLI_STOP) Gm.stop = 4.5;
        if (Gm.stop > 0) Gm.stop = Math.max(0, Gm.stop - dt); else Gm.u += dt * 4.2; // (0: it has stopped once; it used to go below 0 and stop again, for ever)
        if (RIDGE.x1 + 6 - Gm.u < RIDGE.x0 - 16 || !on) { Gm.u = -1; Gm.t = 26 + Math.random() * 20; }
      }
      const lead = RIDGE.x1 + 6 - Gm.u, running = !(Gm.stop > 0);
      let n = 0;
      this.gallis.forEach((g, i) => {
        const x = lead + [0, 3.2, 5.8, 8.6, 10.4][i], d = 3.4 + [0, -0.9, 0.8, 0.2, -0.4][i];
        g.visible = on && Gm.u >= 0 && x > RIDGE.x0 + 1 && x < RIDGE.x1 - 1;
        if (!g.visible) return;
        const ph = t * 9 + i * 1.7, slope = ridgeAt(x + 0.5, d) - ridgeAt(x - 0.5, d);
        const bob = runPose(g, ph, running ? 1 : 0);
        g.position.set(x, ridgeAt(x, d) - 0.1 + bob * g.scale.y, ridgeZ(x) + d);
        g.rotation.set(Math.atan(slope) * 0.8, -Math.PI / 2 + (running ? 0 : Math.sin(t * 1.3 + i) * 0.5), 0, 'YXZ'); // (stopped: they look about)
        if (!n++) this.galPos.set(0, 0, 0);
        this.galPos.add(g.position);
      });
      if (n) { this.galPos.divideScalar(n); this.galPos.y += 2; this.pos.gallimimus.copy(this.galPos); }
    }

    // the geyser: steam rises from its pool; now and then it bubbles and shoots up with a whoosh
    {
      const R = S.geyser, Gy = this.gy, on = R.on && has('geyser');
      Gy.t -= dt;
      if (Gy.phase === 'rest' && Gy.t < 0) { Gy.phase = 'bubble'; Gy.t = 1.4; }
      else if (Gy.phase === 'bubble' && Gy.t < 0) { Gy.phase = 'up'; Gy.t = 5.5; if (on && !G.night && ['play', 'look'].includes(G.mode)) G.audio.sfx('gush', { gain: G.mode === 'look' ? 0.8 : 0.45 }); }
      else if (Gy.phase === 'up' && Gy.t < 0) { Gy.phase = 'rest'; Gy.t = 16 + Math.random() * 14; }
      const want = Gy.phase === 'up' ? 4.3 + Math.sin(t * 7) * 0.25 : 0;
      Gy.h += (want - Gy.h) * Math.min(1, dt * (want > Gy.h ? 5 : 1.6));
      const Sp = this.spout;
      Sp.visible = on && Gy.h > 0.05;
      if (Sp.visible) {
        Sp.position.copy(R.seat);
        Sp.scale.set(1 + Math.sin(t * 13) * 0.05, Gy.h, 1 + Math.cos(t * 11) * 0.05);
        this.pos.geyser.set(R.seat.x, R.seat.y + Gy.h * 0.6, R.seat.z);
        const P = this.spray.geometry.attributes.position; // (drops thrown out of the top, falling back round the pool)
        for (let i = 0; i < P.count; i++) {
          const u = (t * 0.9 + i * 0.37) % 1, a = i * 2.4, out = u * (0.7 + (i % 3) * 0.25);
          P.setXYZ(i, R.seat.x + Math.sin(a) * out, R.seat.y + Gy.h * (1 - u * u * 0.95) + u * 0.4, R.seat.z + Math.cos(a) * out);
        }
        P.needsUpdate = true;
      }
      this.spray.visible = Sp.visible && Gy.h > 1;
      for (const m of this.steam) {
        m.visible = on;
        if (!on) continue;
        m.userData.t = (m.userData.t + dt * (Gy.phase === 'up' ? 0.5 : 0.16)) % 1;
        const u = m.userData.t, big = Gy.phase === 'up' ? 1.6 : 1;
        m.position.set(R.seat.x + Math.sin(u * 4 + t * 0.3) * 0.3, R.seat.y + 0.2 + u * 2.4 * big, R.seat.z);
        m.scale.setScalar((0.5 + u * 1.3) * big);
        m.material.opacity = Math.sin(Math.PI * u) * (Gy.phase === 'bubble' ? 0.7 : 0.4) * (W.theme?.snowfall ? 1.2 : 0.8);
      }
    }

    // butterflies round the bush in flower by day; fireflies at night
    {
      const R = S.bush, by = R.on && has('butterflies');
      this.flies.forEach((f, i) => {
        f.visible = by;
        if (!f.visible) return;
        const ph = t * (0.35 + i * 0.07) + i * 1.6, rest = Math.sin(t * 0.23 + i * 2.1) > 0.55; // (now and then one sits on a flower)
        const r = rest ? 0.42 : 0.55 + 0.2 * Math.sin(ph * 1.7), y = rest ? 0.7 + 0.06 * Math.sin(i) : 0.55 + 0.5 * (0.5 + 0.5 * Math.sin(ph * 2.3 + i));
        f.position.set(R.seat.x + Math.sin(ph) * r, R.seat.y - 0.75 + y, R.seat.z + Math.cos(ph) * r * 0.8);
        f.rotation.set(0, ph + Math.PI / 2, 0);
        const flap = rest ? 0.9 + Math.sin(t * 2 + i) * 0.25 : 0.2 + Math.sin(t * 22 + i) * 0.9; // (sitting: the wings fold up, open slowly)
        for (const w of f.userData.wings) w.w.rotation.z = w.s * flap;
      });
      this.pos.butterflies.set(R.seat.x, R.seat.y - 0.1, R.seat.z);
      const ff = R.on && has('fireflies'), P = this.glow.geometry.attributes.position, C = this.glow.geometry.attributes.color;
      this.glow.visible = ff;
      if (ff) {
        for (let i = 0; i < P.count; i++) {
          const a = t * (0.2 + (i % 5) * 0.05) + i * 2.4, r = 0.5 + (i % 4) * 0.25;
          P.setXYZ(i, R.seat.x + Math.sin(a) * r, R.seat.y - 0.55 + ((i * 0.37) % 1) * 1.3 + Math.sin(t * 0.8 + i) * 0.2, R.seat.z + Math.cos(a) * r * 0.8);
          const k = 0.15 + 0.85 * Math.max(0, Math.sin(t * (1.3 + (i % 3) * 0.4) + i * 1.9)) ** 1.5;
          C.setXYZ(i, 0.85 * k, 1 * k, 0.4 * k);
        }
        P.needsUpdate = true; C.needsUpdate = true;
        this.pos.fireflies.set(R.seat.x, R.seat.y, R.seat.z);
      }
    }

    // lava glows down the side of the volcano (brighter at night); now and then the volcano puffs a big cloud
    {
      const L = this.lava, on = !!L && has('lava'), V = W.volcanoTop;
      if (L) L.visible = on;
      this.lavaGlow.visible = on;
      if (on) {
        const pulse = 0.75 + 0.25 * Math.sin(t * 1.7) * Math.sin(t * 0.6 + 1);
        L.material.opacity = lerp(0.8, 1, night) * (0.85 + 0.15 * pulse);
        this.lavaGlow.position.set(V.x, V.y + 0.8, V.z + 1);
        this.lavaGlow.scale.setScalar(lerp(6, 9, night) * pulse);
        this.lavaGlow.material.opacity = lerp(0.6, 0.9, night) * pulse;
        this.pos.lava.set(V.x, V.y - 0.8, V.z + 4); // (the glowing top: lower down, the trees hide it from a small park)
      }
      this.burpT -= dt;
      if (this.burpT < 0 && on) { this.burpT = 18 + Math.random() * 14; this.burp.forEach((m, i) => { m.userData.u = -i * 0.12; }); }
      for (const m of this.burp) {
        const u = m.userData.u ?? 1;
        m.visible = on && u < 1;
        if (!m.visible) continue;
        m.userData.u = u + dt * 0.11;
        if (u < 0) { m.material.opacity = 0; continue; }
        m.position.set(V.x - 1 + u * 5, V.y + 1 + u * 13, V.z);
        m.scale.setScalar(4 + u * 11);
        m.material.opacity = Math.sin(Math.PI * Math.min(1, u * 1.2)) * lerp(0.75, 0.3, night);
      }
    }

    // Compsognathus: a tiny dinosaur dashes along behind the fence, stops to look about, and dives into the ferns again
    {
      const Cm = this.compy, c = this.cg, on = has('compsognathus');
      if (c.hide > 0 || !on) { c.hide -= dt; Cm.visible = false; if (c.hide <= 0 && on) { c.dir = Math.random() < 0.5 ? 1 : -1; c.deg = c.dir > 0 ? 26 : 154; c.hide = 0; c.run = 1; c.t = 1 + Math.random(); } }
      else {
        c.t -= dt;
        if (c.t < 0) { c.run = c.run ? 0 : 1; c.t = c.run ? 0.8 + Math.random() * 1.6 : 1.4 + Math.random() * 2.2; if (!c.run && Math.random() < 0.2) c.dir = -c.dir; }
        const b = W.bounds, rad = (b.rx + b.rz) / 2 + 1.35;
        c.deg += c.run * c.dir * dt * (2.6 / rad) * (180 / Math.PI);
        if (c.deg < 22 || c.deg > 158) { c.hide = 14 + Math.random() * 16; Cm.visible = false; }
        else {
          Cm.visible = true;
          this._rimPoint(c.deg, 1.35, Cm.position);
          this._rimPoint(c.deg + c.dir, 1.35, this._v);
          const bob = runPose(Cm, t * 16, c.run);
          Cm.position.y = bob * Cm.scale.y;
          Cm.rotation.set(0, Math.atan2(this._v.x - Cm.position.x, this._v.z - Cm.position.z) + (c.run ? 0 : Math.round(Math.sin(t * 1.9) * 1.3) * 0.6), 0, 'YXZ');
          this.pos.compsognathus.set(Cm.position.x, 0.32, Cm.position.z);
        }
      }
    }

    // the family of little mammals: mother and two young look out of their burrow together (by day more often)
    {
      const R = S.mammals, Q = this.fam;
      Q.t -= dt;
      if (Q.t < 0) { Q.out = !Q.out; Q.t = Q.out ? 6 + Math.random() * 3 : lerp(4, 10, night) + Math.random() * 5; }
      Q.up = clamp(Q.up + (Q.out && R.on ? dt * 2.2 : -dt * 3.5), 0, 1);
      const on = R.on && has('mammals');
      this.family.forEach((M, i) => {
        const k = smooth(Q.up * 1.5 - i * 0.25); // (the mother first, then the young ones)
        M.visible = on && k > 0.01;
        if (!M.visible) return;
        const side = [0, -0.17, 0.17][i], back = [-0.03, 0.06, 0.06][i];
        M.position.set(R.seat.x + Math.cos(R.yaw) * side + Math.sin(R.yaw) * back, R.seat.y - 0.42 * (1 - k) + Math.sin(t * 9 + i) * 0.004, R.seat.z - Math.sin(R.yaw) * side + Math.cos(R.yaw) * back);
        M.rotation.set(-0.15 + Math.sin(t * 11 + i) * 0.03, R.yaw + Math.round(Math.sin(t * 0.9 + i * 2) * 1.3) * 0.4 * k, 0, 'YXZ');
      });
      this.pos.mammals.set(R.seat.x, R.seat.y + 0.12, R.seat.z);
    }

    // Deinosuchus: only its eyes and the tip of its snout above the water; it drifts, blinks, sinks, and comes up somewhere else
    {
      const Cr = this.crocS, on = has('deinosuchus');
      Cr.t -= dt;
      if (Cr.phase === 'down' && Cr.t < 0 && on && G.mode !== 'intro') {
        const v = this._v, sea = this.sea.pos;
        for (let i = 0; i < 40; i++) {
          const x = -22 + Math.random() * 50, z = -13.5 - Math.random() * 7;
          if (Math.hypot(x - sea.x, z - sea.z) < 8) continue; // (not on top of the plesiosaur)
          Cr.pos.set(x, 0, z); Cr.yaw = (x > 0 ? -1 : 1) * (Math.PI / 2) + (Math.random() - 0.5) * 0.6;
          if (!W.blocked(cam, v.set(x, 0.25, z)) && !W.blocked(cam, v.set(x + Math.sin(Cr.yaw) * 1.5, 0.2, z + Math.cos(Cr.yaw) * 1.5))) break;
        }
        Cr.phase = 'up'; Cr.t = 18 + Math.random() * 8;
      } else if (Cr.phase === 'up' && (Cr.t < 0 || !on)) { Cr.phase = 'down'; Cr.t = 8 + Math.random() * 6; }
      Cr.up = clamp(Cr.up + (Cr.phase === 'up' ? dt * 0.5 : -dt * 0.6), 0, 1);
      const M = this.croc, wy = W.water?.position.y ?? 0;
      M.visible = on && Cr.up > 0.01;
      this.ripple.visible = M.visible;
      if (M.visible) {
        Cr.pos.x += Math.sin(Cr.yaw) * dt * 0.12; Cr.pos.z += Math.cos(Cr.yaw) * dt * 0.12;
        const k = smooth(Cr.up);
        M.position.set(Cr.pos.x, wy - 0.45 * (1 - k) + Math.sin(t * 1.1) * 0.02, Cr.pos.z);
        M.rotation.set(0, Cr.yaw + Math.sin(t * 0.4) * 0.08, 0, 'YXZ');
        const blink = (t % 5.3) < 0.18 ? 0.15 : 1; // (it blinks)
        M.scale.set(1.6, 1.6 * lerp(1, blink, 0.25), 1.6);
        const rp = this.ripple, u = (t * 0.35) % 1;
        rp.position.set(M.position.x + Math.sin(Cr.yaw) * 0.8, wy + 0.02, M.position.z + Math.cos(Cr.yaw) * 0.8);
        rp.scale.setScalar(0.8 + u * 1.6);
        rp.material.opacity = 0.4 * (1 - u) * k;
        this.pos.deinosuchus.set(M.position.x + Math.sin(Cr.yaw) * 0.6, wy + 0.25, M.position.z + Math.cos(Cr.yaw) * 0.6);
      }
    }
    this._later2(dt, t, day, cam);
  }

  // ---------------------------------------------------------------- the second five (December 2026)
  /** The palms and tree ferns behind the park that something could cling to (rebuilt when the park changes). */
  _trees() {
    if (this.treesKey !== this.key) {
      const W = this.game.world, cam = W.camBase;
      this.treesKey = this.key;
      this.trees = (W.occluders ?? []).filter((o) => o.stem && o.stem.h > 3.6 && o.z < -2 && Math.hypot(o.x - cam.x, o.z - cam.z) < 34);
    }
    return this.trees;
  }

  /** A point on the side of a tree's trunk (side s = ±1, as seen from where the child stands), y metres up. Returns the way into the trunk. */
  _trunkAt(o, y, s, out) {
    const st = o.stem, cam = this.game.world.camBase, u = clamp((y - st.at.y) / st.h, 0, 1);
    const cx = st.at.x + st.lean.x * u * u * st.h, cz = st.at.z + st.lean.z * u * u * st.h, r = lerp(st.r0, st.r1, u) * 1.08 + 0.05;
    let tx = cam.x - cx, tz = cam.z - cz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const sx = tz * s, sz = -tx * s; // (across the line of sight: seen from the side, it shows its whole shape)
    out.set(cx + sx * r + tx * 0.06, y, cz + sz * r + tz * 0.06);
    return Math.atan2(-sx, -sz); // (its belly to the trunk)
  }

  /** The heights it clings at on a tree: where it lands after a glide, and where it climbs to. */
  _clingYs(o) { const hi = clamp(o.stem.h * 0.7, 2.6, 5); return [Math.max(2.1, hi - 0.9), hi]; }

  /** The next tree for the Microraptor: 3–11 m from the one it is on, where it can be seen landing, climbing and on the way. */
  _raptorPick(from, at) {
    const G = this.game, cam = G.world.camBase, p = new V3(), q = new V3(), ok = [];
    const seen = (v) => clearLine(G, cam, v, false) && clearLine(G, cam, q.copy(v).setY(v.y + 0.35), false);
    for (const o of this._trees()) {
      if (o === from) continue;
      const d = from ? Math.hypot(o.x - from.x, o.z - from.z) : 0;
      if (from && (d < 3 || d > 11)) continue;
      let s = Math.random() < 0.5 ? 1 : -1;
      if (from) { const tx = cam.x - o.x, tz = cam.z - o.z; s = tz * (from.x - o.x) - tx * (from.z - o.z) > 0 ? 1 : -1; } // (it lands on the side it came from)
      const [lo, hi] = this._clingYs(o);
      this._trunkAt(o, hi, s, p); if (!seen(p)) continue;
      this._trunkAt(o, lo, s, p); if (!seen(p)) continue;
      if (from && !clearLine(G, cam, p.lerp(at, 0.5).setY((p.y + at.y) / 2 - 0.45), false)) continue;
      ok.push({ o, s });
    }
    return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null;
  }

  /** How far apart (radians, seen from where the child stands) the point (x, z) and p are: two sea animals do not come up in one line. */
  _apart(x, z, p) {
    const c = this.game.world.camBase, a = Math.atan2(x - c.x, c.z - z) - Math.atan2(p.x - c.x, c.z - p.z);
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  }

  _later2(dt, t, day, cam) {
    const G = this.game, W = G.world, S = this.spot, has = (id) => this.here(id), wy = W.water?.position.y ?? 0, look = G.mode === 'look';

    // Microraptor (the jungle): it clings to the side of a tree trunk, climbs a little, and now and then glides to the next tree
    {
      const M = this.raptor, R = this.mr, on = has('microraptor');
      if (!on) { R.phase = 'off'; R.tree = null; }
      R.t -= dt;
      if (on && R.phase === 'off' && R.t < 0) {
        const first = this._raptorPick(null);
        if (first) { R.tree = first.o; R.side = first.s; [, R.y] = this._clingYs(first.o); R.top = R.y; R.phase = 'rest'; R.t = 5 + Math.random() * 4; } else R.t = 3;
      } else if (R.phase === 'rest' && R.t < 0) {
        this._trunkAt(R.tree, R.y, R.side, R.from);
        const next = this._raptorPick(R.tree, R.from);
        if (next) {
          R.next = next; R.qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.3, this._trunkAt(R.tree, R.y, R.side, R.from), 0, 'YXZ'));
          const [lo, hi] = this._clingYs(next.o);
          R.qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.3, this._trunkAt(next.o, lo, next.s, R.to), 0, 'YXZ'));
          // gliding: nose a little down, and banked so that its back and all four wings face the child (flat, they would be a line)
          const fw = new V3().subVectors(R.to, R.from).setY(0).normalize(), mid = new V3().lerpVectors(R.from, R.to, 0.5);
          const up = new V3().subVectors(cam, mid).normalize().multiplyScalar(0.9).add(Y).addScaledVector(fw, -0.15);
          up.addScaledVector(fw, -up.dot(fw)).normalize();
          R.qg = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3().crossVectors(up, fw), up, fw));
          R.lo = lo; R.top = hi; R.dur = Math.max(1.8, R.from.distanceTo(R.to) / 3.2); R.u = 0; R.phase = 'glide';
        } else R.t = 3;
      } else if (R.phase === 'glide') {
        R.u += dt / R.dur;
        if (R.u >= 1) { R.tree = R.next.o; R.side = R.next.s; R.y = R.lo; R.phase = 'climb'; R.t = 2.6; }
      } else if (R.phase === 'climb' && R.t < 0) { R.y = R.top; R.phase = 'rest'; R.t = 7 + Math.random() * 6; }
      M.visible = on && R.phase !== 'off';
      if (M.visible) {
        if (R.phase === 'glide') {
          const u = R.u, k = smooth(u / 0.18) * smooth((1 - u) / 0.18);
          M.position.lerpVectors(R.from, R.to, u); M.position.y -= Math.sin(Math.PI * u) * 0.45;
          if (u < 0.5) M.quaternion.slerpQuaternions(R.qa, R.qg, smooth(u / 0.18)); else M.quaternion.slerpQuaternions(R.qg, R.qb, smooth((u - 0.82) / 0.18));
          raptorWings(M, k, t);
        } else {
          if (R.phase === 'climb') R.y = lerp(R.lo, R.top, smooth(1 - R.t / 2.6)) + Math.abs(Math.sin(t * 7)) * 0.03; // (in little hops)
          const yaw = this._trunkAt(R.tree, R.y, R.side, M.position);
          const peek = Math.round(Math.sin(t * 0.5 + 1) * 1.2) * 0.22; // (now and then it leans out and looks round)
          M.rotation.set(-1.3 + Math.sin(t * 2.1) * 0.03, yaw + peek * R.side, Math.sin(t * 1.3) * 0.06, 'YXZ');
          const cyc = t % 7.5; // (now and then it stretches its wings: a flash of blue)
          raptorWings(M, R.phase === 'rest' && cyc < 1.4 ? 0.6 * Math.sin((Math.PI * cyc) / 1.4) : 0, t);
        }
        this.pos.microraptor.copy(M.position);
      }
    }

    // Mosasaurus (the sea): far out it comes up, swims a little with its back and head above the water, rises
    // half out with its nose to the sky, falls back on its side with a big white splash, and leaves rings on the water
    {
      const Ms = this.ms, on = has('mosasaur'), M = this.mosa, v = this._v;
      Ms.t -= dt;
      if (Ms.phase === 'down' && Ms.t < 0 && on && G.mode !== 'intro') {
        for (let i = 0; i < 40; i++) {
          const x = -24 + Math.random() * 48, z = -20.5 - Math.random() * 6.5;
          Ms.yaw = (x > 0 ? -1 : 1) * (Math.PI / 2) + (Math.random() - 0.5) * 0.5;
          if ((this.sea.phase === 'up' || this.sea.up > 0) && this._apart(x + Math.sin(Ms.yaw) * 3, z, this.sea.pos) < 0.3) continue; // (not in front of the plesiosaur, or behind it)
          if (Math.hypot(x - this.crocS.pos.x, z - this.crocS.pos.z) < 7) continue; // (nor on top of the crocodile)
          Ms.pos.set(x, 0, z);
          const fx = Math.sin(Ms.yaw), fz = Math.cos(Ms.yaw);
          if (!W.blocked(cam, v.set(x + fx * 4.5, wy + 0.6, z + fz * 4.5)) && !W.blocked(cam, v.set(x + fx * 3.5, wy + 2.5, z + fz * 3.5))) break;
        }
        Ms.phase = 'swim'; Ms.u = 0; Ms.side = Math.random() < 0.5 ? 1 : -1;
      } else if (Ms.phase === 'swim') { Ms.u += dt / 7; if (Ms.u >= 1 || !on) { Ms.phase = on ? 'breach' : 'down'; Ms.u = 0; Ms.t = 8; } }
      else if (Ms.phase === 'breach') {
        Ms.u += dt / 3.6;
        if (Ms.u >= 0.62 && Ms.splashT < 0) {
          Ms.splashT = 0;
          Ms.splash.set(Ms.pos.x + Math.sin(Ms.yaw) * 3.6, wy, Ms.pos.z + Math.cos(Ms.yaw) * 3.6);
          if (look) G.audio.sfx('gush', { gain: 0.7 });
        }
        if (Ms.u >= 1) { Ms.phase = 'down'; Ms.t = 13 + Math.random() * 9; }
      }
      M.visible = on && (Ms.phase === 'swim' || Ms.phase === 'breach');
      if (M.visible) {
        const fx = Math.sin(Ms.yaw), fz = Math.cos(Ms.yaw);
        let y, pitch, roll = 0;
        if (Ms.phase === 'swim') {
          const k = smooth(Ms.u / 0.22);
          Ms.pos.x += fx * dt * 0.9; Ms.pos.z += fz * dt * 0.9;
          y = wy - 2.6 + 2.15 * k + Math.sin(t * 1.2) * 0.05; pitch = -0.07 - 0.1 * (1 - k);
        } else {
          const u = Ms.u, up = smooth(u / 0.4), fall = smooth((u - 0.4) / 0.24), sink = smooth((u - 0.66) / 0.34);
          Ms.pos.x += fx * dt * 0.6; Ms.pos.z += fz * dt * 0.6;
          pitch = -0.07 - 0.62 * up * (1 - fall) + 0.3 * sink;
          roll = 0.8 * fall * Ms.side;
          y = wy - 0.45 + 0.75 * up * (1 - fall) - 0.35 * fall - 2.8 * sink;
        }
        M.position.set(Ms.pos.x, y, Ms.pos.z);
        M.rotation.set(pitch, Ms.yaw, roll, 'YXZ');
        const reach = 4.2; // (where to aim: its head and shoulders)
        this.pos.mosasaur.set(Ms.pos.x + fx * reach * Math.cos(pitch), Math.max(wy + 0.4, y - Math.sin(pitch) * reach), Ms.pos.z + fz * reach * Math.cos(pitch));
      } else if (on && Ms.splashT >= 0) this.pos.mosasaur.set(Ms.splash.x, wy + 1.2, Ms.splash.z);
      // the splash: drops thrown up and out, falling back; three rings
      const Sp = this.msSpray;
      if (Ms.splashT >= 0) Ms.splashT += dt;
      if (Ms.splashT > 4.5) Ms.splashT = -1;
      const st = Ms.splashT;
      Sp.visible = on && st >= 0 && st < 2.3; // (on: not in the next place after a trip)
      if (Sp.visible) {
        const P = Sp.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const low = i % 2, a = i * 2.4, out = (low ? 0.6 + (i % 5) * 0.35 : 0.9 + (i % 5) * 0.5) * st, vy = low ? 2 + (i % 3) * 0.8 : 4.5 + (i % 4) * 1.6; // (half of them a low white heap, half thrown high)
          P.setXYZ(i, Ms.splash.x + Math.sin(a) * out, Math.max(wy, wy + vy * st - 4.9 * st * st), Ms.splash.z + Math.cos(a) * out * 0.7);
        }
        P.needsUpdate = true;
        Sp.material.opacity = 0.95 * (1 - smooth((st - 1.4) / 0.9));
      }
      this.msFoam.forEach((f, j) => { // (a white cloud of foam where it fell)
        const age = st - j * 0.15;
        f.visible = on && st >= 0 && age > 0 && age < 2.6;
        if (!f.visible) return;
        const side = (j - 1) * 1.6;
        f.position.set(Ms.splash.x + Math.cos(Ms.yaw) * side, wy + 0.8 + age * 0.9 - j * 0.2, Ms.splash.z - Math.sin(Ms.yaw) * side);
        f.scale.setScalar(4 + age * 3 - j * 0.5);
        f.material.opacity = smooth(age / 0.15) * (1 - smooth((age - 1) / 1.6));
      });
      this.msRings.forEach((r, j) => {
        const age = st - j * 0.45;
        r.visible = on && st >= 0 && age > 0 && age < 3.8;
        if (!r.visible) return;
        r.position.set(Ms.splash.x, wy + 0.03, Ms.splash.z);
        r.scale.set(1.2 + age * 2.2, 1, (1.2 + age * 2.2) * 0.8);
        r.material.opacity = 0.55 * (1 - age / 3.8);
      });
    }

    // Rhamphorhynchus (the sea): it flies low across the water, swoops down to skim the surface, and flies on with a little fish
    {
      const Rh = this.rh, on = has('rhamphorhynchus'), F = this.rhampho, v = this._v;
      if (Rh.phase === 'away') {
        Rh.t -= dt;
        if (Rh.t < 0 && on && G.mode !== 'intro') {
          // the stretch of water that shows best between the palms, and the spot in it nearest the middle for the catch
          let best = -1;
          for (const z of [-14.5, -15.5, -16.5, -17.5, -18.5, -19.5, -20.5]) {
            let n = 0, dip = null;
            for (let x = -22; x <= 22; x += 4) if (!W.blocked(cam, v.set(x, wy + 1.6, z))) { n++; if (!W.blocked(cam, v.set(x, wy + 0.5, z)) && (dip === null || Math.abs(x) < Math.abs(dip))) dip = x; }
            if (n + Math.random() * 0.5 > best) { best = n; Rh.z = z; Rh.dip = dip ?? 0; }
          }
          Rh.dir = Math.random() < 0.5 ? 1 : -1; Rh.x = -32 * Rh.dir; Rh.dipped = false; Rh.ringT = -1;
          F.userData.fish.visible = false; Rh.phase = 'fly';
        }
      } else {
        Rh.x += Rh.dir * dt * 4.2;
        if (Rh.x * Rh.dir > 32 || !on) { Rh.phase = 'away'; Rh.t = 14 + Math.random() * 12; }
      }
      F.visible = on && Rh.phase === 'fly';
      if (F.visible) {
        const dd = (Rh.x - Rh.dip) * Rh.dir, swoop = Math.exp(-((dd / 3.4) ** 2)); // (dd < 0: before the catch)
        F.position.set(Rh.x, wy + 2.3 + Math.sin(t * 0.9) * 0.25 - 1.95 * swoop, Rh.z + Math.sin(t * 0.5) * 0.5);
        F.rotation.set((-dd / 3.4) * swoop * 0.9, Rh.dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(t * 0.8) * 0.1, 'YXZ');
        if (!Rh.dipped && dd > 0) {
          Rh.dipped = true; Rh.ringT = 0; F.userData.fish.visible = true; this.rhRing.position.set(Rh.dip, wy + 0.03, Rh.z);
          if (look) G.audio.sfx('plop', { gain: 0.6 });
        }
        const glide = swoop > 0.35 ? 1 : 0, flap = Math.sin(t * 8.5) * (1 - glide);
        for (const w of F.userData.wings) { w.inner.rotation.z = w.s * (0.1 + flap * 0.5 + glide * 0.18); w.outer.rotation.z = w.s * (Math.sin(t * 8.5 - 0.7) * (1 - glide) * 0.45 - 0.05); }
        this.pos.rhamphorhynchus.copy(F.position);
      }
      const rr = this.rhRing;
      if (Rh.ringT >= 0) Rh.ringT += dt;
      rr.visible = on && Rh.ringT >= 0 && Rh.ringT < 2.5;
      if (rr.visible) { rr.scale.setScalar(0.3 + Rh.ringT * 1.1); rr.material.opacity = 0.6 * (1 - Rh.ringT / 2.5); }
    }

    // Pachyrhinosaurus (the snow): a little herd walks slowly along the far hill, in the Gallimimus' lane (they take turns),
    // stops in the gap in the trees for a look about, and walks on
    {
      const Pc = this.pc, on = has('pachyrhinosaurus'), v = 0.9;
      if (Pc.u < 0) { Pc.t -= dt; if (Pc.t < 0 && on && this.gal.u < 0) { Pc.u = 0; Pc.stop = -1; } }
      else {
        if (Pc.stop < 0 && RIDGE.x1 + 4 - Pc.u < GALLI_STOP - 1.5) Pc.stop = 6; // (the herd's middle in the lane through the trees)
        if (Pc.stop > 0) Pc.stop = Math.max(0, Pc.stop - dt); else Pc.u += dt * v;
        if (RIDGE.x1 + 4 - Pc.u < RIDGE.x0 - 12 || !on) { Pc.u = -1; Pc.t = 25 + Math.random() * 20; }
      }
      const lead = RIDGE.x1 + 4 - Pc.u, walking = !(Pc.stop > 0);
      let n = 0;
      this.pachys.forEach((g, i) => {
        const H = PACHY_HERD[i], x = lead + H.back;
        g.visible = on && Pc.u >= 0 && x > RIDGE.x0 + 1 && x < RIDGE.x1 - 1;
        if (!g.visible) return;
        const slope = ridgeAt(x + 0.5, H.d) - ridgeAt(x - 0.5, H.d);
        g.position.set(x, ridgeAt(x, H.d) - 0.12 * H.k, ridgeZ(x) + H.d);
        g.rotation.set(Math.atan(slope) * 0.8, -Math.PI / 2 + (walking ? Math.sin(t * 0.7 + i) * 0.04 : Math.sin(t * 0.9 + i * 2) * 0.35), Math.sin(t * 1.4 / H.k + i) * 0.015, 'YXZ');
        const T = 1.5 * Math.sqrt(H.k), ph = (t / T + i * 0.31) % 1, reach = walking ? (0.3 * v * T) / H.k : 0;
        g.userData.legs.forEach((m, s) => {
          const q = (ph + s * 0.5) % 1;
          if (q < 0.6) swingLegs(m, reach * (1 - (2 * q) / 0.6), 0, PACHY_HIP);
          else { const u = (q - 0.6) / 0.4; swingLegs(m, reach * (2 * u - 1), walking ? Math.sin(Math.PI * u) * 0.18 : 0, PACHY_HIP); }
        });
        if (!n++) this.pcPos.set(0, 0, 0);
        this.pcPos.add(g.position);
      });
      if (n) { this.pcPos.divideScalar(n); this.pcPos.y += 1.6; this.pos.pachyrhinosaurus.copy(this.pcPos); }
    }

    // Dimetrodon: it basks on its warm rock with its sail to the sun, breathes slowly, and now and then turns its head to look
    {
      const R = S.dimetrodon, D = this.dimetro;
      D.visible = R.on && has('dimetrodon');
      if (D.visible) {
        D.position.copy(R.seat);
        D.scale.set(1.45, 1.45 * (1 + Math.sin(t * 1.3) * 0.015), 1.45);
        D.rotation.set(0, R.yaw + 1.35, 0, 'YXZ'); // (side on: the whole sail shows)
        const cyc = t % 9.5, lookK = smooth((cyc - 4) / 0.5) * smooth((7 - cyc) / 0.5);
        D.userData.head.rotation.set(0.04 - lookK * 0.12, -lookK * 0.8, 0, 'YXZ');
        this.pos.dimetrodon.set(R.seat.x, R.seat.y + 0.4, R.seat.z);
      }
    }
  }
}

/** How close the line from a to b passes the point (x, y, z); a big number when the point is behind a or at / beyond b. */
function lineToPoint(a, b, x, y, z) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len2 = dx * dx + dy * dy + dz * dz;
  const u = ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / len2;
  if (u < 0 || u > 0.97) return 1e9;
  return Math.hypot(a.x + dx * u - x, a.y + dy * u - y, a.z + dz * u - z);
}

const _c = new V3(), _up = new V3();
/**
 * Can `to` be seen from `from`? In the way can be: the scenery (exact, World.blocked), a decoration
 * that is more than a flat thing on the ground, and – unless dinos is false – a dinosaur (a ball
 * around its chest; `skip` = the dinosaur that is being looked at).
 */
export function clearLine(game, from, to, dinos = true, skip = null) {
  if (game.world.blocked(from, to)) return false;
  for (const d of game.decor?.list ?? []) if (d.solid && !d.held && lineToPoint(from, to, d.pos.x, 0.55, d.pos.z) < Math.max(0.4, d.solid)) return false;
  if (dinos) for (const a of game.actors) if (a !== skip && !a.removed && lineToPoint(from, to, a.centre(_c).x, _c.y, _c.z) < a.radius * 0.8) return false;
  return true;
}
