// The story's kit (#184 wave 2): what the browser story (tools/smoke.mjs `section('story')`) does by hand, in one place
// for its node twins (tools/sim/story-*.test.mjs). Each test file opens the game in the state it needs (a fresh game,
// a scenario, a save of its own) instead of playing up to it. What node cannot see stays in the browser: layout,
// pixels, CSS, sound, a real reload, the service worker (notes/testing.md).
import { makeGame, hushConsole } from './harness.mjs';

export { makeGame, hushConsole };
/** The parks to play: SEEDS (the nightly: 10) or n, from SEED (default 1). */
export const seeds = (n = 3) => Array.from({ length: Math.max(1, +process.env.SEEDS || n) }, (_, i) => (+process.env.SEED || 1) + i);
export const r2 = (x) => (x == null ? x : +(+x).toFixed(2));

/** A tap on the park at screen point (x, y): down, a moment, up (a child's tap, on the test's clock). */
export function tap(H, x, y, id = 61) { H.ev('pointerdown', x, y, id); H.clock.t += 80; H.ev('pointerup', x, y, id); }

/**
 * A tap on an element of the page, without its rectangle (node has no layout): the pointer events and the click the
 * page would send, dispatched on the element itself.
 */
export function tapEl(H, el, id = 62) {
  const W = H.win, o = { bubbles: true, cancelable: true, clientX: 0, clientY: 0, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  el.dispatchEvent(new W.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  el.dispatchEvent(new W.PointerEvent('pointerup', { ...o, buttons: 0 }));
  el.dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
}

/** A world point → screen point, for the window's size now (H.xy keeps the size the game was made with). */
export function xy(H, v) {
  const c = v.clone().project(H.G.camera);
  return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight];
}
/** The screen point of dinosaur i's middle. */
export const onActor = (H, i = 0) => xy(H, H.G.actors[i].centre());

/**
 * The window turned or resized to w × h (the browser's setViewportSize): the globals, the stage's rectangle and the
 * game's own resize. (The HUD's insets still read rectangles, which node does not have: framing that depends on them
 * stays in the browser.)
 */
export function resize(H, w, h) {
  const W = H.win;
  W.happyDOM?.setViewport?.({ width: w, height: h });
  for (const [k, v] of [['innerWidth', w], ['innerHeight', h]]) { try { Object.defineProperty(W, k, { value: v, configurable: true, writable: true }); } catch { /* fixed by happy-dom */ } Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); }
  const stage = W.document.getElementById('stage');
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h, right: w, bottom: h, x: 0, y: 0 });
  W.dispatchEvent(new W.Event('resize'));
  H.G.resize();
  H.step(1 / 60);
}

/**
 * A fresh game (no save: three eggs, as a child's first visit), the egg chosen and cracked with taps, the baby out and
 * the park playing. Squabbles and ouches off (the story asks for them by hand). Returns the harness handles.
 */
export async function newGame({ seed = 1, w = 1024, h = 768, params = 'calm=weather,games&still=0' } = {}) {
  const H = await makeGame({ seed, w, h, params });
  const { G, until, step } = H;
  G.save.settings.ouch = false;
  until(() => G.rewards.phase === 'choose', 10);
  tap(H, w / 2, h / 2);
  until(() => G.rewards.phase === 'crack', 10);
  for (let i = 0; i < 3; i++) { tap(H, w / 2, h / 2); step(0.25); }
  if (!until(() => G.actors.length === 1 && G.mode === 'play', 30)) throw new Error(`newGame: no baby hatched (phase ${G.rewards.phase}, mode ${G.mode})`);
  return H;
}

/** The buttons shown now, as the story names them ("food toys visit sleep place look album"). */
export const shown = (G) => [...['food', 'toys', 'visit', 'sleep', 'place'].filter((k) => !G.hud.cats[k].hidden), ...(G.hud.lookBtn.hidden ? [] : ['look']), ...(G.hud.albumBtn.hidden ? [] : ['album'])].join(' ');

/**
 * The next wish the game asks for by itself: the open ones ended, the gap and the dinosaur's own wait skipped, until
 * one comes and its button has arrived. Returns its kind, or null if none came in `sec` game seconds.
 */
export function nextWish(H, sec = 60) {
  const { G, until } = H, W = G.wishes;
  for (const w of [...W.list]) W._end(w, false, true);
  W.gap = 0; for (const a of G.actors) a.wishAt = -1e9;
  if (!until(() => W.list.length === 1, sec)) return null;
  until(() => G.arrivals.length === 0, sec);
  return W.list[0]?.kind ?? null;
}

/**
 * A wish of `kind` (and `item`) asked for by hand, as the story's `wish()`: the game's own wishes off, dinosaur i idle
 * near the middle, stars and xp noted (`before`), the wish never running out. Returns { w, item, before }.
 */
export function wish(H, kind, item = null, i = 0) {
  const { G } = H, W = G.wishes, a = G.actors[i];
  W.off = true; for (const w of [...W.list]) W._end(w, false, true);
  a.stop(); a.pos.set(0, 0, -0.2); a.setState('idle'); a.idleFor = 30; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0;
  const before = { stars: G.save.stars, xp: a.data.xp };
  const w = W.start(a, kind, item); w.actT = 1e9;
  return { w, item: w.item, before };
}

/**
 * The page reloaded, as far as node can: the game saved as the page would on leaving (`persist`), then a new game
 * opened from that stored text. Weaker than a real reload (the same modules stay loaded, nothing of the old page is
 * thrown away): what only a real reload shows stays in the browser.
 */
export async function reloadFrom(H, { seed = 1, w = innerWidth, h = innerHeight, params = 'calm=weather,games&still=0' } = {}) {
  H.G.persist();
  const S = H.win.localStorage, key = Object.keys(S).find((k) => /^my-dino-save-v1/.test(k)) ?? [...Array(S.length).keys()].map((i) => S.key(i)).find((k) => /^my-dino-save-v1/.test(k));
  const txt = key ? S.getItem(key) : null;
  if (!txt) throw new Error('reloadFrom: nothing stored');
  return makeGame({ save: JSON.parse(txt), seed, w, h, params });
}

/** Counts the calls of obj[name] (and keeps their arguments) until `.off()`; the method still runs. */
export function spy(obj, name) {
  const orig = obj[name], calls = [];
  obj[name] = function (...a) { calls.push(a); return orig.apply(this, a); };
  return { calls, off: () => { obj[name] = orig; } };
}
