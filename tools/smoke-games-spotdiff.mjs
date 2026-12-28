// Smoke steps for spot the difference at the games table (#171, the games lab). Run by the games section (tools/smoke-games.mjs).
//   GAME=spotdiff node tools/smoke-games.mjs     (only this game's steps follow the table's own)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'spotdiff' });
  const L = 'game.table.state.lab';
  // a finger on picture p at (x, y), in the picture's own px
  const at = (p, x, y) => state(`(() => { const e = document.querySelector('.sdpic[data-p="${p}"]'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + ${x}, clientY: r.top + ${y} };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); return true; })()`);
  await until(`${L} && ${L}.W > 0`, 10000);
  const s0 = await state(L);
  const pics = await state(`[...document.querySelectorAll('.sdpic')].map((e) => { const r = e.getBoundingClientRect(), b = document.querySelector('.gboard').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 }; })`);
  check('games lab · spot the difference: in the menu; two pictures on the board; level 0 has 3 big differences, each with a hit circle at least 64 px across',
    (await state(`game.table.state.all.includes('spotdiff')`)) && s0.level === 0 && s0.n === 3 && s0.diffs.every((d) => !d.small && d.r >= 32) && pics.length === 2 && pics.every((p) => p.inside && p.w === s0.W) && !errs.length,
    JSON.stringify({ s0, pics, page: errs }));

  // a tap on nothing: a tiny puff where he tapped, nothing else
  const free = (() => { for (let y = 8; y < s0.H; y += 12) for (let x = 8; x < s0.W; x += 12) if (s0.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 6)) return [x, y]; return null; })();
  await at(0, free[0], free[1]);
  const miss = await state(`({ puff: document.querySelectorAll('.sdpuff').length, misses: ${L}.misses, found: ${L}.found })`);
  check('games lab · spot the difference: a tap on no difference makes a little puff there and nothing else', miss.puff === 1 && miss.misses === 1 && miss.found === 0, JSON.stringify({ free, miss }));

  // a difference, tapped in the first picture: a ring in both pictures, a star fills, the dinosaur cheers
  const d0 = s0.diffs[0];
  await state('window.__t0 = game.time');
  await at(0, d0.x + d0.r * 0.3, d0.y);
  await until(`game.table.actor.emoteName === 'cheer' || game.time - __t0 > 2`, 10000);
  const f1 = await state(`({ found: ${L}.found, rings: document.querySelectorAll('.sdring.on[data-d="0"]').length, stars: document.querySelectorAll('.sdstar.got').length, emote: game.table.actor.emoteName })`);
  const ringW = await state(`document.querySelector('.sdring.on[data-d="0"]').getBoundingClientRect().width`);
  check('games lab · spot the difference: the ring round a found one is tight round the thing (smaller than where a finger counts), so it hides no neighbour still to be found', ringW > 20 && ringW < d0.r * 2 - 4, JSON.stringify({ ringW, r: d0.r }));
  await at(1, d0.x, d0.y); // (the same one again, in the other picture: its ring bumps, nothing counts twice)
  const twice = await state(`({ found: ${L}.found, misses: ${L}.misses })`);
  check('games lab · spot the difference: a difference tapped (near its middle) sparkles in both pictures, a star fills, the dinosaur cheers; tapped again it does not count twice',
    f1.found === 1 && f1.rings === 2 && f1.stars === 1 && f1.emote === 'cheer' && twice.found === 1 && twice.misses === 1, JSON.stringify({ f1, twice }));

  // stuck: after 20 s untouched the place of the next difference glows in both pictures
  await state('window.__t1 = game.time');
  await until(`game.table._nudged === true`, 40000);
  const nudge = await state(`({ glow: [...document.querySelectorAll('.sdhint.wiggle')].map((e) => +e.dataset.d), nudges: ${L}.nudges, after: +(game.time - __t1).toFixed(1) })`);
  check('games lab · spot the difference: stuck for 20 s, the place of a difference not found yet glows in both pictures (the dinosaur helps)',
    nudge.glow.length === 2 && nudge.glow.every((d) => d === 1) && nudge.nudges === 1 && nudge.after >= 19.5, JSON.stringify(nudge));

  // the rest, in the second picture: the end is a party for both; helped once: the level stays
  for (const [j, d] of s0.diffs.entries()) if (j > 0) await at(1, d.x, d.y);
  await until(`game.table.state.phase === 'end'`, 15000);
  const end = await state(`({ last: game.table.state.last, rec: game.save.games.spotdiff, result: document.querySelector('.gtable').dataset.result, stars: document.querySelectorAll('.sdstar.got').length })`);
  check('games lab · spot the difference: all found (in either picture): every star filled, a party for both; helped once, the level stays',
    end.last?.game === 'spotdiff' && end.last.r === 1 && end.result === 'together' && end.stars === 3 && end.rec.level === 0 && end.rec.played === 1 && !errs.length, JSON.stringify({ end, page: errs }));

  // again, all found without help: a level up (4 differences next)
  await until(`game.table.state.phase === 'menu'`, 20000);
  await tap('.ggame[data-game="spotdiff"]');
  await until(`${L} && ${L}.W > 0 && !game.table.state.busy`, 10000);
  for (const d of (await state(L)).diffs) await at(0, d.x, d.y);
  await until(`game.table.state.phase === 'menu'`, 30000);
  await tap('.ggame[data-game="spotdiff"]');
  await until(`${L} && ${L}.W > 0`, 10000);
  const s2 = await state(L);
  check('games lab · spot the difference: found without help, a level up: 4 differences next', s2.level === 1 && s2.n === 4 && (await state('game.save.games.spotdiff.played')) === 2, JSON.stringify({ level: s2.level, n: s2.n }));
  await ctx.close();

  // a phone (landscape) at the top level: the pictures side by side, 5 differences, some small, all still 64 px to hit
  const ph = await labPage({ browser, base, w: 844, h: 390 });
  await ph.state(`(game.save.games = game.save.games || {}, game.save.games.spotdiff = { level: 3, played: 4 }, game.table.palmUntil = 0, game.table.start('spotdiff'), 1)`);
  await ph.until(`${L} && ${L}.W > 0`, 10000);
  const p3 = await ph.state(L);
  const phAt = (p, x, y) => ph.state(`(() => { const e = document.querySelector('.sdpic[data-p="${p}"]'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + ${x}, clientY: r.top + ${y} };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); return true; })()`);
  for (const [j, d] of p3.diffs.entries()) await phAt(j % 2, d.x, d.y);
  await ph.until(`game.table.state.phase === 'end'`, 15000);
  const pe = await ph.state(`({ last: game.table.state.last, rec: game.save.games.spotdiff })`);
  check('games lab · spot the difference: on a phone the pictures are side by side; the top level has 5 differences, some small, each still at least 64 px to hit; all found ends it',
    p3.side === true && p3.level === 3 && p3.n === 5 && p3.diffs.filter((d) => d.small).length === 3 && p3.diffs.every((d) => d.r >= 32) && pe.last?.game === 'spotdiff' && pe.rec.level === 3 && !ph.errs.length,
    JSON.stringify({ p3: { side: p3.side, W: p3.W, H: p3.H, diffs: p3.diffs }, pe, page: ph.errs }));
  await ph.ctx.close();
}
