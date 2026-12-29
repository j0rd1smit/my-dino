// Smoke steps for the four species after the first ten (December 2026): the Allosaurus (clap, the chew bone), the
// Styracosaurus (the crown that lights up, the scratching stump), the Diplodocus (the tail swish, the leaf pile) and the
// Corythosaurus (the trumpet, the blossom tree). Part of the full suite (tools/smoke.mjs calls species3Steps after species2),
// and it runs alone too:
//   node tools/smoke-species3.mjs            (BASE=http://localhost:8243 for another server)
// Their logic runs in node (tools/sim/species3.test.mjs, #184): built at every stage, the close-up's own tricks, their
// favourite things, the seesaw, an old save with the first ten. What stays here: they are drawn in a real page (WebGL),
// dressed, with no page error; and the chew bone (in node too), until the act no longer picks the bone up again right after
// putting it back. It opens a page of its own (the "four-more" scenario in its test slot). Every wait is on the game's own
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

  // a favourite thing: the Allosaurus picks up its bone and gnaws it lying down (and puts it back), nothing left behind (the
  // stump, the leaf pile and the blossom tree: tools/sim/species3.test.mjs)
  const fav = (sp, id) => state(`new Promise((ok) => {
    const a = window.__s3.${sp}, G = game, it = G.decor.list.find((o) => o.id === '${id}'), v0 = G.favourites.visits;
    // (a statue near the thing or on the way blocked the walk now and then: the Allosaurus, left lying where it gnawed its
    // bone, stood at the stump; #168. Each of the others stands still on the free spot farthest from the thing, the way
    // there and each other)
    const keep = [it.pos.clone(), it.pos.clone().setZ(it.pos.z + 1.25), it.pos.clone().setZ(it.pos.z + 2.5)];
    for (const o of G.actors) if (o !== a) {
      o.stop(); o.setState('idle'); o.idleFor = 1e4; o.cool.fav = 1e4;
      let best = null, bd = -1;
      for (let x = -8; x <= 8; x += 1) for (let z = -6; z <= 6; z += 1) {
        const p = o.pos.clone().set(x, 0, z); G.world.clamp(p, o.radius + 0.4);
        const d = Math.min(...keep.map((k) => Math.hypot(k.x - p.x, k.z - p.z)));
        if (d > bd) { bd = d; best = p; }
      }
      o.pos.copy(best); keep.push(best.clone());
    }
    // (it starts 2.5 m in front of its thing: this step is about the act, not the way there; a friend standing still as a
    // statue on the straight line made the walk give up after 16 s, as it is meant to, and the next try is a minute later)
    a.stop(); a.setState('idle'); a.pos.set(it.pos.x, 0, it.pos.z + 2.5); G.world.clamp(a.pos, a.radius + 0.2); a.favNow = true; a.cool.fav = 0;
    const burst = G.fx.burst, seen = { fav: false, bone: false, held: false, crouch: 0, wob: 0, swish: 0, leaves: 0, shake: 0, achoo: false };
    G.fx.burst = function (kind, p, n, o) { if (a.state === 'fav' && kind === 'crumb') seen.leaves += n; return burst.call(this, kind, p, n, o); }; // (bark, leaves, petals)
    const went = G.favourites.go(a), t0 = G.time;
    const i = setInterval(() => {
      if (a.state === 'fav') { seen.fav = true; seen.wob = Math.max(seen.wob, it.wob); seen.crouch = Math.max(seen.crouch, a.model.pose.crouch ?? 0); seen.swish = Math.max(seen.swish, Math.abs(a.model.pose.swish ?? 0)); seen.shake = Math.max(seen.shake, it.obj.userData.shake ?? 0); }
      if (a.fav?.bone) seen.bone = true;
      if (it.obj.userData.held) seen.held = true;
      if (a.emote && a.emoteName === 'achoo') seen.achoo = true;
      if (a.state !== seen.st) { seen.st = a.state; (seen.trace ??= []).push([+(G.time - t0).toFixed(1), a.state, +a.pos.x.toFixed(1), +a.pos.z.toFixed(1), a.frozen ? 'frozen' : '']); }
      seen.last = [a.state, +a.pos.x.toFixed(2), +a.pos.z.toFixed(2), a.fav?.spot ? [+a.fav.spot.x.toFixed(2), +a.fav.spot.z.toFixed(2)] : null, [+it.pos.x.toFixed(2), +it.pos.z.toFixed(2)]]; // (where it got stuck, if it did)
      if (G.favourites.visits > v0 || G.time > t0 + 60) { clearInterval(i); G.fx.burst = burst; let props = 0; G.scene.traverse((o) => { if (o.userData?.own) props++; });
        a.cool.fav = 1e4; const r = (x) => +x.toFixed(2);
        ok({ went: !!went, ...seen, wob: r(seen.wob), crouch: r(seen.crouch), swish: r(seen.swish), shake: r(seen.shake), done: G.favourites.visits > v0, props, heldAfter: !!it.obj.userData.held, secs: r(G.time - t0) }); }
    }, 50);
  })`);
  const bone = await fav('allosaurus', 'bone');
  check('…at its chew bone the Allosaurus picks it up and gnaws it lying down, then puts it back (nothing left behind)',
    bone.went && bone.done && bone.bone && bone.held && bone.crouch > 0.8 && !bone.heldAfter && bone.props === 0 && !errs.length, JSON.stringify({ bone, page: errs }));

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