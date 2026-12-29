// Smoke steps for the places (#144, #114) that need the page: six windows on a phone held sideways (two columns, the
// park framed beside them) and on a tablet, and the volcano island's window picture as drawn. Their rules (a nest that
// fits nowhere opens the next place, a loaded park opens one for whoever does not fit, the ladder's order, a newer
// game's decoration kept, the island's sights) are node tests: tools/sim/places.test.mjs. Part of the full suite
// (tools/smoke.mjs calls placesSteps); it runs alone too:
//   node tools/smoke-places.mjs            (BASE=http://localhost:8244 for another server)
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, timedOut } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function placesSteps({ browser, base, check }) {
  const errs = [];
  // (#114) six places (the volcano island, December 2026) on a phone held sideways (844×390, and a small one, 667×375):
  // the windows need a second column, every one at least 50 px, and the park is framed right of it (hud.leftInset →
  // world.js _layout): no window over the park's left rim; on a tablet one column, no inset
  for (const [w, h, two] of [[844, 390, true], [667, 375, true], [1024, 768, false]]) {
    const pc = await browser.newContext({ viewport: { width: w, height: h } });
    const pp = await pc.newPage();
    if (+process.env.CPU > 1) await (await pc.newCDPSession(pp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
    pp.on('pageerror', (e) => errs.push(e.message));
    await pp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&lang=en', { waitUntil: 'load' });
    await gameWait(pp, 'window.game && game.started && game.mode === "play"', 60000, 100);
    await pp.evaluate(() => { game.applyUnlock('island'); for (const d of game.save.dinos) if (d.area === 'island') d.area = 'valley'; game.save.dinos[0].area = game.save.dinos[1].area = 'island'; game.goToArea('island'); });
    await gameWait(pp, 'game.save.area === "island" && !game.travelling && game.actors.length === 2', 60000, 100).catch(timedOut());
    await gameWait(pp, 'game.world.view.left === game.hud.leftInset', 10000, 100).catch(timedOut());
    const r = JSON.parse(await pp.evaluate(`(() => {
      const wins = [...document.querySelectorAll('.areas .win')].map((e) => e.getBoundingClientRect());
      const right = Math.max(...wins.map((b) => b.right)), cols = new Set(wins.map((b) => Math.round(b.left))).size, bottom = Math.max(...wins.map((b) => b.bottom));
      const W = game.world, b = W.bounds, c = W._cam, v = new (c.position.constructor)(), door = game.hud.door.getBoundingClientRect();
      let rim = Infinity; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + (i / 12) * Math.PI; v.set(Math.cos(a) * b.rx, 0, Math.sin(a) * b.rz).project(c); rim = Math.min(rim, (v.x + 1) / 2 * innerWidth); }
      return JSON.stringify({ n: wins.length, cols, right: Math.round(right), rim: Math.round(rim), left: W.view.left, size: Math.round(Math.min(...wins.map((b) => Math.min(b.width, b.height)))), bottom: Math.round(bottom), door: Math.round(door.height ? door.top : innerHeight) });
    })()`));
    check(two ? `places (#114): six places on a phone held sideways (${w}×${h}): a second column of windows, none under 50 px, the park framed right of it` : '…six places on a tablet: one column, the park framed as before',
      r.n === 6 && r.bottom <= r.door && (two ? r.cols === 2 && r.left > 0 && r.rim >= r.right - 4 && r.size >= 50 : r.cols === 1 && r.left === 0), JSON.stringify(r));
    if (!two) { // the island's own window picture, as drawn (the rest of the island is a node test)
      const ink = await pp.evaluate(() => { const c = game.icons.theme('island'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (c.width * c.height); });
      check('…the volcano island has its own window picture, drawn; no page errors', ink > 0.3 && !errs.length, JSON.stringify({ ink, errs }));
    }
    await pc.close();
  }
}

// ------------------------------------------------------------------ alone: node tools/smoke-places.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await placesSteps({ browser, base, check });
  console.log(`places: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
