# Fossil dig (#170): the first lab version (28 Dec 2026)

**Status: in the games lab only** (`/?try=games`, the fourth picture at the table: sand with a skeleton in it). Built so
the owner can see whether it is fun ("I like the idea but I have to see it to see if it is fun", owner, 28 Dec 2026).
Code: `src/scenes/games/fossil.js` (one file: the skeleton drawing, the sand, the game). Test:
`tools/smoke-games-fossil.mjs` (`GAME=fossil node tools/smoke-games.mjs`).

## How it plays
- A game played *together* (`turns: false`): no turns, no winner. The board is a patch of sand in a wooden frame. Under
  it lies a dinosaur skeleton, side on, head to the right.
- **He smears the sand away.** Every pointer that moves digs a big soft round hole (about a fingertip and a half on a
  tablet; a wider touch, a palm, digs a wider hole, up to 1.8×). Several fingers and a whole hand all dig at once: there
  is no palm filter in this game, unlike the cards. A finger held still digs too, slowly. Sand puffs fly up, a soft
  "shhh" plays while he moves (the sandpit's `sand` sound, at most five times a second). It takes two or three rubs
  over a spot before the bone is clean (the sand fades; the darker rock under it shows).
- The dinosaur at the table watches where he digs (it looks at his finger every 1.3 s) and says "ooh" once a good third
  of the bones show.
- **At 70 % of the bone uncovered** (counted on the bone, not on the sand) the rest of the sand blows away, the skeleton
  glows, then the living dinosaur of that species hops in beside the skull (its portrait, `T.dinoPic`), a chime, and its
  name is said. The dinosaur at the table cheers; then the table's party for both (confetti from both sides, its cheer
  and hop, the star, capped as for every game), and the menu.
- **First hint:** 1.2 s into every dig the sand over the biggest buried part sparkles and wiggles once and the dinosaur
  peeks at it ("dig here").
- **Stuck** (the table's idle nudge, 20 s untouched): the same sparkle over the biggest *still buried* part, and the
  dinosaur at the table looks at it ("it sniffs at the right spot"). After 45 s untouched the table puts the game away,
  as for every game.
- Nothing can fail. A dig can be left with the ✕ at any time (nothing counts then).

## Which skeleton
- The first dig: the species of the dinosaur at the table. Then his other species in turn (never the same twice in a row).
- From the third dig on, sometimes a species he does not have yet (a hint of what hatches): 15 % + 8 % a level, at most
  45 %. Its portrait and name come at the end like his own.

## Difficulty (the record: `save.games.fossil = { n, level, last }`)
- `n` digs finished, `level = floor(n / 2)`, 0…4. A dig he leaves counts nothing.
- Each level: a bigger skeleton (72 % → 92 % of the patch's width; more bone to uncover), deeper sand (a darker, more
  orange colour from level 2, and each rub takes less: 0.27 → 0.16 per dab at the middle of the brush), and a slightly
  smaller brush (−5 % a level). Gentle on purpose: it is never hard, only a little longer.

## How the skeleton is drawn
Not a picture and not a 3-D render: it is drawn in 2-D from the species' own shape data (`SPECIES` in
`src/dino/species.js`), so every species gets its own skeleton and a new species gets one for free:
- the spine stations give a column of vertebrae (centra spaced evenly along the curve) with a spine on each, chevrons
  under the tail; ribs between the hips and the shoulders, hips and a shoulder blade;
- the limbs (`hind`, `fore`: joint, segment lengths and angles, scaled to the ground as build.js does) give long bones
  with knobbly ends, toes and claws, round stumps, hands with their claws (the Therizinosaurus' long claws show); the far
  legs are drawn a shade darker behind, a little swung;
- the skull is the head's profile (`head.st`, pitched as it is held) with an eye hole, a nostril, the mouth line, a big
  window in front of the eye and teeth for the meat-eaters;
- extras: frill (with two windows; the Styracosaurus' spikes), horns, crest, dome, fins, plates (two rows, the far one
  darker), tail spikes, armour studs and spikes, the club, the sail (as long spines). Feathers, plumes and fans are left
  out: soft parts do not fossilise.
- Painting: the bones are drawn white into a mask, then a dark outline, an ivory fill with speckles, a shaded lower edge
  and a lit upper edge. The patch's rock below has layers, pebbles and two little ammonites.
- On a tablet the board is tall: the patch is kept at most about square (centred on the table), and up to 40 % of the tail
  may run off the left edge so the rest is bigger.
- A sheet of all sixteen: `drawSkeleton(sp, W, H, box)` (exported); screenshots of the first version were in the lab
  session's scratchpad (`games-lab/fossil/sheet2.png`).

## Speed (a slow tablet)
- No pixel reads while digging. The bone pixels are sampled once on a coarse grid (about 700–1000 samples), bucketed by
  the brush size. Each dab lowers the sand over the samples it touches by exactly what it erases on the canvas
  (destination-out with alpha a multiplies the sand by 1 − a; the brush sprite's profile is the same function), and the
  uncovered share is counted four times a second, only after something was dug.
- The canvases are at most 1.1 M pixels (device pixels up to 2×). Building them (the skeleton's mask and its layers) is
  a one-off at the start of a dig.
- Puffs are a few DOM dots with a CSS animation (at most a handful a stroke), not a canvas redrawn every frame.

## What was cut (first version)
- The album page of fossils from the issue (no album work in the lab).
- A tutorial hand showing how to smear (the first sparkle is the only hint); "fades after a few games".
- The dinosaur running in from the park (the portrait hops in over the board instead).
- Sand that has depth (layers of different colours as he digs deeper).
- A real 3-D skeleton from the model's bones.

## For the owner's play test: what to look at
- Is smearing fun by itself, and is two or three rubs per spot right (not too fast, not tiresome)? The per-dab strength
  and the 70 % are the two knobs (`g.strength` in `build()`, `DONE`).
- Does he see the bones as "a skeleton of a dinosaur", and his own species in it (frill, plates, sail help; the
  long-tailed two-legged ones look alike)?
- Is the finish clear enough (the sand blows off, the glow, the dinosaur hops in and its name)? Long enough? It lasts
  about 5 s before the table's party.
- The skeleton size on a tablet (the patch is square on the tall board) and on a phone.
- Does a species he does not have yet make sense to him as "who will hatch"?

## Open questions
- Should a finished dig go into the album (a fossil page), as the issue suggests?
- Should the dinosaur at the table dig along (a paw that clears a patch now and then), or only watch and sniff?
- Level steps: two digs a level, four levels: enough growth?
