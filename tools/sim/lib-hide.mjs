// Hide and seek in node (#184, #190): the game decides where a dinosaur hides, and whether its head shows in a peek, by
// counting its pixels on a small render (src/scenes/games/hide.js `measure`: the target white, everything opaque black,
// the rest left out). Node has no GPU, so here the same picture is drawn in software: every triangle of the meshes the
// render would draw, into a depth buffer the same size, the target's pixels marked. Back faces are culled as three.js
// does for one-sided materials. The park's merged scenery (tens of thousands of triangles) is drawn once per camera and
// kept. The answer has the render's shape { vis, total, px, near, nearAll }. Not the GPU's exact pixels (no clipping at
// the near plane, pixel centres only), but the same for the same seed: the browser keeps the checks of real pixels.
import * as THREE from '../../src/three.js';
import { seeThrough } from '../../src/scenes/games/hide-spots.js';

const M4 = new THREE.Matrix4(), VP = new THREE.Matrix4(), v = new THREE.Vector3(), iM = new THREE.Matrix4();

/** The meshes a render would draw opaque, under the scene (measure's own rule). */
function drawn(S) {
  const out = [];
  S.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (seeThrough(m)) return; // (the game's own rule: hide-spots.js)
    out.push(o);
  });
  return out;
}

/** Projects a mesh's vertices (posed, if skinned; each instance, if instanced) to the picture: [x, y, z, ok] per vertex. */
function project(o, w, h) {
  const P = o.geometry.attributes.position, n = P.count, inst = o.isInstancedMesh ? o.count : 1, out = [];
  for (let k = 0; k < inst; k++) {
    M4.multiplyMatrices(VP, o.matrixWorld);
    if (o.isInstancedMesh) { o.getMatrixAt(k, iM); M4.multiply(iM); }
    const q = new Float32Array(n * 4), e = M4.elements;
    for (let i = 0; i < n; i++) {
      if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(P, i);
      const x = v.x, y = v.y, z = v.z, W = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (W <= 1e-4) continue; // (behind the camera: its triangles are left out)
      q[i * 4] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / W + 1) / 2 * w;
      q[i * 4 + 1] = ((e[1] * x + e[5] * y + e[9] * z + e[13]) / W + 1) / 2 * h;
      q[i * 4 + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) / W;
      q[i * 4 + 3] = 1;
    }
    // (mirrored by its own matrix only: the projection's determinant is always negative, and counting it made every
    // one-sided mesh draw its back faces, a plane facing the camera none at all: found building the strip's test park)
    out.push({ q, flip: o.matrixWorld.determinant() * (o.isInstancedMesh ? iM.determinant() : 1) < 0 });
  }
  return out;
}

/**
 * Draws a mesh into the depth buffer; its pixels leave `mark` in `own` (0: not the target). proj: its projection, if made.
 * d2, own2: a second depth buffer and its marks, drawn in the same pass (each pixel's test is its own: the same pixels as two
 * passes, the triangles walked once).
 */
function draw(o, w, h, depth, own, mark, proj = project(o, w, h), d2 = null, own2 = null) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material, side = m?.side ?? THREE.FrontSide;
  const I = o.geometry.index, nt = Math.floor((I ? I.count : o.geometry.attributes.position.count) / 3);
  for (const { q, flip } of proj) {
    for (let t = 0; t < nt; t++) {
      const a = I ? I.getX(t * 3) : t * 3, b = I ? I.getX(t * 3 + 1) : t * 3 + 1, c = I ? I.getX(t * 3 + 2) : t * 3 + 2;
      if (!q[a * 4 + 3] || !q[b * 4 + 3] || !q[c * 4 + 3]) continue;
      const ax = q[a * 4], ay = q[a * 4 + 1], az = q[a * 4 + 2], bx = q[b * 4], by = q[b * 4 + 1], bz = q[b * 4 + 2], cx = q[c * 4], cy = q[c * 4 + 1], cz = q[c * 4 + 2];
      if (az > 1 && bz > 1 && cz > 1) continue;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (!area) continue;
      const front = (area > 0) !== flip;
      if (side === THREE.FrontSide && !front) continue;
      if (side === THREE.BackSide && front) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
      if (x0 > x1 || y0 > y1) continue;
      const ia = 1 / area;
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const l0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * ia, l1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * ia, l2 = 1 - l0 - l1;
          if (l0 < 0 || l1 < 0 || l2 < 0) continue;
          const z = l0 * az + l1 * bz + l2 * cz, i = y * w + x;
          if (z < -1 || z > 1) continue;
          if (!(z >= depth[i])) { depth[i] = z; own[i] = mark; }
          if (d2 && !(z >= d2[i])) { d2[i] = z; own2[i] = mark; }
        }
      }
    }
  }
}

const _cache = { key: '', depth: null }, _moving = { still: null, sig: null, depth: null };

/**
 * Everything the moving part's pixels depend on, as numbers: the picture, its meshes and their geometry, where each is and
 * its pose (a skinned mesh's bones), its morphs and instances. The same numbers draw the same pixels.
 */
function movingSig(list, w, h) {
  const s = [w, h, ...VP.elements];
  for (const o of list) {
    const m = Array.isArray(o.material) ? o.material[0] : o.material, g = o.geometry;
    s.push(o.id, g.id, g.attributes.position.version, g.index?.version ?? -1, m?.side ?? -1, ...o.matrixWorld.elements);
    if (o.isSkinnedMesh) { s.push(...o.bindMatrix.elements, ...o.bindMatrixInverse.elements); for (const b of o.skeleton.bones) s.push(...b.matrixWorld.elements); }
    if (o.morphTargetInfluences) s.push(-1, ...o.morphTargetInfluences);
    if (o.isInstancedMesh) s.push(-2, o.count, o.instanceMatrix.version, ...o.instanceMatrix.array.subarray(0, o.count * 16));
  }
  return s;
}
const sameSig = (a, b) => !!a && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

/** measure(G, target, w, probe, mask) as hide.js asks it, drawn in software. */
export function softMeasure(G, target, w = 256, probe = null, mask = null) {
  const S = G.scene, C = G.camera, h = Math.max(32, Math.round(w / (C.aspect || 1.5))), px = w * h;
  S.updateMatrixWorld(true); C.updateMatrixWorld(true);
  VP.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
  const mine = new Set(), moving = new Set();
  target.traverse((o) => mine.add(o));
  for (const a of G.actors ?? []) a.model?.group?.traverse((o) => moving.add(o));
  const all = drawn(S), still = [], rest = [], own0 = [];
  for (const o of all) (mine.has(o) ? own0 : !moving.has(o) && !o.isSkinnedMesh ? still : rest).push(o);
  // the still part of the park (scenery, props, fence) drawn once for this camera and these meshes where they are
  const key = [w, h, ...VP.elements.map((x) => x.toFixed(5)), ...still.map((o) => o.id + ':' + o.matrixWorld.elements.map((x) => x.toFixed(4)).join(',') + (o.isInstancedMesh ? ':' + o.count : ''))].join('|'); // (the whole matrix: a prop grows and wiggles where it stands)
  if (_cache.key !== key) {
    const d = new Float32Array(px).fill(Infinity), z = new Uint8Array(px);
    for (const o of still) draw(o, w, h, d, z, 0);
    _cache.key = key; _cache.depth = d;
  }
  // the moving part (the other dinosaurs, whatever is skinned) drawn over it, and kept while none of it moves: a hider is
  // placed by measuring it at many places in one frame, where only it moves (#226: the same pixels, a fraction of the
  // drawing; SOFT_CHECK=1 draws every picture both ways and fails the run on any difference)
  const sig = movingSig(rest, w, h);
  if (_moving.still !== _cache.key || !sameSig(_moving.sig, sig)) {
    const d = _cache.depth.slice(), z = new Uint8Array(px);
    for (const o of rest) draw(o, w, h, d, z, 0);
    Object.assign(_moving, { still: _cache.key, sig, depth: d });
  }
  // (the target over it, and alone for its whole size: one pass)
  const depth = _moving.depth.slice(), own = new Uint8Array(px), d2 = new Float32Array(px).fill(Infinity), alone = new Uint8Array(px);
  for (const o of own0) draw(o, w, h, depth, own, 1, project(o, w, h), d2, alone);
  if (process.env.SOFT_CHECK) {
    const d = _cache.depth.slice(), z = new Uint8Array(px), e = new Float32Array(px).fill(Infinity), a = new Uint8Array(px);
    for (const o of rest) draw(o, w, h, d, z, 0);
    for (const o of own0) draw(o, w, h, d, z, 1);
    for (const o of own0) draw(o, w, h, e, a, 1);
    if (!z.every((x, i) => x === own[i]) || !d.every((x, i) => Object.is(x, depth[i])) || !a.every((x, i) => x === alone[i]) || !e.every((x, i) => Object.is(x, d2[i]))) { console.log('FAIL  lib-hide: the kept moving part, or the one pass, drew another picture than fresh ones'); process.exitCode = 1; }
  }
  const count = (buf) => { let n = 0; for (let i = 0; i < px; i++) n += buf[i]; return n; };
  const round = (buf) => { // (the probe's window: rows run bottom-up, like the picture's own y)
    if (!probe) return 0;
    const cx = (probe.x + 1) / 2 * w, cy = (probe.y + 1) / 2 * h, r = Math.max(1, probe.r);
    let n = 0;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) n += buf[y * w + x];
    return n;
  };
  const vis = count(own), near = round(own);
  let masked = 0; // (of what shows, the pixels inside `mask`: a rectangle up to the picture's top (the strip) unless y1)
  if (mask) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (x + 0.5) / w * 2 - 1, ny = (y + 0.5) / h * 2 - 1; if (own[y * w + x] && nx > mask.x0 && nx < mask.x1 && ny > mask.y0 && ny < (mask.y1 ?? 1)) masked++; }
  return { vis, total: count(alone), px, near, nearAll: round(alone), masked };
}

/** Hide and seek's pixels drawn in software, for this process (the module is shared by every game the file makes). */
export async function useSoftPixels() {
  const M = await import('../../src/scenes/games/hide.js');
  M.setMeasure(softMeasure);
  return M;
}

/** The target's visible pixels as a buffer (1: its own, not behind anything), with its w and h (the review's strip check). */
export function softBuf(G, target, w = 256) {
  const S = G.scene, C = G.camera, h = Math.max(32, Math.round(w / (C.aspect || 1.5))), px = w * h;
  S.updateMatrixWorld(true); C.updateMatrixWorld(true);
  VP.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
  const mine = new Set(); target.traverse((o) => mine.add(o));
  const all = drawn(S), rest = [], own0 = [];
  for (const o of all) (mine.has(o) ? own0 : rest).push(o);
  const depth = new Float32Array(px).fill(Infinity), own = new Uint8Array(px);
  for (const o of rest) draw(o, w, h, depth, own, 0);
  for (const o of own0) draw(o, w, h, depth, own, 1);
  return { own, w, h };
}
