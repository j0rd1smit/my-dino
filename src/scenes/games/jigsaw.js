// Jigsaw at the games table (#174, the games lab; owner, 28 Dec 2026). Played together (turns: false): a picture of the
// dinosaur at the table (its portrait, drawn big on grass and sky) cut into square pieces: 4, 9, 16, 25, then 36 (2 × 2 …
// 6 × 6: the owner's steps). The pieces lie scattered beside or below the frame, in which a faint picture of the whole
// shows where they go. He drags a piece (one finger: a second finger or a whole hand is ignored) and it snaps into its
// place when dropped near it (generous: within 40 % of a piece). Dropped elsewhere it just stays there. Done: the picture
// glows, the name is said, the dinosaur roars, the table's party. Never smaller pieces than MIN_PIECE px: a small board
// plays fewer (a phone in landscape: at most 5 × 5).
import { dinoText } from '../../engine/i18n.js';

const el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const MIN_SIDE = 2, MAX_SIDE = 6; // pieces per side: his level
const MIN_PIECE = 44; // px: a piece smaller than this is too small to drag on a phone (the board plays fewer pieces)
const SNAP = 0.4; // dropped within this many pieces of its place: it snaps in
const MAX_FRAME = 620; // px: a desktop
const PIC = 600; // px: the picture's canvas

/** A tidy record (kept in place). level: pieces per side; left: games left in the middle at this level. */
function clean(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  r.level = Number.isFinite(r.level) ? Math.max(MIN_SIDE, Math.min(MAX_SIDE, Math.round(r.level))) : MIN_SIDE;
  r.left = Number.isFinite(r.left) ? Math.max(0, r.left | 0) : 0;
  r.done = Number.isFinite(r.done) ? Math.max(0, r.done | 0) : 0;
  return r;
}

/** The picture: the dinosaur's portrait, big, on sky and grass (a canvas, PIC × PIC). */
function picture(T) {
  const c = document.createElement('canvas'); c.width = c.height = PIC;
  const g = c.getContext('2d'), a = T.actor;
  const sky = g.createLinearGradient(0, 0, 0, PIC * 0.7); sky.addColorStop(0, '#6ec6ff'); sky.addColorStop(1, '#d6f0ff');
  g.fillStyle = sky; g.fillRect(0, 0, PIC, PIC);
  g.fillStyle = '#ffe066'; g.beginPath(); g.arc(PIC * 0.84, PIC * 0.15, PIC * 0.08, 0, Math.PI * 2); g.fill(); // the sun
  g.fillStyle = '#ffffffdd'; // two clouds
  for (const [x, y, s] of [[0.18, 0.14, 1], [0.55, 0.24, 0.75]]) for (const [dx, dy, r] of [[0, 0, 0.06], [0.06, -0.02, 0.07], [0.12, 0, 0.055]]) { g.beginPath(); g.arc(PIC * (x + dx * s), PIC * (y + dy * s), PIC * r * s, 0, Math.PI * 2); g.fill(); }
  const grass = g.createLinearGradient(0, PIC * 0.6, 0, PIC); grass.addColorStop(0, '#8bd65a'); grass.addColorStop(1, '#4f9a3c');
  g.fillStyle = grass; g.beginPath(); g.moveTo(0, PIC * 0.66); g.quadraticCurveTo(PIC * 0.5, PIC * 0.56, PIC, PIC * 0.68); g.lineTo(PIC, PIC); g.lineTo(0, PIC); g.fill();
  g.fillStyle = '#ffffff'; // a few flowers
  for (const [x, y] of [[0.08, 0.9], [0.9, 0.86], [0.2, 0.75], [0.78, 0.95]]) { g.beginPath(); g.arc(PIC * x, PIC * y, PIC * 0.014, 0, Math.PI * 2); g.fill(); }
  if (a) { g.imageSmoothingQuality = 'high'; g.drawImage(T.dinoPic(a.data.sp, a.data.seed, a.stage), PIC * 0.06, PIC * 0.1, PIC * 0.88, PIC * 0.88); }
  return c;
}

/**
 * Where the frame and the pile go on a board of w × h: beside or below, whichever gives the bigger frame. The pile needs
 * about the frame's area again (all the pieces together are the frame), so the frame is the size that leaves that.
 */
function arrange(w, h) {
  const fit = (along, across) => { const k = 1.15, F = (-across + Math.sqrt(across * across + 4 * k * across * along)) / (2 * k); return Math.min(F, across * 0.94, along * 0.62, MAX_FRAME); }; // (across · (along − F) = k · F²)
  const side = { F: fit(w, h), row: true }, below = { F: fit(h, w), row: false };
  const L = side.F >= below.F ? side : below, F = L.F;
  if (L.row) { const gap = (w - F) * 0.06; return { F, fx: gap, fy: (h - F) / 2, pile: { x: F + gap * 2, y: 0, w: w - F - gap * 3, h }, row: true }; }
  const gap = (h - F) * 0.06;
  return { F, fx: (w - F) / 2, fy: gap, pile: { x: 0, y: F + gap * 2, w, h: h - F - gap * 3 }, row: false };
}

/** Pieces per side on a board of w × h: his level, unless the pieces would be smaller than MIN_PIECE. */
const fits = (w, h) => Math.max(MIN_SIDE, Math.min(MAX_SIDE, Math.floor(arrange(w, h).F / MIN_PIECE)));

/** The loose pieces, scattered over the pile (a shuffled grid, a little jitter; pieces may overlap on a small board). */
function scatter(T) {
  const g = T.g, L = g.lay, P = L.pile, p = L.p, loose = g.pieces.filter((x) => !x.placed);
  const n = Math.max(1, loose.length);
  let cols = 1, best = -1; // (the grid whose cells are biggest the short way: least overlap)
  for (let k = 1; k <= n; k++) { const m = Math.min(P.w / k, P.h / Math.ceil(n / k)); if (m > best + 0.5) { best = m; cols = k; } }
  const rows = Math.ceil(n / cols);
  const cw = P.w / cols, ch = P.h / rows, cells = Array.from({ length: cols * rows }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(T.rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  loose.forEach((x, k) => {
    const c = cells[k], cx = P.x + (c % cols + 0.5) * cw + (T.rnd() - 0.5) * Math.max(0, cw - p) * 0.6, cy = P.y + (Math.floor(c / cols) + 0.5) * ch + (T.rnd() - 0.5) * Math.max(0, ch - p) * 0.6;
    x.x = Math.max(P.x, Math.min(P.x + P.w - p, cx - p / 2)); x.y = Math.max(P.y, Math.min(P.y + P.h - p, cy - p / 2));
    x.rot = (T.rnd() - 0.5) * 14;
  });
}

function put(x, L) {
  Object.assign(x.el.style, { left: `${x.x}px`, top: `${x.y}px`, width: `${L.p}px`, height: `${L.p}px`, backgroundSize: `${L.F}px ${L.F}px`,
    backgroundPosition: `${-x.c * L.p}px ${-x.r * L.p}px`, transform: x.placed || x.el.classList.contains('drag') ? '' : `rotate(${x.rot}deg)` });
}

const home = (x, L) => ({ x: L.fx + x.c * L.p, y: L.fy + x.r * L.p });

/** A finger on a piece: drag it (one finger at a time; a second finger, a whole hand, is ignored). */
function grab(T, x, e) {
  const g = T.g;
  e.preventDefault();
  if (g.drag && g.drag.id === e.pointerId) release(g); // (its finger came down again: the last lift was lost)
  if (g.drag || x.placed || g.done) return; // (a second finger)
  if (!T.touched()) return;
  const B = T.board.getBoundingClientRect();
  g.drag = { x, id: e.pointerId, dx: e.clientX - B.left - x.x, dy: e.clientY - B.top - x.y };
  try { x.el.setPointerCapture(e.pointerId); } catch { /* (a pointer the browser does not know: the window still hears it) */ }
  x.el.classList.add('drag'); x.el.style.zIndex = String(++g.z);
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
  const g = T.g, d = g.drag, x = d.x, L = g.lay, B = T.board.getBoundingClientRect();
  T.idle = 0;
  x.x = Math.max(-L.p * 0.3, Math.min(B.width - L.p * 0.7, e.clientX - B.left - d.dx));
  x.y = Math.max(-L.p * 0.3, Math.min(B.height - L.p * 0.7, e.clientY - B.top - d.dy));
  put(x, L);
}

function release(g) {
  removeEventListener('pointermove', g.move); removeEventListener('pointerup', g.up); removeEventListener('pointercancel', g.up);
  g.drag = null;
}

/** The finger lets go: near its place it snaps in; anywhere else it just stays there. */
function drop(T, e) {
  const g = T.g, x = g.drag.x, L = g.lay;
  if (e.type !== 'pointercancel') move(T, e);
  release(g);
  x.el.classList.remove('drag');
  const H = home(x, L);
  if (Math.hypot(x.x - H.x, x.y - H.y) < SNAP * L.p) {
    x.placed = true; x.x = H.x; x.y = H.y;
    x.el.classList.add('placed'); x.el.style.zIndex = '1';
    x.el.style.transition = 'left .18s ease-out, top .18s ease-out, transform .18s';
    put(x, L);
    for (const s of g.slots) s.classList.remove('hint');
    T.game.audio.sfx('pop'); T.after(0.12, () => T.game.audio.sfx('note', { n: Math.min(5, g.pieces.filter((y) => y.placed).length % 6), gain: 0.6 }));
    T.busy = true; // (a moment: the table's idle hint can come again later)
    if (g.pieces.every((y) => y.placed)) { T.lookAtHim(); T.after(0.5, () => { g.done = true; T.finish(); }); return; }
    T.after(0.25, () => { T.busy = false; });
    T.actor?.play(g.pieces.filter((y) => y.placed).length % 2 ? 'ooh' : 'giggle', true);
  } else {
    put(x, L);
    T.game.audio.sfx('plop', { gain: 0.5 });
  }
}

export default {
  id: 'jigsaw',
  turns: false,
  clean,
  /** Finished: one step up (from the size he played); left in the middle twice at a size: one step down. */
  endGame(m, r, o = {}) {
    const played = m._played ?? m.level; delete m._played; // (the size the board played: a phone caps it)
    if (o.left) { m.left = (m.left | 0) + 1; if (m.left >= 2) { m.level = Math.max(MIN_SIDE, m.level - 1); m.left = 0; } return; }
    m.level = Math.min(MAX_SIDE, played + 1); m.left = 0; m.done = (m.done | 0) + 1;
  },

  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), a = T.actor;
    g.save(); g.beginPath(); g.roundRect(22, 22, 148, 148, 14); g.clip();
    g.fillStyle = '#9fdcff'; g.fillRect(22, 22, 148, 100); g.fillStyle = '#7cc556'; g.fillRect(22, 112, 148, 60);
    if (a) g.drawImage(T.dinoPic(a.data.sp, a.data.seed, a.stage), 30, 30, 132, 132);
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.roundRect(22, 22, 148, 148, 14); g.stroke();
    g.beginPath(); g.moveTo(96, 22); g.lineTo(96, 170); g.moveTo(22, 96); g.lineTo(170, 96); g.stroke();
    // one piece lifted out, at the corner
    g.save(); g.translate(150, 150); g.rotate(0.25); g.fillStyle = '#fff'; g.fillRect(-30, -30, 60, 60); g.fillStyle = '#7cc556'; g.fillRect(-26, -26, 52, 52); g.restore();
    return c;
  },

  start(T, rec) {
    const g = { want: rec.level, side: 0, pieces: [], slots: [], drag: null, z: 10, done: false, lay: null, pic: picture(T).toDataURL() };
    g.frame = el('div', 'jframe');
    const ghost = el('div', 'jghost'); ghost.style.backgroundImage = `url(${g.pic})`; g.frame.append(ghost);
    T.board.append(g.frame);
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    const A = arrange(w, h), side = g.side || Math.min(g.want, fits(w, h)); // (the pieces are cut once, at the first layout)
    const p = Math.floor(A.F / side), L = { ...A, F: p * side, fx: Math.round(A.fx), fy: Math.round(A.fy), p, w, h }; // (whole pixels: no seams between placed pieces)
    const first = !g.side, turned = g.lay && (g.lay.row !== L.row || Math.abs(g.lay.F - L.F) > 1);
    g.lay = L;
    if (first) {
      g.side = side; T.rec._played = side;
      for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) {
        const i = r * side + c, s = el('div', 'jslot'); s.dataset.i = i; T.board.append(s); g.slots.push(s);
        const x = { i, r, c, x: 0, y: 0, rot: 0, placed: false, el: el('div', 'jpiece') };
        x.el.dataset.i = i; x.el.style.backgroundImage = `url(${g.pic})`; x.el.style.zIndex = String(++g.z);
        x.el.addEventListener('pointerdown', (e) => grab(T, x, e));
        T.board.append(x.el); g.pieces.push(x);
      }
    }
    Object.assign(g.frame.style, { left: `${L.fx}px`, top: `${L.fy}px`, width: `${L.F}px`, height: `${L.F}px` });
    g.slots.forEach((s, i) => Object.assign(s.style, { left: `${L.fx + (i % side) * L.p}px`, top: `${L.fy + Math.floor(i / side) * L.p}px`, width: `${L.p}px`, height: `${L.p}px` }));
    if (first || turned) scatter(T);
    for (const x of g.pieces) { if (x.placed) Object.assign(x, home(x, L)); x.el.style.transition = 'none'; put(x, L); }
  },

  result: (T) => (T.g?.done ? 1 : null),

  /** Idle: the frame's spot for one loose piece glows, and that piece wiggles (the table wiggles what this returns). */
  nudge(T) {
    const g = T.g, x = g.pieces.find((y) => !y.placed); if (!x || g.drag) return null;
    for (const s of g.slots) s.classList.remove('hint');
    g.slots[x.i].classList.add('hint');
    return x.el;
  },

  /** Done: the picture glows, its name is said, the dinosaur roars. */
  end(T) {
    const g = T.g, a = T.actor;
    g.frame.classList.add('done');
    for (const x of g.pieces) x.el.classList.add('done');
    T.after(0.4, () => { T.game.audio.sfx('chime'); if (a) T.game.speech.say(dinoText(a.data.sp).say); });
    T.after(2.4, () => a?.play('roar', true));
    return 1.8;
  },

  stop(T) { if (T.g?.drag) release(T.g); },

  state: (T) => ({ side: T.g.side, want: T.g.want, n: T.g.pieces.length, placed: T.g.pieces.map((x) => x.placed), p: T.g.lay?.p ?? 0, done: T.g.done, drag: T.g.drag ? T.g.drag.x.i : null }),

  css: `
.gtable .g-jigsaw .jframe { position: absolute; border-radius: 6px; background: #f3e2c4; box-shadow: 0 0 0 8px #e7c48f, 0 0 0 11px #fff6, 0 10px 22px #0005; pointer-events: none; }
.gtable .g-jigsaw .jghost { position: absolute; inset: 0; background-size: 100% 100%; opacity: .3; filter: grayscale(.4); }
.gtable .g-jigsaw .jslot { position: absolute; box-shadow: inset 0 0 0 1px #0000001a; pointer-events: none; }
.gtable .g-jigsaw .jslot.hint { z-index: 2; animation: jhint 0.9s ease-in-out infinite alternate; }
@keyframes jhint { from { box-shadow: inset 0 0 0 3px #fff8; background: #fff2; } to { box-shadow: inset 0 0 0 6px #fff, 0 0 26px 8px #ffe27a; background: #fff6; } }
.gtable .g-jigsaw .jpiece { position: absolute; border-radius: 4px; touch-action: none; cursor: grab; box-shadow: 0 0 0 2px #fff, 0 4px 10px #0006; }
.gtable .g-jigsaw .jpiece.drag { cursor: grabbing; box-shadow: 0 0 0 3px #fff, 0 14px 24px #0007; scale: 1.08; }
.gtable .g-jigsaw .jpiece.placed { border-radius: 0; box-shadow: none; pointer-events: none; }
.gtable .g-jigsaw .jpiece.wiggle { animation: jwiggle .6s ease-in-out 2; }
@keyframes jwiggle { 25% { translate: 0 -6px; rotate: -8deg; } 75% { translate: 0 -6px; rotate: 8deg; } }
.gtable .g-jigsaw .jframe.done { box-shadow: 0 0 0 8px #ffd53d, 0 0 0 11px #fff, 0 0 40px 14px #ffe27a; animation: jdone 0.8s ease-in-out infinite alternate; }
@keyframes jdone { to { box-shadow: 0 0 0 10px #ffd53d, 0 0 0 14px #fff, 0 0 60px 26px #ffe27a; } }
.gtable .g-jigsaw .jpiece.done { animation: jshine 0.8s ease-in-out infinite alternate; }
@keyframes jshine { to { filter: brightness(1.2) saturate(1.1); } }
`,
};
