// The gift ladder in steps (owner, 1 Jan 2027: "steps in the ladder: a gift randomly selects an unreceived gift from the
// step … when everything in that step is given we move on to the next step"; "the save does not need to know about
// it"). Each park's own order comes from its first dinosaur's seed (ladder.js parkOrder); the rules of every order are
// checked in tools/save-compat.mjs for many seeds. Here the real game: its gift boxes follow the park's order, two parks
// differ, a reload in the middle of the reveal brings the same gift, and the save keeps nothing new. In node, on the
// game's own clock.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, reloadFrom } from './lib-story.mjs';
import { parkOrder, parkSteps, parkSeed, GAME_ORDER } from '../../src/ladder.js';

hushConsole();

// a park of the scenario "a gift box waits", its first dinosaur with `first` as its seed, with the first `steps` steps of
// its own (the binoculars, its first hat, the flower bed and its first toy: the fifth step next, the beach, the shades
// and the pinwheel in the park's order; #236: the hat and the toy are the park's own); every game given already, so
// only the ladder comes
const park = (first, seed, steps = 4) => makeGame({ scenario: 'gift-waiting', seed, params: 'calm=weather,games&still=0',
  edit: (s) => { s.dinos[0].seed = first; s.unlocked = [...parkSteps(first).slice(0, steps).flat(), ...GAME_ORDER]; } });

/** Opens the box waiting in the park, and runs its scene to the end: the gift it gave (null: no box, or none came). */
const openBox = (H) => {
  const { G, until } = H;
  if (!until(() => G.present?.prop.landed && G.mode === 'play', 30)) return null;
  const n = G.save.unlocked.length;
  G.openPresent();
  const done = until(() => !G.rewards.active && G.mode === 'play', 90);
  G.hud.closeTray();
  return done && G.save.unlocked.length === n + 1 ? G.save.unlocked[n] : null;
};

/** Pays for the next box (the stars of the meter), so one lands. */
const buy = (G) => { G.save.stars = G.starsNeeded + 1; G._checkMeter(); };

// two seeds of a first dinosaur whose parks differ at the fifth rung
const A = 10, B = [...Array(64).keys()].map((k) => 1000 + k).find((s) => parkOrder(s)[4] !== parkOrder(A)[4]);
const R1 = [], R2 = [], R3 = [];
for (const seed of seeds()) {
  // 1. a park's boxes give its own order, the whole of a step before the next; a park with another first dinosaur gets
  //    another order (the same gifts)
  for (const first of [A, B]) {
    const H = await park(first, seed), G = H.G;
    G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G._eggDue = () => false; // (the park's dinosaurs grow meanwhile: a nest would come before the next box)
    const own = parkSeed(G.save.dinos), want = parkOrder(own).slice(4, 4 + 3 + 1 + 4), got = [];
    for (let k = 0; k < want.length; k++) {
      if (k) buy(G);
      got.push(openBox(H));
    }
    R1.push({ seed, first, own, want, got });
  }

  // 2. a reload in the middle of the reveal brings the same box back, and it gives the same gift (the gift is not in the
  //    save: it is worked out again from what the park has, and that did not change). At the start of a step of six
  //    (the medal, the top hat, the sand castle, the stars, the snow and the snowman: many orders), three parks
  for (const first of [1, 2, 10]) { // (their first gifts there: the sand castle, the snowman, the medal)
    const H = await park(first, seed, 8), G = H.G; // (the first eight steps: the park stands at the start of the ninth)
    G.wishes.off = true;
    H.until(() => G.present?.prop.landed && G.mode === 'play', 30);
    G.openPresent();
    const opened = G.rewards.unlockId;
    H.step(1.5);
    const H2 = await reloadFrom(H, { seed: seed + 1 }), G2 = H2.G; // (another random stream after the reload: the gift must not care)
    G2.wishes.off = true;
    const gift = openBox(H2);
    R2.push({ seed, first, opened, gift, want: parkOrder(first)[parkSteps(first).slice(0, 8).flat().length] });
  }

  // 3. the save keeps nothing of the order: opening a box adds no key to it, and a park's order is the same after a trip
  //    through the transfer link (its dinosaurs' seeds travel in it)
  {
    const H = await park(B, seed), G = H.G;
    G.wishes.off = true;
    const keys0 = Object.keys(JSON.parse(JSON.stringify(G.save))).sort().join();
    openBox(H);
    G.persist();
    const keys1 = Object.keys(JSON.parse(JSON.stringify(G.save))).sort().join();
    const S = await import('../../src/engine/save.js');
    const back = S.sanitize(S.migrate(await S.decodeSave(await S.encodeSave(G.save))));
    R3.push({ seed, same: keys0 === keys1, extra: keys1.split(',').filter((k) => !keys0.split(',').includes(k)), link: parkSeed(back.dinos) === parkSeed(G.save.dinos) && parkSeed(back.dinos) === B });
  }
}

const stepOf = (own, id) => parkSteps(own).findIndex((st) => st.includes(id));
check('a park\'s gift boxes follow its own order, a step at a time (the beach, the shades and the pinwheel, then its second toy, then the next four)',
  R1.every((r) => r.own === r.first && r.got.join() === r.want.join() && r.got.every((id, k) => k === 0 || stepOf(r.own, id) >= stepOf(r.own, r.got[k - 1]))), R1);
check('…another first dinosaur, another order',
  seeds().every((seed) => { const [a, b] = R1.filter((r) => r.seed === seed); return a && b && a.got.join() !== b.got.join(); }), { A, B, R1 });
check('a reload in the middle of the reveal: the same box comes back and gives the same gift', R2.every((r) => r.opened === r.want && r.gift === r.want), R2);
check('…three parks, three first gifts of that step of six (their own orders)', new Set(R2.filter((r) => r.seed === seeds()[0]).map((r) => r.want)).size === 3, R2);
check('opening a box adds nothing new to the save (the same keys), and the transfer link carries the seed the order comes from', R3.every((r) => r.same && r.link), R3);
