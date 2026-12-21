// Smoke steps for #128: a gift box, a nest or a big present never stands in the park at night. The owner put the
// dinosaurs to bed as a box arrived; it stood there all night and a tap did nothing (it only puffed a z z z). Now the
// night puts it out of sight (it stays in the save), nothing new lands until the morning, and in the morning it drops
// in from the sky again and opens as always; a reload during the night loses nothing. Part of the full suite
// (tools/smoke.mjs calls nightBoxSteps), in a page of its own (dev/scenarios.json "gift-waiting"); it runs alone too:
//   node tools/smoke-nightbox.mjs            (BASE=http://localhost:8244 for another server)
// Every wait is on the game's own state or clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function nightBoxSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  // (as in the full suite: no games of their own, no shower of its own)
  await tp.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || G.__nbOff) return; G.__nbOff = true; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = (js, ms = 60000) => gameWait(tp, js, ms, 100).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__nbT = game.time, 1)'); await wait(`game.time > window.__nbT + ${sec}`, 90000); };
  const moon = async () => { const [x, y] = await state('(() => { const r = game.hud.cats.sleep.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()'); await tp.mouse.click(x, y); };
  // (no nest and no favourite thing of their own accord: only the boxes the steps send; nothing asks for anything)
  const calm = '(game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), 1)';
  const look = `JSON.stringify({ night: game.night, mode: game.mode, present: game.present ? [game.present.kind, game.present.prop.landed, !!game.present.id] : null,
    inScene: (() => { let n = 0; game.scene.traverse((o) => { if (o.userData?.__nb) n++; }); return n; })(), obstacle: game.obstacles.some((o) => o.present),
    pending: game.here.pending, flying: !!game.presentFlying, rewards: !!game.rewards.active, stars: game.save.stars, need: game.starsNeeded })`;
  const tag = '(game.present && (game.present.prop.group.userData.__nb = 1), 1)'; // (marks the box's own group: is it still in the scene?)
  const stored = 'JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("my-dino-save") && k.endsWith("@try")))).areas.valley.pending';

  await tp.goto(base + '/?try=gift-waiting&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 2');
  await state(calm);

  // 1. a gift box standing in the park when he presses the moon: it goes out of sight (a puff), not out of the save
  const landed = await wait('game.present && game.present.prop.landed');
  await state(tag);
  const unlocked = await state('game.save.unlocked.length');
  const spot = await state('(() => { const p = game.present.pos.clone().setY(0.5).project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()');
  await moon();
  await wait('game.night');
  const gone = JSON.parse(await state(look));
  await state('game.persist()');
  const kept = await state(stored);
  await tp.mouse.click(...spot); // (where the box stood: nothing there to tap, and nothing breaks)
  await gameSeconds(1);
  const tapped = JSON.parse(await state(look));
  check('a box at bedtime (#128): the moon puts a standing gift box out of sight; it stays in the save (nothing lost)',
    landed && gone.night && !gone.present && gone.inScene === 0 && !gone.obstacle && gone.pending?.kind === 'gift' && kept?.kind === 'gift' && tapped.night && !tapped.rewards && !tapped.present, JSON.stringify({ landed, gone, kept, tapped }));

  // 2. at night nothing lands: not the box that waits, not a full meter
  await state('(game.save.stars = game.starsNeeded + 1, game._checkMeter(), 1)');
  await gameSeconds(6);
  const night = JSON.parse(await state(look));
  check('…all night nothing lands: not the waiting box, not a full meter', night.night && !night.present && !night.flying && night.pending?.kind === 'gift' && night.stars === night.need + 1, JSON.stringify(night));

  // 3. a reload during the night: still night, still no box, still in the save
  await state('game.persist()');
  await tp.reload({ waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 2');
  await state(calm);
  await gameSeconds(5);
  const reload = JSON.parse(await state(look));
  check('…a reload during the night: still night, no box in the park, and it still waits in the save', reload.night && !reload.present && reload.pending?.kind === 'gift' && !reload.flying, JSON.stringify(reload));
  await state('(game.save.stars = 0, game._updateMeter(), 1)'); // (the meter filled at night: not in the steps below)

  // 4. the morning: it drops in again and opens as always
  await moon();
  const back = await wait('!game.night && game.present && game.present.prop.landed && game.present.kind === "gift"', 90000);
  await state('game.openPresent()');
  const opened = await wait('game.rewards.active', 10000);
  await wait('!game.rewards.active && game.mode === "play"', 120000);
  const after = JSON.parse(await state(`JSON.stringify({ unlocked: game.save.unlocked.length - ${unlocked}, pending: game.here.pending })`));
  check('…in the morning the box drops in again, and a tap opens it (what was inside is his)', back && opened && after.unlocked === 1, JSON.stringify({ back, opened, after, now: JSON.parse(await state(look)) }));
  await wait('!game.present && !game.presentFlying', 20000);

  // 5. a box landing at the moment the moon is pressed: a nest still dropping in from the sky goes too; a gift box still
  //    flying out of the meter makes the moon only yawn (as during a growing-up show), and goes when it has landed
  const drop = await state(`(() => { game.here.pending = { kind: 'egg', sp: ['stegosaurus', 'ankylosaurus'] }; game._landPresent(game.here.pending, false); ${tag};
    const falling = !!game.present && !game.present.prop.landed; game.setNight(true);
    return { falling, night: game.night, present: !!game.present }; })()`);
  await gameSeconds(4);
  const nest = JSON.parse(await state(look));
  check('…a nest that is still dropping in when the moon is pressed goes out of sight too, and waits in the save', drop.falling && drop.night && !drop.present && !nest.present && nest.inScene === 0 && nest.pending?.kind === 'egg', JSON.stringify({ drop, nest }));
  await state('(game.setNight(false), 1)');
  const nestBack = await wait('!game.night && game.present && game.present.kind === "egg" && game.present.prop.landed', 90000);
  check('…and in the morning the nest lands again', nestBack, await state(look));
  await state('(game.scene.remove(game.present.prop.group), game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');

  const fly = await state(`(() => { game.save.stars = game.starsNeeded; game._checkMeter(); const flying = !!game.presentFlying; game.setNight(true); return { flying, night: game.night }; })()`);
  await wait('!game.presentFlying && game.present', 20000);
  await state(tag);
  await state('(game.setNight(true), 1)');
  const late = JSON.parse(await state(look));
  check('…a gift box flying out of the meter: the moon only yawns, and once it has landed the moon puts it away', fly.flying && !fly.night && late.night && !late.present && late.inScene === 0 && late.pending?.kind === 'gift', JSON.stringify({ fly, late }));

  // 6. a big present (a favourite thing) the same way
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.present && game.present.prop.landed', 90000);
  const big = await state(`import('./src/dino/favourites.js').then((F) => { game._checkMeter = () => {};
    game.scene.remove(game.present.prop.group); game.present = null; game.obstacles = game.obstacles.filter((o) => !o.present);
    const id = F.favouriteOf(game.actors[0].data.sp); game.here.pending = { kind: 'gift', sp: [], id }; game._landPresent(game.here.pending, false); ${tag}; return { id, big: !!game.present?.prop.big }; })`);
  await wait('game.present && game.present.prop.landed', 20000);
  await state('(game.setNight(true), 1)');
  const bigNight = JSON.parse(await state(look));
  await state('(delete game._checkMeter, game.setNight(false), 1)');
  const bigBack = await wait(`!game.night && game.present && game.present.prop.landed && game.present.id === ${JSON.stringify(big.id)} && game.present.prop.big`, 90000);
  check('…a big present (a favourite thing) sleeps out of sight too and is back, big, in the morning; no page errors',
    big.big && bigNight.night && !bigNight.present && bigNight.inScene === 0 && bigNight.pending?.id === big.id && bigBack && !errs.length, JSON.stringify({ big, bigNight, bigBack, errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-nightbox.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await nightBoxSteps({ browser, base, check });
  console.log(`night box: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
