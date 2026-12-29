// The pointing hand's own rules (#133, src/ui/coach.js) in node: the twins of tools/smoke-coach.mjs steps 1–9, "a hand
// belongs to its screen", "one new thing at a time" and the review of #142 (a pile, a waiting box, a new visit). Each group
// opens the browser's page (dev/scenarios.json "baby-grows", 1024 × 768, every button in place, the park calmed as its
// `calm` does) and reads the coach's own log of shows (`G.coach.log`: every show, not sampled). Every check line covers
// all seeds (SEEDS=10 for ten; V=1 prints what each seed saw).
// Node has no layout: the buttons the hand points at get a box where the page would draw them (`layout`, below), so the
// coach's "is it drawn?" can say yes; where the hand lands on a drawn button, and "nothing else lies over it" (the page's
// elementFromPoint, which is null in node), stay in the browser. A button's pop-in is a CSS animation: here the test ends
// it (the `animationend` the browser sends), and its wall-clock half (the pop's size, the glow's animation) stays there.
import { makeGame, hushConsole, seeds, r2 } from './lib-story.mjs';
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

// ---- 1. a new button: the hand comes once it has popped in (smoke-coach.mjs 39–51)
part('arrive', async () => {
  const H = await open(), { G } = H, C = G.coach, b = G.hud.cats.place;
  delete G.save.open.place; G.hud.refreshOpen();
  G.openUp('place'); G.arriveT = 0;
  H.until(() => b.classList.contains('arrive'), 2);
  H.step(2); // (popping in: in node it never ends by itself, a CSS animation)
  const during = keys(G).filter((e) => e.key === 'arrive:place').length, popping = b.classList.contains('arrive');
  popped(H, b);
  const t0 = C.clock, t = when(H, () => keys(G).some((e) => e.key === 'arrive:place'), 3), L = keys(G).find((e) => e.key === 'arrive:place');
  note('coach: "a new button gets the hand once it has popped in (not at scale 0) … from the left at its tile; then it glows (the pop class comes off)": none while the pop class is on (2 s), at once once it is off, from the side; the glow stays',
    popping && during === 0 && t != null && t - t0 < 0.1 && L?.gesture === 'side' && L.skill === 'place' && !b.classList.contains('arrive') && b.classList.contains('fresh'), { popping, during, t: t == null ? null : r2(t - t0), L, cls: b.className });
});

// ---- 2. one at a time, the most important first (smoke-coach.mjs 53–65)
part('one', async () => {
  const H = await open(), { G } = H, C = G.coach;
  H.step(1);
  C.offer('feed', { key: 'feed:tile', ...G.hud.btnCue(G.hud.cats.food), prio: 60, ttl: 5, gaps: [0] });
  const first = C.showing?.key ?? null;
  C.offer('present', { key: 'present:t', at: { x: 400, y: 400 }, prio: 100, ttl: 8, gaps: [0] });
  const still = C.showing?.key ?? null;
  H.step(8);
  const order = keys(G).map((e) => e.key);
  note('coach: "one hand at a time: a cue on screen is not taken over, the next one waits for it to end" (a present\'s cue, more important, after the tile\'s)',
    first === 'feed:tile' && still === 'feed:tile' && order.join() === 'feed:tile,present:t', { first, still, order });
});

// ---- 3. re-aimed every frame: a dinosaur that walks (smoke-coach.mjs 67–74)
part('walk', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0], V = a.pos.constructor;
  a.goTo(G.world.clamp(new V(a.pos.x + (a.pos.x > 0 ? -3 : 3), 0, a.pos.z), 0.5), {}); // (across the park: 3 m)
  C.offer('pet', { key: 'pet:t', at: { actor: a }, gesture: 'rub', secs: 3, ttl: 2, gaps: [0] });
  const p0 = H.xy(a.centre(new V())), out = [];
  let moved = 0;
  for (let i = 0; i < 150; i++) {
    H.step(1 / 60);
    const [x, y] = H.xy(a.centre(new V())), h = G.hud.hand;
    moved = Math.max(moved, Math.hypot(x - p0[0], y - p0[1]));
    if (C.showing) out.push(Math.hypot(parseFloat(h.style.left) - x, parseFloat(h.style.top) - y));
  }
  note('coach: "the hand follows a dinosaur that walks (re-aimed every frame)": on it in every frame it shows (within 2 px), while it walks more than 100 px',
    out.length >= 140 && Math.max(...out) < 2 && moved > 100, { n: out.length, max: r2(Math.max(...out)), moved: Math.round(moved), st: a.state });
});

// ---- 4. never on something covered (smoke-coach.mjs 76–88): two node checks, one per rule
part('covered', async () => {
  const H = await open(), { G } = H, C = G.coach, U = G.hud;
  U.openAlbum();
  C.offer('feed', { key: 'feed:sheet', ...U.btnCue(U.cats.food), ttl: 0.5, gaps: [0] });
  H.step(0.3);
  const underSheet = keys(G).some((e) => e.key === 'feed:sheet'), album = U.albumOpen;
  C.hide(); U.closeOverlay(); C.ready();
  C.offer('feed', { key: 'feed:open', ...U.btnCue(U.cats.food), ttl: 0.5, gaps: [0] }); // (the same tile with the album shut: it is drawn)
  H.step(0.3);
  const shown = keys(G).some((e) => e.key === 'feed:open');
  note('coach: "never a hand on something covered (a button under the album …)": none on the food tile while the album is open; with it shut, there',
    album && !underSheet && shown, { album, underSheet, shown });
  // a spot in the world behind the open pocket (its middle: the pocket has the place `layout` gives it)
  C.hide(); C.ready();
  U.openPocket('toys');
  const r = U.pocket.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  C.offer('poop', { key: 'poop:pocket', at: { x: cx, y: cy }, ttl: 0.5, gaps: [0] }); // (a plain point: drawn wherever)
  const plain = C.showing?.key ?? null;
  C.hide(); C.ready();
  const g = G._ground(G._ray(cx, cy), false);
  C.offer('poop', { key: 'poop:world', at: { world: g }, ttl: 0.5, gaps: [0] });
  H.step(0.3);
  const behind = keys(G).some((e) => e.key === 'poop:world');
  U.foldPocket(); C.hide(); C.ready();
  C.offer('poop', { key: 'poop:shut', at: { world: g }, ttl: 0.5, gaps: [0] }); // (the same spot with the pocket folded: it is drawn)
  H.step(0.3);
  const shut = keys(G).some((e) => e.key === 'poop:shut');
  note('coach: "never a hand on something covered (… a spot behind the open pocket)": a plain point shows, the spot in the park behind the pocket does not; folded, it does',
    r.width > 0 && plain === 'poop:pocket' && !!g && !behind && shut, { plain, g: !!g, behind, shut, r: [r.left, r.top, r.width] });
});

// ---- 5. a big moment (smoke-coach.mjs 90–96)
part('big', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  C.offer('pet', { key: 'pet:big', at: { actor: a }, gesture: 'rub', ttl: 3, gaps: [0] });
  const before = C.showing?.key ?? null, gs = G._growStep;
  G._growStep = () => {}; G.growShow = { fake: true };
  H.step(1 / 60);
  const during = C.showing?.key ?? null;
  C.offer('pet', { key: 'pet:big2', at: { actor: a }, gesture: 'rub', ttl: 6, gaps: [0] }); // (it waits 6 s: the browser's 3)
  H.step(0.5);
  const still = C.showing?.key ?? null;
  G.growShow = null; G._growStep = gs;
  H.step(3);
  const after = keys(G).some((e) => e.key === 'pet:big2'); // (the show over: the waiting one comes, after a breath)
  note('coach: "never during a big moment (a growing-up show): the hand goes and nothing new comes" (and once it is over, the waiting one does)',
    before === 'pet:big' && during === null && still === null && after, { before, during, still, after });
});

// ---- 6. ignored, it comes back, calmer each time (smoke-coach.mjs 98–103)
part('ignored', async () => {
  const H = await open(), { G } = H, C = G.coach;
  const t0 = C.clock;
  G.wishes.start(G.actors[0], 'food');
  H.until(() => !G.wishes.list.length, 45);
  const fed = keys(G, 'feed').map((e) => e.t), gaps = fed.slice(1).map((t, i) => r2(t - fed[i]));
  note('coach: "a hand he ignores comes back, further apart each time (soon, then calmer)": three or more on the food tile in 45 s, the first within 3 s, each gap longer than the one before',
    fed.length >= 3 && fed[0] - t0 < 3 && gaps.every((g, i) => i === 0 || g > gaps[i - 1] + 1), { t0: r2(t0), fed, gaps, keys: keys(G, 'feed').map((e) => e.key) });
});

// ---- 7. and 8. a mash counts once; learned, no hand; "show the hints again" (smoke-coach.mjs 105–120): three node checks
part('learn', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  for (let i = 0; i < 5; i++) { G.give('meat', a); H.step(0.05); }
  const mash = G.save.learn.feed ?? 0;
  note('coach: "a mash of five gives counts once" (five gives in a quarter of a second: one)', mash === 1, { mash });
  H.step(2); G.give('meat', a); H.step(2); G.give('meat', a);
  const learned = G.save.learn.feed ?? 0;
  const left = G.items.foods.filter((f) => !f.gone).length;
  for (const f of G.items.foods.slice()) f.consume();
  C.log.length = 0;
  const w = G.wishes.start(a, 'food');
  H.step(30);
  const after = keys(G, 'feed').length, asks = G.wishes.of(a) === w;
  // (the same wish with feeding not yet learned: its hand comes, so the silence above is the rule's)
  G.save.learn.feed = 2; C.ready();
  const back = when(H, () => keys(G, 'feed').length > 0, 4);
  note('coach: "three gives and feeding is learned: no hand for a food wish any more" (none in 30 s; at two gives it comes)',
    learned === 3 && asks && after === 0 && back != null, { learned, left, asks, after, back });
  G.wishes.quiet(a); G.save.learn.feed = 3; // (learned, as above)
  C.forget(); C.log.length = 0;
  const forgot = Object.keys(G.save.learn).length;
  G.wishes.start(a, 'food');
  const again = when(H, () => keys(G, 'feed').length > 0, 6);
  note('coach: "\'show the hints again\' forgets what he learned, and the hand comes again"', forgot === 0 && again != null, { forgot, again });
});

// ---- 9. a finger on the screen (smoke-coach.mjs 122–130)
part('finger', async () => {
  const H = await open(), { G } = H, C = G.coach;
  finger(H, 'pointerdown');
  const down = C.finger;
  C.offer('pet', { key: 'pet:f', at: { actor: G.actors[0] }, gesture: 'rub', ttl: 9, gaps: [0] });
  H.step(2);
  const whileDown = keys(G, 'pet').length;
  finger(H, 'pointerup');
  H.step(0.5); const soon = keys(G, 'pet').length;
  H.step(1.5); const later = keys(G, 'pet').length;
  note('coach: "no new hand while his finger is on the screen, nor in the second after he lets go" (a real finger on the page: none in 2 s down, none 0.5 s after, then one)',
    down && whileDown === 0 && soon === 0 && later === 1, { down, whileDown, soon, later });
});

// ---- a hand belongs to the screen it was made for (smoke-coach.mjs 281–301)
part('screen', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  idle(a); G.wishes.start(a, 'cuddle').actT = 1e9;
  finger(H, 'pointerdown');
  H.step(0.3);
  const due = [...C.offers.keys()].some((k) => k.startsWith('pet:'));
  G.openLook(); finger(H, 'pointerup');
  const tL = C.clock;
  H.step(5);
  const inLook = { mode: G.mode, pet: keys(G, 'pet').filter((e) => e.t >= tL).length };
  G.closeLook(); H.until(() => G.mode === 'play', 3);
  C.ready(); C.keys.clear();
  const onScreen = when(H, () => C.showing?.skill === 'pet', 6);
  G.openLook(); H.step(0.1);
  const gone = { mode: G.mode, showing: C.showing?.skill ?? null };
  note('coach: "a hand belongs to its screen: the cuddle\'s hand, due as he taps the binoculars, does not come in them; one on screen goes as they open"',
    due && inLook.mode === 'look' && inLook.pet === 0 && onScreen != null && gone.mode === 'look' && gone.showing !== 'pet', { due, inLook, onScreen, gone });
  G.closeLook();
});

// ---- one new thing at a time (#142, smoke-coach.mjs 303–335)
part('focus', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0], b = G.hud.cats.place;
  delete G.save.open.place; G.hud.refreshOpen();
  idle(a, 60);
  const landed = landBox(H);
  const tBox = when(H, () => keys(G).some((e) => e.key === 'present'), 6);
  G.openUp('place'); G.arriveT = 0;
  G.wishes.start(a, 'food', a.spec.likes[0]).actT = 1e9;
  H.step(1); popped(H, b);
  H.step(20); // (the box waits 20 s: within HOLD, the 25 s one thing may hold a new one back, checked below)
  const held = { keys: keys(G).map((e) => e.key), glow: b.classList.contains('fresh'), wish: G.wishes.of(a)?.kind ?? null };
  G._presentAway(); G.here.pending = null; G.present = null;
  H.until(() => keys(G).filter((e) => e.key === 'arrive:place').length >= 2, 12); // (it is being taught now: the food waits for it too)
  const t1 = C.log.length;
  b.classList.remove('fresh'); C.done('place'); // (what his press does: the glow goes, it counts)
  H.until(() => keys(G, 'feed').length > 0, 10);
  const all = keys(G).map((e) => e.key), next = all.slice(held.keys.length);
  note('coach: "one new thing at a time: while the gift box waits (its hand shown), a new button and a food wish get no hand (the button glows); the box gone, the button\'s hand (the food still waits); pressed, the food\'s"',
    landed && tBox != null && held.keys.length >= 2 && held.keys.every((k) => k === 'present') && held.glow && held.wish === 'food' && next[0] === 'arrive:place'
      && all.slice(held.keys.length, t1).every((k) => k === 'arrive:place') && all.slice(t1).some((k) => k.startsWith('feed:')), { landed, tBox, held, next });
});

// ---- the review of #142: a pile's hand does not hold the moon back (smoke-coach.mjs 414–425)
part('pile', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0], b = G.hud.cats.sleep;
  idle(a, 999);
  const r = G._ray(innerWidth * 0.55, innerHeight * 0.65), P = G.items.spawnPoop(r.at(-r.origin.y / r.direction.y, a.pos.clone()));
  const tPile = when(H, () => keys(G, 'poop').length > 0, 12);
  delete G.save.open.night; G.hud.refreshOpen(); G.openUp('night'); G.arriveT = 0;
  G.wishes.off = false; G.wishes.start(a, 'sleepy'); if (G.wishes.of(a)) G.wishes.of(a).actT = 1e9; G.wishes.off = true;
  H.step(1); popped(H, b);
  const t0 = C.clock, tMoon = when(H, () => keys(G, 'moon').length > 0, 30);
  note('coach: "a pile\'s hand does not hold back the moon: it comes with the first sleepy wish while the pile still lies there" (within 8 s of its pop-in; a hold would be 25 s)',
    !!P && tPile != null && tMoon != null && tMoon - t0 < 8 && P.phase === 'sit', { tPile, tMoon: tMoon == null ? null : r2(tMoon - t0), phase: P?.phase, log: keys(G).map((e) => [e.t, e.key]) });
});

// ---- the review of #142: a box being taught holds a new thing back for at most HOLD (smoke-coach.mjs 427–436)
part('hold', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  idle(a, 90);
  const landed = landBox(H);
  const tBox = when(H, () => keys(G).some((e) => e.key === 'present'), 6);
  G.wishes.start(a, 'food', a.spec.likes[0]).actT = 1e9;
  const tAsk = C.clock, tFood = when(H, () => keys(G, 'feed').length > 0, 40);
  note('coach: "a box that waits holds the food\'s hand back for at most about 25 s"', landed && tBox != null && tFood != null && tFood - tAsk >= 20 && tFood - tAsk <= 34 && !!G.present,
    { tBox, after: tFood == null ? null : r2(tFood - tAsk), present: !!G.present, keys: keys(G).map((e) => e.key) });
});

// ---- the review of #142: a new visit after ten minutes away (smoke-coach.mjs 438–441)
part('away', async () => {
  const H = await open(), { G } = H, C = G.coach, a = G.actors[0];
  let reloads = 0;
  try { H.win.location.reload = () => { reloads++; }; } catch { /* (fixed: the page's own then, counted by G.stale) */ }
  G.wishes.start(a, 'food').actT = 1e9;
  C.sess.feed = 15; // (fifteen shows this visit and still not done: it rests)
  H.step(4);
  const resting = keys(G, 'feed').length;
  C.sess.feed = 15; G.hiddenAt = Date.now() - 60e3; document.dispatchEvent(new H.win.Event('visibilitychange'));
  const short = C.sess.feed ?? 0;
  H.step(4);
  const shortShows = keys(G, 'feed').length;
  G.hiddenAt = Date.now() - 11 * 60e3; document.dispatchEvent(new H.win.Event('visibilitychange'));
  const long = C.sess.feed ?? 0;
  const back = when(H, () => keys(G, 'feed').length > 0, 4);
  note('coach: "back after ten minutes away, the hands that rested (15 shows) may come again; after one minute they still rest" (the food wish\'s hand: none, none after a minute away, then it comes)',
    resting === 0 && short === 15 && shortShows === 0 && long === 0 && back != null && !reloads && !G.stale, { resting, short, shortShows, long, back, reloads, stale: !!G.stale });
});

for (seed of seeds()) {
  for (const [name, fn] of parts) {
    try { await fn(); } catch (e) { note(`${name}: ran to its end`, false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); } finally { undo?.(); undo = null; }
  }
}
const n = seeds().length;
for (const [name, rs] of R) check(name, rs.length === n && rs.every((r) => r.ok), rs.filter((r) => !r.ok || process.env.V).map((r) => ({ seed: r.seed, ok: r.ok, ...(typeof r.info === 'object' ? r.info : { info: r.info }) })));
process.exit(process.exitCode ?? 0);
