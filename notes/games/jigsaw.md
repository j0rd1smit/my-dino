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
- **A different picture every game** (`jigsaw-pic.js`, below). Pieces: **4, 9, 16, 25, 36, 49, 64** (2 × 2 … 8 × 8;
  6 × 6 was the top until #189; 49 and 64 only where they fit at 44 px: a tablet).
- **Square pieces at the floor** (rung 0, #189, the owner's suggestion): every edge flat, so no piece gives a corner away
  and only the picture tells where one goes (`cut(side, rnd, knobs)`: the same dice, the edges straight).
- **Real jigsaw pieces** from rung 1: every inner edge gets a classic tab (cubic Béziers), its knob on one side or the other at
  random, a little off the middle and a little smaller or bigger, so that two pieces of plain sky still differ by their
  shape; the border is flat. A piece is a canvas: the picture clipped to its outline, a soft white edge and a thin dark
  line, a CSS `drop-shadow` that follows the shape. A knob reaches 0.18 of a piece; the canvas (the whole touch area,
  knobs included) is 1.36 pieces wide.
- **The frame** sits in the board's top-left corner (beside the friend), the picture faint in it (the **ghost**: its
  strength is his rung's, 0.35 … 0.1, a little grey) with the pieces' outlines drawn in, so at three he can match what
  he sees. Higher up (#189) the ghost goes (the outlines alone, as strong as a strong ghost), and then the outlines too:
  an **empty frame**, with the picture to copy small beside it (`.jref`, 72–180 px: under the frame on a tablet, at the
  top of the right-hand column on a phone; the loose pieces' cells leave it free, and a piece dropped on it slides off
  like one half on the frame, no mistake of his). A screen turned smaller mid-game with no room for that picture beside
  the pieces drops it and draws the outlines instead (never harder than the rung; it comes back with the room).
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
  same in game time; since the review of #189 step 6 a function of the rung: six of the rung's own seconds a piece, at
  least 45 s and never shorter than a rung below, so 45 s up to rung 9, 54 s at 10 and 11, 66, 80 and 96 s at 12–14,
  where a grown-up hunting for one piece of 49 or 64 was helped in about half and nearly all of his games). At **45 s** the piece that fits best (next to pieces already in, else a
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
The rungs (`RUNGS`, a list of objects since #189: `side`, `knobs`, `ghost`, `lines`, `ref`, `snap`; levels.md 3.2):
**between two sizes the ghost picture fades, then goes, then the outlines go** (the half steps):

| rung | pieces | knobs | ghost | outlines | picture beside | snap | expected active time | mistakes allowed | first ladder |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 4 | square | 0.35 | yes | | 0.45 | 14 s | 3 | new |
| 1 | 4 | yes | 0.35 | yes | | 0.45 | 14 s | 3 | 0 |
| 2 | 9 | yes | 0.35 | yes | | 0.4 | 37 s | 5.5 | 1 |
| 3 | 9 | yes | 0.15 | yes | | 0.4 | 42 s | 5.5 | 2 |
| 4 | 9 | yes | none | yes | | 0.4 | 48 s | 5.5 | new |
| 5 | 16 | yes | 0.3 | yes | | 0.4 | 79 s | 9 | 3 |
| 6 | 16 | yes | 0.12 | yes | | 0.35 | 91 s | 9 | 4 |
| 7 | 16 | yes | none | yes | | 0.35 | 102 s | 9 | new |
| 8 | 16 | yes | none | no | yes | 0.35 | 118 s | 13 | new |
| 9 | 25 | yes | 0.1 | yes | | 0.35 | 173 s | 13.5 | 5, 6 |
| 10 | 25 | yes | none | no | yes | 0.35 | 225 s | 19.75 | new |
| 11 | 36 | yes | 0.2 | yes | | 0.35 | 264 s | 19 | 7 |
| 12 | 36 | yes | none | no | yes | 0.35 | 395 s | 28 | new |
| 13 | 49 | yes | none | no | yes | 0.35 | 653 s | 37.75 | new |
| 14 | 64 | yes | none | no | yes | 0.35 | 1025 s | 49 | new |

- **A level from before** (`LADDER_V` 2, `OLD_TO_NEW` { 1: [1, 2, 3, 5, 6, 9, 9, 11] }): the shared rule's `clean`
  maps his record (level, last rung, cap, quit) on to the new rung numbers, so a known level plays the same puzzle as
  before; the first ladder's 5 (25 with the strong ghost, 0.25) left the ladder and goes to 9 (25 with the faint one), as
  levels.md 3.2 has it.
- **The screen sets the top** (`skill.top`): the highest rung the last board played fits at 44 px (`choose(w, h, TOP)`
  at every first layout and size change); before any board, the whole ladder. Measured in node: a phone's board
  (578 × 371) ends at rung 10, 5 × 5 at 44 px with the picture beside it 72 px under the frame; 650 × 300 at 8; a small
  one (520 × 300) at 7, 4 × 4 with the outlines (4 × 4 with the picture beside it does not fit there: the board plays
  the highest rung at or below his that fits, not the next size down); tablets (776 × 779, 1000 × 640) reach 8 × 8 at
  49 px. The screen's top caps only the rung dealt, never his level (the review of #189 step 6: a phone turned upright
  mid-game clamped a rung-10 record to 4.49 for good): `skill.max` is the ladder's own top and clamps the record; a game
  the screen cut smaller (`sig.cut`) moves him down only when it went badly, and then from his level (not towards the
  small rung), sets no cap and leaves his sureness, scores
  and gallop; his last rung stays the one his level gave (`jigsaw-lab.test.mjs` part `turnlevel`, `tools/skill-sim.mjs`).
- Time: n·(3 + 0.12 n) s, ×1.15 with the faint ghost, ×1.3 with none, ×1.5 with an empty frame (#189). Mistakes
  (`T.wrong()`): a drop on the frame away from its place (a drop on the table is just putting it down); E = 1 + n/2, ×1.5
  in an empty frame, where a place is found by trying. `T.right()` a piece in, `T.hint()` the walk (the table counts its own
  nudge, the first hint). A walk while he does not touch waits for him: it counts once he moves a piece again (a step of his: the pre-push
  review of #216, P6), none if the game ends first (called away, not stuck; B2). The ✕ in the half second between the
  last piece and the party ends a finished game (`result` 1: all pieces in). Played well (#214): half the pieces dragged
  in himself. The piece the friend walked over is his own only when his drag alone would have snapped it in (near its
  place); tapped in, or nudged a little sideways into the walk's slack, it is the friend's (`tapIn`; a smear of 0.3 of a
  piece paid the star: the pre-push review of #216, P4). A game he needed a hint in never moves him up; leaving late (≥ 60 % in) is "tired" (a 3-day cap
  on that rung, skill.md); random drags cannot finish it (the snap needs a piece near its place) and their drops on the
  frame make the mistakes count far past E, so they never move him up (checked).
- **A small screen cuts it smaller** (the 44 px rule): the rung really played is the highest at or below the one picked
  that fits (a phone asked for 36, rung 11, plays 25 in an empty frame: rung 10), and the table scores that one (`T.rung`
  is set again at the first layout). Since the screen sets the top, that happens only on a game's first board, or after
  a turn to a smaller screen.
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
- Are the square pieces at rung 0 easy (only the picture tells), and does the empty frame with the small picture beside
  it read as "copy that" (#189)?
- Can he drag the knobbed pieces on the tablet, and is 40 % snapping generous enough (or too generous at 36)?
- Does the hint at 45 s come at the right moment, and does the walked piece read as help?
- A phone plays at most 5 × 5 (rung 10) on the table for games he plays alone.

## Not done (yet)
- The picture does not "come alive" (the issue's idea: the dinosaur hops out of the picture); the dinosaur at the table
  roars instead.
- A 6-piece size between 4 and 9 (skill.md's question 5).
