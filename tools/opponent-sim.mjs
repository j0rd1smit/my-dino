// The dinosaur opponents (src/dino/opponent.js) against simulated children, with fixed seeds (part of npm run check).
// Memory: a child who remembers each card he has seen with chance q (re-rolled every turn), who taps a card nobody has
// turned when he remembers nothing. Tic-tac-toe: a child who takes his own win with chance q, blocks with chance q,
// else plays at random (a child who never sees a line is left out: he knows the game, owner). Each plays 30 adaptive games, 400 runs. Checks: the first three games are mostly his; his share
// over games 11–30 (a draw counted half) lands near two in three for every child; s never leaves its bounds; memory: under
// 3 % of his games are lost with no pair at all. Plain wins, draws and losses are printed too.
// (Connect four's dinosaur has the same checks in tools/sim/connect4-opponent.test.mjs: about 15 s, too slow for check.)
import * as O from '../src/dino/opponent.js';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function memGame(m, q, R) {
  const g = O.deal(m.pairs, R, O.playSkill(m));
  let who = m.childFirst ? 0 : 1;
  while (!O.over(g)) {
    let a, b;
    if (who === 0) {
      const know = new Map(); for (let i = 0; i < g.faces.length; i++) if (!g.gone[i] && g.seen[i] && R() < q) know.set(i, g.faces[i]);
      a = O.firstCard(g, know, R); g.seen[a] = true;
      const m2 = [...know].find(([i, f]) => i !== a && f === g.faces[a]);
      if (m2) b = m2[0]; else { const rest = g.faces.map((_, i) => i).filter((i) => !g.gone[i] && i !== a); const un = rest.filter((i) => !g.seen[i]); const pool = un.length ? un : rest; b = pool[Math.floor(R() * pool.length)]; }
    } else {
      const know = O.recall(g, R); a = O.firstCard(g, know, R); g.seen[a] = true; b = O.secondCard(g, know, a, R).b;
    }
    if (!O.turnOver(g, who, a, b)) who = 1 - who;
  }
  return { r: O.result(g), played: g.s, mine: g.score[0] };
}

function tttGame(m, q, R) {
  const b = Array(9).fill(null), s = O.playSkill(m);
  let who = m.childFirst ? 0 : 1;
  while (!O.tttOver(b)) {
    let i;
    if (who === 1) i = O.tttMove(b, s, R);
    else { const w = O.finishing(b, 0), k = O.finishing(b, 1); const free = b.map((x, j) => (x == null ? j : -1)).filter((j) => j >= 0); i = w >= 0 && R() < q ? w : k >= 0 && R() < q ? k : free[Math.floor(R() * free.length)]; }
    b[i] = who; who = 1 - who;
  }
  return { r: O.tttResult(b), played: s };
}

let bad = 0;
const line = (name, kids, play, fresh) => {
  for (const q of kids) {
    const R = rng(1000 + Math.round(q * 100));
    let first3 = 0, late = 0, lateN = 0, sMin = 9, sMax = -9, pairs = {}, W = 0, Dr = 0, Ls = 0, zero = 0, all = 0, firstLoss = [], winRun = [], lossRun = [], firstPerson = 0;
    for (let run = 0; run < 400; run++) {
      const m = fresh();
      let fl = 31, wr = 0, lr = 0, bw = 0, bl = 0;
      for (let k = 0; k < 30; k++) {
        if (m.childFirst) firstPerson++;
        const { r, played, mine } = play(m, q, R);
        if (r < 0 && fl > 30) fl = k + 1;
        wr = r > 0 ? wr + 1 : 0; lr = r < 0 ? lr + 1 : 0;
        if (k >= 3) bw = Math.max(bw, wr); bl = Math.max(bl, lr);
        const pts = r > 0 ? 1 : r === 0 ? 0.5 : 0;
        all++; if (r < 0 && mine === 0) zero++;
        if (k >= 10) { if (r > 0) W++; else if (r < 0) Ls++; else Dr++; }
        if (k < 3) first3 += pts; else if (k >= 10) { late += pts; lateN++; }
        O.endGame(m, r, { played });
        sMin = Math.min(sMin, m.s); sMax = Math.max(sMax, m.s);
      }
      pairs[m.pairs] = (pairs[m.pairs] ?? 0) + 1;
      firstLoss.push(fl); winRun.push(bw); lossRun.push(bl);
    }
    const pc = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)];
    const f3 = first3 / 1200, lt = late / lateN;
    const z = zero / all;
    // (owner, play test 27 Dec 2026: not always winning before he loses sometimes, nor the other way round)
    const runs = pc(firstLoss, 0.5) <= 8 && pc(winRun, 0.5) <= 6 && pc(lossRun, 0.9) <= 3;
    const ok = f3 >= 0.6 && lt >= 0.55 && lt <= 0.85 && sMin >= O.MEM.lo && sMax <= O.MEM.hi && (name !== 'memory' || z < 0.03) && runs && Math.abs(firstPerson / all - 0.5) < 0.05;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} child q=${q}: first 3 games ${(100 * f3).toFixed(0)} % his, games 11–30 ${(100 * lt).toFixed(0)} % (won ${(100 * W / lateN).toFixed(0)} · draw ${(100 * Dr / lateN).toFixed(0)} · lost ${(100 * Ls / lateN).toFixed(0)}), first loss in game ${pc(firstLoss, 0.5)} (median), longest wins in a row ${pc(winRun, 0.5)} (median) ${pc(winRun, 0.9)} (1 in 10), losses in a row ${pc(lossRun, 0.9)} (1 in 10), he starts ${(100 * firstPerson / all).toFixed(0)} %${name === 'memory' ? `, lost with no pair ${(100 * z).toFixed(1)} %` : ''}${name === 'memory' ? `, pairs after 30: ${JSON.stringify(pairs)}` : ''}`);
  }
};
line('memory', [0, 0.3, 0.7], memGame, O.freshMem);
line('tic-tac-toe', [0.3, 0.6, 0.9], tttGame, O.freshTtt);
if (bad) { console.log(`opponent-sim: ${bad} child(ren) outside the band`); process.exit(1); }
console.log('opponent-sim: ok');
