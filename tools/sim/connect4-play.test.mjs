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
const C4 = (await import('../../src/scenes/games/connect4.js')).default; // (its move is called through this object: scripted below, put back after the game)

/** A lab park at the games table, the T. rex seated (the browser's labPage); tap(el): a finger down and up on an element. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, win, clock, step } = H;
  // (the page's test flags, as main.js applies them, unless the harness did: no shower, no game of their own)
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
    r.ok = r.menu && r.started && !r.stuck && his >= 4 && its >= 1 && e.last?.game === 'connect4' && e.last.rung === 0 && e.rec?.v === 2 && e.rec.last === 0 && e.rec.won + e.rec.lost + e.rec.tied === 1 && (e.last.r === 0 || (e.lit === 4 && e.line?.length === 4))
      && r.full.same && r.full.wiggle && r.full.turn === 0 && r.full.next;
    rows.push(r);
  }
  check('games lab · connect four: in the menu; a tap in a column drops his counter; the dinosaur answers (at the floor: rung 0); played to the end, the record moves, four in a row lights up; a tap in a full column only wiggles',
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
// its own four → foiled (and the mood ends with his move); one reaction a move at most. (He starts; its columns are
// scripted through the plugin's think: his three on the bottom row at 0 1 2, its three up column 6, then column 5.)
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
    const think = C4.think, script = [6, 6, 6, 5];
    C4.think = function* () { return script.shift(); };
    T.palmUntil = 0; T.start('connect4');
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
    C4.think = think;
    const slots = T.state.felt.filter((x) => x.kind !== 'eager').map((x) => x.move);
    f.ok = f.slot.first === true && f.slot.second === false && f.slot.log.join() === 'oops' && f.board === '[0,0,0,null,null,null,1]|[1,1,1]' && f.mood === 'nervous' && f.gulp && f.early >= 1 && f.sweats >= 1 && f.look.dart > 0 && f.look.him > 0 && f.afterBlock === null && f.again === 'nervous'
      && T.state.felt.some((x) => x.kind === 'foiled') && T.state.felt.filter((x) => x.kind === 'nervous').length === 2 && new Set(slots).size === slots.length && f.r === 1 && f.end === 'sad';
    rows.push(f);
  }
  check('games lab · connect four: its move leaves his four open → nervous (a gulp, a sweat drop, its eyes darting between the column and him); he blocks its four → foiled and the mood ends with his move; one reaction a move at most (a second one asked for in a move does not play); his win: sad',
    rows.every((f) => f.ok), rows);
}

// ------------------------------------------------------------------- 4. the cues of his turn (#201, review pt3 C2)
// (a) the open columns breathe on his turn only: never while a counter falls, on its turn, or once it is over (every
// frame of a game); (b) his finger down: a ghost of his counter hovers over the column under it and follows it; the
// counter drops where the finger lifts; on its turn a finger shows no ghost (the column wiggles); (c) his turn untouched
// for 20 s: the nudge wiggles the column that helps (his four, else blocking its four, else a middle one that does not let
// it win on top), not one at random; (d) a second finger while one holds is ignored, and a hold whose lift was lost lets
// the next finger play after a quiet second. (What the breathing and the ghost look like: the browser.)
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, win, step, until, T, col, lab4, hisTurn } = L, r = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    const B = T.board; // (the board's rectangle where the table put it, from its style: node lays nothing out)
    B.getBoundingClientRect = () => { const s = B.style, l = parseFloat(s.left) || 0, t = parseFloat(s.top) || 0; return { left: l, top: t, width: parseFloat(s.width) || 0, height: parseFloat(s.height) || 0, right: 0, bottom: 0, x: l, y: t }; };
    const pe = (type, el, c, id = 7) => { const y = T.g.lay, R = B.getBoundingClientRect(); el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: R.left + y.x + (c + 0.5) * y.cell, clientY: R.top + y.y + y.cell })); };
    const ghost = () => { const e = B.querySelector('.c4c.ghost'); return e ? +e.dataset.c : null; };
    G.save.games.connect4 = { ...(G.save.games.connect4 ?? {}), childFirst: true };
    T.palmUntil = 0; T.start('connect4'); step(0.3);
    // (b) down on column 2, moved to column 5, lifted there
    until(hisTurn, 10);
    const n0 = lab4().moves;
    pe('pointerdown', col(2), 2);
    r.down = { ghost: ghost(), hold: lab4().hold, moves: lab4().moves - n0, held: [...B.querySelectorAll('.c4col.held')].map((e) => +e.dataset.c) };
    pe('pointermove', col(2), 5); // (a touch's events go to the element it came down on)
    r.moved = { ghost: ghost(), held: [...B.querySelectorAll('.c4col.held')].map((e) => +e.dataset.c), moves: lab4().moves - n0 };
    pe('pointerup', col(2), 5);
    r.up = { at5: lab4().board[5], at2: lab4().board[2], ghost: ghost(), moves: lab4().moves - n0 };
    // its turn: a finger shows no ghost, the column wiggles
    until(() => T.state.turn === 1, 5);
    col(4).classList.remove('wiggle');
    pe('pointerdown', col(4), 4); r.its = { ghost: ghost(), wiggle: col(4).classList.contains('wiggle') }; pe('pointerup', col(4), 4);
    // (a) every frame to the end (his counters in the leftmost free column): the breathing columns against whose turn it is
    const fr = { his: 0, not: 0, bad: [] };
    for (let k = 0; k < 60 * 60 && T.state.phase !== 'end'; k++) {
      step(1 / 60);
      if (T.state.phase === 'end') break;
      const s = lab4(), want = T.state.turn === 0 && !T.state.busy ? [0, 1, 2, 3, 4, 5, 6].filter((c) => s.board[35 + c] == null) : [];
      if (want.length) fr.his++; else fr.not++;
      if (s.breathe.join() !== want.join() && fr.bad.length < 3) fr.bad.push({ turn: T.state.turn, busy: T.state.busy, breathe: s.breathe, want });
      if (hisTurn() && T.state.phase !== 'end' && k % 20 === 19) { const c = [0, 1, 2, 3, 4, 5, 6].find((x) => s.board[35 + x] == null); pe('pointerdown', col(c), c); pe('pointerup', col(c), c); }
    }
    r.frames = { ...fr, end: T.state.phase === 'end', after: lab4()?.breathe ?? [] };
    // (c) the nudge on three boards, set by hand at his turn: his four (up column 6), blocking its four (up column 5), else
    // a middle column that does not let it win right on top (3 would: its three on row 1 to the right)
    const boards = { win: [[6, 0, 0], [6, 1, 0], [6, 2, 0], [0, 0, 1], [0, 1, 1], [1, 0, 1]], block: [[0, 0, 0], [0, 1, 0], [1, 0, 0], [5, 0, 1], [5, 1, 1], [5, 2, 1]],
      safe: [[4, 0, 0], [5, 0, 1], [6, 0, 0], [4, 1, 1], [5, 1, 1], [6, 1, 1]] };
    r.nudge = {};
    for (const [k, cells] of Object.entries(boards)) {
      T.showMenu(); step(0.2); T.palmUntil = 0; T.start('connect4'); step(0.3);
      until(hisTurn, 10);
      T.g.b.fill(null); for (const [c, row, w] of cells) T.g.b[row * 7 + c] = w;
      for (const b of T.g.cols) b.classList.remove('wiggle');
      const came = until(() => T._nudged === true, 25);
      r.nudge[k] = came ? T.g.cols.filter((b) => b.classList.contains('wiggle')).map((b) => +b.dataset.c).join() : 'none';
    }
    // (d) a finger resting on a column (or one whose lift was lost: an app switch) never blocks his other taps: his newest
    // finger decides, and the resting one's lift drops nothing (the review of #201: the first finger's hold made every
    // other tap dead). After its move, his next tap plays: never stuck.
    const m0 = lab4().moves, his = () => lab4().board.filter((v) => v === 0).length, h0 = his();
    T.palmUntil = 0; pe('pointerdown', col(0), 0, 8); step(0.2);
    T.palmUntil = 0; pe('pointerdown', col(1), 1, 9); pe('pointerup', col(1), 1, 9);
    r.second = { moves: lab4().moves - m0, at1: lab4().board[1], at0: lab4().board[0], ghost: ghost() };
    step(0.3); pe('pointerup', col(0), 0, 8);
    r.rest = { mine: his() - h0, at0: lab4().board[0] };
    const back = until(() => T.turn === 0 && !T.busy && T.root.dataset.phase !== 'end', 15), b0 = his();
    T.palmUntil = 0; pe('pointerdown', col(3), 3, 10); pe('pointerup', col(3), 3, 10);
    r.lost = { back, mine: his() - b0, ghost: ghost() };
    r.ok = r.down.ghost === 2 && r.down.hold === 2 && r.down.moves === 0 && r.down.held.join() === '2' && r.moved.ghost === 5 && r.moved.held.join() === '5' && r.moved.moves === 0
      && r.up.at5 === 0 && r.up.at2 == null && r.up.ghost === null && r.up.moves === 1 && r.its.ghost === null && r.its.wiggle
      && fr.his > 30 && fr.not > 30 && !fr.bad.length && r.frames.end && r.nudge.win === '6' && r.nudge.block === '5' && r.nudge.safe === '2'
      && r.second.moves === 1 && r.second.at1 === 0 && r.second.at0 == null && r.second.ghost === null && r.rest.mine === 1 && r.rest.at0 == null
      && r.lost.back && r.lost.mine === 1 && r.lost.ghost === null;
    rows.push(r);
  }
  check('games lab · connect four: the open columns breathe on his turn only (never while a counter falls, on its turn or at the end); his finger down shows a ghost of his counter over the column under it, following the finger, and the counter drops where it lifts (none on its turn: a wiggle); his turn untouched, the nudge wiggles the column that helps (his four, blocking its four, else a middle one that does not hand it a four); a finger resting on a column (or a lost lift) never blocks his other taps: his newest finger decides and the resting one\'s lift drops nothing',
    rows.every((r) => r.ok), rows.filter((r) => !r.ok));
}
