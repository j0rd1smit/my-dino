// Smoke steps for touching (play test with parents, December 2026: #130 food, #131 petting, #132 holding still): what is
// left of them for the browser. The rules moved to node (#184, notes/testing.md), 10 seeds, each check proven against a
// broken game: food let go beside the one that wishes for it, far from everybody, on refused meat (#155), the food
// picture's quick second tap, taps and a stroke for a cuddle, a tap on a toy-wisher, a walking dinosaur that is touched
// (tools/sim/touch-feed-pet.test.mjs), and a finger on a body before the ball at its feet (tools/sim/touch.test.mjs).
// Left here: a real finger (touch events through the browser) drags a food picture out of the pocket and lets go over the
// park, and the HUD hands the game the food at the finger's point (the pocket's picture, the browser's hit test and touch
// events: ui/hud.js _endDrag → game.useItem(id, x, y), what the node tests call). And a big toy carried by a real finger
// onto the toy box as the browser draws it, on a tablet and two phones (#127: the box's place is CSS, the strip the game
// puts toys away in is hud.bottomInset; node fixes that strip at 100 px, tools/sim/toysaway.test.mjs).
// Part of the full suite (tools/smoke.mjs calls runTouch in a page of its own), and it runs alone too:
//   node tools/smoke-touch.mjs          (BASE=http://localhost:8244 for another server)
// The park is dev/scenarios.json "play-together": a grown-up T. rex, a kid Triceratops and a baby Stegosaurus.
// Every wait is on the game's own clock or state, never the wall clock alone.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, soft } from './smoke-lib.mjs';

/** ctx: { page, state, until, check, cdp }. */
export async function touchSteps({ page, state, until, check, cdp }) {
  const wait = soft((js, ms = 30000) => until(js, ms));
  await state('(game._checkMeter = () => {}, game.save.settings.ouch = false, 1)');
  await wait('!game.presentFlying', 20000);
  await state('(game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  await state(`(() => {
    const G = game;
    G.fx.bubbleAt = () => null; // (a wish's bubble takes a finger first: none here)
    window.__t = {
      // a quiet stage: no game, no wish, nothing lying about, everybody awake and standing about (the others frozen at the back)
      quiet(sp) {
        G._visitDue = null; G.together.end('test'); G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
        G.wishes.off = true; G.squabble?.cancel(); G.items.clear(); G._clearHeld(); G.hud.closeTray();
        for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
        const B = G.world.bounds; let k = 0;
        for (const a of G.actors) { a.data.ouch = null; a.mud = null; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.stop(); a.setState('idle'); a.idleFor = 30; a.cool = {}; a.cud = 0; a.touchedAt = -1e9; a.stillT = 0;
          a.frozen = a.data.sp !== sp; if (a.frozen) a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); }
        G.freeStarT = 0; G.idle = 0;
        return 1;
      },
      onPark(x, y) { return document.elementFromPoint(x, y) === G.canvas; },
      // a spot on the grass far from everybody, on the park (no button over it)
      far(id) { for (let y = innerHeight * 0.9; y > innerHeight * 0.4; y -= 20) for (let x = innerWidth * 0.08; x < innerWidth * 0.92; x += 20) {
        const r = G._ray(x, y); if (this.onPark(x, y) && G._ground(r) && !G._pickActor(r) && !G.items.pick(r) && !G.decor.pick(r) && !G._feedTarget(id, x, y)) return [x, y]; } return null; },
    };
    return 1;
  })()`);

  // a real finger (touch events through the browser): down on the picture, along a line, up at the end
  const drag = async (from, to, n = 10) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1], id: 7 }] });
    for (let i = 1; i <= n; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * i / n, y: from[1] + (to[1] - from[1]) * i / n, id: 7 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const picture = (id) => state(`(() => { if (game.hud.open !== 'food') game.hud._cat('food'); const r = game.hud.pocket.querySelector('.item[data-id="${id}"]')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);

  // 1. #130: a food picture dragged out of the pocket with a real finger and let go over the park: the game is given that
  // food at the point where the finger let go (what happens to it there is node's: tools/sim/touch-feed-pet.test.mjs), and
  // the park under the finger gets no touch of its own (a drop, never a touch on what lies there: #155)
  {
    await state('__t.quiet("triceratops")');
    const from = await picture('fern');
    await state('new Promise((ok) => setTimeout(() => ok(1), 300))'); // (the pocket pops open)
    const to = await state('__t.far("fern")');
    await state(`(() => { window.__use = []; window.__downs = 0; window.__use0 = game.useItem; window.__down0 = game._down;
      game.useItem = function (...a) { window.__use.push(a); return window.__use0.apply(this, a); };
      game._down = function (e) { window.__downs++; return window.__down0.call(this, e); }; return 1; })()`);
    if (to && from) await drag(from, to);
    const got = await state('(() => { const r = { use: window.__use.map((u) => [u[0], Math.round(u[1] ?? -1), Math.round(u[2] ?? -1)]), downs: window.__downs }; game.useItem = window.__use0; game._down = window.__down0; return r; })()');
    const at = got.use[0] ?? [];
    check('a food picture dragged out of the pocket with a real finger and let go over the park is put down where the finger let go, and the park under it gets no touch of its own (#130, #155)',
      !!from && !!to && got.use.length === 1 && at[0] === 'fern' && Math.hypot(at[1] - to[0], at[2] - to[1]) < 3 && got.downs === 0, JSON.stringify({ from, to, got }));
  }
  // 2. #127: a big toy carried with a real finger onto the toy box where the browser draws it is put away, on a tablet and
  // on two phones. What the box does is node's (tools/sim/toysaway.test.mjs, with a strip fixed at 100 px); here the
  // layout: the box the child sees shows up while the toy is carried, lies in the strip the game treats as "put away"
  // (below innerHeight − bottomInset: hud.js), and nothing over it takes the finger.
  for (const [w, h] of [[1024, 768], [844, 390], [667, 375]]) {
    if (w !== 1024) { await page.setViewportSize({ width: w, height: h }); await state('new Promise((ok) => setTimeout(() => ok(1), 400))'); }
    await state('__t.quiet("nobody")');
    // (put down where a finger can reach it: a point on the open grass near the middle of the screen, as his finger puts it
    // down. Put down by the game, it lands anywhere within ±0.4 of the park, and on a phone held sideways part of that is
    // under the buttons or off the screen: no point on it took the finger, #225)
    await state(`(() => { const G = game, I = G.items; if (I.isOut('trampoline')) return 1;
      for (const fy of [0.5, 0.45, 0.55, 0.4, 0.6]) for (const fx of [0.45, 0.4, 0.5, 0.35, 0.55, 0.3]) { const x = innerWidth * fx, y = innerHeight * fy, r = G._ray(x, y);
        if (__t.onPark(x, y) && G._ground(r) && !G._pickActor(r) && !I.pick(r) && !G.decor.pick(r)) { G.useItem('trampoline', x, y, true); return 1; } }
      G.useItem('trampoline', null, null, true); return 1; })()`);
    await wait('(() => { const t = game.items.tramps[0]; return t && t.landed && !t.held; })()', 15000);
    // a point on the trampoline where the game gives the finger to it (no dinosaur in front: Game._down's own rule)
    const from = await state(`(() => { const G = game, I = G.items, t = I.tramps[0], V = t.pos.constructor;
      for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { const q = new V(t.pos.x + i * 0.3, 0.3, t.pos.z + k * 0.3).project(G.camera), x = (q.x + 1) / 2 * innerWidth, y = (1 - q.y) / 2 * innerHeight;
        if (document.elementFromPoint(x, y) !== G.canvas) continue; const ray = G._ray(x, y); if (I.pick(ray)?.item === t && !G._pickActor(ray)) return [x, y]; }
      return null; })()`);
    const R = { w, h, from };
    // (none found: where it lay, and what is drawn over it, for the next look)
    if (!from) R.lay = await state(`(() => { const G = game, t = G.items.tramps[0]; if (!t) return 'none'; const q = t.pos.clone().setY(0.3).project(G.camera), x = (q.x + 1) / 2 * innerWidth, y = (1 - q.y) / 2 * innerHeight, el = document.elementFromPoint(x, y);
      return { pos: [+t.pos.x.toFixed(2), +t.pos.z.toFixed(2)], at: [Math.round(x), Math.round(y)], over: el ? (el === G.canvas ? 'canvas' : el.id || el.className || el.tagName) : null }; })()`);
    if (from) {
      const mid = [from[0], from[1] - 40];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1], id: 8 }] });
      for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0], y: from[1] - 40 * i / 6, id: 8 }] }); await state('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(1))))'); }
      // the box as drawn now (it shows while a toy is carried): its middle, and how much of it the game's strip holds
      Object.assign(R, await state(`(() => { const r = game.hud.box.getBoundingClientRect(), top = innerHeight - game.hud.bottomInset, cx = r.left + r.width / 2, cy = r.top + r.height / 2, el = document.elementFromPoint(cx, cy);
        return { carry: document.getElementById('hud').dataset.carry ?? '-', box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], strip: Math.round(top),
          inStrip: r.height ? +Math.max(0, Math.min(1, (r.bottom - top) / r.height)).toFixed(2) : 0, under: el ? (el === game.canvas ? 'canvas' : el.closest('.toybox') ? 'box' : (el.id || el.className || el.tagName)) : null, c: [cx, cy] }; })()`));
      const to = R.c;
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mid[0] + (to[0] - mid[0]) * i / 10, y: mid[1] + (to[1] - mid[1]) * i / 10, id: 8 }] }); await state('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(1))))'); }
      R.over = await state('document.getElementById("hud").dataset.carry ?? "-"');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      R.away = await wait('!game.items.isOut("trampoline") && !document.getElementById("hud").dataset.carry', 10000);
      R.owned = await state('game.toysOwned.includes("trampoline")');
    }
    // (the box's middle may show the canvas through it: the box takes no finger of its own, pointer-events none; what
    // matters is that no button or pocket is there)
    check(`a big toy carried with a real finger onto the toy box as it is drawn is put away, the box in the strip the game puts toys away in and nothing over it (#127, ${w} × ${h})`,
      !!from && R.carry === '1' && R.inStrip >= 0.75 && ['canvas', 'box'].includes(R.under) && R.over === 'over' && R.away && R.owned, JSON.stringify(R));
  }
  if (page.viewportSize().width !== 1024) await page.setViewportSize({ width: 1024, height: 768 });
  await state('(game.actors.forEach((a) => { a.frozen = false; }), game.wishes.off = false, 1)');
}

export async function runTouch({ browser, base, check, errors }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const page = await ctx.newPage();
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  let last = '';
  page.on('pageerror', (e) => errors.push(`${e.message} (touch, after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  if (+process.env.CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play"', 30000);
  await touchSteps({ page, state, until, cdp, check: (name, ok, extra) => { last = name; check(name, ok, extra); } });
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-touch.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const req = createRequire(import.meta.url);
  let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node-tools/')('playwright'); }
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed++; };
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  for (let run = 1; run <= (+process.env.RUNS || 1); run++) {
    const T0 = Date.now();
    await runTouch({ browser, base, check, errors });
    check('no page errors', errors.length === 0, errors.join('\n'));
    errors.length = 0;
    console.log(`touch run ${run}: ${((Date.now() - T0) / 1000).toFixed(0)} s, ${failed} failed so far`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
