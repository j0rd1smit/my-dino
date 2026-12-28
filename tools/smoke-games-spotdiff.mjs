// Smoke steps for spot the difference at the games table (#171, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=spotdiff node tools/smoke-games.mjs     (only this game's steps follow the table's own)
// Play test 2: far more varied paintings and kinds of difference (spotdiff-pic.js), and the shared level rule (skill.js).

// In the page: deal paintings with the painting module (no game needed) and check them: the hit circles at several
// picture sizes, the rung's rules, how much of a picture the circles cover, and (drawn) that the two pictures differ
// inside every hit circle and nowhere else.
const PURE = `(async () => {
  const M = await import('/src/scenes/games/spotdiff-pic.js'), SD = await import('/src/scenes/games/spotdiff.js');
  const { SPECIES_IDS } = await import('/src/dino/species.js');
  const own = game.save.dinos.map((d) => ({ sp: d.sp, seed: d.seed, stage: 2, outfit: d.outfit ?? null, own: true }));
  const pool = [...own, ...SPECIES_IDS.filter((s) => !own.some((o) => o.sp === s)).map((sp) => ({ sp, seed: 1, stage: 2, outfit: null, own: false }))];
  let z = 12345; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  const sizes = [[283, 335], [729, 352], [214, 278], [325, 423], [400, 400], [632, 351]];
  const bad = [], cover = [], kinds = new Set(), things = new Set();
  for (let rung = 0; rung < M.RUNGS.length; rung++) {
    const R = M.RUNGS[rung]; let cv = 0;
    for (let k = 0; k < 40; k++) {
      const sc = M.deal(rung, pool, [], rnd);
      sc.diffs.forEach((d) => kinds.add(d.kind)); sc.things.forEach((t) => things.add(t));
      if (sc.diffs.length !== R.n) bad.push({ rung, n: sc.diffs.length });
      if (sc.diffs.some((d) => d.d > R.maxD) || sc.diffs.filter((d) => d.small).length > R.small || sc.diffs.filter((d) => d.small).length < R.minSmall) bad.push({ rung, rule: sc.diffs.map((d) => d.kind + d.d + (d.small ? 's' : '')) });
      if (new Set(sc.diffs.map((d) => d.i)).size !== sc.diffs.length) bad.push({ rung, twice: true });
      // spread: the differences are not all in one half of the picture
      const xs = sc.diffs.map((d) => M.spot(d, sc, 400, 400).x);
      if (Math.max(...xs) - Math.min(...xs) < 120) bad.push({ rung, spread: xs.map(Math.round) });
      for (const [W, H] of sizes) {
        const S = sc.diffs.map((d) => M.spot(d, sc, W, H));
        for (let i = 0; i < S.length; i++) {
          if (S[i].r < 32) bad.push({ rung, W, H, small: S[i].r });
          for (let j = 0; j < i; j++) { const dd = Math.hypot(S[i].x - S[j].x, S[i].y - S[j].y); if (dd < S[i].r + S[j].r || dd < S[j].ring + S[i].r) bad.push({ rung, W, H, overlap: [sc.diffs[i].kind, sc.diffs[j].kind, Math.round(dd), Math.round(S[i].r + S[j].r)] }); }
        }
        if (W === 400) { // the share of a picture the circles cover (a 4 px grid)
          let hit = 0, all = 0;
          for (let y = 2; y < H; y += 4) for (let x = 2; x < W; x += 4) { all++; if (S.some((s) => Math.hypot(s.x - x, s.y - y) <= s.r)) hit++; }
          cv += hit / all;
        }
      }
    }
    cover.push(+(cv / 40).toFixed(3));
  }
  const chance = M.RUNGS.map((_, r) => SD.default.skill.chance(r));
  return { bad: bad.slice(0, 8), nbad: bad.length, cover, chance, kinds: [...kinds].sort(), things: things.size };
})()`;

// draw paintings (both pictures) and compare their pixels: inside every hit circle they differ, outside nearly nowhere
const PIXELS = (n, W, H) => `(async () => {
  const M = await import('/src/scenes/games/spotdiff-pic.js');
  const { SPECIES_IDS } = await import('/src/dino/species.js');
  const own = game.save.dinos.map((d) => ({ sp: d.sp, seed: d.seed, stage: 2, outfit: d.outfit ?? null, own: true }));
  const pool = [...own, ...SPECIES_IDS.filter((s) => !own.some((o) => o.sp === s)).map((sp) => ({ sp, seed: 1, stage: 2, outfit: null, own: false }))];
  let z = 777; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let k = 0; k < ${n}; k++) {
    const rung = k % M.RUNGS.length, sc = M.deal(rung, pool, [], rnd), W = ${W}, H = ${H};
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
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'spotdiff', w: 1180, h: 820 });
  const L = 'game.table.state.lab';
  // a finger on picture p at (x, y), in the picture's own px
  const at = (p, x, y) => state(`(() => { const e = document.querySelector('.sdpic[data-p="${p}"]'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + ${x}, clientY: r.top + ${y} };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); return true; })()`);
  await until(`${L} && ${L}.W > 0`, 20000);
  const s0 = await state(L);
  const pics = await state(`[...document.querySelectorAll('.sdpic')].map((e) => { const r = e.getBoundingClientRect(), b = document.querySelector('.gboard').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 }; })`);
  const row = await state(`({ rings: document.querySelectorAll('.gprog > i').length, on: document.querySelectorAll('.gprog > i.on').length, own: document.querySelectorAll('.sdstar').length, rung: game.table.state.rung })`);
  check('games lab · spot the difference: in the menu; two paintings on the board; a first game is on the bottom rung: 3 big, easy differences, each with a hit circle at least 64 px across; the table\'s one row of rings shows how many (no row of its own)',
    (await state(`game.table.state.all.includes('spotdiff')`)) && s0.rung === 0 && row.rung === 0 && s0.n === 3 && s0.diffs.every((d) => !d.small && d.d === 0 && d.r >= 32) && pics.length === 2 && pics.every((p) => p.inside && p.w === s0.W)
      && row.rings === 3 && row.on === 0 && row.own === 0 && !errs.length,
    JSON.stringify({ s0: { ...s0, diffs: s0.diffs.map((d) => `${d.kind}:${d.k}`) }, pics, row, page: errs }));

  // the paintings themselves (the module, no game): many seeds on every rung, at phone, tablet and desktop picture sizes
  const pure = await state(PURE);
  check('games lab · spot the difference: dealt on every rung at six picture sizes, no two hit circles overlap (nor a found ring another\'s circle), each is at least 64 px across, the rung\'s rules hold (how many, how hard, how many small), and the differences are spread out',
    pure.nbad === 0, JSON.stringify(pure.bad));
  check('games lab · spot the difference: the paintings use many kinds of thing and of difference (missing, colour, another thing, a hat, facing the other way, big and small, a number, moved)',
    pure.things >= 25 && ['gone', 'colour', 'swap', 'hat', 'flip', 'size', 'count', 'moved'].every((k) => pure.kinds.includes(k)), JSON.stringify({ things: pure.things, kinds: pure.kinds }));
  check('games lab · spot the difference: what a blind tap would hit (the share of a square picture the hit circles cover) is never more than the chance the level rule is told, on every rung',
    pure.cover.every((c, r) => c <= pure.chance[r]), JSON.stringify({ cover: pure.cover, chance: pure.chance }));
  const pix = await state(PIXELS(14, 420, 320));
  const badPix = pix.filter((p) => p.outShare > 0.003 || p.seen.some((s) => s.px < 60 || s.share < (s.d <= 1 ? 0.025 : 0.01)));
  check('games lab · spot the difference: drawn, the two pictures differ inside every hit circle (a clear change: at least 2.5 % of the circle for the easy ones, 1 % for the hard ones) and nowhere else (under 0.3 % of the picture, edges)',
    badPix.length === 0 && pix.length === 14, JSON.stringify(badPix.length ? badPix : pix.map((p) => [p.outShare, ...p.seen.map((s) => s.share)])));

  // a tap on nothing: a tiny puff where he tapped, counted as a puff (never shown as a mistake)
  const free = (() => { for (let y = 8; y < s0.H; y += 12) for (let x = 8; x < s0.W; x += 12) if (s0.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 6)) return [x, y]; return null; })();
  await at(0, free[0], free[1]);
  const miss = await state(`({ puff: document.querySelectorAll('.sdpuff').length, misses: ${L}.misses, found: ${L}.found })`);
  check('games lab · spot the difference: a tap on no difference makes a little puff there and nothing else', miss.puff === 1 && miss.misses === 1 && miss.found === 0, JSON.stringify({ free, miss }));

  // a difference, tapped in the first picture: a ring in both pictures, a ring of the row fills, the dinosaur cheers
  const d0 = s0.diffs[0];
  await state('window.__t0 = game.time');
  await at(0, d0.x + d0.r * 0.3, d0.y);
  await until(`game.table.actor.emoteName === 'cheer' || game.time - __t0 > 2`, 10000);
  const f1 = await state(`({ found: ${L}.found, rings: document.querySelectorAll('.sdring.on[data-d="0"]').length, row: document.querySelectorAll('.gprog > i.on').length, emote: game.table.actor.emoteName })`);
  const ringW = await state(`document.querySelector('.sdring.on[data-d="0"]').getBoundingClientRect().width`);
  check('games lab · spot the difference: the ring round a found one is tight round the thing (smaller than where a finger counts), so it hides no neighbour still to be found', ringW > 20 && ringW < d0.r * 2 - 4, JSON.stringify({ ringW, r: d0.r }));
  await at(1, d0.x, d0.y); // (the same one again, in the other picture: its ring bumps, nothing counts twice)
  const twice = await state(`({ found: ${L}.found, misses: ${L}.misses })`);
  check('games lab · spot the difference: a difference tapped (near its middle) sparkles in both pictures, a ring of the row fills, the dinosaur cheers; tapped again it does not count twice',
    f1.found === 1 && f1.rings === 2 && f1.row === 1 && f1.emote === 'cheer' && twice.found === 1 && twice.misses === 1, JSON.stringify({ f1, twice }));

  // stuck: after 20 s untouched the place of the next difference glows in both pictures
  await state('window.__t1 = game.time');
  await until(`game.table._nudged === true`, 40000);
  const nudge = await state(`({ glow: [...document.querySelectorAll('.sdhint.wiggle')].map((e) => +e.dataset.d), nudges: ${L}.nudges, after: +(game.time - __t1).toFixed(1) })`);
  check('games lab · spot the difference: stuck for 20 s, the place of a difference not found yet glows in both pictures (the dinosaur helps)',
    nudge.glow.length === 2 && nudge.glow.every((d) => d === 1) && nudge.nudges === 1 && nudge.after >= 19.5, JSON.stringify(nudge));

  // the rest, in the second picture: the end is a party for both; helped once: his level does not go up
  for (const [j, d] of s0.diffs.entries()) if (j > 0) await at(1, d.x, d.y);
  await until(`game.table.state.phase === 'end'`, 15000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.spotdiff, lv: game.save.games.lv.spotdiff, sig: game.table.state.lastSig, result: document.querySelector('.gtable').dataset.result })`);
  check('games lab · spot the difference: all found (in either picture): a party for both; his signals counted (3 right, 1 puff, 1 hint) and, helped once, his level does not go up; the painting is remembered',
    end.last?.game === 'spotdiff' && end.last.r === 1 && end.result === 'together' && end.rec.played === 1 && end.rec.pics.length === 1 && end.rec.pics[0] === s0.sig
      && end.sig.right === 3 && end.sig.err === 1 && end.sig.hints >= 1 && end.lv.lv <= 0.01 && !errs.length, JSON.stringify({ end, page: errs }));

  // ten games in a row, each found cleanly and quickly: ten different paintings (the record remembers them), never the
  // same place twice running, the things change, many kinds of difference; and a clean game moves his level up
  const games = [];
  for (let k = 0; k < 10; k++) {
    await until(`game.table.state.phase === 'menu'`, 30000);
    await tap('.ggame[data-game="spotdiff"]');
    await until(`${L} && ${L}.W > 0 && !game.table.state.busy && game.table.state.phase === 'spotdiff'`, 20000);
    const s = await state(L);
    games.push({ sig: s.sig, place: s.place, time: s.time, things: s.things, rung: s.rung, kinds: s.diffs.map((d) => d.kind) });
    for (const d of s.diffs) await at(0, d.x, d.y);
    await until(`game.table.state.phase === 'end'`, 15000);
  }
  const rec = await state(`game.save.games.spotdiff`);
  const kinds = new Set(games.flatMap((g) => g.kinds));
  const sameThings = games.slice(1).filter((g, i) => g.things.join() === games[i].things.join()).length;
  check('games lab · spot the difference: ten games in a row give ten different paintings (the record remembers the last ten), never the same place twice running, other things each time',
    new Set(games.map((g) => g.sig)).size === 10 && games.slice(1).every((g, i) => g.place !== games[i].place) && sameThings === 0 && rec.pics.length === 10 && games.every((g) => rec.pics.includes(g.sig)),
    JSON.stringify(games.map((g) => `${g.place}/${g.time}/${g.things.length}`)));
  check('games lab · spot the difference: clean games move his level up (3 big ones on the bottom rung, more and harder ones later), and over ten games at least five kinds of difference come up',
    games[9].rung > games[0].rung && kinds.size >= 5, JSON.stringify({ rungs: games.map((g) => g.rung), kinds: [...kinds] }));
  await ctx.close();

  // random taps all over the picture, fast: the game ends (the circles are generous) but it was not played: no level up, no star
  const rp = await labPage({ browser, base, w: 1180, h: 820 });
  await rp.state(`(game.save.games = game.save.games || {}, game.save.games.lv = { spotdiff: { lv: 2, sd: 0.6, last: 2, ys: [], n: 3 } }, game.save.games.stars = null, game.table.palmUntil = 0, game.table.start('spotdiff'), 1)`);
  await rp.until(`${L} && ${L}.W > 0 && !game.table.state.busy`, 20000);
  const r0 = await rp.state(`({ s: ${L}, stars: game.save.stars })`);
  await rp.state(`(() => { const e = document.querySelector('.sdpic[data-p="0"]'), r = e.getBoundingClientRect();
    for (let y = 6; y < r.height; y += 22) for (let x = 6; x < r.width; x += 22) { const o = { bubbles: true, pointerId: 7, clientX: r.left + x, clientY: r.top + y }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); }
    return 1; })()`);
  await rp.until(`game.table.state.phase === 'menu'`, 30000);
  const r1 = await rp.state(`({ sig: game.table.state.lastSig, lv: game.save.games.lv.spotdiff, stars: game.save.stars })`);
  await rp.state(`(game.table.palmUntil = 0, game.table.start('spotdiff'), 1)`);
  await rp.until(`${L} && ${L}.W > 0`, 20000);
  const r2 = await rp.state(`${L}.rung`);
  check('games lab · spot the difference: random taps all over a picture (it ends: the circles are generous) are seen as random: no star, and his level does not go up',
    r0.s.rung === 2 && r1.sig?.random === true && r1.sig.done && r1.stars === r0.stars && r1.lv.lv <= 2.0001 && r2 <= 2 && !rp.errs.length, JSON.stringify({ rung: r0.s.rung, sig: r1.sig, lv: r1.lv, stars: [r0.stars, r1.stars], next: r2, page: rp.errs }));
  await rp.ctx.close();

  // a phone (landscape) at the top rung: the pictures side by side, 6 differences, some small, all still 64 px to hit
  const ph = await labPage({ browser, base, w: 844, h: 390 });
  await ph.state(`(game.save.games = game.save.games || {}, game.save.games.lv = { spotdiff: { lv: 6, sd: 0.6, last: 6, ys: [], n: 9 } }, game.table.palmUntil = 0, game.table.start('spotdiff'), 1)`);
  await ph.until(`${L} && ${L}.W > 0`, 20000);
  const p3 = await ph.state(L);
  const phAt = (p, x, y) => ph.state(`(() => { const e = document.querySelector('.sdpic[data-p="${p}"]'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + ${x}, clientY: r.top + ${y} };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); return true; })()`);
  const ov = p3.diffs.some((a, i) => p3.diffs.some((b, j) => j < i && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r));
  for (const [j, d] of p3.diffs.entries()) await phAt(j % 2, d.x, d.y);
  await ph.until(`game.table.state.phase === 'end'`, 15000);
  const pe = await ph.state(`({ last: game.table.state.last, lv: game.save.games.lv.spotdiff })`);
  check('games lab · spot the difference: on a phone the pictures are side by side; the top rung has 6 differences, some small, each still at least 64 px to hit, none overlapping; all found ends it',
    p3.side === true && p3.rung === 6 && p3.n === 6 && p3.diffs.some((d) => d.small) && p3.diffs.every((d) => d.r >= 32) && !ov && pe.last?.game === 'spotdiff' && !ph.errs.length,
    JSON.stringify({ p3: { side: p3.side, W: p3.W, H: p3.H, diffs: p3.diffs.map((d) => [d.kind, d.k, Math.round(d.r)]) }, pe, page: ph.errs }));
  await ph.ctx.close();
}
