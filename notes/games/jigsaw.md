# Jigsaw (#174): the first lab version (28 Dec 2026)

**Status: a lab game, only at the games table in a test slot (`/?try=games`).** Code: `src/scenes/games/jigsaw.js`;
smoke steps: `tools/smoke-games-jigsaw.mjs` (`GAME=jigsaw node tools/smoke-games.mjs`).

## How it plays
- Played *together* (`turns: false`): he puzzles, the dinosaur at the table watches each piece he picks up, says "ooh"
  or giggles at each one that goes in, and roars at the end. No loser, nothing to fail.
- The picture is **the dinosaur at the table**: its portrait (`T.dinoPic`), drawn big on sky (a sun, two clouds) and a
  grassy hill with a few flowers. Square pieces: **4, 9, 16, 25, 36** (2 × 2 … 6 × 6, the owner's steps).
- The frame shows the whole picture faintly (30 %, a little grey) with thin lines between the spots, so at three he can
  match what he sees. The pieces lie scattered beside the frame (a wide board, a phone) or below it (a tablet, where the
  board is tall), each a little tilted, on top of each other a bit when there are many.
- **Dragging:** pointer down, move, up, with pointer capture (the piece follows the finger even past the board's edge).
  One finger at a time: while a piece is dragged, a second finger (a whole hand) is ignored and cannot break the drag.
  The piece he holds comes to the top, straightens and lifts a little.
- **Snap:** dropped within 40 % of a piece from its place, it slides in, pops and sings a note (one higher for each piece),
  and stays (it cannot be picked up again). Dropped anywhere else it just stays where he left it (a soft plop): no
  buzzer, no sliding back.
- **Done:** the frame turns gold and pulses, the pieces shine, a chime, the dinosaur's name is said (as memory says it),
  the table's party (confetti from both sides, the dinosaur cheers and hops), then the dinosaur roars.
- **Idle** (the table's 20 s): the frame's spot for one loose piece glows, and that piece wiggles twice; the dinosaur
  peeks at it. The 45 s sweep puts the game away as for any game.

## Difficulty
- `save.games.jigsaw = { level, left, done }`: level is the pieces per side, 2 … 6, starting at 2.
- A finished puzzle: one step up, from the size that was actually played (see the phone cap).
- It cannot be failed, so there is no step down for "losing"; but **left in the middle twice at a size** (the ✕, the
  idle sweep, night), one step down (`left` counts it, and starts again at every change).

## Small screens: the 44 px rule
- A piece is never smaller than **44 px** (MIN_PIECE): the board cuts fewer pieces when the frame is too small for the
  level's size. The frame takes about half of the board (the pile needs about the frame's area again).
- Measured: a phone in landscape (844 × 390) has a frame of about 230 px, so **at most 5 × 5** (46 px pieces); a tablet
  (1180 × 820) about 410 px, so 6 × 6 gives 68 px pieces; 2 × 2 on a tablet: 204 px pieces.
- The size is chosen once, when the puzzle starts (turning the screen in the middle keeps the pieces and scatters the
  loose ones again).

## Cut from this first version
- Plain square pieces, no jigsaw knobs (knobs would need a mask per piece; squares are easier for three anyway).
- The picture is the 192 px portrait scaled up (the icon renderer is 192 px), so it is a little soft on a tablet; a
  bigger render or a nicer pose (the issue's idea) is for later.
- The picture does not "come alive" (the issue's idea: the dinosaur hops out of the picture); the dinosaur at the table
  roars instead.
- A dropped piece does not slide back to the pile; it stays where he dropped it (the brief allowed either).

## What to look at in the play test
- Is the faint picture in the frame too strong (no puzzle left) or too weak at 4 pieces?
- Can he drag on the tablet, and is 40 % snapping generous enough (or too generous at 36 pieces)?
- Does he understand the start without a tutorial (nothing shows him to drag; the idle hint only comes after 20 s)?
- Is a piece that cannot be picked up again once in its place fine (it cannot be put wrong, so it should be)?
- Overlapping pieces in the pile at 25 and 36: does he find the hidden ones?

## Open questions
- His own other dinosaurs as pictures (now always the one at the table), or a new one each time?
- Should the level go one step up only after two finished puzzles at a size (now after one)?
