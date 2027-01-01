# Testing: the plan to make the tests fast and trustworthy (#184)

The owner (29 Dec 2026): the tests "are just too flaky and slow", a bottleneck. Keep the test cases, but get "fast and
high signal-to-noise" results from them. This file is the design. Three fresh reviewers looked at it first (read-only):
their reports are in `tests-review/` (1: where the minutes and the flakes go, 2: which level each check belongs at,
3: what in the game's own architecture makes it hard to test).

## What they found (numbers of 29 Dec 2026)

- **The full suite takes 41.6 min locally (median of 17 runs, `CPU=4`) and 26 min on CI.** The checks themselves are
  almost free: half the steps take under a second and add up to 5 % of a run. The time goes into reaching states:
  about 99 page loads (about 20 %), playing the long story up to a point, behaviour sampled at frame pace, and the game
  simulating at the speed software WebGL can draw it.
- **The full suite is mostly noise.** It was red in 20 of 27 runs since it got sections. About 1 failure cause in 5
  was a real game bug. The rest: timing (about 40 %: aiming in one page call and acting in the next, wall-clock waits,
  load), leftovers from earlier steps (about 16 %), wrong assertions, exact counts broken by new content. The one-minute
  CI gate is healthy: 61 of 62 push runs green.
- **Some checks pass for the wrong reason.** A wait that runs out is silent: `smoke-tug.mjs:270` waits 120 s for a tug
  that never starts on CI, every night, and "a reload in the middle of a tug" then passes with no tug. About 198 other
  `await wait()` calls and 28 `until(…).catch(() => {})` drop their timeout the same way.
- **About 84 % of the checks need no browser.** By what they assert: pure rules 4 %, the game loop without drawing 63 %,
  touch and camera geometry 17 %, layout and pixels 9 %, the real page end to end 6 %.
- **The real game already runs in plain node**, with no game code change: happy-dom for the page, a stub renderer
  (a loader hook), a 2-D canvas that draws nothing. Boot and a hatch in under a second; 300 game seconds in 1–1.7 s
  (180–400× real time). Real pointer events on its canvas work. The ball-at-its-feet step that failed on 29 Dec ran 120
  times in 2 s and never failed: the game's rule was right, the long page was not.
- **What makes the game hard to test** (game code):
  - One random stream for everything. `?seed=1` does not make a browser run repeatable: 58 % of the draws are three.js
    object ids, 38 % particles, about 3.5 % gameplay, and some are drawn on the wall clock (the music, the album).
    Doubling the particles moved the baby 3 m and changed its 5th wish.
  - The game runs free between two test calls (0–0.4 game seconds per frame, depending on load).
  - There is no official way to put the park at rest: the tests stub it by hand (`_checkMeter` 36×, 8 copies of a
    `quiet()`, `.frozen` 87×, 257 reaches into private members). A copy that misses one thing is a flake (#185, #179).
  - Input timing (double tap, pats, flicks) reads `performance.now()` and cannot be given a test clock.
  - Some logic still ends on the wall clock: a trip ends on a page animation, the grown-ups' page closes after 60 s,
    `SK.today()` reads the real date.

## The target: a test pyramid

| Level | What | Checks (est.) | Time (est.) | When |
| --- | --- | ---: | --- | --- |
| 1. Rules in node | pure functions: the level rule, deals, saves, the director's table, holidays | ~70 | < 30 s | on save, before push, CI gate |
| 2. The real game in node | the game loop, wishes, walking, touch rules; each test its own fixture and seed | ~550 | ~1–2 min | before push, CI gate; nightly with 5 seeds |
| 3. Browser, page opened in a known state | layout, what is on screen, buttons, pixels | ~75 | ~3–5 min | changed files before push, nightly |
| 4. End to end | boot, hatch, a reload, the offline copy, sound | ~60 | ~6 min | the quick smoke at CI, the rest nightly |

A full run would take about 12 minutes instead of 42, and the CI gate could hold some 600 checks in about 3 minutes
instead of 11 in one. No retries; at night a failure is re-run 10 times alone, to tell a bug from a flake.

## The steps, in order

**First principle (the owner, 29 Dec 2026): inject state instead of playing up to it.** Almost all the minutes go into
reaching a state, so every step that can should open the game already in that state: a fixture save (`?try=`,
`tools/fixtures/`), and later an official test hook that puts the park in a known, quiet state directly. A fixed seed
mostly buys repeatability (fewer flaky checks); the speed comes from skipping the setup and from running in node.

Each step keeps every existing case covered. **A browser step is deleted as soon as its node twin is proven**: the node
check fails on a mutant (the game rule it guards switched off or broken by hand, then put back) and passes on 10 seeds.
(Until 29 Dec 2026 the rule was a week of green nightlies; the owner then asked to move #184 up: "browser suite only for
layout and end to end — this is becoming more and more pressing".) What stays in the browser: layout and rectangles,
pixels, CSS animations, sound, the service worker, a real reload, and a few end-to-end walks (boot, hatch, feed, the
first session).

1. **Waits that run out say so; seconds per check; a JSON result per run.** *Tests only.* A wait that runs out prints
   `WAIT-TIMEOUT` and fails the step (or is counted in the summary where the wait is optional by design). Budgets in
   game seconds. Fixes the tug false pass and gives the plan its before/after measure.
2. **The node harness** (`tools/sim/`: happy-dom, the renderer stub, the canvas stub, a game-time clock for page
   animations) and `npm run test:node`. *Tests only (one dev dependency: happy-dom).* First ports: the open flaky steps
   (#179) and the #185 steps, then the pure checks out of the browser.
3. **The story in chapters** cut at its 9 save reloads (about 104 of its checks already load their own save), and one
   shared kit in `smoke-lib.mjs`: quiet the park, aim and touch in one call, the clock. *Tests only.*
4. **Port module by module to node**, slowest and flakiest first (species2/3/4 sample on the wall clock; the games
   lab's logic after the owner's play-test feedback has landed). *Tests only.*
5. **Game seams**, small and behind test flags, nothing a child sees changes. *Game code: after the play-test feedback.*
   - `?hold=1`: a frame never steps the game; only the test does (done 30 Dec 2026: `game.timeHeld`, `tools/sim/seams.test.mjs`).
   - A random stream per system (gameplay apart from looks), with named dice a test can force.
   - `game.quiet()` / `game.test.only()` instead of the hand-written stubs. (`game.quiet(keep)` done 30 Dec 2026, with
     `?fixed=1`, `src/engine/testflags.js`: the node harness's `H.quiet` is it. The browser kits' own quiets (smoke-touch,
     smoke-tug, smoke-together, smoke.mjs) each freeze, place or keep things of their own and still have their copies:
     move each to `game.quiet()` plus its own lines when it is next touched, and run its section.)
   - One input clock, and the tap rhythm as a pure function.
   - The trip and the page's idle close on game time (done 30 Dec 2026, with `?fixed=1`: `hud.iris` swaps at 0.48 s and
     ends at 1.12 s on the game's timers, the page's animations only drawn; `hud._now()` is the game's clock for the
     grown-ups' pages closing by themselves; `advanceUntil` no longer slows to frames for a trip. `seams.test.mjs` checks
     both (the pages stepping the game without the harness's page clock, which in node goes with the game's); story-areas
     lost its held-open iris. A browser step that holds a grown-ups' page open while it waits on the wall clock pins it:
     `game.hud.sheetAt = Infinity`. Under `?hold=1` a wait on the page alone never ends: wait with advanceUntil.) `SK.today()` honours `?date=` (done 30 Dec 2026: read when asked,
     as the holidays read it; `tools/sim/skill-date.test.mjs` plays three days away on the test's clock).
   - `whatIsAt(x, y)` split out of the pointer handler, so aim and touch are one call (needs its own review).
6. **The gates.** *Decided by the owner, 30 Dec 2026* (#184). The node tiers are in the CI gate, and a new feature gets
   node checks there (CLAUDE.md). The quick smoke runs with `?seed=1&fixed=1` and waits in game time (smoke-lib
   `gameWait`), now that the test flags are off on the live site (#218): 35 s instead of 40.
   - `npm run test:changed` (`tools/test-changed.mjs`; `-- --dry` only says which and why; `BROWSER=0` node only):
     the node files and browser sections that touch what changed since origin/main. A node file is picked when it
     changed, a helper it imports changed, or it names a changed module (its path, or the module's name as the start of
     the file's name); when no file names a module, the ones naming a module that imports it. A helper several games
     share (dino/skill.js) picks every game's files; a core module (the game, the engine, the harness) or a module
     nobody names picks them all. Browser: a smoke module its section, the games "games", other game code "story",
     css the whole suite. A help while working; the gates before a push stay as CLAUDE.md says.
   - The nightly's second look (`tools/rerun-failed.mjs`, after a red full run): each failed section once more alone
     (at most 3), labelled in the run summary "fails alone too" (real) or "passes alone" (a race with the sections
     before it: a flaky step, file it). A label, never a retry: the run stays red.

## Where it stands

- **Step 1 done** (29 Dec 2026, 7eb564f): waits that run out print `WAIT-TIMEOUT file:line`; every check line ends with
  its seconds; each run writes `test-results/<label>-<time>.json`; the tug reload step checks they really pull.
- **Step 2 started**: `tools/sim/` (the harness: `harness.mjs` `makeGame({ scenario, seed })` with `step`, `until`, `ev`,
  `xy`, `quiet(keep)`, `spotOn(a)`, and since 30 Dec 2026 `await close()`: lets a game go, for a file that makes many in a
  row, learnings.md (await it: node 24 frees the page only on a turn of its own); `run.mjs` runs every `*.test.mjs` in its own process, 4 at a time) and
  `npm run test:node`, in the CI gate. First two ports, the #185 steps: the ball at its feet (60 placements, 1.8 s) and
  the double-tap rhythms (8 seeds × 6 rhythms, 5 s). Each was checked against a broken game (the ball rule switched off;
  a third tap no longer calling the close-up off): both fail as they should. (Their browser steps went under the
  deletion rule above.)
- **Step 4, wave 1** (29 Dec 2026): the modules after the story moved to node, by the deletion rule: species 2/3/4,
  tug and the seesaw, the gift ladder's blocks (block3, gifts, gifts3), the toys put away (#127), the last two toys, touch,
  and hide and seek (`tools/sim/*.test.mjs`, 22 files, 3 seeds in the gate in about a minute, 10 seeds nightly in about
  two). Emptied in the browser: `smoke-seesaw.mjs` and `smoke-toysaway.mjs` are gone (their sections too); what stays of
  the others is what node cannot see: the models drawn in a real page, the pictures in the pockets, a new decoration's
  place on a phone, a real reload in a tug, real fingers (a food picture out of the pocket; a big toy onto the toy box as
  drawn, on a tablet and two phones), hide and seek's strip and table layout. **The full browser suite went from 39.8 to
  29.4 minutes** (local, 29 Dec 2026: the modules ported went from 626 s to 49 s; the games section 635 → 529 s). The
  story (552 s), the games lab (529 s) and the voice (146 s) are now most of what is left: the story is wave 2.
  The ports' review (fresh reviewers on the diff) found real holes, fixed: an error thrown in a game handler was
  invisible (happy-dom catches it: the harness now fails the run on any, `PAGE-ERROR`), the nightly ran only 3 seeds,
  and a few twins had gone weaker than the step they replaced. Twins still weaker than their browser step, on purpose:
  the toy cap's idle time is set by hand (not waited for), the old-save twins run `migrate` and the load, not the page's
  `loadSave` from storage, and the toy box strip is fixed at 100 px in node (its real place: the touch step above).
- **Step 4, wave 2** (29 Dec 2026, started): the story's game logic to node, in four stretches (lib-story.mjs is its kit:
  a new game from the egg, wishes, taps on a dinosaur or an element, a resize, a reload from the save). Alongside, the
  inline kite and toys sections went: `tools/sim/kite.test.mjs` (it found #202, a real bug: a runner held off the handle
  gave up and nobody flew) and `tools/sim/toys-cap.test.mjs`, each check failing on a mutant and passing on 10 seeds;
  both found a browser step that passed whatever the game did (`notes/learnings.md`). Then the director (its section
  and `smoke-director.mjs` gone: `tools/sim/director.test.mjs`), a box at bedtime (`smoke-nightbox.mjs` gone:
  `nightbox.test.mjs`, its reload is `reloadFrom`) and the owned timers (`timers.test.mjs`; the browser keeps only the
  picture that failed to draw, which needs real drawing). Two calls take a leaving dinosaur's timers back
  (`Game._detach` and `Actor.dispose`): a mutant has to remove both.
- **Step 4, wave 3** (29 Dec 2026, done): the games lab and the last modules. Who is it
  (`tools/sim/whois-rules.test.mjs`, helper W1: 11 browser checks twinned, 25 mutants; found #204) and the jigsaw
  (`jigsaw-lab.test.mjs`, W2: 15 → 18 checks, 30 mutants) are in; their browser files keep the pictures (pixels), the
  boards on real screens, the dig's real sand and one drag by the drawn rectangles. The later sights
  (`sights.test.mjs`, 25 checks: the story's `sightSteps` and the section `sights2`, which is gone; it added the rules no
  test had: not at night, not while a box flies in, a drifting first find pays, the free-star half minute), the
  "everything" park's rules (`everything.test.mjs`; the scenarios section keeps the test slot, a real reload, the
  pocket's first handful and the bell's real audio), the finger floor (`finger.test.mjs`, a probe: the browser's check
  could not fail) and the audience and the tent (`audience-tent.test.mjs`; both sections gone). A cap that guards a
  case the parks never reach (the trees' edge for the audience) is proven with a double mutant: the cap off and the
  spots pushed out (`notes/learnings.md`). Spot the difference (`spotdiff-table.test.mjs`, 14 checks; found #205) and
  copy the song (`song-table.test.mjs`, 8), W3; their browser files keep the pictures, the stones on a phone and the
  boards on real screens. The games table and its two-player games (W4: `table-lab`, 17 checks; `table-ownpark`, 1, its
  own process because the test slot is a module constant; `memory-play`, 3; `table-ttt`, 2; `connect4-play`, 4; about
  60 mutants caught): `tools/smoke-games.mjs` went from 389 to 186 lines and keeps the park's buttons hiding (CSS), the
  head where the camera draws it, the dressed card's pixels, the sounds, the menu and boards on a phone and a tablet,
  the rings row's place and hide and seek's buttons; `smoke-games-connect4.mjs` keeps the drawn counters and badge
  (the games section: 53 s with connect four). `tools/skill-sim.mjs` runs in `npm run check`, not here.
  - The games' release (#191, 30 Dec 2026): the rule alone in `npm run check` (`tools/save-compat.mjs`: the order, the
    ids, a park at every depth of the ladder with and without time passing, a park with everything, one dinosaur, the
    prices, `gameAt`; 15 mutants, all caught) and the real game in `tools/sim/games-release.test.mjs` (12 checks, about
    20 s; no test slot in its process, so the lab can never be on: memory and the button with the hand, the minute's
    hold, the menu with one twinkling picture and its hand, the next game's two gates, one dinosaur, every old fixture,
    an older copy's save, the lab outside a slot, the link, a park with everything, reloads, the night; 21 mutants, all
    caught). `SIM=1 node tools/pace.mjs` plays pace.mjs's children in node (about ten times quicker; `FROM=save.json`
    starts from a park); its "hand seconds" count mostly the hands on the park's own things (node has no layout for the buttons).
  - The release's phase 2 (#191, #217, 30 Dec 2026): `games-lessons.test.mjs` (7 checks in his park: memory's show and
    hands, never the pair of his first card, who is it's first round, tic-tac-toe's and connect four's line hands, the
    new game's hand, an ignoring child never held up, the hand never with the hint ladder), `games-lessons-lab.test.mjs`
    (1: none of them in the lab; its own process, as the test slot is a module constant), `hide-lesson.test.mjs` (3:
    hide and seek's first round, with the software pixels), `game-wish.test.mjs` (6: when a game wish may come, the
    bubble to the table to the pay, left early and mashed, hide and seek asked for, the cap, two hours at the table),
    `jigsaw-lab`'s part `again`; the shared kit in `lib-lessons.mjs`. 40 single mutants: 33 caught (one by a crash),
    6 equivalent (a guard twice: the cue's own `when`, `coach._want`'s learned check, the director's `free('table')`;
    each pair taken out together is caught, 7 double mutants), 1 left: the jigsaw glide's key a piece (it resets the
    back-off after each piece; no check reaches a long enough game).
  - Its review (30 Dec 2026): two reviewers' mutants left nine of `game-wish.test.mjs`'s guards and five lesson lines
    untested. Now: `games-lessons.test.mjs` 8 checks (a hand that shows the answer holds the level: the friend's
    staircase in tic-tac-toe and connect four (and the same win without the hand moves it up), who is it's `noUp`; a left
    game never counts; connect four's fourth up the first column, not the middle; memory's show not for a child who knows
    it; the way out at the menu), `hide-lesson.test.mjs` 5 (the hold, a left game, the ✕'s breath, a linked park,
    seeds 44 and 45 where the most visible hider cannot be tapped), `game-wish.test.mjs` 8 (every guard of `_can('game')`
    on its own, the visit clock after ten minutes away, never over a sleepy wish, the last game when it is the only one
    ready, hide and seek left and played badly, another game, the close-up), `games-release.test.mjs` (a nest elsewhere
    after a games box), `jigsaw-lab`'s `again` (the same piece's next hand: 8 s, not the fourth hand's 12). Guards that
    another guard already covered were taken out of the code instead (`_can('game')`'s night and boxes: `STAGE.table`;
    hide and seek's `done &&`). 35 single mutants on the new lines were caught (three only after a change to the test:
    the last game's pick pinned with the die, hide and seek's breath set by the game itself rather than carried over from
    the menu, and the hide and seek wish's part failing instead of crashing). That was not "all": the second review's
    own mutants left six (at SEEDS=1): tic-tac-toe's and connect four's "the square/column it showed, the turn it
    showed it" (no other square or later turn was ever played), hide and seek's `if (h.taught)` (no find before the
    hand), the ✕ cue's `when` (no game started while the hand was up or due), and nothing checked the ✕'s hand in the lab.
  - The second review (30 Dec 2026): `games-lessons.test.mjs` 9 checks (another square or column than the one shown,
    and the shown one a turn later, hold nothing; a game started while the ✕'s hand is up sends it away, one started a
    second before the next is due keeps it away; one lesson at a time at the menu: before his first pick only the
    picture's hand, a newly come game's hand before the ✕'s, its lesson known the ✕'s alone), `games-lessons-lab` (the
    ✕'s hand at the lab's menu, and no other), `hide-lesson` (a lesson game found before the hand does not hold the
    level), `games-release` (the games hold after a trip there and straight back: off there, on again here, a nest due
    here lands only after its minute). 22 single mutants on the new and the reviewed lines: 19 caught (three of the lab's
    only once the check listed every hand there, not only the ✕'s), 3 equivalent or nearly: an ended hold deleted or
    kept (it never holds again), the ✕ cue's `!fresh` (the new picture's hand has the higher prio and comes 1.5 s in,
    long before the ✕'s 10 s; the guard matters only if it cannot show) and `menu() &&` in its `when` (a game starts
    the table's idle clock again, so `T.idle > EXIT_IDLE` alone already fails). A hold with no place (`area == null`:
    everywhere) survived too, as no caller used it: taken out.
  - With #189's bots (the integration, 30 Dec 2026): the turn games' level checks read the ladder's `lo.lv` (the old
    staircase's `s` is gone; `s0 === s1` with both undefined held "the hold" for the wrong reason), and a held game is
    still counted, turns who starts and pays its star. Memory's first-game pair was set aside (no one's, one pair more
    dealt; the pre-push reviews: it was the dinosaur's free point), then the turn was his at any rung; since #238 (1 Jan
    2027) the cards are mixed after it and the real game is his to begin, so `lib-bots` `memGame` plays a plain game he
    begins and ladder.test's first-game check still measures what the child gets. A probe (not kept) played tic-tac-toe and connect
    four against the bots at rungs 0 and 3, seeds 1–4: every line hand shown pointed at his winning square or column,
    and the first-turn hand at the middle column.
  - The games' prizes (#217 decision 3, 30 Dec 2026): `tools/sim/game-prize.test.mjs` (8 checks, parts 1–7: the
    count, the tenth and its box, one a visit, cut short, night, hide and seek's bush and a decoration's way to the places
    tile, the decorations' taps), with `tools/save-compat.mjs` (the count's cleaning, the link, the ladder with prizes in
    `unlocked`) and `tools/check-outfits.mjs` (every prize builds, fits, answers a tap, is numbered in the link). 35
    single mutants on the new rules, all caught; nine only after a change to the test: the owner's 10 pinned (a check at
    9 → 10 passed with 3), "once ever" needs a **second visit** (in the same visit the one-a-visit flag hid a missing
    owned check), stored at the decision (read the stored save before the next autosave: `saveT = 0`), the menu waiting
    (only an **untouched** box shows it: a tapped one is over before the menu's own delay), night with the box **over the
    park** (with it on the board, closing the table already gave it), the sparkle after the ✕ (spy the sounds: the
    outfit alone is the same with or without the show), the dress-up tile's twinkle, a key with capitals. Three guards
    were equivalent and came out of the code: `sig.done &&` (`star` implies it), `Table.seat`/`start` finishing the box
    (the menu waits for it), hide and seek's own night branch (`Game.setNight` covers it). The browser keeps one step
    (`tools/smoke-games.mjs`, phone and tablet): the box on the board and a **real** click on it; it found that the box
    could not be tapped at all (below, learnings). The games section with it: 44 checks in 294 s locally (the new step 4
    to 7 s); the node suite with the new file: 78 files, 890 checks, 1120 s with `JOBS=2`.
  - The pointing hand (29 Dec 2026): `tools/sim/coach.test.mjs` (16 checks), `coach-feed.test.mjs` (10) and
    `coach-screens.test.mjs` (21), each check failing on a mutant of its rule (48 mutants, none survived) and passing
    on 10 seeds (about 11 s in `run.mjs` at 3 seeds). `tools/smoke-coach.mjs` went from 492 to 185 lines and from 44 to
    17 checks, 65 s → 23 s (local): it keeps the drawn places (the hand at a button as it pops in and its glow, at the
    food picture and the palm, inside the door, the binoculars' button, their ring, the ✕ and the sun), the ✕ itself
    (red, its size and place on a tablet and a phone, the album's) and real taps on the drawn ✕, a tile and the park.
    Four of its old checks could not fail on the rule they named (lines of the old file): 113 (no hand once feeding is
    learned: the leftover food ended the wish within a second), 277 (at most three slide hands a look: the way-out
    rule stopped it after one), 424 (the pile does not hold back the moon: it allowed 30 s, and a hold is 25) and 391
    (the sun's hand after 10 s untouched: held back by the sun not being ready yet). Their node twins can fail: each
    is caught by its mutant.
  - The last flaky browser steps (#179, #197): the sun's nod, the hoop and the ball pit's solo taps, the night tidy
    and the coach's door hand (`gifts-toys.test.mjs`, `coach-screens.test.mjs`), and the double-tap rhythms
    (`doubletap.test.mjs`); the browser keeps one real double tap. The stepping stones walking into a nest (#203) were
    found by porting: `fav-nest.test.mjs` tries every species on every seed.
- **Where step 4 leaves it** (29 Dec 2026): 13.1 min for the full browser suite (from 41.6), 175 browser checks; 54 node
  files with 642 checks in about 4 minutes locally at 3 seeds (73 s in CI before the last files). Steps 5 (game seams) and
  6 (the gates) are next; step 6 has a decision for the owner (below).
- Limits of node: no layout (`getBoundingClientRect` is zero), no pixels, no CSS animations (`animate` finishes at
  once), no sound, no real reload; `setTimeout` in game code runs on node's real timers, not the test's steps; games made
  one after another in one file share the modules' own state (`notes/learnings.md`). **The same seed gives the same park
  whatever ran before it in the process** (#210 item 11, 30 Dec 2026; `same-park.test.mjs` guards it): before, a part run
  alone (`PART=10`) saw other parks than in the whole file, for three reasons, each fixed. three.js's object ids drew 4 of
  the game's random numbers per object, and how many objects a game made depended on the module caches earlier games had
  filled (`tools/sim/hooks.mjs` gives the id maker a counter of its own, in node only). A model drawn once and kept for the
  process (the seesaw's seat sizes, the jigsaw's and spot the difference's pictures) drew its breath and blink only in the
  game that drew it (`PICTURE` in `src/dino/model.js`: a picture's model draws none). And the first game of a file opened
  the games table before the lab's modules were in, and stepped 8 frames more waiting for them (the harness loads the lab
  before any game: `loadLab` in `src/scenes/table.js`). Wall-clock timers draw none of the game's random numbers (0 of
  878,120 counted), and slowing module loads by 30–40 ms changed nothing. `untilAsync` waits for a module or
  a file on the wall clock once its game time is spent, and a wait that runs out prints `WAIT-TIMEOUT` and fails the run.
  An error thrown in the game's own event handlers does reach the test: happy-dom hands it to the window's `error`
  event, which the harness counts as a failure (`PAGE-ERROR` lines and a closing `FAIL`). The visitors (`tools/sim/visitors.test.mjs`: 13 checks, 10 mutants caught; the browser keeps the perch's picture and a real click on the Pteranodon, 50 s → 11 s) and the holiday gifts (`tools/sim/holiday.test.mjs`: 10 checks, 13 mutants caught; `tools/smoke-holiday.mjs`, 36 s, is gone) followed. Two survivors stay on purpose: a holiday box always has an id, so the stars rule's `kind !== 'holiday'` half cannot be told apart; with the tree's star dark its baubles still light the tree. The story's middle (`tools/sim/story-park.test.mjs`, helper J2, 57 checks) is in; its browser checks go with the rest of the story. The rest of the story is in node too: `story-start` (J1, 55 checks), `story-play` and `story-play-saves` (J3, 54), `story-areas`, `story-time` and `story-phone` (J4, 61), each check caught by a mutant of the rule it claims and passing on 10 seeds (in main, with the harness's test flags: 7 files, 227 checks, 53 s at 3 seeds, 153 s at 10). What the helpers found on the way: the browser's 224 (food nobody gave) passed without testing anything, its 893 (a snack nobody may take) passed with a snack anybody could take, and 1676 (the smallest dinosaur easy to touch) cannot fail at that framing. The browser story is cut to what needs the page next.
- **The browser story, cut** (29 Dec 2026): `section('story', …)` in `tools/smoke.mjs` keeps only what node cannot
  see, in chapters that each open the park they need (a new game, a save put in localStorage before the page loads, or a
  scenario) instead of playing up to it: the boot and the service worker, the egg and the food by real taps, real reloads
  (a waiting present, a park in another place with a learned trick, a photo, Dutch on the start screen), the copy behind,
  the transfer link and its QR pixels, version.json, rectangles (the close-up's edges, the clouds and the bubbles under
  them, the area windows, the whistle, the hand at a nest's window, the phone framing with real insets), CSS by night and
  in a close-up, the JPEG and the storage quota, full screen, the gear's ring, the double tap, a phone held upright and
  the start screen. Three step modules with no node twin yet stay, each in its scenario park: the binoculars' handling,
  the later sights, the games together. 656 s and 300 checks → about 280 s and 91 (local, the same machine).

## Measures

Before and after each step: minutes per full run (local and CI), checks per minute, and failures per 100 runs that were
not bugs. Baseline: 41.6 min local, 26 min CI, about 53 noise causes against 24 real ones per 100 local runs.
- 29 Dec 2026, after wave 1 (step 4): 29.4 min local (from 39.8 that morning), 559 browser checks (from 684); the node
  tests 175 checks in 49 s at 3 seeds (the gate), 254 in 110 s with SEEDS=10 (the nightly; hide and seek, which builds
  its own parks, runs four times there: `@seeds-by-offset` in tools/sim/run.mjs).
- 29 Dec 2026, after waves 2–4 (the story's modules, the games lab, the coach, the last flaky steps: #179, #197): **13.1 min
  local** for the full browser suite (from 29.4 that morning and 41.6 at the start), 175 browser checks (from 684),
  no waits that ran out. Per section: story 228 s, games 214, voice 165, touch 43, places 31, coach 22, scenarios 21,
  the rest under 15 each. The node tests: 50 files, 592 checks in about 3 minutes at 3 seeds. What stays in the browser:
  what is drawn (pixels, layout on phone and tablet shapes) and one end-to-end walk per feature with real pointer events.
- 30 Dec 2026, the push of a8441f2 (55 node files, 647 checks): the CI gate's node step took **165 s** (73 s a push
  before, with fewer files), the quick smoke 58 s, the whole run about 5 minutes. The node step is bound by the sum of
  the work (about 1,370 s of tests locally on 4 workers; the slowest files: hide and seek 107 s, places 64, spot the
  difference 54, the coach's screens 52, who is it's rules 49), not by one long file, so running the slowest first would
  not shorten it: cheaper files would, or fewer seeds in the gate.
- 30 Dec 2026, the push of 4551a86 (68 node files, 739 checks): the node step took **319 s** on CI and the job's 6-minute
  limit cancelled the quick smoke after it, so nothing was deployed. The work was 1,221 s on 4 workers (hide and seek
  193 s alone, spot the difference 75, the jigsaw 75, the song 44). Now the gate runs the node tests in **two shares at
  once**, beside the job with `npm run check` and the quick smoke (`deploy.yml`, job `node`; `run.mjs --shard=k/n`). The
  shares come from `tools/sim/times.json` (the seconds each file took on CI; a file it does not know weighs by its size),
  each file to the share with the least so far, longest first, so the last file to start is a short one. Expected: about
  190 s and 150 s for the two shares, against 306 s for one job even with the longest first. hide.test.mjs is now the
  floor: splitting it would bring the gate down further. Refresh the times now and then with
  `npm run test:node -- --save-times` (a whole run rewrites every file's entry; only the proportions matter).

- 31 Dec 2026: the full run's node step at 10 seeds took **27 min** on CI (6,456 s of test work on 4 cores; level-rule
  726 s, babies 578, whois-rules 461, spotdiff-table 380, song-table 288, hide 4 × 270, jigsaw-lab 266). The owner: not
  more machines but smarter tests (#226), and 5 seeds by night (#227).
- 31 Dec 2026, **#226 (smarter, not more machines)**: three helpers profiled the heaviest files with `node --cpu-prof`.
  Before → after, local seconds at the default 3 seeds (at 5 in brackets), same checks, every changed check shown to fail
  on a mutant: level-rule 191 → 62 (284 → 101), babies 142 → 40 (257 → 57), hide 200 → 107 (two runs at 5: 386 → 220),
  whois-rules 124 → 52 (208 → 82), spotdiff-table 100 → 51 (173 → 82), song-table 71 → 31 (98 → 48), jigsaw-lab
  71 → 34 (113 → 49). What it took: (1) **pictures drawn once** — node draws no pixels, every icon failed and was built
  again at every ask, twice: 40–55 % of a games file; `makeGame` keeps the first drawing now, which also sped up files
  nobody touched (places 23 → 11 s, table-first 17 → 9); (2) **a case starts from its state, not the walk to it**: a
  baby opened at its age, a level set at the menu, one park per section with its own seeded dice (`FRESH=1` brings back
  a park per case, to compare); (3) **no needless waits**: a loop that waited for a fourth round of a 3-round game spent
  30 s after each game; (4) **exact faster test-side drawing**: lib-hide keeps a depth buffer while its inputs stay the
  same (`SOFT_CHECK=1` proves the pixels identical). The whole node suite locally on 2 workers: 929 checks in 486 s.
  On CI: the gate's two node shares 2:26 and 3:00 min (times.json refreshed); the full run on 5 seeds (212b991, by hand)
  **23 min** in all: the browser suite 14.4 min, the node step **517 s** for 996 checks (the nightly before #226, same
  5 seeds: 725 s; at 10 seeds the night before: 27 min).

**How many parks** (#227, 31 Dec 2026): the CI gate runs every node file on 3 seeds (`seeds()`'s default), the nightly
and a manual full run on 5 (the run's `seeds` field asks for more). To chase a flake locally, give it many parks:
`SEEDS=20 npm run test:node <name>` or one file with `SEEDS=20 node --import ./tools/sim/register.mjs tools/sim/<file>`;
`SEED=7 SEEDS=1` runs park 7 alone (every part of a file on that one table, as CI did). A file that shares one park
across its cases (level-rule, song-table, since #226) deals the same game for `SEED=k SEEDS=1` (the table's own dice) but
not the same park history; `FRESH=1` gives every case a park of its own, to tell the two apart.

## Decisions for the owner

- **The CI gate.** CLAUDE.md said a new feature gets a full-suite step, not a gate step; that rule was made for slow
  browser steps. *Decided 30 Dec 2026* (the owner: "make the CI as useful as possible, just make sure that the gates
  are not flaky there"): a new feature gets node checks, which run in the CI gate; browser steps only for layout,
  pixels and end to end, in the full suite. The quick smoke gets `?seed=1&fixed=1` once the test flags are off on the
  live site (#218, done); `test:changed` and the nightly re-run of a failed section are wanted (#184, done: step 6
  above).
- **A new dev dependency**, happy-dom (tests only; nothing is shipped to the game). *Taken on 29 Dec 2026* (the owner:
  "i leave it up to you to decide"): added, with `npm run test:node` in the CI gate (5 s); easy to take out again.
