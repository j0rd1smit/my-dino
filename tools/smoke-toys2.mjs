// Smoke steps for the last two toys (December 2026): what is left of them for the browser. The big ball's game of pass, the
// sandpit (taps, finds, digs, the Ankylosaurus's sand bath, a decoration on it, the night) and the toy wishes moved to node
// (#184, notes/testing.md): tools/sim/toys2-ball.test.mjs and tools/sim/toys2-sand.test.mjs, 10 seeds, each check proven
// against a broken game; so did the ball's colours on the ball itself. Left here: the ball's picture in the pocket (its
// pixels: an icon drawn by WebGL), and the toy cap (a fourth toy sends the one left untouched longest home), kept while a
// stick lying in the park counts as in use for good (its landing speed is never cleared: Items._inUse; reported with #184's
// port). Part of the full suite (tools/smoke.mjs calls runToys2 in a page of its own), and it runs alone too:
//   node tools/smoke-toys2.mjs          (BASE=http://localhost:8244 for another server; RUNS=5 for five pages in a row)
// The park is dev/scenarios.json "play-together": a grown-up T. rex, a Triceratops kid and a Stegosaurus baby. The game's
// own games are off at boot; every wait is on the game's own clock or log, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, soft } from './smoke-lib.mjs';

/** ctx: { page, state, until, check }. */
export async function toys2Steps({ state, until, check }) {
  const wait = soft((js, ms = 60000) => until(js, ms));
  await state('(game._checkMeter = () => {}, ["bigball", "sandpit"].forEach((u) => game.save.unlocked.includes(u) || game.save.unlocked.push(u)), 1)');
  await wait('!game.presentFlying', 20000);
  await state('(game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  await state(`(() => {
    const G = game, T = G.together, I = G.items;
    window.__t2 = {
      // a quiet stage: no game, no wish, nothing lying about, everybody standing about, nobody plays with a toy by itself
      quiet() {
        G._visitDue = null; T.end('test'); T.off = true; T.K = 1; if (G.learning) G.learning.nextAt = 1e9;
        G.wishes.off = true; G.squabble?.cancel(); I.clear(); G._clearHeld?.();
        for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
        for (const a of G.actors) { if (a.removed) continue; a.data.ouch = null; a.frozen = false; a.mud = null; if (a.asleep) continue; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; a.cool.tap = 0; }
        I.bigT = I.sandT = 1e9; I.sandFriend = false; I.sandBath = false;
        G.freeStarT = 0; G.idle = 0;
        return 1;
      },
      ball() { return I.bigballs[0] ?? null; },
      pit() { return I.sandpits[0] ?? null; },
      // a spot on the lawn as far as can be from everybody (and inside the park)
      open() { const V = G.actors[0].pos.constructor, B = G.world.bounds; let best = null, bd = -1;
        for (let i = 0; i < 60; i++) { const p = G.world.clamp(new V((Math.random() - 0.5) * B.rx * 1.2, 0, (Math.random() - 0.4) * B.rz), 1.2); const d = Math.min(...G.actors.map((a) => a.distTo(p) - a.radius - (a.pos.z > p.z && Math.abs(a.pos.x - p.x) < 2 ? 3 : 0))); if (d > bd) { bd = d; best = p; } } // (and nobody between it and him)
        return best; },
    };
    return 1;
  })()`);

  // 1. the toy cap holds with the new toys: three at most; a fourth sends the oldest unused one home (kept in the browser
  // while a lying stick counts as in use for good: see the head of this file; its node twin, tools/sim/toys2-sand.test.mjs,
  // compares the big ball and the sandpit)
  await state('__t2.quiet()');
  await state('(game.actors.forEach((a) => (a.frozen = true)), 1)'); // (nobody plays with them meanwhile)
  await state(`(() => { const I = game.items; window.__h0 = I.homed; const b = I.spawnBigBall(__t2.open()); b.wantPlay = null; const s = I.spawnSand(__t2.open()); s.wantDig = false; I.spawnStick(); return 1; })()`);
  await wait('game.items.sticks[0] && !game.items.sticks[0].flying && __t2.pit().phase === "lie" && __t2.ball().landed', 30000);
  await state(`(() => { const I = game.items, h0 = I.goHome.bind(I); window.__home = []; // (which one went home, and was it the one left untouched longest?)
    I.goHome = (t) => { const rest = I.toysOut().filter((x) => x !== I.newest && x !== t && !I._inUse(x)); window.__home.push({ type: t.type, idle: +t.idle.toFixed(1), oldest: rest.every((x) => x.idle <= t.idle), others: rest.map((x) => x.type + ':' + x.idle.toFixed(1)) }); return h0(t); };
    window.__goHome0 = h0; I.spawnDrum(); window.__t0 = game.time; return 1; })()`);
  await wait('game.items.homed > window.__h0 || game.time - window.__t0 > 8', 60000);
  const cap = await state(`(() => { const I = game.items; I.goHome = window.__goHome0; return { out: I.toysOut().map((t) => t.type).sort().join(' '), homed: I.homed - window.__h0, home: window.__home }; })()`);
  await state('(game.actors.forEach((a) => (a.frozen = false)), 1)');
  check('the toy cap holds with the big ball and the sandpit: a fourth toy sends the one left untouched longest home', cap.homed === 1 && cap.out.split(' ').length === 3 && cap.out.includes('drum') && cap.home.length === 1 && cap.home[0].type !== 'drum' && cap.home[0].oldest && !cap.out.includes(cap.home[0].type), JSON.stringify(cap));
  await state('__t2.quiet()');

  // 2. a ball and its picture in the pocket match (#147): the picture shows every colour of the ball (before, the small
  // ball's picture was mostly white and yellow). The colours of the ball itself, whichever way it rolls, are node's
  // (tools/sim/toys2-ball.test.mjs); the picture is pixels.
  const match = await state(`import('./src/world/items.js').then(({ makeItemMesh }) => {
    const hue = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx < 60) return null; if ((mx - mn) / mx < 0.25) return 'white';
      const h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; return h < 0.6 || h > 5.4 ? 'red' : h < 1.3 ? 'yellow' : h > 3 && h < 4.6 ? 'blue' : 'other'; };
    const out = {};
    for (const type of ['ball', 'bigball']) {
      const C = makeItemMesh(type).geometry.attributes.color, cols = new Set();
      for (let i = 0; i < C.count; i++) cols.add(hue(C.getX(i) * 255, C.getY(i) * 255, C.getZ(i) * 255));
      // the picture in the pocket: its pixels by colour
      const cv = game.icons.item(type), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, px = {}; let all = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const c = hue(d[i], d[i + 1], d[i + 2]); if (!c) continue; px[c] = (px[c] ?? 0) + 1; all++; }
      const pic = Math.min(...[...cols].map((c) => (px[c] ?? 0) / all));
      out[type] = { cols: [...cols].sort().join(' '), pic: +pic.toFixed(3) };
    }
    return out; })`);
  check('a ball and its picture in the pocket match (#147): the picture shows every colour of the ball (small ball: red, blue, yellow; big ball: and white)',
    Object.values(match).every((m) => m.cols.split(' ').length >= 3 && m.pic > 0.05), JSON.stringify(match));
}

/** The full suite's call: a page of its own on the play-together park (tools/smoke.mjs). */
export async function runToys2({ browser, base, check, errors }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  let last = '';
  page.on('pageerror', (e) => errors.push(`${e.message} (toys2, after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play" && game.actors.every((a) => !a.frozen)', 30000);
  await toys2Steps({ page, state, until, check: (name, ok, extra) => { last = name; check(name, ok, extra); } });
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-toys2.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const req = createRequire(import.meta.url);
  let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node-tools/')('playwright'); }
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed++; };
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  for (let run = 1; run <= (+process.env.RUNS || 1); run++) {
    const T0 = Date.now();
    await runToys2({ browser, base, check, errors });
    check('no page errors', errors.length === 0, errors.join('\n'));
    errors.length = 0;
    console.log(`toys2 run ${run}: ${((Date.now() - T0) / 1000).toFixed(0)} s, ${failed} failed so far`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
