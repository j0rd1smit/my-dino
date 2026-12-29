// Connect four, a sketch of the proposed opponent ladder (notes/games/pt3/levels.md §1.3). Pure.
// Board as src/dino/connect4.js: b[r * 7 + c], row 0 at the bottom; null, 0 (him), 1 (the dinosaur).
// The never-rules at EVERY rung: it takes a win in one that is straight up or along a row, and it never fails to stop his
// three-on-top-of-each-other. Its believable mistakes at the low rungs: it does not see diagonals (its own or his), misses
// a row now and then, drops a counter that lets him win right on top of it. From the middle rungs it searches (negamax
// with alpha-beta, a few moves ahead), and at the top it thinks for up to a time budget (iterative deepening).
import { rng } from './levels-mem.mjs';
import { search as fastSearch } from './levels-c4fast.mjs';
export { rng };
export const COLS = 7, ROWS = 6;
export const fresh = () => Array(COLS * ROWS).fill(null);
export const landing = (b, c) => { for (let r = 0; r < ROWS; r++) if (b[r * COLS + c] == null) return r; return -1; };
export const open = (b) => [0, 1, 2, 3, 4, 5, 6].filter((c) => b[(ROWS - 1) * COLS + c] == null);
const at = (b, r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS ? b[r * COLS + c] : undefined);
const DIRS = [[0, 1, 'h'], [1, 0, 'v'], [1, 1, 'd'], [1, -1, 'd']];

/** Does the counter at (r, c) make four for its owner? Returns the direction kind ('h' | 'v' | 'd') or null. */
export function fourAt(b, r, c) {
  const w = b[r * COLS + c];
  for (const [dr, dc, k] of DIRS) {
    let n = 1;
    for (let s = 1; s < 4 && at(b, r + dr * s, c + dc * s) === w; s++) n++;
    for (let s = 1; s < 4 && at(b, r - dr * s, c - dc * s) === w; s++) n++;
    if (n >= 4) return k;
  }
  return null;
}
/** Columns where `who` wins now: [{ c, k }] (k the line's kind; a column may win two ways: the easiest kind is kept). */
export function wins(b, who) {
  const out = [];
  for (const c of open(b)) { const r = landing(b, c); b[r * COLS + c] = who; const k = kindAt(b, r, c); b[r * COLS + c] = null; if (k) out.push({ c, k }); }
  return out;
}
function kindAt(b, r, c) { // (the most visible kind among the fours this counter makes: v, then h, then d)
  const w = b[r * COLS + c]; let best = null;
  for (const [dr, dc, k] of DIRS) {
    let n = 1;
    for (let s = 1; s < 4 && at(b, r + dr * s, c + dc * s) === w; s++) n++;
    for (let s = 1; s < 4 && at(b, r - dr * s, c - dc * s) === w; s++) n++;
    if (n >= 4 && (best == null || 'vhd'.indexOf(k) < 'vhd'.indexOf(best))) best = k;
  }
  return best;
}
export function lineOf(b) {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (b[r * COLS + c] != null && fourAt(b, r, c)) return true;
  return false;
}
export const full = (b) => open(b).length === 0;

// ------------------------------------------------------------------ search
const WIN = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of DIRS) {
  const cells = [0, 1, 2, 3].map((s) => [r + dr * s, c + dc * s]);
  if (cells.every(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS)) WIN.push(cells.map(([y, x]) => y * COLS + x));
}
const CENTRE = [3, 4, 5, 7, 5, 4, 3];
/** A static value of the board for `who` (positive: good for who): open threes and twos, the centre. */
export function evaluate(b, who) {
  let v = 0;
  for (const W of WIN) {
    let m = 0, o = 0;
    for (const i of W) { const x = b[i]; if (x === who) m++; else if (x != null) o++; }
    if (m && o) continue;
    if (m === 3) v += 8; else if (m === 2) v += 2;
    if (o === 3) v -= 9; else if (o === 2) v -= 2;
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const x = b[r * COLS + c]; if (x === who) v += CENTRE[c] * 0.3; else if (x != null) v -= CENTRE[c] * 0.3; }
  return v;
}
const ORDER = [3, 2, 4, 1, 5, 0, 6];
/** Negamax with alpha-beta to `depth`; ctx counts nodes and stops at a budget (ctx.stop). Returns the value for `who`. */
function negamax(b, who, depth, alpha, beta, ctx) {
  ctx.nodes++;
  if ((ctx.nodes & 1023) === 0 && ctx.deadline && Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;
  const cols = ORDER.filter((c) => b[(ROWS - 1) * COLS + c] == null);
  if (!cols.length) return 0;
  for (const c of cols) { const r = landing(b, c); b[r * COLS + c] = who; const w = fourAt(b, r, c); b[r * COLS + c] = null; if (w) return 1000 + depth; }
  if (depth === 0) return evaluate(b, who);
  let best = -1e9;
  for (const c of cols) {
    const r = landing(b, c); b[r * COLS + c] = who;
    const v = -negamax(b, 1 - who, depth - 1, -beta, -alpha, ctx);
    b[r * COLS + c] = null;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
/** The best columns for `who` searched `depth` plies (or deepening until `ms` ran out). Returns { cols, v, depth, nodes }. */
export function search(b, who, { depth = 4, ms = 0, noise = 0, rnd = Math.random } = {}) {
  const ctx = { nodes: 0, stop: false, deadline: ms ? Date.now() + ms : 0 };
  let res = null;
  for (let d = ms ? 1 : depth; d <= (ms ? 42 : depth); d++) {
    const scored = [];
    for (const c of ORDER) {
      if (b[(ROWS - 1) * COLS + c] != null) continue;
      const r = landing(b, c); b[r * COLS + c] = who;
      const v = fourAt(b, r, c) ? 2000 : -negamax(b, 1 - who, d - 1, -1e9, 1e9, ctx);
      b[r * COLS + c] = null;
      scored.push({ c, v: v + (noise ? (rnd() - 0.5) * noise : 0) });
      if (ctx.stop) break;
    }
    if (ctx.stop && res) break; // (the deeper search ran out of time: keep the last whole one)
    const best = Math.max(...scored.map((x) => x.v));
    res = { cols: scored.filter((x) => x.v >= best - 1e-9).map((x) => x.c), v: best, depth: d, nodes: ctx.nodes };
    if (Math.abs(best) >= 900 || ctx.stop) break;
  }
  return res;
}

// ------------------------------------------------------------------ the ladder
/**
 * win[k] / block[k]: the chance it sees its own / his four of kind k (v straight up, h along a row, d a diagonal);
 * safe: chance it does not drop where his win lands right on top; mid: likes the middle; depth: searches that many plies
 * (after the win and block checks); ms: thinks up to that long (a phone: see the timing in c4sim.mjs); noise: points of
 * randomness added to each column's value (a real player's slips).
 */
export const C4_RUNGS = [
  { win: { v: 1, h: 1, d: 0.3 }, block: { v: 1, h: 0, d: 0 }, tame: 1, kind: 1 }, // the rules, no plan: builds nothing, spoils nothing
  { win: { v: 1, h: 1, d: 0.3 }, block: { v: 1, h: 0.1, d: 0 }, tame: 0.8, kind: 0.8 },
  { win: { v: 1, h: 1, d: 0.4 }, block: { v: 1, h: 0.2, d: 0 }, tame: 0.6, kind: 0.5, mid: 0.1 },
  { win: { v: 1, h: 1, d: 0.5 }, block: { v: 1, h: 0.4, d: 0.1 }, tame: 0.3, kind: 0.2, mid: 0.25 },
  { win: { v: 1, h: 1, d: 0.7 }, block: { v: 1, h: 0.6, d: 0.2 }, safe: 0.3, mid: 0.35 },
  { win: { v: 1, h: 1, d: 0.9 }, block: { v: 1, h: 0.8, d: 0.4 }, safe: 0.6, mid: 0.45 },
  { win: { v: 1, h: 1, d: 1 }, block: { v: 1, h: 0.95, d: 0.7 }, safe: 0.85, mid: 0.6 },
  { win: { v: 1, h: 1, d: 1 }, block: { v: 1, h: 1, d: 0.9 }, safe: 1, depth1: 1 }, // sees every four, never hands one over, likes its own lines
  { depth: 2, noise: 4 }, // looks two moves ahead (a little noise: not always the same game)
  { depth: 4, noise: 2 },
  { depth: 6, noise: 1 },
  { depth: 8 },
  { depth: 10 }, // (in the game: think up to a time budget, iterative deepening; a slow tablet reaches 8–10 plies in about 0.4 s)
];

const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
/** How many windows `who` has three in (the fourth empty), after dropping in column c (−1: as it is). */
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
/** Its column at rung P (also used for player models: the same knobs). */
export function move(b, P, rnd, who = 1) {
  const other = 1 - who, cols = open(b);
  if (P.random) return pick(cols, rnd);
  if (P.depth || P.ms) {
    const w = wins(b, who); if (w.length) return w[0].c; // (the search finds it anyway: quicker)
    const bl = wins(b, other); if (bl.length === 1 && !(P.blockAll === false)) return bl[0].c;
    const s = fastSearch(b, who, { depth: P.depth ?? 4, ms: P.ms ?? 0, noise: P.noise ?? 0, rnd });
    return pick(s.cols, rnd);
  }
  const w = wins(b, who).filter((x) => rnd() < (P.win?.[x.k] ?? 1));
  if (w.length) return w[0].c;
  const bl = wins(b, other).filter((x) => rnd() < (P.block?.[x.k] ?? 0));
  if (bl.length) return bl[0].c;
  let pool = cols;
  if (P.safe && rnd() < P.safe) {
    const q = cols.filter((c) => { const r = landing(b, c); if (r + 1 >= ROWS) return true; b[r * COLS + c] = who; b[(r + 1) * COLS + c] = other; const bad = !!fourAt(b, r + 1, c); b[(r + 1) * COLS + c] = null; b[r * COLS + c] = null; return !bad; });
    if (q.length) pool = q;
  }
  // the easy levers: a column that builds no three of its own (tame), and one that does not spoil a line of his (kind)
  if (P.tame && rnd() < P.tame) { const q = pool.filter((c) => threes(b, who, c) <= threes(b, who, -1)); if (q.length) pool = q; }
  if (P.kind && rnd() < P.kind) { const base = twos(b, other, -1, who), q = pool.filter((c) => twos(b, other, c, who) >= base); if (q.length) pool = q; }
  if (P.stack && rnd() < P.stack) { const q = pool.filter((c) => { const r = landing(b, c); return r > 0 && b[(r - 1) * COLS + c] === who; }); if (q.length) return pick(q, rnd); }
  if (P.depth1 && rnd() < P.depth1) { const s = fastSearch(b, who, { depth: 1, noise: 8, rnd }); const q = s.cols.filter((c) => pool.includes(c)); if (q.length) return pick(q, rnd); }
  if (P.mid && rnd() < P.mid) { const c = ORDER.find((x) => pool.includes(x) && rnd() < 0.6) ?? ORDER.find((x) => pool.includes(x)); if (c != null) return c; }
  return pick(pool, rnd);
}
