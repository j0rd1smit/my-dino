// The same seed gives the same park, whatever ran before it in the process (#210 item 11). A file of node tests plays
// many games in one process, and a test run alone (PART=10) must see the very parks it sees in the whole file: three's
// object ids drew from the game's random numbers (tools/sim/hooks.mjs), a model drawn once and kept for the process (the
// seesaw's seat sizes, the jigsaw's and spot the difference's pictures) drew some only for the game that drew it (PICTURE,
// src/dino/model.js), and the first game waited frames for the games lab to load (tools/sim/harness.mjs). Each made the
// first game of a file another park than the same seed later on.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { useSoftPixels } from './lib-hide.mjs';
import { seatSize } from '../../src/world/seesaw.js';
import * as JP from '../../src/scenes/games/jigsaw-pic.js';
import * as SP from '../../src/scenes/games/spotdiff-pic.js';
hushConsole();
await useSoftPixels();

/** A park with the games lab, its table opened and a round of hide and seek played to the light: where everybody is. */
async function play(seed) {
  const H = await makeGame({ scenario: 'games', seed, params: 'try=games&calm=weather,games&still=0' }), { G, step, untilAsync } = H;
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.together) G.together.off = true;
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle(); step(0.5);
  for (const x of G.actors) seatSize(x.data.sp, x.stage); // (as a park with the seesaw does when one sits on it: kept for the process)
  // (a jigsaw picture and a spot-the-difference painting of his own dinosaurs, as those games draw them: their dinosaurs
  // too are drawn once and kept for the process; the review of #210)
  // (node's renderer draws nothing, so the icons' snapshot fails and nothing is kept: a blank canvas instead, as on a device
  // a picture, so the pictures' dinosaurs are kept for the process as there)
  const doc = G.hud.root.ownerDocument, snap0 = G.icons.snapshot;
  G.icons.snapshot = function (group, o) { // (all of it drawn, opaque: node's canvas reads back empty, and an empty one is cropped to nothing)
    this.failed = false; const c = doc.createElement('canvas'); c.width = c.height = o?.size ?? 64;
    const base = c.getContext('2d'), own = { canvas: c, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h).fill(255), width: w, height: h }) };
    const ctx = new Proxy(own, { get: (q, k) => (k in q ? q[k] : base[k]), set: (q, k, v) => { base[k] = v; return true; } });
    c.getContext = (k) => (k === '2d' ? ctx : null);
    return c;
  };
  const pl = G.save.dinos.map((d) => ({ sp: d.sp, seed: d.seed, stage: G.actors.find((x) => x.data === d)?.stage ?? 2, outfit: d.outfit ?? null, own: true }));
  const pics = { jig: !!JP.draw(JP.recipe(pl, [], 3), G.icons) };
  const sc = SP.deal(0, pl); SP.prepare(sc, G.icons); pics.spot = SP.drawn(sc) && sc.items.some((it) => it.k === 'dino');
  G.icons.snapshot = snap0;
  const a = G.actors.find((x) => !x.removed && !x.asleep && x.data.area === G.save.area);
  const opened = !!G.openTable(a, 'park') && (await untilAsync(() => G.table.state?.all?.includes('hide') && G.table.state.phase === 'menu', 20));
  if (opened) { G.table.palmUntil = 0; G.table.start('hide'); }
  for (let i = 0; i < 60 * 20 && G.parkGame?.phase !== 'seek'; i++) step(1 / 60);
  step(1);
  const g = G.parkGame;
  return {
    opened, pics, phase: g?.phase ?? null, t: +G.time.toFixed(3),
    at: G.actors.map((x) => [x.data.sp, +x.pos.x.toFixed(4), +x.pos.z.toFixed(4)]),
    f: g?.hiders.map((h) => (h.place ? +h.place.f.toFixed(4) : null)) ?? [],
    next: Math.random(), // (the game's own random numbers, seeded: as many drawn so far, the same next one; the strip's faces are drawn at the light, after anybody moves)
  };
}

const first = await play(3), other = await play(8), again = await play(3);
const same = JSON.stringify(first) === JSON.stringify(again);
check('the same seed gives the same park, whatever ran before it in the process: the first game of a file and the same seed after two others (the table opened, the games loaded, faces drawn, a round of hide and seek to the light; #210)',
  first.opened && first.pics.jig && first.pics.spot && first.phase === 'seek' && same && JSON.stringify(first.at) !== JSON.stringify(other.at), same ? { phase: first.phase, f: first.f, pics: first.pics } : { first, again });
