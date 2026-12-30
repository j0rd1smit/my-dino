// The story's phone held sideways (#184 wave 2, job J4): the rules of tools/smoke.mjs `section('story')` lines
// ~1653–1801 (#70, #65, #67, #82, #66), in node. A park of three grown-ups and a kid from the story's inline save (copied
// here) on a phone held sideways (844 × 390), turned upright and back with the kit's `resize`; every check line covers
// all seeds (SEEDS=10 for ten; V=1 prints what each seed saw).
// Node has no layout: the HUD's insets are fixed (the ledge, the rail: 100 px) and the name along the top of a close-up
// has no rectangle. So what the framing does with the real insets stays in the browser (the park taking the lawn, a turn
// at night), and so do the band the name leaves at the top (the badge check gives the name a place of its own here),
// the tail of a bubble as drawn (pixels) and the door's CSS.
import { makeGame, hushConsole, seeds, resize } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();

const ALL = () => Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
/** smoke.mjs ~1655: a grown T. rex and a grown Stegosaurus (their favourite things in the park) and a Triceratops kid. */
const three = () => ({ v: 4, open: ALL(), unlocked: ['look', 'roarrock', 'sunrock'], intro: 9, settings: { ouch: false, poop: false },
  dinos: [['trex', 120], ['triceratops', 25], ['stegosaurus', 90]].map(([x, xp], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true, since: 1000 + i })) });

// ---- results: one line per check, over all seeds
const R = new Map();
let seed = 0;
const note = (name, ok, info) => { if (!R.has(name)) R.set(name, []); R.get(name).push({ seed, ok: !!ok, info }); };

async function phone() {
  const H = await makeGame({ save: three(), seed, w: 844, h: 390 }), { G, step, until, untilAsync } = H, W = G.world;
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  // (a present waiting is the thing to do, and no close-up opens meanwhile (#66): opened, its scene over; a growing-up show over too)
  const noPresent = async () => {
    until(() => !G.growShow, 90);
    if (G.present || G.presentFlying) { until(() => G.present?.prop.landed, 20); G.openPresent(); await untilAsync(() => !G.rewards.active && G.mode === 'play', 90); }
  };
  // (a mouse wheel over the park: happy-dom's WheelEvent has no clientX/clientY, and the game zooms about the point under it)
  const wheel = (x, y, dy) => { const e = new H.win.WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true }); Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y } }); return G.canvas.dispatchEvent(e); };
  step(6); await noPresent();

  // phones (#70): the camera steps back until the biggest takes no more than about a third of the width, and the park takes
  // the lawn that leaves (measured with the park's own camera, wherever the eased one is right now)
  const frame = () => {
    const c = G.camera.clone(); c.fov = W.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(W.camBase); c.lookAt(W.camLook); c.updateMatrixWorld();
    const big = G.actors.reduce((m, a) => Math.max(m, a.model.dims.length * a.model.scale), 0), p = (x) => W.camLook.clone().setY(0).setX(x).project(c).x;
    return { rx: +W.bounds.rx.toFixed(2), rz: +W.bounds.rz.toFixed(2), wide: +((p(big / 2) - p(-big / 2)) / 2).toFixed(2), pitch: +Math.atan2(W.camBase.y - W.camLook.y, W.camBase.z - W.camLook.z).toFixed(2) };
  };
  const f = frame();
  // (the half of smoke.mjs ~1673 node can prove: the steeper look. With the fixed insets here the park alone keeps the
  // biggest under a third of the width, its size limit never binds (switched off, the same 0.25): that half, and the lawn
  // the park takes, stay with the browser's real insets. ~1676, the smallest one easy to touch, is not ported: at this
  // framing its own body is 33 px round, so 16 px beside its middle is on it without the finger's 22-px floor)
  note('a phone held sideways: three grown-ups are seen from higher up, the look steeper (the biggest at most a third of the width, and the lawn the park takes: the browser, with the real insets)', f.pitch > 0.5, f);
  resize(H, 1180, 820);
  const t = frame();
  note('…on a tablet the park is framed as before (the steeper look is for phones only)', W.view.width === 1180 && t.pitch < 0.4, t);
  // (camera review: upright, a Brachiosaurus's length sent the camera 45 m back and the baby was 10 × 18 px. The floor wins over
  // the size limits; the park itself must still fit the screen, which then decides)
  resize(H, 844, 390);
  {
    const out = {};
    for (const m of [0, undefined]) {
      W.tune = m === undefined ? null : { minPx: m }; W.setHerd(30, 1.5, 14, 0.45);
      const c = G.camera.clone(); c.fov = W.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(W.camBase); c.lookAt(W.camLook); c.updateMatrixWorld();
      out[m === 0 ? 'off' : 'on'] = Math.round((W.camLook.clone().setY(0.45).project(c).y - W.camLook.clone().setY(0).project(c).y) / 2 * innerHeight);
    }
    W.tune = null; G._herdChanged();
    note('…a very long grown-up and a baby: the camera stops stepping back for the long one where the baby would get too small to see', out.on >= 25 && out.on > 3 * out.off, out);
  }

  // the way back (#65): whatever moved the camera, the way back is the whole park for the screen as it is now
  wheel(420, 200, -400); step(1);
  const z0 = W.zoom;
  resize(H, 390, 844); resize(H, 844, 390);
  note('turning the phone upright and back: a zoom ends, the camera goes to the park\'s own view for the screen', z0 > 1.2 && W.zoom === 1 && W.pan.length() === 0 && !W.camFocus, { z0: +z0.toFixed(2), zoom: W.zoom, can: G._canZoom() });
  await noPresent();
  { // the binoculars, turned with the phone, aim again: from the new standpoint, with the field of view for the new shape (#82)
    // (the glass may not hold on to a find or drift meanwhile: lookout.on off while the screen turns; the aim is set by resize())
    const aim = () => { const B = W.binoc, d = W.camLook.clone().sub(W.camBase); return B && { fov: +B.fov.toFixed(1), pitch: +B.pitch.toFixed(2), want: +Math.atan2(d.y, Math.hypot(d.x, d.z)).toFixed(2) }; };
    G.openLook(); const opened = G.mode; G.lookout.on = false; if (W.binoc) W.binoc.pitch = -0.7;
    resize(H, 390, 844);
    const up = aim();
    if (W.binoc) W.binoc.pitch = -0.7;
    resize(H, 844, 390);
    const side = aim();
    G.lookout.on = true; G.closeLook(); step(0.5);
    note('the binoculars turned with the phone aim again for the new shape: wider upright, from the new standpoint (#82)', opened === 'look' && up?.fov === 24 && Math.abs(up.pitch - up.want) < 0.05 && side?.fov === 13 && Math.abs(side.pitch - side.want) < 0.05, { opened, up, side });
  }
  {
    const a = G.actors.find((x) => !x.asleep); G.select(a, false);
    const a0 = G.openVisit(a) && G.mode === 'visit';
    const fo = JSON.stringify(W.camFocus?.pos ?? null);
    resize(H, 390, 844);
    const F = W.camFocus, c = G.camera.clone();
    let turned = null;
    if (F) { c.fov = W.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(F.pos); c.lookAt(F.look); c.updateMatrixWorld(); const p = G.visit.actor.centre().project(c); turned = { moved: JSON.stringify(F.pos) !== fo, x: +p.x.toFixed(2), y: +p.y.toFixed(2) }; }
    note('…a close-up turned with the phone frames its dinosaur again for the new shape', a0 && turned?.moved && Math.abs(turned.x) < 0.6 && Math.abs(turned.y) < 0.8, { a0, turned });
    wheel(195, 400, -400); // (the wheel does nothing in a close-up)
    G.closeVisit(); step(0.1);
    note('…and closing it lands on the whole park', G.mode === 'play' && !W.camFocus && W.zoom === 1, { mode: G.mode, focus: !!W.camFocus, zoom: W.zoom });
  }
  resize(H, 844, 390);
  // something that owned the camera ends some other way: the park takes the camera back
  G._closeUp(G.actors[0]);
  note('…a close-up nobody owns any more is undone', until(() => !W.camFocus, 5));

  // a thought bubble stays with its dinosaur whatever the camera does (#67), at a size that fits a phone
  const bub = () => {
    const a = G.visit.actor, b = a && G.fx.bubbles.find((x) => x.actor === a); if (!b) return null;
    const h = a.bubbleAnchor().project(G.camera), s = b.s.position.clone().project(G.camera), w = innerWidth, hh = innerHeight, px = (v) => [(v.x + 1) / 2 * w, (1 - v.y) / 2 * hh], [hx, hy] = px(h), [sx, sy] = px(s);
    const perM = hh / (2 * G.camera.position.distanceTo(b.s.position) * Math.tan(G.camera.fov * Math.PI / 360));
    return { d: Math.round(Math.hypot(sx - hx, sy - hy)), size: Math.round(b.s.scale.x * perM), short: Math.min(w, hh), cam: +G.world.camPos.distanceTo(G.world.camFocus?.pos ?? G.world.camPos).toFixed(2) };
  };
  await noPresent(); // (one may have come meanwhile: it comes first, #66)
  G.save.stars = 0;
  {
    const a = G.actors.find((x) => !x.asleep);
    G.wishes.off = false; G.wishes.start(a, 'cuddle'); G.wishes.off = true; G.select(a, false); G.openVisit(a); // (a wish the close-up answers: a sleepy one rests there, without its bubble, #135)
    step(0.3); // (half way: the camera still on its way to the close-up)
    const mid = bub();
    until(() => G.mode === 'visit' && W.camPos.distanceTo(W.camFocus.pos) < 0.05, 20);
    step(0.3); // (a few frames for the bubble to be placed where the camera now is)
    const end = bub();
    note('in a close-up the wish bubble stays beside the head, while the camera moves and after (#67; under the real name at the top: the browser)', mid && end && mid.cam > 0.3 && mid.d < 0.45 * mid.short && end.d < 0.45 * end.short && end.size <= 0.25 * end.short && end.size >= 50, { mid, end });
    G.closeVisit(); step(0.2);
  }
  { // a badge (the cross cloud of a squabble) in the tallest one's close-up on a short screen: beside its head, not on its eyes (#82)
    await noPresent();
    until(() => G.actors.some((x) => !x.asleep && !x.removed && x.stage === 2), 30);
    // (the name along the top of the close-up: its place on this phone, from its CSS (a pill of --btn × .7 at the top);
    // node has no layout, and with no band at the top the badge would simply hang above the head)
    const banner = G.hud.banner;
    banner.getBoundingClientRect = () => ({ left: 120, top: 10, width: 300, height: 42, right: 420, bottom: 52, x: 120, y: 10 });
    const a = G.actors.filter((x) => !x.asleep && !x.removed).reduce((m, x) => (x.model.dims.height * x.model.scale > m.model.dims.height * m.model.scale ? x : m));
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.select(a, false);
    const opened = G.openVisit(a) && G.visit.actor === a && a.data.sp;
    G.fx.badge(a, 'cloud', 1e6);
    until(() => G.mode === 'visit' && W.camPos.distanceTo(W.camFocus.pos) < 0.05, 20);
    step(0.3); // (a few frames for the badge to be placed where the camera now is)
    const b = G.fx.badges.find((x) => x.actor === a && x.kind === 'cloud');
    let bd = null;
    if (b) {
      const w = innerWidth, hh = innerHeight, px = (v) => { const p = v.clone().project(G.camera); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * hh]; };
      const [hx, hy] = px(a.model.boneWorld('head', a.pos.clone())), [ax, ay] = px(a.bubbleAnchor()), [bx, by] = px(b.s.position);
      const S = b.s.scale.x * hh / (2 * G.camera.position.distanceTo(b.s.position) * Math.tan(G.camera.fov * Math.PI / 360));
      bd = { head: [Math.round(hx), Math.round(hy)], above: [Math.round(ax), Math.round(ay)], badge: [Math.round(bx), Math.round(by)], size: Math.round(S), top: Math.round(G.fx.topPx()), aside: b.side ?? null };
    }
    // (on neither the head bone nor the point just above the head, where the badge hangs when there is room: so it is above the head, or beside it)
    const clear = (p) => Math.abs(bd.badge[0] - p[0]) > bd.size * 0.5 || Math.abs(bd.badge[1] - p[1]) > bd.size * 0.5;
    note('…a badge in a close-up on a short screen sits beside the head, not on its eyes (#82; with the name\'s band at the top given by the test)', opened && bd && bd.top > 50 && bd.aside != null && clear(bd.head) && clear(bd.above), { sp: opened, ...bd });
    G.fx.clearBadge(a, 'cloud'); G.closeVisit(); step(0.2);
    delete banner.getBoundingClientRect;
  }
  { // a bubble on the left of a head (the head near the right edge): the tail is drawn on the other side, the picture in it is not mirrored (#82)
    until(() => !W.camFocus, 10);
    const a = G.actors.find((x) => !x.asleep); a.stop(); a.setState('idle'); a.idleFor = 30; a.frozen = true; a.pos.set(W.bounds.rx * 0.8, 0, 0);
    const icon = G.icon('meadow'), bb = G.fx.bubble(a, icon, 30);
    const ok = until(() => bb.drawn === -1, 5);
    const left = G.fx._bubbleTex(icon, -1), right = G.fx._bubbleTex(icon, 1);
    note('…a bubble left of a head: the tail on the other side, the picture the right way round (#82; the tail as drawn: the browser\'s pixels)', ok && bb.tex === left && left !== right && bb.tex.repeat.x === 1, { drawn: bb.drawn, repeat: bb.tex?.repeat.x, own: bb.tex === left, two: left !== right });
    G.fx.clearBubble(a); a.frozen = false;
  }

  // a present on its way or waiting is the thing to do: no close-up meanwhile, and one never lands in a close-up (#66)
  step(0.5);
  G.save.stars = G.starsNeeded; G._checkMeter();
  const pr = () => ({ flying: !!G.presentFlying, present: !!G.present, mode: G.mode, stars: G.save.stars, need: G.starsNeeded, pending: G.here.pending, gs: !!G.growShow, rw: G.rewards.active, door: G.hud.door.className });
  note('a present flies in: the close-up door steps aside and does not open', G.presentFlying && G.openVisit() === false && G.mode === 'play', pr());
  until(() => G.present?.prop.landed && G.hud.door.classList.contains('away'), 20);
  step(2.5); // (and stays away while it waits: past the door's own refresh, once a second)
  note('…while it waits in the park the door stays away (it is hidden: the browser\'s CSS)', !!G.present && G.openVisit() === false && G.hud.door.classList.contains('away'), pr());
  G.openPresent();
  await untilAsync(() => !G.rewards.active && G.mode === 'play', 90);
  until(() => !G.hud.door.classList.contains('away'), 5);
  note('…opened: the door is back', !G.hud.door.classList.contains('away') && !G.present, pr());
  G.director.let('games'); // (that box held memory, the first game: the next moment waits a minute or until he opens the table, #191)
  G.openVisit(); G.here.pending = { kind: 'gift', sp: [] }; G._presentArrived(G.here.pending, G._presentSpot()); // (as if it had set off just before the door was tapped)
  note('…a gift that arrives during a close-up waits in the save', G.mode === 'visit' && !G.present && !!G.here.pending, pr());
  G.closeVisit();
  until(() => !!G.present, 10);
  note('…and lands when he is back in the park', G.mode === 'play' && !!G.present, pr());
  { // growing up does not wait for a present (he may leave it for ever); a box in the show's picture hops aside (#82)
    until(() => G.present?.prop.landed, 10);
    const P = G.present.pos, a = G.actors.find((x) => x.stage < 2 && !x.asleep) ?? G.actors.find((x) => !x.asleep);
    a.stop(); a.setState('idle'); a.idleFor = 30; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0;
    a.pos.set(P.x, 0, P.z - 2.2); a.data.xp = Math.max(a.data.xp, a.stage < 1 ? 20 : 80); if (a.stage >= 2) a.stage = 1; a.growing = true; G._grow(a);
    until(() => !!G.growShow, 10);
    const Z = G.zone, Q = G.present;
    let zone = { zone: !!Z, present: !!Q };
    if (Z && Q) {
      const p = Q.pos, ex = Z.b.x - Z.a.x, ez = Z.b.z - Z.a.z, el = ex * ex + ez * ez, u = Math.max(0, Math.min(1, ((p.x - Z.a.x) * ex + (p.z - Z.a.z) * ez) / el));
      zone = { d: +Math.hypot(p.x - Z.a.x - ex * u, p.z - Z.a.z - ez * u).toFixed(2), r: +Z.r.toFixed(2), box: [+Q.prop.group.position.x.toFixed(2), +Q.prop.group.position.z.toFixed(2)], at: [+p.x.toFixed(2), +p.z.toFixed(2)] };
    }
    note('a growing-up show while a present waits: the box hops out of the picture\'s way and keeps waiting (#82)', zone.d >= zone.r + 0.55 && zone.box[0] === zone.at[0] && zone.box[1] === zone.at[1], { grower: a.data.sp, ...zone });
    until(() => !G.growShow, 30);
  }
}

for (seed of seeds()) {
  try { await phone(); } catch (e) { note('the phone ran to its end', false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); }
}
const n = seeds().length;
for (const [name, rs] of R) check(name, rs.length === n && rs.every((r) => r.ok), rs.filter((r) => !r.ok || process.env.V).map((r) => ({ seed: r.seed, ok: r.ok, ...(typeof r.info === 'object' ? r.info : { info: r.info }) })));
process.exit(process.exitCode ?? 0);
