# Play test 3: levels. Opponents that know the rules, a longer ladder in every game, a level for a 3-year-old and for his grandfather

A proposal (29 Dec 2026) for #189 and play test 3 groups II and III (`../playtest-3.md`). **Built so far (30 Dec 2026):
steps 1–3 of section 4, the three opponents as pure modules with node checks (section 8), wired into the table in step 4
(8.6); step 5, the solo games' gallop and free fall (section 4); step 6 for who is it (3.1), the jigsaw (3.2), spot the difference (3.3, #194) and copy the song (3.4).**
The owner's answers to section 6 are there too. The
numbers come from simulations in plain node, kept next to this note as `levels-*.mjs` (how to run them: section 7). The
simulated players are made-up models, so the numbers compare rules with each other; they are not a promise about a real
child. The owner's play tests set the real numbers.

## Recommendation

1. **Every opponent gets a ladder of rungs and a few never-rules that hold at every rung.** Memory: it never misses a pair
   that was face up in the last turn. With two pairs left and every card seen, it plays perfectly. It never turns a card it
   knows is wrong while an unknown one is left, and never turns the same wrong pair twice in a row. Tic-tac-toe: it always
   takes a win in one. Connect four: it always takes a win in one that runs straight up or along a row, and it always
   stops his tower of three.
   An easy rung loses in two ways. The first is **hidden levers**: which unknown card it turns, which quiet square or
   column it plays. They look the same as a random choice. The second is **believable mistakes**: it forgets old cards, it
   turns the neighbour of the right card, it misses a diagonal, it does not see his row. It never makes a silly move. This
   answers the owner's "awfully bad … it had seen all and still made a mistake". Today's memory bot misses 80 % of pairs it
   saw in the last two turns and 61 % of two-pair endgames at a toddler's skill. At every rung, the proposed bot never
   misses a two-pair endgame or a pair from the last turn (from rung 3, the last two turns).
2. **The ladders run from a 3-year-old's first game to a strong adult:**

   | Game | Rungs | Floor | Top |
   |---|---|---|---|
   | Memory | 14 (today: one skill number) | 4 pairs, both players take turns | 15 pairs, perfect recall |
   | Tic-tac-toe | 10 | takes its wins, rarely blocks | perfect, with traps |
   | Connect four | 13 | takes straight wins, stops towers, builds nothing | a real search 8–10 moves deep, within a time budget |
   | Who is it | 15 (today 7) | 2 choices | 6 choices, close look-alikes, baby skeletons |
   | Jigsaw | 15 (today 8) | 2×2 squares on the picture | 8×8 in an empty frame (a phone stops at 5×5) |
   | Spot the difference | 13 (today 7) | 2 big differences | 10, small and subtle |
   | Copy the song | 14 (today 8) | 3 stones, 2 notes | 9 stones by ear alone |
   | Hide and seek | 12 (today 5) | half a body shows | a tail tip, late hints |

   Each rung turns one knob. The easy rungs below today's floor are new, so the easiest games become easier, not harder.
3. **The level finder for the opponent games is today's staircase, counted in rungs.** It starts with a 2-rung step, a
   clean win climbs one rung more, and it never goes more than 3 rungs above the last game. A grown-up playing alone
   reaches his level in 3–6 games (one run in ten: 4–9). A child stays near his level, and a lucky streak cannot throw him
   up more than 3 rungs a game.
   **The solo games** keep `skill.js`, with three changes:
   - a gallop of up to 3 rungs after clean fast games;
   - after two such games the level is treated as unsure again, so it listens to the next games;
   - a free fall after a game he struggled with.

   On a 14-rung ladder an adult then reaches his level in 11 games instead of 17, and children are unchanged.
4. **Two players on one park cannot be told apart well without asking.** If the owner's father plays on his own device,
   nothing more is needed. If he plays on his grandson's tablet, there are two choices for the owner (section 6):
   - Two levels per game, chosen by sitting. This halves the child's too-hard games in connect four (40 % to 18 %). The
     cost: each of the grown-up's sittings starts with two easy games.
   - A hidden grown-up hold, the same kind of hold gate the parent things already use. It is right from the first game.

   Move pace may become a third signal. Log it in the next play test before building on it.
5. **#178 (a rating model):** not worth it now. I built one: a Bayesian rating on the rungs that counts each game's result
   and his move quality. It found adults' levels more slowly than the plain staircase and did not solve the two-player
   case. The limit is the signal (who is holding the tablet), not the estimator.

---

## 1. Opponents that know the rules

### 1.1 The never-rules (every rung, tested as pure functions)
| Game | Never | Always |
|---|---|---|
| Memory | turn a card it knows does not match while an unknown card is left; turn the same two cards that were just shown | take a pair whose partner was face up in the last turn (the last two from rung 3); with two pairs left and every card seen, take them both |
| Tic-tac-toe | — | take a win in one |
| Connect four | — | take a win in one that runs straight up or along a row; stop his three-on-top-of-each-other |

**Memory's endgame rule is the owner's own case.** It costs the weakest toddler: at the 5-pair floor he scores 32 % with
the rule and 55 % without it. That is why the floor rungs use the "take turns" house rule (1.3). It gives the toddler 65 %
and keeps the rule.

### 1.2 How an easy opponent loses without looking silly
- **Hidden levers** (they look like chance; memory, rungs 0–8):
  - *unlucky*: a blind second card is not the match;
  - *hide*: a blind first card has no partner it could know;
  - *give*: a blind second card shows the partner of a card he saw in his last three turns.

  Tic-tac-toe has *tame* (it does not start a new line of its own). Connect four has *tame* (no new threes of its own)
  and *kind* (it does not spoil his twos).
- **Believable mistakes:**
  - memory forgets cards older than its memory span, and when it half remembers it turns a neighbour of the right card
    (people do that);
  - tic-tac-toe sometimes does not see his line, diagonals more often;
  - connect four misses diagonals (its own and his), now and then misses his row, and at the low rungs drops a counter
    that lets him win on top of it.

  These mistakes become rarer rung by rung.

### 1.3 Memory
**Today** (`opponent.js`; `levels-memsim.mjs`, 1000 games a cell; 5 pairs at s = 0.2):
- a toddler model wins 78 % and an older toddler 91 %;
- the bot misses 80 % of pairs it saw in the last two turns, and 61 % of two-pair endgames (98 % at s = 0.02);
- at the top (s = 1, 15 pairs) an adult model wins 8 % and a sharp adult 45 %.

**The model of the bot** (`levels-mem.mjs`):
- A card it sees stays in its mind for `span` turns, plus a fading tail (`fade`). It stores a card with chance `pr`.
- With chance `slip` it turns a face-down neighbour of an old card instead of the card itself.
- The never-rules come first, then the memory, then the levers.
- The table must show the bot every card turned, his and its own, with the turn number.

**The proposed ladder.** His points in % (a win 1, a draw ½). Rungs 0–1 come from `levels-floor.mjs` (4000 games), the
rest from `levels-memsim.mjs` (1500 games):

| Rung | What changes | no memory | toddler (3) | older toddler (4) | child (6) | adult | sharp adult |
|---|---|---|---|---|---|---|---|
| 0 | 4 pairs; **both take turns** (a pair does not play again); it remembers the last turn only | 37 | 65 | 82 | 95 | 97 | |
| 1 | 6 pairs, take turns; it remembers two turns | 12 | 39 | 72 | 94 | 98 | |
| 2 | 5 pairs, **the real rule** (a pair plays again); the last turn only | 13 | 33 | 63 | 87 | 99 | 100 |
| 3 | 6 pairs; it remembers two turns | 6 | 20 | 53 | 81 | 97 | 99 |
| 4 | + now and then an older card (often a neighbour) | 5 | 18 | 46 | 77 | 95 | 98 |
| 5 | 8 pairs | 3 | 15 | 47 | 83 | 98 | 100 |
| 6 | the hidden levers at half | 1 | 13 | 38 | 73 | 94 | 98 |
| 7 | a longer memory (3 turns + a tail) | 1 | 6 | 20 | 51 | 83 | 94 |
| 8 | 10 pairs | 0 | 3 | 16 | 52 | 86 | 97 |
| 9 | no levers; a 4-turn memory | 0 | 1 | 6 | 24 | 62 | 85 |
| 10 | 12 pairs, a 5-turn memory | 0 | 0 | 2 | 10 | 48 | 81 |
| 11 | a grown-up's memory (8 turns, little fade) | 0 | 0 | 1 | 3 | 27 | 59 |
| 12 | 15 pairs | 0 | 0 | 0 | 1 | 12 | 49 |
| 13 | perfect recall | 0 | 0 | 0 | 0 | 7 | 32 |

Notes on the ladder:
- **The rule breaks: 0 at every rung**, by the counters in `levels-mem.mjs` `blunders()`. At rungs 0 and 2 the bot may still
  miss a pair it saw *two* turns ago, about 1 a game. That is by design (a memory of one turn), and it is an owner
  question (6.2).
- "Take turns" is a house rule for both players, shown by the turn simply passing. Children of three often play it this
  way, and it is easier to follow than "a pair plays again". Moving to the real rule is the jump from rung 1 to rung 2.
- Board size helps a child against a weak bot: with the floor bot, the toddler scores 33 %, 37 %, 41 % and 45 % at 5, 6,
  8 and 10 pairs, because the bot forgets more on a big board. So pairs grow mostly where the bot's memory grows too.
- Who goes first barely matters (±4 points).
- The old rung 1 (6 pairs, last turn only) was dropped, because it was easier than rung 2 for some players.
- Small dips remain: an older toddler scores the same at rungs 4 and 5 (46 and 47).

### 1.4 Tic-tac-toe
**Today**: at s = 0.02 the bot misses 38 % of its own wins in one. At s = 1 an adult model wins 35 %, draws 50 % and
loses 15 %. A sharp adult never loses (review X1: corner, opposite corner beats it).

**The proposed ladder** (`levels-ttt.mjs`, `levels-tttsim.mjs`, 1000 games a cell; his won/drawn/lost %):

| Rung | What changes | random | toddler (3) | older toddler (4) | child (6) | adult | sharp adult |
|---|---|---|---|---|---|---|---|
| 0 | takes its win; blocks 15 % (diagonals 5 %); plays tame squares | 41/25/34 | 56/18/26 | 70/17/13 | 80/15/4 | 87/11/3 | 85/15/0 |
| 1 | blocks 30 % | 36/23/41 | 51/18/31 | 62/19/19 | 76/18/6 | 84/14/2 | 81/19/0 |
| 2 | blocks 45 % | 27/24/49 | 41/17/42 | 54/19/26 | 69/21/10 | 78/18/4 | 78/22/0 |
| 3 | blocks 60 %, likes the middle | 18/20/62 | 28/15/57 | 41/20/39 | 58/28/14 | 68/25/7 | 67/33/0 |
| 4 | blocks 75 % | 11/15/74 | 18/14/68 | 30/20/50 | 45/34/21 | 51/38/11 | 52/48/1 |
| 5 | blocks 90 % | 5/14/82 | 9/16/75 | 15/26/59 | 26/46/29 | 37/48/14 | 34/65/1 |
| 6 | always blocks straight lines; half its forks | 1/10/89 | 3/13/85 | 8/23/69 | 14/47/40 | 23/55/22 | 21/78/1 |
| 7 | every block and fork; guards corners half the time | 1/9/89 | 2/12/87 | 5/22/74 | 12/41/47 | 22/49/29 | 15/84/1 |
| 8 | perfect (minimax; a quicker win preferred) | 0/14/86 | 0/14/86 | 0/32/68 | 0/62/38 | 0/78/22 | 0/99/1 |
| 9 | perfect, and among equal moves the one a casual player most often loses to (24 playouts each) | 0/13/87 | 0/13/87 | 0/27/73 | 0/49/51 | 0/62/38 | 0/97/3 |

Its own win in one is missed in 0 % of chances at every rung. At the top a perfect player can only draw. That is the
game, and the owner should know it (6.6). Rung 9 is where tic-tac-toe stays interesting for a grown-up: a casual adult
loses 38 % there.

### 1.5 Connect four
**Today** (`connect4.js`; `levels-c4sim.mjs`, 200 games a cell; his won/lost %):
- at s = 0 the bot misses 77 % of its own wins in one, 61 % even straight up or along a row;
- at s = 1 an adult model wins 54 % and a sharp adult 80 %.

**The proposed ladder** (`levels-c4.mjs`, `levels-c4fast.mjs`):

| Rung | What changes |
|---|---|
| 0 | takes straight and row wins, diagonals 30 %; stops towers only; builds nothing and spoils nothing (tame, kind) |
| 1 | stops a row 10 %; tame and kind 0.8 |
| 2 | sees 40 % of diagonal wins, stops a row 20 %; tame 0.6, kind 0.5; likes the middle a little |
| 3 | diagonal wins 50 %, stops a row 40 %; tame and kind mostly off |
| 4 | diagonal wins 70 %, stops a row 60 %, stops diagonals 20 %; looks one move ahead 30 % of the time (no counter under his win) |
| 5 | 90 % / 80 % / 40 %; one move ahead 60 % |
| 6 | every win, stops a row 95 % and diagonals 70 %; one move ahead 85 % |
| 7 | sees every four, never hands one over, likes its own lines |
| 8 | searches 2 moves ahead (a little noise) |
| 9 | 4 moves ahead |
| 10 | 6 moves ahead |
| 11 | 8 moves ahead |
| 12 | 10 moves ahead (in the game: as deep as the time budget allows, at least 8) |

His won/lost % against the proposed ladder (200 games a cell; rung 12 from an earlier run of 60 games, adults only):

| Rung | random | toddler (3) | older toddler (4) | child (6) | adult | sharp adult | strong adult |
|---|---|---|---|---|---|---|---|
| 0 | 90/11 | 91/9 | 96/4 | 100/1 | 100/0 | 100/0 | 100/0 |
| 1 | 56/43 | 71/29 | 85/15 | 93/7 | 99/1 | 100/0 | 100/0 |
| 2 | 32/68 | 60/41 | 69/31 | 89/11 | 97/3 | 100/0 | 100/0 |
| 3 | 17/83 | 33/67 | 51/50 | 74/25 | 97/3 | 100/1 | 100/0 |
| 4 | 5/95 | 17/84 | 31/69 | 54/46 | 91/9 | 99/1 | 100/0 |
| 5 | 3/97 | 13/87 | 24/76 | 47/51 | 90/10 | 99/1 | 100/0 |
| 6 | 2/98 | 6/95 | 13/87 | 24/71 | 66/29 | 93/4 | 100/0 |
| 7 | 0/100 | 1/99 | 1/100 | 7/92 | 39/60 | 89/7 | 97/2 |
| 8 | 0/100 | 0/100 | 1/99 | 1/100 | 17/80 | 67/24 | 77/10 |
| 9 | 0/100 | 0/100 | 0/100 | 0/100 | 4/95 | 38/42 | 70/19 |
| 10 | 0/100 | 0/100 | 0/100 | 0/100 | 4/96 | 17/72 | 32/33 |
| 11 | 0/100 | 0/100 | 0/100 | 0/100 | 1/99 | 9/83 | 32/59 |
| 12 | | | | | 3/97 | 7/92 | 8/85 |

The "sharp" and "strong" adults search 4 and 6 moves ahead. A real strong player is better than both, so the top two
rungs are there for him. The adult models' levels are 6.2 and 8.1 (two in three); a keen player will be higher.

Its own straight or row wins are missed in 0 % of chances at every rung. Diagonal wins are missed at the low rungs on
purpose (52 % of chances at rung 0, 2 % at rung 5, then never).

Random drops also win at rung 0 (90 %). The floor is for a toddler's first games, and wins move the finder up: by rung 2
random play wins a third.

The floor needs the tame and kind levers. Without them the never-rules alone take the toddler model to 27 %. With them at
full strength it scores 84–91 %.

**The search** (`levels-c4fast.mjs`):
- negamax with alpha-beta, the middle columns first;
- a transposition table keyed by Zobrist hashes (two 21- and 32-bit XOR halves, exact in a double);
- iterative deepening, which stops at a deadline;
- the score counts the open windows of 2 and 3 counters.

Speed on this machine:

| Depth | Time |
|---|---|
| 4 | 5 ms |
| 6 | 10 ms |
| 8 | 30 ms |
| 10 | 106 ms (122 000 positions) |

In the simulation, rung 11 averaged 13 ms a move (96 ms at most) and rung 12 70 ms (582 ms at most). Assume a slow tablet is 4 times slower. So:
- the think time is the existing "hmm" before the drop (0.6 s, `T.after(0.6)`);
- the search runs in slices of at most 8 ms between frames (a generator stepped from the frame loop, or a Worker), so the
  dinosaur's thinking animation never stutters;
- rungs 8–11 use a fixed depth, so a slow and a fast tablet play the same moves and tests are repeatable;
- rung 12 alone goes as deep as 0.5 s allows, at least depth 8.

### 1.6 The simulated players
They are invented, like the children in `tools/skill-sim.mjs`:

- **Memory**: each has a chance to store a card, a span of turns, a fading tail, a chance to slip to a neighbour, and a
  share of moves where he turns a card he has not seen.

  | Player | Store | Span | Fade | Slip |
  |---|---|---|---|---|
  | toddler | 0.6 | 1 | 0.45 | 0.4 |
  | older toddler | 0.75 | 2 | 0.55 | 0.3 |
  | child | 0.9 | 3 | 0.7 | 0.2 |
  | adult | 0.97 | 5 | 0.88 | 0.08 |
  | sharp adult | 0.99 | 10 | 0.95 | 0.02 |

- **Tic-tac-toe and connect four**: each has a chance to see his own win and a chance to see the bot's threat, lower on
  diagonals. A toddler stacks counters in one column and likes the middle. A child looks one move ahead now and then. The
  "sharp" and "strong" adults search 4 and 6 moves ahead with some noise.

---

## 2. The level finder

### 2.1 One player (`levels-finder.mjs`, `levels-compare.mjs`)
**Setup.** Games are drawn from real simulated games, 300 per player and rung (`levels-tables.mjs`). Each one records his
result, his blunders (a win in one or a needed block he missed; in memory, a pair face up in the last two turns he
missed) and his decisions (the moments where such a move was there). A player's **level** is the rung where he scores
two in three; it is smoothed so it never rises with the rung. There are 30 games, three a sitting.

**Results.** Each cell shows when he is within one rung of his level (median game, then one run in ten), the share of
games 6–30 within ±1, and his points in games 11–30.

| Game, player (his level) | Today's rule, spread over the new ladder | Proposed: one level in rungs | Proposed: two levels by sitting |
|---|---|---|---|
| Memory, older toddler (0) | 5 / 15, 42 %, 56 % | 1 / 1, 41 %, 58 % | 1 / 1, 42 %, 58 % |
| Memory, child (5.3) | 3 / 8, 52 %, 62 % | 5 / 15, 60 %, 60 % | 7 / 16, 57 %, 62 % |
| Memory, adult (7.8) | 4 / 8, 52 %, 62 % | 5 / 7, 61 %, 60 % | 8 / 13, 55 %, 63 % |
| Memory, sharp adult (9.6) | 5 / 9, 53 %, 64 % | 6 / 9, 62 %, 61 % | 12 / 16, 44 %, 68 % |
| Tic-tac-toe, toddler (0) | 1 / 1, 66 %, 56 % | 1 / 1, 65 %, 55 % | 1 / 1, 71 %, 56 % |
| Tic-tac-toe, child (3.3) | 3 / 8, 54 %, 60 % | 3 / 6, 50 %, 56 % | 3 / 6, 46 %, 60 % |
| Tic-tac-toe, adult (4.4) | 3 / 6, 49 %, 58 % | 3 / 4, 39 %, 54 % | 6 / 10, 39 %, 58 % |
| Connect four, toddler (1.2) | 2 / 2, 61 %, 61 % | 2 / 2, 75 %, 60 % | 2 / 2, 72 %, 62 % |
| Connect four, child (3.6) | 3 / 6, 53 %, 63 % | 3 / 6, 62 %, 60 % | 3 / 6, 41 %, 66 % |
| Connect four, adult (6.2) | 5 / 9, 59 %, 64 % | 4 / 8, 81 %, 61 % | 9 / 12, 38 %, 67 % |
| Connect four, sharp adult (8.1) | 6 / 10, 60 %, 62 % | 5 / 5, 77 %, 59 % | 10 / 12, 50 %, 62 % |

What the table shows:
- **Today's rule is already good for a grown-up alone.** Its 0.3 first step is a third of the ladder. It is slow for a
  weak child at memory (the older toddler: game 5, one in ten 15). The proposed one-level
  rule is that same rule counted in rungs (a step of 2 rungs to start, ×0.6 when the result turns, at least ½), with
  three additions:
  - a clean win adds a rung while the step is still at least 1;
  - it never goes more than 3 rungs above the game before;
  - for memory, "clean" also needs at least 70 % of the pairs.

  Counting in rungs matters once the ladders differ in length (10 to 14 rungs), and the clean-win rung speeds the first
  games of a grown-up.
- **Too-hard games** (his expected points below 35 %) are rare for a child alone with one level in rungs: 1–10 %, and
  14 % in connect four, whose low rungs are steep. Today's rule spread over the new ladder gives 17–20 % there.
- **The tic-tac-toe ladder is flat at the top for adults**: the adult model's level is only 4.4. Within ±1 of that is a
  narrow band, so the within-±1 share is low, while his points (54–58 %) are right.
- **Two caveats.** The youngest toddler scores below two in three even at memory's old floor (32 %), so "too hard" reads
  100 % for him there. The take-turns rungs (1.3) fix that; the finder tables were made before those rungs were added.
  And the memory sharp adult (level 9.6) still has rungs above him that the finder rarely tries.

### 2.2 Two players on one park
**The household in the simulation.** The child plays 2–3 games most days. Every third day a grown-up plays three. Half of
those times he hands the tablet straight to the child, in the same sitting (`household()` in `levels-finder.mjs`).

| Game, household | Today | One level | Two levels by sitting | Two levels + pace (assumed) |
|---|---|---|---|---|
| Memory: older toddler + adult; child's games too hard (right after a hand-over) | 13 % (27 %) | 9 % (16 %) | 8 % (36 %) | 10 % (45 %) |
| Memory: the grown-up within ±1 of his level | 3 % | 2 % | 8 % | 20 % |
| Tic-tac-toe: older toddler + adult; the child too hard | 10 % (16 %) | 11 % (16 %) | 11 % (28 %) | 13 % (34 %) |
| Tic-tac-toe: the grown-up within ±1 | 29 % | 31 % | 17 % | 26 % |
| Connect four: older toddler + adult; the child too hard | 39 % (61 %) | 40 % (58 %) | **18 %** (46 %) | 25 % (58 %) |
| Connect four: the grown-up within ±1 | 5 % | 3 % | 17 % | 31 % |

**The two-level rule** (`finder()` in `levels-finder.mjs`):
- There is a level for the child and one for a grown-up. A sitting is games less than 20 minutes apart.
- Every sitting starts at the child's level. If its first two games are clean wins, it is a grown-up's sitting: the next
  game is at the grown-up's level (a new one starts 3 rungs above the child's).
- The two opening games are then taken back from the child's level, and the rest of the sitting moves only the
  grown-up's.
- At the grown-up's level, a loss with a blunder means the child took over: back to the child's level.
- Three grown-up sittings in a row merge the two levels, because only a grown-up plays here.

What this rule gives and costs:
- **Connect four is where one shared level hurts the child.** Its ladder is steep for children: the toddler model scores
  92, 70, 52, 33 and 19 % on rungs 0–4. After the grandfather's sitting the child would face his rungs and lose several
  games on the way down. Two levels halve that.
- **The cost is the grown-up's.** He plays two easy games at the start of every sitting. A grown-up alone reaches his
  level later (connect four: game 9 instead of 4) until three sittings merge the levels.
- **The hand-over inside one sitting costs the child about one game at the grown-up's level.** No rule can see the
  hand-over before he has played. That game is lost, and the rule drops back after a loss with a blunder, which a
  child's loss almost always has. Losing is allowed in these games.

### 2.3 Who is playing, without asking: what is realistic
- **Result and move quality.** This is what the rules above use. It separates a grown-up from a child only above the
  child's level. At the easy rungs a toddler also wins cleanly: a third of his games at tic-tac-toe rung 0 have no
  blunder, because there were hardly any decisions to get wrong. A clean win at rung 0 says little; a clean win at rung 4
  says a lot.
- **Pace** (seconds a move). This is likely the strongest signal, and nobody has measured it. In the simulation I
  assumed a toddler's median of 2.8–3.5 s and an adult's of 1.2–1.3 s. With those numbers, pace lets one game open a
  grown-up's sitting: the grown-up is within ±1 in 31 % of his games instead of 17 % in connect four, while the child's
  too-hard games rise from 18 % to 25 %.
  Random tapping is fast too, so pace only counts together with a clean win. **Log it before building on it**: the table
  already collects reaction times for every game (`_sig.reacts`, used by `randomTapping`); for the opponent games they
  only need keeping in the game's record. Read them in the next play test, in the lab save only.
- **Touch size and precision.** A grown-up's fingertip is bigger and taps the middle of a cell. Many tablets report no
  contact size (`PointerEvent.width` is often 1), so this is unreliable. Log it if it is free; do not build on it.
- **A hidden grown-up hold.** Parent things already sit behind hold gates (`notes/design.md`: the gear, full screen). Holding
  the friend at the table for about 3 s at the start could make the sitting a grown-up's, with a small sign on the friend
  (glasses). It is right from the first game and costs the child nothing. If a child does it by accident, he gets one
  hard game and the next sitting forgets it. It is a parent control, so it is the owner's call (6.4).
- **Not proposed:**
  - asking who plays (a menu the child cannot read);
  - a level per friend dinosaur (the owner wants the friend random);
  - one level across games (a grown-up's memory level says little about the child's connect four).

### 2.4 #178, a rating model
I tried the full idea (`bayes.mjs` in the scratchpad, not kept): a belief over the rung scale, updated by each game's
result and his blunder rate, with likelihoods fitted to the tables. The rung played was a low quantile of the belief, so
a lucky toddler game moved it less. A second belief stood for a stronger player.

Results:
- It protected children well: games more than 2 rungs too high were at most 5 %.
- It was too slow for grown-ups. The adult model reached his level at game 20 in memory, 12 in tic-tac-toe and 17 in
  connect four, against 3–5 for the staircase.
- In households the grown-up was almost never at his level.

A rating can be tuned faster, but the fault was in the signal, not the estimator: the result and the move quality of one
game cannot say who held the tablet. Close #178 with this, or keep it for the day pace is measured.

### 2.5 The solo games (`skill.js`) on longer ladders (`levels-solosim.mjs`)
**Setup.** A 14-rung ladder (T = 20 + 6·rung s, E = 2 + 0.4·rung) and `tools/skill-sim.mjs`'s player model. A grown-up
also leaves less and is much faster far below his level.

| Player (his ability) | Today's `skill.js` | Gallop + unsure again + free fall |
|---|---|---|
| toddler (0.5) | by game 1, 100 % within ±1 | the same |
| child (3) | by game 3 (5), 98 % | the same |
| child (6) | by game 8 (12), 87 % | by game 6 (9), 95 % |
| adult (11) | by game 17 (22), 52 % | **by game 11 (17), 73 %** |
| sharp adult (13) | by game 20 (26), 37 % | **by game 13 (19), 67 %** |
| household child (3) + adult (11): the child's games too hard | 7 % (55 % right after a hand-over) | 9 % (69 %) |

Too-hard games for a child alone stay at 0 %.

Today an adult crawls up one rung a game. The cause is not only the clamp in `pick()` ("never more than one rung from the
last game"). The Kalman filter also becomes sure (sd at its minimum of 0.5) after a few games, and then moves less than a
rung a game even when every game is too easy. The gallop alone changed nothing. It needs the "unsure again" rule.

The changes:
1. **Gallop.** After a game with y ≥ 0.6 (done, fast, few mistakes, no hint) the next game may be 2 rungs higher, and
   after two in a row 3 rungs.
2. **Unsure again.** Two such games in a row set sd back to `sd0` (1.2), so the level listens to the next games.
3. **Free fall.** After a game left while struggling, or with two hints, the next game may drop as far as the level says
   (today: one rung at a time).

Tried and dropped:
- Two levels by sitting for the solo games broke the lone adult (always restarting low).
- "A sitting starts at most one rung above the last sitting's start" protected the child a little (9 % to 5 %) and cost
  adults 13 games.

The solo games keep one level. The grandfather plays the solo games less, and their wrong rung is a slower game, not a
lost one.

---

## 3. A longer ladder in every game he plays alone

The rule for each ladder:
- one knob per rung;
- the rungs below today's floor are new;
- today's rungs keep their order inside the new ladder;
- a precise touch is never needed at any rung, even the adult ones: hit circles, snap radius and touch areas keep their
  minimums (`MIN_R`, J2's 30 px, `MIN_PIECE`);
- the top rungs ask for more seeing and remembering, never for a steadier finger.

### 3.1 Who is it (`whois-deal.js` LEVELS; today 0–6)
**Today:**
- The rungs are 3 choices with no look-alike, then one look-alike, bushes and missing bones, new clue kinds, two
  look-alikes, 4 choices, and a close look-alike.
- The skeleton is always centred in the patch (84 % × 80 %), never mirrored, and always the grown-up skeleton
  (`skeleton(sp)` ignores the stage).
- In the working tree, the digs are already 1 to all rounds, at random rounds.

| New rung | One knob | Today |
|---|---|---|
| 0 | **2 choices**, not alike; a plain shadow; the dig whole, upright, centred | new |
| 1 | 3 choices | 0 |
| 2 | the dig **anywhere in the patch** (±12 % offset, scale 0.85–1) and **either way round** (mirrored) | new (review W4) |
| 3 | one look-alike; tilt ±15° | 1 |
| 4 | bushes (cover 0.25, never the telling part) | 2, part |
| 5 | missing bones 15 % | 2, part |
| 6 | the clue kinds baby, peek, mirror; tilt ±35° | 3 |
| 7 | **a kid skeleton**: smaller, a bigger head and shorter legs (by stage) | new |
| 8 | two look-alikes | 4, part |
| 9 | a harder dig: cover 0.5, odd poses (upside down, behind a boulder), 25 % missing, the telling part may go (keepKey 0.3) | 4, part |
| 10 | 4 choices, 4 rounds | 5 |
| 11 | a close look-alike | 6 |
| 12 | **a baby skeleton** (smallest, round skull, stubby); 35 % missing | new |
| 13 | 5 choices, two close look-alikes | new |
| 14 | 6 choices; cover 0.6 | new |

What keeps it fun:
- his own dinosaurs in half the rounds;
- the dig (now at random rounds, in random numbers);
- look-alikes, which the owner likes ("the options at least look like each other");
- the friend stepping aside after a mistake.

Placement and mirroring come early, at rung 2. They do not make it much harder for a child, and they end the "always the
same place" boredom for everybody.

The stage skeletons are the one real drawing job. `skeleton(sp, stage)` scales the skull up and the limbs down, the same
way the bodies already do by stage.

T and E: one round more costs as today (3 + 1.5·n s a round). With 5 and 6 choices, E stays 3.

**Built** (30 Dec 2026, step 6): the table above, as written, in `whois-deal.js` `LEVELS` (`v: 2`, `OLD_TO_NEW`
`{ 1: [1, 3, 5, 6, 9, 10, 11] }`), with these choices where the table left room:
- each rung names the rung whose pictures its dig deals (`dig.choices`; "one level easier" kept for the first ladder's
  rungs where they went), and the heavy bush's "either side" is a knob (`bushFlip`, from rung 9 as the first ladder's 4);
- rung 6 keeps the first ladder's 3 as it was (tilt 35°, no bones missing; rung 5's 15 % does not carry on), so each old
  rung plays exactly as before (`tools/whois-sim.mjs` compares them knob by knob);
- the dig's place: its middle up to 12 % of the patch off centre, 85–100 % of the size, clamped inside the patch
  (`whois.js` `digArgs`); mirrored about the box's middle (`drawSkeleton({ mirror })`); the kid's and baby's skeletons
  are the body at that age (`skeleton(sp, stage)` through `species.js` `applyAge`) and smaller in the patch (0.88 and
  0.75 of a grown-up's: `STAGE_SIZE`);
- at the floor's 2 pictures a blind pick is right half the time, so played well there is 1 wrong pick and no rushed
  round (otherwise the slow random picker was paid in 7 games of 8);
- 5 and 6 pictures: a column of two or three beside the clue, or two rows of three under it (an upright phone);
- a save whose wave-1 level, shadow or fossil records start the game maps that level too; one with none starts at 0.

Measured (`tools/whois-sim.mjs`, 300 runs of 30 games, with the game's adjust and played well, which the sim did not
apply before): a detail child (a grown-up who knows every telling detail) reaches rung 14 by his 18th game (median; 20th
for one in ten); the body-plan child (the family, never the detail) is right first time on rungs 0–2 and at 45–53 % from
rung 3, and settles at rung 5, the first ladder's 2, as before; a fast random tapper stays at rung 0 with a star in 19 %
of games (18 % on the first ladder), a slow one at rung 0 with 50 % (37 %: the floor's 2 pictures). Six pictures are at
least 79 px on a phone's board, 111 on an upright tablet's. Node checks (`tools/sim/whois-rules.test.mjs`): a good player
plays every rung to its end with his star; a first-ladder record of rung 3 opens on rung 6; the drawing mirrored and by
age; the save fixture `tools/fixtures/save-v7-levels.json` (`tools/save-compat.mjs`). 28 mutants on the new rules, all
caught (two after adding checks: the dig's scale in `digArgs`, and the table passing the game's spec to `clean`).

### 3.2 Jigsaw (`jigsaw.js` RUNGS [side, ghost, snap]; today 0–7)
**Today:**
- 2×2, then 3×3, 4×4, 5×5 and 6×6, each with a strong and then a faint ghost picture.
- The pieces always have knobs. The frame always shows the piece outlines, and edge pieces are flat.

The owner: "with the background image and the corner pieces it becomes too easy for the smaller puzzles … maybe square
pieces for the smaller puzzles with the background, then no background but jigsaw pieces".

| New rung | One knob | Today |
|---|---|---|
| 0 | 2×2 **square** pieces, strong ghost | new |
| 1 | 2×2 jigsaw pieces, strong ghost | 0 |
| 2 | 3×3, strong ghost | 1 |
| 3 | faint ghost | 2 |
| 4 | **no ghost** (the outlines in the frame only) | new |
| 5 | 4×4, ghost | 3 |
| 6 | faint ghost | 4 |
| 7 | no ghost | new |
| 8 | **an empty frame** (no outlines; the picture to copy shown small beside it) | new |
| 9 | 5×5, faint ghost | 6 |
| 10 | 5×5, no ghost, empty frame | new |
| 11 | 6×6, faint ghost | 7 |
| 12 | 6×6, empty frame | new |
| 13 | 7×7, empty frame | new |
| 14 | 8×8, empty frame | new |

Notes:
- **Squares at the floor**: every edge is flat, so no piece gives a corner away, and there is no knob to turn the right
  way. Only the picture tells where a piece goes. At 2×2 with a strong ghost that is easy, and it is the owner's
  suggestion.
- The 5×5 strong-ghost rung (today 5) is left out: it was between 4×4 and 5×5 faint.
- **The screen sets the top.** `MIN_PIECE` (44 px) caps a phone at 5×5, so on a phone the ladder ends at rung 10. The
  game's `skill.top` should depend on the screen, so the finder never climbs into rungs this screen cannot play (today
  they would silently play fewer pieces).
- **The snap stays generous** at every rung (J2: at least 30 px).
- **What keeps it fun**: his own photos and places, the friend's hints (the owner: "useful and well done") and the
  finished picture.

**Built** (30 Dec 2026, `jigsaw.js` RUNGS as objects `{ side, knobs, ghost, lines, ref, snap }`, `LADDER_V` 2,
`OLD_TO_NEW` as in step 6; the game's note `../jigsaw.md` has the table with each rung's T and E):
- the ladder as the table above; each first-ladder rung keeps its size, ghost and snap where it went;
- square pieces: `cut(side, rnd, knobs)` makes every edge straight with the same dice (a seed deals the same picture and
  scatter either way);
- the empty frame: no outlines, and the picture to copy beside it (72–180 px; under the frame on a tablet, at the top of
  the right-hand column on a phone); the loose pieces' cells leave it free, and a drop on it slides off (no mistake);
- `skill.top` is the highest rung the last board fits (`choose(w, h, TOP).rung`), the whole ladder before any board; a
  board plays the highest rung at or below his that fits, so a small board where 4 × 4 has no room for the picture beside
  it plays 4 × 4 with the outlines (rung 7), not 3 × 3 (a first try went down by size and lost rungs 5–7 there: found by
  the node check of the screen's top, not by the sketch);
- a screen turned smaller mid-game with no room for the picture beside the pieces drops it and draws the outlines;
- T ×1.3 with no ghost and ×1.5 in an empty frame, E ×1.5 in an empty frame.

Measured: a phone's board (578 × 371) ends at rung 10 (5 × 5 at 44 px, the picture 72 px under the frame), 650 × 300 at
8, 520 × 300 at 7, tablets at 14 (8 × 8 at 49 px); on every common phone in landscape the biggest puzzle is 3 × 3 to
5 × 5 at 44 px or more, as before. The skill-sim children on the jigsaw's own T and E (`tools/skill-sim.mjs`'s model,
the spec swapped): the toddler (ability 0.5) stays on rungs 0–1 (2 at most) with a star in 92 % of games, the child of 3 within a rung of 3 by game 3 (5 for one in ten),
the child of 6 by game 6 (9), the grown-up of 11 by game 12 (16), and a grown-up who can do all of it reaches rung 14 by
game 15 (median; 20 for one in ten), never too hard. Node checks (`tools/sim/jigsaw-lab.test.mjs`): a child who drags
every piece in plays every rung to its end with his star; the knobs, ghost, outlines and picture beside the frame as
each rung says (the calls counted: node draws no pixels); a first-ladder record of rung 3 opens on rung 5; the screen's
top; the picture beside the frame and a resize without room for it; the save fixture (`tools/save-compat.mjs`).
Browser (games section): square pieces drawn flat at rung 0, knobs from rung 1, the picture beside the frame on a phone
off the frame and the pieces.

### 3.3 Spot the difference (`spotdiff-pic.js` RUNGS; 0–12 since #194, before 0–6)
**Before #194:** 3–6 differences; a difficulty per kind (gone and colour 0; hat, swap and size 1; flip and count 2;
moved 3) and per size (big 0, mid 1, small 2); hit circle `MIN_R` 0.13.

**Built (#194, 30 Dec 2026)**, as planned below with two changes found on the way: rung 9 keeps 7 differences (the shade
is its one knob), and the circles get smaller from rung 8 (the owner's "smaller hit circles on the higher rungs"). Each
rung an object, one field per knob (`n, kinds, maxD, small, minSmall, easy, fill, dinos, hit`); the full table with T, E
and chance is in `../spotdiff.md` ("His level"). An old level maps through `OLD_TO_NEW` = [1 … 7] (ladder version 2).

| New rung | One knob | Before | Built |
|---|---|---|---|
| 0 | **2** differences, big, gone or colour | new | 2, fill 6, two dinosaurs, in the outer thirds; T 22 s, E 2 |
| 1 | 3, big, gone or colour | 0 | the same |
| 2 | + hat, swap, size | 1 | the same |
| 3 | 4; flip and count; one may be small | 2 | the same |
| 4 | at least one small | 3 | the same |
| 5 | 5; moved | 4 | the same |
| 6 | difficulty up to 4 | 5 | the same |
| 7 | 6 | 6 | the same |
| 8 | 7; more things in the picture (fill 12) | new | 7, fill 12, circles × 0.9; T 100 s |
| 9 | **a shade**: the same colour lighter or darker (a new kind, difficulty 4) | new | 7 + shade, hardest 5; T 115 s |
| 10 | 8; half of them small | new | 8, 4 small, circles × 0.85; T 130 s |
| 11 | **a detail**: a stripe more, a flower's petals, a spot on a hat (a new kind) | new | + detail (a stripe, berries, a band, a ribbon, a face …), hardest 6, fill 13; T 145 s |
| 12 | 10; mostly small and subtle; fill 14 | new | 10, 6–7 small, none easy, fill 14, circles × 0.75; T 180 s |

Notes:
- The hit circle stays at least `MIN_R` up to rung 7 (× 0.9 to 0.75 above, never under 32 px), and a wrong tap is never
  punished: a burst of them rests the pictures for a breath (`../spotdiff.md`, the calm-down).
- What keeps it fun: the scenes, now with the sleeper in a basket with "z z Z". The top rungs use more things in the
  picture, not tinier ones.
- Measured in node (`tools/sim/spotdiff-table.test.mjs`): every rung dealt at six picture sizes (no fallback in 5 200
  deals, SEEDS=10) and played to its end by a child who looks; the top in about 35 s by that model (T 180 s). Random taps at
  1–2 a second are random at every rung; a lucky win in the first few taps at rung 0 (8 % of such games) is the one
  hole left (`../spotdiff.md`, "random").

### 3.4 Copy the song (`song.js` LADDER [stones, first tune]; today 0–7)
**Today:** 4, 6, 8 and 9 stones; first tunes of 2–5 notes; three tunes a game, each one note longer; a fixed tempo
(GAP 0.62 s).

| New rung | One knob | Today |
|---|---|---|
| 0 | **3 stones**, 2 notes | new |
| 1 | 4, 2 | 0 |
| 2 | 4, 3 | 1 |
| 3 | 6, 2 | 2 |
| 4 | 6, 3 | 3 |
| 5 | 8, 3 | 4 |
| 6 | 8, 4 | 5 |
| 7 | 9, 4 | 6 |
| 8 | 9, 5 | 7 |
| 9 | 9, 6 | new |
| 10 | 9, 7 | new |
| 11 | **faster** (GAP 0.5 s) | new |
| 12 | 9, 8 | new |
| 13 | **listen only**: the stones do not light while it plays (pitch alone; for grown-ups) | new |

Notes:
- A tune of 8–10 notes is a real test for an adult: a grown-up's span for such sequences is roughly 6–9.
- `PER_NOTE` needs values for 3 stones and for the fast rungs.
- What keeps it fun: the friend dances to his tune, and replays stay free and slower.

**Built** (30 Dec 2026, `song.js` LADDER as objects `{ stones, first, gap, listen }`, `LADDER_V` 2, `OLD_TO_NEW`
[1 … 8]; the game's note `../song.md` has the table with each rung's T):
- the ladder as the table above; rung 12 keeps rung 11's faster tempo, and rung 13 is rung 12 heard only;
- 3 stones are red, yellow and blue (G4, C5, G5: far apart in colour and pitch), in a zig-zag row (a column upright);
- `PER_NOTE` 0.85 s at 3 stones; the fast rungs keep 9 stones' 1.4 s (T counts his turns only, not the tune); listening
  only adds 0.5 s a note;
- listen only: the stones sing unlit, the dinosaur looks at none of them, the dots fill white, and after a wrong note the
  look and the glow on the first stone stay away (they would give it away); his own taps light as ever. Before each new
  tune the stones run up once, low to high, each lit as it sings (the review of step 6: the notes to name, heard where
  they lie; without it only perfect pitch could name the first note).

Measured: the skill-sim children on the song's own T and E (`tools/skill-sim.mjs`'s model, the spec swapped): the
toddler stays on rungs 0–1, the child of 3 is within a rung by game 3 (5), the child of 6 by game 7 (9), the grown-up
of 11 by game 12 (16), and a grown-up who can do all of it reaches 13 by game 14 (median; 19 for one in ten), never too
hard. At the floor's 3 stones a child who taps a stone a second at random on his turn stays on rung 0; the node check's
30 games paid one, but a rules model of 200 000 games (the review of step 6) pays him in 5.6 % of games once he knows
the song (1 in 18; 1.6 % at 4 stones) and 12.5 % while he learns it (8 tries; 4 % at 4 stones): the owner's question,
as #222. Node checks (`tools/sim/song-table.test.mjs`): every rung played to its end
with his star; the fast rungs' tune 0.5 s a note; the listen-only tune (no light, no look, white dots, nothing given
away after a miss); a first-ladder record of rung 3 opens on rung 4; the old checks on the first ladder's rungs where
they went; the save fixture. Browser (games section): every one of the 14 rungs' stones ≥ 64 px inside a phone's board.

### 3.5 Hide and seek (`hide.js` SHOW; today 0–4)
**Before** (the first ladder):
- How much of a hider shows: SHOW 0.22, 0.18, 0.14, 0.11, 0.09.
- The hint ladder starts after 8 s at rung 0, plus 3 s a rung.
- 10 spots in all, with 3–6 props.

| New rung | One knob | Today |
|---|---|---|
| 0 | shows **0.3** (half a body); the first hint after 6 s | new |
| 1 | 0.22 | 0 |
| 2 | 0.18 | 1 |
| 3 | 0.14 | 2 |
| 4 | **more spots** (12, props up to 8) | new |
| 5 | 0.11 | 3 |
| 6 | 0.09 | 4 |
| 7 | hints 10 s later | new |
| 8 | 0.07 | new |
| 9 | more spots (14) | new |
| 10 | 0.05 (a tail tip, a crest) | new |
| 11 | hints from 45 s; they hide in the back of the place too | new |

Notes:
- SHOW_MIN 0.04 stays: never all hidden.
- The number of hiders is his park's, not a knob.
- What keeps it fun: the giggles and peeks, and finding his own dinosaurs.

**Built** (30 Dec 2026, `hide-spots.js` RUNGS as objects `{ show, spots, props, hint, back }`, `LADDER_V` 2,
`OLD_TO_NEW` [1, 2, 3, 5, 6]; the game's note `../hide.md` has the table):
- the ladder as the table above; a knob a new rung adds stays on the rungs above (rung 4's spots, rung 7's later hints);
- the hint ladder's start is rung 1's (8, 15, 22, 30, 38 s) plus the rung's `hint`: −2 s at the floor (6 s), 3 s a rung
  up to rung 6 as before (rung 5 is the first ladder's 3: 17 s), 10 s more from rung 7 (30 s), 45 s at the top;
- more spots: the picture has room for about nine across, and one placing finds 3 to 6 props for the rest, so a rung
  that wants more keeps the best of 3 placings (props further back allowed, only when the front is full). Measured in
  the lab's valley: 7.9 spots a round below rung 4, 8.7 from it (one more, not two or four: the place has no room);
  in a full park's five places 0.4 (the beach) to 2.5 (the desert) more; rung 9's 14 differs from rung 4's 12 only in
  a place with more real spots;
- the back of the place (rung 11): scenery up to 7 m behind the fence (4.5 below), props up to 5.4 m (3.4); in a full
  park one more scenery spot in the valley, the snow and the jungle;
- T and E per hider as hard as the first ladder's rung (`HARD`: its rungs where they went, a new one between, the floor
  as the old floor): 10 + 4 h s and 2 + h/2 wrong spots, h = 0, 0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6, 6.5;
- its own record's `level` (from before the shared rule, a first-ladder rung) maps through the table on the first
  open, read only once he has played a game (`rounds`: a new player's record says 0 too); a new player starts at the
  floor;
- (all games, `skill.js` clean, the review of #194) an older record never played (`n` 0, made when a game opened) at
  the old floor starts on the new floor instead of being mapped up; one with no count (a transfer link's) is mapped.

Measured: the skill-sim children on hide and seek's T and E (three hiders, three rounds, the warm-up a rung easier):
the toddler stays on rungs 0–1 (92 % stars), the child of 3 is within a rung by game 3 (4), the child of 6 by game 6
(8), the grown-up of 11 (the top) by game 11 (17), never too hard. At the floor 0.30 of each hider shows as placed (0.23
at the first ladder's floor, 0.10 at rung 10). Node checks (`tools/sim/hide.test.mjs` part 14): every rung played to
its end with a star; each round's share and props; the spots by rung; the hint ladder's start at rungs 0, 6, 7 and 11
(6, 20, 30, 45 s); the back of the place only at the top; T and E; an old own level 3 starts on rung 5, its level 0
with games played on rung 1, a game opened once and never played on rung 0, a new player on 0, a first-ladder record of 3 opens on 5; the
older parts on the first ladder's rungs where they went; the save fixture. Screenshots (1024 × 768) of rungs 0, 6 and
11: half a body behind the log and the bush at the floor, a tail tip and a crest at the top.

---

## 4. What to build, in order
Each step is node-tested before it touches the table. **Steps 1–3 are built** (30 Dec 2026, section 8: the modules are
`src/dino/memory-bot.js`, `ttt-bot.js` and `c4-bot.js`; step 3's file is not `connect4.js`, a name already used twice).
**Step 4 is built** (30 Dec 2026, section 8.6), with the wiring of steps 1–3 into the games (`src/scenes/games/`).
**Step 5 is built** (30 Dec 2026, below).
**Step 7 is dropped** (owner: no pace logging).

1. **`src/dino/memory-bot.js`** (pure, new; from `levels-mem.mjs`):
   - `MEM_RUNGS`;
   - `mind(n)` and `look(mind, P, card, turn, rnd)`;
   - `choose(game, mind, rung, rnd) → [a, b]`, which applies the never-rules first, then memory, then the levers;
   - `blunders(game, a, b)` for his move (a pair face up in the last two turns that he missed, and the endgame).

   `src/scenes/games/memory.js` `dinoCards` calls it (in `table.js` before #181). Every flip, his and the dinosaur's, is shown to the bot's mind with the
   turn number. Rungs 0–1 deal "take turns": `_end`, the turn hand-over, gives no extra turn after a pair, to either
   player. Pairs come from the rung, which replaces today's ±1-pair rule.
2. **`src/dino/ttt-bot.js`** (pure, new; from `levels-ttt.mjs`):
   - `TTT_RUNGS`;
   - `move(board, rung, rnd)`;
   - `value()`, a memoised minimax that prefers the quicker win;
   - forks;
   - the trap (24 playouts against `CASUAL` for each equal move);
   - `blunders(board, cell)`.

   It replaces `tttMove` in `opponent.js`.
3. **`src/dino/connect4.js`** (from `levels-c4.mjs` and `levels-c4fast.mjs`):
   - `C4_RUNGS`;
   - `move(b, rung, rnd)` for rungs 0–7;
   - `think(b, rung, rnd)`, a generator for rungs 8–12 that does at most ~8 ms of search per `next()` and returns the move
     (fixed depth; rung 12 has a deadline);
   - `blunders(b, col)`.

   `src/scenes/games/connect4.js` `dinoTurn` steps the generator from the frame loop during the existing 0.6 s "hmm"; a
   rung-12 move may think a little longer, with the thinking pose.
4. **`src/dino/ladder.js`** (pure, new; from `finder()` in `levels-finder.mjs`): `fresh()`, `rung(rec, now)` and
   `end(rec, { r, bl, dec, big }, rung, now)`. It replaces `playSkill` and `endGame`'s staircase in `opponent.js` for all
   three games. The `open` option switches between one level (99) and two levels by sitting (2), after the owner's answer
   (6.4).
   **Connect four needs a quicker way down** (30 Dec 2026, `tools/sim/connect4-opponent.test.mjs`, now `ladder.test.mjs`): with today's steps a
   child at q 0.3 loses 4 games in a row 1 time in 10 (the owner's rule says 3). Tic-tac-toe's draws break such a run;
   connect four almost never draws. So the finder should step down faster in a game without draws, for example a full
   extra rung down after two losses in a row. The owner chose one level per save (answer 4): the `open` option stays 99.
   **Save:** `games.memory | ttt | connect4` become `{ v: 2, lo: { lv, step, dir, wins }, hi?, t, S?, last }`.
   **Migration:** an old `{ s, … }` record starts fresh: the new floor with a 2-rung step, found again in 2–5 games.
   Today's bot at a given s is far weaker than any proposed rung, so no s maps to a rung of the same strength. The games
   are lab-only today, so only the lab save slot has such records. `tools/save-compat.mjs` gets an old-record fixture.
   **Built** (8.6): `fresh()`, `clean(raw)`, `rung(rec)`, `end(rec, { r, bl, dec, big, left, hold }, rung, now)` per game
   (`ladder(id)`, `LADDERS`); no `open`, `hi` or `S` (one level), and a loss after a loss steps a rung further down in
   all three games (`DOWN2`), not only connect four.
5. **`src/dino/skill.js`**:
   - `pick()` allows up to +2 or +3 rungs after clean fast games (`ys` ≥ 0.6), and any drop after a game marked
     struggling or with two hints;
   - `adapt()` sets sd back to `sd0` after two such games.

   `tools/skill-sim.mjs` check 6 becomes "never more than 3 rungs up; down as far as the level says after a struggle",
   and gets an adult (ability 11 on a 14-rung ladder: within ±1 by game 12, median).
   **Built** (30 Dec 2026): `skill.js` `CLEAN` 0.6, `GALLOP` [1, 2, 3] (`upTo(run)`), `FALL_HINTS` 2; the record keeps
   `run` and `fall` (the wrong game and one he was called away from leave both; any other game that is not clean fast
   ends the run). An explore stays inside the gallop's bound (it used to be capped at one rung). With it the mechanism of
   step 6: `clean(raw, start, spec)` maps a record of an older ladder (`spec.v`, `spec.OLD_TO_NEW`, `remap`), and the
   transfer link carries each level's ladder version (the fifth part of its last element, after the mark and the prize counts; none for the first ladder), so a level sent
   from a new copy is not mapped twice. Measured (`tools/skill-sim.mjs`, SEED 7, 300 runs of 30 games):

   | Player (14 rungs) | his level within ±1 by game (median, 1 in 10) | games 6–30 within ±1 | too hard |
   |---|---|---|---|
   | toddler (0.5) | 1 (1) | 99 % | 0 % |
   | child (3) | 3 (5) | 99 % | 0 % |
   | child (6) | 6 (9) | 95 % | 0 % |
   | adult (11) | **12 (17)** (was 17 (22)) | 73 % | 0 % |
   | sharp adult (13) | 14 (19) | 65 % | 0 % |

   The adult's median is 12 at every seed from 1 to 20 (1 in 10: 15–18): on the bound. The sketch's 11 came from
   lifting the one-rung clamp at each new sitting, which `skill.js` never did. The +3 never happens in the simulated
   games (the most is +2): one clean fast game says at most 2 rungs above its own (y ≤ 0.8, span 2.5), so the level is
   rarely 3 ahead of the last rung; the gallop's 3 is checked by hand-made records (part 1). Every older criterion holds
   (the 9-rung children; the quitter's coarse alarm 13.6 %, was 15.7 %). Mutants: 22 on the rule, all caught after two
   test changes (a clean fast game just over and just under 0.6; the check keeps its own count of the run and the fall
   from the games, not the record's), one equivalent guard taken out (`rated &&`: a random game's y is never above 0);
   12 on the mapping and the link, 11 caught, the one left the link reader's guard on a version (the writer never sends
   a bad one).
6. **The solo ladders**, one game at a time. Each game's ladder becomes a list of objects (one field per knob, as
   `whois-deal.js` LEVELS already is), and its `SKILL.T` and `E` cover the new rungs.
   - Who is it: offset, mirror and scale of the dig in `whois.js` and `fossil-draw.js`; `skeleton(sp, stage)`.
     **Built** (3.1).
   - Jigsaw: square pieces (knob depth 0), the empty frame, `skill.top` by screen. **Built** (3.2).
   - Spot the difference: the kinds `shade` and `detail`.
   - Song: 3 stones, `GAP` by rung, listen-only. **Built** (3.4).
   - Hide and seek: SHOW, WANT_SPOTS and the hint delay by rung. **Built** (3.5).

   A record's old level maps to its new index through a per-game table (`OLD_TO_NEW`) in `clean()`, keyed by a ladder
   version `v`, so a known level stays the same difficulty:

   | Game | Old levels map to |
   |---|---|
   | Who is it | 1, 3, 5, 6, 9, 10, 11 |
   | Jigsaw | 1, 2, 3, 5, 6, 9, 9, 11 |
   | Spot the difference | 1–7 (**built**, #194: `spotdiff.js` `skill.v` 2) |
   | Song | 1–8 |
   | Hide and seek | 1, 2, 3, 5, 6 |

   **The review of step 6** (31 Dec 2026, two fresh reviewers; fixed before the push):
   - *A level keeps the game it played.* `remap` spread a level evenly between two new places, so a level in the upper
     part of an old rung's band landed on a new rung above it (who is it's old 3.4, old rung 3 = new 6, played new 7 and
     a kid's skeleton; the jigsaw's 6.3 played the empty frame). Now a level lands as far from the new place of the rung
     it rounds to as it was from the old one (3.4 → 6.4, 3.6 → 8.6): his first game is the one he played before.
     `save-compat.mjs` walks every game's table a tenth at a time.
   - *A turned phone keeps his jigsaw level.* `skill.top` is the screen's (the jigsaw's board), and `adapt` clamped the
     record to it: turning the phone upright mid-game (top 4) wiped a rung-10 level to 4.49 for good, the address bar
     to 8.49. Now the spec names the ladder's own top (`max`), which clamps the record; the screen's caps only the rung
     dealt (`pick` returns `cut`), his last rung stays his level's, and a game the screen cut smaller never moves him
     down unless it was a struggle even there (`sig.cut`).
   - *The song's kind end is a struggle.* Three misses of a tune ended "finished", and his quick wrong taps earned the
     speed bonus (y −0.2): a player failing fast stayed on that rung all day (rung 13 six games running). It counts as
     struggled now (`sig.failed`): two games later he plays a rung lower.
   - *The top of the song can be heard.* The listen-only tune's first note had to be named among 9 pitches with nothing
     to compare it with: only perfect pitch could. Before each new tune there the stones run up once, low to high, each
     lit as it sings (0.2 s apart, a 0.6 s rest), then the tune unlit.
   - *The jigsaw's stuck hint waits longer for a grown-up.* A fixed 45 s without a piece placed came in about half the
     games at rung 12 (11 s a piece) and nearly all at 14 (16 s), and a hint holds the level. `skill.stuck` may be a
     function of the rung now: six of the rung's seconds a piece, at least 45 s (66 s at 12, 96 s at 14; 45 s up to 9).
   - Small: an older record with no level starts at `start` without mapping it again; save-compat checks each table has
     one entry per rung of its older ladder.

   **A second fresh reviewer went over those fixes** (31 Dec 2026; fixed too):
   - *A cut game moves him only down, and only when it went badly.* Blocking every move down held a child on a rung
     too hard for him (a phone topped at 8, his level 9.3, slow with a hint: 9.3 for good); a cut game with y < 0 now
     moves him down, from his level as far as it went badly (a third look found the target taken from the small rung:
     a game a little slow there took a level of 10.2 to 8, or 5.5 when unsure; now 10.1). It sets no cap (a tired 9-piece game capped a level-10 player at 4 for three days, on a
     tablet too, and each capped game dragged his level down) and leaves his sureness, last scores and gallop (two
     trivially clean cut games armed the gallop and made the next full game count three times as much).
   - *The first game after a ladder grew is the old pick's.* His level and last rung mapped each on its own dealt
     another game whenever his level did not round to his last rung: 3.4 after an explore of rung 4 dealt new 8 (old 3
     is new 6). `clean` now works out the rung the old ladder's pick would deal next (his level within a rung of his last
     game, the gallop, the free fall) and sets his last rung so the new pick deals where that rung went. Not the cap:
     clean does not know today, and a cap from three days ago had run out for the old pick (the third look); the new
     pick applies the cap, mapped, while it holds.
     `save-compat.mjs` goes through `pick` for every old level a tenth apart, last rungs up to 2 away, runs 0–2, the free
     fall, a cap that holds and one that has run out.
   - The jigsaw's stuck time never gets shorter up the ladder (rung 10's empty frame takes longer a piece than rung
     11's outlines: 54 s at both), and any rung value is safe; taps along the song's run up are left out of its mash
     sign (tapping each lit stone once never reaches it, so this is a guard, checked on the sign itself).
   - For the owner (on #189): the floors' random-tap pay (the song's 3 stones pay a slow random tapper about 1 game in
     18 once he knows the song, 1 in 8 while he learns it, against 1 in 60 and 1 in 25 at 4 stones: a rules model of
     200 000 games; the same question as #222); who is it's floor of 2 pictures pays at most 1 wrong pick and no quick
     wrong tap (the old floor allowed 2 wrong), and a slow random picker in half his games; who is it's 6 pictures at the
     top are 54–65 px on a small phone on its side; old rungs that now meet something new (the jigsaw's old 5 plays a
     faint ghost, who is it's old 1 and up the dig's offset and mirror, old 4 and up a kid's skeleton); hide and seek's
     round start costs 30–46 ms at the top (one hitch, not a freeze).
7. **Log pace** in the table's signals (median seconds a move, his and the bot's turn apart) and read it after the next
   play test (2.3). Build nothing on it before that.

## 5. What to test
**Pure rules, plain node** (new `tools/sim/opponents.test.mjs`, or checks in `tools/opponent-sim.mjs`, part of
`npm run check`):
- **Memory**: at every rung, over 2000 seeded games against each player model, the never-rule counters (just-seen pair
  missed, endgame missed, known-wrong card, same pair again) are 0. At rungs 0–1 a pair gives no extra turn.
- **Tic-tac-toe**:
  - every rung takes a win in one, checked exhaustively over all 5478 reachable positions (small enough);
  - rungs 8–9 never lose, again checked exhaustively;
  - the trap's chosen move has the same minimax value as the best move.
- **Connect four**:
  - every rung takes a straight or row win in one and stops a tower of three (random positions plus hand-made ones);
  - `think()` at a fixed depth returns the same move as the slow reference search (`levels-c4.mjs` `search`) on 200
    positions;
  - no `next()` runs longer than 15 ms;
  - it finishes within the budget with a fake clock.
- **The ladders' bands** (as `opponent-sim.mjs` does today), from the tables above with some slack:
  - floors: an older toddler scores ≥ 60 % at memory rungs 0–1, tic-tac-toe 0 and connect four 0–1;
  - tops: the adult model ≤ 15 % at memory 13; at tic-tac-toe 8 he does not win (draws allowed); ≤ 15 % at connect four
    12;
  - each player's points never rise by more than 5 points from one rung to the next. Today's tables break this once:
    the child goes from 77 to 83 % at memory rungs 4 to 5. The 8-pair rung needs a touch more memory before this check
    can pass.
- **The level finder** (`tools/ladder-sim.mjs`, from `levels-finder.mjs`): a small built-in table of per-rung outcome
  odds stands in for the 1.6 MB game tables. It checks:
  - an adult alone within ±1 by game 6 (median) and 10 (one in ten) in every game with one level (with two levels:
    12 and 16);
  - a child alone never more than 3 rungs up in one game;
  - his too-hard games ≤ 10 %;
  - with two levels, the connect four household's child too hard ≤ 20 %.
- **`tools/skill-sim.mjs`**: the long-ladder players of 2.5 as pass criteria (adult by game 12 median; children
  unchanged).

**The real game in node** (`tools/sim/harness.mjs`, `npm run test:node`):
- memory at rung 0 deals 4 pairs and the turn passes after a pair;
- at rung 2 a pair plays again;
- an old lab save with `games.memory = { s: 0.6, pairs: 7 }` opens and deals the floor;
- connect four at rung 12 thinks while frames keep coming (a frame callback runs during the think) and drops within 1 s
  of game time;
- a long-ladder solo game: an old record keeps its difficulty through the `OLD_TO_NEW` map.

**The browser** (full suite only, never the quick smoke): one step per changed game that its top rung lays out on a
phone-sized page (jigsaw caps at 5×5; who is it with 6 choices fits).

## 6. What the owner must decide
**Answered (30 Dec 2026):**
1. Take turns on memory's first two rungs: yes. Asked again after playing it (31 Dec 2026: "normally in memory … if you find
   a pair you get to go again?"), with the win shares at 5 pairs (a toddler 66 % taking turns, 35 % with the real rule):
   "lets keep it that way", but it must be seen: whose turn it is, and whether a pair goes again (#234).
2. Memory's mistake at rungs 0 and 2: "maybe let it remember longer for harder modes. or even more fancy use belief
   system that gives probabilities for each card what it could be, where forgetting slowly increases these probabilities
   back to uniform. he then does not always pick the highest probability but samples based on those probabilities, then
   you get believable mistakes." Built that way (8.1).
3. Connect four: it always takes its own plain win and always stops his plain threats, especially in the early game,
   where it is very obvious that he can win. Later in a game the easy rungs may make a few more mistakes, the hard rungs
   not (8.3).
4. One level per save; no two-player detection.
5. A proven grown-up gets a fair fight (one in two), not two in three: the top rungs were tuned to about half for the
   strongest grown-up model (8.4).
6. Tic-tac-toe: a draw at the top is fine. At the easiest rungs a game should not end in a draw (8.2).
7. The gallop in the solo games: fine.
8. No pace logging (step 7 dropped).

The questions as they were put:
1. **Memory's floor**: is "take turns" (a pair does not play again, for both) fine for the first two rungs? It keeps the
   two-pair endgame rule at every rung while the youngest still wins about two in three. Without it, the endgame rule puts
   a toddler at about a third at the floor.
2. **Memory's believable mistake at rungs 0 and 2**: it remembers only the last turn, so it may miss a pair seen two
   turns ago, about once a game. Fine for a toddler's opponent, or does it already feel like "they let him win"? The
   other choice is a two-turn memory from rung 0 (the toddler about 39 % at the floor, with take turns).
3. **Connect four's floor**: it always stops towers but may let his row through, and it misses diagonals at the low rungs.
   Is that "knowing the rules"? (It always takes its own straight or row wins.)
4. **Does your father play on your nephew's tablet?** If not, one level per game (simplest, best for both). If he does:
   - two levels by sitting (he starts each sitting with two easy games; the child's too-hard connect four games halve);
     or
   - a hidden grown-up hold on the friend at the table (instant, a parent gate like the gear); or
   - one level, and the child loses a few connect four games after each grandfather sitting.
5. **The target for a proven grown-up**: the same two in three as the child, or a fair fight (one in two)? The ladders
   allow both. One in two means one rung higher for him.
6. **Tic-tac-toe's top is a draw.** A perfect player cannot lose and cannot win; the trap rung beats a casual adult 38 %.
   Is that enough for your father? Connect four is where he can be properly beaten.
7. **The gallop in the solo games**: a child who suddenly "gets it" also climbs 2–3 rungs a game after clean fast games.
   It falls back freely after a struggle. Fine?
8. **Measure pace in the next play test** (lab save only, nothing leaves the tablet)?

## 7. The sketches (`notes/games/pt3/levels-*.mjs`), how to run them, and their limits
| File | What it is | Run |
|---|---|---|
| `levels-mem.mjs` | the memory bot: minds, the never-rules, the levers, the blunder counter, `MEM_RUNGS` (the real-rule part, rungs 2–13 above) | imported |
| `levels-memsim.mjs` | today's bot against the proposed one, every player model | `N=1500 node levels-memsim.mjs` (~1 min) |
| `levels-floor.mjs` | memory's floor: board size, take turns, stronger bots with take turns | `node levels-floor.mjs` (~30 s) |
| `levels-ttt.mjs` | tic-tac-toe: minimax with the quicker win, forks, the trap, `TTT_RUNGS` | imported |
| `levels-tttsim.mjs` | today against proposed | `N=1000 node levels-tttsim.mjs` (40 s) |
| `levels-c4.mjs`, `levels-c4fast.mjs` | connect four: rules, levers, a slow reference search and the fast one (typed arrays, Zobrist, iterative deepening) | imported |
| `levels-c4sim.mjs` | today against proposed, with think times | `N=200 node levels-c4sim.mjs` (several minutes: the deep rungs) |
| `levels-tables.mjs` | 300 games a player and rung, written to `$TMPDIR/my-dino-levels-tables.json` (1.6 MB, not in the repo) | `node levels-tables.mjs` (~2 min) |
| `levels-finder.mjs` | today's staircase, the proposed one (one or two levels, pace), alone and household | `node levels-finder.mjs [memory\|ttt\|connect4]` (needs the tables; `TABLES=` for another path) |
| `levels-compare.mjs` | the same, compact, for a list of option sets | `node levels-compare.mjs '[{"today":1},{"open":99},{"open":2}]'` |
| `levels-solosim.mjs` | `skill.js` (imported from `src/`) on a 14-rung ladder: today against gallop, unsure again, free fall, and the dropped variants | `node levels-solosim.mjs` (5 s) |
| `levels-old.mjs` | the bot before #189 (`src/dino/opponent.js` until step 4, and the old connect four `move` as `c4Move`), "today" in the sims above | imported |

Limits:
- All players are models. A real child is noisier and also gets the table's hints, which none of the models use, so a
  real toddler's floor numbers are likely better.
- The pace numbers are assumed, not measured.
- The household's schedule is invented.
- The connect four times are from this machine.
- The adult models play without the hints a real adult does not need, and none of them tires.
- The solo-game player model comes from `skill-sim.mjs`, which shares the score's ideas (its own note says so), so 2.5
  shows the rule is fast and stable, not that each game's T and E fit a real adult.

## 8. Built: the three opponents (30 Dec 2026, steps 1–3)

Three pure modules, played at the table since step 4 (8.6: the plugins call them through their `think`; `opponent.js`
went, its old bot kept for the sketches as `levels-old.mjs`):

| Module | API | Rungs |
|---|---|---|
| `src/dino/memory-bot.js` | `MEM_RUNGS`, `mind(n)`, `look(mind, i, face, turn)`, `choose(game, mind, rung, rnd) → [a, b]`, `blunders(game, mind, a, b)`, `again(rung, pair)`, `belief()` | 14 |
| `src/dino/ttt-bot.js` | `TTT_RUNGS`, `move(board, rung, rnd)`, `value()`, `perfect()`, `blunders(board, cell)` | 10 |
| `src/dino/c4-bot.js` | `C4_RUNGS`, `think(b, rung, rnd, { now, slice, ms })` (a generator), `move(b, rung, rnd)`, `blunders(b, col)` | 13 |

The checks are `tools/sim/opponents.test.mjs` (in `npm run test:node`, about 10 s; `SEEDS=10` about 90 s, with the deep
connect four rungs' bands), with the sketches' player models in `tools/sim/lib-bots.mjs`
(`node tools/sim/lib-bots.mjs memory|ttt|c4 N` prints a band table). The numbers below are his points in % (a win 1, a
draw ½), from the `SEEDS=10` run. The never-rules are counted by the test's own reading of 1.1, not by the modules'
`blunders`.

### 8.1 Memory: a belief that fades, sampled
**The owner's idea, and how it is built.** The bot's mind keeps, for every card, the face it saw there and the turn it
was last face up (the table shows it every card turned). From that it has a belief per face-down card: the face it saw
gets a *strength*, the rest is spread evenly over the faces still on the table (`belief()`). The strength is 1 in the
turns the never-rules make sure (`sure`: the last turn, or the last two), then it fades by `keep` a turn:
`keep^(age − sure)`. So forgetting moves the belief back towards even, slowly at the high rungs (keep 0.97 at the top: a
card 10 turns old is still 78 % sure) and fast at the floor (keep 0 at rung 0: only the last turn; 0.3 at rung 1: a
card two turns old 30 %).

It plays by sampling, not by taking the likeliest card. A pair it half remembers is tried with the chance it remembers
both cards (`strength × strength`); after its first card the partner is turned with the chance it remembers the
partner. Otherwise its first card is one nobody has turned (when every card has been turned, the one it knows least is
likeliest), and its second a guess among the cards it does not know, each weighted by how little it knows it (a card
nobody turned weighs 1, a faded one less, one in the sure window nothing). This is sampling from the belief: it acts as if it
remembers with exactly the chance it does. `sharp` (1 at the low rungs, 1.5–3 at the top) makes it more decisive: a
strength above ½ is pushed up, below ½ down, as a grown-up goes for what he is fairly sure of. `slip`: reaching for a
faded card it may turn a neighbour instead, with chance `slip × (1 − strength)` ("it was about there").

Why this and not a full table of probabilities per card and face: with each face on exactly two cards, a real Bayesian
mind would also reason "the last two unknown cards must be a pair". That is the endgame never-rule (N2), which holds
anyway; elsewhere the even spread is close enough, and nothing needs storing but a turn and a face per card.

**The never-rules come first** and are code of their own (the belief would keep N1 and N3 by itself, as the sure window's
strength is 1; a mutant must remove both to break them): N1 a pair face up in the last turn (the last two from `sure` 2),
N2 every card seen and two pairs left (also when its first card was the last unseen one), N3 never a card it knows is
wrong, N4 never the two cards just shown. Then the belief, then the levers (`unlucky`, `hide`, `give`, as in the sketch).

**Verdict: the mistakes look like a person's.** Where the partner was seen before the sure window and it missed (the
`SEEDS=10` run), it turned a card nobody had turned (55 471: it forgot), an old card of another face (55 699: it
mixed them up), or the right card's neighbour (28 320, half again as often as chance would put a neighbour there).
Never a card it knew was wrong (0). How often it finds such a pair, by rung (%):

| Rung | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| seen 1–3 turns before the window | 0 | 36 | 18 | 36 | 51 | 65 | 61 | 73 | 81 | 79 | 85 | 95 | 98 | 100 |
| seen longer ago | 0 | 1 | 0 | 1 | 10 | 20 | 24 | 40 | 49 | 55 | 62 | 76 | 81 | 96 |

(Rungs 0–1 since step 4, from a run of 400 games a rung: 8.6.)

**The ladder and the bands** (1333 games a cell):

| Rung | What changes | no memory | toddler | older toddler | child | adult | sharp adult |
|---|---|---|---|---|---|---|---|
| 0 | 5 pairs, take turns; sure of the last turn only (keep 0) | 36 | 69 | 92 | 100 | 100 | 100 |
| 1 | keep 0.3 (now and then an older card) | 27 | 53 | 83 | 98 | 98 | 99 |
| 2 | 5 pairs, the real rule (a pair plays again); the last turn | 13 | 34 | 60 | 84 | 94 | 95 |
| 3 | 6 pairs; two turns, keep 0.25 | 4 | 18 | 47 | 78 | 92 | 95 |
| 4 | older cards: keep 0.55, slip 0.6 | 4 | 15 | 42 | 73 | 90 | 94 |
| 5 | 8 pairs, keep 0.68 | 1 | 10 | 35 | 74 | 95 | 98 |
| 6 | the levers at about half | 1 | 7 | 28 | 62 | 89 | 97 |
| 7 | keep 0.75, slip 0.4 | 1 | 6 | 21 | 51 | 83 | 94 |
| 8 | 10 pairs, keep 0.82 | 0 | 3 | 12 | 42 | 83 | 95 |
| 9 | no levers, slip 0.3 | 0 | 2 | 6 | 26 | 67 | 85 |
| 10 | 12 pairs, keep 0.86 | 0 | 0 | 2 | 15 | 58 | 88 |
| 11 | keep 0.92, sharp 1.5 | 0 | 0 | 1 | 7 | 39 | 75 |
| 12 | 15 pairs, keep 0.94, sharp 2 | 0 | 0 | 0 | 1 | 23 | 66 |
| 13 | the top: keep 0.97, sharp 3, no slip | 0 | 0 | 0 | 0 | 9 | 43 |

**Different from the sketch (`levels-mem.mjs`):**
- A card's life was drawn once when seen (`span` + a `fade` tail); now its strength follows from its age each turn and
  the chance is drawn when it acts. A card it missed once can come back the next turn, as with people.
- `first` is gone (the sampling decides whether it goes for a pair it half remembers); `span` became `sure` (the
  never-rules' window, 1 or 2) and `keep`.
- A slip depends on how faded the card is, not a flat chance for every old card.
- A blind guess may also be an old card it has forgotten, not only one nobody turned.
- N2 also holds when its own first card was the last one nobody had seen.
- Rungs 0–1 (take turns) are part of the ladder, numbered as in 1.3. Since step 4 both deal 5 pairs (they were 4 and 6,
  1.3's numbers: 8.6, rungs 0–1 above from 400 games a cell).
- **The top is near perfect, not perfect** (owner, answer 5: a fair fight). Perfect recall gives the sharp adult 33 %;
  keep 0.97 with sharp 3 gives him 43 %.

### 8.2 Tic-tac-toe
As the sketch (`levels-ttt.mjs`), with three changes:
- **Rungs 0–1 steer away from a draw** (owner, answer 6). Each square's outlook is worked out exactly over the rest of
  the game (memoised), with him taking a win in one half the time and otherwise any square, as a
  toddler: the chance of a draw, and of its own win. It plays only squares whose outlook (a draw counting 1, its own win
  0.25: lower is better) is within `tol` of the best (0.05 at rung 0, 0.25 at rung 1); the levers pick among those. So it keeps a line
  open for him, and a block that would head for a draw is not made: he gets the win. It still always takes its own
  win in one. Draws: 0–2 % at rung 0 and 5–8 % at rung 1 (the sketch: 11–25 % at rung 0), 11–16 % at rung 2.
- A block it did not see is not made by accident (its free square is never his winning one).
- **The trap is memoised**: 48 quick games against the casual grown-up for each perfect square, with a die of the
  position's own, so a position always gets the same counts; it picks among the squares within 2 lost games of the most.

| Rung | What changes | random | toddler | older toddler | child | adult | sharp adult |
|---|---|---|---|---|---|---|---|
| 0 | takes its wins; blocks 15 % (diagonals 5 %); tame; no draws | 68 | 81 | 93 | 98 | 100 | 100 |
| 1 | blocks 35 %, steers more loosely | 55 | 67 | 79 | 90 | 95 | 96 |
| 2 | blocks 45 %; draws allowed | 46 | 58 | 72 | 86 | 92 | 92 |
| 3 | blocks 60 %, likes the middle | 30 | 43 | 59 | 76 | 85 | 87 |
| 4 | blocks 75 % | 20 | 30 | 44 | 64 | 75 | 78 |
| 5 | blocks 90 % | 12 | 17 | 29 | 49 | 64 | 69 |
| 6 | every row and column; half its forks | 6 | 9 | 18 | 37 | 51 | 60 |
| 7 | every block and fork; guards half | 5 | 7 | 16 | 33 | 47 | 57 |
| 8 | perfect, the quicker win | 6 | 7 | 14 | 30 | 39 | 49 |
| 9 | perfect, the trap | 7 | 8 | 12 | 23 | 28 | 49 |

The floor is much easier than the sketch's (the toddler 81 against 65): its draws became his wins. Nobody wins a game at
rungs 8–9; the sharp adult draws (49 %), a fair fight as far as the game allows.

### 8.3 Connect four
**The never-rules** (owner, answer 3): at every rung it takes its own win straight up or along a row and stops his
tower; **in the early game (up to 12 counters on the board) it also stops every row of his**. Later the easy rungs may
miss his row (`block.h`), the hard rungs never. A block it did not see is not made by accident.

**The search** (`think`, a generator): negamax with alpha-beta and a Zobrist table, the sketch's evaluation. It looks at
the clock before every move it tries above the last 4 plies and yields when its slice (8 ms) is spent, so one `next()` is
the slice plus at most one plain 4-ply search (at most 891 positions, about 1 ms here; measured over 400 positions).
Rungs 8–11 search a fixed depth (the same moves on any tablet). The top rung searches 6 plies, then 8 while its 0.4 s
last (counted from the first `next()`; the first depth always finishes). It goes 6, then 8: stopping at 7 instead gave
the strong adult (who searches 6) 18 %, 8 gave him 36 %, and noise 4 brings that to 46 %. Times here, over 168
positions from play: depth 6 alone 2 ms in the middle (at most 14), the whole think 11 ms in the middle (90 % under 31,
at most 95), so a tablet four times slower still reaches depth 8 nearly always.

| Rung | What changes | random | toddler | older toddler | child | adult | sharp adult | strong adult |
|---|---|---|---|---|---|---|---|---|
| 0 | the rules; its own diagonal 30 %; builds nothing, spoils nothing (tame, kind) | 85 | 87 | 92 | 95 | 100 | | |
| 1 | his later rows 10 %; tame and kind 0.8 | 54 | 74 | 80 | 91 | 99 | | |
| 2 | its diagonal 40 %, his later rows 20 %; tame 0.6, kind 0.5, the middle 0.1 | 35 | 49 | 68 | 86 | 98 | | |
| 3 | its diagonal 50 %; his rows 40 %, diagonals 10 %; tame 0.3, kind 0.2 | 17 | 36 | 46 | 76 | 95 | | |
| 4 | 70 %; his rows 60 %, diagonals 20 %; does not hand him a four 30 % | 7 | 18 | 32 | 54 | 91 | | |
| 5 | 90 %; his rows 80 %, diagonals 40 %; does not hand one 60 % | 2 | 11 | 24 | 49 | 86 | | |
| 6 | every four of its own; his rows 95 %, diagonals 70 %; 85 % | 1 | 5 | 14 | 36 | 75 | | |
| 7 | his rows always, diagonals 90 %; never hands him one; half the time a look ahead | 0 | 2 | 4 | 15 | 55 | 92 | |
| 8 | searches 2 plies, noise 10 | | | | 1 | 26 | 82 | 91 |
| 9 | 3 plies, noise 4 | | | | 2 | 9 | 64 | 85 |
| 10 | 4 plies, noise 2 | | | | 0 | 5 | 50 | 68 |
| 11 | 6 plies, noise 1 | | | | 1 | 3 | 19 | 51 |
| 12 | the top: 6, then 8 plies in 0.4 s, noise 4 | | | | 0 | 4 | 23 | 46 |

(Rungs 0–7: 500 games a cell; 8–9: 167; 10–12: 80. The child at 8–12, the adult at 10–12, the sharp adult at 10 and the
strong adult at 8–9 from a run of 120 games a cell, the adult at 12 before the top got its noise.)

**Different from the sketch:** the early-game rule; rung 7 looks ahead half the time (with the sketch's look every move
the grown-up scored 77 % at rung 6 and 41 % at rung 7 here; now 75 → 55 → 26 % over rungs 6–8); the search rungs are 2,
3, 4 and 6 plies with the top at 6–8 (the sketch: 2, 4, 6, 8 and 10), because the owner asked for **a fair fight at the
top**: the strong adult now scores 46 % there (at the sketch's top he won 8 % and lost 85 %). A real player stronger than
the model has no rung above; one could be added (6 then 8 plies without noise: about 36 % for the strong adult).

### 8.4 What the checks show, and what they caught
- **The never-rules hold at every rung**: memory over 1333 games a rung and player (80 394 chances of a pair from the
  last turn, 152 034 from the last two, 109 556 endgames): 0 broken. Tic-tac-toe takes its win in one in every position
  that can come up (4 520 with its turn, three dice each). Connect four over 400 positions from play and every rung
  (10 101 of its own plain wins, 2 730 towers, 3 549 early rows) and in all the band games: 0 missed.
- **Tic-tac-toe's top**: every move of rungs 8–9 has the best value by the test's own minimax (which prefers the quicker
  win), and over the whole game tree, either starting, no perfect move of theirs loses. The trap's square has the best
  value and the most lost games of the casual grown-up.
- **Connect four's search** gives every column the same value as the sketch's slow search (200 positions, depths 1–6);
  the sliced top rung picks within its noise of the best; one `next()` does at most 8 000 positions plus one plain
  search (checked on a clock that counts positions, so a busy machine cannot fail it; on the real clock the middle step
  is about 8 ms, the worst printed); the deadline stops a deeper search when it runs out, and on a slow clock it plays
  depth 6.
- **The bands**: the floors (an older toddler 92 / 83 % at memory 0–1 since step 4, 93 % at tic-tac-toe 0, 92 / 80 % at connect
  four 0–1), the tops (about half for the strongest grown-up model of each game: memory 43 %, tic-tac-toe 49 % in draws,
  connect four 46 %), and no rung easier than the one below by more than 5 points (6 in connect four's smaller cells)
  where the game is in play for a player (10–90 %; far below his level a small board's luck decides: the sharp adult
  94 → 98 % at memory rungs 4–5, 6 → 8 pairs). The drops are larger where a player's level is (the child at memory
  8 → 9: 42 → 26 %; at connect four 6 → 7 → 8: 36 → 15 → 1 %).
- **Mutants** (each rule broken by hand, the file run, the rule put back): 26 tried, 26 caught. Memory: no sure window
  (the explicit rule removed and the window 90 % sure), the window one turn short, no endgame rule, the endgame not
  counting its own first card, a guess that may be a known wrong card, a pair always playing again, no fading, argmax
  instead of sampling, a slip to anywhere. Tic-tac-toe: no win in one, the trap among all squares, the trap ignoring its
  counts, a minimax without the quicker win, no steering. Connect four: its row win by chance, his tower by chance, no
  early-game rule, the early game one or two counters short (one short survived until a hand-made position with 12
  counters was added), no early game at all, a table that trusts a
  bound, an evaluation a hair off, slices that never yield, the clock looked at only once a node (13 280 positions a
  step), the deadline ignored inside the deeper search, the deadline cutting the first depth (a crash). Four of these
  survived the first version of the checks and made them better: the quicker win, the coarser clock, the deadline
  inside the search, the slip to anywhere, the early game's last counter.

### 8.5 Open
- Memory's top is near perfect, not perfect, for the fair fight. Tic-tac-toe's floor is very easy (random taps win
  68 %, a toddler 81 %), because its draws became his wins.
- A plain grown-up (the "adult" model) is at his 50 % around memory rung 10, tic-tac-toe 6 and connect four 7; the tops
  are tuned for the strongest model. If the grandfather is stronger than the strong adult at connect four, the ladder
  needs one more rung.
- The finder: built (8.6). The cliffs stay (connect four 6–8 for a child).


### 8.6 Step 4: the opponents at the table, and his rung (30 Dec 2026)
**At the table.** The plugins play the bots through a `think` of their own (the tests replace it):
- `memory.js`: its two cards from `choose`; every card turned, his and its own, is shown to its mind (`look`) with the
  turn number when the turn settles; the pairs from his rung's `MEM_RUNGS`; at rungs 0–1 the turn passes after a pair
  (`again`), for both.
- `ttt.js`: its square from `move`. The rungs that look to the end of the game (0–1 steer, 8–9 perfect, 9's trap plays
  games out) worked out the whole game in its first move, 15–35 ms in one frame on a laptop (review of step 4). Now the
  empty board's answers are constants (`OPENING`, checked against the search) and `ready` does the rest ahead, in slices
  of about 200 positions (half a ms here) stepped by the plugin's `tick` from the moment a game opens and after every
  move, for its next position (his turn: every board his move can make); its move waits for that work (`dinoTurn` sets
  `wait`, `tick` moves when it is done) and is then a lookup.
- Its tells (the eye flick, the nervous darts) by rung: the lower 60 % of each ladder (`ladder.js` `TELL`, the plugins'
  `tells(rung)`). The table read the old skill `s`, which no game sets since this step, so it told at every rung.
- `connect4.js`: the search starts when its turn begins, on a copy of the board, and the plugin's `tick` steps it once
  a frame (a slice of 8 ms: one `next()`; `dinoTurn` steps too when it comes in the same frame, never twice). Its
  column is dropped when the "hmm" is over (`dinoTurn`, 0.7 s into its turn), or as soon as the search is done after
  that, with the thinking face again (hushed) while it runs on. A search that throws drops in the middle-most open
  column.
- His blunders (`blunders` of each bot) are counted on his own moves before they land (memory: before his two cards
  are shown to its mind, else every pair he turns looks known), never on the friend's step; the plugin's `endGame` hands
  them, the rung played and (memory) whether most of the pairs were his to `ladder.js`.

**His rung** (`src/dino/ladder.js`, pure; the sketch's `finder()` with one level, owner's answer 4). A win: up half the
step, and a rung more when it was clean while the step is 1 or more; a loss: down a step, and **a rung more after a loss
in a row** (`DOWN2`, every game); a draw: nothing, and it breaks a run of losses. The step starts at 2 rungs, ×0.6 when
the result turns (at least ½), ×1.5 after three wins in a row (at most 2). A game the level rule holds (`_level`: the
friend's step won it, called away, the wrong game, bored) is counted and turns who starts, nothing moves; left while
not behind: nothing moves; left while behind: a loss. Different from the sketch:
- **Clean** also needs a moment for a blunder (`dec ≥ 1`: a block was there, a win he did not take, a pair seen in the
  last two turns, the endgame). A toddler's win at rung 0 is often blunder-free only because no such moment came, and the
  extra rung for it lifted him off the floor too fast. **His winning move is no such moment** (review of step 4): it ends
  the game, so every won game had one and 41–74 % of the toddler's wins at rung 0 were clean by it alone (game 2 at rung
  1.3–1.6); nor are memory's last two cards (no choice). A consequence: tic-tac-toe's easy rungs make no line he has to
  block, so a grown-up's first wins there are plain, half a step each (the sharp adult at rung 5 after 5 games, was 6).
- The cap of 3 rungs above his last game is gone (with one level it never binds), and so are `open`, `hi` and `S`.
- The rung more after a loss in a row is in all three games. Connect four needs it (no draws: a child at q 0.3 lost
  four in a row in 26 % of parks without it, 5 % with it, the owner's rule asks for at most 1 in 20 to 1 in 10).
  Memory's take-turns floor has no draws either, and tic-tac-toe's toddler gained from it too (finder, 400 parks: the
  memory older toddler's 4 losses in a row 17 → 5 %, the child's 12 → 3 %; tic-tac-toe's toddler 19 → 9 %, a random
  tapper 25 → 16 %), at no cost to his first games or where he settles.

**Memory's floor changed.** With 4 pairs and take turns, the toddler drew 45 % of his games at rung 0 (won 39, lost 17),
against the owner's answer 6 (a draw is fine at the top, not at the easiest levels); 5 pairs cannot draw. Rung 0 is
now 5 pairs and sure of the last turn only (keep 0, as 1.3 says); rung 1 the same with now and then an older card
(keep 0.3; it was 6 pairs and sure of two turns, a cliff for the toddler: 59 → 32 %, now 69 → 53 %). Bigger boards at
the floor do not help the youngest (5–10 pairs: 69–73 % for the toddler model).

**The numbers** (`tools/sim/ladder.test.mjs`: 30 games a park from a new record, the player models of `lib-bots.mjs`;
memory and tic-tac-toe 400 parks, connect four 150; his points, a draw half):

| Game, player | first game | first three | games 11–30 | 4+ losses in a row (parks) | first loss, wins in a row (medians) | his rung, games 21–30 | after 5 games |
|---|---|---|---|---|---|---|---|
| Memory, toddler | 71 | 58 | 59 | 22 % | game 2, 4 | 0.5 | 0.5 |
| Memory, older toddler | 90 | 77 | 66 | 5 % | 3, 5 | 1.7 | 2.1 |
| Memory, child | 99 | 88 | 64 | 3 % | 5, 5 | 5.7 | 5.0 |
| Memory, sharp adult | 100 | 96 | 69 | 1 % | 8, 7 | 11.5 | 9.0 |
| Tic-tac-toe, toddler | 92 | 74 | 65 | 4 % | 3, 5 | 1.1 | 1.2 |
| Tic-tac-toe, older toddler | 98 | 84 | 66 | 3 % | 4, 5 | 2.3 | 2.2 |
| Tic-tac-toe, child | 99 | 92 | 61 | 1 % | 6, 4 | 4.1 | 4.0 |
| Tic-tac-toe, sharp adult | 100 | 97 | 52 | 0 % | never, 3 | 8 | 5.0 |
| Connect four, toddler | 94 | 75 | 68 | 5 % | 3, 5 | 1.1 | 1.3 |
| Connect four, older toddler | 96 | 85 | 69 | 2 % | 4, 6 | 1.7 | 2.2 |
| Connect four, child | 95 | 90 | 68 | 7 % | 4, 6 | 3.2 | 3.2 |
| Connect four, adult | 100 | 99 | 68 | 4 % | 7, 6 | 6.1 | 6.0 |
| Connect four, a child at q 0.3 | | 79 | 68 | 3 % (19 % without the rung more) | | | |

(The numbers since the review of step 4: his winning move no longer counts as a moment for a blunder. Before, the first
games were 72 / 89 / 93 % and the q 0.3 child's runs 5 %. Memory's rows since the integration with #191: his first game
in his park is the lesson's (`memory.js` `demoCards`): the dinosaur turns a pair first, then (since #238) the cards are
mixed and the real game is his to begin; `lib-bots` `memGame` plays it as a game he begins (until #238 the pair was set
aside, one pair more dealt). Scored as the dinosaur's, as first merged, that pair
took the toddler's first game from 71 to 45 % (the real table, 80 seeds: 83 → 48 %), as the bots' memory cannot see
the score to make up for it.) The owner's rule the other way round (not always winning
before he loses sometimes) is checked too, as `opponent-sim` did: every child's first loss by game 8 and at most 6 wins
in a row past his first three (medians; connect four's older toddler and child sit at 6, on the bound), and he starts
half his games. The strong adult at connect four (finder, 40 parks): rung 10.2 in games 21–30, 63 % of his points
(`SEEDS=10 ladder.test`, 20 parks: rung 10.5, 62 %; rung 5 after 5 games). A
toddler loses a memory game without a single pair of his own in 2 % of his first ten games; over all 30, every child
under 3 % (checked: 0.5–1.6 %). An old record (`{ s, … }`) starts at the
floor: a child is back at his rung in about 5 games, a grown-up at rung 6–9 after 5.

**Saved**: `games.memory | ttt | connect4` = `{ v: 2, lo: { lv, step, dir, wins }, t, last, streak, won, lost, tied,
left, childFirst }`, cleaned on every load (`save.js` `cleanGames` → `ladder.js` `clean`: odd values into range, an
older record fresh with its counts). The transfer link carries his rung in each (`architecture.md`, "Transfer link").

**Thinking at the table** (`tools/sim/games-bots.test.mjs`, on a clock of 1000 positions a ms): the top rung has its
column 0.08 s into its turn (0.4 s on a tablet ten times slower: the deeper search's 0.4 s), before its "hmm" is over,
and drops 0.6 s after the "hmm". One slice is 8 ms and at most one plain 4-ply search past it (8.3): 8 517 positions at
most at 1000 a ms; on the tablet ten times slower that plain search is the larger part (1 524 positions, about 15 ms in
a frame, during the top rung's 0.4 s).

**Checks**: `ladder.test.mjs` (the rule game by game by hand, each constant pinned from both sides, the endings, the
clamps, `clean`, a win whose only moment was the winning move; the table above with bounds), `games-bots.test.mjs` (the
three bots through the real table at rungs from the floor to the top: the never-rules, memory's mind against the table's
own record of the cards, the rung played, his blunders against the test's own count on the board, the friend's step not
his, the slices, the thinking face, connect four's held ending; tic-tac-toe's work ahead: its move does none, a slice
at most 200 positions and one small board, its move waits when the slices are too small; the tells asked for at the
floor and the top of each ladder and seen in the games), `opponents.test.mjs` (`OPENING` against the search, `ready` on
a module just loaded),
`memory-play`, `table-hooks`, `table-ttt`, `connect4-play`, `level-rule` (the records and the endings in real games),
`save-compat.mjs` (old records, odd values, the link). Mutants (one at a time, the file put back): 44 tried, 43 caught.
The one left is memory's own `clean` skipped, which changes nothing in the game: every record has been through
`cleanGames` when the save loaded. Ten survived the first version of the checks and made them better: a clean win
without a moment for one, an old record that has a `lo`, the friend's step counted as his (memory, tic-tac-toe), two
slices in a frame, no thinking face, a drop before the "hmm", a search during its own counter's fall, connect four's
held ending, and his blunders compared only as sums (a wrong column's count matched by chance). Two memory mutants
first "failed" connect four's timing check, which measured from the start of its turn (its feeling about his move can
delay the "hmm"); it now measures from the "hmm".
After the review of step 4 (the winning move, the tells, tic-tac-toe's work ahead, the link, the hand cases): 45 more
tried, 44 caught. The one left warms the trap also where it has a win in one (work it never uses; nothing changes).
Five survived a first version and made the checks better: the tells' line moved (0.6 → 0.5 or 0.7) passed while the
check asked the ladder where the line is, so it now names the rungs and asks either side of them; the trap warmed for
the wrong position on its own turn (no case of its turn after the first move); the trap's plies not counted (the
slices were measured by the same count: the trap's slices are now counted on their own); the work keyed by whose turn
only, or warmed as if it were always its turn (its move then waited and still looked up: the work during his turn is
now checked against every square he can take).
A second look at those checks (four that did not test what they claimed): its waiting move with `wait` never cleared
marked its own square again some 35 times and no check looked at its marks (games-bots now checks every mark of its:
an empty square, its turn, one a turn); the link's "never moved" was pinned on one side only (a record after one win
and after one loss now travel as rungs 1 and 0); the trap's slices sat far under a bound made for the value walk
(rung 9's are now held to 200 + 9); and two counts did not hold at one seed (a random child's blunders, now over the
three games at one seed; the rung-to-rung rises, whose slack now grows with fewer games a cell). Mutants: 7 more, 6
caught; the one left drops `dinoCell`'s own turn guard, which nothing reaches (it is only called on its turn).

**Open**
- **The youngest toddler at memory** loses four in a row in about 1 park in 4, from the floor itself (he wins 69 % there;
  nothing is easier without breaking a never-rule). A real toddler gets the hint ladder, which no model uses. Owner or
  the next play test.
- The finder aims at two wins in three for everyone, so a grown-up settles below the top, where he wins about two in
  three (the sharp adult at memory rung 11.5 of 13, tic-tac-toe 8 of 9, the strong adult at connect four 10 of 12); the
  top's fair fight (answer 5) is the strength of the top rung, not where he plays most.
- On a slow tablet a top-rung frame can carry about 15 ms of search (above).
- On their bounds (review of step 4): connect four's older toddler and child win at most 6 in a row (median; the bound
  is 6), the grown-up at connect four is at rung 6.0 after 5 games (bound 6), and tic-tac-toe's sharp grown-up at 5.0
  (the bound was 6; lowered to 5 with the winning-move rule, which leaves his first wins there plain).
