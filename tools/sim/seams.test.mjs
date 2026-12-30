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
  // (a park with something to quiet: a boo-boo, a wish up, the star meter full so a gift box is due, wishes and games on)
  keep.data.ouch = 'bump'; G.wishes.off = false; G.together.off = false;
  G.wishes.start(here[1], 'teeth'); G.save.stars = G.starsNeeded + 1;
  const before = { wishes: G.wishes.list.length, full: G.save.stars > G.starsNeeded };
  G.quiet(keep);
  const R = { before, idle: here.every((a) => a.state === 'idle' && !a.emote), frozen: here.filter((a) => a.frozen).length, keepFree: !keep.frozen, ouch: here.some((a) => a.data.ouch), wishes: G.wishes.list.length, off: G.wishes.off && G.together.off };
  let wished = 0, present = 0;
  for (let i = 0; i < 60 * 60; i++) { step(1 / 60); if (G.wishes.list.length) wished++; if (G.present || G.presentFlying) present++; }
  Object.assign(R, { wished, present, still: here.filter((a) => a !== keep).every((a) => a.frozen), keepState: keep.state });
  check('game.quiet(keep): with a wish up and the star meter full, every dinosaur idle, no boo-boo, the wish gone, all but the one kept frozen; a minute later still no wish and no gift box (the test flag the node harness and the browser share)',
    before.wishes === 1 && before.full && R.idle && R.frozen === here.length - 1 && R.keepFree && !R.ouch && R.wishes === 0 && R.off && R.wished === 0 && R.present === 0 && R.still, R);
}

// the trip and the grown-ups' pages on the game's clock (?fixed=1): a trip's swap at 0.48 s and its end at 1.12 s of game
// time, whatever the page's animations do (node has none); the parents' page closes after 60 s untouched, the guide 90
{
  const H = await makeGame({ scenario: 'games', seed: 3, params: 'try=games&calm=weather,games&still=0' }), { G, step } = H;
  H.settle(); G.quiet(); step(0.5);
  G.applyUnlock('beach');
  const from = G.save.area, went = G.goToArea('beach'), shield = () => !!document.querySelector('.iris-shield');
  const R = { went, at0: [G.save.area, !!G.travelling, shield()] };
  step(0.3); R.at03 = [G.save.area, !!G.travelling, shield()];
  step(0.3); R.at06 = [G.save.area, !!G.travelling, shield()];
  step(0.6); R.at12 = [G.save.area, !!G.travelling, shield()];
  check('?fixed=1: a trip runs on the game\'s clock: under way and still home until 0.48 s, in the new place and still travelling after it, over (no shield) by 1.2 s',
    went && R.at0[0] === from && R.at0[1] && R.at0[2] && R.at03[0] === from && R.at03[1] && R.at06[0] === 'beach' && R.at06[1] && R.at06[2] && R.at12[0] === 'beach' && !R.at12[1] && !R.at12[2], R);

  const open = () => G.hud.overlay.classList.contains('parents') && !G.hud.overlay.classList.contains('hidden');
  // (stepped here without the harness's page clock, which goes with the game's: the page's clock stands still, as a
  // test machine's would be ahead or behind, and only the game's clock may close the page)
  const gameOnly = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { G.step(1 / 60); if (i % 8 === 7) G.hud.update(8 / 60); } };
  G.hud.openParents(); const S = { opened: open() };
  gameOnly(50); S.at50 = open();
  G.hud.overlay.dispatchEvent(new H.win.Event('wheel')); // (a grown-up scrolls: the minute starts again)
  gameOnly(30); S.touched80 = open();
  gameOnly(35); S.at115 = open();
  G.hud.openGuide(); S.guide = open() && G.hud.overlay.classList.contains('guide');
  gameOnly(70); S.guide70 = open();
  gameOnly(25); S.guide95 = open();
  check('?fixed=1: the parents\' page closes by itself after a minute untouched on the game\'s clock (a scroll starts the minute again), the guide after a minute and a half',
    S.opened && S.at50 && S.touched80 && !S.at115 && S.guide && S.guide70 && !S.guide95, S);
}
