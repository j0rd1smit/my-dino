// #206, the owner (30 Dec 2026): "auto open if unopened for 3m+" and "sure" to an old wish joining their games. A gift
// box that lands just before he puts the tablet down kept the dinosaurs' games back for as long as he only watched
// (#154's watcher child, tools/pace.mjs), and so did a dinosaur with any wish. In node, on the game's own clock.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, r2 } from './lib-story.mjs';
import { BOX_OPENS } from '../../src/game.js';
import { OLD_WISH } from '../../src/dino/together.js';

hushConsole();

// 1. a gift box nobody taps opens by itself after BOX_OPENS seconds of the park in play, and its scene runs to its end
//    on its own; the coach's "tap the present" is not learned by it (the hand still shows him the next box). With the
//    still rule ON (#64, as he plays: a minute without a touch and time stands still): the child it is for only watches,
//    and a scene that waited for his touch stood on the stage for ever (review of #206; still=0 hid it)
const R1 = [], R2 = [], R3 = [], R5 = [], R6 = [];
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games' });
  const { G, step, until } = H;
  until(() => G.started && G.mode === 'play' && G.present?.prop.landed, 30);
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  const unl0 = G.save.unlocked.length, learn0 = G.coach.n('present');
  const t0 = G.time;
  until(() => !G.present, BOX_OPENS - 5);
  const early = !G.present;
  until(() => !G.present, 30);
  const at = r2(G.time - t0), opened = G.rewards.active, phase0 = G.rewards.phase, touch = r2(G.untouched);
  step(0.3); const hop = G.rewards.phase; // (the box hops to the stage as after a tap: no landing of its own in the park, no knock mid-air)
  until(() => !G.rewards.active && G.mode === 'play', 60); // (the box knocks itself open after 7 s, and shows its thing)
  R1.push({ seed, early, at, touch, opened, phase0, hop, back: G.mode === 'play' && !G.rewards.active, pending: !!G.here.pending, learned: G.coach.n('present') - learn0, unlocked: G.save.unlocked.length - unl0 });

  // 2. the minutes count only while the park is his: a finger on the screen, the album, a pocket open stop them, and
  //    they go on from where they were (100 s counted before: review of #206, a count that restarted passed with 0)
  const H2 = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games&still=0' });
  const G2 = H2.G;
  H2.until(() => G2.started && G2.mode === 'play' && G2.present?.prop.landed, 30);
  G2.wishes.off = true; for (const w of [...G2.wishes.list]) G2.wishes._end(w, false, true);
  G2.present.wait = 100;
  G2.pointers.set(99, { kind: 'ground', t: 0 }); H2.step(BOX_OPENS + 10); // (a finger held down, 3 minutes and more)
  const finger = !!G2.present; G2.pointers.delete(99);
  G2.hud.openAlbum(); H2.step(BOX_OPENS + 10); const album = !!G2.present; G2.hud.closeOverlay();
  // (a pocket open: he is choosing. It folds by itself after 25 s untouched, or for a hint of the coach's: the minutes
  // stand still for as long as it is open)
  G2.idle = 0;
  const tile = Object.keys(G2.hud.cats).find((id) => G2.hud.openPocket(id)), wp = G2.present?.wait;
  let openT = 0; while (G2.hud.open === tile && openT < 60) { H2.step(0.5); openT += 0.5; }
  const pocket = !!tile && openT >= 2 && Math.abs((G2.present?.wait ?? 0) - wp) < 1; G2.hud.closeTray(); // (< 1: the frames of the last half second after it folded)
  // (a picture dragged out of a pocket that folded under it, and the whistle's faces: the hud's own, not in G.pointers)
  const hold = (k) => { G2.idle = 0; const w0 = G2.present?.wait; G2.hud[k] = k === '_drag' ? { id: 'apple', fake: true } : true; H2.step(5); const w1 = G2.present?.wait; G2.hud[k] = k === '_drag' ? null : false; return w0 != null && w1 === w0; };
  const drag = hold('_drag'), calling = hold('calling');
  H2.step(30); const w30 = G2.present?.wait;
  H2.until(() => !G2.present, BOX_OPENS);
  R2.push({ seed, finger, album, tile, openT, pocket, drag, calling, w30: r2(w30 ?? -1), opened: !G2.present && G2.rewards.active });

  // 5. nobody has touched the screen for five minutes (NOBODY): nobody is watching, the box waits; a touch and it counts on
  const H5 = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games' });
  const G5 = H5.G;
  H5.until(() => G5.started && G5.mode === 'play' && G5.present?.prop.landed, 30);
  G5.wishes.off = true; for (const w of [...G5.wishes.list]) G5.wishes._end(w, false, true);
  G5.untouched = 301; H5.step(BOX_OPENS + 10); const waited = !!G5.present && r2(G5.present.wait ?? 0);
  G5.touched(); H5.until(() => !G5.present, BOX_OPENS + 5);
  R5.push({ seed, waited, opened: !G5.present && G5.rewards.active });

  // 3. a nest never opens itself: its scene waits for him to choose an egg
  const H3 = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games&still=0' });
  const G3 = H3.G;
  H3.until(() => G3.started && G3.mode === 'play', 30);
  G3.wishes.off = true; H3.settle();
  G3.here.pending = { kind: 'egg', sp: [] }; // (a nest owed here: the director lands it)
  H3.until(() => G3.present?.kind === 'egg' && G3.present.prop.landed, 60);
  const nest = G3.present?.kind === 'egg';
  if (nest) H3.step(BOX_OPENS * 2);
  R3.push({ seed, nest, still: G3.present?.kind === 'egg' && !G3.rewards.active });

  // 6. a box he tapped and a nest he tapped still wait for his touch (#64: a tap and walking away is not a gift or a
  //    hatch without him); only a box that opened by itself goes on alone
  const H6 = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games' });
  const G6 = H6.G;
  H6.until(() => G6.started && G6.mode === 'play' && G6.present?.prop.landed, 30);
  G6.wishes.off = true; for (const w of [...G6.wishes.list]) G6.wishes._end(w, false, true);
  G6.touched(); G6.openPresent();
  H6.until(() => G6.rewards.phase === 'open', 10);
  G6.untouched = 30; H6.step(60); const box = G6.rewards.active && G6.rewards.phase === 'open' && !G6.rewards.alone;
  const H7 = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games' });
  const G7 = H7.G;
  H7.until(() => G7.started && G7.mode === 'play', 30);
  G7.wishes.off = true; H7.settle();
  G7.here.pending = { kind: 'egg', sp: [] };
  H7.until(() => G7.present?.kind === 'egg' && G7.present.prop.landed, 60);
  G7.touched(); G7.openPresent();
  H7.until(() => G7.rewards.phase === 'choose', 20);
  const choosing = G7.rewards.phase === 'choose';
  G7.untouched = 30; H7.step(60); const nestWaits = choosing && G7.rewards.active && G7.rewards.phase === 'choose' && !G7.rewards.alone;
  R6.push({ seed, box, phase: G6.rewards.phase, nestWaits, nphase: G7.rewards.phase });
}
check(`a gift box nobody taps opens by itself after ${BOX_OPENS / 60} minutes of the park in play (not before; time standing still for the watcher does not stop it), its scene runs to its end alone and the thing is his; the coach does not count it as his tap`,
  R1.every((x) => !x.early && x.at >= BOX_OPENS && x.at < BOX_OPENS + 2 && x.touch > 60 && x.opened && x.back && !x.pending && x.unlocked === 1 && x.learned === 0), R1);
check('…it hops to the stage as after his tap (the scene starts at its drop, not knocked in mid-air)', R1.every((x) => x.phase0 === 'drop' && x.hop === 'drop'), R1);
check('…the minutes count only while the park is his: not under a finger held on the screen, nor under the album, nor with a pocket open; then on from where they were',
  R2.every((x) => x.finger && x.album && x.pocket && x.drag && x.calling && x.openT >= 10 && x.w30 > 125 && x.w30 < 135 && x.opened), R2);
check('…nobody has touched the screen for five minutes: the box waits (nobody is watching); a touch, and it opens 3 minutes on', R5.every((x) => x.waited === 0 && x.opened), R5);
check('…a nest never opens itself (its scene waits for him to choose an egg)', R3.every((x) => x.nest && x.still), R3);
check('…a box or a nest he tapped still waits for his touch when he walks away (only a box that opened by itself goes on alone)', R6.every((x) => x.box && x.nestWaits), R6);

// 4. a dinosaur with an old wish may play (its bubble along); a fresh one, a sleepy one, a muddy one may not. While it
//    plays its bubble shows and its wish's clock stands still; after the game the wish is still there for him
const R4 = [];
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'big-family', seed, params: 'calm=weather&still=0' });
  const { G, step, until } = H;
  until(() => G.started && G.mode === 'play', 30);
  G.together.off = true; G.wishes.off = true; G.save.settings.ouch = false;
  for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  H.settle();
  const here = G.actors.filter((a) => !a.removed && !a.asleep && !a.outside && a.data.area === G.save.area);
  until(() => here.slice(0, 3).every((a) => ['idle', 'walk', 'sit'].includes(a.state) && !a.busy && !a.script), 20);
  const [A, B, C] = here;
  const w = G.wishes.start(A, 'food'), s = G.wishes.start(C, 'sleepy');
  const fresh = G.together.free(A);
  w.age = OLD_WISH + 1; s.age = OLD_WISH + 1;
  const old = G.together.free(A), sleepy = G.together.free(C);
  G.together.off = false;
  const g = G.together.start('tag', [A, B], { cap: 20 });
  step(3);
  const age0 = w.age, bubble = !!w.bubble && G.fx.bubbles.some((b) => b.actor === A);
  step(6);
  const still = w.age === age0, playing = !!g && A.script === g && !g.done;
  until(() => !g || g.done, 60);
  step(1);
  R4.push({ seed, fresh, old, sleepy, started: !!g, bubble, still, playing, after: G.wishes.of(A) === w && !!w.bubble });
}
check(`a dinosaur whose wish has waited over ${OLD_WISH} s may join their game, its bubble along (not a fresh wish, not a sleepy one); while it plays the wish waits, and after the game it is still there for him`,
  R4.every((x) => !x.fresh && x.old && !x.sleepy && x.started && x.bubble && x.still && x.playing && x.after), R4);
