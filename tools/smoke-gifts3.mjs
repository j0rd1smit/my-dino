// Smoke steps for the gift ladder's third wave (rungs 85–90, December 2026): three outfits (ski goggles, a tutu, a
// knight's helmet), two decorations (a treasure chest, a snow globe) and the volcano island (the sixth place, whose own
// steps are in tools/smoke-places.mjs). What they do, and their place on the ladder, is checked in node (#184:
// tools/sim/gifts-outfits.test.mjs, gifts-decor.test.mjs); here only what needs a browser: their pictures in the pockets
// (pixels). Part of the full suite (tools/smoke.mjs calls gifts3Steps as the section "gifts3"), and it runs alone:
//   node tools/smoke-gifts3.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "play-together" scenario, in its test slot).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait } from './smoke-lib.mjs';

export const GIFT_OUTFITS3 = { skigoggles: 'eyes', tutu: 'neck', knight: 'hat' };
export const GIFT_DECOR3 = ['treasure', 'snowglobe'];
export const WAVE3 = ['skigoggles', 'island', 'tutu', 'treasure', 'knight', 'snowglobe'];

/** ctx: { browser, base, check }. */
export async function gifts3Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); // (CPU=4: as on a slow machine)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 30000) => gameWait(tp, js, ms, 100);
  await tp.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games,favourites&nosw=1&still=0', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length && game.mode === "play"', 60000);

  // the three outfits and the two decorations have their pictures in their pockets (not an empty square)
  const blank = await state(`(() => {
    const empty = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; };
    return { outfits: ${JSON.stringify(Object.keys(GIFT_OUTFITS3))}.filter((id) => empty(game.icons.outfit(id))), decor: ${JSON.stringify(GIFT_DECOR3)}.filter((id) => empty(game.icons.decor(id))) };
  })()`);
  check('third wave: ski goggles, a tutu, a knight\'s helmet, the treasure chest and the snow globe each have a picture in their pocket; no page errors',
    !blank.outfits.length && !blank.decor.length && !errs.length, JSON.stringify({ blank, page: errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-gifts3.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await gifts3Steps({ browser, base, check });
  console.log(`gifts3: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
