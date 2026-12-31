// Smoke steps for the jigsaw at the games table (#174, the games lab) that need the page: the drawn pieces (pixels), one
// drag by the drawn rectangles, and the boards real screens get. Its rules are node tests: tools/sim/jigsaw-lab.test.mjs.
// Run by the games section (tools/smoke-games.mjs).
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

/** The picture to copy beside an empty frame (#189), where the page draws it: shown, on the board, off the frame, under
 * none of the loose pieces, at least 72 px, and the picture drawn in it (its middle not empty). */
const refJs = `(() => { const l = game.table.state.lab, e = document.querySelector('.jref'), B = document.querySelector('.gboard').getBoundingClientRect();
  if (!e || !l.ref || getComputedStyle(e).display === 'none') return { ok: false, shown: !!e, ref: l.ref };
  const r = e.getBoundingClientRect(), x0 = r.left - B.left, y0 = r.top - B.top, x1 = x0 + r.width, y1 = y0 + r.height, [fx, fy, F] = l.frame;
  const off = (q) => q.x1 <= x0 || q.x0 >= x1 || q.y1 <= y0 || q.y0 >= y1, g = e.getContext('2d'), mid = g.getImageData(e.width >> 1, e.height >> 1, 1, 1).data[3];
  const on = x0 >= -0.5 && y0 >= -0.5 && x1 <= B.width + 0.5 && y1 <= B.height + 0.5, frame = off({ x0: fx, y0: fy, x1: fx + F, y1: fy + F }), loose = l.loose.every(off);
  return { ok: on && frame && loose && r.width >= 72 && mid > 0, at: [x0, y0, r.width].map(Math.round), on, frame, loose, mid }; })()`;

/** The loose pieces' outlines: none overlapping another, all on the board, none on the frame. */
const layoutJs = `(() => { const l = game.table.state.lab, [w, h] = l.board, [fx, fy, F] = l.frame, L = l.loose, bad = [];
  const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  for (let a = 0; a < L.length; a++) { for (let b = a + 1; b < L.length; b++) if (ov(L[a], L[b]) > 0.5) bad.push(['overlap', L[a].i, L[b].i]);
    if (L[a].x0 < 0 || L[a].y0 < 0 || L[a].x1 > w || L[a].y1 > h) bad.push(['off', L[a].i]);
    if (ov(L[a], { x0: fx, y0: fy, x1: fx + F, y1: fy + F }) > 0) bad.push(['frame', L[a].i]); }
  return { side: l.side, want: l.want, n: l.n, loose: L.length, p: l.p, cells: l.cells, board: l.board.map(Math.round), frame: l.frame, bad }; })()`;

/** His record in the shared level rule at rung r, sure of it (so the next game plays exactly that rung). */
const setRung = (r) => `(game.save.games.lv = game.save.games.lv && typeof game.save.games.lv === 'object' ? game.save.games.lv : {}, game.save.games.lv.jigsaw = { lv: ${r}, sd: 0.8, last: ${r}, ys: [], n: 5, day: null, v: 2 }, 1)`;
const start = (r) => `(${setRung(r).slice(1, -4)}, game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`;

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, errs } = await labPage({ browser, base, game: 'jigsaw' });
  const L = 'game.table.state.lab';

  // 4 pieces to start, big, square (every side drawn flat: #189), over a ghost in the frame (the pixels)
  const s0 = await state(`({ lab: ${L}, ghost: !!document.querySelector('.jghost') })`);
  const sh0 = await state(shapeJs([0, 1, 2, 3]));
  check('games lab · jigsaw: the 4 pieces of the first puzzle are drawn square (every side flat) over a ghost in the frame (the rules: tools/sim/jigsaw-lab.test.mjs)',
    s0.lab.n === 4 && s0.lab.p >= 44 && s0.ghost && !s0.lab.knobs && s0.lab.sides.flat().every((v) => v === 0) && shapesOk(sh0) && !errs.length, JSON.stringify({ sh0, page: errs }));

  // one drag by the drawn rectangles (where the page put the piece and its slot): dropped near its place (30 % off), it snaps in
  await state(dragJs(1, 1, { dx: 0.3, dy: -0.1 }));
  const snap = await state(`({ placed: ${L}.placed, drag: ${L}.drag })`);
  check('games lab · jigsaw: a piece dragged by where it is drawn and dropped near where its slot is drawn (30 % off) snaps in',
    snap.placed[1] && snap.drag === null && !errs.length, JSON.stringify({ snap, page: errs }));
  // the next rung: the same 4 pieces as real jigsaw pieces, a knob or a hole drawn on every inner side, the border flat
  await state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
  await state(start(1));
  const s1 = await state(`({ lab: ${L} })`), sh1 = await state(shapeJs([0, 1, 2, 3]));
  check('games lab · jigsaw: rung 1 draws the 4 pieces as real jigsaw pieces (a knob or a hole drawn on every inner side, the border flat)',
    s1.lab.n === 4 && s1.lab.knobs && s1.lab.sides.flat().some((v) => v !== 0) && shapesOk(sh1) && !errs.length, JSON.stringify({ sh1, page: errs }));
  await ctx.close();

  // every screen, 16 and 36 pieces: no loose piece on another, all on the board, none on the frame, none under 44 px (the
  // real boards: the ✕ and the full-screen button take their room, node has no layout for them)
  const screens = [];
  for (const [w, h, name] of [[844, 390, 'phone'], [1180, 820, 'tablet'], [820, 1180, 'upright']]) {
    const pg = await labPage({ browser, base, w, h });
    for (const lv of [4, 6]) {
      await pg.state(start(lv === 4 ? 5 : 11)); // (16 pieces with a ghost; 36 pieces, the faint ghost)
      const s = await pg.state(layoutJs);
      screens.push({ name, lv, ...s, ref: await pg.state(refJs), rung: await pg.state(`({ t: game.table.state.rung, g: ${L}.rung, ghost: ${L}.ghostOp })`) });
      if (name === 'tablet' && lv === 6) {
        // 36 pieces: knobs and holes drawn so
        const sh = await pg.state(shapeJs([0, 7, 14, 21, 28, 35]));
        check('games lab · jigsaw: at 36 pieces the knobs and holes are drawn so, the border flat', shapesOk(sh) && !pg.errs.length, JSON.stringify({ sh, page: pg.errs }));
      }
      await pg.state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
    }
    // (#189: the highest 5 × 5 rung below 11 is 10, the empty frame with the picture to copy beside it, drawn on the board
    // where the page puts it: off the frame, under no loose piece, at least 72 px. The game before on this screen set its
    // top, skill.top, so rung 11 is not dealt here: the table deals 10 itself; node checks the cut on a screen's first game)
    if (name === 'phone') { const q = screens.at(-1); check('games lab · jigsaw: on a phone his rung 11 (6 × 6) plays as the highest rung that fits (pieces at least 44 px): 5 × 5, rung 10, the empty frame with the picture to copy drawn beside it', q.want === 5 && q.side === 5 && q.p >= 44 && q.rung.t === 10 && q.rung.g === 10 && q.rung.ghost === 0 && q.ref.ok && !pg.errs.length, JSON.stringify({ s: q, page: pg.errs })); }
    await pg.ctx.close();
  }
  check('games lab · jigsaw: on a phone, a tablet and an upright tablet, at 16 and 36 pieces, every loose piece starts on the board, off the frame and on none of the others, none under 44 px',
    screens.length === 6 && screens.every((s) => s.bad.length === 0 && s.loose === s.n && s.p >= 44 && s.side <= s.lv) && screens.filter((s) => s.name !== 'phone').every((s) => s.side === s.lv),
    JSON.stringify(screens));
}
