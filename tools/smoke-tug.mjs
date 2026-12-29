// Smoke steps for the tug rope (#107) and tug of war (#21 slice 2): he brings the rope and two of about the same size
// play (paid once, both end happy and free), a tap joins, anything he does (food, the whistle, a close-up, the night,
// another place, a present, growing up, a reload) lets go kindly, they play by themselves while he watches (paid
// nothing), the toy cap still holds, and the rope never lies under a thing or outside the park. Part of the full suite
// (tools/smoke.mjs calls runTug in a page of its own), and it runs alone too:
//   node tools/smoke-tug.mjs            (BASE=http://localhost:8244 for another server; RUNS=5 for five pages in a row)
// The park is dev/scenarios.json "play-together": a grown-up T. rex, a Triceratops kid and a Stegosaurus baby. The kid
// and the baby are about the same size (they may tug), the grown-up is not (it never does). The game's own games are
// off at boot; every wait is on the game's own clock or log, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance, soft } from './smoke-lib.mjs';

/** ctx: { page, state, until, check }. A page of its own (it changes the park: a trip, growing up, a reload). */
export async function tugSteps({ page, state, until, check }) {
  const wait = soft((js, ms = 60000) => until(js, ms));
  const gameSeconds = async (sec) => { await state('(window.__gs0 = game.time, 1)'); await until(`game.time > window.__gs0 + ${sec}`, 120000); };
  // (the stage and the helpers in the page: again after a reload)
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
        // the two of about the same size (here the kid and the baby), and the big one
        pair() { const L = G.actors.filter((a) => !a.removed).sort((p, q) => p.stage - q.stage || p.radius - q.radius); return [L[0], L[1]]; },
        big() { return G.actors.filter((a) => !a.removed).reduce((m, a) => (a.stage > m.stage ? a : m)); },
        rope() { return G.items.ropes[0] ?? null; },
        // the rope dropped in and lying still, with nobody coming for it (a game of their own, or one started by hand)
        lay() { const r = G.items.spawnRope(); r.byChild = false; r.wantPlay = false; return 1; },
        // where a finger reaches this one (the game's own picking says it is this one, and no thing lies in the way)
        at(a) {
          const V = a.pos.constructor, pts = [a.centre(), ...a.model.hitSpheres().map((s) => new V(s.x, s.y, s.z))];
          for (const q of pts) {
            const c = q.project(G.camera), x0 = (c.x + 1) / 2 * innerWidth, y0 = (1 - c.y) / 2 * innerHeight;
            for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, 12]]) { const ray = G._ray(x0 + dx, y0 + dy); if (document.elementFromPoint(x0 + dx, y0 + dy) === G.canvas && !G.items.pick(ray) && G._pickActor(ray) === a) return [x0 + dx, y0 + dy]; }
          }
          return null;
        },
        tapAt(p, id = 81) {
          const ev = (type) => G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: p[0], clientY: p[1], bubbles: true, isPrimary: true, pointerType: 'touch' }));
          ev('pointerdown'); ev('pointerup'); return true;
        },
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
      // a recorder, every step: during a pull, how far each end of the rope is from the mouth that holds it, and how far the
      // middle knot travels along the rope's line; at the end, whether both sat down
      window.__rec = null;
      const look = () => { const g = T.game, R = window.__rec;
        if (R && g && g.kind === 'tug' && !g.done) {
          const r = g.rope;
          if (g.beat === 'pull') { R.pull++; for (let i = 0; i < 2; i++) if (r.hold[i]) R.endErr = Math.max(R.endErr, r.E[i].distanceTo(r.hold[i].mouthPos())); const m = r.midPos, u = g.tl.u, d = (m.x - g.tl.c.x) * u.x + (m.z - g.tl.c.z) * u.z; R.lo = Math.min(R.lo, d); R.hi = Math.max(R.hi, d); R.held = R.held && !!r.hold[0] && !!r.hold[1]; }
          if (g.beat === 'end' && g.n >= 1 && g.n < 3) for (const a of g.players) R.sat[a.data.sp] = Math.max(R.sat[a.data.sp] ?? 0, a.model.cur.sit);
        }
      };
      G.every(look); // (after every step, not every drawn frame: a wait in game time draws few frames)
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

  // 1. he brings the rope: the two of about the same size come, take an end each and pull; one last tug, both let go and
  // tumble, giggle and cheer. It pays once (for the bringing); the big one never plays; afterwards both are free
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state(`(window.__rec = { pull: 0, endErr: 0, lo: 9, hi: -9, held: true, sat: {} }, window.__g = null, game.useItem('tugrope'), window.__t0 = game.time, 1)`);
  const started = await wait('(game.together.game?.kind === "tug" && (window.__g = game.together.game)) || game.time - window.__t0 > 15', 120000) && await state('!!window.__g');
  const played = started && await wait('window.__g.done || game.time - window.__t0 > 45', 240000);
  const one = await state(`(() => { const g = window.__g, L = g?.log ?? [], R = window.__rec, [a, b] = __tu.pair();
    const order = ['grab', 'pull', 'paid', 'last', 'end', 'tumble', 'end:done']; let i = 0; for (const s of L) if (s === order[i]) i++;
    return { started: !!g, done: !!g?.done, inOrder: i === order.length, log: L.join(' '), who: g?.players.map((x) => x.data.sp).sort().join(' '), pair: [a, b].map((x) => x.data.sp).sort().join(' '),
      pays: window.__pays.filter((p) => p[1] === 'play').length, pull: R.pull, endErr: +R.endErr.toFixed(3), travel: +(R.hi - R.lo).toFixed(2), held: R.held, sat: R.sat, clear: __tu.clear(), lies: __tu.lies(),
      fun: g?.players.map((x) => +x.data.needs.fun.toFixed(2)) }; })()`);
  check('tug of war (#21, #107): he brings the rope; the two of about the same size take an end each, pull to and fro, one last tug, and both tumble and cheer',
    played && one.done && one.inOrder && one.who === one.pair && one.held && one.pull > 10 && one.endErr < 0.12 && one.travel > 0.25 && Object.values(one.sat).length === 2 && Object.values(one.sat).every((s) => s > 0.8), JSON.stringify(one));
  check('…it pays once (for the bringing), and afterwards both are free and the rope lies on the grass inside the park', one.pays === 1 && one.clear && one.lies === true, JSON.stringify(one) + (one.clear ? '' : await dump()));

  // 2. only about the same size: with the rope out, the grown-up is never asked to tug (not with the kid, not with the baby)
  const sizes = await state(`import('./src/dino/together.js').then((m) => { const [a, b] = __tu.pair(), B = __tu.big(); __tu.quiet(); __tu.lay(); const sp = b.spec; b.spec = { ...sp, diet: 'meat' }; const mixed = m.similar(a, b); b.spec = sp; return { ab: m.similar(a, b), aB: m.similar(a, B), bB: m.similar(b, B), mixed }; })`);
  await wait('__tu.rope()?.phase === "lie" && __tu.pair().every((a) => game.together.free(a))', 30000);
  const offered = await state(`(() => { const B = __tu.big(); const o = game.together.options().filter((x) => x.kind === 'tug'); return { n: o.length, big: o.some((x) => x.players.includes(B)), pair: game.together.tugPair()?.map((x) => x.data.sp) }; })()`);
  check('…only two of about the same size tug: the grown-up never does; and never a hunter with a plant-eater (UX review: no T. rex v Triceratops)', sizes.ab && !sizes.aB && !sizes.bB && sizes.mixed === false && offered.n === 1 && !offered.big, JSON.stringify({ sizes, offered }));

  // 2b. nobody to tug with: he brings the rope, and the nearest free one comes and shakes it like a puppy (paid once), then lets go
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); b.frozen = true; window.__pb = b; window.__s0 = game.items.ropeShakes ?? 0; game.useItem('tugrope'); window.__t0 = game.time; return 1; })()`);
  const shook = await wait('((game.items.ropeShakes ?? 0) > window.__s0 && __tu.rope()?.phase === "lie" && !__tu.rope().solo) || game.time - window.__t0 > 30', 240000)
    && await state('({ shakes: (game.items.ropeShakes ?? 0) - window.__s0, game: !!game.together.game, pays: window.__pays.filter((p) => p[1] === "play").length, clear: __tu.clear(), lies: __tu.lies() })');
  await state('(window.__pb.frozen = false, 1)');
  check('…with nobody to tug with, one comes and shakes the rope like a puppy (paid once), then lets go', !!shook && shook.shakes === 1 && !shook.game && shook.pays === 1 && shook.clear && shook.lies === true, JSON.stringify(shook) + (shook ? '' : await dump()));

  // 2c. one of the pair is just busy when the rope lands (UX review): the rope waits a moment for the pair, no puppy shake
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); b.frozen = true; window.__pb = b; window.__s0 = game.items.ropeShakes ?? 0; game.useItem('tugrope'); window.__t0 = game.time; return 1; })()`);
  // (it is let go 1.2 game seconds after the rope lies, on the game's own clock: a poll from here lets several game
  // seconds pass at test speed, and the rope's 3 s wait for the pair ran out first, #124)
  await state(`(() => { const tick = () => { if (__tu.rope()?.phase === 'lie' || game.time - window.__t0 > 10) game.after(1.2, () => { window.__pb.frozen = false; window.__freed = game.time; }); else game.after(0.05, tick); }; window.__freed = null; tick(); return 1; })()`);
  await wait('window.__freed !== null', 60000);
  const waited = await wait('game.together.game?.kind === "tug" || (game.items.ropeShakes ?? 0) > window.__s0 || game.time - window.__t0 > 15', 120000)
    && await state('({ tug: game.together.game?.kind === "tug", byChild: !!game.together.game?.opts?.byChild, shakes: (game.items.ropeShakes ?? 0) - window.__s0 })');
  check('…one of the two busy for a moment when the rope lands: it waits for them, and they tug (no puppy shake)', !!waited && waited.tug && waited.shakes === 0, JSON.stringify(waited) + (waited?.tug ? '' : await dump()));
  await state('game.together.end("test")');

  // 3. a tap joins: a tap on one gives its side a big heave (paid as a tap); a tap on the middle knot joins too; on it goes
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('__tu.lay()');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return !!window.__g; })()`);
  await wait('!window.__g || window.__g.done || (window.__g.beat === "pull" && window.__g.bt > 0.5) || game.time - window.__t0 > 20', 120000);
  // (tapped in the page, frame by frame, the moment a finger reaches it with nothing in the way)
  const join = await state(`new Promise((done) => { const t0 = performance.now(); const look = () => { const g = window.__g;
    if (!g || g.done || performance.now() - t0 > 60000) return done({ ok: false, beat: g?.beat, gone: true });
    const a = g.A, p = g.beat === 'pull' && __tu.at(a); if (!p) return requestAnimationFrame(look);
    const s0 = game.save.stars; __tu.tapAt(p);
    // (how far the knot goes its way: recorded every step of the game, eight to a frame here)
    const tapT = g.t, u0 = g.update; window.__sMin = 9; g.update = function (dt) { u0.call(this, dt); if (g.t - tapT < 1.2) window.__sMin = Math.min(window.__sMin, g.s); };
    done({ ok: true, join: g.log.includes('join'), heave: g.log.includes('heave') && g.heaveBy === a, on: !g.done && game.together.game === g, stars: game.save.stars - s0, cool: (a.cool.tap ?? 0) > 0, side: 'A' }); };
    look(); })`);
  await gameSeconds(1.3);
  const heaved = await state('+(window.__sMin ?? 9).toFixed(2)');
  check('…a tap on one: a big heave its way, paid as a tap, and the game goes on', join.ok && join.join && join.heave && join.on && join.stars <= 1 && join.cool && heaved < -0.6, JSON.stringify({ join, heaved }));
  const knot = await state(`new Promise((done) => { const t0 = performance.now(); const look = () => { const g = window.__g;
    if (!g || g.done || performance.now() - t0 > 60000) return done({ ok: false, gone: true });
    const c = g.rope.midPos.clone().project(game.camera), p = [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight];
    const ray = game._ray(p[0], p[1]), it = game.items.pick(ray);
    // (the game's own rule: a dinosaur in front of the flat rope takes the touch, Game._down; a puller's body over the knot did, once, #124)
    const shield = it && game._pickActor(ray) && game.pickDist < it.t + 0.5;
    if (g.beat !== 'pull' || it?.kind !== 'tugrope' || shield || document.elementFromPoint(p[0], p[1]) !== game.canvas) return requestAnimationFrame(look);
    const n0 = g.log.filter((s) => s === 'join').length; for (const x of g.players) g.extra.get(x).joinT = -9; __tu.tapAt(p, 82);
    done({ ok: true, joins: g.log.filter((s) => s === 'join').length - n0, on: !g.done }); }; look(); })`);
  check('…a tap on the red knot in the middle joins too', knot.ok && knot.joins === 1 && knot.on, JSON.stringify(knot));
  const joined = await wait('!window.__g || window.__g.done', 240000) && await state('!!window.__g');
  check('…and it still ends with both tumbling and cheering, both free', joined && (await state('window.__g.log.includes("tumble") && window.__g.log.at(-1) === "end:done" && __tu.clear()')), await dump());

  // 3b. a slow press on a player (how a toddler "helps", UX review) joins like a tap; only a stroke that goes on ends the game
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('__tu.lay()');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return !!window.__g; })()`);
  await wait('!window.__g || window.__g.done || (window.__g.beat === "pull" && window.__g.bt > 0.5) || game.time - window.__t0 > 20', 120000);
  // (pressed frame by frame in game time, as the finger would: the game runs fast here)
  const press = await state(`new Promise((done) => { const g = window.__g, a = g.A, t0 = game.time; let last = t0, mid = null;
    const step = () => { if (g.done && !mid) return done({ ok: false, early: g.log.at(-1), t: game.time - t0 }); a.pet(Math.max(0.001, game.time - last)); last = game.time; const t = game.time - t0;
      if (t >= 1.0 && !mid) mid = { on: !g.done && game.together.game === g, joins: g.log.filter((x) => x === 'join').length };
      if (t >= 2.2) return done({ ok: true, mid, end: g.done ? g.log.at(-1) : 'still on' }); requestAnimationFrame(step); };
    step(); })`);
  check('…a slow press on a player joins (a heave), it does not end the game; a stroke that goes on does end it, kindly', press.ok && press.mid?.on && press.mid.joins >= 1 && press.end === 'end:pet', JSON.stringify(press));
  await state('game.together.end("test")');

  // 4. anything he does lets go kindly: food from the pocket, food in his hand, the whistle, a close-up, the night, a present
  const takers = {
    food: '(game.useItem(window.__pa.spec.likes[0]), 1)',
    hand: '(game.hold(window.__pa.spec.likes[0]), 1)',
    whistle: '(game.callAll(), 1)',
    closeup: '(game.openVisit(window.__pa), 1)',
    night: '(game.setNight(true), 1)',
    present: '(game.presentFlying = true, 1)',
  };
  const taken = {};
  for (const [name, js] of Object.entries(takers)) {
    await state('__tu.quiet()');
    await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
    await state(`(() => { __tu.lay(); return 1; })()`);
    await wait('__tu.rope()?.phase === "lie"', 30000);
    await state(`(() => { const [a, b] = __tu.pair(); window.__pa = a; window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return 1; })()`);
    const pulling = await wait('!window.__g || window.__g.done || (window.__g.beat === "pull" && window.__g.bt > 0.5) || game.time - window.__t0 > 20', 120000) && await state('window.__g?.beat === "pull"');
    await state(js);
    await state('(window.__t0 = game.time, 1)');
    // (a soft finish has its end beat of a few seconds: the tumble and the cheer; anything else lets go at once)
    const ok = pulling && await wait('(game.together.game === null && __tu.clear()) || game.time - window.__t0 > 8', 120000) && await state('game.together.game === null && __tu.clear()');
    taken[name] = ok ? await state('window.__g.log.at(-1)') : 'stuck: ' + await dump();
    await state('(game.presentFlying = false, game._clearHeld(), game.night && game.setNight(false), game.mode === "visit" && game.closeVisit(), 1)');
    await wait('!game.night && game.mode === "play"', 30000);
  }
  const why = { food: 'end:food', hand: 'end:held', whistle: 'end:taken', closeup: 'end:mode', night: 'end:night', present: 'end:present' };
  check('tug of war lets go kindly for food (dropped or in his hand), the whistle, a close-up, the night, a present: both free, the rope down', Object.entries(why).every(([k, v]) => taken[k] === v), JSON.stringify(taken));

  // 5. they play by themselves while he watches: the director picks tug of war (the rope lies there), and nobody is paid
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('__tu.lay()');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const T = game.together; window.__opt0 = T.options; T.options = function () { return window.__opt0.call(this).filter((o) => o.kind === 'tug'); };
    game.wishes.gap = 100; window.__g = null; T.off = false; T.K = 20; T.nextT = 0; window.__t0 = game.time; window.__pays = []; window.__st = game.save.stars; window.__xp = game.actors.map((a) => a.data.xp); return 1; })()`);
  const self = await wait('(game.together.game?.kind === "tug" && (window.__g = game.together.game)) || game.time - window.__t0 > 20', 120000) && await state('!!window.__g');
  await state('(game.together.off = true, game.together.options = window.__opt0, 1)');
  const selfDone = self && await wait('!window.__g || window.__g.done', 240000);
  const amb = await state(`({ log: window.__g?.log.join(' '), pays: window.__pays.length, stars: game.save.stars - window.__st, xp: game.actors.reduce((s, a, k) => s + a.data.xp - window.__xp[k], 0), clear: __tu.clear(), lies: __tu.lies() })`);
  check('…with the rope lying there they play tug of war by themselves now and then, and watching pays nothing', selfDone && /tumble/.test(amb.log) && amb.pays === 0 && amb.stars === 0 && amb.xp === 0 && amb.clear && amb.lies === true, JSON.stringify(amb));

  // 6. the toy cap still holds: three toys at most; one too many sends the oldest unused one home, never the rope in a tug
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('(__tu.lay(), __tu.big().frozen = true, 1)'); // (the big one does not fetch meanwhile)
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return 1; })()`);
  await wait('!window.__g || window.__g.done || (window.__g.beat === "pull") || game.time - window.__t0 > 20', 120000);
  await state(`(() => { const I = game.items; window.__h0 = I.homed; I.spawnBall(); I.spawnStick(); return 1; })()`);
  await wait('game.items.sticks[0] && !game.items.sticks[0].flying', 30000);
  await state('(game.items.spawnDrum(), window.__t0 = game.time, 1)');
  await wait('game.items.homed > window.__h0 || game.time - window.__t0 > 6', 60000);
  const cap = await state(`(() => { const I = game.items; return { out: I.toysOut().map((t) => t.type).sort().join(' '), homed: I.homed - window.__h0, rope: !!I.ropes[0] && !I.ropes[0].gone, game: !!window.__g && !window.__g.done && game.together.game === window.__g, log: window.__g?.log.join(' '), why: window.__g?.why }; })()`);
  await state('(__tu.big().frozen = false, 1)');
  check('the toy cap holds with the rope out: one too many, the oldest unused toy goes home, never the rope in a tug', cap.homed === 1 && cap.out.split(' ').length === 3 && cap.rope && cap.game, JSON.stringify(cap));
  await state('(game.together.end("test"), 1)');

  // 7. the rope never lies under a thing or outside the park: dropped by the fence it lies inside; a thing put down on it, it hops aside
  await state('__tu.quiet()');
  await state(`(() => { const B = game.world.bounds, V = game.actors[0].pos.constructor; game.items.spawnRope(new V(B.rx * 1.2, 0, B.rz * 0.9)); const r = __tu.rope(); r.byChild = false; r.wantPlay = false; return 1; })()`);
  const fence = await wait('__tu.rope()?.phase === "lie"', 30000) && await state('__tu.lies()');
  await state(`(() => { const V = game.actors[0].pos.constructor; game.items.spawnRope(new V(0, 0, 0)); const r = __tu.rope(); r.byChild = false; r.wantPlay = false; return 1; })()`);
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const r = __tu.rope(), V = r.pos.constructor; window.__rp = r.pos.clone(); const d = game.decor.add('roarrock', new V(r.pos.x, 0, r.pos.z)); window.__on = +d.pos.distanceTo(r.pos).toFixed(2); window.__t0 = game.time; return 1; })()`);
  const hop = await wait('(__tu.rope().pos.distanceTo(window.__rp) > 0.3 && __tu.lies() === true) || game.time - window.__t0 > 6', 60000) && await state('({ on: window.__on, moved: +__tu.rope().pos.distanceTo(window.__rp).toFixed(2), lies: __tu.lies() })');
  check('the rope lies inside the park, and hops aside when something is put down on it (never stuck under it)', fence === true && !!hop && hop.moved > 0.3 && hop.lies === true, JSON.stringify({ fence, hop }));
  await state('(game.decor.load([]), 1)');

  // 8. another place in the middle of a tug: the rope is put away, nobody is left holding it, and back home everybody is free
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('(__tu.lay(), game.save.unlocked.includes("beach") || game.save.unlocked.push("beach"), game._openArea("beach", false), 1)');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); window.__old = [a, b]; window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return 1; })()`);
  await wait('!window.__g || window.__g.done || window.__g.beat === "pull" || game.time - window.__t0 > 20', 120000);
  await state('(game.goToArea("beach"), 1)');
  const there = await wait('game.save.area === "beach" && !game.travelling', 60000) && await state('({ rope: game.items.ropes.length, game: game.together.game, done: window.__g.done, old: window.__old.every((a) => a.removed && !a.script) })');
  await state('(game.goToArea("valley"), 1)');
  const home = await wait('game.save.area === "valley" && !game.travelling', 60000) && await state('({ clear: __tu.clear(), free: game.actors.every((a) => a.state !== "game" && !a.script) })');
  check('another place in the middle of a tug: the rope is put away, the game is over, and back home everybody is free', !!there && there.rope === 0 && there.game === null && there.done && there.old && !!home && home.clear && home.free, JSON.stringify({ there, home }));

  // 9. a reload in the middle of a tug: nothing of it is left (no game, no rope: nothing is saved), everybody is free
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('__tu.lay()');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(); window.__k0 = JSON.stringify(Object.keys(game.save)); window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return 1; })()`);
  // (the reload must come while they really pull: this wait ran out silently every night on CI, and the step then
  // reloaded a park with no tug in it and passed: #184)
  await wait('!window.__g || window.__g.done || window.__g.beat === "pull" || game.time - window.__t0 > 20', 120000);
  const mid = await state('({ started: !!window.__g, pulling: window.__g?.beat === "pull" && !window.__g.done && game.together.game === window.__g, beat: window.__g?.beat ?? null, log: window.__g?.log?.slice(-4) ?? null })');
  const keys = await state('(game.persist(), JSON.stringify(Object.keys(game.save)) === window.__k0)');
  await page.reload({ waitUntil: 'load' });
  await wait('window.game && game.started && game.actors.length > 1', 30000);
  await setup();
  const re = await state('({ game: game.together.game, inGame: game.actors.filter((a) => ["game", "rope", "torope"].includes(a.state) || a.script).length, rope: game.items.ropes.length })');
  check('a reload in the middle of a tug (they really pull when it comes): no game, no rope, everybody free, and nothing new in the save', mid.pulling && keys && re.game === null && re.inGame === 0 && re.rope === 0, JSON.stringify({ mid, keys, re }));

  // 10. growing up in the middle of a tug: the game makes way at once, the show is the kid's
  await state('__tu.quiet()');
  await wait('__tu.pair().every((a) => game.together.free(a))', 30000);
  await state('__tu.lay()');
  await wait('__tu.rope()?.phase === "lie"', 30000);
  await state(`(() => { const [a, b] = __tu.pair(), k = a.stage === 1 ? a : b; window.__pk = k; k.data.xp = 79.5; window.__g = game.together.start('tug', [a, b], { pull: 30 }); window.__t0 = game.time; return 1; })()`);
  await wait('!window.__g || window.__g.done || window.__g.beat === "pull" || game.time - window.__t0 > 20', 120000);
  await state('(window.__t0 = game.time, game.reward(window.__pk, "test", 5, 0), 1)');
  const grew = await wait('(window.__g.done && game.growShow?.actor === window.__pk) || game.time - window.__t0 > 8', 120000) && await state('({ end: window.__g.log.at(-1), show: game.growShow?.actor === window.__pk, rope: !__tu.rope()?.user })');
  check('growing up in the middle of a tug: the game makes way, the rope is let go, the show starts', !!grew && /^end:(grow|show|stage)$/.test(grew.end) && grew.show && grew.rope, JSON.stringify(grew) + (grew ? '' : await dump()));
  await wait('!game.growShow && game.mode === "play"', 120000);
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
