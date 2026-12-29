// Connect four at the games table in node (#177, the games lab; #184 wave 2, ported from tools/smoke-games-connect4.mjs):
// played to the end through the columns on the page (a full column wiggles and does nothing), its picture glows at the
// menu and the other one starts next, his mark locks once his first counter is down, and its feelings during a game
// (nervous when its move leaves his four open, foiled when he blocks its own, sad when he wins). A new lab park per seed
// and per part. (What the counters look like is a browser step: node draws nothing; here, which mark each was made with.)
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';

/** A lab park at the games table, the T. rex seated (the browser's labPage); tap(el): a finger down and up on an element. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, win, clock, step } = H;
  // (the page's test flags, as main.js applies them, unless the harness did: no shower, no game of their own)
  if (!G.calm) (await import('../../src/engine/testflags.js')).applyTestFlags(G, new URLSearchParams(`${PARAMS}&fixed=1`));
  // (node draws no pictures: a portrait that comes out empty is not kept by the game's icon cache, and the next call builds
  // the dinosaur again, some 40 ms each. Kept here per game: the same blank picture, at once; nothing a check reads)
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const ev = (type, el, id = 7) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const tap = (el, id = 7) => { if (!el) return false; ev('pointerdown', el, id); clock.t += 80; ev('pointerup', el, id); return true; };
  const ok = G.openTable(G.actors.find((a) => a.data.id === 1), 'park');
  if (ok) await H.untilAsync(() => G.table.state.all.includes('connect4'), 10);
  if (ok) G.table.palmUntil = 0;
  const T = ok ? G.table : null;
  const col = (c) => T.board.querySelector(`.c4col[data-c="${c}"]`);
  const lab4 = () => T.state.lab;
  const hisTurn = () => T.state.phase === 'end' || (T.state.turn === 0 && !T.state.busy);
  /** His counter into column c, at his turn; returns whether it went in. */
  const drop = (c) => { H.until(hisTurn, 30); const n0 = lab4()?.moves; tap(col(c)); return H.until(() => (lab4()?.moves ?? -1) > n0 || T.state.phase === 'end', 10); };
  return { ...H, ev, tap, T, col, lab4, hisTurn, drop };
}

// ------------------------------------------------------------------- 1. a game to the end; the glow; a full column
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, step, until, tap, T, col, lab4, hisTurn } = L, r = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    r.menu = T.state.all.includes('connect4') && !!T.menu.querySelector('.ggame[data-game="connect4"]');
    tap(T.menu.querySelector('.ggame[data-game="connect4"]'));
    r.started = T.state.kind === 'connect4';
    step(0.3);
    // his turn or its: play to the end, his counters in the leftmost free column; count whose counters went in
    let his = 0, its = 0;
    for (let k = 0; k < 60; k++) {
      if (!until(hisTurn, 30)) { r.stuck = T.state; break; }
      if (T.state.phase === 'end') break;
      const b = lab4().board, c = [0, 1, 2, 3, 4, 5, 6].find((x) => b[35 + x] == null);
      const n0 = lab4().moves;
      tap(col(c));
      if (until(() => (lab4()?.moves ?? -1) > n0 || T.state.phase === 'end', 10)) his++;
      const n1 = lab4()?.moves;
      if (until(() => T.state.phase === 'end' || (lab4()?.moves ?? -1) > n1, 30) && T.state.phase !== 'end') its++;
    }
    until(() => T.state.phase === 'end', 30);
    r.end = { last: T.state.last, rec: G.save.games.connect4, line: lab4()?.line ?? null, lit: T.root.querySelectorAll('.c4c.win').length, his, its };
    until(() => T.state.phase === 'menu', 20);
    r.again = { glow: [...T.root.querySelectorAll('.ggame.again')].map((x) => x.dataset.game), first: G.save.games.connect4?.childFirst };
    // a full column: a tap there only wiggles (his turn, the column filled by hand with counters that make no line)
    G.save.games.connect4.childFirst = true;
    T.palmUntil = 0; T.start('connect4'); step(0.3);
    until(hisTurn, 10);
    for (let row = 0; row < 6; row++) T.g.b[row * 7] = row % 2;
    const n0 = lab4().moves; col(0).classList.remove('wiggle');
    tap(col(0)); step(0.7);
    r.full = { same: lab4().moves === n0, wiggle: col(0).classList.contains('wiggle'), turn: T.state.turn };
    const n1 = lab4().moves; tap(col(1)); step(0.1);
    r.full.next = lab4().moves === n1 + 1;
    const e = r.end;
    r.ok = r.menu && r.started && !r.stuck && his >= 4 && its >= 1 && e.last?.game === 'connect4' && e.rec && e.rec.won + e.rec.lost + e.rec.tied === 1 && (e.last.r === 0 || (e.lit === 4 && e.line?.length === 4))
      && r.full.same && r.full.wiggle && r.full.turn === 0 && r.full.next;
    rows.push(r);
  }
  check('games lab · connect four: in the menu; a tap in a column drops his counter; the dinosaur answers; played to the end, the record moves, four in a row lights up; a tap in a full column only wiggles',
    rows.every((r) => r.ok), rows.map(({ seed, ok, menu, started, stuck, end, full }) => ({ seed, ok, menu, started, stuck, end: end && { ...end, rec: end.rec && { won: end.rec.won, lost: end.rec.lost, tied: end.rec.tied } }, full })));
  check('games lab · connect four: back at the menu its picture glows (again?), and the other one starts next time',
    rows.every((r) => r.again?.glow.join() === 'connect4' && r.again.first === false), rows.map((r) => ({ seed: r.seed, ...r.again })));
}

// ------------------------------------------------------------------- 2. his mark locks once his first counter is down
// (owner's play test: a mix of marks; play test 2: the lock): a tap on his badge then only bounces it, and every counter
// of his keeps the one mark. Each counter is tagged with the mark it was made with (node draws no picture).
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, step, until, tap, T, lab4, drop } = L, r = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    const mp = T.myMarkPic.bind(T);
    T.myMarkPic = () => { const c = mp(); c.dataset.mark = T.myMark; return c; };
    const badge = () => T.mine.querySelector('.who');
    G.save.games.connect4 = { ...(G.save.games.connect4 ?? {}), childFirst: true };
    T.palmUntil = 0; T.start('connect4'); step(0.3);
    r.m0 = G.save.games.mark ?? null;
    // his first counter: the badge is tapped at once, before the turn passes (it locks when the counter is down, review 1 F)
    until(L.hisTurn, 10);
    const n0 = lab4().moves; tap(L.col(0));
    r.atOnce = { dropped: lab4().moves === n0 + 1, turn: T.state.turn, busy: T.state.busy };
    badge().classList.remove('bump'); tap(badge());
    r.atOnce.mark = G.save.games.mark ?? null; r.atOnce.bump = badge().classList.contains('bump');
    drop(1);
    until(L.hisTurn, 30);
    const pieces = () => [...T.board.querySelectorAll('.c4c.me')].map((p) => p.firstChild);
    const before = pieces();
    badge().classList.remove('bump'); tap(badge());
    const after = pieces();
    r.lock = { n: before.length, same: before.length === after.length && before.every((p, i) => p === after[i]), marks: [...new Set(after.map((p) => p?.dataset?.mark))], mark: G.save.games.mark ?? null, bump: badge().classList.contains('bump') };
    r.ok = r.atOnce.dropped && r.atOnce.mark === r.m0 && r.atOnce.bump && r.lock.n >= 2 && r.lock.same && r.lock.marks.length === 1 && r.lock.marks[0] === (r.m0 ?? 'binoc') && r.lock.mark === r.m0 && r.lock.bump;
    rows.push(r);
  }
  check('games lab · connect four: once his first counter is down his mark is locked: a tap on his badge only bounces it; his counters keep one mark (no mix; what they look like: a browser step)',
    rows.every((r) => r.ok), rows);
}

// ------------------------------------------------------------------- 3. its feelings during a game
// its move leaves his four open → a gulp, a sweat drop, nervous, its eyes darting between that column and him; he blocks
// its own four → foiled (and the mood ends with his move); one reaction a move at most. (He starts; it plays its easiest
// with a fixed die, always the last free column: his three on the bottom row at 0 1 2, its three up column 6.)
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, until, T, drop, hisTurn } = L, f = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    G.save.games.connect4 = { ...(G.save.games.connect4 ?? {}), childFirst: true };
    // one reaction a move: a second one asked for in the same move does not play (asked of the table directly, in a game of
    // its own: in connect four as it is played no move asks for two)
    T.palmUntil = 0; T.start('connect4');
    f.slot = { first: T.feel('oops'), second: T.feel('giggle'), log: T.state.felt.map((x) => x.kind) };
    T.showMenu(); L.step(1.5);
    T.rnd = () => 0.99; T.palmUntil = 0; T.start('connect4'); T.g.s = 0;
    const A = T.actor;
    f.sweat0 = G.fx.sweats ?? 0;
    for (const c of [0, 1, 2]) drop(c);
    until(hisTurn, 30);
    f.board = JSON.stringify(T.state.lab.board.slice(0, 7)) + '|' + JSON.stringify([6, 13, 20].map((i) => T.state.lab.board[i])); // (the bottom row; column 6 up)
    f.mood = T.state.mood;
    f.look = { dart: 0, him: 0 }; f.gulp = false;
    const t0 = G.time;
    until(() => {
      const t = A.lookTarget; if (t) { if (t === G.camera.position) f.look.him++; else f.look.dart++; }
      if (A.emote && A.emoteName === 'gulp') f.gulp = true;
      if (f.early == null && G.time > t0 + 1) f.early = (G.fx.sweats ?? 0) - f.sweat0; // (the gulp's drop, before the mood's own from 1.6 s)
      return G.time > t0 + 2;
    }, 3);
    f.sweats = (G.fx.sweats ?? 0) - f.sweat0;
    drop(6); // (he blocks its four: foiled; his own four at 3 is still open)
    f.afterBlock = T.state.mood;
    until(hisTurn, 30);
    f.again = T.state.mood;
    drop(3); // (and takes it)
    until(() => T.state.phase === 'end', 10);
    f.felt = T.state.felt.map((x) => [x.kind, x.move]); f.end = T.actor.emoteName; f.r = T.state.last?.r;
    T.rnd = Math.random;
    const slots = T.state.felt.filter((x) => x.kind !== 'eager').map((x) => x.move);
    f.ok = f.slot.first === true && f.slot.second === false && f.slot.log.join() === 'oops' && f.board === '[0,0,0,null,null,null,1]|[1,1,1]' && f.mood === 'nervous' && f.gulp && f.early >= 1 && f.sweats >= 1 && f.look.dart > 0 && f.look.him > 0 && f.afterBlock === null && f.again === 'nervous'
      && T.state.felt.some((x) => x.kind === 'foiled') && T.state.felt.filter((x) => x.kind === 'nervous').length === 2 && new Set(slots).size === slots.length && f.r === 1 && f.end === 'sad';
    rows.push(f);
  }
  check('games lab · connect four: its move leaves his four open → nervous (a gulp, a sweat drop, its eyes darting between the column and him); he blocks its four → foiled and the mood ends with his move; one reaction a move at most (a second one asked for in a move does not play); his win: sad',
    rows.every((f) => f.ok), rows);
}
