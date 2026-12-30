# What the games pay: one design for stars and growth (#217, decided by the owner)

30 Dec 2026. **The cap on growth and the game wishes are built** (with the release, #191 phase 2: "What was built", at
the end); the prizes after ten games are not yet. It brings together what was already proposed in `pt3/economy.md` part 2, the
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
wish pays once, to the dinosaur that asked; a game below the threshold pays nothing, also when a dinosaur asked for it
(the wish runs on); two hours at the table bring no egg closer.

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
- **Paid once, to the one that asked** (`Table._payGame`): a finished game played well whose kind is the friend's game
  wish ends the wish (`wishes.did`): its star and 2 growth (×`BABY_RATE` for a baby), the cap refilled (`Wishes._pay`),
  instead of the game's own star. Hide and seek: `HideSeek._end` (its friend is the one he played with; `sig.wish`).
  Below the threshold, left early or played at random: nothing, and the wish waits in the park with its bubble. Another
  game than the one asked for pays its own star (the cap) and the wish runs on.
- **Checks**: `tools/sim/game-wish.test.mjs` (when one may come, each guard; bubble → table → pay; left early and mashed:
  nothing; hide and seek left, played badly, played well; another game; the close-up; the cap 1/1/0 1/1/0 1/1/0 0/0/0 and
  the refill; two hours at the table: every egg clock as it was, 3 growth and 3 stars). Pace: `tools/pace.mjs` answers
  them (the table opened from the bubble, 60–120 s there, then the game's end as a stub) and plays free games (one
  table visit in three it starts itself, one game, paid as a game played well); numbers in `notes/game-loop.md`, "The
  games".
- Not built: the prizes after ten games of a kind played well (decision 3).
