// Smoke steps for the two species after the first fourteen (December 2026, the second wave): the Dilophosaurus (the crest
// dance, the singing stepping stones) and the Therizinosaurus (the tummy scratch, the springy fruit tree). Part of the full
// suite (tools/smoke.mjs calls species4Steps after species3), and it runs alone too:
//   node tools/smoke-species4.mjs            (BASE=http://localhost:8243 for another server)
// Their logic runs in node (tools/sim/species4.test.mjs, #184): built and dressed at every stage, the close-up's own
// tricks, their favourite things, a tap on the stones and the tree, the tree's turn, eating and sleeping, an old save with
// the first fourteen. What stays here is what node cannot see: they are drawn in a real page (WebGL), dressed, with no page
// error. It opens a page of its own (the "two-more" scenario in its test slot). Every wait is on the game's own clock
// (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const SPECIES4 = ['dilophosaurus', 'therizinosaurus'];

/** ctx: { browser, base, check }. */
export async function species4Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  await tp.goto(base + '/?try=two-more&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 2 && game.mode === "play"');

  // drawn: the two dressed in the jungle by their stepping stones and fruit tree, a few seconds of play, frames drawn, no
  // page error
  const f0 = await state(`(async () => {
    const { applyOutfit } = await import('./src/dino/outfits.js');
    game._checkMeter = () => {}; game.save.settings.ouch = false; game.wishes.off = true;
    for (const a of game.actors) { a.data.outfit = { hat: 'party', eyes: 'glasses', neck: 'scarf' }; applyOutfit(a.model, a.data.outfit); }
    return game.renderer.info.render.frame;
  })()`);
  await advance(tp, 3);
  const drawn = await state(`({ sp: [...new Set(game.actors.map((a) => a.data.sp))].sort().join(), dressed: game.actors.every((a) => a.model.attachments.length > 0), frames: game.renderer.info.render.frame - ${f0} })`);
  check('December 2026, the second wave: the Dilophosaurus and the Therizinosaurus are drawn in a real page (WebGL), dressed, with no page error',
    drawn.sp === [...SPECIES4].sort().join() && drawn.dressed && drawn.frames > 0 && !errs.length, JSON.stringify({ ...drawn, page: errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-species4.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed = true; }; // (V=1: the numbers of a pass too)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await species4Steps({ browser, base, check });
  console.log(`species 4: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
