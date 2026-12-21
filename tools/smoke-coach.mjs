// Smoke steps for the coach, the one owner of the pointing hand (#133, src/ui/coach.js): the hand shows a new
// button once it has popped in (not at scale 0), one cue at a time, the most important first, re-aimed at a
// dinosaur that walks, never on something covered or during a big moment; an ignored hand comes back further
// apart, a learned one never again, a mash counts once, and the grown-ups can bring them all back. Part of the full suite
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
  // (and nothing learned yet: the scenario's park is old enough for the floor of format 6 to have learned feeding)
  const calm = `(game._checkMeter = () => {}, game._grow = () => {}, game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false,
    game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.hud.foldPocket(), game.held = null, game.hud.setHeld(null),
    game.hud.fresh.clear(), game.save.learn = {}, game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, game.idle = 0, 1)`;
  const shows = (skill) => state(`game.coach.log.filter((e) => e.skill === '${skill}').map((e) => e.t)`);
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
    C.offer('feed', { key: 'feed:tile', ...game.hud.btnCue(game.hud.cats.food), prio: 60, ttl: 5, gaps: [0] });
    const first = C.showing?.key;
    C.offer('present', { key: 'present:t', at: { x: 400, y: 400 }, prio: 100, ttl: 8, gaps: [0] });
    const still = C.showing?.key;
    return { first, still }; })()`);
  await run(8);
  const order = await state('game.coach.log.map((e) => e.key)');
  check('coach: one hand at a time: a cue on screen is not taken over, the next one waits for it to end',
    two.first === 'feed:tile' && two.still === 'feed:tile' && order.join() === 'feed:tile,present:t', JSON.stringify({ two, order }));

  // 3. re-aimed every frame: the hand stays on a dinosaur that walks across the park
  await state(calm);
  const walk = await state(`(() => { const a = game.actors[0], V = a.pos.constructor; a.goTo(new V(-a.pos.x || 2, 0, a.pos.z), {});
    game.coach.offer('pet', { key: 'pet:t', at: { actor: a }, gesture: 'rub', secs: 3, ttl: 2, gaps: [0] });
    const out = []; for (let i = 0; i < 50; i++) { game.step(0.05); const h = game.hud.hand, p = a.centre(new V()).project(game.camera);
      if (game.coach.showing) out.push(Math.hypot(parseFloat(h.style.left) - (p.x * 0.5 + 0.5) * innerWidth, parseFloat(h.style.top) - (-p.y * 0.5 + 0.5) * innerHeight)); }
    return { n: out.length, max: Math.round(Math.max(...out)), moved: a.state }; })()`);
  check('coach: the hand follows a dinosaur that walks (re-aimed every frame)', walk.n >= 40 && walk.max < 60, JSON.stringify(walk));

  // 4. never on something covered: the food tile behind an open sheet, a dinosaur behind the open pocket
  await state(calm);
  const covered = await state(`(() => { const C = game.coach, H = game.hud; H.openAlbum();
    C.offer('feed', { key: 'feed:sheet', ...H.btnCue(H.cats.food), ttl: 0.5, gaps: [0] }); for (let i = 0; i < 6; i++) game.step(0.05);
    const underSheet = C.log.some((e) => e.key === 'feed:sheet'); C.hide(); H.closeOverlay();
    H.openPocket('toys'); const r = H.pocket.getBoundingClientRect();
    C.offer('poop', { key: 'poop:pocket', at: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, ttl: 0.5, gaps: [0] }); // (a plain point: drawn wherever)
    const plain = C.showing?.key; C.hide();
    const ray = game._ray(r.left + r.width / 2, r.top + r.height / 2), g = game._ground(ray, false); // a spot in the world behind the pocket's middle
    C.ready(); C.offer('poop', { key: 'poop:world', at: { world: g }, ttl: 0.5, gaps: [0] }); for (let i = 0; i < 6; i++) game.step(0.05);
    const behind = C.log.some((e) => e.key === 'poop:world'); H.foldPocket();
    return { underSheet, plain, behind, g: !!g }; })()`);
  check('coach: never a hand on something covered (a button under the album, a spot behind the open pocket)', !covered.underSheet && covered.plain === 'poop:pocket' && covered.g && !covered.behind, JSON.stringify(covered));

  // 5. a big moment: no hand during a growing-up show, and one on screen goes
  await state(calm);
  const big = await state(`(() => { const C = game.coach; C.offer('pet', { key: 'pet:big', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 3, gaps: [0] });
    const before = C.showing?.key, gs = game._growStep; game._growStep = () => {}; game.growShow = { fake: true }; game.step(0.05); const during = C.showing?.key ?? null;
    C.offer('pet', { key: 'pet:big2', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 3, gaps: [0] }); for (let i = 0; i < 10; i++) game.step(0.05);
    const still = C.showing?.key ?? null; game.growShow = null; game._growStep = gs; return { before, during, still }; })()`);
  check('coach: never during a big moment (a growing-up show): the hand goes and nothing new comes', big.before === 'pet:big' && big.during === null && big.still === null, JSON.stringify(big));

  // 6. ignored, it comes back, calmer each time: a food wish nobody answers for 45 s (the hand on the food tile)
  await state(calm);
  const t0 = await state(`(game.wishes.start(game.actors[0], 'food'), game.coach.clock)`);
  await run(45, '!game.wishes.list.length');
  const fed = await shows('feed'), gaps = fed.slice(1).map((t, i) => +(t - fed[i]).toFixed(1));
  check('coach: a hand he ignores comes back, further apart each time (soon, then calmer)', fed.length >= 3 && fed[0] - t0 < 3 && gaps.every((g, i) => i === 0 || g >= gaps[i - 1]), JSON.stringify({ t0, fed, gaps }));

  // 7. a mash counts once; done three times (2 s apart): learned, and no hand for it any more, the tile still wiggles
  await state(calm);
  const mash = await state(`(() => { const a = game.actors[0]; for (let i = 0; i < 5; i++) { game.give('meat', a); game.step(0.05); } return game.save.learn.feed ?? 0; })()`);
  await run(2); await state(`(game.give('meat', game.actors[0]), 1)`); await run(2); await state(`(game.give('meat', game.actors[0]), 1)`);
  const learned = await state('game.save.learn.feed ?? 0');
  await state('(game.items.foods.slice().forEach((f) => f.remove?.()), game.coach.log.length = 0, game.wishes.start(game.actors[0], "food"), 1)');
  await run(30, '!game.wishes.list.length');
  const after = await shows('feed');
  check('coach: a mash of five gives counts once; three gives and feeding is learned: no hand for a food wish any more', mash === 1 && learned === 3 && !after.length, JSON.stringify({ mash, learned, after }));

  // 8. the grown-ups' "show the hints again": everything is new, the next food wish gets its hand again
  await state('(game.wishes.quiet(game.actors[0]), game.coach.forget(), game.coach.log.length = 0, game.wishes.start(game.actors[0], "food"), 1)');
  const forgot = await state('Object.keys(game.save.learn).length');
  await run(6, 'game.coach.log.some((e) => e.skill === "feed")');
  const again = await shows('feed');
  check('coach: "show the hints again" forgets what he learned, and the hand comes again', forgot === 0 && again.length >= 1, JSON.stringify({ forgot, again }));

  // 9. a finger on the screen: no new hand while it is down, nor in the second after
  await state(calm);
  await state(`(game.coach.finger = true, game.coach.offer('pet', { key: 'pet:f', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 9, gaps: [0] }), 1)`);
  await run(2);
  const whileDown = (await shows('pet')).length;
  await state('(game.coach.finger = false, game.coach.liftAt = game.coach.clock, 1)');
  await run(0.5); const soon = (await shows('pet')).length;
  await run(1.5); const later = (await shows('pet')).length;
  check('coach: no new hand while his finger is on the screen, nor in the second after he lets go', whileDown === 0 && soon === 0 && later === 1, JSON.stringify({ whileDown, soon, later }));

  // ---- the way out (#137): a red ✕ top right in the close-up and the binoculars; a clean tap only
  const xRect = `(() => { const r = (e) => { const b = e?.getBoundingClientRect(); return b && b.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; }, H = game.hud;
    return { x: r(H.xBtn), meter: r(H.meter), ledge: r(H.ledge), pocket: H.pocket.classList.contains('hidden') ? null : r(H.pocket), gear: getComputedStyle(H.gearBtn).display, full: getComputedStyle(H.fullBtn).display,
      vis: getComputedStyle(H.xBtn).visibility, op: +getComputedStyle(H.xBtn.parentNode).opacity, bg: getComputedStyle(H.xBtn).backgroundColor, W: innerWidth, H: innerHeight }; })()`;
  const apart = (a, b) => !a || !b || a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
  const xOk = (g, min) => g.x && g.x[2] >= g.W - 110 && g.x[1] <= 110 && g.x[2] - g.x[0] >= min && apart(g.x, g.meter) && apart(g.x, g.ledge) && apart(g.x, g.pocket) && g.vis === 'visible' && g.op === 1;
  const xTap = async () => { const g = await state(xRect); await tp.mouse.click((g.x[0] + g.x[2]) / 2, (g.x[1] + g.x[3]) / 2); await tp.waitForTimeout(300); };
  const palm = `(() => { const b = game.hud.xBtn, r = b.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'touch' };
    b.dispatchEvent(new PointerEvent('pointerdown', { ...o, pointerId: 31 })); b.dispatchEvent(new PointerEvent('pointerdown', { ...o, pointerId: 32, clientX: o.clientX + 20 }));
    b.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerId: 32 })); b.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerId: 31 })); return game.mode; })()`;
  await state(calm);
  await state('(game.openVisit(game.actors[0]), 1)');
  await wait('game.mode === "visit"', 5000); await tp.waitForTimeout(700); // (the close-up's pockets and faces settle)
  const inVisit = await state(xRect), palmVisit = await state(palm);
  await xTap();
  const outVisit = await state('({ mode: game.mode, frozen: game.actors.some((a) => a.frozen || a.watching), learn: game.save.learn.close ?? 0 })');
  check('the ✕ (#137): in the close-up, red, top right, at least 64 px, clear of the meter, the rail and the pocket; the gear and full screen make way',
    xOk(inVisit, 64) && inVisit.gear === 'none' && inVisit.full === 'none' && /232, 69, 60/.test(inVisit.bg), JSON.stringify(inVisit));
  check('…a palm on it (two fingers) does not leave; a clean tap goes back to the park, and counts for its hand', palmVisit === 'visit' && outVisit.mode === 'play' && !outVisit.frozen && outVisit.learn === 1, JSON.stringify({ palmVisit, outVisit }));
  await state(calm);
  await state('(game.openLook(), 1)');
  await wait('game.mode === "look"', 5000); await tp.waitForTimeout(500);
  const inLook = await state(xRect), palmLook = await state(palm);
  await xTap();
  check('…in the binoculars too (the other top buttons hidden), and a clean tap puts them down', xOk(inLook, 64) && palmLook === 'look' && await state('game.mode') === 'play', JSON.stringify({ inLook, palmLook }));
  const park = await state(xRect);
  check('…and not in the park (the gear is back)', !park.x && park.gear !== 'none', JSON.stringify(park));
  // the close cue: the close-up untouched for 15 s, nothing asked: the hand shows the ✕
  await state(calm);
  await state('(game.save.learn.close = 0, game.openVisit(game.actors[0]), game.coach.ready(), game.coach.log.length = 0, game.idle = 16, 1)');
  await run(5, 'game.coach.log.some((e) => e.skill === "close")');
  const closeCue = await state('game.coach.log.find((e) => e.skill === "close") ?? null');
  const xr = await state(xRect);
  check('…the close-up untouched for 15 s: the hand shows the ✕', !!closeCue && closeCue.x >= xr.x[0] - 2 && closeCue.x <= xr.x[2] + 2, JSON.stringify({ closeCue, x: xr.x }));
  await state('(game.closeVisit(), 1)');
  // the album's ✕ looks the same
  await state('(game.hud.openAlbum(), 1)');
  const albumX = await state('getComputedStyle(document.querySelector(".overlay.album .close")).backgroundColor');
  await state('(game.hud.closeOverlay(), 1)');
  check('…the album\'s ✕ is the same red', /232, 69, 60/.test(albumX), albumX);
  // pockets have no ✕: a tap on its own tile folds it, and so does a touch on the park
  await state(calm);
  const tileAt = await state('(() => { game.hud.openPocket("toys"); const r = game.hud.cats.toys.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  await tp.waitForTimeout(300); await tp.mouse.click(...tileAt); await tp.waitForTimeout(300);
  const byTile = await state('game.hud.open');
  await state('(game.hud.openPocket("toys"), 1)'); await tp.waitForTimeout(300);
  await tp.mouse.click(380, 150); await tp.waitForTimeout(300);
  const byPark = await state('game.hud.open');
  check('a pocket (no ✕) folds when its own tile is tapped again, and on a touch on the park', byTile === null && byPark === null, JSON.stringify({ byTile, byPark }));
  // the grown-ups' pages close by themselves: the panel after a minute untouched, the parents' page after a minute and a half
  const sheets = await state(`(() => { const H = game.hud, now = performance.now(), out = {};
    H.openParents(); H.sheetAt = now - 59000; H.update(0.05); out.panel59 = !H.overlay.classList.contains('hidden'); H.sheetAt = now - 61000; H.update(0.05); out.panel61 = !H.overlay.classList.contains('hidden');
    H.openGuide(); H.sheetAt = now - 61000; H.update(0.05); out.guide61 = !H.overlay.classList.contains('hidden'); H.sheetAt = now - 91000; H.update(0.05); out.guide91 = !H.overlay.classList.contains('hidden');
    return out; })()`);
  check('the grown-ups\' panel closes after a minute untouched, the parents\' page after a minute and a half', sheets.panel59 && !sheets.panel61 && sheets.guide61 && !sheets.guide91, JSON.stringify(sheets));

  check('coach: no page errors', !errs.length, errs.join('\n'));
  await ctx.close();

  // a phone held sideways (844 × 390): the ✕ is smaller and still clear of the meter and the rail
  const pctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const pp = await pctx.newPage();
  await pp.goto(base + '/?try=baby-grows&autostart=1&q=1&nosw=1&still=0&fast=1', { waitUntil: 'load' });
  await pp.waitForFunction('window.game && game.started && game.mode === "play" && game.actors.length === 1', null, { timeout: 60000, polling: 100 });
  await pp.evaluate('(game.openAll(), game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.openVisit(game.actors[0]), 1)');
  await pp.waitForTimeout(800);
  const phone = await pp.evaluate(xRect);
  if (process.env.SHOTS) { await pp.screenshot({ path: process.env.SHOTS + '/x-844.png' }); }
  check('the ✕ on a phone held sideways: 50–64 px, top right, clear of the meter and the rail', xOk(phone, 50) && phone.x[2] - phone.x[0] <= 64, JSON.stringify(phone));
  await pctx.close();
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
