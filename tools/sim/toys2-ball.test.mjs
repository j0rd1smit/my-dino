// The big ball (was the browser module tools/smoke-toys2.mjs, #184): he brings it and a grown-up and a baby pass it to
// and fro (the grown-up trots), it pays once, nobody carries it, it stays inside the fence; a tap on it is a push and
// pays nothing more; they play pass by themselves, which pays nothing; a close-up and the night end a game kindly; and its
// colours show whichever way it rolls. The park is dev/scenarios.json "play-together" (a grown-up T. rex, a Triceratops
// kid and a Stegosaurus baby); every seed plays the whole row in one park, as the browser did. Fingers are aimed and go
// down in the same step. The ball's picture in the pocket (pixels) is still the browser's (smoke-toys2.mjs).
import { makeGame, hushConsole } from './harness.mjs';
import { toyGame } from './lib-toys.mjs';
import { check } from './t.mjs';
hushConsole();
const { makeItemMesh } = await import('../../src/world/items.js');
const SEEDS = +process.env.SEEDS || 10;
const rows = new Map(); // check name → { n, bad }
const note = (name, ok, info) => { const r = rows.get(name) ?? { n: 0, bad: [] }; rows.set(name, r); r.n++; if (!ok) r.bad.push(info); };

for (let seed = 1; seed <= SEEDS; seed++) {
  const { G, step, until, K } = await toyGame(makeGame, { scenario: 'play-together', seed, toys: ['bigball', 'sandpit'] });
  const I = G.items, T = G.together, W = G.wishes, by = K.by;
  const free = (...sp) => sp.every((s) => T.free(by(s)));
  const ball = () => I.bigballs[0] ?? null, pit = () => I.sandpits[0] ?? null;
  const play = () => K.pays.filter((p) => p[1] === 'play').length;
  // a recorder, every step of the big ball: inside the fence, never carried, and how fast each player of a pass goes
  let rec = null;
  const u0 = I.update.bind(I);
  I.update = (dt) => {
    u0(dt); const b = I.bigballs[0], g = T.game;
    if (!rec || !b || b.gone) return;
    const q = b.pos.clone().setY(0);
    rec.out = Math.max(rec.out, G.world.clamp(q.clone(), b.radius * 0.9).distanceTo(q));
    rec.carry = rec.carry || G.actors.some((a) => a.state === 'carry' || a.carrying === b) || b.carrier != null;
    if (g && g.kind === 'pass' && !g.done) for (const a of g.players) { const k = a.data.sp; rec.top[k] = Math.max(rec.top[k] ?? 0, a.speed / a.walkSpeed); if (a.trot) rec.trot[k] = true; }
  };
  K.quiet();
  until(() => free('trex', 'stegosaurus'), 30);

  // 1. he brings the big ball: the grown-up and the baby pass it to and fro (the grown-up only trots), it pays once (one
  // star), nobody carries it, it stays inside the fence; then a flick (a tap on it) within 30 s pays nothing more
  K.quiet(); by('triceratops').frozen = true; // (the grown-up and the baby: the kid watches)
  until(() => free('trex', 'stegosaurus'), 30);
  rec = { out: 0, carry: false, top: {}, trot: {} };
  let g = null, t0 = G.time;
  G.useItem('bigball');
  const started = until(() => T.game?.kind === 'pass' && (g = T.game), 15);
  const played = started && until(() => g.done, 60);
  const L = g?.log ?? [];
  const one = { started: !!g, done: !!g?.done, who: g?.players.map((x) => x.data.sp).sort().join(' '), passes: L.filter((s) => s === 'pass').length, paid: L.filter((s) => s === 'paid').length,
    end: L.at(-1), pays: play(), stars: G.save.stars - K.stars0, out: +rec.out.toFixed(3), carry: rec.carry, top: rec.top, trot: rec.trot, free: G.actors.every((a) => a.state !== 'game' && !a.script) };
  rec = null;
  note('the big ball: he brings it, and the grown-up and the baby pass it to and fro (two passes or more), and end happy and free',
    played && one.done && one.who === 'stegosaurus trex' && one.passes >= 2 && one.end === 'end:done' && one.free, { seed, one, dump: one.done ? '' : K.dump() });
  note('…it pays once (one star), nobody carries it, it stays inside the fence, and the grown-up only trots',
    one.pays === 1 && one.paid === 1 && one.stars === 1 && !one.carry && one.out < 0.05 && one.trot.trex === true && !one.trot.stegosaurus && one.top.trex <= 1.05, { seed, one });
  // (a tap on the ball, as a finger does it: a short push; they play again, and nothing more is paid within 30 s)
  until(() => free('trex', 'stegosaurus') && ball()?.still, 30);
  { const b = ball(); b.pos.copy(K.open()).setY(b.radius); b.vel.set(0, 0, 0); } // (on open grass: after a catch it lies under the catcher's head, and a tap there is the dinosaur's)
  K.pays.length = 0; K.stars0 = G.save.stars; g = null; t0 = G.time;
  let solo = false, at = null, flick = { ok: false };
  if (until(() => !!K.reach(ball(), 0), 20)) {
    const b = ball(), p = K.reach(b, 0);
    b.paidAt = G.time; // (a game paid just now: the 30 s start at the flick, wherever the first game ended)
    K.tap(p); flick = { ok: true, v: +Math.hypot(b.vel.x, b.vel.z).toFixed(2), flicks: b.flicks };
  }
  const paidAt = G.time;
  const again = flick.ok && until(() => (T.game?.kind === 'pass' && (g = T.game) && (at = G.time)) || (G.actors.some((a) => a.state === 'ballplay') && (solo = true) && (at = G.time)), 20);
  if (again) until(() => (g ? g.passes >= 1 || g.done : true), 28 - (G.time - t0)); // (the first pass, where a game pays: still within the 30 s)
  if (g) T.end('test');
  until(() => free('trex', 'stegosaurus'), 30);
  const flicked = { pays: play(), stars: G.save.stars - K.stars0, played: !!g || solo, after: +((at ?? 1e9) - paidAt).toFixed(1) };
  note('…a tap on the ball pushes it (it bounces off), they come to play again, and within 30 s nothing more is paid',
    flick.ok && flick.v > 0.5 && flick.flicks === 1 && again && flicked.played && flicked.after < 30 && flicked.pays === 0 && flicked.stars === 0, { seed, flick, flicked });
  by('triceratops').frozen = false;

  // 2. they play by themselves while he watches: with the big ball lying there the director picks pass, and nobody is paid
  K.quiet();
  until(() => free('trex', 'triceratops', 'stegosaurus'), 30);
  { const b = I.spawnBigBall(K.open()); b.wantPlay = null; b.byChild = false; }
  until(() => ball().landed && ball().still, 30);
  const opt0 = T.options;
  T.options = function () { return opt0.call(this).filter((o) => o.kind === 'pass'); };
  W.gap = 100; g = null; T.off = false; T.K = 20; T.nextT = 0; t0 = G.time; K.pays.length = 0; K.stars0 = G.save.stars;
  const self = until(() => T.game?.kind === 'pass' && (g = T.game), 20);
  T.off = true; delete T.options;
  const selfDone = self && until(() => !g || g.done, 240);
  const amb = { log: g?.log.join(' '), pays: K.pays.length, stars: G.save.stars - K.stars0 };
  note('…with the big ball lying there they play pass by themselves now and then, and watching pays nothing', selfDone && /pass/.test(amb.log) && /end:done/.test(amb.log) && amb.pays === 0 && amb.stars === 0, { seed, amb });

  // 3. the night and a close-up end a game of pass kindly: both free at once, the ball put away at night
  const takers = { closeup: () => G.openVisit(g.players[0]), night: () => G.setNight(true) };
  const taken = {};
  for (const [name, take] of Object.entries(takers)) {
    K.quiet();
    until(() => free('trex', 'triceratops'), 30);
    { const b = I.spawnBigBall(K.open()); b.wantPlay = null; b.byChild = false; }
    until(() => ball().landed && ball().still, 30);
    g = T.start('pass', [by('trex'), by('triceratops')]); t0 = G.time;
    until(() => !g || g.done || g.passes >= 1, 20);
    const on = !!g && !g.done;
    if (on) take();
    const freed = () => T.game === null && G.actors.every((a) => a.state !== 'game' && !a.script);
    const ok = on && until(freed, 8);
    taken[name] = ok ? g.log.at(-1) + (G.night ? (I.bigballs.length ? ' ball out' : ' ball away') : '') : 'stuck: ' + K.dump();
    if (G.night) G.setNight(false);
    if (G.mode === 'visit') G.closeVisit();
    until(() => !G.night && G.mode === 'play', 30);
  }
  note('a game of pass ends kindly for a close-up and the night (both free; at night the ball is put away)', taken.closeup === 'end:mode' && taken.night === 'end:night ball away', { seed, taken });
}
for (const [name, r] of rows) check(`${name} (${r.n} seeds)`, r.n === SEEDS && !r.bad.length, { bad: r.bad.slice(0, 2) });

// 10. a ball and its colours (#147): the ball in the park shows every colour of it, whichever way it has rolled (before,
// the park showed three of the big ball's six gores, which three depending on the roll). Its picture in the pocket is the
// browser's (pixels: smoke-toys2.mjs).
{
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
    out[type] = { cols: [...cols].sort().join(' '), rolled: +worst.toFixed(3) };
  }
  check('a ball shows all its colours whichever way it has rolled (#147: small ball red, blue, yellow; big ball and white)',
    out.ball.cols === 'blue red yellow' && out.bigball.cols === 'blue red white yellow' && Object.values(out).every((m) => m.rolled > 0.025), out);
}
