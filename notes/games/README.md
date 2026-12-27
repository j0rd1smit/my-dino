# Games with the dinosaurs (#157): the lab

**Status (27 Dec 2026): a lab, not released.** Only in a test slot: `/?try=games` (dev/scenarios.json, id `games`), or a
copy of a real park with `?slot=<name>&labs=games#s=<link>`. `Game.labOn('games')` is false whenever there is no slot, so
the child's own park can never show it, whatever a save or the address carries (checked in the full suite, section `games`).

## What is built
- **The games table** (`src/scenes/table.js`): a scene of its own, mode `table`. The park's buttons go (only the red ✕
  stays). The dinosaur stands big in a column on the left (30 % of the width), chest up, its head near the top (the camera
  aims at where its head will be once it faces the camera); the wooden table fills the rest, top to bottom: its badge and
  pile beside the board on its side, his under the ✕. (First version: the dinosaur at the top, the table at the bottom;
  the owner's play test: "a lot of space is used by the sky".)
- **One way in: the park.** A purple button beside the binoculars; the last partner (else the selected one, else the
  nearest) sits down at once; the faces on the table swap who plays. (A picture in the close-up's play pocket was tried
  and dropped by the owner: "an odd menu fit alongside the tricks; park to menu is good enough".)
- **Choosing a game:** two big pictures, always in the same order (memory, tic-tac-toe); the one just played glows in place.
- **Memory:** dinosaurs on the cards (his own first, then the other species), **5 to 15 pairs**: one more after he beats
  a dinosaur at s ≥ 0.5, one fewer after 3 losses in 4 (owner: 3–6 was "far too little to make it remotely interesting").
  The grid is the one that gives the biggest cards (15 pairs on a phone: cards about 50 px wide). A pair is another go and
  its name is said; the piles grow into columns; at the end his pairs are counted out loud.
- **Tic-tac-toe:** his mark against its own footprints (three toes; round for the six round-footed species).
- **His mark:** a tap on his badge goes round an apple, a heart, a star and a flower (saved, `save.games.mark`; on the
  board too). It shows in both games.
- **Turn and turn about** who starts (owner: "I should sometimes also be able to start"; it used to be the loser).
- **The dinosaur plays:** it looks at the card it picks ("hmm", its own voice), its footprint comes onto the card's
  corner, it watches the card he turns, giggles only at a card it just saw, cheers his pair, a kind winner (hop, nuzzle)
  and a happy loser (claps). His turn the cards breathe; its turn the board dims.
- **Every tap answers:** a card or square that cannot be used now wiggles; during its turn it holds up a paw; a tap on the
  dinosaur is a hello. A palm (two fingers within 150 ms) does nothing; a finger resting on the table blocks nothing.
- **The opponent** (`src/dino/opponent.js`, pure): one skill `s` per game. His loss: `s −= step`; his win: `s += step/2`
  (so it settles where he wins about two in three); a draw nothing. **The step finds his level fast** (owner: "he should not
  get bored by always winning before he loses sometimes, same the other way around"): it starts at 0.3, shrinks ×0.6 each
  time the result turns (a win after a loss or the other way round), never below 0.1, and grows ×1.5 after three wins in
  a row (he got better). Starts at 0.2 (tic-tac-toe 0.1). Two losses in a row play 0.15 easier; a game he leaves while
  behind counts as a loss. Memory: remembers a seen card with chance s; guesses wrong on purpose with chance 1 − s; plays
  at 0 while he has no pair and it has one. Tic-tac-toe: takes a win 0.3 + 0.6·s, blocks 0.15 + 0.7·s, likes the middle
  s, else (chance 1 − s) a square that builds nothing of its own.
  `tools/opponent-sim.mjs` (in `npm run check`) plays it against simulated children, 400 runs × 30 games each, and also
  checks the streaks. Measured (28 Dec 2026): his first loss comes in game 2–6 (median), the longest run of wins in a row
  is 3–5 (median; 5–7 for one run in ten), losses in a row at most 2–3 for one run in ten; games 11–30: 57–64 % his
  (a draw counted half). Memory pairs after 30 games: a child who remembers nothing stays at 5; one who remembers 70 %
  reaches 15.
- **Pays a little growth, no stars** (`G.reward(a, 'game', 1, 0)`). It used to pay like free play (a star per 30 s): the
  stars waited while he played and the presents came all at once when he left, "unearned" (owner).
- **Saved:** `save.games = { memory, ttt, with, mark }` and `save.labs`, kept by sanitize's keepUnknown (no version
  change; the transfer link does not carry them).

## Documents
- [design.md](design.md): the first design (fit, games ranked, the opponent, the flag). [critique.md](critique.md): its critique.
- [review-ux.md](review-ux.md), [review-design.md](review-design.md): the UX and game-design reviews of the first build.
  Their "fix now" points are in; the rest is below.
- `sim/`: the critic's simulations.

## Open, for the owner's play test
- Where it comes on the unlock tree, when released: the owner wants it "relatively early, not after many hours".
- Stars: games pay none now. The owner's idea of a short boost to star earning afterwards is open (a child cannot see
  a boost, so its worth is doubtful).
- Tic-tac-toe: counted plainly he wins about 40–46 %, draws 27–43 %, loses 18–29 % (the sim counts a draw half).
- Known: right after the table opens the camera glides for about three seconds, and the watching dinosaurs can still be
  walking out of the picture.
- Before a third game: split table.js into one object per game (deal, tap, dino move, over, result, layout, picture).
  Hide and seek is not a table game (it belongs in the park, like the games they play themselves, #21).
