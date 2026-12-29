> A review for #184 (29 Dec 2026), kept as evidence for `notes/testing.md`. Paths into a session's scratchpad (logs, probe
> scripts) are gone; what they showed is in the text.

# Tests 3: what in the game's own architecture makes it hard to test, and what small changes would fix it

Read-only review for #184, 29 Dec 2026, on `main` at 49201b0. No repo file was edited, no browser test was run.
I ran short node experiments in the scratchpad (`/tmp/claude-0/s/731410968978/scratchpad/hd/`, with happy-dom 15
installed there; the appendix has the code). Line numbers are from 49201b0.

## 0. Verdict

1. **The real `Game` already runs headless in node, with no game-code change.** It needs happy-dom, a 2-D canvas
   that draws nothing, and a 12-line `WebGLRenderer` stub swapped in by a node loader hook. The run hatches an egg,
   takes a fern from the HUD tray with a real DOM pointer event, and feeds the baby with a real canvas pointer event
   (stars 0 → 1). It runs at **about 400× real time** (5 game minutes in 0.74 s). Boot plus hatch takes 0.46 s.
   **All 19 `dev/scenarios.json` parks** were opened and played for 20 game seconds each in **5.5 s** in one process
   (the browser's `scenarios` section takes 47–48 s). All 66 modules in `src/` import cleanly in node except
   `main.js` and `testflags.js`, which read `location` at the top level.
2. **`?seed=1` does not make a browser run reproducible, and it couples every system to every other one.** There
   is one shared `Math.random` stream. In 3 game minutes, 18,736 numbers were drawn from it:
   - 58 % by three.js's `generateUUID` (4 numbers for every object, material or geometry created);
   - 38 % by `world/fx.js` particles;
   - only about 3.5 % by gameplay.

   In the browser the same stream is also drawn on the wall clock: the music's `setInterval(80 ms)`
   (audio.js:399–435), sound effects only once the AudioContext is `running` (audio.js:80), and album portraits
   built one per `requestAnimationFrame` (hud.js:1452). In node, doubling every puff of particles moved the baby
   3.2 m and changed its 5th wish (play:ball → cuddle). With gameplay on its own stream, the same change gave a
   bit-identical run.
3. **Between two test calls the game runs free.** `frame()` (game.js:2314–2333) steps the game as wall time allows,
   so the game time between two `page.evaluate`s is 0–0.4 s and depends on the machine. That is the largest flake
   class in the history (aim then touch, quiet then start, set up then look). One flag that stops `frame()` from
   stepping removes it.
4. **What starts by itself has no single off switch, and nothing official puts the park at rest.** The tests stub
   it themselves:
   - `game._checkMeter = () => {}` 36 times, `game.persist = () => {}` 13 times;
   - 8 hand-written `quiet()` copies (smoke-gifts, gifts3, together, toys2, tug, touch, seesaw, toysaway), each
     touching up to about 25 internals.

   A copy that misses one thing is exactly how #185 and #179 happened.
5. **Input timing is on `performance.now()`, and nothing can be injected.** This covers the double tap, the pat,
   strokes, flicks, holds and the HUD's tap windows. The double-tap step therefore replaces `performance.now` for
   the rest of the page (smoke.mjs:1583). That leak broke the hold ring once (learnings, 23 Dec).

## 1. Randomness

**Generator.** `src/engine/testflags.js:16–24` replaces `Math.random` with mulberry32 when `?seed=N` is given, before
any module runs. The engine review chose this on purpose ("one line, zero churn in 116 call sites",
notes/engine-review.md §3). There are now **226 `Math.random` calls in 34 files** under `src/`. Existing seeded,
per-object generators: `mulberry32(genes.seed)` for skins (dino/skin.js:10, 34), `makeRng(seed)` for props
(world/props.js:278), `mulberry32` in reward.js:37 and 94, `mulberry` in fossil-draw.js:396, and the table's `T.rnd`
(table.js:109, but that one is `Math.random` by default).

**Who draws, measured in node** (seed 1, hatch, then 3 game minutes with wishes on; stack-attributed):

| source | draws | what it decides |
|---|---:|---|
| three.js `generateUUID` (`vn`, 4 per object) | 10,876 | nothing (ids) |
| world/fx.js | 7,032 | particles; bubble bob phase (fx.js:181), which can take a tap |
| dino/actor.js | 237 | heading, idle lengths, tap reaction, what to do next, bubble timers |
| world/world.js | 164 | `randomPoint` (spawn spot, game.js:382) |
| dino/model.js | 136 | walk phase, breath, blink (model.js:75–79, 801); the phase moves the hit spheres, so it changes picking |
| game.js | 120 | egg choices (420), squabble and cold timers (154, 1830–1837), the side a called dinosaur enters from (620), room-making spots (719) |
| world/sights.js | 53 | where sights stand and move |
| dino/wishes.js | 50 | who asks, what, and the gaps |
| engine/save.js | 23 | `save.w = Math.random()` on **every save write** (save.js:448) |
| dino/favourites.js | 20 | when and where a favourite visit happens |
| reward, hud, emotes, decor, weather, garden, together | 1–7 each | the star's arc (hud.js:1142), a snore delay (hud.js:508), tag pairs (together.js:109) … |

Only in the browser (not in node): the **music** (audio.js:417–429, drawn from a `setInterval` on the wall
clock, while music is on; the suite never switches music off), **sound effects and voices** (`rand` in pitch,
audio.js:153, 291–368, only once `ctx.state === 'running'`, which an async `resume()` decides), and **icons and
album portraits** (Icons builds real meshes, so it draws uuids plus decor and model numbers; the first use of each
icon, and album cards one per rAF). Each of these moves the gameplay sequence by a different amount on every run
and every machine.

**Experiments (node, seed 1, 3 game minutes after the hatch, wishes on):**

| run | baby at the end | 2nd, 5th and 7th wish |
|---|---|---|
| shared stream | diplodocus (-1.22, 0.45) | 22.7 s play:ball, 87.4 s play:ball, 163.5 s food |
| shared stream, run again | identical to 4 decimals | identical |
| shared stream, **every fx puff doubled** | (1.73, -0.91) | 21.7 s, **96.2 s cuddle**, 155.2 s |
| looks (three.js + fx) on a stream of their own | styracosaurus (0.77, -0.15) | 20.3, 92.3, 156.9 s |
| the same, **every fx puff doubled** | **identical to 4 decimals** | **identical** |

So in node the seed is fully deterministic: same seed, same run. A purely cosmetic change, though, re-rolls the
whole park for every later step. The species also changes when the cosmetic split is made, because the egg choice
comes after cosmetic draws. This is one cause of "steps that pass in a worktree and fail in the full suite"
(learnings): every merged feature re-deals the layout, the species and the wish order of the long story.

**Draws that change what a test sees:**
- who wishes what and when (wishes);
- where things lie (`items.drop`, a random spot; toys that land);
- whether a toy is played with alone (`… || Math.random() > 0.3` in items.js:2047, 2181, 2385, 2602, gifttoys.js:432);
- the sand friend and the sand bath (items.js:2447, 2479, 2499; tests force these with `I.sandFriend` and `I.sandBath`);
- the egg species (game.js:420);
- the walk phase, through picking;
- the bubble bob, through `bubbleAt`;
- squabble and cold timers;
- sights' places.

One smoke step even sets `Math.random = () => 0` around `goKite` (smoke.mjs:2195).

**Would one stream per system help? Yes, and it is cheap**, because 15 files already define
`const rand = (a, b) => a + Math.random() * (b - a)` once at the top (wishes, ballplay, care, favourites, actor, mud,
together, weather, gifttoys, visitors, gifttoys2, garden, items, audio, hide, game). Proposed:
- `src/engine/rng.js` with `stream(name)`, seeded from hash(seed, name) under `?seed` and plain `Math.random`
  otherwise. Production behaviour does not change.
- The `rand` one-liner in each file becomes `const R = stream('wishes'); const rand = …R()…`. The bare
  `Math.random()` calls in the same files become `R()`.
- Cosmetic code stays on `Math.random`: fx, audio, the model's blink, save.w, the hud's star arc. three.js cannot be
  moved, so the rule is that **gameplay never calls `Math.random`**.
- A per-actor stream (`this.rnd`, from the dinosaur's id) is a second step: a second dinosaur then does not shift
  the first one's sequence.
- **Named dice** generalise the `sandFriend ?? Math.random() < 0.25` pattern: `chance('sand.friend', 0.25)`, which
  a test can force by name (`rng.force({ 'sand.friend': true })`). This replaces seed hunting and
  `Math.random = () => 0`.
- Builders (decor, props, outfits) take their randomness from the object's seed, not from a stream. Icons build
  the same meshes, and must not move gameplay.

Sights (32 calls) and decor (14 calls) are behaviour, not looks: give them streams of their own.

## 2. Time

**Game time:**
- `game.time` and `Game.after(sec, fn, owner)` (owned timers, FIFO, #79/#80);
- the director's 0.5 s tick;
- `?fixed=1`: steps of exactly 1/60 s;
- `advanceUntil(cond, s)` (game.js:2353), which steps without frames but slows to frame pace while `wall()` is
  true: a flight, a trip, a pending double tap, or a `.fly` element (2357).

**Logic that still runs on the wall clock** (pictures that are only pictures are left out):

| what | where | clock |
|---|---|---|
| double tap: calm 600 ms, double 450 ms, close-up opens 400 ms later (`_visitDue`, checked in `step`), "late" 3 s | game.js:2118–2125, 2421–2423 | `performance.now` |
| pat or hello (`PAT_WINDOW` 1600 ms) | game.js:68, 2129 | `performance.now` |
| a finger counts as stroking after 250 ms (**mixed** with game-time `P.t > 0.3`) | game.js:2264 | both |
| flick speed (`P.hist`), trick gesture length | game.js:1889, 2137, 2176–2214 | `performance.now` |
| second tap on a food tile drops it (600 ms) | game.js:1240–1243 | `performance.now` |
| the trip: area swap and `travelling = false` (the director's `away` fact) come from the iris's WAAPI `onfinish`, or a 3 s `setTimeout` | hud.js:840–861, game.js:516–528 | WAAPI / `setTimeout` |
| grown-ups' sheet closes after 60 s / 90 s untouched | hud.js:1373 (`sheetAt`, 172–173, 1489, 1581) | `performance.now` |
| HUD tap windows: area windows 900 ms, "a finger on the park" < 8 s, the whistle's faces 900 ms, the ✕ 900 ms, button debounce 250 ms | hud.js:40, 757–777, 1195–1229, 1287–1297 | `performance.now` |
| a new button's pop-in ends (`animationend`, else 1400 ms) | hud.js:32–34 | DOM |
| hold to act (full screen off, 1.3 s) | engine/screen.js:59–93 | `performance.now` + rAF |
| recorded clip late, so the device voice speaks instead (2.5 s) | speech.js:197 | `setTimeout` |
| mic "loud" gate | audio.js:148, 246, 286; game.js:2395 | `performance.now` |
| music generation (also draws random) | audio.js:399–435 | `setInterval` 80 ms |
| phone upright, so time stands still | main.js:132–133 | `setInterval` 600 ms |
| hidden 10 min means a new visit for the coach; hours away mean needs drop | game.js:205, 272 | `Date.now` |
| the games' daily rung (`SK.today()`) | skill.js:43; table.js:807; hide.js:382 | `Date.now` (holidays already have `?date=`, holidays.js:117–123) |
| table palm 400 ms; jigsaw drag stale 1 s; card to pile 420 ms | table.js:134, 303, 630; jigsaw.js:192–211 | `performance.now`, `setTimeout` |

**The free-running loop.** With `fixed=1`, each drawn frame runs `k × fast` steps, where k is the 1/60 s steps the
frame's wall time holds (dt clamped at 50 ms):
- a fast machine at 60 fps: 8 steps a frame (8× real time);
- software WebGL at 5 fps: 24 steps (0.4 game s) a frame (2× real time).

Every `state()` the suite makes is followed by an unknown 0 to 0.4 game s, and the suite has **2,149 `state(…)`
call sites**. That is the root of "No frame is promised between two `evaluate` calls" (learnings, 22 Dec), #153,
#152, #185-2, #125, #102 and #121.

## 3. Coupling

**Size.** `src/game.js` is 2,493 lines with about 200 members. Inside it:
- the meter, the presents, the nests and the ladder (about 657–1042);
- input (about 1842–2264);
- areas and trips, night, held food, close-ups, autosave.

**What depends on what:**
- Every system gets `G` and calls a wide surface of it. `Actor` alone uses 35 distinct `G.` members (items 27×,
  fx 22×, time, world, night, wishes …).
- The HUD is called through 79 distinct members from 20 files.
- The HUD holds game logic of its own: the whistle's faces fold (`G.idle > 12`), the album closes after 20 s idle,
  the windows beckon, the door refreshes, the trip ends.

**What steps without the renderer and the DOM:**
- Pure and already tested in node: the director (`smoke-director.mjs`'s table step), skill.js, opponent.js,
  connect4.js, whois-deal.js, holidays.js, save.js (save-compat).
- Not on its own: Wishes, Items and Actor need about 35 `G` members each. A stub `G` would be a second game.
- **But the whole `Game` steps in node today** (§0.1). The only things missing are layout (happy-dom gives zero
  rects and `elementFromPoint` returns null), WAAPI (`el.animate` is missing, so pictures end at once), WebGL
  (icons and photos fail; 18 "icon render failed" warnings at boot) and AudioContext (`audio.ready` is false). So
  "is a button over it", "the bubble's screen position", "the clip played" and pixels stay browser checks;
  everything about rules, timers, the save, picking from a ray and the director can move to node.

**`tools/pace.mjs`** plays the real game in Chromium with swiftshader:
- no `seed` and no `fixed`; `fast=20`;
- `renderer.render = () => {}` and sound off;
- a scripted child that wraps `G.step` and calls game methods (`give`, `useItem`, `openVisit`, `_swapArea`), not
  pointer events;
- about 100 s per 30 played minutes, which is 18× real time.

The node harness steps at about 400×. pace's bot would run unchanged there (30 min in about 5 s, three profiles
twice in about 30 s instead of about 10 min), and seeded too.

**Game construction is not repeatable in one process.** The constructor and `start()` add `window` listeners
(game.js:197–209, 305–311) and an animation loop, and nothing removes them. My 19-scenario run reused one page and
leaked them. A `dispose()` or one process per test file solves this.

## 4. Input and picking

How a touch becomes an action:
1. The canvas gets `pointerdown`, which calls `_down(e)` (game.js:1961) **synchronously**, against the camera and
   bones of the last step.
2. `_down` asks, in this order:
   - `_ray` (needs `canvas.getBoundingClientRect`);
   - the reward scene;
   - the table and hide modes;
   - `fx.bubbleAt` (screen space);
   - the present (`_onPresent`);
   - `garden.hits`;
   - held food (`_pickActor`, else the ground);
   - `items.pick`, with the *flat* and *own* rules that let a dinosaur in front take the touch (1997–2006);
   - the visit's ball and sponge;
   - `_pickActor` (hit spheres, a minimum of 22 px, game.js:1857);
   - `visitors.pick`, `decor.pick`;
   - the ground.
3. `pointermove` updates `moved`, `hist` (`performance.now`) and `path`.
4. `_pointers(dt)` in `step` handles strokes, drags and follow.
5. `pointerup` calls `_up` (2082): a flick, a trick gesture, the ouch / wish shortcut to the close-up (#135), and
   the tap rhythm.

**Can it be tested from a point without real events or frames in between?** Mostly yes:
- `_ray(x, y)` + `_pickActor` / `items.pick` is a pure query of the state at the last step.
- `_down` and `_up` take `{clientX, clientY, pointerId}`.
- In node, real `PointerEvent`s on the canvas worked, and the #100 rhythms ran against a hand-moved clock: mash
  80/80, soon 460/80, drum 293/293 and a single tap all stayed "play"; a real double tap at 120 ms opened the
  close-up. It took 0.2 s, plus 0.6 s for boot and hatch, every time.

What is missing:
- **A side-effect-free "what does a finger at (x, y) get"**: decision and effect are interleaved in `_down`'s 120
  lines.
- **An injectable input clock.**
- **A pure tap-rhythm function** (calm, double, third tap, pat window).

Without them, the tests re-implement the decision. `reach`, `reachActor`, `screen`, `covered`, `inFront` and
`tapAt` are copied in smoke-toys2.mjs:20–70, smoke-seesaw.mjs:50, smoke-together.mjs:27, smoke-toysaway.mjs:25–78
and smoke-touch.mjs. They also aim and touch in different calls (#185-2, #152, #125, #102, #96).

## 5. What the tests reach into today

Counted over `tools/smoke*.mjs` and `quick-smoke.mjs`:
- **257 accesses to 37 distinct private `game._x` members.** The most used are `_checkMeter` 73, `_ray` 46,
  `_pickActor` 28, `_eggDue` 11, `_updateMeter` 10, `_landPresent` 10, `_visitDue` 7 and `_clearHeld` 13.
- **124 replacements of about 50 game functions:**
  - `_checkMeter = () => {}` 36 times (plus 3 restores);
  - `persist = () => {}` 12 + 1;
  - `G.reward`, `audio.sfx` and `favourites.pay` wrapped 5 times each, to record what happened;
  - `fx.*` (puff, bump, burst, hearts, notes, bubbleAt), `openVisit`, `openPresent`, `goToArea`, `I.update`,
    `G.step`, `hud.showSight`, `hud.photoTaken` and others.
- **3 `Object.defineProperty` tracers**: who sets `a.onArrive` (smoke.mjs:510) and who arms `_visitDue`
  (smoke.mjs:1580).
- **1 permanent `performance.now` replacement** (smoke.mjs:1583) and **4 `Math.random` overrides**.
- Switches the game does not own: `.frozen` 87 times (a scene flag reused to park dinosaurs, which "makes them
  walls"), `wishes.off` 83, `together.off` 13, `director.hold` 9, `I.drumT = I.kiteT = I.bigT = I.sandT = I.hoopT = 1e9`,
  `learning.nextAt = 1e9`, `save.playT = -1e9`, `freeStarT`, `idle = 0`.
- **48 `// (tests)` counters** scattered in the game (sandTaps, hoopSpins, pitDives, bowlSolos, rides, homed …) and
  6 ad-hoc logs (coach, ballplay, together, table, whois, song).
- 2,149 `state()`, 134 `dispatchEvent` / `new PointerEvent`, 99 `page.mouse` / `touchscreen`, 69 `waitForTimeout`
  (35.6 s of literal waits) and 34 waits whose condition reads the DOM (polled at frame pace).

**Stable official seams that would replace this:**
- `?calm=` grows the kinds:
  - `moments` (the director's `_checkMeter`);
  - `visitors`;
  - `learn` (tricks shown);
  - `toys` (a toy played with alone; one `Items.alone(kind)` gate in place of five `*T` timers);
  - `arrive` (buttons by the clock);
  - `autoclose` (close-up 45 s, binoculars 40 s, pocket 25 s, album 20 s, sheet 60 s; on by default in the suite,
    off in the steps about them).
- `game.quiet()`: every system's own `quiet()` (wishes in flight, squabble, held food, lying things, emotes, a
  game of their own, visitors, the director's pause, idle clocks). It is kept next to the systems, so a new system
  adds its own.
- `game.test.only(...ids)`: the others go to the back and hold still, but still make room. Not `frozen`.
- `?hold=1`: `frame()` draws but never steps; the game moves only in `advanceUntil` / `advance` / `step(n)`.
- An input clock (`?clock=manual`, `game.test.clock(ms)`).
- `game.whatIsAt(x, y)` and `game.test.tap(target)` (aim and touch in one call).
- A **journal**: `G.journal?.(kind, data)`, write-only. Nothing in the game reads it, which fits the engine review's
  "no event bus". It records rewards, sounds, mode changes, wishes started and ended, close-ups opened, toys played
  alone and moments landed. Failure dumps print its last 20 lines.
- Fixtures: `new Game({ save })` in node, or `?try=<id>` in the browser. Checkpoints of the story are written as
  `dev/scenarios.json` entries.

## 6. Ranked changes: (signal + minutes saved) per effort

Flake history used for "removes": #85, #86, #95, #96, #102–#105, #118, #119, #121–#126, #152, #153, #158, #160,
#161, #163, #164, #168, #179 (6 steps), #185 (3). My classification of their causes:
- about 40 % the test racing the free-running loop (aim / touch, set up / look, quiet / start);
- about 25 % state left over in the long page (a wish, a visitor, a star, xp, a lying toy, the idle clock);
- about 15 % game logic on the wall clock (the glow's `setTimeout`, flick speed, the double tap, the whistle,
  the clip fetch);
- about 20 % real game bugs found by the flake: #85/#86 `_goMeet`, #104/#164 `_steer`, #126 `standBeside`, #161
  `_approach`. Those are the signal to keep.

Latest local full run (29 Dec 08:36, scratchpad full-18.log): **45.6 min, 681 ok, 3 FAIL (#185)**. Story 618 s,
games 741 s, voice 158 s, places 97 s, toysaway 99 s, species3 94 s, tug 92 s, gifts 90 s, coach 73 s. CI nightly
(28 Dec): 26.2 min, story 417 s, tug 173 s, toysaway 120 s.

| # | change | kind | effort | removes / saves | measure |
|---|---|---|---|---|---|
| 1 | **Node harness**: `tools/sim-lib.mjs` (happy-dom, canvas stub, `WebGLRenderer` stub via a loader hook; `until` / `step` / `tap` helpers) plus happy-dom as a devDependency. Then port the logic steps (director moments, wishes and rewards, the ladder and meter, night, areas and trips, toys played alone, tug and together rules, touch priority, tap rhythms, reload / save round trip) | **tests only** | S for the harness, M per module | Removes those steps' frame and evaluate races entirely (no free loop; node runs only when told). A step costs about 0.6 s instead of a section's 30–600 s. **Flake rate becomes measurable**: one step × 100 seeds in about 1 minute. pace in seconds. | minutes per full run; failures per 100 seeded runs |
| 2 | **`?hold=1`: `frame()` never steps** (1–3 lines at game.js:2325); adopt per page or module | needs game code (test flag) | XS (game), M (tests adopt) | The about-40 % race class: #185-2, #153, #152, #125, #121, #102, the first nightly's 3 of 4, and part of #179 (sun nod, `state:"called"`). Browser steps get the same game time on every machine. | the same step × 30 with CPU=4: 0 failures |
| 3 | **Split play from looks: `engine/rng.js` streams** (15 one-line `rand`s, plus the bare calls in gameplay files); cosmetics stay on `Math.random` | needs game code | S–M (mechanical) | A seed now means the same park in the browser (removes the music, audio-readiness and rAF-icon draws from play). A cosmetic or unrelated change no longer re-deals species, layout and wishes for later steps ("pass in a worktree, fail in the suite", 5 merges). | node check in `npm run check`: double every puff, journal identical (about 3 s); same seed twice → identical journal |
| 4 | **Calm kinds + `game.quiet()` + `game.test.only()`** (`moments`, `visitors`, `learn`, `toys`, `arrive`, `autoclose`; per-system `quiet()`) | needs game code (testflags.js, plus small `quiet()` methods in wishes, items, together, care, visitors) | S–M | The about-25 % leftover class: #185-1 (a wish left over), #179-3/4/5 (somebody free who should not be), #122 (a visitor's banner), #103 / #160 (idle closes), #118, #119. Deletes 36 `_checkMeter` stubs, 8 `quiet()` copies and most `.frozen` parking. | a lint in check-site: every self-starting timer (`G.time + rand(`) has a calm kind |
| 5 | **Input clock + a pure tap rhythm** (`engine/clock.js` `now()`; `_up`'s rhythm becomes `tapKind(last, now, …)`, tested in node with a table) | needs game code (game.js, hud.js, screen.js, items.js) | S | The double-tap close-up steps (#185 twice on 29 Dec, #125, #100 / #98 cases), flick speed under slow frames (#102), the clock leak that broke the hold ring. The step drops to a 20-row node table in milliseconds. | node table plus one browser step that a real double tap opens it |
| 6 | **Journal** (`G.journal?.(kind, data)` at reward, sfx, setMode, wish start / end, openVisit, toy alone, moment landed) | needs game code (one line per site; nothing reads it) | S | Short phases are recorded, not sampled (#123 kite flight, #105 juggle, #95). Replaces 48 `(tests)` counters, about 30 recording wrappers and the `defineProperty` tracers. Failure output: the last 20 lines in every dump. | wrappers deleted; dump shows the journal |
| 7 | **The trip and the sheet's idle close on game time**: `goToArea` swaps and ends via `G.after()`, the iris only a picture (as #78 did for `flyPresent`); `sheetAt` on game time | needs game code (game.js:516–528, hud.js:840–861, 1373) | S | The `away` fact flips at a fixed game time. `advanceUntil` no longer crawls at frame pace through trips (`wall()`), which helps places, areas and pace. | places section seconds |
| 8 | **`game.whatIsAt(x, y)` (a side-effect-free classifier split out of `_down`) + `game.test.tap(target)`** | needs game code (game.js input; its own adversarial review) | M | "Aim and touch in different frames" for good (#185-2, #152, #161 sprinkler, #96, #125). In node: sweep a grid of points over a scene and assert the toy-versus-dinosaur rules (#130, #110 review). Deletes the five copies of `reach` / `reachActor`. | grid test in node; copies deleted |
| 9 | **`Game.dispose()`** (window listeners, animation loop) | needs game code | XS | Many fixtures per node process. | — |
| 10 | **`SK.today()` honours `?date=`** like holidays.js | needs game code (skill.js) | XS | A run across midnight cannot change the daily rung. | — |

Order to build: 1 and 2 first (no risk; 2 is opt-in), then 4 and 3, then 5, 6 and 7, then 8. Items 2 to 10 are each
under a day and change nothing in a child's game: they are behind test flags, or they only move a timer from the
wall clock to game time, which the director work already did for the flights.

**Must wait until the owner's play-test feedback is in** (they touch `src/scenes/table.js` or `src/scenes/games/*`,
which the games lab is changing; the games section is also the slowest, 741 s):
- the table's `this.rnd = Math.random` (table.js:109) onto a seeded stream;
- hide.js's own `Math.random` (who hides, sides, the spot order: hide.js:411, 415, 523; `propSpots` and
  `gatherSpots` default `rnd = Math.random`, 197, 333);
- the palm and the jigsaw drag on the input clock (table.js:134, 303; jigsaw.js:192–211);
- the card-to-pile `setTimeout`s (table.js:630, 778);
- the cosmetic `setTimeout`s in whois, spotdiff and song;
- `SK.today()` call sites (table.js:807, hide.js:382);
- porting the games-lab steps to node.

The lab already has the right shape: `T.rnd`, `T.after`, `state(T)`, pure deals in whois-deal.js and connect4.js
tested by whois-sim and opponent-sim. It should be the model for the rest.

**Caveats:**
- The node harness checks rules, not looks or layout. Every "a button over it", "the clip plays", screenshot and
  WAAPI step stays in Playwright.
- happy-dom's `PointerEvent` and DOM are close to a browser's, not identical. Keep a small browser smoke of every
  ported area (the quick smoke already is one).
- Adding happy-dom is a devDependency decision for the owner: it is test tooling, the site stays build-free.

## Appendix: the harness as run (scratchpad `hd/`)

```js
// three-node.mjs: everything of three.js, but a renderer that draws nothing
export * from '/home/user/My-dino/vendor/three.min.js';
export class WebGLRenderer {
  constructor(o = {}) { this.domElement = o.canvas ?? document.createElement('canvas'); this.shadowMap = { enabled: false, type: 0 }; this.capabilities = { isWebGL2: true }; this.info = { render: {}, memory: {} }; this._pr = 1; this.renders = 0; }
  setPixelRatio(p) { this._pr = p; } getPixelRatio() { return this._pr; } setSize() {} render() { this.renders++; } setAnimationLoop(fn) { this._loop = fn; }
  getContext() { return { isContextLost: () => false, getParameter: () => 0 }; } setClearColor() {} compile() {} dispose() {} setRenderTarget() {} getRenderTarget() { return null; } clear() {} readRenderTargetPixels() {} getDrawingBufferSize(v) { return v; } getSize(v) { return v.set(1024, 768); }
}
// hooks.mjs (node --import ./register.mjs; register.mjs = module.register('./hooks.mjs', import.meta.url))
export async function resolve(spec, ctx, next) { const r = await next(spec, ctx); return r.url.endsWith('/My-dino/src/three.js') ? { ...r, url: new URL('./three-node.mjs', import.meta.url).href } : r; }
```
`dom.mjs`:
- `new Window({ url: 'http://localhost:8123/?autostart=1&seed=1&fixed=1&still=0&nosw=1&calm=…', width: 1024, height: 768 })`;
- `document.write(index.html without its scripts)`;
- `HTMLCanvasElement.prototype.getContext('2d')` returns a Proxy whose methods do nothing (`getImageData` returns
  a zeroed buffer, `measureText` returns `{ width }`, gradients get `addColorStop`);
- copy the window's globals onto `globalThis`;
- the canvas's `getBoundingClientRect` returns 0, 0, 1024, 768.

Then: `await import('src/engine/testflags.js')` (seeds `Math.random`), `new Game({ canvas: #stage, hudRoot: #hud,
save: freshSave(), params })`, `applyTestFlags(G)`, `G.start()`, and `for (…) { G.step(1/60); every 8: G.hud.update(8/60) }`.

Scripts:
- `run2.mjs`: hatch and feed through real events, plus the speed;
- `run3.mjs` / `run4.mjs`: determinism and the doubled particles;
- `split.mjs`: the looks / play split prototype;
- `run6.mjs`: the #100 rhythms;
- `run7.mjs`: all 19 scenarios.
