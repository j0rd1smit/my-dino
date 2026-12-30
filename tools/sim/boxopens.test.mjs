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
//    on its own; the coach's "tap the present" is not learned by it (the hand still shows him the next box)
const R1 = [], R2 = [], R3 = [];
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games&still=0' });
  const { G, step, until } = H;
  until(() => G.started && G.mode === 'play' && G.present?.prop.landed, 30);
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  const unl0 = G.save.unlocked.length, learn0 = G.coach.n('present');
  const t0 = G.time;
  until(() => !G.present, BOX_OPENS - 5);
  const early = !G.present;
  until(() => !G.present, 30);
  const at = r2(G.time - t0), opened = G.rewards.active;
  until(() => !G.rewards.active && G.mode === 'play', 60); // (the box knocks itself open after 7 s, and shows its thing)
  R1.push({ seed, early, at, opened, back: G.mode === 'play' && !G.rewards.active, pending: !!G.here.pending, learned: G.coach.n('present') - learn0, unlocked: G.save.unlocked.length - unl0 });

  // 2. the minutes count only while the park is his: a finger on the screen, a close-up, the album stop them
  const H2 = await makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games&still=0' });
  const G2 = H2.G;
  H2.until(() => G2.started && G2.mode === 'play' && G2.present?.prop.landed, 30);
  G2.wishes.off = true; for (const w of [...G2.wishes.list]) G2.wishes._end(w, false, true);
  G2.pointers.set(99, { kind: 'ground', t: 0 }); H2.step(BOX_OPENS + 10); // (a finger held down, 3 minutes and more)
  const finger = !!G2.present; G2.pointers.delete(99);
  G2.hud.openAlbum(); H2.step(BOX_OPENS + 10); const album = !!G2.present; G2.hud.closeOverlay();
  H2.step(30); const w30 = G2.present?.wait;
  H2.until(() => !G2.present, BOX_OPENS);
  R2.push({ seed, finger, album, w30: r2(w30 ?? -1), opened: !G2.present && G2.rewards.active });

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
}
check(`a gift box nobody taps opens by itself after ${BOX_OPENS / 60} minutes of the park in play (not before), its scene runs to its end alone and the thing is his; the coach does not count it as his tap`,
  R1.every((x) => !x.early && x.at >= BOX_OPENS && x.at < BOX_OPENS + 2 && x.opened && x.back && !x.pending && x.unlocked === 1 && x.learned === 0), R1);
check('…the minutes count only while the park is his: not under a finger held on the screen, nor under the album; then on from where they were',
  R2.every((x) => x.finger && x.album && x.w30 > 25 && x.w30 < 35 && x.opened), R2);
check('…a nest never opens itself (its scene waits for him to choose an egg)', R3.every((x) => x.nest && x.still), R3);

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
