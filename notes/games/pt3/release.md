# Releasing the games into the real game (play test 3, IX; #191)

**Status: decided 30 Dec 2026, the core built (#191): see "Decided, and what was built" just below.** The rest of
this note is the proposal of 29 Dec 2026 as it was; where the owner's answers changed it, the section below says so.
For the owner (the decisions are at the end) and the builder.
Written from `notes/games/README.md` ("Release plan"), `playtest-3.md` IX, `notes/game-loop.md` ("When things arrive",
"The gift ladder's order", "Making it last longer"), `src/ladder.js`, `Game._nextUnlock`, `src/engine/save.js`,
`src/ui/coach.js`, `src/scenes/table.js` and the games' own notes. The numbers come from the real game played in node
by `tools/pace.mjs`'s three children (a copy of the bot on the node harness, section 4). What a game pays is not in
here: that is `economy.md`. How hard each game gets is `levels.md`; this note only needs each game's easiest rung.

The owner's words this answers: "How to bring this retroactively into his game? The games should fit nicely in the
ladder for a first-time player but also for someone who was already playing (I think my nephew has 4 dinos now). It
would be nice if both still receive the games incrementally. They should still appear relatively early on in a normal
game, and in the case of my nephew he should not unlock them all in one go simply because he was already playing …
Also the tutorials should make sense for that backwards-compatible release." And: "They are not filler; they should
come in the first 20 to 60 %, I think."

## Decided, and what was built (30 Dec 2026)

The owner's answers (section 8): "0) i cannot give you that just assume he been play 4h+ and has mutliple dinos 1) i
don't care about the exact location but it should be release btween 2nd and 3th dino and the roughy every 15-30m
2) memory 3) who is it, hide and seek, tic-tac-toe, jigsaw, spot the difference, copy the song, connect four 4) all are
ready enough for the 1st release 5) if possible incrementally i leave it up to you 6) if possible yes 7) yes smart add it
8) yes fine".

What that changed: **the games are not rungs of the ladder** (the recommendation's point 1 and step 1 of section 6). An
answer by time ("between the 2nd and 3rd dino, then roughly every 15–30 m") fits a second track beside the ladder,
paced by the play clock, better than fixed rungs (whose minutes differ three-fold between children). Each game still
comes in an ordinary gift box (answer 8), paid with stars, the box's price by its number as before. The rule as built
(`src/ladder.js`, `nextGift`; numbers in `notes/game-loop.md`, "The games"):
- the first game, **memory** (answer 2), with the table's button, is in the first gift box that opens once the park
  has two dinosaurs; in every pace child it landed between the second and the third (2.7–9.0 minutes of play);
- every next one, in the owner's order (answer 3, all eight: answer 4), once 15 minutes of play have passed since the
  last game came (`save.gameAt`, a new optional field, no version, not in the link) **and** two other gifts came after
  it while any other gift is missing (answer 6); it rides the next box. Measured gaps 16–34 minutes;
- a park that was already playing (answers 0 and 5): no migration; its next box is memory, then the same rule, so it
  gets them one at a time like a new park, never in a row. A park with everything: one box each time a game is due,
  none between; the meter waits full (answer 5, "incrementally": the second option of decision 5, with the same 15
  minutes instead of 20).

**Built** (section 6, adjusted): step 1 as the second track above (`GAME_ORDER`, `GAME_GIFTS`, `GAME_DINOS` 2,
`GAME_EVERY` 15, `GAME_GAP` 2, `nextGift`, `hasAll`, `giftCount`); step 2 without the per-game tutorial skills (only
`table` and `gamePick` appended to `SKILL_IDS`; `games` to `OPEN_KEYS`; the eight ids to `LINK_IDS`; `gameAt`
sanitized to a number within 0 … playT); step 3 (`applyUnlock` → `_gameArrived`: `fresh`, `gameAt`, the flight, the
button's arrival or its glow again, a cheer, the director's named hold `holdFor('games', 60, area)` (in the box's place only: a nest waiting elsewhere lands there; back here it holds again) let go by `openTable`;
`_gamesUp` at the start heals the button's flag and loads the games' modules; `gamesOn()` = the lab or a game he has;
`allDone` only with every game in; the waiting meter capped at one box's price); step 4 without `T.teach` and the
per-game lessons (the menu: `Table.games()`, his games in the order they came, the lab all; `giftPic`; the twinkle
`.ggame.new`; `gamePick` and `notNew` on a pick); steps 5, 6 and 7 (the coach's `gamePick` cue: a hand on the new
picture at the menu, his own park only); step 9 (`save-compat.mjs`'s pure checks, `tools/sim/games-release.test.mjs`,
`pace.mjs` with `SIM=1`, `FROM=` and a mark per game; the scenarios `games-first`, `games-catchup`, `his-park`); step 10.

**Built in phase 2** (#191, #217, 30 Dec 2026): step 8, the first-game lessons of section 3 (as built: "Section 3 as
built" below), the hand on a new game's picture even when `gamePick` is learned, the game wishes and the cap on growth
(`notes/games/rewards.md`, "What was built"), the parents' guide line, and pace's bot answering game wishes.

**Not built yet**: (answer 7 is done: his levels travel since #189 step 4, `save.js` `LEVEL_IDS`, and his mark since #224, `MARK_IDS`);
the prizes after ten games of a kind (#217 decision 3).

## The recommendation (29 Dec 2026, before the answers)

1. **Every game is one rung of the gift ladder: a gift box.** Eight rungs, inside 20–60 % of the new 98-rung ladder,
   the easiest first, never next to a toy, a place or another game:

   | rung (of 98) | % | game | what it asks of a three-year-old at its easiest |
   | ---: | ---: | --- | --- |
   | 22 | 22 | **memory**, with the table and its button | one tap a card; the dinosaur's own turn shows the rule; a game he knows from home |
   | 26 | 27 | **who is it?** | tap the dinosaur he knows among three; the dig is a smear, like the sponge |
   | 31 | 32 | **hide and seek** | peekaboo in the park; tap what sticks out; the hint ladder always ends in a pop-up |
   | 35 | 36 | **jigsaw** | 4 pieces with the picture faint in the frame: a drag, a big snap |
   | 40 | 41 | **copy the song** | 4 stones, a tune of two or three: listen, then tap them back |
   | 45 | 46 | **spot the difference** | 3 big changes between two paintings: looking, then a tap anywhere near |
   | 50 | 51 | **tic-tac-toe** | an abstract rule (three in a row) against the dinosaur |
   | 58 | 59 | **connect four** | the same rule on a big board, the longest game; the one his grandfather will play |

   The table (the purple button beside the binoculars) arrives in the memory box: the owner's "the table arrives with
   its first game". From then on the table's menu shows only the games he has.
2. **Old parks need no migration and no new save field.** `Game._nextUnlock` already gives any park the first rung it
   has not got, so a park that is below rung 22 (most likely his: a park of 4 dinosaurs has opened about 8 boxes) gets
   the games exactly as a new park does. A park past a game's rung catches up on it in its next box. **One new rule**
   keeps that from being a row of games: after a game, at least two other gifts come before the next game while
   anything else is still missing (read from the order of `save.unlocked`, which is already saved and travels in the
   link). A park with everything gets the games one per box (nothing else is left), the first one in the box its kept
   stars pay at the start of its first visit after the release.
3. **The tutorials are the same in an old park and a new one**, because in both the release is a gift box opened in
   the park. What exists: the button's arrival (pop, glow, the hand, `hud.arrive`), the twinkle on a new thing
   (`save.fresh`), the games' own stuck-hints. What is missing and must be built: the games button as an arriving
   button (`OPEN_KEYS`), a hand on the game's picture at the table, and a "how to play" for the first two games of
   each kind (hands only, the dinosaur showing), all through the coach so its budget and its "one new thing at a time"
   hold.
4. **A second device** gets the games, the button and the learned tutorials through the link (all three are lists the
   link already carries, appended to). His levels travel too since #189 step 4 (the link's last element, `save.js`
   `LEVEL_IDS`: a rung with a one-rung step for the three against the dinosaur, their counts starting fresh; his level of
   the shared rule for the others); his mark does not.

The rest of this note is why, the options weighed, the numbers, the risks, what to build and what to test.

## 1. Where the games go on the ladder (a new park)

### Gift boxes, or something else?

| Way a game arrives | Verdict |
| --- | --- |
| **A gift box, one game a rung** | **Recommended.** The one channel that already does "one new thing at a time, earned" (rule 5 of game-loop.md). The boxes are paid with the stars of caring, so the games are earned by caring: that answers part of the owner's worry that the games should not be "disconnected from the caring part". A rung in the middle needs no migration (`_nextUnlock`, prices by boxes opened). The ladder is "THE place to make the game last longer" (ladder.js); the order is set there, by gameplay value, which is what the owner asked for. |
| A milestone (the nth dinosaur, a growing-up) | No. Growing up already pays the favourite thing and the kid stage pays the egg; and the milestones dry up exactly where the games are needed most: between the eighth and the ninth dinosaur (keen: from minute 70 to 135–152; casual: from 117 to 233–262; two runs each) nothing hatches. His park (4 dinosaurs, a baby he does not focus on, #186) would get no game until that baby grows. |
| The play clock (like the later sights, `save.playT`) | Not for the games. Fair to every child and never stuck, but disconnected from caring, and an old park needs a "the clock starts now" rule (as `sightAt`). Kept as the fallback idea if the owner wants the games off the ladder. |
| By playing the table (each game unlocks the next after a few games) | Not now. A child who loves the table would get all of them in an afternoon, one who does not would never get more; not "spread through the ladder". |
| With a nest, or a grown-up's big present | No: those moments belong to the dinosaurs. |

**The table is not a rung of its own**: it comes in the first game's box (owner, 28 Dec 2026). A box with only "a
table" would be an empty present for a child who cannot read what it is for.

### Where in the ladder, and why there

**The band.** 20–60 % of 98 rungs is rungs 20–59. The first game at 22 and the last at 58 keep the whole set inside it
with a rung to spare at each end (rung 20 is the seesaw and 21 a hat: the first game does not sit against a toy).

**Why the band is a good place, not only the owner's number.** The early game is full: a dinosaur hatches every 5–10
minutes up to the eighth, the places and the first toys come. Then it goes quiet: from the ninth egg on the youngest
must be grown up (`LATE_EGG`), so in the node runs nothing hatches from minute 70 to 135–152 for the keen child and
from minute 117 to 233–262 for the casual one, and the boxes are all that arrives. Rungs 22–58 land in exactly those hours
(below). The games fill the hole the eggs leave.

**Not earlier.** The owner's first word (28 Dec) was "around the start of the third dinosaur" (rung 4–5, minute 8–12).
His newer one (29 Dec) is the band. At the third dinosaur the child is still learning food, toys, the close-up, the
moon, the binoculars, dress-up, the place tray, the nest and the album: one more button there competes with all of
them, and the table pulls him away from the babies at the moment the eggs depend on them (the dead end of #186 is
exactly that). So: the band, unless the owner says otherwise (decision 1).

**The order: easy first** (judged for a three-year-old at each game's easiest rung, from the games' notes):
- **Memory first.** The game he knows from home; one tap a card; and the table's own premise (play *with* your
  dinosaur) comes first. Its rule teaches itself: the dinosaur's own turn shows two cards being turned. Its opponent
  starts at its easiest (since #189: 5 pairs, take turns, it remembers only the last turn), so a first-time toddler wins
  his first game about 7 times in 10 and an older toddler 9 in 10 (`levels.md` 8.6).
  Condition: its easiest board must be small (today it starts at 5 pairs, 10 cards: a lot for three; `levels.md` widens
  the ladder down). If it stays at 5 pairs, **who is it?** goes first instead (decision 2).
- **Who is it?** second: no loser, he knows every dinosaur's name, three pictures; the dig is the sponge's smear (with
  the tutorial the owner asked for, section 3).
- **Hide and seek** third: peekaboo, the most toddler game of all, but a big one (the park in a mode of its own, a
  counter, three rounds); by rung 31 the family is 9–10 (keen) or 8–9 (casual), plenty of hiders.
- **Jigsaw** fourth: a drag is harder than a tap for small hands; 4 pieces with the faint picture and a 45 % snap make it
  doable.
- **Copy the song** fifth: listening and holding a tune of two or three in mind (Simon) is a step beyond a tap.
- **Spot the difference** sixth: searching two pictures; three big changes at first.
- **Tic-tac-toe** seventh and **connect four** last: the rule (a line of three or four) is abstract for three; he can
  tap along and the dinosaur goes easy, but they are the games that grow with him, and the ones the grown-ups play
  (the owner's father: "the level finder should also have something for him").

**The spacing.** Gaps of 4–8 rungs, a little closer at the start ("a little on the early side", 28 Dec): 22, 26, 31,
35, 40, 45, 50, 58. None touches a toy (toys at 20, 29, 38, 47, 55, 63 in the new ladder): two games between two toys
in the first half, one in the second, so the middle of the ladder has something big (a toy or a game) about every
three boxes; the outfits and decorations fill the rest. The places do not move relative to the toys (snow 18, desert 52, jungle 73, island 94).

The new ladder (98 rungs) passes today's shape checks (`tools/save-compat.mjs`: rung 1–3, the places in order, the
largest gap between two toys is 9 (≤ 12), never three toys in a row). New checks to add are in "What to test".

### What a game box looks like
The ordinary gift box, the ordinary reveal (`RewardScene._openGift`): instead of a hat or a toy, the game's own menu
picture (the 192 px canvas the table draws, `menuPic` / a plugin's `pic`) rises out of the box as a flat card (the way a
place's picture does today), sparkles, and flies to the games button. The dinosaurs cheer. Nothing to read.
- **The first one (memory):** the games button arrives (`openUp('games')`), pops in beside the binoculars, glows and gets
  the hand (section 3).
- **Every later one:** the button already there gets the glow again (the "fresh" ring, no hand once he has used the
  table), and at the table the new picture twinkles until he has played it once (`save.fresh` takes the game's id; the
  ids are plain lower-case letters for that reason, see "Ids").

## 2. A park that was already playing

### What happens, park by park
`_nextUnlock` returns the first id of `UNLOCK_ORDER` a park has not got. A park keeps everything it has; prices go by
the boxes opened, so nothing is re-priced (ladder.js). So a game rung behind a park is simply its next box. Measured on
the real ladder for a park that had opened N boxes before the release (`catchup.mjs`, pure, every N):

| park before the release | today's rule alone (`_nextUnlock`) | with the new rule (≥ 2 other gifts between games) |
| --- | --- | --- |
| 0 boxes (new) | games in its boxes 22, 26, 31, 35, 40, 45, 50, 58 | the same |
| 2 boxes in | the same rungs, 20 boxes from now | the same |
| 8 boxes (a typical park of 4 dinosaurs) | the first game 14 boxes from now, then as a new park | the same |
| 15 boxes | 7 boxes from now, then as a new park | the same |
| 20 boxes | 2 boxes from now | the same |
| 25 boxes | memory and who is it in its next two boxes | memory next, who is it 3 boxes later |
| 30 boxes | three games in a row | a game in boxes +1, +4, +7, +10, +13, +16, then as a new park |
| 40 boxes | six games in a row | a game every third box: +1, +4 … +22 |
| 50–75 boxes | **all eight in a row** | a game every third box: all eight within its next 22 boxes |
| everything (90) | all eight in a row | all eight, one per box (nothing else is left to give) |

So today's code alone is right for every park below box 22 and wrong for every park past about box 25: that is
"he should not unlock them all in one go simply because he was already playing". The one rule fixes it, and is the
same kind of rule as the one that already keeps toys from coming three in a row after the reorder of #143:

```js
// Game._nextUnlock (sketch): after a game, at least GAME_GAP other gifts before the next one, while there are other gifts
const missing = UNLOCK_ORDER.filter((u) => !U.includes(u));
let pick = missing;
if (isGame(pick[0])) {
  const last = U.findLastIndex(isGame);
  if (last >= 0 && U.length - 1 - last < GAME_GAP) { const rest = missing.filter((u) => !isGame(u)); if (rest.length) pick = rest; }
}
// … then today's toy rule on `pick`
```

`GAME_GAP = 2` (decision 6: 3 would match a new park's density more closely). It never binds in a new park (its games
are 4–8 rungs apart). It counts entries of `save.unlocked`, which is in the order things came and travels in the link
in that order, so it needs no new field and gives the same answer on every device. (A favourite thing or a holiday
gift between two games counts as "something else new": right.)

**A park with everything** (`allDone`): `Game.start` already keeps one box's worth of its stars when a newer version
brings new gifts, so its first visit after the release opens with a box: memory and the table. Then one game per box,
because nothing else is left. A late box costs 27–29 stars (the ramp), so they come every 8–13 minutes of play for a
keen child and every 9–26 for a casual one (section 4): eight games over 72 and 104 minutes. That is a row of games,
but one at a time, each after real play, and nothing else is waiting. A time floor (a game at most every 20 minutes of play) would need a
small saved time (`save.games.at`) and a full meter that sends nothing meanwhile: offered as decision 5, not
recommended.

### His park (4 dinosaurs)
A park of four dinosaurs has opened about 8 boxes (both node children: keen at minute 25, casual at 40). Even a park
stuck on its fourth baby for a long while is likely below rung 22: the boxes keep coming from the older dinosaurs'
wishes (a casual child with four dinosaurs opens one about every ten minutes), so from box 8 to box 22 is about two
hours of his play. For him:
- **On the day of the release nothing changes in his park.** No box is due, no button appears.
- His first game comes in his box 22, like for any child: about 130 minutes of his play after the release if he is at
  box 8 (section 4: then at 167 minutes of his park's whole play, where a new casual park gets it at 170), 20 minutes
  if he is at box 20, sooner the further he is. Then the next game every 4–8 boxes.
- If he is past box 21 (decision 0: a session can read it from a link of his park, `decodeSave(…).rewards`, or the
  owner from `game.save.rewards` in the browser console on his tablet), his very next box is memory and the table, and
  the others come every third box.
- **The first moment**, either way: a gift box lands, he opens it (he knows how), the memory picture rises from it,
  sparkles and flies up to the right-hand column; the purple button pops in beside the binoculars, glows, and the
  pointing hand taps it (as for the binoculars and the album). He taps: the table opens, one of the dinosaurs there sits
  down (at random, play test 3), one big picture on the table with the hand on it. He taps: memory starts with its
  first-game lesson (section 3).
- **Guard the first moment against #187** (the button that cannot open but does not look it): the table cannot open
  while a present stands in the park (`STAGE.table` has `'present'`). If a nest lands in the minute after the games box,
  the hand points at a button that does nothing. So after a games box, the director holds the next moment for
  60 s or until he has opened the table (`director.hold`), and the button shows that it sleeps while it cannot open
  (#187's fix, being built: `hud._rested`).

### Save, migration, links
- **No `SAVE_VERSION` change and no migration.** The games are ladder ids in `save.unlocked`, like any gift.
- **Append only** (each list's own rule): the eight ids at the end of `LINK_IDS`; `'games'` at the end of `OPEN_KEYS`
  (the button; the link carries it as bit 11); the new coach skills at the end of `SKILL_IDS` (section 3).
- **The button is derived as well as saved**: it shows when `open.games` is set *or* any game is unlocked (a quiet
  `openUp`, no hand, on start). An older cached copy of the game that plays the save drops `open.games` (it keeps only
  the `OPEN_KEYS` it knows), but it keeps the game ids (sanitize keeps every string in `unlocked`); so the next new copy
  heals the button by itself.
- **`save.games`** (levels, the opponents' skill, his mark, the star cap) is already in the save and kept by
  `cleanGames` (the lab added it). Keep the lab's slot and the child's park strictly apart as today (`labOn`), so no lab
  record ever reaches his park.
- **An older cached copy** (a tablet that has not updated): a *save* from the new copy plays there and is written back
  with the games kept (as strings); only the button flag and the new skills' counts drop (healed, or one more hand). A
  *link* from the new copy is refused there ("made by a newer game", the rule for every new gift since 26 Dec) until the
  page updates; that is right. (A copy from before the lab's `cleanGames`, 28 Dec, keeps `save.games` only while it is
  under 4000 characters, keepUnknown's limit: levels could be lost there, never progress.)
- **A second device** (a link or a file): the games, their order, the button and the tutorials learned travel; **his
  levels travel too** (decision 7, owner: "yes smart add it"; built with #189: the link's last element, his rung in each
  game, `architecture.md` "Transfer link"), so each game starts at his rung with a one-rung step; the counts start
  fresh. His mark goes back to the binoculars (not carried).

### A release in waves
The owner tries each game in the lab before it goes in. The rungs above are reserved for all eight; a game that is not
ready is simply left out of `UNLOCK_ORDER` (and its id still appended to `LINK_IDS`, harmless). Adding it later in the
middle of the ladder is the same catch-up as above, so a later wave needs nothing new: parks past its rung get it in
their next box (or after the two-gift gap). A game taken out again after release stays in `unlocked`; the table must
skip ids it does not know (a test below).

### Ids
`memory`, `whois`, `hideseek`, `jigsaw`, `song`, `spotdiff`, `tictactoe`, `fourrow`: lower-case letters only (so
`save.fresh`, which keeps `/^[a-z]{1,24}$/`, can carry them), not used by any outfit, toy, decoration, place, sight or
species today (checked), mapped once to the table's own ids (`ttt`, `connect4`, `hide`) in one table in `ladder.js`.

## 3. The tutorials (no words)

Rule for all of them: through the coach (`src/ui/coach.js`): its 15 s-a-minute budget, its "one new thing at a time",
its back-off and its "learned after he did it himself N times" (`save.learn`, travels in the link). The table's own
stuck-hints stay as they are (they are for being stuck, not for the first time).

### What exists
- A button that arrives: `openUp(key)` → `hud.arrive(key)`: pops in, glows ("fresh") until pressed, the hand on it for
  up to a minute (`ARRIVE_SKILL`, prio 80), and the quiet-moment cue that now and then shows an easy-to-miss button
  (door, binoculars, album; three times at most).
- A new thing's twinkle until he has used it (`save.fresh`, `hud.flyNew`).
- At the table: the 20 s nudge (a card wiggles), memory's footprints on the dinosaur's cards, who is it?'s stuck hint
  (the right picture wiggles, the friend digs a pawful), the jigsaw's hint at 45 s and its footprints walk, the song's
  "listen!" and slower replay after a wrong note, spot the difference's glow at 35 s, hide and seek's hint ladder.
- Only one of them is a hand: **who is it?'s dig** (skill `dig`, appended to `SKILL_IDS` by the play-test-3 fixes being
  built now: the friend digs a pawful first, then the coach's rub hand over the sand, `prio 90`, learned after two digs).
  It is the pattern for every lesson below: a coach cue wanted from the game while its reason is on screen, drawn over
  the table, gone when he does it (`coach.hide`), counted with `coach.done`.

### What is missing
| Step | Cue (gesture, where) | When | Learned after (skill, appended to `SKILL_IDS`) |
| --- | --- | --- | --- |
| The games button arrives | the arrival hand (tap) on the purple button, as for the binoculars; then the quiet-moment cue (add it to door, binoculars, album) | the button pops in after the box; quiet moments | `table`: he opened the table 2 times |
| The table's menu, the first time | a hand on the one picture, 1.5 s after the table opens | until he has started 2 games from the menu | `gamePick` (2) |
| A new game later | its picture twinkles (`fresh`); one hand on it the first time the menu opens with it, even when `gamePick` is learned (it is that game's lesson, below) | until he has played it once | the game's own skill |
| **Memory**, first two games | game 1: the dinosaur goes first and turns its two cards slowly (a pair, so "two the same" is seen; since #238 the cards are then mixed and the real game starts with his turn: below); his first two turns: a hand taps a face-down card 3 s after his turn starts, and his second card | until he has finished 2 games | `gMemory` (2) |
| **Who is it?** | the first round ever: 5 s after the pictures are in, the friend looks at the right one, it wiggles, the hand taps it (the first round only: it teaches "tap a picture"); **the dig** (the owner: "not clear you need to wipe"): already being built (the friend's pawful, then the rub hand) | the first round; the dig whenever it comes (its round is now at random) | `gWhois` (2 games); `dig` (exists: 2 digs) |
| **Hide and seek** | round 1 of the first game: the hint ladder starts lower (the giggle and the tail at 4 s); at 8 s a hand on the most visible hider's visible bit | first game | `gHide` (2 games) |
| **Jigsaw** | a glide from a corner piece to its place, 2 s in, again after 8 s without a piece placed | first two games | `gJigsaw` (2) |
| **Copy the song** | **built (#195)**: his turn opens with a hand tapping the first stone of the tune (at once: the tune has just shown it), as the dig: wanted by the game itself, not through a `T.teach` | until he has copied 2 tunes | `song` (2 tunes; `song.md`) |
| **Spot the difference** | **built (#196)**: after 5 s of looking without a find a hand taps the easiest one still to find (again after 8, 12 … s while he waits), as the dig; no earlier glow | until he has found 2 | `spot` (2 finds; `spotdiff.md`) |
| **Tic-tac-toe** | his first turn: a hand on a free square; with two of his in a row and the third free, a hand on the third after 4 s (the owner's own plan) | first two games | `gTtt` (2) |
| **Connect four** | his first turn: a hand taps the middle column; with three in a row and the fourth free, a hand on that column after 4 s | first two games | `gFour` (2) |

### Section 3 as built (phase 2, #191)

Skill ids appended at the end of `SKILL_IDS` (`src/engine/save.js`): `gWhois`, `gHide`, `gTtt`, `gFour` (need 2 each:
`src/ui/coach.js`). Memory, the jigsaw, the song and spot the difference keep their skills (`card`, `jigsaw`, `song`,
`spot`), so `gMemory`, `gJigsaw`, `gSong`, `gSpot` were not added. The lessons that change a game's flow (memory's
show, who is it's look and hand, hide and seek's lower ladder and hand, the line hands of tic-tac-toe and connect four,
the new-game hand) are his own park's only: `Table.teach` (`!labOn('games')`), `HideSeek.teach` (the same, and his first
game: `rec.rounds` 0, `gHide` not learned); the lab plays the games as they are. Every hand: never a hint for his level (the table's signals
never hear of it, #211), hidden while the table's hint ladder is on (one thing pointing at a time), drawn through the
coach (its budget, one new thing at a time). A finished game counts once for the game's skill (`Table._level` →
`coach.done(plugin.lesson)`; hide and seek's `_end`); a game he leaves never does.

**A hand that shows the answer holds his level** (the coordinator's decision on the review of phase 2; the owner's #211
(b): "it teaches the game, not the answer"). Who is it's hand on the right picture, hide and seek's on a hider,
tic-tac-toe's on the third square and connect four's on the fourth's column show that game's answer: when he takes what
the hand showed (that picture after the lesson's look; that hider; that square or column in the turn the hand showed it),
the game's ending carries **`shown`**, one flag, documented at `Table.shown` (`src/scenes/table.js`; hide and seek sets its
own `S.shown`). The level step reads it as a hold: a turn game's rung does not move either way (`Table._level`'s
`hold`, `dino/ladder.js` `end`: the game is counted and who starts turns, as for every held ending), a game alone never
moves up (`noUp`, `dino/skill.js`). Not a hint: the star and the lesson still count. (Memory's
card hand, connect four's first-turn hand on the middle and the menu's hands show a move, not an answer: no flag. The
jigsaw's glide, the song's first stone and spot the difference's hand are as #211 2b left them.)

| Game | As built | Learned (skill) | Checks |
| --- | --- | --- | --- |
| Memory | his first game in his park (no game played, `card` not learned): the dinosaur goes first and turns the pair nearest the middle, its footprint 1.3 s on each card; its name is said, then the pair turns back and the cards are **mixed and dealt again** (`memory.js` `restart`, #238, owner 1 Jan 2027: the pair that shrank away, as first built, no one's, read as a bug: "make it more clear it is a tutorial, e.g. reshuffle and restart"): every card slides to a heap in the middle, jiggles, and goes back to its place with a new face; nobody's turn meanwhile (a tap does nothing); then the real game starts as any game does, with his turn at any rung: the ring from the middle to him and the rule sign; the rung's own pairs, no one's point (pre-push reviews of the integration: scored, it was the dinosaur's free pair, and the bots' memory cannot see the score to make up for it: a toddler's first game 71 → 45 %, the owner's answer 3); his turns: the hand taps a down card 3 s in (`card` gaps 3, 6, 10 …) and his second card 0.8 s after the first (never the first one's pair); he began the real game, so the next is the dinosaur's to start (turn about) | `card`: two of his turns | `games-lessons`, `table-first` |
| Who is it | the first round of a game while `gWhois` is unlearned: 5 s after the pictures the friend looks at the right one (2.5 s, then back at him), it wiggles, the hand taps it; his tap ends it; none in round 2 | `gWhois`: 2 finished games | `games-lessons` |
| Hide and seek | round 1 of his first game (`rec.rounds` 0 and `gHide` not learned: a park moved by the link carries `learn`, not its games' records): `LESSON_LADDER` 2, 4 s (the rustle, the giggle and the tail) on the hider that shows most of those a tap can find; 8 s after the last find the hand taps a bit of it a tap finds (`_bit`: its hit spheres farthest out of cover, else its cover; `_finds` is `tap`'s own picking) until he finds one or the peeks start | `gHide`: 2 finished games | `hide-lesson` |
| Jigsaw | the glide 2 s in, again 8 s after it went while no piece went in, and 8 s after each piece placed (a key a piece) | `jigsaw`: two pieces dragged in | `jigsaw-lab` (coach, again) |
| Tic-tac-toe | the first turns: the square hand (as before); then, while `gTtt` is unlearned, two of his in a row with the third free: after 4 s the hand on the third (ttt.js's own `finishing`, from `ttt-bot.js` `wins`) | `gTtt`: 2 finished games | `games-lessons` |
| Connect four | his first turn: the middle column (1 s); three in a row with the fourth free: after 4 s that column (`connect4.winning`) | `gFour`: 2 finished games | `games-lessons` |
| A game that came later | one hand on its twinkling picture the first time the menu shows it this page session (`coach.newShown`), with that game's own skill (`NEW_GAME_SKILL`); none when that skill is learned | (its game's) | `games-lessons` |

Rules for these (the plan, before building): the per-game hands run in the table's mode (`offer(…, { mode: 'table' })`; hide and seek in `'hide'`),
on the table's DOM (drawn above `.gtable`, as the dig's hand is); a game alone (who is it, jigsaw, song, spot
the difference) calls them through one new table helper, `T.teach(cue)`, which adds the game's skill; the game reports
"done" through the table (`T.finish` with `'finished'` counts the game; who is it's dig counts a rub). "Show the hints
again" on the grown-ups' page clears them like every other hand.

### Old park and new park: what differs
Nothing in the steps: in both, the button arrives from a box opened in the park, the table opens on one picture with
the hand, the first game teaches itself. The differences are all handled by what exists:
- An old park far along gets its games every third box instead of every 4–8: the lessons can overlap; the coach's "one
  new thing at a time" lets a new game's hand wait while the last one is being taught, and the twinkle carries it.
- A park with everything gets its first game box at the start of a visit (the kept stars): the director's start hold
  (2.5 s) lands it first; nothing else is being taught then.
- A new device with a link: the learned counts came along, no lesson twice.
- A child who never opens the table: the button glows a minute, the quiet-moment cue shows it at most three times a
  visit, then nothing: no nagging, the boxes go on with games in them, the table waits.
- The way out. (Corrected after the review of phase 2: the plan said "the ✕ needs no new hand: by rung 22 `close` is
  as good as always learned"; memory now comes in the second box, before `close`, three uses of the ✕, is sure to be
  learned.) While `close` is not learned the ✕ breathes at the table's menu (`Table.showMenu`; not in a table game:
  there the board is the thing to look at, and a breath at its corner pulls the eye off a turn) and in hide and seek
  (`Hud.setMode`), as in a close-up: hide and seek fills the screen with the park as a close-up does, nothing else on
  it shows the way back, and the game is long (three rounds), so the breath is the only sign there is a way out. On
  the menu, after the coach's way-out wait (10 s untouched, `EXIT_IDLE`) without a pick, with nothing asked there (no
  game wish for a game on the menu, `Table.asked`) and none of the menu's own lessons still to come (the hand on a
  picture before his first picks, `gamePick`, or on a newly come game's picture: one lesson at a time, they took turns
  before the second review), the hand shows the ✕ (`coach.js`, the table menu's cue; the close-up's rule). Never in the
  middle of a game: one he starts sends a hand on screen away and keeps the next away. The ✕ at the table counts for
  `close` (`hud.js`), and the table still closes itself after 90 s untouched on its menu. Checked:
  `games-lessons.test.mjs` ("the way out at the table's menu", "one lesson at a time at the menu"),
  `games-lessons-lab.test.mjs` (the lab's menu too), `hide-lesson.test.mjs` (the breath).

## 4. Pace

**How it was measured.** `tools/pace.mjs`'s scripted children (keen, casual, ignoring), copied onto the node harness
(`tools/sim/harness.mjs`: the real game, no browser, seeded), with the eight rungs spliced into `UNLOCK_ORDER` and the
gap rule in `_nextUnlock` (scratch scripts of this session, not in the repo; the builder adds the same to
`tools/pace.mjs`: step 9 of "What to build"). The copy agrees with the browser measurements in game-loop.md: today's
ladder, keen, one run: third dinosaur 8.1 min, box 60 at 341, every gift at 594 (game-loop.md: 344–370 and 565–628).
One run per child, seed 1: single runs vary by tens of minutes late in the game. Minutes are the bot's clock, as in
`tools/pace.mjs` (game time played, nights and present scenes included; `playT` runs a little behind it); "8d" =
dinosaurs in the family at that moment.

### A new park
| | keen | casual | ignoring |
| --- | ---: | ---: | ---: |
| memory and the table (rung 22) | **103** (8d) | **170** (8d) | **223** (8d) |
| who is it? (26) | 141 (8d) | 218 (8d) | 270 (9d) |
| hide and seek (31) | 174 (9d) | 276 (9d) | 327 (10d) |
| jigsaw (35) | 197 (10d) | 317 (9d) | 371 (10d) |
| copy the song (40) | 226 (10d) | 361 (10d) | 427 (11d) |
| spot the difference (45) | 255 (11d) | 410 (10d) | 481 (12d) |
| tic-tac-toe (50) | 284 (11d) | 459 (10d) | 532 (12d) |
| connect four (58) | **338** (11d) | **520** (10d) | after 600 |
| minutes between two games | 23–54 | 41–61 | 44–57 |
| for comparison, rung 12 (decision 1) | 46 (6d) | 76 (6d) | 102 (7d) |
| no new dinosaur between the 8th and the 9th | 70 → 152 | 117 → 262 | 122 → 225 |

So the first game comes in the hours when no egg comes: for the keen child half an hour after the eighth dinosaur and
fifty minutes before the ninth. In 5-minute sessions: the first game in about the 21st session (keen), the 34th
(casual), the 45th (ignoring); then a new game every 5–12 sessions.

**The rest of the ladder** (the same seed, so identical up to box 21; keen today → with the games): box 22 103 → 103;
the desert (rung 45 → 52) 237 → 294; the jungle (65 → 73) 388 → 444; every gift unlocked 594 → about 660 (box 90 at
588–594 in both runs; the eight boxes more at that run's late rate of 8.6 minutes a box). Casual: the desert 389 →
475. So everything after rung 22 comes about an hour later for a keen child (the eight games are eight boxes), and
the whole ladder is about an hour longer: toward the owner's 10 hours, with something new in every one of those
boxes.

### A park that was already playing (the release meets it at box N; minutes of play after the release)
| park at the release | child | memory | then the next games (minutes after the release) |
| --- | --- | ---: | --- |
| 2 boxes, 2 dinosaurs | keen | 98 | 122, 159, 185, 214, 241, 271 (as a new park) |
| **8 boxes, 4 dinosaurs (his, typical)** | casual | **129** | 168, 212, 247, 287 … (as a new park) |
| **20 boxes, 4 dinosaurs, the baby stuck at 4 xp** | casual | **19** | 56, 100, 143, 199 … |
| **30 boxes, 4 dinosaurs, the baby stuck** | casual | **12** | 42, 69, 88, 124, 154, 214 … |
| 38 boxes, 10 dinosaurs | keen | 3 | 20, 32, 49, 69, 93, 105, 122 |
| 66 boxes, 12 dinosaurs | keen | 4 | 38, 62, 86, 110, 137, 170, 198 |
| 66 boxes, **today's rule alone** (no gap) | keen | 4 | **9, 15, 21, 28, 34, 41, 47: all eight in 47 minutes**, nothing between them but one favourite thing |
| 34 boxes, 10 dinosaurs | casual | 4 | 31, 55, 81, 96, 119, 148, 219 |
| everything (90 boxes, 16 dinosaurs) | keen | 0.2 (the kept stars' box) | 8, 17, 24, 37, 51, 58, 72: one per box |
| everything | casual | 0.2 | 11, 26, 42, 68, 77, 91, 104: one per box |

The parks below box 22 get the games at the same point of their play as a new park (his typical park: memory at 167
minutes of its total play, a new casual park at 170). The parks past it get the first game within minutes, then about
one game every 15–35 minutes of play (three to seven short sessions). The gap rule is what turns "all eight in 47 minutes" into "eight over three
hours" for a park far along. A park with everything gets one per box: eight in 72 minutes for a keen child with 16
dinosaurs (many wishes, many stars): that is still one new game every two or three 5-minute sessions (decision 5).

## 5. Risks

1. **The first moment dies on #187.** The hand points at the new button, a nest lands, the table will not open and the
   button does not show why. Fix in the release: the director holds the next moment after a games box (60 s, or until
   the table was opened), and #187's sleeping look on the button.
2. **The menu reshuffles as games arrive.** The lab sorts the menu by kind (games against the dinosaur first, then the
   ones alone, then the park's). With the games arriving one at a time, tic-tac-toe (rung 50) would land in second
   place and push who is it, the jigsaw, the song and spot the difference one place on; the jigsaw would push hide and
   seek. A child who cannot read finds a game by its place. **In the real game the menu keeps the order the games
   arrived** (the order of `save.unlocked`): a new one always comes last, the others never move in reading order (the
   grid still reflows its rows as it grows). The lab may keep its kind order.
3. **Every later gift moves up to 8 boxes later.** The jungle from box 65 to 73, the island from 86 to 94, every gift
   about an hour later for a keen child, an hour and a half for a casual one (section 4). Prices go by the box count,
   so no box costs more than the same box number does today (save-compat pins 1–62); the eight extra late boxes cost 27–29 stars each. That is in line with the owner's 10-hour
   target (#112: grow by adding things that arrive), but it is a change to the late game worth a look.
4. **A park with everything gets eight games in eight boxes** (in 72 minutes of play for a keen child, 104 for a
   casual one, section 4): a row of games, one at a time. Decision 5.
5. **Hide and seek arrives in whatever place he is in**, maybe one with a single dinosaur. hide.md's "alone in a place"
   fix covers it; the play-test-3 fixes (everybody hides, nobody stuck behind a rock, the counter) must be in before
   its rung is released.
6. **An older cached copy** drops the button flag and the new skills' counts: healed by deriving the button, one more
   hand at worst. It refuses a link from the new copy until it updates: as for every new gift.
7. **His levels do not cross devices** (`save.games` is not in the link): the opponents start easy again on a new
   tablet. Two or three games to find him again; decision 7 removes it.
8. **The games pull him away from the babies** (the #186 dead end). Here only partly answered: the games are bought
   with care stars, and each next game needs boxes, so a child who only plays the table gets no further games. What a
   game itself pays is economy.md's. If the egg fallback (#186) is paid in stars, his boxes (and so his first game) come
   a little later: run the pace again with both in.
9. **A game is dropped after the release.** Its id stays in `unlocked` (and in `LINK_IDS` for ever); the table must
   skip ids it does not know, and the guard must not count a missing game as "a game came" for ever (it reads only ids
   of games still in the ladder).
10. **Nothing in his park changes on release day** (he is most likely below box 22). If the owner wants the nephew to
    see the games soon, that is decision 1 (an earlier first rung), not a special case for old parks: a special case
    would make his park different from a new one in a way no test sees.

## 6. What to build

In this order; each step keeps `main` playable (an empty games list is today's game). (30 Dec 2026: built as said in
"Decided, and what was built" at the top; steps 1 and 9's rungs and catch-up became the play-clock track; step 8 and
the per-game skills of step 2 in phase 2, "Section 3 as built".)

1. **`src/ladder.js`**: the eight ids in `UNLOCK_ORDER` at rungs 22, 26, 31, 35, 40, 45, 50, 58 (for a wave, only the
   ready ones; the others' rungs stay free); `GAME_GIFTS` (gift id → the table's game id: `tictactoe → ttt`,
   `fourrow → connect4`, `hideseek → hide`, the rest the same); `GAME_GAP = 2`; and the choice itself as a pure
   `nextGift(unlocked)` (today's toy rule plus the game gap), so the node tests and pace call it without a game.
2. **`src/engine/save.js`**: append the eight ids to `LINK_IDS`; `'games'` to `OPEN_KEYS`; `table`, `gamePick`,
   `gMemory`, `gWhois`, `gHide`, `gJigsaw`, `gSong`, `gSpot`, `gTtt`, `gFour` to `SKILL_IDS` (after `dig`, which the
   play-test-3 fixes add). No version.
   (Decision 7: one optional element at the end of the link's list for the games' levels and his mark.)
3. **`src/game.js`**: `_nextUnlock` calls `nextGift`; `applyUnlock(id)` for a game id: into `unlocked` and `fresh`, the
   picture's flight to the games button, `openUp('games')` the first time, a cheer, and the director's hold until the
   table was opened (60 s at most); `Game.start`: any game unlocked → a quiet `openUp('games')` (heals a flag an older
   copy dropped); `openTable` opens when `labOn('games') || opened('games')`.
4. **`src/scenes/table.js`**: the menu lists the games he has, in the order they arrived (the lab slot: all, as now);
   the game modules load when the first game is unlocked (today `loadLab` loads them only in the lab); a game id it does
   not know is skipped; `T.teach(cue)` (a coach cue in the table's mode, with the game's skill); a finished game counts
   `coach.done(<its skill>)`; the hand on a fresh picture; `coach.done('gamePick')` on a start from the menu.
5. **`src/scenes/reward.js`** (`_openGift`): a game id shows the game's picture as a flat card (as a place's picture).
6. **`src/ui/hud.js`**: `_openBtn('games')` is the games button; `refresh()` shows it by `opened('games')` (or the lab);
   the glow again when a later game arrives; asleep while the table cannot open (#187).
7. **`src/ui/coach.js`**: `SKILLS` for the new skills (need 2); `ARRIVE_SKILL.games = 'table'`; the games button in the
   quiet-moment order (the hand over the table already works for the dig).
8. **The games' first-game lessons** (section 3): memory and tic-tac-toe in `table.js`; `whois.js` (its first round;
   the dig's rub is already being built), `jigsaw.js` (the glide), `song.js`, `spotdiff.js`, `connect4.js`, `hide.js`.
9. **Tools and scenarios**: `tools/save-compat.mjs` (the checks below; a fixture: a park with games and its
   `save.games` records); `tools/pace.mjs` (a mark "game <id> arrived" per game; a `FROM=<save.json>` start, so an old
   park can be paced); `dev/scenarios.json`: `games-first` (a park one box before rung 22, the meter nearly full),
   `games-catchup` (40 boxes, no games), `his-park` (4 dinosaurs, 8 boxes, a baby at 4 xp); the "everything" scenario
   takes the games through `"*"` by itself (look at the steps that use it).
10. **Notes** in the same commit: `state.md`; `game-loop.md` ("When things arrive" gets a row, "The gift ladder's
    order" the games' rule and rungs); `games/README.md` (the release plan: done or changed); `architecture.md`
    (`OPEN_KEYS`).

## 7. What to test (node first)

**Pure, in `npm run check`** (tools/save-compat.mjs, under a second):
- the ladder's shape: every game id in the ladder, inside rungs 20–59 of it (20–60 %), in the release order, never next
  to a toy, a place or another game, at least 3 rungs apart; every game id in `LINK_IDS`, lower-case letters only, not an
  outfit, toy, decoration, place, sight or species; today's checks still pass (toy gaps, places in order, rungs 1–3);
- the catch-up, for every park depth N = 0 … 90 on the pre-release ladder (a frozen copy of today's 90 rungs in the
  check, like `FIRST_LADDER`), opening boxes with `nextGift` until nothing is left: every game arrives, in ladder
  order; while anything else is missing there are at least `GAME_GAP` other gifts between two games; a park below box
  22 gets each game at the same box number as a new park; the toy rule still holds; a park with everything gets memory
  first (these are `catchup.mjs`'s numbers in section 2, as assertions);
- prices: no box number costs more than it does today (the existing pin).

**The real game in node** (`tools/sim/*.test.mjs`, seconds):
- an old save at 30 boxes (fixture), started: the meter fills, the box lands and opens; the reveal has a game id;
  `open.games` is set, the games button is not hidden, the coach wants `arrive:games` with skill `table`; for the next
  60 s no nest or box lands; `openTable()` opens with exactly one picture (memory); `learn.table` counts;
- a save with a game in `unlocked` and no `open.games` (what an older copy writes): the button is there after start,
  with no hand;
- the lab stays a lab: a save carrying `labs: ['games']` outside a slot shows no button and no games (today's browser
  check, ported);
- the link: `encodeSave` → `decodeSave` keeps the game ids, their order, the `games` bit and the new skills' counts;
- a park with everything (`allDone`, 400 stars): after start the stars are one box's worth, and that box holds memory;
- the table skips a game id it does not know; the menu's order is the order of arrival.

**Pace** (`tools/pace.mjs` extended as in step 9 of "What to build"):
`node tools/pace.mjs 600 1` for the three children, and `FROM=` starts at 8, 30 and 60 boxes and from "everything";
compare with section 4. Watch: the first game box per child, the gaps between games, "every gift unlocked", the
longest stretch without an event.

**Browser** (the full suite's games section, for what node cannot see): the reveal's card, the hand drawn above the
table, one step per game for its first-game lesson. `node tools/monkey.mjs` once on `games-first` (a toddler mashing
through the release moment).

## 8. What the owner must decide

0. **A fact first:** how many presents his park has opened (`save.rewards`: a session can read it from a link of his
   park with `decodeSave`, or you from `game.save.rewards` in the browser console on his tablet). Below 21: he gets the games like a new player, the first at his box 22.
   21 or more: his next box is memory and the table.
1. **Where the first game comes.** Recommended: rung 22 (the band's start; minute 103 of play for a keen child, 170
   for a casual one, 223 for one who ignores the wishes; eight dinosaurs in each). Or earlier: rung 12 (minute 46 / 76
   / 102, six or seven dinosaurs), the rest still in the band (the rule and the tutorials are the same).
   Or your first word of 28 Dec, around the third dinosaur (rung 5, minute 8–12): not recommended (the busiest
   learning minutes, and the egg dead end).
2. **Which game first:** memory (recommended, if its easiest board becomes small: levels.md), or who is it? first.
3. **The order of the rest:** who is it, hide and seek, jigsaw, copy the song, spot the difference, tic-tac-toe,
   connect four (recommended), or another.
4. **All eight in the first release, or in waves** (only the ones you have approved in the lab): the rungs are reserved
   either way, and a later wave needs nothing new.
5. **A park with everything:** one game per box, eight in a row as its boxes come (recommended), or a game at most every
   20 minutes of play (a small saved time; the meter waits full meanwhile).
6. **The catch-up gap:** at least two other gifts between two games (recommended), or three (closer to a new park's
   spacing, slower for a park far along).
7. **His levels on a new device:** add them to the link (recommended, small, can come after the release) or leave them
   (two or three games to find him again).
8. **What the box looks like:** an ordinary gift box with the game's picture inside (recommended), or a box of its own
   colour for games (as the holiday boxes have theirs).
