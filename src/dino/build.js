// Procedural dinosaur geometry.
//
// buildDino(spec) turns a species description (see species.js) into one skinned
// BufferGeometry plus a bone list and a bag of rig metadata (leg chains for IK,
// eye sockets, outfit anchors...). Nothing here knows about animation – that
// lives in model.js.
//
// Conventions (dino-local space): +Z forward (nose), +Y up, +X is the dino's left.
// Every bone is axis-aligned in the rest pose, so animating = writing small
// delta rotations; a pitch is always a rotation about X.
import * as THREE from '../three.js';
import { MeshBuilder, SKIN, HARD } from './meshbuilder.js';

const V3 = THREE.Vector3;
const DEG = Math.PI / 180;
export const U_BODY = 0.84; // texture U range [0,U_BODY] = tail→neck, [U_BODY,1] = head
/** A dome (#111) is mapped onto the head's texture as seen from above: u along the head as usual, v = 1 − DOME_V × (how far
 * out to the side, × its half-width). skin.js paints the bone into that strip at the top of the head (the skull under the
 * dome is hidden by it). (Mapped by the angle from its top, the sides smeared one column of texels round the dome: rings.) */
export const DOME_V = 0.2;
const BUMP_DENSITY = 5.5; // scale-bump repeats per design unit

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const spow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
const WHITE = [1, 1, 1];
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const COL = {
  ivory: lin(0xf3ead2),
  horn: lin(0xd9c9a3),
  hornDark: lin(0x6b5a45),
  claw: lin(0x3a332d),
  // the inside of a mouth is friendly: light pink, never a dark red that could read as blood
  mouth: lin(0xf6b3b6),
  mouthDark: lin(0xd97f8e),
  tongue: lin(0xf0708f),
};
const LIP = lin(0x3a2420);

function catmull(p0, p1, p2, p3, t) {
  const out = new Array(p1.length);
  const t2 = t * t, t3 = t2 * t;
  for (let i = 0; i < p1.length; i++) {
    out[i] = 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t
      + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
      + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
  }
  return out;
}

/** Smoothly resample a list of equal-length number arrays. Appends the fractional index. */
function sampleCurve(st, sub) {
  const out = [];
  const n = st.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = st[Math.max(0, i - 1)], p1 = st[i], p2 = st[i + 1], p3 = st[Math.min(n - 1, i + 2)];
    for (let k = 0; k < sub; k++) out.push(catmull(p0, p1, p2, p3, k / sub).concat([i + k / sub]));
  }
  out.push(st[n - 1].concat([n - 1]));
  return out;
}

function makeSpine(spec) {
  const sub = 4;
  const st = spec.spine.map((s) => [s[0], s[1], s[2], s[3], s[4] ?? s[3]]);
  const rings = sampleCurve(st, sub).map((r) => ({
    z: r[0], y: r[1], w: Math.max(r[2], 0.004), ht: Math.max(r[3], 0.004), hb: Math.max(r[4], 0.004), f: r[5],
  }));
  let L = 0;
  rings[0].d = 0;
  for (let i = 1; i < rings.length; i++) {
    L += Math.hypot(rings[i].z - rings[i - 1].z, rings[i].y - rings[i - 1].y);
    rings[i].d = L;
  }
  for (let i = 0; i < rings.length; i++) {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)];
    const dz = b.z - a.z, dy = b.y - a.y, l = Math.hypot(dz, dy) || 1;
    rings[i].tz = dz / l; rings[i].ty = dy / l;
    rings[i].s = rings[i].d / L;
  }
  /** Interpolated ring at fractional station index f. */
  const atF = (f) => {
    const x = clamp(f * sub, 0, rings.length - 1);
    const i = Math.min(rings.length - 2, Math.floor(x)), t = x - i;
    const a = rings[i], b = rings[i + 1], o = {};
    for (const k of ['z', 'y', 'w', 'ht', 'hb', 'd', 's', 'tz', 'ty']) o[k] = lerp(a[k], b[k], t);
    const l = Math.hypot(o.tz, o.ty) || 1; o.tz /= l; o.ty /= l;
    return o;
  };
  /** Interpolated ring at normalised arc length s. */
  const atS = (s) => {
    let i = 0;
    while (i < rings.length - 2 && rings[i + 1].s < s) i++;
    const a = rings[i], b = rings[i + 1];
    const t = clamp((s - a.s) / ((b.s - a.s) || 1), 0, 1);
    return atF((i + t) / sub);
  };
  return { rings, L, atF, atS, sub };
}

/** Point on a (super)elliptic ring. theta=0 is the dorsal midline. */
function ringPoint(c, right, up, w, ht, hb, n, th, out) {
  const cx = Math.sin(th), cy = Math.cos(th);
  const x = w * spow(cx, 2 / n);
  const y = (cy >= 0 ? ht : hb) * spow(cy, 2 / n);
  return out.copy(c).addScaledVector(right, x).addScaledVector(up, y);
}

export function buildDino(spec) {
  const mb = new MeshBuilder();
  const spine = makeSpine(spec);
  const X = new V3(1, 0, 0);
  const tmp = new V3();

  // ------------------------------------------------------------------ bones
  const bones = [];
  const B = {};
  const addBone = (name, parent, pos) => {
    bones.push({ name, parent: parent == null ? -1 : B[parent], pos: pos.clone() });
    B[name] = bones.length - 1;
    return B[name];
  };
  const sHip = spine.atF(spec.hip).s;
  const sChest = spine.atF(spec.chest).s;
  const nT = spec.bones.tail, nS = spec.bones.spine, nN = spec.bones.neck;
  const P = (s) => { const r = spine.atS(s); return new V3(0, r.y, r.z); };

  addBone('root', null, new V3(0, 0, 0));
  addBone('hips', 'root', P(sHip));
  const segs = []; // ordered along s: which bone owns which stretch of the tube
  const tailS = [];
  for (let k = 1; k <= nT; k++) tailS.push(sHip - (k * sHip) / (nT + 1));
  for (let k = 1; k <= nT; k++) addBone('tail' + k, k === 1 ? 'hips' : 'tail' + (k - 1), P(tailS[k - 1]));
  for (let k = nT; k >= 1; k--) segs.push({ bone: B['tail' + k], a: k === nT ? 0 : tailS[k], b: tailS[k - 1] });
  const spineS = [];
  for (let i = 1; i <= nS; i++) spineS.push(sHip + (i * (sChest - sHip)) / (nS + 1));
  segs.push({ bone: B.hips, a: tailS[0] ?? 0, b: spineS[0] ?? sChest });
  let prev = 'hips';
  for (let i = 1; i <= nS; i++) {
    addBone('spine' + i, prev, P(spineS[i - 1]));
    segs.push({ bone: B['spine' + i], a: spineS[i - 1], b: spineS[i] ?? sChest });
    prev = 'spine' + i;
  }
  addBone('chest', prev, P(sChest));
  const neckS = [];
  for (let j = 1; j <= nN; j++) neckS.push(sChest + (j * (1 - sChest)) / (nN + 1));
  segs.push({ bone: B.chest, a: sChest, b: neckS[0] ?? 1 });
  prev = 'chest';
  for (let j = 1; j <= nN; j++) {
    addBone('neck' + j, prev, P(neckS[j - 1]));
    segs.push({ bone: B['neck' + j], a: neckS[j - 1], b: neckS[j] ?? 1 });
    prev = 'neck' + j;
  }
  const headJoint = P(1);
  addBone('head', prev, headJoint);
  segs.push({ bone: B.head, a: 1, b: 1 + (1 - sChest) / (nN + 1) });

  const tubeWeights = (s) => {
    let i = segs.findIndex((g) => s <= g.b);
    if (i < 0) i = segs.length - 1;
    const g = segs[i], mid = (g.a + g.b) / 2;
    const other = s >= mid ? segs[i + 1] : segs[i - 1];
    if (!other) return [[g.bone, 1]];
    const om = (other.a + other.b) / 2;
    const t = clamp((s - mid) / (om - mid), 0, 1);
    if (t < 0.001) return [[g.bone, 1]];
    return [[g.bone, 1 - t], [other.bone, t]];
  };

  // ------------------------------------------------------------- body tube
  const M = 18;
  const nSq = spec.sq ?? 2.2;
  let maxR = 0;
  for (const r of spine.rings) maxR = Math.max(maxR, r.w, (r.ht + r.hb) / 2);
  const reps = Math.max(6, Math.round(2 * Math.PI * maxR * BUMP_DENSITY));
  const bodyPart = mb.newPart('body');
  const c = new V3(), up = new V3();
  const bodyRows = [];
  const nRings = spine.rings.length;
  spine.rings.forEach((r, ri) => {
    c.set(0, r.y, r.z); up.set(0, r.tz, -r.ty);
    const w = tubeWeights(r.s);
    const row = [];
    // the last rings shrink so the end of the neck hides inside the skull
    const tuck = ri === nRings - 1 ? 0.5 : ri === nRings - 2 ? 0.85 : 1;
    for (let j = 0; j <= M; j++) {
      const th = (2 * Math.PI * j) / M;
      ringPoint(c, X, up, r.w * tuck, r.ht * tuck, r.hb * tuck, nSq, th, tmp);
      row.push(mb.v(tmp, [r.s * U_BODY, (1 + Math.cos(th)) / 2], [r.d * BUMP_DENSITY, (j / M) * reps], WHITE, w, bodyPart));
    }
    bodyRows.push(row);
  });
  mb.grid(bodyRows);
  {
    const r0 = spine.rings[0], r1 = spine.rings[spine.rings.length - 1];
    const tip = mb.v(new V3(0, r0.y - r0.ty * r0.w * 2, r0.z - r0.tz * r0.w * 2), [0, 0.5], [0, 0], WHITE, tubeWeights(0), bodyPart);
    mb.fan(tip, bodyRows[0], SKIN, true);
    const end = mb.v(new V3(0, r1.y, r1.z), [U_BODY, 0.5], [0, 0], WHITE, [[B.head, 1]], bodyPart);
    mb.fan(end, bodyRows[bodyRows.length - 1]);
  }

  // Helpers shared by the extras below --------------------------------------
  /** Point on the body surface at arc s and angle th (0 = top). */
  const surface = (s, th, lift = 0) => {
    const r = spine.atS(s);
    c.set(0, r.y, r.z); up.set(0, r.tz, -r.ty);
    const p = ringPoint(c, X, up, r.w + lift, r.ht + lift, r.hb + lift, nSq, th, new V3());
    const n = ringPoint(new V3(), X, up, 1 / r.w, 1 / (Math.cos(th) >= 0 ? r.ht : r.hb), 1 / r.hb, 2, th, new V3()).normalize();
    return { p, n, r, up: up.clone(), tan: new V3(0, r.ty, r.tz), w: tubeWeights(s) };
  };

  /** Rigid ellipsoid. basis = [right, up, fwd] unit vectors (optional). */
  const ellipsoid = (center, rx, ry, rz, skin, col, group = HARD, basis = null, uv = [0.5, 0.5], seg = 8, rows = 5) => {
    const part = mb.newPart('ellipsoid');
    const bx = basis ? basis[0] : X, by = basis ? basis[1] : new V3(0, 1, 0), bz = basis ? basis[2] : new V3(0, 0, 1);
    const grid = [];
    for (let i = 0; i <= rows; i++) {
      const ph = (Math.PI * i) / rows;
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const th = (2 * Math.PI * j) / seg;
        tmp.copy(center)
          .addScaledVector(bx, rx * Math.sin(ph) * Math.sin(th))
          .addScaledVector(by, ry * Math.cos(ph))
          .addScaledVector(bz, rz * Math.sin(ph) * Math.cos(th));
        const cc = typeof col === 'function' ? col(i / rows) : col;
        row.push(mb.v(tmp, uv, [j / seg * 2, i / rows * 2], cc, skin, part));
      }
      grid.push(row);
    }
    mb.grid(grid, group);
  };

  /**
   * Tapered, optionally curved spike/horn/claw/tooth.
   * dir = initial direction, bend = vector the tip curls towards.
   */
  const spike = (base, dir, len, rad, skin, colBase, colTip, { bend = null, curl = 0, seg = 6, rings = 4, group = HARD, flat = 1, side = null, uv = [0.5, 0.5], name = 'spike', blunt = false, fade = 1 } = {}) => {
    const part = mb.newPart(name);
    const d = dir.clone().normalize();
    // ring frame: right = sideV, up = d × sideV, so that right × up = d (outward faces)
    let sideV = side ? side.clone() : new V3().crossVectors(Math.abs(d.y) > 0.9 ? X : new V3(0, 1, 0), d);
    sideV.addScaledVector(d, -sideV.dot(d)).normalize();
    const upV = new V3();
    const pos = base.clone();
    const grid = [];
    const step = len / rings;
    for (let i = 0; i < rings; i++) {
      const t = i / rings;
      // blunt = a rounded peg (friendly teeth, toe nails) instead of a needle
      const r = rad * (blunt ? Math.pow(1 - t * t, 0.6) : 1 - t * 0.92) * (i === 0 ? 1.05 : 1);
      upV.crossVectors(d, sideV).normalize();
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const th = (2 * Math.PI * j) / seg;
        tmp.copy(pos).addScaledVector(sideV, Math.sin(th) * r * flat).addScaledVector(upV, Math.cos(th) * r);
        row.push(mb.v(tmp, uv, [j / seg, t], mixc(colBase, colTip, Math.pow(t, fade)), skin, part)); // (fade > 1: the tip colour only near the tip)
      }
      grid.push(row);
      pos.addScaledVector(d, step);
      if (bend && curl) { d.lerp(bend, curl / rings).normalize(); sideV.crossVectors(upV, d).normalize(); }
    }
    mb.grid(grid, group);
    const tip = mb.v(pos, uv, [0.5, 1], colTip, skin, part);
    mb.fan(tip, grid[grid.length - 1], group);
    return pos.clone();
  };

  /**
   * A flat feather: a ribbon from `base` along `dir`, `len` long and `wid` wide across `across`.
   * cols = colours from root to tip (2 or more: bands). Drawn with both windings (two
   * smoothing parts) so it shows from either side; costs 4 triangles per colour step.
   */
  const feather = (base, dir, across, len, wid, skin, cols, { tip = 0.4, root = 0.5, bow = 0 } = {}) => {
    const n = cols.length - 1;
    const pa = mb.newPart('feather'), pb = mb.newPart('feather');
    const d = dir.clone().normalize();
    const a = across.clone().addScaledVector(d, -across.dot(d)).normalize();
    const nrm = new V3().crossVectors(d, a);
    const ra = [], rb = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const w = wid * 0.5 * (i === 0 ? root : i === n ? tip : 1);
      const cen = base.clone().addScaledVector(d, len * t).addScaledVector(nrm, bow * len * 4 * t * (1 - t));
      const l = cen.clone().addScaledVector(a, -w), r = cen.addScaledVector(a, w);
      ra.push([mb.v(l, [0.5, 0.5], [0, t], cols[i], skin, pa), mb.v(r, [0.5, 0.5], [1, t], cols[i], skin, pa)]);
      rb.push([mb.v(l, [0.5, 0.5], [0, t], cols[i], skin, pb), mb.v(r, [0.5, 0.5], [1, t], cols[i], skin, pb)]);
    }
    mb.grid(ra, HARD, false);
    mb.grid(rb, HARD, true);
  };

  // ------------------------------------------------------------------ head
  const H = spec.head;
  const headPitch = (H.pitch ?? 0) * DEG; // + = nose down
  const hf = new V3(0, -Math.sin(headPitch), Math.cos(headPitch)); // skull forward
  const hu = new V3(0, Math.cos(headPitch), Math.sin(headPitch)); // skull up
  const hl = (x, y, z, out = new V3()) => out.copy(headJoint).addScaledVector(X, x).addScaledVector(hu, y).addScaledVector(hf, z);
  const headSkin = [[B.head, 1]];
  const hs = sampleCurve(H.st.map((s) => [s[0], s[1], s[2], s[3] ?? s[2]]), 4)
    .map((r) => ({ t: r[0], w: Math.max(r[1], 0.003), top: Math.max(r[2], 0.003), bot: Math.max(r[3], 0.003) }));
  const hn = H.sq ?? 2.4;
  const hinge = H.mouth.hinge;
  const jawEnd = H.mouth.jawEnd ?? 1;
  const mouthY = (t) => {
    const k = clamp((t - hinge) / (1 - hinge), 0, 1);
    // hook: the upper beak curves down in front of a shorter lower jaw (parrot beak)
    return lerp(H.mouth.y0, H.mouth.y1, k) - (H.mouth.smile ?? 0.02) * Math.sin(Math.PI * k) * H.len - (H.mouth.hook ?? 0) * sstep(jawEnd - 0.06, 1, t) * H.len;
  };
  const cutY = (r) => {
    if (r.t <= hinge) return -r.bot;
    const blend = sstep(0, H.mouth.corner ?? 0.1, r.t - hinge);
    return Math.max(-r.bot, lerp(-r.bot, Math.min(mouthY(r.t), r.top * 0.6), blend));
  };
  const cutTheta = (r, y) => {
    const cth = y >= 0 ? Math.pow(Math.min(1, y / r.top), hn / 2) : -Math.pow(Math.min(1, -y / r.bot), hn / 2);
    return Math.acos(clamp(cth, -1, 1));
  };
  const secPoint = (r, th, wScale = 1) => {
    const cx = Math.sin(th), cy = Math.cos(th);
    return [r.w * wScale * spow(cx, 2 / hn), (cy >= 0 ? r.top : r.bot) * spow(cy, 2 / hn)];
  };
  const headU = (t) => U_BODY + (1 - U_BODY) * clamp(t, 0, 1);
  const K = 14, J = 4;
  const headPart = mb.newPart('head'), palatePart = mb.newPart('palate');
  const jawPart = headPart, floorPart = mb.newPart('mouthfloor'); // jaw shares the skull's smoothing group so the cheek seam vanishes
  const upperRows = [], palateRows = [], jawRows = [], floorRows = [];
  const jawHinge = hl(0, H.mouth.y0, hinge * H.len);
  addBone('jaw', 'head', jawHinge);
  const jawSkin = [[B.jaw, 1]];
  const jawNarrowAt = (t) => lerp(1, H.mouth.narrow ?? 0.9, sstep(hinge + 0.02, hinge + (H.mouth.corner ?? 0.1) + 0.16, t));
  const lipPts = []; // for teeth: [{t, x, y}]
  for (const r of hs) {
    const z = r.t * H.len;
    const yc = cutY(r);
    const thm = cutTheta(r, yc);
    // upper skull arc
    const row = [];
    for (let j = 0; j <= K; j++) {
      const th = -thm + (2 * thm * j) / K;
      const [x, y] = secPoint(r, th);
      row.push(mb.v(hl(x, y, z, tmp), [headU(r.t), (1 + Math.cos(th)) / 2], [z * BUMP_DENSITY, (th / (2 * Math.PI)) * reps], WHITE, headSkin, headPart));
    }
    upperRows.push(row);
    if (r.t >= hinge) {
      const [xc] = secPoint(r, thm);
      const back = 1 - sstep(hinge, hinge + 0.5, r.t);
      const mcol = mixc(COL.mouth, COL.mouthDark, back);
      const prow = [];
      const vault = Math.min(r.top * 0.35, Math.abs(xc) * 0.6);
      for (let j = 0; j <= J; j++) {
        const u = 1 - (2 * j) / J; // +1 → -1
        prow.push(mb.v(hl(xc * u, yc + vault * (1 - u * u), z, tmp), [0.5, 0.5], [0, 0], Math.abs(u) > 0.99 ? LIP : mcol, headSkin, palatePart));
      }
      palateRows.push(prow);
      lipPts.push({ t: r.t, x: Math.abs(xc), y: yc, z, v: (1 + Math.cos(thm)) / 2, vault, yj: yc, xj: Math.abs(xc) });
      // lower jaw
      if (r.t <= jawEnd + 1e-6) {
        const jrow = [], frow = [];
        const nrw = jawNarrowAt(r.t);
        const yj = yc - 0.003 * (1 - nrw) / (1 - (H.mouth.narrow ?? 0.9) + 1e-6);
        for (let j = 0; j <= K; j++) {
          const th = thm + ((2 * Math.PI - 2 * thm) * j) / K;
          const [x, y] = secPoint(r, th, nrw);
          jrow.push(mb.v(hl(x, Math.min(y, yj), z, tmp), [headU(r.t), (1 + Math.cos(th)) / 2], [z * BUMP_DENSITY, (th / (2 * Math.PI)) * reps], WHITE, jawSkin, jawPart));
        }
        const xj = Math.abs(xc) * nrw;
        lipPts[lipPts.length - 1].yj = yj; lipPts[lipPts.length - 1].xj = xj;
        for (let j = 0; j <= J; j++) {
          const u = -1 + (2 * j) / J;
          frow.push(mb.v(hl(xj * u, yj - vault * 0.5 * (1 - u * u), z, tmp), [0.5, 0.5], [0, 0], Math.abs(u) > 0.99 ? LIP : mixc(mcol, COL.mouthDark, 0.25), jawSkin, floorPart));
        }
        jawRows.push(jrow); floorRows.push(frow);
      }
    }
  }
  mb.grid(upperRows);
  mb.grid(palateRows, HARD);
  mb.grid(jawRows);
  mb.grid(floorRows, HARD);
  { // throat: closes the back of the mouth, so an open mouth never shows the sky through the head
    const b = lipPts[0], part = mb.newPart('throat');
    const half = [[B.head, 0.5], [B.jaw, 0.5]];
    const rows = [[], [], []];
    const deep = Math.min(b.x * 0.9, H.len * 0.12);
    for (let j = 0; j <= J; j++) {
      const u = -1 + (2 * j) / J;
      rows[0].push(mb.v(hl(b.x * u, b.y + b.vault * (1 - u * u), b.z, tmp), [0.5, 0.5], [0, 0], COL.mouthDark, headSkin, part));
      rows[1].push(mb.v(hl(b.x * u * 0.85, b.y, b.z - deep * (1 - u * u * 0.6), tmp), [0.5, 0.5], [0, 0], COL.mouthDark, half, part));
      rows[2].push(mb.v(hl(b.xj * u, b.yj - b.vault * 0.5 * (1 - u * u), b.z, tmp), [0.5, 0.5], [0, 0], COL.mouthDark, jawSkin, part));
    }
    mb.grid(rows, HARD);
  }
  { // cheeks: a web of skin from the corner of the mouth forwards. Shut it has no area; when the
    // jaw drops it stretches, so the mouth opens at the front and the head stays solid from the side.
    const t1 = hinge + (H.mouth.cheek ?? (H.teeth ? 0.34 : 0.55)) * (jawEnd - hinge);
    const pts = lipPts.filter((q) => q.t <= t1 + 1e-6);
    if (pts.length >= 2) {
      for (const sd of [1, -1]) {
        const outer = mb.newPart('cheek'), inner = mb.newPart('cheekIn');
        const ro = [], ri = [];
        pts.forEach((q, k) => {
          const f = k / (pts.length - 1);
          const wj = 1 - f * f; // the web tapers into the upper lip towards the front
          const low = wj > 0.001 ? [[B.jaw, wj], [B.head, 1 - wj]] : headSkin;
          const uv = [headU(q.t), q.v], uvb = [q.z * BUMP_DENSITY, 0];
          const top = hl(sd * q.x, q.y, q.z), bot = hl(sd * q.xj, q.yj, q.z);
          ro.push([mb.v(top, uv, uvb, WHITE, headSkin, outer), mb.v(bot, uv, uvb, WHITE, low, outer)]);
          ri.push([mb.v(top, uv, uvb, COL.mouthDark, headSkin, inner), mb.v(bot, uv, uvb, COL.mouthDark, low, inner)]);
        });
        mb.grid(ro, SKIN, sd < 0);
        mb.grid(ri, HARD, sd > 0);
      }
    }
  }
  { // close the snout tip, the back of the skull and both ends of the jaw
    const last = hs[hs.length - 1];
    const yc = cutY(last);
    const tipC = mb.v(hl(0, (yc + last.top) / 2, H.len + last.w * 0.35, tmp), [1, 0.7], [0, 0], WHITE, headSkin, headPart);
    mb.fan(tipC, upperRows[upperRows.length - 1]);
    { const lr = upperRows[upperRows.length - 1]; mb.tri(tipC, lr[0], lr[K]); }
    const backC = mb.v(hl(0, 0, -hs[0].w * 0.2, tmp), [U_BODY, 0.5], [0, 0], WHITE, headSkin, headPart);
    mb.fan(backC, upperRows[0], SKIN, true);
    const jl = jawRows.length - 1;
    const jr = hs.filter((r) => r.t >= hinge && r.t <= jawEnd + 1e-6)[jl];
    const jc = mb.v(hl(0, (cutY(jr) - jr.bot) / 2, jr.t * H.len + jr.w * 0.3, tmp), [1, 0.2], [0, 0], WHITE, jawSkin, jawPart);
    mb.fan(jc, jawRows[jl]);
    mb.tri(jc, jawRows[jl][0], jawRows[jl][K]);
  }
  // tongue
  {
    const k = hs.filter((r) => r.t >= hinge);
    const mid = k[Math.floor(k.length * 0.55)];
    const [xc] = secPoint(mid, cutTheta(mid, cutY(mid)));
    const tl = (jawEnd - hinge) * H.len * 0.36;
    ellipsoid(hl(0, cutY(mid) - Math.min(mid.top * 0.35, xc * 0.6) * 0.36, lerp(hinge, jawEnd, 0.5) * H.len), Math.abs(xc) * jawNarrowAt(0.7) * 0.62, Math.abs(xc) * 0.24, tl,
      jawSkin, COL.tongue, HARD, [X, hu, hf], [0.5, 0.5], 8, 6);
  }
  // teeth
  if (H.teeth) {
    const T = H.teeth;
    const pts = lipPts.filter((p) => p.t >= (T.t0 ?? hinge + 0.12) && p.t <= (T.t1 ?? 0.98));
    for (let i = 0; i < T.n; i++) {
      const f = (i + 0.5) / T.n;
      const x = f * (pts.length - 1), i0 = Math.floor(x), tt = x - i0;
      const a = pts[i0], b = pts[Math.min(pts.length - 1, i0 + 1)];
      // set in behind the lip: hidden by the lower jaw when the mouth is shut (lips, and a calm face)
      const px = lerp(a.x, b.x, tt) * (T.inset ?? 0.74), py = lerp(a.y, b.y, tt), pz = lerp(a.z, b.z, tt);
      const len = T.len * (0.7 + 0.4 * Math.sin(Math.PI * f)) * (i % 2 ? 0.85 : 1);
      for (const sd of [-1, 1]) {
        spike(hl(sd * px, py + len * 0.1, pz), hu.clone().negate().addScaledVector(X, sd * 0.1), len, T.r ?? len * 0.36, headSkin, COL.ivory, COL.ivory, { seg: 6, rings: 3, blunt: true, name: 'tooth' });
      }
    }
  }

  // ----------------------------------------------------------------- limbs
  const legs = [];
  const mudLegs = []; // the outside of each thigh: a spot for mud (anchors.mud)
  const torsoRings = spine.rings.filter((r) => r.s >= sHip * 0.5 && r.s <= sChest + (1 - sChest) * 0.3);
  const projRing = (z) => torsoRings.reduce((best, r) => (Math.abs(r.z - z) < Math.abs(best.z - z) ? r : best), torsoRings[0]);
  const addLimb = (kind, side, cfg) => {
    const parent = kind === 'hind' ? 'hips' : 'chest';
    const at = spine.atF(cfg.at);
    const jx = side * cfg.x * at.w;
    const jy = at.y + cfg.y * (cfg.y < 0 ? at.hb : at.ht);
    const jz = at.z + (cfg.dz ?? 0);
    const n = cfg.segs.length;
    const footH = cfg.foot.h ?? 0.05;
    let k = 1;
    if (cfg.ground !== false) {
      const drop = cfg.segs.reduce((a, s) => a + s[0] * Math.cos(s[1] * DEG), 0);
      k = (jy - footH) / drop;
    }
    const L = cfg.segs.map((s) => s[0] * k);
    const A = cfg.segs.map((s) => s[1] * DEG);
    const footX = cfg.footX ?? 1;
    const pts = [new V3(jx, jy, jz)];
    for (let i = 0; i < n; i++) {
      const p = pts[i].clone();
      p.y -= L[i] * Math.cos(A[i]); p.z += L[i] * Math.sin(A[i]);
      p.x = jx * lerp(1, footX, (i + 1) / n);
      pts.push(p);
    }
    const sideName = side > 0 ? 'L' : 'R';
    const names = [];
    for (let i = 0; i < n; i++) {
      const nm = `${kind}${sideName}${i}`;
      addBone(nm, i === 0 ? parent : names[i - 1], pts[i]);
      names.push(nm);
    }
    const footName = `${kind}${sideName}F`;
    addBone(footName, names[n - 1], pts[n]);

    // skin tube
    const part = mb.newPart('limb');
    const rows = [];
    const subL = 4, Ml = 10;
    const flat = cfg.flat ?? 0.8;
    if (kind === 'hind') { const rs = lerp(cfg.r[0], cfg.r[1], 0.5) * flat; mudLegs.push({ bone: B[names[0]], pos: pts[0].clone().lerp(pts[1], 0.5).addScaledVector(X, side * rs * 0.9), n: new V3(side, 0, 0.2).normalize(), size: rs * 1.05 }); }
    const dirs = L.map((_, i) => pts[i + 1].clone().sub(pts[i]).normalize());
    const total = L.reduce((a, b) => a + b, 0);
    const limbW = (i, u) => {
      // midpoint blending between limb segment bones
      if (u >= 0.5) { if (i === n - 1) return [[B[names[i]], 1]]; return [[B[names[i]], 1.5 - u], [B[names[i + 1]], u - 0.5]]; }
      if (i === 0) return [[B[names[0]], 1]];
      return [[B[names[i]], 0.5 + u], [B[names[i - 1]], 0.5 - u]];
    };
    const uBase = at.s * U_BODY;
    // limbs stay out of the belly gradient: a pale top of a leg reads as a sticking plaster
    const vMin = 1 - (spec.skin?.bellyStart ?? 0.5) + 0.02;
    const [vTop, vBot] = cfg.v ?? [vMin + 0.1, vMin];
    let dist = 0;
    const pushRing = (center, dir, rf, rs, w, frac) => {
      const fwd = new V3().crossVectors(dir, X).normalize(); // "up" of the ring = forward side of the limb
      // need dir = right × up  →  with right = X: X × fwd must equal dir
      const row = [];
      const own = sstep(0.2, 0.55, frac); // 0 = borrow the body's pattern, 1 = the limb's own colour
      for (let j = 0; j <= Ml; j++) {
        const th = (2 * Math.PI * j) / Ml;
        tmp.copy(center).addScaledVector(X, Math.sin(th) * rs).addScaledVector(fwd, Math.cos(th) * rf);
        // project the body's side pattern onto the upper limb so stripes flow across the thigh
        const br = projRing(tmp.z);
        const rel = clamp((tmp.y - br.y) / (tmp.y > br.y ? br.ht : br.hb), -0.2, 1);
        const pu = br.s * U_BODY, pv = Math.max(vMin, (1 + rel) / 2);
        row.push(mb.v(tmp, [lerp(pu, uBase + 0.015 * Math.cos(th), own), lerp(pv, lerp(vTop, vBot, frac), own)], [dist * BUMP_DENSITY, (j / Ml) * Math.max(3, Math.round(reps * 0.4))], WHITE, w, part));
      }
      rows.push(row);
    };
    // buried top ring
    dist = -cfg.r[0] * 0.7;
    pushRing(pts[0].clone().addScaledVector(dirs[0], -cfg.r[0] * 0.7).setX(jx * 0.8), dirs[0], cfg.r[0] * 0.75, cfg.r[0] * flat * 0.75, [[B[names[0]], 0.5], [B[parent], 0.5]], 0);
    for (let i = 0; i < n; i++) {
      for (let q = 0; q < subL; q++) {
        const u = q / subL;
        const center = pts[i].clone().lerp(pts[i + 1], u);
        let dir = dirs[i];
        if (q === 0 && i > 0) dir = dirs[i - 1].clone().add(dirs[i]).normalize();
        const bulge = 1 + (cfg.bulge?.[i] ?? 0) * Math.sin(Math.PI * u);
        const rf = lerp(cfg.r[i], cfg.r[i + 1], u) * bulge;
        dist = (L.slice(0, i).reduce((a, b) => a + b, 0) + L[i] * u);
        const w = (i === 0 && q === 0) ? [[B[names[0]], 0.75], [B[parent], 0.25]] : limbW(i, u);
        pushRing(center, dir, rf, rf * flat, w, dist / total);
      }
    }
    dist = total;
    pushRing(pts[n], dirs[n - 1], cfg.r[n], cfg.r[n] * flat, [[B[names[n - 1]], 0.5], [B[footName], 0.5]], 1);
    mb.grid(rows, SKIN);
    const topC = mb.v(pts[0].clone().addScaledVector(dirs[0], -cfg.r[0] * 0.9).setX(jx * 0.7), [uBase, vTop], [0, 0], WHITE, [[B[parent], 1]], part);
    mb.fan(topC, rows[0], SKIN, true);

    // foot
    const F = cfg.foot;
    const fs = [[B[footName], 1]];
    const end = pts[n];
    const rEnd = cfg.r[n];
    const uvFoot = [uBase, vBot];
    if (F.type === 'toes') {
      const nToe = F.n ?? 3;
      const spread = (F.spread ?? 24) * DEG;
      for (let tI = 0; tI < nToe; tI++) {
        const a = nToe === 1 ? 0 : lerp(-spread, spread, tI / (nToe - 1));
        // dromaeosaurs: the inner toe is held up off the ground and carries one big curved claw
        const sickle = !!F.sickle && tI === (side > 0 ? 0 : nToe - 1);
        const len = F.len * k * (1 - 0.22 * Math.abs(a / (spread || 1))) * (sickle ? 0.62 : 1);
        const rt = rEnd * 0.5;
        const dirT = new V3(Math.sin(a), 0, Math.cos(a));
        const start = end.clone().addScaledVector(dirT, -rEnd * 0.3);
        const tipP = new V3(end.x + dirT.x * len, rt * 0.75 + (sickle ? len * 0.55 : 0), end.z + dirT.z * len);
        const toeRows = [];
        const tp = mb.newPart('toe');
        const sideV = new V3().crossVectors(new V3(0, 1, 0), dirT).normalize();
        for (let q = 0; q <= 3; q++) {
          const u = q / 3;
          const cc = start.clone().lerp(tipP, u);
          const rr = lerp(rEnd * 0.8, rt, u) * (q === 3 ? 0.85 : 1);
          const row = [];
          for (let j = 0; j <= 6; j++) {
            const th = (2 * Math.PI * j) / 6;
            tmp.copy(cc).addScaledVector(sideV, Math.sin(th) * rr).addScaledVector(new V3(0, 1, 0), Math.cos(th) * rr * 0.8);
            row.push(mb.v(tmp, uvFoot, [u * 2, j / 6 * 2], WHITE, fs, tp));
          }
          toeRows.push(row);
        }
        mb.grid(toeRows, SKIN);
        { const tc = mb.v(tipP, uvFoot, [2, 0], WHITE, fs, tp); mb.fan(tc, toeRows[3]); }
        const cl = F.claw * k;
        if (sickle) spike(tipP.clone().addScaledVector(dirT, -rt * 0.3), new V3(dirT.x * 0.5, 1, dirT.z * 0.5), F.sickle * k, rt * 1.15, fs, COL.horn, COL.ivory, { bend: new V3(dirT.x, -0.9, dirT.z).normalize(), curl: 2.6, seg: 6, rings: 5, flat: 0.6, side: new V3(-dirT.z, 0, dirT.x), name: 'claw' });
        else spike(tipP.clone().setY(rt * 0.8), new V3(dirT.x, 0.25, dirT.z), cl, rt * 0.8, fs, COL.claw, COL.claw, { bend: new V3(dirT.x, -1.2, dirT.z).normalize(), curl: 1.4, seg: 5, rings: 3, name: 'claw' });
      }
    } else if (F.type === 'stump') {
      const rows2 = [];
      const fl = F.flare ?? 1.15;
      const ringsY = [[end.y * 0.45, fl, rEnd * 0.1], [0.012, fl * 0.96, rEnd * 0.12]];
      rows2.push(rows[rows.length - 1]);
      for (const [y, s, fz] of ringsY) {
        const row = [];
        for (let j = 0; j <= Ml; j++) {
          const th = (2 * Math.PI * j) / Ml;
          tmp.set(end.x + Math.sin(th) * rEnd * flat * s, y, end.z + fz + Math.cos(th) * rEnd * s);
          row.push(mb.v(tmp, uvFoot, [y * BUMP_DENSITY, j / Ml * 3], WHITE, fs, part));
        }
        rows2.push(row);
      }
      mb.grid(rows2, SKIN);
      const bc = mb.v(new V3(end.x, 0.004, end.z), uvFoot, [0, 0], WHITE, fs, part);
      mb.fan(bc, rows2[2]);
      const nails = F.nails ?? 3;
      for (let q = 0; q < nails; q++) {
        const a = lerp(-0.7, 0.7, nails === 1 ? 0.5 : q / (nails - 1));
        const nr = rEnd * (F.nail ?? 0.28);
        ellipsoid(new V3(end.x + Math.sin(a) * rEnd * flat * fl * 0.95, nr * 0.75, end.z + rEnd * 0.12 + Math.cos(a) * rEnd * fl * 0.95), nr, nr * 0.9, nr * 0.8, fs, COL.horn, HARD, null, [0.5, 0.5], 6, 4);
      }
    } else if (F.type === 'hand') {
      const nF = F.n ?? 2;
      const d = dirs[n - 1];
      ellipsoid(end.clone().addScaledVector(d, rEnd * 0.4), rEnd * 0.9, rEnd * 0.9, rEnd * 0.9, fs, WHITE, SKIN, null, uvFoot, 6, 4);
      for (let q = 0; q < nF; q++) {
        const off = nF === 1 ? 0 : lerp(-1, 1, q / (nF - 1));
        const dd = d.clone().addScaledVector(X, off * 0.35 * 1).normalize();
        spike(end.clone().addScaledVector(X, off * rEnd * 0.5).addScaledVector(d, rEnd * 0.5), dd, F.claw * k, rEnd * (F.clawR ?? 0.42), fs, COL.claw, COL.claw, { bend: new V3(0, -0.3, -1), curl: 0.8, seg: 5, rings: 3, name: 'claw' });
      }
      if (cfg.wing) {
        // wing feathers along the trailing edge of the forearm, longest at the wrist
        const Wg = cfg.wing, cols = Wg.cols.map(lin);
        // they trail backwards (a folded wing), fanning down a little towards the hand
        const fore = [[B[names[n - 1]], 1]];
        for (let q = 0; q < Wg.n; q++) {
          const f = Wg.n === 1 ? 1 : q / (Wg.n - 1);
          const at2 = pts[n - 1].clone().lerp(end, 0.04 + 0.96 * f);
          const dir = new V3(side * (Wg.splay ?? 0.3), lerp(Wg.drop0 ?? -0.05, Wg.drop1 ?? -0.6, f), -1).normalize();
          feather(at2.addScaledVector(X, side * rEnd * 0.6), dir, d, Wg.len * (0.65 + 0.45 * Math.sin(Math.PI * (0.25 + 0.6 * f))), Wg.wid, f > 0.85 ? fs : fore, cols, { tip: 0.6 });
        }
      }
    }
    if (F.thumb) {
      // Iguanodon (#111): a conical thumb spike on the inner front of the wrist, standing up like a little horn. Skinned
      // to the last arm bone, not the foot (the foot bone keeps a walking hand flat on the ground, and a spike on it floated
      // beside the raised hand); the paw trick twists that bone (spec.paw.twist, model.js) so the spike points at the sky.
      // It points UP at rest, never inwards: two spikes pointing in and up crossed into a white X between the front feet,
      // and from the game camera that read as crossed bones on the grass. Ivory with a darker tip, not bone-white.
      // thumb = { len, r (× the wrist's radius), at (along the forearm), in / fwd (where on the wrist, × its radius),
      //   dir: [in, up, fwd], col, tip }
      const T = F.thumb, inn = -Math.sign(end.x || side);
      const base = pts[n - 1].clone().lerp(end, T.at ?? 0.85).addScaledVector(X, inn * rEnd * flat * (T.in ?? 0.8)).add(new V3(0, 0, rEnd * (T.fwd ?? 0.3)));
      const dir = new V3(inn * (T.dir?.[0] ?? 0.55), T.dir?.[1] ?? 0.8, T.dir?.[2] ?? 0.35);
      spike(base, dir, T.len * k, rEnd * (T.r ?? 0.42), [[B[names[n - 1]], 1]], T.col != null ? lin(T.col) : COL.horn, T.tip != null ? lin(T.tip) : COL.ivory, { seg: 7, rings: 4, name: 'thumb', fade: T.fade ?? 1 });
    }
    legs.push({
      kind, side, bones: names.map((nm) => B[nm]), foot: B[footName], parent: B[parent],
      L, restAng: A, joint: pts[0].clone(), restFoot: pts[n].clone(), bend: cfg.bend ?? 1,
      ground: cfg.ground !== false, footH,
    });
  };
  for (const side of [1, -1]) {
    addLimb('hind', side, spec.hind);
    if (spec.fore) addLimb('fore', side, spec.fore);
  }

  // ---------------------------------------------------------------- extras
  const sOf = (f) => spine.atF(f).s;
  /** Extras address the spine by station index (f0/f1) so they survive age morphing. */
  const span = (cfg) => [cfg.f0 != null ? sOf(cfg.f0) : cfg.s0, cfg.f1 != null ? sOf(cfg.f1) : cfg.s1];
  const ctx = { sOf, span, mb, spine, surface, spike, ellipsoid, feather, hl, hu, hf, X, B, headSkin, tubeWeights, COL, H, hs, secPoint, headU, spec, lin, mixc, reps, hn };
  for (const ex of spec.extras ?? []) EXTRAS[ex.type](ctx, ex);

  // ----------------------------------------------------- eyes and anchors
  const E = H.eye;
  const er = hs.reduce((best, r) => (Math.abs(r.t - E.t) < Math.abs(best.t - E.t) ? r : best), hs[0]);
  const eth = Math.acos(clamp(Math.pow(clamp(E.y, 0, 1), hn / 2), -1, 1));
  const [ex, ey] = secPoint(er, eth);
  const eyes = [1, -1].map((sd) => {
    const out = new V3().addScaledVector(X, sd * Math.cos((E.fwd ?? 20) * DEG)).addScaledVector(hf, Math.sin((E.fwd ?? 20) * DEG)).addScaledVector(hu, E.upTilt ?? 0.12).normalize();
    const pos = hl(sd * (ex - E.r * (E.sink ?? 0.55)), ey, E.t * H.len);
    return { side: sd, pos: pos.sub(headJoint), dir: out, r: E.r };
  });
  const topAt = (t) => hs.reduce((best, r) => (Math.abs(r.t - t) < Math.abs(best.t - t) ? r : best), hs[0]);
  const hatT = H.hatT ?? Math.max(0.12, E.t - 0.12);
  // a hat sits on top of a tube crest where one covers that spot of the skull
  const crown = (ht) => { // how high a hat sits at ht along the head: on the skull, or on a crest there
    let y = topAt(ht).top * 0.92;
    for (const cr of spec.extras ?? []) {
      if (cr.type === 'dome') { // (a dome: on top of it, or the hat sinks into the bone, #111)
        const u = (ht * H.len - cr.t * H.len) / cr.r[2];
        if (Math.abs(u) < 1) y = Math.max(y, (cr.y + cr.r[1] * Math.sqrt(1 - u * u)) * 0.96);
      }
      if (cr.type !== 'crest') continue;
      const [p0, p1, p2] = cr.path;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
        const z = a * p0[0] + b * p1[0] + c * p2[0], y2 = a * p0[1] + b * p1[1] + c * p2[1];
        const r = lerp(cr.r0, cr.r1, t) * (cr.taper ? lerp(0.3, 1, sstep(0, cr.taper, t)) : 1);
        if (Math.abs(z - ht * H.len) < 0.035 * H.len) y = Math.max(y, (y2 + r) * 0.94);
      }
    }
    return y;
  };
  // the hat's spot at ht along the head (head.hatT is the species' own; outfits.js may slide a hat back or forward
  // along the skull with hatAt, to keep it between horns and a frill or clear of the first plate)
  const hatAt = (ht) => {
    const r = topAt(ht), y = crown(ht);
    return { bone: B.head, pos: hl(0, y, ht * H.len).sub(headJoint), size: Math.min(r.w * 1.5, r.top * 2.2) * (H.hatS ?? 1), up: hu.clone(), fwd: hf.clone(), w: r.w, top: r.top, bot: r.bot, y, crown: (dz) => crown(ht + dz / H.len), t: ht, len: H.len, eyeT: E.t, maxLift: H.hatLift, perch: H.hatPerch };
  };
  const neckEnd = spine.rings[spine.rings.length - 3];
  // the neck's section at f (0 the chest … 1 the head joint, a little past 1 is under the skull): where neck wear sits.
  // spec.scarfAt is the species' own spot; outfits.js may slide a fat piece along (neckAt) to keep it out of a frill or horns
  // (f below 0 is behind the chest, round the body; above 1 is round the back of the skull, f - 1 head lengths along it)
  const neckAt = (f) => {
    if (f > 1) { const r = topAt(f - 1); return { bone: B.head, pos: hl(0, 0, r.t * H.len).sub(headJoint), w: r.w, ht: r.top, hb: r.bot, head: H.len, tan: hf.clone(), f }; }
    const r = spine.atS(lerp(sChest, 1, f)); const bone = tubeWeights(r.s)[0][0];
    return { bone, pos: new V3(0, r.y, r.z).sub(bones[bone].pos), w: r.w, ht: r.ht, hb: r.hb, head: H.len, tan: new V3(0, r.ty, r.tz), f };
  };
  const anchors = {
    hat: hatAt(hatT),
    // (w, top, bot: the skull's section at the hat; y: the hat's height over the head's axis; crown(dz): that height dz further forward)
    glasses: { bone: B.head, pos: hl(0, ey, E.t * H.len).sub(headJoint), halfWidth: ex, eyeR: E.r, up: hu.clone(), fwd: hf.clone() },
    neck: neckAt(spec.scarfAt ?? 0.72),
    back: (() => { const r = spine.atS(lerp(sHip, sChest, 0.7)); return { bone: tubeWeights(r.s)[0][0], pos: new V3(0, r.y + r.ht, r.z), w: r.w, tan: new V3(0, r.ty, r.tz) }; })(),
    // the tip of the snout (where the head's skin closes in front), for a face piece there (the clown nose, outfits.js):
    // in head bone space, the way forward and up, and the snout's half width and height there
    nose: (() => { const last = hs[hs.length - 1], yc = cutY(last); return { bone: B.head, pos: hl(0, (yc + last.top) / 2, H.len + last.w * 0.35).sub(headJoint), w: last.w, h: (last.top - yc) / 2, up: hu.clone(), fwd: hf.clone() }; })(),
  };
  anchors.back.pos.sub(bones[anchors.back.bone].pos);
  anchors.neckAt = neckAt;
  anchors.hatAt = hatAt;
  // the body surface itself, for outfit pieces that lie on it (the cape, the wings: outfits.js):
  // at(s, th, lift) = point, normal, ring and bone weights at arc s (0 tail tip … 1 head joint),
  // angle th round the body (0 = the back midline), lift above the skin; rest pose, design units
  anchors.body = { sHip, sChest, L: spine.L, sOf, at: (s, th, lift = 0) => surface(s, th, lift) };
  // where a muddy dinosaur has its mud patches (dino/mud.js): flanks, thighs, back, tail and shoulder, both sides mixed
  {
    const at = (s, th) => { const S = surface(s, th); const bone = S.w[0][0]; return { bone, pos: S.p.sub(bones[bone].pos), n: S.n, size: Math.min(S.r.w, S.r.ht) * 0.88 }; };
    const leg = (i) => { const l = mudLegs[i]; return l && { bone: l.bone, pos: l.pos.clone().sub(bones[l.bone].pos), n: l.n, size: l.size }; };
    const body = (k) => lerp(sHip, sChest, k);
    const cheek = (sd) => { // a splash on the cheek, below and in front of the eye: what the close-up shows best
      const r = topAt(lerp(E.t, 1, 0.22));
      return { bone: B.head, pos: hl(sd * r.w * 0.9, lerp(-r.bot, r.top, 0.35), r.t * H.len).sub(headJoint), n: X.clone().multiplyScalar(sd).addScaledVector(hu, 0.25).normalize(), size: Math.min(r.w, (r.top + r.bot) / 2) * 0.9 };
    };
    anchors.mud = [at(body(0.45), 1.35), cheek(1), leg(0), at(body(0.7), 0.3), at(body(0.3), -1.3), leg(1), cheek(-1), at(sHip * 0.72, 0.95), at(lerp(sChest, 1, 0.22), -1.15), at(sHip, -0.45)].filter(Boolean);
  }
  // a sore spot (and later its plaster) sits on top of the snout, in front of the eyes
  {
    const st = H.soreT ?? lerp(E.t, 1, 0.42);
    const r = topAt(st), r0 = topAt(st - 0.08), r1 = topAt(st + 0.08);
    const slope = (r1.top - r0.top) / Math.max(1e-4, (r1.t - r0.t) * H.len);
    anchors.sore = {
      bone: B.head, pos: hl(0, r.top, r.t * H.len).sub(headJoint), size: Math.min(r.w * 1.5, r.top * 2.4),
      up: hu.clone().addScaledVector(hf, -slope).normalize(), fwd: hf.clone().addScaledVector(hu, slope).normalize(),
    };
  }

  const geometry = mb.build();
  geometry.userData.mb = mb;
  const bb = geometry.boundingBox;
  return {
    geometry, bones, B, legs, eyes, anchors,
    chains: {
      tail: Array.from({ length: nT }, (_, i) => B['tail' + (i + 1)]),
      spine: Array.from({ length: nS }, (_, i) => B['spine' + (i + 1)]),
      neck: Array.from({ length: nN }, (_, i) => B['neck' + (i + 1)]),
    },
    dims: {
      length: bb.max.z - bb.min.z, height: bb.max.y, front: bb.max.z, back: bb.min.z, width: bb.max.x * 2,
      hipY: bones[B.hips].pos.y, headJoint: headJoint.clone(), headLen: H.len, headPitch,
      snout: hl(0, 0, H.len), mouth: hl(0, H.mouth.y1, H.len * 0.85),
      chin: (() => { const r = hs.reduce((b, q) => (Math.abs(q.t - 0.88) < Math.abs(b.t - 0.88) ? q : b), hs[0]); return hl(0, -r.bot, H.len * 0.9); })(),
      bodyR: Math.max(...spine.rings.map((r) => r.w)),
    },
    jawHinge,
    // rest-pose measurements the rig needs to lay the animal down or bring its mouth to the ground
    rest: {
      // underside of the head, relative to the head joint (sagittal plane): [{y, z}]
      headBottom: hs.filter((_, i) => i % 2 === 0 || i === hs.length - 1).map((r) => { const q = hl(0, -r.bot, r.t * H.len).sub(headJoint); return { y: q.y, z: q.z }; }),
      // the sides of the head (and of a dome on it): what touches the ground when it lies on its cheek (spec.lie.roll)
      headSide: [
        ...hs.filter((_, i) => i % 2 === 0).flatMap((r) => [hl(r.w, 0, r.t * H.len), hl(r.w * 0.75, r.top * 0.6, r.t * H.len), hl(r.w * 0.75, -r.bot * 0.6, r.t * H.len)]),
        ...(spec.extras ?? []).filter((e) => e.type === 'dome').flatMap((e) => [0, 0.5, 1].map((a) => hl(e.r[0] * Math.cos(a), e.y + e.r[1] * Math.sin(a), e.t * H.len))),
      ].map((p) => p.sub(headJoint)),
      // half thickness of the tail at each tail bone, base → tip
      tailR: tailS.map((ts) => spine.atS(ts).hb).concat([spine.rings[0].hb]),
      tailTip: new V3(0, spine.rings[0].y, spine.rings[0].z),
      // half thickness of the neck below each neck bone
      neckR: neckS.map((ns) => spine.atS(ns).hb),
    },
  };
}

// --------------------------------------------------------------------------
// Species-specific decorations. Each takes the shared build context + config.
// --------------------------------------------------------------------------
const EXTRAS = {
  /** Horns / bumps on the head. cfg.list = [{t, y, x, dir:[x,y,z] head-local, len, r, curl, sym}] */
  horns(c, cfg) {
    for (const h of cfg.list) {
      for (const sd of h.sym === false ? [0] : [1, -1]) {
        const base = c.hl((sd || 0) * h.x, h.y, h.t * c.H.len);
        const dir = new V3().addScaledVector(c.X, (sd || 0) * h.dir[0]).addScaledVector(c.hu, h.dir[1]).addScaledVector(c.hf, h.dir[2]);
        const bend = h.bend ? new V3().addScaledVector(c.X, (sd || 0) * h.bend[0]).addScaledVector(c.hu, h.bend[1]).addScaledVector(c.hf, h.bend[2]).normalize() : null;
        // (col / tip: a horn of its own colour, the Allosaurus' red-orange brow horns; blunt: a rounded knob, never a needle)
        c.spike(base, dir, h.len, h.r, c.headSkin, h.col != null ? c.lin(h.col) : h.dark ? c.COL.hornDark : c.COL.horn, h.tip != null ? c.lin(h.tip) : c.COL.ivory, { bend, curl: h.curl ?? 0, seg: 7, rings: 5, blunt: !!h.blunt, fade: h.fade ?? 1 });
      }
    }
  },

  /**
   * Ceratopsian frill: a solid bony shield that grows out of the skull roof and sweeps back
   * over the neck. t = where on the skull it starts, len = how far it reaches, tilt = angle
   * between the shield and the skull's long axis (degrees), dish = extra curl towards the rim.
   * Painted with vertex colours over the skin: a coloured rim and two big spots.
   */
  frill(c, cfg) {
    const { mb, hl, headSkin } = c;
    const N = cfg.n ?? 20, Rn = 5;
    const partF = mb.newPart('frill'), partB = mb.newPart('frillBack'), partR = mb.newPart('frillRim');
    const rim = c.lin(cfg.rim ?? 0xd8452e), spot = c.lin(cfg.spot ?? 0x8a3a1e);
    const tilt = (cfg.tilt ?? 32) * DEG, dish = (cfg.dish ?? 10) * DEG, span = (cfg.span ?? 118) * DEG;
    const wide = cfg.wide ?? 1, thick = cfg.thick ?? 0.05;
    const r0 = c.hs.reduce((best, r) => (Math.abs(r.t - cfg.t) < Math.abs(best.t - cfg.t) ? r : best), c.hs[0]);
    const z0 = cfg.t * c.H.len;
    const lenAt = (phi) => cfg.len * (1 - 0.8 * Math.pow(Math.abs(phi) / span, cfg.round ?? 2.4)) * (1 - (cfg.notch ?? 0.06) * Math.exp(-((phi / 0.22) ** 2)));
    const point = (phi, u, back) => {
      const [x0, y0] = c.secPoint(r0, phi);
      const a = tilt + dish * u, L = lenAt(phi) * u;
      const th = back ? thick * (1 - 0.6 * u) : 0;
      // grows backwards (−z) and outwards; the back face lies `th` behind the front face
      const out = L * Math.sin(a) - th * Math.cos(a), zz = -L * Math.cos(a) - th * Math.sin(a);
      return hl((x0 * 0.86 + Math.sin(phi) * out) * wide, y0 * 0.86 + Math.cos(phi) * out, z0 + zz);
    };
    const colAt = (phi, u) => {
      const sx = (Math.abs(phi) - (cfg.spotAt ?? 0.72)) / (cfg.spotW ?? 0.34), su = (u - 0.48) / 0.3;
      const d = sx * sx + su * su;
      const col = d < 1 ? mixc(WHITE, spot, Math.min(1, (1 - d) * 2.4)) : WHITE;
      return mixc(col, rim, sstep(0.74, 0.92, u));
    };
    const front = [], back = [];
    for (let i = 0; i <= Rn; i++) {
      const u = i / Rn, rowF = [], rowB = [];
      for (let j = 0; j <= N; j++) {
        const f = j / N, phi = lerp(-span, span, f);
        const uv = [c.headU(0.02), (1 + Math.cos(phi)) / 2], uvb = [f * 8, u * 3];
        rowF.push(mb.v(point(phi, u, false), uv, uvb, colAt(phi, u), headSkin, partF));
        rowB.push(mb.v(point(phi, u, true), uv, uvb, mixc(WHITE, rim, 0.35 * u), headSkin, partB));
      }
      front.push(rowF); back.push(rowB);
    }
    mb.grid(front, SKIN, true);
    mb.grid(back, SKIN, false);
    { // the rim joins front and back
      const a = [], b = [];
      for (let j = 0; j <= N; j++) {
        const f = j / N, phi = lerp(-span, span, f), uv = [c.headU(0.02), (1 + Math.cos(phi)) / 2];
        a.push(mb.v(point(phi, 1, false), uv, [f * 8, 3], rim, headSkin, partR));
        b.push(mb.v(point(phi, 1, true), uv, [f * 8, 3.2], rim, headSkin, partR));
      }
      mb.grid([a, b], SKIN, true);
    }
    if (cfg.spikes) { // (Styracosaurus: a crown of long spikes standing out of the rim, `at` = where along the rim, ± a share of the span)
      const S = cfg.spikes, col = c.lin(S.col ?? 0xf3e2b0), tip = c.lin(S.tip ?? 0xffd23f);
      S.at.forEach((f, i) => {
        for (const sd of f === 0 ? [1] : [1, -1]) {
          const phi = sd * f * span, p1 = point(phi, 1, false).lerp(point(phi, 1, true), 0.5), p0 = point(phi, 0.8, false).lerp(point(phi, 0.8, true), 0.5);
          const dir = p1.clone().sub(p0).normalize().addScaledVector(c.hu, S.up ?? 0.25).normalize();
          const len = S.len * (S.sizes?.[i] ?? 1);
          c.spike(p1.clone().addScaledVector(dir, -len * 0.12), dir, len, S.r * (S.sizes?.[i] ?? 1), headSkin, col, tip, { seg: 7, rings: 4, fade: S.fade ?? 1.4 });
        }
      });
    }
    if (cfg.studs) {
      const every = cfg.studEvery ?? 2;
      for (let j = 1; j < N; j += every) {
        const phi = lerp(-span, span, j / N);
        c.ellipsoid(point(phi, 1.0, false).lerp(point(phi, 1.0, true), 0.5), cfg.studs, cfg.studs, cfg.studs, headSkin, c.COL.ivory, HARD, null, [0.5, 0.5], 6, 4);
      }
    }
  },

  /** Stegosaur plates: two staggered rows of thin, flat, kite-shaped plates along the back. */
  plates(c, cfg) {
    const { mb } = c;
    const tintA = c.lin(cfg.base ?? 0xffffff), tintB = c.lin(cfg.tip ?? 0xff8855);
    const [s0, s1] = c.span(cfg);
    const outline = [[-0.3, 0], [-0.5, 0.34], [-0.3, 0.72], [0, 1], [0.3, 0.72], [0.5, 0.34], [0.3, 0]];
    for (let i = 0; i < cfg.n; i++) {
      const f = i / (cfg.n - 1);
      const s = lerp(s0, s1, f);
      const size = cfg.size * ((cfg.min ?? 0.2) + (1 - (cfg.min ?? 0.2)) * Math.pow(Math.sin(Math.PI * Math.pow(f, cfg.skew ?? 0.8)), 0.8));
      const sd = i % 2 ? 1 : -1;
      const sf = c.surface(s, sd * (cfg.spread ?? 0.22));
      const upV = sf.up.clone().addScaledVector(c.X, sd * (cfg.lean ?? 0.18)).normalize();
      const along = sf.tan;
      const thick = new V3().crossVectors(along, upV).normalize();
      const base = sf.p.clone().addScaledVector(upV, -size * 0.1);
      const colAt = (h) => mixc(tintA, tintB, sstep(0.1, 0.9, h));
      // two nearly flat faces (own smoothing part each, so the edge stays crisp)
      for (const q of [1, -1]) {
        const part = mb.newPart('plate');
        const ring = outline.map(([a, h]) => mb.v(base.clone().addScaledVector(along, a * size * (cfg.wide ?? 1)).addScaledVector(upV, h * size), [0.5, 0.5], [a, h], colAt(h), sf.w, part));
        const cen = mb.v(base.clone().addScaledVector(upV, size * 0.4).addScaledVector(thick, q * size * (cfg.thick ?? 0.035)), [0.5, 0.5], [0, 0.4], colAt(0.4), sf.w, part);
        mb.fan(cen, ring, HARD, q < 0);
      }
    }
  },

  /** Thagomizer / tail spikes: pairs of spikes near the tail tip. */
  tailSpikes(c, cfg) {
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.pairs; i++) {
      const s = lerp(s0, s1, cfg.pairs === 1 ? 0 : i / (cfg.pairs - 1));
      for (const sd of [1, -1]) {
        const sf = c.surface(s, sd * (cfg.th ?? 1.0));
        const dir = new V3().addScaledVector(c.X, sd).addScaledVector(sf.up, cfg.up ?? 0.9).addScaledVector(sf.tan, -(cfg.back ?? 0.5)).normalize();
        c.spike(sf.p.clone().addScaledVector(dir, -cfg.r), dir, cfg.len, cfg.r, sf.w, c.COL.horn, c.COL.ivory, { seg: 6, rings: 3 });
      }
    }
  },

  /** Ankylosaur tail club: two big side knobs and a smaller end knob (pale on top, `dark` below). */
  club(c, cfg) {
    const sf = c.surface(cfg.f != null ? c.sOf(cfg.f) : (cfg.s ?? 0.02), 0);
    const cen = new V3(0, sf.r.y, sf.r.z);
    const col = c.lin(cfg.color ?? 0xcbbd9a), dark = c.lin(cfg.dark ?? cfg.color ?? 0xcbbd9a);
    const shade = (t) => mixc(col, dark, sstep(0.15, 0.7, t));
    for (const sd of [1, -1]) c.ellipsoid(cen.clone().addScaledVector(c.X, sd * cfg.r * 0.55), cfg.r * 0.8, cfg.r * 0.62, cfg.r, sf.w, shade, HARD, null, [0.5, 0.5], 8, 6);
    c.ellipsoid(cen.clone().addScaledVector(sf.tan, -cfg.r * 0.55), cfg.r * 0.6, cfg.r * 0.5, cfg.r * 0.7, sf.w, shade, HARD, null, [0.5, 0.5], 8, 6);
  },

  /**
   * Rows of armour on the back. Default: keeled scutes (low roof-shaped plates with a ridge
   * along the body, 6 triangles each); spiky: cones pointing outwards (side spikes).
   * angles = where round the body (radians from the back midline), mirrored left / right.
   */
  armor(c, cfg) {
    const { mb } = c;
    const col = c.lin(cfg.color ?? 0xd6c9a8), tipCol = c.lin(cfg.tipColor ?? 0xf3ead2);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.rows; i++) {
      const f = cfg.rows === 1 ? 0.5 : i / (cfg.rows - 1);
      const s = lerp(s0, s1, f);
      const r = c.spine.atS(s);
      const scale = cfg.taper ? Math.max(0.4, Math.min(1, (r.w / c.spec._maxW) * 1.15)) : 1;
      for (const th of cfg.angles) {
        for (const sd of th === 0 ? [1] : [1, -1]) {
          const sf = c.surface(s, sd * th);
          const size = cfg.size * scale;
          if (cfg.spiky) {
            const dir = sf.n.clone().addScaledVector(sf.up, cfg.lift ?? 0.2).addScaledVector(sf.tan, -(cfg.sweep ?? 0)).normalize();
            c.spike(sf.p.clone().addScaledVector(sf.n, -size * 0.3), dir, size * (cfg.spikeLen ?? 2.2), size * 0.8, sf.w, col, tipCol, { seg: 6, rings: 3 });
            continue;
          }
          // local frame (side, n, tan) is right-handed
          const side = new V3().crossVectors(sf.n, sf.tan).normalize();
          const L = size * (cfg.long ?? 1.25), W = size * (cfg.wide ?? 1), Hh = size * (cfg.height ?? 0.5);
          const o = sf.p.clone().addScaledVector(sf.n, -size * 0.05);
          const P = (b, h, a) => o.clone().addScaledVector(side, b).addScaledVector(sf.n, h).addScaledVector(sf.tan, a);
          for (const q of [1, -1]) { // one slope each side of the keel, own smoothing part = crisp ridge
            const part = mb.newPart('scute');
            const V = (p, cc) => mb.v(p, [0.5, 0.5], [0, 0], cc, sf.w, part);
            const F = V(P(0, 0, L), col), K = V(P(0, 0, -L), col), S = V(P(q * W, 0, 0), col);
            const R1 = V(P(0, Hh, L * 0.35), tipCol), R2 = V(P(0, Hh, -L * 0.35), tipCol);
            if (q > 0) { mb.tri(F, S, R1, HARD); mb.tri(R1, S, R2, HARD); mb.tri(R2, S, K, HARD); }
            else { mb.tri(F, R1, S, HARD); mb.tri(R1, R2, S, HARD); mb.tri(R2, K, S, HARD); }
          }
        }
      }
    }
  },

  /**
   * Spinosaur sail / dorsal ridge: thin fin following the spine. With `bands` (a list of
   * colours) it is painted in bright vertical bands of its own instead of the skin pattern.
   */
  sail(c, cfg) {
    const { mb } = c;
    const N = cfg.n ?? 22, Hn = 4;
    const left = [], right = [];
    const part = mb.newPart('sail'), partR = mb.newPart('sail');
    const tint = c.lin(cfg.tint ?? 0xffffff), tintTop = c.lin(cfg.tintTop ?? 0xffc9a0);
    const bands = cfg.bands ? cfg.bands.map(c.lin) : null;
    const baseCol = c.lin(cfg.baseColor ?? 0x777777), edge = c.lin(cfg.edge ?? cfg.bands?.[0] ?? 0xffffff);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const s = lerp(s0, s1, f);
      const sf = c.surface(s, 0);
      const prof = Math.pow(Math.sin(Math.PI * Math.pow(f, cfg.skew ?? 1)), cfg.pow ?? 0.6);
      const h = cfg.h * prof * (1 + (cfg.ripple ?? 0.04) * Math.cos(i * Math.PI));
      const rowL = [], rowR = [];
      for (let k = 0; k <= Hn; k++) {
        const u = k / Hn;
        const th = cfg.thick * (1 - u) * (0.4 + 0.6 * prof);
        const p = sf.p.clone().addScaledVector(sf.up, -0.02 + h * u);
        let cc;
        if (bands) {
          const band = bands[Math.floor(i / (cfg.bandW ?? 2)) % bands.length];
          cc = mixc(mixc(baseCol, band, sstep(0.0, 0.3, u)), edge, sstep(0.8, 1, u));
        } else {
          const col = mixc(tint, tintTop, u * u);
          const stripe = (i % 2 === 0) ? 1 : 0.9;
          cc = [col[0] * stripe, col[1] * stripe, col[2] * stripe];
        }
        const uv = [sf.r.s * U_BODY, lerp(0.97, cfg.vTop ?? 0.62, Math.min(1, u * 2.5))];
        rowL.push(mb.v(p.clone().addScaledVector(c.X, th), uv, [s * 20, u * 3], cc, sf.w, part));
        rowR.push(mb.v(p.clone().addScaledVector(c.X, -th), uv, [s * 20, u * 3], cc, sf.w, partR));
      }
      left.push(rowL); right.push(rowR);
    }
    mb.grid(left, bands ? HARD : SKIN, true);
    mb.grid(right, bands ? HARD : SKIN, false);
  },

  /**
   * Hadrosaur tube crest (Parasaurolophus) or any curved lump on the skull.
   * path = quadratic bezier [z, y] in head space. With `color` it gets its own bright
   * colour (blending in from `color0` at the root) instead of the skin pattern.
   */
  crest(c, cfg) {
    const { mb, hl, headSkin } = c;
    const part = mb.newPart('crest');
    const N = cfg.n ?? 9, Mr = 8;
    const rows = [];
    const hard = cfg.color != null;
    const tint = c.lin(hard ? (cfg.color0 ?? cfg.color) : (cfg.tint ?? 0xffffff)), tintEnd = c.lin(hard ? cfg.color : (cfg.tintEnd ?? 0xff9a7a));
    const group = hard ? HARD : SKIN;
    const [p0, p1, p2] = cfg.path;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const z = (1 - t) * (1 - t) * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0];
      const y = (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1];
      const dz = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
      const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
      const l = Math.hypot(dz, dy) || 1;
      const ny = dz / l, nz = -dy / l; // perpendicular in plane
      // rounded end: the last rings close in like the end of a sausage
      // `taper`: the front grows out of the forehead instead of starting as a blunt step
      const rr = lerp(cfg.r0, cfg.r1, t) * (i === N ? 0.5 : i === N - 1 ? 0.88 : 1) * (cfg.taper ? lerp(0.3, 1, sstep(0, cfg.taper, t)) : 1);
      const row = [];
      for (let j = 0; j <= Mr; j++) {
        const th = (2 * Math.PI * j) / Mr;
        const ox = Math.sin(th) * rr * (cfg.flat ?? 0.7), on = Math.cos(th) * rr;
        row.push(mb.v(hl(ox, y + ny * on, z + nz * on), [c.headU(0.3), lerp(0.9, 0.62, Math.min(1, t * 3))], [t * 4, j / Mr * 3], mixc(tint, tintEnd, sstep(0, cfg.blend ?? 1, t)), headSkin, part));
      }
      rows.push(row);
    }
    mb.grid(rows, group);
    const e = cfg.r1 * 0.35 / (Math.hypot(p2[1] - p1[1], p2[0] - p1[0]) || 1);
    const end = mb.v(hl(0, p2[1] + (p2[1] - p1[1]) * e, p2[0] + (p2[0] - p1[0]) * e), [c.headU(0.3), 0.95], [0, 0], tintEnd, headSkin, part);
    mb.fan(end, rows[N], group);
  },

  /**
   * Flat bony crests in pairs (the Dilophosaurus, December 2026) or a single midline fin.
   * list = [{ t (its middle along the head), x (off the midline), y (its foot, head-local), y1 (the foot at its front end:
   *   it follows the skull down to the snout; default y), len, h, lean (outwards), color (top), base (foot),
   *   outline: [[a (−0.5 back … 0.5 front), height share]], rim (a pale edge round it), rimW (its width, a share of h),
   *   name (the mesh part: 'plate' keeps hats out of it, fit.js) }]
   */
  fins(c, cfg) {
    for (const f of cfg.list) {
      const outline = f.outline ?? [[-0.5, 0], [-0.45, 0.6], [-0.1, 1], [0.3, 0.75], [0.5, 0]];
      const y1 = f.y1 ?? f.y;
      for (const sd of f.sym === false ? [0] : [1, -1]) {
        const foot = (a) => c.hl((sd || 0) * f.x, lerp(f.y, y1, a + 0.5), (f.t + a * f.len / c.H.len) * c.H.len);
        const part = c.mb.newPart(f.name ?? 'fin');
        const upV = c.hu.clone().addScaledVector(c.X, (sd || 0) * (f.lean ?? 0.2)).normalize();
        const col = c.lin(f.color ?? 0xff8a5c), colB = c.lin(f.base ?? 0xffffff), rim = f.rim != null ? c.lin(f.rim) : null;
        const at = (a, h) => foot(a).addScaledVector(upV, h * f.h);
        const ac = outline.reduce((s, [a]) => s + a, 0) / outline.length, hc = 0.4; // (the middle the inner ring shrinks towards)
        const k = 1 - (f.rimW ?? 0.16);
        const ring = outline.map(([a, h]) => c.mb.v(at(a, h), [0.5, 0.5], [a, h], rim ?? mixc(colB, col, h), c.headSkin, part));
        for (const q of [1, -1]) {
          const cen = c.mb.v(at(ac, hc).addScaledVector(c.X, q * f.h * 0.08), [0.5, 0.5], [0, 0.4], mixc(colB, col, 0.4), c.headSkin, part);
          if (!rim) { c.mb.fan(cen, ring, HARD, q > 0); continue; }
          // the coloured middle, a little thick, and the pale rim from it out to the thin edge (a hard line: the rim's own vertices)
          const off = c.X.clone().multiplyScalar(q * f.h * 0.04);
          const mid = outline.map(([a, h]) => { const ai = ac + (a - ac) * k, hi = hc + (h - hc) * k; return c.mb.v(at(ai, hi).add(off), [0.5, 0.5], [ai, hi], mixc(colB, col, hi), c.headSkin, part); });
          const edge = outline.map(([a, h]) => { const ai = ac + (a - ac) * (k + 0.01), hi = hc + (h - hc) * (k + 0.01); return c.mb.v(at(ai, hi).add(off), [0.5, 0.5], [ai, hi], rim, c.headSkin, part); });
          c.mb.fan(cen, mid, HARD, q > 0);
          c.mb.grid([edge, ring], HARD, q < 0);
        }
      }
    }
  },

  /** Simple spiky tufts: narrow cones fanned from a point on the body. */
  quills(c, cfg) {
    const col = c.lin(cfg.color ?? 0xffffff), tipCol = c.lin(cfg.tip ?? 0xffffff);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.n; i++) {
      const f = cfg.n === 1 ? 0.5 : i / (cfg.n - 1);
      const s = lerp(s0, s1, f);
      for (const sd of cfg.sym ? [1, -1] : [1]) {
        const sf = c.surface(s, sd * (cfg.th ?? 0));
        const dir = sf.n.clone().multiplyScalar(cfg.out ?? 0.6).addScaledVector(sf.tan, -(cfg.back ?? 1)).addScaledVector(sf.up, cfg.up ?? 0.3).normalize();
        const len = cfg.len * (0.6 + 0.4 * Math.sin(Math.PI * f));
        c.spike(sf.p.clone().addScaledVector(dir, -len * 0.1), dir, len, cfg.r, sf.w, col, tipCol, { seg: 4, rings: 2, flat: 0.25, side: new V3().crossVectors(dir, sf.n.lengthSq() ? sf.n : c.X).normalize() });
      }
    }
  },

  /**
   * Rows of flat feathers on the body: a mane, a tail fan, fluff. th = where round the body
   * (0 = back midline). plane: 'up' = the vanes stand in the sagittal plane (seen from the
   * side), 'along' = they lie flat like a fan (seen from above), default = wrapped round the
   * body. cols = colour bands root → tip. len0/len1 scale the length from f0 to f1.
   */
  feathers(c, cfg) {
    const cols = cfg.cols.map(c.lin);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.n; i++) {
      const f = cfg.n === 1 ? 0.5 : i / (cfg.n - 1);
      const s = lerp(s0, s1, f);
      for (const sd of cfg.sym ? [1, -1] : [1]) {
        const sf = c.surface(s, sd * (cfg.th ?? 0));
        const dir = sf.n.clone().multiplyScalar(cfg.out ?? 0.3).addScaledVector(sf.tan, -(cfg.back ?? 1)).addScaledVector(sf.up, cfg.up ?? 0).normalize();
        const len = cfg.len * lerp(cfg.len0 ?? 1, cfg.len1 ?? 1, f);
        const across = cfg.plane === 'up' ? sf.up.clone() : cfg.plane === 'along' ? sf.tan.clone() : new V3().crossVectors(sf.tan, sf.n);
        c.feather(sf.p.clone().addScaledVector(dir, -len * 0.06), dir, across, len, cfg.wid * lerp(cfg.wid0 ?? 1, cfg.wid1 ?? 1, f), sf.w, cols, { tip: cfg.tip ?? 0.4 });
      }
    }
  },

  /**
   * Feather fan at the end of the tail: two banded, leaf-shaped vanes that follow the tail,
   * tilted up into a shallow V so the fan shows from the side as well as from above.
   * f0 → f1 = the stretch of tail it covers, ext = how far it runs on past the tip.
   */
  fan(c, cfg) {
    const { mb } = c;
    const cols = cfg.cols.map(c.lin);
    const [s0, s1] = c.span(cfg);
    const N = cfg.n ?? 9, tilt = (cfg.tilt ?? 38) * DEG;
    const tip = c.surface(s1, 0), ext = cfg.ext ?? 0.2;
    for (const sd of [1, -1]) {
      const pa = mb.newPart('fan'), pb = mb.newPart('fan');
      const ra = [], rb = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, along = t * (1 + ext);
        const sf = along <= 1 ? c.surface(lerp(s0, s1, along), 0) : tip;
        const cen = new V3(0, sf.r.y, sf.r.z);
        if (along > 1) cen.addScaledVector(tip.tan, -(along - 1) * Math.abs(s1 - s0) * c.spine.L);
        const w = cfg.wid * Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * t)), 0.8) + sf.r.w * (along <= 1 ? 1 : 0);
        const edge = cen.clone().addScaledVector(c.X, sd * w * Math.cos(tilt)).addScaledVector(sf.up, w * Math.sin(tilt));
        const col = cols[Math.min(cols.length - 1, Math.floor(t * cols.length))];
        // a hard edge between bands: every row is written twice, once in each neighbour's colour
        const prev = cols[Math.min(cols.length - 1, Math.floor(Math.max(0, t - 1e-6) * cols.length))];
        for (const [rows, part] of [[ra, pa], [rb, pb]]) {
          if (i > 0 && prev !== col) rows.push([mb.v(cen, [0.5, 0.5], [0, t], prev, sf.w, part), mb.v(edge, [0.5, 0.5], [1, t], prev, sf.w, part)]);
          rows.push([mb.v(cen, [0.5, 0.5], [0, t], col, sf.w, part), mb.v(edge, [0.5, 0.5], [1, t], col, sf.w, part)]);
        }
      }
      mb.grid(ra, HARD, sd > 0);
      mb.grid(rb, HARD, sd < 0);
    }
  },

  /** A tuft of feathers on the skull, fanned backwards (a soft crest). */
  plume(c, cfg) {
    const cols = cfg.cols.map(c.lin);
    for (let i = 0; i < cfg.n; i++) {
      const f = cfg.n === 1 ? 0.5 : i / (cfg.n - 1);
      const a = lerp(cfg.a0 ?? 12, cfg.a1 ?? 55, f) * DEG;
      const lean = (i % 2 ? 1 : -1) * (cfg.splay ?? 0.25);
      const base = c.hl(lean * (cfg.x ?? 0.02), cfg.y, (cfg.t - f * (cfg.dt ?? 0.1)) * c.H.len);
      const dir = c.hf.clone().multiplyScalar(-Math.cos(a)).addScaledVector(c.hu, Math.sin(a)).addScaledVector(c.X, lean * 0.6);
      // vanes tilted like a roof: seen from the side and from the front
      const across = c.hu.clone().addScaledVector(c.X, lean > 0 ? -1.2 : 1.2);
      c.feather(base, dir, across, cfg.len * (0.75 + 0.5 * Math.sin(Math.PI * f)), cfg.wid, c.headSkin, cols);
    }
  },

  /** Soft skin-coloured lumps on the head: brow ridges, bosses. list = [{t, x, y, r:[rx,ry,rz], v}] */
  lumps(c, cfg) {
    for (const l of cfg.list) {
      for (const sd of l.sym === false ? [0] : [1, -1]) {
        c.ellipsoid(c.hl(sd * l.x, l.y, l.t * c.H.len), l.r[0], l.r[1], l.r[2], c.headSkin, WHITE, SKIN, [c.X, c.hu, c.hf], [c.headU(l.t), l.v ?? 0.92], 8, 5);
      }
    }
  },

  /**
   * Pachycephalosaurus (#111): the thick bony dome on the skull roof. It is drawn with the SKIN material and mapped onto
   * the head's own texture (skin.js paints the dome's ochre into the skull-top strip of it, `DOME_V`), so its lower half
   * is the head's pink, matte and pebbly, and only the top is bone: a darker ochre with freckles and pits. A smooth,
   * shiny, flat-coloured dome read as an egg or a bald scalp, the first time pale, the second tan (two reviews).
   * At the back corners of the skull a few BLUNT knobs of uneven size, coloured like the dome going rose-brown (a ring
   * of pale knobs all round read as a pearl headband, with a crown on it as a tiara), and two little skin-coloured
   * bumps on the snout. Nothing on it is sharp.
   * cfg = { t, y, r: [rx, ry, rz] (head-local), cap: [a, b] (seen from above, the bone fades out from a to b × its radius),
   *   color, freckle (skin.js),
   *   knobs: { n (a side), r, len, sizes: [× r], ring (× r of the dome), drop (below its middle, × ry), up, a0, a1 (the arc, × π), col, tip },
   *   nose: { n, t, dt, r } }. The hat sits on top of it (anchors.hat: domeTop).
   */
  dome(c, cfg) {
    const C = c.hl(0, cfg.y, cfg.t * c.H.len), [rx, ry, rz] = cfg.r;
    { // the dome: an ellipsoid skinned to the head, its texture coordinates on the head's (skin.js paints the bone there)
      const part = c.mb.newPart('dome'), seg = 14, rows = 8, grid = [], p = new V3();
      for (let i = 0; i <= rows; i++) {
        const ph = (Math.PI * i) / rows, row = [];
        for (let j = 0; j <= seg; j++) {
          const th = (2 * Math.PI * j) / seg;
          p.copy(C).addScaledVector(c.X, rx * Math.sin(ph) * Math.sin(th)).addScaledVector(c.hu, ry * Math.cos(ph)).addScaledVector(c.hf, rz * Math.sin(ph) * Math.cos(th));
          const t = cfg.t + (rz * Math.sin(ph) * Math.cos(th)) / c.H.len;
          // (colour and scale bump projected from above, DOME_V: wrapped round the dome they made rings, a cinnamon bun)
          row.push(c.mb.v(p, [c.headU(t), 1 - DOME_V * Math.abs(Math.sin(ph) * Math.sin(th))], [rx * Math.sin(ph) * Math.sin(th) * 9, rz * Math.sin(ph) * Math.cos(th) * 9], WHITE, c.headSkin, part));
        }
        grid.push(row);
      }
      c.mb.grid(grid, SKIN);
    }
    const K = cfg.knobs;
    if (K) {
      const kc = c.lin(K.col ?? 0xc9925e), kt = c.lin(K.tip ?? 0x9c5a52), sizes = K.sizes ?? [1];
      for (let i = 0; i < K.n; i++) {
        const a = (K.a0 ?? 0.35) * Math.PI + (i / Math.max(1, K.n - 1)) * (K.a1 ?? 0.65) * Math.PI; // round the back of the rim, seen from above (π = straight back)
        const sz = sizes[i % sizes.length];
        for (const sd of [1, -1]) {
          const dx = Math.sin(a) * sd, dz = Math.cos(a);
          const p = C.clone().addScaledVector(c.X, dx * rx * (K.ring ?? 1)).addScaledVector(c.hf, dz * rz * (K.ring ?? 1)).addScaledVector(c.hu, -ry * (K.drop ?? 0.35) * (0.7 + 0.3 * sz));
          const out = new V3().addScaledVector(c.X, dx).addScaledVector(c.hf, dz).addScaledVector(c.hu, K.up ?? 0.4).normalize();
          c.spike(p, out, (K.len ?? K.r * 1.6) * sz, K.r * sz, c.headSkin, kc, kt, { seg: 6, rings: 3, blunt: true, name: 'knob', fade: 1.5 });
        }
      }
    }
    const N = cfg.nose;
    if (N) for (let i = 0; i < N.n; i++) { // skin-coloured: the head's own texture under them
      const sd = N.n === 1 ? 0 : (i % 2 ? 1 : -1), t = N.t + Math.floor(i / 2) * (N.dt ?? 0.08);
      const r = c.hs.reduce((b, q) => (Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b), c.hs[0]);
      const p = c.hl(sd * r.w * 0.45, r.top * 0.85, t * c.H.len);
      c.spike(p, new V3().addScaledVector(c.X, sd * 0.5).addScaledVector(c.hu, 1).addScaledVector(c.hf, 0.3), N.r * 1.4, N.r, c.headSkin, WHITE, WHITE, { seg: 6, rings: 3, blunt: true, name: 'knob', group: SKIN, uv: [c.headU(t), 0.9] });
    }
  },
};
