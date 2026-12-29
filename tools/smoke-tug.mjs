// Browser steps for the tug rope (#107) and tug of war (#21 slice 2). Everything else of tug of war runs in node now
// (tools/sim/tug.test.mjs, #184 step 4: he brings the rope, a tap and a slow press join, anything he does lets go kindly,
// they play by themselves, the toy cap, the rope by the fence, a trip, growing up, what a reload finds in the save). Two
// steps stay here: the puppy shake with nobody to tug with (its node twin fails on seeds 5 and 7 with a game bug: the
// one sent to shake the rope can be given a spot inside the personal space of one that stands still, runs in place for
// 12 s and gives up), and a real page reload in the middle of a tug. Part of the full suite (tools/smoke.mjs calls
// runTug in a page of its own), and it runs alone too:
//   node tools/smoke-tug.mjs            (BASE=http://localhost:8244 for another server; RUNS=5 for five pages in a row)
// The park is dev/scenarios.json "play-together": a grown-up T. rex, a Triceratops kid and a Stegosaurus baby. The kid
// and the baby are about the same size (they may tug), the grown-up is not (it never does). The game's own games are
// off at boot; every wait is on the game's own clock or log, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, soft } from './smoke-lib.mjs';

/** ctx: { page, state, until, check }. A page of its own (it reloads the page). */
export async function tugSteps({ page, state, until, check }) {
  const wait = soft((js, ms = 60000) => until(js, ms));
  // (the stage and the helpers in the page)
  const setup = async () => {
    await state('(game._checkMeter = () => {}, game.save.unlocked.includes("tugrope") || game.save.unlocked.push("tugrope"), 1)');
    await wait('!game.presentFlying', 20000);
    await state('(game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
    await state(`(() => {
      const G = game, T = G.together;
      window.__tu = {
        // a quiet stage: no game, no wish, nothing lying about, nothing in his hand, everybody standing about
        quiet() {
          G._visitDue = null; T.end('test'); T.off = true; T.K = 1; if (G.learning) G.learning.nextAt = 1e9;
          G.wishes.off = true; G.squabble?.cancel(); G.items.clear(); G._clearHeld?.();
          for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
          for (const a of G.actors) { if (a.removed) continue; a.data.ouch = null; a.frozen = false; a.mud = null; if (a.asleep) continue; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; a.cool.tap = 0; }
          G.freeStarT = 0; G.idle = 0;
          window.__pays = []; window.__st = G.save.stars; window.__xp = G.actors.map((a) => a.data.xp);
          return 1;
        },
        // the two of about the same size (here the kid and the baby)
        pair() { const L = G.actors.filter((a) => !a.removed).sort((p, q) => p.stage - q.stage || p.radius - q.radius); return [L[0], L[1]]; },
        rope() { return G.items.ropes[0] ?? null; },
        // the rope dropped in and lying still, with nobody coming for it (a game of their own, or one started by hand)
        lay() { const r = G.items.spawnRope(); r.byChild = false; r.wantPlay = false; return 1; },
        // nobody is held by a game or by the rope, and the rope lies on the grass (or is put away)
        clear() {
          const r = this.rope();
          return (!T.game || T.game.done) && G.actors.every((a) => a.removed || (a.state !== 'game' && a.state !== 'rope' && a.state !== 'torope' && !(a.script && a.script.soft) && a.paceK === 1 && !a.lunge))
            && (!r || r.gone || (!r.user && !r.hold[0] && !r.hold[1]));
        },
        // the rope: inside the park, and nothing standing on it
        lies() { const r = this.rope(); if (!r) return 'gone'; const W = G.world, ok = [r.pos, ...r.lie].every((p) => W.clamp(p.clone().setY(0), 0.3).distanceTo(p.clone().setY(0)) < 0.05); return r.phase === 'lie' && ok && !r._under(); },
        dump() { const g = T.game ?? window.__g, r = this.rope(), f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)];
          return JSON.stringify({ game: g && { kind: g.kind, beat: g.beat, t: +g.t.toFixed(1), done: g.done, log: g.log }, why: T.canStart(), mode: G.mode, rope: r && { phase: r.phase, user: !!r.user, hold: r.hold.map((h) => h?.data.sp ?? null), pos: f(r.pos) },
            actors: G.actors.map((a) => [a.data.sp, a.stage, a.state, !!a.script, a.paceK, +(a.lunge ?? 0).toFixed(2), a.emote ? a.emoteName : null, f(a.pos)]), pays: window.__pays }); },
      };
      // every pay through the game's reward path, recorded
      const rw = G.reward.bind(G); G.reward = (a, kind, xp, stars, ...r) => { window.__pays.push([a.data.sp, kind, stars]); return rw(a, kind, xp, stars, ...r); };
      return 1;
    })()`);
  };
  await setup();
  const dump = () => state('__tu.dump()');
  await state('(game.learning && (game.learning.nextAt = 1e9), 1)');
  await wait('!game.learning?.show', 30000);
  // (the scenario may start with everybody called to the front: wait until the two can play)
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);

  // 2b. nobody to tug with: he brings the rope, and the nearest free one comes and shakes it like a puppy (paid once), then lets go
  // (kept in the browser until the game bug above is fixed: then tools/sim/tug.test.mjs's twin can be proven on 10 seeds)
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); b.frozen = true; window.__pb = b; window.__s0 = game.items.ropeShakes ?? 0; game.useItem('tugrope'); window.__t0 = game.time; return 1; })()`);
  const shook = await wait('((game.items.ropeShakes ?? 0) > window.__s0 && __tu.rope()?.phase === "lie" && !__tu.rope().solo) || game.time - window.__t0 > 30', 240000)
    && await state('({ shakes: (game.items.ropeShakes ?? 0) - window.__s0, game: !!game.together.game, pays: window.__pays.filter((p) => p[1] === "play").length, clear: __tu.clear(), lies: __tu.lies() })');
  await state('(window.__pb.frozen = false, 1)');
  check('…with nobody to tug with, one comes and shakes the rope like a puppy (paid once), then lets go', !!shook && shook.shakes === 1 && !shook.game && shook.pays === 1 && shook.clear && shook.lies === true, JSON.stringify(shook) + (shook ? '' : await dump()));

  // 9. a real reload in the middle of a tug: nothing of it is left (no game, no rope: nothing is saved), everybody is free.
  // (What the save holds and the park it opens are checked in node, tools/sim/tug.test.mjs; this is the page itself.)
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('__tu.lay()');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return 1; })()`);
  // (the reload must come while they really pull: this wait ran out silently every night on CI, and the step then
  // reloaded a park with no tug in it and passed: #184)
  await wait('!window.__g || window.__g.done || window.__g.beat === "pull" || game.time - window.__t0 > 20', 120000);
  const mid = await state('({ started: !!window.__g, pulling: window.__g?.beat === "pull" && !window.__g.done && game.together.game === window.__g, beat: window.__g?.beat ?? null, log: window.__g?.log?.slice(-4) ?? null })');
  await state('(game.persist(), 1)');
  await page.reload({ waitUntil: 'load' });
  await wait('window.game && game.started && game.actors.length > 1', 30000);
  const re = await state('({ game: game.together.game, inGame: game.actors.filter((a) => ["game", "rope", "torope"].includes(a.state) || a.script).length, rope: game.items.ropes.length })');
  check('a real reload in the middle of a tug (they really pull when it comes): the page comes back with no game, no rope, everybody free', mid.pulling && re.game === null && re.inGame === 0 && re.rope === 0, JSON.stringify({ mid, re }));
}

/** The full suite's call: a page of its own on the play-together park (tools/smoke.mjs). */
export async function runTug({ browser, base, check, errors }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  let last = '';
  page.on('pageerror', (e) => errors.push(`${e.message} (tug, after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play" && game.actors.every((a) => !a.frozen)', 30000);
  await tugSteps({ page, state, until, check: (name, ok, extra) => { last = name; check(name, ok, extra); } });
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-tug.mjs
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
    await runTug({ browser, base, check, errors });
    check('no page errors', errors.length === 0, errors.join('\n'));
    errors.length = 0;
    console.log(`tug run ${run}: ${((Date.now() - T0) / 1000).toFixed(0)} s, ${failed} failed so far`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
