// Tic-tac-toe, a sketch of the proposed opponent ladder (notes/games/pt3/levels.md §1.2). Pure.
// Board b[9]: null, 0 (him), 1 (the dinosaur). The never-rule at EVERY rung: it takes a win in one (any line). Its
// believable mistakes: it does not see his line (diagonals most often), it plays a square that builds nothing, it misses
// a fork. From rung 7 it plays perfectly (minimax: it never loses); rung 8 picks, among perfect moves, the one most likely
// to trip a human up.
import { rng } from './levels-mem.mjs';
export { rng };

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const DIAG = (L) => L[1] === 4 && (L[0] === 0 || L[0] === 2);
const free = (b) => b.map((x, i) => (x == null ? i : -1)).filter((i) => i >= 0);
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/** Squares where `who` completes a line now, with whether that line is a diagonal. */
export function wins(b, who) {
  const out = [];
  for (const L of LINES) {
    const mine = L.filter((i) => b[i] === who).length, f = L.filter((i) => b[i] == null);
    if (mine === 2 && f.length === 1 && !out.some((o) => o.i === f[0] && (!o.diag || DIAG(L)))) out.push({ i: f[0], diag: DIAG(L) });
  }
  return out;
}
export const lineOf = (b) => LINES.find((L) => b[L[0]] != null && b[L[0]] === b[L[1]] && b[L[1]] === b[L[2]]) ?? null;
export const over = (b) => !!lineOf(b) || b.every((x) => x != null);
export const result = (b) => { const L = lineOf(b); return L ? (b[L[0]] === 0 ? 1 : -1) : 0; };

// minimax with a memo: the value for the dinosaur (1 win, 0 draw, -1 loss) with `who` to move
const memo = new Map();
export function value(b, who, depth = 0) {
  const L = lineOf(b);
  if (L) return b[L[0]] === 1 ? 10 - depth : depth - 10; // (a quicker win is better, a later loss less bad: it never dawdles over a win)
  if (b.every((x) => x != null)) return 0;
  const key = b.map((x) => (x == null ? '.' : x)).join('') + who;
  if (memo.has(key)) return memo.get(key) - 0; // (depth is implied by the number of marks: the memo is exact)
  let best = who === 1 ? -99 : 99;
  for (const i of free(b)) { b[i] = who; const v = value(b, 1 - who, depth + 1); b[i] = null; best = who === 1 ? Math.max(best, v) : Math.min(best, v); }
  memo.set(key, best);
  return best;
}
/** The perfect moves for `who`. */
export function perfect(b, who) {
  const marks = b.filter((x) => x != null).length;
  const vs = free(b).map((i) => { b[i] = who; const v = value(b, 1 - who, marks + 1); b[i] = null; return { i, v }; });
  const best = who === 1 ? Math.max(...vs.map((x) => x.v)) : Math.min(...vs.map((x) => x.v));
  return vs.filter((x) => x.v === best).map((x) => x.i);
}
/** A square that gives `who` two open lines at once (a fork), or -1. */
function forkFor(b, who) {
  for (const i of free(b)) { b[i] = who; const n = wins(b, who).length; b[i] = null; if (n >= 2) return i; }
  return -1;
}
/** Squares `who` may play that leave the other no fork next move (and no win). */
function noForkFor(b, who) {
  const other = 1 - who;
  return free(b).filter((i) => { b[i] = who; const ok = wins(b, who).length > 0 || forkFor(b, other) < 0; b[i] = null; return ok; });
}
/** A square on no line it could still finish (it builds nothing): a beginner's move. */
function tame(b, who) {
  const open = (i) => LINES.some((L) => L.includes(i) && L.every((j) => b[j] !== 1 - who) && L.some((j) => j !== i && b[j] === who));
  return free(b).filter((i) => !open(i));
}

/**
 * The rungs: win (chance it takes a win in one: always 1, the never-rule), block / blockD (chance it blocks his line,
 * a row or column / a diagonal), tame (chance its free move builds nothing), mid (chance it takes the middle when free),
 * fork (chance it makes a fork when it can), guard (chance it avoids letting him fork), perfect (minimax), trap.
 */
export const TTT_RUNGS = [
  { block: 0.15, blockD: 0.05, tame: 0.95, mid: 0 },
  { block: 0.3, blockD: 0.1, tame: 0.85, mid: 0 },
  { block: 0.45, blockD: 0.15, tame: 0.7, mid: 0 },
  { block: 0.6, blockD: 0.25, tame: 0.55, mid: 0.2 },
  { block: 0.75, blockD: 0.45, tame: 0.4, mid: 0.4 },
  { block: 0.9, blockD: 0.7, tame: 0.2, mid: 0.6 },
  { block: 1, blockD: 0.9, tame: 0, mid: 0.8, fork: 0.5 },
  { block: 1, blockD: 1, tame: 0, mid: 1, fork: 1, guard: 0.5 },
  { perfect: true },
  { perfect: true, trap: true },
];

/** Its square at rung P (or a player model with the same knobs: win/winD are then his chance to see his own win). */
export function move(b, P, rnd, who = 1) {
  const other = 1 - who;
  if (P.perfect) {
    const ok = perfect(b, who);
    if (P.trap && ok.length > 1) return trapMove(b, ok, who, rnd);
    return pick(ok, rnd);
  }
  if (P.noise && rnd() < P.noise) return pick(free(b), rnd);
  const w = wins(b, who).filter((x) => rnd() < (x.diag ? P.winD ?? P.win ?? 1 : P.win ?? 1));
  if (w.length) return w[0].i;
  const bl = wins(b, other).filter((x) => rnd() < (x.diag ? P.blockD ?? 0 : P.block ?? 0));
  if (bl.length) return bl[0].i;
  if (P.fork && rnd() < P.fork) { const f = forkFor(b, who); if (f >= 0) return f; }
  let pool = free(b);
  if (P.guard && rnd() < P.guard) { const q = noForkFor(b, who); if (q.length) pool = q; }
  if (b[4] == null && pool.includes(4) && rnd() < (P.mid ?? 0)) return 4;
  if (P.tame && rnd() < P.tame) { const q = tame(b, who).filter((i) => pool.includes(i) && !wins(b, who).some((x) => x.i === i)); if (q.length) return pick(q, rnd); }
  if (P.near && rnd() < P.near) { const q = pool.filter((i) => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1].some((j) => j >= 0 && j < 9 && b[j] === who)); if (q.length) return pick(q, rnd); }
  return pick(pool, rnd);
}

/** Among perfect moves, the one a casual grown-up most often goes wrong after (a few quick games played out from each). */
const CASUAL = { win: 1, winD: 1, block: 1, blockD: 0.97, mid: 0.7, fork: 0.6, guard: 0.5 };
function trapMove(b, ok, who, rnd) {
  let best = -1, out = ok[0];
  for (const i of ok) {
    let won = 0;
    for (let k = 0; k < 24; k++) {
      const c = [...b]; c[i] = who; let w = 1 - who;
      while (!over(c)) { const j = w === who ? pick(perfect(c, who), rnd) : move(c, CASUAL, rnd, w); c[j] = w; w = 1 - w; }
      if (result(c) === (who === 1 ? -1 : 1)) won++;
    }
    const s = won + rnd() * 0.5;
    if (s > best) { best = s; out = i; }
  }
  return out;
}
