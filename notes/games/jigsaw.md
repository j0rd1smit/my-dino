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
- **The frame** sits in the board's top-left corner (beside the friend), the picture faint in it (the **ghost**: its
  strength is his rung's, 0.35 … 0.1, a little grey) with the pieces' outlines drawn in, so at three he can match what
  he sees.
- **The shared row of rings** over the board (`T.progress`, the same in every game he plays alone): a ring a piece, filled
  as each goes in. It costs the frame almost nothing (measured 28 Dec 2026: on a phone the board is wide, not tall, so
  only 9 pieces lose 5 px each, 75 → 70; 16 and 25 are unchanged; a tablet's 6 × 6 goes 63 → 59 px), so it stays. With 25
  or 36 pieces the rings are small (14–16 px): the frame filling up is the real progress there.
- **The loose pieces** lie in the L-shaped rest of the board (right of the frame, and below it), **one per cell**, on a
  grid of cells 1.38 pieces + 4 px wide, so none overlap at the start; each jittered inside its cell's slack and tilted
  ±4°. The frame is the biggest (≤ 620 px) that leaves at least one cell per piece (`plan()`), at the biggest size up
  to his level whose pieces are at least 44 px (`choose()`). (table-ux.md §5 and its mock; before, the pile was a strip
  about the frame's size with the pieces on top of each other.)
- **Dragging:** pointer down, move, up, with pointer capture (the piece follows the finger even past the board's edge).
  One finger at a time: while a piece is dragged, a second finger (a whole hand) is ignored and cannot break the drag.
  The piece he holds comes to the top, straightens and lifts a little.
- **Dropping:**
  - within 45 % (rung 0), 40 % (rungs 1–3) or 35 % (16 with the faint ghost and up) of a piece from its place: it slides in, pops and sings a note (one higher for each piece), and stays
    (it cannot be picked up again);
  - on the frame anywhere else, half on the frame, or on another loose piece: it slides to the nearest free cell (a
    soft whoosh, no failure sound): wrong pieces never cover the faint picture or each other;
  - anywhere else on the table: it stays where he put it (a soft plop), pulled fully onto the board.
  - a drag the browser took away, or whose lift was lost (an app switch: a new finger a second later lets it go), is
    dropped where it was, by the same rules, but on the frame it is no mistake of his (#183's review: it counted one).
- **The first games show how** (#196, as who is it's dig): 2 s into a game the coach's hand glides from a loose piece
  to its place (the piece the hints point at, else one that fits next to pieces already in; coach skill `jigsaw`,
  default gaps 1.5, 8, 15, 25, 40 s, prio 90), and goes when his finger takes a piece. It is never a hint (owner, #211
  2b: it teaches the game, not the answer; before 30 Dec 2026 a game it showed could not move him up). A piece he **drags** into its
  place counts for the lesson (`coach.done('jigsaw')`); one the friend walked over that he only tapped in does not.
  Learned after two: no hand any more, in any game (the grown-ups' "show the hints again" brings it back).
  **Again** (#191, release.md section 3): the glide comes back 8 s after it went while no piece went in (`showHow`'s
  gaps 0, 8, 8, 12, 16 s), and 8 s after each piece placed (`HOW_AGAIN`, a key a piece: `g.since`, the time since the last
  piece, is the jigsaw's own progress clock); never while the table's hint ladder is on (`T.lad.on`: it alone). These
  apply in the lab too (they change no rule of the game). Checked: `jigsaw-lab.test.mjs` parts `coach` and `again`.
- **A sliding piece can be caught** (#201, review pt3 J3: the finger used to be ignored): a finger on a piece that is
  sliding (off the frame, or walked over by the friend) takes it where it is drawn at that moment (`slidAt`: the slide's
  ease-in-out on the game's clock), and it is dropped as any other piece; only tapped, it goes on to where it was sliding
  (no mistake, never left half on the frame). Every slide has its own number, so the end of a caught slide does not cut
  a later one short.
- **Stuck** (owner: "45 s and no action"): **the table's progress clock** (`skill.stuck: 45`: active seconds since the
  last `T.right()`, also while he moves pieces about; it replaced the jigsaw's own 45 s clock in wave 2, which did the
  same in game time). At **45 s** the piece that fits best (next to pieces already in, else a
  corner or the border) wiggles, its place in the frame glows (its own shape, gold, pulsing, until it is in) and the
  friend peeks at it. **25 s later** the friend's footprints walk from the piece towards its place and the piece slides
  most of the way (to 0.6 of a piece from its place, never in: he does the last bit); again every 25 s. Once walked, any
  tap on that piece, or a drop within a piece of its place, puts it in (play test 3: a child who taps but never drags was
  stuck for good; a tap on any other piece leaves it where it was and is no mistake). The table's own
  idle nudge (20 s untouched) gives the first hint early; the table's sweep puts the game away after **4 minutes** untouched
  (`skill.sweep`; 2½ minutes for the other games; 90 s and 45 s until the owner's play test 3: "only on really long periods without interaction").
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
  (`m.blinkT = 99`: never caught mid-blink); kept in a small cache. Each render runs under a key of its own
  (`icons._key = 'jigsaw:…'`), so the icons' stale-picture guard compares it with the last picture; a copy it turns
  down (stale or empty) is drawn once more, then the dinosaur is left out rather than drawn wrong (#183: these renders
  skipped the guard).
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

## Difficulty and the signals (the shared level rule, wave 2, 28 Dec 2026)
His level is the shared rule's (`src/dino/skill.js`, `README.md` "His level and signals"; skill.md 3.2): the module's
`skill` spec, the table picks the rung before the game (`T.rung`) and moves his record after it (`save.games.lv.jigsaw`).
The rungs: **between two sizes the ghost picture fades** (the half step):

| rung | pieces | ghost | snap | expected active time | mistakes allowed |
| --- | --- | --- | --- | --- | --- |
| 0 | 4 | 0.35 | 0.45 | 14 s | 3 |
| 1 | 9 | 0.35 | 0.4 | 37 s | 5.5 |
| 2 | 9 | 0.15 | 0.4 | 42 s | 5.5 |
| 3 | 16 | 0.3 | 0.4 | 79 s | 9 |
| 4 | 16 | 0.12 | 0.35 | 91 s | 9 |
| 5 | 25 | 0.25 | 0.35 | 150 s | 13.5 |
| 6 | 25 | 0.1 | 0.35 | 173 s | 13.5 |
| 7 | 36 | 0.2 | 0.35 | 264 s | 19 |

- Time: n·(3 + 0.12 n) s, ×1.15 with the faint ghost. Mistakes (`T.wrong()`): a drop on the frame away from its place
  (a drop on the table is just putting it down). `T.right()` a piece in, `T.hint()` the walk (the table counts its own
  nudge, the first hint). A walk while he does not touch waits for him: it counts once he moves a piece again (a step of his: the pre-push
  review of #216, P6), none if the game ends first (called away, not stuck; B2). The ✕ in the half second between the
  last piece and the party ends a finished game (`result` 1: all pieces in). Played well (#214): half the pieces dragged
  in himself. The piece the friend walked over is his own only when his drag alone would have snapped it in (near its
  place); tapped in, or nudged a little sideways into the walk's slack, it is the friend's (`tapIn`; a smear of 0.3 of a
  piece paid the star: the pre-push review of #216, P4). A game he needed a hint in never moves him up; leaving late (≥ 60 % in) is "tired" (a 3-day cap
  on that rung, skill.md); random drags cannot finish it (the snap needs a piece near its place) and their drops on the
  frame make the mistakes count far past E, so they never move him up (checked).
- **A small screen cuts it smaller** (the 44 px rule): the rung really played is the highest of that size at or below the
  one picked (a phone asked for 36 plays 25 with the faint ghost: rung 6), and the table scores that one (`T.rung` is
  set again at the first layout).
- `save.games.jigsaw = { done, pics, log }` (its own `level` and `left` went: `clean()` drops them from an old save).
  `log` keeps the last ten games' own signals for the owner's calibration, each `{ n, side, rung, ghost, t, placed,
  hints, miss, drops, left, done }`; the table's `lastSig` has the shared ones (and `y`, `lv`).

## Screens: the 44 px rule
A piece is never smaller than **44 px** (MIN_PIECE), and every piece gets a cell: the board cuts fewer pieces when not.
Measured (28 Dec 2026, today's table with the badges): a phone in landscape (board 398 × 371) plays **at most 4 × 4**
(45–50 px; the old pile squeezed 5 × 5 in by stacking pieces); a tablet (519 × 779) 6 × 6 at 55 px; upright (632 × 720)
6 × 6 at 58 px. On the bigger boards of the table for games he plays alone (table-ux.md §1: phone 578 × 371, tablet
776 × 779), the same rule gives 5 × 5 on a phone and 6 × 6 on a tablet (a smoke step checks `_choose` at those sizes).
The size is chosen once, when the puzzle starts; turning the screen in the middle keeps the pieces in, redraws them at
the new size and lays the loose ones out again (`replan`), **never below 44 px** (or the start's size, if that was
less; and never bigger than the board's short side allows: on a board too small for the whole frame at 44 px the pieces
are as big as fit, under 44 px, as in `squeeze()`; the review of #201):
where the new board has too few cells at that size the loose pieces' cells overlap (`lay.tight`) rather than
the pieces shrink (#201, review pt3 J4, reproduced in node: a 5 × 5 at 45 px on an 844 × 390 phone went to 41 px when
the address bar came in (844 × 340), 37 px at 667 × 375 and 40 px upright; a tablet's 6 × 6 at 67 px went to 36 px on a
phone; now 44 px each time, and back to 45 / 67 px on the first size).
On real phones that floor case does not come (#210, node: jigsaw-lab `phones`): on every common phone in landscape (568 ×
320 to 932 × 430), its biggest puzzle (3 × 3 on the smallest, 4 × 4, 5 × 5 from 844 × 390) and the address bar coming in
(56 px less) keep the pieces at 44 px or more; on five of the nine the loose pieces' cells then overlap (`tight`).
A piece **held while the screen changes** stays under the finger, at the same point of it (the drag's grab offset
scales with the piece; `follow` at the re-layout). The place it came from is where the new layout scattered it, not
the old board's pixels: a lift within a fifth of a piece of that place is a tap and puts it back there. A lift (or a
lost lift) where the finger was when the screen changed is no mistake of his, though the new frame came under it there:
it slides off. Dragged on from there onto the frame and lifted, it is his mistake again (#210; node: jigsaw-lab
`dragresize`, `frame`/`same`: the same finger id coming down again drops the held piece by the same rules).

## What to look at in the next play test
- Are the pictures varied enough, and is a picture with two or three dinosaurs fun or too busy at 16?
- Is the ghost picture right: the strong one (0.35 at 4 and 9) helpful, the faint one (0.15 at 9, 0.1 at 25) still
  playable? Is 4 → 9 a big jump at three (skill.md: a 6-piece rung between them is the cheapest fix)?
- Can he drag the knobbed pieces on the tablet, and is 40 % snapping generous enough (or too generous at 36)?
- Does the hint at 45 s come at the right moment, and does the walked piece read as help?
- A phone plays at most 4 × 4 on today's table (5 × 5 once the board is wider).

## Not done (yet)
- The picture does not "come alive" (the issue's idea: the dinosaur hops out of the picture); the dinosaur at the table
  roars instead.
- A 6-piece size between 4 and 9 (skill.md's question 5).
