// Feeding with the pointing hand (#134, #150, src/ui/coach.js, src/game.js) in node: the twins of tools/smoke-coach.mjs
// lines 132–203. The food pocket rings the wished food and the hand glides from it to the hungry one; food in the hand
// lies on a palm and waits 15 s for a learner (8 s after); a tap on a bubble is "show me" (the pocket opens, the hand comes
// at once; a teeth wish opens its close-up); a gift box waiting comes first; another pocket left open folds after 4 s.
// Each group opens the browser's page (dev/scenarios.json "baby-grows", 1024 × 768, every button in place, calmed as its
// `calm` does) and reads the coach's log of shows. Taps on a bubble, on the box and on the park are real pointer events
// on the park's canvas at the point the game draws it (node has no layout but the camera's projection is the game's).
// Node has no layout: the buttons, the pocket and its pictures and the palm get a box where the page would draw them
// (`layout`), so the coach's "is it drawn?" can say yes; where the hand lands on a drawn picture stays in the browser.
import { makeGame, hushConsole, seeds, r2, tap, spy } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();

// ---- results: one line per check, over all seeds
const R = new Map();
let seed = 0;
const note = (name, ok, info) => { if (!R.has(name)) R.set(name, []); R.get(name).push({ seed, ok: !!ok, info }); };

/**
 * Node has no layout: the buttons the coach points at get the place a 1024 × 768 page gives them (about), and are drawn
 * (opacity 1: node's computed style has none, which the coach reads as 0) where the page's CSS shows them: the rail's tiles
 * of the room he is in, the door, the moon (the only one at night), the binoculars in the park, the ✕ in the close-up and
 * the binoculars, the open pocket and its pictures, the food on the palm, the binoculars' ring. Returns the undo.
 */
function layout(H) {
  const G = H.G, U = G.hud, proto = H.win.Element.prototype, own = proto.getBoundingClientRect, cs0 = globalThis.getComputedStyle;
  const box = (l, t, w, h) => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t });
  const RAIL = { food: 0, toys: 1, place: 2, eat: 0, play: 1, care: 2, dress: 3 };
  const at = (el) => {
    const W = innerWidth, Hh = innerHeight, m = G.mode, P = U.pocket;
    if (!el?.isConnected || el.hidden) return null;
    if (el === U.xBtn) return m === 'visit' || m === 'look' ? box(W - 96, 16, 80, 80) : null;
    if (m === 'look') return el.classList?.contains('aim') && U.glass.contains(el) ? box(W / 2 - 160, Hh / 2 - 160, 320, 320) : null;
    if (el === U.cats.sleep) return m === 'play' ? box(W - 104, Hh - 104, 88, 88) : null;
    if (G.night) return null;
    const k = Object.keys(RAIL).find((x) => U.cats[x] === el);
    if (k) return el.dataset.room === U.room ? box(W - 100, 120 + RAIL[k] * 90, 80, 80) : null;
    if (el === U.door) return box(16, Hh - 104, 88, 88);
    if (el === U.lookBtn) return m === 'play' ? box(W - 290, 16, 64, 64) : null;
    if (el === P) return P.classList.contains('hidden') ? null : box(W - 300, 100, 190, 400); // (two pictures wide, left of the rail)
    if (el.parentNode === P) { const i = [...P.children].indexOf(el); return P.classList.contains('hidden') ? null : box(W - 292 + (i % 2) * 92, 108 + Math.floor(i / 2) * 96, 84, 84); }
    if (U.heldEl && el.parentNode === U.heldEl && el.tagName === 'CANVAS') return box(W - 400, 260, 90, 90); // (the palm, left of the pocket)
    return null;
  };
  proto.getBoundingClientRect = function () { return at(this) ?? own.call(this); };
  globalThis.getComputedStyle = (el, ...r) => {
    const cs = cs0(el, ...r);
    if (!at(el)) return cs;
    return new Proxy(cs, { get: (t, k) => (k === 'opacity' ? '1' : k === 'visibility' ? 'visible' : k === 'display' ? 'block' : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
  };
  return () => { proto.getBoundingClientRect = own; globalThis.getComputedStyle = cs0; };
}

/** smoke-coach.mjs's `calm`: nothing asks for anything, nothing of its own accord, nothing learned, the hand's log empty. */
function calm(G) {
  const C = G.coach;
  G._checkMeter = () => {}; G._grow = (a) => { a.growing = false; };
  for (const a of G.actors) { a.growing = false; a.data.xp = [0, 20, 80][a.stage] ?? a.data.xp; } // (at the start of its stage: no grow-up the stub never ends, #40)
  G._eggDue = () => false; G.favourites.pay = () => false; G.save.settings.ouch = false; G.save.settings.poop = false;
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  G.hud.foldPocket(); G.held = null; G.hud.setHeld(null); G.items.clear();
  G.hud.fresh.clear(); G.save.learn = {}; C.hide(); C.ready(); C.log.length = 0; G.idle = 0;
}

let undo = null;
/** The browser's page: "baby-grows", every button in place (nothing waiting to pop in), the buttons placed, calm. */
async function open() {
  const H = await makeGame({ scenario: 'baby-grows', seed });
  const { G } = H;
  if (!H.until(() => G.started && G.mode === 'play' && G.actors.length === 1, 60)) throw new Error(`no park (mode ${G.mode})`);
  G.openAll();
  H.step(1); // (the first frames: the camera takes its place)
  undo = layout(H);
  calm(G);
  return H;
}
/** Steps until f() holds (at most sec game seconds): the coach's clock then, or null. */
const when = (H, f, sec) => (H.until(f, sec) ? r2(H.G.coach.clock) : null);
const keys = (G, skill = null) => G.coach.log.filter((e) => !skill || e.skill === skill);
/** A finger on the screen, away from everything (the page's window listeners see it: the coach's finger, the idle clock). */
const finger = (H, type) => document.body.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 41, isPrimary: true, pointerType: 'touch', clientX: 500, clientY: 300, buttons: type === 'pointerdown' ? 1 : 0 }));
/** The pop-in of a button is over (the browser's CSS animation ends and sends this). */
const popped = (H, el) => el.dispatchEvent(new H.win.Event('animationend'));
/** A gift box landed in the middle of the park, on screen (as the browser's steps put it). */
function landBox(H) {
  const { G } = H, a = G.actors[0];
  G.here.pending = { kind: 'gift', sp: [] };
  const r = G._ray(innerWidth * 0.42, innerHeight * 0.62);
  G._landPresent(G.here.pending, false, r.at(-r.origin.y / r.direction.y, a.pos.clone()));
  return H.until(() => G.present?.prop.landed, 4);
}
const idle = (a, s = 30) => { a.stop(); a.setState('idle'); a.idleFor = s; };

const parts = [];
const part = (name, fn) => parts.push([name, fn]);

/** The wish bubble of `a` drawn in this frame (a tap on it is "show me"), or null. */
const bubbleOf = (G, a) => G.fx.bubbles.find((b) => b.actor === a && b.sr && b.time >= 1e5 && b.s.visible) ?? null;
/** A hungry one, idle, asking for its favourite food (that never runs out); the food. */
function hungry(G, act = false) {
  const a = G.actors[0], food = a.spec.likes[0];
  idle(a); const w = G.wishes.start(a, 'food', food);
  if (!act) w.actT = 1e9;
  return { a, food, w };
}

// ---- the food pocket open: the wished food ringed and first, the hand glides from it (smoke-coach.mjs 137–146)
part('glide', async () => {
  const H = await open(), { G } = H, { a, food } = hungry(G);
  G.hud.openPocket('food');
  const t = when(H, () => keys(G, 'feed').some((e) => e.gesture === 'glide'), 4);
  const L = keys(G, 'feed').find((e) => e.gesture === 'glide'), it = G.hud.pocket.querySelector('.item.want'), first = G.hud.pocket.querySelector('.item');
  const r = it?.getBoundingClientRect(), [ax, ay] = H.xy(a.centre(new a.pos.constructor()));
  note('feeding (#134): "in the open food pocket the wished food is ringed and first; the hand presses it and glides to the hungry one" (from the ringed picture, the pocket and its pictures placed by the test, to the dinosaur)',
    t != null && it?.dataset.id === food && first === it && /^feed:glide#/.test(L?.key) && L.fx >= r.left && L.fx <= r.right && L.fy >= r.top && L.fy <= r.bottom && Math.hypot(L.x - ax, L.y - ay) < 60,
    { t, want: it?.dataset.id ?? null, food, first: first?.dataset.id, L, r: r && [r.left, r.top, r.width], a: [Math.round(ax), Math.round(ay)] });
});

// ---- food in the hand (smoke-coach.mjs 147–158): four node checks
part('held', async () => {
  const H = await open(), { G } = H, C = G.coach, { a, food } = hungry(G);
  G.hud.openPocket('food');
  H.until(() => keys(G, 'feed').length > 0, 4);
  C.hide(); C.ready(); C.log.length = 0;
  const bump = spy(G.fx, 'bump');
  G.hold(food);
  const palm = !!document.querySelector('.heldfood svg') && !!document.querySelector('.heldfood canvas');
  const t0 = C.clock, t = when(H, () => keys(G).some((e) => e.key === 'feed:held'), 1.5);
  const L = keys(G).find((e) => e.key === 'feed:held'), r = document.querySelector('.heldfood canvas')?.getBoundingClientRect(), [ax, ay] = H.xy(a.centre(new a.pos.constructor()));
  note('…"food in the hand lies on a palm; the hand glides from it to the hungry one within a second" (from the food on the palm, placed by the test, to the dinosaur)',
    palm && t != null && t - t0 <= 1 && L?.gesture === 'glide' && Math.abs(L.fx - (r.left + r.width / 2)) <= 1 && Math.abs(L.fy - (r.top + r.height / 2)) <= 1 && Math.hypot(L.x - ax, L.y - ay) < 60,
    { palm, t: t == null ? null : r2(t - t0), L, r: r && [r.left, r.top, r.width], a: [Math.round(ax), Math.round(ay)] });
  H.until(() => C.clock - t0 >= 12, 13);
  const bumps = bump.calls.filter(([x]) => x === a).length; bump.off();
  note('…"the asker\'s bubble bounces" while the food is in his hand (at least six bounces in 12 s: one every 1.5 s)', bumps >= 6, { bumps });
  const at12 = G.held?.id ?? null;
  H.until(() => !G.held, 6);
  const heldFor = r2(C.clock - t0);
  note('…"a learner has 15 s (still held at 12 s)": still in his hand at 12 s, put down at 15 s (it lies in the park)',
    at12 === food && heldFor >= 14.9 && heldFor <= 15.3 && G.items.foods.some((f) => !f.gone), { at12, heldFor, foods: G.items.foods.filter((f) => !f.gone).length });
  for (const f of G.items.foods.slice()) f.consume();
  G.save.learn.feed = 3;
  G.hold(food);
  const t1 = C.clock;
  H.until(() => !G.held, 10);
  const dropT = r2(C.clock - t1);
  note('…"once he knows how (fed three times) it is put down after 8 s"', dropT >= 7.9 && dropT <= 8.3 && G.items.foods.some((f) => !f.gone), { dropT, foods: G.items.foods.filter((f) => !f.gone).length });
});

// ---- a tap on a hungry one's bubble (smoke-coach.mjs 159–168)
part('bubble', async () => {
  const H = await open(), { G } = H, C = G.coach, { a, food } = hungry(G), st = G.save.stars;
  const drawn = H.until(() => !!bubbleOf(G, a) && !a.busy && !C.showing, 8); // (no hand on screen: the food tile's may come first, and its 2.6 s run out)
  const b = bubbleOf(G, a), was = C.showing?.key ?? null, t0 = C.clock;
  if (b) tap(H, b.sx, b.sy);
  const t = when(H, () => keys(G, 'feed').some((e) => e.t >= t0), 3);
  const L = keys(G, 'feed').find((e) => e.t >= t0) ?? null;
  const showMe = { open: G.hud.open, want: G.hud.pocket.querySelector('.item.want')?.dataset.id ?? null, wish: G.wishes.of(a)?.kind ?? null, stars: G.save.stars - st };
  note('…"a tap on a hungry one\'s bubble opens the food pocket with that food ringed, and the hand comes at once (no star, the wish still open)" (at once: as soon as his finger is off the screen, 1 s)',
    drawn && was === null && showMe.open === 'food' && showMe.want === food && showMe.wish === 'food' && showMe.stars === 0 && t != null && t - t0 <= 1.2 && /^feed:glide#/.test(L?.key),
    { drawn, was, showMe, t: t == null ? null : r2(t - t0), L });
});

// ---- the same tap while the food tile's hand is on the screen: he asked, the glide comes at once all the same (the
// tile's hand went on for its 2.6 s and the glide came 5.6 s after the tap: found by the port, fixed in Coach.poke)
part('bubble-over', async () => {
  const H = await open(), { G } = H, C = G.coach, { a, food } = hungry(G);
  const tile = H.until(() => !!bubbleOf(G, a) && !a.busy && /^feed:tile/.test(C.showing?.key ?? ''), 10);
  const b = bubbleOf(G, a), was = C.showing?.key ?? null, t0 = C.clock;
  if (b) tap(H, b.sx, b.sy);
  const t = when(H, () => keys(G, 'feed').some((e) => e.t >= t0 && e.gesture === 'glide'), 6);
  const L = keys(G, 'feed').find((e) => e.t >= t0 && e.gesture === 'glide') ?? null;
  note('…"a tap on the bubble while the food tile\'s hand is showing: the tile\'s hand goes, the pocket opens with the food ringed, and the glide comes at once" (1 s)',
    tile && /^feed:tile/.test(was ?? '') && G.hud.open === 'food' && G.hud.pocket.querySelector('.item.want')?.dataset.id === food && t != null && t - t0 <= 1.2 && /^feed:glide#/.test(L?.key),
    { tile, was, open: G.hud.open, t: t == null ? null : r2(t - t0), L });
});

// ---- the same tap with the minute's budget of hand nearly used (13 of 15 s): the glide he asked for comes all the same
// (the tile's hand went and nothing came in its place for 8 s: the review of the poke fix)
part('bubble-budget', async () => {
  const H = await open(), { G } = H, C = G.coach, { a } = hungry(G);
  const tile = H.until(() => !!bubbleOf(G, a) && !a.busy && /^feed:tile/.test(C.showing?.key ?? ''), 10);
  const sec = Math.floor(C.clock); for (let i = 1; i <= 13; i++) C.ring[(sec - i + 600) % 60] += 1; // (13 s of hand in the minute before)
  const b = bubbleOf(G, a), t0 = C.clock;
  if (b) tap(H, b.sx, b.sy);
  const t = when(H, () => keys(G, 'feed').some((e) => e.t >= t0 && e.gesture === 'glide'), 6);
  note('…"the same tap when the minute\'s hand budget is nearly used: the glide he asked for comes at once all the same"',
    tile && !!b && t != null && t - t0 <= 1.2, { tile, t: t == null ? null : r2(t - t0) });
});

// ---- a finger mashing the bubble (a tap every 1.2 s for 90 s) keeps the minute's budget: one asked hand a minute may go
// over it, no more (without that limit: 35 s of hand in a minute, and feeding resting for the visit after 74 s)
part('bubble-mash', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0], food = a.spec.likes[0];
  idle(a); const w = G.wishes.start(a, 'food', food); w.actT = 1e9; w.ttl = 1e9;
  const secs = Array(200).fill(0);
  for (let i = 0; i < 900; i++) {
    if (i % 12 === 0 && G.wishes.of(a)) { finger(H, 'pointerdown'); G.wishes.showMe(a); H.step(0.08); finger(H, 'pointerup'); }
    H.step(0.1);
    if (C.cur) secs[Math.floor(C.clock)] += 0.1;
  }
  let worst = 0; for (let t = 0; t + 60 <= secs.length; t++) { let u = 0; for (let k = t; k < t + 60; k++) u += secs[k]; worst = Math.max(worst, u); }
  const shows = keys(G, 'feed').length;
  note('…"a finger mashing a hungry one\'s bubble for 90 s: at most the minute\'s 15 s of hand and one asked glide over it, and feeding never rests"',
    worst <= 15 + 3.2 + 0.2 && shows >= 3 && shows < 15, { worst: r2(worst), shows, sess: C.sess.feed });
});

// ---- the game's own poke (tap = false: a wish acting out while a box waits, every 8–12 s) never goes past the budget
part('hint-budget', async () => {
  const H = await open(), { G } = H, C = G.coach;
  C.poke('present', 'present', false); const K1 = C.keys.get('present');
  C.poke('feed', 'feed:x', true); const K2 = C.keys.get('feed:x');
  note('…"only his tap asks past the budget: the game\'s own poke for the box does not"', K1 && K1.askedAt == null && K2 && K2.askedAt != null, { game: K1?.askedAt ?? null, tap: K2?.askedAt ?? null });
});

// ---- but when the hand he asked for cannot come (feeding learned: no glide any more), the hand on the screen stays: a
// pile's hand was cut and nothing came in its place for 8 s (the review of the poke fix)
part('learned-keeps', async () => {
  const H = await open(), { G } = H, C = G.coach;
  G.save.learn.feed = 3;
  const { a } = hungry(G);
  const p = G.items.spawnPoop(a.pos.clone().setX(a.pos.x - 1.8)); if (p) { p.phase = 'sit'; p.age = 6; }
  const showing = H.until(() => /^poop#/.test(C.showing?.key ?? '') && !!bubbleOf(G, a) && !a.busy, 15);
  const was = C.showing?.key ?? null, b = bubbleOf(G, a);
  if (b) tap(H, b.sx, b.sy);
  H.step(0.05);
  const after = C.showing?.key ?? null;
  note('…"with feeding learned, a tap on a hungry one\'s bubble leaves a pile\'s hand on the screen" (no glide would come in its place)',
    showing && !!b && /^poop#/.test(was ?? '') && after === was, { showing, was, after, open: G.hud.open });
});

// ---- the same with the present learned and a box waiting: the bubble tap asks for the box, whose hand cannot come
part('present-learned-keeps', async () => {
  const H = await open(), { G } = H, C = G.coach;
  G.save.learn.present = 2;
  const { a } = hungry(G);
  G.openPresent = () => {};
  G.here.pending = { kind: 'gift', sp: [] };
  G._landPresent(G.here.pending, false, a.pos.clone().setX(a.pos.x + 2.2));
  H.until(() => G.present?.prop.landed, 4);
  const tile = H.until(() => /^feed:tile/.test(C.showing?.key ?? '') && !!bubbleOf(G, a), 20);
  const was = C.showing?.key ?? null, b = bubbleOf(G, a);
  if (b) tap(H, b.sx, b.sy);
  H.step(0.05);
  note('…"with the present learned and a box waiting, a tap on the bubble leaves the food tile\'s hand on the screen"',
    tile && !!b && /^feed:tile/.test(was ?? '') && C.showing?.key === was, { tile, was, after: C.showing?.key ?? null });
});

// ---- but the game's own poke (a care wish acting out while a box is on its way: G.hint) leaves a showing hand alone
part('hint-keeps', async () => {
  const H = await open(), { G } = H, C = G.coach, { a } = hungry(G);
  const tile = H.until(() => /^feed:tile/.test(C.showing?.key ?? ''), 10), was = C.showing?.key ?? null;
  const poke = spy(C, 'poke');
  G.presentFlying = true; G.hint('care'); const still = C.showing?.key ?? null; G.presentFlying = false;
  const asked = poke.calls.map((c) => c[0]); poke.off();
  note('…"a wish acting out while a box is on its way asks for the box\'s hand, but does not take the screen from a hand already showing" (only his taps do)',
    tile && asked.includes('present') && still === was, { tile, was, still, asked, a: a.data.sp });
});

// ---- a tap on the bubble of a teeth wish (smoke-coach.mjs 169–177)
part('teeth', async () => {
  const H = await open(), { G } = H, a = G.actors[0], door = G.save.learn.door ?? 0;
  idle(a); G.wishes.start(a, 'teeth').actT = 1e9;
  const drawn = H.until(() => !!bubbleOf(G, a) && !a.busy, 6), b = bubbleOf(G, a);
  if (b) tap(H, b.sx, b.sy);
  H.until(() => G.mode === 'visit', 3); H.step(0.2);
  const teeth = { mode: G.mode, open: G.hud.open, door: (G.save.learn.door ?? 0) - door };
  note('…"on a teeth wish its close-up opens, the care pocket open (and it does not count as finding the door)"', drawn && teeth.mode === 'visit' && teeth.open === 'care' && teeth.door === 0, { drawn, teeth });
});

// ---- a gift box waiting comes first (#150, smoke-coach.mjs 178–193): two node checks
part('box', async () => {
  const H = await open(), { G } = H, C = G.coach, { a } = hungry(G);
  let op = 0; G.openPresent = () => { op++; };
  G.here.pending = { kind: 'gift', sp: [] };
  G._landPresent(G.here.pending, false, a.pos.clone().setX(a.pos.x + 2.2));
  const landed = H.until(() => G.present?.prop.landed, 4);
  const drawn = H.until(() => !!bubbleOf(G, a), 15); // (it may go and look at the box first: its bubble rests meanwhile)
  const poke = spy(C, 'poke'), b = bubbleOf(G, a);
  if (b) tap(H, b.sx, b.sy);
  H.step(0.2);
  const boxFirst = { open: G.hud.open, poked: poke.calls.some(([s]) => s === 'present'), op, onBox: !!b && G._onPresent(G._ray(b.sx, b.sy)) };
  poke.off();
  note('…"with a gift box waiting, a tap on a bubble only wobbles the box (no pocket)" (the box\'s hand is asked for, the box is not opened)',
    landed && drawn && !boxFirst.onBox && boxFirst.open === null && boxFirst.poked && boxFirst.op === 0, { landed, drawn, boxFirst });
  // a soap bubble floating in front of the box, between it and the camera
  const P = G.present, box = P.pos.clone().setY(0.5), cam = G.camera.position;
  G.items.spawnBubbles(P.pos, 3);
  const s = G.items.bubbles[G.items.bubbles.length - 1];
  s.pos.lerpVectors(cam, box, 0.85); s.mesh?.position.copy(s.pos); s.group?.position.copy(s.pos);
  const [x, y] = H.xy(box), hit = G.items.pick(G._ray(x, y))?.kind ?? null;
  const op0 = op;
  tap(H, x, y, 77);
  note('…"a soap bubble floating in front of the box does not take the tap meant for it" (#150: what the park\'s pick sees there first is the soap bubble; the box opens)',
    hit === 'bubble' && op - op0 === 1, { hit, op: op - op0 });
});

// ---- another pocket left open (smoke-coach.mjs 194–202)
part('other', async () => {
  const H = await open(), { G } = H;
  G.hud.openPocket('toys');
  hungry(G, true);
  H.step(3);
  const using = { open: G.hud.open, L: keys(G, 'feed').length };
  H.until(() => keys(G, 'feed').length > 0, 3);
  const folded = { open: G.hud.open, L: keys(G, 'feed')[0] ?? null };
  note('…"another pocket open: it stays while it is fresh, after 4 s untouched it folds and the hand shows the food tile"',
    using.open === 'toys' && using.L === 0 && folded.open === null && folded.L?.gesture === 'side' && /^feed:tile#/.test(folded.L.key), { using, folded });
});

for (seed of seeds()) {
  for (const [name, fn] of parts) {
    try { await fn(); } catch (e) { note(`${name}: ran to its end`, false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); } finally { undo?.(); undo = null; }
  }
}
const n = seeds().length;
for (const [name, rs] of R) check(name, rs.length === n && rs.every((r) => r.ok), rs.filter((r) => !r.ok || process.env.V).map((r) => ({ seed: r.seed, ok: r.ok, ...(typeof r.info === 'object' ? r.info : { info: r.info }) })));
process.exit(process.exitCode ?? 0);
