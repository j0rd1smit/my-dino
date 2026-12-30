// The games table's hint ladder (#192; review pt3 T2, W3, S2): one for every game. A stuck child used to get one hint and
// then silence (untouched: one glow at 20 s, nothing until the sweep at 150 s; tapping wrong: one hint at 35 s, none in five
// minutes, and the game never ended). Now the hints climb and come again: 1 the thing glows and wiggles, the friend looks;
// 2 the friend peeks at it; 3 its footprints walk there; 4 it does the step with him. LADDER = 20 s untouched (or STUCK
// 40 s of his active time without a step), then 15, 20, 25 s. A step ends it; the next stuck stretch starts it again; after
// an untouched one nothing more until he touches (never nagged). Each rung is a hint for the shared level rule.
// Played here: memory and tic-tac-toe untouched (turn games), who is it (a game alone) with a child who keeps tapping but
// never picks, and the same with its last rung taken away (a game without one: the ladder stops at 3 and comes again).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const W = await import('../../src/scenes/games/whois.js');
const D = await import('../../src/scenes/games/whois-deal.js');
const { PLUGINS } = await import('../../src/scenes/games/index.js');
const r1 = (x) => Math.round(x * 10) / 10;

/** A lab park at the games table, the T. rex seated; every rung the table gives is logged ({ t, n, why }). */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map(); // (node draws no pictures: one blank picture per call, kept)
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  await H.untilAsync(() => G.table.state.all.length > 2, 10);
  const T = G.table, rungs = [], give = T._give.bind(T);
  T._give = (n) => { const ok = give(n); if (ok) rungs.push({ t: G.time, n, why: T.lad.why }); return ok; };
  const tapBoard = () => { for (const type of ['pointerdown', 'pointerup']) T.board.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 31, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: -50, clientY: -50 })); };
  return { ...H, T, rungs, tapBoard };
}
const ready = (T, k) => T.kind === k && T.turn === 0 && !T.busy;
/** The rungs from `from` on, as [seconds after t0, rung]. */
const seq = (rungs, t0, from = 0) => rungs.slice(from).map((x) => [r1(x.t - t0), x.n]);
/** Rungs 1–4 at 20, 35, 55, 80 s (a frame or two late at most). */
const onTime = (s, at) => s.length >= at.length && at.every((a, i) => s[i][1] === i + 1 && s[i][0] >= a - 0.1 && s[i][0] <= a + 0.6);

const mem = [], ttt = [], who = [], bare = [];
for (const seed of seeds()) {
  // ---------------------------------------------------------------- memory, never touched
  {
    const L = await lab(seed), r = { seed };
    if (!L) { mem.push({ ...r, missing: 'table' }); continue; }
    const { G, T, rungs, until, step } = L;
    T.start('memory');
    if (!until(() => ready(T, 'memory'), 30)) { mem.push({ ...r, missing: 'his turn' }); continue; }
    const t0 = G.time, s0 = T.g.score[0];
    until(() => rungs.length >= 1, 25);
    r.halo = T.board.querySelectorAll('.ghalo').length;
    until(() => rungs.length >= 3, 40); step(1.2);
    r.feet = T.board.querySelectorAll('.gfoot').length;
    until(() => rungs.length >= 4, 30);
    r.pair = until(() => T.g.score[0] === s0 + 1, 6); // (the friend turned a pair with him: his pile)
    r.pair &&= until(() => T.turn === 0 && !T.busy, 30); // (his turn again: at the floor they take turns, #189, so its turn comes first)
    r.rungs = seq(rungs, t0); r.why = [...new Set(rungs.map((x) => x.why))];
    // untouched on: nothing more (never nagged), the game not swept yet
    const n4 = rungs.length; step(40);
    r.more = rungs.length - n4; r.on = T.kind === 'memory';
    // a touch (on the table, not a move), then 20 s untouched: the ladder again
    L.tapBoard(); const t1 = G.time;
    until(() => rungs.length > n4, 25);
    r.again = seq(rungs, t1, n4);
    r.ok = onTime(r.rungs, [20, 35, 55, 80]) && r.why.join() === 'idle' && r.halo > 0 && r.feet > 0 && r.pair && r.more === 0 && r.on && r.again.length === 1 && r.again[0][1] === 1 && r.again[0][0] >= 19.9 && r.again[0][0] <= 21;
    mem.push(r);
  }
  // ---------------------------------------------------------------- tic-tac-toe, never touched: its last rung sets his mark
  {
    const L = await lab(seed), r = { seed };
    if (!L) { ttt.push({ ...r, missing: 'table' }); continue; }
    const { G, T, rungs, until } = L;
    T.start('ttt');
    if (!until(() => ready(T, 'ttt'), 30)) { ttt.push({ ...r, missing: 'his turn' }); continue; }
    const t0 = G.time, mine = T.g.b.filter((x) => x === 0).length;
    until(() => rungs.length >= 1, 25);
    const at = +T.lad.el?.dataset.i;
    until(() => rungs.length >= 4, 65);
    r.set = until(() => T.g.b.filter((x) => x === 0).length === mine + 1, 3);
    r.at = at; r.where = T.g.b.findIndex((x, i) => x === 0 && i === at);
    r.rungs = seq(rungs, t0);
    r.ok = onTime(r.rungs, [20, 35, 55, 80]) && r.set && r.where === at;
    ttt.push(r);
  }
  // ---------------------------------------------------------------- who is it: he taps every 3 s but never picks
  {
    const L = await lab(seed), r = { seed, rounds: [] };
    if (!L) { who.push({ ...r, missing: 'table' }); continue; }
    const { G, T, rungs, until, step } = L;
    W.forceNext((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' }).slice(0, 2)); // (two quick rounds)
    const lv0 = G.save.games.lv?.whois?.lv ?? 0;
    T.start('whois');
    let charades = 0;
    for (let k = 0; k < 2; k++) {
      if (!until(() => T.kind === 'whois' && T.g?.cur?.on && T.g.at === k && !T.busy, 30)) { r.missing = `round ${k}`; break; }
      const c = T.g.cur, t0 = G.time, n0 = rungs.length;
      for (let s = 0; s < 45 && !c.done; s++) { L.tapBoard(); step(3); }
      until(() => c.done, 5);
      charades = T.g?.charades ?? charades;
      r.rounds.push({ rungs: seq(rungs, t0, n0), helped: !!c.sig.helped, done: c.done, why: [...new Set(rungs.slice(n0).map((x) => x.why))] });
    }
    until(() => T.state.phase === 'end' || T.state.phase === 'menu', 15);
    const sig = T.lastSig, lv = G.save.games.lv?.whois?.lv ?? 0, n = rungs.length;
    Object.assign(r, { charades, hints: sig?.hints, n, y: sig?.y, lv0: r1(lv0), lv: r1(lv), done: sig?.done, how: sig?.how });
    // (40 s of his active time since the last step: in the first round the look before the pictures counts too, about 1 s:
    // the table opens his turn as the game starts)
    const ladder = (s) => s.length === 4 && s.every((x, i) => x[1] === i + 1) && s[0][0] >= 37.5 && s[0][0] <= 41 && [15, 20, 25].every((g, i) => Math.abs(s[i + 1][0] - s[i][0] - g) < 0.6);
    r.ok = !r.missing && r.rounds.length === 2 && r.rounds.every((x) => ladder(x.rungs) && x.helped && x.done && x.why.join() === 'stuck') && sig?.done && sig.hints === n && sig.y <= 0 && lv <= lv0 + 1e-9;
    who.push(r);
  }
  // ---------------------------------------------------------------- the same without its last rung (a game without one)
  {
    const L = await lab(seed), r = { seed };
    if (!L) { bare.push({ ...r, missing: 'table' }); continue; }
    const { G, T, rungs, until, step } = L, P = PLUGINS.whois, keep = { help: P.help, skill: P.skill };
    try {
      P.help = undefined; P.skill = { ...keep.skill, stuck: 6 }; // (a short stuck stretch: the mechanism, not whois's numbers)
      W.forceNext((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' }));
      T.start('whois');
      if (!until(() => T.kind === 'whois' && T.g?.cur?.on && !T.busy, 30)) { bare.push({ ...r, missing: 'the pictures' }); continue; }
      const t0 = G.time, c = T.g.cur;
      for (let s = 0; s < 30 && rungs.length < 4; s++) { L.tapBoard(); step(3); }
      r.rungs = seq(rungs, t0); r.done = c.done;
      // 1, 2, 3 (6, 21, 41 s; the first a little early: the look counts, as above), the ladder ends 25 s after the third,
      // and the next stuck stretch of 6 s starts it again (31 s after the third)
      const s = r.rungs;
      r.ok = s.length >= 4 && s.slice(0, 4).every((x, i) => x[1] === [1, 2, 3, 1][i]) && s[0][0] >= 3.5 && s[0][0] <= 6.6 && [15, 20, 31].every((g, i) => Math.abs(s[i + 1][0] - s[i][0] - g) < 0.6) && !r.done;
    } finally { P.help = keep.help; P.skill = keep.skill; }
    bare.push(r);
  }
}
check('the games table\'s hint ladder, never touched (memory): 20 s untouched the card glows and wiggles, then the friend peeks (35 s), its footprints walk there (55 s), and at 80 s it turns a pair with him; then nothing more while he does not touch (40 s); a touch, and 20 s later it starts again',
  mem.length === seeds().length && mem.every((x) => x.ok), mem);
check('the games table\'s hint ladder, never touched (tic-tac-toe): its last rung (80 s) sets his mark on the square it showed',
  ttt.length === seeds().length && ttt.every((x) => x.ok), ttt);
check('the games table\'s hint ladder in a game alone (who is it), a child who keeps tapping but never picks: 40 s without a step, then 15, 20, 25 s: the friend picks the right picture with him; the next round the ladder comes again; the game ends',
  who.length === seeds().length && who.every((x) => x.ok), who);
// (#216: the friend's act-out shows the answer; while he keeps touching it waits for his pick, which never comes (the
// friend's pick is not his): never a hint. #219 1b: the game the friend helped finish after he was stuck a minute and a
// half steps down, as a leave while stuck would; never up)
check('the level rule counts the rungs: each is a hint, the friend\'s act-outs he never answered with a pick are not (#216); the game it helped finish after he was stuck steps down (#219)',
  who.length === seeds().length && who.every((x) => !x.missing && x.hints === x.n && x.charades >= 1 && x.n >= 8 && x.how === 'struggled' && x.y === -0.7 && x.lv <= x.lv0), who.map(({ seed, hints, n, charades, y, lv0, lv, how }) => ({ seed, hints, n, charades, y, lv0, lv, how })));
check('the games table\'s hint ladder in a game without a last rung: 1, 2, 3, it ends 25 s after the third, and the next stuck stretch starts it again',
  bare.length === seeds().length && bare.every((x) => x.ok), bare);

// The ladder in the middle of a turn or a game (the second review of #192): memory with one card up shows its partner
// (another card was a sure miss, and the last rung turned the partner, not the card it showed); tic-tac-toe in the middle
// of a game sets his mark on the square it showed (its random pick drew another one in 6 of 8 seeds).
{
  const tapEl = (H, el) => { for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 33, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerdown' ? 1 : 0 })); };
  const mid = [];
  for (const seed of seeds()) {
    // memory: his first card, then nothing
    {
      const L = await lab(seed), r = { seed, k: 'memory' };
      if (!L) { mid.push({ ...r, missing: 'table' }); continue; }
      const { T, rungs, until } = L;
      T.start('memory');
      if (!until(() => ready(T, 'memory'), 30)) { mid.push({ ...r, missing: 'his turn' }); continue; }
      const free = T.g.cards.map((c, i) => i).filter((i) => !T.g.gone[i]), a = free[seed % free.length];
      T.palmUntil = 0; tapEl(L, T.g.cards[a]); L.step(0.3);
      r.up = [...T.g.up];
      const n0 = rungs.length, s0 = T.g.score[0];
      until(() => rungs.length > n0, 30);
      const partner = T.g.faces.findIndex((f, j) => j !== a && f === T.g.faces[a] && !T.g.gone[j]);
      r.shown = +T.lad.el?.dataset.i; r.partner = partner;
      until(() => rungs.length >= n0 + 4, 80);
      r.pair = until(() => T.g.score[0] === s0 + 1, 6) && T.g.gone[a] && T.g.gone[partner];
      r.ok = r.up.length === 1 && r.up[0] === a && r.shown === partner && r.pair;
      mid.push(r);
    }
    // tic-tac-toe: he plays a corner, the friend answers, then nothing
    {
      const L = await lab(seed), r = { seed, k: 'ttt' };
      if (!L) { mid.push({ ...r, missing: 'table' }); continue; }
      const { T, rungs, until } = L;
      T.start('ttt');
      if (!until(() => ready(T, 'ttt'), 30)) { mid.push({ ...r, missing: 'his turn' }); continue; }
      const corner = [0, 2, 6, 8].find((i) => T.g.b[i] == null);
      const its0 = T.g.b.filter((x) => x === 1).length;
      T.palmUntil = 0; tapEl(L, T.g.cells[corner]);
      r.mark = until(() => T.g.b[corner] === 0, 3);
      if (!r.mark || !until(() => ready(T, 'ttt') && T.g.b.filter((x) => x === 1).length > its0, 30)) { mid.push({ ...r, missing: 'his second turn', b: T.g.b }); continue; }
      const n0 = rungs.length, mine = T.g.b.filter((x) => x === 0).length;
      r.board = T.g.b.map((x) => (x == null ? '_' : x)).join('');
      until(() => rungs.length > n0, 30);
      r.shown = +T.lad.el?.dataset.i;
      until(() => rungs.length >= n0 + 4, 80);
      r.set = until(() => T.g.b.filter((x) => x === 0).length === mine + 1, 4);
      r.where = T.g.b.findIndex((x, i) => x === 0 && i === r.shown);
      r.ok = r.set && r.where === r.shown;
      mid.push(r);
    }
  }
  check('the hint ladder in the middle of a turn: memory with his first card up shows its partner, and the last rung turns that pair; tic-tac-toe mid-game sets his mark on the square it showed',
    mid.length === seeds().length * 2 && mid.every((x) => !x.missing && x.ok), mid);
}
