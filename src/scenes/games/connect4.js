// Connect four at the games table (#177, the games lab; owner, 27–28 Dec 2026). Him against the dinosaur: his mark
// (binoculars at first; his badge changes it) against its footprints, on a board of 7 columns × 6 rows. The whole column
// is the button: a tap anywhere in it drops his counter (big targets, so 6 rows on a phone are fine). A full column
// wiggles. Four in a row lights up. The dinosaur goes easy and finds his level (src/dino/connect4.js; its record and
// steps are tic-tac-toe's, src/dino/opponent.js). The table does the rest: whose turn, the feelings, the star, the menu.
import * as C from '../../dino/connect4.js';
import * as O from '../../dino/opponent.js';

const el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const MAX_CELL = 96; // px: a desktop does not get a blown-up phone

function counter(T, who) {
  const d = el('div', `c4c ${who ? 'it' : 'me'}`);
  if (who) { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(T.footSvg().replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); d.append(img); }
  else d.append(T.myMarkPic());
  return d;
}

/** A counter falls into column c (who: 0 him, 1 it); then the next turn, or the end. */
function drop(T, c, who) {
  const g = T.g, r = C.landing(g.b, c);
  if (r < 0) return false;
  if (who === 0) { // his move ends its mood: he blocked its four → foiled; he missed his own → phew (play test 2: its feelings during the game)
    const his = C.winning(g.b, 0), its = C.winning(g.b, 1);
    if (its >= 0 && c === its && c !== his) T.feel?.('foiled', null, 0.3); else if (his >= 0 && c !== his) T.feel?.('phew', null, 0.3); else T.feel?.('calm');
  }
  g.b[r * C.COLS + c] = who;
  if (who === 0) T.placed?.(); // (his counter is down: his mark locks at once, not at pass(): review 1 F)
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
    if (L) for (const p of g.pieces) if (L.includes(+p.dataset.r * C.COLS + +p.dataset.c)) p.classList.add('win');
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

export default {
  id: 'connect4',
  turns: true,
  clean: (raw) => (raw && typeof raw === 'object' ? O.cleanTtt(raw) : { ...O.cleanTtt(raw), s: 0 }), // (it starts at its easiest: about even with a child tapping at random)
  endGame: (m, r, o) => O.endGame(m, r, o),

  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#2f6fd6'; g.strokeStyle = '#fff'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(18, 40, 156, 136, 16); g.fill(); g.stroke();
    const me = T.myMarkPic(), cols = ['me', 'it', 'me', 'it', 'me', 'it'];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const x = 42 + k * 36, y = 150 - r * 38;
      g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
    }
    g.drawImage(me, 28, 136, 28, 28); g.drawImage(me, 64, 136, 28, 28); g.drawImage(me, 64, 98, 28, 28);
    g.fillStyle = '#ffb347';
    for (const [x, y] of [[114, 150], [114, 112], [150, 150]]) { g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill(); }
    g.drawImage(me, 100, 8, 28, 28); // (one about to drop)
    void cols;
    return c;
  },

  start(T, rec) {
    const g = { b: C.fresh(), s: O.playSkill(rec), moves: 0, pieces: [], lay: null };
    g.frame = el('div', 'c4frame'); T.board.append(g.frame);
    g.holes = Array.from({ length: C.COLS * C.ROWS }, () => { const h = el('div', 'c4hole'); g.frame.append(h); return h; });
    g.cols = Array.from({ length: C.COLS }, (_, c) => {
      const b = el('div', 'c4col'); b.dataset.c = c;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        T.tap(e, () => { // (a palm drops none: table.js tap(), #193)
          if (T.turn !== 0 || T.busy || C.landing(g.b, c) < 0) { T.nope(b); return; }
          drop(T, c, 0);
        });
      });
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
    g.cols.forEach((e, c) => Object.assign(e.style, { left: `${x + c * cell}px`, top: '0px', width: `${cell}px`, height: `${h}px` }));
    for (const p of g.pieces) { p.style.transition = 'none'; place(T, p, false); }
  },

  dinoTurn(T) {
    const g = T.g, c = C.move(g.b, g.s, T.rnd);
    T.lookAt(g.cols[c]); // (it looks at the column it chooses, then drops)
    g.cols[c].classList.add('peek');
    T.after(0.6, () => { g.cols[c].classList.remove('peek'); drop(T, c, 1); });
  },

  result: (T) => (T.g && C.over(T.g.b) ? C.result(T.g.b) : null),

  /** His badge was tapped: every counter of his on the board takes the new mark (not a mix of marks: owner's play test). */
  markChanged(T) { for (const p of T.g.pieces) if (p.classList.contains('me')) { p.innerHTML = ''; p.append(T.myMarkPic()); } },

  nudge(T) { const free = T.g.cols.filter((_, c) => C.landing(T.g.b, c) >= 0); return free[Math.floor(T.rnd() * free.length)] ?? null; },

  state: (T) => ({ board: [...T.g.b], s: T.g.s, moves: T.g.moves, line: C.lineOf(T.g.b) }),

  css: `
.gtable .g-connect4 .c4frame { position: absolute; background: #2f6fd6; box-shadow: 0 0 0 5px #fff8, 0 8px 18px #0004; pointer-events: none; }
.gtable .g-connect4 .c4hole { position: absolute; border-radius: 50%; background: #e9f3ff; box-shadow: inset 0 3px 6px #0003; }
.gtable .g-connect4 .c4col { position: absolute; border-radius: 14px; touch-action: none; cursor: pointer; z-index: 2; }
.gtable .g-connect4 .c4col.peek { background: #ffffff22; }
.gtable[data-turn="0"] .g-connect4 .c4col:active { background: #ffffff26; }
.gtable .g-connect4 .c4col.wiggle { animation: gnope .45s ease-in-out; }
.gtable .g-connect4 .c4c { position: absolute; border-radius: 50%; z-index: 1; pointer-events: none; display: flex; align-items: center; justify-content: center; }
.gtable .g-connect4 .c4c.me { background: #fff7d6; box-shadow: 0 0 0 3px #fff; }
.gtable .g-connect4 .c4c.it { background: #fff0e0; box-shadow: 0 0 0 3px #fff; }
.gtable .g-connect4 .c4c > * { width: 78%; height: 78%; }
.gtable .g-connect4 .c4c.win { animation: c4win 0.7s ease-in-out infinite alternate; box-shadow: 0 0 0 5px #ffd53d, 0 0 20px 6px #ffe27a; }
@keyframes c4win { to { transform: scale(1.12); } }
`,
};
