// The dinosaur across the table at tic-tac-toe, on a ladder of rungs (#189; design: notes/games/pt3/levels.md §1.4 and
// §4.2). Pure: no DOM. Not wired into the table yet (src/scenes/games/ttt.js still plays opponent.js `tttMove`).
// Board b[9]: null, 0 (him) or 1 (the dinosaur), as in opponent.js.
//
// The never-rule at every rung: it takes a win in one. Its believable mistakes at the easy rungs: it does not see his line
// (a diagonal more often), plays a square that builds nothing of its own (tame), misses a fork. At the easiest rungs a
// game should not end in a draw (owner, answer 6 of levels.md §6): there it plays the squares whose outlook (worked out
// exactly, with him taking a win half the time) heads least for a draw, so it keeps a line open for him and rather than
// block him into a draw it leaves him the win (it still takes its own win in one). From rung 8 it plays perfectly
// (minimax, a quicker win preferred: it never loses), and the top rung picks, among its perfect moves, the one a casual
// grown-up most often goes wrong after (a few quick games played out from each: the trap). At the top a perfect player
// can only draw (owner: fine).

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const DIAG = (L) => L[1] === 4 && (L[0] === 0 || L[0] === 2);
export const free = (b) => { const o = []; for (let i = 0; i < 9; i++) if (b[i] == null) o.push(i); return o; };
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/** The squares where `who` completes a line now: [{ i, diag }] (a square on two lines counts once, as its plainer one). */
export function wins(b, who) {
  const out = [];
  for (const L of LINES) {
    let mine = 0, f = -1, nf = 0;
    for (const i of L) { if (b[i] === who) mine++; else if (b[i] == null) { f = i; nf++; } }
    if (mine !== 2 || nf !== 1) continue;
    const o = out.find((x) => x.i === f);
    if (!o) out.push({ i: f, diag: DIAG(L) }); else if (!DIAG(L)) o.diag = false;
  }
  return out;
}
export const lineOf = (b) => LINES.find((L) => b[L[0]] != null && b[L[0]] === b[L[1]] && b[L[1]] === b[L[2]]) ?? null;
export const over = (b) => !!lineOf(b) || b.every((x) => x != null);
/** 1 he won, −1 it won, 0 a draw (call when over). */
export const result = (b) => { const L = lineOf(b); return L ? (b[L[0]] === 0 ? 1 : -1) : 0; };

// ------------------------------------------------------------------ perfect play
// The value for the dinosaur with `who` to move: 10 − marks for its win (a quicker win is better), marks − 10 for his,
// 0 a draw. Memoised by the board (the number of marks is in the board, so the memo is exact).
const memo = new Map();
const keyOf = (b, who) => { let k = who; for (let i = 0; i < 9; i++) k = k * 3 + (b[i] == null ? 0 : b[i] + 1); return k; };
export function value(b, who) {
  const L = lineOf(b), marks = 9 - free(b).length;
  if (L) return b[L[0]] === 1 ? 10 - marks : marks - 10;
  if (marks === 9) return 0;
  const k = keyOf(b, who);
  const got = memo.get(k);
  if (got !== undefined) return got;
  let best = who === 1 ? -99 : 99;
  for (const i of free(b)) { b[i] = who; const v = value(b, 1 - who); b[i] = null; best = who === 1 ? Math.max(best, v) : Math.min(best, v); }
  memo.set(k, best);
  return best;
}
/** The perfect squares for `who` (the dinosaur 1 or him 0) and their value. */
export function perfect(b, who = 1) {
  let best = who === 1 ? -99 : 99, out = [];
  for (const i of free(b)) {
    b[i] = who; const v = value(b, 1 - who); b[i] = null;
    if (v === best) out.push(i); else if (who === 1 ? v > best : v < best) { best = v; out = [i]; }
  }
  return out;
}

// ------------------------------------------------------------------ the easy rungs' helpers
/** A square that gives `who` two lines to finish at once (a fork), or −1. */
function forkFor(b, who) {
  for (const i of free(b)) { b[i] = who; const n = wins(b, who).length; b[i] = null; if (n >= 2) return i; }
  return -1;
}
/** Squares `who` may play that leave the other no fork next move (or win at once). */
function noForkFor(b, who) {
  return free(b).filter((i) => { b[i] = who; const ok = wins(b, who).length > 0 || forkFor(b, 1 - who) < 0; b[i] = null; return ok; });
}
/** Squares on no line `who` could still finish with a mark of its own on it already (it builds nothing). */
function tame(b, who) {
  const open = (i) => LINES.some((L) => L.includes(i) && L.every((j) => b[j] !== 1 - who) && L.some((j) => j !== i && b[j] === who));
  return free(b).filter((i) => !open(i));
}
// The easiest rungs steer away from a draw. Each square's outlook if it plays there: the chance of a draw and of its own
// win, with him taking a win in one half the time (else any square, like a toddler) and itself steering on; memoised.
const steerMemo = new Map();
function outlook(b, who) {
  const L = lineOf(b);
  if (L) return b[L[0]] === 1 ? [0, 1] : [0, 0];
  const fr = free(b);
  if (!fr.length) return [1, 0];
  const k = keyOf(b, who), got = steerMemo.get(k);
  if (got) return got;
  let out;
  if (who === 1) {
    if (wins(b, 1).length) out = [0, 1];
    else { let best = null; for (const i of fr) { b[i] = 1; const o = outlook(b, 0); b[i] = null; if (!best || score(o) < score(best)) best = o; } out = best; }
  } else {
    let d = 0, w = 0;
    for (const i of fr) { b[i] = 0; const o = outlook(b, 1); b[i] = null; d += o[0]; w += o[1]; }
    d /= fr.length; w /= fr.length;
    if (wins(b, 0).length) { d /= 2; w /= 2; } // (half the time he sees his win: the game ends his way)
    out = [d, w];
  }
  steerMemo.set(k, out);
  return out;
}
/** How much it minds an outlook on the easiest rungs: a draw most, its own win a little (it would rather he won). */
const score = ([d, w]) => d + 0.25 * w;
/** The squares among `pool` whose outlook is (about) the best: the steering's choice, the levers then pick among them. */
function steered(b, pool, tol = 0.05) {
  const s = pool.map((i) => { b[i] = 1; const o = score(outlook(b, 0)); b[i] = null; return o; });
  const m = Math.min(...s);
  return pool.filter((_, k) => s[k] <= m + tol);
}

/**
 * The rungs. block / blockD: the chance it stops his line (a row or column / a diagonal); tame: the chance its free move
 * builds nothing; mid: takes the middle when free; fork: makes a fork when it can; guard: does not let him fork;
 * nodraw: the chance it steers away from a draw (it plays only squares whose outlook is within `tol` of the best, a draw
 * counting most and its own win a little: so it keeps a line open for him and does not block him into a draw);
 * perfect: minimax; trap: among perfect moves the one a casual player goes wrong after most.
 */
export const TTT_RUNGS = [
  { block: 0.15, blockD: 0.05, tame: 0.95, mid: 0, nodraw: 1, tol: 0.05 }, // 0: takes its wins, rarely blocks, steers away from a draw
  { block: 0.35, blockD: 0.1, tame: 0.8, mid: 0, nodraw: 1, tol: 0.25 }, // 1: blocks more, steers more loosely
  { block: 0.45, blockD: 0.15, tame: 0.7, mid: 0 }, // 2
  { block: 0.6, blockD: 0.25, tame: 0.55, mid: 0.2 }, // 3: likes the middle
  { block: 0.75, blockD: 0.45, tame: 0.4, mid: 0.4 }, // 4
  { block: 0.9, blockD: 0.7, tame: 0.2, mid: 0.6 }, // 5
  { block: 1, blockD: 0.9, tame: 0, mid: 0.8, fork: 0.5 }, // 6: always stops a row or column; half its forks
  { block: 1, blockD: 1, tame: 0, mid: 1, fork: 1, guard: 0.5 }, // 7: every block and fork; guards half the time
  { perfect: true }, // 8: perfect (a quicker win preferred)
  { perfect: true, trap: true }, // 9: perfect, and the trap
];
export const TOP = TTT_RUNGS.length - 1;
const rungOf = (r) => TTT_RUNGS[Math.max(0, Math.min(TOP, Math.round(+r) || 0))];

/** Its square at rung `rung` (it is the dinosaur, 1). */
export function move(b, rung, rnd) {
  const P = rungOf(rung);
  const w = wins(b, 1);
  if (w.length) return w[0].i; // (the never-rule: a win in one, any line)
  if (P.perfect) { const ok = perfect(b, 1); return P.trap && ok.length > 1 ? trapMove(b, ok, rnd) : pick(ok, rnd); }
  const steer = !!P.nodraw && rnd() < P.nodraw;
  const his = wins(b, 0);
  const ok = steer ? steered(b, free(b), P.tol) : free(b); // (on the easiest rungs: the squares that do not head for a draw)
  const bl = his.filter((x) => rnd() < (x.diag ? P.blockD : P.block) && ok.includes(x.i)); // (not a block into a draw)
  if (bl.length) return bl[0].i;
  let pool = ok.filter((i) => !his.some((x) => x.i === i)); // (a block it did not see is not made by accident)
  if (!pool.length) pool = ok;
  if (P.fork && rnd() < P.fork) { const f = forkFor(b, 1); if (f >= 0 && pool.includes(f)) return f; }
  if (P.guard && rnd() < P.guard) { const q = noForkFor(b, 1).filter((i) => pool.includes(i)); if (q.length) pool = q; }
  if (pool.includes(4) && rnd() < (P.mid ?? 0)) return 4;
  if (P.tame && rnd() < P.tame) { const q = tame(b, 1).filter((i) => pool.includes(i)); if (q.length) return pick(q, rnd); }
  return pick(pool, rnd);
}

/** A casual grown-up (the trap's model of him): sees every line, mostly takes the middle, often forks and guards. */
export const CASUAL = { win: 1, winD: 1, block: 1, blockD: 0.97, mid: 0.7, fork: 0.6, guard: 0.5 };
/** A player model's square (`who` plays; the same knobs as the rungs, win / winD his chance to see his own line). */
export function modelMove(b, P, rnd, who) {
  const other = 1 - who, fr = free(b);
  if (P.noise && rnd() < P.noise) return pick(fr, rnd);
  if (P.perfect) return pick(perfect(b, who), rnd);
  const w = wins(b, who).filter((x) => rnd() < (x.diag ? P.winD ?? P.win ?? 1 : P.win ?? 1));
  if (w.length) return w[0].i;
  const bl = wins(b, other).filter((x) => rnd() < (x.diag ? P.blockD ?? 0 : P.block ?? 0));
  if (bl.length) return bl[0].i;
  if (P.fork && rnd() < P.fork) { const f = forkFor(b, who); if (f >= 0) return f; }
  let pool = fr;
  if (P.guard && rnd() < P.guard) { const q = noForkFor(b, who); if (q.length) pool = q; }
  if (b[4] == null && pool.includes(4) && rnd() < (P.mid ?? 0)) return 4;
  if (P.near && rnd() < P.near) { const q = pool.filter((i) => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1].some((j) => j >= 0 && j < 9 && b[j] === who)); if (q.length) return pick(q, rnd); }
  return pick(pool, rnd);
}
/**
 * Among perfect moves, the one a casual grown-up most often goes wrong after: 48 quick games played out from each, with a
 * die of the position's own (so a position always gets the same counts; memoised: the table works it out once).
 */
const trapMemo = new Map();
function trapMove(b, ok, rnd) {
  const k = keyOf(b, 1);
  let lost = trapMemo.get(k);
  if (!lost) {
    const die = (() => { let a = k >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    lost = ok.map((i) => {
      let n = 0;
      for (let g = 0; g < 48; g++) {
        const c = b.slice(); c[i] = 1; let w = 0;
        while (!over(c)) { const j = w === 1 ? pick(perfect(c, 1), die) : modelMove(c, CASUAL, die, 0); c[j] = w; w = 1 - w; }
        if (result(c) < 0) n++;
      }
      return n;
    });
    trapMemo.set(k, lost);
  }
  const top = Math.max(...lost), best = ok.filter((_, j) => lost[j] >= top - 2); // (about as good: one of them at random)
  return pick(best, rnd);
}
/** The trap's counts for a position (for the tests): his lost games of 48 after each perfect square. */
export function trapCounts(b) { const ok = perfect(b, 1); trapMove(b, ok, () => 0); return { ok, lost: trapMemo.get(keyOf(b, 1)) }; }

/**
 * His move's quality (for the level finder): → { win: he had a win in one, took: and took it, threat: it had a win in
 * one, blocked: he stopped it (every one), bl: 1 a blunder (a win missed, or a needed block missed), dec: 1 a decision
 * (a win or a block was there) }.
 */
export function blunders(b, cell) {
  const w = wins(b, 0), k = wins(b, 1), win = w.length > 0, took = w.some((x) => x.i === cell), threat = k.length > 0;
  const blocked = threat && k.every((x) => x.i === cell);
  return { win, took, threat, blocked, bl: +((win && !took) || (!win && threat && !blocked)), dec: +(win || threat) };
}
