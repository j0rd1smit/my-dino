# What the games pay: one design for stars and growth (#217, decided by the owner)

30 Dec 2026. **All of it is built**: the cap on growth and the game wishes with the release (#191 phase 2), the prizes
after ten games of a kind played well the same day (#217 decision 3; "What was built", at the end). It brings together what was already proposed in `pt3/economy.md` part 2, the
owner's answers since then (#180, #186, #214), and the release (`pt3/release.md`, #191). **The owner said yes to all four
questions the same day**, with one change: a game's prize comes after **10** games of that kind played well, not 3
("Decided", at the end).

## What the owner asked for

- "Rewards should be earned for doing it well" (#180): a threshold decides whether a game earns anything (#214).
- Earn something, never "you earn nothing here"; no pile of presents waiting after a game session; not all the
  dinosaurs growing at once; maybe special gifts only from games (play test 3).
- Games must not become the way round caring for the baby. With #186's change, the next egg comes when **any** of (at
  most) two babies grows to a kid, so growth for a baby from a game brings the next egg closer. It has to stay care.
- A boost to the park's stars after a game was tried and dropped (28 Dec).

## Today (lab only)

| A finished game | Pays |
| --- | --- |
| any (win, lose or a draw; with or without help) | 1 growth for the friend (×`BABY_RATE` for a baby: 0.5–1.5) and 1 star while the cap allows |
| the cap | 3 stars (`GAME_STARS`, table.js), then none until he does a wish for any dinosaur in the park |
| tapped at random (#180) | the party only |

Growth is not capped. For comparison, a wish he does pays 2 growth and 1 star (`Wishes._pay`).

## The recommendation

**Games pay only when played well, through a small shared cap. The big pay comes when a dinosaur asks for a game.**

| A game … | Pays |
| --- | --- |
| below the "played well" threshold (#214: random tapping, no tune copied, misses per find over the limit …) | the party only, the same as today's random game |
| played well, that he chose himself | while the cap allows: 1 star and 1 growth for the friend. **The cap covers growth too** (new): 3 games' worth, then only the party until he does a wish in the park |
| played well, **that a dinosaur asked for** (a game wish, R1 in `pt3/economy.md`) | that dinosaur's wish is done: 1 star and 2 growth for it, as any wish; the cap refills (it is care) |
| R2: the tenth game of a kind he played well (the owner: 10, not 3) | that game's own prize, once (a crown, a medal …), off the ladder |

Why this one:
- **Earned**: nothing below the threshold, and the threshold is about how he played, not whether he won, so a fair
  loss against a grown-up's level still counts (connect four at the top is a 50/50 fight).
- **No pile and no mass growing**: with the cap on growth too, an hour of free games grows the park by 3 points at most
  (a baby becomes a kid at 20, `XP_KID`) and pays at most 3 stars before he cares again.
- **Tied to caring**: what a game pays beyond the cap comes through a dinosaur asking for it. A baby that asks for a game
  and gets it is cared for, in the form he likes; that is how a child who loves games is led back to the baby. At most
  one game wish per 10 minutes of park play, never with a present waiting, never at night, only for a game he has.
- **Fits the release** (#191): a newly arrived game can introduce itself as its first game wish ("Rex wants to play
  this with me!"), the ordinary gift box brings the game, the wish brings him to it.
- **Fits two babies** (#186): free games give a baby at most 1.5–4.5 growth before he cares again (3 games × its
  `BABY_RATE`; a kid is at 20), so the egg is never reached by games alone; the 45-minute second-nest clock and the
  background growth count park play only, as now.

A game the friend helped finish (#211: the friend's last step) pays as a played-well game: it is the friend helping, not
a mistake, and nothing for him to fail. It only leaves his level alone.

## Questions for the owner

1. **Game wishes (R1)** as the main pay for games: yes? (Recommended: yes.)
2. **The cap covers growth too**: free games give at most 3 growth points before he cares again? (Recommended: yes.)
3. **Prizes only from games (R2)**: one prize per game, nine in all, for the third game of a kind he played well. Yes or
   no, and are these right: a crown (tic-tac-toe), a medal (memory), a tower (connect four), a magnifying glass (who is
   it), a jigsaw rug (jigsaw), a bell tree (copy the song), round spectacles (spot the difference), a peekaboo bush (hide
   and seek)? (Recommended: yes, as listed; built after the release, not with it.)
4. **A game the friend helped finish** pays like any played-well game? (Recommended: yes.)

## Decided (the owner, 30 Dec 2026, on #217)

1. Game wishes: **yes**. 2. The cap covers growth: **yes**. 3. Prizes: **yes, as listed, after 10 games of that kind
played well** (counted per game in its record; built after the release). 4. A game the friend helped finish pays as
played well: **yes** (and leaves his level alone, #211; built in the level rule's `helped` ending).

## What to build (the cap and game wishes with the release, #191; the prizes after it)

As `pt3/economy.md` "What to build" items 1–4, plus: `_payStar` pays growth only while the cap allows; every pay goes
through the "played well" gate of #214. Node checks: the 4th free game pays nothing; a wish done refills the cap; a game
wish pays once, to the dinosaur that asked; a game below the threshold pays nothing, but a wished game played through
badly (not at random) does the wish (#239, below); two hours at the table bring no egg closer.

## What was built (30 Dec 2026, #191 phase 2)

- **The cap covers growth** (`Table._payStar`, `src/scenes/table.js`): a finished game played well pays the friend a star
  and a growth point while `save.games.stars` (3, `GAME_STARS`, `null` = full) allows, and nothing at all once it is 0.
  Every pay still goes through the "played well" gate (#214: the callers' `sig.star`).
- **Game wishes** (`src/dino/wishes.js`, kind `'game'`, item the table's game id): `_can('game')` only in his own park
  (not the lab), with the table there, `GAME_WISH_IN` = 120 s into the visit (`sessT`), `GAME_WISH_GAP` = 600 s of park
  play (`save.playT`) since the last (`save.games.wishAt`, set when one starts), with no nest pending in this area, the
  games button there (`gamesOn`) and the director free for the table (`STAGE.table`: not at night, no box flying or
  waiting, not on the way elsewhere, no scene or show); then, when a dinosaur's next wish is picked (never over a sleepy
  one), one in ten (`GAME_WISH_P`) is a game wish. Never the game asked for last (`save.games.wishK`): when that is the
  only picture ready (a page's first minute: one picture a call), no game wish that time. Back after ten minutes away is
  a new visit (`Game.newVisit`: `sessT` from 0, so its first 2 minutes again; the sleepy wish's minute too). The bubble shows the game's menu picture (`Table.giftPic`; made one a call, used once a second
  old, as the bubble keeps the picture it was first drawn with). Acting it out: a chirp and a hop, and the games button
  wiggles (`hud.nudgeGames`); the coach's quiet-moment hand on the games button (`table:wish#…`, skill `table`) while
  that is not learned. A tap on the bubble: `G.openTable(a, 'wish')`: the table opens with that dinosaur seated, the
  asked game's picture glowing gold (`.ggame.ask`, `Table.asked`; the "again" glow left off). The wish rests at the table
  and in the asker's close-up, where it cannot be answered (as a sleepy or a decoration wish, #135: no bubble, its time
  standing still); it ages and acts only in the park and in other close-ups.
- **Paid once, to the one that asked** (`Table._payEnd`): a game whose kind is the friend's game wish, played with a
  reasonable try, ends the wish (`wishes.did`): its star and 2 growth (×`BABY_RATE` for a baby), the cap refilled
  (`Wishes._pay`), instead of the game's own star. Hide and seek: `HideSeek._end` (its friend is the one he played with;
  `sig.wish`; any dinosaur that hid in it, as everybody hides). **A reasonable try** (the owner, 1 Jan 2027, #239: "The
  wish should be to play the game. If he at least reasonably tried he gets a star. If he didn't play it, got bored or
  something, it should go away. Maybe he does not like the game"): `skill.js` `triedWish`, never tapped at random, played
  well or not (the #214 bar is for the free games' star and the prizes), one of:
  - the game finished with two steps of his own (`ownSteps`: his acts and the song's wrong tries);
  - the song's kind end (three misses of a tune): two steps and a tune copied, or `LONG` s of the game (a first-timer who
    gets none right while the tune is played to him again and again); three stones mashed in about ten seconds are no
    try, also with a right note by luck (one stone in three: a right note alone let most mashers through, the review of
    c1e4a60; the song ignores the tapping-along signs, so its random check cannot see a mash);
  - finished with the friend's steps: a step of his that got somewhere (`goodSteps`: a right one, or a turn game's move)
    and `QUICK` s of play (one find of two in spot the difference with the friend's help counts, as it is played well,
    decision 4; one wrong tap and the friend's steps for the rest is no try, and not played well either);
  - hide and seek's five minutes run out, with two steps and `QUICK` s (finds or covers of his own: the pops alone are
    no try);
  - most of it played (`TIRED`, 60 %: its progress, or a turn game's `share`, memory's pairs taken) with two steps and
    `QUICK` s, then the ✕: the level rule's 'tired' (a short try, 'bored', is not).
  No try (left early with the ✕, walked away, mashed through at random, the night, or finished by the friend's steps or
  the pops while he touched nothing): the wish goes with no star and no "oh well" (`wishes.drop`); the next game wish is
  another game anyway (`wishK`). The first build (53d4cef) read "finished" as a try; its review showed the friend's steps
  finishing memory and who is it, and the pops hide and seek, for a child who touched nothing, and it paid. The fix's
  review (8fda496) showed a flat time bar is wrong for short games: the song's low rungs are hardly `QUICK` s of active
  play, so it dropped a child who copied two tunes; the bar is now steps of his own, with time only where the friend
  helped or he left. Its review (da5910b) found the two holes that opened: three wrong stones mashed in the song, and one
  wrong tap in a game the friend finished (both paid, the second also "played well"): a right step is asked there. Until #239 the wish stayed in the park after a game he finished but did not play well,
  which read as "that did not count". Another game than the one asked for pays its own star (the cap) and the wish runs
  on.
- **Checks**: `tools/sim/game-wish.test.mjs` (when one may come, each guard; bubble → table → pay; left early and mashed:
  nothing, the wish gone; who is it with wrong picks: the wish done; hide and seek left (gone), played badly (done),
  played well (done); another game; the close-up; the cap 1/1/0 1/1/0 1/1/0 0/0/0 and
  the refill; two hours at the table: every egg clock as it was, 3 growth and 3 stars). Pace: `tools/pace.mjs` answers
  them (the table opened from the bubble, 60–120 s there, then the game's end as a stub) and plays free games (one
  table visit in three it starts itself, one game, paid as a game played well); numbers in `notes/game-loop.md`, "The
  games".

## What was built: the games' prizes (30 Dec 2026, #217 decision 3)

- **The count** (`src/prizes.js`, `save.games.well`: `{ memory: n, … }` by the table's game id): one more for every game
  of that kind **played well**, the table's own gate for its pay (#214: finished, not tapped at random, the game's own
  number; any friend, any result; a game the friend helped finish counts, decision 4). Counted where every game's end
  comes once: `Table._level` (`sig.star`, which is false for a game not finished; the ✕ during the finale is a finished game,
  also a turn game's ✕ between its last move and its end: `_sigEnd`, a plugin's `over` or `result`; and a game the
  friend's steps finished with none of his own is not played well, `playedWell`) and `HideSeek._end`
  (`res.star`). Left, swept, ended by the night, tapped at random or played badly: not counted. Kept by `cleanGames`
  (`cleanWell`: whole numbers 1 … 9999, any lower-case id, so a newer copy's game is not lost) and carried by the link
  (below). An old save starts at 0 for every game: its records counted finished games, not games played well, and the
  games had only just come out (nothing to make up).
- **The prize** (`Game.wonGame`): at the end of the **10th** game of a kind played well (`PRIZE_AT`), that game's prize,
  **once ever** (a second ten gives nothing): memory a gold **star medal** on a red-and-white ribbon (`starmedal`, neck),
  who is it a **magnifying glass** over one eye (`magnifier`), hide and seek a **peekaboo bush** with two big eyes
  peeking out (`peekbush`; a tap: a rustle and a little green dinosaur's head pops up out of the top, "boo!", with a
  giggle), tic-tac-toe a **crown of noughts and crosses** (`xocrown`: red X's and blue O's on its points, a red velvet
  cap), the jigsaw a **jigsaw-piece rug** (`puzzlerug`: four big pieces, red, blue, yellow and green, a white footprint on
  each; a tap: they hop in turn), spot the difference big round purple **spectacles** (`spectacles`), copy the song a
  little **bell tree** (`belltree`: five bells in the song's colours; a tap: they swing in turn and ring up the scale),
  connect four a **four-in-a-row tower** (`fourtower`: the game's blue frame upright, his yellow four in a row shining; a
  tap: a yellow counter drops in with a clack and the four flash). The outfits fit every species and stage
  (`tools/check-outfits.mjs` sweeps them with every other); the decorations stand in the park like any other (walked
  round; the rug lies flat and is walked over).
- **At most one in a visit** to the table (`Table.prized`, cleared by `Table.open`; a hide-and-seek game started from it
  is part of that visit). A second one due in the same visit is owed (ten or more, not his): it comes at the end of the
  next game of its kind played well in a later visit.
- **Only into a pocket he has** (the holiday things' rule: a wearable needs the dress-up box, a decoration the places
  pocket): the count goes on, and the prize comes with the next game of its kind played well once the pocket is open.
- **His at once**: the moment it is decided it is in `save.unlocked` and `save.fresh` (its pocket's twinkle), and the save
  is stored. The box is only the show of it, so nothing can lose it: a reload, the ✕, night, another friend.
- **The box** (`src/ui/prize.js`, `PrizeBox`): 1.2 s after the end (the party first) a gift box lands on the board (a third
  of its shorter side, 96–180 px; after hide and seek: over the park, once all are let go) and bounces; **one tap**
  anywhere on it opens it, and untouched it **opens by itself** after 4 s (it never waits for him). The prize's picture
  pops up out of it for 1.4 s, then goes where it lives: a **wearable onto the friend he played with** (a sparkle and the
  dress sound; over the park also a cheer and a spin; it is in the dress-up box too), a **decoration to the places
  pocket** (its picture flies to the places tile; from the table, once the table closes and the park shows, also when the
  ✕ cut its box short; when the park does not show (night, the close-up the table came from, the table opened again at
  once) only the tile's twinkle says it is there; it is not put in the park by itself). At the table the box makes the friend do nothing: its own end
  plays on (the sad after his win in full, the owner's play test 2), and no spin comes over the menu. Over the jigsaw's
  finished picture the box does not use up the picture's look: it stays its 5 s untouched after the box goes (the review
  of 30 Dec 2026).
  The table's menu waits until the box is done (at most a few seconds). Cut short, the wearable goes on at once: the ✕ or
  the table closing (on the friend in the park, with its sparkle), the table opening again over hide and seek's box in
  the park, night (no box in the dark: `Game.setNight` gives a box at once, on the board or over the park). Nothing at
  the menu can cut it short (another friend, another game), as the menu waits for the box. Timers: the game's (`G.after`, owner
  the box), not the table's (`Table.start` clears those).
- **Off the ladder**, like the holiday things: no stars, no growth, no rung. `nextLadder` and `gameDue` look past the
  prizes in `unlocked` (the toy rule's last two gifts, the two gifts between games); `giftCount` and `hasAll` already
  counted only the ladder.
- **The link carries both**: the prizes in `unlocked` (their numbers appended to `LINK_IDS`), and the counts as the fourth
  part of the link's last element (`[babies, levels, mark, well]`: his mark, #224, comes third, 0 for binoculars when the
  counts need the place; the counts in `LEVEL_IDS` order, 0 for none, trailing zeros left out; capped at 999). Both,
  because how near each prize is is progress too: a park moved to a tablet the day before its tenth memory would
  otherwise start again at 0. The cost is at most eight small numbers; an older link has no fourth part and opens with
  none, an older copy ignores it.
- **Checks**: `tools/sim/game-prize.test.mjs` (9 checks in his park: the owner's 10; what counts, a random and a left
  game not; the tenth memory, stored before its box shows, the box's steps, worn, the dress-up tile's twinkle, the menu
  waiting, no star or growth of its own (one growth call, the game's), the friend neither cheering over its sad nor
  spinning, a second ten in a later visit, a reload; one a visit and owed (the menu waiting
  for an untouched box), a tap opening it, a pocket closed; cut short by the ✕ (its sparkle in the park) and the ✕
  during the finale, a decoration cut short at each step still flying to its tile; the jigsaw's picture looking on after
  the box; night with a box on the board and over the park; hide and seek's bush over the park, stored the
  moment it is decided, a decoration from the table to the places tile, the table opening over a park box; the four
  decorations' taps), the games section's browser step (`tools/smoke-games.mjs`, phone and tablet: the box lands on the
  board in full, on top and clear of the ✕, a real click opens it, the friend wears the medal),
  `tools/save-compat.mjs` (the count cleaned, nonsense dropped, the link round trip, the ladder unchanged with every prize
  in `unlocked` wherever it stands, the toy rule), `tools/check-outfits.mjs` (every prize an outfit or a decoration that
  builds and answers a tap, numbered in the link, in no other list).

