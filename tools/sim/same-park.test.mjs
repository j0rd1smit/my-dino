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
  const a = G.actors.find((x) => !x.removed && !x.asleep && x.data.area === G.save.area);
  const opened = !!G.openTable(a, 'park') && (await untilAsync(() => G.table.state?.all?.includes('hide') && G.table.state.phase === 'menu', 20));
  if (opened) { G.table.palmUntil = 0; G.table.start('hide'); }
  for (let i = 0; i < 60 * 20 && G.parkGame?.phase !== 'seek'; i++) step(1 / 60);
  step(1);
  const g = G.parkGame;
  return {
    opened, phase: g?.phase ?? null, t: +G.time.toFixed(3),
    at: G.actors.map((x) => [x.data.sp, +x.pos.x.toFixed(4), +x.pos.z.toFixed(4)]),
    f: g?.hiders.map((h) => (h.place ? +h.place.f.toFixed(4) : null)) ?? [],
    next: Math.random(), // (the game's own random numbers, seeded: as many drawn so far, the same next one; the strip's faces are drawn at the light, after anybody moves)
  };
}

const first = await play(3), other = await play(8), again = await play(3);
const same = JSON.stringify(first) === JSON.stringify(again);
check('the same seed gives the same park, whatever ran before it in the process: the first game of a file and the same seed after two others (the table opened, the games loaded, faces drawn, a round of hide and seek to the light; #210)',
  first.opened && first.phase === 'seek' && same && JSON.stringify(first.at) !== JSON.stringify(other.at), same ? { phase: first.phase, f: first.f } : { first, again });
