// Tic-tac-toe at the games table (#157, the games lab): him against the dinosaur on a 3 × 3 board, his mark (binoculars at
// first; a tap on his badge changes it: an apple, a heart, a star, a flower) against its own footprints (three toes; round
// for the round-footed species). The dinosaur goes easy and finds his level (src/dino/opponent.js: it takes a win, blocks
// his, likes the middle, each by its skill). His turn the free squares breathe (CSS); its turn its footprint comes onto
// the square it takes. Its feelings through the table's feel(): its move that leaves him a win, a gulp and nervous; it can
// win next, eager; he blocks its line, foiled; he misses his win, phew. The table does the rest: whose turn, the badges,
// the hint ladder, the end, the star, the menu. Its styles are the table's (css/style.css: .gcell, .gline). Moved here
// from scenes/table.js (#181): the same code, the same order of random draws.
import * as O from '../../dino/opponent.js';
import { el } from '../../ui/dom.js';

const MAX_TTT = 640; // px: a desktop does not get a blown-up phone

/** His tap on square i (from its pointerdown, through T.tap: a palm sets none, #193). */
function tapCell(T, i) {
  if (T.kind !== 'ttt' || T.palm()) return;
  if (T.busy || T.turn !== 0 || T.g.b[i] != null) { T.nope(T.g.cells[i]); return; }
  T.idle = 0;
  T.game.coach?.done('square'); // (his own mark: the first games' hand, #196)
  X.mark(T, i, 0);
}

/** A mark on square i (who: 0 his, 1 its); then the end, or the other's turn. */
function mark(T, i, who, friend = false) {
  const G = T.game, b = T.g.b;
  const hisWin = O.finishing(b, 0), itsWin = O.finishing(b, 1); // (before the move: whose line was open)
  b[i] = who;
  if (who === 0) T.placed(T.g.cells[i], friend); // (the square: a hint that showed it counts, #216; friend: the ladder's last rung set it)
  if (who === 0 && !friend && T.g.shownAt?.i === i && T.g.shownAt.move === T.moveNo) T.shown?.(); // (the square the first games' hand showed this turn: his level holds, #191)
  const c = T.g.cells[i];
  if (who === 0) c.append(T.myMarkPic()); else c.innerHTML = T.footSvg();
  c.classList.add('set', who === 0 ? 'me' : 'it');
  G.audio.sfx(who === 0 ? 'plop' : 'thump', { gain: 0.6 });
  if (who === 0) T.lookAt(c);
  if (O.tttOver(b)) { T.busy = true; T.feel('calm'); const L = O.lineOf(b); if (L) for (const j of L) T.g.cells[j].classList.add('line'); T.after(1.0, () => T.finish()); return; }
  if (who === 0) { // his move (the mood ends): he blocked its line → foiled; he missed his win → phew
    if (itsWin >= 0 && i === itsWin) T.feel('foiled', null, 0.3); else if (hisWin >= 0 && i !== hisWin) T.feel('phew', null, 0.3); else T.feel('calm'); // (else its thinking face follows)
  } else { // its move: he can win next move → nervous (a fork: both squares); it can → eager. Its own block: nothing
    const his = open(T, 0);
    if (his.length) T.feel('nervous', his.map((j) => T.g.cells[j])); else { const k = O.finishing(b, 1); if (k >= 0) T.feel('eager', T.g.cells[k]); }
  }
  T.turn = 1 - who;
  T.next();
}

/** Every square where `who` would finish a line now. */
function open(T, who) { const b = T.g.b; return b.map((x, i) => i).filter((i) => b[i] == null && O.LINES.some((L) => L.includes(i) && L.every((j) => j === i || b[j] === who))); }

/** Its turn: a square (opponent.js), its footprint on it. */
function dinoCell(T) {
  if (!T.root || T.kind !== 'ttt' || !T.actor) return;
  const i = O.tttMove(T.g.b, T.g.s, T.rnd);
  T.lookAt(T.g.cells[i]); // (its "hmm" is the thinking face's)
  T.point(T.g.cells[i], () => X.mark(T, i, 1));
}

/** The square a friend would show him: his win, else its block, else the middle, else any. */
function bestCell(T) {
  const b = T.g.b; let i = O.finishing(b, 0);
  if (i < 0) i = O.finishing(b, 1);
  if (i < 0 && b[4] == null) i = 4;
  if (i < 0) { const free = b.map((x, j) => (x == null ? j : -1)).filter((j) => j >= 0); i = free.length ? free[Math.floor(T.rnd() * free.length)] : -1; }
  return i >= 0 ? i : null;
}

const X = {
  id: 'ttt',
  turns: true,
  clean: (raw) => O.cleanTtt(raw),
  endGame: (m, r, o, T) => O.endGame(m, r, { ...o, played: T.g.s }),

  /** Its picture in the menu: the grid, two of his marks and two of its footprints. */
  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
    for (const v of [70, 122]) { g.beginPath(); g.moveTo(v, 22); g.lineTo(v, 170); g.stroke(); g.beginPath(); g.moveTo(22, v); g.lineTo(170, v); g.stroke(); }
    const ap = T.myMarkPic();
    g.drawImage(ap, 20, 20, 48, 48); g.drawImage(ap, 124, 124, 48, 48);
    const img = new Image();
    img.onload = () => { g.drawImage(img, 72, 72, 48, 48); g.drawImage(img, 124, 20, 48, 48); };
    img.src = T.footUrl();
    return c;
  },

  start(T, rec) {
    const s = O.playSkill(rec), g = { b: Array(9).fill(null), s };
    g.lines = [0, 1, 2, 3].map(() => { const l = el('div', 'gline'); T.board.append(l); return l; });
    g.cells = g.b.map((_, i) => {
      const c = el('div', 'gcell'); c.dataset.i = i;
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); T.tap(e, () => tapCell(T, i)); });
      T.board.append(c);
      return c;
    });
    return g;
  },

  layout(T, bw, bh) {
    const S = Math.min(bw, bh, MAX_TTT) * 0.98, c = S / 3, cx = (bw - S) / 2, cy = (bh - S) / 2;
    T.g.cells.forEach((e, i) => Object.assign(e.style, { left: `${cx + (i % 3) * c}px`, top: `${cy + Math.floor(i / 3) * c}px`, width: `${c}px`, height: `${c}px` }));
    // the grid's four lines, with round ends (the cells' borders ended in diamond points: screens review)
    (T.g.lines ?? []).forEach((ln, k) => {
      const v = k < 2, at = (k % 2) + 1, w = Math.max(6, S * 0.03);
      Object.assign(ln.style, v ? { left: `${cx + at * c - w / 2}px`, top: `${cy + S * 0.03}px`, width: `${w}px`, height: `${S * 0.94}px` }
        : { left: `${cx + S * 0.03}px`, top: `${cy + at * c - w / 2}px`, width: `${S * 0.94}px`, height: `${w}px` });
    });
  },

  dinoTurn: dinoCell,
  /** Its turn starting: the free squares it may glance at first (it weighs them up). */
  glance: (T) => T.g.cells.filter((_, i) => T.g.b[i] == null),

  /**
   * The first games (#196): on his turn the coach's hand shows his one move (tap a square), on a free square in the middle
   * of the board, until he has done it himself twice (coach skill 'square'; the friend's help does not count). The hand
   * goes when his turn does. (Then the hint ladder, which waits 20 s, as always.)
   */
  how(T) {
    const C = T.game.coach, k = 'square';
    if (!C) return;
    const mine = T.turn === 0 && !T.busy && T.root.dataset.phase !== 'end' && !T.lad?.on; // (the hint ladder on: its hints alone)
    if (!mine) { for (const x of [k, 'gTtt']) if (C.cur?.skill === x) C.hide(x); return; }
    const g = T.g;
    if (!C.learned(k)) {
      const ok = (c) => c?.isConnected && g.b[+c.dataset.i] == null;
      if (!ok(g.howEl)) { const list = T.g.cells.filter((_, i) => g.b[i] == null); g.howEl = list[Math.floor(list.length / 2)] ?? null; }
      if (g.howEl) C._want(k, { key: k, at: { el: g.howEl, dy: 0.4 }, gesture: 'tap', prio: 90 }); // (its finger well on it)
    }
    // his first two games in his park (#191, the owner's own plan): two of his in a row and the third free, after 4 s of his
    // turn a hand on the third (a key a turn: each turn's 4 s start again). Learned after two finished games (the table:
    // the plugin's `lesson`); never a hint for his level (#211): the table never hears of it
    if (!T.teach || C.learned('gTtt')) return;
    const i = O.finishing(g.b, 0);
    if (i >= 0) C._want('gTtt', { key: `gTtt:${T.moveNo}`, at: { el: g.cells[i], dy: 0.4 }, gesture: 'tap', prio: 90, when: () => !T.lad?.on && g.b[i] == null, onShow: () => { g.shownAt = { i, move: T.moveNo }; } }); // (shown: his mark there this turn holds his level, Table.shown)
  },
  lesson: 'gTtt',

  result: (T) => (O.tttOver(T.g.b) ? O.tttResult(T.g.b) : null),

  /** His badge was tapped: his marks already on the board take the new one (not a mix of marks: owner, 28 Dec 2026). */
  markChanged(T) { for (const c of T.g.cells) if (c.classList.contains('me')) { c.innerHTML = ''; c.append(T.myMarkPic()); } },

  /** The hint ladder (#192): the square that helps him (his win, its block, the middle), the same one all the way up. */
  nudge(T) {
    const L = T.lad, g = T.g;
    const ok = (c) => c?.isConnected && g.b[+c.dataset.i] == null;
    if (ok(L.el)) return L.el;
    const i = bestCell(T); return i == null ? null : T.g.cells[i];
  },

  /** The ladder's last rung: its footprint comes onto the square it showed (while it is free: its random pick could be another one) and his mark is set there. */
  help(T) {
    if (T.busy || T.turn !== 0 || !T.g) return false;
    const g = T.g, still = () => T.g === g && T.root && T.root.dataset.phase !== 'end';
    const e = T.lad.el, i = e && T.g.cells.includes(e) && g.b[+e.dataset.i] == null ? +e.dataset.i : bestCell(T); if (i == null) return false;
    T.busy = true; T.lookAt(T.g.cells[i]);
    T.point(T.g.cells[i], () => { if (!still()) return; T.busy = false; X.mark(T, i, 0, true); });
    return true;
  },

  state: (T) => ({ board: [...T.g.b] }),

  // (its move is called through this object, so a test can watch it: tools/sim/table-ttt.test.mjs)
  mark,
};

export default X;
