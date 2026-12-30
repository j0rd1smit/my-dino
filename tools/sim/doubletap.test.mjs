// The double tap on a dinosaur (#93, #98, #100): only a deliberate double tap opens its close-up; one tap, a pat with two
// fingers, tap-tap-tap (a toddler's row of hellos), a double tap straight after a tap and a steady 3 taps a second do not.
// The browser steps (tools/smoke.mjs) failed on 29 Dec when a wish was left over (#185). Here: 8 seeds × 6 rhythms, each
// on a park at rest, on a clock the test moves (the rhythm is exact, whatever the machine).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
hushConsole();
const bad = [];
let runs = 0;
for (let seed = 1; seed <= 8; seed++) {
  const { G, clock, step, ev, quiet, spotOn, settle } = await makeGame({ scenario: 'play-together', seed });
  settle();
  // (the seed's dinosaur, or the next one a finger can reach: one behind another from the camera has no spot to tap, as
  // the stegosaurus of seed 8 behind the triceratops, once node's object ids stopped sharing the game's random numbers, #210)
  quiet(); step(0.6); // (the park at rest and the camera on it: right after settle its picture is not yet where it will be)
  const n = G.actors.length, a = Array.from({ length: n }, (_, k) => G.actors[(seed + k) % n]).find((x) => spotOn(x)) ?? G.actors[seed % n];
  const taps = (gaps, fingers = 1) => {
    quiet(a); step(0.6);
    const p = spotOn(a);
    if (!p) return 'no spot';
    const one = () => { for (let f = 0; f < fingers; f++) ev('pointerdown', ...p, 31 + f); clock.t += 40; for (let f = 0; f < fingers; f++) ev('pointerup', ...p, 31 + f); };
    one();
    for (const g of gaps) { clock.t += g; one(); }
    step(1.2);
    return G.mode;
  };
  const r = { one: taps([]), pat: taps([], 2), mash: taps([80, 80]), soon: taps([460, 80]), drum: taps([293, 293]), dbl: taps([120]) };
  runs++;
  const ok = r.one === 'play' && r.pat === 'play' && r.mash === 'play' && r.soon === 'play' && r.drum === 'play' && r.dbl === 'visit' && G.visit?.actor === a;
  if (!ok) bad.push({ seed, sp: a.data.sp, ...r });
}
check('only a deliberate double tap opens the close-up: one tap, a two-finger pat, tap-tap-tap, a double tap right after a tap and 3 taps a second stay hellos (8 seeds)', !bad.length, { runs, bad: bad.slice(0, 4) });
