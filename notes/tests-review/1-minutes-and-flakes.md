> A review for #184 (29 Dec 2026), kept as evidence for `notes/testing.md`. Paths into a session's scratchpad (logs, probe
> scripts) are gone; what they showed is in the text.

# Tests, phase 1: where the minutes and the flakes go (hard data)

Reviewer: data. Read only; no browser run. Sources:
- 66 local logs in the scratchpad (`full-*.log`, `story-1.log`, `touch-*.log`, `pt2-games-*.log`). The current suite = `full-1` … `full-18`
  (26–29 Dec; `full-17` is partial). Older ones (`full-b*`, `full-main*`, `full-dir*`, `full-68*`, `full-83`, `full-fs`, 16–21 Dec) are
  development runs, from before the suite had sections.
- 135 CI runs (`gh api …/actions/runs`), 12 job logs: every nightly full run since 16 Dec plus the latest push gate. **GitHub's log
  timestamps give per-step wall times on CI**, which the local logs do not have.
- All 70 `bug` issues and every issue whose title says flaky or test (28), with comments. 476 commits since 14 Dec. The learnings sections on tests.
- Helper scripts (mine, scratchpad `td-tools/`): `parse.mjs` (per-section stats), `steps.mjs` (per-step CI times), `fails.mjs`
  (every FAIL/TIMEOUT), `model2.mjs` (builds every dinosaur model in plain node).

---------------------------------------------------------------------------------------------------------------------------

## 1. Minutes

### 1.1 The run as a whole

| | local (`CPU=4`) | CI nightly (no throttle) |
|---|---|---|
| full run, median | **41.6 min** (17 runs 26–29 Dec, range 35.0–59.7) | **26.2 min** (28 Dec; 19.2–28.2 on 22–25 Dec) |
| latest run | **45.6 min**, 684 checks (`full-18`, 29 Dec, with play test 2's games) | 28 Dec: 595 checks, before the games batch |
| runs with no FAIL | 4 of 17 (24 %) | 2 of 11 full nightlies since 16 Dec (18 %) |

- `CPU=4` makes a local run about 1.5× a CI run (38.7 vs 26.2 min on the same sections). The ratio is very uneven: voice 165 s local vs
  27.5 s CI (6×) and coach 73 vs 21 (3.5×), but species2 88 vs 95 and tug 109 vs 173 (CI slower, see 1.4).
- **The nightly is now close to its time cap.** `deploy.yml` gives the full job `timeout-minutes: 35`. The 27 Dec nightly was cancelled at
  that cap, in `toysaway` (the sections had summed to 34.8 min). The 28 Dec run took 26.2 min with the games section at 15 s. Locally that
  section is now 741 s. At the usual CI/local ratio of 0.5–0.6 it adds about 6–7 min, which puts the next nightlies at about 32–33 min.

### 1.2 Per section (local median of 11 runs, 27–29 Dec; latest run; CI median)

| section | local median s | latest (29 Dec) s | CI s | checks | s/check (latest) | share of latest | page loads* |
|---|---:|---:|---:|---:|---:|---:|---:|
| **games** | 42 (pre-batch) | **741** | 15 (pre-batch) | 96 | 7.7 | **27 %** | ~20 |
| **story** | 722 | 618 | 450 | 300 | 2.1 | 23 % | ~30 |
| voice | 165 | 158 | 27.5 | 11 | 14.4 | 6 % | 2 |
| species3 | 118 | 94 | 115 | 6 | 15.7 | 3 % | 2 |
| gifts | 111 | 90 | 56 | 29 | 3.1 | 3 % | 1 |
| tug | 109 | 92 | **173.5** | 16 | 5.8 | 3 % | 2 |
| toysaway | 105 | 99 | 116.5 | 13 | 7.6 | 4 % | 1 |
| places | 102 | 97 | 52 | 13 | 7.5 | 4 % | 5+ |
| species2 | 88 | 70 | 95 | 8 | 8.8 | 3 % | 2 |
| species4 | 73 | 65 | 68 | 8 | 8.1 | 2 % | 2 |
| coach | 73 | 73 | 21 | 44 | 1.7 | 3 % | 2 |
| toys2 | 70 | 63 | 38 | 16 | 3.9 | 2 % | 1 |
| 15 others | 7–59 each | 425 total | — | 132 | 1–7 | 16 % | ~1–6 each |

*Page loads are counted from `goto`/`reload`/`labPage` call sites, loops included: **about 99 per full run**. Most are fresh browser contexts
(36 `newContext` call sites), and each fresh context fetches and compiles the 68 modules again (2.5 MB of source plus 0.7 MB of three.js).

Story laps (local median, n=11): up to the binoculars 189 s (~119 checks), binoculars 21, sights 24, up to the games together 22,
games together 69, **the rest 399 s (~134 checks, holding ~26 of the story's ~30 page loads)**. The story can only run whole:
`node tools/smoke.mjs story` = 12.1 min (`story-1.log`) to reach its last step.

### 1.3 Per step (CI timestamps, 28 Dec nightly, 595 steps, 26.2 min)

- 308 steps (52 %) take under 1 s and add up to 1.2 min (5 % of the time). **The checks themselves are almost free.**
- 151 steps take over 3 s and add up to 20.8 min (79 %). The 50 slowest steps (8 %) are 50 % of the time; the 10 slowest are 23 %.
- In the story, the median step is 0.5 s (186 of 300 steps under 1 s) and the 3 slowest steps are only 10 % of its time. The story is
  long because it has many steps and runs them one after another, not because its steps are slow.
- Slowest steps (all CI runs agree):
  - **125.5 ± 1.1 s**: tug "a reload in the middle of a tug" (6 of 6 nightlies; the spread is 1 %, so this is a fixed budget running out, not work: 1.4)
  - 24–50 s: species2 "the Pachycephalosaurus goes to its round stone"; 23–41 s: species2 close-up tricks; 15–28 s: the Iguanodon's paw
  - 63–124 s: species3 "at its chew bone the Allosaurus" (4 favourite things); 34–61 s: species3 close-up tricks
  - 19–52 s: story "a phone held upright" (a fresh mobile context plus 2 × 1.5 s fixed sleeps)
  - 16–29 s: toys "one toy too many"; 15–31 s: touch "a food dragged out of the pocket"; 14–28 s: toysaway drags, 9–19 s each (13 of them)

### 1.4 What costs the time, by kind

1. **Page boots, about 20 % of a run.** On CI a section's first check comes 3–4 s after the section starts when the first step is cheap
   (story 3.1 s, seesaw 3.4, species4 3.5). The quick smoke's own timing shows the same: a reload takes 4.5 s, a fresh context with an old save
   11.3 s, a cold first boot 10.6 s. 99 loads × 3–3.5 s ≈ 5–6 min of the 26 CI minutes. The time to the first check, summed over all 27
   sections, is 3.1 min on CI. The games section alone opens 20 cold pages (one or more per game, plus a loop over 3 viewports in whois,
   jigsaw and the table).
2. **A wait that runs out without saying so (tug).** `smoke-tug.mjs:270` `await wait('game.together.game?.beat === "pull"', 120000)`. The
   `wait` helper (`:16`) turns a timeout into `false`, and this line ignores the result. On CI it uses up its whole 120 s every night (125.5
   ± 1.1 s), which is 7.6 % of a CI run. The check after it passes anyway: it reloads a page that very likely has no tug in it, so "a
   reload in the middle of a tug" **passes for the wrong reason** on CI. Locally the section takes 92–117 s in all, so there the game starts.
   - The same pattern exists everywhere: a timeout-swallowing `wait` is defined in 19 modules, and **about 198 `await wait(...)` calls ignore
     its result** (gifts 19, toys2 24, tug 36, together 17, seesaw 16, toysaway 13 …), plus 28 `.catch(() => {})` on `until`.
3. **Checks sampled on the wall clock while the game runs at frame pace: species2/3/4.** 22 checks, 231–279 s locally (8–12 %) and 278 s on
   CI (18 %). Every favourite and trick step is a `new Promise` with `setInterval(…, 40/50)` while the game plays at its frame pace
   (`smoke-species3.mjs:71, 78, 130, 159`; species2 5×, species4 5×). The suite's own rule says this is never to be done (learnings,
   "Writing smoke steps"). 14 such samplers remain in those three files and 8 in `smoke.mjs`.
4. **Fetching and decoding voice clips under the throttle.** voice takes 148–189 s locally against 24–42 s on CI, for 11 checks: most of the
   local time is the 262-clip `fetchAll` and decoding them at `CPU=4`.
5. **Fixed sleeps: under 2 %.** All `waitForTimeout` constants add up to about 36 s (smoke.mjs 27.5 s over 45 calls, coach 3.9 s, places
   2.4 s, voice 1.4 s). **Sleeps are not where the minutes go.**
6. **Logic checks run inside a full 3D page.** In the games section (96 checks, 741 s), spot the difference has a block marked "no game
   needed" (`smoke-games-spotdiff.mjs:5-8`: it deals 40 paintings × 7 rungs × 6 sizes inside the page). The level-rule, signal and ladder
   checks of every game are also logic. 53 in-page `import('./src/…')` calls across the suite run pure modules (outfits, models, tricks,
   save, holidays) in a browser. **66 of the 68 game modules import in plain node** (only `main.js` and `testflags.js` need `location`).
   **All 48 dinosaur models (16 species × 3 stages) build and animate in plain node in 0.44 s** with a 10-line canvas stub (`td-tools/model2.mjs`).
   `check-outfits.mjs` already checks the geometry in node.

**Setup versus checks (estimate).** About 20 % of a run is page boots. About 8 % on CI is the silent tug budget, under 2 % is sleeps, and
locally about 4 % is clip loading. Together that is roughly a quarter to a third that is measurably setup. Another 10–18 % is real behaviour
(walks, tricks) sampled at frame pace instead of stepped. The reads and asserts are about 5 % (the 308 steps under 1 s). The remaining
~45–55 % is the game simulating to reach a state or to act out the behaviour. Splitting that part needs timing per step, which the local
logs do not have: the full suite prints seconds only per section, while `quick-smoke` already prints them per step.

---------------------------------------------------------------------------------------------------------------------------

## 2. Flakes

### 2.1 Health of the gate and the nightly
- **The one-minute gate is healthy.** Since it replaced the full suite in CI (`0620a88`, 15 Dec 22:13), 61 of 62 push runs passed. The one
  failure (16 Dec, "the album opens") was a test that did not know night had fallen, in the same commit that made the album sleep at night.
  Before the gate, 18 of 58 push runs failed (14–16 Dec).
- **The full suite is red most of the time.** 20 of 27 runs since it got sections were red (local and CI together; 74 %). The nightly was red
  in 9 of 11 runs: 16, 17, 18, 19, 22, 24, 25, 27 (cancelled) and 28 Dec. Green: 22 Dec (dispatch) and 23 Dec.
- **Failures are filed unevenly.** The mud-wallow wait timed out in the nightlies of 18, 19 and 25 Dec. On 25 Dec it ended the story section
  (298 s instead of about 450 s), so about 200 story checks did not run that night. There is no issue for it. The #126 nest step failed again
  in the nightly of 27 Dec (the cancelled one) and that was not filed either.

### 2.2 Table: every failing step, its cause and its class
Counts are FAIL/TIMEOUT occurrences in the logs (L = local, C = CI) plus those the issues report from logs I do not have (I).
**Classes:** GAME = a real game bug, fixed in `src/`; LEFT = left over from an earlier step or a layout the test made; 2CALL = the test aimed
in one page call and acted or read in the next (the game moved in between); WALL = a wall-clock wait or sample, a DOM animation, or load;
RAND = the test asserts the wrong thing or depends on random wandering; CONTENT = an exact number that new content changed;
ENV = the environment; ? = unknown.

| step (section) | seen | root cause (issue / commit / learnings) | class |
|---|---|---|---|
| "with a nest where it would stand … still uses it" (story) | L4 C2 I1 | standBeside ignored nests and boxes (e47c2a9); every side taken (9a8fe9e, 6791faa); the log and the tent were siblings with the same gap (64520e4); two test assumptions (1b136e7, fbd377b); 27 Dec CI failure **not filed** | **GAME ×4**, RAND ×2, ? |
| trampoline walk "in the way" #69 (story) | L3 I3 | a hello stopped a walker and dropped its `then` (#85, 14e1174); steering into a box beside the mat (#104); a pocket between obstacles (#164, the way to the aim) | **GAME ×3** |
| ball play after a throw never starts (#86) | C1 | the same hello stopped `fetchball` (14e1174) | **GAME** (same fix as #85) |
| the close-up audience never sits (#103) | L1 | the watcher's spot was unreachable and it walked in place for ever (7448bc0) | **GAME** |
| nose juggle never lines up (#105) / ball outside the park (#95) | L2 | the line-up could fail and now retries (71877c4) / the test measured a ball riding on a nose | GAME (harmless) / RAND |
| bowling pins knocked, and the tap after it (gifts, #161) | L2 | `_approach` pushed into a decoration (f6eb507) | **GAME** |
| sprinkler second spray (#161) | I | a dinosaur in front took the tap | LEFT |
| coach "one new thing at a time" (#158) | L1 I | the glow used `setTimeout(60000)` (wall clock) while the coach counts game time; fixed with `G.after` | **GAME** (wall clock in game code) |
| "tricks are big": Therizinosaurus sit (story) | L1 | the new species' pose (757dd86) | **GAME** (new content) |
| squabble "a touch makes peace" / "friends again" (#32) | L3 | over before the touch at fast=8; a Stegosaurus circling by a fence (game change 69fe42e) | WALL + GAME (minor) |
| "a timer counted from a touch inside a sheet" (learnings) | I | the sheet closed at once on a page older than a minute | **GAME** (only the long page showed it) |
| "the park kept living" (#163) | L1 C2 | compared positions at two moments of random wandering | RAND |
| Styracosaurus stump (species3, #168) | L2 | the test froze bystanders as statues on the way | LEFT |
| sights2, 7 checks (#179 comment) | L7 | a fixed 20–30 s wall budget after `clockTo`, with 4 other browsers on the machine | WALL (load) |
| tug "nobody to tug with … puppy" (#179) / "busy for a moment" (#124) | L1 I1 | the step races the park; `tugWait` of 3 s against load | WALL (#179 open) |
| double tap opens the close-up, and tap-tap-tap (story; #185, #125, #100) | L4 I3 | a wish already there opens the close-up on one tap (#185); a dinosaur walked in between the aim and the tap (#125); a bubble in front (#100) | LEFT ×2, 2CALL |
| finger on the cuddler with the ball at its feet (#185) | L2 | aim and touch in two calls; once a bubble took it | 2CALL |
| voice: the album card gone (#160) | L1 | a clip fetch took over 2.5 s under load; stepping the game closed the album | WALL / ENV |
| sun nod, hula hoop alone, ball pit alone, night tidy, coach door hand (#179) | C2 each | open; "a dinosaur free that the step assumed busy" | ? (likely LEFT/WALL) |
| whistle face in a full place (#121) | C3 | the tap landed while the face was still popping in | WALL |
| fetch flick (#102) | C1 L1 | read the ball's position in one call, pressed in the next | 2CALL |
| geyser, later sights, drum, food second tap (22 Dec nightly) | C4 | no frame between two evaluates (bones, the `gone` list, camera easing) | 2CALL ×3 |
| places on a phone (24 Dec nightly) | C1 | the pop-in was measured half-way | WALL |
| story `page.goto` 30 s (24 Dec nightly) | C1 | a fresh context loads slowly on a busy runner (now 90 s) | ENV |
| mud wallow wait (story) | C3 | **unfiled**; on 25 Dec it ended the story section | ? |
| nightly 27 Dec cancelled at 35 min | C1 | the time cap | ENV |
| follow the leader ×3 (#118) | L2 I2 | a learning moment, the stroked hold (`stillT`), quieting and starting in two calls; small parks (game) | LEFT + 2CALL (+GAME minor) |
| tag join ×2 (#153) | L1 | quieting and starting in two evaluates | 2CALL |
| sand bath tap (#152) | I | the tap missed: somebody in front, or the camera moved | 2CALL |
| kite "flying by itself pays nothing" (#123) | I | a 240 s wall wait | WALL |
| Quetzalcoatlus name banner (#122) | I | the banner was read afterwards instead of recorded | WALL (sampled) |
| bubbles never chased (#119) | I | a cold left from an earlier gift | LEFT |
| toy box drag (#96) | L1 | the target stood under a button of the rail | LEFT (layout) |
| binoculars own finds and "found again" | L6 | a first find always pays its star; the dragonfly had moved on; the beckon picked the same button (a316933) | RAND / LEFT |
| Pteranodon "next visit is minutes away" | L1 | a countdown read a few seconds late | RAND |
| stepping-stone tap (species4) | L1 | a wall-clock sample missed the peak (f228e3d) | WALL |
| places full ×2 / table menu ×2 / games seating / director table | L6 | a count of places, menu items or kinds changed when content was added (f9b1f95, 4c548f2, 986f8a9) | CONTENT |
| gate 16 Dec: "the album opens" | C1 | night had fallen, and the album sleeps at night | CONTENT |
| hold ring measured with two clocks (learnings 23 Dec) | I | the game mixed two clocks; only the test's shifted `performance.now()` broke it | GAME (caused by the test) |

### 2.3 Which classes dominate
Distinct causes, counting each cause once (each of the 4 #126 game fixes counts separately):

| class | causes | share |
|---|---:|---:|
| **timing: 2CALL (9) + WALL (≈14, plus 5 open in #179)** | **≈23–28** | **≈40 %** |
| **GAME (real bugs)** | **12** | **≈18 %** |
| LEFT (leftovers, a layout the test made) | ≈11 | ≈16 % |
| RAND (wrong assertion, wandering) | 6 | ≈9 % |
| CONTENT (exact counts that grew) | 6 | ≈9 % |
| ENV | 2 (load was named in 7 more: #85, #103, #104, #152, #158, #160, sights2) | ≈3 % |
| ? unfiled or unknown | 3 | ≈4 % |

- **Timing is the biggest class, and leftovers come second.** Together they are more than half of all causes. Both are failures of the test,
  not the game.
- **Load from other runs is behind many timing flakes.** The worst local run (`full-15`, 59.7 min, 7 FAILs) had four other headless
  browsers on the machine. #160 saw a load of 10–20 on 4 cores.

---------------------------------------------------------------------------------------------------------------------------

## 3. Signal versus noise

- **12 of about 65 flake causes (~18 %) were real game bugs.** 7 of those 12 are in walking, reachability and interruption: the
  hello-interrupt (#85 and #86, one cause), the watcher's spot (#103), steering (#104, #164), where to stand (#126 three times), bowling's
  approach (#161). They show up as "flakes" because the park's layout and wandering are random. **Those random layouts are the suite's most
  productive source of real bugs, and also of its noise.** The #164 fix shows the cleaner way: a grid sweep of 195 spots × 4 walks went from
  9 stuck walks to 4. A sweep like that finds the same bugs on purpose and without noise.
- **Local, current suite (17 runs, 26–29 Dec): 25 FAIL lines.** 5 were real (20 %): bowling ×2, trampoline pocket, coach wall-clock timer,
  Therizinosaurus pose. 4 were content counts (16 %) and 16 were noise (64 %). Counted per run: about 53 noise causes per 100 runs, about 24
  real ones per 100 runs.
- **CI nightly: real causes are ≈ 1–2 of ≈ 16** (#86 on 16 Dec, and #126 on 19 Dec on the same day it was found locally). The 7 nightlies
  since the suite got sections found **no** game bug.
- **Earlier CI history (learnings, "Writing smoke steps"):** of 20 failed first attempts, about 1 was a real bug. The retry then let a real bug
  go live on a lucky run.
- **What the suite misses:** before the push of play test 2's games, three fresh reviewers found **10 bugs that 94 green smoke steps had
  missed** (learnings, 28 Dec). Green does not mean correct, and steps like the tug reload pass without testing their claim.
- **The effort that goes to fixing tests:** 69 of 406 non-merge commits since 14 Dec are titled "Smoke…" (17 %), and 27 issues are about
  flaky steps.

---------------------------------------------------------------------------------------------------------------------------

## 4. The 5 changes the data says save the most minutes and remove the most noise

1. **Make waits that run out say so, and budget them in game seconds.** *Tests only, about 1 h.* `smoke-tug.mjs:270` costs 125 s in every CI
   nightly (7.6 % of a run) and turns its check into a false pass. About 198 `await wait()` calls drop a timeout without a word. A wait
   that runs out should print `WAIT-TIMEOUT <cond> <s>` and count it in the summary (or fail the step), and budgets should be given in game
   seconds rather than "120 000 ms". Gain: about 2 min per CI run, and false passes become visible.
2. **Time every step and write the results as JSON.** *Tests only, about 1 h.* Print seconds per check, as `quick-smoke` already does, and
   write `{section, step, secs, ok}` per run, with a small script that adds runs up. This gives the measure #184 asks for (minutes per step,
   failures per 100 runs that were not bugs), and the ~50 % of the time that is "simulating" can then be split. Today steps can only be timed
   from CI's timestamps.
3. **Move model, pose and game-logic checks out of the browser.** *Mostly tests only; a canvas stub, maybe a small seam.*
   - species2, 3 and 4: 22 checks, 231–279 s locally, 278 s on CI (18 %), and 4 of the current suite's failures (#168 ×2, the stone tap,
     the Therizinosaurus sit), all built on wall-clock `setInterval` samplers. The models build in node in 0.44 s.
   - The games section's deal, level and signal checks (96 checks, 741 s, 20 cold page boots) can join `skill-sim` and `whois-sim` in node.
     The browser keeps layout, touch and the 3D look.
   - What stays in the browser samples with `game.every` and steps with `advanceUntil`.
   - Gain: about 8–12 min locally, and the frame-pace flakes go.
4. **Cut the story into chapters that open from fixture saves, and give the game one shared `quiet()`.** *Chapters: tests only, using the
   existing `?try=` scenarios. A `game.test.quiet()` that knows every kind of state: a small game code change.*
   - The story is 300 of 684 checks, 23–31 % of a run, and can only run whole (12 min to reach its end).
   - It holds 18 of the 48 FAIL lines since the suite got sections, in 10 of 27 runs.
   - Its noise is mostly leftovers: #119 cold, #185 wish, #118 stroked hold and learning, the coach stub's xp, an extra star that brings a
     gift box.
   - 49 hand-written copies of the wish-clearing idiom sit in 22 files, each clearing a different subset.
   - Chapters can each be re-run in about a minute and can run in parallel.
5. **Aim and act in the same frame, and keep game durations off the wall clock.** *The helpers: tests only. Game durations on `G.after`:
   game code change.*
   - Timing is ≈40 % of all flake causes: 2CALL in #102, #125, #152, #153, #185 and the 22 Dec nightly ×3; WALL in #121, #123, #124, #160,
     sights2, the stone tap and #158.
   - Test side: a `tapOn(target)` that picks the spot (`_ray` / `_pickActor` / `elementFromPoint`) and sends the pointer events in one
     `evaluate`, and a `settled(el)` for pop-ins.
   - Game side: `src` has 53 `performance.now` and 27 `setTimeout` calls against 26 game-time `after` calls. The star and present flights,
     the trip's iris and the double tap's wait force `advanceUntil` down to frame pace, and #158 was a wall-clock timer in the game.

**Also from the data (lower rank):**
- **Raise the nightly's 35-min cap, or do 1–3 first.** The next nightlies are expected at about 32–33 min (1.1).
- **Keep load down on the machine during the local full run** (environment). Seven flake reports name other browsers or `pace.mjs` running
  at the same time.
- **Give each game system its own random stream** (game code change). `src` has 250 `Math.random` calls on one seeded stream, so one new call
  shifts every later draw in a long page. That is why "five merges in a row passed their own modules and failed in the full suite".
- **Run sections in parallel only after 1, 4 and 5.** Load raises timing noise today (`full-15`: 7 FAILs with 4 other browsers).
- **`CPU=4` costs about 1.5× locally** (voice 6×). Use it for reproducing a failure, not for every run before a push.
