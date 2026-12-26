// Smoke steps for the later sights (#109): a new park has only today's fourteen; the play clock (save.playT) runs only
// while he plays; the next sight arrives on that clock, never right after something else new (a gap filler) and never
// two close together; the binoculars twinkle until it is found; it is saved. Part of the full suite (tools/smoke.mjs
// calls sightSteps right after the binoculars), and it runs alone too, in a park of its own (dev/scenarios.json
// "new-sight"), where it also reloads the page:
//   node tools/smoke-sights.mjs            (BASE=http://localhost:8243 for another server)
// Every wait is on the game's own clocks (game.time, save.playT), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { page, state, until, check, alone }. alone: a park of its own (then it also reloads the page). */
export async function sightSteps({ page, state, until, check, alone = false }) {
  const wait = (js, ms = 30000) => until(js, ms).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__sT = game.time, 1)'); await until(`game.time > window.__sT + ${sec}`, 60000); };
  const twinkle = 'game.hud.lookBtn.classList.contains("new")';
  // (a stage of its own: nothing new lands meanwhile, a waiting present is put aside and given back at the end)
  await state('(game._checkMeter0 ??= game._checkMeter, game._checkMeter = () => {}, 1)');
  await wait('!game.presentFlying', 20000);
  await state('(window.__sgGift = [game.present, game.here.pending, game.obstacles.filter((o) => o.present)], game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  await state('(game.night && game.setNight(false), 1)');
  await wait('game.mode === "play" && !game.night', 20000);

  // a new park has only today's sights: none of the later ones is there, nothing of them shows, no twinkle
  const fresh = await state(`import('./src/engine/save.js').then((m) => { const S = game.sights;
    return { arrived: game.save.sights.length, findable: S.all().filter((s) => m.LATER_SIGHTS.includes(s.id)).map((s) => s.id),
      shown: [S.quetzal, ...S.gallis, S.spout, S.compy, S.croc, S.lava, ...S.flies, ...S.family, S.raptor, S.mosa, S.rhampho, ...S.pachys, S.dimetro].filter((o) => o?.visible).length,
      perches: S.rim.filter((r) => ['geyser', 'bush', 'mammals', 'dimetrodon'].includes(r.id) && r.on).length, twinkle: ${twinkle} }; })`);
  check('later sights (#109): a new park has only today\'s fourteen, nothing of the later ones shows, the binoculars do not twinkle',
    fresh.arrived === 0 && !fresh.findable.length && !fresh.shown && !fresh.perches && !fresh.twinkle, JSON.stringify(fresh));

  // the play clock runs while he plays in the park, and stands still in the binoculars, when nobody touches the screen, and at night
  const run = async (setup, undo) => {
    if (setup) await state(setup);
    await state('(window.__p0 = game.save.playT, 1)');
    await gameSeconds(3);
    const d = await state('game.save.playT - window.__p0');
    if (undo) await state(undo);
    return +d.toFixed(2);
  };
  const open = await state('JSON.stringify(game.save.open)');
  const played = await run();
  const looking = await run('(game.openLook(), game.lookout.on = false, 1)', '(game.lookout.on = true, game.closeLook(), 1)');
  const still = await run('(window.__still = game.stillAfter, game.stillAfter = 60, game.untouched = 1e4, 1)', '(game.stillAfter = window.__still, game.untouched = 0, 1)');
  await state('(game.setNight(true), 1)');
  await wait('game.night', 10000);
  const night = await run();
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.mode === "play"', 20000);
  check('…the play clock runs while he plays in the park, and stands still in the binoculars, with nobody touching, and at night',
    played > 1 && looking === 0 && still === 0 && night === 0, JSON.stringify({ played, looking, still, night }));

  // the next sight arrives on the clock: not before its time, not right after something else new, not soon after the last one
  const due = await state('import("./src/world/sights.js").then((m) => [m.sightDue(0), m.SIGHT_GAP * 60, m.SIGHT_QUIET * 60])');
  await state(`(game.save.playT = ${due[0]} - 40, game.save.sightAt = 0, game.sights.newsAt = -Infinity, 1)`);
  await gameSeconds(3);
  const early = await state('game.save.sights.length');
  await state(`(game.save.rewards += 1, game.save.playT = ${due[0]} + 5, 1)`); // (as if a gift box had just been opened)
  await gameSeconds(3);
  const afterGift = await state('({ n: game.save.sights.length, noticed: game.sights.newsAt >= ' + due[0] + ' })');
  await state(`(game.save.playT += ${due[2]} + 5, 1)`); // (four quiet minutes of play later)
  const came = await wait('game.save.sights.length === 1', 20000);
  const first = await state(`({ id: game.save.sights[0], at: Math.round(game.save.sightAt - game.save.playT), twinkle: ${twinkle} })`);
  check('…the first later sight arrives on the play clock: not before its time, not right after a gift box, and then it does (the binoculars twinkle)',
    early === 0 && afterGift.n === 0 && afterGift.noticed && came && first.id === 'quetzalcoatlus' && Math.abs(first.at) < 5 && first.twinkle, JSON.stringify({ early, afterGift, first }));
  await state('(game.save.rewards -= 1, 1)');
  await gameSeconds(2.5); // (the clock notices that too: one more bit of news, long before the next is due)
  await state(`(game.save.playT = game.save.sightAt + ${due[1]} - 60, 1)`);
  await gameSeconds(3);
  const soon = await state('game.save.sights.length');
  await state('(game.save.playT += 120, 1)');
  const second = await wait('game.save.sights.length === 2', 20000);
  check('…the next one waits half an hour of play after the last, then arrives (the geyser, at its place behind the fence)',
    soon === 1 && second && await state('game.save.sights[1]') === 'geyser', JSON.stringify({ soon, sights: await state('game.save.sights') }));
  await state(`(game.save.playT = ${alone ? 'game.save.sightAt' : '-1e9'}, 1)`); // (the rest of the suite keeps the clock out of the way)
  check('…no button came by the clock meanwhile', await state('JSON.stringify(game.save.open)') === open);

  // it is placed where it can be seen, found at its level the usual way, and the twinkle goes once every new one is found
  const placed = await state(`(() => { const S = game.sights, R = S.spot.geyser, b = game.world.bounds;
    const out = (R.pos.x / b.rx) ** 2 + (R.pos.z / b.rz) ** 2, gap = Math.min(...S.rim.filter((r) => r.on && r !== R).map((r) => r.pos.distanceTo(R.pos)));
    return { on: R.on, out: +out.toFixed(2), gap: +gap.toFixed(2), shows: S._shows(R.pos, R.h) }; })()`);
  check('…the geyser stands behind the fence, apart from the other things there, and it can be seen', placed.on && placed.out > 1.2 && placed.gap > 1 && placed.shows > 0, JSON.stringify(placed));
  const find = async (id) => {
    let level = null, said = false;
    // (the names the banner showed are recorded: another sight named just after this one took the banner before it was read, #122)
    await state('(window.__shown = [], window.__ss ??= game.hud.showSight.bind(game.hud), game.hud.showSight = (n, f) => { window.__shown.push(n); window.__ss(n, f); }, 1)');
    for (let k = 0; k < 3 && !said; k++) { // (it comes and goes: when it went before it was recognised, wait for the next time)
      if (!await wait(`game.sights.all().some((s) => s.id === '${id}')`, 60000)) return { id, there: false };
      level = await state(`game.sights.all().find((s) => s.id === '${id}')?.level ?? null`);
      if (await state('game.mode') !== 'look') await state('(game.openLook(), 1)');
      // (the glass is held on it at every step until it is named, as a child holds it still: the camera still eases to where
      // he stands as the binoculars come up, so one aim from where it was a moment ago can rest the glass on the snail
      // next to it instead – nightly 22 Dec 2026. What the glass rested on is recorded for the failure line.)
      await state(`(() => { const L = game.lookout, B = game.world.binoc; window.__rest = [];
        const aim = () => { const s = game.sights.all().find((x) => x.id === '${id}'); if (!s || !game.world.binoc) return; const v = s.pos.clone().sub(game.camera.position);
          B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = 16; L.idle = -1.5; game.idle = 0;
          if (L.aim && window.__rest.at(-1) !== L.aim) window.__rest.push(L.aim); };
        L.aim = null; L.paid.set('${id}', game.time); aim(); window.__aimF = game.every ? game.every(aim) : null; })()`); // (paid: no star, this run's star meter stays as it was)
      said = await wait(`game.lookout.said.has('${id}') || !game.sights.all().some((s) => s.id === '${id}')`, 30000) && await state(`game.lookout.said.has('${id}')`);
      await state('(window.__aimF && game.unwatch(window.__aimF), window.__aimF = null, 1)');
    }
    return { id, level, said, found: await state(`game.save.found.includes('${id}')`), names: await state('window.__shown'), twinkle: await state(twinkle), rested: await state('window.__rest') };
  };
  const q = await find('quetzalcoatlus');
  check('…the Quetzalcoatlus high in the sky (easy) is found and named; the binoculars still twinkle for the geyser', q.level === 1 && q.said && q.found && q.names.includes('Quetzalcoatlus') && q.twinkle, JSON.stringify(q));
  const g = await find('geyser');
  check('…the geyser (medium: only while it spouts) is found and named, and the twinkle goes', g.level === 2 && g.said && g.found && g.names.some((n) => ['Geyser', 'Geiser'].includes(n)) && !g.twinkle, JSON.stringify(g));
  await state('(game.closeLook(), 1)');
  await wait('game.mode === "play"', 10000);
  // a sight that cannot be found where he is (the Deinosuchus lives on the beach; the fireflies come out at night) does not make the
  // binoculars twinkle here, and the clock only brings one that lives here (review of #109)
  const away = await state(`(() => { const T = game.sights, S = game.save, was = [...S.sights], beach = !!game.world.theme.water;
    const ff = T._fits('fireflies', false);
    S.sights = [...was, 'deinosuchus', 'fireflies']; T.update(0); T.clockT = 0; T._clock(0.02);
    const tw = game.hud.lookBtn.classList.contains('new'), un = T.unseen(), next = T.nextLater();
    S.sights = was; T.clockT = 0; T._clock(0.02);
    return { beach, night: game.night, tw, un, next, nextFits: next === null || T._fits(next, false), ff, back: !game.hud.lookBtn.classList.contains('new') || T.unseen().length > 0 };
  })()`);
  check('…a sight that lives elsewhere, or only at night, does not make the binoculars twinkle here by day; the next to come always lives here',
    (away.beach || !away.un.includes('deinosuchus')) && (away.night || !away.un.includes('fireflies')) && away.tw === away.un.length > 0 && away.nextFits && away.back, JSON.stringify(away));

  if (alone) { // saved: after a reload both are there and found, and a third that arrives now twinkles across a reload too
    await state('(game.sights.arriveNext(), game.persist(), 1)');
    await page.reload({ waitUntil: 'load' });
    await until('window.game && game.started', 30000);
    await wait('game.mode === "play"', 30000);
    const back = await state(`({ sights: game.save.sights, found: ['quetzalcoatlus', 'geyser'].every((id) => game.save.found.includes(id)), twinkle: ${twinkle} })`);
    check('…the sights that arrived survive a reload, and so does the twinkle for one not found yet', back.sights.join() === 'quetzalcoatlus,geyser,gallimimus' && back.found && back.twinkle, JSON.stringify(back));
  }
  // (the stage back as it was)
  await state('(() => { const [p, pend, obs] = window.__sgGift ?? []; if (p && !game.present && !game.presentFlying && !game.here.pending) { game.present = p; game.here.pending = pend; game.obstacles.push(...obs); } else p?.prop.group.removeFromParent(); window.__sgGift = null; if (game._checkMeter0) game._checkMeter = game._checkMeter0; return 1; })()');
}

/**
 * The second five later sights (December 2026): Microraptor (the jungle), Mosasaurus and Rhamphorhynchus (the beach),
 * Pachyrhinosaurus (the snow), Dimetrodon (all but the snow). A page of its own ("new-sight": the valley, two dinosaurs,
 * the first nine later sights already here and found); the section "sights2" of the full suite. Each comes on the play
 * clock after the ninth, not before its time, the first that lives where he plays; it can be found there and not where it
 * does not live, and its first find pays a star like any first find. ctx: { browser, base, check }.
 */
export async function laterSightSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 30000) => gameWait(page, js, ms, 100);
  const wait = (js, ms = 30000) => until(js, ms).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__sT = game.time, 1)'); await until(`game.time > window.__sT + ${sec}`, 60000); };
  const twinkle = 'game.hud.lookBtn.classList.contains("new")';
  await page.goto(base + '/?try=new-sight&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 2 && game.mode === "play"', 60000);
  // (a stage of its own: nothing new lands meanwhile; the first nine are here and found; every place is his)
  const L9 = await state(`import('./src/engine/save.js').then((m) => { const G = game, S = G.save;
    G._checkMeter = () => {}; S.settings.ouch = false; G.wishes.off = true; G.lookout.paid.clear();
    for (const a of ['beach', 'snow', 'jungle']) if (!S.unlocked.includes(a)) S.unlocked.push(a);
    S.sights = m.LATER_SIGHTS.slice(0, 9); S.found = [...new Set([...(S.found ?? []), ...S.sights])]; S.sightAt = 0; S.playT = 0;
    G.sights.key = ''; G.hud.refreshNew(); return m.LATER_SIGHTS.slice(9); })`);
  const due = await state('import("./src/world/sights.js").then((m) => [9, 10, 11, 12, 13].map((n) => m.sightDue(n)).concat(m.SIGHT_GAP * 60))');
  const gap = due[5];
  /** Bring the clock to the n-th time (it may come now), as if the last arrival was long enough ago. */
  const clockTo = (sec) => state(`(game.save.playT = Math.max(${sec}, game.save.sightAt + ${gap}) + 5, game.sights.newsAt = -Infinity, 1)`);
  const travel = async (id) => {
    await until(`game.canTravel('${id}') || game.save.area === '${id}'`, 30000);
    await state(`(game.save.area !== '${id}' && game.goToArea('${id}'), 1)`);
    return wait(`game.save.area === '${id}' && !game.travelling && game.mode === 'play'`, 30000);
  };
  // found the usual way: the glass held on it (as a child holds it still), named, a first find's star (stars counted)
  const find = async (id, tries = 3) => {
    // (only this one can pay: the older sights are found and paid already, and free play pays nothing meanwhile)
    await state(`(() => { const F = game.save.found, L = game.lookout, five = ${JSON.stringify(L9)}; game.freeStarT = 1e9;
      for (const k of Object.keys(game.sights.pos)) if (!five.includes(k)) { if (!F.includes(k)) F.push(k); L.paid.set(k, game.time); } return 1; })()`);
    const s0 = await state('game.save.stars');
    let said = false, level = null;
    for (let k = 0; k < tries && !said; k++) {
      if (!await wait(`game.sights.all().some((s) => s.id === '${id}')`, 120000)) break;
      level = await state(`game.sights.all().find((s) => s.id === '${id}')?.level ?? null`);
      if (await state('game.mode') !== 'look') await state('(game.openLook(), 1)');
      await state(`(() => { const L = game.lookout;
        const aim = () => { const B = game.world.binoc, s = game.sights.all().find((x) => x.id === '${id}'); if (!s || !B) return; const v = s.pos.clone().sub(game.camera.position);
          B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = 16; L.idle = -1.5; game.idle = 0; };
        L.aim = null; aim(); window.__aimF = game.every(aim); })()`);
      said = await wait(`game.lookout.said.has('${id}') || !game.sights.all().some((s) => s.id === '${id}')`, 40000) && await state(`game.lookout.said.has('${id}')`);
      await state('(window.__aimF && game.unwatch(window.__aimF), window.__aimF = null, 1)');
    }
    const r = { id, level, said, found: await state(`game.save.found.includes('${id}')`), stars: await state('game.save.stars') - s0 };
    await state('(game.freeStarT = 0, 1)');
    await state('(game.mode === "look" && game.closeLook(), 1)');
    await wait('game.mode === "play"', 10000);
    return r;
  };
  /** Which of the five could be found in this place (`here`: arrived, fits the place and the hour). */
  const hereNow = () => state(`${JSON.stringify(L9)}.filter((id) => game.sights.here(id))`);

  // the valley: the Dimetrodon is the first of the five that lives here (the jungle's Microraptor waits for the jungle); not before its time
  await clockTo(due[0] - 45);
  await state(`(game.save.playT = ${due[0]} - 40, 1)`);
  await gameSeconds(3);
  const early = await state('game.save.sights.length');
  await clockTo(due[0]);
  const came = await wait('game.save.sights.length === 10', 20000);
  const d = { early, came, id: await state('game.save.sights[9]'), twinkle: await state(twinkle) };
  check('later sights, the second five: in the valley the Dimetrodon comes first (the Microraptor lives in the jungle), on its time, and the binoculars twinkle',
    early === 9 && came && d.id === 'dimetrodon' && d.twinkle, JSON.stringify(d));
  const fd = await find('dimetrodon');
  check('…the Dimetrodon on its warm rock behind the park (medium) is found and named; a first find pays a star; the twinkle goes',
    fd.level === 2 && fd.said && fd.found && fd.stars === 1 && !await state(twinkle), JSON.stringify(fd));
  await clockTo(due[1]);
  await gameSeconds(3);
  const valley = { n: await state('game.save.sights.length'), next: await state('game.sights.nextLater()'), here: await hereNow() };
  check('…and nothing else comes in the valley: the other four live elsewhere (the beach, the snow, the jungle)',
    valley.n === 10 && valley.next === null && valley.here.join() === 'dimetrodon', JSON.stringify(valley));

  // the jungle: the Microraptor comes, clinging to a tree, and glides from tree to tree
  const tj = await travel('jungle');
  await clockTo(due[1]);
  const cj = await wait('game.save.sights.length === 11', 20000);
  const j = { tj, cj, id: await state('game.save.sights[10]'), here: await hereNow(), trees: await state('game.sights._trees().length') };
  check('…in the jungle the Microraptor comes; there it can be found, and so can the Dimetrodon', tj && cj && j.id === 'microraptor' && j.here.join() === 'microraptor,dimetrodon' && j.trees > 2, JSON.stringify(j));
  const fm = await find('microraptor');
  check('…the Microraptor on a tree trunk (medium) is found and named, and pays its star', fm.level === 2 && fm.said && fm.found && fm.stars === 1, JSON.stringify(fm));

  // the beach: the Mosasaurus, then the Rhamphorhynchus
  const tb = await travel('beach');
  await clockTo(due[2]);
  const cb1 = await wait('game.save.sights.length === 12', 20000);
  await clockTo(due[3]);
  const cb2 = await wait('game.save.sights.length === 13', 20000);
  const b = { tb, cb1, cb2, ids: await state('game.save.sights.slice(11)'), here: await hereNow() };
  check('…on the beach the Mosasaurus comes, and the Rhamphorhynchus after it; the Microraptor is not found here',
    tb && cb1 && cb2 && b.ids.join() === 'mosasaur,rhamphorhynchus' && b.here.join() === 'mosasaur,rhamphorhynchus,dimetrodon', JSON.stringify(b));
  const fmo = await find('mosasaur');
  check('…the Mosasaurus far out in the lagoon (easy) is found and named, and pays its star', fmo.level === 1 && fmo.said && fmo.found && fmo.stars === 1, JSON.stringify(fmo));
  const frh = await find('rhamphorhynchus', 4);
  check('…the Rhamphorhynchus skimming the water (medium) is found and named, and pays its star', frh.level === 2 && frh.said && frh.found && frh.stars === 1, JSON.stringify(frh));
  const fish = await wait('game.sights.rh.phase === "fly" && game.sights.rhampho.userData.fish.visible', 90000);
  check('…and it flies on with a fish it caught', fish);

  // the snow: the Pachyrhinosaurus herd on the far hill; nothing of the beach, the jungle or the warm rock here
  const ts = await travel('snow');
  await clockTo(due[4]);
  const cs = await wait('game.save.sights.length === 14', 20000);
  const sn = { ts, cs, id: await state('game.save.sights[13]'), here: await hereNow(), rock: await state('game.sights.spot.dimetrodon.on'), twinkle: await state(twinkle) };
  check('…in the snow the Pachyrhinosaurus come; only they can be found here (no Dimetrodon, no rock for it), and the binoculars twinkle',
    ts && cs && sn.id === 'pachyrhinosaurus' && sn.here.join() === 'pachyrhinosaurus' && !sn.rock && sn.twinkle, JSON.stringify(sn));
  const fp = await find('pachyrhinosaurus', 4);
  check('…the Pachyrhinosaurus walking along the far hill (medium) are found and named, and pay their star; the twinkle goes',
    fp.level === 2 && fp.said && fp.found && fp.stars === 1 && !await state(twinkle), JSON.stringify(fp));
  const herds = await wait('game.sights.gal.u >= 0', 240000) && await state('game.sights.pc.u < 0');
  check('…the Gallimimus run there too, taking turns with them on the hill (never both at once)', herds);
  const all = await state('({ n: game.save.sights.length, next: game.sights.nextLater() })');
  check('…all fourteen have come, and the clock brings nothing more', all.n === 14 && all.next === null, JSON.stringify(all));
  check('…no page errors (the second five)', errs.length === 0, errs.join('\n'));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-sights.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = false, last = '';
  const check = (name, ok, extra = '') => { last = name; console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  page.on('pageerror', (e) => errors.push(`${e.message} (after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  if (+process.env.CPU > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  const T0 = Date.now();
  // (the scenario starts just before the first is due: the steps set the clock themselves)
  await page.goto(base + '/?try=new-sight&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 2', 30000);
  await state('(game.save.settings.ouch = false, game.wishes.off = true, game.save.playT = 0, game.save.sightAt = 0, 1)');
  await until('game.mode === "play"', 30000);
  await sightSteps({ page, state, until, check, alone: true });
  check('no page errors', errors.length === 0, errors.join('\n'));
  await laterSightSteps({ browser, base, check }); // (the section "sights2" of the full suite)
  console.log(`sights: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
