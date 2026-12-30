// The game's test seams (#184 step 5): small, behind test flags, nothing a child sees changes.
// - ?hold=1: the page's frames draw the park but never step the game; only the test moves time on (advanceUntil).
// - game.quiet(keep) (src/engine/testflags.js, with ?fixed=1): the park at rest, one place instead of a copy in every
//   test (the node harness's H.quiet is it).
// (?date= for the shared level rule's day: skill-date.test.mjs.)
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
hushConsole();

/** n drawn frames 1/60 s apart, as the browser's requestAnimationFrame calls them: the game time they move on. */
const frames = (G, n) => { const t0 = G.time; let now = G.last ?? 0; for (let i = 0; i < n; i++) { now += 1000 / 60; G.frame(now); } return +(G.time - t0).toFixed(3); };

{
  const held = await makeGame({ seed: 1, params: 'calm=weather,games&still=0&hold=1' }), free = await makeGame({ seed: 1, params: 'calm=weather,games&still=0' });
  let drawn = 0; const r0 = held.G.renderer.render.bind(held.G.renderer); held.G.renderer.render = (...a) => { drawn++; return r0(...a); };
  const R = { held: frames(held.G, 30), drawn, free: frames(free.G, 30) };
  const t0 = held.G.time; R.ok = await held.G.advanceUntil(() => false, 1); R.stepped = +(held.G.time - t0).toFixed(3);
  R.after = frames(held.G, 10);
  R.hand = [typeof held.G.hold, typeof free.G.hold]; // (the flag is no `hold`: that is his hand's (Game.hold), and a first try's this.hold = … took it away)
  check('?hold=1: thirty drawn frames draw the park and move no game time; the test\'s own advance does (one second), and frames after it still none; without it the frames move time on; his hand (game.hold) is still there',
    R.held === 0 && R.drawn === 30 && R.free > 0.4 && Math.abs(R.stepped - 1) < 0.02 && R.after === 0 && R.hand.every((t) => t === 'function'), R);
}

{
  const H = await makeGame({ scenario: 'games', seed: 2, params: 'try=games&calm=weather,games&still=0' }), { G, step } = H;
  H.settle(); step(1);
  const here = G.actors.filter((a) => !a.removed), keep = here[0];
  keep.data.ouch = 'bump'; G.wishes.off = false; G.together.off = false;
  G.quiet(keep);
  const R = { idle: here.every((a) => a.state === 'idle' && !a.emote), frozen: here.filter((a) => a.frozen).length, keepFree: !keep.frozen, ouch: here.some((a) => a.data.ouch), wishes: G.wishes.list.length, off: G.wishes.off && G.together.off };
  let wished = 0, present = 0, moment = 0;
  for (let i = 0; i < 60 * 60; i++) { step(1 / 60); if (G.wishes.list.length) wished++; if (G.present || G.presentFlying) present++; if (G.director.why?.('moment') === 'now') moment++; }
  Object.assign(R, { wished, present, still: here.filter((a) => a !== keep).every((a) => a.frozen), keepState: keep.state });
  check('game.quiet(keep): every dinosaur idle, no boo-boo, no wish, all but the one kept frozen; a minute later still no wish and no present (the test flag the node harness and the browser share)',
    R.idle && R.frozen === here.length - 1 && R.keepFree && !R.ouch && R.wishes === 0 && R.off && R.wished === 0 && R.present === 0 && R.still, R);
}
