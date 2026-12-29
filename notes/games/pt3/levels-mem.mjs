// Memory, a sketch of the proposed opponent (notes/games/pt3/levels.md §1.1). Pure: no DOM.
// A player's memory is a list of traces: a card seen at turn t is remembered until t + life, where life = span turns for
// sure, then each further turn kept with chance `fade` (drawn once when the card is seen: no flicker). A remembered old
// card (older than span) can SLIP: the player reaches for a face-down neighbour of it instead (it "was about there").
//
// The dinosaur's rules at EVERY rung (what a child must never see it do):
//   N1  its first card's partner was face up in the last two turns (his last turn or its own): it takes it.
//   N2  no card left that nobody has seen and at most two pairs left: it plays perfectly.
//   N3  never a second card it knows is not the partner while an unseen card is left.
//   N4  never the same two cards that were just shown together.
// Its easy levers (invisible, used only at the low rungs): it never guesses lucky (a blind second card misses the partner),
// its first blind card is one whose partner nobody saw lately (no chance for N1), and its blind cards show him the partner
// of a card he saw lately (a pair offered). Its visible mistakes are human ones: an old card forgotten, an old card's
// neighbour taken, a remembered pair left for a new card.

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * The ladder: one knob a rung (pairs or memory). span: turns a card is sure; fade: chance a card older than that is kept
 * one more turn; slip: chance a remembered old card is taken as its neighbour; first: chance a remembered pair is played
 * at the start of its turn (else a new card first); unlucky / hide / give: the easy levers (chance each applies).
 */
// levels.md §1.3 numbers these differently: index 0 is rung 2 there, index 1 was dropped, index k ≥ 2 is rung k + 1.
// Rungs 0–1 there are the take-turns rungs (levels-floor.mjs: the rung-0 bot with 4 pairs, the rung-2 bot with 6 pairs).
export const MEM_RUNGS = [
  { pairs: 5, sure: 1, span: 1, fade: 0, slip: 0, first: 1, unlucky: 1, hide: 1, give: 1 }, // a toddler's memory: what was just shown, never older
  { pairs: 6, sure: 1, span: 1, fade: 0, slip: 0, first: 1, unlucky: 1, hide: 1, give: 1 }, // + a pair
  { pairs: 6, sure: 2, span: 2, fade: 0, slip: 0, first: 1, unlucky: 1, hide: 1, give: 1 }, // + its own last turn too
  { pairs: 6, sure: 2, span: 2, fade: 0.45, slip: 0.5, first: 0.8, unlucky: 1, hide: 1, give: 1 }, // + older cards, now and then (often a neighbour)
  { pairs: 8, sure: 2, span: 2, fade: 0.45, slip: 0.5, first: 0.8, unlucky: 1, hide: 1, give: 1 }, // + two pairs
  { pairs: 8, sure: 2, span: 2, fade: 0.45, slip: 0.5, first: 0.8, unlucky: 0.6, hide: 0.5, give: 0.4 }, // + the kind levers at half
  { pairs: 8, sure: 2, span: 3, fade: 0.65, slip: 0.3, first: 0.9, unlucky: 0.6, hide: 0.5, give: 0.4 }, // + a longer memory
  { pairs: 10, sure: 2, span: 3, fade: 0.65, slip: 0.3, first: 0.9, unlucky: 0.6, hide: 0.5, give: 0.4 }, // + two pairs
  { pairs: 10, sure: 2, span: 4, fade: 0.78, slip: 0.2, first: 1, unlucky: 0, hide: 0, give: 0 }, // + no kind levers, longer memory
  { pairs: 12, sure: 2, span: 5, fade: 0.85, slip: 0.1, first: 1, unlucky: 0, hide: 0, give: 0 }, // + two pairs, longer
  { pairs: 12, sure: 2, span: 8, fade: 0.92, slip: 0.05, first: 1, unlucky: 0, hide: 0, give: 0 }, // a grown-up's memory
  { pairs: 15, sure: 2, span: 10, fade: 0.95, slip: 0.03, first: 1, unlucky: 0, hide: 0, give: 0 }, // + three pairs
  { pairs: 15, sure: 2, span: 999, fade: 1, slip: 0, first: 1, unlucky: 0, hide: 0, give: 0 }, // perfect recall
];

/** Grid columns for n cards (about the table's: wider than tall). */
export const colsFor = (n) => Math.ceil(Math.sqrt(n * 1.5));

export function deal(pairs, rnd) {
  const faces = [];
  for (let i = 0; i < pairs; i++) faces.push(i, i);
  for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  const n = faces.length;
  return { faces, gone: Array(n).fill(false), seenAt: Array(n).fill(-1), turn: 0, score: [0, 0], cols: colsFor(n), last: [] };
}
export const down = (g) => g.faces.map((_, i) => i).filter((i) => !g.gone[i]);
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/** A player's memory: life[i] = the last turn card i is still remembered (−1: never seen or forgotten). */
export const mind = (n) => ({ until: Array(n).fill(-1), seen: Array(n).fill(-1) });

/** Card i is face up at turn t: every player who looks lays a trace (P: span, fade, pr: chance it goes in at all). */
export function look(M, P, i, t, rnd) {
  M.seen[i] = t;
  if (rnd() >= (P.pr ?? 1)) { M.until[i] = Math.max(M.until[i], -1); return; }
  let life = P.span;
  while (life < 400 && rnd() < P.fade) life++;
  M.until[i] = Math.max(M.until[i], t + life);
}

/** The face-down cards this player remembers now: Map index → face. Old ones may slip to a neighbour. */
function recall(g, M, P, rnd) {
  const know = new Map(), t = g.turn;
  for (const i of down(g)) if (M.until[i] >= t) know.set(i, g.faces[i]);
  if (P.slip) for (const [i, f] of [...know]) {
    if (t - M.seen[i] <= P.span || rnd() >= P.slip) continue;
    const r = Math.floor(i / g.cols), c = i % g.cols;
    const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].map(([y, x]) => (x >= 0 && x < g.cols ? y * g.cols + x : -1))
      .filter((j) => j >= 0 && j < g.faces.length && !g.gone[j] && !(know.has(j) && t - M.seen[j] <= P.span));
    if (nb.length) { know.delete(i); know.set(pick(nb, rnd), f); } // (it thinks the neighbour is that card)
  }
  return know;
}

const recent = (g, i, k = 2) => g.seenAt[i] >= 0 && g.turn - g.seenAt[i] <= k;
const partner = (g, i) => g.faces.findIndex((f, j) => j !== i && f === g.faces[i] && !g.gone[j]);

/**
 * One turn of the dinosaur (bot: true: the never-rules and the levers apply) or of a child model (bot: false).
 * eyes: every mind at the table ([{ M, P }], its own first); each card turned is seen by all of them. Returns [a, b] and
 * counts the never-rules it broke in `bl` (measured whoever plays: n1 a just-seen pair missed, n2 the endgame missed,
 * n3 a card known not to match while an unseen one was left, n4 the pair just shown again).
 */
export function turn(g, eyes, rnd, { bot = true, bl = null } = {}) {
  const { M, P } = eyes[0];
  const know = recall(g, M, P, rnd);
  const D = down(g), unseen = D.filter((i) => g.seenAt[i] < 0);
  const allSeen = unseen.length === 0;
  const perfect = bot && (P.endgame ?? true) && allSeen && D.length <= (P.endN ?? 4) && (P.endRecent == null || D.every((i) => recent(g, i, P.endRecent))); // N2 (endRecent: only when all of them were face up in the last few turns)
  if (perfect) for (const i of D) know.set(i, g.faces[i]);
  const by = {};
  for (const [i, f] of know) (by[f] ??= []).push(i);
  const pairs = Object.values(by).filter((x) => x.length === 2);
  let a;
  const sure = P.sure ?? 2; // (turns a card face up is never missed: N1)
  const fresh = bot ? pairs.find((x) => x.every((i) => recent(g, i, sure))) : null; // N1b: a pair both seen in the last `sure` turns
  if (fresh) a = fresh[0];
  else if (pairs.length && (perfect || rnd() < (P.first ?? 1))) a = pairs[0][0];
  else if (unseen.length && (bot || rnd() < (P.track ?? 1))) { // (a child may not keep track of which cards nobody turned yet)
    let pool = unseen;
    if (bot && rnd() < (P.hide ?? 0)) { const q = unseen.filter((i) => { const p = partner(g, i); return !(p >= 0 && recent(g, p, sure)); }); if (q.length) pool = q; } // (no chance for N1)
    a = pick(pool, rnd);
  } else a = pick(D, rnd);
  for (const e of eyes) look(e.M, e.P, a, g.turn, rnd);
  const pa = partner(g, a);
  let b = -1;
  if (bot && pa >= 0 && recent(g, pa, sure)) b = pa; // N1
  if (b < 0) for (const [i, f] of know) if (i !== a && f === g.faces[a]) { b = i; break; }
  if (b < 0) {
    const rest = D.filter((i) => i !== a), un = rest.filter((i) => g.seenAt[i] < 0);
    let pool = un.length && (bot || rnd() < (P.track ?? 1)) ? un : rest.filter((i) => !(know.has(i) && know.get(i) !== g.faces[a])); // (N3 when nothing is unseen: not a card it knows is wrong)
    if (bot) pool = pool.filter((i) => !(g.last.includes(a) && g.last.includes(i))); // N4
    if (!pool.length) pool = rest;
    if (bot && un.length && rnd() < (P.unlucky ?? 0)) { const q = pool.filter((i) => g.faces[i] !== g.faces[a]); if (q.length) pool = q; } // (never lucky)
    if (bot && un.length && rnd() < (P.give ?? 0)) { const q = pool.filter((i) => { const p = partner(g, i); return g.faces[i] !== g.faces[a] && p >= 0 && p !== a && recent(g, p, 3); }); if (q.length) pool = q; } // (shows him the partner of a card he saw lately)
    b = pick(pool, rnd);
  }
  if (bl) blunders(g, a, b, bl);
  for (const e of eyes) look(e.M, e.P, b, g.turn, rnd);
  return [a, b];
}

/** The never-rules, counted for any player's two cards (before they settle). */
export function blunders(g, a, b, bl) {
  const D = down(g), pa = partner(g, a), un = D.filter((i) => i !== a && g.seenAt[i] < 0);
  bl.turns++;
  const miss = g.faces[a] !== g.faces[b];
  // n1: a pair there to take from what was face up in the LAST turn (its first card's partner, or both cards), missed;
  // n1x: the same from the last TWO turns (its own last turn too)
  const fp = (k) => D.some((i) => { const p = partner(g, i); return p >= 0 && i < p && recent(g, i, k) && recent(g, p, k); });
  const o1 = (pa >= 0 && recent(g, pa, 1)) || fp(1), o2 = (pa >= 0 && recent(g, pa, 2)) || fp(2);
  if (o1) { bl.n1o++; if (miss) bl.n1++; }
  if (o2) { bl.n1xo++; if (miss) bl.n1x++; }
  if (g.seenAt[b] >= 0 && g.turn - g.seenAt[b] <= 1 && g.faces[b] !== g.faces[a] && un.length) bl.n3++;
  if (g.last.includes(a) && g.last.includes(b)) bl.n4++;
  if (D.every((i) => g.seenAt[i] >= 0) && D.length <= 4) { bl.n2o++; if (miss) bl.n2++; }
}

/** Both cards were turned: the board moves on. Returns true for a pair (the same player goes again). */
export function settle(g, who, a, b) {
  g.seenAt[a] = g.seenAt[b] = g.turn;
  g.last = [a, b];
  g.turn++;
  if (g.faces[a] !== g.faces[b]) return false;
  g.gone[a] = g.gone[b] = true; g.score[who]++;
  return true;
}
export const over = (g) => g.gone.every(Boolean);
