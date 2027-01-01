// The games' first-game lessons in his own park (#191, notes/games/pt3/release.md 3): hands only, through the coach (its
// budget, one new thing at a time, learned after two), drawn over the table, never a hint for his level (#211: the
// table's signals never hear of them), out of the way of the hint ladder, and never in the games lab (a lab plays the
// games as they are). Memory: his first game the dinosaur goes first and shows a pair, slowly, then the cards are mixed
// and the real game starts with his turn (#238); the hand comes 3 s into his turn and again for his second card. Who is it: the first round, 5 s after the pictures, the friend looks at the
// right one, it wiggles, the hand taps it. Tic-tac-toe: two of his in a row, after 4 s a hand on the third. Connect four:
// his first turn the middle column; three in a row, after 4 s the fourth's column. A hand that shows the answer (who is
// it's, tic-tac-toe's, connect four's: he takes what it showed) holds his level for that game (Table.shown); a game he
// leaves never counts for the lesson. A game that came later: one hand on its twinkling picture at the menu, even with
// the menu's own hand learned. The way out at the menu: the ✕ breathes, and a hand on it after 10 s without a pick, once
// the menu's own lessons are done (one lesson at a time). (Hide and seek's: hide-lesson.test.mjs; the
// jigsaw's: jigsaw-lab.test.mjs 'again'; memory's and tic-tac-toe's first hands: table-first.test.mjs; none of these in
// the games lab: games-lessons-lab.test.mjs, as a test slot is read once a process, when its module loads.)
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { table, boxes, press, ready, quickFirst, right, noHint } from './lib-lessons.mjs';
import { MEM_RUNGS } from '../../src/dino/memory-bot.js';
import { fresh } from '../../src/dino/ladder.js';
hushConsole();
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));
const r1 = (x) => (x == null ? x : +(+x).toFixed(1));

/** Steps until f() or sec; meanwhile, whenever the coach's hand shows `skill` while the hint ladder is on, it is noted. */
const watch = (H, skill, f, sec, seen) => H.until(() => { if (H.G.coach.cur?.skill === skill && H.G.table.lad?.on) seen.clash++; if (H.G.coach.cur?.skill === skill) seen.hand++; return f(); }, sec);

// ---------------------------------------------------------------------------------------------------- memory
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until, step } = H, T = G.table, C = G.coach;
    T.palmUntil = 0; T.start('memory'); boxes(T);
    r.itFirst = T.turn === 1; r.demo = !!T.g.demo;
    // its first turn: two cards, its footprint long on each, a pair: its name; then the pair turns back, every card goes to
    // a heap in the middle, they are mixed and dealt out again (owner, 1 Jan 2027, #238: the pair that shrank away read as
    // a bug), and the real game starts with his turn: the rung's pairs, no one's pile or point, the bot knows no card, the
    // start ring from the middle to him; nobody's turn while they are mixed
    const turned = (X) => {
      const XT = X.G.table, ups = [], seen = { heap: false, mix: false, nobody: false, start: 0, to: null, passed: 0 }, faces0 = XT.g.faces.join();
      const drawn = [], d0 = X.G.icons.dino.bind(X.G.icons); X.G.icons.dino = (...a) => { drawn.push(a.slice(0, 3).join()); return d0(...a); }; // (the card fronts drawn: dress)
      X.until(() => {
        const g = XT.g;
        g.cards.forEach((c, i) => { if (c.classList.contains('up') && !ups.some((u) => u.i === i)) ups.push({ i, f: g.faces[i], t: X.G.time, turn: XT.turn }); });
        if (g.cards.every((c) => /translate/.test(c.style.transform))) seen.heap = true;
        if (g.cards.some((c) => c.classList.contains('mix'))) seen.mix = true;
        if (seen.heap && XT.root.dataset.turn === '' && !XT.mine.classList.contains('turn') && !XT.theirs.classList.contains('turn')) seen.nobody = true;
        if (XT.root.querySelector('.gfly')) seen.passed++;
        return ready(XT, 'memory');
      }, 40);
      X.until(() => { const s = XT.root.querySelector('.gstart'); if (s) { seen.start++; seen.to = s.dataset.to; } if (XT.root.querySelector('.gfly')) seen.passed++; return seen.start > 0; }, 1);
      X.G.icons.dino = d0;
      // (the last fronts drawn are the new deal's, card by card: each shows the picture of its new face)
      const g = XT.g, n = g.cards.length; seen.fronts = drawn.length >= n && drawn.slice(-n).every((k, i) => k === g.cardPics[g.faces[i]].slice(0, 3).join());
      return { ups, seen, faces0 };
    };
    const mixed = (X, { ups, seen, faces0 }) => {
      const XT = X.G.table, g = XT.g;
      return { pairs: g.faces.length / 2 - MEM_RUNGS[g.rung].pairs, score: g.score.join(), result: XT.plugin.result(XT), piles: XT.mine.querySelector('.pile').childElementCount + XT.theirs.querySelector('.pile').childElementCount,
        board: g.cards.every((c, i) => c.isConnected && !g.gone[i] && !c.classList.contains('up') && !c.style.transform && !c.classList.contains('mix')), dealt: g.faces.join() !== faces0,
        knows: g.M.face.some((f) => f >= 0) || g.seenAt.some((x) => x !== -9), first: XT.rec.childFirst, ...seen };
    };
    const set = (x) => x.pairs === 0 && x.score === '0,0' && x.result === 0 && x.piles === 0 && x.board && x.dealt && !x.knows && x.first === true && x.heap && x.mix && x.nobody && x.start > 0 && String(x.to) === '0' && x.fronts && !x.passed;
    r.rung = T.g.rung; const tr = turned(H), ups = tr.ups;
    r.pair = ups.length >= 2 && ups[0].f === ups[1].f;
    r.slow = ups.length >= 2 ? r1(ups[1].t - ups[0].t) : null;
    r.passes = ups.length === 2; r.mixed = mixed(H, tr);
    // (and "most of the pairs his", a clean win's extra rung: 4 of the 5)
    { const P = T.plugin, sc = T.g.score, hs = T.g.his, m = fresh(); T.g.score = [4, 1]; T.g.his = { bl: 0, dec: 1 }; P.endGame(m, 1, { left: false, hold: false }, T); r.big = m.lo.lv; T.g.score = sc; T.g.his = hs; }
    // his turn: the hand 3 s in; his first card, then the second hand at once; turned, one done; no hint counted
    const t0 = G.time;
    r.hand = until(() => C.cur?.skill === 'card', 5) ? r1(G.time - t0) : null;
    T.palmUntil = 0; press(H, C.cur?.at?.el ?? T.g.cards.find((c, i) => !T.g.gone[i]));
    // (the card the hand would take next, the middle one still down, made his card's pair: the hand must pass it by)
    const g = T.g, u = g.up[0], down = g.cards.map((_, i) => i).filter((i) => !g.gone[i] && !g.up.includes(i)), mid = down[Math.floor(down.length / 2)], mate = down.find((i) => g.faces[i] === g.faces[u]);
    if (mate != null && mate !== mid) [g.faces[mate], g.faces[mid]] = [g.faces[mid], g.faces[mate]];
    step(0.2);
    r.second = until(() => C.cur?.skill === 'card', 3); r.notMate = C.cur?.at?.el && +C.cur.at.el.dataset.i !== mid;
    T.palmUntil = 0; press(H, C.cur?.at?.el ?? T.g.cards.find((c, i) => !T.g.gone[i] && !T.g.up.includes(i))); step(0.3);
    r.n = G.save.learn.card ?? 0; r.noHint = noHint(T);
    // he leaves; he began the real game, so the next one is the dinosaur's to start, with no show of a pair (turn and turn about)
    T._leaveGame('x'); T.showMenu(); T.palmUntil = 0; T.start('memory');
    r.next = T.turn === 1 && !T.g.demo;
    // a child who knows the game (its lesson learned: a linked park, whose games' records did not come along): no show
    const K = await table(seed, { learn: { table: 2, gamePick: 2, card: 2 } });
    K.G.table.palmUntil = 0; K.G.table.start('memory'); r.known = { demo: !!K.G.table.g?.demo };
    // a first game at rung 2 (no game played here, his level from elsewhere, where a pair is another go): the same, his turn after it
    const A = await table(seed, { edit: (s) => { s.games.memory = { v: 2, lo: { lv: 2, step: 2, dir: 0, wins: 0 }, won: 0, lost: 0, tied: 0, left: 0, childFirst: true }; } });
    A.G.table.palmUntil = 0; A.G.table.start('memory'); boxes(A.G.table);
    const tr2 = turned(A), up2 = tr2.ups; r.at2 = { rung: A.G.table.g.rung, demo: up2.length >= 2 && r1(up2[1].t - up2[0].t) >= 2.5, passes: up2.length === 2, ...mixed(A, tr2) };
    r.ok = r.itFirst && r.demo && r.rung === 0 && r.pair && r.slow >= 2.5 && r.passes && set(r.mixed) && r.big === 2 && r.hand >= 2.5 && r.hand <= 3.6 && r.second && r.notMate && r.n === 1 && r.noHint && r.next && !r.known.demo
      && r.at2.rung === 2 && r.at2.demo && r.at2.passes && set(r.at2);
    rows.push(r);
  }
  check('memory, his first game in his park: the dinosaur goes first and turns a pair slowly; then the cards go to a heap in the middle, are mixed (nobody\'s turn) and dealt out again, and the real game starts with his turn (the start ring to him, no "turn passed" ring; the rung\'s pairs, no one\'s pile or point, the bot knows no card; at rung 2 too) (#238); his turn: the hand 3 s in and on his second card (never the pair of his first); one turn counted, no hint; the next game is the dinosaur\'s to start, no show; none for a child who knows the game',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}
// an ignoring child is never held up: the hand never shows while the hint ladder is on, the friend's help still turns
// pairs for him (nothing counted as his), the game goes on
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G } = H, T = G.table, seen = { clash: 0, hand: 0 };
    T.palmUntil = 0; T.start('memory'); boxes(T);
    watch(H, 'card', () => false, 120, seen);
    r.seen = seen; r.his = T.g?.score?.[0] ?? null; r.n = G.save.learn.card ?? 0; r.kind = T.kind;
    r.ok = seen.hand > 0 && seen.clash === 0 && r.his >= 1 && r.n === 0;
    rows.push(r);
  }
  check('memory: a child who never touches it: the hand never shows while the hint ladder is on, the friend\'s help turns his pairs, nothing counts as his',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- who is it
/** Who is it played through, the right picture each round (the dig opened by the friend's pawful: help). */
function whoisThrough(H) {
  const { G, until, step } = H, T = G.table;
  for (let k = 0; k < 8; k++) {
    until(() => T.kind !== 'whois' || T.g.over || !T.g.cur?.done, 10);
    if (T.kind !== 'whois' || T.g.over) break;
    const c = T.g.cur;
    if (c.dig && !c.on) { until(() => !T.busy && T.plugin.help(T), 10); }
    if (!until(() => T.g.cur === c && c.on && T.g.clock >= c.lockUntil, 20)) break;
    boxes(T); T.palmUntil = 0; press(H, right(T)); step(0.3);
    until(() => T.g.cur !== c || T.g.over, 10);
  }
  return until(() => T.root?.dataset.phase === 'menu', 30);
}
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until, step } = H, T = G.table, C = G.coach;
    const looked = [], la = T.lookAt.bind(T); T.lookAt = (e) => { looked.push(e); return la(e); };
    quickFirst(); T.palmUntil = 0; T.start('whois');
    if (!until(() => T.g.cur?.on, 15)) { rows.push({ ...r, missing: 'pictures' }); continue; }
    boxes(T);
    const lv = () => G.save.games.lv?.whois?.lv, lv0 = lv();
    const c = T.g.cur, t0 = T.g.clock, b = right(T);
    r.early = until(() => C.cur?.skill === 'gWhois', 4.6);
    r.hand = until(() => C.cur?.skill === 'gWhois', 2) ? r1(T.g.clock - t0) : null;
    r.on = C.cur?.at?.el === b; r.wiggle = b.classList.contains('wiggle'); r.looks = looked.includes(b);
    // he taps it: the hand goes, his own right answer, no hint
    T.palmUntil = 0; press(H, b); step(0.3);
    r.gone = C.cur?.skill !== 'gWhois'; r.mine = c.sig.done && !c.sig.nudged && !c.sig.helped; r.noHint = noHint(T);
    // round 2: no hand, however long he looks
    until(() => T.g.at === 1 && T.g.cur?.on, 15); boxes(T);
    r.round2 = until(() => C.cur?.skill === 'gWhois', 9);
    T.palmUntil = 0; press(H, right(T)); step(0.3);
    // finished: one game counted; another finished: learned; then no hand in a first round
    r.fin1 = whoisThrough(H); r.n1 = G.save.learn.gWhois ?? 0;
    // (he took the picture the hand showed: that game holds his level, Table.shown; the next, his own picks, does not)
    r.held = { shown: T.lastSig?.shown, y: T.lastSig?.y, lv0, lv1: lv() };
    quickFirst(); T.palmUntil = 0; T.start('whois'); r.fin2 = whoisThrough(H); r.n2 = G.save.learn.gWhois ?? 0;
    r.held.next = T.lastSig?.shown;
    quickFirst(); T.palmUntil = 0; T.start('whois'); until(() => T.g.cur?.on, 15); boxes(T);
    r.later = until(() => C.cur?.skill === 'gWhois', 9);
    r.ok = !r.early && r.hand >= 4.9 && r.hand <= 6 && r.on && r.wiggle && r.looks && r.gone && r.mine && r.noHint && !r.round2 && r.fin1 && r.n1 === 1 && r.fin2 && r.n2 === 2 && !r.later
      && r.held.shown === true && r.held.y <= 0 && r.held.lv1 <= r.held.lv0 && r.held.next === false;
    rows.push(r);
  }
  check('who is it, his first games in his park: the first round, 5 s after the pictures, the friend looks at the right one, it wiggles, the hand taps it; his tap ends it and is his own (no hint), and that game holds his level (it showed him the answer); never in round 2; learned after two finished games',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}
{
  // a child who never taps: the hand comes back while he looks, never while the ladder is on; the act-out and the
  // ladder go on as ever, the friend picks with him (a helped round), the game goes on
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until } = H, T = G.table, seen = { clash: 0, hand: 0 };
    quickFirst(); T.palmUntil = 0; T.start('whois');
    until(() => T.g.cur?.on, 15); boxes(T);
    const c = T.g.cur;
    watch(H, 'gWhois', () => T.g.cur !== c, 90, seen);
    r.seen = seen; r.next = T.g.cur !== c && c.sig.done && c.sig.helped;
    r.ok = seen.hand > 0 && seen.clash === 0 && r.next;
    rows.push(r);
  }
  check('who is it: a child who never taps is never held up (the hand never with the ladder, the friend picks with him, the next round comes)',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- tic-tac-toe
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed, { learn: { table: 2, gamePick: 2, square: 2 } }), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until, step } = H, T = G.table, C = G.coach;
    const line = async (k) => { // (his turn with two of his in a row and the third free: the cue's own reason; the board as a game leaves it)
      T._leaveGame('x'); T.showMenu(); T.palmUntil = 0; (G.save.games.ttt ??= {}).childFirst = true; T.start('ttt'); boxes(T);
      if (!until(() => ready(T, 'ttt'), 20)) return null;
      T.g.b[0] = 0; T.g.b[1] = 0; T.g.b[4] = 1; T.g.b[8] = 1; T.moveNo++;
      const t0 = G.time, hand = until(() => C.cur?.skill === 'gTtt', 6) ? r1(G.time - t0) : null, el = C.cur?.at?.el;
      return { hand, on: el === T.g.cells[2], k };
    };
    const s = () => G.save.games.ttt?.lo?.lv; // (his level: the ladder's, dino/ladder.js)
    // a game he leaves (his turn, then the ✕): it never counts for the lesson
    T.palmUntil = 0; (G.save.games.ttt ??= {}).childFirst = true; T.start('ttt'); r.left = { on: until(() => ready(T, 'ttt'), 20) };
    T._leaveGame('x'); T.showMenu(); r.left.n = G.save.learn.gTtt ?? 0;
    const a = await line(1);
    r.a = a; const s0 = s(), rec = () => G.save.games.ttt, w0 = rec().won, f0 = rec().childFirst;
    T.palmUntil = 0; press(H, T.g.cells[2]); step(0.3);
    r.won = until(() => T.root.dataset.phase === 'end', 5) && T.root.dataset.result === 'me'; r.noHint = noHint(T);
    until(() => T.root.dataset.phase === 'menu', 30);
    // (he took the square the hand showed: his rung holds, Table.shown, dino/ladder.js `end`'s hold; not a step down either;
    // the game still counted, who starts turned, the star paid)
    r.n1 = G.save.learn.gTtt ?? 0; r.held = { shown: T.lastSig?.shown, s0, s1: s(), won: rec().won - w0, turned: rec().childFirst !== f0, star: T.lastSig?.star };
    const b = await line(2); T.palmUntil = 0; press(H, T.g.cells[2]); step(0.3); until(() => T.root.dataset.phase === 'menu', 30);
    r.n2 = G.save.learn.gTtt ?? 0;
    // learned: no hand any more, and the same win of his own moves his rung up
    const c = await line(3); r.later = c?.hand ?? null;
    const s2 = s(); T.palmUntil = 0; press(H, T.g.cells[2]); step(0.3); until(() => T.root.dataset.phase === 'menu', 30);
    r.own = { shown: T.lastSig?.shown, s2, s3: s() };
    // only the square it showed, only the turn it showed it (a park of its own, the lesson not learned): another square than
    // the one shown holds nothing; nor does the shown one a turn later, before that turn's hand
    const X = await table(seed, { learn: { table: 2, gamePick: 2, square: 2 } }), XT = X.G.table, XC = X.G.coach;
    const shows = () => { XT.palmUntil = 0; (X.G.save.games.ttt ??= {}).childFirst = true; XT.start('ttt'); boxes(XT); X.until(() => ready(XT, 'ttt'), 20); Object.assign(XT.g.b, { 0: 0, 1: 0, 4: 1, 8: 1 }); XT.moveNo++; return X.until(() => XC.cur?.skill === 'gTtt' && XC.cur.at?.el === XT.g.cells[2], 14); }; // (the second game's turn: the same key as the first's, its back-off)
    r.elsewhere = { hand: shows() }; XT.palmUntil = 0; press(X, XT.g.cells[3]); X.step(0.3);
    Object.assign(r.elsewhere, { his: XT.g.b[3] === 0, shown: !!XT._sig?.shown });
    XT._leaveGame('x'); XT.showMenu(); XT.lastSig = null;
    r.late = { hand: shows() }; r.late.went = X.until(() => !XC.cur, 5); XT.moveNo++; XT.palmUntil = 0; press(X, XT.g.cells[2]); X.step(0.3); // (its hand gone, the next turn's not yet come)
    r.late.won = X.until(() => XT.root.dataset.phase === 'end', 5) && XT.root.dataset.result === 'me'; X.until(() => XT.root.dataset.phase === 'menu', 30); r.late.shown = XT.lastSig?.shown;
    r.ok = r.left.on && r.left.n === 0 && a?.hand >= 3.9 && a.hand <= 5 && a.on && r.won && r.noHint && r.n1 === 1 && r.held.shown === true && Number.isFinite(r.held.s0) && r.held.s1 === r.held.s0 && r.held.won === 1 && r.held.turned && r.held.star === true
      && b?.hand != null && r.n2 === 2 && r.later == null && r.own.shown === false && r.own.s3 > r.own.s2
      && r.elsewhere.hand && r.elsewhere.his && r.elsewhere.shown === false && r.late.hand && r.late.went && r.late.won && r.late.shown === false;
    rows.push(r);
  }
  check('tic-tac-toe, his first games in his park: two of his in a row and the third free, after 4 s the hand on the third; his win with it is no hint, and holds his level (it showed him the answer: counted and starred, the rung unmoved; his own win later moves it up; another square, or that square a turn later, holds nothing); a game he leaves does not count; learned after two finished games, then never',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- connect four
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until, step } = H, T = G.table, C = G.coach;
    const begin = () => { T._leaveGame('x'); T.showMenu(); T.palmUntil = 0; (G.save.games.connect4 ??= {}).childFirst = true; T.start('connect4'); boxes(T); return until(() => ready(T, 'connect4'), 20); };
    T.palmUntil = 0; G.save.games.connect4 = { childFirst: true }; T.start('connect4'); boxes(T);
    until(() => ready(T, 'connect4'), 20);
    // his first turn: the middle column, soon; his drop there ends it
    let t0 = G.time;
    r.first = until(() => C.cur?.skill === 'gFour', 3) ? r1(G.time - t0) : null;
    r.mid = C.cur?.at?.el === T.g.cols[3];
    T.palmUntil = 0; press(H, T.g.cols[3]); step(0.3);
    r.dropped = T.g.b[3] === 0; r.gone = C.cur?.skill !== 'gFour';
    // three of his in a row (up the first column: its fourth is not the middle one), the fourth free: after 4 s that column
    until(() => ready(T, 'connect4'), 20);
    const COLS = T.g.cols.length, s = () => G.save.games.connect4?.lo?.lv, line = () => { T.g.b.fill(null); for (const y of [0, 1, 2]) T.g.b[y * COLS] = 0; T.g.b[1] = 1; T.g.b[2] = 1; T.g.b[COLS + 1] = 1; };
    line(); T.moveNo++;
    t0 = G.time;
    r.four = until(() => C.cur?.skill === 'gFour', 6) ? r1(G.time - t0) : null;
    r.col = C.cur?.at?.el === T.g.cols[0];
    const s0 = s(), rec = () => G.save.games.connect4, w0 = rec().won, f0 = rec().childFirst;
    T.palmUntil = 0; press(H, T.g.cols[0]); step(0.3);
    r.won = until(() => T.root.dataset.phase === 'end', 5) && T.root.dataset.result === 'me'; r.noHint = noHint(T);
    until(() => T.root.dataset.phase === 'menu', 30);
    // (he dropped where the hand showed: his rung holds, Table.shown; counted, who starts turned, the star paid)
    r.n1 = G.save.learn.gFour ?? 0; r.held = { shown: T.lastSig?.shown, s0, s1: s(), won: rec().won - w0, turned: rec().childFirst !== f0, star: T.lastSig?.star };
    // a second finished game, his own drop before any hand: learned, and his win moves his rung up; the next game's first turn: no hand
    begin(); line(); const s2 = s(); T.palmUntil = 0; press(H, T.g.cols[0]); step(0.3); until(() => T.root.dataset.phase === 'menu', 30);
    r.n2 = G.save.learn.gFour ?? 0; r.own = { shown: T.lastSig?.shown, s2, s3: s() };
    begin(); r.later = until(() => C.cur?.skill === 'gFour', 6);
    // only the column it showed, only the turn it showed it (a park of its own): another column holds nothing; nor does the
    // shown one a turn later, before that turn's hand
    const X = await table(seed), XT = X.G.table, XC = X.G.coach;
    const shows = () => {
      XT.palmUntil = 0; (X.G.save.games.connect4 ??= {}).childFirst = true; XT.start('connect4'); boxes(XT); X.until(() => ready(XT, 'connect4'), 20);
      const b = XT.g.b; b.fill(null); for (const y of [0, 1, 2]) b[y * COLS] = 0; b[1] = 1; b[2] = 1; b[COLS + 1] = 1; XT.moveNo++;
      return X.until(() => XC.cur?.skill === 'gFour' && XC.cur.at?.el === XT.g.cols[0], 14); // (the second game's turn: the same key as the first's, its back-off)
    };
    r.elsewhere = { hand: shows() }; XT.palmUntil = 0; press(X, XT.g.cols[5]); X.step(0.3);
    Object.assign(r.elsewhere, { his: XT.g.b[5] === 0, shown: !!XT._sig?.shown });
    XT._leaveGame('x'); XT.showMenu(); XT.lastSig = null;
    r.late = { hand: shows() }; r.late.went = X.until(() => !XC.cur, 5); XT.moveNo++; XT.palmUntil = 0; press(X, XT.g.cols[0]); X.step(0.3); // (its hand gone, the next turn's not yet come)
    r.late.won = X.until(() => XT.root.dataset.phase === 'end', 5) && XT.root.dataset.result === 'me'; X.until(() => XT.root.dataset.phase === 'menu', 30); r.late.shown = XT.lastSig?.shown;
    r.ok = r.first != null && r.first <= 2 && r.mid && r.dropped && r.gone && r.four >= 3.9 && r.four <= 5 && r.col && r.won && r.noHint && r.n1 === 1 && r.held.shown === true && Number.isFinite(r.held.s0) && r.held.s1 === r.held.s0 && r.held.won === 1 && r.held.turned && r.held.star === true
      && r.n2 === 2 && r.own.shown === false && r.own.s3 > r.own.s2 && !r.later
      && r.elsewhere.hand && r.elsewhere.his && r.elsewhere.shown === false && r.late.hand && r.late.went && r.late.won && r.late.shown === false;
    rows.push(r);
  }
  check('connect four, his first games in his park: his first turn the hand taps the middle column; three in a row, after 4 s the fourth\'s column; his win with it is no hint, and holds his level (it showed him the answer: counted and starred, the rung unmoved; his own win moves it up; another column, or that column a turn later, holds nothing); learned after two finished games',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- a game that came later
{
  // the menu's own hand learned long ago: a game that came in a box (it twinkles) gets one hand on its picture the first
  // time the menu shows it (its own first lesson's skill), not a second time that visit; none for a game whose lesson he knows
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed, { edit: (s) => { s.fresh = ['tictactoe']; } }), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until } = H, T = G.table, C = G.coach;
    T.showMenu(); boxes(T);
    const b = T.root.querySelector('.ggame[data-game="ttt"]');
    r.twinkle = !!b?.classList.contains('new');
    r.hand = until(() => C.cur?.key === 'new:ttt', 4); r.on = C.cur?.at === b; r.skill = C.cur?.skill;
    until(() => !C.cur, 5);
    G.closeTable(); H.step(1); G.openTable(G.actors[0], 'park'); await H.untilAsync(() => T.root?.querySelector('.ggame'), 10); boxes(T);
    r.again = until(() => C.cur?.key === 'new:ttt', 8);
    const K = await table(seed, { learn: { table: 2, gamePick: 2, square: 2 }, edit: (s) => { s.fresh = ['tictactoe']; } });
    K.G.table.showMenu(); boxes(K.G.table);
    r.known = K.until(() => K.G.coach.cur?.key === 'new:ttt', 4);
    r.ok = r.twinkle && r.hand && r.on && r.skill === 'square' && !r.again && !r.known;
    rows.push(r);
  }
  check('a game that came later: one hand on its twinkling picture the first time the menu shows it (gamePick learned), not again that visit; none when he knows its lesson',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- the way out at the menu
{
  // a child who has not learned the ✕ (close): at the table's menu it breathes, and after 10 s there without a pick a hand
  // on it (as in a close-up, ui/coach.js); never in a game (no breath, no hand: a game he starts while it is up sends it
  // away, one he starts just before the next was due keeps it away), nor while the friend asks for a game on the menu (a
  // game wish: that is what he came for); a wish for a game that is not on this table holds nothing back. Learned: neither
  const rows = [];
  for (const seed of seeds()) {
    const H = await table(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until, step } = H, T = G.table, C = G.coach, x = G.hud.xBtn, W = G.wishes;
    const out = (sec) => { const t0 = G.time; return until(() => C.cur?.key === 'close:table', sec) ? r1(G.time - t0) : null; };
    x.getBoundingClientRect = () => ({ left: 904, top: 16, width: 80, height: 80, right: 984, bottom: 96, x: 904, y: 16 }); x.style.opacity = '1'; // (node lays nothing out: the ✕ where the page draws it, shown in full)
    T.showMenu(); boxes(T);
    r.breathes = x.classList.contains('learn');
    r.hand = out(12); r.on = C.cur?.at === x;
    // a game, started while the hand is up: it goes at once; no breath, no hand however long he sits there untouched
    const game = () => { (G.save.games.ttt ??= {}).childFirst = true; T.palmUntil = 0; T.start('ttt'); boxes(T); };
    game(); step(0.7); r.upGone = C.cur?.key !== 'close:table';
    r.game = { breathes: x.classList.contains('learn'), hand: until(() => C.cur?.skill === 'close', 20) };
    T._leaveGame('x'); T.showMenu(); boxes(T); r.back = x.classList.contains('learn');
    // the next hand about to come (its back-off: 8 s after the last), a game started a second before it: it never comes
    r.next = out(15) != null; until(() => !C.cur, 5);
    const K = C.keys.get('close:table'); r.due = !!K && until(() => C.clock - K.endAt >= 7, 9);
    game(); r.soon = until(() => C.cur?.key === 'close:table', 5);
    T._leaveGame('x');
    // the friend asks for memory: no hand; the same wish for a game this table does not have: the hand
    until(() => !C.cur, 5);
    const w = W.start(T.actor, 'game', 'memory'); if (w) w.actT = 1e9;
    T.showMenu(); boxes(T); r.asked = T.asked; r.askHand = out(15);
    if (w) w.item = 'song'; T.idle = 0; r.other = { asked: T.asked, hand: out(12) };
    if (w) W._end(w, false, true);
    // learned
    until(() => !C.cur, 5); G.save.learn.close = 3; T.showMenu(); boxes(T);
    r.learned = { breathes: x.classList.contains('learn'), hand: out(15) };
    step(0.1);
    r.ok = r.breathes && r.hand >= 9.9 && r.hand <= 11.5 && r.on && r.upGone && !r.game.breathes && !r.game.hand && r.back && r.next && r.due && !r.soon && r.asked === 'memory' && r.askHand == null
      && r.other.asked === null && r.other.hand != null && !r.learned.breathes && r.learned.hand == null;
    rows.push(r);
  }
  check('the way out at the table\'s menu (the ✕ not learned): it breathes, and after 10 s there without a pick a hand on it; in a game neither (a game he starts sends it away, or keeps the next one away); none while the friend asks for a game on the menu (a wish for a game not on this table holds nothing back); learned: neither',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}
{
  // one lesson at a time at the menu: on his first visits (a picture not yet picked) only the picture's hand comes, never
  // the ✕'s, however long he sits there (the table closes itself at 90 s); with that learned and a newly come game on it,
  // its picture's hand first, then the ✕'s (10 s untouched); its lesson known (a linked park): the ✕'s alone, as ever
  const rows = [];
  const xBox = (G) => { const x = G.hud.xBtn; x.getBoundingClientRect = () => ({ left: 904, top: 16, width: 80, height: 80, right: 984, bottom: 96, x: 904, y: 16 }); x.style.opacity = '1'; };
  const hands = (H, sec) => { const { G, step } = H, C = G.coach, n0 = C.log.length, t0 = C.clock; for (let i = 0; i < sec * 10 && G.mode === 'table'; i++) { step(0.1); boxes(G.table); } return C.log.slice(n0).map((l) => `${l.skill}@${r1(l.t - t0)}`); };
  for (const seed of seeds()) {
    const r = { seed };
    const H = await table(seed, { learn: { table: 2 } });
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    xBox(H.G); H.G.table.showMenu(); boxes(H.G.table);
    r.first = hands(H, 80);
    const N = await table(seed, { edit: (s) => { s.fresh = ['tictactoe']; } });
    xBox(N.G); N.G.table.showMenu(); boxes(N.G.table);
    r.fresh = hands(N, 16);
    const K = await table(seed, { learn: { table: 2, gamePick: 2, square: 2 }, edit: (s) => { s.fresh = ['tictactoe']; } });
    xBox(K.G); K.G.table.showMenu(); boxes(K.G.table);
    r.known = hands(K, 13);
    const at = (l, k) => { const e = l.find((x) => x.startsWith(k + '@')); return e ? +e.split('@')[1] : null; };
    r.ok = at(r.first, 'gamePick') != null && at(r.first, 'close') == null
      && at(r.fresh, 'square') != null && at(r.fresh, 'close') >= 9.9 && at(r.fresh, 'close') <= 12 && at(r.fresh, 'square') < at(r.fresh, 'close')
      && r.known.join() === 'close@10';
    rows.push(r);
  }
  check('one lesson at a time at the menu: before his first pick only the picture\'s hand, never the ✕\'s; a newly come game\'s picture\'s hand first, then the ✕\'s after 10 s (its lesson known: the ✕\'s alone)',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}
