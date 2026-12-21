// Smoke steps for the binoculars' handling (#138) and their first looks (#136): a slide moves the view one to one at
// once, a flick glides on and stops, a tap turns the view to the tapped spot; on the first looks an easy thing shows
// itself within a few seconds, slid most of the way it is helped home (a glide a third of the way is not), its find
// pays its star once and counts towards the
// end of the help (three own finds, saved). Part of the full suite (tools/smoke.mjs calls binocSteps right after the
// binoculars), and it runs alone too, in a park of its own (dev/scenarios.json "new-sight"), where it also reloads:
//   node tools/smoke-binoc.mjs            (BASE=http://localhost:8134 for another server)
// The gestures are synthetic paths with their own timing (one page task, the input's own time stamps), so the flick's
// speed does not depend on how fast the machine draws; every wait is on the game's clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/**
 * A finger on the canvas, in one task of the page: down at (x, y), moves by (dx, dy) in `n` steps `ms` apart (a busy
 * wait: no frame in between), then up (`up`: after `rest` ms of resting) or left down. Returns nothing; the game
 * reads the path's time stamps.
 */
const GESTURE = `window.__finger = ({ x, y, dx = 0, dy = 0, n = 6, ms = 15, up = true, rest = 0, id = 71, type = 'touch' }) => {
  const c = game.canvas, o = { pointerId: id, pointerType: type, isPrimary: true, bubbles: true, cancelable: true, buttons: 1 };
  const wait = (t) => { const e = performance.now() + t; while (performance.now() < e); };
  c.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: x, clientY: y }));
  for (let i = 1; i <= n; i++) { wait(ms); c.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: x + (dx * i) / n, clientY: y + (dy * i) / n })); }
  if (!up) return 1;
  wait(rest);
  c.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0, clientX: x + dx, clientY: y + dy }));
  return 1;
}; 1`;

/** ctx: { page, state, until, check, alone }. The binoculars must be closed and the park in play when it starts. */
export async function binocSteps({ page, state, until, check, alone = false }) {
  const wait = (js, ms = 30000) => until(js, ms).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__bT = game.time, 1)'); await until(`game.time > window.__bT + ${sec}`, 60000); };
  await state(GESTURE);
  await state('(game.night && game.setNight(false), game.hud.closeTray?.(), 1)');
  await wait('game.mode === "play" && !game.night && !game.rewards.active && !game.growShow && !game.presentFlying', 30000);

  // ---- the handling (#138): nothing is seen meanwhile and the first-look help is off, so only the finger moves the glass
  await state('(game.save.learn.lookFind = 3, game.openLook(), window.__bvis = game.lookout._visible, game.lookout._visible = () => false, 1)');
  await until('game.mode === "look" && game.world.binocT > 0.7 && Math.abs(game.camera.fov - game.world.binoc.fov) < 0.2', 20000);
  const geo = await state('(() => { const A = game.hud.glassAt, k = 2 * Math.tan(game.camera.fov * Math.PI / 360) / A.h; return { cx: A.cx, y: A.y, r: A.r, k, h: A.h }; })()');
  const yaw = 'game.world.binoc.yaw';
  const camYaw = '(() => { const d = game.camera.getWorldDirection(game.camera.position.clone()); return Math.atan2(d.x, -d.z); })()';
  { // a slide of 200 px to the left: the view turns right by what 200 px of the picture are, at once (one to one)
    await state(`(game.world.binoc.yaw = -0.4, game.lookout.idle = 0, 1)`);
    await gameSeconds(0.3);
    const y0 = await state(yaw);
    await state(`window.__finger({ x: ${geo.cx + 100}, y: ${geo.y}, dx: -200, n: 8, up: false })`);
    await state('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); // (one drawn frame: the game step that reads the finger, and the camera that follows)
    const got = await state(yaw) - y0, cam = await state(camYaw) - y0, want = 200 * geo.k;
    await page.waitForTimeout(150); // (the finger rests a moment on the glass before it lets go: then it does not glide)
    await state(`game.canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 71, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: ${geo.cx - 100}, clientY: ${geo.y} }))`);
    const atUp = await state(yaw);
    await gameSeconds(1);
    const after = await state(yaw);
    check('binoculars (#138): a slide of 200 px turns the view at once by what 200 px of the picture are (the spot under the finger stays under it), the camera without lag',
      got >= want * 0.9 && got <= want * 1.15 && Math.abs(cam - got) < want * 0.1, JSON.stringify({ got: +got.toFixed(4), cam: +cam.toFixed(4), want: +want.toFixed(4) }));
    check('…a finger that rests before it lets go: the view stays where it is (no glide)', Math.abs(after - atUp) < 0.002, JSON.stringify({ atUp, after }));
  }
  { // a flick: the same 200 px in 60 ms – the view glides on after the finger has gone, slows down and stops
    await state(`(game.world.binoc.yaw = -0.6, game.lookout.idle = 0, 1)`);
    await gameSeconds(0.3);
    const y0 = await state(yaw);
    // (what the view did at the moment the finger let go: recorded in the game's own call, not sampled after it)
    await state('(() => { const L = game.lookout, r = L.release; L.release = (...a) => { r.apply(L, a); window.__rel = [game.time, game.world.binoc.yaw, L.vy]; L.release = r; }; return 1; })()');
    await state(`window.__finger({ x: ${geo.cx + 100}, y: ${geo.y}, dx: -200, n: 4, ms: 15 })`);
    const upAt = await state('window.__rel');
    const stopped = await wait('game.lookout.vy === 0', 20000);
    await gameSeconds(0.3);
    const end = await state(`[game.time, ${yaw}]`);
    const slid = upAt[1] - y0, glid = end[1] - upAt[1];
    check('…a flick glides on after the finger has gone (further than the slide itself), slows down and stops',
      slid > 200 * geo.k * 0.9 && upAt[2] > 0.5 && glid > slid && stopped && end[0] - upAt[0] < 6, JSON.stringify({ slid: +slid.toFixed(3), speedAtUp: +upAt[2].toFixed(2), glid: +glid.toFixed(3), stopped, seconds: +(end[0] - upAt[0]).toFixed(1) }));
  }
  { // a tap to the right of the middle: the view turns there (the tapped spot comes to the middle)
    await state(`(game.world.binoc.yaw = 0, game.world.binoc.pitch = 0.1, game.lookout.idle = 0, 1)`);
    await gameSeconds(0.3);
    const y0 = await state(yaw), off = Math.round(geo.r * 0.6);
    const want = Math.atan(off * geo.k); // (the angle of that spot from the middle of the picture)
    await state(`window.__finger({ x: ${geo.cx + off}, y: ${geo.y}, n: 1, dx: 3, ms: 30 })`);
    await gameSeconds(2);
    const got = await state(yaw) - y0;
    check('…a tap turns the view towards the tapped spot', got > want * 0.75 && got < want * 1.25, JSON.stringify({ got: +got.toFixed(4), want: +want.toFixed(4) }));
  }
  { // a wheel or two fingers still zoom; a pinch ends without a tap or a glide
    const f0 = await state('game.world.binoc.fov');
    await state(`(() => { const c = game.canvas, o = (id, x) => ({ pointerId: id, pointerType: 'touch', bubbles: true, buttons: 1, clientX: x, clientY: ${geo.y} });
      c.dispatchEvent(new PointerEvent('pointerdown', o(81, ${geo.cx - 40}))); c.dispatchEvent(new PointerEvent('pointerdown', o(82, ${geo.cx + 40}))); return 1; })()`);
    await state('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    await state(`(() => { const c = game.canvas, o = (id, x) => ({ pointerId: id, pointerType: 'touch', bubbles: true, buttons: 1, clientX: x, clientY: ${geo.y} });
      c.dispatchEvent(new PointerEvent('pointermove', o(81, ${geo.cx - 120}))); c.dispatchEvent(new PointerEvent('pointermove', o(82, ${geo.cx + 120}))); return 1; })()`);
    await state('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    await state(`(() => { const c = game.canvas, o = (id, x) => ({ pointerId: id, pointerType: 'touch', bubbles: true, buttons: 0, clientX: x, clientY: ${geo.y} });
      c.dispatchEvent(new PointerEvent('pointerup', o(81, ${geo.cx - 120}))); c.dispatchEvent(new PointerEvent('pointerup', o(82, ${geo.cx + 120}))); return 1; })()`);
    const z = await state('({ fov: game.world.binoc.fov, turn: !!game.lookout.turn, vy: game.lookout.vy })');
    check('…two fingers spread: the view comes closer (no tap, no glide after it)', z.fov < f0 * 0.6 && !z.turn && z.vy === 0, JSON.stringify({ f0, ...z }));
    await state('(game.world.binoc.fov = 13, 1)');
  }
  await state('(game.lookout._visible = window.__bvis, game.closeLook(), 1)');
  await wait('game.mode === "play"', 10000);

  // ---- the first looks (#136): a park where he has found nothing yet
  // (puts the thing that shows itself `off` radians to one side of the middle of the glass: the camera stands a little
  // apart from where the glass turns, so a near thing needs a few rounds of aim, step, measure)
  await state(`window.__put = (off) => { const L = game.lookout, B = game.world.binoc, s = L.help.s; if (!s) return null;
    const side = L._angles(s.pos)[0] - off - 0.05 >= -1.25 ? 1 : -1; let cur = off;
    for (let k = 0; k < 5; k++) { L._aimAt(s, 1); B.yaw -= side * cur; L.vy = L.vp = 0; L.turn = null; L.idle = 0; L.help.toward = false; for (let i = 0; i < 3; i++) game.step(0.02); L.idle = 0;
      const t = L._targets().find((x) => x.id === s.id); if (!t?.ang) break; if (Math.abs(t.ang - off) < 0.004) break; cur *= off / t.ang; }
    return { side, ang: +(L._targets().find((x) => x.id === s.id)?.ang ?? -1).toFixed(3) }; }; 1`);
  const stars = '(window.__stars ?? 0)';
  await state('(window.__bfound = game.save.found.slice(), game.save.found = [], game.save.learn.lookFind = 0, game.lookout.said.clear(), game.lookout.paid.clear(), game.freeStarT = 0, window.__stars = 0, window.__gs ??= game.giveStar.bind(game), game.giveStar = (p) => { window.__stars++; return window.__gs(p); }, 1)');
  await state('(game.idle = 0, game.openLook(), window.__lt = game.time, 1)');
  const shown = await wait('game.lookout.firstLookHelp().target && game.time > window.__lt', 30000) && await state('game.time - window.__lt');
  const h = await state('game.lookout.firstLookHelp()');
  await gameSeconds(0.8);
  const dom = await state(`(() => { const el = document.querySelector('.glass .seek'), A = game.hud.glassAt, b = el?.querySelector('b')?.getBoundingClientRect();
    const x = b && b.left + b.width / 2, y = b && b.top + b.height / 2, inside = b && [A.x1, A.x2].some((cx) => Math.hypot(x - cx, y - A.y) < A.r + 140); // (round a thing near the rim it may swing a little past it)
    return { shown: !!el && getComputedStyle(el).display !== 'none', inside, level: game.lookout.help.s?.level }; })()`);
  check('the first look (#136): within a few seconds an easy thing shows itself – a comet of stars in the glass flies to it (or waits at the edge on its side)',
    shown !== false && shown < 5 && dom.shown && dom.inside && dom.level === 1 && h.on && h.finds === 0, JSON.stringify({ seconds: shown, ...h, ...dom }));
  { // owner's play test: "a single slide towards it finds it, which undermines the tutorial". A glide towards it that
    // carries the view a third of the way is his own: it slows down and stops there, it is not steered home
    await wait('game.lookout.firstLookHelp().target', 20000);
    // (the thing that shows itself is one that keeps still: a dragonfly or a turtle wanders out of where the step puts it;
    // and nothing else is found on the way)
    const still = await state(`(() => { const L = game.lookout, F = game.save.found, s = L._targets().find((x) => ['lizard', 'archaeopteryx', 'ammonite', 'mammal', 'nest'].includes(x.id) && !F.includes(x.id) && L._visible(x));
      if (s) { Object.assign(L.help, { s, t: 0, lost: 0, toward: false }); L.guide.start(); } const id = L.help.s.id, v = window.__bvis2 = L._visible; L._visible = (x) => x.id === id && v.call(L, x); return id; })()`);
    const far = await state(`(() => { const L = game.lookout, B = game.world.binoc, s = L.help.s, p = window.__put(0.3);
      L.help.ang0 = 0.3; const fov = B.fov * Math.PI / 180, gy = p.side * 0.1 / 0.55; L.release(-gy / L._k(), 0); window.__fid = s.id;
      return { id: s.id, at: p.ang, home: +L._home(fov).toFixed(3), toward: L.help.toward }; })()`);
    await gameSeconds(3);
    const farR = await state('(() => { const L = game.lookout, s = L._targets().find((x) => x.id === window.__fid); return { found: L.said.has(window.__fid), ang: s && +s.ang.toFixed(3), moving: !!(L.vy || L.vp) }; })()');
    check('…a glide towards it a third of the way is his own: it stops there and is not steered home (the help takes over only on the last stretch)',
      far.toward && !farR.found && farR.ang > far.home && farR.ang < 0.27 && !farR.moving, JSON.stringify({ still, far, farR }));
  }
  { // he has brought it into the last stretch himself (the view is put there: on the way he would find other things
    // first, each one his own find) and slides a little more towards it (the picture slides the other way, as a finger
    // drags it), resting before he lets go: no glide; the glass helps it home, and it is found. (A dinosaur may walk in
    // front of it: then it cannot be found, and after a moment another thing shows itself; the step tries three times.)
    let t = null, pulled = false, found = false, why = [];
    for (let i = 0; i < 3 && !found; i++) {
      if (i) await wait('game.lookout.firstLookHelp().target', 20000);
      t = await state(`(() => { const L = game.lookout, B = game.world.binoc, s = L.help.s; if (!s) return null; const id = s.id, v = window.__bvis2; L._visible = (x) => x.id === id && v.call(L, x);
        L.help.ang0 = 0.3; const home = L._home(B.fov * Math.PI / 180), p = window.__put(home * 0.9 + 30 * L._k());
        return { target: id, side: p.side, at: p.ang, home: +home.toFixed(3) }; })()`);
      if (!t) continue;
      await state('(game.idle = 0, window.__sw = game.time, 1)');
      await state(`window.__finger({ x: ${geo.cx}, y: ${geo.y}, dx: ${-30 * t.side}, n: 6, ms: 15, rest: 150 })`);
      pulled = await state('game.lookout.help.toward');
      found = await wait(`game.lookout.said.has(${JSON.stringify(t.target)}) || game.time > window.__sw + 6`, 40000) && await state(`game.lookout.said.has(${JSON.stringify(t.target)})`);
      if (!found) why.push(await state(`(() => { const L = game.lookout, s = L.help.s; return { target: ${JSON.stringify(t.target)}, now: s?.id, ang: s && +s.ang.toFixed(3), vis: s && L._visible(s), aim: L.aim, toward: L.help.toward }; })()`));
    }
    await state('(game.lookout._visible = window.__bvis2, 1)');
    await gameSeconds(1.5); // (the star flies off)
    const r = await state(`({ found: game.save.found.includes(${JSON.stringify(t.target)}), stars: ${stars}, seek: game.save.learn.lookFind, banner: !document.querySelector('.banner').classList.contains('hidden') })`);
    check('…slid most of the way, it is helped home: it is found, named, its first find pays a star, and it counts as his own find',
      pulled && found && r.found && r.stars >= 1 && r.seek === 1 && r.banner /* (≥ 1: the glide may pass another thing and find it on the way: a first find, its own star) */, JSON.stringify({ t, pulled, found, ...r, why }));
    // found again (a little later in the same look): no second star for it
    const before = await state(stars);
    // (found again straight away, by the find itself: waiting for the glass to find it again by chance failed when the
    // thing flies, the dragonfly: it had gone, and another thing's first find paid its own star)
    await state(`(() => { const L = game.lookout, T = ${JSON.stringify(t.target)}, s = L._targets().find((x) => x.id === T); L.said.set(T, -1e9); L.idle = 0; if (s) L._found(s); return 1; })()`);
    await gameSeconds(1);
    check('…found again: no second star', await state(stars) === before, JSON.stringify({ before, stars: await state(stars) }));
  }
  { // three own finds: the help stops, and stays stopped (saved)
    await state('(game.save.learn.lookFind = 2, game.lookout.help.s = null, game.lookout.help.wait = 0, 1)');
    await wait('game.lookout.firstLookHelp().target', 20000);
    const id = await state('game.lookout.firstLookHelp().target');
    await gameSeconds(1.5); // (the comet has flown to it)
    const c = await state('game.lookout.firstLookHelp()');
    await state(`window.__finger({ x: ${c.x}, y: ${c.y}, n: 1, dx: 2, ms: 30 })`); // (a tap on the comet)
    const found = await wait(`game.lookout.said.has(${JSON.stringify(id)})`, 40000);
    await gameSeconds(1.2);
    const r = await state('({ seek: game.save.learn.lookFind, help: game.lookout.firstLookHelp(), shown: getComputedStyle(document.querySelector(".glass .seek")).display !== "none" })');
    await state('(game.closeLook(), game.openLook(), 1)');
    await gameSeconds(3);
    const again = await state('game.lookout.firstLookHelp()');
    check('…the third own find (a tap on it) ends the help: no comet now, nor in the next look', found && r.seek === 3 && !r.help.on && !r.shown && !again.on && !again.target, JSON.stringify({ id, found, r, again }));
  }
  if (alone) { // saved: after a reload the help stays off
    await state('(game.closeLook(), game.persist(), 1)');
    await page.reload({ waitUntil: 'load' });
    await until('window.game && game.started', 30000);
    await wait('game.mode === "play"', 30000);
    check('…saved: after a reload the help stays off', await state('game.save.learn.lookFind') === 3);
  }
  await state('(game.mode === "look" && game.closeLook(), window.__gs && (game.giveStar = window.__gs), window.__bfound && (game.save.found = window.__bfound), 1)');
  await wait('game.mode === "play"', 10000);
}

// ------------------------------------------------------------------ alone: node tools/smoke-binoc.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = false, last = '';
  const check = (name, ok, extra = '') => { last = name; console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true })).newPage();
  await page.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || G.__sgOff) return; G.__sgOff = true; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  page.on('pageerror', (e) => errors.push(`${e.message} (after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  if (+process.env.CPU > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  const T0 = Date.now();
  await page.goto(base + '/?try=new-sight&autostart=1&q=1&seed=1&fixed=1&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 2', 30000);
  await state('(game.save.settings.ouch = false, game.wishes.off = true, game._checkMeter = () => {}, 1)');
  await until('game.mode === "play"', 30000);
  await binocSteps({ page, state, until, check, alone: true });
  check('no page errors', errors.length === 0, errors.join('\n'));
  console.log(`binoculars: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
