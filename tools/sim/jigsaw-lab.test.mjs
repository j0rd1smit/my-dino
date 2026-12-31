// The jigsaw at the games table (#174; the lab, only in a test slot): its game rules in node (#184 wave 2, ported from
// the browser's tools/smoke-games-jigsaw.mjs, one check here per check there, with its claim). The lab's park (the 'games'
// scenario), the table open with dinosaur 1; every check a new jigsaw on it, its records cleared and his level set to the
// rung the check needs (as the browser steps set it). A drag is the pointer events the game reads, on the piece's own
// element: down at the middle of the piece (where the game has it), two moves, up, on the test's clock. The board's
// rectangle is the one the table gave it in its style (node lays nothing out; the game reads the board's rectangle only to
// turn a finger's page point into a board point and to keep a piece on the board).
// What stays in the browser: the pieces' drawn shapes (pixels), the board each real screen gets beside the ✕ and the HUD
// (layout), and a finger on a piece where it is drawn (its drawn rectangle against the game's own numbers).
//   ONLY=start,hand,… runs only those parts (their names: the `part(…)` calls, and boards, screens); DUMP=stuck,taps,…
//   prints every row of those checks (their keys: CHECKS).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, resize } from './lib-story.mjs';
import * as PIC from '../../src/scenes/games/jigsaw-pic.js';
hushConsole();

const PARAMS = 'try=games&calm=weather,games&still=0';
const KN = 0.18; // (jigsaw.js: how far a knob reaches, in pieces; a piece's element is its body plus a knob's reach all round)
/** The first ladder's rung r, where it went (jigsaw.js OLD_TO_NEW, #189): the checks below were written on it. */
const OLD = (r) => [1, 2, 3, 5, 6, 9, 9, 11][r];
const BEST = { 2: [1, 0.35], 3: [3, 0.15], 4: [6, 0.12], 5: [9, 0.1], 6: [11, 0.2] }; // (jigsaw.js RUNGS: the first ladder's highest rung of each size, where it went (#189), its ghost)
const r2 = (v) => (v == null ? v : Math.round(v * 100) / 100);
const S = seeds(), nS = S.length;
const ON = (k) => !process.env.ONLY || process.env.ONLY.split(',').includes(k);

/** His jigsaw record in the shared level rule at rung r, sure of it (the next game plays exactly that rung), on this ladder (v: #189). */
function setRung(G, r) {
  G.save.games = G.save.games && typeof G.save.games === 'object' ? G.save.games : {};
  G.save.games.lv = G.save.games.lv && typeof G.save.games.lv === 'object' ? G.save.games.lv : {};
  G.save.games.lv.jigsaw = { lv: r, sd: 0.8, last: r, ys: [], n: 5, day: null, v: 2 };
}

/**
 * A dinosaur's picture kept once drawn, as the browser keeps it. Node's canvas draws nothing, so every picture is a failed
 * render there, drawn again (twice) on every ask: two models built for each face in the menu and the place's window, on
 * every menu, a third of this file's time (#226). One blank picture per ask, kept (as games-bots and lib-lessons do); a
 * picture's model draws no random numbers (PICTURE), so the park is the same. (The jigsaw's own picture draws its
 * dinosaurs itself, jigsaw-pic.js, untouched.)
 */
function keepPictures(G) {
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
}

/** The lab's park at w × h with the table open (dinosaur 1 at it) and the jigsaw in its menu. Returns the harness handles and J (below), or { err }. */
async function lab({ seed, w = 1000, h = 640 } = {}) {
  const H = await makeGame({ scenario: 'games', seed, w, h, params: PARAMS });
  const { G, step } = H;
  keepPictures(G);
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.together) G.together.off = true;
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle(); step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return { err: `no table (mode ${G.mode})` };
  if (!(await H.untilAsync(() => G.table.state?.all?.includes('jigsaw') && G.table.state.phase === 'menu', 20))) return { err: 'the jigsaw never came to the menu' };
  const T = G.table, B = T.board;
  // (the board's rectangle: where the table's layout put it, read from its style; zeros in node otherwise)
  B.getBoundingClientRect = () => { const s = B.style, l = parseFloat(s.left) || 0, t = parseFloat(s.top) || 0, bw = parseFloat(s.width) || 0, bh = parseFloat(s.height) || 0; return { left: l, top: t, width: bw, height: bh, right: l + bw, bottom: t + bh, x: l, y: t }; };
  H.JM = (await import('../../src/scenes/games/jigsaw.js')).default; // (the game's module: its screen's top, skill.top)
  return { ...H, T, J: kit(H), doc: G.hud.root.ownerDocument };
}

/** Driving the jigsaw on a table opened by lab(). */
function kit(H) {
  const { G, win, clock, step } = H, T = G.table, rnd0 = T.rnd;
  const J = {};
  J.g = () => T.g;
  J.L = () => T.state.lab;
  J.p = () => T.g.lay.p;
  /** A new jigsaw with the record he has now (from the menu, as his tap on its picture starts it). */
  J.start = () => { T.palmUntil = 0; T.start('jigsaw'); step(0.1); };
  /**
   * Ready for a new jigsaw: a game on is left (its menu is not built again: the jigsaw's start does not need it, and
   * building it costs a quarter of a second in node; the start part goes through the menu); the jigsaw's records cleared
   * (rung: his level set to it); the table's own dice.
   */
  J.menu = (rung = null) => {
    if (T.kind && T.root.dataset.phase !== 'end') T._leaveGame();
    delete G.save.games.jigsaw; if (G.save.games.lv) delete G.save.games.lv.jigsaw;
    if (rung != null) setRung(G, rung);
    H.JM._fits(null); // (the screen's top forgotten, as on a page opened at this size: his rung is dealt, the board cuts it if it must, #189)
    T.rnd = rnd0; T.palmUntil = 0;
    step(0.1);
  };
  /** A new jigsaw, records cleared, at `rung` (null: a new player's). */
  J.fresh = (rung = null) => { J.menu(rung); J.start(); };
  /** The middle of piece i on the board, where the game has it; the middle of piece i's place in the frame. */
  J.mid = (i) => { const x = T.g.pieces[i], p = J.p(); return [x.x + p / 2, x.y + p / 2]; };
  J.home = (i) => { const L = T.g.lay, x = T.g.pieces[i]; return [L.fx + (x.c + 0.5) * L.p, L.fy + (x.r + 0.5) * L.p]; };
  J.off = (i) => Math.hypot(J.mid(i)[0] - J.home(i)[0], J.mid(i)[1] - J.home(i)[1]) / J.p();
  /** Where its element is put (its style, as the game set it): the middle of its body, on the board. */
  J.drawn = (i) => { const x = T.g.pieces[i], p = J.p(), k = KN * p; return [parseFloat(x.el.style.left) + k + p / 2, parseFloat(x.el.style.top) + k + p / 2]; };
  const pe = (type, el, cx, cy, id) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: id === 7, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: cx, clientY: cy }));
  const page = (bx, by) => { const R = T.board.getBoundingClientRect(); return [R.left + bx, R.top + by]; };
  /** A finger (id) down on the middle of piece i, moved in two steps to board point (bx, by), then lifted (up: false holds it). */
  J.drag = (i, bx, by, { id = 7, up = true } = {}) => {
    const el = T.g.pieces[i].el, [x0, y0] = page(...J.mid(i)), [x1, y1] = page(bx, by);
    pe('pointerdown', el, x0, y0, id); clock.t += 40;
    pe('pointermove', el, (x0 + x1) / 2, (y0 + y1) / 2, id); clock.t += 40;
    pe('pointermove', el, x1, y1, id);
    if (up) { clock.t += 40; pe('pointerup', el, x1, y1, id); }
  };
  /** Piece i dragged to the middle of slot `to`, moved by (dx, dy) pieces (the browser's dragJs). */
  J.dragSlot = (i, to, { dx = 0, dy = 0, id = 7, up = true } = {}) => { const [hx, hy] = J.home(to), p = J.p(); J.drag(i, hx + p * dx, hy + p * dy, { id, up }); };
  /** The finger `id` lifted where piece i is now (its middle). */
  J.lift = (i, id = 7) => { const [x, y] = page(...J.mid(i)); clock.t += 40; pe('pointerup', T.g.pieces[i].el, x, y, id); };
  /** A tap on piece i: down and up at its middle, a moment apart, nothing moved. */
  J.tap = (i, id = 7) => { const el = T.g.pieces[i].el, [x, y] = page(...J.mid(i)); pe('pointerdown', el, x, y, id); clock.t += 80; pe('pointerup', el, x, y, id); };
  J.pe = pe; J.page = page;
  /** A finger moving on the board (on no piece): he is busy, the table's idle clocks start again. */
  J.busy = () => T.board.dispatchEvent(new win.PointerEvent('pointermove', { bubbles: true, buttons: 1, pointerId: 9, pointerType: 'touch' }));
  /**
   * Every loose piece into its place, in passes, a second apart: a child's pace
   * (faster, the table's random-tapping rule hears it: more than 9 taps in 3 s, taps under 0.6 s after his turn opens).
   */
  J.placeAll = () => { for (let pass = 0; pass < 4 && T.g?.pieces.some((x) => !x.placed); pass++) { step(1); for (const x of T.g.pieces) if (!x.placed && T.g) { T.palmUntil = 0; J.dragSlot(x.i, x.i); step(1); } } };
  /** The loose pieces' outlines: none overlapping another, all on the board, none on the frame (the browser's layoutJs). */
  J.layout = () => {
    const l = J.L(), [bw, bh] = l.board, [fx, fy, F] = l.frame, Lo = l.loose, bad = [];
    const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    for (let a = 0; a < Lo.length; a++) {
      for (let b = a + 1; b < Lo.length; b++) if (ov(Lo[a], Lo[b]) > 0.5) bad.push(['overlap', Lo[a].i, Lo[b].i]);
      if (Lo[a].x0 < -0.01 || Lo[a].y0 < -0.01 || Lo[a].x1 > bw + 0.01 || Lo[a].y1 > bh + 0.01) bad.push(['off', Lo[a].i]); // (a drop clamps it to the edge exactly: rounding)
      if (ov(Lo[a], { x0: fx, y0: fy, x1: fx + F, y1: fy + F }) > 0) bad.push(['frame', Lo[a].i]);
    }
    return { side: l.side, want: l.want, n: l.n, loose: Lo.length, p: l.p, cells: l.cells, board: l.board.map(Math.round), frame: l.frame, bad };
  };
  /** The second hint now: the table's progress clock run out, then the 25 s after it, the walk done. The walked piece, or null. */
  J.walk = () => {
    T._sig.active = T._sig.lastRight + 46; // (45 s of active time without a piece placed: the table's progress clock)
    if (!H.until(() => J.L().hint >= 1, 5)) return null;
    J.g().since = J.g().next; // (and the 25 s after it: the footprints walk a piece over)
    if (!H.until(() => J.L().hint >= 2, 5)) return null;
    step(1.5); // (the walk: 0.4 s, then a 0.9 s slide)
    return J.L().hintPiece;
  };
  return J;
}

// ---------------------------------------------------------------- the parts (each a new jigsaw on the seed's table)
const parts = [];
/** A part: name, the checks it feeds (their rows by seed), and run(P, seed) → { key: row }. */
const part = (name, run) => parts.push({ name, run });

part('start', (P) => {
  const { T, J, doc } = P;
  J.menu(); T.showMenu();
  const btn = T.menu.querySelector('[data-game="jigsaw"]');
  if (btn) { T.palmUntil = 0; btn.dispatchEvent(new P.win.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch' })); P.step(0.1); }
  const l = J.L();
  if (!l) return { start: { missing: 'the jigsaw did not start from its picture in the menu', btn: !!btn } };
  const rings = doc.querySelectorAll('.gprog > i').length, ghost = !!T.board.querySelector('.jghost');
  const sidesOk = !l.knobs && l.sides.every((q) => q.every((v) => v === 0)) && l.lines && !l.ref; // (square pieces: every side flat, #189)
  return { start: { ok: !!btn && T.state.rung === 0 && l.rung === 0 && l.ghostOp === 0.35 && rings === 4 && l.n === 4 && l.side === 2 && l.p >= 44 && ghost && typeof l.pic === 'string' && l.cast.length >= 1 && sidesOk && T.board.querySelectorAll('.jpiece').length === 4,
    rung: T.state.rung, ghostOp: l.ghostOp, rings, n: l.n, side: l.side, p: l.p, ghost, pic: l.pic, sides: l.sides, knobs: l.knobs } };
});

part('frame', (P) => {
  const { T, J, step } = P;
  J.fresh();
  J.dragSlot(0, 3); step(0.8); // (piece 0 dropped on the frame, in the middle of piece 3's place)
  const fr = J.layout(), m = J.L();
  const frame = { ok: !m.placed[0] && fr.bad.length === 0 && fr.loose === 4 && m.sig.miss === 1 && T.state.sig.wrong === 1 && m.sig.drops === 1 && J.off(0) > 1, placed: m.placed, bad: fr.bad, miss: m.sig.miss, wrong: T.state.sig.wrong, drops: m.sig.drops, off: r2(J.off(0)) };
  // (a drag over the frame whose lift was lost (an app switch): a new finger a second later lets it go; it slides off the
  // frame, but it is no mistake of his: #183's review, it counted as one)
  J.dragSlot(1, 3, { up: false }); step(1.2);
  const held = J.g().drag?.x.i === 1;
  J.tap(2, 8); step(0.8);
  const fr2 = J.layout(), m2 = J.L();
  const lost = { ok: held && !m2.placed[1] && fr2.bad.length === 0 && fr2.loose === 4 && m2.sig.miss === 1 && T.state.sig.wrong === 1 && !J.g().drag, held, placed: m2.placed, bad: fr2.bad, miss: m2.sig.miss, wrong: T.state.sig.wrong };
  // (…and when the same finger comes down again at once (a browser that gives the next touch the same id; the mouse is
  // always 1): the held piece is dropped there too, off the frame, not left held over the picture: #210's review)
  J.dragSlot(2, 3, { up: false }); step(0.1);
  const held3 = J.g().drag?.x.i === 2;
  J.tap(3, 7); step(0.8);
  const fr3 = J.layout(), m3 = J.L(), p2 = J.g().pieces[2];
  const same = { ok: held3 && !m3.placed[2] && fr3.bad.length === 0 && fr3.loose === 4 && m3.sig.miss === 1 && T.state.sig.wrong === 1 && !J.g().drag && !p2.el.classList.contains('drag'),
    held: held3, placed: m3.placed, bad: fr3.bad, miss: m3.sig.miss, wrong: T.state.sig.wrong, drag: p2.el.classList.contains('drag') };
  return { frame, lost, same };
});

part('hand', (P) => {
  const { T, J, step, clock } = P;
  J.fresh();
  const g = J.g(), p = J.p(), at = (i) => [g.pieces[i].x, g.pieces[i].y, g.pieces[i].el.style.left, g.pieces[i].el.style.top].join(' ');
  // (a) the second finger lands together with the first (the table's palm guard arms too), as in the browser
  J.dragSlot(1, 1, { dx: 0.3, dy: -0.1, id: 7, up: false });
  const held = J.mid(1), h1 = J.home(1), there = Math.abs(held[0] - (h1[0] + 0.3 * p)) < 1 && Math.abs(held[1] - (h1[1] - 0.1 * p)) < 1;
  const was2 = at(2);
  J.dragSlot(2, 2, { id: 8 });
  const a = { drag: J.L().drag, placed2: g.pieces[2].placed, same2: at(2) === was2, still1: J.mid(1).every((v, k) => Math.abs(v - held[k]) < 0.5) };
  J.lift(1, 7); step(0.3);
  a.in1 = g.pieces[1].placed; a.after = J.L().drag;
  // (b) a hand that lands later, the piece held a while (no palm: only the one-finger rule stops it)
  step(1);
  J.dragSlot(0, 0, { dx: 0.3, dy: 0.1, id: 7, up: false });
  const held0 = J.mid(0);
  clock.t += 300; // (longer apart than a palm's fingers landing together: 150 ms)
  const was3 = at(3);
  J.dragSlot(3, 3, { id: 8 });
  const b = { drag: J.L().drag, palm: T._palm(), placed3: g.pieces[3].placed, same3: at(3) === was3, still0: J.mid(0).every((v, k) => Math.abs(v - held0[k]) < 0.5) };
  J.lift(0, 7); step(0.3);
  b.in0 = g.pieces[0].placed; b.after = J.L().drag;
  return { hand: { ok: there && a.drag === 1 && !a.placed2 && a.same2 && a.still1 && a.in1 && a.after === null && b.drag === 0 && !b.palm && !b.placed3 && b.same3 && b.still0 && b.in0 && b.after === null, there, a, b } };
});

part('alone', (P) => {
  const { G, T, J, until, doc } = P;
  (G.save.learn ??= {}).jigsaw = 2; // (a child who knows the jigsaw: no first-time hand, which is help too, in these 20 s)
  J.fresh();
  const t0 = G.time;
  const early = until(() => T._nudged === true || J.L().hint > 0, 19); // (nothing before 20 s untouched)
  const came = until(() => T._nudged === true, 3);
  const slot = [...doc.querySelectorAll('.jslot.hint')].map((e) => +e.dataset.i), wiggle = [...doc.querySelectorAll('.jpiece.wiggle')].map((e) => +e.dataset.i), l = J.L();
  return { alone: { ok: !early && came && slot.length === 1 && JSON.stringify(wiggle) === JSON.stringify(slot) && !l.placed[slot[0]] && l.hintPiece === slot[0] && l.hint === 1 && l.sig.hints === 1 && T.state.sig.hints === 1,
    early, came, t: r2(G.time - t0), slot, wiggle, hint: l.hint, piece: l.hintPiece, sig: l.sig.hints, table: T.state.sig?.hints } };
});

part('end', (P) => {
  const { G, T, J, step, until, doc } = P;
  // (a) as the browser played it: a drop on the frame, one piece in, the idle hint, the rest in
  J.fresh();
  J.dragSlot(0, 3); step(1);
  J.dragSlot(1, 1, { dx: 0.3, dy: -0.1 }); step(0.5);
  const nudged = until(() => T._nudged === true, 30);
  for (const i of [0, 2, 3]) { T.palmUntil = 0; J.dragSlot(i, i, { dx: -0.2, dy: 0.25 }); step(1); }
  const ended = until(() => T.state.phase === 'end', 5);
  const rec = G.save.games.jigsaw, sig = T.state.lastSig, lv = G.save.games.lv.jigsaw, log0 = rec.log?.at(-1);
  const e = { nudged, ended, last: T.state.last, result: T.root.dataset.result, glow: !!doc.querySelector('.jframe')?.classList.contains('done'), done: rec.done,
    rings: [...doc.querySelectorAll('.gprog > i')].map((r) => r.classList.contains('on')), sig, lv: r2(lv.lv), log0, keys: Object.keys(rec) };
  const end = { ok: nudged && ended && e.last?.game === 'jigsaw' && e.last.r === 1 && e.result === 'together' && e.glow && e.done === 1 && e.rings.length === 4 && e.rings.every(Boolean)
    && sig?.done && sig.rung === 0 && sig.right === 4 && sig.err === 1 && sig.hints === 1 && sig.y <= 0 && Math.round(lv.lv) === 0 && !('level' in rec)
    && log0?.done === true && log0.left === false && log0.n === 4 && log0.placed === 4 && log0.hints === 1 && log0.miss === 1 && log0.drops >= 5 && log0.t > 0 && !('_sig' in rec), ...e };
  // (b) a clean, quick game but for the idle hint: still not up (the hint alone holds him; the browser's game had a mistake too)
  J.fresh();
  const n2 = until(() => T._nudged === true, 30);
  for (let i = 0; i < 4; i++) { T.palmUntil = 0; J.dragSlot(i, i, { dx: 0.1, dy: -0.1 }); step(0.3); }
  const e2 = until(() => T.state.phase === 'end', 5), s2 = T.state.lastSig, lv2 = G.save.games.lv.jigsaw;
  const hinted = { ok: n2 && e2 && s2?.done && s2.err === 0 && s2.hints === 1 && !s2.random && s2.y <= 0 && lv2.lv <= 1e-9, t: s2?.t, err: s2?.err, hints: s2?.hints, random: s2?.random, why: s2?.why, y: s2?.y, lv: r2(lv2.lv) };
  return { end, hinted };
});

part('up', (P) => {
  const { G, T, J, step, until, doc } = P;
  J.fresh();
  const c0 = { rung: T.state.rung, n: J.L().n };
  for (let i = 0; i < 4; i++) { T.palmUntil = 0; J.dragSlot(i, i, { dx: 0.1, dy: -0.1 }); step(1); }
  const ended = until(() => T.state.phase === 'end', 5), sig = T.state.lastSig, lv = G.save.games.lv.jigsaw.lv;
  const menu = until(() => T.state.phase === 'menu', 30);
  J.start();
  const nx = { rung: T.state.rung, n: J.L().n, ghost: J.L().ghostOp, rings: doc.querySelectorAll('.gprog > i').length, knobs: J.L().knobs };
  return { up: { ok: c0.rung === 0 && c0.n === 4 && ended && menu && sig?.done && sig.err === 0 && sig.hints === 0 && sig.y > 0.3 && !sig.random && lv > 0.5 && nx.rung === 1 && nx.n === 4 && nx.knobs && nx.ghost === 0.35 && nx.rings === 4,
    c0, ended, menu, sig: sig && { t: sig.t, err: sig.err, hints: sig.hints, y: sig.y, random: sig.random, why: sig.why }, lv: r2(lv), nx } };
});

part('down', (P) => {
  const { G, T, J, until } = P;
  J.fresh(OLD(3));
  const l0 = J.L(), slow0 = { rung: T.state.rung, n: l0.n, side: l0.side, ghost: l0.ghostOp, snap: l0.snap };
  const q = J.walk(); // (the two hints: the progress clock's, then the walk)
  T._sig.active += 300; // (a very slow game: 5 minutes more of active time)
  J.placeAll();
  const ended = until(() => T.state.phase === 'end', 10), sig = T.state.lastSig, lv = G.save.games.lv.jigsaw.lv;
  const menu = until(() => T.state.phase === 'menu', 30);
  J.start();
  const dn = { rung: T.state.rung, n: J.L().n, ghost: J.L().ghost, lines: J.L().lines };
  // (#189: a game with two hints drops him as far as his level says, the free fall: from rung 5 (4 × 4) to his level's
  // rung, a 3 × 3 one: 4, no ghost but the outlines)
  return { down: { ok: slow0.rung === 5 && slow0.n === 16 && slow0.ghost === 0.3 && slow0.snap === 0.4 && q != null && ended && menu && sig?.done && sig.hints === 2 && sig.right === 16 && !sig.random && sig.y < 0 && lv < 4.5 && dn.rung === Math.round(lv) && dn.rung === 4 && dn.n === 9 && dn.ghost === 0 && dn.lines,
    slow0, walked: q, ended, menu, sig: sig && { t: sig.t, hints: sig.hints, right: sig.right, y: sig.y, random: sig.random, why: sig.why }, lv: r2(lv), down: dn } };
});

part('mash', (P) => {
  const { G, T, J, step, until } = P;
  J.fresh(OLD(1));
  const lv0 = G.save.games.lv.jigsaw.lv;
  for (let k = 0; k < 4; k++) { for (let i = 0; i < 9; i++) { T.palmUntil = 0; J.dragSlot(i, (i + 4) % 9); } step(0.5); }
  const mash = { wrong: T.state.sig.wrong, placed: J.L().placed.filter(Boolean).length, drops: J.L().sig.drops };
  J.placeAll();
  const ended = until(() => T.state.phase === 'end', 10), sig = T.state.lastSig, lv = G.save.games.lv.jigsaw.lv;
  return { mash: { ok: mash.wrong >= 27 && mash.placed === 0 && ended && sig?.done && sig.err >= 27 && sig.y <= 0 && lv <= lv0 + 1e-9, lv0, mash, ended, sig: sig && { err: sig.err, y: sig.y, random: sig.random }, lv: r2(lv) } };
});

part('pics', (P, seed) => {
  const { G, T, J, step } = P;
  const go = () => { const pics = []; for (let k = 0; k < 10; k++) { J.start(); pics.push(J.L().pic); T._leaveGame(); step(0.1); } return pics; };
  J.menu();
  const pics = go(), kept = G.save.games.jigsaw.pics, kinds = new Set(pics.map((p) => p.split(':')[0])), places = new Set(pics.map((p) => p.split(':')[2]));
  // (again with the table's dice cut down to a few values: only a handful of pictures can come, so without the record's
  // last ten one would come twice; the jigsaw draws its picture with the table's dice, T.rnd)
  J.menu();
  const vals = Array.from({ length: 14 }, (_, k) => ((seed * 7919 + k * 104729) % 1000) / 1000);
  let n = 0; T.rnd = () => vals[n++ % vals.length];
  const pics2 = go(), kept2 = G.save.games.jigsaw.pics;
  J.menu();
  return { pics: { ok: new Set(pics).size === 10 && JSON.stringify(kept) === JSON.stringify(pics) && kinds.size >= 5 && places.size >= 3, pics, kept, kinds: kinds.size, places: places.size },
    tight: { ok: new Set(pics2).size === 10 && JSON.stringify(kept2) === JSON.stringify(pics2), pics: pics2 } };
});

part('stuck', (P) => {
  const { T, J, step, until, doc } = P;
  J.fresh(OLD(1));
  const p = J.p();
  // (a finger moving about on the board every 3 s, never placing a piece: busy, so the table's idle nudge never comes)
  const stuck = (lvl) => { for (let k = 0; k < 40; k++) { J.busy(); if (until(() => J.L().hint >= lvl, 3)) return true; } return false; };
  const ok1 = stuck(1), l1 = J.L(), q = l1.hintPiece;
  const h1 = { hint: l1.hint, since: r2(l1.since), piece: q, nudged: T._nudged, slot: [...doc.querySelectorAll('.jslot.hint')].map((e) => +e.dataset.i), wiggle: [...doc.querySelectorAll('.jpiece.wiggle')].map((e) => +e.dataset.i) };
  if (!ok1 || q == null) return { stuck: { missing: 'no first hint', h1 } };
  const far = () => { const a = J.drawn(q), b = J.home(q); return Math.hypot(a[0] - b[0], a[1] - b[1]) / p; };
  const d1 = far(), ok2 = stuck(2);
  step(0.7);
  const feet = doc.querySelectorAll('.jfoot').length;
  step(1.2);
  const l2 = J.L(), d2 = far(), off = J.off(q);
  const h2 = { hint: l2.hint, since: r2(l2.since), hints: l2.sig.hints, placed: l2.placed[q], d1: r2(d1), d2: r2(d2), off: r2(off), feet };
  return { stuck: { ok: ok2 && h1.hint === 1 && h1.since >= 45 && h1.since < 49 && !h1.nudged && h1.slot.length === 1 && h1.slot[0] === q && h1.wiggle.includes(q)
    && h2.hint === 2 && h2.since >= 70 && h2.since < 75 && feet > 0 && d2 < d1 && d2 >= 0.45 && Math.abs(d2 - off) < 0.02 && !h2.placed && h2.hints === 2, h1, h2 } };
});

part('taps', (P) => {
  const { T, J, step } = P;
  J.fresh(OLD(1));
  let q = J.walk();
  let taps, later;
  if (q == null) taps = { missing: 'no walk' };
  else {
    const g = J.g(), at = (i) => [g.pieces[i].x, g.pieces[i].y, g.pieces[i].el.style.left, g.pieces[i].el.style.top].join(' ');
    const snapOut = J.off(q) > g.snap, other = J.L().placed.findIndex((v, i) => !v && i !== q), L = g.lay, [cx, cy] = J.mid(q);
    const onFrame = cx > L.fx && cx < L.fx + L.F && cy > L.fy && cy < L.fy + L.F, walkedOff = r2(J.off(q));
    const p0 = at(other), miss0 = J.L().sig.miss, wrong0 = T.state.sig.wrong;
    T.palmUntil = 0; J.tap(other); step(0.6);
    const p1 = at(other), miss1 = J.L().sig.miss, wrong1 = T.state.sig.wrong;
    T.palmUntil = 0; J.tap(q); step(0.5);
    const tapIn = J.L().placed[q];
    taps = { ok: other >= 0 && snapOut && p0 === p1 && miss1 === miss0 && wrong1 === wrong0 && tapIn, q, other, walkedOff, onFrame, snapOut, p0, p1, miss0, miss1, tapIn };
  }
  // the piece the friend walked over, once another piece went in (no longer the one it helps with), still lying by its
  // place: a tap leaves it there and is no mistake (before the fix: a mistake that slid it away)
  J.fresh(OLD(1));
  q = J.walk();
  if (q == null) later = { missing: 'no walk' };
  else {
    const g = J.g(), y = J.L().placed.findIndex((v, i) => !v && i !== q);
    T.palmUntil = 0; J.dragSlot(y, y); step(1);
    const at = () => [g.pieces[q].x, g.pieces[q].y, g.pieces[q].el.style.left, g.pieces[q].el.style.top].join(' ');
    const a0 = at(), m0 = J.L().sig.miss, hint = J.L().hint, off = r2(J.off(q));
    T.palmUntil = 0; J.tap(q); step(0.6);
    const a1 = at(), m1 = J.L().sig.miss;
    later = { ok: J.L().placed[y] && hint === 0 && off > g.snap && a0 === a1 && m1 === m0 && !J.L().placed[q], q, y, hint, off, a0, a1, m0, m1 };
  }
  return { taps, later };
});

// played well (#214): a child who only taps, never drags (each piece goes in by a tap on the one the friend walked over)
// finishes, the party plays, but no star: none of the pieces was his; one who drags them in is paid
part('well', (P) => {
  const { G, T, J, step, until } = P;
  J.fresh(OLD(0)); G.save.games.stars = null;
  let n = 0;
  for (let k = 0; k < 6 && T.g && T.g.pieces.some((x) => !x.placed); k++) { const q = J.walk(); if (q == null) break; T.palmUntil = 0; J.tap(q); step(0.6); n++; }
  const ended = until(() => T.state.phase === 'end', 5), sig = T.state.lastSig, tapped = { ended, n, done: sig?.done, good: sig?.good, well: sig?.well, stars: G.save.games.stars };
  until(() => T.state.phase === 'menu', 30);
  J.fresh(OLD(0)); G.save.games.stars = null;
  for (let i = 0; i < 4; i++) { T.palmUntil = 0; J.dragSlot(i, i); step(1.5); }
  const e2 = until(() => T.state.phase === 'end', 5), s2 = T.state.lastSig, dragged = { ended: e2, done: s2?.done, good: s2?.good, well: s2?.well, stars: G.save.games.stars };
  // (half his own: two dragged in, two tapped in after the walk: paid; one of four dragged: not)
  const mixed = (own) => {
    until(() => T.state.phase === 'menu', 30);
    J.fresh(OLD(0)); G.save.games.stars = null;
    for (let i = 0; i < own; i++) { T.palmUntil = 0; J.dragSlot(i, i); step(1.5); }
    for (let k = 0; k < 6 && T.g && T.g.pieces.some((x) => !x.placed); k++) { const q = J.walk(); if (q == null) break; T.palmUntil = 0; J.tap(q); step(0.6); }
    const e = until(() => T.state.phase === 'end', 5), s = T.state.lastSig;
    return { ended: e, done: s?.done, good: s?.good, well: s?.well, stars: G.save.games.stars };
  };
  const one = mixed(1), two = mixed(2);
  // (a smear: the walked piece pushed 0.3 of a piece sideways, never towards its place: in by the friend's walk, not his,
  // the review of #216, P4)
  until(() => T.state.phase === 'menu', 30);
  J.fresh(OLD(0)); G.save.games.stars = null;
  let sm = 0;
  for (let k = 0; k < 6 && T.g && T.g.pieces.some((x) => !x.placed); k++) {
    const q = J.walk(); if (q == null) break;
    T.palmUntil = 0;
    const [mx, my] = J.mid(q), p = J.p(), [hx, hy] = J.home(q), dx = hx - mx, dy = hy - my, d = Math.hypot(dx, dy) || 1;
    J.drag(q, mx - (dy / d) * 0.3 * p, my + (dx / d) * 0.3 * p); step(0.6); sm++;
  }
  const e3 = until(() => T.state.phase === 'end', 5), s3 = T.state.lastSig, smear = { ended: e3, n: sm, done: s3?.done, good: s3?.good, well: s3?.well, stars: G.save.games.stars };
  return { well: { ok: ended && n === 4 && tapped.done && tapped.good === false && tapped.well === 0 && tapped.stars == null && e2 && dragged.good && dragged.well === 1 && dragged.stars === 2
    && one.done && one.well === 0.25 && one.good === false && one.stars == null && two.done && two.well === 0.5 && two.good && two.stars === 2
    && smear.ended && smear.n >= 4 && smear.done && smear.well === 0 && smear.good === false && smear.stars == null, tapped, dragged, one, two, smear } };
});

part('slide', (P) => {
  const { T, J, step } = P;
  /**
   * A finger on piece i while it slides: down on it, then to its place and lifted. Where it lay when caught, as a share
   * of the way from where its slide began to where it was going (0 … 1); whether the finger took it; whether it went in.
   */
  const catchIt = (i, from) => {
    const x = J.g().pieces[i], to = [x.x, x.y], sliding = !!x.sliding, [ox, oy] = J.page(0, 0), [mx, my] = J.page(...J.mid(i));
    T.palmUntil = 0; J.pe('pointerdown', x.el, mx, my, 7);
    const D = J.g().drag, took = D?.x === x, at = [x.x, x.y];
    const len = (to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2, k = len ? ((at[0] - from[0]) * (to[0] - from[0]) + (at[1] - from[1]) * (to[1] - from[1])) / len : null;
    const H = { x: T.g.lay.fx + x.c * T.g.lay.p, y: T.g.lay.fy + x.r * T.g.lay.p }; // (its place: the finger there, as far from it as when it took the piece)
    if (took) { J.pe('pointermove', x.el, ox + H.x + D.dx, oy + H.y + D.dy, 7); J.pe('pointerup', x.el, ox + H.x + D.dx, oy + H.y + D.dy, 7); }
    step(0.6); // (and past the end of the slide it was in: it stays put)
    return { sliding, took, k: r2(k), placed: x.placed, sl: !!x.sl };
  };
  // (a) dropped on the frame (on piece 3's place): it slides off to a free cell (0.3 s); caught a third of the way
  J.fresh();
  const p = J.p(), [hx, hy] = J.home(3);
  J.dragSlot(0, 3); step(0.1);
  const frame = catchIt(0, [hx - p / 2, hy - p / 2]);
  // (b) the friend's walk (the second hint: a 0.9 s slide towards its place); caught on the way
  J.fresh();
  const q = (() => { T._sig.active = T._sig.lastRight + 46; if (!P.until(() => J.L().hint >= 1, 5)) return null; J.g().since = J.g().next; if (!P.until(() => J.L().hint >= 2, 5)) return null; return J.L().hintPiece; })();
  let walk = { missing: 'no walk' };
  if (q != null) { const x = J.g().pieces[q], from = [x.x, x.y]; P.until(() => x.sliding, 2); step(0.35); walk = catchIt(q, from); }
  // (c) caught and dropped on the frame again at once: its new slide is not cut short by the end of the first one
  J.fresh();
  J.dragSlot(0, 3); step(0.1);
  // (down on it mid-slide, back onto piece 3's place: the finger where the piece's middle comes on that place. Caught
  // mid-slide, the piece is held where it is drawn, not where its slide ends (J.mid), so the finger is that far from it:
  // dragSlot's finger dropped it up and left by that, on seed 7 within its own snap (58.2 px of 58.5), and it went in)
  const again = {};
  {
    const x = J.g().pieces[0], [ox, oy] = J.page(0, 0), [mx, my] = J.page(...J.mid(0)), [hx, hy] = J.home(3), p = J.p();
    T.palmUntil = 0; J.pe('pointerdown', x.el, mx, my, 7);
    const D = J.g().drag; again.took = D?.x === x;
    if (again.took) { const fx = ox + hx - p / 2 + D.dx, fy = oy + hy - p / 2 + D.dy; P.clock.t += 40; J.pe('pointermove', x.el, fx, fy, 7); P.clock.t += 40; J.pe('pointerup', x.el, fx, fy, 7); }
    again.placed = x.placed;
  }
  again.sliding = !!J.g().pieces[0].sliding;
  step(0.28); again.still = !!J.g().pieces[0].sliding; // (0.38 s after the first slide began: it would have ended at 0.35)
  step(0.3); again.end = !J.g().pieces[0].sliding;
  // (d) only tapped while it slides off the frame: it goes on to where it was going (not left half on the frame), no mistake
  J.fresh();
  J.dragSlot(0, 3); step(0.1);
  const x0 = J.g().pieces[0], end = [x0.x, x0.y], miss = J.g().sig.miss, [tx, ty] = J.page(...J.mid(0));
  T.palmUntil = 0; J.pe('pointerdown', x0.el, tx, ty, 8); J.pe('pointerup', x0.el, tx, ty, 8);
  step(0.5);
  const tapped = { at: [r2(x0.x - end[0]), r2(x0.y - end[1])], miss: J.g().sig.miss - miss, stopped: !x0.sliding };
  const good = (c) => c.sliding && c.took && c.k > 0.05 && c.k < 0.95 && c.placed && !c.sl;
  return { slide: { ok: good(frame) && good(walk) && again.took && !again.placed && again.sliding && again.still && again.end && tapped.at[0] === 0 && tapped.at[1] === 0 && !tapped.miss && tapped.stopped, frame, walk, again, tapped } };
});

// (#191) the hand comes again: 8 s after the first one went, if he has not dragged a piece; once a piece went in, 8 s after it
// (not sooner), at a corner-ish piece again; and never while the table's own hint is on
part('again', (P) => {
  const { G, T, J, step, until } = P;
  if (G.save.learn) delete G.save.learn.jigsaw;
  J.fresh(); G.coach.ready();
  const shows = () => G.coach.log.filter((l) => l.skill === 'jigsaw').length;
  const r = {};
  until(() => G.coach.cur?.key === 'jigsaw', 8); until(() => !G.coach.cur, 6); let t = T.g.clock, n = shows();
  r.back = until(() => shows() > n, 12) ? r2(T.g.clock - t) : null;
  until(() => !G.coach.cur, 6);
  const i = T.g.coachX?.i ?? 0; T.palmUntil = 0; J.dragSlot(i, i); t = T.g.clock; n = shows();
  r.placed = J.L().placed[i];
  r.early = until(() => shows() > n, 7.5);
  r.after = until(() => shows() > n, 3) ? r2(T.g.clock - t) : null;
  // (that piece's hand again 8 s after it went, as the first piece's second came: each piece its own back-off, not the
  // fourth hand of the game's, which would wait 12 s)
  until(() => !G.coach.cur, 6); t = T.g.clock; n = shows();
  r.next = until(() => shows() > n, 14) ? r2(T.g.clock - t) : null;
  // the table's hint on: the hand goes and stays away
  // (held on all along: its last rung's own step would end it)
  until(() => !G.coach.cur, 6); T.lad ??= {}; const was = T.lad.on; n = shows();
  r.withHint = until(() => { T.lad.on = true; return shows() > n; }, 20); T.lad.on = was;
  r.ok = r.back >= 7.5 && r.back <= 10 && r.placed && !r.early && r.after >= 7.9 && r.after <= 10.5 && r.next >= 7.5 && r.next <= 10 && !r.withHint;
  return { again: r };
});

part('coach', (P) => {
  const { G, T, J, step, until } = P;
  const hands = (from) => G.coach.log.slice(from).filter((l) => l.skill === 'jigsaw');
  // (a) a first-timer's game: 2 s in, the coach's hand glides from a loose piece to its place (as drawn on the page)
  if (G.save.learn) delete G.save.learn.jigsaw;
  J.fresh(); G.coach.ready();
  let n0 = G.coach.log.length;
  const h0 = T._sig?.hints ?? 0;
  const t0 = T.g.clock ?? 0, came = until(() => G.coach.cur?.key === 'jigsaw', 8), e = hands(n0)[0], i = T.g.coachX?.i ?? T.g.hintX?.i;
  const a = { came, t: r2((T.g.clock ?? 0) - t0), help: (T._sig?.hints ?? 0) - h0, pend: T._sig?.pend?.length ?? 0 }; // (the hand teaches the game: never a hint, not even one waiting for a long pause, owner #211 2b)
  if (e && i != null) { const [fx, fy] = J.page(...J.mid(i)), [hx, hy] = J.page(...J.home(i)); a.from = r2(Math.hypot(e.fx - fx, e.fy - fy)); a.to = r2(Math.hypot(e.x - hx, e.y - hy)); }
  // (b) his finger on the piece: the hand goes; dragged into its place, it counts once
  T.palmUntil = 0; J.dragSlot(i, i, { up: false });
  const b = { gone: G.coach.cur?.key !== 'jigsaw' };
  J.lift(i); b.placed = J.L().placed[i]; b.learn = G.save.learn?.jigsaw ?? 0;
  step(2);
  // (c) the piece the friend walked over, only tapped into its place: the game helped, it does not count
  T._sig.active = T._sig.lastRight + 46;
  const c = { hint: until(() => J.L().hint >= 1, 5) };
  J.g().since = J.g().next; c.walk = until(() => J.L().hint >= 2, 5);
  const q = J.L().hintPiece; step(1.4);
  if (q != null) { T.palmUntil = 0; J.tap(q); }
  c.placed = q != null && J.L().placed[q]; c.learn = G.save.learn?.jigsaw ?? 0;
  step(2);
  // (d) a second piece dragged in: learned; no hand for the rest of the game, nor in the next one
  const k = J.L().placed.findIndex((v) => !v);
  T.palmUntil = 0; J.dragSlot(k, k);
  const d = { placed: J.L().placed[k], learn: G.save.learn?.jigsaw ?? 0, learned: G.coach.learned('jigsaw') };
  n0 = G.coach.log.length; step(12); d.after = hands(n0).length;
  J.fresh(); n0 = G.coach.log.length; step(12); d.next = hands(n0).length;
  const ok = came && a.t <= 6 && a.help === 0 && a.pend === 0 && a.from < 2 && a.to < 2 && b.gone && b.placed && b.learn === 1 && c.hint && c.walk && c.placed && c.learn === 1
    && d.placed && d.learn === 2 && d.learned && d.after === 0 && d.next === 0;
  return { coach: { ok, a, b, c, d } };
});

part('stale', (P, seed) => {
  // the picture's dinosaurs are drawn under the icons' stale-picture guard (#183): a key of their own on each snapshot (the
  // guard compares a picture with the last one only under a key), and a copy the guard turns down drawn once more, then
  // left out. An icon renderer that turns down every first try and records the keys (node draws no pixels).
  const keys = [];
  const fake = { size: 192, renderer: { setSize() {} }, _init() {}, failed: false, _key: null,
    snapshot(group, o) { keys.push(this._key); this.failed = keys.length % 2 === 1; const c = document.createElement('canvas'); c.width = c.height = o.size; return c; } };
  const pool = ['parasaurolophus', 'stegosaurus', 'triceratops'].map((sp) => ({ sp, seed: 900 + seed, stage: 2, outfit: null, own: true })); // (seeds of their own: not drawn before)
  const rec = PIC.recipe(pool, [], 5, (() => { let i = seed; return () => ((i = (i * 9301 + 49297) % 233280) / 233280); })());
  PIC.draw(rec, fake);
  const n = rec.cast.length;
  return { stale: { ok: n >= 1 && keys.length === 2 * n && keys.every((k) => typeof k === 'string' && k.startsWith('jigsaw:')) && fake._key === null, n, keys: keys.slice(0, 4) } };
});

// (last: its leaves and dice must not change the parts before it)
part('away', (P) => {
  const { G, T, J, step, until } = P;
  until(() => T.state.phase === 'menu', 30);
  J.fresh(OLD(2));
  const lv0 = G.save.games.lv.jigsaw.lv;
  for (let k = 0; k < 3; k++) { step(3); const x = T.g.pieces.find((q) => !q.placed); T.palmUntil = 0; J.dragSlot(x.i, x.i); step(0.5); }
  const h0 = T._sig.hints;
  step(60);
  const live = T._sig.hints - h0, walked = J.L().hint;
  const x = () => { T._leaveGame('x'); T.showMenu(); }; // (what the ✕ does, table.close(), but the table stays open for the parts after)
  x();
  const s = T.state.lastSig, lv = G.save.games.lv.jigsaw.lv;
  const away = { ok: live >= 2 && walked >= 2 && s?.left === 'x' && s.hints === 0 && !s.struggle && s.how === 'bored' && lv === lv0, live, walked, how: s?.how, hints: s?.hints, struggle: s?.struggle, lv0, lv };
  // all in, the ✕ before the party (the game's 0.5 s): finished, its result 1, paid
  until(() => T.state.phase === 'menu', 30);
  J.fresh(OLD(0)); G.save.games.stars = null;
  for (let i = 0; i < 4; i++) { T.palmUntil = 0; J.dragSlot(i, i); if (i < 3) step(1.5); }
  step(0.2);
  const before = T.state.phase;
  x();
  const s2 = T.state.lastSig, rec = G.save.games.jigsaw;
  const last = { ok: before === 'jigsaw' && s2?.done && s2.left === 'x' && s2.good && G.save.games.stars === 2 && rec?.done === 1, before, done: s2?.done, left: s2?.left, good: s2?.good, stars: G.save.games.stars, recDone: rec?.done };
  return { away, last };
});

part('ref', (P) => {
  // the empty frame with the picture to copy beside it (#189, rung 10: 5 × 5): a piece dropped on that picture slides off
  // it to a free cell (it would hide what he copies), no mistake of his; the screen turned smaller mid-game (a phone),
  // where the picture has no room beside the pieces: it goes, the frame shows the outlines instead (never harder than the
  // rung), and comes back with the room
  const { G, T, J, step } = P;
  J.fresh(10);
  const l0 = J.L(), i = T.g.pieces.findIndex((x) => !x.placed), [rx, ry, rs] = l0.ref ?? [0, 0, 0], miss0 = T.g.sig.miss;
  T.palmUntil = 0; J.drag(i, rx + rs / 2, ry + rs / 2); step(0.8);
  const me = J.L().loose.find((q) => q.i === i), onRef = me && !(me.x1 <= rx || me.x0 >= rx + rs || me.y1 <= ry || me.y0 >= ry + rs);
  const drop = { onRef, miss: T.g.sig.miss - miss0, placed: J.L().placed[i] };
  resize(P, 667, 375); step(0.2);
  const small = { ref: J.L().ref, outlines: J.L().outlines, op: +T.g.ghost.style.opacity, hidden: !!T.g.ref.hidden, p: J.p(), tight: !!T.g.lay.tight, rung: J.L().rung };
  resize(P, 1000, 640); step(0.2);
  const back = { ref: J.L().ref, outlines: J.L().outlines, op: +T.g.ghost.style.opacity, hidden: !!T.g.ref.hidden };
  // (4 × 4 in an empty frame, rung 8, on a phone with no room for the picture beside it: the pieces as big as 4 × 4 with
  // the outlines, rung 7, would be on that board; not shrunk as if the picture were still there)
  J.fresh(8); resize(P, 700, 360); step(0.2);
  const [bw, bh] = J.L().board, four = { p: J.p(), ref: J.L().ref, outlines: J.L().outlines, tight: !!T.g.lay.tight, want: P.JM._choose(bw, bh, 7).p };
  resize(P, 1000, 640); step(0.2);
  void G;
  return { ref: { ok: !!l0.ref && l0.side === 5 && !l0.lines && drop.onRef === false && drop.miss === 0 && !drop.placed
    && small.ref === null && small.outlines && small.op === 0.35 && small.hidden && small.p >= 44 && small.rung === 10
    && !!back.ref && !back.outlines && back.op === 0 && !back.hidden && four.ref === null && four.outlines && !four.tight && four.p === four.want && four.p > 44, drop, small, back, four } };
});

// ---------------------------------------------------------------- run them: one table per seed
const CHECKS = [
  ['start', 'start', 'jigsaw: in the menu; it starts at rung 0 of the shared level rule: 4 big square pieces (every side flat: only the picture tells where one goes, #189) with a picture of its own and its strong ghost and the outlines in the frame, a ring a piece in the shared row (how they are drawn: the browser)'],
  ['frame', 'frame', 'jigsaw: a piece dropped on the frame, not on its place, slides off to a free cell (none on the frame, none overlapping); the mistake is counted (T.wrong)'],
  ['frame', 'lost', 'jigsaw: a drag over the frame whose lift was lost (an app switch) is let go when a new finger comes a second later: it slides off the frame, and it is no mistake of his (#183)'],
  ['frame', 'same', 'jigsaw: …and when the same finger comes down again at once (the same pointer id), the held piece is dropped too: off the frame, no mistake, not left held over the picture (#210)'],
  ['hand', 'hand', 'jigsaw: a second finger (a whole hand) is ignored while one piece is dragged, landing with the first finger or later (its moves never move the held piece); dropped near its place (30 % off) the piece snaps in'],
  ['alone', 'alone', 'jigsaw: left alone (20 s untouched), the frame\'s spot of a loose piece glows and that piece wiggles (a hint, counted)'],
  ['end', 'end', 'jigsaw: all pieces in: the party for both, the picture glows, every ring filled; with a hint in it the game does not move him up (rung 0 again); its signals are in its log and the table\'s (4 right, a wrong, a hint)'],
  ['end', 'hinted', 'jigsaw: a game he needed a hint in never moves him up, even with no mistake and quick otherwise (the idle hint, then all 4 straight in)'],
  ['up', 'up', 'jigsaw: a clean, fast game moves him up: the next puzzle is rung 1, 4 jigsaw pieces with knobs and the strong ghost (4 rings)'],
  ['down', 'down', 'jigsaw: the rung says the size and the ghost (rung 5: 16 pieces, ghost 0.3); a slow game with two hints moves him down as far as his level says: the next is rung 4, 9 pieces, no ghost but the outlines'],
  ['mash', 'mash', 'jigsaw: random drags (36 drops on the frame, none in place), then finished: his level does not go up'],
  ['pics', 'pics', 'jigsaw: a different picture every game (ten in a row, none twice, the record remembers the last ten); many kinds of dinosaur and places'],
  ['pics', 'tight', 'jigsaw: none of the last ten pictures comes back, also when the dice could give only a handful'],
  ['stuck', 'stuck', 'jigsaw: stuck while moving about (no piece placed): after 45 s (the table\'s progress clock) a piece that fits wiggles and its place glows; 25 s later the friend\'s footprints walk it most of the way (not in: he does the last bit)'],
  ['taps', 'taps', 'jigsaw: a tap on a loose piece leaves it where it was, no mistake; a tap on the piece the friend walked over (on the frame or half on it, out of its snap: before, a mistake that slid it away) puts it in, so a child who taps but never drags is never stuck'],
  ['slide', 'slide', 'jigsaw: a piece sliding (off the frame, or walked over by the friend) can be caught on the way: the finger takes it where it is drawn (part of the way along its slide, no jump) and it goes into its place where it is dropped; dropped on the frame again, its new slide runs its own time; only tapped, it goes on to where it was sliding, no mistake (review pt3 J3: the finger was ignored)'],
  ['coach', 'coach', 'jigsaw: the first games show how (#196): 2 s in the coach\'s hand glides from a loose piece to its place (never a hint: it teaches the game, #211 2b); it goes when his finger takes a piece; a piece he drags in counts for the lesson, one the friend walked over and he only tapped does not; two dragged in and it is learned: no hand for the rest of that game or the next'],
  ['again', 'again', 'jigsaw: the first games (#191): the hand comes again 8 s after the first one went while no piece went in; after a piece went in, not for 8 s, then again, and 8 s after that hand (each piece its own back-off); never while the table\'s hint is on'],
  ['stale', 'stale', 'jigsaw: the picture\'s dinosaurs are drawn under the icons\' stale-picture guard (a key of their own on every snapshot), and one the guard turns down is drawn once more (#183)'],
  ['taps', 'later', 'jigsaw: a tap on the piece the friend walked over, once another piece went in, leaves it where it lies by its place, no mistake'],
  ['well', 'well', 'jigsaw: played well (#214): a child who only taps (each piece in by a tap on the one the friend walked over) finishes with the party but no star; one who drags them in is paid; half dragged in (2 of 4) is paid, one of four is not; the walked piece smeared a little sideways into its place is the friend\'s, not his (no star)'],
  ['away', 'away', 'jigsaw: three pieces in, then a minute untouched (the hints and the friend\'s walk shown to nobody), then the ✕ with no touch first: no hints counted, not stuck: bored, his level stays (#216)'],
  ['ref', 'ref', 'jigsaw: the empty frame with the picture to copy beside it (#189): a piece dropped on that picture slides off it, no mistake of his; the screen smaller mid-game, with no room for the picture beside the pieces: it goes and the frame shows the outlines (never harder than the rung), and it comes back with the room'],
  ['away', 'last', 'jigsaw: the ✕ in the half second between the last piece going in and the party: a finished game (all in, its result), played well, its star paid'],
];
const got = Object.fromEntries(CHECKS.map(([, k]) => [k, []]));
const todo = parts.filter((x) => ON(x.name));
if (todo.length) {
  for (const seed of S) {
    const P = await lab({ seed });
    for (const { name, run } of todo) {
      let res;
      if (P.err) res = null;
      else { try { res = run(P, seed); } catch (e) { res = { threw: String(e?.stack ?? e).split('\n').slice(0, 2).join(' | ') }; } } // (a part that throws is a failed row, the next part still runs)
      for (const [pn, k] of CHECKS) if (pn === name) got[k].push(res && res[k] ? { seed, ...res[k] } : { seed, missing: P.err ?? res?.threw ?? 'no row' });
    }
  }
  if (process.env.DUMP) for (const k of process.env.DUMP.split(',')) console.log(k, JSON.stringify(got[k]));
  for (const [pn, k, name] of CHECKS) if (ON(pn)) check(`${name} (${nS} parks)`, got[k].length === nS && got[k].every((x) => x.ok), { bad: got[k].filter((x) => !x.ok) });
}

// ---------------------------------------------------------------- the 44 px rule on the bigger boards (pure)
if (ON('boards')) {
  const M = (await import('../../src/scenes/games/jigsaw.js')).default;
  const wide = [[578, 371, 5], [776, 779, 6], [755, 814, 6], [398, 371, 6]].map(([w, h, s]) => { const l = M._choose(w, h, OLD(s === 5 ? 6 : 7)); return { w, h, side: l.side, p: l.p, cells: l.free.length, F: l.F }; }); // (the first ladder's 5 × 5 and 6 × 6 rungs)
  check('jigsaw: on the bigger boards of the table for games he plays alone, 5 × 5 fits a phone and 6 × 6 a tablet, pieces at least 44 px; today\'s phone board plays 4 × 4 (the first ladder\'s rungs, where they went)',
    wide[0].side === 5 && wide[1].side === 6 && wide[2].side === 6 && wide[3].side === 4 && wide.every((x) => x.p >= 44 && x.cells >= x.side * x.side), wide);
  // (#189: a board too small for 4 × 4 with the picture to copy beside it (rung 8) plays 4 × 4 with the outlines (rung 7),
  // as many pieces as before the longer ladder, not 3 × 3; its top for the next games is that rung)
  const { RUNGS } = await import('../../src/scenes/games/jigsaw.js');
  const small = [[520, 300], [560, 330]].map(([w, h]) => { const all = RUNGS.map((_, r) => M._choose(w, h, r)), t = all[14]; return { w, h, top: t.rung, side: t.side, p: t.p, ref: !!t.ref, ok: all.every((L, r) => L.rung <= r && L.p >= 44 && L.side === RUNGS[L.rung].side && !!L.ref === RUNGS[L.rung].ref && (r > t.rung || L.rung === r)) }; });
  // (the picture to copy: under the frame where the board is tall enough, else at the top of the right-hand column; on
  // the board, off the frame and off every loose piece's cell, at least 72 px; every board above, every rung with one)
  const refs = [];
  for (const [w, h] of [[578, 371], [650, 300], [560, 330], [776, 779], [1000, 640], [700, 900]]) for (let r = 0; r <= 14; r++) {
    const L = M._choose(w, h, r), R = L.ref; if (!RUNGS[L.rung].ref) { if (R) refs.push({ w, h, r, extra: true }); continue; }
    const off = (x0, y0, x1, y1) => x1 <= R.x || x0 >= R.x + R.s || y1 <= R.y || y0 >= R.y + R.s;
    refs.push({ w, h, r, at: R && [R.x, R.y, R.s], under: R && R.y > L.fy + L.F, ok: !!R && R.s >= 72 && R.x >= 0 && R.y >= 0 && R.x + R.s <= w && R.y + R.s <= h && off(L.fx, L.fy, L.fx + L.F, L.fy + L.F) && L.free.every((c) => off(c.x, c.y, c.x + L.c, c.y + L.c)) });
  }
  check(`jigsaw: the picture to copy beside an empty frame lies on the board, off the frame and every loose piece's cell, at least 72 px: under the frame on a tall board, at the top of the right-hand column on a short one (${[...new Set(refs.filter((x) => x.at).map((x) => `${x.w}×${x.h} ${x.under ? 'under' : 'right'}`))].join(', ')})`,
    refs.every((x) => x.ok) && refs.some((x) => x.under) && refs.some((x) => x.ok && !x.under), refs.filter((x) => !x.ok));
  check(`jigsaw: every board plays the highest rung at or below his that fits (pieces at least 44 px): a small board where 4 × 4 has no room for the picture to copy plays 4 × 4 with the outlines (rung 7), not 3 × 3; every rung up to the board's top as it is (${small.map((x) => `${x.w}×${x.h}: top ${x.top}, ${x.side}×${x.side}@${x.p}${x.ref ? ' with the picture' : ''}`).join('; ')})`,
    small[0].top === 7 && small[0].side === 4 && small.every((x) => x.ok && x.side === 4), small);
}

// ---------------------------------------------------------------- every screen: 16 and 36 pieces
if (ON('screens')) {
  const M = (await import('../../src/scenes/games/jigsaw.js')).default, tops = [];
  const screens = [], t36 = [], phone = [];
  for (const seed of S) {
    // (one park a seed, the window turned to each screen: the table lays the board out for the new size, as on a page
    // opened at that size; checked once: the same boards, frames and pieces as three new pages, a third of the time)
    const P = await lab({ seed });
    for (const [w, h, name] of [[844, 390, 'phone'], [1180, 820, 'tablet'], [820, 1180, 'upright']]) {
      if (P.err) { screens.push({ seed, name, missing: P.err }); continue; }
      const { T, J, step } = P;
      resize(P, w, h);
      for (const lv of [4, 6]) {
        try {
          if (lv === 6) M._fits(null); // (the screen's top forgotten: rung 11 is dealt and the board cuts it, as a phone's first big puzzle)
          J.fresh(OLD(lv === 4 ? 3 : 7));
          if (lv === 6) tops.push({ seed, name, top: M.skill.top, fits: M._fits() }); // (this screen's top for his next games, #189)
          const s = J.layout(), l = J.L(), rung = { t: T.state.rung, g: l.rung, sig: l.sig.rung, ghost: l.ghostOp };
          screens.push({ seed, name, lv, ...s, rung, ok: s.bad.length === 0 && s.loose === s.n && s.p >= 44 && s.side <= lv && (name === 'phone' || s.side === lv) });
          // (#189: the highest rung of 5 × 5 below 11 is 10, the empty frame with the picture beside it)
          // (the picture to copy on a phone's wide board: on the board, beside the frame, under none of the loose pieces)
          const off = (q, [x, y, w]) => q.x1 <= x || q.x0 >= x + w || q.y1 <= y || q.y0 >= y + w, [fx, fy, F] = l.frame, R = l.ref;
          const refIn = !!R && R[0] >= 0 && R[1] >= 0 && R[0] + R[2] <= l.board[0] && R[1] + R[2] <= l.board[1] && off({ x0: fx, y0: fy, x1: fx + F, y1: fy + F }, R) && l.loose.every((q) => off(q, R));
          if (name === 'phone' && lv === 6) phone.push({ seed, ok: s.want === 6 && s.side === 5 && s.p >= 44 && rung.t === 10 && rung.g === 10 && rung.sig === 10 && l.ghost === 0 && !l.lines && refIn && l.n === 25,
            want: s.want, side: s.side, p: s.p, rung, n: l.n, lines: l.lines, ref: l.ref, board: l.board });
          if (name === 'tablet' && lv === 6) {
            // 36 pieces: knobs and holes both, the border flat, each knob in its neighbour's hole; on the bare table a piece
            // stays where it is put, on another piece it slides off to a free cell
            const all = l.sides.flat(), n = l.side;
            const border = l.sides.every((q, i) => { const r = Math.floor(i / n), c = i % n; return (q[0] === 0) === (r === 0) && (q[2] === 0) === (r === n - 1) && (q[3] === 0) === (c === 0) && (q[1] === 0) === (c === n - 1); });
            const fit = l.sides.every((q, i) => { const r = Math.floor(i / n), c = i % n; return (c === n - 1 || q[1] === -l.sides[i + 1][3]) && (r === n - 1 || q[2] === -l.sides[i + n][0]); });
            const ov = (a, b) => Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0);
            const spare = l.free.map((c) => ({ x0: c.x, y0: c.y, x1: c.x + l.cell, y1: c.y + l.cell })).find((b) => !l.loose.some((q) => ov(q, b)));
            // (the mover: a piece whose knobs differ left and right, and top and bottom, so a slide to the cell's own place would show)
            const mover = l.loose.find((q) => (l.sides[q.i][1] > 0) !== (l.sides[q.i][3] > 0) && (l.sides[q.i][0] > 0) !== (l.sides[q.i][2] > 0))?.i ?? l.loose[0].i;
            if (!spare) t36.push({ seed, missing: 'no spare cell' });
            else {
              const sx = (spare.x0 + spare.x1) / 2, sy = (spare.y0 + spare.y1) / 2;
              T.palmUntil = 0; J.drag(mover, sx, sy); step(0.6);
              const stay = { placed: J.L().placed[mover], at: J.mid(mover).map(r2), want: [r2(sx), r2(sy)], drawn: J.drawn(mover).map(r2) };
              const other = J.L().loose.find((q) => q.i !== mover), ox = (other.x0 + other.x1) / 2, oy = (other.y0 + other.y1) / 2;
              T.palmUntil = 0; J.drag(mover, ox, oy); step(0.8);
              const off = J.layout(), moved = Math.hypot(J.mid(mover)[0] - ox, J.mid(mover)[1] - oy) / J.p();
              t36.push({ seed, ok: all.includes(1) && all.includes(-1) && border && fit && !stay.placed && Math.abs(stay.at[0] - sx) < 0.5 && Math.abs(stay.at[1] - sy) < 0.5 && Math.abs(stay.drawn[0] - sx) < 0.5 && Math.abs(stay.drawn[1] - sy) < 0.5 && off.bad.length === 0 && moved > 0.5 && J.L().sig.miss === 0,
                border, fit, both: all.includes(1) && all.includes(-1), mover, stay, moved: r2(moved), bad: off.bad, miss: J.L().sig.miss });
            }
          }
        } catch (e) { screens.push({ seed, name, lv, missing: String(e?.stack ?? e).split('\n').slice(0, 2).join(' | ') }); }
      }
    }
  }
  check(`jigsaw: 36 pieces have knobs and holes (both kinds; each knob meets its neighbour's hole; how they are drawn: the browser), the border flat; a piece put on the bare table stays there, one dropped on another piece slides off to a free cell (${nS} parks)`,
    t36.length === nS && t36.every((x) => x.ok), { bad: t36.filter((x) => !x.ok) });
  check(`jigsaw: on a phone the 6 × 6 puzzle (rung 11) is cut smaller (pieces at least 44 px), and played and scored as the highest rung of that size below it (5 × 5: rung 10, the empty frame with the picture to copy beside it, on the board, off the frame and the pieces, #189) (${nS} parks; the phone's real board: the browser)`,
    phone.length === nS && phone.every((x) => x.ok), { bad: phone.filter((x) => !x.ok) });
  // (a phone's board ends at 5 × 5, rung 10: the finder never deals it rung 11–14; a tablet's at 8 × 8, the whole ladder)
  check(`jigsaw: the screen sets the top: after a game on a phone the ladder ends at rung 10 (5 × 5), on a tablet and an upright one at 14 (8 × 8) (#189; ${tops.map((x) => `${x.name} ${x.top}`).slice(0, 3).join(', ')})`,
    tops.length === 3 * nS && tops.every((x) => x.top === (x.name === 'phone' ? 10 : 14)), tops);
  check(`jigsaw: on a phone, a tablet and an upright tablet, at 16 and 36 pieces, every loose piece starts on the board, off the frame and on none of the others, none under 44 px (${nS} parks; the boards as node lays the table out: the real screens' boards, the browser)`,
    screens.length === 6 * nS && screens.every((x) => x.ok), { bad: screens.filter((x) => !x.ok), sides: screens.map((s) => `${s.name}/${s.lv}:${s.side}@${s.p}`).slice(0, 6) });
}

// ---------------------------------------------------------------- every rung, to its end (#189)
// A big tablet's board (the whole ladder fits it: 8 × 8 at 44 px or more): a child who drags every piece to its place
// plays each rung to its end, the party and his star, on that rung, as many pieces as its side says; the rung's knobs as
// the ladder says (square pieces at the floor; no ghost; the empty frame with the picture to copy beside it, none of the
// loose pieces on it, nor the frame); the first ladder's rungs where OLD_TO_NEW puts them, as they were. And a game's
// expected time grows up the ladder, the floor's as before.
if (ON('rungs')) {
  const M = (await import('../../src/scenes/games/jigsaw.js')), P0 = M.default, rows = [];
  const FIRST = [[2, 0.35, 0.45], [3, 0.35, 0.4], [3, 0.15, 0.4], [4, 0.3, 0.4], [4, 0.12, 0.35], [5, 0.25, 0.35], [5, 0.1, 0.35], [6, 0.2, 0.35]]; // (the first ladder, jigsaw.js until #189)
  const P = await lab({ seed: S[0], w: 1600, h: 1000 });
  for (let rung = 0; rung <= 14 && !P.err; rung++) {
    const { G, T, J, until } = P;
    try {
      P0._fits(null); J.fresh(rung); G.save.games.stars = null;
      const l = J.L(), R = M.RUNGS[rung], lay = J.layout(), st0 = G.save.stars;
      const off = (q, [x, y, w]) => q.x1 <= x || q.x0 >= x + w || q.y1 <= y || q.y0 >= y + w, [fx, fy, F] = l.frame;
      const refOk = R.ref ? !!l.ref && l.ref[2] >= 72 && l.loose.every((q) => off(q, l.ref)) && off({ x0: fx, y0: fy, x1: fx + F, y1: fy + F }, l.ref) && l.ref[0] >= 0 && l.ref[1] >= 0 && l.ref[0] + l.ref[2] <= l.board[0] && l.ref[1] + l.ref[2] <= l.board[1] : !l.ref;
      // what the frame shows (node draws no pixels: the calls counted, the board one pixel wider so it is drawn again): the
      // picture in the frame only with a ghost, as strong as the ghost (or the outlines' 0.35), an outline a piece only
      // with lines, and the picture to copy only beside an empty frame
      const g = T.g, cg = g.ghost.getContext('2d'), cr = g.ref.getContext('2d'), drawn = { pic: 0, line: 0, ref: 0 };
      cg.drawImage = () => drawn.pic++; cg.stroke = () => drawn.line++; cr.drawImage = () => drawn.ref++;
      resize(P, 1600 + (rung % 2 ? 0 : 1), 1000); P.step(0.2);
      const show = { ...drawn, op: +g.ghost.style.opacity, hidden: !!g.ref.hidden };
      const showOk = show.pic === (R.ghost > 0 ? 1 : 0) && show.line === (R.lines ? R.side ** 2 : 0) && show.ref === (R.ref ? 1 : 0) && show.hidden === !R.ref && show.op === (R.ghost || (R.lines ? 0.35 : 0));
      J.placeAll();
      const ended = until(() => T.state.phase === 'end', 10), sig = T.state.lastSig;
      rows.push({ rung, show, ok: l.rung === rung && l.n === R.side ** 2 && l.knobs === R.knobs && l.ghost === R.ghost && l.lines === R.lines && refOk && showOk && l.p >= 44 && !lay.bad.length
        && (R.knobs ? l.sides.flat().some((v) => v !== 0) : l.sides.flat().every((v) => v === 0)) && ended && sig?.done && sig.rung === rung && sig.err === 0 && !sig.random && sig.star && G.save.stars > st0,
        n: l.n, p: l.p, side: l.side, ref: l.ref, bad: lay.bad.slice(0, 2), sig: sig && { rung: sig.rung, done: sig.done, err: sig.err, star: sig.star, random: sig.random } });
    } catch (e) { rows.push({ rung, missing: String(e?.stack ?? e).split('\n').slice(0, 2).join(' | ') }); }
  }
  // (a park from before the longer ladder: his record of the first ladder's rung 3, no version, opens on rung 5)
  let old = null;
  if (!P.err) { const { G, T, J } = P; P0._fits(null); J.menu(3); delete G.save.games.lv.jigsaw.v; J.start(); old = { rung: T.state.rung, n: J.L().n, rec: { lv: G.save.games.lv.jigsaw.lv, last: G.save.games.lv.jigsaw.last, v: G.save.games.lv.jigsaw.v } }; }
  const oldOk = old?.rung === 5 && old.n === 16 && old.rec.lv === 5 && old.rec.last === 5 && old.rec.v === 2;
  const sk = P0.skill, map = M.OLD_TO_NEW[1], first = FIRST.every(([side, ghost, snap], i) => { const R = M.RUNGS[map[i]]; return i === 5 || (R.side === side && R.ghost === ghost && R.snap === snap && R.knobs && R.lines && !R.ref); });
  // (a game's time grows with every rung but the knobs' (rung 1: the same four pieces, their shapes a help); E and a piece's
  // pause go back a little where the outlines come back with more pieces, but an empty frame allows more slips than the
  // outlines at its size)
  const grow = M.RUNGS.every((R, r) => r < 2 || (sk.T(r) > sk.T(r - 1) + 1e-9 && (R.lines || M.RUNGS[r - 1].side !== R.side || sk.E(r) > sk.E(r - 1))));
  const floor = sk.T(0) === sk.T(1) && sk.E(0) === 3 && M.RUNGS[0].snap === 0.45 && M.RUNGS[0].ghost === 0.35;
  check(`jigsaw: a child who drags every piece in plays every rung to its end with his star (${rows.map((r) => `${r.rung}:${r.side}×${r.side}@${r.p}`).join(' ')}); the knobs as the ladder says; the first ladder's rungs where they went, as they were (a record of its rung 3 opens on 5); a game's expected time grows with every rung from 2, an empty frame allows more slips than the outlines, the floor's numbers as the first ladder's; what the frame shows (the ghost, the outlines, the picture to copy) as the rung says`,
    rows.length === 15 && rows.every((r) => r.ok) && first && grow && floor && oldOk, { bad: rows.filter((r) => !r.ok), first, grow, floor, old });
  P0._fits(null);
}

// ---------------------------------------------------------------- the screen changes mid-game (review pt3 J4)
// A phone's address bar sliding in, a smaller phone's shape, a turn upright and back; a tablet's game on a phone's
// screen. The pieces are cut already: they never get smaller than MIN_PIECE (44 px; before: 41, 37 and 40 px on the phone,
// 36 px for the tablet's 6 × 6), every loose piece stays on the board and off the frame (on a board too small they may lie
// closer, overlapping), and a piece still goes into its place after it.
if (ON('resize')) {
  const rows = [];
  for (const seed of S) {
    const P = await lab({ seed, w: 844, h: 390 }); // (one park a seed, turned to each start's screen before its jigsaw: as a page opened at that size, J.menu; until #226 a park each)
    for (const [w0, h0, rung, path] of [[844, 390, OLD(7), [[844, 340], [667, 375], [390, 844], [844, 390]]], [1180, 820, OLD(7), [[844, 390], [1180, 820]]]]) {
      const r = { seed, at: `${w0}x${h0}`, sizes: [] };
      if (P.err) { rows.push({ ...r, missing: P.err }); continue; }
      const { T, J, step } = P;
      try {
        resize(P, w0, h0); step(0.2);
        J.fresh(rung);
        r.side = J.L().side; r.sizes.push(J.p());
        r.bad = [];
        for (const [w, h] of path) {
          resize(P, w, h); step(0.2);
          const s = J.layout(), bad = s.bad.filter((b) => b[0] !== 'overlap' || !T.g.lay.tight);
          r.sizes.push(`${w}x${h}:${s.p}${T.g.lay.tight ? ' tight' : ''}`);
          if (s.p < 44 || bad.length || s.loose !== s.n) r.bad.push({ w, h, p: s.p, bad: bad.slice(0, 3), loose: s.loose });
        }
        const i = T.g.pieces.findIndex((x) => !x.placed);
        T.palmUntil = 0; J.dragSlot(i, i); step(0.5);
        r.placed = J.L().placed[i];
        r.ok = !r.bad.length && r.placed && r.side >= 5;
      } catch (e) { r.missing = String(e?.stack ?? e).split('\n').slice(0, 2).join(' | '); }
      rows.push(r);
    }
  }
  check(`jigsaw: the screen changes mid-game (a phone's address bar, a smaller phone, a turn and back; a tablet's 6 × 6 on a phone): the pieces stay at least 44 px, every loose piece on the board and off the frame, and a piece still goes into its place (${nS} parks)`,
    rows.length === 2 * nS && rows.every((x) => x.ok), { bad: rows.filter((x) => !x.ok), sizes: rows.slice(0, 2).map((x) => x.sizes) });
}

// …and on real phones (#210): the 44 px floor gives way (pieces as big as fit, under 44 px) only on a board too small for
// the whole frame at 44 px. Does that happen on a phone? Every common phone in landscape (the game turns phones sideways),
// its biggest puzzle (rung 7: 6 × 6 wanted, cut to what fits), then the address bar coming in (56 px less) and going: the
// pieces stay at least 44 px every time, none of these boards squeezes them. (With the address bar in, five of the nine
// have too few cells at that size: the loose pieces' cells overlap, lay.tight, as designed (#201), rather than shrink.)
if (ON('phones')) {
  const rows = [];
  const P = await lab({ seed: S[0], w: 568, h: 320 }); // (one park, turned to each phone before its jigsaw: as a page opened at that size, J.menu; until #226 a park each)
  for (const [w0, h0] of [[568, 320], [640, 360], [667, 375], [740, 360], [780, 360], [812, 375], [844, 390], [915, 412], [932, 430]]) {
    const r = { at: `${w0}x${h0}` };
    if (P.err) { rows.push({ ...r, missing: P.err }); continue; }
    const { T, J, step } = P;
    try {
      resize(P, w0, h0); step(0.2);
      J.fresh(OLD(7));
      r.side = J.L().side; r.p = [J.p()];
      for (const [w, h] of [[w0, h0 - 56], [w0, h0]]) { resize(P, w, h); step(0.2); r.p.push(J.p()); r.tight = r.tight || !!T.g.lay.tight; }
      r.ok = r.p.every((p) => p >= 44);
    } catch (e) { r.missing = String(e?.stack ?? e).split('\n').slice(0, 2).join(' | '); }
    rows.push(r);
  }
  check(`jigsaw: on every common phone in landscape (568 × 320 to 932 × 430), its biggest puzzle and the address bar coming in and going, the pieces stay at least 44 px (${rows.map((x) => `${x.at}: ${x.side}×${x.side} ${x.p?.join('/')}${x.tight ? ' tight' : ''}`).join('; ')})`,
    rows.length === 9 && rows.every((x) => x.ok), rows.filter((x) => !x.ok));
}

// …and while a piece is held (#210): the drag's numbers were the old board's (its grab offset, where it came from), so the
// piece was drawn on the new board where it had been scattered until the finger moved, and a tap or a lost lift put it back
// at the old board's pixels. Now it stays under the finger (the same point of it), and a lift where the finger was when the
// screen changed is no mistake of his, though the frame came under it there (it slides off); it still goes into its place.
// Three holds a size: still, one piece across, and on the spot where the new screen's frame comes. And a fourth: after the
// change the finger drags it on, onto another piece's place in the frame, and lifts there: that is a mistake of his again
// (only a lift where the finger was at the change is let off: the review of #210).
if (ON('dragresize')) {
  const rows = [];
  for (const seed of S) {
    // (one park a seed: each case a new jigsaw on it, the window turned back to the phone first, as the screens part turns
    // one park to each screen; until #226 a new park for each of the 16, a second each: the same deal 16 times a seed,
    // now each case its own picture and pieces)
    const P = await lab({ seed, w: 844, h: 390 });
    let at0 = null; // (the board of the first case, on the park as it opened: every case starts on it)
    for (const [w1, h1] of [[667, 375], [390, 844], [844, 340], [1180, 820]]) { // (the last: bigger pieces, the finger on the same point of the piece)
      for (const how of ['held', 'moved', 'frame', 'drag']) {
        const r = { seed, to: `${w1}x${h1}`, how };
        if (P.err) { rows.push({ ...r, missing: P.err }); continue; }
        const { T, J, step, clock } = P;
        try {
          resize(P, 844, 390); step(0.2);
          J.fresh(OLD(7));
          r.at = J.L().board.map(Math.round).join('x'); at0 ??= r.at; // (the board it started on: the phone's, every case)
          const g = T.g, i = g.pieces.findIndex((x) => !x.placed), x = g.pieces[i], el = x.el, p0 = J.p();
          let [bx, by] = J.mid(i);
          if (how === 'moved') bx += p0;
          if (how === 'frame') { // (where the new screen's frame will be: laid out there once, and back; the layout of a size is the same each time)
            resize(P, w1, h1); step(0.2);
            const L1 = g.lay, [px, py] = J.page(L1.fx + L1.F / 2, L1.fy + L1.F / 2);
            resize(P, 844, 390); step(0.2);
            const R0 = T.board.getBoundingClientRect(); bx = px - R0.left; by = py - R0.top;
          }
          const [fx, fy] = J.page(bx, by);
          J.drag(i, bx, by, { up: false });
          const miss0 = g.sig.miss, wrong0 = T._sig?.wrong ?? 0;
          resize(P, w1, h1); step(0.2);
          const p = J.p(), B = T.board.getBoundingClientRect(), [dx, dy] = J.drawn(i);
          const ex = Math.max(-p * 0.3, Math.min(B.width - p * 0.7, fx - B.left - p / 2)) + p / 2, ey = Math.max(-p * 0.3, Math.min(B.height - p * 0.7, fy - B.top - p / 2)) + p / 2;
          r.under = +Math.hypot(dx - ex, dy - ey).toFixed(1); // (its middle under the finger, as a move there would put it)
          const L = g.lay, cx = ex, cy = ey; r.onFrame = cx > L.fx && cx < L.fx + L.F && cy > L.fy && cy < L.fy + L.F;
          let [ux, uy] = [fx, fy];
          if (how === 'drag') { // (on to another piece's place in the new frame: a drop on the frame, not its own place)
            const q = g.pieces.find((o) => o !== x && Math.hypot(o.c - x.c, o.r - x.r) >= 2), [hx, hy] = J.home(q.i), R1 = T.board.getBoundingClientRect();
            [ux, uy] = [R1.left + hx, R1.top + hy];
            clock.t += 40; J.pe('pointermove', el, (fx + ux) / 2, (fy + uy) / 2, 7); clock.t += 40; J.pe('pointermove', el, ux, uy, 7); step(0.1);
          }
          clock.t += 40; J.pe('pointerup', el, ux, uy, 7); step(0.6);
          r.miss = g.sig.miss - miss0; r.wrong = (T._sig?.wrong ?? 0) - wrong0; r.held = !!g.drag;
          // (tidy: on the board, off the frame; over another loose piece no more than a drop may leave it, as the game's drop
          // rule has it (12 % of a piece); the scatter's own pieces never overlap)
          const Lo = J.L().loose, me = Lo.find((q) => q.i === i), ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
          r.over = me ? +(Math.max(0, ...Lo.filter((q) => q !== me).map((q) => ov(me, q))) / (p * p)).toFixed(3) : 0;
          // (the piece he let go may lie on the frame's edge as much as the game's own drop rule lets any drop: under 12 % of a
          // piece, jigsaw.js `onEdge`; its knob over the edge hides nothing. Every other piece: none. The nightly's seeds 9 and
          // 10 left 1–3 % of a piece's knob over the edge on a tablet, after the parts before had dealt other pictures)
          const Fr = { x0: J.L().frame[0], y0: J.L().frame[1], x1: J.L().frame[0] + J.L().frame[2], y1: J.L().frame[1] + J.L().frame[2] };
          r.edge = me ? +(ov(me, Fr) / (p * p)).toFixed(3) : 0;
          r.bad = J.layout().bad.filter((b) => (b[0] !== 'overlap' || (!L.tight && b[1] !== i && b[2] !== i)) && !(b[0] === 'frame' && b[1] === i && r.edge <= 0.12));
          T.palmUntil = 0; J.dragSlot(i, i); step(0.5);
          r.placed = J.L().placed[i];
          const mine = how === 'drag' ? 1 : 0; // (a drag on to the frame after the change: his mistake, counted)
          r.ok = r.under < 1 && r.miss === mine && r.wrong === mine && !r.held && !r.bad.length && r.over <= 0.12 && r.placed && r.at === at0;
        } catch (e) { r.missing = String(e?.stack ?? e).split('\n').slice(0, 2).join(' | '); }
        rows.push(r);
      }
    }
  }
  check(`jigsaw: the screen changes while a piece is held (a smaller phone, a turn upright, the address bar, a tablet): the piece stays under the finger, a lift there is no mistake of his (${rows.filter((x) => x.onFrame).length} of ${rows.length} over the new frame) and leaves the board tidy, and it still goes into its place; dragged on after the change on to another place in the frame, the lift there is his mistake again (#210)`,
    rows.length === 16 * nS && rows.every((x) => x.ok) && rows.filter((x) => x.how === 'frame').every((x) => x.onFrame), rows.filter((x) => !x.ok || (x.how === 'frame' && !x.onFrame)).length ? rows.filter((x) => !x.ok || (x.how === 'frame' && !x.onFrame)) : rows.slice(0, 9));
}

// ---------------------------------------------------------------- a turned phone keeps his level (the review of #189 step 6, A1)
// A rung-10 player on a phone (844 × 390: its top is rung 10) turns it upright mid-game (360 × 740: that board's top is
// 4) and finishes it. The screen's top caps only the rung dealt, never his level: it wiped 10 to 4.49 for good, the cap
// was the screen's (skill.top), now the ladder's own (skill.max). The next game, dealt on the top the upright board left
// (4: a smaller puzzle, cut), played well, does not move him down (sig.cut); the game after plays his rung again (his last
// rung is the one his level gave, not the cut one, so no crawl back up).
if (ON('turnlevel')) {
  const rows = [];
  for (const seed of S) {
    const P = await lab({ seed, w: 844, h: 390 }), r = { seed };
    if (P.err) { rows.push({ ...r, missing: P.err }); continue; }
    const { G, T, J, step, until } = P;
    const rec = () => G.save.games.lv.jigsaw, play = (half) => {
      const n = T.g.pieces.length;
      for (let i = 0; i < (half ? Math.floor(n / 2) : n); i++) if (!T.g.pieces[i].placed) { T.palmUntil = 0; J.dragSlot(i, i); step(1); }
    };
    try {
      J.menu(10); J.start();
      r.r1 = T.g.rung; play(true);
      resize(P, 360, 740); step(0.5); r.top1 = H_top(P);
      play(false); J.placeAll(); r.end1 = until(() => T.state.phase === 'end', 5);
      r.lv1 = rec().lv; r.y1 = T.state.lastSig?.y;
      resize(P, 844, 390); step(0.5);
      P.JM._fits(4); // (the top the upright board left, if no layout ran since: the next game is dealt on it)
      J.start(); r.r2 = T.g.rung; r.cut2 = !!T.cut;
      play(false); J.placeAll(); r.end2 = until(() => T.state.phase === 'end', 5);
      r.lv2 = rec().lv; r.y2 = T.state.lastSig?.y;
      J.start(); r.r3 = T.g.rung; r.top3 = H_top(P);
      // (and the game's own cut: a page opened upright, nothing known of the screen yet: his rung is dealt, the board's
      // first layout cuts it, and played well it leaves his level and sureness as they were)
      T._leaveGame(); step(0.2); resize(P, 360, 740); step(0.5); P.JM._fits(null);
      const sd4 = rec().sd; J.start(); r.r4 = T.g.rung; r.cut4 = !!T.cut;
      play(false); J.placeAll(); r.end4 = until(() => T.state.phase === 'end', 5);
      r.lv4 = rec().lv; r.sd4 = [sd4, rec().sd];
      r.ok = r.r1 === 10 && r.top1 === 4 && r.end1 && r.lv1 >= 10 && r.r2 === 4 && r.cut2 && r.end2 && r.y2 > 0 && r.lv2 >= r.lv1 - 1e-3 && r.r3 === 10
        && r.r4 < 10 && r.cut4 && r.end4 && r.lv4 >= r.lv1 - 1e-3 && r.sd4[0] === r.sd4[1];
    } catch (e) { r.missing = String(e?.stack ?? e).split('\n').slice(0, 2).join(' | '); }
    rows.push(r);
  }
  check('jigsaw: a phone turned upright mid-game keeps his level (a rung-10 game finished upright leaves it at 10 or more, not 4.49); a game the screen cut smaller (dealt on its top, or cut by the board\'s first layout), played well, does not move him down nor change his sureness, and the next plays his rung again',
    rows.length === nS && rows.every((x) => x.ok), rows.filter((x) => !x.ok));
}
function H_top(P) { return P.JM.skill.top; }

// ---------------------------------------------------------------- the stuck hint waits longer on the grown-up rungs (the review of #189 step 6, A3)
// A grown-up hunting for one piece of 49 (rung 12, about 11 s a piece) or 64 (rung 14, 16 s) went 45 s without placing
// one in about half and nearly all of his games: the stuck hint came, counted, and held him back. Now the table waits six
// of the rung's own seconds a piece (at least 45 s: the low rungs as before, the 'stuck' part above): at rung 12 the
// first hint comes at 66 s of moving pieces about without placing one, not at 45.
if (ON('stuck12')) {
  const rows = [];
  for (const seed of S) {
    const P = await lab({ seed, w: 1600, h: 1000 }), r = { seed };
    if (P.err) { rows.push({ ...r, missing: P.err }); continue; }
    const { J, until } = P;
    try {
      J.fresh(12); r.rung = J.g().rung; r.wait = P.JM.skill.stuck(12); r.low = [0, 5, 9].map((x) => P.JM.skill.stuck(x));
      let at = null;
      for (let k = 0; k < 40 && at == null; k++) { J.busy(); if (until(() => J.L().hint >= 1, 3)) at = r2(J.L().since); }
      r.at = at;
      r.ok = r.rung === 12 && r.wait > 65 && r.wait < 67 && r.low.every((x) => x === 45) && at != null && at >= r.wait - 0.1 && at < r.wait + 4;
    } catch (e) { r.missing = String(e?.stack ?? e).split('\n').slice(0, 2).join(' | '); }
    rows.push(r);
  }
  check('jigsaw: on the grown-up rungs the stuck hint waits six of the rung\'s seconds a piece (rung 12: 66 s of moving pieces about without placing one, not 45; the low rungs 45 s as before)',
    rows.length === nS && rows.every((x) => x.ok), rows.filter((x) => !x.ok));
}
