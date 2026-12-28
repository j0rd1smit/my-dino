// Two toys of the longer ladder (December 2026): the lawn sprinkler and the hula hoop. Both count for the toy cap (three
// toys in the park, world/items.js), go home when nobody has touched them for a while, and are tidied away at night.
//
// The sprinkler stands in the park (carried like the drum). Every tap: it sprays round for six seconds with a hiss, and
// the free dinosaurs near it run through the water, hop and giggle (and shake themselves dry). It needs nobody: the spray
// is the answer. What he did pays like the drum: each runner `reward('play', 1, 36)` (one star per 30 s for the whole
// park); a wish for it is paid when the wisher runs through.
//
// The hula hoop lies on the grass (tidied away like the kite). A tap: the nearest free dinosaur steps into it and spins
// it round its middle with a wiggle (a long-neck round its neck), giggling, and it drops round its feet. With nobody free
// it spins on the grass by itself like a coin and falls flat. Pays once for what he did, like the kite.
//
// The Items methods are here (GIFT_TOYS, mixed into Items.prototype by items.js); actor.js calls sprinklerStep and
// hoopStep in the states 'sprinkle', 'tohoop' and 'hoop'.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (u) => u * u * (3 - 2 * u);
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
const geos = new Map();
const cached = (name, fn) => { if (!geos.has(name)) { const b = new GeoBuf(); fn(b); geos.set(name, b.build()); } return geos.get(name); }; // (shared: a toy going home is a cheap copy, never disposed)
const _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), _Y = new V3(0, 1, 0);

// ------------------------------------------------------------------ the sprinkler
/** How far its water reaches (m): a dinosaur in here is in the spray. How long one tap sprays (s). */
export const SPRAY_R = 1.5, SPRAY_T = 6;
const SK = 1.4; // (the sprinkler's size in the park: it has to read from across the room)
const S_COL = { base: 0x2fae5a, baseD: 0x23864a, hub: 0xffd23f, arm: 0x2f8fe8, tip: 0xff5a4e, hose: 0x3fb86a };

const I4 = new THREE.Matrix4();
const at = (T, m) => T.clone().multiply(m); // (a part's matrix inside a picture that is moved as a whole: the pocket's)
function sprinklerBase(b, T = I4) { // a round green foot, a yellow hub, a bit of hose
  const base = col(S_COL.base), baseD = col(S_COL.baseD), hub = col(S_COL.hub), hose = col(S_COL.hose);
  b.add(new THREE.CylinderGeometry(0.2, 0.26, 0.07, 18), at(T, M4([0, 0.035, 0], [1, 1, 1])), (v) => (v.y > 0 ? base : baseD));
  b.add(new THREE.CylinderGeometry(0.055, 0.075, 0.2, 12), at(T, M4([0, 0.17, 0], [1, 1, 1])), () => hub);
  b.add(new THREE.TorusGeometry(0.12, 0.035, 8, 14, Math.PI * 1.2), at(T, M4([-0.28, 0.035, 0.05], [1, 1, 1], [Math.PI / 2, 0, 0.4])), () => hose);
}
function sprinklerArm(b, T = I4) { // the arm that spins: blue, a red nozzle bent up at each end
  const arm = col(S_COL.arm), tip = col(S_COL.tip), hub = col(S_COL.hub);
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 10), at(T, M4([0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2])), () => arm);
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.04, 0.03, 0.12, 10), at(T, M4([s * 0.28, 0.04, 0], [1, 1, 1], [0, 0, -s * 0.5])), () => tip);
  b.add(new THREE.SphereGeometry(0.06, 12, 8), at(T, M4([0, 0.02, 0], [1, 1, 1])), () => hub);
}
/** The toy pocket's picture (items.js BUILDERS). */
export function sprinklerThumb(b) { const T = M4([0, 0, 0], [1.6, 1.6, 1.6]); sprinklerBase(b, T); sprinklerArm(b, at(T, M4([0, 0.28, 0], [1, 1, 1], [0, 0.6, 0]))); } // (bigger: the pocket shows every toy at about one size)

class Sprinkler {
  constructor(items, pos) {
    this.items = items; this.type = 'sprinkler';
    this.pos = pos.clone(); this.pos.y = 0;
    this.radius = 0.28 * SK;
    this.mesh = new THREE.Group();
    const base = new THREE.Mesh(cached('sprinklerBase', sprinklerBase), mat); base.castShadow = true; this.mesh.add(base);
    this.arm = new THREE.Mesh(cached('sprinklerArm', sprinklerArm), mat); this.arm.castShadow = true; this.arm.position.y = 0.28; this.mesh.add(this.arm);
    this.y = 3; this.vy = 0; this.landed = false;
    this.idle = 0; this.hit = 0; this.sprayT = 0; this.dropT = 0; this.ringT = 0; this.gone = false; this.pop = 0.01;
    this.runners = []; this.byChild = false; this.byAt = -1e9; this.fan = null; this.sprays = 0;
    items.game.scene.add(this.mesh);
  }

  /** The two nozzles' world positions and the way each sprays (round, out and up). */
  _nozzles() {
    const a = this.arm.rotation.y, out = [];
    for (const s of [-1, 1]) {
      const c = Math.cos(a) * s, d = -Math.sin(a) * s; // (the arm's own x, turned)
      out.push({ p: new V3(this.pos.x + c * 0.3 * SK, this.y + 0.34 * SK, this.pos.z + d * 0.3 * SK), dir: new V3(c * 0.6 + d * 0.8, 0, d * 0.6 - c * 0.8) });
    }
    return out;
  }

  update(dt) {
    const G = this.items.game;
    if (!this.landed) {
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.landed = true; G.fx.puff(this.pos.clone().setY(0.12), 4);
        if (this.quiet) { this.quiet = false; this.hit = 0.6; G.audio.sfx('bounce', { gain: 0.6 }); } else this.items.spray(this); // (put down by him somewhere else: a bump, no spray, nothing paid)
      }
    }
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    this.hit *= Math.exp(-dt * 8);
    this.runners = this.runners.filter((a) => !a.removed && a.toy === this && a.state === 'sprinkle');
    const on = this.sprayT > 0 && this.landed && G.mode === 'play' && !G.night;
    if (on) {
      this.sprayT -= dt;
      this.arm.rotation.y += dt * 7;
      if ((this.dropT -= dt) < 0) { // the water: two arcs from the nozzles, round and round
        this.dropT = 0.04;
        for (const n of this._nozzles()) G.fx.burst('crumb', n.p, 3, { dir: n.dir, cone: 0.25, speed: 2.6, up: 2.4, gravity: -9, life: 0.75, size: 0.14, spread: 0.06, color: 0xa8e2ff });
      }
      if ((this.ringT -= dt) < 0) { this.ringT = 0.9; G.fx.ripple(this.pos, 0x9fdcff, SPRAY_R * 1.9); }
      this.idle = 0;
    } else {
      if (this.sprayT > 0 && (G.night || G.mode !== 'play')) this.sprayT = 0;
      this.arm.rotation.y += dt * 0.3; // (a lazy turn now and then)
      this.idle = this.runners.length ? 0 : this.idle + dt;
    }
    const s = this.pop * SK, h = this.hit;
    this.mesh.position.set(this.pos.x, this.y + 0.05 * h, this.pos.z);
    this.mesh.scale.set(s * (1 + 0.12 * h), s * (1 - 0.18 * h), s * (1 + 0.12 * h));
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

// ------------------------------------------------------------------ the hula hoop
/** The hoop's radius and its tube's (m) as it lies on the grass; worn, it is sized to whoever spins it. */
export const HOOP_R = 0.5, HOOP_TUBE = 0.035;
const HOOP_COLS = [0xff4f8a, 0xffd23f, 0x3fb8ff, 0x7ad64a];
function hoopRing(b, T = I4, tube = HOOP_TUBE) { // a striped hoop, flat in the x/z plane
  const g = new THREE.TorusGeometry(HOOP_R, tube, 8, 48).rotateX(Math.PI / 2), C = HOOP_COLS.map(col);
  b.add(g, T, (v) => C[Math.floor(((Math.atan2(v.z, v.x) / (Math.PI * 2)) * 12 + 12)) % 4]);
  g.dispose();
}
/** The toy pocket's picture (items.js BUILDERS): the hoop standing up a little, so it reads as a ring. */
export function hoopThumb(b) { hoopRing(b, M4([0, HOOP_R * 0.9, 0], [1, 1, 1], [1.1, 0, 0]), HOOP_TUBE * 1.8); } // (a thicker tube: it reads at the pocket's size)

/**
 * Its phases: 'drop' (falling in), 'lie' (on the grass), 'solo' (spinning by itself like a coin), 'worn' (round a dinosaur:
 * hoopStep places it every frame), 'fall' (dropping round the dinosaur's feet). `pose` is where it is drawn.
 */
class Hoop {
  constructor(items, pos) {
    this.items = items; this.type = 'hulahoop';
    this.pos = pos.clone(); this.pos.y = 0;
    this.radius = HOOP_R;
    this.mesh = new THREE.Mesh(cached('hoop', hoopRing), mat); this.mesh.castShadow = true;
    this.phase = 'drop'; this.t = 0; this.y = 2.6; this.vy = 0; this.landed = false;
    this.idle = 0; this.wob = 0; this.gone = false; this.pop = 1;
    this.user = null; this.claimedBy = null; this.spinning = false; this.wantPlay = false;
    this.byChild = false; this.byAt = -1e9; this.paidAt = -1e9; this.fan = null; this.spins = 0;
    this.pose = { p: new V3(), q: new THREE.Quaternion(), k: 1 };
    this.from = { p: new V3(), q: new THREE.Quaternion(), k: 1 };
    items.game.scene.add(this.mesh);
  }

  /** Down onto the grass at p (from a height: put down by him, or brought). */
  drop(p, from = 2.6) { this.pos.copy(p).setY(0); this.phase = 'drop'; this.y = from; this.vy = 0; this.landed = false; this.user = null; this.spinning = false; this.mesh.scale.setScalar(1); }

  /** It falls flat round p (the end of a spin), from where it is drawn now. */
  fallAt(p) {
    this.from.p.copy(this.pose.p); this.from.q.copy(this.pose.q); this.from.k = this.pose.k;
    this.pos.set(p.x, 0, p.z);
    this.items.game.world.clamp(this.pos, HOOP_R + 0.2);
    this.phase = 'fall'; this.t = 0; this.user = null; this.spinning = false;
  }

  update(dt) {
    const G = this.items.game, P = this.pose;
    this.t += dt;
    this.wob *= Math.exp(-dt * 5);
    if (this.claimedBy && (this.claimedBy.removed || this.claimedBy.toy !== this || this.claimedBy.state !== 'tohoop')) this.claimedBy = null;
    if (this.phase === 'drop') {
      this.vy -= 14 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.landed = true; this.phase = 'lie'; this.t = 0;
        G.audio.sfx('bounce', { gain: 0.6 }); G.fx.puff(_v.copy(this.pos).setY(0.05), 3, 0xffffff, 0.4);
        if (this.wantPlay) { this.wantPlay = false; this.items._hoopCall(this, this.fan); }
      }
      P.p.set(this.pos.x, this.y + HOOP_TUBE, this.pos.z); P.q.setFromAxisAngle(_v.set(1, 0, 0), Math.sin(this.y * 2) * 0.3); P.k = 1;
    } else if (this.phase === 'lie') {
      P.p.set(this.pos.x, HOOP_TUBE + 0.06 * this.wob * Math.abs(Math.sin(this.t * 20)), this.pos.z); P.q.setFromAxisAngle(_v.set(1, 0, 0), 0.08 * this.wob * Math.sin(this.t * 17)); P.k = 1;
      this.idle = this.claimedBy ? 0 : this.idle + dt;
    } else if (this.phase === 'solo') { // up on its edge, spinning like a coin, slower and lower until it falls flat
      const T = 2.6, u = Math.min(1, this.t / T), tilt = 0.08 + 1.49 * u * u * u; // (tilt: the ring's normal from level, π/2 = flat)
      this.spin = (this.spin ?? 0) + dt * (13 - 7 * u);
      const n = _v.set(Math.cos(tilt) * Math.cos(this.spin), Math.sin(tilt), Math.cos(tilt) * Math.sin(this.spin));
      P.q.setFromUnitVectors(_Y, n);
      P.p.set(this.pos.x, HOOP_R * Math.cos(tilt) + HOOP_TUBE, this.pos.z); P.k = 1;
      if (Math.floor(this.t / 0.45) > (this.whirr ?? -1)) { this.whirr = Math.floor(this.t / 0.45); G.audio.sfx('whoosh', { gain: 0.25 }); }
      this.idle = 0;
      if (u >= 1) { this.phase = 'lie'; this.t = 0; this.spinning = false; this.wob = 1; G.audio.sfx('bounce'); G.audio.sfx('bounce', { delay: 0.12, gain: 0.5 }); G.fx.stars(_v.copy(this.pos).setY(0.3), 2); }
    } else if (this.phase === 'worn') {
      const u = this.user;
      if (!u || u.removed || u.toy !== this || u.state !== 'hoop') this.fallAt(u && !u.removed ? u.pos : this.pos); // (stroked, called, the night …: it drops)
      this.idle = 0;
    } else if (this.phase === 'fall') {
      const u = Math.min(1, this.t / 0.4), e = ease(u);
      P.p.lerpVectors(this.from.p, _w.set(this.pos.x, HOOP_TUBE, this.pos.z), e); P.p.y += Math.sin(u * Math.PI) * 0.08;
      P.q.slerpQuaternions(this.from.q, _q.identity(), e); P.k = this.from.k + (1 - this.from.k) * e;
      if (u >= 1) { this.phase = 'lie'; this.t = 0; this.wob = 0.6; G.audio.sfx('bounce', { gain: 0.7 }); }
    }
    this.mesh.position.copy(P.p); this.mesh.quaternion.copy(P.q); this.mesh.scale.setScalar(P.k);
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

/** A long neck: its middle stands well above the hips (the Brachiosaurus): the hoop goes round the neck, not the middle. */
function longNeck(built) {
  const A = built.anchors, n = A.neckAt(0.5), hip = A.body.at(A.body.sHip, 0).p.y;
  return built.bones[n.bone].pos.y + n.pos.y > hip * 1.5;
}

/**
 * Where a dinosaur wears the hoop, in the bone's space: { bone, rel, tan, r (its half thickness there), neck, upright }.
 * Cached per model. `upright`: the body rises steeply there (the Therizinosaurus, #167): the hoop goes round level, as
 * round a child's middle, not tipped with the body.
 */
const UPRIGHT = 0.45; // (the body's way along, up more than this: about 27°)
function hoopSpot(model) {
  if (model._hoopSpot) return model._hoopSpot;
  const built = model.built, A = built.anchors;
  let out;
  if (longNeck(built)) {
    const n = A.neckAt(0.4);
    out = { bone: n.bone, rel: n.pos.clone(), tan: n.tan.clone().normalize(), r: Math.max(n.w, (n.ht + n.hb) / 2), neck: true };
  } else { // round its middle, a little in front of the hips (where the hind legs leave room)
    const s = A.body.sHip + (A.body.sChest - A.body.sHip) * 0.3, S = A.body.at(s, 0);
    const c = new V3(0, S.r.y, S.r.z); // (the body's middle there)
    const [bone] = S.w.reduce((a, b) => (b[1] > a[1] ? b : a));
    const tan = S.tan.clone().normalize();
    out = { bone, rel: c.sub(built.bones[bone].pos), tan, r: Math.max(S.r.w, (S.r.ht + S.r.hb) / 2), neck: false, upright: tan.y > UPRIGHT };
  }
  return (model._hoopSpot = out);
}

// ------------------------------------------------------------------ Items methods (mixed in by items.js)
export const GIFT_TOYS = {
  // ---- the sprinkler
  /** The sprinkler out of the toy box: it drops in (at pos, beside the one that wished for it, or a free spot) and sprays. Already out: it moves. */
  spawnSprinkler(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.4, B.rx * 0.4), 0, rand(-B.rz * 0.3, B.rz * 0.25));
    this.clearSpot(p, 0.4, 0.9, 'sprinkler', true);
    let s = this.sprinklers.find((x) => !x.gone && !x.held);
    if (s) { s.pos.copy(p); s.y = 2.5; s.vy = 0; s.landed = false; s.sprayT = 0; } else { s = new Sprinkler(this, p); this.sprinklers.push(s); }
    s.fan = fan;
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = s.pos; a.lookTime = 3; }
    this._out(s);
    return s;
  },

  /** A tap on the sprinkler: a bump, and it sprays (again: six more seconds). Never nothing. */
  tapSprinkler(s) {
    if (!s || s.gone) return false;
    s.hit = 1; s.idle = 0;
    this.game.audio.sfx('pop', { gain: 0.4 });
    if (s.landed) this.spray(s);
    return true;
  },

  /** It sprays round for SPRAY_T seconds (hiss and water), and the free dinosaurs near it come running through. */
  spray(s) {
    const G = this.game;
    if (!s || s.gone || !s.landed || G.night) return false;
    const fresh = s.sprayT <= 0.5;
    s.sprayT = SPRAY_T; s.idle = 0; s.sprays++;
    G.audio.sfx('whoosh');
    if (fresh || G.time - (s.hissAt ?? -1e9) > SPRAY_T - 0.5) { s.hissAt = G.time; G.audio.sfx('spray', { dur: SPRAY_T }); }
    if (G.time - (s.paidAt ?? -1e9) > 30) { s.byChild = true; s.byAt = G.time; }
    this._sprinkleCall(s);
    return true;
  },

  /** Up to three free dinosaurs near it (the one that wished for it first) run through the water. Returns them. */
  _sprinkleCall(s) {
    const G = this.game;
    if (G.mode !== 'play' || G.night) return [];
    const wish = (a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === 'sprinkler'; };
    const free = G.actors.filter((a) => this._kiteFree(a) && !s.runners.includes(a) && (a.distTo(s.pos) < 6.5 || a === s.fan || wish(a)))
      .sort((a, b) => (b === s.fan || wish(b) ? 1 : 0) - (a === s.fan || wish(a) ? 1 : 0) || a.distTo(s.pos) - b.distTo(s.pos));
    const went = [];
    for (const a of free.slice(0, Math.max(0, 3 - s.runners.length))) {
      const dir = _v.set(s.pos.x - a.pos.x, 0, s.pos.z - a.pos.z);
      if (dir.lengthSq() < 0.04) dir.set(rand(-1, 1), 0, rand(-1, 1));
      dir.normalize();
      const side = (went.length % 2 ? -1 : 1) * (0.45 + a.radius * 0.5 + 0.3 * Math.floor(went.length / 2)); // (beside the sprinkler, never over it)
      const lat = _w.set(-dir.z * side, 0, dir.x * side);
      const end = G.world.clamp(s.pos.clone().addScaledVector(dir, SPRAY_R + 0.6 + a.radius).add(lat), a.radius * 0.6 + 0.2);
      const entry = G.world.clamp(s.pos.clone().addScaledVector(dir, -(SPRAY_R + 0.2)).add(lat), a.radius * 0.6 + 0.2);
      a.stop(); a.toy = s; a.spr = { wet: false, giggle: 0 };
      if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
      a.say('happy');
      const through = () => { if (a.toy === s && a.spr) a.goTo(end, { run: true, arrive: 0.35, state: 'sprinkle', then: () => this._sprinkleDone(s, a) }); };
      if (a.distTo(s.pos) < SPRAY_R + 0.4) through(); // (in the water already: straight through)
      else a.goTo(entry, { run: true, arrive: 0.5, state: 'sprinkle', then: through }); // (to the near edge first, beside the sprinkler, then through: never over it)
      s.runners.push(a); went.push(a);
    }
    if (s.fan && went.includes(s.fan)) s.fan = null;
    this.sprinkleRuns = (this.sprinkleRuns ?? 0) + went.length; // (tests)
    return went;
  },

  /** Called by Actor._behave in the state 'sprinkle': running through; in the water it hops with every step and giggles. */
  sprinklerStep(a, dt, P) {
    const G = this.game, s = a.toy, R = a.spr;
    if (!s || s.gone || s.type !== 'sprinkler' || s.held || !R || G.night || a.stateT > 10) { if (a.toy === s) a.toy = null; a.spr = null; a.stop(); a.setState('idle'); a.idleFor = 0.6; return; }
    P.tailWag = 1;
    const d = Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z);
    if (s.sprayT > 0 && d < SPRAY_R + a.radius * 0.5) {
      a.hopY = Math.abs(Math.sin(a.stateT * 9)) * a.hopHeight * 0.45;
      P.armWave = 1; P.jaw = 0.45; P.lidL = 0.55; P.tailLift = 0.7;
      if ((R.giggle -= dt) < 0) { R.giggle = 0.8; a.say('giggle'); }
      if (!R.wet) {
        R.wet = true;
        G.fx.drops(_v.set(a.pos.x, a.model.dims.height * a.model.scale * 0.8, a.pos.z), 6, { speed: 0.9, up: 1.2, spread: 0.3 });
        a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.2);
        if (!G.wishes.did(a, 'play', 'sprinkler') && s.byChild && G.time - s.byAt < 30) a.reward('play', 1, 36); // (he set it off: it pays; the free-play clock keeps it to one star per 30 s)
        else s.paidAt = G.time;
        this.sprinkled = (this.sprinkled ?? 0) + 1; // (tests)
      }
    }
  },

  /** Through and out: it shakes itself dry, hops and cheers. */
  _sprinkleDone(s, a) {
    const G = this.game, wet = a.spr?.wet;
    if (a.toy === s) a.toy = null;
    a.spr = null;
    a.stop(); a.setState('idle'); a.idleFor = 2.2; a.faceCamera();
    if (wet) { a.play('shiver', true); a.play('cheer'); G.fx.drops(_v.set(a.pos.x, a.model.dims.height * a.model.scale * 0.6, a.pos.z), 8, { speed: 1.1, up: 1, spread: 0.4 }); }
    else a.play('hop', true);
  },

  // ---- the hula hoop
  /** The hoop out of the toy box: it drops onto the grass (beside the one that wished for it) and somebody comes to spin it. */
  spawnHoop(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.35, B.rx * 0.35), 0, rand(-B.rz * 0.1, B.rz * 0.35));
    this.clearSpot(p, HOOP_R + 0.1, 1.0, 'hulahoop', true);
    let h = this.hoops.find((x) => !x.gone && !x.held);
    if (h && (h.phase === 'worn' || h.phase === 'solo')) { this.tapHoop(h); return h; }
    if (h) h.drop(p); else { h = new Hoop(this, p); this.hoops.push(h); }
    if (h.claimedBy) { const c = h.claimedBy; h.claimedBy = null; if (c.toy === h) { c.toy = null; c.stop(); c.setState('idle'); c.idleFor = 0.5; } }
    h.fan = fan; h.wantPlay = true;
    h.byChild = G.time - h.paidAt > 30 && !this._wished(fan, 'hulahoop'); h.byAt = G.time;
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = h.pos; a.lookTime = 2.5; }
    this._out(h);
    return h;
  },

  /**
   * A tap on the hoop. Lying: somebody comes and spins it (paid: he did that), or with nobody free it spins by itself.
   * Somebody spins it already: a faster spin and a giggle. Falling in, or on its way: it wobbles. Never nothing.
   */
  tapHoop(h) {
    const G = this.game;
    if (!h || h.gone) return false;
    h.idle = 0; h.wob = 1;
    G.audio.sfx('boing', { gain: 0.45 });
    if (G.time - h.paidAt > 30) { h.byChild = true; h.byAt = G.time; }
    if (h.phase === 'worn' && h.user) { h.user.hoopFast = 1.2; h.user.say('giggle'); G.fx.stars(h.pose.p, 2); return true; }
    if (h.phase === 'drop' || h.phase === 'fall') { h.wantPlay = h.phase === 'drop'; return true; }
    if (h.phase !== 'lie' || h.claimedBy) return true;
    this._hoopCall(h, h.fan);
    return true;
  },

  /** Somebody comes to spin the hoop (the one that wished for it first, else the nearest free one); nobody: it spins by itself. */
  _hoopCall(h, fan = null) {
    const G = this.game;
    if (!h || h.gone || h.phase !== 'lie' || h.claimedBy || G.mode !== 'play' || G.night) return null;
    const free = G.actors.filter((a) => this._kiteFree(a));
    const wish = free.find((a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === 'hulahoop'; });
    const a = fan && free.includes(fan) ? fan : wish ?? free.reduce((m, o) => (!m || o.distTo(h.pos) < m.distTo(h.pos) ? o : m), null);
    h.fan = null;
    if (!a) { h.phase = 'solo'; h.t = 0; h.spinning = true; h.spins++; h.whirr = -1; this.hoopSolos = (this.hoopSolos ?? 0) + 1; return null; }
    this._hoopSend(h, a);
    return a;
  },

  _hoopSend(h, a) {
    h.claimedBy = a; a.stop(); a.toy = h;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    a.lookTarget = h.pos; a.lookTime = 3;
    a.say('chirp');
    a.goTo(h.pos.clone(), { run: true, arrive: 0.25, state: 'tohoop', then: () => this._hoopUp(h, a) });
  },

  /** It stands in the hoop: up it comes, and round it goes (Items.hoopStep). What he did pays once, like the kite. */
  _hoopUp(h, a) {
    const G = this.game;
    if (h.gone || h.claimedBy !== a || h.phase !== 'lie' || a.toy !== h) { if (a.toy === h) a.toy = null; a.setState('idle'); a.idleFor = 0.5; return; }
    h.claimedBy = null; h.user = a; h.phase = 'worn'; h.spinning = true; h.spins++;
    h.from.p.copy(h.pose.p); h.from.q.copy(h.pose.q); h.from.k = h.pose.k;
    a.setState('hoop'); a.faceCamera(); a.hoopFast = 0; a.hoopGig = 0.4;
    a.say('happy');
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.25);
    if (G.wishes.did(a, 'play', 'hulahoop')) { h.byChild = false; h.paidAt = G.time; }
    else if (h.byChild) { h.byChild = false; if (G.time - h.byAt < 30) { a.reward('play', 1, 36); h.paidAt = G.time; } } // (he brought it or tapped it; one that takes it by itself is watched: no pay)
    this.hoopSpins = (this.hoopSpins ?? 0) + 1; // (tests)
  },

  /** Called by Actor._behave in the states 'tohoop' (on its way into it) and 'hoop' (spinning it). */
  hoopStep(a, dt, P) {
    const G = this.game, h = a.toy;
    P.tailWag = 1;
    if (a.state === 'tohoop') {
      if (!h || h.gone || h.type !== 'hulahoop' || h.claimedBy !== a || a.stateT > 12) { if (h?.claimedBy === a) h.claimedBy = null; a.toy = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; }
      return;
    }
    if (!h || h.gone || h.type !== 'hulahoop' || h.user !== a) { a.toy = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
    const t = a.stateT, S = hoopSpot(a.model), bone = a.model.bones[S.bone];
    a.target = null;
    a.model.group.updateMatrixWorld(true);
    const C = bone.localToWorld(_v.copy(S.rel)), T = bone.localToWorld(_w.copy(S.rel).add(S.tan)).sub(C).normalize();
    // (upright: level round it; cut level, a body leaning back is longer front to back, so the hoop is that much wider)
    const lean = S.upright ? Math.max(UPRIGHT, T.y) : 1;
    if (S.upright) T.copy(_Y);
    const rb = (S.r * a.model.scale) / lean, R = rb * 1.6 + 0.05, k = R / HOOP_R;
    a.hoopFast = Math.max(0, (a.hoopFast ?? 0) - dt);
    a.hoopTh = (a.hoopTh ?? 0) + dt * (9 + 6 * Math.min(1, a.hoopFast));
    const e1 = new V3().crossVectors(T, Math.abs(T.y) > 0.9 ? new V3(1, 0, 0) : _Y).normalize(), e2 = new V3().crossVectors(e1, T);
    const off = e1.clone().multiplyScalar(Math.cos(a.hoopTh)).addScaledVector(e2, Math.sin(a.hoopTh));
    const p = C.clone().addScaledVector(off, (R - rb) * 0.85), n = T.clone().addScaledVector(off, 0.18).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_Y, n);
    const up = ease(clamp(t / 0.4, 0, 1)); // (up it comes from round its feet)
    h.pose.p.lerpVectors(h.from.p, p, up); h.pose.q.slerpQuaternions(h.from.q, q, up); h.pose.k = h.from.k + (k - h.from.k) * up;
    h.pos.set(a.pos.x, 0, a.pos.z);
    // the dinosaur: hips wiggling with the hoop, a happy squint, giggles
    P.wiggle = 1; P.bodyRoll = 0.1 * Math.sin(a.hoopTh); P.jaw = 0.3; P.lidL = 0.5; P.tailLift = 0.5;
    if (S.neck) P.headTilt = 0.2 * Math.sin(a.hoopTh);
    if ((a.hoopGig -= dt) < 0) { a.hoopGig = 1.1; a.say(Math.random() < 0.7 ? 'giggle' : 'happy'); }
    if (Math.floor(a.hoopTh / (Math.PI * 2)) > (a.hoopRev ?? -1)) { a.hoopRev = Math.floor(a.hoopTh / (Math.PI * 2)); G.audio.sfx('whoosh', { gain: 0.22 }); }
    if (t > 4.2) { // it drops round its feet: a hop out and a cheer
      h.fallAt(a.pos);
      a.toy = null; a.hoopRev = -1; a.hoopTh = 0;
      a.stop(); a.setState('idle'); a.idleFor = 2.2; a.faceCamera();
      a.play('hop', true); a.play('cheer');
      G.fx.stars(a.bubbleAnchor(), 3);
    }
  },

  /** Now and then a dinosaur with nothing to do takes the hoop for a spin by itself (Actor.think). It pays nothing. */
  goHoop(a) {
    const h = this.hoops[0], G = this.game;
    if (!h || h.gone || h.held || h.phase !== 'lie' || h.claimedBy || G.mode !== 'play' || G.night || G.wishes.of(a) || !this._kiteFree(a) || (this.hoopT ?? 0) > G.time || Math.random() > 0.3) return false;
    this.hoopT = G.time + rand(45, 90);
    h.byChild = false;
    this._hoopSend(h, a);
    return true;
  },
};
