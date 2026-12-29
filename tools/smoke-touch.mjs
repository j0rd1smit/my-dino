// Smoke steps for touching (play test with parents, December 2026: #130 food, #131 petting, #132 holding still): what is
// left of them for the browser. The rules moved to node (#184, notes/testing.md), 10 seeds, each check proven against a
// broken game: food let go beside the one that wishes for it, far from everybody, on refused meat (#155), the food
// picture's quick second tap, taps and a stroke for a cuddle, a tap on a toy-wisher, a walking dinosaur that is touched
// (tools/sim/touch-feed-pet.test.mjs), and a finger on a body before the ball at its feet (tools/sim/touch.test.mjs).
// Left here: a real finger (touch events through the browser) drags a food picture out of the pocket and lets go over the
// park, and the HUD hands the game the food at the finger's point (the pocket's picture, the browser's hit test and touch
// events: ui/hud.js _endDrag → game.useItem(id, x, y), what the node tests call).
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
