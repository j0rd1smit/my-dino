# Games with the dinosaurs (#157): the lab

**Status (27 Dec 2026): a lab, not released.** Only in a test slot: `/?try=games` (dev/scenarios.json, id `games`), or a
copy of a real park with `?slot=<name>&labs=games#s=<link>`. `Game.labOn('games')` is false whenever there is no slot, so
the child's own park can never show it, whatever a save or the address carries (checked in the full suite, section `games`).

## What is built
- **The games table** (`src/scenes/table.js`): a scene of its own, mode `table`. The park's buttons go (only the red ✕
  stays), the dinosaur stands behind a wooden table in the top part of the picture, the game is on the table.
- **Two doors, to compare in the play test** (owner: "I'm still leaning toward a complete separate scene since I'm afraid
  it getting crowded"; "convince me" about the close-up):
  - **A, the close-up:** a picture in its play pocket (after the thing it wishes for). That dinosaur plays; the ✕ goes back
    to the close-up with the play pocket open.
  - **B, the park:** a purple button beside the binoculars. The last partner (else the selected one, else the nearest)
    sits down at once; the faces on the table swap who plays; the ✕ goes back to the park.
- **Choosing a game:** two big pictures, always in the same order (memory, tic-tac-toe); the one just played glows in place.
- **Memory:** his own dinosaurs on the cards (the one at the table first), 3–6 pairs; a pair is another go and its name
  is said; the piles at the sides grow into columns; at the end his pairs are counted out loud.
- **Tic-tac-toe:** his red apples, its own footprints (three toes; round for the six round-footed species).
- **The dinosaur plays:** it leans and looks at the card it picks ("hmm", its own voice), its footprint comes onto the
  card's corner, it watches the card he turns, giggles only at a card it just saw, cheers his pair, a kind winner (hop,
  nuzzle) and a happy loser (claps). Whose turn shows on the board: his turn the cards breathe; its turn the board dims.
- **Every tap answers:** a card or square that cannot be used now wiggles; during its turn it holds up a paw; a tap on the
  dinosaur is a hello. A palm (two fingers within 150 ms) does nothing; a finger resting on the table blocks nothing.
- **The opponent** (`src/dino/opponent.js`, pure): one skill `s` per game, his win +0.05, his loss −0.10, a draw nothing;
  starts at 0.15; two losses in a row play 0.15 easier; the loser starts; a game he leaves while behind counts as a loss.
  Memory: remembers a seen card with chance 0.7·s, guesses wrong on purpose with chance 1 − s, plays at 0 while he has no
  pair and it has one (losing with nothing: 16–20 % of a weak child's games before, about 1 % now); a pair is added only
  after he beats a dinosaur at s ≥ 0.7, one is taken away after 3 losses in 4. Tic-tac-toe: takes a win 0.3 + 0.6·s,
  blocks 0.15 + 0.7·s, likes the middle s, else (chance 1 − s) a square that builds nothing of its own.
  `tools/opponent-sim.mjs` (in `npm run check`, fixed seeds) plays it against simulated children.
- **Pays like free play:** a finished game, win or lose: `a.reward('game', 1, 60)` (the park's star clock, a little growth).
- **Saved:** `save.games = { memory, ttt, with }` and `save.labs`, kept by sanitize's keepUnknown (no version change; the
  transfer link does not carry them).

## Documents
- [design.md](design.md): the first design (fit, games ranked, the opponent, the flag). [critique.md](critique.md): its critique.
- [review-ux.md](review-ux.md), [review-design.md](review-design.md): the UX and game-design reviews of the first build.
  Their "fix now" points are in; the rest is below.
- `sim/`: the critic's simulations.

## Open, for the owner's play test
- Which door he finds and uses by himself (the reviewers: release one, the close-up, arriving as a gift; keep the park
  button for the test only).
- Tic-tac-toe: counted plainly he wins about 44 %, draws about a third, loses about a quarter (the sim counts a draw half).
  Steps of up 0.04 / down 0.12 for tic-tac-toe only would make him win more outright.
- How many rounds per sitting, and whether he still answers wishes afterwards.
- Known: right after the table opens the watching dinosaurs can still be walking out of the picture.
- Before a third game: split table.js into one object per game (deal, tap, dino move, over, result, layout, picture).
  Hide and seek is not a table game (it belongs in the park, like the games they play themselves, #21).
