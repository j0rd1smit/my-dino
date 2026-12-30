// The three opponents in the real game (#189 step 4): memory, tic-tac-toe and connect four played at the table through
// their plugins, at rungs from the floor to the top, against a child tapping at random (seeded), every move of the
// dinosaur watched through the plugin's `think`. Checks: its never-rules hold in the game as in the pure checks
// (levels.md §1.1, read by the test: lib-bots.mjs memRules, c4Rules; tic-tac-toe takes a win in one); memory's mind has
// seen every card turned, his and its own, with the turn it was up (the table's own record of it, seenAt); the rung it
// plays is his record's; his blunders reach the ladder as the test counts them on the board before each tap of his, and
// the friend's step (the hint ladder's last rung) is never his; connect four's search runs in slices from the frame loop
// (one a frame, 8 ms and at most one plain search past it, on a clock of positions: 1000 a ms, and a tablet ten times
// slower), the top rung drops 0.6 s after its "hmm", a longer search shows its thinking face again; its end through the
// level rule holds as memory's and tic-tac-toe's do (level-rule.test.mjs). A new lab park per seed. About 20 s.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import * as L from './lib-bots.mjs';
hushConsole();
const MB = await import('../../src/dino/memory-bot.js');
const TB = await import('../../src/dino/ttt-bot.js');
const CB = await import('../../src/dino/c4-bot.js');
const MEM = (await import('../../src/scenes/games/memory.js')).default;
const TTT = (await import('../../src/scenes/games/ttt.js')).default;
const C4 = (await import('../../src/scenes/games/connect4.js')).default;
const LD = await import('../../src/dino/ladder.js');
const PARAMS = 'try=games&calm=weather,games&still=0';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, win, clock, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map(); // (node draws nothing: one blank picture per call)
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const ev = (type, el, id = 7) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const tap = (el, id = 7) => { if (!el) return false; ev('pointerdown', el, id); clock.t += 80; ev('pointerup', el, id); return true; };
  const ok = G.openTable(G.actors.find((a) => a.data.id === 1), 'park');
  if (ok) await H.untilAsync(() => G.table.state.all.includes('connect4'), 10);
  if (ok) { G.table.palmUntil = 0; G.save.learn ??= {}; G.save.learn.card = 9; G.save.learn.square = 9; } // (no first-time hands)
  return { ...H, ev, tap, T: ok ? G.table : null };
}
/** His record at rung `lv` (dino/ladder.js), who starts as asked. */
const atRung = (G, k, lv, childFirst) => { G.save.games[k] = { v: 2, lo: { lv, step: 1, dir: 0, wins: 0 }, t: null, last: null, streak: 0, won: 0, lost: 0, tied: 0, left: 0, childFirst }; };
const his = (T, k) => T.kind === k && T.turn === 0 && !T.busy && T.root.dataset.phase === k;
const over = (T, k) => T.kind !== k || T.root.dataset.phase !== k;

const mem = { games: 0, turns: 0, mind: [], rung: [], friend: 0, T: L.memTally() }, ttt = { games: 0, moves: 0, wins: 0, missed: 0, bad: 0, rung: [], work: 0, slice: 0, slices: 0, waited: 0, its: 0, afterWait: 0, badMarks: [] };
// its looks that give a square away (table.js _mood: the eye flick, the nervous darts), in every game played below, and
// asked for directly at the floor and the top of each ladder
const tells = { seen: [], asked: [] };
const TELLS = { memory: 7, ttt: 5, connect4: 7 }; // (the last rung that tells: the lower 60 % of each ladder, emotions.md rule 5)
// his blunders as the game hands them to the ladder (endGame's T.g.his, summed), and as the test counts them on the board
// before each tap of his (memory: lib-bots memRules on the table's seenAt, a window of two turns; tic-tac-toe: the lines
// read here; connect four: the bot's own blunders(), the wiring only)
const HIS = Object.fromEntries(['memory', 'ttt', 'connect4'].map((k) => [k, { game: { bl: 0, dec: 0 }, test: { bl: 0, dec: 0 }, moves: 0, off: [] }]));
const ENDS = [MEM, TTT, C4].map((P) => [P, P.endGame]);
for (const [P, end] of ENDS) {
  P.endGame = (m, r, o, T) => { const h = T.g?.his; if (h) { HIS[P.id].game.bl += h.bl; HIS[P.id].game.dec += h.dec; } return end(m, r, o, T); };
}
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winsAt = (b, who) => [...new Set(LINES.filter((l) => l.filter((i) => b[i] === who).length === 2 && l.some((i) => b[i] == null)).map((l) => l.find((i) => b[i] == null)))];
/** His one move: what the game added to his blunders, against the test's count for it (move by move, not only the sums). */
const move = (H, g, h0, q) => { H.moves++; if (g.his.bl - h0.bl !== q.bl || g.his.dec - h0.dec !== q.dec) H.off.push({ got: [g.his.bl - h0.bl, g.his.dec - h0.dec], want: [q.bl, q.dec] }); };
// (his winning move is no decision: it ends the game, so every won game would have one)
const tttHis = (b, i) => { const w = winsAt(b, 0), k = winsAt(b, 1); return { bl: +((w.length && !w.includes(i)) || (!w.length && k.length && !(k.length === 1 && k[0] === i))), dec: +(!w.includes(i) && (w.length > 0 || k.length > 0)) }; };
const c4 = { games: 0, T: { vh: 0, vhMissed: 0, tower: 0, towerMissed: 0, early: 0, earlyMissed: 0, bad: 0 }, rung: [], perFrame: 0, worst: { 1000: 0, 100: 0, pose: 0 }, steps: 0, top: { 1000: [], 100: [], pose: [] }, drop: { 1000: [], 100: [], pose: [] }, past: { 1000: 0, 100: 0, pose: 0 }, held: [] };
for (const seed of seeds()) {
  const H = await lab(seed), { G, T, step, until, tap } = H;
  if (!T) { mem.mind.push({ seed, missing: 'table' }); continue; }
  let z = 7 + seed * 104729; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  const mood = T._mood;
  T._mood = function (name, els = []) { const o = mood.call(this, name, els); if (name && els.length) tells.seen.push({ k: this.kind, rung: this.g?.rung, name, flicks: this.dart?.flicks ?? 0 }); return o; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  // ---------------------------------------------------------------- memory
  const think = MEM.think;
  MEM.think = (g, M, rung, r) => {
    if (rung !== T.g.rung || M !== T.g.M) mem.wrong = (mem.wrong ?? 0) + 1;
    const t = g.turn, seenAt = T.g.seenAt.map((x) => (x < 0 ? -1 : x)), D = g.faces.map((_, i) => i).filter((i) => !g.gone[i]);
    // (its mind as the table showed it the cards: the turn each was last up is the table's own record)
    if (M.at.some((x, i) => x !== seenAt[i])) mem.mind.push({ seed, rung, t, at: [...M.at], seenAt });
    const [a, b] = think(g, M, rung, r);
    const last = D.filter((i) => seenAt[i] === t - 1);
    L.memRules({ faces: g.faces, gone: g.gone, turn: t }, seenAt, last.length === 2 ? last : [], a, b, MB.MEM_RUNGS[rung].sure, mem.T);
    return [a, b];
  };
  try {
    for (const [lv, first] of [[0, true], [1, false], [2, true], [6, false], [9, true], [13, false]]) {
      atRung(G, 'memory', lv, first);
      until(() => T.root.dataset.phase === 'menu', 30); step(0.3); T.palmUntil = 0;
      T.start('memory'); step(0.3);
      mem.rung.push(T.g.rung === lv);
      for (let k = 0; k < 400 && !over(T, 'memory'); k++) {
        if (!until(() => over(T, 'memory') || his(T, 'memory'), 150) || over(T, 'memory')) break; // (its run of pairs at the top: a minute and more)
        const down = T.g.faces.map((_, i) => i).filter((i) => !T.g.gone[i]);
        // (the friend's step, the hint ladder's last rung, once a game in the endgame, every card seen: a moment for a
        // blunder, but the friend's turn is not his and counts nothing)
        if (down.length <= 4 && down.every((i) => T.g.seenAt[i] >= 0) && T.g.helped !== true && MEM.help(T)) {
          T.g.helped = true; mem.friend++;
          until(() => over(T, 'memory') || T.busy, 5); until(() => over(T, 'memory') || !T.g.up.length, 10);
          continue;
        }
        const a = pick(down), b = pick(down.filter((i) => i !== a));
        const t = L.memTally(), g = T.g, seenAt = g.seenAt.map((x) => (x < 0 ? -1 : x));
        if (down.length > 2) L.memRules({ faces: g.faces, gone: g.gone, turn: g.turnNo }, seenAt, [], a, b, 2, t); // (the last two cards: no choice)
        HIS.memory.test.bl += t.n1_2 + t.n2; HIS.memory.test.dec += t.n1_2o + t.n2o;
        const h0 = { ...g.his };
        tap(T.g.cards[a]); tap(T.g.cards[b]);
        until(() => over(T, 'memory') || T.busy, 5);
        move(HIS.memory, g, h0, { bl: t.n1_2 + t.n2, dec: t.n1_2o + t.n2o });
      }
      if (until(() => T.root.dataset.phase === 'menu', 40)) mem.games++; else mem.stuck = { seed, lv, phase: T.root.dataset.phase, turn: T.turn, busy: T.busy, gone: T.g?.gone.filter(Boolean).length, up: T.g?.up };
    }
  } finally { MEM.think = think; }

  // ---------------------------------------------------------------- tic-tac-toe
  const tthink = TTT.think;
  TTT.think = (b, rung, r) => {
    if (rung !== T.g.rung) ttt.wrong = (ttt.wrong ?? 0) + 1;
    const w0 = TB.worked(), i = tthink(b, rung, r), w = TB.wins(b, 1);
    ttt.work = Math.max(ttt.work, TB.worked() - w0); // (its move itself: a lookup, the work done ahead in slices)
    ttt.moves++;
    if (b[i] != null || !(i >= 0 && i < 9)) ttt.bad++;
    if (w.length) { ttt.wins++; if (!w.some((x) => x.i === i)) ttt.missed++; }
    return i;
  };
  // (the work for its next move, one slice a frame from the table's tick: the most in one; its move waiting for it)
  const ttick = TTT.tick, tturn = TTT.dinoTurn, tmark = TTT.mark, lastMark = new WeakMap(), waitedIn = new WeakSet();
  TTT.tick = (T2, dt) => { const w0 = TB.worked(), o = ttick(T2, dt), d = TB.worked() - w0; ttt.slice = Math.max(ttt.slice, d); if (d) ttt.slices++; return o; };
  TTT.dinoTurn = (T2) => { const o = tturn(T2); if (T2.g?.wait) { ttt.waited++; waitedIn.add(T2.g); } return o; };
  // (its marks as they land: on an empty square, on its turn, one a turn (the mark before it his, or none yet); a move that
  // waited for its work too)
  TTT.mark = (T2, i, who, friend) => {
    const g = T2.g;
    if (who === 1 && g) {
      ttt.its++; if (waitedIn.has(g)) ttt.afterWait++;
      if (g.b[i] != null || T2.turn !== 1 || lastMark.get(g) === 1) ttt.badMarks.push({ i, was: g.b[i], turn: T2.turn, last: lastMark.get(g), rung: g.rung });
    }
    if (g) lastMark.set(g, who);
    return tmark(T2, i, who, friend);
  };
  try {
    // (rung 8 with slices of 5 positions: the work for its move is not done when its turn comes, so the move waits)
    for (const [lv, first, work] of [[0, true], [3, false], [6, true], [8, true, 5], [9, false]]) {
      atRung(G, 'ttt', lv, first);
      until(() => T.root.dataset.phase === 'menu', 30); step(0.3); T.palmUntil = 0;
      TTT.work = work ?? TB.WORK;
      T.start('ttt'); step(0.3);
      ttt.rung.push(T.g.rung === lv);
      for (let k = 0; k < 9 && !over(T, 'ttt'); k++) {
        if (!until(() => over(T, 'ttt') || his(T, 'ttt'), 30) || over(T, 'ttt')) break;
        const n0 = T.g.b.filter((x) => x != null).length;
        if (tttHis(T.g.b, -1).dec && !T.g.helped && TTT.help(T)) { // (the friend's step at a moment for a blunder: not his, counts nothing)
          T.g.helped = true; ttt.friend = (ttt.friend ?? 0) + 1;
          until(() => over(T, 'ttt') || T.g.b.filter((x) => x != null).length > n0, 10);
          continue;
        }
        if (lv === 0 || lv === 9) { // (the work during his turn: when it is done, its move after any square of his is a lookup)
          until(() => over(T, 'ttt') || T.g.ready?.done, 10);
          for (const j of T.g.b.map((x, k2) => (x == null ? k2 : -1)).filter((k2) => k2 >= 0)) {
            const c = T.g.b.slice(); c[j] = 0;
            if (TB.over(c)) continue;
            const w0 = TB.worked(); TB.move(c, lv, () => 0.5); ttt.ahead = Math.max(ttt.ahead ?? 0, TB.worked() - w0); ttt.aheadN = (ttt.aheadN ?? 0) + 1;
          }
        }
        const i = pick(T.g.b.map((x, j) => (x == null ? j : -1)).filter((j) => j >= 0)), q = tttHis(T.g.b, i);
        HIS.ttt.test.bl += q.bl; HIS.ttt.test.dec += q.dec;
        const g = T.g, h0 = { ...g.his };
        tap(T.g.cells[i]);
        move(HIS.ttt, g, h0, q);
      }
      if (until(() => T.root.dataset.phase === 'menu', 30)) ttt.games++;
    }
  } finally { TTT.think = tthink; TTT.tick = ttick; TTT.dinoTurn = tturn; TTT.mark = tmark; TTT.work = TB.WORK; }

  // ---------------------------------------------------------------- connect four
  // (its search on a clock of 1000 positions a ms within a frame, the frame's own time between frames: a machine of that
  // speed; at most one next() a frame, and the work in each)
  const cthink = C4.think, ctick = C4.tick;
  let turn0 = null, lastG = null, seen = 0, RATE = 1000, goAt = null, goOf = null;
  C4.think = (b, rung, r, opts) => {
    const d = b.filter((x) => x === 0).length - b.filter((x) => x === 1).length; // (its turn: as many counters as his, or one fewer when he started)
    if (rung !== T.g.rung || (d !== 0 && d !== 1)) c4.wrong = (c4.wrong ?? 0) + 1;
    const stats = {};
    let base = 0, pt = -1, lastT = null;
    const now = () => { const t = performance.now(), k = stats.S?.nodes ?? 0; if (t !== pt) { pt = t; base = k; } return t + (k - base) / RATE; };
    const pose = function* () { for (let i = 0; i < 150; i++) yield; return [3, 2, 4, 1, 5, 0, 6].find((c) => b[35 + c] == null); }; // (a search of 2.5 s)
    const it = RATE === 'pose' ? pose() : cthink(b.slice(), rung, r, { ...opts, now, stats }), b0 = b.slice(), t0 = G.time;
    turn0 = t0;
    return {
      next() {
        if (lastT === G.time) c4.perFrame++;
        lastT = G.time;
        const k0 = stats.S?.nodes ?? 0, x = it.next(), d = (stats.S?.nodes ?? 0) - k0;
        c4.worst[RATE] = Math.max(c4.worst[RATE], d); c4.steps++;
        if (x.done) { if (RATE !== 'pose') L.c4Rules(b0, x.value, c4.T); if (rung === CB.TOP) c4.top[RATE].push(+(G.time - t0).toFixed(2)); }
        return x;
      },
    };
  };
  // (its counter down: the frame after, seen by the game's own tick; at the top rung, how long after its turn began)
  C4.tick = (T2, dt) => {
    const g = T2.g;
    if (g && g !== lastG) { lastG = g; seen = g.moves; }
    if (g?.think?.go && goOf !== g.think) { goOf = g.think; goAt = G.time; } // (its "hmm" is over: dinoTurn)
    if (g && g.moves !== seen) {
      if (g.lastWho === 1 && g.rung === CB.TOP && turn0 != null) c4.drop[RATE].push({ turn: +(G.time - turn0).toFixed(2), go: +(G.time - goAt).toFixed(2) });
      seen = g.moves;
    }
    const past = g?.think && g.think.go && g.think.col == null && G.time - goAt > 0.5, out = ctick(T2, dt);
    if (past && T2.actor?.emoteName === 'think' && T2.actor.emote) c4.past[RATE]++; // (thinking on past its "hmm", the table's own "hmm" over: its thinking face again)
    return out;
  };
  try {
    // (then the top rung on a tablet ten times slower, 100 positions a ms; and a search that takes 1.5 s, past its "hmm":
    // the thinking itself scripted, 90 frames)
    for (const [lv, first, rate] of [[0, true, 1000], [5, false, 1000], [9, true, 1000], [12, seed % 2 === 0, 1000], [12, seed % 2 === 1, 100], [12, true, 'pose']]) {
      atRung(G, 'connect4', lv, first); RATE = rate;
      until(() => T.root.dataset.phase === 'menu', 30); step(0.3); T.palmUntil = 0;
      T.start('connect4'); step(0.3);
      c4.rung.push(T.g.rung === lv);
      for (let k = 0; k < 30 && !over(T, 'connect4'); k++) {
        if (!until(() => over(T, 'connect4') || his(T, 'connect4'), 30) || over(T, 'connect4')) break;
        const n0 = T.g.moves, open = [0, 1, 2, 3, 4, 5, 6].filter((c) => T.g.b[35 + c] == null), c = pick(open);
        if (CB.blunders(T.g.b, -1).dec && !T.g.helped && C4.help(T)) { // (the friend's step at a moment for a blunder: not his, counts nothing)
          T.g.helped = true; c4.friend = (c4.friend ?? 0) + 1;
          until(() => over(T, 'connect4') || T.g.moves > n0, 10);
          continue;
        }
        const col = T.board.querySelector(`.c4col[data-c="${c}"]`), q = CB.blunders(T.g.b, c);
        HIS.connect4.test.bl += q.bl; HIS.connect4.test.dec += q.dec;
        const g = T.g, h0 = { ...g.his };
        H.ev('pointerdown', col); H.clock.t += 80; H.ev('pointerup', col);
        until(() => over(T, 'connect4') || T.g.moves > n0, 5);
        move(HIS.connect4, g, h0, q);
      }
      if (until(() => T.root.dataset.phase === 'menu', 30)) c4.games++;
    }
  } finally { C4.think = cthink; C4.tick = ctick; }
  // (connect four's end through the level rule, as level-rule.test.mjs checks memory and tic-tac-toe: won with the
  // friend's step in a game he was stuck in, his level holds; lost, it steps down)
  for (const r of [1, -1]) {
    until(() => T.root.dataset.phase === 'menu', 30); step(0.3); T.palmUntil = 0;
    G.save.games.connect4 = { v: 2, lo: { lv: 3, step: 1, dir: 0, wins: 0 }, t: null, last: null, streak: 0, won: 2, lost: 1, tied: 0, left: 0, childFirst: true };
    T.start('connect4'); step(0.3);
    const m0 = JSON.parse(JSON.stringify(G.save.games.connect4));
    Object.assign(T._sig, { helped: true, helpStruggled: true });
    const sig = T._level('finished', r), m = G.save.games.connect4;
    c4.held.push({ r, how: sig?.how, ok: sig?.how === 'struggled' && m.childFirst === !m0.childFirst && (r > 0 ? JSON.stringify(m.lo) === JSON.stringify(m0.lo) && m.won === 3 : m.lo.lv === 2 && m.lost === 2), lo: m.lo });
    T._stopPlugin?.(); T.showMenu();
  }
  // (its looks asked for directly on his first turn, at the floor, either side of the line and the top of each ladder:
  // eager, nervous, memory's gave)
  for (const [k, P] of [['memory', MEM], ['ttt', TTT], ['connect4', C4]]) {
    for (const lv of [0, TELLS[k], TELLS[k] + 1, LD.TOPS[k]]) {
      atRung(G, k, lv, true);
      until(() => T.root.dataset.phase === 'menu', 30); step(0.3); T.palmUntil = 0;
      T.start(k); step(0.3); until(() => his(T, k), 10);
      const elm = (k === 'memory' ? T.g.cards : k === 'ttt' ? T.g.cells : T.g.cols)[0], f = { k, lv, rung: T.g.rung, tells: P.tells(T.g.rung) };
      for (const kind of k === 'memory' ? ['eager', 'nervous', 'gave'] : ['eager', 'nervous']) { T.feel('calm'); T.feel(kind, elm); f[kind] = T.dart?.flicks ?? 0; }
      tells.asked.push(f);
      T._stopPlugin?.(); T.showMenu();
    }
  }
  T._mood = mood;
}
const n = seeds().length, MT = mem.T;
console.log(`  --  memory in the game: ${mem.games} games, ${MT.turns} turns of its: a pair face up in the last turn ${MT.n1_1o} times (missed ${MT.n1_1}), the last two turns (sure 2) ${MT.n1_2o} (${MT.n1_2}), the endgame ${MT.n2o} (${MT.n2}), a card it knew was wrong ${MT.n3}, the two just shown ${MT.n4}`);
check('the opponents in the game · memory, at rungs 0 to 13 against a child tapping at random: its never-rules hold (a pair face up in its sure window taken, the endgame taken, never a card it knows is wrong, never the two just shown); its mind has seen every card turned, his and its own, in the turn it was up (the table\'s own record); the rung is his record\'s',
  mem.games === 6 * n && MT.turns > 40 * n && MT.n1_1o >= 2 * n && MT.n1_1 === 0 && MT.n1_2 === 0 && MT.n2o > 0 && MT.n2 === 0 && MT.n3 === 0 && MT.n4 === 0 && MT.bad === 0 && !mem.mind.length && mem.rung.every(Boolean) && !mem.wrong && mem.friend >= n,
  { games: mem.games, stuck: mem.stuck, T: MT, mind: mem.mind.slice(0, 2), rung: mem.rung });
check(`the opponents in the game · tic-tac-toe, at rungs 0 to 9: it always takes a win in one; every move on a free square; the rung is his record's; the work for its moves is done ahead in slices from the frame loop (at most ${TB.WORK} positions and one small board's past it a frame: ${ttt.slice}), its move itself is a lookup (the first one after the module loads too: no search in one frame; the work during his turn covers every square he can take), and with slices too small to be done when its turn comes its move waits for them; every mark of its lands on an empty square, on its turn, one a turn (the moves that waited too)`,
  ttt.games === 5 * n && ttt.wins > 0 && ttt.missed === 0 && ttt.bad === 0 && ttt.rung.every(Boolean) && !ttt.wrong && ttt.friend >= 1
    && ttt.work === 0 && ttt.ahead === 0 && ttt.aheadN >= 10 * n && ttt.slices > 20 && ttt.slice > 0 && ttt.slice <= TB.WORK + 210 && ttt.waited >= 1 // (waited: the first seed, the memos cold)
    && ttt.its >= 10 * n && ttt.afterWait >= 1 && !ttt.badMarks.length, { ...ttt, badMarks: ttt.badMarks.slice(0, 5) });
// (the tells: on the lower 60 % of each ladder, ladder.js TELL; at the top the face alone)
const low = (x) => x.rung <= TELLS[x.k], floor = tells.asked.filter((x) => low(x)), tops = tells.asked.filter((x) => !low(x));
console.log(`  --  its looks: ${tells.seen.length} moods in the games (${tells.seen.filter((x) => x.flicks > 0).length} with a look), at rungs ${[...new Set(tells.seen.filter((x) => x.flicks > 0).map((x) => x.k + ' ' + x.rung))].join(', ')} with one, ${[...new Set(tells.seen.filter((x) => !x.flicks).map((x) => x.k + ' ' + x.rung))].join(', ')} without`);
check('the opponents in the game · its looks give a square away (an eye flick when it can win, darts when he can) on the lower 60 % of each ladder only (memory rungs 0–7, tic-tac-toe 0–5, connect four 0–7): asked for at the floor and the last rung of that a flick (memory\'s gave: darts), at the next rung and the top none (the face alone); in the games played the same',
  floor.length === 6 * n && tops.length === 6 * n && tells.asked.every((x) => x.rung === x.lv) && floor.every((x) => x.tells && x.eager === 1 && x.nervous > 1 && (x.k !== 'memory' || x.gave > 1))
    && tops.every((x) => !x.tells && x.eager === 0 && x.nervous === 0 && !x.gave)
    && tells.seen.every((x) => (x.flicks > 0) === low(x)) && tells.seen.some((x) => x.flicks > 0 && x.k === 'ttt') && tells.seen.some((x) => x.flicks > 0 && x.k === 'connect4') && tells.seen.some((x) => !x.flicks),
  { asked: tells.asked, seen: tells.seen.filter((x) => (x.flicks > 0) !== low(x)).slice(0, 5) });
const CT = c4.T, mx = (a) => Math.max(0, ...a), top = (r) => mx(c4.top[r]), go = (r) => mx(c4.drop[r].map((x) => x.go)), turn = (r) => mx(c4.drop[r].map((x) => x.turn));
console.log(`  --  connect four in the game: ${c4.games} games, its straight-up or row win there ${CT.vh} (missed ${CT.vhMissed}), his tower ${CT.tower} (${CT.towerMissed}), his row early ${CT.early} (${CT.earlyMissed}); ${c4.steps} slices, two in a frame ${c4.perFrame}; the most positions in one: ${c4.worst[1000]} at 1000 a ms, ${c4.worst[100]} at 100; the top rung chose its column at most ${top(1000)} s after its turn began, dropped at most ${go(1000)} s after its "hmm" (${turn(1000)} s after its turn began; ten times slower: ${top(100)} s, ${go(100)} s, ${turn(100)} s); a search of 2.5 s: dropped ${mx(c4.drop.pose.map((x) => x.turn))} s after its turn began, its thinking face on again past its "hmm" ${c4.past.pose} frames`);
// (one next(): the slice, 8 ms on the clock, and at most one plain 4-ply search past it, 891 positions: levels.md §8.3)
check('the opponents in the game · connect four, at rungs 0 to 12: its never-rules hold (its straight-up or row win, his tower, his row in the early game); its search runs from the frame loop, one slice a frame, never more than its 8 ms and one plain search past it (1000 positions a ms: about 8 ms; a tablet ten times slower: 17); at the top rung it has its column within a second of its turn, before its "hmm" is over, and drops 0.6 s after the "hmm", on the slower tablet too (its 0.4 s for the deeper search); a search that runs on past its "hmm" (2.5 s) shows its thinking face again, and it drops 0.6 s after it is done; the rung played is his record\'s; won with the friend\'s step in a game he was stuck in, his level holds (lost: a step down)',
  c4.games === 6 * n && CT.vh + CT.tower + CT.early > 0 && CT.vhMissed === 0 && CT.towerMissed === 0 && CT.earlyMissed === 0 && CT.bad === 0 && c4.perFrame === 0
    && c4.worst[1000] <= 8000 + 900 && c4.worst[100] <= 800 + 900 && c4.worst[1000] > 4000
    && top(1000) <= 1 && top(100) <= 1 && c4.drop[1000].length >= n && c4.drop[100].length >= n && go(1000) <= 0.7 && go(100) <= 0.7
    && c4.past.pose > 20 && c4.past[1000] + c4.past[100] === 0 && c4.drop.pose.length >= n && c4.drop.pose.every((x) => x.turn >= 3.05 && x.go > 0.7) && c4.rung.every(Boolean) && !c4.wrong && c4.friend >= 1 && c4.held.length === 2 * n && c4.held.every((x) => x.ok),
  { ...c4, top: [top(1000), top(100)] });
console.log(`  --  his blunders (the game's, the test's): ${Object.entries(HIS).map(([k, v]) => `${k} ${v.game.bl}/${v.game.dec}, ${v.test.bl}/${v.test.dec} in ${v.moves} moves`).join('; ')}`);
// (some blunders: over the three games at one seed, a random child can play a seed's connect four without one; each game
// from two seeds)
check('the opponents in the game · his blunders, as the game hands them to the ladder (a win or a known pair missed, a block missed, the endgame missed), are the ones the test counts on the board before each tap of his, move by move, in all three games; a child tapping at random makes some (in each game from two seeds on)',
  Object.values(HIS).every((v) => same(v.game, v.test) && !v.off.length && v.moves >= 4 * n && (n < 2 || v.test.bl > 0) && v.test.dec >= v.test.bl) && Object.values(HIS).reduce((a, v) => a + v.test.bl, 0) > 0, Object.fromEntries(Object.entries(HIS).map(([k, v]) => [k, { ...v, off: v.off.slice(0, 5) }])));
for (const [P, end] of ENDS) P.endGame = end;
