// The seesaw (December 2026, world/seesaw.js and GAMES.seesaw in dino/together.js), in node (ported from the browser's
// tools/smoke-seesaw.mjs, #184 step 4): a pair of about the same size rides it (and it pays once), one alone rides it with
// him as the other rider (his taps on the empty end push it), a tap on a rider is a big push, the toy cap counts it (and
// never sends it home while it is ridden), the night, a close-up and the whistle take the riders off kindly, a wish for it
// is paid once, and a rider's feet never sink into the grass as it rocks (the skinned feet, measured on the mesh).
// The park is dev/scenarios.json "seesaw": a grown-up Triceratops and Stegosaurus (a pair) and a grown-up Brachiosaurus
// (nobody its size). Every step runs on each seed's own park, in the browser module's order; each check line covers all
// seeds (SEEDS=10 for ten).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { playKit, seeds } from './lib-play.mjs';
hushConsole();
const errors = [];
{ const e0 = console.error; console.error = (...x) => { errors.push(String(x[0]).slice(0, 200)); e0(...x); }; }

const results = new Map(); // check name → [{ seed, ok, info }]
let seed = 0;
const note = (name, ok, info) => { if (!results.has(name)) results.set(name, []); results.get(name).push({ seed, ok: !!ok, info }); };
let seesawSimilar = null;

/** The seesaw's own helpers and recorders on a kit (a park). */
function seesawKit(K) {
  const { G, T, I, V, H } = K;
  const C = { K, G, T, I };
  let from = 0; // (the seesaw game: the last one started since the last quiet)
  C.feet = {}; C.tub = [0, 0]; C.calls = null;
  C.reset = () => { from = K.games.length; };
  C.quiet = (keepToys = false) => { K.quiet({ keepToys }); C.reset(); C.feet = {}; };
  C.g = () => K.games.slice(from).reverse().find((g) => g.kind === 'seesaw') ?? null;
  C.ss = () => I.seesaws[0] ?? null;
  C.side = (g) => g.sides.get(g.players[0]);
  // a point on the screen where the game gives the touch to the seesaw's empty tub i (the game's own rule: Game._down)
  C.reachTub = (i) => {
    const s = C.ss(), c = s.tubAt(i, new V()), r = s.D.tubs[i].r;
    for (const [dx, dy, dz] of [[0, 0.3, 0], [0, 0.1, r * 0.8], [0, 0.5, 0], [r * 0.5, 0.2, 0], [-r * 0.5, 0.2, 0], [0, 0.2, -r * 0.5]]) {
      const p = H.xy(new V(c.x + dx, c.y - s.D.tubs[i].h * 0.3 + dy, c.z + dz));
      const ray = G._ray(p[0], p[1]), it = I.pick(ray); if (it?.item !== s) continue;
      if (G._pickActor(ray) && G.pickDist < it.t) continue;
      return p;
    }
    return null;
  };
  C.reachActor = (a) => { const c = a.centre(new V()); for (const dy of [0, 0.3, -0.2, 0.6]) { const p = H.xy(c.clone().setY(c.y + dy)); if (G._pickActor(G._ray(p[0], p[1])) === a) return p; } return null; };
  C.riders = () => { const s = C.ss(); return s ? s.ride.map((r) => r && r.a.data.sp) : null; };
  C.offAll = (...sp) => sp.every((x) => { const a = K.by(x); return !a.perch && a.state !== 'game' && !a.script; });
  C.dump = () => { const g = C.g(), s = C.ss(), f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)];
    return { game: g && { kind: g.kind, beat: g.beat, t: +g.t.toFixed(1), done: g.done, log: g.log.join(' '), players: g.players.map((a) => a.data.sp) }, mode: G.mode,
      ss: s && { gone: s.gone, phase: s.phase, e: +s.e.toFixed(2), riders: C.riders(), user: !!s.user, waitT: s.waitT, pos: f(s.pos), rides: s.rides ?? 0 },
      actors: G.actors.map((a) => [a.data.sp, a.stage, a.state, !!a.script, !!a.perch, a.frozen, a.asleep, f(a.pos)]), pays: K.pays, feet: C.feet }; };
  // a recorder after every step of the toys: how high each tub went, how deep a seated rider's feet are under the grass
  // (the lowest vertex of its hind feet on the skinned mesh), and in the whistle step each rider's state and way
  const feetOf = new Map();
  const footVerts = (a) => {
    if (feetOf.has(a)) return feetOf.get(a);
    const m = a.model, ids = new Set();
    for (const L of m.legs) if (L.kind !== 'fore') L.footBone.traverse((b) => { const k = m.bones.indexOf(b); if (k >= 0) ids.add(k); });
    const geo = m.mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, out = [];
    for (let i = 0; i < geo.attributes.position.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > bw) { bw = x; best = si.getComponent(i, k); } } if (ids.has(best)) out.push(i); }
    feetOf.set(a, out); return out;
  };
  const w = new V(); let n = 0;
  const u0 = I.update.bind(I);
  I.update = (dt) => {
    u0(dt);
    if (C.calls) for (const a of G.actors) if (!a.frozen) {
      const c = C.calls[a.data.sp] ??= { called: false, way: false, perchedCalled: false, arrived: false };
      if (a.state === 'called') { c.called = true; if (a.target) c.way = true; if (a.perch && !a.perch.off) c.perchedCalled = true; } else if (c.called) c.arrived = true;
    }
    const s = I.seesaws[0]; if (!s || s.gone) return;
    for (let i = 0; i < 2; i++) C.tub[i] = Math.max(C.tub[i], s.tubAt(i, w).y);
    if (++n % 3) return;
    for (const r of s.ride) {
      if (!r || r.on) continue;
      const a = r.a, m = a.model; m.group.updateMatrixWorld(true); m.mesh.skeleton?.update?.();
      let lo = 1e9; for (const i of footVerts(a)) { m.mesh.getVertexPosition(i, w); w.applyMatrix4(m.mesh.matrixWorld); lo = Math.min(lo, w.y); }
      C.feet[a.data.sp] = Math.min(C.feet[a.data.sp] ?? 1e9, +lo.toFixed(3));
    }
  };
  return C;
}

async function steps() {
  const H = await makeGame({ scenario: 'seesaw', seed });
  if (!seesawSimilar) seesawSimilar = (await import(new URL('../../src/dino/together.js', import.meta.url).href)).seesawSimilar;
  const K = await playKit(H, seed, ['seesaw']), C = seesawKit(K), { G, T, I } = K, by = K.by;
  K.wait(() => G.mode === 'play' && G.actors.every((a) => !a.frozen), 30, 'the park opens');
  const pairs = [seesawSimilar(by('triceratops'), by('stegosaurus')), seesawSimilar(by('brachiosaurus'), by('triceratops')), seesawSimilar(by('brachiosaurus'), by('stegosaurus'))];
  note('the park: the Triceratops and the Stegosaurus are a seesaw pair', pairs[0], pairs); // (the Brachiosaurus rides alone in these steps: the others stand still)

  // 1. he takes the seesaw out of the toy box: the pair rides it (three rides at least), both end free and idle, and it pays
  // once; their feet never sink more than 3 cm into the grass as it rocks
  {
    C.quiet();
    K.wait(() => K.free('triceratops', 'stegosaurus'), 30, 'the pair is free');
    K.only('triceratops', 'stegosaurus'); G.useItem('seesaw');
    const rode = K.wait(() => C.g()?.done, 120);
    K.wait(() => C.offAll('triceratops', 'stegosaurus'), 20, 'the pair hops off');
    const g = C.g(), A = ['triceratops', 'stegosaurus'].map(by);
    const pair = { rides: g?.log.filter((x) => x === 'ride').length ?? 0, players: g?.players.map((a) => a.data.sp).sort().join(' '), free: A.every((a) => T.free(a) || a.state === 'idle'), idle: A.map((a) => a.state),
      perch: A.some((a) => a.perch), pays: K.pays.filter((p) => p[1] !== 'tap'), stars: K.stars(), feet: C.feet, riders: C.riders() };
    note('the seesaw from the toy box: the pair rides it (3+ rides), both end free and idle, and it pays once',
      rode && pair.rides >= 3 && pair.players === 'stegosaurus triceratops' && pair.free && !pair.perch && pair.pays.length === 1 && pair.stars === 1 && !pair.riders.some(Boolean), rode ? pair : { pair, dump: C.dump() });
    note('…their feet never sink more than 3 cm into the grass as it rocks', Object.keys(pair.feet).length === 2 && Object.values(pair.feet).every((y) => y > -0.03), pair.feet);
  }

  // 2. one alone (nobody its size): his tap on the seesaw brings the Brachiosaurus, it sits at the low end, and his taps on
  // the empty end lift it (the first one he caused pays, the next five nothing); a mashing hand: every tap answered
  let sat = false;
  {
    C.quiet(true); K.only('brachiosaurus'); const t0 = G.time;
    K.wait(() => K.free('brachiosaurus') && C.ss()?.landed && !C.ss().moving, 30, 'the seesaw stands still, the Brachiosaurus free');
    K.wait(() => G.time - t0 > 31, 32); // (more than 30 s since the last pay: the next ride he causes pays again)
    K.count(); C.reset();
    // (found and tapped in the same step: a step in between let the Brachiosaurus walk in front of the spot, #60)
    let p0 = null; for (const i of [0, 1]) { const p = C.reachTub(i); if (p) { K.tap(p); p0 = p; break; } }
    sat = !!p0 && K.wait(() => { const g = C.g(); return g && !g.done && g.beat === 'wait'; }, 60);
    const lifts = [], payAfter = [];
    for (let k = 0; sat && k < 6; k++) {
      K.wait(() => { const g = C.g(), s = C.ss(); return !g || g.done || (!s.moving && s.lowSide() === C.side(g)); }, 20);
      C.tub = [-1e9, -1e9];
      const lo = C.ss().tubAt(C.side(C.g())).y;
      const g = C.g(), p = C.reachTub(1 - C.side(g)); let tp = 0;
      if (p) { tp = G.time; K.tap(p); } else { lifts.push('no reach'); break; }
      K.wait(() => !g || g.done || (G.time - tp > 0.7 && !C.ss().moving), 20);
      lifts.push(+(C.tub[C.side(g)] - lo).toFixed(2));
      payAfter.push(K.pays.filter((x) => x[1] !== 'tap').length);
    }
    const taps0 = I.seesawTaps ?? 0;
    let mashP = null; { const g = C.g(); mashP = g && !g.done ? C.reachTub(1 - C.side(g)) : null; if (mashP) for (let i = 0; i < 10; i++) K.tap([mashP[0] + (i % 3) * 6, mashP[1] + (i % 2) * 5], 70 + i); } // (in the same step)
    const g = C.g(), solo = { log: g?.log.join(','), players: g?.players.map((a) => a.data.sp), pays: K.pays, stars: K.stars(), taps: (I.seesawTaps ?? 0) - taps0 };
    note('alone: a tap on the seesaw brings the Brachiosaurus to the low end, his taps on the empty end lift it (0.2 m+), the first pays, the next five nothing',
      sat && lifts.length === 6 && lifts.every((h) => h > 0.2) && payAfter[0] === 1 && payAfter.every((x) => x === 1) && solo.stars === 1 && solo.players?.[0] === 'brachiosaurus', { p0, lifts, payAfter, solo, ...(sat ? {} : { dump: C.dump() }) });
    note('…a mashing hand (ten taps at once) on it: every tap answered, nothing breaks', !!mashP && solo.taps === 10, { mashP, solo });
  }

  // 3. a tap on the rider: a big push (up it goes), paid as a tap
  {
    K.wait(() => { const g = C.g(), s = C.ss(); return !g || g.done || (!s.moving && s.lowSide() === C.side(g)); }, 20);
    const g = C.g(), rp = g && !g.done ? C.reachActor(g.players[0]) : null; let n0 = 0; // (aimed and tapped in the same step)
    if (rp) { K.pays.length = 0; n0 = g.log.filter((x) => x === 'push').length; by('brachiosaurus').cool.tap = 0; K.tap(rp); }
    const pushed = !!rp && K.wait(() => !!g && g.log.filter((x) => x === 'push').length > n0 && C.ss().lowSide() !== C.side(g), 10);
    const tapPay = K.pays.map((p) => p.join(':'));
    note('…a tap on the rider is a big push: up it goes, and it is paid as a tap', pushed && tapPay.some((p) => p.startsWith('brachiosaurus:tap')), pushed ? tapPay : { tapPay, dump: C.dump() });
    const ended = K.wait(() => { const x = C.g(); return !x || x.done; }, 120) && K.wait(() => C.offAll('brachiosaurus'), 20);
    note('…with no more taps the lone rider hops off by itself, free', sat && ended, ended ? '' : C.dump());
  }

  // 4. the toy cap: a third big standing toy sends the one untouched longest home (the seesaw, lying idle), and never the
  // seesaw while somebody rides it (then the other one goes)
  {
    C.quiet(true); K.only();
    C.ss().idle = 999; let h0 = I.homed;
    G.useItem('trampoline'); I.tramps[0].idle = 5; G.useItem('drum');
    K.wait(() => I.homed > h0, 20, 'a toy goes home');
    const cap1 = { homed: I.homed - h0, out: I.toysOut().map((t) => t.type).sort().join(' ') };
    note('the toy cap counts the seesaw: a third big standing toy sends it home when it lay untouched longest', cap1.homed === 1 && !cap1.out.includes('seesaw'), cap1);
    C.quiet(); K.only('brachiosaurus'); I.spawnSeesaw(null, null).wantPlay = null;
    K.wait(() => C.ss()?.landed && K.free('brachiosaurus'), 30, 'the seesaw lands, the Brachiosaurus free');
    T.soloSeesaw(C.ss(), by('brachiosaurus'));
    const riding = K.wait(() => { const g = C.g(); return g && !g.done && g.beat === 'wait'; }, 60);
    // (straight into the park: a toy from the pocket would end the ride first, as it ends every game, Game.useItem)
    C.ss().idle = 999; h0 = I.homed; I.spawnTrampoline(); I.tramps[0].idle = 5; I.spawnDrum();
    K.wait(() => I.homed > h0, 20, 'a toy goes home');
    const cap2 = { homed: I.homed - h0, out: I.toysOut().map((t) => t.type).sort().join(' '), riders: C.riders() };
    note('…and never the seesaw while it is ridden: the other one goes home', riding && cap2.homed === 1 && cap2.out.includes('seesaw') && cap2.riders.includes('brachiosaurus'), riding ? cap2 : { cap2, dump: C.dump() });
    T.end('test');
    K.wait(() => C.offAll('brachiosaurus'), 20, 'the Brachiosaurus hops off');
  }

  // 5. a close-up mid-ride, and the whistle mid-ride: both riders hop off (kindly: off forward onto the grass, nobody left in a tub)
  for (const what of ['close-up', 'whistle']) {
    C.quiet(true); K.only('triceratops', 'stegosaurus');
    K.wait(() => K.free('triceratops', 'stegosaurus') && C.ss()?.landed && !C.ss().moving, 30, 'the seesaw stands still, the pair free');
    T.childSeesaw(C.ss(), null);
    const mid = K.wait(() => { const g = C.g(); return g && !g.done && g.beat === 'ride' && C.riders().every(Boolean); }, 60);
    if (what === 'close-up') G.openVisit(by('triceratops')); else { C.calls = {}; G.callAll(); }
    const tp = G.time;
    const off = mid && K.wait(() => C.riders().every((r) => !r) && ['triceratops', 'stegosaurus'].every((s) => { const a = by(s); return !a.perch || a.perch.off; }) && C.g()?.done, 10);
    const r = { dt: +(G.time - tp).toFixed(2), riders: C.riders(), states: ['triceratops', 'stegosaurus'].map((s) => by(s).state) };
    note(`a ${what} mid-ride: both riders hop off at once, and the ride ends`, off && r.dt < 2, off ? r : { r, dump: C.dump() });
    if (what === 'whistle') { // (and they come when called: the hop off never undoes the call)
      const came = off && K.wait(() => ['triceratops', 'stegosaurus'].every((s) => C.calls[s]?.arrived), 30);
      const calls = C.calls; C.calls = null;
      note('…the whistle: both riders come when called (off the seesaw, on their way, and there)', came && ['triceratops', 'stegosaurus'].every((k) => calls[k]?.called && calls[k].way && calls[k].arrived), calls);
    }
    if (what === 'close-up') { G.closeVisit(); await H.untilAsync(() => G.mode === 'play', 20); }
  }

  // 6. a wish for the seesaw: the one that wished for it rides it, and one star is paid in all (the wish's)
  {
    C.quiet(); K.only('triceratops', 'stegosaurus');
    K.wait(() => K.free('triceratops', 'stegosaurus'), 30, 'the pair is free');
    const ww = G.wishes.start(by('stegosaurus'), 'play', 'seesaw'); K.count(); C.reset(); G.useItem('seesaw');
    const wrode = K.wait(() => C.g()?.done, 120);
    const wish = { started: !!ww, given: ww?.given, open: G.wishes.list.includes(ww), players: C.g()?.players.map((a) => a.data.sp), pays: K.pays.filter((p) => p[1] !== 'tap').map((p) => p.join(':')), stars: K.stars() };
    note('a wish for the seesaw: the one that wished for it rides it, and one star is paid in all (the wish\'s)',
      wrode && wish.given && !wish.open && wish.players?.includes('stegosaurus') && wish.stars === 1 && wish.pays.length === 1 && wish.pays[0].startsWith('stegosaurus:wish'), wrode ? wish : { wish, dump: C.dump() });
  }

  // 7. the night mid-ride: both hop off (and the seesaw is put away with the other toys)
  {
    C.quiet(); K.only('triceratops', 'stegosaurus'); I.spawnSeesaw(null, null).wantPlay = null;
    K.wait(() => K.free('triceratops', 'stegosaurus') && C.ss()?.landed && !C.ss().moving, 30, 'the seesaw stands still, the pair free');
    T.childSeesaw(C.ss(), null);
    const mid = K.wait(() => { const g = C.g(); return g && !g.done && g.beat === 'ride' && C.riders().every(Boolean); }, 60);
    G.setNight(true);
    const nightOff = mid && K.wait(() => ['triceratops', 'stegosaurus'].every((s) => !by(s).perch) && C.g()?.done && !I.seesaws.length, 15);
    note('the night mid-ride: both riders hop off, the ride ends and the seesaw is put away', nightOff, nightOff ? '' : C.dump());
    G.setNight(false);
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
process.exit(process.exitCode ?? 0);
