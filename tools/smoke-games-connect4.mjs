// Smoke steps for connect four at the games table (#177, the games lab). Run by the games section (tools/smoke-games.mjs).
// Its rules, the dinosaur's moves and feelings are in node (tools/sim/connect4-play.test.mjs, #184); here only the drawn
// counters and badge, their colours, the line through four, the breathing columns and the ghost (#201).
//   GAME=connect4 node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, tp, state, until, tap, errs } = await labPage({ browser, base });
  const L = 'game.table.state.lab';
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

  // #201 (review pt3 C1, C2): one strong colour a side, told apart at a glance, also by a red/green colour-blind child
  // (the drawn rings' pixels: Lab ΔE, normal and simulated deuteranopia and protanopia, Machado 2009); four in a row: a
  // white line through them (inside his four counters, where the light middle and his mark showed); his turn: the open
  // columns breathe and a finger down shows the ghost of his counter; its turn: no breathing. (He plays 0 1 2 3 on the
  // bottom row; the dinosaur up column 6: its thinking scripted, as even its floor blocks a row of three early, #189.)
  await state(`(game.table.showMenu(), game.save.games.connect4 = { ...(game.save.games.connect4 ?? {}), childFirst: true }, game.table.palmUntil = 0, game.table.start('connect4'), game.table.plugin.think = function* () { return 6; }, 1)`);
  const at = (c, r = 0) => state(`(() => { const L = game.table.g.lay, B = game.table.board.getBoundingClientRect(); return [B.left + L.x + (${c} + 0.5) * L.cell, B.top + L.y + (5 - ${r} + 0.5) * L.cell, L.cell]; })()`);
  const finger = (type, c) => at(c).then(([x, y]) => state(`document.querySelector('.c4col[data-c="${c}"]').dispatchEvent(new PointerEvent('${type}', { bubbles: true, pointerId: 7, clientX: ${x}, clientY: ${y} }))`));
  // (the breathing is set by the table's frame, plugin.tick: read it only after a frame of the game has run since the
  // turn changed. The first turn opens inside the test's own call to start(), and the nightly of 30 Dec 2026 read
  // "none" there on a busy runner that drew no frame between that call and the read)
  const frame = () => state('game.time').then((t) => until(`game.time > ${t}`, 5000));
  const breathe = (c) => frame().then(() => state(`getComputedStyle(document.querySelector('.c4col[data-c="${c}"]'), '::before').animationName`));
  const look = {};
  for (let k = 0; k < 4; k++) {
    await until(`game.table.state.turn === 0 && !game.table.state.busy`, 30000);
    if (k === 0) look.his = await breathe(4);
    // (the column he tapped in its turn: its wiggle over, it breathes again. The wiggle is a 0.45 s CSS animation that ends
    // on its animationend, on the page's animation clock, which on CI's software WebGL moves only about once a second: the
    // full CI runs of 30 Dec 2026 still saw it wiggling after the dinosaur's whole turn. Finish it by hand, then let the
    // page's frames run its end: what is checked is what follows the wiggle, not how long CI takes to draw one)
    if (k === 1) {
      await state(`document.querySelector('.c4col[data-c="5"]').getAnimations().forEach((a) => a.animationName === 'c4nope' && a.finish())`);
      await tp.waitForFunction(() => !document.querySelector('.c4col[data-c="5"]').classList.contains('wiggle'), null, { timeout: 5000, polling: 50 }).catch(() => {});
      look.after = await frame().then(() => state(`(() => { const c = document.querySelector('.c4col[data-c="5"]'); return { wiggle: c.classList.contains('wiggle'), anim: getComputedStyle(c, '::before').animationName }; })()`));
    }
    if (k === 3) {
      const shot = async () => { const [x0, y0] = await at(0, 2), [x1, y1, cell] = await at(6, 0); return tp.screenshot({ clip: { x: x0 - cell, y: y0 - cell, width: x1 - x0 + 2 * cell, height: y1 - y0 + 2 * cell } }).then((b) => ({ b: b.toString('base64'), x0: x0 - cell, y0: y0 - cell })); };
      const cells = [await at(1), await at(6)];
      look.px = await shot().then((s) => tp.evaluate(PIX, { ...s, cells }));
    }
    await finger('pointerdown', k);
    if (k === 0) look.ghost = await state(`(() => { const g = document.querySelector('.c4c.ghost'), r = g?.getBoundingClientRect(), c = document.querySelector('.c4col[data-c="0"]').getBoundingClientRect(); return g ? { o: +getComputedStyle(g).opacity, over: r.left >= c.left && r.right <= c.right } : null; })()`);
    await finger('pointerup', k);
    if (k === 0) {
      await until(`game.table.state.turn === 1`, 10000); look.its = await breathe(4);
      await finger('pointerdown', 5); await finger('pointerup', 5); // (a tap in its turn: the column wiggles, lit; review of #201: it stayed lit, the breathing gone for good)
      look.nope = await state(`document.querySelector('.c4col[data-c="5"]').classList.contains('wiggle')`);
    }
  }
  await until(`game.table.state.phase === 'end'`, 20000); await state('game.time').then((t) => until(`game.time > ${t} + 1`, 10000));
  const pts = await Promise.all([0, 1, 2, 3].map((k) => at(k + 0.15))); // (a little right of each middle: the light middle and his mark)
  // (the line draws itself in, a 0.35 s CSS animation: CI's slow frames had drawn a quarter of it at the screenshot, the
  // full run of 30 Dec 2026, 21:08. Finished by hand, as the wiggle above: what is checked is the line, not CI's clock)
  await state(`document.querySelector('.c4line')?.getAnimations().forEach((a) => a.finish())`);
  look.line = await tp.screenshot().then((b) => tp.evaluate(PTS, { b: b.toString('base64'), pts }));
  const d = look.px?.d ?? {};
  check('games lab · connect four: his counters yellow and its red, told apart at a glance also with red/green colour blindness (the drawn rings: ΔE ≥ 40 normal, deuteranopia and protanopia); four in a row has a white line through it; on his turn the open columns breathe (also one he tapped in its turn, once its wiggle is over) and his finger shows a ghost counter over its column, on its turn they do not breathe',
    d.normal >= 40 && d.deut >= 40 && d.prot >= 40 && look.line?.every((p) => Math.min(...p) > 225) && look.his === 'c4breathe' && look.its === 'none' && look.nope === true && look.after?.wiggle === false && look.after?.anim === 'c4breathe' && look.ghost?.o > 0.3 && look.ghost.over && !errs.length, JSON.stringify({ ...look, page: errs }));
  await ctx.close();
}

// (in the page) the ring's colour of the counters in two cells, from a screenshot, and their Lab distance as seen
// normally and with simulated deuteranopia and protanopia (Machado et al. 2009, full strength)
const PIX = async ({ b, x0, y0, cells }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const s = img.width / (cells[1][0] - x0 + cells[1][2]); // (device pixels a page pixel)
  const ring = ([x, y, cell]) => { const px = [0.6, 1.2, 1.9, 2.5].map((a) => g.getImageData(Math.round((x - x0 + Math.cos(a) * 0.35 * cell) * s), Math.round((y - y0 - Math.sin(a) * 0.35 * cell) * s), 1, 1).data); return [0, 1, 2].map((k) => px.map((p) => p[k]).sort((p, q) => p - q)[1]); };
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const M = { normal: null, deut: [[0.367, 0.861, -0.228], [0.280, 0.673, 0.047], [-0.012, 0.043, 0.969]], prot: [[0.152, 1.053, -0.205], [0.115, 0.786, 0.099], [-0.004, -0.048, 1.052]] };
  const lab = (rgb, m) => { let [r, gg, bb] = rgb.map(lin); if (m) [r, gg, bb] = m.map((q) => Math.max(0, q[0] * r + q[1] * gg + q[2] * bb));
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), X = f((0.4124 * r + 0.3576 * gg + 0.1805 * bb) / 0.95047), Y = f(0.2126 * r + 0.7152 * gg + 0.0722 * bb), Z = f((0.0193 * r + 0.1192 * gg + 0.9505 * bb) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
  const [a, c] = cells.map(ring), d = {};
  for (const [k, m] of Object.entries(M)) { const p = lab(a, m), q = lab(c, m); d[k] = Math.round(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); }
  return { his: a, its: c, d };
};
// (in the page) the colours at page points, from a screenshot of the page
const PTS = async ({ b, pts }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const s = img.width / innerWidth;
  return pts.map(([x, y]) => [...g.getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data.slice(0, 3)]);
};
