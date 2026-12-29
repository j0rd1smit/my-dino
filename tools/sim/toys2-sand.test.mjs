// The sandpit, the toy cap and the toy wishes (was the browser module tools/smoke-toys2.mjs, #184): ten taps in a second
// all get sand, one find, somebody digs, it pays once; the Ankylosaurus's sand bath (clean, and a tap on it is the toy's);
// a decoration put on it, it hops aside; at night a tap is a soft puff only; a fourth toy sends the oldest unused one
// home; and the toy wishes (every toy can be wished for, never one lying in the park, and taking it out of the pocket
// fulfils it; the one that wished for the big ball or the rope plays with it, one star in all). The park is
// dev/scenarios.json "play-together" (a grown-up T. rex, a Triceratops kid and a Stegosaurus baby); every seed plays the
// whole row in one park, as the browser did. Fingers are aimed and go down in the same step.
import { makeGame, hushConsole } from './harness.mjs';
import { toyGame } from './lib-toys.mjs';
import { check } from './t.mjs';
hushConsole();
const { TOY_IDS } = await import('../../src/world/items.js');
const SEEDS = +process.env.SEEDS || 10;
const rows = new Map(); // check name → { n, bad }
const note = (name, ok, info) => { const r = rows.get(name) ?? { n: 0, bad: [] }; rows.set(name, r); r.n++; if (!ok) r.bad.push(info); };

for (let seed = 1; seed <= SEEDS; seed++) {
  const { G, step, until, K } = await toyGame(makeGame, { scenario: 'play-together', seed, toys: ['bigball', 'sandpit'] });
  const I = G.items, T = G.together, W = G.wishes, by = K.by;
  const free = (...sp) => sp.every((s) => T.free(by(s)));
  const ball = () => I.bigballs[0] ?? null, pit = () => I.sandpits[0] ?? null;
  const play = () => K.pays.filter((p) => p[1] === 'play').length;
  // 4. the sandpit: ten taps within one second of the game (a mashing hand): every tap gets sand, at most one find in 1.5 s,
  // somebody comes to dig, and it pays once
  K.quiet();
  until(() => free('trex', 'triceratops', 'stegosaurus'), 30);
  { const s = I.spawnSand(K.open()); s.wantDig = false; s.byChild = false; }
  until(() => pit()?.phase === 'lie', 30);
  K.pays.length = 0; K.stars0 = G.save.stars;
  const d0 = I.digs ?? 0, n0 = I.sandTaps ?? 0;
  const mash = { ok: until(() => !!K.reach(pit(), 0.5), 30) };
  if (mash.ok) {
    const s = pit(), tm = G.time, finds = [], f0 = I._find.bind(I);
    I._find = (...x) => { finds.push(G.time); return f0(...x); };
    for (let n = 0; n < 10;) {
      const p = K.reach(s, 0.5); if (!p) { step(1 / 60); continue; } // (somebody in front of it this moment: the next frame)
      K.tap(p, 100 + n); n++;
      while (G.time - tm < 0.1 * n) step(1 / 60);
    }
    delete I._find;
    Object.assign(mash, { span: +(G.time - tm).toFixed(2), finds });
  }
  const dug = mash.ok && until(() => (I.digs ?? 0) > d0, 30);
  const digDone = dug && until(() => !pit().diggers.length, 15);
  const sand = { taps: (I.sandTaps ?? 0) - n0, digs: (I.digs ?? 0) - d0, pays: play(), stars: G.save.stars - K.stars0, free: pit().diggers.length === 0 && G.actors.every((a) => a.state !== 'dig' && a.state !== 'tosand') };
  const gaps = (mash.finds ?? []).slice(1).map((t, i) => t - mash.finds[i]);
  note('the sandpit: ten taps in a second all get sand, at most one find per 1.5 s, somebody comes and digs, and it pays once',
    mash.ok && mash.span < 1.5 && sand.taps === 10 && mash.finds.length === 1 && gaps.every((x) => x >= 1.5) && sand.digs >= 1 && sand.pays === 1 && sand.stars === 1 && digDone && sand.free,
    { seed, mash, sand, dump: sand.digs ? '' : K.dump() });

  // 5. the Ankylosaurus may take a sand bath in it (its wallow), and comes out clean (no mud)
  K.quiet().only('triceratops'); // (the others at the back: one standing in front of it all through the bath left no spot for the tap, seed 18)
  { const s = I.spawnSand(K.open()); s.wantDig = false; s.byChild = false; I.sandBath = true; }
  until(() => pit()?.phase === 'lie', 30);
  // (the play-together park has no Ankylosaurus: one is made to stand in for it by its species name only for this step)
  const bath = (() => {
    const a = by('triceratops'), sp = a.data.sp; a.data.sp = 'ankylosaurus';
    const s = pit(), tb = G.time, M = G.mud, d0m = M.dirty.bind(M);
    let saw = false, side = 9, sunk = 0, tapped = null, wig = false, dirtied = 0;
    M.dirty = (x, ...r) => { if (x === a) dirtied++; return d0m(x, ...r); }; // (the mud's own door: never opened by sand)
    const done = (r) => { a.data.sp = sp; delete M.dirty; return r; };
    if (!I._sandSend(s, a)) return done({ ok: false });
    while (s.diggers.includes(a) && G.time - tb <= 30) {
      if (a.dig?.bath && a.state === 'dig') {
        saw = true; const cam = G.camera.position, toCam = Math.atan2(cam.x - s.pos.x, cam.z - s.pos.z);
        if (a.dig.F?.t > 0.5 && a.dig.F.t < 4) { side = Math.min(side, 1 - Math.abs(Math.sin(a.heading - toCam))); sunk = Math.min(sunk, a.hopY); }
        if (a.dig.wig > 0) wig = true;
        // one tap, once 1.2 s of the bath have gone, where a finger reaches it (the game's own picking says it is this one)
        if (!tapped && a.dig.F?.t > 1.2) { const p = K.reachActor(a), n1 = I.sandTaps ?? 0; if (p) { K.tap(p); tapped = { sand: (I.sandTaps ?? 0) - n1, wig: a.dig.wig > 0, sel: G.mode }; } }
      }
      step(1 / 60);
    }
    return done({ ok: true, saw, dirtied, mud: !!a.mud, side: +side.toFixed(2), sunk: +sunk.toFixed(2), tapped, wig, state: a.state, t: +(G.time - tb).toFixed(1) });
  })();
  note('…an Ankylosaurus takes a sand bath in it (its wallow): across the picture, sunk in the sand, and it comes out clean (never muddied)', bath.ok && bath.saw && bath.dirtied === 0 && !bath.mud && bath.side < 0.3 && bath.sunk < -0.05, { seed, bath });
  note('…a tap on the bathing Ankylosaurus throws sand and it wiggles (the toy answers, it is not picked)', bath.ok && bath.tapped?.sand === 1 && bath.tapped.wig && bath.tapped.sel === 'play', { seed, bath });

  // 6. the sandpit never lies under a thing: a decoration put down on it, it hops aside
  K.quiet();
  { const s = I.spawnSand(K.open()); s.wantDig = false; s.byChild = false; }
  until(() => pit()?.phase === 'lie', 30);
  const sp0 = pit().pos.clone();
  G.decor.add('roarrock', sp0.clone().setY(0));
  const hopped = until(() => pit().pos.distanceTo(sp0) > 0.3 && pit().phase === 'lie' && !pit()._under(), 8);
  const hop = { hopped, moved: +pit().pos.distanceTo(sp0).toFixed(2), under: pit()._under(), phase: pit().phase };
  note('…a decoration put down on the sandpit: it hops aside (never stuck under it)', hop.hopped && hop.moved > 0.3 && !hop.under, { seed, hop });
  G.decor.load([]);

  // 7. at night the sandpit stays, and a tap on it is a soft puff only: nobody comes, nothing turns up, nothing is paid
  K.quiet();
  { const s = I.spawnSand(K.open()); s.wantDig = false; s.byChild = false; }
  until(() => pit()?.phase === 'lie', 30);
  G.setNight(true);
  until(() => G.night, 30);
  K.pays.length = 0;
  const nd0 = I.digs ?? 0, nf0 = I.found ?? 0, nn0 = I.sandTaps ?? 0;
  const nightTap = { ok: !!pit() && until(() => !!K.reach(pit(), 0.5), 20) };
  if (nightTap.ok) { const p = K.reach(pit(), 0.5); K.tap(p); K.tap(p, 92); }
  step(3);
  const night = { taps: (I.sandTaps ?? 0) - nn0, digs: (I.digs ?? 0) - nd0, found: (I.found ?? 0) - nf0, pays: K.pays.length, coming: G.actors.some((a) => a.state === 'tosand' || a.state === 'dig'), still: !!pit() && !pit().gone };
  G.setNight(false);
  until(() => !G.night && G.mode === 'play', 30);
  note('at night a tap on the sandpit is a soft puff only: nobody comes, nothing turns up, nothing is paid', nightTap.ok && night.still && night.taps === 2 && night.digs === 0 && night.found === 0 && night.pays === 0 && !night.coming, { seed, nightTap, night });

  // 8. the toy cap holds with the new toys: three at most; a fourth sends the oldest unused one home
  K.quiet();
  G.actors.forEach((a) => (a.frozen = true)); // (nobody plays with them meanwhile)
  const h0 = I.homed;
  { const b = I.spawnBigBall(K.open()); b.wantPlay = null; const s = I.spawnSand(K.open()); s.wantDig = false; I.spawnStick(); }
  until(() => I.sticks[0] && !I.sticks[0].flying && pit().phase === 'lie' && ball().landed, 30);
  // (the big ball and the sandpit at rest, one of them left untouched longer, by the seed; the stick just landed)
  // a stick that has come to rest is not in use (it kept the speed it landed with, so Items._inUse counted it as
  // rolling for good and the toy cap never sent it home: found by this port, #184)
  until(() => I.sticks[0] && !I.sticks[0].flying, 10); { const t0 = G.time; until(() => G.time > t0 + 0.5, 2); }
  const st = I.sticks[0];
  note('a stick that has come to rest is not in use any more: no speed left, so the toy cap can send it home',
    !!st && !st.flying && st.vel.length() === 0 && !I._inUse(st), { seed, flying: st?.flying, vel: st && +st.vel.length().toFixed(3), inUse: st && I._inUse(st) });
  const rested = until(() => ball().idle > 1 && pit().idle > 1 && !I._inUse(ball()) && !I._inUse(pit()), 20); // (the ball settled: still for a second)
  const older = seed % 2 ? ball() : pit();
  ball().idle = pit().idle = 10; older.idle = 25;
  const home = [], hb = I.goHome.bind(I);
  I.goHome = (t) => { const rest = I.toysOut().filter((x) => x !== I.newest && x !== t && !I._inUse(x)); home.push({ type: t.type, idle: +t.idle.toFixed(1), oldest: rest.every((x) => x.idle <= t.idle), others: rest.map((x) => x.type + ':' + x.idle.toFixed(1)) }); return hb(t); };
  { // (the drum lands well away from both: one it lands against is touched again)
    let best = null, bd = -1;
    for (let i = -4; i <= 4; i++) for (let k = -3; k <= 3; k++) { const q = K.at(i / 5, k / 4), d = Math.min(...I.toysOut().map((t) => Math.hypot(q.x - t.pos.x, q.z - t.pos.z))); if (d > bd) { bd = d; best = q; } }
    I.spawnDrum(best);
  }
  until(() => I.homed > h0, 8);
  delete I.goHome;
  const cap = { out: I.toysOut().map((t) => t.type).sort().join(' '), homed: I.homed - h0, home };
  G.actors.forEach((a) => (a.frozen = false));
  note('the toy cap holds with the big ball and the sandpit: a fourth toy sends the one left untouched longest home',
    rested && cap.homed === 1 && cap.out.split(' ').length === 3 && cap.out.includes('drum') && cap.home.length === 1 && cap.home[0].type === older.type && cap.home[0].oldest && !cap.out.includes(cap.home[0].type), { seed, rested, older: older.type, cap });

  // 9. wishes: a dinosaur never wishes for a toy lying in the park; every toy can be wished for, and taking it out of the
  // pocket fulfils the wish (the big ball: and the wish is paid). Every toy is in the box for this step.
  TOY_IDS.forEach((u) => G.save.unlocked.includes(u) || G.save.unlocked.push(u));
  K.quiet();
  { const b = I.spawnBigBall(K.open()); b.wantPlay = null; b.byChild = false; }
  until(() => ball().landed, 30);
  const lying = (() => {
    const a = by('stegosaurus'), seen = new Set();
    for (let i = 0; i < 200; i++) { const w = W.start(a, 'play'); if (w) { seen.add(w.item); W._end(w, false, true); } }
    const w = W.start(a, 'play', 'bigball'), asked = w?.item ?? null; if (w) W._end(w, false, true);
    return { seen: [...seen].sort(), asked, owned: G.toysOwned.length };
  })();
  note('a dinosaur never wishes for a toy that lies in the park (the big ball is out: no wish for it)', !lying.seen.includes('bigball') && lying.seen.length === lying.owned - 1 && lying.seen.includes('sandpit'), { seed, lying });
  const every = {};
  K.dry = true; // (paid, recorded, nobody grows in between)
  for (const id of G.toysOwned) {
    K.quiet(); const a = by('stegosaurus'), w = W.start(a, 'play', id);
    if (!w) { every[id] = 'no wish'; continue; }
    G.useItem(id); const there = ['bubbles', 'music'].includes(id) || I.isOut(id); // (bubbles and music are a moment, not a thing)
    if (W.list.includes(w)) W.update(7.5); // (a toy he brought: the wish pays within 7 s)
    const paid = K.pays.some((p) => p[0] === 'stegosaurus' && p[1] === 'wish');
    every[id] = (paid ? 'paid' : W.list.includes(w) ? 'open' : 'ended unpaid') + (there ? '' : ' not out');
  }
  K.dry = false; K.quiet();
  note('…every toy in the box can be wished for, and taking it out of the pocket puts it in the park and pays the wish', Object.values(every).length === TOY_IDS.length && Object.values(every).every((v) => v === 'paid'), { seed, every });
  until(() => free('stegosaurus'), 30);
  // (with all three free: the one that wished for it is the one that plays with it, and one star is paid in all: the wish's)
  for (const id of ['bigball', 'tugrope']) {
    T.end('test'); K.quiet();
    until(() => free('trex', 'triceratops', 'stegosaurus'), 30);
    const a = by('stegosaurus'), ww = W.start(a, 'play', id);
    K.pays.length = 0; K.stars0 = G.save.stars;
    let wp = false;
    G.useItem(id);
    const played = !!ww && until(() => { const tg = T.game; if ((tg && !tg.done && tg.players.includes(a)) || ['ballplay', 'torope', 'rope'].includes(a.state)) wp = true; return wp; }, 20);
    const ended = played && until(() => { const tg = T.game; return (!tg || tg.done) && !G.actors.some((x) => ['ballplay', 'torope', 'rope'].includes(x.state)); }, 60);
    const w = { given: ww?.given, open: W.list.includes(ww), pays: K.pays.map((p) => p.join(':')), stars: G.save.stars - K.stars0 };
    note(`…a wish for the ${id === 'bigball' ? 'big ball' : 'tug rope'}: the one that wished for it plays with it, and one star is paid in all (the wish's)`,
      played && ended && w.given && !w.open && w.stars === 1 && w.pays.length === 1 && w.pays[0].startsWith('stegosaurus:wish'), { seed, w, dump: played ? '' : K.dump() });
  }
}
for (const [name, r] of rows) check(`${name} (${r.n} seeds)`, r.n === SEEDS && !r.bad.length, { bad: r.bad.slice(0, 2) });
