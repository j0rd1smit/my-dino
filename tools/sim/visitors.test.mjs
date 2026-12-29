// The visitors (#110) in node: a Pteranodon that lands on the perch, a plesiosaur that comes up in the pond. Neither
// comes without its perch or pond; the Pteranodon lands on the ledge, sits and flies off again; a tap on either is safe
// and pays nothing (a flap; a peekaboo to the other side of the pond); night, a close-up, an area switch and a reload
// send them away (nothing about them is saved, only `learn`: he has tapped one, so its hand does not come again). The
// browser's visitors section (tools/smoke-visitors.mjs) keeps only what needs the page's layout: nothing of the HUD
// lies over the Pteranodon on its perch where he taps it. The reload here is `reloadFrom` (the save as stored, in a
// new game), weaker than the page's.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, xy, tap, reloadFrom } from './lib-story.mjs';
import { PTERO } from '../../src/world/visitors.js';

hushConsole();
const PARAMS = 'calm=weather,games&still=0';
const W = 1180, HH = 820;
/** A stage of its own: nothing new lands, nobody asks for anything, no ouch, no button by the clock. */
const ready = (H) => {
  const { G } = H;
  H.until(() => G.started && G.actors.length === 3 && G.mode === 'play', 60);
  G.save.settings.ouch = false; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true); G._checkMeter = () => {}; G.save.playT = -1e9;
};
const calm = (G) => { for (const a of G.actors) { if (a.fav) G.favourites._end?.(a.fav); a.stop(); a.setState('idle'); a.idleFor = 60; } };
const st = (G) => JSON.stringify({ stars: G.save.stars, xp: G.save.dinos.reduce((s, d) => s + d.xp, 0), rewards: G.save.rewards });
const sitting = (G) => G.visitors.here.ptero === 'sit';
/** Where on the screen to touch a world point (f gives it), with nothing in front of it: a dinosaur in the way walks
 * off to a front corner (its hit spheres follow on the next frame), toys go home. */
function aimAt(H, f) {
  const { G } = H;
  let r = null;
  for (let k = 0; k < 4; k++) {
    G.items.clear();
    const V = G.visitors, [x, y] = xy(H, f()), ray = G._ray(x, y), a = G._pickActor(ray);
    if (a) { const b = G.world.bounds; a.stop(); a.pos.set((k % 2 ? -1 : 1) * 0.8 * b.rx, 0, 0.6 * b.rz); a._place(); a.setState('idle'); a.idleFor = 60; }
    r = { x, y, pick: V.pick(ray), actor: a?.data.sp ?? null, item: G.items.pick(ray)?.kind ?? null, taps: V.taps };
    if (!r.actor) return r;
    H.step(0.5);
  }
  return r;
}

const R = { none: [], perch: [], sat: [], tapP: [], perchTap: [], left: [], night: [], visit: [], plesio: [], peek: [], gone: [], area: [], reload: [] };
for (const seed of seeds()) {
  let H = await makeGame({ scenario: 'play-together', seed, w: W, h: HH, params: PARAMS }), G = H.G;
  ready(H);

  // 1. never without its perch or its pond
  G.visitors.callNow('ptero'); G.visitors.callNow('plesio'); H.step(3);
  R.none.push({ seed, here: { ...G.visitors.here }, visits: { ...G.visitors.visits }, shown: G.visitors.ptero.visible || G.visitors.plesio.visible });

  // 2. the perch: put in the park like any decoration, just inside the fence at the back, where its visitor will be seen
  {
    G.save.unlocked.push('perch'); G.hud.refreshTray?.(); const it = G.decor.add('perch'); G._decorChanged();
    const p = it.pos.clone().setY(2.4).project(G.camera);
    R.perch.push({ seed, owned: G.decorOwned.includes('perch'), saved: G.here.decor.some((d) => d.id === 'perch'), solid: it.solid, v: it.v, top: [p.x, p.y] });
  }

  // 3. the Pteranodon flies in, lands on the ledge, folds its wings; the dinosaurs look up; the hand shows it the first time
  {
    calm(G);
    const V = G.visitors, f = V._everybodyLooks.bind(V); let looks = 0;
    V._everybodyLooks = (t, s) => { f(t, s); looks += G.actors.filter((a) => a.lookTarget === t).length; };
    V.callNow('ptero');
    const flew = H.until(() => V.here.ptero === 'in', 20);
    const landed = flew && H.until(() => sitting(G), 30);
    if (landed) H.until(() => G.coach.log.some((e) => e.skill === 'ptero'), 8); // (the hand comes once the coach may show one: ui/coach.js)
    if (landed) H.until(() => V.ptero.userData.fold.visible, 8); // (sitting, it now and then stretches its wings open for a moment)
    const it = G.decor.list.find((o) => o.id === 'perch'), top = it.pos.clone().setY(it.obj.position.y + 1.3 * it.obj.scale.y);
    R.sat.push({ seed, flew, landed, off: V.ptero.position.distanceTo(top), folded: V.ptero.userData.fold.visible, looks, tip: G.coach.log.filter((e) => e.skill === 'ptero').length, visits: V.visits.ptero });
  }

  // 4. a tap on it: it flaps and calls, stays, and nothing is paid; a tap on the perch makes it flap too
  {
    calm(G);
    const V = G.visitors, f = V._flap.bind(V); let flaps = 0;
    V._flap = (t) => { if (V.pt.st === 'sit') flaps++; f(t); };
    const at = aimAt(H, () => V.ptero.position.clone().setY(V.ptero.position.y + 0.6));
    const before = st(G);
    if (at.pick === 'ptero' && !at.actor && !at.item) tap(H, at.x, at.y);
    H.step(0.05);
    const flap = { flaps, taps: V.taps, st: V.here.ptero };
    H.step(2.5);
    R.tapP.push({ seed, at, flap, sits: sitting(G), same: before === st(G) });
    V.pt.act = null; G.decor.poke(G.decor.list.find((o) => o.id === 'perch'));
    R.perchTap.push({ seed, act: V.pt.act });
  }

  // 5. after a while it crouches, vaults off and flies away; the next visit is minutes away
  {
    const V = G.visitors;
    V.pt.act = null; V.pt.stay = 0;
    const left = H.until(() => V.here.ptero === 'off', 10) && H.until(() => V.here.ptero === 'away', 30);
    R.left.push({ seed, left, wait: V.pt.wait, again: PTERO.again, shown: V.ptero.visible });
  }

  // 6. night: it flies off, and none comes while it is dark
  {
    calm(G);
    const V = G.visitors;
    V.callNow('ptero'); const sat = H.until(() => sitting(G), 30);
    G.setNight(true);
    const off = H.until(() => G.night && V.here.ptero === 'away', 30);
    V.callNow('ptero'); const v0 = V.visits.ptero; H.step(3);
    R.night.push({ seed, sat, off, here: V.here.ptero, more: V.visits.ptero - v0 });
    G.setNight(false);
    H.until(() => !G.night && G.mode === 'play' && G.world.night < 0.2, 30);
  }

  // 7. a close-up: it flies off (the park is not where he is looking)
  {
    calm(G);
    const V = G.visitors;
    V.callNow('ptero'); const sat = H.until(() => sitting(G), 30);
    G.openVisit(G.actors.find((a) => !a.asleep));
    const off = H.until(() => G.mode === 'visit', 10) && H.until(() => V.here.ptero === 'away', 30);
    G.closeVisit(); H.until(() => G.mode === 'play', 10);
    R.visit.push({ seed, sat, off });
  }

  // 8. the plesiosaur: not while a dinosaur stands at the pond; then it comes up in it, its head above the water
  // reaching forward on a low neck (like a periscope: an upright swan neck was wrong), its body a shape below; the
  // dinosaurs look
  let yaw0 = 0;
  {
    calm(G);
    const V = G.visitors, b = G.world.bounds;
    G.save.unlocked.push('pond');
    const it = G.decor.add('pond', new (G.camera.position.constructor)(-0.3 * b.rx, 0, -0.45 * b.rz)); G._decorChanged();
    const a = G.actors[0]; a.stop(); a.pos.set(it.pos.x + 0.2, 0, it.pos.z); a._place(); a.setState('idle'); a.idleFor = 60; V.callNow('plesio');
    H.step(3);
    const blocked = { here: V.here.plesio, visits: V.visits.plesio };
    G.actors.forEach((x, i) => { x.stop(); x.pos.set((0.25 + 0.25 * i) * b.rx, 0, 0.1 * b.rz); x._place(); x.setState('idle'); x.idleFor = 60; }); // (to the side: nobody between the child and the pond)
    let looks = 0; const f = V._everybodyLooks.bind(V);
    V._everybodyLooks = (t, s) => { f(t, s); looks += G.actors.filter((q) => q.lookTarget === t).length; };
    const rose = H.until(() => V.here.plesio === 'up', 30);
    if (rose) H.until(() => G.coach.log.some((e) => e.skill === 'plesio'), 8);
    yaw0 = V.pl.yaw;
    R.plesio.push({ seed, blocked, rose, head: V.plHead.y - 0.088, ahead: Math.hypot(V.plHead.x - V.plesio.position.x, V.plHead.z - V.plesio.position.z),
      headInPond: Math.hypot(V.plHead.x - it.pos.x, V.plHead.z - it.pos.z), inPond: Math.hypot(V.plesio.position.x - it.pos.x, V.plesio.position.z - it.pos.z),
      shadow: !!V.shadow.visible, looks, tip: G.coach.log.filter((e) => e.skill === 'plesio').length });
  }

  // 9. a tap on it: a splash, it dives and comes up on the other side of the pond (peekaboo), nothing paid; after a
  // while it dives for good
  {
    const V = G.visitors;
    V.pl.stay = 1e9; // (it stays up while the step aims)
    const held = G.actors.filter((a) => !a.frozen); held.forEach((a) => { a.frozen = true; }); // (they hold still from the aim to the tap, #125)
    const pat = aimAt(H, () => V.plHead.clone().lerp(V.plesio.position, 0.55)); // (the middle of its neck: the head swings as it looks round)
    const b2 = st(G);
    if (pat.pick === 'plesio' && !pat.actor && !pat.item) tap(H, pat.x, pat.y);
    H.step(0.05);
    const taps = V.taps;
    const dived = H.until(() => V.pl.st === 'dive' || V.pl.st === 'wait', 5);
    held.forEach((a) => { a.frozen = false; });
    const back = dived && H.until(() => V.here.plesio === 'up', 30);
    const turned = Math.abs(Math.atan2(Math.sin(V.pl.yaw - yaw0), Math.cos(V.pl.yaw - yaw0)));
    R.peek.push({ seed, pat, taps, dived, back, turned, same: b2 === st(G) });
    V.pl.stay = 0;
    R.gone.push({ seed, gone: H.until(() => V.here.plesio === 'away' && !V.plesio.visible, 30) });
  }

  // 10. an area switch: gone at once (behind the closed window), and back in the park none is left over
  {
    calm(G);
    const V = G.visitors;
    V.callNow('ptero'); const sat = H.until(() => sitting(G), 30);
    G._openArea('beach', false); G.goToArea('beach');
    const swapped = H.until(() => G.save.area === 'beach' && !G.travelling, 30);
    const away = { here: { ...V.here }, shown: V.ptero.visible || V.plesio.visible };
    G.goToArea('valley');
    H.until(() => G.save.area === 'valley' && !G.travelling && G.mode === 'play', 30);
    R.area.push({ seed, sat, swapped, away, home: { here: { ...V.here }, perch: G.decor.has('perch'), pond: G.decor.has('pond') } });
  }

  // 11. a reload: nothing about visitors is saved; the hand does not show the Pteranodon a second time
  {
    calm(G);
    G.visitors.callNow('ptero'); const sat = H.until(() => sitting(G), 30);
    G.persist();
    const saved = JSON.stringify(G.save);
    H = await reloadFrom(H, { seed, w: W, h: HH, params: PARAMS }); G = H.G;
    ready(H);
    const fresh = { here: { ...G.visitors.here }, shown: G.visitors.ptero.visible, perch: G.decor.has('perch') };
    calm(G);
    G.visitors.callNow('ptero');
    const again = H.until(() => sitting(G), 30);
    R.reload.push({ seed, sat, savedClean: !/visitor|ptero"|plesio"/.test(saved.replace(/"learn":\{[^}]*\}/, '')), fresh, again,
      tips: [G.save.learn.ptero, G.save.learn.plesio, G.coach.log.filter((e) => e.skill === 'ptero').length].join() });
  }
}

check('visitors (#110): no Pteranodon without a perch and no plesiosaur without a pond',
  R.none.every((r) => r.here.ptero === 'away' && r.here.plesio === 'away' && !r.visits.ptero && !r.visits.plesio && !r.shown), R.none);
check('…the perch can be placed: in the places pocket, in the park (dinosaurs walk round it), saved, its head room on screen',
  R.perch.every((p) => p.owned && p.saved && p.solid > 0 && p.v < 0 && Math.abs(p.top[0]) < 0.95 && p.top[1] < 0.95), R.perch);
check('…a Pteranodon flies in and lands on the perch (wings folded), the dinosaurs look up at it, the hand shows it the first time',
  R.sat.every((s) => s.landed && s.off < 0.05 && s.folded && s.looks >= 1 && s.tip === 1 && s.visits === 1), R.sat);
check('…a tap on it: it flaps its wings and calls, stays on the perch, and nothing is paid',
  R.tapP.every((t) => t.at.pick === 'ptero' && !t.at.actor && !t.at.item && t.flap.taps === t.at.taps + 1 && t.flap.flaps === 1 && t.sits && t.same), R.tapP);
check('…a tap on the perch makes it flap too', R.perchTap.every((p) => p.act === 'flap'), R.perchTap);
check('…after a while it flies off, and the next visit is minutes away',
  R.left.every((l) => l.left && !l.shown && l.wait >= l.again[0] - 1 && l.wait <= l.again[1]), R.left);
check('…at night it flies off, and none comes while it is dark', R.night.every((n) => n.sat && n.off && n.here === 'away' && n.more === 0), R.night);
check('…a close-up sends it off', R.visit.every((v) => v.sat && v.off), R.visit);
check('…no plesiosaur while a dinosaur stands at the pond; then it comes up in it, its head above the water reaching forward on a low neck, its body a shape below, the dinosaurs look',
  R.plesio.every((u) => u.blocked.here === 'away' && u.blocked.visits === 0 && u.rose && u.head > 0.18 && u.head < u.ahead && u.ahead > 0.6 && u.headInPond < 0.86 && u.inPond < 0.5 && u.shadow && u.looks >= 1 && u.tip === 1), R.plesio);
check('…a tap on it: a splash, it dives and comes up on the other side of the pond (peekaboo), nothing paid',
  R.peek.every((p) => p.pat.pick === 'plesio' && !p.pat.actor && !p.pat.item && p.taps === p.pat.taps + 1 && p.dived && p.back && p.turned > 2 && p.same), R.peek);
check('…and after a while it dives for good', R.gone.every((g) => g.gone), R.gone);
check('…an area switch: the visitor is simply gone; back home the perch and the pond are still there, and nobody is on them',
  R.area.every((a) => a.sat && a.swapped && a.away.here.ptero === 'away' && a.away.here.plesio === 'away' && !a.away.shown && a.home.here.ptero === 'away' && a.home.perch && a.home.pond), R.area);
check('…a reload (the save as stored, in a new game): nothing of the visitors is saved (only that he tapped each, `learn`); it comes again, and the hand does not',
  R.reload.every((r) => r.sat && r.savedClean && r.fresh.here.ptero === 'away' && !r.fresh.shown && r.fresh.perch && r.again && r.tips === '1,1,0'), R.reload);
