// The close-up's audience on a sideways phone (#99) and the tent (#106) in node: the browser's sections 'audience' and
// 'tent', game rules all. In a close-up the others come to watch, never from in the trees (the scenery ring), a tap on a
// watcher that has got to its spot gets a wave and the close-up stays with its star, and when it ends everybody is back
// inside the fence. A baby crawls into the tent, peeks out of the door and hops out again; a tap on the tent while it
// peeks brings it out at once.
// Mutants (29 Dec 2026): the wave (another emote), the tent's "boo" (a tap does not cut the peek short) are caught. The
// spots to watch from never reach the trees in these parks even without the cap at the trees' inner edge (World.clamp's
// 8.6 × 5): each spot lies a few metres from the star. Spots three times as far, cap or no cap: the cap alone keeps
// them out (survives), and without it the first check fails (caught). Without comeBackIn the wandering brings the
// watchers back in a few seconds later, so only "back inside" is claimed.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, r2 } from './lib-story.mjs';

hushConsole();
const ok = (rows, f) => rows.every((r) => { try { return !!f(r); } catch { return false; } });
const quiet = (G) => { G._checkMeter = () => {}; G.wishes.off = true; [...G.wishes.list].forEach((w) => G.wishes._end(w, false, true)); };
// (the scenery ring starts at 1.06 × (9.4, 6.2) round z = -0.5: World.build; a metre less for the leaves and a body)
const inTrees = (x, z) => (x * x) / (9.0 * 9.0) + ((z + 0.5) * (z + 0.5)) / (5.9 * 5.9) > 1;

// ---------------------------------------------------------------- the audience
const A = [];
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'valley-full', seed, w: 844, h: 390, params: 'still=0' }), G = H.G;
  const r = { seed }; A.push(r);
  try {
    H.until(() => G.started && G.actors.length === 4, 60);
    quiet(G); for (const a of G.actors) a.data.ouch = null;
    // (the star by the fence, so that the best spots to watch from lie outside it: the trees' edge, and the walk back in,
    // are then what the checks measure; in the middle of the park every spot can be inside and both would pass anyway)
    const s0 = G.actors[0]; s0.pos.set(G.world.bounds.rx * 0.8, 0, -0.5); s0.stop(); s0.setState('idle');
    G.select(s0, true); G.hud._cat('visit');
    H.until(() => G.mode === 'visit', 20);
    const g0 = G.time;
    H.until(() => { G.idle = 0; return G.time - g0 > 8; }, 30); // (8 s of game time: they are on their way or sitting)
    r.spots = G.actors.slice(1).map((o) => ({ sp: o.data.sp, w: !!o.watching, spot: o.watchSpot ? [r2(o.watchSpot.x), r2(o.watchSpot.z)] : null, pos: [r2(o.pos.x), r2(o.pos.z)] }));
    // a tap on a watcher: through the game's own touch handling, a finger that went down on it and lifted (one still on
    // its way out of the picture does not wave, by design: game.js _up)
    const sitting = (x) => x !== G.visit.actor && x.watching && !x.asleep && x.state !== 'walk' && x.state !== 'called';
    H.until(() => { G.idle = 0; return G.actors.some(sitting); }, 120);
    const s = G.visit.actor, o = G.actors.find(sitting);
    if (!o) r.wave = { none: true };
    else {
      o.emote?.end?.(o); o.emote = null; o.emoteName = null; o.emoteQueue.length = 0;
      const now = performance.now();
      G.pointers.set(77, { x: 0, y: 0, t: 0, moved: 0, kind: 'dino', actor: o, petted: false, rippleT: 0, down: now, path: [{ x: 0, y: 0 }], t0: now });
      G._up({ pointerId: 77, clientX: 0, clientY: 0 });
      r.wave = { star: G.visit.actor === s, mode: G.mode, waved: o.emoteName === 'wave' };
    }
    const outOf = (x) => G.world.clamp(x.pos.clone(), x.radius * 0.5).distanceTo(x.pos);
    const outside = G.actors.filter((x) => x !== s && outOf(x) > 0.3).map((x) => [x, outOf(x)]);
    G.closeVisit();
    H.until(() => G.mode === 'play', 20);
    r.home = { n: outside.length, d: outside.map(([, d]) => r2(d)) };
    r.back = H.until(() => G.actors.every((x) => !x.watching && G.world.clamp(x.pos.clone(), x.radius * 0.5).distanceTo(x.pos) < 0.1), 120);
    if (!r.back) r.where = G.actors.map((x) => [x.data.sp, x.state, r2(x.pos.x), r2(x.pos.z), r2(x.outside ?? 0)]);
  } catch (e) { r.err = String(e?.stack ?? e).slice(0, 300); }
}
check('in a close-up on a sideways phone the others watch (by the fence: some from outside it), never from in the trees (#99)',
  ok(A, (r) => r.spots.length === 3 && r.spots.every((s) => s.w && !(s.spot && inTrees(...s.spot)) && !inTrees(...s.pos))), A.map((r) => ({ seed: r.seed, spots: r.spots, err: r.err })));
check('…a tap on a watcher gets a wave, and the close-up stays with its star (#99)', ok(A, (r) => r.wave.star && r.wave.mode === 'visit' && r.wave.waved), A.map((r) => r.wave));
// (comeBackIn walks the ones outside straight back in; without it the wandering brings them in a few seconds later, so
// only "back inside" is claimed, as in the browser; that some waited outside is required, else it measures nothing)
check('…and when the close-up ends everybody is back inside the fence (in at least one park some had waited outside it)',
  ok(A, (r) => r.back && !r.err) && A.some((r) => r.home?.n > 0), A.map((r) => ({ home: r.home, back: r.back, where: r.where, err: r.err })));

// ---------------------------------------------------------------- the tent
const T = [];
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'play-together', seed, params: 'still=0' }), G = H.G;
  const r = { seed }; T.push(r);
  try {
    H.until(() => G.started && G.actors.some((a) => a.stage === 0) && G.mode === 'play', 60);
    quiet(G);
    G.decor.load([]);
    const it = G.decor.add('tent'), baby = G.actors.find((a) => a.stage === 0), F = G.favourites;
    for (const a of G.actors) { a.data.ouch = null; if (a !== baby) a.frozen = true; }
    baby.stop(); baby.setState('idle');
    const v0 = F.visits;
    let inside = 0;
    const f = G.every(() => { if (baby.fav && baby.fav.t > 1.2 && baby.fav.t < 1.8) inside++; });
    r.go = F._dropBy(baby, it);
    // the first visit plays to its end by itself
    let t0 = G.time;
    H.until(() => (baby.fav && baby.fav.t > 3) || G.time > t0 + 40, 45);
    r.peeked = !!baby.fav;
    H.until(() => (F.visits > v0 && !baby.fav) || G.time > t0 + 60, 65);
    r.whole = { visits: F.visits - v0, state: baby.state, hidden: inside > 0, open: G.decor.list[0].obj.userData.open ?? 0 };
    // again, and a tap on the tent while it peeks: out it comes, at once
    baby.stop(); baby.setState('idle'); baby.cool.dropBy = 0;
    const ok2 = F._dropBy(baby, G.decor.list[0]); t0 = G.time;
    H.until(() => (baby.fav && baby.fav.t > 2.6) || G.time > t0 + 40, 45);
    const peeking = !!baby.fav;
    G.decor.poke(G.decor.list[0]); const t1 = G.time;
    H.until(() => !baby.fav || G.time > t1 + 10, 12);
    r.boo = { ok2, peeking, out: !baby.fav, t: r2(G.time - t1), state: baby.state };
    G.unwatch(f);
  } catch (e) { r.err = String(e?.stack ?? e).slice(0, 300); }
}
check('the tent (#106): a baby crawls in, peeks out of the door and hops out again; a tap on the tent while it peeks brings it out at once',
  ok(T, (r) => r.go && r.peeked && r.whole.visits === 1 && r.whole.state !== 'fav' && r.whole.hidden && r.whole.open === 0 && r.boo.ok2 && r.boo.peeking && r.boo.out && r.boo.t < 2 && !r.err),
  T.map((r) => ({ seed: r.seed, go: r.go, peeked: r.peeked, whole: r.whole, boo: r.boo, err: r.err })));
