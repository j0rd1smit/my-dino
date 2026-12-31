// The node harness (#184, notes/testing.md): the real Game in plain node, no browser. happy-dom is the page, a stub
// renderer draws nothing (tools/sim/hooks.mjs), a 2-D canvas that draws nothing. The game only moves when the test steps
// it (no animation loop runs), Math.random is seeded, and performance.now is the test's clock: the same seed is the same
// run, every time. What node cannot see stays a browser step: layout (no rectangles), pixels, CSS animations, sound,
// the service worker, a real reload.
//   const { G, step, until, ev, xy, clock } = await makeGame({ scenario: 'play-together', seed: 3 });
import { Window } from 'happy-dom';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
/** Errors the game threw in its event handlers, in any game this process made (each fails the file at its end). */
export const pageErrors = [];
process.on('exit', () => { if (pageErrors.length) console.log(`FAIL  the game threw no error in its event handlers (${pageErrors.length}: ${pageErrors[0].slice(0, 200)})`); });
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

// a 2-D context that draws nothing but answers what the game asks of one
const ctx2d = () => new Proxy({}, {
  get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'getImageData' || k === 'createImageData') return (...a) => ({ data: new Uint8ClampedArray(4 * (a[2] || 64) * (a[3] || 64)), width: a[2] || 64, height: a[3] || 64 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return typeof k === 'string' ? () => {} : undefined;
  },
  set: (t, k, v) => { t[k] = v; return true; },
});

const GLOBALS = ['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'location', 'history', 'HTMLElement', 'Element', 'Node', 'PointerEvent',
  'MouseEvent', 'Event', 'CustomEvent', 'KeyboardEvent', 'getComputedStyle', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'requestAnimationFrame',
  'cancelAnimationFrame', 'Image', 'HTMLCanvasElement', 'DOMParser', 'matchMedia', 'screen', 'visualViewport', 'addEventListener', 'removeEventListener',
  'dispatchEvent', 'Blob'];

/** The seeded generator of src/engine/testflags.js's kind (mulberry32). */
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/**
 * A new game. save: a save object, or scenario: an id of dev/scenarios.json (its save, as `?try=` opens it); edit(save)
 * changes either before the game reads it. params: the
 * page's query (the test flags; ?fixed=1 is implied: only the test steps the game).
 */
export async function makeGame({ save = null, scenario = null, edit = null, seed = 1, w = 1024, h = 768, params = 'calm=weather,games&still=0', pictures = 'keep' } = {}) {
  const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const win = new Window({ url: `http://localhost:8123/?${params}&fixed=1`, width: w, height: h });
  // an error thrown in the game's event handlers (a tap, a drag, a timer): happy-dom catches it and tells only its own
  // console and the window, so the file fails here (#184's review: a pointerup that threw passed every check)
  win.addEventListener('error', (e) => {
    const m = String(e.error?.stack ?? e.error?.message ?? e.message ?? e).split('\n').slice(0, 3).join(' | ').slice(0, 400);
    pageErrors.push(m); process.exitCode = 1; console.log('PAGE-ERROR ' + m);
  });
  win.document.write(html);
  const mk = win.document.createElement.bind(win.document);
  win.document.createElement = (tag, ...r) => {
    const el = mk(tag, ...r);
    if (String(tag).toLowerCase() === 'canvas') { const c = ctx2d(); el.getContext = (k) => (k === '2d' ? c : null); el.toDataURL = () => 'data:,'; el.toBlob = (cb) => cb(null); }
    return el;
  };
  for (const k of GLOBALS) Object.defineProperty(globalThis, k, { value: k === 'window' ? win : typeof win[k] === 'function' && /^[a-z]/.test(k) ? win[k].bind(win) : win[k], configurable: true, writable: true });
  globalThis.self = win;
  const stage = win.document.getElementById('stage');
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h, right: w, bottom: h, x: 0, y: 0 });
  Math.random = seeded(seed);
  const clock = { t: 1000 }; // (performance.now is the test's: a double tap is two numbers)
  globalThis.performance.now = () => clock.t;
  const { Game } = await import(new URL('src/game.js', ROOT).href);
  // the games lab loaded before any game, as every game after the first in a process found it: the first one opened its
  // table, waited for the files on the wall clock while the test stepped it, and so stepped a number of frames that
  // varied with the machine's load and its park with them (#210 item 11)
  await (await import(new URL('src/scenes/table.js', ROOT).href)).loadLab();
  const S = await import(new URL('src/engine/save.js', ROOT).href);
  const { expandLadder } = await import(new URL('src/ladder.js', ROOT).href);
  if (scenario) {
    const sc = JSON.parse(read('dev/scenarios.json')).find((x) => x.id === scenario);
    if (!sc) throw new Error(`no scenario "${scenario}" in dev/scenarios.json`);
    save = JSON.parse(JSON.stringify(sc.save)); save.unlocked = expandLadder(save.unlocked);
  }
  if (save && edit) edit(save); // (a scenario with a change: one more dinosaur, another place …)
  const G = new Game({ canvas: stage, hudRoot: win.document.getElementById('hud'), save: save ? S.sanitize(S.migrate(save)) : S.freshSave(), params: new URLSearchParams(`${params}&fixed=1`) });
  // Node draws no pixels: every picture comes out empty, counts as failed, and icons.js _cached builds its model again at
  // every ask, twice (the second go for a failed drawing): 40–55 % of a games file's time, a menu's ten dinosaurs at every
  // menu (#226: three helpers found it with node --cpu-prof). Here the first drawing is kept, as a page keeps its good
  // one: built once, under its key (the snapshot's own failed and stale-picture guard still run, and a game that reads
  // icons.failed inside its drawing sees it). A test of the retry itself: makeGame({ pictures: 'retry' }).
  if (pictures === 'keep') {
    G.icons._cached = function (key, make, look = key) {
      if (this.cache.has(key)) return this.cache.get(key);
      this.failed = false; this._key = look;
      let pic; try { pic = make(); } finally { this._key = null; }
      this.cache.set(key, pic);
      return pic;
    };
  }
  // (what main.js does next: the page's test flags, ?calm=weather,games and with ?fixed=1 game.every, from this game's
  // own address; the module reads the window's address only once, when it is first loaded)
  const { applyTestFlags } = await import(new URL('src/engine/testflags.js', ROOT).href);
  applyTestFlags(G, new URLSearchParams(`${params}&fixed=1`));
  G.start();
  const tick = () => { G.step(1 / 60); clock.t += 1000 / 60; };
  /** The game goes on for `sec` game seconds. */
  const step = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) tick(); G.hud.update(sec); };
  /** Step until f() is true or `sec` game seconds have gone; returns whether it holds. */
  const until = (f, sec) => { for (let i = 0; i < sec * 60; i++) { if (f()) return true; tick(); if (i % 8 === 7) G.hud.update(8 / 60); } return !!f(); };
  /**
   * The same, but the page's promises get their turn every few frames (a module loading, an await in the game: `until`
   * alone never lets them run). Async: `await untilAsync(() => …, 10)`. Once its game time is spent it waits up to
   * `wallMs` more on the wall clock without stepping, then prints WAIT-TIMEOUT, which fails the run (tools/sim/run.mjs):
   * only for what must come. (To check that something does not happen, use `until` or `step`.)
   */
  const untilAsync = async (f, sec, wallMs = 20000) => {
    for (let i = 0; i < sec * 60; i++) { if (f()) return true; tick(); if (i % 8 === 7) { G.hud.update(8 / 60); await new Promise((r) => setTimeout(r, 0)); } }
    // (the game time is spent, but what it waits for may be a module or a file still loading on a busy machine: the table's
    // menu, built after its games' modules load, was not there yet in 2 of 12 runs; wait for it on the wall clock, without
    // stepping the game, and say so if it never comes, as the browser's waits do)
    const t0 = Date.now(); while (!f() && Date.now() - t0 < wallMs) await new Promise((r) => setTimeout(r, 5));
    if (f()) return true;
    console.log(`WAIT-TIMEOUT untilAsync ${(new Error().stack.split('\n')[2] ?? '').trim()}`);
    return false;
  };
  /** A pointer event on the park at screen point (x, y). */
  const ev = (type, x, y, id = 61) => stage.dispatchEvent(new win.PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  /** A world point → screen point. */
  const xy = (v) => { const c = v.clone().project(G.camera); return [(c.x + 1) / 2 * w, (1 - c.y) / 2 * h]; };
  /**
   * The park at rest for a test: no gifts, moments, games together, new wishes, squabbles or ouches; nothing lying about;
   * every dinosaur idle, all but `keep` frozen. (What the browser steps each copy by hand; one place here.)
   */
  const quiet = (keep = null) => G.quiet(keep); // (the game's own test flag, src/engine/testflags.js: one place, the browser's too)
  /** A screen point on `a` that the game's own picking gives to `a` (aim and touch in the same frame), or null. */
  const spotOn = (a) => {
    const c = a.centre(new a.pos.constructor()), [x0, y0] = xy(c);
    for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, -28], [0, 12], [20, -20], [-20, -20]]) if (G._pickActor(G._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy];
    return null;
  };
  /**
   * Lets this game go: its window's timers stop and its page is dropped. A game the harness made stays alive otherwise
   * (about 7 MB each after a collection): level-rule.test.mjs made hundreds at the nightly's SEEDS=10 and ran out of
   * heap (4 GB) on 30 Dec 2026. Call it when the test is done with this game; never use the game after it.
   * Await it: the page is let go only once node's own turn comes round (a timer), and a test that makes its next game at
   * once, its steps all synchronous, never gives it one. Node 22 let the games go all the same; node 24 (CI's) kept every
   * one, 8 MB each, and the 10-seed run of level-rule.test.mjs ran out of heap again with close() in it (30 Dec 2026).
   */
  const close = async () => { try { await win.happyDOM?.abort?.(); win.close(); } catch { /* gone already */ } await new Promise((r) => setTimeout(r, 0)); };
  return { G, win, clock, step, until, untilAsync, ev, xy, quiet, spotOn, close, settle: () => { until(() => !G.presentFlying, 20); G.present = null; if (G.here) G.here.pending = null; } };
}

/** Silence the noise of a page without pictures (no icon renders in node). */
export function hushConsole() {
  const e0 = console.error;
  console.error = (...x) => { if (!/icon render failed/.test(String(x[0]))) e0(...x); };
  console.warn = () => {};
}
