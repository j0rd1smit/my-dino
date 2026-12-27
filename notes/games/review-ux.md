# UX review: the games table lab (#157)

I read the toddler rules, `state.md`, the games design and its critique, and `table.js`, `opponent.js` and the wiring in `game.js` and `hud.js`. Then I played it myself with real touch input (CDP touch events, not synthetic PointerEvents), as a phone held sideways (740×360) and a tablet (1180×820). The driver is `work/drive.js` and my screenshots are `phone-*.png` and `tablet-*.png`, all in this folder.

## 1. Recommendation: play at a separate table, but go in through the close-up (door A). Drop the park button (door B) after the play test.

The owner is right that the **game itself** must not be played inside the close-up's layout. The build proves it. With every button gone, a phone held sideways still has only a 180 px-high table, and the tic-tac-toe cells are already at the 50 px minimum (55 px). Add the faces column, the rail and an open pocket and the board would drop below the minimum and sit on the dinosaur's legs.

But look at what the "separate scene" actually is: the same park, the same dinosaur facing him, the others around. It looks like a close-up. It feels calm because the buttons are gone, not because it is another place. So the only real question is the door.

**The close-up is the better door:**
- A game is *playing with one dinosaur*, and that is what the close-up already is (catch, tricks).
- Who plays is already decided.
- The ✕ brings him back to the same dinosaur. That is a loop he already knows.
- It adds no button to the park and no new menu level.

**Door B costs more than it gives:**
- It adds a sixth round button to the top row.
- It opens a "pick who" screen where the top half is an empty forest: the dinosaurs are hidden behind the table edge (`tablet-3`).
- Then a second row of choices appears. That breaks "one level of menus".

Door B's only real advantage is that he finds it easily. Door A can get that cheaply: announce the pocket picture the way a new trick arrives (the fresh glow and the coach's hand once), or with the gift box from the design. Keep both doors for the play test, watch which one he finds without help, then remove B.

**Choosing between several games works.** Two big pictures (94 px on a phone, 170 px on a tablet) that show the games themselves, with his own dinosaur on the memory card, are clear. A row like that holds three, maybe four, games. Beyond that it becomes a menu. One condition: the pictures must stay in fixed places (finding 5).

## 2. Findings, most important first

1. **A resting palm makes every tap do nothing, with no reaction at all.** *Fix now.*
   - What I saw: one finger rests on his side of the table (or anywhere on the board) and a clean tap on a card does nothing. Checked on both sizes. The game's pictures are blocked the same way. The cause is `fingers.size > 1` in `table.js`: a finger that rests counts forever.
   - Why it matters: a 3-year-old leans on the tablet with his other hand. To him the game just looks broken, and he gets stuck.
   - Fix: treat it as a palm only when two fingers come down within about 150 ms of each other (#137's clean-tap idea). Or count only fingers that are on a card, a square or a picture. A finger that rests somewhere else must never block.

2. **The "your turn" signal looks like "tap me", and it sits on a button that does nothing.** *Fix now.*
   - What I saw: his turn is shown by the pulsing yellow ring and the `want` wobble. That is the signal the door, the tiles and the pocket pictures use to ask for a tap. His badge also shows the coach's pointing hand ("tap here"). So on his turn the most eye-catching thing is a badge in the corner, and tapping it does nothing. On a phone it is also far from the cards he is looking at.
   - Fix: show the turn on the board itself. On his turn the face-down cards or free squares breathe gently. On the dinosaur's turn the board dims a little and the dinosaur leans in. Keep the badges still (a soft ring, no wobble). Replace the hand with his own mark (finding 9).

3. **Touches the game ignores get no answer at all.** *Fix now.*
   - What gets ignored: a card or square tapped during the dinosaur's turn; a face-up card; a taken square; and the dinosaur itself. A touch on the top half of the screen does nothing at the table, because `game.js` returns early in mode `table`.
   - Why it matters: it breaks pillar 1 ("every touch does something"), and a toddler learns "it's broken" rather than "wait".
   - Fix: the tapped card or square wiggles (the `.wiggle` CSS already exists). During its turn the dinosaur holds up a paw ("my turn"), as the design said. A tap on the dinosaur is a hello: a giggle or a little wave.

4. **He cannot tell who won.** *Fix now (the cheap parts).*
   - Confetti bursts over the dinosaur even when he wins, so it reads as the dinosaur's party.
   - The win pulse is the same as the turn pulse.
   - The piles are stacks offset by 6 px, so 2 pairs and 1 pair look alike (`phone-d-end`, `tablet-d-end`).
   - After 3.2 s everything is gone. Nothing counts his pairs.
   - Fix for his win: stars or confetti from **his** pile, his cards fan out in the middle, the dinosaur turns to him and claps, and the voice counts his pairs (the clips exist; this is in the design). Keep the dinosaur's kind win as it is (a hop, then a nuzzle). Give the end about 4–5 s.

5. **The game pictures change places after every game.** *Fix now.*
   - `showMenu(last)` puts the game he just played first. A child who cannot read finds things by where they are ("the cards are on the left").
   - Fix: keep the order fixed and make the last game glow where it is.

6. **The others crowd the picture at the table.** *Fix now.*
   - `gatherAudience` leaves them in shot. In tic-tac-toe on the tablet, the T. rex's head is over the Triceratops and the Brachiosaurus stands behind it (`tablet-8`, `phone-8`). This is exactly the crowding the owner fears, and a watcher's head can be mistaken for the player.
   - Fix: at the table, send the others out of the picture, and let them cheer only at the end.

7. **Door B's pick screen looks empty, and it adds a second step.** *Owner decides (goes with the recommendation).*
   - The camera stays put until he picks a face, so the dinosaurs sit behind the table edge. Three 58 px faces float on a big empty table, then a second row appears.
   - If B stays, seat someone straight away (the one he last touched) and show the other faces down the left edge to switch, as the close-up does.

8. **Tic-tac-toe is at the minimum size on a phone, and a mis-tap is permanent.**
   - Cells are 55 px, and the board is 165 px wide on a 740 px screen with big empty sides.
   - Fix (*fix now*): for tic-tac-toe, raise the table to about 40 % of the height (cells about 70 px), or make the cells wider than tall to use the empty sides.

9. **His mark and its mark are not clear.**
   - His fruit is a small green melon on brown wood, and his badge shows a hand, not the fruit. Its mark is a round pet paw, the same shape as the marker for its moves.
   - Fix: a big red apple (*fix now*), and each badge shows that side's mark. Later, the species' own footprint.

10. **The dinosaur's paw marker covers the card it turns over.**
    - It lands on top of the card's face (`phone-7`), so he cannot see what it found.
    - Fix: slide it to the card's corner, or fade it before the flip. *Fix now.*

11. **Door A's picture does not say "game" to him.**
    - A green card plus a grid, in among the tricks. Two options:
      - Announce it as described in section 1.
      - Put one picture per game straight into the play pocket. That saves a step, but the pocket gets fuller (it already shows 7 on a phone).
    - *Owner decides.*

12. **The ✕ goes back to the close-up with the play pocket closed.**
    - Open the play pocket on return, so "again" or "something else" is one tap away. *Fix now.*

## What already works

- **Ways out.** The ✕ leaves cleanly from both doors, and a palm on the ✕ does not close it.
- **Walking away.** If he walks away, a card wiggles after about 20 s, the game is swept after about 45 s, and the table closes about 30 s later. Nothing gets stuck. Night closes the table.
- **Card sizes.** Cards are 142×184 px on a tablet and 61×80 px on a phone.
- **No reading.** Nothing needs reading.
- **The park waits.** Nothing is asked of him in the park while he plays.
