// Spot the difference's dinosaurs and the stale-picture guard (#183), in node. A tablet's GPU can silently draw nothing,
// and the copy then holds the last picture drawn (the play test of 27 Dec 2026: the plaster's picture for the
// toothbrush). The icons guard against it (src/ui/icons.js `snapshot`: the same pixels as the last, different picture is
// a failure), but only for a keyed render; spot the difference drew its dinosaurs unkeyed, so a stale copy could stand
// in for the plain dinosaur of a hat difference, or for the other kind of a swapped one.
// Node draws no pixels, so this file gives the canvases a pretend picture: each render of the stub renderer is a new
// name (`__px`), a copy carries it (drawImage), a clear empties it, and getImageData fills the pixels from it. A stale
// render is one that neither clears nor draws (the copy then holds the last picture). What stays in the browser: the
// real pixels (tools/smoke-games-spotdiff.mjs).
import { makeGame, hushConsole, seeds } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const M = await import('../../src/scenes/games/spotdiff-pic.js');
const { SPECIES_IDS } = await import('../../src/dino/species.js');
const SEEDS = seeds();

const H = await makeGame({ scenario: 'games', seed: 1, w: 1180, h: 820, params: 'try=games&calm=weather,games&still=0' });
const I = H.G.icons;
I._init();
const R = I.renderer;

// ------------------------------------------------------------------ pretend pixels
/** A 2D context whose pixels are its canvas's name: one colour from the name, opaque; none when it has no name. The rest
 *  is the harness's own context (base: gradients, paths … draw nothing). */
function fake2d(cv, base) {
  const fill = (w, h) => {
    const d = new Uint8ClampedArray(4 * w * h), px = cv.__px;
    if (!px) return d;
    let z = 7; for (const ch of px) z = (Math.imul(z, 31) + ch.charCodeAt(0)) | 0;
    z = Math.imul(z ^ (z >>> 15), 0x2c1b3c6d); z = Math.imul(z ^ (z >>> 12), 0x297a2d39); z ^= z >>> 15; // (mixed: two pictures differ a lot, as two dinosaurs do)
    const r = z & 255, g = (z >> 8) & 255, b = (z >> 16) & 255;
    for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
    return d;
  };
  const own = {
    canvas: cv,
    drawImage(src) { cv.__px = src?.__px ?? null; },
    clearRect() { cv.__px = null; },
    getImageData(x, y, w, h) { return { data: fill(w, h), width: w, height: h }; },
  };
  return new Proxy(own, { get: (o, k) => (k in o ? o[k] : base[k]), set: (o, k, v) => { base[k] = v; return true; } });
}
const mk = document.createElement;
const plan = { stale: () => false };
let shots = 0, made = 0;
const r0 = { clear: R.clear, render: R.render };
function install() {
  document.createElement = (tag, ...r) => {
    const el = mk.call(document, tag, ...r);
    if (String(tag).toLowerCase() === 'canvas') { const c = fake2d(el, el.getContext('2d')); el.getContext = (k) => (k === '2d' ? c : null); }
    return el;
  };
  // the icons clear, then render, for every picture: a stale one does neither
  R.clear = function () { this._stale = plan.stale(++shots); if (!this._stale) this.domElement.__px = null; };
  R.render = function () { if (!this._stale) this.domElement.__px = `render ${++made}`; };
}
function uninstall() { document.createElement = mk; R.clear = r0.clear; R.render = r0.render; }

/** A painting of one dinosaur (no difference), of a hat difference (on or off), or of a swap (another kind). */
const dino = (sp, seed, outfit = null) => ({ sp, seed, stage: 2, pose: 'happy', outfit, own: false });
const alone = (d) => ({ items: [{ k: 'dino', d }], diffs: [] });
const pair = (d, alt) => ({ items: [{ k: 'dino', d }], diffs: [{ i: 0, kind: alt.sp !== d.sp ? 'other' : 'hat', alt: { d: alt } }] });
/** The two pictures' sprites of a painting's dinosaur: their pretend pixels (null: not drawn). */
const pics = (sc) => { M.prepare(sc, I); const s = sc.sprites[0] ?? []; return [s[0]?.__px ?? null, s[1]?.__px ?? null]; };

install();
const rows = [];
try {
  for (const seed of SEEDS) {
    const n = SPECIES_IDS.length, sp = (k) => SPECIES_IDS[(seed * 3 + k) % n], row = { seed };
    rows.push(row);
    // A: something else is drawn (a dinosaur alone), then a hat difference whose plain dinosaur's render is stale
    row.before = pics(alone(dino(sp(0), 100 + seed)))[0];
    const at = shots; plan.stale = (i) => i === at + 1;
    row.hat = pics(pair(dino(sp(1), 200 + seed), dino(sp(1), 200 + seed, { hat: 'party' })));
    // B: a swap (another kind in the other picture) whose second dinosaur's render is stale
    const bt = shots; plan.stale = (i) => i === bt + 2;
    row.swap = pics(pair(dino(sp(2), 300 + seed), dino(sp(3), 300 + seed)));
    // C: a hat difference whose hatted render stays stale (the GPU does not come back during this painting), then the
    // next painting with it, the GPU fine again
    const ct = shots; plan.stale = (i) => i > ct + 1;
    const sb = pair(dino(sp(4), 400 + seed), dino(sp(4), 400 + seed, { hat: 'crown' }));
    row.broken = pics(sb); row.brokenSeen = M.drawn(sb);
    plan.stale = () => false;
    const sa = pair(dino(sp(4), 400 + seed), dino(sp(4), 400 + seed, { hat: 'crown' }));
    row.again = pics(sa); row.againSeen = M.drawn(sa);
  }
} finally { uninstall(); }

const drawn = (p) => p[0] && p[1] && p[0] !== p[1];
check('spot the difference: a stale render of a hat difference\'s plain dinosaur (the copy holds the dinosaur drawn before) is caught and drawn again: the two pictures show their own dinosaurs, neither the one before (#183)',
  rows.every((r) => r.before && drawn(r.hat) && !r.hat.includes(r.before)), rows.map((r) => ({ seed: r.seed, before: r.before, hat: r.hat })));
check('spot the difference: a stale render of a swap\'s second dinosaur (the copy holds the first) is caught and drawn again: two different kinds, not one twice (#183)',
  rows.every((r) => drawn(r.swap)), rows.map((r) => ({ seed: r.seed, swap: r.swap })));
check('spot the difference: a hat difference whose render stays stale is drawn in neither picture (better nothing than one dinosaur without its pair), and is not kept: the next painting with it, the GPU fine again, draws both (#183)',
  rows.every((r) => r.broken[0] === null && r.broken[1] === null && drawn(r.again) && r.brokenSeen === false && r.againSeen === true), rows.map((r) => ({ seed: r.seed, broken: r.broken, again: r.again, brokenSeen: r.brokenSeen, againSeen: r.againSeen })));

// ------------------------------------------------------------------ a dinosaur not drawn is never a difference (the review of #196)
// (a hat difference drawn in neither picture still had its circle: an invisible difference to find. The game now deals a
// painting without dinosaurs then. Pure first: such a painting comes at every rung, quickly, with its differences)
{
  const rows = [];
  for (let rung = 0; rung < M.RUNGS.length; rung++) {
    for (const seed of SEEDS) {
      let z = seed * 977 + rung; const rnd = () => ((z = (Math.imul(z, 1103515245) + 12345) >>> 0) / 2 ** 32);
      const t0 = performance.now(), sc = M.deal(rung, [], [], rnd), ms = performance.now() - t0;
      rows.push({ rung, seed, ms: Math.round(ms), dinos: sc.items.filter((it) => it.k === 'dino').length, diffs: sc.diffs.length, want: M.RUNGS[sc.rung ?? rung].n ?? null, at: sc.rung ?? rung });
    }
  }
  check('spot the difference: a painting without dinosaurs is dealt at every rung (no dinosaur in it, differences to find, at its own rung), in well under a second',
    rows.every((r) => r.dinos === 0 && r.diffs >= 1 && r.ms < 1000 && r.at === r.rung), rows.filter((r) => !(r.dinos === 0 && r.diffs >= 1 && r.ms < 1000 && r.at === r.rung)).slice(0, 8));
}
{
  // the game: every render stale (a GPU that draws nothing) when a game starts
  const { G } = H;
  G._checkMeter = () => {}; G.wishes.off = true; G.together.off = true;
  for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle();
  const rows = [];
  if (G.openTable(G.actors.find((a) => a.data.id === 1), 'park') && (await H.untilAsync(() => G.table.root?.dataset.phase === 'menu' && G.table.state.all.includes('spotdiff'), 20))) {
    const T = G.table;
    install();
    try {
      for (const seed of SEEDS) {
        plan.stale = () => true;
        T.palmUntil = 0; T.start('spotdiff'); H.step(0.1);
        const sc = T.g?.scene;
        rows.push({ seed, game: !!sc, dinos: sc?.items.filter((it) => it.k === 'dino').length, diffs: sc?.diffs.length, seen: sc && M.drawn(sc), total: T._sig?.total ?? null });
        plan.stale = () => false;
        T.showMenu(); H.step(0.1);
      }
    } finally { uninstall(); }
  } else rows.push({ missing: 'the table' });
  check('spot the difference: when no dinosaur can be drawn the game deals a painting without them: every difference can be seen, and the row of rings counts them',
    rows.every((r) => !r.missing && r.game && r.dinos === 0 && r.diffs >= 1 && r.seen === true && r.total === r.diffs), rows);
}
