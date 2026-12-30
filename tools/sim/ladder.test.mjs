// His level in the games against the dinosaur (#189 step 4, levels.md §2 and §8.6): src/dino/ladder.js, pure. First the
// rule itself, game by game, with numbers worked out here by hand (each constant pinned from both sides; his winning move
// is no moment for a blunder); then the three ladders with the player models of tools/sim/lib-bots.mjs, 30 games a run
// from a new park (seeded: the same numbers every run): a first-time child wins his first games clearly, each child settles
// where he wins about two in three, and the owner's rule both ways (play test 27 Dec 2026: not always winning before he
// loses sometimes, nor the other way round): 4 losses in a row in at most 1 park in 10 (memory's toddler at the floor
// only printed), his first loss by game 8 and at most 6 wins in a row (medians); he starts half his games; memory, a game
// lost with no pair of his own under 3 %; connect four, with no draws to break a run, a child at q 0.3 loses four in a
// row at most about 1 time in 20 and clearly more often without the rung more; a grown-up climbs fast. Plain node, about 25 s;
// SEEDS=10 plays more runs and adds the strong grown-up at connect four (minutes). The bots' own bands, the top rungs'
// fair fight included, are opponents.test.mjs's; the table's side (the rung dealt, his blunders handed over, the hold
// endings) is table-hooks, memory-play, table-ttt, connect4-play and level-rule.
import * as LD from '../../src/dino/ladder.js';
import * as MB from '../../src/dino/memory-bot.js';
import * as TB from '../../src/dino/ttt-bot.js';
import * as CB from '../../src/dino/c4-bot.js';
import * as L from './lib-bots.mjs';
import { check } from './t.mjs';

const SEEDS = Math.max(1, +process.env.SEEDS || 3), HEAVY = SEEDS >= 10;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pc = (x) => Math.round(100 * x);

// ================================================================== 1. the rule
{
  const M = LD.ladder('memory'), C = LD.ladder('connect4');
  const f = LD.fresh();
  check('ladder: a new record is at the floor (rung 0) with a 2-rung step, he starts, nothing counted; the tops are the bots\' (memory 13, tic-tac-toe 9, connect four 12)',
    f.v === 2 && same(f.lo, { lv: 0, step: 2, dir: 0, wins: 0 }) && f.childFirst === true && f.won + f.lost + f.tied + f.left === 0 && M.rung(f) === 0
      && LD.TOPS.memory === MB.TOP && LD.TOPS.ttt === TB.TOP && LD.TOPS.connect4 === CB.TOP && !('hi' in f), f);

  // a run of games at memory, each step worked out by hand (levels.md §2.1: a win +½ step, a clean win +1 more while the
  // step is 1 or more, a loss −1 step and −1 rung more after a loss, a draw nothing; the step ×0.6 when the result turns,
  // ×1.5 after three wins; clamped to the ladder)
  const plain = { r: 1, bl: 1, dec: 1, big: true }, clean = { r: 1, bl: 0, dec: 1, big: true }, loss = { r: -1, bl: 2, dec: 3 };
  const steps = [
    [plain, { lv: 1, step: 2, dir: 1, wins: 1 }, 0, 'a win, a blunder in it: half the step'],
    [clean, { lv: 3, step: 2, dir: 1, wins: 2 }, 0, 'a clean win: a rung more'],
    [loss, { lv: 1.8, step: 1.2, dir: -1, wins: 0 }, 1, 'a loss: the result turned, the step ×0.6, down a step'],
    [loss, { lv: 0, step: 1.2, dir: -1, wins: 0 }, 2, 'a loss after a loss: a step and a rung more, at the floor'],
    [{ r: 0, bl: 0, dec: 0 }, { lv: 0, step: 1.2, dir: -1, wins: 0 }, 0, 'a draw: nothing moves, the run of losses is broken'],
    [clean, { lv: 0.36, step: 0.72, dir: 1, wins: 1 }, 0, 'a clean win with a step under 1: no rung more'],
    [{ r: 1, bl: 0, dec: 0, big: true }, { lv: 0.72, step: 0.72, dir: 1, wins: 2 }, 0, 'a win with no moment for a blunder: not clean'],
    [clean, { lv: 2.26, step: 1.08, dir: 1, wins: 0 }, 0, 'a third win in a row: the step ×1.5, and clean again'],
    [{ r: 1, bl: 0, dec: 2, big: false }, { lv: 2.8, step: 1.08, dir: 1, wins: 1 }, 0, 'memory, most of the pairs not his: not clean'],
    [loss, { lv: 2.152, step: 0.648, dir: -1, wins: 0 }, 1, 'a loss after a win: one step down, no more'],
  ];
  const m = LD.fresh(), got = [];
  let firsts = 0;
  steps.forEach(([g, want, streak, what], i) => {
    const before = m.lo, first = m.childFirst;
    M.end(m, g, M.rung(m), 1000 + i);
    if (m.childFirst !== first) firsts++;
    got.push({ what, lo: m.lo, streak: m.streak, ok: same(m.lo, want) && m.streak === streak && m.lo !== before && m.t === 1000 + i });
  });
  const none = LD.fresh(); M.end(none, { r: 1, bl: 0, dec: 0, big: true }, 0); // (a win with no moment for a blunder, at a 2-rung step: half a step)
  check('ladder: a run of games moves his level as worked out by hand (half a step up, a rung more for a clean win while the step is 1 or more, a step down and a rung more for a loss after a loss, a draw nothing; the step shrinks when the result turns and grows after three wins); who starts turns every game; each game a new lo (a copy taken before stays as it was)',
    got.every((x) => x.ok) && firsts === steps.length && m.won === 6 && m.lost === 3 && m.tied === 1 && m.left === 0 && none.lo.lv === 1, { bad: got.filter((x) => !x.ok), none: none.lo });

  // more by hand, each pinning one number from the side the run above does not: a win breaks a run of losses as a draw
  // does (a loss, a win, a loss: the second loss one step only); three wins in a row while the step is still 2 keep it at
  // 2 (at most STEP0); a loss after a loss at tic-tac-toe and connect four is one rung more, not two
  const seq = (lad, lo, streak, games) => { const x = LD.fresh(); x.lo = lo; x.streak = streak; return games.map((g) => { lad.end(x, g, lad.rung(x), 1); return { lo: x.lo, streak: x.streak }; }); };
  const lwl = seq(M, { lv: 6, step: 1, dir: 1, wins: 0 }, 0, [loss, plain, loss]);
  const www = seq(M, { lv: 0, step: 2, dir: 0, wins: 0 }, 0, [plain, plain, plain]);
  const dd = ['ttt', 'connect4'].map((id) => seq(LD.ladder(id), { lv: 6, step: 1, dir: -1, wins: 0 }, 1, [loss])[0]);
  check('ladder: a loss, a win, a loss (no draw between): the win broke the run, the second loss is one step down (6 − 0.6 → 5.4; the step ×0.6 but at least ½: + 0.25 → 5.65; − 0.5 → 5.15); three plain wins from the floor at a 2-rung step: 1, 2, 3, the step still 2 (it grows ×1.5 but never past 2); a loss after a loss at tic-tac-toe and at connect four, step 1: 6 → 4 (a rung more, one)',
    same(lwl.map((x) => [x.lo.lv, x.lo.step, x.streak]), [[5.4, 0.6, 1], [5.65, 0.5, 0], [5.15, 0.5, 1]]) && same(www.map((x) => x.lo), [{ lv: 1, step: 2, dir: 1, wins: 1 }, { lv: 2, step: 2, dir: 1, wins: 2 }, { lv: 3, step: 2, dir: 1, wins: 0 }])
      && dd.every((x) => same(x.lo, { lv: 4, step: 1, dir: -1, wins: 0 }) && x.streak === 2) && LD.DOWN2.ttt === 1 && LD.DOWN2.connect4 === 1 && LD.DOWN2.memory === 1,
    { lwl, www, dd });

  // his winning move is no decision (review of #189 step 4: every win was clean by it): a game whose only moment was his
  // winning move is a plain win (half a step), one with a block he made on the way a clean one (a rung more); played here
  // on the boards, his blunders counted by the bots' blunders() as the table counts them
  const tttHis = (moves) => { const b = Array(9).fill(null), h = { bl: 0, dec: 0 }; moves.forEach(([i, who]) => { if (who === 0) { const q = TB.blunders(b, i); h.bl += q.bl; h.dec += q.dec; } b[i] = who; }); return { r: TB.result(b), ...h }; };
  const c4His = (moves) => { const b = CB.fresh(), h = { bl: 0, dec: 0 }; moves.forEach(([c, who]) => { if (who === 0) { const q = CB.blunders(b, c); h.bl += q.bl; h.dec += q.dec; } b[CB.landing(b, c) * CB.COLS + c] = who; }); return { r: CB.result(b), ...h }; };
  const T = LD.ladder('ttt'), up = (lad, g) => { const x = LD.fresh(); lad.end(x, g, 0, 1); return x.lo.lv; };
  const tA = tttHis([[0, 0], [5, 1], [1, 0], [7, 1], [2, 0]]); // (his row 0 1 2; it never had two in a line)
  const tB = tttHis([[0, 0], [4, 1], [1, 0], [2, 1], [6, 0], [8, 1], [3, 0]]); // (it blocks 2, he blocks its diagonal at 6, then his column 0 3 6)
  const cA = c4His([[0, 0], [6, 1], [0, 0], [6, 1], [0, 0], [5, 1], [0, 0]]); // (his tower)
  const cB = c4His([[0, 0], [6, 1], [0, 0], [6, 1], [1, 0], [6, 1], [6, 0], [2, 1], [0, 0], [2, 1], [0, 0]]); // (he caps its tower, then his own)
  check('ladder: a win where his only moment was the winning move itself is not clean (half a step: rung 1 from the floor); with a block he made on the way it is (rung 2) — tic-tac-toe and connect four, played on the boards',
    tA.r === 1 && tA.dec === 0 && tA.bl === 0 && up(T, tA) === 1 && tB.r === 1 && tB.dec === 1 && tB.bl === 0 && up(T, tB) === 2
      && cA.r === 1 && cA.dec === 0 && up(C, cA) === 1 && cB.r === 1 && cB.dec === 1 && cB.bl === 0 && up(C, cB) === 2,
    { tA, tB, cA, cB });

  // the endings the level rule holds (table.js _level: the friend's step won it, called away, the wrong game, bored) and a
  // game he left: counted, who starts turns, the level does not move; left while behind: a loss
  const at = (lv) => { const r = LD.fresh(); r.lo = { lv, step: 1, dir: 1, wins: 1 }; r.streak = 1; return r; };
  const cases = [
    ['held win', { r: 1, hold: true, bl: 0, dec: 3 }, (a, b) => same(a.lo, b.lo) && a.won === 1 && a.streak === 1],
    ['held loss', { r: -1, hold: true }, (a, b) => same(a.lo, b.lo) && a.lost === 1 && a.streak === 1],
    ['held, left', { r: -1, hold: true, left: true }, (a, b) => same(a.lo, b.lo) && a.left === 1 && a.lost === 0],
    ['left ahead', { r: 1, left: true, bl: 0, dec: 2 }, (a, b) => same(a.lo, b.lo) && a.left === 1 && a.won === 0],
    ['left even', { r: 0, left: true }, (a, b) => same(a.lo, b.lo) && a.left === 1 && a.tied === 0],
    ['left behind', { r: -1, left: true }, (a) => a.lo.lv === 3.4 && a.lo.step === 0.6 && a.left === 1 && a.lost === 1 && a.streak === 2], // (5 − 0.6 − 1: the result turned, a loss after a loss)
  ];
  const held = cases.map(([what, g, ok]) => { const a = at(5), b = JSON.parse(JSON.stringify(a)); M.end(a, g, 5, 1); return { what, ok: ok(a, b) && a.childFirst === !b.childFirst && a.last === 5, lo: a.lo }; });
  check('ladder: an ending the level rule holds (the friend\'s step won it, called away, the wrong game, bored) is counted and who starts turns, but his level does not move; a game left while not behind moves nothing either; left while behind: a loss',
    held.every((x) => x.ok), held.filter((x) => !x.ok));

  // the clamps; connect four the same steps; the rung is his level rounded
  const top = LD.fresh(); top.lo = { lv: 11.8, step: 2, dir: 1, wins: 0 }; C.end(top, clean, 12, 1);
  const r = (lv) => C.rung({ lo: { lv } });
  check('ladder: his level stays on the ladder (connect four: at most 12, at least 0); the rung is his level rounded',
    top.lo.lv === 12 && r(2.49) === 2 && r(2.5) === 3 && r(-3) === 0 && r(40) === 12 && r(NaN) === 0 && C.rung(undefined) === 0, { top: top.lo });

  // what a save holds: kept when it is a level, cleaned when odd, an old record starts fresh (its counts kept)
  const old = M.clean({ s: 0.6, step: 0.1, pairs: 7, won: 4, lost: 3, tied: 1, left: 2, childFirst: false, streak: 2 });
  const odd = M.clean({ v: 2, lo: { lv: Infinity, step: -1, dir: 'up', wins: 7.4 }, t: NaN, last: 99, streak: -2, won: '5', lost: 1e9, childFirst: 0 });
  const v2 = { v: 2, lo: { lv: 6.25, step: 0.72, dir: -1, wins: 1 }, t: 123, last: 6, streak: 1, won: 9, lost: 4, tied: 2, left: 1, childFirst: false };
  check('ladder: a record from before the ladder ({ s, pairs, … }) starts at the floor with a 2-rung step, its counts and who starts kept; odd values are pulled into range or become the floor\'s; a level kept as it is, and cleaning twice changes nothing',
    same(old.lo, { lv: 0, step: 2, dir: 0, wins: 0 }) && old.won === 4 && old.lost === 3 && old.left === 2 && old.childFirst === false && old.streak === 0 && !('s' in old) && !('pairs' in old)
      && same(odd.lo, { lv: 0, step: 0.5, dir: 0, wins: 2 }) && odd.t === null && odd.last === 13 && odd.streak === 0 && odd.won === 0 && odd.lost === 1e6 && odd.childFirst === true
      && M.clean({ v: 1, lo: { lv: 5, step: 1 } }).lo.lv === 0 && same(M.clean(v2), v2) && same(M.clean(M.clean(odd)), odd) && same(M.clean(null), LD.fresh()) && same(M.clean([1, 2]), LD.fresh()),
    { old, odd });
}

// ================================================================== 2. the ladders, with players
const RUNS = Math.round(400 * SEEDS / 3), C4RUNS = Math.round(150 * SEEDS / 3), GAMES = 30;
/** One game at `rung` for a player: { r, bl, dec, big, score? } (demo: memory's first game in his park, its lesson's pair set aside). */
function play(id, P, rung, hisFirst, rnd, demo = false) {
  if (id === 'memory') { const x = L.memGame(P, rung, hisFirst, rnd, null, undefined, demo); return { r: x.r, bl: x.his.bl, dec: x.his.dec, big: x.big, score: x.score }; }
  if (id === 'ttt') { const x = L.tttGame(P, rung, hisFirst, rnd); return { r: x.r, bl: x.his.bl, dec: x.his.dec }; }
  let t = 0; const x = L.c4Game(P, rung, hisFirst, rnd, { now: () => (t += 0.05), his: true }); // (the top rung's clock: 0.05 ms a look)
  return { r: x.r, bl: x.his.bl, dec: x.his.dec };
}
/** `runs` new parks, 30 games each, through the ladder (opts.down2: another step down, for the counter-check). */
function runs(id, P, n, seed, opts = {}) {
  const lad = LD.ladder(id), rnd = L.rng(seed), down2 = opts.down2 ?? lad.down2;
  const out = { g1: 0, first3: 0, late: 0, lateN: 0, run4: 0, zero: 0, zeroN: 0, zeroAll: 0, all: 0, hisFirst: 0, after5: [], last10: [], firstLoss: [], winRun: [] };
  for (let k = 0; k < n; k++) {
    const m = LD.fresh();
    let lr = 0, worst = 0, rs = 0, fl = GAMES + 1, wr = 0, bw = 0;
    for (let i = 0; i < GAMES; i++) {
      const demo = id === 'memory' && i === 0; // (his first game of memory in his park: the dinosaur shows a pair first, as the table does; it "starts", the next game is his)
      if (demo) m.childFirst = false;
      if (m.childFirst) out.hisFirst++;
      const rung = lad.rung(m), g = play(id, P, rung, m.childFirst, rnd, demo), pts = L.pts(g.r);
      out.all++; if (g.score && g.r < 0 && g.score[0] === 0) out.zeroAll++;
      if (g.r < 0 && fl > GAMES) fl = i + 1;
      wr = g.r > 0 ? wr + 1 : 0; if (i >= 3) bw = Math.max(bw, wr); // (the wins in a row past his first three, the run that reaches them counted whole)
      LD.end(m, g, rung, null, { top: lad.top, down2 });
      if (i === 0) out.g1 += pts;
      if (i < 3) out.first3 += pts / 3;
      if (i >= 10) { out.late += pts; out.lateN++; }
      if (i < 10 && g.score) { out.zeroN++; if (g.r < 0 && g.score[0] === 0) out.zero++; }
      if (i === 4) out.after5.push(m.lo.lv);
      if (i >= 20) rs += rung / 10;
      lr = g.r < 0 ? lr + 1 : 0; worst = Math.max(worst, lr);
    }
    if (worst >= 4) out.run4++;
    out.last10.push(rs); out.firstLoss.push(fl); out.winRun.push(bw);
  }
  const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  return { g1: out.g1 / n, first3: out.first3 / n, late: out.late / out.lateN, run4: out.run4 / n, zero: out.zeroN ? out.zero / out.zeroN : null, zeroAll: out.zeroAll / out.all, hisFirst: out.hisFirst / out.all,
    after5: med(out.after5), rung: +med(out.last10).toFixed(1), firstLoss: med(out.firstLoss), winRun: med(out.winRun) };
}
const KIDS = { memory: L.MEM_KIDS, ttt: L.TTT_KIDS, connect4: L.C4_KIDS };
const CHILD = { memory: ['toddler (3)', 'older toddler (4)', 'child (6)'], ttt: ['toddler (3)', 'older toddler (4)', 'child (6)'], connect4: ['toddler (3)', 'older toddler (4)', 'child (6)'] };
const ADULT = { memory: 'sharp adult', ttt: 'sharp adult', connect4: 'adult' };
const res = {};
for (const id of ['memory', 'ttt', 'connect4']) {
  res[id] = {};
  for (const name of [...CHILD[id], ADULT[id]]) res[id][name] = runs(id, KIDS[id][name], id === 'connect4' ? C4RUNS : RUNS, 7000 + name.length * 31 + id.length);
  console.log(`  --  ${id}, 30 games a park (${id === 'connect4' ? C4RUNS : RUNS} parks): ${Object.entries(res[id]).map(([k, v]) => `${k}: first game ${pc(v.g1)} %, first three ${pc(v.first3)} %, games 11–30 ${pc(v.late)} %, 4+ losses in a row ${pc(v.run4)} % of parks, his first loss in game ${v.firstLoss} and his longest wins in a row ${v.winRun} (medians), his rung (games 21–30) ${v.rung}, after 5 games ${v.after5.toFixed(1)}`).join('; ')}`);
}
const T3 = (id) => res[id]['toddler (3)'], kids = (id) => CHILD[id].map((k) => res[id][k]);
check('ladder, the first games (owner, answer 3: obvious that he can win): a first-time toddler (the weakest model) wins his first game clearly in every game (memory at least 65 %, tic-tac-toe and connect four 85 %), and his first three at least 55 %; an older toddler his first three at least 70 %',
  pc(T3('memory').g1) >= 65 && pc(T3('ttt').g1) >= 85 && pc(T3('connect4').g1) >= 85 && ['memory', 'ttt', 'connect4'].every((id) => pc(T3(id).first3) >= 55 && pc(res[id]['older toddler (4)'].first3) >= 70),
  Object.fromEntries(Object.entries(res).map(([id, r]) => [id, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [pc(v.g1), pc(v.first3)]]))])));
check('ladder, his level: every child settles where he wins about two in three (games 11–30: 55–80 % of his points, a draw half) in every game',
  ['memory', 'ttt', 'connect4'].every((id) => kids(id).every((v) => v.late >= 0.55 && v.late <= 0.8)),
  Object.fromEntries(Object.entries(res).map(([id, r]) => [id, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, pc(v.late)]))])));
check('ladder, runs of losses (the owner\'s rule: losses in a row at most 3 for 9 in 10 children): an older toddler and a child lose 4 in a row in at most 1 park in 10 in every game, the toddler at tic-tac-toe and connect four too (memory\'s toddler at the floor: printed, levels.md §8.6)',
  ['memory', 'ttt', 'connect4'].every((id) => ['older toddler (4)', 'child (6)'].every((k) => res[id][k].run4 <= 0.1)) && T3('ttt').run4 <= 0.1 && T3('connect4').run4 <= 0.1,
  Object.fromEntries(Object.entries(res).map(([id, r]) => [id, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, pc(v.run4)]))])));
check('ladder, the other way round (the owner\'s rule: not always winning before he loses sometimes): every child loses his first game by game 8 and wins at most 6 in a row (medians: his first loss, his longest run of wins past his first three games) in every game; he starts half his games',
  ['memory', 'ttt', 'connect4'].every((id) => kids(id).every((v) => v.firstLoss <= 8 && v.winRun <= 6 && Math.abs(v.hisFirst - 0.5) < 0.05)),
  Object.fromEntries(Object.entries(res).map(([id, r]) => [id, Object.fromEntries(CHILD[id].map((k) => [k, { firstLoss: r[k].firstLoss, winRun: r[k].winRun, hisFirst: pc(r[k].hisFirst) }]))])));
check('ladder, memory: a game lost with no pair of his own (he went home with nothing) is rare, under 3 % of the games of every child',
  kids('memory').every((v) => v.zeroAll < 0.03), Object.fromEntries(CHILD.memory.map((k) => [k, +(100 * res.memory[k].zeroAll).toFixed(1)])));
// (tic-tac-toe's easy rungs make no line he has to block, and his winning move is no moment for a blunder: his first wins
// there are plain, half a step each, so the sharp grown-up is at rung 5 after 5 games; at memory and connect four 6)
check('ladder, a grown-up climbs fast (clean wins: a rung more): after 5 games a sharp grown-up is at rung 6 or more of memory, 5 or more of tic-tac-toe (its easy rungs give him nothing to block), a grown-up at rung 6 or more of connect four; and he settles above every child, the sharp one in the top third',
  ['memory', 'ttt', 'connect4'].every((id) => res[id][ADULT[id]].after5 >= (id === 'ttt' ? 5 : 6) && res[id][ADULT[id]].rung >= res[id]['child (6)'].rung + 1.5) && ['memory', 'ttt'].every((id) => res[id][ADULT[id]].rung >= LD.TOPS[id] * 0.67),
  Object.fromEntries(Object.entries(res).map(([id, r]) => [id, { after5: r[ADULT[id]].after5, rung: r[ADULT[id]].rung, child: r['child (6)'].rung }])));
console.log(`  --  memory, a game lost with no pair of his own: in his first 10 games toddler ${pc(T3('memory').zero)} %, older toddler ${pc(res.memory['older toddler (4)'].zero)} %; in all 30 ${CHILD.memory.map((k) => `${k} ${(100 * res.memory[k].zeroAll).toFixed(1)} %`).join(', ')}`);

// connect four: the quicker way down, against the child of the old connect4-opponent test (his four and his blocks with
// chance q, else a column at random). With it, 4 losses in a row at most about 1 time in 20; without (the same seed,
// down2 0), clearly more often: the rule is what keeps the run short
{
  const q = (x) => ({ win: { v: x, h: x, d: x }, block: { v: x, h: x, d: x } });
  const n = Math.round(400 * SEEDS / 3), w = runs('connect4', q(0.3), n, 4300), wo = runs('connect4', q(0.3), n, 4300, { down2: 0 });
  console.log(`  --  connect four, a child at q 0.3 (${n} parks of 30 games): 4+ losses in a row in ${pc(w.run4)} % of parks (without the rung more: ${pc(wo.run4)} %); first three ${pc(w.first3)} %, games 11–30 ${pc(w.late)} %`);
  check('ladder, connect four (no draws to break a run): a child at q 0.3 loses 4 in a row in at most about 1 park in 20 (≤ 7 %); without the rung more after a loss after a loss, clearly more often (≥ 8 %)',
    w.run4 <= 0.07 && wo.run4 >= 0.08 && w.first3 >= 0.6, { with: pc(w.run4), without: pc(wo.run4), first3: pc(w.first3) });
}
if (HEAVY) {
  const v = runs('connect4', L.C4_KIDS['strong adult'], 20, 99);
  console.log(`  --  connect four, the strong grown-up (20 parks): after 5 games rung ${v.after5.toFixed(1)}, games 21–30 at rung ${v.rung}, his points ${pc(v.late)} %`);
  check('ladder, connect four: the strong grown-up climbs to the top rungs (rung 9 or more in games 21–30)', v.rung >= 9, v);
}
