# Who is it? (the lab's merged shadow and fossil game, 28 Dec 2026)

**Status: in the games lab only** (`/?try=games`, the first picture at the table after memory and tic-tac-toe: a shadow
half behind a bush over three pictures). It **replaces "Whose shadow?" (#172) and the fossil dig (#170)**, after the
owner's play test 2 ("the shadow game is far too easy … they all look alike … the skeleton … needs better gameplay, like
guessing which of the 3 dinos it belongs to … maybe the shadow game and the skeleton game should merge": playtest-2.md).
Design: [pt2/who-is-it.md](pt2/who-is-it.md) (option A). Code: `src/scenes/games/whois.js` (the game),
`whois-deal.js` (pure: the deal, the look-alike tables, the ladder's skill spec, the rushing sign), `whois-pics.js` (the side views),
`fossil-draw.js` (the skeleton, the sand, the brush: moved out of the old fossil.js). Tests: `tools/smoke-games-whois.mjs`
(`GAME=whois node tools/smoke-games.mjs`) and `tools/whois-sim.mjs` (in `npm run check`). Old saves may still hold
`save.games.shadow` / `save.games.fossil`: left alone (harmless; the first game of who is it starts from their levels).
**Wave 2 (28 Dec 2026): on the table for games alone and the shared level rule** (below: "His level", "Layout").

## Why the shadow game was too easy (the cause)
The shadow card was **the same picture** as the coloured answer (the album portrait filled dark): he matched two identical
outlines, he did not recognise a dinosaur. Now **the clue is never one of the choices' pictures**: the choices are the
colour 3/4 portraits (front half, as on the memory cards); the clue is the **whole animal side on** (a new snapshot from
the same model, turned and not trimmed: `dinoSide()`), so he has to know the frill, the plates, the crest. And it is turned
round: one mystery, three colour pictures he knows (his own first, in their outfits), not one colour picture and four shadows.

## How it plays
- A game is **3 rounds** (4 from rung 10): quick clues and **digs**: one to all of the rounds are digs, at random rounds (play test 3: "the order seems fixed … this should be random … not just a random location also a random amount, sometimes 1/3 sometimes 2/3"; it was two quick clues, then the dig). The table's
  **shared row of rings** at the top of the board counts the rounds (`T.progress(found, rounds)`, the same row in every game
  alone; wave 1 had a row of its own with the found dinosaur's picture in its ring and a bone on the last: dropped for the
  one shared look).
- Each round: the friend at the table **calls**, and the mystery **answers from behind the clue, muffled**
  (`audio.voiceVia` with a low-pass): atmosphere, and a light hint (look-alikes share a voice preset).
- **The choices come only after looking:** a quick clue is looked at for 1.2 s, then the pictures pop in one by one
  (0.25 s apart). A picture can be picked as soon as it is there. For the table the look and the pop-in are **not his turn**
  (`T.busy`): his active time counts from the last picture, a tap during the look is a tap "while it was not his turn", and
  the first pick's reaction time is measured from the last picture (skill.js's signs of random tapping).
- **The right one:** it glows and bounces, the clue turns into the real thing (the shadow fills with colour, the bush slides
  away, the peeker comes all the way out, the close-up zooms out; all hop), a chime, its name, the friend cheers. The next
  round after 2.2 s; after the dig, the table's party for both.
- **"It's me!":** when the mystery is the friend's own kind it spins, hops and calls its own call.
- **A wrong one:** that dinosaur shakes its head hard (a big CSS shake) with a "no" in its own voice, its name is said, it
  dims and is out of this round; for 1.2 s nothing can be picked (a tap only wiggles; the others stop breathing); the clue
  gets a little easier (the bush slides aside, the peeker comes further out, the close-up zooms out, a mirrored shadow turns
  the right way; in the dig a sparkle and a pawful on the telling part); and the wrong one's own side shadow pops up small in
  the corner for 1.7 s ("that one has plates, this one has none"). The friend looks at the dimmed one, back at the clue, and
  tilts its head ("look again"): never a head shake at him. With 3 pictures he is always done in 3 taps (2 at the floor's
  2 pictures).
- **Stuck** (the table's hint ladder, #192, README "Hints": 20 s untouched, or 40 s of his time without a find): the right
  picture glows and wiggles and the friend looks at it; 15 s later it peeks at it; 20 s later its footprints walk there;
  25 s later it picks it with him (its footprint on it: a helped round). In the dig before the pictures each rung is the
  telling part's sand sparkling and a big pawful there, and the last one digs it open and the pictures come (the gate is a
  step: the ladder starts again for the pictures). 2½ minutes untouched (45 s until play test 3): the table puts the game
  away, as for every game.

## The clues (data: `deal()` returns `[{ kind, target, choices, ob, key }]`)
| Kind | What he sees | Easier after a wrong pick |
| --- | --- | --- |
| `shadow` | the whole animal side on, dark, standing on the grass in a sunny frame | (its own shadow beside it) |
| `mirror` | the same, head to the left | turns the right way |
| `baby` | a baby's shadow (stage 0: big head, short legs, the same horns and plates) | – |
| `bush` | a shadow with a painted bush in front: light (rungs 4–8) over the part farthest from the telling one; heavy (9+) up to the telling part, a little over it, and either side of it; bigger at the top rung | the bush slides aside |
| `peek` / `peekTail` | the dinosaur in the shade behind a rock (grey, shaded: colour would give it away), sliding out head first (rungs 6–8) or tail first (9+: the telling part comes last) | it comes 20 % further out |
| `close` | a close-up of the telling part only (2.5×) | zooms out |
| `dig` | the skeleton under sand (below) | a sparkle and a pawful on the telling part |
A sheet of all 16 side views, shadows and baby shadows was checked before building (lab session scratchpad,
`games-lab/pt2/whois/sheet-side.png`): **every species reads side on** (frill, horns, plates, club, crest, dome, sail,
long neck, the Therizinosaurus' claws; T. rex and Allosaurus differ by the brow horns; the far legs hide, nothing else).
None was dropped. The clue pictures are rendered at 320 px (the icons' renderer is resized for it and back) and cropped to
the animal, so a long one is a wide picture; the bones' places in the picture (head, neck, chest, hips, tail tip) are
projected with the snapshot's camera and kept with it, for the bush, the close-up and the peek.

## The dig (one to all rounds, at random rounds since play test 3)
- A patch of sand in a wooden frame over a 2-D skeleton (drawing below). He smears with a finger, several fingers or a
  whole hand (no palm filter in the patch; the pictures keep the table's). A finger held still digs slowly too.
- Three (four) **waiting slots** sit beside or under the patch from the start (so the patch never resizes) and **fill with
  light while he digs**: the gate made visible, no numbers. The pictures pop into them when **35 % of the bone and 40 % of
  the telling part** show, or 55 % of the bone in any case. The first sparkle ("dig here", at 1.2 s) is on the telling part.
- He can keep digging after the pictures came; nothing is decided for him. The sand blows away only on the right pick:
  the bones glow, the living dinosaur hops in by the patch's edge (the skeleton may be turned), its name, a cheer.
- **The friend digs along:** every 4.5–6 s while he digs (only then, and only before the pictures came) its paw scoops a
  patch near the telling part (a sniff, a scratch); stuck, one big pawful right on it.
- The effort stays the same at every level (the old level ladder made the dig longer, not harder): the same brush, the same
  sand (0.21 a dab at the brush's middle: three or four rubs a spot; the fossil dig had 0.27 to 70 %). Measured with random
  finger strokes a third of the patch long (lab scratchpad `whois-tools/digtime.mjs`): 13–19 strokes to the pictures on a
  tablet and a phone, so about 15–25 s of digging, and the round with the pick and the 4 s finale about 25–35 s. Not yet
  timed with a real child. Harder levels make it a question of looking: tilted (±8°, ±15°, ±35°), 15 % then 25 % then
  35 % of the bones missing ("an old broken fossil"; never the skull's outline; of the telling part at most a third as
  much), **on its back** with the legs up, or a **boulder** over a part that does not tell (it cannot be dug: its bones are
  not counted). From rung 2 (#189) **anywhere in the patch** (its middle up to 12 % of the patch off centre, 85–100 % of
  the size, never out of the patch: `whois.js` `digArgs`) and **either way round** (head left or right: the same bones
  turned about the box's middle, `fossil-draw.js` `drawSkeleton({ mirror })`); from rung 7 a **kid's skeleton**, from 12 a
  **baby's** (`skeleton(sp, stage)`: the body's own shape at that age, `species.js` `applyAge`, as the 3-D bodies grow: a
  bigger skull, a shorter neck and tail, thicker bones). At rung 0 the dig is whole, upright and in the middle.
- The choices of a dig are dealt **a rung easier** (a skeleton has no body outline; the plain two-legged ones look alike):
  each rung names the rung whose pictures its dig deals (`dig.choices`; the first ladder's "one level easier", kept for its
  rungs where they went).

## The ladder (whois-deal.js `LEVELS`; one new difficulty per step; 15 rungs since #189)
From a 3-year-old's first game to a grown-up's (notes/games/pt3/levels.md 3.1). The first ladder's 7 rungs (0–6) are rungs
1, 3, 5, 6, 9, 10 and 11, each as it was but for the new knobs below it (`OLD_TO_NEW`; a record of the first ladder keeps
its difficulty: dino/skill.js `clean`).
| Rung | Pictures | Look-alikes | Quick clues | Dig (its pictures: the rung's in brackets) |
| --- | --- | --- | --- | --- |
| 0 | **2** | none (far apart) | full shadow | whole, upright, in the middle (0) |
| 1 (first 0) | 3 | none (all three from different families) | full shadow | tilt ±8° (1) |
| 2 | 3 | none | full shadow | ±8°, **anywhere in the patch, either way round** (1) |
| 3 (first 1) | 3 | one near | full shadow | ±15° (1) |
| 4 | 3 | one near | **a light bush** (first), shadow | ±15° (1) |
| 5 (first 2) | 3 | one near | a light bush, shadow | ±12°, 15 % missing (3) |
| 6 (first 3) | 3 | one near | a baby's shadow, peek head first, mirrored, a light bush | ±35° (5) |
| 7 | 3 | one near | as 6 | ±35°, **a kid's skeleton** (5) |
| 8 | 3 | **two near** | as 6 | as 7 (5) |
| 9 (first 4) | 3 | two near (a whole family where it has three) | a close-up, peek tail first, a heavy bush (either side), a baby | on its back or a boulder; 25 % missing (6) |
| 10 (first 5) | 4 (4 rounds) | the family + a far one | as 9, mirrored too | as 9 (9) |
| 11 (first 6) | 4 (4 rounds) | a **close** pair (T. rex–Allosaurus, Velociraptor–Dilophosaurus, Corythosaurus–Pachycephalosaurus, Allosaurus–Dilophosaurus, Iguanodon–Pachycephalosaurus) | as 10, but never a heavy cover with a close pair | as 9 (10) |
| 12 | 4 (4 rounds) | as 11 | as 10 | **a baby's skeleton**, 35 % missing (10) |
| 13 | **5** (4 rounds) | **up to three**: both close ones where the mystery has two (Allosaurus, Dilophosaurus, Pachycephalosaurus), else its family | as 10 | as 12 (11) |
| 14 | **6** (4 rounds) | as 13 | as 10, **bigger bushes** (60 %) | as 12 (13) |
Every rung of the first ladder plays as it did (`tools/whois-sim.mjs` compares them knob by knob). 5 and 6 pictures lie in
a column of two or three beside the clue, or in two rows of three under it on an upright phone (`arrange`; at least 79 px
on a phone, 111 on an upright tablet: `whois-sim.mjs`).
Families: long necks, horned faces, armour, big meat-eaters, crests (with Iguanodon), small two-legged ones, the dome.
The telling part per species (`KEY`): head, neck (long necks), back (Stegosaurus, Spinosaurus), tail (Ankylosaurus), arms
(Therizinosaurus, Iguanodon); the Velociraptor's head (the design said its sickle claw: only ~15 bone samples in the dig and a few pixels in a shadow). In the skeleton every drawing command carries its part, so the gate,
the missing bones and the boulder use it exactly; on a side view it is the projected bone.
The mystery is one of his own kinds in about half the rounds; never the same kind twice in a game; the last game's
targets are not dealt first. Never the same clue kind twice in a row where the level has two (rungs 0–3 have only the
shadow); the level's newest kind comes first. A dig's choices are dealt a rung easier, so a dig on rung 10 has 3
pictures, not 4, and one on rung 14 has 5.
The side views' part places (the close-up's zoom, the hand at a part) are kept per look only from a render that worked: a
failed one (a lost context, an empty or stale picture) uses its own for that picture and keeps none (#183,
`tools/sim/whois-pics.test.mjs`).

## His level: the shared rule (src/dino/skill.js; wave 2, 28 Dec 2026)
The rungs are the ladder above (0–14); which rung he plays is the table's: `skill.pick` before the game (`T.rung`, kept in
`save.games.lv.whois`; one rung up from the last game, two or three after clean fast games (the gallop, #189 step 5); now
and then one up to explore), `skill.adapt` after
it or after he leaves. The game reports, and the table measures the rest (README "His level and signals"):
- `T.right()` a found one (the friend's pick at the ladder's last rung only `T.stepped()`: the ladder ends and the
  progress clock starts again, but it is not his right answer, as in spot the difference and the song: #210),
  `T.wrong()` every wrong pick (a tap on a dimmed one only wiggles: not counted), `T.hint('nudge', picture)` when the
  friend acts the mystery out, `T.progress(found, rounds)`. The act-out is a hint for a pause (#216, `pt2/skill.md` 2.5),
  and comes at twice a round's look (`HESITATE` = PAUSE_X × `SKILL.pause`: 3 + 1.5 × pictures, so 15 s with 3 pictures,
  18 s with 4; 12 s with the floor's 2, 21 and 24 s with 5 and 6, #189; owner, #219 2b; until then 8 s, 12 s from level 3, and free below the pause): his look is that long, so it
  counts. If he touched the table meanwhile it waits for his next pick: the right one took it (a hint, the review of #216
  B1), a wrong one drops it, and so does the friend's pick (the tests' review of #216, D: else it counted at his next
  long look). A pat on the friend neither counts nor drops it (#215). A child who looks 12 s (16 s with 4 pictures) and
  picks the right one never sees it (both checked). The table's hint ladder counts each of its rungs as a hint (so a helped round never moves him
  up), and a game the friend's pick helped finish never moves him up: down when he was stuck at its pick or at the end,
  else nothing (#211 1c, #219 1b).
- The skill spec (`whois-deal.js` `SKILL`): expected active seconds `rounds × (3 + 1.5 × pictures) + 20` (the dig's digging
  is active; 38 s at rung 0, 42.5 s at rung 1, 56 s at rung 10, 68 s at rung 14); mistakes allowed 2 for 3 rounds, 3 for 4
  (about one wrong round in three is his level; 3 with 5 and 6 pictures too); **chance `2/(pictures + 1)`**: a blind tapper
  never taps a dimmed one twice, so with 3 pictures he is right on half his picks, not a third (1/n is the first pick only;
  with 1/3 the "right at chance" sign would catch a random tapper in 37 % of games, with 1/2 in 63 %); 2/3 with 2.
  `start(save.games)`: the first rung of an old lab save, the higher of wave 1's own level, whose shadow's level and
  `floor(fossil digs / 2) − 1`, on the first ladder, mapped onto this one (only when there is no record yet; a save with
  none starts at the floor). `v: 2`, `OLD_TO_NEW`: a record of the first ladder is mapped when the table reads it.
- **The dig's sand is never taps** (`data-smear` on the patch: the table skips its touches): smearing is the game, and quick
  dabs would otherwise look like the "more than 3 taps a second" sign.
- **The rushing rule stays, as a sign** (`skill.signs`: the table adds a game's own signs to randomTapping's "two of"): a
  rushed round (a wrong first pick within 0.7 s of the pictures), or a fast first pick within 6 rounds of a rushed one
  (`calm`, kept in `save.games.whois`), is the sign `rush`; two rushed rounds in one game are two signs (random on their
  own: he did not look, twice). With the table's "median first pick under 0.6 s", a fast random tapper is caught; a child
  who knows them all and taps at once, never wrongly, is not (fast alone is one sign). The game's own answer to rushing is
  unchanged: the next look is 0.5 s longer (up to 1.8 s more) and the pictures then come one at a time with their names.
- A game tapped at random still ends in the party, but pays no star and never moves him up (the table's rule, #180).
  **Played well** (#214, `SKILL.well`): at most 2 wrong picks in 3 rounds, 3 in 4 (the mistakes allowed); more, the
  party, no star, never up. At the floor's 2 pictures (#189) a blind pick is right half the time, so 1 wrong pick, and no
  rushed round (a wrong pick the moment the pictures came): a slow random picker is paid in half his games there (37 % at
  the first ladder's floor of 3), a fast one in 19 % (18 % before). A slow random picker stays within it in about 37 % of games (3 pictures, 3 rounds) and 14 %
  (4 and 4): luck this game cannot tell from a good look. So a game with **any wrong pick never moves him up**
  (`SKILL.adjust` sets `noUp`; the pre-push review of #216, P5: a slow random picker moved up in 6 of 24 games, one wrong
  pick +0.38); the star stays as above. Ten games in a row of a slow random picker from a new record: only a game with
  every first pick right moves him up, and he stays under rung 2 (`tools/sim/whois-rules.test.mjs`; its picker has its own
  mulberry32: a minstd stream fell on the right picture 12 rounds in 13 for one park, learnings.md).
- Leaving: the table's rule (`skill.js` `ending`, #216). Within 10 s or fewer than two picks: the wrong game, nothing.
  Left within 30 s of a hint that counted (the act-out, the nudge) with no right pick after it, three wrong picks, or
  the ✕ within 10 s of a wrong pick with no right one since (he gave up on it: `skill.js` gaveUp, QUIT), past the first
  10 s and his second pick, with more wrong picks than the game allows for the rounds done and the one he is on (E × min(1, progress + 1/rounds),
  `mistakes`; one slip after his first right pick is within it, the review of 858cfa6), or
  when his last who is it today at that rung ended the same way (one slip is tired, two in a row too hard): too hard (down).
  Left late (2 of 3 rounds found), not struggling: tired, nothing moves but this rung is kept as a cap for a few days;
  earlier, not struggling: bored, nothing moves. Put away untouched or the night: called away, nothing.
- `save.games.whois` keeps only `{ played, calm, last }` (and wave 1's `level`, read once for the first rung: on the first
  ladder, so kept at most 6).
- `tools/whois-sim.mjs` (in `npm run check`, under a second) plays 300 runs × 30 games (3 a day) per simulated child through
  skill.js's pick/adapt/randomTapping with the game's real deal, spec and rushing sign, modelling the table's signals (the
  look busy, each pick a tap, the reaction from the last picture, the dig no taps). Measured 28 Dec 2026: a quiet random
  tapper (one tap 0.2–1 s after the pictures) never climbs (90th percentile rung 0) and gets a star in 21 % of games (two
  signs in four games of five); a masher (taps during the looks too) 0 stars; a slow random tapper stays at rung 0 (he is
  not caught as random: slow and one tap at a time; his many wrong picks keep him down); a body-plan child is right first
  time on rung 0 and at 38–53 % from rung 1 and settles at rung 1–2; a detail child and a quick child (never wrong) climb to
  6 with all their stars; a child at 85 % on rung 0 and 6 points less a rung settles at rung 2 (median; 3 for one in ten).
  On the 15 rungs (#189, 30 Dec 2026; the sim now applies the game's adjust and played well, as the table does): the fast
  random tapper rung 0 (one in ten reaches 1), stars 19 %; the masher 0; the slow random tapper rung 0, stars 50 %; the
  body-plan child right first time on rungs 0–2, 45–53 % from rung 3, settles at rung 5 (= the first ladder's 2, as
  before); the detail child (a grown-up) reaches rung 14 by his 18th game (median; 20th for one in ten), the quick child
  by his 15th; the 85 %-less-6-a-rung child settles at rung 2 (3 for one in ten).
- Wave 1's own rule (scored rounds, up after a clean game, down on a low average, the quit counts) is gone; its lesson stays
  in learnings.md (a rule that skips rushed wrong picks but counts fast right ones rewards random fast tapping).

## The friend's job
1. It calls at the start of every round; the mystery answers, muffled.
2. **Charades:** after twice a round's look without a pick once the pictures are all there (15 s with 3 pictures, 18 s
   with 4; #219: until then 8 s, 12 s from level 3), once a round, on its own (a tap on it is a pat: item 4), it acts out
   the mystery's family: big meat-eaters `roar`; horned faces `huff` (a stamp and a shake); long necks `stretch` (new: the
   head up high, a slow sway); armour `swish` (new: the tail up, swinging side to side; at the table the body swings a
   quarter as far and the tail sweeps on its own, so a long neck's head stays in its column: #200, playtest-3.md); crests a honk (`ooh` and its call);
   the dome `bonk`; the small two-legged ones two `hop`s; Therizinosaurus `wave` (the long claws). At rungs 0–2 that gives it
   away (he waited 12–15 s); later it narrows three to two; from rung 9 it says only "a crested one". The two new emotes are one
   delimited block in `src/dino/emotes.js`.
3. It digs along in the dig, looks where he should look after a wrong pick, cheers the right one, "it's me!".
4. A tap on the friend is a pat, as in every game: the table's giggle (`tapScene`), never a hint. It used to mean "help
   me" (the game's `tapDino(T)` hook acted the mystery out and counted a hint), so a child who patted his dinosaur never
   levelled up. The owner (30 Dec 2026, #215): "Patting the dino should not give a hint. A 3 year old will not understand
   it … because we will want to pet the dino during the game." His help comes unasked: the act-out when he hesitates
   (15 s, 18 s with 4 pictures: #219), then the table's hint ladder. A light-bulb button for help is the owner's fallback, only if a play test shows
   he waits too long. A pat during the act-out waits for it to end (`charade()` holds the table's `waveT` 2.3 s): the
   giggle used to cut his clue short while it still counted as a hint (review of #181).

5. **The first rounds** (#191, the first-game lesson, in his own park only: `T.teach`): while the coach's `gWhois` is
   unlearned, in the first round of a game, 5 s after the pictures are all in (`TEACH_AT`) and before he taps one, the
   friend looks at the right picture (2.5 s, then back at him), the picture wiggles, and the coach's hand taps it, again
   while he looks; never while the table's hint ladder is on, never in round 2. His tap ends it (any picture: the tap is
   what it teaches), and it is not a hint (#211); but the right picture after the lesson's look (`c.taught`) showed him
   the answer, so that game holds his level (`Table.shown` → `noUp`; `notes/games/pt3/release.md`, "Section 3 as
   built"). A finished game counts (`lesson: 'gWhois'`; a game he leaves does not), learned after two. Checked:
   `tools/sim/games-lessons.test.mjs`.

## Layout
The game lays itself out in the board rect the table gives (`layout(T, w, h)`): on the table for games alone that is the
wide board from the friend's narrow column to the ✕ and the full-screen button, below the shared row of rings (the table
keeps both buttons clear). The clue frame big, the pictures in a row under it or a column (or two, for 4) beside it,
whichever gives the bigger clue and pictures (the dig weighs the patch more); pictures at most 200 px. The frame's aspect
stays between 1.05 and 2.4 (the patch 1.15–2.3). Checked (smoke step, a quick round with 3 pictures and a dig with 4):
a 844×390 phone (a column beside the clue: pictures 105 px, 76 px with 4 in two columns; the clue 449 × 336 of a 575 × 336
board), a 1180×820 tablet (a row under it: 200 px, 166 with 4; the clue 730 × 501) and the tablet upright, 820×1180 (the
friend in a band on top; a row: 200 px, 173 with 4, under a clue 761 × 529, the board's width). The clue takes 69–83 % of
the board. Screenshots of a whole game on each: the lab scratchpad
`games-lab/pt2/whois-w2/`.

## How the skeleton is drawn (fossil-draw.js, unchanged from the fossil dig)
Not a picture and not a 3-D render: it is drawn in 2-D from the species' own shape data (`SPECIES` in
`src/dino/species.js`), so every species gets its own skeleton and a new species gets one for free:
- the spine stations give a column of vertebrae (centra spaced evenly along the curve) with a spine on each, chevrons
  under the tail; ribs between the hips and the shoulders, hips and a shoulder blade;
- the limbs (`hind`, `fore`: joint, segment lengths and angles, scaled to the ground as build.js does) give long bones
  with knobbly ends, toes and claws, round stumps, hands with their claws; the far legs a shade darker behind;
- the skull is the head's profile (`head.st`, pitched as it is held) with an eye hole, a nostril, the mouth line, a big
  window in front of the eye and teeth for the meat-eaters;
- extras: frill (with two windows; the Styracosaurus' spikes), horns, crest, dome, fins, plates (two rows), tail spikes,
  armour studs and spikes, the club, the sail (as long spines). Feathers, plumes and fans are left out.
- Painting: the bones are drawn white into a mask, then a dark outline, an ivory fill with speckles, a shaded lower edge
  and a lit upper edge. The rock bed has layers, pebbles and two little ammonites.
- New for who is it: every command carries its `part`; `drawSkeleton(sp, W, H, box, { tilt, upside, crop, drop, key,
  keepKey, rnd })` fits the turned bones (any tilt), lies it on its back, leaves bones out, and draws the key part into a
  mask of its own; it returns the parts' centres (for the sparkle and the boulder).
- On a tall patch up to 40 % of the tail may run off the left edge so the rest is bigger.

## Speed (a slow tablet)
- No pixel reads while digging: the bone pixels are sampled once on a coarse grid (about 500–2000 samples, and which are
  the telling part), bucketed by the brush size; each dab lowers the sand over the samples it touches by exactly what it
  erases on the canvas; the uncovered share is counted four times a second, only after something was dug.
- The canvases are at most 1.1 M pixels. A side-view snapshot costs ~50–100 ms in software WebGL: the next round's
  pictures are drawn while the found one shines.

## For the owner's play test 2b (questions)
- One game with the dig as the last round, or two games on one engine (the round kinds are data: two menu entries with a
  kind filter would do it)?
- The wrong one's own shadow in the corner after a wrong pick: a help, or too much?
- The friend acting out on its own after 8 s and on a tap: both, or only on a tap? (Answered: on its own only, a tap is a
  pat, #215; at twice a round's look, #219.)
- "On its back, legs up" in the dig (level 4+): funny or confusing?
- The peek is grey in the shade (colour would match the pictures' colours): does it read as "hiding"?
- Is 3 rounds the right length (about 1.5 minutes with the dig)?

## Learned while building
- The game's own classes need their own names (`found`, not `right`): `#hud[data-mode="table"] .right > :not(.xbtn)`
  hides the children of any `.right` inside the HUD while the table is open (from whose shadow).
- A level rule that skips rushed wrong picks but counts fast right ones rewards random fast tapping (wave 1's own rule;
  learnings.md): judge a rule with simulated children before trusting it.
- Wave 2: a game's look before the answers must be "not his turn" for the table (`T.busy`), or every reaction time includes
  the look and the "too fast to look" sign can never fire; and "what a blind tap hits" depends on the game's rules (a
  dimmed choice cannot be picked again: 2/(n + 1), not 1/n).
- A test state that rounds a remaining time (`locked: 0.004 → 0`) lets a test tap one frame too early and hit the lock:
  report "still holding" as at least 0.01.
