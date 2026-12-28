// Smoke steps for copy the song at the games table (#173, the games lab; play test 2). Run by the games section (tools/smoke-games.mjs).
//   GAME=song node tools/smoke-games.mjs     (only this game's steps follow the table's own)
// On a phone (844 × 390): the stones' size matters most there. Every wait is on the game's clock.

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, w: 844, h: 390 });
  const L = 'game.table.state.lab';
  const his = (ms = 30000) => until(`game.table.state.phase === 'end' || (${L}?.phase === 'his' && !game.table.state.busy)`, ms);
  const playTune = async () => { for (const i of await state(`${L}.tune`)) await tap(`.sstone[data-i="${i}"]`); };
  // a game at a rung of the shared ladder (the level rule picks round(lv) for a sure record with no history)
  const startAt = (lv) => state(`(game.table.showMenu(), game.save.games.lv = { ...(game.save.games.lv || {}), song: { lv: ${lv}, sd: 0.5 } }, game.save.games.stars = null, game.table.palmUntil = 0, game.table.start('song'), 1)`);
  const toMenu = () => until(`game.table.state.phase === 'menu'`, 40000);
  // (every call of the shared row: [done, total, colours given, the game's phase])
  await state(`(() => { const T = game.table, f = T.progress; window.__prog = []; T.progress = function (d, t, o) { __prog.push([d, t, (o?.colors || []).length, T.g?.phase ?? null]); return f.call(this, d, t, o); }; })()`);
  const rings = `[...document.querySelectorAll('.gprog > i')].map((r) => ({ on: r.classList.contains('on'), next: r.classList.contains('next'), c: r.style.getPropertyValue('--c') }))`;

  // 1. the dots: the tune's length shows while the dinosaur sings (they fill in its stones' colours), empty for his turn;
  //    a tap while the tune plays only boops (and counts as not his turn)
  await startAt(0);
  await until(`${L}?.phase === 'tune' && game.table.state.busy`, 10000);
  await tap('.sstone[data-i="0"]');
  const during = await state(`({ pos: ${L}.pos, picked: ${L}.picked.length, taps: game.table.state.sig.taps })`);
  await his();
  const t1 = await state(`({ lab: ${L}, rings: ${rings}, prog: __prog.slice(), stones: [...document.querySelectorAll('.sstone')].map((s) => s.style.getPropertyValue('--c')) })`);
  const sung = t1.prog.filter((p) => p[3] === 'tune');
  const full = sung.find((p) => p[0] === t1.lab.tune.length && p[1] === t1.lab.tune.length && p[2] === t1.lab.tune.length);
  check('games lab · copy the song: rung 0 (4 stones, 2 notes); the row of dots shows the tune\'s length and fills in the stones\' colours while the dinosaur sings; empty for his turn (the first breathing); a tap during the tune does nothing',
    t1.lab.rung === 0 && t1.lab.stones === 4 && t1.lab.tune.length === 2 && !!full && t1.rings.length === 2 && t1.rings.every((r) => !r.on) && t1.rings[0].next && during.pos === 0 && during.picked === 0 && during.taps >= 1 && !errs.length,
    JSON.stringify({ t1: { ...t1, prog: t1.prog.slice(-8) }, during, page: errs }));

  // 2. left alone on his turn: the stone he should tap next glows (the dinosaur's hint)
  await until(`game.table._nudged === true`, 40000);
  const hint = await state(`({ hint: [...document.querySelectorAll('.sstone.hint')].map((e) => +e.dataset.i), want: ${L}.tune[${L}.pos] })`);
  check('games lab · copy the song: left alone on his turn, the next stone to tap glows', hint.hint.length === 1 && hint.hint[0] === hint.want, JSON.stringify(hint));

  // 3. a right note: its dot fills in that stone's colour and the dinosaur nods; a wrong note: wah-wah, the big head shake,
  //    "listen!", and only then the replay (the same tune, nothing lost)
  await tap(`.sstone[data-i="${t1.lab.tune[0]}"]`);
  const yes = await state(`({ emote: ${L}.log.find((e) => e.k === 'yes')?.emote, rings: ${rings}, pos: ${L}.pos })`);
  const bad = (t1.lab.tune[1] + 1) % 4;
  await tap(`.sstone[data-i="${bad}"]`);
  const miss = await state(`({ phase: ${L}.phase, replays: ${L}.replays, rings: ${rings} })`);
  await his();
  const again = await state(L);
  const seq = (log, from) => { const after = log.filter((e) => e.t >= from); const at = (k) => after.find((e) => e.k === k); return { miss: at('miss'), wah: at('wahwah'), shake: at('headshake') ?? at('headshake2'), listen: at('listen'), replay: at('replay') }; };
  const s1 = seq(again.log, 0);
  const inOrder = (s) => s.miss && s.wah && s.shake && s.listen && s.replay && s.miss.t <= s.wah.t && s.wah.t < s.shake.t && s.shake.t < s.listen.t && s.listen.t + 0.5 < s.replay.t;
  check('games lab · copy the song: a right note fills its dot in its stone\'s colour and the dinosaur nods; a wrong note fills one too, then wah-wah, the big head shake, "listen!" and only after it the same tune again (nothing lost)',
    yes.pos === 1 && yes.emote === 'yes' && yes.rings[0].on && yes.rings[0].c === t1.stones[t1.lab.tune[0]] && miss.phase === 'again' && miss.replays === 1 && miss.rings[1].on && miss.rings[1].c === t1.stones[bad]
      && inOrder(s1) && s1.shake.k === 'headshake' && s1.shake.emote === 'headshake' && s1.listen.emote === 'listen' && JSON.stringify(again.tune) === JSON.stringify(t1.lab.tune) && again.pos === 0 && again.tunesDone === 0 && !errs.length,
    JSON.stringify({ yes, miss, s1, page: errs }));

  // 4. the second miss of a tune: a shorter head shake; the third: no head shake, and it ends kindly (the party, no loser)
  const t0 = await state('game.time');
  await tap(`.sstone[data-i="${(again.tune[0] + 1) % 4}"]`);
  await his();
  const two = await state(L);
  const s2 = seq(two.log, t0);
  await tap(`.sstone[data-i="${(again.tune[0] + 2) % 4}"]`);
  await until(`game.table.state.phase === 'end'`, 30000);
  const kind = await state(`({ last: game.table.state.last, how: ${L}?.how, misses: ${L}?.misses, log: ${L}?.log, result: game.table.root.dataset.result })`);
  const third = kind.log.filter((e) => e.t > s2.replay.t);
  check('games lab · copy the song: the second wrong note shakes its head twice (headshake2), then listen and the replay; the third has no head shake and ends the game kindly (the party, no loser)',
    inOrder(s2) && s2.shake.k === 'headshake2' && kind.how === 'kind' && kind.misses === 3 && kind.result === 'together' && kind.last.r === 1 && third.some((e) => e.k === 'wahwah') && !third.some((e) => /headshake|listen/.test(e.k)) && !errs.length,
    JSON.stringify({ s2, third, kind: { ...kind, log: undefined }, page: errs }));
  await toMenu();

  // 5. a clean game: every tune copied; the stones echo it between tunes; the end: the dinosaur dances to his tune; a star; a level up
  await startAt(2);
  const stars0 = await state('game.save.stars');
  for (let k = 0; k < 3; k++) { await his(); if (await state(`game.table.state.phase === 'end'`)) break; await playTune(); await until(`${L}.phase !== 'his' || game.table.state.phase === 'end'`, 10000); }
  await until(`game.table.state.phase === 'end'`, 30000);
  await until(`game.table.state.phase !== 'end' || (${L}?.log || []).filter((e) => e.k === 'beat').length >= ${L}.tune.length`, 30000);
  const clean = await state(`({ lab: ${L}, sig: game.table.state.lastSig, lv: game.save.games.lv.song.lv, stars: game.save.stars, emote: game.table.actor.emoteName, rings: ${rings} })`);
  const beats = clean.lab.log.filter((e) => e.k === 'beat'), dance = clean.lab.log.find((e) => e.k === 'dance');
  check('games lab · copy the song: a clean game (rung 2: 6 stones, tunes of 2, 3, 4) ends with the dinosaur dancing (groove) on every note of his whole tune; it pays a star and his level goes up',
    clean.lab.how === 'all' && clean.lab.stones === 6 && clean.lab.tune.length === 4 && dance && dance.emote === 'groove' && JSON.stringify(beats.map((e) => e.i)) === JSON.stringify(clean.lab.tune)
      && clean.sig?.done && !clean.sig.random && clean.sig.err === 0 && clean.sig.y > 0 && clean.lv > 2 && clean.stars === stars0 + 1 && !errs.length,
    JSON.stringify({ how: clean.lab.how, tune: clean.lab.tune, beats, dance, sig: clean.sig, lv: clean.lv, stars0, stars: clean.stars, page: errs }));
  await toMenu();

  // 6. the ladder: 4, 6, 8, 9 stones; when the stones go up the tune gets one note shorter; every stone ≥ 64 px on a phone,
  //    inside the board, each its own colour and picture
  const rungs = [];
  for (let r = 0; r <= 7; r++) {
    await startAt(r);
    await until(`${L}?.stones > 0`, 10000);
    await state(`(game.table.layout(), 1)`);
    rungs.push(await state(`(() => { const b = game.table.board.getBoundingClientRect(), st = [...document.querySelectorAll('.sstone')].map((s) => { const q = s.getBoundingClientRect(); return { w: Math.round(q.width), in: q.left >= b.left - 1 && q.right <= b.right + 1 && q.top >= b.top - 1 && q.bottom <= b.bottom + 1, c: s.style.getPropertyValue('--c'), sym: s.dataset.sym }; });
      return { rung: game.table.state.rung, n: st.length, len: ${L}.tune.length, min: Math.min(...st.map((s) => s.w)), out: st.filter((s) => !s.in).length, cols: new Set(st.map((s) => s.c)).size, syms: new Set(st.map((s) => s.sym)).size }; })()`));
  }
  const want = [[4, 2], [4, 3], [6, 2], [6, 3], [8, 3], [8, 4], [9, 4], [9, 5]];
  check('games lab · copy the song: the ladder has 4, 6, 8 and 9 stones (the tune one note shorter as they go up); on a phone every stone is ≥ 64 px and inside the board, each its own colour and picture',
    rungs.every((x, r) => x.rung === r && x.n === want[r][0] && x.len === want[r][1] && x.min >= 64 && !x.out && x.cols === x.n && x.syms === x.n) && !errs.length, JSON.stringify({ rungs, page: errs }));
  await state(`(game.table.showMenu(), 1)`);

  // 7. random fast taps through a game (every 0.2 s of game time, on any stone, the tune playing or not): it ends in the
  //    party, but pays no star and never moves him up
  await startAt(1);
  const r0 = await state(`({ stars: game.save.stars, lv: game.save.games.lv.song.lv })`);
  await state(`(() => { let n = 0; window.__mash = () => { if (++n % 12) return; const s = document.querySelectorAll('.sstone'); const e = s[Math.floor(Math.random() * s.length)]; if (!e) return;
    const q = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); }; game.every(__mash); })()`);
  await until(`game.table.state.phase === 'end'`, 90000);
  await state(`(game.unwatch(__mash), 1)`);
  const mash = await state(`({ sig: game.table.state.lastSig, lv: game.save.games.lv.song.lv, stars: game.save.stars, how: ${L}?.how, result: game.table.root.dataset.result })`);
  check('games lab · copy the song: random fast taps through a game: the party still plays, but no star and no level up (taps while the tune plays count as not his turn)',
    mash.sig?.random && mash.result === 'together' && mash.stars === r0.stars && mash.lv <= r0.lv && !errs.length, JSON.stringify({ r0, mash, page: errs }));

  // 8. a keen child: taps along while it sings (two taps each tune), then copies every tune quickly and rightly: not
  //    random, a star, his level up and the dance (review 1 D: tapping along used to count as random play)
  await toMenu();
  await startAt(1);
  const k0 = await state(`({ stars: game.save.stars, lv: game.save.games.lv.song.lv })`);
  for (let n = 0; n < 3; n++) {
    await until(`game.table.state.phase === 'end' || (${L}?.phase === 'tune' && game.table.state.busy)`, 20000);
    if (await state(`game.table.state.phase === 'end'`)) break;
    await tap('.sstone[data-i="0"]'); await tap('.sstone[data-i="1"]');
    await his();
    if (await state(`game.table.state.phase === 'end'`)) break;
    await playTune();
  }
  await until(`game.table.state.phase === 'end'`, 40000);
  const keen = await state(`({ sig: game.table.state.lastSig, lv: game.save.games.lv.song.lv, stars: game.save.stars, how: ${L}?.how })`);
  check('games lab · copy the song: a keen child who taps along while it sings and copies every tune quickly is not random play: a star, his level up',
    keen.sig && !keen.sig.random && keen.sig.done && keen.sig.err === 0 && keen.stars > k0.stars && keen.lv > k0.lv && !errs.length, JSON.stringify({ k0, keen, page: errs }));
  await ctx.close();
}
