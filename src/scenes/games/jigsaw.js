// Jigsaw at the games table (#174, the games lab; owner, 28 Dec 2026; play test 2 the same day). Played together
// (turns: false). A different picture every game (jigsaw-pic.js: a scene with one to three dinosaurs of any kind in a
// pose, a place, a time of day, weather and props; the last ten never come back), cut into real jigsaw pieces with knobs
// and holes (a random in or out per inner edge, flat on the border): 4, 9, 16, 25, then 36 (2 × 2 … 6 × 6, the owner's
// steps). The frame lies in the board's top-left corner with the faint picture in it; the loose pieces lie in the
// L-shaped rest, one in each cell of a grid a little wider than a piece with its knobs, so none overlap at the start.
// He drags a piece (one finger: a second finger or a whole hand is ignored); dropped near its place (within 40 % of a
// piece) it snaps in. Dropped on the frame anywhere else, or on another loose piece, it slides to the nearest free cell
// (no failure sound); on the bare table it stays. Stuck (45 s of game time without a piece placed, or the table's 20 s
// idle nudge): a piece that fits wiggles and its place glows; 25 s later the friend's footprints walk it most of the way.
// Done: the picture glows, the star of the picture is named, the dinosaur at the table roars, the table's party.
// Never smaller pieces than MIN_PIECE px: a small board plays fewer (a phone in landscape: 4 × 4 or 5 × 5).
import { dinoText } from '../../engine/i18n.js';
import { SPECIES_IDS } from '../../dino/species.js';
import { recipe, draw, RECENT } from './jigsaw-pic.js';
import { el } from '../../ui/dom.js';

const MIN_SIDE = 2; // pieces per side, at least
const MIN_PIECE = 44; // px: a piece smaller than this is too small to drag on a phone (the board plays fewer pieces)
/**
 * His rungs (the shared level rule, dino/skill.js; skill.md 3.2; since #189 15, notes/games/pt3/levels.md 3.2), one knob a
 * field: side (pieces per side), knobs (false: square pieces, every edge flat: only the picture tells where one goes),
 * ghost (the ghost picture's strength in the frame; 0 none), lines (the pieces' outlines in the frame; false: an empty
 * frame), ref (the picture to copy, small beside the frame), snap (how near its place a drop snaps in, in pieces: never
 * under 30 px). Between two sizes the ghost fades, then goes, then the outlines go: the half steps. The first ladder's
 * rungs 0–7 are rungs 1, 2, 3, 5, 6, 9, 9 and 11 here (OLD_TO_NEW; its 5 × 5 strong ghost, between 4 × 4 faint and 5 × 5
 * faint, is left out), each as it was.
 */
const J = (side, ghost, snap, o = {}) => ({ side, knobs: true, ghost, lines: true, ref: false, snap, ...o }), EMPTY = { lines: false, ref: true };
export const RUNGS = [
  J(2, 0.35, 0.45, { knobs: false }), // 0 new: 4 square pieces, the strong ghost
  J(2, 0.35, 0.45), // 1 (first ladder 0)
  J(3, 0.35, 0.4), // 2 (1)
  J(3, 0.15, 0.4), // 3 (2): the faint ghost
  J(3, 0, 0.4), // 4 new: no ghost, the outlines only
  J(4, 0.3, 0.4), // 5 (3)
  J(4, 0.12, 0.35), // 6 (4)
  J(4, 0, 0.35), // 7 new: no ghost
  J(4, 0, 0.35, EMPTY), // 8 new: an empty frame, the picture beside it
  J(5, 0.1, 0.35), // 9 (5 and 6)
  J(5, 0, 0.35, EMPTY), // 10 new
  J(6, 0.2, 0.35), // 11 (7)
  J(6, 0, 0.35, EMPTY), // 12 new
  J(7, 0, 0.35, EMPTY), // 13 new
  J(8, 0, 0.35, EMPTY), // 14 new: 64 pieces (a tablet; a phone's board ends at 5 × 5: skill.top)
];
export const LADDER_V = 2, OLD_TO_NEW = { 1: [1, 2, 3, 5, 6, 9, 9, 11] };
const TOP = RUNGS.length - 1;
/** How much longer a piece takes than with the strong ghost: faint 1.15, none 1.3 (the outlines and the pictures on the pieces), an empty frame 1.5. */
const effort = (r) => { const R = RUNGS[r]; return !R.lines ? 1.5 : R.ghost === 0 ? 1.3 : R.ghost < 0.2 ? 1.15 : 1; };
/** The highest rung of at most this many pieces a side. */
export const topFor = (side) => RUNGS.reduce((m, q, i) => (q.side <= side ? i : m), 0);
let fits = null; // (the highest rung the last board plays, its pieces at least MIN_PIECE: skill.top on this screen, from its first layout)
const MAX_FRAME = 620; // px: a desktop
const KN = 0.18; // how far a knob reaches out, in pieces: a piece's box (and its touch area) is 1 + 2·KN pieces wide
const CELL = 1 + 2 * KN + 0.02; // a loose piece's cell, in pieces (+ CELL_PX): wider than a piece with its knobs and tilt
const CELL_PX = 4, MARGIN = 12; // px: between cells, and round the frame
const TILT = 4; // degrees: loose pieces lie a little crooked (± this)
const STUCK = 45, HINT2 = 25; // seconds without a piece placed (the table's progress clock, active time): a piece wiggles, its place glows; 25 s later (game time) it is walked over
const piece = (r) => { const n = RUNGS[r].side ** 2; return (3 + 0.12 * n) * effort(r); }; // (s a piece at a rung, as in skill.T)
const LOG = 10; // games kept in the record's signals log

/** A tidy record (kept in place): finished games, the last pictures, the signals log. His level is the shared rule's (save.games.lv.jigsaw). */
function clean(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  delete r.level; delete r.left; // (its own level rule before the shared one)
  r.done = Number.isFinite(r.done) ? Math.max(0, r.done | 0) : 0;
  r.pics = Array.isArray(r.pics) ? r.pics.filter((s) => typeof s === 'string').slice(-RECENT) : []; // the last pictures (never again)
  r.log = Array.isArray(r.log) ? r.log.filter((x) => x && typeof x === 'object').slice(-LOG) : []; // the signals of the last games (wave 2's level rule)
  delete r._sig; delete r._played; // (a game cut off by a reload)
  return r;
}

// ------------------------------------------------------------------ the pieces' shapes
// A classic tab along an edge, as cubic Bézier points [t along, d out] (the head reaches d 0.25: scaled to KN).
const TAB = [[0.35, 0], [0.42, 0.03], [0.39, 0.09], [0.33, 0.17], [0.40, 0.25], [0.50, 0.25], [0.60, 0.25], [0.67, 0.17], [0.61, 0.09], [0.58, 0.03], [0.65, 0], [1, 0]];

/** Every inner edge: which way its knob goes (s ±1), a little off the middle (o) and a little smaller or bigger (k). */
function cut(side, rnd, knobs = true) {
  const e = () => { const q = { s: rnd() < 0.5 ? 1 : -1, o: (rnd() - 0.5) * 0.1, k: 0.88 + rnd() * 0.12 }; return knobs ? q : { s: 0, o: 0, k: 0 }; }; // (square pieces: every edge straight and flat, the dice the same)
  const H = [], V = []; // H[r][c]: the edge at y = r over column c (r 1 … side-1); V[r][c]: at x = c beside row r (c 1 … side-1)
  for (let r = 0; r <= side; r++) { H.push([]); V.push([]); for (let c = 0; c <= side; c++) { H[r].push(r > 0 && r < side ? e() : null); V[r].push(c > 0 && c < side ? e() : null); } }
  return { H, V, side };
}

/** One edge from A to B (grid units), its knob towards +n when s = 1: [A, then the Bézier points in threes]. */
function edge(e, ax, ay, bx, by, nx, ny) {
  if (!e || !e.s) return [[ax, ay], [ax, ay], [bx, by], [bx, by]];
  const out = [[ax, ay]];
  for (const [t0, d0] of TAB) {
    const t = t0 === 1 ? 1 : 0.5 + (t0 - 0.5) * e.k + e.o, d = (d0 / 0.25) * KN * e.k * e.s;
    out.push([ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d]);
  }
  return out;
}

/** The outline of piece (r, c) as a canvas path, its body's top-left at (ox, oy), p px a piece. */
function trace(g, E, r, c, p, ox = 0, oy = 0) {
  const n = E.side, H = E.H, V = E.V;
  const sides = [
    edge(H[r][c], c, r, c + 1, r, 0, 1), // top, left to right
    edge(V[r][c + 1], c + 1, r, c + 1, r + 1, 1, 0), // right, down
    edge(r + 1 < n ? H[r + 1][c] : null, c, r + 1, c + 1, r + 1, 0, 1).reverse(), // bottom, right to left
    edge(V[r][c], c, r, c, r + 1, 1, 0).reverse(), // left, up
  ];
  const X = (q) => ox + (q[0] - c) * p, Y = (q) => oy + (q[1] - r) * p;
  g.moveTo(X(sides[0][0]), Y(sides[0][0]));
  for (const s of sides) for (let i = 1; i < s.length; i += 3) g.bezierCurveTo(X(s[i]), Y(s[i]), X(s[i + 1]), Y(s[i + 1]), X(s[i + 2]), Y(s[i + 2]));
  g.closePath();
}

/** Its four sides, top, right, bottom, left: 1 a knob out, -1 a hole, 0 flat (the border). */
function sidesOf(E, r, c) {
  const H = E.H, V = E.V, n = E.side;
  return [r > 0 ? -H[r][c].s || 0 : 0, c < n - 1 ? V[r][c + 1].s : 0, r < n - 1 ? H[r + 1][c].s : 0, c > 0 ? -V[r][c].s || 0 : 0]; // (|| 0: a square's -0)
}

/** How far it reaches past its body on each side (px): [top, right, bottom, left]. */
const reach = (x, p) => x.sides.map((s) => (s > 0 ? KN * p : 0));

/**
 * Draw a piece: the picture clipped to its shape with a soft outline (`plain`: none, the finished picture; `fill`: just its
 * shape, the glow of its place). A loose piece (`rim`) has a solid white rim round it, inside and out: it must stand out
 * from the faint picture in the frame and from the table, also on a phone outdoors (owner's play test 3: "the difference
 * between the background and the real pieces is too little"); it loses it once it is in its place.
 */
function paint(cv, E, x, L, pic, fill = null, plain = false, rim = false) {
  const p = L.p, B = box(p), dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  cv.width = cv.height = Math.round(B * dpr); cv.style.width = cv.style.height = `${B}px`;
  const g = cv.getContext('2d'), k = KN * p;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.beginPath(); trace(g, E, x.r, x.c, p, k, k);
  if (fill) { g.fillStyle = fill; g.fill(); return; }
  g.save(); g.clip();
  if (pic) g.drawImage(pic, k - x.c * p, k - x.r * p, L.F, L.F);
  if (plain) { g.restore(); return; }
  g.lineWidth = Math.max(2, p * 0.05); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.stroke(); // (half of it shows, inside the clip)
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(60,40,20,0.35)'; g.stroke();
  g.restore();
  if (rim) { // (outside the clip, on the same path: a thin dark edge, then the white rim over it, half on the picture's edge)
    const w = Math.max(4, p * 0.08);
    g.lineJoin = 'round';
    g.lineWidth = w + 2; g.strokeStyle = 'rgba(60,40,20,0.4)'; g.stroke();
    g.lineWidth = w; g.strokeStyle = '#fff'; g.stroke();
  }
}
const box = (p) => Math.round(p * (1 + 2 * KN));

// ------------------------------------------------------------------ the layout
/**
 * The frame in the board's top-left corner and a grid of cells in the L-shaped rest (right of it, and below it), one loose
 * piece per cell. The biggest frame (≤ MAX_FRAME) that leaves at least side² cells; null if none does (a tiny board).
 */
const SPARE = 2; // free cells beyond one per piece (merge of wave 1: on the bigger board 36 pieces used every cell)
function plan(w, h, side, ref = false) {
  const n = side * side;
  for (let F = Math.min(w, h, MAX_FRAME + 2 * MARGIN) - 2 * MARGIN; F >= side * 16; F -= 2) {
    const p = Math.floor(F / side), Fp = p * side, c = Math.ceil(p * CELL) + CELL_PX, R = ref ? refAt(w, h, Fp) : null;
    if (ref && !R) continue;
    const free = cells(w, h, Fp, c, c, R);
    if (free.length >= n + SPARE) return { F: Fp, p, c, fx: MARGIN, fy: MARGIN, free, side, w, h, ref: R }; // (a cell per piece and a couple spare: room to put one down)
  }
  return null;
}

/**
 * The picture to copy beside an empty frame (#189: the rungs without outlines), a square of s px: under the frame where
 * the board has room (a tablet), else at the top of the column right of it (a phone on its side); null if neither has.
 */
function refAt(w, h, F) {
  const s = Math.round(Math.max(72, Math.min(180, F * 0.32))), x1 = MARGIN + F + MARGIN;
  if (h - x1 >= s + MARGIN) return { x: MARGIN, y: x1 + 4, s };
  if (w - x1 >= s + MARGIN) return { x: x1 + 4, y: MARGIN, s };
  return null;
}

/** The cells (c px) in the L-shaped rest of a board w × h beside a frame of F px in its corner, k px apart (k < c: they overlap); none over the picture to copy (ex). */
function cells(w, h, F, c, k, ex = null) {
  const free = [], grid = (x0, y0, x1, y1) => {
    if (x1 - x0 < c || y1 - y0 < c) return;
    const cols = Math.floor((x1 - x0 - c) / k) + 1, rows = Math.floor((y1 - y0 - c) / k) + 1;
    const ox = x0 + ((x1 - x0) - ((cols - 1) * k + c)) / 2, oy = y0 + ((y1 - y0) - ((rows - 1) * k + c)) / 2;
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) free.push({ x: Math.round(ox + q * k), y: Math.round(oy + r * k) });
  };
  grid(MARGIN + F + MARGIN, 0, w, h); // right of the frame, top to bottom
  grid(0, MARGIN + F + MARGIN, MARGIN + F + MARGIN, h); // below it
  return ex ? free.filter((q) => q.x + c <= ex.x - CELL_PX || q.x >= ex.x + ex.s + CELL_PX || q.y + c <= ex.y - CELL_PX || q.y >= ex.y + ex.s + CELL_PX) : free;
}

/**
 * The layout again when the board changes size mid-game (a turn, a phone's address bar; the pieces are cut already): as
 * at the start, but the pieces never get smaller than `floor` (MIN_PIECE, or the start's size when that was less). On a
 * board too small for that the loose pieces lie closer, overlapping if they must, rather than shrink (review pt3 J4,
 * reproduced in node: 5 × 5 on an 844 × 390 phone, 45 px, went to 41 px with the address bar in and 37 px on 667 × 375;
 * a tablet's 6 × 6 to 36 px on a phone).
 */
function replan(w, h, side, floor, ref = false) {
  const Lr = plan(w, h, side, ref);
  if (Lr && Lr.p >= floor) return Lr;
  // (no room at this size for the picture to copy where the rung has one: without it, the pieces come first and the frame
  // shows the outlines instead, #189; the pieces closer if they must)
  const L = ref ? plan(w, h, side) : Lr, p = Math.max(1, L?.p ?? 0, Math.min(floor, Math.floor((Math.min(w, h) - 2 * MARGIN) / side))), Fp = p * side, c = Math.ceil(p * CELL) + CELL_PX, n = side * side;
  for (let k = c; k >= Math.ceil(c / 3); k--) { const free = cells(w, h, Fp, c, k); if (free.length >= n) return { F: Fp, p, c, fx: MARGIN, fy: MARGIN, free, side, w, h, tight: k < c, ref: null }; } // (the pieces closer: no picture to copy, it would take their room)
  return { ...squeeze(w, h, side, p), tight: true }; // (no room beside the frame at all: never on a real screen)
}

/**
 * The layout for his rung on this board, and the rung it plays (L.rung): the highest rung at or below his that fits, its
 * pieces at least MIN_PIECE: fewer pieces, or as many with the outlines where the picture to copy has no room (a small
 * phone: 4 × 4 with the outlines, rung 7, where 4 × 4 with the picture beside it, rung 8, does not fit).
 */
function choose(w, h, rung) {
  for (let r = rung; r >= 0; r--) {
    const L = plan(w, h, RUNGS[r].side, RUNGS[r].ref);
    if (L && L.p >= MIN_PIECE) return { ...L, rung: r };
  }
  const r = Math.min(rung, topFor(MIN_SIDE));
  return { ...(plan(w, h, MIN_SIDE, RUNGS[r].ref) ?? plan(w, h, MIN_SIDE) ?? squeeze(w, h, MIN_SIDE)), rung: r };
}

/** A board too small for any grid: the frame on half of it (or pieces of p px), cells overlapping (never seen on a real screen). */
function squeeze(w, h, side, p = Math.floor(Math.max(side * 16, Math.min(w, h) * 0.5) / side)) {
  const c = Math.ceil(p * CELL);
  const free = []; for (let k = 0; k < side * side; k++) free.push({ x: Math.max(0, w - c - (k % side) * c * 0.5), y: Math.max(0, h - c - Math.floor(k / side) * c * 0.5) });
  return { F: p * side, p, c, fx: MARGIN, fy: MARGIN, free, side, w, h, ref: null };
}

const home = (x, L) => ({ x: L.fx + x.c * L.p, y: L.fy + x.r * L.p });

/** A loose piece's outline box on the board (its body plus the knobs it has): {x0, y0, x1, y1}. */
function ext(x, L, at = x) { const [t, r, b, l] = reach(x, L.p); return { x0: at.x - l, y0: at.y - t, x1: at.x + L.p + r, y1: at.y + L.p + b }; }
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const frameBox = (L) => ({ x0: L.fx - 4, y0: L.fy - 4, x1: L.fx + L.F + 4, y1: L.fy + L.F + 4 });
const refBox = (L) => ({ x0: L.ref.x - 4, y0: L.ref.y - 4, x1: L.ref.x + L.ref.s + 4, y1: L.ref.y + L.ref.s + 4 });

/** Where a piece lies in a cell: its outline in the middle, jittered inside the slack. */
function inCell(x, L, cell, rnd) {
  const [t, r, b, l] = reach(x, L.p), w = L.p + l + r, h = L.p + t + b, sx = Math.max(0, L.c - CELL_PX - w), sy = Math.max(0, L.c - CELL_PX - h);
  return { x: cell.x + CELL_PX / 2 + l + sx * (0.5 + (rnd() - 0.5) * 0.7), y: cell.y + CELL_PX / 2 + t + sy * (0.5 + (rnd() - 0.5) * 0.7) };
}

/** The loose pieces, one per free cell (shuffled), a little tilted. */
function scatter(T) {
  const g = T.g, L = g.lay, loose = g.pieces.filter((x) => !x.placed), cells = L.free.slice();
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(T.rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  loose.forEach((x, k) => { Object.assign(x, inCell(x, L, cells[k % cells.length], T.rnd)); x.rot = (T.rnd() - 0.5) * 2 * TILT; });
}

/** The nearest free cell to (px, py): no other loose piece on it (else the least covered one). */
function freeCell(T, x, px, py) {
  const g = T.g, L = g.lay, others = g.pieces.filter((y) => !y.placed && y !== x).map((y) => ext(y, L));
  let best = null, bs = Infinity;
  for (const cell of L.free) {
    const at = inCell(x, L, cell, () => 0.5), e = ext(x, L, at);
    const cover = others.reduce((s, o) => s + overlap(e, o), 0), d = Math.hypot(at.x + L.p / 2 - px, at.y + L.p / 2 - py);
    const score = cover * 100 + d;
    if (score < bs) { bs = score; best = at; }
  }
  return best;
}

function put(x, L) {
  const k = KN * L.p;
  Object.assign(x.el.style, { left: `${x.x - k}px`, top: `${x.y - k}px`, transform: x.placed || x.el.classList.contains('drag') ? '' : `rotate(${x.rot}deg)` });
}

// ------------------------------------------------------------------ playing
/** A finger on a piece: drag it (one finger at a time; a second finger, a whole hand, is ignored). */
function grab(T, x, e) {
  const g = T.g;
  e.preventDefault();
  if (g.drag && g.drag.id === e.pointerId) drop(T, { type: 'pointercancel' }); // (its finger came down again: the last lift was lost; that piece is dropped where it was, by the drop's rules (off the frame), not left held: #210's review)
  // (a drag with no word from its finger for a second: its lift was lost (an app switch); this new finger may play: review 2)
  // (a finger held still on its piece keeps it: only a drag whose capture is gone, and quiet a second, is let go)
  if (g.drag && performance.now() - (g.drag.at ?? 0) > 1000 && !g.drag.x.el.hasPointerCapture?.(g.drag.id)) drop(T, { type: 'pointercancel' });
  if (g.drag || x.placed || g.done) return; // (a second finger)
  if (!T.touched()) return;
  T.game.coach?.hide('jigsaw'); // (the hand that shows how goes while he drags)
  // (caught mid-slide: from where it is drawn now, its slide's end no longer comes; review pt3 J3, it used to ignore the finger)
  const to = x.sliding ? { x: x.x, y: x.y } : null;
  if (to) { Object.assign(x, slidAt(T, x)); x.sliding = false; x.sl = null; }
  const B = T.board.getBoundingClientRect();
  g.drag = { x, id: e.pointerId, at: performance.now(), dx: e.clientX - B.left - x.x, dy: e.clientY - B.top - x.y, x0: x.x, y0: x.y, to, cx: e.clientX, cy: e.clientY };
  try { x.el.setPointerCapture(e.pointerId); } catch { /* (a pointer the browser does not know: the window still hears it) */ }
  x.el.classList.add('drag'); x.el.classList.remove('wiggle'); x.el.style.zIndex = String(++g.z);
  x.el.style.transition = 'none';
  put(x, g.lay);
  T.game.audio.sfx('tap', { gain: 0.6 });
  T.lookAt(x.el);
  // (on the window, so a finger that slides off the piece still drags it; a game that ended meanwhile lets go: stop(T) too)
  g.move = (ev) => { if (T.g !== g) { release(g); return; } if (ev.pointerId !== g.drag?.id) return; ev.preventDefault?.(); move(T, ev); };
  g.up = (ev) => { if (T.g !== g) { release(g); return; } if (ev.pointerId !== g.drag?.id) return; drop(T, ev); };
  addEventListener('pointermove', g.move); addEventListener('pointerup', g.up); addEventListener('pointercancel', g.up);
}

function move(T, e) {
  const d = T.g.drag;
  T.idle = 0; d.at = performance.now(); d.cx = e.clientX; d.cy = e.clientY;
  follow(T);
}

/** The held piece under its finger (where the finger last was: d.cx, d.cy), on the board. */
function follow(T) {
  const g = T.g, d = g.drag, x = d.x, L = g.lay, B = T.board.getBoundingClientRect();
  x.x = Math.max(-L.p * 0.3, Math.min(B.width - L.p * 0.7, d.cx - B.left - d.dx));
  x.y = Math.max(-L.p * 0.3, Math.min(B.height - L.p * 0.7, d.cy - B.top - d.dy));
  put(x, L);
}

function release(g) {
  removeEventListener('pointermove', g.move); removeEventListener('pointerup', g.up); removeEventListener('pointercancel', g.up);
  g.drag = null;
}

/** Slide a loose piece to (to.x, to.y) (a drop on the frame or on another piece; the second hint). A finger may catch it on the way (grab). */
function slide(T, x, to, s = 0.3) {
  const L = T.g.lay, id = (x.slides = (x.slides ?? 0) + 1); // (every slide its own number: a caught one's end must not end the next)
  x.sl = { id, x0: x.x, y0: x.y, x1: to.x, y1: to.y, t0: T.game.time, s };
  x.x = to.x; x.y = to.y; x.sliding = true;
  x.el.style.transition = `left ${s}s ease-in-out, top ${s}s ease-in-out, transform ${s}s`;
  put(x, L);
  T.after(s + 0.05, () => { if (x.sl?.id !== id) return; x.sliding = false; x.sl = null; x.el.style.transition = 'none'; }); // (not a slide caught or started again since)
}

/** Where a sliding piece is drawn now: its slide's ease-in-out (as smoothstep) on the game's clock. */
function slidAt(T, x) {
  const S = x.sl; if (!S) return { x: x.x, y: x.y };
  const k = Math.max(0, Math.min(1, (T.game.time - S.t0) / S.s)), e = k * k * (3 - 2 * k);
  return { x: S.x0 + (S.x1 - S.x0) * e, y: S.y0 + (S.y1 - S.y0) * e };
}

/**
 * The finger lets go: near its place it snaps in (at least 30 px: a phone's small pieces); on the frame or another piece it
 * slides to a free cell; else it stays. A tap that hardly moved it is never a mistake: it stays where it was. The piece
 * the friend walked over (the second hint) goes in from a tap, or a drop within a piece of its place (review pt3 J1: a
 * child who taps but never drags was stuck for good; a near miss slid the helped piece away again).
 */
function drop(T, e) {
  const g = T.g, D = g.drag, x = D.x, L = g.lay;
  if (e.type !== 'pointercancel') move(T, e);
  const still = !!D.re && Math.hypot(D.cx - D.re.cx, D.cy - D.re.cy) < 0.2 * L.p; // (held still since the screen changed under it)
  release(g);
  x.el.classList.remove('drag');
  g.sig.drops++;
  const H = home(x, L), off = Math.hypot(x.x - H.x, x.y - H.y), moved = Math.hypot(x.x - D.x0, x.y - D.y0);
  // (the piece the friend walked over: dropped near its place, or only tapped, it goes in; after a walk it can still be more
  // than a piece away, and a child who only taps waited 70–95 s a piece: review pt3 #8)
  const helped = g.hint >= 2 && g.hintX === x && (off < 1.1 * L.p || moved < 0.2 * L.p);
  // (his own only when his drag alone would have snapped it in; the walked piece tapped or smeared in is the friend's:
  // "played well" counts his, #214; the review of #216, P4: a sideways smear of 0.3 pieces counted as his)
  const snaps = off < Math.max(g.snap * L.p, 30), walked = g.hint >= 2 && g.hintX === x, his = snaps && (moved >= 0.2 * L.p || !walked);
  if (snaps || helped) { if (!his) g.sig.tapIn = (g.sig.tapIn | 0) + 1; else if (moved >= 0.2 * L.p) T.game.coach?.done('jigsaw'); place(T, x); return; } // (dragged in himself: the coach's lesson; tapIn: in by the friend's walk)
  if (moved < 0.2 * L.p && D.to) { slide(T, x, D.to, 0.2); return; } // (a tap on a sliding piece: it goes on where it was going, not left half on the frame)
  if (moved < 0.2 * L.p) { x.x = D.x0; x.y = D.y0; put(x, L); T.game.audio.sfx('plop', { gain: 0.4 }); return; } // (a tap: nothing moved, nothing wrong)
  // (the whole piece back on the board: none half off its edge)
  const k = KN * L.p;
  x.x = Math.max(k, Math.min(L.w - L.p - k, x.x)); x.y = Math.max(k, Math.min(L.h - L.p - k, x.y));
  const e0 = ext(x, L), cx = x.x + L.p / 2, cy = x.y + L.p / 2, F = frameBox(L);
  const onFrame = cx > F.x0 && cx < F.x1 && cy > F.y0 && cy < F.y1;
  const onPiece = g.pieces.some((y) => y !== x && !y.placed && overlap(e0, ext(y, L)) > 0.12 * L.p * L.p);
  const onEdge = overlap(e0, F) > 0.12 * L.p * L.p || (!!L.ref && overlap(e0, refBox(L)) > 0.12 * L.p * L.p); // (lying half on the frame, or on the picture to copy: it would hide the picture; no mistake of his)
  if (onFrame && e.type !== 'pointercancel' && !still) { g.sig.miss++; T.wrong(); } // (the frame, not its place: the mistake the level rule counts; not a drag the browser took away or whose lift was lost, left where it was: #183's review)
  if (onFrame || onPiece || onEdge) { slide(T, x, freeCell(T, x, cx, cy)); T.game.audio.sfx('whoosh', { gain: 0.5 }); return; }
  put(x, L);
  T.game.audio.sfx('plop', { gain: 0.5 });
}

/** In its place: it slides in, pops and sings a note (one higher for each piece), and stays. */
function place(T, x) {
  const g = T.g, L = g.lay, H = home(x, L);
  x.placed = true; x.x = H.x; x.y = H.y;
  x.el.classList.add('placed'); x.el.classList.remove('wiggle'); x.el.style.zIndex = '1';
  paint(x.el, g.E, x, L, g.pic); // (in its place: no white rim, it becomes part of the picture)
  x.el.style.transition = 'left .18s ease-out, top .18s ease-out, transform .18s';
  put(x, L);
  for (const s of g.slots) s.classList.remove('hint');
  const n = g.pieces.filter((y) => y.placed).length;
  g.since = 0; g.next = 0; g.hint = 0; g.hintX = null; g.sig.placed = n;
  T.right(x.el); T.progress(n, g.pieces.length); // (his signals, x.el: a hint that showed this piece counts, #216; the table's row of rings, and its progress clock starts again)
  T.game.audio.sfx('pop'); T.after(0.12, () => T.game.audio.sfx('note', { n: Math.min(5, n % 6), gain: 0.6 }));
  T.busy = true; // (a moment: the table's idle hint can come again later)
  if (n === g.pieces.length) { T.lookAtHim(); T.after(0.5, () => { g.done = true; T.finish(); }); return; }
  T.after(0.25, () => { T.busy = false; });
  T.actor?.play(n % 2 ? 'ooh' : 'giggle', true);
}

// ------------------------------------------------------------------ hints (he is stuck)
/** The piece to hint: one that fits next to pieces already in (a corner or the border first, as a grown-up would). */
function hintPiece(T) {
  const g = T.g, n = g.side, at = (r, c) => g.pieces[r * n + c];
  if (g.hintX && !g.hintX.placed) return g.hintX;
  let best = null, bs = -1;
  for (const x of g.pieces) {
    if (x.placed) continue;
    const nb = [[x.r - 1, x.c], [x.r + 1, x.c], [x.r, x.c - 1], [x.r, x.c + 1]].filter(([r, c]) => r >= 0 && c >= 0 && r < n && c < n && at(r, c).placed).length;
    const s = nb * 10 + x.sides.filter((v) => v === 0).length * 3 + T.rnd();
    if (s > bs) { bs = s; best = x; }
  }
  return best;
}

/** The first hint: its place glows (until it is in); the table or this game wiggles the piece. */
function hint1(T) {
  const g = T.g, x = hintPiece(T); if (!x) return null;
  g.hintX = x; g.hint = Math.max(g.hint, 1); g.sig.hints++;
  for (const s of g.slots) s.classList.remove('hint');
  g.slots[x.i].classList.add('hint');
  return x;
}

/** The second hint: the friend's footprints walk the piece most of the way to its place (not into it: he does the last bit). */
function hint2(T) {
  const g = T.g, L = g.lay, x = hintPiece(T); if (!x) return;
  if (!g.slots[x.i].classList.contains('hint')) { g.slots.forEach((s) => s.classList.remove('hint')); g.slots[x.i].classList.add('hint'); }
  g.hintX = x; g.hint = 2; g.sig.hints++; T.hint();
  const H = home(x, L), dx = x.x - H.x, dy = x.y - H.y, d = Math.hypot(dx, dy), keep = Math.max(0.6 * L.p, d * 0.25);
  if (d > keep + 4) {
    const to = { x: H.x + (dx / d) * keep, y: H.y + (dy / d) * keep };
    // its footprints first, from the piece towards its place
    for (let i = 0; i < 4; i++) T.after(i * 0.25, () => {
      const f = el('div', 'jfoot'), q = (i + 1) / 5;
      f.innerHTML = T.footSvg();
      Object.assign(f.style, { left: `${x.x + L.p / 2 + (to.x - x.x) * q - L.p * 0.15}px`, top: `${x.y + L.p / 2 + (to.y - x.y) * q - L.p * 0.15 + (i % 2 ? 6 : -6)}px`, width: `${L.p * 0.3}px`, height: `${L.p * 0.3}px`, rotate: `${Math.atan2(to.y - x.y, to.x - x.x) * 180 / Math.PI + 90}deg` });
      T.board.append(f); T.after(1.6, () => f.remove());
    });
    x.el.style.zIndex = String(++g.z);
    T.after(0.4, () => { if (!x.placed && g.drag?.x !== x && T.g === g) slide(T, x, to, 0.9); });
  }
  x.el.classList.remove('wiggle'); void x.el.offsetWidth; x.el.classList.add('wiggle');
  T.lookAt(x.el); T.actor?.play('peek', true);
}

/**
 * The first games show how (#196, as who is it's dig; #191): the coach's hand glides from a loose piece to its place 2 s
 * into the game, and again after HOW_AGAIN s without a piece placed, until he has dragged two pieces in himself (the
 * coach's skill 'jigsaw', learned for good). The piece: the one the hints point at, else one that fits next to pieces
 * already in, a corner first (no dice: the same piece every frame). Out of the way of the table's hint (its ladder).
 */
const HOW_AGAIN = 8;
function showHow(T) {
  const g = T.g, n = g.side, at = (r, c) => g.pieces[r * n + c];
  const done = g.pieces.filter((y) => y.placed).length;
  if (T.lad?.on) { if (T.game.coach?.cur?.skill === 'jigsaw') T.game.coach.hide('jigsaw'); return; } // (the table's hint on: it alone)
  if (done ? g.since < HOW_AGAIN : g.clock <= 2) return;
  let x = [g.hintX, g.coachX].find((y) => y && !y.placed);
  if (!x) {
    let bs = -1;
    for (const y of g.pieces) {
      if (y.placed) continue;
      const s = [[y.r - 1, y.c], [y.r + 1, y.c], [y.r, y.c - 1], [y.r, y.c + 1]].filter(([r, c]) => r >= 0 && c >= 0 && r < n && c < n && at(r, c).placed).length * 10 + y.sides.filter((v) => v === 0).length * 3;
      if (s > bs) { bs = s; x = y; }
    }
    g.coachX = x;
  }
  if (!x) return;
  const pt = (f) => () => { const L = T.g?.lay, B = T.board.getBoundingClientRect(); if (!L || T.g !== g || x.placed) return null; const q = f(L); return { x: B.left + q.x + L.p / 2, y: B.top + q.y + L.p / 2 }; };
  // (the hand teaches the game, not the answer: never a hint for his level, owner #211 2b)
  // (a key a piece placed: after each, the hand waits HOW_AGAIN s again; then its back-off, 8, 8, 12 … s)
  T.game.coach?._want('jigsaw', { key: done ? `jigsaw:${done}` : 'jigsaw', gesture: 'glide', from: pt(() => x), at: pt((L) => home(x, L)), prio: 90, gaps: [0, 8, 8, 12, 16], when: () => !T.lad?.on });
}

// ------------------------------------------------------------------ the picture
/** Every kind: his own (as he dressed them, their own colours and size), then the kinds he has not hatched (plain). */
function pool(T) {
  const G = T.game, own = (G.save.dinos ?? []).map((d) => ({ sp: d.sp, seed: d.seed, stage: G.actors.find((a) => a.data === d)?.stage ?? 2, outfit: d.outfit ?? null, own: true }));
  const seen = new Set(own.map((o) => o.sp));
  return [...own.filter((o, i) => own.findIndex((q) => q.sp === o.sp) === i), ...SPECIES_IDS.filter((sp) => !seen.has(sp)).map((sp) => ({ sp, seed: 1, stage: 2, outfit: null, own: false }))];
}

export default {
  id: 'jigsaw',
  turns: false,
  clean,
  /**
   * His level is the shared rule's (`skill`: the table picks the rung, T.rung, and moves it from his signals). The game
   * keeps a log of its own signals for the owner's calibration (the last LOG games) and counts the finished ones.
   */
  skill: {
    // (the screen's top, #189: the highest rung of the most pieces a side its board played at MIN_PIECE, from the last
    // layout; a phone on its side ends at 5 × 5, rung 10. Before the first game the whole ladder: a game the screen cuts
    // smaller plays and scores the rung of that size)
    get top() { return fits ?? TOP; },
    max: TOP, // (the ladder's own top: his level is never clamped by a screen, only the rung dealt is; skill.js pick, adapt)
    v: LADDER_V, OLD_TO_NEW, // (a record of the first ladder keeps its difficulty, #189)
    T: (r) => { const n = RUNGS[r].side ** 2; return n * (3 + 0.12 * n) * effort(r); }, // (expected active seconds: 4 → 14, 9 → 37, 16 → 79, 25 → 150, 36 → 264, 49 → 435, 64 → 683; ×effort: faint 1.15, none 1.3, empty 1.5)
    E: (r) => 1 + RUNGS[r].side ** 2 / 2 * (RUNGS[r].lines ? 1 : 1.5), // (drops on the frame away from their place, allowed; more in an empty frame, where a place is found by trying)
    // (the table's progress clock: no piece placed for 45 s of active time, even while he moves pieces about → the first
    // hint; on the grown-up rungs six of the rung's own seconds a piece, so a grown-up hunting for one piece of 49 or 64
    // is not helped in most games: at 45 s, about half at rung 12 and nearly all at 14; the review of step 6, A3)
    // (never shorter on a higher rung: rung 10's empty frame takes longer a piece than rung 11's outlines; any rung: a
    // number, whole, on the ladder; the review of the step 6 fixes, 6)
    stuck: (r) => { const k = Math.max(0, Math.min(TOP, Math.round(+r || 0))); let s = STUCK; for (let i = 0; i <= k; i++) s = Math.max(s, 6 * piece(i)); return s; },
    pause: (r) => piece(r), // (s a piece, as in T: the 20 s nudge always counts, #216)
    // played well (#214): at least half the pieces put in by him (a drag), not by a tap on the piece the friend walked over:
    // with taps alone (the walks every 25 s) a random tapper finishes too
    well: (sig, T) => { const g = T?.g, n = g?.pieces?.length || 1, v = ((g?.sig?.placed ?? 0) - (g?.sig?.tapIn ?? 0)) / n; return { v, ok: v >= 0.5 }; },
    sweep: 240, // (a long game: four minutes untouched before it is put away, not the table's 2½; play test 3: "only on really long")
  },
  endGame(m, r, o = {}) {
    delete m._played;
    const s = m._sig; delete m._sig;
    if (s) { m.log = [...(Array.isArray(m.log) ? m.log : []), { ...s, t: Math.round(s.t * 10) / 10, left: !!o.left, done: !o.left && r > 0 }].slice(-LOG); }
    if (!o.left && r > 0) m.done = (m.done | 0) + 1;
  },

  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), a = T.actor, E = cut(2, (() => { let i = 0; return () => [0.9, 0.5, 0.2, 0.5, 0.1, 0.5, 0.8, 0.5][i++ % 8]; })());
    g.save(); g.beginPath(); g.roundRect(22, 22, 148, 148, 14); g.clip();
    g.fillStyle = '#9fdcff'; g.fillRect(22, 22, 148, 100); g.fillStyle = '#7cc556'; g.fillRect(22, 112, 148, 60);
    if (a) g.drawImage(T.dinoPic(a.data.sp, a.data.seed, a.stage), 30, 30, 132, 132);
    g.strokeStyle = '#fff'; g.lineWidth = 4;
    for (const [r, cc] of [[0, 0], [0, 1], [1, 0]]) { g.beginPath(); trace(g, E, r, cc, 74, 22 + cc * 74, 22 + r * 74); g.stroke(); }
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.roundRect(22, 22, 148, 148, 14); g.stroke();
    // the fourth piece lifted out, knobs and all
    g.save(); g.translate(128, 132); g.rotate(0.22); g.fillStyle = '#7cc556'; g.strokeStyle = '#fff'; g.lineWidth = 5;
    g.beginPath(); trace(g, E, 1, 1, 56, 0, 0); g.fill(); g.stroke(); g.restore();
    return c;
  },

  start(T, rec) {
    const rung = Math.max(0, Math.min(TOP, T.rung ?? 0)), R = RUNGS[rung];
    const g = { rung, want: R.side, ghostK: R.ghost, snap: R.snap, lines: R.lines, knobs: R.knobs, side: 0, pieces: [], slots: [], drag: null, z: 10, done: false, lay: null, pic: null, rec: null, E: null,
      since: 0, next: 0, hint: 0, hintX: null, sig: null };
    g.frame = el('div', 'jframe');
    g.ghost = el('canvas', 'jghost'); g.frame.append(g.ghost);
    g.ref = el('canvas', 'jref'); // (the picture to copy beside an empty frame: laid out only where the rung has one)
    T.board.append(g.frame, g.ref);
    T.progress(0, g.want * g.want); // (the shared row of rings over the board: the table lays the board out below it)
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    const first = !g.side;
    const L = first ? choose(w, h, g.rung) : replan(w, h, g.side, g.floor, RUNGS[g.rung].ref); // (the pieces are cut once, at the first layout; later never smaller than then, nor under MIN_PIECE)
    const was = g.lay, moved = was && (was.p !== L.p || was.w !== w || was.h !== h);
    g.lay = L;
    if (first || moved) fits = choose(w, h, TOP).rung; // (this screen's top for the next games: skill.top)
    if (first) {
      const side = L.side, rec = T.rec;
      g.side = side; rec._played = side; g.floor = Math.min(MIN_PIECE, L.p);
      if (L.rung !== g.rung) { // (a small screen cut it smaller: the rung really played is the highest one of that size, and it is scored as that)
        const R = RUNGS[(g.rung = L.rung)]; g.ghostK = R.ghost; g.snap = R.snap; g.lines = R.lines; g.knobs = R.knobs;
        T.rung = g.rung; T.cut = true; // (scored as that rung, and a good game there never moves him down: skill.js adapt)
      }
      g.sig = rec._sig = { n: side * side, side, rung: g.rung, ghost: g.ghostK, t: 0, placed: 0, hints: 0, miss: 0, drops: 0 };
      // a new picture, not one of the last ten
      g.rec = recipe(pool(T), rec.pics ?? [], side, T.rnd);
      rec.pics = [...(rec.pics ?? []), g.rec.sig].slice(-RECENT);
      g.pic = draw(g.rec, T.game.icons);
      g.E = cut(side, T.rnd, g.knobs);
      for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) {
        const i = r * side + c, s = el('canvas', 'jslot'); s.dataset.i = i; T.board.append(s); g.slots.push(s);
        const x = { i, r, c, x: 0, y: 0, rot: 0, placed: false, sides: sidesOf(g.E, r, c), el: el('canvas', 'jpiece') };
        x.el.dataset.i = i; x.el.style.zIndex = String(++g.z);
        x.el.addEventListener('pointerdown', (e) => grab(T, x, e));
        T.board.append(x.el); g.pieces.push(x);
      }
    }
    if (first || moved) {
      Object.assign(g.frame.style, { left: `${L.fx}px`, top: `${L.fy}px`, width: `${L.F}px`, height: `${L.F}px` });
      // the faint picture in the frame, with the pieces' outlines
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1), q = g.ghost.getContext('2d');
      g.ghost.width = g.ghost.height = Math.round(L.F * dpr);
      q.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (g.ghostK > 0) q.drawImage(g.pic, 0, 0, L.F, L.F);
      // (his rung: a strong ghost picture, a faint one, or none (the outlines alone, as strong as a strong ghost's): the
      // half steps to the next size)
      const lines = g.lines || (RUNGS[g.rung].ref && !L.ref); g.outlines = lines; // (an empty frame whose picture to copy has no room on this board (a screen change mid-game): the outlines instead)
      g.ghost.style.opacity = String(g.ghostK || (lines ? 0.35 : 0));
      q.lineWidth = 1.5; q.strokeStyle = 'rgba(0,0,0,0.35)';
      if (lines) for (const x of g.pieces) { q.beginPath(); trace(q, g.E, x.r, x.c, L.p, x.c * L.p, x.r * L.p); q.stroke(); } // (the outlines; an empty frame has none)
      g.ref.hidden = !L.ref; // (the picture to copy, small beside an empty frame)
      if (L.ref) {
        g.ref.width = g.ref.height = Math.round(L.ref.s * dpr);
        Object.assign(g.ref.style, { left: `${L.ref.x}px`, top: `${L.ref.y}px`, width: `${L.ref.s}px`, height: `${L.ref.s}px` });
        const rq = g.ref.getContext('2d'); rq.setTransform(dpr, 0, 0, dpr, 0, 0); rq.drawImage(g.pic, 0, 0, L.ref.s, L.ref.s);
      }
      const k = KN * L.p;
      for (const x of g.pieces) {
        paint(x.el, g.E, x, L, g.pic, null, false, !x.placed);
        const s = g.slots[x.i], H = home(x, L);
        paint(s, g.E, x, L, null, '#fff3a0');
        Object.assign(s.style, { left: `${H.x - k}px`, top: `${H.y - k}px` });
      }
      scatter(T);
    }
    for (const x of g.pieces) { if (x.placed) Object.assign(x, home(x, L)); x.sliding = false; x.sl = null; x.el.style.transition = 'none'; put(x, L); } // (a slide is cut short: it lies where it was going)
    if (moved && g.drag) { // (a piece held while the screen changes (a turn, a phone's address bar): the drag's numbers were the old board's (#210))
      const D = g.drag, k = L.p / was.p;
      D.dx *= k; D.dy *= k; // (the finger on the same point of the piece)
      D.x0 = D.x.x; D.y0 = D.x.y; D.to = null; // (where the new board scattered it, not the old board's pixels: a lift within a fifth of a piece of it is a tap and puts it back there)
      D.re = { cx: D.cx, cy: D.cy }; // (where the finger was: a lift there is no drop he aimed, the frame came under it)
      follow(T); // (and it stays under the finger)
    }
    if (first && g.side !== g.want) T.progress(0, g.pieces.length); // (cut smaller: as many rings as pieces; the row's height is the same, so the board stays)
  },

  /**
   * The clocks: its own log's active time (a gap without a touch counts at most 15 s) and the time since the last piece
   * went in. The first hint is the table's (its progress clock, `skill.stuck`, or its 20 s idle nudge: `nudge`); the
   * second walks the piece over 25 s after it, and again every 25 s.
   */
  tick(T, dt) {
    const g = T.g; if (!g?.sig || g.done) return;
    if (T.idle < 15) g.sig.t += dt;
    g.clock = (g.clock ?? 0) + dt;
    if (g.drag) return; // (never while he drags)
    if (!T.game.coach?.learned('jigsaw')) showHow(T); // (the first games: the hand shows the drag)
    g.since += dt;
    if (g.hint < 1 || g.since < g.next) return;
    hint2(T);
    g.next = g.since + HINT2;
  },

  result: (T) => (T.g?.done || (T.g?.pieces?.length && T.g.pieces.every((x) => x.placed)) ? 1 : null), // (all in: done, also the ✕ in the 0.5 s before the party, which the table counts as finished)

  /** Stuck (the table's progress clock) or idle (its 20 s nudge): the first hint (the table wiggles the piece this returns and counts the hint). */
  nudge(T) {
    const g = T.g; if (g.drag || g.done) return null;
    const x = hint1(T); if (!x) return null;
    g.next = Math.max(g.next, g.since + HINT2); // (the second hint still waits for the progress clock, and 25 s after this one)
    return x.el;
  },

  /** The finished picture stays while he touches it (the table's `linger`: play test 3, "if I press, it should not go yet"). */
  linger: true,
  ladder: 1, // (the table's hint ladder gives only its first rung; the walk and the helped tap are this game's own: #192)

  /** Done: the picture glows, the star of the picture is named, the dinosaur at the table roars. */
  end(T) {
    const g = T.g, a = T.actor, star = g.rec?.cast[0]?.sp ?? a?.data.sp;
    T.game.coach?.hide('jigsaw');
    g.frame.classList.add('done');
    for (const x of g.pieces) { x.el.classList.add('done'); paint(x.el, g.E, x, g.lay, g.pic, null, true); } // (one picture again: no seams)
    T.after(0.4, () => { T.game.audio.sfx('chime'); if (star) T.game.speech.say(dinoText(star).say); });
    T.after(2.4, () => a?.play('roar', true));
    return 4; // (the picture shows about 6½ s, longer while he touches it)
  },

  stop(T) { if (T.g?.drag) release(T.g); T.game.coach?.hide('jigsaw'); },

  state: (T) => {
    const g = T.g, L = g.lay;
    return { rung: g.rung, ghost: g.ghostK, snap: g.snap, ghostOp: +(g.ghost.style.opacity || 0), lines: g.lines, outlines: !!g.outlines, knobs: g.knobs, ref: L?.ref ? [L.ref.x, L.ref.y, L.ref.s] : null, side: g.side, want: g.want, n: g.pieces.length, placed: g.pieces.map((x) => x.placed), p: L?.p ?? 0, done: g.done, drag: g.drag ? g.drag.x.i : null,
      pic: g.rec?.sig ?? null, cast: g.rec?.cast.map((c) => c.sp) ?? [], sides: g.pieces.map((x) => x.sides), hint: g.hint, hintPiece: g.hintX?.i ?? null, since: g.since, sig: g.sig,
      board: L ? [L.w, L.h] : null, frame: L ? [L.fx, L.fy, L.F] : null, cells: L?.free.length ?? 0, free: L?.free ?? [], cell: L?.c ?? 0, kn: KN,
      loose: L ? g.pieces.filter((x) => !x.placed).map((x) => ({ i: x.i, ...ext(x, L) })) : [] };
  },

  _choose: choose, // (for the tests: the layout a board of w × h gets for a rung, and the rung it plays)
  _fits: (v) => { if (v !== undefined) fits = v; return fits; }, // (for the tests: this screen's top rung, skill.top)

  css: `
.gtable .g-jigsaw .jframe { position: absolute; border-radius: 6px; background: #f3e2c4; box-shadow: 0 0 0 8px #e7c48f, 0 0 0 11px #fff6, 0 10px 22px #0005; pointer-events: none; }
.gtable .g-jigsaw .jghost { position: absolute; inset: 0; width: 100%; height: 100%; filter: grayscale(1) contrast(.85); } /* (grey: the coloured pieces stand out from it: play test 3; its strength is drawn in) */
.gtable .g-jigsaw .jref { position: absolute; border-radius: 4px; box-shadow: 0 0 0 4px #fff, 0 6px 14px #0005; pointer-events: none; } /* (the picture to copy beside an empty frame, #189) */
.gtable .g-jigsaw .jref[hidden] { display: none; }
.gtable .g-jigsaw .jslot { position: absolute; pointer-events: none; opacity: 0; transition: opacity .3s; }
.gtable .g-jigsaw .jslot.hint { z-index: 2; opacity: 1; animation: jhint 0.9s ease-in-out infinite alternate; }
@keyframes jhint { from { opacity: .35; filter: drop-shadow(0 0 4px #fff); } to { opacity: .95; filter: drop-shadow(0 0 16px #ffd53d) drop-shadow(0 0 5px #fff); } }
.gtable .g-jigsaw .jpiece { position: absolute; touch-action: none; cursor: grab; filter: drop-shadow(0 3px 3px #0006); }
.gtable .g-jigsaw .jpiece.drag { cursor: grabbing; filter: drop-shadow(0 12px 10px #0007); scale: 1.08; }
.gtable .g-jigsaw .jpiece.placed { filter: none; pointer-events: none; }
.gtable .g-jigsaw .jpiece.wiggle { animation: jwiggle .6s ease-in-out 2; }
@keyframes jwiggle { 25% { translate: 0 -6px; rotate: -8deg; } 75% { translate: 0 -6px; rotate: 8deg; } }
.gtable .g-jigsaw .jfoot { position: absolute; z-index: 3; pointer-events: none; opacity: .9; animation: jfoot 1.6s ease-out forwards; }
.gtable .g-jigsaw .jfoot svg { width: 100%; height: 100%; display: block; }
@keyframes jfoot { from { opacity: 0; scale: .6; } 15% { opacity: .9; scale: 1; } to { opacity: 0; } }
.gtable .g-jigsaw .jframe.done { box-shadow: 0 0 0 8px #ffd53d, 0 0 0 11px #fff, 0 0 40px 14px #ffe27a; animation: jdone 0.8s ease-in-out infinite alternate; }
@keyframes jdone { to { box-shadow: 0 0 0 10px #ffd53d, 0 0 0 14px #fff, 0 0 60px 26px #ffe27a; } }
.gtable .g-jigsaw .jpiece.done { animation: jshine 0.8s ease-in-out infinite alternate; }
@keyframes jshine { to { filter: brightness(1.2) saturate(1.1); } }
`,
};
