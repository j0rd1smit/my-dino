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
  short side and 32 px: 64 px across on the smallest phone). A gold ring sparkles round it in both pictures and stays,
  a chime, the dinosaur cheers (a hop for every other find), a ring fills in the table's one row at the top (how many
  are left, without numbers; the game's own row of stars is gone). Tapped again: its ring bumps, nothing counts twice.
- **A tap on nothing:** a tiny white puff where he tapped. No sound, nothing lost; counted for his level (`T.wrong()`).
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
moved 3) plus the size of the thing (big 0, middle 1, small 2).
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
- Never two on one thing; a new kind for each while there are kinds left; which picture holds the change is random.
- **Placed so they stay findable** (checked for every picture shape the layout allows, not only the one on the screen):
  no two hit circles overlap (a 0.04 gap); nothing is drawn in front of what a difference changes; a thing behind it
  peeks out at most a little; they are spread over the thirds of the picture.

## His level (the shared rule, `src/dino/skill.js`; notes/games/README.md "His level and signals")
The game reports `T.right()` per find, `T.wrong()` per puff, `T.progress(found, n)`; the table picks the rung
(`T.rung`) and moves the record `save.games.lv.spotdiff` after each game. The ladder (`RUNGS` in spotdiff-pic.js):

| Rung | Differences | Hardest allowed | Small things | Easy ones (≤ 1) | Expected s (T) | Puffs allowed (E) | Blind tap hits (chance) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 3 | 0 (big things missing or recoloured) | 0 | 3 | 30 | 3 | 0.30 |
| 1 | 3 | 1 | 0 | 3 | 35 | 3 | 0.30 |
| 2 | 4 | 2 | ≤ 1 | 3 | 45 | 4 | 0.35 |
| 3 | 4 | 2 | 1 | 2 | 50 | 4 | 0.35 |
| 4 | 5 | 3 | 1–2 | 2 | 65 | 5 | 0.37 |
| 5 | 5 | 4 | 1–2 | 2 | 70 | 5 | 0.37 |
| 6 | 6 | 4 | 2–3 | 2 | 85 | 6 | 0.40 |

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
Measured in node (20 games a player at rungs 0, 3 and 6; `tools/sim/spotdiff-table.test.mjs` keeps 2 × SEEDS of each):
random tapping at 1–2 a second flagged in 120 of 120 games (at least 4 darts, mostly 10–150); a calm aimed child, one who
taps three or six in 3–7 s with a near miss now and then, and one who pats one wrong spot five times never (0–3 darts and
no hit rate at chance together); a superhuman sloppy one (six in 7 s with five near misses) in 3 of 20 at the top rung.
A random game won by luck within its first few taps (fewer than 3 puffs, or fewer than 6 answers for the hit-rate sign)
cannot be told from a good one and pays: up to about 6 % of random games at rung 0 by the odds of a square picture, 1 in
60 in the node runs (the tablet's wide pictures are covered less), well under 1 % at the top rung. #214's "played well"
(at most 3 taps a difference) does not catch it either: at rung 0, 3 big differences in 5–6 taps (the node test's seeds
8, 13 and 17: 1–2 darts) is a child who looks and puffs once beside each. Such a game may move him up a little (seed 13:
0 → 0.10, y = +0.13); what holds is that luck does not last: ten random games in a row from a new record stay under
rung 1, at most 3 of 10 paid (`spotdiff-table.test.mjs`, "ten games in a row"), and the node check allows a lucky game
in at most one random game in ten ("random taps at 1–2 a second").

**The first-time hand is never a hint** (owner, #211 2b; until 30 Dec 2026 a game in which it showed was a helped game,
no level up): it teaches the game, not the answer. **Played well** (#214, `WELL_TAPS`): at most 3 taps on the pictures per
difference he found himself, else the party but no star and never up. A tap on a difference found already (its ring
bumps) is the game's answer, not a search: not counted (the review of #214, B4). A slow random tapper (one tap every 2–3 s: no
darts) found them all at 3.3 to 27 taps a difference in the node test (`level-rule.test.mjs` "a slow random tapper",
over its seeds: a game luck kept at 3 or fewer is paid, the check allows a third of them; by the odds about 20 % of
games at 3 differences, 10 % at 6, are lucky enough). A game he finishes by following each glow (the nudge lights a
difference, he taps it, a few taps in all) is played well and keeps its star: a game finished with help pays as played
well (owner, #217 point 4); its hints keep his level from moving up. The idle nudge counts only past twice a difference's
expected time (`skill.pause` = T ÷ differences, 10–14 s: so past 20–28 s, #216), or when his next find is the difference
it lit (he took it; a find of another drops it: the review of #216, B1). A child who played spot the difference before the hand came has it learned at his first
game after the update, so it never shows for him (`table.js` `_oldHands`, once a save: `games.hands`; the same for
memory's card, tic-tac-toe's square, the song and the jigsaw; the review of #195 saw an old player's level held at 5.00).

**Not built (the levels work, #189; owner's decision):** the rest of #194's ideas for a wider range from easy to hard:
smaller hit circles on the higher rungs (the 64 px floor matters only at rung 0), wrong taps counted towards something a
child sees, and a short calm-down (the pictures "blink" closed for a breath) after a burst of misses. Each changes what a
child sees or how hard the top is, so it waits for the owner's levels decision.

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
