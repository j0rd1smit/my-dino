// The dinosaur across the table at memory, on a ladder of rungs (#189; design: notes/games/pt3/levels.md §1 and §4.1).
// Pure: no DOM, no three.js. src/scenes/games/memory.js plays it; his rung is dino/ladder.js's.
//
// What it knows: a mind with, for every card, the face it saw there and the turn it was last face up. The table shows it
// every card turned, his and its own (`look`), with the turn number (one turn is two cards).
//
// How it remembers (the owner's idea, answer 2 of levels.md §6: "a belief system that gives probabilities for each card
// what it could be, where forgetting slowly increases these probabilities back to uniform … he does not always pick the
// highest probability but samples"): every card it saw has a belief over the faces, `strength` on the face it saw and the
// rest spread evenly (`belief`). The strength is 1 for the turns the never-rules make sure (`sure`: the last turn, or the
// last two), then it fades by `keep` a turn back towards even. It plays by sampling, not by taking the likeliest card: a
// pair it half remembers is tried with about the chance it remembers it (`sharp` above 1 makes it more decisive: it goes
// for what it is fairly sure of and lets go of what it is not), so its misses come from old cards and are spread like a
// person's. When it reaches for a faded card it may turn the one next to it (`slip`: "it was about there").
//
// The never-rules come first and hold at every rung (tools/sim/opponents.test.mjs counts them over thousands of games):
//   N1  a pair face up in the last turn (from `sure` 2: the last two turns) is taken: its first card's partner, or both;
//   N2  every card left has been seen and at most two pairs are left: it takes a pair (also when its first card was the
//       last one nobody had seen);
//   N3  never a second card it knows does not match (face up in the last `sure` turns);
//   N4  never the two cards that were just shown together.
// Then the memory (the belief, sampled), then the easy levers, which look like chance and only bend its blind guesses:
//   unlucky  a blind second card is not the match;
//   hide     a blind first card is one whose partner nobody has seen (it cannot make a pair from it);
//   give     a blind second card shows the partner of a card he saw in the last three turns (a pair for him to take).

/**
 * The ladder, one knob a rung. pairs; turns: "take turns" (a pair gives no extra turn, for both players: the floor's
 * house rule, the table's turn hand-over reads `again`); sure: turns a card face up is certain (the never-rules' window);
 * keep: the share of the belief kept per turn after that (0 forgets at once, 1 never); sharp: how decisively it acts on
 * a half memory (1: it samples its belief as it is); slip: a faded card is reached for one place off (times how faded);
 * unlucky / hide / give: the easy levers (the chance each applies). The take-turns rungs deal an odd number of pairs: no
 * draw at the easiest rungs (owner, answer 6 of levels.md §6; 4 pairs drew 45 % of a toddler's games, levels.md §8.6).
 */
export const MEM_RUNGS = [
  { pairs: 5, turns: true, sure: 1, keep: 0, sharp: 1, slip: 0, unlucky: 1, hide: 1, give: 1 }, // 0: the first game; the last turn only
  { pairs: 5, turns: true, sure: 1, keep: 0.3, sharp: 1, slip: 0, unlucky: 1, hide: 1, give: 1 }, // 1: + now and then an older card
  { pairs: 5, sure: 1, keep: 0.15, sharp: 1, slip: 0, unlucky: 1, hide: 1, give: 1 }, // 2: the real rule (a pair plays again)
  { pairs: 6, sure: 2, keep: 0.25, sharp: 1, slip: 0, unlucky: 1, hide: 1, give: 1 }, // 3: + its own last turn too
  { pairs: 6, sure: 2, keep: 0.55, sharp: 1, slip: 0.6, unlucky: 1, hide: 1, give: 1 }, // 4: + older cards, often one place off
  { pairs: 8, sure: 2, keep: 0.68, sharp: 1, slip: 0.6, unlucky: 1, hide: 1, give: 1 }, // 5: + two pairs, a longer memory
  { pairs: 8, sure: 2, keep: 0.68, sharp: 1, slip: 0.6, unlucky: 0.6, hide: 0.5, give: 0.4 }, // 6: the levers at about half
  { pairs: 8, sure: 2, keep: 0.75, sharp: 1, slip: 0.4, unlucky: 0.6, hide: 0.5, give: 0.4 }, // 7: a longer memory
  { pairs: 10, sure: 2, keep: 0.82, sharp: 1, slip: 0.4, unlucky: 0.6, hide: 0.5, give: 0.4 }, // 8: + two pairs, longer
  { pairs: 10, sure: 2, keep: 0.82, sharp: 1, slip: 0.3, unlucky: 0, hide: 0, give: 0 }, // 9: no levers
  { pairs: 12, sure: 2, keep: 0.86, sharp: 1, slip: 0.2, unlucky: 0, hide: 0, give: 0 }, // 10: + two pairs, longer
  { pairs: 12, sure: 2, keep: 0.92, sharp: 1.5, slip: 0.1, unlucky: 0, hide: 0, give: 0 }, // 11: a grown-up's memory, more decisive
  { pairs: 15, sure: 2, keep: 0.94, sharp: 2, slip: 0.05, unlucky: 0, hide: 0, give: 0 }, // 12: + three pairs
  { pairs: 15, sure: 2, keep: 0.97, sharp: 3, slip: 0, unlucky: 0, hide: 0, give: 0 }, // 13: the top: near perfect, a fair fight for a sharp grown-up
];
export const TOP = MEM_RUNGS.length - 1;
const rungOf = (r) => MEM_RUNGS[Math.max(0, Math.min(TOP, Math.round(+r) || 0))];

/** After a turn: does the same player go again? (A pair plays again, except on the take-turns rungs.) */
export const again = (rung, pair) => !!pair && !rungOf(rung).turns;

/** Grid columns for n cards when the table has not said (wider than tall). The neighbours of a card come from `cols`. */
export const colsFor = (n) => Math.ceil(Math.sqrt(n * 1.5));

/** A fresh mind for n cards: the turn each was last face up (−1 never) and the face seen there. */
export const mind = (n) => ({ at: Array(n).fill(-1), face: Array(n).fill(-1) });
/** Card i is face up in turn `turn` showing `face`: the mind sees it (call for every card turned, his and its own). */
export function look(M, i, face, turn) { M.at[i] = turn; M.face[i] = face; }

/** How sure the mind is of card i's face in turn t at rung R: 1 in the sure window, then fading by `keep`; 0 never seen. */
export function strength(M, i, t, R) {
  if (M.at[i] < 0) return 0;
  const age = t - M.at[i];
  return age <= R.sure ? 1 : R.keep ** (age - R.sure);
}

/**
 * Its belief about face-down card i in game g at rung `rung`: a Map face → probability. The face it saw gets the strength
 * and the rest is spread over the faces still on the table (for the notes and the tests; `choose` uses the strengths).
 */
export function belief(g, M, i, rung) {
  const R = rungOf(rung), faces = [...new Set(g.faces.filter((_, j) => !g.gone[j]))], m = strength(M, i, g.turn, R);
  const out = new Map(faces.map((f) => [f, (1 - m) / faces.length]));
  if (m > 0) out.set(M.face[i], (out.get(M.face[i]) ?? 0) + m);
  return out;
}

const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
/** p made more decisive: above ½ towards 1, below towards 0 (β = 1: as it is). */
const sharpen = (p, b) => (b === 1 || p <= 0 || p >= 1 ? p : p ** b / (p ** b + (1 - p) ** b));
function weighted(items, w, rnd) {
  let s = 0; for (const x of w) s += x;
  if (!(s > 0)) return pick(items, rnd);
  let u = rnd() * s;
  for (let k = 0; k < items.length; k++) { u -= w[k]; if (u < 0) return items[k]; }
  return items[items.length - 1];
}
const truePartner = (g, i) => g.faces.findIndex((f, j) => j !== i && f === g.faces[i] && !g.gone[j]);

/**
 * Its two cards: [a, b]. g: { faces, gone, turn, cols? } (faces[i] the pair's id, turn the number of the turn being
 * played); M: its mind (shown every card turned before this turn). b is chosen as if a had just been turned (it sees a's
 * face first); the table turns a, shows it to every mind, then turns b.
 */
export function choose(g, M, rung, rnd) {
  const R = rungOf(rung), t = g.turn, n = g.faces.length, cols = g.cols || colsFor(n);
  const D = []; for (let i = 0; i < n; i++) if (!g.gone[i]) D.push(i);
  const m = new Map(D.map((i) => [i, strength(M, i, t, R)]));
  const inWindow = (i) => M.at[i] >= 0 && t - M.at[i] <= R.sure;
  const lastPair = D.filter((i) => M.at[i] === t - 1);
  const remembered = (face, not) => D.find((j) => j !== not && M.at[j] >= 0 && M.face[j] === face);
  // a faded card may be reached for one place off: a face-down neighbour it does not know for sure
  const reach = (i, not) => {
    if (!R.slip || !(rnd() < R.slip * (1 - m.get(i)))) return i;
    const r = Math.floor(i / cols), c = i % cols;
    const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
      .filter(([y, x]) => x >= 0 && x < cols && y >= 0).map(([y, x]) => y * cols + x)
      .filter((j) => j < n && !g.gone[j] && j !== not && !inWindow(j));
    return nb.length ? pick(nb, rnd) : i;
  };

  // ---- the first card
  let a = -1, plan = -1;
  const byFace = new Map();
  for (const i of D) if (M.at[i] >= 0) { const f = M.face[i]; if (!byFace.has(f)) byFace.set(f, []); byFace.get(f).push(i); }
  const pairs = [...byFace.values()].filter((x) => x.length === 2);
  const allSeen = D.every((i) => M.at[i] >= 0);
  if (allSeen && D.length <= 4) { const p = pick(pairs, rnd); a = p[0]; plan = p[1]; } // N2
  if (a < 0) { const fresh = pairs.filter((x) => x.every(inWindow)); if (fresh.length) { const p = pick(fresh, rnd); a = p[0]; plan = p[1]; } } // N1
  if (a < 0) { // the memory: each pair it half remembers comes back with about the chance it remembers both cards
    let best = null, bp = 0;
    for (const x of pairs) {
      const p = sharpen(m.get(x[0]) * m.get(x[1]), R.sharp);
      if (rnd() < p && p > bp) { best = x; bp = p; }
    }
    if (best) {
      const [i, j] = m.get(best[0]) >= m.get(best[1]) ? best : [best[1], best[0]];
      a = reach(i, -1); plan = a === i ? j : -1;
    }
  }
  if (a < 0) { // nothing comes back: a card nobody has turned yet, else one it does not know
    let pool = D.filter((i) => M.at[i] < 0);
    if (pool.length) {
      if (R.hide && rnd() < R.hide) { const q = pool.filter((i) => M.at[truePartner(g, i)] < 0); if (q.length) pool = q; } // (no pair it could make)
      a = pick(pool, rnd);
    } else a = weighted(D, D.map((i) => 1 - m.get(i) + 0.05), rnd);
  }

  // ---- the second card (it has seen a's face)
  const F = g.faces[a], rest = D.filter((i) => i !== a);
  const known = (i) => inWindow(i) && M.face[i] !== F; // (N3: it knows this one does not match)
  const shownWith = (i) => lastPair.length === 2 && lastPair.includes(a) && lastPair.includes(i); // (N4)
  let b = -1;
  if (D.length <= 4 && rest.every((i) => M.at[i] >= 0)) b = rest.find((i) => g.faces[i] === F); // N2, also when a was the last unseen card
  if (b < 0) { const j = rest.find((i) => inWindow(i) && M.face[i] === F); if (j != null) b = j; } // N1
  if (b < 0 && plan >= 0 && M.face[plan] === F) b = reach(plan, a); // (the pair it went for)
  if (b < 0) { const j = remembered(F, a); if (j != null && rnd() < sharpen(m.get(j), R.sharp)) b = reach(j, a); } // (the memory)
  if (b < 0 || known(b) || shownWith(b)) { // a guess among the cards it does not know (how little it knows of each: its weight)
    let pool = rest.filter((i) => !known(i) && !shownWith(i));
    if (!pool.length) pool = rest;
    if (R.unlucky && rnd() < R.unlucky) { const q = pool.filter((i) => g.faces[i] !== F); if (q.length) pool = q; } // (never lucky)
    if (R.give && rnd() < R.give) { // (shows him the partner of a card he saw lately)
      const q = pool.filter((i) => { const p = truePartner(g, i); return g.faces[i] !== F && p >= 0 && p !== a && M.at[p] >= 0 && t - M.at[p] <= 3; });
      if (q.length) pool = q;
    }
    b = weighted(pool, pool.map((i) => 1 - m.get(i) + 1e-3), rnd);
  }
  return [a, b];
}

/**
 * The never-rules for any player's two cards a, b (his, for the level finder; or the dinosaur's, for the tests), counted
 * before the turn settles and before its cards are shown to the mind (M: a mind that saw every card turned so far).
 * → { n1, n1o: a pair face up in the last turn there, missed; n1x, n1xo: the same for the last two turns; n2, n2o: every
 * card seen and two pairs left, missed; n3: a card face up in the last turn turned though it did not match while a card
 * nobody had seen was left; n4: the two cards just shown together turned again }.
 */
export function blunders(g, M, a, b) {
  const t = g.turn, D = g.faces.map((_, i) => i).filter((i) => !g.gone[i]);
  if (D.length <= 2) return { n1o: 0, n1: 0, n1xo: 0, n1x: 0, n2o: 0, n2: 0, n3: 0, n4: 0 }; // (the last two cards: no choice, so no decision)
  const recent = (i, k) => M.at[i] >= 0 && t - M.at[i] <= k;
  const pa = truePartner(g, a), miss = g.faces[a] !== g.faces[b];
  const both = (k) => D.some((i) => { const p = truePartner(g, i); return p > i && recent(i, k) && recent(p, k); });
  const o1 = (pa >= 0 && recent(pa, 1)) || both(1), o2 = (pa >= 0 && recent(pa, 2)) || both(2);
  const o3 = D.every((i) => M.at[i] >= 0) && D.length <= 4;
  const un = D.some((i) => i !== a && M.at[i] < 0);
  const last = D.filter((i) => M.at[i] === t - 1);
  return {
    n1o: +o1, n1: +(o1 && miss), n1xo: +o2, n1x: +(o2 && miss), n2o: +o3, n2: +(o3 && miss),
    n3: +(recent(b, 1) && miss && un), n4: +(last.length === 2 && last.includes(a) && last.includes(b)),
  };
}
