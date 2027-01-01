// Items: things the child drops into the park – food, the ball, soap bubbles.
// Models are procedural (see props.js). The same builders are used for the
// tray thumbnails so a button always shows exactly what will appear.
import * as THREE from '../three.js';
import { GeoBuf, frond, col, duckInto } from './props.js';
import { fxTexture } from './fx.js';
import { startBallPlay } from '../dino/ballplay.js';
import { Seesaw, SEE, seesawThumb } from './seesaw.js';
import { GIFT_TOYS, sprinklerThumb, hoopThumb, HOOP_R } from './gifttoys.js';
import { GIFT_TOYS2, bowlingThumb, pitThumb, PIT_R } from './gifttoys2.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
const glossy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0 });
const geoCache = new Map();
const ico = new THREE.IcosahedronGeometry(1, 2);
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));

function build(name, fn) {
  if (!geoCache.has(name)) { const b = new GeoBuf(); fn(b); geoCache.set(name, b.build()); }
  return geoCache.get(name);
}

/** The kite's sail (#107): a diamond in the x/y plane (nose up, at +y), facing +z. */
const KITE = { up: 0.62, down: 0.92, half: 0.6 }; // (big: it has to read from across the room, high above the park)
const BOW_COLS = [0xff4f8a, 0xffd23f, 0x3fa9ff];
/** A matrix that stretches a unit cylinder from a to c (radius r). */
const _sd = new V3(), _sm = new V3(), _ss = new V3(), _sq = new THREE.Quaternion(), _sY = new V3(0, 1, 0);
function segM(a, c, r, out = new THREE.Matrix4()) {
  const d = _sd.subVectors(c, a), len = d.length() || 1e-4;
  return out.compose(_sm.copy(a).addScaledVector(d, 0.5), _sq.setFromUnitVectors(_sY, d.normalize()), _ss.set(r, len, r));
}
function kiteSail(b) {
  const { up: U, down: D, half: W } = KITE;
  const top = new V3(0, U, 0), bot = new V3(0, -D, 0), l = new V3(-W, 0, 0), r = new V3(W, 0, 0), c = new V3(0, 0, 0);
  const red = col(0xf0362a), yellow = col(0xffc21a), blue = col(0x1f7fff), green = col(0x26b84a), white = col(0xffffff), spar = col(0x7a4f2c);
  b.tri(c, top, l, red); b.tri(c, r, top, yellow); b.tri(c, l, bot, blue); b.tri(c, bot, r, green);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 5);
  b.add(cyl, segM(new V3(0, U, 0.02), new V3(0, -D, 0.02), 0.022), () => spar); // the cross of sticks
  b.add(cyl, segM(new V3(-W, 0, 0.02), new V3(W, 0, 0.02), 0.022), () => spar);
  for (const [p, q] of [[top, l], [l, bot], [bot, r], [r, top]]) b.add(cyl, segM(p.clone().setZ(0.008), q.clone().setZ(0.008), 0.018), () => white); // a white hem
  for (const z of [1, -1]) { // a big friendly face in the middle, on both sides (he sees it from behind as often as from the front): white, two eyes, a smile
    b.add(ico, M4([0, 0.05, 0.03 * z], [0.16, 0.16, 0.02]), () => white);
    for (const x of [-0.055, 0.055]) b.add(ico, M4([x, 0.095, 0.05 * z], [0.024, 0.032, 0.012]), () => col(0x262220));
    for (let i = 0; i < 5; i++) { const a = -0.7 + i * 0.35; b.add(ico, M4([Math.sin(a) * 0.08, 0.06 - Math.cos(a) * 0.075, 0.05 * z], [0.016, 0.016, 0.01]), () => col(0x262220)); }
  }
  cyl.dispose();
}
/** A bow on the kite's tail, tied across it at p (local y = along the tail). */
function kiteBow(b, p, c, k = 1) {
  const C = col(c), D2 = C.clone().multiplyScalar(0.8);
  for (const s of [-1, 1]) { b.tri(p, p.clone().add(new V3(s * 0.13 * k, 0.06 * k, 0)), p.clone().add(new V3(s * 0.13 * k, -0.06 * k, 0)), C, D2, D2); b.tri(p, p.clone().add(new V3(s * 0.13 * k, -0.06 * k, 0)), p.clone().add(new V3(s * 0.13 * k, 0.06 * k, 0)), C, D2, D2); }
  b.add(ico, M4([p.x, p.y, p.z], [0.03 * k, 0.03 * k, 0.03 * k]), () => C);
}

/**
 * The tug rope's braid (#107): a piece of rope, a unit cylinder along y (Rope stretches it from point to point), with
 * diagonal bands of yellow and blue face by face, so the pieces strung together read as a twisted rope.
 */
const ROPE_A = col(0xffc531), ROPE_B = col(0x2b78e4);
function ropePiece(b, m = null) {
  const N = 8, H = 2, p = (a, y) => new V3(Math.cos(a), y, Math.sin(a)), n = (a) => new V3(Math.cos(a), 0, Math.sin(a));
  const nm = m && new THREE.Matrix3().getNormalMatrix(m), at = (v) => (m ? v.applyMatrix4(m) : v), an = (v) => (m ? v.applyMatrix3(nm).normalize() : v);
  for (let c = 0; c < N; c++) for (let r = 0; r < H; r++) {
    const a0 = (c / N) * Math.PI * 2, a1 = ((c + 1) / N) * Math.PI * 2, y0 = r / H - 0.5, y1 = (r + 1) / H - 0.5, C = ((c + r * 2) & 3) < 2 ? ROPE_A : ROPE_B;
    b.tri(at(p(a0, y0)), at(p(a0, y1)), at(p(a1, y1)), C, C, C, an(n(a0)), an(n(a0)), an(n(a1)));
    b.tri(at(p(a0, y0)), at(p(a1, y1)), at(p(a1, y0)), C, C, C, an(n(a0)), an(n(a1)), an(n(a1)));
  }
}
/** A fat knot at the end of the rope: a knobbly ball of the same braid. */
function ropeKnot(b, p, k) {
  for (const [x, y, z, s] of [[0, 0, 0, 0.1], [0.035, 0.03, 0.02, 0.075], [-0.03, 0.025, -0.03, 0.07]]) {
    b.add(ico, M4([p.x + x * k, p.y + y * k, p.z + z * k], [s * k, s * k, s * k]), (v) => (Math.sin(Math.atan2(v.z, v.x) * 3 + v.y * 5) > 0 ? ROPE_A : ROPE_B));
  }
}
/** The red knot in the middle of the rope with a bow on top (local x is along the rope): it is what wobbles between them. */
function ropeMid(b, p, k) {
  const red = col(0xe8333a), dark = col(0xb01f2a);
  b.add(ico, M4([p.x, p.y, p.z], [0.12 * k, 0.11 * k, 0.12 * k]), () => red);
  const q = (y, z) => new V3(p.x, p.y + y * k, p.z + z * k);
  for (const s of [-1, 1]) { // two loops up and out, two tails hanging down (the material is two-sided)
    b.tri(q(0.08, 0), q(0.24, 0.16 * s), q(0.12, 0.2 * s), red, dark, dark);
    b.tri(q(0.02, 0.06 * s), q(-0.2, 0.09 * s), q(-0.18, 0.15 * s), red, dark, dark);
  }
  b.add(ico, M4([p.x, p.y + 0.1 * k, p.z], [0.05 * k, 0.05 * k, 0.05 * k]), () => dark);
}

/**
 * A ball of gores (the slices from pole to pole), built gore by gore so the stripes are crisp (a colour per vertex
 * would blur them): a unit sphere, smooth normals. `cols` go once round it; `cap`: the colour round both poles (none:
 * the gores meet there), `dot`: the very top and bottom.
 * **Every side shows all its colours** (#147): the pattern goes round twice, so whichever way the ball has rolled the
 * child sees the same colours as on its picture in the pocket (the picture is this mesh: ui/icons.js). With six
 * different gores the ball showed three of them, and which three depended on the roll.
 */
function goreBall(b, cols, { cap = null, dot = null, per = 3, NV = 16 } = {}) {
  const NL = cols.length * per, pt = (lo, la) => new V3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
  for (let i = 0; i < NV; i++) for (let j = 0; j < NL; j++) {
    const la0 = -Math.PI / 2 + (i / NV) * Math.PI, la1 = -Math.PI / 2 + ((i + 1) / NV) * Math.PI;
    const lo0 = (j / NL) * Math.PI * 2, lo1 = ((j + 1) / NL) * Math.PI * 2;
    const lam = Math.abs((la0 + la1) / 2), C = cap && lam > 1.3 ? (dot && lam > 1.47 ? dot : cap) : cols[Math.floor(j / per)];
    const a = pt(lo0, la0), c = pt(lo1, la0), d = pt(lo0, la1), e = pt(lo1, la1);
    b.tri(a, e, c, C, C, C, a, e, c); b.tri(a, d, e, C, C, C, a, d, e);
  }
}
/** The ball: red, blue and yellow, twice round (the colours of the bonk trick's ball too: ui/icons.js). */
const BALL = [0xff4f5e, 0x3f8fff, 0xffd23f].map(col);
/** The big bouncy ball: a beach ball, red, blue and yellow on white, twice round, white caps with a red dot at the poles. */
const BEACH = [0xff4f5e, 0xffffff, 0x2f8fff, 0xffffff, 0xffd23f, 0xffffff].map(col);

/** The sandpit's size: a square frame this wide (outside; big enough for a grown-up to dig at and an Ankylosaurus to bathe in), and the height of its sand. */
export const SAND_W = 2.6, SAND_Y = 0.1;
/** Its sand: a warm toy-box sand, darker than the beach and the desert so the pit shows there too, in speckles (stripes read as a towel). */
const SAND = [0xe6c47e, 0xdcb56c, 0xedd08f, 0xd4a960].map(col);
function sandFrame(b) {
  const red = col(0xe8433f), dark = col(0xb52f2b), yel = col(0xffd23f), H = 0.22, T = 0.16, W = SAND_W / 2;
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const [x, z, sx, sz] of [[0, -W + T / 2, SAND_W, T], [0, W - T / 2, SAND_W, T], [-W + T / 2, 0, T, SAND_W - 2 * T], [W - T / 2, 0, T, SAND_W - 2 * T]]) {
    b.add(box, M4([x, H / 2, z], [sx, H, sz]), (v) => (v.y < -0.2 ? dark : red));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(box, M4([x * (W - T / 2), H + 0.02, z * (W - T / 2)], [T + 0.05, 0.05, T + 0.05]), () => yel); // corner caps
  // a blue bucket with a yellow rim standing in the back corner, and a green spade stuck upright in the sand beside it
  const blue = col(0x2f7fe0), lite = col(0x5aa2ff), green = col(0x3cbf5a);
  const cyl = new THREE.CylinderGeometry(0.21, 0.16, 0.36, 16, 1, false);
  b.add(cyl, M4([-W + 0.48, SAND_Y + 0.15, -W + 0.48], [1, 1, 1]), (v) => (v.y > 0.3 ? lite : blue));
  const rim = new THREE.TorusGeometry(0.21, 0.028, 6, 16);
  b.add(rim, M4([-W + 0.48, SAND_Y + 0.33, -W + 0.48], [1, 1, 1], [Math.PI / 2, 0, 0]), () => yel);
  const handle = new THREE.TorusGeometry(0.17, 0.014, 4, 12, Math.PI);
  b.add(handle, M4([-W + 0.48, SAND_Y + 0.33, -W + 0.48], [1, 1, 1], [0, 0.6, 0]), () => yel);
  b.add(box, M4([-W + 1.0, SAND_Y + 0.1, -W + 0.32], [0.26, 0.3, 0.035], [-0.12, 0.25, 0]), () => green); // the blade, its tip in the sand
  const stick = new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8);
  b.add(stick, M4([-W + 1.0, SAND_Y + 0.44, -W + 0.28], [1, 1, 1], [-0.12, 0.25, 0]), () => yel);
  b.add(box, M4([-W + 1.0, SAND_Y + 0.66, -W + 0.255], [0.16, 0.05, 0.05], [-0.12, 0.25, 0]), () => yel); // the grip
  box.dispose(); cyl.dispose(); rim.dispose(); handle.dispose(); stick.dispose();
}
function sandTop(b) {
  const N = 18, W = SAND_W / 2 - 0.15, h = (x, z) => SAND_Y + 0.02 * Math.sin(x * 5.1 + 1) * Math.cos(z * 3.7);
  const P = (i, j) => { const x = -W + (2 * W * i) / N, z = -W + (2 * W * j) / N; return new V3(x, h(x, z), z); };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const r = rnd(), C = SAND[r < 0.55 ? 0 : r < 0.75 ? 1 : r < 0.92 ? 2 : 3], r2 = rnd(), C2 = SAND[r2 < 0.55 ? 0 : r2 < 0.75 ? 1 : r2 < 0.92 ? 2 : 3];
    b.tri(P(i, j), P(i, j + 1), P(i + 1, j + 1), C); b.tri(P(i, j), P(i + 1, j + 1), P(i + 1, j), C2);
  }
  // a little sand castle in the back corner across from the bucket: a heap, a tower with a pointed roof
  const heap = new THREE.CylinderGeometry(0.12, 0.42, 0.22, 12), tower = new THREE.CylinderGeometry(0.13, 0.15, 0.24, 8), roof = new THREE.ConeGeometry(0.16, 0.16, 8);
  const cx = W - 0.42, cz = -W + 0.42;
  b.add(heap, M4([cx, SAND_Y + 0.1, cz], [1, 1, 1]), () => SAND[1]);
  b.add(tower, M4([cx, SAND_Y + 0.32, cz], [1, 1, 1]), () => SAND[0]);
  b.add(roof, M4([cx, SAND_Y + 0.52, cz], [1, 1, 1]), () => SAND[3]);
  heap.dispose(); tower.dispose(); roof.dispose();
}

const BUILDERS = {
  seesaw(b) { seesawThumb(b); }, // (the pocket's picture; the seesaw in the park is world/seesaw.js)
  sprinkler(b) { sprinklerThumb(b); }, // (the pocket's pictures; in the park: world/gifttoys.js)
  hulahoop(b) { hoopThumb(b); },
  bowling(b) { bowlingThumb(b); }, // (the second wave's: world/gifttoys2.js)
  ballpit(b) { pitThumb(b); },
  fern(b) {
    const dark = col(0x2f7a35), light = col(0x7fd05a);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
      frond(b, new V3(0, 0.03, 0), new V3(Math.cos(a), 0.9 + (i % 3) * 0.35, Math.sin(a)).normalize(), new V3(0, 1, 0), 0.5 + (i % 3) * 0.08, 0.1, 3.2, dark, light, 5);
    }
  },
  fruit(b) { // a small striped melon with a leaf
    const g1 = col(0x2f8f3f), g2 = col(0x8fdc5a);
    b.add(ico, M4([0, 0.27, 0], [0.33, 0.27, 0.27]), (v) => (Math.sin(Math.atan2(v.z, v.y) * 7) > 0.2 ? g1 : g2));
    frond(b, new V3(0.3, 0.3, 0), new V3(0.8, 0.7, 0.2).normalize(), new V3(0, 1, 0), 0.26, 0.07, 3, col(0x2f7a35), col(0x6fc24e), 3);
  },
  meat(b) { // cartoon ham on a bone – friendly, no gore
    const red = col(0xc4553c), pink = col(0xe98a6c), bone = col(0xf6efdc);
    b.add(ico, M4([0, 0.24, 0], [0.33, 0.24, 0.27], [0, 0, 0.2]), (v) => (v.x > 0.72 ? pink : red));
    const cyl = new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8);
    b.add(cyl, M4([-0.42, 0.2, 0], [1, 1, 1], [0, 0, Math.PI / 2 + 0.2]), () => bone);
    b.add(ico, M4([-0.6, 0.2, 0.05], [0.07, 0.07, 0.07]), () => bone);
    b.add(ico, M4([-0.6, 0.14, -0.05], [0.07, 0.07, 0.07]), () => bone);
    cyl.dispose();
  },
  fish(b) {
    const blue = col(0x4f9fd6), belly = col(0xdff3fb), fin = col(0x2f6fa8), black = col(0x111111);
    b.add(ico, M4([0, 0.14, 0], [0.34, 0.14, 0.1]), (v) => (v.y < -0.2 ? belly : blue));
    const t0 = new V3(-0.3, 0.14, 0), t1 = new V3(-0.55, 0.3, 0), t2 = new V3(-0.55, 0.0, 0);
    b.tri(t0, t1, t2, fin); b.tri(t0, t2, t1, fin);
    b.tri(new V3(-0.05, 0.26, 0), new V3(0.1, 0.26, 0), new V3(-0.08, 0.38, 0), fin);
    b.tri(new V3(-0.05, 0.26, 0), new V3(-0.08, 0.38, 0), new V3(0.1, 0.26, 0), fin);
    for (const s of [1, -1]) b.add(ico, M4([0.2, 0.17, 0.085 * s], [0.03, 0.03, 0.015]), () => black);
  },
  ball(b) { goreBall(b, [...BALL, ...BALL], { per: 4, NV: 12 }); },
  stick(b) { // a fetching stick with one last leaf on it
    const wood = col(0xa5733f), dark = col(0x7a4f28);
    const cyl = new THREE.CylinderGeometry(0.05, 0.06, 0.9, 8);
    b.add(cyl, M4([0, 0.06, 0], [1, 1, 1], [0, 0, Math.PI / 2]), (v) => (Math.abs(v.y) > 0.4 ? dark : wood));
    const twig = new THREE.CylinderGeometry(0.025, 0.035, 0.24, 6);
    b.add(twig, M4([0.16, 0.15, 0], [1, 1, 1], [0, 0, -0.7]), () => wood);
    frond(b, new V3(0.24, 0.23, 0), new V3(0.7, 0.7, 0.15).normalize(), new V3(0, 0, 1), 0.22, 0.08, 2.5, col(0x2f7a35), col(0x6fc24e), 3);
    cyl.dispose(); twig.dispose();
  },
  trampoline(b) {
    const blue = col(0x2f7fe0), white = col(0xffffff), yellow = col(0xffd23f), red = col(0xff6f5e), grey = col(0x8a93a3);
    const mat = new THREE.CylinderGeometry(0.78, 0.78, 0.04, 24);
    b.add(mat, M4([0, 0.26, 0], [1, 1, 1]), (v) => (Math.hypot(v.x, v.z) < 0.28 ? white : blue));
    const rim = new THREE.TorusGeometry(0.82, 0.09, 8, 24);
    b.add(rim, M4([0, 0.26, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), (v) => (Math.floor(((Math.atan2(v.y, v.x) + Math.PI) / Math.PI) * 4) % 2 ? yellow : red));
    const leg = new THREE.CylinderGeometry(0.035, 0.035, 0.26, 6);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.add(leg, M4([Math.cos(a) * 0.74, 0.13, Math.sin(a) * 0.74], [1, 1, 1]), () => grey); }
    mat.dispose(); rim.dispose(); leg.dispose();
  },
  frisbee(b) { // a flying disc (#107): bright orange with a white ring and a yellow star, so it reads from across the room; centred on its middle
    const orange = col(0xff7a2f), rim = col(0xe0521a), white = col(0xffffff), yellow = col(0xffd23f);
    const disc = new THREE.CylinderGeometry(1, 1, 1, 28);
    b.add(disc, M4([0, 0, 0], [0.27, 0.05, 0.27]), (v) => { const r = Math.hypot(v.x, v.z); return r > 0.92 ? rim : r > 0.55 && r < 0.72 ? white : orange; });
    const rimT = new THREE.TorusGeometry(0.265, 0.025, 6, 28);
    b.add(rimT, M4([0, -0.01, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), () => rim);
    for (let i = 0; i < 5; i++) { // a five-pointed star on top
      const a0 = (i / 5) * Math.PI * 2, a1 = a0 + Math.PI / 5, a2 = a0 - Math.PI / 5, y = 0.027;
      const tip = new V3(Math.sin(a0) * 0.13, y, Math.cos(a0) * 0.13), l = new V3(Math.sin(a1) * 0.055, y, Math.cos(a1) * 0.055), r = new V3(Math.sin(a2) * 0.055, y, Math.cos(a2) * 0.055), c = new V3(0, y, 0);
      b.tri(c, l, tip, yellow); b.tri(c, tip, r, yellow);
    }
    disc.dispose(); rimT.dispose();
  },
  drum(b) { // a toy drum (#107): red with a yellow zigzag, blue rims and a pale skin to bang on; it stands on the grass
    const red = col(0xe8433f), yellow = col(0xffd23f), blue = col(0x2f6fe0), skin = col(0xfff2d6), wood = col(0xc98a4b), tip = col(0xffffff);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 24);
    b.add(cyl, M4([0, 0.27, 0], [0.38, 0.46, 0.38]), () => red);
    for (let i = 0; i < 12; i++) { // the zigzag round the middle: yellow triangles, points up and down in turn
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2, am = (a0 + a1) / 2, R = 0.385, up = i % 2 ? 0.37 : 0.17, dn = i % 2 ? 0.17 : 0.37;
      const p = (a, y) => new V3(Math.sin(a) * R, y, Math.cos(a) * R);
      b.tri(p(a0, dn), p(a1, dn), p(am, up), yellow);
    }
    b.add(cyl, M4([0, 0.505, 0], [0.36, 0.012, 0.36]), () => skin);
    const tor = new THREE.TorusGeometry(0.39, 0.04, 6, 24);
    for (const y of [0.05, 0.49]) b.add(tor, M4([0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), () => blue);
    const stick = new THREE.CylinderGeometry(0.018, 0.022, 0.42, 6);
    for (const [x, z, ry] of [[0.08, 0.06, 0.5], [-0.06, 0.1, -0.35]]) { // two drumsticks lying across the top
      b.add(stick, M4([x, 0.54, z], [1, 1, 1], [0, ry, Math.PI / 2]), () => wood);
      b.add(ico, M4([x + Math.cos(ry) * 0.21, 0.54, z - Math.sin(ry) * 0.21], [0.04, 0.04, 0.04]), () => tip);
    }
    cyl.dispose(); tor.dispose(); stick.dispose();
  },
  kiteSail(b) { kiteSail(b); }, // the kite's sail on its own (#107): it flies with a tail, a string and a spool of their own (Kite)
  kite(b) { // the pocket picture: the sail, its tail with three bows in a wave, and a little string
    kiteSail(b);
    const rope = col(0xffffff), cyl = new THREE.CylinderGeometry(1, 1, 1, 5);
    const pts = []; for (let i = 0; i <= 6; i++) pts.push(new V3(0.17 * Math.sin(i * 0.95), -KITE.down - i * 0.2, 0.01));
    for (let i = 1; i < pts.length; i++) b.add(cyl, segM(pts[i - 1], pts[i], 0.014), () => rope);
    [2, 4, 6].forEach((i, k) => kiteBow(b, pts[i], BOW_COLS[k], 1.7));
    cyl.dispose();
  },
  kiteSpool(b) { // a wooden handle with the string wound round it (in a mouth while the kite flies); along x
    const wood = col(0xc98a4b), dark = col(0x9a6532), string = col(0xffffff), red = col(0xe8433f);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
    b.add(cyl, M4([0, 0, 0], [0.055, 0.3, 0.055], [0, 0, Math.PI / 2]), () => wood);
    b.add(cyl, M4([0, 0, 0], [0.075, 0.17, 0.075], [0, 0, Math.PI / 2]), () => string);
    for (const x of [-0.12, 0.12]) b.add(cyl, M4([x, 0, 0], [0.11, 0.035, 0.11], [0, 0, Math.PI / 2]), (v) => (Math.abs(v.y) > 0.3 ? dark : red));
    cyl.dispose();
  },
  ...Object.fromEntries([0, 1, 2].map((k) => ['kiteBow' + k, (b) => kiteBow(b, new V3(0, 0, 0), BOW_COLS[k], 1.4)])),
  // ---- the tug rope (#107, #21): a thick braided rope in two bright colours, a big knot at each end, a red knot with a bow in the middle
  ropeSeg(b) { ropePiece(b); }, // one piece of the rope (Rope strings them from point to point)
  ropeKnot(b) { ropeKnot(b, new V3(0, 0, 0), 1.4); }, // a knot at an end (a fat ball of the same braid)
  ropeMid(b) { ropeMid(b, new V3(0, 0, 0), 1.3); }, // the red knot in the middle, with a bow: the thing that wobbles between them
  tugrope(b) { // the pocket picture: the rope lying in an S, its two end knots and the red one in the middle
    const pts = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new V3((u - 0.5) * 1.15, 0.06, Math.sin(u * Math.PI * 2) * 0.16)); }
    for (let i = 1; i < pts.length; i++) ropePiece(b, segM(pts[i - 1], pts[i], 0.06));
    ropeKnot(b, pts[0], 1.15); ropeKnot(b, pts[16], 1.15); ropeMid(b, pts[8].clone().setY(0.08), 1.1);
  },
  // ---- the big bouncy ball (#toys2): a striped beach ball, a unit sphere (BigBall scales it to BIGBALL_R) ----
  bigball(b) { goreBall(b, [...BEACH, ...BEACH], { cap: col(0xffffff), dot: col(0xff4f5e) }); },
  // ---- the sandpit: a low wooden frame full of pale sand, a red bucket and a blue spade in a corner; and the finds ----
  sandpitFrame(b) { sandFrame(b); }, // (the frame, the bucket, the spade: SandPit draws its sand as a mesh of its own, so rain can darken it)
  sandpitSand(b) { sandTop(b); },
  sandpit(b) { sandFrame(b); sandTop(b); }, // (the pocket picture and the gift)
  findDuck(b) { duckInto(b); }, // a rubber duck: yellow, an orange beak, two black eyes (about a third of a metre long: it reads from across the room; world/props.js, also the duck hat)
  findBone(b) { // a cartoon bone (a dog's toy): a stick with two round knobs at each end
    const bone = col(0xfff4dc), shade = col(0xa98a5c); // (a pale bone with a toffee-brown underside: on pale sand it still has an outline)
    const cyl = new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8);
    b.add(cyl, M4([0, 0.05, 0], [1, 1, 1], [0, 0, Math.PI / 2]), (v) => (v.x < -0.2 ? shade : bone));
    for (const x of [-0.16, 0.16]) for (const z of [-0.04, 0.04]) b.add(ico, M4([x, 0.05, z], [0.055, 0.05, 0.055]), (v) => (v.y < -0.1 ? shade : bone));
    cyl.dispose();
  },
  findShell(b) { // a scallop shell: a fan of pink ribs standing up a little, its hinge at the bottom
    const pink = col(0xff9aa8), peach = col(0xffc9a0), dark = col(0xe06f84);
    const h = new V3(0, 0.02, 0.06), N = 9;
    for (let i = 0; i < N; i++) {
      const a0 = -1.15 + (i / N) * 2.3, a1 = -1.15 + ((i + 1) / N) * 2.3, am = (a0 + a1) / 2, R = 0.17;
      const p = (a, r, y) => new V3(Math.sin(a) * r, y + 0.04 * (r / R) * Math.cos(a * 1.3), 0.06 - Math.cos(a) * r);
      const C = i % 2 ? pink : peach;
      b.tri(h, p(a0, R, 0.05), p(am, R * 1.04, 0.08), C, C, dark); b.tri(h, p(am, R * 1.04, 0.08), p(a1, R, 0.05), C, dark, C);
      b.tri(h, p(am, R * 1.04, 0.08), p(a0, R, 0.05), C, dark, C); b.tri(h, p(a1, R, 0.05), p(am, R * 1.04, 0.08), C, C, dark); // (both sides)
    }
    b.add(ico, M4([0, 0.025, 0.07], [0.05, 0.025, 0.03]), () => dark);
  },
  findStar(b) { // a sea star: five fat orange arms with pale dots
    const org = col(0xff7a3a), dot = col(0xffe0b0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.add(ico, M4([Math.sin(a) * 0.085, 0.035, Math.cos(a) * 0.085], [0.11, 0.035, 0.045], [0, a - Math.PI / 2, 0]), () => org);
      for (const r of [0.07, 0.13]) b.add(ico, M4([Math.sin(a) * r, 0.065, Math.cos(a) * r], [0.014, 0.01, 0.014]), () => dot);
    }
    b.add(ico, M4([0, 0.04, 0], [0.065, 0.04, 0.065]), () => org);
  },
  // ---- the doctor's things (see dino/care.js): a plaster for a bump, a spoon of syrup for the sniffles ----
  plaster(b) { // two crossed strips with a soft pad, a little bent so it hugs a snout
    const strip = col(0xf6cfa4), edge = col(0xe9b382), pad = col(0xfff6ea), heart = col(0xff6f8f);
    const box = new THREE.BoxGeometry(1, 1, 1);
    for (const ry of [Math.PI / 4, -Math.PI / 4]) {
      const R = new THREE.Matrix4().makeRotationY(ry);
      const part = (x, y, rz, len) => b.add(box, new THREE.Matrix4().multiplyMatrices(R, M4([x, y, 0], [len, 0.035, 0.3], [0, 0, rz])), (v) => (Math.abs(v.z) > 0.36 ? edge : strip));
      part(0, 0.03, 0, 0.5);
      part(0.42, -0.02, -0.34, 0.42); part(-0.42, -0.02, 0.34, 0.42);
    }
    b.add(box, M4([0, 0.055, 0], [0.34, 0.03, 0.34], [0, Math.PI / 4, 0]), () => pad);
    b.add(ico, M4([0, 0.075, 0], [0.07, 0.02, 0.07]), () => heart);
    box.dispose();
  },
  medicine(b) { // a bottle of pink syrup and its spoon
    const glass = col(0xff8fb1), dark = col(0xe8588a), cap = col(0xffffff), label = col(0xfff6ea), heart = col(0xff4f7b), steel = col(0xcfd8e3);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
    b.add(cyl, M4([-0.12, 0.24, 0], [0.2, 0.44, 0.2]), (v) => (Math.abs(v.y) < 0.22 && v.z > 0.2 ? label : v.y > 0.38 ? dark : glass));
    b.add(cyl, M4([-0.12, 0.5, 0], [0.11, 0.1, 0.11]), () => glass);
    b.add(cyl, M4([-0.12, 0.59, 0], [0.14, 0.1, 0.14]), () => cap);
    b.add(ico, M4([-0.12, 0.25, 0.2], [0.06, 0.06, 0.02]), () => heart);
    b.add(cyl, M4([0.3, 0.2, 0.05], [0.025, 0.42, 0.025], [0, 0, -0.5]), () => steel);
    b.add(ico, M4([0.42, 0.4, 0.05], [0.12, 0.05, 0.09], [0, 0, -0.5]), (v) => (v.y > 0.1 ? glass : steel));
    cyl.dispose();
  },
  poop(b) { // a cartoon swirl, three tiers and a tip: funny, not nasty
    const br = col(0x8a5a2b), hi = col(0xad7a40);
    for (const [y, r, h] of [[0.09, 0.3, 0.1], [0.23, 0.215, 0.09], [0.355, 0.135, 0.08]]) b.add(ico, M4([0, y, 0], [r, h, r]), (v) => (v.y > 0.3 ? hi : br));
    b.add(ico, M4([0.03, 0.46, 0], [0.055, 0.08, 0.055], [0, 0, -0.5]), () => hi);
  },
  shovel(b) { // a little garden shovel; the blade is at the origin, the handle points to +X and up
    const wood = col(0xc98a4b), steel = col(0xb8c4d2), grip = col(0xff5d5d);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 8), box = new THREE.BoxGeometry(1, 1, 1);
    b.add(box, M4([0, 0, 0], [0.5, 0.04, 0.42]), () => steel);
    b.add(cyl, M4([0.5, 0.14, 0], [0.035, 0.6, 0.035], [0, 0, -Math.PI / 2 + 0.45]), () => wood);
    b.add(ico, M4([0.8, 0.28, 0], [0.07, 0.07, 0.07]), () => grip);
    cyl.dispose(); box.dispose();
  },
  // what grows where the shovel put it: a stem (flowerStem) and a head that can hang when it is thirsty (flowerHead0–3, one per colour)
  flowerStem(b) {
    const stem = col(0x3f9a45), cyl = new THREE.CylinderGeometry(1, 1, 1, 6);
    b.add(cyl, M4([0, 0.1, 0], [0.022, 0.2, 0.022]), () => stem);
    b.add(ico, M4([0.07, 0.16, 0], [0.09, 0.02, 0.05], [0, 0, 0.5]), () => stem);
    cyl.dispose();
  },
  ...Object.fromEntries([0xff6f9c, 0xffffff, 0xff9d3c, 0xb57bff].map((c, k) => ['flowerHead' + k, (b) => { // (the stem's top half, the petals and the heart; it starts 0.2 up the stem)
    const stem = col(0x3f9a45), mid = col(0xffd23f), petal = col(c), cyl = new THREE.CylinderGeometry(1, 1, 1, 6);
    b.add(cyl, M4([0, 0.1, 0], [0.022, 0.2, 0.022]), () => stem);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.add(ico, M4([Math.cos(a) * 0.1, 0.22, Math.sin(a) * 0.1], [0.075, 0.03, 0.075]), () => petal); }
    b.add(ico, M4([0, 0.24, 0], [0.07, 0.045, 0.07]), () => mid);
    cyl.dispose();
  }])),
  sponge(b) { // a yellow bath sponge with a green scrubbing side and a little foam on top (washing a muddy dinosaur: dino/mud.js)
    const yel = col(0xffd43f), dark = col(0xe0a81f), green = col(0x3fae5a), foam = col(0xffffff);
    const box = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
    b.add(box, M4([0, 0.15, 0], [0.62, 0.3, 0.4]), () => yel);
    b.add(box, M4([0, 0.33, 0], [0.62, 0.07, 0.4]), () => green);
    for (const [x, y] of [[-0.18, 0.08], [0.05, 0.18], [0.2, 0.06], [-0.04, 0.05], [0.24, 0.2], [-0.22, 0.21]]) b.add(ico, M4([x, y, 0.2], [0.035, 0.035, 0.012]), () => dark); // its holes
    for (const [x, z, r] of [[-0.12, 0, 0.1], [0.06, 0.06, 0.12], [0.2, -0.05, 0.08], [0.0, -0.1, 0.07]]) b.add(ico, M4([x, 0.4, z], [r, r * 0.8, r]), () => foam);
    box.dispose();
  },
  can(b) { // a watering can; the spout points to +X (thirsty flowers: world/garden.js)
    const body = col(0x2fa8e0), rim = col(0x1f7fb5), rose = col(0xffd23f), dark = col(0x1a5f8a);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14), tor = new THREE.TorusGeometry(1, 0.13, 6, 14, Math.PI);
    b.add(cyl, M4([0, 0.22, 0], [0.26, 0.42, 0.22]), (v) => (v.y > 0.42 ? rim : body));
    b.add(cyl, M4([0.36, 0.3, 0], [0.04, 0.5, 0.04], [0, 0, -1.0]), () => body); // the spout
    b.add(cyl, M4([0.58, 0.46, 0], [0.09, 0.05, 0.09], [0, 0, -1.0]), () => rose); // its sprinkler head
    b.add(ico, M4([0.6, 0.47, 0], [0.04, 0.03, 0.04], [0, 0, -1.0]), () => dark);
    b.add(tor, M4([-0.04, 0.44, 0], [0.2, 0.2, 0.2], [0, 0, 0.15]), () => rim); // the handle over the top
    cyl.dispose(); tor.dispose();
  },
  beetle(b) { // a dung beetle: it rolls away what nobody cleaned up
    const shell = col(0x2a3550), head = col(0x1b2236), shine = col(0x4f6aa8);
    b.add(ico, M4([0, 0.09, 0], [0.13, 0.09, 0.1]), (v) => (v.y > 0.55 ? shine : shell));
    b.add(ico, M4([0.13, 0.07, 0], [0.06, 0.05, 0.06]), () => head);
  },
  toothbrush(b) { // a child's toothbrush with a blob of paste; the head (bristles up) at +X
    const handle = col(0x3f8fff), grip = col(0x8fd0ff), head = col(0xffffff), bristle = col(0xe8f6ff), paste = col(0x9ff0d0);
    const box = new THREE.BoxGeometry(1, 1, 1);
    b.add(box, M4([-0.12, 0, 0], [0.62, 0.09, 0.12]), (v) => (v.x < -0.2 ? grip : handle));
    b.add(box, M4([0.3, 0.01, 0], [0.26, 0.06, 0.13]), () => head);
    for (let i = 0; i < 4; i++) b.add(box, M4([0.2 + i * 0.065, 0.075, 0], [0.04, 0.08, 0.11]), () => bristle);
    b.add(ico, M4([0.3, 0.14, 0], [0.13, 0.05, 0.06]), () => paste);
  },
  spoon(b) { // the spoon on its own, full of syrup (this is what goes to the mouth); bowl at +X
    const glass = col(0xff8fb1), steel = col(0xcfd8e3);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
    b.add(cyl, M4([-0.3, 0, 0], [0.035, 0.6, 0.035], [0, 0, Math.PI / 2]), () => steel);
    b.add(ico, M4([0.16, 0, 0], [0.22, 0.08, 0.16]), (v) => (v.y > 0.15 ? glass : steel));
    cyl.dispose();
  },
};

/** A fresh mesh for an item type (shared geometry). */
export function makeItemMesh(type) {
  const m = new THREE.Mesh(build(type, BUILDERS[type]), type === 'ball' || type === 'bigball' ? glossy : mat);
  m.castShadow = true;
  return m;
}

export const FOODS = {
  fern: { crumb: 0x6fc24e, scale: 1 },
  fruit: { crumb: 0xff6f7d, scale: 1 },
  meat: { crumb: 0xd9735a, scale: 1 },
  fish: { crumb: 0x8fd0f0, scale: 1 },
};
export const FOOD_IDS = Object.keys(FOODS);
export const THROWN_FRICTION = 1.6; // (0.7 made the throws so slow that the dinosaur caught the ball after 0.7 m)
/**
 * The ball's one size (#63): on the ground, kicked, carried, pushed, in the close-up's catch it is
 * always this radius (it used to shrink in a small mouth and grow back on the ground).
 */
export const BALL_R = 0.22;
/** Touches reach the ball this far from its middle (bigger than the ball: a toddler's finger). */
const BALL_PICK = 0.64;
/** Is this mouth big enough to carry the ball? A small head pushes it along with its nose instead (#63). */
export const mouthsBall = (a) => a.model.dims.headLen * a.model.scale * 0.7 >= BALL_R;
/** Toys in tray order. The first three are there from the start; the others come out of gift boxes. */
export const TOY_IDS = ['ball', 'bubbles', 'music', 'trampoline', 'stick', 'frisbee', 'drum', 'kite', 'tugrope', 'bigball', 'sandpit', 'seesaw', 'sprinkler', 'hulahoop', 'bowling', 'ballpit'];
/**
 * The toy cap (#107, UX review on #106): at most this many toys lie in the park at once (bubbles and music are moments,
 * not things, and do not count), and at most BIG_CAP of them are big standing ones (the trampoline, the drum, the seesaw). One more
 * taken out: it lands first, then the one left untouched longest goes home into the toys tile (Items._capCheck).
 */
export const TOY_CAP = 3, BIG_CAP = 2;
export const STARTER_TOYS = ['ball', 'bubbles', 'music'];
/**
 * The toys that stand in the park and take room (#127): a finger that moves with one of them under it carries it, like a
 * decoration, and over the toy box it is put away (Items.grabToy / carryToy / releaseToy). The loose ones are not: the
 * ball, the frisbee and the big ball are thrown by that same drag, and the stick, the kite and the tug rope are carried
 * off by the dinosaurs anyway (and all of them go home by themselves when nobody plays with them).
 */
export const CARRY_TOYS = ['trampoline', 'drum', 'sandpit', 'seesaw', 'sprinkler', 'bowling', 'ballpit']; // (the sprinkler: world/gifttoys.js; the pins and the ball pit: gifttoys2.js)
/**
 * Loose toys he can tidy away the same way (owner on #127: "not movable, but you should be able to remove them to clean
 * up"): the kite and the tug rope, only while nobody plays with them (Items.playing: a run, a tug, somebody on its way). Let
 * go anywhere but the toy box, they just lie down there. Not the ball, the frisbee or the big ball (a drag throws them, and
 * a throw towards him would end over the toy box), nor the stick (a touch on it throws it at once, out from under the finger).
 */
export const TIDY_TOYS = ['kite', 'tugrope', 'hulahoop']; // (the hula hoop: world/gifttoys.js)
/** Carried, a toy keeps this far inside the fence (its own spawn margins; the seesaw then finds its own room). */
const CARRY_MARGIN = { trampoline: 1.1, drum: 0.9, sandpit: SAND_W * 0.62, seesaw: 1.0, kite: 0.8, tugrope: 0.9, sprinkler: 0.8, hulahoop: HOOP_R + 0.3, bowling: 1.0, ballpit: PIT_R + 0.4 };

let UID = 1;

/** The little bird that takes away food nobody eats (#155): blue, a yellow belly, an orange beak, wings that flap. */
const BIRD = {};
function makeBird() {
  BIRD.body ??= new THREE.SphereGeometry(0.14, 14, 10);
  BIRD.head ??= new THREE.SphereGeometry(0.09, 12, 8);
  BIRD.beak ??= new THREE.ConeGeometry(0.03, 0.08, 6).rotateX(Math.PI / 2);
  BIRD.wing ??= new THREE.SphereGeometry(0.1, 10, 6).scale(1.6, 0.18, 0.8).translate(0.14, 0, 0);
  BIRD.tail ??= new THREE.ConeGeometry(0.06, 0.16, 4).rotateX(-Math.PI / 2 - 0.3);
  BIRD.eye ??= new THREE.SphereGeometry(0.018, 6, 4);
  const m = (c) => (BIRD[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  const g = new THREE.Group(), add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  add(BIRD.body, m(0x3f8fff), 0, 0, 0, 1, 0.9, 1.25);
  add(BIRD.body, m(0xffd23f), 0, -0.04, 0.05, 0.8, 0.7, 0.95);
  add(BIRD.head, m(0x3f8fff), 0, 0.1, 0.15);
  add(BIRD.beak, m(0xff9a1f), 0, 0.09, 0.27);
  for (const sx of [1, -1]) add(BIRD.eye, m(0x1a1a22), sx * 0.05, 0.13, 0.22);
  add(BIRD.tail, m(0x2f6fd8), 0, 0.03, -0.2);
  const wings = [1, -1].map((sx) => { const w = new THREE.Group(); w.position.set(sx * 0.07, 0.04, 0); const o = new THREE.Mesh(BIRD.wing, m(0x2f6fd8)); o.scale.x = sx; w.add(o); g.add(w); return w; });
  g.userData.wings = wings;
  g.scale.setScalar(1.8); // (big enough to see from across the park)
  return g;
}

/** Food in the park at full size: its mesh scale (about a metre long; food a dinosaur does not eat is put down smaller, sized to it: Game.give). */
export const FOOD_SCALE = 1.15;

/** How high a thing put down by hand starts over its spot (Items.byHand, #237): under the finger, not out of the sky. */
export const HAND_Y = 0.35;
/** Moved further than this from under the finger (it did not fit there), a thing put down by hand drops in as from a tap. */
export const HAND_FAR = 1.2;

class Food {
  constructor(items, type, pos) {
    this.items = items; this.type = type; this.def = FOODS[type];
    this.uid = UID++;
    this.pos = pos.clone(); this.pos.y = 0;
    this.mesh = makeItemMesh(type);
    this.mesh.rotation.y = Math.random() * 6;
    this.y = 3; this.vy = 0; this.landed = false;
    this.size = 1; this.sizeCur = 0.01;
    this.claimedBy = null; this.gone = false; this.age = 0;
    this.forActor = null; // the dinosaur the child gave this to (nobody else touches it until it has said yes or no)
    items.game.scene.add(this.mesh);
  }

  likedBy(actor) { return actor.spec.likes.includes(this.type); }
  claim(actor) { this.claimedBy = actor; }
  bite() { this.size *= 0.72; }

  consume() {
    this.gone = true;
    this.items.game.scene.remove(this.mesh);
    if (this.bird) { this.items.game.scene.remove(this.bird.g); this.bird = null; }
  }

  /**
   * Does anybody awake in this place eat it (ones just outside the fence too)? One asleep does not count: the meat by
   * a plant eater's mouth would otherwise stay in the way all through a meat eater's nap (#155 review). Food is never
   * scarce: when it wakes hungry, it asks, and he gives it a new piece.
   */
  wanted() { return this.items.game.actors.some((a) => !a.removed && !a.asleep && a.spec.likes.includes(this.type)); }

  /**
   * Food nobody here eats is taken away by a little bird (#155: a parent gave meat to the only dinosaur, a plant eater,
   * liked its "no", and then could not give food again: every touch picked the meat up again). It flies in, picks it up
   * and flies off with it; nobody has to do anything, and nothing is ever left lying in the way.
   */
  takeAway() {
    if (this.bird || this.gone) return;
    if (this.forActor) { this.tapped = true; return; } // (still in its "no": the bird comes once the "no" is over)
    const G = this.items.game, side = Math.random() < 0.5 ? -1 : 1;
    // it comes in from off the screen and leaves off it (never popping up or vanishing in view: #155 review)
    const off = (dx, y, dz) => { const p = new V3(); for (let k = 1; k < 6; k++) { p.set(this.pos.x + dx * k, y + k, this.pos.z + dz * k); const c = p.clone().project(G.camera); if (Math.abs(c.x) > 1.25 || Math.abs(c.y) > 1.25 || c.z > 1) break; } return p; };
    const from = off(side * 6, 3.5, -2.5), to = off(-side * 6, 4.5, -3.5);
    this.bird = { g: makeBird(), t: 0, from, to, side };
    this.claimedBy = { removed: false, food: this }; // (nobody else goes for it now, and a touch does not pick it up)
    this.forActor = null;
    G.scene.add(this.bird.g);
  }

  _fly(dt) {
    const B = this.bird, G = this.items.game, g = B.g, IN = 1.3, GRAB = 0.35, OUT = 1.6;
    B.t += dt;
    const flap = Math.sin(B.t * 26) * 0.9;
    g.userData.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * flap; });
    const at = this.pos.clone().setY(this.y + 0.12);
    if (B.t < IN) { // swoops down to it
      const k = B.t / IN, e = 1 - (1 - k) * (1 - k);
      g.position.lerpVectors(B.from, at, e); g.position.y += Math.sin(k * Math.PI) * 0.8;
    } else if (B.t < IN + GRAB) { // pecks it up
      g.position.copy(at); g.position.y += Math.abs(Math.sin((B.t - IN) * 18)) * 0.08;
      if (!B.got) { B.got = true; G.audio.sfx('tweet'); G.fx.puff(at, 3, 0xffffff, 0.35); }
    } else { // and flies off with it
      const k = Math.min(1, (B.t - IN - GRAB) / OUT), e = k * k, fade = Math.min(1, (1 - k) / 0.15); // (and should it still be in view at the end: it shrinks away)
      g.scale.setScalar(1.8 * fade);
      g.position.lerpVectors(at, B.to, e);
      this.mesh.position.copy(g.position).y -= 0.18;
      this.mesh.scale.setScalar(this.sizeCur * FOOD_SCALE * (1 - 0.4 * k) * fade);
      if (k >= 1) { this.consume(); return; }
    }
    const v = B.t < IN ? new V3().subVectors(at, B.from) : new V3().subVectors(B.to, at);
    g.rotation.y = Math.atan2(v.x, v.z);
  }

  update(dt) {
    this.age += dt;
    if (this.bird) { this._fly(dt); return; }
    if (!this.landed) {
      this.vy -= 14 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        if (this.vy < -2.5) this.vy *= -0.3; else { this.landed = true; this.vy = 0; }
        if (!this.plopped) { this.plopped = true; this.items.game.audio.sfx('plop'); this.items.game.fx.puff(this.pos.clone().setY(0.1), 4, 0xffffff, 0.5); }
      }
    }
    this.sizeCur += (this.size - this.sizeCur) * Math.min(1, dt * 12);
    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.scale.setScalar(this.sizeCur * FOOD_SCALE);
    if (this.claimedBy && (this.claimedBy.removed || (this.claimedBy.food !== this))) this.claimedBy = null;
    if (this.forActor && !this.claimedBy && (this.forActor.removed || this.age > 12)) this.forActor = null; // it never came: free for all
    if (this.waitT > 0) this.waitT -= dt; // somebody said "no thank you": the child gets a moment to pick it up and try another dinosaur
    // nobody here eats it: once one of them has said no (and a little after), or when it has lain a while, a bird takes it
    if (this.landed && !this.claimedBy && !this.contested && !this.forActor && !this.wanted()
      && (this.tapped || (this.refusedAt != null && this.items.game.time - this.refusedAt > 3) || this.age > 15)) { this.takeAway(); return; }
    // nobody wanted it: tidy up with a little puff after a while
    if (this.age > 40 && !this.claimedBy) { this.items.game.fx.puff(this.pos.clone().setY(0.2), 6); this.consume(); }
  }
}

class Ball {
  constructor(items, pos) {
    this.items = items; this.type = 'ball';
    this.radius = BALL_R;
    this.pos = pos.clone(); this.pos.y = 3.5;
    this.vel = new V3(rand(-0.5, 0.5), 0, rand(-0.5, 0.5)); // (lands about where it was put: the front, to be thrown)
    this.mesh = makeItemMesh('ball');
    this.mesh.scale.setScalar(this.radius);
    this.gone = false; this.age = 0; this.idle = 0;
    // fetch (#50): thrown = it flew from the child's flick and somebody should bring it back
    this.thrown = false; this.claimedBy = null; this.carrier = null; this.waitT = 0;
    this.puppet = null; // { by, fn }: a dinosaur playing with it holds it there (#68)
    items.game.scene.add(this.mesh);
  }

  /** Thrown by the child: it flies, bounces and rolls a long way, and a dinosaur fetches it. */
  throw(dx, dz, speed, up) {
    this.vel.set(dx * speed, up, dz * speed);
    this.thrown = true; this.claimedBy = null; this.carrier = null; this.puppet = null; this.idle = 0; this.waitT = 0; this.age = 0;
  }

  /** Brought back: it is put down at the child's feet and stays there a while, ready for the next throw. */
  drop(a) {
    this.carrier = null; this.thrown = false; this.claimedBy = null;
    this.pos.y = Math.max(this.pos.y, this.radius); // (where it was held: in the mouth, or in front of the nose)
    // a little push towards the child: towards the camera, not where it happens to face (it may still be turning round)
    const c = a.game.camera.position, dx = c.x - this.pos.x, dz = c.z - this.pos.z, l = Math.hypot(dx, dz) || 1;
    this.vel.set(dx / l * 1.2, 1.5, dz / l * 1.2);
    this.idle = 0; this.waitT = 15;
  }

  /**
   * The trampoline (#69): a ball that comes down on the mat bounces up again (boing!), one that
   * rolls into it bounces off the rim.
   */
  _tramp(t) {
    if (t.gone || !t.landed) return;
    let dx = this.pos.x - t.pos.x, dz = this.pos.z - t.pos.z, d = Math.hypot(dx, dz);
    const R = t.radius + this.radius * 0.5;
    if (d >= R) return;
    if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
    const nx = dx / d, nz = dz / d, top = t.top + this.radius;
    if (this.pos.y > top - 0.12 && d < t.radius) { // on the mat: up it goes again, and a little outwards, so it does not stay for ever
      if (this.pos.y < top) {
        this.pos.y = top;
        if (this.vel.y < 0) {
          this.vel.y = Math.max(3.2, -this.vel.y * 0.85);
          this.vel.x += nx * 0.7; this.vel.z += nz * 0.7;
          t.bounce(0.45); this.items.game.audio.sfx('boing', { gain: 0.6 });
        }
      }
      return;
    }
    if (this.pos.y > top) return; // flying over it
    this.pos.x = t.pos.x + nx * R; this.pos.z = t.pos.z + nz * R; // against the rim: bounce off
    const vn = this.vel.x * nx + this.vel.z * nz;
    if (vn < 0) { this.vel.x -= 1.6 * vn * nx; this.vel.z -= 1.6 * vn * nz; }
  }

  /**
   * Come to rest in the gap between the trampoline and the fence, where no dinosaur fits (review
   * of #68): it rolls on, round the trampoline, towards the middle of the park.
   */
  _gap(t) {
    if (t.gone || !t.landed || this.pos.y > this.radius + 0.02 || Math.hypot(this.vel.x, this.vel.z) > 0.25) return;
    const dx = this.pos.x - t.pos.x, dz = this.pos.z - t.pos.z, d = Math.hypot(dx, dz);
    if (d > t.radius + this.radius + 0.9 || d < 1e-3) return;
    const B = this.items.game.world.bounds, k = (p) => (p.x / B.rx) ** 2 + (p.z / B.rz) ** 2;
    if (k(this.pos) < k(t.pos)) return; // (on the open side of it: that is fine)
    let tx = -dz / d, tz = dx / d; // along the rim, the way that leads towards the middle
    if (tx * -this.pos.x + tz * -this.pos.z < 0) { tx = -tx; tz = -tz; }
    this.vel.x = tx * 1.6 - (this.pos.x / (Math.hypot(this.pos.x, this.pos.z) || 1)) * 0.6;
    this.vel.z = tz * 1.6 - (this.pos.z / (Math.hypot(this.pos.x, this.pos.z) || 1)) * 0.6;
  }

  /** Pushed along by this dinosaur's nose: on the ground just in front of its snout, rolling as it goes. */
  nose(a) {
    const m = a.mouthPos(_v), f = this.radius * 0.95;
    const x = m.x + Math.sin(a.heading) * f, z = m.z + Math.cos(a.heading) * f;
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 1e-4 && d < 1) this.mesh.rotateOnWorldAxis(_w.set(dz, 0, -dx).normalize(), d / this.radius);
    this.pos.set(x, this.radius, z);
    this.items.game.world.clamp(this.pos, this.radius); // (not through the fence: the snout may be past it for a moment)
    this.vel.set(0, 0, 0);
    this.mesh.position.copy(this.pos);
  }

  kick(dx, dz, speed, up) {
    this.vel.set(dx * speed, up, dz * speed);
    this.idle = 0;
  }

  update(dt) {
    const g = this.items.game, w = g.world;
    this.age += dt; this.waitT -= dt;
    const c = this.claimedBy;
    if (c && (c.removed || c.toy !== this || (c.state !== 'fetchball' && c.state !== 'ballplay'))) this.claimedBy = null;
    // played with (#68, dino/ballplay.js): on a nose, or nosed along the grass – the game says where it is
    const pp = this.puppet;
    if (pp && (pp.by.removed || pp.by.state !== 'ballplay' || this.claimedBy !== pp.by || pp.by.frozen)) this.puppet = null;
    else if (pp) { pp.fn(this); this.mesh.position.copy(this.pos); return; }
    if (this.carrier) {
      const a = this.carrier;
      if (a.removed || a.toy !== this || a.state !== 'carry') { this.carrier = null; this.vel.set(0, 0, 0); }
      else if (mouthsBall(a)) { // held in the mouth: in front of the open jaw, never shrunk to fit (#63)
        a.mouthPos(this.pos);
        this.pos.x += Math.sin(a.heading) * this.radius * 0.45; this.pos.z += Math.cos(a.heading) * this.radius * 0.45;
        this.pos.y = Math.max(this.radius, this.pos.y - this.radius * 0.35);
        this.mesh.position.copy(this.pos);
        return;
      } else { // too big for this mouth: it rolls along the ground in front of the nose (#63)
        this.nose(a);
        return;
      }
    }
    if (this.thrown && this.age > 25 && !this.claimedBy) this.thrown = false; // nobody came: just a ball again
    this.vel.y -= 13 * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < this.radius) {
      this.pos.y = this.radius;
      if (this.vel.y < -1.2) { this.vel.y *= -0.62; if (this.vel.y > 1.5) g.audio.sfx('bounce', { gain: Math.min(1, this.vel.y / 5) }); }
      else this.vel.y = 0;
      const f = Math.exp(-dt * (this.thrown ? THROWN_FRICTION : 1.4)); // a thrown ball rolls on a while (Game._throwSpeed counts on this)
      this.vel.x *= f; this.vel.z *= f;
    }
    for (const t of this.items.tramps) { this._tramp(t); this._gap(t); } // (it does not roll through the trampoline either: #69)
    // bounce off the edge of the play area
    const rx = w.bounds.rx - this.radius, rz = w.bounds.rz - this.radius;
    const k = (this.pos.x * this.pos.x) / (rx * rx) + (this.pos.z * this.pos.z) / (rz * rz);
    if (k > 1) {
      const n = new V3(this.pos.x / (rx * rx), 0, this.pos.z / (rz * rz)).normalize();
      const s = 1 / Math.sqrt(k);
      this.pos.x *= s; this.pos.z *= s;
      const vn = this.vel.x * n.x + this.vel.z * n.z;
      // (a thrown ball rolls out against the edge and stays there to be fetched; a kicked one bounces back into play)
      // (a ball just brought back and waiting for the child stays at the front too, or it bounces back into the park)
      const soft = this.thrown || this.waitT > 0, e = soft ? 1.2 : 1.7;
      if (vn > 0) { this.vel.x -= e * vn * n.x; this.vel.z -= e * vn * n.z; if (soft) { this.vel.x *= 0.6; this.vel.z *= 0.6; } }
    }
    // roll
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 0.02) {
      const axis = new V3(this.vel.z, 0, -this.vel.x).normalize();
      this.mesh.rotateOnWorldAxis(axis, (sp / this.radius) * dt);
    }
    this.idle = sp < 0.15 && this.pos.y <= this.radius + 0.01 && this.waitT <= 0 ? this.idle + dt : 0; // (not while it waits for the child after a fetch: then the dribblers may have it)
    this.mesh.position.copy(this.pos);
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

class Bubble {
  constructor(items, pos) {
    this.items = items; this.type = 'bubble';
    this.pos = pos.clone();
    this.vel = new V3(rand(-0.9, 0.9), rand(0.5, 1.1), rand(-0.6, 0.6));
    this.radius = rand(0.22, 0.4);
    this.floatY = rand(0.6, 1.5); // bubbles hang about at nose height, so they can be chased
    this.claimedBy = null; // the dinosaur that is after this one
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTexture('bubble'), transparent: true, depthWrite: false, fog: false }));
    this.sprite.material.color.setHSL(Math.random(), 0.55, 0.86); // soap-bubble shimmer, so they show against the trees
    this.sprite.renderOrder = 15;
    this.gone = false; this.age = 0; this.life = rand(14, 22); this.phase = Math.random() * 6;
    items.game.scene.add(this.sprite);
  }

  pop() {
    if (this.gone) return;
    this.gone = true;
    const g = this.items.game;
    g.scene.remove(this.sprite); this.sprite.material.dispose();
    g.audio.sfx('pop');
    g.fx.sparkle(this.pos, 5, 0.3);
  }

  update(dt) {
    const g = this.items.game;
    this.age += dt;
    this.vel.y += ((this.floatY - this.pos.y) * 0.9 + Math.sin(this.age * 1.7 + this.phase) * 0.25 - this.vel.y) * dt * 1.6;
    this.pos.x += (this.vel.x + Math.sin(this.age * 1.3 + this.phase) * 0.3) * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += (this.vel.z + Math.cos(this.age * 1.1 + this.phase) * 0.2) * dt;
    this.vel.x *= Math.exp(-dt * 0.5); this.vel.z *= Math.exp(-dt * 0.5);
    if (this.age > this.life) { this.pop(); return; }
    if (this.claimedBy && (this.claimedBy.removed || this.claimedBy.toy !== this)) this.claimedBy = null;
    g.world.clamp(this.pos, 0.5);
    const s = this.radius * 2 * Math.min(1, this.age * 5) * (1 + 0.05 * Math.sin(this.age * 6 + this.phase));
    this.sprite.position.copy(this.pos);
    this.sprite.scale.set(s, s, 1);
    // a dino's nose pops it
    for (const a of g.actors) {
      if (a.asleep || a.frozen) continue;
      const m = a.mouthPos(_v);
      if (m.distanceTo(this.pos) < this.radius + 0.35 * a.model.scale + 0.1) {
        this.pop();
        a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.08);
        if (!a.emote) a.play(Math.random() < 0.5 ? 'giggle' : 'hop');
        if (!g.wishes.did(a, 'play', 'bubbles')) a.reward('play', 1, 20);
        return;
      }
    }
  }
}

/**
 * A little pile that a dinosaur left behind some time after a meal (owner, December 2026:
 * "they can poop and they want him to clean it up – the family is fine with it").
 * Tap it: a shovel carries it to the flower row at the back of the park and a flower grows
 * there. Nobody taps it: after a while a dung beetle rolls it away. Nothing else happens.
 */
class Poop {
  constructor(items, pos) {
    this.items = items; this.type = 'poop';
    this.pos = pos.clone(); this.pos.y = 0;
    this.mesh = makeItemMesh('poop');
    this.mesh.scale.setScalar(0.01);
    this.mesh.rotation.y = Math.random() * 6;
    this.age = 0; this.t = 0; this.gone = false; this.phase = 'sit'; this.size = 0.62; this.pop = 0; this.whiffT = 1;
    items.game.scene.add(this.mesh);
  }

  /** The child tapped it: off it goes on the shovel. */
  scoop(to, flowerIndex) {
    if (this.phase === 'fly' || this.gone) return false;
    const g = this.items.game;
    this._dropBeetle();
    this.phase = 'fly'; this.t = 0; this.from = this.pos.clone(); this.to = to.clone(); this.flowerIndex = flowerIndex;
    this.shovel = makeItemMesh('shovel'); this.shovel.castShadow = false;
    g.scene.add(this.shovel);
    g.audio.sfx('whoosh');
    return true;
  }

  _dropBeetle() { if (this.beetle) { this.items.game.scene.remove(this.beetle); this.beetle = null; } }

  remove() {
    this.gone = true;
    const g = this.items.game;
    g.scene.remove(this.mesh);
    if (this.shovel) g.scene.remove(this.shovel);
    this._dropBeetle();
  }

  update(dt) {
    const g = this.items.game, K = g.careK ?? 1;
    this.age += dt; this.t += dt;
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    if (this.phase === 'sit') {
      this.whiffT -= dt;
      if (this.whiffT < 0) { this.whiffT = 2.6; g.fx.puff(this.pos.clone().setY(0.45), 2, 0xd8e08a, 0.22); } // a little whiff
      if (this.age > 150 / Math.min(K, 6)) { // nobody cleaned it up: the dung beetle comes
        this.phase = 'beetle'; this.t = 0;
        const d = Math.hypot(this.pos.x, this.pos.z);
        this.dir = d > 0.3 ? new V3(this.pos.x / d, 0, this.pos.z / d) : new V3(1, 0, 0);
        if (this.dir.z > 0.3) { this.dir.z = -0.2; this.dir.normalize(); } // not out through the child's side
        this.beetle = makeItemMesh('beetle');
        g.scene.add(this.beetle);
      }
    } else if (this.phase === 'beetle') {
      const sp = 0.55;
      this.pos.addScaledVector(this.dir, sp * dt);
      this.mesh.rotation.z -= dt * sp / 0.2 * (this.dir.x >= 0 ? 1 : -1);
      this.beetle.position.set(this.pos.x - this.dir.x * 0.34, Math.abs(Math.sin(this.t * 14)) * 0.02, this.pos.z - this.dir.z * 0.34);
      this.beetle.rotation.y = Math.atan2(-this.dir.z, this.dir.x);
      const b = g.world.bounds;
      if (Math.abs(this.pos.x) > b.rx * 1.3 || Math.abs(this.pos.z) > b.rz * 1.3 || this.t > 30) { g.fx.puff(this.pos.clone().setY(0.2), 4); this.remove(); return; }
    } else if (this.phase === 'fly') {
      const u = Math.min(1, this.t / 0.95), k = u * u * (3 - 2 * u);
      this.to.copy(this.items.flowerSpot(this.flowerIndex));
      this.pos.lerpVectors(this.from, this.to, k);
      const y = Math.sin(Math.PI * u) * 1.5 + 0.12;
      this.shovel.position.set(this.pos.x, y - 0.05, this.pos.z);
      this.shovel.rotation.z = 0.25 - u * 0.9; // tips it out at the end
      this.mesh.position.set(this.pos.x, y, this.pos.z);
      this.mesh.scale.setScalar(this.size * (1 - 0.5 * Math.max(0, u - 0.7) / 0.3));
      if (u >= 1) { // dug in: and look what grows
        const p = this.to.clone();
        g.fx.puff(p.clone().setY(0.15), 5, 0xb98a56, 0.5);
        g.fx.sparkle(p.clone().setY(0.4), 8, 0.4);
        g.audio.sfx('heal', { gain: 0.8 });
        this.items.growFlower();
        g.giveStar(p.clone().setY(0.5));
        this.remove();
      }
      return;
    }
    this.mesh.position.set(this.pos.x, this.phase === 'beetle' ? 0.16 : 0, this.pos.z);
    this.mesh.scale.setScalar(this.size * this.pop);
  }
}

/** A little trampoline: dinosaurs take turns to bounce on it. */
class Trampoline {
  constructor(items, pos) {
    this.items = items; this.type = 'trampoline';
    this.pos = pos.clone(); this.pos.y = 0;
    this.radius = 0.85; this.top = 0.28;
    this.mesh = makeItemMesh('trampoline');
    this.mesh.position.copy(this.pos);
    this.y = 4; this.vy = 0; this.landed = false;
    this.user = null; this.dip = 0; this.idle = 0; this.gone = false; this.pop = 0.01;
    items.game.scene.add(this.mesh);
  }

  /** A dinosaur landed on the mat. */
  bounce(strength = 1) { this.dip = Math.min(1, 0.6 * strength); this.idle = 0; }

  update(dt) {
    const g = this.items.game;
    if (!this.landed) {
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.landed = true; g.audio.sfx('boing'); g.fx.puff(this.pos.clone().setY(0.15), 5); this.dip = 0.5; }
    }
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    this.dip *= Math.exp(-dt * 7);
    if (this.user && (this.user.removed || this.user.toy !== this || !['tobounce', 'bounce'].includes(this.user.state))) this.user = null;
    this.idle = this.user ? 0 : this.idle + dt;
    const s = this.pop;
    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.scale.set(s * (1 + this.dip * 0.06), s * (1 - this.dip * 0.5), s * (1 + this.dip * 0.06));
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

/** A stick to fetch: a dinosaur runs for it, carries it back in its mouth and drops it at the front. */
class Stick {
  constructor(items, pos) {
    this.items = items; this.type = 'stick';
    this.radius = 0.35;
    this.pos = new V3(); this.vel = new V3();
    this.mesh = makeItemMesh('stick');
    this.mesh.rotation.order = 'YXZ';
    this.carrier = null; this.claimedBy = null; this.gone = false; this.idle = 0; this.spin = 0; this.flying = true;
    items.game.scene.add(this.mesh);
    this.throwTo(pos);
  }

  /** Fly in a high arc from the child's side of the park to a spot. */
  throwTo(p) {
    const w = this.items.game.world;
    const from = new V3(p.x * 0.3, 1.2, w.bounds.rz + 1.5);
    this.carrier = null; this.claimedBy = null; this.home = false;
    this.pos.copy(from);
    const T = 1.0;
    this.vel.set((p.x - from.x) / T, 13 * T * 0.5 - from.y / T, (p.z - from.z) / T);
    this.flying = true; this.idle = 0; this.spin = 9;
  }

  update(dt) {
    const g = this.items.game;
    if (this.carrier) {
      const a = this.carrier;
      if (a.removed || a.toy !== this || a.state !== 'carry') { this.carrier = null; this.flying = true; this.vel.set(0, 0, 0); }
      else { // held across the mouth
        a.mouthPos(this.pos);
        this.pos.y -= 0.03;
        this.mesh.position.copy(this.pos);
        this.mesh.rotation.set(0, a.heading, 0.12);
        this.mesh.scale.setScalar(Math.min(1.1, Math.max(0.5, a.model.scale * 1.15)));
        return;
      }
    }
    if (this.flying) {
      this.vel.y -= 13 * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.mesh.rotation.z += this.spin * dt;
      if (this.pos.y <= 0.02) {
        this.pos.y = 0.02;
        if (this.vel.y < -3) { this.vel.y *= -0.3; this.vel.x *= 0.5; this.vel.z *= 0.5; this.spin *= 0.4; g.audio.sfx('plop', { gain: 0.6 }); }
        else { this.flying = false; this.vel.set(0, 0, 0); this.mesh.rotation.z = 0; g.world.clamp(this.pos, 0.6); } // (lying still: with its landing speed kept it looked rolling for ever, so the toy cap never took it home: #184's port)
      }
    } else this.idle += dt;
    if (this.claimedBy && (this.claimedBy.removed || this.claimedBy.toy !== this)) this.claimedBy = null;
    this.mesh.position.copy(this.pos);
    this.mesh.scale.setScalar(1);
  }

  /** The carrier lets go: the stick plops down in front of it and waits to be thrown again. */
  drop(actor) {
    this.carrier = null; this.claimedBy = null; this.home = true;
    this.flying = true; this.spin = 3; this.idle = 0;
    this.vel.set(Math.sin(actor.heading) * 1.3, 1.6, Math.cos(actor.heading) * 1.3);
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

/**
 * The frisbee's flight (#107): it floats while it is fast (lift grows with its speed), sinks slowly, and slides a
 * little where it lands. One step of it, used by the frisbee and by Items.frisbeeSpeed (which works out how hard to
 * throw it for a distance, so the same flick sends it as far in every park).
 */
const FRIS = { drag: 0.3, lift: 2.4, g: 13, slide: 3.5, h: 0.04 };
function frisbeeStep(p, v, dt) {
  const sp = Math.hypot(v.x, v.z);
  if (p.y > FRIS.h + 0.006 || v.y > 0) {
    v.y -= (FRIS.g - Math.min(10, FRIS.lift * sp)) * dt;
    if (v.y < 0) v.y *= Math.exp(-dt * 2 * Math.min(1, sp / 4)); // (it sinks gently while it still glides)
    const f = Math.exp(-dt * FRIS.drag); v.x *= f; v.z *= f;
  } else { const f = Math.exp(-dt * FRIS.slide); v.x *= f; v.z *= f; v.y = 0; p.y = FRIS.h; }
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  if (p.y < FRIS.h) { p.y = FRIS.h; if (v.y < -2.5) v.y *= -0.25; else v.y = 0; }
}

/**
 * The frisbee (#107): flicked like the ball, it glides further and floats a little; a dinosaur runs after it, catches it
 * (with a jump, if it is still in the air) and brings it back to the front. It uses the ball's ways: thrown / claimedBy /
 * carrier / drop, Items.throwToy and the dinosaurs' fetchball and carry states (no ball games with it: dino/ballplay.js).
 */
class Frisbee {
  constructor(items, pos) {
    this.items = items; this.type = 'frisbee';
    this.radius = 0.27;
    this.pos = pos.clone(); this.pos.y = FRIS.h; this.vel = new V3();
    this.obj = new THREE.Group(); this.obj.rotation.order = 'YXZ';
    this.disc = makeItemMesh('frisbee'); this.obj.add(this.disc);
    this.gone = false; this.age = 0; this.idle = 0; this.spin = 0; this.flying = false;
    this.thrown = false; this.claimedBy = null; this.carrier = null; this.waitT = 0; this.puppet = null;
    items.game.scene.add(this.obj);
  }

  get mesh() { return this.obj; }

  throw(dx, dz, speed, up) {
    this.pos.y = Math.max(this.pos.y, 0.9); // (from the hand)
    this.vel.set(dx * speed, up, dz * speed);
    this.thrown = true; this.claimedBy = null; this.carrier = null; this.idle = 0; this.waitT = 0; this.age = 0; this.spin = 16;
  }

  /** Brought back: put down at the child's feet, ready for the next throw. */
  drop(a) {
    this.carrier = null; this.thrown = false; this.claimedBy = null;
    const c = a.game.camera.position, dx = c.x - this.pos.x, dz = c.z - this.pos.z, l = Math.hypot(dx, dz) || 1;
    this.vel.set(dx / l * 1.0, 1.2, dz / l * 1.0);
    this.idle = 0; this.waitT = 15; this.spin = 4;
  }

  update(dt) {
    const g = this.items.game, w = g.world;
    this.age += dt; this.waitT -= dt;
    const c = this.claimedBy;
    if (c && (c.removed || c.toy !== this || c.state !== 'fetchball')) this.claimedBy = null;
    if (this.carrier) {
      const a = this.carrier;
      if (a.removed || a.toy !== this || a.state !== 'carry') { this.carrier = null; this.vel.set(0, 0, 0); }
      else { // held by its rim, the disc standing up in front of the mouth
        const s = Math.min(1, Math.max(0.55, a.model.scale * 1.1));
        a.mouthPos(this.pos);
        this.pos.x += Math.sin(a.heading) * this.radius * 0.7 * s; this.pos.z += Math.cos(a.heading) * this.radius * 0.7 * s;
        this.pos.y = Math.max(this.radius * s, this.pos.y - 0.02);
        this.obj.position.copy(this.pos); this.obj.rotation.set(0, a.heading, Math.PI / 2); this.obj.scale.setScalar(s);
        return;
      }
    }
    if (this.thrown && this.age > 25 && !this.claimedBy) this.thrown = false; // nobody came: just a frisbee again
    frisbeeStep(this.pos, this.vel, dt);
    for (const t of this.items.tramps) { Ball.prototype._tramp.call(this, t); Ball.prototype._gap.call(this, t); } // (off the trampoline's mat and rim, like the ball)
    if (this.pos.y < FRIS.h) this.pos.y = FRIS.h;
    // the edge of the park, also in the air: it stays in to be fetched
    const rx = w.bounds.rx - this.radius, rz = w.bounds.rz - this.radius;
    const k = (this.pos.x * this.pos.x) / (rx * rx) + (this.pos.z * this.pos.z) / (rz * rz);
    if (k > 1) {
      const nx = this.pos.x / (rx * rx), nz = this.pos.z / (rz * rz), nl = Math.hypot(nx, nz) || 1, s = 1 / Math.sqrt(k);
      this.pos.x *= s; this.pos.z *= s;
      const vn = (this.vel.x * nx + this.vel.z * nz) / nl;
      if (vn > 0) { this.vel.x -= 1.2 * vn * nx / nl; this.vel.z -= 1.2 * vn * nz / nl; this.vel.x *= 0.5; this.vel.z *= 0.5; }
    }
    const sp = Math.hypot(this.vel.x, this.vel.z), air = this.pos.y > FRIS.h + 0.01;
    this.spin *= Math.exp(-dt * (air ? 0.2 : 3));
    this.disc.rotation.y += this.spin * dt;
    // a little wobble in the air, flat on the grass
    const tilt = air ? 0.12 * Math.sin(this.age * 5) : 0;
    this.obj.rotation.set(tilt, 0, air ? 0.1 * Math.cos(this.age * 4) : 0);
    this.obj.scale.setScalar(1);
    this.idle = sp < 0.15 && !air && this.waitT <= 0 ? this.idle + dt : 0;
    this.obj.position.copy(this.pos);
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.obj); }
}

/** A dinosaur in one of these states is playing with its `toy` (the toy cap leaves that one alone, #107). */
const PLAYING = ['play', 'fetch', 'fetchball', 'carry', 'tobounce', 'bounce', 'hopoff', 'ballplay', 'ballmate', 'tokite', 'kite', 'torope', 'rope', 'tosand', 'dig', 'sprinkle', 'tohoop', 'hoop', 'tobowl', 'bowl', 'topit', 'pit'];

/** Dinosaurs this close to the drum dance when it is played (#107). */
const DRUM_NEAR = 4.5;

/**
 * The drum (#107): it stands in the park. A tap on it, or a dinosaur that bumps it (or comes to play it now and then),
 * makes a beat: it boings, rings and notes go out, and the dinosaurs near it dance. Nothing to get right.
 */
class Drum {
  constructor(items, pos) {
    this.items = items; this.type = 'drum'; this.big = true;
    this.pos = pos.clone(); this.pos.y = 0;
    this.radius = 0.42;
    this.mesh = makeItemMesh('drum');
    this.y = 3.5; this.vy = 0; this.landed = false;
    this.idle = 0; this.hit = 0; this.beatT = 0; this.bumpT = 0; this.gone = false; this.pop = 0.01; this.visitor = null;
    this.ob = { pos: this.pos, radius: 0.45, drum: true }; // (walked round, like a present: Actor)
    items.game.scene.add(this.mesh);
  }

  update(dt) {
    const G = this.items.game;
    if (!this.landed) {
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.landed = true; G.fx.puff(this.pos.clone().setY(0.15), 5); G.obstacles?.push(this.ob);
        if (this.quiet) { this.quiet = false; this.hit = 0.6; G.audio.sfx('drumhit', { gain: 0.5 }); } else this.items.drumBeat(this); // (put down by him somewhere else: a soft boom, nobody dances, nothing is paid)
      }
    }
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    this.hit *= Math.exp(-dt * 9);
    this.beatT -= dt; this.bumpT -= dt;
    if (this.visitor && (this.visitor.removed || this.visitor.state !== 'walk')) this.visitor = null;
    this.idle = this.beatT > 0 || this.visitor ? 0 : this.idle + dt;
    // a dinosaur that runs into it plays it (once in a while: not a drum roll every time one passes)
    if (this.landed && this.bumpT <= 0 && G.mode === 'play') {
      for (const a of G.actors) {
        if (a.asleep || a.frozen || a.removed || !a.run || a.speed < 1) continue; // (running into it, not strolling past)
        if (a.distTo(this.pos) < this.radius + a.radius * 0.7 + 0.12) { this.bumpT = 12; this.items.drumBeat(this, a); break; }
      }
    }
    const s = this.pop, h = this.hit;
    this.mesh.position.set(this.pos.x, this.y + 0.06 * h, this.pos.z);
    this.mesh.scale.set(s * (1 + 0.1 * h), s * (1 - 0.16 * h), s * (1 + 0.1 * h));
  }

  remove() {
    this.gone = true;
    const G = this.items.game;
    G.scene.remove(this.mesh);
    if (G.obstacles) { const i = G.obstacles.indexOf(this.ob); if (i >= 0) G.obstacles.splice(i, 1); }
  }
}

/**
 * The kite (#107). He brings it (it floats down onto the grass) or taps it where it lies, and a free dinosaur picks the
 * spool up in its mouth and runs a loop with the kite flying high behind it on a curved string, its tail of bows
 * fluttering; then it puts it down and the kite glides back onto the grass. Its phases: 'drop' (floating down from the
 * sky), 'lie', 'fly' (a `carrier` runs with it), 'down' (gliding down after a flight). The runner is let go of the moment
 * anything else has it (a stroke, a close-up, the whistle, the night …): `update` checks every frame. Nothing is saved.
 * Everything is drawn in one group at the sail (`obj`, no turn or scale: the toy cap's Hop copies it): the sail, the tail
 * (a little chain that trails in the wind), its bows, the string (a curve) and the spool.
 */
const _kp = new V3();
const KITE_STR = 16, KITE_TAIL = 10, KITE_SEG = 0.22, KITE_SPOOL = 1.2;
const kiteLine = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
const kiteTailMat = new THREE.MeshStandardMaterial({ color: 0xff8ab0, roughness: 0.8, metalness: 0 });
const KCYL = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
const _kq = new THREE.Quaternion(), _kr = new THREE.Quaternion(), _km = new THREE.Matrix4(), _kM = new THREE.Matrix4(), _kv = new V3(), _kw = new V3(), _kx = new V3(), _UP = new V3(0, 1, 0), _Z = new V3(0, 0, 1);
class Kite {
  constructor(items, pos) {
    this.items = items; this.type = 'kite'; this.radius = 0.6;
    this.pos = pos.clone().setY(0); // where it lies (the sail's middle, on the grass)
    this.dir = new V3(0, 0, 1); // on the grass: from the sail to the spool
    this.k = new V3(pos.x, 3.4, pos.z); // the sail, in the air or on the grass
    this.s = new V3(pos.x, 3.4, pos.z + 0.4); // the spool
    this.q = new THREE.Quaternion(); // the sail's turn
    this.phase = 'drop'; this.t = 0; this.age = 0; this.idle = 0; this.gone = false; this.wob = 0; this.trick = 0;
    this.carrier = null; this.claimedBy = null; this.byChild = false; this.fan = null; this.wantRun = false;
    this.from = { k: this.k.clone(), s: this.s.clone(), q: new THREE.Quaternion() };
    this.obj = new THREE.Group();
    this.sail = makeItemMesh('kiteSail'); this.obj.add(this.sail);
    this.spool = makeItemMesh('kiteSpool'); this.obj.add(this.spool);
    this.line = new THREE.InstancedMesh(KCYL, kiteLine, KITE_STR); this.line.frustumCulled = false; this.obj.add(this.line);
    this.tailLine = new THREE.InstancedMesh(KCYL, kiteTailMat, KITE_TAIL); this.tailLine.frustumCulled = false; this.obj.add(this.tailLine);
    this.bows = [3, 6, 9].map((i, k) => { const m = makeItemMesh('kiteBow' + k); m.castShadow = false; m.userData.i = i; this.obj.add(m); return m; });
    this.tail = []; for (let i = 0; i <= KITE_TAIL; i++) this.tail.push(new V3(pos.x, 3.4 - KITE.down - i * KITE_SEG, pos.z));
    this._lay();
    this.q.copy(this.groundQ).premultiply(_kq.setFromAxisAngle(new V3(1, 0, 0), -1.2)); // (it comes down standing up, and lies down as it lands)
    this.from.q.copy(this.q);
    items.game.scene.add(this.obj);
  }

  get mesh() { return this.obj; }
  get landed() { return this.phase !== 'drop'; }
  get flying() { return this.phase === 'fly' || this.phase === 'down'; }

  /** Where it lies: the spool KITE_SPOOL in front of the sail (along `dir`), both inside the park; and the sail's turn there. */
  _lay() {
    const W = this.items.game.world;
    W.clamp(this.pos, 0.8);
    this.spoolAt = W.clamp(this.pos.clone().addScaledVector(this.dir, KITE_SPOOL), 0.5).setY(0.06);
    this.dir.subVectors(this.spoolAt, this.pos).setY(0);
    if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 0, 1);
    this.dir.normalize();
    this.groundQ = new THREE.Quaternion().setFromRotationMatrix(_km.lookAt(_kv.copy(this.pos).add(_UP), this.pos, _kw.copy(this.dir).negate())); // flat, face up, nose away from the spool
  }

  /** Down onto the grass at p (a toss from the pocket, or put somewhere else): it floats down from above. */
  drop(p) {
    this.pos.copy(p).setY(0);
    this.dir.set(0, 0, 1);
    this._lay();
    this.k.set(p.x + 0.3, 3.4, p.z - 0.2); this.s.set(p.x, 3.0, p.z + 0.4);
    this.from.k.copy(this.k); this.from.s.copy(this.s);
    this.q.copy(this.groundQ).premultiply(_kq.setFromAxisAngle(new V3(1, 0, 0), -1.2)); this.from.q.copy(this.q);
    this.phase = 'drop'; this.t = 0; this.idle = 0;
  }

  /** The flight is over (or the runner was taken away): the kite glides down behind where it was, the spool drops. */
  land() {
    const a = this.carrier, W = this.items.game.world;
    this.carrier = null;
    const sp = a && !a.removed ? new V3(a.pos.x + Math.sin(a.heading) * a.reach * 0.6, 0, a.pos.z + Math.cos(a.heading) * a.reach * 0.6) : this.s.clone().setY(0);
    W.clamp(sp, 0.5);
    const back = _kv.set(this.k.x - sp.x, 0, this.k.z - sp.z);
    if (back.lengthSq() < 1e-4) back.set(0, 0, -1);
    back.normalize();
    this.pos.copy(sp).addScaledVector(back, KITE_SPOOL);
    this.dir.copy(back).negate();
    this._lay();
    this.from.k.copy(this.k); this.from.s.copy(this.s); this.from.q.copy(this.q);
    this.phase = 'down'; this.t = 0; this.idle = 0;
    this.items.kiteT = Math.max(this.items.kiteT ?? 0, this.items.game.time + rand(30, 60)); // (nobody takes it for a run by itself straight away)
    this.items.game.audio.sfx('flutter', { gain: 0.6 });
  }

  /** Let go of the runner (whatever it is doing now) and come down. */
  letGo() {
    const a = this.carrier;
    if (a && a.toy === this) { a.toy = null; if (a.state === 'kite') { a.stop(); a.setState('idle'); a.idleFor = 1; } }
    this.land();
  }

  update(dt) {
    const G = this.items.game;
    this.age += dt; this.t += dt;
    this.wob = Math.max(0, this.wob - dt * 2); this.trick = Math.max(0, this.trick - dt * 1.4);
    // let go the moment anything else has the runner, or the one on its way to it (a stroke, a close-up, the whistle, night …)
    const a = this.carrier, c = this.claimedBy;
    if (a && (a.removed || a.frozen || a.asleep || a.state !== 'kite' || a.toy !== this || a.script || a.data.ouch || a.growing || G.mode !== 'play' || G.night)) this.letGo();
    if (c && (c.removed || c.frozen || c.asleep || c.state !== 'tokite' || c.toy !== this || c.script || G.mode !== 'play' || this.phase !== 'lie')) {
      this.claimedBy = null; // (his bring or tap still counts for the next run: byChild stays, for a while)
      if (c.toy === this) { c.toy = null; if (c.state === 'tokite') { c.stop(); c.setState('idle'); c.idleFor = 0.5; } }
    }
    const k = this.k, s = this.s;
    let sag = 0, wind = 0; // how much the string hangs; how much the tail streams in the wind
    if (this.phase === 'fly' && this.carrier) {
      const r = this.carrier, up = Math.min(1, this.t / 1.6), e = up * up * (3 - 2 * up);
      r.mouthPos(s);
      const B = G.world.bounds, fx = Math.sin(r.heading), fz = Math.cos(r.heading), sw = Math.sin(this.age * 1.3) * 0.3;
      let L = Math.min(4.2, Math.max(2.6, B.rz)) * (0.35 + 0.65 * e), el = 0.3 + 0.75 * e;
      for (let i = 0; i < 5; i++) { // high, but never off the top of the screen (a sideways phone sees less sky): lower it till it shows
        _kv.set(s.x - fx * L * Math.cos(el) + fz * sw, s.y + L * Math.sin(el) + Math.sin(this.age * 2.3) * 0.12, s.z - fz * L * Math.cos(el) - fx * sw);
        if (_kp.copy(_kv).setY(_kv.y + KITE.up).project(G.camera).y < 0.86) break;
        el *= 0.8; L *= 0.92;
      }
      k.lerp(_kv, Math.min(1, dt * 2.4));
      _km.lookAt(s, k, _UP); _kq.setFromRotationMatrix(_km); // the sail faces the string, nose up …
      _kq.multiply(_kr.setFromAxisAngle(_Z, 0.2 * Math.sin(this.age * 2.1) + this.trick * Math.PI * 2)); // … and rocks a little (a whole roll for a trick)
      this.q.slerp(_kq, Math.min(1, dt * 6));
      sag = 0.14; wind = 1;
      this.idle = 0;
    } else if (this.phase === 'drop' || this.phase === 'down') { // floating down onto the grass, rocking like a leaf
      const T = this.phase === 'drop' ? 1.6 : 1.8, u = Math.min(1, this.t / T), e = 1 - (1 - u) * (1 - u);
      const sx = Math.sin(this.t * 4) * 0.25 * (1 - u);
      k.lerpVectors(this.from.k, _kv.copy(this.pos).setY(0.04), e); k.x += sx * this.dir.z; k.z -= sx * this.dir.x;
      s.lerpVectors(this.from.s, this.spoolAt, Math.min(1, this.t / (this.phase === 'drop' ? 1.3 : 0.45)));
      this.q.slerpQuaternions(this.from.q, this.groundQ, e);
      sag = 0.14 * (1 - u); wind = 1 - u;
      this.idle = 0;
      if (u >= 1) {
        this.phase = 'lie'; this.t = 0;
        G.audio.sfx('flutter', { gain: 0.5 }); G.fx.puff(_kv.copy(this.pos).setY(0.1), 3, 0xffffff, 0.5);
        if (this.wantRun) { this.wantRun = false; this.items._kiteRun(this, this.fan); } // (he tapped it on the way down: off again, #110 review)
      }
    } else { // lying on the grass
      k.copy(this.pos).setY(0.04 + this.wob * 0.25 * Math.abs(Math.sin(this.age * 14)));
      s.copy(this.spoolAt);
      this.q.copy(this.groundQ);
      this.idle = this.claimedBy ? 0 : this.idle + dt;
    }
    this._draw(sag, wind, dt);
  }

  /** Put the sail, the string, the spool and the tail where they are now (all relative to the sail: `obj` stands there). */
  _draw(sag, wind, dt) {
    const k = this.k, s = this.s, o = this.obj;
    o.position.copy(k);
    this.sail.quaternion.copy(this.q);
    // the string: a curve from the spool to the middle of the sail, hanging a little (lying: a gentle bend in the grass)
    const d = k.distanceTo(s), mid = _kx.addVectors(k, s).multiplyScalar(0.5);
    if (sag > 0) mid.y -= sag * d; else { mid.x += this.dir.z * 0.12; mid.z -= this.dir.x * 0.12; }
    let px = s.x, py = s.y, pz = s.z;
    for (let i = 1; i <= KITE_STR; i++) {
      const u = i / KITE_STR, a0 = (1 - u) * (1 - u), a1 = 2 * u * (1 - u), a2 = u * u;
      const x = a0 * s.x + a1 * mid.x + a2 * k.x, y = Math.max(0.02, a0 * s.y + a1 * mid.y + a2 * k.y), z = a0 * s.z + a1 * mid.z + a2 * k.z;
      this.line.setMatrixAt(i - 1, segM(_kv.set(px - k.x, py - k.y, pz - k.z), _kw.set(x - k.x, y - k.y, z - k.z), 0.02, _kM));
      px = x; py = y; pz = z;
    }
    this.line.instanceMatrix.needsUpdate = true;
    // the spool: across the mouth (crosswise to the runner), or lying in the grass across the string
    this.spool.position.subVectors(s, k);
    const h = this.carrier ? this.carrier.heading : Math.atan2(this.dir.x, this.dir.z);
    this.spool.rotation.set(0, h, 0);
    // the tail: a chain from the bottom tip of the sail; in the wind it streams away from the string and flutters
    const T = this.tail;
    T[0].set(0, -KITE.down, 0).applyQuaternion(this.q).add(k);
    const down = _kv.set(k.x - s.x, 0, k.z - s.z);
    if (down.lengthSq() < 1e-4) down.copy(this.dir).negate(); else down.normalize();
    const side = _kw.set(down.z, 0, -down.x);
    for (let i = 1; i <= KITE_TAIL; i++) {
      const f = Math.sin(this.age * 9 - i * 0.9) * 0.4 * wind * (i / KITE_TAIL);
      let tx, ty, tz;
      if (wind > 0.01) { tx = down.x * 0.7 * wind + side.x * f; ty = -1 + 0.55 * wind; tz = down.z * 0.7 * wind + side.z * f; } // (in the air)
      else { tx = this.dir.x + side.x * 0.45 * Math.sin(i * 0.7); ty = 0; tz = this.dir.z + side.z * 0.45 * Math.sin(i * 0.7); } // (on the grass: a wavy line towards the spool's side)
      const n = Math.hypot(tx, ty, tz) || 1, P = T[i], Q = T[i - 1];
      _kx.set(Q.x + (tx / n) * KITE_SEG, Q.y + (ty / n) * KITE_SEG, Q.z + (tz / n) * KITE_SEG);
      P.lerp(_kx, Math.min(1, dt * 12));
      P.sub(Q).setLength(KITE_SEG).add(Q); // (a string does not stretch)
      if (P.y < 0.03) P.y = 0.03;
    }
    for (let i = 1; i <= KITE_TAIL; i++) this.tailLine.setMatrixAt(i - 1, segM(_kv.subVectors(T[i - 1], k), _kw.subVectors(T[i], k), 0.018, _kM));
    this.tailLine.instanceMatrix.needsUpdate = true;
    for (const m of this.bows) { // tied across the tail, fluttering
      const i = m.userData.i, A = T[i - 1], B = T[i];
      const along = _kv.subVectors(A, B).normalize(), across = _kw.crossVectors(along, _UP);
      if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
      across.normalize();
      _km.makeBasis(across, along, _kx.crossVectors(across, along));
      m.quaternion.setFromRotationMatrix(_km);
      m.rotateY(Math.sin(this.age * 7 + i) * 0.5 * Math.max(0.2, wind));
      m.position.subVectors(B, k);
    }
  }

  remove() {
    this.gone = true;
    const a = this.carrier, c = this.claimedBy;
    for (const x of [a, c]) if (x && x.toy === this) { x.toy = null; if (x.state === 'kite' || x.state === 'tokite') { x.stop(); x.setState('idle'); x.idleFor = 1; } }
    this.carrier = this.claimedBy = null;
    this.items.game.scene.remove(this.obj);
  }
}

/**
 * The tug rope (#107, #21 slice 2): a thick, bright, braided rope with a big knot at each end and a red knot with a bow in
 * the middle. It drops into the park and lies across the picture. Two dinosaurs of about the same size take an end each
 * in their mouths and play tug of war (dino/together.js: the game holds it, `user`); one alone shakes it like a puppy
 * (`solo`, Items.ropeStep). Its ends follow the mouths that hold them (`hold`), and whatever lets go, it falls onto the
 * grass where it is, inside the park and clear of things that stand there. Phases: 'drop' (falling in), 'lie', 'held'
 * (one end or both in a mouth), 'fall' (let go: the ends drop onto the grass). Nothing is saved.
 */
export const ROPE_LEN = 1.6;
const ROPE_SEG = 16, ROPE_R = 0.065, ROPE_Y = 0.065;
const _rp = [], _rv = new V3(), _rw = new V3(), _rM = new THREE.Matrix4();
for (let i = 0; i <= ROPE_SEG; i++) _rp.push(new V3());
class Rope {
  constructor(items, pos) {
    this.items = items; this.type = 'tugrope'; this.radius = 0.8;
    this.pos = pos.clone().setY(0); // the middle, where it lies
    this.dir = new V3(1, 0, 0); // along it, lying (across the picture: both players are seen side by side)
    this.lie = [new V3(), new V3()]; // where its ends lie on the grass
    this.E = [new V3(), new V3()]; // where its ends are now
    this.src = [new V3(), new V3()]; // where an end is held (a mouth), or was when it was let go
    this.hold = [null, null]; this.holdK = [0, 0]; // who has each end in its mouth; 0 on the grass … 1 in the mouth
    this.user = null; this.solo = null; this.claimedBy = null; // a game of tug of war; one shaking it; one on its way to it
    this.jig = 0; // how much the middle knot wobbles (the game sets it)
    this.phase = 'drop'; this.t = 0; this.age = 0; this.idle = 0; this.wob = 0; this.gone = false; this.y = 3.2; this.vy = 0; this.lookT = 1;
    this.byChild = false; this.byAt = -1e9; this.wantPlay = false;
    this.obj = new THREE.Group();
    this.segs = new THREE.InstancedMesh(build('ropeSeg', BUILDERS.ropeSeg), mat, ROPE_SEG);
    this.segs.castShadow = true; this.segs.frustumCulled = false;
    this.knots = [makeItemMesh('ropeKnot'), makeItemMesh('ropeKnot')];
    this.mid = makeItemMesh('ropeMid');
    this.obj.add(this.segs, ...this.knots, this.mid);
    this._lay();
    for (let i = 0; i < 2; i++) this.E[i].copy(this.lie[i]).setY(this.y);
    items.game.scene.add(this.obj);
  }

  get mesh() { return this.obj; }
  get landed() { return this.phase !== 'drop'; }
  get flying() { return this.phase === 'drop' || this.phase === 'fall'; }
  /** The middle knot, where it is now (the tug's middle, a tap on it joins). */
  get midPos() { return this.obj.position; }

  /** Lie along `dir` round `pos`: both ends inside the park, and the middle between them. */
  _lay() {
    const W = this.items.game.world;
    W.clamp(this.pos, 0.9);
    for (let i = 0; i < 2; i++) W.clamp(this.lie[i].copy(this.pos).addScaledVector(this.dir, (i ? 0.5 : -0.5) * ROPE_LEN), 0.35).setY(ROPE_Y);
    this.pos.copy(this.lie[0]).add(this.lie[1]).multiplyScalar(0.5).setY(0);
    this.dir.subVectors(this.lie[1], this.lie[0]).setY(0);
    if (this.dir.lengthSq() < 1e-4) this.dir.set(1, 0, 0);
    this.dir.normalize();
  }

  /** Into the park at p: it falls in from above (a toss from the pocket, or put somewhere else), or hops aside (low). */
  drop(p, from = 3.2, dir = null) {
    this.letGo(false);
    this.pos.copy(p).setY(0);
    if (dir) this.dir.copy(dir).setY(0).normalize(); else this.dir.set(1, 0, 0);
    this._lay();
    this.phase = 'drop'; this.y = from; this.vy = from < 1 ? 2.5 : 0; this.t = 0; this.idle = 0;
    for (let i = 0; i < 2; i++) { this.holdK[i] = 0; this.E[i].copy(this.lie[i]).setY(ROPE_Y + this.y); }
  }

  /** Everybody lets go: it falls onto the grass where it is, along the line between its ends (inside, clear of things). */
  letGo(fall = true) {
    const was = this.hold[0] || this.hold[1];
    this.hold[0] = this.hold[1] = null; this.user = null;
    this._soloOff();
    if (!fall || this.phase === 'drop') return;
    if (!was && this.phase === 'lie') return;
    for (let i = 0; i < 2; i++) this.src[i].copy(this.E[i]);
    this.pos.copy(this.E[0]).add(this.E[1]).multiplyScalar(0.5).setY(0);
    this.dir.subVectors(this.E[1], this.E[0]).setY(0);
    if (this.dir.lengthSq() < 1e-4) this.dir.set(1, 0, 0);
    this.dir.normalize();
    this.items.clearSpot(this.pos, 0.7, 0.9);
    this._lay();
    this.phase = 'fall'; this.t = 0;
  }

  /** The one shaking it (or on its way to it) is done or was taken away: it is free again. */
  _soloOff() {
    for (const a of [this.solo, this.claimedBy]) {
      if (a && a.toy === this) { a.toy = null; if ((a.state === 'rope' || a.state === 'torope') && !a.removed) { a.stop(); a.setState('idle'); a.idleFor = 1; } }
    }
    if (this.solo) { const i = this.hold.indexOf(this.solo); if (i >= 0) this.hold[i] = null; }
    this.solo = this.claimedBy = null;
  }

  update(dt) {
    const G = this.items.game;
    this.age += dt; this.t += dt; this.wob = Math.max(0, this.wob - dt * 2);
    // let go the moment the game is over, or anything else has the one shaking it (a stroke, a close-up, the whistle, night …)
    if (this.user && (this.user.done || this.user.rope !== this)) this.letGo();
    const s = this.solo, c = this.claimedBy;
    if (s && (s.removed || s.frozen || s.asleep || s.state !== 'rope' || s.toy !== this || s.script || s.growing || s.data.ouch || G.mode !== 'play' || G.night)) this.letGo();
    if (c && (c.removed || c.frozen || c.asleep || c.state !== 'torope' || c.toy !== this || c.script || G.mode !== 'play' || G.night || this.phase !== 'lie')) {
      this.claimedBy = null;
      if (c.toy === this) { c.toy = null; if (c.state === 'torope') { c.stop(); c.setState('idle'); c.idleFor = 0.5; } }
    }
    if (this.phase === 'drop') { // falling in, wriggling a little, and a bounce
      this.vy -= 14 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        if (this.vy < -3) { this.vy *= -0.25; G.audio.sfx('plop', { gain: 0.6 }); G.fx.puff(_rv.copy(this.pos).setY(0.1), 4, 0xe9dfc4, 0.5); }
        else { this.vy = 0; this.phase = 'lie'; this.t = 0; if (this.wantPlay) { this.wantPlay = false; this.items._ropeCall(this); } }
      }
      const w = Math.min(1, this.y) * Math.sin(this.age * 9) * 0.25;
      for (let i = 0; i < 2; i++) this.E[i].copy(this.lie[i]).setY(ROPE_Y + this.y + (i ? w : -w));
    } else {
      // each end: in a mouth (it follows it), or on the grass (an end let go drops there)
      let held = false;
      for (let i = 0; i < 2; i++) {
        const a = this.hold[i];
        if (a && !a.removed) { a.mouthPos(this.src[i]); this.src[i].y -= 0.02; held = true; }
        this.holdK[i] = a ? Math.min(1, this.holdK[i] + dt * 5) : Math.max(0, this.holdK[i] - dt * 4);
        const k = this.holdK[i], e = k * k * (3 - 2 * k);
        this.E[i].lerpVectors(this.lie[i], this.src[i], e);
      }
      if (held) this.phase = 'held';
      else if (this.phase === 'held') this.phase = 'fall';
      if (this.phase === 'fall' && this.holdK[0] + this.holdK[1] <= 0) {
        this.phase = 'lie'; this.t = 0;
        G.audio.sfx('plop', { gain: 0.5 }); G.fx.puff(_rv.copy(this.pos).setY(0.1), 3, 0xe9dfc4, 0.45);
      }
      // he brought it and a pair was not free yet: ask again now and then, and after 3 s one comes alone (Items._ropeCall)
      if (this.tugWait > 0) {
        if (this.phase !== 'lie' || this.user || this.solo || this.claimedBy) this.tugWait = 0;
        else if ((this.tugAsk -= dt) < 0) { this.tugWait -= 0.3 - this.tugAsk; this.tugAsk = 0.3; if (!G.together?.childTug?.(this, this.fan)) { if (this.tugWait <= 0) this.items._ropeCall(this, false); } else { this.tugWait = 0; this.fan = null; } }
      }
      // something put down on top of it (a decoration, the trampoline): it hops aside, never stuck under it
      if (this.phase === 'lie' && !this.claimedBy && !this.user && !this.hold[0] && !this.hold[1] && (this.lookT -= dt) < 0) { // (never while a game holds it: hopping aside lets go of it)
        this.lookT = 1;
        if (this._under()) {
          const q = this.items.clearSpot(this.pos.clone(), 0.8, 0.9);
          if (!this._under(q)) { this.drop(q, 0.01); G.audio.sfx('pop', { gain: 0.4 }); } else this.lookT = 4; // (nowhere better in a full park: it stays)
        }
      }
    }
    this.idle = this.phase === 'lie' && !this.claimedBy ? this.idle + dt : 0;
    this.jig = Math.max(0, this.jig - dt * 3);
    this._draw();
  }

  /** The rope from end to end: a curve that hangs a little between two mouths and lies in a gentle bend on the grass. */
  _draw() {
    const [A, B] = this.E, k = Math.max(this.holdK[0], this.holdK[1], this.phase === 'drop' ? 1 : 0);
    const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l;
    // the control point: halfway, lower while it hangs, bent sideways while it lies; the middle wobbles in a tug and when tapped
    const j = this.jig + this.wob, bend = 0.14 * (1 - k) + Math.sin(this.age * 9) * 0.05 * j, sag = 0.1 * k * (1 + 0.4 * Math.sin(this.age * 6)) + Math.sin(this.age * 13) * 0.05 * j;
    const mx = (A.x + B.x) / 2 + sx * 2 * bend, my = (A.y + B.y) / 2 - 2 * sag + this.wob * 0.25 * Math.abs(Math.sin(this.age * 14)), mz = (A.z + B.z) / 2 + sz * 2 * bend;
    for (let i = 0; i <= ROPE_SEG; i++) {
      const u = i / ROPE_SEG, a0 = (1 - u) * (1 - u), a1 = 2 * u * (1 - u), a2 = u * u;
      _rp[i].set(a0 * A.x + a1 * mx + a2 * B.x, Math.max(ROPE_Y, a0 * A.y + a1 * my + a2 * B.y), a0 * A.z + a1 * mz + a2 * B.z);
    }
    const o = this.obj.position.copy(_rp[ROPE_SEG / 2]);
    for (let i = 1; i <= ROPE_SEG; i++) this.segs.setMatrixAt(i - 1, segM(_rv.subVectors(_rp[i - 1], o), _rw.subVectors(_rp[i], o), ROPE_R, _rM));
    this.segs.instanceMatrix.needsUpdate = true;
    this.knots[0].position.subVectors(A, o); this.knots[1].position.subVectors(B, o);
    this.knots[0].rotation.y = 0.4; this.knots[1].rotation.y = 2.2;
    this.mid.position.set(0, 0.02, 0);
    this.mid.rotation.set(0, Math.atan2(-dz, dx), 0.15 * Math.sin(this.age * 11) * Math.min(1, j));
  }

  /** Does something that stands in the park (a decoration, the trampoline, a present, the drum) lie on it (centred on c)? */
  _under(c = this.pos) {
    const dx = c.x - this.pos.x, dz = c.z - this.pos.z;
    for (const o of this.items._solids()) for (const p of [this.pos, ...this.lie]) if (Math.hypot(p.x + dx - o.pos.x, p.z + dz - o.pos.z) < o.radius + 0.12) return true;
    return false;
  }

  remove() {
    this.gone = true;
    this.hold[0] = this.hold[1] = null; this.user = null;
    this._soloOff();
    this.items.game.scene.remove(this.obj);
    this.segs.dispose(); // (its own instance matrix on the GPU; the geometry is shared)
  }
}

/**
 * The big bouncy ball: a beach ball as big as a baby (BIGBALL_R). Light and bouncy: it floats down, bounces high, rolls
 * slowly, and is far too big for any mouth (nobody carries it: no `carrier`, no fetch). He flicks it like the ball (a tap
 * is a short push); two free dinosaurs pass it to and fro (together.js, GAMES.pass), one alone plays with it (ballplay.js).
 * It bounces off the fence, off things that stand in the park (Items._solids), on and off the trampoline, and off any
 * dinosaur that walks into it (except the ones playing with it: they steer it).
 */
export const BIGBALL_R = 0.55;
const BIG = { g: 9, bounce: 0.72, drag: 0.35, roll: 1.15 };
/** One step of its flight and roll (also used to work out how hard a flick must be: Items.bigSpeed). Returns the impact speed of a bounce (0: none). */
function bigStep(p, v, dt, R = BIGBALL_R) {
  v.y -= BIG.g * dt;
  p.addScaledVector(v, dt);
  const k = Math.exp(-dt * BIG.drag); v.x *= k; v.z *= k;
  let hit = 0;
  if (p.y < R) {
    p.y = R;
    if (v.y < -0.9) { hit = -v.y; v.y *= -BIG.bounce; } else v.y = 0;
  }
  if (p.y <= R + 1e-3 && v.y === 0) { const f = Math.exp(-dt * BIG.roll); v.x *= f; v.z *= f; }
  return hit;
}
class BigBall extends Ball {
  constructor(items, pos) {
    super(items, pos);
    items.game.scene.remove(this.mesh);
    this.type = 'bigball'; this.radius = BIGBALL_R;
    this.mesh = makeItemMesh('bigball');
    this.mesh.scale.setScalar(this.radius);
    this.vel.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3));
    this.landed = false; this.user = null; // (a game of pass: together.js)
    this.byChild = false; this.byAt = -1e9; this.paidAt = -1e9; this.wantPlay = null; this.flicks = 0;
    items.game.scene.add(this.mesh);
  }

  /** A kick from a dinosaur's own game (ballplay.js): a light ball goes a little less far than the small one, and higher. */
  kick(dx, dz, speed, up) { this.vel.set(dx * speed * 0.7, up * 0.8, dz * speed * 0.7); this.idle = 0; }

  /** Sent exactly this way (a pass, his flick). */
  roll(dx, dz, speed, up) { this.vel.set(dx * speed, up, dz * speed); this.idle = 0; this.puppet = null; }

  /** Is it lying (nearly) still on the grass? */
  get still() { return this.pos.y <= this.radius + 0.02 && Math.hypot(this.vel.x, this.vel.z) < 0.35; }

  update(dt) {
    const G = this.items.game, w = G.world, R = this.radius;
    this.age += dt;
    const c = this.claimedBy;
    if (c && (c.removed || c.toy !== this || c.state !== 'ballplay')) this.claimedBy = null;
    if (this.user && (this.user.done || this.user.ball !== this)) this.user = null;
    const pp = this.puppet;
    if (pp && (pp.by.removed || pp.by.state !== 'ballplay' || this.claimedBy !== pp.by || pp.by.frozen)) this.puppet = null;
    else if (pp) { pp.fn(this); this.pos.y = Math.max(this.pos.y, R); this.mesh.position.copy(this.pos); return; }
    const hit = bigStep(this.pos, this.vel, dt, R);
    if (hit) {
      if (!this.landed) { this.landed = true; G.fx.puff(this.pos.clone().setY(0.1), 4, 0xffffff, 0.6); }
      if (hit > 1.4) G.audio.sfx('bigboing', { gain: Math.min(1, hit / 5) });
    } else if (!this.landed && this.pos.y <= R + 0.01) this.landed = true;
    for (const t of this.items.tramps) { this._tramp(t); this._gap(t); } // (it bounces on the mat and off its rim, as the ball does)
    // things that stand in the park: it bounces off them (a present, the drum, a rock, a tree)
    if ((this.solT = (this.solT ?? 0) - dt) < 0) { this.solT = 0.25; this.sol = this.items._solids(); } // (looked up four times a second, not every frame)
    for (const o of this.sol) {
      if (o.top != null) continue; // (the trampoline: above)
      let dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      const min = o.radius + R * 0.85;
      if (d >= min) continue;
      if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
      const nx = dx / d, nz = dz / d;
      this.pos.x = o.pos.x + nx * min; this.pos.z = o.pos.z + nz * min;
      const vn = this.vel.x * nx + this.vel.z * nz;
      if (vn < 0) { this.vel.x -= 1.6 * vn * nx; this.vel.z -= 1.6 * vn * nz; if (vn < -1) G.audio.sfx('bounce', { gain: 0.4 }); }
    }
    // a dinosaur that walks into it gives it a nudge (those playing with it steer it themselves)
    const g = this.user;
    for (const a of G.actors) {
      if (a.removed || a.asleep || a === this.claimedBy || (g && g.players.includes(a))) continue;
      const off = a.sepOff * 0.5, cx = a.pos.x + Math.sin(a.heading) * off, cz = a.pos.z + Math.cos(a.heading) * off;
      let dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz);
      const min = a.sepR + off * 0.6 + R * 0.8;
      if (d >= min || this.pos.y > a.model.dims.height * a.model.scale + R) continue;
      if (d < 1e-3) { dx = Math.sin(a.heading); dz = Math.cos(a.heading); d = 1; }
      const nx = dx / d, nz = dz / d, push = Math.max(0, (Math.sin(a.heading) * nx + Math.cos(a.heading) * nz) * a.speed) + 0.5;
      this.pos.x = cx + nx * min; this.pos.z = cz + nz * min;
      const vn = this.vel.x * nx + this.vel.z * nz;
      if (vn < push) { this.vel.x += (push - vn) * nx; this.vel.z += (push - vn) * nz; if (this.pos.y < R + 0.05 && push > 1) this.vel.y = Math.max(this.vel.y, 0.8); }
    }
    // the fence: it bounces back into the park (never out of it)
    const rx = w.bounds.rx - R, rz = w.bounds.rz - R;
    const k = (this.pos.x * this.pos.x) / (rx * rx) + (this.pos.z * this.pos.z) / (rz * rz);
    if (k > 1) {
      const n = _w.set(this.pos.x / (rx * rx), 0, this.pos.z / (rz * rz)).normalize(), s = 1 / Math.sqrt(k);
      this.pos.x *= s; this.pos.z *= s;
      const vn = this.vel.x * n.x + this.vel.z * n.z;
      if (vn > 0) { this.vel.x -= 1.6 * vn * n.x; this.vel.z -= 1.6 * vn * n.z; }
    }
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 0.02) this.mesh.rotateOnWorldAxis(_w.set(this.vel.z, 0, -this.vel.x).normalize(), (sp / R) * dt);
    this.idle = this.still && !this.user && !this.claimedBy && !this.wantPlay ? this.idle + dt : 0;
    // brought or flicked by him: once it has come down, somebody comes to play with it (Items._bigCall)
    // (still, or 4 s after he brought or flicked it: a flicked ball is mid-flight at first, and somebody comes once it is down)
    if (this.wantPlay && this.landed && this.pos.y < R + 0.3 && (this.still || G.time - this.wantPlay.at > 4) && G.mode === 'play') { const fan = this.wantPlay.fan; this.wantPlay = null; this.items._bigCall(this, fan); }
    this.mesh.position.copy(this.pos);
  }
}

/**
 * The sandpit: a low wooden frame (SAND_W across) full of pale sand, flat on the grass (they walk across it, like the
 * rope). A tap anywhere on it: sand flies up at the finger, now and then a little find pops up out of the sand with a
 * sparkle (a rubber duck, a bone, a shell, a sea star; never an egg) and sinks back after a few seconds, and the nearest
 * free dinosaur trots over and digs (Items.tapSand). It never lies under a thing (it hops aside), puddles keep off it, the
 * rain darkens the sand. Nothing is saved, and the finds are a moment, never things in the park.
 */
/** Where a digger's mouth meets the sand (a shared vector: copy it to keep it). */
function sandAt(a) { const m = a.mouthPos(_w); m.y = Math.max(SAND_Y + 0.05, Math.min(m.y, SAND_Y + 0.3)); return m; }
const FINDS = ['findDuck', 'findBone', 'findShell', 'findStar'];
const SAND_HEX = [0xd6a75a, 0xc08f48, 0xe0b46a]; // (the sand that flies: darker than the pit, so it shows against it and on a beach)
/** How the finds stand up to show themselves (a tilt towards the camera, and a turn: the duck and the bone side on). */
const FIND_POSE = { findDuck: { tilt: 0.15, turn: -0.45 }, findBone: { tilt: 0.5, turn: 0 }, findShell: { tilt: 1.4, turn: 0 }, findStar: { tilt: 0.9, turn: 0 } };
class SandPit {
  constructor(items, pos) {
    this.items = items; this.type = 'sandpit'; this.radius = SAND_W / 2;
    this.pos = pos.clone().setY(0);
    this.obj = new THREE.Group();
    const frame = new THREE.Mesh(build('sandpitFrame', BUILDERS.sandpitFrame), mat);
    this.sandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const sand = new THREE.Mesh(build('sandpitSand', BUILDERS.sandpitSand), this.sandMat);
    frame.castShadow = true; frame.receiveShadow = sand.receiveShadow = true;
    this.obj.add(frame, sand);
    this.y = 3; this.vy = 0; this.phase = 'drop'; this.pop = 0.01; this.wob = 0;
    this.diggers = []; this.idle = 0; this.gone = false; this.lookT = 1; this.age = 0;
    this.byChild = false; this.byAt = -1e9; this.wantDig = false; this.fan = null;
    this.findAt = -1e9; this.finds = []; this.last = null; this.wet = 0; this.paidAt = -1e9;
    items.game.scene.add(this.obj);
  }

  get mesh() { return this.obj; }
  get landed() { return this.phase !== 'drop'; }
  get flying() { return this.phase === 'drop'; }

  /** Is p on the sand (m metres in from the frame)? */
  inside(p, m = 0) { const W = SAND_W / 2 - 0.1 - m; return Math.abs(p.x - this.pos.x) < W && Math.abs(p.z - this.pos.z) < W; }

  /** Into the park at p: it drops in from above (from the pocket), or hops aside (low). */
  drop(p, from = 3) {
    this.pos.copy(p).setY(0);
    this.items.game.world.clamp(this.pos, SAND_W * 0.62);
    this.phase = 'drop'; this.y = from; this.vy = from < 1 ? 2.5 : 0; this.idle = 0;
    for (const f of this.finds) f.t = Math.max(f.t, 3); // (whatever was found sinks back)
  }

  /** Does something that stands in the park (or a bed at night) stand on it (centred on c)? */
  _under(c = this.pos) {
    const G = this.items.game, W = SAND_W / 2 - 0.15, pts = [[0, 0], [W, W], [-W, W], [W, -W], [-W, -W]];
    const solids = [...this.items._solids(), ...(G.weather?.puddles ?? []).map((q) => ({ pos: q.pos, radius: 1.1 * (q.k ?? 1) }))]; // (a puddle in it would be a mud bath in the sandpit)
    if (G.beds?.on) for (const b of G.beds.items.values()) solids.push({ pos: b.pos, radius: b.r ?? 0.8 });
    for (const o of solids) for (const [x, z] of pts) if (Math.hypot(c.x + x - o.pos.x, c.z + z - o.pos.z) < o.radius + 0.1) return true;
    return false;
  }

  update(dt) {
    const G = this.items.game;
    this.age += dt; this.wob = Math.max(0, this.wob - dt * 2.5);
    // whoever digs here lets go the moment anything else has it (a stroke, food, a close-up, the whistle, the night …)
    for (const a of [...this.diggers]) {
      const st = a.state === 'tosand' || a.state === 'dig';
      if (a.removed || a.frozen || a.asleep || !st || a.toy !== this || a.script || a.growing || a.data.ouch || G.mode !== 'play' || G.night) this.items._sandOff(this, a);
    }
    if (this.phase === 'drop') { // dropping in: a bump, and a puff of sand
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        if (this.vy < -3) { this.vy *= -0.2; G.audio.sfx('plop', { gain: 0.7 }); G.fx.puff(_w.copy(this.pos).setY(0.1), 6, 0xf3dfa6, 0.6); }
        else { this.vy = 0; this.phase = 'lie'; if (this.wantDig) { this.wantDig = false; this.items._granted(this, 'sandpit', this.fan); this.items._sandCall(this, this.fan); this.fan = null; } } // (somebody always comes; byChild says only whether it pays)
      }
    } else if (!this.diggers.length && (this.lookT -= dt) < 0) { // something put down on top of it (a decoration, the trampoline): it hops aside
      this.lookT = 1;
      if (this._under()) {
        // (from where it lies, else from a step each way round: by a fence one way is blocked, and a thing put down right
        // on its middle pushes it straight back into the fence)
        let q = null;
        for (let k = -1; k < 8 && !q; k++) {
          const c = this.pos.clone(); if (k >= 0) { c.x += Math.sin(k * Math.PI / 4) * 1.6; c.z += Math.cos(k * Math.PI / 4) * 1.6; }
          const p = this.items.clearSpot(G.world.clamp(c, SAND_W * 0.62), SAND_W * 0.6, SAND_W * 0.62);
          if (!this._under(p)) q = p;
        }
        if (q) { this.drop(q, 0.01); G.audio.sfx('pop', { gain: 0.4 }); } else this.lookT = 4; // (nowhere better in a full park: it stays)
      }
    }
    // rain darkens the sand (wet sand), and it dries slowly
    const wantWet = G.weather?.raining ? 1 : 0;
    this.wet += (wantWet - this.wet) * Math.min(1, dt * (wantWet > this.wet ? 0.6 : 0.04));
    this.sandMat.color.setRGB(1 - 0.36 * this.wet, 1 - 0.4 * this.wet, 1 - 0.42 * this.wet);
    // the finds: they pop up, wobble, and sink back into the sand
    for (let i = this.finds.length - 1; i >= 0; i--) {
      const f = this.finds[i];
      f.t += dt;
      // up it pops (an overshoot), 0.4 m over the sand, and stays there 1.2 s facing him; then it sinks back
      const up = Math.min(1, f.t / 0.35), back = Math.min(1, Math.max(0, (f.t - 1.55) / 0.6)), e = 1 + 2.7 * (up - 1) ** 3 + 1.7 * (up - 1) ** 2;
      const P = FIND_POSE[f.kind] ?? FIND_POSE.findStar, k = 1 - back;
      f.mesh.position.set(f.at.x, SAND_Y - 0.25 + 0.65 * e * k - 0.15 * back, f.at.z);
      f.mesh.rotation.set(P.tilt * k + 0.1 * Math.sin(f.t * 7) * k, f.ry + P.turn + 0.25 * Math.sin(f.t * 2.4) * k, 0.1 * Math.sin(f.t * 5) * k);
      f.mesh.scale.setScalar(Math.max(0.01, (1.7 + 1.1 * up) * (1 - 0.6 * back))); // (twice life size and more: it must read on a phone, from across the room)
      if (back >= 1) { G.scene.remove(f.mesh); this.finds.splice(i, 1); }
    }
    this.idle = this.diggers.length || this.finds.length ? 0 : G.night ? this.idle : this.idle + dt; // (it stays all night: the night is no time to tidy up)
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    const s = this.pop * (1 + 0.04 * Math.sin(this.age * 30) * this.wob);
    this.obj.position.set(this.pos.x, this.y, this.pos.z);
    this.obj.scale.set(s, this.pop * (1 - 0.15 * this.wob), s);
  }

  remove() {
    this.gone = true;
    for (const a of [...this.diggers]) this.items._sandOff(this, a);
    for (const f of this.finds) this.items.game.scene.remove(f.mesh);
    this.finds = [];
    this.items.game.scene.remove(this.obj);
    this.sandMat.dispose();
  }
}

/** A toy going home (#107): its copy hops up where it lay, then its picture flies into the toys tile (Hud.flyHome). */
class Hop {
  constructor(items, toy) {
    this.items = items; this.type = toy.type; this.t = 0; this.gone = false;
    const src = toy.mesh;
    this.mesh = src.clone(); // (shared geometry: a cheap copy, in the same pose)
    this.y0 = src.position.y; this.s0 = src.scale.x || 1;
    items.game.scene.add(this.mesh);
  }

  update(dt) {
    const G = this.items.game;
    this.t += dt;
    const u = Math.min(1, this.t / 0.4);
    this.mesh.position.y = this.y0 + Math.sin(Math.PI * Math.min(1, u * 1.2)) * 0.5; // a happy little hop…
    this.mesh.scale.setScalar(this.s0 * (1 + 0.15 * Math.sin(Math.PI * u)));
    if (u >= 1) { // …and from the top of it, its picture flies home
      const p = this.mesh.position.clone().project(G.camera);
      if (p.z < 1) G.hud?.flyHome?.(this.type, (p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, 'toys');
      this.remove();
    }
  }

  remove() {
    this.gone = true; this.items.game.scene.remove(this.mesh);
    this.mesh.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); // (a copied rope or kite line has its own instance matrix)
  }
}

export class Items {
  constructor(game) {
    this.game = game;
    this.foods = [];
    this.balls = [];
    this.bubbles = [];
    this.tramps = [];
    this.sticks = [];
    this.frisbees = [];
    this.drums = [];
    this.kites = [];
    this.ropes = []; // the tug rope (#107, #21): one at most
    this.bigballs = []; // the big bouncy ball: one at most
    this.sandpits = []; // the sandpit: one at most
    this.seesaws = []; // the seesaw: one at most (world/seesaw.js)
    this.sprinklers = []; this.hoops = []; // the lawn sprinkler and the hula hoop: one of each at most (world/gifttoys.js)
    this.pinsets = []; this.pits = []; // the bowling pins and the ball pit: one of each at most (world/gifttoys2.js)
    this.hops = []; // toys on their way home (#107)
    this.poops = [];
    this.homed = 0; // how many toys went home (tests)
    this.capT = 0; this.capWait = 0; this.newest = null; // the cap waits for the newest toy to land first (#107)
    this.flowers = []; // the row at the back of the park: one flower for every pile he cleaned up (save.flowers)
    this.droop = 0; this.droopCur = 0; // 0 fresh … 1 thirsty: the whole row hangs its heads (world/garden.js)
  }

  /** Where flower number i of the row stands (the paddock grows with the family, so this is asked every frame). */
  flowerSpot(i, out = new V3()) {
    const b = this.game.world.bounds;
    const u = ((i * 0.618034 + 0.31) % 1) * 2 - 1; // spread, never in a line-up order
    return out.set(u * b.rx * 0.78, 0, -b.rz * (0.8 + (i % 3) * 0.06) * Math.sqrt(Math.max(0.2, 1 - u * u * 0.6)));
  }

  /** Put the saved flowers back (at start), or add the newest one with a pop. */
  growFlower(fromSave = false) {
    const S = this.game.save;
    if (!fromSave) S.flowers = Math.min(14, (S.flowers ?? 0) + 1);
    while (this.flowers.length < (S.flowers ?? 0)) {
      // a stem, and a head that hangs when the row is thirsty (world/garden.js); the heads share one material that fades with it
      const m = new THREE.Group(), top = new THREE.Group(), k = this.flowers.length;
      this.headMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
      m.add(makeItemMesh('flowerStem'));
      const head = new THREE.Mesh(build('flowerHead' + (k * 7 % 4), BUILDERS['flowerHead' + (k * 7 % 4)]), this.headMat);
      head.castShadow = true;
      top.position.y = 0.2; top.add(head); m.add(top);
      m.rotation.y = Math.random() * 6;
      this.game.scene.add(m);
      this.flowers.push({ m, top, pop: fromSave ? 1 : 0, bloom: 0 });
    }
    this.game.persistSoon?.();
  }

  /** A dinosaur leaves a little pile here. */
  spawnPoop(pos) {
    if (this.poops.length >= 2) return null;
    const p = new Poop(this, this.game.world.clamp(pos.clone(), 0.4));
    this.poops.push(p);
    return p;
  }

  /** The child tapped a pile: the shovel takes it to the flower row. */
  /** His tap on a pile: scooped (counted for the hand that shows piles: ui/coach.js). */
  scoopPoop(p) { const ok = p.scoop(this.flowerSpot((this.game.save.flowers ?? 0) % 14), (this.game.save.flowers ?? 0) % 14); if (ok) this.game.coach?.done('poop'); return ok; }

  clearPoops() { for (const p of this.poops) p.remove(); this.poops = []; }

  /**
   * Move a wanted spot out of things that stand in the park (a waiting present, decorations,
   * the trampoline), so whatever lands there can be reached by a dinosaur.
   */
  clearSpot(p, r = 0.3, margin = 0.7, skip = null, toys = false) {
    // (skip: the toy that is put down itself, or its type: a toy that comes out again moves, it does not step off itself;
    // toys: a toy is being put down, so it keeps off the standing toys too, and never stays in one. Only then: dinosaurs
    // run into the sprinkler, land off the seesaw, dive into the pit)
    const G = this.game, skipT = typeof skip === 'string' ? skip : skip?.type;
    const solids = [...this._solids().filter((o) => o !== skip), ...(toys ? this._standing().filter((o) => o.ref !== skip && o.ref.type !== skipT) : [])];
    for (let i = 0; i < (toys ? 6 : 3); i++) {
      for (const o of solids) {
        let dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz);
        const min = o.radius + r + 0.35;
        if (d >= min) continue;
        if (d < 1e-3) { dx = 0; dz = -1; d = 1; }
        p.x = o.pos.x + (dx / d) * min; p.z = o.pos.z + (dz / d) * min;
      }
      G.world.clamp(p, margin);
    }
    return p;
  }

  /** Things that stand in the park and are walked round: { pos, radius } (presents, the drum, solid decorations, the trampoline). */
  _solids() {
    const G = this.game;
    return [...(G.obstacles ?? []), ...(G.decor?.list ?? []).filter((d) => d.solid).map((d) => ({ pos: d.pos, radius: d.solid })), ...this.tramps.filter((t) => !t.gone)];
  }

  /**
   * The standing toys a new toy must not land in (review 26 Dec 2026: the bowling pins came down inside the ball pit, the
   * pit on the sandpit and the hoop): { pos, radius, ref }. Only for clearSpot: dinosaurs walk into these, so they are
   * no solids for walking or rolling.
   */
  _standing() {
    const R = { sandpit: SAND_W * 0.6, seesaw: 1.3, sprinkler: 0.35, hulahoop: HOOP_R, bowling: 0.6, ballpit: PIT_R };
    const toys = [...this.sandpits, ...this.seesaws, ...this.sprinklers, ...this.hoops, ...this.pinsets, ...this.pits]
      .filter((t) => t && !t.gone && !t.held && t.pos).map((t) => ({ pos: t.pos, radius: R[t.type] ?? 0.5, ref: t }));
    // a flat decoration in a row, the stepping stones: walked over, so not solid, but no toy lands on them (review 27 Dec 2026)
    for (const it of this.game.decor?.list ?? []) {
      const U = it.obj.userData;
      if (it.far || !U.spots) continue;
      const ry = it.obj.rotation.y, cs = Math.cos(ry), sn = Math.sin(ry), r = Math.max(0.3, (U.pickR ?? 0.5) - 0.1);
      for (const [x, z] of U.spots) toys.push({ pos: new V3(it.pos.x + cs * x + sn * z, 0, it.pos.z - sn * x + cs * z), radius: r, ref: it });
    }
    return toys;
  }

  /** Put the trampoline down (there is only one: a second tap moves it). */
  spawnTrampoline(pos = null) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.4, w.bounds.rx * 0.4), 0, rand(-w.bounds.rz * 0.3, w.bounds.rz * 0.3));
    for (const t of this.tramps) t.remove();
    this.tramps = [];
    this.clearSpot(p, 0.85, 1.1, 'trampoline', true); // (a toy being put down: off the other toys and the stepping stones too)
    this.tramps = [new Trampoline(this, p)];
    this._wake(0.4, 1.4);
    this._out(this.tramps[0]);
    return this.tramps[0];
  }

  /** Throw the stick (there is only one: a second tap throws it again). */
  spawnStick(pos = null) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.6, w.bounds.rx * 0.6), 0, rand(-w.bounds.rz * 0.6, w.bounds.rz * 0.2));
    this.clearSpot(p, 0.3, 0.8);
    if (this.sticks.length) this.sticks[0].throwTo(p); else this.sticks.push(new Stick(this, p));
    for (const a of this.game.actors) if (!a.busy) { a.lookTarget = this.sticks[0].pos; a.lookTime = 3; }
    this._wake(0.9, 1.5);
    this._out(this.sticks[0]);
    return this.sticks[0];
  }

  /** Idle dinosaurs look up from what they were (not) doing. */
  _wake(a, b) { for (const o of this.game.actors) if (o.state === 'idle' || o.state === 'sit') o.idleFor = Math.min(o.idleFor, o.stateT + rand(a, b)); }

  /** The trampoline, if nobody is on it. */
  findTrampoline(actor) {
    const t = this.tramps[0];
    return t && !t.gone && t.landed && (!t.user || t.user === actor) ? t : null;
  }

  /** A ball (or the frisbee) the child threw, if nobody else is already running after it (#50, #107). */
  findThrownBall(actor) {
    for (const b of [this.balls[0], this.frisbees[0]]) if (b && !b.gone && b.thrown && !b.carrier && (!b.claimedBy || b.claimedBy === actor)) return b;
    return null;
  }

  /**
   * The child flicked the ball (#50): it flies the way of the flick, and one dinosaur runs after it:
   * the one given (from a close-up), else one that wishes for the ball, else the nearest free one.
   */
  throwBall(dx, dz, speed, up, fetcher = null) { return this.throwToy(this.balls[0], dx, dz, speed, up, fetcher); }

  /** The same for any toy that is thrown and fetched: the ball, the frisbee (#107). */
  throwToy(b, dx, dz, speed, up, fetcher = null) {
    const G = this.game;
    if (!b || b.gone) return null;
    b.throw(dx, dz, speed, up);
    G.wishes.brought(b.type); // the child brought it into play: a wish for it can be fulfilled
    if (!fetcher) {
      const BLOCKED = ['eat', 'refuse', 'sleep', 'drowsy', 'pet', 'tobounce', 'bounce', 'hopoff', 'carry', 'tiff', 'fav']; // (not off the trampoline through its rim: #69) // (a little gesture is no reason not to run)
      // (one playing a game of its own (together.js) only if nobody else can: a throw never goes unanswered, and the game makes way)
      const can = G.actors.filter((a) => !a.asleep && !a.frozen && (!a.script || a.script.soft) && !a.removed && !BLOCKED.includes(a.state));
      const free = can.some((a) => !a.script) ? can.filter((a) => !a.script) : can;
      const wish = free.find((a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === b.type; });
      fetcher = wish ?? free.reduce((m, a) => (!m || a.distTo(b.pos) < m.distTo(b.pos) ? a : m), null);
    }
    if (fetcher) fetcher._goFetchBall(b);
    for (const a of G.actors) if (!a.busy && !a.asleep && a !== fetcher) { a.lookTarget = b.pos; a.lookTime = 3; }
    return b;
  }

  /** The stick, if it lies about and nobody else is fetching it. */
  findStick(actor) {
    const s = this.sticks[0];
    return s && !s.gone && !s.flying && !s.carrier && !s.home && (!s.claimedBy || s.claimedBy === actor) ? s : null;
  }

  /** Drop food at a point (defaults to a random spot towards the front). */
  spawnFood(type, pos = null, forActor = null) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.5, w.bounds.rx * 0.5), 0, rand(-w.bounds.rz * 0.1, w.bounds.rz * 0.6));
    this.clearSpot(p, 0.3, 0.7);
    if (this.foods.length >= 6) { const old = this.foods.find((f) => !f.claimedBy) ?? this.foods[0]; old.consume(); }
    const f = new Food(this, type, p);
    f.forActor = forActor;
    this.foods.push(f);
    this.game.squabble?.offered?.(f); // two of them squabble about a snack? a second one settles it
    // wake up idle dinos that would love this
    for (const a of this.game.actors) if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(0.1, 0.5));
    return f;
  }

  spawnBall(pos = null) {
    const w = this.game.world;
    // (a fresh one lands near the front, where it is easy to flick: #50)
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.3, w.bounds.rx * 0.3), 0, rand(w.bounds.rz * 0.3, w.bounds.rz * 0.6));
    w.clamp(p, 0.8);
    if (this.balls.length) { // only one ball: throw the existing one back in
      const b = this.balls[0];
      b.carrier = null; b.thrown = false; b.claimedBy = null; b.puppet = null;
      b.pos.set(p.x, 3.5, p.z); b.vel.set(rand(-0.5, 0.5), 0, rand(-0.5, 0.5)); b.age = 0; b.idle = 0;
    } else this.balls.push(new Ball(this, p));
    for (const a of this.game.actors) if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(0.2, 0.9));
    this._out(this.balls[0]);
    return this.balls[0];
  }

  /**
   * How hard to throw the frisbee (from hand height, `up` upwards) for it to glide and slide `dist` metres: worked out
   * with its own flight (frisbeeStep), so it lands where the same flick would send the ball, a little further.
   */
  frisbeeSpeed(dist, up = 1.5) {
    const reach = (s) => {
      const p = new V3(0, 0.9, 0), v = new V3(s, up, 0);
      for (let t = 0; t < 8; t += 1 / 30) { frisbeeStep(p, v, 1 / 30); if (p.y <= FRIS.h + 0.006 && Math.abs(v.x) < 0.05) break; }
      return p.x;
    };
    let lo = 0.5, hi = 14;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (reach(m) < dist) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /**
   * The frisbee out of the toy box (#107): it is thrown at once from the child's side of the park, gliding to a spot (pos,
   * or one in the park), and a dinosaur runs to catch it (the one that wished for it first). A second tap throws it again.
   */
  spawnFrisbee(pos = null, fetcher = null) {
    const w = this.game.world, b = w.bounds;
    const p = pos ? pos.clone() : new V3(rand(-b.rx * 0.5, b.rx * 0.5), 0, rand(-b.rz * 0.5, b.rz * 0.1));
    w.clamp(p, 0.8);
    let f = this.frisbees[0];
    if (!f) { f = new Frisbee(this, new V3(p.x * 0.3, 0, b.rz * 0.85)); this.frisbees.push(f); }
    f.carrier = null;
    f.pos.set(p.x * 0.3, 0.9, b.rz * 0.85); // (from the child's side)
    const dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz) || 1;
    this.throwToy(f, dx / d, dz / d, this.frisbeeSpeed(d), 1.5, fetcher);
    this._out(f);
    return f;
  }

  /** A flick on the frisbee (#107): `share` of the park's depth, like the ball (Game._flick), and a little further. */
  flickFrisbee(dx, dz, share) {
    const f = this.frisbees[0];
    if (!f || f.gone || f.carrier) return null;
    const dist = 2 * this.game.world.bounds.rz * share * 1.15;
    return this.throwToy(f, dx, dz, this.frisbeeSpeed(dist), 1.5);
  }

  /** The drum out of the toy box (#107): it drops into the park (at pos, or a free spot) with a beat. A second tap moves it. */
  spawnDrum(pos = null) {
    const b = this.game.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-b.rx * 0.45, b.rx * 0.45), 0, rand(-b.rz * 0.35, b.rz * 0.3));
    for (const d of this.drums) d.remove();
    this.drums = [];
    this.clearSpot(p, 0.45, 0.9);
    this.drums = [new Drum(this, p)];
    for (const a of this.game.actors) if (!a.busy && !a.asleep) { a.lookTarget = this.drums[0].pos; a.lookTime = 3; }
    this._out(this.drums[0]);
    return this.drums[0];
  }

  /**
   * A beat on the drum (#107): a tap, a bump, or a dinosaur playing it (by). It squashes and booms, rings and notes go out,
   * and the dinosaurs near it dance; if nobody is near, the nearest one that is free dances where it is (never nothing).
   */
  drumBeat(d, by = null) {
    const G = this.game;
    if (!d || d.gone || !d.landed) return false;
    d.hit = 1; d.idle = 0;
    G.fx.ripple(d.pos, 0xffe27a, 2.2);
    G.fx.notes(d.pos.clone().setY(0.9), 2);
    // (a toddler's drum roll: every tap is a boom at once, but the boom-boom-tak pattern does not pile up)
    if (G.time - (d.patAt ?? -9) > 1.7) { G.audio.sfx('drum'); d.patAt = G.time; } else G.audio.sfx('drumhit');
    d.beatT = Math.max(d.beatT, 4.2);
    // (who dances: those standing about, sitting or strolling; never one on its way to its food, playing, or in a squabble)
    const ok = (a) => a.state === 'idle' || a.state === 'sit' || (a.state === 'walk' && !a.food);
    const free = G.mode !== 'play' ? [] : G.actors.filter((a) => !a.asleep && !a.frozen && !a.script && !a.removed && !a.watching && !a.data.ouch && ok(a) && !(a.emote && a.emoteName === 'dance'));
    let near = free.filter((a) => a === by || a.distTo(d.pos) < DRUM_NEAR);
    if (!near.length && free.length) near = [free.reduce((m, a) => (a.distTo(d.pos) < m.distTo(d.pos) ? a : m))];
    for (const a of near) {
      a.stop(); a.setState('idle'); a.idleFor = 4.4; a.facePoint(d.pos);
      a.play('dance', true);
      a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.2);
      if (!G.wishes.did(a, 'play', 'drum') && !by) a.reward('play', 1, 36); // (a beat he made pays; one a dinosaur made is watched: no pay)
    }
    this.danced = (this.danced ?? 0) + near.length; // (tests)
    return true;
  }

  /** Now and then a dinosaur with nothing to do goes and plays the drum itself (Actor: when it looks for something to do). */
  goDrum(a) {
    const d = this.drums[0];
    const G = this.game;
    if (!d || d.gone || !d.landed || d.visitor || d.beatT > 0 || G.mode !== 'play' || G.wishes.of(a) || (this.drumT ?? 0) > G.time || Math.random() > 0.3) return false;
    this.drumT = G.time + rand(40, 80); // (a beat now and then, not a band that never stops)
    d.visitor = a;
    const dir = new V3(a.pos.x - d.pos.x, 0, a.pos.z - d.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    a.lookTarget = d.pos; a.lookTime = 4;
    a.goTo(d.pos.clone().addScaledVector(dir, d.radius + a.reach * 0.7 + 0.1), { arrive: 0.3, then: () => {
      d.visitor = null;
      a.facePoint(d.pos); a.setState('idle'); a.idleFor = 1;
      this.drumBeat(d, a); // (it dances to its own beat)
    } });
    return true;
  }

  // ------------------------------------------------------------ the kite (#107)
  /**
   * The kite out of the toy box: it floats down onto the grass (at pos, or a spot in the front half), and once it lies
   * there a free dinosaur runs with it (the one that wished for it first). Brought by him: the flight pays. Already out:
   * put somewhere else it floats down there; else it is a tap on it (Items.tapKite).
   */
  spawnKite(pos = null, fan = null) {
    const B = this.game.world.bounds;
    let k = this.kites[0];
    if (k && (k.phase === 'fly' || (!pos && k.phase === 'lie'))) { if (fan && k.phase === 'lie' && !k.claimedBy) k.fan = fan; this.tapKite(k, fan); return k; }
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.4, B.rx * 0.4), 0, rand(-B.rz * 0.15, B.rz * 0.35));
    this.clearSpot(p, 0.7, 1.0);
    if (k) k.drop(p); else { k = new Kite(this, p); this.kites.push(k); }
    if (k.claimedBy) { const c = k.claimedBy; k.claimedBy = null; if (c.toy === k) { c.toy = null; c.stop(); c.setState('idle'); c.idleFor = 0.5; } }
    k.byChild = true; k.byAt = this.game.time; k.fan = fan; k.wantRun = true;
    this.game.audio.sfx('flutter', { gain: 0.6 });
    for (const a of this.game.actors) if (!a.busy && !a.asleep) { a.lookTarget = k.k; a.lookTime = 2.5; }
    this._out(k);
    return k;
  }

  /**
   * A tap on the kite. Lying on the grass: the nearest free dinosaur runs with it (paid: he did that); one is on its way
   * already, or nobody is free: it flutters. In the air: a roll (a trick, no pay). Never nothing.
   */
  tapKite(k, fan = null) {
    const G = this.game;
    if (!k || k.gone) return false;
    k.idle = 0;
    if (k.phase === 'fly') { k.trick = 1; G.audio.sfx('whoosh'); G.audio.sfx('flutter', { gain: 0.5, delay: 0.2 }); return true; }
    k.wob = 1; G.audio.sfx('flutter', { gain: 0.7 });
    if (k.phase !== 'lie') { k.byChild = true; k.byAt = this.game.time; k.wantRun = k.phase === 'drop' || k.phase === 'down' || k.wantRun; return true; }
    k.byChild = true; k.byAt = this.game.time;
    if (k.claimedBy) return true; // (somebody is on its way already: it pays when it takes off)
    this._kiteRun(k, fan); // (nobody free now: the next run, soon, is still his)
    return true;
  }

  /** May this one run with the kite now? Awake, free, not in a game, not sore, not eating or busy with something. */
  _kiteFree(a) {
    const G = this.game;
    return !a.removed && !a.asleep && !a.frozen && !a.script && !a.data.ouch && !a.watching && !a.outside && !a.growing && G.zone?.owner !== a
      && ['idle', 'sit', 'walk', 'follow'].includes(a.state) && !(a.food && !a.food.gone);
  }

  /** Send a dinosaur for the kite: the fan if it can, else the nearest free one. Returns it (null: nobody free). */
  _kiteRun(k, fan = null) {
    const G = this.game;
    if (!k || k.gone || k.phase !== 'lie' || k.claimedBy || G.mode !== 'play' || G.night) return null;
    const free = G.actors.filter((a) => this._kiteFree(a));
    const wish = free.find((a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === 'kite'; });
    const a = fan && free.includes(fan) ? fan : wish ?? free.reduce((m, o) => (!m || o.distTo(k.spoolAt) < m.distTo(k.spoolAt) ? o : m), null);
    if (!a) return null;
    this._kiteSend(k, a);
    return a;
  }

  _kiteSend(k, a) {
    k.claimedBy = a; k.fan = null;
    a.stop(); a.toy = k; a._kiteNear = null;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; } // (straight off: no hop first)
    const dir = _v.set(a.pos.x - k.spoolAt.x, 0, a.pos.z - k.spoolAt.z);
    if (dir.lengthSq() < 0.01) dir.copy(k.dir);
    dir.normalize();
    const p = k.spoolAt.clone().setY(0).addScaledVector(dir, a.reach * 0.85);
    a.lookTarget = k.spoolAt; a.lookTime = 3;
    a.say('chirp');
    a.goTo(p, { run: true, arrive: 0.22, state: 'tokite', then: () => this._kiteUp(k, a) });
  }

  /** It has the spool in its mouth: off it runs, a loop round the park, and the kite climbs behind it. */
  _kiteUp(k, a) {
    const G = this.game, B = G.world.bounds;
    if (k.gone || k.claimedBy !== a || k.phase !== 'lie' || a.toy !== k) { if (a.toy === k) a.toy = null; a.setState('idle'); a.idleFor = 0.5; return; }
    k.claimedBy = null; k.carrier = a; k.phase = 'fly'; k.t = 0;
    k.from.k.copy(k.k);
    a.setState('kite');
    const L = a.kiteLoop = { cx: 0, cz: B.rz * 0.05, rx: Math.min(4, Math.max(1.2, B.rx * 0.55)), rz: Math.min(2.6, Math.max(0.8, B.rz * 0.45)), dir: 1, acc: 0, last: 0, best: 0, at: 0 };
    L.last = Math.atan2((a.pos.z - L.cz) / L.rz, (a.pos.x - L.cx) / L.rx);
    const tx = -Math.sin(L.last) * L.rx, tz = Math.cos(L.last) * L.rz; // the way round, ahead of where it faces
    if (tx * Math.sin(a.heading) + tz * Math.cos(a.heading) < 0) L.dir = -1;
    a.target = new V3(); a.run = true; a.arriveR = 0.05; a.onArrive = null;
    G.audio.sfx('whoosh'); G.audio.sfx('flutter', { delay: 0.3 });
    a.say('happy');
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.25);
    if (k.byChild) { k.byChild = false; if (G.time - (k.byAt ?? -1e9) < 30 && !G.wishes.did(a, 'play', 'kite')) a.reward('play', 1, 36); } // (the first run within 30 s of what he did: one a run was interrupted or another took it meanwhile still pays once) // (he brought it or tapped it; one that took it by itself is watched: no pay)
    this.kiteFlights = (this.kiteFlights ?? 0) + 1; // (tests)
  }

  /** Called by Actor._behave in the states 'tokite' (on its way to the spool) and 'kite' (running with it). */
  kiteStep(a, dt, P) {
    const G = this.game, k = a.toy;
    P.tailWag = 1;
    if (a.state === 'tokite') {
      if (!k || k.gone || k.type !== 'kite' || k.claimedBy !== a || a.stateT > 12) { if (k?.claimedBy === a) k.claimedBy = null; a.toy = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
      // held off the spool (others near it keep it at their personal space's edge, walking or still): near enough and no nearer
      // for 2 s, it takes the spool from where it stands, as the tug rope's runner does (#202: a grown T. rex stopped
      // 0.45 m short, gave up after 12 s, and nobody flew); a roar or a sneeze on the way is no standing still
      const T = a.target, d = T ? Math.hypot(T.x - a.pos.x, T.z - a.pos.z) : 0;
      if (T && d < 1.2 + Math.min(0.8, a.sepR + a.sepOff)) {
        if (a._kiteNear == null || d < a._kiteNear - 0.1 || a.emote) { a._kiteNear = Math.min(d, a._kiteNear ?? d); a._kiteNearT = a.stateT; }
        else if (a.stateT - a._kiteNearT > 2) { const cb = a.onArrive; a._kiteNear = null; a.stop(); cb?.(); }
      }
      return;
    }
    if (!k || k.gone || k.type !== 'kite' || k.carrier !== a || !a.kiteLoop) { a.toy = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
    P.jaw = 0.18; P.lookPitch = -0.12; P.tailLift = 0.5; P.armWave = 0.3;
    const L = a.kiteLoop, th = Math.atan2((a.pos.z - L.cz) / L.rz, (a.pos.x - L.cx) / L.rx);
    let d = th - L.last; d = Math.atan2(Math.sin(d), Math.cos(d)); L.last = th;
    L.acc += d * L.dir;
    if (L.acc > L.best + 0.25) { L.best = L.acc; L.at = a.stateT; } // (getting somewhere)
    const ta = th + L.dir * 0.75;
    a.target = G.world.clamp(a.target.set(L.cx + Math.cos(ta) * L.rx, 0, L.cz + Math.sin(ta) * L.rz), a.radius * 0.6);
    a.run = true; a.arriveR = 0.05;
    // round once (or as far as it gets: never stuck, never for long), then it puts it down
    if (L.acc > Math.PI * 1.85 || a.stateT > 16 || a.stateT - L.at > 3) {
      k.land();
      a.toy = null; a.kiteLoop = null;
      a.stop(); a.setState('idle'); a.idleFor = 2.4; a.faceCamera();
      a.play('cheer', true); a.play('hop');
      G.fx.stars(a.bubbleAnchor(), 3);
    }
  }

  /** Now and then a dinosaur with nothing to do takes the kite for a run by itself (Actor.think). It pays nothing. */
  goKite(a) {
    const k = this.kites[0], G = this.game;
    if (!k || k.gone || k.phase !== 'lie' || k.claimedBy || G.mode !== 'play' || G.night || G.wishes.of(a) || !this._kiteFree(a) || (this.kiteT ?? 0) > G.time || Math.random() > 0.3) return false;
    this.kiteT = G.time + rand(45, 90);
    this._kiteSend(k, a);
    return true;
  }

  // ------------------------------------------------------------ the tug rope (#107, #21)
  /**
   * The tug rope out of the toy box: it drops into the park (at pos, or a spot in the front half) and once it lies there
   * two free dinosaurs of about the same size play tug of war with it (together.js), or, with nobody to play with, the
   * nearest free one comes and shakes it. Brought by him: that pays (once). Already out: it drops in at the new spot.
   */
  spawnRope(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.3, B.rx * 0.3), 0, rand(-B.rz * 0.05, B.rz * 0.35));
    this.clearSpot(p, 0.85, 0.9);
    let r = this.ropes[0];
    if (r) r.drop(p); else { r = new Rope(this, p); this.ropes.push(r); }
    r.byChild = G.time - (r.paidAt ?? -1e9) > 30 && !this._wished(fan, 'tugrope'); r.byAt = G.time; r.wantPlay = true; r.fan = fan; // (a wish pays for it instead: Items._granted)
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = r.pos; a.lookTime = 2.5; }
    this._out(r);
    return r;
  }

  /**
   * A tap on the rope. Lying: two come and play tug of war, or one shakes it (paid: he did that); somebody has it or is on
   * its way to it: it wobbles. (In a tug a tap on the middle knot joins the game: Game, together.js.) Never nothing.
   */
  tapRope(r) {
    const G = this.game;
    if (!r || r.gone) return false;
    r.idle = 0; r.wob = 1;
    G.audio.sfx('boing', { gain: 0.5 });
    if (G.time - (r.paidAt ?? -1e9) > 30) { r.byChild = true; r.byAt = G.time; } // (not again right after a wish paid for it)
    if (r.phase === 'drop') { r.wantPlay = true; return true; }
    if (r.phase !== 'lie' || r.user || r.solo || r.claimedBy) return true;
    if (r.tugWait > 0) return true; // (already waiting a moment for a pair: a mashing hand never puts that off)
    this._ropeCall(r);
    return true;
  }

  /** Somebody comes to play with the rope he brought or tapped: a tug of war if two can, else one alone. Returns who, or null. */
  _ropeCall(r, wait = true) {
    const G = this.game;
    r.tugWait = 0;
    if (!r || r.gone || r.phase !== 'lie' || r.user || r.solo || r.claimedBy || G.mode !== 'play' || G.night) return null;
    this._granted(r, 'tugrope', r.fan); // (the one that wished for it: paid now, and it plays first: r.fan until somebody plays)
    const g = G.together?.childTug?.(r, r.fan);
    if (g) { r.fan = null; return g.players; }
    // nobody free for a tug this very moment (one finishing a little move, UX review): it waits up to 3 s for a pair
    // (Rope.update asks again), and only then one comes alone to shake it
    if (wait && G.together?.couldTug?.()) { r.tugWait = 3; r.tugAsk = 0.3; return null; }
    return this._ropeSolo(r);
  }

  /** May this one come to the rope by itself? Awake, free, not in a game, not sore, not eating or busy with something. */
  _ropeFree(a) { return this._kiteFree(a); }

  /** The nearest free one runs to the nearer end of the rope to shake it. Returns it (null: nobody free). */
  _ropeSolo(r) {
    const G = this.game;
    const free = G.actors.filter((x) => this._ropeFree(x)), fan = r.fan; r.fan = null;
    const a = fan && free.includes(fan) ? fan : free.reduce((m, o) => (!m || o.distTo(r.pos) < m.distTo(r.pos) ? o : m), null); // (the one that wished for it first)
    if (!a) return null;
    // the nearer end, unless where it would stand there is inside the personal space of one that will not make room
    // (asleep, held still or bouncing: Actor's personal space moves only the others; it ran in place for 12 s and gave up,
    // found by #184's port): then the other end, if that one is free
    const fwd = Math.max(0.2, a.model.dims.front * a.model.scale * 0.85);
    const at = (k) => { const o = new V3().subVectors(r.lie[k], r.pos).setY(0); if (o.lengthSq() < 1e-4) o.set(k ? 1 : -1, 0, 0); o.normalize(); return r.lie[k].clone().setY(0).addScaledVector(o, fwd); };
    const still = (o) => o.asleep || o.frozen || o.state === 'bounce';
    const crowded = (p) => G.actors.some((o) => o !== a && !o.removed && still(o) && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < (a.sepR + a.sepOff + o.sepR + o.sepOff) * 0.9);
    let i = a.distTo(r.lie[0]) <= a.distTo(r.lie[1]) ? 0 : 1;
    if (crowded(at(i)) && !crowded(at(1 - i))) i = 1 - i;
    const end = r.lie[i], spot = at(i);
    r.claimedBy = a; a.toy = r;
    a.stop();
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    a.lookTarget = end; a.lookTime = 3;
    a.say('chirp');
    a._ropeNear = null; // (ropeStep: how near it has come, a new trip)
    a.goTo(spot, { run: true, arrive: 0.25, state: 'torope', then: () => this._ropeUp(r, a, i) });
    return a;
  }

  /** It has the end in its mouth: a puppy's shake (Items.ropeStep). Paid when he brought it or tapped it, once. */
  _ropeUp(r, a, i) {
    const G = this.game;
    if (r.gone || r.claimedBy !== a || r.phase !== 'lie' || r.user || a.toy !== r) { if (a.toy === r) a.toy = null; a.setState('idle'); a.idleFor = 0.5; return; }
    r.claimedBy = null; r.solo = a; r.hold[i] = a;
    a.facePoint(r.pos); a.setState('rope');
    a.say('grr');
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.2);
    if (r.byChild) { r.byChild = false; if (G.time - r.byAt < 30 && !G.wishes.did(a, 'play', 'tugrope')) a.reward('play', 1, 36); } // (what he did pays once; one that comes by itself is watched)
    this.ropeShakes = (this.ropeShakes ?? 0) + 1; // (tests)
  }

  /** Called by Actor._behave in the states 'torope' (on its way to the rope) and 'rope' (shaking it). */
  ropeStep(a, dt, P) {
    const r = a.toy;
    P.tailWag = 1;
    if (a.state === 'torope') {
      if (!r || r.gone || r.type !== 'tugrope' || r.claimedBy !== a || a.stateT > 12) { if (r?.claimedBy === a) r.claimedBy = null; a.toy = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
      // both ends crowded (one that will not make room stands there): near enough and no nearer for 2 s, it takes the
      // rope from where it stands. Near enough grows with its size (a grown T. rex is held 1.8 m off by its personal space),
      // up to 2 m (the rope's end comes to its mouth: from further it would stretch; held off further, by a rock, it gives
      // up kindly after 12 s); a roar or a sneeze on the way is no standing still
      const T = a.target, d = T ? Math.hypot(T.x - a.pos.x, T.z - a.pos.z) : 0;
      if (T && d < 1.2 + Math.min(0.8, a.sepR + a.sepOff)) {
        if (a._ropeNear == null || d < a._ropeNear - 0.1 || a.emote) { a._ropeNear = Math.min(d, a._ropeNear ?? d); a._ropeNearT = a.stateT; }
        else if (a.stateT - a._ropeNearT > 2) { const cb = a.onArrive; a._ropeNear = null; a.stop(); cb?.(); }
      }
      return;
    }
    if (!r || r.gone || r.type !== 'tugrope' || r.solo !== a) { a.toy = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
    // a puppy with a rope: head shaking side to side, bouncing on its feet, a happy little growl now and then
    const t = a.stateT;
    a.target = null;
    P.jaw = 0.1; P.lidL = 0.6; P.tailLift = 0.7; P.wiggle = 0.5; P.crouch = 0.25; P.bodyPitch = 0.06;
    P.shake = 0.55 * Math.max(0, Math.sin(t * 2.4));
    a.hopY = Math.abs(Math.sin(t * 8)) * a.hopHeight * 0.12;
    r.jig = 1;
    if ((a._ropeGrr = (a._ropeGrr ?? 0) - dt) < 0) { a._ropeGrr = 1.1; a.say(Math.random() < 0.5 ? 'grr' : 'giggle'); }
    if (t > 3) {
      r.letGo();
      a.toy = null;
      a.stop(); a.setState('idle'); a.idleFor = 2; a.faceCamera();
      a.play('hop', true); a.play('cheer');
      this.game.fx.stars(a.bubbleAnchor(), 3);
    }
  }

  // ------------------------------------------------------------ the big bouncy ball
  /**
   * The big ball out of the toy box: it drops in near the front with a boing (beside the one that wished for it), and once
   * it has come down somebody comes to play with it (Items._bigCall): two free ones pass it to and fro, one alone plays
   * with it. Brought by him: the first pass pays (once). Already out: it drops in again at the new spot.
   */
  spawnBigBall(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.3, B.rx * 0.3), 0, rand(B.rz * 0.05, B.rz * 0.4));
    this.clearSpot(p, BIGBALL_R, 1);
    let b = this.bigballs[0];
    if (b) { if (b.user) G.together?.end?.('toy'); b.claimedBy = null; b.puppet = null; b.pos.set(p.x, 3.5, p.z); b.vel.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3)); b.landed = false; b.age = 0; b.idle = 0; }
    else { b = new BigBall(this, p); this.bigballs.push(b); }
    this._byChild(b);
    b.wantPlay = { fan, at: G.time };
    if (this._wished(fan, 'bigball')) b.byChild = false; // (the wish pays for this one: Items._granted)
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = b.pos; a.lookTime = 2.5; }
    this._out(b);
    return b;
  }

  /** Does this one wish for this toy, and has he brought it (a given wish)? */
  _wished(a, id) { const w = a && this.game.wishes?.of(a); return !!(w && w.kind === 'play' && w.item === id && w.given); }

  /**
   * The toy he brought for a wish is about to be played with (it has come down, somebody is called): the wish pays now,
   * so the one that wished for it is free to play (together.js leaves those with a wish alone), and the game itself pays
   * nothing more for 30 s (one star for one thing he did, not a wish star and a play star). Returns true if it paid.
   */
  _granted(toy, id, fan) {
    if (!this._wished(fan, id)) return false;
    this.game.wishes.did(fan, 'play', id);
    if (fan.emote) { fan.emote.end?.(fan); fan.emote = null; } fan.emoteQueue.length = 0; fan.say('happy'); // (its cheer is to go and play: the stars fly, and off it goes)
    toy.byChild = false; toy.paidAt = this.game.time;
    return true;
  }

  /** He did it (brought it, flicked it): the next game with it pays, unless a game paid in the last 30 s (no star farm). */
  _byChild(b) { const G = this.game; if (G.time - (b.paidAt ?? -1e9) > 30) { b.byChild = true; b.byAt = G.time; } }

  /** How hard to send the big ball for it to bounce and roll `dist` metres (worked out with its own flight: bigStep). */
  bigSpeed(dist, up = 3) {
    const reach = (s) => {
      const p = new V3(0, BIGBALL_R, 0), v = new V3(s, up, 0);
      for (let t = 0; t < 10; t += 1 / 30) { bigStep(p, v, 1 / 30); if (p.y <= BIGBALL_R + 1e-3 && Math.abs(v.x) < 0.05) break; }
      return p.x;
    };
    let lo = 0.2, hi = 12;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (reach(m) < dist) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /**
   * His flick on the big ball (Game._flick): it bounces off the way the finger went, `share` of the park's depth (a tap is
   * a short push). A game of pass goes on with it (whoever is nearer gets it); else somebody comes to play once it is down.
   */
  flickBigBall(dx, dz, share) {
    const G = this.game, b = this.bigballs[0];
    if (!b || b.gone) return null;
    const up = 2.4 + share * 1.6;
    b.roll(dx, dz, this.bigSpeed(2 * G.world.bounds.rz * share * 0.85, up), up);
    b.claimedBy = null; b.flicks++;
    this._byChild(b);
    G.audio.sfx('bigboing', { gain: 0.8 });
    this._out(b);
    const g = G.together?.game;
    if (g && !g.done && g.ball === b) g.flicked?.(); // (a flick keeps the game going)
    else b.wantPlay = { fan: null, at: G.time };
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = b.pos; a.lookTime = 2.5; }
    return b;
  }

  /** Somebody comes to play with the big ball (he brought or flicked it): a game of pass if two can, else one alone. */
  _bigCall(b, fan = null) {
    const G = this.game;
    if (!b || b.gone || b.user || b.claimedBy || G.mode !== 'play' || G.night) return null;
    this._granted(b, 'bigball', fan); // (the one that wished for it: paid now, and it plays first)
    const g = G.together?.childPass?.(b, fan);
    if (g) return g.players;
    const free = G.actors.filter((a) => this._kiteFree(a));
    const a = fan && free.includes(fan) ? fan : free.reduce((m, o) => (!m || o.distTo(b.pos) < m.distTo(b.pos) ? o : m), null);
    if (!a) return null;
    return startBallPlay(a, b, { big: true }) ? [a] : null;
  }

  /** Now and then a dinosaur with nothing to do plays with the big ball by itself (Actor.think). It pays nothing. */
  goBigBall(a) {
    const b = this.bigballs[0], G = this.game;
    if (!b || b.gone || b.user || b.claimedBy || !b.still || b.wantPlay || G.mode !== 'play' || G.night || G.wishes.of(a) || !this._kiteFree(a) || (this.bigT ?? 0) > G.time || Math.random() > 0.3 || a.distTo(b.pos) > 9) return false;
    this.bigT = G.time + rand(40, 80);
    b.byChild = false;
    return startBallPlay(a, b, { big: true });
  }

  // ------------------------------------------------------------ the sandpit
  /** The sandpit out of the toy box: it drops onto the grass (at pos, or a spot in the front half), and a dinosaur comes to dig (the fan first). */
  spawnSand(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = this._sandAt(pos ? pos.clone() : new V3(rand(-B.rx * 0.3, B.rx * 0.3), 0, rand(-B.rz * 0.05, B.rz * 0.35)));
    let s = this.sandpits[0];
    if (s) { for (const a of [...s.diggers]) this._sandOff(s, a); s.drop(p); } else { s = new SandPit(this, p); this.sandpits.push(s); }
    s.byChild = false; this._sandBy(s); s.wantDig = true; s.fan = fan;
    if (this._wished(fan, 'sandpit')) s.byChild = false; // (the wish pays for it: Items._granted when it lands)
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = s.pos; a.lookTime = 2.5; }
    this._out(s);
    return s;
  }

  /** Where the sandpit lies when it is put at p: off things that stand in the park, and off a puddle (SandPit._under; puddles keep off it too). */
  _sandAt(p) {
    const G = this.game;
    this.clearSpot(p, SAND_W * 0.6, SAND_W * 0.62, 'sandpit', true);
    for (const q of G.weather?.puddles ?? []) {
      const min = 1.1 * (q.k ?? 1) + SAND_W * 0.72, dx = p.x - q.pos.x, dz = p.z - q.pos.z, d = Math.hypot(dx, dz);
      if (d < min) { p.x = q.pos.x + (d > 1e-3 ? dx / d : 0) * min; p.z = q.pos.z + (d > 1e-3 ? dz / d : 1) * min; G.world.clamp(p, SAND_W * 0.62); }
    }
    return p;
  }

  /**
   * A tap on the sandpit (at: where on it). Always an answer: sand flies up at the finger with a soft scoop. By day a little
   * find pops up out of the sand (at most one every 1.5 s, so mashing is fine) and, if nobody digs yet, the nearest free
   * dinosaur trots over to dig (that pays, once: Items._sandDig). At night only a soft puff: nobody comes, nothing is found.
   */
  tapSand(s, at = null) {
    const G = this.game;
    if (!s || s.gone) return false;
    const W = SAND_W / 2 - 0.3, p = at ? new V3(clamp(at.x, s.pos.x - W, s.pos.x + W), 0, clamp(at.z, s.pos.z - W, s.pos.z + W)) : s.pos.clone(); // (a tap just beside it: on its edge)
    p.y = SAND_Y + 0.04;
    s.idle = 0; s.wob = 0.6;
    this.sandTaps = (this.sandTaps ?? 0) + 1; // (tests)
    const now = performance.now(), loud = now - (this.sandSfxAt ?? -1e9) > 120; // (mashing: one scoop sound every 0.12 s at most)
    if (loud) this.sandSfxAt = now;
    if (G.night) { G.fx.puff(p, 3, 0xe9dfc4, 0.35); if (loud) G.audio.sfx('sand', { gain: 0.35 }); return true; } // (the park sleeps: a soft puff, nothing more)
    const bather = s.diggers.find((a) => a.dig?.bath && a.state === 'dig');
    if (bather) { // a tap on the bathing Ankylosaurus (or on its sand): sand flies off it, and it wiggles and giggles
      bather.dig.wig = 0.5; if (bather.sayCool <= 0) bather.say('giggle');
      p.set(bather.dig.spot.x, SAND_Y + 0.3, bather.dig.spot.z);
    }
    G.fx.burst('crumb', p, 18, { speed: 1.4, up: 3.5, gravity: -8, life: 0.85, size: 0.16, spread: bather ? 0.6 : 0.18, colors: SAND_HEX });
    G.fx.ripple(p, 0xc08f48, 0.9); // (a ring in the sand where the finger went)
    if (loud) G.audio.sfx('sand');
    if (s.phase === 'drop') { s.wantDig = true; this._sandBy(s); return true; }
    if (!s.diggers.length) s.friendAsked = false; // (a new dig: a friend may come once)
    if (G.time - s.findAt >= 1.5) this._find(s, p);
    if (!s.diggers.length) { // (a dig he caused pays once in 30 s: no star farm by tapping again)
      const was = [s.byChild, s.byAt];
      this._sandBy(s);
      if (!this._sandCall(s)) [s.byChild, s.byAt] = was;
    }
    else if (s.diggers.length === 1 && !s.friendAsked) { s.friendAsked = true; if (this.sandFriend ?? Math.random() < 0.25) this._sandFriend(s); } // (asked once a dig, not at every tap)
    return true;
  }

  /** He did it (brought it, tapped it): the next dig pays, unless a dig paid in the last 30 s. */
  _sandBy(s) { const G = this.game; if (G.time - s.paidAt > 30) { s.byChild = true; s.byAt = G.time; } }

  /** A little find pops up out of the sand at p, with a sparkle (never the same one twice in a row). */
  _find(s, p) {
    const G = this.game;
    s.findAt = G.time;
    const kind = pick(FINDS.filter((k) => k !== s.last));
    s.last = kind;
    const mesh = makeItemMesh(kind);
    mesh.rotation.order = 'YXZ'; // (turned to face him first, then tipped up towards him: FIND_POSE)
    mesh.position.set(p.x, SAND_Y - 0.25, p.z); mesh.scale.setScalar(0.01);
    G.scene.add(mesh);
    s.finds.push({ mesh, kind, at: p.clone(), t: 0, ry: Math.atan2(G.camera.position.x - p.x, G.camera.position.z - p.z) + rand(-0.15, 0.15) });
    G.fx.sparkle(p.clone().setY(SAND_Y + 0.6), 6, 0.3);
    G.audio.sfx('find', { delay: 0.08 });
    this.found = (this.found ?? 0) + 1; // (tests)
  }

  /** The nearest free dinosaur (the fan, or one that wishes for the sandpit, first) comes to dig; now and then a friend comes too. Returns it, or null. */
  _sandCall(s, fan = null) {
    const G = this.game;
    if (!s || s.gone || s.phase === 'drop' || G.mode !== 'play' || G.night) return null;
    const free = G.actors.filter((a) => this._kiteFree(a));
    const wish = free.find((a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === 'sandpit'; });
    const a = fan && free.includes(fan) ? fan : wish ?? free.reduce((m, o) => (!m || o.distTo(s.pos) < m.distTo(s.pos) ? o : m), null);
    if (!a || !this._sandSend(s, a)) return null;
    s.friendAsked = true;
    if (this.sandFriend ?? Math.random() < 0.35) this._sandFriend(s);
    return a;
  }

  /** A friend comes and digs beside the one digging (nearby, free, and there is room on another side). */
  _sandFriend(s) {
    const G = this.game;
    if (s.diggers.length !== 1) return null;
    const f = G.actors.filter((a) => this._kiteFree(a) && a.distTo(s.pos) < 9).reduce((m, o) => (!m || o.distTo(s.pos) < m.distTo(s.pos) ? o : m), null);
    return f && this._sandSend(s, f) ? f : null;
  }

  /**
   * Where this one digs: its mouth over the sand (the eat pose reaches `reach` in front of its feet), on a side of the pit
   * that is inside the park, clear of things and of the other digger; rather behind the pit, so it faces him. An
   * Ankylosaurus alone may take a sand bath instead: in the middle of it, rolling from side to side (favourites.js).
   */
  _sandSpot(s, a) {
    const G = this.game, other = s.diggers.find((o) => o !== a && o.dig);
    if (other?.dig.bath) return null; // (a sand bath is for one)
    if (a.data.sp === 'ankylosaurus' && !other && (this.sandBath ?? Math.random() < 0.6)) {
      // the bath: lying across the picture (side on to him, the long way of it), its body over the middle of the sand
      const toCam = Math.atan2(G.camera.position.x - s.pos.x, G.camera.position.z - s.pos.z), face = toCam + (a.pos.x < s.pos.x ? Math.PI / 2 : -Math.PI / 2);
      const off = a.sepOff * 0.5, spot = new V3(s.pos.x - Math.sin(face) * off, 0, s.pos.z - Math.cos(face) * off);
      return { spot, mouth: s.pos.clone(), face, bath: true };
    }
    let best = null, bs = -1e9;
    const from = Math.atan2(a.pos.x - s.pos.x, a.pos.z - s.pos.z);
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2, dx = Math.sin(ang), dz = Math.cos(ang);
      const mouth = new V3(s.pos.x + dx * 0.32, 0, s.pos.z + dz * 0.32);
      const spot = mouth.clone().addScaledVector(_v.set(dx, 0, dz), Math.max(0.25, a.reach));
      const off = G.world.clamp(spot.clone(), a.radius * 0.6).distanceTo(spot);
      let sc = -off * 6 + Math.cos(ang - from) * 0.8 - dz * 0.6; // (near its own side; behind the pit: it faces him)
      if (other) sc -= Math.max(0, 1.6 - Math.abs(Math.atan2(Math.sin(ang - other.dig.ang), Math.cos(ang - other.dig.ang)))) * 3; // (the other side from its friend)
      for (const o of this._solids()) if (Math.hypot(spot.x - o.pos.x, spot.z - o.pos.z) < o.radius + a.radius * 0.6) sc -= 4;
      if (sc > bs) { bs = sc; best = { spot: G.world.clamp(spot, a.radius * 0.6), mouth, face: Math.atan2(-dx, -dz), ang, bath: false }; }
    }
    return best;
  }

  _sandSend(s, a) {
    const D = this._sandSpot(s, a);
    if (!D) return false;
    s.diggers.push(a); a.toy = s; a.dig = D;
    a.stop();
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    a.lookTarget = D.mouth; a.lookTime = 3;
    a.say('chirp');
    a.goTo(D.spot, { run: a.distTo(D.spot) > 3, arrive: 0.2, state: 'tosand', then: () => this._sandDig(s, a) });
    return true;
  }

  /** This one stops digging (done, or taken away): it lets go of the sandpit. */
  _sandOff(s, a) {
    const i = s.diggers.indexOf(a);
    if (i >= 0) s.diggers.splice(i, 1);
    if (a.toy === s) a.toy = null;
    a.dig = null;
    if ((a.state === 'tosand' || a.state === 'dig') && !a.removed) { a.stop(); a.setState('idle'); a.idleFor = 0.6; }
  }

  /** At its spot: it digs. The first dig he caused (a tap or bringing it, in the last 30 s) pays, once. */
  _sandDig(s, a) {
    const G = this.game;
    if (s.gone || a.toy !== s || !s.diggers.includes(a) || !a.dig || G.night) { this._sandOff(s, a); return; }
    a.setState('dig'); a.faceTo = a.dig.face; a.dig.F = { t: 0, done: {}, it: { pos: s.pos, wob: 0 } };
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.25);
    if (s.byChild) { s.byChild = false; if (G.time - s.byAt < 30) { s.paidAt = G.time; if (!G.wishes.did(a, 'play', 'sandpit')) a.reward('play', 1, 36); } } // (what he did pays once; one that digs by itself is watched)
    this.digs = (this.digs ?? 0) + 1; // (tests)
  }

  /** Called by Actor._behave in the states 'tosand' (on its way) and 'dig' (digging, or a sand bath). */
  sandStep(a, dt, P) {
    const G = this.game, s = a.toy, D = a.dig;
    P.tailWag = 1;
    if (!s || s.gone || s.type !== 'sandpit' || !D || !s.diggers.includes(a)) { if (s?.type === 'sandpit') this._sandOff(s, a); else { a.toy = null; a.dig = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; } return; }
    if (a.state === 'tosand') { if (a.stateT > 12) this._sandOff(s, a); return; }
    a.target = null;
    a.pos.x += (D.spot.x - a.pos.x) * Math.min(1, dt * 4); a.pos.z += (D.spot.z - a.pos.z) * Math.min(1, dt * 4);
    if (a.stateT < 1.2 && a.faceTo != null) return; // (turning to the sand first)
    const F = D.F, t = F.t;
    F.t += dt;
    if (D.bath) { // the Ankylosaurus's sand bath: its wallow (favourites.js), in sand, sunk in it a little, and it comes out clean
      a.hopY = -0.1 * Math.min(1, t / 0.3) * (t < 4.2 ? 1 : Math.max(0, 1 - (t - 4.2) / 0.3));
      if (t > 0.6 && t < 4 && (D.sprayT = (D.sprayT ?? 0) - dt) < 0) { // the sand flies off its back, twice a second
        D.sprayT = 0.5;
        G.fx.burst('crumb', _w.set(D.spot.x, SAND_Y + 0.4, D.spot.z), 10, { speed: 1.5, up: 4, gravity: -8, life: 0.9, size: 0.15, spread: a.radius * 0.8, colors: SAND_HEX });
        s.wob = Math.max(s.wob, 0.3);
      }
      if (D.wig > 0) { D.wig -= dt; a.hopY += 0.2 * Math.sin(Math.PI * Math.max(0, D.wig) / 0.5); P.wiggle = 1; P.tailWag = 1; } // (his tap: a happy wriggle)
      if (!G.favourites.wallow(a, F, dt, P, { colors: SAND_HEX, ripple: 0xe9cf8c })) return;
    } else {
      const reach = a.data.sp === 'brachiosaurus'; // (the long neck reaches down as it does to eat, no shaking)
      if (t < 2.9) {
        P.headDown = Math.min(1, t / 0.35) * (reach ? 1 : 0.9);
        if (!reach && t > 0.35) P.shake = 0.4;
        if (reach && t > 0.35) { P.jaw = 0.15 + 0.15 * Math.sin(t * 9); P.lookPitch = 0.08 * Math.sin(t * 4.5); }
        P.tailLift = 0.6;
        if (t > 0.35 && (D.sprayT = (D.sprayT ?? 0) - dt) < 0) { // the sand flies: thrown back over a shoulder in an arc, as a dog digs
          D.sprayT = 0.3;
          const side = (D.n ?? 0) % 2 ? 0.7 : -0.7, h = a.heading + Math.PI + side; // (behind it, one side and then the other)
          G.fx.burst('crumb', sandAt(a), 10, { speed: 2.4, up: 3.4, gravity: -8, life: 0.85, size: 0.14, spread: 0.15, colors: SAND_HEX, dir: { x: Math.sin(h), z: Math.cos(h) }, cone: 0.35 });
          if ((D.n = (D.n ?? 0) + 1) % 2) G.audio.sfx('sand', { gain: 0.45 });
          s.wob = Math.max(s.wob, 0.25);
        }
        return;
      }
      if (!F.done.up) { // something down there: up it pops beside its nose, and it is delighted
        F.done.up = true;
        if (G.time - s.findAt >= 1.5) { const m = sandAt(a); m.x += (s.pos.x - m.x) * 0.25; m.z += (s.pos.z - m.z) * 0.25; this._find(s, m); }
        a.say('happy'); G.fx.hearts(a.bubbleAnchor(), 1);
      }
      P.headDown = Math.max(0, 0.9 - (t - 2.9) * 3); P.jaw = 0.3; P.tailWag = 1; P.lidL = 0.6;
      if (t < 3.7) return;
    }
    this._sandOff(s, a);
    a.idleFor = 2; a.faceCamera(); a.play(Math.random() < 0.5 ? 'hop' : 'cheer', true);
  }

  /** Now and then a dinosaur with nothing to do goes and digs in the sandpit by itself (Actor.think). It pays nothing. */
  goSand(a) {
    const s = this.sandpits[0], G = this.game;
    if (!s || s.gone || s.phase === 'drop' || s.diggers.length || G.mode !== 'play' || G.night || G.wishes.of(a) || !this._kiteFree(a) || (this.sandT ?? 0) > G.time || Math.random() > 0.25 || a.distTo(s.pos) > 10) return false;
    this.sandT = G.time + rand(50, 90);
    s.byChild = false;
    return this._sandSend(s, a);
  }

  // ------------------------------------------------------------ the seesaw (world/seesaw.js; its game: together.js GAMES.seesaw)
  /**
   * The seesaw out of the toy box: it drops in (near the one that wished for it), grown to fit a likely rider, and once it
   * stands there two of about the same size come and ride it, or one alone sits at the low end and he is the other rider
   * (a tap on it pushes the empty end down). Brought by him: the first ride pays (once). Already out: it drops in again there.
   */
  spawnSeesaw(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.25, B.rx * 0.25), 0, rand(-B.rz * 0.1, B.rz * 0.3));
    let s = this.seesaws.find((x) => !x.gone); // (not one just sent home: it leaves the list next frame)
    if (s) { if (s.user) G.together?.end?.('toy'); s.unboardAll(); s.pos.copy(p); } else { s = new Seesaw(this, p); this.seesaws.push(s); }
    s.drop(p);
    s.fitGuess(fan && !fan.asleep ? fan : null); // (its size for a likely rider, and a spot with room for it: it lands fitting)
    s.warm = G.actors.filter((a) => !a.removed); // (everybody else's seat size, one a frame while it drops in)
    s.yaw = s._yawAt(s.pos);
    this._byChild(s);
    s.wantPlay = { fan, at: G.time }; s.fan = fan;
    if (this._wished(fan, 'seesaw')) s.byChild = false; // (the wish pays for it: Items._granted when they are called)
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = s.pos; a.lookTime = 2.5; }
    this._out(s);
    return s;
  }

  /**
   * A tap on the seesaw (at: where). Always an answer: the empty end bobs with a boing. One rides alone: it is his push (the
   * empty end goes down, up the rider goes). A pair rides: the one at the bottom pushes off now. Nobody on it: two come to
   * ride, or one, and the first ride he caused pays (once in 30 s).
   */
  tapSeesaw(s, at = null) {
    const G = this.game;
    if (!s || s.gone) return false;
    s.idle = 0; s.wob = 1;
    this.seesawTaps = (this.seesawTaps ?? 0) + 1; // (tests)
    const now = performance.now(), loud = now - (this.seesawSfxAt ?? -1e9) > 120; // (a mashing hand: one sound every 0.12 s at most)
    if (loud) { this.seesawSfxAt = now; G.audio.sfx('boing', { gain: 0.45 }); }
    if (at) G.fx.stars(_v.copy(at).setY(0.3), 2);
    const g = s.user;
    if (g && !g.done) { G.together?.seesawPush?.(g, false); return true; }
    if (G.night || G.mode !== 'play') return true;
    if (s.waitT > 0) return true; // (already waiting a moment for a pair to come free: a mashing hand never puts that off)
    const was = [s.byChild, s.byAt];
    this._byChild(s);
    if (!this._seesawCall(s, null) && !s.waitT) [s.byChild, s.byAt] = was; // (nobody came: the next tap may still pay)
    return true;
  }

  /** Somebody comes to ride the seesaw (he brought or tapped it): two if two can, else one alone (after up to 3 s for a pair). */
  _seesawCall(s, fan = null, wait = true) {
    const G = this.game;
    s.waitT = 0;
    if (!s || s.gone || !s.landed || s.user || G.mode !== 'play' || G.night) return null;
    this._granted(s, 'seesaw', fan); // (the one that wished for it: paid now, and it rides first)
    const g = G.together?.childSeesaw?.(s, fan);
    if (g) { s.fan = null; return g.players; }
    // nobody free for a pair this very moment (one finishing a little move): it waits up to 3 s for a pair (Seesaw.update
    // asks again), and only then one comes alone, asking for that up to 4 s more. (The fan never waits: it rides now, alone if it must.)
    if (wait && !(fan && G.together?.free?.(fan)) && G.together?.couldSeesaw?.()) { s.waitT = SEE.wait; s.askT = 0.3; s.fan = fan; return null; }
    const free = G.actors.filter((x) => G.together?.free?.(x));
    const a = fan && free.includes(fan) ? fan : free.reduce((m, o) => (!m || o.distTo(s.pos) < m.distTo(s.pos) ? o : m), null);
    s.fan = null;
    if (!a) return null;
    const solo = G.together?.soloSeesaw?.(s, a);
    return solo ? solo.players : null;
  }

  /** Before the dinosaurs move (Game.step): the seesaw rocks first, so a rider is drawn where its tub is this frame. */
  early(dt) { for (const s of this.seesaws) if (!s.gone && !s.held) s.step(dt); }

  // ------------------------------------------------------------ the toy cap (#107)
  /** The toys lying in the park (bubbles and music are moments, not things). */
  toysOut() { return [...this.balls, ...this.frisbees, ...this.sticks, ...this.tramps, ...this.drums, ...this.kites, ...this.ropes, ...this.bigballs, ...this.sandpits, ...this.seesaws, ...this.sprinklers, ...this.hoops, ...this.pinsets, ...this.pits].filter((t) => !t.gone); }

  /** Is this toy out in the park? (The toy pocket shows those with the "on" fill, like a worn hat.) */
  isOut(id) { return this.toysOut().some((t) => t.type === id); }

  /** A toy was taken out (or thrown again): the newest one, and the cap is looked at once it has landed. */
  _out(t) { this.newest = t; this.capT = this.capWait = 0; }

  /** Still in the air (the ball, the frisbee)? */
  _air(t) { return !!t.vel && t.pos.y > (t.type === 'frisbee' ? FRIS.h : t.radius) + 0.05; }

  /**
   * Is this toy being played with, or wished for? Then it never goes home: carried, chased, a dinosaur on it or on its
   * way to it, in the air, still rolling, under a finger, or the picture in a wish bubble.
   */
  _inUse(t) {
    const G = this.game;
    if (t.held || t.carrier || t.claimedBy || t.puppet || t.user || t.visitor || t.thrown || t.flying || t.landed === false || t.beatT > 0) return true;
    if (t.spinning || t.sprayT > 0 || t.runners?.length) return true; // (the hula hoop spun, the sprinkler on or run through: world/gifttoys.js)
    if (t.diggers?.length || t.finds?.length || t.wantPlay || t.waitT > 0 || t.ride?.some(Boolean)) return true; // (the sandpit: somebody digs, a find is up; the big ball: somebody is about to come)
    if (t.vel && (t.vel.length() > 0.3 || this._air(t))) return true;
    const tg = G.together?.game; if (tg && !tg.done && (tg.rope === t || tg.ball === t || tg.ss === t)) return true; // (a tug in its happy ending has let go already)
    if (G.actors.some((a) => !a.removed && a.toy === t && PLAYING.includes(a.state))) return true; // (a.toy may be left over from a game that ended)
    if (G.wishes?.list.some((w) => w.kind === 'play' && w.item === t.type)) return true;
    for (const P of G.pointers?.values() ?? []) if (P.kind === t.type || P.toy === t) return true; // (a finger on it, #127)
    return false;
  }

  /**
   * One toy too many: once the newest has landed (and a moment after, cause first), the one left untouched longest that
   * is not in use goes home. If every other one is in use the park holds one more for a while, and the first to be
   * free goes. The big standing ones have a cap of their own.
   */
  _capCheck(dt) {
    const out = this.toysOut(), big = out.filter((t) => t.big || t.type === 'trampoline');
    const over = big.length > BIG_CAP ? big : out.length > TOY_CAP ? out : null;
    if (!over) { this.capT = this.capWait = 0; return; }
    const n = this.newest;
    this.capWait += dt;
    if (n && !n.gone && this.capWait < 4 && (n.landed === false || n.flying || this._air(n))) return; // (the new one lands first)
    if ((this.capT += dt) < 0.6) return;
    let best = null;
    for (const t of over) if (t !== n && !this._inUse(t) && (!best || t.idle > best.idle)) best = t;
    if (best) this.goHome(best);
  }

  /** A toy goes home (#107): it hops, and its picture flies into the toys tile. Never a puff: that means "gone". */
  goHome(t) {
    if (!t || t.gone) return;
    this.hops.push(new Hop(this, t));
    this.game.audio.sfx('pop', { gain: 0.6 });
    t.remove();
    this.homed++;
  }

  // ------------------------------------------------------------ carried and put away like a decoration (#127)
  /** A tap on the trampoline: the mat dips with a boing (every tap gets an answer; a finger that then moves carries it). */
  tapTramp(t) {
    if (!t || t.gone) return false;
    t.bounce(0.8); t.idle = 0;
    this.game.audio.sfx('boing', { gain: 0.6 });
    this.game.fx.stars(_v.copy(t.pos).setY(0.5), 2);
    return true;
  }

  /**
   * A finger picked up one of the toys that stand in the park (CARRY_TOYS), the way it picks up a decoration. Whoever plays
   * with it stops kindly first (Items._letGo). false: it cannot be carried (a loose toy, still dropping in, gone).
   */
  grabToy(t) {
    const G = this.game;
    if (!t || t.gone || t.held || !t.landed || !(CARRY_TOYS.includes(t.type) || TIDY_TOYS.includes(t.type))) return false;
    if (TIDY_TOYS.includes(t.type) && (t.phase !== 'lie' || t.carrier || t.solo || t.hold?.some(Boolean) || t.user)) return false; // (in play: it stays a tap)
    this._letGo(t);
    t.held = true; t.away = false; t.lift = 0; t.holdT = 0; t.idle = 0;
    if (t.type === 'drum') { t.landed = false; t.beatT = 0; const i = G.obstacles?.indexOf(t.ob) ?? -1; if (i >= 0) G.obstacles.splice(i, 1); } // (lands again where he puts it)
    else if (t.type === 'trampoline') { t.landed = false; t.dip = 0; }
    else if (t.type === 'sprinkler') { t.landed = false; t.sprayT = 0; t.pop = 1; }
    else if (t.type === 'bowling' || t.type === 'ballpit') { t.landed = false; t.pop = 1; t.wantPlay = false; }
    else if (t.type === 'sandpit') { t.phase = 'drop'; for (const f of t.finds) G.scene.remove(f.mesh); t.finds = []; t.wob = 0; }
    else if (t.type === 'seesaw') { t.phase = 'drop'; t._obsOff(); t.mv = null; t.land = null; t.wob = 0; }
    else { t.phase = 'drop'; t.pop = 1; } // (the kite, the rope: nothing picks it, calls for it or runs with it while it is in his hand; pop: its size in _hold)
    G.audio.sfx('pop', { gain: 0.5 });
    return true;
  }

  /** Whoever plays with this toy stops (it is picked up): a dinosaur on it hops off, one on its way turns back, happy. */
  _letGo(t) {
    const G = this.game;
    const happy = (a) => { if (a.removed || a.asleep || a.frozen) return; a.stop(); a.setState('idle'); a.idleFor = 1.5; a.faceCamera(); a.play(Math.random() < 0.5 ? 'hop' : 'cheer', true); };
    if (t.type === 'trampoline') {
      t.user = null;
      for (const a of G.actors) if (a.toy === t) { const on = ['tobounce', 'bounce', 'hopoff'].includes(a.state); a.toy = null; a.hopFrom = null; if (on) happy(a); }
    } else if (t.type === 'drum') {
      const a = t.visitor; t.visitor = null;
      if (a && !a.removed && a.state === 'walk') { a.stop(); a.setState('idle'); a.idleFor = 1; }
    } else if (t.type === 'sandpit') {
      t.wantDig = false; t.fan = null;
      for (const a of [...t.diggers]) { const dug = a.state === 'dig'; this._sandOff(t, a); if (dug) happy(a); }
    } else if (t.type === 'seesaw') {
      const tg = G.together?.game;
      if (tg && !tg.done && tg.ss === t) G.together.end('toy'); // (they hop off: Seesaw.unboard, as at night)
      t.unboardAll();
      t.waitT = 0; t.wantPlay = null; t.fan = null; t.user = null;
    } else if (t.type === 'kite') { // (only ever picked up lying: whoever his touch just sent for it turns back)
      const c = t.claimedBy; t.claimedBy = null; t.wantRun = false;
      if (c && c.toy === t && !c.removed) { c.toy = null; if (c.state === 'tokite') { c.stop(); c.setState('idle'); c.idleFor = 1; } }
    } else if (t.type === 'sprinkler') { // (the runners stop where they are, happy)
      for (const a of [...t.runners]) { a.toy = null; a.spr = null; happy(a); }
      t.runners = []; t.fan = null;
    } else if (t.type === 'bowling' || t.type === 'ballpit') { // (whoever is on its way turns back; one in the pit hops out, happy)
      const c = t.claimedBy, u = t.user; t.claimedBy = null; t.user = null; t.fan = null; t.wantPlay = false;
      for (const a of [c, u]) if (a && a.toy === t && !a.removed) { a.toy = null; a.bowl = null; a.pitD = null; happy(a); }
    } else if (t.type === 'hulahoop') { // (whoever his touch just sent for it turns back)
      const c = t.claimedBy; t.claimedBy = null; t.wantPlay = false; t.fan = null;
      if (c && c.toy === t && !c.removed) { c.toy = null; if (c.state === 'tohoop') { c.stop(); c.setState('idle'); c.idleFor = 1; } }
    } else if (t.type === 'tugrope') { // (the same: a tug his touch just started ends before anybody holds it)
      const tg = G.together?.game;
      if (tg && !tg.done && tg.rope === t) G.together.end('toy');
      t.letGo(false); t.tugWait = 0; t.wantPlay = false;
    }
  }

  /** Is somebody playing with this loose toy right now (flying the kite, a tug, one shaking it or on its way)? Then a drag on it stays a tap. */
  playing(t) {
    if (!t || t.gone) return false;
    if (t.type === 'kite') return t.phase !== 'lie' || !!t.carrier || !!t.claimedBy || t.wantRun;
    if (t.type === 'hulahoop') return t.phase !== 'lie' || !!t.claimedBy || !!t.user || t.wantPlay;
    if (t.type === 'tugrope') { const tg = this.game.together?.game; return t.phase !== 'lie' || !!t.user || !!t.solo || !!t.claimedBy || t.tugWait > 0 || !!(tg && !tg.done && tg.rope === t); }
    return false;
  }

  /** …carried over the ground (the finger's spot, kept inside the park). away = over the toy box: it shrinks, it will be put away. */
  carryToy(t, ground, away = false) {
    if (!t?.held) return;
    if (ground) { t.pos.set(ground.x, 0, ground.z); this.game.world.clamp(t.pos, CARRY_MARGIN[t.type] ?? 0.8); }
    if (t.type === 'seesaw') t.yaw = t._yawAt(t.pos);
    t.away = away;
  }

  /** In his hand: it floats a little over the grass with a wobble, where the finger is (Items.update calls this instead of its own). */
  _hold(t, dt) {
    t.holdT += dt;
    t.lift += ((t.held ? 0.45 : 0) - t.lift) * Math.min(1, dt * 10);
    t.pop += ((t.away ? 0.5 : 1) - t.pop) * Math.min(1, dt * 9);
    const o = t.mesh, sq = 1 + Math.sin(t.holdT * 16) * 0.03;
    o.position.set(t.pos.x, t.lift, t.pos.z);
    o.scale.set(t.pop / Math.sqrt(sq), t.pop * sq, t.pop / Math.sqrt(sq));
    if (t.type === 'seesaw') o.rotation.y = t.yaw;
  }

  /**
   * Put down by hand (#237, the owner: "if I drag and drop food from the menu it first shows it under my cursor but when I
   * release it drops from the sky … for drag and drop I expect it to appear under my released cursor"): food or a toy
   * dragged out of a menu and let go over the park, or food given to a dinosaur, starts a hand's height (HAND_Y) over
   * its spot instead of three or four metres up, and lands there at once with its own plop, boing or puff. A tap in the
   * menu still drops it in (it comes from somewhere). The stick and the frisbee are thrown (fetch) and bubbles float up
   * from the spot: those stay as they are. A big toy that did not fit under the finger (the spawn moved it more than
   * a metre and a bit: a seesaw to where it has room) still drops in from above where it went, so he sees where that is
   * (the review of #237). at: the grass under the finger. Returns t.
   */
  byHand(t, at = null) {
    if (!t || t.gone) return t;
    if (at && Math.hypot(t.pos.x - at.x, t.pos.z - at.z) > HAND_FAR) return t;
    if (t instanceof Food || ['trampoline', 'drum', 'sprinkler', 'bowling', 'ballpit'].includes(t.type)) {
      if (!t.landed && t.y > HAND_Y) { t.y = HAND_Y; t.vy = 0; }
    } else if (t.type === 'ball' || t.type === 'bigball') {
      if (t.pos.y > t.radius + HAND_Y) { t.pos.y = t.radius + HAND_Y; t.vel.y = Math.min(t.vel.y, 0); } // (its centre: its bottom a hand's height up)
    } else if (['sandpit', 'seesaw', 'hulahoop'].includes(t.type)) {
      if (t.phase === 'drop' && t.y > HAND_Y) { t.drop(t.pos.clone(), HAND_Y); t.vy = 0; } // (no hop up: drop()'s low start is the hop aside)
    } else if (t.type === 'tugrope') {
      if (t.phase === 'drop' && t.y > HAND_Y) { t.drop(t.pos.clone(), HAND_Y, t.dir.clone()); t.vy = 0; }
    } else if (t.type === 'kite') { // (it still floats down onto the grass like a leaf, from a hand's height)
      if (t.phase === 'drop') { t.k.y = Math.min(t.k.y, HAND_Y + 0.5); t.s.y = Math.min(t.s.y, HAND_Y + 0.2); t.from.k.copy(t.k); t.from.s.copy(t.s); }
    }
    return t;
  }

  /**
   * The finger let go. Over the toy box it is put away (it is still in the toy pocket: nothing is lost); anywhere else it
   * drops onto the grass there, off things that stand in the park (as when it came out of the pocket; the seesaw and the
   * sandpit hop aside by themselves when they still do not fit). Nobody is called and nothing is paid: it was only moved.
   */
  releaseToy(t) {
    if (!t || t.gone || !t.held) return false;
    const G = this.game;
    t.held = false; t.idle = 0;
    if (t.away) { this.putAway(t); return false; }
    const p = t.pos.clone(), from = Math.max(0.05, t.lift);
    if (t.type === 'trampoline' || t.type === 'drum' || t.type === 'sprinkler' || t.type === 'bowling' || t.type === 'ballpit') {
      this.clearSpot(p, { trampoline: 0.85, drum: 0.45, bowling: 0.6, ballpit: PIT_R }[t.type] ?? 0.4, CARRY_MARGIN[t.type], t, true);
      t.pos.copy(p); t.y = from; t.vy = 0; t.quiet = t.type !== 'trampoline'; // (it falls the last bit: a boing, or a soft boom)
    } else if (t.type === 'sandpit') {
      t.drop(this._sandAt(p), from);
    } else if (t.type === 'seesaw') {
      t.drop(p, from); t.lookT = 0.3; // (and if it does not fit there, it hops to where it does: Seesaw.update)
    } else if (t.type === 'kite') { // it floats down onto the grass there, like a leaf
      t.mesh.scale.setScalar(1); // (its own update never sizes it)
      t.pos.copy(this.clearSpot(p, 0.6, 0.8)); t._lay();
      t.from.k.copy(t.pos).setY(from + 0.04); t.from.s.copy(t.spoolAt).setY(from + 0.06); t.from.q.copy(t.groundQ);
      t.k.copy(t.from.k); t.s.copy(t.from.s); t.q.copy(t.groundQ);
      t.phase = 'down'; t.t = 0; t.wantRun = false;
    } else if (t.type === 'hulahoop') { // (it drops there flat; nobody comes: it was only moved)
      t.drop(this.clearSpot(p, HOOP_R + 0.1, CARRY_MARGIN.hulahoop, t, true), from); t.wantPlay = false;
    } else if (t.type === 'tugrope') {
      t.mesh.scale.setScalar(1);
      t.drop(this.clearSpot(p, 0.7, 0.9), from, t.dir.clone()); t.wantPlay = false;
    }
    t.lift = 0;
    this.moved = (this.moved ?? 0) + 1; // (tests)
    return true;
  }

  /** Into the toy box: a puff, as a decoration is tidied away. Its picture is in the toy pocket, to take out again. */
  putAway(t) {
    const G = this.game;
    if (!t || t.gone) return;
    G.fx.puff(t.mesh.position.clone().setY(0.6), 8);
    G.audio.sfx('poof');
    t.remove();
    if (this.newest === t) this.newest = null;
    this.putAways = (this.putAways ?? 0) + 1; // (tests)
  }

  spawnBubbles(pos = null, n = 9) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.4, w.bounds.rx * 0.4), 0, rand(0, w.bounds.rz * 0.5));
    for (let i = 0; i < n && this.bubbles.length < 30; i++) this.bubbles.push(new Bubble(this, new V3(p.x + rand(-0.8, 0.8), 0.5 + rand(0, 1.2), p.z + rand(-0.6, 0.6))));
    for (const a of this.game.actors) {
      if (a.busy) continue;
      a.lookTarget = this.bubbles[this.bubbles.length - 1].pos; a.lookTime = 4;
      if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(0.3, 1.3)); // "ooh, bubbles!"
    }
  }

  /** A bubble for this dinosaur to run after: the nearest one nobody else is chasing. */
  findBubble(actor) {
    let best = null, bd = 1e9;
    for (const b of this.bubbles) {
      if (b.gone || b.age < 0.5 || (b.claimedBy && b.claimedBy !== actor)) continue;
      const d = actor.distTo(b.pos);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  /** Nearest food this actor could care about: liked + free first, else anything unclaimed. */
  findFood(actor) {
    let best = null, bd = 1e9, other = null, od = 1e9;
    for (const f of this.foods) {
      if (f.gone || !f.landed || f.waitT > 0 || (f.claimedBy && f.claimedBy !== actor)) continue;
      if (f.forActor) { if (f.forActor === actor) return f; continue; } // given to somebody: theirs first
      const d = actor.distTo(f.pos);
      if (f.likedBy(actor)) { if (d < bd) { bd = d; best = f; } } else if (d < od) { od = d; other = f; }
    }
    return best ?? other;
  }

  findToy(actor) {
    const b = this.balls[0];
    if (b && !b.gone && b.idle < 12 && !b.thrown && !b.carrier && !b.claimedBy && b.waitT <= 0) return b;
    void actor;
    return null;
  }

  /** Ray pick for touch: returns { kind, item } or null. */
  pick(ray) {
    let best = null, bt = 1e9;
    const test = (item, r, kind, at = item.pos) => {
      _v.subVectors(at, ray.origin);
      const t = _v.dot(ray.direction);
      if (t < 0) return;
      const d2 = _v.lengthSq() - t * t;
      if (d2 < r * r && t < bt) { bt = t; best = { kind, item, t }; }
    };
    for (const b of this.bubbles) if (!b.gone) test(b, b.radius * 1.5 + 0.12, 'bubble');
    for (const b of this.balls) if (!b.gone && !b.carrier) test(b, BALL_PICK, 'ball');
    for (const f of this.frisbees) if (!f.gone && !f.carrier) test(f, 0.62, 'frisbee');
    for (const d of this.drums) if (!d.gone && d.landed) test(d, 0.75, 'drum', _w.copy(d.pos).setY(0.3));
    for (const k of this.kites) if (!k.gone && !k.held) { if (k.phase === 'lie') { test(k, 1.0, 'kite', _w.copy(k.pos).setY(0.1)); test(k, 0.65, 'kite', _w.copy(k.spoolAt).setY(0.1)); } else test(k, 1.1, 'kite', k.k); } // (generous: the sail or the spool; in the air the sail)
    for (const r of this.ropes) if (!r.gone && !r.held) { // (lying: anywhere along it; held in a tug only the middle knot, so a tap on a player is the player's)
      if (r.phase === 'held') test(r, 0.45, 'tugrope', r.midPos);
      else { test(r, 0.8, 'tugrope', _w.copy(r.pos).setY(0.1)); for (const e of r.lie) test(r, 0.5, 'tugrope', _w.copy(e).setY(0.1)); }
    }
    for (const b of this.sticks) if (!b.gone && !b.carrier && !b.flying) test(b, 0.6, 'stick');
    for (const s of this.sprinklers) if (!s.gone && !s.held) test(s, 0.65, 'sprinkler', _w.copy(s.pos).setY(s.y + 0.25)); // (generous: a toddler's finger)
    for (const b of this.pinsets) if (!b.gone && !b.held) { test(b, 0.8, 'bowling', _w.copy(b.pos).setY(b.y + 0.4)); for (let i = 0; i < b.pins.length; i++) test(b, 0.42, 'bowling', b.pinAt(i, _w).setY(b.y + 0.4)); } // (any pin, or the middle: a toddler's finger)
    for (const s of this.pits) if (!s.gone && !s.held && ray.direction.y < -1e-3) { // (flat: anywhere on it, and a hand's width round it)
      const t = (s.y + 0.22 - ray.origin.y) / ray.direction.y;
      if (t > 0 && t < bt && Math.hypot(ray.origin.x + ray.direction.x * t - s.pos.x, ray.origin.z + ray.direction.z * t - s.pos.z) < PIT_R + 0.3) { bt = t; best = { kind: 'ballpit', item: s, t }; }
    }
    for (const h of this.hoops) if (!h.gone && !h.held && h.phase !== 'worn') test(h, HOOP_R + 0.25, 'hulahoop', h.phase === 'solo' ? h.pose.p : _w.copy(h.pos).setY(0.1)); // (worn: a tap on it is a tap on the one spinning it)
    for (const t of this.tramps) if (!t.gone && t.landed) test(t, t.radius + 0.15, 'trampoline', _w.copy(t.pos).setY(0.2)); // (the mat: a boing, and he can carry it, #127)
    for (const b of this.bigballs) if (!b.gone) test(b, b.radius + 0.3, 'bigball');
    for (const p of this.sandpits) if (!p.gone && p.landed && ray.direction.y < -1e-3) { // (flat: anywhere on it, and a hand's width round it)
      const t = (SAND_Y + 0.05 - ray.origin.y) / ray.direction.y, W = SAND_W / 2 + 0.4;
      if (t > 0 && t < bt && Math.abs(ray.origin.x + ray.direction.x * t - p.pos.x) < W && Math.abs(ray.origin.z + ray.direction.z * t - p.pos.z) < W) { bt = t; best = { kind: 'sandpit', item: p, t }; }
    }
    for (const s of this.seesaws) if (!s.gone && s.landed) { // (generous: the tubs, the plank and the stand, a hand's width round each)
      for (let i = 0; i < 2; i++) {
        s.tubAt(i, _w).y += s.D.tubs[i].h * 0.5; test(s, s.D.tubs[i].r + 0.45, 'seesaw', _w);
        const y = _w.y; for (const k of [0.66, 0.33]) if (y > 0.4) { _w.y = y * k; test(s, s.D.tubs[i].r + 0.3, 'seesaw', _w); } // (and under a raised tub, down to the grass: "push it down")
      }
      for (let k = 0; k <= 4; k++) { s.plank.localToWorld(_w.set((k / 4 - 0.5) * 2 * s.D.d, 0, 0)); test(s, s.D.t + 0.4, 'seesaw', _w); }
    }
    for (const f of this.foods) if (!f.gone && f.landed && !f.claimedBy && !f.contested) test(f, 0.5, 'food'); // (the snack they squabble about stays where it is)
    for (const p of this.poops) if (!p.gone && p.phase !== 'fly') test(p, 0.6, 'poop'); // food that lies about can be picked up again
    return best;
  }

  update(dt) {
    // the flower row: it sways, it can hang its heads when it is thirsty, and it blooms when watered (world/garden.js)
    this.droopCur += ((this.droop ?? 0) - this.droopCur) * Math.min(1, dt * 2.5);
    const d = this.droopCur;
    if (this.headMat) this.headMat.color.setRGB(1, 1, 1).lerp(DRY, d * 0.85);
    this.flowers.forEach((f, i) => {
      f.pop += (1 - f.pop) * Math.min(1, dt * 5); f.bloom = Math.max(0, f.bloom - dt * 0.8);
      this.flowerSpot(i, f.m.position);
      f.m.scale.setScalar(0.9 * f.pop * (1 + 0.04 * Math.sin(this.game.time * 2 + i) * (1 - d)));
      f.m.rotation.z = 0.35 * d; f.top.rotation.z = 1.6 * d * (0.85 + 0.15 * Math.sin(i * 2.3)); // the stem leans, the head hangs
      f.top.scale.setScalar((1 + 0.4 * Math.sin(Math.PI * Math.min(1, f.bloom))) * (1 - 0.25 * d));
    });
    for (const list of [this.foods, this.balls, this.bubbles, this.tramps, this.sticks, this.frisbees, this.drums, this.kites, this.ropes, this.bigballs, this.sandpits, this.seesaws, this.sprinklers, this.hoops, this.pinsets, this.pits, this.hops, this.poops]) {
      for (let i = list.length - 1; i >= 0; i--) { if (list[i].held) this._hold(list[i], dt); else list[i].update(dt); if (list[i].gone) list.splice(i, 1); } // (held: in his hand, #127)
    }
    this._capCheck(dt);
    // a toy nobody has touched for a long while goes home to keep the park tidy (the ball after 90 s, the others after 120 s)
    for (const t of this.toysOut()) if (t.idle > (t.type === 'ball' ? 90 : 120) && !this._inUse(t)) this.goHome(t);
  }

  /** Everything goes (the night, another place, a test). keepSand: the sandpit stays (the night: it is a place, and a tap on it at night is a soft puff). */
  clear(keepSand = false) {
    for (const f of this.foods) f.consume();
    for (const b of this.balls) b.remove();
    for (const b of this.bubbles) { b.gone = true; this.game.scene.remove(b.sprite); }
    for (const t of [...this.tramps, ...this.sticks, ...this.frisbees, ...this.drums, ...this.kites, ...this.ropes, ...this.bigballs, ...this.seesaws, ...this.sprinklers, ...this.hoops, ...this.pinsets, ...this.pits, ...(keepSand ? [] : this.sandpits), ...this.hops]) t.remove();
    this.clearPoops();
    this.foods = []; this.balls = []; this.bubbles = []; this.tramps = []; this.sticks = []; this.frisbees = []; this.drums = []; this.kites = []; this.ropes = []; this.bigballs = []; this.seesaws = []; this.sprinklers = []; this.hoops = []; this.pinsets = []; this.pits = []; this.hops = [];
    if (!keepSand) this.sandpits = [];
    if (!this.sandpits.includes(this.newest)) this.newest = null;
  }
}

const _v = new V3(), _w = new V3();
const DRY = new THREE.Color(0xa08a66); // what a thirsty flower's colours fade towards

Object.assign(Items.prototype, GIFT_TOYS); // the sprinkler and the hula hoop (world/gifttoys.js)
Object.assign(Items.prototype, GIFT_TOYS2); // the bowling pins and the ball pit (world/gifttoys2.js)
