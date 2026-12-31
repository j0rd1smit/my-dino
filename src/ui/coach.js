// Coach: the one owner of the pointing hand (#133, notes/design.md "Hints without words").
//
// Every hint in the game is a *cue* of a *skill*: "tap the food tile", "stroke this one", "open the
// box". The coach decides whether and when a cue is drawn:
//
//  - a hand repeats, calmly, while its reason is on screen (a wish open, a pile lying there, a new
//    button glowing): soon the first time, then further apart (GAPS), until he has DONE the thing
//    himself a few times (`save.learn[skill]` ≥ SKILLS[skill].need); then never again;
//  - one hand at a time, the most important first (`prio`), 3 s apart, at most BUDGET seconds of hand
//    in any minute and SESSION_CAP shows of one skill per visit (it is not working: it rests);
//  - only when its target is really drawn: full size (not still popping in at scale 0), on the
//    screen, on top (nothing covers it); re-aimed every frame (a dinosaur walks, the camera glides);
//  - never in a big moment (a present's scene, growing up, a trip), never under a sheet, never while
//    his finger is on the screen (he is busy), except the next step of a move he is in the middle of;
//  - one new thing at a time: while a thing the hand has shown this visit is not learned and its reason is
//    still on screen (the box waits, the hungry one still asks), the hand shows nothing he has never done
//    (`_focus`); a new button keeps glowing meanwhile and gets its hand once that is done or gone.
//
// Reasons come two ways: the CUES below look at the game every frame (wishes, the present, a pile,
// a new button …), and a place in the game that knows a one-off reason calls `offer()` (a visitor
// lands, a trip into a place with room). What counts as done is reported with `done(skill)` from the
// game's own paths (give, useItem, pet, openVisit …), so tools/pace.mjs's bot learns like a child.
//
// The hand itself is drawn by the HUD (`Hud.handShow` / `handMove` / `handHide`); a cue says only its
// gesture: tap (from above), side (from the left, at a tile of the rail), rub (side to side over a
// dinosaur), glide (press at `from`, move to `at`, tap there) and swipe (press at `from`, slide to `at`).
import * as THREE from '../three.js';
import { SKILL_IDS } from '../engine/save.js';

const V3 = THREE.Vector3;
const _v = new V3();

/** How long each gesture shows (seconds). */
const SECS = { tap: 2.6, side: 2.6, rub: 3.4, glide: 3.2, swipe: 2.8 };
/** Seconds before show n of one reason (after the previous show ended; the first: after the reason began). The last repeats. */
const GAPS = [1.5, 8, 15, 25, 40];
const ARRIVE_GAPS = [0, 8, 15, 25, 40];
const BUDGET = 15;      // seconds of hand in any minute, at most
const SESSION_CAP = 15; // shows of one skill in one visit without it being done: it is not working, it rests
const HOLD = 25;        // s: the longest one thing being taught holds a new one back (a pile lies 150 s: it must not keep the moon from him)
const NO_FOCUS = ['poop', 'water']; // chores that clear by themselves: being shown one never holds a new thing back
const APART = 3;        // seconds between two cues (0.6 for the next step of the same move: `move`)
const EXIT_IDLE = 10;   // seconds without a touch in the binoculars, a close-up or the night before the hand shows the way out
const EXIT_GAPS = [0, 8, 15, 25, 40]; // (the wait was the 10 s without a touch: the first one at once)

/**
 * What the hand teaches, and how many times he must do it himself (owner: "2 or 3 times or so"; the harder and less
 * natural the move, the 3). Ids: SKILL_IDS in engine/save.js (the save and the link keep the counts in that order).
 */
export const SKILLS = {
  present: { need: 2, gaps: [1, 6, 10, 15, 20] }, // (the box sparkles every 2.2 s anyway)
  feed: { need: 3 }, pick: { need: 3 }, toys: { need: 2 }, place: { need: 2 }, moon: { need: 2 }, pet: { need: 3 },
  door: { need: 3 }, scrub: { need: 2 }, close: { need: 3 }, look: { need: 2 }, lookPan: { need: 2 }, lookFind: { need: 3 },
  sun: { need: 2 }, poop: { need: 2 }, water: { need: 2 }, seesaw: { need: 2 }, whistle: { need: 2 }, callFace: { need: 2 },
  area: { need: 2 }, nest: { need: 3 }, album: { need: 1 }, ptero: { need: 1 }, plesio: { need: 1 },
  dig: { need: 2, gaps: [0, 5, 8, 12, 16] }, // (who is it's dig: rub the sand away; play test 3: "not clear you need to wipe")
  song: { need: 2, gaps: [0, 5, 8, 12, 16] }, // (copy the song: tap the first stone after the tune; learned after two tunes copied, #195)
  spot: { need: 2, gaps: [0, 8, 12, 16, 24] }, // (spot the difference: tap where they differ, after 5 s of looking; learned after two found, #196)
  card: { need: 2, gaps: [3, 6, 10, 15, 20] }, square: { need: 2, gaps: [1, 6, 10, 15, 20] }, // (memory: his turn of two cards, the hand 3 s into it, learned after two turns; tic-tac-toe: tap a square; the table's first games, #196, #191)
  jigsaw: { need: 2 }, // (the jigsaw: a glide from a piece to its place, until he has dragged two in; #196)
  table: { need: 2 }, // (the games button, with the first game: learned once he has opened the table twice, #191)
  gamePick: { need: 2, gaps: [1.5, 8, 15, 25, 40] }, // (the table's menu: a hand on the new game's picture, until he has started two games from it, #191)
  // the first-game lessons (#191, notes/games/pt3/release.md 3): each learned after two finished games of its own (the table counts them)
  gWhois: { need: 2, gaps: [0, 6, 10, 15, 20] }, // (who is it: in a first round, 5 s after the pictures, the hand taps the right one)
  gHide: { need: 2, gaps: [0, 8, 12, 16, 24] }, // (hide and seek: round 1 of the first game, at 8 s a hand on the most visible hider)
  gTtt: { need: 2, gaps: [4, 8, 12, 16, 24] }, // (tic-tac-toe: two of his in a row and the third free, after 4 s a hand on the third)
  gFour: { need: 2, gaps: [1, 6, 10, 15, 20] }, // (connect four: his first turn the middle column; three in a row, after 4 s the fourth's column)
  gAgain: { need: 2, gaps: [0.6, 6, 30] }, // (memory from rung 2: his pair is another go; at once the hand taps a card, until he has gone again twice himself; owner, 31 Dec 2026. Twice a go again at most, both before the hint ladder's 20 s)
};
/** The hand a game's picture gets on the table's menu the first time it is there, new (#191): that game's own first lesson. */
export const NEW_GAME_SKILL = { memory: 'card', whois: 'gWhois', hide: 'gHide', ttt: 'square', jigsaw: 'jigsaw', spotdiff: 'spot', song: 'song', connect4: 'gFour' };
/** The skill a new button's arrival teaches (Hud.arrive). */
export const ARRIVE_SKILL = { food: 'feed', toys: 'toys', night: 'moon', look: 'look', place: 'place', album: 'album', whistle: 'whistle', dress: 'door', visit: 'door', games: 'table' };

export class Coach {
  constructor(game) {
    this.game = game;
    this.offers = new Map(); // key → cue offered and not yet shown (it waits `ttl` seconds for its chance)
    this.keys = new Map();   // key → { shows, since, endAt, seen }: the back-off of one reason
    this.sess = {};          // skill → shows this visit
    this.doneAt = {};        // skill → clock of the last success counted (a mash counts once)
    this.cur = null;         // the cue on screen: { …cue, t, secs, lost }
    this.clock = 0;
    this.endAt = -1e9;       // when the last cue ended (cues keep a distance apart)
    this.quietT = 0;         // a big moment has just ended: let it settle
    this.finger = false; this.liftAt = -1e9; // a finger on the screen: he is busy
    this.ring = new Float32Array(60); this.ringAt = 0; // seconds of hand in each of the last 60 seconds (the budget)
    this.bigWas = false;
    this.ids = new WeakMap(); this.nextId = 1; // a number per wish (a reason's key)
    this.quietNext = 30;     // a quiet-moment suggestion not before this clock
    this.log = [];           // the last shows, for the tests: { t, skill, key, gesture, x, y }
    this.stats = { secs: 0, perMin: [], bySkill: {} }; // seconds the hand was visible (tools/pace.mjs)
    if (typeof window !== 'undefined') {
      const down = () => { this.finger = true; }, up = () => { if (this.finger) { this.finger = false; this.liftAt = this.clock; } };
      window.addEventListener('pointerdown', down, true);
      window.addEventListener('pointerup', up, true);
      window.addEventListener('pointercancel', up, true);
    }
  }

  /** The cue on screen ({ skill, key }) or null. */
  get showing() { return this.cur ? { skill: this.cur.skill, key: this.cur.key } : null; }

  /** How often he has done it himself. */
  n(skill) { return this.game.save?.learn?.[skill] ?? 0; }
  /** Done often enough: no more hands for it (the quiet beckons stay: the wiggle, the glow, the ringed picture). */
  learned(skill) { return this.n(skill) >= (SKILLS[skill]?.need ?? 2); }

  /**
   * He did it himself (from the game's own paths, never when the game did it for him). At most one count
   * per skill in 1.5 s: a mash of five gives in a second is one.
   */
  done(skill) {
    const G = this.game, S = G.save;
    if (!S || !SKILL_IDS.includes(skill)) return;
    if (this.clock - (this.doneAt[skill] ?? -1e9) < 1.5) return;
    this.doneAt[skill] = this.clock;
    S.learn ??= {};
    S.learn[skill] = Math.min(9, (S.learn[skill] ?? 0) + 1);
    if (this.cur?.skill === skill) this._end();
    for (const [k, c] of this.offers) if (c.skill === skill) this.offers.delete(k);
    G.persistSoon?.();
  }

  /** He asked for it (a tap that can only mean "show me"): this reason's hand comes now, its back-off starts again. A hand
   *  on the screen for something else goes (it went on for its 2.6 s, and the one he asked for came 5.6 s later); not when
   *  the game pokes by itself (tap = false: a wish acting out while a box waits), nor when the one he asked for cannot
   *  come (learned, or resting this visit): then nothing would take its place (the review of the poke fix). */
  poke(skill, key = skill, tap = true) {
    if (tap && this.cur && this.cur.key !== key && !this.learned(skill) && (this.sess[skill] ?? 0) < SESSION_CAP) this._end();
    const K = this.keys.get(key);
    if (K) { K.shows = 0; K.since = this.clock - 99; K.asked = true; } else this.keys.set(key, { shows: 0, since: this.clock - 99, endAt: -1e9, seen: this.clock, asked: true });
    if (tap && this.cur?.key !== key) this.keys.get(key).askedAt = this.clock; // (his tap, not the game's own poke, nor a tap again on the hand already showing)
    this.endAt = Math.min(this.endAt, this.clock - APART);
  }

  /** A big moment ended (or a test wants a clean start): no hand for `sec`. */
  quiet(sec) { this.quietT = Math.max(this.quietT, sec); }

  /** For the tests: no distance to the last cue, no finger, no budget used (each check starts clean). */
  /** He is back after a long time away (the tab was hidden): a new visit, the resting hands may come again (#142 review). */
  newVisit() { this.sess = {}; this.keys.clear(); }

  ready() { this.endAt = -1e9; this.liftAt = -1e9; this.finger = false; this.quietT = 0; this.ring.fill(0); this.keys.clear(); this.sess = {}; }

  /** The grown-ups' "show the hints again": everything is new again. */
  forget() { const S = this.game.save; if (S) S.learn = {}; this.ready(); this.game.persistSoon?.(); }

  /**
   * A reason for a cue is on screen now. `cue`: { key?, at, from?, gesture?, secs?, ttl?, prio?, gaps?, move?, when?,
   * onShow?, over?, night?, mode? }. It belongs to the mode it was offered in
   * (`mode`, default the game's mode now). Offering the same key again keeps it waiting (a reason that lasts offers every frame).
   * It is tried at once (a caller may read `showing` right after), else on the next frames until `ttl` runs out.
   * A learned skill is refused.
   */
  offer(skill, cue) {
    if (!this._want(skill, cue)) return false;
    return this.cur?.key === (cue.key ?? skill) || this._try();
  }

  _want(skill, cue) {
    if (this.learned(skill)) return false;
    const key = cue.key ?? skill;
    let K = this.keys.get(key);
    if (!K) this.keys.set(key, (K = { shows: 0, since: this.clock, endAt: -1e9, seen: this.clock }));
    K.seen = this.clock;
    if (this.cur?.key === key) { this.cur.at = cue.at; if (cue.from) this.cur.from = cue.from; return true; }
    const was = this.offers.get(key);
    this.offers.set(key, { skill, key, gesture: 'tap', prio: 50, ttl: 3, mode: this.game.mode, ...cue, age: 0, born: was?.born ?? this.clock }); // (made in this mode: shown in it only)
    return true;
  }

  /** The thing a cue showed has been done (or its reason went): the hand goes. skill null: whatever shows. */
  hide(skill = null) {
    for (const [k, c] of this.offers) if (!skill || c.skill === skill) this.offers.delete(k); // (the waiting ones go too: the child did something)
    if (this.cur && (!skill || this.cur.skill === skill)) this._end();
  }

  /** A big moment: everybody watches, no hand at all. */
  _big() {
    const G = this.game;
    return G.mode === 'intro' || G.mode === 'reward' || !G.director.free('coach');
  }

  /** Nothing may show now (a big moment, a sheet, a carried decoration, time standing still …). */
  _blocked(c) {
    const G = this.game, H = G.hud;
    if (this._big() || G.still) return true;
    if (c?.mode && c.mode !== G.mode) return true; // (a park cue still waiting, or on screen, when he opens the binoculars or a close-up: not there)
    if (H.root.dataset.carry) return true;
    if (!H.overlay.classList.contains('hidden') && !c?.over) return true;
    if (G.night && !c?.night) return true;
    return false;
  }

  /** May this cue start now (its own back-off, the distance to the last cue, the budget, his finger)? */
  _due(c) {
    if (this.learned(c.skill) || (this.sess[c.skill] ?? 0) >= SESSION_CAP) return false;
    const K = this.keys.get(c.key), gaps = c.gaps ?? SKILLS[c.skill]?.gaps ?? GAPS;
    if (K && this.clock - (K.shows ? K.endAt : K.since) < gaps[Math.min(K.shows, gaps.length - 1)]) return false;
    if (this.clock - this.endAt < (c.move ? 0.6 : APART)) return false;
    if (this.finger || this.clock - this.liftAt < (c.move ? 0.5 : 1)) return false;
    if (c.move) return true; // (the food is in his hand now: the hand that shows where it goes is not counted against the minute's budget)
    // (he tapped to ask for it a moment ago: it comes whatever the minute's budget, at most once a minute (a mashing finger
    // gets the budget as before); a hand on the screen went for it. The reviews of the poke fix)
    if (K && this.clock - (K.askedAt ?? -1e9) < 5 && this.clock - (K.freeAt ?? -1e9) >= 60) return true;
    let used = 0; for (const x of this.ring) used += x;
    return used + (c.secs ?? SECS[c.gesture] ?? 2.6) <= BUDGET; // (the whole cue must fit: a hand is not cut short)
  }

  /**
   * Something he has never done (a skill not shown this visit, never done): a second new thing waits while one is being
   * taught. Not the next step of a move, not the way out (✕: never held back), not a reason he asked to be shown.
   */
  _new(c) { return !c.move && c.skill !== 'close' && !this.sess[c.skill] && !this.n(c.skill) && !this.keys.get(c.key)?.asked; }

  /**
   * The thing being taught (one new thing at a time, notes/game-loop.md "Showing how"): a skill the hand has shown this
   * visit, not learned, not resting (SESSION_CAP), whose reason is on screen now (wanted this very moment, not blocked,
   * its target drawn). Null when there is none: a reason that went (the wish ended, the box is open) holds nothing back.
   */
  _focus() {
    for (const c of this.offers.values()) {
      const n = this.sess[c.skill] ?? 0;
      if (!n || n >= SESSION_CAP || NO_FOCUS.includes(c.skill) || this.learned(c.skill) || this.clock - (this.keys.get(c.key)?.seen ?? -1e9) > 0.5) continue;
      if (this._blocked(c) || (c.when && !c.when()) || !this._aim(c)) continue;
      return c.skill;
    }
    return null;
  }

  _try() {
    if (this.cur || !this.offers.size || this.quietT > 0) return !!this.cur;
    let best = null, bp = null, focus;
    for (const c of this.offers.values()) {
      if (best && (c.prio < best.prio || (c.prio === best.prio && c.born >= best.born))) continue;
      if (this._blocked(c) || !this._due(c) || (c.when && !c.when())) continue;
      if (this._new(c) && (focus === undefined ? (focus = this._focus()) : focus)) { // (one new thing at a time: that one first,
        const K = this.keys.get(c.key);                                                // but not for longer than HOLD
        if (K && K.heldBy !== focus) { K.heldBy = focus; K.heldAt = this.clock; }      // by the same one)
        if (!K || this.clock - K.heldAt < HOLD) continue;
      }
      const p = this._aim(c);
      if (!p) continue;
      best = c; bp = p;
    }
    if (!best) return false;
    if (best.prep && !best.prep()) return false; // (something to do first, e.g. fold the pocket he left open; false: not yet)
    this.offers.delete(best.key);
    this._show(best, bp);
    return true;
  }

  _show(c, p) {
    const G = this.game, secs = c.secs ?? SECS[c.gesture] ?? 2.6;
    this.cur = { ...c, t: 0, secs, lost: 0 };
    const K = this.keys.get(c.key);
    if (K) { K.shows++; if (K.askedAt != null) { K.freeAt = this.clock; K.askedAt = null; } }
    this.sess[c.skill] = (this.sess[c.skill] ?? 0) + 1;
    G.hud.handShow(c.gesture, !!c.over);
    this._place(p);
    this.log.push({ t: +this.clock.toFixed(2), skill: c.skill, key: c.key, gesture: c.gesture, x: Math.round(p.x), y: Math.round(p.y), ...(p.fx != null ? { fx: Math.round(p.fx), fy: Math.round(p.fy) } : {}) });
    if (this.log.length > 200) this.log.shift();
    (this.stats.bySkill[c.skill] ??= { shows: 0, secs: 0 }).shows++;
    c.onShow?.();
  }

  _end() {
    const K = this.cur && this.keys.get(this.cur.key);
    if (K) K.endAt = this.clock;
    this.cur = null;
    this.endAt = this.clock;
    this.game.hud.handHide();
  }

  update(dt) {
    this.clock += dt;
    this.quietT -= dt;
    const sec = Math.floor(this.clock);
    while (this.ringAt < sec) this.ring[++this.ringAt % 60] = 0;
    const big = this._big();
    if (this.bigWas && !big) this.quiet(1.5); // (the box is open, he has grown: a breath before the next hand)
    this.bigWas = big;
    for (const [k, c] of this.offers) if ((c.age += dt) > c.ttl) this.offers.delete(k);
    if (!big) for (const f of CUES) f(this.game, this);
    for (const [k, K] of this.keys) if (this.clock - K.seen > 30 && this.cur?.key !== k) this.keys.delete(k); // (a reason gone a while: next time it starts afresh)
    const C = this.cur;
    if (C) {
      C.t += dt;
      const p = !this._blocked(C) && (!C.when || C.when()) && !this.learned(C.skill) ? this._aim(C) : null;
      if (p) { C.lost = 0; this._place(p); } else C.lost += dt;
      if (C.t >= C.secs || C.lost > 0.5 || (C.lost > 0 && this._blocked(C))) this._end();
      else {
        const m = Math.floor(this.clock / 60), S = this.stats;
        S.secs += dt; S.perMin[m] = (S.perMin[m] ?? 0) + dt;
        (S.bySkill[C.skill] ??= { shows: 0, secs: 0 }).secs += dt;
        this.ring[sec % 60] += dt;
      }
      return;
    }
    this._try();
  }

  /** A number for this wish (its cues' keys), the same for as long as it lasts. */
  idOf(o) { let n = this.ids.get(o); if (!n) this.ids.set(o, (n = this.nextId++)); return n; }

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
    if (!el.isConnected || el.hidden || el.classList.contains('arrive')) return null; // (arrive: still popping in, Hud's popIn)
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

// ------------------------------------------------------------------ the reasons, looked at every frame
// Each is (G, C) => void and calls C._want(skill, cue) for a reason that is on screen now. All the "when"
// of the lasting reasons lives here; one-off reasons call `offer()` where they happen.
const tile = (G, cat) => G.hud.btnCue(G.hud.cats[cat]);
/** A wish's cue: the tile that helps (pocket shut), the ringed picture in its open pocket, or nothing while another pocket is open. */
function wishTile(G, C, w, cat, skill) {
  const H = G.hud, id = C.idOf(w);
  if (H.open === cat) {
    // food: the whole move in one picture, press the ringed food and glide to the hungry one (a drag, or tap then tap: #134)
    if (cat === 'food') C._want('feed', { key: `feed:glide#${id}`, gesture: 'glide', from: { sel: '.pocket .item.want' }, at: { actor: w.actor }, prio: 70 });
    else C._want('pick', { key: `pick#${id}`, at: { sel: '.pocket .item.want' }, prio: 70 });
  } else if (!H.cats[cat]?.hidden && (!H.open || (!G.held && !H.calling))) {
    // another pocket is open: once he has left it alone a while (4 s) it folds, then the hand shows the tile (one lesson at a time)
    const prep = H.open ? () => { if (C.clock - (H.pocketTouchAt ?? -1e9) < 4 || !H.open || H.open === cat) return false; H.foldPocket(); return true; } : null;
    C._want(skill, { key: `${skill}:tile#${id}`, ...tile(G, cat), prio: 60, prep });
  }
}
/** The middle of the food lying on the palm (it takes no touch, so it is never "on top" for elementFromPoint). */
function heldPoint(G) {
  const e = G.hud.heldEl?.querySelector('canvas');
  if (!e?.isConnected) return null;
  const r = e.getBoundingClientRect();
  return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}
const CUES = [
  // a button that has just arrived glows until it is pressed: the hand shows it, again now and then, for a minute at most
  (G, C) => {
    const H = G.hud;
    if (G.mode !== 'play' || !H.fresh?.size) return;
    for (const [key, f] of H.fresh) {
      if (!f.b.classList.contains('fresh') || C.clock - (f.t0 ?? (f.t0 = C.clock)) > 60) { H.fresh.delete(key); continue; }
      if (!H.open) C._want(f.skill, { key: 'arrive:' + key, ...H.btnCue(f.b), prio: 80, gaps: ARRIVE_GAPS });
    }
  },
  // the present: "open me"
  (G, C) => {
    const P = G.present;
    if (!P?.prop?.landed || G.mode !== 'play') return;
    C._want('present', { key: 'present', at: { world: () => (G.present === P ? _v.copy(P.pos).setY(0.5) : null) }, prio: 100 });
  },
  // the wishes in the park: what helps
  (G, C) => {
    if (G.mode !== 'play') return;
    for (const w of G.wishes.list) {
      const a = w.actor;
      if (w.given || a.removed || a.asleep) continue;
      if (w.kind === 'food') {
        // the food is in his hand (it lies on the palm beside the pocket): the hand glides from it to the one that wants it
        if (G.held) { if (G.held.id === w.item || !G.wishes.list.some((x) => x.kind === 'food' && x.item === G.held.id)) C._want('feed', { key: 'feed:held', gesture: 'glide', from: () => heldPoint(G), at: { actor: a }, prio: 75, gaps: [0.6, 3, 5, 8], move: true }); }
        else wishTile(G, C, w, 'food', 'feed');
      } else if (w.kind === 'cuddle') C._want('pet', { key: `pet:wish#${C.idOf(w)}`, at: { actor: a }, gesture: 'rub', prio: 60 }); // "stroke me": where
      else if (w.kind === 'play') wishTile(G, C, w, 'toys', 'toys');
      else if (w.kind === 'place') wishTile(G, C, w, 'place', 'place');
      else if (w.kind === 'sleepy' && !G.hud.open) C._want('moon', { key: `moon#${C.idOf(w)}`, ...tile(G, 'sleep'), prio: 60 });
      else if (['teeth', 'trick', 'wash', 'outfit'].includes(w.kind) && !G.present) wishTile(G, C, w, 'visit', 'door'); // (done in the close-up: the door)
      else if (w.kind === 'game' && !G.present && !G.hud.open && !G.hud.gamesBtn.hidden) C._want('table', { key: `table:wish#${C.idOf(w)}`, ...G.hud.btnCue(G.hud.gamesBtn), prio: 60 }); // (a game wish, #217: the games button)
    }
    // a sore one: the plaster is in the close-up (#135)
    if (!G.present) for (const a of G.actors) if (a.data.ouch && !a.asleep && !a.removed && !G.wishes.of(a)) { wishTile(G, C, a, 'visit', 'door'); break; }
  },
  // the close-up (#135): the ringed picture of what the one in it asks for (its pocket opens again if another was left
  // alone for 6 s), stroking for a cuddle wish, and in the first close-ups, stroking 3 s after it opened when nothing is asked
  (G, C) => {
    const V = G.visit, a = V?.actor, H = G.hud;
    if (G.mode !== 'visit' || !a || V.brush || V.wash || V.food || V.cure || V.ball || V.trickNow) return; // (something in his hand: its own hand, visit.js)
    const w = G.wishes.of(a), id = C.idOf(w ?? a);
    if (w?.kind === 'cuddle') { C._want('pet', { key: `pet:v#${id}`, at: { actor: a }, gesture: 'rub', prio: 60 }); return; }
    const cat = a.needsCare || w?.kind === 'wash' || w?.kind === 'teeth' ? 'care' : w?.kind === 'trick' || (w?.kind === 'play' && w.item === 'ball') ? 'play' : w?.kind === 'outfit' ? 'dress' : w?.kind === 'food' ? 'eat' : null;
    if (cat && !H.cats[cat]?.hidden) {
      if (H.open === cat) C._want('pick', { key: `pick:v#${id}`, at: { sel: '.pocket .item.want' }, prio: 70 });
      else if (!C.learned('pick') && !H._drag && C.clock - (H.pocketTouchAt ?? -1e9) > (H.open ? 6 : 3)) H.openPocket(cat); // (its pocket again: the ringed picture is the lesson)
      return;
    }
    if (!w && G.time - (V.openAt ?? 0) > 3 && G.idle > 3) C._want('pet', { key: 'pet:visit', at: { actor: a }, gesture: 'rub', prio: 40 });
  },
  // a pile that has lain there a moment
  (G, C) => {
    if (G.mode !== 'play') return;
    const pile = G.items.poops.find((p) => p.phase === 'sit' && p.age > 5);
    if (pile) C._want('poop', { key: 'poop#' + C.idOf(pile), at: { world: () => (pile.phase === 'sit' ? _v.copy(pile.pos).setY(0.5) : null) }, secs: 2.4 });
  },
  // drooping flowers: the can beside them
  (G, C) => {
    if (G.mode === 'play' && G.garden?.thirsty && !G.garden.pour && !G.hud.can.hidden) C._want('water', { key: 'water', at: G.hud.can });
  },
  // the games table's menu (#191): a hand on the picture of the game the friend asked for (a game wish: it glows), else of
  // a game that came in a box and has not been picked yet (it twinkles), else on the first one, until he has started two
  // games from the menu. A game that came later (gamePick learned by then): one hand on its twinkling picture, the first
  // time the menu shows it (that game's own first lesson, NEW_GAME_SKILL; once a visit). In his own park: the lab is a lab.
  // And the way out as in a close-up (the way-out cue above): the menu untouched EXIT_IDLE s without a pick, nothing asked
  // there (a game wish's game on it), the menu's own lesson hand (gamePick, a new game's) no longer to come (one lesson
  // at a time: they took turns, #191's review), a hand on the ✕ (never in a game; the lab too, which has no menu
  // lessons). The table still closes itself at 90 s
  (G, C) => {
    const T = G.table;
    if (G.mode !== 'table' || !T?.root || T.kind || T.root.dataset.phase !== 'menu') return;
    const menu = () => !T.kind && T.root?.dataset.phase === 'menu', lab = !!G.labOn?.('games');
    const nw = T.root.querySelector('.ggame.new'), b = T.root.querySelector('.ggame.ask') ?? nw ?? T.root.querySelector('.ggame');
    const k = nw?.dataset.game, skill = NEW_GAME_SKILL[k];
    C.newShown ??= new Set();
    const pick = !lab && !!b && !C.learned('gamePick'), fresh = !lab && !!skill && !C.newShown.has(k) && !C.learned(skill);
    if (T.idle > EXIT_IDLE && !T.asked && !pick && !fresh) C._want('close', { key: 'close:table', at: G.hud.xBtn, prio: 55, gaps: EXIT_GAPS, when: () => menu() && T.idle > EXIT_IDLE });
    if (pick) { C._want('gamePick', { key: 'gamePick', at: b, prio: 80, when: () => b.isConnected && menu() }); return; }
    if (fresh) C._want(skill, { key: 'new:' + k, at: nw, prio: 80, gaps: [1.5], when: () => nw.isConnected && menu(), onShow: () => C.newShown.add(k) });
  },
  // the whistle's row is open: a face
  (G, C) => {
    if (G.hud.calling) C._want('callFace', { key: 'callFace', at: { sel: '.callrow .face', dy: 0.55 }, when: () => G.hud.calling, prio: 70 });
  },
  // a nest waits in another place's window
  (G, C) => {
    if (G.mode !== 'play' || G.present || G.hud.open) return;
    const S = G.save, id = Object.keys(S.areas ?? {}).find((k) => k !== S.area && S.areas[k]?.pending?.kind === 'egg');
    if (id) C._want('nest', { key: 'nest:' + id, at: { sel: `.areas .win[data-area="${id}"]`, dy: 0.6 }, prio: 55 });
  },
  // the night: everybody is asleep and he has not touched anything for EXIT_IDLE seconds: the sun makes it morning
  // (the way out of the night; owner's play test: "I didn't get a hint for exiting … sleep after a while")
  (G, C) => {
    if (!G.night) { C.nightAt = null; return; }
    C.nightAt ??= C.clock;
    // (a child tapping the sleeping park every few seconds is the stuck one: after twice the wait it comes between his taps)
    if (C.clock - C.nightAt > EXIT_IDLE && (G.idle > EXIT_IDLE || (C.clock - C.nightAt > 2 * EXIT_IDLE && G.idle > 1.5)) && G.actors.every((a) => a.asleep || a.removed) && G.sunReady) C._want('sun', { key: 'sun', at: G.hud.cats.sleep, night: true, prio: 40, gaps: EXIT_GAPS });
  },
  // the binoculars (#136): the hand shows the move that finds things, a slide from the thing that shows itself (the comet,
  // #138) into the ring in the middle (with 1:1 sliding that is exactly the move); with none showing, a slide across the
  // right half towards the ring. 1.5 s into a look, then after 6 s without a finger, at most three times a look.
  (G, C) => {
    const L = G.lookout;
    if (G.mode !== 'look' || !L?.on) return;
    const key = `lookPan:${L.looks ?? 0}`;
    if ((C.keys.get(key)?.shows ?? 0) >= 3 && C.cur?.key !== key) return;
    const ring = () => { const r = G.hud.glass.querySelector('.aim')?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
    const from = () => { const h = L.hintTarget(), c = ring(); if (!h && L.helping && G.time - (L.openedAt ?? 0) < 5) return null; return h ? { x: h.x, y: h.y } : c ? { x: Math.min(innerWidth - 40, c.x + innerWidth * 0.28), y: c.y } : null; };
    C._want('lookPan', { key, gesture: 'swipe', from, at: ring, when: () => L.idle > 1.5, prep: () => G.idle < EXIT_IDLE - 3.2, gaps: [0, 6, 6], prio: 50 }); // (prep: none that would run into the moment the way out is shown)
  },
  // the way out (#137): the close-up or the binoculars untouched for EXIT_IDLE seconds (in the close-up: nothing asked
  // there), the album. Before the slide and stroking hands of those screens: he is not doing anything there, so the
  // way back is the thing to show (owner's play test: he never saw it; it waited 15 s, behind them, and adults never wait)
  (G, C) => {
    const H = G.hud;
    if ((G.mode === 'visit' && !['food', 'cuddle', 'play', 'teeth', 'trick', 'wash', 'outfit'].includes(G.wishes.of(G.visit.actor)?.kind) && !G.visit.actor?.data.ouch) || G.mode === 'look') { if (G.idle > EXIT_IDLE) C._want('close', { key: 'close:' + G.mode, at: H.xBtn, prio: 55, gaps: EXIT_GAPS }); }
    else if (H.albumOpen && H.albumIdle > 10) C._want('close', { key: 'close:album', at: { sel: '.overlay.album .close' }, over: true, prio: 30 });
  },
  // a quiet moment (nothing asked, nothing to do): now and then one of the buttons that is easy to miss, calmly
  (G, C) => {
    const H = G.hud, W = G.wishes;
    if (G.mode !== 'play' || G.night || C.clock < C.quietNext || C.cur || C.clock - C.endAt < 30 || (W.sessT ?? 0) < 30) return;
    if (W.asked > 0 || G.present || G.items.poops.some((p) => p.phase === 'sit') || G.garden?.thirsty || H.open || H.calling) return;
    C.quietShows ??= {};
    const order = [['door', 'visit', H.door], ['look', 'look', H.lookBtn], ['album', 'album', H.albumBtn], ['table', 'games', H.gamesBtn]];
    for (let i = 0; i < order.length; i++) {
      const [skill, key, b] = order[(i + (C.quietI ?? 0)) % order.length];
      if (!G.opened(key) || b?.hidden || C.learned(skill) || (C.quietShows[skill] ?? 0) >= 3) continue;
      C._want(skill, { key: 'quiet:' + skill, at: b, prio: 20, gaps: [0], ttl: 0.2,
        onShow: () => { C.quietShows[skill] = (C.quietShows[skill] ?? 0) + 1; C.quietI = (C.quietI ?? 0) + 1; C.quietNext = C.clock + 60; } });
      return;
    }
  },
];
