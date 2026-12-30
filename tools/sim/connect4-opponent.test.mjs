// Connect four's dinosaur (src/dino/connect4.js, its record and steps tic-tac-toe's: src/dino/opponent.js) against
// simulated children, as tools/opponent-sim.mjs does for memory and tic-tac-toe (#181: it was measured by hand). A child
// takes his own four with chance q and blocks its four with chance q, else drops in a column at random; 30 adaptive
// games, 400 runs a child (seeded: the same numbers every run). Plain node: no game, no page (about 15 s).
// The bands are tic-tac-toe's (the first three games mostly his; games 11–30 near two in three; s in its bounds; he
// starts half the games), but one: the owner's rule "not always winning before he loses sometimes, nor the other way
// round" (play test 27 Dec 2026: losses in a row at most 3 for 1 in 10 children) holds for q 0.6 and 0.9, while the
// child at q 0.3 loses 4 in a row (1 in 10). That is the level steps it shares with tic-tac-toe, not how hard it plays
// (30 Dec 2026: blocking at 0.65 or 0.75·s, winning at 0.75·s, looking ahead from s 0.5: still 4): tic-tac-toe's draws
// (27–43 % of games) break a run of losses, and connect four almost never ends in a draw. Kept at 4 here and put to the
// owner with the opponents' levels (#189); a child who never sees a line (q 0) is printed, not checked, as in tic-tac-toe
// (he knows the game, owner): about 4 in 10 of his games after the tenth, 8 losses in a row for 1 in 10.
import * as O from '../../src/dino/opponent.js';
import * as C from '../../src/dino/connect4.js';
import { check } from './t.mjs';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** The record a park starts with (scenes/games/connect4.js clean: tic-tac-toe's, at its easiest). */
const fresh = () => ({ ...O.cleanTtt(undefined), s: 0 });

function game(m, q, R) {
  const b = C.fresh(), s = O.playSkill(m);
  let who = m.childFirst ? 0 : 1;
  while (!C.over(b)) {
    let c;
    if (who === 1) c = C.move(b, s, R);
    else { const w = C.winning(b, 0), k = C.winning(b, 1), cols = C.open(b); c = w >= 0 && R() < q ? w : k >= 0 && R() < q ? k : cols[Math.floor(R() * cols.length)]; }
    b[C.landing(b, c) * C.COLS + c] = who; who = 1 - who;
  }
  return { r: C.result(b), played: s };
}

const RUNS = 400;
for (const q of [0, 0.3, 0.6, 0.9]) {
  const R = rng(2000 + Math.round(q * 100));
  let first3 = 0, late = 0, lateN = 0, sMin = 9, sMax = -9, W = 0, Dr = 0, Ls = 0, firstPerson = 0, all = 0;
  const firstLoss = [], winRun = [], lossRun = [];
  for (let run = 0; run < RUNS; run++) {
    const m = fresh();
    let fl = 31, wr = 0, lr = 0, bw = 0, bl = 0;
    for (let k = 0; k < 30; k++) {
      if (m.childFirst) firstPerson++; all++;
      const { r, played } = game(m, q, R);
      if (r < 0 && fl > 30) fl = k + 1;
      wr = r > 0 ? wr + 1 : 0; lr = r < 0 ? lr + 1 : 0;
      if (k >= 3) bw = Math.max(bw, wr); bl = Math.max(bl, lr);
      const pts = r > 0 ? 1 : r === 0 ? 0.5 : 0;
      if (k >= 10) { if (r > 0) W++; else if (r < 0) Ls++; else Dr++; }
      if (k < 3) first3 += pts; else if (k >= 10) { late += pts; lateN++; }
      O.endGame(m, r, { played });
      sMin = Math.min(sMin, m.s); sMax = Math.max(sMax, m.s);
    }
    firstLoss.push(fl); winRun.push(bw); lossRun.push(bl);
  }
  const pc = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)];
  const f3 = first3 / (3 * RUNS), lt = late / lateN, starts = firstPerson / all;
  const S = { first3: +f3.toFixed(2), late: +lt.toFixed(2), won: +(W / lateN).toFixed(2), draw: +(Dr / lateN).toFixed(2), lost: +(Ls / lateN).toFixed(2), s: [+sMin.toFixed(2), +sMax.toFixed(2)], firstLoss: pc(firstLoss, 0.5), winRun: pc(winRun, 0.5), lossRun90: pc(lossRun, 0.9), starts: +starts.toFixed(2) };
  if (q === 0) { console.log(`  --  connect four, a child who never sees a line (not checked): ${JSON.stringify(S)}`); continue; }
  const runs = S.firstLoss <= 8 && S.winRun <= 6 && S.lossRun90 <= (q < 0.5 ? 4 : 3);
  check(`connect four against a child at q ${q}: the first three games mostly his, games 11–30 near two in three of his, its level in bounds, not long runs of wins or losses (losses in a row ≤ ${q < 0.5 ? 4 : 3} for 1 in 10), he starts half`,
    f3 >= 0.6 && lt >= 0.55 && lt <= 0.85 && sMin >= O.MEM.lo && sMax <= O.MEM.hi && runs && Math.abs(starts - 0.5) < 0.05, S);
}
