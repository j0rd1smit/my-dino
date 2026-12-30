// The games' first-game lessons in his own park (#191, notes/games/pt3/release.md 3): hands only, through the coach (its
// budget, one new thing at a time, learned after two), drawn over the table, never a hint for his level (#211: the
// table's signals never hear of them), out of the way of the hint ladder, and never in the games lab (a lab plays the
// games as they are). Memory: his first game the dinosaur goes first and shows a pair, slowly; the hand comes 3 s into
// his turn and again for his second card. Who is it: the first round, 5 s after the pictures, the friend looks at the
// right one, it wiggles, the hand taps it. Tic-tac-toe: two of his in a row, after 4 s a hand on the third. Connect four:
// his first turn the middle column; three in a row, after 4 s the fourth's column. A game that came later: one hand on
// its twinkling picture at the menu, even with the menu's own hand learned. (Hide and seek's: hide-lesson.test.mjs; the
// jigsaw's: jigsaw-lab.test.mjs 'again'; memory's and tic-tac-toe's first hands: table-first.test.mjs; none of these in
// the games lab: games-lessons-lab.test.mjs, as a test slot is read once a process, when its module loads.)
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { table, boxes, press, ready, quickFirst, right, noHint } from './lib-lessons.mjs';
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
    // its first turn: two cards, its footprint long on each, a pair: to its pile, and it goes again (a third card) before his turn
    const ups = [];
    until(() => { T.g.cards.forEach((c, i) => { if (c.classList.contains('up') && !ups.some((u) => u.i === i)) ups.push({ i, t: G.time, turn: T.turn }); }); return ready(T, 'memory'); }, 40);
    r.pair = ups.length >= 2 && T.g.faces[ups[0].i] === T.g.faces[ups[1].i] && T.g.gone[ups[0].i];
    r.slow = ups.length >= 2 ? r1(ups[1].t - ups[0].t) : null;
    r.again = ups.length >= 3 && ups[2].turn === 1; r.its = T.g.score[1];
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
    // he leaves; the next game is his to start, with no show of a pair (turn and turn about)
    T._leaveGame('x'); T.showMenu(); T.palmUntil = 0; T.start('memory');
    r.next = T.turn === 0 && !T.g.demo;
    r.ok = r.itFirst && r.demo && r.pair && r.slow >= 2.5 && r.again && r.its === 1 && r.hand >= 2.5 && r.hand <= 3.6 && r.second && r.notMate && r.n === 1 && r.noHint && r.next;
    rows.push(r);
  }
  check('memory, his first game in his park: the dinosaur goes first and turns a pair slowly (its pile, and it goes again); his turn: the hand 3 s in and on his second card (never the pair of his first); one turn counted, no hint; the next game is his to start, no show',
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
    quickFirst(); T.palmUntil = 0; T.start('whois'); r.fin2 = whoisThrough(H); r.n2 = G.save.learn.gWhois ?? 0;
    quickFirst(); T.palmUntil = 0; T.start('whois'); until(() => T.g.cur?.on, 15); boxes(T);
    r.later = until(() => C.cur?.skill === 'gWhois', 9);
    r.ok = !r.early && r.hand >= 4.9 && r.hand <= 6 && r.on && r.wiggle && r.looks && r.gone && r.mine && r.noHint && !r.round2 && r.fin1 && r.n1 === 1 && r.fin2 && r.n2 === 2 && !r.later;
    rows.push(r);
  }
  check('who is it, his first games in his park: the first round, 5 s after the pictures, the friend looks at the right one, it wiggles, the hand taps it; his tap ends it and is his own (no hint); never in round 2; learned after two finished games',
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
    const a = await line(1);
    r.a = a;
    T.palmUntil = 0; press(H, T.g.cells[2]); step(0.3);
    r.won = until(() => T.root.dataset.phase === 'end', 5) && T.root.dataset.result === 'me'; r.noHint = noHint(T);
    until(() => T.root.dataset.phase === 'menu', 30);
    r.n1 = G.save.learn.gTtt ?? 0;
    const b = await line(2); T.palmUntil = 0; press(H, T.g.cells[2]); step(0.3); until(() => T.root.dataset.phase === 'menu', 30);
    r.n2 = G.save.learn.gTtt ?? 0;
    const c = await line(3); r.later = c?.hand ?? null;
    r.ok = a?.hand >= 3.9 && a.hand <= 5 && a.on && r.won && r.noHint && r.n1 === 1 && b?.hand != null && r.n2 === 2 && r.later == null;
    rows.push(r);
  }
  check('tic-tac-toe, his first games in his park: two of his in a row and the third free, after 4 s the hand on the third; his win with it is his own (no hint); learned after two finished games, then never',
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
    // three of his in a row, the fourth free: after 4 s that column
    until(() => ready(T, 'connect4'), 20);
    T.g.b.fill(null); for (const c of [0, 1, 2]) T.g.b[c] = 0; T.g.b[5] = 1; T.g.b[6] = 1; T.g.b[12] = 1; T.moveNo++;
    t0 = G.time;
    r.four = until(() => C.cur?.skill === 'gFour', 6) ? r1(G.time - t0) : null;
    r.col = C.cur?.at?.el === T.g.cols[3];
    T.palmUntil = 0; press(H, T.g.cols[3]); step(0.3);
    r.won = until(() => T.root.dataset.phase === 'end', 5) && T.root.dataset.result === 'me'; r.noHint = noHint(T);
    until(() => T.root.dataset.phase === 'menu', 30);
    r.n1 = G.save.learn.gFour ?? 0;
    // a second finished game: learned; the next game's first turn: no hand
    begin(); T.g.b.fill(null); for (const c of [0, 1, 2]) T.g.b[c] = 0; T.g.b[5] = 1; T.g.b[6] = 1; T.palmUntil = 0; press(H, T.g.cols[3]); step(0.3); until(() => T.root.dataset.phase === 'menu', 30);
    r.n2 = G.save.learn.gFour ?? 0;
    begin(); r.later = until(() => C.cur?.skill === 'gFour', 6);
    r.ok = r.first != null && r.first <= 2 && r.mid && r.dropped && r.gone && r.four >= 3.9 && r.four <= 5 && r.col && r.won && r.noHint && r.n1 === 1 && r.n2 === 2 && !r.later;
    rows.push(r);
  }
  check('connect four, his first games in his park: his first turn the hand taps the middle column; three in a row, after 4 s the fourth\'s column; his win is his own (no hint); learned after two finished games',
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
