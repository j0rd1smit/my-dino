// Smoke steps for copy the song at the games table (#173, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=song node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'song' });
  const L = 'game.table.state.lab';
  const his = (ms = 30000) => until(`game.table.state.phase === 'end' || (${L}?.phase === 'his' && !game.table.state.busy)`, ms);
  const playTune = async () => { for (const i of await state(`${L}.tune`)) await tap(`.sstone[data-i="${i}"]`); };

  // while the tune plays a tap only boops; a wrong note: the same tune again, slower, nothing lost
  const s0 = await state(`({ menu: game.table.state.all, lab: ${L} })`);
  await tap('.sstone[data-i="0"]');
  const during = await state(`({ phase: ${L}.phase, pos: ${L}.pos, taps: game.table.g.taps })`);
  await his();
  const tune1 = await state(`${L}.tune`);
  await tap(`.sstone[data-i="${(tune1[0] + 1) % 4}"]`);
  const miss = await state(`({ phase: ${L}.phase, replays: ${L}.replays })`);
  await his();
  const again = await state(L);
  check('games lab · copy the song: in the menu; it starts at 2 notes; a tap while the tune plays does nothing; a wrong note plays the same tune again (nothing lost)',
    s0.menu.includes('song') && s0.lab.tune.length === 2 && s0.lab.level === 2 && during.taps === 0 && during.pos === 0 && miss.phase === 'again' && miss.replays === 1
      && JSON.stringify(again.tune) === JSON.stringify(tune1) && again.tunesDone === 0 && again.pos === 0 && !errs.length,
    JSON.stringify({ s0, during, miss, again, page: errs }));

  // right all the way: a dot lights, the next tune is the same one with one note more
  await playTune();
  await until(`${L}.tunesDone === 1`, 10000);
  await his();
  const t2 = await state(`({ lab: ${L}, dots: document.querySelectorAll('.sdot.on').length })`);
  check('games lab · copy the song: the tune copied: a dot lights and the next tune is one note longer (the same one, one more)',
    t2.lab.tune.length === 3 && JSON.stringify(t2.lab.tune.slice(0, 2)) === JSON.stringify(tune1) && t2.dots === 1 && t2.lab.replays === 0, JSON.stringify(t2));

  // untouched on his turn: the stone he should tap next glows (the dinosaur's hint)
  await until(`game.table._nudged === true`, 40000);
  const hint = await state(`({ hint: [...document.querySelectorAll('.sstone.hint')].map((e) => +e.dataset.i), want: ${L}.tune[${L}.pos] })`);
  check('games lab · copy the song: left alone on his turn, the next stone to tap glows', hint.hint.length === 1 && hint.hint[0] === hint.want, JSON.stringify(hint));

  // the rest of the game: right every time; the end is a party, his level goes up
  for (let k = 0; k < 3; k++) { await his(); if (await state(`game.table.state.phase === 'end'`)) break; await playTune(); await until(`${L}.phase !== 'his' || game.table.state.phase === 'end'`, 10000); }
  await until(`game.table.state.phase === 'end'`, 30000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.song, how: ${L}?.how, result: game.table.root.dataset.result })`);
  check('games lab · copy the song: three tunes copied end the game as a party for both; his level goes up (2 → 3)',
    end.last?.game === 'song' && end.last.r === 1 && end.how === 'all' && end.result === 'together' && end.rec.level === 3 && end.rec.played === 1 && !errs.length,
    JSON.stringify({ end, page: errs }));

  // a game he cannot copy: the same tune played again twice, one more miss, and it ends kindly anyway (a shorter tune next time)
  await until(`game.table.state.phase === 'menu'`, 20000);
  await state(`(game.table.palmUntil = 0, game.table.start('song'), 1)`);
  const lv = await state(`${L}.tune.length`);
  for (let k = 0; k < 3; k++) {
    await his();
    if (await state(`game.table.state.phase === 'end'`)) break;
    const t = await state(`${L}.tune`);
    await tap(`.sstone[data-i="${(t[0] + 2) % 4}"]`);
    await until(`${L}.phase !== 'his' || game.table.state.phase === 'end'`, 10000);
  }
  await until(`game.table.state.phase === 'end'`, 30000);
  const kind = await state(`({ last: game.table.state.last, rec: game.save.games.song, how: ${L}?.how, misses: ${L}?.misses, result: game.table.root.dataset.result })`);
  check('games lab · copy the song: three misses on the same tune end it kindly anyway (the party, no loser); the next game starts a note shorter',
    lv === 3 && kind.how === 'kind' && kind.misses === 3 && kind.result === 'together' && kind.last.r === 1 && kind.rec.level === 2 && kind.rec.played === 2 && !errs.length,
    JSON.stringify({ lv, kind, page: errs }));
  await ctx.close();
}
