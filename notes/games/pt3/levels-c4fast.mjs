// Connect four search, the fast version of c4.mjs's (typed arrays, no allocation in the tree, a small transposition
// table). Same board in and out: b[r * 7 + c], null | 0 | 1. search(b, who, { depth, ms, noise, rnd }) → { cols, v, depth, nodes }.
const COLS = 7, ROWS = 6, N = 42;
const WIN = []; // every window of four, as cell indices
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const w = [0, 1, 2, 3].map((s) => [r + dr * s, c + dc * s]);
  if (w.every(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS)) WIN.push(w.map(([y, x]) => y * COLS + x));
}
const W4 = Int8Array.from(WIN.flat()), NW = WIN.length;
const BYCELL = Array.from({ length: N }, (_, i) => Int16Array.from(WIN.map((w, k) => (w.includes(i) ? k : -1)).filter((k) => k >= 0)));
const CENTRE = Int8Array.from(Array.from({ length: N }, (_, i) => [3, 4, 5, 7, 5, 4, 3][i % COLS]));
const ORDER = [3, 2, 4, 1, 5, 0, 6];

function four(B, i, who) { // (does `who` at cell i make four: checks only the windows through i)
  const L = BYCELL[i];
  for (let k = 0; k < L.length; k++) { const o = L[k] * 4; if (B[W4[o]] === who && B[W4[o + 1]] === who && B[W4[o + 2]] === who && B[W4[o + 3]] === who) return true; }
  return false;
}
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
// Zobrist keys in two parts (21 + 32 bits, XORed: exact in a double)
let ZA = null, ZB = null;
function zob() { if (ZA) return; ZA = [new Int32Array(N), new Int32Array(N)]; ZB = [new Int32Array(N), new Int32Array(N)]; let s = 12345; const r = () => { s = (s * 16807) % 2147483647; return s; }; for (let w = 0; w < 2; w++) for (let i = 0; i < N; i++) { ZA[w][i] = r() & 0x1fffff; ZB[w][i] = r() ^ (r() << 16); } }
const key = (S) => S.ha * 4294967296 + (S.hb >>> 0);

function negamax(S, who, depth, alpha, beta) {
  S.nodes++;
  if ((S.nodes & 2047) === 0 && S.deadline && Date.now() > S.deadline) S.stop = true;
  if (S.stop) return 0;
  const B = S.B, H = S.H;
  let any = false;
  for (let k = 0; k < 7; k++) { const c = ORDER[k], r = H[c]; if (r >= ROWS) continue; any = true; const i = r * COLS + c; B[i] = who; const w = four(B, i, who); B[i] = -1; if (w) return 1000 + depth; }
  if (!any) return 0;
  if (depth === 0) return evaluate(B, who);
  const T = (S.tt[who * 64 + depth] ??= new Map()), k0 = key(S);
  const tt = T.get(k0);
  if (tt !== undefined && tt.d >= depth) { if (tt.f === 0) return tt.v; if (tt.f === 1 && tt.v >= beta) return tt.v; if (tt.f === -1 && tt.v <= alpha) return tt.v; }
  const a0 = alpha;
  let best = -1e9;
  for (let k = 0; k < 7; k++) {
    const c = ORDER[k], r = H[c]; if (r >= ROWS) continue;
    const i = r * COLS + c; B[i] = who; H[c]++; S.ha ^= ZA[who][i]; S.hb ^= ZB[who][i];
    const v = -negamax(S, 1 - who, depth - 1, -beta, -alpha);
    B[i] = -1; H[c]--; S.ha ^= ZA[who][i]; S.hb ^= ZB[who][i];
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  if (!S.stop && T.size < 200000) T.set(k0, { v: best, d: depth, f: best <= a0 ? -1 : best >= beta ? 1 : 0 });
  return best;
}

export function search(b, who, { depth = 4, ms = 0, noise = 0, rnd = Math.random, maxDepth = 42 } = {}) {
  zob();
  const B = new Int8Array(N).fill(-1), H = new Int8Array(COLS);
  let ha = 0, hb = 0;
  for (let i = 0; i < N; i++) if (b[i] != null) { B[i] = b[i]; ha ^= ZA[b[i]][i]; hb ^= ZB[b[i]][i]; }
  for (let c = 0; c < COLS; c++) { let r = 0; while (r < ROWS && B[r * COLS + c] >= 0) r++; H[c] = r; }
  const S = { B, H, ha, hb, nodes: 0, stop: false, deadline: ms ? Date.now() + ms : 0, tt: [] };
  let res = null;
  const empties = B.reduce((n, x) => n + (x < 0 ? 1 : 0), 0);
  for (let d = ms ? 1 : depth; d <= (ms ? Math.min(maxDepth, empties) : depth); d++) {
    const scored = [];
    for (const c of ORDER) {
      const r = H[c]; if (r >= ROWS) continue;
      const i = r * COLS + c; B[i] = who; H[c]++; S.ha ^= ZA[who][i]; S.hb ^= ZB[who][i];
      const v = four(B, i, who) ? 2000 : -negamax(S, 1 - who, d - 1, -1e9, 1e9);
      B[i] = -1; H[c]--; S.ha ^= ZA[who][i]; S.hb ^= ZB[who][i];
      scored.push({ c, v: v + (noise ? (rnd() - 0.5) * noise : 0) });
      if (S.stop) break;
    }
    if (S.stop && res) break;
    const best = Math.max(...scored.map((x) => x.v));
    res = { cols: scored.filter((x) => x.v >= best - 1e-9).map((x) => x.c), v: best, depth: d, nodes: S.nodes };
    if (Math.abs(best) >= 900 || S.stop) break;
  }
  return res;
}
