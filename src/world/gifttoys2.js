// Two more toys of the longer ladder (its second wave, December 2026): the bowling pins and the ball pit. Both count for
// the toy cap (three toys in the park, world/items.js), go home when nobody has touched them for a while, are tidied away
// at night, and are carried like the drum (a finger that moves with one under it; over the toy box it is put away).
//
// The bowling pins: five big soft pins in a little triangle. A tap: the nearest free dinosaur charges over and knocks
// them flying (a swish of its tail, a push of its head, the Ankylosaurus its club), clatter, and it cheers; after about
// three seconds the pins hop back up. With nobody free the pin he tapped wobbles and falls over by itself. What he did pays
// like the drum and the seesaw (`reward('play', 1, 36)`: one star per 30 s for the whole park); a wish pays the wish.
//
// The ball pit: a round blow-up ring full of coloured balls. A tap: balls fly up with a pop, and a little one (a baby or
// a kid) runs over, dives in, is gone under the balls … and pops its head out giggling, then climbs out. A wish brings
// whoever wished. With no little one free a grown-up comes (#162: late in the game a park may hold only grown-ups): it
// sits in it up to its tummy, its head above the balls, and splashes them about for a few seconds, giggling, then climbs
// out. With nobody free the balls fly up anyway. Pays once for what he did, like the kite.
//
// The Items methods are here (GIFT_TOYS2, mixed into Items.prototype by items.js); actor.js calls bowlStep and pitStep in
// the states 'tobowl', 'bowl', 'topit' and 'pit'.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (u) => u * u * (3 - 2 * u);
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
const sm = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
/**
 * The tail's swish at the pins (−1 … 1, times its side): a wind-up away from them, then a sweep back through them, crossing
 * the middle (over the pins) at t = 0.5 when they fall, out the other side and home. (Review 26 Dec 2026: a plain swing out
 * started over the pins and knocked them while moving away.)
 */
const swing = (t) => (t < 0.3 ? -sm(t / 0.3) : t < 0.7 ? -1 + 2 * sm((t - 0.3) / 0.4) : 1 - sm((t - 0.7) / 0.35));
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
const geos = new Map();
const cached = (name, fn) => { if (!geos.has(name)) { const b = new GeoBuf(); fn(b); geos.set(name, b.build()); } return geos.get(name); }; // (shared: a toy going home is a cheap copy, never disposed)
const I4 = new THREE.Matrix4();
const at = (T, m) => T.clone().multiply(m);
const _v = new V3(), _w = new V3(), _Y = new V3(0, 1, 0);

// ------------------------------------------------------------------ the bowling pins
/** A pin's height and its widest radius (m), and where the five stand round the middle (x, z). */
export const PIN_H = 0.66, PIN_R = 0.14;
const PK = 1.35; // (the set's size in the park: big soft pins, they have to read from across the room)
const PIN_AT = [[0, 0.36], [-0.21, 0.05], [0.21, 0.05], [-0.42, -0.26], [0.42, -0.26]];
/** How long after a knock the pins hop back up (s). */
export const PINS_BACK = 3;
const PIN_PROFILE = [[0, 0], [0.085, 0], [0.12, 0.06], [0.14, 0.17], [0.125, 0.3], [0.08, 0.4], [0.064, 0.44], [0.07, 0.48], [0.084, 0.55], [0.08, 0.61], [0.055, 0.65], [0, 0.66]];
function pinGeo(b, T = I4) { // a fat white pin with two red bands round its neck
  const g = new THREE.LatheGeometry(PIN_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 16), white = col(0xfdf8f0), red = col(0xe8323c);
  b.add(g, T, (v) => ((v.y > 0.41 && v.y < 0.445) || (v.y > 0.465 && v.y < 0.5) ? red : white));
  g.dispose();
}
/** The toy pocket's picture (items.js BUILDERS): three pins and a red ball. */
export function bowlingThumb(b) {
  for (const [x, z] of [[0, 0.1], [-0.24, -0.12], [0.24, -0.12]]) pinGeo(b, M4([x, 0, z], [1, 1, 1]));
  b.add(new THREE.SphereGeometry(0.15, 14, 10), M4([0.3, 0.15, 0.4], [1, 1, 1]), (v) => (v.y > 0.1 && Math.abs(v.x) < 0.05 && v.z > 0.08 ? col(0x3a1418) : col(0xd8232f)));
}

class Pins {
  constructor(items, pos) {
    this.items = items; this.type = 'bowling';
    this.pos = pos.clone(); this.pos.y = 0;
    this.radius = 0.62 * PK;
    this.mesh = new THREE.Group();
    this.pins = PIN_AT.map(([x, z]) => {
      const m = new THREE.Mesh(cached('pin', pinGeo), mat); m.castShadow = true; this.mesh.add(m);
      return { m, x, z, st: 'up', t: 0, ang: 0, dir: new V3(0, 0, 1), slide: 0, wob: 0, delay: 0 };
    });
    this.y = 3; this.vy = 0; this.landed = false;
    this.idle = 0; this.hit = 0; this.gone = false; this.pop = 0.01; this.downT = 0;
    this.claimedBy = null; this.byChild = false; this.byAt = -1e9; this.paidAt = -1e9; this.fan = null; this.wantPlay = false;
    this.knocks = 0; this.spinning = false;
    items.game.scene.add(this.mesh);
  }

  /** Is every pin standing (ready to be knocked over)? */
  get standing() { return this.pins.every((p) => p.st === 'up'); }

  /** Where pin i stands in the park. */
  pinAt(i, out = new V3()) { const p = this.pins[i]; return out.set(this.pos.x + p.x * PK, 0, this.pos.z + p.z * PK); }

  /** Knocked: every standing pin falls away from `from` (a dinosaur's nose or tail), one a moment after the other. */
  knock(from) {
    const G = this.items.game;
    let n = 0;
    for (const p of this.pins) {
      if (p.st !== 'up') continue;
      const d = _v.set(this.pos.x + p.x * PK - from.x, 0, this.pos.z + p.z * PK - from.z), dist = d.length();
      d.normalize().add(_w.set(p.x, 0, p.z).multiplyScalar(0.8)).add(_w.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3)));
      if (d.lengthSq() < 1e-4) d.set(0, 0, 1);
      p.dir.copy(d.normalize()); p.st = 'fall'; p.t = 0; p.delay = clamp((dist - 0.3) * 0.18, 0, 0.3); p.slide = rand(0.15, 0.4);
      n++;
    }
    if (!n) return 0;
    G.audio.sfx('clatter'); G.audio.sfx('bounce', { delay: 0.18, gain: 0.5 });
    G.fx.stars(_v.copy(this.pos).setY(0.6), 3);
    G.fx.burst('crumb', _v.copy(this.pos).setY(0.3), 8, { speed: 1, up: 1.6, gravity: -5, life: 0.8, size: 0.1, spread: 0.4, colors: [0xffffff, 0xe8323c, 0xffd23f] });
    this.downT = 0; this.knocks++;
    return n;
  }

  /** The pin he tapped with nobody free to play: it wobbles … and falls over by itself. */
  topple(i) {
    const p = this.pins[i];
    if (!p || p.st !== 'up') return false;
    p.st = 'fall'; p.t = 0; p.delay = 0.7; p.wob = 1; p.slide = 0.15;
    p.dir.set(p.x || rand(-0.5, 0.5), 0, Math.max(0.3, p.z + 0.4)).normalize(); // (out and towards him)
    this.downT = 0;
    this.items.game.audio.sfx('clatter', { delay: 0.75, gain: 0.5 });
    return true;
  }

  /** The fallen ones hop back up (by themselves after a while, or at his tap). */
  standUp() {
    let n = 0;
    for (const p of this.pins) if (p.st === 'down' || (p.st === 'fall' && p.t > p.delay + 0.35)) { p.st = 'rise'; p.t = 0; p.from = p.ang; n++; }
    if (n) { this.items.game.audio.sfx('boing', { gain: 0.45 }); this.items.game.audio.sfx('pop', { gain: 0.4, delay: 0.25 }); }
    return n;
  }

  update(dt) {
    const G = this.items.game;
    if (!this.landed) {
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.landed = true; G.fx.puff(_v.copy(this.pos).setY(0.12), 4);
        G.audio.sfx('clatter', { gain: 0.4 });
        for (const p of this.pins) p.wob = 0.7;
        if (this.quiet) this.quiet = false;
        else if (this.wantPlay) { this.wantPlay = false; this.items._bowlCall(this, this.fan); }
      }
    }
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    this.hit *= Math.exp(-dt * 8);
    if (this.claimedBy && (this.claimedBy.removed || this.claimedBy.toy !== this || !['tobowl', 'bowl'].includes(this.claimedBy.state))) this.claimedBy = null;
    let down = 0;
    for (const p of this.pins) {
      p.t += dt; p.wob *= Math.exp(-dt * 4);
      let lift = 0, slide = 0;
      if (p.st === 'fall') {
        const u = clamp((p.t - p.delay) / 0.35, 0, 1);
        p.ang = 1.5 * u * u; slide = p.slide * ease(u);
        if (u >= 1) { p.st = 'down'; p.t = 0; }
      } else if (p.st === 'down') { p.ang = 1.5; slide = p.slide; down++; }
      else if (p.st === 'rise') {
        const u = clamp(p.t / 0.45, 0, 1);
        p.ang = p.from * (1 - ease(u)); slide = p.slide * (1 - ease(u)); lift = Math.sin(u * Math.PI) * 0.22;
        if (u >= 1) { p.st = 'up'; p.ang = 0; p.wob = 0.5; }
      }
      const w = p.st === 'up' || (p.st === 'fall' && p.t < p.delay) ? 0.12 * p.wob * Math.sin(p.t * 22) : 0;
      p.m.quaternion.setFromAxisAngle(_v.set(p.dir.z, 0, -p.dir.x), p.ang + w);
      p.m.position.set(p.x + p.dir.x * slide, lift + Math.sin(p.ang) * PIN_R * 0.75, p.z + p.dir.z * slide);
    }
    if (down || !this.standing) this.downT += dt;
    if (this.downT > PINS_BACK && down === this.pins.filter((p) => p.st !== 'up').length && down) { this.standUp(); this.downT = 0; }
    this.spinning = !this.standing; // (pins down or hopping: in use, it does not go home: Items._inUse)
    this.idle = this.claimedBy || this.spinning ? 0 : this.idle + dt;
    const s = this.pop * PK, h = this.hit;
    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.scale.set(s * (1 + 0.06 * h), s * (1 - 0.1 * h), s * (1 + 0.06 * h));
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

/** How a dinosaur knocks the pins over: the Ankylosaurus with its club, the horned and dome heads with a push, the long tails with a swish. */
const PUSHERS = ['triceratops', 'styracosaurus', 'pachycephalosaurus'], SWISHERS = ['ankylosaurus', 'diplodocus', 'brachiosaurus', 'stegosaurus', 'spinosaurus'];
function bowlStyle(a) {
  const sp = a.data.sp;
  if (sp === 'ankylosaurus') return 'club';
  if (PUSHERS.includes(sp)) return 'push';
  if (SWISHERS.includes(sp)) return 'swish';
  return Math.random() < 0.5 ? 'push' : 'swish';
}

// ------------------------------------------------------------------ the ball pit
/** The ring's outer radius, the radius inside it, and how high the balls fill it (m). */
export const PIT_R = 0.95, PIT_IN = 0.72, PIT_TOP = 0.26;
const BALL_COLS = [0xff4f5e, 0xffd23f, 0x3fa0ff, 0x5fd05a, 0xff8fd0, 0xff9a2e];
const BALL_R = 0.075;
function pitRing(b, T = I4) { // a fat blow-up ring in stripes, with a blue floor
  const ring = new THREE.TorusGeometry(PIT_IN + 0.1, 0.13, 10, 36).rotateX(Math.PI / 2), C = [0x3fa0ff, 0xffffff, 0xff4f5e, 0xffffff].map(col);
  b.add(ring, at(T, M4([0, 0.13, 0], [1, 1.15, 1])), (v, i) => C[Math.floor(i / 60) % 4]); // (by face: a stripe every few segments)
  ring.dispose();
  b.add(new THREE.CylinderGeometry(PIT_IN + 0.05, PIT_IN + 0.05, 0.03, 28), at(T, M4([0, 0.015, 0], [1, 1, 1])), () => col(0x2f6fb8));
}
function pitBalls(b, T = I4) { // the balls that fill it: a heap of them, a little higher in the middle
  const ball = new THREE.IcosahedronGeometry(BALL_R, 1), C = BALL_COLS.map(col);
  let k = 0;
  for (let r = 0; r < PIT_IN - BALL_R * 0.6; r += BALL_R * 1.55) {
    const n = Math.max(1, Math.round((Math.PI * 2 * r) / (BALL_R * 1.75)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r * 3, y = PIT_TOP - BALL_R - (r / PIT_IN) * 0.05 + Math.sin(i * 2.3 + r * 7) * 0.02;
      k++; for (const dy of [0, -BALL_R * 1.5]) { const c = C[(k * 5 + (dy ? 3 : 0)) % C.length]; b.add(ball, at(T, M4([Math.cos(a) * r, y + dy, Math.sin(a) * r], [1, 1, 1])), () => c); }
    }
  }
  ball.dispose();
}
/** The toy pocket's picture (items.js BUILDERS). */
export function pitThumb(b) { const T = M4([0, 0, 0], [0.75, 0.75, 0.75]); pitRing(b, T); pitBalls(b, T); }

const ballMats = BALL_COLS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0 }));
const BALL_GEO = new THREE.IcosahedronGeometry(BALL_R * 1.2, 1);

class BallPit {
  constructor(items, pos) {
    this.items = items; this.type = 'ballpit';
    this.pos = pos.clone(); this.pos.y = 0;
    this.radius = PIT_R;
    this.mesh = new THREE.Group();
    const ring = new THREE.Mesh(cached('pitRing', pitRing), mat); ring.castShadow = true; ring.receiveShadow = true; this.mesh.add(ring);
    this.fill = new THREE.Mesh(cached('pitBalls', pitBalls), mat); this.fill.receiveShadow = true; this.mesh.add(this.fill);
    this.fly = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(BALL_GEO, ballMats[i % ballMats.length]); m.visible = false; this.mesh.add(m); return { m, v: new V3(), life: 0 }; });
    this.y = 3; this.vy = 0; this.landed = false;
    this.idle = 0; this.wob = 0; this.gone = false; this.pop = 0.01;
    this.user = null; this.claimedBy = null; this.byChild = false; this.byAt = -1e9; this.paidAt = -1e9; this.fan = null; this.wantPlay = false;
    this.tosses = 0; this.spinning = false;
    items.game.scene.add(this.mesh);
  }

  /** n balls fly up out of it (from the middle, or round the spot x, z in the park), with a pop. */
  toss(n = 8, x = null, z = null, up = 3.2) {
    const cx = x == null ? 0 : x - this.pos.x, cz = z == null ? 0 : z - this.pos.z;
    for (const F of [...this.fly].sort((A, B) => A.life - B.life).slice(0, n)) { // (free ones first, then the ones nearly down)
      const a = rand(0, Math.PI * 2), r = rand(0, 0.25);
      F.m.position.set(cx + Math.cos(a) * r, PIT_TOP, cz + Math.sin(a) * r);
      F.v.set(Math.cos(a) * rand(0.4, 1.3), rand(up * 0.6, up), Math.sin(a) * rand(0.4, 1.3));
      F.life = 2; F.m.visible = true;
    }
    this.wob = 1; this.tosses++;
  }

  update(dt) {
    const G = this.items.game;
    if (!this.landed) {
      this.vy -= 18 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.landed = true; G.fx.puff(_v.copy(this.pos).setY(0.15), 5);
        G.audio.sfx('bounce', { gain: 0.7 });
        if (this.quiet) this.quiet = false;
        else { this.toss(6); G.audio.sfx('pop', { gain: 0.5 }); if (this.wantPlay) { this.wantPlay = false; this.items._pitCall(this, this.fan); } }
      }
    }
    this.pop += (1 - this.pop) * Math.min(1, dt * 9);
    this.wob *= Math.exp(-dt * 4);
    if (this.claimedBy && (this.claimedBy.removed || this.claimedBy.toy !== this || this.claimedBy.state !== 'topit')) this.claimedBy = null;
    if (this.user && (this.user.removed || this.user.toy !== this || this.user.state !== 'pit')) this.user = null;
    for (const F of this.fly) { // the balls in the air: up, and back down into the pit (or bouncing on the grass by it)
      if (F.life <= 0) continue;
      F.life -= dt; F.v.y -= 9 * dt; F.m.position.addScaledVector(F.v, dt);
      const p = F.m.position, inside = Math.hypot(p.x, p.z) < PIT_IN, floor = inside ? PIT_TOP - BALL_R : BALL_R * 1.2;
      if (p.y < floor && F.v.y < 0) { if (inside) F.life = Math.min(F.life, 0.05); else { p.y = floor; F.v.y *= -0.4; F.v.x *= 0.6; F.v.z *= 0.6; } }
      if (F.life <= 0) F.m.visible = false;
    }
    this.spinning = !!this.user || this.fly.some((F) => F.life > 0);
    this.idle = this.claimedBy || this.spinning ? 0 : this.idle + dt;
    const s = this.pop, w = this.wob;
    this.fill.position.y = 0.03 * w * Math.sin(G.time * 18);
    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.scale.set(s * (1 + 0.04 * w * Math.sin(G.time * 14)), s, s * (1 - 0.04 * w * Math.sin(G.time * 14)));
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

// ------------------------------------------------------------------ Items methods (mixed in by items.js)
export const GIFT_TOYS2 = {
  // ---- the bowling pins
  /** The pins out of the toy box: they drop in (beside the one that wished for it, or a free spot) and somebody comes to knock them over. */
  spawnPins(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.35, B.rx * 0.35), 0, rand(-B.rz * 0.2, B.rz * 0.3));
    this.clearSpot(p, 0.6, 1.0, 'bowling', true);
    let b = this.pinsets.find((x) => !x.gone && !x.held);
    if (b) { this._letGo(b); b.pos.copy(p); b.y = 2.5; b.vy = 0; b.landed = false; for (const q of b.pins) { q.st = 'up'; q.ang = 0; } }
    else { b = new Pins(this, p); this.pinsets.push(b); }
    b.fan = fan; b.wantPlay = true;
    b.byChild = G.time - b.paidAt > 30 && !this._wished(fan, 'bowling'); b.byAt = G.time;
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = b.pos; a.lookTime = 2.5; }
    this._out(b);
    return b;
  },

  /**
   * A tap on the pins. Standing: somebody charges over and knocks them flying; nobody free: the pin he tapped wobbles and
   * falls over by itself. Down: they hop back up. Somebody on its way, or still dropping in: they wobble. Never nothing.
   */
  tapPins(b, ground = null) {
    const G = this.game;
    if (!b || b.gone) return false;
    b.idle = 0; b.hit = 1;
    G.audio.sfx('tap');
    if (G.time - b.paidAt > 30) { b.byChild = true; b.byAt = G.time; }
    for (const q of b.pins) q.wob = Math.max(q.wob, 0.8);
    if (!b.landed) { b.wantPlay = true; return true; }
    if (b.claimedBy) return true;
    if (!b.standing) { b.standUp(); return true; }
    if (this._bowlCall(b, b.fan)) return true;
    let best = 0, bd = Infinity; // nobody free: the pin under his finger (or the front one) falls over by itself
    if (ground) b.pins.forEach((q, i) => { const d = Math.hypot(ground.x - b.pos.x - q.x * PK, ground.z - b.pos.z - q.z * PK); if (d < bd) { bd = d; best = i; } });
    b.topple(best);
    this.bowlSolos = (this.bowlSolos ?? 0) + 1; // (tests)
    return true;
  },

  /** Somebody comes to knock the pins over (the one that wished for them first, else the nearest free one). null: nobody free. */
  /**
   * Where a dinosaur stands to play with a toy at c: dist out along dir (from the toy towards it), in the park, and clear of
   * the decorations and nests. Blocked that way: the nearest way round the toy that is clear. (Review 26 Dec 2026: the spot
   * behind the pins could be against the rocket or the slide; it never got there, and gave up after 12 s.)
   */
  _approach(c, dir, dist, a) {
    const G = this.game, solids = this._solids(), r = a.radius * 0.6 + 0.2;
    const at = (th) => {
      const cs = Math.cos(th), sn = Math.sin(th), x = dir.x * cs - dir.z * sn, z = dir.x * sn + dir.z * cs;
      return G.world.clamp(c.clone().add(new c.constructor(x * dist, 0, z * dist)), r);
    };
    const room = (p) => solids.reduce((m, o) => Math.min(m, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r), Infinity);
    let best = at(0), br = room(best);
    for (const th of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI]) {
      if (br >= 0) break;
      const p = at(th), rr = room(p);
      if (rr > br) { best = p; br = rr; }
    }
    return best;
  },

  _bowlCall(b, fan = null) {
    const G = this.game;
    if (!b || b.gone || !b.landed || b.claimedBy || !b.standing || G.mode !== 'play' || G.night) return null;
    const free = G.actors.filter((a) => this._kiteFree(a));
    const wish = free.find((a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === 'bowling'; });
    const a = fan && free.includes(fan) ? fan : wish ?? free.reduce((m, o) => (!m || o.distTo(b.pos) < m.distTo(b.pos) ? o : m), null);
    b.fan = null;
    if (!a) return null;
    b.claimedBy = a; a.stop(); a.toy = b;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    const style = bowlStyle(a), sc = a.model.scale;
    const dir = _v.set(a.pos.x - b.pos.x, 0, a.pos.z - b.pos.z);
    if (dir.lengthSq() < 0.04) dir.set(0, 0, 1);
    dir.normalize();
    // push: its nose just short of the pins; a swish: its tail over them (its body beside them, turned away)
    const back = style === 'push' ? 0.55 + a.reach * 0.9 : Math.max(0.85, a.model.dims.length * sc * 0.4) + 0.2;
    const spot = this._approach(b.pos, dir, back, a);
    a.bowl = { style, spot, t: 0, knocked: false, side: Math.random() < 0.5 ? 1 : -1 };
    a.lookTarget = b.pos; a.lookTime = 3;
    a.say('happy');
    a.goTo(spot, { run: true, arrive: 0.3, state: 'tobowl', then: () => this._bowlAt(b, a) });
    this.bowlCalls = (this.bowlCalls ?? 0) + 1; // (tests)
    return a;
  },

  /** There: it turns (to the pins for a push, away from them for a swish) and goes for it (Items.bowlStep). */
  _bowlAt(b, a) {
    if (b.gone || b.claimedBy !== a || a.toy !== b || !a.bowl) { if (a.toy === b) a.toy = null; a.bowl = null; a.setState('idle'); a.idleFor = 0.5; return; }
    a.setState('bowl'); a.target = null;
    const toward = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
    a.faceTo = a.bowl.style === 'push' ? toward : toward + Math.PI + a.bowl.side * 0.5; // (turned away, a little side on: its tail sweeps through them)
  },

  /** Called by Actor._behave in the states 'tobowl' (charging over) and 'bowl' (the push or the swish, and a cheer). */
  bowlStep(a, dt, P) {
    const G = this.game, b = a.toy, B = a.bowl;
    P.tailWag = 1;
    const off = () => { if (b?.claimedBy === a) b.claimedBy = null; if (a.toy === b) a.toy = null; a.bowl = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; };
    if (!b || b.gone || b.type !== 'bowling' || b.held || !B || G.night) { off(); return; }
    if (a.state === 'tobowl') { P.tailLift = 0.6; if (a.stateT > 12) off(); return; }
    a.target = null;
    if (!B.knocked && a.stateT < 1.0 && a.faceTo != null) return; // (turning first)
    B.t += dt;
    const t = B.t;
    if (B.style === 'push') { P.headDown = 0.7 * bump(t, 0, 0.7); P.lookPitch = 0.1; P.tailLift = 0.6; if (t < 0.4) { const f = dt * 1.2; a.pos.x += Math.sin(a.heading) * f; a.pos.z += Math.cos(a.heading) * f; } } // (a little lunge forward)
    else { P.swish = B.side * (B.style === 'club' ? 1.2 : 1) * swing(t); P.tailLift = 0.4; P.lookYaw = -B.side * 0.6; }
    if (!B.knocked && t > (B.style === 'push' ? 0.4 : 0.5)) { // (a swish: the moment the tail sweeps back through them, swing())
      B.knocked = true;
      b.knock(B.style === 'push' ? a.pos : _w.set(a.pos.x - Math.sin(a.heading) * a.radius, 0, a.pos.z - Math.cos(a.heading) * a.radius));
      if (B.style === 'club') G.audio.sfx('bonk', { gain: 0.5 });
      a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.2);
      if (G.wishes.did(a, 'play', 'bowling')) { b.byChild = false; b.paidAt = G.time; }
      else if (b.byChild && G.time - b.byAt < 30) { b.byChild = false; b.paidAt = G.time; a.reward('play', 1, 36); } // (he sent it: it pays; the free-play clock keeps it to one star per 30 s)
      this.bowled = (this.bowled ?? 0) + 1; // (tests)
    }
    if (t > (B.style === 'push' ? 0.85 : 1.1) && !B.cheer) { B.cheer = true; a.faceCamera(); a.play('cheer', true); a.say('giggle'); G.fx.stars(a.bubbleAnchor(), 3); }
    if (t > 2.2) { off(); a.idleFor = 1.8; }
  },

  // ---- the ball pit
  /** The ball pit out of the toy box: it drops in (beside the one that wished for it) with a little shower of balls, and somebody comes to dive in. */
  spawnPit(pos = null, fan = null) {
    const G = this.game, B = G.world.bounds;
    const p = pos ? pos.clone() : new V3(rand(-B.rx * 0.35, B.rx * 0.35), 0, rand(-B.rz * 0.15, B.rz * 0.3));
    this.clearSpot(p, PIT_R, PIT_R + 0.4, 'ballpit', true);
    let s = this.pits.find((x) => !x.gone && !x.held);
    if (s) { this._letGo(s); s.pos.copy(p); s.y = 2.5; s.vy = 0; s.landed = false; } else { s = new BallPit(this, p); this.pits.push(s); }
    s.fan = fan; s.wantPlay = true;
    s.byChild = G.time - s.paidAt > 30 && !this._wished(fan, 'ballpit'); s.byAt = G.time;
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = s.pos; a.lookTime = 2.5; }
    this._out(s);
    return s;
  },

  /** A tap on the ball pit: balls fly up with a pop; a little one comes to dive in (one in it already: it pops up giggling). Never nothing. */
  tapPit(s, ground = null) {
    const G = this.game;
    if (!s || s.gone) return false;
    s.idle = 0;
    G.audio.sfx('pop'); G.audio.sfx('pop', { delay: 0.08, gain: 0.6 });
    const inside = ground && Math.hypot(ground.x - s.pos.x, ground.z - s.pos.z) < PIT_IN - 0.15;
    if (s.landed) s.toss(8, inside ? ground.x : null, inside ? ground.z : null);
    if (G.time - s.paidAt > 30) { s.byChild = true; s.byAt = G.time; }
    if (!s.landed) { s.wantPlay = true; return true; }
    if (s.user) { const D = s.user.pitD; if (D) D.tickle = 0.5; s.user.say('giggle'); return true; }
    if (!s.claimedBy && !this._pitCall(s, s.fan)) this.pitSolos = (this.pitSolos ?? 0) + 1; // (tests: nobody free, the balls flew anyway)
    return true;
  },

  /** A little one comes to dive in (the one that wished for it first, whatever its size; no little one free: a grown-up
   * comes to sit in it and splash, #162). null: nobody free. */
  _pitCall(s, fan = null) {
    const G = this.game;
    if (!s || s.gone || !s.landed || s.claimedBy || s.user || G.mode !== 'play' || G.night) return null;
    const free = G.actors.filter((a) => this._kiteFree(a));
    const wish = free.find((a) => { const w = G.wishes.of(a); return w?.kind === 'play' && w.item === 'ballpit'; });
    const small = free.filter((a) => a.stage < 2);
    const near = (l) => l.reduce((m, o) => (!m || o.distTo(s.pos) < m.distTo(s.pos) ? o : m), null);
    const a = fan && free.includes(fan) ? fan : wish ?? near(small) ?? near(free);
    s.fan = null;
    if (!a) return null;
    s.claimedBy = a; a.stop(); a.toy = s;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    const dir = _v.set(a.pos.x - s.pos.x, 0, a.pos.z - s.pos.z);
    if (dir.lengthSq() < 0.04) dir.set(0, 0, 1);
    dir.normalize();
    const rim = this._approach(s.pos, dir, PIT_R + a.radius * 0.5 + 0.1, a);
    a.lookTarget = s.pos; a.lookTime = 3;
    a.say('happy');
    a.goTo(rim, { run: true, arrive: 0.3, state: 'topit', then: () => this._pitIn(s, a) });
    this.pitCalls = (this.pitCalls ?? 0) + 1; // (tests)
    return a;
  },

  /** At the rim: in it dives (Items.pitStep). What he did pays once, like the kite; a wish pays the wish. */
  _pitIn(s, a) {
    if (s.gone || s.claimedBy !== a || a.toy !== s || s.user) { if (a.toy === s) a.toy = null; a.setState('idle'); a.idleFor = 0.5; return; }
    s.claimedBy = null; s.user = a;
    a.setState('pit'); a.target = null;
    const h = a.model.dims.height * a.model.scale, big = a.stage >= 2;
    // (a grown-up sits up to its tummy, but never lower than its head allows: a head carried low, the Stegosaurus', went
    // under the balls with 35 % of its height, review 27 Dec 2026)
    const headUp = a.model.B.head.getWorldPosition(_w).y - a.pos.y - a.hopY;
    const sink = big ? clamp(Math.min(h * 0.35, headUp - (PIT_TOP + 0.25)), 0, h * 0.35) : h * 1.3 + 0.1;
    a.pitD = { t: 0, big, from: a.pos.clone(), mid: s.pos.clone(), sink, peek: h * 0.12, tickle: 0, done: {} };
    a.facePoint(s.pos);
  },

  /** Called by Actor._behave in the states 'topit' (on its way) and 'pit' (the dive, under, the peek, and out). */
  pitStep(a, dt, P) {
    const G = this.game, s = a.toy, D = a.pitD;
    P.tailWag = 1;
    const off = () => { if (s?.claimedBy === a) s.claimedBy = null; if (s?.user === a) s.user = null; if (a.toy === s) a.toy = null; a.pitD = null; a.stop(); a.setState('idle'); a.idleFor = 0.5; };
    if (!s || s.gone || s.type !== 'ballpit' || s.held || G.night) { off(); return; }
    if (a.state === 'topit') { if (a.stateT > 12) off(); return; }
    if (!D || s.user !== a) { off(); return; }
    a.target = null;
    D.t += dt;
    const t = D.t, once = (k, at) => (t >= at && !D.done[k] ? (D.done[k] = true) : false);
    if (t < 0.55) { // the dive: a hop from the rim into the middle
      const u = t / 0.55;
      a.pos.lerpVectors(D.from, D.mid, ease(u));
      a.hopY = Math.sin(u * Math.PI) * Math.max(0.5, a.hopHeight * 1.6) - D.sink * u * u;
      P.tailLift = 0.8; P.armWave = 1;
      return;
    }
    a.pos.x = D.mid.x; a.pos.z = D.mid.z;
    if (once('splash', 0.55)) {
      s.toss(12, null, null, 3.6); G.audio.sfx('pop'); G.audio.sfx('pop', { delay: 0.1, gain: 0.7 }); G.audio.sfx('plop', { delay: 0.05 });
      a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.25);
      if (G.wishes.did(a, 'play', 'ballpit')) { s.byChild = false; s.paidAt = G.time; }
      else if (s.byChild) { s.byChild = false; if (G.time - s.byAt < 30) { a.reward('play', 1, 36); s.paidAt = G.time; } } // (he brought it or tapped it: once)
      this.pitDives = (this.pitDives ?? 0) + 1; // (tests)
    }
    if (D.big) { // a grown-up sits in it, its head above the balls, and splashes them about (#162)
      if (!D.up) { D.up = t; a.faceCamera(); a.say('giggle'); }
      a.hopY = -D.sink + 0.05 * Math.abs(Math.sin(t * 4));
      P.jaw = 0.35; P.lidL = 0.4; P.headTilt = 0.35 * Math.sin(t * 4); P.armWave = 1; P.tailLift = 0.5; P.wiggle = 1;
      if ((D.spl = (D.spl ?? 0.2) - dt) <= 0) { // a splash this side, then that side
        D.spl = 0.75; D.side = -(D.side ?? 1);
        const c = G.camera.position, d = _w.set(c.z - s.pos.z, 0, s.pos.x - c.x).normalize();
        s.toss(5, s.pos.x + d.x * 0.45 * D.side, s.pos.z + d.z * 0.45 * D.side, 3.4); G.audio.sfx('pop', { gain: 0.5 });
        this.pitSplashes = (this.pitSplashes ?? 0) + 1; // (tests)
      }
      if (D.tickle > 0) { D.tickle -= dt; a.hopY += 0.12 * Math.sin(Math.PI * Math.max(0, D.tickle) / 0.5); }
      if ((D.gig = (D.gig ?? 1) - dt) < 0) { D.gig = 1.1; a.say(Math.random() < 0.7 ? 'giggle' : 'happy'); }
      if (t < D.up + 3.4) return;
    }
    if (!D.big && !D.up && t < 1.6 && D.tickle <= 0) { a.hopY = -D.sink; return; } // under the balls: gone … (a tap brings it up at once)
    if (!D.big) { // a little one: up it pops, its head out, giggling
      if (!D.up) { D.up = t; s.toss(7, null, null, 3); a.faceCamera(); a.say('giggle'); G.audio.sfx('boing', { gain: 0.5 }); G.fx.stars(_v.set(a.pos.x, PIT_TOP + 0.6, a.pos.z), 3); }
      const u = clamp((t - D.up) / 0.18, 0, 1);
      a.hopY = -D.sink + (D.sink - D.peek) * ease(u) + 0.06 * Math.abs(Math.sin(t * 5));
      P.jaw = 0.35; P.lidL = 0.5; P.headTilt = 0.25 * Math.sin(t * 3); P.wiggle = 1;
      if (D.tickle > 0) { D.tickle -= dt; P.wiggle = 1; a.hopY += 0.12 * Math.sin(Math.PI * Math.max(0, D.tickle) / 0.5); }
      if ((D.gig = (D.gig ?? 1) - dt) < 0) { D.gig = 1.1; a.say(Math.random() < 0.7 ? 'giggle' : 'happy'); }
    }
    const outAt = D.up + (D.big ? 3.4 : 2.4);
    if (t < outAt) return;
    if (!D.out) { // out it climbs: a hop over the rim, towards him
      const c = G.camera.position, d = _w.set(c.x - s.pos.x, 0, c.z - s.pos.z).normalize();
      D.out = G.world.clamp(s.pos.clone().addScaledVector(d, PIT_R + a.radius * 0.6 + 0.15), a.radius * 0.6 + 0.2);
      D.outFrom = a.hopY;
    }
    const v = clamp((t - outAt) / 0.55, 0, 1);
    a.pos.lerpVectors(D.mid, D.out, ease(v));
    a.hopY = D.outFrom * (1 - v) + Math.sin(v * Math.PI) * Math.max(0.5, a.hopHeight * 1.6);
    if (v < 1) return;
    off(); a.idleFor = 2; a.faceCamera(); a.play('cheer', true); G.fx.stars(a.bubbleAnchor(), 3);
  },
};
