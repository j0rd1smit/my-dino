// The games table (#157, a LAB: only in a test slot with save.labs ['games'], see Game.labOn). A scene of its own, like
// the binoculars: the park's buttons go; the dinosaur he plays with stands big in a column on the left, chest up, leaning
// towards the table; the wooden table with the game fills the rest of the screen, top to bottom (owner, play test of
// 27 Dec 2026: a lot of the screen was sky, the dinosaur's head above the table). Its badge and pile are beside the board
// on its side, his on the far side. The way in: a button in the park beside the binoculars (the one he just tapped, else
// one of them at random, not the last one when others are here, sits down at once; the faces on the table swap who plays). (A picture in the close-up's play pocket was tried
// and dropped: "an odd fit alongside the tricks", the owner.) At the table: the games as pictures, always in the same
// order; a tap starts one. Two games, real rules, a real winner; the dinosaur goes easy and finds his level, fast
// (dino/opponent.js). Turn and turn about who starts.
//   - memory: dinosaurs on the cards (his own first), 5 to 15 pairs as he gets good; a pair found is another go, and its
//     name is said; the piles beside the board grow into columns, so the bigger pile is the taller one.
//   - tic-tac-toe: his mark (binoculars; a tap on his badge changes it: an apple, a heart, a star, a flower), its own footprints.
// Whose turn shows on the board itself: his turn, the cards breathe; its turn, the board dims and the dinosaur leans over
// to the card it picks. Every tap answers (a card that cannot be turned now wiggles; during its turn it holds up a paw).
// The red ✕ leaves (back to the close-up, its play pocket open, or the park). Nothing to read; nothing asked of him in
// the park meanwhile (the mode is not 'play': no wishes, no presents land, no games of their own).
// Reviews of the first version (UX and game design, 27 Dec 2026): notes/games/.
import * as THREE from '../three.js';
import { t, dinoText } from '../engine/i18n.js';
import * as O from '../dino/opponent.js';
import * as SK from '../dino/skill.js';
import { SPECIES_IDS } from '../dino/species.js';
import { EMOTES } from '../dino/emotes.js';
// The lab's own games load only when the table first opens (only in a test slot): a child's game never loads them, and an
// error in one cannot touch his park (structure review, 28 Dec 2026)
let LAB_GAMES = [], PLUGINS = {}, labLoad = null;
/** (exported for the node harness, which loads them once before any game: tools/sim/harness.mjs) */
export const loadLab = () => (labLoad ??= import('./games/index.js').then((m) => { LAB_GAMES = m.LAB_GAMES; PLUGINS = m.PLUGINS; }, (e) => { console.warn('games lab: not loaded', e); }));

const V3 = THREE.Vector3;
/** Each game's first-time hand (its coach skill), learned at once for a child who played the game before it came. */
const OLD_HANDS = { memory: 'card', ttt: 'square', song: 'song', spotdiff: 'spot', jigsaw: 'jigsaw' };
const GAMES = ['memory', 'ttt']; // (the order never changes: a child who cannot read finds things by where they are); then the lab's own games (games/index.js)
// The menu's order: the games against the dinosaur first (memory, tic-tac-toe, then the lab's turns: true games), then
// the ones he plays alone, then the ones that leave the table for the park (hide and seek), each kind in games/index.js's
// order (table-ux.md 3: he finds a game by its place; a new game never moves the others of another kind)
const kindOf = (id) => (!PLUGINS[id] || PLUGINS[id].turns ? 0 : PLUGINS[id].park ? 2 : 1);
const allGames = () => [...GAMES, ...LAB_GAMES.filter((id) => PLUGINS[id])].map((id, i) => [id, kindOf(id) * 1000 + i]).sort((a, b) => a[1] - b[1]).map(([id]) => id);
const MENU_MAX = 240, MENU_MIN = 72; // px: a menu picture (the grid gives the biggest that fit, never a scroll)
// (owner, play test 3, 29 Dec 2026: "the auto exits are slightly too fast; only on really long periods without interaction":
// the menu was 30 s, a game 45 s)
const MENU_IDLE = 90; // seconds untouched at the table's menu: back to where he came from
const NUDGE = 20, SWEEP = 150; // his turn untouched: the hint ladder starts; then the game is put away (no result)
// The hint ladder (#192, notes/games/README.md "Hints"): one for every game. It starts when his turn has gone NUDGE s
// untouched, or STUCK s of his active time without a step (a game's skill.stuck instead: spot the difference 35, the
// jigsaw 45), and climbs while nothing moves: 1 the thing glows and wiggles and the friend looks at it; 2 again, and the
// friend peeks at it; 3 the friend shows it (its footprints walk there); 4 the friend does the step with him (memory,
// tic-tac-toe, a game's help(T)). LADDER[n] s of his turn after rung n (the first at once; after the last, the ladder ends,
// should no step have come). A step (his own or the friend's) ends it; the next stuck stretch starts it again; after an
// untouched one nothing more until he touches.
const STUCK = 40, LADDER = [0, 15, 20, 25, 25];
const GAP_MAX = 15; // s: a gap without a touch counts at most this much active time (his signals: skill.md 1.3)
const SHOW_MISS = 1.6, SHOW_DINO_MISS = 2.0, SHOW_PAIR = 1.1; // seconds two turned cards stay up
const PALM_MS = 150; // two fingers down this close together: a palm (neither counts); a finger resting longer blocks nothing
// a tap that makes a move waits for its lift, or this long, before it acts: a palm's other fingers land within it, and then
// none of them acts (#193; a whole hand lands within about 60 ms). A quick tap acts as it lifts, so it feels immediate.
const GRACE = 90; // ms
const END_T = 4.6; // seconds the end of a game shows (the winner's side, his pile counted out loud) before the menu
const FACE_MIN = 0.4, FACE_MAX = 0.6; // its face's share of its box at the table (the larger of width and height), #188
const TABLE_HOP = 0.5; // the friend at the table hops this much of its usual height (a cheer still reads: arms, mouth, tail), so its head stays in its column (#188 review)
// …and its swish (who is it's armour mime) swings its body this much, its tail sweeping on its own instead (emotes.js: the
// whole body's swing took a long neck's head out of its column; up to 0.3 kept every head in), and its sniff (who is it's
// dig) dips its head this much (the whole dip took it behind the table; up to 0.5 kept every head in). A spin ("found
// it!") stays whole: its head leaves the column for a moment of the turn and is back by its end (#200)
const TABLE_SWISH = 0.25, TABLE_DIP = 0.4;
const RISE = 0.75; // at the table its head rises at most this many (full) hop heights in a cheer or a hop (measured, all species, both stages: 0.40–0.74; the cheer tips its head up too)
const SINK = 0.3; // …and it sinks at most this share of its head's height (the head bone's) when it is sad (he won: 6.6 s; measured 0.19–0.28) or bumps its head (0.21)
const NEAR_GAP = 1.05; // the camera stays this far in front of its snout (the camera's near plane is 0.5 m; it leans and hops: at 0.9 a baby's cheer came to 0.42 m)
// its head turned, either way: to the cards, as _lookAt turns it (up to about 30°, measured at its head's joint), and sad's
// "no, no" (up to 0.27 rad, shared out as model.js does: 0.38 at the head's joint, 0.62 by the chest and neck round the
// neck's base, so a long neck carries its head sideways: fourth review of #188), with its head tipped sideways up to 0.44
// rad (a crest or a frill above the joint leans out: fifth review). [joint sin, cos, swing sin, cos, tip]
const TURNS = [[Math.PI / 6, 0, 0], [0.27 * 0.38, 0.27 * 0.62, 0.44]].map(([j, w, r]) => [Math.sin(j), Math.cos(j), Math.sin(w), Math.cos(w), r]);
const PILE_GLANCE = 0.35; // he won: the friend glances at his pile only part of the way in its column (_lookAt's reach; looking there fully, then sad's own turn, a long neck carried its head out of its column: fifth review of #188). Upright it has the width: all the way.
const LINGER = 5; // a game's finished picture (`linger`) stays until he has not touched the table for this long
const GAME_STARS = 3; // stars games can pay before he takes care of a dinosaur again
const DINO_W = 0.3; // the dinosaur's column (a fraction of the width); the table is the rest
const PORTRAIT_BAND = 0.34; // a tablet held upright: the dinosaur in a band across the top, the table below
// a game he plays alone (turns: false): no opponent on the screen, so the friend's column is narrower and the board takes
// the room (owner's play test 2: "it looks like we have an opponent dino"; notes/games/pt2/table-ux.md). A game may keep
// the wide column (wideFriend: true, e.g. while the friend dances)
const SOLO_W = 0.22, SOLO_W43 = 0.26, SOLO_BAND = 0.26;
const MAX_CARD = 140, MAX_TTT = 640; // px: a desktop does not get a blown-up phone
// its feelings during a game (play test 2, notes/games/pt2/emotions.md): feel() plays them, one a move, and holds the caps
const SAD_END = 7.0, SWOON_END = 4.6; // seconds the end waits when he won: the whole sad (6.6 s), or the 3rd loss in a row's comic swoon and good sport
const SOUND_CAP = { gulp: 2, foiled: 2 }; // its sound at most this often a game; then the pose alone
const SAME_GAP = 6; // the same reaction again within this many seconds: silent
const DART = 0.8; // nervous: its look goes between the danger and him every so often (a tell: only below TELL_S)
const TELL_S = 0.6;
const MARKS = ['binoc', 'apple', 'heart', 'star', 'flower']; // his mark: a tap on his badge goes round them; binoculars first (owner, play tests of 27 and 28 Dec 2026)
/** Round feet (an elephant's print); everybody else walks on three toes. */
const ROUND_FEET = new Set(['triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'styracosaurus', 'diplodocus']);

const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };

/** Its footprint (svg): three toes, or a round one. */
function footSvg(sp) {
  if (ROUND_FEET.has(sp)) return '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="38" rx="17" ry="15" fill="#ffb347" stroke="#fff" stroke-width="3"/>'
    + [[16, 18], [32, 13], [48, 18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#ffb347" stroke="#fff" stroke-width="2.5"/>`).join('') + '</svg>';
  return '<svg viewBox="0 0 64 64"><g fill="#ffb347" stroke="#fff" stroke-width="3" stroke-linejoin="round">'
    + '<path d="M32 60c-8 0-12-6-10-13l4-10h12l4 10c2 7-2 13-10 13z"/><path d="M27 39L10 12l6-3 17 26z"/><path d="M29 37V5h6v32z"/><path d="M37 39l17-27-6-3-17 26z"/></g></svg>';
}

/** His mark: binoculars, a red apple, a pink heart, a yellow star or a purple flower (white edged, like its footprint). */
function markPic(k = 'apple') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round';
  const shine = (x, y) => { g.fillStyle = '#ffffff66'; g.beginPath(); g.ellipse(x, y, 9, 15, -0.4, 0, Math.PI * 2); g.fill(); };
  if (k === 'binoc') { // two dark-blue barrels with light lenses and a bridge (his binoculars in the park are blue too)
    g.fillStyle = '#2f5d9e';
    g.beginPath(); g.roundRect(52, 44, 24, 22, 6); g.fill(); g.stroke();
    for (const x of [36, 92]) { g.beginPath(); g.roundRect(x - 24, 30, 48, 78, 16); g.fill(); g.stroke(); }
    for (const x of [36, 92]) { g.fillStyle = '#9fe3ff'; g.beginPath(); g.arc(x, 88, 17, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(x - 6, 82, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2f5d9e'; }
  } else if (k === 'heart') {
    g.fillStyle = '#ff4f8b';
    g.beginPath(); g.moveTo(64, 114); g.bezierCurveTo(10, 78, 6, 40, 30, 26); g.bezierCurveTo(46, 17, 60, 26, 64, 38);
    g.bezierCurveTo(68, 26, 82, 17, 98, 26); g.bezierCurveTo(122, 40, 118, 78, 64, 114); g.closePath(); g.fill(); g.stroke(); shine(36, 52);
  } else if (k === 'star') {
    g.fillStyle = '#ffd23d'; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 58, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(64 + Math.cos(a) * r, 68 + Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke(); shine(52, 60);
  } else if (k === 'flower') {
    g.fillStyle = '#a66bff';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.beginPath(); g.arc(64 + Math.cos(a) * 30, 66 + Math.sin(a) * 30, 24, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.fillStyle = '#ffd23d'; g.beginPath(); g.arc(64, 66, 18, 0, Math.PI * 2); g.fill(); g.stroke();
  } else {
    g.fillStyle = '#e8352f';
    g.beginPath(); g.moveTo(64, 34); g.bezierCurveTo(92, 14, 122, 40, 112, 76); g.bezierCurveTo(104, 108, 80, 118, 64, 108);
    g.bezierCurveTo(48, 118, 24, 108, 16, 76); g.bezierCurveTo(6, 40, 36, 14, 64, 34); g.closePath(); g.fill(); g.stroke(); shine(42, 56);
    g.strokeStyle = '#7a4a22'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 36); g.lineTo(68, 14); g.stroke();
    g.fillStyle = '#4caf50'; g.beginPath(); g.ellipse(84, 18, 16, 8, -0.4, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/**
 * Its face in the rest pose, in model units: the points the head and jaw bones carry (a frill, horns, a crest, a dome
 * included), at most about 300 of them, as [x, y, z, …]. Measured once per built model (#188).
 */
function headPts(m) {
  const b = m?.built, g = b?.geometry;
  if (!g?.attributes?.skinIndex || b.B?.head == null) return null;
  if (b._headPts !== undefined) return b._headPts;
  const P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, hd = [b.B.head, b.B.jaw], all = [];
  for (let i = 0; i < P.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (hd.includes(I.getComponent(i, k))) w += W.getComponent(i, k);
    if (w >= 0.6) all.push(i);
  }
  const step = Math.max(1, Math.ceil(all.length / 300)), out = [];
  for (let j = 0; j < all.length; j += step) out.push(P.getX(all[j]), P.getY(all[j]), P.getZ(all[j]));
  return (b._headPts = out.length >= 12 ? out : null);
}

export class Table {
  constructor(game) {
    this.game = game;
    this.actor = null; this.via = null; this.kind = null; this.g = null;
    this.idle = 0; this.waits = []; this.downs = []; this.held = new Set(); this.palmUntil = 0; this.waveT = 0; this.waitT = 0;
    this.pend = []; // (taps that make a move, waiting for their lift or GRACE: tap())
    this.lad = { on: false, n: 0, t: 0, why: null, el: null }; // (the hint ladder: _ladder())
    this.rnd = Math.random;
  }

  get active() { return !!this.root; }

  // ------------------------------------------------------------------ open, close
  /** via: 'park' (the button: one of those here sits down, at random, not the last one); 'visit' (with that dinosaur, no faces to swap: unused since the close-up door went). */
  open(actor, via, tapped = null) {
    const G = this.game;
    this.via = via; this.idle = 0;
    this.root = el('div', 'gtable');
    this.root.dataset.via = via;
    this.board = el('div', 'gboard');
    this.mine = el('div', 'gside me'); this.theirs = el('div', 'gside it');
    this.mine.append(el('div', 'who'), el('div', 'pile'));
    this.theirs.append(el('div', 'who'), el('div', 'pile'));
    this.menu = el('div', 'gmenu');
    this.faces = el('div', 'gfaces'); // (who plays: a small strip at the bottom of the friend's own column, on the menu only)
    this.marker = el('div', 'gmark');
    this.fade = el('div', 'gfade');
    this.root.append(this.fade, this.mine, this.board, this.theirs, this.menu, this.faces, this.marker);
    const me = this.mine.querySelector('.who'); // his badge: a tap changes his mark
    me.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!this._palm()) this._nextMark(); });
    // a palm: two fingers that land together count for nothing (the first one's move is still waiting: tap(), #193); a
    // finger resting on the table blocks nothing. Heard on the window while the table is open (open()): the table's root
    // lets touches through outside its pieces, so a hand's heel on the friend or beside the board was never seen and the
    // first finger's move acted (the second review of #193)
    this.root.addEventListener('pointerdown', (e) => {
      this.held.add(e.pointerId);
      this.idle = 0; G.idle = 0; this._nudged = false; this.waitT = 0;
      this._tapSig(e);
    }, true);
    // (the fingers resting on the table: a finished picture stays under one held still, review pt3 T5)
    // (heard on the window: a finger lifted after the table closed under it, or off the table, never stays held: review pt3 #1)
    this.held.clear(); this.pend.length = 0;
    // (a lift lets that finger's waiting move act at once; a cancelled finger's never acts: tap())
    this._lift ??= (e) => { this.held.delete(e.pointerId); this._lifted(e); };
    this._down ??= (e) => {
      // (when the finger landed, by the event's own time: a long frame on a slow tablet between two fingers of one hand
      // ran their handlers past PALM_MS apart, and the first finger acted (#210); the handler's time if it has none)
      const now = performance.now(), ts = e.timeStamp, t = Number.isFinite(ts) && ts > 0 && Math.abs(now - ts) < 5000 ? ts : now;
      this.downs = this.downs.filter((d) => t - d.t < PALM_MS);
      if (this.downs.some((d) => d.id !== e.pointerId)) { this.palmUntil = now + 400; this.pend.length = 0; }
      this.downs.push({ id: e.pointerId, t });
    };
    addEventListener('pointerup', this._lift, true); addEventListener('pointercancel', this._lift, true);
    addEventListener('pointerdown', this._down, true);
    // (a finger moving on the table is play too: digging, dragging a piece; the games need not touch the idle clocks)
    this.root.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') { this.idle = 0; G.idle = 0; } }, true);
    G.hud.root.append(this.root);
    this._resize = () => { this.layout(); if (this.actor) this.frame(); };
    addEventListener('resize', this._resize);
    if (!actor && via === 'park') actor = this._partner(tapped);
    if (actor) this.seat(actor); else this.showMenu();
    // (their pictures join the menu when they come: every table opened before then waits for them, not only the one that
    // asked first; a table opened while the first one's load was on its way never got them, node tests 29 Dec)
    if (!LAB_GAMES.length) { const me = this.root; loadLab().then(() => { if (this.root === me && me && !this.kind && me.dataset.phase === 'menu') this.showMenu(); }); }
  }

  /**
   * From the park: one of the dinosaurs here at random, not the one he played with last (owner, play test 3: "the dino it
   * picks by default should be random, so that it spreads the playing around if he does not choose"; it used to be the
   * last partner, so the same friend sat down every time). He chooses another with the faces on the menu. One he has just
   * tapped (its ring still shows, a few seconds) is his choice: that one comes (review pt3 T6).
   */
  _partner(tapped = null) {
    const G = this.game, here = G.actors.filter((x) => !x.removed && !x.asleep && x.data.area === G.save.area);
    if (tapped && here.includes(tapped)) return tapped;
    const fresh = here.length > 1 ? here.filter((a) => a.data.id !== G.save.games?.with) : here;
    return fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : null;
  }

  /** The dinosaur he plays with comes to the table. */
  seat(a) {
    const G = this.game;
    if (this.actor && this.actor !== a) this._release(this.actor);
    if (this.itLostBy !== a.data.id) { this.itLost = 0; this.itLostBy = a.data.id; } // (its losses in a row are this friend's, a closed table between or not: review 1 I)
    this.actor = a; a.hopK = TABLE_HOP; a.swishK = TABLE_SWISH; a.dipK = TABLE_DIP;
    a.stop(); a.setState('idle'); a.idleFor = 1.5;
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    a.frozen = true;
    G.select(a, true); G.ringT = 0;
    this.frame();
    // straight to it behind a short fade, already facing him (gliding across the park left its column empty for 7–8 s, and
    // turning round took seconds more: screens review, 28 Dec 2026)
    if (a.faceTo != null) { a.heading = a.faceTo; a.faceTo = null; this.frame(); }
    G.world.cut();
    this.fade.classList.remove('on'); void this.fade.offsetWidth; this.fade.classList.add('on');
    this._audience();
    this._lookAtHim();
    a.play('wave', true);
    const who = this.theirs.querySelector('.who');
    who.innerHTML = ''; who.append(copy(G.icons.dino(a.data.sp, a.data.seed, a.stage)));
    this.marker.innerHTML = footSvg(a.data.sp);
    if (G.save.games && typeof G.save.games === 'object') G.save.games.with = a.data.id; else G.save.games = { with: a.data.id };
    this.showMenu();
  }

  _release(a) { a.hopK = 1; a.swishK = 1; a.dipK = 1; a.setMood?.(null); a.hush = false; a.frozen = false; a.lookTime = 1; a.setState('idle'); a.idleFor = 1.2; a.askT = Math.max(a.askT ?? 0, 4); }

  close() {
    if (!this.root) return;
    this._leaveGame(this.game.night ? 'night' : 'x');
    this._stopPlugin();
    if (this.actor) this._release(this.actor);
    removeEventListener('resize', this._resize);
    removeEventListener('pointerup', this._lift, true); removeEventListener('pointercancel', this._lift, true); this.held.clear();
    removeEventListener('pointerdown', this._down, true); this.downs = [];
    this.root.remove();
    this.root = null; this.actor = null; this.g = null; this.kind = null; this.waits = []; this.pend.length = 0;
  }

  /** Point the camera: the dinosaur big in the left column, chest up, its head near the top (the table hides the rest). */
  frame() {
    const a = this.actor, G = this.game, W = G.world;
    if (!a) return;
    const s = a.model.scale, h = a.model.dims.height * s, L = a.model.dims.length * s;
    const aspect = W.view ? W.view.width / W.view.height : G.camera.aspect;
    const vf = Math.tan((W.baseFov * Math.PI) / 360);
    const hh = Math.min(h, L * 0.6 + 0.4); // (a long neck does not count in full, as in the close-up)
    const c = (this._cam ??= new THREE.PerspectiveCamera());
    c.fov = W.baseFov; c.aspect = aspect; c.updateProjectionMatrix();
    const hb = a.model.boneWorld?.('head', new V3()) ?? new V3(a.pos.x, h * 0.85, a.pos.z);
    // its head's height when it stands, not where it happens to be (seated mid-sniff, the camera aimed low and its head
    // stood over the top of the picture for the rest of the game: screens review, 28 Dec 2026)
    const rest = a.model.built?.bones?.[a.model.built.B?.head]?.pos;
    if (rest) hb.y = rest.y * s;
    // where its head will be once it faces the camera (it may still be turning): the head's offset, turned with it
    // (aimed at the middle of the body, a T. rex's head stood far out of its column: play test 27 Dec 2026)
    // (from its rest pose when it has one: just turned, its bones still stand where they were, and a grown Triceratops's
    // head a metre in front of its body was framed from its body: #188, "sometimes awfully close")
    const off = hb.clone().sub(a.pos).setY(0), fwd = rest ? rest.z * s : Math.hypot(off.x, off.z) * Math.cos(Math.atan2(off.x, off.z) - (a.heading ?? 0));
    // (room above its head, not above its back: a grown Stegosaurus's plates kept the camera far and its face was a dot, #188)
    const P = headPts(a.model);
    let headTop = -Infinity;
    if (P) for (let i = 1; i < P.length; i += 3) headTop = Math.max(headTop, P[i] * s);
    const head = new V3(a.pos.x, hb.y, a.pos.z + Math.max(0, fwd)), top = head.clone().setY(P ? Math.max(hb.y + h * 0.15, headTop + 0.05) : Math.max(hb.y + h * 0.15, h * 0.6)), pos = new V3(), look = new V3();
    // (and the top of its head at the top of a cheer or a hop stays in its box: framed only at rest, a raptor's head left the
    // picture at every cheer, the moments the games are about: review of #188)
    // (its eyes and most of its head: the very top of a crest may leave the picture for a moment)
    const jump = top.clone().setY((P ? (hb.y + headTop) / 2 : hb.y) + RISE * a.hopHeight);
    // (and the bottom of its head, sad, stays in its box too: with room only above, a sad Brachiosaurus's head sank behind
    // the table for the whole 6.6 s: fourth review of #188)
    let headLow = Infinity;
    if (P) for (let i = 1; i < P.length; i += 3) headLow = Math.min(headLow, P[i] * s);
    const low = top.clone().setY((P ? headLow : hb.y - h * 0.1) - SINK * hb.y);
    const ndc = (p) => p.clone().project(c), yOf = (p) => (1 - ndc(p).y) / 2, xOf = (p) => (ndc(p).x + 1) / 2;
    // its box: the column on the left (landscape) or a band across the top (a tablet held upright)
    const B = this._box(), bw = B.x1 - B.x0, bh = B.y1 - B.y0;
    this._framed = `${B.x1}:${B.y1}`;
    // its head in the middle of its box, as high as the room it needs above (a hop) and below (sad) share the box (yAt
    // 0.3 and a 3 % margin put the head over the top edge at every reaction: screens review, 28 Dec 2026; a fixed 0.38
    // with its face 40–60 % of its box, the top of a cheer left no head in the picture, and a fixed 0.46–0.58 the bottom
    // of a sad one: reviews of #188)
    const up = Math.max(top.y, jump.y) - hb.y, down = hb.y - low.y;
    const xAt = (B.x0 + B.x1) / 2, yAt = B.y0 + bh * Math.min(0.62, Math.max(0.3, 0.04 + (0.92 * up) / Math.max(1e-3, up + down))), room = B.y0 + bh * 0.12;
    // (from its head: about its height fills its box, and its head is at most about half the box's width: a T. rex's
    // head on a tablet stuck out of it)
    const side = (a.model.dims.headLen * s * 1.8) / (2 * bw * vf * aspect);
    let d = Math.max((hh * 0.55) / (vf * bh), side, 2.2);
    // aim at its head from d (and step back while the top of its head is cut off)
    const solve = (d) => {
      for (let k = 0; k < 16; k++) {
        let lx = 0, ly = hb.y;
        const set = () => { look.set(head.x + lx, ly, head.z); pos.set(head.x + d * 0.04, Math.max(0.9, hb.y * 0.9), head.z + d); c.position.copy(pos); c.lookAt(look); c.updateMatrixWorld(); };
        for (let round = 0; round < 3; round++) {
          let lo = -d, hi = h + d;
          for (let i = 0; i < 24; i++) { ly = (lo + hi) / 2; set(); if (yOf(head) > yAt) hi = ly; else lo = ly; } // (looking higher moves the picture down)
          lo = -2 * d; hi = 2 * d;
          for (let i = 0; i < 24; i++) { lx = (lo + hi) / 2; set(); if (xOf(head) < xAt) hi = lx; else lo = lx; } // (looking right moves the picture left)
        }
        if (yOf(top) > room && yOf(jump) > B.y0 + 0.01 && yOf(low) < B.y1 - 0.01) break;
        d *= 1.08; // its head is cut off (now, at a hop or sad): a step back
      }
      return d;
    };
    // its face, frill and crest and dome included, takes 40–60 % of its box (owner's play test 3, #188: "sometimes awfully
    // close, so it is hard to read their emotions, sometimes normal": a grown Triceratops's frill filled the column and
    // was cut, a raptor's face was a small spot). Measured as the camera sees it (a frill or a beak leans towards the
    // camera: predicted from its size alone, a face meant for 60 % came out at 80 %); and turned to the table, its head
    // still fits its box (it looks at the cards); never so near that the camera is in its snout.
    if (!P) { solve(d); } else {
      const v = new V3(), rz = rest ? rest.z : 0, ry = rest ? rest.y : 0, cz = (a.model.built?.bones?.[a.model.built.B?.chest]?.pos?.z ?? rz) * s; // (cz: the neck's base)
      let front = -Infinity;
      for (let i = 2; i < P.length; i += 3) front = Math.max(front, (P[i] - rz) * s);
      const dMin = Math.max(1.1, front + NEAR_GAP);
      const measure = () => {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, t0 = Infinity, t1 = -Infinity;
        for (let i = 0; i < P.length; i += 3) {
          v.set(a.pos.x + P[i] * s, P[i + 1] * s, a.pos.z + P[i + 2] * s).project(c);
          const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          // (turned 30° to the table, round its head's joint, as when it looks at the cards: its snout goes that way; and
          // 30° the other way, as its sad "no, no" sweeps both ways: fourth review of #188)
          const pz = (P[i + 2] - rz) * s, py = (P[i + 1] - ry) * s;
          for (const [TS, TC, WS, WC, R] of TURNS) for (const tip of R ? [R, -R] : [0]) for (const k of [1, -1]) {
            const px = (P[i] * Math.cos(tip) - (P[i + 1] - ry) * Math.sin(tip)) * s, y = ry * s + P[i] * s * Math.sin(tip) + py * Math.cos(tip); // (tipped round its joint first, as model.js's 'YXZ' order does)
            const X = px * TC + k * pz * TS, dz = rz * s - k * px * TS + pz * TC - cz; // (turned at its joint, then its neck swung round its base)
            v.set(a.pos.x + X * WC + k * dz * WS, y, a.pos.z + cz - k * X * WS + dz * WC).project(c);
            const tx = (v.x + 1) / 2; if (tx > t1) t1 = tx; if (tx < t0) t0 = tx;
          }
        }
        return { f: Math.max((x1 - x0) / bw, (y1 - y0) / bh), reach: Math.max(t1 - xAt, xAt - t0) };
      };
      d = solve(Math.max(dMin, d));
      for (let k = 0; k < 5; k++) {
        const { f, reach } = measure(), aim = Math.min(FACE_MAX - 0.02, Math.max(FACE_MIN + 0.02, f));
        // (landscape: turned to the table its snout stays in its column, or just over its edge; upright the table is below)
        const want = Math.max(dMin, (d * f) / aim, B.stack ? 0 : (d * reach) / (bw / 2 + 0.03));
        if (Math.abs(want - d) < 0.02 * d) break;
        d = solve(want);
      }
    }
    W.focus(pos.clone(), look.clone(), () => { if (this.actor === a && !a.removed) { this.frame(); W.cut(); } }, 'table');
    a.faceTo = Math.atan2(pos.x - a.pos.x, pos.z - a.pos.z);
    G.zone = { owner: a, a: a.pos, b: new V3(pos.x, 0, pos.z), r: 0.9 + a.sepR };
    this._camPos = pos.clone();
  }

  _lookAtHim() { const a = this.actor; if (a) { a.lookTarget = this.game.camera.position; a.lookTime = 1e9; } }

  /** It leans over the table and looks at this card or square (its column, low in front of it). */
  /** He won: a glance at his pile (part of the way in a column, all the way in a tablet's band: PILE_GLANCE). */
  _glancePile() { this._lookAt(this.mine, this._box().stack ? 0.8 : PILE_GLANCE); }

  _lookAt(elm, reach = 0.8) {
    const a = this.actor, cam = this._camPos;
    if (!a || !cam || !elm) return;
    const r = elm.getBoundingClientRect(), W = this.root.clientWidth || innerWidth;
    const B = this._box(), side = (r.left + r.width / 2) / W - (B.x0 + B.x1) / 2; // (how far right of its own head the card lies)
    const fwd = new V3(cam.x - a.pos.x, 0, cam.z - a.pos.z).normalize(), right = new V3(fwd.z, 0, -fwd.x);
    const h = a.model.dims.height * a.model.scale;
    // (from its head, not its middle: for a long head a point measured from the middle lay behind the head, and it turned
    // round to look: emotions check, 28 Dec 2026)
    const head = a.model.boneWorld?.('head', new V3()) ?? a.pos.clone();
    a.lookTarget = head.setY(0).addScaledVector(fwd, 1.0 + h * 0.2).addScaledVector(right, side * reach).setY(h * 0.4); // (a look down at the table, not into it: the head stays above the edge)
    a.lookTime = 1e9;
  }

  // ------------------------------------------------------------------ the menu
  /**
   * The table between games: a grid of big pictures, one per game, always in the same order (no choosing step: the friend
   * is whoever is at the table; owner's play test 2: "why do we have to pick a dino?"). From the park button, the faces of
   * the others in a small strip at the bottom of the friend's own column swap who stands there (table-ux.md 2).
   */
  showMenu(last = null) {
    const G = this.game;
    this._stopPlugin();
    this._mood(null);
    this.kind = null; this.g = null; this.idle = 0; this.busy = false; this.locked = false;
    this.board.innerHTML = ''; this.root.dataset.phase = 'menu';
    this.marker.classList.remove('on');
    this._sides(null);
    this.menu.innerHTML = ''; this.faces.innerHTML = '';
    if (this.prog) { this.prog.remove(); this.prog = null; }
    if (this.via === 'park') {
      for (const a of G.actors.filter((x) => !x.removed && !x.asleep && x.data.area === G.save.area)) {
        const f = el('button', `gface${a === this.actor ? ' cur' : ''}`);
        f.dataset.id = a.data.id;
        f.append(copy(G.icons.dino(a.data.sp, a.data.seed, a.stage)));
        f.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this._palm()) return; if (a === this.actor) { a.play('wave', true); return; } G.audio.sfx('pop'); this.seat(a); });
        this.faces.append(f);
      }
    }
    if (this.actor) {
      const row = el('div', 'ggames');
      const ks = allGames();
      row.dataset.n = ks.length; // (more than two: smaller pictures, in rows)
      for (const k of ks) {
        const b = el('button', `ggame${k === last ? ' again' : ''}`);
        b.dataset.game = k;
        b.append(this._gamePic(k));
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this._palm()) return; G.audio.sfx('pop'); this.start(k); });
        row.append(b);
      }
      this.menu.append(row);
      const itLost = this.last?.r > 0 && (!PLUGINS[this.last.game] || PLUGINS[this.last.game].turns); // (a game alone ends in 1 for both: no loser, #183)
      if (last) { this._lookAtHim(); this.actor.play(itLost ? 'peek' : 'hop', true); } // ("again?": from the friend, not only from a glowing picture; after its loss a hopeful head tilt, never a hop right after the sad: play test 2)
    }
    this.layout();
    this._reframe(); // (back from a game alone: the wide column again)
  }

  _palm() { return performance.now() < this.palmUntil; }

  /** The table's own picture (the park's button, the close-up's pocket): a card and a little grid. */
  menuPic() {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    g.save(); g.translate(70, 96); g.rotate(-0.16);
    g.fillStyle = '#3f9e5a'; g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.roundRect(-44, -60, 88, 120, 14); g.fill(); g.stroke();
    g.fillStyle = '#ffffff77'; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round';
    for (const v of [0, 1]) { const x = 112 + 22 + v * 22; g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 166); g.stroke(); const y = 70 + 32 + v * 32; g.beginPath(); g.moveTo(112, y); g.lineTo(180, y); g.stroke(); }
    g.drawImage(markPic(), 112, 70, 30, 30);
    return c;
  }

  _gamePic(k) {
    if (PLUGINS[k]) return PLUGINS[k].pic(this);
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), I = this.game.icons;
    const card = (x, y, r, up) => {
      g.save(); g.translate(x, y); g.rotate(r);
      g.fillStyle = up ? '#fffaf0' : '#3f9e5a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
      g.beginPath(); g.roundRect(-40, -54, 80, 108, 12); g.fill(); g.stroke();
      if (up) { const a = this.actor; g.drawImage(I.dino(a.data.sp, a.data.seed, a.stage), -38, -38, 76, 76); }
      else { g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill(); }
      g.restore();
    };
    if (k === 'memory') { card(62, 100, -0.18, false); card(124, 92, 0.15, true); }
    else {
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
      for (const v of [70, 122]) { g.beginPath(); g.moveTo(v, 22); g.lineTo(v, 170); g.stroke(); g.beginPath(); g.moveTo(22, v); g.lineTo(170, v); g.stroke(); }
      const ap = markPic(this.myMark);
      g.drawImage(ap, 20, 20, 48, 48); g.drawImage(ap, 124, 124, 48, 48);
      const img = new Image(), sp = this.actor.data.sp;
      img.onload = () => { g.drawImage(img, 72, 72, 48, 48); g.drawImage(img, 124, 20, 48, 48); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(footSvg(sp).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
    }
    return c;
  }

  get myMark() { const k = this.game.save.games?.mark; return MARKS.includes(k) ? k : MARKS[0]; }

  /**
   * His badge, tapped: the next mark (on the board too). Once his first piece is on the board of a game against the
   * dinosaur, the mark is locked: a tap only bounces the badge (every tap answers), until the menu (owner's play test 2:
   * a mix of marks on the board; his pieces changing picture halfway also breaks "these are mine": table-ux.md 6).
   */
  _nextMark() {
    const G = this.game, S = G.save;
    if (this.kind && this.locked) { this._bump(); G.audio.sfx('boop', { gain: 0.35 }); return; }
    S.games = S.games && typeof S.games === 'object' ? S.games : {};
    S.games.mark = MARKS[(MARKS.indexOf(this.myMark) + 1) % MARKS.length];
    G.audio.sfx('pop');
    this._showMark();
    if (this.kind === 'ttt') for (const c of this.cells) if (c.classList.contains('me')) { c.innerHTML = ''; c.append(markPic(this.myMark)); }
    if (this.plugin && this.g) this.plugin.markChanged?.(this); // (his counters already on the board take the new mark too: owner, 28 Dec 2026)
    this._bump();
    G.persistSoon?.();
  }

  _bump() { const me = this.mine.querySelector('.who'); me.classList.remove('bump'); void me.offsetWidth; me.classList.add('bump'); }

  _showMark() { const me = this.mine.querySelector('.who'); me.innerHTML = ''; me.append(markPic(this.myMark)); }

  // ------------------------------------------------------------------ a game
  _rec(k) {
    const S = this.game.save;
    S.games = S.games && typeof S.games === 'object' ? S.games : {};
    const P = PLUGINS[k];
    if (P) return (S.games[k] = P.clean ? P.clean(S.games[k]) : (S.games[k] && typeof S.games[k] === 'object' ? S.games[k] : {}));
    return (S.games[k] = k === 'memory' ? O.cleanMem(S.games[k]) : O.cleanTtt(S.games[k]));
  }

  // ---- for the lab's own games (games/index.js says what each gives and gets)
  /** The game is put away (it ended, he left, the table closes): its own clean-up (listeners on the window, …). */
  _stopPlugin() { try { this.plugin?.stop?.(this); } catch (e) { console.warn('games: stop', e); } }
  get plugin() { return PLUGINS[this.kind] ?? null; }
  after(t, fn) { this._after(t, fn); }
  lookAt(elm) { this._lookAt(elm); }
  lookAtHim() { this._lookAtHim(); }
  nope(elm) { this._nope(elm); }
  /** A tap of his on the board: the idle clock starts again. False while a palm rests on the table (the tap does nothing). */
  touched() { if (this._palm()) return false; this.idle = 0; this._nudged = false; this.waitT = 0; return true; } // (another 20 s untouched: another nudge)
  /**
   * A tap of his that makes a move (turns a card, sets his mark, drops a counter, picks a picture, sings a stone): `fn`
   * acts when this finger lifts, or GRACE ms after it landed, whichever comes first, unless more fingers land meanwhile (a
   * palm, a whole hand: then none of them acts, #193; the first finger used to act at once). A drag or a smear must follow
   * the finger at once (the jigsaw's pieces, the dig's sand): those call touched(). False while a palm rests on the table.
   */
  tap(e, fn) {
    if (!this.touched()) return false;
    this.pend.push({ id: e?.pointerId, at: performance.now(), fn, g: this.g, kind: this.kind });
    return true;
  }
  /** A finger lifted (heard on the window): its waiting move acts now; a cancelled finger's never acts. */
  _lifted(e) {
    if (!this.pend.some((p) => p.id === e.pointerId)) return;
    const mine = this.pend.filter((p) => p.id === e.pointerId);
    this.pend = this.pend.filter((p) => p.id !== e.pointerId);
    if (e.type === 'pointerup') for (const p of mine) this._act(p);
  }
  /** A waiting move acts, if its game is still the one on the table. */
  _act(p) { if (this.root && p.g === this.g && p.kind === this.kind) p.fn(); }
  /**
   * Its feelings during a game, from the table and the games (play test 2, notes/games/pt2/emotions.md). One place for
   * the caps: one reaction a move (the first one wins), each 1.5 s at most (the end is the only long feeling), the gulp's and the foiled's sound at
   * most twice a game, the same one again within SAME_GAP seconds silent, moods silent after they start. Any call but a
   * mood or `think` ends the mood (his move ends it).
   *   moods (held while he thinks): 'nervous' (he can win next move: a gulp, a sweat drop, eyes darting between elm and
   *     him; elm may be a list, a fork), 'eager' (it can win next move: an eye flick to elm), 'calm' (no mood, nothing);
   *   'gave' (memory: its miss showed him a pair: the gulp, then nervous at elm);
   *   reactions: 'gulp', 'foiled' (he blocked its line), 'phew' (he missed his win), 'aha' (memory: it remembers), 'ooh',
   *     'envy' (then ooh), 'oops', 'giggle', 'hmpf', 'hop', 'tilt' (a curious look);
   *   'think' (its turn: no slot; "hmm" every other turn; skipped while another emote plays).
   * delay: play it that much later (the slot is taken now). Returns true when it plays.
   */
  feel(kind, elm = null, delay = 0) {
    const G = this.game, A = this.actor;
    if (!A || !this.kind || this.root?.dataset.phase === 'end') return false;
    const els = (Array.isArray(elm) ? elm : [elm]).filter(Boolean), F = this.felt;
    if (kind === 'think') {
      if (A.emote) return false;
      A.hush = (F.think = (F.think ?? 0) + 1) % 2 === 0; // ("hmm" every other turn; the others silent)
      A.play('think', true);
      return true;
    }
    if (kind !== 'eager' || A.mood !== 'eager') this._mood(null);
    if (kind === 'calm') return true;
    if (kind === 'eager') { this._mood('eager', els); F.log.push({ kind, move: this.moveNo, t: G.time }); return true; }
    if (F.slot === this.moveNo) { if (kind === 'nervous' || kind === 'gave') this._mood('nervous', els); return false; } // (one reaction a move; a mood still comes, silently)
    F.slot = this.moveNo;
    const emote = kind === 'nervous' || kind === 'gave' ? 'gulp' : kind;
    let hush = G.time - (F.at[emote] ?? -99) < SAME_GAP && ['gulp', 'foiled', 'envy'].includes(emote);
    if ((F.n[emote] ?? 0) >= (SOUND_CAP[emote] ?? 1e9)) hush = true;
    if (!hush) F.n[emote] = (F.n[emote] ?? 0) + 1;
    F.at[emote] = G.time;
    F.log.push({ kind, emote, move: this.moveNo, t: G.time, hush });
    // (when this reaction is over: its turn's thinking face and its move wait for it, so neither cuts it; #183)
    F.until = G.time + delay + (emote === 'envy' ? 0.3 + EMOTES.ooh.dur : emote === 'hmpf' ? 0.5 : EMOTES[emote]?.dur ?? 0);
    const run = () => {
      if (!this.actor || this.actor !== A || this.root?.dataset.phase === 'end') return;
      if (emote === 'hmpf') { if (!hush) A.say('hmpf'); return; }
      A._drops = els.length >= 2 ? 2 : 1; // (a fork: two drops)
      A.hush = hush;
      if (emote === 'envy') { A.play('envy', true); this._after(0.3, () => { if (this.actor === A) { A.hush = hush; A.play('ooh', true); } }); } // (0.3 + 1.2 s: the cap; the ooh as quiet as the envy: emotes.js voice(), #183)
      else A.play(emote, true);
      if (kind === 'nervous' || kind === 'gave') this._mood('nervous', els);
    };
    if (delay > 0) this._after(delay, run); else run();
    return true;
  }

  /** A held feeling (emotes.js MOODS) with its look: nervous darts between the danger and him; eager flicks once to its square. Below TELL_S only. */
  _mood(name, els = []) {
    const A = this.actor;
    if (!A) return;
    A.setMood?.(name);
    const tell = (this.g?.s ?? 0) < TELL_S && els.length > 0;
    this.dart = name ? { els, k: 0, t: 0.5, flicks: tell ? (name === 'nervous' ? 1e9 : 1) : 0 } : null;
  }

  /** The other's turn (his turn ending: his first piece is down, his mark locks). */
  pass() { if (this.turn === 0) this.locked = true; this.turn = 1 - this.turn; this._next(); }
  /** His piece is on the board (a game may say so at once; pass() says it anyway): his mark locks until the menu. */
  placed() { this.locked = true; }
  /** The game is over (the plugin's result says how): the feelings, the star, then the menu. */
  finish() { if (this.root?.dataset.phase !== 'end') { this.busy = true; this._end(); } }
  myMarkPic() { return markPic(this.myMark); }
  footSvg() { return footSvg(this.actor?.data.sp); }
  /** n pictures of dinosaurs [sp, seed, stage]: his own first (the one at the table first), then the other kinds. */
  pics(n) {
    const G = this.game, out = [], seen = new Set();
    // ([sp, seed, stage, outfit]: his own wear what he gave them; the kinds he has not hatched yet are plain)
    for (const d of [...G.save.dinos].sort((x, y) => (x.id === this.actor?.data.id ? -1 : y.id === this.actor?.data.id ? 1 : 0))) if (!seen.has(d.sp)) { seen.add(d.sp); out.push([d.sp, d.seed, G.actors.find((a) => a.data === d)?.stage ?? 2, d.outfit ?? null]); }
    for (const sp of SPECIES_IDS) if (!seen.has(sp)) { seen.add(sp); out.push([sp, 1, 2, null]); }
    return out.slice(0, n);
  }
  /** A dinosaur's picture (a canvas copy, safe to put in the page). */
  dinoPic(sp, seed = 1, stage = 2) { return copy(this.game.icons.dino(sp, seed, stage)); }

  start(k) {
    if (!this.actor || !allGames().includes(k)) return; // (a lab game not loaded yet: nothing, never another game)
    if (PLUGINS[k]?.park) { const a = this.actor, rec = this._rec(k), G = this.game; G.closeTable(); PLUGINS[k].play(G, a, rec); return; } // (a game played in the park: the table closes, games/hide.js)
    const G = this.game, m = this._rec(k), s = O.playSkill(m);
    this.rec = m; // (cleaned once here: the end and leaving move this same object, never a fresh copy)
    this.kind = k; this.idle = 0; this.waits = []; this.busy = false; this.turnNo = 0; this.hisRun = 0; this.locked = false;
    this.moveNo = 0; this.felt = { n: {}, at: {}, log: [], slot: -1 }; this._danger = null; this._mood(null); // (its feelings: feel())
    this.menu.innerHTML = ''; this.board.innerHTML = '';
    this.root.dataset.phase = k;
    for (const p of this.root.querySelectorAll('.pile')) p.innerHTML = '';
    this._showMark(); // (his badge: his mark, in both games; a tap changes it)
    const P = PLUGINS[k];
    this._sigStart(k);
    if (P) {
      this.root.dataset.lab = k;
      this.board.className = `gboard g-${k}`;
      this.root.classList.toggle('solo', this.solo);
      this.g = P.start(this, m) ?? {};
      // turn and turn about who starts: a record with childFirst (the staircase of opponent.js flips it in endGame), else the table flips its own
      const cf = typeof m.childFirst === 'boolean';
      this.turn = !P.turns ? 0 : (cf ? m.childFirst : (m._first ?? 0) === 0) ? 0 : 1;
      if (P.turns && !cf) m._first = 1 - (m._first ?? 0);
      this.layout();
      this._reframe(); // (alone: the friend's column narrows, the camera re-aims behind the flash)
      G.audio.sfx('whoosh');
      this._next();
      return;
    }
    this.board.className = 'gboard';
    delete this.root.dataset.lab;
    if (k === 'memory') {
      this.g = O.deal(m.pairs, this.rnd, s);
      this.seenAt = this.g.faces.map(() => -9);
      this.cardPics = this.pics(m.pairs); // (his own dinosaurs first, the one at the table first; 15 pairs need 15 kinds: there are 16)
      this.cards = this.g.faces.map((f, i) => {
        const c = el('div', 'gcard');
        c.dataset.i = i;
        const inner = el('div', 'in'), back = el('div', 'back'), front = el('div', 'front');
        const [sp, seed, st, wear] = this.cardPics[f];
        front.append(copy(G.icons.dino(sp, seed, st, false, wear))); // (in what he dressed it in: owner, 28 Dec 2026)
        inner.append(back, front); c.append(inner);
        c.addEventListener('pointerdown', (e) => { e.preventDefault(); this.tap(e, () => this._tapCard(i)); }); // (a palm turns none: #193)
        this.board.append(c);
        return c;
      });
      this.up = [];
    } else {
      this.g = { b: Array(9).fill(null), s };
      this.lines = [0, 1, 2, 3].map(() => { const l = el('div', 'gline'); this.board.append(l); return l; });
      this.cells = this.g.b.map((_, i) => {
        const c = el('div', 'gcell'); c.dataset.i = i;
        c.addEventListener('pointerdown', (e) => { e.preventDefault(); this.tap(e, () => this._tapCell(i)); });
        this.board.append(c);
        return c;
      });
    }
    this.turn = m.childFirst ? 0 : 1;
    this.layout();
    G.audio.sfx('whoosh');
    this._next();
  }

  /** Whose turn: his (the table waits for a finger) or the dinosaur's (it plays after a moment). */
  _next() {
    this._sides(this.turn);
    this.busy = this.turn === 1;
    this.stepped(); // (a turn changes: the hint ladder ends, his progress clock starts again)
    this.moveNo = (this.moveNo ?? 0) + 1; // (a new move: room for one reaction)
    if (this.turn === 1) {
      // (its reaction to his move still to come or playing, a foiled after he blocked it: its thinking face and its move wait
      // for it; the think cut the foiled's start and its move's gulp cut the foiled's nod, #183)
      const wait = Math.max(0, (this.felt?.until ?? 0) - this.game.time), think = () => { if (this.turn === 1) this.feel('think'); }; // (its turn: a thinking face, "hmm" every other turn)
      if (wait > 0) this._after(wait, think); else think();
      const free = this.kind === 'ttt' ? this.cells.filter((_, i) => this.g.b[i] == null) : this.kind === 'memory' ? this.cards.filter((_, i) => !this.g.gone[i]) : [];
      if (free.length > 1) this._after(wait + 0.25, () => this.turn === 1 && this._lookAt(free[Math.floor(this.rnd() * free.length)])); // (a glance at another square first: it weighs it up)
      this._after(wait + 0.7, () => (this.plugin ? this.plugin.dinoTurn(this) : this.kind === 'memory' ? this._dinoCards() : this._dinoCell()));
    } else {
      this._lookAtHim();
      // memory, a close finish (two pairs or fewer left, the score within one): eager, both of them on the edge of their seats
      if (this.kind === 'memory' && !this.actor?.mood && this.g.gone.filter((x) => !x).length <= 4 && Math.abs(this.g.score[0] - this.g.score[1]) <= 1) this.feel('eager');
    }
  }

  _sides(turn) {
    if (!this.root) return;
    this.mine.classList.toggle('turn', turn === 0);
    this.theirs.classList.toggle('turn', turn === 1);
    this.root.dataset.turn = turn ?? '';
  }

  _after(t, fn) { this.waits.push({ t, fn, kind: this.kind }); }

  /** A tap that cannot do anything now still answers: the thing wiggles; during its turn the dinosaur holds up a paw. */
  _nope(c) {
    c.classList.remove('wiggle'); void c.offsetWidth; c.classList.add('wiggle');
    this.game.audio.sfx('boop', { gain: 0.35 });
    if (this.turn === 1 && this.actor && this.game.time > this.waveT) { this.waveT = this.game.time + 1.5; this._lookAtHim(); this.actor.play('wave', true); }
  }

  /** A tap on the dinosaur itself (the 3-D picture above the table): hello. */
  tapScene(actor) {
    if (!this.actor || actor !== this.actor) return;
    if (this.kind && this.root?.dataset.phase !== 'end' && this.plugin?.tapDino?.(this)) return; // (a game may take a tap on its friend: who is it's "help me")
    if (this.root?.dataset.phase === 'end' || (this.actor.emote && ['sad', 'swoon', 'glad'].includes(this.actor.emoteName))) return; // (a tap never cuts its feelings at the end short: review 1 E)
    if (this.game.time < this.waveT) return;
    this.waveT = this.game.time + 1.2;
    this.actor.play(this.turn === 1 && this.kind ? 'wave' : 'giggle', true);
  }

  // memory ------------------------------------------------------------
  _tapCard(i) {
    const g = this.g;
    if (this.kind !== 'memory' || this._palm()) return;
    if (this.busy || this.turn !== 0 || g.gone[i] || this.up.includes(i)) { if (!g.gone[i]) this._nope(this.cards[i]); return; }
    this.idle = 0;
    this.game.coach?.done('card'); // (he turned it himself: the first games' hand, #196)
    this._hisCard(i);
  }

  /** His card turns (his tap, or the friend's help: the ladder's last rung). */
  _hisCard(i) {
    this.locked = true;
    if (this.up.length === 0 && this.actor?.mood) this._mood(null); // (his move: the mood ends)
    this._flip(i, true);
    this.up.push(i);
    this.actor && this._lookAt(this.cards[i]); // (it watches the card he turns)
    this.game.audio.sfx('tap', { gain: 0.6 });
    this.stepped();
    if (this.up.length === 2) { this.busy = true; this._settle(0); }
  }

  _flip(i, on) { this.cards[i].classList.toggle('up', on); if (on) this.seenAt[i] = this.turnNo; }

  /** Two cards up: a pair goes to the finder's pile (who goes again), else they turn back and the turn passes. */
  _settle(who, silly = false) {
    const G = this.game, [a, b] = this.up, pair = O.turnOver(this.g, who, a, b), A = this.actor;
    this.turnNo++;
    this.moveNo++; // (a pair is another go: each turn of two cards is a move)
    const danger = this._danger; this._danger = null;
    if (pair) {
      const [sp] = this.cardPics[this.g.faces[a]];
      this._after(SHOW_PAIR * 0.3, () => {
        G.audio.sfx('chime'); G.speech.say(dinoText(sp).say);
        this._lookAtHim(); // (its pair too: "did you see?")
        if (who === 1) { this.feel('hop'); return; }
        // his pair: impressed, not a full cheer for every pair (it cheered five times in a row as it lost: emotions review);
        // a short "aww" face first when he scores again and again or leads by two
        this.hisRun = (this.hisRun ?? 0) + 1;
        this.feel(this.hisRun >= 2 || this.g.score[0] - this.g.score[1] >= 2 ? 'envy' : 'ooh');
      });
      this._after(SHOW_PAIR, () => {
        this._toPile(who, a); this._toPile(who, b); this.up = [];
        if (O.over(this.g)) { this._after(0.8, () => this._end()); return; }
        this.busy = who === 1; // (he goes again: his turn is open; it goes again: it plays on)
        if (who === 1) this._after(0.8, () => this._dinoCards());
        else { this._sides(0); this._lookAtHim(); }
      });
    } else {
      // its miss: "uh-oh", a grunt or a giggle in turn (the same grunt every time, nothing to see: emotions review)
      if (who === 1) {
        // its miss showed him a pair he saw a moment ago (the partner face up in the last 3 turns: a toddler remembers that
        // much): a gulp, and nervous on his turn, its eyes on the card it just showed; else "uh-oh", a grunt or a giggle in turn
        const x = [a, b].find((c) => { const p = this.g.faces.findIndex((f, j) => f === this.g.faces[c] && j !== c && j !== a && j !== b && !this.g.gone[j]); return p >= 0 && this.seenAt[p] >= this.turnNo - 3; });
        if (x != null) { this._danger = { card: x }; this.feel('gave', this.cards[x], 0.5); }
        else { const n = (this.missN = (this.missN ?? 0) + 1) % 3; this.feel(silly || n === 2 ? 'giggle' : n === 1 ? 'oops' : 'hmpf', null, 0.5); }
      } else { this.hisRun = 0; this.feel(danger ? 'phew' : 'tilt', null, 0.4); } // (his miss: a curious look; the pair it gave away and he missed: phew)
      this._after(who === 1 ? SHOW_DINO_MISS : SHOW_MISS, () => {
        this._flip(a, false); this._flip(b, false); this.up = [];
        G.audio.sfx('pop', { gain: 0.4 });
        this.turn = 1 - who;
        this._after(0.35, () => this._next());
      });
    }
  }

  _toPile(who, i) {
    const c = this.cards[i], pile = (who === 0 ? this.mine : this.theirs).querySelector('.pile');
    const pr = pile.getBoundingClientRect(), cr = c.getBoundingClientRect(), n = pile.childElementCount;
    const tx = pr.left + pr.width / 2 - (cr.left + cr.width / 2), ty = pr.top + this._pileStep() * n + cr.height * 0.36 - (cr.top + cr.height / 2);
    c.classList.add('gone');
    c.style.transform = `translate(${tx}px, ${ty}px) scale(0.55) rotate(${(n % 2 ? 6 : -5)}deg)`;
    setTimeout(() => { if (!this.root) return; c.style.transform = ''; c.style.width = c.style.height = ''; c.classList.remove('gone'); c.classList.add('piled'); pile.append(c); this.layoutPiles(); }, 420); // (the board's size cleared: the pile's own small size applies)
  }

  _dinoCards() {
    if (!this.root || this.kind !== 'memory' || !this.actor) return;
    const g = this.g, A = this.actor;
    const know = O.recall(g, this.rnd), a = O.firstCard(g, know, this.rnd);
    this._lookAt(this.cards[a]); // (its "hmm" is the thinking face's, at the start of its turn)
    this._point(a, () => {
      this._flip(a, true); this.game.audio.sfx('tap', { gain: 0.5 }); g.seen[a] = true;
      const { b } = O.secondCard(g, know, a, this.rnd);
      const silly = this.seenAt[b] >= this.turnNo - 2; // (it giggles at itself only when it just saw that card: late in a game every card has been seen once)
      const knew = know.has(b) && g.faces[b] === g.faces[a];
      if (knew) this.feel('aha'); // ("aha, I remember!": then it turns the partner briskly; a guess takes a moment longer)
      this._after(knew ? 0.75 : 1.0, () => { this._lookAt(this.cards[b]); this._point(b, () => { this._flip(b, true); this.game.audio.sfx('tap', { gain: 0.5 }); this.up = [a, b]; this._settle(1, silly); }); });
    });
  }

  /** Its footprint comes onto a card (or a square), at its corner so the picture stays in view, then the thing happens. */
  _point(i, then) { this.point((this.kind === 'memory' ? this.cards : this.cells)[i], then); }

  // tic-tac-toe -------------------------------------------------------
  _tapCell(i) {
    if (this.kind !== 'ttt' || this._palm()) return;
    if (this.busy || this.turn !== 0 || this.g.b[i] != null) { this._nope(this.cells[i]); return; }
    this.idle = 0;
    this.game.coach?.done('square'); // (his own mark: the first games' hand, #196)
    this._mark(i, 0);
  }

  _mark(i, who) {
    const G = this.game, b = this.g.b;
    const hisWin = O.finishing(b, 0), itsWin = O.finishing(b, 1); // (before the move: whose line was open)
    b[i] = who;
    if (who === 0) this.locked = true;
    const c = this.cells[i];
    if (who === 0) c.append(markPic(this.myMark)); else c.innerHTML = footSvg(this.actor.data.sp);
    c.classList.add('set', who === 0 ? 'me' : 'it');
    G.audio.sfx(who === 0 ? 'plop' : 'thump', { gain: 0.6 });
    if (who === 0) this._lookAt(c);
    if (O.tttOver(b)) { this.busy = true; this._mood(null); const L = O.lineOf(b); if (L) for (const j of L) this.cells[j].classList.add('line'); this._after(1.0, () => this._end()); return; }
    if (who === 0) { // his move (the mood ends): he blocked its line → foiled; he missed his win → phew
      if (itsWin >= 0 && i === itsWin) this.feel('foiled', null, 0.3); else if (hisWin >= 0 && i !== hisWin) this.feel('phew', null, 0.3); else this.feel('calm'); // (else its thinking face follows)
    } else { // its move: he can win next move → nervous (a fork: both squares); it can → eager. Its own block: nothing
      const his = this._open(0);
      if (his.length) this.feel('nervous', his.map((j) => this.cells[j])); else { const k = O.finishing(b, 1); if (k >= 0) this.feel('eager', this.cells[k]); }
    }
    this.turn = 1 - who;
    this._next();
  }

  /** Tic-tac-toe: every square where `who` would finish a line now. */
  _open(who) { const b = this.g.b; return b.map((x, i) => i).filter((i) => b[i] == null && O.LINES.some((L) => L.includes(i) && L.every((j) => j === i || b[j] === who))); }

  _dinoCell() {
    if (!this.root || this.kind !== 'ttt' || !this.actor) return;
    const i = O.tttMove(this.g.b, this.g.s, this.rnd);
    this._lookAt(this.cells[i]); // (its "hmm" is the thinking face's)
    this._point(i, () => this._mark(i, 1));
  }

  // the end -----------------------------------------------------------
  _score() { if (this.plugin) return this.plugin.result(this) ?? 0; return this.kind === 'memory' ? O.result(this.g) : O.tttOver(this.g.b) ? O.tttResult(this.g.b) : 0; }

  /**
   * A finished game: the winner's side shines (a draw: both), confetti from HIS side when he won, his pile counted out
   * loud (never the difference); a kind winner, a happy loser; the record moves; it pays like play, win or lose.
   */
  _end() {
    const G = this.game, A = this.actor, r = this._score(), k = this.kind, m = this.rec, P = this.plugin;
    if (P) P.endGame?.(m, r, {}); else O.endGame(m, r, { played: this.g.s });
    this.last = { game: k, r, s: m.s };
    if (P && !P.turns) return this._endTogether(P, r);
    this._sides(null);
    this._mood(null);
    this.root.dataset.phase = 'end'; this.root.dataset.result = r > 0 ? 'me' : r < 0 ? 'it' : 'tie';
    this._lookAtHim();
    if (r >= 0) { this.mine.classList.add('won'); this._confetti(this.mine); }
    if (r <= 0) this.theirs.classList.add('won');
    // he won: the table celebrates him; the dinosaur is sad, long enough to see (owner, play test 2: "the sad on losing is cut
    // short"): a look at his pile, a droop and "aww", a slow "no, no", a sigh, still sad as its eyes come up to him; then it
    // shakes it off and is a good sport (a nod, a paw, hearts) after 5 s. The 3rd loss in a row is a comic swoon instead
    // ("you got me!"), never sadder. It won: glad, never gloating (a small yay, an impressed nod at his pile, hearts for him).
    // A draw: a funny huff, a giggle, a cheer.
    let swoon = false;
    this.itLost = r > 0 ? (this.itLost ?? 0) + 1 : r < 0 ? 0 : this.itLost ?? 0; // (its losses in a row at this table)
    if (r > 0) {
      G.audio.sfx('twinkle'); this._glancePile();
      swoon = this.itLost % 3 === 0;
      if (swoon) { A.play('swoon', true); this._after(1.6, () => { if (this.actor !== A) return; A.play('sad', true); A.emoteT = 5.0; A._ph = 4; }); this._after(1.2, () => this._lookAtHim()); } // (then the sad's good sport: the swoon's giggling pop-up was its shake-off; joined at 4.4 s it snapped into the full droop first, #183)
      else { A.play('sad', true); this._after(1.0, () => this._lookAtHim()); } // (a look at his pile, then its sad face to him: turned to the pile it was a profile)
    } else if (r < 0) { G.audio.sfx('chime', { gain: 0.6 }); A.play('glad', true); this._after(0.3, () => this._lookAt(this.mine)); this._after(1.4, () => this._lookAtHim()); }
    else { G.audio.sfx('twinkle'); A.play('huff', true); this._after(1.2, () => A.play('giggle', true)); this._after(2.6, () => A.play('cheer', true)); this._confetti(this.theirs); }
    if (k === 'memory') { // his pairs, one by one, out loud (the clips of the catch game)
      const piled = [...this.mine.querySelectorAll('.pile .gcard')];
      for (let n = 1; n <= this.g.score[0]; n++) this._after(0.5 + n * 0.75, () => { G.speech.say(t('n' + (((n - 1) % 10) + 1)), { rate: 1 }); for (const c of piled.slice((n - 1) * 2, n * 2)) { c.classList.remove('count'); void c.offsetWidth; c.classList.add('count'); } });
    }
    // a star for a finished game, win or lose, but only GAME_STARS of them until he takes care of a dinosaur again (a wish
    // done: wishes.js _pay). Stars without a cap piled up at the table into a shower of presents on the way out, "unearned";
    // a boost to the park's stars afterwards was tried and dropped (owner, 27 and 28 Dec 2026)
    this._payStar();
    const extra = P?.end?.(this, r) ?? 0;
    // (long enough for its whole feeling: the menu cuts what is still waiting)
    const T = extra + Math.max(k === 'memory' ? Math.max(END_T, 1.4 + this.g.score[0] * 0.75) : END_T - 1, r > 0 ? (swoon ? SWOON_END : SAD_END) : r === 0 ? 4.2 : 0);
    this._after(T, () => { this.mine.classList.remove('won'); this.theirs.classList.remove('won'); delete this.root.dataset.result; this.showMenu(k); });
  }

  /**
   * A game he plays with the dinosaur, not against it: done is a party for both, no loser, no badge glowing (that looked
   * like two players finishing a match: owner's play test 2): confetti from the board and from the friend's column.
   */
  _endTogether(P, r) {
    const G = this.game, A = this.actor, k = this.kind;
    this._sides(null);
    this.root.dataset.phase = 'end'; this.root.dataset.result = 'together';
    this._lookAtHim();
    const R = this.root.getBoundingClientRect(), b = this.board.getBoundingClientRect(), B = this._box();
    this._confetti({ x: b.left - R.left + b.width / 2, y: b.top - R.top + Math.min(b.height * 0.3, 120) });
    this._confetti(B.stack ? { x: R.width * 0.3, y: R.height * B.y1 } : { x: R.width * B.x1, y: R.height * 0.42 });
    G.audio.sfx('twinkle'); A.play('cheer', true); this._after(1.3, () => A.play('hop', true));
    const extra = P.end?.(this, r) ?? 0;
    // (his level moves; a game tapped at random pays no star and no growth in the lab: the party still plays, #180)
    if (this._sigEnd('finished')?.star !== false) this._payStar();
    // a game that ends on a picture (`linger`: the jigsaw) stays while he touches it, and for a few seconds after (owner's
    // play test 3: "I want to look a little longer at the image; if I press, it should not go yet"), a minute at most
    let waited = 0;
    const go = () => {
      if (P.linger && this.root && (this.idle < LINGER || this.held.size) && (waited += 0.5) < 60) { this._after(0.5, go); return; }
      delete this.root.dataset.result; this.showMenu(k);
    };
    this._after(Math.max(END_T - 1, 2.6 + extra), go);
  }

  _payStar() {
    const G = this.game, S = G.save.games, left = Number.isFinite(S.stars) ? S.stars : GAME_STARS;
    G.reward(this.actor, 'game', 1, left > 0 ? 1 : 0);
    S.stars = Math.max(0, left - 1);
    G.persist?.();
  }

  /** Confetti from a side's badge (an element) or from a point on the table ({ x, y }, in the table's pixels). */
  _confetti(side) {
    const R = this.root.getBoundingClientRect(), r = side instanceof Element ? side.getBoundingClientRect() : null;
    const at = r ? { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.width * 0.3 } : side;
    const cols = ['#ffd53d', '#ff6f91', '#4fc3f7', '#8bd65a', '#ffffff', '#ff9f43'];
    for (let i = 0; i < 26; i++) {
      const p = el('i', 'gconf');
      p.style.left = `${at.x}px`; p.style.top = `${at.y}px`;
      p.style.background = cols[i % cols.length];
      p.style.setProperty('--dx', `${(this.rnd() - 0.5) * 260}px`); p.style.setProperty('--dy', `${-60 - this.rnd() * 160}px`); p.style.setProperty('--r', `${(this.rnd() - 0.5) * 720}deg`);
      this.root.append(p);
      setTimeout(() => p.remove(), 1700);
    }
  }

  /** He leaves in the middle of a game (why: 'x' the ✕, 'night', 'sweep' walking away): no result shown; behind, it counts as a loss. */
  _leaveGame(why = 'x') {
    if (!this.kind || !this.g || this.root?.dataset.phase === 'end') return;
    this._sigEnd(why);
    this._stopPlugin();
    if (this.plugin) { this.plugin.endGame?.(this.rec, this.plugin.result(this) ?? 0, { left: true }); this.kind = null; this.g = null; return; }
    const r = this.kind === 'memory' ? O.result(this.g) : (O.tttOver(this.g.b) ? O.tttResult(this.g.b) : 0);
    O.endGame(this.rec, r, { left: true, played: this.g.s });
    this.kind = null; this.g = null;
  }

  // ------------------------------------------------------------------ his signals and the level rule (skill.md; dino/skill.js)
  // Every game: the table measures his active time (his turn, not busy; a gap without a touch counts at most GAP_MAX s),
  // every tap and how fast it came after his turn opened, the hints, and why he left ('x', 'sweep', 'night', 'finished').
  // A game reports what only it knows: T.right(), T.wrong(), T.progress(done, total), T.hint() (a hint of its own).
  // A game alone with a `skill` spec ({ top, T, E, chance?, stuck?, sweep? }) gets its rung from the shared rule before it
  // starts (T.rung, T.explore) and its record moves after it (save.games.lv[id]); a game tapped at random pays no star.

  _sigStart(k) {
    const P = PLUGINS[k];
    this._oldHands();
    this._sig = { k, active: 0, right: 0, wrong: 0, hints: 0, done: 0, total: 0, taps: [], reacts: [], ev: [], ready: false, readyAt: null, lastRight: 0, stuckHint: false };
    this.lad = { on: false, n: 0, t: 0, why: null, el: null }; this._nudged = false; // (a new game: a new ladder)
    this.rung = null; this.explore = false;
    if (P?.skill && !P.turns) {
      const S = this.game.save.games, lv = (S.lv = S.lv && typeof S.lv === 'object' ? S.lv : {});
      const st = typeof P.skill.start === 'function' ? P.skill.start(this.game.save.games) : P.skill.start ?? 0; // (a function: the first rung from older records)
      const a = (lv[k] = SK.clean(lv[k], st)), p = SK.pick(a, P.skill, SK.today(), this.rnd);
      this.rung = p.rung; this.explore = p.explore;
    }
    if (this.prog) { this.prog.remove(); this.prog = null; }
  }

  /**
   * The games' first-time hands came in December 2026 (#195, #196). A child who had played one of these games before
   * knows it: its hand is learned at once, so he never sees it and it never counts as help that holds his level back
   * (the review: an old hand at spot the difference stayed at 5.00 instead of 5.56). Once per save and hand
   * (`games.hands`: the hands done, so a game's hand added later is done once too): a new child's first game marks them
   * with nothing played, and his own hands come as they should. A game he only left is not one he played.
   */
  _oldHands() {
    const S = this.game.save, g = S.games, C = this.game.coach;
    if (!g || typeof g !== 'object' || !C) return;
    const done = Array.isArray(g.hands) ? g.hands : [], todo = Object.entries(OLD_HANDS).filter(([, skill]) => !done.includes(skill));
    if (!todo.length) return;
    g.hands = [...done, ...todo.map(([, skill]) => skill)];
    // (finished games only: the turn games' results, the games alone's own counts (the song's and spot the difference's
    // `played`, the jigsaw's `done`); never `lv[k].n`, which counts a game he left too: #210. Saves from before #210 still
    // counted a song he left in its `played`, and memory counts a game left while behind as lost: for those the rule cannot
    // tell, and the hand is learned. Only test slots have games records today: the games are a lab)
    const played = (k) => ['won', 'lost', 'tied', 'played', 'done'].some((x) => (+g[k]?.[x] || 0) > 0);
    for (const [k, skill] of todo) {
      if (!played(k)) continue;
      for (let i = 0; i < 9 && !C.learned(skill); i++) { S.learn ??= {}; S.learn[skill] = (S.learn[skill] ?? 0) + 1; }
    }
  }

  _tapSig(e) {
    const s = this._sig;
    if (!s || !this.kind || this.root.dataset.phase === 'end' || this._palm() || !this.board.contains(e.target)) return;
    if (e.target.closest?.('[data-smear]')) return; // (a surface he smears, like the dig's sand, is play, never taps: skill.md 2.2)
    // (a picture he points at, who is it's mystery: looking, never a guess; review pt3 W2. By its place: it lets taps through)
    for (const L of this.board.querySelectorAll('[data-look]')) {
      const r = L.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    }
    const ready = this.turn === 0 && !this.busy, t = this.game.time;
    s.taps.push({ t, ready });
    if (ready && s.readyAt != null) { s.reacts.push(t - s.readyAt); s.readyAt = null; }
  }

  _sigTick(dt) {
    const s = this._sig;
    if (!s || !this.kind || this.root.dataset.phase === 'end') return;
    const ready = this.turn === 0 && !this.busy;
    if (ready && !s.ready) s.readyAt = this.game.time;
    s.ready = ready;
    if (!ready) return;
    if (this.idle < GAP_MAX) s.active += dt;
    // the progress clock: busy but not getting anywhere is stuck too (the owner's "45 s and no action" for the jigsaw)
    const stuck = this.plugin?.skill?.stuck ?? STUCK;
    if (!this.lad?.on && !s.stuckHint && s.active - s.lastRight > stuck) this._ladder('stuck');
  }

  /** A right step (a piece placed, a right note, a difference found, …): the progress clock and the hint ladder start again. */
  right() { const s = this._sig; if (!s) return; s.right++; s.ev.push({ t: s.active, k: 'right' }); this.stepped(); }
  /** A step of his, or one the friend did with him (a card turned, a mark set, the dig open): the hint ladder ends, the progress clock starts again. */
  stepped() {
    if (this.lad) { this.lad.on = false; this.lad.n = 0; this.lad.t = 0; this.lad.el = null; } // (the next ladder shows what helps then: a step changes it)
    const s = this._sig; if (s) { s.lastRight = s.active; s.stuckHint = false; }
  }
  /**
   * A wrong step (a wrong stone, a puff on nothing, a wrong pick). Never shown as a failure: only counted. k 'try': a
   * wrong answer that is no mistake (the song's tries while he learns it, #195): only for the random-tapping hit rate,
   * never for his level nor his struggling (the review of #195: tries counted as errors held a learner two rungs down).
   */
  wrong(k = 'wrong') {
    const s = this._sig; if (!s) return;
    if (k === 'try') { s.tries = (s.tries ?? 0) + 1; return; }
    s.wrong++; s.ev.push({ t: s.active, k: 'wrong' });
  }
  /** A hint was given (the table's nudge counts itself; a game's own hints, like hide and seek's ladder, call this). */
  hint(k = 'hint') { const s = this._sig; if (!s) return; s.hints++; s.ev.push({ t: s.active, k }); } // (k 'nudge': the table's idle nudge, not counted as struggling)
  /**
   * How far the game is: done of total. In a game alone it also draws ONE shared row of rings at the top of the board
   * (the same look and place in every game, in place of a row of its own): done ones filled, the next one breathing.
   * opts (optional): colors, a colour for each ring when filled (copy the song: the stone he tapped; else gold); frac, the
   * share of the whole game done for his signals, when the row counts something smaller (the song: the notes of one tune).
   */
  progress(done, total, opts = null) {
    const s = this._sig; if (!s) return;
    const was = s.done;
    s.done = Math.max(0, Math.min(done, total)); s.total = Math.max(0, total);
    s.frac = Number.isFinite(opts?.frac) ? Math.max(0, Math.min(1, opts.frac)) : null;
    if (!this.solo || !this.root) return;
    const fresh = !this.prog || this.prog.childElementCount !== s.total;
    if (!this.prog) { this.prog = el('div', 'gprog'); this.root.append(this.prog); }
    if (fresh) { this.prog.innerHTML = ''; for (let i = 0; i < s.total; i++) this.prog.append(el('i')); }
    [...this.prog.children].forEach((r, i) => { const c = opts?.colors?.[i]; if (c) r.style.setProperty('--c', c); else r.style.removeProperty('--c'); r.classList.toggle('on', i < s.done); r.classList.toggle('next', i === s.done); if (i < s.done && i >= was && !fresh) { r.classList.remove('pop'); void r.offsetWidth; r.classList.add('pop'); } });
    if (fresh) this.layout();
  }

  /** The game ended or he left: his signals, and (a game alone with a skill spec) his level moves. Returns adapt's answer or null. */
  _sigEnd(why) {
    const s = this._sig, P = this.plugin;
    if (!s || s.k !== this.kind) return null;
    this._sig = null;
    const rnd = SK.randomTapping({ taps: s.taps, right: s.right, wrong: s.wrong + (s.tries ?? 0), reacts: s.reacts, chance: P?.skill?.chance?.(this.rung) ?? null });
    const ign = P?.skill?.ignore ?? []; // (signs that mean something else in this game: the song's tapping along, its quick first note; review 1 D)
    rnd.why = rnd.why.filter((w) => !ign.includes(w));
    const own = P?.skill?.signs?.(this, s) ?? []; // (a game's own signs count as more of the "two of": who is it's rushed picks)
    rnd.why.push(...own); rnd.random = rnd.why.length >= 2;
    const prog = s.frac ?? (s.total ? s.done / s.total : 0);
    // (the ✕ during its finale, everything found or placed, is a finished game, not "left tired": review 2)
    const sig = { game: s.k, rung: this.rung, explore: this.explore, done: why === 'finished' || (why === 'x' && prog >= 1), t: +s.active.toFixed(1), err: s.wrong, tries: s.tries ?? 0, right: s.right, hints: s.hints, acts: s.right + s.wrong,
      progress: s.frac ?? (s.total ? s.done / s.total : 0), left: why, struggle: SK.struggling(s.ev, s.active), random: rnd.random, why: rnd.why, taps: s.taps.length };
    P?.skill?.adjust?.(this, sig); // (a game's own correction of its signals: who is it's extra digs)
    this.lastSig = sig;
    if (!P?.skill || P.turns) return null;
    const a = this.game.save.games.lv?.[s.k];
    if (!a) return null;
    const res = SK.adapt(a, sig, P.skill);
    sig.y = +res.y.toFixed(2); sig.lv = +a.lv.toFixed(2);
    this.game.persistSoon?.();
    return res;
  }

  // ------------------------------------------------------------------ every frame
  update(dt) {
    if (!this.root) return;
    const G = this.game;
    if (this.pend.length) { const now = performance.now(); for (const p of this.pend.splice(0)) if (now - p.at >= GRACE) this._act(p); else this.pend.push(p); } // (a tap held past GRACE with no other finger: it acts)
    if (!this.root) return;
    for (const w of this.waits.splice(0)) { w.t -= dt; if (w.t > 0) this.waits.push(w); else if (w.kind === this.kind || w.kind == null || this.root.dataset.phase === 'end') w.fn(); }
    this.idle += dt;
    const D = this.dart; // a mood's look: nervous between the danger and him, eager one flick to its square (his turn only)
    if (D && this.turn === 0 && this.actor?.mood && (D.t -= dt) <= 0) {
      D.k++; D.t = DART;
      if (D.k % 2 && D.flicks > 0) { D.flicks--; this._lookAt(D.els[((D.k - 1) / 2) % D.els.length]); } else this._lookAtHim();
    }
    if (this.plugin && this.root.dataset.phase !== 'end') this.plugin.tick?.(this, dt);
    if (this.kind === 'memory' || this.kind === 'ttt') this._showHow();
    if (this.kind && this.turn === 0 && !this.busy) {
      // (the nudge waits 20 s of HIS turn: the dinosaur's turn and a busy moment do not count, so it never comes the moment
      // his turn opens; review pt3 T1. The sweep keeps the plain untouched clock.)
      this.waitT += dt;
      const L = this.lad;
      if (L?.on) { L.t += dt; if (L.t >= LADDER[L.n]) this._rung(); } // (the ladder's clock: his turn only, touched or not)
      else if (this.waitT > NUDGE && this.idle > NUDGE && !this._nudged) { this._nudged = true; this._ladder('idle'); } // (_nudged: until he touches)
      if (this.kind && this.idle > (this.plugin?.skill?.sweep ?? SWEEP)) { this._leaveGame('sweep'); this.actor?.play('yawn', true); this.showMenu(); }
    } else this.waitT = 0;
    this._sigTick(dt);
    if (!this.kind && this.idle > MENU_IDLE) G.closeTable();
  }

  /**
   * The first games of memory and tic-tac-toe (#196): on his turn the coach's hand shows his one move (turn a card, tap a
   * square), on a thing in the middle of the board, until he has done it himself twice (coach skills 'card', 'square'; the
   * friend's help does not count). The hand goes when his turn does. (Then the hint ladder, which waits 20 s, as always.)
   */
  _showHow() {
    const C = this.game.coach, k = this.kind === 'memory' ? 'card' : 'square';
    if (!C || C.learned(k)) return;
    if (this.turn !== 0 || this.busy || this.root.dataset.phase === 'end') { if (C.cur?.skill === k) C.hide(k); return; }
    const mem = this.kind === 'memory', g = this.g, ok = (c) => c?.isConnected && (mem ? !g.gone[+c.dataset.i] && !this.up.includes(+c.dataset.i) : g.b[+c.dataset.i] == null);
    if (!ok(this._howEl)) { const list = mem ? this.cards.filter((_, i) => !g.gone[i] && !this.up.includes(i)) : this.cells.filter((_, i) => g.b[i] == null); this._howEl = list[Math.floor(list.length / 2)] ?? null; }
    if (this._howEl) C._want(k, { key: k, at: { el: this._howEl, dy: 0.4 }, gesture: 'tap', prio: 90 }); // (its finger well on it)
  }

  // ------------------------------------------------------------------ the hint ladder (#192; LADDER above)
  _ladder(why) { this.lad = { on: true, n: 0, t: 0, why, el: null }; this._rung(); }
  /** The highest rung this game has: 4 with a step to do for him (memory, tic-tac-toe, a game's help), 3 without; a game's `ladder` (the jigsaw: 1, its own ladder does the rest). */
  _top() { const P = this.plugin; return P ? (P.ladder ?? (P.help ? 4 : 3)) : 4; }
  _rung() {
    const L = this.lad, n = L.n + 1, s = this._sig;
    if (n > this._top()) { // (its last rung's time is over: the ladder ends; the next stuck stretch starts it again)
      L.on = false;
      if (s) { if (this._top() > 1) s.lastRight = s.active; else s.stuckHint = true; } // (a game with its own ladder: once a step, as before)
      return;
    }
    if (!this._give(n)) { L.t = LADDER[L.n] - 3; return; } // (nothing to show now: again in 3 s)
    L.n = n; L.t = 0;
    // (each rung is a hint: a game he needed help with never moves him up, dino/skill.js. Untouched: a nudge, never a sign
    // of struggling, review 1 C)
    this.hint(L.why === 'idle' ? 'nudge' : 'hint');
  }
  /** Rung n: true when it was given. */
  _give(n) {
    const P = this.plugin, L = this.lad;
    if (n >= 4) return P ? !!P.help?.(this) : this._help();
    const c = P ? P.nudge?.(this, n) : this._target();
    if (!c || !c.isConnected) return false;
    L.el = c;
    c.classList.remove('wiggle'); void c.offsetWidth; c.classList.add('wiggle');
    this._halo(c);
    this._lookAt(c);
    if (n >= 2) this.actor?.play('peek', true);
    if (n >= 3) this._walkTo(c);
    return true;
  }
  /** Memory and tic-tac-toe: what the ladder shows (the same thing all the way up): a card to turn, the square it would help him to. */
  _target() {
    const L = this.lad, g = this.g;
    const ok = (c) => c?.isConnected && (this.kind === 'memory' ? !g.gone[+c.dataset.i] && !this.up.includes(+c.dataset.i) : g.b[+c.dataset.i] == null);
    // memory with one card up: its partner (another card would be a sure miss, and the last rung turns the partner: the
    // second review of #192)
    if (this.kind === 'memory' && this.up.length === 1) {
      const a = this.up[0], b = g.faces.findIndex((f, j) => j !== a && f === g.faces[a] && !g.gone[j]);
      if (b >= 0) return this.cards[b];
    }
    if (ok(L.el)) return L.el;
    if (this.kind === 'ttt') { const i = this._bestCell(); return i == null ? null : this.cells[i]; }
    const list = this.cards.filter((_, i) => !g.gone[i] && !this.up.includes(i));
    return list[Math.floor(this.rnd() * list.length)] ?? null;
  }
  /** Tic-tac-toe: the square a friend would show him: his win, else its block, else the middle, else any. */
  _bestCell() {
    const b = this.g.b; let i = O.finishing(b, 0);
    if (i < 0) i = O.finishing(b, 1);
    if (i < 0 && b[4] == null) i = 4;
    if (i < 0) { const free = b.map((x, j) => (x == null ? j : -1)).filter((j) => j >= 0); i = free.length ? free[Math.floor(this.rnd() * free.length)] : -1; }
    return i >= 0 ? i : null;
  }
  /** The last rung in memory and tic-tac-toe: its footprint comes onto the thing and it does his step with him (a pair turned for him, his mark set). */
  _help() {
    if (this.busy || this.turn !== 0 || !this.g) return false;
    const g = this.g, still = () => this.g === g && this.root && this.root.dataset.phase !== 'end';
    if (this.kind === 'ttt') { // (the square the ladder showed, while it is free: its random pick could be another one)
      const e = this.lad.el, i = e && this.cells.includes(e) && g.b[+e.dataset.i] == null ? +e.dataset.i : this._bestCell(); if (i == null) return false;
      this.busy = true; this._lookAt(this.cells[i]);
      this._point(i, () => { if (!still()) return; this.busy = false; this._mark(i, 0); });
      return true;
    }
    const free = g.faces.map((_, i) => i).filter((i) => !g.gone[i] && !this.up.includes(i)), el0 = this.lad.el && +this.lad.el.dataset.i;
    const a = this.up[0] ?? (free.includes(el0) ? el0 : free[Math.floor(this.rnd() * free.length)]);
    if (a == null) return false;
    const b = g.faces.findIndex((f, j) => j !== a && f === g.faces[a] && !g.gone[j]);
    if (b < 0) return false;
    this.busy = true; // (his taps meanwhile wiggle: the friend's footprint is on its way)
    const second = () => { if (!still()) return; this._lookAt(this.cards[b]); this._point(b, () => { if (!still()) return; this.busy = false; this._hisCard(b); }); };
    if (this.up.length) second();
    else { this._lookAt(this.cards[a]); this._point(a, () => { if (!still()) return; this.busy = false; this._hisCard(a); this.busy = true; this._after(0.5, second); }); }
    return true;
  }
  /** A soft ring of light round the thing for a few seconds (a box of its own over it: the thing's own animations stay as they are). */
  _halo(c) {
    const b = this.board.getBoundingClientRect(), r = c.getBoundingClientRect(), h = el('div', 'ghalo');
    Object.assign(h.style, { left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    this.board.append(h);
    setTimeout(() => h.remove(), 3700);
  }
  /** The friend shows him: its footprints walk from its side of the table to the thing, and its footprint stays on it a moment. */
  _walkTo(c) {
    const b = this.board.getBoundingClientRect(), r = c.getBoundingClientRect(), up = this.root?.dataset.stack === '1';
    const tx = r.left - b.left + r.width / 2, ty = r.top - b.top + r.height / 2, fx = up ? tx : 0, fy = up ? 0 : ty;
    const sz = Math.max(26, Math.min(56, Math.min(r.width, r.height) * 0.4)), rot = Math.atan2(ty - fy, tx - fx) * 180 / Math.PI + 90;
    for (let i = 0; i < 4; i++) this._after(i * 0.25, () => {
      if (!this.root) return;
      const f = el('div', 'gfoot'), q = (i + 1) / 5, side = (i % 2 ? 1 : -1) * sz * 0.25, nx = up ? side : 0, ny = up ? 0 : side;
      f.innerHTML = this.footSvg();
      Object.assign(f.style, { left: `${fx + (tx - fx) * q - sz / 2 + nx}px`, top: `${fy + (ty - fy) * q - sz / 2 + ny}px`, width: `${sz}px`, height: `${sz}px`, rotate: `${rot}deg` });
      this.board.append(f); setTimeout(() => f.remove(), 1700);
    });
    this._after(1.0, () => this.point(c, null, 1.2));
  }
  /** Its footprint comes onto a thing on the board (at its corner, so the thing stays in view) for `hold` s, then `then`. */
  point(c, then = null, hold = 0.6) {
    if (!this.root || !c?.isConnected) { then?.(); return; }
    const t = c.getBoundingClientRect(), r = this.root.getBoundingClientRect();
    this.marker.classList.add('on');
    this.marker.style.transform = `translate(${t.right - r.left - t.width * 0.12}px, ${t.bottom - r.top - t.height * 0.12}px)`;
    this._after(hold, () => { this.marker.classList.remove('on'); then?.(); });
  }

  // ------------------------------------------------------------------ layout
  /**
   * [its column: the 3-D dinosaur] [the table: its badge and pile | the board | his badge and pile]. His side starts under
   * the red ✕. Memory: the grid that gives the biggest cards (5 to 15 pairs; on a phone about 50 px wide at 15).
   */
  /** The dinosaur's part of the screen, as fractions: a column on the left, or a band across the top when held upright. */
  _box() {
    const W = this.root?.clientWidth || innerWidth, H = this.root?.clientHeight || innerHeight, narrow = this.solo && !this.plugin.wideFriend;
    if (H > W) return { x0: 0, x1: 1, y0: 0, y1: narrow ? SOLO_BAND : PORTRAIT_BAND, stack: true };
    return { x0: 0, x1: W / H < 1.45 ? (narrow ? SOLO_W43 : 0.34) : (narrow ? SOLO_W : DINO_W), y0: 0, y1: 1, stack: false }; // (4:3: a wider column, less empty grass under it)
  }

  /** A game he plays alone (turns: false): no opponent on the screen (no badges, no piles), the board takes the table. */
  get solo() { return !!(this.kind && this.plugin && !this.plugin.turns); }

  /** The ✕ and the full-screen button under it (where it shows): one rectangle, in page pixels, or null. */
  _btnRect() {
    const H = this.game.hud, rs = [H?.xBtn, H?.fullBtn].filter((b) => b && !b.hidden && getComputedStyle(b).visibility !== 'hidden').map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0);
    if (!rs.length) return null;
    return { left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)), top: Math.min(...rs.map((r) => r.top)), bottom: Math.max(...rs.map((r) => r.bottom)) };
  }

  /** The friend's column changed width (a game alone starts or ends): the camera re-aims behind the short white flash. */
  _reframe() {
    const B = this._box(), key = `${B.x1}:${B.y1}`;
    if (!this.actor || key === this._framed) return;
    this.frame();
    this.game.world.cut();
    this.fade.classList.remove('on'); void this.fade.offsetWidth; this.fade.classList.add('on');
    this._audience();
  }

  /** The others watch from out of its part of the picture (behind the table is fine; the table must not get crowded). */
  _audience() {
    const G = this.game, B = this._box();
    G.dismissAudience(); G.gatherAudience(this.actor, 3.5, { xMax: B.stack ? 1 : 2 * B.x1 - 1 - 0.1, yMin: B.stack ? 1 - 2 * B.y1 + 0.1 : -1 });
  }

  layout() {
    if (!this.root) return;
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight, B = this._box();
    const x0 = Math.round(W * B.x1 * !B.stack), y0 = Math.round(H * B.y1 * B.stack);
    const pad = Math.max(8, H * 0.025), side = Math.max(62, Math.min(W * 0.1, 130)), solo = this.solo;
    // his side starts under the red ✕ and the full-screen button (their real bottom edge: on tablets the ✕ touched his
    // badge), unless they are over the dinosaur
    const xr = this._btnRect(), xTop = B.stack ? y0 + pad : Math.max(pad, (xr?.bottom || Math.min(96, H * 0.2)) + Math.max(16, H * 0.025));
    let bx = x0 + side + 12, bw = W - bx - side - 12;
    const by = y0 + pad, bh = H - y0 - pad * 2;
    let byy = by, bhh = bh;
    if (solo) { // alone: no badges, no piles; the board from the friend's column to the ✕ (or the edge, where the ✕ is over the dinosaur)
      bx = x0 + pad + (B.stack ? 0 : 6);
      bw = (xr && xr.bottom + pad > by ? xr.left - pad : W - pad) - bx;
      if (this.prog) { // the shared progress row at the top of the board (T.progress): the board below it
        const ph = Math.round(Math.max(24, Math.min(44, H * 0.075))), n = this.prog.childElementCount || 1, rs = Math.min(ph, (bw - 8) / (n * 1.35));
        Object.assign(this.prog.style, { left: `${bx}px`, top: `${by}px`, width: `${bw}px`, height: `${ph}px` });
        this.prog.style.setProperty('--rs', `${Math.floor(rs)}px`);
        byy = by + ph + Math.round(pad * 0.6); bhh = bh - (byy - by);
      }
    }
    this.root.classList.toggle('solo', solo);
    this.root.style.setProperty('--x0', `${x0}px`); this.root.style.setProperty('--y0', `${y0}px`);
    this.root.dataset.stack = B.stack ? '1' : '';
    Object.assign(this.board.style, { left: `${bx}px`, top: `${byy}px`, width: `${bw}px`, height: `${bhh}px` });
    Object.assign(this.theirs.style, { left: `${x0 + 6}px`, top: `${by}px`, width: `${side}px`, height: `${bh}px` });
    Object.assign(this.mine.style, { left: `${W - side - 6}px`, top: `${xTop}px`, width: `${side}px`, height: `${H - xTop - pad}px` });
    Object.assign(this.fade.style, { left: '0px', top: '0px', width: `${B.stack ? W : x0}px`, height: `${B.stack ? y0 : H}px` });
    if (this.kind === 'memory') {
      const n = this.cards.length, gap = Math.max(6, Math.min(bw, bh) * 0.018);
      let best = null;
      for (let cols = 2; cols <= n; cols++) {
        const rows = Math.ceil(n / cols), cw = Math.min((bw - gap * (cols - 1)) / cols, (bh - gap * (rows - 1)) / rows / 1.3, MAX_CARD);
        if (!best || cw > best.cw + 0.5) best = { cols, rows, cw };
      }
      const { cols, rows, cw } = best, ch = cw * 1.3, y0c = (bh - rows * ch - (rows - 1) * gap) / 2;
      this.cards.forEach((c, i) => {
        if (c.parentNode !== this.board) return;
        const row = Math.floor(i / cols), inRow = row < rows - 1 ? cols : n - cols * (rows - 1); // (a short last row is centred)
        const xrow = (bw - inRow * cw - (inRow - 1) * gap) / 2;
        Object.assign(c.style, { left: `${xrow + (i % cols) * (cw + gap)}px`, top: `${y0c + row * (ch + gap)}px`, width: `${cw}px`, height: `${ch}px` });
      });
      // (the piles' cards: small enough that a whole game's worth fits the side's width)
      const pc = Math.min(Math.max(cw, 56), side / 0.62);
      this.root.style.setProperty('--cw', `${pc}px`);
      this._cw = pc;
    } else if (this.plugin) {
      if (this.g) this.plugin.layout(this, bw, bhh); // (T.progress may lay the table out from inside a game's start, before T.g is set)
    } else if (this.kind === 'ttt') {
      const S = Math.min(bw, bh, MAX_TTT) * 0.98, c = S / 3, cx = (bw - S) / 2, cy = (bh - S) / 2;
      this.cells.forEach((e, i) => Object.assign(e.style, { left: `${cx + (i % 3) * c}px`, top: `${cy + Math.floor(i / 3) * c}px`, width: `${c}px`, height: `${c}px` }));
      // the grid's four lines, with round ends (the cells' borders ended in diamond points: screens review)
      (this.lines ?? []).forEach((ln, k) => {
        const v = k < 2, at = (k % 2) + 1, w = Math.max(6, S * 0.03);
        Object.assign(ln.style, v ? { left: `${cx + at * c - w / 2}px`, top: `${cy + S * 0.03}px`, width: `${w}px`, height: `${S * 0.94}px` }
          : { left: `${cx + S * 0.03}px`, top: `${cy + at * c - w / 2}px`, width: `${S * 0.94}px`, height: `${w}px` });
      });
    }
    if (!this.kind) this._layoutMenu(W, H, B, x0, y0, pad, xr);
    this.layoutPiles();
  }

  /**
   * The menu: the games as a grid that fills the table (the biggest pictures that fit, MENU_MAX at most, never a scroll),
   * the friend's column keeps the faces strip at its bottom (a band's bottom-left corner when held upright).
   */
  _layoutMenu(W, H, B, x0, y0, pad, xr) {
    // the faces: as many as fit in two rows (the current one always among them)
    const fs = Math.round(Math.max(52, Math.min(84, B.stack ? y0 * 0.18 : x0 / 3.6))), gap = 8;
    const fw = B.stack ? W * 0.55 : x0 - 2 * pad, per = Math.max(1, Math.floor((fw + gap) / (fs + gap)));
    const fl = [...this.faces.children];
    const keep = new Set(fl.length <= per * 2 ? fl : [fl.find((f) => f.classList.contains('cur')), ...fl.filter((f) => !f.classList.contains('cur'))].filter(Boolean).slice(0, per * 2));
    for (const f of fl) f.hidden = !keep.has(f);
    Object.assign(this.faces.style, { left: `${pad}px`, width: `${fw}px`, top: 'auto', bottom: `${B.stack ? H - y0 + pad + 6 : pad}px`, gap: `${gap}px`, justifyContent: B.stack ? 'flex-start' : 'center' });
    this.faces.style.setProperty('--fs', `${fs}px`);
    // the games: the grid with the biggest square pictures in the free part of the table
    const right = xr && xr.bottom + pad > y0 + pad ? xr.left - pad : W - pad, left = x0 + pad + (B.stack ? 0 : 6);
    const mw = right - left, mh = H - y0 - 2 * pad, row = this.menu.querySelector('.ggames');
    Object.assign(this.menu.style, { left: `${left}px`, top: `${y0 + pad}px`, width: `${mw}px`, height: `${mh}px` });
    if (!row) return;
    const n = row.children.length, gg = Math.round(Math.max(8, Math.min(20, Math.min(mw, mh) * 0.035)));
    let best = { s: 0, c: 1 };
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c), s = Math.min((mw - gg * (c - 1)) / c, (mh - gg * (r - 1)) / r, MENU_MAX);
      if (s > best.s + 0.5) best = { s, c };
    }
    const s = Math.floor(best.s * 0.94); // (room for the glow round the "again" picture)
    row.style.gridTemplateColumns = `repeat(${best.c}, ${Math.floor(best.s)}px)`;
    row.style.gap = `${gg}px`;
    row.style.setProperty('--gs', `${Math.max(s, Math.min(MENU_MIN, best.s))}px`);
    this._menuGrid = { cols: best.c, size: s, n };
  }

  /** How far apart the cards of a pile lie: the pile grows into a column (all of a game's cards fit under the badge). */
  _pileStep() {
    const p = this.mine.querySelector('.pile'), h = p.getBoundingClientRect().height || 100, ch = (this._cw ?? 60) * 0.72; // (a piled card: .55 × 1.3 of --cw)
    return Math.max(3, Math.min(ch * 0.42, (h - ch) / Math.max(11, (this.cards?.length ?? 12) - 1)));
  }

  layoutPiles() {
    if (!this.root) return;
    const step = this._pileStep();
    for (const p of this.root.querySelectorAll('.pile')) [...p.children].forEach((c, i) => { c.style.left = '50%'; c.style.top = `${i * step}px`; });
  }

  /** For tests and the grown-ups: what is on the table. */
  get state() {
    return { via: this.via, kind: this.kind, actor: this.actor?.data.id ?? null, turn: this.turn, busy: !!this.busy, phase: this.root?.dataset.phase,
      faces: this.kind === 'memory' ? [...this.g.faces] : null, gone: this.kind === 'memory' ? [...this.g.gone] : null, board: this.kind === 'ttt' ? [...this.g.b] : null,
      score: this.kind === 'memory' ? [...this.g.score] : null, last: this.last ?? null, games: this.game.save.games ?? null,
      lab: this.plugin && this.g ? this.plugin.state(this) : null, all: allGames(), kinds: Object.fromEntries(allGames().map((id) => [id, kindOf(id)])),
      mood: this.actor?.mood ?? null, felt: this.felt?.log ?? [], moveNo: this.moveNo ?? 0, itLost: this.itLost ?? 0,
      solo: this.solo, locked: !!this.locked, rung: this.rung ?? null, lastSig: this.lastSig ?? null,
      sig: this._sig ? { active: +this._sig.active.toFixed(2), right: this._sig.right, wrong: this._sig.wrong, hints: this._sig.hints, done: this._sig.done, total: this._sig.total, taps: this._sig.taps.length } : null };
  }
}
