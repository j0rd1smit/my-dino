// Smoke steps for the jigsaw at the games table (#174, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=jigsaw node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** A finger (id) on piece i, moved by (dx, dy) piece widths from the middle of slot `to`, then lifted (up: false keeps it down). */
const dragJs = (i, to, { dx = 0, dy = 0, id = 7, up = true } = {}) => `(() => {
  const e = document.querySelector('.jpiece[data-i="${i}"]'), s = document.querySelector('.jslot[data-i="${to}"]');
  const r = e.getBoundingClientRect(), t = s.getBoundingClientRect(), o = (x, y) => ({ bubbles: true, pointerId: ${id}, clientX: x, clientY: y });
  const x = t.left + t.width * (0.5 + ${dx}), y = t.top + t.height * (0.5 + ${dy});
  e.dispatchEvent(new PointerEvent('pointerdown', o(r.left + r.width / 2, r.top + r.height / 2)));
  e.dispatchEvent(new PointerEvent('pointermove', o((r.left + r.width / 2 + x) / 2, (r.top + r.height / 2 + y) / 2)));
  e.dispatchEvent(new PointerEvent('pointermove', o(x, y)));
  if (${up}) e.dispatchEvent(new PointerEvent('pointerup', o(x, y)));
  return { x: x - document.querySelector('.gboard').getBoundingClientRect().left, y: y - document.querySelector('.gboard').getBoundingClientRect().top };
})()`;

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, errs } = await labPage({ browser, base, game: 'jigsaw' });
  const L = 'game.table.state.lab';
  const palmOff = () => state('(game.table.palmUntil = 0, 1)'); // (a second finger arms the palm guard for 400 ms of wall time)

  // 4 pieces to start, big; a piece dropped a whole piece away from its place stays where it was dropped
  const s0 = await state(`({ menu: game.table.state.all, lab: ${L}, ghost: !!document.querySelector('.jghost') })`);
  const far = await state(dragJs(0, 3));
  const miss = await state(`({ placed: ${L}.placed, left: parseFloat(document.querySelector('.jpiece[data-i="0"]').style.left), top: parseFloat(document.querySelector('.jpiece[data-i="0"]').style.top), p: ${L}.p })`);
  check('games lab · jigsaw: in the menu; it starts at 4 big pieces with a faint picture in the frame; a piece dropped away from its place stays where it was dropped',
    s0.menu.includes('jigsaw') && s0.lab.n === 4 && s0.lab.side === 2 && s0.lab.p >= 44 && s0.ghost && !miss.placed[0] && Math.abs(miss.left + miss.p / 2 - far.x) < 2 && Math.abs(miss.top + miss.p / 2 - far.y) < 2 && !errs.length,
    JSON.stringify({ s0, far, miss, page: errs }));

  // a whole hand: a second finger on another piece is ignored, the first finger's piece snaps in (dropped 30 % off: generous)
  await state(dragJs(1, 1, { dx: 0.3, dy: -0.1, id: 7, up: false }));
  const before2 = await state(`document.querySelector('.jpiece[data-i="2"]').style.left`);
  await state(dragJs(2, 2, { id: 8, up: true }));
  const second = await state(`({ placed: ${L}.placed, left2: document.querySelector('.jpiece[data-i="2"]').style.left, drag: ${L}.drag })`);
  await state(`(() => { const e = document.querySelector('.jpiece[data-i="1"]'), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); })()`);
  const hand = await state(`({ placed: ${L}.placed, drag: ${L}.drag })`);
  check('games lab · jigsaw: a second finger (a whole hand) is ignored while one piece is dragged; dropped near its place (30 % off) the piece snaps in',
    second.drag === 1 && !second.placed[2] && second.left2 === before2 && hand.placed[1] && hand.drag === null, JSON.stringify({ before2, second, hand }));

  // left alone: the frame's spot of a loose piece glows and that piece wiggles
  await palmOff();
  await until(`game.table._nudged === true`, 40000);
  const hint = await state(`({ slot: [...document.querySelectorAll('.jslot.hint')].map((e) => +e.dataset.i), wiggle: [...document.querySelectorAll('.jpiece.wiggle')].map((e) => +e.dataset.i), placed: ${L}.placed })`);
  check('games lab · jigsaw: left alone, the frame\'s spot of a loose piece glows and that piece wiggles', hint.slot.length === 1 && JSON.stringify(hint.wiggle) === JSON.stringify(hint.slot) && !hint.placed[hint.slot[0]], JSON.stringify(hint));

  // the rest: done is a party, the picture glows, his level goes one step up (9 pieces next)
  for (const i of [0, 2, 3]) { await palmOff(); await state(dragJs(i, i, { dx: -0.2, dy: 0.25 })); }
  await until(`game.table.state.phase === 'end'`, 20000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.jigsaw, result: game.table.root.dataset.result, glow: document.querySelector('.jframe').classList.contains('done') })`);
  check('games lab · jigsaw: all pieces in: the party for both, the picture glows; the next puzzle is one step bigger (2 × 2 → 3 × 3)',
    end.last?.game === 'jigsaw' && end.last.r === 1 && end.result === 'together' && end.glow && end.rec.level === 3 && end.rec.done === 1 && !errs.length, JSON.stringify({ end, page: errs }));

  // left in the middle twice at a size: one step down
  await until(`game.table.state.phase === 'menu'`, 20000);
  const leave = [];
  for (let k = 0; k < 2; k++) {
    await state(`(game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`);
    leave.push(await state(`${L}.n`));
    await state(`(game.table._leaveGame(), game.table.showMenu(), 1)`);
    leave.push(JSON.parse(JSON.stringify(await state('game.save.games.jigsaw'))));
  }
  check('games lab · jigsaw: left in the middle twice at a size (9 pieces), the next puzzle is one step smaller',
    leave[0] === 9 && leave[1].level === 3 && leave[1].left === 1 && leave[2] === 9 && leave[3].level === 2 && leave[3].left === 0 && !errs.length, JSON.stringify({ leave, page: errs }));
  await ctx.close();

  // a small phone in landscape (with the browser's bars): the biggest puzzle is cut smaller, so that no piece is under 44 px
  // (844 × 390 now fits 6 × 6 at 49 px: a game alone gets the whole table, play test 2)
  const ph = await labPage({ browser, base, w: 740, h: 320 });
  await ph.state(`(game.save.games.jigsaw = { level: 6 }, game.table.palmUntil = 0, game.table.start('jigsaw'), 1)`);
  const phone = await ph.state(`({ lab: ${L}, rect: (() => { const r = document.querySelector('.jpiece').getBoundingClientRect(); return [r.width, r.height]; })() })`);
  check('games lab · jigsaw: on a small phone the 6 × 6 puzzle is cut smaller (pieces at least 44 px)', phone.lab.want === 6 && phone.lab.side < 6 && phone.lab.side >= 4 && phone.lab.p >= 44 && !ph.errs.length, JSON.stringify({ phone, page: ph.errs }));
  await ph.ctx.close();
}
