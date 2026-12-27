# Games table (#157 lab): game-design review

Reviewed: `src/scenes/table.js`, `src/dino/opponent.js`, `tools/opponent-sim.mjs`, the hud/game/css diff, the
shots, and three games I played in the browser (a win, a loss, tic-tac-toe). I also ran my own simulations
(`ttt.mjs`, `mem2.mjs`, `mem3.mjs` in this folder). New screenshots: `end-win-memory.png`, `end-loss-memory.png`,
`menu-again.png`.

## Verdict

As a lab it works. The structure is right: a separate table scene, real rules, an opponent that adapts, and
pay that matches free play. That is enough to test the doors and choosing between games. It does **not yet
feel like playing with his dinosaur**. The dinosaur stands small and far away, facing the camera. Its moves
are made by a floating dog-paw icon. It barely reacts to what he does. So today it is a board-game app with a
dinosaur watching. That is cheap to fix, and it should be fixed before the owner judges "does it fit". Two
things in the opponent need a fix too: memory games end lopsided too often, and tic-tac-toe's "two wins in
three" does not hold.

## Findings, most important first

**1. The dinosaur watches the game instead of playing it.** *Fix now.*
- *What is wrong.*
  - The camera shows the whole body, standing and small (about 130 px tall on a phone), looking at the lens.
  - On its turn it plays a generic sniff or peek, and a mammal paw icon glides over the cards.
  - It never looks at a card. It does not react to his miss. It makes no sound of its own.
  - "Whose turn" is shown by a 2-D portrait ring next to the real 3-D dinosaur.
- *Why it matters.* The design's whole case for building this is that the player across the table is *his own
  T. rex*. A dinosaur-mad 3-year-old will also notice that a T. rex print has three toes, not four pads.
- *Change (all cheap).*
  - Frame it chest-up, with its body behind the table edge. The Brachiosaurus shot already looks like this
    by accident. Then its head and eyes are big enough to read.
  - On its turn: point `lookTarget` at a low point in front of it, shifted to the column of the card it is
    picking. It leans in, gives a "hmm" in its own voice (`audio.voice`), and only then flips the card.
  - On his turn it sits back and looks at the card he turns. His miss gets a small "ooh" (a peek), and his
    pair gets the cheer it already has.
  - Use its own footprint as the marker: three toes for theropods, round for long-necks.
  - When a pair is found, say the dinosaur's name, as the album does (`speech.say(dinoText(sp).say)`).

**2. The end of a game is unclear, and the win looks like the dinosaur's.** *Fix now.*
- *What is wrong.*
  - When **he** wins, the confetti bursts from the dinosaur (`fx.confetti(A.pos…)`), so it reads as the
    dinosaur winning.
  - The piles are neat stacks 6 px apart, so 2 cards and 4 cards look the same (see `end-win-memory.png`).
  - After 3.2 s everything vanishes into the menu.
- *Change.*
  - Put the confetti over his side. The dinosaur turns to him and claps (`cheer`).
  - Fan each pile into a column, so the bigger pile is taller.
  - At the end, count **his** cards out loud with the existing `n1…n10` clips (as catch does). Never say the
    difference.
  - On a draw or tie, both rings glow and both cheer.

**3. Taps do nothing at the wrong moment.** *Fix now.*
- *What is wrong.* A tap during the dinosaur's turn, on a face-up card or on a taken square does nothing at
  all. I checked this in the browser.
- *Why it matters.* It breaks pillar 1 ("every touch does something"). It is also exactly the moment he learns
  to take turns.
- *Change.* The card wiggles, and the dinosaur looks at him and lifts a paw ("my turn"). Design §2 already
  specified this.

**4. Memory often ends lopsided, and a weak child often goes home with nothing.** *Fix now.*
- *What is wrong.* At 3 pairs, 46–63 % of games end with one side holding no pairs at all. A child who
  remembers 0–30 % of the cards loses **with zero cards** in 16–20 % of all his games. That is more than half
  of his losses.
- *Why it matters.* Losing with nothing is the harshest result a toddler can get.
- *Change.* While he has no pair and the dinosaur has at least one, the dinosaur plays at skill 0 (`recall` and
  the on-purpose miss in `secondCard`). Its last two cards are still forced to match, so the rules stay real.
- *Simulated (`mem3.mjs`).*
  - Zero-card losses drop to 0–1 %.
  - His win rate stays 64–74 %.
  - The random tapper's game gets longer: 11 → 17 turns, about 70 s.
  - Add "lost with 0 pairs < 3 %" as a check in `opponent-sim`.
- *Tried and rejected.*
  - Narrowing the keep-it-close threshold to 1 pair makes it worse (s rises).
  - Starting at 4 pairs helps only a little and makes the weak child's game 18 turns long.

**5. Tic-tac-toe's "about two in three" is an artefact of how the simulation counts.** *Owner decides; part is fix now.*
- *What is wrong.* `opponent-sim` counts a draw as half a win. Counted honestly, at games 11–30:

  | Child | Wins | Draws | Losses |
  | --- | --- | --- | --- |
  | q 0.3 | 42 % | 29 % | 28 % |
  | q 0.6 | 45 % | 33 % | 23 % |
  | q 0.9 | 44 % | 40 % | 16 % |

  - This is built in: a draw does not move s, so the up 0.05 / down 0.10 steps settle at 2 wins to 1 loss
    among the decided games.
  - Lowering the win and block floors changes nothing. I tested it (`ttt3.mjs`).
- *Change, fix now.*
  - Make a draw read as a happy shared ending (see finding 2).
  - Print plain wins, draws and losses in the simulation.
- *Change, owner decides.* If he should win more often outright, use tic-tac-toe-only steps of up 0.04 / down
  0.12 (3 : 1).

**6. Choosing a game: the order changes, and the park door opens on an empty table.** *Fix now.*
- *What is wrong.*
  - `showMenu(last)` moves the game just played to the front. A child who cannot read finds things by where
    they are, and they move.
  - From the park button, the first screen is an empty table under an empty park (`phone/tablet-3`). He must
    pick who plays, then what.
- *Change.*
  - Keep the order fixed, and mark the last game in place (the yellow ring is already there).
  - From the park, seat a dinosaur at once (the last partner, else the nearest), so the games show straight
    away. Keep the faces row so he can swap partners.

**7. Two doors, watchers, and crowding.** *Owner decides; the watchers are fix now.*
- *What is good.* The separate scene does what the owner wanted. The park's buttons go, wishes and presents
  wait, and the close-up stays uncluttered.
- *The park button.*
  - It adds a fifth round button at the top right, against rule 5 (one new thing at a time).
  - In return, it is the natural home for "who plays, and which game".
- *The close-up door.*
  - It is the natural "play with *this* one".
  - It puts the games picture **ahead of** the item the dinosaur wants in the play pocket. Put it after that
    item.
- *Recommendation.* Keep both doors for the play test and watch which one he uses without help. Release only
  one, arriving as a gift.
- *The watchers.* The dinosaurs called over to watch can walk into the shot. In `tablet-8-ttt` the T. rex
  covers half of the Triceratops he is playing. That is the crowding the owner feared. Seat them out of
  frame, or do not call them at the table (`gatherAudience`).

**8. Adding more games.** *Owner decides on scope; fix the code when the third game comes.*
- *What scales.* "Pick who → pick a game → play → back to the menu" works for any turn-based board game.
  Connect-three (5×4) reuses the record, `endGame`, the turns and the marker. The picture row fits 4 games
  even on a phone (about 100 px each).
- *What does not fit.* Hide and seek is not a board game and has no turns. It belongs in the park (#21 style),
  not in this menu.
- *Before game three.*
  - Split `table.js`: it now has `memory ? … : …` branches in about 8 places. Make each game an object with
    `deal`, `tap`, `dinoMove`, `over`, `result`, `layout` and `pic`.
  - Show only the games he has, each arriving on its own, so the menu never fills with pictures at once.

**9. Pacing and idle.** *Mostly fine.*
- *Turn timings.*
  - Its turn takes about 2.75 s until both cards are up, then 2.0 s to look.
  - His miss shows for 1.6 s, a pair for 0.9 s.
  - This matches the critique's limits (under 3 s, about 2 s to look).
- *Idle.* The wiggle at 20 s, the sweep at 45 s and the menu closing after 30 s are all right.
- *Two cheap gains.*
  - When the menu comes back, the dinosaur looks at him and hops, so "again?" comes from the friend, not
    only from a glowing picture.
  - Giggle only when the card was turned in the last turn or two (critique #9). At low skill, late in a game
    every card has been seen, so it now giggles on every turn.

**10. The loop is safe; how long he stays is the open risk.** *Owner decides.*
- *Why it is safe.*
  - `a.reward('game', 1, 60)` uses the park-wide 30 s star clock, so it is never faster than free play.
  - Wishes pause at the table, so the table pays more slowly than the park. It cannot be farmed for stars.
  - Win and loss pay the same, and the star flies to the hidden meter, so a loss costs nothing visible.
- *Small quirks.*
  - The 60 s cool-down is per dinosaur. A quick tic-tac-toe game with the same partner often pays nothing,
    while switching partners pays each one. Both are harmless.
  - Growth earned at the table waits, and the growing-up show plays when he leaves. That is nice, but check
    it in the play test.
- *The real risk is time.* There is no cap on rounds. In the play test, count rounds per sitting, and check
  whether he answers wishes afterwards.

**Smaller points**
- His "apples" are the green fruit icon, which looks like a melon. A red apple would match "my apples, your
  footprints".
- On a phone the cards are about 62×80 px at every number of pairs (the height limits them). That is above
  the 50 px minimum, but check that two similar species stay easy to tell apart.
