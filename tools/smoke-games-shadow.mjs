// Smoke steps for "whose shadow?" at the games table (#172, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=shadow node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'shadow' });
  const L = 'game.table.state.lab';
  await until(`${L} && !game.table.state.busy`, 10000);
  await state(`(window.__said = [], (() => { const s = game.speech, f = s.say.bind(s); s.say = (t, o) => { __said.push(t); return f(t, o); }; })(), 1)`);
  const s0 = await state(L);
  const own = ['trex', 'triceratops', 'brachiosaurus'];
  const names = await state(`(async () => { const { dinoText } = await import('./src/engine/i18n.js'); return Object.fromEntries(${JSON.stringify(own.concat(['diplodocus']))}.map((s) => [s, dinoText(s).say])); })()`);
  check('games lab · whose shadow: in the menu; it starts at level 0 with 3 rounds of 3 shadows, his own kinds as the dinosaurs to find, no look-alikes',
    s0.level === 0 && s0.rounds === 3 && s0.n === 3 && s0.targets.every((sp) => own.includes(sp)) && s0.shadows.includes(s0.target) && (await state(`game.table.state.all.includes('shadow')`)) && !errs.length,
    JSON.stringify({ s0, page: errs }));

  // a wrong shadow: it turns round and shows who it is, says its name, then turns back (no buzzer, nothing lost)
  const wi = s0.shadows.findIndex((sp) => sp !== s0.target), wsp = s0.shadows[wi];
  await state('window.__t0 = game.time');
  await tap(`.shc[data-i="${wi}"]`);
  const shown = await state(`({ show: document.querySelector('.shc[data-i="${wi}"]').classList.contains('show'), wrong: ${L}.wrong, said: [...__said] })`);
  await tap(`.shc[data-i="${wi}"]`); // (tapped again while it shows: it wiggles, nothing else)
  const again = await state(`({ wiggle: document.querySelector('.shc[data-i="${wi}"]').classList.contains('wiggle'), wrong: ${L}.wrong })`);
  await until(`game.time - __t0 > 1.8`, 10000);
  const back = await state(`({ show: document.querySelector('.shc[data-i="${wi}"]').classList.contains('show'), at: ${L}.at, done: ${L}.done })`);
  check('games lab · whose shadow: a wrong shadow turns round to show who it is and says that one\'s name, then turns back; tapped again meanwhile it only wiggles; the round goes on',
    shown.show && shown.wrong === 1 && shown.said.includes((await state(`(async () => (await import('./src/engine/i18n.js')).dinoText(${JSON.stringify(wsp)}).say)()`))) && again.wiggle && again.wrong === 1 && !back.show && back.at === 0 && !back.done,
    JSON.stringify({ wsp, shown, again, back }));

  // stuck: after 20 s untouched (since his last tap) the right shadow wiggles (the dinosaur's hint) and the dinosaur peeks at it
  await until(`game.table._nudged === true`, 40000);
  const nudge = await state(`({ el: document.querySelector('.shc.wiggle')?.dataset.sp ?? null, emote: game.table.actor.emoteName, after: +(game.time - __t0).toFixed(1) })`);
  check('games lab · whose shadow: stuck for 20 s, the right shadow wiggles (the dinosaur helps)', nudge.el === s0.target && nudge.after >= 19.5, JSON.stringify(nudge));

  // the right ones, round by round: it fills in, a chime, the name, the dinosaur cheers, a ring above fills; then the end
  const rounds = [];
  for (let k = 0; k < 3; k++) {
    await until(`${L} && ${L}.at === ${k} && !${L}.done && !game.table.state.busy`, 15000);
    const s = await state(L);
    const ri = s.shadows.indexOf(s.target);
    await state('window.__said.length = 0, window.__t2 = game.time');
    await tap(`.shc[data-i="${ri}"]`);
    const r = await state(`({ right: document.querySelector('.shc[data-i="${ri}"]').className, said: [...__said], rings: document.querySelectorAll('.shring.got').length, done: ${L}.done })`);
    await until(`game.table.actor.emoteName === 'cheer' || game.time - __t2 > 2`, 10000);
    r.cheer = await state(`game.table.actor.emoteName`);
    r.target = s.target; r.okName = r.said.includes(await state(`(async () => (await import('./src/engine/i18n.js')).dinoText(${JSON.stringify(s.target)}).say)()`));
    rounds.push(r);
  }
  await until(`game.table.state.phase === 'end'`, 15000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.shadow, result: document.querySelector('.gtable').dataset.result })`);
  check('games lab · whose shadow: the right shadow fills in, its name is said, the dinosaur cheers and a ring fills; after 3 rounds a party for both; one wrong tap in the game: a level up',
    rounds.every((r, i) => r.right.includes('found') && r.right.includes('show') && r.okName && r.cheer === 'cheer' && r.rings === i + 1 && r.done)
    && end.last?.game === 'shadow' && end.last.r === 1 && end.result === 'together' && end.rec.level === 1 && end.rec.played === 1 && !errs.length,
    JSON.stringify({ rounds, end, page: errs }));

  // back at the menu: again, a level up: one look-alike among the shadows; a game without a wrong tap: 4 shadows next
  await until(`game.table.state.phase === 'menu'`, 20000);
  await tap('.ggame[data-game="shadow"]');
  await until(`${L} && !game.table.state.busy`, 10000);
  const s1 = await state(L);
  const look = await state(`(async () => { const m = await import('./src/scenes/games/shadow.js'), T = game.table, R = T.g.rounds; return R.map((x) => x.shadows.filter((p) => m.alike(p[0], x.target[0])).length); })()`);
  for (let k = 0; k < s1.rounds; k++) {
    await until(`${L} && ${L}.at === ${k} && !${L}.done && !game.table.state.busy`, 15000);
    const s = await state(L);
    await tap(`.shc[data-i="${s.shadows.indexOf(s.target)}"]`);
  }
  await until(`game.table.state.phase === 'menu'`, 30000);
  await tap('.ggame[data-game="shadow"]');
  await until(`${L} && !game.table.state.busy`, 10000);
  const s2 = await state(L);
  const box = await state(`[...document.querySelectorAll('.shc')].map((e) => { const r = e.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); })`);
  check('games lab · whose shadow: a level up puts a look-alike among the shadows; the next level has 4 shadows (still big)',
    s1.level === 1 && s1.n === 3 && look.every((n) => n === 1) && s2.level === 2 && s2.n === 4 && box.length === 4 && Math.min(...box) >= 60 && !errs.length,
    JSON.stringify({ s1: { level: s1.level, n: s1.n }, look, s2: { level: s2.level, n: s2.n }, box, page: errs }));
  await ctx.close();
}
