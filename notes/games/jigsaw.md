# Jigsaw (#174): the lab version after play test 2 (28 Dec 2026)

**Status: a lab game, only at the games table in a test slot (`/?try=games`).** Code: `src/scenes/games/jigsaw.js` (the
game) and `src/scenes/games/jigsaw-pic.js` (the pictures); smoke steps: `tools/smoke-games-jigsaw.mjs`
(`GAME=jigsaw node tools/smoke-games.mjs`).

The owner's play test 2 (`playtest-2.md`, E): "always the same image: not fun. Every time a different image, many";
"a little too little room for the pieces on the table"; "when he is stuck a long while there should be hints, e.g. 45 s
and no action"; "real jigsaw pieces with knobs and holes, to tell look-alike pieces apart". All four are in (wave 1 (d)
of the plan in `README.md`).

## How it plays
- Played *together* (`turns: false`): he puzzles, the dinosaur at the table watches each piece he picks up, says "ooh"
  or giggles at each one that goes in, and roars at the end. No loser, nothing to fail.
- **A different picture every game** (`jigsaw-pic.js`, below). Pieces: **4, 9, 16, 25, 36** (2 × 2 … 6 × 6, the
  owner's steps).
- **Real jigsaw pieces**: every inner edge gets a classic tab (cubic Béziers), its knob on one side or the other at
  random, a little off the middle and a little smaller or bigger, so that two pieces of plain sky still differ by their
  shape; the border is flat. A piece is a canvas: the picture clipped to its outline, a soft white edge and a thin dark
  line, a CSS `drop-shadow` that follows the shape. A knob reaches 0.18 of a piece; the canvas (the whole touch area,
  knobs included) is 1.36 pieces wide.
- **The frame** sits in the board's top-left corner (beside the friend), the picture faint in it (30 %, a little grey)
  with the pieces' outlines drawn in, so at three he can match what he sees.
- **The loose pieces** lie in the L-shaped rest of the board (right of the frame, and below it), **one per cell**, on a
  grid of cells 1.38 pieces + 4 px wide, so none overlap at the start; each jittered inside its cell's slack and tilted
  ±4°. The frame is the biggest (≤ 620 px) that leaves at least one cell per piece (`plan()`), at the biggest size up
  to his level whose pieces are at least 44 px (`choose()`). (table-ux.md §5 and its mock; before, the pile was a strip
  about the frame's size with the pieces on top of each other.)
- **Dragging:** pointer down, move, up, with pointer capture (the piece follows the finger even past the board's edge).
  One finger at a time: while a piece is dragged, a second finger (a whole hand) is ignored and cannot break the drag.
  The piece he holds comes to the top, straightens and lifts a little.
- **Dropping:**
  - within 40 % of a piece from its place: it slides in, pops and sings a note (one higher for each piece), and stays
    (it cannot be picked up again);
  - on the frame anywhere else, half on the frame, or on another loose piece: it slides to the nearest free cell (a
    soft whoosh, no failure sound): wrong pieces never cover the faint picture or each other;
  - anywhere else on the table: it stays where he put it (a soft plop), pulled fully onto the board.
- **Stuck** (owner: "45 s and no action"): a progress clock counts game seconds since the last piece went in (or the
  start), also while he moves pieces about. At **45 s** the piece that fits best (next to pieces already in, else a
  corner or the border) wiggles, its place in the frame glows (its own shape, gold, pulsing, until it is in) and the
  friend peeks at it. **25 s later** the friend's footprints walk from the piece towards its place and the piece slides
  most of the way (to 0.6 of a piece from its place, never in: he does the last bit); again every 25 s. The table's own
  idle nudge (20 s untouched) gives the first hint early; the table's sweep (45 s untouched) still puts the game away.
- **Done:** the frame turns gold and pulses, the pieces lose their outlines (one picture again) and shine, a chime, the name of the picture's star dinosaur is said,
  the table's party (confetti from both sides, the dinosaur cheers and hops), then the dinosaur at the table roars.

## The pictures (`jigsaw-pic.js`)
A picture is a recipe (`recipe()`), drawn on an 800 px canvas (`draw()`):
- **one to three dinosaurs of any kind** (not tied to the friend at the table): one up to 9 pieces, one or two at 16,
  two or three at 25 and 36 (the second sometimes the first one's baby). His own dinosaurs come a third of the time, in
  the outfits he gave them, their own colours and size; the other kinds plain (one of six seeds: small changes to its skin), a grown-up or
  (three in ten) a baby. **In a pose**: happy, roar, sit, bow, jump (drawn in the air), eat, walk, sleep (with sleep
  bubbles), trumpet, stomp, sit up, look or paw, facing left or right. Each is a real `DinoModel` posed with
  `labUpdate(pose)` and rendered at 400 px by the icon renderer (`icons.snapshot`), trimmed to its drawn pixels
  (`m.blinkT = 99`: never caught mid-blink); kept in a small cache.
- **a place**: the park's six themes (`THEMES`: their sky, far hills, hills, ground, plants and flowers; the sea on the
  beach and the island, a smoking volcano where the place has one, snowy pines in the snow);
- **a time of day**: day (twice as likely), morning, evening (a big low sun, everything warmer), night (stars, a moon,
  fireflies, everything bluer, the dinosaurs too);
- **weather**: clear, clouds, a rainbow (not at night), snow (in the snow);
- **props**: one in the sky (a kite, balloons, birds, butterflies) and one to three on the ground (a ball, a nest, eggs,
  a pond with a lily pad, mushrooms, a fence, a picnic blanket, a log; a sandcastle by the sea or in the desert; a
  snowman in the snow).
- **Never empty**: far mountains across the whole width, clouds in every third of the sky and something small (a puff,
  a pair of birds) in every patch of sky, 140 tufts and 45 flowers sprinkled over the ground, plants at the back and big
  ones at both sides in front. At 36 pieces no piece is one plain colour (sky pieces have a puff, a bird or a mountain
  edge; their shapes differ anyway).
- **Never the same soon**: the record keeps the last ten pictures' signatures (`pics`: star kind, pose, place, time,
  the others); a new recipe is never one of them, and not the same star kind or place as the last one if it can help it.
  16 kinds × 13 poses × 6 places × 4 times, before the rest: he will not see one twice.

## Difficulty and the signals
- `save.games.jigsaw = { level, left, done, pics, log }`: level is the pieces per side, 2 … 6, starting at 2.
- **The game's own rule (kept for now):** a finished puzzle, one step up from the size that was actually played (the
  board may cut it smaller); left in the middle twice at a size (the ✕, the idle sweep, night), one step down.
- **The signals, for wave 2's shared rule** (`notes/games/pt2/skill.md`): `log` keeps the last ten games, each
  `{ n, side, t, placed, hints, miss, drops, left, done }`: `t` the active seconds (a gap without a touch counts at most
  15 s), `placed` the pieces in, `hints` the hints given (the nudge, the 45 s one, the walks), `miss` the drops on the
  frame away from their place (the mistake skill.md counts), `drops` every drop, `left` he walked away, `done` finished.
  The live game keeps them in `rec._sig` (removed at the end, and by `clean()` after a reload).
  skill.md's expected time: n·(3 + 0.12 n) s (4 → 14 s, 9 → 37 s, 16 → 79 s, 25 → 150 s, 36 → 264 s).

## Screens: the 44 px rule
A piece is never smaller than **44 px** (MIN_PIECE), and every piece gets a cell: the board cuts fewer pieces when not.
Measured (28 Dec 2026, today's table with the badges): a phone in landscape (board 398 × 371) plays **at most 4 × 4**
(45–50 px; the old pile squeezed 5 × 5 in by stacking pieces); a tablet (519 × 779) 6 × 6 at 55 px; upright (632 × 720)
6 × 6 at 58 px. On the bigger boards of the table for games he plays alone (table-ux.md §1: phone 578 × 371, tablet
776 × 779), the same rule gives 5 × 5 on a phone and 6 × 6 on a tablet (a smoke step checks `_choose` at those sizes).
The size is chosen once, when the puzzle starts; turning the screen in the middle keeps the pieces in, redraws them at
the new size and lays the loose ones out again.

## What to look at in the next play test
- Are the pictures varied enough, and is a picture with two or three dinosaurs fun or too busy at 16?
- Is the faint picture in the frame too strong (no puzzle left) or too weak? (skill.md proposes fading it as a half-step
  between sizes: 0.35 → 0.15 at 9, … for wave 2.)
- Can he drag the knobbed pieces on the tablet, and is 40 % snapping generous enough (or too generous at 36)?
- Does the hint at 45 s come at the right moment, and does the walked piece read as help?
- A phone plays at most 4 × 4 on today's table (5 × 5 once the board is wider).

## Not done (yet)
- The picture does not "come alive" (the issue's idea: the dinosaur hops out of the picture); the dinosaur at the table
  roars instead.
- The ghost picture is the same strength at every size (skill.md's half-steps are for wave 2's level rule).
- A 6-piece size between 4 and 9 (skill.md's question 5).
