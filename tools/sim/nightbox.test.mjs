// A box at bedtime (#128) in node: a gift box, a nest or a big present never stands in the park at night. The night
// puts it out of sight (it stays in the save), nothing new lands until the morning, and in the morning it drops in from
// the sky again and opens as always. The browser's nightbox section (tools/smoke-nightbox.mjs, gone by the deletion
// rule), on the scenario with a gift box waiting ("gift-waiting"), on several seeds. Its reload is `reloadFrom` (the
// save as stored, opened in a new game): weaker than a real reload of the page, which the story's reload steps keep.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, tapEl, xy, tap, reloadFrom } from './lib-story.mjs';
import { favouriteOf } from '../../src/dino/favourites.js';

hushConsole();
const PARAMS = 'calm=weather,games&still=0';
const calm = (G) => {
  G._eggDue = () => false; G.favourites.pay = () => false; G.save.settings.ouch = false; G.save.settings.poop = false; G.wishes.off = true;
  for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
};
const look = (G) => {
  let inScene = 0; G.scene.traverse((o) => { if (o.userData?.__nb) inScene++; });
  return { night: G.night, mode: G.mode, present: G.present ? [G.present.kind, !!G.present.prop.landed, !!G.present.id] : null, inScene,
    obstacle: G.obstacles.some((o) => o.present), pending: G.here.pending, flying: !!G.presentFlying, rewards: !!G.rewards.active, stars: G.save.stars, need: G.starsNeeded };
};
const tag = (G) => { if (G.present) G.present.prop.group.userData.__nb = 1; }; // (marks the box's own group: is it still in the scene?)
// (what the save as stored holds: in node the scenario's game keeps its save under the plain key, in the browser under
// its test slot's "@try" key)
const stored = (H) => { const S = H.win.localStorage, k = Object.keys(S).find((x) => x.startsWith('my-dino-save-v1')); return k ? JSON.parse(S.getItem(k)).areas?.valley?.pending ?? null : 'no save'; };
/** A tap on the moon (the sleep button): at night, once the sun may come. */
const moon = (H) => { const { G } = H; if (G.night) H.until(() => G.sunReady, 60); tapEl(H, G.hud.cats.sleep); H.step(0.1); };

const R = { gone: [], night: [], reload: [], morning: [], nest: [], fly: [], big: [] };
for (const seed of seeds()) {
  let H = await makeGame({ scenario: 'gift-waiting', seed, params: PARAMS }), G = H.G;
  H.until(() => G.started && G.mode === 'play' && G.actors.length === 2, 30);
  calm(G);

  // 1. a gift box standing in the park when he presses the moon: it goes out of sight, not out of the save; a tap where
  // it stood finds nothing and breaks nothing
  {
    const landed = H.until(() => !!G.present?.prop?.landed, 30);
    tag(G);
    const spot = G.present ? xy(H, G.present.pos.clone().setY(0.5)) : [0, 0];
    moon(H);
    H.until(() => G.night, 10);
    const gone = look(G);
    G.persist();
    const kept = stored(H);
    tap(H, ...spot); H.step(1);
    R.gone.push({ seed, landed, gone, kept, tapped: look(G) });
  }

  // 2. at night nothing lands: not the box that waits, not a full meter
  G.save.stars = G.starsNeeded + 1; G._checkMeter(); H.step(6);
  R.night.push({ seed, ...look(G) });

  // 3. a reload during the night (the save as stored, in a new game): still night, still no box, still in the save
  {
    G.persist();
    H = await reloadFrom(H, { seed, params: PARAMS }); G = H.G;
    H.until(() => G.started && G.mode === 'play' && G.actors.length === 2, 30);
    calm(G); H.step(5);
    R.reload.push({ seed, ...look(G) });
    G.save.stars = 0; G._updateMeter(); // (the meter filled at night: not in the steps below)
  }

  // 4. the morning: it drops in again and opens as always (what was inside is his)
  {
    const n0 = G.save.unlocked.length;
    moon(H);
    const back = H.until(() => !G.night && !!G.present?.prop?.landed && G.present.kind === 'gift', 90);
    G.openPresent();
    const opened = H.until(() => G.rewards.active, 10);
    H.until(() => !G.rewards.active && G.mode === 'play', 120);
    R.morning.push({ seed, back, opened, unlocked: G.save.unlocked.length - n0, now: look(G) });
    H.until(() => !G.present && !G.presentFlying, 20);
  }

  // 5. a nest still dropping in from the sky when the moon is pressed goes too, and lands again in the morning
  {
    G.here.pending = { kind: 'egg', sp: ['stegosaurus', 'ankylosaurus'] }; G._landPresent(G.here.pending, false); tag(G);
    const falling = !!G.present && !G.present.prop.landed; G.setNight(true);
    const drop = { falling, night: G.night, present: !!G.present };
    H.step(4);
    const nest = look(G);
    G.setNight(false);
    const back = H.until(() => !G.night && G.present?.kind === 'egg' && !!G.present.prop.landed, 90);
    R.nest.push({ seed, drop, nest, back });
    if (G.present) G.scene.remove(G.present.prop.group);
    G.present = null; G.here.pending = null; G.obstacles = G.obstacles.filter((o) => !o.present);
  }

  // 6. a gift box still flying out of the meter makes the moon only yawn (as during a growing-up show), and goes when
  // it has landed
  {
    G.save.stars = G.starsNeeded; G._checkMeter();
    const flying = !!G.presentFlying; G.setNight(true);
    const fly = { flying, night: G.night };
    H.until(() => !G.presentFlying && !!G.present, 20); tag(G);
    G.setNight(true);
    R.fly.push({ seed, fly, late: look(G) });
  }

  // 7. a big present (a favourite thing) the same way: out of sight at night, back and big in the morning
  {
    G.setNight(false);
    H.until(() => !G.night && !!G.present?.prop?.landed, 90);
    const check0 = G._checkMeter; G._checkMeter = () => {};
    if (G.present) G.scene.remove(G.present.prop.group);
    G.present = null; G.obstacles = G.obstacles.filter((o) => !o.present);
    const id = favouriteOf(G.actors[0].data.sp); G.here.pending = { kind: 'gift', sp: [], id }; G._landPresent(G.here.pending, false); tag(G);
    const big = { id, big: !!G.present?.prop.big };
    H.until(() => !!G.present?.prop?.landed, 20);
    G.setNight(true);
    const bigNight = look(G);
    G._checkMeter = check0; G.setNight(false);
    const bigBack = H.until(() => !G.night && !!G.present?.prop?.landed && G.present.id === id && !!G.present.prop.big, 90);
    R.big.push({ seed, big, bigNight, bigBack });
  }
}

check('a box at bedtime (#128): the moon puts a standing gift box out of sight; it stays in the save (nothing lost)',
  R.gone.every((r) => r.landed && r.gone.night && !r.gone.present && r.gone.inScene === 0 && !r.gone.obstacle && r.gone.pending?.kind === 'gift' && r.kept?.kind === 'gift' && r.tapped.night && !r.tapped.rewards && !r.tapped.present), R.gone);
check('…all night nothing lands: not the waiting box, not a full meter',
  R.night.every((r) => r.night && !r.present && !r.flying && r.pending?.kind === 'gift' && r.stars === r.need + 1), R.night);
check('…a reload during the night (the save as stored, in a new game): still night, no box in the park, and it still waits in the save',
  R.reload.every((r) => r.night && !r.present && r.pending?.kind === 'gift' && !r.flying), R.reload);
check('…in the morning the box drops in again, and a tap opens it (what was inside is his)',
  R.morning.every((r) => r.back && r.opened && r.unlocked === 1), R.morning);
check('…a nest that is still dropping in when the moon is pressed goes out of sight too, waits in the save, and lands again in the morning',
  R.nest.every((r) => r.drop.falling && r.drop.night && !r.drop.present && !r.nest.present && r.nest.inScene === 0 && r.nest.pending?.kind === 'egg' && r.back), R.nest);
check('…a gift box flying out of the meter: the moon only yawns, and once it has landed the moon puts it away',
  R.fly.every((r) => r.fly.flying && !r.fly.night && r.late.night && !r.late.present && r.late.inScene === 0 && r.late.pending?.kind === 'gift'), R.fly);
check('…a big present (a favourite thing) sleeps out of sight too and is back, big, in the morning',
  R.big.every((r) => r.big.big && r.bigNight.night && !r.bigNight.present && r.bigNight.inScene === 0 && r.bigNight.pending?.id === r.big.id && r.bigBack), R.big);
