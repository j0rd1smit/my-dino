// Smoke steps for "they play together" (#21): tag, follow the leader, joining by touch, and everything that can
// take a player away. Part of the full suite (tools/smoke.mjs calls togetherSteps after the squabbles), and it runs
// alone too, in a park of its own (dev/scenarios.json "play-together": a grown-up, a kid and a baby):
//   node tools/smoke-together.mjs            (BASE=http://localhost:8231 for another server)
// The game's own games are off at boot in both smoke scripts (together.off); these steps start theirs by hand and
// wait on the game's own log (romp.log) and its clock, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/**
 * ctx: { page, state, until, check, alone }. alone: a park of its own (the steps that change the park for good,
 * growing up and a reload, run only then).
 */
export async function togetherSteps({ page, state, until, check, alone = false }) {
  const wait = (js, ms) => until(js, ms).then(() => true, () => false);
  // (a present that earlier play earned may wait in the park: no game while one waits. Put aside, given back at the end,
  // as the rain section does)
  // (first: nothing new lands meanwhile. A grown-up without its favourite thing gets a big present from the next look
  // at the meter, and one landed in the middle of a tag here)
  await state('(game._checkMeter0 ??= game._checkMeter, game._checkMeter = () => {}, 1)');
  await wait('!game.presentFlying', 20000);
  await state('(window.__tgGift = [game.present, game.here.pending, game.obstacles.filter((o) => o.present)], game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  // helpers in the page: a quiet stage, who plays, a real tap on a dinosaur where the game's own picking says it is
  await state(`(() => {
    const G = game, T = G.together;
    window.__tg = {
      // (a game is started in the same evaluate as quiet(): between two evaluates the page's frames play on, at ?fast=8 up to
      // 0.4 game s each and several of them on a loaded runner, and a cheer still due from a moment ago, an emote or a
      // walk can take a player. Tag then did not start at all, "beat: none", and the join steps waited a minute for a
      // runner that never ran (#153); the same was seen with "not started: alone" on 23 Dec 2026)
      quiet() {
        G._visitDue = null; T.end('test'); T.off = true; if (G.learning) G.learning.nextAt = 1e9; // (no trick is learned meanwhile (#108): one learning would be frozen, and frozen ones do not play)
         G.wishes.off = true; G.squabble?.cancel(); G.items.clear(); G._clearHeld?.();
        for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
        for (const a of G.actors) { if (a.removed) continue; a.data.ouch = null; if (a.mud) { G.mud?.clean?.(a); a.mud = null; } if (a.frozen || a.asleep) continue; // (mud: a grown-up Ankylosaurus in the main page may have rolled in its own mud, and a muddy one does not play)
          a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.fav = 1e9; a.stillT = 0; } // (stillT: a dinosaur just stroked holds still a moment and joins no game, #132)
        window.__st = G.save.stars; window.__xp = G.actors.map((a) => a.data.xp);
        return 1;
      },
      // the two youngest (in the full suite the kid and the baby; in a park of its own the kid and the baby too)
      pair() { const L = G.actors.filter((a) => !a.removed).sort((p, q) => p.stage - q.stage || p.radius - q.radius); return [L[0], L[1]]; },
      lead() { const L = G.actors.filter((a) => !a.removed); const top = L.reduce((m, a) => (a.stage > m.stage ? a : m)); return [top, L.filter((a) => a.stage < top.stage).sort((p, q) => q.radius - p.radius)[0]]; },
      // (a game that did not start is a finished one with nothing in its log: the checks fail with that, nothing throws)
      start(kind, players, opts) { const g = T.start(kind, players, opts); window.__g = g ?? { done: true, log: ['not started: ' + T.canStart() + ' ' + JSON.stringify((players ?? []).map((a) => [a?.data.sp, a && T.free(a), a?.state, !!a?.frozen, !!a?.script, !!a?.busy, !!a?.watching, !!a?.growing, !!a?.fav, !!a?.mate, !!a?.bp, !!G.wishes.of(a), !!a?.mud, !!(a?.food && !a.food.gone), !!a?.outside, G.zone?.owner === a, !!a?.underFinger]))], players: [], extra: new Map(), beat: 'none', its: [] }; window.__log = window.__g.log; return !!g; },
      // where a finger reaches this one (on the canvas, and the game's own picking says it is this one); null if nowhere
      at(a) {
        const V = a.pos.constructor, pts = [a.centre(), ...a.model.hitSpheres().map((s) => new V(s.x, s.y, s.z))];
        for (const q of pts) {
          const c = q.project(G.camera), x0 = (c.x + 1) / 2 * innerWidth, y0 = (1 - c.y) / 2 * innerHeight;
          for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, 12]]) if (document.elementFromPoint(x0 + dx, y0 + dy) === G.canvas && G._pickActor(G._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy];
        }
        return null; // (hidden behind another one, or behind a button, right now)
      },
      // a tap: down and up in the same breath, as a quick finger (no frame between: never a stroke)
      tap(a, id = 61) {
        const p = a && this.at(a); if (!p) return false;
        const ev = (type) => G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: p[0], clientY: p[1], bubbles: true, isPrimary: true, pointerType: 'touch' }));
        ev('pointerdown'); ev('pointerup'); return true;
      },
      // nobody is held by a game any more
      clear() { return (!T.game || T.game.done) && G.actors.every((a) => a.removed || (a.state !== 'game' && !(a.script && a.script.soft) && a.paceK === 1 && !a.jawShut)); },
      dump() { return JSON.stringify({ game: T.game && { kind: T.game.kind, beat: T.game.beat, t: +T.game.t.toFixed(1) }, why: T.canStart(), log: window.__log, mode: G.mode, actors: G.actors.map((a) => [a.data.sp, a.stage, a.state, !!a.script, a.paceK, a.emote ? a.emoteName : null]) }); },
    };
    window.__tgWas = { wishes: G.wishes.off, fav: G.actors.map((a) => a.cool.fav), learnAt: G.learning?.nextAt ?? 0 }; // (given back at the end: the suite goes on)
    return 1;
  })()`);
  const dump = () => state('__tg.dump()');
  // (a trick being learned right now (#108) ends by itself: wait for it, then no more while these steps run)
  await state('(game.learning && (game.learning.nextAt = 1e9), 1)');
  await wait('!game.learning?.show', 30000);

  // 1. when a game may start: one question with one answer (the reason), and a game comes by itself once nothing holds it
  await state('__tg.quiet()');
  const blocked = await state(`(() => {
    const G = game, T = G.together, W = G.wishes, [a, b] = __tg.pair(), out = {};
    const tryIt = (name, set, undo) => { set(); const why = T.canStart(); T.off = false; T.nextT = 0; T.update(0.02); out[name] = [why, !!T.game]; T.end('test'); T.off = true; undo(); };
    tryIt('night', () => { G.night = true; }, () => { G.night = false; });
    tryIt('visit', () => { G.mode = 'visit'; }, () => { G.mode = 'play'; });
    tryIt('present', () => { G.presentFlying = true; }, () => { G.presentFlying = false; });
    tryIt('wish', () => { W.start(a, 'cuddle'); }, () => { W._end(W.of(a), false, true); });
    // (on a third one if there is one: the one wishing does not play, and two others can; with two, only the reason is checked)
    const wisher = G.actors.find((x) => !x.removed && x !== a && x !== b) ?? a; out.third = wisher !== a;
    tryIt('old wish', () => { const w = W.start(wisher, 'cuddle'); w.age = 31; W.gap = 100; }, () => { W._end(W.of(wisher), false, true); });
    tryIt('wish due', () => { W.off = false; W.gap = 2; }, () => { W.off = true; W.gap = 100; });
    tryIt('held', () => { G.held = { id: 'meat', t: 0 }; }, () => { G.held = null; });
    const others = G.actors.filter((x) => x !== a && !x.frozen);
    tryIt('alone', () => { for (const x of others) x.frozen = true; }, () => { for (const x of others) x.frozen = false; });
    return out;
  })()`);
  const want = { night: 'night', visit: 'mode', present: 'present', wish: 'wish', 'wish due': 'wish due', held: 'choosing', alone: 'alone' };
  const okBlocks = Object.entries(want).every(([k, why]) => blocked[k]?.[0] === why && !blocked[k][1]);
  check('they play together (#21): a game waits while something else has the stage (night, a close-up, a present, a fresh wish, a wish due, food in the hand, nobody free)', okBlocks, JSON.stringify(blocked));
  check('…a wish older than half a minute does not hold a game back (owner)', blocked['old wish']?.[0] !== 'wish' && (blocked['old wish']?.[1] === true || !blocked.third), JSON.stringify(blocked['old wish']));
  await state('(__tg.quiet(), game.wishes.gap = 100, game.together.off = false, game.together.nextT = 0, window.__t0 = game.time, 1)');
  const self = await wait('!!game.together.game || game.time - window.__t0 > 15', 60000) && await state('!!game.together.game');
  check('…and with nothing in the way one starts by itself', self, await dump());

  // 2. tag plays through: both are "it" once, they stay in the park, and nobody is paid for watching
  await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); window.__norm = 0; window.__ni = game.every(() => { const B = game.world.bounds; for (const x of [a, b]) window.__norm = Math.max(window.__norm, (x.pos.x / B.rx) ** 2 + (x.pos.z / B.rz) ** 2); }); return __tg.start('tag', [a, b], { rounds: 2 }); })()`);
  const tagOk = await wait('!window.__g || window.__g.done', 90000);
  const tag = await state(`(() => { game.unwatch(window.__ni); const g = window.__g, L = g?.log ?? [];
    const order = ['invite', 'boop', 'ready', 'chase', 'caught', 'ready', 'chase', 'caught', 'end', 'end:done']; let i = 0; for (const s of L) if (s === order[i]) i++;
    return { started: !!g, done: !!g?.done, inOrder: i === order.length, its: g?.its.length, norm: +window.__norm.toFixed(2), clear: __tg.clear(), paid: game.save.stars - window.__st + game.actors.reduce((s, a, k) => s + a.data.xp - window.__xp[k], 0), log: L.join(' ') }; })()`);
  check('tag: invite, a boop, chase, caught, swap, chase, caught, and both flop down together; both were "it"', tagOk && tag.started && tag.done && tag.inOrder && tag.its === 2, JSON.stringify(tag));
  check('…they stayed in the park, let go of each other, and watching paid nothing', tag.norm <= 1.05 && tag.clear && tag.paid === 0, JSON.stringify(tag));

  // 3. joining: a tap on the runner tags it (it is "it" now), paid exactly as a tap
  await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); for (const x of [a, b]) x.cool.tap = 0; game.freeStarT = 0; return __tg.start('tag', [a, b], { rounds: 3 }); })()`);
  // (the runner can be hidden behind the one chasing it for a moment: the tap waits, frame by frame, for a chase
  // in which a finger reaches it, as a child would)
  const join = await state(`new Promise((done) => { const t0 = performance.now(); const look = () => {
    const g = window.__g; if (!g || g.done || performance.now() - t0 > 60000) return done({ tapped: false, beat: g?.beat, gone: true, why: window.__tagWhy, log: g?.log?.join(' '), done: !!g?.done, secs: Math.round((performance.now() - t0) / 1000) });
    const R = g.runner; if (g.beat === 'chase' && g.bt >= 0.3 && !__tg.at(R)) { const W = (window.__tagWhy ??= { chase: 0, el: {}, pick: {} }); W.chase++; const c = R.centre().project(game.camera), x = (c.x + 1) / 2 * innerWidth, y = (1 - c.y) / 2 * innerHeight, e = document.elementFromPoint(x, y), k = e === game.canvas ? 'canvas' : (e?.tagName + '.' + (e?.className?.baseVal ?? e?.className)).slice(0, 40); W.el[k] = (W.el[k] ?? 0) + 1; const P = game._pickActor(game._ray(x, y)); const pk = P === R ? 'runner' : P ? P.species : 'none'; W.pick[pk] = (W.pick[pk] ?? 0) + 1; W.at = [Math.round(x), Math.round(y)]; }
    if (g.beat !== 'chase' || g.bt < 0.3 || !__tg.at(R)) return requestAnimationFrame(look);
    const s0 = game.save.stars, ok = __tg.tap(R);
    done({ tapped: ok, join: g.log.includes('join'), it: g.it === R, on: !g.done && game.together.game === g, stars: game.save.stars - s0, cool: (R.cool.tap ?? 0) > 0, beat: g.beat }); };
    look(); })`);
  check('tag: he joins with a tap on the runner: it is "it" now, the game goes on, and it is paid as a tap', join.tapped && join.join && join.it && join.on && join.stars <= 1 && join.cool, JSON.stringify(join));
  // (the one chasing now is the one just tapped: a second tap on it at once would be a double tap, its close-up. A
  // moment later, as a child taps again)
  const chaserTap = await state(`new Promise((done) => { const t0 = performance.now(); const look = () => {
    const g = window.__g; if (!g || g.done || performance.now() - t0 > 60000) return done({ ok: false, beat: g?.beat, gone: true });
    const C = g.it; if (performance.now() - t0 < 600 || !C || !__tg.at(C)) return requestAnimationFrame(look);
    g.extra.get(C).joinT = -9; const ok = __tg.tap(C, 62); done({ ok, burst: g.extra.get(C).burstT > 0 || g.beat !== 'chase', on: !g.done }); };
    look(); })`);
  check('…a tap on the one chasing is a burst of speed, and on it goes', chaserTap.ok && chaserTap.on, JSON.stringify(chaserTap));

  // 4. a stroke lets go: that one is stroked as always, the other is free
  await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); window.__pa = a; window.__pb = b; return __tg.start('tag', [a, b]); })()`);
  await wait('window.__g && (window.__g.done || ["ready", "chase"].includes(window.__g.beat))', 60000);
  const pet = await state(`(() => { const b = window.__pb; b.pet(0.05); b.pet(0.05); const g = window.__g, a = window.__pa;
    return { st: b.state, done: g.done, end: g.log.at(-1), free: !a.script && a.state !== 'game', clear: __tg.clear() }; })()`);
  check('a stroke on a player ends the game kindly: it is stroked, the other trots off', pet.st === 'pet' && pet.done && pet.end === 'end:pet' && pet.free && pet.clear, JSON.stringify(pet));

  // 5. follow the leader: a younger one walks behind a bigger one, and copies every move it makes; a tap on the leader is a move now
  const fol = await state(`(() => { __tg.quiet(); const [L, f] = __tg.lead(); if (!f) return false;
    window.__moves = []; window.__ahead = 0; window.__far = 0; window.__n = 0;
    for (const x of [L, f]) { x.__play0 = x.play; x.play = function (n, force) { window.__moves.push([x === L ? 'L' : 'f', n, window.__g?.beat]); return x.__play0.call(this, n, force); }; }
    window.__fi = game.every(() => { const g = window.__g; if (!g || g.done || g.beat !== 'walk' || g.bt < 1.5) return; window.__n++;
      // (ahead: how far along the leader's own path the follower is past it, from the breadcrumbs. Not ahead in the way
      // the leader looks: round a corner the one behind on the path is beside it for a moment)
      const C = g.crumbs, last = C[C.length - 1], Ld = last.d + L.distTo(last); let near = null, nd = 1.2;
      for (const c of C) { const e = Math.hypot(c.x - f.pos.x, c.z - f.pos.z); if (e < nd) { nd = e; near = c; } }
      const d = f.distTo(L.pos), along = near ? near.d - Ld : -9;
      if (along > window.__ahead) { const f2 = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)]; window.__ahead = along; window.__aheadAt = { leg: g.leg, bt: +g.bt.toFixed(1), L: f2(L.pos), f: f2(f.pos), h: +L.heading.toFixed(2), to: L.target && f2(L.target), fto: f.target && f2(f.target), route: g.route.map(f2) }; }
      if (d > 4.5) window.__far++; });
    return __tg.start('follow', [L, f], { stations: 2 }); })()`);
  let lead = null;
  if (fol) {
    await wait('window.__g && window.__g.beat === "walk" && window.__g.bt > 0.4', 60000);
    // (tapped in the page, frame by frame, the moment the leader walks and a finger reaches it: between two calls from here the
    // game can have moved on to the next corner)
    lead = await state(`new Promise((done) => { const t0 = performance.now(); const look = () => { const g = window.__g;
      if (!g || g.done || performance.now() - t0 > 60000) return done({ ok: false, beat: g?.beat });
      if (g.beat !== 'walk' || g.bt < 0.4 || !__tg.at(g.lead)) return requestAnimationFrame(look);
      done({ ok: __tg.tap(g.lead), beat: g.beat }); }; look(); })`);
    await wait('window.__g.done', 120000);
  }
  const follow = await state(`(() => { game.unwatch(window.__fi); for (const x of game.actors) if (x.__play0) { x.play = x.__play0; delete x.__play0; }
    const g = window.__g, L = g?.log ?? [], M = window.__moves ?? [];
    const stations = L.filter((s) => s.startsWith('station:')).map((s) => s.slice(8));
    const copied = stations.every((m) => M.some(([w, n, beat]) => w === 'f' && n === m && beat === 'copy'));
    const end = M.filter(([, , beat]) => beat === 'end').map(([w, n]) => w + ':' + n);
    return { ok: !!g, done: !!g?.done, stations, copied, ahead: +window.__ahead.toFixed(2), at: window.__aheadAt, far: window.__far, n: window.__n, end, clear: __tg.clear(), last: L.at(-1) }; })()`);
  check('follow the leader: the young one walks behind the big one and copies each move it makes', fol && follow.done && follow.stations.length >= 2 && follow.copied && follow.ahead < 0.5 && follow.far <= follow.n * 0.2, JSON.stringify(follow));
  check('…a tap on the leader: its next move at once', !!lead?.ok && lead.beat === 'station', JSON.stringify(lead));
  check('…and it ends with a cheer all together and a nuzzle', follow.end.includes('L:cheer') && follow.end.includes('f:cheer') && follow.end.includes('L:nuzzle') && follow.clear && follow.last === 'end:done', JSON.stringify(follow));

  // 6. nothing can take a player and leave it stuck: whatever wants it takes it, and the game ends kindly
  const takers = {
    night: '(game.setNight(true), 1)',
    closeup: '(game.openVisit(window.__pa), 1)',
    whistle: '(game.callAll(), 1)',
    food: '(game.give(window.__pa.spec.likes[0], window.__pa), 1)',
    finger: '(() => { const g = window.__pa.pos.clone(); g.x += 1; for (const a of game.actors) a.follow(g); return 1; })()', // (as a finger held on the ground does)
    toy: '(game.useItem("bubbles"), 1)',
    grow: '(game._grow(window.__pa), 1)',
  };
  const taken = {};
  for (const [name, js] of Object.entries(takers)) {
    await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); window.__pa = a; window.__pb = b; return __tg.start('tag', [a, b]); })()`);
    await wait('window.__g && (window.__g.done || ["ready", "chase"].includes(window.__g.beat))', 60000);
    await state(js);
    await state('(window.__t0 = game.time, 1)');
    const ok = await wait('game.together.game === null && __tg.clear() || game.time - window.__t0 > 3', 30000) && await state('__tg.clear()');
    taken[name] = ok ? await state('window.__g.log.at(-1)') : 'stuck: ' + await dump();
    // back to an ordinary park
    await state('(game.night && game.setNight(false), game.mode === "visit" && game.closeVisit(), game.items.clear(), 1)');
    await wait('!game.night && game.mode === "play"', 30000);
    // (the audience of a close-up sits outside the fence for a while, up to 12 s: not free to play until it is back in)
    await state('__tg.quiet()');
    await wait('__tg.pair().every((a) => game.together.free(a))', 30000);
  }
  check('a game lets go of its players for the night, a close-up, the whistle, food he gives, a finger on the ground, a toy, growing up', Object.values(taken).every((v) => v.startsWith('end:') && !['end:present', 'end:cap', 'end:done'].includes(v)), JSON.stringify(taken));
  // a ball he throws: somebody always runs after it, one that is not playing if there is one; a player that runs for it leaves the game
  await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); return __tg.start('tag', [a, b]); })()`);
  await wait('window.__g && (window.__g.done || ["ready", "chase"].includes(window.__g.beat))', 60000);
  // (who runs is known the moment it flies: a friend close by can have it back and be done before a later look)
  await state('(game.items.spawnBall(), game.items.throwBall(0, -1, 4, 3), window.__fb = game.items.balls[0]?.claimedBy ?? null, window.__t0 = game.time, 1)');
  await wait('window.__g.done || game.time - window.__t0 > 3', 30000);
  const ball = await state(`(() => { const f = window.__fb, g = window.__g;
    return { fetcher: f ? (g.players.includes(f) ? 'player' : 'other') : null, others: game.actors.length - 2, done: g.done, end: g.log.at(-1), clear: __tg.clear() }; })()`);
  await state('(game.items.clear(), 1)');
  check('a ball he throws: a friend who is not playing runs for it, or else a player, which leaves the game', ball.fetcher === 'other' ? ball.others > 0 : ball.fetcher === 'player' && ball.done && ball.end === 'end:taken' && ball.clear, JSON.stringify(ball));
  await wait('game.actors.every((a) => a.state !== "game" && !a.asleep && a.state !== "tobed" && a.state !== "drowsy")', 60000);

  // 7. a present on its way: the game finishes with its happy end beat, and no new one starts while it waits
  await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); return __tg.start('tag', [a, b]); })()`);
  await wait('window.__g && (window.__g.done || ["ready", "chase"].includes(window.__g.beat))', 60000);
  await state('(game.presentFlying = true, window.__t0 = game.time, 1)');
  const pres = await wait('window.__g.done || game.time - window.__t0 > 8', 60000) && await state('({ end: window.__g.log.at(-1), beat: window.__g.log.includes("end"), why: game.together.canStart(), t: +(game.time - window.__t0).toFixed(1) })');
  await state('(game.presentFlying = false, 1)');
  check('a present flying in: the game ends with its happy end, and none starts while it waits', pres && pres.end === 'end:present' && pres.beat && pres.why === 'present' && pres.t <= 6, JSON.stringify(pres));

  // 8. nothing of a game is saved: a save in the middle of one has the same fields as before
  const saved = await state(`(() => { __tg.quiet(); game.persist(); const k0 = JSON.stringify(Object.keys(game.save)), d0 = JSON.stringify(game.save.dinos.map((d) => Object.keys(d)));
    const [a, b] = __tg.pair(); __tg.start('tag', [a, b]); game.persist();
    const same = JSON.stringify(Object.keys(game.save)) === k0 && JSON.stringify(game.save.dinos.map((d) => Object.keys(d))) === d0;
    game.together.end('test'); return same; })()`);
  check('nothing of a game goes into the save (no new field, no migration)', saved);

  // 9. no nagging, no starving: wishes and games take turns (no wish starts during a game, no game during a fresh wish)
  await state(`(() => { __tg.quiet(); const G = game, T = G.together, W = G.wishes; window.__ws = []; window.__gs = [];
    // (an ignored wish lives 90 s; with two dinosaurs the one asking cannot play, so here it goes after 25 s: room for a game in 100 s)
    W.__start0 = W.start; W.start = function (...a) { const w = W.__start0.apply(this, a); if (w) { window.__ws.push(T.on); w.ttl = Math.min(w.ttl, 25); } return w; };
    T.__start0 = T.start; T.start = function (...a) { const fresh = W.list.some((w) => w.age < 30); const g = T.__start0.apply(this, a); if (g) window.__gs.push(fresh); return g; };
    W.off = false; W.gap = 3; T.off = false; T.K = 20; T.nextT = 0; window.__t0 = G.time; return 1; })()`);
  await wait('game.time - window.__t0 > 100', 240000);
  const turns = await state(`(() => { const G = game, T = G.together, W = G.wishes; W.start = W.__start0; delete W.__start0; T.start = T.__start0; delete T.__start0; T.K = 1;
    return { wishes: window.__ws.length, wishInGame: window.__ws.filter(Boolean).length, games: window.__gs.length, gameOnWish: window.__gs.filter(Boolean).length }; })()`);
  await state('__tg.quiet()');
  check('wishes and games take turns: no wish starts during a game, no game during a fresh wish, and both come', turns.wishes >= 1 && turns.games >= 1 && turns.wishInGame === 0 && turns.gameOnWish === 0, JSON.stringify(turns));

  // 10. a toddler mashing a game: taps, smears and whole hands on the players; it always ends, and everybody is free again
  await state(`(() => { __tg.quiet(); const [a, b] = __tg.pair(); return __tg.start('tag', [a, b]); })()`);
  await wait('window.__g && (window.__g.done || ["ready", "chase"].includes(window.__g.beat))', 60000);
  await state(`new Promise((ok) => { const G = game, [a, b] = __tg.pair(); let i = 0;
    const pt = (x) => { const c = x.centre().project(G.camera); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; };
    const ev = (type, id, p, extra = {}) => G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: p[0], clientY: p[1], bubbles: true, pointerType: 'touch', buttons: type === 'pointerup' ? 0 : 1, ...extra }));
    const t = setInterval(() => {
      const x = i % 2 ? a : b, p = pt(x), id = 70 + (i % 6), j = [p[0] + (Math.random() - 0.5) * 30, p[1] + (Math.random() - 0.5) * 30];
      if (i % 5 === 4) { ev('pointerdown', id, j); ev('pointerdown', id + 10, [j[0] + 25, j[1]]); setTimeout(() => { ev('pointerup', id, j); ev('pointerup', id + 10, [j[0] + 25, j[1]]); }, 400); } // (a whole hand, resting)
      else if (i % 3 === 2) { ev('pointerdown', id, j); let k = 0; const s = setInterval(() => { j[0] += 12; ev('pointermove', id, j); if (++k > 5) { clearInterval(s); ev('pointerup', id, j); } }, 60); } // (a smear)
      else { ev('pointerdown', id, j); ev('pointerup', id, j); }
      if (++i >= 30) { clearInterval(t); setTimeout(() => ok(1), 600); }
    }, 100); })`);
  const mashed = await wait('!game.together.game', 60000);
  await state('(game.mode === "visit" && game.closeVisit(), 1)');
  const after = await wait('__tg.clear() && game.mode === "play"', 30000);
  check('mashing a game (taps, smears, a whole hand): it always ends, and everybody is free again', mashed && after, await dump());

  // the rest of the suite: no games of their own, and the meter as it was
  await state(`(__tg.quiet(), game._checkMeter = game._checkMeter0, delete game._checkMeter0, game.wishes.off = window.__tgWas.wishes,
    game.actors.forEach((a, i) => { a.cool.fav = window.__tgWas.fav[i]; }), game.learning && (game.learning.nextAt = window.__tgWas.learnAt), 1)`);
  await state('(() => { const [p, pend, ob] = window.__tgGift ?? []; if (p && !game.present && !game.presentFlying && !game.here.pending) { game.present = p; game.here.pending = pend; game.obstacles.push(...ob); } window.__tgGift = null; return 1; })()');
  if (alone) await aloneSteps({ page, state, until, check, wait, dump });
}

/** Steps that change the park for good: only in a park of its own (node tools/smoke-together.mjs). */
async function aloneSteps({ page, state, check, wait, dump }) {
  // growing up in the middle of a game: the game makes way at once, and the show is the baby's
  await state(`(() => { __tg.quiet(); game._checkMeter = () => {}; const [a, b] = __tg.pair(); window.__pa = a; a.data.xp = 19.5; return __tg.start('tag', [a, b]); })()`);
  await wait('window.__g && (window.__g.done || ["ready", "chase"].includes(window.__g.beat))', 60000);
  await state('(window.__t0 = game.time, game.reward(window.__pa, "test", 5, 0), 1)');
  const grew = await wait('(window.__g.done && game.growShow?.actor === window.__pa) || game.time - window.__t0 > 6', 60000) && await state('({ end: window.__g.log.at(-1), show: game.growShow?.actor === window.__pa, t: +(game.time - window.__t0).toFixed(1) })');
  check('growing up in the middle of a game: the game makes way, and the growing-up show starts', grew && /^end:(grow|show|stage)$/.test(grew.end) && grew.show, JSON.stringify(grew) + ' ' + (grew ? '' : await dump()));
  await wait('!game.growShow && game.mode === "play"', 60000);

  // a reload in the middle of a game: nothing is left of it, and the first new one is a minute or so away
  await state(`(() => { __tg.quiet(); const [L, f] = __tg.lead(); __tg.start('follow', [L, f]); game.persist(); return 1; })()`);
  await page.reload({ waitUntil: 'load' });
  await wait('window.game && game.started && game.actors.length > 1', 30000);
  const re = await state('({ game: game.together.game, inGame: game.actors.filter((a) => a.state === "game" || a.script).length, next: game.together.nextT })');
  check('a reload in the middle of a game: everybody is free, and the next game is a minute or so away', re.game === null && re.inGame === 0 && re.next >= 60, JSON.stringify(re));
}

// ------------------------------------------------------------------ alone: node tools/smoke-together.mjs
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
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play" && game.actors.every((a) => !a.frozen)', 30000);
  await togetherSteps({ page, state, until, check, alone: true });
  check('no page errors', errors.length === 0, errors.join('\n'));
  console.log(`together: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
