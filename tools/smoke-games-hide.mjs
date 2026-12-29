// Smoke steps for hide and seek (#176, the games lab): played in the park, not on the table. Run by the games section
// (tools/smoke-games.mjs):   GAME=hide node tools/smoke-games.mjs
// Only what needs a real page (#184): its rules (everybody hides, the voice in the dark, the spots and how much shows,
// a wrong spot, the helper, the hint ladder, the rounds, the level, the ✕, night, a long wait, nobody stuck) are checked
// in node on many seeds: tools/sim/hide.test.mjs. Here: one game started from the table's picture with the strip drawn at
// the top (its faces' pictures, clear of the buttons), a real mouse click on the canvas finding a hider, a peek that
// really shows its head on the GPU (on a phone too, clear of the ✕ and the full-screen button), and the ✕ leaving a
// clean page.

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const M = `(await import('/src/scenes/games/hide.js'))`, H = 'game.parkGame';
  for (const [w, h] of [[1000, 640], [844, 390]]) {
    const phone = h < 500, where = phone ? 'on a phone' : 'on a big screen';
    const { ctx, tp, state, until, tap, errs } = await labPage({ browser, base, w, h, game: 'hide' });
    await until(`game.mode === 'hide' && ${H}?.phase === 'seek'`, 40000);
    await state(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`); // (the strip drawn)

    // 1. the strip at the top: three dots, a face for every hider with its picture drawn, clear of the ✕ and full screen
    const strip = await state(`(() => { const s = document.querySelector('.hidehud'), box = (e) => { const q = e.getBoundingClientRect(); return q.width ? [q.left, q.top, q.right, q.bottom] : null; };
      const over = (a, b) => a && b && a[2] > b[0] && a[0] < b[2] && a[3] > b[1] && a[1] < b[3];
      const faces = [...document.querySelectorAll('.hidehud .hface')].map((f) => { const c = f.querySelector('canvas'); let ink = 0;
        if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) ink++; } return { id: +f.dataset.id, ink, grey: !f.classList.contains('found') && getComputedStyle(c ?? f).filter.includes('grayscale') }; });
      const S = box(s), X = box(game.hud.xBtn), F = getComputedStyle(game.hud.fullBtn).display !== 'none' ? box(game.hud.fullBtn) : null;
      return { shown: !!S && getComputedStyle(s).visibility !== 'hidden', top: S && S[1], dots: document.querySelectorAll('.hidehud .hdots i').length, faces, hiders: ${H}.hiders.length, overX: over(S, X), overF: over(S, F), touch: getComputedStyle(s).pointerEvents }; })()`);
    check(`games lab · hide and seek ${where}: from the table's picture it plays in the park; at the top a strip of three dots and a face for every hider, each with its picture drawn and grey until found, clear of the ✕ and the full-screen button, not in the way of a finger`,
      strip.shown && strip.top < h * 0.25 && strip.dots === 3 && strip.faces.length === strip.hiders && strip.faces.every((f) => f.ink > 20 && f.grey) && !strip.overX && !strip.overF && strip.touch === 'none' && !errs.length,
      JSON.stringify({ strip, page: errs }));

    // 2. a real click on the canvas over a hider (the mouse, not a made-up event): found, its face lights up
    if (!phone) {
      const p = await state(`(() => { const P = ${H}, r = game.canvas.getBoundingClientRect(); for (const h of [...P.hiders].sort((a, b) => b.place.f - a.place.f)) { const c = h.a.centre(); for (const dy of [0, 0.15, -0.1, 0.3]) {
        const v = c.clone().setY(c.y + dy).project(game.camera), x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
        if (game._pickActor(game._ray(x, y), P.hiders.filter((q) => !q.found).map((q) => q.a)) === h.a) return { x, y, id: h.a.data.id }; } } return null; })()`);
      if (p) await tp.mouse.click(p.x, p.y);
      await state(`new Promise((r) => setTimeout(r, 150))`);
      const got = await state(`({ found: ${H}.found, face: !!document.querySelector('.hidehud .hface.found[data-id="${p?.id}"]') })`);
      check('games lab · hide and seek: a real click on the canvas over a hider finds it and its face in the strip lights up', !!p && got.found === 1 && got.face && !errs.length, JSON.stringify({ p, got, page: errs }));
    }

    // 3. the peek on the GPU: every hider risen to its peek shows its head where the game measured that it would, and
    // never reaches under the ✕ or the full-screen button (measured every frame of it, inside the game's own update)
    await state(`(async () => { const M = ${M}, THREE = await import('/src/three.js'), P = ${H}, f = P.update.bind(P), r = game.canvas.getBoundingClientRect();
      const box = (e) => { const q = e.getBoundingClientRect(); return q.width ? [q.left, q.top, q.right, q.bottom] : null; }, X = box(game.hud.xBtn), F = getComputedStyle(game.hud.fullBtn).display !== 'none' ? box(game.hud.fullBtn) : null;
      const on = (a, q) => { if (!q) return false; const B = new THREE.Box3().setFromObject(a.model.group), m = 8, pts = [];
        for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).project(game.camera); pts.push([r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]); }
        const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
        return x1 > q[0] - m && x0 < q[2] + m && y1 > q[1] - m && y0 < q[3] + m; };
      const open = P.hiders.filter((h) => !h.found);
      window.__ph = { hiders: open.map((h) => ({ id: h.a.data.id, peek: h.peek, underX: false, underF: false, k: 0, n: 0 })) };
      P.update = (dt) => { f(dt); open.forEach((h, i) => { const o = window.__ph.hiders[i]; if (h.a.emoteName !== 'peekout' || !h.a.emote) return; o.n++;
        o.underX ||= on(h.a, X); o.underF ||= on(h.a, F); o.k = Math.max(o.k, M.headShows(game, h.a).k); }); };
      open.forEach((h) => { h.a.peekTop = h.peek.top; h.a.play('peekout', true); }); return 1; })()`);
    await until(`${H}.hiders.every((h) => h.found || h.a.emoteName !== 'peekout' || !h.a.emote)`, 20000);
    const ph = await state('window.__ph');
    ph.hiders.forEach((x) => { x.head = x.k >= 0.35; });
    check(`games lab · hide and seek ${where}: risen to its peek, every hider shows its head on the screen where the game measured that it would (real pixels), and stays clear of the ✕ and the full-screen button`,
      ph.hiders.length >= 2 && ph.hiders.every((x) => x.n > 5 && !x.underX && !x.underF && (!x.peek.shows || x.head)) && !errs.length, JSON.stringify({ ...ph, page: errs }));

    // 4. the ✕: everything gone from the page
    if (!phone) {
      await state(`(${H}.update = Object.getPrototypeOf(${H}).update.bind(${H}), 1)`);
      await tap('#hud .xbtn');
      await until(`game.mode === 'play' && !game.parkGame`, 15000);
      const after = await state(`({ dark: !!document.querySelector('.hidedark'), strip: !!document.querySelector('.hidehud'), hud: game.hud.root.dataset.mode, bar: getComputedStyle(game.hud.bar).visibility, frozen: game.actors.filter((a) => a.frozen || a.poseHook).length })`);
      check('games lab · hide and seek: the ✕ ends it and leaves a clean page: no dark, no strip, the park\'s own buttons back, nobody held still',
        !after.dark && !after.strip && after.hud === 'play' && after.bar !== 'hidden' && !after.frozen && !errs.length, JSON.stringify({ after, page: errs }));
    }
    await ctx.close();
  }
}
