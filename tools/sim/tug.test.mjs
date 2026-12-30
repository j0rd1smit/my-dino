// Tug of war with the tug rope (#107, #21 slice 2), in node (ported from the browser's tools/smoke-tug.mjs, #184 step 4):
// he brings the rope and two of about the same size play (paid once, both end happy and free), a tap joins, anything he
// does (food, the whistle, a close-up, the night, another place, a present, growing up, a reload) lets go kindly, they
// play by themselves while he watches (paid nothing), the toy cap still holds, and the rope never lies under a thing or
// outside the park. The park is dev/scenarios.json "play-together": a grown-up T. rex, a Triceratops kid and a
// Stegosaurus baby; the kid and the baby are about the same size (they may tug), the grown-up is not. Every step runs on
// each seed's own park, in the browser module's order; each check line covers all seeds (SEEDS=10 for ten; V=1 prints
// what each step saw). What stays in the browser (tools/smoke-tug.mjs): a real page reload in the middle of a tug.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { playKit, seeds } from './lib-play.mjs';
hushConsole();
const errors = [];
{ const e0 = console.error; console.error = (...x) => { errors.push(String(x[0]).slice(0, 200)); e0(...x); }; }

const results = new Map(); // check name → [{ seed, ok, info }]
let seed = 0;
const note = (name, ok, info) => { if (!results.has(name)) results.set(name, []); results.get(name).push({ seed, ok: !!ok, info }); };
let similar = null, S = null;

/** The tug's own helpers on a kit (a park). */
function tugKit(K) {
  const { G, T, I } = K;
  const C = { K, G, T, I };
  // the two of about the same size (here the kid and the baby), and the big one
  C.pair = () => { const L = G.actors.filter((a) => !a.removed).sort((p, q) => p.stage - q.stage || p.radius - q.radius); return [L[0], L[1]]; };
  C.big = () => G.actors.filter((a) => !a.removed).reduce((m, a) => (a.stage > m.stage ? a : m));
  C.rope = () => I.ropes[0] ?? null;
  // the rope dropped in and lying still, with nobody coming for it (a game of their own, or one started by hand)
  C.lay = () => { const r = I.spawnRope(); r.byChild = false; r.wantPlay = false; return r; };
  C.laid = () => { C.lay(); return K.wait(() => C.rope()?.phase === 'lie', 30, 'the rope lies on the grass'); };
  /** A quiet park, and the two free to play. */
  C.ready = (o) => { K.quiet(o); return K.wait(() => C.pair().every((a) => T.free(a)), 30, 'the two are free'); };
  // nobody is held by a game or by the rope, and the rope lies on the grass (or is put away)
  C.clear = () => {
    const r = C.rope();
    return (!T.game || T.game.done) && G.actors.every((a) => a.removed || (a.state !== 'game' && a.state !== 'rope' && a.state !== 'torope' && !(a.script && a.script.soft) && a.paceK === 1 && !a.lunge))
      && (!r || r.gone || (!r.user && !r.hold[0] && !r.hold[1]));
  };
  // the rope: inside the park, and nothing standing on it
  C.lies = () => { const r = C.rope(); if (!r) return 'gone'; const W = G.world, ok = [r.pos, ...r.lie].every((p) => W.clamp(p.clone().setY(0), 0.3).distanceTo(p.clone().setY(0)) < 0.05); return r.phase === 'lie' && ok && !r._under(); };
  /** A tug started by hand (they pull for 30 s unless something ends it), and the wait until they really pull. */
  C.start = (opts = { pull: 30 }) => { const [a, b] = C.pair(); return T.start('tug', [a, b], opts); };
  C.toPull = (g, bt = -1) => { const t0 = G.time; K.wait(() => !g || g.done || (g.beat === 'pull' && g.bt > bt) || G.time - t0 > 20, 21); return !!g && !g.done && g.beat === 'pull'; };
  C.dump = () => { const g = T.game ?? K.last('tug'), r = C.rope(), f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)];
    return { game: g && { kind: g.kind, beat: g.beat, t: +g.t.toFixed(1), done: g.done, log: g.log.join(' ') }, why: T.canStart(), mode: G.mode, rope: r && { phase: r.phase, user: !!r.user, hold: r.hold.map((h) => h?.data.sp ?? null), pos: f(r.pos) },
      actors: G.actors.map((a) => [a.data.sp, a.stage, a.state, !!a.script, a.paceK, +(a.lunge ?? 0).toFixed(2), a.emote ? a.emoteName : null, f(a.pos)]), pays: K.pays }; };
  return C;
}

async function park(save = null) {
  const H = await makeGame(save ? { save, seed } : { scenario: 'play-together', seed });
  if (!similar) { similar = (await import(new URL('../../src/dino/together.js', import.meta.url).href)).similar; S = await import(new URL('../../src/engine/save.js', import.meta.url).href); }
  return tugKit(await playKit(H, seed, ['tugrope']));
}

/** Every key path in a save (array items as []): its shape, whatever the values. */
const shape = (o, p = '', out = new Set()) => {
  if (Array.isArray(o)) for (const x of o) shape(x, p + '[]', out);
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) { out.add(p + '.' + k); shape(o[k], p + '.' + k, out); }
  return out;
};
const same = (a, b) => a.size === b.size && [...a].every((k) => b.has(k));
const newIn = (now, was) => [...now].filter((k) => !was.has(k));

async function steps() {
  let C = await park();
  let { K, G, T, I } = C;
  // (the save as the park opened, before any tug: its top keys, and the shape of each dinosaur's entry, which is the
  // a.data a game plays with; the other steps add only nested things of their own: a trip, the night, decorations)
  const open0 = { top: new Set(Object.keys(G.save)), dinos: shape(G.save.dinos) };
  K.wait(() => G.mode === 'play' && G.actors.every((a) => !a.frozen), 30, 'the park opens');
  // (the scenario may start with everybody called to the front: wait until the two can play)
  C.ready();

  // 1. he brings the rope: the two of about the same size come, take an end each and pull; one last tug, both let go and
  // tumble, giggle and cheer. It pays once (for the bringing); the big one never plays; afterwards both are free
  {
    C.ready();
    // a recorder, every step: during a pull, how far each end of the rope is from the mouth that holds it, and how far the
    // middle knot travels along the rope's line; at the end, whether both sat down
    const R = { pull: 0, endErr: 0, lo: 9, hi: -9, held: true, sat: {} };
    const look = G.every(() => { const g = T.game;
      if (!g || g.kind !== 'tug' || g.done) return;
      const r = g.rope;
      if (g.beat === 'pull') { R.pull++; for (let i = 0; i < 2; i++) if (r.hold[i]) R.endErr = Math.max(R.endErr, r.E[i].distanceTo(r.hold[i].mouthPos())); const m = r.midPos, u = g.tl.u, d = (m.x - g.tl.c.x) * u.x + (m.z - g.tl.c.z) * u.z; R.lo = Math.min(R.lo, d); R.hi = Math.max(R.hi, d); R.held = R.held && !!r.hold[0] && !!r.hold[1]; }
      if (g.beat === 'end' && g.n >= 1 && g.n < 3) for (const a of g.players) R.sat[a.data.sp] = Math.max(R.sat[a.data.sp] ?? 0, a.model.cur.sit);
    });
    let g = null;
    G.useItem('tugrope'); const t0 = G.time;
    K.wait(() => { if (T.game?.kind === 'tug') g = T.game; return !!g || G.time - t0 > 15; }, 16);
    const played = !!g && K.wait(() => g.done || G.time - t0 > 45, 46);
    G.unwatch(look);
    const L = g?.log ?? [], [a, b] = C.pair();
    const order = ['grab', 'pull', 'paid', 'last', 'end', 'tumble', 'end:done']; let i = 0; for (const s of L) if (s === order[i]) i++;
    const one = { started: !!g, done: !!g?.done, inOrder: i === order.length, log: L.join(' '), who: g?.players.map((x) => x.data.sp).sort().join(' '), pair: [a, b].map((x) => x.data.sp).sort().join(' '),
      pays: K.paid('play'), pull: R.pull, endErr: +R.endErr.toFixed(3), travel: +(R.hi - R.lo).toFixed(2), held: R.held, sat: R.sat, clear: C.clear(), lies: C.lies() };
    note('tug of war (#21, #107): he brings the rope; the two of about the same size take an end each, pull to and fro, one last tug, and both tumble and cheer',
      played && one.done && one.inOrder && one.who === one.pair && one.held && one.pull > 10 && one.endErr < 0.12 && one.travel > 0.25 && Object.values(one.sat).length === 2 && Object.values(one.sat).every((s) => s > 0.8), one);
    note('…it pays once (for the bringing), and afterwards both are free and the rope lies on the grass inside the park', one.pays === 1 && one.clear && one.lies === true, one.clear ? one : { one, dump: C.dump() });
  }

  // 2. only about the same size: with the rope out, the grown-up is never asked to tug (not with the kid, not with the baby)
  {
    const [a, b] = C.pair(), B = C.big();
    K.quiet(); C.lay();
    const sp = b.spec; b.spec = { ...sp, diet: 'meat' }; const mixed = similar(a, b); b.spec = sp;
    const sizes = { ab: similar(a, b), aB: similar(a, B), bB: similar(b, B), mixed };
    K.wait(() => C.rope()?.phase === 'lie' && C.pair().every((x) => T.free(x)), 30, 'the rope lies and the two are free');
    const o = T.options().filter((x) => x.kind === 'tug');
    const offered = { n: o.length, big: o.some((x) => x.players.includes(B)), pair: T.tugPair()?.map((x) => x.data.sp) };
    note('…only two of about the same size tug: the grown-up never does; and never a hunter with a plant-eater (UX review: no T. rex v Triceratops)', sizes.ab && !sizes.aB && !sizes.bB && sizes.mixed === false && offered.n === 1 && !offered.big, { sizes, offered });
  }

  // 2b. nobody to tug with: he brings the rope, and the nearest free one comes and shakes it like a puppy (paid once), then lets go
  // (found by this port, fixed 29 Dec 2026: on seeds 5 and 7 the one sent was given a spot at the rope's end inside the
  // personal space of the frozen one, which does not move; it ran in place for 12 s and gave up. Items._ropeSolo now
  // takes the other end when that one is free, and Items.ropeStep takes the rope from where it stands once it has come
  // no nearer for 2 s. Here only SEEDS=10 shows it, and only the 2 s rule: 2d builds both cases on purpose)
  {
    C.ready();
    const [, b] = C.pair(); b.frozen = true; const s0 = I.ropeShakes ?? 0;
    G.useItem('tugrope'); const t0 = G.time;
    K.wait(() => ((I.ropeShakes ?? 0) > s0 && C.rope()?.phase === 'lie' && !C.rope().solo) || G.time - t0 > 30, 31);
    const shook = { shakes: (I.ropeShakes ?? 0) - s0, game: !!T.game, pays: K.paid('play'), clear: C.clear(), lies: C.lies() };
    b.frozen = false;
    note('…with nobody to tug with, one comes and shakes the rope like a puppy (paid once), then lets go', shook.shakes === 1 && !shook.game && shook.pays === 1 && shook.clear && shook.lies === true, shook.clear ? shook : { shook, dump: C.dump() });
  }

  // 2c. one of the pair is just busy when the rope lands (UX review): the rope waits a moment for the pair, no puppy shake
  {
    C.ready();
    const [, b] = C.pair(); b.frozen = true; const s0 = I.ropeShakes ?? 0;
    G.useItem('tugrope'); const t0 = G.time;
    // (let go 1.2 game seconds after the rope lies, on the game's own clock: the rope waits 3 s for the pair, #124)
    K.wait(() => C.rope()?.phase === 'lie' || G.time - t0 > 10, 11, 'the rope lands');
    let freed = null; G.after(1.2, () => { b.frozen = false; freed = G.time; });
    K.wait(() => freed !== null, 3, 'the busy one is let go');
    K.wait(() => T.game?.kind === 'tug' || (I.ropeShakes ?? 0) > s0 || G.time - t0 > 15, 16);
    const waited = { tug: T.game?.kind === 'tug', byChild: !!T.game?.opts?.byChild, shakes: (I.ropeShakes ?? 0) - s0 };
    note('…one of the two busy for a moment when the rope lands: it waits for them, and they tug (no puppy shake)', waited.tug && waited.shakes === 0, waited.tug ? waited : { waited, dump: C.dump() });
    T.end('test');
  }

  // 2d. the puppy shake when where it would stand is taken (#184's review), built on purpose (2b shows the bug on two
  // seeds of ten only). The one sent is the grown-up T. rex: its personal space holds it the furthest off. (i) A held-still
  // one (it does not make room) at the near end, one standing about (it does) by the far end: it runs to the far end and
  // takes the rope there, at its spot, though how near it came on an earlier trip is left over and the frames are a slow
  // tablet's (1/20 s). (ii) Both ends taken by held-still ones: once it comes no nearer for 2 s it takes the rope from
  // where it stands, long before it would give up (12 s).
  for (const both of [false, true]) {
    C.ready();
    const rex = K.by('trex'), tri = K.by('triceratops'), steg = K.by('stegosaurus'), Vc = rex.pos.constructor;
    const r = C.lay(); K.wait(() => r.phase === 'lie', 30, 'the rope lies');
    const fwd = Math.max(0.2, rex.model.dims.front * rex.model.scale * 0.85);
    const spot = (k) => { const o = r.lie[k].clone().sub(r.pos).setY(0).normalize(); return r.lie[k].clone().setY(0).addScaledVector(o, fwd); };
    const s0 = spot(0), s1 = spot(1);
    tri.stop(); tri.setState('idle'); tri.pos.copy(s0); tri.frozen = true;
    steg.stop(); steg.setState('idle'); steg.idleFor = 30;
    if (both) { steg.pos.copy(s1); steg.frozen = true; } else steg.pos.copy(s1).add(new Vc(0, 0, 1.6));
    rex.stop(); rex.setState('idle'); rex.idleFor = 30; rex.pos.copy(r.lie[0]).add(new Vc(0, 0, -1.2)); G.world.clamp(rex.pos, rex.radius);
    rex._ropeNear = 0.3; rex._ropeNearT = -100; // (left over from an earlier trip)
    const sh0 = I.ropeShakes ?? 0, t0 = G.time, a = I._ropeSolo(r);
    const aimed = a === rex && a.target ? (a.target.distanceTo(s1) < a.target.distanceTo(s0) ? 1 : 0) : null;
    let took = null;
    while (G.time - t0 < 14 && (I.ropeShakes ?? 0) === sh0 && a?.state === 'torope') { const tg = a.target?.clone(); G.step(1 / 20); K.H.clock.t += 50; if ((I.ropeShakes ?? 0) > sh0 && tg) took = +Math.hypot(tg.x - a.pos.x, tg.z - a.pos.z).toFixed(2); }
    const got = { both, sent: a?.data.sp, aimed, shakes: (I.ropeShakes ?? 0) - sh0, after: +(G.time - t0).toFixed(1), took, end: r.hold.indexOf(rex) };
    tri.frozen = false; steg.frozen = false;
    for (let i = 0; i < 80 && a?.state === 'rope'; i++) K.H.step(0.1);
    if (!both) note('…the near end taken by one held still, the far end by one that makes room: the grown-up T. rex runs to the far end and takes the rope at its spot (also on a slow tablet, with an earlier trip left over)',
      got.sent === 'trex' && got.aimed === 1 && got.shakes === 1 && got.end === 1 && got.took !== null && got.took <= 0.4, got);
    else note('…both ends taken by ones held still: once it comes no nearer for 2 s the grown-up T. rex takes the rope from where it stands (at most 2 m off: the rope\'s end comes to its mouth), long before it would give up',
      got.sent === 'trex' && got.shakes === 1 && got.after < 9 && got.took !== null && got.took < 2, got);
  }

  // 3. a tap joins: a tap on one gives its side a big heave (paid as a tap); a tap on the middle knot joins too; on it goes
  {
    C.ready(); C.laid();
    const g = C.start();
    C.toPull(g, 0.5);
    // (tapped the moment a finger reaches it with nothing in the way, aimed and touched in the same step)
    let join = { ok: false, gone: true }; const t0 = G.time;
    K.wait(() => {
      if (!g || g.done) return true;
      const a = g.A, p = g.beat === 'pull' && K.reach(a);
      if (!p) return G.time - t0 > 20;
      const s0 = G.save.stars; K.tap(p);
      join = { ok: true, join: g.log.includes('join'), heave: g.log.includes('heave') && g.heaveBy === a, on: !g.done && T.game === g, stars: G.save.stars - s0, cool: (a.cool.tap ?? 0) > 0, side: 'A' };
      return true;
    }, 21);
    // (how far the knot goes its way: its lowest point in the 1.2 s after the tap, every step)
    let heaved = 9; const tapT = g?.t ?? 0, t1 = G.time;
    K.wait(() => { if (g && g.t - tapT < 1.2) heaved = Math.min(heaved, g.s); return G.time - t1 >= 1.3; }, 2);
    heaved = +heaved.toFixed(2);
    note('…a tap on one: a big heave its way, paid as a tap, and the game goes on', join.ok && join.join && join.heave && join.on && join.stars <= 1 && join.cool && heaved < -0.6, { join, heaved });
    let knot = { ok: false, gone: true }; const t2 = G.time;
    K.wait(() => {
      if (!g || g.done) return true;
      const p = K.H.xy(g.rope.midPos), ray = G._ray(p[0], p[1]), it = I.pick(ray);
      // (the game's own rule: a dinosaur in front of the flat rope takes the touch, Game._down; a puller's body over the knot did, once, #124)
      const shield = it && G._pickActor(ray) && G.pickDist < it.t + 0.5;
      if (g.beat !== 'pull' || it?.kind !== 'tugrope' || shield) return G.time - t2 > 20;
      const joins = () => g.log.filter((s) => s === 'join').length, n0 = joins();
      for (const x of g.players) g.extra.get(x).joinT = -9;
      K.tap(p, 82);
      knot = { ok: true, joins: joins() - n0, on: !g.done };
      return true;
    }, 21);
    note('…a tap on the red knot in the middle joins too', knot.ok && knot.joins === 1 && knot.on, knot);
    const joined = !!g && K.wait(() => g.done, 80);
    note('…and it still ends with both tumbling and cheering, both free', joined && g.log.includes('tumble') && g.log.at(-1) === 'end:done' && C.clear(), C.dump());
  }

  // 3b. a slow press on a player (how a toddler "helps", UX review) joins like a tap; only a stroke that goes on ends the game
  {
    C.ready(); C.laid();
    const g = C.start();
    C.toPull(g, 0.5);
    // (pressed every step, as a finger held on it would)
    let press = { ok: false, gone: true };
    if (g) {
      const a = g.A, t0 = G.time; let last = t0, mid = null;
      K.wait(() => {
        if (g.done && !mid) { press = { ok: false, early: g.log.at(-1), t: G.time - t0 }; return true; }
        a.pet(Math.max(0.001, G.time - last)); last = G.time;
        const t = G.time - t0;
        if (t >= 1.0 && !mid) mid = { on: !g.done && T.game === g, joins: g.log.filter((x) => x === 'join').length };
        if (t >= 2.2) { press = { ok: true, mid, end: g.done ? g.log.at(-1) : 'still on' }; return true; }
        return false;
      }, 3);
    }
    note('…a slow press on a player joins (a heave), it does not end the game; a stroke that goes on does end it, kindly', press.ok && press.mid?.on && press.mid.joins >= 1 && press.end === 'end:pet', press);
    T.end('test');
  }

  // 4. anything he does lets go kindly: food from the pocket, food in his hand, the whistle, a close-up, the night, a present
  {
    const takers = {
      food: (a) => G.useItem(a.spec.likes[0]),
      hand: (a) => G.hold(a.spec.likes[0]),
      whistle: () => G.callAll(),
      closeup: (a) => G.openVisit(a),
      night: () => G.setNight(true),
      present: () => { G.presentFlying = true; },
    };
    const taken = {};
    for (const [name, act] of Object.entries(takers)) {
      C.ready(); C.laid();
      const [a] = C.pair(), g = C.start(), pulling = C.toPull(g, 0.5);
      act(a); const t0 = G.time;
      // (a soft finish has its end beat of a few seconds: the tumble and the cheer; anything else lets go at once)
      const ok = pulling && K.wait(() => (T.game === null && C.clear()) || G.time - t0 > 8, 9) && T.game === null && C.clear();
      taken[name] = ok ? g.log.at(-1) : { stuck: C.dump() };
      G.presentFlying = false; G._clearHeld(); if (G.night) G.setNight(false); if (G.mode === 'visit') G.closeVisit();
      await K.H.untilAsync(() => !G.night && G.mode === 'play', 30);
    }
    const why = { food: 'end:food', hand: 'end:held', whistle: 'end:taken', closeup: 'end:mode', night: 'end:night', present: 'end:present' };
    note('tug of war lets go kindly for food (dropped or in his hand), the whistle, a close-up, the night, a present: both free, the rope down', Object.entries(why).every(([k, v]) => taken[k] === v), taken);
  }

  // 5. they play by themselves while he watches: the director picks tug of war (the rope lies there), and nobody is paid
  {
    C.ready(); C.laid();
    const opt0 = T.options; T.options = function () { return opt0.call(this).filter((o) => o.kind === 'tug'); };
    G.wishes.gap = 100; T.off = false; T.K = 20; T.nextT = 0; const t0 = G.time; K.count();
    let g = null;
    K.wait(() => { if (T.game?.kind === 'tug') g = T.game; return !!g || G.time - t0 > 20; }, 21);
    T.off = true; delete T.options;
    const selfDone = !!g && K.wait(() => g.done, 80);
    const amb = { started: !!g, log: g?.log.join(' '), pays: K.pays.length, stars: K.stars(), xp: K.xp(), clear: C.clear(), lies: C.lies() };
    note('…with the rope lying there they play tug of war by themselves now and then, and watching pays nothing', selfDone && /tumble/.test(amb.log) && amb.pays === 0 && amb.stars === 0 && amb.xp === 0 && amb.clear && amb.lies === true, amb);
  }

  // 6. the toy cap still holds: three toys at most; one too many sends the oldest unused one home, never the rope in a tug
  {
    C.ready();
    C.lay(); C.big().frozen = true; // (the big one does not fetch meanwhile)
    K.wait(() => C.rope()?.phase === 'lie', 30, 'the rope lies on the grass');
    // (frozen, and away from the rope: one frozen where an end of the rope lay kept the other from it, and the tug ended
    // before it began; a park after #210 had the T. rex 0.8 m from an end, and a dinosaur at play is never frozen)
    { const r = C.rope(), b = C.big(), W = G.world.bounds; b.pos.set(-Math.sign(r.pos.x || 1) * W.rx * 0.6, 0, -W.rz * 0.5); }
    const g = C.start(), pulling = C.toPull(g);
    const h0 = I.homed; I.spawnBall(); I.spawnStick();
    K.wait(() => I.sticks[0] && !I.sticks[0].flying, 30, 'the stick lands');
    I.spawnDrum(); const t0 = G.time;
    K.wait(() => I.homed > h0 || G.time - t0 > 6, 7);
    const cap = { pulling, out: I.toysOut().map((t) => t.type).sort().join(' '), homed: I.homed - h0, rope: !!I.ropes[0] && !I.ropes[0].gone, game: !!g && !g.done && T.game === g, log: g?.log.join(' '), why: g?.why };
    C.big().frozen = false;
    note('the toy cap holds with the rope out: one too many, the oldest unused toy goes home, never the rope in a tug', cap.pulling && cap.homed === 1 && cap.out.split(' ').length === 3 && cap.rope && cap.game, cap);
    T.end('test');
  }

  // 7. the rope never lies under a thing or outside the park: dropped by the fence it lies inside; a thing put down on it, it hops aside
  {
    K.quiet();
    const B = G.world.bounds, V = K.V;
    let r = I.spawnRope(new V(B.rx * 1.2, 0, B.rz * 0.9)); r.byChild = false; r.wantPlay = false;
    const fence = K.wait(() => C.rope()?.phase === 'lie', 30, 'the rope by the fence lands') && C.lies();
    r = I.spawnRope(new V(0, 0, 0)); r.byChild = false; r.wantPlay = false;
    K.wait(() => C.rope()?.phase === 'lie', 30, 'the rope in the middle lands');
    const rp = r.pos.clone(), d = G.decor.add('roarrock', new V(r.pos.x, 0, r.pos.z)), on = +d.pos.distanceTo(r.pos).toFixed(2), t0 = G.time;
    const hopped = K.wait(() => (C.rope().pos.distanceTo(rp) > 0.3 && C.lies() === true) || G.time - t0 > 6, 7);
    const hop = hopped && { on, moved: +C.rope().pos.distanceTo(rp).toFixed(2), lies: C.lies() };
    note('the rope lies inside the park, and hops aside when something is put down on it (never stuck under it)', fence === true && !!hop && hop.moved > 0.3 && hop.lies === true, { fence, hop });
    G.decor.load([]);
  }

  // 8. another place in the middle of a tug: the rope is put away, nobody is left holding it, and back home everybody is free
  {
    C.ready();
    C.lay(); if (!G.save.unlocked.includes('beach')) G.save.unlocked.push('beach'); G._openArea('beach', false);
    K.wait(() => C.rope()?.phase === 'lie', 30, 'the rope lies on the grass');
    const old = C.pair(), g = C.start(); C.toPull(g);
    G.goToArea('beach');
    const there = await K.H.untilAsync(() => G.save.area === 'beach' && !G.travelling, 60) && { rope: I.ropes.length, game: T.game, done: !!g?.done, old: old.every((a) => a.removed && !a.script) };
    G.goToArea('valley');
    const home = await K.H.untilAsync(() => G.save.area === 'valley' && !G.travelling, 60) && { clear: C.clear(), free: G.actors.every((a) => a.state !== 'game' && !a.script) };
    note('another place in the middle of a tug: the rope is put away, the game is over, and back home everybody is free', !!there && there.rope === 0 && there.game === null && there.done && there.old && !!home && home.clear && home.free, { there: there && { ...there, game: !!there.game }, home });
    // (back home they greet him with a hop, 0.1–0.6 s after the trip: Game._greet. The wait above ends with the trip
    // (1.12 s of game time, hud.iris), so the next step would start its tug in the middle of that hop: let it pass)
    K.H.step(1); K.wait(() => G.actors.every((a) => !a.emote), 5, 'the greeting after the trip is over');
  }

  // 9. what a reload in the middle of a tug finds: the save has nothing of it (no game, no rope, nothing new), and the park
  // opened from that save has no game and no rope, and everybody is free. (The real page reload stays a browser step.)
  {
    C.ready(); C.laid();
    const k0 = shape(JSON.parse(JSON.stringify(G.save)));
    const g = C.start(); C.toPull(g);
    const mid = { started: !!g, pulling: g?.beat === 'pull' && !g.done && T.game === g, beat: g?.beat ?? null, log: g?.log.slice(-4) ?? null };
    // (what a page that goes away writes: Game's pagehide listener, then what main.js reads on the way back up)
    G.persist(); K.H.win.dispatchEvent(new K.H.win.Event('pagehide'));
    // (nothing new in the save: no key this tug wrote anywhere, no top key and nothing in a dinosaur's entry that a tug
    // before it wrote: the step runs after eight others, and one key written by the first tug would be there already)
    const now = shape(JSON.parse(JSON.stringify(G.save)));
    const keys = same(now, k0) && same(new Set(Object.keys(G.save)), open0.top) && same(shape(G.save.dinos), open0.dinos);
    const added = [...newIn(now, k0), ...newIn(new Set(Object.keys(G.save)), open0.top), ...newIn(shape(G.save.dinos), open0.dinos)];
    const saved = S.loadSave();
    C = await park(saved); ({ K, G, T, I } = C);
    const re = { game: T.game, inGame: G.actors.filter((a) => ['game', 'rope', 'torope'].includes(a.state) || a.script).length, rope: I.ropes.length, dinos: G.actors.length };
    note('what a reload in the middle of a tug finds (they really pull when the page goes): no game, no rope, everybody free, and nothing new in the save', mid.pulling && keys && !!saved && re.game === null && re.inGame === 0 && re.rope === 0 && re.dinos === 3, { mid, keys, added, saved: !!saved, re: { ...re, game: !!re.game } });
  }

  // 10. growing up in the middle of a tug (on the park the reload opened): the game makes way at once, the show is the kid's
  {
    C.ready(); C.laid();
    const [a, b] = C.pair(), k = a.stage === 1 ? a : b; k.data.xp = 79.5;
    const g = T.start('tug', [a, b], { pull: 30 }); C.toPull(g);
    const t0 = G.time; G.reward(k, 'test', 5, 0);
    const grew = K.wait(() => (g?.done && G.growShow?.actor === k) || G.time - t0 > 8, 9) && { end: g.log.at(-1), show: G.growShow?.actor === k, rope: !C.rope()?.user };
    note('growing up in the middle of a tug: the game makes way, the rope is let go, the show starts', !!grew && /^end:(grow|show|stage)$/.test(grew.end) && grew.show && grew.rope, grew || C.dump());
    await K.H.untilAsync(() => !G.growShow && G.mode === 'play', 120);
  }
}

const list = seeds(3);
for (seed of list) {
  const e0 = errors.length;
  try { await steps(); } catch (e) { note('every step ran to its end', false, String(e.stack).split('\n').slice(0, 4).join(' < ')); continue; }
  note('every step ran to its end, with no error from the game', errors.length === e0, errors.slice(e0, e0 + 3));
}
for (const [name, rs] of results) {
  if (process.env.V) for (const r of rs) console.log(`      seed ${r.seed}: ${JSON.stringify(r.info)?.slice(0, 600)}`); // (V=1: what each step saw, also when it passed)
  check(`${name} (${rs.length === list.length ? `${rs.length} seeds` : `${rs.length} of ${list.length} seeds`})`, rs.length === list.length && rs.every((r) => r.ok), rs.filter((r) => !r.ok).slice(0, 2));
}
process.exit(process.exitCode ?? 0); // (the trip's iris leaves a 3 s page timer: no need to wait for it)
