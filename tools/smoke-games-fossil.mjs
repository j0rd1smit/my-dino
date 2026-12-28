// Smoke steps for the fossil dig at the games table (#170, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=fossil node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, errs } = await labPage({ browser, base, game: 'fossil' });
  const L = 'game.table.state.lab';
  await until(`${L}?.ready`, 20000);
  const s0 = await state(L), menu = await state('game.table.state.all');
  // stuck: after 20 s untouched the sand over the biggest buried part sparkles (the nudge) and it lies over bone
  await until('game.table.idle > 2', 20000); // (the first hint, at 1.2 s, has had its sparkle: the nudge must make its own)
  const hint = await state(`document.querySelector('.fsniff').classList.contains('wiggle')`);
  await state(`document.querySelector('.fsniff').classList.remove('wiggle')`);
  await until('game.table.idle > 20.5', 60000);
  const nudge = await state(`(() => { const e = document.querySelector('.fsniff'), g = game.table.g, [x, y] = g.sniffAt ?? [-1, -1];
    let near = 0; for (let i = 0; i < g.px.length; i++) if (Math.hypot(g.px[i] - x, g.py[i] - y) < g.R) near++;
    return { wiggle: e.classList.contains('wiggle'), near, kind: game.table.state.kind }; })()`);
  // dig: strokes across the patch with two fingers at once (one row each), pass after pass, until it is uncovered
  const pass = (k) => state(`(() => {
    const e = document.querySelector('.fpatch'); if (!e) return false;
    const r = e.getBoundingClientRect(), ev = (t, id, x, y) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: id, clientX: r.left + x * r.width, clientY: r.top + y * r.height }));
    const rows = 8, off = ${k} % 2 ? 0.5 / rows : 0;
    for (let j = 0; j < rows; j += 2) {
      const ya = (j + 0.5) / rows + off, yb = (j + 1.5) / rows + off;
      ev('pointerdown', 20 + j, 0, ya); ev('pointerdown', 21 + j, 1, yb);
      for (let x = 0; x <= 1.0001; x += 0.025) { ev('pointermove', 20 + j, x, ya); ev('pointermove', 21 + j, 1 - x, yb); }
      ev('pointerup', 20 + j, 1, ya); ev('pointerup', 21 + j, 0, yb);
    }
    return true; })()`);
  const fr = [];
  for (let k = 0; k < 14; k++) {
    if (await state(`!${L} || ${L}.done || game.table.state.phase !== 'fossil'`)) break;
    await pass(k);
    await state('window.__t0 = game.time');
    await until('game.time > __t0 + 0.4', 10000); // (it counts a few times a second)
    fr.push(await state(`${L}?.frac ?? 1`));
  }
  const mid = await state(`({ done: ${L}?.done, out: document.querySelector('.fsand')?.classList.contains('gone') })`);
  await until(`!!document.querySelector('.fdino.in') || game.table.state.phase !== 'fossil'`, 20000);
  const shown = await state(`({ dino: !!document.querySelector('.fdino.in canvas'), glow: !!document.querySelector('.fbones.glow') })`);
  await until(`game.table.state.phase === 'end'`, 20000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.fossil, emote: game.table.actor.emoteName, result: document.querySelector('.gtable').dataset.result })`);
  await until(`game.table.state.phase === 'menu'`, 20000);
  check('games lab · fossil dig: in the menu; his own dinosaur\'s skeleton under the sand; stuck, the sand over a buried bone sparkles; smeared with two fingers it is uncovered bit by bit; at 70 % the sand blows away, the bones glow, the dinosaur hops in; the party for both, the record moves',
    menu.includes('fossil') && hint && s0.sp === 'trex' && s0.own && s0.pts > 200 && nudge.wiggle && nudge.near > 0 && nudge.kind === 'fossil' && fr.length >= 2 && fr.every((f, i) => !i || f >= fr[i - 1]) && fr.at(-1) >= 0.7 && mid.done && mid.out && shown.dino && shown.glow
      && end.last?.game === 'fossil' && end.last.r === 1 && end.result === 'together' && end.rec?.n === 1 && end.rec.last === 'trex' && !errs.length,
    JSON.stringify({ menu, hint, s0, nudge, fr, mid, shown, end, page: errs }));
  // the next dig: another of his own species (not the same one twice)
  await state(`(game.table.palmUntil = 0, game.table.start('fossil'), 1)`);
  await until(`${L}?.ready`, 20000);
  const next = await state(L);
  check('games lab · fossil dig: the next dig is another of his own species', next.own && next.sp !== 'trex' && ['triceratops', 'brachiosaurus'].includes(next.sp) && !errs.length, JSON.stringify({ next, page: errs }));
  await ctx.close();
}
