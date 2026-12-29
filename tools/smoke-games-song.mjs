// Smoke steps for copy the song at the games table (#173, the games lab; play test 2) that need the page: the stones'
// size and place on a real phone's board. Its rules are node tests: tools/sim/song-table.test.mjs. Run by the games
// section (tools/smoke-games.mjs).
//   GAME=song node tools/smoke-games.mjs     (only this game's steps follow the table's own)
// On a phone (844 × 390): the stones' size matters most there. Every wait is on the game's clock.

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, errs } = await labPage({ browser, base, w: 844, h: 390 });
  const L = 'game.table.state.lab';
  // a game at a rung of the shared ladder (the level rule picks round(lv) for a sure record with no history)
  const startAt = (lv) => state(`(game.table.showMenu(), game.save.games.lv = { ...(game.save.games.lv || {}), song: { lv: ${lv}, sd: 0.5 } }, game.save.games.stars = null, game.table.palmUntil = 0, game.table.start('song'), 1)`);
  // every rung on a phone: every stone at least 64 px and inside the real board (the ✕ and the full-screen button take
  // their room: node's board has none)
  const rungs = [];
  for (let r = 0; r <= 7; r++) {
    await startAt(r);
    await until(`${L}?.stones > 0`, 10000);
    await state(`(game.table.layout(), 1)`);
    rungs.push(await state(`(() => { const b = game.table.board.getBoundingClientRect(), st = [...document.querySelectorAll('.sstone')].map((s) => { const q = s.getBoundingClientRect(); return { w: Math.round(q.width), in: q.left >= b.left - 1 && q.right <= b.right + 1 && q.top >= b.top - 1 && q.bottom <= b.bottom + 1 }; });
      return { rung: game.table.state.rung, n: st.length, min: Math.min(...st.map((s) => s.w)), out: st.filter((s) => !s.in).length }; })()`));
  }
  check('games lab · copy the song: on a phone, on every rung, every stone is at least 64 px and inside the real board (the rules: tools/sim/song-table.test.mjs)',
    rungs.length === 8 && rungs.every((x, r) => x.rung === r && x.n >= 4 && x.min >= 64 && !x.out) && !errs.length, JSON.stringify({ rungs, page: errs }));
  await state(`(game.table.showMenu(), 1)`);
  await ctx.close();
}
