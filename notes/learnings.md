# Learnings & gotchas

Add to this list whenever something surprising costs time.

## Tooling

- Headless Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL2.
  `tools/shot.mjs` already passes them. Rendering is slow (software) but accurate.
- three r187 no longer ships a minified single-file build. `vendor/three.min.js` is
  `three.module.js` + `three.core.js` bundled with esbuild (see architecture.md).
- `THREE.PCFSoftShadowMap` was removed in r187 (falls back to PCF with a warning) and
  `THREE.Clock` is deprecated in favour of `THREE.Timer`.
- Use `python3` + PIL (available) to montage several screenshots into one sheet before
  looking at them — far fewer round trips.

## Geometry

- Triangle winding is easy to get wrong in hand-rolled lofts. `MeshBuilder.grid()` gives
  outward faces when the ring frame satisfies `right × up = tangent` (rows advance along the
  tangent, columns go from `up` towards `right`). `fan()` faces the tangent direction (end
  cap); pass `flip` for a start cap.
- `node tools/check-geometry.mjs` prints the signed volume of each closed part; negative =
  inside-out. Open sheets (palate, teeth) are not meaningful there — check those by eye.
- UV seams: duplicate the seam vertices but weld normals by position (MeshBuilder does this
  per "part"), otherwise a shading crease appears along the seam.
- The skull and lower jaw share one smoothing part so the cheek seam disappears; the jaw is
  slightly narrower towards the front so a lip line stays visible.
- The neck must *tuck into* the skull (last tube rings shrink) or a fin of neck skin pokes
  out behind the head.
- Limbs borrow the body's texture coordinates near the top (side projection) so stripes run
  across the thigh instead of stopping at a visible seam.

## Game layer

- **Camera framing decides how big the dinosaurs feel.** The first version sized the paddock
  for eight adults and a lone baby was ~60 px on a tablet. Now `World._layout()` sizes the
  paddock from the herd and fits the camera to it. A small node script that sweeps
  fov / pitch / bounds and prints pixels-per-metre was quicker than eyeballing screenshots.
- A tray that opens *above* the bar forces the camera to zoom out (or covers the front of
  the park). Unfolding the tray inside the bar costs no screen space.
- Fire HUD buttons on `pointerdown`, not `click`: small children press, hold and smear.
  Tray items use pointer capture: release on the button = use, drag onto the canvas = place.
- A second small WebGL renderer for thumbnails is simpler than render targets (same tone
  mapping and colour space as the game, just `drawImage` its canvas). Geometries and
  materials can be shared between renderers.
- Reward scenes happen on a "stage" just outside the paddock ellipse: actors can never walk
  through it, and the others line up at the edge to watch.
- `Actor` clamps softly to the paddock (`lerp` towards the clamped point) so a baby hatched
  on the stage, or a shrinking paddock, never teleports anybody.
- On unload the game saves. Anything that replaces the save and reloads (import, reset, the
  test harness) must first set `game.persist = () => {}` or the old state wins.
- Headless software rendering runs at a few fps and game dt is clamped, so game time runs
  slow in tests. `?fast=N` steps the simulation N times per frame; `?q=1` stops the adaptive
  quality code from reacting to the slow renderer.
- Web Audio can be sanity-checked headlessly by hanging an `AnalyserNode` on the output and
  reading peak / RMS while a sound plays (no ears needed to catch silence or clipping).
- The microphone hears the game's own roars. `AudioSys.loudUntil` marks when the game is
  being loud and `Mic.update(dt, muted)` ignores input during that time.
- **iOS only counts `pointerup` / `touchend` / `click` as a user gesture**, not `pointerdown`.
  The start button therefore starts on release, and `Game.start()` keeps global listeners
  that call `audio.unlock()` and `speech.prime()` on every release (cheap, idempotent).
  `speechSynthesis` additionally wants one utterance spoken inside a gesture before timed
  ones work (`Speech.prime()` speaks an empty one). Not yet confirmed on a real iPad.
- `speechSynthesis.cancel()` directly followed by `speak()` drops the new utterance in some
  browsers: cancel only when something is speaking, and speak after a short timeout.
- **Ids are one namespace across outfits, places and decorations** (`save.unlocked` and
  `UNLOCK_ORDER` are flat lists). A decoration called `flowers` silently collided with the
  `flowers` necklace; it is `flowerbed` now. Check all three catalogues before naming.
- Anything a child can repeat for a reward will be repeated forever: feeding a dinosaur that
  is already full made stars rain. Rewards are only paid when the action met a need
  (`wasFull` in `Actor`), plus a per-kind cooldown.
- Decorations stand on fixed spots on the back rim, outside the walkable ellipse: nothing
  to aim, nothing to collide with, and the front of the park stays free for fingers.
  `Decor.spot()` derives the spot from the paddock bounds, so they slide when the herd (and
  with it the paddock) grows.
- The pointing hand (`Hud.pointAt`) replaces every text hint. A hint is shown until the
  child actually did the thing once (`save.tips`), not just once.
- **Test like the audience plays.** `tools/monkey.mjs` sends random taps, smears, long
  presses and 3–5 finger "whole hand" presses through CDP touch events, then checks for page
  errors, NaN positions, dinosaurs outside the park, needs out of range, and that the game
  gets back to normal play. Watching its log also shows traps: the album stayed open for
  dozens of random touches because only a small X closed it (now: bigger X, and a tap on the
  dimmed park around a sheet closes it).
- Playwright closes the browser when the node process gets SIGTERM (e.g. from `timeout`),
  which shows up as "Target page, context or browser has been closed" in the middle of a
  script. It looks like a page crash and is not one. Budget ~2 s per action instead.
- **A cloud agent session cannot switch GitHub Pages on**: the Pages settings API is not
  reachable from the session (403 from its proxy), and `actions/configure-pages` can only
  enable Pages with a personal token, not the workflow's own. The owner flips
  Settings → Pages → Source once; everything after that is automatic.
- "Stale-while-revalidate" made a new deploy show only on the *second* visit, which is
  confusing when somebody is following progress on the live page. Network-first with a short
  time limit keeps offline play and shows new versions at once. Tested by registering the
  worker by hand on localhost (the game itself only registers it on https), cutting the
  network in Playwright (`context.setOffline(true)`), and by changing a file on disk and
  checking that the next load has it.
- A 404 for an optional file is logged by the browser as a console error, and the smoke test
  counts console errors. Optional files (`version.json`) therefore exist in the repo with a
  placeholder instead of being "maybe there".
- **Pages deploy flakes seen on day one.** (1) `deploy-pages` failed with "No artifacts named
  github-pages were found" half a second after `upload-pages-artifact` succeeded: the
  artifact list lags behind the upload. The workflow now pauses 10 s and tries a second
  time after 45 s. (2) "Re-run failed jobs" then failed with "Multiple artifacts named
  github-pages": each attempt uploads again and the old one is still there. The artifact
  name now contains `github.run_attempt`, so re-runs work.
- Read a failed job with `gh api repos/<owner>/<repo>/actions/jobs/<job id>/logs` and grep
  for `##[error]`; job ids come from `…/actions/runs/<run id>/jobs` (re-runs:
  `…/runs/<run id>/attempts/<n>/jobs`).
- **A grid of `aspect-ratio` cards collapses in a short container.** On a phone the album's
  rows squashed into each other: an auto row may shrink to the cards' minimum height, which
  for an aspect-ratio box is ~0. Fix: `grid-auto-rows: max-content; align-content: start`
  plus `min-height: 0; flex: 1` on the scrolling grid. Always screenshot overlays at
  390×664 and 740×320 (a phone *with* browser bars), not only at full-screen sizes.
- CSS `vmin` / `100vh` describe the screen without the phone browser's bars. Size from
  `innerWidth` / `innerHeight` instead (see "Screen size" in architecture.md).
- A test that forces a state ("fill the meter now") must first look whether normal play
  already got there; after re-pacing, the smoke run had earned its first present by itself.

## Tests that only fail in CI (December 2026)

The deploy machine renders several times slower than a developer machine, and the smoke test
runs the game at eight times speed. Three failures that never showed locally:

- **Same-frame reads.** `item.consume()` sets `gone`; the item leaves `items.foods` on the
  next `Items.update`. A test that reads the list right after the click sees the old list on
  a slow machine. Filter on `!gone`, or wait for a frame.
- **Things that settle.** A sleeper is *drawn* to its bed over a moment; "state is sleep" is
  true before "is on the bed". Wait for the end state, do not sample it.
- **A scripted aim against a helper.** Setting the binoculars' yaw by hand while the glass
  still holds on to a dinosaur: the glass pulls back before the camera has turned. Give the
  script what a finger has (`lookout.idle < 0`).

When a step fails in CI only: make `check()` print what it saw (its third argument), push,
read the job log (`gh api repos/<owner>/<repo>/actions/jobs/<id>/logs`). Guessing costs a
ten-minute round trip each time.

Three more, 30 Dec 2026 (the nightly and a full run on d52a86d, and the push of 4551a86):

- **Same-frame reads, again.** connect four's breathing columns are set by the table's frame
  (`plugin.tick`); the first turn opens inside the test's own call to `start()`, so a read
  straight after `until(turn === 0)` saw no class when the runner drew no frame in between.
  Wait for one game frame (`game.time` moves) before reading anything a frame sets.
- **A tolerance the game has but the test did not.** The jigsaw's drop rule lets a dropped
  piece lie up to 12 % on the frame's edge (`onEdge`); the check asked for 0 % and failed on
  2 of 10 seeds only when the parts before had dealt other pictures (other knobs). Run a
  seed-dependent node file whole at SEEDS=10 before pushing it: a part run alone can pass.
- **A cancelled run is a red run.** The gate's node step grew from 73 s to 319 s in two days
  (more node files: the migration did its job) and the 6-minute job limit cancelled the smoke
  test after it. Nothing deployed, and the run only said "cancelled". After a push, look at
  the gate's minutes, not only its colour (notes/testing.md, "Measures": now two shares).

## The tap that closes a page lands on what is behind it

`onPress` fires on `pointerdown`. If that closes an overlay, the same touch's `pointerup` and
`click` go to whatever is underneath: on the start screen that started the game. Keep the
thing underneath deaf for ~400 ms after closing (`#start.reading` in `src/main.js`).

## The idle clock is only reset by real touches

`game.idle` (close-ups shut after 40–45 s of nothing) is reset by `pointerdown` and, since
December 2026, by `setMode`. Code or a test that opens a close-up without a touch used to
inherit a stale clock and the close-up shut at once.

## Search engines read the page after the scripts ran

`document.title = t('title')` at boot quietly replaced the descriptive `<title>` with "My
Dino" before a crawler looked. Anything a script overwrites in the `<head>` is what gets
indexed. The address of the site is needed absolute in only a handful of tags (canonical,
`og:url`, `og:image`, hreflang, JSON-LD, sitemap): keep it in one constant
(`tools/make-meta.mjs`) and generate those, or the next rename misses one.

## Pictures for sharing: pose, do not wait

A good still does not happen by itself: dinosaurs wander, graze with their heads down and the
overview camera is far away. Set positions and headings by hand (three-quarter views), give
them `lookTarget = camera.position`, zoom in (`world.zoom`), render at twice the size and
scale down. Emotes (`cheer`, `giggle`) close the eyes or open the mouth mid-frame; a calm idle
frame looked friendlier. The recipe is in architecture.md ("Being found").

## A test step that waits for the game, not for the clock (December 2026)

Two more CI-only failures had the same root: the test set something up and then looked in
the same breath, while on the slower CI machine the game had moved on. A dinosaur that had
just started a little gesture (`emote`) counts as busy, so `canPoop` said no; a dinosaur
walked in front of a nest between "this nest is free to touch" and the touch. Fixes that
held: make the stage quiet first (stop gestures, clear the hand, clear old piles), verify
with the game's own picking (`game._ray` + `items.pick` / `_pickActor`) that a touch at that
spot reaches the thing, and when a touch can still lose a race, wait for its effect and try
again a few times instead of failing on the first miss.

## A picture of a long animal: frame a part, not the whole (December 2026)

`Icons.dino` fitted the whole bounding box in a square, so a long tail decided the size: a
T. rex covered 8 % of its album card, the head was a few pixels. Now the frame is the box from
one body radius behind the hips to the snout, trimmed to at most 1.15 : 1 either way (the tail
side goes first, for a tall animal the feet): 23–37 % for every species and stage. The same
picture is the name plate and the close-up button, so those got readable too. To judge all of
them at once, draw every `icons.dino(sp, 7, stage)` into one canvas in the page and save it
(count the opaque pixels per picture: a number says more than "looks small").

## Binoculars: the tree line decides what can be seen (December 2026)

- **From a small park the trees hide almost everything behind them.** With one baby the
  camera stands at about (0, 3, 7). The tree wall then covers everything lower than 0.15–0.27
  rad (9–15°) above the horizon: the middle hills and the feet of the far mountains are only
  seen through gaps. With a big family the camera stands at (0, 6–8, 14–20) and looks over the
  trees. Something far must therefore either be in the sky, stand higher than about 0.3 rad
  seen from the small park (the nest rock is 15 m tall for that reason, the long-necks walk
  on a 14 m ridge), or choose its place by asking `World.blocked()` (the plesiosaur, the
  perches behind the fence).
- **A visibility map is quicker than screenshots.** In the page console, for a camera point
  `from`: for pitch from 0.42 down to −0.12 and yaw from −1.3 to 1.3, print `#` when
  `game.world.blocked(from, pointAt(34 m))`, `h` when blocked before 75 m, `.` otherwise.
  One glance shows the tree line and the gaps for that place and park size.
- **The overview never shows the horizon**: its top edge is the trunks of the back trees
  (z ≈ −7). Only the strip between the fence and the trees is visible there, and only at the
  back (the sides are cut off just outside the fence). That strip is where small sights go
  if they should liven up the park. The decorations use the first metre behind the fence
  (`REACH` in decor.js), so the perches stand two metres out.
- On the beach the water starts at z = −12 and the hills at about z = −22: the "sea" a
  child sees is a lagoon between the palms, 25 m away. A plesiosaur further out is never seen.
- **One mesh, two legs: shear it.** A pair of legs that swings around the hips is a shear
  matrix on one mesh (`swingLegs` in sights.js): the feet move, the hips stay. Good enough
  for anything with pillar legs seen from afar, and one draw call instead of two bones.
- A test that aims the binoculars in a loop must not reset `lookout.aim` each time: that
  restarts the recognise timer and nothing is ever found.

## What the first scheduled adversarial review taught (15 December 2026)

- **Rules that live in one place are not rules.** "Never more than two things asked at once"
  was checked only where new wishes start; piles and squabbles came from other code that
  never asked. When a note says "never", grep every place that can start the thing.
- **Count where the stars come from, per source.** Each free-play kind had its own sensible
  cool-down, but with six kinds and five dinosaurs they added up to more than the wishes.
  The pace tool showed it (an ignoring child got as many gift boxes as a keen one) and nobody
  read the table that way: compare the profiles against the design goal, not just the minutes.
- **Anything paid before a scene must be finished in the save before the scene.** The gift
  box was taken out of the save when it opened, but its contents were handed out at the end
  of the animation: a reload in between lost it. Keep the saved state until the effect has
  happened.
- **"Who gave it" must not be inferred from a field that other code also sets.** The squabble
  set `forActor` to hand the snack over, and the eat code read `forActor` as "the child gave
  this". Mark the source explicitly.

## Things a dinosaur uses (favourite things, December 2026)

- **A dinosaur cannot leave the paddock ellipse, and decorations stood outside it** (on the
  rim). Anything a dinosaur must reach has to be kept inside (`INSIDE_IDS` in decor.js).
- **One size never fits.** An adult Spinosaurus is 4.7 m long and its head is 2 m in front of
  its feet; the pond is 1.7 m. "Head over the water" was impossible, so the fish jumps to the
  mouth instead. A tall tree for the Brachiosaurus needed leaves at three heights (mouth at
  1.5 / 2.4 / 3.7 m). Measure `reach`, `mouthPos()` and `radius` of baby, kid and adult first.
- **The lying pose lays the neck out flat**: an adult raptor "hiding" in the grass had its head
  on the lawn a metre outside it. Sitting with the head tucked (`sit` + `headDown`) is compact.
- **Decorations are turned towards the middle of the park** (`Decor._turn`, up to 90° at the
  front): a log's ends are wherever `axisOf(it)` says, not along x.
- **A small animal behind a thing is invisible** from the game camera: the Parasaurolophus
  baby tooted at the far end of the log, hidden by it. Put the actor on the child's side.
- **Emotes write `hopY` after the state did** (hop, cheer, giggle): played on a rock they drop
  the dinosaur to the ground for their length.
- A reward scene's screenshots are easiest with the others parked and `world.focus()` on the
  thing; a nest or present that is due lands in the middle of the picture otherwise (give the
  save a baby so no egg is due).

## A sound you cannot hear here: give the owner a test page (December 2026)

The container has no speakers and no Mac, so "a loud pop after the voice, only in Firefox on
a Mac" (#36) cannot be reproduced here. Rather than guess at a fix, `dev/tts.html` (deployed
with the site) has one button per suspect: the game's speed and pitch, plain settings, with
and without Web Audio running, the cancel-then-speak path, the silent warm-up. The owner
clicks through it on the machine where it happens; the answer says which line to change.
Afterwards the pop could no longer be reproduced, on the page with any option nor in the game,
so the page was removed (#51, December 2026); it is in the git history if the pop comes back.

## "Small on a big screen": measure the share, then ask what binds (December 2026)

The owner saw the park as small on a 16-inch laptop. A script that draws the walking ellipse
and reports its share of the screen (and where its front and back edges land) made it a
number: 18–24 % on every screen, back edge at half height, front edge on the buttons. That
said which constraint was binding (the front) and which had slack (the top), so the fix was
the aim point, not a bigger park. First try minimised the distance to the aim point, which
moved with the aim: it "improved" the number while the camera stayed put. Optimise the
quantity you care about (distance to the park), and keep the before/after pictures side by
side.

## The far meadow: a lane through the trees, and a camera that must not breathe (#5, December 2026)

- **The tree ring hides the far hill from a small park.** The meadow dinosaurs stand on the
  long-necks' ridge; from a phone's camera a visibility map along the ridge (every 2 m, three
  heights, `World.blocked` from `camBase`) was mostly zeros, in patches that changed per
  theme. Moving the dinosaurs would not do (the ridge is the only far hill), so the world now
  keeps a narrow **lane** free of palms and conifers towards `MEADOW_AT`. To leave every other
  tree where it was, each tree is built as before (same random numbers drawn) and then its
  triangles are cut off again (`buf.pos.length = o.i0`) when it stands in the lane. Test the
  **crown**, not the trunk: a palm planted 3 m from the lane still covers it with its leaves
  (use the occluder ball's centre and radius). Looks like a natural clearing.
- **Count the ones walking out in the herd size.** The paddock (and so the camera) follows
  the herd; when the leaver left `actors` at once, the camera zoomed in during the goodbye
  and out again when the new one came. Walkers count in `_herdChanged`; the herd changes when
  one comes in and when one has finished walking out, so a swap is one small change.
- **A walk that can always finish.** Every leg of the walk through the gate jumps to its
  point after 25 s. The walkers are `frozen` (the paddock clamp, needs and taps leave them
  alone), so nothing in the park can hold them back or send them somewhere else.
- **Put the gate where every screen sees it.** At 190° (straight left) the gate was half off
  the edge of a phone; 166° (left, a little towards the back) is in the picture at 844×390,
  1180×820 and 1728×1000 – but **not on screens held upright** (the review found it at x 23 of
  390 px, and x 55 of 768 px; see the issue tracker). Earlier wording claimed every
  size. Check a new thing at the fence at 844×390, 1180×820, 1728×1000 **and 390×844, 768×1024**.
  Fixed in #55: the angle now comes from the screen's shape (115° upright, 166° wide). A table of
  the gate's screen point (and a point 4 m out) for every angle 100…166° at all five sizes chose
  the numbers in one run; screenshots only confirmed them.
- **A test that finds a meadow dinosaur** aims the glass at it (`fov` 9, `lookout.idle` low so
  the drift does not take over) and waits for `lookout.said` to have its `far:<id>`, never for
  a fixed time (they are built lazily and settle on the ridge first).

## Rain, mud and thirsty flowers (#9, #10, December 2026)

- **See-through sprites that overlap show every circle's edge.** The first rain cloud was five
  sprites of one puff picture; where they overlapped it looked like a heap of soap bubbles.
  One sprite with the whole cloud painted into one canvas (grey belly first, white tops over
  it) is smooth and one draw call.
- **Size and place sky things from the screen, not in metres.** The park camera on a phone
  held sideways is only about 2 m up, on a tablet 3 m, upright 6 m: a cloud at a fixed height
  (or a fixed share of the park's width) was above the picture on one and covered the trees
  on another. Now its middle is put a quarter from the top of the screen with the overview
  camera (`camBase`, `baseFov`), its size is a share of the visible height at that distance,
  clamped so all of it stays on screen.
- **Light colours on a light lawn disappear.** Rain drawn as thin white streaks was invisible
  on the grass; wider streaks (a tenth of the picture instead of 7%) with 90% opacity read as
  rain without adding drops. Mud the colour of wet earth vanished on the orange Triceratops
  and the red T. rex: it has to be darker than any skin (chocolate brown), a bit bigger, and on
  the **cheeks** too, because the close-up looks a dinosaur in the face and the flank patches
  hide behind a frill.
- **"Thirsty" reads from the shape, not the colour.** Tinting a material colour multiplies the
  vertex colours: the heads go darker, not duller. What says "droopy" is the head hanging down
  (1.6 rad, past horizontal), the stem leaning, and the head a quarter smaller; the colour is
  only a help. The difference shows best next to the watered state (upright, bigger, bloom).
- **A decoration with moving parts needs separate meshes, not one soup.** The flower bed was
  63 meshes before; as 7 stem meshes + 7 head meshes (one shared head material per bed, so it
  can fade) it is 14 draw calls and every head can hang on its own.
- **Anchors on the body come cheap from `surface(s, θ)`** in build.js: it gives the skin
  point, its normal, the ring size and the bone weights at any spot along the spine, so a new
  thing that sits on the skin (mud patches) is a list of `(s, θ)` pairs and needs no per-species
  tuning.
- **A pid file can name the wrong process.** `node tools/serve.mjs & echo $! > pid` recorded
  the shell's pid, the old server kept port 8132, the new one died with EADDRINUSE, and the
  tests ran against the old snapshot (`game.weather` undefined). Check what is on a port with
  `/proc/<pid>/cwd` before trusting a pid file, and look for EADDRINUSE in the server's log.
- A test that needs a dinosaur to do something by itself "when it is next at a loose end"
  (wallow in a puddle) can reset that one cool-down inside the `until` expression it polls:
  no waiting for a random turn, and the real decision code still runs.
- "…and gets up again when the close-up ends" failed once in three smoke runs: at `?fast=8`
  the watcher was released to `idle` and, before the test's next look, sat down again by
  itself (an ordinary idle sit). The check now reads the state in the same tick as
  `hud.closeTray()` (it closes the close-up synchronously). A check of "not in state X" after
  an `until` races any state the game can also pick by itself.

## Weather that fills the sky (#72–#74, December 2026)

- **"Fill the sky" is a screen thing, not a world thing.** A cloud in the 3-D world is either
  above the picture (a phone held sideways, camera 2 m up) or in front of the trees (upright, the
  trees fill the top). A band of clouds drawn in the page (a DOM element between the canvas and
  the HUD) fills the top of every screen shape and never needs placing. It costs next to
  nothing, not nothing: two composited layers of (screen + 900 px) × its height, about 15 MB of
  layer memory on a 2× tablet (the review corrected "costs nothing").
- **Rain that fills the picture falls in the camera's view**, not in a box over the park. A
  first try spawned drops at random depths along the top edge of the view: they fill the top
  and leave the bottom of the screen dry, because a drop far away hits the ground while it is
  still high in the picture; only near drops reach the bottom. Now every drop falls down a
  column that stands on a spot of the picture (chosen mostly low on the screen) and starts
  where the column leaves the top; born again on the ground *or out of the picture* (so a
  close-up refills itself). Also: depth range from the camera's distance to its subject, count
  from the screen's width, a size cap in the shader. Measure it (drops per sixth of the screen),
  a screenshot hides a dry half among the grass.
- **One path, one gradient for a row of puffs.** A radial gradient per puff (lighter middle)
  made the cloud band a string of grey balls, the same "soap bubbles" as the first rain cloud.
  All the circles of a row in one path, filled once with a vertical gradient, read as one cloud.
- **A seeded `x * 16807 % (2^31 − 1)` generator with a small seed** gives near-zero numbers for
  its first few draws: every puff came out the same size. Seed it with a big number.
- **Anything that covers the top of the screen covers the thought bubbles.** The first band
  (a fifth to a quarter of the screen) hid a Brachiosaurus' wish completely on a tablet for 21 s
  of every shower: tall dinosaurs' bubbles live up there. A wish must always be seen, so the
  band is shallower, hangs higher in a close-up, and tells the bubbles where its edge is
  (`fx.cover`). For that it slides on its own clock instead of a CSS transition: code cannot
  cheaply ask where a transition is. The review measured bubble tops against the band's bottom
  edge in pixels; the smoke test now does the same.
- **A tool you hand him must end itself.** The sponge on a clean dinosaur only left after 12 s
  without a touch, so a child who keeps touching (they do) could never stroke again, and a
  cuddle wish went by. The toothbrush already ended itself; now the sponge does too, after
  four spots.
- **A quarter of a minute of heavy drawing must not lower quality for the day.** The adaptive
  quality check is permanent; a shower's blended drops (about one extra screen of pixels) could
  tip a tablet just above 40 fps under it. The check now skips showers, and fewer drops are
  drawn on sharp screens.
- **A frame's time can be from before the last one.** `Game.frame` took `now − last` from the
  animation loop's timestamp, and `last` is also set from `performance.now()` at start-up and
  on coming back to the tab. After a long task the frame's timestamp was older: a step of about
  −2.6 s (×8 at `?fast=8`) made every eased value run away (the camera at 1e147, then NaN and
  a "computeBoundingSphere … NaN" page error) for several seconds of play. A new smoke step
  measured bubbles at that moment and saw them all on one spot. dt is now never below 0.
- **"Not counted as asked" is one line, but check where the count is used.** `Wishes.asked`
  gates new wishes *and* the garden's own start (`asked < max`); both had to go, and the smoke
  step that asserted the old rule.

## Four adversarial reviews at once, and a merge of two helpers (December 2026)

The owner asked for parallel work and regular adversarial reviews. Two helpers built #5 and
#9/#10 in worktrees while the main session built #43–#46 and #50; four fresh reviewers (one per
feature set, plus one for the menus) got the code and the notes, not our conclusions.

- **Every reviewer found real bugs the smoke test passed over.** 119/119 green on each branch,
  yet: a dinosaur sent out 0.2 s after he answered its wish, tricks at double speed (a second
  `_trickStep` call slipped in), circles of petting that spun the dinosaur, a stroke with the
  catch ball in the hand that ended the close-up, a crash when a second puddle was made, a
  dropped ball that bounced back into the park. Green tests check what we thought of; the
  reviewers try what a child does. Keep doing it after every larger feature.
- **A reviewer's "notes that are not true" list is as valuable as its bug list.** Each of the
  four found two to six statements in notes/ that the code did not back (often a claim
  tested at three screen sizes but written as "every size"). Write the condition into the note.
- **Merges of parallel branches hide meaning conflicts.** Git merged most of it cleanly; the
  real work was where two features meet: the sponge, the toothbrush, tricks and the catch ball
  must put each other away; `_trickGesture` must ignore the sponge; the park cap's walkers must
  not be picked to fetch. Read each side's new "who is busy" rules against the other's.
- **A page error in the smoke test needs its stack and the step it followed** (now recorded:
  `pageerror` keeps the first three stack lines and the last check's name). The first sign of the
  puddle crash was one unexplained "reading 'x' of null" in a 136-check run.
- **Check a moving thing after it has settled.** "Brought back to the front" was read in the
  instant of the drop, the ball still at the mouth. Wait for it to land and roll, and say in the
  failure message where everything was (state history, positions).
- **Wall-clock gesture limits fail headlessly**: Playwright mouse moves take ~250 ms each in
  software WebGL. Test gesture recognisers with synthetic paths fed straight in.
- **The merged game is busier, and the test's "nothing else happens" assumptions broke one by
  one** (a dozen runs to green). With more to do, a dinosaur grows sooner (the present waiting
  was a nest of eggs, not a gift box), a trick wish can be the one that starts the grow-up show
  (frozen, zoomed in: rightly no close-up then), a ball-wisher walks to the ball and kicks it
  before a slow flick lands (helped itself: no star), a pile lies under the ball, a dinosaur
  walks in front of the nest between "this spot is free" and the touch. Each looked like a game
  bug at first; one was (a wish the child had answered with the ball could still run out before
  the fetch paid it: a given wish no longer expires). Recipe: put in the failure message what
  ended the thing (wrap the function, keep four stack lines), then hold still exactly what the
  check is not about (`actT`, `idleFor`, an xp cap) instead of waiting longer.
- **Check the rule once, directly, and the flow end-to-end loosely.** "The one in longest
  leaves" is checked by calling `_leaver`; the album-tap swap then only checks that somebody
  else walked out, because at the moment of leaving a busy one is rightly passed over.
- **A button that pops in starts at size zero** (`.arrive`: `scale(0)` with `backwards`), so a
  touch in its first frames hits nothing. Locally the test was always late enough; on CI it
  tapped the watering can at once, twice in a row, and the merged game's deploy was blocked.
  Wait for the `arrive` animation to finish (`getAnimations()`) before touching a new button.

## Writing smoke steps: fast and deterministic (CI review, December 2026)

In 25 hours CI ran 52 times (45 pushes on one day). The smoke test grew from 68 s to 6
minutes, and the test job failed its first attempt 20 times. About one of those was a real
game bug; about 15 were the test racing the game on a slower CPU; the rest flaked on code that
had passed before. The automatic retry rescued 4 runs and doubled 16 (57 of 233 test minutes).
A real bug caught in run 41 went live in run 42 with the same code, because that run was lucky.
The root cause: game time follows the frame rate (`dt = min(0.05, frame)` × `fast`), while the
test waits in wall time, and 116 `Math.random` calls are unseeded. A software-WebGL runner at
5 fps runs the game at about 2× real time where a laptop runs 8×.

- **The tools (#60, December 2026).** Every page of the full suite opens with `&seed=1&fixed=1`
  (src/engine/testflags.js; nothing happens without the parameters):
  - `?seed=N`: `Math.random` is mulberry32 from before the first module runs (testflags.js is the
    first import of main.js; the generator is copied there, not imported, or its imports would run first).
  - `?fixed=1`: every step is exactly 1/60 s. The frame loop still runs as many of them as the frame's
    time holds (× `fast`), so the game's speed is what it was, only the step size no longer depends on
    the machine. It also gives `game.every(fn)` / `game.unwatch(fn)`: fn runs after every step.
  - `game.advanceUntil(cond, gameSeconds)` steps the game without waiting for frames (0.05 ms a step;
    a drawn frame costs ~100 ms in software WebGL), drawing now and then so that the page's own
    animations and timers go on; while a star or a present flies or a double tap waits on the wall clock, it goes
    at a frame's pace (a trip's iris too, before 30 Dec 2026: under `?fixed=1` it is on the game's clock now). The suite's `until` is `gameWait` (tools/smoke-lib.mjs): the
    condition is checked after **every step** (a short phase cannot slip between two polls), and a
    timeout of `ms` is `ms / 1000 × fast` game seconds, then the rest of `ms` as a plain poll (a sound,
    a page load). A condition that reads the page (`document.`, `classList`, a style, a rectangle …) is
    polled as before, while the game plays at its frame pace: page animations run on the wall clock, and
    stepping meanwhile raced the coach tens of game seconds ahead during a 1.4 s pop-in. `advance(page, sec)` lets the game go on for `sec` game seconds.
  - `?calm=1` or `?calm=weather,games,…` (weather, ouch, piles, wishes, favourites, games): nothing of
    that kind starts by itself. The suite uses `calm=weather,games` instead of the old init-script
    patches; a step switches one on with `game.calm.weather = false` (wishes and games: the game's own
    `wishes.off` / `together.off`).
  - Sections: `section(name, fn)` in smoke.mjs. A failure (a timeout, an exception) is one FAIL line and
    ends that section; the next one runs. Seconds per section are printed at the end, and the story
    prints laps. `node tools/smoke.mjs tug toys2` runs only those sections (`story` is one section:
    its steps play one park in order, and it cannot be cut without fixture saves for its middle).
- **Writing a step with them.** Wait for what the step checks with `until(cond, ms)`: it costs
  nothing when the condition comes quickly, so give generous timeouts. A sampler that must see a short
  phase is `window.__x = game.every(() => …)` and `game.unwatch(window.__x)`, never `setInterval`
  (advanceUntil can run 256 steps between two of its calls). A wait that only lets the game go on is
  `await advance(page, sec)`. A `waitForTimeout` is for the wall clock only (a page animation, a
  tap rhythm the game times with `performance.now()`) and says so in a comment. A navigation the page
  starts by itself (a hash change, another copy saving) is waited for with `page.waitForEvent('load')`:
  `gameWait` answers at once from the old page, where `waitForFunction` used to ride the reload out.
- What runs on the wall clock in the game: the star's and the present's flights (hud.js; since #78 only
  their pictures), a double tap's wait (`_visitDue`), the whistle's and the windows' tap windows, held
  presses. They are not deterministic between runs, so advanceUntil goes at a frame's pace through the
  flights and the double tap: a timers step (#80) saw a 4-second timer fire in the middle of a trip that
  stepping at full speed had stretched. The iris of a trip (`travelling` until it ends) and the grown-ups'
  pages' minute untouched run on the game's clock under `?fixed=1` since 30 Dec 2026 (#184 step 5: `hud.iris`,
  `hud._now`): a step that holds a grown-ups' page open while it waits on the wall clock pins it
  (`game.hud.sheetAt = Infinity`), as smoke.mjs does for the QR code and the version.
- **A CSS animation or transition moves only when the page draws a frame** (30 Dec 2026). CI's Chrome draws the
  park in software WebGL about once a second, so a 0.15 s fade read 0 after waiting a full second, and a 0.45 s
  wiggle that ends on its `animationend` was still on after the dinosaur's whole turn: the gear's ring and connect
  four's breathing column failed every full CI run of that day, also alone, and passed on every laptop. Waiting
  longer is not the cure (the first fix waited 800 ms more and still read 0). A step that checks what a CSS
  animation leads to finishes it by hand first (`el.getAnimations().forEach((a) => a.finish())`, only the one it
  means: `a.animationName === 'c4nope'`) and checks the style that follows; a step that checks the animation's own
  timing does not belong in the browser suite. The game itself never waits for one to decide anything a child sees
  (the hold's fill is its own `performance.now()` timer; a wiggle's end only takes a class off).
- Budgets: a step ≤ 5 s, a section ≤ 30 s, the CI smoke ≤ 90 s. Wait timeouts are 3–5 times
  the normal time, never a flat minute.
- Read the effect, not the same frame. Wait for a popping-in button's animation. Check that a
  touch reaches the thing (`game._ray`). Feed gestures as synthetic paths. No `waitForTimeout`
  without a comment.
- A short phase is recorded, not sampled. A 50 ms poll missed the ball's `juggled` (under a second
  of game time) and the fetch run near the back fence (the ball lands a metre away). Keep a
  reference to the game's own log (`a.bp.log`) or wrap `setState` and read the list afterwards.
  And a close-up nobody really touches closes by itself after 45 s (`game.idle`): a long stretch
  of API-driven steps in one close-up resets `game.idle`, as a child's touch would (December 2026).
- **What moved is recorded, not compared at two moments (#163).** "The park kept living" compared where the two
  dinosaurs stood before and after four minutes: they wander a park of a few metres, and now and then both ended up
  within 0.5 m of their start after walking 4 m away (a harness of 30 runs saw 0.83 m and 0.3 m). The step now records
  the farthest each one got during the four minutes and wants every one of them over 1.5 m (they reach 3–5 m).
- **A wall-clock wait at `fast=8` runs the game's own clocks (#121).** The whistle's row of faces folds after 12 game
  seconds without a touch; the step's waits for the faces to pop in and stand still (added for the first cause: a tap
  measured mid pop-in landed beside the face) are wall-clock polls of about 1.3 s. Here the clock stood at 3–4.4 game
  seconds at the tap, loaded or not; only a runner that draws 20 frames a second or more (`fast=8` at 8× the wall
  clock) would come near 12. Not seen failing that way: cheap insurance. A child looking at the row is a fresh start:
  the step sets `game.idle = 0` when it measures the face, and its trace prints how long the clock had run
  (`idle:<before>/<at the tap>`).
- A wait that can run out says why (#121, December 2026). The dump after a timeout shows what
  blocks a trip, a show or a touch (area, travelling, gift box, grow show, flying present, open
  row or pocket, `game.idle`, the age of every finger on the park). A tap that may go nowhere wraps
  the game's own handlers and records the path (which element got the pointer-down, which handler
  ran, what it answered), so a CI-only failure can be read from one log and need not be guessed at.
- A new feature gets node checks (they run in the CI gate) and, for what only a page shows, a full-suite
  section, not a quick-smoke step (owner, 30 Dec 2026). CI's short smoke only grows by "a new screen opens
  and closes".
- No retries. A flake is filed as a `bug` and fixed in the test (or the game).
- Billing fact: standard GitHub-hosted runners are free for public repositories (0 billable
  ms over all 52 runs, per `…/actions/runs/<id>/timing`). The reasons to stay lean are latency,
  false alarms and session time, not the bill.

- **A wait that runs out is never silent** (#184, 29 Dec 2026). A step may let a wait run out on purpose and then check
  what it found, but it must say so: wrap a step's `wait` in `soft(…)` (resolves true/false) or end an optional
  `until(…)` with `.catch(timedOut())`, both from `tools/smoke-lib.mjs`. Each prints `WAIT-TIMEOUT file:line` and is
  counted in the run's summary. A bare `.catch(() => {})` let "a reload in the middle of a tug" pass every night on CI
  with no tug to reload. Every check line ends with its seconds, and each run writes `test-results/<label>-<time>.json`
  (the measure for `notes/testing.md`).

## The menu redesign's review (#52, December 2026)

- **A button that shows a face must open that face.** The door drew whoever stood nearest
  when an event last fired, but opened whoever stood nearest at the tap: they walk, so it went
  to somebody else. A picture on a button is a promise; keep the thing it shows (`doorActor`).
- **Old fixes outlive their reason.** `hint` folded open trays "because a tray hides the other
  buttons". With pockets nothing is hidden any more, and the fold only snatched a pocket away
  while he was choosing. When a layout changes, re-read every workaround that names it.
- **Hidden layout reads as zero.** At night the ledge is `display:none`, so the bottom inset
  measured 24 px and a rotation then parked the camera behind the ledge for the morning. Keep
  the last real measurement for anything sized from an element that can disappear.
- **Floating buttons need a no-fly zone.** The watering can, placed beside the flowers, landed
  on an open pocket's pictures; it now hides while a pocket is open.

## He chooses who stays (#59, December 2026)

- **Stage a moment in the real game before building it.** The design sketches for the
  choosing were real frames: a save with the right family, the dinosaurs posed by hand, and the
  game's own `fx.bubble`, `fx.badge`, `hud.pointAt` and `_goOut` called from the page. An hour,
  no new code, and the owner saw what it would look like (and one gap showed at once: the
  `meadow` symbol existed only as SVG for the album; `Icons.symbol('meadow')` drew an empty
  canvas inside the bubble).
- **A test that taps twice can be overtaken by the rule it is not about.** The second tap
  looked for a free spot (another dinosaur stood in front) while the 20 s "he did not choose"
  clock ran at eight times speed: the rule sent the wrong one out and the check failed. Hold
  the clock that the check is not about (`keep.t = 0` while looking), and record what the tap
  did (wrap `keep.keep`) instead of reading state that the next frame may have cleared
  (`keep.end()` empties `kept` the moment the last one is decided).
- **A tap that finishes the choosing ends it in the same frame.** Code that reads "is it
  kept?" after a tap must also accept "the choosing is over"; the smoke test now logs keeps.
- **The review of #59 found the choosing broke at its edges, not in its middle.** The happy
  path (one hatch, he taps) was right; what was wrong: a second hatch while choosing made the
  "decided" branch send dinosaurs out at once, skipping the reward hold the old rule keeps; the
  deciding tap was cut off by the goodbye in the same frame; the close-up "kept" whichever
  dinosaur the door had picked (after the menu redesign that is not his choice); the album
  open over the park did not pause it; a call-in got no moment for "Rex is home!". Rule: a
  new path that sends dinosaurs out must pass every gate the old path has (hold, comers,
  walkers in), and an answer to a tap needs a beat before the next event.

## Looking and calling home in the album (#76, December 2026)

- **A tap that looks must never also act.** The album's out cards did both in one tap, so a child
  who browsed the pictures caused goodbyes. Split the two: the tap on a card only looks, and the
  act gets its own big target in a fixed place, showing the face of exactly the one it acts on.
- **Stage the drop target before choosing "drag it out".** On a phone held sideways the album
  covers all but a 40 px strip of the park, and its card grid scrolls: a drag would be a scroll,
  a smear would be a drag, and a drag that ends on the sheet would be a silent fail. One staged
  frame showed it.
- **The pointing hand swallowed the tap it asked for.** Moved into the album's overlay (where
  `pointer-events` is on), the hand sat on the button and took the click. `.hand` now never takes
  a touch; any hint drawn over a button needs `pointer-events: none`.

## A negative frame time (December 2026)

- **A frame's time stamp can be older than the clock read just before it.** `frame(now)` took
  `now - last` with `last = performance.now()` from the constructor (and from coming back to
  the tab); headless, and on a slow first frame, the requestAnimationFrame stamp was seconds
  older, so the step was *negative* (only the upper end was clamped). With `?fast=8` the
  park started at game time −9 s with every dinosaur thousands of metres away in state
  `called`; it pulled itself back within two seconds, so nothing failed until a test took a
  photo in those seconds and got a black picture. Clamp both ends of any time step.

## A photo of the game (#19, December 2026)

- **Read the WebGL canvas in the same breath as drawing it.** The renderer has no
  `preserveDrawingBuffer`, so `drawImage(renderer.domElement)` is only valid straight after a
  `render()` in the same task. The camera renders once more itself and copies at once (and hides
  the thought bubbles for that one render: they are pinned to the screen's corner, not part of
  the moment).
- **A black photo was not the camera's fault.** It came from the first seconds of a visit, when a
  negative frame time had thrown everybody far away (see "A negative frame time"). When a picture
  is wrong, print where the camera and the subject are before blaming the capture.
- **Size what you keep.** A 512 px JPEG at 0.8 is 20–50 KB as a data URL; one per dinosaur keeps
  the whole album under half a megabyte. A QR code holds about 3 KB, so photos cannot travel in
  the link: they go in the save file, and the grown-ups' panel says so.
- **Padding in % is a share of the parent's width**, not of the element: the print's white border
  was huge on a wide phone. Size borders from the element's own width variable.

## The album and camera review (#76, #19, December 2026)

- **A new slot in localStorage shares the quota with the save** (and with every other page on
  the same origin, here jordismit.com). Photos of a few dozen KB each could have filled it until
  the save failed to write: lost progress. Rule: the save always wins. A photo only goes in
  while a probe write shows room for the save to grow (twice its size), and a save that fails
  makes photos go, oldest first, and tries again. Prove it by filling the storage to the brim in
  the test (chunks of shrinking size until nothing fits), not by reasoning.
- **A hint must ask whether it can be seen.** `pointAt` drew every hint above the open album,
  where it tapped on whatever card lay over its spot. Now it returns false behind a sheet, and a
  hint that is counted in `tips` counts only when it showed. Count what the child saw, not what
  the code asked for.
- **A CSS class that starts an animation must be taken off again.** `arrive` stayed on the
  come-home button for ever, so its `:not(.arrive)` wiggle never ran. Take it off on
  `animationend`, and hang follow-ups (the hand) on that event: headless frames are slow, a
  fixed 0.9 s (or 2 s) timer found the button still at scale 0 (width 0) and silently skipped.
- **Match on everything that identifies a thing.** Dinosaur ids start at 1 again in a new game,
  so an id + species check could show another park's photo; the seed makes it this dinosaur.
- **A smoke test that asserts on sizes needs margins it controls**: the storage-full step grew
  the save by more than the one photo freed, so the save rightly did not fit. Grow it by less
  than what you free.
- **Game-time waits in smoke steps are short in wall time.** With `?fast=8`, "idle for 4 s" is
  half a second; under load (other agents on the machine) a dinosaur walked in front of the nest
  before the touch landed. And a wall-time rule (one photo per 1.6 s) was tested with a second
  tap after a wait and a check: under load that took longer than 1.6 s. Set the clock the rule
  reads (`game.photoAt`) right before the step instead of hoping it is fast.
- **A step can block its own next step.** The decoration test drags a nest to the middle, then
  looks for another nest to drag, but excluded the one in the middle; when the other two stood
  right behind it (a touch goes to the nearest), no nest could ever be touched. Print *why* a
  search found nothing (what the game picks at that spot) before adding waits.
- **Clear what the game may choose by itself before a step that wants one outcome.** The
  close-up button goes to whoever has a wish, an ouch or a squabble first; with the baby wishing,
  the close-up was the baby's and "the other one sits and watches" could never come true. End
  wishes, ouches and squabbles in the step, and log who the game chose when a wait runs out.
## Night, nobody there, and change-overs (#62, #64, #75; December 2026)

- **A reward that arrives on the wall clock escapes every game-state check made before it.**
  The sleepy star was paid inside `setNight(true)`; the star's flight is a CSS animation, and
  0.85 s later its callback ran `_checkMeter` in the dark (a gift box, or a nest when the baby
  had just grown). Guarding the moment of payment is not enough: the *receiver* of a delayed
  callback (`_checkMeter`, the present's landing) must check again whether now is a good time.
- **A rule like "nothing happens at night" needs a list of everything that can happen, and
  each needs its own answer.** Paying later (the sleepy star), waiting (meter, nest, growing
  up: they are states, so the morning's `_checkMeter` finds them), not landing (a present in
  flight stays in `save.pending`), and sleeping along (a present already standing: z z z, as
  the album cards at night). Write the answers down (game-loop.md, "Night and nobody there").
  **"Sleeping along" was the wrong answer for a present** (#128): to a three-year-old a box
  that stands there and does not open is a broken box, whatever the z z z says. A thing that
  is visible must work; if it cannot work now, it is not visible (the present goes out of
  sight at night and lands again in the morning, as a box in another area waits in the save).
  And `presentFlying` only covers the gift's flight out of the meter: a nest, a big present
  and a box landing again from the save drop in from the sky without it, so a guard on
  `presentFlying` does not mean "no box is arriving".
- **"Stop the clocks" is one flag read by many, not one clock.** `Game.still` (a minute
  without a touch) is read by each clock that makes progress, and walking, napping and the
  camera never look at it. Measure the threshold in game time, not wall time: the pace tool
  plays 30 minutes in two, and an idle test machine must behave like an idle tablet. That
  means every test harness that pokes the game from the console is "nobody touching": the
  smoke tests run with `still=0` and the pace tool's children call `game.touched()` whenever
  they act (it prints how many seconds time stood still: 0 for all three children).
- **A test can step the game itself.** `for (…) game.step(0.05)` inside one `page.evaluate`
  plays four game minutes in about two seconds, the same on every machine, and nothing can
  happen between the setup and the look. Used for "untouched for four minutes" and for the
  change-over walks; much faster and steadier than polling at `fast=8`.
- **Hold the clock the check is not about, from inside the game.** To tap a dinosaur while it
  waves goodbye (1.5 s of game time, a fifth of a second at test speed), the test wraps
  `_goOut` so the leaver's `legT` starts at −∞: it waves until tapped. `delete game._goOut`
  puts the real method back (it lives on the prototype).
- **A session-start change-over is the same code as the morning one, started by a clock
  that begins nearly run out** (`newSession()`: `changeT = changeEvery − 5`). No second code path, and the
  clock's guards (calm park, no choosing) apply to it too. Test flags `still=0&change=0` keep
  the older smoke sections deterministic; a section that loads a family bigger than the park
  would otherwise see dinosaurs walk 5 s after every reload.
- **Running old code more often multiplies its rare bugs** (review). The morning change-over
  had always let a dinosaur that had just come home be the next to leave (comers share one
  `since`; when the longest-in was busy, the tie-break chose the newest). Once a day nobody
  saw it; at every page load it was a parade. When a change makes a path run 10× as often,
  re-read that path's edge cases, and give a non-morning change-over a smaller size (one).
- **"Nobody touching" must mean no finger at all**, not "no new finger". Only `pointerdown`
  counted, so a minute of stroking made time stand still under his hand. Count a pressed
  `pointermove` too. And a payment for something he did must not depend on the flag: half a
  payment (the wish counted, no star) is worse than either.
- **Order is a state question, not a timer question.** "Grow up, then the nest" held at test
  speed and broke at real speed, because it was two timers racing (`after(3.5)` vs the wake
  and `_grow`'s retries). The fix is a guard on the state (`_checkMeter` waits while anybody
  is `growing`), and the smoke step records the order (wrap `_grow`/`_landPresent` and push
  to a list) instead of checking only the end state.
- **The first frame's dt can be negative**: the rAF timestamp may be older than the
  `performance.now()` taken in the constructor; clamp at 0.

## Phones, the camera's way back, bubbles and presents (#65, #66, #67, #70, December 2026)

- **"Too big on a phone" was a framing rule, not a model size.** The paddock grows with the herd in
  metres, the camera fits the paddock: so a park of three (a phone's park) was a small field seen from
  close, and on a short screen the fixed head room and the buttons took the rest. Measuring the
  biggest dinosaur's share of the picture (height of the band between the buttons and the top,
  length of the width) on five screens made it a number: 36 % / 44 % on phones, 23 % / 27 % on a
  tablet. The fix is a limit in the camera's own `fits()` test, not a new size table: the camera
  steps back until the limit holds and the park takes the lawn that frees up.
- **When a new constraint decides the distance, the old tie-breaker no longer breaks ties.** The
  aim-point search picked "the nearest camera"; once the dinosaurs' size fixed the distance, every
  aim was equally near and the first one won, which left empty lawn in front. A second criterion
  (the park lowest on the screen) only for near-equal candidates fixed it.
- **A steeper look is the cheap way to more field on a short screen**: the ground's depth projects
  with sin(pitch), a standing dinosaur with cos(pitch). 0.62 rad on a phone, 0.32 on a tablet. Much
  steeper (1.0+) shows backs instead of faces: tried and dropped (screenshots in the #70 report).
- **Measure with your own camera.** `_layout()` used to move the real camera to test distances and
  set its fov, which jumped the binoculars' narrow lens back to wide on a resize. A scratch camera
  (`world._cam`) costs nothing.
- **A flag that means something else is not a mode.** The bubble's "pin it in a corner" rule keyed
  on `actor.frozen`, which also means growing up, the gate and the meadow, and the corner looked
  like a bubble left behind. Place screen things in screen space (project the head, clamp the size
  in pixels, put the sprite back at the head's depth): it follows any camera, and there is no
  special case left.
- **A resize can come without an event, and an element can be hidden when you measure it.** iOS
  reports a rotation late, the ledge is `display: none` at night and comes back with another height.
  A cheap watch (every 0.3 s: is the view what the park was laid out for?) beats adding one more
  event listener, and a hidden probe as wide as the tile unit (`.uprobe`) gives a height to work
  from when the ledge is not drawn.
- **One rule for the camera's way back.** Four owners (close-up, growing up, reward, binoculars) set
  and cleared the camera; each way back was right on its own, and the gaps were between them (a
  close-up ending on an old zoom, a growing-up show that ended in another mode). `_cameraOwner()`
  undoes any close-up nobody owns, and every end resets the zoom.
- **Logic on a DOM animation's callback must re-check the world.** The present's landing ran when
  the CSS flight ended, 1.7 s of wall time after the meter, whatever the child did meanwhile: it
  landed in front of a close-up's camera. `_presentArrived` asks "are we in the park?" and
  otherwise leaves it in the save, where `_checkMeter` picks it up on the way back.
- **Full screen and orientation lock are a gift, not a rule.** Only Chrome on Android grants both
  (from a tap); an iPhone grants neither. Build the upright layout first, then ask for sideways
  where it is free: nothing may depend on the lock having worked.
- **A new gate breaks old smoke steps that rode past it.** With "no close-up while a present waits"
  (#66), four full-suite steps that opened a close-up failed only when the play before them had
  happened to earn a present (timing: green in one run, red in the next). Putting a present aside
  in a test must put aside its place in the save too (`game.save.pending`), or `_checkMeter` lands
  it a second time as soon as the park is back, and that one stands in front of the next step's
  target. The suite keeps it in `window.__gift` and gives it back where the presents are tested.
- **Measure the HUD you frame for, after it is drawn.** The close-up was framed before the faces
  row along the top existed, so on a phone held sideways a T. rex's face sat behind it. Framing
  again right after the HUD is filled, against its real rectangle, and only correcting when the
  face is covered, fixed the phone without touching the tablet's look.

## The ball's sizes (#63, December 2026)

- **A size that is fitted per scene is a size change the player sees.** The ball was 0.36 m on
  the ground, `head × 0.42` (down to 0.13 m) in a mouth, and a third of the head (shrunk further
  near the camera) in the close-up. Each choice looked right in its own screenshot; the owner,
  watching one ball go from a kick to a mouth, saw it jump. One constant (`BALL_R`) and the scene
  adapts instead: the camera steps back for catch, a small head noses the ball instead of
  carrying it.
- **In the close-up perspective does the work a size cheat did.** A 0.44 m ball in front of a
  baby's 2.5 m close-up is 30 % of the screen; moving the hand further along the way to the
  snout and widening the shot for catch keeps it at about a fifth, without touching its size.
- **Swiftshader runs game time slower than wall time** (`dt` is capped at 0.05 s and frames are
  slow), so a screenshot "1 s after the toss" catches the ball much earlier in its flight. Wait
  for a game state (`ball.phase === 'hand'`), not for milliseconds, before a screenshot.

## The trampoline as an obstacle (#69, December 2026)

- **A push alone is not an obstacle.** Walking straight at the trampoline and being pushed out
  by `(overlap) × dt × 6` each frame settles at an overlap of about speed / 6: a running dinosaur
  sank half a metre in (measured: 0.49 m of a 0.85 m mat). Steer round it first (aim past its
  edge), and push firmly as the last word, *after* the fence clamp, or the fence squeezes the
  walker back in.
- **Check the way round fits.** In a one-baby park (about 2.3 × 1.5 m) a 1.7 m trampoline can
  close the whole depth; aiming past an edge outside the fence left a dinosaur pressing against
  the rim until its walk timed out. When neither side has room for its body, it hops across.
- **"It is mine" must say how.** `actor.toy` is not always cleared (a tap or a test's `stop()`
  leaves it), so "toy === the trampoline" let a walker treat it as its own and press into it.
  Exemptions check the state as well (`_myTurn`).

## A speak trick and a picture that waits (#71, #77, December 2026)

- **A sound effect drawn at the camera is a wall.** The first speak waves flew along the head's
  direction, which in a close-up points at the camera: three arcs grew until they filled the
  screen. Project the direction off the camera axis before using it on screen (`Fx.calls`).
- **A queued action races the frame that frees it.** "Remembered and done right after" runs one
  frame after the bite is swallowed; a test that checks the moment the food is gone sees
  nothing yet. Wait for the queue to be empty (`!visit.later`), not for the busy thing to end.

## Ball play (#68, December 2026)

- **Lining up a dinosaur behind a ball is most of the work.** "Walk to the spot behind the
  ball, face the way it should go" failed in every way in a small park: the spot was past the
  fence (it pressed against it for ever), it walked round the ball and back (target, then turn,
  then target again), the turn put the ball behind it and the kick went off its tail, and the
  first kick direction pointed at the edge. What holds: with the nose at the ball only turn;
  give up on a spot it is not getting closer to (0.8 s); check the ball is at the nose before
  the kick; choose directions with room to roll (`room()`), rather on than back.
- **"Near" for a dinosaur is the snout, not the body.** A kid triceratops' reach is over a
  metre; "body within reach + 0.35" let it kick a ball half a metre past its nose. The friend's
  passes and the kick checks measure from `mouthPos`.
- **Another dinosaur's script can end yours.** A friend coming to greet ends with
  `other.setState('idle')` on whoever it meets, unless that one is `busy`; a new long state has
  to be in `busy`, or it is cut off by the first passer-by (seen in the first run).
- **Give the test a handle on chance.** `game.ballChoice` fixes bring / play / friend and the
  moves, so a smoke step tests each path in one go instead of hoping the dice fall right.


## The ball branch's adversarial review (#63, #68, #69, #71, December 2026)

- **Where a gesture starts decides what it is.** "A swipe in the close-up throws the ball" also
  caught the child stroking the head next to a caught ball, and a small stroke threw it and
  ended the visit. What holds: only a swipe that starts on the ball throws, a touch on the
  dinosaur is always a stroke (it wins where they overlap), the hand is held beside the dinosaur
  and not over it (`_overActor` casts a few rays round the ball), and a throw needs a real
  swipe (0.15 of the shorter side, or a fast one). The dinosaur looks at the ball, so its head
  follows the ball: checking the side again as strictly as it was chosen made the ball hop from
  side to side, and a finger aimed at it landed where it had been. Choose generously, move only
  when it is well over the dinosaur, and then further out on the same side.
- **A picture dragged a little is a tap.** The drag ghost starts after 28 px, so "dropped on the
  park throws" also threw on a wobble over the tray. Drop only counts past a real distance, and
  never for a dinosaur that could not catch it (sore, eating, medicine, ball in the air).
- **Every "push the target out of X" needs a clamp after it.** `goTo` pushed targets off the
  trampoline but not back into the park, so a carry walked into the fence for 16 s, the ball
  stayed "thrown" and was fetched again, for ever. `_reachable()` does both, and every target in
  ball play goes through it. A timeout is not a fix either: a carry that stops getting closer
  (1.2 s) now drops the ball where it is and is thanked as if it reached home.
- **"Ends when X" must be checked for every X.** Ball play ended on its own close-up but kept
  playing through another dinosaur's: `lost()` checks the game mode, not the actor.
- **A big dinosaur's trick needs the camera.** The speak call tipped a grown-up T. rex's head
  out of the close-up and the arcs ended up in a corner. Ease the camera back while the trick runs,
  tilt big heads less, and draw the arcs only when the mouth is on screen. Screen shake for a
  sound is too much.
- **A remembered action belongs to someone.** The queued picture (#77) remembered only what to
  do, so after a switch it fired on the next dinosaur. Keep the actor with it and forget it when
  that dinosaur leaves.

## The phones and camera review, second round (#65–#70, December 2026)

- **A limit on the biggest needs a floor for the smallest.** "The longest dinosaur takes at most 30 %
  of the width" was measured on a herd of grown-ups. Upright (390 px wide) with a Brachiosaurus in the
  park it sent the camera 45 m back and left the baby 10 × 18 px: touchable thanks to the 22 px hit
  ball, but no longer a dinosaur a child can see. Any "step back until X fits" rule needs the
  opposite rule as a stop (`minPx`), and a measurement over mixed herds, not one typical herd.
- **A tweak tuned for one shape leaks into the others.** The steeper phone pitch was for a short,
  wide screen; upright it only pushed the camera back, and for a lone baby it turned the view into a
  look from above. Scale such tweaks by what they are for (here `t` and the herd's height).
- **A closed door needs an answer for everything behind it.** "No close-up while a present waits"
  left a sore dinosaur crying on every tap for a remedy that only the close-up has. When a gate
  closes, list what lives behind it (asks, wishes, hints) and make each one wait or point at what
  opens the gate.
- **A full-screen request uses up the tap.** `requestFullscreen()` consumes the user activation;
  start the sound and the voice first, then ask for full screen.
- **A placement rule that may find no place needs a fallback in the input rule too.** The ball in
  the close-up's hand looks for a spot beside the dinosaur; in a tight close-up of a wide baby
  (an ankylosaurus at 2.5 m) every spot was "over" it (hit spheres are inflated by 0.12 m), so the
  ball sat on the body and the "body wins" rule turned every swipe from it into a stroke. Now a
  touch on the ball's own drawn disc is the ball (it is drawn in front); the body wins only around it.

## The empty bowl goes (#81, December 2026)

- **If the grown-up who knows the game cannot read a picture, the child cannot either.** The
  empty bowl's three "empty" lines read as steam (hot soup), and nothing in any pocket looked like
  a bowl. A wish whose picture is not the thing to give is a riddle, not a wish. Every wish shows
  what it wants; knowledge is learned from the pictures, never tested.
- **Removing a save field: stop writing it, keep reading old ones harmlessly.** `save.know` and the
  link field `k` are simply ignored now; `tools/save-compat.mjs` opens an old save and an old
  transfer link that still carry them.

## Phones sideways only (#84, December 2026)

- **A rule written against a message is not a rule against a picture.** "Never a turn-your-phone
  screen" was about text he cannot read and a game that looks broken. A wordless picture that shows
  the movement (a phone turning, a dinosaur lying on its side that stands up when it is sideways),
  with the game safe and still behind it, keeps both reasons and drops a whole layout to maintain.
- **Test a phone with a phone.** `isPhone()` needs a coarse pointer and a small *screen*; the
  suite's page is a desktop page at a phone's size and never counts. The #84 step opens its own
  context (`isMobile`, `hasTouch`, `screen`) for it.
- **A hold that ends in a browser permission must act on the release.** Full screen needs a user
  activation, and on touch only the pointerup gives one; a timer that fires while the finger is
  still down does not count. And on a busy page a 1.3 s timer can fire late, so a release just
  after it was ignored: let the time held (measured on release) decide, the timer only colours
  the ring. `requestFullscreen()` also applies asynchronously (~0.9 s headless): wait for it in a
  test, do not read it right after.
- **A button that does nothing at times feels broken; hide it.** The album at night first stayed
  with sleeping cards that only yawned (#54); the owner asked to simply switch it off at night.
  Hidden with the rest of the bar (only the sun left) is clearer than a dead button and removes a
  whole branch of call-in rules.

## Tricks that read from across the room (#83, December 2026)

- **Judge a pose through the camera that shows it.** Side views in the lab made a lifted front foot
  look big; the close-up sees the dinosaur nearly from the front with its head turned to the child,
  and there a foot lifted *forward* ends behind the frill, in front of the chest or inside the belly.
  What shows is what leaves the silhouette: *up and out sideways*. Shoot the real close-up
  (`game.openVisit`, then `visit.trick`, screenshot at the peak) before choosing; the lab is for
  quick variants (`&paw={…}` JSON overrides).
- **Rotation order decides the sign of "out".** Bones are `YXZ`: the z swing is applied in the rest
  frame, where a limb hangs down, so `+z` swings it towards `+x` (the left) whatever the x swing does
  afterwards. The first attempt swung the paw *inwards* across the chest; a two-line numeric check
  (foot world x with and without `out`) found it faster than pictures.
- **Two tricks must differ in silhouette, not only in detail.** A begging sit (front feet up) looked
  like a paw; a short-legged dinosaur standing up for its paw looked like its sit. So: sit = rump on
  the ground with the front feet planted (or tiny arms tucked); paw = one limb clearly up; and where
  the body cannot do that (T. rex arms, Ankylosaurus legs) another trick with an opposite silhouette
  (bow: tail up, head down; roll: belly up).
- **A bigger pose needs the camera to know.** The close-up framed the standing height; a sitting
  Ankylosaurus is twice as tall and its head left a phone held sideways. The pose's height is
  estimated when the model is built (`tall`), the camera steps back for it, and frames again at the
  peak, when the real head position is known.
- **Keep everyday channels apart from show channels.** `sit` is used by watchers, sulks and the tummy
  rub; making it bigger would have changed the whole park. The trick got its own channel (`sitUp`).
- **Never let a pipe decide a push.** `npm run test:quick | tail -3 && git commit … && git push`
  pushed a red quick smoke: the pipe's status is `tail`'s. Use `set -o pipefail`, or write the
  log to a file and check it (`! grep -q FAIL`), before a commit and push are chained on.
- **A step that reads a value after a wait reads what the game did in the wait.** The binoculars
  slide step read the yaw 150 ms after the finger stopped; at 8× speed that is 1.2 s in which the
  glass steadies on what is near the middle (by design) and can pull the view back. Sample the
  furthest it went during the gesture instead.

## Flaky steps were the game interrupting itself (#85, #86, December 2026)

- **A friend's hello stopped a dinosaur on its way somewhere.** `_goMeet` stopped the other one
  unless it was `busy`, and `busy` does not cover walking or chasing the ball he threw
  (`fetchball`). Now and then the fetcher was stopped for a dance and the ball just lay there;
  a walk with a `then` lost it. A repeat script found it in 1 of 25 fetches (two seconds into
  the chase: `idle/dance`, the ball within reach). Now a hello stops only one that is standing or
  sitting about; otherwise the friend just peeks. Rule: **something that stops another
  dinosaur must check what that one is doing, not only whether it is "busy"**.
- **Repeat the one step in a loop before guessing.** Neither flake showed in the full suite on
  demand; a small script that runs just that step 25–40 times in a fresh page (save seeded with
  `addInitScript`, so the page's own save on leaving cannot overwrite it) found one in minutes and
  logged the state changes that explained it.
- The trampoline walk step also starts a leg again when something else takes the dinosaur over
  (a walk is given up after 14 s and its `then` dropped, by design): it tests that nobody walks
  *through* the trampoline, not that a walk is never interrupted.
## Small findings of the phones/camera review (#82, December 2026)

- **"Wait until X is over" cannot wait for something the child may never do.** Growing up waited
  while a present *flew*, not while one *stood*: right, because he may leave a box unopened for ever.
  The fix is to make room (the box hops out of the show's strip, `_presentAside`), not to wait.
  The same holds for any hint tied to it: the "tap me" hand pointed at the box during the show,
  where a tap does nothing, and was projected with the close-up camera, so it hung over grass.
- **Mirroring a texture mirrors everything on it.** `tex.repeat.x = -1` turned the bubble's tail
  round and the picture inside too (a fish swimming backwards). Draw the asymmetric part again
  (one canvas, `needsUpdate`) instead of flipping the whole image.
- **Every rule for one kind of overlay needs a look at its siblings.** Bubbles had "no room above:
  slide beside the head"; badges, placed by the same loop, only clamped down onto the head. When a
  placement rule is added, check every other thing placed the same way. (Testing it: `Keep` hides the
  kept ones' hearts in a close-up by clearing every `heart` badge of a kept one, a test's own
  included; the smoke step uses the squabble's `cloud`. And check "not on the head" against two
  points, the head bone and the point just above it: the head moves with every pose, and with one
  point the unfixed code passed whenever the head happened to be low.)
- **An aim kept across a resize is an aim from somewhere else.** The binoculars' yaw / pitch / fov
  are relative to the standpoint and the screen's shape, both of which a turn changes; aim again
  on a flip, as the zoom already ends on one.
- **Check that a "second pass" changes anything before building on it.** `openVisit` frames twice
  (after the faces are filled), but `setMode('visit')` already fills the faces before the first
  framing, so on every phone shape measured the two framings were identical. Gathering the audience
  after the second one is still the right order, but it was not why watchers sat in the picture: on
  a phone held sideways with big dinosaurs there is often no spot outside the picture inside the
  park, and the fallback (behind the star) is by design.
- **Two thresholds with the same number can answer different questions.** "Is this a phone?"
  (`isPhone`, the device: turn picture, full screen) and "how small is the window?" (`_frame`'s `ph`,
  the pixels: how big things are drawn) look like duplicates; unifying them would show a turn picture
  on a desktop or reframe short laptop windows. Write down why they differ next to both.

## Moving the menus to the edges (#92, December 2026)

- **Look where the free space is, on the device that is played.** On a phone held sideways the
  close-up's dinosaur takes the middle third; a third on each side was empty lawn, and the two rows
  (a pocket above the ledge, faces under the name) sat exactly on the dinosaur. Height is what a
  sideways phone lacks and width is what it has: put controls where the width is.
- **Prototype layouts behind a flag in the real game, then compare screenshots side by side.**
  Three layouts (`?layout=a|b|c`, a few dozen lines of CSS and a branch in `_placePocket`) were
  screenshotted at 844×390, 740×360 and 1180×820, park and close-up, pocket open and folded, and laid
  out on one sheet per size. Half an hour, and the weak one (a drawer along the bottom: the pictures
  ended up far from their tile) showed at a glance. Then the flag and the losers went.
- **Moving the faces off the top made the close-up better by itself.** `_closeUpBand` had pushed every
  tall dinosaur down under the faces on a short screen; without them only the name counts, and the
  head can stand higher.
- **A vertical rail would have covered the park on a tablet.** On a phone held sideways the park is
  never as wide as the screen (its height decides), but on a tablet it is, and its right tip went
  under the rail. The world now frames the park in the band left of the rail by sliding the camera
  (not turning it): every "fits the width" test uses the band. Only where it is needed: a first
  version always slid, and a phone's park lost a tenth of its width for nothing (a family of
  grown-ups never reached the rail). Measure before and after (`bounds`, `camBase`) for the herds
  that matter, not only the one in the screenshot. A screen-space measurement (where
  does the paddock's edge land, where does the rail start) found it before a screenshot did.
- **Anything placed "above the tray" is a layout assumption.** The catch ball's hand, the food held in
  the hand and the pointing hand all assumed a row at the bottom: the ball would have hovered on the
  pocket's pictures, the food in the middle away from its pocket, the hand covering the tile above
  the one it showed. When a layout changes, grep for `bottomInset`, `getBoundingClientRect` and
  "above" in the scenes, not only in the HUD.
- **A count read in one call and compared in the next races the game.** The "flowers can droop and
  that is not one of the things asked" step read `wishes.asked`, then wilted the bed and compared in a
  second call; at 8× speed a wish of its own started in between (0 → 1) and the step failed once in
  the #92 run. Wilting never changes the count (checked five times in a row in one call each): the
  step now reads before and after in the same call.

## An exponential ease is fastest in its first frame (#83, December 2026)

`pos.lerp(target, 1 - e^(-k·dt))` looks smooth in a recording, but its speed is greatest the
moment the target changes: k × distance (3.2/s × 1.85 m = 5.9 m/s for a trick's step back). On a
big screen that reads as a jolt. A critically damped spring with about the same settling time
starts from rest and peaks at 0.37 × w × distance, never overshooting (world.js `spring`). Measure
the camera's own target position (`world.camPos`), not `camera.position`: that has the idle drift
mixed in. And in a test script, check that the close-up actually opened: `openVisit` quietly
returns false while a present waits.

## The way out of the gate, everywhere (#89 second look, December 2026)

The first fix for #89 cleared the random scatter along a line from the middle of the park and
was checked on the beach on two screens. A probe that walked the widest grown-up out (and one
home) in 4 places × 6 screens (844×390, 1024×768, 1180×820, 1728×1000, 768×1024, 390×844) ×
a one-baby and a full park, and ray-cast its body against *everything* (the scenery's
occluders, the perches mesh, the gate, decorations, the moving turtle by distance, the water),
found what the first check could not see:

- **The scatter is not all that stands there.** The sights' perches (the ammonite boulder at
  147°, the dead tree at 127°, the snail's log) stand 2.5–3 m behind the fence and move ±18° to
  be seen: on every screen one of them was on the way, in small parks always. The turtle walked
  48°…132°, right across a gate at 115°/129°. A child can put a decoration up to 30 % beyond the
  rim, also in the gate. Everything that stands near the rim must know the gate's way
  (`gate.path`, `gate.pathDist`), not only the scenery.
- **A line through the middle is not the walk.** The gate stands on the rim of an ellipse whose
  shape changes with the family and the screen; the walk ran parallel to the cleared line, up
  to 1.5 m beside it at the end (a fern). Now the walk closes in on the line (`gatePath`).
- **Capping the walk at the shore left it ending in plain sight.** On a screen held upright the
  shortened walk ended (and a walk home started) on the sand in the picture: it vanished there.
  The way now turns to the side (158°) where it would go further back than z = −7.5, and the
  probe checks that both ends are out of sight. Check what a fix does to the thing next to it.
- **A tree is not only its trunk.** A conifer's lowest tier hangs at 0.8–2.5 m, at a
  dinosaur's back: the tree rule now measures how far a tree reaches below 2 m.
- **Probe with a body, not a point.** Rays at four heights and five offsets across the body's
  width (`dims.bodyR × scale × 1.3`; the collision `radius` is twice that and reports posts
  the body does not touch), between samples of the real walk (`game._goOut`, `game.step`).
  Meshes that move must be tested at the time of the sample (`matrixWorld` is only updated by
  a render). The gate's lanes (±0.45 m) made the widest grown-up brush a post: through the
  gate itself it now keeps a third of its lane.
- In a small park the rim is short: the perches nearest the way choose their spot first, and
  only those that must may go further than ±18°, so the others stay where they always were.
- The smoke step for this rebuilds every place in the page (`world.setTheme`, `sights.update(0)`)
  and ray-casts the way: four places in well under a second, no page loads.
- Two full-suite steps failed here that have nothing to do with the gate (seen on the commit
  before too, with the same baby forced: `game.rewards.eggs.forEach((e) => e.sp = …)` right
  after "egg choice appears" makes a run repeatable): "fetch: a big flick in the close-up…"
  failed in 3 of 3 runs whose first baby was a spinosaurus and in none of the others, and
  "a double tap on a dinosaur opens its close-up" opened another dinosaur's close-up, or none
  (it clicks the projected middle of the dinosaur without checking that the touch reaches it).

## Review before the Christmas play-test (December 2026)

Two fresh reviewers (core loop and toddler rules; saves) plus `pace.mjs` and `monkey.mjs`.
- **A save that is only ever written by one page is an assumption, not a fact.** Two tabs, or
  the installed app and a browser tab on Android, share the slot; each wrote its own copy every
  20 s and an old one put a newer park back. A write id (`w`) per save, checked before every
  write, fixed it. Treat "could not read" differently from "nothing there": the first used to
  start a new game that wrote over the park. And anything that replaces a park keeps the old one.
- **Multi-touch is how a toddler touches.** The double tap (#93) compared taps across the
  fingers of one touch, so a flat-hand pat opened the close-up every time. Test gestures with
  two fingers and a palm (CDP touch events or synthetic `PointerEvent`s with two ids), not only
  the mouse. A feature that adds a meaning to "tap again" shifts where a mashing child ends up
  (#100: 29% → 60% of touches in close-ups): measure it with the monkey on a fixed seed before
  and after.
- **The tools rot too.** `pace.mjs` still called `keep.keep` (renamed to `keep.choose` in #87)
  and failed every frame once the park was full; 30-minute runs never got that far. A long run
  now and then (`node tools/pace.mjs 300 1`) keeps the late game measured.
- A claim in state.md ("the others walk out of the picture") was true on a tablet only: check
  claims on the smallest screen the game supports (#99).

## Areas instead of the far meadow (December 2026)

- **A design that needs explaining with icons is the wrong design for a pre-reader.** The far
  meadow went through four rounds (#5, #59, #75, #87, #88, #89) and every round added a way to
  explain who goes and why (bubbles, a voice line, a hand, a gate, a cleared way). The owner's
  "PC box" (fixed rooms, nobody leaves, time stands still elsewhere) needed one new thing to
  learn: a window is a place. Four brainstorm agents (game design, pre-reader UX, save
  architecture, wild variations) agreed on the core within one round; the useful disagreements
  were on details (how many per area, how the nest finds its area, whether moving needs a
  gesture of its own).
- **Freezing by construction is far simpler than freezing by flags.** Only the area he is in
  has actors; the others are save entries. Nothing had to learn to skip them: wishes, care,
  poop, beds, the camera and the binoculars all loop over `actors`. The few places that walk
  `save.dinos` (the album, favourite things, `_catchUp`) were the ones to check, and one of them
  was wrong: `favourites.owed()` paid a present for a grown-up in another area, into the global
  `save.pending`, so a gift box for a dinosaur that was not there landed in this park. Grep for
  `save.dinos` when the set of "who is here" changes.
- **One room for every screen.** The big screen's fifth place (#94) would have made a save mean
  something different on a phone (a park moved by link would overflow). A rule that changes
  with the device is a rule the save cannot keep.
- **A transfer link only needs what cannot come back by itself.** Needs, ouches, tips, the
  time of day: all come back on their own. The v5 link is a flat list of numbers with names
  through an append-only table (`LINK_IDS`, pinned by save-compat): eight dinosaurs went from
  722 to 155 characters, which keeps the QR code coarse enough for an old tablet's camera.
  A name the table does not know travels as a string, so an older game reading a newer link
  loses nothing it could not show anyway.
- **Seeding a save in Playwright**: `localStorage.setItem` from `page.evaluate` is overwritten by
  the game's own `pagehide` persist on the reload. Use `addInitScript` with a `sessionStorage`
  flag so it is written once, before the game starts.
- **`decor.load` did not empty its list** (it dropped the meshes but kept the entries), harmless
  while it was only called once at boot. Swapping areas calls it every trip, and the old
  area's decorations came along as ghosts. A "load" that is only ever called once hides that
  kind of bug: check reload paths when something starts calling it again.
- **A smoke step that aims at something in the park must check what is under the finger**
  (`document.elementFromPoint(x, y) === game.canvas`): with the gate gone, a decoration could stand
  under the right rail, and the drag step pressed the food button instead.
- **The review of the areas** (a fresh agent with the code and the design notes, December 2026)
  found what the smoke steps could not: (1) a nest sent to another area replaced a gift box
  waiting there, so a box the stars had paid for was gone (fixed: one present per area,
  `_nestFits`, the same rule in `fitAreas`); (2) a trip's growing circle only takes touches where
  it is drawn, and nothing else checked `travelling`, so a second finger on the star could open
  the old area's present into the new one (fixed: a shield over the screen, guards on every big
  moment, a flying present lands only in the area it flew in); (3) a nest waiting in a place he
  does not own stopped the eggs for ever (fixed: such a place opens); (4) a dinosaur called over
  could earn its favourite thing twice; (5) a palm on the windows could travel. Lesson: when a
  state moves from one global slot to one per area (`save.pending` → `areas[id].pending`), every
  writer of the old slot must say which area it writes, and every reader which area it reads;
  list them and check each one.
- **The ball bounced on the nose failed one time in three** (pre-existing, seen as a flaky step
  in two runs and in a nightly): `lineUp`'s "no closer in 0.8 s: stop walking" never started over
  when the ball rolled on, so the dinosaur stood staring at a ball 3 m away until the move gave
  up; and the nose bounce wanted it to stand on the far side of the ball, outside the fence when
  the ball lay at the edge. Fixed (the stall starts over when the spot moves 0.6 m; the nose
  bounce is lined up from wherever it stands): 19/20 and 8/8 in a probe that throws the ball
  again and again (`scratchpad`-style probe: seed two grown-ups, `game.ballChoice = { moves:
  ['juggle'] }`, `items.spawnBall()`, `items.throwBall(0, -1, 5, 3, actor)`), against 7/12 before.

## After the areas: scenarios, full screen, reminders (December 2026)

- **A helper that steadies on what you look at fights a slow test.** The binoculars step "a finger
  slides the view" failed once: the glass steadies on whatever is near its middle when the finger
  has rested 0.35 s, and in software drawing one frame can take longer than that, so between two
  steps of the mouse the glass turned back towards a dinosaur, against the finger. The game is right
  (a real finger sends moves every frame); the step now makes nothing count as seen while it slides.
  Rule: when a step checks what a finger does, switch off the game's own helpers that move the same
  thing (aiming, steadying, drifting), or the step measures the race between them.
- **Removing scenery logic leaves no hole.** Taking the gate and its cleared way out (#89) out of
  the world builder simply lets trees and rocks grow where the way was: screenshots of all four
  places at 1180×820, 844×390 and 1728×1000 look whole. The perches' search order still leans away
  from the left, which now suits the windows down the left edge.
- **A test save slot keeps tests away from the child's park.** `?try=<id>` writes a ready-made park
  under keys ending in `@try` (src/engine/slot.js) and the URL turns into `?slot=try`; a reload
  stays in the slot. Anything new that stores data must go through `slotKey`, or a test scenario
  would write into the real park.
- **The whistle's review (December 2026)** found nothing that loses a park or a dinosaur, and
  these:
  - **A new button can steal the lesson before it.** The whistle arrived on the very trip the hand
    had just taught (fetch the nest), and beckoned over it. A new button now waits while a present
    waits.
  - **Every bottom button must respect the big moments.** The whistle gathered everybody during a
    grow-up show.
  - **A hand must go with what it points at.** It stayed after the faces folded.
  - **Two `@keyframes` with one name: the later one wins everywhere.** The binoculars' `ping` had
    silently replaced the door's ring for weeks.
  - **A wiggle class that is never taken off outranks every later animation** on that button.
  - **A guarded tap should still answer.** A refused face now pops and chirps.
- **A walk that gives up must not be restarted by the same rule (#103).** A watcher whose spot
  could not be reached gave up after 14 s, went idle, and `think()` sent it straight back to the
  same spot: in the background of a close-up it walked in place for ever. The give-up now drops
  the spot (it watches from where it is). Any "go there" with a timeout needs its fallback to
  change what is asked, not repeat it.
- **Two `reward()`s with different third arguments.** `Game.reward(a, kind, xp, stars)` takes
  stars; `Actor.reward(kind, xp, coolTime)` takes a cool-down and pays the free-play star. A
  test meant "growth, no star" and filled the meter now and then. In a test, use
  `game.reward(a, kind, xp, 0)`.
- **Play the end of the game, not only the start (owner, December 2026).** With everything
  unlocked a full meter still sent a gift box, and it opened onto nothing for 3.4 s (the dance
  came after the box had gone). No test reached that far: the "everything" scenario found it in
  one go. The first fix put a party ball in the box; the owner's call was better: when nothing is
  left, no box at all, and the stars wait in the meter for whatever a later version adds. A
  reward with nothing in it is worse than no reward.
- **In software WebGL a frame can take 700 ms, so tap timing inside the page is not what it
  says.** Taps sent with `setTimeout` 80 ms apart arrived 700–800 ms apart, so a "double tap"
  test of #100 could pass or fail for the wrong reason. Timing tests now fire their taps
  synchronously on a clock that is moved on by hand (`performance.now` plus a growing offset,
  never backwards). The game itself reads `performance.now()`, never frame time, for tap gaps.
- **A toddler's tap-tap-tap is not a double tap (#100).** A double tap now opens the close-up
  0.4 s after the second tap, and only if the first came after a calm moment and no other finger
  comes down meanwhile. (The first version waited 0.3 s and listened only for a third tap on the same
  dinosaur: the review showed a steady 3 taps a second, or tap-tap on one and a tap on the next,
  still opened it. A wait shorter than the double-tap window cannot tell them apart.) The delay is the price of telling the two apart; a deliberate double tap still works.
- **Review of #99/#100 (December 2026), what it taught:**
  - **A pending action needs an age limit.** The delayed close-up waited in `step()`, which does not
    run while the phone is upright or the page hidden: it could have opened minutes later.
  - **An emote stops a walk.** A wave given to a watcher on its way out of the picture stopped it
    there, and with the walk give-up it could sit down in the picture. Answer with a sound and a look
    while it walks; wave only when it is there.
  - **"Out of the trees" must be measured against the trees.** The first cap (9.2 × 5.6 m round 0)
    came within 0.6 m of palms on the beach and in the valley (the scenery ring is centred at
    z = -0.5, and leaves reach in), and the smoke check tested the cap against itself.
  - **An age limit must allow for a slow frame.** The first limit (0.6 s overdue) dropped every
    double tap in software WebGL, where one frame takes about 0.7 s: what `step()` sees as "late" is
    at least one frame. It is 3 s now; the case it guards against is minutes.

## Milestone 4, first block of gifts (December 2026)

- `Material.clone()` does not copy `onBeforeCompile`: a cloned glow material (the lanterns) glowed white
  everywhere. Make a fresh material each time instead.
- Flat outfit parts (fairy wings) must not take the park's lighting: the side turned from the sun showed
  as a dark maroon blot. And a flat wing is invisible edge-on, so it is cupped and tilted.
- `tools/pace.mjs` silently hung for every run after a renamed game method (`_nextRewardKind`); it reads
  game internals, so grep tools/ when renaming anything in game.js.
- Software GL runs game time well behind the wall clock: a step that waits "3.5 s" for something that
  happens 2.5 s of *game* time after a reload can miss it. Wait on `game.time` or the state itself.
- Design sub-agents in parallel (pace, UX, realism, behaviour) and builder sub-agents in worktrees (one per
  catalogue: outfits, decorations) worked well; builders must use their own server port (the main one
  serves the main checkout) and keep screenshots one at a time while a suite runs.

- A new species (or any module) can be prototyped without touching the repo: a Playwright script serves
  scratch copies of `src/dino/species.js` and `build.js` with `page.route()` in place of the real ones, then
  screenshots the lab. Used for the Pachycephalosaurus and Iguanodon designs (#111).
- Designs that live only in the scratchpad are lost with the container: post them on their issue (done for
  #21, #106, #108, #110, #111, #112).
- Review of the first block (December 2026): the first version of the stars clamp cut the meter on *every* load,
  so stars a child earned while a gift box waited unopened were lost after a reload. A rule written for one case
  (everything unlocked) must be gated on that case. Also: "shown three times" counted page flips and refreshes
  instead of openings, and a thing dragged out of a pocket never counted as used.
- The real-mouse double tap in the #98 step failed under load: two `page.mouse.click`s 120 ms apart arrived more
  than 450 ms apart. Every rhythm test now fires its taps inside the page on the moved-on clock.

## Milestone 4, second block of outfits (#106, December 2026)

- The hat anchor only knew the top of the head; anything that reaches round the head (headphones) needs the
  skull's section and the eye. The cups had to go *behind* the eye, and on the Parasaurolophus and the
  Brachiosaurus that is well behind the hat, where the crest is higher: a band at the hat's height went through
  the crest. `anchors.hat.crown(dz)` gives the hat height anywhere along the head.
- A piece fixed in the neck's frame points wherever the neck points: on an upright neck "below the throat"
  is forward. Hang things in the standing dinosaur's frame (`neckFrame`), and give a flat piece (the bow tie) a
  sweep so it never shows only its edge from the side.
- A sound triggered once a step must be thinned in the audio system, not by each dinosaur: three walkers with
  bells otherwise ring as a wind chime. `audio._jingle` lets one ting through every 0.7 s (and skips some), and
  does not count as "loud" for the microphone (like the music).
- Smoke steps that need a dinosaur to walk can drive it by hand inside one `evaluate` (`a.goTo(...)` then
  `a.update(1/30)` in a loop): no frame of the game in between, the same on every CPU.

## The toy cap, the frisbee and the drum (#107, December 2026)

- **`Actor.toy` is often stale.** The ball's `play` state (and others) end with `setState('idle')`
  without clearing `toy`, so "some dinosaur has this as its toy" said the ball was in use for ever and
  the cap sent the drum home instead. Ask for the state as well (`PLAYING` in items.js), as `_myTurn`
  does for the trampoline (#69).
- **A toy's flying picture looks just like the toy.** The pocket pictures are renders of the same mesh,
  so a screenshot of "goes home" paused early in the arc seems to show the toy still standing there.
  Pause the `.fly` animation past its middle (`currentTime` ≈ 700 of 1100 ms) to see it on its way.
- **The scratchpad is shared with builders working in parallel.** Another session's `shots.mjs` in the
  same folder overwrote ours between two runs (and ran against its own server). Keep scripts in a
  folder of your own (`scratchpad/<topic>-work/`).
- A test that needs dinosaurs to keep their hands off the toys sets `a.frozen = true` (no `_behave`) and
  unfreezes them for the step that needs a fetcher; it cannot race a dinosaur that happens to fetch the
  stick or bounce on the trampoline.


## They play together, first slice (#21, December 2026)

- **A field and a method with the same name.** `Romp` had a method `step()` and a counter
  `this.step = 0`: the field hides the method, `Actor._behave` found no function and every game
  let go of its players on the first frame (log `invite`, `end:taken`), with no error. Name
  counters for what they count (`n`), never after a verb the class also does.
- **Two taps on the same dinosaur within 450 ms are a double tap**, also in a test and also
  when they were meant for two roles: in tag the runner that is tapped becomes "it", so "now
  tap the chaser" tapped the same one again, and its close-up opened 0.4 s later, in the
  middle of the next step (`end:mode`). Leave 0.6 s between taps on one dinosaur, and clear
  `game._visitDue` when a step resets the stage.
- **A moving target may be hidden for a moment.** The runner in a chase is behind the chaser
  half the time: a tap at "the frame the step looks" missed it. Wait frame by frame inside the
  page (`requestAnimationFrame`) until a finger reaches it (`_pickActor(_ray(...))`), then tap
  in that same frame.
- **Who answers a throw is known at the throw.** A friend standing near the ball had it back
  and was idle again before the step looked at states; read `ball.claimedBy` right after
  `throwBall`.
- **Wrapping a running suite.** A suite that imports another file's steps must hand back the
  stage as it found it: the together steps save and restore `wishes.off` and every actor's
  favourite-thing clock, and the boot-time `together.off` init script runs on every page load
  (an init script is per navigation), so later reloads in the suite stay quiet too.
- **A present put aside is still in the way.** The suite's trick for "a present waits, but this
  step is not about it" (`game.present = null`) leaves its entry in `game.obstacles`: in a park
  of 5 × 3.6 m the box at the front middle left no room for a loop or a walk, and every game
  quietly refused to start. Put its obstacle aside with it. A step file that runs alone in a
  scenario can pass while the same steps fail mid-suite: run them once inside the suite too.
- **"Behind" on a parade is behind on the path, not behind the leader's back.** Round a corner
  of a triangle (a 120° turn) a follower that is exactly on the breadcrumb trail is beside, even
  a metre "ahead of", the leader's new heading for a few seconds. The first test measured the
  heading and failed one run in three; it now measures along the leader's own breadcrumbs. The
  same corners taught where the row at a stop goes: beside it across the picture only if that is
  behind it on the next leg and not past it on the way in; else into the corner, between the two
  legs (they never walk round the leader to get there, and the fence cannot push them ahead).
  Repeat a geometric step 8–10 times in a scratch loop before trusting it.
- A game is easiest to read from across the room when it happens in the front half of the park
  and the others step out of the way and turn to it: a loop at the back was a blur of small
  dinosaurs, and one bystander in the loop made the chase look like a muddle.
## Tricks learned as it grows (#108, December 2026)

- **A pose on a body lying on its side needs its own look at every channel.** The tail wag is a yaw
  round the body's own vertical axis; flopped 84° onto its side that axis is horizontal, and the wag
  swung the whole tail up into the air and down into the ground. Damp the wag towards the hips (only
  the tip still wags) and let the tail droop instead. Same for the roll: a long S-neck (Velociraptor)
  upside down puts the head into the ground, which the side views of the lab show and a front view
  hides — so the raptor learns only the flop.
- **A heavy grown-up jumping looked wrong at once**: four column legs off the ground read as a
  cartoon of a 40 t animal. A stomp (front up, down with a thump, dust and a small camera shake) reads
  as "jump" to a child and as possible to a grown-up.
- **One eye at a time** needed `setLids` per eye (`wink`): a peeking eye is what turns "lying still"
  into "pretending"; without it the flop of a T. rex read as dead.
- **Count learning from growing up, not from xp** (decided up front): with total xp an old grown-up
  (hundreds of xp) would learn everything in its first minute; `d.learn` starts at 0 for a park from before.
- **A test that samples a short jump on a timer misses it at `fast=8`**: eight steps run per drawn frame,
  so a 0.7 s flight fell between two samples (hop measured 0). Wrap the actor's `_place()` (it runs every
  step) and record the highest `hopY` there.
- **The trick reward also counts as care**: a check `learn === 70` after learning two tricks failed,
  because doing the first trick earned a star (and care points) meanwhile; `>= 70` is the rule.

## Review of the play-together and learned-tricks slices (December 2026)

A fresh reviewer read #21, #107 and #108 together, after both were merged. What it taught:

- **Two features that each freeze or move dinosaurs collide in the tests first.** In the full suite the
  dinosaurs of the play-together steps had earned enough care to learn a trick; a learning moment froze one
  of the pair and `together.start` refused. The game is right (a dinosaur that is learning does not play),
  so the steps' quiet stage now holds learning back (`learning.nextAt`) and gives it back at the end. When a
  feature adds a new reason for a dinosaur to be busy, grep the smoke helpers called `quiet()` / `calm()`.
- **"Anything he does ends a game" has to hold for every entry point**, not only `give()`: dropping food
  through the food tile did not end a game, and `clearField` sent the hungry one off the field again and
  again. Food now ends a game, and the field never turns away one on its way to food or with a wish.
- **Two lists of the same players drift.** Follow the leader kept `players` and `line`; a follower that left
  was taken out of one only, and was still made to copy moves while he stroked it.
- **"Nothing moves under his finger" covers new automatic events too.** A learning moment opened the play
  pocket while he dragged food from another one, and the held thing vanished. Automatic moments now wait
  while something is held or another pocket is open.
- **Watching pays nothing, also for new things**: a trick learned by itself in the close-up and a drum a
  dinosaur plays by itself paid xp and stars. Only what he does pays.

## Second block of gifts: bird bath, windmill, tent, kite (#106, #107, December 2026)

- **A per-dinosaur `cool[kind]` hides the second pay in a test.** `Actor.reward` returns early while that
  dinosaur's `cool.play` runs (36 s for the kite), so the same runner flying it again right after paid
  nothing: correct, but a test step that expects a pay must clear `a.cool.play` first.
- **High things leave a sideways phone through the top.** The kite at a fixed height flew off the top of
  844×390 while it was fine on a tablet. Projecting the target with the camera and lowering it until it is
  below 0.86 of the screen (a few tries a frame, no allocation) keeps it in view on every screen.
- **Pocket pictures and the gift box render the model unticked.** The tent's flaps only opened in `tick`,
  so its picture showed a closed tent without a door; set the resting pose at build time too.
- **A thing seen from behind needs its face on both sides.** The kite faces its runner, so from the
  camera one mostly saw its back: the smiley face is on both sides now.
- **Non-favourite visits reuse the favourite machinery** (`VISITS`, `_dropBy`): `_visit`, `update`'s
  releases and `_end` already make them unstickable (a stroke, a call, a close-up or the night ends them).
- **Self-pickup needs a cool-down from the landing, not from the last self-pickup.** The first kite test
  showed the runner grabbing the kite again the moment it landed: `Kite.land` now blocks a self-run for
  30–60 s.

## Later binocular sights on the play clock (#109, December 2026)

- **Additive blending turns warm colours white on a hazy slope by day.** The first lava was an
  additive glow like the streak and glint; by day the volcano's flank behind it is light, so orange
  + light grey came out nearly white. Lava is now an unlit solid `MeshBasicMaterial` (orange at the
  top to red at the foot) with a normal-blend glow sprite at the crater, and its own material: it
  pulses, and sharing `glowMat` would have pulsed the streak and the glint too.
- **A small park can run out of rim spots.** With 14 perches plus three more, the bush found no
  spot `_shows()` could see and stayed at the default (0, 0, 0): a flowering bush in the middle of
  the paddock. `_settle` now falls back to the roomiest spot behind the fence. Check every new
  perch in the smallest park (one baby), not only in `big-family`.
- **Trees hide the volcano's flank from a small park.** Aim a far sight at the part that stands
  above the tree line (about 17°, see the visibility maps above): `pos.lava` is the glowing crater,
  not the middle of the streams.
- **The damaged-code check compared `t`.** Changing the last base64 character can flip only the
  spare padding bits: the same list, so the same park, but `sanitize` stamps a new `t`
  (`Date.now()`), and the check called it "a different park". A longer link (the sights field) made
  the 3-step loop land on that last character. Compare with `t` zeroed.
- **"Nothing else new lately" needs a baseline.** The first version counted the boot itself as
  news (the key went from nothing to something), so every scenario waited 4 minutes. `newsAt`
  starts at −∞ and the first tick only records the key.
- **A sight-arrival test can run its clock by hand.** The release reads `save.playT`; the step sets
  `playT` just before / after `sightDue(n)` and waits a couple of game seconds for the once-a-second
  check, so it needs no fast-forward of real time (it was `tools/smoke-sights.mjs`; now `tools/sim/sights.test.mjs`
  sets `playT` the same way).

## Flakes after the second gift block and the sights (December 2026)

Four steps failed now and then once the park held more things; each had a test-side cause, found by making the
failing step log more instead of re-running it:

- **A thing in front of the dinosaur takes a tap.** The #100 tap rhythm opened a close-up: the log of every
  armed double tap showed only the *third* tap armed it, so the first had not counted as a tap on the dinosaur.
  A bubble (or a pile, or food) lay in front of it and took the first tap; taps two and three were a fresh double
  tap. The game is right. Steps that tap a dinosaur clear what lies in front of it first.
- **"Back" is a moment, not a state.** The frisbee lay at the front (the poll saw it), and a moment later a
  dinosaur picked it up again, so re-checking after the wait said "not back". Record success inside the poll.
- **A step that waits for a dinosaur to *be* somewhere** (a watcher at its spot before it waves, #99) must wait
  for that, not for a number of seconds: a watcher still walking out of the picture does not wave, by design.
- **Long steps run into the close-up's 45 s idle close.** Reset `game.idle` before a step that waits, not only
  before the touch that follows it.
- **A trampoline walker stuck for 14 s again and again (#104) was a game bug, not a test race.** The log that
  printed the walker, the mat, the park and `game.obstacles` showed it: a gift box waiting right beside the mat, the
  walker in the corner between them. `_steer` picked its way round the mat by the fence alone and aimed into the
  box. Lesson: when a walk gives up, log every circle near the walker, not only the one the step is about; and a
  steering choice must check the same obstacles that `_move` pushes the walker out of.
- **…and the way to the aim, not only the aim (#164).** After #104 both points of a side (just past the mat, and a body
  further out) were checked, but not the way there: with a gift box between the walker and that side of the mat, the
  side looked free, the box pushed the walker into the crack between box and mat (or box and fence), and it stood there
  until its walk gave up, again and again. `_steer` now also samples the straight way to the aim every 0.2 m; a side
  whose way is shut is no way round, and the walker hops across the mat (or, while somebody bounces on it, takes the
  side with room as before). A sweep of a one-baby park with two boxes over a grid of spots (195 places, 4 walks each)
  went from 9 stuck walks to 4, and those 4 had the walk's end inside the boxes (no way there at all: giving up is right).
- **The same blind spot twice (#126).** The favourite-thing spot (`standBeside`) checked the fence and solid
  decorations, not gift boxes, nests or trampolines, so a nest beside the ferns made the Triceratops walk at it for
  16 s on every visit and never use its ferns. Any "where to stand" helper must check every kind of thing that
  pushes a walker out: `game.obstacles`, solid decorations and trampolines (`_move` is the list). Also: a test
  that freezes the other dinosaurs makes them walls (frozen ones do not make room); unfreeze before a walk.

- **"Something new" must be findable where he is.** The review of #109 found the binoculars could twinkle for
  hours for a beach sight in the snow, or for the fireflies by day: the twinkle promised something he could not
  find. A twinkle (or any "look here!") is now only for what can be done here and now, and re-checked as the
  place and the time of day change.

## Visitors from the air and the water (#110, December 2026)

- **A tap test on a scenery animal must clear the ray first.** The first Pteranodon tap hit a T. rex standing
  in front of the perch, and that tap paid a free-play star; a plesiosaur tap went to a toy. The step
  (`aimAt` in `tools/smoke-visitors.mjs`) clears the items and moves any dinosaur in the ray to a front corner,
  then checks the hit, before it taps. Same lesson as "a thing in front of the dinosaur takes a tap" above.
- **A free spot that only maximises distance picks the screen edges.** The first perch went to the far side of
  the rim: off the tablet screen, under the buttons on a phone. And a tall thing on the *back* rim sits under the
  top buttons of a sideways phone (its head at 83–86 % of the height). `_freeSpot` now has a pull to the middle
  and a distance cap for the perch, and puts it just inside the fence.
- **Size for the screen, not for the museum.** At true park scale the Pteranodon (about 0.8 m sitting) and the
  plesiosaur's head were a few pixels on a phone, and long thin arms read as stilts; both are drawn larger (×1.6
  and ×1.25) and chunkier, with the folded wing finger tucked up along the body instead of a spike.
- **A grey rock reads as a stump if it is brown.** The perch icon only read as a rock column once it was grey with
  pale bands and craggy steps.
- **The water visitor must look at somebody.** Facing the camera by default showed the back of its head when the
  dinosaurs stood behind the pond; it now faces the end of the pond nearest the nearest dinosaur, turned a little
  to the camera.
- **A visitor test runs its clock with `callNow`.** Waiting for the real 45–150 s arrival is slow and random;
  one step checks that the wait after leaving lies in the configured range, the others call the visitor in.

## Review of the visitors and the second gift block (December 2026)

- **A big toy on the grass lies under the dinosaurs.** The kite's pick spheres (1 m on the sail) were tested before
  the dinosaurs, and the runner puts the kite down under its own body: every stroke, hello and double tap on it sent
  it off with the kite again (3 of 3 flights in the review). Rule: a tap on a dinosaur is for the dinosaur; the kite
  and the drum only take a tap that no dinosaur takes (`_down` in game.js). Small things in front (a bubble, food,
  poop) still come first.
- **An animation cut off halfway leaves its pose behind.** The Pteranodon flew off mid-call with its beak open and the
  next call was silent (`called` stayed true). Reset every per-visit pose and flag when a visit *starts*, not only when
  an act ends normally.
- **"Back to where you came from" is wrong when you never got there.** Taking off from the ledge while still landing
  made it jump up a metre first: take off from where it is.
- **A line-up that stalls must try again (#105).** The nose bounce takes its way from wherever the dinosaur stands, so
  the "try the other way" helper (`reAim`) changed nothing, and a line-up that stalled short of the ball (somebody in
  the way) stood still for the move's whole 12 s. Now: after 4 s, near enough is good enough (the ball hops onto its
  nose), else it walks again.
- **Saves keep what they do not understand (#117).** `sanitize` now keeps small unknown fields (top level and per
  dinosaur), so an older copy of the game cached on a tablet no longer deletes what a newer one wrote. The names it
  checks itself (`allDone`, `trickNew`, `shown`, `sleepy`), what migrations removed, and a save file's `photos` stay
  out. The link now carries `allDone`.
- **A game that "sometimes does not start" may never start in one kind of park (#118).** Follow the leader's route
  keeps the leader's own size plus 0.6 m from the fence; with a big grown-up (an Ankylosaurus, 1.2 m round) in a
  small park (4 × 2.7 m) its three corners were squeezed together and the route never fitted: 0 of 12 tries, against
  12 of 12 in a bigger park. The suite failed only when its park happened to hatch a big species, so it looked
  random. Now a flatter, wider triangle is tried next, and the director starts the other game when the one it drew
  does not fit (`_pickAndStart`). Lesson: when a flake depends on the park, reproduce it per species and size (an
  experiment with a seeded save, `addInitScript` setting localStorage before the game loads).

## Tug rope and tug of war (#107, #21 second slice, December 2026)

- **A mouth point is half a head deep.** The rope ends sit at `mouthPos()`, inside the snout, so a fixed gap
  between the two spots made the snouts touch and hid the rope. The gap is now a base plus half of each head
  length; with a thick rope (radius 6.5 cm) and big knots it reads on a phone held sideways.
- **A lunge is drawn, not walked.** The pull leans the model along its heading (`lunge`), so the body never
  slides off its spot; but a lean left on when the game ends snaps back. `bakeLean` moves the lean into the
  real position at the end and on release.
- **At `fast=8` a short phase lives between frames.** A big heave from a tap lasts about a second of game
  time, which is eight game steps per drawn frame: sampling it from `requestAnimationFrame` (or the wall clock)
  missed the peak. Record such things per game step (wrap the game's own `update`), not per frame.
- **Helpers installed in the page die with a reload.** A step file that reloads must put its helpers and
  wrappers back afterwards (a `setup()` it calls again).
- **A step that grows a dinosaur changes the pairs for every later step.** Put it last.
- **A step that starts a game must first wait for both to be free.** After the puppy shake the shaker was
  still cheering (an emote: not free), so a tug started at once did not start; the game was right.
- **A toy that is a prop can still get under things.** The rope lies long and low: it checks every second
  whether something now stands on it and hops to a free spot along its own line (or waits if there is none,
  so a crowded park cannot make it hop forever).


## Third block of gifts: six outfits, four decorations (#106, December 2026)

- **What reads on a dinosaur is what sticks out of its outline.** A superhero domino mask round the eyes was tried
  first: the eyes sit on the sides of the head, so a flat patch round each either sank into the skull or showed as a
  red bar like an eyebrow, and on a red T. rex it vanished. It became the **swim ring** (a fat striped torus round
  the neck). The pieces that read from across the park all change the silhouette: a tube standing up (the snorkel),
  a ring (the swim ring), a brim (the sombrero), a horn, a bobble. Check new pieces with
  `dev/lab.html?s=<sp>&stage=<0|2>&outfit=<hat>,<eyes>,<neck>&face=1&views=40`, all eight species at two stages,
  and then in the park on a sideways phone: there, every hat on a Stegosaurus or a Brachiosaurus is small.
- **Thin stripes go pale.** The unicorn horn's first stripes (thin, with white among them, glossy) read as a white
  cone; four saturated colours in wide stripes, rough, read as a rainbow.
- **Decorations that watch need someone to watch.** `userData.watch` + `Decor._near` gives a tick the nearest
  awake dinosaur. A turning head must not turn right round, or the child sees only the green backs of the
  sunflowers: they turn at most ±1.25 rad.
- **The dinosaurs crowd round a thing that was just put down** (they look at it and walk over): a screenshot of a
  decoration has to move them aside first (and stop their `think`), or the picture shows a T. rex.
- **Unused sprites still count in a bounding box.** `Box3.setFromObject` (the gift reveal, the pocket picture) takes
  invisible children too; the puff sprites are kept tiny until used.
- **A short game-time wait overshoots on a slow machine.** `gameSeconds(0.3)` with `fast=4` and a 100 ms poll let
  the fountain's spout fall from 1 to 0.6 before it was read. Check a decaying value against its rest value (0
  before the tap), not against a number near its peak. The block's steps (`tools/smoke-block3.mjs`) pass at
  `CPU=4` too (57 s, 100 s throttled; most of it is building 8 × 3 dinosaurs and waiting for the volcano's own puff).

## Review of the tug rope, third block and visitors (December 2026)

- **A toy that "hops aside" must ask every owner, not one.** The rope checked only `claimedBy` before
  hopping off a decoration; the hop calls `drop()` → `letGo()`, which silently unhooked the running tug
  (`user = null`), so the toy cap could send the rope home mid-game. Any self-moving rule on a toy has to
  skip while *any* of `user`, `hold`, `claimedBy`, `solo` is set, and `_inUse` should ask the game itself
  (`together.game.rope`), because a game can outlive its hold on the toy (the tug's happy ending).
- **A play spot shifted toward the middle drags the toy with it.** `tugLine` may play the tug up to the
  park's middle when the rope lies by a fence; the ends then flew 2 m across the grass. The rope now
  hops to the chosen middle first. Whenever a game picks a spot near a toy, move the toy, not just the players.
- **Notes drift fastest in pay and weights.** Three game-loop.md claims about the tug (director weight,
  which side a knot tap helps, when a director-started tug pays) were wrong a day after they were written.

- **A home-made runner for smoke steps must use the suite's `check(name, ok, extra)` order.** Mine had
  `(ok, name)`, so every step "passed" (the name is truthy) for two rounds before a new step made it look
  odd. Copy the runner's `check` from tools/smoke.mjs, and make one step fail on purpose before trusting it.
- **A step that holds a finger must count game time, not wall time.** The tug suite runs at `fast=8`; a
  press simulated with `setTimeout(50)` was 0.4 s of game time per step. Drive it per frame with
  `game.time` deltas.

## Two more species: Pachycephalosaurus and Iguanodon (#111, December 2026)

- **New species go at the end of `SPECIES_IDS`.** It is the egg order and the album order; old saves keep their
  dinosaurs, and a park that had all eight gets a nest again (`_eggDue`: species left), with only the new two to
  hatch. Their trick ids (`bonk`, `thumbs`) and decoration ids (`bonkstone`, `cones`) are not in the transfer
  link's `LINK_IDS`: names that are not there travel as strings (save.js `toNum`), so no id table had to change.
- **A dome is an egg until proven otherwise.** A smooth pale ellipsoid on a head reads as an egg or a bald cap.
  A tan one going pink at the rim, with a ring of pale knobs, still did (the review after: an egg in front of the
  sleeping body, a bald scalp, a pearl headband; under the crown a tiara). What made it bone: the dome in the
  **skin** material, mapped onto the head's own texture so its lower half *is* the head (matte, pebbly, the same
  pink: no seam where an egg would sit), only the top a darker freckled ochre; broad and flat; a few uneven knobs
  bunched at the back corners in the dome's colours. The hard material (roughness 0.45) on a big smooth shape is
  shiny: shiny + smooth + one colour = egg. A baby's skull is relatively larger, so its dome must sit higher, or
  pink skin pokes through it.
- **Map a cap from above, not by its angle.** Texture coordinates from the angle off the top of a dome smeared one
  column of texels round its sides: rings, a cinnamon bun. A top-down projection (u along the head, v by how far
  out to the side) has no such seam; the colour and the scale bump both need it.
- **On a low-poly prop colour each face, not each corner.** The boulder's band of moss, coloured per corner,
  blurred into a dark smear across its few big faces; coloured by the face's centre it is a crisp faceted band.
- **Look at an appendage standing still from the game camera, not only in its trick.** The Iguanodon's thumb
  spikes were tuned for the thumbs-up; standing, the two crossed into a white X between the front feet, which from
  above read as crossed bones on the grass. A rest direction that suits the trick is not one that suits the 99 %
  of the time it stands and walks.
- **A long round snout with a dark round tip is an anteater.** The Iguanodon's head narrowed to a tube and hung
  low (pitch 24): from the front a tapir. Deeper than wide, carried deep to a broad, flat, light beak, pitch 12, it
  is a horse-faced ornithopod. Check a face from the front too: the beak's colour on a round tip was a pig's nose
  while it was pink.
- **A stiff tail is not stiff lying down.** `tailStiff` concentrated the sleeping curl near the hips, so the stiff
  rest of the Pachycephalosaurus tail stuck up like a spike; lying, the stiffness goes (× (1 − lie)).
- **A spike along the arm cannot point up with the arm up.** Raising the Iguanodon's hand high pointed its thumb
  down past the mouth: a tusk. A twist of the forearm only turns what is *across* the arm. With the spike standing
  up at the wrist (along the forearm, backwards) the hand is held out low, below the elbow, and twisted
  (`spec.paw.twist`); more forward lean in the spike gave the twist more to turn, an inward lean less. Measure such
  things (the spike's base and tip through the bone matrices: the hard vertices skinned to the forearm alone)
  instead of trying angles in screenshots: a sweep over twist × angle × out in one page settled it in minutes.
  The full suite now measures it (smoke-species2); run against a server of the old commit, that step failed
  (crossed) while every other passed: a cheap proof that a new check can fail.
- **Item meshes are 1 m round.** `makeItemMesh('ball')` must be scaled by `BALL_R` (the visit does it in its own
  code). The bonk's prop ball first filled the whole close-up. A prop that works in the lab can still be wrong in the
  game: look at every new act in the real close-up and the real park, not only in the lab.
- **A head-to-thing contact needs a moving target, not a distance guessed in advance.** The stone bonk walks the
  dinosaur forward in little steps until the top of the dome (the hat anchor) touches the stone, with a limit; one
  fixed lunge length never fits a baby, a kid and a grown-up.
- **A prop with its own geometry must say so.** `Favourites.drop` assumed shared geometry; the Iguanodon's cone
  builds its own, so it carries `userData.own` and is disposed when it goes.
- `tools/smoke-block3.mjs` counted outfits × **8** species × 3 stages; it counts `SPECIES_IDS` now (and the album
  check in `tools/smoke.mjs` expects 10 cards). Look for such hidden "eight"s when a species is added.

## Fixing the UX review of outfits, visitors and decoration spots (December 2026)

- **Measure clashes, do not eyeball them.** A hat "on the head" went through the Triceratops's brow horns at every
  stage, and nobody saw it until a reviewer looked from the side. `fit.js` samples the hard parts (horns, frill,
  plates, scutes, sail) and counts the points inside a piece's cylinder grid; `tools/check-outfits.mjs` runs it for
  every species, stage and piece in `npm run check` (≈ 7 s, no browser). Name new hard geometry with one of
  those part names, or the check cannot see it (limb claws are `claw` on purpose: a hat never meets them).
- **A generic solver for the neck failed; data per species works.** Searching the whole neck for a clean ring spot
  made rings huge or sent them to odd places, because the Ankylosaurus's scutes and the Stegosaurus's plates are
  rooted in the neck itself: there is no clean spot on it. Round the middle of the body (`ringAt < 0`) or round the
  back of the skull (`ringAt > 1`) is. Let the data say where, and let the check prove it is clean.
- **Every freedom a solver gets shows up somewhere.** Lift without a cost made hats float above the Stegosaurus;
  a forward slide moved the Brachiosaurus's hat onto its nose. Each freedom has a price and a limit per species
  (`head.hatLift`), and hats that must hug the head (`fitted`: the headphones) only slide.
- **Fitting is cheap only when cached.** The first fit was 350 ms per hat on a Triceratops; inlining the cylinder
  maths, a binary search on size, spots sorted by cost with an early stop, a prefilter near the head and a cache per
  species and stage brought it to ≈ 40–110 ms once, nothing after.
- **Project to the screen to keep things out from under the buttons.** World-space rules ("on the rim, spread out")
  cannot know where a phone's buttons are: the rim's ends lie under them on a sideways phone. `Decor._unseen` takes the
  park's overview camera (`world.overviewCam`, not the one he zoomed) and `hud.screenCover()`. A box from the base
  alone is wrong at the side of the picture: a vertical pole leans there, so measure the width half-way up.
- **Spacing that grows without bound beats any penalty.** `_freeSpot` scores the distance to the nearest other
  decoration, which can be 9 m: a penalty of "2 × share hidden" lost to it. Weigh a penalty in the same unit
  (metres of room) and check the extremes with a debug print of every candidate.
- **A check that passes with the fix removed checks nothing.** The phone decoration step was run once with the new
  scoring switched off: it failed (a windmill under the windows, a snowman under the rail), then passed with it.
- **"Clear of the horns" is the wrong goal for a toddler's hat; "seen from across the room" is the goal.** The first
  fix shrank Triceratops hats to a third so nothing touched: the fire helmet vanished. The owner's rule: a hat he
  chose must be clearly visible; a small overlap is fine. Optimise for the child's goal, and make the check fail on
  that goal (`check-outfits`: under 55 % of its size fails), not only on the technical one.
- **A heron is an upright body plus a vertical neck.** The perched Pteranodon (body pitched 0.62 rad, neck straight
  up) read as a bird. Pterosaurs perched on all fours, body leaning forward, the neck and head held out in front:
  pitch 0.34 and a neck that reaches forward fixed it, in flight too.
- **A neck that reaches forward swings its head with every look.** The plesiosaur's pick was one sphere near the
  head; with the new forward neck the head moved 0.4 m when it looked round, and a smoke tap aimed a moment earlier
  missed (1 run in 3). Pick along the whole visible animal (the neck from the water to the head), and aim tests at
  the steady part.


## The big ball and the sandpit, every toy wishable (December 2026)

- **A long head moves the catch point.** The first passes rolled under a metre: the receiver "caught" the ball with
  `noseAt`, and a grown-up T. rex's nose is about 1.9 m in front of its feet, so a spot 3 m from the ball was 0.5 m of
  roll. Measure play distances from the mouth (`reach`), not from `pos`, and wait for the receiver to reach its spot
  before the bump (or 3 s): passes became 1.5–2.5 m, which reads as passing from across the room.
- **At `fast=8` in software WebGL a frame is 0.2–0.8 game seconds.** Sampling per animation frame missed whole
  beats. Record inside the game's own step (the smoke wraps `Items.update`, as the tug smoke wraps `Romp.update`),
  and for "ten taps within a second" accept a span under the next limit (1.5 s), not exactly one second.
- **Record a short phase when it happens, not afterwards.** The flick step first asked "is anybody in ballplay?"
  after waiting: a solo play that had already ended read as "nobody played" (1 run in 2). A flag set in the wait's
  own condition fixed it (3 of 3 green). Same rule as in "Writing smoke steps".
- **Pay-once rules need a "paid at" clock, not only a flag.** The sandpit first set `byChild` on every tap that sent
  a digger: tap, dig, tap again 4 s later paid again (the free-star clock hid most stars, but not the growth). Both
  new toys now keep `paidAt` and only arm a pay when the last one is 30 s old.
- **Importing a helper can make a cycle.** The Ankylosaurus's sand bath reuses the mud wallow; importing it from
  favourites.js into items.js would close favourites → items → favourites. It is called through the game
  (`G.favourites.wallow`), and the mud stays in `behave` (only `ACTS.mud` muddies).
- **The wish rule is a filter, not a fallback.** `start()` used to fall back to the ball when no toy was left; with
  "never a toy lying in the park" the fallback could wish for exactly that. Now no toy left means no play wish.
- **Test scenarios lack species.** play-together has no Ankylosaurus; the bath step lends a Triceratops the
  species name for the step only. The screenshots (beach: Brachiosaurus, Ankylosaurus; desert: Pachycephalosaurus,
  Spinosaurus; valley: T. rex) were taken from `?try=everything` with `goToArea`.
- **A main-page species can break a step file that never mentions it.** The main suite's dinosaurs come from its
  eggs; once the grown one was an Ankylosaurus, it rolled in its own mud before the play-together steps, a muddy
  dinosaur does not play, and nine together checks failed with "alone". Those steps' `quiet()` now washes the mud off
  first (as the tug and toy steps do), and their "not started" line says mud, food, outside and close-up too.
- **A wish and a game both waiting for "free" never meet.** The together games leave a dinosaur with a wish alone,
  and a given wish pays only after 7 s, while the big ball calls its players after ~4 s: the wisher was never picked,
  two others played, and both the game and the wish paid (review, December 2026). Pay the wish when the players are
  called, end the wisher's cheer so it is free, and switch the toy's own pay off; the smoke now checks "the wisher
  plays, one star in all" with three free dinosaurs. Its first cut failed because paying the wish starts a cheer,
  and an emote makes a dinosaur busy.
- **Make a check able to fail.** "Comes out clean" read `!a.mud`, which the bath can never set; "every toy fulfils
  the wish" read `w.given`, which `useItem` sets first thing; "a fourth toy sends one home" never asked which. Now
  the bath wraps `mud.dirty`, the wish step runs the 7 s and looks for the pay and the toy in the park, and the cap
  step records the toy that went home against the others' idle time. A "within 30 s" check pins its own clock
  (`paidAt` at the flick), not whatever the step before left.
- **Ask "what does it look like" with screenshots on a phone.** The 1.6 m pit was 60×33 px on an 844×390 phone,
  the finds 12–15 px, the pass mostly the kicker circling behind the ball with its tail to the camera. 2.6 m, a red
  frame, twice-size finds that stand up to face the camera, and a receiver spot on the far side (the kicker only
  turns) read at a glance. The line-up fallback is "walk straight to the ball and turn", never "bump from afar".
- **Two branches on one threshold flap.** The kicker turned to its partner when its nose was at the ball and walked to
  the ball when it was not; turning swung the nose across the 0.9 m line, so it turned and walked back every frame and
  never bumped (1 park in 3, worse with `CPU=4`). A wider "still there" threshold once there (1.4 m) and a time at the
  ball that adds up instead of resetting fixed it: 8 of 8 random spots passed twice within 8 s.
- **The dev server's background job dies at its time limit (2 h).** A pace run (all three children, 600 minutes:
  about 2 h of wall time) outlived the server once; restart it before a long run, not during.

## The seesaw (December 2026)

- **A rider must be placed after the thing it rides has moved.** `Items.update` runs after the actors, so a rider
  placed from there would trail its tub by a frame. The seesaw steps in `Items.early` before the actors, and
  `Actor._place` asks the seesaw where its rider is; nothing is parented, so a rider leaving is just `perch = null`.
- **Name clashes on a toy class are silent until they run.** `this.board` (the plank mesh) shadowed `board(a, i)`, and
  the first ride threw "s.board is not a function" every frame. Look at the screen and the console on the first run,
  not only `npm run check` (which only parses).
- **"Where it stands to get in" must not decide whether a toy fits.** A spot in front of the tub sized by the rider's
  `front` (2.7 m for a grown Brachiosaurus) never fitted the beach (rz 2.4), so the Ankylosaurus and the Brachiosaurus
  found "no room" and nothing happened. The spot is now `radius`-based, clamped into the park and only scored; a rider
  may also hop in from right beside its tub, from any side (one stuck behind the seesaw never got round to the front).
- **Taking a rider off a toy must not wipe what took it off.** `unboard()` called `a.stop()` always; the whistle had
  already given the rider its call target, so it hopped off and stood still. Stop it only while it is still in the
  toy's game state. A check that looks 1.2 s later saw them already arrived and could not tell; a per-step recorder
  (called, on its way, arrived) did, and it failed on the old code before it passed on the new.
- **"Could a pair come soon?" must count only the briefly busy.** The seesaw (and the tug rope) waited 3 s for a pair
  whenever two awake ones matched, even if one was asleep-ish busy for minutes (a wish, food, mud), and every tap started
  the wait again, so a mashing hand put the lone ride off forever. `couldPair` now leaves out the long blocks; a short
  close-up (`frozen`) still counts (the tug test uses one as "busy for a moment"). And after the wait the lone call is
  asked again for a few seconds: at CPU=4 the one lone dinosaur was mid-move at the 3 s mark and his tap came to nothing.
- **Framing a tall rider on a phone cannot always be won by moving the toy.** On the 844×390 beach a grown Ankylosaurus up
  at 22° had its head above the 8% line from every spot in the park; the seesaw now tips less (down to 14°) in that
  park only. Score the head top with the pop, not just the seat, or the estimate says it fits when it does not.
- **A test helper that freezes the others must also move them.** Frozen dinosaurs standing in front of the seesaw took
  every tap (the game's own rule: a dinosaur in front takes the touch), so "tap the empty end" found no point to tap.


## A check that says "fits" only checked one way of not fitting (#129, December 2026)

- **`check-outfits` said "every hat and neck piece fits every species and stage" while a baby T. rex's bow, medal and
  binoculars were inside its head.** It only counted horns, frills and plates through a piece; nothing asked whether
  the piece could be *seen*. Name what a check measures in its message, and when the owner finds a bug it missed,
  add the missing measure before the fix (it failed on the old code: 0 % of the bow outside the skin).
- **The babies are where shapes collide.** `applyAge` makes the head 1.5× and the neck 0.72×: anything placed on the
  neck, between the eyes or on the throat by a grown-up's proportions ends up inside the head. Look at stage 0 first.
- **"Inside the mesh" with overlapping parts:** an odd/even ray count fails (a point inside both the head and the neck
  counts as outside), and so does "the first triangle the ray meets faces away" (from inside the neck the ray first
  *enters* the head). Ask per part: the first triangle *of that part* faces away. The head is also open at the back
  (where it meets the neck), so a ray along the neck can come out "inside" from below the jaw: `neckShows` calls a
  point covered only if two rays agree. The mouth's inner sheets (palate, mouth floor, inner cheeks) are left out.
- **A thorough measure for the check, a cheap look for the fit.** `neckShows` (built piece, ~30–70 ms) is too slow to
  try a dozen spots in the game on a tablet; `neckPeek` (16 rays at the points where the pieces hang) picks the spot,
  and the check verifies the result with the thorough one. The first cheap look missed the binoculars' front ends in
  a baby Parasaurolophus's jaw (the thorough one said 32 %): probe the ends of the biggest piece, not only its middle.

## One owner for the pointing hand (#133, December 2026)

- **Measure a button only once it stands at its own size.** Every arrival hand was aimed at
  `getBoundingClientRect()` in the same frame as the `arrive` class (a pop from scale 0): the
  rect had width 0, so the hand was never drawn, and the tests (which checked a counter) never
  noticed. The `arrive` class was never taken off either, so the `.fresh:not(.arrive)` glow never
  played. Now `popIn()` removes the class on `animationend`, and the coach refuses an element that
  still has it or is drawn below 80 % of its layout width. Check what a test *sees* (the coach's
  log of drawn shows), not a counter of attempts.
- **`elementFromPoint` is not "is it covered".** The open pocket lets taps through between its
  things (`#hud > *` has `pointer-events: none`; the id rule beats `.pocket`'s `auto`), so at a
  gap the park is "on top" while the pocket covers it to the eye. The coach also checks the
  pocket's rectangle.
- **Count what the child did, never what was shown.** Half the old `tips` counters counted hands
  shown (some even hands that were never drawn), so a hint could stop before it had once been
  seen, and a child who could not do it was never shown again. `coach.done(skill)` is called
  from the game's own paths (give, useItem, pet …), so the pace bot learns the same way a child
  does, and the one-per-1.5-s limit stops a mash from teaching anything.
- **A migration can use what the park shows, not only old counters.** Transfer links never
  carried `tips`, so a moved park would have got every hand again; the floor (wishes answered,
  presents opened, piles scooped, sights found) gives an old or moved park its learned skills.
- **The coach's clock is game time from the page's start.** A smoke step that compares `log[].t`
  must take the clock when the step begins (`coach.clock`), not assume 0; `coach.ready()` clears
  the distance to the last cue, the finger and the budget so each step starts clean.
- A scenario save is format 5 and goes through the migration: `baby-grows` (12 wishes) already
  knows feeding and stroking. A test of a hand sets `save.learn = {}` first.
- **An endless animation breaks "wait until it stops moving".** The quick smoke waited for every
  animation on the food picture to end before tapping it; once the wished food got the endless
  `want` wiggle (#134) the wait always ran its 10 s out, and at `fast=8` that is long enough for the
  pocket's 25 s auto-fold: the tap hit nothing, one run in three. Wait for the animations that end
  (the pop), name the endless ones.
- **A test page carries over what the last step left lying.** Food from an earlier section was
  eaten during a later one: it paid that section's wish (gone mid-check) and its reward set
  `growing`, which hides a bubble for 1.4 s. `calm` now clears the items too, and a step that taps a
  bubble steps the game until the bubble is drawn.
- **`_grow` stubbed out must still clear `growing`**: `reward()` sets the flag and leaves the
  clearing to `_grow`; a stub that does nothing hides every wish bubble of that dinosaur for good.
- **A waiting offer outlives the screen it was made for.** Offers wait up to 3 s, and the finger
  gate holds them while he taps a button: the tap that opens the binoculars is exactly when a park
  cue is due, so the cuddle's rub came up in the glass (owner's play test). Reproduced by holding
  `coach.finger` while opening them; fixed by tagging each offer with its mode.
- **A smoke step that needs a target on screen puts it there.** The box placed "2.2 m right of the
  dinosaur" was off screen one run in four (the dinosaur stood near the edge): its hand never came
  and the step failed for an unrelated reason. Place it under a screen point (`game._ray`).
- **Why nobody saw the way-out hands** (owner's play test, reproduced in a fresh park with nobody
  touching): they did work for a child who sits still (✕ at ~18 s in the binoculars and the
  close-up, the sun at ~21 s), but (1) a grown-up tester never sits 15 s untouched in a screen;
  (2) `close` was counted by every way out (the door back, the binoculars' own button), so three
  exits of any kind ended it before it was ever shown; (3) `sun` is learned by pressing the sun,
  and the v5→v6 migration gave it the moon's old count, so an old park (the owner's) never shows
  it; (4) behind it the slide hand (prio 50) and its new key's 1.5 s first gap pushed it to 16 s.
  Now 10 s, first in line, only the ✕ counts. "Show the hints again" in the grown-ups' panel brings
  them all back for a play test.
- **A help that finishes the move teaches nothing.** The first looks' pull steered any glide
  towards the thing home (at least 0.5 rad/s for 2.5 s): one short slide in its direction found
  it, so the slide hand's lesson ("slide it into the ring") was never needed (owner's play test).
  Now the help acts only on the last fifth of the way. A smoke step that measures a help must
  place a thing that keeps still (the dragonfly and the turtle wander out of a 4° zone) and
  restrict `_visible` to it, or other finds on the way change the counters.
- **"One new thing at a time" must be tied to a reason that is on screen, not to "unlearned".**
  Holding every new hand while *any* shown skill is unlearned would starve the game for good (a
  skill shown once whose reason never comes back). The coach's focus is a shown, unlearned skill
  whose reason is wanted this very moment and can be drawn; the box opened or the button pressed,
  the next thing gets its hand. Its consequence is deliberate: a glowing new button is taught too,
  so a food wish that comes meanwhile waits for its hand until the button is pressed (the bubble
  still shows the food, and a tap on it is "show me", which is never held back).

## The binoculars' handling and first looks (#138, #136, December 2026)

- **"Slow" was not lag.** The slide was already one to one (fov / height radians a pixel) with a
  60 ms camera ease; what felt slow is the glass's 13°: a whole screen of sliding turns 17°, the park
  is 150° wide, and a slide stopped dead where the finger let go (400 px ≈ 7°, measured). A glide
  after a flick and a tap that turns there fixed it without breaking "the spot stays under the finger".
- **`Sights.all()` makes new entries on every call.** Holding one across a refresh (the thing that shows
  itself, a pull, a turn) lost it four times a second (`list.includes(old)` was false). Look it up
  again by `id` when the list is rebuilt.
- **`el.style.display = ''` falls back to the stylesheet**, which said `display: none`: the comet was
  "shown" and invisible. Set `'block'`.
- **A flick in a test is a synthetic path in one page task.** Pointer events dispatched with busy waits
  of 15 ms between them (no frame in between) carry their own `timeStamp`s, so the flick's speed is the
  same on every machine; the game reads speed from `e.timeStamp`, never from when a frame handled it
  (at 4 fps every move would look 250 ms apart and no flick would glide).
- **At `fast=8` the glide has run before the test reads it.** Record the moment in the game's own call
  (wrap `lookout.release` once) instead of sampling after the gesture.
- In an upright phone viewport (412×860, `?try=` park) `game.time` did not advance at all (not looked
  into; probably the "turn it sideways" rule): look at upright layouts on an upright tablet (768×1024).

## Recorded voice (#140, December 2026)

- **Piper is not the same twice.** It adds noise on purpose (`noise_scale`, `noise_w`), so every take of a line is a
  little different, and some come out mumbled: of 180 first takes in English, Whisper heard "Look! Tyrannosaurus rex
  is growing!" as "Knock to when the saurus…", "Cheese!" as "Geez!", "three!" as "It's free", while three fresh takes
  of each were heard right. Picking the worst 5 of 180 and re-rendering them looked like "the batch is broken"; it
  was selection. The tool now listens to each new clip and records a misheard one again (up to 3 takes, the best
  kept: `retake` in tools/make-voice.py). The clip keeps its name (same text, voice and settings).
- **Whisper makes things up for a word with no room round it.** Unpadded, a trimmed one-word clip ("Ammonite") came
  back as "Have a nice day and good night." The scorer pads 0.6 s of silence on both sides. Still, single rare words
  (Plesiosaur, Pteranodon, Gallimimus, Snail) are hard for it whatever the voice does: a name it does not hear is
  not proof the voice is wrong. Look at Piper's phonemes (`voice.phonemize(text)`) before respelling.
- **Respellings for device voices are not for Piper.** Hyphenated respellings ("Am-mo-nite", "Ter-ran-o-don") often
  scored better with Whisper but put a stress on every syllable (`ˈamˈəʊnˈaɪt`): choppy. Kept the real name when its
  phonemes are right (Ammonite, Pteranodon, Archaeopteryx, Compsognathus); English `PRONOUNCE` only swaps
  Pachycephalosaurus (the real name flows, the respelling does not) and Deinosuchus ("DAY-nuh-such-us" as written).
  Ig-wah-no-don and Para-saw-rolo-fus stay: the real names come out wrong (`ˈɪɡjuːˌanɒdən`).
- **One clip per distinct text, looked up by the text.** The callers did not change: `say(text)` looks the text up,
  and a line nobody recorded falls back to the device voice instead of failing. The guard is the list
  (tools/voice-lines.mjs, checked by `npm run check`) plus the full smoke recording every text the game really says.
- **A 404 is a console error in Chromium**, and the smoke tests fail on console errors: the game only fetches the
  manifest of a language whose voice is chosen in voices.json (a fetched-but-missing Dutch manifest broke nothing
  for players but would have failed every Dutch test step).
- **A decoded clip is ~50 times its MP3** (48 kHz float in the audio context vs 4 kB/s): decoding all 180 up front
  would hold ~100 MB on an old tablet. The MP3 bytes are kept (2 MB); only the last 16 decoded clips are.
- **MP3, not Ogg Opus:** older Safari cannot decode Opus. Mono 22.05 kHz at 32 kbit/s (MPEG-2 layer III), from
  lameenc in Python (no ffmpeg needed for the tool).
- **On the first visit the service worker is not in charge yet** (it takes the page with `clients.claim()` after
  installing): what the page fetched before that is not kept. `speech.warm()` waits for `controllerchange` and asks
  for voices.json and the manifest again, then the clips. Checked headless by registering sw.js on localhost by hand,
  warming, going offline and reloading: the clip played from the cache.

- **A fresh review found what the voice's own tests could not** (21 Dec 2026). (1) "Ask again once the service
  worker is in charge" only ran when the worker was *not yet* in charge, but on ordinary wifi it already is three
  seconds after the start: the voice list and the manifest were never kept, so a second visit offline had no voice
  at all (in Dutch on a tablet without a Dutch voice: silence). Now both are in sw.js's install list and are asked
  again anyway; a clip said before the worker took charge is asked again too. (2) A clip that loaded too late was
  dropped without a fallback: on a slow connection three lines in four were silent. Now the device voice says it
  after LATE. (3) A language switch did not stop a playing line. (4) Old recordings stayed in the cache: speech.js
  trims clips its manifest no longer names. Lesson: a fallback that only covers the *error* path misses the
  *slow* path; and a "first visit" test must make the worker take charge as fast as the real network does.

## Reordering the gift ladder (#143, #144, December 2026)

- **A reorder is safe because nothing stores a rung.** `save.unlocked` is a set of ids (in the order they came),
  `_nextUnlock` takes the first id not in it, and a box's price goes by `save.rewards` (how many boxes), not by which id
  is in it. The one rung assumption hid in a constant: `UNLOCK_ORDER.slice(0, 24)` meant "the ladder as it was before
  `allDone`", which a reorder silently changes. Such a list must be written out and frozen (`FIRST_LADDER`). Grep for
  `slice(`, `indexOf` and `[n]` on an ordered list before reordering it.
- **A reorder reaches old parks in one go.** A mid-game park lacked exactly the toys that moved forward, so the new
  order would have handed it four toys one box after another. Simulate "the next ten boxes for a park that stopped at
  rung k" for several k before deciding (the design is in the #143 work); a three-line rule (`_nextUnlock`: never a
  third toy in a row) fixed it for every park without a migration.
- **The issue drafts' numbers were from older runs.** "Three and a half hours without a toy" came from the 45-gift
  run (box 36 at 262 min); measured on the 60-gift game it was 2¾ h. "Stuck with 16 species" is off by one (a nest is
  due only while a species is missing: 16 fit). Re-measure before quoting.
- **`pace.mjs` prints only at the end**: a 600-minute run takes about an hour of wall time, and a server that dies in
  between loses it all. Start the server as a background task of its own, not with `nohup … &` inside a shell call
  (that one was gone after the call ended).
- **A later baby grows at `BABY_RATE`** (0.5 from the fourth on): `xp = 19; reward(a, 'test', 1, 0)` leaves the fourth
  at 19.5, still a baby. Start a test's "one more point" just under the line (19.95).

## A fallback that returns the first choice is often the blocked one (December 2026)

`standBeside` (favourites.js) tried six sides of a favourite thing and, when none was free, fell back to the
first one: for a thing near the fence with a nest on its one open side that *is* the nest, so the dinosaur
walked into it (the #126 smoke step failed now and then, depending on where the decoration had been put).
A seeded repro (move the thing and the dinosaur to 40 random places, put a nest on its spot, ask again) found
it 11 times in 40; adding a free spot pulled in from the fence and the two sides in front of the thing as last
choices made it 0 in 120. Lesson: when a step depends on where something random landed, write the 40-layout
repro first: one failing run in the suite is a symptom, the repro gives the rate and proves the fix.
A later run found a third layout (a big dinosaur in a small park, every side taken): now a side blocked only by
decorations is still used as before (they never move), but a nest, a box, the seesaw or a trampoline on every side
means no visit now; it tries again later.

## Touching, after the play test with parents (#130–#132, December 2026)

- **The drag out of the pocket worked in Chromium, mouse and touch alike** (CDP touch events through the browser's own
  hit testing, a small and a big park). What failed for the parents was what came after: food let go beside the
  dinosaur (not within 0.9 m of its body, which on a tablet is a few pixels for a baby at the back) lay on the grass,
  and food found on the grass ended the wish silently. Measure "near" on the screen, relative to how big the dinosaur
  looks (`Game._feedTarget`), and let the one wishing for it pay when it eats food he put down (`Food.putAt`).
- **Follow a drag on the window, not on the button it started on.** A pocket that redraws mid-drag (a wish, the screen
  turning) took the button, its listeners and its pointer capture with it, and the ghost stayed on the screen forever.
  `Hud._endDrag` also puts the food down where the finger last was when a browser cancels the pointer once the picture
  is out over the park (an older touch browser starts a pan), and a non-passive `touchmove` on the pocket stops the pan.
  Not proven on the real tablet: these are the likely ways a drag dies there, none could be seen here.
- **Time a finger on the wall clock as well as the game clock.** The game clock is capped at 50 ms a frame, so on a
  tablet at 10 fps it runs at half speed and "0.32 s before a stroke counts" was 0.64 s. `Game._stroking` takes
  whichever comes first.
- **A tap is a pat when it follows a touch.** Counting every tap as a cuddle would turn a toddler's tap-tap-tap of hellos
  into tricks under the finger (spin, hop: the dinosaur "moved a lot"); a tap within 1.6 s of the last touch on it, or on
  one that wishes for a cuddle, is a nuzzle instead, and pats and strokes fill one meter on the dinosaur (`Actor.cuddle`),
  shared by the park and the close-up, so a stroke in one and pats in the other add up.
- **Stopping at the source is simpler than stopping in the mover.** A held dinosaur (`Actor.stillT`) is not stopped
  every frame in `_move`; instead the things that start it walking by itself (its own `think`, a wish walk, a game
  of their own, following another finger on the ground, a ground tap's "come and look") ask `underFinger` first. Toys
  he brings still call it: that is him asking.
- **Test aims must be taken in the page, at the moment of the touch.** The camera drifts (zoom-follow) and dinosaurs
  walk between a `page.evaluate` that aims and a CDP touch that lands, so a "drop on it" landed on the T. rex beside it.
  Freeze the others and place the target in the open before aiming.
- **A critic's "rewarded for the wrong thing" fix can cost the pace a lot.** Taking the tap's free-play star away while
  a dinosaur wishes for something else (a critic saw a tap on a ball-wisher pay) moved the first star from 0.16 to up
  to 1.7 minutes and the casual child's second dinosaur from 2.8–4.5 to 6.2–11.1 minutes in `tools/pace.mjs 30 2`:
  a new game's baby almost always has a wish open. The tap now shows the wish instead of a trick and keeps its star;
  whether it should is a question for the owner. Run pace on main and on the branch the same day: the table in
  game-loop.md is from an older game.

## Steps that pass in a worktree and fail in the full suite (December 2026, play test 3 merges)

Five merges in a row passed their own modules and failed in the full suite. Every failure was a step that
assumed one layout or one exact number, where the full suite's long-lived page has another:
- **the species in the main page varies** (a T. rex at its roar rock, an Ankylosaurus in its mud): a step about
  "the spot beside its thing" must know things it stands on (`standOn`, up to 0.45 m from the middle);
- **a moving sight** (the dragonfly) is gone by the time a step waits for it to be found "again";
- **a first find always pays its star**, so a glide can pay two; "no second star" means "no more than before";
- **a star too many fills the meter, and a gift box blocks the close-up** two steps later: a failure there is
  usually an earlier step's extra star (open the box first);
- **a stroked dinosaur holds still 1.5 s** (#132) and joins no game: a test's calm-down must clear `stillT`;
- **a timer counted from a touch inside a sheet** that is opened from outside it closed the sheet at once on a
  page older than a minute (a real bug only the long suite page showed).
Lesson: a new module's steps should start from a known layout (place the dinosaur, clear the park) and compare
with the state before them, not with absolute numbers; and a long page is a test condition of its own.

## A test stub that never finishes what the game starts (21 Dec 2026)

- The coach module's `calm` replaced the grow-up with a stub (`_grow = a => a.growing = false`) that never raises the
  stage. Once a baby's xp passed the threshold (care in earlier steps adds xp), the game's "a show a reload cut off
  comes again" check (#40) set `growing` again every second, and a growing dinosaur has no bubble and no new wish.
  Steps then failed at random in the full suite only (where the timing differs), never alone. Fix: `calm` puts xp
  back at the start of the stage. Lesson: when a test stubs out the end of something, also take away its cause.
- A countdown read by a test (the Pteranodon's `wait` until its next visit) is already a few seconds lower when a
  loaded page reads it: allow for the time between the event and the read.
- A wish bubble pops in on the next frame and bobs: a spot on the body picked just after the wish started could be
  under the bubble a moment later, and the bubble takes the finger first. The touch module, whose steps are about the
  body, turns bubble hits off.

## Four small fixes from the hints review (#145–#148, 21 Dec 2026)

- **A picture made from the mesh can still not match it** (#147). The pocket picture is a snapshot of the ball's own
  mesh, yet a child could not match the two: the ball's six gores (colour, white, colour, …) were vertex colours on an
  icosphere, so they blurred, and from any one side it shows half of them, which half depending on how it rolled. Now
  both balls are built gore by gore and their pattern goes round twice: every side shows every colour. The smoke step
  rolls the mesh 40 ways and reads the picture's pixels.
- **Food it does not eat goes beside the mouth** (#148), and two test lessons came with it. `emoteName` stays set after
  an emote ends (`emote` is what goes null): a recorder that read `emoteName === 'shakeNo'` counted the frames after
  the shake too, when the dinosaur had turned away. And a dinosaur whose idle wait (0.75 s) was shorter than the food's
  fall and bounces (about 1.2 s) went wandering first and came back to say no from behind the food; at `fast=8` a
  frame is 0.4 s of game time, so that happened every other run. It now waits for food dropping in for it.
- **"Outside the skin" is not "seen"** (#145): the baby Triceratops's bow passed check-outfits and was still hidden
  behind the frill. Sliding along the neck could not help (the frill covers all of it), so frilled species wear neck
  pieces as a bib under the throat. The first try, a whole ring round the head there, read as a headband; only the
  lower arc reads as a strap.

## The second review of the hints (#142, 21 Dec 2026)

A fresh reviewer found four ways a needed hand never came, none visible in the play test or the suite:
- **A rule that holds things back needs a time limit.** "One new thing at a time" let any skill shown once hold back
  every new thing for as long as its reason lasted: a pile lies 150 s, a waiting nest minutes. Now a chore that clears
  by itself never holds, and one thing holds another at most 25 s (`HOLD`, counted per holder).
- **A per-visit cap needs a definition of "visit".** The 15-shows cap only reset on a reload; a tablet stays open for
  days. Now the page back after ten minutes hidden is a new visit (`coach.newVisit`).
- **Every tool in the hand needs its "rub here" hand**: the brush had one, the sponge not.
- **"Idle" is the wrong clock for a stuck child**: a child tapping the sleeping park every few seconds never let the
  sun's hand come (it waited for 10 s without a touch). Now, after 20 s of everybody asleep, it comes between taps.
- In a test, a button popping in is not aimable until its CSS animation ends, which runs on *real* time: stepping the
  game 30 s in one evaluate is 30 ms of real time. Wait for the `arrive` class to go first.

## Toys carried like decorations (#127, 21 Dec 2026)

- **Check what is saved before planning a migration.** The plan for #127 assumed placed toys were in the save; they never
  were (`Items.clear` at night and on a trip, nothing in `save.js`). So moving and putting away toys needed no new save
  version, and "a put-away toy must come back" is true by construction: the toy pocket lists every owned toy.
- **A gesture that begins as a tap starts with the tap's answer.** A toy, like a decoration, answers the finger on the way
  down (a beat, sand, a push), before anyone knows a drag follows. So a drag on the drum makes the dinosaurs near it dance
  and can pay, as a tap does; what must pay nothing is the *move*. The landing had to be made quiet for that: a drum
  that lands plays a beat (and pays), which is right from the pocket and wrong when he only moved it (`Drum.quiet`). The
  smoke module counts pays and dances from the moment after the pointer-down.
- **A held thing must stop being a thing in the park.** Picked, called, ridden, an obstacle, sent home by the cap: each
  system asks its own question (`landed`, `phase`, `G.obstacles`, `_inUse`). The cheap way to answer all of them was to
  make a held toy look as if it were still dropping in (`landed` false / `phase` 'drop'), take its circles out of
  `G.obstacles`, and skip its own `update` (Items calls `_hold` instead).

## The director and owned timers (#78, #80, 21 Dec 2026)

- **State-derived logic undoes test hacks.** Several smoke steps "put a waiting present aside" with
  `game.present = null` and left `here.pending` in the save. While moments were started only by events (a star
  landing), nothing noticed. The director looks at the save every half second, saw a box owed and landed it again
  in the middle of the ouch steps (the close-up was then refused). The game was right; the steps now also
  `game.director.hold(1e9)`. Rule: a test that hides state must hide it from everything that derives from it, or
  change the state for real (`_presentAway()` and clear `here.pending`).
- **Cancelling must reach the timers of the current step.** `Game.step` takes the due timers out of the list before
  running them, so a `cancel(owner)` from one of them first missed a later one due in the same step. The new smoke
  step caught it at once (a timer cancelled by the one before it still ran). `cancel` now also marks `_due`.
- **Keep the old blockers when centralising.** Every kind in `STAGE` was given exactly the facts its old test had
  (the table step in `tools/smoke-director.mjs` pins them); only one was added on purpose (moments wait under the
  album). Unifying them all would have changed when rain, piles or games may start, and that is a design decision,
  not a refactor.
- **Polling changes the pace, not only the order.** The review of the director: moments started by events came
  "just after a kind act" by accident; polled, they come the moment the stage is free, which can be while he carries
  food or right after another moment (a nest sent elsewhere, then a box 0.5 s later). Polling needs its own pause
  and must name what a child is in the middle of (`held`, `playing`), not only the big scenes.
- **Two clocks need a hand-over.** With the landing on game time and the picture on the wall clock, a slow tablet
  (game time runs slower below 20 fps) showed a second with no box anywhere. The picture now waits for the game.
- **Two servers on one port.** A helper had a baseline copy of the site served on the port I picked; my server died
  with EADDRINUSE and my first quick smoke silently tested the wrong code. Check that the server serves the new file
  (`curl -s -o /dev/null -w "%{http_code}" …/src/engine/director.js`) before trusting a run.

## The first nightly on the deterministic suite (22 Dec 2026)

The nightly run after #60 failed four steps (three causes) that passed every time here, also at CPU=4. Three were one
mistake in the tests; the fourth was a real, small game bug.

- **No frame is promised between two `evaluate` calls.** CI runs real Chrome on a slower machine; there a second
  evaluate can arrive before the page drew a frame, so nothing the game does *in a step* has happened yet:
  - the drum: the dinosaurs were moved away from it, then it was tapped – but a touch picks dinosaurs by their bones,
    and bones move only in a step, so a dinosaur still stood (for the touch) in front of the drum;
  - the food picture: the fern taken back is `gone` but leaves `items.foods` only in the next step, so
    `foods.length === 1` counted it;
  - the binoculars: the camera eases to where he stands as they come up; an aim computed from the camera of a
    moment ago rested the glass on the snail next to the geyser.
  Rule: after a test moves something, `await advance(page, 0.2)` before a touch depends on it; count what is *not
  gone*, not a list's length; a check that needs the game to answer a touch waits for the answer (`gameWait`), it
  does not read straight after the click; and something the test must keep doing while the game runs (holding the
  glass on a target) goes in `game.every(fn)`, not in one evaluate. Print the values a check reads, so a nightly
  failure explains itself (the old food step printed nothing).
- **A fix for one kind of a thing must reach its siblings.** #126 taught standBeside to avoid a nest or a gift box,
  but the log and the tent choose their spot with their own code: a Parasaurolophus still walked into a nest at the
  near end of its log. The shared check is now `passingOf` in dino/favourites.js; a new spot rule must use it.
- **A big dinosaur's head is in front of what stands below it.** The full run before this push: the drum in the middle
  could not be grabbed, because the grown Brachiosaurus stood behind it with its head out over it (the game rightly
  gives that touch to the dinosaur). A step that touches a small thing first sends the others to the back corners
  (`__ta.only`), as the step before it already did; `__ta.covered(t)` now says in a failure line what took the touch.

## A hold that measured itself with two clocks (23 Dec 2026)

The new hold ring (engine/screen.js holdToAct) first timed the press with `performance.now()` at pointerdown and the
frame's own timestamp (the argument requestAnimationFrame passes) after that. In a real browser they agree; on the
smoke test's main page an earlier step moves `performance.now()` ahead (the double-tap steps fake the clock), so the
ring's progress came out negative and it never filled – only the release (which measures with `performance.now()`)
still fired it. Rule: measure a duration with one clock at both ends; in this game that is `performance.now()` (the
tests may shift it, and everything reads the same shifted clock). And headless Chrome takes about 0.8 s to leave full
screen once asked: a step that checks "off while the finger is still down" waits for it instead of a fixed pause.

## Holiday gifts: a new box needs a new kind (24 Dec 2026)

- **What an older copy does with the save matters as much as what this one does.** The first holiday box was
  `{ kind: 'gift', id: 'santahat' }`, like a favourite thing. The review asked what a copy of the game from before
  holidays (still cached offline on a tablet) makes of it: its sanitiser keeps a gift's `id` only for a favourite thing,
  so the box became an ordinary gift box: a free ladder rung, or, with everything unlocked, stars "back" that were never
  paid. A box of its own kind (`'holiday'`) is dropped whole by an older copy, and the rule "missed things come again"
  covers the rest. Ask this for every new thing in `pending`.
- **`keepUnknown` keeps what the sanitiser does not name.** A new optional field the sanitiser checks (and leaves out when
  it is wrong) must go into `SKIP`, or a broken value comes straight back as an "unknown field from a newer game". The
  smoke step that feeds it a broken `holT` caught it.
- **A step that checks that nothing happened must first check that something could have.** `_checkMeter()` returns at
  once while the director holds the stage, so "no box before 2.5 minutes" would pass on a busy stage too: the step now
  asserts `director.why('moment') === ''` before each such call.
- **Automation is a date of its own.** Holidays follow the real date, and nightlies run on real dates, so a surprise box
  could land in any test during a holiday week. `today()` is null on test pages (`?seed`, `?fixed`, `navigator.webdriver`)
  unless `?date=` names a day; the pace tool and the monkey are covered by `navigator.webdriver` too.

- **Nightly 24 Dec 2026 (on 683767f): two CI-speed races, no game bug.** (1) "four places on a phone" waited a fixed
  1.2 s of wall clock for the fourth window's pop-in and measured it mid-bounce (86 px, 15 px to the left): it now waits
  until no window runs a finite animation (`getAnimations({ subtree: true })`, endless beckoning ignored). (2) A fresh
  phone context's `goto` ran past Playwright's default 30 s on a busy runner and ended the story section: that goto has
  90 s now. A wait on a page animation waits for the animation, not for a number of milliseconds.

## A holiday calendar for a whole year (24 Dec 2026)

- **Overlapping windows are the normal case, not an edge case.** With 20 holidays, three can be on at once (early May:
  Liberation Day, Ascension, Mother's Day; Divali and Halloween). "The first holiday whose window holds today" starved
  the later rows. The owner wanted no two at once, so every day has one owner (its own day and the next first, then the
  nearer day, coming before over, same-day ties take turns), measured over 35 years before choosing: a plain "nearest
  day" rule left Liberation Day a single day in 8 years and Pentecost none in 2035; Luilak, a day before Pentecost, now
  rides with Pentecost instead of taking its days.
- **Check the year, not the day.** The smoke test plays every day of 2027 and asserts all 26 things arrive, one a day.
  That catches a window too narrow to ever win against its neighbours, which a test of single dates does not.
- **Moving feasts:** the Islamic feasts follow the mean lunar year (354.367 days) from one known date and land within a
  day of the published Umm al-Qura dates up to 2035 (and twice in 2033). Divali does not: which new moon it is depends on
  the Hindu leap month, so it is a table of published dates to 2035 with a new-moon fallback. A day off does not matter
  with a window of several days; `check-outfits` checks every holiday has a proper day each year to 2040.
- **A vertex-coloured plane blurs stripes**: the Dutch flag came out pink and lilac. Hard colour edges need their own
  vertices (three planes here). And a lathe for a clog was harder to bend right than a deformed sphere with a flat sole.
- **A hat builder takes no arguments of its own** (review): `applyOutfit` calls every hat as `HATS[id](headFit(…))`, so
  `beanie(colours = …)` got the head's fit as its colours and the ladder beanie came out white, while its pocket
  picture (built bare) stayed red and check-outfits (which measured only shape, building hats bare) passed. Shared
  bodies go in a plain function (`knitHat`). check-outfits now also puts every hat and neck piece on through
  `applyOutfit` and fails on any three.js warning while building.
- **A squabble that never met** (full suite, 24 Dec 2026): "a touch makes peace" failed with "over before a touch;
  phases seen: meet". The squabble gives the walker 12 s to reach its spot nose to nose; measured, a grown Stegosaurus by
  a fence first turns round and circles the spot and takes up to 8.25 s of game time, so a crowded park or a loaded
  machine runs out. In the game nothing bad happened (the squabble simply did not start), but the margin was thin:
  now, when time runs out and they are within reach (`dist + 0.8`), it begins anyway. The two smoke steps put the pair
  in the open middle of the park, facing each other (`tiffPlace`), instead of wherever the first one happened to stand.

## Food nobody eats, food that is not food (#155, #156, 24 Dec 2026)

- **A wrong try must leave nothing behind.** A parent gave meat to the only dinosaur, a plant eater; the "no" was fun,
  but the meat then lay beside its mouth and every touch near it picked it up again. Now a little bird takes food nobody
  awake here eats (about 3 s after the "no", after 15 s, or when touched). Asleep meat eaters do not count: the
  reviewer showed a napping T. rex left the very same trap in place, and food is never scarce.
- **Hearts mean "you did it".** The first version of the treat sniff (#156) let a dinosaur with an open hungry wish go
  and sniff the oliebollen with hearts: that reads as "fed". Anything that shows hearts by itself must skip a
  dinosaur with a wish, and must take only a *free* one (idle or sitting): pulling one that walks to food, to ask for
  a plaster or to a whistle away from it breaks a promise the game just made.
- **Things that fly in come from off the screen.** Fixed points beside the food were on screen at some window shapes:
  the bird popped up and vanished mid-air. Pick start and end by projecting through the camera.
- **A smoke step's name is a claim.** The touch step said "the only dinosaur here" on a page with a T. rex frozen at
  the back (frozen is still there for the game). Name the step for what the page really is.
- **A wall-clock wait between two inputs races a slow frame** (full suite at CPU=4, 24 Dec 2026): the long-press step
  pressed the gear, waited 400 ms and then slid the mouse away to check that a slide lets go. One frame took over a
  second, so the 1.3 s ring was already full when the slide arrived, and the page opened. When a step needs two inputs
  "close together", send both in one `evaluate`: no frame can run between them.

## Four more species after the first ten (26 Dec 2026)

- **Build from the closest cousin, then change the silhouette first.** Each of the four is a copy of one of the
  first eight (Allosaurus ← T. rex, Styracosaurus ← Triceratops, Diplodocus ← Brachiosaurus, Corythosaurus ←
  Parasaurolophus) with one shape change that reads from across the park (blunt brow horns and long arms, a ring of
  frill spikes, a level neck and a whip tail, a round helmet crest), and a colour no cousin has. Looked at in the
  14-species lineup (`dev/lab.html?grid=1&cols=7&game=1`, stage 0 and 2) before anything else.
- **A clap needs the arms raised into view.** Free arms that only swing inward meet at the belly, hidden behind it
  from the game camera; raised too far they go into the chest. `CLAP` in model.js (raise ~1.65 rad, a bent elbow) plus a
  small forward lean is what showed both hands meeting in front of the chest. With the head tipped up for the clap the
  teeth dominated the face: keep the head level in a happy trick of a meat-eater.
- **`bodyR` is not the belly.** Standing "flank against the stump" at stump radius + bodyR·scale·1.1 left a 10 cm gap
  (measured: the nearest skin vertex to the stump's axis); 0.95 touches. Measure contact on the posed mesh, not on
  the spec's numbers.
- **Flat-shaded lumps read as rocks.** The blossom crown built from the hedge's lumpy icosahedron (`LEAFY`, normals per
  face) looked like pink boulders; a `SphereGeometry` goes through `GeoBuf.add` with its smooth normals and reads as a
  soft cloud of blossom. Small things on a heap must sit at the heap's real height (a piecewise height from the
  mound's rings): the first leaves were buried inside the leaf pile.
- **Tools that default to the main checkout's server.** `tools/pace.mjs` (and `node tools/smoke-*.mjs`) talk to
  `BASE` (8123 by default): in a worktree with its own server, pass `BASE=http://localhost:<port>` or the run measures
  the other checkout (pace prints a note when the species counts differ). `make-voice.mjs` for two languages ran
  longer than a ten-minute foreground timeout (Whisper listens to every new clip): run it in the background, one
  `--lang` at a time; clips already written are kept, only the manifest is written at the end.
- **Whisper hears "Allosaurus" as "Hallo Zaurus" in Dutch** (score 0.5–0.56, kept): that is close to how a Dutch
  speaker says it; no respelling needed.
- **A pose that lasts a tenth of a second can be skipped.** The clap's hands first met only while `clapIn` was on
  for 0.12 s: a slow frame (software WebGL, `fast=4`, an old tablet) stepped over it and the hands never met; a test
  sampling the page every 40 ms caught it only sometimes (it passed, then failed). Shape short beats as ramps in and
  out, and measure a pose on a model of its own stepped at 1/60 s (as smoke-species2 does for the thumb spikes), not by
  sampling the live page. Same for walks in a test: a friend frozen as a statue (`idleFor = 1e4`) on the straight
  line makes a favourite visit give up after 16 s, by design; start the visitor near its thing.

## The second five sights (26 Dec 2026)

- **A "stopped once" flag that is also a countdown**: the Gallimimus stop (`Gm.stop`: −1 not yet, > 0 counting down)
  ended below 0, so `stop < 0 && in the lane` started it again: from their first run on they stood in the lane for
  good (since #109; nobody noticed, they were simply always there). A deterministic step size (`?fixed=1`) made it
  visible as a herd that never left. Clamp such a countdown at 0 (`Math.max(0, stop - dt)`) and keep −1 for "not yet".
- **Flat wings from the side are a line.** A glider seen from the park (camera 5 m up, the animal 2–4 m up, 20 m off)
  shows its wings edge-on. Banking it towards the camera (`up` = world up + the way to the camera, made square to the
  heading) shows all four wings of the Microraptor; the Rhamphorhynchus' flapping does the same job.
- **Two sea animals in one line of sight** overlap even 10 m apart in depth (the plesiosaur in front of the Mosasaurus'
  splash, every run with `seed=1`): keep them apart by their angle from the camera (`Sights._apart`), not by distance.
- **Screenshots of a moment**: `game.advanceUntil(cond)` with the aim in `game.every`, then `game.fast = 0` freezes the
  game while the page still draws, so the picture shows the moment the condition held (the scratch script reopened
  the binoculars when the long wait had put them down by themselves).

## The longer ladder's second wave (26 Dec 2026)

- **Stripes on a vertex-coloured cylinder or cone smear** when the colour is picked from the vertex position (a
  CylinderGeometry has rows only at its ends, so bands by height come out as one colour or a gradient). Bands round a
  tower: stack one open cylinder per band (the lighthouse, the carousel pole). Wedges round it: colour by face, not by
  angle: in a non-indexed CylinderGeometry/ConeGeometry the side comes first, 6 vertices per segment, so
  `Math.floor(i / 6) % 2` alternates per wedge and `i >= radial * 6` are the caps (the carousel roof and stage).
- **`GeoBuf.add`'s colour function runs per vertex**: a counter inside it (`() => C[k++ % n]`) gives every corner of a
  ball another colour. Pick the colour before the call. And a two-layer heap coloured `k % 6` with k counted per ball
  showed only the even colours on top.
- **Hidden in a ball pit is just `hopY` below the ground**: the grass and the ball heap cover the model, no clipping
  needed (sink it by its whole height and a bit: a Stegosaurus' plates stick out of 1.05 × its height).
- **A tap during a scripted moment may run before the moment starts**: the test's tap on the ball pit came after the
  little one was already in (it had arrived in that second), set the tickle, and the "under" phase never showed. Steps
  that tap a toy should tap only when nobody is on the way or in it, and the step code must not drop back to an
  earlier phase once a later one began (`!D.up && …`).

## The third wave and the volcano island (27 Dec 2026)

- **A skirt round the hips is a skinned sheet, not a ring**: the tutu is built like the cape (`anchors.body.at(s, th,
  lift)` rows, skinned to the body's own bones), so it bends with the hips and opens where `clearance` says (the slit for
  plates or a sail, the lift over low armour). Two things went wrong first: the side spikes of an Ankylosaurus lifted
  the sides by a step, which tore the skirt into a hoop (make the extra lift smooth across the sides,
  `smoothstep(|sin th|, 0.5, 0.85)`), and a radius from the body's width made it a giant ring on the wide ones (use the
  smaller of half the width-plus-height and the height: `min((w + ht) / 2, (ht + hb) * 0.55)`). On the Triceratops,
  Styracosaurus and Ankylosaurus it still stands up like a ruff more than it hangs: their hips are wide and low.
- **Big goggles hit the eye-rise limit on the Velociraptor first** (`check-outfits`: glasses rise at most 1.1 eye radii
  over the skull): its eyes sit right under a flat skull. Make the lens a little lower (1.22 eye radii tall, not 1.4) and
  the frame thinner; the T. rex and the long-necks still read them as goggles. A strap round the head disappears into the
  cheeks (the skin bulges out past `hatAt`'s width there): only a short stub behind each lens shows, at
  `h.w + 0.4 r` out from the head axis, starting at the lens's back edge taken through the group's own matrix
  (`grp.updateMatrix()` first, or `applyMatrix4` gives the old place).
- **The volcano is seen through the binoculars and in the window, not in the overview**: the tablet camera looks 18° down
  and the phone's 36°, so the horizon is never in frame and a volcano 50 m off shows only its foot top right. A place
  that is "about" a far thing must also show it in its window painting (`icons.theme`, `T.volcanoAt` draws the big one).
- **A nearer far thing can swallow the sights that walk the far ridge**: `world.blocked` tests only the near scenery,
  not `world.far`, so the binoculars count a long-neck behind the volcano as found. The ridge runs x −58…8 at z −55; a
  volcano at x 20 (foot 28 m wide) covered its end. The island's volcano stands at x 38 now (its foot, 28 m round, clear of where the Gallimimus run); anything new put far away
  must keep clear of the ridge (`RIDGE` in sights.js) and the sea's sights.
- **Tests**: the third wave has its own full-suite section, `gifts3` (`tools/smoke-gifts3.mjs`: the three outfits on
  every species and stage, the tutu skinned and staying round the hips, both decorations' taps, the ladder's order); the
  island and six windows on 844×390 and 667×375 phones are steps 6–8 of `places`. A loop of taps inside one `evaluate`
  must `await game.advanceUntil(…)` (it is async): without the await no game time passes between the taps.

## Review of the longer ladder (26 Dec 2026)

- **A guard has to sit on every way in.** `fromNewer` guarded the stored save only; a transfer link or a file from a
  newer game went through `fromNum`, which turns an unknown number into nothing, and the park was saved over without
  the new dinosaur, place or gift. Now `fromList` refuses a number past `LINK_IDS` (or a place past `AREA_IDS`), and
  the file import runs `fromNewer`. When adding a "newer game" rule, list the ways a save comes in (storage, link,
  file, the replaced-park swap) and test each.
- **Two filters drop the unknown, not one.** A decoration this copy cannot build was skipped by `Decor.load` *and*
  filtered out before that by `game.js` ("owned" only). The first test of the fix still failed because of the second.
- **Copies already out cannot be fixed.** Old cached copies keep their old rules: what they drop is gone. That is
  why every guard must ship before the first content it protects, as `SAVE_VERSION` 7 did for species.
- **Write the review's combinations into the tests**: outfits × 14 species × stages are in `check-outfits` and
  `smoke-gifts`; a newer link, a newer place and an unknown decoration are now in `save-compat` and `smoke-places`.
- **A helper used for one thing is used for many.** `Items.clearSpot` places toys, but also a dinosaur's landing spot off
  the seesaw, food, sticks and puddles. Making it keep off the standing toys broke the sprinkler run-through and the
  seesaw landing until it became opt-in (`toys = true`, only when a toy itself is put down). Grep every caller before
  widening a shared helper.
- **Check a flaky step on the old code before blaming the change.** The sprinkler's second spray and the bowling charge
  failed in some runs with the fix and without it (#161). Two runs of the old code side by side settled it in 3 minutes.
- **A spot to walk to must be reachable.** The bowling charge failed in some runs: the spot behind the pins could be
  against the rocket or the slide, the dinosaur pushed against it for 12 s and gave up (#161). Logging the walker's path
  every step showed it at once. `_approach` now turns round the toy to a clear spot (pins and ball pit). Asking again
  every 1.5 s (tried first) did not help and made the carried pins fall over: removed.
- **A test tap goes where the finger goes.** The sprinkler's second spray "failed" because a dinosaur standing in front of
  it took the tap, as it would for a child. The step now moves that one aside, still in reach.

## Two more species: the second wave (27 Dec 2026)

- **A dinosaur with big claws must never hold them up at you.** The Therizinosaurus' first tummy scratch raised its arms
  with the claws pointing up: monster claws. Arms held straight out read as a zombie; its first paw (arm high) read as
  a threat or a wave. Only low poses work: the claws resting on its own lower tummy, the paw out to the side at hip
  height, and at its fruit tree one arm up beside its face (side-on, its claw at the fruit). smoke-species4 measures
  the hands below three quarters of the head's height in the tummy scratch, at every age.
- **What breaks "not the Velociraptor": a pot belly, an upright stance and fluff.** Rectangular back plates read as a
  stegosaur; wing feathers on the arms read as white bandages; a dark beak read as a dog's nose; a head plume standing
  up read as llama ears. A row of small pointed tufts, a pale beak and the plume laid back fixed each one.
- **A row of tufts gives the cape a slit.** The cape keeps clear of feathers on the back (`backBumps`), so the
  Therizinosaurus' fluff left it two thin strips, out of sight; check-outfits passed (it checks hats and neck rings,
  not the cape). `low: true` on a feathers row now lets the cape lie over it. Look at the cape, backpack and balloon
  on every new body in the lab (`dev/lab.html?s=<id>&stage=2&outfit=party,glasses,cape`), not only check-outfits.
- **One pick ball for a row steals taps.** A decoration as long as the stepping stones (2.8 m) with one ball round its
  middle would take taps meant for its neighbours. `userData.spots` gives each part its own ball, and the tap hands its
  ray to `Decor.poke` so a poke can tell which part was touched (a spot kept by `pick` itself went stale, #167: see
  "Cosmetic leftovers" below).
- **Respell for the voice by looking at Piper's phonemes, not by ear.** `PiperVoice.phonemize()` in the voice venv
  (`~/.cache/my-dino-voice/venv`) shows that espeak reads "Therizinosaurus" as "the-rizinosaurus" (ð) and the Dutch
  "Dilophosaurus" with a p-h; "Therry-zeenosaurus" and "Dilofosaurus" give the right sounds. English Whisper then heard
  10 of its 11 lines exactly (before, it misheard nearly every one as "The Risinosaurus"); the Dutch scores stay low because Whisper spells "Dilo fo saurus" its own way.
- **A favourite thing's size is set by the biggest who uses it.** The first fruit tree (branch at 1.5 m) was below the
  grown-up Therizinosaurus' mouth: nothing to pull. At 2 m the grown-up gives it a tug (pull 0.18), a baby pulls it all
  the way; the act works out the pull from the mouth's height (`a.mouthPos()`).
- **Review of the third wave (27 Dec 2026): combinations look wrong long before they break.** Nothing trapped the
  child or lost progress; four looks were wrong, each from a rule written before the new thing existed:
  - a pose solved for one shape (`seat` = the sit tipped back to 1.35) lifted the Therizinosaurus' forward-hanging claws
    to its face on the seesaw: a species with a rule ("claws never up at you") needs it checked in every pose channel,
    not only its own tricks (`seat: { arms }` in species.js);
  - "every decoration turns a little to the middle" pointed the fruit tree's branch at the fence on the right half: a
    decoration with a direction says so (`userData.branchIn`, `Decor._turn`);
  - "a grown-up sinks 35 % of its height" put low heads (Stegosaurus, Ankylosaurus) under the balls: sink by the head;
  - a flat decoration (the stepping stones) is not solid, so toys landed on it: `Items._standing` keeps toys off
    `userData.spots`.
  The reviewer's measuring scripts (hand height / head height over every pose channel; head height in the pit for all 16)
  found these in minutes; screenshots alone had passed them.

## Pictures drawn on one hidden canvas can come out stale (#169, 27 Dec 2026)
All item, outfit, decor and dinosaur pictures are rendered one after another on a single offscreen WebGL canvas
(`src/ui/icons.js`, `preserveDrawingBuffer`) and copied out, then cached for the session. On a tablet a render once
silently did nothing, so the copy took the previous picture (the plaster became the toothbrush, in the care tile and
its pocket, for the rest of the session). Rules now: clear before every render, treat a lost context as a failure (a new
renderer next time), and never cache a picture that is empty or has the same pixels as the last different picture
(`look` in `_cached` names what a drawing shows, so a portrait and its silhouette are not mistaken for a stale copy).
A failure is drawn blank (better nothing than the wrong thing) and tried again on the next ask. Checked in the full
suite (section `timers`) and by rendering all 194 pictures without a false alarm.

**Every render that ends up on screen goes through the guard (#183, 30 Dec 2026).** The guard is only as wide as its
key: `snapshot` checks for a stale copy only when `_key` is set, so a game that calls `icons.snapshot` itself (spot the
difference's dinosaurs, the jigsaw's pictures) was unguarded. Set `_key` (a name for what the picture shows) around each
call, check `icons.failed` and retry once, as `_cached` does. A node check can fake the pixels: give each render of the
stub renderer a name that a copy carries and a clear empties, and fill `getImageData` from it, with a well-mixed colour
per name: with neighbouring colours ("render 1", "render 2") spot the difference's hat-size loop saw "no hat" and drew
again, which hid the stale copy the check was meant to catch (the old code passed). An unguarded render that comes
just after another unguarded one is still unseen: the guard compares with the last keyed picture only.

## Cosmetic leftovers: the balloon, the tutu, the hoop, the volcano (#159, #165–#167, 28 Dec 2026)

- **Behind the head, seen from the front, reads as through it** (#159). The balloon's string on a Brachiosaurus was
  never inside the head (0.17 m behind its back), but from the front it disappeared behind the head and came out of
  the top of the umbrella hat. Leaning the string *back* does not help there (from the front, or from the park's camera
  that looks down, it still rises out of the head); leaning it *out* to the side does. A 3D clearance check passed the
  case the owner saw: the check now also looks from the front, for species whose head sits over the knot.
- **State a query leaves behind is a side effect** (#167). `Decor.pick(ray)` was a question ("what is under this
  ray?") that also wrote the answer's ground spot onto the decoration; drags and the garden asked it too, and a nose
  that poked the stones later sang the one stone of an old drag. Pass what an action needs to the action (`poke(it, ray)`).
- **A hard-part flash lights the claws and teeth too** (#166): the dinosaur's mesh had one material for every hard part,
  so the crest dance tinted the claws, the teeth and the inside of the mouth. The hard parts are now two groups
  (meshbuilder.js `DULL`: mouth, teeth, claws, toes, the Iguanodon's thumb, round knobs; model.js `dullMat`), and only
  `hardMat` (horns, spikes, crests, plates, a sail) glows.
- **A skirt on a horizontal body stands up like a ruff** (#166): tiers that flare out along the surface normal stand
  straight up on the back. Lying back along the body on top (half as far out, a third further back) and capping the
  frills' depth at 0.12 × the body's length (a baby's or a Triceratops's hips are big for their length) made it a skirt.
- **A small thing far off needs contrast more than size** (#165): the island's little volcano's first smoke used the far
  volcano's soft sprites; even at full opacity they were a faint haze against the light far mountain behind it. Lit,
  flat-shaded white puffs (round meshes) read at once.

## Four flaky steps, and the clocks behind them (#152, #153, #158, #160; 28 Dec 2026)

- **A minute in the game is a minute of game time, and an undo belongs to what it undoes (#158).** A new button's glow
  went with `setTimeout(calm, 60000)` (the wall clock), while the coach's hand for it lasts 60 s of its own clock (game
  time) and needs the glow to be there. The coach section makes the place tile arrive twice in one page; the first
  arrival's wall-clock minute ran out in the middle of the second one's lesson whenever the section was slow (CPU=4 with
  other suites running), the glow went, the coach dropped the button's hand and the food's came first. A loop of that
  step in one page failed 7 of 17 times; with `G.after(60, calm)` and a token so that only this arrival's minute (or his
  press) takes the glow, the race was gone (14 of 15; the 15th repeat in that one page failed differently: its gift box
  got no hand at all, never seen in the section itself). Rule: a game duration uses `G.after`; a timer that ends a state checks that the
  state is still the one it was set for.
- **A real-time thing is waited for on the wall clock, and is not what the check is about (#160).** The voice steps
  waited for a clip (fetch and decode) with `gameWait`, which steps the game in runs of up to 256 steps between frames:
  the page's thread was busy, the clip missed its 2.5 s (`speech.js` LATE), the device voice took the line, `played`
  never went up, and the 40 game seconds of the wait closed the album by itself (20 s untouched) before its card was read.
  Now `loaded()` (a plain `waitForFunction`) waits for clips and manifests, and the album's pictures (16, one per frame,
  each a WebGL render of its own: about a second each in software WebGL under load) are all drawn before a card is
  tapped. That was not enough with four suites on the machine (load 10–20 on 4 cores, and CPU=4): a first fetch of a
  6 KB clip still took over 2.5 s now and then, in any of the steps. The checks are about which clip plays and how, so
  the page first fetches every clip of the language (`fetchAll`), as the published game has them soon after it starts
  (`speech.warm`, with its service worker); the late-clip fallback has its own step, which stubs the fetch.
- **Quiet the park and start the game in one evaluate (#153).** Between two `page.evaluate`s the page plays on at its
  frame pace (`?fast=8`: up to 0.4 game s a frame, several frames on a loaded runner). The join step quieted the park in
  one and started tag in the next; the game did not start (`beat: "none"` is the step's own "not started" stand-in), and
  both join steps then waited for a runner that never ran. Every quiet-then-start in smoke-together.mjs is one breath now,
  as the takers' loop already was (23 Dec 2026, "not started: alone").
- **Tap where the game's own pick says the dinosaur is (#152).** The sand-bath step tapped the bather's middle on the first
  frame after 1.2 s of the bath, wherever the roll and the camera had got to, and checked nothing first; once (under
  load, before any dump) it got no sand. A retry after a miss (2727b8c) only hid that. The step now taps once, at a body
  point where `elementFromPoint` is the canvas and `_pickActor` is the bather (`__t2.reachActor`, as `__tg.at` in the
  together steps), and the dump says what a finger on its middle would have got (`mid`) and what hid it meanwhile.

## Seven games built in parallel against one plugin interface (28 Dec 2026)

Four helpers built seven lab games at once (`src/scenes/games/`), each against `games/index.js`, each with its own smoke
file. Two adversarial reviews (structure, break) then found what the per-game tests could not:

- **A fresh page per test hides cross-game state.** Memory stored its card pictures in `this.pics`, which hid the table's
  `pics()` method: after one game of memory three lab games could not start. Every game's own test passed, because each
  opened a new page. A host of plugins needs one test that plays its games one after another in the same page.
- **Anything a game puts outside its board needs an owner.** The jigsaw's drag listeners on `window` outlived a game
  that ended mid-drag (the ✕, night, the idle sweep) and threw on every later finger move. The table now calls
  `stop(T)` whenever a game is put away; handlers also check the game is still theirs (`T.g === g`).
- **Lab code must not load in the child's game.** The table imported the lab statically, so every boot loaded about
  150 KB of lab modules and styles, and a top-level error in any of them would have stopped his park. The lab's games
  now load (dynamic `import()`) when the table first opens, which only happens in a test slot.
- **A record cleaned twice is a record swapped.** `_end` re-cleaned `save.games[k]` into a new object while the game
  held the old one; it worked by mutation order only. Clean once at the start, move that same object.
- **An idle nudge armed by `busy` never re-arms in a together-game** (no turns, so `busy` never flips): one hint per
  game. A tap now re-arms it. A CSS trap from the same work: `#hud[data-mode="table"] .right > :not(.xbtn)` hides the
  children of any element with the class `right` while the table is open; don't name a game's element `right`.
- **Tune an opponent against a random child, not only a sensible one.** Connect four at its easiest still took a win
  30 % of the time: a child tapping at random lost 70 % of games. Its easiest now takes a win 5 % of the time.

## The dinosaur's feelings at the games table (play test 2, wave 1, 28 Dec 2026)

- **Look at a feeling in screenshots before you tune numbers.** Three of the sketch's choices failed on the first phone
  shots (844×390): (1) the sad with its head down *straight at him* showed a T. rex's snout and hid its eyes; a
  three-quarter face (`lookYaw` 0.4, a small dip) shows the sad lids best. (2) The sigh's puff (3 × 0.35) covered the
  eyes. (3) A sweat drop flicked off the top of the head left the picture: on a phone the head fills its column, and
  anything beside it flies under the table's panel or off the screen. Place particles for the table **from the eye**
  (`model.eyes[].socket`), a little in front of the head, sized by the eye radius: it then reads the same on every kind
  and stage. A screenshot sequence at fixed game times: `game.fast = 0`, then `game.advanceUntil(() => game.time >= t)`
  and `page.screenshot` (the loop still draws, but no longer steps).
- **The pose's smoothing eats fast swings.** `lookYaw` follows its target at RATE 7 (a first-order lag): a 2.5 Hz sine of
  0.6 rad comes out at about 0.25. For a big "no-no-no" key a square wave instead (its peak is A·tanh(RATE·h/2) for a
  half-period h: a 1.0 target with h 0.2 s gives about ±0.6). Slow sweeps (the sad's 1.4 Hz "no, no") lose less (×0.6).
- **A "silent this time" flag must belong to one emote.** A sticky `actor.hush` raced: a reaction's voice comes up to
  0.5 s into its emote, and the next feeling (its thinking face) had already flipped the flag. `hush` is now a one-shot
  that `play()` turns into `emoteHush` for the emote it starts; the emotes' sounds go through `voice()`.
- **A delayed reaction takes its slot when it is asked for, not when it plays.** "One reaction a move" with a 0.3 s delay
  counted the reaction to his move against the dinosaur's next move (the turn had passed meanwhile) and refused its gulp.
- **A smoke step that calls `_end()` several times in a row leaves a menu behind for each one**, at each call's own end
  time. With different end times (a swoon is shorter than the sad) the later menus fell into the next step: wait for
  `game.table.waits.length === 0` before measuring an end.

## The jigsaw's pictures and pieces (play test 2, 28 Dec 2026)

- **A posed dinosaur for a 2-D picture is cheap:** `new DinoModel(sp, { seed }, stage)`, `applyOutfit`, ~90 frames of
  `labUpdate(pose, t, 1/60)` (set `m.blinkT = 99` first, or it may be caught mid-blink), then `icons.snapshot(m.group,
  { size })` renders the whole body at any size; trim the square render to its drawn pixels before placing it on a
  ground line. About 0.3 s a dinosaur in software WebGL (more with the CPU throttled): fine once per game, cache it.
- **Jigsaw edges belong to the grid, not to the piece:** store one tab per inner edge (in or out, offset, size) and
  trace each piece's four sides from those, the bottom and left ones reversed (a cubic Bézier list `[A, c1, c2, P, …]`
  reversed is the same curve backwards). Neighbours then always fit; the border is flat by construction.
- **Test drawn shapes by their pixels:** a knob has alpha just outside the middle of its edge, a hole none just inside,
  a flat border none outside. A state flag alone would pass with the clip broken.
- **"No overlap at the start" needs a cell per piece**, sized for the piece's whole outline (knobs and tilt), not a
  scatter with jitter: the old pile (a grid as big as the pieces, jittered) stacked 25 pieces on a phone. Fewer pieces
  on a small board is the honest answer (a phone plays 4 × 4 on today's table).
- **A hint that waits for "no action" needs its own clock.** The table's idle clock resets on any finger move, so a
  child dragging pieces about without placing one never gets its nudge; the jigsaw counts game seconds since the last
  piece went in (the owner's "45 s") and leaves the table's idle nudge as an early first hint.

## The table for games alone and the full-screen button under the ✕ (play test 2, 28 Dec 2026)
- **A button hidden with `visibility: hidden` still has a box.** The table's first "keep clear of the ✕ and the
  full-screen button" read the full-screen button's rectangle while it was still invisible in the old top row, and the
  phone's board lost 100 px to a gutter for nothing. Measure only what shows (`_btnRect`: not `hidden`, computed
  visibility not `hidden`); the same in hide and seek's `xRect` (hide-spots.js).
- **Hidden top-row buttons hold their flex slots.** Putting the full-screen button under the ✕ (`column-reverse`) needs
  the other buttons `display: none`, not just invisible, or the gear sits invisibly between them (the brainstorm's mock
  had the button one slot too low for this reason).
- **A game module's own css comes after style.css** (games/index.js appends it when the lab loads), so a rule in
  style.css that must beat a module's rule of the same specificity needs one more selector part
  (`#hud:is(…) .top .right > .full` beats `#hud[data-mode="hide"] .right > :not(.xbtn)`).
- **Re-aiming the camera when a column changes width**: `frame()` records the box it framed for (`_framed`); `_reframe()`
  does the frame + cut + flash + audience only when the box differs, so `seat()` → `showMenu()` costs nothing extra.

## Who is it?: a level rule judged by simulated children (28 Dec 2026)

Merging whose shadow and the fossil dig into one game (`notes/games/whois.md`) taught three things:

- **"Too easy" was the picture, not the level.** The shadow card was the colour answer filled dark: matching two equal
  outlines needs no knowledge. Look-alikes did not fix it. The clue now is a *different view* (the whole animal side on)
  than the choices (the 3/4 front half), and that alone makes looking necessary.
- **A rule that ignores rushed wrong picks rewards rushing.** The design said "a wrong pick within 0.7 s is rushing: not
  scored". `tools/whois-sim.mjs` showed a fast random tapper climbing to level 2 in a median run: his lucky fast right
  picks were the only rounds scored, all of them 1. Now a game with a rushed round never moves the level up, and fast right
  picks are not scored in it nor for 6 rounds after. Also an up-rule that needs only an average over 3 rounds ratchets
  up a child whose rate does not change (variance up, nothing down): up now needs a clean game, or 5 rounds at ≥ 0.75.
  Write the sim (random fast, random slow, body-plan, detail, a child who gets worse as it gets harder) before trusting
  a level rule; it takes seconds in `npm run check`.
- **A game's picture can be rendered bigger than the icons without a second renderer:** resize the Icons' renderer for
  the one snapshot and back (`whois-pics.js`), and project bones with the snapshot's own camera afterwards to know where
  the head or the tail landed in the picture (the bush, the close-up and the peek use it).

## Copy the song on the shared level rule (play test 2, wave 2, 28 Dec 2026)
- **A game that plays something before his turn must be busy from the first frame.** The table's `_next()` sets
  `busy = false` right after `start()`; the song waited 0.6 s before its tune, and those taps counted as his turn (a
  ready tap and a reaction time for the random-tapping check). Now `start()` schedules `play()` with `T.after(0, …)` and a
  longer lead, so `T.busy` is on from the first frame.
- **`T.progress` inside `start()` lays the table out before `T.g` exists** (the row arrives, the board shrinks). Calling
  it there is right (the stones never jump when the row comes later), but `layout()` must tolerate a missing or stale
  `T.g` (`if (!g?.stones) return`).
- **Test short emotes through the game's own log, not by polling `actor.emoteName`.** A 0.4 s nod is over between two
  page polls on a loaded machine. The song logs each beat (`miss`, `wahwah`, `headshake`, `listen`, `replay`, `yes`,
  `dance`, `beat`) with the game time and the emote that is really playing just after `play()`; the step checks the order
  and that the replay comes ≥ 0.5 s after `listen`.
- **Random taps in game time:** `game.every(fn)` (with `?fixed=1`) taps a random stone every 12 steps (0.2 s of game
  time), so the mash is the same however slow the machine is; `game.unwatch(fn)` after the end.

## Moving a game onto the shared level rule: who is it? (play test 2, wave 2, 28 Dec 2026)

- **The table can only measure what the game tells it about turns.** The table's reaction time runs from "his turn" (not
  `T.busy`) to his first tap. Who is it shows a clue for 1.2 s before the pictures come; with `busy` off during that look
  every reaction included the look and "too fast to look" (median < 0.6 s) could never fire. Keeping `busy` on during the
  look (and the pictures' pop-in) made the sign real, kept the look out of his active time, and turned taps during the look
  into "taps while it was not his turn", all from the table's existing code.
- **"What a blind tap hits" depends on the game's rules.** With 3 pictures and a wrong one dimmed (it cannot be picked
  again), a blind tapper is right on half his picks, not a third: chance = 2/(n + 1). Using 1/n would have caught him on
  that sign in 37 % of games instead of 63 %.
- **A game's own anti-random rule fits the shared rule as a sign, not a veto.** Who is it's rushing rule (a wrong pick the
  moment the pictures come) became `skill.signs(T)` → `['rush']`, one more of skill.js's "two of"; two rushed rounds in a
  game are two signs. A veto would also have hit the quick child who knows them all (fast, never wrong).
- **A quiet random tapper is hard to catch.** One tap a pick, 0.2–1 s after the pictures, nothing else: two signs in about
  four games of five (whois-sim: a star in 21 % of his games). He never climbs, which matters more; the bound in the sim
  says so honestly (≤ 25 %) instead of pretending 15 %.
- **Smearing is not tapping.** The dig's sand carries `data-smear` and the table skips its touches; otherwise quick dabs
  in the sand read as "more than 3 taps a second".
- **A rounded remaining time in a test state is a race.** `locked: +(rest).toFixed(2)` reported 0 while 4 ms of the lock
  were left; a screenshot script tapped in that frame and the pick was ignored. A state that still holds reports ≥ 0.01.

## Spot the difference's paintings (play test 2, wave 2, 28 Dec 2026)
- **"Fits on a square" is not "fits on every shape".** Sizes go with the short side (U) and places with the width and
  the height, so a thing's middle is `u·W + ox·U`: as soon as anything has an offset in U (a thing's middle above its
  base, a moved thing's step) two middles can come *closer* on a wider or taller picture. The deal now checks every pair
  exactly over the shapes the layout allows (1.3 high to 1.7 wide): the gap is linear in W (or H), so its smallest size
  is at an end or where it crosses zero (`apart()` in spotdiff-pic.js). The first version, checked on a square only,
  failed the smoke step at 729 × 352 by one pixel. (Wider than 1.7 : 1 is not allowed any more: with sizes from the short side, a 2 : 1 painting was half empty ground.)
- **Give each drawn thing its own seeded random.** Both pictures are drawn by one function; a thing missing in one of
  them must not shift the random numbers of everything after it (a bush's berries moved and the pictures differed all
  over). Background sprinkles use the painting's seed and are drawn before the things.
- **Test "differs only here" with pixels:** draw both pictures, count pixels that differ by more than a small amount
  outside every hit circle (zero today) and inside each one (at least 2.5 % of an easy one's circle). It caught a
  real hat that was a dot on a Brachiosaurus's small head: outfit hats at a painting's size need to be drawn 2.6 × and
  grown until they change a share of the dinosaur's picture box (a long neck's box is mostly empty).
- **Render a dinosaur's two versions (a hat on and off) with one camera:** `icons.snapshot(…, { pts })` frames the given
  world points, so pass the union of both models' boxes and crop both renders to the union of their drawn pixels;
  otherwise the hat changes the framing and the whole dinosaur shrinks in one picture.

## Hide and seek's hint ladder and the jigsaw on the shared level rule (play test 2, wave 2, 28 Dec 2026)
- **A hint that walks towards the hidden one can hide it.** The first version of the ladder (and emotions.md's sketch)
  had the counter sniff a step towards the hider before its peek. Measured every frame of the peek that followed (the
  dinosaur drawn white, everything else black, its pixels round the head counted: `headShows`, now in hide-spots.js), a tenth of
  the head showed with the counter there and nearly half without. The counter now sniffs where it stands and only walks
  to a side of the cover where its box on the screen covers no hidden one (`_blocks`). Any helper that moves near a
  thing he must see needs the same check.
- **A peek is only a peek if the camera sees the head.** "Crouch 0.45" was the emote's guess; the game now tries the peek
  at the hiding place behind the dark (crouch 0.45, 0.25, 0) and keeps the least that shows the head (at least 35 % of
  its pixels there in sight), and skips a place where the risen hider would reach under the ✕. In the first runs 0.45 was
  enough for grown-ups (a lying head: 0 % in sight; at the top of the peek 40–100 %).
- **Measure a moment in a test inside the frame, not by polling.** Under `fast=4` and `CPU=4`, a poll for "half-way
  through the peek" landed after the duck-back (crouch 1 again, emote still playing): the test now wraps the game's
  `update` and measures every frame while the emote plays, then checks the best frame.
- **A table hint clock and a game's own clock that do the same thing: keep one.** The jigsaw's 45 s clock (game time
  since the last piece) and the table's progress clock (`skill.stuck`, active time since the last `T.right()`) fired the
  same hint; the table's stays, the game keeps only its second hint (25 s after the first).
- **The shared row of rings costs a wide board nothing.** On a phone the jigsaw's board is limited by its width (the
  cells beside the frame), so the row on top cost only 9-piece puzzles 5 px a piece; it stays.
- **A rung the screen cannot play is scored as the one it played.** The jigsaw sets `T.rung` again at its first layout
  (a phone asked for 36 plays 25 with the faint ghost: rung 6), or a phone would score every capped game as a slow game
  of the rung above.

## The review before the push of play test 2's games (28 Dec 2026)

The first run of the new rule (CLAUDE.md: an adversarial review before every push that changes the game). Three fresh
reviewers on the merged diff (the table and level rule; the games alone; hide and seek with the released game and
saves) found 10 bugs that 94 green smoke steps had missed. Fixed: the save, the cap, the idle sweep, the song, the end
tap, connect four, the hide ✕, the finale ✕, the blur, the deal and the lost lift. The rest are #182 (`needs-owner`)
and #183. What it taught:
- **A record kept by `keepUnknown` has a size limit.** It drops any unknown key over 4000 characters without a word. A
  record that grows (pictures seen, logs) needs its own cleaner in `sanitize` and a long case in `save-compat`.
- **A rule that ends something "after N days away" must count from when it was set, not from the last gap.** A child who
  plays every day never has a gap, so the "tired" cap stayed for ever.
- **The same tap means different things in different games.** Tapping along while the song plays is a keen child, but it
  was a random-tapping sign. Ignoring the sign entirely let a real mash through, and the song's own smoke step caught
  that. A game can now drop a shared sign (`skill.ignore`) and add its own (`skill.signs(T, sig)`).
- **The ✕ during a finale is a finished game.** Every game that waits a few seconds after the last find needs it: the
  table counts a ✕ at progress 1 as done, and hide and seek counts a ✕ during its last party.
- **Tests of "a random tapper is caught" need a twin: "a real child is let through".** Every random-tap step only proved
  that a mash is caught, so the false positives went unnoticed.
- **`icons.snapshot(…, { size })` sizes the canvas, not the renderer.** Resize the renderer around it (as `whois-pics.js`
  does), or the 192 px icon is stretched.

## Three flaky steps in one run (29 Dec 2026, #185)

The full suite failed three steps that had passed ten times before. Each passed on its own, and the game code was the
same. Two lessons, for every step that taps the park:
- **Clear what a tap reads, not only what makes it.** `game.wishes.off` stops new wishes, but a wish the dinosaur already
  had still turns one tap into the close-up (#135). A step that tests "one tap does not open it" must end that wish too.
- **Aim and touch in the same page call.** Between two `state()` calls the game runs frames; on a loaded machine a
  dinosaur or a ball shifts, and the touch lands on the other thing. Pick the spot and dispatch the pointer event in one
  evaluate.
The wider redesign of the tests is #184.

## Play test 3 of the games: fixes and what they taught (29 Dec 2026)
- **Never run `npm install` in the repo here.** It installs the lock's Playwright, which wants a browser build this
  container does not have, and every browser tool then fails ("chrome-headless-shell-… doesn't exist"). The container's
  own Playwright (`/opt/node-tools`) is the one to use. The node harness needs only happy-dom: `npm run setup:sim`
  installs it into `tools/sim/node_modules` (`run.mjs` does that by itself when it is missing).
- **A pose rendered flat loses its ground.** Lying with its legs tucked under, a T. rex or a Brachiosaurus drawn without
  the park's ground looked legless (the owner: "dead without legs"). Render the poses side by side once before a painting
  uses them. A pose that needs its context gets a prop that says what it is: the sleeper lies in a basket under "z z Z".
- **Measure a framing from the rest pose, not from bones that are still turning.** The table framed the friend from where
  its head bone stood the moment it sat down, before its turn to face him was drawn: a grown Triceratops's head, a metre
  in front of its body, was framed from its body, so its frill filled the column (#188). Rest-pose numbers do not lag.
  And size a face by what moves with the head (frill, crest, dome: the vertices the head and jaw bones carry), not by
  the head's length. A long neck leans its head toward the camera, so the room kept above it still matters: shrinking
  it brought a grown Brachiosaurus's face to fill the column. Check framing changes on screenshots of every size.
- **A hint that leaves the step undone must also make the step easier.** The jigsaw's second hint walked a piece close
  to its place but out of its snap, and a tap counted as a mistake that slid it away again: a child who taps but never
  drags was stuck for good (review J1). Whatever a hint sets up, the child's simplest touch must be able to finish.
- **An idle clock that runs through the other player's turn is not his idle time.** The 20 s nudge counted from his last
  touch, so after a long dinosaur turn it fired the moment his turn opened (review T1). Count waiting from when his turn
  opened.
- **A palm guard on wall time catches test taps too.** The dig's two-finger passes arm the 400 ms palm guard; once the
  friend's first pawful made the pictures come sooner, the test's quick wrong tap landed inside that window and counted
  for nothing. Steps that tap right after a multi-finger gesture clear `palmUntil` first.
- **Measure a framing on the screen, not with a formula.** The first #188 fix predicted the face's size from its box
  and the camera's distance; the second review projected the real vertices and found 38 of 48 species × age still
  outside 40–60 % (a frill or a beak leans towards the camera: predicted 60 %, seen 80 %; a fixed 2.2 m floor left a
  raptor's face at 15 %). Now `frame()` projects about 300 of the head's rest-pose points with its own camera and
  corrects the distance a few times. The reviewer's probe (head and jaw vertices through `T._cam`, every species and
  age, three screens) is the check to rerun after any framing change.
- **Frame the moments, not the rest pose.** That framing made faces big at rest, and the next review played a cheer: a
  baby jumps higher than its own face is tall, so at every cheer and hop (the moments the games are about) no head was
  left in the picture. Measure what the animations do (`a.hopHeight`: the head rose 0.9–1.2 hop heights, for every
  species) and frame for it, or soften the animation where it is filmed close (`hopK`). `tools/sim/table-frame.test.mjs`
  plays the reactions; a framing test that only looks at rest proves nothing about the cheer. The next review played the
  rest: sad when he wins (the head sinks, and its "no, no" swung a long neck's head 49° out of a phone's column) and a
  bonk. List every animation the shot can show, leave room on all four sides, and measure in the box the shot is for,
  not on the screen (the head was "in the picture" behind the menu). Where a reaction cannot fit without shrinking every
  face, soften the reaction where only that shot shows it (sad tilts now, and turns less). And play the moment as the
  game plays it, not the animation alone: the game glanced at his pile first, so the head was already turned when sad
  began (the fifth review); the frame test now calls the game's own `_lookAt` with its constant.
- **In node, every game in a test file shares the modules.** `makeGame` gives a new page each time, but a module's own
  state (a cached `import()` promise, a list filled when it loads) stays from the game before. That found a real race:
  the games lab's module loads once, and only the table that started the load re-showed its menu when it came, so a
  table opened while the load was on its way (in the browser: closed and opened again within that moment) never showed
  the lab games. It failed 3 of 14 runs on a busy machine and 0 of 20 after the fix. Hunt such state when a node test
  fails only sometimes; a wait that ran out silently looked like a broken test. (`untilAsync` now waits on the wall clock
  after its game time and prints `WAIT-TIMEOUT`; the runner counts it as a failure.)
- **A finger's lift can land anywhere.** A table that closes under the finger that started a park game never hears its
  lift, so a set of held fingers kept on the table's root kept that finger for good, and every finished jigsaw after it
  lingered a minute. Clear such sets when the scene opens and closes, and listen for lifts on the window.
- **An element with `pointer-events: none` is never `e.target`.** Who is it's mystery picture lets taps through to the
  board, so `closest('[data-look]')` never matched; a node test that dispatches straight to the element passes anyway.
  Find such elements by their rectangle.

## Hide and seek in node: what ten seeds found that one did not (#190, #184, 29 Dec 2026)

The reworked hide and seek got its rules checked in node (`tools/sim/hide.test.mjs`, 8 parks), with the pixels the game
measures drawn by a small software z-buffer (`tools/sim/lib-hide.mjs`, through `hide.js` `setMeasure`): about 2 s to
the first seek, where three.js rays took two minutes. Green on the first seed; ten seeds (`SEED=0,10,…,90`) found four
real game bugs and two test bugs, and a check against what the game measured found three more:
- **A hider measured a hop too high.** The giggle before the dark leaves `hopY` up; every spot was measured with the
  dinosaur in the air and it showed about 0.6 of that once it came down. `_hide` now puts it on the ground first.
- **The share was divided by the wrong size.** `placeBehind` slid the hider along and divided what showed by its size
  at the first slide, not at that slide: a long neck slid sideways showed up to 1.4 × the share asked.
- **A turtle is no cover.** The park's sights wander through; one in front at placement made a hider show half as much
  once it had crawled on. `measure` leaves `Sights.movers()` out.
- **A hider placed later can lie in front of one placed earlier.** Biggest first (it needs the big covers) plus a
  second measuring of each once all are placed (`_recheck`).
- A row of four grown-ups could stand past the fence; a dinosaur held on its way hopped and then slid on 0.45 m.
- Test bugs: a tap aimed at one hider's cover landed on another hider standing in front (the game was right: the test
  now taps only where the game itself would find the one it means, `tapPoint`); a check that a mash "had six wrong
  taps" broke when a hider lay in front of an empty spot (the guard is one wrong tap a round).

Lessons:
- **Check what the game promised against what the screen shows later**, not only what it measured when it decided:
  "the share it measured" against "the share that shows a few seconds into the seek" found the last three bugs, which
  every check of the game's own numbers passed.
- **Ten seeds before a check counts.** One seed passed every check of the first version of this file.
- **Mutants show which checks are blind.** 22 mutants of the rules (the friend not hiding, the dark too short, the row
  not fitted, no helper, no unstuck hop, the ladder out of order, …): six survived at first. Two were redundant guards
  (night ends the game in two places; only both together can be caught), the rest were checks that read the game's own
  state instead of the page (the strip's class) or the home points instead of where they stood. Each became a stricter
  check. The measuring fixes added 11 more (each probe's own size, sights no cover, the row out of the way, the second
  measuring, …): 7 of those 33 survived the first try, because a fix nobody can see on a normal park is caught only by a
  park built to show it (part 6: a turtle blown up right in front of the camera, a brachiosaurus moved in front of a
  spot). Now 32 of 33 are caught; the one left is the redundant night guard, and the pair of both is caught.
- **A built park must be built to fail, on every seed.** Part 6's first setups (a turtle at 4 ×, a dinosaur set in
  front) covered on six seeds out of ten, so the mutant "caught" looked fine and the honest game failed on four. Where
  putting a thing in the way depends on the park, test the rule directly instead (here: while one is placed, the ones
  still in the row are never drawn in any measuring of it).
- **A threshold needs both sides measured.** "Its head rises at least 0.15 of its height in the peek" held on nine
  seeds at 0.4–0.52 and failed on one at 0.13 (a hider half sunk in a bush); the broken peek rises 0.01–0.02. The
  line went to 0.06, between the two, with both ranges written beside it.
- A single quote inside a single-quoted check name (`game's`) is a syntax error that makes a background run print
  nothing at all: `node --check` the test before starting a long run.

## The reviews of the node ports and of hide and seek (#184 wave 1, #190, 29 Dec 2026)

Three fresh reviewers had the diff of the ports, of the items fixes and of the hide and seek rework, with the task "break
it". What they found that every green check had missed:
- **An error in a game handler was invisible in node.** happy-dom catches what a listener throws and hands it to the
  window's `error` event, never to `console.error`: a `pointerup` broken on purpose threw 54 times in the seesaw file
  and every check passed. The harness now counts every such error as a failure (`PAGE-ERROR`, and a closing `FAIL`).
  Lesson: a new harness needs a mutant that *crashes*, not only one that misbehaves.
- **A point moved after it was checked.** The helper's sniff walk chose a free side by `_blocks(c, p)`, then `goTo`
  clamped the point inside the fence, and from there it hid the hider (a share 0.209 → 0.014). Check a point where the
  walk really ends (`_reachable` first). Same shape as "every push needs a clamp after it" (above): the clamp comes
  first, the check after it, on the clamped point.
- **The HUD covers the park too.** The strip of faces at the top hid a peeking grown T. rex's head 84–97 % on a 667 ×
  375 phone: a hider under it was covered for the child but counted as showing. The cover rule now counts the strip
  (`stripRect`, from the element's rectangle in a page and from its CSS sizes in node).
- **The nightly ran 3 seeds, not 10.** The notes said "nightly with 10 seeds"; no workflow did it. A plan line in the
  notes is not a job: the step is in `deploy.yml` now (`SEEDS=10 npm run test:node`, about 2 minutes).
- **A twin can be weaker than the step it replaced** without failing on anything: a real drag onto the drawn toy box
  became a pointer at a fixed 100 px strip, a real finger on a pocket became a call to `useItem`. Write down which twins
  are weaker (`notes/testing.md`) and keep the layout half in the browser (`tools/smoke-touch.mjs` step 2).
- **A check name promises what the test must show.** "Night ends it at once" allowed 10 s, "faces him there" never
  looked at the heading: both now measure what they say (≤ 0.1 s; within 0.6 rad of the camera).
- What a share means on the hardest park: four grown-ups on a phone, with the strip kept clear, find fewer good covers
  (their middle share 0.29 for an asked 0.18). The per-park bound went to 0.12 off the asked share, the bound over all
  parks stayed at 0.03, and a share fixed at 0.4 (the mutant) still fails both.
- 42 mutants of hide and seek now (the 33 before, plus the review's 9: no strip rule, no clamp before the check, a
  double tap counted wrong, a tap at home that says nothing, a wiggle that resets the toy's size, a crash with no spot,
  a fixed share, night ending it kindly, no turn to the camera at home): 40 caught. Left: the redundant night guard (the
  pair is caught), and the hop's height left in at one seed set of four, where the second measuring (`_recheck`) now
  places the hider again (its worst share 0.75 of the asked one, the honest game's worst on 80 parks 0.79: too close to
  draw a line between). "Faces him there" first passed its mutant: the hider ran home towards the camera anyway, so the
  test now turns it sideways while it is held.

The re-review (a fourth fresh reviewer, of the fixes above) found that three of them were half done:
- **A fix for "no spot" that only covered the line the review named.** The ladder's rustle read `h.spot` a few calls
  later and would have thrown; the test called only `_hide`. A crash fix needs its test to run what comes *after* the
  fixed line too (here: the whole hint ladder for that hider).
- **A flag that is true whenever the case it guards happens is no check.** `sniffBlocked = to ? 0 : 4` made "nowhere
  free only when all four block" a tautology, and a `_blocks` that always says yes passed every check. It now counts
  what `_blocks` really says, and the test asks the rule itself (between the camera and a hider: blocks; behind them all:
  does not). "It walks at least once" was the first try, and was false: on one park in four every side blocks.
- **The nightly's "10 seeds" did not reach the file that needed them.** hide.test.mjs builds its own parks and reads
  `SEED` (an offset), not `SEEDS`; the runner now runs a file marked `@seeds-by-offset` again at SEED=10, 20, 30.
- **The same trap twice**: an inline `//` comment swallowed `moved:` and `peeks:` in a check's report. Put a comment on
  its own line inside object literals.
- **A strip rule on the box was not a rule on what shows**: a box a quarter under the strip could show mostly there.
  The measure now takes a mask (`measure(G, target, w, probe, mask)`) and counts what shows inside it.
- The live server serves the working tree: edits made while the full suite ran were tested by its later sections (the
  hide and seek phone step ran on the new code and failed: a peek accepted at 0.39 of its head showed 0.33 with the
  head turned; the game now wants 0.45, `PEEK_SURE`). Re-run the sections a change touches once the code is final.
- **The test kit's own drawing had its faces backwards** (tools/sim/lib-hide.mjs, found while building a park for the
  strip's test): it took a mesh's mirroring from the whole view-projection matrix, whose determinant is always negative
  for a perspective camera, so every one-sided mesh drew only its back faces and a wall facing the camera drew nothing.
  Closed bodies (dinosaurs, rocks) look the same from either side, so every check had passed and kept passing; one
  check moved (a recheck margin) once it was right. A test tool needs its own small test of a known picture: a plane in
  front of the camera must hide what is behind it.
- **The fourth review (of the fixes) found three more**, each now a node check that fails on the old code: a label
  changed where the choice should have (`PEEK_SURE` marked a crouch "not showing" but still kept it over one that
  showed), the hints aimed at a hider whose peek could never be seen, and a delayed walk that did not ask whether its
  reason still held (found meanwhile). And one that made a whole check empty: in node the ✕ has no rectangle, so "nobody
  under the ✕" never looked; the ✕ now has the place its CSS gives it, as the strip had. A rule that reads the page's
  layout needs a node fallback *and* a check that the fallback is used, or the node twin passes by checking nothing.

## The kite and the toy cap in node: two browser steps that checked nothing (#184, #202, 29 Dec 2026)

- **"By itself it pays nothing" passed whatever the game paid** (the kite, #107). The test ran the self-flight right
  after the brought one, by the same dinosaur, whose cool-down for play pay was still running: a game that paid every
  flight passed too. A mutant (pay every flight) survived until the twin cleared the cool-down first. A "nothing
  happens" check needs one setup in which the thing *would* happen without the rule it tests.
- **"Never one still sounding (the drum)" passed only because of the drum's idle clock**, which stands at 0 while it
  sounds, so "untouched longest" alone kept it. The beat rule in `_inUse` matters only when the drum is the one toy free
  to go; the twin now builds that case (the others wished for). A guard that is backed up by another rule needs a case
  in which the other rule does not help.
- **The kite flake (#202) was a real bug**, found at the tenth seed in node: a dinosaur on its way to the kite's
  handle was held off by others near it, came no nearer, gave up after 12 s, and nobody flew. (The review traced the
  natural cases: nobody there stood still; two dinosaurs walking 2.2–2.5 m away kept it off by their personal space
  while it ran on the spot.) The tug rope had the rule already (near enough and no nearer for 2 s: take it from where
  you stand); the kite now has it too. A rule written once for one toy's walk is worth looking for in the others.
  The first twin only said "it takes it in the end": three mutants passed (take it at once, a roar not restarting the
  wait, a stale count from the last run). A wait-then-act rule needs checks for each edge: not before the wait, not
  while it still gets nearer, at its spot when nothing is in the way. One case is left on purpose: the zone is sized by
  the runner, so a big one frozen on the spot of a big runner (a grown T. rex on a grown Triceratops's) holds it just
  outside and it gives up after 12 s; by day nothing stands still that long, and the next tap sends one again.
- **A check that sees one case a seed reaches only as many cases as seeds** (#203): the story's #126 check ("a nest where
  it would stand") took the species from the seed, so ten seeds saw ten of the sixteen favourite things, and the
  Dilophosaurus' stepping stones, the one that ignored the rule, were never tried. `tools/sim/fav-nest.test.mjs` tries
  every species on every seed (8 s). The same check measured "clear of the nest" with `distanceTo`, in space: a spot up
  on its thing has a height, which can hide a spot inside the nest on the ground. Distances on the ground are `hypot(x, z)`.
- **The mutant runner counted a crash as a survivor**: a mutant that sent the wrong toy home made the next step crash
  on the missing toy, so no line said `FAIL`. A crash is caught too (a non-zero exit); the twins now record a missing
  toy as a failed row instead of crashing, so the report says what went wrong.

## The holiday glow in node: a check that measured decorations no longer in the park (#184, 29 Dec 2026)

- **The browser's "the tree, the pumpkin and the lanterns light up at night" passed for two wrong reasons.** It put 16
  holiday decorations into a park that holds 10 (`MAX_DECOR` came down from 16 later), so the first six, the tree, the
  pumpkin and the king's star among them, had already been pushed out when night came. And it read the highest
  `emissiveIntensity` in each: a `MeshStandardMaterial` has an intensity of 1 by default, even with a black emissive
  colour, so every decoration "glowed" at 1, removed or not, by day too. The node twin found it when the pumpkin's
  mutant (no glow at night) survived.
- **The rules for a glow check:** weigh the intensity by the emissive colour (`intensity × max(r, g, b)`); compare
  with the same thing by day (and let a poke's flash fade first: it lights them by day too); and check that what you
  measure is still in the park (`decor.list.includes(it)`) when you measure it. A cap (decorations, toys, copies) can
  quietly change what a test is looking at long after the test was written.
- **The holiday module reads the page's address once, when it is first loaded** (`src/holidays.js`, `params`). In node
  the first game in a file decides it, so a test on a day (`?date=…`) makes its first game first and imports the
  module after it.

## The node harness did not apply the test flags (#184, 29 Dec 2026)

- **`calm=weather,games` in `makeGame`'s params did nothing until now.** The page applies its test flags in
  `src/main.js` (`applyTestFlags(game)`), and the harness builds the Game itself, so in node a shower or a game of
  the dinosaurs could start by itself in the middle of a check, and `game.every` was missing (lib-play.mjs applied
  them for its own two files only). Found by the story's helper J3, whose park had a shower at 186 s.
- **Now the harness applies them right after the Game is built, from the game's own params**
  (`applyTestFlags(G, params)`; the module's own `params` is read from the window's address only once, when it is
  first loaded, so in node it would be the first game's). All 31 node files passed with it at once.
- The same once-per-module reading caught the holidays (`src/holidays.js`): a module-level `new URLSearchParams(
  location.search)` in node belongs to whichever game loaded the module first. Pass the params in, or load the module
  after the game that names them.

## Node traps the games port found (#184 wave 3, 29 Dec 2026)

- **`tapEl` taps at (0, 0), and at the games table that is "looking", not a tap.** In node every element's rectangle is
  zero-sized at (0, 0), so the table's `_tapSig` (src/scenes/table.js) takes a tap there for a look at a `[data-look]`
  picture and never counts it, though the card is picked. Tap inside the element's style box (`tapOn` in
  tools/sim/whois-rules.test.mjs).
- **A lift on an element that its own press removed is lost.** When `pointerdown` removes the element (the menu
  button), a `pointerup` dispatched on it never reaches the window's listeners; the coach's finger stays down and no hand
  ever shows. Send the lift to `body`.
- **happy-dom reports `opacity` as `''` when no CSS rule sets it**, and the coach's `_elPoint` reads that as 0: a node
  test of a hand on an element gives it a box and an inline opacity.
- **Pictures drawn from 3-D models are never cached in node** (nothing renders): `G.icon(x)` is a new canvas every call,
  so an identity check (`w.icon === G.icon('sponge')`) is always false. Tag them (`tagIcons`/`keepIcons` in the story's
  files) or record the calls.
- **Sand and other pixels:** node reads no pixels; the dig's bone samples were rebuilt from the drawing commands with
  the game's own transform. The real `getImageData` path keeps one browser step (the first dig).

## A safety net the test parks never reach: prove the check with a double mutant (29 Dec 2026)

The close-up's audience may wait outside the fence but never in the trees: World.clamp caps a watching spot at the
trees' inner edge (8.6 × 5). Removing that cap changed nothing in any test park: each spot lies only a few metres from
the star, so none reached the trees anyway, and the check "never from in the trees" passed with or without it. Such a
guard is still worth keeping, and its check is still worth having, but a single mutant cannot prove the check sees
anything. Two mutants at once can: the spots pushed three times as far (alone: survives, the cap clamps them) and the
cap off as well (caught). Note it in the test's header, so nobody reads the lone survivor as a hollow check.
Also from the sights' port: **a setup that changes the save (places unlocked, a reward counted) is "news" to the play
clock**, whose quiet minutes then hold the next sight back for four minutes. In the browser the page had run a few
frames between the setup and the check; in node nothing ran, so "not before its time" passed only because of the quiet
window. Step a second or two after such a setup before reading a "nothing came yet".

## First-time hands and random tapping in the games alone (#194, #195, #196; 30 Dec 2026)

- **A random tapper at a toddler's pace slips past the table's own signs.** At 1–2 taps a second in a game where it is
  always his turn (spot the difference), only the hit rate at chance holds: no taps "early" (it is never not his turn),
  none "fast" after a cue, and 1–2 a second is under the rate sign's 3. Such a game needs a sign of its own, from what
  only it can see: spot the difference counts darts (a miss soon after his last tap and far from it). Measure it against
  children who look (calm, quick, one who pats one spot, one who guesses a few seconds apart) before picking the
  threshold: patting one spot fast is not darting, and fast but right is not random.
- **A hand test must read the coach's log before the moment it opens.** The coach can show in the same frame the turn
  opens (the stones' boxes were set in an earlier turn), so a count taken after `his()` returned missed it. And the
  song's log rounds times to 0.01 s: compare with `t0 - 0.01`.
- **A first-time lesson must not end the game before it is learned.** The song's three misses ended a first-timer's game
  in about 20 s, before he had seen the hand twice: wrong notes before his first copied tune are tries (the same replay,
  no ending, not counted for his level). A lesson's skill is counted from what he does himself (a tune copied, a
  difference found), so a child who never needs the hand learns it all the same and never sees it.
- **A hand that gives the answer away is help.** Spot the difference's hand taps a difference, so a show counts as the
  table's hint (of the idle kind, never a sign of struggling): that game does not move him up. The song's hand only shows
  where to start, so it is not counted (as who is it's dig).

## The games table: palms, the hint ladder, first games and feelings (#193, #200, #192, #196, #183; 30 Dec 2026)

- **A check of "one thing cuts another" passed on the broken code** (#183): the friend was still in the reaction from the
  start of the game when the test tapped, so the old code skipped its thinking face (`think` waits while another emote
  plays) and nothing was cut. The fix was to wait until the friend is still before the move, and to build the board so
  that every step of the bug happens: his block also gives him a fork, so its next move always brings the `gulp` that
  cut the foiled's nod. A mutant per step (the thinking face at once, the move not waiting) then failed. Run a new check
  on the old code first, and print what it saw, not only ok.
- **A mutant script must restore the file even when its output is cut off**: piped into `head`, the runner died of
  SIGPIPE between the mutant and the restore, and left a `/* MUTANT */` line in table.js. Write the runner's output to a
  log file, restore in a `finally`, and `grep -c MUTANT` the files afterwards.
- **Parallel helpers share the machine**: a port another worktree's server already held served that worktree's game,
  so the first screenshots showed old code. Pick a random port and `curl` a file you changed before trusting a picture.
- **The coach's hand in node needs a box, a width and full opacity** on the element it aims at (`_elPoint`): node lays
  nothing out, so `tools/sim/table-first.test.mjs` gives each card and square a box from its style, an `offsetWidth`
  and `opacity: 1`, as whois-rules does for the dig. Without the opacity the hand silently never came.
- **A hint that counts as a step can break an older test** (#192): the dig opened by the friend's pawful now resets the
  stuck clock, so a test that waited for the stuck ladder in a dig round had to force a quick round first.

## A resize is a mid-game event, not a start-up one (#201, review pt3 J4 and H1, 29 Dec 2026)

Two games planned for the screen's shape once and kept that plan when it changed: the jigsaw re-laid its pieces with
no floor under their size (a phone's address bar alone took a 5 × 5 from 45 to 41 px, under the 44 px rule), and hide
and seek kept every hider where it was hidden for the old camera (a phone turned upright: two of four off the picture,
nothing of them showing). Both were cheap to find in node: `resize(H, w, h)` from tools/sim/lib-story.mjs mid-game, then
measure. Ask of every plan made "for this screen" what happens when the screen changes under it (a phone's address bar
counts: it changes the height in the middle of play). After a resize in node, **the harness's `H.xy` and `H.spotOn` still
project for the first size** (it keeps its own width and height): a test that taps after a resize projects with the
game's camera and the new size itself (hide.test.mjs part 9).
Also from #201: **a "busy" flag that makes a piece ignore a finger is a stuck child waiting to happen**; the jigsaw's
`sliding` was one. Let the finger win, and give each animation its own number so the end of a cut-short one cannot
cut short the next.

## The reviews of the games-table merges: what they found (#192, #193, #195, #196, #201; 30 Dec 2026)

Two fresh reviewers read the merged games-table work (palms, the hint ladder, first-time hands, connect four, the
jigsaw, hide and seek) and found real bugs that every test had passed:

- **A filter that only hears its own element misses what it filters.** The palm detector listened on the table's root,
  which lets touches through outside its pieces (`pointer-events: none`): a hand's heel on the friend or beside the
  board was never heard, so its first finger's move acted. Rule: a "more than one finger" rule listens on the window
  while it is in force (`T._down`). Its test puts the second finger on the page's body, not on a piece.
- **A hold that waits for the lift needs the palm rule at the lift too.** Connect four drops on lift; a hand resting
  longer than the palm window (0.4 s) dropped the counter its first finger held. And a finger resting on one column made
  his other taps dead, because the hold belonged to the first finger. Rule: the palm cancels holds, a lift after a palm
  acts on nothing, and the newest finger decides. Test with a rest longer than every window (1.2 s, not 0.3).
- **A count that means two things.** The song's tries (wrong notes while he learns the tune) went into the table's
  error count, which is also his level's: a learner went two rungs down after six games. A try is now counted apart
  (`T.wrong('try')`): it feeds the random-tapping hit rate, never his level. Ask of every counter: which rules read it?
- **What a hint shows and what its last rung does must be the same thing.** Memory with one card up pointed at another
  card (a sure miss) while its last rung turned the partner; tic-tac-toe pointed at one square and set his mark on
  another (a fresh random pick). Test the ladder mid-turn and mid-game, not only on a fresh board.
- **A check with a pose is not the animation.** The hide-and-seek placement checked the peek with the crouch alone;
  the real peek also turns the head up to him and waves an arm or nods. Measure the pose the emote plays, over a whole
  swing of anything that oscillates.
- **three.js caches a skinned mesh's box.** `Box3.setFromObject` on a `SkinnedMesh` computes its `boundingBox` the first
  time and keeps it (r187): a crouch, a peek or a head turn never changes it, only rigid children (eyes, outfit pieces)
  move the box. Hide and seek's "nobody under the ✕" rule and its node test both used it, so the test passed while
  measuring the same stale box (the third reviewer reset the box and found a triceratops's peek in the ✕'s margin).
  Use `bodyBox` (`hide-spots.js`: clears `boundingBox` on the skinned meshes first, about 0.35 ms a dinosaur) for any box of
  a posed dinosaur; a fresh model posed before its first measuring (spot the difference's paintings) is fine.
- **Check the point the game really uses.** The walk-in's room check looked at the spot asked for, but `Actor.goTo`
  clamps a target inside the fence while the game holds a hider: the real targets were 1.2–1.7 m away and two still
  overlapped. Ask the actor (`_reachable`) for where it will go.
- **When what counts as an error changes, check which way the level moves.** The song's tries stopped counting as errors,
  and its kind end then came after 8 tries and 1 miss: a finished game with one error, so a first-timer wrong at every
  note went *up* (the fourth review; the test checked the counts, not the level). An ending that means "he could not do
  it" must say so to the level (`skill.adjust`: `noUp`, its misses), and a test of it reads the level before and after.
- **A push is a vector.** Part 10 measured a slide as speed minus the legs' speed, which a sideways shove on a walking
  dinosaur hardly changes (a 1.4 push read as 0.16). Subtract what the legs did (heading × speed) from the move.
- **A node check can still depend on what ran before it.** Part 10 of `hide.test.mjs` passed alone at SEED=20 and failed
  in the full file: the cause was real (two hiders walked in to the same bit of fence and were shoved apart), and only
  that order of parks reached it. Run a whole file at every nightly seed before calling a part fixed.
- **A comment can swallow a condition.** A `//` comment in the middle of a long `r.ok = … &&` line hid the last two
  clauses, and the check still passed. Use `/* */` inside expressions.
- **CSS animation ends do not exist in node.** The connect four wiggle class, removed on `animationend`, could only be
  checked in the browser step (`smoke-games-connect4.mjs`): a node mutant survived.

## The games leftovers and a node park that depended on the file (#210, 30 Dec 2026)

- **three.js draws from `Math.random`.** Its id maker takes 4 random numbers for every object made, from whatever
  `Math.random` is: in node, the game's seeded stream. How many objects a game makes depends on what earlier games in the
  process left in the modules' caches, so the same seed gave one park alone and another in a whole file. Count where a
  seeded stream's numbers go (a stack per call) before blaming timers: here 0 of 878,120 came from the wall clock.
- **A cache that outlives a game spends random numbers once.** The seesaw's seat sizes and the games' pictures are kept
  for the process; their models drew their breath and blink only for the first game that drew them. Things that are
  drawn once and kept get a fixed random source (`PICTURE`). And a module that loads on the first use only (the games
  lab) costs the first game frames the next games do not spend: load it before any game.
- **The camera sways.** `world.js` moves it ±0.12 m all the time, so a hider showing only a sliver at the picture's edge
  is in sight one second and out the next. A rule about "what shows" needs a margin at the edges.
- **A fixture must be a state the game can be in.** The tug test froze the big dinosaur where the rope's end lay (a
  dinosaur at play is never frozen), and the tug gave up before it began: the test failed for a reason no child sees.
  Hide and seek's "a double tap on a find" fell back to a tap on the found one's body over another hider's cover, where
  finding that other one is right.
- **A check that a park gives a case can be vacuous after the parks change.** Part 10 relied on a park with a hider
  5.8 m out; after the fix above none was past 2.6 m. Make the case (move one out) instead of hoping a seed has it; and
  when a rule's case no longer happens in any park (the sliver at the edge), test the rule with a measure that says so.
- **A fix can be two fixes.** The walk-in search grew from 16 to 24 tries and fell back to the roomiest spot instead of
  the first; each alone fixed the park, so a mutant of either survived. Give each half its own check.
- **Check that the server serves your checkout.** A full browser run started while another worktree's server held port
  8123 and tested the wrong files: `sameCheckout` in `tools/smoke-lib.mjs` now compares four files and stops at once.
- **Apply a rule where the choice is made, not only where it is checked** (the review of the above). The sliver rule
  only judged a hider after it was placed; placing it again used the old measure, so six of nine went back behind the
  same cover and stayed a sliver. The placing itself now counts what shows inside the edges.
- **Order the rules: the one that protects the child first.** "Shows more than its record: keep it" was tested before
  "lost under the ✕": a hider under the ✕ kept its place, and a tap on its tail would have ended the game.
- **A fix can be dead code that every test passes.** The walk-in was to take hidden ones near the fence, but `leave()`
  marks them found before the walk-in runs, so the new condition never held. Only a test row that built the real case
  (two hidden just inside the fence, then the ✕) showed it, and it showed the shove too (3 times walking speed).
- **Build the case when no park has it**, and check the case is really built: a cover moved to the picture's edge, a
  third dinosaur walking to the last spot tried, two hiders put between "may stand" and "comes back in to". The first
  try put the two too near the fence, where the game already walked them in, and the mutant survived.
- **A stricter test can show the old test was too easy.** Part 1's phone row with four grown-ups failed at a nightly
  seed offset because three of four showed more than asked; the notes already said that is the easy side, harmless for
  him. The row now asks for none harder than asked and one about right.
- **A system that checks for change on its own timer races every other system that reacts to the same change.** The
  rim's things (`sights`) look for a new park size every 0.5 s, and the decorations ease to theirs over 1.5 s; hide and
  seek measured its hiders on the frame the screen turned, so it measured a picture that was still changing. The fix is
  to let the one who needs the new state ask for it at once (`sights.relayout()`, `decor.layout(true)` from
  `_resized`), and to test the order of the calls, not only the pixels that come out of it (#210's second and third
  reviews). The third review found the decorations: the same race, one system over.
- **A fix that makes a measure true need not change the outcome.** With the rim settled first, seed 8's hider measured
  0.50 at its recheck instead of 1.24, and was kept all the same: it sat exactly on the line, and the sway took it to
  0.37. The commit called it fixed. Check the case that motivated a fix with and without it, on the outcome the child
  sees, before writing that it is fixed.
- **A test's threshold that equals the game's is flaky by construction.** The game kept a hider at 0.50 of its least
  share; the test, 2.5 s later and with the camera swaying, asked for 0.50 too and saw 0.41. Give the test the margin of
  what moves between the game's measure and the test's, and say where the number comes from.
- **Measure as the game measures.** The game hides the park's passing creatures before it counts pixels; two checks
  called the raw counter and would have counted a passing bird as cover. A check of the game's rule goes through the
  game's own `measure`.
- **Run the commit message's claims.** The commit said the nightly seed offsets passed; part 9 failed at all three.
  A reviewer that reruns what a message claims finds that in minutes.
- **Measure a "small" bug over many parks before you size it.** #212 was filed from one park as "a little harder"
  (0.25 → 0.15 of a hider). A probe over 32 parks found one where a found T-rex in the row hid the last hider whole.
  The same probe then showed the fix (lying down where the helper's own rule says it would stand in front) works in
  all 32, and that its false alarms in the row cost nothing (it lays down a few that did no harm). But it was also asked
  during the found one's "boo!" at its hiding place, where a false alarm costs the find's whole answer (a brachiosaurus
  lay flat behind its cover all through its hop): the probe measured only the row, so it saw only the row. Ask what
  every moment the new rule runs in costs, not only the moment it was made for. And a check that reads back what the
  rule itself wrote cannot fail: the first fix compared the rule's saved decision with the rule asked again, the same
  trap one step removed, and a mutant that never let one get up (a second flag) passed it. Compare the pose the dinosaur
  takes with the rule asked afresh, on the same frame (force the decision then, or the 0.5 s timer races the camera's
  sway); and do not gate a "never during X" sample on the flag the fix itself uses to tell X.
- **A new field on a big class can take away one of its methods.** The `?hold=1` seam first set `this.hold = …` in
  `Game`'s constructor; `Game.hold(id)` is what puts food in his hand, so every test that fed a dinosaur threw
  "G.hold is not a function". The whole node suite caught it in four minutes; the new seam's own test did not, since
  it never fed anybody. Grep the class for a name before you give a field that name (it is now `timeHeld`, and the
  seam's test checks that `game.hold` is still a function).
- **Before moving a rule to another clock, grep the tests for the clock they move, not for the rule's name.** The
  grown-ups' pages' minute moved to the game's clock under `?fixed=1` (#184 step 5); a grep for `sheetAt` and `60000`
  found no test of it, so it looked untested. `coach-screens.test.mjs` had one all along, moving the harness's page
  clock (`H.clock.t += 59000`): the whole node suite caught it. Grep for `clock.t +=` (and `G.time +=`) when a rule
  changes clocks.

## Splitting hide.js: a move is proved by its printed numbers (#181, 30 Dec 2026)
- **Split a big file by copying line ranges, then prove nothing was lost.** hide.js's spots and measuring went to
  `hide-spots.js` by `sed -n` line ranges (no retyping), with `export` added to three helpers and three constants; a
  `diff` of the two files' sorted lines against the old file's showed only added lines. The node tests' V=1 logs on two
  seeds (and the sights and same-park files) were then the same to the last digit, the trailing seconds aside.
- **Keep the old module's exports by re-exporting.** The node tests and `tools/hide-spike.mjs` import the measuring
  through hide.js (`setMeasure` swaps the pixel counter for software): `export { … } from './hide-spots.js'` keeps them
  working, and the swap still reaches the one `measure`, since a re-export is the same live binding.
- **A scene's own timer list is not `Game.after` with an owner.** `Game.after`'s timers run at the start of
  `Game.step`, before the dinosaurs move; a list run in the scene's `update()` runs after them. Moved over, every timed
  thing in hide and seek came a step earlier and the node logs changed (a warmer at 8.267 s instead of 8.283 s). It
  stays its own list. It had one trap `Game.cancel` does not: a wait that ends the game replaced the list, but the
  other waits due in that same step still ran (off a copy), and each one's `splice(indexOf … -1)` took the new list's
  last wait instead (the walk-in). Not reachable with today's waits; fixed anyway (the loop stops once the list is
  replaced; the seeded log the same). A loop over a copy of a list must check the list is still the same one.
- **A check that can never fire is the second of two.** Night ended hide and seek twice: `Game.setNight` calls
  `parkGame.leave(true)`, which always lets go of the game at once, and the game's `update` checked `G.night` too.
  `G.night` changes only in `setNight` (and at load, before any game), so the second check went: same logs.

## Memory and tic-tac-toe as plugins: a move that must not show (#181, 30 Dec 2026)

- **A refactor of seeded code is checked by the printed details, not by the green.** The node tests print their rows
  (`V=1 node tools/sim/run.mjs <files>`); the same rows before and after (every score, move and record, 121 checks in 17
  files) say the random draws came in the same order. Keep the before log; diff it line by line.
- **Move the expression, not its value.** The end's wait stayed `END_T - 1` (3.5999999999999996), not 3.6, and memory's
  `Math.max(END_T, 1.4 + score * 0.75)` became a hook (`endT`) instead of an "extra" added to it: a sum in another order
  is another float, and another float can be another frame.
- **What the table kept for a game was its state.** `cards`, `cells`, `up`, `seenAt`, `turnNo`, `hisRun`, `_danger`,
  `_howEl` were reset at each start, so they moved into `T.g` as they were. `missN` (its miss reactions in turn) was
  never reset: it stays on the table (`T.missN`), or the three would start again at each game.
- **A test that watches a plugin's step wraps the module's object and puts it back.** Modules are shared by every
  game in a node process (and every seed of a file): `memory.settle`, `memory.flip` and `ttt.mark` are called through
  their object (`M.settle(T, …)`) so a test can watch them, and the test restores them after its game.

## Two babies: a growing-up show is safe only if a reload between the points and the show keeps it (#186, 30 Dec 2026)

- The baby that grows by itself first wrote its points straight to `d.xp` without `D.shown`. Every check passed: the
  once-a-second look (`_growLookT`, #40) saw an actor smaller than its points and played the show anyway. Only a
  reload right after it crossed (before the look) showed the bug: the actor was then built at its new size and the
  show was lost. A check of a growing up needs that reload; `babies.test.mjs` (the late eggs) has it.
- A new rule that counts play time needs its clock on the thing it counts for (`babyAt` on the dinosaur), started by
  `sanitize` for a save from before at the park's own `playT`, not at the nearest old field (`eggAt`): his park had a
  baby hatched long ago, and an old clock would have put a nest in his park the moment the update loaded.
- pace.mjs's children run in node: copy `installBot` out of the file, `new Function('window', …)`, set
  `window.game = G` and step the harness (about a second per minute of play, many runs side by side). Handy for a
  rule's "does a normal child ever see this" without a browser.

## Two babies, the review: a flag set "when it is so" turns on in old saves (#186, 30 Dec 2026)

- `twoBabies` first meant "two are babies at once", set by watching. Old saves from before the egg rule (fixtures v1,
  v2) have two babies, so they turned into "keeps two" on the first frame, which the save checks never saw: they look at
  a save after `sanitize`, not after the game has stepped. A flag for "this happened" is set where it happens (here:
  when the second-baby nest is sent), and a new rule over saves is checked on every fixture once the game has run
  (`babies.test.mjs`, "every old save").
- `Number.isFinite(+x)` is not "a number": `''`, `false`, `[]`, `[5]`, `'1e3'` pass it. A clock read from a save is
  `typeof x === 'number'` within its range, else the safe default; save-compat lists the odd values.
- The album keeps `mode === 'play'` and his taps keep the play clock running, so anything that runs on `playT` can
  happen under it; `STAGE.grow` had no `sheet`. And a trip keeps the old place's actors in `G.actors` until the swap,
  with `STAGE.travel` not waiting for `growing`: a growth started during the iris loses its show. New things on the
  play clock: ask "under a sheet?" and "during a trip?".


## The games' release: a second track by time, not rungs (#191, 30 Dec 2026)

- The owner answered in minutes ("between the 2nd and 3rd dino, then roughly every 15–30 m"), and the proposal had
  rungs. A rung's minute differs three-fold between a keen and an ignoring child, and the ladder grows: a track paced
  by the play clock plus a count of other gifts (`nextGift` in `src/ladder.js`) gives the asked minutes for every child
  and every old park with one rule, no migration and one optional saved number (`gameAt`). When the owner's words are
  about time, look for a rule on `playT`, not a place in a list.
- A pure function for "what comes next" pays three times: `_nextUnlock`, `pace.mjs` and the save checks ask the same
  one, so save-compat can play a park at every depth of the ladder in milliseconds (15 mutants, all caught there).
- Named holds in the director (`holdFor(why)`, `let(why)`): a hold "until he does X, at most N s" needs a name to be let
  go early; `hold(sec)` alone cannot be shortened. A test that waits for the next moment after a box (places.test.mjs's
  nest in the snow) must allow that minute: its box now held memory.
- `SIM=1 node tools/pace.mjs` is the old trick of the two babies' review (installBot on the harness) made a mode of the
  tool: 240 minutes of play in about a minute and a half a child, seeded. The hooks must be registered before the first
  game module loads (`src/ladder.js` now imports `world/items.js`, so three.js comes in with it).
- `allDone` used to mean "nothing to give now". With a track on a clock, "nothing now" and "nothing ever" differ: a park
  waiting for its next game is not done, and its stars must stop at one box's price meanwhile, or a later version (whose
  start trusts `allDone` to cut them) would pay a row of boxes.

## Two babies, the last reviews: a gate checked once, and a harness step that updates the page once (#186, #220, 30 Dec 2026)

- **A gate checked when something starts does not cover what happens while it runs.** `STAGE.travel` waiting for
  `growing` stopped a trip from starting in the second before a growing-up show; the short review then found the half
  second *inside* the trip (the iris, before the places swap) where a last bite of food still made a baby a kid with
  nobody left to see it. The fix had to be where the state changes (`_addXp` caps a baby while `travelling`), not only
  where the trip starts. When a fix adds a gate, ask what can still happen between the gate and the end of what it guards.
- **`H.step(sec)` in tools/sim updates the HUD once, with the whole `sec`.** Anything in `hud.update` that counts calls
  (the windows beckon on their 14th one-second turn, `_beckon`) gets one turn, not `sec` turns; a check after
  `H.step(16)` saw no wiggle although the game was right. Wait for page-side things with `H.until` (it updates the HUD
  every 8 frames), as the game's own frame loop does.
- **The notes said "closed" before the review did.** The note for #220 was written with the first fix; the review
  proved it only narrowed. Write "closed" once a reviewer has tried the race, or write what the fix covers.

## One level rule for every ending: what the mutants and the slow tapper taught (#181, #216, #211, #214; 30 Dec 2026)

- **A rule with two paths needs a test for each path alone.** "Struggled" is reached by "stuck at the end after a long
  try" and by "a long try with a hint and little done". The first test (a minute touching the board, the hints) met
  both, so a mutant that removed either survived. Two more cases (stuck before the first hint; two of five found after a
  hint, not stuck at the end) killed them. Write the case that only one path can reach.
- **A star rule needs a slow random tapper, not a fast one.** The table's random signs (rate, early, fast, darts) only
  see fast taps; a tap every 2–3 s anywhere passes them all and, before #214, won the song, spot the difference and hide
  and seek with a star. A test of "played well" drives one (seeded, its own dice) and allows the luck the numbers
  leave (`level-rule.test.mjs` counts it and bounds it).
- **"Never a hint" is checked where it starts, not where it ends.** With the pause rule a hint for a pause waits
  (`_sig.pend`) and is dropped when he touches, so a first-time hand that wrongly called `T.hint('nudge')` left no hint
  in a test where he taps soon after: both hand checks passed with the old code back. They now also check that nothing
  is pending while the hand shows.
- **A test that clicks memory's first card again and again never ends a game.** The calm player in a test has to
  remember (turn a card still down, then its pair), or the game loops until the test's time runs out.

## The level rule's two reviews: what they taught (#216, #214, #219; 30 Dec 2026)

- **A hint is judged by what he did next, not by the clock alone.** The pause rule first asked only "was his pause long?",
  so a child who waited 22 s for the glow and tapped the lit difference was "playing". A hint carries what it showed
  (`T.hint('nudge', el)`); the next step decides: the right step on it took the help, any other step drops it.
- **Every clock a game runs on its own is a clock he may not be there for.** The table dropped its own hints shown to
  nobody, but the jigsaw's walk and hide and seek's peeks counted on their own clocks: a child called away came back to
  "struggled". Any hint that shows while he does not touch is unseen until he touches, whoever gave it.
- **A check of "nothing moves" must stand where something would move.** Tic-tac-toe left mid-game has no result (r is
  null, so 0), and the staircase never moves on a 0: the 'wrong' and 'away' rows passed with `hold` broken. They now play
  memory while behind (r < 0), where a missing `hold` steps the staircase down. Likewise the friend's step at a level of
  2.4, where "finished with hints" would pull towards 2.
- **"His steps" means his.** `placed()` counted the friend's card, mark and counter as his, so a child who never touched
  memory and left behind after the friend's pair lost a game. A step the ladder's last rung did carries `friend`.
- **Pin every threshold from both sides.** QUICK, LONG, PAUSE_X and the "half of T" in a long try survived a change of a
  few seconds; a pure case just under and just over each (`tools/skill-sim.mjs`) kills them.
- **Luck is a property of many games.** "A random tapper never moves up" failed at the 13th and 17th seed: three big
  differences in five taps is a good game. The check that holds is over ten games in a row (under rung 1, at most 3 of
  10 paid), with a small bound for one lucky game.

## The level rule's pre-push reviews: what they taught (#216, #214, #219; 30 Dec 2026)

- **"Unseen until he touches" was the wrong test; "until he steps" is the one.** A touch on his way back made a minute of
  hints count, and a ✕ two seconds later read "struggled". And the rule held only while the game was not done: a game
  the friend's step finished while he was away kept every hint, and `ending` called it too hard. Each hint now carries
  whether he was there (`st`, `away` in the table's and hide and seek's events), and the end always drops the ones no
  step of his followed (P1, P3, P6).
- **A helped find that is not "the friend's step" still helps.** Hide and seek's pop-up ends a hider the same way, but
  its peeks behind a fern were no hint, so nothing held the level: up a whole rung. Every way a game does a step for
  him needs `noUp` (P8).
- **A game's own "his or the friend's" line must be as strict as its star.** The jigsaw took the walked piece as his
  after any drag of a fifth of a piece; a smear sideways paid the star. His own is now what his drag alone would have
  snapped in (P4).
- **A model's assumption must be checked in the real game.** skill-sim's quitter passed because the model said a
  frustrated leave is always seen as struggling; the game's `struggling()` had no sign for "gave up right after a
  mistake". A node check of the real game with that child failed; a sign for it (`gaveUp`, QUIT) fixed it (the tests'
  review B), at first too broadly: it beat the owner's "wrong game" in the first 10 s, and moved a child doing well
  down for one last puff. A new sign must be checked against every rule it can override, not only the case it was made
  for; and the sim must model the narrowed sign too (criterion 5 then failed; its 12.7 % was one noisy seed, below).
- **A sim criterion must measure what the game can promise.** Criterion 5 counted every leave; the leaves that kept it
  red carried no sign the game can see, and by the owner's rule a leave with no sign
  is bored. Narrowing a rule further to pass it would have broken that rule. The criterion now counts leaves with a
  visible sign that did not move him down, and prints the all-leaves number beside it. Such a guard can be near
  unbreakable (0–1 % with parts of the rule switched off): name the checks that pin the parts (skill.md "The quitter").
- **A guard that cannot fail measures the wrong thing** (the review of 537a271). "His level not lower" counted the
  smallest move, so mutants that made a struggled game move him 5 % as far stayed green. Count what the child meets (the
  rung he plays next), add a regression limit on the raw number, and run the mutants against the criterion itself.
- **A limit on a simulated number needs its noise measured first** (the review of 858cfa6). The quitter's "three
  leaves in a row" at 300 runs has an sd of about 2 points, and every simulated child drew from one stream, so any change
  before him redrew his games: unchanged code read 8.0–17.0 % over seeds 1–20, and a 15 % limit set from one reading
  (14.0 %) was a coin toss in CI. The stories told with it (12.7 → 11.7 % "from the back-to-back rule", "the limit
  catches every mutant") were seed artifacts. Now each child has its own stream, the quitter runs 3000 times, and the
  limit is the mean of 20 seeds plus three sd: a coarse alarm, which says which parts it guards and which a node check
  pins instead. Before quoting a sim number or a mutant's effect, run it on several seeds.
- **"So far" misses the step he is on.** Mistakes allowed for the steps done made one slip after his first right step
  "too hard" (who is it, the jigsaw, a hide-and-seek search): his first right step had earned one allowance, the slip
  belonged to the next. Count the step he is on too (E × min(1, progress + unit); hide and seek: the hider he seeks).
  And an allowance per success in a window ("three wrong beyond those of the finds in 30 s") grows with how well he does
  until it never fires: count the burst since the last success instead.
- **"Doing well" must be the game's own expectation, not a share.** "Under 60 % done or as many misses as hits" called a
  normal hide-and-seek search (empty covers are how he searches) and any song before its third tune (progress moves a
  tune at a time) too hard. The level rule already knows what a rung allows (`spec.E`); use it, per game where the game
  counts differently (hide and seek: covers per hider found). And a sign about leaving must check that he left: a game
  that ended by itself (the song's kind end, a pop-up, a cap) set it.
- **Mutants show which lines no check reaches.** Six survived whole files: `_took(null)` in `wrong()`, the hints at the
  friend's step, the `friend` flag of tic-tac-toe and connect four, the act-out at 4 pictures, the song's pause, the
  song's "after the first tune". Each now has a check that kills it; a note that claims a rule names the check.
- **Know the browser floor before calling a call "too new".** The review flagged `findLastIndex` as the only ES2023 call;
  but the game already needs Safari 15.4 / Chrome 98 (`Array.at` in the save's sanitize, `structuredClone` in
  `species.js`), and `findLast` is within it. What is past the floor throws on a tablet that runs everything else, at
  the moment it runs: `npm run check` refuses `toSorted`, `toReversed`, `toSpliced`, an array's `with()` (Safari 16) and
  `groupBy` (Safari 17.4) in `src`.

## A merge in a worktree committed a symlink (30 Dec 2026, the games' prizes)

- **`node_modules/` in .gitignore does not ignore a symlink.** The worktrees get `tools/sim/node_modules` as a link to
  the main checkout's, and `git add -A` in one committed it (mode 120000; the trailing slash matches only folders). A
  checkout of that commit would have replaced the owner's real folder with a link to itself. The reviewer of the saves
  found it, not a test. The pattern is `node_modules` now; still add files by name, and `git show --stat` a merge before
  pushing.

## Three helpers' node suites at once ran the machine out of memory (30 Dec 2026)

- One node test file (happy-dom and the whole game) takes 0.6–1.5 GB; `npm run test:node` runs 4 at a time. Three
  helpers each running the full suite (plus a pace run) passed 16 GB, and the kernel killed a test process. A killed
  worker looks like a crash with no FAIL line, not like a failing check. With more than one session or helper on the
  machine, run the suite as `JOBS=2 npm run test:node` (tools/sim/run.mjs reads `JOBS`), and rerun a file that died
  without an assertion alone before calling it a failure. Reviewers: single files, one at a time.
- **A file killed by a signal was counted as passed** (30 Dec 2026): node out of heap aborts (SIGABRT) and the OOM
  killer sends SIGKILL; both close the child with `code === null`, and `tools/sim/run.mjs` only counted a non-zero
  code, so the full CI run said "0 failed" for a level-rule.test.mjs that died before its last checks. run.mjs now
  counts a signal as a file that did not run to its end.
- **Each game the harness makes stays alive** (about 7 MB after a collection: its happy-dom window, the scene, its
  timers). level-rule.test.mjs opens a fresh table for every case and made hundreds at the nightly's SEEDS=10: 4 GB
  of heap, then the abort above. `makeGame(...).close()` lets one go (the window's timers stop; never use that game
  after it); level-rule's `labTable` closes the game before. A file that makes many games one after another does the
  same; a file that holds two at once (two devices and a link) closes each when it is done with both.
- **…and `await` it: node 24 lets the page go only on a turn of its own** (30 Dec 2026, the full CI run after the
  close() fix still ran out of heap). A closed happy-dom page is let go once node's event loop reaches a timer; level-rule
  made its next game at once and stepped it synchronously, so it never did. Node 22 (this container's `node`) freed the
  games anyway and the file peaked at 806 MB at SEEDS=10; node 24 (CI's `/usr/local/bin/node` on ubuntu-latest) kept
  every one, 8 MB a game (100 games: 863 MB). `close()` is async now and waits for that turn. **Measure memory on CI's
  node**: `npm pack node-linux-x64@24` in the scratchpad (from the package registry; never in the repo) gives a node 24
  binary; `--expose-gc` and `gc(); process.memoryUsage().heapUsed` after each game shows a leak in a minute. A file
  that passes here can still die on CI, where the heap limit is also lower (about 4 GB against 8.6 GB here).

## The opponents at the table and his rung: what the checks taught (#189 step 4, 30 Dec 2026)

- **Count his blunders before the bot sees his cards.** Memory's `blunders` reads the bot's mind; shown his two cards
  first, every pair he turned looked like a pair he knew, and every miss like a blunder. The check that pins it counts
  on the board itself (the table's `seenAt`, before each tap) and compares with what the game hands the ladder.
- **"Clean" needs a moment to be clean in.** A toddler's win at rung 0 had no blunder because no moment for one ever
  came; with the extra rung for a clean win he left the floor too fast. Clean now also needs a decision (`dec ≥ 1`).
- **A draw is not a soft result at the floor.** Memory at 4 pairs with take turns drew 45 % of the toddler's games,
  which the owner does not want at the easiest levels; an odd number of pairs cannot draw.
- **A test that times "within 2 s of its turn" fails for reasons that have nothing to do with the bot.** The drop came
  at 2.35 s whenever its feeling about his move delayed the "hmm". Measured from the "hmm" (the event that releases
  the move), the bound is tight and the mutants of other files stopped "failing" it.
- **A guard for a slow machine needs a test on a slow machine.** "One slice a frame" and "the thinking face past the
  hmm" never fired on this fast clock: the top rung is done in 0.08 s. A scripted search of 150 frames (the plugin's
  `think` replaced) runs past the "hmm" and catches both. A clock that counts positions (1000 or 100 a ms) makes the
  slice check independent of the machine.
- **A bot's run of pairs at 15 pairs is longer than a 30 s wait.** A test that waits for his turn must wait for a whole
  run of the opponent at the top (150 s of game time), or it stops playing and the game never ends.
- **Its winning move is no decision** (the review of step 4). "A moment for a blunder" counted the move that ends the
  game with his win, so every won game had one and every blunder-free win was clean: 41–74 % of the toddler's wins at
  rung 0 by that alone. A rule that adds "and something happened" must not count the thing that always happens.
- **A field nobody sets any more reads as its default everywhere.** The tells read `g.s`, the old skill; after the
  ladder no game set it, `undefined ?? 0` was under 0.6 at every rung, and the top rungs' fair fight gave its squares
  away. When a field goes, grep for its readers; a check at the floor and at the top of each ladder now pins the rule.
- **"Memoised" is not "cheap the first time".** Tic-tac-toe's memo made every move after the first a lookup, so the
  first one (the whole game: 15–35 ms here, several times that on a tablet) went unnoticed in every test that timed a
  warm module. A check on a module loaded afresh (`import('…?fresh=…')` gives a new instance with empty memos) and a
  count of work, not milliseconds, catches it on any machine.
- **A hand case pins only the side it reaches.** `Math.min(STEP0, …)` and `DOWN2` survived because no case had three
  wins in a row at a step of 2 or a second loss at those games, and "a loss after a win" passed because a draw earlier
  had already reset the run. Each constant needs a case that would move if it changed in either direction.
- **A record made by opening a game is not a level.** The link sent rung 0 for a game opened and left at once, which
  arrived with a 1-rung step instead of a new record's 2 and made the longer link; "never played" in the notes meant
  "no record", which the code did not.
- **A state flag needs a check where it bites.** `wait` not cleared made the dinosaur mark its own square every frame
  after a waited move; every check counted moves, wins and work, none looked at the marks themselves. Check the effect
  (each mark on an empty square, on its turn, one a turn), not only the counts around it.

## The games' first-game lessons and game wishes (#191 phase 2, #217; 30 Dec 2026)

- **A hand must point where a tap does what it shows.** Hide and seek's lesson hand first went on the most visible
  hider's hit sphere farthest out of its cover; in his park another hider stood in front of it there, and a tap on the
  hand found that one instead. The hand's point is now checked with the game's own picking (`HideSeek._finds`, the same
  as `tap`), and the lesson aims at the most visible hider a tap can find. A node check that taps at the hand's point
  (`hide-lesson.test.mjs`) found it; one that tapped "the hider" by the test's own picking would not have.
- **One thing pointing at a time, also against a game's own hints.** A lesson hand and the table's hint ladder (the
  glow, the footprints, the friend's step) on the board together tell a toddler two things. Every lesson hand hides while
  `T.lad.on`, and hide and seek's stops once its peeks start; the "ignoring child" checks count frames with both.
- **A game's modules come late in the browser.** `Table.games()` lists only the games whose plugin is loaded; on a fresh
  page that is memory alone for a few seconds (the lab's module loads in the background, `_gamesUp`). Game wishes pick
  from `games()`, so they are never for a game the table cannot open yet; a node test does not see this (the harness
  loads the games first), a browser screenshot did.
- **A test slot is one per process** (as `table-ownpark` found): the park's lessons and the lab's "no lessons" checks
  are two files (`games-lessons.test.mjs`, `games-lessons-lab.test.mjs`); a second `makeGame` with the other slot in the
  same process quietly got no table.
- **A hand that shows the answer is help, for his level too** (the review of phase 2). The lessons were "never a hint"
  (#211) and so moved his level like any game: following who is it's hand, the third square or the fourth's column
  stepped the friend up (0.2 → 0.35). A lesson hand that shows a move (memory's card, connect four's first middle) is no
  help; one that shows the answer is: one flag on the ending (`shown`, `Table.shown`) that the level step reads as a hold.
  Ask of every new hand: does it show a move or this game's answer?
- **A guard twice is a guard no test can reach.** `Wishes._can('game')` checked night, a box and a flying box, and then
  `director.free('table')`, which checks all three again: a mutant dropping either survived every possible test. The
  doubled ones went (one rule in one place: `STAGE.table`), and each fact has a check that fails without the one left;
  the same for hide and seek's `done && res.star` (`res.star` is only for a finished game).
- **"Not the same twice" with one choice is "none".** Game wishes skipped the last game asked for only when another was
  ready; on a page's first minute (one picture made a call) the only ready one could be the last one: the same game
  twice in a row. A rule against repeating must say what happens when the repeat is all there is.
- **A visit's clocks start again together.** Back after ten minutes away the coach's per-visit caps started again, but
  the wishes' visit clock (`sessT`: no game wish in the first 2 minutes, no sleepy wish in the first) ran on from the
  last visit. One `Game.newVisit` now starts both; a new per-visit clock goes there.
- **A named hold belongs to a place.** The minute a games box holds the next moment back is for the table here; it held
  a nest waiting in another place too (59 s instead of 3). Letting it go on travel was the wrong fix: a trip there and
  straight back dropped it, and a nest due here landed 5 s later, under the table's first hand (#187's case again). The
  hold now names its place (`holdFor(why, sec, area)`, its end a game time): off elsewhere, on again back here. A hold
  for "until he does X" has two questions: where it holds, and what ends it; travel answers the first, not the second.
- **Two hands that each wait only for the other's gap take turns.** The coach's "one new thing at a time" lets the way
  out (`close`) through, as a way out is never held back; at the table's menu the ✕'s hand and the picture's lesson hand
  alternated (a picture at 1.5 s, the ✕ at 10, the picture at 15.6, the ✕ at 21 …): two lessons at once for a child who
  has not picked yet. "Never held back" is for a child stuck in a screen; the menu closes itself at 90 s, so there the ✕
  waits for the menu's own lessons (`gamePick`, a newly come game's picture). A rule that exempts something says where.
- **"All caught" covers only the mutants tried.** Round 1's mutants flipped whole conditions; the second review dropped
  one clause of an `a && b` (the move check, the square match) or swapped a narrow field for a wider one (`h.taught` →
  `this.lesson`), and those survived: no check played another square, a later turn, or a find before the hand. For each
  clause of a guard, a check where the rest holds and that clause alone fails.
- **A check of "unchanged" passes when the field is gone.** The lessons' hold was checked as the old staircase's `s`
  before and after; merged with the ladder (#189), `s` is undefined on both sides and the check still passed. A check
  that something did not move also checks that it is there (a number), or reads the field its own code writes.
- **A premise in a note goes stale when the order changes.** release.md said the ✕ needs no hand at the table because
  `close` is learned long before rung 22; the release moved memory to the second box, and the note's reason with it. A
  note that argues from "by then" names what it depends on, so a later change can find it.
- **A back-off mutant needs enough repeats.** The jigsaw glide's key per piece only differs from one key for the game
  at the fourth hand (gaps 8, 8, 12): a check that stops at the third cannot tell them apart.

## The integration's pre-push reviews: a lesson's free point, and a gate one path missed (#191, #189; 30 Dec 2026)

- **A lesson that scores changes the game it teaches.** Memory's first-game demo turned a pair for the dinosaur and
  scored it. Against the old opponent that was harmless: its catch-up saw the score and gave the point back. The bots
  of #189 cannot see the score, so the child's first game started 0–1 with four pairs left, and a toddler's first game
  went from 71 to 45 %. That is against the owner's answer 3 ("early on it must be obvious he can win"). Now the pair is
  set aside, as no one's, and one more pair is dealt so the pairs played stay odd. When a lesson acts in a game, ask
  whose point it is, and whether whatever balanced it before is still there. (Since #238 the lesson ends in a visible
  reshuffle instead: see "A lesson that looks like a move", 1 Jan 2027.)
- **A sim that leaves out the lesson checks a different game.** `ladder.test`'s first-game check passed because
  `lib-bots` `memGame` had no demo: it measured a game no child gets. The sim now plays the first game as the table
  does (`memGame(…, demo)`; the table's `childFirst = false` before it). A check of "his first game" has to play the
  first game, lessons included.
- **A rule in the notes must be in every code path.** skill.md says turn games get "random tapping (no step up)".
  skill.js keeps that rule for the games alone, but the table's `_level` hold never read `sig.random`, so mashing at
  tic-tac-toe or connect four moved the rung 0 → 1. A rule the notes give "to every game" needs a check in each place
  that applies it.

## The games' prizes: a tap the node page cannot refuse, and "once ever" needs a second visit (#217, 30 Dec 2026)

- **A node tap is dispatched on the element, so it cannot see CSS that refuses a finger.** The prize's box had
  `.prizebox { pointer-events: auto }`, but `#hud > * { pointer-events: none }` outweighs a class by its id: a real
  finger fell through the box to the board, and it only ever opened by itself after four seconds. Every node check
  passed (happy-dom has no cascade for `pointer-events`; `el.dispatchEvent` reaches the listener anyway). The browser
  step's `tp.mouse.click` on the box's middle found it, together with `document.elementFromPoint` there. A new thing a
  child taps in the HUD needs `#hud > .thing { pointer-events: auto }` (as `.bar`, `.right` and the others), and one
  browser step with a real click, not a dispatched event.
- **"Once ever" needs a second visit in the test.** With "at most one a visit" in the same rule, a second ten in the
  same visit gave nothing because of the visit flag, and a mutant that dropped "not his already" passed. Test a
  once-ever rule where every other gate is open: a new visit, the pocket open, the count past ten.
- **A test of "waits for the box" must leave the box untouched.** A tapped box is over in 1.4 s, before the menu's own
  delay, so a menu that never waited passed. Only a box left to open by itself (4 s + 1.4 s) shows the wait.
- **"Stored at once" is tested by reading the stored save before the next autosave.** `persistSoon` and `persist` look
  the same in a stored save read a few seconds later; set `saveT = 0` and read the store at the decision.
- **A guard another guard covers is a mutant that cannot fail: take it out.** `sig.done && sig.star` (a star needs a
  finished game), the table's `seat`/`start` finishing a box (the menu, the only way to them, waits for the box) and hide
  and seek's own night branch (`Game.setNight` finishes any box) were all equivalent; each went, with a note in the code
  where the covering guard is.
- **One node test file: `npm run test:node game-prize`** (or `node --import ./tools/sim/register.mjs tools/sim/<file>`
  with `SEEDS=` and `PART=`). `node tools/sim/x.test.mjs` alone fails with a WebGL error: `run.mjs` adds the import.

## Spot the difference's longer ladder (#194, #189 step 6; 30 Dec 2026)

- **A ladder that grows below its floor moves every record a test writes.** Once the game says its ladder's version, a
  record without one is the old ladder's and is mapped one rung up: `level-rule`'s "rung 2" games played rung 3, and my
  own probe of random tappers measured rung 1 and called it rung 0 (its "level went up" was the mapping). A test or probe
  that sets a level says the version (`{ v: SD.skill.v, … }`); the old cases moved one rung up, where the same paintings
  and numbers are.
- **A per-difference rule is coarse at the floor.** "At most 3 taps a difference" let a child who patted one wrong spot
  five times keep his star at 3 differences (8 of 9) and lose it at 2 (7 of 6). Counting tries (a run of taps on one spot
  is one) fixed the case without loosening the rule for a tapper who moves.
- **"The same spot" measured from the last tap chains.** Taps 50 px apart are each "near the last", so a slow sweeper
  would have made one try of a whole row. Measured from the run's first tap, a smear is many tries. The calm-down had
  the mirror bug: "a puff at another place than the tap before" never counted a finger smeared over the picture (each tap
  22 px from the last), the very mash it is for. One definition of a spot now serves both (`newSpots`).
- **Near the packing limit, a rare fallback is the first sign.** Ten differences with gaps checked over every picture
  shape fill about half a picture, the limit for random placement: a painting worked 1–3 % of the time at a place, and
  1 deal in 1 560 fell back to a lower rung. Spacing by the rung's own (smaller) circles, 300 tries a place on the top
  rungs instead of 80, and 0.75 × at the top made the fallback go (none in the nightly's 5 200 deals).
- **Fewer differences, more luck.** Two big ones at the new floor need only two lucky taps: random tapping at 1–3 a
  second that wins before any sign can show went from about 1 game in 60 at the old floor to 1 in 12. Measure a new
  floor's random play, not only its children who look.
- **A whole-game check does not pin a rule's edges.** The mash and children checks passed with 5 puffs to a burst, a
  200 px "spot", a spot measured from the last tap, a bump counted as a try, the top rungs spaced by the bottom rungs'
  circles and kinds not filtered by rung (mutants): a game of random taps has the calm-down either way. Each rule got a
  check at its edge (the second puff does not rest, the third does; tries of hand-made tap lists; which kinds a rung may
  deal; the tries a top-rung painting needs).
- **A test child must tap like a child.** The test's patter hit one spot within ±5 px, so "patting one spot never rests
  the pictures" held in every test and failed for a real toddler, whose pats scatter a fingertip or two (sd 12–18 px):
  the review's probe rested the pictures in 10 of 18 such games, and 2 of 6 at the floor lost the star. Give a test
  child the scatter a real one has (`spotdiff-table` now pats at sd 12 on both pictures), and measure a radius from the
  middle of the taps so far, not from the first (an outlier first tap made every later pat a new spot).
- **When a radius grows, a test's "different spots" can quietly become one.** `level-rule`'s "4 taps a difference"
  game put its three puffs 48 px apart; once a pat was 48 px, they were one try and the game paid its star. Space a
  test's distinct taps far beyond any radius the rule may grow to (120 px there), and say why next to it.
- **A pause drawn in CSS must end with the game's clock, not its own.** The lids were one 1.4 s CSS animation while the
  rest ended on game time, which runs slow below 20 fps: on a slow tablet the pictures looked open while taps still did
  nothing. Now the lids close and stay (`forwards`) until the game ends the rest, then a second class opens them.

## The longer ladders, game by game: what the checks taught (#189 step 6, 30 Dec 2026)

- **A sim that leaves out the game's own adjust measures a different game** (again, as memory's lesson above).
  `tools/whois-sim.mjs` never applied who is it's `SKILL.adjust` (a game with two digs scaled to one dig's time, a wrong
  pick never up) nor its played well. On 7 rungs it did not matter; on 15 the detail child stalled at rung 11, its
  two-dig games "slow". With the table's own steps in the sim he reaches 14 by game 18. A sim of a game alone has to
  run `adjust` and `playedWell` as `table.js` does.
- **Two seeded generators can line up.** The slow random picker of `whois-rules.test` drew his picks from a minstd
  stream (`z × 16807 mod 2³¹ − 1`) while the game dealt from the harness's mulberry32. With the floor at 2 pictures,
  park 3's picks fell on the right picture in 12 rounds of 13, and the "random" picker climbed to rung 3. Nothing in
  the game was wrong. A test's "random" child gets its own mulberry32 seeded apart from the park, and a check that
  fails because a model player got lucky is a test bug.
- **A test that draws with the game's own helper cannot see that helper drop a knob.** The dig's bone count in node
  rebuilds the drawing with `whois.js` `digArgs`; a mutant that drew every skeleton grown-up and facing right passed,
  because the test's copy did the same. The test now takes the mirror and the stage from the deal itself, and the box's
  size is checked on its own in `whois-sim.mjs`.
- **Moving every old rung to a new number moves every test that named one.** "Rung 5 has 4 pictures", "a new save
  plays 3 pictures", "four = [5, 6]": each was a fact about the first ladder. Checks now say what they mean (the rungs
  with 4 rounds, the first rung with a look-alike) or name the rung through `OLD_TO_NEW`.
- **"Fewer pieces" is not the only way down once a size has several rungs.** The jigsaw's `choose()` cut a puzzle that
  did not fit to the highest rung of the next size down. With the empty frame (which needs room for the picture to copy
  beside it), a board that fits 4 × 4 with the outlines but not 4 × 4 with the picture went from rung 8 straight to
  3 × 3, rung 4, and its screen top hid rungs 5–7 that fit. A board now walks down rung by rung. The node check that
  found it was the screen's top on a small board; the browser smoke's phone and tablet would not have.
- **A module-level "last screen" leaks between node tests.** The jigsaw's `skill.top` comes from the last board laid
  out (`fits`, as on a page). In one node process every later park inherited the previous park's phone, so a check of
  "the biggest puzzle on this phone" played 3 × 3 because the phone before was small. The test kit forgets it with the
  records (`_fits(null)`), as a page opened at that size would.
- **A record written without a ladder version is read as the first ladder's.** The song's node checks wrote
  `{ lv: 0, sd: 0.5 }` and, after the longer ladder, played 4 stones, not the new floor's 3: the shared rule's `clean`
  mapped the unversioned record through `OLD_TO_NEW` (as it should for an old save). A test that means a rung of the new
  ladder writes `v: 2`; one written on the first ladder names its rung through `OLD(r)`.
- **"Expected time grows up the ladder" is not a rule every ladder keeps.** Where a rung adds stones and shortens the tune
  (the song, 4 stones × 3 notes → 6 × 2), a game takes less time than the rung below; the check holds T to grow only where
  the stones stay the same.
- **A knob the place has no room for does nothing, and one seeded draw can hide that.** Hide and seek's "more spots"
  (12, 14) first measured 3 + 7 in the lab's valley with a test's own seeded draw, against 3 + 3 below; 40 rounds with
  the game's own random gave the same 3–6 props at both rungs. The picture has room for about nine spots across (two
  in one line of sight crowd each other), and one greedy placing finds 3 to 6. Now the best of 3 placings is kept on
  those rungs (about one spot more a round, 20–35 ms in node at the round's start). A knob's effect is measured as an
  average over many rounds of the game's own draw, and in more than the lab's one place: a full park's desert gains 2.5
  spots, its beach 0.4, and the top rung's "back of the place" adds nothing in the lab's valley but a bush in three of
  the five places of the scenario `everything`.
- **A lesson's hand and the game's own hint can meet when a rung moves the hint.** The first-game hand taps at 8 s and
  again while he looks, "until the peeks start"; it was stopped only by its own `when`, checked when it shows. At the
  new floor the peek came at 20 s, as the hand's third tap began, and both pointed for a second and a half. The peek
  now takes the hand away itself. A timing change in one system needs the checks of the other one that waits on it.
- **"Has no level" and "level 0" were the same value.** Hide and seek's own record wrote `level: 0` for every new
  player, so after the longer ladder a new player and an old save at the old floor (now rung 1) could not be told apart.
  Its game count tells them apart: the level is read only once he has played a game (`rounds`; wave 1 raised both
  together). The same for the shared rule's records (the review of #194): one never played (`n` 0, made when a game
  opened) at the old floor starts on the new floor instead of being mapped up; one with no count at all (a transfer
  link's) is mapped. Where an old field's default doubles as a real value, a migration that maps values needs another
  field that says "never used".
- **A missing table must not tag the record new** (the review of step 5): `skill.js` `clean` walked the versions with
  `remap`, which returns the level unchanged without a table, and then tagged the record with the new version, so a
  later copy with the table would never map it. The walk now stops where a table is missing, and `save-compat.mjs`
  checks every game's spec of a grown ladder has a table for each older version.
- **A cap that depends on the screen must not clamp what is saved** (the review of step 6). The jigsaw's `skill.top`
  became the screen's, and `adapt` used the same `top` to clamp the record: a phone turned upright for one game lowered
  a level for good. A number that is true "here, now" (a screen, a device) may limit what is dealt; the record is clamped
  only by what is true everywhere (the ladder's own top). Check it by changing the screen mid-game and reading the save.
- **"Spread evenly between the new places" is not "the same difficulty".** A level is played at the rung it rounds to,
  so a mapping must keep that rounding: a level in the top half of old rung 3's band landed above new 6 (where old 3
  went) on a rung nobody had played. Test a mapping by the game it deals, not by the number it gives.
- **A game that ends by itself on a failure must not score as finished.** The song's kind end went through the
  finished path, where being quick is a bonus; failing fast earned it, and a player stayed on the rung he kept failing.
  An ending that means "too hard" says so (`sig.failed` → struggled) rather than leaning on error counts.
- **A guard that blocks one direction must say which results it trusts.** "A cut game never moves him down" was meant
  for a good game on a small puzzle, but it also held a child who did badly there on a rung too hard for him, and the
  cap and the gallop still read the cut game as a full one. For a game that says little, list each thing the record
  takes from a game (level, cap, sureness, scores, run, fall) and decide for each. And the target: a game on a rung far below
  his level pulls him towards that rung, so a little slow there was a big fall (10.2 to 8).
- **A test file that does not load prints no FAIL.** A check's title in single quotes with "song's" in it stopped the
  file at its first line, and a grep for FAIL found nothing, read as a pass (twice in this project). Read the exit code
  and count the ok lines (`node --check` on an edited test file first).
- **A mutant run must not use `git checkout` on a file with uncommitted work.** Restoring the file after a mutant
  restored it to the last commit and threw the fix away; the next mutant then "failed" on the old code. Commit the fix
  first, or restore from a copy.
- **A test that grabs something moving must aim from where the game holds it.** The jigsaw's "caught mid-slide, dropped
  on the frame again" step put its finger on the end of the slide (`J.mid`: the game keeps a sliding piece's end there)
  and moved it to the other place's middle; the game holds a caught piece where it is drawn, so the piece landed a
  quarter-slide away from the finger, and on seed 7 inside its own snap (58.2 px of 58.5): it went in, and the full run's
  ten seeds failed (31 Dec 2026; one seed hid it, and it predated #189 step 6). Aim with the held offset (`drag.dx`), as
  `catchIt` does.
- **A smoke step puts down what it will touch where it can touch it.** The toy-box step let the game drop the trampoline
  anywhere in ±0.4 of the park; on a phone held sideways part of that is under the buttons or off the screen, and in one
  full run in a few no point on it took the finger (#225). Put it down by a screen point on the open grass, as a finger
  does, and log where it lay when a step finds nothing.
- **A level read from outside goes through the game's own reader.** The grown-ups page and the scenarios' pickers (#228,
  #229) read and set the games' levels from `src/scenes/games/levels.js`, never `rec.lv` directly: a record of an older
  ladder (most of the nephew's, the day the ladders grew) means another rung until `skill.js clean` maps it, and a level
  set with the old record's last rung or cap left in it is not the rung the next game deals (the first version kept them
  and its check, starting from empty records, passed anyway: start a "set" check from a record with a history).
- **The node harness has no test slot.** `Game.labOn()` is false there whatever the save says (engine/slot.js reads the
  address once): a check of what the lab shows sets `G.labOn` itself and says so.
- **`??` lets an empty string through.** `slot.js` read `P.get('slot') ?? (try ? 'try' : null)`: `?try=x&slot=` gave `''`,
  no slot, and the scenario was written over the child's own park, photos and all (#230, older than the levels work that
  its review was for). A rule that keeps something away from the real save is decided by what must hold ("a try plays in
  the try slot"; "an address that asks for a test slot never gets the real park": `?slot=Try` from a capitalising
  keyboard was the real park too), not by which parameter happens to be there, and checked once more where the write
  happens.
- **Counts in a record are not always disjoint.** ladder.js counts a game he left while behind as `left` and `lost`; the
  first page added them into "2 games" for one. Build a test record with the game's own writer (`LAD.ladder(id).end`),
  not by hand: the hand-made `{left: 1}` was a record the game never writes, and the check passed on it.
- **Words about a rung are claims.** The first rung words read one knob of each ladder ("blocks every line" at a rung
  that misses one diagonal in ten, "tunes of 2 notes" for a game of 2-, 3- and 4-note tunes). Read every knob a phrase
  speaks for, and pin the rungs where two phrases meet in a check.
- **Profile a slow test before cutting what it checks** (#226). Three helpers made the heaviest node files cheaper, and
  `node --cpu-prof` showed each the same thing first: 40–55 % of a games file's time was spent drawing pictures nobody sees.
  Node draws no pixels, so every icon came out empty, counted as failed, and `icons._cached` built the dinosaur model
  again at every ask, twice. The fix belongs in one place, the harness (`makeGame` keeps the first drawing), not in a copy
  per file: thirteen files had grown their own memo of `icons.dino` before anyone measured why they were slow.
- **Start a case from the state it needs, not from the walk to it** (#226). A baby 84 minutes old is a save with that age,
  not 90 minutes of play; a level is a record set at the menu, not games played up to it; a resize is the same park turned
  to the case's size. Prove the shortcut keeps the claim: the rows must match the old way (`FRESH=1` in level-rule and
  song-table brings back a park per case), and a mutant the old file caught must still fail the new one.
- **A fresh park per case can test less, not more.** jigsaw-lab's dragresize made 16 parks a seed that all dealt the same
  jigsaw; one park, resized per case, deals 16. Give the shared park a row that proves each case starts as the first did.
- **A loop bound past the game's end is a hidden wait.** whois-rules' random child looped `k < 4` over a 3-round game, and
  `until` quietly spent its whole 30 s after each of ten games. Loop over the game's own count; a wait that is expected
  to run out is a cost, not a check.
- **A test-side copy of the drawing can be made exactly faster.** lib-hide's soft measure keeps a depth buffer keyed on
  every number its pixels depend on, and `SOFT_CHECK=1` draws every picture the old way too and fails on any difference.
- **"Is a box under that corner?" is a question about its outline, not its corners.** hide and seek asked whether any
  of a hider's eight projected box corners lay right of and above the ✕'s corner. A box seen from above can reach there
  with its right-most corner low and near and its top-most corner far and to the left: no corner inside, the box
  overlapping. The browser step measured the outline and failed now and then (the nightly of 31 Dec 2026, a peek under
  the full-screen button on a phone). A node sweep over positions and turns found 34 such poses that the corner rule
  missed (`hide.test.mjs` part 8). A step that passes alone and fails in the full run is often a real rule caught at an
  unlucky angle, not noise.
- **"What counts as cover" is a claim about the eye, and a threshold in code is easy to forget.** Hide and seek's measure
  left out every mesh under 0.95 opacity, meant for glows and rings. The rainbow decoration's bands are 0.9: to the eye
  solid, to the measure glass, and on the easiest rung a dinosaur lay all but hidden behind them (the owner's play test,
  31 Dec 2026). No test saw it: the node tests drew by a copy of the same rule, so they agreed with the game, and no
  test park had the rainbow standing. Now one function (`hide-spots.js seeThrough`) serves both, and a test draws the
  suspect thing as the eye sees it (made fully solid) and measures again. When a test copies the rule it checks, it
  can only find the game's slips, not the rule's.

## A house rule the owner agreed to was invisible in the game (#234, 31 Dec 2026)
- Memory's "take turns" at rungs 0–1 was the owner's own answer (levels.md §6, 30 Dec), and still, playing it, he could
  not tell whether a pair passing the turn was the rule or a bug, nor whose turn it was. A rule decided on paper is not a
  rule the player sees: the game showed the turn on the board (the cards breathe, the board dims) and a soft ring on a
  badge, and nothing at the one moment the rule acts. What fixed it: show the rule where and when it acts (a sign on the
  finder's badge right after the pair, the turn moving as a ring that flies, or staying), say it once in words for the
  child ("Your turn!", "Again!"), and show it once up front when it is new (big on the board as the game starts). For the
  next rule that differs from what grown-ups expect, plan its sign with the rule.
- The pointing hand of a "go on" lesson must be a `move` cue: the coach keeps 3 s between two hands, and the hand that
  taught his last card had just gone, so the go-again hand came 2 s late and the node check caught it.
- A browser step that measures a CSS sign or a ring in flight sets its animation by hand (`a.currentTime = duration ×
  0.5` for a sign's steady middle, `finish()` for a transition's end) before it reads the box: the page waits in game
  time, which ran ahead of the CSS clock, and the first run read a sign at a third of its size and a ring halfway.
- The review before the push found what the green checks could not see, and each is a rule for the next sign or line:
  - A line that waits ("Again!" after the pair's name) belongs to its moment: one waits at a time, and it is dropped
    when the moment has gone (he turned a card already, a new game, the end). Before that, a quick child heard "Again!"
    after his next two cards, and once after the last pair. At the wait's limit it is dropped, not said over the name.
  - "Is the voice busy" must count a clip still on its way: a line's clip is fetched and decoded the first time it is
    said (up to 2.5 s), and a line said meanwhile stopped the name before it was heard.
  - A node check of "said after the name" needs a voice that takes time: in node nothing is ever talking, so the check
    passed even for a line said at once. `memory-turns.test.mjs` gives the voice 2 s a line (the names' clips take
    1.4–1.8 s).
  - A sign over the board must not hide a move: the rule sign covered the middle cards, where the very first game's
    shown pair always lies. Its first move waits for the sign, the shown pair has none, and his own first card takes it
    away. Also check a sign against every other path that reaches the same moment: the first game at rung 2 showed ↻
    and then ⇄ on its pair, the very confusion the owner reported.
  - Spoken prompts are for his own moves: "Again!" in the dinosaur's turn invited a tap that only wiggled.
  - A second, short review of the fixes found a check that could not fail: "your turn!" came 1.67 s after the name
    anyway, longer than the test voice's 1.6 s, so it passed with the wait taken out. A timing check needs a margin
    that the thing it guards is the only way to meet (the test voice now takes 2 s, longer than any name). And "seen"
    must mean seen: a sign a quick child tapped away after 0.1 s had counted as shown for the rest of the page.
  - Trade-off kept: a waiting line is dropped, not said, when the voice is still busy at 2.5 s. A device voice that
    reports `speaking` for ever (seen on some Android Chrome) or an audio clip whose end never fires (an iOS audio
    interruption) silences "Your turn!"/"Again!" until the next line; the signs still show.

## The gift ladder in steps (1 January 2027)

The owner asked for "a little randomness" in the gift order, with the save not knowing about it. A game designer and an
adversarial reviewer checked the idea before any code; what they found shaped it:
- **A random pick in a saved game must not depend on anything that changes while the result waits.** The first plan
  hashed (seed, gifts owned); the reviewer's probe showed a waiting box changing its gift in 152 of 499 cases when a nest
  opened a place meanwhile, and in 251 of 597 when prizes counted. What works: a fixed order per park (a permutation from
  a seed that never changes: the first dinosaur's), handed out as "the first of it he has not got". Then only getting
  that very gift changes the next one, and a reload mid-reveal gives the same gift with nothing stored.
- **Rules that held for one written list must hold for every order the randomness can make.** Toys side by side, places
  out of order, three hats in a row: each is possible inside a step unless the steps' shapes forbid it. save-compat
  checks the shapes and then 400 seeds' orders against every rule.
- **A plain shuffle clumps.** Inside the old stretches 84 % of parks got 4–5 of one kind in a row (the designer's
  simulation); dealing the hats and the park things taking turns keeps it at two.
- **Tests that named a gift passed by the scenario's seed.** Once the order depends on the park, a test that expects
  "the pinwheel" passes only because most scenarios' first dinosaur has seed 10 (16 of 21). Compute the expected gift from the same
  pure function with the park's seed (`nextLadder(unlocked, parkSeed(dinos))`), or ask the ladder alone (no seed: the
  written order) and say so.
- **A "same after a reload" check needs room to differ.** In the first version it ran at a step with only two possible
  orders, and a mutant with a random part in the pick passed it (its draws happened to be 0). It now runs at the start
  of a step of six, for three parks with three different first gifts; a mutant that used the play clock fails it.
- **The node "reload" is not a reload.** It builds a new game in the same process, so module state (a cache, a salt
  taken from the clock at load) survives it. The pre-push review's mutant (a per-process salt) passed every check; the
  order is now also computed in a second node process and compared.
- **Key a step's shuffle by its content, not its position, and let nothing of the step before in.** Keyed by the
  step's number, inserting a step reshuffled every later step in every park (nothing lost, but the "easy future
  migrations" the owner asked for means an edit touches only what it edits). The second, focused review then found the
  same leak one level down: a step with as many hats as park things started with "the other kind than the gift before
  it", so an edit of the digger's step reordered the step after it (no toy between to reset it). The check of "an
  edit touches only its step" had only tried edits between toy steps; it now also edits there.
- **A pick from a list: give each item its own number, not an index into the list** (#236, the first hat). "Hat number
  ⌊r·n⌋ of the ladder's hats" changes most parks' first hat when one hat is added; "the hat whose own number (a random
  of the seed and its id) is highest" changes only the parks the new hat wins. save-compat's step-edit check now also
  asks that the first hat changes only to the hat the edit added (a mutant that mixed the list's size into the number
  fails it). And check the spread of a new random choice over many seeds before trusting a handful: five parks all
  swapping the drum and the seesaw looked like a stuck coin (it was chance: 1960 to 2040 over 4000 seeds).
- **A per-park order meets parks that already played another one** (the review of #236). Each park's own order is
  fine from the start; a park that got the written order until today has the trampoline at rung 4 while its own order
  puts the sandpit there, so the sandpit is its first missing gift and came straight after the trampoline. Check a new
  order against every old one at every depth ("old parks at depths stepping by 7" missed the rungs right after a toy),
  and look at what the old parks' runs actually test: there the first game landed between the two toys and hid them.
  And a fix must keep the invariants of what it fixes: the first version of the rule looked at his very last gift, so
  a game or a place arriving after a toy changed what a waiting box would hold (the focused review); it now looks at
  his last ladder gift that is not a place, and save-compat's waiting-box check runs on old parks too.
- **A pure module stays pure: an import can move when the page is read** (#236's fixes). ladder.js took the place list
  from save.js, which pulls in slot.js, which reads `?slot=` once as it loads. The node tests import ladder.js before
  the harness sets the page's address, so every later game in that process had no test slot and no lab (table-frame's
  friends got "no table"). The browser never noticed. ladder.js keeps its own PLACES (checked against AREA_IDS), and
  save-compat fails when anything ladder.js imports reaches params.js or slot.js.
- **A class that did nothing becomes state once a new rule keys on it** (the review of #235). Before the replay the
  song's stones shimmer one by one (`ready`, a one-shot animation); with nine stones the last one got it after the clear,
  which showed nothing for months. The breathing then skipped stones with `ready`, so the top stone never breathed
  again that game. A node check that counts a class says nothing about what a stone shows: count the stones that have it
  and none of the classes that win over it, and play the biggest board too.

## A lesson that looks like a move (#238, 1 Jan 2027)

- **A lesson step that looks like play has to end the way the game explains.** In the owner's words, playing memory's
  first game: "a Dino went first … got it right on the first try. Yet the pair did not appear on his side. They just
  disappeared". The lesson's pair was set aside by design, so the dinosaur would not lead before he had played. But it
  looked like a move of the game, and then broke the game's own rule (a pair goes to the finder's pile). Now the cards
  gather in a heap in the middle, are mixed and dealt out again, and the real game starts the way every game starts:
  the ring from the middle to him, the rule sign. A code comment that cites the owner's earlier answer is not the owner
  seeing it: look at a design rule from the child's side of the table.
- **An animation on an element beats its inline transform.** A wiggle on a card slid to the heap would have thrown it
  back to its place for 0.45 s. So the mix jiggles the card's inner part, and a tap during the mix gets the boop and
  the paw, never a wiggle. (It first did nothing at all; the pre-push review saw that "every tap answers" fell for 2 s.
  A guard that ends a tap early still owes it an answer: `T.nope(null)` is the sound and the paw alone.)
- **A heap is a layout too.** The heap's translate was measured from the cards' places; a turned screen moved the
  places and scattered the heap off the board until the deal. A transform that depends on the layout is set again in
  `layout()` (`memory.js` `heap`). And taps during a lesson say nothing of his play (`g.lesson`, `_tapSig`): a moving
  heap invites 20 taps, which counted towards "random tapping".
- **A mutant that survives can be the one game the check leaves out.** Clearing "the friend's step was his last" when
  the dinosaur's turn starts survived every tic-tac-toe and connect four case: there his own next move clears it
  anyway. It matters only in memory, where the game can end on the dinosaur's move while he wins on pairs. The check
  got memory's two cases, and the mutant died.
- **A helped ending still feeds the level: freeze the signals where his play stopped.** Hide's time-up pops were
  helped finds, so the round read complete: progress 0.44 became 0.67, a struggle read 'tired' and set a cap. What he
  sees at an ending (a party, the pops) and what his level reads (where he was) are two things; take the snapshot
  (`upAt`) at the moment his play stops. And a timer checked in one phase misses the others: the five minutes could
  run out between rounds, and the next round's pops came at the light, before any search (the review of 21cdacc).
  The second look (5706aff) found the same gap one step later: a check at the party's start misses the time running
  out during it, so look ahead by the wait (`NEXT_T`); and a snapshot taken at the time up misses his own finds during
  the pops, so mark what is not his (`upPop`) instead of freezing what is.
- **A new ending path owes the old one's waits.** `_endTogether` waited its own 3.6 s and cut memory's count of his
  pairs at "four"; `_end` took the game's `endT`. A second path to the menu must take every wait the first one has.
- **Checking the other games for the same kind of confusion** (a fresh reviewer, the same day) found no other lesson
  move that is taken away. It did find results that read as "it broke" or "that didn't count": hide and seek's
  five-minute cap cut in mid-search with no party (now the round is the last: the ones still hidden pop up one by one,
  then the big party; the round's bushes sink away instead of vanishing); the friend's last-rung step that won the
  game for him, followed by the friend being sad it lost (now a game played together: confetti for both, a cheer); a game wish that stays after a finished game not "played well" (#239); the song's dots
  that fill and empty (#240); and pieces that jump on a resize (#241).

## "He tried" is his own play, not the game's end (#239, 1 Jan 2027)

- **A game can end without him.** The first build of #239 read "a reasonable try" as "finished, not at random". Its review
  finished memory and who is it with the friend's steps (a finger beside the board every 10 s keeps the table open) and
  hide and seek with the hint ladder's pops, for a child who touched nothing: each paid the wish. The friend's help, the
  song's kind end and the five-minute cap all exist so a game never traps him; each also ends a game he did not play.
  Any rule that rewards an ending needs his own steps in it: `triedWish` asks two acts (and `QUICK` s of play where the
  game ended without his last step), the level rule's own "he played it" bar (`skill.js` `playT`, shared with `ending`
  and `quitSign`). `playedWell` had the same hole (a helped game with no act of his was "played well"); fixed with it.
- **The moment between the last move and the end.** The turn games call `T.finish()` 0.2–1 s after the last move and never
  report progress, so `_sigEnd`'s "the ✕ during the finale is a finished game" (`progress >= 1`) missed them: a ✕ there
  was "left". A plugin now says whether it is decided (`over`, or a `result` that is not null); memory's result is the
  score so far, so it has its own `over`.
- **A bar in seconds does not fit every game.** The fix's first bar (two acts and `QUICK` s of active play for any game
  the game itself ended) dropped the song's honest tries: its low rungs are a whole game in about `QUICK` s of active
  play, and its wrong tries are not in `acts`. Count his own steps (`ownSteps`); ask for time only where somebody else
  did part of it (the friend's help) or he left. And a turn game reports no progress, so "most of it played" needs its
  own measure (`share`: memory's pairs taken). A table of cases from the reviews' probes (`game-wish` section 11) now
  pins the rule down game by game.
- **Loosening a bar reopens what it closed.** Dropping the song's time bar to save the honest child let the masher back
  in (three wrong stones end the song kindly in ten seconds), and "one step of his" with help counted a wrong tap. Each
  review round found the hole the last fix opened; the table of cases now holds both sides of every edge (the honest
  child and the one who did not play), so a future change that moves one edge shows what it does to the other.
- **Node children play faster than children.** A who-is-it bot that picks the moment it can had 1.2 s of active play after
  two rounds, under `QUICK`: a check of "most of it played" needs a child who looks first (6 s a round).
