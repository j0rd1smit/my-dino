// The later sights (#109) in node: the browser's `sightSteps` (the first five, inside the story) and `laterSightSteps`
// (the section 'sights2', the second five), tools/smoke-sights.mjs, all of it game rules.
// Part 1, the first five: a new park has none of them; the play clock runs only while he plays in the park; a sight
// arrives on that clock (not before its time, not right after something else new, not within half an hour of the last),
// stands where it can be seen, is found the usual way and named, the twinkle shows only for one that lives here, and what
// arrived survives a reload. A first find pays a star even when the drifting view found it; a repeat while drifting not.
// Part 2, the second five: each comes on the play clock where it lives (the Dimetrodon in the valley, the Microraptor in
// the jungle, the Mosasaurus and the Rhamphorhynchus on the beach, the Pachyrhinosaurus in the snow), the binoculars
// twinkle for one not found yet, each is found and named, a first find pays a star; the Rhamphorhynchus flies on with a
// fish, the Gallimimus take turns with the Pachyrhinosaurus on the snow's far hill, and after the fourteenth the clock
// brings nothing more.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, r2, spy, reloadFrom } from './lib-story.mjs';
import { LATER_SIGHTS } from '../../src/engine/save.js';
import { sightDue, SIGHT_GAP, SIGHT_QUIET } from '../../src/world/sights.js';

hushConsole();
const PAGE = 'calm=weather,games&still=0';
const ok = (rows, f) => rows.every((r) => { try { return !!f(r); } catch { return false; } });

// ---------------------------------------------------------------- part 1: the first five
const A = [];
for (const seed of seeds()) {
  let H = await makeGame({ scenario: 'new-sight', seed, params: PAGE });
  const r = { seed }; A.push(r);
  try {
    let G = H.G, S = G.save;
    H.until(() => G.started && G.actors.length === 2, 60);
    S.settings.ouch = false; G.wishes.off = true; S.playT = 0; S.sightAt = 0;
    H.until(() => G.mode === 'play', 30);
    const twinkle = () => G.hud.lookBtn.classList.contains('new');
    // (a stage of its own: nothing new lands meanwhile, no present waiting)
    G._checkMeter = () => {};
    H.until(() => !G.presentFlying, 20);
    G.present?.prop?.group?.removeFromParent(); G.present = null; G.here.pending = null; G.obstacles = G.obstacles.filter((o) => !o.present);
    if (G.night) G.setNight(false);
    H.until(() => G.mode === 'play' && !G.night, 20);
    let T = G.sights;
    r.fresh = { arrived: S.sights.length, findable: T.all().filter((s) => LATER_SIGHTS.includes(s.id)).map((s) => s.id),
      shown: [T.quetzal, ...T.gallis, T.spout, T.compy, T.croc, T.lava, ...T.flies, ...T.family, T.raptor, T.mosa, T.rhampho, ...T.pachys, T.dimetro].filter((o) => o?.visible).length,
      perches: T.rim.filter((x) => ['geyser', 'bush', 'mammals', 'dimetrodon'].includes(x.id) && x.on).length, twinkle: twinkle() };
    // the play clock runs while he plays in the park, and stands still in the binoculars, with nobody touching, and at night
    const run = (setup, undo) => { setup?.(); const p0 = S.playT; H.step(3); const d = S.playT - p0; undo?.(); return r2(d); };
    const open = JSON.stringify(S.open);
    const played = run();
    const looking = run(() => { G.openLook(); G.lookout.on = false; }, () => { G.lookout.on = true; G.closeLook(); });
    let still0;
    const still = run(() => { still0 = G.stillAfter; G.stillAfter = 60; G.untouched = 1e4; }, () => { G.stillAfter = still0; G.untouched = 0; });
    G.setNight(true); H.until(() => G.night, 10);
    const night = run();
    G.setNight(false); H.until(() => !G.night && G.mode === 'play', 20);
    r.clock = { played, looking, still, night };
    // the next sight arrives on the clock: not before its time, not right after something else new, not soon after the last one
    const due = [sightDue(0), SIGHT_GAP * 60, SIGHT_QUIET * 60];
    S.playT = due[0] - 40; S.sightAt = 0; T.newsAt = -Infinity;
    H.step(3);
    const early = S.sights.length;
    S.rewards += 1; S.playT = due[0] + 5; // (as if a gift box had just been opened)
    H.step(3);
    const afterGift = { n: S.sights.length, noticed: T.newsAt >= due[0] };
    S.playT += due[2] + 5; // (four quiet minutes of play later)
    const came = H.until(() => S.sights.length === 1, 20);
    r.first = { early, afterGift, came, id: S.sights[0], at: Math.round(S.sightAt - S.playT), twinkle: twinkle() };
    S.rewards -= 1;
    H.step(2.5); // (the clock notices that too: one more bit of news, long before the next is due)
    S.playT = S.sightAt + due[1] - 60;
    H.step(3);
    const soon = S.sights.length;
    S.playT += 120;
    const second = H.until(() => S.sights.length === 2, 20);
    r.next = { soon, second, id: S.sights[1], open: JSON.stringify(S.open) === open };
    // it is placed where it can be seen
    const R = T.spot.geyser, b = G.world.bounds;
    r.placed = { on: R.on, out: r2((R.pos.x / b.rx) ** 2 + (R.pos.z / b.rz) ** 2),
      gap: r2(Math.min(...T.rim.filter((x) => x.on && x !== R).map((x) => x.pos.distanceTo(R.pos)))), shows: T._shows(R.pos, R.h) };
    // found the usual way (the glass held on it), named (the banner's names recorded: #122); paid already, so no star
    const find = (id) => {
      let level = null, said = false;
      const names = spy(G.hud, 'showSight');
      for (let k = 0; k < 3 && !said; k++) { // (it comes and goes: when it went before it was recognised, wait for the next time)
        if (!H.until(() => T.all().some((s) => s.id === id), 60)) { names.off(); return { id, there: false }; }
        level = T.all().find((s) => s.id === id)?.level ?? null;
        if (G.mode !== 'look') G.openLook();
        const L = G.lookout;
        const aim = () => { const s = T.all().find((x) => x.id === id), B = G.world.binoc; if (!s || !B) return; const v = s.pos.clone().sub(G.camera.position);
          B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = 16; L.idle = -1.5; G.idle = 0; };
        L.aim = null; L.paid.set(id, G.time); aim(); const f = G.every(aim);
        said = H.until(() => L.said.has(id) || !T.all().some((s) => s.id === id), 30) && L.said.has(id);
        G.unwatch(f);
      }
      names.off();
      return { id, level, said, found: S.found.includes(id), names: names.calls.map((c) => c[0]), twinkle: twinkle() };
    };
    r.q = find('quetzalcoatlus');
    r.g = find('geyser');
    // a first find pays a star even when the drifting view found it (it is found for good, #109 review); finding it
    // again while the view drifts pays nothing, finding it again himself is free play (one star)
    {
      const L = G.lookout, s = T.all().find((x) => x.id === 'quetzalcoatlus'), DRIFT = 10 + 5, stars = spy(G, 'giveStar');
      const look = (idle, first, clock = true) => {
        if (first) S.found = S.found.filter((x) => x !== s.id);
        L.said.delete(s.id); L.paid.set(s.id, G.time - 1000); L.idle = idle; if (clock) G.freeStarT = 0;
        const n0 = stars.calls.length; L._found(s); return stars.calls.length - n0;
      };
      r.drift = s ? { firstDrift: look(DRIFT, true), againDrift: look(DRIFT, false), againOwn: look(0, false), soonAgain: look(0, false, false), found: S.found.includes(s.id) } : null;
      stars.off();
    }
    G.closeLook();
    H.until(() => G.mode === 'play', 10);
    // a sight that cannot be found where he is (the Deinosuchus lives on the beach; the fireflies come out at night) does
    // not make the binoculars twinkle here, and the clock only brings one that lives here (review of #109)
    {
      const was = [...S.sights], beach = !!G.world.theme.water, ff = T._fits('fireflies', false);
      S.sights = [...was, 'deinosuchus', 'fireflies']; T.update(0); T.clockT = 0; T._clock(0.02);
      const tw = twinkle(), un = T.unseen(), next = T.nextLater();
      S.sights = was; T.clockT = 0; T._clock(0.02);
      r.away = { beach, night: G.night, tw, un, next, nextFits: next === null || T._fits(next, false), ff, back: !twinkle() || T.unseen().length > 0 };
    }
    // saved: after a reload both are there and found, and a third that arrives now twinkles across a reload too
    T.arriveNext(); G.persist();
    H = await reloadFrom(H, { seed, params: PAGE }); G = H.G; S = G.save;
    H.until(() => G.started && G.mode === 'play', 30);
    H.step(2);
    r.back = { sights: S.sights.join(), found: ['quetzalcoatlus', 'geyser'].every((id) => S.found.includes(id)), twinkle: G.hud.lookBtn.classList.contains('new') };
  } catch (e) { r.err = String(e?.stack ?? e).slice(0, 300); }
}
check('later sights (#109): a new park has only today\'s fourteen, nothing of the later ones shows, the binoculars do not twinkle',
  ok(A, (r) => r.fresh.arrived === 0 && !r.fresh.findable.length && !r.fresh.shown && !r.fresh.perches && !r.fresh.twinkle), A.map((r) => ({ seed: r.seed, fresh: r.fresh, err: r.err })));
check('…the play clock runs while he plays in the park, and stands still in the binoculars, with nobody touching, and at night',
  ok(A, (r) => r.clock.played > 1 && r.clock.looking === 0 && r.clock.still === 0 && r.clock.night === 0), A.map((r) => r.clock));
check('…the first later sight arrives on the play clock: not before its time, not right after a gift box, and then it does (the binoculars twinkle)',
  ok(A, (r) => r.first.early === 0 && r.first.afterGift.n === 0 && r.first.afterGift.noticed && r.first.came && r.first.id === 'quetzalcoatlus' && Math.abs(r.first.at) < 5 && r.first.twinkle), A.map((r) => r.first));
check('…the next one waits half an hour of play after the last, then arrives (the geyser); no button came by the clock meanwhile',
  ok(A, (r) => r.next.soon === 1 && r.next.second && r.next.id === 'geyser' && r.next.open), A.map((r) => r.next));
check('…the geyser stands behind the fence, apart from the other things there, and it can be seen',
  ok(A, (r) => r.placed.on && r.placed.out > 1.2 && r.placed.gap > 1 && r.placed.shows > 0), A.map((r) => r.placed));
check('…the Quetzalcoatlus high in the sky (easy) is found and named; the binoculars still twinkle for the geyser',
  ok(A, (r) => r.q.level === 1 && r.q.said && r.q.found && r.q.names.includes('Quetzalcoatlus') && r.q.twinkle), A.map((r) => r.q));
check('…the geyser (medium: only while it spouts) is found and named, and the twinkle goes',
  ok(A, (r) => r.g.level === 2 && r.g.said && r.g.found && r.g.names.some((n) => ['Geyser', 'Geiser'].includes(n)) && !r.g.twinkle), A.map((r) => r.g));
check('…a first find pays its star also when the drifting view found it (found for good); again while drifting pays nothing, again himself one star, and not again within the park\'s free-star half minute',
  ok(A, (r) => r.drift.firstDrift === 1 && r.drift.found && r.drift.againDrift === 0 && r.drift.againOwn === 1 && r.drift.soonAgain === 0), A.map((r) => r.drift));
check('…a sight that lives elsewhere, or only at night, does not make the binoculars twinkle here by day; the next to come always lives here',
  ok(A, (r) => (r.away.beach || !r.away.un.includes('deinosuchus')) && (r.away.night || !r.away.un.includes('fireflies')) && r.away.tw === r.away.un.length > 0 && r.away.nextFits && r.away.back), A.map((r) => r.away));
check('…the sights that arrived survive a reload, and so does the twinkle for one not found yet',
  ok(A, (r) => r.back.sights === 'quetzalcoatlus,geyser,gallimimus' && r.back.found && r.back.twinkle), A.map((r) => r.back));
check('…no step of the first five threw', A.every((r) => !r.err), A.filter((r) => r.err));

// ---------------------------------------------------------------- part 2: the second five
const L9 = LATER_SIGHTS.slice(9), due = [9, 10, 11, 12, 13].map((n) => sightDue(n)), gap = SIGHT_GAP * 60;
const rows = [];
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'new-sight', seed, params: PAGE }), G = H.G, S = G.save;
  H.until(() => G.started && G.actors.length === 2 && G.mode === 'play', 60);
  const r = { seed }; rows.push(r);
  try {
    // (a stage of its own: nothing new lands meanwhile; the first nine are here and found; every place is his)
    G._checkMeter = () => {}; S.settings.ouch = false; G.wishes.off = true; G.lookout.paid.clear();
    for (const a of ['beach', 'snow', 'jungle']) if (!S.unlocked.includes(a)) S.unlocked.push(a);
    S.sights = LATER_SIGHTS.slice(0, 9); S.found = [...new Set([...(S.found ?? []), ...S.sights])]; S.sightAt = 0; S.playT = 0;
    G.sights.key = ''; G.hud.refreshNew();
    const twinkle = () => G.hud.lookBtn.classList.contains('new');
    /** Bring the clock to the n-th time (it may come now), as if the last arrival was long enough ago. */
    const clockTo = (sec) => { S.playT = Math.max(sec, S.sightAt + gap) + 5; G.sights.newsAt = -Infinity; };
    const travel = (id) => {
      H.until(() => G.canTravel(id) || S.area === id, 30);
      if (S.area !== id) G.goToArea(id);
      const ok = H.until(() => S.area === id && !G.travelling && G.mode === 'play', 30);
      H.step(1); // (the sights rebuild for the new place in their own step)
      return ok;
    };
    const hereNow = () => L9.filter((id) => G.sights.here(id));
    // found the usual way: the glass held on it (as a child holds it still), named, a first find's star (stars counted)
    const find = (id, tries = 3) => {
      // (only this one can pay: the older sights are found and paid already, and free play pays nothing meanwhile)
      const F = S.found, Lk = G.lookout; G.freeStarT = 1e9;
      for (const k of Object.keys(G.sights.pos)) if (!L9.includes(k)) { if (!F.includes(k)) F.push(k); Lk.paid.set(k, G.time); }
      const s0 = S.stars;
      let said = false, level = null;
      for (let k = 0; k < tries && !said; k++) {
        if (!H.until(() => G.sights.all().some((s) => s.id === id), 120)) break;
        level = G.sights.all().find((s) => s.id === id)?.level ?? null;
        if (G.mode !== 'look') G.openLook();
        const aim = () => { const B = G.world.binoc, s = G.sights.all().find((x) => x.id === id); if (!s || !B) return; const v = s.pos.clone().sub(G.camera.position);
          B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = 16; Lk.idle = -1.5; G.idle = 0; };
        Lk.aim = null; aim(); const f = G.every(aim);
        said = H.until(() => Lk.said.has(id) || !G.sights.all().some((s) => s.id === id), 40) && Lk.said.has(id);
        G.unwatch(f);
      }
      const out = { id, level, said, found: S.found.includes(id), stars: S.stars - s0 };
      G.freeStarT = 0;
      if (G.mode === 'look') G.closeLook();
      H.until(() => G.mode === 'play', 10);
      return out;
    };

    // the valley: the Dimetrodon is the first of the five that lives here (the jungle's Microraptor waits); not before its time
    // (the clock first notices the stage's own news, the places unlocked above; else its quiet minutes, not the due time,
    // would hold the sight back and "not before its time" could not fail)
    H.step(2);
    clockTo(due[0] - 45); S.playT = due[0] - 40;
    H.step(3);
    const early = S.sights.length;
    // nor at night, nor while a gift box is on its way: only in a quiet moment in the park (#109). (Each time the clock
    // first notices the change of scene, so the quiet minutes cannot be what holds the sight back.)
    G.setNight(true); H.until(() => G.night, 10); H.step(2);
    clockTo(due[0]); H.step(3);
    const atNight = S.sights.length;
    S.playT = due[0] - 40; // (not yet due when the morning comes: that is a quiet moment too)
    G.setNight(false); H.until(() => !G.night && G.mode === 'play', 20); H.step(2);
    G.presentFlying = true; clockTo(due[0]); H.step(3);
    const flying = S.sights.length;
    G.presentFlying = false;
    clockTo(due[0]);
    const came = H.until(() => S.sights.length === 10, 20);
    r.d = { early, atNight, flying, came, id: S.sights[9], twinkle: twinkle() };
    r.fd = find('dimetrodon'); r.fd.twinkle = twinkle();
    clockTo(due[1]); H.step(3);
    r.valley = { n: S.sights.length, next: G.sights.nextLater(), here: hereNow() };
    // the jungle: the Microraptor comes, clinging to a tree
    const tj = travel('jungle'); clockTo(due[1]);
    const cj = H.until(() => S.sights.length === 11, 20);
    r.j = { tj, cj, id: S.sights[10], here: hereNow(), trees: G.sights._trees().length };
    r.fm = find('microraptor');
    // the beach: the Mosasaurus, then the Rhamphorhynchus
    const tb = travel('beach'); clockTo(due[2]);
    const cb1 = H.until(() => S.sights.length === 12, 20);
    clockTo(due[3]);
    const cb2 = H.until(() => S.sights.length === 13, 20);
    r.b = { tb, cb1, cb2, ids: S.sights.slice(11), here: hereNow() };
    r.fmo = find('mosasaur');
    r.frh = find('rhamphorhynchus', 4);
    r.fish = H.until(() => G.sights.rh.phase === 'fly' && G.sights.rhampho.userData.fish.visible, 90);
    // the snow: the Pachyrhinosaurus herd on the far hill; nothing of the beach, the jungle or the warm rock here
    const ts = travel('snow'); clockTo(due[4]);
    const cs = H.until(() => S.sights.length === 14, 20);
    r.sn = { ts, cs, id: S.sights[13], here: hereNow(), rock: G.sights.spot.dimetrodon.on, dim: G.sights.dimetro.visible, twinkle: twinkle() };
    r.fp = find('pachyrhinosaurus', 4); r.fp.twinkle = twinkle();
    r.herds = H.until(() => G.sights.gal.u >= 0, 240) && G.sights.pc.u < 0;
    r.all = { n: S.sights.length, next: G.sights.nextLater() };
  } catch (e) { r.err = String(e?.stack ?? e).slice(0, 300); }
}
check('later sights, the second five: in the valley the Dimetrodon comes first (the Microraptor lives in the jungle), on its time (not before it, not at night, not while a gift box flies in), and the binoculars twinkle',
  ok(rows, (r) => r.d.early === 9 && r.d.atNight === 9 && r.d.flying === 9 && r.d.came && r.d.id === 'dimetrodon' && r.d.twinkle), rows.map((r) => ({ seed: r.seed, d: r.d, err: r.err })));
check('…the Dimetrodon on its warm rock behind the park (medium) is found and named; a first find pays a star; the twinkle goes',
  ok(rows, (r) => r.fd.level === 2 && r.fd.said && r.fd.found && r.fd.stars === 1 && !r.fd.twinkle), rows.map((r) => r.fd));
check('…and nothing else comes in the valley: the other four live elsewhere (the beach, the snow, the jungle)',
  ok(rows, (r) => r.valley.n === 10 && r.valley.next === null && r.valley.here.join() === 'dimetrodon'), rows.map((r) => r.valley));
check('…in the jungle the Microraptor comes; there it can be found, and so can the Dimetrodon',
  ok(rows, (r) => r.j.tj && r.j.cj && r.j.id === 'microraptor' && r.j.here.join() === 'microraptor,dimetrodon' && r.j.trees > 2), rows.map((r) => r.j));
check('…the Microraptor on a tree trunk (medium) is found and named, and pays its star', ok(rows, (r) => r.fm.level === 2 && r.fm.said && r.fm.found && r.fm.stars === 1), rows.map((r) => r.fm));
check('…on the beach the Mosasaurus comes, and the Rhamphorhynchus after it; the Microraptor is not found here',
  ok(rows, (r) => r.b.tb && r.b.cb1 && r.b.cb2 && r.b.ids.join() === 'mosasaur,rhamphorhynchus' && r.b.here.join() === 'mosasaur,rhamphorhynchus,dimetrodon'), rows.map((r) => r.b));
check('…the Mosasaurus far out in the lagoon (easy) is found and named, and pays its star', ok(rows, (r) => r.fmo.level === 1 && r.fmo.said && r.fmo.found && r.fmo.stars === 1), rows.map((r) => r.fmo));
check('…the Rhamphorhynchus skimming the water (medium) is found and named, and pays its star', ok(rows, (r) => r.frh.level === 2 && r.frh.said && r.frh.found && r.frh.stars === 1), rows.map((r) => r.frh));
check('…and it flies on with a fish it caught', ok(rows, (r) => r.fish), rows.map((r) => r.fish));
check('…in the snow the Pachyrhinosaurus come; only they can be found here (no Dimetrodon, no rock for it), and the binoculars twinkle',
  ok(rows, (r) => r.sn.ts && r.sn.cs && r.sn.id === 'pachyrhinosaurus' && r.sn.here.join() === 'pachyrhinosaurus' && !r.sn.rock && !r.sn.dim && r.sn.twinkle), rows.map((r) => r.sn));
check('…the Pachyrhinosaurus walking along the far hill (medium) are found and named, and pay their star; the twinkle goes',
  ok(rows, (r) => r.fp.level === 2 && r.fp.said && r.fp.found && r.fp.stars === 1 && !r.fp.twinkle), rows.map((r) => r.fp));
check('…the Gallimimus run there too, taking turns with them on the hill (never both at once)', ok(rows, (r) => r.herds), rows.map((r) => r.herds));
check('…all fourteen have come, and the clock brings nothing more', ok(rows, (r) => r.all.n === 14 && r.all.next === null), rows.map((r) => r.all));
check('…no step of the second five threw', rows.every((r) => !r.err), rows.filter((r) => r.err));
