// Smoke steps for copy the song at the games table (#173, the games lab; play test 2) that need the page: the stones'
// size and place on a real phone's board. Its rules are node tests: tools/sim/song-table.test.mjs. Run by the games
// section (tools/smoke-games.mjs).
//   GAME=song node tools/smoke-games.mjs     (only this game's steps follow the table's own)
// On a phone (844 × 390): the stones' size matters most there. Every wait is on the game's clock.

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, errs } = await labPage({ browser, base, w: 844, h: 390 });
  const L = 'game.table.state.lab';
  // a game at a rung of the shared ladder (the level rule picks round(lv) for a sure record with no history; v: this ladder's, #189)
  const startAt = (lv) => state(`(game.table.showMenu(), game.save.games.lv = { ...(game.save.games.lv || {}), song: { lv: ${lv}, sd: 0.5, v: 2 } }, game.save.games.stars = null, game.table.palmUntil = 0, game.table.start('song'), 1)`);
  // every rung on a phone: every stone at least 64 px and inside the real board (the ✕ and the full-screen button take
  // their room: node's board has none)
  const rungs = [];
  for (let r = 0; r <= 13; r++) {
    await startAt(r);
    await until(`${L}?.stones > 0`, 10000);
    await state(`(game.table.layout(), 1)`);
    rungs.push(await state(`(() => { const b = game.table.board.getBoundingClientRect(), st = [...document.querySelectorAll('.sstone')].map((s) => { const q = s.getBoundingClientRect(); return { w: Math.round(q.width), in: q.left >= b.left - 1 && q.right <= b.right + 1 && q.top >= b.top - 1 && q.bottom <= b.bottom + 1 }; });
      return { rung: game.table.state.rung, n: st.length, min: Math.min(...st.map((s) => s.w)), out: st.filter((s) => !s.in).length }; })()`));
  }
  check('games lab · copy the song: on a phone, on every rung, every stone is at least 64 px and inside the real board (the rules: tools/sim/song-table.test.mjs)',
    rungs.length === 14 && rungs.every((x, r) => x.rung === r && x.n >= 3 && x.min >= 64 && !x.out) && !errs.length, JSON.stringify({ rungs, page: errs }));
  // the first tunes show how (#195): his turn opens with the coach's hand drawn on the first stone of the tune (the real
  // stone's box, nothing over it: node has no rectangles), and it goes when he taps it
  await state(`(game.save.learn && delete game.save.learn.song, game.coach.ready(), 1)`);
  await startAt(0);
  await until(`game.table.g?.phase === 'his' && !game.table.busy && game.coach.cur?.skill === 'song'`, 20000);
  const hand = await state(`(() => { const s = document.querySelector('.sstone[data-i="' + game.table.g.tune[0] + '"]').getBoundingClientRect(), h = game.hud.hand.getBoundingClientRect(), c = game.coach.log.at(-1);
    return { at: c && [c.x, c.y], mid: [Math.round(s.left + s.width / 2), Math.round(s.top + s.height / 2)], shown: game.hud.hand.classList.contains('show') && h.width > 20, tip: [Math.round(parseFloat(game.hud.hand.style.left)), Math.round(parseFloat(game.hud.hand.style.top))] }; })()`);
  await state(`(() => { const e = document.querySelector('.sstone[data-i="' + game.table.g.tune[0] + '"]'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); return 1; })()`);
  const gone = await state(`game.coach.cur?.skill !== 'song'`);
  check('games lab · copy the song: the first time, his turn opens with the hand drawn on the first stone of the tune (its middle, on a phone), and it goes when he taps (the rules: tools/sim/song-table.test.mjs)',
    !!hand.at && hand.shown && Math.abs(hand.at[0] - hand.mid[0]) <= 2 && Math.abs(hand.at[1] - hand.mid[1]) <= 2 && Math.abs(hand.tip[0] - hand.mid[0]) <= 2 && gone && !errs.length, JSON.stringify({ hand, gone, page: errs }));
  await state(`(game.table.showMenu(), 1)`);
  await ctx.close();
}
