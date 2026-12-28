// Smoke steps for connect four at the games table (#177, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=connect4 node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'connect4' });
  const L = 'game.table.state.lab';
  const menu = await state(`game.table.state.all`);
  // his turn or its: play to the end, his counters in the leftmost free column (a full column wiggles and does nothing)
  let moves = 0, nope = null;
  for (let k = 0; k < 60; k++) {
    await until(`game.table.state.phase === 'end' || (game.table.state.turn === 0 && !game.table.state.busy)`, 30000);
    if (await state(`game.table.state.phase === 'end'`)) break;
    const b = await state(`${L}.board`);
    const col = [0, 1, 2, 3, 4, 5, 6].find((c) => b[35 + c] == null);
    if (nope == null && b[35] != null) { // (column 0 full: a tap there only wiggles)
      const before = await state(`${L}.moves`);
      await tap('.c4col[data-c="0"]');
      nope = await state(`({ same: ${L}.moves === ${before}, wiggle: document.querySelector('.c4col[data-c="0"]').classList.contains('wiggle') })`);
    }
    const n0 = await state(`${L}.moves`);
    await tap(`.c4col[data-c="${col}"]`);
    await until(`${L} && ${L}.moves > ${n0} || game.table.state.phase === 'end'`, 10000);
    moves++;
  }
  await until(`game.table.state.phase === 'end'`, 30000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.connect4, line: ${L}?.line ?? null, lit: document.querySelectorAll('.c4c.win').length })`);
  check('games lab · connect four: in the menu; a tap in a column drops his counter; the dinosaur answers; played to the end, the record moves, four in a row lights up',
    menu.includes('connect4') && moves >= 4 && end.last?.game === 'connect4' && end.rec && end.rec.won + end.rec.lost + end.rec.tied === 1 && (end.last.r === 0 || end.lit === 4) && !errs.length,
    JSON.stringify({ menu, moves, end, nope, page: errs }));
  await until(`game.table.state.phase === 'menu'`, 20000);
  const again = await state(`({ glow: !!document.querySelector('.ggame.again[data-game="connect4"]'), first: game.save.games.connect4.childFirst })`);
  check('games lab · connect four: back at the menu its picture glows (again?), and the other one starts next time', again.glow && again.first === false, JSON.stringify(again));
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
  // its feelings during the game (play test 2): its move leaves his four open → a gulp, a sweat drop, nervous, its eyes
  // darting between that column and him; he blocks its own four → foiled (and the mood ends with his move); one reaction a
  // move at most. (He starts; it plays its easiest with a fixed die, always the last free column: his three on the bottom
  // row at 0 1 2, its three up column 6.)
  await state(`(() => { const T = game.table; game.save.games.connect4.childFirst = true; T.rnd = () => 0.99; T.palmUntil = 0; T.start('connect4'); T.g.s = 0; })()`);
  const hisTurn = `game.table.state.phase === 'end' || (game.table.state.turn === 0 && !game.table.state.busy)`;
  const drop = async (c) => { await until(hisTurn, 30000); const n0 = await state(`${L}.moves`); await tap(`.c4col[data-c="${c}"]`); await until(`${L}.moves > ${n0} || game.table.state.phase === 'end'`, 10000); };
  const f = { sweat0: await state('game.fx.sweats ?? 0') };
  for (const c of [0, 1, 2]) await drop(c);
  await until(hisTurn, 30000);
  f.mood = await state(`game.table.state.mood`);
  await state(`(() => { const A = game.table.actor; window.__lk = { dart: 0, him: 0 }; window.__lw = game.every(() => { const t = A.lookTarget; if (t) t === game.camera.position ? __lk.him++ : __lk.dart++; }); })()`);
  await state(`game.time`).then((t) => until(`game.time > ${t} + 2`, 6000));
  f.sweats = await state(`game.fx.sweats - ${f.sweat0}`); f.look = await state(`(game.unwatch(__lw), __lk)`);
  await drop(6); // (he blocks its four: foiled; his own four at 3 is still open)
  f.afterBlock = await state(`game.table.state.mood`);
  await until(hisTurn, 30000);
  f.again = await state(`game.table.state.mood`);
  await drop(3); // (and takes it)
  await until(`game.table.state.phase === 'end'`, 10000);
  f.felt = await state(`game.table.state.felt`); f.end = await state(`game.table.actor.emoteName`); f.r = await state(`game.table.state.last?.r`);
  await state(`(game.table.rnd = Math.random, 1)`);
  const slots = f.felt.filter((x) => x.kind !== 'eager').map((x) => x.move);
  check('games lab · connect four: its move leaves his four open → nervous (a gulp, a sweat drop, its eyes darting between the column and him); he blocks its four → foiled and the mood ends with his move; one reaction a move at most; his win: sad',
    f.mood === 'nervous' && f.sweats >= 1 && f.look.dart > 0 && f.look.him > 0 && f.afterBlock === null && f.again === 'nervous' && f.felt.some((x) => x.kind === 'foiled')
      && f.felt.filter((x) => x.kind === 'nervous').length === 2 && new Set(slots).size === slots.length && f.r === 1 && f.end === 'sad' && !errs.length, JSON.stringify({ ...f, page: errs }));
  await ctx.close();
}
