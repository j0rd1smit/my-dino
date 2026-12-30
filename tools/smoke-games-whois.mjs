// Smoke steps for "Who is it?" at the games table (the games lab: it replaced whose shadow and the fossil dig) that need
// the page: the pictures (the clue never one of the choices), the layout on three screens, and the dig's real sand. Its
// rules are node tests: tools/sim/whois-rules.test.mjs. Run by the games section (tools/smoke-games.mjs).   GAME=whois node tools/smoke-games.mjs   (only this game's steps follow the table's)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  // (these steps walk the rounds in order, the dig last: its place and number are random since play test 3, so the first game
  // is dealt with one dig, last)
  const digLast = `(async () => { const m = await import('./src/scenes/games/whois.js'), d = await import('./src/scenes/games/whois-deal.js');
    m.forceNext((lv, own, rnd) => d.deal(lv, own, rnd, [], { digs: 1, at: 'last' })); return 1; })()`;
  const { ctx, state, until, errs } = await labPage({ browser, base, game: 'whois', before: digLast });
  await until('game.table.state.lab && !game.table.state.busy', 10000);
  const pics = () => state(`(() => { const c = game.table.g.cur, u = (cv) => cv.toDataURL();
    const clue = [...c.clue.el.querySelectorAll('canvas')].map(u), cards = c.cards.map((b) => u(b.querySelector('.in canvas')));
    return { kind: c.R.kind, same: clue.some((x) => cards.includes(x)), clueSize: [c.clue.src.width, c.clue.src.height], n: cards.length }; })()`);
  const p0 = await pics();
  const ring = () => state(`(() => { const r = [...document.querySelectorAll('.gprog > i')], row = document.querySelector('.gprog')?.getBoundingClientRect(), b = game.table.board.getBoundingClientRect();
    return { n: r.length, on: r.filter((x) => x.classList.contains('on')).length, own: document.querySelectorAll('.g-whois .wring').length, below: !!row && b.top >= row.bottom - 1 }; })()`);
  const rg0 = await ring();
  check('games lab · who is it: the clue is a side view (wider than tall), never the same picture as one of the choices; the table\'s row of rings sits above the board; no page errors (its rules: tools/sim/whois-rules.test.mjs)',
    !p0.same && p0.clueSize[0] !== p0.clueSize[1] && rg0.n === 3 && rg0.below && !errs.length, JSON.stringify({ p0, rg0, page: errs }));

  await ctx.close();

  // layouts: a landscape phone, a tablet and a tablet upright (a quick round with 3 pictures and a dig with 4, as at the top
  // rungs)
  for (const [w, h] of [[844, 390], [1180, 820], [820, 1180]]) {
    const P = await labPage({ browser, base, w, h });
    const fits = async () => P.state(`(() => { const b = document.querySelector('.gboard').getBoundingClientRect(), c = game.table.g.cur, V = { w: innerWidth, h: innerHeight };
      const r = (e) => { const x = b.left + e.offsetLeft, y = b.top + e.offsetTop; return { x0: x, y0: y, x1: x + e.offsetWidth, y1: y + e.offsetHeight, s: Math.min(e.offsetWidth, e.offsetHeight) }; }; // (not the rectangle: a picture pops in scaled)
      const clue = r(c.clue.el), cards = c.cards.map(r), btn = game.table._btnRect(), row = document.querySelector('.gprog').getBoundingClientRect();
      const inside = (q) => q.x0 >= b.left - 1 && q.y0 >= b.top - 1 && q.x1 <= b.right + 1 && q.y1 <= b.bottom + 1 && q.x1 <= V.w && q.y1 <= V.h;
      const apart = (p, q) => p.x1 <= q.x0 + 1 || q.x1 <= p.x0 + 1 || p.y1 <= q.y0 + 1 || q.y1 <= p.y0 + 1;
      const clear = (q) => !btn || apart(q, { x0: btn.left - 4, y0: btn.top - 4, x1: btn.right + 4, y1: btn.bottom + 4 });
      const rowBox = { x0: row.left, y0: row.top, x1: row.right, y1: row.bottom };
      return { kind: c.R.kind, n: cards.length, ok: inside(clue) && cards.every(inside) && cards.every((q) => apart(q, clue)) && cards.every((q, i) => cards.every((p, j) => i === j || apart(p, q))),
        clear: [clue, ...cards, rowBox].every(clear) && [clue, ...cards].every((q) => apart(q, rowBox)), rings: document.querySelectorAll('.gprog > i').length,
        card: Math.round(Math.min(...cards.map((q) => q.s))), clue: [Math.round(clue.x1 - clue.x0), Math.round(clue.y1 - clue.y0)], board: [Math.round(b.width), Math.round(b.height)],
        use: +((clue.x1 - clue.x0) * (clue.y1 - clue.y0) / (b.width * b.height)).toFixed(2) }; })()`);
    const trex = '["trex",4,2,null]';
    await P.state(`(async () => { const m = await import('./src/scenes/games/whois.js'); m.forceNext([{ kind: 'shadow', target: ${trex}, choices: [["stegosaurus",1,2,null], ${trex}, ["brachiosaurus",1,2,null]], ob: {}, key: 'head' },
      { kind: 'dig', target: ["triceratops",1,2,null], choices: [["triceratops",1,2,null], ["stegosaurus",1,2,null], ["trex",4,2,null], ["brachiosaurus",1,2,null]], ob: { tilt: 8 }, key: 'head' }]);
      game.table.palmUntil = 0; game.table.start('whois'); })()`);
    await P.until(`game.table.state.lab?.on`, 20000);
    const q = await fits();
    await P.tap('.wcard[data-i="1"]');
    await P.until(`game.table.actor.emoteName === 'spin' || game.table.g.clock - game.table.g.cur.shownAt > 3`, 10000);
    await P.until(`game.table.state.lab?.dig?.ready`, 20000);
    const d = await fits();
    const min = w < 900 ? 72 : 120; // (big pictures: at least 72 px on a phone, 120 px on a tablet)
    check(`games lab · who is it: on a ${w}×${h} screen the clue and the pictures fit the table's board without overlapping, under the shared row of rings and clear of the ✕ and the full-screen button (pictures ≥ ${min} px, the clue at least a third of the board), the dig too`,
      q.ok && d.ok && q.clear && d.clear && q.rings === 2 && d.n === 4 && q.card >= min && d.card >= min && q.use >= 0.33 && d.use >= 0.33 && !P.errs.length, JSON.stringify({ w, h, q, d, page: P.errs }));
    // the top rung's 6 pictures (#189: a grown-up's game; the narrow screens. An upright phone's two rows of three: tools/whois-sim.mjs)
    if (w !== 1180) {
      const six = ['trex', 'stegosaurus', 'triceratops', 'brachiosaurus', 'ankylosaurus', 'velociraptor'].map((sp) => `["${sp}",1,2,null]`).join(',');
      await P.state(`(async () => { const m = await import('./src/scenes/games/whois.js'); game.hud.xPress(); m.forceNext([{ kind: 'shadow', target: ["trex",1,2,null], choices: [${six}], ob: {}, key: 'head' }]); return 1; })()`);
      await P.until(`game.mode === 'play'`, 10000);
      await P.state(`(game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
      await P.until(`game.mode === 'table' && game.table.state.phase === 'menu' && game.table.state.all.includes('whois')`, 20000);
      await P.state(`(game.table.palmUntil = 0, game.table.start('whois'), 1)`);
      await P.until(`game.table.state.lab?.on && game.table.g.cur.cards.length === 6`, 20000);
      const s6 = await fits(), min6 = w < 900 ? 72 : 100;
      check(`games lab · who is it: 6 pictures (the top rung) on a ${w}×${h} screen fit the board without overlapping, clear of the row of rings and the buttons (pictures ≥ ${min6} px, the clue at least a quarter of the board)`,
        s6.ok && s6.clear && s6.n === 6 && s6.card >= min6 && s6.use >= 0.25 && !P.errs.length, JSON.stringify({ w, h, s6, page: P.errs }));
    }
    await P.ctx.close();
  }

  // the first dig shows how (owner's play test 3: "when you see the sand for the first time it is not clear you need to
  // wipe"): the friend digs a big pawful first, the hand rubs the sand while he does not dig, and goes when he digs; his
  // strokes uncover the real sand (pixels, read back from the canvas: node rebuilds them from the drawing) and open the
  // gate, and the lesson counts
  {
    const digFirst = `(async () => { const m = await import('./src/scenes/games/whois.js'), d = await import('./src/scenes/games/whois-deal.js');
      m.forceNext((lv, own, rnd) => d.deal(lv, own, rnd, [], { digs: 1, at: 'first' })); return 1; })()`;
    const P = await labPage({ browser, base, game: 'whois', before: `(game.coach.ready?.(), ${digFirst})` });
    await P.until(`game.table.state.lab?.dig?.ready`, 20000);
    const learned0 = await P.state(`game.coach.learned('dig')`);
    await P.state(`(window.__hand = null, game.every(() => { if (!window.__hand && game.coach.cur?.key === 'dig') window.__hand = { t: game.table.g.clock, frac: game.table.g.cur.dig.frac }; }), 1)`);
    await P.until(`!!window.__hand || game.table.g.clock > 12`, 30000);
    const hand = await P.state('window.__hand'), frac0 = await P.state('game.table.g.cur.dig.frac');
    await P.state(`(() => { const e = document.querySelector('.wpatch'), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 9, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
      e.dispatchEvent(new PointerEvent('pointerdown', o)); return 1; })()`);
    const gone = await P.state(`game.coach.cur?.key !== 'dig'`);
    // (a stroke across the sand, then the gate opened as if enough showed: the lesson counts once)
    await P.state(`(() => { const e = document.querySelector('.wpatch'), r = e.getBoundingClientRect(), at = (k) => ({ bubbles: true, pointerId: 9, clientX: r.left + r.width * k, clientY: r.top + r.height / 2 });
      for (let k = 0.5; k <= 0.9; k += 0.05) e.dispatchEvent(new PointerEvent('pointermove', at(k))); e.dispatchEvent(new PointerEvent('pointerup', at(0.9))); return 1; })()`);
    const digs = await P.state('game.table.g.cur.dig.digs');
    for (let k = 0; k < 16 && !(await P.state('game.table.state.lab?.on')); k++) { // (then he digs on until the pictures come)
      await P.state(`(() => { const e = document.querySelector('.wpatch'); if (!e) return 0; const r = e.getBoundingClientRect(), ev = (t, id, x, y) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: id, clientX: r.left + x * r.width, clientY: r.top + y * r.height }));
        for (let j = 0; j < 8; j++) { const y = (j + 0.5 + (${k} % 2) * 0.5) / 8; ev('pointerdown', 40 + j, 0, y); for (let x = 0; x <= 1.0001; x += 0.025) ev('pointermove', 40 + j, x, y); ev('pointerup', 40 + j, 1, y); } return 1; })()`);
      await P.state('window.__t0 = game.time'); await P.until('game.time > __t0 + 0.4', 10000);
    }
    await P.until(`game.table.state.lab?.on`, 10000);
    const learn1 = await P.state('game.save.learn?.dig ?? 0');
    check('games lab · who is it: the first dig shows how: the friend digs a big pawful off the sand, the hand rubs the sand while he does not dig and goes when he digs; the gate after his own strokes counts once for the lesson',
      !learned0 && !!hand && hand.t <= 8 && hand.frac > 0 && gone && digs > 0 && learn1 === 1 && !P.errs.length, JSON.stringify({ learned0, hand, frac0, gone, digs, learn1, page: P.errs }));
    await P.ctx.close();

  }
}

