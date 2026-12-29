// Connect four (#177, the games lab): the rules and the dinosaur's moves, no drawing (not yet in tools/opponent-sim.mjs: measured by hand, notes/games/README.md).
// A board of 7 columns × 6 rows, b[r * 7 + c], row 0 at the bottom; null, 0 (him) or 1 (the dinosaur).
// It goes easy like tic-tac-toe (opponent.js: the same record and steps): at skill s it takes a win (0.05 + 0.85·s), blocks
// his four (0.85·s; softer than tic-tac-toe: a long board gives it more chances, and at 0.3 + 0.6·s a child tapping at
// random lost 70 % of games at its easiest, break review of 28 Dec 2026), and from s 0.4 up looks one move ahead (a move that lets him win right above it is left, with
// chance s); it likes the middle (s · 0.6); else a column at random.

export const COLS = 7, ROWS = 6;
export const fresh = () => Array(COLS * ROWS).fill(null);
/** The row a counter dropped in column c lands on, or -1 (the column is full). */
export const landing = (b, c) => { for (let r = 0; r < ROWS; r++) if (b[r * COLS + c] == null) return r; return -1; };
export const open = (b) => [...Array(COLS).keys()].filter((c) => landing(b, c) >= 0);

/** Four in a row through any square: the four indices, or null. */
export function lineOf(b) {
  const at = (r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS ? b[r * COLS + c] : undefined);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const w = at(r, c);
    if (w == null) continue;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      let k = 1;
      while (k < 4 && at(r + dr * k, c + dc * k) === w) k++;
      if (k === 4) return [0, 1, 2, 3].map((i) => (r + dr * i) * COLS + c + dc * i);
    }
  }
  return null;
}
export const over = (b) => !!lineOf(b) || b.every((x) => x != null);
/** +1 he won, -1 it won, 0 a draw (or not over). */
export const result = (b) => { const L = lineOf(b); return L ? (b[L[0]] === 0 ? 1 : -1) : 0; };

/** A column where `who` wins at once, or -1. */
export function winning(b, who) {
  for (const c of open(b)) { const r = landing(b, c); b[r * COLS + c] = who; const w = !!lineOf(b); b[r * COLS + c] = null; if (w) return c; }
  return -1;
}

/** Every column where `who` wins at once (two or more: a fork). */
export function winningAll(b, who) {
  return open(b).filter((c) => { const r = landing(b, c); b[r * COLS + c] = who; const w = !!lineOf(b); b[r * COLS + c] = null; return w; });
}

/** The dinosaur's column at skill s (0 … 1). */
export function move(b, s, rnd) {
  const cols = open(b);
  const w = winning(b, 1);
  if (w >= 0 && rnd() < 0.05 + 0.85 * s) return w;
  const bl = winning(b, 0);
  if (bl >= 0 && rnd() < 0.85 * s) return bl;
  let safe = cols;
  if (s >= 0.4 && rnd() < s) { // (one move ahead: not a column that puts his winning square right on top)
    safe = cols.filter((c) => { const r = landing(b, c); b[r * COLS + c] = 1; const bad = winning(b, 0) >= 0; b[r * COLS + c] = null; return !bad; });
    if (!safe.length) safe = cols;
  }
  if (rnd() < s * 0.6) { const mid = [3, 2, 4, 1, 5, 0, 6].find((c) => safe.includes(c)); if (mid != null) return mid; }
  return safe[Math.floor(rnd() * safe.length)];
}

/**
 * The column that helps him most now (the table's idle nudge wiggles it; review pt3 C2: it used to be one at random): his
 * own four, else blocking its four, else the middle-most column that does not let it win right on top; -1 when full.
 */
export function hint(b) {
  const w = winning(b, 0); if (w >= 0) return w;
  const bl = winning(b, 1); if (bl >= 0) return bl;
  const cols = open(b), safe = cols.filter((c) => { const r = landing(b, c); b[r * COLS + c] = 0; const bad = winning(b, 1) >= 0; b[r * COLS + c] = null; return !bad; });
  const pool = safe.length ? safe : cols;
  return [3, 2, 4, 1, 5, 0, 6].find((c) => pool.includes(c)) ?? -1;
}
