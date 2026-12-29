// Shared helpers of the species node tests (species2/3/4.test.mjs: the logic of tools/smoke-species2/3/4.mjs, #184,
// notes/testing.md). Each test opens the species' own scenario (dev/scenarios.json), puts the park at rest as the browser
// steps did, and samples on every game step (the browser sampled on the wall clock, 40–100 ms apart, and missed short
// moments on a slow machine). What stays in the browser: that these species are drawn in a real page (WebGL) without
// a page error.
import { makeGame, hushConsole } from './harness.mjs';

export { makeGame, hushConsole };

/** The seeds a file loops over where randomness matters (n by default): `SEEDS=10` for the nightly or a proof. */
export const seeds = (n = 3) => Array.from({ length: Math.max(1, +process.env.SEEDS || n) }, (_, i) => i + 1);

/**
 * The game's own error lines (console.error), as the browser steps counted page errors (`!errs.length`); the icon noise
 * of a page without pictures is left out (hushConsole). An exception thrown in a step ends the file (the runner says so).
 */
export function errors() {
  const list = [], e0 = console.error;
  console.error = (...x) => { if (!/icon render failed/.test(String(x[0]))) list.push(x.map((q) => String(q?.message ?? q)).join(' ').slice(0, 200)); e0(...x); };
  return list;
}

/** The game's modules by path (after makeGame: they need its page). */
export const mod = (p) => import(new URL(`../../${p}`, import.meta.url).href);

/**
 * A stage of its own, as the browser steps set it: no gift box, no wishes, no ouches, no games together, nothing learned
 * by itself; every dinosaur idle, staying so, and not off to its favourite thing.
 */
export function stage(G) {
  G._checkMeter = () => {}; G.save.settings.ouch = false; G.wishes.off = true;
  for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  if (G.together) G.together.off = true;
  if (G.learning) G.learning.nextAt = 1e9;
  for (const a of G.actors) { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.cool.fav = 1e4; }
}

/** a's close-up open (another one's closed first), and a moment to settle; whether it opened. */
export function closeUp(H, a) {
  const { G, step, until } = H;
  if (G.mode === 'visit' && G.visit.actor !== a) { G.closeVisit(); until(() => G.mode === 'play', 10); }
  if (G.mode !== 'visit') G.openVisit(a);
  const ok = until(() => G.mode === 'visit' && G.visit.actor === a, 10);
  step(2.4); // (the browser's 600 ms at fast=4)
  return ok && G.mode === 'visit' && G.visit.actor === a;
}

/**
 * a's trick `kind` in its close-up: start() once it is open, right before the trick; f() on every step until the trick
 * ends (or 12 s). { refused } when the close-up or the trick did not start; else { secs } (how long it ran).
 */
export function trick(H, a, kind, f = () => {}, start = () => {}) {
  const { G, until } = H;
  if (!closeUp(H, a)) return { refused: 'no close-up' };
  const v = G.visit;
  start();
  if (!v.trick(kind)) return { refused: true };
  const t0 = G.time;
  until(() => { f(); return !v.trickNow || G.time > t0 + 12; }, 13);
  return { secs: +(G.time - t0).toFixed(2) };
}

/** Props of the favourite things' acts still in the scene (a cone, a bone: `userData.own`). */
export function props(G) { let n = 0; G.scene.traverse((o) => { if (o.userData?.own) n++; }); return n; }

/**
 * a goes to its favourite thing `id` by itself (G.favourites.go): f() on every step until the visit is done (or `sec`
 * game seconds). { went, done, secs }.
 */
export function favourite(H, a, id, f = () => {}, sec = 60) {
  const { G, until } = H;
  const v0 = G.favourites.visits;
  a.favNow = true; a.cool.fav = 0;
  const went = !!G.favourites.go(a), t0 = G.time;
  until(() => { f(); return G.favourites.visits > v0 || G.time > t0 + sec; }, sec + 1);
  a.cool.fav = 1e4;
  return { went, done: G.favourites.visits > v0, secs: +(G.time - t0).toFixed(1) };
}

/** "1 park", "3 parks": how many games a check looked at, for its name. */
export const parks = (n) => `${n} park${n === 1 ? '' : 's'}`;

/** Round to two places, for the lines a failure prints. */
export const r2 = (x) => +(+x).toFixed(2);

/**
 * Every species of `sps` built at every stage (DinoModel, seed 5): triangles of its own meshes (outfits left out), and the
 * model after `dress(m)` (applyOutfit). Returns { tris: { sp+stage: n }, bad: [...] } with bad lines from `each(sp, st, m, out)`.
 */
export async function builtModels(sps, { min, max, dress, each = () => {} }) {
  const { DinoModel } = await mod('src/dino/model.js');
  const out = { bad: [], tris: {} };
  for (const sp of sps) for (const st of [0, 1, 2]) {
    const m = new DinoModel(sp, { seed: 5 }, st);
    for (let i = 0; i < 3; i++) m.update(1 / 30);
    let tris = 0; m.group.traverse((c) => { if (c.isMesh && c.geometry?.index && !c.userData.outfit) tris = Math.max(tris, c.geometry.index.count / 3); });
    out.tris[sp + st] = tris;
    if (tris > max || tris < min) out.bad.push(sp + st + ' triangles ' + tris);
    each(sp, st, m, out);
    dress(m, sp + st, out);
    m.dispose();
  }
  return out;
}

/**
 * An old save (version v) with these species all grown up, in these areas, as the browser steps put it in localStorage.
 * (The page's loadSave is sanitize(migrate(raw)), which makeGame({ save }) does too.)
 */
export function oldSave({ v, sps, areas, unlocked, xp }) {
  return { v, area: 'valley', intro: 9, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'].map((k) => [k, true])),
    unlocked, stars: 0, rewards: 3, wishes: 12, playT: 900, settings: { ouch: false, poop: false },
    dinos: sps.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: xp + i, area: areas[i], tricks: ['jump'] })) };
}
