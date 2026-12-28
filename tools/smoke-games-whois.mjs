// Smoke steps for "Who is it?" at the games table (the games lab: it replaced whose shadow and the fossil dig). Run by the
// games section (tools/smoke-games.mjs).   GAME=whois node tools/smoke-games.mjs   (only this game's steps follow the table's)

/** ctx: { browser, base, check, labPage }. */
export async function steps({ browser, base, check, labPage }) {
  const { ctx, state, until, tap, errs } = await labPage({ browser, base, game: 'whois' });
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
      b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); window.__rushed = ${k}; }; game.every(f); })()`);
  const s0 = await state(L), p0 = await pics();
  const menu = await state('game.table.state.all');
  check('games lab · who is it: in the menu instead of whose shadow and the fossil dig; level 0: 3 rounds, the dig last; 3 colour pictures; the clue is a side view, never one of the pictures',
    menu.includes('whois') && !menu.includes('shadow') && !menu.includes('fossil') && s0.level === 0 && s0.rounds === 3 && s0.kinds[2] === 'dig' && s0.kinds.slice(0, 2).every((k) => k !== 'dig')
      && s0.choices.length === 3 && s0.choices.includes(s0.target) && !p0.same && p0.clueSize[0] !== p0.clueSize[1] && !errs.length,
    JSON.stringify({ menu, s0: { level: s0.level, kinds: s0.kinds, choices: s0.choices, target: s0.target }, p0, page: errs }));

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
  const right = await state(`({ s: ${L}, found: document.querySelector('.wcard[data-i="${ri}"]').classList.contains('found'), rev: !!document.querySelector('.wclue.rev') })`);
  check('games lab · who is it: a wrong pick shakes its head, says its name and dims; a tap in the next 1.2 s only wiggles; then the right one finishes the round (and the clue shows who it was)',
    after.no && after.s.faded.includes(s1.choices[wi]) && after.s.locked > 0.8 && !after.s.done && locked.wig && !locked.s.done && locked.s.log[0].wrong === 1
      && said.includes(await name(s1.choices[wi])) && right.s.done && right.found && right.rev && right.s.log[0].first === false && right.s.log[0].score === 0.25 && !right.s.log[0].rushed,
    JSON.stringify({ after: { faded: after.s.faded, locked: after.s.locked, no: after.no }, locked: { wig: locked.wig, log: locked.s.log[0] }, said, right: { log: right.s.log[0], found: right.found, rev: right.rev } }));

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
  const endA = await state(`({ last: game.table.state.last, rec: game.save.games.whois, result: document.querySelector('.gtable').dataset.result })`);
  check('games lab · who is it: the dig is the last round: waiting slots that fill with light, the pictures pop in only once enough bone (and of the telling part) shows; the right pick blows the sand away and the dinosaur hops in',
    d0.slots === 3 && d0.shown === 0 && !d0.s.on && fr.length >= 1 && fr.every((f, i) => !i || f >= fr[i - 1]) && d1.log[2].gateFrac >= 0.35 && (d1.log[2].gateKey >= 0.4 || d1.log[2].gateFrac >= 0.55)
      && hop.dino && hop.glow && hop.gone && endA.result === 'together' && endA.last?.game === 'whois' && endA.last.r === 1,
    JSON.stringify({ d0: { slots: d0.slots, shown: d0.shown }, fr, gate: d1.log[2], hop, endA: { last: endA.last, result: endA.result } }));
  check('games lab · who is it: random fast taps: the rushed rounds are not scored, the next look is longer and the pictures then come one by one; his level does not move up',
    r2.log[1].rushed && r2.log[1].score === null && r3.log[2].rushed && r3.log[2].score === null && r3.extra >= 0.5 && endA.rec.level === 0 && JSON.stringify(endA.rec.recent) === '[0.25]'
      && endA.rec.played === 1 && JSON.stringify(await state('__bad')) === '[]' && !errs.length,
    JSON.stringify({ r2: r2.log[1], r3: r3.log[2], extra: r3.extra, rec: endA.rec, bad: await state('__bad'), page: errs }));

  // a clean game (each right on the first try, after a look): a level up
  await until(`game.table.state.phase === 'menu'`, 20000);
  await tap('.ggame[data-game="whois"]');
  for (let k = 0; k < 3; k++) {
    await until(`${L} && ${L}.at === ${k} && (${L}.on || ${L}.dig?.ready) && !${L}.done`, 30000);
    if ((await state(L)).kind === 'dig') await dig();
    await state('window.__t = game.table.g.clock'); await until(`game.table.g.clock - __t > 0.8`, 10000);
    const s = await state(L);
    await tap(`.wcard[data-i="${s.choices.indexOf(s.target)}"]`);
  }
  await until(`game.table.state.phase === 'end'`, 30000);
  const endB = await state(`game.save.games.whois`);
  check('games lab · who is it: a clean game (every picture right first time, after a look) moves his level up one, and starts it fresh',
    endB.level === 1 && endB.recent.length === 0 && endB.played === 2 && JSON.stringify(await state('__bad')) === '[]' && !errs.length, JSON.stringify({ endB, bad: await state('__bad'), page: errs }));

  // the friend: he hesitates (8 s after the pictures came) → it acts the mystery out; a tap on it is "help me" (it acts again)
  await until(`game.table.state.phase === 'menu'`, 20000);
  await tap('.ggame[data-game="whois"]');
  await until(`${L} && ${L}.on`, 20000);
  const c0 = await state(L);
  const act = await state(`(async () => (await import('./src/scenes/games/whois-deal.js')).charadeOf(${JSON.stringify(c0.target)}))()`);
  await until(`${L}.charades > 0`, 30000);
  const auto = await state(`({ s: ${L}, emote: game.table.actor.emoteName, since: +(game.table.g.clock - game.table.g.cur.shownAt).toFixed(1) })`);
  await state('window.__t = game.table.g.clock'); await until(`game.table.g.clock - __t > 2.6`, 10000);
  await state(`game.table.tapScene(game.table.actor)`);
  const asked = await state(L);
  const want = { honk: 'ooh', hops: 'hop' }[act] ?? act;
  check('games lab · who is it: when he hesitates the friend acts the mystery out (8 s after the pictures came); a tap on the friend asks it again (the round then scores at most a quarter)',
    level1(c0) && auto.since >= 7.9 && auto.since < 9 && auto.emote === want && auto.s.log[0].charade && asked.charades === 2 && asked.log[0].asked && !errs.length,
    JSON.stringify({ act, auto: { since: auto.since, emote: auto.emote, log: auto.s.log[0] }, asked: { charades: asked.charades, log: asked.log[0] }, page: errs }));
  // stuck 20 s: the right picture wiggles (the table's nudge)
  await until(`game.table._nudged === true`, 40000);
  const nudge = await state(`({ el: document.querySelector('.wcard.wiggle')?.dataset.sp ?? null, sig: ${L}.log[0].nudged })`);
  check('games lab · who is it: stuck for 20 s, the right picture wiggles (the friend helps)', nudge.el === c0.target && nudge.sig, JSON.stringify(nudge));
  await state('game.hud.xPress()');
  await until(`game.mode === 'play'`, 10000);
  const left = await state('game.save.games.whois');
  check('games lab · who is it: left in the middle without a wrong pick: nothing moves yet (twice in a row would be a level up)', left.level === 1 && left.quitClean === 1 && left.played === 2, JSON.stringify(left));
  await ctx.close();

  // layouts: a landscape phone and a tablet (a quick round and the dig); "it's me!" when the mystery is its own kind
  for (const [w, h] of [[844, 390], [1180, 820]]) {
    const P = await labPage({ browser, base, w, h });
    const fits = async () => P.state(`(() => { const b = document.querySelector('.gboard').getBoundingClientRect(), c = game.table.g.cur, V = { w: innerWidth, h: innerHeight };
      const r = (e) => { const x = b.left + e.offsetLeft, y = b.top + e.offsetTop; return { x0: x, y0: y, x1: x + e.offsetWidth, y1: y + e.offsetHeight, s: Math.min(e.offsetWidth, e.offsetHeight) }; }; // (not the rectangle: a picture pops in scaled)
      const clue = r(c.clue.el), cards = c.cards.map(r), x = document.querySelector('.xbtn')?.getBoundingClientRect();
      const inside = (q) => q.x0 >= b.left - 1 && q.y0 >= b.top - 1 && q.x1 <= b.right + 1 && q.y1 <= b.bottom + 1 && q.x1 <= V.w && q.y1 <= V.h;
      const apart = (p, q) => p.x1 <= q.x0 + 1 || q.x1 <= p.x0 + 1 || p.y1 <= q.y0 + 1 || q.y1 <= p.y0 + 1;
      return { kind: c.R.kind, ok: inside(clue) && cards.every(inside) && cards.every((q) => apart(q, clue)) && cards.every((q, i) => cards.every((p, j) => i === j || apart(p, q))),
        card: Math.round(Math.min(...cards.map((q) => q.s))), clue: [Math.round(clue.x1 - clue.x0), Math.round(clue.y1 - clue.y0)] }; })()`);
    const trex = '["trex",4,2,null]';
    await P.state(`(async () => { const m = await import('./src/scenes/games/whois.js'); m.forceNext([{ kind: 'shadow', target: ${trex}, choices: [["stegosaurus",1,2,null], ${trex}, ["brachiosaurus",1,2,null]], ob: {}, key: 'head' },
      { kind: 'dig', target: ["triceratops",1,2,null], choices: [["triceratops",1,2,null], ["stegosaurus",1,2,null], ["trex",4,2,null]], ob: { tilt: 8 }, key: 'head' }]);
      game.table.palmUntil = 0; game.table.start('whois'); })()`);
    await P.until(`game.table.state.lab?.on`, 20000);
    const q = await fits();
    await P.tap('.wcard[data-i="1"]');
    await P.until(`game.table.actor.emoteName === 'spin' || game.table.g.clock - game.table.g.cur.shownAt > 3`, 10000);
    const me = await P.state('game.table.actor.emoteName');
    await P.until(`game.table.state.lab?.dig?.ready`, 20000);
    const d = await fits();
    check(`games lab · who is it: on a ${w}×${h} screen the clue and the pictures fit the table without overlapping (pictures ≥ 56 px), the dig too; "it's me!" (a spin) when the mystery is the friend's own kind`,
      q.ok && d.ok && q.card >= 56 && d.card >= 56 && me === 'spin' && !P.errs.length, JSON.stringify({ q, d, me, page: P.errs }));
    await P.ctx.close();
  }
}

const level1 = (s) => s.level === 1;
