// Visitors (#110): friends from the air and the water who come into the park now and then but do not live there.
// Scenery, not pets: no wishes, no care, nothing saved (only `learn` counts his first tap on each, for the hand).
//
//  - A Pteranodon, when a perch (decor.js) stands in the area he is in: it glides in from the sky, brakes with its
//    wings spread, lands hind feet first, folds its wings and sits on all fours on the ledge a while (looks round,
//    looks at the dinosaurs, preens, calls), then crouches, vaults off its arms and flies away.
//  - A small plesiosaur, when the pond stands there: ripples, its head and neck rise out of the water (the body shows
//    as a dark shape paddling under the surface), it looks at the nearest dinosaur, blinks, blows a little spout from
//    the nostrils on top of its head, and dives again.
//
// A tap on either does a little trick and pays nothing (like a tap on any decoration): the Pteranodon half-opens its
// wings, flaps and calls; the plesiosaur splashes, dives and pops up on the other side of the pond (peekaboo). Never
// chased away for good by a tap. They come only in play by day with nothing else on the stage, and they leave (calmly)
// at night, in a close-up, for a present or a growing-up show, or when their perch or pond goes; an area switch or a
// reload simply has none. Pterosaurs and plesiosaurs are not dinosaurs: nothing here says they are.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';
import { blob, tube } from './sights.js';
import { PERCH_TOP } from './decor.js';

const V3 = THREE.Vector3;
const P = (x, y, z) => new V3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);
const ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const angTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const ico0 = new THREE.IcosahedronGeometry(1, 0);
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const mesh = (b, mat) => { const m = new THREE.Mesh(b.build(), mat); m.castShadow = true; return m; };

/** Pteranodon timings (game seconds). */
export const PTERO = { first: [45, 75], again: [150, 270], stay: [24, 38] };
/** Plesiosaur timings: the first visit two minutes or more after a pond stands there (#112 §2). */
export const PLESIO = { first: [120, 150], again: [120, 240], stay: [15, 20] };
const PT_SIZE = 2.0; // (bigger than the park's scale would make it: it sits at the back, on a rock; on a phone bigger still: ptSize)
const SIT_PITCH = 0.34; // the Pteranodon's body slopes up this much on all fours (shoulders a little higher than the hips: at 0.62, with its neck
// straight up, it stood like a heron, and a boy who knows his dinosaurs calls that a bird)
const HIP = new V3(0, 0.19, -0.14); // its hip joint, from the point between its feet
const HEAD_AT = new V3(0, -0.1, 0.13); // the Pteranodon's head, moved forward and down from where an upright neck held it
const WATER_Y = 0.088; // the pond's water surface (decor.js pond)
const PL_SIZE = 1.3; // (the head ≈ 0.27 m up and ≈ 1 m ahead of where the neck leaves the water, still over the pond)

// ------------------------------------------------------------------ the Pteranodon
/**
 * A Pteranodon at park size (wingspan ≈ 2.4 m, ≈ 0.8 m to the crest when it stands), lit like the scenery. Nose at +Z,
 * the point between its feet at the origin. Parts: torso (pitches round the hip), head (on its neck, kept level),
 * jaw, legs (swing back in flight), the folded arms (only while it sits) and the two open wings (inner + outer).
 * Toothless pointed beak, a crest sweeping back, four limbs on the ground: the front ones on their knuckles, the
 * long wing finger folded back and up like a closed umbrella.
 */
function makePteranodon(mat) {
  // white-grey like a gull, dark slate wings, a bright red crest, a yellow beak: tan and brown vanished against the tree trunks
  const skin = col(0xe9edf0), pale = col(0xffffff), dark = col(0x3f4a5a), memb = col(0x5d6b7e), beak = col(0xf5c518), beakD = col(0xdea511), red = col(0xe8202c), eye = col(0x1c2126), white = col(0xffffff), claw = col(0x3a3f48), grey = col(0xc4ccd4);
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const torso = new THREE.Group(); torso.position.copy(HIP); g.add(torso);
  { // body (along +z from the hip), a stub tail, a small fuzzy ruff where the neck starts (the body's own colour: a big pale ball read as a second head)
    const b = new GeoBuf();
    blob(b, [0, 0.03, 0.17], [0.12, 0.115, 0.24], (v) => (v.y < -0.35 ? pale : v.y > 0.5 ? grey : skin));
    blob(b, [0, 0.03, -0.08], [0.028, 0.028, 0.07], () => grey);
    blob(b, [0, 0.07, 0.34], [0.06, 0.055, 0.05], () => skin);
    torso.add(mesh(b, mat));
  }
  const head = new THREE.Group(); head.position.set(0, 0.06, 0.37); head.rotation.order = 'YXZ'; torso.add(head);
  let jaw;
  { // a neck reaching forward and up from the shoulders (held out, the head in front of the body: not a heron's upright
    // neck), a head with a big eye, a long pointed beak (no teeth) and the crest sweeping back
    const b = new GeoBuf(), Hd = (x, y, z) => P(x, y + HEAD_AT.y, z + HEAD_AT.z); // (the head's parts, from where it sits on the neck)
    tube(b, [P(0, -0.02, -0.02), P(0, 0.05, 0.07), P(0, 0.11, 0.15), P(0, 0.15, 0.21)], [0.055, 0.045, 0.038, 0.036], () => skin, 7);
    const hb = Hd(0, 0.29, 0.12); blob(b, hb.toArray(), [0.066, 0.072, 0.1], (v) => (v.y < -0.4 ? pale : skin));
    tube(b, [Hd(0, 0.3, 0.18), Hd(0, 0.29, 0.3), Hd(0, 0.275, 0.42), Hd(0, 0.262, 0.54)], [0.042, 0.03, 0.018, 0.002], (i) => (i > 1 ? beak : beakD), 6);
    for (const s of [-1, 1]) {
      blob(b, Hd(s * 0.055, 0.31, 0.15).toArray(), [0.026, 0.028, 0.026], () => eye);
      blob(b, Hd(s * 0.073, 0.322, 0.162).toArray(), [0.009, 0.009, 0.009], () => white, [0, 0, 0], ico0);
    }
    const crest = [Hd(0, 0.34, 0.17), Hd(0, 0.375, 0.07), Hd(0, 0.47, -0.2), Hd(0, 0.3, 0.02)];
    for (const dx of [-0.006, 0.006]) { const q = crest.map((p) => p.clone().setX(dx)); b.tri(q[0], q[1], q[2], red); b.tri(q[0], q[2], q[3], red); }
    head.add(mesh(b, mat));
    jaw = new THREE.Group(); jaw.position.set(0, 0.272 + HEAD_AT.y, 0.16 + HEAD_AT.z); head.add(jaw);
    const j = new GeoBuf();
    tube(j, [P(0, 0, 0.02), P(0, -0.006, 0.15), P(0, -0.008, 0.26), P(0, -0.01, 0.35)], [0.03, 0.022, 0.013, 0.002], () => beakD, 6);
    jaw.add(mesh(j, mat));
  }
  const legs = new THREE.Group(); legs.position.copy(HIP); g.add(legs);
  { // short hind legs under the hips, a little sprawled, flat feet with four toes
    const b = new GeoBuf();
    for (const s of [-1, 1]) {
      tube(b, [P(s * 0.06, 0, 0), P(s * 0.1, -0.09, 0.07), P(s * 0.095, -0.17, 0.0)], [0.035, 0.022, 0.016], () => skin, 6);
      blob(b, [s * 0.1, -0.18, 0.04], [0.03, 0.012, 0.055], () => dark);
      for (let k = 0; k < 4; k++) blob(b, [s * (0.08 + k * 0.014), -0.183, 0.1], [0.007, 0.006, 0.018], () => claw, [0, (k - 1.5) * 0.25 * s, 0], ico0);
    }
    legs.add(mesh(b, mat));
  }
  // the arms folded for walking, built for the sitting pose (shown only then): shoulder → elbow (out and back) →
  // wrist → the long hand down to three little claws on the ground; the wing finger folds back from the knuckle
  // along the arm and sticks up behind like a closed umbrella, the furled wing a dark fold along the flank to the leg
  const fold = new THREE.Group(); g.add(fold);
  {
    const b = new GeoBuf(), sh = (s) => new V3(s * 0.085, 0.04, 0.33).applyAxisAngle(new V3(1, 0, 0), -SIT_PITCH).add(HIP);
    for (const s of [-1, 1]) {
      // (the wing finger lies back along the flank, its tip just over the hips: pointing up, it stood like an insect's antenna)
      const S = sh(s), E = P(s * 0.19, 0.25, 0.05), W = P(s * 0.215, 0.19, 0.25), H = P(s * 0.2, 0.015, 0.36), K = P(s * 0.215, 0.06, 0.34), F = P(s * 0.16, 0.31, -0.3);
      tube(b, [S, E], [0.045, 0.036], () => skin, 6);
      tube(b, [E, W], [0.036, 0.028], () => skin, 6);
      tube(b, [W, H], [0.028, 0.02], () => skin, 6);
      for (const J of [E, W]) blob(b, [J.x, J.y, J.z], [0.04, 0.04, 0.04], () => skin);
      blob(b, [K.x, K.y, K.z], [0.032, 0.032, 0.032], () => dark);
      tube(b, [K, K.clone().lerp(F, 0.45).add(P(s * 0.05, 0, 0)), F], [0.026, 0.02, 0.005], () => dark, 5);
      const hip = P(s * 0.1, 0.15, -0.14), mid = K.clone().lerp(F, 0.45).add(P(s * 0.045, 0, 0));
      b.tri(mid, F.clone().lerp(mid, 0.15), hip, memb, memb, dark);
      b.tri(mid, hip, E.clone().add(P(s * 0.02, -0.03, 0)), memb, dark, memb);
      b.tri(K, mid, E.clone().add(P(s * 0.02, -0.03, 0)), memb, memb, memb);
      for (let k = 0; k < 3; k++) blob(b, [H.x + s * (k - 1) * 0.012, 0.008, H.z + 0.03], [0.007, 0.006, 0.016], () => claw, [0, 0, 0], ico0);
    }
    fold.add(mesh(b, mat));
  }
  // the open wings: an inner part (the arm) and an outer part (the wing finger), hinged at the shoulder and the wrist
  const wings = [-1, 1].map((s) => {
    const root = new THREE.Group(); root.position.set(s * 0.085, 0.04, 0.33); torso.add(root);
    const inner = new THREE.Group(); root.add(inner);
    const ib = new GeoBuf();
    ib.tri(P(0, 0, 0.03), P(s * 0.5, 0.02, 0.06), P(0, 0, -0.33), skin, skin, memb);
    ib.tri(P(s * 0.5, 0.02, 0.06), P(s * 0.46, 0, -0.14), P(0, 0, -0.33), skin, memb, memb);
    tube(ib, [P(0, 0.005, 0.03), P(s * 0.5, 0.025, 0.06)], [0.03, 0.02], () => skin, 5);
    inner.add(mesh(ib, mat));
    const outer = new THREE.Group(); outer.position.set(s * 0.5, 0.02, 0.06); inner.add(outer);
    const ob = new GeoBuf();
    ob.tri(P(0, 0, 0), P(s * 0.66, 0, -0.22), P(-s * 0.04, 0, -0.2), skin, dark, memb);
    tube(ob, [P(0, 0.004, 0), P(s * 0.66, 0.004, -0.22)], [0.018, 0.004], () => skin, 5);
    outer.add(mesh(ob, mat));
    return { root, inner, outer, s };
  });
  g.userData = { torso, head, jaw, legs, fold, wings };
  return g;
}

// ------------------------------------------------------------------ the plesiosaur
/**
 * What shows of a small plesiosaur (≈ 1.5 m long at park scale, so it fits the pond): its neck leaves the water low
 * and reaches forward like a periscope, the head level just above the water (an upright swan neck is the one thing a
 * grown-up who knows the animal would call wrong: the neck could not lift that high). Light sea-green back with darker
 * spots and a pale cream belly and throat (dark teal vanished on the blue water), a big eye, the nostrils on top of the
 * snout, a closed mouth. The neck's foot (the water line) is the origin, nose at +Z. The eyes are a mesh of their own (they blink).
 */
function makePlesiosaur(mat) {
  const back = col(0x45a88a), mid = col(0x5cbc9c), spot = col(0x2f7f68), cream = col(0xfff4d8), eyeC = col(0x161b20), white = col(0xffffff), nos = col(0x1d4a3e);
  const g = new THREE.Group();
  const neck = new THREE.Group(); neck.rotation.order = 'YXZ'; neck.scale.setScalar(PL_SIZE); g.add(neck);
  const b = new GeoBuf();
  const pts = [P(0, -0.16, -0.22), P(0, -0.01, -0.02), P(0, 0.08, 0.13), P(0, 0.135, 0.28), P(0, 0.165, 0.42), P(0, 0.18, 0.54)];
  tube(b, pts, [0.095, 0.088, 0.077, 0.068, 0.062, 0.06], (i) => (i % 2 ? mid : back), 8);
  { // the cream throat: a strip along the underside
    const t = new GeoBuf();
    tube(t, pts.map((p) => p.clone().add(P(0, -0.03, 0.015))), [0.072, 0.07, 0.062, 0.054, 0.048, 0.046], () => cream, 8);
    for (let i = 0; i < t.pos.length; i += 3) b.pos.push(t.pos[i], t.pos[i + 1], t.pos[i + 2]);
    b.col.push(...t.col); b.nor.push(...t.nor);
  }
  for (const [x, y, z, r] of [[0.03, 0.2, 0.36, 0.022], [-0.035, 0.17, 0.24, 0.02], [0.02, 0.125, 0.12, 0.024], [-0.025, 0.215, 0.5, 0.018]]) blob(b, [x, y, z], [r, r * 0.5, r * 1.3], () => spot, [0, 0, 0], ico0); // darker spots on the back
  blob(b, [0, 0.205, 0.66], [0.088, 0.078, 0.145], (v) => (v.y < -0.3 ? cream : back)); // the head, a little big (a baby's proportions)
  blob(b, [0, 0.193, 0.79], [0.056, 0.046, 0.062], (v) => (v.y < -0.3 ? cream : back)); // the snout
  for (const s of [-1, 1]) blob(b, [s * 0.022, 0.24, 0.75], [0.01, 0.006, 0.012], () => nos, [0, 0, 0], ico0); // nostrils on top
  for (const s of [-1, 1]) for (const [y, z] of [[0.18, 0.75], [0.177, 0.79]]) blob(b, [s * 0.052, y, z], [0.004, 0.004, 0.02], () => nos, [0, 0, 0], ico0); // the mouth line, closed
  const m = mesh(b, mat); neck.add(m);
  const eyes = new THREE.Group(); eyes.position.set(0, 0.225, 0.68); neck.add(eyes);
  const e = new GeoBuf();
  for (const s of [-1, 1]) { blob(e, [s * 0.068, 0, 0], [0.028, 0.032, 0.028], () => eyeC); blob(e, [s * 0.087, 0.012, 0.012], [0.009, 0.009, 0.009], () => white, [0, 0, 0], ico0); }
  eyes.add(mesh(e, mat));
  g.userData = { neck, eyes };
  return g;
}

/** Its body under the water: a dark shape with four paddling flippers and a short tail, lying on the surface (the water is opaque). */
function makeShadow() {
  const mat = new THREE.MeshBasicMaterial({ color: 0x1d5446, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const disc = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
  const g = new THREE.Group();
  const part = (x, z, sx, sz) => { const m = new THREE.Mesh(disc, mat); m.position.set(x, 0, z); m.scale.set(sx, 1, sz); g.add(m); return m; };
  part(0, -0.2, 0.13, 0.2); // body
  part(0, -0.46, 0.03, 0.075); // tail
  part(0, -0.03, 0.065, 0.1); // the neck going down
  const flips = [];
  for (const [z, len] of [[-0.11, 0.17], [-0.33, 0.13]]) for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.1, 0, z); g.add(pivot);
    const f = new THREE.Mesh(disc, mat); f.position.set(s * len * 0.55, 0, -0.03); f.scale.set(len * 0.55, 1, 0.05); pivot.add(f);
    flips.push({ pivot, s, front: z > -0.2 });
  }
  g.userData = { mat, flips };
  g.renderOrder = 2;
  return g;
}

// ------------------------------------------------------------------ the manager
export class Visitors {
  constructor(game) {
    this.game = game;
    const mat = game.world.sceneryMat;
    this.ptero = makePteranodon(mat); this.ptero.visible = false; this.ptero.scale.setScalar(PT_SIZE);
    this.plesio = makePlesiosaur(mat); this.plesio.visible = false;
    this.shadow = makeShadow(); this.shadow.visible = false;
    game.scene.add(this.ptero, this.plesio, this.shadow);
    this.pt = { st: 'away', t: 0, wait: null, perch: null, top: new V3(), from: new V3(), c1: new V3(), to: new V3(), yaw: 0, sitYaw: 0, stay: 0, act: null, actT: 0, nextAct: 2, flapT: 0, look: 0, lookP: 0, wantLook: 0, wantLookP: 0, pitch: 0, legs: 1.3, span: 1, open: true };
    this.pl = { st: 'away', t: 0, wait: null, pond: null, yaw: 0, stay: 0, up: 0, look: 0, wantLook: 0, blinkT: 2, blink: 0, spouted: false, peek: false };
    this.head = new V3(); // where the Pteranodon's head is (the dinosaurs look up at it)
    this.plHead = new V3(); // … and the plesiosaur's
    this.visits = { ptero: 0, plesio: 0 }; // (tests: how many came)
    this.taps = 0;
  }

  /** Nothing else on the stage: a visitor may come now. */
  _canCome() {
    const G = this.game;
    return G.started && G.mode === 'play' && !G.night && G.world.night < 0.3 && !G.still && !G.travelling && !G.rewards.active && !G.growShow && !G.present && !G.presentFlying;
  }

  /** May a visitor that is here stay? (Not in a close-up, at night, for a present or a growing-up show.) */
  _canStay() {
    const G = this.game;
    return (G.mode === 'play' || G.mode === 'look') && !G.night && !G.travelling && !G.rewards.active && !G.growShow && !G.presentFlying;
  }

  /** Gone at once, nothing left (an area switch: behind the closed window). The clocks start again. */
  clear() {
    this.pt.st = 'away'; this.pt.wait = null; this.pt.perch = null; this.ptero.visible = false;
    this.pl.st = 'away'; this.pl.wait = null; this.pl.pond = null; this.plesio.visible = false; this.shadow.visible = false;
  }

  /** What is here right now (tests). */
  get here() { return { ptero: this.pt.st, plesio: this.pl.st }; }

  /** Make one come now (tests and screenshots). */
  callNow(kind) { if (kind === 'ptero') this.pt.wait = 0; else this.pl.wait = 0; }

  /** A tap that reaches the park: is it on a visitor? */
  pick(ray) {
    const pt = this.pt, pl = this.pl;
    if (this.ptero.visible && ['land', 'fold', 'sit'].includes(pt.st)) {
      const k = this.ptero.scale.x, c = _v.copy(this.ptero.position).add(_w.set(0, 0.38 * k, 0));
      if (ray.distanceSqToPoint(c) < (0.31 * k) ** 2) return 'ptero';
    }
    if (this.plesio.visible && (pl.st === 'up' || (pl.st === 'rise' && pl.up > 0.5))) {
      // (anywhere along its neck, from the water to the head: the neck reaches forward and swings as it looks round,
      // so one spot near the head moved out from under a finger that was already on it)
      for (const f of [0, 0.3, 0.6, 0.85]) if (ray.distanceSqToPoint(_v.copy(this.plHead).lerp(this.plesio.position, f)) < 0.4 * 0.4) return 'plesio';
    }
    return null;
  }

  /** A tap on a visitor: a little trick, nothing paid. */
  tap(kind) {
    this.taps++;
    this.game.coach?.done(kind); // (its hand does not come again)
    if (kind === 'ptero') this._flap(true);
    else if (kind === 'plesio') this._peekaboo();
  }

  /** A tap on the perch: whoever sits on it flaps too. */
  perchPoked(it) { if (this.pt.perch === it && this.pt.st === 'sit') this._flap(false); }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this._pteroStep(dt);
    this._plesioStep(dt);
  }

  // ---------------------------------------------------------------- the Pteranodon
  /** The perch to come to: one standing in the park, not being carried. */
  _perch() {
    const L = this.game.decor.list;
    if (this.pt.perch && L.includes(this.pt.perch) && !this.pt.perch.held) return this.pt.perch;
    return L.find((o) => o.id === 'perch' && !o.held) ?? null;
  }

  _topOf(it, out) { const o = it.obj; return out.set(o.position.x, o.position.y + PERCH_TOP * o.scale.y, o.position.z); }

  _pteroStep(dt) {
    const G = this.game, pt = this.pt, g = this.ptero, U = g.userData;
    pt.t += dt;
    if (pt.st === 'away') {
      g.visible = false;
      const perch = this._perch();
      if (!perch) { pt.wait = null; return; } // (no perch: the clock waits for one)
      pt.wait ??= rand(...PTERO.first);
      if (!this._canCome()) return;
      if ((pt.wait -= dt) > 0) return;
      this._arrive(perch);
      return;
    }
    // it leaves: night, a close-up, a present, the perch carried off or tidied away
    const perch = pt.perch;
    const gone = !perch || !G.decor.list.includes(perch) || perch.held;
    if (!gone && pt.st !== 'in' && pt.st !== 'off') this._topOf(perch, pt.top);
    if (['land', 'fold', 'sit'].includes(pt.st) && (gone || !this._canStay() || (pt.st === 'sit' && pt.t > pt.stay && !pt.act))) this._takeOff();
    else if (pt.st === 'in' && (gone || !this._canStay())) this._takeOff();
    switch (pt.st) {
      case 'in': { // a long glide down in a curve, a flap now and then
        const k = Math.min(1, pt.t / 4.2), e = 1 - (1 - k) * (1 - k) * 0.6 - 0.4 * (1 - k);
        bez(pt.from, pt.c1, pt.to, e, g.position);
        bezD(pt.from, pt.c1, pt.to, e, _v);
        pt.yaw = Math.atan2(_v.x, _v.z);
        g.rotation.set(0, pt.yaw, -0.25 * Math.sin(k * Math.PI) * pt.side);
        pt.pitch = 0; pt.legs = 1.3; pt.span = 1;
        this._wingBeat(k < 0.25 || (k > 0.55 && k < 0.7) ? 0.55 : 0.08, 5.5);
        if (k >= 1) { pt.st = 'land'; pt.t = 0; pt.from.copy(g.position); G.audio.sfx('flutter', { gain: 0.8 }); }
        break;
      }
      case 'land': { // it rears up, wings spread wide and beating, and comes down hind feet first
        const k = Math.min(1, pt.t / 1.1), e = smooth(k);
        g.position.lerpVectors(pt.from, pt.top, e); g.position.y += Math.sin(k * Math.PI) * 0.15;
        pt.yaw += angTo(pt.yaw, pt.sitYaw) * Math.min(1, dt * 5);
        g.rotation.set(0, pt.yaw, 0);
        pt.pitch = 1.05 * smooth(k / 0.5); pt.legs = 1.3 * (1 - smooth(k / 0.55)); pt.span = 1;
        this._wingBeat(0.6, 9);
        if (k >= 1) { pt.st = 'fold'; pt.t = 0; G.audio.sfx('bounce', { gain: 0.5 }); G.fx.puff(pt.top.clone().setY(pt.top.y + 0.05), 3, 0xead6ac, 0.4); }
        break;
      }
      case 'fold': { // … then its hands, and the wings fold away
        const k = Math.min(1, pt.t / 0.9);
        g.position.copy(pt.top); g.rotation.set(0, pt.sitYaw, 0); pt.yaw = pt.sitYaw;
        pt.pitch = 1.05 + (SIT_PITCH - 1.05) * smooth(k); pt.legs = 0; pt.span = 1 - 0.85 * smooth(k);
        this._wingBeat(0.25 * (1 - k), 6);
        if (k >= 1) { pt.st = 'sit'; pt.t = 0; pt.nextAct = 1.2; this._seen(); this._everybodyLooks(this.head, 3); }
        break;
      }
      case 'sit': this._sit(dt); break;
      case 'off': { // a crouch, a vault off its arms, wings open, and away in a climbing curve
        const k = pt.t;
        if (k < 0.35) { g.position.copy(pt.top); g.position.y -= 0.05 * smooth(k / 0.35); pt.pitch = SIT_PITCH - 0.2 * smooth(k / 0.35); pt.span = Math.max(pt.span, 0.3); break; }
        const f = Math.min(1, (k - 0.35) / 3.6);
        bez(pt.from, pt.c1, pt.to, f * f * 0.6 + f * 0.4, g.position);
        bezD(pt.from, pt.c1, pt.to, Math.max(0.02, f * f * 0.6 + f * 0.4), _v);
        pt.yaw += angTo(pt.yaw, Math.atan2(_v.x, _v.z)) * Math.min(1, dt * 4);
        g.rotation.set(0, pt.yaw, 0);
        pt.pitch = (SIT_PITCH - 0.2) * (1 - smooth(f / 0.25)); pt.legs = 1.3 * smooth(f / 0.2); pt.span = Math.min(1, pt.span + dt * 3);
        this._wingBeat(0.65, 8);
        if (f >= 1) { pt.st = 'away'; pt.t = 0; pt.wait = rand(...PTERO.again); g.visible = false; }
        break;
      }
    }
    if (pt.st === 'away') return;
    U.torso.rotation.x = -pt.pitch;
    U.legs.rotation.x = pt.legs;
    U.head.rotation.x = pt.pitch + pt.lookP; // (kept level, plus a nod)
    U.head.rotation.y = pt.look;
    const sitting = pt.st === 'sit' && !pt.open;
    U.fold.visible = sitting;
    for (const w of U.wings) { w.root.visible = !sitting; w.root.scale.set(pt.span, 1, 0.6 + 0.4 * pt.span); }
    U.head.updateWorldMatrix(true, false);
    this.head.set(0, 0.3 + HEAD_AT.y, 0.2 + HEAD_AT.z).applyMatrix4(U.head.matrixWorld);
  }

  _arrive(perch) {
    const G = this.game, pt = this.pt, g = this.ptero, cam = G.camera.position;
    pt.perch = perch; this._topOf(perch, pt.top);
    // it sits turned towards the child, a little to the side; it comes in from the far side, high up
    pt.sitYaw = Math.atan2(cam.x - pt.top.x, cam.z - pt.top.z) + (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 1.0); // (three quarters: the beak and the crest read best from the side)
    pt.side = pt.top.x > 0 ? 1 : -1;
    // in from the side of the picture away from the perch, high up but inside it, a long glide across the picture and a
    // curve down to just behind the perch (from far behind the trees it flew in above the top of a phone's picture)
    G.camera.updateMatrixWorld();
    const s = _w.copy(pt.top).project(G.camera), far = clamp(s.x, -0.8, 0.8) > 0 ? -1 : 1;
    this._onScreen(far * 1.35, Math.min(0.75, s.y + 0.55), pt.top, 1.2, pt.from);
    this._onScreen(clamp(s.x * 0.4 - far * 0.05, -0.6, 0.6), Math.min(0.8, s.y + 0.6), pt.top, 1, pt.c1);
    pt.to.set(pt.top.x - Math.sin(pt.sitYaw) * 0.9 + pt.side * 0.4, pt.top.y + 0.75, pt.top.z - Math.cos(pt.sitYaw) * 0.9);
    pt.side = -far; // (it banks into the curve)
    g.scale.setScalar(ptSize());
    pt.st = 'in'; pt.t = 0; pt.stay = rand(...PTERO.stay); pt.act = null; pt.look = 0; pt.lookP = 0; pt.wantLook = 0; pt.wantLookP = 0; pt.flapT = 0;
    pt.open = true; pt.called = false; g.userData.jaw.rotation.x = 0; // (it may have flown off mid-call last time)
    g.position.copy(pt.from); g.visible = true;
    this.visits.ptero++;
    G.audio.sfx('kraa', { gain: 0.35 });
  }

  /** The point the camera sees at (nx, ny) on the screen (-1 … 1), `back` metres further away than `at` (world). */
  _onScreen(nx, ny, at, back, out) {
    const cam = this.game.camera, fwd = cam.getWorldDirection(_u);
    const dir = out.set(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize();
    const depth = _w.copy(at).sub(cam.position).dot(fwd) + back;
    return out.copy(cam.position).addScaledVector(dir, depth / Math.max(0.2, dir.dot(fwd)));
  }

  _takeOff() {
    const pt = this.pt, g = this.ptero, G = this.game;
    if (pt.st === 'in') { // turned back before it landed: on along a curve out of sight
      pt.from.copy(g.position); pt.c1.copy(g.position).add(_v.set(-pt.side * 3, 2, -2)); pt.to.set(g.position.x - pt.side * 10, g.position.y + 7, g.position.z - 8);
      pt.st = 'off'; pt.t = 0.35; pt.open = true; pt.span = 1;
      return;
    }
    const landing = pt.st === 'land';
    pt.st = 'off'; pt.t = 0; pt.act = null; pt.open = true; pt.called = false; g.userData.jaw.rotation.x = 0;
    pt.from.copy(landing ? g.position : pt.top); // (cut off while landing: from where it is, not back up onto the ledge)
    const side = Math.random() < 0.5 ? -1 : 1;
    pt.c1.set(pt.top.x + side * 2.5, pt.top.y + 2.2, pt.top.z - 1.5);
    pt.to.set(pt.top.x + side * rand(10, 13), pt.top.y + rand(7, 9), pt.top.z - rand(8, 11));
    if (this.game.mode === 'play') { G.audio.sfx('whoosh', { gain: 0.6 }); G.audio.sfx('flutter', { delay: 0.3, gain: 0.7 }); }
  }

  /** On the ledge: breathes; now and then looks round, at a dinosaur, at the child, preens, stretches a wing or calls. */
  _sit(dt) {
    const G = this.game, pt = this.pt, g = this.ptero, U = g.userData;
    g.position.copy(pt.top); g.rotation.set(0, pt.sitYaw, 0);
    pt.pitch = SIT_PITCH + 0.015 * Math.sin(pt.t * 2.2);
    pt.legs = 0;
    pt.nextAct -= dt;
    if (!pt.act && pt.nextAct <= 0) {
      const r = Math.random(), near = this._nearestDino(pt.top);
      pt.act = r < 0.3 && near ? 'dino' : r < 0.5 ? 'child' : r < 0.68 ? 'preen' : r < 0.84 ? 'call' : 'stretch';
      pt.actT = 0; pt.nextAct = rand(1.5, 3.5);
      if (pt.act === 'dino') { const d = near.pos; pt.wantLook = clamp(angTo(pt.sitYaw, Math.atan2(d.x - pt.top.x, d.z - pt.top.z)), -1.1, 1.1); pt.wantLookP = 0.35; }
      else if (pt.act === 'child') { const c = G.camera.position; pt.wantLook = clamp(angTo(pt.sitYaw, Math.atan2(c.x - pt.top.x, c.z - pt.top.z)), -1, 1); pt.wantLookP = 0.05; }
    }
    if (pt.act) {
      pt.actT += dt;
      const t = pt.actT;
      if (pt.act === 'dino' || pt.act === 'child') { if (t > 2.2) pt.act = null; }
      else if (pt.act === 'preen') { // beak to the folded wing, a little nibble
        pt.wantLook = 1.6 * (pt.side || 1); pt.wantLookP = 0.75 + 0.08 * Math.sin(t * 14);
        if (t > 2) { pt.act = null; pt.wantLook = 0; pt.wantLookP = 0; }
      } else if (pt.act === 'call') { // head up, beak open: kraa
        pt.wantLookP = -0.35; U.jaw.rotation.x = 0.4 * Math.sin(Math.min(1, t / 0.7) * Math.PI);
        if (t > 0.15 && !pt.called) { pt.called = true; if (G.mode === 'play') G.audio.sfx('kraa', { gain: 0.5 }); this._everybodyLooks(this.head, 2); }
        if (t > 0.9) { pt.act = null; pt.called = false; pt.wantLookP = 0; U.jaw.rotation.x = 0; }
      } else if (pt.act === 'stretch' || pt.act === 'flap') { // the wings half open: a stretch, or (tapped) a flap and a call
        const flap = pt.act === 'flap', dur = flap ? 1.5 : 1.8;
        pt.open = true; pt.span = 0.15 + (flap ? 0.6 : 0.45) * Math.sin(Math.min(1, t / dur) * Math.PI);
        this._wingBeat(flap ? 0.55 * Math.sin(Math.min(1, t / dur) * Math.PI) : 0.08, flap ? 9 : 3);
        if (flap) { U.jaw.rotation.x = 0.45 * Math.sin(Math.min(1, t / 0.8) * Math.PI); pt.wantLookP = -0.3; }
        if (t > dur) { pt.act = null; pt.open = false; pt.span = 0.15; U.jaw.rotation.x = 0; pt.wantLookP = 0; }
      }
    } else { pt.wantLook *= 1 - Math.min(1, dt * 0.8); }
    if (pt.act !== 'stretch' && pt.act !== 'flap') pt.open = false;
    pt.look += (pt.wantLook - pt.look) * Math.min(1, dt * 4);
    pt.lookP += (pt.wantLookP - pt.lookP) * Math.min(1, dt * 5);
  }

  /** Tapped (or its perch was): wings half open, a flap, a call. It stays. */
  _flap(byTap) {
    const G = this.game, pt = this.pt;
    if (pt.st !== 'sit') { if (byTap) G.audio.sfx('pop', { gain: 0.4 }); return; } // (landing, folding: it is busy, the tap still answers)
    pt.act = 'flap'; pt.actT = 0; pt.nextAct = rand(2, 4);
    pt.stay = Math.max(pt.stay, pt.t + 6); // (never chased away by a tap)
    G.audio.sfx('flutter'); G.audio.sfx('kraa', { delay: 0.12, gain: 0.55 });
    G.fx.stars(this.head.clone().setY(this.head.y + 0.15), 3);
    this._everybodyLooks(this.head, 2.5);
  }

  /** The open wings: a beat of `amp` at `speed` (inner and outer a little apart, like a real wing beat). */
  _wingBeat(amp, speed) {
    const ph = this.pt.t * speed;
    for (const w of this.ptero.userData.wings) {
      w.inner.rotation.z = w.s * (0.12 + amp * Math.sin(ph));
      w.outer.rotation.z = w.s * (0.05 + amp * 0.8 * Math.sin(ph - 0.7));
    }
  }

  // ---------------------------------------------------------------- the plesiosaur
  /** The pond to come up in: standing in the park, not carried, nobody using it or standing at it. */
  _pond(keep = true) {
    const G = this.game, L = G.decor.list, ok = (o) => o.id === 'pond' && !o.held && !o.user && !G.actors.some((a) => !a.removed && Math.hypot(a.pos.x - o.pos.x, a.pos.z - o.pos.z) < 0.95 + (a.radius ?? 0.3)); // (never right next to somebody)
    if (keep && this.pl.pond && L.includes(this.pl.pond)) return ok(this.pl.pond) ? this.pl.pond : null;
    const c = L.filter(ok);
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }

  _plesioStep(dt) {
    const G = this.game, pl = this.pl, g = this.plesio, U = g.userData, S = this.shadow;
    pl.t += dt;
    if (pl.st === 'away') {
      g.visible = false; S.visible = false;
      if (!G.decor.list.some((o) => o.id === 'pond')) { pl.wait = null; return; } // (no pond: the clock waits for one)
      pl.wait ??= rand(...PLESIO.first);
      if (!this._canCome()) return;
      if ((pl.wait -= dt) > 0) return;
      const pond = this._pond(false);
      if (!pond) { pl.wait = 3; return; } // (somebody is at the pond: a little later)
      pl.pond = pond; pl.yaw = this._faceFor(pond, null);
      this._surface();
      this.visits.plesio++;
      return;
    }
    const pond = pl.pond, gone = !pond || !G.decor.list.includes(pond) || pond.held;
    if (gone) { pl.st = 'away'; pl.wait = rand(...PLESIO.again); g.visible = false; S.visible = false; return; } // (the pond went: so did it, under the water)
    const busy = !this._pond(true) || !this._canStay();
    if ((pl.st === 'rise' || pl.st === 'up') && (busy || (pl.st === 'up' && pl.t > pl.stay))) this._dive(false);
    if (pl.st === 'wait') { // under water between a dive and the next peek
      pl.up = 0;
      pl.yaw = pl.from + angTo(pl.from, pl.next) * smooth(pl.t / 1.1); // (it swims round under the water: its shape turns)
      if (pl.t > 1.1) { if (busy) { pl.st = 'away'; pl.wait = rand(...PLESIO.again); } else { pl.yaw = pl.next; this._surface(true); } }
    } else if (pl.st === 'rise') {
      pl.up = smooth(ramp(pl.t, 0.45, 1.6));
      if (pl.t > 0.1 && !pl.rippled) { // a big ring on the water where it comes up, and a second one after it: look, here!
        pl.rippled = true; G.fx.ripple(this._exit(_v), 0xffffff, 2.6); G.audio.sfx('plop', { gain: 0.35 });
        G.fx.drops(_v.setY(WATER_Y + 0.05), 6, { speed: 0.6, up: 1.2, spread: 0.12 });
      }
      if (pl.t > 0.55 && !pl.rippled2) { pl.rippled2 = true; G.fx.ripple(this._exit(_v), 0xffffff, 1.8); }
      if (pl.t >= 1.6) { pl.st = 'up'; pl.t = 0; pl.spouted = false; this._seen(true); this._everybodyLooks(this.plHead, 3); }
    } else if (pl.st === 'up') {
      pl.up = 1;
      if (pl.t > 1.4 && !pl.spouted) { // a little spout from the nostrils on top of its head
        pl.spouted = true;
        const p = this.plHead.clone(); p.y += 0.06;
        G.fx.drops(p, 9, { speed: 0.5, up: 2.2, spread: 0.05, size: 0.07, color: 0xe4f6ff }); G.fx.puff(p.setY(p.y + 0.2), 2, 0xffffff, 0.35);
        if (G.mode === 'play') G.audio.sfx('pfft', { gain: 0.45 });
      }
      // it looks at the nearest dinosaur (or at the child), now and then another way
      if ((pl.lookT = (pl.lookT ?? 0) - dt) <= 0) {
        pl.lookT = rand(1.8, 3.2);
        const near = this._nearestDino(g.position), c = G.camera.position;
        const to = near && Math.random() < 0.65 ? near.pos : c;
        pl.wantLook = clamp(angTo(pl.yaw, Math.atan2(to.x - g.position.x, to.z - g.position.z)), -0.8, 0.8);
      }
    } else if (pl.st === 'dive') {
      pl.up = 1 - smooth(pl.t / (pl.peek ? 0.55 : 0.95));
      if (pl.up <= 0) {
        G.fx.ripple(this._exit(_v), 0xffffff, 1.4); G.fx.drops(_v.setY(WATER_Y + 0.05), 7, { speed: 0.8, up: 1.4, spread: 0.15 });
        if (G.mode === 'play') G.audio.sfx('plop', { gain: 0.5 });
        if (pl.peek) { pl.st = 'wait'; pl.t = 0; pl.from = pl.yaw; pl.next = this._faceFor(pond, pl.yaw + Math.PI); } else { pl.st = 'away'; pl.wait = rand(...PLESIO.again); }
      }
    }
    if (pl.st === 'away') { g.visible = false; S.visible = false; return; }
    // pose: the neck rises out of the water (bending forward as it comes), the head turns, the eyes blink
    pl.look += (pl.wantLook - pl.look) * Math.min(1, dt * 2.5);
    const o = pond.obj, k = pl.up;
    g.visible = k > 0.01; S.visible = true;
    this._exit(g.position); g.position.y = WATER_Y - 0.62 * PL_SIZE * (1 - k);
    g.rotation.y = pl.yaw;
    U.neck.rotation.set(0.55 * (1 - k) + (pl.st === 'dive' ? 0.25 * (1 - k) : 0) + 0.04 * Math.sin(pl.t * 1.3), pl.look, 0);
    pl.blinkT -= dt;
    if (pl.blinkT < 0) { pl.blink = 0.18; pl.blinkT = rand(1.8, 3.5); }
    pl.blink = Math.max(0, pl.blink - dt);
    U.eyes.scale.y = pl.blink > 0 ? 0.12 : 1;
    U.neck.updateWorldMatrix(true, false);
    this.plHead.set(0, 0.21, 0.68).applyMatrix4(U.neck.matrixWorld);
    // its body under the surface, paddling slowly
    S.position.set(g.position.x, o.position.y + WATER_Y * o.scale.y + 0.004, g.position.z); S.rotation.y = pl.yaw;
    S.userData.mat.opacity = 0.5 * (pl.st === 'wait' ? 0.6 : Math.max(0.25, k));
    for (const f of S.userData.flips) f.pivot.rotation.y = f.s * (0.35 * Math.sin(pl.t * 1.6 + (f.front ? 0 : 1.6)));
  }

  /** Where its neck leaves the water: behind the pond's middle along its long side, so the low neck reaching forward and the body below both fit. */
  _exit(out) {
    const o = this.pl.pond.obj, yaw = this.pl.yaw;
    return out.set(o.position.x - Math.sin(yaw) * 0.3 * o.scale.x, o.position.y + WATER_Y * o.scale.y, o.position.z - Math.cos(yaw) * 0.3 * o.scale.z);
  }

  /** Which way it faces: along the pond's long side, the end nearer the dinosaurs (or the other end: `want`). */
  _faceFor(pond, want) {
    const ry = pond.obj.rotation.y, a = ry + Math.PI / 2, b = ry - Math.PI / 2; // (the pond's long side is its local x)
    const cam = this.game.camera.position, toCam = Math.atan2(cam.x - pond.pos.x, cam.z - pond.pos.z), near = this._nearestDino(pond.pos);
    want ??= near ? Math.atan2(near.pos.x - pond.pos.x, near.pos.z - pond.pos.z) : toCam;
    const pick = Math.abs(angTo(a, want)) < Math.abs(angTo(b, want)) ? a : b;
    return pick + clamp(angTo(pick, toCam), -0.45, 0.45); // (turned a little towards the child, still inside the water)
  }

  _surface(peek = false) {
    const pl = this.pl;
    pl.st = 'rise'; pl.t = 0; pl.up = 0; pl.rippled = false; pl.rippled2 = false; pl.look = pl.wantLook = 0; pl.lookT = 0.8; pl.peek = false;
    pl.stay = peek ? rand(5, 8) : rand(...PLESIO.stay);
    this.plesio.visible = true;
  }

  _dive(peek) {
    const pl = this.pl, G = this.game;
    if (pl.st === 'dive' || pl.st === 'wait') return;
    pl.peek = peek; pl.st = 'dive'; pl.t = (1 - pl.up) * (peek ? 0.55 : 0.95); pl.wantLook = 0;
    if (peek) { G.audio.sfx('plop'); G.fx.drops(this.plHead.clone().setY(WATER_Y + 0.1), 10, { speed: 1, up: 1.8, spread: 0.2 }); G.fx.ripple(this._exit(_v), 0xffffff, 1.6); }
  }

  /** Tapped: a splash, down it goes, and up it comes on the other side of the pond. */
  _peekaboo() {
    const pl = this.pl;
    if (pl.st !== 'up' && pl.st !== 'rise') return;
    this._dive(true);
    pl.stay = Math.max(pl.stay, 6); // (never chased away by a tap)
  }

  // ---------------------------------------------------------------- shared
  _nearestDino(p) {
    let best = null, bd = 1e9;
    for (const a of this.game.actors) { if (a.removed || a.asleep) continue; const d = Math.hypot(a.pos.x - p.x, a.pos.z - p.z); if (d < bd) { bd = d; best = a; } }
    return best;
  }

  /** The dinosaurs that are free turn their heads to it. */
  _everybodyLooks(target, time) {
    for (const a of this.game.actors) if (!a.removed && !a.busy && !a.asleep && a.state !== 'walk' && a.distTo?.(target) < 9) { a.lookTarget = target; a.lookTime = time; }
  }

  /** It has landed (come up): the hand shows it once a visit, until he has tapped one (ui/coach.js). */
  _seen(plesio = false) {
    const G = this.game, key = plesio ? 'plesio' : 'ptero';
    if (G.mode !== 'play') return;
    G.coach.offer(key, { key, at: { world: () => ((plesio ? this.pl.st : this.pt.st) === (plesio ? 'up' : 'sit') ? (plesio ? this.plHead : this.head) : null) }, secs: 2.4, prio: 10, ttl: 4, gaps: [0] });
  }
}

/** A point on a quadratic Bézier curve, and its direction. */
function bez(a, c, b, t, out) { const u = 1 - t; return out.set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z); }
function bezD(a, c, b, t, out) { const u = 1 - t; return out.set(2 * u * (c.x - a.x) + 2 * t * (b.x - c.x), 2 * u * (c.y - a.y) + 2 * t * (b.y - c.y), 2 * u * (c.z - a.z) + 2 * t * (b.z - c.z)); }

const _v = new V3(), _w = new V3(), _u = new V3();
/** On a phone held sideways the park is drawn small: the Pteranodon is a size bigger there (≈ 40 px was too small to read). */
const ptSize = () => PT_SIZE * (Math.min(window.innerWidth, window.innerHeight) < 500 ? 1.3 : 1);
