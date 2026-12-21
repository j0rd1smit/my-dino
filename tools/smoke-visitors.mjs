// Smoke steps for the visitors (#110): a Pteranodon that lands on the perch, a plesiosaur that comes up in the pond.
// Neither comes without its perch or pond; the Pteranodon lands on the ledge, sits and flies off again; a tap on either
// is safe and pays nothing (a flap; a peekaboo to the other side of the pond); night, a close-up, an area switch and a
// reload send them away (nothing about them is saved, only `learn`: he has tapped one, so its hand does not come again). Part of the full suite
// (tools/smoke.mjs calls runVisitors), in a park of its own (dev/scenarios.json "play-together"); it runs alone too:
//   node tools/smoke-visitors.mjs            (BASE=http://localhost:8244 for another server)
// Every wait is on the game's own clock (game.time) or its state, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** Opens its own page in `browser`, runs the steps, closes it. check(name, ok, extra) as in smoke.mjs. */
export async function runVisitors({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`${e.message} (${(e.stack ?? '').split('\n').slice(1, 3).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  // (no shower and no games of their own: a game would pull the dinosaurs about)
  await page.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || !G.weather) return; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 30000) => gameWait(page, js, ms, 100).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__vT = game.time, 1)'); await until(`game.time > window.__vT + ${sec}`, 60000); };
  const ready = async () => {
    await until('window.game && game.started && game.actors.length === 3 && game.mode === "play"', 60000);
    // a stage of its own: nothing new lands, nobody asks for anything, no ouch, no button by the clock
    await state('(game.save.settings.ouch = false, game.wishes.off = true, game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), game._checkMeter = () => {}, game.save.playT = -1e9, 1)');
  };
  const calm = () => state('(() => { for (const a of game.actors) { if (a.fav) game.favourites._end?.(a.fav); a.stop(); a.setState("idle"); a.idleFor = 60; } return 1; })()');
  const sitting = 'game.visitors.here.ptero === "sit"';
  const T0 = Date.now();
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await ready();
  const st = () => state('({ stars: game.save.stars, xp: game.save.dinos.reduce((s, d) => s + d.xp, 0), rewards: game.save.rewards })');
  // where on the screen to touch a point (js: a world point), with nothing in front of it: a dinosaur in the way walks
  // off to a front corner (its hit spheres follow on the next frame), toys go home
  const aimAt = async (pointJs) => {
    let r = null;
    for (let k = 0; k < 4; k++) {
      r = await state(`(() => { game.items.clear(); const V = game.visitors, s = (${pointJs}).project(game.camera), x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight, ray = game._ray(x, y), a = game._pickActor(ray);
        if (a) { const b = game.world.bounds; a.stop(); a.pos.set(${k % 2 ? -1 : 1} * 0.8 * b.rx, 0, 0.6 * b.rz); a._place(); a.setState('idle'); a.idleFor = 60; }
        return { x, y, pick: V.pick(ray), actor: a?.data.sp ?? null, item: game.items.pick(ray)?.kind ?? null, canvas: document.elementFromPoint(x, y) === game.canvas, taps: V.taps }; })()`);
      if (!r.actor) return r;
      await gameSeconds(0.5);
    }
    return r;
  };

  // never without its perch or its pond
  await state('(game.visitors.callNow("ptero"), game.visitors.callNow("plesio"), 1)');
  await gameSeconds(3);
  const none = await state('({ here: game.visitors.here, visits: game.visitors.visits, shown: game.visitors.ptero.visible || game.visitors.plesio.visible })');
  check('visitors (#110): no Pteranodon without a perch and no plesiosaur without a pond', none.here.ptero === 'away' && none.here.plesio === 'away' && !none.visits.ptero && !none.visits.plesio && !none.shown, JSON.stringify(none));

  // the perch: put in the park like any decoration, just inside the fence at the back, where its visitor will be seen
  const perch = await state(`(() => { game.save.unlocked.push('perch'); game.hud.refreshTray?.(); const it = game.decor.add('perch'); game._decorChanged();
    const p = it.pos.clone().setY(2.4).project(game.camera), icon = game.icons.decor('perch');
    return { owned: game.decorOwned.includes('perch'), saved: game.here.decor.some((d) => d.id === 'perch'), solid: it.solid, uv: [+it.u.toFixed(2), +it.v.toFixed(2)], top: [+p.x.toFixed(2), +p.y.toFixed(2)], icon: !!icon?.width }; })()`);
  check('…the perch can be placed: in the places pocket, in the park (dinosaurs walk round it), saved, its head room on screen',
    perch.owned && perch.saved && perch.solid > 0 && perch.uv[1] < 0 && Math.abs(perch.top[0]) < 0.95 && perch.top[1] < 0.95 && perch.icon, JSON.stringify(perch));

  // the Pteranodon flies in, lands on the ledge, folds its wings; the dinosaurs look up; the hand shows it the first time
  await calm();
  await state('(() => { const V = game.visitors, f = V._everybodyLooks.bind(V); window.__looks = 0; V._everybodyLooks = (t, s) => { f(t, s); window.__looks += game.actors.filter((a) => a.lookTarget === t).length; }; V.callNow("ptero"); return 1; })()');
  const flew = await until('game.visitors.here.ptero === "in"', 20000);
  const landed = flew && await until(sitting, 30000);
  if (landed) await until('game.coach.log.some((e) => e.skill === "ptero")', 8000); // (the hand comes once the coach may show one: ui/coach.js)
  if (landed) await until('game.visitors.ptero.userData.fold.visible', 8000); // (sitting, it now and then stretches its wings open for a moment: folded is the rest of the time)
  const sat = await state(`(() => { const V = game.visitors, it = game.decor.list.find((o) => o.id === 'perch'), top = it.pos.clone().setY(it.obj.position.y + 1.3 * it.obj.scale.y);
    return { st: V.here.ptero, off: +V.ptero.position.distanceTo(top).toFixed(3), folded: V.ptero.userData.fold.visible, looks: window.__looks, tip: game.coach.log.filter((e) => e.skill === 'ptero').length, visits: V.visits.ptero }; })()`);
  check('…a Pteranodon flies in and lands on the perch (wings folded), the dinosaurs look up at it, the hand shows it the first time',
    landed && sat.off < 0.05 && sat.folded && sat.looks >= 1 && sat.tip === 1 && sat.visits === 1, JSON.stringify({ flew, landed, ...sat }));

  // a tap on it: it flaps and calls, stays, and nothing is paid
  await calm();
  await state('(() => { const V = game.visitors, f = V._flap.bind(V); window.__flaps = 0; V._flap = (t) => { if (V.pt.st === "sit") window.__flaps++; f(t); }; return 1; })()');
  const at = await aimAt('game.visitors.ptero.position.clone().setY(game.visitors.ptero.position.y + 0.6)');
  const before = await st();
  if (at.pick === 'ptero' && at.canvas && !at.actor && !at.item) await page.mouse.click(at.x, at.y);
  const flap = await state('({ flaps: window.__flaps, taps: game.visitors.taps, st: game.visitors.here.ptero })');
  await gameSeconds(2.5);
  const after = await st();
  check('…a tap on it: it flaps its wings and calls, stays on the perch, and nothing is paid',
    at.pick === 'ptero' && !at.actor && !at.item && at.canvas && flap.taps === at.taps + 1 && flap.flaps === 1 && await state(sitting) && JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ at, flap, before, after }));
  const perchTap = await state('(() => { const V = game.visitors; V.pt.act = null; game.decor.poke(game.decor.list.find((o) => o.id === "perch")); return V.pt.act; })()');
  check('…a tap on the perch makes it flap too', perchTap === 'flap', String(perchTap));

  // after a while it crouches, vaults off and flies away; the next visit is minutes away
  await state('(game.visitors.pt.act = null, game.visitors.pt.stay = 0, 1)');
  const left = await until('game.visitors.here.ptero === "off"', 10000) && await until('game.visitors.here.ptero === "away"', 30000);
  const next = await state('import("./src/world/visitors.js").then((m) => ({ wait: game.visitors.pt.wait, again: m.PTERO.again, shown: game.visitors.ptero.visible }))');
  check('…after a while it flies off, and the next visit is minutes away', left && !next.shown && next.wait >= next.again[0] - 10 && next.wait <= next.again[1], JSON.stringify(next)); // (the wait counts down from the moment it left: a slow page reads it seconds later)

  // night: it flies off, and none comes while it is dark
  await calm();
  await state('game.visitors.callNow("ptero")');
  await until(sitting, 30000);
  await state('(game.setNight(true), 1)');
  const nightOff = await until('game.night && game.visitors.here.ptero === "away"', 30000);
  await state('(game.visitors.callNow("ptero"), window.__v0 = game.visitors.visits.ptero, 1)');
  await gameSeconds(3);
  const dark = await state('({ here: game.visitors.here.ptero, more: game.visitors.visits.ptero - window.__v0 })');
  await state('(game.setNight(false), 1)');
  await until('!game.night && game.mode === "play" && game.world.night < 0.2', 30000);
  check('…at night it flies off, and none comes while it is dark', nightOff && dark.here === 'away' && dark.more === 0, JSON.stringify({ nightOff, dark }));

  // a close-up: it flies off (the park is not where he is looking)
  await calm();
  await state('game.visitors.callNow("ptero")');
  await until(sitting, 30000);
  await state('(game.openVisit(game.actors.find((a) => !a.asleep)), 1)');
  const visitOff = await until('game.mode === "visit"', 10000) && await until('game.visitors.here.ptero === "away"', 30000);
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"', 10000);
  check('…a close-up sends it off', visitOff, JSON.stringify(await state('({ mode: game.mode, here: game.visitors.here })')));

  // the plesiosaur: not while a dinosaur stands at the pond; then it comes up, looks, and a tap is a peekaboo
  await calm();
  const pond = await state(`(() => { game.save.unlocked.push('pond'); const b = game.world.bounds, it = game.decor.add('pond', new (game.camera.position.constructor)(-0.3 * b.rx, 0, -0.45 * b.rz)); game._decorChanged();
    const a = game.actors[0]; a.stop(); a.pos.set(it.pos.x + 0.2, 0, it.pos.z); a._place(); a.setState('idle'); a.idleFor = 60; game.visitors.callNow('plesio'); return [+it.pos.x.toFixed(2), +it.pos.z.toFixed(2)]; })()`);
  await gameSeconds(3);
  const blocked = await state('({ here: game.visitors.here.plesio, visits: game.visitors.visits.plesio })');
  await state(`(() => { const b = game.world.bounds; game.actors.forEach((a, i) => { a.stop(); a.pos.set((0.25 + 0.25 * i) * b.rx, 0, 0.1 * b.rz); a._place(); a.setState('idle'); a.idleFor = 60; }); window.__looks = 0; return 1; })()`); // (to the side: nobody between the child and the pond)
  const rose = await until('game.visitors.here.plesio === "up"', 30000);
  if (rose) await until('game.coach.log.some((e) => e.skill === "plesio")', 8000);
  const up = await state(`(() => { const V = game.visitors, it = game.decor.list.find((o) => o.id === 'pond');
    return { head: +(V.plHead.y - 0.088).toFixed(2), ahead: +Math.hypot(V.plHead.x - V.plesio.position.x, V.plHead.z - V.plesio.position.z).toFixed(2), headInPond: +Math.hypot(V.plHead.x - it.pos.x, V.plHead.z - it.pos.z).toFixed(2), inPond: +Math.hypot(V.plesio.position.x - it.pos.x, V.plesio.position.z - it.pos.z).toFixed(2), shadow: V.shadow.visible, looks: window.__looks, tip: game.coach.log.filter((e) => e.skill === 'plesio').length, yaw: V.pl.yaw }; })()`);
  // (its neck is low and reaches forward like a periscope, the head just over the water and still over the pond: an upright swan neck was wrong)
  check('…no plesiosaur while a dinosaur stands at the pond; then it comes up in it, its head above the water reaching forward on a low neck, its body a shape below, the dinosaurs look',
    blocked.here === 'away' && blocked.visits === 0 && rose && up.head > 0.18 && up.head < up.ahead && up.ahead > 0.6 && up.headInPond < 0.86 && up.inPond < 0.5 && up.shadow && up.looks >= 1 && up.tip === 1, JSON.stringify({ pond, blocked, rose, up }));
  await state('(game.visitors.pl.stay = 1e9, 1)'); // (it stays up while the step aims)
  // (the dinosaurs hold still from the aim to the tap: one walked in front once, took the tap and was paid a star, #125)
  await state('(window.__held = game.actors.filter((a) => !a.frozen), window.__held.forEach((a) => { a.frozen = true; }), 1)');
  const pat = await aimAt('game.visitors.plHead.clone().lerp(game.visitors.plesio.position, 0.55)'); // (the middle of its neck: the head swings as it looks round)
  const b2 = await st();
  if (pat.pick === 'plesio' && pat.canvas && !pat.actor && !pat.item) await page.mouse.click(pat.x, pat.y);
  const taps = await state('game.visitors.taps');
  const dived = await until('game.visitors.pl.st === "dive" || game.visitors.pl.st === "wait"', 5000);
  await state('((window.__held ?? []).forEach((a) => { a.frozen = false; }), window.__held = null, 1)');
  const back = dived && await until('game.visitors.here.plesio === "up"', 30000);
  const turned = await state(`Math.abs(Math.atan2(Math.sin(game.visitors.pl.yaw - ${up.yaw}), Math.cos(game.visitors.pl.yaw - ${up.yaw})))`);
  const a2 = await st();
  check('…a tap on it: a splash, it dives and comes up on the other side of the pond (peekaboo), nothing paid',
    pat.pick === 'plesio' && !pat.actor && !pat.item && pat.canvas && taps === pat.taps + 1 && dived && back && turned > 2 && JSON.stringify(b2) === JSON.stringify(a2), JSON.stringify({ pat, taps, dived, back, turned: +turned.toFixed(2), b2, a2 }));
  await state('(game.visitors.pl.stay = 0, 1)');
  const gone = await until('game.visitors.here.plesio === "away" && !game.visitors.plesio.visible', 30000);
  check('…and after a while it dives for good', gone);

  // an area switch: gone at once (behind the closed window), and back in the park none is left over
  await calm();
  await state('game.visitors.callNow("ptero")');
  await until(sitting, 30000);
  await state('(game._openArea("beach", false), game.goToArea("beach"), 1)');
  const swapped = await until('game.save.area === "beach" && !game.travelling', 30000);
  const away = await state('({ here: game.visitors.here, shown: game.visitors.ptero.visible || game.visitors.plesio.visible })');
  await state('(game.goToArea("valley"), 1)');
  await until('game.save.area === "valley" && !game.travelling && game.mode === "play"', 30000);
  const home = await state('({ here: game.visitors.here, perch: game.decor.has("perch"), pond: game.decor.has("pond") })');
  check('…an area switch: the visitor is simply gone; back home the perch and the pond are still there, and nobody is on them',
    swapped && away.here.ptero === 'away' && away.here.plesio === 'away' && !away.shown && home.here.ptero === 'away' && home.perch && home.pond, JSON.stringify({ swapped, away, home }));

  // a reload: nothing about visitors is saved; the hand does not show the Pteranodon a second time
  await calm();
  await state('game.visitors.callNow("ptero")');
  await until(sitting, 30000);
  await state('(game.persist(), 1)');
  const saved = await state('JSON.stringify(game.save)');
  await page.reload({ waitUntil: 'load' });
  await ready();
  const fresh = await state('({ here: game.visitors.here, shown: game.visitors.ptero.visible, perch: game.decor.has("perch"), tips: [game.save.learn.ptero, game.save.learn.plesio] })');
  await calm();
  await state('game.visitors.callNow("ptero")');
  const again = await until(sitting, 30000);
  const tips = await state('[game.save.learn.ptero, game.save.learn.plesio, game.coach.log.filter((e) => e.skill === "ptero").length]');
  check('…a reload: nothing of the visitors is saved (only that he tapped each, `learn`); it comes again, and the hand does not',
    !/visitor|ptero"|plesio"/.test(saved.replace(/"learn":\{[^}]*\}/, '')) && fresh.here.ptero === 'away' && !fresh.shown && fresh.perch && again && tips.join() === '1,1,0', JSON.stringify({ fresh, again, tips }));

  check('visitors: no page errors', errs.length === 0, errs.join('\n'));
  console.log(`visitors: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-visitors.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  await runVisitors({ browser, base, check });
  await browser.close();
  process.exit(failed ? 1 : 0);
}
