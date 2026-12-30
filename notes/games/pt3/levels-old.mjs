// The opponents before #189 step 4 (30 Dec 2026), kept for the sketches' "today" columns (levels-memsim, levels-tttsim,
// levels-c4sim): the old src/dino/opponent.js (memory and tic-tac-toe, one skill s and its staircase) and the old connect
// four move of src/dino/connect4.js (`c4Move`, below). The game plays memory-bot.js, ttt-bot.js, c4-bot.js and ladder.js.
import { open as c4Open, landing as c4Landing, winning as c4Winning, COLS as C4COLS } from '../../../src/dino/connect4.js';

// The dinosaur across the table in a game of memory (#157, a lab: only in a test slot, see game.js `labOn`).
// Real rules: the same cards, dealt once, never moved; turns; a pair found means another go; the most pairs wins.
// The dinosaur goes easy and finds his level (owner: "his opponents should go easy on him. And if he always wins they
// can increasingly become slightly better until they find his level"). One number per game, `s` (0 … 1), its skill:
//   - it remembers a card it has seen, this turn, with chance p = s (re-rolled every turn, for every card);
//   - guessing a new card, it misses the match on purpose with chance 1 − s (the game knows the faces, nothing moves:
//     it just guesses badly, as a grown-up does);
//   - a game kept close: two pairs behind him it remembers less, two ahead a little more.
// After a game: his win s += step/2, his loss s −= step, a tie nothing, so s settles where he wins about two in three.
// The step finds his level fast (owner, play test 27 Dec 2026: "he should not get bored by always winning before he loses
// sometimes, same the other way around; it should quickly optimize for a fun level"): it starts big, shrinks each time
// the result turns (a win after a loss, a loss after a win), and grows again after three wins in a row (he got better).
// Design and critique: notes/games/design.md, notes/games/critique.md.

export const MEM = {
  start: 0.2, lo: 0.02, hi: 1, // (a tie moves nothing: tic-tac-toe draws often, and a draw nudging it up made it too strong for a weaker child)
  step0: 0.3, stepMin: 0.1, shrink: 0.6, regrow: 1.5, // the loss step (a win moves half of it)
  recall: 1, // p = recall · s (0.7 left a strong child winning seven in a row at 15 pairs)
  pairsMin: 5, pairsMax: 15, // (owner, play test 27 Dec 2026: 3–6 was "far too little to make it remotely interesting"; "5 or more", up to 15 when he is good)
  morePairsAt: 0.5, // a pair is added after he beat a dinosaur at least this good
  easeAfter: 2, ease: 0.15, // two losses in a row: the next game is played this much easier (the saved s stays)
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A fresh record of one child against the dinosaurs at memory. */
export function freshMem() { return { s: MEM.start, step: MEM.step0, dir: 0, wins: 0, pairs: MEM.pairsMin, last: [], streak: 0, won: 0, lost: 0, tied: 0, left: 0, childFirst: true }; }

/** Whatever is in a save, made safe (an old or a hand-edited save never breaks the game). */
export function cleanMem(raw) {
  const m = freshMem();
  if (!raw || typeof raw !== 'object') return m;
  const n = (v, d) => (Number.isFinite(+v) ? +v : d);
  m.s = clamp(n(raw.s, m.s), MEM.lo, MEM.hi);
  m.pairs = clamp(Math.round(n(raw.pairs, m.pairs)), MEM.pairsMin, MEM.pairsMax);
  m.step = clamp(n(raw.step, m.step), MEM.stepMin, MEM.step0);
  m.dir = [1, -1].includes(raw.dir) ? raw.dir : 0;
  m.wins = clamp(Math.round(n(raw.wins, 0)), 0, 99);
  m.last = (Array.isArray(raw.last) ? raw.last : []).filter((x) => x === 1 || x === 0 || x === -1).slice(-4);
  m.streak = clamp(Math.round(n(raw.streak, 0)), 0, 99);
  for (const k of ['won', 'lost', 'tied', 'left']) m[k] = clamp(Math.round(n(raw[k], 0)), 0, 1e6);
  m.childFirst = raw.childFirst !== false;
  return m;
}

/** The skill this game is played at (after two losses in a row, an easier one). */
export const playSkill = (m) => (m.streak >= MEM.easeAfter ? Math.max(MEM.lo, m.s - MEM.ease) : m.s);

/**
 * A game's state, as the opponent sees it: faces[i] (the pair's id), gone[i], seen[i] (turned up once, by anybody),
 * score [his, its], s (the skill this game).
 */
export function deal(pairs, rnd, s) {
  const faces = [];
  for (let i = 0; i < pairs; i++) faces.push(i, i);
  for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  return { faces, gone: faces.map(() => false), seen: faces.map(() => false), score: [0, 0], s };
}

const down = (g) => g.faces.map((_, i) => i).filter((i) => !g.gone[i]);
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/**
 * The skill this turn: none at all while he has no pair yet and it has one (losing with nothing is the hardest result a
 * toddler can get; game-design review 27 Dec 2026: 16–20 % of a weak child's games ended so, now about 1 %).
 */
const skillNow = (g) => (g.score[0] === 0 && g.score[1] >= 1 ? 0 : g.s);

/** What it remembers this turn: a map from a seen face-down card to its face. */
export function recall(g, rnd) {
  let p = MEM.recall * skillNow(g);
  const d = g.score[0] - g.score[1];
  if (d >= 2) p -= 0.15; // he is ahead: it forgets more (a close game is the exciting one)
  if (d <= -2) p += 0.1;
  const know = new Map();
  for (const i of down(g)) if (g.seen[i] && rnd() < p) know.set(i, g.faces[i]);
  return know;
}

/** Its first card: one of a pair it remembers, else a card nobody has turned yet, else any. */
export function firstCard(g, know, rnd) {
  const by = {};
  for (const [i, f] of know) (by[f] ??= []).push(i);
  const pair = Object.values(by).find((x) => x.length === 2);
  if (pair) return pair[0];
  const unseen = down(g).filter((i) => !g.seen[i]);
  return pick(unseen.length ? unseen : down(g), rnd);
}

/**
 * Its second card, after the first (a) is face up: the match if it remembers where it is; else a guess, which at a low
 * skill misses on purpose. `silly` says it turned a card it had seen before (it giggles at itself).
 */
export function secondCard(g, know, a, rnd) {
  for (const [i, f] of know) if (i !== a && f === g.faces[a]) return { b: i, silly: false };
  const rest = down(g).filter((i) => i !== a);
  const unseen = rest.filter((i) => !g.seen[i]);
  let pool = unseen.length ? unseen : rest;
  if (rnd() > skillNow(g)) { const miss = pool.filter((i) => g.faces[i] !== g.faces[a]); if (miss.length) pool = miss; }
  const b = pick(pool, rnd);
  return { b, silly: g.seen[b] };
}

/** Both cards up: a pair goes to the finder (who goes again), else the turn passes. Returns true for a pair. */
export function turnOver(g, who, a, b) {
  g.seen[a] = g.seen[b] = true;
  if (g.faces[a] !== g.faces[b]) return false;
  g.gone[a] = g.gone[b] = true;
  g.score[who]++;
  return true;
}

export const over = (g) => g.gone.every(Boolean);
/** 1 he won, −1 the dinosaur won, 0 a tie. */
export const result = (g) => Math.sign(g.score[0] - g.score[1]);

/**
 * A game ended: the record moves. r = 1 | 0 | −1; left: he walked away before the end (it counts only when he was
 * behind, as a loss: a child who drops the games he is losing would otherwise only ever report wins). hold: the table's
 * level rule says this game moves nothing (dino/skill.js `ending`, #216: the wrong game, bored, called away; #211: one
 * the friend helped finish): it is counted, who starts still turns, but no step.
 */
export function endGame(m, r, { left = false, played = m.s, hold = false } = {}) {
  m.childFirst = !m.childFirst; // turn and turn about (owner: "I should sometimes also be able to start"; the loser starting meant a child who wins never did)
  if (hold) { if (left) m.left++; else if (r > 0) m.won++; else if (r < 0) m.lost++; else m.tied++; return m; }
  if (left) { m.left++; if (r >= 0) return m; }
  if (r !== 0) {
    if (m.dir && m.dir !== r) m.step = Math.max(MEM.stepMin, m.step * MEM.shrink); // the result turned: closer to his level
    m.wins = r > 0 ? m.wins + 1 : 0;
    if (m.wins >= 3) { m.step = Math.min(MEM.step0, m.step * MEM.regrow); m.wins = 0; } // three wins in a row: he got better, look again
    m.dir = r;
  }
  if (r > 0) { m.s += m.step / 2; m.won++; m.streak = 0; } else if (r < 0) { m.s -= m.step; m.lost++; m.streak++; } else { m.tied++; m.streak = 0; }
  m.s = Math.round(clamp(m.s, MEM.lo, MEM.hi) * 1000) / 1000;
  m.last = [...m.last, r].slice(-4);
  if (!m.pairs) return m; // (tic-tac-toe: no pairs)
  if (r > 0 && !left && played >= MEM.morePairsAt && m.pairs < MEM.pairsMax) { m.pairs++; m.last = []; }
  else if (m.last.filter((x) => x < 0).length >= 3 && m.pairs > MEM.pairsMin) { m.pairs--; m.last = []; }
  return m;
}

// ------------------------------------------------------------------ tic-tac-toe
// His apples against its footprints, on a 3 × 3 board. It never looks ahead: at its skill it takes a win (0.3 + 0.6·s),
// blocks his three in a row (0.15 + 0.7·s), likes the middle (s), else a free square at random. The same record and
// the same steps as memory (endGame), without the pairs.

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

/** The square that completes a line for `who` (0 him, 1 it) on board b (null | 0 | 1 per square), or −1. */
export function finishing(b, who) {
  for (const L of LINES) {
    const mine = L.filter((i) => b[i] === who).length, free = L.filter((i) => b[i] == null);
    if (mine === 2 && free.length === 1) return free[0];
  }
  return -1;
}

/** The winner's line, or null. */
export function lineOf(b) { return LINES.find((L) => b[L[0]] != null && b[L[0]] === b[L[1]] && b[L[1]] === b[L[2]]) ?? null; }
export const tttOver = (b) => !!lineOf(b) || b.every((x) => x != null);
/** 1 he won, −1 it won, 0 a draw (call when over). */
export const tttResult = (b) => { const L = lineOf(b); return L ? (b[L[0]] === 0 ? 1 : -1) : 0; };

/** Its square. */
export function tttMove(b, s, rnd) {
  const free = b.map((x, i) => (x == null ? i : -1)).filter((i) => i >= 0);
  const win = finishing(b, 1);
  if (win >= 0 && rnd() < 0.3 + 0.6 * s) return win;
  const block = finishing(b, 0);
  if (block >= 0 && rnd() < 0.15 + 0.7 * s) return block;
  if (b[4] == null && rnd() < s) return 4;
  // the easy lever (as memory's guess that misses on purpose): with chance 1 − s a square that builds nothing of its own,
  // one on no line it could still finish (a grown-up playing with a toddler does the same)
  if (rnd() > s) {
    const open = (i) => LINES.some((L) => L.includes(i) && L.every((j) => b[j] !== 0) && L.some((j) => j !== i && b[j] === 1));
    const tame = free.filter((i) => !open(i) && i !== win);
    if (tame.length) return pick(tame, rnd);
  }
  return pick(free, rnd);
}

/** A fresh tic-tac-toe record (no pairs: the fields are shared with memory's, `pairs` is unused). */
export function freshTtt() { return { ...freshMem(), s: 0.1, pairs: 0 }; } // (a weak child won barely 60 % of his first three games from 0.2)
export function cleanTtt(raw) { return { ...cleanMem(raw), pairs: 0 }; }

/** The old dinosaur's column at connect four, at skill s (0 … 1). */
export function c4Move(b, s, rnd) {
  const cols = c4Open(b);
  const w = c4Winning(b, 1);
  if (w >= 0 && rnd() < 0.05 + 0.85 * s) return w;
  const bl = c4Winning(b, 0);
  if (bl >= 0 && rnd() < 0.85 * s) return bl;
  let safe = cols;
  if (s >= 0.4 && rnd() < s) { // (one move ahead: not a column that puts his winning square right on top)
    safe = cols.filter((c) => { const r = c4Landing(b, c); b[r * C4COLS + c] = 1; const bad = c4Winning(b, 0) >= 0; b[r * C4COLS + c] = null; return !bad; });
    if (!safe.length) safe = cols;
  }
  if (rnd() < s * 0.6) { const mid = [3, 2, 4, 1, 5, 0, 6].find((c) => safe.includes(c)); if (mid != null) return mid; }
  return safe[Math.floor(rnd() * safe.length)];
}
