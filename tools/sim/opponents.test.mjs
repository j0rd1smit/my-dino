// The opponents' ladders (#189, levels.md §4 steps 1–3 and §5): src/dino/memory-bot.js, ttt-bot.js and c4-bot.js, pure
// modules, against the player models of tools/sim/lib-bots.mjs. Plain node (no game, no page), seeded: the same numbers
// every run. About 8 s; SEEDS=10 plays about three times the games and adds the deep connect four rungs' bands (minutes).
// The never-rules are counted by the test's own reading of levels.md §1.1 (lib-bots.mjs), not by the modules' `blunders`.
import * as MB from '../../src/dino/memory-bot.js';
import * as TB from '../../src/dino/ttt-bot.js';
import * as CB from '../../src/dino/c4-bot.js';
import * as L from './lib-bots.mjs';
import { check } from './t.mjs';

const SEEDS = Math.max(1, +process.env.SEEDS || 3), HEAVY = SEEDS >= 10, K = SEEDS / 3;
// (fewer seeds than the default three: fewer games a cell, noisier rises; the slack grows as the noise does, ×√(3/SEEDS):
// 4 points more at one seed, 1 at two)
const LOOSE = SEEDS < 3 ? Math.round(6 * (Math.sqrt(3 / SEEDS) - 1)) : 0;
const pc = (x) => Math.round(100 * x);
const row = (a) => a.map((x) => String(pc(x)).padStart(3)).join(' ');
/**
 * Every player's points never rise more than `max` points from one rung to the next, where the game is in play for him
 * (between 10 and 90 %: far below his level a board's luck decides, as the sharp grown-up's 94 → 99 % at memory rungs
 * 4–5, 6 → 8 pairs).
 */
function rises(table, max) {
  const out = [];
  for (const [name, ps] of Object.entries(table)) for (let k = 0; k + 1 < ps.length; k++) {
    if (ps[k] == null || ps[k + 1] == null) continue;
    const inPlay = Math.min(ps[k], ps[k + 1]) < 0.9 && Math.max(ps[k], ps[k + 1]) > 0.1;
    if (inPlay && ps[k + 1] - ps[k] > max / 100) out.push(`${name} ${k}→${k + 1}: ${pc(ps[k])}→${pc(ps[k + 1])}`);
  }
  return out;
}

// ================================================================== memory
{
  const N = Math.round(400 * K), T = L.memTally(), table = {}, perRung = [];
  const forget = MB.MEM_RUNGS.map(() => ({ near: [0, 0], far: [0, 0] })); // (its pairs half remembered: found / there, by age)
  const misses = { unseen: 0, neighbour: 0, old: 0, window: 0, chance: 0 }; // (chance: the neighbours a blind pick among the seen cards would give)
  for (const [name, P] of Object.entries(L.MEM_KIDS)) table[name] = [];
  for (let rung = 0; rung <= MB.TOP; rung++) {
    const Tr = L.memTally();
    for (const [name, P] of Object.entries(L.MEM_KIDS)) {
      const rnd = L.rng(1000 * rung + name.length);
      let p = 0;
      for (let i = 0; i < N; i++) p += L.pts(L.memGame(P, rung, i % 2 === 0, rnd, Tr, spy(rung)).r);
      table[name].push(p / N);
    }
    for (const k in Tr) T[k] += Tr[k];
    perRung.push(Tr);
  }
  // a spy on the dinosaur's second card: a pair it saw before the sure window (found or not), and what it turned instead
  function spy(rung) {
    const R = MB.MEM_RUNGS[rung];
    return { ...MB, choose(g, M, r, rnd) {
      const [a, b] = MB.choose(g, M, r, rnd), t = g.turn, p = g.faces.findIndex((f, j) => j !== a && f === g.faces[a] && !g.gone[j]);
      if (p >= 0 && M.at[p] >= 0 && t - M.at[p] > R.sure && g.gone.filter((x) => !x).length > 4) { // (not the endgame: there it plays perfectly)
        const age = t - M.at[p], cell = age <= R.sure + 3 ? forget[rung].near : forget[rung].far;
        cell[1]++; if (b === p) cell[0]++;
        else {
          const cols = g.cols, near = (x) => Math.abs(Math.floor(x / cols) - Math.floor(p / cols)) + Math.abs((x % cols) - (p % cols)) === 1;
          if (M.at[b] < 0) misses.unseen++; else if (t - M.at[b] <= R.sure) misses.window++; else if (near(b)) misses.neighbour++; else misses.old++;
          if (M.at[b] >= 0) { const pool = g.faces.map((_, j) => j).filter((j) => !g.gone[j] && j !== a && j !== p && M.at[j] >= 0 && t - M.at[j] > R.sure); misses.chance += pool.filter(near).length / Math.max(1, pool.length); }
        }
      }
      return [a, b];
    } };
  }
  console.log(`  --  memory, his points % per rung 0–${MB.TOP} (${N} games a cell):`);
  for (const [name, ps] of Object.entries(table)) console.log(`        ${name.padEnd(18)} ${row(ps)}`);
  const sure2 = MB.MEM_RUNGS.map((R, k) => (R.sure >= 2 ? k : -1)).filter((k) => k >= 0);
  check(`memory, never-rules at every rung (${MB.TOP + 1} rungs, ${Object.keys(L.MEM_KIDS).length} players, ${N} games each): a pair face up in the last turn always taken (${T.n1_1o} chances), the last two turns from the rungs that are sure of two (${T.n1_2o}), the two-pair endgame with every card seen (${T.n2o}, ${T.n2mo} counting its first card), never a card it knows is wrong while an unseen one is left, never the same two cards again, never an illegal card`,
    T.n1_1 === 0 && T.n1_2 === 0 && T.n2 === 0 && T.n2m === 0 && T.n3 === 0 && T.n4 === 0 && T.bad === 0 && T.n1_1o > 100 && T.n1_2o > 100 && T.n2o > 100 && sure2.every((k) => perRung[k].n1_2o > 0),
    { ...T, perRung: perRung.map((x) => [x.n1_1, x.n1_2, x.n2, x.n2m, x.n3, x.n4]) });
  const tt = perRung.map((x) => [x.pairs, x.extra]);
  check('memory, take turns at rungs 0–1 (a pair gives nobody an extra turn), the real rule from rung 2 (a pair plays again)',
    MB.MEM_RUNGS.every((R, k) => (R.turns ? tt[k][1] === 0 : tt[k][1] === tt[k][0]) && tt[k][0] > 0) && MB.MEM_RUNGS[0].turns && MB.MEM_RUNGS[1].turns && !MB.MEM_RUNGS[2].turns, tt);
  const f = forget.map((x) => [x.near[0] / Math.max(1, x.near[1]), x.far[0] / Math.max(1, x.far[1])]);
  console.log(`  --  memory, a pair it saw before its sure window, found (%), by rung: within 3 turns more ${row(f.map((x) => x[0]))}; older ${row(f.map((x) => x[1]))}; its misses there: ${JSON.stringify(misses)}`);
  check('memory, the belief fades slower up the ladder: a pair seen just before its sure window is found more often at rung 4, 8, 12 in turn (and the top finds nearly all), and an old card is found less often than a recent one',
    f[4][0] + 0.05 < f[8][0] && f[8][0] + 0.05 < f[12][0] && f[MB.TOP][0] > 0.9 && f[4][1] < f[4][0] && f[8][1] < f[8][0], f.map((x) => x.map(pc)));
  misses.chance = Math.round(misses.chance);
  check('memory, its misses are believable: never a card it knows is wrong; a miss on a card it saw is the right card\'s neighbour half again as often as a blind pick among those cards would be (it was about there)',
    misses.window === 0 && misses.neighbour >= 1.4 * misses.chance && misses.unseen > 0, misses);
  const top = table['sharp adult'][MB.TOP];
  check(`memory, the floors and the top: an older toddler scores ≥ 60 % at rungs 0–1, a toddler ≥ 55 % at rung 0; a sharp grown-up about half at the top (35–65 %: a fair fight), a plain grown-up less`,
    table['older toddler (4)'][0] >= 0.6 && table['older toddler (4)'][1] >= 0.6 && table['toddler (3)'][0] >= 0.55 && top >= 0.35 && top <= 0.65 && table.adult[MB.TOP] < top,
    { olderToddler: table['older toddler (4)'].slice(0, 2).map(pc), toddler0: pc(table['toddler (3)'][0]), sharpTop: pc(top), adultTop: pc(table.adult[MB.TOP]) });
  const memMax = HEAVY ? 5 : 6 + LOOSE, up = rises(table, memMax);
  check(`memory, no rung is easier than the one below by more than ${memMax} points, for any player (where it is in play for him: between 10 and 90 %)`, !up.length, up);
}

// ================================================================== tic-tac-toe
{
  // every position that can come up, with whose turn it is (he or it may start)
  const seen = new Map();
  const walk = (b, who) => {
    const k = b.map((x) => (x == null ? '.' : x)).join('') + who;
    if (seen.has(k)) return;
    seen.set(k, { b: b.slice(), who });
    if (TB.over(b)) return;
    for (const i of TB.free(b)) { b[i] = who; walk(b, 1 - who); b[i] = null; }
  };
  walk(Array(9).fill(null), 0); walk(Array(9).fill(null), 1);
  const itsTurn = [...seen.values()].filter((x) => x.who === 1 && !TB.over(x.b));
  const dice = [() => 0, () => 0.999999, L.rng(5)];
  let chances = 0, missed = 0, illegal = 0;
  for (let rung = 0; rung <= TB.TOP; rung++) for (const { b } of itsTurn) {
    const w = TB.wins(b, 1);
    for (const d of dice) {
      const i = TB.move(b.slice(), rung, d);
      if (b[i] != null || i < 0 || i > 8) illegal++;
      if (w.length) { chances++; if (!w.some((x) => x.i === i)) missed++; }
    }
  }
  check(`tic-tac-toe, every rung takes a win in one, in every position that can come up (${itsTurn.length} with its turn, ${chances} chances with three dice), and never an illegal square`, missed === 0 && illegal === 0 && chances > 1000, { missed, illegal });
  let notBest = 0, trapAll = 0, lost = 0;
  for (const { b } of itsTurn) {
    const ok = TB.perfect(b.slice(), 1);
    for (const rung of [8, 9]) for (const d of dice) { const i = TB.move(b.slice(), rung, d); if (!ok.includes(i)) notBest++; }
    if (ok.length > 1) trapAll++;
  }
  // the same against an independent minimax (the test's own, a quicker win better, a later loss less bad): every move of
  // rungs 8–9 has the best value there (this is what makes it finish a won game instead of dawdling)
  const refMemo = new Map();
  const refValue = (b, who) => {
    const L3 = TB.LINES.find((l) => b[l[0]] != null && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]), marks = b.filter((x) => x != null).length;
    if (L3) return b[L3[0]] === 1 ? 10 - marks : marks - 10;
    if (marks === 9) return 0;
    const k = b.join(',') + who;
    if (refMemo.has(k)) return refMemo.get(k);
    const vs = []; for (let i = 0; i < 9; i++) if (b[i] == null) { b[i] = who; vs.push(refValue(b, 1 - who)); b[i] = null; }
    const v = who === 1 ? Math.max(...vs) : Math.min(...vs);
    refMemo.set(k, v);
    return v;
  };
  let slower = 0;
  for (const { b } of itsTurn) {
    let best = -99; for (let j = 0; j < 9; j++) if (b[j] == null) { b[j] = 1; best = Math.max(best, refValue(b, 0)); b[j] = null; }
    for (const rung of [8, 9]) for (const d of dice) { const i = TB.move(b.slice(), rung, d); b[i] = 1; if (refValue(b, 0) !== best) slower++; b[i] = null; }
  }
  check(`tic-tac-toe, every move of rungs 8–9 has the best value by an independent minimax that prefers the quicker win (${itsTurn.length} positions, three dice)`, slower === 0, { slower });
  // the top rungs never lose: from every position it may reach, with every move they may choose, he never wins
  const memo = new Map();
  const canLose = (b, who) => {
    if (TB.over(b)) return TB.result(b) > 0;
    const k = b.join(',') + who;
    if (memo.has(k)) return memo.get(k);
    let v = false;
    const moves = who === 0 ? TB.free(b) : TB.wins(b, 1).length ? [TB.wins(b, 1)[0].i] : TB.perfect(b, 1);
    for (const i of moves) { b[i] = who; if (canLose(b, 1 - who)) v = true; b[i] = null; if (v) break; }
    memo.set(k, v);
    return v;
  };
  lost = +canLose(Array(9).fill(null), 0) + +canLose(Array(9).fill(null), 1);
  check(`tic-tac-toe, rungs 8–9 never lose: every move they play is a perfect one (${itsTurn.length} positions, three dice), and with any perfect move against any of his moves he never wins (the whole game tree, either starting); the trap picks among ${trapAll} positions with a choice`, notBest === 0 && lost === 0, { notBest, lost });
  // the trap: its pick has the best minimax value, and it is the square a casual grown-up loses most after
  let trapBad = 0, trapUsed = 0;
  for (const { b } of itsTurn) {
    if (TB.wins(b, 1).length) continue;
    const { ok, lost: counts } = TB.trapCounts(b.slice());
    if (ok.length < 2) continue;
    const i = TB.move(b.slice(), 9, () => 0), best = Math.max(...counts);
    b[i] = 1; const v = TB.value(b, 0); b[i] = null;
    const bestV = Math.max(...ok.map((j) => { b[j] = 1; const x = TB.value(b, 0); b[j] = null; return x; }));
    if (v !== bestV || counts[ok.indexOf(i)] < best - 2) trapBad++;
    if (best > Math.min(...counts) + 2) trapUsed++;
  }
  check(`tic-tac-toe, the trap's square always has the best minimax value and is (about) the one a casual grown-up loses most after (it matters in ${trapUsed} positions)`, trapBad === 0 && trapUsed > 10, { trapBad, trapUsed });
  // the bands
  const N = Math.round(1000 * K), table = {}, draws = {};
  for (const [name, P] of Object.entries(L.TTT_KIDS)) {
    table[name] = []; draws[name] = [];
    for (let rung = 0; rung <= TB.TOP; rung++) {
      const rnd = L.rng(2000 * rung + name.length);
      let p = 0, d = 0, won = 0;
      for (let i = 0; i < N; i++) { const g = L.tttGame(P, rung, i % 2 === 0, rnd); p += L.pts(g.r); if (g.r === 0) d++; if (g.r > 0) won++; }
      table[name].push(p / N); draws[name].push(d / N);
      if (rung >= 8 && won) table[name].wonAtTop = (table[name].wonAtTop ?? 0) + won;
    }
  }
  console.log(`  --  tic-tac-toe, his points % per rung 0–${TB.TOP} (${N} games a cell; draws in brackets at rungs 0–2):`);
  for (const [name, ps] of Object.entries(table)) console.log(`        ${name.padEnd(18)} ${row(ps)}   (${draws[name].slice(0, 3).map(pc).join(', ')})`);
  check('tic-tac-toe, the easiest rungs steer away from a draw: at most 3 % of games at rung 0 and 8 % at rung 1 end in a draw, for every player (from rung 2 on, 10–20 %, as people play)',
    Object.values(draws).every((d) => d[0] <= 0.03 && d[1] <= 0.08), Object.fromEntries(Object.entries(draws).map(([k, d]) => [k, d.slice(0, 3).map(pc)])));
  const topP = table['sharp adult'][TB.TOP];
  check('tic-tac-toe, the floor and the top: an older toddler ≥ 60 % at rung 0; nobody wins a game at rungs 8–9; a sharp grown-up about half at the top (35–65 %: draws), a plain grown-up less',
    table['older toddler (4)'][0] >= 0.6 && Object.values(table).every((ps) => !ps.wonAtTop) && topP >= 0.35 && topP <= 0.65 && table.adult[TB.TOP] < topP,
    { olderToddler0: pc(table['older toddler (4)'][0]), sharpTop: pc(topP), adultTop: pc(table.adult[TB.TOP]) });
  const tttMax = HEAVY ? 5 : 6 + LOOSE, up = rises(table, tttMax);
  check(`tic-tac-toe, no rung is easier than the one below by more than ${tttMax} points, for any player`, !up.length, up);
  // (the move that wins him the game is no decision: every won game has one, so every win would be clean)
  const tw = TB.blunders([0, 0, null, 1, 1, null, null, null, null], 2), tm = TB.blunders([0, 0, null, 1, 1, null, null, null, null], 8);
  const tb = TB.blunders([0, null, null, 1, 1, null, null, null, 0], 5);
  check('tic-tac-toe, his blunders: a win in one he left, a block he missed (two lines cannot both be blocked: a decision, not a blunder); his winning move is no decision, a block he made is one',
    tm.bl === 1 && tm.dec === 1 && tw.bl === 0 && tw.dec === 0 && tb.bl === 0 && tb.dec === 1 && TB.blunders([0, null, null, 1, 1, null, null, null, 0], 2).bl === 1
    && TB.blunders([null, null, null, null, 0, null, null, null, null], 0).dec === 0, { tw, tm, tb });
  // its thinking ahead (review of #189 step 4: its first move worked out the whole game in one frame, 15–35 ms): the empty
  // board's answers are kept (OPENING, as the search gives them), and `ready` does the rest in slices. Each case on a module
  // loaded afresh (its memos empty), as a page that has just opened.
  const E = Array(9).fill(null), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const open = Array.from({ length: TB.TOP + 1 }, (_, r) => [r, TB.OPENING[r] == null || same(TB.OPENING[r], TB.searched(E.slice(), r))]);
  const warm = [], B2 = E.map((x, j) => (j === 4 ? 1 : j === 0 ? 0 : null)); // (B2: it took the middle, he a corner; its turn)
  for (const rung of [0, 1, 8, 9]) for (const [who, B] of [[1, E], [0, E], [1, B2]]) {
    const F = await import(`../../src/dino/ttt-bot.js?fresh=${rung}${who}${B[4] ?? ''}`), at = B !== E ? [B2] : who === 1 ? [E] : [0, 4, 7].map((i) => E.map((x, j) => (j === i ? 0 : x)));
    const w = { rung, who, B: B !== E, first: null, slices: 0, most: 0, after: [] };
    if (who === 1 && B === E) { const w0 = F.worked(); F.move(E.slice(), rung, Math.random); w.first = F.worked() - w0; } // (it starts: no search)
    if (rung === 9) { const v = F.ready(B, 8, who); while (!v.next().done); } // (the values first, as rung 8 needs them: the slices counted below are the trap's own)
    const it = F.ready(B, rung, who);
    for (let x = { done: false }; !x.done;) { const w0 = F.worked(); x = it.next(); w.most = Math.max(w.most, F.worked() - w0); w.slices++; }
    for (const b of at) { const w0 = F.worked(); F.move(b.slice(), rung, Math.random); w.after.push(F.worked() - w0); } // (then its move: a lookup)
    const cold = await import(`../../src/dino/ttt-bot.js?cold=${rung}${who}`), c0 = cold.worked(); cold.move(at.at(-1).slice(), rung, Math.random); w.cold = cold.worked() - c0;
    warm.push(w);
  }
  check(`tic-tac-toe, its thinking ahead: the empty board's answers kept are the search's (rungs 0, 1, 8, 9); on a module just loaded its first move from the empty board does no search, and \`ready\` does the work for its next move in slices of at most ${TB.WORK} positions and one small board past it (rung 9, its values worked out first: the trap's slices, one game played out past it, at most 7 plies) (a move without it: hundreds to thousands at once), after which the move is a lookup`,
    open.every(([, ok]) => ok) && TB.OPENING.every((o, r) => (o == null) === (r >= 2 && r <= 7))
    && warm.every((w) => (w.who === 0 || w.B || w.first === 0) && w.most <= TB.WORK + (w.rung === 9 ? 9 : 210) && w.after.every((x) => x === 0) && (w.who === 1 && !w.B ? w.slices === 1 : w.slices > (w.B ? 1 : 10) && w.cold > 200)),
    { open: open.filter(([, ok]) => !ok), warm });
}

// ================================================================== connect four
{
  // hand-made positions (row 0 at the bottom; "x" him, "o" it, rows written top first)
  const board = (rows) => { const b = CB.fresh(); rows.slice().reverse().forEach((s, r) => [...s].forEach((ch, c) => { if (ch !== '.') b[r * 7 + c] = ch === 'x' ? 0 : 1; })); return b; };
  const cases = [
    { name: 'its row win', want: [3], b: board(['.......', '.......', '.......', '.......', 'x.x....', 'ooo.x.x']) },
    { name: 'its tower win', want: [0], b: board(['.......', '.......', '.......', 'o......', 'o.x....', 'o.xx...']) },
    { name: 'his tower', want: [5], b: board(['.......', '.......', '.......', '.....x.', 'o....x.', 'o...ox.']) },
    { name: 'his early row', want: [0], b: board(['.......', '.......', '.......', '.......', '....o..', '.xxxo..']) },
    { name: 'his early row, open at both ends (one stopped)', want: [1, 5], b: board(['.......', '.......', '.......', '.......', 'o......', 'o.xxx..']) },
    { name: 'his early row up the board', want: [2], b: board(['.......', '.......', '.......', '.......', 'xx.xoo.', 'oxoxox.']) },
    { name: 'his row at the last counter of the early game (12)', want: [2], b: board(['.......', '.......', '.......', '.......', 'xx.xoo.', 'oxoxoxo']) },
    { name: 'its row win before his tower', want: [5], b: board(['.......', '.......', '.......', '.x.....', '.x.....', '.xooo..']) },
  ];
  const dice = [() => 0, () => 0.999999, L.rng(9), L.rng(10)];
  const bad = [];
  for (const c of cases) for (let rung = 0; rung <= CB.TOP; rung++) for (const d of dice) {
    const col = CB.move(c.b.slice(), rung, d, { ms: 0 });
    if (!c.want.includes(col)) bad.push(`${c.name} rung ${rung}: ${col}`);
  }
  check(`connect four, hand-made positions at every rung with four dice: it takes its straight-up and row wins, stops his tower, and stops his row in the early game (${cases.length} positions)`, !bad.length, bad.slice(0, 8));
  // random positions: every rung, where a rule applies
  const R = L.rng(77), pos = [];
  while (pos.length < (HEAVY ? 400 : 150)) {
    const b = CB.fresh(); let who = R() < 0.5 ? 0 : 1;
    const len = 3 + Math.floor(R() * 30);
    for (let k = 0; k < len; k++) { const cols = CB.open(b); if (!cols.length) break; const c = L.c4Kid(b, L.C4_KIDS[R() < 0.5 ? 'random' : 'older toddler (4)'], R, who); const r = CB.landing(b, c); b[r * 7 + c] = who; if (CB.fourKind(b, r, c)) { b[r * 7 + c] = null; break; } who = 1 - who; }
    if (CB.open(b).length && (CB.wins(b, 1).some((x) => x.k !== 'd') || CB.wins(b, 0).some((x) => x.k === 'v' || (x.k === 'h' && CB.count(b) <= CB.EARLY)))) pos.push(b);
  }
  const T = { vh: 0, vhMissed: 0, tower: 0, towerMissed: 0, early: 0, earlyMissed: 0, bad: 0 };
  for (const b of pos) for (let rung = 0; rung <= CB.TOP; rung++) for (const d of dice.slice(0, 3)) L.c4Rules(b, CB.move(b.slice(), rung, d, { ms: 0 }), T);
  check(`connect four, ${pos.length} positions from play where a never-rule applies, every rung, three dice: its straight-up or row win taken (${T.vh}), his tower stopped (${T.tower}), his row stopped in the early game (${T.early})`,
    T.vhMissed === 0 && T.towerMissed === 0 && T.earlyMissed === 0 && T.bad === 0 && T.vh > 100 && T.tower > 100 && T.early > 50, T);

  // the search: the same values as a slow reference (the sketch's plain negamax, levels-c4.mjs `search`), sliced or not
  const ref = refSearch();
  const RP = L.rng(31), sp = [];
  while (sp.length < (HEAVY ? 200 : 60)) {
    const b = CB.fresh(); let who = 0;
    const len = 2 + Math.floor(RP() * 24);
    for (let k = 0; k < len; k++) { const c = L.c4Kid(b, L.C4_KIDS['child (6)'], RP, who); const r = CB.landing(b, c); b[r * 7 + c] = who; if (CB.fourKind(b, r, c) || !CB.open(b).length) { b[r * 7 + c] = null; break; } who = 1 - who; }
    if (CB.open(b).length > 1) sp.push(b);
  }
  let diff = 0, offBest = 0, cmp = 0;
  for (const b of sp) for (const depth of HEAVY ? [1, 2, 4, 6] : [1, 2, 4, 5]) {
    const mine = CB.values(b, 1, depth), theirs = ref(b, 1, depth);
    cmp++;
    if (mine.length !== theirs.length || mine.some((x) => Math.abs(x.v - theirs.find((y) => y.c === x.c).v) > 1e-9)) diff++;
  }
  // the top rung, sliced at every step: its column is within its noise of the reference's best (when no never-rule moves first)
  for (const b of sp) {
    if (CB.wins(b, 1).length || CB.wins(b, 0).length) continue;
    const th = CB.think(b.slice(), CB.TOP, L.rng(1), { ms: 0, slice: -1 });
    let x = th.next(); while (!x.done) x = th.next();
    const vs = ref(b, 1, CB.C4_RUNGS[CB.TOP].depth), top = Math.max(...vs.map((y) => y.v)), slip = CB.C4_RUNGS[CB.TOP].noise ?? 0;
    if (!(vs.find((y) => y.c === x.value)?.v >= top - slip - 1e-9)) offBest++; // (its noise may pick a column up to `noise` points below the best)
  }
  check(`connect four, the search gives every column the same value as a slow reference search (${sp.length} positions, depths ${HEAVY ? '1, 2, 4, 6' : '1, 2, 4, 5'}), and the top rung thought in slices (at its first depth) picks a column within its noise of the reference's best`, diff === 0 && offBest === 0 && cmp > 100, { diff, offBest });

  // the slices: a clock that counts the search's work (deterministic), and the real one (for the record, loosely)
  const work = { worst: 0, steps: 0 }, real = { worst: 0, steps: 0, all: [] };
  for (const b of sp.slice(0, HEAVY ? 60 : 20)) for (const rung of [10, 11, CB.TOP]) {
    const stats = {};
    const g = CB.think(b.slice(), rung, L.rng(2), { now: () => (stats.S?.nodes ?? 0) / 1000, slice: 8, ms: 1e9, stats });
    let last = 0;
    for (;;) { const x = g.next(); const n = stats.S?.nodes ?? 0; work.worst = Math.max(work.worst, n - last); last = n; work.steps++; if (x.done) break; }
    const g2 = CB.think(b.slice(), rung, L.rng(2), { slice: 8 });
    for (;;) { const t0 = performance.now(); const x = g2.next(); const dt = performance.now() - t0; real.all.push(dt); real.worst = Math.max(real.worst, dt); real.steps++; if (x.done) break; }
  }
  real.all.sort((a, b) => a - b);
  const p99 = real.all[Math.floor(real.all.length * 0.99)];
  console.log(`  --  connect four, think() in slices of 8 ms here: worst next() ${real.worst.toFixed(1)} ms, 99 % under ${p99.toFixed(1)} ms (${real.steps} steps); by the work clock (1000 positions a "ms") at most ${work.worst} positions a step`);
  const median = real.all[Math.floor(real.all.length / 2)];
  check('connect four, think() never does much more than a slice of work per next(): at most 8 000 positions plus one plain search below the slicing (at most 891 in 400 positions measured: ≤ 9 500 in all) on the work clock (exact), and on the real clock the middle step under 12 ms (a busy machine stretches single steps: the worst is printed, not checked)',
    work.worst <= 9500 && work.steps > 40 && median <= 12, { work: work.worst, median: +median.toFixed(1), p99: +p99.toFixed(1), worst: +real.worst.toFixed(1) });
  // the top rung's deadline, on fake clocks: a slow tablet stops after its first depth, a fast one goes to `deep`, and one
  // whose time runs out in the middle of the deeper search drops it there (the work clock: the budget half again its first depth)
  const tops = CB.C4_RUNGS[CB.TOP], dl = { slow: [], fast: [], mid: [] };
  for (const b of sp.slice(0, 12)) {
    if (CB.wins(b, 1).length || CB.wins(b, 0).length) continue;
    const first = {}; CB.move(b.slice(), CB.TOP, L.rng(3), { ms: 0, stats: first });
    for (const [kind, tick] of [['slow', 50], ['fast', 0.001], ['mid', 0]]) {
      let t = 0; const stats = {};
      const ms = kind === 'mid' ? (first.S.nodes * 1.5) / 1000 : undefined;
      const now = kind === 'mid' ? () => (stats.S?.nodes ?? 0) / 1000 : () => (t += tick);
      const g = CB.think(b.slice(), CB.TOP, L.rng(3), { now, slice: 8, ms, stats });
      let x = g.next(); while (!x.done) x = g.next();
      dl[kind].push({ depth: stats.depth, won: stats.best >= 900, work: kind === 'mid' ? +(stats.S.nodes / first.S.nodes).toFixed(2) : undefined, ok: CB.open(b).includes(x.value) });
    }
  }
  check(`connect four, the top rung's deadline (fake clocks): on a slow clock it stops after depth ${tops.depth} and still plays; on a fast one it deepens to ${tops.deep} (unless it found a sure win sooner); a budget that runs out during the deeper search stops it there (at most about the budget's work) and plays the first depth's choice`,
    dl.slow.length > 3 && dl.slow.every((x) => x.depth === tops.depth && x.ok) && dl.fast.every((x) => (x.depth === tops.deep || x.won) && x.ok) && dl.fast.some((x) => x.depth === tops.deep)
    && dl.mid.every((x) => x.ok && (x.won || (x.depth === tops.depth && x.work <= 1.6))) && dl.mid.some((x) => !x.won), dl);

  // the bands: the low rungs against every player; the search rungs against the grown-ups (the deepest only in SEEDS=10)
  const N = Math.round(150 * K), table = {}, its = { vh: 0, vhMissed: 0, tower: 0, towerMissed: 0, early: 0, earlyMissed: 0, bad: 0 };
  const cell = (name, rung, n) => {
    const rnd = L.rng(3000 * rung + name.length);
    let p = 0;
    for (let i = 0; i < n; i++) { let t = 0; const g = L.c4Game(L.C4_KIDS[name], rung, i % 2 === 0, rnd, { now: () => (t += 0.01) }); p += L.pts(g.r); for (const k in its) its[k] += g.its[k]; }
    return p / n;
  };
  for (const name of Object.keys(L.C4_KIDS)) table[name] = Array(CB.TOP + 1).fill(null);
  for (const name of ['random', 'toddler (3)', 'older toddler (4)', 'child (6)', 'adult']) for (let rung = 0; rung <= 7; rung++) table[name][rung] = cell(name, rung, N);
  for (const name of ['adult', 'sharp adult']) for (const rung of [7, 8, 9]) table[name][rung] = cell(name, rung, Math.round(N / 3));
  if (HEAVY) for (const [name, rungs] of [['sharp adult', [11, 12]], ['strong adult', [10, 11, 12]]]) for (const rung of rungs) table[name][rung] = cell(name, rung, 80);
  console.log(`  --  connect four, his points % per rung 0–${CB.TOP} (${N} games a cell at rungs 0–7, ${Math.round(N / 3)} at 8–9${HEAVY ? ', 80 at 10–12' : '; SEEDS=10 adds the grown-ups at 10–12'}):`);
  for (const [name, ps] of Object.entries(table)) console.log(`        ${name.padEnd(18)} ${ps.map((x) => (x == null ? '  .' : String(pc(x)).padStart(3))).join(' ')}`);
  check('connect four, the never-rules in all those games too (its straight or row win, his tower, his early row)', its.vhMissed === 0 && its.towerMissed === 0 && its.earlyMissed === 0 && its.bad === 0 && its.vh > 100, its);
  check('connect four, the floor: an older toddler ≥ 60 % at rungs 0–1; the search rungs are harder than rung 7 for a grown-up',
    table['older toddler (4)'][0] >= 0.6 && table['older toddler (4)'][1] >= 0.6 && table.adult[8] < table.adult[7] && table['sharp adult'][9] < table['sharp adult'][7],
    { olderToddler: table['older toddler (4)'].slice(0, 2).map(pc), adult78: [pc(table.adult[7]), pc(table.adult[8])] });
  if (HEAVY) {
    const top = table['strong adult'][CB.TOP];
    check('connect four, the top: a strong grown-up (searching 6 moves ahead) scores about half (35–65 %: a fair fight), a sharp one less', top >= 0.35 && top <= 0.65 && table['sharp adult'][CB.TOP] < top, { strongTop: pc(top), sharpTop: pc(table['sharp adult'][CB.TOP]) });
  }
  const c4Max = HEAVY ? 6 : 10 + LOOSE, up = rises(table, c4Max);
  check(`connect four, no rung is easier than the one below by more than ${c4Max} points, for any player (fewer games a cell: more slack)`, !up.length, up);
  check('connect four, his blunders: a win in one he left, a block he missed (two threats: a decision, not a blunder); his winning move is no decision', (() => {
    const b = board(['.......', '.......', '.......', 'x......', 'x.o....', 'x.oo...']);
    const k = board(['.......', '.......', '.......', '.......', '.......', 'xooo...']); // (its three in a row: his block at 4)
    return CB.blunders(b, 0).bl === 0 && CB.blunders(b, 0).dec === 0 && CB.blunders(b, 1).bl === 1 && CB.blunders(b, 1).dec === 1
      && CB.blunders(k, 4).bl === 0 && CB.blunders(k, 4).dec === 1 && CB.blunders(k, 6).bl === 1 && CB.blunders(k, 6).dec === 1;
  })());
}

/** The slow reference: the sketch's negamax (levels-c4.mjs `search`): plain arrays, alpha-beta, no table, no slices. */
function refSearch() {
  const COLS = 7, ROWS = 6, at = (b, r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS ? b[r * COLS + c] : undefined);
  const landing = (b, c) => { for (let r = 0; r < ROWS; r++) if (b[r * COLS + c] == null) return r; return -1; };
  const fourAt = (b, r, c) => { const w = b[r * COLS + c]; for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { let n = 1; for (let s = 1; s < 4 && at(b, r + dr * s, c + dc * s) === w; s++) n++; for (let s = 1; s < 4 && at(b, r - dr * s, c - dc * s) === w; s++) n++; if (n >= 4) return true; } return false; };
  const WIN = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [0, 1, 2, 3].map((s) => [r + dr * s, c + dc * s]);
    if (cells.every(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS)) WIN.push(cells.map(([y, x]) => y * COLS + x));
  }
  const CENTRE = [3, 4, 5, 7, 5, 4, 3], ORDER = [3, 2, 4, 1, 5, 0, 6];
  const evaluate = (b, who) => {
    let v = 0;
    for (const W of WIN) { let m = 0, o = 0; for (const i of W) { const x = b[i]; if (x === who) m++; else if (x != null) o++; } if (m && o) continue; if (m === 3) v += 8; else if (m === 2) v += 2; if (o === 3) v -= 9; else if (o === 2) v -= 2; }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const x = b[r * COLS + c]; if (x === who) v += CENTRE[c] * 0.3; else if (x != null) v -= CENTRE[c] * 0.3; }
    return v;
  };
  const negamax = (b, who, depth, alpha, beta) => {
    const cols = ORDER.filter((c) => b[(ROWS - 1) * COLS + c] == null);
    if (!cols.length) return 0;
    for (const c of cols) { const r = landing(b, c); b[r * COLS + c] = who; const w = fourAt(b, r, c); b[r * COLS + c] = null; if (w) return 1000 + depth; }
    if (depth === 0) return evaluate(b, who);
    let best = -1e9;
    for (const c of cols) { const r = landing(b, c); b[r * COLS + c] = who; const v = -negamax(b, 1 - who, depth - 1, -beta, -alpha); b[r * COLS + c] = null; if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break; }
    return best;
  };
  return (b0, who, depth) => {
    const b = b0.slice(), out = [];
    for (const c of ORDER) { if (b[(ROWS - 1) * COLS + c] != null) continue; const r = landing(b, c); b[r * COLS + c] = who; const v = fourAt(b, r, c) ? 2000 : -negamax(b, 1 - who, depth - 1, -1e9, 1e9); b[r * COLS + c] = null; out.push({ c, v }); }
    return out;
  };
}
