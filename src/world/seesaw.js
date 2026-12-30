// The seesaw (the last toy, December 2026): a plank on a pivot lying across the picture, a round padded tub at each end.
// Two riders of about the same size (together.js `similar`, as for tug of war) sit in the tubs facing him, legs dangling
// over the front rim, and rock: the one at the bottom squashes and pushes off, up goes the other with a giggle and wide
// eyes, down it comes with a soft thump and a little dust (a heavy grown-up shakes the world a little). Alone, one sits at
// the low end and HE is the other rider: a tap anywhere on the seesaw pushes the empty end down, and up it goes, "wheee",
// and back. Played as a game of together.js (GAMES.seesaw: a pair, or one rider and him); this file is the toy itself:
// its plank and tubs, how it rocks, and where a rider sits.
//
// The tubs grow to fit their riders (owner, December 2026: cartoonish is fine, it has to work once everybody is grown
// up): each tub is sized from the rider's own seated mesh (seatSize, cached per species and stage), the plank from the
// bigger tub and the longer legs, so the up end's feet always dangle and the low end's rest on the grass. A rider is not
// parented to the tub: Actor._place asks placeRider for its transform (the tub's floor, leaning back half the tilt) and
// model.seatAt gets the grass under its feet every frame (model.js), so a foot rests on the grass, never in it.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';
import { DinoModel, PICTURE } from '../dino/model.js';
import { screenView, onScreen } from '../dino/together.js';

const V3 = THREE.Vector3, DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (u) => u * u * (3 - 2 * u);

/**
 * The plank's tilt at rest (either end on the grass), how much of it a rider leans with (the rest it leans back), how long a
 * hop on or off takes, how far a rider is turned from facing him towards the middle (so its side, sail or plates show and
 * the two ride together; its head still looks at him), how low the tub's rim is (of the hip's height: the thighs show), and
 * the "air pop" at the top (m: up out of its seat and back; a tap on the rider: big), and how far the knees go apart (0:
 * turned towards the middle, a splayed leg on the plank's side reached along the plank; parallel knees read best), and how
 * long his tap waits for somebody (s: a pair first, until `lone` is left; then one alone, asked again until it runs out).
 */
export const SEE = { tilt: 22 * DEG, lean: 0.5, hop: 0.6, off: 0.5, turn: 32 * DEG, lip: 0.6, pop: 0.18, bigPop: 0.32, splay: 0, wait: 7, lone: 4 };
const COL = { plank: 0xf2b84b, edge: 0xd9962f, pivot: 0x4f8fd8, pivotDark: 0x3a70b5, axle: 0xe8544e, wall: [0xe8544e, 0x3f8fe0], band: 0xffffff, pad: 0xffd447, floor: 0xe8c86a, handle: 0xe8443a };
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));

// ------------------------------------------------------------------ the pieces (vertex-coloured, one draw call each)
/** How thick a tub's wall and floor are for an inner radius r (m). Soft and thick: a rider's thighs rest on the padded rim. */
const tubWall = (r) => Math.max(0.05, r * 0.13), tubBase = (r) => Math.max(0.05, r * 0.14);

/** A round padded tub (origin: the middle of its floor, where the rump sits), inner radius r and rim height h (m). */
export function tubInto(b, r, h, hex, at = [0, 0, 0], rot = [0, 0, 0]) {
  const wall = tubWall(r), base = tubBase(r), C = col(hex), dark = col(hex).multiplyScalar(0.78), band = col(COL.band), pad = col(COL.pad), floor = col(COL.floor);
  const T = new THREE.Matrix4().compose(new V3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(1, 1, 1));
  const put = (geo, m, fn) => { b.add(geo, T.clone().multiply(m), fn); geo.dispose(); };
  const H = h + base;
  // the outside: the toy colour, a white band round the middle, darker at the foot
  put(new THREE.CylinderGeometry(r + wall, (r + wall) * 0.92, H, 40, 4, true), M4([0, (h - base) / 2, 0], [1, 1, 1]), (v) => { const u = v.y / H + 0.5; return u < 0.18 ? dark : u > 0.45 && u < 0.62 ? band : C; });
  put(new THREE.CylinderGeometry(r, r * 0.95, h, 40, 1, true), M4([0, h / 2, 0], [1, 1, 1]), () => pad); // (the padding inside)
  put(new THREE.CylinderGeometry(r * 0.95, (r + wall) * 0.92, base, 40), M4([0, -base / 2, 0], [1, 1, 1]), () => floor);
  put(new THREE.TorusGeometry(r + wall / 2, wall * 0.95, 12, 48), M4([0, h, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), () => pad); // (the soft rim)
}
/** A handle on the tub's front rim for the front feet to hold (a red bar on two posts): width w, bar at y over the floor. */
function handleInto(b, r, h, w, y) {
  const wall = tubWall(r), rr = r + wall * 0.5, hx = Math.min(w / 2, rr * 0.85), z = Math.sqrt(rr * rr - hx * hx), th = Math.max(0.018, r * 0.05), C = col(COL.handle);
  const put = (geo, m) => { b.add(geo, m, () => C); geo.dispose(); };
  const top = Math.max(y, h + wall * 0.6), post = top - h;
  for (const x of [-hx, hx]) put(new THREE.CylinderGeometry(th, th, post + th, 10), M4([x, h + post / 2, z], [1, 1, 1]));
  put(new THREE.CylinderGeometry(th * 1.25, th * 1.25, 2 * hx + th * 2, 12), M4([0, top, z], [1, 1, 1], [0, 0, Math.PI / 2]));
  for (const x of [-hx, hx]) put(new THREE.SphereGeometry(th * 1.6, 10, 8), M4([x, top, z], [1, 1, 1]));
}
/** Where on the bar a front foot holds (tub space, the handle's own turn): the bar's height and its distance out from the middle. */
export function handleAt(r, h, w, y) { const wall = tubWall(r), rr = r + wall * 0.5, hx = Math.min(w / 2, rr * 0.85); return { y: Math.max(y, h + wall * 0.6), z: Math.sqrt(rr * rr - hx * hx) }; }
const geoCache = new Map();
function cached(key, fn) { if (!geoCache.has(key)) { const b = new GeoBuf(); fn(b); geoCache.set(key, b.build()); } return geoCache.get(key); }
const tubGeo = (r, h, i) => cached(`tub:${r.toFixed(2)}:${h.toFixed(2)}:${i}`, (b) => tubInto(b, r, h, COL.wall[i]));
const handleGeo = (r, h, w, y) => cached(`handle:${r.toFixed(2)}:${h.toFixed(2)}:${w.toFixed(2)}:${y.toFixed(2)}`, (b) => handleInto(b, r, h, w, y));
/** The plank: a unit box (scaled to length × thickness × width), yellow, its edges a deeper orange, red bands at the ends. */
const boardGeo = () => cached('board', (b) => {
  const top = col(COL.plank), edge = col(COL.edge), red = col(COL.axle);
  const g = new THREE.BoxGeometry(1, 1, 1, 12, 1, 1);
  b.add(g, new THREE.Matrix4(), (v) => (Math.abs(v.x) > 0.46 ? red : v.y > 0.49 ? top : edge));
  g.dispose();
});
/** The stand: an A-frame (a triangle across, as deep as the plank is wide), unit height, its foot at y = 0. */
const pivotGeo = () => cached('pivot', (b) => {
  const c = col(COL.pivot), d = col(COL.pivotDark), P = (x, y, z) => new V3(x, y, z);
  const L = P(-0.5, 0, -0.5), R = P(0.5, 0, -0.5), A = P(0, 1, -0.5), L2 = P(-0.5, 0, 0.5), R2 = P(0.5, 0, 0.5), A2 = P(0, 1, 0.5);
  b.tri(L2, R2, A2, c); b.tri(R, L, A, c); // front and back
  b.quad(L, L2, A2, A, d); b.quad(R2, R, A, A2, d); // the slopes
});
/** The axle: a unit cylinder along z. */
const axleGeo = () => cached('axle', (b) => { const g = new THREE.CylinderGeometry(1, 1, 1, 16); b.add(g, M4([0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), () => col(COL.axle)); g.dispose(); });

/** The pocket's picture (and the gift box's): a little seesaw, the left end down. */
export function seesawThumb(b) {
  const T = SEE.tilt, d = 0.62, ext = 0.24, t = 0.07, w = 0.24, hp = (d + ext) * Math.sin(T) + t / 2 + 0.02, r = 0.24, h = 0.2;
  const rot = [0, 0, -T], R = new THREE.Matrix4().makeRotationZ(-T), at = (x, y) => new V3(x, y, 0).applyMatrix4(R).add(new V3(0, hp, 0));
  const top = col(COL.plank), edge = col(COL.edge), red = col(COL.axle);
  const g = new THREE.BoxGeometry(2 * (d + ext), t, w, 12, 1, 1);
  b.add(g, new THREE.Matrix4().makeTranslation(0, hp, 0).multiply(R), (v) => (Math.abs(v.x) > (d + ext) * 0.92 ? red : v.y > t * 0.49 ? top : edge)); g.dispose();
  const c = col(COL.pivot), dk = col(COL.pivotDark), P = (x, y, z) => new V3(x, y, z), s = hp * 1.1;
  const L = P(-s / 2, 0, -w * 0.4), Rr = P(s / 2, 0, -w * 0.4), A = P(0, hp, -w * 0.4), L2 = P(-s / 2, 0, w * 0.4), R2 = P(s / 2, 0, w * 0.4), A2 = P(0, hp, w * 0.4);
  b.tri(L2, R2, A2, c); b.tri(Rr, L, A, c); b.quad(L, L2, A2, A, dk); b.quad(R2, Rr, A, A2, dk);
  for (const [i, x] of [[0, -d], [1, d]]) { const p = at(x, t / 2 + tubBase(r)); tubInto(b, r, h, COL.wall[i], [p.x, p.y, p.z], rot); }
}

// ------------------------------------------------------------------ the tub's size, from the rider's own seated mesh
const SIZES = new Map();
const _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _u = new V3(), _Y = new V3(0, 1, 0), _Z = new V3(0, 0, 1);
/**
 * How a dinosaur of this species and stage sits in a tub (cached): it is posed in the seat on its own (a model that is never
 * drawn), and the tub is sized from the hull of its body below the rim (no legs, no tail past its first bone): the rim at
 * the hind hip joint (the thighs go over it), the radius 1.1 × the body's biggest half-width there, its middle `cz` behind
 * the hips. In metres, and the design units the model's seat pose wants (…d). The seesaw spike (dev/seesaw-lab.html) found this.
 */
export function seatSize(sp, stage) {
  const key = sp + ':' + stage;
  if (SIZES.has(key)) return SIZES.get(key);
  const m = new DinoModel(sp, { seed: 1 }, stage, PICTURE);
  const P = m.pose;
  for (const k in P) P[k] = 0;
  P.seat = 1; P.lookPitch = -0.12;
  m.seatAt = null; m.blinkT = 1e9;
  m.snap(); m.update(1 / 60); m.update(1 / 60);
  m.group.updateMatrixWorld(true);
  const s = m.scale, hind = m.legs.find((l) => l.kind === 'hind');
  const legBones = new Set(m.legs.flatMap((l) => [...l.bones, l.footBone]).map((b) => m.bones.indexOf(b)));
  const tailBones = new Set(m.tail.slice(1).map((b) => m.bones.indexOf(b)));
  const hj = hind.bones[0].getWorldPosition(new V3()).divideScalar(s);
  const rimY = hj.y, geo = m.mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, n = geo.attributes.position.count;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = 0;
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (legBones.has(best) || tailBones.has(best)) continue;
    m.mesh.getVertexPosition(i, _v);
    top = Math.max(top, _v.y);
    if (_v.y > rimY * 1.5) continue; // (the belly just above the rim too: the rim goes round the body, not under it)
    x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); z0 = Math.min(z0, _v.z); z1 = Math.max(z1, _v.z);
  }
  const czd = (z0 + z1) / 2, Rd = Math.max((x1 - x0) / 2, (z1 - z0) / 2) * 1.1;
  // the front feet hold a handle on the front rim: as far down there as they reach (a short arm reaches out level)
  const fore = m.legs.find((l) => l.kind === 'fore');
  let handY = rimY * SEE.lip + 0.1 * Rd, handW = Rd * 0.8;
  if (fore) {
    const j = fore.bones[0].getWorldPosition(new V3()).divideScalar(s), len = fore.L[0] + fore.L[1] + (fore.L[2] ?? 0), dz = Math.max(0, czd + Rd - j.z);
    handY = j.y - (dz < len * 0.9 ? Math.sqrt((len * 0.9) ** 2 - dz * dz) : len * 0.1);
    handW = Math.abs(j.x) * 2 + 0.12 / s;
  }
  const out = {
    R: Rd * s, rimY: rimY * s, cz: czd * s, leg: hind.L.reduce((a, b) => a + b, 0) * s, top: top * s, scale: s,
    Rd, rimYd: rimY, czd, front: m.dims.front * s, back: (m.dims.length - m.dims.front) * s,
    handY: handY * s, handW: handW * s, // (the handle: its bar's height over the floor and its width, m)
  };
  m.dispose();
  SIZES.set(key, out);
  return out;
}

/** The seesaw's measures for these seats ([left, right]; an empty end mirrors the other): plank, stand and both tubs. */
export function dimsFor(seats) {
  const one = seats.find(Boolean) ?? { R: 0.4, rimY: 0.45, leg: 0.6 };
  const S = seats.map((x) => x ?? one);
  const tubs = S.map((x) => { const r = Math.max(0.16, x.R), h = Math.max(0.12, x.rimY * SEE.lip); // (the rim below the hips: the thighs show over it)
    return { r, h, hy: clamp(x.handY ?? h + 0.1 * r, h + tubWall(r) * 0.6, h + r * 0.35), hw: clamp(x.handW ?? r * 0.8, r * 0.5, r * 1.5) }; }); // (a low bar: short arms reach out to it)
  const Rm = Math.max(0.3, tubs[0].r, tubs[1].r), leg = Math.max(0.3, ...S.map((x) => x.leg));
  const d = Math.max(Rm * 1.55 + 0.25, leg * 1.6); // pivot → tub middle: long enough that the up end's feet dangle
  const t = Math.max(0.08, Rm * 0.16), ext = Rm * 0.9, w = Math.max(0.25, Rm * 0.7);
  return { d, t, ext, w, tubs };
}
const DIMS = ['d', 't', 'ext', 'w'];
const WET = { pond: 1.45, mud: 1.35 }; // (the pond's and the mud puddle's size on the grass, m: the seesaw never stands in them)
const pivotH = (D, tilt = SEE.tilt) => (D.d + D.ext) * Math.sin(tilt) + D.t / 2 + 0.03; // (the low end's plank just touches the grass)

// ------------------------------------------------------------------ the toy
export class Seesaw {
  constructor(items, pos) {
    this.items = items; this.type = 'seesaw'; this.big = true; // (a big standing toy: BIG_CAP)
    this.pos = pos.clone().setY(0); this.yaw = 0;
    this.radius = 1.2; // (rough: things are kept off it by its circles in G.obstacles, `obs`)
    this.obj = new THREE.Group();
    this.plank = new THREE.Group();
    this.deck = new THREE.Mesh(boardGeo(), mat);
    this.stand = new THREE.Mesh(pivotGeo(), mat);
    this.axle = new THREE.Mesh(axleGeo(), mat);
    this.tubs = [new THREE.Group(), new THREE.Group()];
    this.tubMesh = [null, null]; this.tubK = [{ r: 0, h: 0, t0: -9, s0: 1 }, { r: 0, h: 0, t0: -9, s0: 1 }];
    this.hands = [new THREE.Group(), new THREE.Group()]; this.handMesh = [null, null]; this.handKey = ['', '']; // (each tub's handle, turned the way its rider faces)
    this.hands.forEach((g, i) => { g.rotation.y = this.turnOf(i); this.tubs[i].add(g); });
    for (const o of [this.deck, this.stand, this.axle]) { o.castShadow = true; o.receiveShadow = true; }
    this.plank.add(this.deck, ...this.tubs);
    this.obj.add(this.stand, this.axle, this.plank);
    this.D = dimsFor([null, null]); this.T = this.D; // its measures now, and what it grows to
    this.tilt = SEE.tilt; // (less for a tall rider whose head would leave the top of the picture up there: Seesaw.ready)
    this.e = 1; this.mv = null; this.land = null; this.restT = 0; // the plank: e = 1 the left end (0) down … -1 the right end (1) down
    this.ride = [null, null]; // who sits in each tub: { a, size, on (hopping in) }
    this.landAt = [-9, -9]; this.pushAt = [-9, -9]; this.popAt = [-9, -9]; this.popH = [0, 0]; this.bigPop = false;
    this._spot = [{ key: '', v: new V3() }, { key: '', v: new V3() }]; // (where a rider gets in: kept while nothing moves)
    this.lookT = 1; this.warm = []; // (once a second: is something standing on it; seat sizes still to work out, one a frame)
    this.obs = []; // circles along it in G.obstacles: walked round, things kept off it
    this.y = 3.5; this.vy = 0; this.phase = 'drop'; this.pop = 0.01; this.wob = 0; this.age = 0; this.idle = 0; this.gone = false;
    this.user = null; this.wantPlay = null; this.byChild = false; this.byAt = -1e9; this.paidAt = -1e9; this.fan = null; this.waitT = 0;
    this._build();
    items.game.scene.add(this.obj);
  }

  get mesh() { return this.obj; }
  get landed() { return this.phase !== 'drop'; }
  get flying() { return this.phase === 'drop'; }
  /** Is it rocking right now? */
  get moving() { return !!this.mv; }
  /** The end that is down now (0 left, 1 right), and how high tub i is (0 down … 1 up). */
  lowSide() { return this.e >= 0 ? 0 : 1; }
  up(i) { return clamp((i ? 1 : -1) * this.e * 0.5 + 0.5, 0, 1); }

  /** (Re)build the tubs for the target measures; a tub that changes size puffs from its old size to the new one. */
  _build() {
    const G = this.items.game;
    for (let i = 0; i < 2; i++) {
      const tb = this.T.tubs[i], K = this.tubK[i], hk = `${tb.r.toFixed(2)}:${tb.h.toFixed(2)}:${tb.hw.toFixed(2)}:${tb.hy.toFixed(2)}`;
      if (hk !== this.handKey[i]) {
        if (this.handMesh[i]) this.hands[i].remove(this.handMesh[i]);
        const hm = new THREE.Mesh(handleGeo(tb.r, tb.h, tb.hw, tb.hy), mat); hm.castShadow = true;
        this.hands[i].add(hm); this.handMesh[i] = hm; this.handKey[i] = hk;
      }
      if (Math.abs(tb.r - K.r) < 0.01 && Math.abs(tb.h - K.h) < 0.01 && this.tubMesh[i]) continue;
      if (this.tubMesh[i]) { this.tubs[i].remove(this.tubMesh[i]); K.s0 = K.r / tb.r; K.h0 = K.h / tb.h; K.t0 = G.time; }
      const m = new THREE.Mesh(tubGeo(tb.r, tb.h, i), mat);
      m.castShadow = true; m.receiveShadow = true;
      this.tubs[i].add(m); this.tubMesh[i] = m; K.r = tb.r; K.h = tb.h;
    }
  }

  /** Grow (or shrink) to these measures. */
  resize(D) { this.T = D; this._build(); }

  /** The way across the picture (its +z faces the park's camera): the yaw for a seesaw at p. */
  _yawAt(p) {
    const G = this.items.game, cam = G.world.overviewCam ?? G.camera;
    return Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
  }

  /** Into the park at p: it drops in from above (from the pocket), or hops there (low). */
  drop(p, from = 3.5) {
    this.pos.copy(p).setY(0); this.yaw = this._yawAt(this.pos);
    this.phase = 'drop'; this.y = from; this.vy = from < 1 ? 2.5 : 0; this.idle = 0;
    this._obsOff();
  }

  // ---------------------------------------------------------------- where it fits
  /** Is p free of things standing in the park (not its own circles), with room r? (together.js clearance, plus the sandpit.) */
  _clear(p, r) {
    const G = this.items.game;
    let d = 1e9;
    for (const o of G.obstacles ?? []) if (!this.obs.includes(o)) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r);
    for (const o of G.decor?.list ?? []) if (o.solid) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.solid - r);
    for (const o of this.items.tramps) if (!o.gone) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r);
    for (const o of this.items.sandpits) if (!o.gone) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - 1.75 - r);
    for (const o of G.decor?.list ?? []) if (WET[o.id] && !o.held) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - WET[o.id] * (o.obj?.scale?.x ?? 1) - r); // (never in the pond or the mud)
    for (const q of G.weather?.puddles ?? []) d = Math.min(d, Math.hypot(p.x - q.pos.x, p.z - q.pos.z) - 1.1 * (q.k ?? 1) - r); // (nor in a rain puddle)
    return d;
  }

  /** Does it fit where it stands (measures D at c, yaw y): tubs and plank inside the park, clear of things, water and mud? */
  _fits(D, c, y) {
    const W = this.items.game.world, E = this._ends(D, c, y);
    for (const e of E) { if (W.clamp(_u.copy(e.tub), e.r).distanceTo(e.tub) > 0.05 || this._clear(e.tub, e.r) < 0) return false; }
    for (let u = -0.5; u <= 0.5; u += 0.25) { _u.copy(E[0].end).lerp(E[1].end, u + 0.5); if (this._clear(_u, D.w / 2) < 0) return false; }
    return true;
  }

  /** Where tub i would be (on the grass under it), and where a rider stands to get in, for measures D at c (yaw y). */
  _ends(D, c, y, riders = [null, null]) {
    const ax = Math.cos(y), az = -Math.sin(y), fx = Math.sin(y), fz = Math.cos(y); // (along the plank: local +x; to the front: local +z)
    return [0, 1].map((i) => {
      const k = i ? 1 : -1, tb = D.tubs[i], a = riders[i];
      const tub = new V3(c.x + ax * k * D.d, 0, c.z + az * k * D.d), end = new V3(c.x + ax * k * (D.d + D.ext), 0, c.z + az * k * (D.d + D.ext));
      const off = tb.r + tubWall(tb.r) + (a ? a.radius * 0.9 : 0.5) + 0.15; // (its body just clear of the rim: a long neck reaches over it)
      const spot = this.items.game.world.clamp(new V3(tub.x + fx * off, 0, tub.z + fz * off), 0.3); // (in a small park it stands nearer: a longer hop in)
      return { tub, end, spot, r: tb.r + tubWall(tb.r) };
    });
  }

  /**
   * A spot where it fits with measures D (both tubs, the plank and where the riders get in: inside the park, clear of
   * things), as near where it lies as can be, and well inside the part of the screen no button covers. null: nowhere.
   */
  _room(D, riders = [null, null]) {
    const G = this.items.game, W = G.world, B = W.bounds, view = screenView(G), home = new V3(0, 0, B.rz * 0.15);
    const cs = [this.pos.clone()];
    for (const k of [0.25, 0.5, 0.75, 1]) cs.push(this.pos.clone().lerp(home, k));
    for (let j = 0; j < 8; j++) cs.push(new V3(this.pos.x + Math.sin(j * Math.PI / 4) * 1.5, 0, this.pos.z + Math.cos(j * Math.PI / 4) * 1.5));
    for (let gx = -2; gx <= 2; gx++) for (let gz = -1; gz <= 2; gz++) cs.push(new V3(gx * B.rx * 0.3, 0, gz * B.rz * 0.35)); // (and anywhere in the park, if nowhere near)
    let best = null, bs = -1e9;
    for (const c of cs) {
      W.clamp(c, 0.5);
      const y = this._yawAt(c), E = this._ends(D, c, y, riders);
      let ok = true, sc = -c.distanceTo(this.pos) * 0.4 - Math.abs(c.x) * 0.05;
      for (const [i, e] of E.entries()) {
        const a = riders[i], ar = a ? a.radius * 0.6 : 0.4;
        for (const [p, r] of [[e.tub, e.r], [e.end, 0.2]]) if (W.clamp(p.clone(), r).distanceTo(p) > 0.05) ok = false;
        if (this._clear(e.tub, e.r) < 0) ok = false;
        if (this._clear(e.spot, ar) < 0) sc -= 3; // (where it gets in: better clear, but a hop in from beside a thing is fine)
        if (view) sc += onScreen(view, e.tub, e.r + 0.3) + onScreen(view, e.spot, ar);
      }
      for (let u = -0.5; ok && u <= 0.5; u += 0.25) { const p = E[0].end.clone().lerp(E[1].end, u + 0.5); if (this._clear(p, D.w / 2) < 0) ok = false; }
      if (ok && view) sc += this._frame(D, c, riders);
      if (ok && sc > bs) { bs = sc; best = { c, y }; }
    }
    return best;
  }

  /**
   * How well it sits in the picture at c (higher is better): a rider up at the top keeps its head (and the giggle's stars)
   * 8% clear of the top edge, and the pivot sits about 60–65% down the screen (not far back with half the screen empty grass
   * below it). Only for the park camera (a phone held sideways shows little height).
   */
  _frame(D, c, riders, tilt = this.tilt, topOnly = false) {
    const G = this.items.game, cam = G.world.overviewCam ?? G.camera;
    let sc = 0;
    const lift = pivotH(D, tilt) + D.d * Math.sin(tilt) + D.t / 2; // (the floor of the tub that is up)
    for (let i = 0; i < 2; i++) {
      const a = riders[i], sz = a ? seatSize(a.data.sp, a.stage) : null, top = (sz ? sz.top : 1) + lift + SEE.pop + 0.15; // (and the giggle's stars just over its head)
      const ax = Math.cos(this._yawAt(c)) * (i ? 1 : -1), az = -Math.sin(this._yawAt(c)) * (i ? 1 : -1);
      _u.set(c.x + ax * D.d, top, c.z + az * D.d).project(cam);
      const y = (1 - _u.y) / 2; // (0 the top of the screen)
      if (y < 0.08) sc -= (0.08 - y) * 60;
    }
    if (topOnly) return sc;
    _u.set(c.x, pivotH(D, tilt), c.z).project(cam);
    const py = (1 - _u.y) / 2;
    sc -= Math.abs(py - 0.62) * 12;
    return sc;
  }

  /**
   * Make it ready for these riders (one, or two of about the same size): each its own end (the one more to the left the
   * left one; one alone takes the end that is down), the tubs grown to fit, and room for all of it (it hops to a spot that
   * has room if it must). Returns the sides ([a's side, …]) or null: no room anywhere.
   */
  ready(P) {
    const G = this.items.game;
    let sides;
    if (P.length === 2) {
      const ax = Math.cos(this.yaw), az = -Math.sin(this.yaw), u = (a) => (a.pos.x - this.pos.x) * ax + (a.pos.z - this.pos.z) * az;
      sides = u(P[0]) <= u(P[1]) ? [0, 1] : [1, 0];
    } else sides = [this.lowSide()];
    const seats = [null, null], riders = [null, null];
    P.forEach((a, k) => { seats[sides[k]] = seatSize(a.data.sp, a.stage); riders[sides[k]] = a; });
    const D = dimsFor(seats), at = this._room(D, riders);
    if (!at) return null;
    if (at.c.distanceTo(this.pos) > 0.3 || Math.abs(at.y - this.yaw) > 0.05) { this.drop(at.c, 0.01); G.audio.sfx('pop', { gain: 0.4 }); } // (it hops to where there is room)
    // a tall rider whose head would leave the top of the picture up there (a phone held sideways, a small park): a little less tilt
    this.tilt = SEE.tilt;
    if (screenView(G)) for (const t of [SEE.tilt, 19 * DEG, 16 * DEG, 14 * DEG]) { this.tilt = t; if (this._frame(D, at.c, riders, t, true) >= 0) break; }
    this.resize(D);
    this.seats = seats;
    return sides;
  }

  /** Grow to fit a likely rider (bringing it: the one that wished for it, else the nearest awake one) and find room to land. */
  fitGuess(a) {
    const G = this.items.game;
    a ??= G.actors.filter((x) => !x.removed && !x.asleep).reduce((m, x) => (!m || x.distTo(this.pos) < m.distTo(this.pos) ? x : m), null);
    const sz = a ? seatSize(a.data.sp, a.stage) : null, D = dimsFor([sz, sz]);
    const at = this._room(D) ?? this._room(dimsFor([null, null]));
    if (at) { this.pos.copy(at.c); this.yaw = at.y; }
    this.T = this.D = D; this._build();
    for (const K of this.tubK) K.t0 = -9;
  }

  // ---------------------------------------------------------------- rocking
  /** Rock so that end `down` comes down (a push from the other end), in dur seconds. */
  swingTo(down, dur = null) {
    const e1 = down ? -1 : 1;
    if (this.mv?.e1 === e1 || (!this.mv && this.e === e1)) return false;
    this.mv = { e0: this.e, e1, t: 0, dur: dur ?? 0.8 + 0.1 * this.D.d, level: false };
    this.land = null; this.restT = 0;
    return true;
  }

  /** Balance in the middle (the end of a ride: both up, giggling). */
  level(dur = 0.9) { this.mv = { e0: this.e, e1: 0, t: 0, dur, level: true }; this.land = null; this.restT = 0; }

  /** How far a rider in tub i is turned from facing him: towards the middle (the left one to its left, …). */
  turnOf(i) { return i ? -SEE.turn : SEE.turn; }

  /** Tub i's floor (the rider's rump) in the world, and the rider's turn: towards the middle, leaning back half the tilt. */
  seatXf(i, size, outP, outQ) {
    const tub = this.tubs[i], h = this.yaw + this.turnOf(i);
    tub.getWorldPosition(outP);
    outP.x -= Math.sin(h) * size.cz; outP.z -= Math.cos(h) * size.cz; // (its rump on the floor's middle: the body's middle is cz ahead of the hips)
    outQ.setFromAxisAngle(_Y, this.yaw).multiply(_q2.setFromAxisAngle(_Z, this.plank.rotation.z * SEE.lean)).multiply(_q3.setFromAxisAngle(_Y, this.turnOf(i)));
    return outP;
  }

  /** The early step (Game: before the dinosaurs move, so a rider is drawn where its tub is this frame): rock, grow, place it all. */
  step(dt) {
    const G = this.items.game, D = this.D, T = this.T;
    this.age += dt;
    // grow towards the target measures
    const k = 1 - Math.exp(-dt * 7);
    for (const f of DIMS) D[f] += (T[f] - D[f]) * k;
    if (D.tubs !== T.tubs) D.tubs = T.tubs;
    // rock
    if (this.mv) {
      const M = this.mv;
      M.t += dt;
      const u = Math.min(1, M.t / M.dur);
      this.e = M.e0 + (M.e1 - M.e0) * (M.level ? 1 - (1 - u) ** 3 : ease(u));
      if (u >= 1) { this.mv = null; this.e = M.e1; this.land = { t: 0, level: M.level }; if (!M.level) this._landed(M.e1 > 0 ? 0 : 1); }
    } else this.restT += dt;
    let e = this.e;
    if (this.land) { // a little bounce off the grass (or a wobble round the middle)
      const L = this.land; L.t += dt;
      e = L.level ? 0.1 * Math.exp(-4 * L.t) * Math.sin(L.t * 9) : this.e * (1 - 0.09 * Math.exp(-6 * L.t) * Math.abs(Math.sin(L.t * 11)));
      if (L.t > 1.5) this.land = null;
    }
    const wob = this.wob * Math.sin(this.age * 22) * 0.05; // (a tap: the empty end bobs)
    this.wob = Math.max(0, this.wob - dt * 2.5);
    const th = this.tilt * clamp(e + wob * (e >= 0 ? -1 : 1), -1, 1);
    // place the pieces
    const hp = pivotH(D, this.tilt);
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    this.obj.position.set(this.pos.x, this.y, this.pos.z); this.obj.rotation.y = this.yaw;
    this.obj.scale.setScalar(this.pop);
    this.plank.position.set(0, hp, 0); this.plank.rotation.z = th;
    this.deck.scale.set(2 * (D.d + D.ext), D.t, D.w);
    this.stand.scale.set(hp * 1.2, hp, D.w * 0.8);
    this.axle.position.set(0, hp, 0); this.axle.scale.set(D.t * 0.75, D.t * 0.75, D.w * 1.25);
    for (let i = 0; i < 2; i++) {
      const tb = D.tubs[i], K = this.tubK[i], u = clamp((G.time - K.t0) / 0.5, 0, 1);
      const pu = u >= 1 ? 1 : 1 + 0.12 * Math.sin(Math.PI * u) ; // (a puff as it grows)
      const sx = (K.s0 + (1 - K.s0) * ease(u)) * pu, sy = ((K.h0 ?? 1) + (1 - (K.h0 ?? 1)) * ease(u)) * pu;
      this.tubs[i].position.set((i ? 1 : -1) * D.d, D.t / 2 + tubBase(tb.r), 0);
      this.tubs[i].scale.set(sx, sy, sx);
    }
    this.obj.updateMatrixWorld(true);
    this._obsAt();
  }

  /** End i came down: a soft thump, a little dust, the one down there squashes, the one up top giggles; a heavy grown-up shakes the world a little. */
  _landed(i) {
    const G = this.items.game, a = this.ride[i]?.a, b = this.ride[1 - i]?.a;
    this.landAt[i] = G.time;
    this.rides = (this.rides ?? 0) + 1; // (tests)
    const tub = this.tubs[i].getWorldPosition(_v).setY(0.05);
    G.fx.puff(tub, 4, 0xe9dfc4, 0.35 + this.D.tubs[i].r * 0.5);
    G.audio.sfx('thump', { gain: a ? 0.6 + 0.2 * a.stage : 0.4 });
    if (a && a.stage === 2 && (a.model.jumpPose.stomp || a.model.dims.length * a.model.scale > 4)) G.world.shake = Math.max(G.world.shake ?? 0, 0.22);
    if (b && !this.ride[1 - i].on) { b.say('giggle'); this.popAt[1 - i] = G.time; this.popH[1 - i] = this.bigPop ? SEE.bigPop : SEE.pop; } // (and up there it pops out of its seat a little)
    this.bigPop = false;
    this.onLand?.(i);
  }

  // ---------------------------------------------------------------- riders
  /** Where a rider stands to get into tub i (in front of it, facing it), for this rider. */
  spotFor(i, a) {
    const c = this._spot[i], key = `${a.id ?? a.data?.id}:${this.pos.x.toFixed(2)}:${this.pos.z.toFixed(2)}:${this.yaw.toFixed(3)}:${this.T.d.toFixed(2)}`;
    if (c.key !== key) { c.key = key; c.v.copy(this._ends(this.T, this.pos, this.yaw, i ? [null, a] : [a, null])[i].spot); }
    return c.v;
  }

  /**
   * Where a rider walks to get into tub i: the front of it, or, standing behind the plank or between the tubs, first out
   * round the far end of its tub (never across the plank: it hops in from there, Seesaw.byTub).
   */
  approach(i, a, out) {
    const ax = Math.cos(this.yaw), az = -Math.sin(this.yaw), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), k = i ? 1 : -1;
    const u = (a.pos.x - this.pos.x) * ax + (a.pos.z - this.pos.z) * az, f = (a.pos.x - this.pos.x) * fx + (a.pos.z - this.pos.z) * fz;
    const tb = this.T.tubs[i], r = tb.r + tubWall(tb.r);
    if (f > r * 0.6 || u * k > this.T.d + r * 0.5) return out.copy(this.spotFor(i, a));
    const o = this.T.d + r + a.radius * 0.9 + 0.2;
    return this.items.game.world.clamp(out.set(this.pos.x + ax * k * o + fx * r * 0.5, 0, this.pos.z + az * k * o + fz * r * 0.5), 0.3);
  }

  /** Is a right by tub i, on its outer side or in front (not between the tubs, not behind the plank's middle)? It may hop in. */
  byTub(i, a) {
    const ax = Math.cos(this.yaw), az = -Math.sin(this.yaw), k = i ? 1 : -1, t = this.tubAt(i, _w), tb = this.D.tubs[i];
    if (Math.hypot(a.pos.x - t.x, a.pos.z - t.z) > tb.r + tubWall(tb.r) + a.radius + 0.45) return false;
    const u = (a.pos.x - this.pos.x) * ax + (a.pos.z - this.pos.z) * az;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), f = (a.pos.x - this.pos.x) * fx + (a.pos.z - this.pos.z) * fz;
    return u * k > this.D.d - tb.r * 0.2 || f > tb.r * 0.6;
  }

  /** Middle of tub i (on the grass under it). */
  tubAt(i, out = new V3()) { return this.tubs[i].getWorldPosition(out); }

  /** Is p on or right by it (r more room)? */
  near(p, r = 0) {
    const ax = Math.cos(this.yaw), az = -Math.sin(this.yaw), L = this.D.d + this.D.ext;
    const u = clamp((p.x - this.pos.x) * ax + (p.z - this.pos.z) * az, -L, L);
    return Math.hypot(p.x - this.pos.x - ax * u, p.z - this.pos.z - az * u) < Math.max(this.D.tubs[0].r, this.D.tubs[1].r) + 0.3 + r;
  }

  /**
   * Is p (with room r) between him and it: in the wedge from the camera (on the grass under it) to the seesaw, as wide as the
   * seesaw and a metre more where it stands? (Watchers keep out of it: GAMES.seesaw's field.)
   */
  inView(p, r = 0) {
    const cam = this.items.game.camera.position, ex = this.pos.x - cam.x, ez = this.pos.z - cam.z, el = Math.hypot(ex, ez) || 1;
    const u = ((p.x - cam.x) * ex + (p.z - cam.z) * ez) / (el * el);
    if (u <= 0 || u > 1) return false;
    const off = Math.abs((p.x - cam.x) * ez - (p.z - cam.z) * ex) / el, half = this.D.d + this.D.ext + 0.5;
    return off < half * u + r;
  }

  /** a hops into tub i (from where it stands): it turns round in the air and lands sitting, facing him. */
  board(a, i) {
    const G = this.items.game, size = seatSize(a.data.sp, a.stage);
    if (this.ride[i]) return false;
    if (a.perch?.s && a.perch.s !== this) a.perch.s.unboard(a, false);
    const r = { a, size, on: { t0: G.time, p0: new V3(a.pos.x, a.hopY, a.pos.z), q0: new THREE.Quaternion().setFromAxisAngle(_Y, a.heading) } };
    this.ride[i] = r;
    a.perch = { s: this, i, off: null };
    a.stop(); a.speed = 0;
    a.say('happy');
    G.audio.sfx('boing', { gain: 0.5 });
    return true;
  }

  /** Is a sitting in it (in, not hopping in)? */
  seated(a) { const r = this.ride.find((x) => x?.a === a); return !!r && !r.on; }
  sideOf(a) { return this.ride[0]?.a === a ? 0 : this.ride[1]?.a === a ? 1 : -1; }

  /**
   * a gets off (the ride is over, or something else wants it: a stroke, the whistle, a close-up, the night …): it hops
   * forward off the tub onto the grass in front of it, wherever it is going next. hop = false: at once (another seesaw).
   */
  unboard(a, hop = true) {
    const G = this.items.game, i = this.sideOf(a);
    if (i < 0) return;
    const r = this.ride[i];
    this.ride[i] = null;
    if (!a.perch || a.perch.s !== this) return;
    if (!hop || a.removed) { a.perch = null; a.model.seatAt = null; return; }
    // from where it is drawn now, to a spot on the grass in front of its tub (clear of the seesaw and of things)
    const p = a.model.group.position.clone(), q = a.model.group.quaternion.clone();
    const out = r.size.R + tubWall(r.size.R) + r.size.back * 0.7 + 0.3, tub = this.tubAt(i, _w);
    const land = new V3(tub.x + Math.sin(this.yaw) * out, 0, tub.z + Math.cos(this.yaw) * out);
    this.items.clearSpot(land, a.radius * 0.6, a.radius * 0.6);
    a.pos.copy(land); a.heading = this.yaw; a.hopY = 0; a.speed = 0;
    if (a.state === 'game') a.stop(); // (the whistle, a stroke …: what took it keeps its way; Romp.release never undoes it either)
    a.perch = { s: this, i, off: { t0: G.time, p, q } };
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.15);
  }

  /** Everybody off (it is put somewhere else, goes home, the night …). */
  unboardAll(hop = true) { for (let i = 0; i < 2; i++) if (this.ride[i]) this.unboard(this.ride[i].a, hop); }

  /**
   * Actor._place: where a rider is drawn (hopping in, sitting, hopping off), and the grass under its feet for its legs
   * (model.seatAt). false: it is not on the seesaw (any more).
   */
  placeRider(a) {
    const G = this.items.game, P = a.perch, g = a.model.group;
    if (!P || P.s !== this) return false;
    if (P.off) { // hopping off: from where it sat to where it stands now
      const u = clamp((G.time - P.off.t0) / SEE.off, 0, 1);
      if (u >= 1 || a.removed) { a.perch = null; a.model.seatAt = null; return false; }
      const e = ease(u), l = a.lunge * a.lungeDist;
      _w.set(a.pos.x + Math.sin(a.heading) * l, a.hopY, a.pos.z + Math.cos(a.heading) * l);
      g.position.lerpVectors(P.off.p, _w, e); g.position.y += Math.sin(Math.PI * u) * (0.25 + a.hopHeight * 0.6);
      g.quaternion.slerpQuaternions(P.off.q, _q.setFromAxisAngle(_Y, a.heading), e);
      this._ground(a, g);
      return true;
    }
    const r = this.ride[P.i];
    if (!r || r.a !== a) { a.perch = null; a.model.seatAt = null; return false; }
    this.seatXf(P.i, r.size, _v, _q);
    if (r.on) { // hopping in: up over the rim, turning round in the air, down into the seat
      const u = clamp((G.time - r.on.t0) / SEE.hop, 0, 1), e = ease(u);
      g.position.lerpVectors(r.on.p0, _v, e); g.position.y += Math.sin(Math.PI * u) * (0.6 + this.D.tubs[P.i].h * 1.1 + a.hopHeight * 0.5); // (well over the rim and the plank)
      g.quaternion.slerpQuaternions(r.on.q0, _q, e);
      if (u >= 1) { r.on = null; G.audio.sfx('plop', { gain: 0.5 }); this.landAt[P.i] = G.time; }
    } else {
      g.position.copy(_v); g.quaternion.copy(_q);
      const pu = (G.time - this.popAt[P.i]) / 0.5; // (up at the top: a little pop out of its seat, and a plop back)
      if (pu >= 0 && pu < 1) g.position.y += this.popH[P.i] * Math.sin(Math.PI * pu) * (1 - 0.3 * pu);
    }
    a.pos.set(g.position.x, 0, g.position.z); a.hopY = g.position.y; a.heading = this.yaw + this.turnOf(P.i);
    // its seat for the legs (model.js): the rim and where the feet hang, the handle for the front feet, the grass under them
    const S = a.model.seatAt ??= { drop: 0.35, out: 0.25, toe: 0.4, meta: 0.25, foreUp: 0.05, tail: 0.7, tailDown: 0.3, splay: SEE.splay };
    const h = this.up(P.i), tb = this.D.tubs[P.i], sc = r.size.scale, hd = handleAt(tb.r, tb.h, tb.hw, tb.hy);
    S.rimY = tb.h / sc; S.rimZ = r.size.czd + (tb.r + tubWall(tb.r)) / sc;
    S.handY = hd.y / sc; S.handZ = r.size.czd + hd.z / sc;
    S.out = 0.25 + 0.1 * h * Math.sin(G.time * 7 + P.i * 2); // (at the top the legs kick and dangle)
    S.tailDown = 0.3 * (0.25 + 0.75 * h); // (down at the bottom the tail lies out behind it, never into the grass)
    this._ground(a, g);
    return true;
  }

  /** The grass, in the rider's own space, for model.seatAt (its height over it, and its turned up axis). */
  _ground(a, g) {
    const S = a.model.seatAt;
    if (!S) return;
    _m.makeRotationFromQuaternion(g.quaternion);
    const e = _m.elements, s = a.model.scale;
    S.gy0 = g.position.y / s; S.gy = S.gy ?? [0, 1, 0];
    S.gy[0] = e[1]; S.gy[1] = e[5]; S.gy[2] = e[9];
  }

  /**
   * A rider's pose in its tub (GAMES.seesaw drives it): the seat, looking at him; going up its eyes go wide and its mouth
   * opens (a giggle), at the bottom it squashes as it lands and as it pushes off.
   */
  riderPose(a, i, P) {
    const G = this.items.game, h = this.up(i), r = this.ride[i];
    P.seat = 1; P.tailWag = 1; P.tailLift = 0.3;
    if (r?.on) { const u = clamp((G.time - r.on.t0) / SEE.hop, 0, 1); P.jump = Math.sin(Math.PI * u) * 0.8; P.seat = u > 0.3 ? 1 : 0; }
    P.lookPitch = -0.12;
    a.lookTarget = G.camera.position; a.lookTime = 0.3;
    P.lidL = 0.45 * (1 - h); P.jaw = 0.1 + h * (0.3 + 0.12 * Math.sin(G.time * 17));
    const sinceLand = G.time - this.landAt[i], sincePush = G.time - this.pushAt[i];
    if (sinceLand < 0.3) P.squash = -0.16 * (1 - sinceLand / 0.3);
    if (sincePush < 0.35) P.squash = Math.min(P.squash, -0.12 * Math.sin(Math.PI * sincePush / 0.35)); // (it pushes off with its feet)
    if (h > 0.8) P.armWave = 0.4;
  }

  /** The one at the bottom pushes off (a squash, a puff from its feet), and up it goes. */
  pushOff(big = false) {
    const G = this.items.game, low = this.lowSide();
    if (this.moving) return false;
    this.pushAt[low] = G.time; this.bigPop = big;
    G.fx.puff(this.tubAt(low, _v).setY(0.05), big ? 5 : 3, 0xe9dfc4, 0.3 + this.D.tubs[low].r * 0.4);
    G.audio.sfx('whee', { gain: big ? 0.7 : 0.5 });
    return this.swingTo(1 - low);
  }

  // ---------------------------------------------------------------- in the park
  /** Its circles in G.obstacles: the tubs, the plank between them, the stand. Moved and sized with it. */
  _obsAt() {
    const G = this.items.game;
    if (this.phase === 'drop' || this.gone) return;
    const D = this.D, n = Math.max(3, Math.ceil((2 * D.d) / 0.7)), want = n + 2;
    while (this.obs.length < want) this.obs.push({ pos: new V3(), radius: 0.3, seesaw: true });
    const ax = Math.cos(this.yaw), az = -Math.sin(this.yaw);
    for (let k = 0; k < want; k++) {
      const o = this.obs[k];
      if (k < 2) { const s = k ? 1 : -1; o.pos.set(this.pos.x + ax * s * D.d, 0, this.pos.z + az * s * D.d); o.radius = D.tubs[k].r + tubWall(D.tubs[k].r); }
      else { const u = (k - 2) / (n - 1) - 0.5; o.pos.set(this.pos.x + ax * u * 2 * (D.d + D.ext), 0, this.pos.z + az * u * 2 * (D.d + D.ext)); o.radius = Math.max(0.25, D.w * 0.55); }
    }
    this.obs.length = want;
    if (G.obstacles) for (const o of this.obs) if (!G.obstacles.includes(o)) G.obstacles.push(o);
    if (G.obstacles) for (let j = G.obstacles.length - 1; j >= 0; j--) if (G.obstacles[j].seesaw && !this.obs.includes(G.obstacles[j])) G.obstacles.splice(j, 1);
  }

  _obsOff() {
    const G = this.items.game;
    if (G.obstacles) for (const o of this.obs) { const j = G.obstacles.indexOf(o); if (j >= 0) G.obstacles.splice(j, 1); }
    this.obs = [];
  }

  /** The late step (Items.update): dropping in, riders taken away, a pair waited for, how long nobody touched it. */
  update(dt) {
    const G = this.items.game;
    if (this.phase === 'drop') {
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        if (this.vy < -3) { this.vy *= -0.2; G.audio.sfx('thump', { gain: 0.7 }); G.fx.puff(_v.copy(this.pos).setY(0.1), 6, 0xe9dfc4, 0.7); }
        else {
          this.vy = 0; this.phase = 'lie'; this._obsAt();
          if (this.wantPlay) { const fan = this.wantPlay.fan; this.wantPlay = null; this.items._seesawCall(this, fan); }
        }
      }
    }
    if (this.user && (this.user.done || this.user.ss !== this)) this.user = null;
    // a rider that something else has taken (a stroke, the whistle, a close-up …) hops off at once (its game ends too)
    for (let i = 0; i < 2; i++) {
      const r = this.ride[i];
      if (!r) continue;
      const a = r.a, g = this.user;
      if (a.removed || a.frozen || a.asleep || a.state !== 'game' || !g || a.script !== g) this.unboard(a);
    }
    // seat sizes for the park's dinosaurs, worked out one a frame while it lies there (each builds a model: never a hitch mid-game)
    if (this.warm.length) { const a = this.warm.pop(); if (!a.removed) seatSize(a.data.sp, a.stage); }
    // once a second while nobody rides it: something put down on it, or it stands in water, mud or a puddle: it hops aside
    if (this.phase === 'lie' && !this.user && !this.ride[0] && !this.ride[1] && !(this.waitT > 0) && (this.lookT -= dt) < 0) {
      this.lookT = 1;
      for (const a of G.actors) if (!a.removed && !SIZES.has(a.data.sp + ':' + a.stage) && !this.warm.includes(a)) this.warm.push(a);
      if (!this._fits(this.D, this.pos, this.yaw)) {
        const at = this._room(this.D);
        if (at && at.c.distanceTo(this.pos) > 0.3) { this.drop(at.c, 0.01); G.audio.sfx('pop', { gain: 0.4 }); } else this.lookT = 4; // (nowhere better in a full park: it stays)
      }
    }
    // he brought it and a pair was not free yet: ask again now and then; after 3 s (waitT down to SEE.lone) one comes alone
    // (Items._seesawCall), and if nobody is free that moment either (one just finishing a little move), it keeps asking until
    // waitT runs out: his tap is not lost to a dinosaur that was busy for a second (#seesaw CPU=4 flake)
    if (this.waitT > 0) {
      if (this.user || this.phase !== 'lie') this.waitT = 0;
      else if ((this.askT -= dt) < 0) {
        this.waitT -= 0.3 - this.askT; this.askT = 0.3;
        if (G.together?.childSeesaw?.(this, this.fan)) { this.waitT = 0; this.fan = null; }
        else if (this.waitT <= SEE.lone) {
          const left = this.waitT, fan = this.fan;
          if (!this.items._seesawCall(this, fan, false) && left > 0) { this.waitT = left; this.fan = fan; }
        }
      }
    }
    this.idle = this.user || this.ride[0] || this.ride[1] || this.waitT > 0 ? 0 : this.idle + dt;
  }

  remove() {
    this.gone = true;
    this.unboardAll();
    this._obsOff();
    this.items.game.scene.remove(this.obj);
  }
}

