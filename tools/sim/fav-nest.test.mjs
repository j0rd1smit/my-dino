// Every species' favourite thing with a nest where it would stand (#126, #203): it stands on another side (or another
// end) and still uses it, or, when no side will do, it does not go now; it never walks at the nest. The story's own check
// (story-park.test.mjs, group fav) sees one species a seed, so ten seeds reached only ten of the sixteen: the
// Dilophosaurus' stepping stones (#203) were the one that walked into the nest. Here every species, on each seed.
import { makeGame, hushConsole, seeds, r2 } from './lib-story.mjs';
import { check } from './t.mjs';

hushConsole();
const mod = (p) => import(new URL('../../' + p, import.meta.url).href);
const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js');
const f2 = (v) => [r2(v.x), r2(v.z)];

/** A park with one grown-up of species sp and its favourite thing in it. */
function save(sp, seed) {
  const F = SPECIES[sp].favourite;
  return {
    v: 5, area: 'valley', intro: 9, open: { food: true, toys: true, visit: true, night: true, look: true, dress: true, album: true, place: true }, unlocked: ['look', F],
    stars: 0, rewards: 1, wishes: 12, playT: 600, settings: { ouch: false, poop: false }, areas: { valley: { decor: [], pending: null } },
    dinos: [{ id: 1, sp, seed: 10 + seed, xp: 90, area: 'valley' }],
  };
}

const rows = [];
for (const seed of seeds()) {
  for (const sp of SPECIES_IDS) {
    const H = await makeGame({ save: save(sp, seed), seed, params: 'calm=weather,games' }), { G, until } = H, a = G.actors[0], F = SPECIES[sp].favourite;
    G.wishes.off = true; G._checkMeter = () => {};
    until(() => G.mode === 'play' && !G.rewards.active && G.arrivals.length === 0, 20);
    const it = G.decor.has(F) ? G.decor.list.find((d) => d.id === F) : G.decor.add(F);
    G._decorChanged?.();
    until(() => !it || it.pop >= 0.9, 5); // (it pops in: a thing still popping is no one's yet)
    const FV = G.favourites;
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    a.stop(); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0;
    FV.go(a);
    const s1 = a.fav?.spot?.clone(), thing = a.fav?.it;
    let r = { sp, F, seed, placed: !!it, s1: null };
    if (s1) {
      const onIt = Math.hypot(s1.x - thing.pos.x, s1.z - thing.pos.z) < 0.5; // (a thing it stands on – the mud, a log – has no other side)
      FV._end(a.fav); a.fav = null; a.stop(); a.setState('idle'); a.idleFor = 1e9;
      if (onIt) r = { ...r, s1: f2(s1), onIt: true, ok: true };
      else {
        const nest = { pos: s1.clone(), radius: 0.8, test: true }, v1 = FV.visits;
        G.obstacles.push(nest);
        a.favNow = true; a.cool.fav = 0;
        const g2 = FV.go(a), s2 = a.fav?.spot?.clone();
        if (!g2 && !a.fav) r = { ...r, s1: f2(s1), noSpot: true, ok: true }; // (every side taken: it does not go now, never into the nest)
        else {
          // (on the ground: a spot up on its thing has a height, and the distance in space once hid a spot in the nest)
          const gap = s2 ? r2(Math.hypot(s2.x - s1.x, s2.z - s1.z)) : null, clear = !!s2 && gap > 0.8 + a.radius * 0.6;
          // (and the whole visit watched, not only where it stands: the stones' last hop landed in the nest past the far end,
          // the review of #203. Closest ground distance from its middle to the nest's, while it plays with its thing)
          let near = 1e9;
          const went = clear && until(() => { if (a.state === 'fav') near = Math.min(near, Math.hypot(a.pos.x - nest.pos.x, a.pos.z - nest.pos.z)); return FV.visits > v1; }, 60);
          // (a nest put on the thing itself, as this test puts it where the T. rex stands at its rock: it plays on its thing)
          const overlap = Math.hypot(nest.pos.x - thing.pos.x, nest.pos.z - thing.pos.z) < 0.8 + (thing.solid ?? 0);
          r = { ...r, s1: f2(s1), s2: s2 && f2(s2), gap, need: r2(0.8 + a.radius * 0.6), clear, went, near: r2(near), overlap, ok: clear && went && (overlap || near >= 0.8) };
        }
        G.obstacles.splice(G.obstacles.indexOf(nest), 1);
      }
    }
    rows.push(r);
  }
}
// The stepping stones (#203 and its review) in two more parks a seed: a nest just past the near end (the stones are free,
// it may stand there, so it goes from the far end and hops off to a side, never into the nest), and a nest on the middle
// stones (no visit now). Its closest ground distance to the nest while it plays: at least the nest's radius.
const stones = [];
for (const seed of seeds()) {
  for (const where of ['past the end', 'on the stones']) {
    const sp = 'dilophosaurus', F = SPECIES[sp].favourite;
    const H = await makeGame({ save: save(sp, seed), seed, params: 'calm=weather,games' }), { G, until } = H, a = G.actors[0];
    G.wishes.off = true; G._checkMeter = () => {};
    until(() => G.mode === 'play' && !G.rewards.active && G.arrivals.length === 0, 20);
    const it = G.decor.has(F) ? G.decor.list.find((d) => d.id === F) : G.decor.add(F);
    until(() => it.pop >= 0.9, 5);
    const FV = G.favourites;
    a.stop(); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0;
    FV.go(a); const s1 = a.fav?.spot?.clone(); FV._end(a.fav); a.fav = null; a.stop(); a.setState('idle'); a.idleFor = 1e9;
    if (!s1) { stones.push({ seed, where, s1: null }); continue; }
    const ax = new (s1.constructor)(Math.cos(it.obj.rotation.y), 0, -Math.sin(it.obj.rotation.y));
    const out = Math.sign(ax.x * (s1.x - it.pos.x) + ax.z * (s1.z - it.pos.z)) || 1; // (which way the near end lies)
    const pos = where === 'on the stones' ? it.pos.clone().setY(0) : s1.clone().setY(0).addScaledVector(ax, out * 0.9);
    const nest = { pos, radius: 0.8, test: true }; G.obstacles.push(nest);
    a.favNow = true; a.cool.fav = 0;
    const v1 = FV.visits, g2 = FV.go(a);
    let near = 1e9;
    const went = !!g2 && until(() => { if (a.state === 'fav' || a.state === 'tofav') near = Math.min(near, Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z)); return FV.visits > v1; }, 60);
    G.obstacles.splice(G.obstacles.indexOf(nest), 1);
    stones.push({ seed, where, go: !!g2, went, near: r2(near), ok: where === 'on the stones' ? !g2 : went && near >= 0.8 + a.radius * 0.6 });
  }
}
check(`the stepping stones (#203): with a nest just past the near end it goes from the far end and hops off to a side, never within the nest's reach; with a nest on the stones it does not go now (${stones.length} parks)`,
  stones.length === 2 * seeds().length && stones.every((r) => r.ok), stones);

// …and in a crowded park (#207): the game's own placing (Decor.add, the ring) of 8 or 11 other decorations puts them at
// the row's ends, and it walked into one standing on its start spot and gave up after 16 s (11 of 18 visits with 6). Now
// it starts from a free spot (a step further back or to a side, else the other end), or, with none free, does not go.
// Every visit that starts ends with its last hop; none gives up. 4 layouts a seed.
const crowd = [];
const OTHER = ['sunrock', 'tree', 'hedge', 'flowerbed', 'log', 'birdbath', 'stump', 'mushrooms', 'tent', 'slide', 'bone', 'cones', 'fountain', 'ferns', 'balloons', 'pinwheel'];
for (const seed of seeds()) {
  const sp = 'dilophosaurus', F = SPECIES[sp].favourite;
  const H = await makeGame({ save: save(sp, seed), seed, params: 'calm=weather,games' }), { G, until } = H, a = G.actors[0], FV = G.favourites;
  G.wishes.off = true; G._checkMeter = () => {};
  until(() => G.mode === 'play' && !G.rewards.active && G.arrivals.length === 0, 20);
  for (let k = 0; k < 4; k++) {
    for (const o of [...G.decor.list]) G.decor._drop(o);
    const ids = OTHER.slice().sort(() => Math.random() - 0.5).slice(0, k % 2 ? 11 : 8);
    ids.splice(Math.floor(Math.random() * (ids.length + 1)), 0, F);
    for (const id of ids) G.decor.add(id);
    for (const o of G.decor.list) { o.pop = 1; o.wob = 0; }
    const it = G.decor.list.find((d) => d.id === F), p = G.world.randomPoint(Math.random, 1);
    a.stop(); a.pos.set(p.x, 0, p.z); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0; a.cool.dropBy = 1e9;
    const v1 = FV.visits, go = FV.go(a) && a.fav?.it === it, Fv = a.fav;
    const inDecor = go && G.decor.list.some((o) => o !== it && o.solid && Math.hypot(Fv.spot.x - o.pos.x, Fv.spot.z - o.pos.z) < o.solid + a.radius * 0.6 - 0.1);
    let off = null;
    const went = go && until(() => { off ??= Fv.to?.clone() ?? null; return FV.visits > v1 || a.fav !== Fv; }, 45) && FV.visits > v1;
    const offIn = !!off && G.decor.list.some((o) => o !== it && o.solid && Math.hypot(off.x - o.pos.x, off.z - o.pos.z) < o.solid + a.radius * 0.6 - 0.1);
    crowd.push({ seed, k, n: ids.length - 1, go, went, inDecor, offIn });
    a.stop(); a.setState('idle'); a.idleFor = 1e9; if (a.fav) { FV._end(a.fav); a.fav = null; }
  }
}
check(`…in a crowded park (8 or 11 other decorations, #207): a visit starts only from a spot free of decorations, every one that starts ends with its last hop (none gives up), and that hop lands outside them (${crowd.length} parks; ${crowd.filter((r) => r.go).length} went)`,
  crowd.length === 4 * seeds().length && crowd.every((r) => !r.go || (r.went && !r.inDecor && !r.offIn)) && crowd.filter((r) => r.go).length >= crowd.length / 2, crowd.filter((r) => r.go && !(r.went && !r.inDecor && !r.offIn)));

// …and the game's own placing keeps every stone inside the fence (#207's review: the row, turned a little towards the
// middle, stuck an end out in a one-dinosaur park in 50 of 200 placings; now such a row lies along the fence). 30
// placings a seed among 0–11 others.
const rim = [];
for (const seed of seeds()) {
  const sp = 'dilophosaurus', F = SPECIES[sp].favourite;
  const H = await makeGame({ save: save(sp, seed), seed, params: 'calm=weather,games' }), { G, until } = H, b = G.world.bounds;
  G.wishes.off = true; G._checkMeter = () => {};
  until(() => G.mode === 'play' && !G.rewards.active && G.arrivals.length === 0, 20);
  for (let k = 0; k < 30; k++) {
    for (const o of [...G.decor.list]) G.decor._drop(o);
    const ids = OTHER.slice().sort(() => Math.random() - 0.5).slice(0, Math.floor(Math.random() * 12));
    ids.splice(Math.floor(Math.random() * (ids.length + 1)), 0, F);
    for (const id of ids) G.decor.add(id);
    const it = G.decor.list.find((d) => d.id === F), r = it.obj.rotation.y, c = Math.cos(r), sn = Math.sin(r);
    const worst = Math.max(...it.obj.userData.spots.map(([x, z]) => Math.hypot((it.pos.x + c * x + sn * z) / b.rx, (it.pos.z - sn * x + c * z) / b.rz)));
    rim.push({ seed, k, n: ids.length - 1, worst: r2(worst) });
  }
}
// …and a wall of decorations across its way (#209): nothing in the park walks round a decoration, it only pushes the
// walker back, so a walk along the fence into two touching ones (a hedge and a sunrock, 3.4 m: the outer one reaches the
// fence) stood there until it gave up after 16 s. (Out in the park it squeezes through the joint: the push is soft.)
// Now the walk is planned round what stands in the way (wayTo), and planned again from where it got stuck (a wall put down
// while it walks: the child's hand). Two cases a seed: the wall put down 1.5 m ahead once it walks, and the same wall
// there before it sets off (the walk planned round it: never stuck). Every visit ends with its last hop, the walk in under 24 s,
// and no way point it is sent to lies in a decoration's reach (its push less the plan's give: the plan, not the push,
// keeps it out; the review of the review: the walker's middle never came inside one even with no plan). A third: a ring of decorations round its thing, no
// way in: it walks, is stuck and gives up after 16 s as before (the review of #209: a plan that found no way came back as
// "straight" and every stuck moment planned again and started the walk's clock again: it stood there 24 s).
const wall = [];
for (const seed of seeds()) {
  for (const when of ['walking', 'before', 'ring']) {
    const sp = when === 'ring' ? 'stegosaurus' : 'dilophosaurus', F = SPECIES[sp].favourite; // (the ring: round a thing it stands beside; the stones' start would be under the ring)
    const H = await makeGame({ save: save(sp, seed), seed, params: 'calm=weather,games' }), { G, until } = H, a = G.actors[0], FV = G.favourites, D = G.decor, B = G.world.bounds;
    G.wishes.off = true; G._checkMeter = () => {};
    until(() => G.mode === 'play' && !G.rewards.active && G.arrivals.length === 0, 20);
    for (const o of [...D.list]) if (o.id !== F) D._drop(o);
    const it = D.has(F) ? D.list.find((d) => d.id === F) : D.add(F);
    for (const o of D.list) { o.pop = 1; o.wob = 0; }
    const j = ((seed % 5) - 2) * 0.1, start = a.pos.clone().set(-Math.sign(it.pos.x || 1) * B.rx * (0.7 + j * 0.3), 0, -Math.sign(it.pos.z || 1) * B.rz * (0.45 + j)); // (across the park, near the side fence: its way runs along it; a little different with the seed)
    const put = (o, x, z) => { D._setUV(o, x / B.rx, z / B.rz); D._place(o); o.obj.position.copy(o.pos); o.pop = 1; o.wob = 0; };
    const across = (to, mid) => { // (two, touching, across the line to its target, 1.5 m ahead or halfway: the one on the fence side reaches it)
      const dx = to.x - a.pos.x, dz = to.z - a.pos.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, d = mid ? l / 2 : Math.min(2.35, l / 2), mx = a.pos.x + ux * d, mz = a.pos.z + uz * d;
      const w1 = D.add('hedge'), w2 = D.add('sunrock');
      put(w1, mx - uz * 0.85, mz + ux * 0.85); put(w2, mx + uz * 0.85, mz - ux * 0.85);
      return [w1, w2];
    };
    const blocks = (ws, to) => ws.some((o) => { // (does the straight line from where it stands to `to` pass through one: the walker's push reach)
      const ax = a.pos.x, az = a.pos.z, dx = to.x - ax, dz = to.z - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((o.pos.x - ax) * dx + (o.pos.z - az) * dz) / l2));
      return Math.hypot(ax + dx * t - o.pos.x, az + dz * t - o.pos.z) < o.solid + a.radius * 0.6 - 0.15;
    });
    const send = () => { a.stop(); a.pos.copy(start); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0; a.cool.dropBy = 1e9; return FV.go(a) && a.fav?.it === it ? a.fav : null; };
    // (the way points: the walk's legs short of the spot, from the first (planned as it sets off, inside send: the review of
    // #210 found the first leg, the one round the wall, never looked at); how far the deepest one lies in a decoration's
    // reach, the plan's own closed disc: its push, the walker's radius × 0.6 out, less the 0.15 m the soft push gives; a plan
    // from where the push left it pressed against one relaxes that one at its start: a few cm)
    const legs = [], goTo = a.goTo.bind(a);
    a.goTo = (p, o = {}) => { if (o.state === 'tofav' && o.arrive === 0.3) legs.push(p.clone()); return goTo(p, o); };
    let Fv = send(), ws = null;
    if (!Fv) { a.goTo = goTo; wall.push({ seed, when, go: false }); continue; }
    if (when === 'ring') { // (round its thing, 1.9 m out: seven decorations, touching)
      FV._end(Fv); a.fav = null; ws = [];
      for (const [k, id] of ['hedge', 'sunrock', 'fossil', 'fountain', 'tent', 'lanterns', 'waterfall', 'swing'].filter((x) => x !== F).slice(0, 7).entries()) {
        const o = D.add(id), ang = (k / 7) * Math.PI * 2; put(o, it.pos.x + Math.cos(ang) * 1.9, it.pos.z + Math.sin(ang) * 1.9); ws.push(o);
      }
      legs.length = 0; Fv = send();
      if (!Fv) { a.goTo = goTo; wall.push({ seed, when, go: false }); continue; }
    } else if (when === 'before') { // (its spot known, the wall goes down and it sets off again)
      const spot = Fv.spot.clone(); FV._end(Fv); a.fav = null;
      ws = across(spot, true); legs.length = 0; Fv = send();
      if (!Fv) { a.goTo = goTo; wall.push({ seed, when, go: false }); continue; }
    } else { until(() => a.state === 'tofav' && a.stateT > 0.5, 3); ws = across(a.target ?? Fv.spot); legs.length = 0; } // (walking: the legs planned before the wall was there do not count)
    const blocked = blocks(ws, Fv.spot), t0 = G.time, v1 = FV.visits, spot = f2(Fv.spot);
    let walk = null;
    const went = until(() => { if (walk == null && a.state !== 'tofav') walk = +(G.time - t0).toFixed(1); return FV.visits > v1 || a.fav !== Fv; }, 60) && FV.visits > v1;
    a.goTo = goTo;
    const deep = Math.max(-1, ...legs.flatMap((p) => ws.map((o) => o.solid + a.radius * 0.6 - 0.15 - Math.hypot(p.x - o.pos.x, p.z - o.pos.z))));
    wall.push({ seed, when, go: true, blocked, went, walk, legs: legs.length, deep: r2(deep), from: f2(start), spot, replans: Fv.replans ?? 0 });
  }
}
if (process.env.V) for (const r of wall) console.log(JSON.stringify(r));
check(`…and a wall of two decorations to the fence across its way, put down while it walks or there before (#209): it walks round (way points, none in a decoration's reach) and every visit ends with its last hop, the walk in under 24 s; the wall there before, round from the start (never stuck: no second plan); walled in by a ring, it gives up after 16 s as before, not 24, and no new plan was made (${wall.length} walks; ${wall.filter((r) => r.when !== 'ring' && r.blocked).length} straight lines blocked)`,
  wall.length === 3 * seeds().length && wall.every((r) => r.go && r.deep <= 0.05 && (r.when === 'ring' ? !r.went && r.walk != null && r.walk <= 16.5 && r.replans === 0
    : r.went && r.walk != null && r.walk < 24 && (r.when !== 'before' || r.replans === 0))) && wall.filter((r) => r.when !== 'ring' && r.blocked).length >= wall.length / 3 && wall.filter((r) => r.when !== 'ring').every((r) => r.legs > 0), wall);

check(`…and the game's own placing keeps every stone inside the fence, in a one-dinosaur park too (#207's review; ${rim.length} placings)`,
  rim.every((x) => x.worst < 1), rim.filter((x) => x.worst >= 1));

const bad = rows.filter((r) => !r.ok);
check(`favourite things (#126, #203): with a nest where it would stand, every species (${SPECIES_IDS.length}) stands on another side and still uses its thing, or does not go now; never into the nest (${rows.length} parks; ${rows.filter((r) => r.noSpot).length} with no other side)`,
  rows.length === SPECIES_IDS.length * seeds().length && !bad.length, bad.length ? bad : rows.filter((r) => r.noSpot));
if (process.env.V) console.log(JSON.stringify(rows.filter((r) => r.seed === 1)));
