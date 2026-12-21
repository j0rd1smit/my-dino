// Coach: the one owner of the pointing hand (#133, notes/design.md "Hints without words").
//
// Every hint in the game is a *cue* of a *skill*: "tap the food tile", "stroke this one", "open the
// box". A cue is offered by the place in the game that knows its reason (a wish acting out, a pile
// lying there, a button arriving), and the coach decides whether and when it is drawn:
//
//  - one hand at a time, the most important cue first (`prio`), never two;
//  - only when its target is really drawn: full size (not still popping in at scale 0), on the
//    screen, and on top (nothing covers it: `elementFromPoint`);
//  - re-aimed every frame (a dinosaur walks, a gift box settles, the camera glides);
//  - never in a big moment (a present's scene, growing up, a trip), never under a sheet.
//
// The hand itself is drawn by the HUD (`Hud.handShow` / `handMove` / `handHide`); the cues decide
// nothing about how it looks beyond the gesture: tap (from above), side (from the left, at a tile of
// the rail), rub (side to side over a dinosaur), glide (press at `from`, move to `at`, tap there) and
// swipe (press at `from`, slide to `at`, twice).
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const _v = new V3();

/** How long each gesture shows (seconds). */
const SECS = { tap: 2.6, side: 2.6, rub: 3.4, glide: 3.2, swipe: 2.8 };

export class Coach {
  constructor(game) {
    this.game = game;
    this.offers = new Map(); // key → cue offered and not yet shown (it waits `ttl` seconds for its chance)
    this.cur = null;         // the cue on screen: { …cue, t, seen, lost }
    this.clock = 0;
    this.endAt = -1e9;       // when the last cue ended (cues keep a short distance apart)
    this.log = [];           // the last shows, for the tests: { t, skill, key, gesture, x, y }
    this.stats = { secs: 0, perMin: [], bySkill: {} }; // seconds the hand was visible (tools/pace.mjs)
  }

  /** The cue on screen ({ skill, key }) or null. */
  get showing() { return this.cur ? { skill: this.cur.skill, key: this.cur.key } : null; }

  /**
   * A reason for a cue is on screen now. `cue`: { key?, at, from?, gesture?, secs?, ttl?, prio?, onShow? }.
   * Offering the same key again refreshes it (a reason that lasts can offer every frame). It is tried
   * at once (so a caller that reads `showing` right after sees it), else on the next frames, until
   * `ttl` runs out.
   */
  offer(skill, cue) {
    const key = cue.key ?? skill;
    if (this.cur?.key === key) { this.cur.at = cue.at; if (cue.from) this.cur.from = cue.from; return true; }
    const c = { skill, key, gesture: 'tap', prio: 50, ttl: 3, ...cue, age: 0 };
    this.offers.set(key, c);
    return this._try();
  }

  /** The thing a cue showed has been done (or its reason went): the hand goes. skill null: whatever shows. */
  hide(skill = null) {
    for (const [k, c] of this.offers) if (!skill || c.skill === skill) this.offers.delete(k); // (the waiting ones go too: the child did something)
    if (this.cur && (!skill || this.cur.skill === skill)) this._end();
  }

  /** Nothing may show now (a big moment, a sheet, a carried decoration …). */
  _blocked(c) {
    const G = this.game, H = G.hud;
    if (!G.started || G.mode === 'intro' || G.mode === 'reward' || G.rewards?.active || G.growShow || G.travelling) return true;
    if (H.root.dataset.carry) return true;
    if (!H.overlay.classList.contains('hidden') && !c?.over) return true;
    if (G.night && !c?.night) return true;
    return false;
  }

  _try() {
    if (this.cur || !this.offers.size) return !!this.cur;
    let best = null, bp = null;
    for (const c of this.offers.values()) {
      if (this._blocked(c) || (c.when && !c.when())) continue;
      if (best && c.prio <= best.prio) continue;
      const p = this._aim(c);
      if (!p) continue;
      best = c; bp = p;
    }
    if (!best) return false;
    this.offers.delete(best.key);
    this._show(best, bp);
    return true;
  }

  _show(c, p) {
    const G = this.game, secs = c.secs ?? SECS[c.gesture] ?? 2.6;
    this.cur = { ...c, t: 0, secs, lost: 0 };
    G.hud.handShow(c.gesture, !!c.over);
    this._place(p);
    this.log.push({ t: +this.clock.toFixed(2), skill: c.skill, key: c.key, gesture: c.gesture, x: Math.round(p.x), y: Math.round(p.y) });
    if (this.log.length > 200) this.log.shift();
    (this.stats.bySkill[c.skill] ??= { shows: 0, secs: 0 }).shows++;
    c.onShow?.();
  }

  _end() {
    this.cur = null;
    this.endAt = this.clock;
    this.game.hud.handHide();
  }

  update(dt) {
    this.clock += dt;
    for (const [k, c] of this.offers) if ((c.age += dt) > c.ttl) this.offers.delete(k);
    const C = this.cur;
    if (C) {
      C.t += dt;
      const p = !this._blocked(C) && (!C.when || C.when()) ? this._aim(C) : null;
      if (p) { C.lost = 0; this._place(p); } else C.lost += dt;
      if (C.t >= C.secs || C.lost > 0.5 || (C.lost > 0 && this._blocked(C))) this._end();
      else {
        const m = Math.floor(this.clock / 60), S = this.stats;
        S.secs += dt; S.perMin[m] = (S.perMin[m] ?? 0) + dt;
        (S.bySkill[C.skill] ??= { shows: 0, secs: 0 }).secs += dt;
      }
      return;
    }
    if (this.clock - this.endAt < 0.4) return; // (two hands never run into each other)
    this._try();
  }

  // ------------------------------------------------------------ aiming
  /** Where the hand goes for this cue now ({ x, y, ax, ay } for a glide or swipe), or null: not drawable now. */
  _aim(c) {
    const at = this._point(c.at, c.gesture);
    if (!at) return null;
    if (c.gesture === 'glide' || c.gesture === 'swipe') {
      const from = this._point(c.from, 'tap');
      if (!from) return null;
      return { x: at.x, y: at.y, fx: from.x, fy: from.y };
    }
    return at;
  }

  /**
   * A target on the screen: an element (drawn full size, on the screen, nothing over it), a dinosaur
   * ({ actor, part }), a spot in the world ({ world: V3 | () => V3 }), or a function giving { x, y } or null.
   */
  _point(t, gesture) {
    if (!t) return null;
    if (typeof t === 'function') return t() ?? null;
    if (t instanceof Element) return this._elPoint(t, gesture);
    if (t.el) return this._elPoint(t.el, gesture, t.dy);
    if (t.sel) { const e = document.querySelector(t.sel); return e ? this._elPoint(e, gesture, t.dy) : null; } // (built anew now and then: found each frame; dy: how far down the tap lands, 0 = its top edge)
    if (t.actor) return this._actorPoint(t.actor, t.part);
    if (t.world) return this._worldPoint(typeof t.world === 'function' ? t.world() : t.world);
    if (t.x != null) return t;
    return null;
  }

  /** Is this element drawn as laid out, on the screen, and on top? Then the spot the hand points at. */
  _elPoint(el, gesture, dy = 0) {
    if (!el.isConnected || el.hidden) return null;
    const r = el.getBoundingClientRect();
    // still popping in (an `arrive` from scale 0), or squashed by an animation: wait until it stands at its own size
    if (!r.width || r.width < el.offsetWidth * 0.8) return null;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.5) return null;
    const W = innerWidth, H = innerHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > W || cy > H) return null;
    const top = document.elementFromPoint(cx, cy);
    if (top && top !== el && !el.contains(top)) return null; // (a pocket, a sheet or another button lies over it)
    if (this._underPocket(cx, cy, el)) return null;
    if (gesture === 'side') return { x: r.left, y: cy };
    if (gesture === 'rub' || gesture === 'glide' || gesture === 'swipe') return { x: cx, y: cy };
    const y = r.top + r.height * dy;
    return { x: cx, y, up: y < Math.min(84, H * 0.1) };
  }

  /** A spot in the world, if it is on the screen and nothing of the HUD lies over it. */
  _worldPoint(w) {
    if (!w) return null;
    const G = this.game, p = _v.copy(w).project(G.camera);
    if (p.z > 1 || Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98) return null;
    const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
    const top = document.elementFromPoint(x, y);
    if (top && top !== G.canvas) return null;
    if (this._underPocket(x, y)) return null;
    return { x, y };
  }

  /** The open pocket lets taps through between its things (they reach the park and fold it), so `elementFromPoint`
   *  sees the park there; but to the eye it covers what lies behind it. */
  _underPocket(x, y, el = null) {
    const P = this.game.hud?.pocket;
    if (!P || P.classList.contains('hidden') || (el && P.contains(el))) return false;
    const r = P.getBoundingClientRect(), cs = getComputedStyle(P);
    if (cs.visibility === 'hidden' || +cs.opacity < 0.5) return false; // (folded away in the binoculars, a carried decoration)
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  /** A dinosaur: its middle, else its head, else a little to either side of the middle (the first that can be seen). */
  _actorPoint(a, part = 'centre') {
    if (!a || a.removed) return null;
    const tries = part === 'head' ? [a.bubbleAnchor()] : [a.centre(new V3()), a.bubbleAnchor()];
    if (part !== 'head') { const c = a.centre(new V3()), r = (a.radius ?? 0.5) * 0.6; tries.push(c.clone().setX(c.x - r), c.clone().setX(c.x + r)); }
    for (const w of tries) { const p = this._worldPoint(w); if (p) return p; }
    return null;
  }

  _place(p) {
    const H = this.game.hud, C = this.cur;
    if (C.gesture === 'glide' || C.gesture === 'swipe') {
      // the hand travels from `from` to `at` (in JS: a dinosaur can walk on while it does)
      const k = C.gesture === 'glide' ? glideK(C.t) : swipeK(C.t);
      H.handMove(p.fx + (p.x - p.fx) * k.u, p.fy + (p.y - p.fy) * k.u - k.arc * Math.min(120, Math.hypot(p.x - p.fx, p.y - p.fy) * 0.25), k.press);
    } else H.handMove(p.x, p.y, false, p.up);
  }
}

/** A glide: press at the start (0.4 s), move along a low arc (1 s), tap at the end. u: share of the way. */
function glideK(t) {
  if (t < 0.4) return { u: 0, arc: 0, press: true };
  if (t < 1.4) { const s = (t - 0.4) / 1; const u = s * s * (3 - 2 * s); return { u, arc: Math.sin(u * Math.PI), press: true }; }
  return { u: 1, arc: 0, press: false };
}
/** A swipe: press, slide (0.8 s), lift and come back, twice. */
function swipeK(t) {
  const s = (t % 1.4);
  if (s < 0.3) return { u: 0, arc: 0, press: true };
  if (s < 1.1) { const q = (s - 0.3) / 0.8; return { u: q * q * (3 - 2 * q), arc: 0, press: true }; }
  return { u: 1, arc: 0, press: false };
}
