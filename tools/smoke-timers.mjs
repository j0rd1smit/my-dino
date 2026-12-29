// Smoke steps for what owned timers (#80) left to the browser: a picture that failed to draw is not kept (it needs the
// real drawing of the icons). The timers and the camera's owner themselves are node tests: tools/sim/timers.test.mjs.
// Part of the full suite (tools/smoke.mjs calls timerSteps), in a page of its own (dev/scenarios.json "call-over");
// it runs alone too:
//   node tools/smoke-timers.mjs            (BASE=http://localhost:8244 for another server)
// Every wait is on the game's own state or clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, soft } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function timerSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = soft((js, ms = 60000) => gameWait(tp, js, ms, 100));
  const calm = '(game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), 1)';

  await tp.goto(base + '/?try=call-over&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 2');
  await state(calm);

  // (the timers and the camera's owner: in node, tools/sim/timers.test.mjs; what stays here needs the real drawing)

  // a picture whose render silently does nothing is not kept (it left the plaster behind as the toothbrush, in the
  // care tile and its pocket, for the rest of a session: play test of 27 Dec 2026); the next ask draws it right
  const pic = JSON.parse(await state(`(() => {
    const I = game.icons, ink = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; };
    I.item('plaster'); I.cache.delete('item:toothbrush');
    const real = I.renderer.render; I.renderer.render = () => {};
    const bad = I.item('toothbrush'), kept = I.cache.has('item:toothbrush');
    I.renderer.render = real;
    const good = I.item('toothbrush');
    return JSON.stringify({ kept, badInk: ink(bad), goodInk: ink(good), keptNow: I.cache.get('item:toothbrush') === good, plaster: ink(I.item('plaster')) });
  })()`));
  check('pictures (#80 review): a picture that failed to draw is not kept (no plaster left behind as the toothbrush); the next ask draws it', !pic.kept && pic.badInk === 0 && pic.goodInk > 500 && pic.keptNow && pic.goodInk !== pic.plaster, JSON.stringify(pic));

  check('…no page errors in the picture step', !errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// run alone: node tools/smoke-timers.mjs
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  await timerSteps({ browser, base, check: (n, ok, x = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${n} ${ok ? '' : x}`); if (!ok) bad++; } });
  await browser.close();
  process.exit(bad ? 1 : 0);
}
