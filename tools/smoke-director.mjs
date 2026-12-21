// Smoke steps for the director (#78, src/engine/director.js): one table says when the stage is free, and the big
// moments are worked out from the save every half second instead of being started by whatever happened last.
// Part of the full suite (tools/smoke.mjs calls directorSteps), in a page of its own (dev/scenarios.json
// "meter-full"); it runs alone too:
//   node tools/smoke-director.mjs            (BASE=http://localhost:8244 for another server)
// Every wait is on the game's own clock (game.time), never on the wall clock: the moment a present starts to fly is
// recorded in game time by a wrapper round the director's tick.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Director, FACTS, STAGE, PAUSE } from '../src/engine/director.js';

// The table as it is meant to be (a copy on purpose: a fact that drops out of a row, or a new one, fails here until it
// is changed in both places, deliberately). Every row kept the blockers of the hand-written test it replaced; moment
// added sheet, held and playing (review of #78).
const EXPECTED = {
  moment: 'off away present flying show scene mode night still growing sheet held playing', land: 'mode night scene show sheet',
  grow: 'show scene flying mode night', travel: 'off away mode night scene show flying', look: 'off away mode scene show flying',
  visit: 'away show scene present flying', moon: 'away show flying scene', game: 'off mode night away scene show present flying held',
  learn: 'mode night still away scene show flying held', visitor: 'off mode night still away scene show present flying', care: 'mode night still scene show',
  weather: 'off mode night scene show', garden: 'off mode night still scene show', coach: 'off scene show away flying', arrive: 'mode night scene show',
  wish: 'off night scene show', whistle: 'mode night away present flying scene show',
};

/** The table itself, without a browser: each fact blocks exactly the kinds that list it, and names itself. */
function tableSteps(check) {
  const clear = () => ({ started: true, travelling: false, night: false, still: false, mode: 'play', rewards: { active: false }, growShow: null,
    presentFlying: false, present: null, held: null, time: 0, together: { on: false }, actors: [{ growing: false, removed: false }], hud: { overlay: { classList: { contains: (c) => c === 'hidden' } } } });
  const set = { off: (G) => { G.started = false; }, away: (G) => { G.travelling = true; }, night: (G) => { G.night = true; }, still: (G) => { G.still = true; },
    mode: (G) => { G.mode = 'visit'; }, scene: (G) => { G.rewards.active = true; }, show: (G) => { G.growShow = {}; }, flying: (G) => { G.presentFlying = true; },
    present: (G) => { G.present = {}; }, growing: (G) => { G.actors[0].growing = true; }, held: (G) => { G.held = {}; }, playing: (G) => { G.together.on = true; }, sheet: (G) => { G.hud.overlay.classList.contains = () => false; } };
  const wrong = [];
  const G0 = clear(), D0 = new Director(G0);
  for (const kind of Object.keys(STAGE)) if (D0.why(kind)) wrong.push(`${kind} blocked in a quiet park by ${D0.why(kind)}`);
  for (const fact of Object.keys(FACTS)) {
    if (!set[fact]) { wrong.push(`no test for the fact ${fact}`); continue; }
    const G = clear(); set[fact](G);
    const D = new Director(G);
    for (const [kind, list] of Object.entries(STAGE)) {
      const why = D.why(kind), want = list.includes(fact) ? fact : '';
      if (why !== want) wrong.push(`${kind} with ${fact}: "${why}", wanted "${want}"`);
    }
  }
  for (const [kind, list] of Object.entries(STAGE)) for (const f of list) if (!FACTS[f]) wrong.push(`${kind} lists an unknown fact ${f}`);
  for (const kind of new Set([...Object.keys(STAGE), ...Object.keys(EXPECTED)])) {
    const has = [...(STAGE[kind] ?? [])].sort().join(' '), want = (EXPECTED[kind] ?? '').split(' ').filter(Boolean).sort().join(' ');
    if (has !== want) wrong.push(`${kind}: [${has}], expected [${want}]`);
  }
  check('the director (#78): one table says when the stage is free; every fact blocks exactly the kinds that list it', !wrong.length, wrong.slice(0, 6).join('; '));
}

/** ctx: { browser, base, check }. */
export async function directorSteps({ browser, base, check }) {
  tableSteps(check);
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  // (as in the full suite: no games of their own, no shower of its own)
  await tp.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || G.__drOff) return; G.__drOff = true; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = (js, ms = 60000) => tp.waitForFunction(js, null, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__drT = game.time, 1)'); await wait(`game.time > window.__drT + ${sec}`, 90000); };
  // nothing of their own accord (no nest, no favourite thing, no wishes, no ouches); the moment a present starts to fly is recorded in game time
  const calm = `(game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false, game.wishes.off = true,
    [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), (() => { const D = game.director, u = D.update.bind(D);
      D.update = (dt) => { u(dt); if (game.presentFlying && window.__flyAt == null) window.__flyAt = game.time; }; })(), 1)`;
  const look = `JSON.stringify({ t: +game.time.toFixed(2), flyAt: window.__flyAt == null ? null : +window.__flyAt.toFixed(2), night: game.night, mode: game.mode, flying: !!game.presentFlying,
    present: game.present ? game.present.kind : null, stars: game.save.stars, need: game.starsNeeded, why: game.director.why('moment') })`;
  const reset = '(window.__flyAt = null, game._presentAway(), game.here.pending = null, game.save.stars = 0, game._updateMeter(), 1)';

  await tp.goto(base + '/?try=meter-full&autostart=1&q=1&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 3');
  await state(calm);
  await gameSeconds(3.5); // (the start holds moments back for 2.5 s)
  await state(reset);

  // 1. a star fills the meter: the present waits until the star is in (about a second), then flies; its landing is on game time
  await state('(game.save.stars = game.starsNeeded - 1, window.__st0 = game.time, game.reward(game.actors[0], "test", 0, 1), 1)');
  const flew = await wait('window.__flyAt != null', 30000);
  const flight = JSON.parse(await state(look));
  const landed = await wait('game.present && game.present.prop.landed', 30000);
  const land = JSON.parse(await state(look));
  const pics = await state('document.querySelectorAll(".fly.present").length');
  const wait1 = flight.flyAt - (await state('window.__st0'));
  check('…a star that fills the meter: the box flies once the star is in (a second of game time), then lands in the park',
    flew && landed && wait1 >= 0.9 && wait1 < 3 && land.present === 'gift' && land.stars === 0 && pics === 0, JSON.stringify({ wait1: +wait1.toFixed(2), flight, land, pics }));

  // 2. while it flies the stage is taken: no close-up, no moon (the moon only yawns)
  await state(reset);
  await state('(game.save.stars = game.starsNeeded, 1)');
  await wait('game.presentFlying', 30000);
  const during = await state('JSON.stringify({ visit: game.openVisit(game.actors[1]), mode: game.mode, moon: (game.setNight(true), game.night), why: game.director.why("visit") })');
  await wait('game.present && game.present.prop.landed', 30000);
  const after = JSON.parse(await state(look));
  check('…while a box flies in: no close-up and no night; then it lands as always', JSON.parse(during).visit === false && JSON.parse(during).mode === 'play' && !JSON.parse(during).moon
    && JSON.parse(during).why === 'flying' && after.present === 'gift' && !after.night, `${during} ${JSON.stringify(after)}`);

  // 3. a full meter at night waits for the morning: nothing all night, and in the morning it comes by itself (no new star),
  // after the morning's pause
  await state(reset);
  await state('(game.setNight(true), game.save.stars = game.starsNeeded + 1, 1)');
  await gameSeconds(5);
  const night = JSON.parse(await state(look));
  await state('(window.__sun = game.time, game.setNight(false), 1)');
  const morning = await wait('window.__flyAt != null', 30000);
  const sun = JSON.parse(await state(look)), pause = sun.flyAt - (await state('window.__sun'));
  check('…a full meter at night: nothing all night; the box comes in the morning by itself, after the morning pause',
    night.night && !night.flying && !night.present && night.stars === night.need + 1 && night.why === 'night' && morning && pause >= 3.4 && pause < 6, JSON.stringify({ night, sun, pause: +pause.toFixed(2) }));
  await wait('game.present && game.present.prop.landed', 30000);

  // 4. under the album nothing lands; closed, it comes
  await state(reset);
  await state('(game.hud.openAlbum(), game.save.stars = game.starsNeeded, 1)');
  await gameSeconds(4);
  const album = JSON.parse(await state(look));
  await state('(game.hud.closeOverlay(), 1)');
  const closed = await wait('window.__flyAt != null', 30000);
  check('…a full meter under the album: nothing lands while it is open; it comes when the album closes',
    !album.flying && !album.present && album.why === 'sheet' && closed, JSON.stringify({ album, after: JSON.parse(await state(look)) }));
  await wait('game.present && game.present.prop.landed', 30000);

  // 5. a box that flew while a close-up opened waits in the save and lands when the close-up closes (#66), without a new star
  await state(reset);
  await state('(game.save.stars = game.starsNeeded, 1)');
  await wait('game.presentFlying', 30000);
  await state('(game.presentFlying = false, game.openVisit(game.actors[1]), game.presentFlying = true, 1)'); // (as if he opened it a frame before the flight began)
  await wait('!game.presentFlying', 30000);
  await gameSeconds(1);
  const inVisit = JSON.parse(await state(look));
  await state('(game.closeVisit(), 1)');
  const back = await wait('game.present && game.mode === "play"', 30000);
  const out = JSON.parse(await state(look));
  check('…a box that flew in during a close-up waits in the save, and lands when the close-up closes',
    inVisit.mode === 'visit' && !inVisit.present && back && out.present === 'gift' && out.stars === 0, JSON.stringify({ inVisit, out }));

  // 6. food in his hand: a box waits (it would turn everybody's head away from the food); dropped, it comes
  await state(reset);
  await state('(game.director.holdUntil = 0, game.hold("meat"), game.save.stars = game.starsNeeded, 1)');
  await gameSeconds(2.5);
  const held = JSON.parse(await state(`${look.slice(0, -2)}, held: game.held?.id ?? null })`));
  await state('(game._clearHeld(), 1)');
  const came = await wait('window.__flyAt != null', 30000);
  check('…food in his hand: a full meter waits; with the hand empty the box comes', held.held === 'meat' && !held.flying && !held.present && held.why === 'held' && came, JSON.stringify(held));
  await wait('game.present && game.present.prop.landed', 30000);

  // 7. one at a time, with a pause: after a moment (here a box that waited in the save lands) the next waits PAUSE seconds
  await state(reset);
  await state('(game.director.holdUntil = 0, game.here.pending = { kind: "gift", sp: [] }, 1)');
  await wait('game.present', 30000);
  const gap = await state('game.director.holdUntil - game.time');
  check(`…after a moment the next one waits about ${PAUSE} s (a nest sent elsewhere is not followed by a box half a second later)`, gap > PAUSE - 1 && gap <= PAUSE, String(gap));

  check('…no page errors in the director steps', !errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// run alone: node tools/smoke-director.mjs
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  await directorSteps({ browser, base, check: (n, ok, x = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${n} ${ok ? '' : x}`); if (!ok) bad++; } });
  await browser.close();
  process.exit(bad ? 1 : 0);
}
