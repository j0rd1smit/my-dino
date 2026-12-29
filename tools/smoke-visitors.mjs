// Smoke steps for the visitors (#110) that need the page: the perch's picture as drawn, and a real click on the
// Pteranodon on its perch with nothing of the HUD over it. Their rules (no visitor without its perch or pond, the
// landing, a tap that pays nothing, night, a close-up, an area switch and a reload) are node tests:
// tools/sim/visitors.test.mjs. Part of the full suite
// (tools/smoke.mjs calls runVisitors), in a park of its own (dev/scenarios.json "play-together"); it runs alone too:
//   node tools/smoke-visitors.mjs            (BASE=http://localhost:8244 for another server)
// Every wait is on the game's own clock (game.time) or its state, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance, soft } from './smoke-lib.mjs';

/** Opens its own page in `browser`, runs the steps, closes it. check(name, ok, extra) as in smoke.mjs. */
export async function runVisitors({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`${e.message} (${(e.stack ?? '').split('\n').slice(1, 3).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  const state = (js) => page.evaluate(js);
  const until = soft((js, ms = 30000) => gameWait(page, js, ms, 100));
  const gameSeconds = async (sec) => { await state('(window.__vT = game.time, 1)'); await until(`game.time > window.__vT + ${sec}`, 60000); };
  const ready = async () => {
    await until('window.game && game.started && game.actors.length === 3 && game.mode === "play"', 60000);
    // a stage of its own: nothing new lands, nobody asks for anything, no ouch, no button by the clock
    await state('(game.save.settings.ouch = false, game.wishes.off = true, game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), game._checkMeter = () => {}, game.save.playT = -1e9, 1)');
  };
  const calm = () => state('(() => { for (const a of game.actors) { if (a.fav) game.favourites._end?.(a.fav); a.stop(); a.setState("idle"); a.idleFor = 60; } return 1; })()');
  const sitting = 'game.visitors.here.ptero === "sit"';
  const T0 = Date.now();
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await ready();
  const st = () => state('({ stars: game.save.stars, xp: game.save.dinos.reduce((s, d) => s + d.xp, 0), rewards: game.save.rewards })');
  // where on the screen to touch a point (js: a world point), with nothing in front of it: a dinosaur in the way walks
  // off to a front corner (its hit spheres follow on the next frame), toys go home
  const aimAt = async (pointJs) => {
    let r = null;
    for (let k = 0; k < 4; k++) {
      r = await state(`(() => { game.items.clear(); const V = game.visitors, s = (${pointJs}).project(game.camera), x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight, ray = game._ray(x, y), a = game._pickActor(ray);
        if (a) { const b = game.world.bounds; a.stop(); a.pos.set(${k % 2 ? -1 : 1} * 0.8 * b.rx, 0, 0.6 * b.rz); a._place(); a.setState('idle'); a.idleFor = 60; }
        return { x, y, pick: V.pick(ray), actor: a?.data.sp ?? null, item: game.items.pick(ray)?.kind ?? null, canvas: document.elementFromPoint(x, y) === game.canvas, taps: V.taps }; })()`);
      if (!r.actor) return r;
      await gameSeconds(0.5);
    }
    return r;
  };

  // (the visitors' rules are node tests: tools/sim/visitors.test.mjs; what stays here needs the page: the perch's picture
  // as drawn, and a real click on the Pteranodon where it sits, with nothing of the HUD over it)
  const perch = await state(`(() => { game.save.unlocked.push('perch'); game.hud.refreshTray?.(); const it = game.decor.add('perch'); game._decorChanged();
    const icon = game.icons.decor('perch'); return { saved: game.here.decor.some((d) => d.id === 'perch'), icon: !!icon?.width }; })()`);
  check('visitors (#110): the perch has its picture for the places pocket', perch.saved && perch.icon, JSON.stringify(perch));
  await calm();
  await state('(() => { const V = game.visitors, f = V._flap.bind(V); window.__flaps = 0; V._flap = (t) => { if (V.pt.st === "sit") window.__flaps++; f(t); }; V.callNow("ptero"); return 1; })()');
  const landed = await until(sitting, 40000);
  await calm();
  const at = await aimAt('game.visitors.ptero.position.clone().setY(game.visitors.ptero.position.y + 0.6)');
  const before = await st();
  if (landed && at.pick === 'ptero' && at.canvas && !at.actor && !at.item) await page.mouse.click(at.x, at.y);
  const flap = await state('({ flaps: window.__flaps, taps: game.visitors.taps, st: game.visitors.here.ptero })');
  await gameSeconds(1);
  const after = await st();
  check('…the Pteranodon on its perch: nothing of the HUD lies over it, and a real click on it is a flap (nothing paid)',
    landed && at.pick === 'ptero' && !at.actor && !at.item && at.canvas && flap.taps === at.taps + 1 && flap.flaps === 1 && JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ landed, at, flap, before, after }));

  check('visitors: no page errors', errs.length === 0, errs.join('\n'));
  console.log(`visitors: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-visitors.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  await runVisitors({ browser, base, check });
  await browser.close();
  process.exit(failed ? 1 : 0);
}
