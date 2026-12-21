// Smoke steps for the coach, the one owner of the pointing hand (#133, src/ui/coach.js): the hand shows a new
// button once it has popped in (not at scale 0), one cue at a time, the most important first, re-aimed at a
// dinosaur that walks, never on something covered or during a big moment. Part of the full suite
// (tools/smoke.mjs calls coachSteps), in a page of its own (dev/scenarios.json "baby-grows"); it runs alone too:
//   node tools/smoke-coach.mjs              (BASE=http://localhost:8135 for another server)
// The game is stepped inside the page (game time), the hand's shows are read from `game.coach.log` (recorded,
// not sampled); only the pop-in of a button runs on the wall clock (a CSS animation).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

/** ctx: { browser, base, check }. */
export async function coachSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  await tp.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || G.__cOff) return; G.__cOff = true; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = (js, ms = 30000) => tp.waitForFunction(js, null, { timeout: ms, polling: 100 }).then(() => true, () => false);
  // game seconds, stepped in the page (the coach runs in Game.step)
  const run = (sec, until = 'false') => state(`(() => { for (let i = 0; i < ${sec} * 20; i++) { game.step(0.05); if (${until}) return +game.time.toFixed(2); } return null; })()`);
  // nothing asks for anything, nothing of its own accord; the hand's log starts empty
  const calm = `(game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false,
    game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.hud.foldPocket(), game.coach.hide(), game.coach.log.length = 0, game.idle = 0, 1)`;
  const hand = `(() => { const h = game.hud.hand; return h && h.classList.contains('show') ? { x: parseFloat(h.style.left), y: parseFloat(h.style.top) } : null; })()`;

  await tp.goto(base + '/?try=baby-grows&autostart=1&q=1&nosw=1&still=0&fast=1', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 1', 60000);
  await state('(game.openAll(), 1)'); // (every button in place, nothing waiting to pop in: the steps below choose what arrives)
  await state(calm);

  // 1. a new button: the hand comes once it has popped in (it used to be measured at scale 0 and never shown),
  //    the pop class comes off and the button glows until it is pressed
  await state(`(() => { delete game.save.open.place; game.hud.refreshOpen(); window.__w = []; const b = game.hud.cats.place;
    const probe = () => { const L = game.coach.log.find((e) => e.key === 'arrive:place'); window.__w.push([b.getBoundingClientRect().width, b.offsetWidth, !!L]); if (!L && window.__w.length < 400) requestAnimationFrame(probe); };
    game.openUp('place'); game.arriveT = 0; requestAnimationFrame(probe); return 1; })()`);
  const arrived = await wait('game.coach.log.some((e) => e.key === "arrive:place")', 15000);
  const a1 = await state(`(() => { const b = game.hud.cats.place, r = b.getBoundingClientRect(), L = game.coach.log.find((e) => e.key === 'arrive:place');
    const early = window.__w.filter(([w, ow, shown]) => shown && w < ow * 0.8).length;
    return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round), early, cls: b.className }; })()`);
  await wait('!game.hud.cats.place.classList.contains("arrive")', 5000);
  const glow = await state('getComputedStyle(game.hud.cats.place).animationName');
  check('coach: a new button gets the hand once it has popped in (not at scale 0), from the left at its tile; then it glows (the pop class comes off)',
    arrived && a1.L?.gesture === 'side' && Math.abs(a1.L.x - a1.r[0]) < 6 && a1.L.y > a1.r[1] && a1.L.y < a1.r[3] && !a1.early && glow === 'want', JSON.stringify({ arrived, a1, glow }));

  // 2. one at a time, the most important first: a present's cue wins over a tile's, and two never overlap
  await state(calm);
  await run(1);
  const two = await state(`(() => { const C = game.coach;
    C.offer('feed', { key: 'feed:tile', ...game.hud.btnCue(game.hud.cats.food), prio: 60, ttl: 5 });
    const first = C.showing?.key;
    C.offer('present', { key: 'present:t', at: { x: 400, y: 400 }, prio: 100, ttl: 8 });
    const still = C.showing?.key;
    return { first, still }; })()`);
  await run(8);
  const order = await state('game.coach.log.map((e) => e.key)');
  check('coach: one hand at a time: a cue on screen is not taken over, the next one waits for it to end',
    two.first === 'feed:tile' && two.still === 'feed:tile' && order.join() === 'feed:tile,present:t', JSON.stringify({ two, order }));

  // 3. re-aimed every frame: the hand stays on a dinosaur that walks across the park
  await state(calm);
  const walk = await state(`(() => { const a = game.actors[0], V = a.pos.constructor; a.goTo(new V(-a.pos.x || 2, 0, a.pos.z), {});
    game.coach.offer('pet', { key: 'pet:t', at: { actor: a }, gesture: 'rub', secs: 3, ttl: 2 });
    const out = []; for (let i = 0; i < 50; i++) { game.step(0.05); const h = game.hud.hand, p = a.centre(new V()).project(game.camera);
      if (game.coach.showing) out.push(Math.hypot(parseFloat(h.style.left) - (p.x * 0.5 + 0.5) * innerWidth, parseFloat(h.style.top) - (-p.y * 0.5 + 0.5) * innerHeight)); }
    return { n: out.length, max: Math.round(Math.max(...out)), moved: a.state }; })()`);
  check('coach: the hand follows a dinosaur that walks (re-aimed every frame)', walk.n >= 40 && walk.max < 60, JSON.stringify(walk));

  // 4. never on something covered: the food tile behind an open sheet, a dinosaur behind the open pocket
  await state(calm);
  const covered = await state(`(() => { const C = game.coach, H = game.hud; H.openAlbum();
    C.offer('feed', { key: 'feed:sheet', ...H.btnCue(H.cats.food), ttl: 0.5 }); for (let i = 0; i < 6; i++) game.step(0.05);
    const underSheet = C.log.some((e) => e.key === 'feed:sheet'); C.hide(); H.closeOverlay();
    H.openPocket('toys'); const r = H.pocket.getBoundingClientRect();
    C.offer('poop', { key: 'poop:pocket', at: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, ttl: 0.5 }); // (a plain point: drawn wherever)
    const plain = C.showing?.key; C.hide();
    const ray = game._ray(r.left + r.width / 2, r.top + r.height / 2), g = game._ground(ray, false); // a spot in the world behind the pocket's middle
    C.offer('poop', { key: 'poop:world', at: { world: g }, ttl: 0.5 }); for (let i = 0; i < 6; i++) game.step(0.05);
    const behind = C.log.some((e) => e.key === 'poop:world'); H.foldPocket();
    return { underSheet, plain, behind, g: !!g }; })()`);
  check('coach: never a hand on something covered (a button under the album, a spot behind the open pocket)', !covered.underSheet && covered.plain === 'poop:pocket' && covered.g && !covered.behind, JSON.stringify(covered));

  // 5. a big moment: no hand during a growing-up show, and one on screen goes
  await state(calm);
  const big = await state(`(() => { const C = game.coach; C.offer('pet', { key: 'pet:big', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 3 });
    const before = C.showing?.key, gs = game._growStep; game._growStep = () => {}; game.growShow = { fake: true }; game.step(0.05); const during = C.showing?.key ?? null;
    C.offer('pet', { key: 'pet:big2', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 3 }); for (let i = 0; i < 10; i++) game.step(0.05);
    const still = C.showing?.key ?? null; game.growShow = null; game._growStep = gs; return { before, during, still }; })()`);
  check('coach: never during a big moment (a growing-up show): the hand goes and nothing new comes', big.before === 'pet:big' && big.during === null && big.still === null, JSON.stringify(big));

  check('coach: no page errors', !errs.length, errs.join('\n'));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-coach.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await coachSteps({ browser, base, check });
  console.log(`coach: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
