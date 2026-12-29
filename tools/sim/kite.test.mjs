// The kite (#107) in node: the browser's kite section (tools/smoke.mjs `section('kite')`), on the scenario that owns
// everything, on several seeds. Brought: a dinosaur runs a loop with it high on its string and puts it down, paid once;
// by itself: a flight that pays nothing (the browser step failed once in the full suite: #202); a dinosaur standing on
// the lying kite takes the tap; a tap on the kite sends one off with it, and the whistle calls it away mid-run.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, r2 } from './lib-story.mjs';

hushConsole();

/** The park with everything, the kite owned, nothing lying about, every payment noted. */
async function park(seed) {
  const H = await makeGame({ scenario: 'everything', seed, params: 'calm=weather,games&still=0' });
  const { G } = H;
  G._checkMeter = () => {}; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  for (const a of G.actors) a.data.ouch = null;
  if (!G.save.unlocked.includes('kite')) G.save.unlocked.push('kite');
  H.settle(); G.items.clear();
  const pays = [], rw = G.reward.bind(G);
  G.reward = (a, kind, ...r) => { pays.push([a.data.sp, kind, G.items.kites[0]?.phase ?? null]); return rw(a, kind, ...r); };
  return { H, G, pays };
}

/** Steps until f() or `sec` game seconds, noting the kite's highest point in flight and who ran with it. */
function watch(H, f, sec) {
  const { G } = H, R = { top: 0, runners: [] };
  const ok = H.until(() => {
    const k = G.items.kites[0];
    if (k) { if (k.phase === 'fly') R.top = Math.max(R.top, k.k.y); if (k.carrier && !R.runners.includes(k.carrier.data.sp)) R.runners.push(k.carrier.data.sp); }
    return f();
  }, sec);
  return { ...R, ok, top: r2(R.top) };
}

const rows = { brought: [], self: [], onTop: [], whistle: [] };
for (const seed of seeds()) {
  const { H, G, pays } = await park(seed), I = G.items;

  // 1. brought: one runs a loop with it high on its string, puts it down on the grass; paid once, for the bringing
  G.useItem('kite');
  const t0 = G.time;
  const w = watch(H, () => { const k = I.kites[0]; return !!k && k.phase === 'lie' && !k.carrier && !k.claimedBy && I.kiteFlights >= 1; }, 45);
  const play = pays.filter((p) => p[1] === 'play');
  rows.brought.push({ seed, ok: w.ok, t: r2(G.time - t0), flights: I.kiteFlights, runners: w.runners, top: w.top, phase: I.kites[0]?.phase, holding: G.actors.filter((a) => a.state === 'kite').length, pays: play.length, payer: play[0]?.[0] ?? null });

  // 2. by itself: a dinosaur free to take it runs a flight, and nothing is paid
  pays.length = 0;
  // (the cool-down cleared: the runner was just paid for the bringing, and its cool-down alone would keep it from being
  // paid again, so "pays nothing" would check nothing: found by a mutant that pays every flight)
  for (const x of G.actors) x.cool.play = 0;
  const a = G.actors.find((x) => I._kiteFree(x));
  let ok = false;
  if (a) { I.kiteT = 0; const r = Math.random; Math.random = () => 0; try { ok = I.goKite(a); } finally { Math.random = r; } }
  const f0 = I.kiteFlights, t1 = G.time;
  const s = watch(H, () => { const k = I.kites[0]; return I.kiteFlights > f0 && k.phase === 'lie' && !k.carrier; }, 45);
  rows.self.push({ seed, a: a?.data.sp ?? null, ok, done: s.ok, flights: I.kiteFlights - f0, pays: pays.filter((p) => p[1] === 'play').length, t: r2(G.time - t1),
    // (what held it, if it never flew: #202 printed nothing of the runner)
    runner: a ? { state: a.state, target: !!a.target, emote: a.emote ? a.emoteName : null, toy: a.toy?.kind ?? null } : null, kite: { phase: I.kites[0]?.phase, carrier: I.kites[0]?.carrier?.data.sp ?? null, claimed: I.kites[0]?.claimedBy?.data.sp ?? null } });

  // 3. a dinosaur standing on the lying kite takes a tap on it; the kite under it does not
  {
    const k = I.kites[0], hgt = (x) => x.model.dims.height * x.model.scale;
    const b = G.actors.filter((x) => !x.asleep && !x.frozen && !x.toy).sort((p, q) => hgt(p) - hgt(q))[0]; // (the smallest: the kite's sail surely behind it)
    const R = { seed, phase: k?.phase, sp: b?.data.sp };
    if (b && k?.phase === 'lie') {
      I.kiteT = G.time + 1e6;
      // (the others off to the side: the tap is the one on the kite's, nobody else's in front of it)
      G.actors.forEach((x, i) => { if (x === b || x.removed || x.asleep || x.distTo(k.pos) > 4) return; x.stop(); x.pos.set(-Math.sign(k.pos.x || 1) * (0.8 - 0.1 * i) * G.world.bounds.rx, 0, (0.6 - 0.2 * i) * G.world.bounds.rz); x._place?.(); x.setState('idle'); x.idleFor = 60; });
      b.stop(); b.setState('idle'); b.idleFor = 60; b.pos.set(k.pos.x, 0, k.pos.z); b._place?.();
      k.byAt = -1; k.wob = 0;
      const [x, y] = H.xy(b.pos.clone().setY(hgt(b) * 0.5)), ray = G._ray(x, y);
      R.actor = G._pickActor(ray)?.data.sp ?? null; R.item = I.pick(ray)?.kind ?? null;
      H.ev('pointerdown', x, y); H.clock.t += 80; H.ev('pointerup', x, y); H.step(0.1);
      Object.assign(R, { byAt: k.byAt, claimed: !!k.claimedBy });
    }
    rows.onTop.push(R);
  }

  // 4. a tap on the lying kite sends a dinosaur off with it (paid); the whistle calls it away mid-run: it lets go and
  // the kite comes down
  {
    I.kiteT = G.time + 1e6; pays.length = 0; for (const x of G.actors) x.cool.play = 0; // (the first run's cool-down: one pays for play once a while)
    const k = I.kites[0], bd = G.world.bounds, side = -Math.sign(k.pos.x || 1);
    // (nobody on it or just behind it: a dinosaur there takes the tap; they wait off to the side, the nearest free one runs)
    G.actors.forEach((x, i) => { if (x.removed || x.asleep || x.distTo(k.pos) > 3) return; x.stop(); x.pos.set(side * (0.75 - 0.12 * i) * bd.rx, 0, (0.55 - 0.25 * i) * bd.rz); x._place?.(); x.setState('idle'); x.idleFor = 0.5; });
    const [x, y] = H.xy(k.pos.clone().setY(0.1)), onKite = I.pick(G._ray(x, y))?.kind ?? null;
    H.ev('pointerdown', x, y); H.clock.t += 80; H.ev('pointerup', x, y);
    const up = H.until(() => k.phase === 'fly' && !!k.carrier && k.carrier.stateT > 1, 30), runner = k.carrier;
    G.callAll();
    const down = H.until(() => k.phase === 'lie', 10);
    rows.whistle.push({ seed, onKite, up, down, phase: k.phase, carrier: !!k.carrier, runner: runner?.state ?? null, toy: !!runner?.toy, pays: pays.filter((p) => p[1] === 'play').length });
  }
}

// 5. held off the spool on its way to it (as by others in its way, walking or still): it takes the spool from where it stands, within
// about 2 s of coming no nearer, instead of giving up after 12 s with nobody flying (#202, seed 8 after seed 7)
const held = [];
for (const seed of seeds()) {
  const { H, G } = await park(seed), I = G.items;
  G.useItem('kite');
  H.until(() => { const k = I.kites[0]; return !!k && k.phase === 'lie' && !k.carrier && !k.claimedBy && I.kiteFlights >= 1; }, 45);
  const k = I.kites[0], a = G.actors.find((x) => I._kiteFree(x));
  if (!a) { held.push({ seed, a: null }); continue; }
  I._kiteSend(k, a);
  const T = a.target.clone(), f0 = I.kiteFlights, t0 = G.time;
  // (kept 0.7 m short of its spot each frame, on the line it comes from)
  const back = new (T.constructor)(a.pos.x - T.x, 0, a.pos.z - T.z).normalize().multiplyScalar(0.7).add(T);
  H.until(() => { if (a.state === 'tokite') { a.pos.x = back.x; a.pos.z = back.z; } return I.kiteFlights > f0 || a.state !== 'tokite'; }, 14);
  held.push({ seed, a: a.data.sp, flew: I.kiteFlights > f0, t: r2(G.time - t0), state: a.state, phase: k.phase });
}
check('…held off the spool on its way (as by others in its way), it takes the spool from where it stands after about 2 s of coming no nearer (not at once), and flies (#202: it gave up after 12 s and nobody flew)',
  held.every((r) => r.a && r.flew && r.t >= 1.9 && r.t < 3.5 && r.phase === 'fly'), held);

// 6. the rule's edges (review of #202): with nobody in its way it takes the spool at its spot (and a stale count from an
// earlier run does not make it take it early); while it keeps getting nearer it waits; a roar on the way starts the 2 s
// again. (Everybody else stands far off; the runner is the nearest free one.)
const edge = [];
for (const seed of seeds()) {
  const { H, G } = await park(seed), I = G.items;
  G.useItem('kite');
  H.until(() => { const k = I.kites[0]; return !!k && k.phase === 'lie' && !k.carrier && !k.claimedBy && I.kiteFlights >= 1; }, 45);
  const k = I.kites[0], bd = G.world.bounds, side = -Math.sign(k.spoolAt.x || 1);
  const a = G.actors.find((x) => I._kiteFree(x));
  if (!a) { edge.push({ seed, a: null }); continue; }
  for (const x of G.actors) if (x !== a && !x.removed) { x.stop(); x.pos.set(side * 0.9 * bd.rx, 0, (x.data.id % 2 ? 0.8 : -0.8) * bd.rz); x._place?.(); x.setState('idle'); x.idleFor = 1e3; x.frozen = true; }
  let took = null;
  const up = I._kiteUp.bind(I);
  I._kiteUp = (kk, aa) => { if (aa === a && took == null && a.target0) took = { d: r2(Math.hypot(a.target0.x - a.pos.x, a.target0.z - a.pos.z)), t: r2(a.stateT) }; return up(kk, aa); };
  const send = () => { took = null; I._kiteSend(k, a); a.target0 = a.target.clone(); return G.time; };
  const settle = () => { // (the kite back on the grass, the runner free again)
    H.until(() => k.phase === 'lie' && !k.carrier && !k.claimedBy, 40);
    a.stop(); a.setState('idle'); a.idleFor = 1; a.cool.play = 0; H.step(0.5);
  };
  const row = { seed, a: a.data.sp };
  // (a) nobody in the way, with a stale count planted from an earlier run (near at 0, long ago)
  a._kiteNear = 0; a._kiteNearT = -10;
  const t0 = send();
  H.until(() => took != null || a.state !== 'tokite', 14);
  row.clear = took; row.clearState = a.state;
  settle();
  // (b) creeping in: 1.5 m short of its spot (or just inside the zone), 0.15 m nearer every 1.5 s for 7.5 s, then held
  {
    send(); const T = a.target0, zone = 1.2 + Math.min(0.8, a.sepR + a.sepOff), from = Math.min(1.5, zone - 0.1);
    const dir = new (T.constructor)(a.pos.x - T.x, 0, a.pos.z - T.z).normalize(), ts = G.time;
    const pin = (d) => { if (a.state === 'tokite') { a.pos.x = T.x + dir.x * d; a.pos.z = T.z + dir.z * d; } };
    H.until(() => { pin(from - 0.15 * Math.min(5, Math.floor((G.time - ts) / 1.5))); return took != null || a.state !== 'tokite' || G.time - ts >= 7.5; }, 8);
    row.creep = { early: took, at: r2(from - 0.75), state: a.state };
    const th = G.time;
    H.until(() => { pin(from - 0.75); return took != null || a.state !== 'tokite'; }, 6);
    row.creep.held = took ? r2(G.time - th) : null;
    settle();
  }
  // (c) held 0.7 m short; a roar 1 s into the hold: the 2 s count from the roar's end
  {
    send(); const T = a.target0, dir = new (T.constructor)(a.pos.x - T.x, 0, a.pos.z - T.z).normalize();
    const pin = () => { if (a.state === 'tokite') { a.pos.x = T.x + dir.x * 0.7; a.pos.z = T.z + dir.z * 0.7; } };
    const th = G.time; let roared = null;
    H.until(() => { pin(); if (roared == null && G.time - th >= 1) { a.play('roar', true); roared = G.time; } return took != null || a.state !== 'tokite'; }, 10);
    row.roar = { after: took && roared != null ? r2(G.time - roared) : null, dur: 1.7 };
    settle();
  }
  I._kiteUp = up;
  edge.push(row);
}
check('…with nobody in its way the runner takes the spool at its spot, even with a stale count left from an earlier run (within 0.3 m)',
  edge.every((r) => r.a && r.clear && r.clear.d <= 0.3), edge.map((r) => ({ seed: r.seed, a: r.a, clear: r.clear, state: r.clearState })));
check('…while it keeps getting nearer (0.15 m every 1.5 s) it waits; held, it takes the spool about 2 s later',
  edge.every((r) => r.a && r.creep && r.creep.early == null && r.creep.held != null && r.creep.held >= 1.9 && r.creep.held < 3.5), edge.map((r) => ({ seed: r.seed, a: r.a, creep: r.creep })));
check('…a roar on the way is no standing still: the 2 s count from its end (roar 1.7 s)',
  edge.every((r) => r.a && r.roar?.after != null && r.roar.after >= 1.7 + 1.9 && r.roar.after < 1.7 + 3.5), edge.map((r) => ({ seed: r.seed, a: r.a, roar: r.roar })));

check('toys: the kite brought, a dinosaur runs a loop with it high on its string and puts it down on the grass; paid once, for the bringing (#107)',
  rows.brought.every((r) => r.ok && r.flights === 1 && r.runners.length === 1 && r.top > 1.5 && r.phase === 'lie' && r.holding === 0 && r.pays === 1 && r.payer === r.runners[0]), rows.brought);
check('…a dinosaur flying it by itself pays nothing (#107; #202: on every park it flies within 45 s)',
  rows.self.every((r) => r.ok && r.done && r.flights === 1 && r.pays === 0), rows.self);
check('…a dinosaur standing on the lying kite takes a tap on it; the kite under it does not (review of #110)',
  rows.onTop.every((r) => r.actor === r.sp && r.item === 'kite' && r.byAt === -1 && !r.claimed), rows.onTop);
check('…a tap on the lying kite sends a dinosaur off with it (paid); called away by the whistle it lets go, and the kite comes down (#107)',
  rows.whistle.every((r) => r.onKite === 'kite' && r.up && r.down && r.phase === 'lie' && !r.carrier && r.runner !== 'kite' && !r.toy && r.pays === 1), rows.whistle);
