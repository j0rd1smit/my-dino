# My Dino

A gentle dinosaur pet game for a 3-year-old. Static site (three.js, no build step), hosted on GitHub Pages.

**Read `notes/README.md` first.** The `notes/` folder is the project memory: design
decisions, architecture, how the procedural dinosaurs work, hard-won learnings and the
roadmap. Keep it up to date whenever you learn something or make a decision — future
sessions rely on it instead of re-deriving things.

**The backlog is the GitHub issue tracker** (how it works: `notes/roadmap.md`). Issues
labelled `task` are ready to build; issues labelled `idea` are rough thoughts and must not be
built until they have been turned into tasks. `notes/state.md` says what is in the game
today — keep it true in the same commit as any change a player would notice, and close the
issue from the commit (`Closes #N`).

Working agreement (asked by the owner, December 2026): **work on `main` and push there
often.** Every push to `main` is published to GitHub Pages by `.github/workflows/deploy.yml`,
so `main` must always be playable: run `npm run check` and `npm test` before pushing.
Live page: https://jordismit.com/my-dino/ (see "Deployment" in `notes/architecture.md` for how to verify a deploy).

**Watch CI after every push** (owner, December 2026: "keep your eyes on the CI/CD"): a red
run blocks the deploy, so the live page silently stays on an old version. Check the run
(`gh api repos/j0rd1smit/my-dino/actions/runs?per_page=3`), read the failing job's log, and
fix it before starting the next feature. A step that fails only on CI is usually a test that
races the game: reproduce it with `CPU=4 npm test` (see `notes/learnings.md`).

**CI is a short gate, not the test suite** (owner, December 2026: CI got "painfully slow and
flaky … we need better design rules to get a good signal vs minute ratio"). Every push to
`main` that changes the game runs `npm run check` and the one-minute `npm run test:quick`
(`tools/quick-smoke.mjs`: boot, hatch, feed, every button opens, an old save opens, reload,
start screen). It fails fast and has no retry. Notes-only pushes skip CI. The full `npm test`
runs **locally before you push**, and in CI only nightly (when main changed) or by hand
(`workflow_dispatch` with `full: true`); it never holds up a deploy. At the start of a session,
look at the last nightly run. A flaky step is a bug: file it, do not re-run until green. A new
feature gets **node checks** (`tools/sim/`: seeded, on the test's own clock; `npm run test:node` is
in the CI gate), and browser steps only for what a page shows (layout, pixels, one end-to-end walk)
in the full suite, not in the quick smoke (owner, 30 Dec 2026: "make the CI as useful as possible,
just make sure that the gates are not flaky there"). Rules for smoke steps: `notes/learnings.md`
("Writing smoke steps"); for node checks: `notes/testing.md`.

**Adversarial reviews, regularly** (asked by the owner, December 2026): after every larger
feature, and at the start of a session that follows several feature sessions, have a fresh
reviewer (a sub-agent that gets the code and the design notes, not your conclusions) try to
break what matters most: the core loop (`notes/game-loop.md`: can a child get stuck, nagged,
or rewarded for the wrong thing?), saves and migrations (can progress be lost?), the
toddler rules (anything that needs reading, precision, or can fail?), and the assumptions in
the notes (is each still true in the code?). Also run `node tools/pace.mjs` and
`node tools/monkey.mjs`. File what survives as issues labelled `bug` (or `needs-owner` for a
design question), fix the ones that need no decision right away, and note in
`notes/learnings.md` what the review taught.

**An adversarial review before every push to `main` that changes the game** (owner, December
2026: "I noticed more and more bugs … due to the increasing complexity"). Before pushing, a
fresh sub-agent that has not seen your reasoning gets the diff since `origin/main` (`git diff
origin/main`), the notes it touches, and the task: break it. Crashes and errors, a child stuck
or a screen that never closes, progress lost or a save that will not load, races with the rest
of the game (night, the director, other modes, a reload, a second finger), anything against the
toddler rules, and tests that pass for the wrong reason or do not test what they claim. Size it
to the change: a one-line fix gets a short focused look at that line and its callers; a feature
gets a full review (more than one reviewer when it touches several systems). Fix what it finds
before pushing; what needs a decision becomes an issue (`bug` or `needs-owner`). Say in the
commit or the push report that the review ran and what it found. Not needed for pushes that
change only notes or only tests.

Quick start:

- `npm start` serves the repo on http://localhost:8123 (no build; plain ES modules).
- `node tools/shot.mjs '/dev/lab.html?all=1' out.png` takes a headless screenshot (software WebGL).
- `npm run test:node` runs the real game in plain node (`tools/sim/`: no browser, seeded, stepped by the test; seconds, in the CI gate). New checks of game rules and behaviour go here first; the browser is for layout, pixels and end to end (`notes/testing.md`, #184).
- `npm run test:changed` runs the node files and browser sections that touch what changed since origin/main (`-- --dry` says which and why; `notes/testing.md` step 6): the loop while working, not a gate.
- `npm run check` is the fast browser-free check (syntax, imports, offline file list, EN/NL keys); the deploy runs it too.
- `npm test` runs the full Playwright smoke test (server must be running; about 20 minutes, in sections: `node tools/smoke.mjs tug toys2` runs only those, and a failure ends only its section); `npm run test:quick` the one-minute CI gate. Its pages use the test flags `?seed=1&fixed=1&calm=…` and wait in game time (`notes/learnings.md`, "Writing smoke steps"). The test flags work only in a dev build (a local server, CI's test runs): the deploy marks the published copy live and drops them there (`src/engine/params.js`, #218).
- `dev/scenarios.html` (and `/?try=<id>`) opens ready-made parks from `dev/scenarios.json` in a separate test save slot, with QR codes for a real tablet.
- `node tools/pace.mjs 30 2` plays 30 minutes as a keen, a casual and an ignoring child and prints the minutes to every milestone (fast, no drawing).
- `node tools/monkey.mjs 200` mashes the screen like a toddler (taps, smears, whole hands) and checks the game survives; slow (~2 s per action in software WebGL).
- The audience cannot read: never add UI that needs reading, failing, or precise touches.
