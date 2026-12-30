// Connect four at the games table (#177, the games lab; owner, 27–28 Dec 2026). Him against the dinosaur: his mark
// (binoculars at first; his badge changes it) against its footprints, on a board of 7 columns × 6 rows. The whole column
// is the button (big targets, so 6 rows on a phone are fine): his finger down, a ghost of his counter hovers over the column
// under it (it follows the finger), and the counter drops where the finger lifts; a full column wiggles. His counters
// are yellow, its counters red (one strong colour a side, told apart by a red/green colour-blind child too: the picture
// inside stays); four in a row lights up with a bold line through it, the rest fades. On his turn the open columns
// breathe; the idle nudge wiggles the column that helps (C.hint). The dinosaur plays at his rung (src/dino/c4-bot.js: from
// rung 8 it searches, a slice of at most SLICE ms a frame, from the start of its turn through its "hmm": the frame never
// stutters) and finds his level (src/dino/ladder.js, #189: a loss after a loss steps a rung further down). The table does
// the rest: whose turn, the feelings, the star, the menu. (#201: review pt3 C1, C2.)
import * as C from '../../dino/connect4.js';
import * as CB from '../../dino/c4-bot.js';
import { LADDERS } from '../../dino/ladder.js';
import { el } from '../../ui/dom.js';

const C4 = C; // (the rules, where `C` is the coach)
const LAD = LADDERS.connect4;
const SLICE = 8; // ms of its search a frame at most (c4-bot.js think)

const MAX_CELL = 96; // px: a desktop does not get a blown-up phone
// one strong colour a side (review pt3 C1: two creams, told apart only by the picture inside): his yellow, its red, far
// apart in lightness (L* 86 against 45), so a red/green colour-blind child tells them apart too (simulated deuteranopia
// ΔE 64, protanopia 92; the board's blue is far from both)
const HIS = '#ffd21f', ITS = '#cc1f4a';

function counter(T, who) {
  const d = el('div', `c4c ${who ? 'it' : 'me'}`);
  if (who) { const img = new Image(); img.src = T.footUrl(); d.append(img); }
  else d.append(T.myMarkPic());
  return d;
}

/** A counter falls into column c (who: 0 him, 1 it); then the next turn, or the end. */
function drop(T, c, who, friend = false) {
  const g = T.g, r = C.landing(g.b, c);
  if (r < 0) return false;
  if (who === 0 && !friend) { const q = CB.blunders(g.b, c); g.his.bl += q.bl; g.his.dec += q.dec; } // (his blunders, for the ladder: his four or its block missed)
  if (who === 0) { // his move ends its mood: he blocked its four → foiled; he missed his own → phew (play test 2: its feelings during the game)
    const his = C.winning(g.b, 0), its = C.winning(g.b, 1);
    if (its >= 0 && c === its && c !== his) T.feel?.('foiled', null, 0.3); else if (his >= 0 && c !== his) T.feel?.('phew', null, 0.3); else T.feel?.('calm');
  }
  g.b[r * C.COLS + c] = who;
  g.lastWho = who; // (whose counter fell last: its turn's thinking starts only after his)
  if (who === 0 && !friend && g.shownAt?.c === c && g.shownAt.move === T.moveNo) T.shown?.(); // (the column the first games' hand showed this turn: his level holds, #191)
  if (who === 0) T.placed?.(g.cols[c], friend); // (his counter is down: his mark locks at once, not at pass(): review 1 F; the column: a hint that showed it, #216; friend: the ladder's last rung dropped it)
  g.moves++;
  const d = counter(T, who);
  d.dataset.r = r; d.dataset.c = c;
  T.board.append(d);
  g.pieces.push(d);
  place(T, d, true);
  T.game.audio.sfx('pop', { gain: 0.6 });
  T.after(0.45, () => T.game.audio.sfx('boop', { gain: 0.3 }));
  T.busy = true;
  T.after(0.55, () => {
    const L = C.lineOf(g.b);
    if (L) { for (const p of g.pieces) if (L.includes(+p.dataset.r * C.COLS + +p.dataset.c)) p.classList.add('win'); line(T, L); }
    if (C.over(g.b)) { T.after(L ? 0.6 : 0.2, () => T.finish()); return; }
    if (who === 1) { // its move: he can win next move → nervous, its eyes on the column(s); it can → eager. Its own block: nothing
      const his = C.winningAll(g.b, 0), its = C.winning(g.b, 1);
      if (his.length) T.feel?.('nervous', his.map((k) => g.cols[k])); else if (its >= 0) T.feel?.('eager', g.cols[its]);
    }
    T.busy = false;
    T.pass();
  });
  return true;
}

/** Four in a row: a bold line through their middles, and every other counter fades (review pt3 C1: seen at a glance). */
function line(T, L) {
  const g = T.g;
  g.line = el('div', 'c4line'); g.line.dataset.cells = L.join(',');
  T.board.classList.add('c4won');
  T.board.append(g.line);
  drawLine(T);
}

function drawLine(T) {
  const g = T.g, L = g.lay, e = g.line; if (!L || !e) return;
  const [a, b] = [0, 3].map((k) => { const i = +e.dataset.cells.split(',')[k], r = Math.floor(i / C.COLS), c = i % C.COLS; return [L.x + (c + 0.5) * L.cell, L.y + (C.ROWS - 1 - r + 0.5) * L.cell]; });
  const t = L.cell * 0.2, pad = L.cell * 0.32, len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 2 * pad;
  Object.assign(e.style, { left: `${a[0] - pad}px`, top: `${a[1] - t / 2}px`, width: `${len}px`, height: `${t}px`, transformOrigin: `${pad}px 50%`, transform: `rotate(${Math.atan2(b[1] - a[1], b[0] - a[0])}rad)` });
}

/**
 * His finger down on the board, his turn: a ghost of his counter hovers over the column under the finger (it follows
 * the finger across the columns) and the counter drops where the finger lifts (review pt3 C2). A full column there
 * wiggles; a lift cut off by the browser (pointercancel) drops nothing. Not his turn: the column wiggles at once.
 */
function press(T, c, e) {
  const g = T.g;
  e.preventDefault();
  // A palm (the table's filter: more fingers landing together) drops nothing, also the counter the hand's first finger
  // already holds, however long the hand rests (the review of #201: resting over 0.4 s, it dropped). A new finger of his
  // later on, while one rests: his newest tap decides (every tap answers; a resting finger made every other tap dead).
  // Its finger again, or a lost lift (an app switch): the same, the old hold goes.
  if (!T.touched()) { if (g.hold) unhold(g); return; }
  if (g.hold) unhold(g);
  if (T.turn !== 0 || T.busy) { T.nope(g.cols[c]); return; }
  g.hold = { id: e.pointerId, c, c0: c, at: performance.now(), t0: performance.now(), moved: false, ghost: counter(T, 0) };
  try { g.cols[c].setPointerCapture(e.pointerId); } catch { /* (a pointer the browser does not know: the window still hears it) */ }
  g.hold.ghost.classList.add('ghost');
  T.board.append(g.hold.ghost);
  hover(T, c);
  g.move = (ev) => { if (T.g !== g) { unhold(g); return; } if (ev.pointerId !== g.hold?.id) return; g.hold.at = performance.now(); g.hold.moved = true; hover(T, colAt(T, ev)); };
  g.up = (ev) => {
    if (T.g !== g) { unhold(g); return; }
    if (ev.pointerId !== g.hold?.id) return;
    const at = ev.type === 'pointercancel' ? -1 : g.hold.moved ? colAt(T, ev) : g.hold.c, t0 = g.hold.t0;
    unhold(g);
    if (at < 0 || T.turn !== 0 || T.busy || T.root?.dataset.phase === 'end' || (T.palmUntil ?? 0) > t0 || !T.touched()) return; // (a palm landed since it came down: nothing)
    if (C.landing(g.b, at) < 0) { T.nope(g.cols[at]); return; }
    drop(T, at, 0);
  };
  addEventListener('pointermove', g.move); addEventListener('pointerup', g.up); addEventListener('pointercancel', g.up);
}

/** The column under a finger (its page point; beside the board: the nearest column). */
function colAt(T, e) {
  const L = T.g.lay, B = T.board.getBoundingClientRect();
  if (!L) return T.g.hold?.c ?? 0;
  return Math.max(0, Math.min(C.COLS - 1, Math.floor((e.clientX - B.left - L.x) / L.cell)));
}

/** The ghost over column c, the column lit under the finger. */
function hover(T, c) {
  const g = T.g, h = g.hold; if (!h) return;
  h.c = c; h.ghost.dataset.c = c; h.ghost.dataset.r = C.ROWS; // (row ROWS: just above the board, where a counter starts its fall)
  for (const b of g.cols) b.classList.toggle('held', +b.dataset.c === c);
  place(T, h.ghost, false);
  const top = 4 - T.board.getBoundingClientRect().top; // (on screen: a phone has no room above the board, it hovers over its top row)
  if (parseFloat(h.ghost.style.top) < top) h.ghost.style.top = `${top}px`;
}

function unhold(g) {
  removeEventListener('pointermove', g.move); removeEventListener('pointerup', g.up); removeEventListener('pointercancel', g.up);
  g.hold?.ghost.remove(); g.hold = null;
  for (const b of g.cols ?? []) b.classList.remove('held');
}

/** A counter where it belongs on the board (falling from above the board when it is new). */
function place(T, d, fall) {
  const L = T.g.lay; if (!L) return;
  const r = +d.dataset.r, c = +d.dataset.c, x = L.x + c * L.cell, y = L.y + (C.ROWS - 1 - r) * L.cell;
  Object.assign(d.style, { left: `${x + L.cell * 0.08}px`, width: `${L.cell * 0.84}px`, height: `${L.cell * 0.84}px` });
  if (fall) {
    d.style.transition = 'none'; d.style.top = `${L.y - L.cell}px`; void d.offsetWidth;
    d.style.transition = `top ${0.18 + (C.ROWS - r) * 0.05}s cubic-bezier(.5,0,.9,.6)`;
  }
  d.style.top = `${y + L.cell * 0.08}px`;
}

/**
 * Its thinking for this turn: started once its turn has come (his counter down, or its first move), on a copy of the
 * board; null on his turn or while a counter of its own falls.
 */
function thinking(T) {
  const g = T.g;
  if (T.turn !== 1 || g.lastWho === 1 || C.over(g.b) || T.root?.dataset.phase === 'end') return null;
  if (g.think?.at !== g.moves) g.think = { at: g.moves, it: P.think(g.b.slice(), g.rung, T.rnd, { slice: SLICE }), col: null, go: false, acted: false };
  return g.think;
}

/** One slice of its thinking, once a frame; its column when done (an open one: a broken search drops in the middle-most open column). */
function stepThink(T, th) {
  if (th.frame === T.game.time) return; // (dinoTurn and the tick in one frame: one slice)
  th.frame = T.game.time;
  let x;
  try { x = th.it.next(); } catch (e) { console.warn('connect four: think', e); x = { done: true, value: -1 }; }
  if (!x.done) return;
  const open = C.open(T.g.b);
  th.col = open.includes(x.value) ? x.value : [3, 2, 4, 1, 5, 0, 6].find((c) => open.includes(c)) ?? -1;
}

/** Its column is chosen: it looks at it (lit), then drops. */
function act(T, th) {
  const g = T.g, c = th.col;
  if (th.acted || c < 0) return;
  th.acted = true;
  T.lookAt(g.cols[c]); // (it looks at the column it chooses, then drops)
  g.cols[c].classList.add('peek');
  T.after(0.6, () => { if (T.g !== g) return; g.cols[c].classList.remove('peek'); drop(T, c, 1); });
}

const P = {
  id: 'connect4',
  turns: true,
  clean: (raw) => LAD.clean(raw), // (it starts at its easiest: rung 0)
  /** Its looks give its squares away (nervous, eager) on the lower rungs only (ladder.js TELL). */
  tells: (rung) => LAD.tells(rung),
  /** His level (ladder.js): the rung it played at, his blunders (a clean win climbs a rung more). */
  endGame: (m, r, o, T) => LAD.end(m, { r, left: o.left, hold: o.hold, ...T.g?.his }, T.g?.rung ?? LAD.rung(m), Date.now()),

  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#2f6fd6'; g.strokeStyle = '#fff'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(18, 40, 156, 136, 16); g.fill(); g.stroke();
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const x = 42 + k * 36, y = 150 - r * 38;
      g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
    }
    const me = T.myMarkPic(), disc = (x, y, fill, inner) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = inner; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); };
    for (const [x, y] of [[42, 150], [78, 150], [78, 112], [114, 22]]) { disc(x, y, HIS, '#fff6cc'); g.drawImage(me, x - 9, y - 9, 18, 18); } // (his, and one about to drop)
    for (const [x, y] of [[114, 150], [114, 112], [150, 150]]) disc(x, y, ITS, '#ffe0e8');
    return c;
  },

  start(T, rec) {
    const g = { b: C.fresh(), rung: LAD.rung(rec), his: { bl: 0, dec: 0 }, think: null, moves: 0, pieces: [], lay: null, hold: null, line: null, breathe: null };
    g.frame = el('div', 'c4frame'); T.board.append(g.frame);
    g.holes = Array.from({ length: C.COLS * C.ROWS }, () => { const h = el('div', 'c4hole'); g.frame.append(h); return h; });
    g.cols = Array.from({ length: C.COLS }, (_, c) => {
      const b = el('div', 'c4col'); b.dataset.c = c;
      b.addEventListener('pointerdown', (e) => press(T, c, e));
      b.addEventListener('animationend', (e) => { if (e.animationName === 'c4nope') b.classList.remove('wiggle'); }); // (its light goes with the wiggle: it stayed lit, over the breathing, the review of #201) // (his counter drops when the finger lifts, a ghost over the column meanwhile, #201; a palm drops none: press checks touched() at both ends, #193)
      T.board.append(b);
      return b;
    });
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    const cell = Math.min(w / C.COLS, h / (C.ROWS + 0.6), MAX_CELL), W = cell * C.COLS, H = cell * C.ROWS;
    const x = (w - W) / 2, y = (h - H) / 2 + cell * 0.3;
    g.lay = { x, y, cell };
    Object.assign(g.frame.style, { left: `${x - cell * 0.12}px`, top: `${y - cell * 0.12}px`, width: `${W + cell * 0.24}px`, height: `${H + cell * 0.24}px`, borderRadius: `${cell * 0.25}px` });
    g.holes.forEach((e, i) => { const r = Math.floor(i / C.COLS), c = i % C.COLS; Object.assign(e.style, { left: `${cell * 0.12 + c * cell + cell * 0.1}px`, top: `${cell * 0.12 + r * cell + cell * 0.1}px`, width: `${cell * 0.8}px`, height: `${cell * 0.8}px` }); });
    g.cols.forEach((e, c) => { Object.assign(e.style, { left: `${x + c * cell}px`, top: '0px', width: `${cell}px`, height: `${h}px` }); e.style.setProperty('--t', `${y - cell * 0.12}px`); e.style.setProperty('--h', `${H + cell * 0.24}px`); });
    for (const p of g.pieces) { p.style.transition = 'none'; place(T, p, false); }
    if (g.hold) place(T, g.hold.ghost, false);
    drawLine(T);
  },

  /** Its move is due (after its "hmm"): the column it thought of since its turn began, or as soon as it has one. */
  dinoTurn(T) {
    const g = T.g, th = thinking(T); if (!th) return;
    th.go = true;
    if (th.col == null) stepThink(T, th);
    if (th.col != null) act(T, th);
  },

  /**
   * Every frame. Its turn: its thinking (one slice a frame, from the start of its turn; at the top rung, thinking past its
   * "hmm", the thinking face again, silent). His turn (not while a counter falls): the open columns breathe, as memory's
   * cards do (review pt3 C2).
   */
  tick(T) {
    const g = T.g; if (!g?.cols) return;
    const th = thinking(T);
    if (th && th.col == null) {
      stepThink(T, th);
      if (th.col != null && th.go) act(T, th);
      else if (th.col == null && th.go && T.actor && !T.actor.emote) { T.actor.hush = true; T.actor.play('think', true); }
    }
    const on = T.turn === 0 && !T.busy && !C.over(g.b), key = on ? C.open(g.b).join() : '';
    if (key === g.breathe) return;
    g.breathe = key;
    for (const b of g.cols) b.classList.toggle('breathe', on && C.landing(g.b, +b.dataset.c) >= 0);
  },

  result: (T) => (T.g && C.over(T.g.b) ? C.result(T.g.b) : null),

  /** His badge was tapped: every counter of his on the board takes the new mark (not a mix of marks: owner's play test). */
  markChanged(T) { for (const p of T.g.pieces) if (p.classList.contains('me')) { p.innerHTML = ''; p.append(T.myMarkPic()); } },

  /** His turn untouched for 20 s: the column that helps wiggles (his four, else blocking its four, else a safe middle one: C.hint). */
  nudge(T) { return T.g.cols[C.hint(T.g.b)] ?? null; },

  /** The hint ladder's last rung (#192): the friend's footprint comes onto that column and drops his counter there with him. */
  help(T) {
    const g = T.g; if (!g?.cols || T.turn !== 0 || T.busy || C.over(g.b)) return false;
    const c = C.hint(g.b); if (!(c >= 0) || C.landing(g.b, c) < 0) return false;
    if (g.hold) unhold(g); // (a finger resting on the board: its ghost goes, the friend drops)
    T.busy = true;
    T.lookAt(g.cols[c]);
    T.point(g.cols[c], () => { if (T.g !== g || T.turn !== 0 || C.over(g.b)) return; T.busy = false; drop(T, c, 0, true); });
    return true;
  },

  stop(T) { if (T.g?.hold) unhold(T.g); },

  // (its move is called through this object, so a test can script or time it: tools/sim/connect4-play.test.mjs)
  think: (b, rung, rnd, opts) => CB.think(b, rung, rnd, opts),

  /**
   * His first two games in his park (#191, notes/games/pt3/release.md 3): on his first turn a hand taps the middle column;
   * with three of his in a row and the fourth free, after 4 s of his turn a hand on that column (a key a turn). Learned
   * after two finished games (the table counts `lesson`); never a hint for his level (#211): the table never hears of it.
   */
  how(T) {
    const C = T.game.coach, k = 'gFour', g = T.g;
    if (!C || !g?.cols) return;
    if (T.turn !== 0 || T.busy || T.root.dataset.phase === 'end' || C4.over(g.b) || T.lad?.on) { if (C.cur?.skill === k) C.hide(k); return; } // (the hint ladder on: its hints alone)
    if (!T.teach || C.learned(k)) return;
    const mid = C4.COLS >> 1, win = C4.winning(g.b, 0), first = !g.b.some((v) => v === 0) && C4.landing(g.b, mid) >= 0;
    if (first) C._want(k, { key: 'gFour:first', at: { el: g.cols[mid], dy: 0.3 }, gesture: 'tap', prio: 90, when: () => !T.lad?.on && !g.hold });
    else if (win >= 0) C._want(k, { key: `gFour:${T.moveNo}`, at: { el: g.cols[win], dy: 0.3 }, gesture: 'tap', prio: 90, gaps: [4, 8, 12, 16, 24], when: () => !T.lad?.on && !g.hold, onShow: () => { g.shownAt = { c: win, move: T.moveNo }; } }); // (shown: his counter there this turn holds his level, Table.shown)
  },
  lesson: 'gFour',

  state: (T) => ({ board: [...T.g.b], rung: T.g.rung, his: { ...T.g.his }, thinking: !!T.g.think && T.g.think.col == null, moves: T.g.moves, line: C.lineOf(T.g.b), hold: T.g.hold ? T.g.hold.c : null, breathe: T.g.cols.filter((b) => b.classList.contains('breathe')).map((b) => +b.dataset.c) }),

  css: `
.gtable .g-connect4 .c4frame { position: absolute; background: #2f6fd6; box-shadow: 0 0 0 5px #fff8, 0 8px 18px #0004; pointer-events: none; }
.gtable .g-connect4 .c4hole { position: absolute; border-radius: 50%; background: #e9f3ff; box-shadow: inset 0 3px 6px #0003; }
.gtable .g-connect4 .c4col { position: absolute; touch-action: none; cursor: pointer; z-index: 2; }
/* (the column's light over the board: it breathes on his turn, shows under his finger, where the dinosaur looks, and in a wiggle) */
.gtable .g-connect4 .c4col::before { content: ''; position: absolute; left: 6%; right: 6%; top: var(--t, 0); height: var(--h, 100%); border-radius: 14px; background: #fff; opacity: 0; pointer-events: none; }
.gtable .g-connect4 .c4col.breathe::before { animation: c4breathe 2.2s ease-in-out infinite; }
@keyframes c4breathe { 50% { opacity: .17; } }
.gtable .g-connect4 .c4col.peek::before, .gtable .g-connect4 .c4col.held::before { animation: none; opacity: .22; }
.gtable .g-connect4 .c4col.wiggle { animation: c4nope .45s ease-in-out; }
.gtable .g-connect4 .c4col.wiggle::before { animation: none; opacity: .3; }
@keyframes c4nope { 20% { transform: translateX(-7%); } 50% { transform: translateX(6%); } 80% { transform: translateX(-3%); } }
/* his counters yellow, its red (a ring of the colour round a light middle with the picture), told apart at a glance */
.gtable .g-connect4 .c4c { position: absolute; border-radius: 50%; z-index: 1; pointer-events: none; display: flex; align-items: center; justify-content: center; transition: opacity .3s; }
.gtable .g-connect4 .c4c.me { background: ${HIS}; box-shadow: inset 0 0 0 3px #0002, 0 0 0 2px #fff; }
.gtable .g-connect4 .c4c.it { background: ${ITS}; box-shadow: inset 0 0 0 3px #0003, 0 0 0 2px #fff; }
.gtable .g-connect4 .c4c > * { width: 64%; height: 64%; padding: 5%; box-sizing: border-box; border-radius: 50%; object-fit: contain; }
.gtable .g-connect4 .c4c.me > * { background: #fff6cc; }
.gtable .g-connect4 .c4c.it > * { background: #ffe0e8; }
.gtable .g-connect4 .c4c.ghost { z-index: 3; opacity: .6; animation: c4hover .9s ease-in-out infinite alternate; }
@keyframes c4hover { to { translate: 0 -10%; } }
.gtable .g-connect4 .c4c.win { animation: c4win 0.7s ease-in-out infinite alternate; box-shadow: 0 0 0 5px #fff, 0 0 20px 6px #ffe27a; }
@keyframes c4win { to { transform: scale(1.12); } }
.gtable .g-connect4.c4won .c4c:not(.win) { opacity: .4; }
.gtable .g-connect4 .c4line { position: absolute; z-index: 1; pointer-events: none; border-radius: 999px; background: #fff; box-shadow: 0 0 0 3px #1d3f8a, 0 0 18px 6px #ffe27a; animation: c4line .35s ease-out both; }
@keyframes c4line { from { clip-path: inset(0 100% 0 0 round 999px); } }
`,
};

export default P;
