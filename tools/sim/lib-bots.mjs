// The opponents' ladders (#189: src/dino/memory-bot.js, ttt-bot.js, c4-bot.js) against simulated players: the player
// models of notes/games/pt3/levels-*sim.mjs (made-up, levels.md §1.6), a game runner per game, and the never-rules
// counted by the test's own reading of them (not the modules' `blunders`). Pure node, seeded. Used by
// tools/sim/opponents.test.mjs; run alone it prints the bands:
//   node tools/sim/lib-bots.mjs [memory|ttt|c4] [N]     his points % per rung and player (a draw half), N games a cell
import * as MB from '../../src/dino/memory-bot.js';
import * as TB from '../../src/dino/ttt-bot.js';
import * as CB from '../../src/dino/c4-bot.js';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
export const pts = (r) => (r > 0 ? 1 : r === 0 ? 0.5 : 0);

// ------------------------------------------------------------------ memory
// A player's memory (levels-mem.mjs): a card he sees goes in with chance pr, stays `span` turns for sure, then each further
// turn with chance `fade` (drawn once); an old card may slip to a neighbour; `track`: he turns a card nobody has turned
// when he knows nothing (a toddler taps any card); `first`: a remembered pair is played first.
export const MEM_KIDS = {
  'no memory': { pr: 0, span: 0, fade: 0, slip: 0, track: 0.2, first: 1 },
  'toddler (3)': { pr: 0.6, span: 1, fade: 0.45, slip: 0.4, track: 0.4, first: 0.8 },
  'older toddler (4)': { pr: 0.75, span: 2, fade: 0.55, slip: 0.3, track: 0.6, first: 0.9 },
  'child (6)': { pr: 0.9, span: 3, fade: 0.7, slip: 0.2, track: 0.85, first: 1 },
  adult: { pr: 0.97, span: 5, fade: 0.88, slip: 0.08, track: 1, first: 1 },
  'sharp adult': { pr: 0.99, span: 10, fade: 0.95, slip: 0.02, track: 1, first: 1 },
};
const kidMind = (n) => ({ until: Array(n).fill(-1), seen: Array(n).fill(-1) });
function kidLook(K, P, i, t, rnd) {
  K.seen[i] = t;
  if (rnd() >= P.pr) return;
  let life = P.span;
  while (life < 400 && rnd() < P.fade) life++;
  K.until[i] = Math.max(K.until[i], t + life);
}
function kidRecall(g, K, P, rnd) {
  const know = new Map(), t = g.turn, cols = g.cols;
  for (let i = 0; i < g.faces.length; i++) if (!g.gone[i] && K.until[i] >= t) know.set(i, g.faces[i]);
  if (P.slip) for (const [i, f] of [...know]) {
    if (t - K.seen[i] <= P.span || rnd() >= P.slip) continue;
    const r = Math.floor(i / cols), c = i % cols;
    const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].map(([y, x]) => (x >= 0 && x < cols ? y * cols + x : -1))
      .filter((j) => j >= 0 && j < g.faces.length && !g.gone[j] && !(know.has(j) && t - K.seen[j] <= P.span));
    if (nb.length) { know.delete(i); know.set(pick(nb, rnd), f); }
  }
  return know;
}
/** His two cards (seenAt: the turn each card was last face up, for everybody to see). */
function kidTurn(g, seenAt, K, P, rnd) {
  const know = kidRecall(g, K, P, rnd);
  const D = g.faces.map((_, i) => i).filter((i) => !g.gone[i]), unseen = D.filter((i) => seenAt[i] < 0);
  const by = {};
  for (const [i, f] of know) (by[f] ??= []).push(i);
  const pairs = Object.values(by).filter((x) => x.length === 2);
  let a;
  if (pairs.length && rnd() < P.first) a = pairs[0][0];
  else if (unseen.length && rnd() < P.track) a = pick(unseen, rnd);
  else a = pick(D, rnd);
  let b = -1;
  for (const [i, f] of know) if (i !== a && f === g.faces[a]) { b = i; break; }
  if (b < 0) {
    const rest = D.filter((i) => i !== a), un = rest.filter((i) => seenAt[i] < 0);
    let pool = un.length && rnd() < P.track ? un : rest.filter((i) => !(know.has(i) && know.get(i) !== g.faces[a]));
    if (!pool.length) pool = rest;
    b = pick(pool, rnd);
  }
  return [a, b];
}
const partner = (g, i) => g.faces.findIndex((f, j) => j !== i && f === g.faces[i] && !g.gone[j]);
/**
 * The never-rules, read from levels.md §1.1 by the test (not the module's own `blunders`), for the dinosaur's cards a, b
 * at a rung whose sure window is `sure`. Adds opportunities (…o) and misses to `T`; `bad` counts an illegal move.
 */
export function memRules(g, seenAt, last, a, b, sure, T) {
  const t = g.turn, D = g.faces.map((_, i) => i).filter((i) => !g.gone[i]);
  if (a === b || g.gone[a] || g.gone[b] || a < 0 || b < 0) { T.bad++; return; }
  const recent = (i, k) => seenAt[i] >= 0 && t - seenAt[i] <= k, pa = partner(g, a), miss = g.faces[a] !== g.faces[b];
  for (const k of sure >= 2 ? [1, 2] : [1]) {
    const opp = recent(pa, k) || D.some((i) => { const p = partner(g, i); return p > i && recent(i, k) && recent(p, k); });
    if (opp) { T[`n1_${k}o`]++; if (miss) T[`n1_${k}`]++; }
  }
  if (D.length <= 4 && D.every((i) => seenAt[i] >= 0)) { T.n2o++; if (miss) T.n2++; }
  if (D.length <= 4 && D.every((i) => i === a || seenAt[i] >= 0)) { T.n2mo++; if (miss) T.n2m++; }
  if (recent(b, sure) && miss && D.some((i) => i !== a && seenAt[i] < 0)) T.n3++;
  if (last.length === 2 && last.includes(a) && last.includes(b)) T.n4++;
  T.turns++;
}
export const memTally = () => ({ turns: 0, bad: 0, n1_1: 0, n1_1o: 0, n1_2: 0, n1_2o: 0, n2: 0, n2o: 0, n2m: 0, n2mo: 0, n3: 0, n4: 0, extra: 0, pairs: 0 });

/**
 * One game of memory at `rung` against a player model. → { r: his result (1, 0, −1), score, his: { bl, dec } (his
 * blunders and the moments for one, by the bot's `blunders` as the table counts them), big (most of the pairs his) }.
 * T: the dinosaur's never-rules (memRules); also counts pairs and extra turns after a pair (the take-turns rule).
 * demo: his first game in his park as the table plays it (memory.js demoCards, aside): one pair more is dealt, the
 * dinosaur turns the pair nearest the middle and it is set aside (no one's), then his turn (hisFirst is not read).
 */
export function memGame(kid, rung, hisFirst, rnd, T = null, bot = MB, demo = false) {
  const R = bot.MEM_RUNGS[rung], P = R.pairs + (demo ? 1 : 0), n = 2 * P, faces = [];
  for (let i = 0; i < P; i++) faces.push(i, i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  const g = { faces, gone: Array(n).fill(false), turn: 0, cols: bot.colsFor(n) };
  const seenAt = Array(n).fill(-1), M = bot.mind(n), K = kidMind(n), score = [0, 0], his = { bl: 0, dec: 0 };
  let last = [], who = hisFirst ? 0 : 1, guard = 0;
  if (demo) { // (the table's demoCards: no dice, the pair nearest the middle; seen by both, then gone)
    const mid = (n - 1) / 2, a = faces.map((_, i) => i).reduce((m, i) => (Math.abs(i - mid) < Math.abs(m - mid) ? i : m), 0), b = faces.findIndex((f, j) => j !== a && f === faces[a]);
    for (const i of [a, b]) { kidLook(K, kid, i, g.turn, rnd); seenAt[i] = g.turn; }
    g.gone[a] = g.gone[b] = true; last = [a, b]; g.turn++; who = 0;
  }
  while (g.gone.some((x) => !x) && guard++ < 5000) {
    let a, b;
    if (who === 0) { [a, b] = kidTurn(g, seenAt, K, kid, rnd); const q = MB.blunders(g, M, a, b); his.bl += q.n1x + q.n2; his.dec += q.n1xo + q.n2o; }
    else { [a, b] = bot.choose(g, M, rung, rnd); if (T) memRules(g, seenAt, last, a, b, R.sure, T); }
    for (const i of [a, b]) { kidLook(K, kid, i, g.turn, rnd); bot.look(M, i, g.faces[i], g.turn); }
    seenAt[a] = seenAt[b] = g.turn; last = [a, b]; g.turn++;
    const pair = g.faces[a] === g.faces[b];
    if (pair) { g.gone[a] = g.gone[b] = true; score[who]++; }
    const next = bot.again(rung, pair) ? who : 1 - who;
    if (T && pair) { T.pairs++; if (next === who) T.extra++; }
    who = next;
  }
  return { r: Math.sign(score[0] - score[1]), score, his, big: score[0] >= 0.7 * R.pairs };
}

// ------------------------------------------------------------------ tic-tac-toe
// Players (levels-tttsim.mjs): win / winD his chance to see his own row-or-column / diagonal; block / blockD the same for
// its lines; mid; near: next to his own; fork / guard. The sharp adult plays perfectly, 3 % of moves only win and block.
export const TTT_KIDS = {
  random: { win: 0, winD: 0, block: 0, blockD: 0 },
  'toddler (3)': { win: 0.45, winD: 0.2, block: 0.25, blockD: 0.1, near: 0.3 },
  'older toddler (4)': { win: 0.75, winD: 0.45, block: 0.5, blockD: 0.25, mid: 0.3, near: 0.3 },
  'child (6)': { win: 0.97, winD: 0.85, block: 0.85, blockD: 0.6, mid: 0.6 },
  adult: { win: 1, winD: 1, block: 1, blockD: 0.97, mid: 0.7, fork: 0.6, guard: 0.5 },
  'sharp adult': { perfect: true, noise: 0.03 },
};
const tttKid = (b, P, rnd) => (P.perfect ? (P.noise && rnd() < P.noise ? TB.modelMove(b, { win: 1, block: 1, blockD: 1 }, rnd, 0) : pick(TB.perfect(b, 0), rnd)) : TB.modelMove(b, P, rnd, 0));
/** One game. → { r, its: { winChances, winMissed, moves }, his: { bl, dec } (his blunders, as the table counts them) }. */
export function tttGame(kid, rung, hisFirst, rnd, bot = TB) {
  const b = Array(9).fill(null), its = { winChances: 0, winMissed: 0, moves: 0, bad: 0 }, his = { bl: 0, dec: 0 };
  let who = hisFirst ? 0 : 1;
  while (!TB.over(b)) {
    let i;
    if (who === 0) { i = tttKid(b, kid, rnd); const q = TB.blunders(b, i); his.bl += q.bl; his.dec += q.dec; }
    else {
      const w = TB.wins(b, 1);
      i = bot.move(b, rung, rnd); its.moves++;
      if (b[i] != null) its.bad++;
      if (w.length) { its.winChances++; if (!w.some((x) => x.i === i)) its.winMissed++; }
    }
    b[i] = who; who = 1 - who;
  }
  return { r: TB.result(b), its, his };
}

// ------------------------------------------------------------------ connect four
// Players (levels-c4sim.mjs): win[k] / block[k] by the kind of four; stack: drops on his own counter; safe; depth1: a
// glance one move ahead; the sharp and strong adults search 4 and 6 plies with a little noise.
export const C4_KIDS = {
  random: { random: true },
  'toddler (3)': { win: { v: 0.5, h: 0.3, d: 0.1 }, block: { v: 0.3, h: 0.15, d: 0.05 }, stack: 0.35, mid: 0.2 },
  'older toddler (4)': { win: { v: 0.85, h: 0.6, d: 0.3 }, block: { v: 0.6, h: 0.4, d: 0.15 }, stack: 0.2, mid: 0.3 },
  'child (6)': { win: { v: 1, h: 0.95, d: 0.7 }, block: { v: 0.95, h: 0.8, d: 0.4 }, safe: 0.3, mid: 0.5 },
  adult: { win: { v: 1, h: 1, d: 0.95 }, block: { v: 1, h: 1, d: 0.85 }, safe: 0.85, depth1: 0.7, mid: 0.5 },
  'sharp adult': { depth: 4, noise: 3 },
  'strong adult': { depth: 6, noise: 1 },
};
const ORDER = [3, 2, 4, 1, 5, 0, 6];
export function c4Kid(b, P, rnd, who = 0) {
  const other = 1 - who, cols = CB.open(b);
  if (P.random) return pick(cols, rnd);
  if (P.depth) {
    const w = CB.wins(b, who); if (w.length) return w[0].c;
    const bl = CB.wins(b, other); if (bl.length === 1) return bl[0].c;
    return CB.searchMove(b, who, P.depth, P.noise ?? 0, rnd);
  }
  const w = CB.wins(b, who).filter((x) => rnd() < (P.win?.[x.k] ?? 1));
  if (w.length) return w[0].c;
  const bl = CB.wins(b, other).filter((x) => rnd() < (P.block?.[x.k] ?? 0));
  if (bl.length) return bl[0].c;
  let pool = cols;
  if (P.safe && rnd() < P.safe) {
    const q = cols.filter((c) => { const r = CB.landing(b, c); if (r + 1 >= CB.ROWS) return true; b[r * 7 + c] = who; b[(r + 1) * 7 + c] = other; const bad = !!CB.fourKind(b, r + 1, c); b[(r + 1) * 7 + c] = null; b[r * 7 + c] = null; return !bad; });
    if (q.length) pool = q;
  }
  if (P.stack && rnd() < P.stack) { const q = pool.filter((c) => { const r = CB.landing(b, c); return r > 0 && b[(r - 1) * 7 + c] === who; }); if (q.length) return pick(q, rnd); }
  if (P.depth1 && rnd() < P.depth1) {
    const s = CB.values(b, who, 1).filter((x) => pool.includes(x.c)).map((x) => ({ c: x.c, v: x.v + (rnd() - 0.5) * 8 }));
    if (s.length) { const top = Math.max(...s.map((x) => x.v)); return pick(s.filter((x) => x.v >= top - 1e-9).map((x) => x.c), rnd); }
  }
  if (P.mid && rnd() < P.mid) { const c = ORDER.find((x) => pool.includes(x) && rnd() < 0.6) ?? ORDER.find((x) => pool.includes(x)); if (c != null) return c; }
  return pick(pool, rnd);
}
/**
 * One game. → { r, its: never-rule counters: its own straight/row win there (vh) and missed, his tower there and not
 * stopped, his row in the early game there and not stopped, think time; his: { bl, dec } with opts.his }. opts.now: a
 * clock for the top rung.
 */
export function c4Game(kid, rung, hisFirst, rnd, opts = {}, bot = CB) {
  const b = CB.fresh(), its = { vh: 0, vhMissed: 0, tower: 0, towerMissed: 0, early: 0, earlyMissed: 0, moves: 0, ms: 0, msMax: 0, bad: 0 }, his = { bl: 0, dec: 0 };
  let who = hisFirst ? 0 : 1, res = 0;
  for (;;) {
    if (CB.open(b).length === 0) break;
    let c;
    if (who === 0) { c = c4Kid(b, kid, rnd, 0); if (opts.his) { const q = CB.blunders(b, c); his.bl += q.bl; his.dec += q.dec; } }
    else {
      const t0 = performance.now();
      c = bot.move(b, rung, rnd, opts);
      const dt = performance.now() - t0; its.ms += dt; its.msMax = Math.max(its.msMax, dt); its.moves++;
      c4Rules(b, c, its);
    }
    const r = CB.landing(b, c);
    if (r < 0) { its.bad++; break; }
    b[r * 7 + c] = who;
    if (CB.fourKind(b, r, c)) { res = who === 0 ? 1 : -1; break; }
    who = 1 - who;
  }
  return { r: res, its, his };
}
/** The never-rules (levels.md §1.1 and the owner's answer 3), read by the test, for its column c on board b. */
export function c4Rules(b, c, T) {
  const mine = CB.wins(b, 1), his = CB.wins(b, 0), n = b.filter((x) => x != null).length;
  if (CB.landing(b, c) < 0) T.bad++;
  const vh = mine.filter((x) => x.k !== 'd');
  if (vh.length) { T.vh++; if (!mine.some((x) => x.c === c)) T.vhMissed++; return; } // (with its own win there, a block is not needed)
  if (mine.length) return; // (a diagonal win of its own it took or not: not a rule)
  if (his.some((x) => x.k === 'v')) { T.tower++; if (!his.some((x) => x.c === c && x.k === 'v')) T.towerMissed++; }
  if (n <= CB.EARLY && his.some((x) => x.k !== 'd')) { T.early++; if (!his.some((x) => x.c === c && x.k !== 'd')) T.earlyMissed++; }
}

// ------------------------------------------------------------------ bands
/** His points (a draw half) at each rung against one player model: N games a rung, he starts every other game. */
export function band(game, kid, rungs, N, seed, opts) {
  return rungs.map((rung) => {
    const rnd = rng(seed * 1000 + rung);
    let p = 0;
    for (let i = 0; i < N; i++) {
      const r = game === 'memory' ? memGame(kid, rung, i % 2 === 0, rnd).r : game === 'ttt' ? tttGame(kid, rung, i % 2 === 0, rnd).r : c4Game(kid, rung, i % 2 === 0, rnd, opts).r;
      p += pts(r);
    }
    return p / N;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const which = process.argv[2] ?? 'memory', N = +(process.argv[3] ?? 400);
  const kids = which === 'memory' ? MEM_KIDS : which === 'ttt' ? TTT_KIDS : C4_KIDS;
  const top = which === 'memory' ? MB.TOP : which === 'ttt' ? TB.TOP : CB.TOP;
  const only = process.env.RUNGS ? process.env.RUNGS.split(',').map(Number) : [...Array(top + 1).keys()];
  const fake = () => { let t = 0; return () => (t += 0.05); }; // (the top rung's clock: 0.05 ms a look, so it plays the same everywhere)
  console.log(`${which}: his points % per rung (a draw half), ${N} games a cell${process.env.RUNGS ? `, rungs ${only}` : ''}`);
  for (const [name, P] of Object.entries(kids)) {
    if (process.env.KIDS && !process.env.KIDS.split(',').some((k) => name.startsWith(k))) continue;
    const t0 = Date.now();
    const row = band(which === 'c4' ? 'c4' : which, P, only, N, 7, which === 'c4' ? { now: fake() } : undefined);
    console.log(`${name.padEnd(18)} ${row.map((x) => String(Math.round(100 * x)).padStart(4)).join('')}   (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}
