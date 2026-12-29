// Smoke steps for the pointing hand (#133, src/ui/coach.js) that need a real page: where things are drawn. The rules
// (when a hand comes, which one, how often, what counts as learned, feeding #134, the close-up #135, the binoculars
// #136, the way out #137, the review of #142) are in node: tools/sim/coach.test.mjs, coach-feed.test.mjs and
// coach-screens.test.mjs (#184). This file keeps the drawn places: the hand at a new button as it pops in and its glow
// (CSS), at the food picture and the palm, inside the door, the binoculars' button, their ring, the ✕ and the sun; the
// ✕ itself (red, its size and place on a tablet and a phone held sideways, the album's the same red); and real taps on
// the drawn ✕, a tile and the park. Each check names the half that went to node: "(…: node)".
// Part of the full suite (tools/smoke.mjs calls coachSteps), in a page of its own (dev/scenarios.json "baby-grows");
// it runs alone too:
//   node tools/smoke-coach.mjs              (BASE=http://localhost:8135 for another server)
// The game is stepped inside the page (game time), the hand's shows are read from `game.coach.log` (recorded, not
// sampled); the pop-in of a button and the page's own animations run on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, soft } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function coachSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = soft((js, ms = 30000) => gameWait(tp, js, ms, 100));
  // game seconds, stepped in the page (the coach runs in Game.step)
  const run = (sec, until = 'false') => state(`(() => { for (let i = 0; i < ${sec} * 20; i++) { game.step(0.05); if (${until}) return +game.time.toFixed(2); } return null; })()`);
  // nothing asks for anything, nothing of its own accord; the hand's log starts empty
  // (and nothing learned yet: the scenario's park is old enough for the floor of format 6 to have learned feeding)
  const calm = `(game._checkMeter = () => {}, game._grow = (a) => { a.growing = false; }, game.actors.forEach((a) => { a.growing = false; a.data.xp = [0, 20, 80][a.stage] ?? a.data.xp; }), /* (xp at the start of its stage: past the next one, the game starts a grow-up every second that the stub never ends, #40, and a growing one has no bubble and no wish) */ game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false,
    game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.hud.foldPocket(), game.held = null, game.hud.setHeld(null), game.items.clear(),
    game.hud.fresh.clear(), game.save.learn = {}, game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, game.idle = 0, 1)`;
  // the first show of a skill, with the drawn box of an element ([left, top, right, bottom]); the hand inside it
  const shown = (when, el) => state(`(() => { const L = game.coach.log.find((e) => ${when}) ?? null, r = (${el}).getBoundingClientRect(); return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; })()`);
  const inside = (L, r, pad = 2) => !!L && L.x >= r[0] - pad && L.x <= r[2] + pad && L.y >= r[1] - pad && L.y <= r[3] + pad;

  await tp.goto(base + '/?try=baby-grows&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=1', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 1', 60000);
  await state('(game.openAll(), 1)'); // (every button in place, nothing waiting to pop in: the steps below choose what arrives)
  await state(calm);

  // a new button pops in (a CSS animation from scale 0): the hand is drawn at it only once it stands at its size, from
  // the left at the tile; then the tile glows
  await state(`(() => { delete game.save.open.place; game.hud.refreshOpen(); window.__w = []; const b = game.hud.cats.place;
    const probe = () => { const L = game.coach.log.find((e) => e.key === 'arrive:place'); window.__w.push([b.getBoundingClientRect().width, b.offsetWidth, !!L]); if (!L && window.__w.length < 400) requestAnimationFrame(probe); };
    game.openUp('place'); game.arriveT = 0; requestAnimationFrame(probe); return 1; })()`);
  const arrived = await wait('game.coach.log.some((e) => e.key === "arrive:place")', 15000);
  const a1 = await state(`(() => { const b = game.hud.cats.place, r = b.getBoundingClientRect(), L = game.coach.log.find((e) => e.key === 'arrive:place');
    const early = window.__w.filter(([w, ow, shown]) => shown && w < ow * 0.8).length;
    return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round), early, cls: b.className }; })()`);
  await wait('!game.hud.cats.place.classList.contains("arrive")', 5000);
  const glow = await state('getComputedStyle(game.hud.cats.place).animationName');
  check('coach: a new button\'s hand is drawn from the left at its tile, never while the tile is still smaller than 80 % of its size; then the tile glows (that it waits for the pop-in, and the gesture: node)',
    arrived && Math.abs(a1.L.x - a1.r[0]) < 10 && a1.L.y > a1.r[1] && a1.L.y < a1.r[3] && !a1.early && glow === 'want', JSON.stringify({ arrived, a1, glow }));

  // ---- feeding (#134): the hand presses the wished food where the open pocket draws it, and the food on the palm
  const scr = (w) => `(() => { const p = ${w}.clone().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()`;
  await state(calm);
  await state('(window.__A = game.actors[0], window.__food = __A.spec.likes[0], __A.stop(), __A.setState("idle"), __A.idleFor = 30, game.wishes.start(__A, "food", __food), game.hud.openPocket("food"), 1)');
  await run(4, 'game.coach.log.some((e) => e.skill === "feed" && e.gesture === "glide")');
  const glide = await state(`(() => { const L = game.coach.log.find((e) => e.skill === 'feed' && e.gesture === 'glide'), it = document.querySelector('.pocket .item.want'), r = it?.getBoundingClientRect();
    const a = ${scr('__A.centre(new game.camera.position.constructor())')}; return { L, want: it?.dataset.id, r: r && [r.left, r.top, r.right, r.bottom].map(Math.round), a: a.map(Math.round), food: __food }; })()`);
  check('feeding (#134): the hand presses the ringed food where the open pocket draws it (that it is ringed and first, and the glide to the hungry one: node)',
    !!glide.L && glide.want === glide.food && glide.L.fx >= glide.r[0] && glide.L.fx <= glide.r[2] && glide.L.fy >= glide.r[1] && glide.L.fy <= glide.r[3], JSON.stringify(glide));
  await state('(game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, game.hold(__food), 1)');
  const tHeld = await run(1.5, 'game.coach.log.some((e) => e.key === "feed:held")');
  const heldL = await shown('e.key === "feed:held"', 'document.querySelector(".heldfood canvas")');
  check('…food in his hand: the hand presses it where the palm draws it (the palm, within a second, the 15 s and the bounces: node)',
    tHeld != null && heldL.L.fx >= heldL.r[0] - 4 && heldL.L.fx <= heldL.r[2] + 4 && heldL.L.fy >= heldL.r[1] - 4 && heldL.L.fy <= heldL.r[3] + 4, JSON.stringify({ tHeld, heldL }));

  // ---- the close-up (#135): a trick wish in the park, the hand on the door
  await state(calm);
  await state('(__A.stop(), __A.setState("idle"), __A.idleFor = 30, game.wishes.start(__A, "trick"), 1)');
  await run(4, 'game.coach.log.some((e) => e.skill === "door")');
  const doorL = await shown('e.skill === "door"', 'game.hud.door');
  check('the close-up (#135): a trick wish in the park, the hand points inside the drawn door (when, and none once he knows it: node)', inside(doorL.L, doorL.r), JSON.stringify(doorL));

  // ---- the binoculars (#136): a new sight, the hand on their button; inside, the slide hand ends in the ring
  await state(calm);
  await state('(game.save.learn.look = 0, game.coach.quietNext = 1e9, game.hud.sightArrived(), 1)'); // (no quiet-moment beckon now: it may pick this very button, and the sight's hand then waits for it)
  const tLook = await run(3, 'game.coach.log.some((e) => e.key === "look:sight")');
  const lookL = await shown('e.key === "look:sight"', 'game.hud.lookBtn');
  check('the binoculars (#136): a new sight\'s hand points inside the drawn binoculars button (that it comes: node)', tLook != null && inside(lookL.L, lookL.r), JSON.stringify({ tLook, lookL }));
  await state(calm);
  await state('(window.__found = game.save.found.slice(), game.save.found = [], game.save.learn.lookFind = 0, game.save.learn.lookPan = 0, game.openLook(), 1)');
  await wait('game.mode === "look"', 3000);
  const tSw = await run(8, 'game.coach.log.some((e) => e.skill === "lookPan")');
  const sw = await state(`(() => { const L = game.coach.log.find((e) => e.skill === 'lookPan'), r = game.hud.glass.querySelector('.aim').getBoundingClientRect(); return { L, ring: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] }; })()`);
  check('…inside, the slide hand ends in the middle of the drawn ring (where it starts, how often, learned in two looks: node)',
    tSw != null && Math.hypot(sw.L.x - sw.ring[0], sw.L.y - sw.ring[1]) < 20, JSON.stringify({ tSw, sw }));
  await state('(game.closeLook(), game.save.found = window.__found, 1)'); await wait('game.mode === "play"', 3000);

  // ---- the way out (#137): a red ✕ top right in the close-up and the binoculars
  const xRect = `(() => { const r = (e) => { const b = e?.getBoundingClientRect(); return b && b.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; }, H = game.hud;
    return { x: r(H.xBtn), meter: r(H.meter), ledge: r(H.ledge), pocket: H.pocket.classList.contains('hidden') ? null : r(H.pocket), gear: getComputedStyle(H.gearBtn).display, full: getComputedStyle(H.fullBtn).display,
      vis: getComputedStyle(H.xBtn).visibility, op: +getComputedStyle(H.xBtn.parentNode).opacity, bg: getComputedStyle(H.xBtn).backgroundColor, W: innerWidth, H: innerHeight }; })()`;
  const apart = (a, b) => !a || !b || a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
  const xOk = (g, min) => g.x && g.x[2] >= g.W - 110 && g.x[1] <= 110 && g.x[2] - g.x[0] >= min && apart(g.x, g.meter) && apart(g.x, g.ledge) && apart(g.x, g.pocket) && g.vis === 'visible' && g.op === 1;
  const xTap = async () => { const g = await state(xRect); await tp.mouse.click((g.x[0] + g.x[2]) / 2, (g.x[1] + g.x[3]) / 2); await tp.waitForTimeout(300); }; // (wall clock: the button answers on the next frames, a page animation)
  await state(calm);
  await state('(game.openVisit(game.actors[0]), 1)');
  await wait('game.mode === "visit"', 5000); await tp.waitForTimeout(700); // (the close-up's pockets and faces settle)
  const inVisit = await state(xRect);
  await xTap();
  const outVisit = await state('game.mode');
  check('the ✕ (#137): in the close-up, red, top right, at least 64 px, clear of the meter, the rail and the pocket; the gear and full screen make way',
    xOk(inVisit, 64) && inVisit.gear === 'none' && inVisit.full === 'none' && /232, 69, 60/.test(inVisit.bg), JSON.stringify(inVisit));
  check('…a real tap in the middle of the drawn ✕ goes back to the park (a palm stays, the tap counts for its hand: node)', outVisit === 'play', JSON.stringify({ outVisit }));
  await state(calm);
  await state('(game.openLook(), 1)');
  await wait('game.mode === "look"', 5000); await tp.waitForTimeout(500); // (wall clock: the binoculars' buttons settle, page animations)
  const inLook = await state(xRect);
  const others = await state('[...game.hud.xBtn.parentNode.children].filter((e) => e !== game.hud.xBtn && !e.hidden).map((e) => [e.className, getComputedStyle(e).display, getComputedStyle(e).visibility])');
  await xTap();
  const outLook = await state('game.mode');
  check('…in the binoculars too (the other top buttons hidden), and a real tap on it puts them down (a palm does not: node)',
    xOk(inLook, 64) && others.every(([, d, v]) => d === 'none' || v === 'hidden') && outLook === 'play', JSON.stringify({ inLook, others, outLook }));
  const park = await state(xRect);
  check('…and not in the park (the gear is back)', !park.x && park.gear !== 'none', JSON.stringify(park));
  // the way out shown: the hand inside the drawn ✕ (in the night: the sun)
  {
    const exitFirst = async (open, skill) => {
      await state(calm);
      await state(`(game.save.learn.close = 0, game.save.learn.sun = 0, ${open}, game.coach.ready(), game.coach.log.length = 0, game.idle = 0, 1)`);
      await run(16, `game.coach.log.some((e) => e.skill === '${skill}')`);
      return state(`(() => { const L = game.coach.log.find((e) => e.skill === '${skill}'); return L ? { ...L, mode: game.mode, night: game.night } : { none: game.coach.log.map((e) => e.key), mode: game.mode }; })()`);
    };
    const lk = await exitFirst('game.openLook()', 'close');
    const xl = await state(xRect);
    await state('(game.closeLook(), 1)'); await wait('game.mode === "play"', 3000);
    check('…the way-out hand points inside the drawn ✕ of the binoculars (after 10 s untouched, not before: node)', lk.mode === 'look' && inside(lk, xl.x), JSON.stringify({ lk, x: xl.x }));
    const vc = await exitFirst('game.openVisit(game.actors[0])', 'close');
    const xr = await state(xRect);
    await state('(game.closeVisit(), 1)'); await wait('game.mode === "play"', 3000);
    check('…and inside the drawn ✕ of the close-up (after 10 s untouched with nothing asked, and only the ✕ counts: node)', vc.mode === 'visit' && inside(vc, xr.x), JSON.stringify({ vc, x: xr.x }));
    const nt = await exitFirst('game.setNight(true)', 'sun');
    const sr = await state('(() => { const b = game.hud.cats.sleep.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })()');
    await state('(game.setNight(false), 1)'); await run(2);
    check('…the night: the hand is at the drawn sun (everybody asleep and 10 s untouched, and between his taps: node)', !!nt.t && nt.night && nt.x >= sr[0] - 40 && nt.x <= sr[2] + 2 && nt.y >= sr[1] && nt.y <= sr[3], JSON.stringify({ nt, sr }));
  }
  // the album's ✕ looks the same
  await state('(game.hud.openAlbum(), 1)');
  const albumX = await state('getComputedStyle(document.querySelector(".overlay.album .close")).backgroundColor');
  await state('(game.hud.closeOverlay(), 1)');
  check('…the album\'s ✕ is the same red', /232, 69, 60/.test(albumX), albumX);
  // pockets have no ✕: a real tap on its own drawn tile folds it, and so does a real tap on the park
  await state(calm);
  const tileAt = await state('(() => { game.hud.openPocket("toys"); const r = game.hud.cats.toys.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  await tp.waitForTimeout(300); await tp.mouse.click(...tileAt); await tp.waitForTimeout(300); // (wall clock: the pocket opens, a page animation) (and answers the tap)
  const byTile = await state('game.hud.open');
  await state('(game.hud.openPocket("toys"), 1)'); await tp.waitForTimeout(300); // (wall clock: the pocket opens)
  await tp.mouse.click(380, 150); await tp.waitForTimeout(300); // (wall clock: the tap on the park is answered)
  const byPark = await state('game.hud.open');
  check('a pocket (no ✕) folds when a real finger taps its drawn tile again, and on the park (the rule: node)', byTile === null && byPark === null, JSON.stringify({ byTile, byPark }));

  check('coach: no page errors', !errs.length, errs.join('\n'));
  await ctx.close();

  // a phone held sideways (844 × 390): the ✕ is smaller and still clear of the meter and the rail
  const pctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const pp = await pctx.newPage();
  await pp.goto(base + '/?try=baby-grows&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=1', { waitUntil: 'load' });
  await gameWait(pp, 'window.game && game.started && game.mode === "play" && game.actors.length === 1', 60000, 100);
  await pp.evaluate('(game.openAll(), game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.openVisit(game.actors[0]), 1)');
  await pp.waitForTimeout(800); // (wall clock: the close-up's pockets and faces settle, page animations)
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
