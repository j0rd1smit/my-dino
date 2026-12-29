// Smoke steps for connect four at the games table (#177, the games lab). Run by the games section (tools/smoke-games.mjs).
// Its rules, the dinosaur's moves and feelings are in node (tools/sim/connect4-play.test.mjs, #184); here only the drawn
// counters and badge.
//   GAME=connect4 node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base });
  const L = 'game.table.state.lab';
  // his mark is locked once his first counter is down (owner's play test: a mix of marks; play test 2: the lock): a tap
  // on his badge then only bounces it, and every counter of his keeps the one mark
  await state(`(game.table.palmUntil = 0, game.table.start('connect4'), 1)`);
  for (let k = 0; k < 2; k++) {
    await until(`game.table.state.turn === 0 && !game.table.state.busy`, 30000);
    const n0 = await state(`${L}.moves`);
    await tap(`.c4col[data-c="${k}"]`);
    await until(`${L}.moves > ${n0}`, 10000);
  }
  const pix = () => state(`[...document.querySelectorAll('.c4c.me canvas')].map((c) => c.toDataURL().length + ':' + c.toDataURL().slice(-40))`);
  const before = await pix(), m0 = await state(`game.save.games.mark`);
  await state(`(game.table.palmUntil = 0, game.table._nextMark(), 1)`);
  const after = await pix(), lock = await state(`({ mark: game.save.games.mark, bump: document.querySelector('.gside.me .who').classList.contains('bump'), badge: document.querySelector('.gside.me .who canvas').toDataURL().slice(-40) })`);
  check('games lab · connect four: once his first counter is down his mark is locked: a tap on his badge only bounces it; his counters keep one mark (no mix)',
    before.length >= 2 && JSON.stringify(after) === JSON.stringify(before) && new Set(after).size === 1 && lock.mark === m0 && lock.bump && after[0].endsWith(lock.badge) && !errs.length, JSON.stringify({ before: before.length, after: new Set(after).size, lock: { ...lock, badge: undefined }, m0, page: errs }));
  await ctx.close();
}
