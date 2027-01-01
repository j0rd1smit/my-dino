# Architecture

Static site, no build step, plain ES modules. The repo root is what GitHub Pages serves.

```
index.html            page shell: canvas, HUD root, start screen (its search / share tags: tools/make-meta.mjs)
about/                the page for parents that search engines can read: index.html (English), nl/index.html (Dutch), three screenshots
sitemap.xml           the pages a search engine should know (written by tools/make-meta.mjs)
css/style.css         all styles (HUD: door, rail and pockets on the edges, album, grown-ups panel, start screen)
manifest.webmanifest  PWA manifest        sw.js   offline cache (stale-while-revalidate)
assets/               app icons (icon.svg hand-written, PNGs rendered by tools/make-icons.mjs), share.jpg (link preview)
vendor/               three.min.js (r187, bundled with esbuild), qrcode.mjs (QR generator)
src/
  main.js             boot: load/import save, create Game, start screen, register sw
  game.js             Game: renderer, loop, input, rewards, dress-up, day/night, saving
  three.js            shim: `export * from '../vendor/three.min.js'` (no import map needed)
  dino/
    species.js        species specs + applyAge() baby morph           (see dino-builder.md)
    meshbuilder.js    low-level mesh assembly      build.js  spec → skinned geometry
    skin.js           canvas skin textures, scale bump, eye texture
    model.js          DinoModel: mesh + rig + procedural animation (pose channels)
    emotes.js         short scripted performances (hop, roar, dance, …)
    actor.js          Actor: one living dinosaur – state machine, needs, movement
    outfits.js        hats / glasses / neck wear, fitted via anchors from build.js
    care.js           squabbles (two-actor script), small ouches, plaster / sore spot on the snout
    together.js       they play together (#21): the director (when a game may start) and the games (tag, follow the leader)
    favourites.js     each species' favourite thing: who is owed one, the visits, the acts; wallowing in rain puddles
    mud.js            muddy dinosaurs: patches on the bones (anchors.mud), scrubbing, drying off (#9)
    wishes.js         the wish director: who asks for what, when, and what counts as fulfilling it
  world/
    props.js          procedural plants, rocks, hills (vertex-coloured triangle soup)
    world.js          World: sky, light, ground, scenery, themes, day/night, camera framing
    fx.js             pooled sprite particles, ground ripples, thought bubbles
    items.js          food, toys (ball, bubbles, trampoline, stick, frisbee, drum, kite) and the toy cap, the doctor's things
    decor.js          decorations: put anywhere, dragged about, tidied into the toy box
    weather.js        rain showers: the cloud band, rain over the picture, puddles in the place's colours, the rainbow (#9, #10, #74)
    garden.js         thirsty flowers (a bed or the poop-flower row) and the watering can (#10)
    beds.js           a straw bed per dinosaur at night
    sights.js         things to find with the binoculars: the catalogue (SIGHTS), their models, where they stand
  scenes/
    reward.js         egg choosing + hatching, gift box opening
    visit.js          close-up with one dinosaur: stroke, feed by hand, plaster / syrup, catch, the sponge
    lookout.js        binoculars: look around, find and name things
  engine/
    audio.js          Web Audio synthesis: dino voices, sound effects, generative music
    save.js           localStorage save + transfer link / file encoding
    photos.js         the camera's photos (#19): one JPEG per dinosaur in its own localStorage slot
    i18n.js           EN/NL strings, species names and facts
    speech.js         names and facts read aloud: a recorded clip (assets/voice/), else the device's voice (#140)
    mic.js            microphone loudness → "call" event
  ui/
    icons.js          Icons: thumbnails rendered from the real 3-D models + inline SVG symbols
    hud.js            Hud: door, rail of tiles and pockets on the edges (#52, #92), the can, star meter, name banner, album, grown-ups panel
dev/lab.html          dinosaur viewer for shape/animation work      dev/icon.html  icon source
tools/                serve.mjs, shot.mjs, play.mjs, smoke.mjs, make-icons.mjs, make-meta.mjs, check-geometry.mjs,
                      make-voice.mjs (+ make-voice.py, voice-lines.mjs): the recorded voice clips
assets/voice/         voices.json (which voice reads which language), <lang>/manifest.json and <hash>.mp3 clips
```

## Who owns what

- `Game` is the hub. Actors, items and scenes get the game object and call a small surface:
  `scene, camera, world, fx, audio, items, actors, obstacles, night, time, icon(name),
  reward(actor, kind, xp), hint(need), after(sec, fn, owner), cancel(owner), director`.
- `Actor` mutates its own save record (`actor.data` is the object inside `save.dinos`), so
  saving is just `storeSave(game.save)`. Call `game.persistSoon()` after changing anything.
- `DinoModel` knows nothing about the game. It exposes *pose target channels*
  (`model.pose.speed`, `.jaw`, `.crouch`, …). `Actor.update` zeroes all targets every frame,
  then the current state and the current emote write the targets they care about, and
  `model.update(dt)` smooths towards them. That is why behaviours blend without an
  animation graph.
- `World` owns the camera. `world.resize(w, h, bottomInset)` and `world.setHerd(area, tall)`
  feed `_layout()`, which sizes the paddock ellipse (`world.bounds.rx/rz`) and finds the
  camera distance that keeps it on screen above the bottom bar. The paddock grows with the
  family so one baby is not lost in a field. `world.focus(pos, look)` = temporary close-up
  (dress-up, reward scenes), lent to an owner (`'visit'`, `'grow'`, `'reward'`); `release(owner)` returns to the overview
  only for that owner (#80). All camera moves ease.
- `Hud` is plain DOM on top of the canvas. Buttons fire on `pointerdown`.

## Frame

`Game.frame()` → `step(dt)` (timers → pointers → mic → actors → items → reward scene →
present → world → fx → autosave) → `hud.update(dt × fast)` → render → adaptive quality. `?fast=N` runs N steps
per frame (headless tests); the HUD writes the page once per drawn frame, not once per step (#79).
`Game.after(sec, fn, owner)` timers that fall due in the same step fire in the order they were set (first
in, first out, #79); one set inside a timer's fn waits for the next step. **Owned timers** (#80): `owner` is a
dinosaur or a name (`'night'`, `'morning'`); `Game.cancel(owner)` takes back what it still has, also a timer due later
in the same step (`_due`). A dinosaur's timers go in `_detach` and `Actor.dispose`; `setNight(false)` cancels the
bedtime timers (`'night'`), `setNight(true)` the morning's star (`'morning'`). Every fn still checks its own reason
when it runs (the owner is tidiness, not the guard).

## The director (`src/engine/director.js`, #78)

One answer to "is the stage free?", and the big moments worked out from the save (the plan in
`notes/engine-review.md` §5 steps 1–3).
- **`STAGE`**: per kind (`moment`, `grow`, `travel`, `look`, `visit`, `moon`, `game`, `learn`, `visitor`, `care`,
  `weather`, `garden`, `coach`, `arrive`, `wish`, `whistle`, `boxopens` = a gift box opening by itself, #206) the list
  of **`FACTS`** that block it (`off` = not started, `away` = travelling, `night`, `still`, `mode` ≠ play, `scene` = a
  reward scene, `show` = growing up, `flying`, `present`, `growing`, `held`, `playing` = a game of their own, `sheet` =
  the album or the grown-ups' page, `finger` = a finger on the screen, `choosing` = a pocket open, a picture dragged
  out of it or the whistle's faces, `nobody` = no touch for five minutes, `NOBODY`). `G.director.free(kind)` /
  `why(kind)` (the first fact that blocks, or ''). Callers add only what is about one dinosaur or one toy. When the
  director came every kind kept exactly the blockers its old hand-written test had, with these additions: moments wait
  under the album (`sheet`; a growing-up show too, since the review of #186: the album keeps the play clock running, so
  a baby growing by itself could otherwise have its whole show under it), while he carries food (`held`) and while they play a game (`playing`), and a box that has
  flown in lands only where `land` is free (else it waits in the save). A new big state is one row in `FACTS` and a
  word in the kinds it blocks; `tools/sim/director.test.mjs` has a copy of the table (`EXPECTED`) that must be changed
  with it. Not every check asks it yet: the HUD's own ones (`hud.js`), the visitors' stay (`play` or `look`) and
  `openPresent` are still written out.
- **Moments from the save**: `Director.update` (in `Game.step`, every 0.5 s of game time) calls `Game._checkMeter()`
  when `free('moment')` and no `hold` runs. `_checkMeter` works out what is owed: a box waiting in `here.pending`, a
  favourite thing (`favourites.pay`), a nest (`_eggDue`), a holiday box (`_holidayGift`), a full meter. A refused moment comes on a later tick by
  itself (before, it needed the next star: a favourite thing waiting for its 40 s pause stalled). **One at a time,
  with a pause**: when a tick changes something (a box flies or lands, a nest goes to another place), the next moment
  waits `PAUSE` (5 s; a nest sent elsewhere was followed by a box 0.5 s later in the review). The old call sites
  became pauses: `hold(2.5)` after the start, `hold(1.5)` after a trip or the first touch after time stood still,
  `hold(1)` after every star (the box flies once the star is in the meter), `hold(1.6)` after a growing-up show,
  `hold(3)` after a gift's scene, `hold(3.5)` in the morning. A **named hold** can be let go early: `holdFor(why, sec)`
  and `let(why)` (`held()` asks), in one place (`holdFor(why, sec, area)`: its end a game time, it holds nothing
  elsewhere and holds again back there); a games box holds the next moment in its place 60 s,
  `holdFor('games', 60, area)`, and `openTable` lets it go (#191: a nest landing under the hand would put the table's
  button to sleep, #187). Holds are not saved.
- **Logic on game time**: `hud.flyStar` and `hud.flyPresent` are pictures; the present's landing is
  `G.after(1.7, _presentArrived)`, which still lands it only in the park (else it waits in the save). The present's
  picture waits at its end point until the game takes it away (`flyPresent` returns that function; at most 8 s): on a
  slow tablet the game clock runs behind the wall clock (dt is clamped to 50 ms), and the box would otherwise vanish
  for a second between the picture and the park.
- **Tests**: `tools/sim/director.test.mjs` (the table, and the moments, in node: `npm run test:node`). A test that hides a waiting
  present by setting `game.present = null` must also `game.director.hold(1e9)` (and set `holdUntil = 0` after): the
  director sees the box owed in the save and lands it again. A test that calls
`game.step()` itself does not run the HUD. dt is clamped to 0–50 ms (never negative: see learnings, "Weather that fills the sky").
With `?fixed=1` (tests, #60) every step is exactly 1/60 s: a frame runs as many of them as its time holds (at least
one) × `fast`, so the game's speed is the same and only the step size stops depending on the machine.
`game.advanceUntil(cond, gameSeconds)` (tests) steps the game without waiting for frames and draws now and then;
while it runs, `frame()` only draws.

## Game modes

`intro` (start screen, HUD hidden) → `play` ⇄ `visit` (the close-up with one dinosaur;
dress-up is its hats pocket since #52, there is no `dress` mode any more), `play` ⇄ `look`
(binoculars) and `play` ⇄ `reward` (egg / gift scene on the stage in front of the paddock, HUD hidden).

## Rewards and progression

Three currencies with three meanings (why: `notes/game-loop.md`, "Rewards").

- **Growth, per dinosaur.** `actor.reward(kind, xp, cooldown)` → `game.reward(actor, kind, xp,
  stars)` adds xp to that dinosaur: baby → kid at 20 xp → adult at 80 (`src/dino/growth.js`).
  A wish fulfilled is 2 xp; waking up, making peace, fetching a stick and healing 2–3; everything
  else 1. While a dinosaur is a baby its xp is multiplied
  by `BABY_RATE[hatch order]` (1.5, 0.8, 0.6, 0.5 …): the first baby grows fast, later ones slower.
- **Eggs come from growing.** `Game._eggDue()` is a *state*, not an event: there is a
  dinosaur, none of them is a baby, no egg is waiting, and species are left. `_checkMeter()`
  (run after every star, after the growing-up show, after a reward scene, at start, 3.5 s into
  the morning, at the first touch after time stood still, and when the binoculars, dress-up or
  a close-up is closed: it only acts in the park, **never at night** and never while time
  stands still, #62/#64) then
  puts a nest of three eggs next to the dinosaur that just grew (`growProud`). So there is one
  baby at a time, and an old save whose dinosaurs are all grown gets a nest at once.
- **A favourite thing comes from growing up.** `Favourites.owed()` is a state too: a
  dinosaur of stage 2 whose `spec.favourite` is not in `save.unlocked`. `_checkMeter()` asks
  `favourites.pay()`, which lands a big present (`game.here.pending = { kind: 'gift', sp: [], id }`)
  beside that dinosaur (only for a grown-up of the area he is in). See "Favourite things" below.
- **A holiday box comes from playing in a holiday's window** (`src/holidays.js`, owner 24 Dec 2026). 20 holidays, each
  a row `{ id, day(y) → Date or [Date], win: [before, after], items, box }` (days: fixed, Easter offsets, n-th weekdays,
  King's Day's Sunday rule, `eidFitr`/`eidAdha` from the mean lunar year, `divali` from a table then the new moon);
  `holidaysAt(d)` lists every holiday on at d, the day's owner first (its own day and the next first, then the nearer day,
  coming before over, same-day ties take turns; none on a `QUIET` day, 4 May); `holidayAt(d)` is that owner: one holiday a day. In a window, `_checkMeter()` asks `_holidayGift()` after
  the nest and before the star gift (so also when `allDone`): `holidayDue(save, pocket)` keeps a day record
  `save.holT = { d: 'YYYY-MM-DD', at: playT, got }` and answers the day's holiday's first thing he has not got, is not
  already waiting in another area's box and whose pocket is open (an outfit needs `open.dress`, a decoration
  `open.place`), once `PLAY_MIN` (2.5) minutes of that day's play clock have run; at most one a day (`got`). The box is
  `here.pending = { kind: 'holiday', sp: [], id }`, landed like a favourite thing: no stars, no `rewards++`, no rung. Its
  own kind on purpose (review): a copy of the game from before holidays knows only egg, gift and party and drops it, where
  a `gift` with an id it does not know became a free ordinary box; the thing then simply comes again.
  `holidayBoxed(pending, save)` tells `_landPresent` (a box in the holiday's colours, `makeGift(false, boxOf(id))`,
  1.2× size; empty, never landing, if he has the thing by now), `_sweepEmptyBoxes` (keeps it) and `_emptyBox` (no stars
  back: `pending.id` is set). The sanitiser keeps a holiday box with any plain id (a thing of a later version: this copy empties it, no stars); `holT` is in `keepUnknown`'s
  SKIP (the sanitiser checks it). **Test pages have no holidays** (`today()` is null with `?seed`, `?fixed` or
  `navigator.webdriver`) unless `?date=YYYY-MM-DD` names a day (`?date=0`: off); `tools/sim/holiday.test.mjs` tests it (in node the module reads the address once, when it is first loaded: a test makes its first game on its `?date` before it imports the module).
- **Stars buy gift boxes only.** Meter full (`boxPrice` in ladder.js: `STAR_STEPS` 3, 5, 7 … 20 stars,
  indexed by `save.rewards`, 20 up to box 60, then one more every 4 boxes up to 30, by the smaller of boxes opened and
  ladder gifts owned) → a gift box flies out of the meter into the park. Gift boxes
  hand out `UNLOCK_ORDER` (outfits, places, decorations and toys – ids are unique across the
  catalogues; the favourite things are not in it; ordered by gameplay value, #143: `Game._nextUnlock()` gives the first id not in `unlocked`, but never a third toy in a row). When everything is unlocked no box comes (`Game._nextUnlock()` is null: `_checkMeter` keeps the stars, owner: never an empty box). A box that would be empty (an old save's `party` box, or one waiting in another area when the last thing was unlocked) never lands: `_emptyBox` drops it and gives its stars back (`rewards` one less), `_sweepEmptyBoxes` at start and after every gift.
- At most one present stands in the park (`game.present`, `game.here.pending` = `save.areas[save.area].pending`); a nest that is
  due waits until the gift box has been opened, and the other way round. Every area keeps its own
  waiting present; at most one nest waits in all areas together (`_eggDue`). A nest that does
  not fit here goes to `_eggArea()`'s area (see "Areas" below).
- **A present only lands in the park, and while one flies or waits there is no close-up (#66).**
  1.7 game seconds after it leaves the meter `Game._presentArrived(pending, pos)` runs: in `play` (no reward, no
  growing) it lands; anywhere else it stays in `here.pending` and the director (`_checkMeter()`) drops it from the sky
  on the way back. `openVisit()` refuses while `present || presentFlying`; meanwhile a sore one does
  not ask (`askT` is held), a tap on it sniffs towards the present and `hint('care')` points the hand at
  the present (`_pointAtPresent`), and `Wishes._pick` asks no close-up-only wish (wash, teeth, trick,
  outfit; camera review: else a need he could not answer, repeated). `openLook()` refuses and
  `_grow()` waits while one flies (a growing-up show may still start beside a standing present), and the door
  gets class `away` (scaled to nothing, still in its grid cell so the ledge does not move;
  `Hud.update` notices the change) until the present has been opened.
- One dinosaur per species (8 today), at most `AREA_ROOM` (4) in each area: see "Areas" below.
- **Nothing lands at night** (#62): `_checkMeter` returns at night (a full meter, a nest that
  is due, an owed favourite thing all wait), `_grow` waits for the day, a present still flying
  when the moon comes does not land (it stays in `here.pending`), and a present that already
  stands in the park (or is still dropping in) is put out of sight by `setNight(true)`
  (`_presentAway`, the same as on a trip to another area: the prop leaves the scene, `here.pending`
  stays) and lands from the sky again with the morning's `_checkMeter` (#128).
  The sun: `wishes.morning()` after 2.5 s (it waits until the sleepy one is up); the director holds moments for
  3.5 s. The moon only yawns (a soft pop) during a
  growing-up show, a present flying in or a present's scene.
- **Growing up first, then what it brings**: `_checkMeter` also waits while any actor is
  `growing` (the show calls it when it ends, so a nest lands beside the proud one), and
  `_grow` waits while a present is flying. Without this the morning landed the nest 3.5 s in
  and the show started a moment later around it (review of #62).
- **Time stands still while nobody plays** (#64). `Game.untouched` counts game seconds since
  the last real touch (`touched()`: the window's `pointerdown`, a `pointermove` with a button
  or pressure down (a long stroke, rubbing, a drag), `keydown`, all captured, and a shout into
  the microphone: any loud sound that trips the shout detector, a TV too, keeps time running); `Game.still` is true after `stillAfter` (`STILL_AFTER` = 60 s,
  `?still=N`). It is one flag that every progress clock reads, so a later director can own
  it: `Game.reward` / `Actor.reward` / `giveStar` pay nothing, `_checkMeter` waits, the wish
  director stops (`dayT`, `sessT`, `gap`, `playT`, so no new wishes and no buttons by the
  clock), needs do not drop and `poopT` does not run (`Actor._needs`, `canPoop`), `_careStep`
  starts no squabble or cold, the rain clock and the thirst clock stop (`weather.update`,
  `garden._canStart`, a thirsty bed does not age), and the reward scene's "nobody tapped, so it goes on by
  itself" (`RewardScene.idle`) waits. What keeps running: walking, sitting, napping, favourite
  things, emotes, mud drying, a running shower, wishes running out (the park gets quieter, not
  busier). The first touch: `untouched = 0` and the director holds moments for 1.5 s more. A wish completed
  while still is paid in full (`Game.reward` lets kind `'wish'` through: he did it).
  `noTouchFor(sec)` asks the same for a shorter wait: the reward scene goes on by itself (an
  egg chosen after 14 s, a crack every 4 s) only while he touched in the last 20 s.

## Save format (version 7, localStorage key `my-dino-save-v1`)

```js
{ v: 7, area: 'valley',          // the area he is in (AREA_IDS: valley, beach, snow, desert)
  areas: { valley: { decor: [{ id: 'balloons', u, v }, …], pending: {kind, sp, id?} | null }, beach: {…}, … },
  nextId, stars, rewards, unlocked: ['cowboy', 'beach', …],
  open: { food: true, … },      // which buttons have arrived (see "Buttons that arrive one at a time")
  intro, playT, dayT, wishes, flowers,   // the start, the clocks, wishes done, flowers (know, the meals learned for the empty bowl, went with #81)
  learn: { feed: 3, pet: 1, … },  // how often he did each thing the pointing hand teaches (SKILL_IDS; #133)
  tips: { trick, photo }, night, // the two counters that are not hints
  found: [sight ids],           // found with the binoculars, in the order he found them (optional, no version)
  sights: [sight ids], sightAt, // the later sights that have arrived (LATER_SIGHTS order) and the playT of the last (#109, optional, no version)
  eggAt, twoBabies?,            // the playT of the last hatch (the late eggs' wait); the park keeps two babies (#186: only true; both optional, no version)
  games?, labs?,                // the games and the lab (notes/games/README.md "Saved"): his level and counts per game, his mark, the stars; kept by keepUnknown, cleaned by cleanGames
  gameAt?,                      // the playT the last game came at (#191, src/ladder.js gameDue; optional, no version, not in the link)
  settings: { lang, sound, music, voice, mic, ouch, poop, sideways }, t /* ms timestamp */, w /* id of the write: two copies of the game, below */,
  dinos: [{ id, sp, seed, xp, area, outfit: { hat, eyes, neck }, needs: { food, fun, love }, ouch, plaster, shown?, babyAt? }] }
```

- `babyAt` (optional, #186, only on a baby) = the `playT` its baby clocks count from: the second nest after
  `SECOND_BABY` minutes, growing by itself after `BABY_GROWS` (game-loop.md, "Two babies"). `addDino` sets it at the
  hatch; `sanitize` keeps only a real number within 0 … `playT` and gives any other baby (none: a save from before, a
  transfer link, which does not carry it; a string, a boolean, a list, out of range) the park's `playT`, so its clocks
  start when this version first opens the park, never at an old hatch (`eggAt`) or near 0; a kid's is dropped.
  `twoBabies` (`Game._checkMeter` sets it when it sends a second-baby nest, eggRule `'second'`; never because two
  happen to be babies, which old saves have) is kept only as `true`. Both are in `keepUnknown`'s SKIP (this copy checks them itself); an older copy keeps them as unknown
  fields (#117) and plays the park by its own rule (no nest while anybody is a baby).

- `gameAt` (optional, #191) = the `playT` the last game (ladder.js `GAME_ORDER`) came at: the next waits `GAME_EVERY`
  minutes of play after it (and `GAME_GAP` other gifts, read from the order of `unlocked`). `Game._gameArrived` sets it;
  `sanitize` keeps only a finite number, put within 0 … `playT`; it is in `keepUnknown`'s SKIP. A save without it (from
  before the games, or from a transfer link, which does not carry it) waits for nothing: its next game comes with the
  next box the gift rule allows. The games themselves are ids in `unlocked` (in `LINK_IDS`), the table's button is
  `open.games` (`OPEN_KEYS`); an older copy that writes the save back drops `open.games` (it does not know the key) and
  keeps the rest, and `Game._gamesUp` puts the flag back at the next start, quietly.

- `shown` (optional, #40) = the stage he has seen the dinosaur at. `Game.reward` writes it (the
  old stage) when xp crosses a stage, before the 1.4 s wait and the show; `Actor.growTo` writes
  the new stage when the show swaps the model. An actor is built at `min(stageForXp(xp), shown)`,
  and `Game.step` looks once a second for one smaller than its xp and starts the show, so a
  reload in the middle of growing up plays it again (and the nest lands next to it). Missing =
  as big as its xp says (older saves, and transfer links, which do not carry it).

- **Areas (v5)**: an area is owned when it is the valley or its place id is in `unlocked`
  (`areasOwned(s)`); `areas` has an entry for every area that has decorations or a waiting
  present (a missing one = empty). Every dinosaur has an `area`. `fitAreas(s)` (the end of
  `sanitize`) makes any save keep the rules: an unknown area → the valley, the current area is
  owned, at most `AREA_ROOM` per area (the overflow, newest first but never the baby, moves
  to the first owned area with room, else the next area opens), at most one waiting nest in
  all areas, a nest in a full area moves too, but never onto a present waiting in another area
  (nowhere to go: it is dropped and comes again by itself), and an area holding a waiting present
  is owned (else he could never get there, and a nest there would stop the eggs for ever). **Migration 4 → 5**: the area he was in = the old
  `theme`; the newest baby and the dinosaurs that were `in` (the longest-in last) stay there, the
  first four; the meadow ones go to the first owned area with room in `AREA_IDS` order (the valley
  first, so with an old `theme` of `beach` they land in the valley), opening the next places as
  needed; the
  old `decor` and `pending` belong to that first area; a favourite decoration goes along with a
  dinosaur that moved, so it is there with it. `in`, `since`, `theme` and the top-level
  `decor` / `pending` are gone.
- **`learn` (v6, #133)**: per skill of the coach (`SKILL_IDS` in save.js, append only; `SKILLS` in
  ui/coach.js says how many times each must be done), how often he did it himself, 1–9 (0 is left
  out). `sanitize` keeps known ids only. **Migration 5 → 6** turns the old `tips` into `learn`: a
  counter of his own doing that had reached its old limit (the hand had stopped) becomes learned,
  one that counted hands shown gives at most 1 (give → feed ≤ 3, toys ≥ 3 → 2, visit ≥ 3 → door 3,
  sleep ≥ 3 → moon and sun 2, cuddle → pet ≤ 3, present, poop, area ≤ 2, water / 2 (it was counted
  twice), brush / seesaw ≥ 3 → 1, nestGo (or nestAway ≥ 8 → 2) → nest, whistleCall → whistle and
  callFace, ptero / plesio ≤ 1, seek (#138, the binoculars' own finds) → lookFind ≤ 3), then a floor
  from what the park shows (links never carried tips): wishes ≥ 10 → feed 3, pet 3, toys 2, pick 3;
  wishes ≥ 20 with the door → door 3; rewards ≥ 2 → present 2; flowers ≥ 2 → poop 2; found sights
  → look, lookPan, lookFind (2, or 1 for one); the album → album 1; later sights → look 2. Only
  `trick` and `photo` stay in `tips`. A new park (no wishes) learns everything from the start.
- `sanitize()` in save.js accepts anything and returns a valid save (unknown species are
  dropped), so old or hand-edited saves cannot crash the game. Bump `v` and migrate there
  if the shape ever changes.
- A **gift box** stays in its area's `pending` until `rewardDone()`, after what was inside has been handed
  out: a reload in the middle of the gift scene brings the same box back. (A nest is a state,
  `_eggDue`, so it is cleared at once; a nest waiting in another area's window is a
  `pending` of kind `egg` there.)
- **Transfer link, v5 (only what matters)**: `encodeSave()` → a flat JSON list of numbers →
  deflate (`CompressionStream`) → base64url, carried in the URL hash `#s=c…` (`k…` when there is
  no CompressionStream; shown as link + QR code), or the whole save as a JSON file. Names become
  numbers through `LINK_IDS` in save.js (species, outfits, places, decorations, toys, areas,
  sights): **append only, never reorder** (an old link must keep its meaning; save-compat pins the
  list), an unknown name travels as its string. The list: `[v, nextId, stars, rewards,
  unlocked, openBits, area, lang, flagBits (sound, music, voice, ouch, poop, sideways), found,
  [intro, playT, wishes, flowers], areas (one entry per `AREA_IDS` place, `0` when the save has
  no entry for it, else [decor flat as id, u·50, v·50], pending as [kind, species, id] or 0), dinos flat (8 each: id, sp, seed, ⌊xp·10⌋, area, hat, eyes,
  neck), learned (#108, one per dinosaur in the same order: [the tricks it learned as ids, ⌊learn·10⌋]),
  [the later sights that arrived as ids, sightAt rounded] (#109), allDone (#117: 1, 0 or null),
  learn as one count per `SKILL_IDS` id (#133: moving the park to a new tablet must not bring the
  hands back), and only when the park has one of them: [twoBabies (1, else 0), his level per game in `LEVEL_IDS` order, his mark (#224: its `MARK_IDS` index, append only, only when it is not binoculars, the first, or the counts follow: then 0), and his games played well of each kind in `LEVEL_IDS` order (#217, the counts toward each game's prize; 0 for none, trailing zeros left out; [] when only the versions follow), and the ladder version of each game alone's level (#189, below); each part only when it or one after it has something]
  (#189, #191 answer 7: his level travels with him; `LEVEL_IDS` append only like `LINK_IDS`: memory, ttt, connect4,
  whois, jigsaw, song, spotdiff, hide; a rung for the three against the dinosaur, `ladder.js`, his level of the shared
  rule rounded for the others, null for a game whose level never moved (never played; or a record as new, made the
  moment a game opened: left for the wrong game, draws, held endings; it then arrives as new, a 2-rung step), trailing
  nulls dropped; a rung arrives with a one-rung step, counts and the rest of the record start fresh; a level past the
  end of `LEVEL_IDS` is skipped; and a fifth part, the ladder version of each game alone's level (#189: a ladder
  that grew maps an older version's level onto itself, `skill.js` `clean`; null for the first ladder, trailing nulls
  dropped, left out when every one is: a level arrives with the version it was sent in, so a new copy's level is not
  mapped twice, and an old copy's link, with none, is mapped once. An older copy given a new link reads the level as
  its own ladder's rung: a little harder there, and it keeps the level without its version, so when that tablet
  later takes the new copy the level is mapped a second time (the review of 30 Dec 2026: one rung too hard for spot the
  difference, which his next games undo; a table that spreads the rungs wider, as who is it's would, makes it more).
  A known limit: it needs a link opened on a tablet with an old copy cached, and a fix would send the levels in the
  first ladder's scale with the exact level and its version in the fifth part). An older cached copy of the game (from before the release: #191 and #189 step 4 went
  out together) keeps a `{ v: 2, lo }` record it is given (its `cleanGames` copies plain data), and opens the games
  table only in a test slot (its `Game.labOn` needs `?try` or `?slot`, a slot with a save of its own): in his park it
  never plays a game, so it can never rebuild an `{ s, … }` record there (checked in its code, 30 Dec 2026))]`
  (a field added at the end: an older game reads the list without it; a link without it gives a kid
  or grown-up the jump through `sanitize`; a park with neither two babies nor a level makes the same link as before). The text is `sum|list`: `sum` is a 24-bit FNV-1a of the list's text in base 36, and a
  code whose sum does not match is refused (#97: deflate has no checksum, and most one-letter
  damage used to open as a slightly different park). xp travels to a tenth, rounded down, so a
  link never pushes a dinosaur over a stage it has not grown to. Left out (they are this device's, or come back by themselves): needs, ouches,
  plasters, tips (trick, photo), night, sleepy, the clocks of the day, mic. Eight dinosaurs in two areas: 155
  characters (the v4 object link was 722). Old `z` / `j` links still open (through the
  migrations). On boot
  `saveFromUrl()` reads the hash; if the device already has dinosaurs a grown-up is asked.
- **Photos (#19)** are not in the save: `engine/photos.js` keeps `{ v: 1, p: { <dino id>: { sp,
  seed, t, src } } }` under `my-dino-photos` (a 512 px square JPEG at quality 0.8, smaller if the
  canvas is; 20–50 KB as a data URL, at most 250 000 characters). Why apart: the save is written
  every few seconds and travels in a link / QR code that holds about 3 KB. `photoOf(d)` only
  answers when id, species **and** seed match (ids start at 1 again in a new game: a stranger's
  photo never shows). "Save to file" writes `{ ...save, photos: allPhotos() }`, "Load from file"
  calls `setPhotos(raw.photos)` (the old slot goes first; none: they are cleared), a park from a
  link and "start over" call `clearPhotos()`. `cleanPhotos()` is checked by `tools/save-compat.mjs`.
  **The save always wins the storage** (shared per origin, with the rest of the website too;
  review of #19): `storePhoto(d, src, saveChars)` keeps the photo for this visit at once and
  writes it 2.5 s after the last one (`flushPhotos`, also on pagehide / hidden: a child mashing the
  camera writes once), and only while a probe write shows twice the save's size (at least 64 K
  characters) still free; else it stays for this visit only. `storeSave()` that fails asks
  `dropOldestPhoto()` and tries again until the save fits or no photo is left (the dropped ones
  still show this visit). The smoke fills the storage to the brim and proves the save still writes.
- `sleepy` (optional, no version; only kept while `night`): the id of the dinosaur whose
  sleepy wish the moon answered; its star is paid when it wakes (#62). The transfer link does
  not carry it (it is one star).
- Needs are saved, and `_catchUp()` lowers them a little for the time the game was closed
  (never below 0.25) so the dinosaurs are pleased to see you but never suffer.

## Deployment (GitHub Pages)

Nothing to build. Pages must use the **GitHub Actions** source: the workflow publishes (see
"Deployment" below). The service worker only registers on https, never on localhost; it is
network first (2.5 s limit, then the cache), so a new version shows on the next visit. Add any
new file to `CORE` in `sw.js`.

## Vendored code

- three.js r187: `npm pack three`, then
  `esbuild three.module.js --bundle --format=esm --minify --outfile=vendor/three.min.js`.
- qrcode-generator 2.0.4 (MIT) as `vendor/qrcode.mjs`.
- **Licence** (the owner, 31 Dec 2026: no commercial copies): PolyForm Noncommercial 1.0.0 from that day on (`LICENSE`,
  with its `Required Notice:` line; `package.json` `license`; README; a line in the about pages' footer). Up to and
  including a3b064e the repository was MIT, and stays MIT for anyone who got a copy then; the history was not rewritten
  (a granted licence cannot be taken back, GitHub keeps old commits reachable, and every commit hash quoted in the
  notes and issues would break). The owner, asked, settled it (1 Jan 2027): "no need to rewrite the git history". The
  `vendor/` files keep their own MIT licences.

## Testing

- `npm start`, then `npm test` — `tools/smoke.mjs` (the full suite, about 20 minutes on a 4-core machine) plays
  hatch → feed → refuse → dress → night → present → reload → transfer link, and fails on any
  page error. Run it before every push; CI only runs it nightly or by hand. It runs in sections (the story on
  one page, then the pages of their own and the modules): a failure ends its section, the seconds per section
  are printed, and `node tools/smoke.mjs tug toys2` runs only those (#60).
- `npm run test:quick` — `tools/quick-smoke.mjs` (about 40 s), the CI deploy gate: boot, hatch,
  feed, an old save, every button and page opens and closes, reload, start screen. No retry.
  `PW_CHANNEL=chrome` (both scripts) uses an installed Chrome instead of Playwright's browser.
- CI (`.github/workflows/deploy.yml`, December 2026 review): `test` (check + quick smoke,
  a newer push cancels it) → `deploy` (one at a time, never cancelled); notes-only pushes do
  not run; `full` = the whole `npm test`, nightly when main changed, or `workflow_dispatch`
  with `full` (and `seeds`, the node step's parks, 5 by default: #227). By hand:
  `gh api -X POST repos/j0rd1smit/my-dino/actions/workflows/454193431/dispatches -f ref=main -F 'inputs[full]=true' -f 'inputs[seeds]=10'`
  (`seeds` as text, `-f`: a number sent with `-F` is refused with 422). The repository is public, so standard runners
  cost no Actions minutes.
- `node tools/play.mjs '/?autostart=1&q=1&nosw=1&fast=4' outdir 1180 820 wait:3000 tap:0.5,0.5 shot:a …`
  for scripted sessions with screenshots (see the header of the file for the step list).
- Test flags (`src/engine/testflags.js`, #60; nothing changes without them; **a dev build only**: every reader of the
  address goes through `pageParams()` in `src/engine/params.js`, which on the live site keeps only `try`, `slot`, `labs`
  and `voice` (the owner's play-test tools), #218; `tools/sim/params.test.mjs`): `seed=N` (a seeded `Math.random`, set
  before any module runs: testflags.js is main.js's first import), `fixed=1` (steps of exactly 1/60 s, plus
  `game.every(fn)` / `game.unwatch(fn)`: fn after every step, `game.quiet(keep)`: the park at rest, and a trip's iris
  and the grown-ups' pages' minute on the game's clock), `hold=1` (`game.timeHeld`: drawn frames never step the game,
  only the test does), `date=YYYY-MM-DD` (the day for the holidays and the shared level rule, `SK.today()`), `calm=1` or
  `calm=weather,games,…` (weather, ouch,
  piles, wishes, favourites, games: none starts by itself; `game.calm.<kind> = false` lets one come again). The
  full suite opens every page with `seed=1&fixed=1`, most with `calm=weather,games`, and waits in game time
  (`gameWait` in `tools/smoke-lib.mjs`, on `game.advanceUntil`). How to write a step: learnings.md, "Writing smoke steps".
- URL flags: `autostart` (skip the start screen), `q` (lock render quality), `fast=N`,
  `nosw` (no service worker), `still=N` (seconds without a touch before time stands still,
  default 60, `0` = never: #64). The smoke tests run with `still=0`
  (their steps poke the game from the console, which is no touch) and switch them on in the
  steps about them. `window.game` is exposed for poking from the console.
  `voice=try` also plays a language's try-out voice clips (Recorded voice).
  The full suite switches the dinosaurs' own games off at boot (`calm=weather,games`, #21, #60; the quick
  smoke still uses an init script); the steps about games (`tools/smoke-together.mjs`, imported by `smoke.mjs`)
  start theirs by hand. `node tools/smoke-together.mjs` runs them alone (about 2 minutes) in
  the `play-together` scenario, plus the steps that change the park for good (growing up
  mid-game, a reload mid-game).
- `node tools/smoke-voice.mjs` (about 40 s; also at the end of `npm test`): the recorded voice. `node tools/make-voice.mjs
  --check` (in `npm run check`): every spoken line has its clip.

**Test scenarios** (owner, December 2026: "example scenarios for testing … scannable with a QR"):
`dev/scenarios.json` holds ready-made parks (`{ id, title, test, save }`; any save format, the
game migrates it), `dev/scenarios.html` shows each with a QR code and a button (published with
the site: https://jordismit.com/my-dino/dev/scenarios.html). The game's `?try=<id>` loads that park
into a **save slot of its own** (`src/engine/slot.js`: every storage key of the save and the
photos gets `@try`; `src/main.js` `tryScenario()`), then turns the address into `?slot=try` so a
reload plays on (a page with `?try=` plays in `try` whatever its `?slot=` says, and `tryScenario()` refuses any other
slot; any `?slot=` is a test slot, lowercased, odd letters as `-`, an empty one `try`: an empty or odd name once meant
the real park, and a scenario, a transfer link or "start over" there replaced it and its photos, #230); a small pink "test · try" label shows at the bottom. The real park (no `slot`)
is never touched. save-compat opens every scenario; the smoke test opens one and checks the real
park. Add a scenario: a new entry in the JSON (an id of a-z, 0-9 and -, a title, what to test).
**Levels** (#228; owner, 31 Dec 2026: "an option in the dev scenarios where I can try the different levels"): the page
has a picker for each game (every level of its ladder, with what it is); a pick puts `&lv=jigsaw.8,memory.3` on every
link and QR code (and `#lv=…` on the page's own address, so a reload keeps it). `tryScenario()` writes those levels into
the scenario's save (`src/scenes/games/levels.js` `applyLevels`: 1 is the first rung; the rule's other memories go, so
the next game deals exactly that level) and drops `lv` from the address; it works only with `?try=`, so never in the
child's own park. After that the level rule moves the level as usual. `lv` is one of the live keys (engine/params.js).

`node tools/pace.mjs [minutes] [runs] [profiles]` plays the real game with a scripted child
(`keen`, `casual`, `ignoring`: how many wishes it answers and how fast), without drawing and
at twenty steps a frame, and prints the minutes of play to every milestone plus the longest
stretch without anything new. About 100 s per 30 played minutes. Run it after changing
anything in the reward or growth numbers, and put the table in `notes/game-loop.md`. Its
children call `game.touched()` whenever they act (a minute without a touch and time stands
still, #64); a row says how many seconds time stood still, which should be 0. It cuts the
play into sessions of five minutes (`SESSION=5`, the default; `SESSION=0` = one long one).
Its children travel too: they follow a beckoning window (a nest or the baby waiting there) and
now and then go to another area by themselves (`travel`, `wander` per profile); a row counts
the trips and the minute every area opened.

## Decorations (`src/world/decor.js`)

`BUILD[id]()` makes a Group standing on y = 0 (`userData.tick` animates it, `userData.poke`
names its trick, `far` = stands behind the park, `low` = flat). `Decor.list` holds the placed
ones: `{ id, obj, pos, u, v, solid, held, … }`. Positions are stored as fractions of the
paddock (`u = x / rx`, `v = z / rz`, up to 1.3 out, not in front of the fence), so they keep
their place when the paddock grows. Up to `MAX_COPIES` (3) of a kind, `MAX_DECOR` (16) in
all; when full, the oldest copy of that kind moves instead (never a "no"). A new kind in a full park:
one of the others **goes home** (`Decor._roomFor`, `_goHome`, #115): a copy of the kind with the most copies,
the oldest of those, never one in a hand or in use and never the only one of a resident's favourite thing
(`Favourites.wanted`); its picture flies in an arc into the decorations tile (`Hud.flyHome`; with `cat` 'toys' the
same for a toy, #107). Never a puff,
which in this game means "gone" (it is still in the pocket). Before, the oldest was dropped silently, a
favourite pond too.

A decoration's own animation gets the smoothed night value (`world.night`, 0 by day to 1 at night) from
`Decor.update`: the lanterns (#106) glow in their own colour at night with soft halos and a light patch on the
ground, made only on the first night (so the pocket picture and the gift box never show them), and no real
lights. `poke()` also sets `userData.kick = 1` for animations that play the trick themselves (the swing's push,
the waterfall's gush); `userData.pickY` raises the touch target; `userData.dispose()` frees a decoration's own
materials and textures when it goes.

Second block of the gift ladder (#106): `userData.tick(o, t, dt, night, wind)` also gets `wind` =
`world.gloom` (0..1, a rain cloud): the windmill's sails turn faster under it. A tick may set
`userData.sfx` to a sound name: `Decor.update` plays it (only in mode `play`) and clears it; the bird
bath's birds tweet on landing that way. The bird bath's two birds (`bird()` helper, `userData.birds`
for tests) are a small state machine (`away` → `in` (an arc) → `sit` (hops, dips, turns) → `out`); a
kick (tap, or a dinosaur drinking) or night sends them off, and none come at night. The tent's two
flaps are hinged on the door edges (`quaternion.setFromAxisAngle` about the slanted edge), open a
little from the start (so the pocket picture shows the dark door), wide while `userData.open` is set
(the baby inside) or for 2.2 s after a tap. `BATH_Y`/`BATH_R` and `TENT` are exported for the visits.

Third block (#106): a decoration with `userData.watch` gets, from `Decor._near` every step, `userData.near` (the head
of the nearest awake dinosaur within 6 m, a vector, or null) and `userData.nearD` (its distance on the ground): the
sunflowers turn their heads to it (clamped to ±1.25 rad, so the faces stay in sight), the train toots when one comes
within about 2 m (at most once every 14 s). The four new builders build into an inner group `w` with a scale (1.15–1.25),
so their measurements stay in the units they were designed in; a tick converts world points with `w.worldToLocal`.
`puffer(parent, n)` is a small pool of soft cloud sprites (the train's chimney, the volcano), each with its own
material (disposed in `userData.dispose`), kept tiny while unused so they do not stretch a bounding box (the gift
reveal and the pocket picture frame the thing by its box). Tests read `userData.heads` (sunflowers), `toots` and
`laps()` (train), `spout()` (fountain) and `puffs` (volcano).

- tray tap → `Game.usePlace(id)` → `decor.add(id)` at a free rim spot; tray drag → `add(id, ground)`
- finger down on one = its trick (`poke`); if the finger then moves, `grab` → `carry` → `release`
  (`Game._pointers`, pointer kind `decor`). Released over the button bar (`hud.bottomInset`),
  where the toy box shows (`hud.setCarrying`), it is removed. The big toys share this gesture
  and the toy box (pointer kind `toy`, #127: see "Toys", *Carried and put away*).
- `solid` > 0: dinosaurs are pushed round it (`Actor._move`; only a favourite's walk is planned round it,
  `favourites.wayTo`, #209), dropped things avoid it
  (`Items.clearSpot`), `_goDecor` stops with the nose at it.
- every change → `Game._decorChanged()` → `save.decor = decor.toSave()`.
- `INSIDE_IDS`: things the dinosaurs use (the favourite things) are kept within `INSIDE`
  (0.76) of the paddock instead of `REACH`, also when loaded from an older save: a pond that
  stood on the rim slides in. `it.user` = the dinosaur using it right now (`random()` skips it,
  and `Actor._move` does not push that dinosaur off a solid thing it stands on).
- The bird bath and the tent are in `INSIDE_IDS` too: the visits (`VISITS` in favourites.js) need room round them.
- The seven newer models are built with `soup(g, (b) => …)`: one `GeoBuf` (props.js) =
  one mesh = one draw call. `mound()` makes slabs, boulders and puddles. Sizes the acts need
  are exported (`TREE_TIERS`, `SUNROCK_TOP`, `ROARROCK_TOP`, `LOG_R`, `LOG_LEN`).
  `userData.low` / `.flat`: the picture is taken from above.
- The **perch** (#110) is where the Pteranodon visitor lands (`PERCH_TOP` = its ledge height, `SOLID` 0.6, poke
  kind `perch` calls `game.visitors.perchPoked`). It is not in `INSIDE_IDS` (it may be dragged out), but its first
  spot is `_freeSpot(true, 0.3, 1.6)`: just inside the fence, near the back middle. `_freeSpot(inside, mid, room)`
  scores a rim spot by the room to the others (between their edges: the distance between middles minus both half-widths
  from `_size`, #167; middles alone let the stepping stones' 2.8 m row or the tent overlap their neighbours), capped at `room`, minus `mid` per step from the middle: a spot
  that only maximises distance lands at the screen edges, and a tall thing on the back rim sits under the top
  buttons of a sideways phone. The other decorations keep the old defaults (same spots as before).

## Favourite things (`src/dino/favourites.js`, issue #12)

Why and what: `notes/game-loop.md`, "Favourite things". `game.favourites` is the manager;
`Game.step` calls `favourites.update(dt)`.

- **Who loves what**: `spec.favourite` in species.js (a decoration id). `favouriteOf(sp)`
  returns it only if the decoration and its act exist.
- **Earning**: `owed()` → `[{ id, data }]` for every grown-up whose thing is not unlocked.
  `pay()` (called from `Game._checkMeter`, after a waiting `save.pending`, before the nest and
  the stars) decides: the one that just grew up (`game.growProud`) at once; otherwise a nest
  that is due first; otherwise the first owed one, but not before `nextAt` (40 s after the last
  favourite arrived). It sets `save.pending = { kind: 'gift', sp: [], id }` and calls
  `Game._landPresent`, which asks `boxed(pending)` and builds `makeGift(true)` (big, blue and
  gold); `present.id` goes to `RewardScene.startGift`, and `Game.applyUnlock(id)` does the rest
  like for any decoration. No stars, `save.rewards` unchanged, no new save version (`id` is an
  optional field that `sanitize` keeps only when it is some species' favourite).
- **Visiting**: `Actor.think()` asks `favourites.go(actor)` after the toys and before its
  idle choices. Conditions: `actor.cool.fav` has run out (55–85 s after a visit started, 8–30 s
  after loading), no wish, no ouch, no script, not night, a free copy of the thing in the park
  (`thing(actor)`: the nearest whose `user` is nobody). It claims the thing, creates the visit
  `F = { actor, it, def, t, done, spot, face, at }` (`actor.fav`), and walks there in state
  `tofav`; on arrival state `fav` (part of `Actor.busy`), turns to `F.face`, then
  `def.act(M, actor, F, dt, P)` runs every frame from `Actor._behave` → `favourites.behave`
  until it returns true (`favourites.visits` counts those).
- **The walk there goes round what stands in the way** (#209, `_walk` → `wayTo`). Nothing else in the park
  walks round a decoration: `Actor._move` only pushes the walker back, softly, so it squeezes through the joint
  of two touching ones out in the park, but along the fence it stood in the corner until it gave up (16 s).
  `wayTo` is an A* search on a 0.2 m grid of the paddock (closed: the walker's push reach in a solid decoration
  or a gift box (its push is from radius × 0.7), less 0.15 m for the soft push; open: where it stands and
  round the spot, inDecor's slack; its own cell and the spot's always, else a spot near a decoration's edge,
  its cell's middle deeper in, was never reached), cut to the turns a straight walk cannot skip: `[]`
  straight, waypoints (goTo legs, `arrive` 0.3, state `tofav`), or `null` (no way: walled in, or the spot in
  one; the first walk goes straight, as before). Costs in a Float64Array and a closed set: float32 rounding
  pushed equal costs again and a search with no way ran to the 20000 cap (27 000 pushes, 16 ms; now 3 900,
  3 ms, the review). A walk stuck on the way (`_stuck`: under 0.4 m in 3 s, a fresh window each leg) is
  planned again from where it stands, two new plans at most (a stuck moment that finds none uses none up): a
  decoration put down in its way, or a plan from inside
  one (put down on it: the plan leads out through it, and the push left it short of a waypoint). Not when
  the new plan is `null`, or straight while it already walks straight to the spot (a friend on it): that
  would start a new leg's clock, and walled in it stood there 24 s (the review); it walks on and gives up at
  16 s as before. The whole walk gives up after 24 s (`F.walkT`: each leg starts its own `stateT`). Probe
  (16 crowded parks × 40 visits, live mates): give-ups 4 of 536 → 0 alone, 7 of 640 → 0 with two. A plan
  costs 0.02 ms (median) to 2 ms (4 dinosaurs, 10 decorations, node). Node check: `fav-nest.test.mjs`, the
  wall to the fence (no way point in a decoration's reach) and a ring round the thing (gives up at 16 s).
- **Never stuck**: `update()` ends a visit as soon as the dinosaur is in any other state
  (a call, bedtime, a scene, a finger leading it), is `frozen` (a close-up), or the thing was
  picked up, moved or tidied away. `_end` frees the claim and runs `def.end` (props such as
  the fish). `tap()`, `pet()` and `follow()` leave a dinosaur in state `fav` alone, like one
  that is eating, so a toddler's hand does not cut every act short.
- **Drop-by visits (#106)**: decorations that are nobody's favourite can have a little visit of their own
  in `VISITS` (same shape as `ACTS`, plus `can(M, a, it)`): the bird bath (a grown-up whose mouth reaches
  over the rim drinks: head down, laps, splash, a happy hop) and the tent (a stage-0 baby that fits crawls
  in, turns round hidden, peeks out of the door, looks left and right, giggles, hops out; `it.user.fav.boo`
  set by a tap on the tent jumps to the hop out). `go()` falls back to `_dropBy(actor)` when no favourite is
  due: its own clock (`cool.dropBy`, 15–40 s after loading, then 6–14 s between tries, 40–75 s after a visit),
  35 % per try, the nearest within 7 m that `can`. `_dropBy(actor, it)` forces one (tests). They run on the
  favourite machinery (`_visit`, `behave`, `update`'s releases, `_end`), so they are just as unstickable, and
  they pay nothing.
- **Putting the thing in the park**: `Decor.add` → `favourites.placed(it)`: a `place` wish for
  it is done (`wishes.did`), and its dinosaur comes at once (`cool.fav = 0`, `favNow`).

**How to add a favourite** (or change one):

1. The model: a `BUILD` entry in decor.js (one `soup`), its id in `INSIDE_IDS`, a `SOLID`
   radius if others must walk round it, `userData.poke` for a tap. Check the id against
   outfits, places and toys (one namespace).
2. `favourite: '<id>'` in the species.
3. The act in `ACTS` in favourites.js: `spot(M, a, it, F)` returns where to stand and sets
   `F.face` (helpers: `standOn`, `standAlong`, `standBeside`: three quarters towards the
   child, inside the paddock; `standBeside` also skips a side where a solid decoration, a gift box,
   a nest (`game.obstacles`) or a trampoline stands: a spot inside one cannot be reached, and the
   walk gave up after 16 s on every visit, #126); `act(M, a, F, dt, P)` writes pose targets from `F.t` (seconds
   since it stood ready) and returns true when over; `once(F, key, time)` for one-off moments;
   `height(a, it)` for a thing one stands on; `leave: true` if it should walk off afterwards;
   `standSide` (December 2026) stands side-on to the thing, its flank at it, turned the way that faces the
   child most (the stump; `F.side` says which flank); the leaf pile turns `F.face` away so the tail lies over it.
   A prop the act holds (the Allosaurus' bone, `makeBone()`) is the act's own copy (`userData.own`, `M.drop`
   in `end`); the decoration hides its own while `userData.held` is set, and `end` clears it too.
   The second wave (December 2026): the stepping stones hop the dinosaur along five spots of one decoration
   (`stoneAt(it, i)` from `stoneXZ` in decor.js; each landing `F.spot.copy(a.pos)`, or `behave` pulls it back to
   the spot it started from; a nest or a gift box on a stone means no visit now, at one end it starts from the other,
   and the hop off the far end goes on or to a side, never into one: `stonesOff`, #203. Decorations too, #207: the
   ring puts a crowded park's neighbours at the row's ends, so the start may step further back or aside, and with no
   start free of them there is no visit (it could only push at one and give up after 16 s); the hop off may land at a
   decoration's edge or towards the park's middle instead. Best of all a start in front of the end and a hop clear of
   the row: first choices, not rules, so no visit is lost. The row itself is turned along the fence when the usual turn
   a little towards the middle would put an end stone outside it: `Decor._rowFits`, like the slide's `_alongRim`), and the fruit tree's act drives the decoration (`userData.pull` 0 … 1 bends the
   branch down; `null` lets it spring back, so `end` clears it). A decoration of several parts in a row can list
   `userData.spots` ([x, z] in its own space): `Decor.pick` tests a ball round each instead of one round the middle
   (one big ball for the row stole taps meant for its neighbours). The tap passes its ray on (`Decor.poke(it, ray)`,
   Game's pointer down), so the stones' poke sings the stone under the finger; a nose's poke has no ray and the whole row
   sings (#167: pick() used to keep the spot of every pick, drags too, and a later nose-poke sang that old stone).
   `end` to remove props. Emotes that set `hopY` (hop, cheer, giggle) must not be played while
   it stands on something: use `leap()` and write `hopY` in the act.
4. Sizes: write everything from `a.reach`, `a.radius`, `a.hopHeight`, `a.mouthPos()` – never
   a number that only fits an adult. A baby is half the size and a Brachiosaurus' mouth is at
   1.5 m (baby) to 3.7 m (adult).
5. Look at it for a baby and an adult from a fixed camera: inject a save
   (`localStorage['my-dino-save-v1']`) with that species, the thing unlocked and in
   `decor`, then `a.cool.fav = 0; a.favNow = true; a.setState('idle'); a.idleFor = 0`, wait
   for `a.fav.ready`, `game.world.focus(camPos, lookAt)` and screenshot at chosen `a.fav.t`.
6. Nothing else: the present, the tray picture (`icons.decor`), the wish and the smoke test
   (which plays the act of whichever species hatched first) pick it up.

## Deployment

- Live page: https://jordismit.com/my-dino/ (`https://j0rd1smit.github.io/my-dino/` redirects
  there; the owner's account has a custom domain). `main` is the live branch. `.github/workflows/deploy.yml` runs on every push to `main`:
  job `test` runs `npm run check` (`tools/check-site.mjs`), asks the API whether Pages is on and plays the one-minute
  quick smoke in headless Chromium (no retry; the full suite runs nightly or by hand); job `node` runs the node tests
  in two shares at once beside it (`tools/sim/run.mjs --shard=k/2`, notes/testing.md "Measures"); job `deploy` (only
  when all passed and Pages uses the "GitHub Actions" source) copies `index.html`, `manifest`,
  `sw.js`, `sitemap.xml`, `css/`, `src/`, `vendor/`, `assets/`, `about/`, `dev/` into `_site`, writes
  `version.json` (`{ sha, date }`), marks the copy live (`node tools/mark-live.mjs _site`: `LIVE = true` in
  `src/engine/params.js`, so the test flags do nothing there, #218) and publishes it. Notes, tools and tests are not
  published.
- When Pages is off the workflow stays green and says so in a warning and in the run
  summary (a red run on every push would only be noise).
- `version.json` in the repo says `dev`; the grown-ups panel shows whatever it finds
  ("Version a1b2c3d · date"). That line is the way to tell which build a device is running.
- New files of the game must be in `CORE` in `sw.js` (the check fails otherwise; not the voice clips) and, if
  they live in a new top-level folder, in the `cp` line of the workflow.
- Service worker = network first with a 2.5 s limit, then cache. It revalidates
  (`cache: 'no-cache'`) because GitHub Pages lets browsers keep files for 10 minutes.
  The exception is a recorded voice clip (content-hashed name): cache first ("Recorded voice").
- After a push, check the result: `gh api repos/j0rd1smit/my-dino/actions/runs?per_page=1`
  for the run, `curl -sL <live>/version.json` for the commit that is live, and
  `curl -sL <live>/src/engine/params.js | grep 'LIVE = true'` for the live mark. The suites cannot play the published
  site any more (they need the test flags, which are off there since #218): they play a local server.

### Living next to the owner's website

The game is a *project site* of an account whose user site (`j0rd1smit/j0rd1smit.github.io`,
a Hugo blog deployed to its `gh-pages` branch by `peaceiris/actions-gh-pages` with
`cname: jordismit.com`) owns the domain. So the game is served at `jordismit.com/my-dino/`
and **shares one origin with the whole website**. Checked December 2026:

- The two deployments are independent (different repos, different mechanisms); the blog
  publishing never touches the game and the other way round. The blog has no `/my-dino`
  path, no service worker and no web manifest.
- Shared per origin: `localStorage`, Cache Storage, storage quota, permissions.
  - The blog's Whisper tool keeps its model in the cache `transformers-cache`. Our service
    worker therefore only ever deletes caches starting with `my-dino-` (it used to delete
    everything that was not its own – that would have wiped the tool's download).
  - Our save uses one namespaced key (`my-dino-save-v1`) and "start over" removes only it.
    Never call `localStorage.clear()` or `caches.keys()`-and-delete-all in game code.
  - Microphone permission is granted per origin: allowing it in the blog's tools allows it
    for the game too (the game still only listens when a grown-up switched it on).
- The path is case-sensitive (GitHub uses the repository name as written). The repository
  was renamed from `My-dino` to `my-dino` on 17 December 2026 (#29): `/my-dino/` is the game,
  the old `/My-dino/` is now the blog's 404 (Pages does not redirect it; a redirect page in the
  blog is suggested in j0rd1smit/j0rd1smit.github.io#32). Saved parks were not affected (they
  are kept per domain); a game added to a home screen from the old address must be added again.
  What to change here when the address changes: "Being found", below.
- If the custom domain ever changes, the origin changes and saved parks stay behind on the
  old one: move them with the transfer link before switching.
- The workflow writes a `404.html` that sends lost visitors under `/my-dino/…` to the game.

## Recorded voice (`src/engine/speech.js`, `tools/make-voice.mjs`, #140, December 2026)

Everything the game says out loud is a closed list (`tools/voice-lines.mjs`, 180 lines per language: names, "It is
a …!", facts, come here, growing, likes / does not eat, who is it for, cheese, brush, clean, the tricks' words, the
counting, the sights). Each is recorded in advance with one voice per language and shipped as a small MP3, so it
sounds the same on a 2019 tablet as on a new phone (the owner, 21 Dec 2026: "pre build mp3 is safer … letting this be
up to device specs is too big of a risk"). English: Piper's **en_GB-cori-high** (chosen by ear by the owner). Dutch:
Piper's **nl_BE-nathalie-medium** at length 1.2 (the owner: "Nathalie is fine", 21 Dec 2026).

- **Files.** `assets/voice/voices.json` says which Piper voice reads which language (`model`; `null` = none chosen,
  `try` = a voice to listen to first; `length` = speaking slowness, 1.1). `assets/voice/<lang>/manifest.json` maps
  each line's text (the lookup key: `voiceKey()` in speech.js, NFC and single spaces) to its clip,
  `assets/voice/<lang>/<hash>.mp3`. One clip per distinct text, MP3 mono 22.05 kHz 32 kbit/s, silence trimmed,
  levelled to the same loudness: 180 clips, 1.8 MB, about 7½ minutes, for English.
- **The hash** is of what was rendered: the engine tag (`ENGINE` in make-voice.mjs), the voice, its settings and the
  text Piper read. So `node tools/make-voice.mjs` records only what is new or changed (a changed line, voice,
  setting or pronunciation) and deletes clips no line uses any more. `--check` (in `npm run check`, so in CI) needs
  no Piper: every line has its clip under the right hash, no stray files. A changed text without a new recording
  fails the push. A language without a chosen voice is reported and passes.
- **Pronunciation.** The species' `say` respellings ("Para-saw-rolo-fus") were made for device voices; Piper gets
  most real names right. `PRONOUNCE` in make-voice.mjs swaps what Piper reads per language; it changes the recording,
  never the lookup key (the game keeps passing `say`). `--score` runs a Whisper round trip over the clips and lists
  the lines a machine understands worst (learnings.md, "Recorded voice").
- **Takes.** Piper is not the same twice, and some takes come out mumbled. After recording, Whisper listens to each
  new clip; one it mishears is recorded again, up to 3 times, and the take it hears best is kept (`--retake` does
  this for every clip, `--quick` skips it).
- **The tool** sets itself up: a Python venv with piper-tts, lameenc (the MP3 encoder: no ffmpeg needed), numpy,
  faster-whisper and jiwer, the voice models from huggingface.co/rhasspy/piper-voices and Whisper "small" (from
  Hugging Face on first use), all in `~/.cache/my-dino-voice` (outside the repo; `MY_DINO_VOICE_CACHE` to move it).
  Needs python3, pip and curl. Recording all 180 lines of a language takes about 6 minutes on 4 cores, listening
  and retakes about as long again (`nice`d).
- **Committed in plain git, no LFS, not built in the deploy.** ~2 MB per language; changes are rare and only touch
  the changed lines. LFS would bring a quota and an LFS checkout step in the Pages workflow for a few MB. Rendering in
  the deploy would make every deploy depend on pip and Hugging Face downloads and 6 minutes of CPU: a failed
  download would leave the live page silently on the old version. The clips are deployed as part of `assets/`.
- **Playing.** `say(text)` looks the text up in the language's manifest. With a clip and a running audio context it
  fetches and decodes the clip (the decoded buffers of the last 16 are kept; a decoded clip is ~50 times its MP3)
  and plays it through `audio.comp`, the game's compressor, so the first-tap unlock that iOS needs is the game's own.
  A clip that takes longer than 2.5 s to arrive is dropped; a newer line or `stop()` cancels a pending one. No clip
  (no voice for the language, a line nobody recorded, a clip that will not load, the context not running): the
  device's best voice for the language, or silence (the old behaviour, still there as the fallback). The voice switch
  and the sound switch both silence it, and switching either off stops a line mid-word. While a clip plays,
  `audio.loudUntil` keeps the microphone from taking the voice for a child calling.
- **Offline.** The clips are not in the service worker's install list (`CORE`): the first visit stays small. After
  the first tap, `speech.warm()` fetches the current language's clips in the background, two at a time (on https
  with a service worker only, as `main.js` registers it; on the first visit it waits until the new worker controls
  the page and asks for voices.json and the manifest again, so all three are kept). The worker answers a clip
  (`assets/voice/<lang>/<hash>.mp3`) **cache first**: its name is its content, it never goes stale. Switching the
  language warms the other one. Clips of changed lines stay in the cache until `VERSION` is bumped (a few kB each).
- **Tests.** `tools/smoke-voice.mjs` (full suite only): the main park's every said text is recorded
  (`recordSaid`); with its own park it plays a fact, the album, a trick's word, the catch counting and a sight, and
  checks that every text is a line of the list with a clip in every voiced language, that clips play through the
  audio context, that a new line stops the playing one and that the voice and sound switches keep it quiet.
- **Choosing the Dutch voice** (or changing any voice): set `model` in `assets/voice/voices.json` (and a `credit`
  for the README), run `node tools/make-voice.mjs`, listen, commit `assets/voice/`. To listen to candidates first:
  put one in `try`, run `node tools/make-voice.mjs --try`, play the game with `?voice=try` (those clips are
  git-ignored: the tool puts a `.gitignore` in the folder of a language without a chosen voice).

## Being found: search engines and link previews (issue #35)

The game is a canvas, which a search engine cannot read. Three things make it findable:

- **Tags in the `<head>`** of `index.html`, `about/index.html` and `about/nl/index.html`:
  title, description, canonical address, Open Graph + Twitter card (the picture is
  `assets/share.jpg`, 1200 × 630), JSON-LD (`VideoGame` + `WebApplication`: free, browser,
  ages 3+, English and Dutch, no ads / purchases / accounts / data; no author, no names) and,
  on the two about pages only, `hreflang` (they are each other's translation; the game is one
  address that follows the device, so it has none). **These blocks are written by
  `tools/make-meta.mjs`** between `<!-- meta:start … -->` and `<!-- meta:end -->`: change the
  words in the tool, run `node tools/make-meta.mjs`, commit. `npm run check` (and so every
  deploy) runs it with `--check` and fails when a page or `sitemap.xml` is out of date, when
  the share picture is not 1200 × 630, or when a file it points at is not in the `cp` line of
  the workflow.
- **`about/`**: a static page with real text, three screenshots and a big *Play* link.
  English in `about/index.html`, Dutch in `about/nl/index.html`, **written by hand** (same
  markup and inline styles in both; change both together). Short on purpose: headings, short
  bullets, pictures. Neutral words ("your child"). What it says must stay true: the facts come
  from `notes/state.md`. It is not generated from the i18n guide keys (those belong to the
  in-game parents' page and were being rewritten when this was made). Not in the offline
  list: the game does not need it (the service worker still keeps a copy once it was visited).
- **`sitemap.xml`** (written by the same tool): the game and the two about pages.
- `src/main.js` keeps the long English `<title>` of `index.html` (it used to replace it with
  "My Dino" at boot, and search engines read the page after the scripts ran); other languages
  still get the short translated name. `renderStart()` (run at boot and on every `onLang`)
  puts it back when the start-screen flags switch to English.
- `<noscript>` in `index.html` links to `about/`. The start screen has no link to it (its
  *For parents* button opens the in-game page); a link from the in-game page would be welcome.

**The address of the game is written in exactly one place: `SITE` in `tools/make-meta.mjs`.**
Everything else in the published files is relative (the check fails if the address turns up
outside the generated blocks). When the address changes (as it did for #29,
`/My-dino/` → `/my-dino/`): change `SITE`, run `node tools/make-meta.mjs` (rewrites the three `<head>`
blocks and `sitemap.xml`), commit. Then by hand, because they are prose: the "Live" lines in
`CLAUDE.md`, `notes/state.md` and this file, the repository links in `notes/roadmap.md`, and
the `Sitemap:` line in the owner's `robots.txt` (below).

**What lives outside this repository** (the root of the domain belongs to
`j0rd1smit/j0rd1smit.github.io`, a Hugo site). Asked for there in
j0rd1smit/j0rd1smit.github.io#32 (17 December 2026) and done in that repository
in December 2026 (#35 here is closed):

1. **`robots.txt`** is the Hugo template `layouts/robots.txt` there. It lists both sitemaps,
   so the published file reads:

   ```
   User-agent: *
   Allow: /

   Sitemap: https://jordismit.com/sitemap.xml
   Sitemap: https://jordismit.com/my-dino/sitemap.xml
   ```

   The second line is written as `{{ "my-dino/sitemap.xml" | absURL }}`: if the game's
   folder ever changes, change it there too. A `robots.txt` in this repository would do
   nothing (search engines read only the one at the root of the domain).
2. **A link from the blog**: a card on https://jordismit.com/tools/
   (`content/tools/my-dino/index.md`, like the Cascadia one) that points at the game; its
   picture is a copy of `assets/share.jpg`.
3. **Not done, on purpose** (owner, 21 December 2026): no Google Search Console submission
   (Google finds the sitemap through `robots.txt`; there is no hurry) and no redirect from the
   old `/My-dino/` address (nobody but the owner used it).

`dev/` is published (scenarios, labs) but every page in it carries
`<meta name="robots" content="noindex">`; `make-meta.mjs --check` (so every deploy) fails
for a dev page without it.

Still for the owner, in the GitHub settings of this repository: description and topics
(e.g. `game`, `kids`, `dinosaurs`, `threejs`, `pwa`). The "Website" link is set (17 December 2026).

Checking a preview after a deploy: `curl -s <live>/ | grep og:` and
`curl -sI <live>/assets/share.jpg`; the validators are https://validator.schema.org/ and
https://search.google.com/test/rich-results (JSON-LD), and the sharing debuggers of the
networks (they cache the picture: a changed `share.jpg` needs a re-scrape there).

**How the pictures were made** (December 2026, to redo them when the look changes): a save
with three dinosaurs put into `localStorage` (`my-dino-save-v1`; adult T. rex with the party
hat, kid Triceratops, baby Stegosaurus, valley, day, balloons and two flower beds), the game
opened with `?autostart=1&q=1&nosw=1&open=1` in headless Chromium at 1200 × 630 with
`deviceScaleFactor: 2`, then from the console: hide `#hud`, `game.world.zoom = 1.75`, each
actor `stop()`, `pos` / `heading` set by hand (three-quarter views; a camera this high makes
frontal dinosaurs look squat), `idleFor = 30`, `lookTarget = game.camera.position`,
`lookTime = 30`; wait 5 s for the zoom to ease in (software rendering is slow), screenshot,
scale to 1200 × 630 with PIL, JPEG quality 84 (109 kB). The about pictures the same way at
960 × 640 × 2 with the HUD on: `eggs.jpg` is a new game (no save) cropped around the nest,
`wish.jpg` has `game.wishes.start(actor, 'food', 'fern')` at zoom 1.4, `night.jpg` is
`game.setNight(true)` with `&fast=4`, taken once `game.actors.every((a) => a.asleep)`.

## Saves must outlive versions

`engine/save.js` holds the rules (read its header). In short: `SAVE_VERSION` + one
`MIGRATIONS[n]` step per format change (never edited afterwards), `sanitize()` fills in
defaults for new optional fields, the untouched old save is copied to `my-dino-save-backup`
before a migration, and `tools/save-compat.mjs` (part of `npm run check` and of every
deploy) opens an example save of every past version from `tools/fixtures/` and fails if a
dinosaur, its size, its clothes, an unlock, a decoration or a setting got lost.
Version history: v1 first release · v2 growth thresholds 10/50 → 20/80 xp (xp rescaled).

Guards against losing a park (save review, December 2026, all in `save.js`):
- **Two copies of the game** (two tabs; on Android the installed app and a Chrome tab share the
  storage): every write gets a fresh id `w`. A page writes only over the save it read or wrote
  itself; otherwise `storeSave` returns `'stale'`, `Game.persist` stops saving and reloads (when
  visible), and a page that comes back to the front reloads if the save changed meanwhile
  (`saveChanged()`). Before: an old tab wrote over the newer park 20 s later. Two windows of the
  game *both on screen* would reload one of them every 20 s; on a tablet or phone that cannot happen.
- **Could not read it**: the storage throwing turns writing off for the page (the park may be
  there); stored text that does not parse is kept in `my-dino-save-unreadable` (first one
  wins) before a new park is saved. Before: a new game wrote over it.
- **A newer game wrote it** (`v` > `SAVE_VERSION`, an old copy still cached): it is played but
  never written back as an older save; a newer link or file is refused. **Also when it holds a species, an egg or a
  place this copy does not know** (`fromNewer`, v7, 26 December 2026: new species and places are only ever added, so
  that means a newer game, or one file of this page still the cached old one: the service worker races each file on its
  own). Before v7 an old copy dropped such a dinosaur and wrote the save back without it; v7 itself (an identity step)
  exists only so that the copies from before `fromNewer` stop writing. So **adding a species or a place needs no new
  version** from v7 on; also for a later sight (`fromNewer` knows `LATER_SIGHTS`). **Links and files** (review, 26
  December 2026): a link with a number past the end of `LINK_IDS` or a place past `AREA_IDS` was made by a newer game
  and is refused (`fromList`), and so is a link or a file whose save `fromNewer` flags (the grown-ups' file import runs
  it too). Before, an older copy turned such numbers into nothing: the new dinosaur, place or gift was dropped and the
  park saved over. Only an id this copy has never had a number for travels as a name. **A decoration this copy cannot
  build** stays in the save as it was (`Decor.unknown`, written back by `toSave`; `game.js` loads it although it is
  not "owned"); before, the next trip wrote the place's list back without it.
- **Replaced on purpose** (a link, a file, start over: `storeSave(s, { replace: true })`,
  `clearSave()`): the park that was there goes to `my-dino-save-replaced`, and the grown-ups'
  panel offers "Bring back the previous park" (swaps the two; photos are cleared, as on any import).
- A transfer link opened in a page that already runs the game (`hashchange`) saves, reloads and asks.
The storage key stays `my-dino-save-v1` forever (the number in it is just a name).
Growth thresholds live in `dino/growth.js` (pure, so the test can import it in node).

## Screen size

`main.js fitViewport()` writes `--app-h` (visible height in px) and `--vmin` (1 % of the
smaller visible side) on every resize, including `visualViewport` resizes when a phone's
address bar slides in or out. All CSS sizes use `calc(N * var(--vmin))`; do not write plain
`vmin` / `vh` in the stylesheet.

## The HUD's edges: door, rail, pockets, faces (#52, #92, `src/ui/hud.js`)

Everything a child presses stands on the edges; the middle is the dinosaurs' (#92). `.bar` covers the
screen (pointer-events off, only its buttons take touches) and places three things absolutely: the
`door` (`round door cat visit`) in the bottom left corner, the `ledge` (`.tile cat <id>`, `data-room`
`play` for food / toys / place, `visit` for eat / play / care / dress) as a vertical **rail** on the
right edge (`flex-direction: column`), and the `moon` in the bottom right corner under the rail (in the
close-up there is no moon and the rail stands in the corner). At night only the sun is left, big, in
the bottom middle. Safe areas: every edge thing adds its `env(safe-area-inset-*)` (`--sl`, `--sr`,
`--sb`, `--st`), so a notch on either side of a phone held sideways pushes the rail or the faces in.

One unit `--u` (on `#hud`) sizes every tile: `min(clamp(F, 11.5 vmin, 100px), (height − top row − pads) / 5.4)`,
so the close-up's rail of four still fits under the buttons along the top. The floor `F` is 56 px,
down to 50 px on a short screen (`clamp(50px, 13 % of the height, 56px)`: a phone held sideways, #61, #70).
The top row's term is `max(clamp(46px, 9.5vmin, 72px), var(--xbtn))`, so the rail also fits under the
red ✕.

**The ✕ (#137).** `hud.xBtn` (`button.round.xbtn`, `svgIcon('close')`, `aria-label` `a_back`) is the last
child of `.top .right`, so it is the top-right corner, safe areas included. CSS: `.xbtn` is
`display: none` except in `#hud[data-mode="visit"|"look"]`; there the gear and full-screen button are
hidden, and the look mode's rule that hid `.right` is narrowed to `.right > :not(.xbtn)`. Its size is
`--xbtn` (`clamp(64px, 10vmin, 80px)`, on a phone `(max-height: 500px), (max-width: 500px)`
`clamp(50px, 10vmin, 64px)`); `.close, .xbtn` share `--c: #e8453c`, so the album's ✕ is the same red.
`_bindX()` takes only a clean tap: pointerdown → pointerup on it within 900 ms and 24 px, no other
pointer down meanwhile and no finger still on the park (a `game.pointers` entry less than 8 s old; Enter / Space work
too). `xPress()` pops it, plays the pop and calls `coach.done('close')` and `closeVisit()` /
`closeLook()`; the door back (`_cat('visit')` in the close-up), `lookExit` and the album's ✕ also count
`close`. It has the `learn` class (a slow breath) while `close` is not learned. `_placePocket`'s `top0`
includes its bottom, so a pocket never slides under it. The grown-ups' sheets (`.overlay.parents`)
keep `hud.sheetAt`, reset by any pointerdown / wheel / keydown / scroll on the sheet; `Hud.update`
closes the panel after 60 s and the parents' page (`.guide`) after 90 s untouched.
A hidden `.uprobe` (as wide as `--u`, always laid out) lets `bottomInset` and `rightInset` work out
their size when the door / rail is not drawn (night, a new game before its first tile): the last
measured ratio to the tile size × the tile size now, so a turn of the phone at night is right in the
morning (#65). `bottomInset` is the door's (or the moon's) height + 24; `rightInset` is the rail's
width from the right edge + 8. `Game.resize` hands both to `world.resize`, and `_watchView` re-lays out
when either changes. The park never reaches under the rail: `World._layout()` frames it as always, and
if the paddock's edge would land right of the rail it runs again as `_layout(true)`, framing the park
in the band left of the rail (the camera slides right by `right / width` of the view at the aim
distance, so the park's middle is the band's middle, and every "fits the width" test uses the band's
half-width). Measured: a phone held sideways with grown-ups is unchanged (the height decides); with a
young family (a wider park) its half-width goes from 5.5 to 4.9 m; a tablet or laptop (the width
decides) keeps its park and the camera stands about 13 % further back.
CSS shows only the tiles of the room (`#hud[data-mode="visit"]`). A tile that has not arrived is
`hidden` but still drawn as an empty socket (`.ledge > .tile[hidden]` beats the global `[hidden]` rule
by specificity); the park's ledge itself is hidden until its first tile arrives (`_ledge`). `hud.cats`
maps ids to buttons: `visit` is the door, `sleep` the moon, `water` the can (in `.layer`, placed every
frame beside `garden.spot(thirsty)` by `_placeCan`), `call` no longer exists (the save key stays for old saves).
An open tile leans out of the rail towards its pocket (`.tile.on`: `translateX(-8px)`). The pointing
hand shows a rail tile from the left (`hud.btnCue(b)` gives gesture `side`, `.hand.side`; from above it
would cover the tile over it).

**The pointing hand has one owner: the coach (`src/ui/coach.js`, `game.coach`, #133; the rule in
design.md "Hints without words").** Lasting reasons are looked at every frame by the `CUES` at the end
of coach.js (arrivals: `hud.fresh`, filled by `Hud.arrive`; the present; the wishes in the park; a pile;
thirsty flowers; the whistle's row; a nest in another window; the sun; quiet-moment suggestions), and
call `coach._want(skill, cue)`; the seesaw and the brush do the same from their own update. One-off
reasons call `coach.offer(skill, cue)` (a visitor lands, a trip into a place with room, a new window).
What the hand taught is reported with `coach.done(skill)` from the game's own paths: `give`,
`useItem` (not a gift's own toy: `auto`), `usePlace`, `setNight`, `openPresent`, `openVisit(a, via)`
(not `via 'tap'`: a sore one tapped), `Items.scoopPoop`, `Garden.water(true)`, `Actor.pet` and
`Visit.rubbing` at the purr, `_brushed` / `_washed`, the seesaw push, a visitor's tap, the whistle,
`callFace`, a window trip (and to a nest), `openAlbum`, a ringed picture taken out of a pocket
(`pick`), at the games table who is it's dig (`dig`), his own card in memory (`card`) and his own mark in
tic-tac-toe (`square`; never the friend's help: #196). At most one count per skill in 1.5 s; `save.learn[skill]` ≥ `SKILLS[skill].need` = learned,
and a learned skill's offers are refused. Back-off per reason key (`keys`): `gaps` (default 1.5, 8, 15,
25, 40 s; the present 1–20; the held food 0.6–8; arrivals start at 0) from the reason's start, then
from the end of its last show; a key not offered for 30 s starts afresh. Globally: 3 s between cues
(0.6 for `move`, the next step of a move in hand), ≤ 15 s of hand per rolling minute (`ring`; a cue
starts only if all of its `secs` fit; `move` cues, which follow the food in his hand, are not counted
against it), ≤ 15 shows of a skill per page load, none while a finger is down or lifted < 1 s ago
(0.5 s for `move`; window capture listeners), 1.5 s of quiet after a big moment. A cue's `prep()`
runs only for the cue that won, just before it shows (false: not yet): the tile cue of a park wish
while another pocket is open folds that pocket once `hud.pocketTouchAt` (the coach's clock at its
opening or its last touch) is 4 s old. `coach.poke(skill, key)` restarts a reason's back-off (a
tap on a sore one while a present waits, a tap on a bubble); `coach.forget()` is the panel's "Show the hints again";
`coach.ready()` is for the tests (no distances, no budget used). A cue (the waiting ones are
`offers`) has `key`, `at` = an element, `{el, dy}`, `{sel, dy}`,
`{actor, part}`, `{world}`, `{x, y}` or a function; `gesture` tap · side · rub · glide · swipe; `secs`,
`ttl`, `prio`, `gaps`, `move`, `when`, `onShow`, `over`, `night`. One hand at a time, the highest
`prio` first (the oldest among equals); an offer is tried at once (callers may read `hud.pointing` right after) and then every frame
until its `ttl`. The target is re-aimed every frame (`coach.update` runs in `Game.step`, so tests that
step the game step it too) and must be drawable: an element at ≥ 80 % of its layout width (not while it
pops in from scale 0, nor while it has the `arrive` class: that bug hid every arrival hand), visible, on screen and on top (`elementFromPoint`),
not behind the open pocket (`_underPocket`: the pocket lets taps through between its things, so
`elementFromPoint` sees the park there); a world spot on screen with the canvas on top. Lost for 0.5 s,
the hand goes. Nothing shows in a big moment (intro, reward, growing up, a trip, a present flying,
carrying, time standing still) or under a
sheet (unless `over`) or at night (unless `night`). A cue belongs to the mode it was offered in
(`mode`, set by `_want`): an offer waits up to its `ttl` (3 s) and the finger gate holds it while he
taps a button, so without this a park cue (the cuddle's rub) came up inside the binoculars or the
close-up (owner's play test); a cue on screen when the mode changes ends at once. **The way out** (`close`, `sun`): after `EXIT_IDLE` (10 s) without a touch, prio 55 with
gaps `[0, 8, …]` (the idle wait is the delay), and the binoculars' slide hand does not start in
the 3.2 s before it (`prep`), so it is not pushed back behind them; `close` counts only the ✕ itself.
**One new thing at a time** (design.md §7 of the
hints plan, #142): `_focus()` is a skill shown this visit (`sess`), not learned, not resting, whose
reason is on screen now (wanted within 0.5 s, not blocked, aimable); while there is one, `_try` skips
every cue of a skill that is new (`_new`: no shows this visit, never done), except a `move`, the ✕
(`close`, a way out is never held back) and a key he asked for (`poke` marks it `asked`). A reason that
went (the box opened, the wish ended, the button pressed) holds nothing back. `coach.hide(skill?)` ends it and drops the waiting
offers. `coach.log` (the last 200 shows) and `coach.stats` (hand-seconds) are for the tests and
`tools/pace.mjs`. The HUD only draws: `handShow(gesture, over)`, `handMove(x, y, press, up)`,
`handHide()`.

**Feeding and the bubble as "show me" (#134).** (`Coach.poke` is "show me": a hand on the screen for something else
ends at once, so the one he asked for comes within a second; `G.hint`'s poke for a waiting box passes `tap = false` and
takes nobody's screen, and a tap asking for a hand that cannot come (learned, or resting this visit) leaves the one on
the screen alone. Found by the coach's node port and its review, December 2026.) A park food wish with its pocket open: the cue is a
`glide` from `.pocket .item.want` (`_pocketItems('food')` puts the food a park wish asks for first and
rings it) to `{actor}`; with food in his hand a `move` glide from the food on the palm (`heldPoint`:
`hud.heldEl`'s canvas; the palm takes no touch, so it is never "on top") to the asker. `hud.setHeld`
builds `div.heldfood` = a white glow, `svgIcon('palm')`, the food's canvas; `.hand` has `z-index: 3`
so it is drawn over it. `Game.step` drops held food after 15 s (8 s once `feed` is learned) and bumps
every food wisher's bubble every 1.5 s meanwhile (`fx.bump`). `Fx.update` keeps each staying bubble's
screen circle (`sx`, `sy`, `sr`); `fx.bubbleAt(x, y)` finds one under a finger (a wish's bubble: its
`time` is 1e6). `Game._down` asks it first in the park (unless the touch is on the gift box): held food
and a hungry one's bubble → `give`; else `wishes.showMe(a)`: bump, pop, the wish acted once, then
`hud.openPocket` + `coach.poke` (food → `feed:glide#id`, toy / decoration → `pick#id`), `openVisit(a,
'bubble')` for a close-up wish (not counted as `door`), `poke` for a cuddle, a moon wiggle and `poke`
for a sleepy one; a present waiting: `prop.wob` and `poke('present')`. `Game._onPresent(ray)` is tested
before anything lying or floating in front of the box (#150). Food he put down that the wisher ate
(`putAt`) counts `feed` in `Actor` too.

**The binoculars' cues (#136).** `lookPan`: in look mode a `swipe` keyed `lookPan:<lookout.looks>` (a
counter `lookout.open` raises), `from` = `lookout.hintTarget()` (the comet; for the first 5 s of a look with
the help on it waits for it; else a point 28 % of the width right of the ring), `at` = the centre of
`.glass .aim`, `when` = `lookout.idle > 1.5`, gaps 0, 6, 6, at most three shows a look. `look`: arrivals,
quiet moments, and `hud.sightArrived` offers `look:sight` at the button.

**The close-up's cues (#135).** In `CUES`: a close-up wish of a park dinosaur (teeth, trick, wash, outfit)
or a sore one → `wishTile(…, 'visit', 'door')` (the door; another park pocket folds after 4 s, as for
a tile). In the close-up (nothing in his hand: brush, sponge, food, remedy, ball or trick running):
a cuddle wish → `pet` rub at the head; a wish with a pocket (`care` for teeth / wash / a sore one,
`play` for a trick or the ball, `dress`, `eat`) → `pick` at `.pocket .item.want` when that pocket is
open, else (`pick` not learned, no drag) `hud.openPocket(cat)` once `pocketTouchAt` is 6 s old (3 s
with no pocket open); nothing asked → `pet:visit` rub 3 s after `visit.openAt` with `idle > 3`.
`Game._up` sends a tap on a dinosaur with a teeth / trick / outfit wish to its close-up like an ouch
or a wash (`_cat('visit', 'tap')`, not counted as `door`). `Wishes.update` hides a sleepy or place
wish of the dinosaur in the close-up and does not age it.

Arrivals use `popIn(node)`, which takes the `arrive` class off when its animation ends,
so a new button's "press me" glow (`.fresh:not(.arrive)`) really plays.

`openPocket(id)` fills `.pocket` (alias `hud.tray`, for the tests and scenes) from
`_pocketItems(id)`: the wished-for thing first, then the new ones (`save.fresh`, newest first: set by
`Game.applyUnlock`, cleared by `Game.notNew` when he uses one or after three showings), then the last three
used from that pocket (`hud._recent`, this session only), then the catalogue (outfits by slot). That order is
taken once per opening (`hud._seq`, dropped by `openPocket` and a new close-up) so nothing moves under a finger;
only a wish puts its thing in front. At most `_pocketN()` (3–5 on a phone, up to 7 on a tablet) and a `#box`
item that shows the next handful (`page`); in dress-up "nothing" sits at index N−1. Tiles and pictures with
something new carry `.new` (a twinkle drawn by CSS, `hud.refreshNew`), and `hud.flyNew` flies a new gift's
picture into its tile (outfits into the door).
`.pocket` is a grid two pictures wide; `_pocketN()` is how many rows fit under the top row (three
on any screen so far: five pictures and the box). `_placePocket` puts it left of the rail, level with
its tile (its middle at the tile's middle, but never above the buttons along the top and never off
the bottom), with the tip (`--tip`, a distance from the pocket's top) pointing right at the tile.
A food taken in the hand (`setHeld`) hovers just left of the open pocket (`_placeHeld`). `foldPocket()` folds; `closeTray()` folds and leaves a close-up. Folded by: the
same tile, a mode change, and in the park also a touch on the park (`Game._down`, unless food is
in the hand) and 25 s idle; in the close-up a pocket stays until the close-up ends (45 s idle
ends it). A wish elsewhere only wiggles its tile (`Game.hint`), it never folds an open pocket.
The can hides while a pocket is open (it would cover a picture). The door keeps its face
(`doorActor`) until somebody needs the close-up more or he touches another one, and a tap opens
exactly that one; in the close-up it shows the park (where it goes). In the close-up `enterVisit()` (from `Game.openVisit` and `_visitTo`) fills the faces
(`.faces`, a column down the left edge: `Hud.update` keeps its `top` under the star meter and its
`max-height` above the door; more faces than fit wrap into a second column) and calls `autoPocket()`: care for an ouch / mud / teeth wish, play for a trick or ball wish,
dress for a hat wish, eat for a food wish. `wishes.js` calls `hud.wishChanged(started)` when the
close-up dinosaur's wish starts or ends. `_use(id)` dispatches by the open pocket.
`Game.openDress()` = `openVisit(the hat-wisher)` + `openPocket('dress')`; `wear` acts on
`visit.actor`.

## Camera: overview, zoom, close-ups (`src/world/world.js`)

- **How it moves** (#83, December 2026): `update()` follows its target (`camFocus` in a close-up,
  else the overview) with a critically damped spring (`spring()`, `CAM_W` = 3.6, exact for any
  `dt`; velocities `_camV` / `_lookV`, zeroed while the binoculars are up). It sets off gently,
  peaks at about 0.37·w·distance and settles in about 1.3 s without overshooting. The exponential
  ease before it (`lerp` by `1 - e^(-3.2·dt)`) was at full speed in its first frame: a trick's step
  back went 6–8 m/s at once, the owner asked for "no shake, not too fast"; measured after: 1.1–3.5
  m/s. Fingers steering the overview (`snappy`) still get the quick lerp (16/s). Smoke step: "…the
  camera steps back for it calmly".
- `_layout()` fits the whole paddock for the current screen and herd → `camBase` / `camLook`.
  It measures with a camera of its own (`world._cam`): the real one may be easing, or looking
  through the binoculars with a narrow lens; the real one only gets the new aspect, and its fov
  eases to `baseFov` in `update()`.
  The paddock grows with the family (`Game._herdChanged`: 6 + 2·L² m² per animal, clamped to
  0.36–1.15 of the largest park; only the `AREA_ROOM` biggest count, #90). **A herd change eases** (#90): once
  the game runs, `setHerd(…, ease = true)` lays out as before but keeps the old `bounds` and
  sets `boundsTo`; `update()` eases `bounds` towards it (rate 2.5/s, about 1.5 s) and calls
  `world.onBounds` every frame of it (Game: decor and beds re-laid on the moving rim).
  A screen change (`_layout` from `resize`) still snaps (it clears `boundsTo`). Measured on a
  phone: a baby hatched into a park of four moved the rim 6.93 → 5.51 m in one frame (the
  camera comes nearer so the smallest stays 36 px), and the grown-up walking out 5.51 → 4.25;
  the play-test saw the scenery jump and the ones at the rim shoved in ("things shake").
  Then, in this order (#41, #26, December 2026):
  1. **Aim.** The camera's aim point is tried from the back to the front of the park, and the
     one that brings the camera **nearest to the middle of the park** wins (not the nearest to
     the aim point: that only slides the aim forward without coming closer). With the old fixed
     aim the front edge touched the buttons while the top half was trees, so the park was a thin
     band (18–24 % of the screen).
  2. **Take the lawn that is left.** With the camera fixed, the paddock widens (`rx`) while
     everything stays within 90 % of the width (a dinosaur at the edge stays whole), and deepens
     (`rz`) while the front stays above the buttons and the head room at the back below the
     top: up to 8.2 × 5.4 m, which the scenery leaves free (trees beyond 9.4 × 6.2 m).
  Measured (`node tools/park.mjs out save.js`, 1728×1000 / 1180×820 / 844×390 / 390×844, two
  dinosaurs): the park went from 23 / 24 / 11 / 18 % of the screen above the buttons to
  30 / 28 / 26 / 35 %, and the dinosaurs are drawn 10–25 % larger.
- **Upright phones wait behind a picture (#84, December 2026).** `main.js` `checkTurn` (on resize,
  orientationchange and every 0.6 s, since iOS can report a turn late): `isPhone()` and the window
  taller than 1.05 × its width shows `#turn` (z-index 100, `svgIcon('turn')`: a phone whose `.ph`
  group turns −90° in CSS, the little dinosaur in it drawn lying so it stands when turned, an arrow
  that fades) and calls `Game.setTurned(true)`: persist, photos flushed, audio suspended, speech
  stopped, and `frame()` returns before stepping or drawing. `setTurned(false)` resumes the audio
  (if started and visible), resets `last` and calls `resize()`. A tap on `#turn` calls `goSideways()`
  (full screen + landscape lock where allowed; the grown-ups' switch still turns that off). The
  upright framing code (`t` near 0 with `ph` > 0) is kept: it is still what a tablet or a phone in
  between gets, and it does no harm; the start screen is covered too, so the first tap on a phone is
  always made sideways.
- **The full-screen button and the gear (December 2026).** `screen.js` `holdToAct(button, action, { ms, onShort, quick })`
  is the press-and-hold for grown-up buttons; both the gear (`_bindGear`) and the park's full-screen button use it,
  and both carry `HOLD_RING` (an SVG track + fill) first inside them. Since 23 Dec 2026 (owner: "not clear when you
  pressed long enough … my thumb covers the entire button") the ring is 2.4× the button (`inset: calc(var(--btn) *
  -.72)`), the empty track shows at once, and the fill (stroke-dashoffset, driven by requestAnimationFrame) starts at
  the bottom and runs through the left, towards the middle of the screen (the buttons sit top right, a thumb comes
  from the right). When it is full the action runs **at once, the finger still down**, the ring flashes yellow
  (`.done`) and `navigator.vibrate(25)` buzzes where there is one (Android; iOS and iPadOS give web pages no
  vibration, most tablets have no motor, so the ring is the feedback and the buzz a bonus). Let go early: the ring
  runs back in 0.25 s and `onShort` (the `hold_hint` tip, words for the grown-up: "Keep holding until the ring is
  full"). No sound and no show for an early release: a child's tap must not be fun. Pointer capture keeps a thumb that
  wobbles off the small button; a slide of more than 40 px lets go (no hint). A release at ≥ `ms` before the last
  frame came still fires (a busy page draws late). The action may run while the finger is down because nothing that
  uses it needs a user activation: leaving full screen and opening a page do not; **entering** full screen does (on
  touch only the release grants it), so that stays a plain tap via `quick()`. `quick()` (optional): when it says yes at
  pointerdown, a plain tap acts (the park's button: a tap goes **into** full screen, only leaving it needs the hold;
  owner, after the areas). Enter or space on a keyboard acts at once. `toggleFullscreen()`
  exits when in full screen, otherwise `goSideways()`. `Hud.fullBtn` uses it
  (`.round.tiny.full`, before the gear, hidden in a close-up like the gear and where
  `canFullscreen()` is false; at the games table and in hide and seek it shows **under the ✕**, the rest of the top row
  `display: none` there: owner's play test 2 of the games lab; the table's layout and hide and seek's `xRect`, in `hide-spots.js`, keep clear of it). `#start .full` from `main.js` is a plain tap (#91), acting on
  pointerup and stopping the event so the start screen's own tap does not start the game. Both
  swap the `full` / `unfull` icon on `fullscreenchange`.
- **Four lines for "a phone", on purpose (#82).** Each answers another question, so they are not one rule:
  - `screen.isPhone()`: the *device's screen* (`screen.width/height`) under 560 px and a coarse
    pointer. It decides what only a hand-held touch device should get: the turn-the-phone picture
    held upright (#84) and full screen sideways on the first tap. The screen, not the window: a
    narrow laptop window or a desktop browser's device emulation without touch must never be told
    to turn; a mouse cannot turn a screen.
  - `World._frame()` `ph`: the *window's* short side, a ramp from 620 px (0) to 420 px (1). It is how
    big things are drawn, which only depends on the pixels there are, whatever the device: a short
    laptop window has the same "tiny dinosaurs in a big field" problem, so it gets a little of the
    phone framing. A ramp, not a line, so that a window being resized never jumps.
  - `World._layout()` `small` (< 520 px), `Game.smallScreen` (< 560 px): the window again, for how much park
    fits. (`roomFor`, 5 dinosaurs on a big screen, went with the areas: the room is 4 everywhere,
    so a save means the same on every device.)
  Unifying them was weighed and left: moving `ph` to 560 would change the framing of every
  560–620 px window (short laptops, small tablets) that is measured in the #70 notes, and moving
  `isPhone` to the window would show the turn picture on desktops. A 600 px tablet is no phone to
  `isPhone` and gets a little (`ph` 0.1) of the phone framing: intended.
- **Phones (#70, December 2026).** `_frame()` gives the framing for the screen; `ph` = how much of a
  phone it is (1 below a short side of 420 px, 0 from 620 px: tablets and laptops are framed as
  before). On a phone:
  1. **The biggest dinosaur may take only so much of the picture**: standing in the middle of the
     park, its height (capped at `TALL_CAP`) at most 24 % of the room between the buttons and the
     top, its length at most 30 % of the width sideways, 45 % upright (`bigH`, `bigL`; part of
     `fits()`, so the camera steps back until it holds). A park of three grown-ups used to take 36 %
     (height, sideways) and 44 % (length, upright); a tablet with four is at 23 % / 27 %, so a phone
     now shows the tablet's picture, smaller. **A floor wins over both**: the camera does not step back for
     the biggest beyond where the smallest (`herd.small`) would be under `minPx` (36 px on a phone) tall
     in the middle of the park. The floor does not win over the park itself (all of it must be in the
     picture) or the tallest head at the back rim: those can still decide (a 14 m long grown-up and a
     baby: 5 px without the floor, 22–31 px with it, where the park's width then decides). The review
     found an adult Brachiosaurus and T. rex with a baby upright sent the camera 45 m back and left the
     baby 23 × 18 px (10 × 18 at 360 × 640); with the floor and the 45 % it is about 30 × 32 px and the
     big ones about 135 px.
  2. **Sideways it looks down more**: pitch + 0.3 rad × `t` (sideways only: upright the park is deep
     already and a steeper look only pushed the camera back) × how big the herd is (0 for a herd no
     taller than 1.2 m, all of it from 2 m: a lone baby is seen as on a tablet). More lawn per centimetre of a short screen,
     and the dinosaurs stand less tall in it.
  3. **The park takes all the lawn the scenery leaves** (caps 8.2 × 5.4 m, as on a big screen; it
     stopped at 115 % of the phone's standard park).
  4. **When the dinosaurs' size decides the distance**, many aims come equally near; the one that
     puts the front of the park lowest (just above the buttons) wins, so there is less empty lawn
     in front on an upright phone.
  Measured (`shoot.mjs` in the #70 report: trex, triceratops kid, stegosaurus; 844×390 / 390×844 /
  360×640): the park 6.2 × 3.3 m → 8.2 × 3.4 m sideways and 3.8 × 5.5 → 5.2 × 5.5 m upright; floor
  per footprint 2.2 → 2.9 / 3.0; the adults 160 → 120 px tall sideways (of 390), 165 → 110 px long
  upright (of 390); the smallest 53–65 px in that herd (it depends on the herd: see the floor above). `_pickActor` makes every hit ball at least 22 px
  in radius on the screen, so a small one on a phone is as easy to touch as before. The bottom inset is the
  door / ledge height only (a pocket does not change it), so opening a pocket never resizes the park.
- **How much height counts.** The frame must hold the ground of the paddock and, at the back
  rim, the tallest head plus room for a thought bubble (`tall`). That room is only given up to
  an ordinary big dinosaur (`TALL_CAP` 2.1 m); a taller one (Brachiosaurus, kid and adult)
  only has to keep its head in the picture. Before, an adult Brachiosaurus pushed the camera
  back 15–24 % on a landscape tablet in a park of one to three (in a bigger park, and on every
  portrait screen, the width of the paddock decides and nothing changed). A bubble that has
  no room above a head slides down beside it (`Fx.update`, `BUBBLE_TOP`), on the side where
  the screen has room: that also keeps bubbles out from under the top buttons. While rain
  clouds hang over the top, the line is lower (`Fx.bubbleTop`, from `fx.cover` that
  `Weather` sets: the band's bottom edge) and a bubble may slide down up to 4 m instead of
  1.5; the close-up's corner bubble moves down too. A wish must always be seen (review of #74).
- **Adaptive quality** (`Game.frame`): 120 frames averaging over 25 ms lower the pixel ratio,
  then shadows, for the rest of the session. Not measured while a shower is on (the rain is
  a quarter of a minute of extra drawing; review of #74).
- The player's zoom sits on top: `world.zoom` (1 = overview) and `world.pan` (ground offset
  of the look point, only non-zero when zoomed in; `_clampPan`). `zoomBy(factor, ground)`
  keeps the pinched spot in place, `panBy`, `panToward` (follow), `resetZoom`.
  `_overview()` turns both into a camera position (closer also means a lower angle).
- `world.focus(pos, look, reframe)` overrides everything for scripted close-ups (the close-up,
  growing, reward scenes); `reframe()` works it out again when the screen changes shape
  (`Game.resize`); `focus(null)` returns to the overview. Close-ups take the lens and the screen's
  shape from `world.baseFov` / `world.view`, not from the camera (which may still be easing).
- **Who has the camera, and the way back (#65, #80).** Owners: the close-up (`mode === 'visit'`), the
  growing-up show (`growShow`), the reward scene (`rewards.active`), the binoculars (`world.binoc`,
  their own path in `World.update`). The first three name themselves in `world.focus(…, owner)`
  (`_closeUp(…, owner)` is `'visit'` unless the show passes `'grow'`; the reward scene `'reward'`), and
  `world.release(owner)` / `_endCloseUp(owner)` give the camera back only for the owner that has it, so a scene that
  ends after another took the camera over cannot pull it away. `Game._cameraOwner()` (every step): a `camFocus` whose
  owner is no longer live (no close-up, no show, no scene) is undone (`_endCloseUp`). Every way back lands on the park's own view for
  the screen as it is now, never on an old zoom:

  | moves the camera | how it comes back |
  | --- | --- |
  | pinch / wheel zoom, two-finger pan | stays while he plays (that is his); reset by a present that lands from its flight (one waiting in the save and dropped from the sky by `_checkMeter` does not), the night, the binoculars, every close-up's end, and a turn between upright and sideways |
  | close-up (door, a tap on a sore or muddy one, a face at the top, dress-up) | the door, 45 s idle, a fetch flick, the night, any mode change → `_endCloseUp()` = focus off + `resetZoom()` |
  | growing-up show | `_endCloseUp()` at its end; if a reward scene took over, that scene's end; else `_cameraOwner` |
  | reward scene (egg, gift) | `RewardScene._finish`: focus off + `resetZoom()` |
  | binoculars | `closeLook()`: `binoc = null`, the camera eases from the standpoint (`camBase`) to the overview; the zoom was reset when they were picked up |
  | rotation, window resize, address bar, full screen on / off | `Game.resize()`: `_layout()` for the new shape, `reframe()` for a close-up or reward, a zoom ends when upright ↔ sideways flips; so does the binoculars' aim (`Lookout.aimAhead()`: yaw 0, the pitch from the new standpoint, the fov for the new shape, #82) |
  | a resize nobody reported (iOS reports a rotation late; the ledge comes back after the night or the binoculars with another height) | `Game._watchView()` (every 0.3 s of real time): the view or the bottom inset differs from what the park was laid out for → `resize()` |

- Input: `Game._pinch()` watches the two active pointers each frame; `wheel` zooms towards
  the cursor; `Game._zoomFollowStep` keeps somebody in view while zoomed in.

## Beds (`src/world/beds.js`)

`Beds.layout()` gives every actor a bed spot (ring start, then pairwise relaxation inside
the paddock ellipse; deterministic, so everybody finds the same place every night).
`show(true)` pops the beds in when night falls, `show(false)` puts them away a few seconds
after morning. `Actor.sleep()` → state `tobed` (walk) → `_lieDown()` → `drowsy` → `sleep`;
a sleeping actor keeps gliding to its bed spot, so beds may move (new baby, rotated
screen). Without beds (`spot()` returns null) the old sleep-where-you-stand still works.

## Visitors (`src/world/visitors.js`, #110)

Wild animals that come to a decoration and go again: watched, never paid, nothing saved (only `save.learn.ptero` /
`.plesio`: he has tapped one, so the coach's hand at it does not come again). `game.visitors` is the manager; `Game.step` calls
`visitors.update(dt)` after the decorations, `_swapArea` calls `visitors.clear()`, and `Game._down` asks
`visitors.pick(ray)` **before** `decor.pick` (pointer kind `visitor`, `tap(kind)`), so a tap on the Pteranodon is
not a tap on its perch.

- **Pteranodon** on a perch (`this.pt`): `away` (wait `PTERO.first`, then `PTERO.again` seconds of game time) →
  `in` (a Bézier glide from high behind the park, over the middle) → `land` (rears up, wings beating, legs down)
  → `fold` → `sit` (`PTERO.stay`; little acts: looks at a dinosaur or the camera, preens, calls `kraa`, stretches)
  → `off` (crouch, jump, a climbing curve) → `away`. Two wing meshes (folded and open) instead of a skinned mesh;
  `span` scales the open ones. It sits three-quarter to the camera. Free dinosaurs within 9 m look up at it.
- **Plesiosaur** in a pond (`this.pl`): `away` (`PLESIO`) → `rise` → `up` (spout `fx.drops` + `pfft`, looks at the
  nearest dinosaur, blinks) → `dive` → `away`. Only the neck and head stand out of the water; `makeShadow()` is
  a transparent decal of the body and four paddling flippers under the surface. It never comes while the pond is
  held, used (`it.user`) or a dinosaur stands in it. A tap = peekaboo: `dive` → `wait` → `rise` on the far end
  of the pond (`_faceFor`: the long axis end facing the nearest dinosaur, turned a little to the camera).
- `_canCome()`: started, mode `play`, day (`G.night` false and `world.night` < 0.3), not still, not travelling, no
  reward show, no grow show, no present. `_canStay()` also allows mode `look` (binoculars). When a condition
  fails, the Pteranodon flies off at once and the plesiosaur dives; the close-up sends both away. The perch or
  pond gone or picked up: same.
- Test hooks: `visitors.here` (`{ ptero, plesio }` states), `callNow(kind)`, `visits`, `taps`, `pt`, `pl`.
  Steps: `tools/smoke-visitors.mjs` (run by `tools/smoke.mjs`; also alone: `node tools/smoke-visitors.mjs`).
- `blob` and `tube` are exported from `sights.js` for these models; the call is `kraa` in `audio.js`.

## Close-up visit (`src/scenes/visit.js`), mode `visit`

`Game.openVisit()` → `Visit.open(actor)`: the actor is `frozen` (its own brain is off) and
gets a `poseHook` that `Actor.update` calls after `_behave` – that is how a scene poses a
dinosaur it holds. Fingers arrive through the normal pointer code: `_pickActor` also reports
the part that was hit (`game.pickPart`: 0 hips, 1 chest, 2 head) → `visit.tap(part)` /
`visit.rubbing(part, dt)`. `visit.feed(type)` runs the hand-feeding sequence
(`fly → bite ×3` or `no`). The HUD switches to the close-up's ledge (see "The HUD's
bottom"); the door closes it.

`Game._closeUp(actor, turn, tight, lookK)` is the one close-up camera (dress-up, growing,
visit). Its distance comes from the length and the height, but a height above 0.6 × the
length (a long neck) does not count: the camera comes as close as for a body of that height
and the look point rises so the head stays where it would have been on the screen (a
Brachiosaurus fills 1.3 × more of a landscape screen; a portrait screen is fitted on the length,
so nothing changes there). **Sideways (#92):** the camera and its look point slide right together by
`hud.closeUpShift()` of the picture's width (at most 0.14), so the dinosaur stands in the middle of
what the faces on the left and the rail with an open pocket on the right leave: a little left of the
screen's middle, its head never beside the pictures. A pocket counts as open whether it is or not, so
nothing jumps when one opens. On a short screen the name along the top could
cover the face of a tall one (a T. rex on a phone held sideways): `Game._closeUpBand()` projects
the head bone with the park's lens and, only if it is above the bottom of the name
(`fx.topPx()`, or the banner), raises camera and look point together until it is below (the feet
may go behind the buttons, as in any close-up, but stay on the screen) and steps back if that is
not enough. `openVisit` and `_visitTo` frame once more after `hud.enterVisit()`. (Until #92 the
faces were a row under the name and pushed the picture down too.) Tablets and laptops keep their framing (#65, #67). It also sets `game.zone` (a capsule from the actor to the camera on the ground):
`Actor._move` pushes everybody else out of it and `_freeSpot` avoids it. A present waiting in the
park (only a growing-up show can start while one waits: the close-up door stays shut, #66, and
growing up must not wait for a box he may ignore for ever) hops out of the capsule
(`Game._presentAside()`, called by `_closeUp`: a puff, a little hop to the nearest side, the other
side if the fence is in the way; the nest's obstacle shares its position and moves with it, #82). Always leave a
close-up through `Game._endCloseUp()`.

**The audience (#43).** `Game.gatherAudience(star)` (after the last `_closeUp`, from `openVisit`,
`_visitTo` – a face on the left edge; a tap on another dinosaur only gets a wave back since #99; after their second `frame()`, #82) gives every other awake dinosaur `watching = star` and a
`watchSpot`: 24 spots on rings round the star, scored with a camera copy put where the
close-up camera is going (`world.camFocus`). Best is a spot where the edge of its body nearest
the star (half its length: it faces the star) projects off the picture; otherwise the spot
furthest behind the star. `Actor.think()` sends a watcher to its spot, then sits it facing the
star for 5–10 s at a time (a busy one, eating, comes when done). `Game.reward` makes sitting
watchers cheer or hop when the star earns a star. `Game.dismissAudience()` (in `_endCloseUp`,
and before re-gathering) stands them up. With a big dinosaur the camera is far back and there
may be no spot out of the picture inside the park: then they sit behind it (never in front).
**Outside the fence (#99, owner).** The spots may lie up to `WATCH_OUT` = 2.5 m outside the fence
(`world.clamp(p, margin, out)`: never past 8.6 × 5 m, a body's width short of the scenery ring at about 1.06 × (9.4, 6.2) m round z = -0.5). `Actor.roam` is that
allowance while `watching`, and for up to 12 s after (`outside`, refreshed every frame while it watches),
so `_reachable` and the per-frame fence pull let it stand there. `dismissAudience` sends one that is
outside back in (`Actor.comeBackIn`: a walk to the nearest spot inside; also when `think()` finds its star gone); once inside, or after 12 s, the fence holds again.
On a phone held sideways the park is too small for grown-ups to leave the picture inside it.
A spot whose straight walk crosses the strip between camera and star scores 4 less (the strip is kept
clear, so it would get stuck), and a watcher's walk gives up only when it stops moving on (moved less
than 0.4 m in 3 s, after 6 s; 40 s at most: `Actor._stuck`), not after the usual 14 s: a spot outside
is further away. Known limit (measured on 844 × 390 with four in the valley, four stars each): one that
starts right beside the star on the camera's side can still sit in the picture, and so can one that was blocked on its way (another watcher, the star's strip) (walks are straight
lines, there is no path round the star); before #99 a grown-up covered up to 37 % of the star, after it
at most about 20 %, mostly behind it, and two of four close-ups were clear.

**The play row (#43).** The close-up tray shows, before the food, one picture per game this
dinosaur can play (`Visit.plays()`: only what has arrived; a play wish for it beckons with
`want`). Food or a remedy puts the ball away; a sore dinosaur gets only the doctor's things.

**Catch (#45).** `Visit.toss()`: the ball flies from "the hand" (`Visit._hand`: a spot just above
the door's height, to the right of the middle but always left of the rail and an open pocket (#92), at 0.6 × the camera–snout distance, so it is between the camera and the snout
for any size of dinosaur) to just above the snout (`toss`, 0.85 s, low arc), is bumped
(`_bump`: a nod up in `_pose`, a boing, the voice counts "one!" … "ten!" from the `n1`–`n10`
keys) and comes back in a slow high arc (`back`, 1.6 s) to the hand, where it bobs (`hand`).
While it is in the hand **any touch anywhere** throws it again (checked first in the pointer
code); left alone 12 s it goes back in the box. Every fifth bounce: hearts, a cheer, and a
play wish for the ball is done (catch counts as bringing it), else the free-play star clock.
**One ball, one size (#63).** The catch ball is the park's ball at the park's size (`BALL_R` in
items.js, 0.22 m): on the ground, kicked, thrown, carried, dropped and in the close-up it is
the same (it used to be a third of the head in the close-up, shrunk near the camera, and shrunk
to fit a small mouth when carried: the owner saw it change size). So that it never fills the
screen, catch is a wider shot (`Visit.frame()`: tight 1.15 instead of 0.86 while the ball is out)
and the hand holds it further away (`_ballHand`: where it is at most a fifth of the screen high,
between 0.6 and 0.85 of the way to the snout); the hand is beside an open pocket, never on it, so the ball in
it can be seen and flicked. A mouth too small for it (`mouthsBall`: 0.7 × head length < `BALL_R`,
most babies) does not carry it: it noses it home, the ball rolling on the ground in front of its
snout (`Ball.nose`, head down in the `carry` pose); a bigger one holds it in front of its open
jaw. Touches reach it 0.64 m from its middle (`BALL_PICK`), as before the ball got smaller. A tap
that lands while it flies does nothing (it is coming).

**Brushing teeth (#44).** Wish kind `teeth` (bubble: the toothbrush): `Wishes._next` picks it
1 time in 5 when the chosen dinosaur ate a meal he gave it in the last 90 s (`actor.ateAt`, set
by `Actor` for given food and by hand-feeding; owner, #57: "4 in 10 is a bit much") and the
close-up has arrived. Its `_act` nudges the close-up button, the
button shows a toothbrush and beckons (`refreshVisit`, refreshed when such a wish starts or
ends), and `visitCandidate()` goes to that dinosaur (after a sore one). In the close-up the
play row's `brush` (always there: it came with the close-up; beckons for the wish) →
`Visit.takeBrush()`: the brush is in "the hand", lying across the picture, bristles up. Any
rubbing on the dinosaur (`rubbing` → `brush.rubT`) or a tap (`brush.burst`, a quick scrub)
brushes: the brush goes to the mouth and scrubs to and fro, the jaw opens wide ("aaah", in
`_pose`), foam blobs grow round the mouth (`_foam`) and puffs fly, the voice says "Brush,
brush!" / "Poets, poets!" once. 2.6 s of brushing: the foam pops into sparkles, a 3 s
sparkling grin, the wish is done (else the free-play star clock), the audience cheers. Foam
that is left when the child stops: it licks it off. The brush unused for 14 s goes back;
2.5 s in the hand without brushing: the rubbing hand points at the dinosaur (3 times, tip
`brush`). Food, a remedy or the ball put the brush away.

**Tricks (#46, speak #71, big and per species #83).** `TRICKS = ['paw', 'sit', 'spin', 'speak', 'roll', 'bow']`
(dino/tricks.js, re-exported by visit.js) are pictures in the play row (drawn symbols in `icons.symbol`); a
species shows its own: `tricksOf(spec)` = `spec.tricks` (default paw, sit; the T. rex bows, the
Ankylosaurus rolls over) + spin + speak, and `trickFor(spec, kind)` maps one it does not do to the one in
its place (`Visit.trick`, `Wishes.start`). → `Visit.trick(kind)`: `trickNow` {kind, t, dur, five, peak}.
Another picture during a trick switches to it at once (a picture always works); the same one is
ignored. Paw, sit, roll and bow are timelines in `trickPose(P, kind, t)` (dino/tricks.js; pure, the lab
plays them too: `?trick=sit&t=2`): a start (a bounce or a hop), a held peak (`TRICK_TIME` 4.4–4.6 s;
at `TRICK_PEAK` a ring of sparkles and a soft pop, and the camera frames again on the pose), and a
finish with a hop (`a.hopY`). The poses are model channels solved per species at build time
(`_solveTricks`: `paw` ← `spec.paw`, `sitUp` ← `spec.sit`, `roll` ← `spec.roll`; bow uses `bodyPitch`
and `tailLift`), see dino-builder.md "Tricks". A tap during the paw is the high five (pop, stars at the
paw, `_pawAt`; the paw comes down a little and the trick ends a second later). For every trick but spin
the close-up steps back (`Visit._wide`, `frame()` → `_closeUp(…, tall)`) by how much taller the pose
makes it (`model.sitUp.tall`, `model.pawPose.tall`). Spin: the `spin`
emote, then dizzy sparkles. Speak (#71; the picture: a wide-open mouth with three sound waves):
half a second's breath (head a little down, chest in), then the call – head up, mouth wide, tail
up – in its own voice (`audio.voice(…, 'call')`: a short "ah" and a long, loud call with a wobble,
pitched by species, stage and seed like every sound it makes; no screen shake), sound waves
rolling out of the mouth (`Fx.calls`: an arc turned the way the head points on the screen,
moving across the picture, never towards the camera, where it grew to fill the screen; only
from a mouth well inside the picture), and a proud look to end. For the call the camera eases
back (`frame()`, as for catch) and a grown-up lifts its head less and opens its jaws less: the
review saw a grown-up T. rex's head leave the picture, open jaws fill its top third and the
waves cut off in a corner. At the end: stars, a cheer, `wishes.did(a, 'trick', kind)` or the
free-play clock (`reward('trick', 1, 60)`), watchers cheer. The word ("Sit!" / "Zit!") is
spoken the first 9 times (tip `trick`; "Take a bow!", "Roll over!" for the new ones). Gestures (`Game._trickGesture`, on pointer up in
visit mode, from `P.path`): a tap on the chest (part 1) is its first trick (a paw, or its bow / roll); a loop anywhere (path resampled
every 2.5 % of the screen height, turning > 5 rad, path > 0.3 H, box > 0.1 H both ways, no time
limit) is a spin; a stroke starting on the dinosaur, mostly straight down (> 0.18 H, within
1.2 s of wall-clock time) is a sit. Speak has no gesture (lead's decision on the review of #71:
a stroke up from the chest to the head is natural petting, and it gave a loud call); it comes
from its picture and a trick wish only. A loop that starts on the dinosaur is not a spin: the
review found that stroking it in circles of 0.11 H already spun it, so stroking in circles is
petting (back-and-forth rubbing never turned enough anyway). Wish kind `trick` (item = one of the tricks it knows, `knownTricks`, learned ones too, so the bubble shows the picture of what this dinosaur does) starts with
chance 0.1 once tricks have been seen (`tips.trick > 0`); the close-up button beckons with its
picture and `visitCandidate` goes to that dinosaur.

**Tricks learned as it grows (#108).** `TRICKS` adds `jump` and `flop`; `tricksOf(spec)` is still the
four everyone has from the egg. What a dinosaur knows is `knownTricks(spec, d)`: those four + its save's
`d.tricks` (ids, in the order it learned them; only `jump` and its species' `learnsOf(spec)` count, so a
hand-edited save cannot teach a T. rex to roll). `Visit.plays()` uses it; the play pocket puts the wished
trick first, then the newest learned one (`newestTrick`), then the rest; `d.trickNew` (the one learned and
not done yet) gives its picture and the play pocket's door the twinkle (`.new`, `Hud.refreshNew`) and
`autoPocket` opens the play pocket for it; doing it by its picture clears it.
`dino/learn.js` `Learning` (`game.learning`): `earned(d, before)` (from `Game.reward`) adds the xp
earned beyond `XP_ADULT` to `d.learn`; `learnDue(spec, d, adult)` is true once `d.learn` passes
`learnNeed(n)` (`LEARN_AT` = 30, 40, 50 care points: cumulative 30 / 70 / 120) for its next one.
`step(dt)` looks every 0.5 s (and not within 60 s of the last): in the close-up it calls
`Visit.trick(kind, { learn: true })` once the dinosaur has been idle 3 s; in the park it plays it on
an idle or walking grown-up that is not busy, frozen, asleep, watching or wishing (`perform`: frozen,
a `poseHook` running `trickPose`). Learning starts at `t = -LEARN_TRY` (1.4 s): `trickPose` with
`t < 0` is `tryPose`, a wobbly little go at it; at the peak `learnFx` (confetti, sparkles, the heal
sound, the others cheer) and `learned(a, kind)` (push to `d.tricks`, `trickNew`, `persistSoon`,
`hud.trickLearned`: in the close-up the play pocket opens on page one with it first, in the park its
picture flies from the dinosaur to the close-up door). The jump is learned in the growing-up show:
`Game._growStep` calls `learning.stageTrick(a, st)` at 3.4 s of the show of a kid, which adds it and
plays it (the show waits for it to end). `trickFx` gives the beats (`TRICK_BEATS`: a boing at
take-off, a dust ring and a bounce at the landing, a drum thump and a little camera shake for a
stomp; a plop and a giggle for the flop, sparkles when it jumps up). No text anywhere; nothing can
fail (a picture always plays, learning or not).

**The camera (#19).** `Hud.camBtn` (`.round.small.camera`, in `.top .right` before the
binoculars) shows only in `visit` mode (CSS) and once the album has arrived (`refreshCamera`,
`fresh` until `tips.photo`); the album book shows in the close-up too and `openAlbum()` opens over
it without leaving. `Game.takePhoto()`: one per 1.6 s of wall time, "Cheese!" (`cheese`) the first
times, the dinosaur looks into the lens, and 0.45 s of game time later `_snap(a)` hides the thought
bubbles, renders once more and copies the canvas at once (the WebGL canvas keeps no copy:
`preserveDrawingBuffer` is off, so it must be read straight after drawing): a square from just above
its head to below its feet (at least half the screen's short side), as a JPEG. Then the `shutter`
sfx, `storePhoto` and `hud.photoTaken(src, d)` (a soft flash: `.flash.soft`, and a `.print` that
flies into the album book; if he opened the album in those 0.45 s, `_photoCard(d)` puts it on the
open card instead). It looks into the lens only when no game is on (`visit.ball` / `visit.brush`:
its head belongs to the ball and the brush). On a screen up to 420 px wide the close-up has no
gear (camera, binoculars, album and the X left no room for the name banner, which read "T…"; the
grown-ups reach their panel from the park) and a name banner wraps to two lines (`-webkit-line-clamp`). In `_fillAlbum` a card with `photoOf(d)` gets class `photo` and an `<img>`
instead of the portrait. The grown-ups' panel lists them (`.photos .shot`), a click is
`sharePhoto()`: `navigator.share({ files })` where `canShare`, else a download.

**Bubbles and badges follow their dinosaur on the screen (#67).** `Fx.update` places every thought
bubble and badge in screen pixels first (`_onScreen`: where the head is and how many pixels a metre is
there) and only then puts the sprite into the world at the head's depth (`_put`). A bubble is 1.05 m
at the head's distance, but at least 56 px and at most 22 % of the screen's short side (a badge:
0.72 m, 40 px … 13 %); up and to the right of the head, to the left when the head is near the right
edge (the bubble then shows the picture with its tail on the other side, so it still points at the
head; it used to be mirrored with `tex.repeat.x = -1`, which mirrored the picture in it too, #82;
the pictures are drawn once per icon and side and kept, `Fx._bubbleTex`, #79: every bubble used to
draw and upload a canvas of its own);
when there is no room above the head (a Brachiosaurus, a close-up) it slides down beside the head. So
does a badge (#82: a heart sat on a T. rex's eyes in a close-up on a phone held sideways): it slides
sideways by up to half its size plus 0.4 × the head's length (4.2 px aside per pixel it comes down, so
it is half its size aside before it can touch the head), on the other side from that dinosaur's
bubble, else on the side with room. The top limit is the lowest of 5 % of the height, the close-up's
name (`fx.topPx`; the faces too until #92) and the rain clouds' band while it is down (`fx.cover`, #74). Out of the
picture with its dinosaur.
So whatever the camera does (a zoom, the close-up's move, a turned screen) the bubble stays with
its head. (Before, a frozen dinosaur's bubble was pinned in the opposite upper corner at a third of
the screen: "frozen" also meant growing up, walking through the gate (gone with the areas); and the owner
read the corner as a bubble left behind.)

**A picture waits for a short animation (#77).** The catch ball in the air, food flying or being
eaten, a remedy on its way (`Visit._busy()`) are not cut off, and a picture given meanwhile is not
lost (owner on #57: "not interrupt, maybe just schedule it for after the animation"): `trick`,
`toss`, `takeBrush`, `sponge`, `feed` and `treat` call `_wait(fn, arg)`, which remembers the last
one (`visit.later`, with a soft tap so he hears it was taken) and `update` does it the frame the
animation is over (forgotten after 8 s, when its dinosaur leaves or is gone, or at the end of the
close-up; never done for another dinosaur). A
picture during a trick still switches to it at once (a picture always works), and a second food
while the first is still flying replaces it, as before. Gestures and taps are not remembered (a
tap on the chest during a bite does nothing, it does not queue a paw).

## Toys (`src/world/items.js`)

`TOY_IDS` / `STARTER_TOYS`; the rest are unlocks (`UNLOCK_ORDER` in ladder.js). Each toy that
dinosaurs use has a finder on `Items` (`findBubble`, `findStick`, `findTrampoline`,
`findToy` = ball) that `Actor.think()` asks in order, and one or two actor states:
`chase` (bubble), `fetch` → `carry` (stick), `tobounce` → `bounce` (trampoline), `play`
(ball). A toy claims its user (`claimedBy` / `user` / `carrier`) and lets go by itself when
the actor's `toy` or state no longer matches, so a tap or a call never leaves a toy stuck.

**The trampoline is in the way (#69).** Only the one whose turn it is (`Actor._myTurn`: its `toy`
and state `tobounce`, `bounce` or `hopoff`) may be on it. Everybody else: `goTo` moves a target
out of it and back inside the fence (`Actor._reachable`: a trampoline by the fence can leave the
pushed-out spot outside the park, and then the nearest spot round the mat that is inside – review
of #68: a carry home pressed against the fence for 16 s in 5 of 30 fetches), `_freeSpot` keeps away from it, `_steer` (in `_move`) aims past its edge when it lies
between a walker and its target (on the side the walker is on; the other side if the fence, a gift box, a seesaw, a solid
decoration or another mat is in the way there: `clear` in `_steer`. Only the fence counted before,
and a walker stood pushing into the corner between a mat and a gift box until its 14 s give-up, #104), and a firm push after the park's clamp (so the fence cannot squeeze a dinosaur
into it) keeps it out. When neither side is free (a small park, or a gift box on one side and the fence on the
other), the walker hops across
the mat (`crossing`, `_cross`: up over the rim, a boing in the middle, down the other side). The
bouncer hops up onto the mat (`tobounce` raises `hopY` near the rim, `_onTramp`) and at the end
hops off over the rim (`hopoff`) instead of walking through it. The ball bounces on the mat and
off the rim (`Ball._tramp`); one that comes to rest in the gap between the trampoline and the fence,
where nobody fits, rolls on round it towards the middle (`Ball._gap`). A new throw does not take
a dinosaur off the mat (`tobounce`, `bounce` and `hopoff` are not free for fetching). (A soft push alone let a running dinosaur sink half a metre in, and
the bouncer used to walk off through the rim; a `toy` that was never cleared made a walker think
the trampoline was its own and press into it for ever: hence `_myTurn` checks the state too.)

**Fetch with the ball (#50).** A touch on the ball no longer kicks it: `Game._startFlick` keeps
the finger's last moves and `Game._flick` throws on release. Power = max(speed at the end of
the flick in screens/s, 3.5 × its length in screens): a small child drags slowly, and a long
slow drag is a big throw too. A tap throws a short way into the park. `_screenToGround` maps
the flick to the ground (right is right, up the screen is away). `_throwSpeed(share)` turns
the throw into "fly and roll this share of the park's depth": distance ≈ (0.4 + 1 / 1.6) v + 0.031 v²
(air time with up = 2.6 + 0.2 v, then the roll v / `THROWN_FRICTION`), solved for v, at least
1 m/s. A one-baby park (3 m deep) gets a gentle throw you can watch roll and a big park a
long one; a fixed 9 m/s throw hit the back edge in 0.1 s and pinged straight back, and the
first version's 2.5 m/s minimum still sent even a tap to the back edge of a small park
(review, December 2026). A thrown
ball (`Ball.thrown`) rolls with a little more friction than a kicked one's 1.4 (`THROWN_FRICTION` 1.6), and the park edge stops it instead of
bouncing it back. `Items.throwBall` picks the fetcher (given; else one that wishes for the
ball; else the nearest that is not eating, sleeping, carrying, squabbling … – a little gesture
does not count) and marks a ball wish as brought. `Actor._goFetchBall` → state `fetchball`
(the target follows the rolling ball; not picked up in its first 0.8 s, and low enough for a
baby to reach) → `_carryHome` (shared with the stick; one that stops getting closer for 1.2 s –
somebody on the spot, the fence – says "here you are" where it stands: the same drop, cheer and
reward) → `Ball.drop` at the front (pushed towards the camera, not
where the dinosaur faces: one still turning round sent it back into the park), 15 s left alone
by the dribblers (`waitT`; its `idle` clock only starts after that, or the dribblers never
took it and it vanished 90 s later). Nobody fetched it in 25 s: it is just a ball again. A fresh
ball from the tray lands near the front.

**The frisbee (#107)** is a second thrown-and-fetched toy on the ball's paths: `Frisbee` has the ball's
fields (`thrown`, `claimedBy`, `carrier`, `waitT`, `throw`, `drop`; `puppet` always null), `Items.throwToy`
is `throwBall` for any such toy (picks the fetcher, marks a wish for that toy as brought),
`findThrownBall` returns the thrown ball or frisbee, and the actor's `fetchball` → `carry` states do the rest
(`startBallPlay` is skipped for anything but the ball; a frisbee still above 0.35 m is caught with a `hop`;
`_carryHome(b, b.type)` pays a frisbee wish). Its flight is `frisbeeStep` (lift grows with speed, so it
floats while it is fast and sinks gently; then a short slide), and `Items.frisbeeSpeed(dist)` finds the
throw speed for a distance by running that same step (a bisection over a short simulation), so the
flick (`Game._flick` → `Items.flickFrisbee`, `share` × the park's depth × 1.15) lands the same in every
park. It keeps to the park in the air too (the thrown ball's soft edge), bounces off the trampoline with
the ball's own `_tramp` / `_gap`, and is drawn as a group (tilt, carry pose) holding the spinning disc.
Taken from the pocket (`spawnFrisbee`) it is thrown at once from the front edge to a spot in the park.

**The drum (#107)** stands in the park (`Drum`, a big toy): it falls in, and on landing it adds itself to
`Game.obstacles` (walked round like a waiting present; `remove` takes it out again) and plays a beat.
`Items.drumBeat(d, by)`: squash, a ripple, notes, `sfx('drum')` (the pattern, at most every 1.7 s; in
between `drumhit`, one boom) and a dance (`play('dance', true)`, idle 4.4 s) for every free dinosaur within
`DRUM_NEAR` (idle, sit, or a walk without food in view; not asleep, frozen, scripted, watching a close-up,
sore, or dancing already); nobody near: the nearest free one. Only in the park (`mode === 'play'`). A tap
on it is `items.pick` kind `drum` (ray at 0.3 m up) → `wishes.brought('drum')` + `drumBeat`; a running
dinosaur that touches it plays it (`Drum.update`, at most every 12 s); `Items.goDrum(a)` (asked in
`Actor.think` before the favourite thing) now and then sends one to play it.

**The kite (#107)** (`Kite`, `Items.kites`): phases `drop` (it flutters down, 1.6 s) → `lie` → `fly` (on a
runner) → `down` (1.8 s float) → `lie`. Its `obj` sits at the sail; the spool (in the runner's mouth:
`mouthPos`), the string (a quadratic curve) and the tail (a rope chain that streams with the speed and flutters)
are `InstancedMesh`es of unit cylinders (`segM` stretches one between two points) with `frustumCulled = false`,
redrawn every frame relative to the sail. In the air the sail sits `L` behind and above the runner's heading
(`L` from the park depth, elevation 0.3 → 1.05 rad as it rises) and is lowered (up to 5 tries) while its top
would project above 0.86 of the screen: a sideways phone sees less sky. `spawnKite` (pocket tap or drag;
another one out already: that one is tapped) drops it in the front half and marks `byChild` + `wantRun`;
`tapKite` on a lying one sends the nearest free one (`_kiteFree`: idle/sit/walk/follow, no food in view, not
asleep, frozen, scripted, sore, watching, outside or growing; the fan of a kite wish first), in the air it is
a roll. `_kiteSend` claims it (`tokite`: walk to the spool, 12 s timeout), `_kiteUp` starts the flight (state
`kite`, `a.kiteLoop` = an ellipse in the park) and pays **only if `byChild`** (a kite wish through
`wishes.did`, else `reward('play', 1, 36)`). `kiteStep` steers 0.75 rad ahead on the loop and ends after
about one lap (or 16 s, or 3 s without progress) with `Kite.land`: the spool drops at the runner's feet, the
kite glides to 1.2 m behind it, and `Items.kiteT` blocks a self-run for 30–60 s. `Items.goKite(a)` (asked in
`Actor.think` after `goDrum`): 30 % of the time, at most every 45–90 s, a free one takes the lying kite by
itself (`byChild` false: no pay). `Kite.update` lets go (`letGo` → `down`) the moment the runner is removed,
frozen, asleep, out of state `kite`, has a script, an ouch, is growing, the mode is not `play` (close-up) or it
is night; a claim is dropped the same way. Night and area switches `clear()` the toys; nothing is saved.
`pick` is generous: lying, 1.0 m round the sail and 0.65 m round the spool; in the air 1.1 m round the sail.

**The toy cap (#107).** `TOY_CAP` 3 and `BIG_CAP` 2 (items.js). `Items.toysOut()` lists ball, frisbee,
stick, trampoline, drum and kite (not bubbles). Every spawn calls `_out(toy)`: the newest. `_capCheck` (every
frame in `Items.update`) waits until the newest has landed (`landed`, `flying`, `_air`; at most 4 s) and
0.6 s more, then sends home the toy with the biggest `idle` that is not the newest and not `_inUse`:
`carrier`, `claimedBy`, `puppet`, `user`, `visitor`, `thrown`, `flying`, not landed, a beat going,
moving or in the air, an actor whose `toy` it is **and whose state is a playing one** (`PLAYING`:
`a.toy` is often left over after a game ends), a play wish for its type, or a finger on it
(`Game.pointers` kind, or `P.toy`), or `held`. `goHome(t)` removes the toy at once and leaves a `Hop` (a clone of its mesh) that
hops for 0.4 s and then calls `Hud.flyHome(type, x, y, 'toys')`; `Items.homed` counts them (tests). The
old idle clean-up (ball 90 s, others 120 s) goes through `goHome` too, and also skips one in use.
In the close-up a swipe that starts on the ball in the hand (#68: the ball is a park game) is
not catch but `_throwFromCloseUp`: any way, at least 0.15 of the shorter side of the screen (or
half that and fast). Only from the ball (`_nearBall`, 0.14 of the screen round it) and never
from the dinosaur: a touch on the dinosaur is always a stroke, also where it and the ball
overlap; a touch beside it (not on the ball) is a toss, as is a short swipe from the ball. The
hand holds the ball beside the dinosaur on the screen, not over its head (`Visit._ballHand`
tries spots left and right above the pocket and takes the first whose ball the dinosaur's hit
spheres do not touch; looked at again every 30 frames, and moved only when the dinosaur is
well under it, further out on the same side first: it looks at the ball, so its head follows,
and a strict re-check made the ball hop sides under the finger). Review of #68: with the ball beside
the head, a 0.1-screen stroke on the head ended the close-up. Before #68 only a quarter-screen
flick up the screen threw, which a small child hardly ever made. The ball picture in the play
row can also be dragged out over the close-up (let go over the picture, not on the tray, after
more than 0.12 of the screen; a wobble or a let-go on the tray is a toss). Never for a sore
dinosaur (its plaster is in this close-up; catch is refused too) or while it eats, takes its
medicine or the ball is in the air (`Game.throwFromCloseUp` returns false). Whichever way the
swipe went the ball goes away from the child, into the park (a swipe down is a throw too, not
nothing), higher and a little slower than a park throw (up × 1.35, speed × 0.85: about as far),
so it is still in the air when the camera has pulled back. The close-up ends, the park ball
starts in front of the dinosaur, and that dinosaur runs after it (owner's choice: "if it is
feasible, yes").

**Ball play (#68, `src/dino/ballplay.js`).** Caught up with the ball, the fetcher brings it
straight back half the time (`PLAY_ON`); otherwise `startBallPlay` puts it in state
`ballplay` with a plan `actor.bp`: two or three of `kick` (line up behind the ball, kick it
somewhere with room, run after it: its own chase), `nose` (walk round it, then nose it along
the grass with the head down: `Ball.puppet` holds it in front of the snout via `Ball.nose`),
`pounce` (stop a little way off, crouch with a wiggle, leap: the nose lands on it and it
squirts off to one side) and `juggle` (bounced on the nose three times, the last bump sends
it off), with now and then (35 %) a `friend`: the nearest free dinosaur (idle, walk or sit; no
wish, no close-up, no keep question) gets state `ballmate` (`actor.mate`), goes to a spot a few
metres off on the far side, and they kick it to each other 3–5 times (pass speed from the
distance: it rolls about speed / 1.4 m), then the friend cheers, gets a heart and a play star
and goes back to what it was doing. After the moves: bring it back (65 %: `_carryHome`, as
the plain fetch) or leave it lying with a happy hop and trot off. The ball stays claimed by
the player (`claimedBy`: the dribblers' `findToy` and their `play` state leave it alone; the
claim drops the moment the player is in any other state). A move that cannot get going is given
up after 12 s (the passing game after 20 s), and the whole game goes to its end after 40 s; a new
throw (`Ball.throw` clears the claim), the night, any close-up (its own, `frozen`, or another
dinosaur's: `game.mode`/`game.zone`, or it played on in the picture – review), a stroke, a call
or bedtime end it (`Actor.update`: `bp` without state `ballplay` → `endBallPlay`). Every target
it walks to goes through `Actor._reachable` (inside the fence, off the trampoline), as `goTo`
does. `ballplay` and `ballmate` count as busy (a dinosaur on its way to
greet it must not set it to idle). A first move pays a play star (cool-down 36 s, unless a
wish pays); the friend gets its own (see game-loop.md for what that adds up to). Lining up is the fiddly part, and shaped it: `lineUp` with the nose already at the
ball only turns (else it walked round the ball and back for ever), a spot it cannot reach (the
edge, somebody in the way) is given up after 0.8 s without getting closer, `there()` checks
the ball really is at the nose before a kick (else the kick goes from where it stands), the
directions are chosen with room to roll (`room()`: in a one-baby park 3 m deep there is not
much), and `reAim` turns the plan round after 4 s. `game.ballChoice` (`'bring'`, `'play'`,
`'friend'` or `{ moves, end, passes }`) fixes the choice for tests.

**Carried and put away like a decoration (#127).** `CARRY_TOYS` (items.js): the trampoline, the drum, the
sandpit and the seesaw, the toys that stand in the park and take room. `Game._down` answers the touch as always
(`drumBeat`, `tapSand`, `tapSeesaw`, and `tapTramp`: the trampoline is in `items.pick` now, a boing and a dip; `flat` 0, so a
bouncer takes a touch on itself) and sets the pointer's kind to `toy` (`P.toy`). `Game._pointers`: once the finger has
moved 20 px, `Items.grabToy(t)` (false while it drops in) → `hud.setCarrying(true)` → every frame `carryToy(t, ground,
away)` (its `pos` follows the finger, clamped by `CARRY_MARGIN`, the seesaw turned to the camera; `away` = over the toy
box, as for a decoration) → `_up` → `releaseToy(t)`. Over the box: `putAway(t)` (a puff and a poof, as `Decor.remove`;
`putAways` counts them). Elsewhere: the trampoline and the drum fall from where they float (`clearSpot(p, r, margin, t)`:
`skip` leaves the toy itself out of `_solids`), the sandpit `drop`s at `_sandAt(p)` (shared with `spawnSand`: off solids
and puddles), the seesaw `drop`s where it is let go with `lookT` 0.3, so its own `_fits` / `_room` hops it aside soon.
A drum put down lands `quiet` (a soft `drumhit`, no beat: a beat makes them dance and pays). `grabToy` first calls
`_letGo(t)`: the bouncer (any `a.toy === t` in `tobounce`/`bounce`/`hopoff`) and the diggers (`_sandOff`) stop and hop or
cheer, a drum visitor stops, a seesaw game ends (`together.end('toy')`) and `unboardAll()` hops the riders off; `wantDig`
/ `wantPlay` / `waitT` are cleared, so nobody is called after a move. While `held` a toy is not updated: `Items.update`
calls `_hold` (it floats 0.45 m up with the decoration's wobble, half size over the box) and `early` skips a held
seesaw; `landed` is false (drum, trampoline) or `phase` 'drop' (sandpit, seesaw), so nothing picks, calls or rides it, the
drum's `ob` and the seesaw's circles leave `G.obstacles` until it lands, and `_inUse` is true. An actor is not pushed
by a held trampoline. `Game._dropPointers` (a scene, a trip) puts a carried toy down where it is; the night or a trip
`clear()`s it out of the hand (`_pointers` sees `P.toy.gone` and hides the toy box). Nothing is saved: toys never were.
`TIDY_TOYS` (the kite, the tug rope) use the same path to be tidied away: `_down` makes the pointer a `toy` only when
`Items.playing(t)` was false *before* the tap's answer (no run, tug, shaker, one on its way, `tugWait`, `wantRun`), and
`grabToy` takes only a lying one and undoes what that tap started (the runner turns back, the new tug ends). Let go
elsewhere, the kite floats down (phase `down` from the hand) and the rope `drop`s there. Tests: `tools/sim/toysaway.test.mjs` (node, #184; the browser module `tools/smoke-toysaway.mjs` and its section are gone).

**The big ball and the sandpit** (December 2026, gifts; first the last two rungs, since #143 rungs 27 and 8; all in `items.js`, no new files).
`BigBall extends Ball` with its own mesh (a gore-by-gore beach ball: `goreBall`, which the small ball uses too; both patterns go round twice so every side shows every colour of the pocket picture, #147) and flight (`bigStep`: g 9, bounce 0.72,
slow roll; `Items.bigSpeed(dist, up)` finds the speed for a distance by running that same flight). It is never
carried: `findThrownBall` only looks at `balls[0]`. Fields: `user` (a game of pass), `claimedBy` (a solo
`startBallPlay(a, b, { big: true })`: moves kick/nose/pounce, `G.bigChoice` forces them), `byChild/byAt/paidAt`
(pay once in 30 s), `wantPlay = { fan, at }` (once it is still, or 4 s after `at`: `Items._bigCall` →
`together.childPass`, else solo; a flicked ball is mid-flight at first). `Items._granted(toy, id, fan)` pays a given
play wish when the big ball, the tug rope (`spawnRope(pos, fan)`, `r.fan` until somebody plays; `tugPair(…, fan)`
only pairs with the fan, else it shakes the rope alone) or the sandpit calls its players, cuts the wisher's cheer,
and sets the toy's `paidAt` (its own pay waits 30 s). The ball looks up `_solids()` four times a second. Players of the
game are not nudged by it (they steer it). Input: `Game._down` → `_startFlick(P, 'bigball')` → `_flick` →
`Items.flickBigBall` (a running pass hears it through `Romp.flicked`). `SandPit` is a group (frame mesh with the bucket, spade
and castle + sand mesh with its own material, darkened by `weather.raining`, disposed in `remove`; `SAND_W` 2.6 m);
it is picked by a ray–plane test with a 0.4 m margin, and `_under` counts puddles (`spawnSand` steps off them too); diggers are actors in states `tosand`/`dig`
(`Actor._behave` → `Items.sandStep`, `a.toy` = the pit, `a.dig` = spot/mouth/face/bath). `_sandSpot` scores 12
sides (inside the park, clear of things and of the other digger, rather behind the pit); a bath is for one
(`_sandSpot` gives a friend no spot), centred, side on to the camera. A tap on a bather in `Game._down` is a
sandpit tap (`tapSand` → `dig.wig`). `fx.burst` takes `dir`/`cone` (the dig throws sand back). The Ankylosaurus's bath
reuses the mud wallow through `G.favourites.wallow(a, F, dt, P, { colors, ripple })` (called through the game
object: importing favourites.js from items.js would be a cycle); only `ACTS.mud` makes mud. The finds are meshes
owned by the pit (`s.finds`), never items. `Items.clear(true)` (the night) keeps the sandpit; an area swap clears
it. `Items.goBigBall`/`goSand` (from `Actor.think`) are the unpaid self-play; tests stop them with
`items.bigT = items.sandT = 1e9`, and `items.sandFriend` / `items.sandBath` force those coin flips.

**The seesaw** (December 2026, `src/world/seesaw.js`; the game is `GAMES.seesaw` in together.js). `Seesaw` is a group:
stand, axle, and a `plank` group (the board and two tub groups) that tilts ±`s.tilt` (`SEE.tilt` 22°; `ready` lowers it to 19/16/14° only if the up rider's head would leave the
picture, `_frame`) about the pivot; its +z
faces the park camera (`_yawAt`). `e` is the plank (1: end 0 down … −1: end 1 down); `swingTo(down)` / `level()`
key-frame it, `_landed(i)` (thump, dust, shake for a heavy grown-up, the top rider's giggle, `onLand`). Measures `D`
grow towards targets `T` (`dimsFor(seats)`; `seatSize(sp, stage)` poses a throwaway `DinoModel` once per species and
stage and measures the body's hull under the rim); a tub whose size changes puffs (`tubK`). Geometry is cached per
size (vertex colours, one material). Riders are **not parented** to a tub: `a.perch = { s, i, off }` and
`Actor._place` asks `Seesaw.placeRider(a)` (the hop in, the seat via `seatXf`, the hop off blend), and `_move` stops
a perched one. So that a rider is drawn where its tub is this frame, `Game.step` calls `items.early(dt)` (→
`Seesaw.step`: rock, grow, place, `_obsAt`) **before** the actors; `Seesaw.update` (late, in `Items.update`) handles
the drop, unboards any rider whose game is gone (`a.state !== 'game' || a.script !== s.user`: that is how a stroke,
the whistle, a close-up take it off; `unboard` calls `a.stop()` only while the rider is still in state `game`, so the
whistle's call is not wiped), the wait for a pair (`waitT`: `SEE.wait` 7 s, a pair asked for the first 3, then one
alone until it runs out, `SEE.lone`), a once-a-second look while it lies unused (`lookT`: `_fits` false, i.e. something
put on it or it stands in the pond, mud or a puddle (`WET`, `G.weather.puddles`) → hop via `_room`), and `warm`: the
park's dinosaurs' `seatSize` worked out one per frame so a game never starts with a hitch. Its circles go into `G.obstacles`
(`seesaw: true`). `ready(P)` (from `begin`) picks sides, sizes the tubs and finds room (`_room`: candidates near it,
towards the middle, then a grid over the park; tubs and plank inside and clear (`_fits`), scored on screen away from
the buttons and by `_frame`: the up rider's head top (with the pop) at least 8% below the top edge, the pivot near 62%
of the height; where a rider gets in is clamped into the park and only scored), hopping there if it must. Riders sit
turned `SEE.turn` (32°) towards the middle (`turnOf(i)`, `seatXf`: Ry(yaw)·Rz(lean)·Ry(turn)); `approach(i, a)` is the
walk target (the front spot, or a waypoint round the outer end so nobody crosses the plank) and `byTub(i, a)` lets
one board from beside its tub (outer side or front). `inView(p, r)` is the wedge from the camera to the seesaw (its
width + 1 m) that the game's `inField` keeps watchers out of. Each tub has a red handle (`handleInto`/`handleAt`,
rebuilt when `handKey` changes) for the fore feet. The top of a ride pops the rider up (`popAt`/`popH`, bigger after
`pushOff(true)`: a tap on the rider). Items:
`spawnSeesaw(pos, fan)`, `tapSeesaw(s, at)` (always an answer; a running game hears `together.seesawPush`),
`_seesawCall` (wish → `_granted`; `childSeesaw` pair; else wait if `together.couldSeesaw()` or `soloSeesaw`; a tap
while `waitT` runs is answered and changes nothing), picked by the tubs, two points under a raised tub (r + 0.3) and
five points along the plank with ~0.4 m margins (`Game._down` flat 0: a dinosaur in front takes the touch, so a tap on a
rider is the rider's). `Items.clear` (the night) puts it away. Model: `P.seat` blends `sitUp` towards `seatUp` (a
sit-up solved at pitch 1.35, `spec.seat` overrides) and `model.seatAt` (rim, foot hang, `gy0`/`gy`: the grass in the
rider's own space, per leg; `handY`/`handZ`: the fore feet on the handle) keeps dangling feet out of the grass at the
low end. Pairs: `seesawSimilar` (looser than `similar`; `SEESAW_MIXED_EATERS` on since 21 December 2026, owner: a T. rex may ride with a Triceratops). `couldPair(test)` (and
`couldTug`/`couldSeesaw` on it) counts only ones that could come free within a moment (a short close-up, `frozen`,
counts; asleep, sore, muddy, wishing, eating, away or growing do not); the tug rope's `tapRope` likewise answers a tap
during `tugWait` without starting the wait again.

**The sprinkler and the hula hoop** (December 2026, `src/world/gifttoys.js`). The two classes live there, and their
`Items` methods are one object, `GIFT_TOYS`, mixed in at the end of items.js with `Object.assign(Items.prototype, …)`, so
items.js only gained the lists (`sprinklers`, `hoops`), their lines in `toysOut`, `pick`, `update`, `clear`, the cap's
`_inUse` (`spinning`, `sprayT`, `runners`) and the carry/tidy branches. Actor states: `sprinkle` (a run to the near edge
of the spray, beside the sprinkler, then through: two `goTo` legs, `Items.sprinklerStep`), `tohoop` and `hoop`
(`Items.hoopStep`). Worn, the hoop is placed every frame from the dinosaur's bones: `hoopSpot(model)` (cached on the
model) takes the body's ring a third of the way from the hips to the chest (`anchors.body.at`) or, when the neck's middle
stands above 1.5× the hip height (the Brachiosaurus), `anchors.neckAt(0.4)`; the hoop's plane is square to the spine
there, sized 1.6× the body's half thickness, and its centre circles the spine (an eccentric ring with a small tilt), so
it reads as a hoop on every body shape without a pose per species. The sprinkler's hiss is `audio.sfx('spray', { dur })`.

**The bowling pins and the ball pit** (December 2026, `src/world/gifttoys2.js`, in the offline list): the same pattern,
`GIFT_TOYS2` mixed in after `GIFT_TOYS`; lists `pinsets` and `pits`. Both are `CARRY_TOYS` (the release branch of the
drum: `y`, `vy`, `quiet`). Each sets `spinning` while it is in use (pins not all standing, balls in the air, somebody in
the pit) and `claimedBy` / `user` / `wantPlay`, which is all `_inUse` needs. Actor states: `tobowl` and `bowl`
(`Items.bowlStep`: the style is per species, `bowlStyle`; the swish turns its back with `faceTo` and uses `P.swish`, the
leaf pile's pose), `topit` and `pit` (`Items.pitStep`: the dive and the climb out move `a.pos` and `a.hopY` by hand;
hidden "under the balls" is simply `hopY` below the ground: the grass and the ball heap hide it). A tap on the one in the
pit is a tap on the pit (Game._down, like the bathing Ankylosaurus in the sandpit). Pins are one shared lathe geometry,
five meshes turned about their foot; the pit's resting balls are one soup mesh, the 16 flying ones plain meshes.
New sounds for the second wave's things: `sea`, `tune`, `horn`, `burner`, `putt`, `clatter` (engine/audio.js).

## Squabbles and small ouches (`src/dino/care.js`)

- `Squabble(game, a, b, { ouch, about })` is a little director for two actors: phases
  `meet → grumble → bonk → sulk → makeup`, or `bonk → oops` when the bump leaves a sore
  spot. Both actors are in state `tiff` with `actor.script` pointing at it; the squabble
  gives their base pose (`script.pose`) and plays emotes on top (`grumble`, `bonk`, `ouch`,
  `sorry`, `sulk`, `nuzzle`). Anything else that takes an actor away (a call, bedtime, a
  close-up) just ends it: `update()` notices the state changed and cleans up the clouds.
  `Actor.tap()/pet()` ask `script.touched(actor)` first: that is how the child makes peace.
- `game.squabble` holds the only one; `game.startSquabble(a, b, opts)` starts it;
  `game._careStep(dt)` schedules them (and the sniffles) with `tiffT`, `coldT`, `ouchCool`.
  `?care=N` makes all of it N times as frequent (tests; `CARE=N node tools/monkey.mjs`).
- An ouch lives in the save record: `dino.ouch` (`'bump' | 'cold' | null`) and
  `dino.plaster` (seconds a plaster still stays on). `Actor.hurt(kind)`, `heal(byChild)`,
  `needsCare` ('plaster' | 'medicine'), `_ask()` (bubble + whimper/sneeze + hint).
  `applyCare(model, data)` shows the bump or the plaster at the model's `anchors.sore`
  (top of the snout, from build.js; `spec.head.soreT` can move it).
- The visit does the healing: `Visit.treat('plaster' | 'medicine')`; the HUD shows these two
  instead of the food when `visit.actor.needsCare` is set, and the visit button carries the
  remedy as its badge (`.want` = beckoning) while somebody is waiting.
- `settings.ouch === false` stops new squabbles and ouches (`game.calmDown()` heals at once).
- Fixed on the way: an arrival callback that said `faceCamera()` / `facePoint()` lost the
  order on the same step (`_move` cleared `faceTo` whenever it had been moving).
- **About something** (issue #15). `about` is a food type both like (`Game._careStep` picks
  it for two of a kind 65 % of the time once the food button is there). At `_begin` the snack
  drops between them, on the camera's side so it is seen (`squabble.food`, `contested`,
  `waitT = 1e9` so nobody else takes it); the food button wiggles. Every new food goes
  through `Items.spawnFood` → `squabble.offered(f)`: if one of the two likes it (given to it,
  or the nearer fan), that one gets it, the other the first snack, they make up at once and
  the child gets a star (`clever`). Otherwise the first snack goes to `a` when it ends.

## They play together (`src/dino/together.js`, #21)

- **`Together`** (`game.together`) is the director: a clock (`nextT`: first game 60–90 s after
  the park opens, an arrival in another area (`arrived()`) or a reload; then 90–150 s after one
  ends), **`canStart()`** — the one question, returning `''` or the reason (`mode`, `night`,
  `travelling`, `show`, `present`, `squabble`, `wish`, `wish due`, `choosing`, `rain`,
  `nobody`, `alone`) — and `free(a)`, who may be claimed (idle / walk / sit, no script, no
  wish, ouch, food, ball, favourite visit, not the close-up's). `options()` weighs the games
  that fit (the one played last ×0.25). `start(kind, players, opts)` is also the test hook;
  `?games=0` switches games off (`together.off`), `?games=N` makes them N times as frequent.
  `game.step` calls `together.update(dt)` after `_careStep`.
- **`Romp`** is one game being played, a two-or-more-actor script like `Squabble`:
  `claim(a)` stops the actor, ends its emote, sets `actor.script = romp`, state `'game'`;
  `release(a)` clears the script and everything the game set (`paceK`, `lunge`, `jawShut`,
  `trot`) and goes idle only if the state is still `'game'`. Beats (`invite → boop → ready →
  chase → caught → … → end` for tag; `call → walk → station → copy → … → end` for follow)
  are logged in `romp.log` (the tests read it). `Actor._behave` case `'game'` calls
  `script.step(a, dt, P)`, which drives that one (target, `paceK` speed factor, pose).
  `romp.soft = true` marks a script that anything may take over: a double tap, `give`, the
  ball, the audience of a close-up treat a soft-script actor as free.
- **Interruptions are self-checking** (as in a squabble): `out(a)` is true when an actor's
  state is no longer `'game'` or its script is not this romp; a taken follower just leaves the
  line, anything else ends the game (`end('taken')`), and the one left over cheers. The hard
  stops are checked every frame (`'stage'`: mode, night, travelling, a reward, a growing-up
  show), a present (`'present'`) and the cap. Explicit calls: `setMode`, `setNight`, `_grow`,
  a toy in `useItem` or the stick, `_detach` (`together.drop(a)`), `_swapArea`
  (`together.arrived()`). `Actor.tap/pet` ask `script.touched(a, how)`: a stroke ends it, a
  tap is a join (`reward('tap', 1, 60)`, debounced 0.8 s per player).
- **Where**: tag runs round a loop (`loop()`: an ellipse whose 16 sample points keep a margin
  from the fence; centres on a grid over the front half, plus round any solid decoration near
  the middle (a chase round the nest); each shrunk until it fits, down to 0.9 m across the
  short way; up to 3 points may touch a decoration, which they swerve round as always). Follow
  walks a triangle of three corners, turned in 15° steps until every leg is at least
  min(2 m, the ellipse's half-width) and the first corner is a real walk away. Both were first
  sized for a big park and refused every game in the first family's park (3.6 × 2.4 m with two
  nests): test any placement rule in the smallest park too. Players
  are moved with `_reachable` targets; `clearField` sends non-players standing on the field
  to a free spot, and they turn to watch (`watchers`, every 1.5 s).
- **Pass** (`GAMES.pass`, the big ball): beats come/line/bump/roll/end; `passTurn` picks who kicks and the
  receiver's spot (3.6 m beyond its own reach, on the far side of the ball from the kicker, rotated only as far as
the park, things and the button-free screen strip ask: `screenView`/`onScreen`), `bumpStyle`/
  `bumpPose` the bump per body (dome, head, nose, reach), `passPay` the one pay. It reuses ballplay's `lineUp`,
  `behind`, `noseAt` (exported). The bump waits until the receiver is at its spot (or 3 s), so a pass is long enough
  to read; the kicker near the ball (`noseAt` 0.9, then 1.4 while it turns: `g.atBall`) only turns (0.8 s at the ball in all), after 2.5 s of line-up it walks
  straight to the ball, and after 9 s the game ends with the cheer. `PASS_UP` 3.6 lofts it; `g.meet` is where the
  receiver steps (`PASS_STEP` 1 m) to catch it at its nose (`noseAt` 0.3). A T. rex's nose is ~1.9 m in front of its feet: distances in this game are from the mouth, not `pos`.
- New actor fields (none saved): `paceK` (a speed factor in `_move`), `jawShut` (caps the
  jaw after the emotes: a big one's trot is never a hunt), `lunge`, `trot`. Emotes `playbow`
  and `boop`; sfx `boop`. `wishes.update` waits while `together.on`; `_careStep` starts no
  squabble or cold meanwhile.

## Wishes and giving (`src/dino/wishes.js`, `Game.hold` / `Game.give`)

The core loop (why: `notes/game-loop.md`). `game.wishes` is the director; `Game.step` calls
`wishes.update(dt)`.

- A wish is `{ kind, item, actor, icon, age, ttl }`. Kinds: `food` (item = a food it likes),
  `cuddle`, `play` (item = a toy from the toy box), `sleepy`, `outfit` (item = a piece from the
  dress-up box it is not wearing; about one wish in six once dress-up is open; `Game.wear`
  fulfils it, and `openDress` goes to the wisher first), `wash` (a muddy dinosaur, `actor.mud`,
  muddy for 12 s with more than two patches left; icon the sponge; a tap on it and the close-up
  button go to it first (the one he touched wins over another that also needs the close-up – review); `Visit._washed` fulfils it, the mud drying off ends it quietly), `place` (item = its favourite thing,
  owned but not in the park, `Wishes._place`; about one wish in five while that is so and the
  place tray is open; icon `icons.decor(id)`; `Decor.add` → `Favourites.placed` fulfils it). A food wish for a species with
  `save.know[sp] >= KNOW_AFTER` (3) is `hidden`: its icon is the empty bowl until
  `wishes.reveal(actor)` (called where food is refused) swaps the food back in. `know` goes
  up by one for every food wish answered by hand. The bubble is an ordinary
  `fx.bubble` with a very long life that the director re-creates whenever no other bubble is
  over that head (a "no, I eat this" bubble may cover it for three seconds) and removes while
  the dinosaur sleeps, squabbles, is sore, or a scene has the stage.
- `wishes.max` is 1 with one dinosaur, else 2; `wishes.asked` counts wishes + a running
  squabble + every ouch + sitting piles (thirsty flowers no longer count: #73). A new wish comes when `gap` (15–35 s after the last one ended, 20–40 s
  after one started) has run out and `asked < max`. The youngest dinosaur is drawn most often.
  `?care=N` speeds the clock up; `wishes.off = true` stops new ones (tests ask by hand with
  `wishes.start(actor, kind, item)`).
- Fulfilling: code that sees the child do something calls `wishes.did(actor, kind, item)`.
  If that was the wish it returns true and pays (`Game.reward(actor, 'wish', 2 xp, 1 star)`);
  the caller then pays nothing else. Callers: `Actor.pet`, `Visit.rubbing` (cuddle); the end
  of eating in `Actor._behave` and `Visit` (food); ball kick, bubble pop, fetch, bounce (play);
  `Game.setNight` → `wishes.nightfall()` (sleepy: it ends the wish unpaid and writes
  `save.sleepy = actor.id`; `Actor.wakeUp` → `wishes.woke(actor)` pays it in the morning, and
  `wishes.morning()` 2.5 s after the sun pays one that never lay down; #62). `wishes.brought(toy)` marks a play wish
  whose toy has come into the park; it is done seven seconds later even if a friend got to
  the ball first. `wishes.quiet(actor)` ends a wish without a reward (it found food on the
  ground that nobody put down for it: food has `putAt` (game time) when he put it down himself, by a drag, a tap on the
  grass or `give`, and the one wishing for it that eats it within `PUT_DOWN_PAYS` (25 s) is paid, #130). After `ttl`
  (90 s) a wish ends by itself. Cuddles go through `Actor.cuddle(amount)`, one meter per dinosaur (strokes add their
  seconds, a pat `PAT`; `CUDDLE` pays, `CUDDLE_GAP` empties it; pats count for nothing while it wishes for something else, a stroke still pays as always), called
  by `Actor.pet`, `Actor.pat`, `Actor.tap` and `Visit.rubbing` / `Visit.tap` (#131). `wishes.mime(w)` is the move and
  sound that show a wish: `_act` uses it now and then, a tap on one with a wish a tap cannot give uses it instead of a
  trick (the tap's free-play star stays).
- **Giving.** A tap on a food picture calls `Game.hold(id)`: `game.held = { id, t }`, the HUD
  shows the food big above the tray (`hud.setHeld`, `.heldfood`). The next touch on the park
  decides (`Game._down`): on a dinosaur → `give(id, actor)`; on the ground → `useItem(id, x, y)`,
  which also gives when `Game._feedTarget` finds one under or beside the finger (#130: on the screen, within
  `0.09 H + 0.4 × its on-screen height` of the line feet–chest–head; the one wishing for that food first, then likers;
  a non-liker only inside the old 0.9 m `_nearActor`). Dragging a picture from the tray ends in the same
  `useItem(id, x, y)`; the drag lives on the Hud (`hud._drag`, window listeners, `Hud._endDrag`), not on the button.
  Six seconds without a touch, or a second tap on the same picture more than 0.6 s after the first → `dropHeld()`:
  exactly the food a dinosaur wishes for lands under its nose, for it; any other "lands near somebody who likes it".
- **A finger on a dinosaur** (#131, #132). `Game._down` calls `Actor.touchDown()` (park) or sets `feelT` (close-up):
  the squint at once; a calm one (idle, sit, walk, pet, refuse; not in a game, eating, called, at night) stops and
  turns three-quarters to the camera. `Game._pointers` calls `holdStill()` every step the finger is on it
  (`stillT = HOLD_STILL`, 1.5 s); `underFinger` is asked by `Actor` idle `think`, `follow`, `Wishes` `_act`,
  `Together.free` and the ground tap. `Game._stroking(P)` says when a touch is a stroke. In `_up` a tap is
  `Actor.pat()` if it wishes for a cuddle or was touched within `PAT_WINDOW` (1.6 s; `a.touchedAt`), else `tap()`.
  Loose things (ball, frisbee, stick, food, pile) take a touch over a dinosaur's body only when the finger is on the
  thing itself (`_down`, after the flat-toy rule).
- `give` spawns the food under the dinosaur's nose with `food.forActor = actor`.
  `Items.findFood` hands such food only to that actor. It eats (`given` in the eat code) or
  sniffs and refuses; a refused food gets `waitT = 9` s during which nobody takes it, so the
  child can **pick it up again** (a touch on food on the ground puts it back in the hand:
  `items.pick` kind `food`) and try the other dinosaur. After that whoever likes it eats it.
- Stars: a wish = 1 star + 2 xp. Food eaten off the ground = 1 xp, no star. Everything else
  with a cool-down in `actor.reward` is **free play** (tap, stroke, ball, bubbles, food given
  without a wish, dress-up, the music toy …): each kind has its own cool-down per dinosaur for
  the xp, and on top **one clock for the whole park** (`FREE_STAR` = 30 s in actor.js,
  `game.freeStarT`) decides whether it also pays a star. Without that clock five dinosaurs and
  the bubbles paid 14 stars a minute, faster than any wish (adversarial review, December 2026).
- A play wish pays only when the child **brought** the toy after the wish began (`w.given`);
  a dinosaur that finds the toy lying about is happy but earns no wish star (`wishes.did`).
  A given wish is paid within 7 s (or when the toy is brought back) and never runs out in
  between: a long fetch used to outlast the wish, and the child lost the star he had earned.
- The snack of a squabble that ends without help is marked `f.squabbled`: eating it pays
  nothing, fulfils no food wish and teaches nothing (`save.know`).

## Poop (`Poop` in `src/world/items.js`, `Actor._poop`, `Game.canPoop`)

After a meal `actor.poopT` is set to 22–45 s; when it runs out and `Game.canPoop(actor)` says
yes (switch on, play mode, day, fewer than two piles, `save.wishes >= 4`, the actor idle) it
sits and `items.spawnPoop` puts a pile behind it. `items.pick` returns kind `poop`; a tap →
`items.scoopPoop`: the shovel flies it to `flowerSpot(save.flowers)`, `growFlower()` adds a
flower (`save.flowers`, at most 14, re-created at start) and pays a star. An ignored pile
turns into the dung-beetle exit after 150 s. A sitting pile counts in `wishes.asked`. The
pointing hand shows a pile that has lain there 5 s, until he has scooped two (the coach's `poop`).

## Rain, mud and thirsty flowers (`src/world/weather.js`, `src/dino/mud.js`, `src/world/garden.js`; #9, #10, #72–#74)

Three small directors, stepped after `favourites.update` in `Game.step`. **Nothing of them is
saved** (a reload is a dry, clean, watered park) except `save.open.wash` (#72, below), an
`OPEN_KEYS` entry, so it needs no migration.

- **`Weather`** (`game.weather`). `rainT` counts play time (×`careK`, capped at 6) only while a
  shower may start (`_can`: play mode – so never in a close-up, the binoculars or a present –,
  day, no reward, no grow show) and once `save.wishes >= 4` and the close-up is open: the first
  after 160–280 s, then every 5–8 min (`EVERY`). The garden also calls `start('thirst')` when
  flowers have drooped 90 s (also only through `_can`). A shower that is running is never
  paused: it goes on in a close-up, a present, a gift box or hatch scene, a grow show (owner on
  #58; the lead confirmed the reward scenes after the review of #74); bedtime sends it off.
  Phases: clouds in 3 s (`IN`), rain 15 s (`RAIN`), clouds out 3½ s (`OUT`).
  **The sky (#74).** Until #74 one cloud sprite hung over the back half of the park, sized
  from the overview camera; the owner found it "strange so low … just fill the sky". Now:
  - a **cloud band**, a DOM element (`div.rainsky`, inserted just before `#hud`: in front of the
    canvas, behind every button, `pointer-events: none`). Two rows (`i.back`, `i.front`), each a
    `repeat-x` background of one seamless canvas tile (`bandTile`: all puffs of a row are one
    path filled with one vertical gradient, painted three times across the tile edge). Height
    `clamp(60px, 11vmin + 4vh, 150px)`: about 77 px on an upright phone, 60 px sideways, 123 px
    on a tablet (it was 130 / 100 / 210 px and hid a Brachiosaurus' wish bubble on a tablet:
    review of #74). `Weather._bandStep` slides it (its own clock, `slide` 0 → 1 in 3 s, not a
    CSS transition, so it knows where the band is), lifts it by 40% of its height in a close-up
    (`lift`: only the bellies show, the dinosaur's head and bubble are up there), sets
    `fx.cover` (its bottom edge, + 6 px, as a part of the screen: thought bubbles stay below)
    and drifts the rows sideways with `translateX` (wrapping at the tile width, measured again
    when the window changes size: a turned tablet jumped 75 px). `.on` marks it as coming or
    there; `.look` hides it in the binoculars. Two composited layers of (screen + 900 px) × the
    band's height: about 15 MB of layer memory on a 2× tablet, cheap but not free. A DOM band
    fills the top on every screen shape, which a 3-D cloud could not: on an upright phone the
    trees fill the top of the picture;
  - **rain over the whole picture**: one `Points` of up to 1300 drops (`DROPS`), `drawRange`
    as many as the screen is wide (`_fit`: 470 × aspect, at least 500; in a close-up 60% of that, the dinosaur is right there),
    times `sharp` = (0.8 M / buffer pixels)^0.35 between 0.6 and 1: each drop is blended over
    the picture, and the review measured the drops at 0.9–1 extra screen of pixels per frame
    (10–15% of a SwiftShader frame); a 2× tablet now draws 60% of them. Every drop falls down
    its own **column in the camera's view** (`_drop`): a random spot of the picture, chosen
    more often low on the screen (`ny = −1 + 2.05·u³`), stands on the ground where its ray meets
    it (or, sky or too far, at a depth between `near` = 0.35 × and `far` = 1.5 × + 4 m the
    camera's distance to what it looks at); the drop starts where that column leaves the top of
    the picture (solved in view space) and is born again when it reaches the ground or leaves the
    picture (projected by hand per drop, one matrix per frame). So the rain covers the picture
    from top to bottom from any camera, a close-up included. Spots chosen evenly left the
    bottom of the screen nearly dry (12 of 583 drops in the bottom quarter, smoke test): every
    column passes the top, only near ones reach the bottom. Measured with ×³: the bottom sixth
    of the screen gets a third to a half of the top sixth's drops. `size` 0.6 with attenuation,
    clamped in the shader to 6% of the screen height (`onBeforeCompile`), so a drop just in
    front of the lens is not a smear. Hidden in the binoculars;
  - **grey**: `world.gloomTarget = 1` dims the sun by 45% and (World `_applyLight`, `GLOOM`)
    turns the sky dome and fog grey, fades the sun sprite and greys the far clouds.
  The dinosaurs look up at a point high above the park (`weather.sky`). Ripple rings on the
  lawn every 0.12 s. Any shower (a thirsty one too) resets `rainT`, and `_puddle` keeps the best
  of its 12 spots even if all are poor (starting at −1 left none and crashed: the review's
  "reading 'x' of null"). After 3 s of rain `garden.rained()`, after 4 s `_puddle()`:
  one puddle (two with three or more dinosaurs), scaled to the longest dinosaur, at
  `items.clearSpot`. **The puddle matches the place** (#74, `makePuddle(theme)` in decor.js):
  the Ankylosaurus' mud-puddle shape and bubbles in the place's colours (valley brown mud,
  beach dark wet sand with a bank, snow dark slush in a ring of snow, desert red clay; the middle
  is always darker than the ground, so the brown mud on the dinosaurs still makes sense). When
  the place changes, `_puddleStep` swaps the mesh. A puddle looks like a decoration to the
  favourites code (`{ id: 'puddle', puddle: true, obj, pos, user, pop, …, rolled: Set, theme }`)
  but lives in `weather.puddles`, not in `decor.list` (not saved, not draggable). It dries after
  170 s (`PUDDLE_TIME`) or at night, never while somebody is in it. When the rain stops:
  sunshine, a hop or two, and a rainbow far behind the park for 14 s (or the owned rainbow
  decoration sparkles).
- **Wallowing** (`Favourites._puddle`, tried first in `Favourites.go`): a dinosaur that is not
  muddy and has no wish, ouch or script goes to the nearest grown puddle it has not rolled in
  yet and does the Ankylosaurus' `ACTS.mud`; when that act ends, `G.mud.dirty(actor)` (also
  after the Ankylosaurus' own mud puddle). `cool.puddle` (2–9 s) and a 30% "not now" keep them
  from all going at once.
- **`Mud`** (`game.mud`; `actor.mud = { on: [patch indices], n0, age, asked, dripT }`). The
  builder marks ten spots (`anchors.mud` in build.js: flanks, outer thighs, back, tail root,
  shoulder and both cheeks, each `{ bone, pos, n, size }`, body spots from `surface()`); the
  first eight are used. `applyMud` hangs one shared splotch mesh (a flat blob with splashes,
  dark brown so it reads on orange and red skins too) on the bone at each, like the plaster;
  `Actor._buildModel` re-applies them when the model is rebuilt (growing). `scrub(actor, i)`
  takes one off with foam; `nextPatch(actor)` is the one facing the camera best. Left alone,
  the patches drop off one by one in the last quarter of `MUD_TIME` (180 s); a night's sleep
  cleans everybody; the clock stops while the dinosaur is in the close-up. `clean` quietly ends
  a `wash` wish.
- **The sponge** (`Visit.sponge`, `Visit.scrub`, `_spongeStep`). The close-up's care pocket
  has the sponge while `visit.actor.mud` **or once washing has come** (`save.open.wash`, set by
  `Mud.dirty` the first time any dinosaur gets muddy; `?open=1` sets it too): owner on #72, "once
  unlocked I prefer it always available", like the toothbrush (redrawn when the close-up switches dinosaur, `Game._visitTo`) (class `want` when it is the wish). `sponge()` puts it
  in the hand (`visit.wash = { mesh, phase: hand | go | scrub | back, i, queued }`); after that
  a tap or rub on the dinosaur (`Visit.tap` / `rubbing`) or a touch anywhere in the close-up
  (`Game._down`) calls `scrub()`: the sponge flies to the next patch and rubs round for 0.55 s
  with foam, the patch goes, and a touch meanwhile queues the next one. The last patch:
  `_washed` (sparkle, shake, "All clean!", `wishes.did(a, 'wash')` or else
  `a.reward('wash', 2, 60)`). Left 12 s, it goes back in the tray; food, treats and the ball
  put it away. **On a clean dinosaur** (or a spot that is clean already) a scrub soaps one of
  the `anchors.mud` spots that faces the camera (`Mud.cleanSpot`; `Mud.patchPos` gives a clean
  spot's place from its bone): foam, then `_soaped`: soap bubbles, now and then a giggle or a
  shake, no star and no growth (nothing was asked; `visit.soaps` counts them for tests). After
  `SOAPS` (4) spots it shakes itself, a big cloud of bubbles, and the sponge goes back to the
  tray by itself, like the toothbrush ends itself: otherwise every touch stayed a soap while
  he kept touching, and a cuddle wish could not be done (review of #72).
- **`Garden`** (`game.garden`; `garden.thirsty = { kind: 'bed', it } | { kind: 'row' }` plus
  `age`). When `dryT` runs out (first after 100–200 s, then every 4–7 min, ×`careK`), `wilt()`
  picks a flower bed decoration or, with three or more flowers and not on a phone
  (`Game.smallScreen`: the shorter side under 560 px, the same line as the phone framing), the
  poop-flower row (#73), when `save.wishes >= 4`, by day, with no shower. Thirsty flowers are
  **not** one of the things asked (#73, owner on #58: "water does not count as asked"):
  `Wishes.asked` leaves them out and `_canStart` does not look at it. (Before, they held one of
  the two places for about 95 s every 4–7 min.) Drooping is drawn by the bed
  itself (`userData.droop`: each of its 7 flowers is a stem mesh plus a head group that tilts,
  shrinks and fades through the bed's own head material; 14 draw calls, was 63) and by the
  row (`items.droop`, one shared head material). While thirsty the HUD shows the **can** beside the
  flowers (#52); a tap calls `Game.waterHere()` → `garden.pourHere()`, the flying can below.
  A touch right on the thirsty bed (`decor.pick`) or within 0.7 m
  of a row flower does the same (`Game._down`, when no dinosaur or item is under the finger).
  The can flies over and pours for 1.4 s, then `water(true)` (bloom, butterflies, `giveStar`).
  `rained()` → `water(false)`: no star. (Until #52 the can was a bar button that went into the
  hand first, `Game.holdCan`; removed with the menu redesign.) The night waters everything.
  The first two times the hand points at the can every 8 s, but never while the hand is
  showing something else (`hud.pointing`, a wish's hint): one hint at a time (lead, after the
  review of #73: thirsty flowers can now come on top of two wishes).

## The page for parents

`hud.openGuide(onClose)` (sheet class `pg`). The owner on the first version: "people don't
want an information dump, they want something easy to skim read and preferably that looks
visually pleasing". So it is built from pictures and very few words, top to bottom: a hero
line with a baby portrait; four promise badges (`about_badges`: no reading, nothing can go
wrong, no ads / data, short sessions); the game in three numbered step cards (`guide_steps`:
it asks → take it → give it) and one line about a wrong try; eight picture tiles
(`guide_tiles`: what each bubble means, drawn with the same icons the game uses); two "what
your child earns" cards (`guide_earns`); questions to ask as chips (`guide_qs`); and a folded
`<details>` "Good to know" (`guide_notes`) with everything else. Text lists are separated by
`|`, pairs are "title|line". After the line about a wrong try comes a "Ways out" line (`guide_out`,
`.pg-out`) with the red ✕ drawn in front. Below 600 px the grids go to two columns and the steps stack.

It opens from the **start screen** (`#about` in `index.html`, wired in `src/main.js`; the
start screen also shows the one-line `tagline`, and in the top right corner two flag buttons,
`#langs`, that set `save.settings.lang` through `game.applySettings()` exactly like the
grown-ups panel; inline SVG flags because Windows has no flag emoji; they stop
`pointerdown` / `pointerup` / `click` so a tap never reaches the start target (#53)) and from a **card at the top of the
grown-ups panel** (`.pg-enter`; a plain button there was "hard to find"). From the start
screen the page closes back to the start screen (`onClose`, 400 ms later, so the closing tap
does not start the game). The words must stay neutral ("your child"): the page is public.

`GUIDE.md` is written from the same keys by `node tools/make-guide.mjs`; `npm run check`
fails if it is out of date. **When the loop changes: change the words in `i18n.js`, run the
tool, and update `notes/state.md`.**

**The grown-ups' panel on every screen** (`hud.openParents()`, owner: "clearly designed for
portrait … the qr code is sometimes larger than screen height"; a designer's proposal, December
2026): a setting's note sits inside its `.row` (so it stays with it in two columns); the
transfer note, the QR code and its three buttons are one `.xfer` grid, the code beside its words
and buttons from 600 px wide. The QR is `clamp(160px, min(50dvh, 60vw), 240px)`: at most half
a sideways phone, never too small to scan. `max-height: 500px` gives a slim head and a small
guide card; a sideways phone at least 760 px wide gets the settings in two columns
(`.sheet:not(.pg) .body` grid; headings, notes and the guide card span both). Buttons are at
least 44 px high.

## Buttons that arrive one at a time (`save.open`)

A new game shows the star meter, the gear and the food button (why and when: `notes/game-loop.md`,
"When things arrive"). `save.open` holds the buttons that have arrived (`OPEN_KEYS` in
`src/engine/save.js`: food, visit, toys, night, look, dress, place, album, call, wash, whistle, games; `call` is kept but has no button since #52;
`games`, the games table's button, comes with the first game, #191, and shows only while he has a game: `Game.gamesOn()`).

- `Game.opened(key)` asks; `Game.openUp(key)` sets the flag and queues the key in
  `game.arrivals`. `Game.step` hands one arrival every 1.6 s to `hud.arrive(key)`, but only while
  the park is on screen (not during a reward scene, the growing-up show or the night), so the
  pop is never missed. The button gets the classes `arrive` (pop) and `fresh` (it beckons
  until pressed once).
- Who opens what: `Game.start` opens `food`; the wish director's intro order (`INTRO` in
  wishes.js, counted in `save.intro`: hungry, then play → `toys`, then cuddle → `visit`; and
  when the day is past 100 s: sleepy → `night`). An intro wish lasts 40 s (`INTRO_TIME`) and
  the next follows 6–10 s later whether it was answered or not. **Clock fallbacks**: `LATEST`
  in wishes.js opens each button once `save.playT` (seconds of play mode, saved) passes its
  time, so no button depends on one wish being understood. Tests that check the order set
  `save.playT = -1e9`; `Game.applyUnlock` (the
  first gift is `look`, his own binoculars; the first outfit opens `dress`, the first
  decoration or place opens `place`); `Game.addDino` (the second dinosaur opens `album` and
  `call`).
- `hud.refreshOpen()` hides what has not arrived (`[hidden]`). The visit button is also
  hidden while there is no dinosaur.
- `?open=1` opens everything at once (screenshots, tests). Migration 3 → 4 gives every older
  park all its buttons and marks `look` as unlocked.

## Binoculars (`src/scenes/lookout.js`, `src/world/sights.js`), mode `look`

- `World.binoc = { yaw, pitch, fov }` (or null). While set, `World.update` keeps the camera
  at the overview standpoint (`camBase`), points it along yaw / pitch and eases
  `camera.fov` to `binoc.fov`; without it the fov eases back to `World.baseFov` (set in
  `_layout`). Yaw 0 = straight into the park (−Z), pitch = elevation.
- `Lookout.open/close/drag(dx, dy)/zoom(f)/update(dt)`; `aimAhead()` is the opening aim (also after a turn of the phone, from `Game.resize`, #82). `update` finds the target nearest the
  middle that **can be seen** (`_targets()` = `Sights.all()` + every actor of the area he is in), counts how long
  it stays there (`aim`, `aimT`), calls `_found` after `FIND_TIME`, holds on to it (`aimAt`)
  when no finger steers, and after `DRIFT_AFTER` seconds of no steering drifts at
  `DRIFT_SPEED` to the next thing not yet `toured`. The field of view is the vertical one,
  so upright screens start wider. `_found` also appends the id to `save.found` (once).
- **What is hidden is not found** (issue #25). `Lookout._visible(s)` draws seven lines from
  the camera to the target (its middle and six points `0.55 r` around it, more of them above
  than below); two free lines are enough ("half a turtle behind a fern" still counts). A line
  is free when `clearLine()` (sights.js) says so: `World.blocked(from, to)` for the scenery,
  a ball for every solid decoration and for every dinosaur. The answer is cached for 0.2 s
  per target; targets with `sky: true` (Pteranodon, moon, shooting star) skip the test.
  `World.blocked` is exact and cheap: `_buildScenery` records for every tree, bush, rock and
  hill its range of triangles in the one scenery mesh and a ball around them
  (`world.occluders`); a line only tests the triangles of the things whose ball it passes
  (≈ 0.01 ms a line on a desktop). Grass tufts and flowers hide nothing.
- **The catalogue** is `SIGHTS` in sights.js: `id → { level, when, needs, not }`.
  `level` 1 easy (big or moving, in the open), 2 medium (smaller, further, in a tree, or it
  comes and goes), 3 hard (tiny and still, or only there now and then). `when: 'day' |
  'night'`; `needs` / `not` name a theme flag (`volcano`, `water`, `snowfall`, `canopy`: the jungle's, for the
  Microraptor). The volcano island has both `water` and `volcano`, and puts its volcano nearer and bigger
  (`volcanoAt: [x, z]`, `volcanoSize` in its THEMES row; `world.volcanoTop` follows, and with it the volcano sight,
  the lava and the smoke). `world.blocked` does not test `world.far`, so a far thing must keep clear of the ridge.
  `Sights.here(id)` answers "does it exist in this place, at this hour"; `Sights.all()`
  returns what can be found *right now* as `{ id, pos, r, level, sky }` (the mammal only
  while it is out of its hole, the plesiosaur while it is up, the long-necks while they are
  on the hill, the shooting star while it flies).
- **The level only steers the drift**: it goes to easy things (and dinosaurs) first, to medium
  ones when no easy one is left, and never to hard ones – those are his to find (or to be
  shown by a grown-up). The drift also skips what is hidden. Finding itself is the same for
  every level (same `FIND_TIME`, same middle of the glass): hard means hard to *notice*.
- **Where they are.** Far things: the Pteranodon loop, the nest rock (`TOWER`, taller than
  any tree: from a small park the tree line hides everything lower than about 17° above the
  horizon, see the visibility maps in learnings.md), the far hill of the long-necks
  (`RIDGE`, their path is its crest: `ridgeY(x)`), the volcano, the moon (the world's own
  sprite), the shooting star (always through the same patch of sky, upper left). The far hill,
  the rock and the nest are one mesh (`sights.far`), rebuilt per theme for its colours.
  Near things stand on the ground behind the fence (`RIM`: degrees round the park and metres
  behind the fence), each on its perch (`PERCH`: stone, mound, log, dead tree, boulder). All
  perches are one mesh (`sights.near`, casts a shadow). `Sights._settle()` runs when the
  theme, the paddock, the camera or the decorations change (checked twice a second, never
  while the binoculars are up): every perch tries its own angle and up to ±18° around it and
  takes the first spot where `_shows()` sees all of it; only when nothing within 18° can be
  seen at all it goes further, up to 30° on and 60° back (seen beats more of it showing: a sight
  must stay findable). (Until the areas, the perches also kept off the gate's way, #89.) The
  turtle walks from 48° to `turtleTo` (132°). The plesiosaur picks a patch of open
  lagoon that no palm hides each time it comes up.
- **Cost.** Every animal is one mesh (the long-necks three: body and two pairs of legs that
  are swung by a shear matrix, `swingLegs`; Archaeopteryx three: body and wings), all share
  `world.sceneryMat` (no new shader, no texture). About 8,500 triangles in total. Measured
  in the overview (tablet, two dinosaurs, December 2026): 58 draw calls and 83 k triangles
  with the sights, 48 and 77 k without; the far animals are outside that frustum. `update`
  costs about 0.01 ms a frame, one "can it be seen" 0.015 ms, a `_settle` 0.8 ms (desktop).
- **Add a sight**: (1) an entry in `SIGHTS`; (2) a `makeX(mat)` model (helpers: `blob`,
  `tube`, `stone`) created in the constructor with `add()` (a sight that should come later: append
  its id to `LATER_SIGHTS` and to the end of `LINK_IDS`; `PINNED` in save-compat.mjs may lag); (3) its idle animation and
  `this.pos.<id>` in `update()`; (4) a line in `all()` with its size `r`; (5) for a thing on
  the ground a `PERCH` and a `RIM` entry; (6) `sight_<id>` and `sightfact_<id>` in both
  languages in i18n.js; (7) look at it through the binoculars in all four places
  – small park and big park – e.g. `node tools/shot.mjs '/?autostart=1&q=1&nosw=1&open=1'
  out.png 1180 820 3000 "<js>"` where the js calls `game.openLook()` and sets
  `game.world.binoc.yaw / pitch / fov` towards `game.sights.pos.<id>` (and
  `game.lookout.idle = -1e6` so the glass stays put). The smoke test finds the nest this way.
- **Later sights arrive on the play clock** (#109). `LATER_SIGHTS` in save.js lists fourteen more
  (Quetzalcoatlus, geyser, Gallimimus, butterflies, lava, Compsognathus, a mammal family,
  Deinosuchus, fireflies; then, December 2026, Microraptor, Mosasaurus (`mosasaur`), Rhamphorhynchus,
  Pachyrhinosaurus, Dimetrodon; append only, it is the order they are offered); `save.sights` holds
  the ones that have arrived, `save.sightAt` the `playT` of the last. `Sights.here(id)` is
  `arrived(id) && _fits(id)` (the first 14 have always arrived). `Sights._clock(dt)` looks once a
  second and only in play mode with nothing else on the stage (not still, not night, no reward,
  no growing-up show, no present waiting or flying); it releases `nextLater()` (the first not yet
  arrived that fits this place and hour, else one that fits the place, else the first) when
  `playT >= sightDue(n)` (`SIGHT_DUE`: 150, 182, 217, 255, 295, 337, 381, 426, 471, then 521, 576, 636,
  701, 771 minutes; the gap grows from 32 to 45, then 50 to 70), at least `SIGHT_GAP` (30) minutes after the last, and `SIGHT_QUIET` (4)
  minutes after anything else new (`_newsKey`: gift boxes, unlocked, dinosaurs, grown, tricks; a
  present). `arrive(id)` saves and calls `hud.sightArrived()`: the binoculars pop with a soft plop
  and twinkle (`.round.look.new`, from `hud.refreshNew()` while `Sights.unseen()` is not empty)
  until it is found. `game.sights.arriveNext()` is the test hook. A rim spot can hold more than
  one sight (`RIM.ids`: the flowering bush is the butterflies' by day, the fireflies' at night) and
  is built when any of them has arrived and fits the place. When a small park has no free rim spot
  left, `_settle` takes the roomiest one (it used to fall to the park's middle).
- **The second five (December 2026)**, all in `Sights._later2`. **Microraptor** (`needs: 'canopy'`): it clings to
  the side of a palm's or tree fern's trunk (`_trunkAt`: the side across the line of sight, so it shows in profile;
  the trunk comes from `world.occluders[i].stem` = `{ at, h, lean, r0, r1 }`, returned by `palm()` / `treefern()` in
  props.js), climbs, and glides to another trunk 3–11 m away (`_raptorPick`: landing, climbing spot and the middle of
  the glide must be seen), banked towards the camera so its four wings face him (edge-on they were a line). Phases
  off → rest → glide → climb. **Mosasaurus** (`mosasaur`, `needs: 'water'`): a spot in the far lagoon (z −20 … −27,
  seen from the camera, not in one line with a plesiosaur that is up: `_apart`, nor on the crocodile); swim 7 s →
  breach 3.6 s (pivot near its hips, nose up 0.7 rad, falls back on its side) → a splash (48 points, three foam
  sprites, three rings). The plesiosaur in turn keeps out of its line. **Rhamphorhynchus** (`needs: 'water'`): flies
  across x −32 … 32 low over the lagoon at the z that shows best between the palms, swoops to the water at the visible
  spot nearest the middle, a ring, and flies on with a fish (`userData.fish`). **Pachyrhinosaurus**
  (`needs: 'snowfall'`, `PACHY_HERD`): three walk the Gallimimus' lane on the far hill (d 3.4 – 5.1) at 0.9 m/s and
  stop 6 s in the lane; the two herds take turns (neither starts while the other is on the hill), legs swung by the
  shear of `swingLegs(…, hip)`. **Dimetrodon** (`not: 'snowfall'`): a rim spot of its own (`RIM` deg 54, its
  `PERCH` a broad flat stone), side on (`yaw + 1.35`) so the sail shows; its head is a child group that turns.
  Tested in node by tools/sim/sights.test.mjs (part 2; it was the browser section `sights2`, ~50 s): each comes on its
  time where it lives (valley → Dimetrodon only; jungle, beach, snow), not at night nor while a box flies in, is found
  and pays its first star. Part 1 has the first five and the clock's rules (they were the story's `sightSteps`, `tools/smoke-sights.mjs`, gone).
- **A repeat find pays only on the free-play clock** (#112 §4): `_found` gives a star for a
  sight he found before only when `G.freeStarT <= 0`, and restarts it (`FREE_STAR`, 30 s), so
  panning between two known sights is no star farm. A first find pays as before.
- Game: `openLook() / closeLook() / toggleLook()`, pointers of kind `look` are handled in
  `_lookPointers()` (every step: `lookout.hold(n)`, then `drag` or pinch) and `_lookUp()` (the last
  finger up: a tap when it moved < 16 px in < 0.7 s, else `release(vx, vy)` with the speed of the
  last 120 ms of the path, from the events' own `timeStamp`s kept in `P.look`, none when the finger
  rested 100 ms; a pinch marks its fingers `multi`: no tap, no glide), `giveStar(worldPos)` pays a
  star that does not belong to a dinosaur.
- **Handling (#138).** `drag` turns by `2·tan(fov/2)/height` radians a pixel (one to one in the middle of
  the picture, the camera's current fov). `World.update` eases the look direction only for the first
  0.6 s (`world.binocT`, the way in from the park's view); after that the camera points exactly
  along `binoc`, no lag. `release` starts a glide (`vy`, `vp` rad/s, at most `GLIDE_MAX` 2.2, decay
  `GLIDE_T` 0.55 s: it goes on for speed × 0.55; it brakes 6/s while something is near the middle,
  so the glass catches on it). `tap` turns (`turn`, ≤ `TURN_SPEED` 1.6 rad/s, ease 6/s, gives up
  after 3 s) to the thing within `max(0.12 fov, 1.6 × its size)` of the tap, else to the tapped
  spot. `_move` makes the edges soft (`edge()`: past ±1.3 yaw / −0.7…0.8 pitch a step goes 40 %,
  less the further out, at most `GIVE` 0.16 rad; `_edges` springs it back at 9/s once no finger
  holds it). `idle` counts only while nothing moves the glass (no finger, glide or turn): the
  steadying (`idle` > 0.35) and the drift (`DRIFT_AFTER`) never run against a finger or a glide.
  `_targets()` rebuilds its list 4 times a second (`Sights.all()` makes new entries each call:
  what the glass is busy with is found again by id), the dinosaurs' entries are kept per actor and
  their centres updated in place. `update` costs about 0.1 ms with a glide and the comet (desktop,
  shared CPU, December 2026).
- **The first looks (#136).** `helping` while `save.learn.lookFind < HELP_FINDS` (3; was `tips.seek`, which
  migration 5 → 6 moved there: one counter, the coach's `lookFind`); `coach.done('lookFind')` counts his
  own finds of a sight (not a dinosaur, not one the drift brought: `idle < DRIFT_AFTER`), any sight,
  repeats too. `_help` picks `help.s` `HELP_AFTER` (1.5 s) after the glass comes up, `HELP_AGAIN`
  (4 s) after a find: an easy (else medium) sight that can be seen, not yet toured this look, by
  angle from the view (+0.6 rad when it is in `save.found`, so an unfound one with its star comes
  first); hidden for 2 s: another. The comet (`Guide`, a `.seek` div in the HUD's glass: six star
  `<b>`s and a `.ring`, moved by `transform` only, positions from `camera.matrixWorldInverse`,
  `hud.glassAt` = the windows' geometry from `layoutGlass`) circles it, or waits at the windows'
  edge on its side (binary search along the ray from the glass's middle). The help: `release`
  towards it (cos > 0.5) sets `pull`, but the glide is steered to it only over the last stretch:
  within `_home(fov)` = a fifth of `help.ang0` (how far it was when it showed itself), clamped to
  0.3–0.4 fov (owner's play test: "a single slide finds it, which undermines the tutorial"); further
  out the glide is his own and slows down as any other. Steered: for up to 2.5 s, at least 0.5 rad/s,
  slower as it nears; ends 0.12 fov from it. A tap within 90 px of the comet, or on its
  side of the glass (cos > 0.6), turns to it (a tap still goes all the way: it is "look there");
  either (or a slide that brought it nearer) sets `help.toward`, and then, with no finger, it is
  drawn to the middle (2.5/s) once it is within `_home(fov)`. A find of it bursts the comet;
  first finds and helped finds play `hatch` and a star burst sized for the glass.
- **Hooks for the hints** (pointing hand, swipe demo): `lookout.firstLookHelp()` →
  `{ on, target, x, y, off, dx, dy, finds }` (on: the help is on this look; x, y: the comet on the
  screen; dx, dy: the way from the glass's middle to the thing); `lookout.hintTarget()` → `{ x, y,
  off, dx, dy, id }` while the comet shows, else null; `lookout.panned` = radians he turned the glass
  this look (slides, glides, a tap's turns; not the drift or the steadying; past 0.08 rad it counts
  once per look as `coach.done('lookPan')`); `lookout.helping` / `save.learn.lookFind >= 3` = the
  help is over for good. Opening the binoculars counts `coach.done('look')`.
- HUD: `.look` button (top right), `.glass` (an SVG mask laid out in `layoutGlass()`),
  `.lookx` (the big button that puts them down), `showSight(name, say)`, `pingGlass()`.

## Areas (`Game` areas section, `save.js`, the windows in `ui/hud.js`; December 2026)

The design and why: game-loop.md, "Areas". This replaced the far meadow, the gate, the
change-overs and the choosing of who goes (`meadow.js`, `keep.js`, #5, #59, #75, #87, #88, #89).

- **Data**: `AREA_IDS = ['valley', 'beach', 'snow', 'desert']` (= the place themes),
  `AREA_ROOM = 4` (every screen), `areasOwned(s)` in save.js. `save.area` is where he is;
  `d.area` where each dinosaur lives; `save.areas[id] = { decor, pending }`. `game.here` is
  the current area's entry (created when missing). `livesIn(id)`, `roomIn(id)` (a nest waiting
  in an area keeps a place: `AREA_ROOM − dinosaurs − (pending egg ? 1 : 0)`).
- **`G.actors` is the area he is in only.** Everything that loops over the family in play
  (wishes, squabbles, ouches, poop, beds, the paddock size, the camera, the binoculars, the
  favourite things) sees only those, so the other areas are frozen by construction: their
  dinosaurs are just save entries. `_catchUp()` (time the game was closed) lowers the needs of
  `livesIn(save.area)` only.
- **Opening an area**: `applyUnlock` of a place id (a gift box) → `_openArea(id)` (adds it to
  `unlocked`, makes its entry, `hud.refreshAreas(id)` pops its window in and points at it,
  until he has travelled by a window twice: the coach's `area`). `_eggArea()` (from `_checkMeter`'s nest branch): here if `roomIn > 0`,
  else the first owned area with room **and no present waiting there** (`_nestFits`: one present
  per area; a nest written over a waiting gift box lost a paid-for box, review), else the next
  area in `AREA_IDS` opens (`_openArea(id, false)`: its window pops in, but only the nest's hand
  points); `null` (all full or waiting) = the nest waits until a box is opened. A nest for
  another area is written to that area's `pending` (`{ kind: 'egg', sp }`), and
  `hud.sendNest(id)` flies a nest from the meter into its window (which then has class `nest`:
  the nest picture, the "wanted" glow); the coach's hand points at it soon after it flies in, and
  again further apart while it waits (key `nest:<area>`; never over a pocket or a present, nor while
  another hand shows), until he has gone to a waiting nest three times (`learn.nest`, counted on the
  trip); `_beckon` wiggles the window about every 28 s. When he arrives,
  `_checkMeter` (1.5 s after the greeting) lands it as usual (`_landPresent`).
- **Travel**: `canTravel(id)` = started, `play`, by day, no reward scene, no growing-up show,
  no present in the air, not already travelling, another owned area. `goToArea(id, from)`
  closes trays, drops held things and pointers, `whoosh`, then `hud.iris(id, from, swap, done)`:
  an `.iris` layer with that place's picture (`_windowPic`, a 256×160 canvas of the theme's
  colours) grows from the window as a `clip-path: circle()` (480 ms), `swap` runs behind it,
  then it fades (520 ms; a 3 s safety finishes it if no `transitionend` comes). A `.iris-shield`
  over the whole screen takes every touch until the trip is over (the circle itself only takes
  touches where it is drawn), and `_checkMeter`, `openPresent`, `openVisit`, `openLook`,
  `setNight` and `openAlbum` return while `travelling` (review: a second finger on the star or
  the box in the first half second opened the old area's present into the new one). A present
  still flying when he leaves does not land (`_presentArrived` checks the area it flew in): it
  waits in that area's `pending`.
  `_swapArea(id)`: the decorations go to `here.decor`, every actor is `_detach`ed (its wish,
  bubble, squabble end; an ouch heals, the plaster goes; frozen) and disposed; items, weather,
  garden thirst, a standing present (it stays in that area's `pending`) and their obstacles go;
  `save.area = id`, `world.setTheme(id)`, spawn `livesIn(id)`, `_herdChanged(false)` (snap),
  `decor.load`, `resetZoom`, `hud.refresh*`, `_updateMeter`, `persist`. `done` →
  `_greet()` (turn, hop, a heart, a soft `heal` sound) and `_checkMeter` after 1.5 s.
- **The windows** (`hud.areasEl` = `.areas`, one `.win` button per owned area, `.cur` = here,
  `data-area`; built by `refreshAreas`, positioned in `Hud.update` in the left column like the
  close-up faces). Shown only in `play` by day
  (`#hud[data-mode="play"]:not([data-night="1"])`) and only with two areas or more (`hidden`). A window counts as a tap only when one finger
  goes down and up on it (`pointerdown` remembers it, `pointerup` compares): a smear down the
  edge travels nowhere, and neither does a press with a second finger on a window or on the park
  meanwhile (a palm; a park pointer older than 8 s is not counted, so a lost one cannot block). Own window → `hopHere()`. `_beckon()` (every second from `update`, at
  most every 14 s per window): the class `call` (a wiggle) on a window whose area has a waiting
  nest, or holds the baby (stage 0) while none lives here.
- **Moving a dinosaur: the whistle** (`hud.whistle`, `.bar > .whistle`, open key `whistle`, the
  last of `OPEN_KEYS` so the link's bit mask keeps its order). `pressWhistle()`: `G.callAll()`
  (whistle sound, `_gather`, `pulseCall` rings the whistle; a microphone shout still rings the
  door), then `openCall(away)` when somebody lives elsewhere and no big moment runs. The row is
  `hud.callRow` (`.callrow`, in the bar, wrap-reverse so a second row goes up), `hud.calling`
  says it is open. Faces: `_callPic(d)` (the place's painting clipped round, the dinosaur on
  it). Clean tap as on the windows (`_callDown`; a second finger within 0.9 s or a pointer on the
  park makes it dirty; > 30 px moved: nothing; no time limit). `callFace(d, f)`:
  `G.callHere(d, { side: -1 })` (from the left), else `G.goToArea(d.area, faceRect, () =>
  G.comeForward(d))` (`goToArea` takes a `then`, run after the greeting; `comeForward`
  whistles everybody to the front, says the name, hops it). `closeCall()` runs from
  `foldPocket()` (so every pocket, the door, `closeTray`, a mode change and a park touch fold
  it too: game.js folds on a park touch when `hud.open || hud.calling`) and from `update()` (idle
  > 12 s, not `play`, night, travelling, a reward, a grow-up show, a present flying). Arrival:
  `G._whistleDue(trip)` after every trip and 1 s after the start: `openUp('whistle')` when 2+
  places and somebody elsewhere, but not while a nest or gift waits here (`here.pending`, a present, a reward: `_whistleWait`, and `step()` asks again once it is opened); else on a trip into a place with room the hand
  (`hud.pointWhistle()`; it stops once he has called the others twice, `learn.whistle`; a face in the
  row is shown until he has called two, `learn.callFace`). The album has no
  call any more (`homeBtn`, `_homeFor`, `_homeHint`, `_callHome`, `tips.homeHand` are gone); an
  away card's badge pops on a tap.
- **Window size**: `update()` sets `--win` on `.areas` = clamp((room − gaps) / n, 50 px,
  max(56 px, .92u)), room = from under the star meter to above the door; flex-wrap gives a
  second column past that (no `leftInset` yet: four places never need it).
- **Save rules** (`fitAreas`, migration 4 → 5, the link): see "Save format" above.
- **A lane through the trees** (`MEADOW_AT`, `inLane` in world.js, kept from the meadow): from a
  small park the tree ring hid the ridge almost everywhere. `_buildScenery` builds every tree as
  before (so the random sequence, and with it every other tree, stays the same) and then drops
  the triangles and occluder of any palm or conifer whose crown stands in a 2 m lane from the
  camera side to `MEADOW_AT`. Bushes, rocks and hills stay. The binoculars' long-necks need it.
- **The album sleeps at night** (owner, December 2026, replacing #54's asleep cards):
  `#hud[data-night="1"] .album` is hidden like the rest of the bar, `openAlbum()` returns while
  `G.night`, and `Hud.setNight(true)` closes an album that is open; the windows hide too. Over the
  album the pointing hand lives in the overlay, and `.hand` never takes a touch (it used to swallow
  the tap on what it pointed at). The coach shows nothing while a sheet (`.overlay`) is open,
  unless the cue is `over` (the sheet's own hint, drawn on top of it): a game hint behind the
  album would tap on whatever card lies over its spot.
- **Tests**: smoke.mjs "areas" block (a v4 save with 7 dinosaurs → migration, windows, out
  cards, smear and own-window taps, travel and the frozen area, the call-here, a nest waiting in
  a window and landing, the snow gift's window, reload, night); save-compat.mjs (old saves and
  links, the pinned `LINK_IDS`, round trips); monkey.mjs checks no area holds more than 4 and no
  actor of another area is in the park.
