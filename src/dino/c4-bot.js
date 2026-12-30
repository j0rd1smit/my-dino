// The dinosaur across the table at connect four, on a ladder of rungs (#189; design: notes/games/pt3/levels.md §1.5 and
// §4.3). Pure: no DOM. src/scenes/games/connect4.js plays it (`think`, stepped from the frame loop); his rung is
// dino/ladder.js's.
// The board is connect4.js's: b[r * 7 + c], row 0 at the bottom; null, 0 (him) or 1 (the dinosaur).
//
// The never-rules at every rung: it takes its own win in one that runs straight up or along a row, and it stops his
// straight-up three (a tower). In the early game (up to EARLY counters on the board, where it is very obvious that he can
// win: owner, answer 3) it also stops every row of his. Later in a game the easy rungs may miss his row now and then,
// the hard rungs never. Its believable mistakes at the low rungs: it does not see diagonals (its own or his), now and then
// misses his row, drops a counter that lets him win right on top of it; at the floor it builds nothing of its own (tame)
// and does not spoil his lines (kind). From rung 8 it searches (negamax with alpha-beta, a few moves ahead, a little
// noise); the top rung thinks as deep as its time allows.
//
// The search runs in slices: `think` is a generator that does at most about `slice` ms of work per next() (the table
// steps it from the frame loop during the "hmm" before the drop, so the dinosaur's thinking never stutters). Rungs below
// the top search to a fixed depth, so a slow and a fast tablet play the same moves; the top rung deepens until a deadline.
import { COLS, ROWS, fresh, landing, open, lineOf, over, result } from './connect4.js';
export { COLS, ROWS, fresh, landing, open, lineOf, over, result };

/** The early game: up to this many counters on the board every row of his is stopped too (owner, answer 3). */
export const EARLY = 12;

const N = COLS * ROWS;
const at = (b, r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS ? b[r * COLS + c] : undefined);
const DIRS = [[0, 1, 'h'], [1, 0, 'v'], [1, 1, 'd'], [1, -1, 'd']];
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
export const count = (b) => { let n = 0; for (let i = 0; i < N; i++) if (b[i] != null) n++; return n; };

/** The plainest four the counter at (r, c) makes for its owner: 'v' straight up, 'h' along a row, 'd' a diagonal, or null. */
export function fourKind(b, r, c) {
  const w = b[r * COLS + c];
  let best = null;
  for (const [dr, dc, k] of DIRS) {
    let n = 1;
    for (let s = 1; s < 4 && at(b, r + dr * s, c + dc * s) === w; s++) n++;
    for (let s = 1; s < 4 && at(b, r - dr * s, c - dc * s) === w; s++) n++;
    if (n >= 4 && (best == null || 'vhd'.indexOf(k) < 'vhd'.indexOf(best))) best = k;
  }
  return best;
}
/** The columns where `who` wins now: [{ c, k }] (k the plainest kind of four that drop makes). */
export function wins(b, who) {
  const out = [];
  for (const c of open(b)) { const r = landing(b, c), i = r * COLS + c; b[i] = who; const k = fourKind(b, r, c); b[i] = null; if (k) out.push({ c, k }); }
  return out;
}

// ------------------------------------------------------------------ the search
// Every window of four, as cell indices; the windows through each cell; a centre bonus.
const WIN = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const w = [0, 1, 2, 3].map((s) => [r + dr * s, c + dc * s]);
  if (w.every(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS)) WIN.push(w.map(([y, x]) => y * COLS + x));
}
const W4 = Int8Array.from(WIN.flat()), NW = WIN.length;
const BYCELL = Array.from({ length: N }, (_, i) => Int16Array.from(WIN.map((w, k) => (w.includes(i) ? k : -1)).filter((k) => k >= 0)));
const CENTRE = Int8Array.from(Array.from({ length: N }, (_, i) => [3, 4, 5, 7, 5, 4, 3][i % COLS]));
const ORDER = [3, 2, 4, 1, 5, 0, 6];
/** Below this many plies left the search is one plain call (no slicing): about a millisecond here. */
const PLAIN = 4;

function four(B, i, who) {
  const L = BYCELL[i];
  for (let k = 0; k < L.length; k++) { const o = L[k] * 4; if (B[W4[o]] === who && B[W4[o + 1]] === who && B[W4[o + 2]] === who && B[W4[o + 3]] === who) return true; }
  return false;
}
/** A static value of the board for `who` (positive: good for who): open threes and twos, and the middle columns. */
function evaluate(B, who) {
  let v = 0;
  for (let k = 0; k < NW; k++) {
    let m = 0, o = 0; const q = k * 4;
    for (let s = 0; s < 4; s++) { const x = B[W4[q + s]]; if (x === who) m++; else if (x >= 0) o++; }
    if (m && o) continue;
    if (m === 3) v += 8; else if (m === 2) v += 2;
    if (o === 3) v -= 9; else if (o === 2) v -= 2;
  }
  for (let i = 0; i < N; i++) { const x = B[i]; if (x === who) v += CENTRE[i] * 0.3; else if (x >= 0) v -= CENTRE[i] * 0.3; }
  return v;
}
// Zobrist keys in two parts (21 + 32 bits, XORed: exact in a double), made once
let ZA = null, ZB = null;
function zob() {
  if (ZA) return;
  ZA = [new Int32Array(N), new Int32Array(N)]; ZB = [new Int32Array(N), new Int32Array(N)];
  let s = 12345; const r = () => { s = (s * 16807) % 2147483647; return s; };
  for (let w = 0; w < 2; w++) for (let i = 0; i < N; i++) { ZA[w][i] = r() & 0x1fffff; ZB[w][i] = r() ^ (r() << 16); }
}
const key = (S) => S.ha * 4294967296 + (S.hb >>> 0);
function state(b) {
  zob();
  const B = new Int8Array(N).fill(-1), H = new Int8Array(COLS);
  let ha = 0, hb = 0;
  for (let i = 0; i < N; i++) if (b[i] != null) { B[i] = b[i]; ha ^= ZA[b[i]][i]; hb ^= ZB[b[i]][i]; }
  for (let c = 0; c < COLS; c++) { let r = 0; while (r < ROWS && B[r * COLS + c] >= 0) r++; H[c] = r; }
  return { B, H, ha, hb, nodes: 0, tt: [], stop: false };
}
const put = (S, i, c, who) => { S.B[i] = who; S.H[c]++; S.ha ^= ZA[who][i]; S.hb ^= ZB[who][i]; };
const take = (S, i, c, who) => { S.B[i] = -1; S.H[c]--; S.ha ^= ZA[who][i]; S.hb ^= ZB[who][i]; };

/** Negamax with alpha-beta and a transposition table: the value for `who` to move, `depth` plies deep. */
function nega(S, who, depth, alpha, beta) {
  S.nodes++;
  const B = S.B, H = S.H;
  let any = false;
  for (let k = 0; k < 7; k++) { const c = ORDER[k], r = H[c]; if (r >= ROWS) continue; any = true; const i = r * COLS + c; B[i] = who; const w = four(B, i, who); B[i] = -1; if (w) return 1000 + depth; }
  if (!any) return 0;
  if (depth === 0) return evaluate(B, who);
  const T = (S.tt[who * 64 + depth] ??= new Map()), k0 = key(S), tt = T.get(k0);
  if (tt !== undefined) { if (tt.f === 0) return tt.v; if (tt.f === 1 && tt.v >= beta) return tt.v; if (tt.f === -1 && tt.v <= alpha) return tt.v; }
  const a0 = alpha;
  let best = -1e9;
  for (let k = 0; k < 7; k++) {
    const c = ORDER[k], r = H[c]; if (r >= ROWS) continue;
    const i = r * COLS + c; put(S, i, c, who);
    const v = -nega(S, 1 - who, depth - 1, -beta, -alpha);
    take(S, i, c, who);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  if (T.size < 200000) T.set(k0, { v: best, f: best <= a0 ? -1 : best >= beta ? 1 : 0 });
  return best;
}
/**
 * The same, as a generator: before each move it tries it looks at the clock and yields when its slice is spent (so at
 * most one plain search of PLAIN plies runs between two looks), and stops at a deadline when one is set.
 */
function* negaG(S, who, depth, alpha, beta) {
  S.nodes++;
  const B = S.B, H = S.H;
  let any = false;
  for (let k = 0; k < 7; k++) { const c = ORDER[k], r = H[c]; if (r >= ROWS) continue; any = true; const i = r * COLS + c; B[i] = who; const w = four(B, i, who); B[i] = -1; if (w) return 1000 + depth; }
  if (!any) return 0;
  const T = (S.tt[who * 64 + depth] ??= new Map()), k0 = key(S), tt = T.get(k0);
  if (tt !== undefined) { if (tt.f === 0) return tt.v; if (tt.f === 1 && tt.v >= beta) return tt.v; if (tt.f === -1 && tt.v <= alpha) return tt.v; }
  const a0 = alpha;
  let best = -1e9;
  for (let k = 0; k < 7; k++) {
    const c = ORDER[k], r = H[c]; if (r >= ROWS) continue;
    yield* pause(S);
    if (S.stop) return 0;
    const i = r * COLS + c; put(S, i, c, who);
    const v = depth - 1 <= PLAIN ? -nega(S, 1 - who, depth - 1, -beta, -alpha) : -(yield* negaG(S, 1 - who, depth - 1, -beta, -alpha));
    take(S, i, c, who);
    if (S.stop) return 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  if (T.size < 200000) T.set(k0, { v: best, f: best <= a0 ? -1 : best >= beta ? 1 : 0 });
  return best;
}
/** A look at the clock: yield when the slice is spent; past a deadline, stop. */
function* pause(S) {
  let now = S.now();
  if (now - S.t0 > S.slice) { yield; S.t0 = now = S.now(); }
  if (S.deadline && now > S.deadline) S.stop = true;
}
/** Every column's value for `who`, `depth` plies deep (a full window each: exact). → [{ c, v }] or null (stopped). */
function* root(S, who, depth) {
  const out = [];
  for (const c of ORDER) {
    const r = S.H[c]; if (r >= ROWS) continue;
    yield* pause(S);
    if (S.stop) return null;
    const i = r * COLS + c; put(S, i, c, who);
    const v = four(S.B, i, who) ? 2000 : depth - 1 <= PLAIN ? -nega(S, 1 - who, depth - 1, -1e9, 1e9) : -(yield* negaG(S, 1 - who, depth - 1, -1e9, 1e9));
    take(S, i, c, who);
    if (S.stop) return null;
    out.push({ c, v });
  }
  return out;
}
const run = (gen) => { let x = gen.next(); while (!x.done) x = gen.next(); return x.value; };
/**
 * The plain search (no slices): every column's value for `who` at `depth` plies → [{ c, v }] in the order searched
 * (the middle first). For the player models and the tests.
 */
export function values(b, who, depth) {
  const S = state(b); S.now = () => 0; S.t0 = 0; S.slice = Infinity;
  return run(root(S, who, depth));
}
/** The best columns of scored ones, with `noise` points of randomness added to each value. */
function best(scored, noise, rnd) {
  const s = scored.map((x) => ({ c: x.c, v: x.v + (noise ? (rnd() - 0.5) * noise : 0) }));
  const top = Math.max(...s.map((x) => x.v));
  return s.filter((x) => x.v >= top - 1e-9).map((x) => x.c);
}
/** A player model's search move (`who` plays; depth, noise). */
export const searchMove = (b, who, depth, noise, rnd) => pick(best(values(b, who, depth), noise, rnd), rnd);

// ------------------------------------------------------------------ the ladder
/**
 * win[k] / block[k]: the chance it sees its own / his four of kind k (v straight up, h along a row, d a diagonal; its own
 * v and h, his v, and his h in the early game are always seen: the never-rules); tame: the chance its move builds no new
 * three of its own; kind: the chance it does not spoil his lines; safe: the chance it does not drop where his win lands
 * right on top; mid: likes the middle; look: a one-move look ahead with a taste for its own lines; depth: searches that
 * many plies (after the win and block checks), noise: points of randomness on each column's value; deep, ms: the top
 * rung deepens one ply at a time up to `deep` while its `ms` last.
 */
export const C4_RUNGS = [
  { win: { d: 0.3 }, block: { h: 0, d: 0 }, tame: 1, kind: 1 }, // 0: the rules, no plan: builds nothing, spoils nothing
  { win: { d: 0.3 }, block: { h: 0.1, d: 0 }, tame: 0.8, kind: 0.8 }, // 1
  { win: { d: 0.4 }, block: { h: 0.2, d: 0 }, tame: 0.6, kind: 0.5, mid: 0.1 }, // 2
  { win: { d: 0.5 }, block: { h: 0.4, d: 0.1 }, tame: 0.3, kind: 0.2, mid: 0.25 }, // 3
  { win: { d: 0.7 }, block: { h: 0.6, d: 0.2 }, safe: 0.3, mid: 0.35 }, // 4: now and then a look one move ahead
  { win: { d: 0.9 }, block: { h: 0.8, d: 0.4 }, safe: 0.6, mid: 0.45 }, // 5
  { win: { d: 1 }, block: { h: 0.95, d: 0.7 }, safe: 0.85, mid: 0.6 }, // 6: every four of its own
  { win: { d: 1 }, block: { h: 1, d: 0.9 }, safe: 1, look: 0.5, mid: 0.6 }, // 7: never hands him one; half the time a look ahead
  { depth: 2, noise: 10 }, // 8: two moves ahead, often loosely (noise: not always the same game)
  { depth: 3, noise: 4 }, // 9
  { depth: 4, noise: 2 }, // 10
  { depth: 6, noise: 1 }, // 11
  { depth: 6, deep: 8, ms: 400, noise: 4 }, // 12: the top: 6 plies, 8 while 0.4 s last (here and on a slow tablet), a slip now and then
];
export const TOP = C4_RUNGS.length - 1;
const rungOf = (r) => C4_RUNGS[Math.max(0, Math.min(TOP, Math.round(+r) || 0))];
/** Does this rung search (its move comes from `think` over several frames)? */
export const searches = (rung) => !!rungOf(rung).depth;

/** How many windows `who` has three in (the fourth empty) after dropping in column c (−1: as it is). */
function threes(b, who, c) {
  let i = -1; if (c >= 0) { i = landing(b, c) * COLS + c; b[i] = who; }
  let n = 0; for (const W of WIN) { let m = 0, e = 0; for (const j of W) { if (b[j] === who) m++; else if (b[j] == null) e++; } if (m === 3 && e === 1) n++; }
  if (i >= 0) b[i] = null; return n;
}
/** How many windows `who` has two or more in and the other none, after `by` drops in column c (−1: as it is). */
function twos(b, who, c, by) {
  let i = -1; if (c >= 0) { i = landing(b, c) * COLS + c; b[i] = by; }
  let n = 0; for (const W of WIN) { let m = 0, o = 0; for (const j of W) { if (b[j] === who) m++; else if (b[j] != null) o++; } if (m >= 2 && !o) n++; }
  if (i >= 0) b[i] = null; return n;
}
/** Would `who` dropping in column c let `other` win right on top of it? */
function handsOver(b, c, who) {
  const r = landing(b, c); if (r + 1 >= ROWS) return false;
  b[r * COLS + c] = who; b[(r + 1) * COLS + c] = 1 - who;
  const bad = !!fourKind(b, r + 1, c);
  b[(r + 1) * COLS + c] = null; b[r * COLS + c] = null;
  return bad;
}

/** The never-rules and the seen fours: its win, else a block, else −1. (The search rungs see every four.) */
function rules(b, P, rnd) {
  const all = !!P.depth, early = count(b) <= EARLY;
  const w = wins(b, 1).filter((x) => all || x.k !== 'd' || rnd() < (P.win?.d ?? 1));
  if (w.length) return w[0].c;
  const his = wins(b, 0);
  const bl = his.filter((x) => all || x.k === 'v' || (early && x.k === 'h') || rnd() < (P.block?.[x.k] ?? 0));
  if (bl.length) return ['v', 'h', 'd'].map((k) => bl.find((x) => x.k === k)).find(Boolean).c;
  return -1;
}
/** A column at a rung below the search (rungs 0–7). */
function plainMove(b, P, rnd) {
  const cols = open(b), his = wins(b, 0);
  let pool = cols.filter((c) => !his.some((x) => x.c === c)); // (a block it did not see is not made by accident)
  if (!pool.length) pool = cols;
  if (P.safe && rnd() < P.safe) { const q = pool.filter((c) => !handsOver(b, c, 1)); if (q.length) pool = q; }
  // the easy levers: a column that builds no three of its own (tame), and one that does not spoil a line of his (kind)
  if (P.tame && rnd() < P.tame) { const base = threes(b, 1, -1), q = pool.filter((c) => threes(b, 1, c) <= base); if (q.length) pool = q; }
  if (P.kind && rnd() < P.kind) { const base = twos(b, 0, -1, 1), q = pool.filter((c) => twos(b, 0, c, 1) >= base); if (q.length) pool = q; }
  if (P.look && rnd() < P.look) { const s = values(b, 1, 1).filter((x) => pool.includes(x.c)); if (s.length) return pick(best(s, 8, rnd), rnd); }
  if (P.mid && rnd() < P.mid) { const c = ORDER.find((x) => pool.includes(x) && rnd() < 0.6) ?? ORDER.find((x) => pool.includes(x)); if (c != null) return c; }
  return pick(pool, rnd);
}

const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/**
 * Its column, thought out over several calls: a generator to step (one next() a frame) until it is done; its return
 * value is the column. Each next() does at most about `slice` ms of search. Rungs 0–7 are done at the first next().
 * opts: now (a clock in ms; a test gives a fake one), slice, ms (the top rung's budget, from the first next()), stats
 * (an object it fills: S, the search's state with its count of positions; depth, the last depth finished, and best,
 * its best column's value there: 900 or more is a sure win, so it looks no deeper).
 */
export function* think(b, rung, rnd, { now = clock, slice = 8, ms, stats } = {}) {
  const P = rungOf(rung);
  const must = rules(b, P, rnd);
  if (must >= 0) return must;
  if (!P.depth) return plainMove(b, P, rnd);
  const S = state(b);
  if (stats) stats.S = S;
  S.now = now; S.t0 = now(); S.slice = slice;
  const end = S.t0 + (ms ?? P.ms ?? 0);
  let res = null;
  for (let d = P.depth; d <= (P.deep ?? P.depth); d += 2) { // (two plies at a time: an odd depth plays oddly against an even one)
    S.deadline = d > P.depth ? end : 0; S.stop = false; // (the first depth always finishes; a deeper one only in time)
    if (d > P.depth && now() > end) break;
    const r = yield* root(S, 1, d);
    if (!r) break;
    res = r;
    if (stats) { stats.depth = d; stats.best = Math.max(...r.map((x) => x.v)); }
    if (Math.max(...r.map((x) => x.v)) >= 900) break; // (a sure win: deeper changes nothing)
  }
  return pick(best(res, P.noise ?? 0, rnd), rnd);
}
/** Its column in one call (the whole think at once: for the low rungs, the tests and the simulations). */
export const move = (b, rung, rnd, opts) => run(think(b, rung, rnd, { slice: Infinity, ...opts }));

/**
 * His move's quality (for the level finder): → { win: he had a win in one, took, threat: it had a win in one, blocked
 * (the only one; two cannot be stopped), bl: 1 a blunder, dec: 1 a decision (not the move that wins him the game: every
 * won game has one, so every win would look clean, the review of #189 step 4) }.
 */
export function blunders(b, col) {
  const w = wins(b, 0), k = wins(b, 1), win = w.length > 0, took = w.some((x) => x.c === col), threat = k.length > 0;
  const blocked = k.length === 1 && k[0].c === col;
  return { win, took, threat, blocked, bl: +((win && !took) || (!win && threat && !blocked)), dec: +(!took && (win || threat)) };
}
