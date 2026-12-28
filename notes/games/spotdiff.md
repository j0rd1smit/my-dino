# Spot the difference (#171, the owner's own idea): the lab's first version (28 Dec 2026)

A game at the games table, only in the lab (`/?try=games`, the fifth picture: two little parks, a hat in one). Played
**together** (`turns: false`): he looks, the dinosaur at the table cheers each find and helps when he is stuck; the end
is the table's party for both. Code: `src/scenes/games/spotdiff.js` (the scene and its differences come from the pure
`deal()` there); test: `tools/smoke-games-spotdiff.mjs`.

## How it plays
- **Two pictures** of a little park, drawn flat on canvases (not the 3-D park): sky, hills, grass, the sun, a cloud, one or
  two trees (or a rock), three dinosaurs (his own kinds first, their portraits `T.dinoPic`), an egg, four flowers. Seeded
  from the game's random, so every game is a new park.
- **Where they go:** side by side when the board is wide (a phone in landscape: each picture half the board, tall and
  narrow, the park in 2 × 3 cells), one above the other when the board is tall (a tablet: wide pictures, 3 × 2 cells).
  The things of one row lean the other way from the row behind, so fewer hide behind each other.
- **A difference** is tapped in EITHER picture, anywhere in a generous circle round it (at least 64 px across; bigger
  things get bigger circles, about 1.2 × their size). A gold ring sparkles round it in both pictures and stays, a chime,
  the dinosaur cheers (a hop for every other find), a star fills in the row of rings above the pictures (how many are
  left, without numbers). Tapped again: its ring bumps, nothing counts twice.
- **A tap on nothing:** a tiny white puff where he tapped. No sound, nothing lost.
- **Stuck** (20 s untouched, the table's nudge): the place of the next difference glows softly in both pictures and the
  dinosaur looks at it. 45 s: the table puts the game away, as for every game.
- All found: 1.4 s later the table's party (confetti from both sides, the dinosaur cheers, a star, capped as always).

## The kinds of difference
- Big: a whole thing missing in one picture (a tree, a dinosaur, the egg, the rock, the sun); a party hat on a dinosaur
  (on the top of its head: the highest opaque pixel of the portrait's right part); another colour (a tree turns orange,
  the egg blue, the rock purple).
- Small: a flower missing or another colour; the cloud missing; a dinosaur facing the other way.
- A game picks a different kind of change for each difference while there are kinds left (so level 0 is usually one
  missing thing, one hat, one colour), never two changes on one thing; which picture holds the change is random.

## Difficulty (the record `save.games.spotdiff = { level, played }`)
| Level | Differences | Of which small |
| --- | --- | --- |
| 0 | 3 | 0 |
| 1 | 4 | 0 |
| 2 | 4 | 2 |
| 3 | 5 | 3 |

All found without the dinosaur's help and with at most twice as many taps on nothing as differences: a level up. Helped
two or more times: a level down. A game he walks away from changes nothing.

## Cut / not done
- The real 3-D park rendered twice (the issue's idea): this version draws a simple flat scene instead.
- No tutorial hand; no voice (nothing to say: the finds are a chime and a cheer). The dinosaur does not walk to the
  difference and sniff (the issue's idea): the place glows and it looks at it.
- No smaller-sized things as a difficulty step (the things keep their sizes; small differences are small things).

## For the owner's play test
- On a phone the two pictures are tall and narrow (about 194 × 333 px each); the park is crowded there, and a thing at
  the back can be half hidden behind one in front. Is that fine, or should a phone stack two wide, low pictures instead?
- Are 3 big differences the right start, and is the level step (no help) right? A toddler who taps everywhere finds them
  by chance (the circles are generous); taps on nothing only stop a level up, they never cost anything.
- The hat: does it sit on the head for every kind (it is placed by a pixel scan of the portrait)?
- Should the found ones show a picture-specific reward (the thing jumps, the dinosaur in the picture waves)?
