// Smoke steps for "Who is it?" at the games table (the games lab: it replaced whose shadow and the fossil dig). Run by the
// games section (tools/smoke-games.mjs).   GAME=whois node tools/smoke-games.mjs   (only this game's steps follow the table's)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  // (these steps walk the rounds in order, the dig last: its place and number are random since play test 3, so the first game
  // is dealt with one dig, last)
  const digLast = `(async () => { const m = await import('./src/scenes/games/whois.js'), d = await import('./src/scenes/games/whois-deal.js');
    m.forceNext((lv, own, rnd) => d.deal(lv, own, rnd, [], { digs: 1, at: 'last' })); return 1; })()`;
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'whois', before: digLast });
  const L = 'game.table.state.lab', G = 'game.table.g';
  await until(`${L} && !game.table.state.busy`, 10000);
  await state(`(window.__said = [], (() => { const s = game.speech, f = s.say.bind(s); s.say = (t, o) => { __said.push(t); return f(t, o); }; })(), 1)`);
  const name = (sp) => state(`(async () => (await import('./src/engine/i18n.js')).dinoText(${JSON.stringify(sp)}).say)()`);
  // (every step: never a choice on the table before the look; the clue is never one of the choices' pictures)
  await state(`(window.__bad = [], game.every(() => { const g = game.table.g, c = g?.cur; if (!c || game.table.kind !== 'whois') return;
    const shown = c.cards.filter((b) => b.classList.contains('in')).length;
    if (shown && c.R.kind !== 'dig' && g.clock - c.t0 < 1.15) __bad.push('early ' + (g.clock - c.t0).toFixed(2));
    if (shown && c.dig && !(c.sig.gateFrac >= 0.35 && c.sig.gateKey >= 0.4) && !(c.sig.gateFrac >= 0.55)) __bad.push('dig early ' + c.sig.gateFrac); }), 1)`);
  const pics = () => state(`(() => { const c = game.table.g.cur, u = (cv) => cv.toDataURL();
    const clue = [...c.clue.el.querySelectorAll('canvas')].map(u), cards = c.cards.map((b) => u(b.querySelector('.in canvas')));
    return { kind: c.R.kind, same: clue.some((x) => cards.includes(x)), clueSize: [c.clue.src.width, c.clue.src.height], n: cards.length }; })()`);
  // (the first tap lands in the very step the pictures are all there: a watcher armed beforehand taps, so a slow machine
  // cannot make it late; the dig's is armed before the digging)
  const arm = (k) => state(`(() => { const f = () => { const g = game.table.g, c = g?.cur; if (!c || g.at !== ${k} || !c.on || c.done) return; game.unwatch(f);
      const b = c.cards[c.R.choices.findIndex((p) => p[0] !== c.R.target[0])], r = b.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
      game.table.palmUntil = 0; game.table.downs = []; // (the dig's two-finger passes arm the palm guard for 400 ms of wall time: the gate can open inside it; their downs would arm it again)
      b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); window.__rushed = ${k}; }; game.every(f); })()`);
  const s0 = await state(L), p0 = await pics();
  const menu = await state('game.table.state.all');
  const ring = () => state(`(() => { const r = [...document.querySelectorAll('.gprog > i')], row = document.querySelector('.gprog')?.getBoundingClientRect(), b = game.table.board.getBoundingClientRect();
    return { n: r.length, on: r.filter((x) => x.classList.contains('on')).length, own: document.querySelectorAll('.g-whois .wring').length, below: !!row && b.top >= row.bottom - 1 }; })()`);
  const rg0 = await ring(), st0 = await state('({ rung: game.table.state.rung, rec: game.save.games.lv?.whois ?? null, stars: game.save.stars })');
  check('games lab · who is it: in the menu instead of whose shadow and the fossil dig; its rung comes from the shared level rule (rung 0 for a new save): 3 rounds, the dig last; 3 colour pictures; the clue is a side view, never one of the pictures; the rounds are the table\'s one row of rings (no row of its own)',
    menu.includes('whois') && !menu.includes('shadow') && !menu.includes('fossil') && st0.rung === 0 && s0.level === 0 && st0.rec && s0.rounds === 3 && s0.kinds[2] === 'dig' && s0.kinds.slice(0, 2).every((k) => k !== 'dig')
      && s0.choices.length === 3 && s0.choices.includes(s0.target) && !p0.same && p0.clueSize[0] !== p0.clueSize[1] && rg0.n === 3 && rg0.on === 0 && rg0.own === 0 && rg0.below && !errs.length,
    JSON.stringify({ menu, st0, s0: { level: s0.level, kinds: s0.kinds, choices: s0.choices, target: s0.target }, p0, rg0, page: errs }));

  // round 1: he looks, then picks a wrong one (not rushing): it shakes its head, its name is said, it dims; for 1.2 s nothing
  // can be picked (a tap only wiggles); the clue gets easier; then the right one ends the round
  await until(`${L}.on`, 10000);
  await state('window.__t = game.table.g.clock'); await until(`game.table.g.clock - __t > 0.9`, 10000);
  const s1 = await state(L), wi = s1.choices.findIndex((sp) => sp !== s1.target), ri = s1.choices.indexOf(s1.target);
  await state('window.__said.length = 0');
  await tap(`.wcard[data-i="${wi}"]`);
  const after = await state(`({ s: ${L}, no: document.querySelector('.wcard[data-i="${wi}"]').classList.contains('no') })`);
  await tap(`.wcard[data-i="${ri}"]`); // (during the lock: only a wiggle)
  const locked = await state(`({ s: ${L}, wig: document.querySelector('.wcard[data-i="${ri}"]').classList.contains('wiggle') })`);
  await until(`game.table.state.lab.locked === 0`, 10000);
  await until(`window.__said.length > 0`, 10000);
  const said = await state('[...__said]');
  await arm(1);
  await tap(`.wcard[data-i="${ri}"]`);
  const right = await state(`({ s: ${L}, found: document.querySelector('.wcard[data-i="${ri}"]').classList.contains('found'), rev: !!document.querySelector('.wclue.rev'), sig: game.table.state.sig })`);
  right.rg = await ring();
  check('games lab · who is it: a wrong pick shakes its head, says its name and dims; a tap in the next 1.2 s only wiggles; then the right one finishes the round (and the clue shows who it was); the table counted one wrong and one right, and the first ring fills',
    after.no && after.s.faded.includes(s1.choices[wi]) && after.s.locked > 0.8 && !after.s.done && locked.wig && !locked.s.done && locked.s.log[0].wrong === 1
      && said.includes(await name(s1.choices[wi])) && right.s.done && right.found && right.rev && right.s.log[0].first === false && !right.s.log[0].rushed && right.sig.wrong === 1 && right.sig.right === 1 && right.rg.on === 1,
    JSON.stringify({ after: { faded: after.s.faded, locked: after.s.locked, no: after.no }, locked: { wig: locked.wig, log: locked.s.log[0] }, said, right: { log: right.s.log[0], found: right.found, rev: right.rev, sig: right.sig, rg: right.rg } }));

  // round 2: random fast taps (a wrong one the moment the pictures come): rushing is not scored, and the next look is longer,
  // the pictures then coming one by one with their names said
  const rush = async (k) => {
    await until(`window.__rushed === ${k}`, 30000);
    const s = await state(L);
    for (let j = 0; j < 3; j++) await tap(`.wcard[data-i="${j}"]`); // (mashing: wiggles during the lock)
    await until(`${L}.locked === 0`, 10000);
    for (let j = 0; j < 3 && !(await state(`${L}.done`)); j++) { if (!(await state(`${L}.faded`)).includes(s.choices[j])) { await tap(`.wcard[data-i="${j}"]`); await until(`${L}.locked === 0`, 10000); } }
    return state(L);
  };
  const r2 = await rush(1);
  // round 3: the dig. Waiting slots, no pictures until enough bone (and of the telling part) shows; smear with two fingers
  await until(`${L} && ${L}.at === 2 && ${L}.dig?.ready`, 30000);
  const d0 = await state(`({ s: ${L}, slots: document.querySelectorAll('.wcard.slot').length, shown: document.querySelectorAll('.wcard.in').length })`);
  const pass = (k) => state(`(() => {
    const e = document.querySelector('.wpatch'); if (!e) return false;
    const r = e.getBoundingClientRect(), ev = (t, id, x, y) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: id, clientX: r.left + x * r.width, clientY: r.top + y * r.height }));
    const rows = 8, off = ${k} % 2 ? 0.5 / rows : 0;
    for (let j = 0; j < rows; j += 2) {
      const ya = (j + 0.5) / rows + off, yb = (j + 1.5) / rows + off;
      ev('pointerdown', 20 + j, 0, ya); ev('pointerdown', 21 + j, 1, yb);
      for (let x = 0; x <= 1.0001; x += 0.025) { ev('pointermove', 20 + j, x, ya); ev('pointermove', 21 + j, 1 - x, yb); }
      ev('pointerup', 20 + j, 1, ya); ev('pointerup', 21 + j, 0, yb);
    }
    return true; })()`);
  const dig = async () => {
    const fr = [];
    for (let k = 0; k < 16; k++) {
      if (await state(`!${L}?.dig || ${L}.on || ${L}.done`)) break;
      await pass(k);
      await state('window.__t0 = game.time');
      await until('game.time > __t0 + 0.4', 10000); // (it counts a few times a second)
      fr.push(await state(`${L}?.dig?.frac ?? 1`));
    }
    await until(`${L}.on`, 10000);
    return fr;
  };
  await arm(2);
  const fr = await dig();
  const d1 = await state(L);
  const r3 = await rush(2);
  await until(`!!document.querySelector('.fdino.in') || game.table.state.phase !== 'whois'`, 20000);
  const hop = await state(`({ dino: !!document.querySelector('.fdino.in canvas'), glow: !!document.querySelector('.fbones.glow'), gone: !!document.querySelector('.fsand.gone') })`);
  await until(`game.table.state.phase === 'end'`, 20000);
  const endA = await state(`({ last: game.table.state.last, rec: game.save.games.whois, result: document.querySelector('.gtable').dataset.result, sig: game.table.state.lastSig, lv: game.save.games.lv.whois, stars: game.save.stars })`);
  check('games lab · who is it: the dig is the last round: waiting slots that fill with light, the pictures pop in only once enough bone (and of the telling part) shows; the right pick blows the sand away and the dinosaur hops in',
    d0.slots === 3 && d0.shown === 0 && !d0.s.on && fr.length >= 1 && fr.every((f, i) => !i || f >= fr[i - 1]) && d1.log[2].gateFrac >= 0.35 && (d1.log[2].gateKey >= 0.4 || d1.log[2].gateFrac >= 0.55)
      && hop.dino && hop.glow && hop.gone && endA.result === 'together' && endA.last?.game === 'whois' && endA.last.r === 1,
    JSON.stringify({ d0: { slots: d0.slots, shown: d0.shown }, fr, gate: d1.log[2], hop, endA: { last: endA.last, result: endA.result } }));
  check('games lab · who is it: random fast taps (two rounds rushed: a wrong pick the moment the pictures come, then mashing): the next look is longer and the pictures then come one by one; the table sees it as tapped at random (fast first picks and the rushing sign): the party plays, but no star, and his rung does not move up',
    r2.log[1].rushed && r3.log[2].rushed && r3.extra >= 0.5 && endA.sig?.random && endA.sig.why.includes('fast') && endA.sig.why.includes('rush') && endA.sig.done && endA.stars === st0.stars && endA.lv.lv < 0.5
      && endA.rec.played === 1 && endA.rec.calm === 0 && JSON.stringify(await state('__bad')) === '[]' && !errs.length,
    JSON.stringify({ r2: r2.log[1], r3: r3.log[2], extra: r3.extra, rec: endA.rec, sig: endA.sig, lv: endA.lv, stars: [st0.stars, endA.stars], bad: await state('__bad'), page: errs }));

  // a clean game (each right on the first try, after a look): a level up
  await until(`game.table.state.phase === 'menu'`, 20000);
  await tap('.ggame[data-game="whois"]');
  const sB = await state('({ rung: game.table.state.rung, stars: game.save.stars })');
  for (let k = 0; k < 3; k++) {
    await until(`${L} && ${L}.at === ${k} && (${L}.on || ${L}.dig?.ready) && !${L}.done`, 30000);
    if ((await state(L)).kind === 'dig') await dig();
    await state('window.__t = game.table.g.clock'); await until(`game.table.g.clock - __t > 0.8`, 10000);
    const s = await state(L);
    await state('(game.table.palmUntil = 0, game.table.downs = [], 1)'); // (after a dig: its two-finger passes armed the palm guard)
    await tap(`.wcard[data-i="${s.choices.indexOf(s.target)}"]`);
  }
  await until(`game.table.state.phase === 'end'`, 30000);
  const endB = await state(`({ rec: game.save.games.whois, sig: game.table.state.lastSig, lv: game.save.games.lv.whois, stars: game.save.stars })`);
  await until(`game.table.state.phase === 'menu'`, 20000);
  // (the next game's first two rounds quick: the steps below pick in rounds 0 and 1; the digs' number and place are random)
  await state(`(async () => { const m = await import('./src/scenes/games/whois.js'), d = await import('./src/scenes/games/whois-deal.js');
    m.forceNext((lv, own, rnd) => d.deal(lv, own, rnd, [], { digs: 1, at: 'last' })); return 1; })()`);
  await tap('.ggame[data-game="whois"]');
  await until(`${L} && ${L}.on`, 20000);
  const sC = await state('({ rung: game.table.state.rung, level: game.table.state.lab.level })');
  check('games lab · who is it: a clean game (every picture right first time, after a look) is not random, pays a star and moves him up: the next game is dealt one rung higher',
    sB.rung === 0 && endB.sig?.done && !endB.sig.random && endB.sig.err === 0 && endB.sig.y > 0 && endB.stars === sB.stars + 1 && endB.lv.lv >= 0.5 && sC.rung === 1 && sC.level === 1
      && endB.rec.played === 2 && JSON.stringify(await state('__bad')) === '[]' && !errs.length, JSON.stringify({ sB, endB, sC, bad: await state('__bad'), page: errs }));

  // the friend: he hesitates (8 s after the pictures came) → it acts the mystery out; a tap on it is "help me" (it acts again)
  const c0 = await state(L);
  const act = await state(`(async () => (await import('./src/scenes/games/whois-deal.js')).charadeOf(${JSON.stringify(c0.target)}))()`);
  await until(`${L}.charades > 0`, 30000);
  const auto = await state(`({ s: ${L}, emote: game.table.actor.emoteName, since: +(game.table.g.clock - game.table.g.cur.shownAt).toFixed(1) })`);
  await state('window.__t = game.table.g.clock'); await until(`game.table.g.clock - __t > 2.6`, 10000);
  // (a real finger on the friend in the 3-D picture: game.js hands the table the dinosaur it hit; the table asks the game, tapDino)
  const tapFriend = () => state(`(() => { const a = game.table.actor, v = a.model.boneWorld('chest', a.pos.clone()).project(game.camera), r = game.canvas.getBoundingClientRect();
    const o = { bubbles: true, pointerId: 9, clientX: r.left + (v.x + 1) / 2 * r.width, clientY: r.top + (1 - v.y) / 2 * r.height };
    game.canvas.dispatchEvent(new PointerEvent('pointerdown', o)); game.canvas.dispatchEvent(new PointerEvent('pointerup', o)); return [Math.round(o.clientX), Math.round(o.clientY)]; })()`);
  const at = await tapFriend();
  const asked = await state(`({ s: ${L}, hints: game.table.state.sig.hints, own: Object.prototype.hasOwnProperty.call(game.table, 'tapScene') })`);
  const want = { honk: 'ooh', hops: 'hop' }[act] ?? act;
  check('games lab · who is it: when he hesitates the friend acts the mystery out (8 s after the pictures came); a finger on the friend asks it again (through the table\'s tapDino hook); each act-out is a hint for the shared rule',
    level1(c0) && auto.since >= 7.9 && auto.since < 9 && auto.emote === want && auto.s.log[0].charade && asked.s.charades === 2 && asked.s.log[0].asked && asked.hints >= 2 && !asked.own && !errs.length,
    JSON.stringify({ act, at, auto: { since: auto.since, emote: auto.emote, log: auto.s.log[0] }, asked: { charades: asked.s.charades, log: asked.s.log[0], hints: asked.hints, own: asked.own }, page: errs }));
  // stuck 20 s: the right picture wiggles (the table's nudge)
  await until(`game.table._nudged === true`, 40000);
  const nudge = await state(`({ el: document.querySelector('.wcard.wiggle')?.dataset.sp ?? null, sig: ${L}.log[0].nudged })`);
  check('games lab · who is it: stuck for 20 s, the right picture wiggles (the friend helps)', nudge.el === c0.target && nudge.sig, JSON.stringify(nudge));
  // (he then picks a wrong one and the right one, and leaves at the next round: two answers, so the leaving counts)
  const lv0 = await state('game.save.games.lv.whois.lv'), wC = c0.choices.findIndex((sp) => sp !== c0.target);
  await tap(`.wcard[data-i="${wC}"]`);
  await until(`${L}.locked === 0`, 10000);
  await tap(`.wcard[data-i="${c0.choices.indexOf(c0.target)}"]`);
  await until(`${L}.at === 1 && ${L}.on`, 20000);
  await state('game.hud.xPress()');
  await until(`game.mode === 'play'`, 10000);
  const left = await state('({ rec: game.save.games.whois, sig: game.table.lastSig, lv: game.save.games.lv.whois })');
  check('games lab · who is it: left with the ✕ just after it had to help him (act-outs, the nudge, a wrong pick): the shared rule reads it as too hard, his level goes down; no game counted',
    left.sig?.left === 'x' && left.sig.acts === 2 && left.sig.struggle && left.sig.hints >= 3 && left.lv.lv < lv0 && left.rec.played === 2, JSON.stringify({ left, lv0 }));
  await ctx.close();

  // layouts: a landscape phone, a tablet and a tablet upright (a quick round with 3 pictures and a dig with 4, as at the top
  // rungs); "it's me!" when the mystery is its own kind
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
    const me = await P.state('game.table.actor.emoteName');
    await P.until(`game.table.state.lab?.dig?.ready`, 20000);
    const d = await fits();
    const min = w < 900 ? 72 : 120; // (big pictures: at least 72 px on a phone, 120 px on a tablet)
    check(`games lab · who is it: on a ${w}×${h} screen the clue and the pictures fit the table's board without overlapping, under the shared row of rings and clear of the ✕ and the full-screen button (pictures ≥ ${min} px, the clue at least a third of the board), the dig too; "it's me!" (a spin) when the mystery is the friend's own kind`,
      q.ok && d.ok && q.clear && d.clear && q.rings === 2 && d.n === 4 && q.card >= min && d.card >= min && q.use >= 0.33 && d.use >= 0.33 && me === 'spin' && !P.errs.length, JSON.stringify({ w, h, q, d, me, page: P.errs }));
    await P.ctx.close();
  }

  // the first dig shows how (owner's play test 3: "when you see the sand for the first time it is not clear you need to
  // wipe"): the friend digs a big pawful first, the hand rubs the sand while he does not dig, and goes when he digs; a dig
  // whose gate opened after his own strokes counts for the lesson (the coach's 'dig'), one the friend dug alone does not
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

    // and a dig he never touches: the friend's big pawfuls when he is stuck (the table's nudge) dig it open alone; the
    // pictures come, but the lesson does not count (he has not dug: second review of play test 3, 5)
    const Q = await labPage({ browser, base, game: 'whois', before: `(game.coach.ready?.(), ${digFirst})` });
    await Q.until(`game.table.state.lab?.dig?.ready`, 20000);
    let n = 0;
    for (; n < 40 && !(await Q.state('game.table.state.lab?.on')); n++) {
      await Q.state(`(game.table.plugin.nudge(game.table), 1)`);
      await Q.state('window.__t0 = game.time'); await Q.until('game.time > __t0 + 0.4', 10000);
    }
    const alone = await Q.state(`({ on: !!game.table.state.lab?.on, digs: game.table.g.cur.dig.digs, learn: game.save.learn?.dig ?? 0, learned: game.coach.learned('dig') })`);
    check('games lab · who is it: a dig the friend opened alone (he never touched the sand) shows the pictures but does not count for the lesson',
      alone.on && alone.digs === 0 && alone.learn === 0 && !alone.learned && !Q.errs.length, JSON.stringify({ n, alone, page: Q.errs }));
    await Q.ctx.close();
  }
}

const level1 = (s) => s.level === 1;
