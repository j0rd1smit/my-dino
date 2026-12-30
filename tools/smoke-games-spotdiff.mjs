// Smoke steps for spot the difference at the games table (#171, the games lab) that need the page: the paintings drawn
// (pixels) and laid out on real screens. Its rules are node tests: tools/sim/spotdiff-table.test.mjs (and
// spotdiff-sleep.test.mjs). Run by the games section (tools/smoke-games.mjs).
//   GAME=spotdiff node tools/smoke-games.mjs     (only this game's steps follow the table's own)
// Play test 2: far more varied paintings and kinds of difference (spotdiff-pic.js), and the shared level rule (skill.js).

// draw paintings (both pictures) and compare their pixels: inside every hit circle they differ, outside nearly nowhere.
// Every rung once, then the top rungs again (#194: their shades and details, the subtlest kinds, and their smaller circles)
const PIXELS = (n, W, H) => `(async () => {
  const M = await import('/src/scenes/games/spotdiff-pic.js');
  const { SPECIES_IDS } = await import('/src/dino/species.js');
  const own = game.save.dinos.map((d) => ({ sp: d.sp, seed: d.seed, stage: 2, outfit: d.outfit ?? null, own: true }));
  const pool = [...own, ...SPECIES_IDS.filter((s) => !own.some((o) => o.sp === s)).map((sp) => ({ sp, seed: 1, stage: 2, outfit: null, own: false }))];
  let z = 777; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let k = 0; k < ${n}; k++) {
    const top = M.RUNGS.length - 1, rung = k <= top ? k : top - ((k - top - 1) % 4), sc = M.deal(rung, pool, [], rnd), W = ${W}, H = ${H};
    M.prepare(sc, game.icons);
    const px = [0, 1].map((s) => { const c = document.createElement('canvas'); M.draw(c, W, H, sc, s, 1); return c.getContext('2d').getImageData(0, 0, W, H).data; });
    const S = sc.diffs.map((d) => M.spot(d, sc, W, H)), inC = S.map(() => 0);
    let outside = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, a = px[0], b = px[1];
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 40) continue;
      let j = S.findIndex((s) => Math.hypot(s.x - x - 0.5, s.y - y - 0.5) <= s.r);
      if (j < 0) outside++; else inC[j]++;
    }
    out.push({ rung, place: sc.place, outside, outShare: +(outside / (W * H)).toFixed(4), seen: sc.diffs.map((d, j) => ({ kind: d.kind, d: d.d, k: sc.items[d.i].k, px: inC[j], share: +(inC[j] / (Math.PI * S[j].r * S[j].r)).toFixed(3) })) });
  }
  return out;
})()`;

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, errs } = await labPage({ browser, base, game: 'spotdiff', w: 1180, h: 820 });
  const L = 'game.table.state.lab';
  await until(`${L} && ${L}.W > 0`, 20000);
  const s0 = await state(L);
  const pics = await state(`[...document.querySelectorAll('.sdpic')].map((e) => { const r = e.getBoundingClientRect(), b = document.querySelector('.gboard').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 }; })`);
  const row = await state(`({ rings: document.querySelectorAll('.gprog > i').length, below: document.querySelector('.gboard').getBoundingClientRect().top >= document.querySelector('.gprog').getBoundingClientRect().bottom - 1 })`);
  check('games lab · spot the difference: the two paintings sit inside the board as the page lays it out, each as wide as the game made it, under the table\'s row of rings (the rules: tools/sim/spotdiff-table.test.mjs)',
    pics.length === 2 && pics.every((p) => p.inside && p.w === s0.W) && row.rings === s0.n && row.below && !errs.length, JSON.stringify({ W: s0.W, pics, row, page: errs }));
  const pix = await state(PIXELS(25, 420, 320));
  const badPix = pix.filter((p) => p.outShare > 0.003 || p.seen.some((s) => s.px < 60 || s.share < (s.d <= 1 ? 0.025 : 0.01)));
  const newKinds = ['shade', 'detail'].map((k) => pix.flatMap((p) => p.seen).filter((s) => s.kind === k).length);
  check(`games lab · spot the difference: drawn, the two pictures differ inside every hit circle (a clear change: at least 2.5 % of the circle for the easy ones, 1 % for the hard ones) and nowhere else (under 0.3 % of the picture, edges), on every rung, the top rungs' shades and details too (${newKinds.join(' and ')}, #194)`,
    badPix.length === 0 && pix.length === 25 && newKinds.every((x) => x >= 3), JSON.stringify(badPix.length ? badPix : pix.map((p) => [p.rung, p.outShare, ...p.seen.map((s) => s.kind[0] + s.share)])));
  await ctx.close();

  // a phone (landscape) at the top rung: the pictures side by side on the real board (the ✕ and the full-screen button
  // take their room: node's board has none), every difference still at least 64 px to hit
  const ph = await labPage({ browser, base, w: 844, h: 390 });
  const top = await ph.state(`(async () => { const S = (await import('/src/scenes/games/spotdiff.js')).default.skill, M = await import('/src/scenes/games/spotdiff-pic.js');
    game.save.games = game.save.games || {}; game.save.games.lv = { spotdiff: { lv: S.top, sd: 0.6, last: S.top, ys: [], n: 9, v: S.v } }; game.table.palmUntil = 0; game.table.start('spotdiff');
    return { rung: S.top, n: M.RUNGS[S.top].n }; })()`);
  await ph.until(`${L} && ${L}.W > 0`, 20000);
  const p3 = await ph.state(L);
  const phPics = await ph.state(`[...document.querySelectorAll('.sdpic')].map((e) => { const r = e.getBoundingClientRect(), b = document.querySelector('.gboard').getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 }; })`);
  check('games lab · spot the difference: on a phone the pictures are side by side inside the real board, the top rung\'s differences each still at least 64 px to hit',
    p3.side === true && p3.rung === top.rung && p3.n === top.n && p3.diffs.every((d) => d.r >= 32) && phPics.length === 2 && phPics.every((q) => q.inside) && Math.abs(phPics[0].t - phPics[1].t) <= 1 && phPics[0].l !== phPics[1].l && !ph.errs.length,
    JSON.stringify({ p3: { side: p3.side, W: p3.W, H: p3.H, r: p3.diffs.map((d) => Math.round(d.r)) }, phPics, page: ph.errs }));

  // the first time shows how (#196): after 5 s of looking without a find, the coach's hand is drawn on a difference (in
  // the middle of its place, in the picture with the thing), on the real board of a phone (the rules: node)
  await ph.state(`(game.table.showMenu(), game.save.learn && delete game.save.learn.spot, game.coach.ready(), game.save.games.lv = { spotdiff: { lv: 0, sd: 0.5, v: 2 } }, game.table.palmUntil = 0, game.table.start('spotdiff'), 1)`);
  await ph.until(`${L} && ${L}.W > 0 && !game.table.busy`, 20000);
  await ph.until(`game.coach.cur?.skill === 'spot'`, 20000);
  const hand = await ph.state(`(() => { const c = game.coach.log.at(-1), h = game.hud.hand.getBoundingClientRect();
    const on = [...document.querySelectorAll('.sdhint')].map((e) => { const r = e.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - c.x, r.top + r.height / 2 - c.y); });
    const top = document.elementFromPoint(c.x, c.y);
    return { look: game.table.state.lab.look, at: [Math.round(c.x), Math.round(c.y)], near: Math.round(Math.min(...on)), shown: game.hud.hand.classList.contains('show') && h.width > 20, inPic: !!top?.closest('.sdpic') }; })()`);
  check('games lab · spot the difference: the first time, after 5 s of looking without a find, the coach\'s hand is drawn on the middle of a difference on a phone\'s real board (the rules: tools/sim/spotdiff-table.test.mjs)',
    hand.shown && hand.near <= 2 && hand.inPic && hand.look >= 4.9 && !ph.errs.length, JSON.stringify({ hand, page: ph.errs }));
  await ph.ctx.close();
}
