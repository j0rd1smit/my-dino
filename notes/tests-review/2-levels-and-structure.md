> A review for #184 (29 Dec 2026), kept as evidence for `notes/testing.md`. Paths into a session's scratchpad (logs, probe
> scripts) are gone; what they showed is in the text.

# Test redesign, phase 1, question 2: what should be tested at which level, and how should the suite be structured?

Issue #184. Read-only diagnosis. No repo file was edited, no browser test was run. The evidence comes from the code, the
local logs of full runs in the scratchpad (`full-*.log`, latest `full-18.log` of 29 Dec: 684 checks, 45.6 min), the CI
logs (`gh api`), and a few node probes that build the real `Game` without a browser. The probes are in
`/tmp/claude-0/s/731410968978/scratchpad/levels/` (harness.mjs, hooks.mjs, reg.mjs, probe-game2.mjs, ballfeet.mjs,
dbltap.mjs, speed.mjs, travel.mjs; happy-dom@15 is installed only in that folder's `deps/`). The per-check
classification is in `levels/final.tsv`: line number, class, section, check name.

## 1. Short answer

- **About 84 % of the 684 checks, and about 80 % of the 45.6 minutes, assert things that need no browser.** Of these, 63 %
  are game-loop behaviour and 17 % are touch or camera geometry, and both run in node today. 4 % are pure rules.
- **Nothing basic stops the game from running in node.** Every `src/` module except `main.js` and `testflags.js`
  imports in plain node. The real `Game` builds, steps, hatches an egg and takes a real `PointerEvent` on its canvas. It
  needs four things: happy-dom for the HUD, a stub `WebGLRenderer` (here a loader hook, so no game change), a no-op 2D
  canvas context, and a `performance.now` that the test controls. In node, 300 game seconds with three dinosaurs take
  1.0–1.7 s, 180–300 times real time.
- **Two of the 29 Dec flaky steps ran deterministically in node in seconds.**
  - The ball-at-its-feet step ran on 120 placements: 0 touches went to the ball, so the rule holds and the FAIL came from
    the long page.
  - The double-tap rhythms ran on 20 seeds × 6 rhythms in 8.9 s, on a clock the test moves.
- **The browser is only needed for the 15 % that is about layout, pixels or the real page.** That covers rects, "clear of
  the ✕", pictures, the start screen, reloads, the service worker, voice clips and full screen.
- **Structure:**
  - Today the story is one 300-check page with leftovers between steps. Only about 196 of its checks really depend on each
    other; the rest already load their own saves.
  - Proposed: four levels. Pure node, about 70 checks, seconds. The real game in node, about 550 checks, 1–2 min on 4
    workers. Browser layout, about 75 checks, about 5 min. End-to-end, about 60 checks, about 6 min.
  - A full run would take about 12 min instead of 45. The CI gate could carry about 600 deterministic checks instead of
    11, in under 3 min.

## 2. Classification of the checks

Method: every `ok`/`FAIL` line of `full-18.log` (684 lines, 27 sections) was first sorted by keyword rules and then
checked by hand against the step's code (`levels/hand.txt` holds the hand ranges). A check that bundles several assertions
gets the class of the most expensive one it needs.

| Class | What it asserts | Checks | Share | Est. minutes of the 45.6 |
| --- | --- | ---: | ---: | ---: |
| **L**: pure logic | rules and numbers over data: migrations, the director table, holidays, the ladder, deals, the level rule, "nothing goes into the save", the voice-line list | 27 | 4 % | 2.6 |
| **S**: game loop, no drawing | who walks where, wishes, timers, modes, night, rewards, toys, games together, visitors, the coach's choice of cue, DOM state such as `hidden` or the order in a pocket (no layout) | 432 | 63 % | 26.0 |
| **P**: geometry | touches on the 3-D park through `_bindInput` → `_ray`/`_pickActor`/`items.pick`, gestures (flick, stroke, circle, two fingers), camera framing, bones and mesh positions ("tricks are big", "feet never sink", "built in the triangle budget") | 119 | 17 % | 7.9 |
| **R**: rendering and layout | DOM rects (px, overlap, "clear of the ✕", columns, phone and tablet sizes), CSS (`rgb(232,69,60)`), pixels (spot-the-difference inside the hit circles, the hider's peek), pictures drawn (icons, the QR code, the photo JPEG), the hold ring's page animation | 64 | 9 % | 5.3 |
| **E**: true end-to-end | boot, reload or storage between page loads, the start screen, the transfer link (#hash), the service worker or offline, full screen, recorded voice clips through the audio context, a test slot | 42 | 6 % | 3.8 |

(Minutes: each section's time split over its checks by class, so this is rough.)

Per section, as L/S/P/R/E:
- story 4/207/50/16/23 (618 s)
- games 6/63/0/27/0 (741 s, 7.7 s per check)
- coach 0/37/2/5/0
- toysaway 0/1/12/0/0, touch 0/1/8/0/0, tug 0/12/3/0/1, toys2 0/10/5/1/0, seesaw 1/9/4/0/0
- gifts 0/14/8/7/0, voice 1/0/0/0/11, places 2/6/1/3/1, holiday 5/3/1/0/1
- the species sections are mostly S and P; their "built at every stage" checks are geometry, and check-outfits.mjs
  already does the same kind of thing in node in 20 s.

Typical members:
- **L**:
  - skill-sim, spawned inside the browser games section (`tools/smoke-games.mjs:16`)
  - the director table: it runs without a browser (`tools/smoke-director.mjs:27 tableSteps`) but is scheduled inside the
    45-minute browser suite
  - holiday rules (385, 389–392), deals and records (469, 484–486, 493), old saves (199, 201, 232, 309, 312, 313, 402,
    408, 416, 541, 543), seesaw pairs (636), voice lines (678)
- **S**:
  - wishes (4–33), rewards and presents (85–99), the director's moments (522–528), timers (530–535), night and the box
    (513–520)
  - tug, pass, seesaw rides, visitors, sights arriving on the play clock (130–138, 371–383), games logic (420–433,
    448–457, 461–470, 475–482, 497–511), the coach's choices (550–590)
  - About a fifth of S are really rules over the save ("what is owed", "never a third toy in a row", "a nest never goes to
    an area where a box waits"). They could become L once the rule is a function.
- **P**:
  - double tap and tap-tap-tap (268, 269), the ball at its feet (669), food beside a dinosaur (663)
  - drags of big toys (650–662), binocular slide, flick and pinch (120–124)
  - camera framing on phones (273–280), bubbles beside the head (283, 284)
- **R**:
  - the table at phone and tablet sizes (434–446), who-is-it at three screens (458–460), jigsaw and spot-the-difference
    sizes and pixels (471–474, 483, 487, 489, 496)
  - the ✕ (575, 583, 592), area windows (220, 544–546)
  - "each with a picture" (330, 338, 346, 350, 362, 367), the photo (248, 250)
- **E**: boot (1), reloads (86, 88, 192, 224, 230, 243, 251, 387, 515, 542, 618), another copy saved (194), the transfer
  link (195, 196), the start screen and flags (292–300), full screen (270), storage full (254), the test slot (301–303),
  voice (673–684).

Where the failures fall: the 14 distinct steps that failed in the local full runs since 26 Dec, and in the six red
nightlies with logs (16–28 Dec), are almost all S or P:
- double tap ×2, ball at its feet ×2, stump rub ×3, puppy rope ×2, sights2 arrivals ×2, stepping stone ×2
- binocular slide, sun nod, hoop and pit solo taps, night tidy, coach door hand, the park kept living ×2
- 24 Dec: one R (four windows on a phone, 86 px)
- 24 and 25 Dec: two E or infrastructure (the story section's `goto` or a wait timed out)

Of the 26 "Flaky" issues since mid-December, about 6 were real game bugs: #85/#86, #104, #164, #126 and #158 (walks,
spots, a wall-clock glow). All of them were S, all were found by logging or sweeping in a loop, and that loop is seconds
in node.

## 3. The cheapest reliable level for each class

### L → node, pure modules (as tools/skill-sim, whois-sim, opponent-sim, save-compat, check-outfits do)
- Already cheap: `npm run check` takes about 25 s, and check-outfits.mjs alone is 19.8 s; skill-sim 0.16 s, whois-sim
  0.9 s, opponent-sim 1.3 s, save-compat 0.18 s, check-site 2.6 s.
- Move into it the L checks that run inside the browser suite today: the director table, the skill-sim spawn, holiday
  days, deals, old-save openings (as save-compat round trips), and "nothing of a game or visitor is saved"
  (`sanitize(migrate(x))`).

### S and P → node, with the real Game (a harness), one fixture per test

**What the probes showed** (no change to the game, tests only):
- `import()` of each src module in plain node: 66 of 68 load. Only `main.js` and `testflags.js` fail, on `location`.
- All 16 species' models (mesh and bones) build in node in 266 ms with a no-op 2D context (`probe-model.mjs`).
- `new Game({ canvas, hudRoot, save, params })` works when happy-dom provides `window`, `document`, `localStorage` and
  `PointerEvent`, and a loader hook (`hooks.mjs`) gives `src/three.js` a stub `WebGLRenderer` class.
  - Build: 0.2–0.6 s. Icons fail gracefully ("icon render failed: empty picture").
- `probe-game2.mjs`, the story's first five checks, total 0.98 s:
  - boot → egg choice → hatch (the pace.mjs egg tap) → "the baby is hungry"
  - `_pickActor(_ray(x, y))` finds the baby at its projected centre
  - a happy-dom `PointerEvent` dispatched on the canvas goes through the real `_bindInput` → `_down` → `give`: "the wish
    is done: a star and growth"
- Speed (`speed.mjs`):
  - 120 game seconds with one dinosaur: 0.39 s
  - 300 game seconds with three dinosaurs (weather, wishes and games on): 0.97–1.70 s, 180–300 times real time
  - For comparison, the browser goes at frame pace during every wall-clock phase (learnings: about 2 times real time on
    a 5 fps software-WebGL runner).
- `ballfeet.mjs`, the step that failed on 29 Dec (smoke-touch.mjs:126–146):
  - 120 placements in 2.1 s, the test's own aim rule copied as it is
  - the touch went to the ball 0 times
  - in 72 of the 120 the ball was under the ray and the game's rule (game.js:2005–2006, `own`) rightly gave the touch to
    the dinosaur
  - So the rule is fine, and the FAIL in `full-18.log` (`ballFirst: true, kind: ball`) came from the state of the long
    page, not from the rule.
- `dbltap.mjs`, the #98/#100 steps (failed twice on 29 Dec):
  - 20 fresh games × 6 rhythms (one tap, a two-finger pat, 80/80, 460/80, 293/293, a 120 ms double tap) on a clock the
    test moves (`performance.now` is ours): 8.9 s, boots included
  - In the 18 seeds where the probe's simple aim helper found a spot, all six rhythms did what they are designed to do.
    In 2 seeds it found none (a limit of the probe, not a game result).

**What the harness must add** (all tests only):
1. A game-time shim for `Element.prototype.animate`.
   - happy-dom has none, so the HUD's flights and the trip's iris finish at once: in `travel.mjs` a trip arrives after
     0.0 game seconds.
   - That is fine for most logic, but "during a trip nothing starts" (223) and the present's hand-over need the phase to
     last. There are 8 `animate(` calls in hud.js, at 357, 827, 854, 857, 1040, 1068, 1127 and 1145.
2. `animationend` for the pop-ins (`hud.js:32`), either fired by the shim or skipped.
3. `applyTestFlags` (calm, every), imported after the globals are set.
4. A clock object. `performance.now` is read 53 times in src, the gesture timing among them (game.js:2118–2122,
   2137, 2264).
5. A shared kit that later can be used in the browser too. In one call it should:
   - `quiet()`
   - `only(a)`
   - `place(a, x, z, heading)`
   - `wish(a, kind, item)`
   - `tapOn(target)`: aim with the game's own pick and dispatch at once
   - `taps(gaps)`
   - `drag(path)`
   - `advance(sec)`
   - `untilGame(cond, sec)`
6. Module-level state between tests: one Game per test worked 20 times in one process, but i18n language, `SLOT` and the
   photo store are module singletons. Set them in `makeGame`, or run each test file in its own process (the default of
   `node --test`).

**What node cannot see:**
- Layout: rects are 0 in happy-dom, so `elementFromPoint` occlusion by HUD buttons and the coach hand's screen position
  are out.
- Pixels, CSS animations, audio and clip fetches, the service worker, real reloads and full screen.

Those stay in the browser. Each P step keeps one browser twin per gesture family: real Playwright touch → the canvas →
the game answers, about 10 checks.

### R → a browser page opened in a known state, the park drawn only when pixels are the point
- Today's pattern already works: `labPage` (`tools/smoke-games.mjs:354`) and `?try=<scenario>`.
- Make it cheaper:
  - Skip the park's own render where only DOM layout is checked: `G.renderer.render = () => {}`, as pace.mjs does. The
    icons and pictures have their own renderer and still draw.
  - Run one page per viewport for the layout matrix (phone 844×390 and 667×375, tablet 1180×820, upright 820×1180).
  - Assert rects, not screenshots, as now. Rect checks read like the toddler rules: ≥ 64 px, clear of the ✕.
- Pixel checks (487, 504, the pictures) keep software WebGL.

### E → the real page, few and short
- The quick smoke's set plus: reload and storage, another copy saving, the transfer link, the start screen and languages,
  the SW and offline cache, voice clips, full screen, the test slot.
- Plus one true first-session flow: boot → egg → hatch → first wishes → buttons arriving → first gift → second dinosaur
  → reload. That is about 20 checks of today's story start.

## 4. Structure today and proposed

### How steps depend on each other today
- **The story is one page for 300 checks and 618 s** (`tools/smoke.mjs:86–1849`).
  - Only checks 1–196 build on each other (hatch → wishes → present → nest → second dinosaur → favourite thing →
    binoculars → games → rain).
  - From check 197 the story loads its own save and reloads, 9 times (`smoke.mjs:1056, 1085, 1112, 1261, 1281, 1393,
    1456, 1492, 1658`). Those ~104 checks are fixture tests already, only sharing one page.
  - The learnings say the story "cannot be cut without fixture saves for its middle". For its second half that is no
    longer true.
- **Leftovers cross steps:**
  - `performance.now` is replaced with an offset clock in the double-tap step (`smoke.mjs:1583`) and stays for the rest
    of the page. learnings "A hold that measured itself with two clocks": the hold ring then broke.
  - Game methods are monkey-patched and put back by hand: `_checkMeter` stubbed 39 times; `openVisit`, `G.reward` and
    `fx.bubbleAt` wrapped.
  - Frozen dinosaurs (12 × `frozen = true`), `director.hold(1e9)`, `wishes.off`, the viewport changed with
    `setViewportSize`.
  - #185's double tap inherited a wish from an earlier step.
- **The modules (27 sections) already open a page from a scenario** (`?try=play-together`, `seesaw`, `everything`, …).
  Inside a module the steps share that page in order, so a module is a short story of its own (toysaway 99 s, tug
  92 s, species3 94 s).
- **The tests reach deep into the game.**
  - 121 distinct private members are touched: `game._checkMeter` 73 times, `_ray` 46, `_pickActor` 28.
  - The calm-down idiom `stop(); setState('idle')` appears 37 times.
  - About 20 page-side helper objects are re-implemented per module: `window.__t`, `__t2.reachActor`, `__ss.reachActor`,
    `__tg.at`, `__ta.covered`, … This is the missing test seam.

### Each step from its own fixture
- **Node:** `makeGame({ scenario | save, seed, w, h })` costs 0.3–0.6 s.
  - A test is fixture → kit setup → actions → asserts, with its own Game, so nothing leaks.
  - A fixture is a scenario id or a save literal (any format; the game migrates it), plus a seed.
  - What a save cannot hold (a tug in progress, a box in flight) is reached by a kit call in the same breath, or by
    stepping in game time, which is cheap in node.
- **Browser:** a fresh context per test file with `?try=` or `addInitScript(localStorage)` (both patterns are in use).
  - A boot costs seconds in software WebGL, so group the R checks of one fixture and one viewport in one page. Every
    check reads only the state it set up.

### Run one step, or the steps for a changed file
- **Node:** `node --test --test-name-pattern "<text>" tools/sim/` (built into node 22, no dependency). On save:
  `node --test --watch tools/sim/<feature>.test.mjs`.
- **Browser:** add `--grep <text>` to the runner, once steps are independent. Today only whole sections can be chosen
  (`node tools/smoke.mjs tug toys2`).
- **Files to steps:** a hand map rots, and at file level every test touches game.js.
  - Record function-level coverage per test: `NODE_V8_COVERAGE` for node, `page.coverage.startJSCoverage()` for Chromium.
    The nightly writes `tools/test-map.json`.
  - `npm run test:changed` intersects the functions in `git diff origin/main` with it.
  - The node tier is fast enough to run whole, so the map matters for the browser tiers.
- **Output:**
  - Print seconds per check. The quick smoke does; the full suite prints only sections and story laps, so slow steps
    cannot be found.
  - On a FAIL, print the fixture and seed that reproduce it as one command line.

### Retries
- Keep "no retries" (learnings "Writing smoke steps").
- Add a classifier at night: after a FAIL, run that single test 10 times in isolation. That is seconds in node. Label it:
  - fails every time: a bug
  - fails sometimes alone: a race in the game or the test, file `bug`
  - fails only in the suite: a leak between tests, file `bug`
- Never turn red into green by retrying. Track "failures per 100 runs that were not bugs" from those labels (the #184
  measure).

### Parallel workers
- **Node:** one process per test file, `--test-concurrency=4`. Nothing is shared but the code.
- **Browser:**
  - SwiftShader renders on the CPU, with 4 cores here and on the CI runner.
  - Learnings #160 saw load 10–20 with four suites at once, and wall-clock waits then broke.
  - Today the steps still have 62 `waitForTimeout`, 27 `setInterval` samplers and the frame-pace phases (`game.js:2357
    wall()`: flights, the iris, a double tap's wait), so parallel pages raise the flakes.
  - Once S and P are in node, the browser tier is about 135 checks and mostly free of the wall clock: 2 workers.
- **Software WebGL:** it is needed only for the pixel checks, not for the layout checks.

### What the CI gate (tools/quick-smoke.mjs) should hold
- **Today:** `npm run check` takes 16–26 s on CI, the quick smoke 42–76 s (CI timings of the last 8 pushes), with 11 checks.
- **The quick smoke is the only browser run without the deterministic flags:**
  - its query is `?autostart=1&q=1&fast=8&nosw=1&still=0`, with no `seed` and no `fixed` (`quick-smoke.mjs:11`)
  - its waits are wall-clock `waitForFunction` (`:38`)
  - it uses a `setInterval` init script (`:21`)
- **Proposed gate:**
  - `npm run check`, plus the whole node tier (L, S, P: about 600 deterministic checks, about 1–1.5 min on 4 workers)
  - plus the quick smoke made deterministic: seed, fixed and `gameWait`, keeping its E2E content (boot, hatch, feed, old
    save, every button, album, panel, reload, start screen)
  - budget about 3 min
- **This changes the CLAUDE.md rule** "a new feature gets a step in the full suite, not in the quick smoke". That rule
  was made for slow browser steps; node steps are cheap. The owner should decide (`needs-owner`).

## 5. "Writing smoke steps" (notes/learnings.md:435–516) against the code

| Rule | The code |
| --- | --- |
| A step ≤ 5 s, a section ≤ 30 s | 21 of 27 sections are over 30 s. Games: 741 s, 7.7 s per check. Story: 618 s. Voice: 158 s, 13 s per check. Species3: 15.6 s per check. |
| Wait timeouts 3–5 × the normal time, never a flat minute | `until`'s default is a flat 60 s (`smoke.mjs:73`, `smoke-lib.mjs:22`, `labPage`). 122 calls use the default; 88 more pass 60–180 s explicitly. |
| No `waitForTimeout` without a comment | 62 in all; 6 have no comment (`smoke.mjs:1633, 1634, 1641, 1643, 1644`, `smoke-games.mjs:68`). |
| A sampler is `game.every`, never `setInterval` | 27 `setInterval`s in steps: species2 5, species3 4, species4 5, smoke.mjs 8 (the squabble at `:875` on `Date.now()` with `game.fast = 1`), together 2, touch 1, voice 1, quick 1. |
| Quiet and start, or aim and touch, in one evaluate (#153, #185) | The story's double tap computes `at` and taps in later evaluates (`smoke.mjs:1565–1595`). 46 `page.mouse.click`s, most with a position from an earlier call; 6 aim at a moving 3-D target. |
| A new module's steps start from a known layout and compare with the state before | Modules open scenarios ✓. The story ✗: its steps depend on the park that came before. |
| A long page is a test condition of its own (one real bug was found that way) | Kept by accident, not on purpose. Keep it on purpose as a long node session with invariants (below). |
| No retries | ✓ |
| Print what a check reads | ✓ mostly (JSON extras), but no per-check timing. |
| The CI smoke ≤ 90 s | ✓ (36–87 s), but it is not deterministic (above). |

Notes that have drifted:
- CLAUDE.md:67 and architecture.md:340 say the full suite takes "about 20 minutes"; deploy.yml:3–4 says "~6 minutes".
- Measured: 45.6 min locally (`full-18.log`) and 26 min on CI (28 Dec nightly).
- The nightly was red on 8 of its 9 real runs from 16 to 28 Dec (one more was cancelled). Each red run failed different
  steps.

## 6. Game-side changes that would raise the signal (need game code changes; do them after the node tier can verify them)

1. **One clock for gestures and page timers.** `performance.now()` is read 53 times in src, 21 of them in game.js; 27
   `setTimeout`s.
   - Route them through `G.clock.now()` (default `performance.now`).
   - Tests then move one clock instead of overwriting a global that leaks into later steps (`smoke.mjs:1583`).
2. **Page animations that gate logic through one helper with a finish hook:** `hud.play(el, frames, opts)`, used by the
   8 `animate` calls and the pop-in `animationend`. `advanceUntil`'s frame-pace phases (`game.js:2357`) then become
   steppable.
3. **Random streams per system.**
   - Today 250 `Math.random` calls share one global stream seeded once per page. One added draw anywhere moves everything
     after it: which species, where they walk. Learnings "Steps that pass in a worktree…": "the species in the main page
     varies".
   - `G.rng('walk')` and `G.rng('wishes')`, seeded from seed + name, keep a change in one system from reshuffling the
     others.
4. **A supported test seam instead of 121 private members:**
   - `game.test.quiet({ moments, wishes, games, care, learning })` with an undo
   - `place`
   - `hold(kind)` already exists as `director.hold`
5. **Pure rules out of Game:**
   - "what is owed": `_checkMeter`, `_eggDue`, `_nextUnlock`, `_holidayGift`
   - the toy cap's choice
   - "may this nest go there"

   All as functions over the save and the facts. About a fifth of S becomes L.
6. **A renderer seam:** `new Game({ …, renderer })` and `Icons({ renderer })`, 2 lines. Then no loader hook is needed.

## 7. Proposed test pyramid

| Level | Tool | Checks (rough) | Run time | When |
| --- | --- | ---: | --- | --- |
| 1. Pure rules | node, pure modules (`npm run check`, `node --test tools/unit`) | 60–80 (27 today in the browser, plus the sims, plus rules taken out of S) | < 10 s, plus check-outfits 20 s | on save (watch), before push, CI gate |
| 2. The game in node | node, the real Game in a harness (happy-dom, stub renderer, our clock and seed); one fixture per test | ~550 (S and P) in ~150–200 tests | ~3–5 min serial, ~1–1.5 min with 4 workers (estimate: 0.3–0.6 s boot plus 1–1.7 s per 300 game s) | the feature's file on save; all before push and at the CI gate; nightly with 10 seeds each (a property sweep, ~15 min) and a 60-minute monkey/pace session with invariants (no error, every mode exits, nobody stuck) |
| 3. Browser layout and render | Playwright, a page in a known state (`?try=`/save + kit), the park drawn only for pixel checks, 4 viewports | ~75 (R, plus ~10 "a real finger reaches the canvas and nothing covers it" twins of P) | ~5 min serial, ~3 min on 2 workers | changed files before push (coverage map); all nightly |
| 4. End-to-end | Playwright, the real page | ~60 (E, plus a ~20-check first session) | ~6 min; its quick-smoke subset ~45 s | quick smoke at the CI gate; all before push (when the HUD, boot or save changed) and nightly |

Full local run: about 12 min instead of 45.6. CI gate: about 3 min with about 600 checks instead of about 1.5 min with 11.
pace.mjs could use the same harness: today it needs a browser and about 100 s per 30 played minutes; in node about 10 s.

## 8. Migration order (every case stays covered at every stage)

0. **Baseline and output** (tests only).
   - Write down: 45.6 min and 684 checks locally, 26 min on CI; nightly red on 8 of 9 runs; 14 of 19 local full runs
     since 26 Dec had a FAIL; 26 flaky issues, about 6 of them game bugs.
   - Print seconds per check, and the command that reproduces a FAIL (fixture, seed).
1. **The node harness** (tests only; happy-dom as a devDependency, no build step for the site).
   - Port the open flakes first: #179 (sun nod, hoop and pit solo taps, night tidy, coach door hand) and the #185 pair.
   - **Run both levels:** the browser step stays until the node version has been green for a week of nightlies. Then
     delete the browser copy and keep one real-finger twin per gesture family.
2. **Take the pure checks out of the browser** into `npm run check` or `tools/unit`: the director table, the skill-sim
   spawn, holidays, deals, old saves, "nothing is saved". Coverage stays the same, and the browser suite gets shorter
   right away.
3. **Cut the story at its 9 reloads** (`smoke.mjs:1052` onwards).
   - About 104 checks become independent tests with the fixtures they already build.
   - `--grep` and 2 workers become possible for them.
4. **Port module by module, S and P to node, each with both levels running for a while.** In the order of flake history
   and minutes:
   - toysaway, tug, touch, together, gifts, species2–4 behaviours, seesaw, toys2
   - visitors, sights and sights2, director, timers, nightbox
   - games logic, coach choices, places
   - What a module checks on screen stays in a browser page of its own in level 3.
5. **Shrink the story to the true first session** (level 4, about 20 checks). Its other checks have moved to levels 1–3
   by step 4. Make the quick smoke deterministic (seed, fixed, `gameWait`) and add level 2 to the CI gate (owner's
   decision).
6. **Game seams** (needs game code changes; levels 2–4 verify each one): one clock, the animation helper, random streams
   per system, `game.test.quiet`, pure "what is owed", the renderer seam. Then remove the loader hook and most private
   access from the tests.
7. **Coverage map and `npm run test:changed`**, and the nightly classifier (10 isolated repeats per FAIL), which feeds the
   "failures per 100 runs that were not bugs" measure.

## 9. Proposals ranked by (signal gained + minutes saved) per effort

1. **A node harness for the real Game, and port the flaky S/P steps first.** *Tests only.* About a day for the harness,
   about an hour per step. This is the biggest win: the flakes in the logs are S and P, and node made two of them
   deterministic in seconds.
2. **Move the L checks out of the browser suite and into `npm run check`.** *Tests only.* An hour. The director table and
   skill-sim already run without a browser.
3. **Cut the story at its own 9 reloads.** *Tests only.* A few hours. About 104 checks stop inheriting leftovers, and
   `--grep` and 2 workers become possible.
4. **A shared kit (quiet, place, aim-and-touch in one call, the clock) and seconds per check in the output.** *Tests only.*
   It replaces about 20 duplicated page helpers and 39 `_checkMeter` stubs.
5. **Port the remaining S/P modules to node, running both levels for a while.** *Tests only.* Several days. Most of the 36
   minutes are saved here.
6. **Make the quick smoke deterministic, and add the node tier to the CI gate.** *Tests only.* The gate rule needs the
   owner's decision.
7. **One clock, game-time animation hand-overs, random streams per system, a test seam, pure "what is owed".** *Needs
   game code changes.* Medium effort. It removes the reasons for the frame-pace phases and the private poking.
8. **The coverage-derived map, `test:changed`, a layout tier with the park not drawn, and 2 browser workers.** *Tests
   only.* Medium effort.
