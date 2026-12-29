// Smoke steps for the gift ladder's third block (#106): six outfits (beanie, snorkel, fire helmet, sombrero, swim ring,
// unicorn horn) and four decorations (sunflowers, fountain, toy train, little volcano). What they do is checked in node
// (#184: tools/sim/block3-outfits.test.mjs, block3-decor.test.mjs); here only what needs a browser: their pictures in the
// pockets (pixels) and where a new decoration stands on a phone (the buttons' rectangles). Part of the full suite
// (tools/smoke.mjs calls block3Steps after the test scenarios), and it runs alone too:
//   node tools/smoke-block3.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "everything" scenario, in its test slot). Every wait is on the game's own clock
// (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, soft } from './smoke-lib.mjs';

export const BLOCK3_OUTFITS = { beanie: 'hat', snorkel: 'eyes', firehelmet: 'hat', sombrero: 'hat', swimring: 'neck', unicorn: 'hat' };
export const BLOCK3_DECOR = ['sunflowers', 'fountain', 'train', 'minivolcano'];

/** ctx: { browser, base, check }. */
export async function block3Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); // (CPU=4: as on a slow machine)
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const wait = soft((js, ms = 60000) => until(js, ms));
  const gameSeconds = async (sec) => { await state('(window.__b3T = game.time, 1)'); await until(`game.time > window.__b3T + ${sec}`, 90000); };
  await tp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length && game.mode === "play"');
  // (a stage of its own: no gift box, no wishes, no ouches; the dinosaurs of the scene stand where the steps put them)
  await state(`(game._checkMeter = () => {}, game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)),
    game.save.unlocked.push(...${JSON.stringify([...Object.keys(BLOCK3_OUTFITS), ...BLOCK3_DECOR])}), game.decor.load([]), 1)`);

  // the six outfits and the four decorations have their pictures in their pockets (not an empty square)
  const blank = await state(`(() => {
    const empty = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; };
    return { outfits: ${JSON.stringify(Object.keys(BLOCK3_OUTFITS))}.filter((id) => empty(game.icons.outfit(id))), decor: ${JSON.stringify(BLOCK3_DECOR)}.filter((id) => empty(game.icons.decor(id))) };
  })()`);
  check('third block (#106): its six new outfits and four decorations each have a picture in their pocket; no page errors', !blank.outfits.length && !blank.decor.length && !errs.length, JSON.stringify({ blank, page: errs }));

  // (the park for the phone step: the four out from the pocket, each where a finger would drop it; the dinosaurs stand still
  // far from them)
  await state(`(() => {
    const B = game.world.bounds, spots = { sunflowers: [-0.45, -0.55], fountain: [0.45, -0.55], train: [-0.55, 0.3], minivolcano: [0.55, 0.3] };
    for (const [id, [u, v]] of Object.entries(spots)) { const p = new game.camera.position.constructor(u * B.rx, 0, v * B.rz).project(game.camera); game.usePlace(id, (p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight); }
    game.actors.forEach((a, i) => { a.stop(); a.pos.set((i % 2 ? 0.25 : -0.25) * B.rx, 0, (0.1 + 0.12 * i) * B.rz); a.setState('idle'); a.idleFor = 1e4; });
    return 1;
  })()`);

  // on a phone held sideways, a decoration that picks its own spot stands where he sees it: not under the windows down
  // the left, the rail down the right or the buttons top right (UX review); one he drags stays where he lets go
  await tp.setViewportSize({ width: 844, height: 390 });
  await wait('game.world.view.width === 844 && game.world.view.height === 390', 20000);
  await gameSeconds(0.5);
  const seen = await state(`(() => {
    const G = game, D = G.decor, B = G.world.bounds, cam = G.world.overviewCam, c = G.hud.screenCover(), V = cam.position.constructor, W = G.world.view;
    const px = (x, y, z) => { const p = new V(x, y, z).project(cam); return [Math.round((p.x * 0.5 + 0.5) * W.width), Math.round((-p.y * 0.5 + 0.5) * W.height)]; };
    const ids = ['windmill', 'snowman', 'tent', 'hedge', 'perch', 'lanterns'], added = [], bad = [];
    for (const id of ids) {
      const it = D.add(id); added.push(it);
      const h = it.size?.h ?? 1, a = px(it.pos.x, 0, it.pos.z), t = px(it.pos.x, h, it.pos.z);
      for (const [x, y] of [a, t]) if (x < c.left || x > c.right || (x > c.topX && y < c.topY)) bad.push([id, x, y]);
    }
    // dragged under the windows on the left: it stays there
    const it = added[1], g = new V(-B.rx * 1.2, 0, -0.2 * B.rz);
    D.grab(it); D.carry(it, g); D.release(it);
    const stays = Math.abs(it.pos.x - g.x) < 0.05 && Math.abs(it.pos.z - g.z) < 0.05;
    for (const o of added) D.remove(o);
    return { cover: { l: Math.round(c.left), r: Math.round(c.right), tx: Math.round(c.topX), ty: Math.round(c.topY) }, bad, stays, n: D.list.length };
  })()`);
  await tp.setViewportSize({ width: 1180, height: 820 });
  await wait('game.world.view.width === 1180', 20000);
  check('…on a phone a new decoration stands where he sees it, not under the buttons at the edges; one he drags stays put', !seen.bad.length && seen.stays && seen.n === 4, JSON.stringify(seen));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-block3.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await block3Steps({ browser, base, check });
  console.log(`block 3: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
