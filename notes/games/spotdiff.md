# Spot the difference (#171, the owner's own idea)

A game at the games table, only in the lab (`/?try=games`, the picture with two little parks, a hat in one). Played
**together** (`turns: false`, a game alone: no opponent on the screen): he looks, the dinosaur at the table cheers each
find and helps when he is stuck; the end is the table's party for both. Code: `src/scenes/games/spotdiff.js` (the game)
and `src/scenes/games/spotdiff-pic.js` (the paintings and their differences: `deal`, `prepare`, `draw`, `spot`); its rules
are node tests: `tools/sim/spotdiff-table.test.mjs` (and `spotdiff-sleep`, `spotdiff-render`); what needs a page: `tools/smoke-games-spotdiff.mjs`.

**Play test 2** (owner, 28 Dec 2026): "the found circle can obscure other small things that still need to be found (a
small flower)" (fixed: 71ef0c4, the ring is tight round the thing, a tap goes to one still to find first); "the
diversity in the differences is too small; far more diversity in the paintings, not always the same paintings, else it
becomes boring; keep him engaged" (wave 2, below).

## How it plays
- **Two paintings**, drawn flat on canvases (not the 3-D park): side by side or one above the other, whichever gives the
  bigger pictures (a phone: side by side, about 283 × 335 px each; a tablet: one above the other, about 598 × 352). A
  painting works at any shape from 1.3 high : 1 to 1.7 wide : 1 (wider was mostly empty ground) (its things keep their size, which goes with the short
  side, and spread out).
- **A difference** is tapped in EITHER picture, anywhere in a generous circle round what changes (at least 0.13 of the
  short side and 32 px: 64 px across on the smallest phone; on the grown-up rungs above the old top a little smaller,
  0.9 to 0.75 of that, never under the 32 px, #194). A gold ring sparkles round it in both pictures and stays,
  a chime, the dinosaur cheers (a hop for every other find), a ring fills in the table's one row at the top (how many
  are left, without numbers; the game's own row of stars is gone). Tapped again: its ring bumps, nothing counts twice.
- **A tap on nothing:** a tiny white puff where he tapped. No sound, nothing lost; counted for his level (`T.wrong()`).
- **The calm-down** (#194; the play-test-3 review S1's "after 3 misses in 2 s, the pictures blink closed for a breath,
  as a playful pause and not a punishment"): three puffs within 2 s, each at a new spot (`newSpots`: a run of taps within
  48 px of its middle is one spot, so a child patting the place he is sure of does not set it off; a finger smeared fast
  over the picture, 3–4 taps a second or more, does), none of them before a find among them, his or the friend's (no
  rest straight after a find: the review of 30 Dec 2026 saw the lids cut the friend's cheer), and the pictures rest for 0.9 s of game time: soft cream lids close over both from
  top and bottom in 0.5 s and stay (CSS `sdpic.rest`), then open in 0.5 s once the rest is over and he may tap again
  (`sdpic.wake`: the lids follow the game's clock, so on a slow tablet they never look open while a tap still does
  nothing; the picture's breath, down to 97 % and back, is over within the rest, so a tap that counts never lands on a
  scaled picture), and the friend breathes with them (the silent `breathe` emote: a slow
  crouch, eyes half shut, a little puff of air). No sound, nothing scolds, nothing counts as a mistake. Meanwhile a tap
  does nothing but the table's soft boop (as while the friend's footprint is on its way) and is not his turn (`T.busy`:
  such taps feed the table's "early" sign); it is logged (`o: 'rest'`) but is no try: a toddler who sees nothing happen
  taps again, and the game's own pause must not cost him his star (the review: 2 such taps at the floor did). It never stacks: only puffs after the
  last rest count towards the next, which comes 3 s after the last ended at the earliest (`COOL`); it never comes while
  the friend's step is on its way, after the game is over, or before a find of his (it starts only on a puff). Measured
  in node: random taps at 1–3 a second rest 3–6 times a game on rungs 0–2 (half a minute) and 15–18 times at the top
  (one to two minutes); a child who looks (calm, a patter, a guesser, and a child who looks at every rung) never.
- **The first time shows how** (#196, the play-test-3 review S3: nothing told a first-timer to tap where they differ):
  until he has found two (the coach's skill `spot`, `save.learn.spot`, as who is it's dig and the song's first stone),
  after 5 s of looking without a find (a game's own clock: `g.look`, from the start or his last find, only while it is
  his to play) the pointing hand taps on the middle of the easiest difference still to find (its kind, then the biggest
  circle), in the picture that shows the thing (a missing one: the other picture), and the dinosaur looks at it. Again
  8, 12, 16 and 24 s after it ends while he waits; it goes when he taps a picture (`coach.hide('spot')`), and every find
  counts towards learning it (`coach.done('spot')`), shown or not: a child who finds them himself never sees it. It is
  never a hint for his level (owner, #211 2b: it teaches the game; `spotdiff.js` and `spotdiff-table.test.mjs`; before
  that it counted as help, `T.hint('nudge')`, which this note said until #191's phase 2). Nothing points while
  something covers the spot. (#191: when spot the difference comes in a gift box later, the menu's one hand on its
  picture is `spot`'s: none once learned.)
- **Stuck:** 20 s untouched (the table's nudge) or 35 s of looking without a find (`skill.stuck`): the place of the next
  difference glows softly in both pictures and the dinosaur looks at it (a hint: that game does not move his level up).
  2½ minutes untouched: the table puts the game away (45 s until play test 3).
- All found: 1.4 s later the table's party (confetti, the dinosaur cheers, a star, capped as always; none for a game
  tapped at random).

## The paintings (spotdiff-pic.js, wave 2 of play test 2)
Every game a new one, from a seeded recipe; the record keeps the last ten (`save.games.spotdiff.pics`) and none of them
comes back, nor the last one's place. The place is chosen first, evenly among the six (never the last one's), and
paintings are tried there until one works (#205: keeping the first whole painting that worked made the snow, with the
most things to change, a third of the top rungs' paintings, and let the last place come back after 40 tries); only if
no place at all had one would a lower rung's painting come, and the game then counts that rung.
- **A place:** the park's six themes (valley, beach with the sea, snow, desert, jungle, the volcano island): their sky,
  far mountains, hills, ground and plant colours. **A time of day:** day, morning, evening, night (a dark sky with stars,
  the moon, fireflies; things a little darker, still clear). **Weather:** clear, more clouds, a rainbow, snow falling.
- **A layout:** the horizon high or low, a path to the back or none, things scattered at depths (smaller at the back),
  never the same grid.
- **Things** (29 kinds): trees (sometimes with apples), pines (snowy in the snow), palms, bushes, rocks, a flower,
  flowers, a mushroom, a nest with eggs, an egg, a pond with a duck, a ball, a present, a sandcastle, a bucket, a beach
  umbrella, a shell, a snowman (a top hat or not), an igloo, a cactus, a butterfly, a bird, a kite, balloons, a hot-air
  balloon, clouds, the sun or the moon; each only where it belongs (no snowman on the beach, no kite at night).
- **Dinosaurs:** two to four of any kind (three or four from the third rung), posed (happy, roar, sit, bow, eat, walk,
  trumpet, stomp, sit up, look, paw, sleep: asleep it lies in a low wicker basket under its body and tail, its head over the rim, with "z z Z" by its head, and no hat, balloon or wings (each made its picture taller and the basket hid a low head; no hat difference on a sleeper either), since play test 3,
  where lying flat it looked legless) as 3-D models rendered flat; one of his own about half the time, in what he
  gave it to wear; the others plain; babies and grown-ups.
  **Their renders go through the icons' stale-picture guard** (#183, as `_cached` and who is it's side views do): each
  snapshot is keyed (`spot:<sp, seed, stage, pose, outfits>#<picture>[@<hat size>]`), so a render with the same pixels
  as the last, different picture (a GPU that silently drew nothing: the copy holds the last one) is a failure. A failed
  one is drawn once more; failed twice, the dinosaur is drawn in neither picture and not kept (the next painting with it
  tries again): better nothing than a stale copy that hides a hat difference (the plain one a copy of the dinosaur
  before) or shows one kind twice in a swap, and never one picture of a pair alone. Checked with pretend pixels in node
  (`tools/sim/spotdiff-render.test.mjs`); in a page 40 paintings (109 dinosaurs, 8 hat differences) gave no false
  alarm. **A dinosaur not drawn is never in the game** (the review of #196: it was an invisible difference whose circle
  still counted a tap): when any dinosaur of the painting, or either of a hat's or a swap's pair, could not be drawn
  (`drawn(scene)`), the game deals a painting without dinosaurs at the same rung (`deal(rung, [])`: `make` allows none
  only for an empty pool). Node: `spotdiff-render.test.mjs`, every render stale when a game starts.

## The kinds of difference
Each has a difficulty: the kind (missing, colour 0; hat, another thing, big/small 1; facing the other way, a number 2;
moved 3; a shade, a detail 4) plus the size of the thing (big 0, middle 1, small 2). A rung lists the kinds it may use
(`kinds`): the old eight up to rung 8, a shade from rung 9, a detail from rung 11 (#194).
- **Missing** (or added: the same to a child): any thing; the pond's duck.
- **Another colour**: a big clear change from the thing's own short list (a green tree turns orange, pink or yellow; a
  grey rock purple or blue; a red ball blue …), never a shade.
- **Another thing**: a flower becomes a mushroom, a rock a bush, a tree a pine or a palm, an egg a ball, a present a
  ball, the kite balloons, the sun the moon (by day too), a dinosaur another kind.
- **A hat**: on a dinosaur (a real outfit hat, drawn big: 2.6 × and at least 30 % of the dinosaur's size, and grown
  until it changes 9 % of the dinosaur's picture box, so a long neck's small head does not wear a dot) or his own
  dinosaur's hat off; a snowman's top hat.
- **Facing the other way**: a dinosaur, the duck, a bird. **Big and small**: a tree, a rock, a dinosaur, a cloud, the
  igloo … (0.6 ×). **A number**: 3 eggs and 2, 3 balloons and 2, a castle's flag tower, a cactus arm, 5 apples and 2.
  **Moved**: a small or middle thing a step to one side (its circle covers both places).
- **A shade** (rung 9 and up): the same colour lighter or darker (`shade()`: a light colour darker, a dark one lighter,
  always at least 90 apart in red + green + blue, so the smoke step's pixel check sees it): a tree, a bush, a rock, a
  flower or flowers, a mushroom, the eggs in a nest, an egg, the duck, a ball, a present, a bucket, an umbrella, a
  butterfly, the sun, a kite, balloons (one of them), a bird, a hot-air balloon.
- **A detail** (rung 11 and up): one small thing more on it: blue berries on a bush, a pale stripe on a rock, a band
  round an egg, a stripe round a ball, a second ribbon on a present, a second flower on a cactus, a smiling face on the
  sun, a white stripe across a kite, a stripe on a balloon, two more stripes on a hot-air balloon. Screenshots of every
  shade and detail, and of the top rung on a tablet and a phone, were checked by eye (#194).
- Never two on one thing; a new kind for each while there are kinds left; which picture holds the change is random.
- **Placed so they stay findable** (checked for every picture shape the layout allows, not only the one on the screen):
  no two hit circles overlap (a 0.04 gap); nothing is drawn in front of what a difference changes; a thing behind it
  peeks out at most a little; they are spread over the thirds of the picture.

## His level (the shared rule, `src/dino/skill.js`; notes/games/README.md "His level and signals")
The game reports `T.right()` per find, `T.wrong()` per puff, `T.progress(found, n)`; the table picks the rung
(`T.rung`) and moves the record `save.games.lv.spotdiff` after each game. **The ladder** (`RUNGS` in spotdiff-pic.js, a
list of objects, one field per knob, #194 and #189 step 6): 13 rungs from two big ones to ten mostly small and subtle
ones. Rungs 1–7 are the ladder of before, knob for knob (its rungs 0–6); rung 0 is new below it (two big ones, in the
outer thirds), rungs 8–12 new above it (a grown-up's):

| Rung | n | Kinds | Hardest | Small | Easy (≤ 1) | Fill | Hit circle | T (s) | E | chance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | **2** | the old 8 | 0 | 0 | 2 | 6 | 1 | 22 | 2 | 0.25 |
| 1 (old 0) | 3 | | 0 | 0 | 3 | 7 | 1 | 30 | 3 | 0.30 |
| 2 (old 1) | 3 | | 1 | 0 | 3 | 8 | 1 | 35 | 3 | 0.30 |
| 3 (old 2) | 4 | | 2 | ≤ 1 | 3 | 8 | 1 | 45 | 4 | 0.35 |
| 4 (old 3) | 4 | | 2 | 1 | 2 | 9 | 1 | 50 | 4 | 0.35 |
| 5 (old 4) | 5 | | 3 | 1–2 | 2 | 9 | 1 | 65 | 5 | 0.37 |
| 6 (old 5) | 5 | | 4 | 1–2 | 2 | 10 | 1 | 70 | 5 | 0.37 |
| 7 (old 6) | 6 | | 4 | 2–3 | 2 | 10 | 1 | 85 | 6 | 0.40 |
| 8 | 7 | | 4 | 2–3 | 2 | 12 | 0.9 | 100 | 7 | 0.40 |
| 9 | 7 | + **shade** | 5 | 2–3 | 1 | 12 | 0.9 | 115 | 7 | 0.40 |
| 10 | 8 | | 5 | 4 | 1 | 12 | 0.85 | 130 | 8 | 0.40 |
| 11 | 8 | + **detail** | 6 | 4 | 1 | 13 | 0.85 | 145 | 8 | 0.40 |
| 12 | **10** | | 6 | 6–7 | 0 | 14 | 0.75 | 180 | 10 | 0.40 |

(Hardest: kind + size, below. Dinosaurs: two or three on rungs 0–2, three or four from rung 3, as before. T, E and
chance: `T_S`, `E_N`, `CHANCE` in spotdiff.js; `pause` = T ÷ n, 10–18 s. Starting values: the owner's play tests set the
real ones.) **An old level keeps its difficulty** (#189 step 6): the record says its ladder's version (`v: 2`); one
without it is from the old ladder and `skill.js` `clean` moves it up through `OLD_TO_NEW` [1 … 7] (level, last rung, cap
and quit rung: an old 3.4 plays 4.4), once; a new player starts at rung 0; a transfer link carries the version with the
level (`tools/save-compat.mjs`). **The hit circles:** × 1 up to rung 7, then 0.9, 0.85 and 0.75 (`hit`, `hitRadius`:
never smaller than the thing's own half-size, never under 32 px). The differences are spaced by the rung's circles; the
32 px floor makes a circle bigger than its rung's size on a picture whose short side is under 32 ÷ (hit × 0.13 + 0.02)
px (213 px up to rung 7, as before; 272 px at the top), and there two may touch: a tap goes to the nearer one still to
find (`tapAt`; node counts the pairs on its smallest test picture, 214 px). On the top rungs a difference gets up to
300 tries at a place (80 below): ten in a picture is near what fits (rung 12 at 0.8 × fell back to a lower rung in 1 of
1 560 deals). Measured (40 paintings a rung, a square picture): the circles cover 0.21 of it at rung 0, 0.30–0.38 on
rungs 1–11 and 0.33 at the top; on a tablet a circle's radius is about 46 px up to rung 7, 41 at rungs 8–9, 39 at
10–11 and 34 at the top. A painting takes 7–9 ms to deal on rungs 8–11 in node, 25 ms at the top.

**Random tapping never levels up:** the hit circles cover 26–38 % of a square picture (measured over 40 paintings a
rung, less on wide ones; `chance` is set just above). A child tapping all over finds them all (the circles are
generous), but with two to ten puffs per find: the puffs alone keep the game from rating up, and fast taps all over are
seen as random (no star, never a level up; checked).

**The game's own random sign, its darts (#194, the play-test-3 review S1).** At a toddler's 1–2 taps a second all over
the pictures a game was won at every rung, the top too, in 7–90 s, and paid a star every time: of the table's signs only
the hit rate at chance (`chance`) could hold (it is always his turn, so no taps "early" or "fast", and 1–2 a second is
under the `rate` sign's 3). The game now logs his taps (`g.taps`: time, place in the picture, find / bump / puff) and gives
the table one more sign (`skill.signs`, as who is it's rushing): **`dart`, at least 3 darts in a game**; a dart is a puff
that comes less than 1.5 s after his last tap and more than 0.15 of the picture's short side away from it (a tap that did
not look). With the hit rate at chance that is two signs: random, so the party plays but there is no star and no level up.
Measured in node (20 games a player at the old rungs 0, 3 and 6, now 1, 4 and 7; `tools/sim/spotdiff-table.test.mjs` keeps 2 × SEEDS of each, now at rungs 0 and 12):
random tapping at 1–2 a second flagged in 120 of 120 games (at least 4 darts, mostly 10–150); a calm aimed child, one who
taps three or six in 3–7 s with a near miss now and then, and one who pats one wrong spot five times never (0–3 darts and
no hit rate at chance together); a superhuman sloppy one (six in 7 s with five near misses) in 3 of 20 at the top rung.
A random game won by luck within its first few taps (fewer than 3 puffs, or fewer than 6 answers for the hit-rate sign)
cannot be told from a good one and pays. #214's "played well" (at most 3 tries a difference) does not catch it either:
at rung 1, 3 big differences in 5–6 taps (the node test's seeds 8, 13 and 17 of the old ladder: 1–2 darts) is a child
who looks and puffs once beside each. **The new floor makes it likelier** (#194): two big ones need only two lucky taps.
Measured on a tablet in node with the final rules (60 games a cell, seeds 1–3; a star, and a level that went up):

| Random taps | rung 0 (2 big) | rung 1 (the old floor) | rung 2 | rung 12 |
| --- | --- | --- | --- | --- |
| 1–2 a second | 4 stars (7 %), 2 up | 1 star | 2, 1 up | 0 |
| 2½–3 a second | 6 (10 %), 4 up | 1 | 2, 1 up | 0 |
| one every 2–3 s (no darts, never "random") | 5 (8 %), 2 up | 7 (12 %), 1 up | 8 (13 %) | 0 |

So for random taps at 1–3 a second, about 1 game in 12 at the new floor against 1 in 60 at the old one; a slow random
tapper about 1 in 10 at either (the #214 rule's hole, below).

Such a game moves him up as a clean game does (the nightly's seed 10: both found with the first two taps, 0 → 0.61, so
his next game is at rung 1); what holds is that luck does not last: ten random games in a row from a new record stay
under rung 1 (the most, 0.85 over 100 games), at most 3 of 10 paid (13 of 100; `spotdiff-table.test.mjs`, "ten games in
a row"), and the node check allows a lucky game in at most one random game in ten ("random taps at 1–2 a second").
Telling such luck from a quick look needs a rule the owner has not chosen (a find within a second of a far tap while he
tapped at random in his last games, as who is it's fast picks after a rushed one; or 3 big ones at the floor): asked in
#194's report.

**The first-time hand is never a hint** (owner, #211 2b; until 30 Dec 2026 a game in which it showed was a helped game,
no level up): it teaches the game, not the answer. **Played well** (#214, `WELL_TAPS`): at most 3 tries on the pictures per
difference he found himself, else the party but no star and never up. A tap on a difference found already (its ring
bumps) is the game's answer, not a search: not counted (the review of #214, B4). **A try** (#194, "wrong taps counted",
`tries`): a tap at a new spot, so a run of taps on one spot (each within 48 px of the middle of the run so far) is one:
at the new floor's two differences a child who pats a wrong spot five times and then finds both made 7 taps, 3.5 a
difference, and lost his star; now 3 tries. A toddler's pats on one place scatter a fingertip or two (sd 12–18 px): at
24 px from the run's first tap the review's patter rested in 10 of 18 games at sd 12 and lost the star in 2 of 6 at the
floor at sd 18; at 48 px from the middle, 1 of 18 and 5 of 18 rested, none lost it (`rev-spot-a/probe1.mjs pat`), and
the node test's patter scatters sd 12 on both pictures. Measured from the run's middle, not its last tap, so a finger
smeared over the picture is a new try every third or fourth tap. A tap while the pictures rest is no try.
**A trade-off, from the second review:** a slow poke-around (each tap 20–30 px from the last, turning, 1.25–2 taps a
second) cannot be told from a toddler patting one spot within the 2 s of a burst: both put taps 20–30 px apart near
where they were. At 24 px from the run's first tap it rested the pictures (814 times in 72 games) and was seen as random
in 70 of them, but so was the real patter; at 48 px from the middle it never rests and is not seen as random, and it
wins a star in 9 of 144 such games (was 2), short lucky games only; it never climbs (the level reads puffs, not tries).
That is the same band as the slow random tapper (4 stars in 40) and the same question as #222; a real child patting the
place he is sure of comes first. A slow random tapper (one tap every 2–3 s: no
darts) found them all at 3.3 to 27 taps a difference in the node test (`level-rule.test.mjs` "a slow random tapper",
over its seeds: a game luck kept at 3 or fewer is paid, the check allows a third of them; by the odds about 20 % of
games at 3 differences, 10 % at 6, are lucky enough). A game he finishes by following each glow (the nudge lights a
difference, he taps it, a few taps in all) is played well and keeps its star: a game finished with help pays as played
well (owner, #217 point 4); its hints keep his level from moving up. The idle nudge counts only past twice a difference's
expected time (`skill.pause` = T ÷ differences, 10–14 s: so past 20–28 s, #216), or when his next find is the difference
it lit (he took it; a find of another drops it: the review of #216, B1). A child who played spot the difference before the hand came has it learned at his first
game after the update, so it never shows for him (`table.js` `_oldHands`, once a save: `games.hands`; the same for
memory's card, tic-tac-toe's square, the song and the jigsaw; the review of #195 saw an old player's level held at 5.00).

**Built with the longer ladder** (#194, owner 30 Dec 2026: "all four ideas for the harder rungs"): smaller hit circles on
the top rungs, wrong taps that count (tries, above; a puff was already `T.wrong()`, his level's mistakes), the calm-down
after a burst of misses (How it plays), and the game's own random sign (its darts, above).

## Cut / not done
- The real 3-D park rendered twice (the issue's idea): a flat painting instead.
- No tutorial hand; no voice. The dinosaur does not walk to the difference and sniff: the place glows and it looks.
- The found ones show no picture-specific reward (the thing jumps, the dinosaur in the picture waves).

## For the owner's play test
- Are the hat, flip and number differences clear enough at his rung on a phone (the smallest pictures)? The contact
  sheet: `pt2/spotdiff` screenshots in the session scratchpad; the smoke step checks every difference changes at least
  2.5 % of its circle (easy ones) in pixels.
- The sun turning into the moon by day, a pink tree: silly on purpose. Too silly?
- Is the step from 3 to 6 differences right, and do 3 big ones start right after his first game?
- #194: is the new floor right (2 big ones), and does a grown-up get a fair test at the top (10, mostly small, a shade
  and a detail, smaller circles)? Is the calm-down's resting picture (soft lids for about 1.5 s) calm, not a telling-off?
  Is a star for a lucky random game at the floor (about 1 game in 12 of random taps) acceptable?
- On the smallest phones (a picture's short side under 272 px: 667 × 375, 740 × 360) the 32 px floor of a hit circle
  overrides the top rungs' smaller circles: at rung 12 about 3 pairs of circles overlap in a painting and they cover half
  the picture (the review of 30 Dec 2026). A tap between two finds the nearer, so a grown-up may see the ring come up on
  the other difference. Fewer differences on such small pictures, or leave it (a grown-up's rung, on a phone)?
- Known and small: a stuck-hint glow that a rest covers (the lids hold 0.9 s of its 2.4 s) still counts as a hint.
