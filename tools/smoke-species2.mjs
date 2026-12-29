// Smoke steps for the two species after the first eight (#111): the Pachycephalosaurus (a round dome, the bonk) and the
// Iguanodon (the thumb spikes, two thumbs up), with their favourite things (the round stone, the heap of cones). Part of the
// full suite (tools/smoke.mjs calls species2Steps after the third block), and it runs alone too:
//   node tools/smoke-species2.mjs            (BASE=http://localhost:8243 for another server)
// Their logic runs in node (tools/sim/species2.test.mjs, #184): built at every stage, the thumb spikes, walking, the
// close-up's tricks, their favourite things, the ball's bonk, an old save with the first eight. What stays here is what node
// cannot see: they are drawn in a real page (WebGL), dressed, with no page error. It opens a page of its own (the
// "new-species" scenario in its test slot). Every wait is on the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const SPECIES2 = ['pachycephalosaurus', 'iguanodon'];

/** ctx: { browser, base, check }. */
export async function species2Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); // (CPU=4: as on a slow machine)
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  await tp.goto(base + '/?try=new-species&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 4 && game.mode === "play"');

  // drawn: the four (a grown-up and a baby of each) dressed in the park, a few seconds of play, frames drawn, no page error
  const f0 = await state(`(async () => {
    const { applyOutfit } = await import('./src/dino/outfits.js');
    game._checkMeter = () => {}; game.save.settings.ouch = false; game.wishes.off = true;
    for (const a of game.actors) { a.data.outfit = { hat: 'party', eyes: 'glasses', neck: 'scarf' }; applyOutfit(a.model, a.data.outfit); }
    return game.renderer.info.render.frame;
  })()`);
  await advance(tp, 3);
  const drawn = await state(`({ sp: [...new Set(game.actors.map((a) => a.data.sp))].sort().join(), dressed: game.actors.every((a) => a.model.attachments.length > 0), frames: game.renderer.info.render.frame - ${f0} })`);
  check('#111: the Pachycephalosaurus and the Iguanodon, babies and grown-ups, are drawn in a real page (WebGL), dressed, with no page error',
    drawn.sp === [...SPECIES2].sort().join() && drawn.dressed && drawn.frames > 0 && !errs.length, JSON.stringify({ ...drawn, page: errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-species2.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await species2Steps({ browser, base, check });
  console.log(`species 2: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
