// Smoke steps for hide and seek (#176, the games lab): played in the park, not on the table. Run by the games section
// (tools/smoke-games.mjs):   GAME=hide node tools/smoke-games.mjs
// One round through real taps on the canvas (a wrong spot, then the hider: its body projected to the screen), the
// hint when stuck, everybody hiding every round, the pop-up when he cannot find one, three rounds and the end, then the ✕; night and a minute without a tap end it too. After
// each end nothing may be left: no frozen or hidden dinosaur, no prop, no dark screen, the mode back to 'play'.

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'hide' });
  const H = 'game.parkGame';
  // a finger on the canvas at a screen point (down and up)
  const tapAt = (js) => state(`(() => { const p = ${js}; if (!p) return null; const c = game.canvas, o = { bubbles: true, pointerId: 9, isPrimary: true, clientX: p.x, clientY: p.y };
    c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); return { x: Math.round(p.x), y: Math.round(p.y) }; })()`);
  const toPx = (v) => `(() => { const r = game.canvas.getBoundingClientRect(), v = (${v}).project(game.camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; })()`;
  const hiderPx = (k) => toPx(`${H}.hiders[${k}].a.centre()`);
  const clean = `(() => { const G = game, props = []; G.scene.traverse((o) => { if (o.userData?.kind && o.userData?.mesh) props.push(o.userData.kind); });
    return { mode: G.mode, park: !!G.parkGame, frozen: G.actors.filter((a) => a.frozen || a.poseHook).map((a) => a.data.id), lying: G.actors.filter((a) => a.model.pose.crouch > 0.5 && !a.asleep).map((a) => a.data.id),
      hidden: G.actors.filter((a) => !a.model.group.visible || !a.model.group.parent).map((a) => a.data.id), props, dark: !!document.querySelector('.hidedark'), cam: G.world.camFocus?.owner ?? null,
      hud: G.hud.root.dataset.mode, moment: G.director.why('moment') }; })()`;
  const inside = `game.actors.every((a) => game.world.clamp(a.pos.clone(), 0).distanceTo(a.pos) < 0.3)`;

  // 1. the table's picture: the table closes, the park plays it; the one he played with counts, the screen goes dark
  await until(`game.mode === 'hide' && ${H} && ['count', 'dark', 'seek'].includes(${H}.phase)`, 30000);
  const begin = await state(`({ table: !!document.querySelector('.gtable'), hud: game.hud.root.dataset.mode, x: getComputedStyle(game.hud.xBtn).display, bar: getComputedStyle(game.hud.bar).visibility, moment: game.director.why('moment'), visitor: game.director.why('visitor'), counter: ${H}.counter.data.id })`);
  await until(`${H}.phase === 'dark'`, 20000);
  const dark = await state(`({ on: ${H}.state().dark, op: getComputedStyle(document.querySelector('.hidedark')).opacity })`);
  await until(`${H}.phase === 'seek'`, 30000);
  const s1 = await state(`${H}.state()`);
  check('games lab · hide and seek: the table\'s picture closes the table and starts it in the park (only the ✕ shows; no moments meanwhile); the one he played with counts; the screen goes dark while they hide; then everybody but the counter hides (2 here), 8 or more spots (props among them), a bit of each showing, none under the ✕',
    !begin.table && begin.hud === 'hide' && begin.x !== 'none' && begin.bar === 'hidden' && begin.moment === 'mode' && begin.visitor === 'mode' && begin.counter === 1 && dark.on
      && s1.hiders.length === 2 && s1.spots.length >= 8 && s1.props >= 3 && s1.hiders.every((h) => h.ok && h.f >= 0.04 && h.f <= 0.6 && !h.covered) && !errs.length,
    JSON.stringify({ begin, dark, s1, page: errs }));

  // 2. a wrong spot (far from the hider on the screen): it wiggles, something flies out, nothing is found
  const wrongAt = await tapAt(`(() => { const G = game, P = ${H}, h = P.hiders[0], hp = ${hiderPx(0)}; let best = null, bd = 0;
    for (const s of P.spots) { if (s === h.spot) continue; const p = ${toPx('s.pos.clone().setY(s.h * 0.5)')}; const d = Math.hypot(p.x - hp.x, p.y - hp.y); if (d > bd) { bd = d; best = p; } } return best; })()`);
  const s2 = await state(`${H}.state()`);
  check('games lab · hide and seek: a tap on a wrong spot answers (it wiggles, butterflies or a bird) and finds nobody', wrongAt && s2.wrong === 1 && s2.found === 0 && s2.phase === 'seek', JSON.stringify({ wrongAt, s2 }));

  // 3. stuck: the counter sniffs its way towards the hider
  const c0 = await state(`(() => { const c = ${H}.counter, h = ${H}.hiders[0].a; return Math.hypot(c.pos.x - h.pos.x, c.pos.z - h.pos.z); })()`);
  await until(`${H}.hintN >= 1`, 30000);
  await state('window.__t0 = game.time');
  await until('game.time - __t0 > 3', 10000);
  const c1 = await state(`(() => { const c = ${H}.counter, h = ${H}.hiders[0].a; return Math.hypot(c.pos.x - h.pos.x, c.pos.z - h.pos.z); })()`);
  check('games lab · hide and seek: stuck a while, the counter sniffs and walks a few steps towards the hider', c1 < c0 - 0.5, JSON.stringify({ c0, c1 }));

  // 4. the hider, tapped where it is (its body projected to the screen): found, it runs back; all found: the cheer, then the next round
  const foundAt = await tapAt(hiderPx(0));
  const s3 = await state(`${H}.state()`);
  await state('window.__t0 = game.time');
  await until('game.time - __t0 > 0.6', 5000);
  const foundAt2 = await tapAt(hiderPx(1));
  await until(`${H}.phase === 'cheer'`, 15000);
  await until(`${H}.round === 2 && ${H}.phase === 'seek'`, 40000);
  const s4 = await state(`${H}.state()`);
  check('games lab · hide and seek: a tap on a hider finds it; all found, everyone cheers and the next one counts, everybody hiding again (his level grew, saved)',
    foundAt && foundAt2 && s3.found === 1 && s3.hiders[0].found && s4.round === 2 && s4.hiders.length === 2 && s4.counter !== 1 && s4.level === 1 && s4.hiders.every((h) => !h.covered) && !errs.length,
    JSON.stringify({ foundAt, s3, s4, rec: await state('game.save.games.hide'), page: errs }));

  // 4b. he cannot find one: after the hints it pops up by itself and waves (the round is helped: no level up)
  await state(`(${H}.hintN = 3, ${H}.findT = 999, 1)`);
  await until(`${H}.found === 1`, 10000);
  const p1 = await state(`${H}.state()`);
  await state('window.__t0 = game.time');
  await until('game.time - __t0 > 0.6', 5000);
  await tapAt(`${H}.hiders.find((h) => !h.found) ? ${toPx(`${H}.hiders.find((h) => !h.found).a.centre()`)} : null`);
  await until(`${H}.round === 3 && ${H}.phase === 'seek'`, 40000);
  const s5 = await state(`${H}.state()`);
  check('games lab · hide and seek: stuck after the hints, the hider pops up by itself (a helped round: his level stays)', p1.helped && p1.found === 1 && s5.round === 3 && s5.level === 1 && !errs.length, JSON.stringify({ p1, s5, page: errs }));

  // 4c. the third round found: a party, and the game ends by itself (three rounds make a game)
  await tapAt(hiderPx(0));
  await state('window.__t0 = game.time');
  await until('game.time - __t0 > 0.6', 5000);
  await tapAt(hiderPx(1));
  await until(`game.mode === 'play' && !game.parkGame`, 40000);
  const end3 = await state(clean);
  const rec3 = await state('game.save.games.hide');
  check('games lab · hide and seek: after three rounds the game ends by itself with a party, and leaves nothing behind (level up, 3 rounds saved)',
    end3.mode === 'play' && !end3.frozen.length && !end3.props.length && !end3.dark && rec3.level === 2 && rec3.rounds === 3 && !errs.length, JSON.stringify({ end3, rec3, page: errs }));

  // 5. the red cross in the middle of a round: the hiders come out and wave, then everything is as before
  const restart = async () => {
    await state(`(game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
    await until(`game.mode === 'table' && game.table.state.phase === 'menu'`, 20000);
    await state(`(game.table.palmUntil = 0, game.table.start('hide'), 1)`);
    await until(`game.mode === 'hide' && ${H}?.phase === 'seek'`, 40000);
  };
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 6 && ${inside}`, 30000);
  await restart();
  await tap('#hud .xbtn');
  const out = await state(`${H}?.phase`);
  await until(`game.mode === 'play' && !game.parkGame`, 15000);
  const after = await state(clean);
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 10 && ${inside}`, 30000);
  const back = await state(`({ inside: ${inside}, rec: game.save.games.hide })`);
  check('games lab · hide and seek: the red cross ends it kindly (the hiders come out first); after it nothing is left: no frozen, lying or hidden dinosaur, no prop, no dark screen, the camera free, moments may come again; they walk back inside the fence',
    out === 'out' && after.mode === 'play' && after.hud === 'play' && !after.park && !after.frozen.length && !after.lying.length && !after.hidden.length && !after.props.length && !after.dark && !after.cam && after.moment !== 'mode' && back.inside && back.rec.level === 2 && back.rec.rounds === 3 && !errs.length,
    JSON.stringify({ out, after, back, page: errs }));

  // 6. night falls in the middle, and a minute without a tap: both end it, and leave nothing behind
  await restart();
  await state('game.setNight(true)');
  await until(`game.mode === 'play' && !game.parkGame`, 10000);
  const night = await state(clean);
  await state('game.setNight(false)');
  await until(`!game.night`, 10000);
  await restart();
  await state(`(${H}.idle = ${H}.idle + 59, 1)`); // (a minute without a tap: the last second on the game's clock)
  await until(`${H}?.phase === 'out' || !game.parkGame`, 10000);
  await until(`game.mode === 'play' && !game.parkGame`, 15000);
  const idle = await state(clean);
  idle.level = await state('game.save.games.hide.level'); // (walked away with one still hidden: a level easier, 2 → 1)
  const ok = (c) => c.mode === 'play' && !c.park && !c.frozen.length && !c.lying.length && !c.hidden.length && !c.props.length && !c.dark;
  check('games lab · hide and seek: night ends it at once, a minute without a tap ends it kindly (and the next round is a level easier); both leave nothing behind', ok(night) && ok(idle) && idle.level === 1 && !errs.length, JSON.stringify({ night, idle, page: errs }));
  await ctx.close();
}
