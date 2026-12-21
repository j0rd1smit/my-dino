// Lookout: the binoculars. The picture narrows to what a pair of field glasses
// shows from where the child stands. A finger slides the view directly (the spot
// under the finger stays under the finger); a flick glides on and slows down; a
// tap turns the view to the tapped spot (to the thing tapped, if there is one);
// two fingers (or the wheel) zoom. Whatever rests in the middle of the glass for
// a moment is "found": its name is spoken, it sparkles, a star flies off – a
// dinosaur that is being watched waves back. The finding is the child's: the
// glass only helps by catching on what comes near its middle and holding on to
// something once it HAS been found (it may walk or fly on). Hands off for a good
// while and the view drifts, very slowly, towards the next thing – a nudge, not a
// tour. On his first looks (until he has found three things himself) an easy
// thing shows itself: a little comet of sparks flies to it and circles it (or
// waits at the edge of the glass, on its side), and a swipe or a tap towards it
// is helped home – a swipe only over the last stretch: the way there is his (#136, #138).
import * as THREE from '../three.js';
import { t } from '../engine/i18n.js';
import { clearLine } from '../world/sights.js';
import { FREE_STAR } from '../dino/actor.js';
import { svgIcon } from '../ui/icons.js';

const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const FOV_MIN = 5, FOV_MAX = 24, FOV_START = 13;
/**
 * Owner play-test, December 2026: "the auto find finds everything within 10 s … it should
 * move very, very slowly to the next item, otherwise he won't feel in control."
 */
const FIND_TIME = 0.6;   // seconds in the middle of the glass before something counts as found
const DRIFT_AFTER = 10;  // seconds with no finger (and nothing gliding or turning) before the view starts to drift
const DRIFT_SPEED = 0.014; // radians per second (under one degree): crossing the park takes well over a minute
const DRIFT_STAY = 7;    // seconds the drifting view rests on what it has reached
/**
 * Owner play test with grown-ups, 19 December 2026 (#138): "they found the binoculars a bit hard to control
 * because it was slow". The slide was already one to one, but a slide stopped dead where the finger let go: at
 * the glass's 13° a whole screen of sliding is 17°, and the park is 150° wide. Now a flick glides on.
 */
const YAW = 1.3, PITCH_LO = -0.7, PITCH_HI = 0.8; // how far the glass turns (radians)
const GIVE = 0.16;       // how far past an edge a finger can push, against a growing resistance (it springs back)
const GLIDE_T = 0.55;    // seconds: a glide loses 63 % of its speed in this time, so it goes on for speed × GLIDE_T
const GLIDE_MAX = 2.2;   // rad/s: the fastest glide (a wild flick: about 70° further)
const GLIDE_STOP = 0.02; // rad/s: slower than this, the glide is over
const TURN_SPEED = 1.6;  // rad/s: the fastest a tap turns the view
/** The first looks (#136): "they did not understand they had to look for stuff". */
const HELP_FINDS = 3;    // own finds of a sight after which the help stops for good (save.learn.lookFind: the coach's `lookFind`, need 3)
const PANNED = 0.08;     // radians turned in one look that count as "he slid the view" (about a quarter of the glass: the coach's `lookPan`)
const HELP_AFTER = 1.5;  // seconds after the glass comes up before an easy thing shows itself
const HELP_AGAIN = 4;    // seconds after a find before the next one shows itself
/**
 * Owner play test, December 2026: "the auto-aim for the tutorial is slightly too strong: a single slide towards it
 * finds it, which undermines the tutorial; it should only happen in the very last few parts". A swipe towards the thing
 * that shows itself is helped home only once it is within the last fifth of the way it was from the middle when it
 * showed itself (`help.ang0`), never further out than HOME_MAX of the glass's field and never closer in than HOME_MIN
 * (a little more than the glass's own steadying, fov × 0.2, which catches anything near the middle anyway: a thing
 * that walks or flies would slip out of a smaller zone).
 */
const HOME_SHARE = 0.2, HOME_MIN = 0.3, HOME_MAX = 0.4;
const SPARKS = 6;        // the comet: a head and its trail

export class Lookout {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.idle = 0;
    this.aim = null; this.aimT = 0; // what is in the middle of the glass, and for how long
    this.said = new Map(); // id → game time its name was last said
    this.paid = new Map(); // id → game time it last earned a star
    this.toured = new Set(); // what the wandering view has already shown this time
    this.told = new Set(); // sights whose little fact was already told this session
    this.seen = new Map(); // id → { t, ok }: can it be seen from here? (asked a few times a second at most)
    this.clock = 0;
    // how the view moves when no finger holds it: a flick's glide (rad/s), a tap's turn, a swipe helped home
    this.fingers = 0; this.vy = 0; this.vp = 0; this.turn = null; this.pull = null; this.pullT = 0;
    this.panned = 0; // radians he turned the glass this look (his slides, their glides, his taps' turns): for the hints
    this.list = null; this.listT = 0; this.dinos = new Map(); // what can be found (refreshed a few times a second)
    // the first looks: the thing that shows itself, and the comet that shows it
    this.helping = false;
    this.help = { s: null, t: 0, wait: HELP_AFTER, lost: 0, ang0: 0, toward: false, off: false, x: 0, y: 0, dx: 0, dy: 0 };
    this.guide = new Guide(game);
  }

  open() {
    this.aimAhead();
    this.on = true; this.idle = 0; this.aim = null; this.aimT = 0;
    this.vy = this.vp = 0; this.turn = this.pull = null; this.fingers = 0; this.panned = 0; this.panCounted = false;
    this.openedAt = this.game.time; this.looks = (this.looks ?? 0) + 1; // (which look this is: the coach's swipe shows at most three times a look)
    this.toured.clear();
    this.seen.clear();
    this.list = null; this.dinos.clear();
    this.helping = (this.game.coach?.n('lookFind') ?? 0) < HELP_FINDS;
    Object.assign(this.help, { s: null, t: 0, wait: HELP_AFTER, lost: 0, toward: false });
  }

  /**
   * Point the glass at the middle of the park from where the child stands now. Also after the
   * screen turned (Game.resize): the standpoint and the screen's shape are new, and the old aim
   * looked steeply down into the grass or too wide (#82).
   */
  aimAhead() {
    const W = this.game.world;
    const d = _v.copy(W.camLook).sub(W.camBase);
    // (the field of view is the upright one: an upright phone needs more of it to show the same width)
    W.binoc = { yaw: 0, pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), fov: clamp(FOV_START / Math.min(1, W.view ? W.view.width / W.view.height : this.game.camera.aspect), FOV_MIN, FOV_MAX) };
    this.aim = null; this.aimT = 0;
    this.vy = this.vp = 0; this.turn = this.pull = null;
  }

  close() {
    this.game.world.binoc = null;
    this.on = false;
    this.fingers = 0; this.vy = this.vp = 0; this.turn = this.pull = null;
    this.guide.hide();
  }

  /** Radians the view turns for one pixel of finger: one to one in the middle of the glass (the camera's own lens). */
  _k() {
    const G = this.game, fov = ((G.camera.fov || this.game.world.binoc?.fov || FOV_START) * Math.PI) / 180;
    return (2 * Math.tan(fov / 2)) / Math.max(200, G.hud?.glassAt?.h || G.canvas.clientHeight);
  }

  /** He has turned the view a good way this look (slides, glides, taps' turns): once per look for the coach (`lookPan`). */
  _pannedSome() { if (!this.panCounted && this.panned > PANNED) { this.panCounted = true; this.game.coach?.done('lookPan'); } }

  /** Turn the glass by this much; past an edge a finger meets a growing resistance (and the edge gives it back). */
  _move(dy, dp) {
    const B = this.game.world.binoc;
    this.panned += Math.hypot(dy, dp);
    this._pannedSome();
    B.yaw = edge(B.yaw, dy, -YAW, YAW);
    B.pitch = edge(B.pitch, dp, PITCH_LO, PITCH_HI);
  }

  /** A finger slid this many pixels: the picture goes along with it, one to one. */
  drag(dx, dy) {
    const B = this.game.world.binoc;
    if (!B || (!dx && !dy)) return;
    const k = this._k();
    this._move(-dx * k, dy * k);
    this.idle = 0;
  }

  /** How many fingers are on the glass now (Game, every step). A finger that comes down catches the view. */
  hold(n) {
    if (n > 0 && !this.fingers) {
      this.vy = this.vp = 0; this.turn = this.pull = null;
      this.help.ang0 = this.help.s?.ang ?? 0;
    }
    if (n > 0) this.idle = 0;
    this.fingers = n;
  }

  /** The finger let go, moving this fast (px/s): the view glides on and slows down. Towards the thing that shows itself: helped home. */
  release(vx, vy) {
    const B = this.game.world.binoc;
    this.fingers = 0;
    if (!B) return;
    const k = this._k();
    let gy = -vx * k, gp = vy * k;
    const sp = Math.hypot(gy, gp);
    if (sp > GLIDE_MAX) { gy *= GLIDE_MAX / sp; gp *= GLIDE_MAX / sp; }
    if (sp > GLIDE_STOP * 4) { this.vy = gy; this.vp = gp; }
    const H = this.help;
    if (H.s && this.helping) {
      const [ay, ap] = this._angles(H.s.pos), dy = wrap(ay - B.yaw), dp = ap - B.pitch, d = Math.hypot(dy, dp);
      const towards = sp > GLIDE_STOP * 4 && (gy * dy + gp * dp) / (Math.hypot(gy, gp) * d || 1) > 0.5;
      H.toward = towards || (H.s.ang ?? 9) < H.ang0 - 0.005; // (a slide that brought it nearer counts too)
      if (towards) { this.pull = H.s; this.pullT = 2.5; }
    }
  }

  /** A tap at (x, y) on the screen: the view turns there – to the thing tapped, or to the thing that shows itself when the tap is on its side. */
  tap(x, y) {
    const G = this.game, B = G.world.binoc, cam = G.camera;
    if (!B || !this.on) return;
    const A = G.hud?.glassAt, w = A?.w || G.canvas.clientWidth, h = A?.h || G.canvas.clientHeight;
    _d.set((x / w) * 2 - 1, -(y / h) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    const fov = (cam.fov * Math.PI) / 180;
    const H = this.help, comet = H.s && this.helping && this.guide.shown && Math.hypot(x - H.x, y - H.y) < 90; // (a tap on the comet: to its thing)
    let go = comet ? H.s : null, gk = 1;
    if (!go) for (const s of this._targets()) { // a thing near the tap (generous: a small child's finger is big)
      _v.copy(s.pos).sub(cam.position);
      const tol = Math.max(fov * 0.12, Math.atan2(s.r, _v.length()) * 1.6), a = _v.angleTo(_d);
      if (a < tol && a / tol < gk && this._visible(s)) { go = s; gk = a / tol; }
    }
    if (!go && H.s && this.helping && A) { // a tap on the side of the thing that shows itself: there it goes
      const ox = x - A.cx, oy = y - A.y, o = Math.hypot(ox, oy);
      if (o > 0 && (ox * H.dx + oy * H.dy) / o > 0.6) go = H.s;
    }
    if (go === H.s && go) H.toward = true;
    this.vy = this.vp = 0; this.pull = null;
    this.turn = go ? { s: go, yaw: 0, pitch: 0, t: 3 } : { s: null, yaw: Math.atan2(_d.x, -_d.z), pitch: Math.atan2(_d.y, Math.hypot(_d.x, _d.z)), t: 3 };
    this.idle = 0;
  }

  /** f > 1 comes closer. */
  zoom(f) {
    const B = this.game.world.binoc;
    if (!B || !(f > 0)) return;
    B.fov = clamp(B.fov / f, FOV_MIN, FOV_MAX);
    this.idle = 0;
  }

  /**
   * The first looks, for the hints (the pointing hand, a swipe demo: another module may read this). on: the help is
   * still on (fewer than three own finds); target: the id of the thing that shows itself now (or null); x, y: where
   * the comet is on the screen (px); off: the thing is outside the glass (the comet waits at its edge); dx, dy: the
   * way to it from the middle of the glass (a unit vector on the screen; the VIEW goes that way when the finger
   * slides the other way, or when he taps on that side); finds: own finds so far.
   */
  firstLookHelp() {
    const H = this.help;
    return { on: this.on && this.helping, target: (this.helping && H.s?.id) || null, x: H.x, y: H.y, off: H.off, dx: H.dx, dy: H.dy, finds: this.game.coach?.n('lookFind') ?? 0 };
  }

  /** For the hints: where on the screen the thing that shows itself is pointed out (the comet, px), or null when none shows now. */
  hintTarget() {
    const H = this.help;
    return this.on && this.helping && H.s && this.guide.shown && this.guide.burstT < 0 ? { x: H.x, y: H.y, off: H.off, dx: H.dx, dy: H.dy, id: H.s.id } : null;
  }

  /** Everything that can be found: the far sights and every dinosaur in the park (the list a few times a second, the dinosaurs' places every frame). */
  _targets() {
    const G = this.game;
    if (!this.list || this.clock >= this.listT) {
      this.listT = this.clock + 0.25;
      const out = this.list = [];
      for (const s of G.sights.all()) if (s.id !== 'pteranodon' || G.sights.flyer.visible) out.push(s);
      for (const a of G.actors) {
        if (a.removed) continue;
        let e = this.dinos.get(a);
        if (!e) this.dinos.set(a, e = { id: 'dino:' + a.id, actor: a, pos: new V3(), r: 0.5 });
        out.push(e);
      }
      // (Sights.all() makes new entries each time: what the glass is busy with is found again by its id, or is gone)
      const again = (o) => (o ? out.find((x) => x.id === o.id) ?? null : null);
      this.help.s = again(this.help.s); this.pull = again(this.pull);
      if (this.turn?.s) this.turn.s = again(this.turn.s); // (gone: the turn goes on to where it was)
    }
    for (const e of this.list) if (e.actor) { e.actor.centre(e.pos); e.r = Math.max(0.5, e.actor.radius * 1.3); }
    return this.list;
  }

  /** Yaw and pitch that point the glass at p (from where the camera stands). */
  _angles(p) {
    _v.copy(p).sub(this.game.camera.position);
    _ang[0] = Math.atan2(_v.x, -_v.z); _ang[1] = Math.atan2(_v.y, Math.hypot(_v.x, _v.z));
    return _ang;
  }

  /** Turn towards s: by the share k of what is left, or (speed given) at most that many radians this frame. */
  _aimAt(s, k, speed = Infinity) {
    const B = this.game.world.binoc, [ay, ap] = this._angles(s.pos);
    const dy = clamp(wrap(ay - B.yaw), -0.5, 0.5) * k, dp = clamp(ap - B.pitch, -0.5, 0.5) * k;
    const f = Math.min(1, speed / (Math.hypot(dy, dp) || 1));
    B.yaw = clamp(B.yaw + dy * f, -YAW, YAW);
    B.pitch = clamp(B.pitch + dp * f, PITCH_LO, PITCH_HI);
  }

  /**
   * Is it really in sight? A tree, a rock, a hill, a decoration or another dinosaur may stand in
   * front of it: then it is not "found", however long the glass rests on the spot (issue #25).
   * Seven lines of sight (the middle and six points around it): two that are free are enough,
   * the way a child sees a turtle that is half behind a fern. Cheap, and asked at most five
   * times a second for one thing.
   */
  _visible(s) {
    if (s.sky) return true;
    const hit = this.seen.get(s.id);
    if (hit && this.clock - hit.t < 0.2) return hit.ok;
    const G = this.game, from = G.camera.position, k = s.r * 0.55;
    _r.setFromMatrixColumn(G.camera.matrixWorld, 0);
    let free = 0;
    for (const [dx, dy] of AROUND) {
      _p.copy(s.pos).addScaledVector(_r, dx * k); _p.y += dy * k;
      if (_p.y > 0.02 && clearLine(G, from, _p, true, s.actor ?? null) && ++free === 2) break;
    }
    const ok = free >= 2;
    if (hit) { hit.t = this.clock; hit.ok = ok; } else this.seen.set(s.id, { t: this.clock, ok });
    return ok;
  }

  update(dt) {
    const G = this.game, W = G.world, B = W.binoc;
    if (!this.on || !B) return;
    this.clock += dt;
    const held = this.fingers > 0;
    // the view moves by itself only when no finger holds it: a tap's turn, a flick's glide; then the edges give back
    if (held) this.idle = 0;
    else if (this.turn) { this._turnStep(dt); this.idle = 0; }
    else if (this.vy || this.vp) this.idle = 0; // (the glide itself moves below, once it is known what is near the middle)
    else this.idle += dt;
    if (!held) this._edges(dt);

    const cam = G.camera;
    cam.getWorldDirection(_d);
    const fov = (B.fov * Math.PI) / 180;
    const targets = this._targets();
    let best = null, bk = 1;
    for (const s of targets) {
      _v.copy(s.pos).sub(cam.position);
      const dist = _v.length();
      s.ang = _v.angleTo(_d);
      s.dist = dist;
      const tol = Math.max(fov * 0.2, Math.atan2(s.r, dist) * 0.9);
      // the nearest to the middle that can actually be seen
      if (s.ang < tol && s.ang / tol < bk && this._visible(s)) { best = s; bk = s.ang / tol; }
    }
    if (best && this.aim === best.id) this.aimT += dt; else { this.aim = best?.id ?? null; this.aimT = 0; }
    if (best && this.aimT > FIND_TIME) this._found(best);
    if (!held && !this.turn && (this.vy || this.vp)) this._glide(dt, best, fov);
    const still = !held && !this.turn && !this.vy && !this.vp;

    const H = this.help;
    if (this.helping) this._help(dt, targets, fov); else this.guide.idle(dt); // (the last find's burst flies on, then it is gone)
    if (still && H.s && H.toward && this.helping && H.s.ang < this._home(fov) && this.idle > 0.15) {
      // he swiped or tapped towards the thing that shows itself and brought it most of the way: the glass helps it home, gently
      this._aimAt(H.s, Math.min(1, dt * 2.5));
    } else if (still && this.idle > DRIFT_AFTER && !(best && this.aimT < DRIFT_STAY)) {
      // nobody has steered for a good while: drift, very slowly, towards the nearest thing not seen yet (on the first
      // looks: the thing that shows itself). Easy things first, then the medium ones; the hard ones are never shown:
      // those are his to find.
      let next = this.helping && H.s && !this.toured.has(H.s.id) ? H.s : null;
      const lv = (s) => s.level ?? 1;
      if (!next) for (const s of targets) {
        if (this.toured.has(s.id) || lv(s) > 2 || (next && (lv(s) > lv(next) || (lv(s) === lv(next) && s.ang >= next.ang)))) continue;
        if (this._visible(s)) next = s;
      }
      if (!next) { this.toured.clear(); return; }
      this._aimAt(next, 1, DRIFT_SPEED * dt);
    } else if (still && best && this.idle > 0.35) {
      // he brought it to the middle himself: steady it a little while it is being recognised, then hold on to it (it may walk or fly on)
      this._aimAt(best, Math.min(1, dt * (this.aimT > FIND_TIME ? 3 : 1.2)));
    }
  }

  /** A tap's turn: eases to the spot (or follows the thing) and ends there; the steadying holds a thing from then on. */
  _turnStep(dt) {
    const T = this.turn, B = this.game.world.binoc;
    if (T.s) [T.yaw, T.pitch] = this._angles(T.s.pos);
    const ty = clamp(T.yaw, -YAW, YAW), tp = clamp(T.pitch, PITCH_LO, PITCH_HI);
    const dy = wrap(ty - B.yaw), dp = tp - B.pitch, d = Math.hypot(dy, dp);
    T.t -= dt;
    if (d < 0.003 || T.t < 0) { this.turn = null; return; }
    const step = Math.min(d * (1 - Math.exp(-dt * 6)), TURN_SPEED * dt) / d;
    this.panned += d * step;
    this._pannedSome();
    B.yaw += dy * step; B.pitch += dp * step;
  }

  /** How near the middle the thing that shows itself must be before a swipe towards it is helped home (radians). */
  _home(fov) { return clamp(HOME_SHARE * (this.help.ang0 || 0), fov * HOME_MIN, fov * HOME_MAX); }

  /** A flick's glide: it slows down; it catches on something near the middle; a swipe towards the thing that shows itself is steered home over the last stretch. */
  _glide(dt, best, fov) {
    const B = this.game.world.binoc;
    let f = Math.exp(-dt / GLIDE_T);
    let P = this.pull, d = 0, dy = 0, dp = 0;
    if (P && (this.pullT -= dt) < 0) P = this.pull = null;
    if (P) {
      const [ay, ap] = this._angles(P.pos); dy = wrap(ay - B.yaw); dp = ap - B.pitch; d = Math.hypot(dy, dp);
      if (d > this._home(fov)) P = null; // (still far: the glide is his own, it slows down as any other)
    }
    if (P) {
      if (d < fov * 0.12) { this.pull = null; this.vy = this.vp = 0; return; } // home: the glass's own steadying takes it from here
      const sp = Math.min(Math.max(Math.hypot(this.vy, this.vp), 0.5), d * 3), k = 1 - Math.exp(-dt * 4);
      this.vy += ((dy / d) * sp - this.vy) * k; this.vp += ((dp / d) * sp - this.vp) * k;
      f = 1;
    } else if (best) f = Math.exp(-dt * 6); // (the glass catches on what comes near its middle)
    this.vy *= f; this.vp *= f;
    this._move(this.vy * dt, this.vp * dt);
    if ((B.yaw >= YAW && this.vy > 0) || (B.yaw <= -YAW && this.vy < 0)) this.vy = 0; // (an edge stops it, softly: see _edges)
    if ((B.pitch >= PITCH_HI && this.vp > 0) || (B.pitch <= PITCH_LO && this.vp < 0)) this.vp = 0;
    if (Math.hypot(this.vy, this.vp) < GLIDE_STOP) this.vy = this.vp = 0;
  }

  /** Pushed past an edge: it springs back once the finger lets go. */
  _edges(dt) {
    const B = this.game.world.binoc, k = Math.exp(-dt * 9);
    if (B.yaw > YAW) B.yaw = YAW + (B.yaw - YAW) * k; else if (B.yaw < -YAW) B.yaw = -YAW + (B.yaw + YAW) * k;
    if (B.pitch > PITCH_HI) B.pitch = PITCH_HI + (B.pitch - PITCH_HI) * k; else if (B.pitch < PITCH_LO) B.pitch = PITCH_LO + (B.pitch - PITCH_LO) * k;
  }

  /**
   * The first looks (#136): a little while after the glass comes up, an easy thing that can be seen from here shows
   * itself – the nearest to where he looks, one he has never found first (its first find pays a star). The comet
   * flies to it from the middle of the glass and circles it, or waits at the edge of the glass on its side.
   */
  _help(dt, targets, fov) {
    const H = this.help;
    if (H.s) {
      if (!this._visible(H.s)) { if ((H.lost += dt) > 2) H.s = null; } else H.lost = 0;
      if (!H.s) H.wait = 0.5;
    }
    if (!H.s && (H.wait -= dt) <= 0) {
      const F = this.game.save.found ?? [];
      let pick = null, ps = 1e9;
      for (const lv of [1, 2]) {
        for (const s of targets) {
          if (s.actor || (s.level ?? 1) !== lv || this.toured.has(s.id) || s.ang === undefined) continue;
          const score = s.ang + (F.includes(s.id) ? 0.6 : 0);
          if (score < ps && this._visible(s)) { pick = s; ps = score; }
        }
        if (pick) break;
      }
      if (pick) { H.s = pick; H.t = 0; H.lost = 0; H.toward = false; H.ang0 = pick.ang; this.guide.start(); }
      else H.wait = 1;
    }
    if (!H.s) { this.guide.idle(dt); return; }
    H.t += dt;
    this.guide.show(dt, H, fov);
  }

  /** Something has been in the middle of the glass long enough. */
  _found(s) {
    const G = this.game, now = G.time;
    this.toured.add(s.id);
    if (now - (this.said.get(s.id) ?? -1e9) < 12) return;
    this.said.set(s.id, now);
    // a star only for looking yourself (not for what the wandering view happens to pass), and not too often. The first
    // find of a thing is its event and always pays; finding it again is free play, under the park's one star per 30 s
    // (FREE_STAR), so panning round more and more sights cannot pay more than answering wishes (#112 §4)
    const F = G.save.found, first = !!F && !F.includes(s.id) && !s.actor;
    let pay = (first || this.idle < DRIFT_AFTER) && now - (this.paid.get(s.id) ?? -1e9) > 180; // (a first find pays also when the drifting view found it: it is found for good, #109 review)
    if (pay && !first && !s.actor) { if (G.freeStarT > 0) pay = false; else G.freeStarT = FREE_STAR; } // (a dinosaur's star goes through the same clock in Actor.reward)
    if (pay) this.paid.set(s.id, now);
    G.hud.pingGlass();
    const scale = s.dist * ((G.world.binoc.fov * Math.PI) / 180); // (sized for the glass, not for the park)
    G.fx.sparkle(s.pos, 8, scale * 0.075);
    const a = s.actor;
    if (a) { // a dinosaur notices it is being watched
      G.audio.sfx('star', { gain: 0.7 });
      G.select(a, true);
      G.ringT = 0;
      if (!a.asleep && !a.busy && !a.script && !a.data.ouch) { a.stop(); a.setState('idle'); a.idleFor = 2.6; a.faceCamera(); a.play('wave', true); }
      else if (a.asleep) G.fx.zzz(a.bubbleAnchor());
      if (pay) a.reward('spot', 1, 180); // (free play: under the park's one-star-per-30-s clock like every other, FREE_STAR)
      return;
    }
    // his own find on the first looks (not one the drifting view brought): it counts towards the end of the help (#136)
    const H = this.help, own = this.helping && this.idle < DRIFT_AFTER;
    if (own) {
      G.coach.done('lookFind'); G.persistSoon();
      if (H.s === s) this.guide.burst();
      H.s = null; H.wait = HELP_AGAIN; this.pull = null;
      if (G.coach.n('lookFind') >= HELP_FINDS) this.helping = false;
    }
    // a clear "you found it!": a ta-da and a shower of stars for a first find (and for his own finds while he learns)
    if (first || own) {
      G.audio.sfx('hatch', { gain: 0.55 });
      const u = (scale * 0.075) / 0.4;
      G.fx.burst('star', s.pos, 7, { speed: 1.8 * u, up: 2.4 * u, gravity: -5 * u, life: 1.2, size: 0.42 * u, spin: 4 });
    } else G.audio.sfx('star', { gain: 0.7 });
    // remembered for good (a page of things found can be made from this one day); a later sight's twinkle goes (#109)
    if (first) { F.push(s.id); G.persistSoon(); G.fx.sparkle(s.pos, 10, scale * 0.11); G.hud.refreshNew(); }
    const name = t('sight_' + s.id), full = `${name}. ${t('sightfact_' + s.id)}`;
    G.hud.showSight(name, full);
    if (this.told.has(s.id)) G.speech.say(name); else { this.told.add(s.id); G.speech.say(full); }
    if (pay) G.giveStar(s.pos);
  }
}

/**
 * The comet that shows a thing on the first looks: a bright star and a trail of smaller ones, drawn over the glass
 * (`.seek` in the HUD's glass). Plain elements moved with transforms only (no layout, no repaint of the glass), and
 * only while it shows.
 */
class Guide {
  constructor(game) {
    this.game = game;
    this.el = null; this.sparks = []; this.ring = null;
    this.trail = new Float32Array(SPARKS * 2); this.trailT = 0;
    this.hx = 0; this.hy = 0; this._edgeAt = 0; this.burstT = -1; this.bx = 0; this.by = 0; this.shown = false;
  }

  _make() {
    const hud = this.game.hud;
    if (this.el || !hud?.glass) return !!this.el;
    const el = this.el = document.createElement('div');
    el.className = 'seek';
    el.innerHTML = '<div class="ring"><i></i></div>' + `<b>${svgIcon('star')}</b>`.repeat(SPARKS);
    hud.glass.append(el);
    this.ring = el.firstChild; this.sparks = [...el.querySelectorAll('b')];
    return true;
  }

  hide() { if (this.el && this.shown) { this.el.style.display = 'none'; this.shown = false; } this.burstT = -1; }

  /** A new thing shows itself: the comet starts in the middle of the glass. */
  start() {
    const A = this.game.hud?.glassAt;
    if (!A) return;
    this.hx = A.cx; this.hy = A.y;
    for (let i = 0; i < SPARKS; i++) { this.trail[i * 2] = this.hx; this.trail[i * 2 + 1] = this.hy; }
  }

  /** Nothing shows itself right now (between two, or after a find): only a burst that is still flying. */
  idle(dt) {
    if (this.burstT < 0) { this.hide(); return; }
    this._burst(dt);
  }

  /** The find of the thing it showed: the sparks fly apart. */
  burst() { this.burstT = 0; this.bx = this.hx; this.by = this.hy; }

  _burst(dt) {
    if (!this._make()) return;
    const p = (this.burstT += dt) / 0.8;
    if (p >= 1) { this.hide(); return; }
    if (!this.shown) { this.el.style.display = 'block'; this.shown = true; }
    this.ring.style.opacity = '0';
    for (let i = 0; i < SPARKS; i++) {
      const a = (i / SPARKS) * Math.PI * 2, r = 20 + 170 * (1 - (1 - p) * (1 - p));
      const s = this.sparks[i].style;
      s.transform = `translate(${(this.bx + Math.cos(a) * r).toFixed(1)}px,${(this.by + Math.sin(a) * r).toFixed(1)}px) scale(${(1.1 - p * 0.5).toFixed(2)})`;
      s.opacity = (1 - p).toFixed(2);
    }
  }

  /** Where the thing is on the screen, and where the comet goes: round it in the glass, or at the glass's edge on its side. */
  show(dt, H, fov) {
    const G = this.game, A = G.hud?.glassAt, cam = G.camera, s = H.s;
    if (!A || !this._make()) return;
    if (this.burstT >= 0) { this._burst(dt); return; }
    // the thing in the camera's own space: in front (z < 0) it has a place on the screen
    _p.copy(s.pos).applyMatrix4(cam.matrixWorldInverse);
    const f = A.h / 2 / Math.tan(((cam.fov || 13) * Math.PI) / 360);
    let tx, ty, front = _p.z < -0.01;
    if (front) { tx = A.w / 2 + (_p.x / -_p.z) * f; ty = A.h / 2 - (_p.y / -_p.z) * f; }
    else { const n = Math.hypot(_p.x, _p.y) || 1; tx = A.cx + (_p.x / n) * 1e4; ty = A.y - (_p.y / n) * 1e4; }
    let ox = tx - A.cx, oy = ty - A.y;
    const o = Math.hypot(ox, oy) || 1;
    H.dx = ox / o; H.dy = oy / o;
    const R = clamp((Math.atan2(s.r, s.dist || 1) * f) * 1.25, 30, 130), m = A.r * 0.2;
    H.off = !(front && inGlass(A, tx, ty, m));
    let gx, gy;
    const T = H.t;
    if (!H.off) { // round and round the thing
      gx = tx + Math.cos(T * 4) * R; gy = ty + Math.sin(T * 4) * R * 0.8;
    } else { // at the edge of the glass on its side, darting out towards it: "this way!"
      let lo = 0, hi = Math.min(o, 4 * A.r);
      for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (inGlass(A, A.cx + H.dx * mid, A.y + H.dy * mid, m)) lo = mid; else hi = mid; }
      this._edgeAt = lo;
      const bob = 46 * (1 - Math.abs(Math.sin(T * 3)));
      gx = A.cx + H.dx * (lo - bob); gy = A.y + H.dy * (lo - bob);
    }
    // the head flies there (from the middle of the glass, when it is new), the trail follows the head
    const k = 1 - Math.exp(-dt * (T < 1.2 ? 5 : 12));
    this.hx += (gx - this.hx) * k; this.hy += (gy - this.hy) * k;
    H.x = this.hx; H.y = this.hy;
    if ((this.trailT -= dt) <= 0) {
      this.trailT = 0.045;
      this.trail.copyWithin(2, 0, (SPARKS - 1) * 2);
    }
    this.trail[0] = this.hx; this.trail[1] = this.hy;
    if (!this.shown) { this.el.style.display = 'block'; this.shown = true; }
    const fade = Math.min(1, T * 2);
    for (let i = 0; i < SPARKS; i++) {
      const st = this.sparks[i].style, sc = (1 - i / SPARKS) * (i ? 0.75 : 1.05) * (1 + (i ? 0 : 0.12 * Math.sin(T * 9)));
      st.transform = `translate(${this.trail[i * 2].toFixed(1)}px,${this.trail[i * 2 + 1].toFixed(1)}px) scale(${sc.toFixed(2)}) rotate(${((T * 90 + i * 25) % 360).toFixed(0)}deg)`;
      st.opacity = (fade * (1 - i / (SPARKS + 1))).toFixed(2);
    }
    const rs = this.ring.style;
    // (the ring: round the thing in the glass; at the edge, round the comet's resting point, so the spot shows from afar)
    const rx = H.off ? A.cx + H.dx * this._edgeAt : tx, ry = H.off ? A.y + H.dy * this._edgeAt : ty;
    rs.opacity = (fade * (H.off ? 0.8 : 1)).toFixed(2);
    rs.transform = `translate(${rx.toFixed(1)}px,${ry.toFixed(1)}px) scale(${(H.off ? 0.85 : R / 50).toFixed(3)})`;
  }
}

/** One step past an edge goes only part of the way, less the further past it is (a soft edge); back in goes freely. */
function edge(x, d, lo, hi) {
  if (d > 0 && x + d > hi) { const from = Math.max(x, hi); return from + (x + d - from) * 0.4 * Math.max(0, 1 - (from - hi) / GIVE); }
  if (d < 0 && x + d < lo) { const from = Math.min(x, lo); return from + (x + d - from) * 0.4 * Math.max(0, 1 - (lo - from) / GIVE); }
  return x + d;
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Is the screen point inside one of the glass's round windows, at least m from its rim? */
const inGlass = (A, x, y, m) => Math.hypot(x - A.x1, y - A.y) < A.r - m || Math.hypot(x - A.x2, y - A.y) < A.r - m;

const _v = new V3(), _d = new V3(), _r = new V3(), _p = new V3(), _ang = [0, 0];
const AROUND = [[0, 0], [0, 1], [1, 0], [-1, 0], [0.75, 0.75], [-0.75, 0.75], [0, -1]]; // (more of them high up: what hides things stands on the ground)
