// The dinosaur across the table at tic-tac-toe, on a ladder of rungs (#189; design: notes/games/pt3/levels.md §1.4 and
// §4.2). Pure: no DOM. src/scenes/games/ttt.js plays it; his rung is dino/ladder.js's.
// Board b[9]: null, 0 (him) or 1 (the dinosaur).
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
const run = (it) => { for (;;) if (it.next().done) return; };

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
let work = 0; // (positions worked out and plies played out, all memos: the warm-up's slices count it; `worked()` for the tests)
export const worked = () => work;
const keyOf = (b, who) => { let k = who; for (let i = 0; i < 9; i++) k = k * 3 + (b[i] == null ? 0 : b[i] + 1); return k; };
export function value(b, who) {
  const L = lineOf(b), marks = 9 - free(b).length;
  if (L) return b[L[0]] === 1 ? 10 - marks : marks - 10;
  if (marks === 9) return 0;
  const k = keyOf(b, who);
  const got = memo.get(k);
  if (got !== undefined) return got;
  work++;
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
  work++;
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
const rungNo = (r) => Math.max(0, Math.min(TOP, Math.round(+r) || 0));
const rungOf = (r) => TTT_RUNGS[rungNo(r)];
/**
 * The empty board's answers, worked out once here (they cost the whole game: the review of #189 step 4): the squares the
 * rungs that look to the end choose among when it starts. 0: not the middle (the steering: it heads for a draw); 1 (the
 * looser steering) and 8 (perfect: every square draws): any; 9: the trap's, the middle. opponents.test.mjs checks them
 * against the search (`searched`). The other rungs look one move ahead: null.
 */
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const OPENING = [[0, 1, 2, 3, 5, 6, 7, 8], ALL, null, null, null, null, null, null, ALL, [4]];

/** Its square at rung `rung` (it is the dinosaur, 1). */
export function move(b, rung, rnd) {
  const P = rungOf(rung), first = b.every((x) => x == null) ? OPENING[rungNo(rung)] : null; // (the empty board: its answers kept)
  const w = wins(b, 1);
  if (w.length) return w[0].i; // (the never-rule: a win in one, any line)
  if (P.perfect) { const ok = first ?? perfect(b, 1); return P.trap && ok.length > 1 ? trapMove(b, ok, rnd) : pick(ok, rnd); }
  const steer = !!P.nodraw && rnd() < P.nodraw;
  const his = wins(b, 0);
  const ok = steer ? first ?? steered(b, free(b), P.tol) : free(b); // (on the easiest rungs: the squares that do not head for a draw)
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
function trapMove(b, ok, rnd) { return pick(trapBest(b, ok), rnd); }
/** The perfect squares a casual grown-up goes wrong after about as often as after the best of them. */
function trapBest(b, ok) {
  const k = keyOf(b, 1);
  if (!trapMemo.has(k)) run(trapG(b, ok));
  const lost = trapMemo.get(k), top = Math.max(...lost);
  return ok.filter((_, j) => lost[j] >= top - 2); // (about as good: one of them at random)
}
/** The trap's counts as a generator (`ready` runs it in slices; S: the slices' state, none for all at once). */
function* trapG(b, ok, S = null) {
  const k = keyOf(b, 1);
  const die = (() => { let a = k >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const lost = [];
  for (const i of ok) {
    let n = 0;
    for (let g = 0; g < 48; g++) {
      const c = b.slice(); c[i] = 1; let w = 0;
      while (!over(c)) { const j = w === 1 ? pick(perfect(c, 1), die) : modelMove(c, CASUAL, die, 0); c[j] = w; w = 1 - w; work++; }
      if (result(c) < 0) n++;
      if (S) yield* spent(S);
    }
    lost.push(n);
  }
  if (!trapMemo.has(k)) trapMemo.set(k, lost); // (the same counts either way: the die is the position's own)
}
/** The squares a rung chooses among on b by its search, the empty board's answers not used (for the tests: OPENING). */
export function searched(b, rung) {
  const P = rungOf(rung);
  if (P.perfect) { const ok = perfect(b, 1); return P.trap && ok.length > 1 ? trapBest(b, ok) : ok; }
  return P.nodraw ? steered(b, free(b), P.tol) : free(b);
}
/** The trap's counts for a position (for the tests): his lost games of 48 after each perfect square. */
export function trapCounts(b) { const ok = perfect(b, 1); trapMove(b, ok, () => 0); return { ok, lost: trapMemo.get(keyOf(b, 1)) }; }

// ------------------------------------------------------------------ warming up
// The rungs that look to the end of the game (the easiest two steer over every game left, 8 and 9 play perfectly, 9 plays
// games out for its trap) work it out once and remember it (the memos above), but the first time that is the whole game:
// 15–35 ms in one call on a laptop, several times that on a tablet, in one frame (review of #189 step 4). `ready` does
// that work ahead, in slices: the table steps it once a frame from the moment a game opens, and again after every move,
// for the dinosaur's next position (its turn: the board; his: every board his move can make). Its move is then looked up.
// A slice is about WORK positions (or plies played out): half a ms on a laptop, a few on a tablet (connect four's: 8 ms).
// The empty board's answers are kept (OPENING): when it starts, its first move needs none of this.
export const WORK = 200;
const SMALL = 5; // (a board with this many free squares or fewer is worked out in one go: at most a few hundred positions)
/** Yield when the slice is spent. */
function* spent(S) { if (work - S.w >= S.n) { yield; S.w = work; } }
/** Every position under b (who to move) into `memo` by fn, the deepest first, so each call is small. */
function* walk(b, who, memo, fn, S) {
  if (lineOf(b) || b.every((x) => x != null) || memo.has(keyOf(b, who))) return;
  const fr = free(b);
  if (fr.length > SMALL) for (const i of fr) { b[i] = who; yield* walk(b, 1 - who, memo, fn, S); b[i] = null; }
  fn(b, who);
  yield* spent(S);
}
/**
 * The work for the dinosaur's next move at `rung`, in slices: a generator; each next() does about `n` positions and
 * yields; done, `move` for that position is a lookup. who: whose turn it is on b (1 its, 0 his).
 */
export function* ready(b, rung, who = 1, n = WORK) {
  const P = rungOf(rung), B = b.slice(), S = { w: work, n };
  if (over(B) || (!P.perfect && !P.nodraw)) return; // (rungs 2–7 look one move ahead: nothing to work out)
  if (who === 1 && B.every((x) => x == null)) return; // (its first move on the empty board: OPENING)
  yield* walk(B, who, P.perfect ? memo : steerMemo, P.perfect ? value : outlook, S);
  if (!P.trap) return;
  const at = who === 1 ? [B] : free(B).map((i) => { const c = B.slice(); c[i] = 0; return c; });
  for (const p of at) {
    if (over(p) || wins(p, 1).length || trapMemo.has(keyOf(p, 1))) continue; // (its win in one: no trap)
    const ok = perfect(p, 1);
    if (ok.length > 1) yield* trapG(p, ok, S);
  }
}

/**
 * His move's quality (for the level finder): → { win: he had a win in one, took: and took it, threat: it had a win in
 * one, blocked: he stopped it (every one), bl: 1 a blunder (a win missed, or a needed block missed), dec: 1 a decision
 * (a win or a block was there; not the move that wins him the game: that one ends it, so every won game would have one
 * and every win would look clean, the review of #189 step 4) }.
 */
export function blunders(b, cell) {
  const w = wins(b, 0), k = wins(b, 1), win = w.length > 0, took = w.some((x) => x.i === cell), threat = k.length > 0;
  const blocked = threat && k.every((x) => x.i === cell);
  return { win, took, threat, blocked, bl: +((win && !took) || (!win && threat && !blocked)), dec: +(!took && (win || threat)) };
}
