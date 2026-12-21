// Smoke steps for the seesaw (December 2026, world/seesaw.js and GAMES.seesaw in dino/together.js): a pair of about the same
// size rides it (and it pays once), one alone rides it with him as the other rider (his taps on the empty end push it), a tap
// on a rider is a big push, the toy cap counts it (and never sends it home while it is ridden), the night, a close-up and the
// whistle take the riders off kindly, a wish for it is paid once, and a rider's feet never sink into the grass as it rocks.
// Part of the full suite (tools/smoke.mjs calls runSeesaw in a page of its own), and it runs alone too:
//   node tools/smoke-seesaw.mjs          (BASE=http://localhost:8244 for another server; RUNS=3 for three pages in a row)
// The park is dev/scenarios.json "seesaw": a grown-up Triceratops and Stegosaurus (a pair) and a grown-up Brachiosaurus
// (nobody its size). The game's own games are off at boot; every wait is on the game's own clock or log, never the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { page, state, until, check }. */
export async function seesawSteps({ state, until, check }) {
  const wait = (js, ms = 60000) => until(js, ms).then(() => true, () => false);
  await state('(game._checkMeter = () => {}, game.save.unlocked.includes("seesaw") || game.save.unlocked.push("seesaw"), 1)');
  await wait('!game.presentFlying', 20000);
  await state('(game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  await state(`(() => {
    const G = game, T = G.together, I = G.items, V = G.actors[0].pos.constructor;
    window.__ss = {
      // a quiet stage: no game, no wish, nothing lying about, everybody awake and standing about, nobody plays by itself
      quiet(keepToys = false) {
        G._visitDue = null; T.end('test'); T.off = true; T.K = 1; if (G.learning) G.learning.nextAt = 1e9;
        G.wishes.off = true; G.squabble?.cancel(); if (!keepToys) I.clear(); G._clearHeld?.();
        for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
        for (const a of G.actors) { if (a.removed) continue; a.data.ouch = null; a.frozen = false; a.mud = null; if (a.asleep) continue; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; a.cool.tap = 0; }
        I.bigT = I.sandT = 1e9; I.sandFriend = false; I.sandBath = false;
        G.freeStarT = 0; G.idle = 0;
        window.__pays = []; window.__st = G.save.stars; window.__g = null; window.__feet = {};
        return 1;
      },
      by(sp) { return G.actors.find((a) => a.data.sp === sp); },
      free(...sp) { return sp.every((s) => T.free(this.by(s))); },
      // the others stand still at the back, out of the way (not free: nobody to ride with)
      only(...sp) { const B = G.world.bounds; let k = 0; for (const a of G.actors) { a.frozen = !sp.includes(a.data.sp); if (a.frozen) { a.stop(); a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } } return 1; },
      ss() { return I.seesaws[0] ?? null; },
      g() { return window.__g; },
      // where on the screen a finger lands on this point (null: off the screen, or a button over it)
      screen(p) { const c = p.clone().project(G.camera), x = (c.x + 1) / 2 * innerWidth, y = (1 - c.y) / 2 * innerHeight; return document.elementFromPoint(x, y) === G.canvas ? [x, y] : null; },
      // a point on the screen where the game gives the touch to the seesaw's empty tub i (the game's own rule: Game._down)
      reachTub(i) { const s = this.ss(), c = s.tubAt(i, new V()), r = s.D.tubs[i].r;
        for (const [dx, dy, dz] of [[0, 0.3, 0], [0, 0.1, r * 0.8], [0, 0.5, 0], [r * 0.5, 0.2, 0], [-r * 0.5, 0.2, 0], [0, 0.2, -r * 0.5]]) {
          const p = this.screen(new V(c.x + dx, c.y - s.D.tubs[i].h * 0.3 + dy, c.z + dz)); if (!p) continue;
          const ray = G._ray(p[0], p[1]), it = I.pick(ray); if (it?.item !== s) continue;
          if (G._pickActor(ray) && G.pickDist < it.t) continue;
          return p;
        }
        return null; },
      reachActor(a) { const c = a.centre(new V()); for (const dy of [0, 0.3, -0.2, 0.6]) { const p = this.screen(c.clone().setY(c.y + dy)); if (p && G._pickActor(G._ray(p[0], p[1])) === a) return p; } return null; },
      tapAt(p, id = 81) {
        const ev = (type) => G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: p[0], clientY: p[1], bubbles: true, isPrimary: true, pointerType: 'touch' }));
        ev('pointerdown'); ev('pointerup'); return true;
      },
      riders() { const s = this.ss(); return s ? s.ride.map((r) => r && r.a.data.sp) : null; },
      offAll(...sp) { return sp.every((x) => { const a = this.by(x); return !a.perch && a.state !== 'game' && !a.script; }); },
      dump() { const g = window.__g, s = this.ss(), f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)];
        return JSON.stringify({ game: g && { kind: g.kind, beat: g.beat, t: +g.t.toFixed(1), done: g.done, log: g.log, players: g.players.map((a) => a.data.sp) }, mode: G.mode,
          ss: s && { gone: s.gone, phase: s.phase, e: +s.e.toFixed(2), riders: this.riders(), user: !!s.user, waitT: s.waitT, pos: f(s.pos), rides: s.rides ?? 0 },
          actors: G.actors.map((a) => [a.data.sp, a.stage, a.state, !!a.script, !!a.perch, a.frozen, a.asleep, f(a.pos)]), pays: window.__pays, feet: window.__feet }); },
    };
    // every pay through the game's reward path, recorded
    const rw = G.reward.bind(G); G.reward = (a, kind, xp, stars, ...r) => { window.__pays.push([a.data.sp, kind, stars]); return rw(a, kind, xp, stars, ...r); };
    // every seesaw game started, kept (it is gone from Together once it ends)
    const st0 = T.start.bind(T); T.start = (...r) => { const g = st0(...r); if (g?.kind === 'seesaw') window.__g = g; return g; };
    // a recorder after every step: how high each tub went, and how deep a seated rider's feet are under the grass
    const feetOf = new Map();
    const footVerts = (a) => { if (feetOf.has(a)) return feetOf.get(a);
      const m = a.model, ids = new Set();
      for (const L of m.legs) if (L.kind !== 'fore') L.footBone.traverse((b) => { const k = m.bones.indexOf(b); if (k >= 0) ids.add(k); });
      const geo = m.mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, out = [];
      for (let i = 0; i < geo.attributes.position.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > bw) { bw = x; best = si.getComponent(i, k); } } if (ids.has(best)) out.push(i); }
      feetOf.set(a, out); return out; };
    const w = new V(); let n = 0;
    window.__tub = [0, 0];
    const u0 = I.update.bind(I);
    window.__calls = null; // (the whistle step: each rider's state and way, every step)
    I.update = (dt) => { u0(dt);
      if (window.__calls) for (const a of G.actors) if (!a.frozen) { const c = window.__calls[a.data.sp] ??= { called: false, way: false, perchedCalled: false, arrived: false };
        if (a.state === 'called') { c.called = true; if (a.target) c.way = true; if (a.perch && !a.perch.off) c.perchedCalled = true; } else if (c.called) c.arrived = true; }
      const s = I.seesaws[0]; if (!s || s.gone) return;
      for (let i = 0; i < 2; i++) window.__tub[i] = Math.max(window.__tub[i], s.tubAt(i, w).y);
      if (++n % 3) return;
      for (const r of s.ride) { if (!r || r.on) continue; const a = r.a, m = a.model; m.group.updateMatrixWorld(true); m.mesh.skeleton?.update?.();
        let lo = 1e9; for (const i of footVerts(a)) { m.mesh.getVertexPosition(i, w); w.applyMatrix4(m.mesh.matrixWorld); lo = Math.min(lo, w.y); }
        const k = a.data.sp; window.__feet[k] = Math.min(window.__feet[k] ?? 1e9, +lo.toFixed(3)); }
    };
    return 1;
  })()`);
  const dump = () => state('__ss.dump()');
  const sim = await state('(() => { const T = game.together; import("./src/dino/together.js").then((m) => (window.__sim = [m.seesawSimilar(__ss.by("triceratops"), __ss.by("stegosaurus")), m.seesawSimilar(__ss.by("brachiosaurus"), __ss.by("triceratops")), m.seesawSimilar(__ss.by("brachiosaurus"), __ss.by("stegosaurus"))])); return 1; })()');
  await wait('window.__sim', 10000);
  const pairs = await state('window.__sim');
  check('the park: the Triceratops and the Stegosaurus are a seesaw pair', sim && pairs[0], JSON.stringify(pairs)); // (the Brachiosaurus rides alone in these steps: the others stand still)

  // 1. he takes the seesaw out of the toy box: the pair rides it (three rides at least), both end free and idle, and it pays
  // once; their feet never sink more than 3 cm into the grass as it rocks
  await state('__ss.quiet()');
  await wait('__ss.free("triceratops", "stegosaurus")', 30000);
  await state('(__ss.only("triceratops", "stegosaurus"), game.useItem("seesaw"), 1)');
  const rode = await wait('(() => { const g = __ss.g(); return g && g.done; })()', 150000);
  await wait('__ss.offAll("triceratops", "stegosaurus")', 20000);
  const pair = await state(`(() => { const g = __ss.g(), A = ['triceratops', 'stegosaurus'].map((s) => __ss.by(s));
    return { rides: g?.log.filter((x) => x === 'ride').length ?? 0, players: g?.players.map((a) => a.data.sp).sort().join(' '), free: A.every((a) => game.together.free(a) || a.state === 'idle'), idle: A.map((a) => a.state),
      perch: A.some((a) => a.perch), pays: window.__pays.filter((p) => p[1] !== 'tap'), stars: game.save.stars - window.__st, feet: window.__feet, riders: __ss.riders() }; })()`);
  check('the seesaw from the toy box: the pair rides it (3+ rides), both end free and idle, and it pays once',
    rode && pair.rides >= 3 && pair.players === 'stegosaurus triceratops' && pair.free && !pair.perch && pair.pays.length === 1 && pair.stars === 1 && !pair.riders.some(Boolean), JSON.stringify(pair) + (rode ? '' : await dump()));
  check('…their feet never sink more than 3 cm into the grass as it rocks', Object.keys(pair.feet).length === 2 && Object.values(pair.feet).every((y) => y > -0.03), JSON.stringify(pair.feet));

  // 2. one alone (nobody its size): his tap on the seesaw brings the Brachiosaurus, it sits at the low end, and his taps on
  // the empty end lift it (the first one he caused pays, the next five nothing); a mashing hand: every tap answered
  await state('(__ss.quiet(true), __ss.only("brachiosaurus"), window.__t0 = game.time, 1)');
  await wait('__ss.free("brachiosaurus") && __ss.ss()?.landed && !__ss.ss().moving', 30000);
  await wait('game.time - window.__t0 > 31', 60000); // (more than 30 s since the last pay: the next ride he causes pays again)
  await state('(window.__pays = [], window.__st = game.save.stars, window.__g = null, 1)');
  const p0 = await state('(() => { const s = __ss.ss(); for (const i of [0, 1]) { const p = __ss.reachTub(i); if (p) return p; } return null; })()');
  if (p0) await state(`__ss.tapAt(${JSON.stringify(p0)})`);
  const sat = !!p0 && await wait('(() => { const g = __ss.g(); return g && !g.done && g.beat === "wait"; })()', 60000);
  const lifts = [], payAfter = [];
  for (let k = 0; sat && k < 6; k++) {
    await wait('(() => { const g = __ss.g(), s = __ss.ss(); return !g || g.done || (!s.moving && s.lowSide() === g.sides.get(g.players[0])); })()', 20000);
    await state('(window.__tub = [-1e9, -1e9], window.__lo = (() => { const s = __ss.ss(), g = __ss.g(), i = g.sides.get(g.players[0]); return s.tubAt(i).y; })(), 1)');
    const p = await state('(() => { const g = __ss.g(); return __ss.reachTub(1 - g.sides.get(g.players[0])); })()');
    if (!p) { lifts.push('no reach'); break; }
    await state(`(window.__tp = game.time, __ss.tapAt(${JSON.stringify(p)}))`);
    await wait('(() => { const g = __ss.g(), s = __ss.ss(); return !g || g.done || (game.time - window.__tp > 0.7 && !s.moving); })()', 20000);
    lifts.push(+(await state('(() => { const g = __ss.g(); return window.__tub[g.sides.get(g.players[0])] - window.__lo; })()')).toFixed(2));
    payAfter.push(await state('window.__pays.filter((p) => p[1] !== "tap").length'));
  }
  const taps0 = await state('game.items.seesawTaps ?? 0');
  const mashP = await state('(() => { const g = __ss.g(); return g && !g.done ? __ss.reachTub(1 - g.sides.get(g.players[0])) : null; })()');
  if (mashP) await state(`(() => { for (let i = 0; i < 10; i++) __ss.tapAt([${mashP[0]} + (i % 3) * 6, ${mashP[1]} + (i % 2) * 5], 70 + i); return 1; })()`);
  const solo = await state(`(() => { const g = __ss.g(); return { log: g?.log.join(','), players: g?.players.map((a) => a.data.sp), pays: window.__pays, stars: game.save.stars - window.__st, taps: (game.items.seesawTaps ?? 0) - ${taps0} }; })()`);
  check('alone: a tap on the seesaw brings the Brachiosaurus to the low end, his taps on the empty end lift it (0.2 m+), the first pays, the next five nothing',
    sat && lifts.length === 6 && lifts.every((h) => h > 0.2) && payAfter[0] === 1 && payAfter.every((n) => n === 1) && solo.stars === 1 && solo.players?.[0] === 'brachiosaurus',
    JSON.stringify({ p0, lifts, payAfter, solo }) + (sat ? '' : await dump()));
  check('…a mashing hand (ten taps at once) on it: every tap answered, nothing breaks', !!mashP && solo.taps === 10, JSON.stringify({ mashP, solo }));

  // 3. a tap on the rider: a big push (up it goes), paid as a tap
  await wait('(() => { const g = __ss.g(), s = __ss.ss(); return !g || g.done || (!s.moving && s.lowSide() === g.sides.get(g.players[0])); })()', 20000);
  const rp = await state('(() => { const g = __ss.g(); return g && !g.done ? __ss.reachActor(g.players[0]) : null; })()');
  if (rp) await state(`(window.__pays = [], window.__n0 = __ss.g().log.filter((x) => x === 'push').length, __ss.by('brachiosaurus').cool.tap = 0, window.__tp = game.time, __ss.tapAt(${JSON.stringify(rp)}))`);
  const pushed = !!rp && await wait('(() => { const g = __ss.g(), s = __ss.ss(); return !!g && g.log.filter((x) => x === "push").length > window.__n0 && s.lowSide() !== g.sides.get(g.players[0]); })()', 10000);
  const tapPay = await state('window.__pays.map((p) => p.join(":"))');
  check('…a tap on the rider is a big push: up it goes, and it is paid as a tap', pushed && tapPay.some((p) => p.startsWith('brachiosaurus:tap')), JSON.stringify(tapPay) + (pushed ? '' : await dump()));
  const ended = await wait('(() => { const g = __ss.g(); return !g || g.done; })()', 120000) && await wait('__ss.offAll("brachiosaurus")', 20000);
  check('…with no more taps the lone rider hops off by itself, free', sat && ended, ended ? '' : await dump());

  // 4. the toy cap: a third big standing toy sends the one untouched longest home (the seesaw, lying idle), and never the
  // seesaw while somebody rides it (then the other one goes)
  await state('(__ss.quiet(true), __ss.only(), 1)');
  const capA = await state(`(() => { const G = game, I = G.items, s = __ss.ss(); s.idle = 999; window.__h0 = I.homed;
    G.useItem('trampoline'); I.tramps[0].idle = 5; G.useItem('drum'); return 1; })()`);
  await wait('game.items.homed > window.__h0 || game.time > 1e9', 20000);
  const cap1 = await state('({ homed: game.items.homed - window.__h0, out: game.items.toysOut().map((t) => t.type).sort().join(" ") })');
  check('the toy cap counts the seesaw: a third big standing toy sends it home when it lay untouched longest', capA && cap1.homed === 1 && !cap1.out.includes('seesaw'), JSON.stringify(cap1));
  await state('(__ss.quiet(), __ss.only("brachiosaurus"), game.items.spawnSeesaw(null, null).wantPlay = null, 1)');
  await wait('__ss.ss()?.landed && __ss.free("brachiosaurus")', 30000);
  await state('(game.together.soloSeesaw(__ss.ss(), __ss.by("brachiosaurus")), 1)');
  const riding = await wait('(() => { const g = __ss.g(); return g && !g.done && g.beat === "wait"; })()', 60000);
  // (straight into the park: a toy from the pocket would end the ride first, as it ends every game, Game.useItem)
  await state(`(() => { const G = game, I = G.items; __ss.ss().idle = 999; window.__h0 = I.homed; I.spawnTrampoline(); I.tramps[0].idle = 5; I.spawnDrum(); return 1; })()`);
  await wait('game.items.homed > window.__h0', 20000);
  const cap2 = await state('({ homed: game.items.homed - window.__h0, out: game.items.toysOut().map((t) => t.type).sort().join(" "), riders: __ss.riders() })');
  check('…and never the seesaw while it is ridden: the other one goes home', riding && cap2.homed === 1 && cap2.out.includes('seesaw') && cap2.riders.includes('brachiosaurus'), JSON.stringify(cap2) + (riding ? '' : await dump()));
  await state('(game.together.end("test"), 1)');
  await wait('__ss.offAll("brachiosaurus")', 20000);

  // 5. a close-up mid-ride, and the whistle mid-ride: both riders hop off (kindly: off forward onto the grass, nobody left in a tub)
  for (const what of ['close-up', 'whistle']) {
    await state('(__ss.quiet(true), __ss.only("triceratops", "stegosaurus"), 1)');
    await wait('__ss.free("triceratops", "stegosaurus") && __ss.ss()?.landed && !__ss.ss().moving', 30000);
    await state('(game.together.childSeesaw(__ss.ss(), null), 1)');
    const mid = await wait('(() => { const g = __ss.g(); return g && !g.done && g.beat === "ride" && __ss.riders().every(Boolean); })()', 60000);
    await state(what === 'close-up' ? '(game.openVisit(__ss.by("triceratops")), window.__tp = game.time, 1)' : '(window.__calls = {}, game.callAll(), window.__tp = game.time, 1)');
    const off = mid && await wait('__ss.riders().every((r) => !r) && ["triceratops", "stegosaurus"].every((s) => { const a = __ss.by(s); return !a.perch || a.perch.off; }) && __ss.g()?.done', 10000);
    const r = await state('({ dt: +(game.time - window.__tp).toFixed(2), riders: __ss.riders(), states: ["triceratops", "stegosaurus"].map((s) => __ss.by(s).state) })');
    check(`a ${what} mid-ride: both riders hop off at once, and the ride ends`, off && r.dt < 2, JSON.stringify(r) + (off ? '' : await dump()));
    if (what === 'whistle') { // (and they come when called: the hop off never undoes the call)
      const came = off && await wait('["triceratops", "stegosaurus"].every((s) => window.__calls[s]?.arrived)', 30000);
      const calls = await state('(() => { const c = window.__calls; window.__calls = null; return c; })()');
      check('…the whistle: both riders come when called (off the seesaw, on their way, and there)', came && ['triceratops', 'stegosaurus'].every((k) => calls[k]?.called && calls[k].way && calls[k].arrived), JSON.stringify(calls));
    }
    if (what === 'close-up') { await state('(game.closeVisit(), 1)'); await wait('game.mode === "play"', 20000); }
  }

  // 6. a wish for the seesaw: the one that wished for it rides it, and one star is paid in all (the wish's)
  await state('(__ss.quiet(), __ss.only("triceratops", "stegosaurus"), 1)');
  await wait('__ss.free("triceratops", "stegosaurus")', 30000);
  await state(`(() => { const a = __ss.by('stegosaurus'); window.__ww = game.wishes.start(a, 'play', 'seesaw'); window.__pays = []; window.__st = game.save.stars; window.__g = null; game.useItem('seesaw'); return !!window.__ww; })()`);
  const wrode = await wait('(() => { const g = __ss.g(); return g && g.done; })()', 150000);
  const wish = await state(`({ given: window.__ww?.given, open: game.wishes.list.includes(window.__ww), players: __ss.g()?.players.map((a) => a.data.sp), pays: window.__pays.filter((p) => p[1] !== 'tap').map((p) => p.join(':')), stars: game.save.stars - window.__st })`);
  check('a wish for the seesaw: the one that wished for it rides it, and one star is paid in all (the wish\'s)',
    wrode && wish.given && !wish.open && wish.players?.includes('stegosaurus') && wish.stars === 1 && wish.pays.length === 1 && wish.pays[0].startsWith('stegosaurus:wish'), JSON.stringify(wish) + (wrode ? '' : await dump()));

  // 7. the night mid-ride: both hop off (and the seesaw is put away with the other toys)
  await state('(__ss.quiet(), __ss.only("triceratops", "stegosaurus"), game.items.spawnSeesaw(null, null).wantPlay = null, 1)');
  await wait('__ss.free("triceratops", "stegosaurus") && __ss.ss()?.landed && !__ss.ss().moving', 30000);
  await state('(game.together.childSeesaw(__ss.ss(), null), 1)');
  const mid = await wait('(() => { const g = __ss.g(); return g && !g.done && g.beat === "ride" && __ss.riders().every(Boolean); })()', 60000);
  await state('(game.setNight(true), window.__tp = game.time, 1)');
  const nightOff = mid && await wait('["triceratops", "stegosaurus"].every((s) => !__ss.by(s).perch) && __ss.g()?.done && !game.items.seesaws.length', 15000);
  check('the night mid-ride: both riders hop off, the ride ends and the seesaw is put away', nightOff, nightOff ? '' : await dump());
  await state('(game.setNight(false), 1)');
}

/** The full suite's call: a page of its own on the seesaw park (tools/smoke.mjs). */
export async function runSeesaw({ browser, base, check, errors }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  // (no games of their own and no shower at boot, as in the suite: the steps start theirs by hand; an init script runs on every load)
  await page.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || G.__ssOff) return; G.__ssOff = true; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  let last = '';
  page.on('pageerror', (e) => errors.push(`${e.message} (seesaw, after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  await page.goto(base + '/?try=seesaw&autostart=1&q=1&seed=1&fixed=1&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play" && game.actors.every((a) => !a.frozen)', 30000);
  await seesawSteps({ page, state, until, check: (name, ok, extra) => { last = name; check(name, ok, extra); } });
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-seesaw.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const req = createRequire(import.meta.url);
  let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node-tools/')('playwright'); }
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed++; }; // (V=1: what each step saw, also when it passed)
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  for (let run = 1; run <= (+process.env.RUNS || 1); run++) {
    const T0 = Date.now();
    await runSeesaw({ browser, base, check, errors });
    check('no page errors', errors.length === 0, errors.join('\n'));
    errors.length = 0;
    console.log(`seesaw run ${run}: ${((Date.now() - T0) / 1000).toFixed(0)} s, ${failed} failed so far`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
