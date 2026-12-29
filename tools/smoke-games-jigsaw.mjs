// Smoke steps for the jigsaw at the games table (#174, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=jigsaw node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** A finger (id) on piece i, moved by (dx, dy) piece widths from the middle of slot `to`, then lifted (up: false keeps it down). */
const dragJs = (i, to, { dx = 0, dy = 0, id = 7, up = true } = {}) => `(() => {
  const e = document.querySelector('.jpiece[data-i="${i}"]'), s = document.querySelector('.jslot[data-i="${to}"]');
  const r = e.getBoundingClientRect(), t = s.getBoundingClientRect(), o = (x, y) => ({ bubbles: true, pointerId: ${id}, clientX: x, clientY: y });
  const p = game.table.state.lab.p, x = t.left + t.width / 2 + p * ${dx}, y = t.top + t.height / 2 + p * ${dy};
  e.dispatchEvent(new PointerEvent('pointerdown', o(r.left + r.width / 2, r.top + r.height / 2)));
  e.dispatchEvent(new PointerEvent('pointermove', o((r.left + r.width / 2 + x) / 2, (r.top + r.height / 2 + y) / 2)));
  e.dispatchEvent(new PointerEvent('pointermove', o(x, y)));
  if (${up}) e.dispatchEvent(new PointerEvent('pointerup', o(x, y)));
  return { x: x - document.querySelector('.gboard').getBoundingClientRect().left, y: y - document.querySelector('.gboard').getBoundingClientRect().top };
})()`;

/** Piece i dragged so that its middle lands at (bx, by) on the board. */
const dragTo = (i, bx, by) => `(() => {
  const e = document.querySelector('.jpiece[data-i="${i}"]'), r = e.getBoundingClientRect(), B = document.querySelector('.gboard').getBoundingClientRect();
  const o = (x, y) => ({ bubbles: true, pointerId: 7, clientX: x, clientY: y }), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, x = B.left + ${bx}, y = B.top + ${by};
  e.dispatchEvent(new PointerEvent('pointerdown', o(x0, y0))); e.dispatchEvent(new PointerEvent('pointermove', o((x0 + x) / 2, (y0 + y) / 2)));
  e.dispatchEvent(new PointerEvent('pointermove', o(x, y))); e.dispatchEvent(new PointerEvent('pointerup', o(x, y))); return 1;
})()`;

/** The drawn shapes: for each side of each piece, the alpha just outside and just inside the middle of its edge. */
const shapeJs = (idx) => `(() => { const l = game.table.state.lab, out = [];
  for (const i of ${JSON.stringify(idx)}) {
    const cv = document.querySelector('.jpiece[data-i="' + i + '"]'), g = cv.getContext('2d'), s = cv.width / parseFloat(cv.style.width), p = l.p, k = l.kn * p;
    const a = (x, y) => g.getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data[3], d = k * 0.5;
    // five points along each side, about its middle (a knob or a hole sits a little off the middle), just outside and just inside
    const at = (m) => [[[m, k - d], [m, k + d]], [[k + p + d, m], [k + p - d, m]], [[m, k + p + d], [m, k + p - d]], [[k - d, m], [k + d, m]]]; // top, right, bottom, left
    const along = [-0.12, -0.06, 0, 0.06, 0.12].map((t) => at(k + p / 2 + t * p));
    out.push({ i, sides: l.sides[i], px: [0, 1, 2, 3].map((side) => along.map((pts) => pts[side]).map(([o, n]) => [a(...o), a(...n)])) });
  }
  return out; })()`;
/** A knob: drawn outside its edge (somewhere along the middle of its side); a hole: at most half there inside it, at
 * its emptiest point (a flat side or a knob is solid all along: 255); flat: nothing outside and the picture inside, all
 * along. (A loose piece's white rim, half outside its edge since play test 3, fills a narrow hole's inside to 38–59 of
 * 255: "nearly nothing" failed 2 of 4 runs.) */
const shapesOk = (list) => list.every((q) => q.sides.every((s, k) => { const ps = q.px[k], O = ps.map((x) => x[0]), N = ps.map((x) => x[1]);
  return s > 0 ? Math.max(...O) > 0 && Math.min(...N) > 0 : s < 0 ? Math.min(...O) < 32 && Math.min(...N) < 128 : O.every((o) => o === 0) && N.every((n) => n > 0); }));

/** The loose pieces' outlines: none overlapping another, all on the board, none on the frame. */
const layoutJs = `(() => { const l = game.table.state.lab, [w, h] = l.board, [fx, fy, F] = l.frame, L = l.loose, bad = [];
  const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  for (let a = 0; a < L.length; a++) { for (let b = a + 1; b < L.length; b++) if (ov(L[a], L[b]) > 0.5) bad.push(['overlap', L[a].i, L[b].i]);
    if (L[a].x0 < 0 || L[a].y0 < 0 || L[a].x1 > w || L[a].y1 > h) bad.push(['off', L[a].i]);
    if (ov(L[a], { x0: fx, y0: fy, x1: fx + F, y1: fy + F }) > 0) bad.push(['frame', L[a].i]); }
  return { side: l.side, want: l.want, n: l.n, loose: L.length, p: l.p, cells: l.cells, board: l.board.map(Math.round), frame: l.frame, bad }; })()`;

/** His record in the shared level rule at rung r, sure of it (so the next game plays exactly that rung). */
const setRung = (r) => `(game.save.games.lv = game.save.games.lv && typeof game.save.games.lv === 'object' ? game.save.games.lv : {}, game.save.games.lv.jigsaw = { lv: ${r}, sd: 0.8, last: ${r}, ys: [], n: 5, day: null }, 1)`;
const start = (r) => `(${setRung(r).slice(1, -4)}, game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`;

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, errs } = await labPage({ browser, base, game: 'jigsaw' });
  const L = 'game.table.state.lab';
  const palmOff = () => state('(game.table.palmUntil = 0, 1)'); // (a second finger arms the palm guard for 400 ms of wall time)
  const wait = async (s) => { const t = await state('game.time'); await until(`game.time > ${t + s}`, 30000); };
  /** Every loose piece of n into its place (in passes: a piece still sliding, after a hint or a drop on the frame, ignores a finger). */
  const placeAll = async (n) => { for (let pass = 0; pass < 4 && (await state(`${L}.placed.some((x) => !x)`)); pass++) { await wait(1); for (let i = 0; i < n; i++) { await palmOff(); if (!(await state(`${L}.placed[${i}]`))) await state(dragJs(i, i)); } } };

  // 4 pieces to start, big, with a picture of its own; real jigsaw pieces: a knob or a hole on every inner side, the border flat
  const s0 = await state(`({ menu: game.table.state.all, lab: ${L}, rung: game.table.state.rung, ghost: !!document.querySelector('.jghost'), rings: document.querySelectorAll('.gprog > i').length })`);
  const sh0 = await state(shapeJs([0, 1, 2, 3]));
  check('games lab · jigsaw: in the menu; it starts at rung 0 of the shared level rule: 4 big pieces with a picture of its own and its strong ghost in the frame, a ring a piece in the shared row; real jigsaw pieces (a knob or a hole drawn on every inner side, the border flat)',
    s0.menu.includes('jigsaw') && s0.rung === 0 && s0.lab.rung === 0 && s0.lab.ghostOp === 0.35 && s0.rings === 4 && s0.lab.n === 4 && s0.lab.side === 2 && s0.lab.p >= 44 && s0.ghost && typeof s0.lab.pic === 'string' && s0.lab.cast.length >= 1
    && s0.lab.sides.every((q) => q.filter((v) => v === 0).length === 2 && q.filter((v) => v !== 0).length === 2) && shapesOk(sh0) && !errs.length,
    JSON.stringify({ s0: { ...s0, lab: { ...s0.lab, free: undefined } }, sh0, page: errs }));

  // a piece dropped on the frame away from its place slides off to a free cell (it never covers the picture)
  await state(dragJs(0, 3));
  await wait(0.8);
  const fr = await state(layoutJs), m0 = await state(`({ placed: ${L}.placed, miss: ${L}.sig.miss, wrong: game.table.state.sig.wrong })`);
  check('games lab · jigsaw: a piece dropped on the frame, not on its place, slides off to a free cell (none on the frame, none overlapping); the mistake is counted (T.wrong)',
    !m0.placed[0] && fr.bad.length === 0 && fr.loose === 4 && m0.miss === 1 && m0.wrong === 1 && !errs.length, JSON.stringify({ fr, m0 }));

  // a whole hand: a second finger on another piece is ignored, the first finger's piece snaps in (dropped 30 % off: generous)
  await palmOff();
  await state(dragJs(1, 1, { dx: 0.3, dy: -0.1, id: 7, up: false }));
  const before2 = await state(`document.querySelector('.jpiece[data-i="2"]').style.left`);
  await state(dragJs(2, 2, { id: 8, up: true }));
  const second = await state(`({ placed: ${L}.placed, left2: document.querySelector('.jpiece[data-i="2"]').style.left, drag: ${L}.drag })`);
  await state(`(() => { const e = document.querySelector('.jpiece[data-i="1"]'), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); })()`);
  const hand = await state(`({ placed: ${L}.placed, drag: ${L}.drag })`);
  check('games lab · jigsaw: a second finger (a whole hand) is ignored while one piece is dragged; dropped near its place (30 % off) the piece snaps in',
    second.drag === 1 && !second.placed[2] && second.left2 === before2 && hand.placed[1] && hand.drag === null, JSON.stringify({ before2, second, hand }));

  // left alone: the frame's spot of a loose piece glows and that piece wiggles (the first hint)
  await palmOff();
  await until(`game.table._nudged === true`, 40000);
  const hint = await state(`({ slot: [...document.querySelectorAll('.jslot.hint')].map((e) => +e.dataset.i), wiggle: [...document.querySelectorAll('.jpiece.wiggle')].map((e) => +e.dataset.i), placed: ${L}.placed, lab: ${L} })`);
  check('games lab · jigsaw: left alone, the frame\'s spot of a loose piece glows and that piece wiggles (a hint, counted)', hint.slot.length === 1 && JSON.stringify(hint.wiggle) === JSON.stringify(hint.slot) && !hint.placed[hint.slot[0]] && hint.lab.hint === 1 && hint.lab.sig.hints === 1,
    JSON.stringify({ ...hint, lab: { hint: hint.lab.hint, sig: hint.lab.sig } }));

  // the rest: done is a party, the picture glows; the hint and the mistake keep him where he is (a game he needed help with
  // never moves up); the game's signals are logged, and the table has them (T.right a piece, T.wrong, the hint)
  for (const i of [0, 2, 3]) { await palmOff(); await state(dragJs(i, i, { dx: -0.2, dy: 0.25 })); }
  await until(`game.table.state.phase === 'end'`, 20000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.jigsaw, result: game.table.root.dataset.result, glow: document.querySelector('.jframe').classList.contains('done'), sig: game.table.state.lastSig, lv: game.save.games.lv.jigsaw,
    rings: [...document.querySelectorAll('.gprog > i')].map((r) => r.classList.contains('on')) })`);
  const log0 = end.rec.log?.at(-1);
  check('games lab · jigsaw: all pieces in: the party for both, the picture glows, every ring filled; with a hint in it the game does not move him up (rung 0 again); its signals are in its log and the table\'s (4 right, a wrong, a hint)',
    end.last?.game === 'jigsaw' && end.last.r === 1 && end.result === 'together' && end.glow && end.rec.done === 1 && end.rings.length === 4 && end.rings.every(Boolean)
    && end.sig?.done && end.sig.rung === 0 && end.sig.right === 4 && end.sig.err === 1 && end.sig.hints === 1 && end.sig.y <= 0 && Math.round(end.lv.lv) === 0 && !('level' in end.rec)
    && log0?.done === true && log0.left === false && log0.n === 4 && log0.placed === 4 && log0.hints === 1 && log0.miss === 1 && log0.drops >= 5 && log0.t > 0 && !('_sig' in end.rec) && !errs.length, JSON.stringify({ end, page: errs }));

  // a clean fast game (rung 0: every piece straight in) moves him up: the next one is 9 pieces with the strong ghost
  await until(`game.table.state.phase === 'menu'`, 20000);
  await state(`(game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`);
  const c0 = await state(`({ rung: game.table.state.rung, n: ${L}.n })`);
  for (let i = 0; i < 4; i++) { await palmOff(); await state(dragJs(i, i, { dx: 0.1, dy: -0.1 })); }
  await until(`game.table.state.phase === 'end'`, 20000);
  const clean = await state(`({ sig: game.table.state.lastSig, lv: game.save.games.lv.jigsaw })`);
  await until(`game.table.state.phase === 'menu'`, 20000);
  await state(`(game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`);
  const next = await state(`({ rung: game.table.state.rung, n: ${L}.n, ghost: ${L}.ghostOp, rings: document.querySelectorAll('.gprog > i').length })`);
  await state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
  check('games lab · jigsaw: a clean, fast game moves him up: the next puzzle is rung 1, 9 pieces with the strong ghost (9 rings)',
    c0.rung === 0 && c0.n === 4 && clean.sig?.done && clean.sig.err === 0 && clean.sig.hints === 0 && clean.sig.y > 0.3 && !clean.sig.random && clean.lv.lv > 0.5 && next.rung === 1 && next.n === 9 && next.ghost === 0.35 && next.rings === 9 && !errs.length,
    JSON.stringify({ c0, clean, next, page: errs }));

  // a slow game with two hints (rung 3, 16 pieces) moves him down: the next one is 9 pieces with the faint ghost (the half step)
  await state(start(3));
  const slow0 = await state(`({ rung: game.table.state.rung, n: ${L}.n, side: ${L}.side, ghost: ${L}.ghostOp, snap: ${L}.snap })`);
  await state(`(() => { const s = game.table._sig; s.active = s.lastRight + 46; return 1; })()`); // (45 s of active time without a piece placed: the table's progress clock)
  await until(`${L}.hint >= 1`, 10000);
  await state(`(game.table.g.since = game.table.g.next, 1)`); // (and 25 s more: the footprints walk a piece over)
  await until(`${L}.hint >= 2`, 10000);
  await state(`(game.table._sig.active += 300, 1)`); // (a very slow game: 5 minutes more of active time)
  await placeAll(16);
  await until(`game.table.state.phase === 'end'`, 20000);
  const slow = await state(`({ sig: game.table.state.lastSig, lv: game.save.games.lv.jigsaw })`);
  await until(`game.table.state.phase === 'menu'`, 20000);
  await state(`(game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`);
  const down = await state(`({ rung: game.table.state.rung, n: ${L}.n, ghost: ${L}.ghostOp })`);
  await state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
  check('games lab · jigsaw: the rung says the size and the ghost (rung 3: 16 pieces, ghost 0.3); a slow game with two hints moves him down: the next is rung 2, 9 pieces with the faint ghost',
    slow0.rung === 3 && slow0.n === 16 && slow0.ghost === 0.3 && slow0.snap === 0.4 && slow.sig?.done && slow.sig.hints === 2 && slow.sig.right === 16 && slow.sig.y < 0 && slow.lv.lv < 2.5 && down.rung === 2 && down.n === 9 && down.ghost === 0.15 && !errs.length,
    JSON.stringify({ slow0, slow, down, page: errs }));

  // random drags (9 pieces: every piece dropped on the frame away from its place, again and again, fast), then finished: no level up
  await state(start(1));
  const lv0 = await state('game.save.games.lv.jigsaw.lv');
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 9; i++) { await palmOff(); await state(dragJs(i, (i + 4) % 9)); }
    await wait(0.5);
  }
  const mash = await state(`({ wrong: game.table.state.sig.wrong, placed: ${L}.placed.filter(Boolean).length })`);
  await placeAll(9);
  await until(`game.table.state.phase === 'end'`, 20000);
  const rnd = await state(`({ sig: game.table.state.lastSig, lv: game.save.games.lv.jigsaw.lv })`);
  await until(`game.table.state.phase === 'menu'`, 20000);
  check('games lab · jigsaw: random drags (36 drops on the frame, none in place), then finished: his level does not go up',
    mash.wrong >= 27 && rnd.sig?.done && rnd.sig.err >= 27 && rnd.sig.y <= 0 && rnd.lv <= lv0 + 1e-9 && !errs.length, JSON.stringify({ lv0, mash, rnd, page: errs }));

  // a different picture every game: ten games, no picture twice; many kinds and places
  const pics = [];
  for (let k = 0; k < 10; k++) {
    await state(`(game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`);
    pics.push(await state(`${L}.pic`));
    await state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
  }
  const kept = await state('game.save.games.jigsaw.pics');
  const kinds = new Set(pics.map((p) => p.split(':')[0])), places = new Set(pics.map((p) => p.split(':')[2]));
  check('games lab · jigsaw: a different picture every game (ten in a row, none twice, the record remembers the last ten); many kinds of dinosaur and places',
    new Set(pics).size === 10 && JSON.stringify(kept) === JSON.stringify(pics) && kinds.size >= 5 && places.size >= 3 && !errs.length, JSON.stringify({ pics, kinds: [...kinds], places: [...places], page: errs }));

  // stuck while busy (moving about, no piece placed): after 45 s of game time a piece wiggles and its place glows; 25 s later it is walked most of the way
  await state(start(1));
  const busy = `document.querySelector('.gboard').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, buttons: 1, pointerId: 9 }))`;
  const stuck = async (lvl) => { for (let k = 0; k < 40; k++) { await state(busy); const t = await state('game.time'); await until(`${L}.hint >= ${lvl} || game.time > ${t + 3}`, 30000); if (await state(`${L}.hint >= ${lvl}`)) return; } };
  await stuck(1);
  const h1 = await state(`({ lab: ${L}, nudged: game.table._nudged, slot: [...document.querySelectorAll('.jslot.hint')].map((e) => +e.dataset.i), wiggle: [...document.querySelectorAll('.jpiece.wiggle')].map((e) => +e.dataset.i) })`);
  const at = (q) => `(() => { const l = ${L}, x = document.querySelector('.jpiece[data-i="${q}"]'), B = document.querySelector('.gboard').getBoundingClientRect(), r = x.getBoundingClientRect(), [fx, fy] = l.frame, i = ${q}, s = l.side;
    return Math.hypot(r.left - B.left + r.width / 2 - (fx + (i % s + 0.5) * l.p), r.top - B.top + r.height / 2 - (fy + (Math.floor(i / s) + 0.5) * l.p)) / l.p; })()`;
  const d1 = await state(at(h1.lab.hintPiece));
  await stuck(2);
  await wait(0.7);
  const feet = await state(`document.querySelectorAll('.jfoot').length`);
  await wait(1.2);
  const h2 = await state(`({ lab: ${L} })`), d2 = await state(at(h1.lab.hintPiece));
  check('games lab · jigsaw: stuck while moving about (no piece placed): after 45 s (the table\'s progress clock) a piece that fits wiggles and its place glows; 25 s later the friend\'s footprints walk it most of the way (not in: he does the last bit)',
    h1.lab.hint === 1 && h1.lab.since >= 45 && h1.lab.since < 49 && !h1.nudged && h1.slot.length === 1 && h1.slot[0] === h1.lab.hintPiece && h1.wiggle.includes(h1.lab.hintPiece)
    && h2.lab.hint === 2 && h2.lab.since >= 70 && h2.lab.since < 75 && feet > 0 && d2 < d1 && d2 >= 0.45 && !h2.lab.placed[h1.lab.hintPiece] && h2.lab.sig.hints === 2 && !errs.length,
    JSON.stringify({ h1: { hint: h1.lab.hint, since: h1.lab.since, piece: h1.lab.hintPiece, nudged: h1.nudged, slot: h1.slot, wiggle: h1.wiggle }, d1, d2, feet, h2: { hint: h2.lab.hint, since: h2.lab.since, sig: h2.lab.sig }, page: errs }));

  // a child who taps but never drags (review pt3 J1: stuck for good, every tap a mistake that slid the piece away): a tap on
  // a piece is never a mistake and leaves it where it is; a tap on the piece the friend walked over puts it in
  const tapJs = (i) => `(() => { const e = document.querySelector('.jpiece[data-i="' + ${i} + '"]'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); return 1; })()`;
  const other = h2.lab.placed.findIndex((v, i) => !v && i !== h1.lab.hintPiece);
  const pos = (i) => `(() => { const r = document.querySelector('.jpiece[data-i="${i}"]').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })()`;
  const p0 = await state(pos(other)), miss0 = await state(`${L}.sig.miss`);
  await palmOff(); await state(tapJs(other)); await wait(0.6);
  const p1 = await state(pos(other)), miss1 = await state(`${L}.sig.miss`);
  await palmOff(); await state(tapJs(h1.lab.hintPiece)); await wait(0.5);
  const tapIn = await state(`${L}.placed[${h1.lab.hintPiece}]`);
  check('games lab · jigsaw: a tap on a loose piece leaves it where it was, no mistake; a tap on the piece the friend walked over (on the frame, out of its snap: before, a mistake that slid it away) puts it in, so a child who taps but never drags is never stuck',
    other >= 0 && JSON.stringify(p0) === JSON.stringify(p1) && miss1 === miss0 && tapIn && !errs.length, JSON.stringify({ other, p0, p1, miss0, miss1, tapIn, page: errs }));
  await state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);

  // a bigger board (the table for games he plays alone): the same rule gives more and bigger pieces
  const wide = await state(`(async () => { const M = (await import('/src/scenes/games/jigsaw.js')).default;
    return [[578, 371, 5], [776, 779, 6], [755, 814, 6], [398, 371, 6]].map(([w, h, s]) => { const l = M._choose(w, h, s); return { w, h, side: l.side, p: l.p, cells: l.free.length, F: l.F }; }); })()`);
  check('games lab · jigsaw: on the bigger boards of the table for games he plays alone, 5 × 5 fits a phone and 6 × 6 a tablet, pieces at least 44 px; today\'s phone board plays 4 × 4',
    wide[0].side === 5 && wide[1].side === 6 && wide[2].side === 6 && wide[3].side === 4 && wide.every((x) => x.p >= 44 && x.cells >= x.side * x.side), JSON.stringify(wide));
  await ctx.close();

  // every screen, 16 and 36 pieces: no loose piece on another, all on the board, none on the frame, none under 44 px
  const screens = [];
  for (const [w, h, name] of [[844, 390, 'phone'], [1180, 820, 'tablet'], [820, 1180, 'upright']]) {
    const pg = await labPage({ browser, base, w, h });
    for (const lv of [4, 6]) {
      await pg.state(start(lv === 4 ? 3 : 7));
      const s = await pg.state(layoutJs);
      screens.push({ name, lv, ...s, rung: await pg.state(`({ t: game.table.state.rung, g: ${L}.rung, ghost: ${L}.ghostOp })`) });
      if (name === 'tablet' && lv === 6) {
        // 36 pieces: knobs and holes both, the border flat; drawn so; on the bare table a piece stays, on another piece it slides off
        const lab = await pg.state(L), all = lab.sides.flat();
        const sh = await pg.state(shapeJs([0, 7, 14, 21, 28, 35]));
        const border = lab.sides.every((q, i) => { const r = Math.floor(i / 6), c = i % 6; return (q[0] === 0) === (r === 0) && (q[2] === 0) === (r === 5) && (q[3] === 0) === (c === 0) && (q[1] === 0) === (c === 5); });
        const spare = await pg.state(`(() => { const l = ${L}, ov = (a, b) => Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0);
          for (const c of l.free) { const b = { x0: c.x, y0: c.y, x1: c.x + l.cell, y1: c.y + l.cell }; if (!l.loose.some((q) => ov(q, b))) return { x: c.x + l.cell / 2, y: c.y + l.cell / 2 }; } return null; })()`);
        const mover = lab.loose[0].i, other = lab.loose[1];
        await pg.state(dragTo(mover, spare.x, spare.y));
        const stay = await pg.state(`(() => { const q = ${L}.loose.find((x) => x.i === ${mover}), p = ${L}.p; return { placed: ${L}.placed[${mover}], at: [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2], p }; })()`);
        await pg.state('(game.table.palmUntil = 0, 1)');
        await pg.state(dragTo(mover, (other.x0 + other.x1) / 2, (other.y0 + other.y1) / 2));
        await pg.until(`game.time > ${await pg.state('game.time')} + 0.8`, 20000);
        const off = await pg.state(layoutJs);
        check('games lab · jigsaw: 36 pieces have knobs and holes (both kinds, drawn so), the border flat; a piece put on the bare table stays there, one dropped on another piece slides off to a free cell',
          all.includes(1) && all.includes(-1) && border && shapesOk(sh) && spare && !stay.placed && Math.abs(stay.at[0] - spare.x) < stay.p * 0.25 + 2 && Math.abs(stay.at[1] - spare.y) < stay.p * 0.25 + 2 && off.bad.length === 0 && !pg.errs.length,
          JSON.stringify({ border, sh, spare, stay, off, page: pg.errs }));
      }
      await pg.state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
    }
    if (name === 'phone') { const q = screens.at(-1); check('games lab · jigsaw: on a phone the 6 × 6 puzzle (rung 7) is cut smaller (pieces at least 44 px), and played and scored as the rung of that size with the faint ghost (5 × 5: rung 6)', q.want === 6 && q.side === 5 && q.p >= 44 && q.rung.t === 6 && q.rung.g === 6 && q.rung.ghost === 0.1 && !pg.errs.length, JSON.stringify({ s: q, page: pg.errs })); }
    await pg.ctx.close();
  }
  check('games lab · jigsaw: on a phone, a tablet and an upright tablet, at 16 and 36 pieces, every loose piece starts on the board, off the frame and on none of the others, none under 44 px',
    screens.length === 6 && screens.every((s) => s.bad.length === 0 && s.loose === s.n && s.p >= 44 && s.side <= s.lv) && screens.filter((s) => s.name !== 'phone').every((s) => s.side === s.lv),
    JSON.stringify(screens));
}
