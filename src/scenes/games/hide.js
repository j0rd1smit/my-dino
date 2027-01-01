// Hide and seek in the park (#176, the games lab; owner, 27–28 Dec 2026). He is the seeker; every dinosaur in the place
// hides (owner's play test 3: "the player is the searcher, not the dino"; until then the one he played with counted). They
// gather at the front, the screen goes dark and a voice counts to five while he HEARS them run and rustle into their
// spots; the light comes back and they are gone. He taps where he thinks one is: a wrong spot wiggles and something funny
// flies out (butterflies, a bird) with a giggle from somewhere else; a found one jumps out ("boo!", a giggle) and runs
// home to the front; the first one found helps him look (it looks where he taps, sniffs towards the hardest one). All
// found: everyone cheers; three rounds make a game. At the top of the screen: the rounds as three dots, and a face for
// each hider, grey until found. Stuck: the hint ladder (no words; LADDER below): the hardest-hidden one's cover rustles,
// it giggles with its tail up, it peeks its head over the cover (measured to show), peeks longer with a wave, then pops
// up by itself. Nobody gets stuck on its way (behind a rock: play test 3): no nearer for a while, it hops there. The red ✕, 2½ minutes without a tap
// or five minutes in all end it kindly: whoever is still hidden comes out and waves. His level: the shared rule
// (dino/skill.js), moved once a game from his finds, wrong spots, time and the peeks he needed (`_end`).
//
// Not a table game: the table's picture starts it (`park`), the table closes, and the park plays it in a mode of its own
// ('hide': the park's buttons go, only the ✕ stays; no wishes, presents or games of their own meanwhile, because every
// one of those waits for mode 'play'). Game.parkGame is this object while it runs: Game.step calls update(dt), a finger
// on the park calls tap(ray, x, y), the ✕ and night call leave().
//
// The hiding (the spots, the hide-and-seek-only props, the measuring and the placement rule) is in hide-spots.js: every
// place gets 8–12 spots, and a hider lies down behind one, sliding along until about the share his rung asks still shows
// (SHOW: about a fifth at first, an eighth later).
import * as THREE from '../../three.js';
import { t } from '../../engine/i18n.js';
import * as SK from '../../dino/skill.js';
import { SHOW, RUNGS, LADDER_V, OLD_TO_NEW, INNER, PX_MIN, viewDir, ndc, xRect, underX, bodyBox, covered, boxSpot, makeProp, measure, headShows, placeBehind, gatherSpots } from './hide-spots.js';
// (the spots' and the measuring's exports, also from here: the node tests and tools/hide-spike.mjs import them as hide.js's)
export { xRect, stripRect, inStrip, bodyBox, covered, sceneSpots, parkSpots, makeProp, propSpots, measure, setMeasure, headShows, placeBehind, gatherSpots } from './hide-spots.js';

const PALM_MS = 150; // two fingers down this close together: a palm (as at the games table); the first finds, the rest nobody

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

const TOP = RUNGS.length - 1; // his rungs: 0 … TOP (the shared level rule, dino/skill.js: one move a game; hide-spots.js RUNGS, #189)
const V1_TOP = 4; // (the first ladder's top: a save's own level from before the shared rule is a rung of it)
/** The shared rule's spec for his rung: a record of the first ladder maps on to this one (OLD_TO_NEW, #189). */
export const SPEC = { top: TOP, v: LADDER_V, OLD_TO_NEW };
const DARK = 4.4; // seconds the screen is dark while they hide and the voice counts to five
const COUNT_AT = 0.5, COUNT_GAP = 0.7; // the voice: one … five, from COUNT_AT, one every COUNT_GAP s (in the dark)
const STUCK_T = 1.5, STUCK_D = 0.25; // on its way but no STUCK_D m nearer in STUCK_T s: it hops to where it was going
const IDLE_END = 150; // seconds without a tap: it ends kindly (a minute until play test 3: "only on really long periods without interaction")
const POP_GAP = 0.8; // s between two hiders popping up when the time is up (_timeUp)
const NEXT_T = 3.4; // s from a round's party to the next round (_allFound)
const MIN_SEEK = 15; // s of search a round the five minutes ran out in before it got going still gets, before the pops (_timeUp)
const SINK_T = 0.5, SINK_N = 10; // s and steps: the round's props sinking back into the ground (_clearProps)
const ROUNDS = 3; // a game: three rounds, then a party and back to the park (owner's play test 2: "it seems to go on forever")
const GAME_MAX = 300; // seconds in all (the owner, play test 3: "I think 5 was fine here"): then the round he is in is the last: whoever is still hidden pops up, and the party (_timeUp)
/**
 * The hint ladder (owner's play test 2: "a graceful fallback in case he cannot find one, e.g. some hints, peeking out";
 * pt2/emotions.md 3), aimed at the hardest-hidden one (the smallest share showing), timed from the last find, each step
 * louder than the one before: its cover rustles (the helper looks there) → a giggle and its tail goes up (the helper
 * sniffs towards it) → it peeks its head over the cover and ducks back → a longer peek with a wave and a sparkle
 * (the helper walks most of the way and sniffs right at it) → it pops up and runs home (a helped find). The helper is the
 * first one found this round (none before: the hider's own rustle, giggle and peeks are the hints then).
 * Seconds from the last find at rung 1 (the first ladder's floor), and the rung's `hint` more (hide-spots.js RUNGS: 2 s
 * less at rung 0, 3 s more a rung up to rung 6, as on the first ladder: rung 5, its 3, 17, 24, 31, 39, 47 s; then 10 s
 * more, and from 45 s at the top, #189).
 */
const LADDER = [8, 15, 22, 30, 38], STEPS = ['rustle', 'giggle', 'peek', 'peekwave', 'pop'];
/**
 * His first game in his park, round 1 (#191, notes/games/pt3/release.md 3): the ladder starts lower, on the most visible
 * hider (the rustle at 2 s, the giggle and its tail up at 4 s; the peeks, which count as hints, at their own times), and at
 * TEACH_AT s the coach's hand taps the bit of it that shows (skill 'gHide'), again while he looks, until the peeks start.
 */
const LESSON_LADDER = [2, 4], TEACH_AT = 8;
const PEEK_TOP = [0.45, 0.25, 0], PEEK_K = 0.5, PEEK_SURE = 0.45; // (and rises further while less than PEEK_K of the head is in sight, where it can) // how low the crouch goes at the top of a peek: the first that lifts its head over the cover from the camera
const GAP_MAX = 15; // s: a gap without a tap counts at most this much active time (as at the table: skill.md 1.3)
/**
 * Per hider (skill.md 2.4): the expected active seconds of a find at a rung, and the wrong spots allowed. HARD: each
 * rung as hard as the first ladder's rung (its rungs where they went, a new one between two as far between, the floor as
 * the first ladder's floor: half a body showing is easier, never stricter), on which 10 + 4 r s and 2 + r/2 were made.
 */
const HARD = [0, 0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6, 6.5];
export const T_HIDER = (r) => 10 + 4 * HARD[r], E_HIDER = (r) => 2 + HARD[r] / 2;
// played well (#214): he found at least half the hiders himself (the others popped up: too slow) with at most WELL_TAPS
// taps a find (the grass and wrong spots included: a slow random tapper needs many more); below it his level never moves up
const WELL_TAPS = 4;
// (a tap on one found already is not counted: it is glad, no search; the review of #214, B4)
export const well = (sig) => { const f = sig.right ?? 0, v = f ? ((sig.taps ?? 0) - (sig.again ?? 0)) / f : Infinity; return { v, ok: f > 0 && f >= (sig.hiders ?? 0) / 2 && v <= WELL_TAPS }; };

// ------------------------------------------------------------------------------------------------------------ the game
export class HideSeek {
  constructor(G, friend, rec) {
    this.game = G; this.rec = rec; this.friend = friend; this.helper = null; // (the one he played with hides too; the first found helps)
    this.phase = 'start'; this.t = 0; this.idle = 0; this.round = 0;
    this.spots = []; this.props = []; this.hiders = []; this.found = 0; this.findT = 0; this.waits = [];
    this.touched = new Set(); this.taps = 0; this.wrong = 0;
    this.step = 0; this.target = null; this.ladder = []; this.warm = null; this.rung = 0; this.rungNow = 0; this.explore = false;
    // his signals for the shared level rule (dino/skill.js): active seconds seeking, his finds, wrong spots, taps on the
    // grass, the hints that count (a peek, a peek with a wave), the hiders that popped up, the expected time and mistakes
    // (ev: a peek from an untouched stretch waits for him as the table's hints do (st, table.js _count): gone if he makes no
    // search after it, #216's reviews B2, P6; again: taps on one found already, B4)
    this.sig = { active: 0, finds: 0, wrong: 0, grass: 0, hints: 0, pops: 0, T: 0, E: 0, Ef: 0, n: 0, taps: [], reacts: [], ev: [], elim: false, chance: [], again: 0 };
  }

  get here() { const G = this.game; return G.actors.filter((a) => !a.removed && !a.asleep && a.data.area === G.save.area); }

  /** Start: the park in its own mode, the camera on the overview, his rung, the first round. */
  begin() {
    const G = this.game;
    G.hud.closeTray?.();
    // the park's own view at once (the table's close-up would glide back for seconds: the spots are chosen for this view)
    G.world.resetZoom(); G.world.release();
    this._snapCam();
    G.weather?.dropRainbow?.(); // (one out after a shower would stand behind the fence for up to 14 s while they hide: #232)
    // a whole hand on the park: the fingers after the first find nobody (#183: each one was a tap, and found hiders); heard
    // first, on the window, before the game hands the finger to tap()
    this.downs = []; this.palmUntil = 0;
    this._onDown = (e) => {
      const now = performance.now();
      this.downs = this.downs.filter((d) => now - d.t < PALM_MS);
      if (this.downs.some((d) => d.id !== e.pointerId)) this.palmUntil = now + 400;
      this.downs.push({ id: e.pointerId, t: now });
    };
    addEventListener('pointerdown', this._onDown, true);
    G.select?.(null);
    G.parkGame = this; G.setMode('hide'); // (together: the park's taps come here exactly while the mode is 'hide', game.js)
    // his rung: the shared level rule (save.games.lv.hide, like the table's games alone); a save from before it starts at its old level
    const S = (G.save.games = G.save.games && typeof G.save.games === 'object' ? G.save.games : {}), lv = (S.lv = S.lv && typeof S.lv === 'object' ? S.lv : {});
    const old = +this.rec.rounds > 0 ? this.rec.level : null; // (its own level from before the shared rule, a rung of the first ladder; a game never played: none, its level is the default)
    this.lv = lv.hide = SK.clean(lv.hide, old == null ? 0 : OLD_TO_NEW[1][Math.max(0, Math.min(V1_TOP, Math.floor(+old || 0)))], SPEC);
    this.teach = !G.labOn?.('games') && !(+this.rec.rounds > 0) && !G.coach?.learned('gHide'); // (his first game in his park, the lesson not learned (a park moved by the link carries `learn`, not its games): round 1 teaches, LESSON_LADDER; the lab is a lab)
    const p = SK.pick(this.lv, SPEC, SK.today());
    this.rung = p.rung; this.explore = p.explore;
    this._dark = document.createElement('div'); this._dark.className = 'hidedark';
    G.hud.root.append(this._dark);
    this._hud = document.createElement('div'); this._hud.className = 'hidehud'; // (the rounds and the hiders' faces: play test 3)
    G.hud.root.append(this._hud);
    for (const a of this.here) this._own(a);
    this._round();
  }

  /** The camera on the park's own view now, no glide (the start; a turned screen: the spots and hiders are measured for it). */
  _snapCam() {
    const G = this.game, W = G.world;
    W.cutToBase(); // (no glide left: world.js)
    if (W.baseFov && !W.binoc) G.camera.fov = W.baseFov;
    G.camera.updateProjectionMatrix();
    G.camera.position.copy(W.camPos); G.camera.lookAt(W.camLookCur); G.camera.updateMatrixWorld();
    this.viewK = `${W.view?.width}x${W.view?.height}`;
  }

  /**
   * The screen changed shape (a tablet turned, a window resized; review pt3 H1): the camera snaps to the new view and
   * every hider is measured again as it lies (`_recheck`, one a frame, as after the hiding): one off the picture, under the
   * ✕ or the strip now is placed again behind a spot in view, also while he seeks (the picture jumped anyway).
   */
  _resized() {
    const G = this.game;
    this._snapCam();
    G.sights?.relayout?.(); // (the rim's things settle for the new size now, before anybody is measured again: #210's second review)
    // (and the decorations stand where they stop, not on their 1.5 s slide there, and the covers they make with them: a
    // hider behind one was measured while it was still 1.2–1.6 m from where it stopped, and showed 0.32–0.99 of itself
    // 2.5 s later, its rustle wiggling a cover far away: #210's third review)
    G.decor?.layout?.(true);
    for (const s of this.spots) if (s.obj && (s.src === 'decor' || s.src === 'toy')) {
      s.obj.updateMatrixWorld(true);
      const b = boxSpot(s.obj); if (!b) continue;
      const moved = Math.hypot(b.pos.x - s.pos.x, b.pos.z - s.pos.z);
      s.pos.copy(b.pos); s.r = b.r; s.w = b.w; s.h = b.h;
      if (moved > 0.2) for (const h of this.hiders) if (h.spot === s && !h.found) h.coverMoved = true;
    }
    if (this.phase !== 'dark' && this.phase !== 'seek') return; // (before: they hide in spots in view; after: nobody hides)
    for (const h of this.hiders) { h.checked = false; h.redo = 0; }
    this.recheck = true; this.turned = true;
  }

  /** It plays along: nothing else steers it (wishes, games, needs) until it is let go. */
  _own(a) {
    if (this.touched.has(a)) return;
    this.touched.add(a);
    a.stop(); a.setState('idle');
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    a.frozen = true; a.lookTarget = null;
    a.poseHook = (P, dt) => this._pose(a, P, dt);
  }

  // (its own list, not Game.after: these run in update(), after the dinosaurs have moved this step, Game.after's at the
  // start of the step; moved there (#181), every timed thing came a step earlier and the node tests' numbers changed)
  _after(s, fn) { this.waits.push({ t: s, fn }); }

  /** A round: everybody hides (he seeks), the spots, the counting. */
  _round() {
    const G = this.game, here = this.here;
    if (!here.length) { this.leave(); return; } // (nobody here any more: the game ends kindly)
    for (const a of here) this._own(a); // (one that came back in meanwhile plays along)
    // everybody hides (owner's play test 2: "sometimes not all dinos hide, that feels strange"; play test 3: the one he
    // played with too, he is the seeker); the rung only says how much sticks out
    const hiders = [...here].sort(() => Math.random() - 0.5);
    this.helped = false; this.helper = null;
    this.rungNow = this.round === 0 ? Math.max(0, this.rung - 1) : this.rung; // (the first round a rung easier: a warm-up)
    this.round++; this.found = 0; this.findT = 0; this.step = 0; this.target = null; this.tapped = new Set();
    this.hiders = hiders.map((a) => ({ a, spot: null, found: false, place: null, checked: false, side: Math.random() < 0.5 ? 1 : -1 }));
    this.moved = 0; this.turned = false; // (hiders placed again this round: _recheck)
    this.show = SHOW[this.rungNow];
    this._drawHud(); // (its faces first: the spots keep clear of the strip, stripRect)
    // the spots of this round (props grow out of the ground while it counts)
    this._clearProps();
    const { real, props } = gatherSpots(G, Math.random, RUNGS[this.rungNow]); // (the rung's spots and props; the back of the place at the top)
    this.spots = [...real];
    for (const s of props) {
      const o = makeProp(s.kind, G.world.themeId, this.round * 13 + this.spots.length);
      const d = viewDir(G, s.pos);
      o.position.copy(s.pos); o.rotation.y = Math.atan2(d.x, d.z); // (its long side across the view)
      o.scale.setScalar(0.01);
      G.scene.add(o);
      s.obj = o; s.grow = 0;
      this.props.push(o); this.spots.push(s);
    }
    // what this round should take him (skill.md 2.4: per hider, the warm-up a little quicker)
    const n = this.hiders.length, S = this.sig;
    S.T += n * T_HIDER(this.rungNow) * (this.round === 1 ? 0.8 : 1); S.E += n * E_HIDER(this.rungNow); S.n += n;
    if (this.spots.length) S.chance.push(n / this.spots.length); // (what a blind tap on a spot would find)
    // everybody to the front, in a row facing him (home: where the found ones come back to)
    const B = G.world.bounds;
    this.home = new V3(0, 0, B.rz * 0.45);
    this.gap = Math.max(...here.map((a) => a.radius)) * 2 + 0.45;
    hiders.forEach((a, i) => { const p = this._homeAt(i); a.goTo(p, { arrive: 0.3, run: true, then: () => a.faceCamera() }); });
    this.phase = 'gather'; this.t = 0;
    this._drawHud();
  }

  /**
   * The i-th place in the row at the front (filled from the middle out: right, left, right …), the row centred and never
   * wider than the fence (four grown-ups with a whole gap each reached past it).
   */
  _homeAt(i) {
    const n = Math.max(1, this.hiders.length), half = (n - 1) / 2, rx = this.game.world.bounds.rx;
    const gap = half > 0 ? Math.min(this.gap, (rx * 0.8) / half) : this.gap;
    const k = (i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2)) - (n % 2 ? 0 : 0.5);
    return new V3(this.home.x + k * gap, 0, this.home.z - (i ? 0.2 : 0));
  }

  /** The strip at the top: three dots for the rounds (done ones filled, this one a ring), a face for every hider (grey until found). */
  _drawHud() {
    const el = this._hud; if (!el) return;
    el.textContent = '';
    const dots = document.createElement('div'); dots.className = 'hdots';
    for (let i = 1; i <= ROUNDS; i++) { const d = document.createElement('i'); d.className = i < this.round || (i === this.round && this.phase === 'cheer') ? 'done' : i === this.round ? 'now' : ''; dots.append(d); }
    const faces = document.createElement('div'); faces.className = 'hfaces';
    for (const h of this.hiders) {
      const f = document.createElement('div'); f.className = 'hface' + (h.found ? ' found' : ''); f.dataset.id = h.a.data.id;
      const src = this.game.icons?.dino?.(h.a.data.sp, h.a.data.seed, h.a.stage);
      if (src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); f.append(c); }
      faces.append(f);
    }
    el.append(dots, faces);
  }

  /** Looks at a point: the helper (the first found), if there is one yet. */
  _look(p) { if (this.helper && !this.helper.removed) c0(this.helper, p); }

  /**
   * The round's props go: they sink back into the ground, as they grew out of it (a new round, the game's end), or at once
   * (`now`: night). Gone in a blink, in daylight, they read as a glitch (the check of the games for moments that confuse,
   * after #238). Game timers without an owner: they finish after the game is over.
   */
  _clearProps(now = false) {
    const objs = this.props, G = this.game, gone = (o) => { o.removeFromParent(); o.userData.mesh?.geometry.dispose(); };
    this.props = [];
    if (now || !objs.length) { for (const o of objs) gone(o); return; }
    const s0 = objs.map((o) => o.scale.clone());
    for (let k = 1; k <= SINK_N; k++) G.after(k * (SINK_T / SINK_N), () => {
      const e = 1 - k / SINK_N;
      objs.forEach((o, i) => o.scale.set(s0[i].x * Math.max(0.01, e), s0[i].y * Math.max(0.01, e * e), s0[i].z * Math.max(0.01, e)));
      if (k === SINK_N) for (const o of objs) gone(o);
    });
  }

  update(dt) {
    const G = this.game;
    this.t += dt; this.idle += dt; this.played = (this.played ?? 0) + dt;
    // (a wait that ends the game, leave(), replaces the list: the old one's other waits are dropped, never run late, and
    // never take a new wait out of the new list: splice at indexOf -1 took its last, the walk-in. #181 review)
    const due = this.waits;
    for (const w of [...due]) { if (this.waits !== due) break; w.t -= dt; if (w.t <= 0) { due.splice(due.indexOf(w), 1); w.fn(); } }
    for (const s of this.spots) if (s.obj && s.grow != null && s.grow < 1) { s.grow = Math.min(1, s.grow + dt * 2.2); const e = s.grow; s.obj.scale.setScalar(Math.max(0.01, e < 1 ? 1 + Math.sin(e * Math.PI) * 0.12 - (1 - e) * (1 - e) : 1)); }
    for (const s of this.spots) if (s.wig > 0 && s.obj) { s.wig -= dt; const k = Math.max(0, s.wig) / 0.6, B = s.base; s.obj.rotation.z = B.rz + Math.sin(s.wig * 40) * 0.06 * k; s.obj.scale.set(B.x * (1 + 0.05 * k * Math.sin(s.wig * 30)), B.y, B.z); } // (round its own size and lean: the big ball is drawn at 0.55, review)
    // (night: Game.setNight calls leave(true), the only way night falls, and the game is gone before the next step)
    if (`${G.world.view?.width}x${G.world.view?.height}` !== this.viewK) this._resized();
    this._unstick(dt);
    if (this.phase === 'gather') {
      if (this.t > 1.2 && (this.hiders.every((h) => !h.a.target) || this.t > 4)) {
        for (const h of this.hiders) { h.a.stop(); h.a.faceCamera(); }
        // ready? they look at him with a giggle, then the dark, and the voice counts while they run off and hide
        this.phase = 'count'; this.t = 0;
        this.hiders.forEach((h, i) => this._after(i * 0.12, () => h.a.play('giggle', true)));
        this._after(0.9, () => {
          this._goDark();
          for (let i = 1; i <= 5; i++) this._after(COUNT_AT + (i - 1) * COUNT_GAP, () => G.speech.say(t('n' + i), { rate: 1 }));
        });
      }
    } else if (this.phase === 'dark') {
      // one hider a frame finds its place (measuring takes a few draws of the scene), the biggest first: it needs the big covers
      const size = (x) => x.a.model.dims.height * x.a.model.scale;
      const h = this.hiders.filter((x) => !x.place).reduce((m, x) => (!m || size(x) > size(m) ? x : m), null);
      if (h) this._hide(h);
      else if (!this._recheck() && this.t > DARK) this._light();
    } else if (this.phase === 'out') {
      if (this.walking && ((this.walkT += dt) > (this.walkCap ?? 5) || this.walking.every((a) => a.removed || !a.target))) { this.walking = null; this._release(); }
    } else if (this.phase === 'home') {
      if (this.t > 1.6 && (this.hiders.every((x) => !x.a.target) || this.t > 5)) this._allFound();
    } else if (this.phase === 'seek') {
      if (this.recheck && !this._recheck()) this.recheck = this.turned = false; // (a turned screen: one a frame measured again, and one lost placed again at once: no frame standing up)
      const lost = this.hiders.find((x) => !x.found && !x.place); if (lost) this._hide(lost);
      this.findT += dt;
      if (this.idle < GAP_MAX) this.sig.active += dt;
      if (this.idle > IDLE_END && !this.timeUp) { this.leave(false, 'idle'); return; }
      if (this.played > GAME_MAX && !this.timeUp && this.t > MIN_SEEK) this._timeUp(); // (a round begun as the time ran out, in its count or dark: a search of its own first)
      if (!this.timeUp) { this._ladder(); this._teach(); }
    }
  }

  /**
   * Nobody gets stuck on its way (owner's play test 3: "stuck behind rocks"): one that is walking or running somewhere but
   * has not come STUCK_D m nearer in STUCK_T s hops there with a puff, and does what it was going to do there.
   */
  _unstick(dt) {
    const G = this.game;
    for (const a of this.touched) {
      const T = a.target;
      if (a.removed || !T) { a._hsk = null; continue; }
      const d = Math.hypot(a.pos.x - T.x, a.pos.z - T.z), k = a._hsk;
      if (!k || k.x !== T.x || k.z !== T.z || a.emote) { a._hsk = { t: 0, d, x: T.x, z: T.z }; continue; } // (an emote holds it still on purpose: not stuck)
      if ((k.t += dt) < STUCK_T) continue;
      if (k.d - d >= STUCK_D) { k.t = 0; k.d = d; continue; }
      G.fx?.puff?.(new V3(a.pos.x, 0.3, a.pos.z), 5, 0xffffff, 0.45);
      a.pos.x = T.x; a.pos.z = T.z;
      G.fx?.puff?.(new V3(T.x, 0.3, T.z), 5, 0xffffff, 0.45);
      const then = a.onArrive; a.stop(); a.setState('idle'); a._hsk = null; a.speed = 0; a.turnRate = 0; // (no slide on from its running: it stands where it hopped to)
      this.unstuck = (this.unstuck ?? 0) + 1;
      then?.();
    }
  }

  _pose(a, P, dt) {
    void dt;
    const h = this.hiders.find((x) => x.a === a);
    if (h && h.place && !h.found && (this.phase === 'dark' || this.phase === 'seek')) { // lying low behind its spot, eyes open, a tail that cannot keep still (a peek lifts it over this: emotes.js peekout)
      P.crouch = 1; P.tailWag = h.wag > 0 ? 1 : 0.18;
      // (the ladder's giggle and a warmer: its tail goes up over the cover; not while it peeks: the peek's check under the ✕,
      // _peekUnderX, measures it with its tail down (#210; a probe of 72 hiders found none under it either way))
      if (h.lift > 0) { if (!(a.emote && (a.emoteName === 'peekout' || a.emoteName === 'peekwave'))) P.tailLift = 1; h.lift -= dt; }
      if (h.wag > 0) h.wag -= dt;
    } else if (h?.found && this.phase === 'seek') {
      // one found, at rest in the row at the front (or the helper standing still): it lies down there while, standing, it
      // would stand in front of a hider still hidden (the helper's own rule, _blocks, with its standing height, so lying
      // down does not make it stand up again), and gets up once that one is found (#212: a T-rex in the row hid the
      // last hider whole, 0.19 of it showing before; a brachiosaurus took 0.1 of a stegosaurus's 0.2). Not during its
      // "boo!" at its hiding place (h.left: it has set off home; a review saw a helper lie flat behind its cover all
      // through the hop), and decided afresh where a walk ends, not by a decision taken where it set off
      if (a.target || !h.left) { h.low = false; h.lowT = 0; } else {
        if ((h.lowT = (h.lowT ?? 0) - dt) <= 0) { h.lowT = 0.5; h.low = this._blocks(a, a.pos); }
        if (h.low) P.crouch = 1;
      }
    }
  }

  _goDark() {
    const G = this.game;
    this.phase = 'dark'; this.t = 0;
    this._dark.classList.add('on');
    // what he hears: running feet going off in all directions, then rustling into the spots, a giggle
    for (let i = 0; i < 12; i++) G.audio.sfx('thump', { gain: 0.25 + 0.15 * Math.sin(i), delay: 0.25 + i * 0.13 + (i % 3) * 0.02 });
    for (let i = 0; i < this.hiders.length; i++) {
      G.audio.sfx('sand', { gain: 1.2, delay: 1.7 + i * 0.45 });
      G.audio.sfx('flutter', { gain: 0.8, delay: 1.85 + i * 0.45 });
    }
    this._after(DARK - 0.6, () => { const h = this.hiders[0]; h?.a.say('giggle'); });
  }

  /**
   * Behind the screen: a hider finds a spot that hides it about right, and lies down there. Its peek is tried there too
   * (the ladder's third step): the head must come up over the cover as the camera sees it, and the hider, risen, must not
   * reach under the ✕ or the full-screen button; a spot where it would is skipped, one where the head stays hidden is
   * taken only when no other is about as good.
   */
  _hide(h) {
    // the ones still in the row out of the way while it is measured (inside this one call, so never drawn like that):
    // standing in front of a spot they made it look better hidden than it was once they had gone to hide themselves
    const away = this.hiders.filter((x) => x !== h && !x.place && x.a.model.group.visible);
    for (const x of away) x.a.model.group.visible = false;
    try { this._hideAt(h); } finally { for (const x of away) x.a.model.group.visible = true; }
  }

  /**
   * All placed: one a frame measured again as it lies now, everybody in place. One that a later hider lies in front of
   * shows much less than it was put there to show, and finds a new place (a few times a round at most; the node tests,
   * ten seeds: as little as half of it showed). One that shows much more (in the dark: what hid it was another hider, put
   * somewhere else since) keeps its place when that is still about what his rung asks, and its record says what shows (the
   * hardest one is the one helped: #210, a node park, a T. rex behind the brachiosaurus at 0.17 showed 0.22 once the
   * brachiosaurus had moved); it finds a new place when it shows far more than asked.
   */
  _recheck() {
    const h = this.hiders.find((x) => x.place && !x.checked && !x.found);
    if (!h) return false;
    h.checked = true;
    const r = measure(this.game, h.a.model.group, 256, null, this.turned ? INNER : null), now = r.vis / Math.max(1, r.total);
    // (after the screen turned, _resized: off the picture, under the ✕ or the strip, or what shows of it only a sliver at the
    // new edge: the camera's sway took it in and out of the picture (#210, a node park: 82 px when measured, 0 two seconds
    // later); twice at most)
    // (half the least a place may show there: one in the middle that shows a little less than that is no sliver at the edge,
    // and moving it in full view would be worse; #210's review)
    // (0.65 of the least a place may show: half of it, and room for the camera's sway, which moves what shows of a small
    // one against its cover and across the edge by about 0.15 of it: one kept at 0.50 showed 0.37 within 2 s; #210's
    // third review)
    const least = 0.65 * PX_MIN * r.px;
    const sliver = this.turned && (covered(this.game, h.a) || h.coverMoved || r.masked < least), lost = sliver && (h.redo ?? 0) < 2;
    // (lost first: one under the ✕ that shows more keeps no place, #210's review; and one its re-placements used up keeps its
    // place and its record: what shows of a sliver at the edge is no measure of how hard it is, #210's second review)
    const more = !sliver && this.phase === 'dark' && now > 1.25 * h.place.f;
    if (more && (Math.abs(now - this.show) <= 0.06 || this.moved >= this.hiders.length)) h.place.f = now;
    else if (lost || ((now < 0.75 * h.place.f || more) && this.moved < this.hiders.length)) {
      if (lost) h.redo = (h.redo ?? 0) + 1; else this.moved++;
      h.place = null; h.spot = null; h.peek = null;
      for (const x of this.hiders) x.checked = false; // (where it goes now may lie in front of another: all once more)
    }
    return true;
  }

  /** The placing itself (_hide: the row out of the way meanwhile). */
  _hideAt(h) {
    const G = this.game, a = h.a, used = new Set(this.hiders.map((x) => x.spot).filter(Boolean));
    // (on the ground, as it will lie: still up in the air from the giggle before the dark, every spot was measured a hop
    // too high, and it showed as little as half of that once it came down: found by the node tests on ten seeds)
    const body = { model: a.model, set: (x, z, hd) => { a.pos.set(x, 0, z); a.heading = hd; a.faceTo = null; a.target = null; a.hopY = 0; a.lunge = 0; a._place(); } };
    a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; }
    const stand = { x: a.pos.x, z: a.pos.z, heading: a.heading }; // (where it stands: the tries below move it)
    const free = this.spots.filter((s) => !used.has(s));
    // big hiders first try big spots; a little one may use any
    const hl = a.model.dims.height * a.model.scale * 0.6;
    const cam = G.camera.position, small = 1 - a.stage / 2; // (a little one rather near: far away it is a few pixels)
    const order = free.map((s) => ({ s, k: Math.abs(Math.min(s.h, 2.2) - hl * 1.3) + small * Math.hypot(s.pos.x - cam.x, s.pos.z - cam.z) / 12 + Math.random() * 0.6 })).sort((x, y) => x.k - y.k).map((x) => x.s);
    let best = null;
    for (const [i, s] of order.entries()) {
      if (i >= 6 && best?.r.ok && best.peek.shows) break; // (the six likeliest; the rest only when none of them fits, or none lets its peek show: four grown-ups on a phone)
      const r = placeBehind(G, body, s, { show: this.show, side: h.side });
      if (!r) continue;
      body.set(r.x, r.z, r.heading); a.model.group.updateMatrixWorld(true);
      if (covered(G, a)) continue; // (never under the ✕)
      const k = Math.abs(r.f - this.show) + (r.ok ? 0 : 1);
      if (best && k > best.k + (best.peek.shows ? 0 : 0.15)) continue; // (no better: its peek need not be tried)
      const peek = this._peekFit(a);
      if (peek.covered) continue; // (risen to peek, it would reach under the ✕)
      const score = k + (peek.shows ? 0 : 0.15);
      if (!best || score < best.score) best = { s, r, k, score, peek };
      if (r.ok && Math.abs(r.f - this.show) < 0.06 && peek.shows) break;
    }
    if (!best) {
      // (no spot that hides it: it lies down in plain sight in front of a free spot, or where it stands; never under the ✕:
      // #183, this way out had no such check)
      const tries = [...free, ...this.spots.slice(0, 1)].map((s) => [s, { x: s.pos.x, z: s.pos.z - 1, heading: 0 }]).concat([[null, stand]]);
      const [s, at] = tries.find(([, q]) => { body.set(q.x, q.z, q.heading); a.model.group.updateMatrixWorld(true); return !covered(G, a); }) ?? [null, stand];
      best = { s, r: { ...at, f: 1, ok: false }, peek: { top: 1, shows: false } };
    }
    h.spot = best.s; h.place = best.r; h.peek = best.peek; h.hid = true; h.coverMoved = false;
    body.set(best.r.x, best.r.z, best.r.heading);
    for (const k in a.model.pose) a.model.pose[k] = 0;
    a.model.pose.crouch = 1; a.model.snap();
  }

  /**
   * Where it lies now: how far up it must come for its head to show over the cover (the crouch at the top of its peek:
   * PEEK_TOP, the least first), and whether it then reaches under the ✕. Leaves it lying as before.
   */
  _peekFit(a) {
    const G = this.game, m = a.model;
    let fit = null;
    for (const top of PEEK_TOP) {
      if (this._peekUnderX(a, top)) break;
      const reach = this._reach; // (its look at him and the long peek's wave or nod, every moment of them: the second review of #190)
      for (const k in m.pose) m.pose[k] = 0;
      m.pose.crouch = top; m.snap(); m.update(0.016); m.group.updateMatrixWorld(true);
      if (covered(G, a)) break; // (higher would not help)
      const hs = headShows(G, a), f = { top, shows: hs.shows && hs.k >= PEEK_SURE, covered: false, k: hs.k, y1: reach }; // (y1: how high it reaches in that peek, _blocks' room above it) // (a margin over headShows' own 0.35: the real peek turns its head to him, and showed 0.33 where this measured 0.39)
      if (!fit || (f.shows && !fit.shows) || (f.shows === fit.shows && hs.k > fit.k + 0.05)) fit = f; // (one that shows first: review, a 0.42 kept over a 0.46)
      if (hs.k >= PEEK_K) break; // (with a margin: in the real peek its head turns to the camera, which shows a little less of it)
    }
    fit ??= { top: PEEK_TOP[0], shows: false, covered: true, k: 0 };
    for (const k in m.pose) m.pose[k] = 0;
    m.pose.crouch = 1; m.snap(); m.update(0.016); m.group.updateMatrixWorld(true);
    return fit;
  }

  /**
   * Risen to `top` as the peeks play it (emotes.js peekEmote): its head turned up to him (actor._look), its tail wagging
   * and, in the long peek, an arm waving or a head nodding, sampled over a whole swing: does its outline on the screen (measured
   * as posed: bodyBox) reach under the ✕? Leaves in `_reach` the highest its box came (metres; 0 when nothing was measured).
   */
  _peekUnderX(a, top) {
    const G = this.game, m = a.model, x = xRect(G);
    this._reach = 0;
    if (!x) return false;
    const arm = m.pawPose?.leg === 'arm', t0 = m.time;
    for (const k in m.pose) m.pose[k] = 0;
    m.pose.crouch = top; m.snap(); m.update(0); m.group.updateMatrixWorld(true);
    const head = m.boneWorld('head', new V3()), c = G.camera.position;
    let yaw = Math.atan2(c.x - head.x, c.z - head.z) - a.heading; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const pitch = -Math.atan2(c.y - head.y, Math.hypot(c.x - head.x, c.z - head.z));
    m.pose.lookYaw = Math.max(-1.25, Math.min(1.25, yaw)); m.pose.lookPitch = Math.max(-0.6, Math.min(0.7, pitch));
    let under = false;
    m.pose.tailWag = 1; // (both peeks wag the tail: a long tail swings out sideways)
    for (const wave of [0, 1]) {
      m.pose.armWave = wave && arm ? 1 : 0; m.pose.nod = wave && !arm ? 0.7 : 0; m.snap();
      for (let j = 0; j < 8 && !under; j++) { // (over the slowest swing: a grown-up's wag, 6 rad/s; the nod 9, the arm 10)
        m.time = t0 + (j * TAU) / 6 / 8; m.update(0); m.group.updateMatrixWorld(true);
        const box = bodyBox(m.group); this._reach = Math.max(this._reach, box.max.y);
        let right = -Infinity, up = -Infinity;
        for (let i = 0; i < 8; i++) {
          const v = ndc(G, i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
          if (v.z < 1) { right = Math.max(right, v.x); up = Math.max(up, v.y); }
        }
        if (underX(x, right, up)) under = true; // (its outline on the screen, not a corner: hide-spots.js underX)
      }
    }
    m.time = t0;
    return under;
  }

  _light() {
    this.phase = 'seek'; this.t = 0; this.findT = 0; this.idle = 0; this.readyAt = this.game.time;
    this._dark.classList.remove('on');
    this.game.audio.sfx('twinkle', { gain: 0.5 }); // ("ready or not!")
  }

  /** A finger on the park while the game runs. */
  tap(ray, x, y) {
    const G = this.game, S = this.sig;
    this.idle = 0; this.taps++;
    if (performance.now() < this.palmUntil) { G.audio.sfx('boop', { gain: 0.15 }); return; } // (a palm: answered softly, nothing found, nothing wrong; nor a tap for the signs: the review of #190)
    if (this.phase === 'seek') S.taps.push({ t: G.time, ready: true }); // (taps while they count, hide or cheer are a keen child, not random play: review 3, 4)
    if (this.phase !== 'seek') { G.audio.sfx('boop', { gain: this.phase === 'cheer' || this.phase === 'home' ? 0.15 : 0.25 }); return; } // (every tap answers)
    if (this.readyAt != null) { S.reacts.push(G.time - this.readyAt); this.readyAt = null; } // (how soon after the light came back)
    const open = this.hiders.filter((h) => !h.found);
    // on a hider (what sticks out), or on the spot a hider is behind
    const hitA = G.pickActor(ray, open.map((h) => h.a));
    let h = hitA ? open.find((q) => q.a === hitA) : null;
    const s = h ? h.spot : this._spotAt(x, y);
    if (s) this.tapped.add(s);
    if (!h && s) h = open.find((q) => q.spot === s) ?? null;
    if (h) { this._found(h); return; }
    // one he found already (a double tap on a find, or a tap on one walking home): it is glad, and it is no wrong spot
    const done = this.hiders.filter((q) => q.found), hitDone = G.pickActor(ray, done.map((q) => q.a)) ?? (s ? done.find((q) => q.spot === s)?.a : null);
    if (hitDone) { hitDone.say('happy', 0.1); G.audio.sfx('tap', { gain: 0.35 }); this.again = (this.again ?? 0) + 1; S.again++; return; }
    if (s) { this._wrong(s); return; }
    // the grass: a little ripple where he tapped, the helper looks there, and the nearest hider giggles (a "warmer")
    S.grass++; this._his(); // (a search too: the peeks before it stand)
    const g = G.groundAt(ray, false);
    if (g) { G.fx.ripple(g.setY(0.05), 0xffffff, 0.8); this._look(g); this._warmer(g); }
    G.audio.sfx('tap', { gain: 0.4 });
  }

  /** The spot under a screen point: its picture (foot to top, as wide as it is), with a finger's slack. */
  _spotAt(x, y) {
    let best = null, bd = Infinity;
    for (const s of this.spots) {
      const q = this._spotQ(s, x, y);
      if (q < 1 && q < bd) { bd = q; best = s; }
    }
    return best;
  }

  /** How far a screen point is from a spot's picture: below 1 inside it (its ellipse, with a finger's slack). */
  _spotQ(s, x, y) {
    const G = this.game, r = G.canvas.getBoundingClientRect();
    const a = ndc(G, s.pos.x, 0, s.pos.z), b = ndc(G, s.pos.x, s.h, s.pos.z), d = viewDir(G, s.pos), w = s.w ?? s.r;
    const e = ndc(G, s.pos.x - d.z * w, s.h * 0.5, s.pos.z + d.x * w);
    const toPx = (v) => ({ x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height });
    const A = toPx(a), Bp = toPx(b), E = toPx(e), cx = (A.x + Bp.x) / 2, cy = (A.y + Bp.y) / 2;
    const hw = Math.max(Math.abs(E.x - cx), 26) + 16, hh = Math.max(Math.abs(A.y - Bp.y) / 2, 26) + 16;
    return ((x - cx) / hw) ** 2 + ((y - cy) / hh) ** 2;
  }

  /** Found (by his tap; `helped`: it popped up by itself at the end of the ladder). The ladder starts again for the next one. */
  _found(h, helped = false) {
    const G = this.game, a = h.a, S = this.sig;
    h.found = true; h.helped = helped; this.found++; this.findT = 0; this.step = 0; this.target = null;
    S.Ef += E_HIDER(this.rungNow); // (the empty covers a search for it was expected to take: mistakes so far, skill.js mistakes)
    G.coach?.hide('gHide'); // (the lesson's hand goes: he found one, or it popped up)
    if (!helped) {
      S.finds++; this._his(); S.ev.push({ t: S.active, k: 'right' });
      if (h.taught) S.shown = true; // (the one the lesson's hand showed him: the game holds his level, noUp; table.js Table.shown)
      // found by tapping most of the spots one by one: real play (a three-year-old searching), but it says nothing about
      // seeing a tail, so the game cannot move him up (skill.md 2.4)
      if (this.tapped.size >= 0.7 * this.spots.length) S.elim = true;
    }
    a.peekTop = null; // (emotes.js peekout: back to its own)
    a.model.pose.crouch = 0;
    a.faceCamera();
    G.fx.sparkle(a.centre(), 10, 0.5); G.fx.stars(a.bubbleAnchor(), 5);
    if (h.spot) this._wiggle(h.spot);
    a.play('hop', true); a.say('chirp'); // ("boo!": a bright chirp, never a roar at a three-year-old)
    this._after(0.5, () => a.say('giggle'));
    G.audio.sfx('find');
    const slot = this.found - 1, first = !this.helper;
    if (first) this.helper = a; // (the first one found helps him look for the others)
    this._after(1.1, () => { // and home to the front
      h.left = true; // (from here on the row's rule may lay it down where it stands still, _pose: not during the boo)
      a.goTo(this._homeAt(slot), { run: true, arrive: 0.35, then: () => { a.faceCamera(); a.play('giggle', true); } });
    });
    this._drawHud();
    const f = this._hud?.querySelector(`.hface[data-id="${a.data.id}"]`); if (f) { f.classList.add('pop'); }
    if (this.hiders.every((x) => x.found)) { this.phase = 'home'; this.t = 0; } // (the cheer once they are all home)
    else if (!first) { this._look(a.pos); this.helper.play('ooh', true); }
  }

  /** A search of his (a find, a wrong spot, the grass; not a tap on one found already): every peek waiting for him stands (table.js _his). */
  _his() { for (const e of this.sig.ev) delete e.st; }

  _wrong(s) {
    const G = this.game, S = this.sig;
    this.wrong++; S.wrong++; this._his(); S.ev.push({ t: S.active, k: 'wrong' });
    this._wiggle(s);
    const top = new V3(s.pos.x, s.h * 0.85, s.pos.z);
    // something funny flies out: butterflies, or a little bird
    if (this.wrong % 2) { G.fx.butterflies(top, 3); G.audio.sfx('flutter'); }
    else { G.fx.puff(top, 5, 0x9ad06a, 0.5); G.audio.sfx('tweet'); G.fx.notes(top, 2); }
    this._warmer(s.pos);
    this._look(top);
  }

  /** A wrong tap: the hider nearest to it giggles and lifts its tail ("warmer": pt2/emotions.md 3; it used to be one at random). */
  _warmer(p) {
    const G = this.game, open = this.hiders.filter((h) => !h.found && h.place);
    if (!open.length) return;
    const who = open.reduce((m, h) => (Math.hypot(h.a.pos.x - p.x, h.a.pos.z - p.z) < Math.hypot(m.a.pos.x - p.x, m.a.pos.z - p.z) ? h : m));
    const loud = !this.warm || G.time - this.warm.at > 1.5; // (a flurry of taps: one giggle, the tail stays up)
    this.warm = { id: who.a.data.id, at: loud ? G.time : this.warm.at, n: (this.warm?.n ?? 0) + 1 };
    this._after(0.4, () => { if (who.found) return; if (loud) who.a.say('giggle'); who.wag = 1.8; who.lift = 1.6; });
  }

  _wiggle(s, rustle = false) {
    const G = this.game;
    if (s.obj && !(s.wig > 0)) s.base = { x: s.obj.scale.x, y: s.obj.scale.y, z: s.obj.scale.z, rz: s.obj.rotation.z }; // (what it goes back to)
    s.wig = 0.6;
    G.audio.sfx('sand', { gain: 0.9 });
    if (rustle) for (let i = 1; i < 3; i++) G.audio.sfx('sand', { gain: 0.7, delay: i * 0.16 }); // (a rustle: shh-shh-shh)
    if (!s.obj) G.fx.puff(new V3(s.pos.x, s.h * 0.6, s.pos.z), 4, s.kind === 'rock' ? 0xd8d2c4 : 0x8fcf6a, 0.45); // (the scenery is one piece: it cannot move, leaves fly instead)
  }

  /** Round 1 of his first game (#191): the lesson's round. */
  get lesson() { return !!this.teach && this.round === 1; }

  /** The hider the ladder is about: the one he found hardest so far stays it; else the one that shows least (the lesson's round: the one that shows most). */
  _aim() {
    if (this.target && !this.target.found) return this.target;
    const all = this.hiders.filter((h) => !h.found && h.place), seen = all.filter((h) => h.peek?.shows);
    if (this.lesson) { // (the one that shows most of those a tap can find: one standing in front of another takes the tap)
      const by = [...all].sort((p, q) => (q.place.f ?? 0) - (p.place.f ?? 0));
      return (this.target = by.find((h) => this._bit(h)) ?? by[0] ?? null);
    }
    // (of those whose peek he can see, if any: a peek that never shows over a fern is no hint, and the hints went on it
    // while the others waited: review, seed 3 on a phone)
    const open = seen.length ? seen : all;
    this.target = open.length ? open.reduce((m, h) => ((h.place.f ?? 1) < (m.place.f ?? 1) ? h : m)) : null;
    return this.target;
  }

  /** When the step is due: the ladder's next step for the hardest-hidden one (LADDER, from the last find). */
  _ladder() {
    if (this.step >= LADDER.length || this.findT < (this.lesson && this.step < LESSON_LADDER.length ? LESSON_LADDER[this.step] : LADDER[this.step] + RUNGS[this.rungNow].hint)) return;
    const h = this._aim(); if (!h) return;
    const G = this.game, a = h.a, k = STEPS[this.step++], S = this.sig;
    this.ladder.push({ k, t: +this.findT.toFixed(2), id: a.data.id, round: this.round, rung: this.rungNow });
    if (k === 'rustle') { if (h.spot) { this._wiggle(h.spot, true); this._look(new V3(h.spot.pos.x, h.spot.h * 0.6, h.spot.pos.z)); } else this._look(a.pos); } // (its cover rustles; the helper looks there. No cover: it lies in plain sight)
    else if (k === 'giggle') { a.say('giggle'); h.wag = 2.5; h.lift = 2.5; this._sniff(h, false); } // (a giggle, its tail up over the cover; the helper turns to it and sniffs)
    else if (k === 'peek' || k === 'peekwave') { // its head comes up over the cover, a look at him, and it ducks back (with a wave and a sparkle the second time)
      if (k === 'peek') G.coach?.hide('gHide'); // (the lesson's hand goes as the peeks start: one thing pointing at a time; at the new floor the peek, 20 s, came as its third tap began, #189)
      a.peekTop = h.peek?.top ?? PEEK_TOP[0];
      a.play(k === 'peek' ? 'peekout' : 'peekwave', true);
      this._after(k === 'peek' ? 1.5 : 2.5, () => { if (!h.found && h.spot) this._wiggle(h.spot); });
      if (k === 'peekwave') this._sniff(h, true);
      if (h.peek?.shows) { S.hints++; S.ev.push(this.idle < GAP_MAX ? { t: S.active, k: 'hint' } : { t: S.active, k: 'hint', st: 1 }); } // (these two count: he needed to see it; one he could not see does not; one from an untouched stretch waits for his next search: _his)
    } else { this.helped = true; S.pops++; this._found(h, true); } // (still not found: it pops up by itself and runs home)
  }

  /**
   * Five minutes in all (GAME_MAX, the owner: "5 was fine"): the round he is in is the last. It cut in mid-search: all still
   * hidden stood up, waved and walked off with the others, no party, which read as the game breaking (the check of the
   * games for moments that confuse, after #238). Now whoever is still hidden pops up, one after another, "boo!", and runs
   * home, as the hint ladder's last step does (a helped find: S.pops); once all are home the game's big party plays, and
   * back to the park. It still ends as the time ending it, 'long' (_end): no star, his level as the rule says; only what he
   * sees changed. No hints, no lesson's hand and no idle end meanwhile.
   */
  _timeUp() {
    this.timeUp = true;
    // (his level from where he was when the time ran out, not from the pops that end the round: _end; the review of 21cdacc)
    this.upAt = { round: this.round, Ef: this.sig.Ef };
    this.game.coach?.hide('gHide');
    const left = this.hiders.filter((h) => !h.found);
    left.forEach((h, i) => this._after(0.3 + i * POP_GAP, () => { if (this.phase === 'seek' && !h.found) { this.helped = true; this.sig.pops++; h.upPop = true; this._found(h, true); } })); // (upPop: not his, _end; one he finds meanwhile is)
  }

  /**
   * The lesson's hand (round 1 of his first game, #191): TEACH_AT s after the last find, the coach taps the bit of the most
   * visible hider that shows (`_bit`), until he finds one himself (_found hides it) or the peeks start (the game's own hints
   * that count: one thing pointing at a time). Learned after two finished games (_end). Never a hint for his level (#211).
   */
  _teach() {
    const C = this.game.coach;
    if (!this.lesson || !C || C.learned('gHide') || this.findT < TEACH_AT || this.step > 2) return;
    const h = this._aim(); if (!h || h.found) return;
    C._want('gHide', { key: `gHide:${this.found}`, at: () => this._bit(h), gesture: 'tap', prio: 90, mode: 'hide', when: () => this.phase === 'seek' && !h.found && this.step <= 2 && this.lesson, onShow: () => { h.taught = true; } });
  }

  /**
   * A screen point of this hider he can see and where a tap finds it (`_finds`: the game's own picking, so never on another
   * hider in front of it): of its head, chest and hips (its hit spheres), the one farthest out of its cover's picture
   * (_spotQ) first; else its cover, half way up. Null when there is none on the screen.
   */
  _bit(h) {
    const G = this.game, a = h.a; if (a.removed || h.found) return null;
    const r = G.canvas.getBoundingClientRect(), px = (v) => ({ x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height });
    const on = (v) => v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
    const pts = a.model.hitSpheres().map((p) => ndc(G, p.x, p.y, p.z)).filter(on).map(px);
    if (h.spot) pts.sort((p, q) => this._spotQ(h.spot, q.x, q.y) - this._spotQ(h.spot, p.x, p.y)); else pts.reverse(); // (in plain sight: its head first)
    if (h.spot) for (const k of [0.5, 0.3, 0.7]) { const v = ndc(G, h.spot.pos.x, h.spot.h * k, h.spot.pos.z); if (on(v)) pts.push(px(v)); }
    return pts.find((p) => this._finds(h, p.x, p.y)) ?? null;
  }

  /** Whether a tap at (x, y) finds h, as `tap` decides it: a hider there (what sticks out) or the spot one is behind. */
  _finds(h, x, y) {
    const G = this.game, open = this.hiders.filter((q) => !q.found);
    const hit = G.pickActor(G._ray(x, y), open.map((q) => q.a));
    if (hit) return hit === h.a;
    const s = this._spotAt(x, y);
    return !!s && open.find((q) => q.spot === s) === h;
  }

  /**
   * The helper sniffs (no words), turned towards a hider; `far`: it walks to beside its cover first, on a side where it
   * stands in front of no hider still hidden (measured in the first runs: a step straight towards one put the counter, as
   * it was then, in front of it, and the peek that followed showed a tenth of its head instead of half). Nowhere free: it
   * sniffs where it is. No helper yet (nobody found this round): the hider's own hints are enough.
   */
  _sniff(h, far) {
    const c = this.helper, s = h.spot; if (!c || c.removed || !s) return;
    c.say('sniff'); c.play('sniff', true);
    if (!far) { c.facePoint(h.a.pos); c0(c, h.a.pos); return; }
    const d = viewDir(this.game, s.pos), off = (s.w ?? s.r) + c.radius + 0.35, near = Math.sign((c.pos.x - s.pos.x) * -d.z + (c.pos.z - s.pos.z) * d.x) || 1;
    // (beside it, else a little further out; each where its walk really ends: goTo keeps it inside the fence, and a point
    // moved in from beyond it was never checked and could stand right in front of the hardest one: review, seed 11)
    const cands = [near, -near, near * 1.7, -near * 1.7].map((k) => c._reachable(new V3(s.pos.x - d.z * k * off - d.x * 0.3, 0, s.pos.z + d.x * k * off - d.z * 0.3), 'walk'));
    const to = cands.find((p) => !this._blocks(c, p));
    this.sniffTo = to ?? null; this.sniffBlocked = cands.filter((p) => this._blocks(c, p)).length; // (tests: all four blocked, it sniffs where it stands)
    // (nowhere free: it sniffs where it stands, as it stands, its head turned to it: turned round, a long one stood across
    // another one's cover; #210, a node park: a brachiosaurus turned took 0.08 of a stegosaurus's share)
    if (to) c.facePoint(h.a.pos);
    c0(c, h.a.pos);
    if (to) this._after(1.1, () => { if (!h.found && this.phase === 'seek' && this.helper === c && !c.removed) c.goTo(to, { arrive: 0.2, then: () => { c.facePoint(h.a.pos); c.play('sniff', true); } }); }); // (found meanwhile: no walk to an empty cover; review)
  }

  /**
   * How high a hider's peek reaches where it lies (metres), as _peekFit measured it, 5 % over: the swing is sampled, and
   * a grown brachiosaurus's real peek came 7 cm (3 %) over the measure (node part 12). null: not measured.
   */
  _peekRoom(q) { return q.peek?.y1 ? q.peek.y1 * 1.05 : null; }

  /** Would `c` standing at p hide any hider still hidden from the camera (its box on the screen over the hider's, and nearer)? */
  _blocks(c, p) {
    const G = this.game, cam = G.camera.position, H = c.model.dims.height * c.model.scale, R = c.radius;
    const pts = []; for (const dx of [-R, R]) for (const y of [0, H]) pts.push(ndc(G, p.x + dx, y, p.z));
    const cb = { x0: Math.min(...pts.map((v) => v.x)), x1: Math.max(...pts.map((v) => v.x)), y0: Math.min(...pts.map((v) => v.y)), y1: Math.max(...pts.map((v) => v.y)) };
    return this.hiders.some((q) => {
      if (q.found || !q.place) return false;
      const B = bodyBox(q.a.model.group), up = Math.max(B.max.y, this._peekRoom(q) ?? B.max.y + q.a.model.dims.height * q.a.model.scale * 0.3);
      const vs = []; for (let i = 0; i < 8; i++) vs.push(ndc(G, i & 1 ? B.max.x : B.min.x, i & 2 ? up : B.min.y, i & 4 ? B.max.z : B.min.z)); // (its box, and room above for its peek: as high as its peek was measured to reach where it lies (_peekRoom), else a guess, 0.3 of its height; the guess was short for a grown brachiosaurus, 2.16 m of room for a peek to 2.64 m: #210)
      const qb = { x0: Math.min(...vs.map((v) => v.x)), x1: Math.max(...vs.map((v) => v.x)), y0: Math.min(...vs.map((v) => v.y)), y1: Math.max(...vs.map((v) => v.y)) };
      const over = cb.x1 > qb.x0 && cb.x0 < qb.x1 && cb.y1 > qb.y0 && cb.y0 < qb.y1;
      return over && Math.hypot(p.x - cam.x, p.z - cam.z) < Math.hypot(q.a.pos.x - cam.x, q.a.pos.z - cam.z);
    });
  }

  _allFound() {
    const G = this.game;
    this.phase = 'cheer'; this.t = 0;
    G.audio.sfx('twinkle');
    const all = this.hiders.map((h) => h.a).filter((a) => !a.removed);
    all.forEach((a, i) => this._after(i * 0.15, () => { a.faceCamera(); a.play(i % 2 ? 'hop' : 'cheer', true); }));
    const top = () => { const m = all.reduce((p, a) => Math.max(p, a.model.dims.height * a.model.scale), 1); return this.home.clone().setY(m + 0.5); };
    G.fx.confetti(top(), 50);
    this._drawHud();
    this.rec.rounds = (this.rec.rounds ?? 0) + 1; // (his level moves once a game, at its end: _end)
    G.persistSoon?.();
    // three rounds make a game: a bigger party, then back to the park (and the round the five minutes ran out in: _timeUp;
    // or in whose search they ran out, no next round: its count to five with no search at all, the review of 21cdacc)
    // (ahead: the next round would start after them, the review of 5706aff)
    if (!this.timeUp && this.round < ROUNDS && this.played + NEXT_T > GAME_MAX) this.timeUp = true;
    if (this.round >= ROUNDS || this.timeUp) {
      this._after(1.2, () => { G.fx.confetti(top().add(new V3(0, 0.3, 0)), 70); G.audio.sfx('chime'); all.forEach((a) => a.play('hop', true)); });
      this._after(4.2, () => this.leave(false, this.timeUp ? 'long' : 'done'));
      return;
    }
    // and the next round (everybody hides again)
    this._after(NEXT_T, () => this._round());
  }

  /**
   * The game is over (why: 'done' three rounds, 'idle' 2½ minutes without a tap, 'long' five minutes in all, 'night', '' the
   * ✕): his signals, and his level moves, once a game (dino/skill.js, the same rule as the table's games alone). Elsewhere
   * "the table" keeps the last game's signals (`lastSig`) for tests and the owner's calibration.
   */
  _end(why) {
    if (this.ended || !this.lv) return null;
    this.ended = true;
    const G = this.game, S = this.sig;
    // (a ✕ or night during the last round's party, or on the way home to it, ends a finished game: review 3, 1)
    // (the time up, _timeUp: its last round's party is no finished game, also when it was round 3, and a ✕ during it is the time's)
    const done = !this.timeUp && (why === 'done' || (this.round >= ROUNDS && (this.phase === 'cheer' || (this.phase === 'home' && this.hiders.every((h) => h.found)))));
    const left = done ? 'finished' : why === 'idle' ? 'sweep' : why === 'night' ? 'night' : why === 'long' || this.timeUp ? 'long' : 'x';
    const round = this.hiders.length ? this.hiders.filter((h) => h.found).length / this.hiders.length : 0;
    // (the time up mid-search: from where he was, the pops that ended the round not his, one he found meanwhile his: _timeUp)
    const up = this.upAt && { ...this.upAt, f: this.hiders.length ? this.hiders.filter((h) => h.found && !h.upPop).length / this.hiders.length : 0 };
    const progress = done ? 1 : up ? (Math.max(0, up.round - 1) + up.f) / ROUNDS : Math.max(0, Math.min(1, (Math.max(0, this.round - 1) + (this.phase === 'seek' || this.phase === 'home' || this.phase === 'cheer' ? round : 0)) / ROUNDS));
    const chance = S.chance.length ? S.chance.reduce((p, q) => p + q, 0) / S.chance.length : null;
    const rnd = SK.randomTapping({ taps: S.taps, right: S.finds, wrong: S.wrong, reacts: S.reacts, chance });
    // and this game's own (skill.md 2.4): most taps on the bare grass, fast
    const ts = S.taps.filter((x) => x.ready).map((x) => x.t).sort((p, q) => p - q);
    let burst = false;
    for (let i = 0, j = 0; i < ts.length; i++) { while (ts[i] - ts[j] > 3) j++; if (i - j + 1 > 6) { burst = true; break; } }
    if (S.taps.length >= 6 && S.grass / S.taps.length > 0.6 && burst) rnd.why.push('grass');
    // (peeks still waiting for him (he never came back, or made no search after them): called away, not help, also when the
    // last one popped up and ended the game while he was away; as at the table: #216's reviews B2, P3, P6)
    const ev = S.ev.filter((e) => !e.st), unseen = S.ev.length - ev.length;
    // (noUp: found by tapping every spot (elim), or one popped up by itself, the game's own helped find, whose peeks he may
    // never have seen (behind a fern): never up, as the table's friend's step, #219; the review of #216, P8)
    // (seeking: a hider still hidden in a round he searches: its empty covers are expected too, the step he is on, as the
    // table's sig.unit; the review of 858cfa6)
    const seeking = !!up || (this.phase === 'seek' && this.hiders.some((h) => !h.found));
    const sig = { game: 'hide', rung: this.rung, explore: this.explore, done, t: +S.active.toFixed(1), err: S.wrong, right: S.finds, hints: S.hints - unseen, acts: S.finds + S.wrong,
      progress: +progress.toFixed(2), left, struggle: SK.struggling(ev, S.active, 0, E_HIDER(this.rungNow)), quit: SK.gaveUp(ev, S.active), Eso: +((up ? up.Ef : S.Ef) + (seeking ? E_HIDER(this.rungNow) : 0)).toFixed(2), random: rnd.random || rnd.why.includes('grass'), why: rnd.why, taps: S.taps.length, again: S.again,
      pops: S.pops, grass: S.grass, elim: S.elim, noUp: S.elim || S.pops > 0 || !!S.shown, shown: !!S.shown, hiders: S.n, T: +S.T.toFixed(1), E: S.E, rounds: this.round };
    // (the same rule as the table's games alone: how it ended, played well, the level: dino/skill.js; #216, #214)
    const spec = { ...SPEC, T: () => Math.max(1, S.T), E: () => Math.max(0.5, S.E), well };
    sig.active = sig.t;
    SK.playedWell(sig, spec);
    const res = SK.adapt(this.lv, sig, spec);
    sig.y = +res.y.toFixed(2); sig.lv = +this.lv.lv.toFixed(2); sig.how = res.how; sig.star = res.star; // (no star of its own is paid here yet: res.star says whether one would be)
    // one he played with (the friend, or any that hid: everybody hides) asked for this game (a game wish, #217, #239): a
    // reasonable try (SK.triedWish: finished or the five minutes run out with finds or covers of his own, or most of it
    // played; not at random; played well or not) does the wish (its star and growth, the cap refilled: wishes.js _pay); no
    // try (left early, walked away, mashed; the night too, as wishes.js nightfall ends every wish) takes it away with no star
    const wants = (a) => a && !a.removed && G.wishes?.of(a)?.kind === 'game' && G.wishes.of(a).item === 'hide';
    const f = [this.friend, ...this.hiders.map((h) => h.a)].find(wants);
    if (f) {
      if (SK.triedWish(sig)) sig.wish = !!G.wishes.did(f, 'game', 'hide');
      else { G.wishes.drop(f, 'game', 'hide'); sig.wish = false; }
    }
    // and it counts towards its prize (src/prizes.js, #217 decision 3): the tenth brings the peekaboo bush, shown once all are let go (_release)
    if (res.star) this.prize = G.wonGame?.('hide') ?? null;
    if (done) G.coach?.done('gHide'); // (a finished game: the first-game lesson counts, learned after two, #191)
    this.lastSig = sig; HideSeek.lastSig = sig;
    if (G.table) G.table.lastSig = sig;
    G.persistSoon?.();
    return res;
  }

  /** The end: the ✕, 2½ minutes without a tap, five minutes in all (after its last round's party: _timeUp), night. Whoever is still hidden comes out and waves; then all is as before. */
  leave(now = false, why = '') {
    this._end(now ? 'night' : why);
    if (this.phase === 'out' || this.phase === 'done') { if (now) this._release(true); return; }
    this.phase = 'out'; this.t = 0; this.waits = [];
    this._dark?.classList.remove('on');
    if (now) { this._release(true); return; }
    let late = 0;
    // (hid: placed once this round; one between a re-placement's two frames has no place, and is no one at home: #210's
    // second review)
    const hidden = (h) => !h.found && (h.place || h.hid);
    const home = this.hiders.filter((h) => !hidden(h)); // (the ones already home, or not hidden yet)
    for (const h of this.hiders) if (hidden(h)) {
      const a = h.a;
      h.found = true; h.cameOut = true; a.peekTop = null; a.model.pose.crouch = 0; a.faceCamera(); // (cameOut: from its cover, not the row: _walkIn)
      this._after(0.2 + late * 0.2, () => { a.play('wave', true); a.say('giggle'); if (h.spot) this._wiggle(h.spot); });
      late++;
    }
    // (one found a moment ago, still at its cover in its "boo!" or on its way home, is no part of the row: it walks in
    // from where it is with room looked for, as one that came out, and runs home no more (the ✕, the idle or the time
    // ending the game in that second: it stood at its cover, was taken for the row and let go to comeBackIn with no room
    // looked for; a review of #212)
    for (const h of home) if (h.found && !h.a.removed && (!h.left || h.a.target)) { h.cameOut = true; h.a.stop(); h.a.setState('idle'); }
    for (const h of home) if (!h.a.removed) h.a.play('wave', true); // (the ones home wave too)
    this._after(1.8 + late * 0.2, () => this._walkIn());
  }

  /**
   * Before they are let go: one that hid outside the fence walks back in first, still the game's (let go out there, the
   * fence slid it in at up to 18 times walking speed: #183), to the line it comes back in to (Actor.inside), with room
   * round it; then all are let go (after the longest walk and 1.5 s more, 5 to 10 s: #210, one 5.8 m out was let go at 5 s
   * still walking, beside another, and they shoved apart). One that stands where it may stand already stays (the row at
   * the front; one still hidden only inside comeBackIn's line, else it would step in once let go with no room looked for).
   */
  _walkIn() {
    const G = this.game, W = G.world, far = [];
    let cap = 5;
    for (const a of this.touched) {
      if (a.removed) continue;
      // (where it may stand already, as the row at the front: it stays; room is looked for only for one that must walk, the
      // review of the fourth review. Measured against comeBackIn's line instead, the outer two of four grown-ups in the row
      // on an upright screen walked, one 1.8 m aside: #210's review)
      // One that came out from its cover at the end is no row: outside the line it walks, with room (#210's review: two just
      // inside the fence, let go, were walked in by comeBackIn with no room looked for, and shoved apart at 3 times walking speed)
      const row = !this.hiders.find((x) => x.a === a)?.cameOut;
      if ((a._reachable?.(a.pos.clone(), 'walk') ?? a.pos).distanceTo(a.pos) <= 0.05 && (row || (a.inside?.() ?? a.pos).distanceTo(a.pos) <= 0.05)) continue;
      // (to the line it comes back in to once let go (Actor.inside, comeBackIn), and right onto it (arrive 0.1: comeBackIn
      // walks on above 0.3): it walked to just inside the fence, stopped, and walked on again when let go, and the room was
      // looked for at a spot that was not its last, #210)
      const p = a.inside?.() ?? W.clamp(a.pos.clone(), a.radius + 0.6);
      const back = this._roomy(a, p);
      // (cap: the longest walk at its own pace, a boo-boo's slower one too (Actor._move: 0.62), and 1.5 s; #210's second review)
      if (back.distanceTo(a.pos) > 0.05) { far.push(a); cap = Math.max(cap, a.pos.distanceTo(back) / Math.max(0.3, (a.walkSpeed ?? 1) * (a.data?.ouch ? 0.62 : 1)) + 1.5); a.goTo(back, { arrive: 0.1, then: () => a.setState('idle') }); }
    }
    if (!far.length) { this._release(); return; }
    this.walking = far; this.walkT = 0; this.walkCap = Math.min(10, cap);
  }

  /**
   * Where it really walks to for p (Actor.goTo keeps it inside the fence while the game holds it), or for a spot beside p
   * along the fence, with room round it: not in another dinosaur's personal space (where it stands, or where it walks
   * to). Two hiders walked in to the same bit of fence and, let go, shoved apart at 3½ times walking speed (the node
   * tests on one park); the first fix checked the point asked for, not the one walked to (the review of #190).
   */
  _roomy(a, p) {
    const G = this.game, to = (q) => a._reachable?.(q, 'walk') ?? q, line = (q) => a.inside?.(q) ?? this.game.world.clamp(q.clone(), a.radius + 0.6);
    // (how much room: the least, over the others, of how far it is from where each stands or walks to over how far their
    // shoulder and hip circles, whichever way they face, reach together (Actor's personal space); 1 and more: free)
    const room = (q) => Math.min(Infinity, ...G.actors.filter((o) => o !== a && !o.removed).map((o) => { const t = o.target ?? o.pos; return Math.hypot(q.x - t.x, q.z - t.z) / (a.sepR + a.sepOff + o.sepR + o.sepOff); }));
    const first = to(p);
    let best = first, most = room(first);
    if (most >= 1) return first;
    const l = Math.hypot(p.x, p.z) || 1, tx = -p.z / l, tz = p.x / l; // (along the fence: across the line from the middle; the way in was no direction for one just outside, p = a.pos: the fourth review)
    for (let i = 1; i <= 24; i++) {
      const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, q = to(line(new V3(p.x + tx * s, 0, p.z + tz * s))), k = room(q);
      if (k >= 1) return q;
      if (k > most) { best = q; most = k; }
    }
    // (nowhere free within 4.8 m: where there is most room, not the first spot (#210, a node park: two hiders walked in to
    // spots 0.15 m apart, the line between the others too short for 16 tries, and were shoved apart at 3 times walking speed)
    return best;
  }

  /** Everything back as it was: the dinosaurs free (inside the fence again), the props gone (at once at night: `now`), the mode 'play'. */
  _release(now = false) {
    const G = this.game;
    if (this.phase === 'done') return;
    this.phase = 'done'; this.waits = [];
    if (this._onDown) removeEventListener('pointerdown', this._onDown, true);
    for (const s of this.spots) if (s.wig > 0 && s.obj && s.base) { s.wig = 0; s.obj.rotation.z = s.base.rz; s.obj.scale.set(s.base.x, s.base.y, s.base.z); } // (a wiggle cut off by the night: its own size and lean back)
    for (const a of this.touched) {
      a.poseHook = null; a.frozen = false; a.peekTop = null;
      if (a.removed) continue;
      for (const k in a.model.pose) a.model.pose[k] = 0;
      a.stop(); a.setState('idle'); a.idleFor = rand(0.5, 1.5); a.lookTime = 0;
      a.outside = 12; // (it may be outside the fence, behind its spot: it walks back in, Actor.comeBackIn, instead of sliding)
      a.comeBackIn?.();
    }
    this.touched.clear();
    this._clearProps(now);
    this.spots = [];
    this._dark?.remove(); this._dark = null;
    this._hud?.remove(); this._hud = null;
    if (G.parkGame === this) G.parkGame = null;
    if (G.mode === 'hide') G.setMode('play');
    // the tenth game played well: its prize's box over the park (ui/prize.js; ended by the night, Game.setNight gives it at once)
    if (this.prize) { G.prizeBox?.show(this.prize, this.friend, 'park'); this.prize = null; }
  }

  state() {
    const S = this.sig;
    return {
      phase: this.phase, round: this.round, rounds: ROUNDS, helped: !!this.helped, level: this.rung, rung: this.rung, rungNow: this.rungNow, explore: this.explore, show: this.show,
      helper: this.helper?.data.id ?? null, friend: this.friend?.data.id ?? null, unstuck: this.unstuck ?? 0, moved: this.moved ?? 0, again: this.again ?? 0, taps: this.taps, wrong: this.wrong, found: this.found, findT: +this.findT.toFixed(2),
      hud: this._hud ? { dots: [...this._hud.querySelectorAll('.hdots i')].map((d) => d.className), faces: [...this._hud.querySelectorAll('.hface')].map((f) => ({ id: +f.dataset.id, found: f.classList.contains('found') })) } : null,
      step: this.step, target: this.target?.a.data.id ?? null, ladder: this.ladder, warm: this.warm,
      sig: { active: +S.active.toFixed(1), finds: S.finds, wrong: S.wrong, grass: S.grass, hints: S.hints, pops: S.pops, T: +S.T.toFixed(1), E: S.E, elim: S.elim }, lastSig: this.lastSig ?? null,
      spots: this.spots.map((s) => ({ kind: s.kind, src: s.src, x: +s.pos.x.toFixed(2), z: +s.pos.z.toFixed(2), h: +s.h.toFixed(2) })),
      hiders: this.hiders.map((h) => ({ id: h.a.data.id, found: h.found, helped: !!h.helped, spot: h.spot ? this.spots.indexOf(h.spot) : -1, f: h.place?.f != null ? +h.place.f.toFixed(3) : null, ok: !!h.place?.ok, pin: h.place?.pin ?? null,
        peek: h.peek ? { top: h.peek.top, shows: h.peek.shows, k: h.peek.k } : null, covered: !h.found && covered(this.game, h.a), x: +h.a.pos.x.toFixed(2), z: +h.a.pos.z.toFixed(2) })),
      props: this.props.length, dark: !!this._dark?.classList.contains('on'),
    };
  }
}

/** A dinosaur looks at a point (a turn of the head; the body follows when it is far round). */
function c0(c, p) { if (!c) return; c.lookTarget = new V3(p.x, (p.y ?? 0) + 0.4, p.z); c.lookTime = 1.6; }

// ------------------------------------------------------------------------------------------------- the table's plugin
export default {
  id: 'hide',
  turns: false,
  park: true, // (played in the park, not on the table: the table closes and `play` starts it)
  // (his level is the shared rule's, save.games.lv.hide; `level` is a save's from before it, read once as where he starts)
  clean: (raw) => ({ level: Math.max(0, Math.min(V1_TOP, Math.floor(+raw?.level || 0))), rounds: Math.max(0, Math.floor(+raw?.rounds || 0)) }), // (level: the first ladder's, from before the shared rule; read only once he has played a game, rounds, #189)

  /** Its picture at the table: a big bush with a tail sticking out, and a pair of eyes peeking over it. */
  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), a = T.actor;
    // the tail first (behind the bush), then the bush
    g.fillStyle = '#7a9a4a'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(132, 128); g.quadraticCurveTo(170, 118, 184, 92); g.quadraticCurveTo(176, 126, 136, 146); g.closePath(); g.fill(); g.stroke();
    if (a) { const img = T.game.icons.dino(a.data.sp, a.data.seed, a.stage); g.save(); g.beginPath(); g.rect(0, 0, 192, 92); g.clip(); g.drawImage(img, 52, 30, 90, 90); g.restore(); }
    g.fillStyle = '#3f9e46';
    for (const [x, y, r] of [[60, 130, 46], [104, 116, 52], [140, 138, 38], [86, 150, 40]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.fillStyle = '#5cbf55';
    for (const [x, y, r] of [[56, 118, 22], [104, 100, 26], [140, 128, 16]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(14, 182); g.lineTo(178, 182); g.stroke();
    return c;
  },

  /** The table's picture was tapped: the table closes and the game starts in the park with the one he played with. */
  play(G, actor, rec) { const h = new HideSeek(G, actor, rec); h.begin(); return h; },

  // (a table game's hooks, unused: the table never runs this one itself)
  start() { return {}; },
  layout() {},
  result: () => null,
  nudge: () => null,
  state: () => ({}),

  css: `
#hud[data-mode="hide"] .xbtn { display: grid; }
#hud[data-mode="hide"] .top { z-index: 3; }
#hud[data-mode="hide"] .gear, #hud[data-mode="hide"] .bar, #hud[data-mode="hide"] .right > :not(.xbtn),
#hud[data-mode="hide"] .pocket, #hud[data-mode="hide"] .faces, #hud[data-mode="hide"] .areas, #hud[data-mode="hide"] .meter,
#hud[data-mode="hide"] .banner, #hud[data-mode="hide"] .games { opacity: 0; pointer-events: none; visibility: hidden; }
.hidedark { position: absolute; inset: 0; background: #0b0f1e; opacity: 0; pointer-events: none; transition: opacity .6s ease; z-index: 2; }
.hidedark.on { opacity: 0.94; }
/* the rounds and who is still hidden (play test 3: "no round or missing counter"): at the top in the middle, in the sky,
   nothing to touch; a face grey until its dinosaur is found, then in colour with a little pop */
.hidehud { position: absolute; top: max(8px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); z-index: 3; display: flex; flex-direction: column; align-items: center; gap: 5px; pointer-events: none; }
.hidehud .hdots { display: flex; gap: 9px; }
.hidehud .hdots i { width: 13px; height: 13px; border-radius: 50%; border: 2.5px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); }
.hidehud .hdots i.now { background: rgba(255,255,255,.45); }
.hidehud .hdots i.done { background: #ffd23d; border-color: #ffd23d; }
.hidehud .hfaces { display: flex; gap: 6px; }
.hidehud .hface { width: 46px; height: 46px; border-radius: 50%; background: rgba(255,255,255,.8); box-shadow: 0 2px 6px rgba(0,0,0,.25); display: grid; place-items: center; overflow: hidden; }
.hidehud .hface canvas { width: 88%; height: 88%; object-fit: contain; filter: grayscale(1) opacity(.45); transition: filter .4s; }
.hidehud .hface.found canvas { filter: none; }
.hidehud .hface.pop { animation: hface-pop .5s ease; }
@keyframes hface-pop { 40% { transform: scale(1.35); } }
@media (max-height: 500px) { .hidehud .hface { width: 36px; height: 36px; } .hidehud .hdots i { width: 11px; height: 11px; } }
`,
};
