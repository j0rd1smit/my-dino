// The close-up, the binoculars and the way out with the pointing hand (#135, #136, #137, #142, src/ui/coach.js) in node:
// the twins of tools/smoke-coach.mjs lines 205–279 and 337–462. The close-up: a tap on one with a close-up wish opens it
// (not counted as the door), the door's hand until he has used it three times, stroking shown in the first close-ups, the
// wished picture's pocket comes back, a sleepy wish rests there. The binoculars: a new sight's hand on the button, the
// slide from the thing that shows itself into the ring, three a look, learned in two. The way out: the ✕ takes a clean tap
// only and counts, its hand after 10 s untouched (the sun's at night, also between taps), the door out does not count;
// pockets fold by their tile and by the park; the grown-ups' pages close by themselves; the sponge gets a hand.
// Each group opens the browser's page (dev/scenarios.json "baby-grows", 1024 × 768, every button in place, calmed as its
// `calm` does) and reads the coach's log of shows. Node has no layout: the buttons, the pocket and its pictures, the ✕
// and the binoculars' ring get a box where the page would draw them (`layout`), so the coach's "is it drawn?" can say
// yes. What stays in the browser: where the hand lands on the drawn ✕, door, sun and ring; the ✕'s size, colour and
// place clear of the meter, the rail and the pocket (a tablet and a phone); the album's red ✕; a real click on the drawn
// ✕ and on the drawn tile.
import { makeGame, hushConsole, seeds, r2, tap, tapEl } from './lib-story.mjs';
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

/** The wish bubble of `a` drawn in this frame, or null. */
const bubbleOf = (G, a) => G.fx.bubbles.find((b) => b.actor === a && b.sr && b.time >= 1e5 && b.s.visible) ?? null;
/** A pointer event on the ✕ (at its place: the test's box), as a finger sends it. */
const xEv = (H, type, id, dx = 0) => { const r = H.G.hud.xBtn.getBoundingClientRect(); H.G.hud.xBtn.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: id === 31, pointerType: 'touch', clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2, buttons: type === 'pointerdown' ? 1 : 0 })); };
/** A palm on the ✕: two fingers down, both up. */
const palm = (H) => { xEv(H, 'pointerdown', 31); xEv(H, 'pointerdown', 32, 20); xEv(H, 'pointerup', 32, 20); xEv(H, 'pointerup', 31); return H.G.mode; };
/** A clean tap on the ✕: one finger, down and up in 80 ms. */
const xTap = (H) => { xEv(H, 'pointerdown', 33); H.clock.t += 80; xEv(H, 'pointerup', 33); H.step(0.3); };

// ---- the close-up (#135): a tap on one that wants its teeth brushed (smoke-coach.mjs 205–217)
part('tap', async () => {
  const H = await open(), { G } = H, a = G.actors[0], door = G.save.learn.door ?? 0;
  idle(a); G.wishes.start(a, 'teeth').actT = 1e9;
  H.until(() => !!bubbleOf(G, a) && !a.busy, 6);
  const p = H.spotOn(a), onBubble = !!p && !!G.fx.bubbleAt(...p);
  if (p) tap(H, ...p);
  H.step(1);
  const tapIn = { p: !!p, onBubble, mode: G.mode, open: G.hud.open, want: G.hud.pocket.querySelector('.item.want')?.dataset.id ?? null, door: (G.save.learn.door ?? 0) - door };
  note('the close-up (#135): "a tap on one that wants its teeth brushed opens its close-up with the toothbrush ringed (not counted as the door)" (a tap on the dinosaur, not on its bubble)',
    tapIn.p && !onBubble && tapIn.mode === 'visit' && tapIn.open === 'care' && tapIn.want === 'brush' && tapIn.door === 0, tapIn);
});

// ---- the door's hand for a trick wish in the park, until he has opened it three times (smoke-coach.mjs 218–227)
part('door', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  idle(a); G.wishes.start(a, 'trick');
  const t = when(H, () => keys(G, 'door').length > 0, 4), L = keys(G, 'door')[0] ?? null;
  G.save.learn.door = 3; C.hide(); C.ready(); C.log.length = 0;
  H.step(4);
  const after = keys(G, 'door').length, wish = G.wishes.of(a)?.kind ?? null;
  note('…"a trick wish in the park: the hand shows the door; once he has opened it three times, no more" (the wish still open)',
    t != null && /^door:tile#/.test(L?.key) && after === 0 && wish === 'trick', { t, L, after, wish });
});

// ---- the first close-ups; a trick wish's pocket comes back; a sleepy wish rests (smoke-coach.mjs 228–253)
part('visit', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0], door = G.save.learn.door ?? 0;
  G.openVisit(a); G.idle = 0;
  const t0 = C.clock, t = when(H, () => keys(G).some((e) => e.key === 'pet:visit'), 6), L = keys(G).find((e) => e.key === 'pet:visit') ?? null;
  note('…"in the first close-ups, with nothing asked and no touch, the stroking hand comes after about 3 s; the door counted once" (its reason from 3 s on, the hand after the first gap of 1.5 s: between 3 and 5 s)',
    G.mode === 'visit' && t != null && t - t0 >= 3 && t - t0 <= 5 && L?.gesture === 'rub' && (G.save.learn.door ?? 0) - door === 1, { t: t == null ? null : r2(t - t0), L, door: (G.save.learn.door ?? 0) - door });
  // a trick wish in the close-up with another pocket left open
  C.hide(); C.ready(); C.log.length = 0;
  const w = G.wishes.start(a, 'trick'); G.hud.openPocket('care');
  H.step(3);
  const stays = G.hud.open;
  const tp = when(H, () => keys(G, 'pick').length > 0, 6);
  const pick = { open: G.hud.open, want: G.hud.pocket.querySelector('.item.want')?.dataset.id ?? null, item: w?.item ?? null, L: keys(G, 'pick')[0] ?? null };
  note('…"a trick wish in the close-up: the pocket he has open stays while it is fresh; left alone 6 s, the play pocket opens and the hand shows the ringed trick"',
    !!w && stays === 'care' && tp != null && pick.open === 'play' && !!pick.want && pick.want === pick.item && /^pick:v#/.test(pick.L?.key), { stays, pick });
  // a sleepy wish: it rests in the close-up, and asks again back in the park
  C.hide(); for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.wishes.start(a, 'sleepy');
  H.step(2);
  const bub = () => G.fx.bubbles.some((x) => x.actor === a && x.time > 1e5 && x.age < x.time - 0.25);
  const rest = { b: bub(), age: r2(G.wishes.of(a)?.age ?? -1) };
  G.closeVisit(); H.until(() => G.mode === 'play', 3);
  H.until(() => G.fx.bubbles.some((x) => x.actor === a && x.time > 1e5 && x.sr > 0), 5); // (the camera flies back to the whole park first)
  const back = { b: G.fx.bubbles.some((x) => x.actor === a && x.time > 1e5 && x.sr > 0), age: r2(G.wishes.of(a)?.age ?? -1) };
  note('…"a sleepy wish (the moon is in the park) rests in the close-up: no bubble, its time stands still; back in the park it asks again"',
    !rest.b && rest.age === 0 && back.b && back.age > 0 && back.age < 5, { rest, back });
});

// ---- the binoculars (#136): a new sight brings the hand to the button (smoke-coach.mjs 255–262)
part('sight', async () => {
  const H = await open(), { G } = H, C = G.coach;
  G.save.learn.look = 0; C.quietNext = 1e9; // (no quiet-moment beckon now: it may pick this very button)
  G.hud.sightArrived();
  const t = when(H, () => keys(G).some((e) => e.key === 'look:sight'), 3);
  note('the binoculars (#136): "a new sight to find brings the hand to the binoculars button"', t != null && keys(G).find((e) => e.key === 'look:sight')?.skill === 'look', { t, log: keys(G).map((e) => e.key) });
});

// ---- inside: the slide from the thing that shows itself into the ring, three a look, learned in two (smoke-coach.mjs 263–279)
part('slide', async () => {
  const H = await open(), { G } = H, C = G.coach, Lk = G.lookout;
  G.save.found = []; G.save.learn.lookFind = 0; G.save.learn.lookPan = 0;
  G.openLook();
  let h = null;
  const t = when(H, () => { h = Lk.hintTarget(); return keys(G, 'lookPan').length > 0; }, 8); // (the comet moves: where it was in the frame the hand came)
  const S = keys(G, 'lookPan')[0] ?? null, r = G.hud.glass.querySelector('.aim').getBoundingClientRect(), ring = [r.left + r.width / 2, r.top + r.height / 2];
  note('…"inside, the first looks: the hand slides from the thing that shows itself into the ring in the middle" (the ring placed by the test)',
    t != null && S?.gesture === 'swipe' && !!h && Math.hypot(S.fx - h.x, S.fy - h.y) < 40 && Math.hypot(S.x - ring[0], S.y - ring[1]) < 2, { t, S, h: h && [Math.round(h.x), Math.round(h.y)], ring });
  // the rest of this look: no finger in the glass, his idle clock kept under the way out's (else that hand takes over
  // after 6.8 s and the cap is never what stops the slide hand)
  H.until(() => { G.idle = Math.min(G.idle, 3); return false; }, 32);
  const perLook = keys(G, 'lookPan').length;
  note('…"at most three times a look" (three in 32 s of a look nobody slides, the way out kept away)', perLook === 3, { perLook, at: keys(G, 'lookPan').map((e) => e.t) });
  // two looks in which he slides the view a quarter of the glass (a real finger in it)
  const slide = () => {
    H.ev('pointerdown', 512, 384, 51);
    for (let k = 1; k <= 12; k++) { H.clock.t += 16; H.ev('pointermove', 512 - 22 * k, 384, 51); H.step(1 / 60); }
    H.ev('pointerup', 512 - 264, 384, 51);
  };
  for (let i = 0; i < 2; i++) { G.closeLook(); H.step(2); G.openLook(); H.step(0.5); slide(); H.step(0.5); }
  G.closeLook(); H.step(2); G.openLook(); C.ready(); C.log.length = 0;
  H.until(() => { G.idle = Math.min(G.idle, 3); return false; }, 10);
  const third = { pan: G.save.learn.lookPan, shows: keys(G, 'lookPan').length };
  note('…"slid in two looks, the slide hand is learned and does not come again" (two real slides; none in 10 s of the third look)', third.pan === 2 && third.shows === 0, third);
  G.closeLook();
});

// ---- the ✕ (#137): a palm does not leave, a clean tap goes back and counts (smoke-coach.mjs 337–361): two node checks
part('x', async () => {
  const H = await open(), { G } = H;
  G.openVisit(G.actors[0]); H.step(0.7);
  const palmVisit = palm(H);
  xTap(H);
  const outVisit = { mode: G.mode, frozen: G.actors.some((a) => a.frozen || a.watching), learn: G.save.learn.close ?? 0 };
  note('the ✕ (#137): "a palm on it (two fingers) does not leave; a clean tap goes back to the park, and counts for its hand" (in the close-up)',
    palmVisit === 'visit' && outVisit.mode === 'play' && !outVisit.frozen && outVisit.learn === 1, { palmVisit, outVisit });
  calm(G);
  G.openLook(); H.step(0.5);
  const palmLook = palm(H);
  xTap(H);
  note('…"in the binoculars too …, and a clean tap puts them down" (a palm does not)', palmLook === 'look' && G.mode === 'play', { palmLook, mode: G.mode });
});

// ---- the way out shown: 10 s untouched (smoke-coach.mjs 364–392): four node checks
part('exit', async () => {
  const H = await open(), { G } = H, C = G.coach;
  const exitFirst = (go, skill) => {
    calm(G);
    G.save.learn.close = 0; G.save.learn.sun = 0; go(); C.ready(); C.log.length = 0; G.idle = 0;
    const t0 = C.clock, t = when(H, () => keys(G, skill).length > 0, 16), L = keys(G, skill)[0] ?? null;
    return { after: t == null ? null : r2(t - t0), key: L?.key ?? null, mode: G.mode, night: G.night, log: keys(G).map((e) => e.key) };
  };
  const lk = exitFirst(() => G.openLook(), 'close');
  G.closeLook(); H.until(() => G.mode === 'play', 3);
  note('…"the binoculars untouched for 10 s: the hand shows the ✕ (not later than 12 s)"', lk.mode === 'look' && lk.key === 'close:look' && lk.after >= 10 && lk.after <= 12.5, lk);
  const vc = exitFirst(() => G.openVisit(G.actors[0]), 'close');
  note('…"the close-up untouched for 10 s, nothing asked: the hand shows the ✕ (not later than 12 s)"', vc.mode === 'visit' && vc.key === 'close:visit' && vc.after >= 10 && vc.after <= 12.5, vc);
  // out by the door (a tap on it), then in again and out by the ✕ (a clean tap)
  tapEl(H, G.hud.door); H.step(0.3);
  const door = { mode: G.mode, close: G.save.learn.close ?? 0 };
  H.until(() => G.mode === 'play', 3);
  G.openVisit(G.actors[0]); H.step(1);
  xTap(H);
  const viaX = { mode: G.mode, close: G.save.learn.close ?? 0 };
  note('…"the door out of a close-up does not count as knowing the ✕; the ✕ does"', door.mode === 'play' && door.close === 0 && viaX.mode === 'play' && viaX.close === 1, { door, viaX });
  // the night: the sun can wake the park only once everybody lies asleep (10–12 s in), so "no touch for 10 s" is measured
  // from a tap 5 s into the night (before they are all asleep): the hand 10 s after the tap, not when the sun is ready
  calm(G); G.save.learn.sun = 0; G.setNight(true); C.ready(); C.log.length = 0;
  H.step(5); finger(H, 'pointerdown'); H.clock.t += 80; finger(H, 'pointerup');
  let ready = null;
  const t0 = C.clock, t = when(H, () => { if (ready == null && G.sunReady && G.actors.every((a) => a.asleep)) ready = r2(C.clock - t0); return keys(G, 'sun').length > 0; }, 16);
  const nt = { after: t == null ? null : r2(t - t0), ready, key: keys(G, 'sun')[0]?.key ?? null, night: G.night, asleep: G.actors.every((a) => a.asleep) };
  note('…"the night, everybody asleep and no touch for 10 s: the hand shows the sun (the way to the morning)" (a tap 5 s into the night: the hand 10 s after it, the sun ready well before)',
    nt.night && nt.asleep && nt.key === 'sun' && nt.ready != null && nt.ready < nt.after - 1 && nt.after >= 10 && nt.after <= 11, nt);
  G.setNight(false); H.step(2);
});

// ---- pockets have no ✕: a tap on its tile folds it, and so does a touch on the park (smoke-coach.mjs 398–406): two node checks
part('fold', async () => {
  const H = await open(), { G } = H;
  G.hud.openPocket('toys'); H.step(0.3);
  const opened = G.hud.open;
  tapEl(H, G.hud.cats.toys); H.step(0.3);
  const byTile = G.hud.open;
  note('"a pocket (no ✕) folds when its own tile is tapped again …" (a finger on the tile)', opened === 'toys' && byTile === null, { opened, byTile });
  G.hud.openPocket('toys'); H.step(0.3);
  const again = G.hud.open;
  tap(H, 380, 150);
  H.step(0.3);
  const byPark = G.hud.open;
  note('"… and on a touch on the park"', again === 'toys' && byPark === null, { again, byPark });
});

// ---- the grown-ups' pages close by themselves (smoke-coach.mjs 407–412): two node checks
part('sheets', async () => {
  // (their minute is on the game's clock under the test flags, hud._now: the clock moved here, as a page left alone would)
  const H = await open(), { G } = H, U = G.hud, open1 = () => !U.overlay.classList.contains('hidden');
  U.openParents();
  G.time += 59; U.update(0.05); const panel59 = open1();
  G.time += 2; U.update(0.05); const panel61 = open1();
  note('"the grown-ups\' panel closes after a minute untouched" (open at 59 s, shut at 61 s)', panel59 && !panel61, { panel59, panel61 });
  U.openGuide();
  G.time += 61; U.update(0.05); const guide61 = open1();
  G.time += 30; U.update(0.05); const guide91 = open1();
  note('"… the parents\' page after a minute and a half" (open at 61 s, shut at 91 s)', guide61 && !guide91, { guide61, guide91 });
});

// ---- the review of #142: the sponge in his hand and nothing happens (smoke-coach.mjs 443–452)
part('sponge', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  G.mud.dirty(a); G.wishes.off = false; G.wishes.start(a, 'wash'); G.wishes.off = true;
  G.openVisit(a, 'door'); H.step(2);
  C.ready(); C.log.length = 0; G.save.learn.pick = 3; G.visit.sponge(); G.idle = 0;
  const t0 = C.clock, t = when(H, () => keys(G, 'scrub').length > 0, 8), L = keys(G, 'scrub')[0] ?? null;
  note('…"the sponge in his hand and nothing happens: after a moment a hand rubs on the dinosaur" (review of #142: within 5 s)', !!G.visit.wash && t != null && t - t0 <= 5 && L?.gesture === 'rub',
    { t: t == null ? null : r2(t - t0), L, wash: G.visit.wash?.phase ?? null, log: keys(G).map((e) => e.key) });
  G.visit._dropSponge?.(true); G.closeVisit();
});

// ---- the review of #142: at night, a child who keeps tapping (smoke-coach.mjs 454–462)
part('night', async () => {
  const H = await open(), { G } = H, C = G.coach;
  G.setNight(true);
  const asleep = H.until(() => G.night && G.actors.every((a) => a.asleep || a.removed), 40);
  C.ready(); C.log.length = 0; G.idle = 0;
  let tSun = null, taps = 0;
  for (let i = 0; i < 12 && tSun == null; i++) {
    tSun = when(H, () => keys(G, 'sun').length > 0, 5);
    if (tSun == null) { finger(H, 'pointerdown'); H.clock.t += 80; finger(H, 'pointerup'); taps++; } // (a tap on the sleeping park: his idle clock starts again)
  }
  note('…"at night, tapping the sleeping park every 5 s: the sun\'s hand still comes" (review of #142; a real finger every 5 s)', asleep && tSun != null && G.idle < 5.1, { asleep, tSun, taps, idle: r2(G.idle) });
  G.setNight(false);
});

for (seed of seeds()) {
  for (const [name, fn] of parts) {
    try { await fn(); } catch (e) { note(`${name}: ran to its end`, false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); } finally { undo?.(); undo = null; }
  }
}
const n = seeds().length;
for (const [name, rs] of R) check(name, rs.length === n && rs.every((r) => r.ok), rs.filter((r) => !r.ok || process.env.V).map((r) => ({ seed: r.seed, ok: r.ok, ...(typeof r.info === 'object' ? r.info : { info: r.info }) })));
process.exit(process.exitCode ?? 0);
