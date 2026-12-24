// Care: the not-so-sunny side of dinosaur life, kept small and kind.
//
//  - a SQUABBLE: two dinosaurs get cross with each other (little storm clouds,
//    stamping, a gentle head bump), sulk back to back … and always make up
//    again. A child who touches one of them makes peace at once. Often it is
//    ABOUT something: a snack drops between two that eat the same thing, and
//    both want it. Then there is a cleverer way out than a touch, the one he
//    knows from home: give the other one a snack too (a star; both eat).
//  - a small OUCH: now and then the bump leaves a sore spot ('bump'), or
//    somebody catches the sniffles ('cold'). The dinosaur asks for help with a
//    picture bubble; in a close-up visit the child sticks a plaster on, or
//    gives a spoon of syrup. Left alone it gets better by itself.
//
// Rules (see notes/design.md): never more than one ouch in the park, nothing
// gets worse, nobody is afraid, and every scene ends with friends.
import * as THREE from '../three.js';
import { makeItemMesh } from '../world/items.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);

/** What each ouch needs. */
export const CARE = { bump: { item: 'plaster' }, cold: { item: 'medicine' } };
export const CARE_ITEMS = ['plaster', 'medicine'];
/** Seconds a plaster stays on after the child stuck it there. */
export const PLASTER_TIME = 150;

const bumpGeo = new THREE.SphereGeometry(1, 14, 10);
const bumpMat = new THREE.MeshStandardMaterial({ color: 0xff6b81, roughness: 0.5, emissive: 0xff3355, emissiveIntensity: 0.25 });

/** Show the sore spot or the plaster on a model's snout (or nothing), from its save record. */
export function applyCare(model, data) {
  if (model.careObj) { model.careObj.parent?.remove(model.careObj); model.careObj = null; }
  const A = model.built.anchors.sore;
  if (!A) return;
  let o = null;
  if (data.ouch === 'bump') {
    o = new THREE.Mesh(bumpGeo, bumpMat);
    o.scale.set(0.3, 0.2, 0.3);
    o.userData.pulse = true;
  } else if ((data.plaster ?? 0) > 0) {
    o = makeItemMesh('plaster');
    o.castShadow = false;
  }
  if (!o) return;
  const g = new THREE.Group();
  g.add(o);
  const right = new V3().crossVectors(A.up, A.fwd).normalize();
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, A.up, A.fwd));
  g.position.copy(A.pos);
  g.scale.setScalar(A.size * 1.15);
  g.userData.base = A.size * 1.15;
  g.userData.pulse = !!o.userData.pulse;
  model.bones[A.bone].add(g);
  model.careObj = g;
}

/** World position of the sore spot on the snout. */
export function sorePos(model, out = new V3()) {
  const A = model.built.anchors.sore;
  if (!A) return model.boneWorld('head', out);
  return model.bones[A.bone].localToWorld(out.copy(A.pos));
}

/** World orientation of the sore spot (local +Y = out of the skin). */
export function soreQuat(model, out = new THREE.Quaternion()) {
  const A = model.built.anchors.sore;
  if (!A) return model.B.head.getWorldQuaternion(out);
  const right = _v.crossVectors(A.up, A.fwd).normalize();
  model.bones[A.bone].getWorldQuaternion(out);
  return out.multiply(_q.setFromRotationMatrix(_m.makeBasis(right, A.up, A.fwd)));
}

/**
 * One squabble between two dinosaurs, from the first cross look to friends again.
 * The game keeps at most one going and calls update() every frame.
 */
export class Squabble {
  constructor(game, a, b, { ouch = false, about = null } = {}) {
    this.game = game; this.a = a; this.b = b;
    this.about = about; // a food type: what they squabble about (it drops between them when they meet)
    this.food = null; this.shared = null;
    this.phase = 'meet'; this.t = 0; this.step = 0; this.done = false;
    this.helper = null; // the dinosaur the child touched to make peace
    for (const x of [a, b]) {
      x.stop();
      if (x.emote) { x.emote.end?.(x); x.emote = null; }
      x.emoteQueue.length = 0;
      x.script = this;
      x.setState('tiff');
    }
    // heads that can meet bump; a giant and a baby only stamp and snort at each other
    const headY = (x) => x.model.built.bones[x.model.built.B.head].pos.y * x.model.scale; // standing, whatever it does right now
    const ha = headY(a), hb = headY(b);
    this.bonk = Math.max(ha, hb) / Math.max(0.05, Math.min(ha, hb)) < 2.5;
    this.ouch = ouch && this.bonk && Math.max(a.radius, b.radius) / Math.min(a.radius, b.radius) < 1.7;
    // a walks up to b, nose to nose
    const dir = new V3(a.pos.x - b.pos.x, 0, a.pos.z - b.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
    dir.normalize();
    this.dist = Math.max(a.reach + b.reach + 0.15, a.sepR + a.sepOff + b.sepR + b.sepOff + 0.05);
    a.goTo(b.pos.clone().addScaledVector(dir, this.dist), { state: 'tiff', arrive: 0.25, then: () => this._begin() });
    a.lookTarget = b.pos; a.lookTime = 30;
    b.facePoint(a.pos); b.lookTarget = a.pos; b.lookTime = 30;
  }

  _other(x) { return x === this.a ? this.b : this.a; }
  _mid(out = new V3()) { return this.a.mouthPos(out).lerp(this.b.mouthPos(_w), 0.5); }
  _go(phase) { this.phase = phase; this.t = 0; this.step = 0; }

  _begin() {
    const { a, b } = this;
    a.facePoint(b.pos); b.facePoint(a.pos);
    // how far each leans in so the heads really meet
    const gap = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) - a.model.dims.front * a.model.scale - b.model.dims.front * b.model.scale;
    for (const x of [a, b]) x.lungeDist = Math.min(x.reach * 0.7, Math.max(0.05, gap * 0.5 + 0.04));
    if (this.about) { // plop: one snack, right between them – and both want it
      const G = this.game;
      // on the ground between them, on the child's side of their heads, so it can be seen
      const p = this._mid(); p.y = 0;
      const cam = G.camera.position, to = new V3(cam.x - p.x, 0, cam.z - p.z);
      if (to.lengthSq() > 0.01) p.addScaledVector(to.normalize(), 0.45 + 0.25 * Math.min(a.model.scale, b.model.scale));
      G.world.clamp(p, 0.5); // (nudged toward the camera it could land outside the park, where nobody can reach it)
      this.spawning = true; this.food = G.items.spawnFood(this.about, p); this.spawning = false;
      this.food.waitT = 1e9; this.food.contested = this;
      for (const x of [a, b]) { x.data.needs.food = Math.min(x.data.needs.food, 0.3); x.lookTarget = this.food.pos; x.lookTime = 30; }
    }
    // the others look up ("what is going on there?"), and whoever stands in the middle of it steps aside
    const mid = new V3().addVectors(a.pos, b.pos).multiplyScalar(0.5);
    for (const o of this.game.actors) {
      if (o === a || o === b || o.busy || o.asleep || o.removed) continue;
      o.lookTarget = mid; o.lookTime = 6;
      if (o.distTo(mid) < this.dist * 0.5 + o.sepR + o.sepOff + 0.6) o.goTo(o._freeSpot(), { run: true, then: () => { o.facePoint(mid); o.setState('idle'); o.idleFor = rand(2, 4); } });
    }
    this._go('grumble');
  }

  /**
   * A new food came into the park while they squabble about one: the clever way out. Whoever it
   * was given to (or whoever is nearer and likes it) takes the new one, the other keeps the first,
   * and they make up at once. Returns true when it settled the squabble.
   */
  offered(f) {
    if (this.spawning || !this.food || this.done || this.shared || !['grumble', 'bonk', 'sulk'].includes(this.phase)) return false;
    const { a, b } = this;
    if (f.forActor && f.forActor !== a && f.forActor !== b) return false; // given to someone else: theirs
    let to = f.forActor === a || f.forActor === b ? f.forActor : null;
    if (!to) {
      const fans = [a, b].filter((x) => f.likedBy(x)).sort((x, y) => x.distTo(f.pos) - y.distTo(f.pos));
      to = fans[0] ?? null;
    }
    if (!to || !f.likedBy(to)) return false;
    this.shared = { [to === a ? 'b' : 'a']: true, to, f };
    f.forActor = to; f.waitT = 0;
    const G = this.game;
    G.fx.hearts(to.bubbleAnchor(), 2);
    G.audio.sfx('heart');
    this.helper = to; this.clever = true;
    this._makeup();
    this.step = 2; this.t = 1.6; // (no long sorry: there is enough for both)
    return true;
  }

  /** A finger touched one of the two. Returns true when the squabble took care of the touch. */
  touched(actor) {
    const G = this.game;
    if (this.done) return false;
    if (this.phase === 'meet') { this._end(); return false; }
    if (this.phase === 'makeup' || this.phase === 'oops') { G.fx.hearts(actor.bubbleAnchor(), 1); return true; }
    // the child steps in: "be friends again!"
    this.helper = actor;
    G.fx.hearts(actor.bubbleAnchor(), 2);
    G.audio.sfx('heart');
    this._makeup();
    return true;
  }

  _makeup() {
    const { a, b } = this, fx = this.game.fx;
    for (const x of [a, b]) {
      if (x.emote) { x.emote.end?.(x); x.emote = null; }
      x.emoteQueue.length = 0;
      fx.clearBadge(x);
      x.facePoint(this._other(x).pos);
      x.lookTarget = this._other(x).pos; x.lookTime = 8;
    }
    this._go('makeup');
  }

  /** The base pose of a squabbling dinosaur (emotes play on top). Called from Actor._behave. */
  pose(x, P) {
    const t = this.game.time;
    if (this.phase === 'grumble' || this.phase === 'bonk') { P.brow = 1; P.tailLift = 0.7; P.lidL = 0.15; }
    else if (this.phase === 'sulk') {
      P.sit = 1; P.brow = 1; P.lookPitch = -0.2; P.lidU = 0.4; P.tailLift = 0.3;
      // a peek over the shoulder now and then: "is he still cross?"
      const k = Math.sin(t * 1.3 + (x === this.a ? 0 : 2.2));
      if (k > 0.72) { P.lookYaw = (x === this.a ? 0.9 : -0.9); P.brow = 0.3; P.lidU = 0.1; }
    } else if (this.phase === 'makeup') { P.brow = -0.5; P.tailWag = 0.5; }
    else if (this.phase === 'oops' && x === this.a) { P.brow = -0.9; P.lookPitch = 0.12; }
  }

  update(dt) {
    if (this.done) return false;
    const { a, b } = this, G = this.game, fx = G.fx;
    // called away, picked for a close-up, bedtime …: the squabble is simply over
    const out = (x) => x.removed || x.frozen || x.state !== 'tiff' || x.script !== this;
    if (out(a) || out(b)) { this._end(); return false; }
    if (this.food) this.food.age = 0; // (a snack being squabbled over does not tidy itself away)
    this.t += dt;
    const t = this.t;
    switch (this.phase) {
      case 'meet': // (near the fence a big one may first turn round and circle its spot: nearly there is close enough)
        if (t > 12) { if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < this.dist + 0.8) { a.stop(); this._begin(); } else this._end(); }
        break;
      case 'grumble':
        if (this.step === 0) { a.play('grumble', true); fx.badge(a, 'cloud', 60); this.step = 1; }
        else if (this.step === 1 && t > 0.7) { b.play('grumble', true); fx.badge(b, 'cloud', 60); this.step = 2; if (this.food) G.hud.nudge('food'); } // (the food button wiggles: there is another way)
        else if (this.step === 2 && t > 2.5) {
          if (this.bonk) this._go('bonk');
          else { a.play('grumble', true); b.play('grumble', true); this.step = 3; }
        } else if (this.step === 3 && t > 4.3) this._sulk();
        break;
      case 'bonk':
        if (this.step === 0) { a.play('bonk', true); if (!this.ouch) b.play('bonk', true); this.step = 1; }
        else if (this.step === 1 && t > 0.42) {
          this.step = 2;
          G.audio.sfx('bonk');
          fx.stars(this._mid(), 4);
          G.world.shake = Math.max(G.world.shake, 0.2);
          if (this.ouch) {
            fx.clearBadge(b);
            b.hurt('bump');
            b.play('ouch', true);
            fx.tears(b.model.boneWorld('head', _v), 3);
            this._go('oops');
          }
        } else if (this.step === 2 && t > 1.25) this._sulk();
        break;
      case 'sulk':
        if (t > (this.food ? 11 : 7.5)) this._makeup(); // (about a snack: a little longer, time to think of the other way)
        break;
      case 'makeup':
        if (this.step === 0) { a.play('sorry', true); this.step = 1; }
        else if (this.step === 1 && t > 0.35) { b.play('sorry', true); this.step = 2; }
        else if (this.step === 2 && t > 2.1) {
          this.step = 3;
          a.play('nuzzle', true); b.play('nuzzle', true);
          fx.hearts(this._mid().setY(Math.min(a.bubbleAnchor(_v).y, b.bubbleAnchor(_w).y)), 4);
        } else if (this.step === 3 && t > 3.8) {
          for (const x of [a, b]) x.data.needs.fun = Math.min(1, x.data.needs.fun + 0.1);
          const h = this.helper;
          this._end();
          for (const x of [a, b]) x.play(x === h ? 'cheer' : 'hop');
          if (h && this.clever) { fx.stars(h.centre(), 7); G.reward(h, 'peace', 2, 1); } // a snack for each: the clever way – a star
          else if (h) { fx.stars(h.centre(), 4); h.reward('peace', 2, 0); } // thank you for helping!
        }
        break;
      case 'oops': // "oh no, I did not mean that!"
        if (this.step === 0 && t > 0.6) { fx.clearBadge(a); a.play('sorry', true); this.step = 1; }
        else if (this.step === 1 && t > 2.5) { a.play('nuzzle', true); fx.hearts(this._mid().setY(a.bubbleAnchor(_v).y), 2); this.step = 2; }
        else if (this.step === 2 && t > 4.2) this._end();
        break;
      default: break;
    }
    return !this.done;
  }

  _sulk() {
    const { a, b } = this;
    for (const x of [a, b]) {
      const o = this._other(x);
      x.faceTo = Math.atan2(x.pos.x - o.pos.x, x.pos.z - o.pos.z) + (x === a ? 0.35 : -0.35); // backs turned
      x.lookTarget = null;
      x.play('sulk', true);
    }
    this._go('sulk');
  }

  /** Let both go (also when something interrupts): no clouds left, back to normal life. */
  _end() {
    if (this.done) return;
    this.done = true;
    if (this.food && !this.food.gone) { // the snack is let go: the first one (or, shared, the one left over) eats it
      const f = this.food;
      f.contested = null; f.waitT = 0; f.age = 0;
      f.squabbled = true; // nobody gave it: eating it fills the tummy, no star, no wish, nothing learned
      f.forActor = this.shared ? (this.shared.to === this.a ? this.b : this.a) : this.a;
      if (f.forActor.removed) f.forActor = null;
    }
    if (this.shared?.f && !this.shared.f.gone) this.shared.f.age = 0;
    for (const x of [this.a, this.b]) {
      this.game.fx.clearBadge(x);
      x.lunge = 0;
      if (x.script === this) x.script = null;
      if (x.removed) continue;
      x.lookTime = Math.min(x.lookTime, 1);
      if (x.state === 'tiff') { x.stop(); x.setState('idle'); x.idleFor = rand(1.2, 2.2); }
    }
  }

  cancel() { this._end(); }
}

const _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
