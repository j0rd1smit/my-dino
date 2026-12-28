// Smoke steps for the last two toys (December 2026): the big ball (a game of pass: two bump it to and fro; a grown-up with
// a baby trots) and the sandpit (a tap: sand flies, something turns up, somebody comes to dig), and the toy-wish rule
// (every toy can be wished for, never one lying in the park, and taking it out of the pocket fulfils it). Part of the full
// suite (tools/smoke.mjs calls runToys2 in a page of its own), and it runs alone too:
//   node tools/smoke-toys2.mjs          (BASE=http://localhost:8244 for another server; RUNS=5 for five pages in a row)
// The park is dev/scenarios.json "play-together": a grown-up T. rex, a Triceratops kid and a Stegosaurus baby. The game's
// own games are off at boot; every wait is on the game's own clock or log, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { page, state, until, check }. */
export async function toys2Steps({ state, until, check }) {
  const wait = (js, ms = 60000) => until(js, ms).then(() => true, () => false);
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
        window.__pays = []; window.__st = G.save.stars;
        return 1;
      },
      by(sp) { return G.actors.find((a) => a.data.sp === sp); },
      free(...sp) { return sp.every((s) => T.free(this.by(s))); },
      ball() { return I.bigballs[0] ?? null; },
      pit() { return I.sandpits[0] ?? null; },
      // a spot on the lawn as far as can be from everybody (and inside the park)
      open() { const V = G.actors[0].pos.constructor, B = G.world.bounds; let best = null, bd = -1;
        for (let i = 0; i < 60; i++) { const p = G.world.clamp(new V((Math.random() - 0.5) * B.rx * 1.2, 0, (Math.random() - 0.4) * B.rz), 1.2); const d = Math.min(...G.actors.map((a) => a.distTo(p) - a.radius - (a.pos.z > p.z && Math.abs(a.pos.x - p.x) < 2 ? 3 : 0))); if (d > bd) { bd = d; best = p; } } // (and nobody between it and him)
        return best; },
      // where on the screen a finger lands on this point (null: off the screen, or a button over it)
      screen(p) { const c = p.clone().project(G.camera), x = (c.x + 1) / 2 * innerWidth, y = (1 - c.y) / 2 * innerHeight; return document.elementFromPoint(x, y) === G.canvas ? [x, y] : null; },
      // a point on the screen where a finger lands on this toy and the game gives the touch to it (no dinosaur in front
      // or standing on it, no button over it: the game's own rule, Game._down's "flat"); null if there is none just now
      reach(t, flat) { const V = t.pos.constructor, r = t.type === 'sandpit' ? 0.45 : 0;
        for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) {
          const q = new V(t.pos.x + dx, t.type === 'sandpit' ? 0.1 : t.pos.y, t.pos.z + dz), p = this.screen(q); if (!p) continue;
          const ray = G._ray(p[0], p[1]), it = I.pick(ray); if (it?.item !== t) continue;
          if (G._pickActor(ray) && G.pickDist < it.t + flat) continue;
          return p;
        }
        return null; },
      // where a finger reaches this dinosaur now: on the canvas, and the game's own picking says it is this one (a body point,
      // a little to either side of it); null while another one stands in front of every point, or a button lies over it
      reachActor(a) {
        const V = a.pos.constructor, pts = [a.centre(a.pos.clone()), ...a.model.hitSpheres().map((s) => new V(s.x, s.y, s.z))];
        for (const q of pts) {
          const p = this.screen(q); if (!p) continue;
          for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, 12]]) if (document.elementFromPoint(p[0] + dx, p[1] + dy) === G.canvas && G._pickActor(G._ray(p[0] + dx, p[1] + dy)) === a) return [p[0] + dx, p[1] + dy];
        }
        return null;
      },
      // what a finger on this dinosaur's middle would get instead (for a dump): another species, 'none', or the element over it
      inFront(a) { const c = a.centre(a.pos.clone()).project(G.camera), x = (c.x + 1) / 2 * innerWidth, y = (1 - c.y) / 2 * innerHeight, e = document.elementFromPoint(x, y);
        if (e !== G.canvas) return String(e?.className?.baseVal ?? e?.className ?? e?.tagName).slice(0, 30); const h = G._pickActor(G._ray(x, y)); return h === a ? 'it' : h ? h.data.sp : 'none'; },
      tapAt(p, id = 91) {
        const ev = (type) => G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: p[0], clientY: p[1], bubbles: true, isPrimary: true, pointerType: 'touch' }));
        ev('pointerdown'); ev('pointerup'); return true;
      },
      dump() { const g = T.game ?? window.__g, b = this.ball(), s = this.pit(), f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)];
        return JSON.stringify({ game: g && { kind: g.kind, beat: g.beat, t: +g.t.toFixed(1), done: g.done, log: g.log }, mode: G.mode, ball: b && { pos: f(b.pos), y: +b.pos.y.toFixed(2), user: !!b.user, claimed: b.claimedBy?.data.sp ?? null },
          pit: s && { phase: s.phase, diggers: s.diggers.map((a) => a.data.sp), pos: f(s.pos) }, digs: I.digs ?? 0, found: I.found ?? 0,
          actors: G.actors.map((a) => [a.data.sp, a.stage, a.state, !!a.script, a.trot, a.emote ? a.emoteName : null, f(a.pos)]), pays: window.__pays }); },
    };
    // every pay through the game's reward path, recorded
    const rw = G.reward.bind(G); G.reward = (a, kind, xp, stars, ...r) => { window.__pays.push([a.data.sp, kind, stars]); return window.__dry ? undefined : rw(a, kind, xp, stars, ...r); }; // (__dry: recorded only, nobody grows)
    // a recorder, every step of the big ball: inside the fence, never carried, and how fast each player of a pass goes
    window.__rec = null;
    const u0 = I.update.bind(I);
    I.update = (dt) => { u0(dt); const R = window.__rec, b = I.bigballs[0], g = T.game;
      if (!R || !b || b.gone) return;
      const q = b.pos.clone().setY(0), W = G.world;
      R.out = Math.max(R.out, W.clamp(q.clone(), b.radius * 0.9).distanceTo(q));
      R.carry = R.carry || G.actors.some((a) => a.state === 'carry' || a.carrying === b) || b.carrier != null;
      if (g && g.kind === 'pass' && !g.done) for (const a of g.players) { const k = a.data.sp; R.top[k] = Math.max(R.top[k] ?? 0, a.speed / a.walkSpeed); if (a.trot) R.trot[k] = true; }
    };
    return 1;
  })()`);
  const dump = () => state('__t2.dump()');
  await state('__t2.quiet()');
  await wait('__t2.free("trex", "stegosaurus")', 30000);

  // 1. he brings the big ball: the grown-up and the baby pass it to and fro (the grown-up only trots), it pays once (one
  // star), nobody carries it, it stays inside the fence; then a flick (a tap on it) within 30 s pays nothing more
  await state('__t2.quiet()');
  await state('(__t2.by("triceratops").frozen = true, 1)'); // (the grown-up and the baby: the kid watches)
  await wait('__t2.free("trex", "stegosaurus")', 30000);
  await state(`(window.__rec = { out: 0, carry: false, top: {}, trot: {} }, window.__g = null, game.useItem('bigball'), window.__t0 = game.time, 1)`);
  const started = await wait('(game.together.game?.kind === "pass" && (window.__g = game.together.game)) || game.time - window.__t0 > 15', 120000) && await state('!!window.__g');
  const played = started && await wait('window.__g.done || game.time - window.__t0 > 60', 240000);
  const one = await state(`(() => { const g = window.__g, L = g?.log ?? [], R = window.__rec;
    return { started: !!g, done: !!g?.done, who: g?.players.map((x) => x.data.sp).sort().join(' '), passes: L.filter((s) => s === 'pass').length, paid: L.filter((s) => s === 'paid').length,
      end: L.at(-1), pays: window.__pays.filter((p) => p[1] === 'play').length, stars: game.save.stars - window.__st, out: +R.out.toFixed(3), carry: R.carry, top: R.top, trot: R.trot,
      free: game.actors.every((a) => a.state !== 'game' && !a.script) }; })()`);
  check('the big ball: he brings it, and the grown-up and the baby pass it to and fro (two passes or more), and end happy and free',
    played && one.done && one.who === 'stegosaurus trex' && one.passes >= 2 && one.end === 'end:done' && one.free, JSON.stringify(one) + (one.done ? '' : await dump()));
  check('…it pays once (one star), nobody carries it, it stays inside the fence, and the grown-up only trots',
    one.pays === 1 && one.paid === 1 && one.stars === 1 && !one.carry && one.out < 0.05 && one.trot.trex === true && !one.trot.stegosaurus && one.top.trex <= 1.05, JSON.stringify(one));
  // (a tap on the ball, as a finger does it: a short push; they play again, and nothing more is paid within 30 s)
  await wait('__t2.free("trex", "stegosaurus") && __t2.ball().still', 30000);
  await state('(() => { const b = __t2.ball(); b.pos.copy(__t2.open()).setY(b.radius); b.vel.set(0, 0, 0); return 1; })()'); // (on open grass: after a catch it lies under the catcher's head, and a tap there is the dinosaur's)
  await state('(window.__pays = [], window.__st = game.save.stars, window.__g = null, window.__solo = false, window.__t0 = game.time, 1)');
  const flick = await state(`new Promise((done) => { const t0 = performance.now(); const look = () => { const b = __t2.ball(), p = __t2.reach(b, 0);
    if (!p) return performance.now() - t0 > 20000 ? done({ ok: false }) : requestAnimationFrame(look);
    const I = game.items, c0 = I._bigCall.bind(I); window.__calls = []; I._bigCall = (bb, fan) => { const T = game.together, why = [T.on, game.rewards.active, game.growShow, game.present, game.held, bb.user, bb.claimedBy?.data.sp, bb.puppet, ...game.actors.map((a) => a.data.sp + ':' + T.free(a) + ':' + a.state + ':' + !!a.bp + ':' + !!game.wishes.of(a))]; const r = c0(bb, fan); window.__calls.push([r?.length ?? 0, why]); return r; };
    b.paidAt = game.time; window.__paid = game.time; // (a game paid just now: the 30 s start at the flick, wherever the first game ended)
    const x0 = b.pos.x, z0 = b.pos.z; __t2.tapAt(p); window.__fx = [x0, z0]; done({ ok: true, v: +Math.hypot(b.vel.x, b.vel.z).toFixed(2), flicks: b.flicks }); }; look(); })`);
  const again = flick.ok && await wait('(game.together.game?.kind === "pass" && (window.__g = game.together.game) && (window.__at = game.time)) || (game.actors.some((a) => a.state === "ballplay") && (window.__solo = true) && (window.__at = game.time)) || game.time - window.__t0 > 20', 120000);
  if (again) await wait('(window.__g ? window.__g.passes >= 1 || window.__g.done : true) || game.time - window.__t0 > 28', 120000); // (the first pass, where a game pays: still within the 30 s)
  await state('(window.__g && game.together.end("test"), 1)');
  await wait('__t2.free("trex", "stegosaurus")', 30000);
  const flicked = await state('({ pays: window.__pays.filter((p) => p[1] === "play").length, stars: game.save.stars - window.__st, played: !!window.__g || !!window.__solo, after: +((window.__at ?? 1e9) - window.__paid).toFixed(1), calls: window.__calls, want: !!__t2.ball().wantPlay, still: __t2.ball().still })');
  check('…a tap on the ball pushes it (it bounces off), they come to play again, and within 30 s nothing more is paid',
    flick.ok && flick.v > 0.5 && flick.flicks === 1 && again && flicked.played && flicked.after < 30 && flicked.pays === 0 && flicked.stars === 0, JSON.stringify({ flick, flicked }));
  await state('(__t2.by("triceratops").frozen = false, 1)');

  // 2. they play by themselves while he watches: with the big ball lying there the director picks pass, and nobody is paid
  await state('__t2.quiet()');
  await wait('__t2.free("trex", "triceratops", "stegosaurus")', 30000);
  await state(`(() => { const b = game.items.spawnBigBall(__t2.open()); b.wantPlay = null; b.byChild = false; return 1; })()`);
  await wait('__t2.ball().landed && __t2.ball().still', 30000);
  await state(`(() => { const T = game.together; window.__opt0 = T.options; T.options = function () { return window.__opt0.call(this).filter((o) => o.kind === 'pass'); };
    game.wishes.gap = 100; window.__g = null; T.off = false; T.K = 20; T.nextT = 0; window.__t0 = game.time; window.__pays = []; window.__st = game.save.stars; return 1; })()`);
  const self = await wait('(game.together.game?.kind === "pass" && (window.__g = game.together.game)) || game.time - window.__t0 > 20', 120000) && await state('!!window.__g');
  await state('(game.together.off = true, game.together.options = window.__opt0, 1)');
  const selfDone = self && await wait('!window.__g || window.__g.done', 240000);
  const amb = await state(`({ log: window.__g?.log.join(' '), pays: window.__pays.length, stars: game.save.stars - window.__st })`);
  check('…with the big ball lying there they play pass by themselves now and then, and watching pays nothing', selfDone && /pass/.test(amb.log) && /end:done/.test(amb.log) && amb.pays === 0 && amb.stars === 0, JSON.stringify(amb));

  // 3. the night and a close-up end a game of pass kindly: both free at once, the ball put away at night
  const takers = { closeup: ['(game.openVisit(window.__g.players[0]), 1)', 'end:mode'], night: ['(game.setNight(true), 1)', 'end:night'] };
  const taken = {};
  for (const [name, [js]] of Object.entries(takers)) {
    await state('__t2.quiet()');
    await wait('__t2.free("trex", "triceratops")', 30000);
    await state(`(() => { const b = game.items.spawnBigBall(__t2.open()); b.wantPlay = null; b.byChild = false; return 1; })()`);
    await wait('__t2.ball().landed && __t2.ball().still', 30000);
    await state(`(window.__g = game.together.start('pass', [__t2.by('trex'), __t2.by('triceratops')]), window.__t0 = game.time, 1)`);
    const on = await wait('!window.__g || window.__g.done || window.__g.passes >= 1 || game.time - window.__t0 > 20', 120000) && await state('!!window.__g && !window.__g.done');
    await state(js);
    await state('(window.__t0 = game.time, 1)');
    const ok = on && await wait('game.together.game === null && game.actors.every((a) => a.state !== "game" && !a.script) || game.time - window.__t0 > 8', 120000) && await state('game.together.game === null && game.actors.every((a) => a.state !== "game" && !a.script)');
    taken[name] = ok ? await state('window.__g.log.at(-1) + (game.night ? (game.items.bigballs.length ? " ball out" : " ball away") : "")') : 'stuck: ' + await dump();
    await state('(game.night && game.setNight(false), game.mode === "visit" && game.closeVisit(), 1)');
    await wait('!game.night && game.mode === "play"', 30000);
  }
  check('a game of pass ends kindly for a close-up and the night (both free; at night the ball is put away)', taken.closeup === 'end:mode' && taken.night === 'end:night ball away', JSON.stringify(taken));

  // 4. the sandpit: ten taps within one second of the game (a mashing hand): every tap gets sand, at most one find in 1.5 s,
  // somebody comes to dig, and it pays once
  await state('__t2.quiet()');
  await wait('__t2.free("trex", "triceratops", "stegosaurus")', 30000);
  await state(`(() => { const s = game.items.spawnSand(__t2.open()); s.wantDig = false; s.byChild = false; return 1; })()`);
  await wait('__t2.pit()?.phase === "lie"', 30000);
  await state('(window.__pays = [], window.__st = game.save.stars, window.__d0 = game.items.digs ?? 0, window.__f0 = game.items.found ?? 0, window.__n0 = game.items.sandTaps ?? 0, window.__t0 = game.time, 1)');
  await wait('!!__t2.reach(__t2.pit(), 0.5)', 30000);
  const mash = await state(`new Promise((done) => { const s = __t2.pit(); if (!__t2.reach(s, 0.5)) return done({ ok: false, why: 'no clear spot' });
    const t0 = game.time, finds = []; let n = 0;
    const f0 = game.items._find.bind(game.items); game.items._find = (...x) => { finds.push(game.time); return f0(...x); };
    const tap = () => { if (n >= 10) { game.items._find = f0; return done({ ok: true, span: +(game.time - t0).toFixed(2), finds }); }
      const p = __t2.reach(s, 0.5); if (!p) return requestAnimationFrame(tap); // (somebody in front of it this moment: the next frame)
      __t2.tapAt(p, 100 + n); n++;
      if (game.time - t0 < 0.1 * n) requestAnimationFrame(tap); else tap(); };
    tap(); })`);
  const dug = mash.ok && await wait('(game.items.digs ?? 0) > window.__d0 || game.time - window.__t0 > 30', 120000);
  await state('(window.__t0 = game.time, 1)');
  const digDone = dug && await wait('!__t2.pit().diggers.length || game.time - window.__t0 > 15', 120000);
  const sand = await state(`({ taps: (game.items.sandTaps ?? 0) - window.__n0, digs: (game.items.digs ?? 0) - window.__d0, found: (game.items.found ?? 0) - window.__f0, pays: window.__pays.filter((p) => p[1] === 'play').length, stars: game.save.stars - window.__st, free: __t2.pit().diggers.length === 0 && game.actors.every((a) => a.state !== 'dig' && a.state !== 'tosand') })`);
  const gaps = (mash.finds ?? []).slice(1).map((t, i) => t - mash.finds[i]);
  check('the sandpit: ten taps in a second all get sand, at most one find per 1.5 s, somebody comes and digs, and it pays once',
    mash.ok && mash.span < 1.5 && sand.taps === 10 && mash.finds.length === 1 && gaps.every((g) => g >= 1.5) && sand.digs >= 1 && sand.pays === 1 && sand.stars === 1 && !!digDone && sand.free,
    JSON.stringify({ mash, sand }) + (sand.digs ? '' : await dump()));

  // 5. the Ankylosaurus may take a sand bath in it (its wallow), and comes out clean (no mud)
  await state('__t2.quiet()');
  await state(`(() => { const s = game.items.spawnSand(__t2.open()); s.wantDig = false; s.byChild = false; game.items.sandBath = true; return 1; })()`);
  await wait('__t2.pit()?.phase === "lie"', 30000);
  // (the play-together park has no Ankylosaurus: one is made to stand in for it by its species name only for this step)
  const bath = await state(`new Promise((done) => { const a = __t2.by('triceratops'), sp = a.data.sp; a.data.sp = 'ankylosaurus'; const s = __t2.pit(); const t0 = game.time; let saw = false, side = 9, sunk = 0, tapped = null, wig = false, hidden = {}, mid = null;
    const M = game.mud, d0 = M.dirty.bind(M); let dirtied = 0; M.dirty = (x, ...r) => { if (x === a) dirtied++; return d0(x, ...r); }; // (the mud's own door: never opened by sand)
    if (!game.items._sandSend(s, a)) { a.data.sp = sp; M.dirty = d0; return done({ ok: false }); }
    const look = () => {
      if (a.dig?.bath && a.state === 'dig') {
        saw = true; const cam = game.camera.position, toCam = Math.atan2(cam.x - s.pos.x, cam.z - s.pos.z);
        if (a.dig.F?.t > 0.5 && a.dig.F.t < 4) { side = Math.min(side, 1 - Math.abs(Math.sin(a.heading - toCam))); sunk = Math.min(sunk, a.hopY); }
        if (a.dig.wig > 0) wig = true;
        // one tap, once 1.2 s of the bath have gone, where a finger reaches it (the game's own picking says it is this one):
        // the step used to tap its middle on the first frame after 1.2 s, wherever the roll had got to, and once that went
        // nowhere (#152). mid: what a finger on its middle would have got then ('it', another species, 'none' or a button)
        if (!tapped && a.dig.F?.t > 1.2) { mid ??= __t2.inFront(a); const p = __t2.reachActor(a); const n0 = game.items.sandTaps ?? 0; if (p) { __t2.tapAt(p); tapped = { sand: (game.items.sandTaps ?? 0) - n0, wig: a.dig.wig > 0, sel: game.mode }; } else { const k = __t2.inFront(a); hidden[k] = (hidden[k] ?? 0) + 1; } }
      }
      if (!s.diggers.includes(a) || game.time - t0 > 30) { a.data.sp = sp; M.dirty = d0; return done({ ok: true, saw, dirtied, mud: !!a.mud, side: +side.toFixed(2), sunk: +sunk.toFixed(2), tapped, hidden, mid, wig, state: a.state, t: +(game.time - t0).toFixed(1) }); }
      requestAnimationFrame(look); };
    look(); })`);
  check('…an Ankylosaurus takes a sand bath in it (its wallow): across the picture, sunk in the sand, and it comes out clean (never muddied)', bath.ok && bath.saw && bath.dirtied === 0 && !bath.mud && bath.side < 0.3 && bath.sunk < -0.05, JSON.stringify(bath));
  check('…a tap on the bathing Ankylosaurus throws sand and it wiggles (the toy answers, it is not picked)', bath.ok && bath.tapped?.sand === 1 && bath.tapped.wig && bath.tapped.sel === 'play', JSON.stringify(bath));

  // 6. the sandpit never lies under a thing: a decoration put down on it, it hops aside
  await state('__t2.quiet()');
  await state(`(() => { const s = game.items.spawnSand(__t2.open()); s.wantDig = false; s.byChild = false; return 1; })()`);
  await wait('__t2.pit()?.phase === "lie"', 30000);
  await state(`(() => { const s = __t2.pit(), V = s.pos.constructor; window.__sp = s.pos.clone(); game.decor.add('roarrock', new V(s.pos.x, 0, s.pos.z)); window.__t0 = game.time; return 1; })()`);
  const hop = await wait('(__t2.pit().pos.distanceTo(window.__sp) > 0.3 && __t2.pit().phase === "lie" && !__t2.pit()._under()) || game.time - window.__t0 > 8', 60000)
    && await state('({ moved: +__t2.pit().pos.distanceTo(window.__sp).toFixed(2), under: __t2.pit()._under(), phase: __t2.pit().phase })');
  check('…a decoration put down on the sandpit: it hops aside (never stuck under it)', !!hop && hop.moved > 0.3 && !hop.under, JSON.stringify(hop));
  await state('(game.decor.load([]), 1)');

  // 7. at night the sandpit stays, and a tap on it is a soft puff only: nobody comes, nothing turns up, nothing is paid
  await state('__t2.quiet()');
  await state(`(() => { const s = game.items.spawnSand(__t2.open()); s.wantDig = false; s.byChild = false; return 1; })()`);
  await wait('__t2.pit()?.phase === "lie"', 30000);
  await state('(game.setNight(true), 1)');
  await wait('game.night', 30000);
  await state('(window.__pays = [], window.__d0 = game.items.digs ?? 0, window.__f0 = game.items.found ?? 0, window.__n0 = game.items.sandTaps ?? 0, window.__t0 = game.time, 1)');
  const nightTap = await state(`new Promise((done) => { const s = __t2.pit(), t0 = performance.now(); if (!s) return done({ ok: false, why: 'gone' });
    const look = () => { const p = __t2.reach(s, 0.5); if (!p) return performance.now() - t0 > 20000 ? done({ ok: false, why: 'never clear' }) : requestAnimationFrame(look);
      __t2.tapAt(p); __t2.tapAt(p, 92); done({ ok: true }); }; look(); })`);
  await wait('game.time - window.__t0 > 3', 60000);
  const night = await state(`({ taps: (game.items.sandTaps ?? 0) - window.__n0, digs: (game.items.digs ?? 0) - window.__d0, found: (game.items.found ?? 0) - window.__f0, pays: window.__pays.length, coming: game.actors.some((a) => a.state === 'tosand' || a.state === 'dig') })`);
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.mode === "play"', 30000);
  check('at night a tap on the sandpit is a soft puff only: nobody comes, nothing turns up, nothing is paid', nightTap.ok && night.taps === 2 && night.digs === 0 && night.found === 0 && night.pays === 0 && !night.coming, JSON.stringify({ nightTap, night }));

  // 8. the toy cap holds with the new toys: three at most; a fourth sends the oldest unused one home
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

  // 9. wishes: a dinosaur never wishes for a toy lying in the park; every toy can be wished for, and taking it out of the
  // pocket fulfils the wish (the big ball: and the wish is paid). Every toy is in the box for this step.
  await state(`import('./src/world/items.js').then((m) => { m.TOY_IDS.forEach((u) => game.save.unlocked.includes(u) || game.save.unlocked.push(u)); return 1; })`);
  await state('__t2.quiet()');
  await state(`(() => { const b = game.items.spawnBigBall(__t2.open()); b.wantPlay = null; b.byChild = false; return 1; })()`);
  await wait('__t2.ball().landed', 30000);
  const lying = await state(`(() => { const W = game.wishes, a = __t2.by('stegosaurus'), seen = new Set(); let asked = null;
    for (let i = 0; i < 200; i++) { const w = W.start(a, 'play'); if (w) { seen.add(w.item); W._end(w, false, true); } }
    const w = W.start(a, 'play', 'bigball'); asked = w?.item ?? null; if (w) W._end(w, false, true);
    return { seen: [...seen].sort(), asked, owned: game.toysOwned.length }; })()`);
  check('a dinosaur never wishes for a toy that lies in the park (the big ball is out: no wish for it)', !lying.seen.includes('bigball') && lying.seen.length === lying.owned - 1 && lying.seen.includes('sandpit'), JSON.stringify(lying));
  const every = await state(`(() => { const W = game.wishes, G = game, I = G.items, out = {}; window.__dry = true; // (paid, recorded, nobody grows in between)
    for (const id of G.toysOwned) { window.__t2.quiet(); const a = __t2.by('stegosaurus'); const w = W.start(a, 'play', id); if (!w) { out[id] = 'no wish'; continue; }
      G.useItem(id); const there = ['bubbles', 'music'].includes(id) || I.isOut(id); // (bubbles and music are a moment, not a thing)
      if (W.list.includes(w)) W.update(7.5); // (a toy he brought: the wish pays within 7 s)
      const paid = window.__pays.some((p) => p[0] === 'stegosaurus' && p[1] === 'wish');
      out[id] = (paid ? 'paid' : W.list.includes(w) ? 'open' : 'ended unpaid') + (there ? '' : ' not out'); }
    window.__dry = false; window.__t2.quiet(); return out; })()`);
  check('…every toy in the box can be wished for, and taking it out of the pocket puts it in the park and pays the wish', Object.values(every).length === (await state('import("./src/world/items.js").then((m) => m.TOY_IDS.length)')) && Object.values(every).every((v) => v === 'paid'), JSON.stringify(every));
  await state('__t2.quiet()');
  await wait('__t2.free("stegosaurus")', 30000);
  // (with all three free: the one that wished for it is the one that plays with it, and one star is paid in all: the wish's)
  for (const id of ['bigball', 'tugrope']) {
    await state('(game.together.end("test"), __t2.quiet())');
    await wait('__t2.free("trex", "triceratops", "stegosaurus")', 30000);
    await state(`(() => { const a = __t2.by('stegosaurus'); window.__ww = game.wishes.start(a, 'play', '${id}'); window.__pays = []; window.__st = game.save.stars; window.__t0 = game.time; window.__wp = false;
      game.useItem('${id}'); return !!window.__ww; })()`);
    const played = await wait(`(() => { const a = __t2.by('stegosaurus'), g = game.together.game; if ((g && !g.done && g.players.includes(a)) || ['ballplay', 'torope', 'rope'].includes(a.state)) window.__wp = true; return window.__wp || game.time - window.__t0 > 20; })()`, 120000) && await state('window.__wp');
    const ended = played && await wait(`(() => { const g = game.together.game; return (!g || g.done) && !game.actors.some((a) => ['ballplay', 'torope', 'rope'].includes(a.state)) || game.time - window.__t0 > 60; })()`, 240000);
    const w = await state('({ given: window.__ww.given, open: game.wishes.list.includes(window.__ww), pays: window.__pays.map((p) => p.join(":")), stars: game.save.stars - window.__st })');
    check(`…a wish for the ${id === 'bigball' ? 'big ball' : 'tug rope'}: the one that wished for it plays with it, and one star is paid in all (the wish's)`,
      played && !!ended && w.given && !w.open && w.stars === 1 && w.pays.length === 1 && w.pays[0].startsWith('stegosaurus:wish'), JSON.stringify(w) + (played ? '' : await dump()));
  }
  await state('(game.together.end("test"), __t2.quiet())');

  // 10. a ball and its picture in the pocket match (#147): the picture shows every colour of the ball, and so does the
  // ball in the park whichever way it has rolled (before, the small ball's picture was mostly white and yellow and the
  // park showed three of the big ball's six gores, which three depending on the roll)
  const match = await state(`import('./src/world/items.js').then(({ makeItemMesh }) => {
    const hue = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx < 60) return null; if ((mx - mn) / mx < 0.25) return 'white';
      const h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; return h < 0.6 || h > 5.4 ? 'red' : h < 1.3 ? 'yellow' : h > 3 && h < 4.6 ? 'blue' : 'other'; };
    const out = {};
    for (const type of ['ball', 'bigball']) {
      const mesh = makeItemMesh(type), C = mesh.geometry.attributes.color, N = mesh.geometry.attributes.normal;
      const cols = new Set(); for (let i = 0; i < C.count; i++) cols.add(hue(C.getX(i) * 255, C.getY(i) * 255, C.getZ(i) * 255));
      // the 3D ball rolled 40 ways: what faces the camera
      const V = mesh.position.constructor, Q = mesh.quaternion.constructor, Eu = mesh.rotation.constructor, toCam = new V(0, 0.45, 1).normalize(), n = new V();
      let worst = 1;
      for (let k = 0; k < 40; k++) {
        const q = new Q().setFromEuler(new Eu(k * 2.39, k * 1.37, k * 0.71)), seen = {}; let all = 0;
        for (let i = 0; i < N.count; i++) { n.fromBufferAttribute(N, i).applyQuaternion(q); const d = n.dot(toCam); if (d <= 0) continue; const c = hue(C.getX(i) * 255, C.getY(i) * 255, C.getZ(i) * 255); seen[c] = (seen[c] ?? 0) + d; all += d; }
        for (const c of cols) worst = Math.min(worst, (seen[c] ?? 0) / all);
      }
      // the picture in the pocket: its pixels by colour
      const cv = game.icons.item(type), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, px = {}; let all = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const c = hue(d[i], d[i + 1], d[i + 2]); if (!c) continue; px[c] = (px[c] ?? 0) + 1; all++; }
      const pic = Math.min(...[...cols].map((c) => (px[c] ?? 0) / all));
      out[type] = { cols: [...cols].sort().join(' '), rolled: +worst.toFixed(3), pic: +pic.toFixed(3) };
    }
    return out; })`);
  check('a ball and its picture in the pocket match (#147): the picture shows every colour of the ball, and the ball shows them all whichever way it has rolled (small ball: red, blue, yellow; big ball: and white)',
    match.ball.cols === 'blue red yellow' && match.bigball.cols === 'blue red white yellow' && Object.values(match).every((m) => m.rolled > 0.025 && m.pic > 0.05), JSON.stringify(match));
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
