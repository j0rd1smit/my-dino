# My Dino: game-engine review of time, events, scenes and ordering (16 Dec 2026)

**Status (21 Dec 2026):** steps 1–3 are built (`src/engine/director.js`, #78: one `STAGE` table, moments from the
save every 0.5 s, the present's landing on game time), and steps 8 and 10 (#80: owned timers, the camera's owner).
Step 4, 5 and 7 were solved differently earlier (#62, #64, #40). Step 6 is #60.

Read-only review of `main` at 2129c02. "Verified" means I read the code path end to end. It does
**not** mean I reproduced it in a browser. "Suspect" means plausible but not traced fully.
Line numbers are for src/ at that commit.

## 0. Verdict in five lines
- The owner is right about the **symptom**: things start in the wrong mode, and there is no single place that decides "may a big moment start now".
- He is only half right about the **cure**. The ~20 `Game.after()` callbacks already re-check their own conditions, and I found no harmful one. The real causes are these four:
  (a) logic that runs on the **wall clock** (WAAPI/`setTimeout` in the HUD) and never re-checks anything;
  (b) **ten copies** of the "is the stage free?" test, and they disagree with each other;
  (c) "big moments" are started by **polling `_checkMeter()` from about 8 call sites** instead of by an arbiter;
  (d) **one clock** for everything, and it never stops while nobody plays.
- Recommendation: a small **Director**. It has one `stageFree(kind)` rule table and one moment queue, *derived from the save every tick*. Add a **story clock** that can stop, and owned timers that fire first-in-first-out. Do **not** build a coroutine engine, an event bus or an entity-component system (ECS).

## 1. How ordering works today

**Clocks.** `frame()` (game.js:1678) sets dt = min(0.05, wall dt) and runs `step(dt)` `?fast=N` times.
- Game time therefore follows the frame rate: below 20 fps the game runs in slow motion.
- On CI, `fast=8` × 0.05 gives 0.4 s of game time per frame; on a fast machine it is 8 × 0.016.
- `G.time`, every `after()` timer, every scene and every "director" share this one clock.
- A **second clock** is the wall clock. It drives `hud.flyStar` (850 ms WAAPI, hud.js:610), `hud.flyPresent` (1.7 s plus a 2.6 s `setTimeout` safety net, hud.js:586–607), `pointAt` (hud.js:565) and speech.
- Two game-logic callbacks hang off that second clock:
  - flyStar's `done` runs `_updateMeter(); _checkMeter()` (game.js:579, 1085).
  - flyPresent's `onLand` runs `presentFlying=false; _landPresent()` (game.js:741–743).
  - **Neither re-checks mode or night.** (Verified.)
- There is **no pause** apart from a hidden tab (rAF stops). `this.idle` (game.js:232, reset on pointerdown) is used only to close overlays (game.js:1771–1774).

**Timers.** `after(sec, fn)` (game.js:194) is fire-and-forget: no id, no owner, no cancel. It is ticked in every mode (game.js:1702–1706).
- Same-step timers fire **in reverse order** (LIFO), because the loop runs from the end of the list. (Verified; harmless today, but it contradicts "things happen in the order asked".)
- All about 20 call sites re-check their reason, for example `if (this.night && !a.removed)` or `if (o.watching === a)`. **I found no `after()` callback that misfires.** The cost is repetition, not bugs.
- One retry loop: `_grow` re-schedules itself every 1 s while blocked (game.js:593), for example all night long.
- Timers are not saved, so anything that lives only in a timer is lost on reload. The growing-up show is the case that matters: **#40**.

**Scenes and "big moments".** There is no scene stack. The state is spread over `mode` ('intro', 'play', 'visit', 'look', 'reward'), `rewards.active`, `growShow`, `presentFlying`, `present`, `night`, `keep.on`, `squabble`, `leaveHold`, `world.camFocus` and `actor.frozen`/`script`/`growing`.
- Who may start what is decided **locally**, with ten hand-written predicates that differ:

| predicate | night | visit | look | reward | growShow | presentFlying | keep | idle |
|---|---|---|---|---|---|---|---|---|
| `_checkMeter` game.js:713 (gift/egg/favourite) | **no** | yes | yes | yes | yes | yes | no | no |
| `openPresent` game.js:766 | **no** | yes | yes | yes | yes | – | no | – |
| `_grow` game.js:593 | asleep only | yes | yes | yes | yes | **no** | no | no |
| `openVisit` game.js:1227 | – | – | – | yes | yes | **no** | no | – |
| `openLook` game.js:1263 | – | – | yes | yes | yes | **no** | no | – |
| wishes `live` wishes.js:111 | yes | allowed | yes | yes | yes | no | (per actor) | no |
| `_careStep` game.js:1311 | yes | yes | yes | yes | yes | no | yes | no |
| `canPoop` game.js:908 | yes | yes | yes | yes | yes | no | per actor | no |
| weather `_can` weather.js:60 / garden `_canStart` garden.js:63 | yes | yes | yes | yes | yes | no | no | no |
| favourites `_may*` favourites.js:434,449 | yes | **no** (`mode==='reward'` only) | no | yes | yes | no | no | no |
| keep `_live` keep.js:64 | yes | yes | yes | yes | yes | yes | – | no |

- Big moments are started by `_checkMeter()`, which is called from: a star landing (wall clock), `start` +2.5 s, `rewardDone` +3 s, the end of growing up +1.6 s, `closeVisit`, `closeLook`.
- Nothing calls it on `setNight(false)` or on a mode change. A moment that was refused is therefore re-tried only **by coincidence**. Example: `favourites.pay()` returns false while `G.time < nextAt` (favourites.js:574) and nothing schedules a retry, so the owed thing waits until the next star. (Verified.)

**What already works well (keep it).**
- Per-frame **self-checking state machines**. `Squabble.update` ends itself when either dinosaur is frozen, removed or out of its `tiff` state (care.js:208). `Actor.think()` sends anybody idle at night to bed (actor.js:317).
- These heal any ordering accident: a hatchling or a grown dinosaur that ends up awake at night walks to bed by itself.
- `_eggDue()` is "written as a state, not as an event" (game.js:695). **That is the pattern to generalise.**

## 2. Bugs and near-bugs found

1. **#66 A gift lands in the close-up. Verified, cause found.**
   - `_checkMeter` starts the flight in 'play' (game.js:735). `openVisit` does not check `presentFlying` (game.js:1227).
   - 1.7 s of wall time later, `onLand` calls `_landPresent` unconditionally at `_presentSpot()`. That spot is the front middle of the park (game.js:703), it ignores actors, and it is where the close-up subject usually stands: `visitCandidate` picks the one nearest the child (game.js:1222).
   - The close-up's `zone` keeps dinosaurs out of the picture, but not props.
   - The same race exists with `_grow` (it does not check `presentFlying`) and with `openLook`.
2. **#62 Bedtime breaks the night. Verified.**
   - The moon calls `setNight(true)`, then `wishes.nightfall()` (wishes.js:259), then `_end(sleepy, byChild)`, then `G.reward()`, then `flyStar`. 850 ms of wall time later, `_checkMeter()` runs with **no night guard**.
   - Result: a gift box flies in, or, if the baby is now a kid, `_eggDue` gives a **nest**.
   - `openPresent` also has no night guard, and the "tap me" hand points at it (game.js:1755 checks only `mode`). The hatch then plays at night.
   - On load with `save.night` and `save.pending`, `start()` +2.5 s lands the present at night too.
3. **#64 Time runs while nobody plays. Verified, mechanisms identified.** With the screen on and no touch, all of these keep running:
   - `playT` (buttons arrive unseen, wishes.js:135), `dayT`, `sessT`;
   - wish expiry;
   - squabbles, and their snack is eaten by itself: xp with no star (actor.js:703);
   - poop, rain, flowers;
   - keep's "he did not choose" `KEEP_WAIT` 20 s, which sends a dinosaur out (keep.js:113);
   - the reward scene's idle auto-advance (choose after 14 s, crack every 7 s: reward.js:454/462/482). **One tap on the nest followed by walking away is a full hatch**, then a park overflow, then somebody walks out.
4. **#67 The bubble is detached in the close-up. Verified. Not a scheduling bug.**
   - fx.js:270 switches the bubble to camera space whenever `actor.frozen`, and places it deliberately "in the upper corner **on the other side**" at a third of the screen height. The owner sees exactly that.
   - `frozen` is also set by growing up, the hatch baby, the gate walkers and the meadow (game.js:407/421/599, reward.js:366, meadow.js:219). The rule infers "in the close-up" from a flag others also set, the very lesson in learnings.md ("Who gave it…").
   - Fix in fx.js: test `G.visit.actor === b.actor`, project the head and put the bubble beside it on screen. A scheduler does not help here.
5. **#40 A reload during growing up skips the show.** It is a timer-only state (`after(1.4,_grow)`, `growing` not saved). The Director below derives it from `shownStage`.
6. **#60 Flaky tests. Root causes verified.**
   - Variable dt combined with `fast=N` (game.js:1679–1683).
   - Game logic gated on wall-clock HUD animations (item 1 above). At `fast=8` the game moves on 8× while the star is still flying.
   - About 116 unseeded `Math.random` calls in 20 files.
7. **Suspect (#65 class).** The camera has many writers and no owner: `world.focus(…)` is set by visit, growing up and the reward scene, and cleared by `_endCloseUp` and `RewardScene._finish` (reward.js:518).
   - Correctness depends on guards like `if (mode==='play' && !rewards.active) _endCloseUp()` (game.js:677).
   - An owner token on `focus()` would make "whoever releases last wins" impossible.
8. **Near-bug: overlays do not pause wishes.** Wishes age under the album or the grown-ups' panel (wishes.js:111 checks only `mode`), but keep pauses there (keep.js:66). This is inconsistent, and it is one more row for the table.
9. **Minor: the timer queue is LIFO for timers due in the same step** (above).

## 3. Is a scheduler or director right? Standard practice, filtered for this project

| practice | fit here? | why |
|---|---|---|
| **One arbiter for big moments ("director")** | **Yes. Highest value.** | Fixes #62 and #66 and prevents the next one. Replaces ten predicates and about 8 polling sites with one table. The game already calls wishes.js "the director", so the idea is native here. |
| Moments **derived from the save every tick**, not queued events | **Yes** | Reload-safe for free (#40); survives mode changes; matches `_eggDue`. A persisted event queue would need migrations. |
| **Game clock vs wall clock**; logic only on game time | **Yes** | Removes the HUD races (#60, #62); the DOM animation becomes cosmetic. |
| **Pausable, scaled clocks** (a world clock and a separate "story" clock) | **Yes** | #64: the park keeps living, progress stops. Standard practice (timeScale, multiple clocks). |
| **Seeded RNG** | **Yes, cheaply** | Overwrite `Math.random` with `mulberry32(seed)` (already in skin.js) at boot when `?seed=` is given. That is one line, with zero churn in 116 call sites. |
| **Fixed timestep** | **Tests only** | `?fixed=1`: each frame advances exactly `fast × 1/60`. A production accumulator buys nothing for a toddler pet game, and old tablets already run slow-motion below 20 fps. |
| **Owned, cancellable timers** | **Yes, but modest value** | It mostly removes boilerplate re-checks and makes the order FIFO. Cancel by owner in `Actor.dispose`, `_goOut`, `visit.close`, `keep.end`, `setNight`. A `when` guard turns "wait for the right mode" into data. |
| **Per-actor action queue** | **Yes, for #77** | `emoteQueue` already exists; generalise it to `actor.next(fn, when)` ("do the trick after the chewing"). |
| Coroutines / async-await scene scripts | **No** | The scenes (reward phases, Squabble, visit tools) are explicit per-frame state machines that check themselves: easy for agents to grep and to patch. Generators hide state, cannot be saved, and cancelling them needs the same checks. Churn with no bug fixed. |
| Event bus / pub-sub | **No** | It hides "who reacts to X" from grep. The hub is big but explicit; agents do better with direct calls. |
| ECS, scene graph manager, scene stack | **No** | 15 kLOC, about 5 actors. A **camera owner token** is the only piece of a "scene stack" worth having. |

**Push-back to the owner, in plain words:** "Cancel when no longer needed" is already mostly done by hand, and it is not what broke. What broke is that nothing waited: a gift and a star arrived on their own stopwatch, and nobody asked "is now a good moment?". So the first thing to build is a **queue of big moments that waits for the right mode**, plus a **clock that stops when nobody plays**. Owned timers come second, as tidying.

## 4. Sketch of the API (about 45 lines; `src/engine/director.js`)
```js
// The one place that says what may happen now. Moments are DERIVED from the save each tick
// (reload-safe); at most one owns the stage; everything else asks stageFree(kind).
export const BLOCKS = { // kind → what blocks it (one table instead of ten predicates)
  moment: ['night', 'visit', 'look', 'reward', 'show', 'flying', 'keep', 'away', 'overlay'],
  ask:    ['night', 'look', 'reward', 'show', 'flying', 'keep', 'away', 'overlay'], // wishes, squabbles, poop, rain, flowers
  enter:  ['reward', 'show', 'flying', 'waiting'],                                  // close-up, binoculars (#66: not while a gift waits)
};
export class Director {
  constructor(G) { this.G = G; this.stage = null; this.tasks = []; this.n = 0; this.story = 0; this.awayAfter = 60; }
  /** What is going on right now, as names (the table's columns). */
  _state() { const G = this.G; return { night: G.night, visit: G.mode === 'visit', look: G.mode === 'look',
    reward: G.rewards.active, show: !!G.growShow, flying: !!G.presentFlying, keep: G.keep.on, waiting: !!G.present,
    away: G.idle > this.awayAfter, overlay: !G.hud.overlay.classList.contains('hidden') }; }
  stageFree(kind) { const s = this._state(); return !this.stage && !BLOCKS[kind].some((k) => s[k]); }
  claim(id) { this.stage = id; }  release(id) { if (this.stage === id) this.stage = null; }
  /** Owned timer on the story clock (stops when away) or the world clock. FIFO; `when` = wait, do not drop. */
  after(sec, fn, { owner = null, when = null, clock = 'world' } = {}) {
    const t = { left: sec, fn, owner, when, clock, id: ++this.n }; this.tasks.push(t); return t; }
  cancel(owner) { this.tasks = this.tasks.filter((t) => t.owner !== owner); }
  /** Story time: zero while nobody plays, under an overlay, at the start screen. */
  storyDt(dt) { return this._state().away || this._state().overlay || !this.G.started ? 0 : dt; }
  update(dt) {
    const sdt = this.storyDt(dt); this.story += sdt;
    const due = [];
    for (const t of this.tasks) { t.left -= t.clock === 'story' ? sdt : dt; if (t.left <= 0 && (!t.when || t.when())) due.push(t); }
    due.sort((a, b) => a.id - b.id); // the order they were asked for
    this.tasks = this.tasks.filter((t) => !due.includes(t));
    for (const t of due) t.fn();
    if (this.stageFree('moment')) for (const m of MOMENTS) { const x = m.due(this.G); if (x) { this.claim(m.id); m.start(this.G, x, () => this.release(m.id)); break; } }
    return sdt;
  }
}
/** In priority order; due() reads only the save and the park, so a reload finds them again. */
const MOMENTS = [
  { id: 'grow',    due: (G) => G.actors.find((a) => stageOf(a.data) > (a.data.shownStage ?? 0)), start: (G, a, done) => G._grow(a, done) }, // #40
  { id: 'morning', due: (G) => G.save.owed?.sleepStar && !G.night,  start: (G, _, done) => G._payMorning(done) },          // #62
  { id: 'present', due: (G) => G.save.pending && !G.present,         start: (G, p, done) => (G._landPresent(p, false), done()) },
  { id: 'fav',     due: (G) => G.favourites.dueNow(),                start: (G, f, done) => G.favourites.pay(f, done) },
  { id: 'egg',     due: (G) => G._eggDue(),                          start: (G, _, done) => G._sendNest(done) },
  { id: 'gift',    due: (G) => G.save.stars >= G.starsNeeded,        start: (G, _, done) => G._sendGift(done) }, // flight timed on game time
];
```
`Game.after(sec, fn)` stays as a thin wrapper (`director.after(sec, fn)`), so no call site has to change at once.

## 5. Migration plan (each step ships alone; ordered by value)

| # | step | files | risk | proof (a smoke step) | fixes |
|---|---|---|---|---|---|
| 1 | **Logic off the wall clock.** `flyStar`/`flyPresent` become cosmetic. Their effects (`_updateMeter`, `_checkMeter`, `_landPresent`) run from `G.after(0.85 / 1.7)` in game time. `_landPresent` re-checks `stageFree('moment')`; if the stage is not free, `save.pending` simply stays and lands later. | hud.js, game.js | low | `fast=8`: star → meter updates within 1 game-second; open the close-up during the flight → no `present` until it closes | #66 (half), part of #60 |
| 2 | **`stageFree(kind)` table** (Director without moments yet). Replace the ten predicates in the table in §1, adding the missing `night` and `presentFlying`. `openVisit`/`openLook` refuse while a present is waiting or flying (the owner asked for this on #66). | new src/engine/director.js; game.js, wishes.js, weather.js, garden.js, favourites.js, keep.js | medium (small behaviour changes; re-run `pace.mjs` and `monkey.mjs`) | one test per column: set the flag, assert that no gift, wish, rain or squabble starts | #62 (no present at night), #66 |
| 3 | **Moments from the save, every 0.5 s.** `_checkMeter`'s body becomes the MOMENTS list, and the 8 call sites are deleted. This adds `setNight(false)` and favourites `nextAt` for free. | game.js, favourites.js | medium | full meter at night → nothing; sun → present within 2 s; an owed favourite arrives without a new star | #62, favourite stall |
| 4 | **Sleepy star in the morning.** `nightfall` writes `save.owed.sleepStar = actorId` instead of paying; the `morning` moment pays it after `wakeUp`. | wishes.js, game.js, save.js (optional field, no version bump) | low | moon on a sleepy wish → stars unchanged until morning, then +1 | #62 |
| 5 | **Story clock, and "away" after 60 s without a touch or a shout.** Pass `sdt` to wishes (gap, ttl, playT, dayT), `_careStep`, poop (`actor._needs`), needs decay, weather, garden, keep.t, favourites, reward auto-advance and moments. Keep `dt` for walking, animation, fx and the camera. | game.js step, wishes.js, actor.js `_needs`, care, weather, garden, keep, reward.js | medium: the pace tool's ignoring child must keep tapping | untouched 3 game-minutes: xp, stars, `save.wishes`, `playT`, open buttons and dinosaurs-in all unchanged; one tap → a wish within 40 s | #64 |
| 6 | **Test determinism.** `?seed=N` overwrites `Math.random` at boot (main.js, before Game). `?fixed=1` steps exactly `fast/60` per frame. | main.js, game.js frame | very low (test-only flags) | run quick-smoke twice with the same seed: identical log of `G.time` at each milestone | #60 |
| 7 | **`shownStage` plus growing up as a moment.** Delete the `after(1.4)` and `after(1)` retry chain and the `growing` flag. `sanitize` keeps the field; on old saves `shownStage = stage`. | game.js, save.js, actor.js | low/medium | reload during the show → the show plays again on load; the nest lands beside the proud one | #40 |
| 8 | **Owned timers, FIFO** (`after(..., {owner, when})`, `cancel(owner)` in `Actor.dispose`, `_goOut`, `visit.close`, `keep.end`, `setNight`). Convert call sites when a file is touched anyway. | director.js; call sites | low | unit-ish: a dinosaur walks out with a pending cheer timer → the timer is gone | hygiene; enables #77 |
| 9 | **Per-actor "next" queue** for #77: `actor.next(fn, when)` runs after the current emote or chew. | actor.js, visit.js | low | trick tile tapped mid-catch → the trick plays after the catch | #77 |
| 10 | **Camera owner token**: `world.focus(pos, look, owner)`, `world.release(owner)`. | world.js, game.js, visit.js, reward.js | low | close-up → growing up → close the close-up: the view returns (#65 cases) | #65 (part) |
| – | **#67 bubble**: fx.js only (see §2.4); independent of all of the above. | fx.js | low | screenshot close-up with a wish: the bubble is beside the head | #67 |

Steps 1–4 are a day's work and remove every owner-reported ordering bug. Step 5 is the owner's #64.

## 6. Other observations, briefly
- **three.js leak (verified, small).** `makeGift` builds 9 new Box/Sphere geometries per gift (reward.js:118–134). `_finish` only removes the group (reward.js:510), so they are never disposed. The surprise item disposes only materials that have a map (reward.js:511). Cache the gift geometries as the materials already are (`giftMats`).
- **Bubbles allocate a 160 px canvas texture on every (re)show** (fx.js:211). They are disposed correctly, but a "no" bubble covering a wish bubble re-creates it. Caching per icon would be cheap.
- **Dispose looked OK** for actors (walkers, meadow), eggs and nests.
- **`hud.update` runs inside `step`**, so with `fast=N` the DOM is written N times per frame. This is test-only CPU; move it into `frame()`.
- **Save robustness is good**: versioned migrations, a backup slot, sanitize, and a pending gift kept until handed out.
- **Save gaps are all "timer-only state"**: growing up (#40), the morning change-over (+4.5 s; harmless, the next morning redoes it), the chooser (by design). The Director's "derive from state" rule closes this class.
- **`Date.now()` for `since`** (the order of who goes out) is persistent wall time, which is correct; keep it off the story clock.
- **Notes to update when this lands**:
  - architecture.md ("Game loop", timers);
  - learnings.md: "logic never waits on a DOM animation"; "a rule that says *never during X* lives in BLOCKS"; "`frozen` is not 'in a close-up'".
