// Favourite things: every species loves one decoration (`spec.favourite`, species.js).
//
//  - A dinosaur that grows up (stage 2) is given its species' favourite thing: a big present
//    right after the growing-up show ("it is grown up and gets its own place").
//  - With that thing in the park the dinosaur – whatever its size – walks over now and then,
//    all by itself, and does its own little act there. Something to watch, nothing to do:
//    it earns no star (or it would be a star machine).
//  - When the thing has been tidied away it sometimes wishes for it (wish kind `place`,
//    wishes.js); putting it back in the park is the wish fulfilled.
//
// The acts live here so that actor.js only needs a few hooks:
//   think()    → game.favourites.go(actor)             "shall I go to my thing?"
//   _behave()  → game.favourites.behave(actor, dt, P)  in the states `tofav` (walking there) and `fav` (the act)
// A thing is claimed by its user (`it.user`) and let go as soon as the dinosaur is doing
// something else, whatever the reason (a call, bedtime, a scene): see update().
//
// How to add one: notes/architecture.md, "Favourite things".
import * as THREE from '../three.js';
import { SPECIES } from './species.js';
import { stageForXp } from './growth.js';
import { DECOR_IDS, STARTER_DECOR, TREE_TIERS, SUNROCK_TOP, ROARROCK_TOP, LOG_R, LOG_LEN, BATH_Y, BATH_R, TENT, BONK_R, BONK_H, BONK_Y, CONE_R, makeCone, SLIDE, slideY, BONE, STUMP_R, STUMP_H, BLOSSOM_Y, makeBone, LEAFPILE_COLS, BLOSSOM_COLS, STONES, stoneXZ, FRUIT } from '../world/decor.js';
import { makeItemMesh } from '../world/items.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const bump = (t, a, b) => (t < a || t > b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

/** A cone of its own for the Iguanodon's act (its geometry goes with it: drop()). */
const makeConeMesh = () => { const c = makeCone(); c.userData.own = true; return c; };
/** The Allosaurus' chew bone for its act (the decoration's own stays hidden meanwhile: `userData.held`). */
const makeBoneMesh = () => { const b = makeBone(); b.userData.own = true; return b; };
const BARK = [0x6b4a30, 0x8a6440, 0x4f3522];
/**
 * Stand side-on to a thing (the stump to rub on, the leaf pile behind the tail): beside it as standBeside finds a spot,
 * then turned a quarter so the thing is at its flank, the way that faces the child most (+z). Returns the spot or null.
 */
function standSide(G, a, it, F, dist) {
  const p = standBeside(G, a, it, F, dist);
  if (!p) return null;
  const f = F.face, l = f + Math.PI / 2, r = f - Math.PI / 2;
  F.face = Math.cos(l) >= Math.cos(r) ? l : r;
  F.side = F.face === l ? 1 : -1; // (+1: the thing is at its right)
  return p;
}

/** Seconds between two visits of a dinosaur to its thing: something to watch, not a clockwork. */
const EVERY = [55, 85];
const NUTS = [0xd9a85a, 0xf3e2b8, 0x8a5a2e];
const WATER = 0x9fdcff, LEAVES = [0x58a646, 0x9be05a, 0x2f8a3c], MUD = [0x8a6238, 0x6b4a2c, 0xa87c4a];

/** The decoration this species loves (null while its model has not been built). */
export function favouriteOf(sp) {
  const id = SPECIES[sp]?.favourite;
  return id && DECOR_IDS.includes(id) && ACTS[id] ? id : null;
}

/** True the first time the act's clock passes `time` (for the one-off moments of an act). */
function once(F, key, time) {
  if (F.t < time || F.done[key]) return false;
  F.done[key] = true;
  return true;
}

/**
 * Where to stand to be IN or ON a thing: in its middle (a little back), turned three quarters
 * towards the child, so the act is seen from the side and the face stays in view.
 */
function standOn(a, it, F, back = 0) {
  const sx = a.pos.x <= it.pos.x ? 1 : -1;
  const f = new V3(sx, 0, 0.42).normalize();
  F.face = Math.atan2(f.x, f.z);
  return it.pos.clone().addScaledVector(f, -back);
}

/**
 * Where to stand BESIDE a thing, `dist` from its middle and looking at it: to its left or
 * right and a little behind it if there is room (the face turns towards the child), else
 * wherever the paddock allows.
 */
/**
 * Can a stand at p, or is a gift box, a nest, a seesaw or a trampoline in the way? (It could never get there, and gave
 * up on every visit after 16 s, #126.) Decorations are not counted here: standBeside weighs them on its own.
 */
function passingOf(G, a, p) {
  return !(G.obstacles ?? []).some((o) => Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < o.radius + a.radius * 0.6)
    && !(G.items?.tramps ?? []).some((o) => !o.gone && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < o.radius + a.radius * 0.7 + 0.1);
}

/**
 * Where the Dilophosaurus hops off the far end of its stones (dir: +1 along the row's own x): on along the row, a longer
 * hop, a little aside, or off to either side; not in a nest, a gift box or a trampoline (#203, its review: the last hop
 * landed in a nest past the end), nor in a decoration where it can help it (#207). null: nowhere passing.
 */
function stonesOff(G, a, it, dir) {
  const ax = axisOf(it), last = stoneAt(it, dir > 0 ? STONES.n - 1 : 0), side = new V3(ax.z, 0, -ax.x), on = STONES.gap + a.radius;
  const spots = [[on, 0], [on * 0.8, 0.6], [on * 0.8, -0.6], [on * 1.5, 0], [0, STONES.r + a.radius], [0, -(STONES.r + a.radius)]]
    .map(([f, l]) => G.world.clamp(last.clone().addScaledVector(ax, dir * f).addScaledVector(side, l), a.radius * 0.6));
  // (and towards the park's middle, never pulled in by the fence: a row along the fence points at its ring neighbours)
  const mid = new V3(-last.x, 0, -last.z);
  if (mid.lengthSq() > 0.01) { mid.normalize(); for (const k of [on, on * 1.5]) spots.push(G.world.clamp(last.clone().addScaledVector(mid, k), a.radius * 0.6)); }
  // (not in a decoration either, #207: a crowded park sent 18 of 37 hops into one. Every spot in one: the same spots moved
  // out to the decoration's edge, a hop of another length. Best clear of them and a real hop away from the row (the
  // fence pulls spots in, sometimes back between the stones: its review); else within reach of one's edge; none of those
  // either: the first that is passing all the same, and it is pushed out of the decoration)
  const ok = (q) => passingOf(G, a, q) && !inDecor(G, a, it, q, 0.1);
  const good = (q) => passingOf(G, a, q) && !inDecor(G, a, it, q) && q.distanceTo(last) > 0.5 && offRow(q);
  const edge = (q) => {
    const p = q.clone();
    for (let i = 0; i < 3; i++) {
      const o = G.decor.list.find((o) => o !== it && o.solid && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < o.solid + a.radius * 0.6 - 0.1);
      if (!o) break;
      const d = Math.hypot(p.x - o.pos.x, p.z - o.pos.z) || 1e-3, k = (o.solid + a.radius * 0.6) / d;
      p.set(o.pos.x + (p.x - o.pos.x) * k, 0, o.pos.z + (p.z - o.pos.z) * k);
    }
    return G.world.clamp(p, a.radius * 0.6);
  };
  const offRow = (q) => q.distanceTo(last) < 2.4 && Array.from({ length: STONES.n }, (_, i) => stoneAt(it, i)).every((s) => s.distanceTo(q) > STONES.r + a.radius * 0.5);
  const moved = spots.map(edge);
  return spots.find(good) ?? moved.find(good) ?? spots.find(ok) ?? moved.find((q) => ok(q) && offRow(q)) ?? spots.find((q) => passingOf(G, a, q)) ?? null;
}

/** A solid decoration (not it) stands on p: the dinosaur cannot stand there (#207). slack: an edge it still reaches (a walk
 * arrives within 0.14 m of its spot, pushed aside by the decoration). */
function inDecor(G, a, it, p, slack = 0) {
  return G.decor.list.some((o) => o !== it && o.solid && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < o.solid + a.radius * 0.6 - slack);
}

/**
 * The way from a to p (#209): [] straight, [w1, w2, …] round the waypoints, or null: there is no way. Nothing in the park
 * walks round a decoration or a gift box, it only pushes the walker back, so a walk that ran into a wall of two of them
 * (touching, the spot in the bay behind) stood there until it gave up. A grid of 0.2 m over the paddock: a cell is closed
 * where the walker's body (its push, radius × 0.6) would stand in one of them, but `it` (its own thing: it may stand on
 * it); open where it stands now (pressed against one, it may step away) and round the spot (a spot may lie past an edge:
 * inDecor's slack). The shortest way through the open cells, cut to the turns a straight walk cannot skip.
 */
const GIVE = 0.15; // (the push is soft, (overlap) × 6 a second: a walker leans about 0.2 m into one, and squeezed through gaps that much narrower)
export function wayTo(G, a, p, it = null, slack = 0.12) {
  const body = a.radius * 0.6, B = G.world.bounds, x0 = a.pos.x, z0 = a.pos.z;
  const discs = [...(G.obstacles ?? []).map((q) => [q.pos, q.radius + a.radius * 0.1]), ...G.decor.list.filter((o) => o !== it && o.solid && !o.held && o.user !== a).map((o) => [o.pos, o.solid])] // (a gift box pushes from radius × 0.7: Actor._move)
    .map(([q, r]) => [q.x, q.z, r + body - GIVE, Math.hypot(x0 - q.x, z0 - q.z) - 0.02, Math.hypot(p.x - q.x, p.z - q.z) - slack]);
  // (a point is open unless it is deeper in one than where it stands now and than the spot: the way out, the way in)
  const open = (x, z) => discs.every(([qx, qz, R, r0, r1]) => Math.hypot(x - qx, z - qz) >= Math.min(R, r0, r1));
  const leg = (xa, za, xb, zb) => { const n = Math.max(1, Math.ceil(Math.hypot(xb - xa, zb - za) / 0.1)); for (let k = 1; k <= n; k++) if (!open(xa + ((xb - xa) * k) / n, za + ((zb - za) * k) / n)) return false; return true; };
  if (leg(x0, z0, p.x, p.z)) return [];
  const C = 0.2, rx = Math.max(0.5, B.rx - a.radius * 0.5 + GIVE), rz = Math.max(0.5, B.rz - a.radius * 0.5 + GIVE); // (the fence holds it as softly: Actor.update's clamp)
  const ox = Math.max(rx, Math.abs(x0), Math.abs(p.x)) + C, oz = Math.max(rz, Math.abs(z0), Math.abs(p.z)) + C; // (the rim too, if it stands out there)
  const nx = Math.ceil((2 * ox) / C) + 1, nz = Math.ceil((2 * oz) / C) + 1, X = (i) => -ox + i * C, Z = (j) => -oz + j * C;
  const cell = (x, z) => [Math.round((x + ox) / C), Math.round((z + oz) / C)];
  const [si, sj] = cell(x0, z0), [gi, gj] = cell(p.x, p.z), id = (i, j) => j * nx + i;
  const inside = (x, z) => (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1;
  const ok = new Int8Array(nx * nz).fill(-1), cost = new Float64Array(nx * nz).fill(Infinity), from = new Int32Array(nx * nz).fill(-1);
  const near = (i, j, ci, cj) => Math.abs(i - ci) <= 1 && Math.abs(j - cj) <= 1;
  const free = (i, j) => { // (its own cell and the spot's are always open (a spot near an edge: its cell's middle lies deeper in, the review); round them, the fence does not count)
    const k = id(i, j);
    if (ok[k] < 0) ok[k] = (i === si && j === sj) || (i === gi && j === gj) || ((inside(X(i), Z(j)) || near(i, j, si, sj) || near(i, j, gi, gj)) && open(X(i), Z(j))) ? 1 : 0;
    return ok[k] === 1;
  };
  const h = (i, j) => Math.hypot(i - gi, j - gj);
  const heap = [[h(si, sj), si, sj]]; cost[id(si, sj)] = 0;
  const push = (e) => { heap.push(e); let c = heap.length - 1; while (c > 0) { const q = (c - 1) >> 1; if (heap[q][0] <= heap[c][0]) break; [heap[q], heap[c]] = [heap[c], heap[q]]; c = q; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  let found = false;
  const shut = new Uint8Array(nx * nz);
  for (let n = 0; heap.length && n < 20000; n++) {
    const [, i, j] = pop(), k = id(i, j);
    if (shut[k]) continue; // (an older, longer way to a cell already done)
    shut[k] = 1;
    if (i === gi && j === gj) { found = true; break; }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a2 = i + di, b2 = j + dj;
      if ((!di && !dj) || a2 < 0 || b2 < 0 || a2 >= nx || b2 >= nz || !free(a2, b2)) continue;
      const c = cost[k] + (di && dj ? Math.SQRT2 : 1), k2 = id(a2, b2);
      if (c < cost[k2]) { cost[k2] = c; from[k2] = k; push([c + h(a2, b2), a2, b2]); }
    }
  }
  if (!found) return null; // (no way in: walled round, or the spot inside one)
  const path = [];
  for (let k = id(gi, gj); k >= 0 && k !== id(si, sj); k = from[k]) path.push([X(k % nx), Z(Math.floor(k / nx))]);
  path.reverse(); path[path.length - 1] = [p.x, p.z];
  // (cut to its turns: from where it is, on to the furthest point a straight walk reaches)
  const way = [];
  let cx = x0, cz = z0;
  for (let i = 0; i < path.length - 1;) {
    let j = path.length - 1;
    while (j > i && !leg(cx, cz, path[j][0], path[j][1])) j--;
    if (j === path.length - 1) break;
    if (j === i && !leg(cx, cz, path[i][0], path[i][1])) j = i; // (one cell: always a step)
    way.push(new THREE.Vector3(path[j][0], 0, path[j][1])); cx = path[j][0]; cz = path[j][1]; i = j + 1;
  }
  return way;
}

function standBeside(G, a, it, F, dist) {
  const c = it.pos, sx = a.pos.x <= c.x ? -1 : 1;
  const dirs = [[sx, -0.3], [-sx, -0.3], [sx, 0.3], [-sx, 0.3], [0, 1], [-c.x, -c.z], [sx, -1], [-sx, -1]]; // (the last two, in front of it, only when every other side is taken)
  // (not in a decoration, nor in a gift box, a nest, a seesaw or on a trampoline standing beside it: passing, #126)
  const passing = (p) => passingOf(G, a, p);
  const free = (p) => passing(p) && !inDecor(G, a, it, p);
  let best = null, edge = null, first = null;
  for (const [x, z] of dirs) {
    const d = new V3(x, 0, z);
    if (d.lengthSq() < 1e-4) continue;
    d.normalize();
    const p = c.clone().addScaledVector(d, dist), q = G.world.clamp(p.clone(), a.radius * 0.6);
    first ??= q;
    if (q.distanceTo(p) > 0.05) { if (!edge && free(q) && Math.hypot(q.x - c.x, q.z - c.z) > dist * 0.7) edge = q; continue; } // (outside the paddock: pulled in, a spare)
    if (!free(p)) continue;
    best = p; break;
  }
  // (a thing near the fence with a nest on its one open side: a free spot pulled in from the fence beats the first
  // side, which may be the nest; the smoke step found a T. rex at its roar rock doing that, 11 in 40 layouts. Every side
  // taken: the first side as before when only decorations crowd it (they never move: it would never go), but never into
  // a nest, a box, the seesaw or a trampoline: then no visit now (null), it tries again later, when they have gone)
  best ??= edge ?? (passing(first) ? first : null);
  if (!best) return null;
  F.face = Math.atan2(c.x - best.x, c.z - best.z);
  return best;
}

/** The long side of a thing (its local x) on the ground: decorations stand turned a little towards the middle. */
const axisOf = (it) => new V3(Math.cos(it.obj.rotation.y), 0, -Math.sin(it.obj.rotation.y));
/** Stone i of a row of stepping stones (the Dilophosaurus'), on the ground in the park. */
const stoneAt = (it, i, out = new V3()) => { const [x, z] = stoneXZ(i), r = it.obj.rotation.y, c = Math.cos(r), sn = Math.sin(r); return out.set(it.pos.x + c * x + sn * z, 0, it.pos.z - sn * x + c * z); };

/** Like standOn, but lying along the thing's long side (a slab, a log). */
function standAlong(a, it, F) {
  const ax = axisOf(it), sx = a.pos.x <= it.pos.x ? 1 : -1;
  if (ax.x * sx + ax.z * 0.42 < 0) ax.negate();
  F.face = Math.atan2(ax.x, ax.z);
  return it.pos.clone();
}

/** A leap from one spot to another: `k` 0 → 1, feet from height y0 to y1, `h` extra at the top of the arc. */
function leap(a, from, to, k, y0, y1, h) {
  const e = k * k * (3 - 2 * k);
  a.pos.x = from.x + (to.x - from.x) * e; a.pos.z = from.z + (to.z - from.z) * e;
  a.hopY = y0 + (y1 - y0) * e + Math.sin(k * Math.PI) * h;
}

/**
 * The acts, by decoration id.
 *   spot(M, a, it, F)      where the dinosaur walks to (and F.face = the heading it takes there)
 *   act(M, a, F, dt, P)    every frame of the act; F.t = seconds since it stood ready; return true when it is over
 *   end(M, F)              optional: clean up (also runs when the act is cut short)
 *   leave                  true: it walks off afterwards (it stood in / on the thing)
 * a = the Actor, it = the decoration (decor.js list entry), P = the model's pose targets.
 */
const ACTS = {
  /** Spinosaurus: wades in, a fish jumps, snap – and eats it. */
  pond: {
    leave: true,
    spot: (M, a, it, F) => standOn(a, it, F, Math.min(0.45, a.reach * 0.22)),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const fx = Math.sin(F.face), fz = Math.cos(F.face);
      const water = (F.water ??= new V3(it.pos.x + fx * 0.3, 0.09, it.pos.z + fz * 0.3)); // where the fish is: just ahead, still in the pond
      P.tailWag = 0.6;
      if (once(F, 'wade', 0)) { M.splash(a.pos, 8); G.audio.sfx('plop'); G.fx.ripple(it.pos, 0xffffff, 2.2); }
      if (t < 2.2) { // peering into the water … something moves down there
        P.headDown = 0.34 * ramp(t, 0.3, 1.1); P.lookPitch += 0.2 * ramp(t, 0.3, 1.1); P.headTilt = 0.22 * Math.sin(t * 2.6) * ramp(t, 0.8, 1.4);
        if (once(F, 'r1', 1.0) || once(F, 'r2', 1.6)) { G.fx.ripple(water, 0xffffff, 0.9); G.audio.sfx('plop', { gain: 0.35 }); }
        return false;
      }
      if (once(F, 'leap', 2.2)) { // the fish jumps
        F.fish = makeItemMesh('fish');
        F.fishK = [0.5, 0.62, 0.78][a.stage];
        F.fish.scale.setScalar(F.fishK);
        G.scene.add(F.fish);
        M.splash(water, 9); G.fx.ripple(water, 0xffffff, 1.4); G.audio.sfx('plop'); G.audio.sfx('pop', { gain: 0.5, delay: 0.08 });
      }
      const fish = F.fish, mouth = a.mouthPos(M._v);
      if (t < 2.8) { // … in an arc, straight to the open mouth
        const k = ramp(t, 2.2, 2.8), e = k * k * (3 - 2 * k);
        fish.position.lerpVectors(water, mouth, e);
        fish.position.y += Math.sin(k * Math.PI) * (0.45 + mouth.y * 0.3);
        fish.rotation.set(0, F.face + Math.PI / 2, Math.sin(k * 14) * 0.5 + 0.6);
        a.lookTarget = fish.position; a.lookTime = 0.3;
        P.jaw = 0.95 * ramp(t, 2.25, 2.5); P.lookPitch -= 0.1; P.squash = -0.04; P.tailLift = 0.6; P.armWave = 0.5;
        return false;
      }
      if (once(F, 'snap', 2.8)) { G.audio.sfx('munch'); G.fx.stars(mouth.clone(), 3); a.say('happy'); }
      if (t < 4.0) { // got it! Head up, chew, gulp
        const bite = Math.floor((t - 2.8) / 0.38); // 0 1 2 3
        if (bite > (F.bites ?? 0) && bite <= 3) { F.bites = bite; G.audio.sfx('munch'); G.fx.crumbs(mouth.clone(), 0x8fd0f0, 4); }
        const out = a.model.dims.headLen * a.model.scale * 0.3; // held crosswise at the tip of the snout
        fish.position.set(mouth.x + Math.sin(a.heading) * out, mouth.y - 0.03, mouth.z + Math.cos(a.heading) * out);
        fish.rotation.set(0, a.heading, 0.25);
        fish.scale.setScalar(Math.max(0.001, F.fishK * (1 - (F.bites ?? 0) / 3)));
        P.lookPitch = -0.22; P.jaw = 0.12 + 0.3 * Math.abs(Math.sin((t - 2.8) * 9)); P.lidL = 0.6; P.tailWag = 1;
        return false;
      }
      if (once(F, 'yum', 4.0)) {
        M.drop(F, 'fish');
        a.data.needs.food = Math.min(1, a.data.needs.food + 0.15);
        G.fx.hearts(a.bubbleAnchor(), 2);
        a.play(Math.random() < 0.5 ? 'burp' : 'giggle', true);
      }
      return t > 4.3;
    },
    end(M, F) { M.drop(F, 'fish'); },
  },

  /** Brachiosaurus: stretches up and eats from the tree – from the top, once it is big enough to reach it. */
  tree: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, a.reach * 1.02 + 0.42),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      if (!F.leaf) { // the whorl of leaves nearest its mouth: the lowest for a baby, the top one for a grown-up
        const my = a.mouthPos(M._v).y + 0.12;
        const y = TREE_TIERS.reduce((b, c) => (Math.abs(c - my) < Math.abs(b - my) ? c : b));
        const dx = a.pos.x - it.pos.x, dz = a.pos.z - it.pos.z, d = Math.hypot(dx, dz) || 1;
        F.leaf = new V3(it.pos.x + (dx / d) * 0.4, y + 0.05, it.pos.z + (dz / d) * 0.4);
      }
      a.lookTarget = F.leaf; a.lookTime = 0.3;
      P.tailWag = 0.5;
      const mouth = a.mouthPos(M._v);
      if (t < 3.3) {
        const u = (t - 0.5) / 0.9, n = Math.floor(u); // a bite every 0.9 s: three of them
        const ph = u - n;
        if (u >= 0 && n > (F.bites ?? -1) && n < 3) { // snap – and the leaves come off
          F.bites = n; it.wob = Math.max(it.wob, 0.32);
          G.audio.sfx('munch');
          G.fx.burst('crumb', mouth.clone(), 7, { speed: 0.9, up: 0.9, gravity: -4, life: 1.1, size: 0.15, spread: 0.4, colors: LEAVES });
        }
        P.jaw = u < 0 ? 0.7 * ramp(t, 0.1, 0.45) : ph < 0.12 ? 0.05 : ph < 0.75 ? 0.15 + 0.3 * Math.abs(Math.sin(ph * 14)) : 0.75;
        P.lookPitch += u >= 0 && ph < 0.3 ? 0.14 * Math.sin((ph / 0.3) * Math.PI) : 0; // a tug
        return false;
      }
      if (once(F, 'yum', 3.3)) {
        a.data.needs.food = Math.min(1, a.data.needs.food + 0.15);
        G.fx.hearts(a.bubbleAnchor(), 2);
        a.play(Math.random() < 0.5 ? 'burp' : 'giggle', true);
      }
      P.jaw = 0.2; P.lidL = 0.6; P.tailWag = 1;
      return t > 3.6;
    },
  },

  /** Triceratops: pushes its nose into the ferns, rummages and munches. */
  ferns: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, 0.42 + a.reach * 0.92),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const mouth = a.mouthPos(M._v);
      const leaves = (n) => G.fx.burst('crumb', mouth.clone().setY(Math.max(0.3, mouth.y)), n, { speed: 1.1, up: 1.5, gravity: -5, life: 0.9, size: 0.14, spread: 0.3, colors: LEAVES });
      P.tailWag = 0.6;
      if (t < 1.5) { // nose in, and a good rummage
        P.headDown = 0.85 * ramp(t, 0, 0.45); P.shake = t > 0.5 ? 0.4 : 0;
        if (once(F, 'in', 0.45) || once(F, 'rum', 1.0)) { it.wob = Math.max(it.wob, 0.45); leaves(5); G.audio.sfx('pop', { gain: 0.35 }); }
        return false;
      }
      if (t < 4.2) { // … and munch: head up with a mouthful, down for the next
        const u = (t - 1.5) / 0.9, n = Math.floor(u), ph = u - n;
        if (n > (F.bites ?? -1) && n < 3) { F.bites = n; it.wob = Math.max(it.wob, 0.35); G.audio.sfx('munch'); leaves(6); }
        P.headDown = ph < 0.3 ? 0.85 : 0.3; P.jaw = ph < 0.2 ? 0.5 : 0.12 + 0.3 * Math.abs(Math.sin(ph * 15)); P.lidL = 0.5;
        if (ph > 0.3 && ph < 0.4 && !F.done['m' + n]) { F.done['m' + n] = true; G.audio.sfx('munch'); }
        return false;
      }
      if (once(F, 'yum', 4.2)) {
        a.data.needs.food = Math.min(1, a.data.needs.food + 0.15);
        G.fx.hearts(a.bubbleAnchor(), 2);
        a.play(Math.random() < 0.5 ? 'burp' : 'giggle', true);
      }
      return t > 4.5;
    },
  },

  /** Stegosaurus: climbs onto the warm stone, lies down and lets the sun warm its plates. */
  sunrock: {
    spot: (M, a, it, F) => standAlong(a, it, F),
    /** How high the stone is under its feet (it steps up as it walks on). */
    height(a, it) {
      const ax = axisOf(it), dx = a.pos.x - it.pos.x, dz = a.pos.z - it.pos.z;
      const d = Math.hypot(dx * ax.x + dz * ax.z, (dz * ax.x - dx * ax.z) / 0.74);
      return SUNROCK_TOP * it.pop * (1 - ramp(d, 0.7, 1.0));
    },
    act(M, a, F, dt, P) {
      const G = M.game, t = F.t;
      if (t < 5.4) { // down … and bask
        P.crouch = 1; P.lidU = 0.85 * ramp(t, 0.6, 1.4); P.lidL = 0.6; P.tailWag = 0.3; P.bodyRoll = 0.035 * Math.sin(t * 1.6);
        if (once(F, 'purr1', 1.1) || once(F, 'purr2', 3.3)) a.say('purr');
        if (once(F, 'love', 2.4)) G.fx.hearts(a.bubbleAnchor(), 1);
        F.warmT = (F.warmT ?? 0.8) - dt;
        if (F.warmT < 0) { // the warmth shimmers off its plates
          F.warmT = 0.4;
          const c = a.centre(M._v); c.y += a.model.dims.height * a.model.scale * 0.45;
          G.fx.burst('spark', c, 2, { speed: 0.25, up: 0.6, life: 0.9, size: 0.22, additive: true, spread: a.model.dims.length * a.model.scale * 0.35, color: 0xffe27a });
        }
        return false;
      }
      if (once(F, 'up', 5.4)) a.play('wake', true); // a good stretch
      if (t < 7.7) return false;
      if (once(F, 'off', 7.7)) { // … and a little hop down
        F.from = a.pos.clone();
        F.to = G.world.clamp(a.pos.clone().add(M._v.set(Math.sin(a.heading), 0, Math.cos(a.heading)).multiplyScalar(1.1 + a.radius + a.sepOff)), a.radius * 0.6);
        a.say('happy');
      }
      const k = ramp(t, 7.7, 8.25);
      leap(a, F.from, F.to, k, SUNROCK_TOP, 0, a.hopHeight * 0.6);
      F.spot.copy(a.pos);
      P.tailWag = 1; P.jaw = 0.3;
      return k >= 1;
    },
  },

  /** Ankylosaurus: flops into the mud and wallows from side to side, then shakes itself. */
  mud: {
    leave: true,
    spot: (M, a, it, F) => standOn(a, it, F, 0),
    act(M, a, F, dt, P) { return wallow(M, a, F, dt, P); },
  },

  /** T. rex: jumps onto its rock and roars over the valley – and the valley roars back. */
  roarrock: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, 0.95 + a.radius * 0.7),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t, top = ROARROCK_TOP * it.pop;
      if (once(F, 'jump', 0)) { F.from = a.pos.clone(); a.say('chirp'); }
      if (t < 0.6) { leap(a, F.from, it.pos, ramp(t, 0.05, 0.6), 0, top, 0.3 + a.hopHeight * 0.5); F.spot.copy(a.pos); P.tailLift = 0.8; P.armWave = 0.6; return false; }
      a.hopY = top; F.spot.set(it.pos.x, 0, it.pos.z);
      if (once(F, 'land', 0.6)) {
        G.audio.sfx('plop'); G.fx.puff(M._v.set(it.pos.x, top, it.pos.z), 4, 0xffffff, 0.5);
        if (a.stage === 2) G.world.shake = Math.max(G.world.shake, 0.25);
        const sx = F.from.x <= it.pos.x ? 1 : -1; // turn to look out over the park, three quarters towards the child
        F.out = Math.atan2(sx * 0.8, 0.6); a.faceTo = F.out; a.lookTarget = null;
      }
      if (once(F, 'roar', 1.5)) { a.faceTo = null; a.play('roar', true); }
      if (once(F, 'ring1', 1.85) || once(F, 'ring2', 2.25)) G.fx.ripple(it.pos, 0xffffff, 5);
      if (t > 3.3 && t < 5.0) { P.headTilt = 0.3; P.lookPitch = -0.12; P.jaw = 0.12; } // … listening
      if (once(F, 'echo1', 3.5)) { G.audio.voiceVia(a.spec.voice, a.stage, { seed: a.data.seed, gain: 0.34, lowpass: 950 }); G.fx.ripple(it.pos, 0xcfe9ff, 3.2); }
      if (once(F, 'echo2', 4.3)) { G.audio.voiceVia(a.spec.voice, a.stage, { seed: a.data.seed, gain: 0.15, lowpass: 650 }); G.fx.ripple(it.pos, 0xcfe9ff, 2); }
      if (t > 5.0 && t < 5.8) { // "that was me!"
        if (once(F, 'yay', 5.0)) { a.say('happy'); G.fx.stars(a.bubbleAnchor(), 3); }
        a.hopY = top + Math.abs(Math.sin((t - 5.0) * 7.85)) * a.hopHeight * 0.45;
        P.jaw = 0.45; P.tailWag = 1; P.armWave = 1; P.lidL = 0.7; P.tailLift = 0.7;
      }
      if (t < 5.8) return false;
      if (once(F, 'off', 5.8)) { // and down again, on the side with the most room
        const h = F.out ?? a.heading;
        F.to = G.world.clamp(it.pos.clone().add(M._v.set(Math.sin(h), 0, Math.cos(h)).multiplyScalar(1.05 + a.radius)), a.radius * 0.6);
        if (F.to.distanceTo(it.pos) < 0.95 + a.radius * 0.5) F.to.copy(F.from);
      }
      const k = ramp(t, 5.8, 6.35);
      leap(a, it.pos, F.to, k, top, 0, a.hopHeight * 0.5);
      F.spot.copy(a.pos);
      P.tailLift = 0.8;
      return k >= 1;
    },
  },

  /** Velociraptor: slips into the tall grass, ducks, waits … and pounces out. Peekaboo! */
  grass: {
    spot: (M, a, it, F) => standOn(a, it, F, 0),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const rustle = (k, n) => { it.wob = Math.max(it.wob, k); G.fx.burst('crumb', M._v.set(it.pos.x, 0.7, it.pos.z), n, { speed: 0.9, up: 1.2, gravity: -4, life: 0.9, size: 0.12, spread: 0.7, colors: LEAVES }); G.audio.sfx('pop', { gain: 0.3 }); };
      if (once(F, 'in', 0)) rustle(0.5, 4);
      if (t < 2.7) { // hiding: down on its haunches with the head tucked in – then the eyes come up for a look, and down again
        const peek = bump(t, 1.2, 2.1);
        P.sit = 1; P.headDown = 0.55 * (1 - peek); P.lookPitch = 0.3 - 0.5 * peek; P.headTilt = 0.22 * Math.sin(t * 6) * peek; P.tailLift = -0.4;
        if (once(F, 'r1', 1.0) || once(F, 'r2', 2.2)) rustle(0.35, 3);
        if (once(F, 'psst', 1.5)) a.say('sniff');
        return false;
      }
      if (once(F, 'boo', 2.7)) { // out it comes: towards a friend if one is near, else towards the child
        F.from = a.pos.clone();
        let friend = null, bd = 5;
        for (const o of G.actors) { if (o === a || o.removed || o.busy || o.asleep || o.frozen) continue; const d = a.distTo(o.pos); if (d < bd) { bd = d; friend = o; } }
        const dir = friend ? M._v.set(friend.pos.x - a.pos.x, 0, friend.pos.z - a.pos.z).normalize() : M._v.set(Math.sin(F.face), 0, Math.cos(F.face));
        const far = friend ? Math.max(0.9, bd - (a.sepR + a.sepOff + friend.sepR + friend.sepOff + 0.3)) : 1.5 + a.radius;
        F.to = G.world.clamp(a.pos.clone().addScaledVector(dir, Math.min(far, 2.6)), a.radius * 0.6);
        F.friend = friend;
        a.heading = Math.atan2(dir.x, dir.z); a.faceTo = null;
        rustle(1, 10); G.audio.sfx('whoosh'); a.say('happy');
      }
      const k = ramp(t, 2.7, 3.3);
      leap(a, F.from, F.to, k, 0, 0, a.hopHeight * 1.7);
      F.spot.copy(a.pos);
      P.jaw = 0.8 * (1 - k); P.armWave = 1; P.tailLift = 1; P.lookPitch = -0.3 * (1 - k); P.squash = k > 0.9 ? -0.1 : 0.05;
      if (k < 1) return false;
      G.fx.puff(M._v.set(a.pos.x, 0.1, a.pos.z), 4, 0xffffff, 0.5);
      const f = F.friend;
      if (f && !f.removed && !f.busy && !f.asleep) { f.stop(); f.setState('idle'); f.idleFor = 2.4; f.facePoint(a.pos); f.play('hop', true); f.play('giggle'); } // "oh! It is you"
      a.play('giggle', true);
      return true;
    },
  },

  /** Parasaurolophus: puts its nose to one end of the hollow log and toots: the sound comes out of the other end. */
  log: {
    spot(M, a, it, F) {
      const G = M.game, ax = axisOf(it), d = LOG_LEN / 2 + a.reach * 0.98;
      // the end nearer the child (a small one would be hidden behind the log at the other); a log lying
      // straight across: the end on its own side. And never an end that is outside the paddock
      let s = Math.abs(ax.z) > 0.25 ? Math.sign(ax.z) : (a.pos.x - it.pos.x) * ax.x + (a.pos.z - it.pos.z) * ax.z >= 0 ? 1 : -1;
      let p = it.pos.clone().addScaledVector(ax, s * d);
      // (the other end when this one is outside the paddock, or a nest or a gift box stands at it; both taken: no visit now,
      // it tries again later – the smoke step caught a Parasaurolophus walking into the nest at its log, #126)
      const out = (q) => G.world.clamp(q.clone(), a.radius * 0.6).distanceTo(q) > 0.05;
      if (out(p) || !passingOf(G, a, p)) {
        s = -s; p = it.pos.clone().addScaledVector(ax, s * d);
        if (!passingOf(G, a, G.world.clamp(p.clone(), a.radius * 0.6))) return null;
      }
      F.side = s;
      F.face = Math.atan2(-ax.x * s, -ax.z * s);
      return G.world.clamp(p, a.radius * 0.6);
    },
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const far = (F.far ??= it.pos.clone().addScaledVector(axisOf(it), -F.side * (LOG_LEN / 2 + 0.1)).setY(LOG_R * it.pop));
      // head down until the mouth is at the hole (every size of dinosaur finds it)
      F.hd = clamp01((F.hd ?? 0) + (a.mouthPos(M._v).y - (LOG_R + 0.08)) * dt * 3);
      P.headDown = t < 3.9 ? F.hd : 0; P.tailWag = 0.5;
      const toot = (pitch, dur) => {
        G.audio.voiceVia(a.spec.voice, a.stage, { seed: a.data.seed, gain: 0.85, pitch, dur, lowpass: 1500 });
        it.wob = Math.max(it.wob, 0.3);
        G.fx.notes(far.clone(), 2); G.fx.puff(far.clone(), 2, 0xffffff, 0.4);
      };
      if (once(F, 't1', 1.0)) toot(0.75, 0.45);
      if (once(F, 't2', 1.6)) toot(0.75, 0.45);
      if (once(F, 't3', 2.2)) { toot(1.0, 1.1); F.long = true; }
      if (F.long && once(F, 'more', 2.7)) G.fx.notes(far.clone(), 2);
      const blowing = (t > 1.0 && t < 1.4) || (t > 1.6 && t < 2.0) || (t > 2.2 && t < 3.2);
      P.jaw = blowing ? 0.45 : 0.05; P.squash = blowing ? 0.04 : 0; P.lidU = blowing ? 0.5 : 0;
      if (t > 3.9) { a.lookTarget = far; a.lookTime = 0.3; P.tailWag = 1; } // "did you hear that?"
      if (once(F, 'yay', 4.2)) a.play(Math.random() < 0.5 ? 'giggle' : 'hop', true);
      return t > 4.4;
    },
  },

  /**
   * Pachycephalosaurus (#111): eyes on its round stone, head down so the dome is in front, a wiggle of the bottom … a few
   * little steps and a gentle BONK: the stone rocks to and fro, boing boing, and it wags its head, giggling. Only ever its
   * stone, never a friend or the child; no stars at its head (stars round a head read as "seeing stars", it hurt): the
   * sparkles come off the top of the stone.
   */
  bonkstone: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, BONK_R + a.reach * 0.8 + 0.3),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const c = (F.c ??= new V3(it.pos.x, BONK_Y * it.pop, it.pos.z)); // the stone's middle
      F.home ??= a.pos.clone();
      const f = (F.f ??= new V3(c.x - F.home.x, 0, c.z - F.home.z).normalize());
      const ready = ramp(t, 0.2, 0.7) * (F.hit == null ? 1 : 1 - ramp(t, F.hit + 0.15, F.hit + 0.45));
      P.lookPitch = P.lookPitch * (1 - ready) + 0.75 * ready; P.bodyPitch = -0.22 * ready; P.tailLift = ready; P.tailWag = 0.6;
      P.wiggle = t > 0.3 && t < 0.95 ? 0.8 : 0;
      if (once(F, 'ready', 0.3)) a.say('chirp');
      if (F.hit == null) {
        if (t < 0.95) return false;
        // little steps forward until the top of the dome (the hat's anchor) touches the stone – or it is close enough
        const dome = a.model.B.head.localToWorld(M._v.copy(a.model.built.anchors.hat.pos));
        F.go = (F.go ?? 0) + dt * (0.6 + 0.4 * a.model.scale);
        const touch = dome.distanceTo(c) < BONK_R * it.pop + 0.04;
        if (!touch && F.go < 0.9 && t < 2.4) { F.spot.copy(F.home).addScaledVector(f, F.go); a.pos.x = F.spot.x; a.pos.z = F.spot.z; P.squash = -0.04; return false; }
        F.hit = t; // BONK
        it.obj.userData.hit = [f.x, f.z]; it.wob = Math.max(it.wob, 0.35);
        G.audio.sfx('boing', { gain: 0.8 }); G.audio.sfx('tap', { gain: 0.5 });
        G.fx.sparkle(M._v.set(c.x - f.x * 0.1, c.y + BONK_H * it.pop + 0.05, c.z - f.z * 0.1), 6, 0.25); // (from the top of the stone: stars from the dome were "seeing stars", it hurt)
        a.say('happy', 0.15);
      }
      const h = t - F.hit;
      const back = ramp(h, 0.1, 0.6); // and back again
      F.spot.copy(F.home).addScaledVector(f, (F.go ?? 0) * (1 - back * back * (3 - 2 * back)));
      if (once(F, 'b1', F.hit + 0.42) || once(F, 'b2', F.hit + 0.84) || once(F, 'b3', F.hit + 1.26)) G.audio.sfx('bounce', { gain: 0.4 }); // boing, boing
      if (once(F, 'spark', F.hit + 0.5)) G.fx.sparkle(M._v.set(c.x, c.y + BONK_H * it.pop + 0.25, c.z), 8, 0.3);
      if (h > 0.5 && h < 2.3) { // a happy wag of the head, watching it rock
        a.lookTarget = c; a.lookTime = 0.3;
        P.headTilt = 0.32 * Math.sin(h * 9) * ramp(h, 0.5, 0.8) * (1 - ramp(h, 2.0, 2.3)); P.jaw = 0.35; P.lidL = 0.6; P.tailWag = 1;
      }
      if (once(F, 'gig', F.hit + 1.0)) a.say('giggle');
      if (once(F, 'yay', F.hit + 2.3)) a.play(Math.random() < 0.5 ? 'giggle' : 'hop', true);
      return h > 2.6;
    },
  },

  /**
   * Iguanodon (#111): a cone rolls off the heap to its feet; a look; the front foot up high (its paw) … and STAMP with the big
   * thumb: crack, the cone falls open, the nuts pop out, and it munches them.
   */
  cones: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, 0.62 + a.reach * 0.55 + 0.35),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t, m = a.model, PW = m.pawPose;
      if (F.ate) { P.jaw = 0.2; P.lidL = 0.6; P.tailWag = 1; return t > 4.9; } // (eaten: no new cone after it, #184's review)
      if (!F.cone) { // where the paw will come down: the paw foot as it stands now
        const L = m.legs.find((l) => l.kind === (PW.leg === 'arm' ? 'fore' : PW.leg) && l.side === PW.side) ?? m.legs[0];
        const fw = L.footBone.getWorldPosition(new V3());
        F.under = new V3(fw.x, 0, fw.z).addScaledVector(M._v.set(Math.sin(a.heading), 0, Math.cos(a.heading)), 0.04);
        F.from = new V3(it.pos.x, 0.4 * it.pop, it.pos.z);
        F.cone = makeConeMesh(); F.k = [0.9, 1.1, 1.35][a.stage];
        F.cone.scale.setScalar(0.01); F.cone.rotation.y = a.heading + Math.PI / 2; // (it opens to the left and right of the foot)
        F.cone.position.copy(F.from);
        G.scene.add(F.cone);
        G.audio.sfx('pop', { gain: 0.5 });
      }
      const cone = F.cone;
      if (t < 1.4) { // it rolls off the heap, hop hop, to its foot (while the foot goes up)
        const k = ramp(t, 0.15, 1.3), e = k * k * (3 - 2 * k);
        cone.position.lerpVectors(F.from, F.under, e);
        cone.position.y = F.from.y * (1 - e) + Math.abs(Math.sin(k * Math.PI * 2)) * 0.25 * (1 - k);
        cone.rotation.x += dt * 6 * (1 - k);
        cone.scale.setScalar(F.k * Math.min(1, t / 0.2 + 0.01));
        if (once(F, 'hop', 0.65)) G.audio.sfx('tap', { gain: 0.4 });
      } else { cone.position.copy(F.under); cone.rotation.x = 0; }
      a.lookTarget = cone.position; a.lookTime = 0.3;
      P.tailWag = 0.5;
      if (t < 2.0) { P.paw = ramp(t, 0.5, 1.0); P.headTilt = 0.2 * ramp(t, 1.0, 1.4); P.jaw = 0.25 * ramp(t, 1.2, 1.6); return false; } // paw up high … a look …
      if (t < 2.3) { P.squash = 0.04; return false; } // STAMP (the paw comes down)
      if (once(F, 'crack', 2.3)) {
        G.audio.sfx('tap'); G.audio.sfx('pop', { gain: 0.6, delay: 0.05 });
        G.fx.puff(M._v.set(F.under.x, 0.1, F.under.z), 3, 0xead6ac, 0.4);
        G.fx.burst('crumb', M._v.set(F.under.x, CONE_R * F.k, F.under.z), 8, { speed: 1.1, up: 2.2, gravity: -7, life: 0.8, size: 0.1, spread: 0.15, colors: NUTS });
        G.fx.stars(M._v.set(F.under.x, 0.45 + CONE_R * F.k, F.under.z), 3);
        a.say('happy', 0.2);
      }
      cone.userData.open(ramp(t, 2.3, 2.55));
      const mouth = a.mouthPos(M._v);
      F.hd = clamp01((F.hd ?? 0) + (mouth.y - (CONE_R * F.k + 0.1)) * dt * 3); // head down until the mouth is at the nuts
      if (t < 4.6) { // munch munch munch
        P.headDown = ramp(t, 2.5, 2.9) * F.hd;
        const u = (t - 2.9) / 0.55, n = Math.floor(u);
        if (u >= 0 && n > (F.bites ?? -1) && n < 3) { F.bites = n; G.audio.sfx('munch'); G.fx.crumbs(mouth.clone(), 0xd9a85a, 4); }
        P.jaw = u < 0 ? 0.5 * ramp(t, 2.5, 2.9) : 0.12 + 0.3 * Math.abs(Math.sin(u * Math.PI * 2));
        cone.scale.setScalar(Math.max(0.01, F.k * (1 - 0.25 * Math.min(3, (F.bites ?? -1) + 1))));
        return false;
      }
      if (once(F, 'yum', 4.6)) {
        M.drop(F, 'cone'); F.ate = true;
        a.data.needs.food = Math.min(1, a.data.needs.food + 0.15);
        G.fx.hearts(a.bubbleAnchor(), 2);
        a.play(Math.random() < 0.5 ? 'burp' : 'giggle', true);
      }
      P.jaw = 0.2; P.lidL = 0.6; P.tailWag = 1;
      return t > 4.9;
    },
    end(M, F) { M.drop(F, 'cone'); },
  },

  // ---- December 2026: the four species after the first ten ----

  /** Allosaurus: picks up its giant chew bone, lies down and gnaws it like a dog, tail wagging; then puts it back. */
  bone: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, 0.45 + a.reach * 0.75),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const mouth = a.mouthPos(M._v);
      if (t < 0.8) { // nose down to the bone …
        a.lookTarget = it.pos; a.lookTime = 0.3;
        P.headDown = 0.9 * ramp(t, 0, 0.5); P.tailWag = 0.8;
        return false;
      }
      if (!F.bone && !F.put) { // … and up it comes (the bone on the ground goes: the one in its mouth is its own; once put back it stays there)
        F.bone = makeBoneMesh(); F.k = [0.42, 0.55, 0.68][a.stage]; F.bone.scale.setScalar(F.k);
        G.scene.add(F.bone); it.obj.userData.held = 1;
        G.audio.sfx('boop', { gain: 0.6 }); a.say('happy', 0.1);
      }
      if (F.bone) { F.bone.position.copy(mouth); F.bone.position.y -= BONE.r0 * F.k * 0.6; F.bone.rotation.set(0, a.heading, 0.12 * Math.sin(t * 5)); }
      if (t < 6.4) { // down it lies, the bone between its jaws, gnaw gnaw, and the tail goes thump thump
        P.crouch = ramp(t, 0.9, 1.6); P.tailWag = 1; P.lidL = 0.55;
        const u = (t - 1.8) / 0.55, n = Math.floor(u);
        P.jaw = u < 0 ? 0.3 : 0.1 + 0.28 * Math.abs(Math.sin(u * Math.PI));
        P.headTilt = u < 0 ? 0 : 0.22 * Math.sin(u * Math.PI * 0.5);
        if (u >= 0 && n > (F.bites ?? -1) && n < 8) { F.bites = n; G.audio.sfx(n % 2 ? 'tap' : 'munch', { gain: 0.35 }); if (n % 3 === 0) G.fx.crumbs(mouth.clone(), 0xf6ecd2, 2); }
        if (once(F, 'love', 3.4)) G.fx.hearts(a.bubbleAnchor(), 2);
        if (once(F, 'purr', 4.6)) a.say('purr');
        return false;
      }
      if (once(F, 'back', 6.4)) { M.drop(F, 'bone'); F.put = true; it.obj.userData.held = 0; it.wob = Math.max(it.wob, 0.4); G.audio.sfx('tap', { gain: 0.5 }); a.play('wake', true); } // put back, a good stretch
      P.tailWag = 1; P.jaw = 0.25;
      return t > 8.2;
    },
    end(M, F) { M.drop(F, 'bone'); if (F.it) F.it.obj.userData.held = 0; },
  },

  /** Styracosaurus: leans its side on the old stump and rubs, up and down, eyes shut, like a bear; bark flakes fly. Then a shake. */
  stump: {
    spot: (M, a, it, F) => standSide(M.game, a, it, F, STUMP_R + a.model.dims.bodyR * a.model.scale * 0.95), // (its flank against the bark: measured, its belly is a little wider than bodyR)
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t, side = F.side ?? 1;
      F.home ??= a.pos.clone();
      const into = ramp(t, 0.2, 0.8) * (1 - ramp(t, 4.6, 5.0));
      if (t < 5.0) {
        const fw = M._v.set(Math.sin(a.heading), 0, Math.cos(a.heading));
        const rub = Math.sin((t - 0.8) * 5.2) * ramp(t, 0.8, 1.2);
        a.pos.x = F.home.x + fw.x * 0.09 * rub * into; a.pos.z = F.home.z + fw.z * 0.09 * rub * into; F.spot.copy(a.pos); // (back and forth along it)
        P.bodyRoll = -side * 0.13 * into; P.lidU = 0.85 * ramp(t, 1.0, 1.6) * into; P.lidL = 0.6; P.jaw = 0.25 * into; P.tailWag = 0.5;
        P.lookPitch -= 0.25 * into; P.headTilt = -side * 0.2 * into;
        if (t > 0.8 && Math.floor((t - 0.8) / 0.6) > (F.n ?? -1)) { // bark flakes at every rub
          F.n = Math.floor((t - 0.8) / 0.6); it.wob = Math.max(it.wob, 0.18);
          const c = M._w.set(it.pos.x + (F.home.x - it.pos.x) * 0.5, STUMP_H * it.pop * 0.6, it.pos.z + (F.home.z - it.pos.z) * 0.5);
          G.fx.burst('crumb', c, 3, { speed: 0.7, up: 0.8, gravity: -5, life: 0.8, size: 0.08, spread: 0.2, colors: BARK });
          G.audio.sfx('scrub', { gain: 0.25 });
        }
        if (once(F, 'purr1', 1.4) || once(F, 'purr2', 3.4)) a.say('purr');
        if (once(F, 'love', 2.5)) G.fx.hearts(a.bubbleAnchor(), 2);
        return false;
      }
      if (once(F, 'shake', 5.0)) { a.play('shiver', true); G.fx.burst('crumb', a.centre(M._w), 6, { speed: 1, up: 1.2, gravity: -5, life: 0.8, size: 0.07, spread: 0.4, colors: BARK }); }
      return t > 6.6;
    },
  },

  /** Diplodocus: turns its back on the leaf pile, looks over its shoulder … and swish, swish, its long tail sends the leaves flying. */
  leafpile: {
    spot(M, a, it, F) { // the pile behind it, a little to the side: the tail lies over it
      const back = Math.max(0.9, a.model.dims.length * a.model.scale * 0.42);
      const p = standBeside(M.game, a, it, F, back);
      if (!p) return null;
      F.face += Math.PI * 0.82; // (turned away from it: its tail points at the pile, its face half to the child)
      if (Math.cos(F.face) < Math.cos(F.face + Math.PI * 0.36)) F.face += Math.PI * 0.36;
      return p;
    },
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const pile = (F.pile ??= new V3(it.pos.x, 0.3 * it.pop, it.pos.z));
      a.lookTarget = pile; a.lookTime = 0.3; P.tailLift = 0.5 * ramp(t, 0.2, 0.8);
      const sw = [[1.0, 1], [2.0, -1], [3.0, 1]];
      let k = 0;
      for (const [at, dir] of sw) k += dir * bump(t, at - 0.35, at + 0.45);
      P.swish = k;
      sw.forEach(([at], i) => {
        if (!once(F, 'sw' + i, at)) return;
        it.wob = Math.max(it.wob, 0.5);
        G.audio.sfx('whoosh', { gain: 0.45 }); G.audio.sfx('pop', { gain: 0.3, delay: 0.05 });
        G.fx.burst('crumb', M._v.set(it.pos.x, 0.35 * it.pop, it.pos.z), 14, { speed: 1.2, up: 2.4, gravity: -2.2, life: 1.7, size: 0.14, spread: 0.5, colors: LEAFPILE_COLS });
        if (i === 1) a.say('giggle', 0.3);
      });
      if (t < 3.6) { P.jaw = 0.3; P.tailWag = 0; return false; }
      if (once(F, 'yay', 3.6)) { G.fx.stars(a.bubbleAnchor(), 3); a.play(Math.random() < 0.5 ? 'giggle' : 'hop', true); }
      P.tailWag = 1;
      return t > 4.6;
    },
  },

  /** Corythosaurus: sniffs the flowers of its blossom tree, gives it a nudge, petals shower down on its nose … and a happy sneeze. */
  blossom: {
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, 0.38 + a.reach * 0.95),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const top = (F.top ??= new V3(it.pos.x, BLOSSOM_Y * it.pop, it.pos.z));
      a.lookTarget = t < 2.0 ? top : (F.ahead ??= a.bubbleAnchor(new V3()).addScaledVector(M._w.set(Math.sin(a.heading), 0, Math.cos(a.heading)), 1.5)); a.lookTime = 0.3;
      P.tailWag = 0.6;
      if (once(F, 'sniff', 0.3)) a.say('sniff');
      if (t < 1.1) { P.lidU = 0.5 * ramp(t, 0.3, 0.8); return false; }
      const shower = (n) => G.fx.burst('crumb', M._v.set(top.x, top.y + 0.2, top.z), n, { speed: 0.6, up: 0.4, gravity: -1.1, life: 2.6, size: 0.12, spread: 0.8, colors: BLOSSOM_COLS });
      if (once(F, 'nudge', 1.1)) { it.obj.userData.shake = 1; it.wob = Math.max(it.wob, 0.3); G.audio.sfx('heart', { gain: 0.6 }); shower(16); }
      if (once(F, 'more', 1.6)) shower(12);
      if (once(F, 'nose', 2.1)) G.fx.burst('crumb', a.mouthPos(M._v).setY(a.mouthPos(M._v).y + 0.15), 4, { speed: 0.2, up: 0.2, gravity: -0.6, life: 1.4, size: 0.1, spread: 0.1, colors: BLOSSOM_COLS });
      P.squash = t < 1.3 ? -0.05 : 0; // (a little push up to it)
      if (t < 2.6) { P.lidU = 0.3 + 0.4 * ramp(t, 2.0, 2.5); P.jaw = 0.15 * ramp(t, 2.0, 2.5); return false; } // a tickle in its nose …
      if (once(F, 'achoo', 2.6)) a.play('achoo', true); // … achoo!
      if (once(F, 'puff', 3.0)) G.fx.burst('crumb', a.mouthPos(M._v), 8, { speed: 1.2, up: 0.8, gravity: -1.5, life: 1.6, size: 0.12, spread: 0.2, colors: BLOSSOM_COLS });
      if (once(F, 'gig', 4.0)) { a.say('giggle'); G.fx.hearts(a.bubbleAnchor(), 2); }
      P.tailWag = 1;
      return t > 5.0;
    },
  },

  /**
   * Dilophosaurus (the second wave): it stands at one end of the row of stepping stones, wiggles … and hops from stone to stone;
   * each one lights up and sings a note, one step higher each, and at the end the whole row sings once more and it trills. Off it hops.
   */
  stones: {
    spot(M, a, it, F) { // just before the end of the row nearer to it, looking along the row
      const ax = axisOf(it), G = M.game, back = STONES.gap + a.radius * 0.4, side = new V3(ax.z, 0, -ax.x);
      const ends = [-1, 1].map((sd) => { const p = stoneAt(it, sd < 0 ? 0 : STONES.n - 1).addScaledVector(ax, sd * back); const q = G.world.clamp(p.clone(), a.radius * 0.6); return { sd, p, q, d: a.distTo(p), out: q.distanceTo(p) }; });
      ends.sort((x, y) => (x.out > 0.15) - (y.out > 0.15) || x.d - y.d);
      // (a nest or a gift box at an end: the other end, so long as the hop off past its far end is free too; on a stone, or
      // at both ends: no visit now, later. #126, #203)
      for (let i = 0; i < STONES.n; i++) if (!passingOf(G, a, stoneAt(it, i))) return null;
      const ok = ends.filter((x) => passingOf(G, a, x.q) && stonesOff(G, a, it, -x.sd));
      // (a decoration standing on the spot, #207: a crowded park's ring puts the neighbours at the row's ends, and it walked
      // into one and gave up after 16 s. A step further back, or a little to a side (a longer first hop), at the nearer end,
      // then the other. Best clear of them and in front of the end (the fence pulls spots in, sometimes beside the end
      // stone, and the first leap went sideways: the review), else within reach of one's edge, any side. Nowhere: no visit
      // now (it could only push at the tree and give up; when he moves one, it goes. Unlike standBeside's sides, which it
      // reaches pushed a little aside)
      const starts = (x) => { const first = stoneAt(it, x.sd < 0 ? 0 : STONES.n - 1); return [[back, 0], [back + 0.35, 0], [back * 0.9, 0.5], [back * 0.9, -0.5], [back + 0.7, 0]].map(([f, l]) => ({ first, q: G.world.clamp(first.clone().addScaledVector(ax, x.sd * f).addScaledVector(side, l), a.radius * 0.6) })); };
      const front = ({ first, q }) => (q.x - first.x) * ax.x + (q.z - first.z) * ax.z;
      let e = null;
      for (const strict of [true, false]) {
        for (const x of ok) {
          const s0 = starts(x).find((c) => passingOf(G, a, c.q) && (strict ? front(c) * x.sd > back * 0.5 && !inDecor(G, a, it, c.q) : c.q.distanceTo(c.first) > back * 0.7 && !inDecor(G, a, it, c.q, 0.1)));
          if (s0) { e = x; x.q = s0.q; break; }
        }
        if (e) break;
      }
      if (!e) return null;
      F.dir = -e.sd; // (+1: it hops along the row's own x)
      F.face = Math.atan2(ax.x * F.dir, ax.z * F.dir);
      return e.q;
    },
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t, H = STONES.h * it.pop, S = it.obj.userData;
      const order = F.dir > 0 ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0], T0 = 0.7, STEP = 0.78, AIR = 0.42;
      F.home ??= a.pos.clone();
      P.tailWag = 0.8; P.lidL = 0.4;
      if (t < T0) { a.lookTarget = stoneAt(it, order[0]); a.lookTime = 0.3; P.wiggle = 0.6; P.squash = 0.05 * Math.sin(t * 9); return false; } // ready … steady …
      const n = Math.min(order.length - 1, Math.floor((t - T0) / STEP)), u = t - T0 - n * STEP;
      if (t < T0 + order.length * STEP) {
        const from = n === 0 ? F.home : stoneAt(it, order[n - 1]), to = stoneAt(it, order[n]);
        const k = ramp(u, 0, AIR);
        leap(a, from, to, k, n === 0 ? 0 : H, H, a.hopHeight * 0.5);
        F.spot.copy(a.pos);
        a.lookTarget = stoneAt(it, order[Math.min(order.length - 1, n + 1)]); a.lookTime = 0.3;
        P.tailLift = 0.5; P.jaw = 0.25; P.armWave = k < 1 ? 0.4 : 0;
        if (k >= 1 && once(F, 'land' + n, 0)) { // it lands: this stone sings
          S.chime?.(order[n]);
          G.audio.sfx('note', { n: order[n] });
          G.fx.sparkle(stoneAt(it, order[n]).setY(0.15), 5, 0.22);
        }
        P.squash = k >= 1 && u < AIR + 0.15 ? -0.07 : 0;
        return false;
      }
      const tEnd = T0 + order.length * STEP;
      if (once(F, 'song', tEnd)) { // the whole row once more, up the scale, and a happy trill
        order.forEach((i, k) => { S.chime?.(i, 0.1 + k * 0.12); G.audio.sfx('note', { n: i, delay: 0.1 + k * 0.12, gain: 0.7 }); });
        G.audio.sfx('note', { n: 5, delay: 0.1 + order.length * 0.12 });
        a.say('happy', 0.3); G.fx.stars(a.bubbleAnchor(), 3);
      }
      if (t < tEnd + 0.9) { P.jaw = 0.35; P.lidL = 0.6; P.tailWag = 1; return false; }
      if (once(F, 'off', tEnd + 0.9)) { F.from = a.pos.clone(); F.to = stonesOff(G, a, it, F.dir) ?? G.world.clamp(a.pos.clone().addScaledVector(axisOf(it), F.dir * (STONES.gap + a.radius)), a.radius * 0.6); } // (on, or to a side: something set down meanwhile)
      const k = ramp(t, tEnd + 0.9, tEnd + 1.35);
      leap(a, F.from, F.to, k, H, 0, a.hopHeight * 0.5);
      F.spot.copy(a.pos);
      return k >= 1;
    },
  },

  /**
   * Therizinosaurus (the second wave): it stands under the springy branch of its fruit tree, reaches up with a long arm,
   * hooks the branch down to its mouth with a claw, munches the fruit … lets go: boing! The branch springs back, the leaves shiver.
   */
  fruittree: {
    spot(M, a, it, F) { // under the end of the branch, facing the tree, the fruit in front of its mouth; else beside the tree
      const ax = axisOf(it), G = M.game, p = it.pos.clone().addScaledVector(ax, FRUIT.x0 + FRUIT.len * 0.92 + a.reach * 0.85);
      const q = G.world.clamp(p.clone(), a.radius * 0.6);
      if (q.distanceTo(p) < 0.15 && passingOf(G, a, p)) { F.face = Math.atan2(-ax.x, -ax.z); F.under = true; return p; }
      return standBeside(G, a, it, F, 0.4 + a.reach * 0.95);
    },
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t, S = it.obj.userData, ax = axisOf(it);
      const tip = (out = M._w) => out.copy(it.pos).addScaledVector(ax, FRUIT.x0 + FRUIT.len * 0.92).setY(S.tipY ? S.tipY() * it.pop : FRUIT.y);
      if (F.pull == null) { // how far to pull: the fruit down to its mouth (a grown-up's mouth may be up there already: a little tug)
        const my = a.mouthPos(M._v).y, d = Math.max(0, FRUIT.y * it.pop - 0.08 - my);
        F.pull = Math.min(1, Math.max(0.18, Math.asin(Math.min(1, d / FRUIT.len)) / FRUIT.bend));
      }
      a.lookTarget = tip(new V3()); a.lookTime = 0.3;
      P.tailWag = 0.5;
      const hook = ramp(t, 0.4, 1.1) * (1 - ramp(t, 4.15, 4.45));
      P.hook = hook; P.lookPitch -= 0.3 * ramp(t, 0.4, 1.1) * (1 - ramp(t, 1.8, 2.4)); // (a long arm up, the claw hooked over the branch, held there while it munches)
      if (once(F, 'hook', 1.2)) { G.audio.sfx('wobble'); it.wob = Math.max(it.wob, 0.2); }
      if (t > 1.2 && t < 4.2) S.pull = F.pull * ramp(t, 1.2, 1.9);
      if (t < 1.9) return false;
      if (t < 4.2) { // munch munch munch
        const u = (t - 2.0) / 0.7, n = Math.floor(u);
        P.jaw = u < 0 ? 0.5 : 0.1 + 0.35 * Math.abs(Math.sin(u * Math.PI));
        P.lidL = 0.55; P.tailWag = 0.9;
        if (u >= 0 && n > (F.bites ?? -1) && n < 3) { F.bites = n; G.audio.sfx('munch'); G.fx.crumbs(a.mouthPos(M._v).clone(), 0xe8402e, 4); }
        return false;
      }
      if (once(F, 'boing', 4.2)) { // let go: boing!
        S.pull = null;
        G.audio.sfx('bigboing'); G.audio.sfx('boing', { delay: 0.25, gain: 0.6 });
        G.fx.burst('crumb', M._v.set(it.pos.x, FRUIT.top * it.pop + 0.2, it.pos.z), 12, { speed: 0.8, up: 0.9, gravity: -2.5, life: 1.5, size: 0.12, spread: 0.7, colors: LEAVES });
        a.data.needs.food = Math.min(1, a.data.needs.food + 0.15);
      }
      if (once(F, 'yum', 4.6)) { G.fx.hearts(a.bubbleAnchor(), 2); a.play(Math.random() < 0.5 ? 'giggle' : 'burp', true); }
      P.jaw = 0.25; P.lidL = 0.6; P.tailWag = 1;
      return t > 5.6;
    },
    end(M, F) { if (F.it) F.it.obj.userData.pull = null; },
  },
};

/** The decorations that are somebody's favourite thing (they are earned by growing up, not found in gift boxes). */
export const FAVOURITE_IDS = Object.keys(ACTS);

/**
 * Little visits to decorations that are nobody's favourite (#106): a drink at the bird bath, a baby's peekaboo in the
 * tent. The same machinery as the acts above (the states tofav / fav, `it.user`, let go whatever happens: update()),
 * asked now and then by go() when no favourite thing is due (`_dropBy`). Watching pays nothing.
 *   can(M, a, it)   may this one go there now (big enough, small enough, a spot it can stand on)?
 */
const tentDir = (it) => new V3(Math.sin(it.obj.rotation.y), 0, Math.cos(it.obj.rotation.y)); // where its door looks
/** A baby's front (snout) and back (tail) from where it stands, in metres. */
const ends = (a) => { const s = a.model.scale, d = a.model.dims; return [d.front * s, (d.length - d.front) * s]; };
/** A point of the slide (its own x along the chute, z across it) in the park; and the heading that looks down its chute. */
const slideAt = (it, x, z = 0, out = new V3()) => { const r = it.obj.rotation.y, c = Math.cos(r), s = Math.sin(r); return out.set(it.pos.x + c * x + s * z, 0, it.pos.z - s * x + c * z); };
const slideHeading = (it) => Math.atan2(Math.cos(it.obj.rotation.y), -Math.sin(it.obj.rotation.y));
/** Small enough to ride the slide: a baby or a kid that is not taller than a small child's slide allows. */
const slideSmall = (a) => a.stage <= 1 && a.model.dims.height * a.model.scale < 1.3;
export const VISITS = {
  /** Anybody whose mouth reaches the water: the birds fly off, it laps three times, and a happy "ah". */
  birdbath: {
    can: (M, a) => a.mouthPos(M._v).y > BATH_Y - 0.05,
    spot: (M, a, it, F) => standBeside(M.game, a, it, F, BATH_R + 0.05 + a.reach * 0.9),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const water = (F.water ??= it.pos.clone().setY(BATH_Y + 0.04));
      if (once(F, 'shoo', 0)) it.obj.userData.kick = 1; // (the birds fly off: they come back later)
      a.lookTarget = water; a.lookTime = 0.3;
      F.hd = clamp01((F.hd ?? 0) + (a.mouthPos(M._v).y - (BATH_Y + 0.07)) * dt * 3); // head down until the mouth is at the water
      P.headDown = t < 3.0 ? F.hd : 0; P.tailWag = 0.5;
      if (t > 0.7 && t < 2.9) {
        const u = (t - 0.7) / 0.55, n = Math.floor(u);
        P.jaw = u - n < 0.45 ? 0.35 : 0.05;
        if (n > (F.laps ?? -1) && n < 4) { F.laps = n; G.audio.sfx('plop', { gain: 0.3 }); G.fx.drops(M._v.copy(water).setY(BATH_Y + 0.1), 4, { speed: 0.5, up: 0.9 }); }
      }
      if (once(F, 'ah', 3.0)) { a.say('happy'); a.play(Math.random() < 0.5 ? 'giggle' : 'hop', true); }
      return t > 3.5;
    },
  },

  /**
   * A baby small enough for it: it crawls in, turns round inside (the dark door hides it), lies down with its head out
   * and peeks at the child, giggles, and hops out again. About six seconds; never one that is busy, wished-for or sore
   * (go). A tap on the tent while it is in there: out it comes at once (Decor.poke sets `F.boo`).
   */
  tent: {
    can(M, a, it) {
      const [fr, bk] = ends(a), D = TENT.d, f = tentDir(it), W = M.game.world;
      if (a.stage > 0 || a.model.dims.height * a.model.scale > 0.95 || fr + bk > 1.65) return false;
      const ok = (d) => { const p = it.pos.clone().addScaledVector(f, d); return W.clamp(p.clone(), a.radius * 0.6).distanceTo(p) < 0.05; };
      return ok(D + fr + 0.1) && ok(D + bk + 0.3);
    },
    spot(M, a, it, F) {
      const [fr, bk] = ends(a), D = TENT.d, f = tentDir(it);
      F.f = f;
      F.door = it.pos.clone().addScaledVector(f, D + fr + 0.1); // the snout at the door
      if (!passingOf(M.game, a, F.door)) return null; // (a nest or a gift box at the door: no visit now, later; #126)
      F.inn = it.pos.clone().addScaledVector(f, ((D - bk - 0.05) + (fr - D + 0.05)) / 2); // all of it inside
      F.peek = it.pos.clone().addScaledVector(f, Math.min(D + 0.35 - fr, D - bk * 0.5)); // turned round: the head out of the door (the rest inside)
      F.out = it.pos.clone().addScaledVector(f, D + bk + 0.3); // out, its tail past the door
      F.face = Math.atan2(-f.x, -f.z);
      return F.door.clone();
    },
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it;
      if (F.boo && F.t > 2.3 && F.t < 5.0) F.t = 5.0; // a tap on the tent: "boo!", out it comes
      const t = F.t, out = F.face + Math.PI;
      it.obj.userData.open = 1; // (the flaps fly open while somebody is in there)
      const at = (p) => { a.pos.x = p.x; a.pos.z = p.z; F.spot.copy(a.pos); };
      if (once(F, 'in', 0)) { G.audio.sfx('pop', { gain: 0.35 }); a.say('giggle'); }
      if (t < 1.1) { // in it crawls, head first
        const k = ramp(t, 0, 1.1);
        at(M._v.lerpVectors(F.door, F.inn, k * k * (3 - 2 * k)));
        P.crouch = 0.6 * ramp(t, 0, 0.4); P.tailWag = 0.8;
        return false;
      }
      if (t < 1.9) { // turns round in there (out of sight)
        const k = ramp(t, 1.1, 1.9);
        a.heading = F.face + Math.PI * k * k * (3 - 2 * k);
        P.crouch = 0.6;
        return false;
      }
      a.heading = out;
      if (t < 2.4) { at(M._v.lerpVectors(F.inn, F.peek, ramp(t, 1.9, 2.4))); P.crouch = 0.6 - 0.2 * ramp(t, 1.9, 2.4); return false; }
      if (t < 5.0) { // peekaboo: lying down, the head out of the door, a look round, a look at the child, a giggle
        at(F.peek); P.crouch = 0.4; P.tailWag = 0.6; P.lookPitch -= 0.1;
        const side = Math.sin((t - 2.4) * 2.2);
        if (t < 3.6) { a.lookTarget = (F.look ??= new V3()).set(F.peek.x + Math.cos(out) * side * 2, 0.4, F.peek.z - Math.sin(out) * side * 2); a.lookTime = 0.2; P.headTilt = 0.25 * side; } // (left, right …)
        else { a.lookTarget = G.camera.position; a.lookTime = 0.3; }
        if (once(F, 'peek', 3.6)) a.play('peek', true);
        if (once(F, 'gig', 4.3)) { a.say('giggle'); G.fx.hearts(a.bubbleAnchor(), 1); }
        return false;
      }
      if (once(F, 'boo', 5.0)) { a.say('happy'); G.audio.sfx('whoosh', { gain: 0.6 }); }
      const k = ramp(t, 5.0, 5.55);
      leap(a, F.peek, F.out, k, 0, 0, a.hopHeight * 0.8);
      F.spot.copy(a.pos);
      P.crouch = 0.4 * (1 - k); P.armWave = 0.8; P.tailLift = 0.7; P.jaw = 0.4;
      if (k < 1) return false;
      G.fx.puff(M._v.set(a.pos.x, 0.1, a.pos.z), 3, 0xffffff, 0.4);
      a.play('giggle', true);
      return true;
    },
    end(M, F) { F.it.obj.userData.open = 0; },
  },

  /**
   * The slide (December 2026). A baby or a kid: up the ladder, a moment on the platform (a look at the child, a giggle),
   * "whee" down the chute and off the end with a hop, about four seconds. A grown-up (too big for it) stands beside the
   * platform and nudges the ball, watches it roll down and cheers. A tap on the slide while a little one waits on top:
   * down it goes at once (Decor.poke: slideTap).
   */
  slide: {
    can(M, a, it) {
      if (!slideSmall(a)) return true;
      const W = M.game.world, [fr, bk] = ends(a), ok = (x) => { const p = slideAt(it, x); return W.clamp(p.clone(), a.radius * 0.6).distanceTo(p) < 0.05; };
      return ok(SLIDE.ladder - 0.3 - fr) && ok(SLIDE.x1 + 0.4 + bk);
    },
    spot(M, a, it, F) {
      const G = M.game;
      F.small = slideSmall(a);
      if (F.small) {
        const [fr, bk] = ends(a);
        F.x0 = SLIDE.ladder - 0.3 - fr * 0.7; F.xTop = SLIDE.x0 - 0.22; F.xOut = SLIDE.x1 + 0.35 + bk * 0.6;
        F.face = slideHeading(it);
        const foot = slideAt(it, F.x0);
        if (!passingOf(G, a, foot)) return null;
        return foot;
      }
      // a grown-up: beside the platform, on the side it comes from, its head over the ball
      const d = SLIDE.w + 0.2 + a.reach * 0.75, ball = slideAt(it, SLIDE.x0 - 0.18, 0.08);
      const ok = (q) => passingOf(G, a, q) && G.world.clamp(q.clone(), a.radius * 0.6).distanceTo(q) < 0.05;
      const sides = [1, -1].map((sz) => slideAt(it, SLIDE.x0 - 0.2, sz * d)).filter(ok).sort((p, q) => p.lengthSq() - q.lengthSq()); // (the side nearer the middle first)
      const p = sides[0];
      if (!p) return null;
      F.face = Math.atan2(ball.x - p.x, ball.z - p.z);
      return p;
    },
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it;
      if (!F.small) { // the grown-up's nudge
        const t = F.t, ball = it.obj.userData.ball.getWorldPosition(F.look ??= new V3());
        a.lookTarget = ball; a.lookTime = 0.3;
        P.headDown = 0.55 * bump(t, 0.4, 1.2); P.tailWag = 0.6;
        if (once(F, 'nudge', 0.85)) { it.obj.userData.roll = 1; a.say('chirp'); }
        if (once(F, 'yay', 2.3)) { a.play(Math.random() < 0.5 ? 'cheer' : 'hop', true); G.fx.stars(a.bubbleAnchor(), 2); }
        return t > 2.6;
      }
      if (F.boo && F.t > 1.3 && F.t < 2.2) F.t = 2.2; // (a tap while it waits on top: off it goes)
      F.boo = false;
      const t = F.t, S = SLIDE;
      const along = (x, y) => { slideAt(it, x, 0, M._v); a.pos.x = M._v.x; a.pos.z = M._v.z; F.spot.copy(a.pos); a.hopY = y; };
      a.heading = F.face;
      if (t < 1.3) { // up the ladder, step by step
        const k = ramp(t, 0, 1.3), step = Math.floor(k * 5), f = k * 5 - step, e = (step + f * f * (3 - 2 * f)) / 5;
        along(F.x0 + (F.xTop - F.x0) * e, S.top * e);
        P.crouch = 0.25; P.armWave = 0.5; P.tailWag = 0.8; P.lookPitch = -0.15;
        if (once(F, 'up', 0)) G.audio.sfx('tap', { gain: 0.5 });
        return false;
      }
      if (t < 2.2) { // on top: a look at him, a giggle
        along(F.xTop, S.top);
        P.crouch = 0.55; P.tailWag = 1;
        a.lookTarget = G.camera.position; a.lookTime = 0.3;
        if (once(F, 'gig', 1.5)) { a.say('giggle'); G.fx.hearts(a.bubbleAnchor(), 1); }
        return false;
      }
      if (t < 3.2) { // whee, down the chute
        const u = ramp(t, 2.2, 3.2), e = u * u * (1.6 - 0.6 * u), x = F.xTop + (S.x1 - F.xTop) * e;
        along(x, slideY(x));
        P.crouch = 0.6; P.armWave = 1; P.jaw = 0.5; P.tailLift = 0.8; P.lidL = 0.2;
        if (once(F, 'whee', 2.25)) { G.audio.sfx('whee'); a.say('happy'); }
        return false;
      }
      const k = ramp(t, 3.2, 3.65); // off the end with a little hop
      slideAt(it, S.x1, 0, F.a ??= new V3()); slideAt(it, F.xOut, 0, F.b ??= new V3());
      leap(a, F.a, F.b, k, slideY(S.x1), 0, a.hopHeight * 0.5);
      F.spot.copy(a.pos);
      P.crouch = 0.5 * (1 - k); P.armWave = 0.6; P.tailLift = 0.6;
      if (k < 1) return false;
      G.fx.puff(M._v.set(a.pos.x, 0.1, a.pos.z), 3, 0xffffff, 0.4);
      a.play('giggle', true);
      M.rides = (M.rides ?? 0) + 1; // (tests)
      return true;
    },
  },
};

/**
 * The wallow (the Ankylosaurus in its mud, everybody in a rain puddle; and the sand bath in the sandpit, with sand's
 * colours): flop down, roll from side to side, giggle, get up and shake it all off. Returns true when it is over.
 */
function wallow(M, a, F, dt, P, { colors = MUD, ripple = 0xc79a62 } = {}) {
  const G = M.game, t = F.t;
  const splat = (n) => { G.fx.burst('crumb', M._v.set(a.pos.x, 0.15, a.pos.z), n, { speed: 1.6, up: 2.6, gravity: -8, life: 0.7, size: 0.14, spread: a.radius, colors }); G.audio.sfx('plop', { gain: 0.8 }); };
  if (once(F, 'flop', 0.15)) { splat(10); G.fx.ripple(F.it.pos, ripple, 2.2); F.it.wob = 0.4; }
  if (t < 4.0) {
    P.crouch = 1; P.wiggle = t > 0.6 ? 1 : 0; P.tailWag = 1; P.jaw = 0.3; P.lidL = 0.75;
    const w = Math.sin((t - 0.6) * 5.2) * ramp(t, 0.6, 1.0);
    P.bodyRoll = 0.5 * w; P.headTilt = 0.3 * w;
    const n = Math.floor(((t - 0.6) * 5.2) / Math.PI);
    if (t > 0.6 && n > (F.rolls ?? -1)) { F.rolls = n; splat(4); }
    if (once(F, 'g1', 1.1) || once(F, 'g2', 2.7)) a.say('giggle');
    return false;
  }
  if (once(F, 'shake', 4.5)) { a.play('shiver', true); splat(8); } // up, and shake it all off
  if (once(F, 'drops', 4.9)) splat(6);
  if (once(F, 'yay', 5.7)) a.play('giggle', true);
  return t > 5.9;
}

export class Favourites {
  constructor(game) {
    this.game = game;
    this.acts = []; // the visits going on: { actor, it, def, t, done, face, … }
    this.visits = 0; // acts played to the end (tests wait for this)
    this.nextAt = 0; // game time before which no forgotten favourite is handed out (one at a time, with a pause)
    this._v = new V3(); this._w = new V3();
  }

  /** Is this kind of decoration the favourite thing of somebody who lives here? */
  wanted(id) { return this.game.actors.some((a) => !a.removed && favouriteOf(a.data.sp) === id); }

  /** This dinosaur's favourite thing in the park, if one is free: the nearest. */
  thing(actor) {
    const id = favouriteOf(actor.data.sp);
    if (!id) return null;
    let best = null, bd = 1e9;
    for (const it of this.game.decor.list) {
      if (it.id !== id || it.held || it.pop < 0.9 || (it.user && it.user !== actor)) continue;
      const d = actor.distTo(it.pos);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  /**
   * Asked by Actor.think(): go to the favourite thing now? Not too often (about once a minute
   * at most), never while it wishes for something, is sore, or the park is not in play.
   */
  go(actor) {
    const G = this.game;
    if (this._puddle(actor)) return true; // a puddle after the rain: everybody loves a wallow
    if (G.night || G.mode === 'reward' || G.growShow || G.wishes.of(actor) || actor.data.ouch || actor.script || actor.growing) return false;
    const it = (actor.cool.fav ?? 1) > 0 ? null : this.thing(actor);
    if (!it) return this._dropBy(actor); // (nothing of its own due: a drink at the bird bath, a peek out of the tent?)
    if (!actor.favNow && Math.random() < 0.35) { actor.cool.fav = rand(5, 12); return false; } // not this minute
    actor.favNow = false;
    actor.cool.fav = rand(...EVERY);
    return this._visit(actor, it, ACTS[it.id]);
  }

  /**
   * Now and then (a chance about every ten seconds, then not for a minute) a drop-by at a decoration with a visit
   * (VISITS): the nearest one it can use. `it` given (tests): that one, now, if it can.
   */
  _dropBy(actor, it = null) {
    const G = this.game;
    if (G.mode !== 'play' || actor.watching || actor.outside || actor.frozen || actor.asleep) return false;
    if (!it) {
      if ((actor.cool.dropBy ??= rand(15, 40)) > 0) return false;
      actor.cool.dropBy = rand(6, 14);
      if (Math.random() > 0.35) return false;
      let bd = 7;
      for (const o of G.decor.list) {
        const d = actor.distTo(o.pos);
        if (VISITS[o.id] && d < bd && !o.held && !o.user && o.pop > 0.9 && VISITS[o.id].can(this, actor, o)) { bd = d; it = o; }
      }
      if (!it) return false;
    } else if (!VISITS[it.id] || it.held || (it.user && it.user !== actor) || !VISITS[it.id].can(this, actor, it)) return false;
    actor.cool.dropBy = rand(40, 75);
    return this._visit(actor, it, VISITS[it.id]);
  }

  /**
   * A tap on the slide (Decor.poke). A little one waiting on top: down it goes now. Else the nearest free baby or kid (up
   * to 9 m) comes for a ride, or the nearest free grown-up (up to 7 m) comes to nudge the ball; nobody free: the ball rolls
   * down by itself. Every tap answers (the poke's sound and the slide's wobble come first).
   */
  slideTap(it) {
    const G = this.game, F = it.user?.fav;
    if (F && F.it === it) { if (F.small) F.boo = true; it.user.say('giggle'); return 'busy'; }
    let best = null, bs = 1e9;
    if (G.mode === 'play' && !G.night) for (const a of G.actors) {
      if (!G.items._kiteFree(a) || a.fav || !VISITS.slide.can(this, a, it)) continue;
      const small = slideSmall(a), d = a.distTo(it.pos), score = d + (small ? 0 : 3);
      if (d < (small ? 9 : 7) && score < bs) { bs = score; best = a; }
    }
    if (best && this._dropBy(best, it)) return slideSmall(best) ? 'ride' : 'nudge';
    it.obj.userData.roll = 1;
    return 'roll';
  }

  /**
   * A rain puddle (world/weather.js) lies on the lawn: off to wallow in it, like the Ankylosaurus
   * in its mud (the same act), once per puddle, and out it comes muddy (dino/mud.js).
   */
  _puddle(actor) {
    const G = this.game, list = G.weather?.puddles;
    if (!list?.length || (actor.cool.puddle ?? 0) > 0 || actor.mud || G.night || G.mode === 'reward' || G.growShow || G.wishes.of(actor) || actor.data.ouch || actor.script || actor.growing) return false;
    let it = null, bd = 1e9;
    for (const p of list) {
      if (p.user || p.pop < 0.85 || p.rolled.has(actor.id)) continue;
      const d = actor.distTo(p.pos);
      if (d < bd) { bd = d; it = p; }
    }
    if (!it) return false;
    actor.cool.puddle = rand(2, 9); // (not all at the same moment)
    if (Math.random() < 0.3) return false;
    it.rolled.add(actor.id);
    return this._visit(actor, it, ACTS.mud);
  }

  _visit(actor, it, def) {
    const F = { actor, it, def, t: 0, done: {}, face: actor.heading, ready: false, at: it.pos.clone() };
    const p = def.spot(this, actor, it, F);
    if (!p) return false; // (nowhere free to stand beside it just now: standBeside)
    F.spot = p;
    it.user = actor; actor.fav = F;
    this.acts.push(F);
    actor.lookTarget = it.pos; actor.lookTime = 4;
    if (Math.random() < 0.6) actor.say('chirp');
    this._walk(actor, F);
    return true;
  }

  /**
   * The walk to its spot: round what stands in the way first (wayTo; none found: straight, as before, the walk leans
   * through gaps the plan thinks too narrow). Again from where it is when it got stuck on the way (behave): a plan from
   * inside a decoration (one put down on it) led out through it, and the push left the walker short of a waypoint (#209).
   */
  _walk(actor, F, way = wayTo(this.game, actor, F.spot, F.it) ?? []) {
    // (each leg starts its own stuck window: not the last leg's point, the review)
    const there = () => { F.last = true; actor._ck = null; actor.goTo(F.spot, { arrive: 0.14, state: 'tofav', then: () => {
      if (actor.fav !== F) { actor.setState('idle'); actor.idleFor = 0.5; return; }
      actor.setState('fav');
      actor.faceTo = F.face;
    } }); };
    F.last = false;
    const next = (k) => (k >= way.length ? there() : (actor._ck = null, actor.goTo(way[k], { arrive: 0.3, state: 'tofav', then: () => { if (actor.fav !== F) { actor.setState('idle'); actor.idleFor = 0.5; } else next(k + 1); } })));
    next(0);
  }

  /** Called by Actor._behave() every frame of the states `tofav` and `fav`. */
  behave(a, dt, P) {
    const G = this.game, F = a.fav;
    if (F && a.state === 'tofav') F.walkT = (F.walkT ?? 0) + dt; // (the whole walk: every leg round a decoration starts its own stateT)
    if (!F || G.night || a.stateT > (a.state === 'fav' ? 30 : 16) || F.walkT > 24) { a.stop(); a.setState('idle'); a.idleFor = 0.4; return; }
    if (F.def.height) a.hopY = F.def.height(a, F.it); // (a thing one stands on)
    if (a.state === 'tofav') {
      P.tailWag = 0.8;
      // (stuck on the way: a new plan from here, two at most (#209). None (walled in), or straight while it already walks
      // straight to its spot (a friend standing on it): nothing new, it walks on and gives up after 16 s as before; a new
      // walk would start its clock again: the review)
      if (a.target && a.stateT > 2 && (F.replans ?? 0) < 2 && a._stuck()) {
        const way = wayTo(G, a, F.spot, F.it);
        if (way && (way.length || !F.last)) { F.replans = (F.replans ?? 0) + 1; this._walk(a, F, way); } // (a new plan made: walled in for a while uses none up, the review)
      }
      return;
    }
    // stay put (friends may nudge) and wait until it has turned the right way
    a.pos.x += (F.spot.x - a.pos.x) * Math.min(1, dt * 5); a.pos.z += (F.spot.z - a.pos.z) * Math.min(1, dt * 5);
    if (!F.ready) { if (a.faceTo != null && a.stateT < 2.5) { F.def.wait?.(this, a, F, dt, P); return; } F.ready = true; a.faceTo = null; }
    const over = F.def.act(this, a, F, dt, P);
    F.t += dt;
    if (!over) return;
    this.visits++;
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.25);
    if (F.def === ACTS.mud) G.mud?.dirty(a); // a wallow in the mud: out it comes, muddy and happy (dino/mud.js)
    const leave = F.def.leave;
    this._end(F);
    if (leave) a.goTo(a._freeSpot(), { then: () => { a.setState('idle'); a.idleFor = rand(1, 2.5); } }); // out of the water / off the rock (after its little cheer)
    else { a.setState('idle'); a.idleFor = rand(1.5, 2.5); }
  }

  /** The wallow, for a sand bath in the sandpit (world/items.js): opts { colors, ripple }; F = { t, done, it: { pos, wob } }. Nothing gets muddy. */
  wallow(a, F, dt, P, opts) { return wallow(this, a, F, dt, P, opts); }

  /** A decoration was put into the park (Decor.add). Somebody's favourite: the wish for it is done, and it comes to use it soon. */
  placed(it) {
    const G = this.game;
    if (!FAVOURITE_IDS.includes(it.id)) return;
    for (const a of G.actors) {
      if (a.removed || favouriteOf(a.data.sp) !== it.id) continue;
      G.wishes.did(a, 'place', it.id);
      a.cool.fav = 0; a.favNow = true;
      if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(1.4, 2.2));
    }
    this.nextAt = G.time + 40;
  }

  update(dt) {
    const G = this.game;
    for (const a of G.actors) if (a.cool.fav === undefined) a.cool.fav = rand(8, 30); // (not all at once when the game opens)
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const F = this.acts[i], a = F.actor;
      const at = a.state === 'tofav' || a.state === 'fav';
      // the child picked the thing up, tidied it away or put it somewhere else (or the paddock changed size)
      const gone = !(F.it.puddle ? G.weather.puddles : G.decor.list).includes(F.it) || F.it.held || F.it.pos.distanceTo(F.at) > 0.3; // (a rain puddle: until it has dried)
      if (!a.removed && !a.frozen && a.fav === F && at && !gone) continue; // (frozen: a close-up has taken it away)
      this._end(F);
      if (gone && at && !a.removed) { a.stop(); a.setState('idle'); a.idleFor = 1.6; a.play('peek'); }
    }
    void dt;
  }

  _end(F) {
    const i = this.acts.indexOf(F);
    if (i >= 0) this.acts.splice(i, 1);
    F.def.end?.(this, F);
    if (F.it.user === F.actor) F.it.user = null;
    if (F.actor.fav === F) F.actor.fav = null;
  }

  // ------------------------------------------------------- little helpers for the acts
  /** Take a prop of an act (F[key], a mesh in the scene) away. Geometry and material are shared (nothing to dispose), unless it has its own (`userData.own`: the Iguanodon's cone). */
  drop(F, key) { if (F[key]) { this.game.scene.remove(F[key]); if (F[key].userData.own) F[key].traverse((o) => o.geometry?.dispose()); F[key] = null; } }

  splash(pos, n = 8, color = WATER) {
    this.game.fx.burst('crumb', this._v.set(pos.x, 0.15, pos.z), n, { speed: 1.3, up: 2.4, gravity: -8, life: 0.6, size: 0.11, color });
  }

  // ------------------------------------------------------------ earning the thing
  /** Grown-ups whose species' favourite thing is not in the toy box yet: [{ id, data }]. */
  owed() {
    const S = this.game.save, out = [];
    for (const d of S.dinos) {
      if (d.area !== S.area) continue; // (in another area: its present comes when he is there with it, notes/game-loop.md "Areas")
      const id = favouriteOf(d.sp);
      if (!id || stageForXp(d.xp ?? 0) < 2 || STARTER_DECOR.includes(id) || S.unlocked.includes(id) || out.some((o) => o.id === id)) continue;
      if (Object.values(S.areas).some((A) => A?.pending?.id === id)) continue; // (its box already waits, maybe in the area it came from: one box per thing)
      out.push({ id, data: d });
    }
    return out;
  }

  /** The favourite thing inside a waiting present (null: an ordinary gift box). */
  boxed(pending) {
    const id = pending?.kind === 'gift' ? pending.id : null;
    return id && FAVOURITE_IDS.includes(id) && DECOR_IDS.includes(id) && !this.game.save.unlocked.includes(id) ? id : null;
  }

  /**
   * Called from Game._checkMeter() when no present stands in the park: is a favourite thing
   * owed? Then a big present lands beside its dinosaur (no stars involved) and this returns true.
   * The one that has just grown up gets its present at once; a nest of eggs that is due goes
   * before the others; and grown-ups from before this existed (an old park) get theirs one at
   * a time, with a pause after each, so every thing has its moment.
   */
  pay() {
    const G = this.game, owed = this.owed();
    if (!owed.length) return false;
    const proud = G.growProud && !G.growProud.removed ? G.growProud : null;
    let due = proud ? owed.find((o) => o.data === proud.data) : null;
    if (!due) {
      if (G._eggDue() || G.time < this.nextAt) return false;
      due = owed[0];
    }
    const a = G.actors.find((x) => x.data === due.data && !x.removed) ?? null;
    if (a === proud) G.growProud = null;
    const pending = G.here.pending = { kind: 'gift', sp: [], id: due.id };
    G.persist();
    G.world.resetZoom(); // a present is a big moment: everybody should see where it lands
    const pos = a ? G.items.clearSpot(G._inFrontOf(a, 1.5), 1, 1) : G._presentSpot();
    G.audio.sfx('gift');
    for (const o of G.actors) if (!o.busy && !o.asleep) { o.lookTarget = pos; o.lookTime = 5; if (o === a) o.facePoint(pos); }
    G._landPresent(pending, false, pos);
    return true;
  }
}
