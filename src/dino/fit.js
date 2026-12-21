// Keeping outfits out of horns, frills, plates, scutes and sails (UX review, December 2026).
// A hat or a neck piece is fitted to the head or the neck by its anchor (build.js), but a
// Triceratops has brow horns where a hat sits and a frill over its neck, an Ankylosaurus has
// cheek horns behind its head, a Stegosaurus starts its plates right behind the skull. Rather
// than a table of numbers per species (which a new species would have to fill in), the hard
// parts of the built mesh itself are the obstacles: outfits.js tries a few spots and sizes and
// takes the biggest one nothing pokes through. Everything here works on the rest pose, in the
// design units of build.js, and needs no browser (tools/check-outfits.mjs runs it in node).
import * as THREE from '../three.js';

const V3 = THREE.Vector3;

/** The parts of the mesh that must not poke through an outfit (mb part names, build.js). */
const HARD = new Set(['spike', 'frill', 'frillBack', 'frillRim', 'plate', 'scute', 'sail']);

/**
 * Points on the hard parts' surfaces, model space (rest pose), no further apart than `step`:
 * a horn has only a few rings of vertices, and a thin brim could slip between them.
 * Cached on the built dinosaur.
 */
export function hardPoints(built, step = 0.03) {
  if (built.hardPoints) return built.hardPoints;
  const mb = built.geometry.userData.mb, P = mb.pos, out = [];
  const a = new V3(), b = new V3(), c = new V3();
  for (const idx of mb.idx) {
    for (let t = 0; t < idx.length; t += 3) {
      if (!HARD.has(mb.partNames[mb.part[idx[t]]])) continue;
      a.fromArray(P, idx[t] * 3); b.fromArray(P, idx[t + 1] * 3); c.fromArray(P, idx[t + 2] * 3);
      const n = Math.min(12, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / step));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const u = i / n, v = j / n, w = 1 - u - v;
        out.push(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v);
      }
    }
  }
  return (built.hardPoints = new Float32Array(out));
}

const NA = 24; // sectors round the axis

/**
 * The space an outfit piece takes, as rings round its own axis (`axis` 'y' for a hat: up;
 * 'z' for neck wear: along the neck): for each slice along the axis and each sector round it,
 * how far in and how far out the piece reaches. Above `solidFrom` (a hat's crown) everything
 * inside counts as filled, below it only the piece itself (the headphones' cups, a collar round
 * a neck).
 */
export function pieceShape(obj, axis = 'y', solidFrom = Infinity, step = 0.03) {
  obj.updateMatrixWorld(true);
  const pts = [];
  const a = new V3(), b = new V3(), c = new V3();
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
    const at = (k, v) => v.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(m.matrixWorld);
    for (let t = 0; t + 2 < n; t += 3) {
      at(t, a); at(t + 1, b); at(t + 2, c);
      const s = Math.min(8, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / step));
      for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) {
        const u = i / s, v = j / s, w = 1 - u - v;
        pts.push(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v);
      }
    }
  });
  const cyl = (x, y, z) => (axis === 'y' ? [y, Math.hypot(x, z), Math.atan2(z, x)] : [z, Math.hypot(x, y), Math.atan2(y, x)]);
  let h0 = Infinity, h1 = -Infinity, rMax = 0;
  for (let i = 0; i < pts.length; i += 3) { const [h, r] = cyl(pts[i], pts[i + 1], pts[i + 2]); h0 = Math.min(h0, h); h1 = Math.max(h1, h); rMax = Math.max(rMax, r); }
  const nb = Math.max(4, Math.min(60, Math.ceil((h1 - h0) / step))), bh = (h1 - h0) / nb || 1;
  const lo = new Float32Array(nb * NA).fill(Infinity), hi = new Float32Array(nb * NA).fill(-Infinity);
  for (let i = 0; i < pts.length; i += 3) {
    const [h, r, phi] = cyl(pts[i], pts[i + 1], pts[i + 2]);
    const bi = Math.min(nb - 1, Math.floor((h - h0) / bh)), si = Math.floor(((phi / (Math.PI * 2)) + 1) * NA) % NA;
    for (let ds = -1; ds <= 1; ds++) { // (and the neighbouring sectors: a sparse mesh leaves no gaps)
      const k = bi * NA + ((si + ds + NA) % NA);
      if (r < lo[k]) lo[k] = r;
      if (r > hi[k]) hi[k] = r;
    }
  }
  return { axis, h0, h1, bh, nb, lo, hi, rMax, solidFrom, cyl };
}

/**
 * How many obstacle points (model space) are inside the piece placed with its origin at `o`,
 * its axes `right`, `up`, `fwd` (model space, unit) and scale `k`; `margin` in piece units.
 * Points further than `reach` (model units) from the origin are skipped.
 */
export function countClashes(shape, pts, o, right, up, fwd, k, margin, skin = null) {
  const reach = (Math.max(shape.rMax, Math.abs(shape.h0), Math.abs(shape.h1)) + margin) * k * 1.5, r2 = reach * reach;
  let n = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const dx = pts[i] - o.x, dy = pts[i + 1] - o.y, dz = pts[i + 2] - o.z;
    if (dx * dx + dy * dy + dz * dz > r2) continue;
    const x = (dx * right.x + dy * right.y + dz * right.z) / k, y = (dx * up.x + dy * up.y + dz * up.z) / k, z = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / k;
    if (skin) { // (neck wear: what grows out of the neck less than skin.tol is under it, like a scarf over low scutes)
      const yy = y + skin.cy, rho = Math.hypot(x / skin.w, yy / (yy > 0 ? skin.ht : skin.hb));
      if (rho < 1 || (rho - 1) * Math.hypot(x, yy) / rho < skin.tol) continue;
    }
    const Y = shape.axis === 'y', h = Y ? y : z;
    if (h < shape.h0 - margin || h > shape.h1 + margin) continue;
    const r = Y ? Math.hypot(x, z) : Math.hypot(x, y), phi = Y ? Math.atan2(z, x) : Math.atan2(y, x);
    const bi = Math.max(0, Math.min(shape.nb - 1, Math.floor((h - shape.h0) / shape.bh)));
    const kk = bi * NA + Math.floor(((phi / (Math.PI * 2)) + 1) * NA) % NA;
    if (shape.hi[kk] === -Infinity) continue;
    if (r <= shape.hi[kk] + margin && (h >= shape.solidFrom || r >= shape.lo[kk] - margin)) n++;
  }
  return n;
}

/**
 * The highest vertex of the named parts along `up` (model space, rest pose), among those within `side` of the
 * middle (x = 0): where a hat can perch on the top of a Triceratops's frill. Null if the dinosaur has none.
 */
export function hardTop(built, names, up, side = Infinity) {
  const mb = built.geometry.userData.mb, P = mb.pos, want = new Set(names);
  let best = null, bd = -Infinity;
  for (const idx of mb.idx) for (const i of idx) {
    if (!want.has(mb.partNames[mb.part[i]]) || Math.abs(P[i * 3]) > side) continue;
    const d = P[i * 3] * up.x + P[i * 3 + 1] * up.y + P[i * 3 + 2] * up.z;
    if (d > bd) { bd = d; best = i; }
  }
  return best == null ? null : new V3().fromArray(P, best * 3);
}

/** Open sheets inside the mouth: not a body a piece can be inside of. */
const OPEN = new Set(['palate', 'mouthfloor', 'cheekIn']);

/**
 * The skin's triangles: every part but the hard ones (HARD: sheets and spikes) and the mouth's inner sheets, model
 * space, rest pose: 9 numbers a triangle, its outward normal (3) and its part (each part is a closed body of its own:
 * the trunk, the head, a leg…). Cached on the built dinosaur.
 */
export function skinTris(built) {
  if (built.skinTris) return built.skinTris;
  const mb = built.geometry.userData.mb, P = mb.pos, N = built.geometry.attributes.normal.array, tri = [], nor = [], part = [];
  for (const idx of mb.idx) {
    for (let t = 0; t < idx.length; t += 3) {
      const name = mb.partNames[mb.part[idx[t]]];
      if (HARD.has(name) || OPEN.has(name)) continue;
      let nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 3; k++) { const i = idx[t + k]; tri.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nx += N[i * 3]; ny += N[i * 3 + 1]; nz += N[i * 3 + 2]; }
      nor.push(nx, ny, nz); part.push(mb.part[idx[t]]);
    }
  }
  const parts = mb.partNames.length;
  return (built.skinTris = { tri: new Float32Array(tri), nor: new Float32Array(nor), part: new Int32Array(part), parts, best: new Float64Array(parts), back: new Uint8Array(parts) });
}

/**
 * The skin's triangles within r of the point c (model space): the few that can matter for one outfit piece.
 * Same layout as skinTris.
 */
export function skinNear(built, c, r) {
  const { tri, nor, part, parts } = skinTris(built), T = [], N = [], Pa = [];
  for (let t = 0, n = 0, j = 0; t < tri.length; t += 9, n += 3, j++) {
    const x = (tri[t] + tri[t + 3] + tri[t + 6]) / 3 - c.x, y = (tri[t + 1] + tri[t + 4] + tri[t + 7]) / 3 - c.y, z = (tri[t + 2] + tri[t + 5] + tri[t + 8]) / 3 - c.z;
    if (x * x + y * y + z * z > r * r) continue;
    for (let k = 0; k < 9; k++) T.push(tri[t + k]);
    N.push(nor[n], nor[n + 1], nor[n + 2]); Pa.push(part[j]);
  }
  return { tri: new Float32Array(T), nor: new Float32Array(N), part: new Int32Array(Pa), parts, best: new Float64Array(parts), back: new Uint8Array(parts) };
}

/**
 * Is the point (px, py, pz) under the skin? Each part is a closed body (they overlap: a big baby head sits over the
 * neck): it is inside one when the first of that part's triangles a ray from it along d meets faces the way the ray
 * goes (the ray leaves that body there). Möller–Trumbore.
 */
export function underSkin(skin, px, py, pz, dx, dy, dz) {
  const T = skin.tri, Nn = skin.nor, Pa = skin.part, best = skin.best.fill(Infinity), back = skin.back.fill(0);
  for (let t = 0, n = 0, j = 0; t < T.length; t += 9, n += 3, j++) {
    const e1x = T[t + 3] - T[t], e1y = T[t + 4] - T[t + 1], e1z = T[t + 5] - T[t + 2];
    const e2x = T[t + 6] - T[t], e2y = T[t + 7] - T[t + 1], e2z = T[t + 8] - T[t + 2];
    const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (det > -1e-12 && det < 1e-12) continue;
    const inv = 1 / det, sx = px - T[t], sy = py - T[t + 1], sz = pz - T[t + 2];
    const u = (sx * hx + sy * hy + sz * hz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const d = (e2x * qx + e2y * qy + e2z * qz) * inv, p = Pa[j];
    if (d <= 1e-6 || d >= best[p]) continue;
    best[p] = d; back[p] = Nn[n] * dx + Nn[n + 1] * dy + Nn[n + 2] * dz > 0 ? 1 : 0;
  }
  for (let p = 0; p < back.length; p++) if (back[p]) return true;
  return false;
}
