// Smoke steps for the four species after the first ten (December 2026): the Allosaurus (clap, the chew bone), the
// Styracosaurus (the crown that lights up, the scratching stump), the Diplodocus (the tail swish, the leaf pile) and the
// Corythosaurus (the trumpet, the blossom tree). Part of the full suite (tools/smoke.mjs calls species3Steps after species2),
// and it runs alone too:
//   node tools/smoke-species3.mjs            (BASE=http://localhost:8243 for another server)
// Their logic runs in node (tools/sim/species3.test.mjs, #184): built at every stage, the close-up's own tricks, their
// favourite things, the seesaw, an old save with the first ten. What stays here: they are drawn in a real page (WebGL),
// dressed, with no page error. (The chew bone stayed here until the act stopped picking the bone up again right after
// putting it back, 29 Dec 2026: node checks that now.) It opens a page of its own (the "four-more" scenario in its test slot). Every wait is on the game's own
// clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const SPECIES3 = ['allosaurus', 'styracosaurus', 'diplodocus', 'corythosaurus'];

/** ctx: { browser, base, check }. */
export async function species3Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  await tp.goto(base + '/?try=four-more&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 4 && game.mode === "play"');
  // (a stage of its own: no gift box, no wishes, no ouches, no games; the dinosaurs stand where they are)
  await state(`(game._checkMeter = () => {}, game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)),
    game.together && (game.together.off = true), game.learning && (game.learning.nextAt = 1e9),
    window.__s3 = Object.fromEntries(${JSON.stringify(SPECIES3)}.map((sp) => [sp, game.actors.find((a) => a.data.sp === sp)])),
    game.actors.forEach((a) => { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.cool.fav = 1e4; }), 1)`);

  // drawn: the four dressed in the park, a few seconds of play, frames drawn, no page error
  const f0 = await state(`(async () => {
    const { applyOutfit } = await import('./src/dino/outfits.js');
    for (const a of game.actors) { a.data.outfit = { hat: 'party', eyes: 'glasses', neck: 'scarf' }; applyOutfit(a.model, a.data.outfit); a.setState('idle'); a.idleFor = 2; }
    return game.renderer.info.render.frame;
  })()`);
  await advance(tp, 3);
  const drawn = await state(`({ sp: [...new Set(game.actors.map((a) => a.data.sp))].sort().join(), dressed: game.actors.every((a) => a.model.attachments.length > 0), frames: game.renderer.info.render.frame - ${f0} })`);
  check('December 2026: the Allosaurus, Styracosaurus, Diplodocus and Corythosaurus are drawn in a real page (WebGL), dressed, with no page error',
    drawn.sp === [...SPECIES3].sort().join() && drawn.dressed && drawn.frames > 0 && !errs.length, JSON.stringify({ ...drawn, page: errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-species3.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed = true; }; // (V=1: the numbers of a pass too)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await species3Steps({ browser, base, check });
  console.log(`species 3: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}