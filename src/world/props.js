// Procedural scenery pieces: plants, rocks, hills. Everything is generated in
// code as vertex-coloured geometry so the game ships no model files.
// Builders push triangles into a GeoBuf; one GeoBuf becomes one draw call.
import * as THREE from '../three.js';
import { mulberry32 } from '../dino/skin.js';

const V3 = THREE.Vector3;
const lerp = (a, b, t) => a + (b - a) * t;

/** Triangle soup with per-vertex colour. Non-indexed keeps the code trivial. */
export class GeoBuf {
  constructor() { this.pos = []; this.col = []; this.nor = []; }

  tri(a, b, c, ca, cb = ca, cc = ca, na = null, nb = null, nc = null) {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    if (na) this.nor.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    else {
      const n = new V3().subVectors(b, a).cross(new V3().subVectors(c, a)).normalize();
      this.nor.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    }
  }

  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca) { this.tri(a, b, c, ca, cb, cc); this.tri(a, c, d, ca, cc, cd); }

  /** Append an existing geometry (positions + optional normals) with a transform and flat colour(s). */
  add(geo, matrix, colorFn) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new V3(), nv = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const c = colorFn(v, i);
      v.applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      this.col.push(c.r, c.g, c.b);
      if (n) { nv.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(nv.x, nv.y, nv.z); }
      else this.nor.push(0, 1, 0);
    }
    if (g !== geo) g.dispose();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const C = (hex) => new THREE.Color(hex);
const mix = (a, b, t) => a.clone().lerp(b, t);

/** A single drooping leaf blade / frond with a V-shaped cross-section. */
export function frond(buf, base, dir, up, len, width, droop, colA, colB, segs = 6) {
  const side = new V3().crossVectors(dir, up).normalize();
  let prevL = null, prevM = null, prevR = null, prevC = null;
  const p = base.clone();
  const d = dir.clone().normalize();
  const step = len / segs;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(0.999, u * 0.92 + 0.08)), 0.7);
    const n = new V3().crossVectors(side, d).normalize();
    const L = p.clone().addScaledVector(side, w).addScaledVector(n, w * 0.35);
    const R = p.clone().addScaledVector(side, -w).addScaledVector(n, w * 0.35);
    const M = p.clone();
    const col = mix(colA, colB, u);
    if (prevL) {
      buf.quad(prevL, prevM, M, L, prevC, prevC, col, col);
      buf.quad(prevM, prevR, R, M, prevC, prevC, col, col);
    }
    prevL = L; prevM = M; prevR = R; prevC = col;
    p.addScaledVector(d, step);
    d.y -= droop * step * (0.6 + u);
    d.normalize();
  }
}

export function fern(buf, at, size, rnd, palette) {
  const n = 7 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.5;
    const dir = new V3(Math.cos(a), 1.1 + rnd() * 0.6, Math.sin(a)).normalize();
    frond(buf, at, dir, new V3(0, 1, 0), size * (0.8 + rnd() * 0.4), size * 0.13, 1.5 / size, palette.leafDark, palette.leaf, 5);
  }
}

export function trunk(buf, at, height, r0, r1, lean, col0, col1, segs = 5, radial = 6) {
  let prev = null;
  const top = new V3();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const c = new V3(at.x + lean.x * u * u * height, at.y + height * u, at.z + lean.z * u * u * height);
    const r = lerp(r0, r1, u) * (1 + 0.08 * Math.sin(u * 25));
    const ring = [];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      ring.push(new V3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r));
    }
    const col = mix(col0, col1, u);
    if (prev) for (let j = 0; j < radial; j++) buf.quad(prev.ring[j], prev.ring[j + 1], ring[j + 1], ring[j], prev.col, prev.col, col, col);
    prev = { ring, col };
    top.copy(c);
  }
  return top;
}

/** Cycad / palm: stout trunk with a crown of long fronds. */
export function palm(buf, at, h, rnd, palette) {
  const lean = new V3((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5);
  const r0 = h * 0.09 + 0.08, r1 = h * 0.06 + 0.05;
  const top = trunk(buf, at, h, r0, r1, lean, palette.bark, palette.barkLight);
  const n = 9 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
    const dir = new V3(Math.cos(a), 0.55 + rnd() * 0.5, Math.sin(a)).normalize();
    frond(buf, top, dir, new V3(0, 1, 0), h * (0.55 + rnd() * 0.25) + 0.6, 0.16 + h * 0.03, 0.55, palette.leafDark, palette.leaf, 6);
  }
  return { at, h, lean, r0, r1 }; // (its trunk: something can cling to it, world/sights.js)
}

/** Tree fern (the jungle, #114): a thin, dark, shaggy trunk and an umbrella of long arching fronds, lighter at the tips. */
export function treefern(buf, at, h, rnd, palette) {
  const lean = new V3((rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3);
  const r0 = h * 0.06 + 0.07, r1 = h * 0.045 + 0.05;
  const top = trunk(buf, at, h, r0, r1, lean, palette.bark, palette.barkLight, 5, 6);
  const n = 12 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.3;
    const dir = new V3(Math.cos(a), 0.35 + rnd() * 0.35, Math.sin(a)).normalize();
    frond(buf, top, dir, new V3(0, 1, 0), h * (0.45 + rnd() * 0.15) + 0.5, 0.2 + h * 0.035, 0.75, palette.leafDark, palette.leaf, 7);
  }
  // a tight curl of new fronds in the middle
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rnd();
    frond(buf, top, new V3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), new V3(1, 0, 0), h * 0.16 + 0.15, 0.06, 2.4, palette.leaf, palette.leafDark, 4);
  }
  return { at, h, lean, r0, r1 };
}

/** Giant elephant-ear leaves (the jungle): a clump of wide, short leaves on stalks, nodding outwards. */
export function bigleaf(buf, at, size, rnd, palette) {
  const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.5;
    const out = new V3(Math.cos(a), 0, Math.sin(a));
    const stalk = at.clone().addScaledVector(out, size * 0.1);
    const h = size * (0.55 + rnd() * 0.35);
    const top = new V3(at.x + out.x * size * 0.3, at.y + h, at.z + out.z * size * 0.3);
    buf.quad(stalk, stalk.clone().add(new V3(0.02, 0, 0.02)), top.clone().add(new V3(0.02, 0, 0.02)), top, palette.leafDark);
    const dir = new V3(out.x, 0.55 + rnd() * 0.3, out.z).normalize();
    frond(buf, top, dir, new V3(0, 1, 0), size * (0.75 + rnd() * 0.3), size * (0.32 + rnd() * 0.1), 1.6 / size, palette.leafDark, palette.leaf, 6);
  }
}

/** Conifer made of stacked, slightly irregular cone tiers (araucaria-like). */
export function conifer(buf, at, h, rnd, palette) {
  const top = trunk(buf, at, h * 0.95, h * 0.05 + 0.06, 0.03, new V3(), palette.bark, palette.barkLight, 3, 5);
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1);
    const y = at.y + h * lerp(0.28, 0.9, u);
    const r = h * lerp(0.3, 0.08, u);
    const hh = h * 0.24;
    const seg = 8;
    const apex = new V3(at.x, y + hh, at.z);
    const colA = mix(palette.pineDark, palette.pine, u), colB = mix(palette.pine, palette.leaf, 0.3 + rnd() * 0.3);
    for (let j = 0; j < seg; j++) {
      const a0 = (j / seg) * Math.PI * 2, a1 = ((j + 1) / seg) * Math.PI * 2;
      const r0 = r * (0.88 + rnd() * 0.24), r1 = r * (0.88 + rnd() * 0.24);
      const p0 = new V3(at.x + Math.cos(a0) * r0, y - hh * 0.15, at.z + Math.sin(a0) * r0);
      const p1 = new V3(at.x + Math.cos(a1) * r1, y - hh * 0.15, at.z + Math.sin(a1) * r1);
      buf.tri(p1, p0, apex, colA, colA, colB);
      buf.tri(p0, p1, new V3(at.x, y, at.z), colA);
    }
  }
  return top;
}

const icoCache = new Map();
function ico(detail) {
  if (!icoCache.has(detail)) icoCache.set(detail, new THREE.IcosahedronGeometry(1, detail));
  return icoCache.get(detail);
}

/** Lumpy flat-shaded rock. */
export function rock(buf, at, size, rnd, colA, colB) {
  const g = ico(1).clone();
  const p = g.attributes.position;
  const seed = rnd() * 100;
  const v = new V3();
  // displace along a cheap hash so shared corners stay welded
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(v.x * 12.9 + seed) * Math.cos(v.y * 7.3 + seed * 1.7) * Math.sin(v.z * 9.1 + seed * 0.3);
    v.multiplyScalar(1 + h * 0.28);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal');
  const m = new THREE.Matrix4().compose(new V3(at.x, at.y + size * 0.3, at.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)), new V3(size * (0.9 + rnd() * 0.5), size * (0.55 + rnd() * 0.3), size * (0.8 + rnd() * 0.4)));
  // flat normals: GeoBuf.add needs normals, so emit triangles manually
  const a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i).applyMatrix4(m); b.fromBufferAttribute(p, i + 1).applyMatrix4(m); c.fromBufferAttribute(p, i + 2).applyMatrix4(m);
    const t = Math.min(1, Math.max(0, (a.y + b.y + c.y) / 3 / (size * 0.9)));
    buf.tri(a.clone(), b.clone(), c.clone(), mix(colA, colB, t * 0.8 + rnd() * 0.2));
  }
  g.dispose();
}

/** Round leafy bush: a few squashed blobs. */
export function bush(buf, at, size, rnd, palette) {
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const o = new V3(at.x + (rnd() - 0.5) * size, at.y + size * (0.25 + rnd() * 0.3), at.z + (rnd() - 0.5) * size);
    const s = size * (0.45 + rnd() * 0.3);
    const m = new THREE.Matrix4().compose(o, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new V3(s, s * 0.8, s));
    const dark = palette.leafDark, light = palette.leaf;
    buf.add(ico(1), m, (v) => mix(dark, light, Math.min(1, Math.max(0, v.y * 0.5 + 0.55))));
  }
}

export function grassTuft(buf, at, size, rnd, palette) {
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const lean = 0.25 + rnd() * 0.4;
    const b0 = new V3(at.x + Math.cos(a) * 0.04, at.y, at.z + Math.sin(a) * 0.04);
    const tip = new V3(at.x + Math.cos(a) * lean * size, at.y + size * (0.7 + rnd() * 0.5), at.z + Math.sin(a) * lean * size);
    const w = size * 0.09;
    const s = new V3(-Math.sin(a) * w, 0, Math.cos(a) * w);
    buf.tri(b0.clone().add(s), b0.clone().sub(s), tip, palette.grassDark, palette.grassDark, palette.grassLight);
  }
}

export function flower(buf, at, size, rnd, palette, petalCol) {
  const top = new V3(at.x + (rnd() - 0.5) * 0.1, at.y + size, at.z + (rnd() - 0.5) * 0.1);
  const w = size * 0.04;
  buf.quad(new V3(at.x - w, at.y, at.z), new V3(at.x + w, at.y, at.z), new V3(top.x + w, top.y, top.z), new V3(top.x - w, top.y, top.z), palette.grassDark);
  const n = 5;
  const centre = C(0xffd94a);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.8) / n) * Math.PI * 2;
    const r = size * 0.28;
    const p0 = new V3(top.x + Math.cos(a0) * r, top.y + size * 0.06, top.z + Math.sin(a0) * r);
    const p1 = new V3(top.x + Math.cos(a1) * r, top.y + size * 0.06, top.z + Math.sin(a1) * r);
    buf.tri(top, p1, p0, centre, petalCol, petalCol);
  }
}

/** Soft rolling hill / mountain silhouette for the horizon. */
export function hill(buf, at, radius, height, rnd, colLow, colHigh, snow = null, crater = 0) {
  const seg = 14, rings = 5;
  const seed = rnd() * 50;
  const pt = (i, j) => {
    const u = i / rings, a = (j / seg) * Math.PI * 2;
    const rr = radius * (1 - u) * (1 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 5 + seed * 2));
    let y = height * Math.pow(u, 0.8) * (1 + 0.1 * Math.sin(a * 4 + seed + u * 3));
    if (crater && u > 1 - crater) y = height * Math.pow(1 - crater, 0.8) - (u - (1 - crater)) * height * 0.5;
    return new V3(at.x + Math.cos(a) * rr, at.y + y, at.z + Math.sin(a) * rr);
  };
  const colAt = (i) => {
    const u = i / rings;
    if (snow && u > 0.62) return snow;
    return mix(colLow, colHigh, u);
  };
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      buf.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), colAt(i), colAt(i + 1), colAt(i + 1), colAt(i));
    }
  }
}

export function makeRng(seed) { return mulberry32(seed); }
export { C as col };

/**
 * A rubber duck (yellow, an orange beak, two black eyes), about a third of a metre long, facing +x, sitting on y = 0. The
 * sandpit's find (world/items.js) and the duck hat (dino/outfits.js). T: a matrix applied after (where it sits, how big).
 */
const DUCK_ICO = new THREE.IcosahedronGeometry(1, 2);
export function duckInto(b, T = new THREE.Matrix4()) {
  const yel = C(0xffd21f), lite = C(0xffe46a), beak = C(0xff8a1f), eye = C(0x1c1a18);
  const at = (pos, scl, rot = [0, 0, 0]) => T.clone().multiply(new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl)));
  b.add(DUCK_ICO, at([0, 0.1, 0], [0.17, 0.1, 0.12]), (v) => (v.y > 0.4 ? lite : yel));
  b.add(DUCK_ICO, at([-0.13, 0.16, 0], [0.06, 0.07, 0.05], [0, 0, 0.6]), () => yel); // the tail up
  b.add(DUCK_ICO, at([0.11, 0.24, 0], [0.085, 0.085, 0.08]), () => yel);
  b.add(DUCK_ICO, at([0.2, 0.22, 0], [0.055, 0.022, 0.045]), () => beak);
  for (const z of [0.045, -0.045]) b.add(DUCK_ICO, at([0.16, 0.27, z], [0.018, 0.022, 0.015]), () => eye);
}
