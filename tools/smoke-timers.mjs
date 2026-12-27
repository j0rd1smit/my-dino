// Smoke steps for owned timers and the camera's owner (#80, notes/engine-review.md §5 steps 8 and 10):
// - a timer can name its owner (a dinosaur, or 'night' / 'morning'); a dinosaur that leaves the park takes its timers
//   with it, and a night that ends at once leaves no bedtime timer behind;
// - the camera is lent to one owner at a time ('visit', 'grow', 'reward'): only that owner gives it back.
// Part of the full suite (tools/smoke.mjs calls timerSteps), in a page of its own (dev/scenarios.json "call-over");
// it runs alone too:
//   node tools/smoke-timers.mjs            (BASE=http://localhost:8244 for another server)
// Every wait is on the game's own state or clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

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
  const wait = (js, ms = 60000) => gameWait(tp, js, ms, 100).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__tmT = game.time, 1)'); await wait(`game.time > window.__tmT + ${sec}`, 90000); };
  const calm = '(game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), 1)';

  await tp.goto(base + '/?try=call-over&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 2');
  await state(calm);

  // 1. a dinosaur that leaves the park (a trip to the other place) takes its timers with it; somebody else's stay
  await state(`(() => { const a = game.actors[0]; window.__left = a; window.__fired = [];
    game.after(4, () => window.__fired.push('mine'), a); game.after(4, () => window.__fired.push('nobody')); game.after(0, () => { game.cancel(a); }); game.after(0, () => window.__fired.push('same-step'), a); return 1; })()`);
  await gameSeconds(0.5);
  const sameStep = await state('JSON.stringify(window.__fired)');
  await state('(game.after(4, () => window.__fired.push("mine"), window.__left), 1)');
  const went = await state('game.goToArea("valley")');
  await wait('!game.travelling && game.save.area === "valley"', 60000);
  await gameSeconds(5);
  const left = JSON.parse(await state('JSON.stringify({ fired: window.__fired, owned: game.timers.filter((t) => t.owner === window.__left).length, removed: window.__left.removed })'));
  check('owned timers (#80): a dinosaur that leaves the park takes its timers with it (also one due in the same step); others still run',
    sameStep === '[]' && went && left.removed && left.owned === 0 && JSON.stringify(left.fired) === '["nobody"]', JSON.stringify({ sameStep, went, left }));

  // 2. a night that ends at once leaves no bedtime timer: in the morning nobody falls asleep
  await gameSeconds(2);
  await state('(game.setNight(true), game.setNight(false), 1)');
  const nightTimers = await state('game.timers.filter((t) => t.owner === "night").length');
  await gameSeconds(3.5);
  const asleep = await state('game.actors.filter((a) => a.asleep).length');
  check('…a night that ends at once leaves no bedtime timers: nobody falls asleep in the morning', nightTimers === 0 && asleep === 0, JSON.stringify({ nightTimers, asleep }));

  // 3. the camera has one owner: a scene that is not the owner cannot take it back; the owner can; nobody left owning it: it goes back
  const cam = JSON.parse(await state(`(() => { const W = game.world, a = game.actors[0], r = {};
    game._closeUp(a, 0.7, 1, 0.28, 1, 'grow'); r.owner = W.camFocus?.owner;
    game._endCloseUp('visit'); r.afterOther = W.camFocus?.owner ?? null;
    r.rewardLet = W.release('reward'); r.stillGrow = W.camFocus?.owner ?? null;
    game._endCloseUp('grow'); r.afterOwner = W.camFocus?.owner ?? null;
    game._closeUp(a, 0.7, 1, 0.28, 1, 'grow'); return JSON.stringify(r); })()`));
  await gameSeconds(0.5); // (no growing-up show is on: the frame's owner check gives the camera back to the park)
  const orphan = await state('game.world.camFocus?.owner ?? null');
  check('…the camera has one owner at a time: only the owner gives it back, and with no live owner it goes back to the park',
    cam.owner === 'grow' && cam.afterOther === 'grow' && cam.rewardLet === false && cam.stillGrow === 'grow' && cam.afterOwner === null && orphan === null, JSON.stringify({ cam, orphan }));

  // 4. a real close-up: opened and closed, the camera comes back and nothing of it stays
  const opened = await state('game.openVisit(game.actors[0])');
  await wait('game.mode === "visit" && game.world.camFocus?.owner === "visit"', 30000);
  await state('(game.closeVisit(), 1)');
  await gameSeconds(1);
  const closed = JSON.parse(await state('JSON.stringify({ mode: game.mode, cam: game.world.camFocus?.owner ?? null, frozen: game.actors.filter((a) => a.frozen).length })'));
  check('…a close-up lends the camera to "visit" and gives it back when it closes', opened && closed.mode === 'play' && closed.cam === null && closed.frozen === 0, JSON.stringify({ opened, closed }));

  // 3. a picture whose render silently does nothing is not kept (it left the plaster behind as the toothbrush, in the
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
  check('…a picture that failed to draw is not kept (no plaster left behind as the toothbrush); the next ask draws it', !pic.kept && pic.badInk === 0 && pic.goodInk > 500 && pic.keptNow && pic.goodInk !== pic.plaster, JSON.stringify(pic));

  check('…no page errors in the timer and camera steps', !errs.length, errs.slice(0, 3).join(' | '));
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
