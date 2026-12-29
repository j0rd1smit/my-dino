// The seesaw's browser steps (December 2026, world/seesaw.js and GAMES.seesaw in dino/together.js) have all moved to node:
// tools/sim/seesaw.test.mjs (#184 step 4: the pair rides it and it pays once, their feet never sink into the grass, one
// alone rides it with his taps as the other rider, a mashing hand, a tap on the rider, the toy cap, a close-up, the
// whistle and the night mid-ride, a wish for it). Each was proven there (it fails on a broken game, and passes on 10
// seeds), and none needed a browser: nothing in them is layout, pixels, sound or a reload. Run them with
//   node tools/sim/run.mjs seesaw            (SEEDS=10 for ten parks; V=1 prints what each step saw)
// runSeesaw stays, doing nothing, for the full suite's "seesaw" section (tools/smoke.mjs); a new step that truly needs
// the page (what the seesaw looks like, where it is on the screen) goes here.
import { pathToFileURL } from 'node:url';

/** ctx: { page, state, until, check }. No browser steps left (see above). */
export async function seesawSteps() {}

/** The full suite's call (tools/smoke.mjs): no page to open any more. */
export async function runSeesaw() {}

// ------------------------------------------------------------------ alone: node tools/smoke-seesaw.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log('no browser steps for the seesaw: they run in node (node tools/sim/run.mjs seesaw)');
}
