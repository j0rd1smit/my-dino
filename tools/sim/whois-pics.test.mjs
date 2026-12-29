// Who is it's side views (src/scenes/games/whois-pics.js): where the parts lie in a picture (the clue's zoom on a
// head, the hand at a part) come from its render. A render that failed (a lost context, a stale or empty picture:
// icons.snapshot throws it away) used to keep its places for the rest of the session: the whole square, uncropped, so
// every good picture of that dinosaur after it had its head and tail in the wrong place (#183). In node every render is
// empty (no WebGL), so a good one is faked: a snapshot with an animal drawn in its middle.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, newGame } from './lib-story.mjs';
import { dinoSide } from '../../src/scenes/games/whois-pics.js';

hushConsole();
const rows = [];
const SP = ['trex', 'stegosaurus', 'triceratops', 'brachiosaurus'];
for (const seed of seeds()) {
  const H = await newGame({ seed }), I = H.G.icons;
  const sp = SP[seed % SP.length], look = 100 + seed; // (a look of its own per seed: the places are the module's, shared by every game in this file)
  // 1. the real render: in node it fails (an empty picture), so its places are its own and not kept
  const bad = dinoSide(I, sp, look, 2, true);
  // 2. a render that works: the animal fills a band in the middle (x 60–260, y 110–210 of the 320 px square)
  const snap0 = I.snapshot;
  I.snapshot = (obj, o = {}) => {
    const n = o.size ?? 320, data = new Uint8ClampedArray(n * n * 4);
    for (let y = 110; y < 210; y++) for (let x = 60; x < 260; x++) data[(y * n + x) * 4 + 3] = 255;
    I.failed = false;
    return { width: n, height: n, getContext: () => ({ getImageData: () => ({ data }) }) };
  };
  let good;
  try { good = dinoSide(I, sp, look, 2, false); } finally { I.snapshot = snap0; }
  // 3. and once more from the cache (no render): the good places
  const again = dinoSide(I, sp, look, 2, false);
  rows.push({ seed, sp, badAspect: +bad.at.aspect.toFixed(2), goodAspect: +good.at.aspect.toFixed(2), againAspect: +again.at.aspect.toFixed(2),
    head: good.at.head, badHead: bad.at.head });
}
// (the band is 200 + room by 100 + room: about 1.9 wide for 1 high; the failed one is the square)
check('who is it: a side view that failed to render keeps no places; the next good render of that dinosaur sets its own, and they stay (#183)',
  rows.every((r) => Math.abs(r.badAspect - 1) < 0.05 && r.goodAspect > 1.6 && r.goodAspect < 2.2 && r.againAspect === r.goodAspect), rows);
