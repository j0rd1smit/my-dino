# His level in every game: signals, one shared level finder, the ladders (play test 2, section H)

Specialist brainstorm, 28 Dec 2026. A design proposal: no project file was changed. Sources: notes/games/README.md,
notes/games/playtest-2.md (H, plus the level parts of C, E and G), issues #178 (the bandit question and the rating
proposal) and #180 (random tapping), `src/dino/opponent.js`, `tools/opponent-sim.mjs`, the level code in every lab game,
`src/scenes/table.js` (idle nudge and sweep, `_leaveGame`, `_payStar`), the break review
(`scratchpad/games-lab/review-break.md`: B4, R1, R3).

A working sketch of the model and its simulator, both run:
- `notes/games/pt2/adapt-sketch.mjs` (65 lines, pure)
- `notes/games/pt2/adapt-sim-sketch.mjs` (`node adapt-sim.mjs`, about 1 s)
- (its output was in the brainstorm's scratchpad; run it again)

---

## 0. The verdict, first

**Do it, but small, and only for the games he plays alone.** One pure module (`src/dino/adapt.js`, ~70 lines) with one
record shape and two functions (`pick` before a game, `adapt` after), plus one shared signal collector in the table. No
bandit, no Glicko, no fitted difficulty model: each game keeps a hand-ordered **ladder of rungs** (a rung is a full set
of knobs: stones and tune length, pieces and ghost picture, …), and the model only decides which rung.

Why now and not "just fix the seven rules":
- Every one of the six together-games is being reworked in this round anyway (song gets 4/6/8/9 stones, jigsaw gets real
  pieces and more pictures, hide and seek gets 3 rounds, shadow and fossil may merge, spot the difference gets new
  paintings). Their level code will be rewritten either way.
- The expensive part is **not** the model: it is collecting the signals (active time, hints, misses, why he left, random
  tapping). Fixing the per-game rules needs that same collector. Once it exists, the shared model costs ~70 lines and one
  simulator; six hand rules cost six simulators (only memory and tic-tac-toe have one today).
- Today's rules are each broken in a different way (table below). The same three bugs keep coming back: levels that only
  go up, a random tapper who levels up, and leaving that means nothing or the wrong thing.

What it does **not** replace: the opponent staircase for memory, tic-tac-toe and connect four (then `opponent.js`,
since #189 `ladder.js`, `pt3/levels.md` 8.6). That tunes the opponent to a win rate (two in three) and works. Those games
only get the shared signals that matter to them: random tapping (no step up), leaving (what counts as a loss), and
connect four's floor (R1).

| Game | Today's rule | What is wrong |
| --- | --- | --- |
| shadow | ≤ 1 wrong: up; > rounds wrong: down | a random tapper at 3 shadows has ≤ 1 wrong in 11–15 % of games and goes up; time and hints ignored; up after a single good game |
| fossil | level = digs / 2 | only ever up; exposure, not skill |
| jigsaw | finished: up one; left twice: down | one 4-piece finish = 9 pieces; time ignored; a tired leave near the end counts like a give-up |
| song | all three tunes: up; none: down | three wrong notes end it with the full party and a star (R3); leaving changes nothing (N1) |
| spotdiff | no hint and misses ≤ 2n: up; ≥ 2 hints: down | the down rule is unreachable (B4: one nudge per game), so it only ratchets; random taps cover 29–47 % of the picture |
| hide | every round found: up; a minute idle: down | random taps find everyone; up every round (level 3 after 4 rounds) |
| connect4 | the staircase | at s = 0 it still takes a win 30 % of the time: a random-column child loses 73 % (R1) |

---

## 1. The shared model

### 1.1 The record (per game, inside `save.games[id]`, kept by keepUnknown, no save version change)

```js
a: {
  lv: 0,      // his level, in rungs, a float (0 … top + 0.49). The rung played is round(lv).
  sd: 1.2,    // how unsure we are, in rungs (1.2 new … 0.5 settled). Big sd = big steps.
  day: null,  // the local day number of his last game (for the decay)
  last: null, // the rung he played last (the next game is never more than one rung away; #189: up to 3 after clean fast games, any drop after a struggle)
  run: 0,     // clean fast games in a row (the gallop, #189)
  fall: false,// the last game that said something was a struggle or had two hints: the next may drop freely (#189)
  v: 2,       // the version of the game's ladder the record's rungs are on (none: 1; #189, OLD_TO_NEW: an older one is mapped up, one never played (n 0) at the old floor starts on the new floor; no table: left on the version it reached)
  ys: [],     // the last 5 game scores y (−1 … +1), for the exploration rule and the dev panel
  ex: false,  // the last game was an exploration (never two in a row)
  cap: null,  // a "too long" cap: he left tired at this rung; no longer games for 3 days
  quit: null, // the rung of his last game of this kind if it ended with the quit sign, today (the back-to-back rule, #216)
  n: 0,       // games counted
}
```
`clean()` migrates an old record: `lv = <old level mapped onto the new ladder>`, `sd = 0.8` (we already know something).

### 1.2 The functions

```js
pick(a, spec, today, rnd) → { rung, explore }   // before a game
adapt(a, sig, spec)        → { y, rated, star }  // after it (finished, left or swept)
```
`spec` per game: `{ top, T(rung), E(rung) }`: the last rung, the expected **active** seconds at a rung, and the mistakes
allowed at a rung (the "allowance"). `sig`: the signals of section 2.

**One game's score y** (+ too easy, − too hard, 0 just right):
```
finished:  speed = clamp(log2(T(rung) / t), −1, 1)       // twice as fast as expected: +1, twice as slow: −1
           acc   = clamp(1 − 2·err / E(rung), −1, 1)      // no mistakes +1, half the allowance 0, the allowance −1
           y     = 0.3·speed + 0.5·acc − 0.35·hints       // (accuracy counts more than speed for a three-year-old)
           a game with a hint never scores above 0
left:      nothing played yet (< 2 real actions) or night:  no information (weight 0)
           left while struggling (section 2.1):            y = −0.7
           left at ≥ 60 % progress, not struggling:          y = −0.15, and cap = this rung ("tired": too long, not too hard)
           otherwise:                                      y = −0.35
random:    y = min(y, 0), weight ½ (never up; a little down: maybe he does not get it); no star (section 2.3)
```

**The move** (a one-number Kalman filter: "his level is a running average of the level each game says he is at; the
average listens a lot at first and less later"):
```
e  = rung + 2.5·y                        // the level this game says he is at
k  = sd² / (sd² + 0.7²) · weight         // new: k ≈ 0.75 (fast); settled: k ≈ 0.34 (slow)
   × 0.9 when e > lv                     // up a touch slower than down (too hard costs a toddler more than too easy)
   × 0.5 for an exploration that went badly
lv += k·(e − lv);   sd = max(0.5, sd·√(1 − k))
```

**The rung to play:** `round(lv)`, never more than one rung from the last game, never above a tired-cap. Since #189
(`pt3/levels.md` 2.5, built 30 Dec 2026) on the way up 2 rungs after a clean fast game (y ≥ `CLEAN` 0.6: finished, no
mistake or nearly, fast, no hint) and 3 after two in a row (`GALLOP`, `upTo(run)`), and two in a row set sd back to sd0
(unsure again: else a sure level moved less than a rung a game, even when every game was too easy); on the way down as
far as `round(lv)` says after a game that ended "struggled" or with two hints (the free fall, `fall`). The record keeps
`run` (clean fast games in a row) and `fall`; the wrong game and one he was called away from leave both. A record of a
ladder that grew is mapped on load (`clean(raw, start, spec)`: `spec.v`, `spec.OLD_TO_NEW`, `remap`; levels.md 4 step 6).
**Exploration (the bandit part of #178, kept small):** when sure (sd ≤ 0.8) and the last two scores were both ≥ 0.15, one
game in five is played one rung up; never two in a row. A good result there moves him up (it is evidence like any other);
a bad one costs half.

**Decay over days:** at the first game of a new day, `sd = min(1.2, √(sd² + 0.04·days))` (a child who got better is
found again quickly) and `lv −= min(1, 0.1·days)` (a warm-up after a break: two weeks away starts one rung lower and
climbs back in two or three games). A tired-cap is forgotten after 3 days.

Every number above is in the sketch (`adapt.mjs`, `DEF`), and the simulator below is what chose them.

### 1.3 What the table adds (needed whatever model is chosen)

A **signal collector** the table owns and resets per game (also used by hide and seek in the park). Games report three
things; the table measures the rest:
- `T.hit()` a right step (a piece placed, a right note, a difference found, a right shadow, a hider found);
- `T.miss(x, y)` a wrong step (a wrong stone, a puff on nothing, a wrong shadow, a piece dropped in a wrong place);
- `T.progress(f)` how far the game is (0 … 1).
The table measures: **active time** (his turn, not busy; any gap without a touch counts at most 15 s), every tap's time
and place (palm filtered), the hints given, the time since the last `hit` (**the progress clock**), why he left
(`x` the red ✕, `sweep` the idle sweep, `night`, `menu` he picked another game), and whether he started the same game again
within 15 s of the end screen.

Fix with it: `_nudged` is cleared on every touch (B4), so a second hint can come. Hints come from the **progress clock**
as well as the idle clock: a child who keeps dragging pieces around without placing one is stuck, not idle (the owner's
"45 s and no action" for the jigsaw). Long games (jigsaw ≥ 16, hide and seek) get a longer sweep (90 s instead of 45 s),
or the sweep puts a 25-piece puzzle away before its first hint.

**A dev panel** (`?dev=level`, lab slot only): after each game, the rung, lv ± sd, y and the signals in a corner, and a
log in localStorage the owner can copy. That is how T(rung) and E(rung) get calibrated from his real play: they are the
one thing the simulator cannot know.

---

## 2. The signals and what each means

### 2.1 For every game

| Signal | How it is measured | What it means | What it does |
| --- | --- | --- | --- |
| finished, fast | active time < ½ T(rung) | too easy | speed +1 (y up to +0.3 from speed alone) |
| finished, slow | active time > 2 T(rung) | hard, or dawdling | speed −1 (weighted low: 0.3) |
| mistakes | misses vs E(rung) | about right at ½ E | acc +1 … −1 |
| a hint needed | the idle nudge or the progress-clock nudge fired (an idle one past the pause rule, or taken by his next step, 2.5) | stuck | −0.35 each (max 2), and the game cannot score above 0 |
| a mistake right after a hint | a miss within 5 s of a hint | the hint did not help: really too hard | counts as two misses |
| the same wrong answer twice | same wrong target in a round | confusion (look-alikes) | a normal miss; logged (the merged game may want it) |
| **left early, nothing done** | < 2 steps, or < 10 s active, and not struggling (built so 29 Dec 2026, #183: a quick leave while stuck is "left while struggling"; 2.5: "the wrong game") | not interested now (or picked by mistake) | **no information**: nothing moves |
| **left while struggling** | a hint with no hit after it, ≥ 3 misses (hide and seek: the empty covers since his last find, 3 or more beyond one hider's), or no hit for 30 s, all within the last 30 s; or he gave up on a mistake (the ✕ with a miss in the last QUIT = 10 s, no hit since) past the first 10 s and his second step while not doing well (more misses than the game allows for the steps done and the one he is on: E × min(1, progress + unit)) or for the second game of this kind in a row today at this rung (one slip is tired, a pattern too hard: "The quitter" below); also a long try with a hint and under half done (2.5) | too hard | y = −0.7 |
| **left late, not struggling** | progress ≥ 60 % | tired: the game is too long for him | nothing moves (before 30 Dec 2026: y = −0.15), but the 3-day cap on this rung (no longer game) |
| left in the middle | anything else | bored (owner, #216) | nothing moves (before 30 Dec 2026: y = −0.35) |
| the idle sweep | 150 s untouched (the table's sweep; the jigsaw's 240 s) | called away | nothing moves (#216; before: as "left", struggle decided) |
| night ends it | the day ends | bedtime | no information |
| played again at once | the same picture within 15 s of the end | fun | no move; allows an exploration next |
| picked another game | at the end screen | nothing | no move |
| slow first action | > 15 s before the first tap | does not know what to do | the tutorial hand, no level change |
| off-task taps | taps on the dinosaur or his badge mid-game | distracted | logged only (too ambiguous to act on) |
| days away | `today − day` | maybe better, maybe rusty | sd grows; lv −0.1 a day (≤ 1) |
| **random tapping** | 2.2 | not playing the game | never up, no star (2.3) |
| **finished with the friend's step** | the hint ladder's last rung did a step with him | helped | never up; down when he was stuck at its step or at the end (#219 1b), else nothing; the party and the star stay (#211 1c, 2.5) |
| **not played well** | below the game's own number (2.6) | finished by luck or by tapping everything | never up, no star, no growth (#214) |

Why "early" is not "too hard": a three-year-old who taps a picture and leaves after 5 s has not met the difficulty yet.
Counting that as "too hard" (the owner's first guess) would push a child who simply prefers another game to the bottom.
It is the **struggle in the last 30 s** that says "too hard", whenever he leaves.

### 2.2 Random tapping (#180)

A game is flagged **random** when at least two of these hold (each game supplies its own chance and thresholds, 2.4):
1. **Rate:** more than 3 taps a second over any 3 s of his turn (a toddler who is choosing taps about once a second).
2. **Precision at chance:** hits ÷ (hits + misses) ≤ chance + 0.15, over at least 6 taps (chance: what a blind tap
   would hit: 1/n shadows, 1/stones, the share of the picture the circles cover, …).
3. **Taps while it is not his turn:** ≥ 4 taps on stones while the tune plays, on shadows during the found animation,
   on the board during the dinosaur's move.
4. **Too fast to look:** the median time from "his turn" to his tap < 0.6 s.
A palm is filtered already and does not count as taps. A full hand smearing in the fossil dig is the game, never random.

### 2.3 What random does

- **No level up** (y ≤ 0), and only a half step down (he may not get the game: an easier rung has fewer choices).
- **The party stays, shorter, and pays no star and no growth.** Nothing fails, nothing is taken away, nothing scolds; the
  star simply does not fly. (This is #180's options b + d. Option c, capping growth with the stars, I also recommend: a
  game pays growth only while the star cap allows. **Owner decision**, label `needs-owner`.)
- **The dinosaur models slowing down** (no words): song: it taps the first stone slowly with its paw, looks at him, waits;
  shadow: it looks from the dinosaur to each shadow in turn; spot the difference: it looks from one picture to the other.
  A mash during the tune (song) makes it cover its ears for a second, a giggle, and the tune starts again.
- Two random games in a row at a rung: the next game one rung lower (fewer stones, fewer shadows: easier to "get").

In the simulator a random tapper stays at rung 0 in every run (today's rules: the top rung, median 8 of 8) and gets no
star in 90 % of games (the detector is assumed to catch 90 %; 3 % of real games falsely flagged).

### 2.4 Per game: the signals and their starting values

T(rung) is the expected active seconds for a child at that rung, E(rung) the mistakes allowed. These are **starting
values**, to be calibrated from the dev log of the owner's play tests.

**Copy the song** (rungs in 3.1)
- Active time = his turns only (the tunes playing are not his). T = Σ over the 3 tunes of (1.5 + p·length) s, p = 0.9 s
  a note at 4 stones, 1.1 at 6, 1.3 at 8, 1.4 at 9.
- Mistakes = replays (a wrong note replays the tune). E = 3 per game: 0 replays → acc +1; 1 → +0.33; 2 → −0.33; 3 → −1.
- Ended kindly before the first tune was copied: y = −1 (as today's "down", but now through the model).
- Random: chance = 1/stones; rate > 3/s; ≥ 4 taps while the tune plays; first-note right ≤ 1/stones + 0.15 over the game.
- Left: struggling = a replay in the last 30 s. Leaving during the third tune after two copied = tired (progress 0.67).
- The dance reward (owner G) plays for a finished, not random game.

**Jigsaw** (rungs in 3.2)
- T = n·(3 + 0.12·n) s, ×1.15 when the ghost picture is faint: 4 → 14 s, 9 → 37 s, 16 → 79 s, 25 → 150 s, 36 → 264 s.
- Mistakes = a piece dropped on the frame, not in its place (a drop on the table is just putting it down). E = 1 + n/2.
- Hint: no piece placed for 45 s (the progress clock, the owner's number), even while he moves pieces. Sweep: 90 s idle.
- Left late (≥ 60 % placed): tired, the 3-day cap. This matters most here: a child who finishes every 16 in 90 s and leaves
  every 25 at 70 % is not lacking skill but attention; the cap keeps him at 16 for a few days instead of dropping to 9.
- Random: drops on the frame > 3·n, or > 1 drop a second over 5 s. (It cannot be finished at random: the snap needs a
  piece near its home.)
- The pieces are cut once at the first layout: the rung played is what the screen allowed (a phone caps it at 5 × 5);
  the score is for the rung really played (today's `_played`).

**Spot the difference** (rungs in 3.4)
- T = per difference 6 s (big) or 10 s (small), + 4 s.
- Mistakes = puffs on nothing (a tap on a found one is not a miss). E = 1.5·n.
- Hints: the nudge (now able to come twice: the B4 fix).
- Random: precision ≤ coverage + 0.15, where coverage is the share of the picture the hit circles cover (the game knows
  it; 29–47 % today), over ≥ 6 taps; or > 2.5 taps a second over 3 s.

**Hide and seek** (3 rounds, rungs in 3.3)
- The level moves once per game (3 rounds), never per round.
- T per hider = 10 + 4·h s (round 1 warm-up: ×0.8). Mistakes = wrong spots tapped. E per hider = 2 + h/2. h is the rung
  until the longer ladder (#189 step 6); since then the first ladder's rung each rung came from, a new one between two as
  far between (`hide.js` `HARD`; the 12 rungs and their T and E: `notes/games/hide.md`).
- Hints: each step of the hint ladder (sniff, peek, giggle, step out) counts as a hint; a hider found only when it stepped
  out counts two. A round that ends by the graceful exit is "helped": the game cannot score above 0.
- Random: > 60 % of taps on grass (no spot) at > 2 taps a second.
- **Elimination is allowed, but not rewarded:** a hider found after tapping ≥ 70 % of the spots one by one is real play
  (a three-year-old searching systematically) but tells nothing about seeing a tail: that hider counts y = 0 (no up).
- Left: the ✕ or a minute idle with someone hidden after a hint = struggling.

**Whose shadow / fossil dig / the merged game (slot)**
The other specialist designs the merged game; it plugs in with its own `spec` and these signals:
- **first-choice right** per round vs chance 1/choices (the main skill signal: mistakes = wrong first choices);
- **time to choose** from the moment the round is ready; T per round = 3 + 1.5·choices s (+ the cleaning time if a
  minimal cleaning is required before a guess: the owner's safeguard, measured separately as dig time);
- **minimal cleaning** before a guess counts: a guess before it is not possible (no signal needed), so random guessing
  is blocked by the design; random = first choices at chance + fast choices (< 0.6 s after the choices appear);
- **hints**: the nudge wiggles the right one (counts as a hint), the sniff over buried bones (counts as half);
- rungs: `spec.top`, `T(rung)`, `E(rung)` from its own ladder (rotations, translations, obscured parts, missing bones,
  look-alikes). Rule for that ladder: one knob a rung, the knob that a three-year-old notices least first.
If they stay apart: **shadow** rungs = today's LEVELS plus "slightly obscured" rungs; E = 1 per game at 3 shadows, 2 at 4;
**fossil** has nothing to fail and nothing random; it uses time and the sniff hint only (T = 25 + 8·rung s of digging),
and the score just picks the sand depth (low priority: today's exposure rule is harmless).

**Memory, tic-tac-toe, connect four** (the staircase stays)
- Random: memory: he turns a card he has seen while its match is known to be open ("missed a known pair") ≥ 3 times, with
  fast taps; tic-tac-toe and connect four: he did not take his own win in one ≥ 2 times in a game, and the median move time
  < 0.8 s. A random game: his win does **not** raise `s` (a loss still lowers it), no star.
- Left: as today a leave while behind counts as a loss, **but only after ≥ 4 of his moves** (early is no information).
- Connect four: the take-a-win chance goes to ~0 at s = 0 (R1), and connect four into `opponent-sim.mjs` with a
  random-column child (bound: wins ≥ 45 % of games 11–30).
- The opponent's "nervous" face (another specialist) uses the same check: it can lose in one move.

### 2.5 How a game ended (#216, #211; built 30 Dec 2026)

One rule for every game, `skill.js` `ending(sig, spec)`, and one place that applies it: the table's `_level` at every
end (finished, the ✕, the sweep, the night). A game alone moves its level (`adapt`); a turn game its staircase
(the plugin's `endGame`, which hands `hold` to `ladder.js` `end` when the ending moves nothing: the game is still
counted, who starts still turns; #189 replaced `opponent.js`'s staircase, the endings stay). Hide and seek, a park game, calls the same functions itself. `T.state.lastSig.how` says which it was.

| Ending | When | What moves | Why |
| --- | --- | --- | --- |
| finished | all done, without the friend's step | the level as 2.1 | |
| helped | finished, and the hint ladder's last rung (the friend's step) did one of the steps; not "struggled" (next row) | nothing; never up; the party and the star (if played well) stay | owner, #211 1c and #219 1b: the step may win the game for him, so it never moves him up |
| called away | the sweep (150 s untouched; the jigsaw's 240 s) or the night | nothing | he was not there. Hints from an untouched stretch with no step of his after them do not count either (below) |
| the wrong game | under QUICK = 10 s of play, or under 2 steps of his own (right + wrong + his pieces in a turn game; the friend's step is not his), and not "struggled" below. A turn game's 10 s are the game's own, the dinosaur's turns too | nothing | picked by mistake or not now: he never met the difficulty. A turn game: six quick cards in 4 s of his own over 20 s of the game are a game played (the review of #216, D3) |
| struggled | stuck when he left (2.1: a hint with no right step after it, 3 misses, or no right for 30 s, in the last 30 s; or the ✕ with a miss in the last QUIT = 10 s and nothing right since, only past QUICK and while not doing well: more misses than E × min(1, progress + unit), the steps done and the one he is on, hide and seek's own count of empty covers for the hiders found and the one he seeks, or when his last game of this kind today at this rung ended so too) after 2 steps or a long try; or a long try with a hint and under half done; or a game the friend's step finished when he was that stuck at its step or at the end (#219 1b); or a turn game left behind after his first steps | a step down (y = −0.7). A turn game: a loss when he was behind (its result, r < 0); when not behind nothing moves (a staircase moves only on a result) | owner, #216: a long try with hints and little done is too hard, also with fewer than 2 steps; #219 1b: the friend's step does not hide the struggle before it |
| tired | not stuck, ≥ 60 % done (a good game he gave up on his last mistake once included: the second in a row today at this rung is struggled) | nothing, but the 3-day cap | the game is long for him, not hard |
| bored | not stuck, played a while, under 60 % done | nothing | owner, #216: he played a while without struggling and left. Not "too hard" |

A **long try** is LONG = 30 s of active play and at least half the game's T(rung): long enough to have met the
difficulty (two or three steps' worth at any rung), short enough that a child stuck for half a minute is not "the wrong
game". QUICK = 10 s: a toddler who picked the wrong picture leaves within a few seconds; ten seconds also covers one
look at the board.

**The pause rule (#216).** A hint that comes for a pause (the table's idle nudge from 20 s untouched, and who is it's
act-out) counts once his pause is more than PAUSE_X = 2 times the game's own pause per step (`skill.pause(rung)`). Until
then it waits, and his next step decides (the review of #216, B1): **the right step on what it showed** (the lit
difference, the wiggling piece, the column, the picture the friend acts out) counts it: he took the answer it showed;
any other step drops it (he was playing), and so does a touch on the game's board when the hint showed nothing in
particular. A pat on the friend is no touch of the board (#215): it neither counts nor drops a waiting act-out. Who is
it's act-out itself comes at PAUSE_X × pause (15 s with 3 pictures, 18 s with 4; owner, #219 2b): it counts at once
unless he touched the table meanwhile, and then counts if his next pick is the right one. A counted hint is a sign of
struggling (2.1) until his next right step (in a turn game, his next move): a hint he played on from is not (the review,
B5). **Hints he was not there for** (the coordinator's decision after the pre-push review of #216, P1 and P6): a hint
that comes while he is touching the board (under 15 s since his last touch) counts at once; one from an
untouched stretch (15 s or more: he may have walked away) counts only once **a step of his** follows it (a right or
wrong step on the game, his piece in a turn game; a touch beside it, a pat or a glad tap on a found one is not enough).
If the game ends first (the ✕, the sweep, the night, or the friend's step finishing it while he is away) those hints are
dropped: called away, not stuck. Before, one touch on his way back made them count, and a ✕ two seconds later read a
minute away as "struggled" (a step down); and a game the friend's step finished while he was away kept them all. The
same holds for hints a game gives on its own clock (the jigsaw's walk, hide and seek's peeks, where a step is a search:
a find, a wrong spot, the grass; B2). The friend's step drops a pause's hint still waiting for him, as his own other
steps do (the tests' review, D): else an act-out he only touched the table through counted at his next long look. A **first-time hand** (spot the difference's tap after 5 s, the jigsaw's
glide) is never a hint: it teaches the game, not the answer (owner, #211 2b). The pause per step, as in each T(rung):

| Game | Pause per step | The idle nudge (20 s) counts | Why |
| --- | --- | --- | --- |
| Spot the difference | T(rung) ÷ differences: 10 s (3 differences) to 14 s (6) | past 20–28 s | a big picture takes long looks; a child who finds one every 25 s at the top rung is playing |
| Who is it | 3 + 1.5 · pictures: 7.5 s (3) or 9 s (4) | the act-out comes at 15 / 18 s and counts (#219); the nudge (20 s) at once | a look at the clue and every picture |
| Copy the song | 1.5 + a note's time: 2.4–2.9 s | at once (20 > 6) | a tune is a few seconds; 20 s untouched is not a pause |
| Jigsaw | a piece's time: 3.5–7.3 s | at once | as the song |
| Memory, tic-tac-toe, connect four | none | at once | a turn takes seconds |

### 2.6 Played well: the star and the growth (#214; built 30 Dec 2026)

A finished game pays its star and growth only when **played well** (`skill.js` `playedWell`): not random (2.2) and past
the game's own number (`skill.well(sig, T) → { v, ok }`; v is in `T.state.lastSig.well`). Not played well: the party
plays, no star, no growth, never a level up (y ≤ 0; down only as 2.5 says). The ✕ during the finale (the last cheer, the
dance) ends a finished game: paid when played well. The numbers are guesses (the owner: "just make a reasonable
guess"); the random tappers below are my own simulations (a tap anywhere, every 2–3 s: slow enough that 2.2's signs
do not see it).

| Game | Played well | Why this number | A slow random tapper |
| --- | --- | --- | --- |
| Copy the song | a tune copied, then at least half his notes right (`WELL_AFTER` 0.5; #214's text said only "a round copied", which pays 44 % of random games) | no tune copied is the kind end (no star). A random tapper copies a first tune of 2 by luck (4 stones: 44 % of games; 18 % once the song is learned, when a wrong note replays it) but then hits a note in 4 | about 4 % of games paid |
| Spot the difference | at most 3 taps on the pictures per difference he found himself (`WELL_TAPS`) | a child who looks taps the difference, sometimes a puff or two near it; at random a find takes about 6 taps (4.3 puffs) | about 20 % of games at 3 differences, 10 % at 6 (the node test's: 0 of 20) |
| Hide and seek | at least half the hiders found himself (not popped up), at most 4 taps a find (`WELL_TAPS`) | a seeker taps two or three covers before the right one; tapping everything finds them all at 6–8 taps a find | the node test's (`tools/sim/hide.test.mjs` part 3): 7.0 taps a find on its default seed, 7–12 on others (8.1, 11.8) |
| Jigsaw | at least half the pieces dragged in himself (not tapped in after the friend walked them over) | a random drag never snaps, but a child who only taps finishes with the walks | none |
| Who is it | at most 2 wrong picks (3 rounds; 3 for 4 rounds) | his first pick right in most rounds | 37 % of games (3 pictures, 3 rounds), 14 % (4 and 4); the rushed-pick sign (2.4) catches the fast ones |
| Memory, tic-tac-toe, connect four | not random (the table's signs, 2.2) | luck is part of these games; a mash is flagged by its rate and taps in its turn | a mash pays nothing; its staircase still moves (not built: 2.4) |

What luck still pays is the price of numbers a three-year-old can reach on a bad day: a stricter spot the difference
(2 taps a find) would pay luck less often, but would also hold back a careful child who puffs twice near a small
difference. Luck does not lift him: a single lucky game is "played well" and may move him up a little (spot the
difference at rung 0: three big ones in 5 taps, 0 → 0.10), but over many games a random tapper stays at the bottom: ten
in a row from a new record stay under rung 1, at most 3 of 10 paid (`tools/sim/spotdiff-table.test.mjs`, "ten games in
a row"); a slow random tapper never moved up in the simulated games (`tools/sim/level-rule.test.mjs`). Who is it: a game
with a wrong pick never moves him up (`whois.js` adjust; the pre-push review of #216, P5: a slow random picker moved up
in 6 of 24 games, one wrong pick +0.38). Only a game with every first pick right can (1 in 27 at random, and a child
who looks plays those too); ten in a row from a new record stay under rung 2 (`tools/sim/whois-rules.test.mjs`).

---

## 3. The ladders

The rule for every ladder: **one knob changes per rung**; when a new kind of difficulty arrives (more stones, more
pieces) the other knob steps back, so a rung is never two things harder at once.

### 3.1 Copy the song: stones 4 → 6 → 8 → 9 with the tune length

A game is 3 tunes; each tune is the last one plus a note (as today). The first tune's length goes down a step whenever
the stones go up.

| rung | stones | the 3 tunes | layout (fixed per count, never shuffled) |
| --- | --- | --- | --- |
| 0 | 4 | 2, 3, 4 | 2 × 2 (or a row of 4) |
| 1 | 4 | 3, 4, 5 | |
| 2 | 6 | 2, 3, 4 | 2 × 3 |
| 3 | 6 | 3, 4, 5 | |
| 4 | 8 | 3, 4, 5 | 2 × 4, or a ring |
| 5 | 8 | 4, 5, 6 | |
| 6 | 9 | 4, 5, 6 | 3 × 3 |
| 7 | 9 | 5, 6, 7 | |

- Notes: a pentatonic scale over two octaves (C D E G A c d e g), so any tune sounds like a tune; low on the left/bottom,
  high on the right/top; colours in rainbow order with pitch (the colour and the pitch both help).
- Span: three-year-olds copy about 2–3 in a row, four-year-olds 3–4. Rungs 0–3 are where he will live for months; 6–7
  are for an older child. Do not drop the tune length below 2 or raise the first tune above 5.
- The progress pips (owner G) show the tune's length and his place; replays slow the tune by 35 % (as today).
- Phone (844 × 390): 9 stones at 3 × 3 in the board's height are about 95 px: fine. 8 at 2 × 4 about 110 px.

### 3.2 Jigsaw: 4 / 9 / 16 / 25 / 36 with real pieces

| rung | pieces | ghost picture in the frame | snap (pieces) |
| --- | --- | --- | --- |
| 0 | 4 (2 × 2) | 0.35 | 0.45 |
| 1 | 9 | 0.35 | 0.4 |
| 2 | 9 | 0.15 | 0.4 |
| 3 | 16 | 0.3 | 0.4 |
| 4 | 16 | 0.12 | 0.35 |
| 5 | 25 | 0.25 | 0.35 |
| 6 | 25 | 0.1 | 0.35 |
| 7 | 36 (tablet and desktop only) | 0.2 | 0.35 |

- Knobs and holes at every rung (they make look-alike pieces easier to tell apart: an aid, not a difficulty). The cut is
  random per game but every piece has at least one knob, and a knob is ≥ 44 px of finger room on a phone.
- The picture changes every game (another specialist): busy pictures (many small things) are a hidden difficulty; keep
  plain backgrounds at rungs 0–2.
- 36 pieces is about 4–5 minutes of active time for a strong four-year-old: longer than "a game of a minute or two". Keep
  it as the top rung, reached rarely; the tired-cap stops him being pushed there.
- If 4 → 9 proves a big jump (likely at three), a 6-piece (3 × 2) rung between 0 and 1 is the cheapest fix.

### 3.3 Hide and seek: 3 rounds

- **A game is 3 rounds**, then a big ending (everyone comes out, a party, the star once): the owner's "limited rounds".
- **All the dinosaurs in the place hide** (the owner) except the counter, at most 4 (more takes too long and crowds the
  spots); the number of hiders is the park's, not a knob.
- Rounds inside a game: round 1 one rung easier (a warm-up), rounds 2 and 3 at the rung.
- (The sketch's table below; what was built is in `notes/games/hide.md`, since #189 step 6 on 12 rungs.)

| rung | share that shows | peeks out by itself every | first sniff hint after | spots (decoy props) |
| --- | --- | --- | --- | --- |
| 0 | 0.22 | 8 s | 12 s | 3 |
| 1 | 0.18 | 12 s | 15 s | 4 |
| 2 | 0.14 | 16 s | 20 s | 5 |
| 3 | 0.11 | 22 s | 25 s | 6 |
| 4 | 0.09 | only as a hint | 30 s | 6 |

- **The hint ladder and the graceful exit** (owner C): sniff (at the table's value), the hider peeks out (+10 s), giggles and
  wags (+20 s), steps out and waves (+35 s): then it counts as found, helped. A whole game is never longer than about
  4 minutes; a minute without a tap ends it kindly (as today).
- Check (owner): no hider within the ✕'s or the HUD's box, or within 8 % of a screen edge after the camera's crop.

### 3.4 Spot the difference

| rung | differences | small ones | hit circle (× today's) |
| --- | --- | --- | --- |
| 0 | 3 | 0 | 1.0 |
| 1 | 4 | 0 | 1.0 |
| 2 | 4 | 1 | 0.9 |
| 3 | 5 | 2 | 0.85 |
| 4 | 5 | 3 | 0.8 |
| 5 | 6 | 3 | 0.75 (never under the 32 px floor) |

Smaller circles at higher rungs also lower the random tapper's coverage (R3). The variety of paintings is another
specialist's.

### 3.5 Merged shadow / skeleton game

**Slot.** `spec = { top, T(rung), E(rung), chance(rung) }` from its designer; signals as in 2.4. The model needs nothing
else from it.

---

## 4. How to check it: `tools/adapt-sim.mjs`

In the style of `opponent-sim.mjs`: pure, seeded, part of `npm run check` (about 1 s). The sketch runs today:
`node notes/games/pt2/adapt-sim-sketch.mjs`.

**The simulated child** has an ability θ in rungs. At rung L (d = L − θ): active time = T(L)·e^(0.35 d)·noise, mistakes
~ Poisson(E(L)/2 · e^(0.6 d)), a hint with chance logistic(1.6 (d − 0.8)), a second with logistic(1.6 (d − 1.8)), leaving
with chance logistic(2 (d − 1.6))·0.5 (plus 3 % for no reason), struggling when he leaves at d > 0.5. 300 runs per child,
30–45 games over 10–15 days (3 a day).

**The quitter** (#216 and its reviews). Before #216 the model called a leave struggling at d > 0.5 or with a hint, and
it did not matter: a leave in the middle, not stuck, was y = −0.35 and moved him down anyway. Once "bored" moved
nothing, that line kept the quitter at a rung he quits: three leaves in a row in 15.7 % of runs (criterion 5 allows
one run in ten). The first fix only changed the model (a frustrated leave is always struggling: 1.7 %), but the game
did not see it (the tests' review of #216, B): a child who quits a second or two after a wrong answer, soon after a
right one, showed none of `struggling()`'s signs, and three games in a row at a rung too hard moved nothing
(`tools/sim/level-rule.test.mjs` "the quitter"). So the game has a sign for it, `gaveUp()`: **his last answer wrong,
at most QUIT = 10 s before he left, none right since**. It made the leave "too hard" anywhere at first, and the focused
review of that commit found it too broad: a find and a puff and the ✕ at 4.5 s was "struggled" where the owner's rule
says the wrong game (#216), and a child who found 3 of 4 every 3 s and puffed once before the ✕ went down a rung
instead of "tired" (worst where mistakes are ordinary: the jigsaw's drops on the frame, hide and seek's wrong covers,
its five-minute cap). The coordinator's decision: `tooHard` counts it only **past QUICK = 10 s** (the wrong game wins
before) and **while he was not doing well**. A child who mis-tapped once and played on made a right step since; one who
left 11 s or more after his miss is bored, as before. It is a sign of **leaving** (`quitSign`): the ✕, not a game that
ended by itself with its last answer wrong (the song's kind end after the third miss, hide and seek's last pop-up or its
five-minute cap, the friend's last step), which set it until the review of 537a271 (a song's kind end made his next
good game with one slip "too hard": 2.64 → 2.17). And only after **his second step** (one wrong tap his only step, the
✕ 12 s in, is the wrong game: the owner's "before his first real step").

**Not doing well** (the reviews of 537a271 and 858cfa6, the coordinator's decisions): **more mistakes so far than the
game allows for the steps he has done and the one he is on**, the level rule's own model: `spec.E(rung)` (the mistakes
allowed in a game at that rung) × min(1, progress + unit), unit being the share of the game one step adds (`sig.unit`:
the table's 1 / its count, a round, a piece, a difference; the song a tune, a third) (`skill.js` `mistakes`). Hide and
seek counts its own: the empty covers it expects (`E_HIDER`, 2 + rung/2 at the round's rung, the warm-up round one
lower) for each hider found so far, popped up ones too, and for the one he seeks while one is still hidden (`sig.Eso`).
Counting only the steps done (858cfa6) made one slip right after his first right step "too hard" in who is it and the
jigsaw at every rung, and in hide and seek one empty cover, a find, two more and the ✕ (the review of 858cfa6). It
replaced "under 60 % done, or as many mistakes as right steps", which mismeasured both ways: as many empty covers as
finds is ordinary play in hide and seek (7 of 9 found, an empty cover before each, the ✕ 3 s after one: struggled,
2 → 1.0), and the song's progress moves a tune at a time, so any leave before its third tune counted (rung 3, a tune
copied, a slip in the second, the ✕: struggled, 3 → 2.41). **Why E and not less**: E is the score's worst-accuracy
line (E / 2 is the neutral point, `score`), so this is lenient on purpose: one game left on a mistake should not move
down a child who is merely average; a pattern does (the back-to-back rule below). The coordinator kept it at E (the
review of 858cfa6). Examples (`tools/sim/level-rule.test.mjs` "not doing well"): spot the difference at rung 2 (E 4,
four differences), one found and one or two puffs: within the 2 its two steps allow (bored); none found and two puffs:
more than the 1 of the first (struggled); copy the song at rung 3 (E 3): in the first tune one miss bored, two
struggled; in the second tune two misses bored. In every game, at every rung, one right step then one slip and the ✕
is never "too hard"; one mistake more than those two steps allow is (the same file, on each game's real spec). The
quitter of the node check (spot the difference at rung 4, a find, a puff or two, the ✕ 13–17 s in) goes down half a
rung or more by his third game: the first (within what its two steps allow) is bored but marks the rung, the second and
the third are struggled as the second in a row.

The same family, in hide and seek's `struggling()`: "three wrong in 30 s" fired for a child searching as the game
expects (two empty covers a find every 4 s: five in 30 s). There a search is wrong covers, so it counts **the empty
covers since his last find, in the last 30 s, three or more beyond one hider's** (`struggling(…, per)`, per =
`E_HIDER` at the round's rung): a burst after a find. A normal search (about two covers a find) is not stuck; six empty
covers after a find at rung 2 are (the five-minute cap and a burst: `tools/sim/hide.test.mjs` part 4). 858cfa6 allowed
per for every find in the 30 s and the one he is on, which needed 7 to 11 empty covers: it practically never came (the
review of 858cfa6). A pop-up is no find of his: covers before it count. (The 30 s window adds nothing there: covers
since a find older than 30 s mean 30 s without a find, a sign of its own.)

The model does what the game does: a frustrated leave is the ✕ right after his last mistake (when he made one; the
mistakes so far ~ Poisson(E(L)/2 · e^(0.6 d) · progress), his right steps 6 · progress, a step a sixth), and the game
counts it only past 10 s of play and with more mistakes than E(L) × min(1, progress + 1/6), or as the second in a row
at a rung; stuck by the other signs as before (a hint, d > 0.5). Measured over seeds 1–20 at 3000 runs each (each
simulated child its own random stream), three leaves in a row of any kind: **14.5 %** (13.3–15.7 %, sd 0.6 points,
the binomial's at 3000 runs). The numbers this paragraph gave before the review of 858cfa6 (12.7 % with the old "not
doing well", 11.7 % with the back-to-back rule, 14.0 % with E × progress, and 7.0 % / 7.3 % for the sign counted
anywhere or past 10 s) were one seed at 300 runs on one stream all the children shared: sd about 2 points, and any
change before the quitter redrew his games, so their differences were noise (unchanged code read 8.0–17.0 % over seeds
1–20). The back-to-back rule had no measurable effect on it then (14.1 % with and without at 3000 runs); with the step
he is on counted it lowers it by about a point (15.5 % without it, mean of the 20 seeds).

**One slip, or a pattern** (the coordinator's decision, 30 Dec 2026). A child doing well who gives up on his last
mistake is tired (or bored) the first time: one slip, his level stays. If his last game of this kind, **today, at the
same rung**, ended the same way, the second one is too hard and moves him down: a pattern. The record keeps the rung
(`quit`, saved with his level; anything but a whole rung in a save is none; a new day clears it, `decay`); the table
passes it to `ending()` as `sig.quitBefore` (`quitAt`), hide and seek's `adapt()` reads it itself. Back to back only:
every game that says something sets it anew (a finished one, a bored one, a struggled one, a tired one without the
sign), and the wrong game, a game he was called away from and a game tapped at random say nothing, so they keep it.

**What criterion 5 measures** (the coordinator's decision on the owner's #216, 30 Dec 2026). Most of those leaves are
the model's quitter leaving with no sign the game can see: no mistake he gave up on, no hint, no long stretch without a
right step. The owner's rule (#216): "Bored: he played a while without struggling and left: nothing changes (it was
not too hard)". A silent quitter looks bored, and no rule can tell the two apart without breaking the owner's rule. So
criterion 5 counts what the game promises: **three leaves in a row, each with a sign of struggle the game can see**
(gave up on a mistake: `quitSign`; a hint; stuck, the model's d > 0.5 standing in for the 30 s rule), **each followed by
a game at a rung no lower**: under 0.3 % of runs on seeds 1–20 (allowed: one in ten). It first counted "his level not
lower" (any move at all), which no mutant could fail (the review of 537a271): the rung he plays next is what the child
meets. Beside it a **coarse alarm**: three leaves in a row of any kind in at most **16.5 %** of runs, the mean of seeds
1–20 for unchanged code (14.5 %) plus three sd at 3000 runs (0.6 points), rounded up; no seed of 1–20 fails it (the
review of 858cfa6: the 15 % limit before was within the noise, red on 3 of 20 seeds for unchanged code). What it
guards, measured over seeds 1–20 (`tools/skill-sim.mjs`, the quitter's mean, red seeds): a struggled game moving him 5 %
as far (26.9 %, 20 of 20), the hint and 30 s signs off (23.1 %, 20 of 20), the quit sign off (17.3 %, 17 of 20; at the
default seed 16.2 %, green). What it does not: the mistakes test off (15.9 %, 3 of 20) and the back-to-back rule off
(15.5 %, 0 of 20). Those two are pinned by the node checks, not by the sim: `tools/sim/level-rule.test.mjs` "not doing
well" (both tables) and "the quitter", "one slip is tired" (back to back), and the pure checks "gave up on a mistake" and
"one slip is tired, a pattern too hard" in `tools/skill-sim.mjs`. This is not a loosening to get green: the old count
asked the game to move a child down for leaves that look bored. Revisit only if a play test shows a child who keeps
leaving one game without a sign. The other parts are pinned by the pure checks in `tools/skill-sim.mjs` ("struggling
with a game's expected wrong answers") and `tools/sim/hide.test.mjs` part 4 ("how a search ends", the five-minute
cap). A leave for no reason (the 3 %) is struggling only as before.
Children (`node tools/skill-sim.mjs`, V=1: seed 7, 300 runs each, the quitter 3000; the review of 858cfa6):

| child | ability | measured with the sketch (median) | naive rule (like today's) |
| --- | --- | --- | --- |
| keen | 4 | at his level (±1) by game 5 (7 for one in ten); games 6+: 98 % within ±1, 0 % too hard; mean 0.45 rungs below him | 66 % within ±1, 34 % too hard |
| weak | 0.5 | 100 % within ±1 | 31 %, 13 % too hard |
| random tapper | — | rung 0 in every run; no star in 90 % of games | climbs to the top rung (8) |
| a third of games random | 2 | 98 % within ±1 | 20 % within, 80 % too hard |
| improver | 0.5 → 5 in 15 days | follows 0.7 rungs behind | 1.1 rungs above him (too hard) |
| quits when frustrated | 2 | leaves 20 % of games; three leaves in a row with a sign the game can see, each followed by a game no lower, in 0.1 % of runs; any three leaves in a row 15.7 % (3000 runs; 14.5 % over seeds 1–20; the alarm: 16.5 %; above) | leaves 50 % |
| slow and careful (×1.6 slower, ½ the mistakes) | 3 | 98 % within ±1, 0.4 below | 65 %, 35 % too hard |
| fast and sloppy (×0.6, 2× mistakes) | 3 | 97 % within ±1, 0.6 below | 65 % |
| comeback after 14 days | 3 | first game back 1.1 rungs lower, at his level again in 2–3 games | 1.3 rungs above |

Never more than one rung between two games; exploration 1–3 % of games (the "two good games in a row" gate is strict:
loosen it if the owner finds it slow to climb).

**Pass criteria** (the sim fails `npm run check` outside them):
1. Every steady child is within ±1 rung of his ability by game 6 (median) and 10 (one run in ten).
2. Games 6+: ≥ 85 % within ±1 rung; ≤ 10 % "too hard" (rung > ability + 1.5); the mean between 0.8 below and 0 (a touch
   easy is the aim: at the rung he plays, a hint in about one game in ten).
3. Random tapper: the median run never leaves rung 0, no run above rung 1; ≤ 15 % of his games pay a star.
4. Improver: on average ≤ 1.5 rungs behind from day 4.
5. Quitter: leaves ≤ 25 % of games after game 5; 3 leaves in a row, each with a sign of struggle the game can see (gave
   up on a mistake, a hint, stuck) and each followed by a game at a rung no lower, in at most one run in ten; and, a
   coarse alarm, 3 leaves in a row of any kind in at most 16.5 % of runs (3000 runs; the mean of seeds 1–20 plus three
   sd; what it guards: "What criterion 5 measures" above). Until 30 Dec 2026 every leave
   counted against one in ten: a leave with no sign is bored by the owner's rule (#216; "The quitter" above).
6. Never more than one rung between two games; exploration ≤ 25 % of games; never two in a row.
7. Robustness: slow-careful and fast-sloppy children (T and E off by ×1.6 and ×2) stay within criterion 2. This is the
   stand-in for "the starting values of T and E are wrong", which they will be.
8. Each game's real ladder once: `spec.top`, `T`, `E` per game plugged in (song, jigsaw, spotdiff, hide, the merged
   game), the keen and the random child per game.

**Honest limit:** the simulated child is built from the same ideas as the score (slower and more mistakes when it is too
hard), so the sim proves the model is stable, fast and hard to game, not that the thresholds fit a real child. That part
is the dev log of the owner's play tests (1.3), and a second calibration pass after a week of real play.

---

## 5. Effort and order

| # | What | Size |
| --- | --- | --- |
| 0 | Owner: #180 (no star and no growth for a random game; growth capped with the stars) and whether "no level up" is enough | a question |
| 1 | The table's signal collector (`hit`/`miss`/`progress`, active time, why he left, replay at once), `_nudged` cleared on every touch (B4), progress-clock hints, per-game sweep time | ½ day |
| 2 | `src/dino/adapt.js` + `tools/adapt-sim.mjs` into `npm run check` (from the sketch) + the dev panel and log | ½ day |
| 3 | Copy the song on the ladder (3.1: 4/6/8/9 stones, the scale, the layouts), its spec and random check | ½ day (the ladder) + the stones' layouts |
| 4 | Hide and seek: 3 rounds, all hide, the hint ladder and exit, its spec; elimination counted as 0 | ½–1 day |
| 5 | Jigsaw on the ladder (3.2), tired-cap, 45 s progress hint, 90 s sweep | ¼ day (the shapes are another task) |
| 6 | Spot the difference on the ladder (3.4) | ¼ day |
| 7 | Opponent games: random flag (no step up), "left after ≥ 4 moves", connect four's floor (R1) and connect four in opponent-sim | ½ day |
| 8 | The merged shadow/skeleton game plugs in its spec | with that game |
| 9 | After a week of play: calibrate T and E from the log; loosen exploration if he climbs too slowly | ¼ day |

About 3½–4 days of work in all. 1 and 2 first (every later step needs them, and the dev log should be in the owner's next
play test); then the games in the order they are reworked, the song first (the owner asked for its stones by name).
If only one thing can be done now: step 1 plus "random never levels up" in song, spot the difference and hide and seek.

## 6. Questions for the owner
1. #180: a random-tapped game gives the party but no star and no growth: yes? And growth capped with the stars?
2. Leaving after 5 seconds counts for nothing (not "too hard"): agreed?
3. A child who leaves a long puzzle near the end is kept at that size for 3 days rather than dropped: agreed?
4. Song: rungs 6–7 (9 stones, tunes up to 7) are likely beyond a three-year-old for a long while; keep them anyway?
5. Jigsaw: a 6-piece rung between 4 and 9?
