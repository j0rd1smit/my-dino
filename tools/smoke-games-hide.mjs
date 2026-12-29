// Smoke steps for hide and seek (#176, the games lab): played in the park, not on the table. Run by the games section
// (tools/smoke-games.mjs):   GAME=hide node tools/smoke-games.mjs
// A game through real taps on the canvas (a wrong spot and its "warmer", the hint ladder in order and on time, a peek that
// really shows its head, the pop-up, everybody hiding every round, three rounds and the end, one level move a game), then a
// clean fast game (up), a game of taps on every spot (never up), the ✕, night and a minute without a tap. After each end
// nothing may be left: no frozen or hidden dinosaur, no prop, no dark screen, the mode back to 'play'. On a phone: a
// peeking hider never reaches under the ✕ or the full-screen button.

/** His hide-and-seek record in the shared level rule at rung r, sure of it (the next game plays exactly that rung). */
const setRung = (r) => `(game.save.games.lv = game.save.games.lv && typeof game.save.games.lv === 'object' ? game.save.games.lv : {}, game.save.games.lv.hide = { lv: ${r}, sd: 0.8, last: ${r}, ys: [], n: 5, day: null }, 1)`;

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base });
  const H = 'game.parkGame';
  // a finger on the canvas at a screen point (down and up)
  const tapAt = (js) => state(`(() => { const p = ${js}; if (!p) return null; const c = game.canvas, o = { bubbles: true, pointerId: 9, isPrimary: true, clientX: p.x, clientY: p.y };
    c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); return { x: Math.round(p.x), y: Math.round(p.y) }; })()`);
  const toPx = (v) => `(() => { const r = game.canvas.getBoundingClientRect(), v = (${v}).project(game.camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; })()`;
  const hiderPx = (k) => toPx(`${H}.hiders[${k}].a.centre()`);
  const openPx = toPx(`${H}.hiders.find((h) => !h.found).a.centre()`);
  const wait = async (s) => { const t = await state('game.time'); await until(`game.time > ${t + s}`, 30000); };
  const clean = `(() => { const G = game, props = []; G.scene.traverse((o) => { if (o.userData?.kind && o.userData?.mesh) props.push(o.userData.kind); });
    return { mode: G.mode, park: !!G.parkGame, frozen: G.actors.filter((a) => a.frozen || a.poseHook).map((a) => a.data.id), lying: G.actors.filter((a) => a.model.pose.crouch > 0.5 && !a.asleep).map((a) => a.data.id),
      hidden: G.actors.filter((a) => !a.model.group.visible || !a.model.group.parent).map((a) => a.data.id), props, dark: !!document.querySelector('.hidedark'), cam: G.world.camFocus?.owner ?? null,
      hud: G.hud.root.dataset.mode, moment: G.director.why('moment'), peekTop: G.actors.filter((a) => a.peekTop != null).length }; })()`;
  const inside = `game.actors.every((a) => game.world.clamp(a.pos.clone(), 0).distanceTo(a.pos) < 0.3)`;
  const lvRec = () => state('JSON.parse(JSON.stringify(game.save.games.lv.hide))');
  /** Every hider of this round found by a tap on its body, 0.6 s apart (a child who sees them). */
  const findAll = async () => { for (let k = 0; k < 6; k++) { if (!(await state(`${H}?.phase === 'seek' && ${H}.hiders.some((h) => !h.found)`))) break; await tapAt(openPx); await wait(0.6); } };
  const startHide = async () => {
    await state(`(game.mode === 'table' || game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
    await until(`game.mode === 'table' && game.table.state.phase === 'menu'`, 20000);
    await state(`(game.table.palmUntil = 0, game.table.start('hide'), 1)`);
    await until(`game.mode === 'hide' && ${H}?.phase === 'seek'`, 40000);
  };

  // 1. the table's picture: the table closes, the park plays it; the one he played with counts, the screen goes dark.
  // His record says rung 2, so the first round (a warm-up) plays rung 1.
  await until(`game.table.state.all.includes('hide')`, 10000);
  await state(setRung(2));
  await state(`(game.table.palmUntil = 0, game.table.start('hide'), 1)`);
  await until(`game.mode === 'hide' && ${H} && ['count', 'dark', 'seek'].includes(${H}.phase)`, 30000);
  const begin = await state(`({ table: !!document.querySelector('.gtable'), hud: game.hud.root.dataset.mode, x: getComputedStyle(game.hud.xBtn).display, bar: getComputedStyle(game.hud.bar).visibility, moment: game.director.why('moment'), visitor: game.director.why('visitor'), counter: ${H}.counter.data.id })`);
  await until(`${H}.phase === 'dark'`, 20000);
  const dark = await state(`({ on: ${H}.state().dark, op: getComputedStyle(document.querySelector('.hidedark')).opacity })`);
  await until(`${H}.phase === 'seek'`, 30000);
  const s1 = await state(`${H}.state()`), rec0 = await lvRec();
  check('games lab · hide and seek: the table\'s picture closes the table and starts it in the park (only the ✕ shows; no moments meanwhile); the one he played with counts; the screen goes dark while they hide; then everybody but the counter hides (2 here), 8 or more spots (props among them), a bit of each showing, none under the ✕; his rung from the shared level rule (rung 2: the first round a rung easier, 0.18 showing); each hider\'s peek tried behind the dark',
    !begin.table && begin.hud === 'hide' && begin.x !== 'none' && begin.bar === 'hidden' && begin.moment === 'mode' && begin.visitor === 'mode' && begin.counter === 1 && dark.on
      && s1.hiders.length === 2 && s1.spots.length >= 8 && s1.props >= 3 && s1.hiders.every((h) => h.ok && h.f >= 0.04 && h.f <= 0.6 && !h.covered && h.peek) && s1.rung === 2 && s1.rungNow === 1 && s1.show === 0.18 && !errs.length,
    JSON.stringify({ begin, dark, s1, page: errs }));

  // 2. a wrong spot (far from the first hider on the screen): it wiggles, something flies out, nobody is found; the hider
  // nearest to that spot giggles and lifts its tail (a "warmer")
  const wrongAt = await tapAt(`(() => { const P = ${H}, h = P.hiders[0], hp = ${hiderPx(0)}; let best = null, bd = 0;
    for (const s of P.spots) { if (P.hiders.some((q) => q.spot === s)) continue; const p = ${toPx('s.pos.clone().setY(s.h * 0.5)')}; const d = Math.hypot(p.x - hp.x, p.y - hp.y); if (d > bd) { bd = d; best = p; window.__spot = s; } } return best; })()`);
  const near = await state(`(() => { const s = window.__spot, hs = ${H}.hiders; return hs.reduce((m, h) => (Math.hypot(h.a.pos.x - s.pos.x, h.a.pos.z - s.pos.z) < Math.hypot(m.a.pos.x - s.pos.x, m.a.pos.z - s.pos.z) ? h : m)).a.data.id; })()`);
  await wait(0.6);
  const s2 = await state(`({ s: ${H}.state(), lift: ${H}.hiders.map((h) => ({ id: h.a.data.id, lift: +(h.lift ?? 0).toFixed(2) })) })`);
  check('games lab · hide and seek: a tap on a wrong spot answers (it wiggles, butterflies or a bird) and finds nobody; the hider nearest to it giggles and its tail goes up (a "warmer")',
    wrongAt && s2.s.wrong === 1 && s2.s.found === 0 && s2.s.phase === 'seek' && s2.s.warm?.id === near && s2.lift.find((x) => x.id === near).lift > 0, JSON.stringify({ wrongAt, near, s2 }));

  // 3. the hint ladder: nothing tapped, aimed at the hardest-hidden one (the least showing), timed from the last find at
  // 8, 15, 22, 30, 38 s plus 3 s a rung (this round rung 1: 11, 18, 25, 33, 41 s): it rustles, giggles with its tail up, peeks
  // and ducks back, peeks longer with a wave, and pops up by itself. The counter turns to it and sniffs, then walks to beside
  // its cover (never in front of a hider). The peek lifts its head over the cover: measured on the screen every frame of it
  // (its pixels round the head that are in sight), everything in the park included (the counter too).
  const aim = s1.hiders.reduce((m, h) => (h.f < m.f ? h : m)).id;
  const cd = `(() => { const c = ${H}.counter, h = ${H}.hiders.find((q) => q.a.data.id === ${aim}); return +Math.hypot(c.pos.x - h.spot.pos.x, c.pos.z - h.spot.pos.z).toFixed(2); })()`;
  const d0 = await state(cd);
  const M = `(await import('/src/scenes/games/hide.js'))`;
  await state(`(async () => { const M = ${M}, P = ${H}, f = P.update.bind(P); window.__pk = [];
    P.update = (dt) => { f(dt); const h = P.hiders.find((q) => q.a.data.id === ${aim}); if (h && !h.found && /^peek/.test(h.a.emoteName) && h.a.emote) { const a = M.headShows(game, h.a);
      window.__pk.push({ e: h.a.emoteName, u: +(h.a.emoteT / h.a.emote.dur).toFixed(2), k: a.k, shows: a.shows, covered: P.state().hiders.find((q) => q.id === ${aim}).covered }); } }; return 1; })()`);
  const lying = await state(`(async () => ${M}.headShows(game, ${H}.hiders.find((q) => q.a.data.id === ${aim}).a))()`);
  await until(`${H}.ladder.length >= 2`, 30000);
  await wait(3);
  const d1 = await state(cd);
  await until(`${H}.ladder.length >= 4`, 30000);
  await wait(5); // (the long peek over, the counter beside its cover: the hider shows as much as before)
  const d2 = await state(cd);
  const vis = await state(`(async () => { const h = ${H}.hiders.find((q) => q.a.data.id === ${aim}), r = ${M}.measure(game, h.a.model.group); return { now: +(r.vis / Math.max(1, r.total)).toFixed(3), f: h.place.f, step: ${H}.step, to: !!${H}.sniffTo, at: ${H}.sniffTo ? +Math.hypot(${H}.counter.pos.x - ${H}.sniffTo.x, ${H}.counter.pos.z - ${H}.sniffTo.z).toFixed(2) : null }; })()`);
  await until(`${H}.ladder.length >= 5`, 30000);
  const lad = await state(`${H}.state()`), pk = await state('window.__pk');
  const want = [11, 18, 25, 33, 41], steps = lad.ladder.slice(0, 5);
  check('games lab · hide and seek: stuck, the hint ladder comes in order and on time (rung 1: 11, 18, 25, 33, 41 s from the last find), all aimed at the hardest-hidden one: a rustle, a giggle with its tail up, a peek, a longer peek with a wave, then it pops up by itself (a helped find, two hints); the counter turns to it and sniffs, then walks to beside its cover without hiding it',
    JSON.stringify(steps.map((x) => x.k)) === JSON.stringify(['rustle', 'giggle', 'peek', 'peekwave', 'pop']) && steps.every((x, i) => Math.abs(x.t - want[i]) < 0.35 && x.id === aim)
      && lad.helped && lad.found === 1 && lad.hiders.find((h) => h.id === aim).found && lad.sig.hints === 2 && lad.sig.pops === 1 && Math.abs(d1 - d0) < 0.3 && (!vis.to || vis.at < 0.6 || d2 < d0 - 0.4) && vis.step === 4 && vis.now >= 0.6 * vis.f && !errs.length,
    JSON.stringify({ aim, steps, d0, d1, d2, vis, sig: lad.sig, page: errs }));
  const pkOut = pk.filter((x) => x.e === 'peekout'), pkWave = pk.filter((x) => x.e === 'peekwave'), top = (L) => Math.max(0, ...L.map((x) => x.k));
  check('games lab · hide and seek: the peek really shows: during it the hider\'s head comes into sight of the camera (its pixels round the head not behind anything: at least 35 %, more than lying unless a long neck already showed it), the long peek too, and the risen hider is never under the ✕ or the full-screen button',
    pkOut.length > 5 && pkWave.length > 5 && pkOut.some((x) => x.shows) && (top(pkOut) > lying.k || lying.k >= 0.9) && pkWave.some((x) => x.shows) && !pk.some((x) => x.covered), JSON.stringify({ lying, out: { n: pkOut.length, top: top(pkOut) }, wave: { n: pkWave.length, top: top(pkWave) } }));

  // 4. the other one, tapped where it is: all found, everyone cheers, the next one counts. The level does not move between rounds.
  await wait(0.6);
  await findAll();
  await until(`${H}.round === 2 && ${H}.phase === 'seek'`, 40000);
  const s4 = await state(`${H}.state()`), rec1 = await lvRec();
  check('games lab · hide and seek: a tap on a hider finds it; all found, everyone cheers and the next one counts, everybody hiding again at his rung (0.14 showing); his level has not moved (once a game, at its end)',
    s4.round === 2 && s4.hiders.length === 2 && s4.counter !== 1 && s4.rungNow === 2 && s4.show === 0.14 && s4.hiders.every((h) => !h.covered) && rec1.n === rec0.n && rec1.lv === rec0.lv && !errs.length,
    JSON.stringify({ s4, rec0, rec1, page: errs }));

  // 5. rounds 2 and 3 found: a party, the game ends by itself; his level moves once (it needed the pop: not up)
  await wait(1);
  await findAll();
  await until(`${H}.round === 3 && ${H}.phase === 'seek'`, 40000);
  const rec2 = await lvRec();
  await wait(1);
  await findAll();
  await until(`game.mode === 'play' && !game.parkGame`, 40000);
  const end3 = await state(clean), rec3 = await lvRec(), sig3 = await state('game.table.lastSig');
  check('games lab · hide and seek: after three rounds the game ends by itself with a party and leaves nothing behind; his level moved once, at the end (one game in the record), and not up (a hider popped up)',
    end3.mode === 'play' && !end3.frozen.length && !end3.props.length && !end3.dark && !end3.peekTop && rec2.n === rec0.n && rec3.n === rec0.n + 1 && rec3.lv <= rec0.lv + 1e-9
      && sig3?.game === 'hide' && sig3.done && sig3.rounds === 3 && sig3.pops === 1 && sig3.hints === 2 && sig3.right === 5 && sig3.err >= 1 && sig3.y <= 0 && (await state('game.save.games.hide.rounds')) === 3 && !errs.length,
    JSON.stringify({ end3, rec0, rec2, rec3, sig3, page: errs }));

  // 6. a clean, fast game (every hider tapped a second after the light, nothing wrong): his level goes up
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 6 && ${inside}`, 30000);
  await state(setRung(1));
  await startHide();
  for (let r = 1; r <= 3; r++) {
    await until(`${H}?.round === ${r} && ${H}.phase === 'seek'`, 40000);
    await wait(1);
    await findAll();
  }
  await until(`game.mode === 'play' && !game.parkGame`, 40000);
  const up = await state('game.table.lastSig'), recUp = await lvRec();
  check('games lab · hide and seek: a clean, fast game moves his level up (once)', up?.done && up.err === 0 && up.hints === 0 && up.pops === 0 && !up.random && up.y > 0.3 && recUp.lv > 1.3 && recUp.n === 6 && !errs.length, JSON.stringify({ up, recUp, page: errs }));

  // 6b. a keen child who taps while they count, then finds every hider cleanly and presses the ✕ during the last party:
  // a finished game (not "left tired"), not random, his level up and no cap (review 3: it was rated "too long")
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 6 && ${inside}`, 30000);
  await state(setRung(1));
  await state(`(game.mode === 'table' || game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
  await until(`game.mode === 'table' && game.table.state.phase === 'menu'`, 20000);
  await state(`(game.table.palmUntil = 0, game.table.start('hide'), 1)`);
  await until(`game.mode === 'hide' && ['count', 'dark'].includes(${H}?.phase)`, 30000);
  for (let k = 0; k < 5; k++) { await tapAt(`({ x: innerWidth * 0.5, y: innerHeight * 0.6 })`); await wait(0.3); }
  for (let r = 1; r <= 3; r++) {
    await until(`${H}?.round === ${r} && ${H}.phase === 'seek'`, 40000);
    await wait(1);
    await findAll();
  }
  await until(`${H}?.phase === 'cheer'`, 20000);
  await wait(1.2);
  await tap('#hud .xbtn');
  await until(`game.mode === 'play' && !game.parkGame`, 15000);
  const kx = await state('game.table.lastSig'), recKx = await lvRec();
  check('games lab · hide and seek: taps while they count are a keen child, not random; the ✕ during the last party ends a finished game: his level goes up and no "too long" cap',
    kx?.done && kx.left === 'finished' && !kx.random && !kx.why.includes('early') && kx.y > 0.3 && recKx.lv > 1 && recKx.cap == null && !errs.length, JSON.stringify({ kx, recKx, page: errs }));

  // 7. taps on every spot at once, every round (a toddler mashing them all): the game finishes, but his level never goes up
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 6 && ${inside}`, 30000);
  await state(setRung(1));
  await startHide();
  for (let r = 1; r <= 3; r++) {
    await until(`${H}?.round === ${r} && ${H}.phase === 'seek'`, 40000);
    await state(`(() => { const P = ${H}, c = game.canvas, rr = c.getBoundingClientRect(); for (const s of [...P.spots]) { const v = s.pos.clone().setY(s.h * 0.5).project(game.camera), o = { bubbles: true, pointerId: 9, isPrimary: true, clientX: rr.left + (v.x + 1) / 2 * rr.width, clientY: rr.top + (1 - v.y) / 2 * rr.height };
      c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); } return 1; })()`);
    await wait(0.6);
    await findAll(); // (one a tap could not reach: a hider whose spot's picture another covered)
  }
  await until(`game.mode === 'play' && !game.parkGame`, 40000);
  const mash = await state('game.table.lastSig'), recM = await lvRec();
  check('games lab · hide and seek: taps on every spot, every round: the game ends, but his level does not go up (found by tapping everything, or tapped at random)',
    mash?.done && mash.err >= 6 && (mash.random || mash.elim) && mash.y <= 0 && recM.lv <= 1 + 1e-9 && !errs.length, JSON.stringify({ mash, recM, page: errs }));

  // 8. the red cross in the middle of a round: the hiders come out and wave, then everything is as before
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 6 && ${inside}`, 30000);
  await startHide();
  await tap('#hud .xbtn');
  const out = await state(`${H}?.phase`);
  await until(`game.mode === 'play' && !game.parkGame`, 15000);
  const after = await state(clean);
  await state('window.__t0 = game.time');
  await until(`game.time - __t0 > 10 && ${inside}`, 30000);
  const back = await state(`({ inside: ${inside}, sig: game.table.lastSig })`);
  check('games lab · hide and seek: the red cross ends it kindly (the hiders come out first); after it nothing is left: no frozen, lying or hidden dinosaur, no prop, no dark screen, the camera free, moments may come again; they walk back inside the fence; left early, it says nothing about his level',
    out === 'out' && after.mode === 'play' && after.hud === 'play' && !after.park && !after.frozen.length && !after.lying.length && !after.hidden.length && !after.props.length && !after.dark && !after.cam && after.moment !== 'mode' && back.inside
      && back.sig.left === 'x' && back.sig.y === 0 && !errs.length,
    JSON.stringify({ out, after, back, page: errs }));

  // 9. night falls in the middle, and a minute without a tap while stuck: both end it and leave nothing behind; the second, after a peek, is a level easier
  await startHide();
  await state('game.setNight(true)');
  await until(`game.mode === 'play' && !game.parkGame`, 10000);
  const night = await state(clean);
  await state('game.setNight(false)');
  await until(`!game.night`, 10000);
  await state(setRung(2));
  await startHide();
  await state(`(() => { const P = ${H}; P._wrong(P.spots.find((s) => !P.hiders.some((h) => h.spot === s))); P._wrong(P.spots.find((s) => !P.hiders.some((h) => h.spot === s))); P.step = 2; P.findT = 999; return 1; })()`); // (two wrong spots, then the ladder's peek)
  await until(`${H}.ladder.some((x) => x.k === 'peek')`, 10000);
  await state(`(${H}.idle = ${H}.idle + 149, 1)`); // (2½ minutes without a tap: the last second on the game's clock)
  await until(`${H}?.phase === 'out' || !game.parkGame`, 10000);
  await until(`game.mode === 'play' && !game.parkGame`, 15000);
  const idle = await state(clean), recI = await lvRec(), sigI = await state('game.table.lastSig');
  const ok = (c) => c.mode === 'play' && !c.park && !c.frozen.length && !c.lying.length && !c.hidden.length && !c.props.length && !c.dark;
  check('games lab · hide and seek: night ends it at once, 2½ minutes without a tap end it kindly (stuck just before: the next game is easier); both leave nothing behind',
    ok(night) && ok(idle) && sigI.left === 'sweep' && sigI.struggle && sigI.y < 0 && recI.lv < 2 && !errs.length, JSON.stringify({ night, idle, sigI, recI, page: errs }));
  await ctx.close();

  // 10. a phone: every hider, risen to its peek, stays clear of the ✕ and the full-screen button (and its head shows where the game said it would)
  const pg = await labPage({ browser, base, w: 844, h: 390, game: 'hide' });
  await pg.until(`game.mode === 'hide' && ${H}?.phase === 'seek'`, 40000);
  // (measured every frame of the peek, inside the game's own update: a poll under fast=4 can land before the rise or after the duck)
  await pg.state(`(async () => { const M = ${M}, THREE = await import('/src/three.js'), P = ${H}, f = P.update.bind(P), r = game.canvas.getBoundingClientRect();
    const box = (e) => { const q = e.getBoundingClientRect(); return q.width ? [q.left, q.top, q.right, q.bottom] : null; }, X = box(game.hud.xBtn), F = getComputedStyle(game.hud.fullBtn).display !== 'none' ? box(game.hud.fullBtn) : null;
    const on = (a, q) => { if (!q) return false; const B = new THREE.Box3().setFromObject(a.model.group), m = 8, pts = [];
      for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).project(game.camera); pts.push([r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]); }
      const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
      return x1 > q[0] - m && x0 < q[2] + m && y1 > q[1] - m && y0 < q[3] + m; };
    window.__ph = { X, F, hiders: P.hiders.map((h) => ({ id: h.a.data.id, peek: h.peek, underX: false, underF: false, k: 0, n: 0 })) };
    P.update = (dt) => { f(dt); P.hiders.forEach((h, i) => { const o = window.__ph.hiders[i]; if (h.a.emoteName !== 'peekout' || !h.a.emote) return; o.n++;
      o.underX ||= on(h.a, X); o.underF ||= on(h.a, F); o.k = Math.max(o.k, M.headShows(game, h.a).k); }); };
    P.hiders.forEach((h) => { h.a.peekTop = h.peek.top; h.a.play('peekout', true); }); return 1; })()`);
  await pg.until(`${H}.hiders.every((h) => h.a.emoteName !== 'peekout')`, 20000);
  const ph = await pg.state('window.__ph');
  ph.hiders.forEach((h) => { h.head = h.k >= 0.35; });
  check('games lab · hide and seek: on a phone, every hider risen to its peek stays clear of the ✕ and the full-screen button, and its head shows where the game measured that it would',
    ph.hiders.length >= 2 && ph.hiders.every((h) => h.n > 5 && !h.underX && !h.underF && (!h.peek.shows || h.head)) && !pg.errs.length, JSON.stringify({ ...ph, page: pg.errs }));
  await pg.ctx.close();
}
