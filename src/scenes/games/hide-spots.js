// Hide and seek's spots and measuring (#176; split out of hide.js for #181, which keeps the game: its phases, the hiders,
// his taps, the hints, the row, leaving): where a hider can hide in this place and how much of it shows there. Functions
// of the game (its camera, world, buttons) and a spot, not of the game's phases.
//
// The hiding (the owner's worry: "it stands or falls with how the hiding looks and the number of spots"; the spike in
// notes/games/hide.md): every place gets 8–12 spots. Real ones first (the scenery's bushes, rocks, ferns, big leaves and
// tree ferns in view, the decorations and big toys he put out), then hide-and-seek-only props up to ten (a big bush, a
// hollow log, tall grass, boulders), only while the game runs. A hider lies down (the sleep pose, eyes open) right
// behind its spot as the park's camera sees it, turned sideways, and slides along its own length until about the
// wanted share of it still shows (measured: the hider drawn white, everything else black, pixels counted; `measure`).
// That share is the difficulty: about a fifth at first, an eighth later. A spot that cannot hide it well enough (a
// Brachiosaurus behind a fern) is skipped for that one; a long neck over a big bush is fine.
import * as THREE from '../../three.js';
import { GeoBuf, bush, rock, grassTuft, makeRng, col } from '../../world/props.js';
import { THEMES } from '../../world/world.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;

/** Scenery kinds that can hide something (a palm's or a conifer's trunk is too thin, its leaves too high). */
const SCENE_KINDS = new Set(['bush', 'rock', 'fern', 'bigleaf', 'treefern']);
/** How many spots a round wants: real ones first, then props up to this many. */
const WANT_SPOTS = 10, MAX_PROPS = 6, MIN_PROPS = 3;
/**
 * His rungs (the shared level rule; #189, notes/games/pt3/levels.md 3.5: one knob a rung): how much of a hider shows
 * (show), the spots a round wants and the most props it adds for them (spots, props), how many seconds later than rung
 * 0's the hint ladder comes (hint: hide.js LADDER), and whether they hide in the back of the place too (back: scenery up
 * to FAR_BACK m behind the fence, props further back). The number of hiders is his park's, never a knob.
 */
const RG = (show, o = {}) => ({ show, spots: WANT_SPOTS, props: MAX_PROPS, hint: 0, back: false, ...o }), MORE = { spots: 12, props: 8 };
export const RUNGS = [
  RG(0.3, { hint: -2 }), // 0 new: half a body shows; the first hint after 6 s
  RG(0.22), // 1 (first ladder 0)
  RG(0.18, { hint: 3 }), // 2 (1)
  RG(0.14, { hint: 6 }), // 3 (2)
  RG(0.14, { hint: 6, ...MORE }), // 4 new: more spots (12, props up to 8)
  RG(0.11, { hint: 9, ...MORE }), // 5 (3)
  RG(0.09, { hint: 12, ...MORE }), // 6 (4)
  RG(0.09, { hint: 22, ...MORE }), // 7 new: the hints 10 s later
  RG(0.07, { hint: 22, ...MORE }), // 8 new
  RG(0.07, { hint: 22, ...MORE, spots: 14 }), // 9 new: more spots (14)
  RG(0.05, { hint: 22, ...MORE, spots: 14 }), // 10 new: a tail tip, a crest
  RG(0.05, { hint: 37, ...MORE, spots: 14, back: true }), // 11 new: the hints from 45 s; the back of the place too
];
export const SHOW = RUNGS.map((r) => r.show); // (the share of a hider that shows, by rung: the owner, "a tail sticks out at first, less later"; skill.md 3.3)
export const LADDER_V = 2, OLD_TO_NEW = { 1: [1, 2, 3, 5, 6] }; // (a record of the first ladder: its rung where it went)
const SHOW_MIN = 0.04, SHOW_MAX = 0.45; // never all hidden (unfair at three); a spot that leaves more than this out is no spot for it (a little one far away may show more: PX_MIN)
export const INNER = { x0: -0.94, x1: 0.94, y0: -0.94, y1: 0.94 }; // the picture less its edges, the camera's sway twice over (±0.12 m across, ±0.06 m up: about 0.03 of it): what shows there stays in sight (the strip and the ✕ at the top: covered())
export const PX_MIN = 0.0005; // and at least this share of the screen shows (a baby far away: a few pixels are not "a bit of tail"; about 22 × 22 px on a tablet)
const FAR_BEHIND = 4.5, FAR_BACK = 7; // m behind the fence: scenery further back is too far to hide in (the back of the place, the top rung: FAR_BACK)
const PROPS_BEHIND = 3.4, PROPS_BACK = 5.4, TRIES = 3; // m behind the fence: the furthest a prop grows (the back of the place: PROPS_BACK)

// ---------------------------------------------------------------------------------------------------------------- spots
/** The paddock's frame of reference: what the camera looks along (flat), and its right on the screen. */
export function viewDir(G, p) {
  const c = G.camera.position, dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}

/**
 * Does a box's picture (the right and top of its corners on the screen) reach the ✕'s corner? Its outline, not one corner:
 * a turned box can reach under the full-screen button with no single corner there, the right-most corner low and the
 * top-most one to the left (the nightly of 31 Dec 2026: a T. rex's peek, under the button on a phone).
 */
export const underX = (x, right, top) => !!x && right > x.x0 && top > x.y0;

/** Where a point lands on the screen (NDC, -1…1). */
export function ndc(G, x, y, z) { return new V3(x, y, z).project(G.camera); }

/** Is a spot (its foot and its top) in the safe part of the picture (not under the ✕, not off an edge)? */
function inView(G, s) {
  const a = ndc(G, s.pos.x, 0, s.pos.z), b = ndc(G, s.pos.x, s.h, s.pos.z), x = xRect(G);
  const st = stripRect(G);
  const under = (v) => (x && v.x > x.x0 && v.y > x.y0) || inStrip(st, v); // (the ✕ is in the top right corner; this said top left until the owner's play test 2; and the strip at the top)
  const ok = (v) => v.z < 1 && Math.abs(v.x) < 0.9 && v.y > -0.82 && v.y < 0.86 && !under(v);
  return ok(a) && ok(b);
}

/** The red ✕ (and the full-screen button under it) with a finger's margin round it, in the picture's own units (-1 … 1), or null. */
export function xRect(G) {
  let r = G.hud?.xBtn?.getBoundingClientRect?.();
  if (!r || !innerWidth || !innerHeight) return null;
  const f = G.hud.fullBtn;
  let fr = f && !f.hidden && getComputedStyle(f).visibility !== 'hidden' ? f.getBoundingClientRect() : null; // (table-ux.md 4)
  if (!r.width && !G.hud.root?.getBoundingClientRect?.().width) {
    // (no layout at all, as in node: the sizes css/style.css gives them, the ✕ at the top right and the full-screen button
    // centred under it; review: without this the node checks "nobody under the ✕" checked nothing)
    const vm = Math.min(innerWidth, innerHeight) / 100, cl = (a, v, b) => Math.min(b, Math.max(a, v)), phone = innerHeight <= 500 || innerWidth <= 500;
    const xb = phone ? cl(50, 10 * vm, 64) : cl(64, 10 * vm, 80), pad = cl(8, 2 * vm, 18), gap = cl(6, 1.8 * vm, 16), tiny = cl(44, 6.4 * vm, 48);
    r = { left: innerWidth - pad - xb, right: innerWidth - pad, top: pad, bottom: pad + xb, width: xb };
    fr = f && !f.hidden ? { left: innerWidth - pad - xb / 2 - tiny / 2, bottom: pad + xb + gap + tiny, width: tiny } : null;
  }
  if (!r.width) return null;
  const m = 24, left = fr?.width ? Math.min(r.left, fr.left) : r.left, bottom = fr?.width ? Math.max(r.bottom, fr.bottom) : r.bottom;
  return { x0: ((left - m) / innerWidth) * 2 - 1, y0: 1 - ((bottom + m) / innerHeight) * 2 };
}

/**
 * The strip at the top (the rounds and the faces) with a little margin, in the picture's units, or null: the strip's own
 * rectangle where the page has one, else from the sizes in hide.js's CSS (node has no layout). On a phone it covered up
 * to 97 % of a peeking T. rex's head (review, 29 Dec 2026).
 */
export function stripRect(G) {
  const el = G.hud?.root?.querySelector?.('.hidehud');
  if (!el || !innerWidth || !innerHeight) return null;
  let r = el.getBoundingClientRect();
  if (!r.width) {
    const n = el.querySelectorAll('.hface').length, small = innerHeight <= 500, F = small ? 36 : 46, D = small ? 11 : 13; // (sizes as hide.js's plugin css draws them: border-box; change both together)
    const w = Math.max(3 * D + 18, n * F + Math.max(0, n - 1) * 6), h = D + 5 + F;
    r = { left: innerWidth / 2 - w / 2, right: innerWidth / 2 + w / 2, bottom: 8 + h, width: w };
  }
  const m = 8;
  return { x0: ((r.left - m) / innerWidth) * 2 - 1, x1: ((r.right + m) / innerWidth) * 2 - 1, y0: 1 - ((r.bottom + m) / innerHeight) * 2 };
}
export const inStrip = (st, v) => !!st && v.z < 1 && v.x > st.x0 && v.x < st.x1 && v.y > st.y0;

/**
 * A dinosaur's box as it is posed now. three.js keeps a skinned mesh's box from the first time it is measured, whatever
 * its pose was then (`SkinnedMesh.boundingBox`): a crouch, a peek or a head turn never changed it, and every "under the
 * ✕" check of a hider measured a stale box (the review of #190). About 0.35 ms a dinosaur.
 */
export function bodyBox(obj, box = new THREE.Box3()) {
  obj.traverse((o) => { if (o.isSkinnedMesh) o.boundingBox = null; });
  return box.setFromObject(obj);
}

/**
 * A hider where it is: does any of it sit under the ✕ (owner's play test 2), a quarter of its picture under the strip at
 * the top, or its head there (risen to peek), or is its middle off the picture?
 */
export function covered(G, a) {
  const box = bodyBox(a.model.group), x = xRect(G), st = stripRect(G);
  let mx = 0, n = 0, under = false, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const v = ndc(G, i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    mx += v.x; n++;
    if (v.z < 1) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  }
  if (underX(x, x1, y1)) under = true;
  if (st && x1 > x0 && y1 > y0 && x1 > st.x0 && x0 < st.x1 && y1 > st.y0) { // (its box reaches the strip: what of it shows there, in pixels)
    if (inStrip(st, a.model.boneWorld('head', new V3()).project(G.camera))) under = true;
    else { const r = measure(G, a.model.group, 128, null, st); if (r.vis && r.masked > 0.1 * r.vis) under = true; } // (re-review: a box a quarter under it could show mostly there)
  }
  return under || Math.abs(mx / n) > 0.92;
}

/** Not too far away: a dinosaur lying behind a bush deep in the woods is a few pixels (the spike: beyond about 4.5 m behind the fence). */
function near(G, s, far = FAR_BEHIND) { return s.pos.z > -(G.world.bounds.rz + far) && Math.abs(s.pos.x) < G.world.bounds.rx + 6; }
/** Is the spot itself hidden behind something else (a tree in front of it)? */
function hidden(G, s) {
  const c = G.camera.position, d = viewDir(G, s.pos), y = Math.max(0.3, s.h * 0.6);
  return G.world.blocked(c, new V3(s.pos.x - d.x * (s.r + 0.15), y, s.pos.z - d.z * (s.r + 0.15)));
}

/** The scenery's hiding things in view: { kind, src, pos, r (its foot's radius), h, occ }. */
export function sceneSpots(G, back = false) {
  const W = G.world, P = W.scenery?.geometry.attributes.position.array, out = [];
  if (!P) return out;
  for (const o of W.occluders) {
    if (!SCENE_KINDS.has(o.kind) || o.top < 0.55) continue;
    let r = 0; // how far its triangles reach out near the ground (its foot): the hider lies just beyond it
    for (let i = o.i0; i < o.i1; i += 3) if (P[i + 1] < Math.min(1.1, o.top * 0.8)) r = Math.max(r, Math.hypot(P[i] - o.x, P[i + 2] - o.z));
    const s = { kind: o.kind, src: 'scenery', pos: new V3(o.x, 0, o.z), r: Math.max(0.3, r * 0.85), h: o.top, occ: o };
    if (inView(G, s) && near(G, s, back ? FAR_BACK : FAR_BEHIND) && !hidden(G, s)) out.push(s);
  }
  return out;
}

/** Where a decoration or a toy stands as a cover, from its box now: { pos, r, w, h }, or null when it is too small or too tall. */
export function boxSpot(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  const h = box.max.y, r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  if (h < 0.55 || r < 0.3 || h > 6) return null;
  return { pos: new V3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2), r: Math.min(r, 1.6) * 0.8, w: Math.min(r, 1.6), h };
}

/** The decorations and big toys he put out that are big enough to hide behind. */
export function parkSpots(G) {
  const out = [];
  const add = (obj, kind, src) => {
    if (!obj?.parent) return;
    const b = boxSpot(obj); if (!b) return;
    const s = { kind, src, ...b, obj };
    if (inView(G, s)) out.push(s);
  };
  for (const d of G.decor?.list ?? []) if (!d.held && !d.obj?.userData?.far && !d.obj?.userData?.low) add(d.obj, d.id, 'decor');
  const I = G.items ?? {};
  for (const k of ['tramps', 'sandpits', 'seesaws', 'pits', 'bigballs', 'pinsets', 'hoops']) for (const x of I[k] ?? []) if (!x.gone && !x.held) add(x.mesh ?? x.group ?? x.obj, k.replace(/s$/, ''), 'toy');
  return out;
}

// ---------------------------------------------------------------------------------------------- hide-and-seek-only props
const PROP_KINDS = ['bush', 'log', 'grass', 'boulders'];
/** The prop's size: [height, half-width across the view, foot radius in depth]. */
const PROP_SIZE = { bush: [1.4, 1.25, 0.75], log: [0.86, 1.3, 0.48], grass: [1.3, 1.1, 0.55], boulders: [1.45, 1.25, 0.75] };

/** A hide-and-seek-only prop in the place's colours, standing on y = 0 at the origin, long side along x. */
export function makeProp(kind, themeId, seed = 1) {
  const T = THEMES[themeId] ?? THEMES.valley, rnd = makeRng(seed * 31 + PROP_KINDS.indexOf(kind) * 7 + 3), buf = new GeoBuf();
  const pal = { leaf: col(T.leaf), leafDark: col(T.leafDark), grassDark: col(T.grass[0]), grassLight: col(T.grass[1]), bark: col(T.bark), barkLight: col(T.barkLight) };
  const o = new V3();
  if (kind === 'bush') { // three round bushes grown into one, wide and tall
    for (const [x, z, s] of [[-0.75, 0.05, 0.95], [0.1, -0.1, 1.15], [0.85, 0.08, 0.9], [-0.2, 0.25, 0.8]]) bush(buf, o.set(x, 0, z), s, rnd, pal);
  } else if (kind === 'boulders') {
    rock(buf, o.set(-0.45, 0, 0), 1.25, rnd, col(T.rock[0]), col(T.rock[1]));
    rock(buf, o.set(0.65, 0, 0.12), 0.95, rnd, col(T.rock[0]), col(T.rock[1]));
  } else if (kind === 'grass') { // a thick clump of tall grass
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); grassTuft(buf, o.set(Math.cos(a) * r * 1.05, 0, Math.sin(a) * r * 0.45), 0.95 + rnd() * 0.45, rnd, pal); }
  } else { // a hollow log lying across: bark outside, dark inside, light rings at the ends
    const R = 0.42, L = 2.5, M = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, R, 0);
    const outer = new THREE.CylinderGeometry(R, R * 1.04, L, 12, 1, true), inner = new THREE.CylinderGeometry(R * 0.8, R * 0.8, L * 0.995, 12, 1, true);
    buf.add(outer, M, (v) => (Math.sin(v.x * 9 + v.z * 7) > 0.2 ? pal.barkLight : pal.bark));
    buf.add(inner, M, () => col(0x3a2a1c));
    for (const sx of [-1, 1]) {
      const ring = new THREE.RingGeometry(R * 0.8, R * (sx < 0 ? 1.04 : 1), 12, 1);
      buf.add(ring, new THREE.Matrix4().makeRotationY(sx * Math.PI / 2).setPosition(sx * L / 2, R, 0), () => col(0xc9a070));
      ring.dispose();
    }
    outer.dispose(); inner.dispose();
  }
  const g = buf.build();
  g.computeBoundingBox();
  const mesh = new THREE.Mesh(g, propMat());
  mesh.castShadow = true; mesh.receiveShadow = true;
  const [h] = PROP_SIZE[kind], k = h / Math.max(0.1, g.boundingBox.max.y);
  const root = new THREE.Group();
  mesh.scale.setScalar(k);
  root.add(mesh);
  root.userData.kind = kind; root.userData.mesh = mesh; root.userData.k = k;
  return root;
}
let _propMat = null;
function propMat() { return (_propMat ??= new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: true, side: THREE.DoubleSide })); }

/**
 * Do two spots get in each other's way? Side by side across the view they need room between them; one behind the other
 * along the view, the front one's hider must fit between them (a grown-up lying down is about 1.5 m deep).
 */
function crowds(G, a, b) {
  const d = viewDir(G, a.pos), dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
  const across = Math.abs(dx * -d.z + dz * d.x), along = Math.abs(dx * d.x + dz * d.z);
  return across < (a.w ?? a.r) + (b.w ?? b.r) + 0.25 && along < a.r + b.r + 1.7;
}

/**
 * Up to `n` props at free places in the picture: behind the paddock and at its sides (the front stays free for the one
 * who counts), spread out, not on top of a spot, the scenery or a decoration. Returns the spots (not yet in the scene).
 */
export function propSpots(G, taken, n, rnd = Math.random, back = false, more = false) {
  const B = G.world.bounds, cand = [], out = [], deep = -(B.rz + PROPS_BEHIND);
  for (let z = B.rz * 0.6; z >= -(B.rz + (back || more ? PROPS_BACK : PROPS_BEHIND)); z -= 0.6) for (let x = -(B.rx + 1.5); x <= B.rx + 1.5; x += 0.6) {
    if ((z > -2.8 && Math.abs(x) < B.rx * 0.55 + 0.6) || (z > 0 && Math.abs(x) < B.rx * 0.7)) continue; // (the middle at the front is where they count and come back to)
    cand.push(new V3(x + (rnd() - 0.5) * 0.3, 0, z + (rnd() - 0.5) * 0.3));
  }
  const solid = [...taken.map((s) => ({ p: s.pos, r: s.r + 0.6 })), ...G.world.occluders.filter((o) => o.kind !== 'hill' && o.kind !== 'islet').map((o) => ({ p: new V3(o.x, 0, o.z), r: Math.min(o.r, 1.4) + 0.4 })),
    ...(G.decor?.list ?? []).map((d) => ({ p: d.pos, r: (d.solid || 0.4) + 0.5 }))];
  const kinds = [...PROP_KINDS].sort(() => rnd() - 0.5);
  for (let i = 0; i < n; i++) {
    const kind = kinds[i % kinds.length], [h, w, r] = PROP_SIZE[kind];
    let best = null, bd = -1;
    // (more spots than the front has room for (#189: the lab's valley fits 3 to 6 props there): the rest further back,
    // only when the front has none left; the back of the place: anywhere from the start)
    for (const p of cand) {
      if (p.z < deep && !back && (!more || best)) continue;
      const s = { kind, src: 'prop', pos: p, r, h, w };
      if (!inView(G, s) || !inView(G, { pos: new V3(p.x, 0, p.z - r - 1.4), h: 0.6 })) continue; // (the hider lies behind it: that must be in the picture too)
      const near = Math.min(Infinity, ...solid.map((q) => Math.hypot(q.p.x - p.x, q.p.z - p.z) - q.r - Math.max(w, r)));
      if (near < 0 || [...taken, ...out].some((q) => crowds(G, s, q))) continue;
      const apart = Math.min(Infinity, ...[...taken, ...out].map((q) => Math.hypot(q.pos.x - p.x, q.pos.z - p.z) - Math.max(q.w ?? q.r, q.r) - Math.max(w, r)));
      const d = Math.min(near, 3) + Math.min(apart, 4) - Math.max(0, p.z) * 0.25 + rnd() * 0.4; // (spread out, rather behind than in front)
      if (d > bd) { bd = d; best = s; }
    }
    if (!best) break;
    out.push(best);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------- measuring
const _M = { rt: null, buf: null, black: null, white: null };
/**
 * Does `m` (a mesh's material) let the eye see what is behind it? Only what is mostly see-through: under three quarters
 * opaque, drawn without depth (a glow, a ring on the ground) or added on light. The rest hides what is behind it as the
 * eye sees it. (It said "under 0.95" until the owner's play test of 31 Dec 2026: the rainbow's bands, 0.9 and nearly 7 m
 * wide behind the back fence, counted as glass, and on the easiest rung a dinosaur behind a bush beyond the fence lay
 * all but hidden behind them while the game measured a third of it showing.) The node tests draw by the same rule.
 */
export const SOLID = 0.75;
export const seeThrough = (m) => !m || (m.transparent && (m.opacity ?? 1) < SOLID) || m.depthWrite === false || m.blending === THREE.AdditiveBlending;
/**
 * How much of `target` (an Object3D: a dinosaur's model group) the park's camera sees: { vis, total } pixels at a small
 * size (w wide), counted with the target drawn white and everything else black (then: everything else away).
 * probe (optional, { x, y, r }: a point in the picture's own units, -1 … 1, and a radius in the small picture's pixels):
 * also counts the target's visible pixels round that point (`near`) and how many it has there when alone (`nearAll`).
 */
export function measure(G, target, w = 256, probe = null, mask = null) {
  // the park's passing creatures (a turtle crawling by, a bird) are no cover: where one is now says nothing about later
  // (a turtle in front when a hider was put there left it showing half as much once it had crawled on: node tests)
  const by = (G.sights?.movers?.() ?? []).filter((o) => o.visible);
  for (const o of by) o.visible = false;
  try { return _measureWith(G, target, w, probe, mask); } finally { for (const o of by) o.visible = true; }
}
let _measureWith = gpuMeasure;
/** Tests in node (no GPU: tools/sim/lib-hide.mjs) count what shows another way; null puts the pixels back. */
export function setMeasure(f) { _measureWith = f ?? gpuMeasure; }

function gpuMeasure(G, target, w = 256, probe = null, mask = null) {
  const R = G.renderer, S = G.scene, C = G.camera;
  const h = Math.max(32, Math.round(w / (C.aspect || 1.5)));
  // (one target per size, kept: the strip's check measures at 128 and the rest at 256, and rebuilding at every change made
  // a hundred and more targets in one frame behind the dark: review)
  const key = `${w}x${h}`; _M.rts ??= new Map();
  if (!_M.rts.has(key)) _M.rts.set(key, { rt: new THREE.WebGLRenderTarget(w, h), buf: new Uint8Array(w * h * 4) });
  ({ rt: _M.rt, buf: _M.buf } = _M.rts.get(key));
  _M.black ??= new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
  _M.white ??= new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const own = new Set(); target.traverse((o) => own.add(o));
  const saved = [];
  S.traverse((o) => {
    if (o.isMesh) {
      saved.push([o, o.material, o.visible]);
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (own.has(o)) o.material = _M.white;
      else if (seeThrough(m)) o.visible = false;
      else o.material = _M.black;
    } else if (o.isPoints || o.isSprite || o.isLine) { saved.push([o, null, o.visible]); o.visible = false; }
  });
  const bg = S.background, fog = S.fog, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), sm = R.shadowMap.autoUpdate, rt0 = R.getRenderTarget();
  S.background = null; S.fog = null; R.setClearColor(0x000000, 1); R.shadowMap.autoUpdate = false;
  const count = () => { R.setRenderTarget(_M.rt); R.clear(); R.render(S, C); R.readRenderTargetPixels(_M.rt, 0, 0, w, h, _M.buf); let n = 0; for (let i = 0; i < _M.buf.length; i += 4) if (_M.buf[i] > 127) n++; return n; };
  const round = () => { // (the probe's window: rows run bottom-up, like the picture's own y)
    if (!probe) return 0;
    const cx = (probe.x + 1) / 2 * w, cy = (probe.y + 1) / 2 * h, r = Math.max(1, probe.r);
    let n = 0;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && _M.buf[(y * w + x) * 4] > 127) n++;
    return n;
  };
  const inMask = () => { // (of what shows, the pixels inside `mask`, a rectangle on the picture: up to its top unless y1)
    if (!mask) return 0;
    let n = 0;
    const y1 = mask.y1 ?? 1;
    for (let y = Math.max(0, Math.floor((mask.y0 + 1) / 2 * h)); y < h; y++) for (let x = Math.max(0, Math.floor((mask.x0 + 1) / 2 * w)); x <= Math.min(w - 1, Math.ceil((mask.x1 + 1) / 2 * w)); x++) {
      const nx = (x + 0.5) / w * 2 - 1, ny = (y + 0.5) / h * 2 - 1;
      if (nx > mask.x0 && nx < mask.x1 && ny > mask.y0 && ny < y1 && _M.buf[(y * w + x) * 4] > 127) n++;
    }
    return n;
  };
  let vis = 0, total = 0, near = 0, nearAll = 0, masked = 0;
  try {
    vis = count(); near = round(); masked = inMask();
    for (const [o] of saved) if (!own.has(o)) o.visible = false;
    total = count(); nearAll = round();
  } finally {
    for (const [o, m, v] of saved) { if (m) o.material = m; o.visible = v; }
    S.background = bg; S.fog = fog; R.setClearColor(cc, ca); R.shadowMap.autoUpdate = sm; R.setRenderTarget(rt0);
  }
  return { vis, total, px: w * h, near, nearAll, masked };
}

/**
 * Does its head show to the camera, as the model stands now (owner's play test 2: a peek must lift the head over the
 * cover)? The pixels of the dinosaur round its head (a circle half the head's length across) that are not behind
 * anything, against those it has there alone: { shows, k (that share), near, all }.
 */
export function headShows(G, a, w = 256) {
  const m = a.model, hp = m.boneWorld('head', new V3()), v = hp.clone().project(G.camera);
  const C = G.camera, h = Math.max(32, Math.round(w / (C.aspect || 1.5)));
  // the head's length on the small picture: a point that far to the side of it
  const side = new V3().setFromMatrixColumn(C.matrixWorld, 0).multiplyScalar(m.dims.headLen * m.scale * 0.5).add(hp).project(C);
  const r = Math.max(2, Math.hypot((side.x - v.x) / 2 * w, (side.y - v.y) / 2 * h));
  if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return { shows: false, k: 0, near: 0, all: 0 };
  const q = measure(G, m.group, w, { x: v.x, y: v.y, r });
  const k = q.nearAll ? q.near / q.nearAll : 0;
  return { shows: q.near >= 3 && k >= 0.35, k: +k.toFixed(2), near: q.near, all: q.nearAll };
}

/**
 * The placement rule: a dinosaur lies down right behind the spot (as the park's camera sees it), turned sideways, and
 * slides along its own length until about `show` of it still shows. body: { model, set(x, z, heading) } (set puts it
 * there now). Returns { x, z, heading, slide, f (the share that shows), px (the share of the screen), ok } or null.
 */
export function placeBehind(G, body, spot, { show = SHOW[0], side = 1, crouch = 1, samples = 9 } = {}) {
  const m = body.model, s = m.scale, D = m.dims, d = viewDir(G, spot.pos), p = { x: -d.z * side, z: d.x * side };
  const L = D.length * s, mid = ((D.front + D.back) / 2) * s, half = Math.max(0.25, D.bodyR * s * 1.6);
  const reach = (spot.w ?? spot.r) + L * 0.5; // (how far it may slide: the spot's half-width and half itself)
  const back = spot.r + half + 0.1, bx = spot.pos.x + d.x * back, bz = spot.pos.z + d.z * back, heading = Math.atan2(p.x, p.z);
  for (const k in m.pose) m.pose[k] = 0;
  m.pose.crouch = crouch; m.snap(); m.update(0.016);
  const at = (sl) => { const c = sl - mid; body.set(bx + p.x * c, bz + p.z * c, heading); };
  at(0);
  const tot = measure(G, m.group);
  // the share it should show: `show`, but never fewer pixels than PX_MIN (a baby far away shows a bigger part of itself)
  const want = Math.min(0.6, Math.max(show, (PX_MIN * 1.15) / Math.max(1e-6, tot.total / tot.px))), most = Math.max(SHOW_MAX, want + 0.08);
  const probe = (sl) => {
    at(sl);
    const r = measure(G, m.group, 256, null, INNER), f = r.vis / Math.max(1, r.total), px = r.vis / r.px; // (of all of it there: slid along, it is a different size on the screen than where it started)
    // (what shows counts inside the picture less its edges, INNER: a sliver in the outer band comes and goes with the camera's
    // sway; #210's review: placed again after a turn, six of nine went back behind the same cover, a sliver still)
    const pin = r.masked / r.px, fair = f >= SHOW_MIN && pin >= PX_MIN;
    return { slide: sl, f, px, pin, score: Math.abs(f - want) + (fair ? 0 : 1) + (f > most ? 1 : 0) + (Math.abs(sl) / reach) * 0.02 };
  };
  const tried = [];
  for (let i = 0; i < samples; i++) tried.push(probe(samples === 1 ? 0 : (i / (samples - 1) - 0.5) * 2 * reach)); // (from its tail out on one side to its head out on the other)
  // then closer in, between the two neighbours where the share crosses what it should be (the coarse steps jump over it)
  if (samples > 1) {
    let lo = null, hi = null, bestGap = Infinity;
    for (let i = 0; i + 1 < tried.length; i++) {
      const a = tried[i], b = tried[i + 1];
      if ((a.f - want) * (b.f - want) <= 0 && Math.abs(a.f - b.f) > 0.01 && Math.abs(a.slide) + Math.abs(b.slide) < bestGap) { lo = a; hi = b; bestGap = Math.abs(a.slide) + Math.abs(b.slide); }
    }
    for (let k = 0; lo && k < 4; k++) {
      const c = probe((lo.slide + hi.slide) / 2);
      tried.push(c);
      if ((lo.f - want) * (c.f - want) <= 0) hi = c; else lo = c;
    }
  }
  const best = tried.reduce((a, b) => (b.score < a.score ? b : a));
  at(best.slide);
  const c = best.slide - mid;
  return { x: bx + p.x * c, z: bz + p.z * c, heading, slide: best.slide, f: best.f, px: best.px, pin: best.pin, want, ok: best.f >= SHOW_MIN && best.f <= most && best.pin >= PX_MIN * 0.9 };
}

/** Every spot for a round in this place: the real ones in view, then props up to the rung's spots (at least MIN_PROPS, at most its props). */
export function gatherSpots(G, rnd = Math.random, { spots = WANT_SPOTS, props = MAX_PROPS, back = false } = {}) {
  const real = [...parkSpots(G), ...sceneSpots(G, back)];
  // (two real spots on top of each other in the picture are one spot to a child: keep the bigger)
  const keep = [];
  for (const s of real.sort((a, b) => b.h * b.r - a.h * a.r)) {
    const a = ndc(G, s.pos.x, s.h * 0.5, s.pos.z);
    if (keep.some((k) => { const b = ndc(G, k.pos.x, k.h * 0.5, k.pos.z); return Math.hypot((a.x - b.x) * G.camera.aspect, a.y - b.y) < 0.12 || crowds(G, s, k); })) continue;
    keep.push(s);
  }
  const n = Math.max(MIN_PROPS, Math.min(props, spots - keep.length)), more = spots > WANT_SPOTS;
  // (more spots than a round wants at first (#189): the picture has room for about nine across, and one placing finds 3
  // to 6 props for it at the front; so a few placings, the one with the most props kept, the rest further back if it fits)
  let best = propSpots(G, keep, n, rnd, back, more);
  for (let k = 1; more && k < TRIES && best.length < n; k++) { const p = propSpots(G, keep, n, rnd, back, more); if (p.length > best.length) best = p; }
  return { real: keep, props: best };
}
