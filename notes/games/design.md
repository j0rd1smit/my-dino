# Games with the dinosaurs (#157): a design

Design only. No code has been changed. Written 27 December 2026 from `notes/design.md`,
`notes/game-loop.md`, `notes/state.md`, `notes/architecture.md` and the code (`src/scenes/visit.js`,
`src/ui/hud.js`, `src/dino/together.js`, `src/engine/slot.js`, `src/main.js`, `src/engine/save.js`).

**The short answer.** It can fit, but only in one place: **the close-up, as one more picture in
its play pocket**, with the dinosaur he is visiting as the player across from him. Build **one game
first: memory with dinosaur-face cards**, behind a lab flag that only works in a test slot. Decide
after two play tests with the nephew whether anything more gets built. The case for "do not build"
is real, and section 1 says how to tell.

---

## 1. Fit

### Where a game starts

| Option | Verdict |
| --- | --- |
| **The close-up's play pocket** (beside catch and the tricks): a picture of two cards | **Chosen.** The close-up is already "him and one dinosaur" (Nintendogs). It already has a way out (the door), a 45 s idle close, faces down the left edge (so he **chooses his opponent**), and the others sitting at the side to watch (#43). It adds no button, no mode in the park and no new room. |
| A dinosaur brings the cards: it trots up with a little box in its mouth and drops it at the front of the park | **Later, maybe.** Charming and easy to find. But it must not be a wish. A wish asks for half a minute of work; a game takes two minutes, and rule 4 says "never more than two things asked". If built: at most once in ten minutes, it is not counted as asked, no bubble, it picks the box up again after 20 s. A tap opens its close-up with the cards laid out. |
| A gift box ("a box of games" on the gift ladder) | **At release, yes.** It follows rule 5 ("new things arrive one at a time"). The box makes the cards picture appear in the close-up's play pocket, with the hand, the way a learned trick appears. |
| A place: a flat stone game table in the park; a tap on it calls a free dinosaur | **No.** It needs a new camera mode in the park, and it competes with the games they play among themselves (#21). |

### What it pays

- **A finished game pays like play, win or lose**: `reward(actor, 'game', 1, 1)` through the free-star
  clock (at most one star per 30 s across the whole park), plus 1 growth point to *that* dinosaur.
  A wish pays 2 growth points and a star. So a game of 45 s or more never pays faster than tapping
  about the park. Pace stays as it is.
- **Winning pays nothing extra.** The win moment is the reward. A star only for winning would make a
  loss cost something; the owner allowed losing, not being punished for it.
- **An unfinished game pays nothing.** Nothing is saved for it, and the skill does not move.

### How a game ends, without nagging

- **The result.** Cards go to the finder's pile, one in front of each player. At the end the two piles
  slide side by side and the voice counts **his** pile out loud with the clips that already exist (as
  catch does). It never says the difference.
  - **He wins:** confetti, the dinosaur bows and claps, then holds up a paw. A tap on the paw is a
    high five (hearts). The watchers cheer.
  - **The dinosaur wins (a kind winner):** one small happy hop. No roar at him and no gloating. Then
    it turns to him at once, nuzzles, and holds up the same paw. The watchers cheer for both.
  - **A tie:** both cheer, as at the end of tug of war.
  - Never a buzzer, a red colour or a tear (tears mean it is hurt). The dinosaur may be sad for a moment when it loses (a
    soft "aww", a droop, owner 28 Dec 2026), but it always ends warm, facing him (README, "Its feelings").
- **Again?** The dinosaur pushes the cards back into a little heap and looks at him. A tap on the heap
  deals a new game. Nothing happens for 8 s: the cards are put away and it is the normal close-up
  again. Nobody asks twice. There is no voice line.
- **He wanders off.** After 20 s on his turn without a touch, the dinosaur nudges one face-down card
  (it wiggles) once. After 45 s it yawns and sweeps the cards together: the game ends without a result.
  Then the close-up's own 45 s idle rule closes it as now.
- **He leaves.** The door, another face, a present, growing up or night all end the game at once,
  kindly, without a result.

### Wishes, night, the coach, the others

- **Wishes:** while a game runs, no new wish starts. Games of their own already work this way
  (`wishes.js` waits). The visited dinosaur's own wish rests (its time stands still), as a sleepy wish
  does in the close-up today, and asks again afterwards.
- **Night:** no game at night (the close-up is not reachable then). The moon cannot be pressed during
  a game because it is in the park.
- **The coach:** the hand presses a face-down card on his first two turns in his first two games, and
  never after that. It stays inside the coach's 15 s-a-minute budget. In the lab the count is kept in
  memory, not in `SKILL_IDS`, because that list travels in the transfer link (append only).
- **The others:** they sit at the side as in every close-up. They watch the board, give a little cheer
  at each pair he finds, and cheer at the end. They never play.
- **Presents:** as now, a present never lands in a close-up. It waits for the park.

### When "do not build" is the right call

The risk is that a board game turns the pet game into a game app with a dinosaur skin. A child can
play memory in any app. The one thing only this game has is that the player across the table is
**his own T. rex, the one he hatched**, and the cards show **his own dinosaurs**.

So the spike has to show that this matters. **Stop after memory** if, in two play tests about a week
apart, any of these is true:

- he does not open the cards again by himself (without a grown-up) in the second test;
- he gives up more than half of his games before the end;
- a loss makes him quit the game (not only the round) more than once;
- the rest of the park suffers: he stops answering wishes, or asks for "the cards" instead of the
  dinosaurs.

If that happens, delete the lab code. The board-game ideas can live on as an `idea` issue.

---

## 2. Which games, ranked

The screen: a phone held sideways is about 844×390 px. The faces column is on the left and the rail on
the right, which leaves a band of about 560×300 px. Cards and cells must be at least 64 px on a tablet
and 50 px on a phone. Aim for 80 px or more, because a toddler taps with the side of his finger.

| # | Game | Verdict |
| --- | --- | --- |
| 1 | **Memory** | **Build first** |
| 2 | **Tic-tac-toe** | **Second**, if memory passes |
| 3 | **Hide and seek** | A different feature (#21 style), not a duel |
| 4 | **Connect four** | Later, only as a small "connect three" |
| 5 | **Simple puzzles** (jigsaw, shadow matching, sorting) | Not this track |
| 6 | **Go fish** | Do not build |

### 1. Memory: build first

- **Why it ranks first.** He knows it, and memory games for small children are sold from age 2 (Ravensburger
  *My first memory*: 24 thick tiles, played as a subset). One tap is one action: no drag, no aiming.
  It is the game where small children hold their own best against grown-ups. Research found adults only
  a little ahead of 5-year-olds at Concentration. So going easy can be subtle.
- **Board.** 3 pairs (2×3) to start, then 4 (2×4), then 5 (2×5). On a phone 5 pairs are about 70×90 px
  cards, which is the most that fits. The cards lie on the grass between him and the dinosaur. Lay them
  out in screen space and project them onto the ground, scaled so that every card looks the same size.
  Hit areas are the card plus 12 px.
- **Pictures.** The faces of his own species (the album's portraits), so the game also teaches names.
  The voice says the name when a pair is found, as on the album. If he has fewer species than pairs,
  the food pictures fill in (meat, fish, fern, fruit).
- **His turn.** He taps a card and it flips. He taps a second card. Same: both fly to his pile with a
  ding, and **he goes again** (the real rule). Different: a soft "hmm", 1.2 s to look, and they flip back.
- **The dinosaur's turn.** It leans in over the cards and its eyes go from card to card. When it is
  guessing it says "hmm" (about 1 s). When it remembers it goes straight for the card. It flips each
  card with **its nose**, using the same snout bump as catch (`noseAt`, `bonkBall`). Its character
  shows in the move:
  - the T. rex bows its big head all the way down, its little arms waving uselessly;
  - a long-neck stretches down from high up;
  - the Triceratops flips the card with its nose horn;
  - the Pachycephalosaurus gives it a dome bonk.
  (The spike uses the nose for everyone; the species moves come later.) When the dinosaur misses a
  card it should have known, it looks surprised and **giggles at itself**. A toddler loves a grown-up
  getting it wrong, so going easy becomes part of the fun.
- **Whose turn, without words.** On his turn the dinosaur sits back, head tilted, watching him. His edge
  of the board glows softly. On its turn it leans in. A tap during its turn makes the tapped card wiggle
  and the dinosaur hold up a paw ("wait"). Nothing moves and nothing is lost.
- **Length.** About 4–5 s a turn. 3 pairs is about 45 s, 5 pairs about 90 s.
- **Toddler failure modes.**
  - Palm or several fingers: nothing flips (only a clean one-finger tap counts, as for the ways out).
  - Tap on a face-up card: it wiggles.
  - Very fast double taps: the second card waits until the first has flipped.
  - He wanders off: see section 1.

### 2. Tic-tac-toe: second

- **Can he play it?** Children of 3 can take turns and know "three in a row". Blocking and planning
  come at about 4–6. That is exactly the room an easy opponent needs.
- **Board.** A 3×3 grid scratched on a flat stone, cells about 100 px on a phone.
  - His marks are big round **apples**.
  - The dinosaur's marks are **its own footprints**: it stamps (a T. rex print has three toes, a sauropod
    print is round). "My apples, your footprints" reads at once.
- **His turn.** A tap on a free cell places an apple. A tap on a taken cell makes it wiggle.
- **The dinosaur's turn.** It walks round a step, lifts a foot over the cell, "hmm", then a stamp and a
  little dust.
- **Length.** 30–60 s.
- **The end.** A win: the three cells light up and a line of stars runs through them. A draw: both
  cheer, as in tug of war.
- **Toddler risk.** A mis-tap places his apple somewhere he did not mean, and there is no undo. Leave it
  that way; the easy opponent makes up for it.

### 3. Hide and seek: a different feature

- **Why it is different.** It fits the park, not the close-up. There is no real loser in it, and he
  cannot hide himself inside the game.
- **The idea.** It would be a game the dinosaurs play themselves (#21), which he joins as the seeker:
  - one dinosaur counts with its eyes shut;
  - the others hide behind trees, in the tall grass or behind decorations, with a tail tip showing;
  - he taps a tail and the dinosaur pops out giggling.
- **Going easy** means a bigger part showing, and a giggle every few seconds from where it hides.
- **What 3-year-olds believe.** Children of 2–4 often think a dinosaur is hidden as long as its eyes are
  covered (Russell 2012). A dinosaur "hiding" behind its own little arms, with only its eyes covered,
  would delight him.
- **Watch out.** The owner turned down peekaboo, and the notes do not say why. Ask before building
  (question 7). File it as a separate `idea`.

### 4. Connect four: later, smaller

- **The problem.** It is sold for age 6 and up. 7×6 cells do not fit beside the rail on a phone, and he
  will not see a diagonal win.
- **A smaller version.** If tic-tac-toe works, a 5×4 "connect three" uses the same opponent code.
  Dropping discs is good cause and effect: the dinosaur noses a disc into a column and it clunks down.
  A round is 1–2 min.

### 5. Simple puzzles: not this track

- **Why not.** A jigsaw of his dinosaur, matching a dinosaur to its shadow (the album already has the
  silhouettes) and sorting all have no opponent and no turns. They need a drag, which the toddler
  rules allow only if it is forgiving. Sorting food to eaters is already the core loop.
- **Where it could go.** Shadow matching could become an album feature one day.

### 6. Go fish: do not build

- **Why not.** He would have to hold a hidden hand of 5 or more cards, collect sets and ask "do you have",
  which is speech. Rounds run past 5 minutes. Luck decides most of it, so going easy has almost nothing
  to work with.
- **The one nice idea.** "Go fish" could send him to the Spinosaurus' pond. Not enough on its own.

---

## 3. The adaptive opponent

**One number per game: `s`, the dinosaur's skill, from 0 to 1.** Each game turns `s` into a few chances
(below). The dinosaur never plays perfectly, even at `s = 1`.

**After every finished game:**

```
he won   → s += 0.05
he lost  → s -= 0.10
tie      → s += 0.02          (tic-tac-toe draws; memory ties)
s = clamp(s, 0.05, 0.90)
```

With a step of 0.05 up and 0.10 down, `s` settles where he wins 0.10 / (0.05 + 0.10) ≈ **67 %** of his
games. That matches the owner's "go easy, then slowly find his level". Children's learning apps aim
for a success band of about 65–85 %. No study gives a target win rate for duels, so 67 % is a choice.

Three extra rules:

- **Start low.** `s = 0.15`. He wins his first game almost surely.
- **Two losses in a row.** The next game is played at `s − 0.15`. The saved `s` does not change.
- **Keep it close inside a game.** In memory, if he is two or more pairs behind, the dinosaur's recall
  drops by 0.15 for the rest of that game. If he is two or more ahead, it rises by 0.10. Close games are
  exciting, and a win feels earned.

### Memory

The dinosaur "sees" every card that is turned face up, by either player. When it needs a card it has
seen, it remembers where it is with chance **p = 0.2 + 0.7 s** (0.31 at the start, 0.83 at most).

```
first card:  if it remembers both cards of a pair → flip one of them
             else → flip a card nobody has seen (any card if none are left)
second card: if it remembers where the match is → flip the match
             else → flip an unseen card; with chance 0.3·(1−p) flip a seen wrong card
                    (the silly miss: it looks surprised and giggles)
```

**Pairs adapt too, slowly.** After 3 of his last 4 games are wins, add one pair (up to 5 on a phone, 6
on a tablet). After 3 losses in his last 4 games, take one away (not below 3).

### Tic-tac-toe

On its turn:

- it takes a winning cell with chance **0.3 + 0.6 s**;
- it blocks his two-in-a-row with chance **0.15 + 0.7 s**;
- otherwise it takes the centre with chance **s**, else a random free cell.

There is no full look-ahead, ever. **Who starts:** he does in the first game, then players take turns.

### Connect three (later)

It uses the tic-tac-toe chances, plus looking two moves ahead only when `s > 0.7`. Otherwise it picks a
random column, with the middle columns more likely.

### The visiting dinosaur's size (later, optional)

A baby plays at **p − 0.10** and a grown-up at **p + 0.05**. This is a fixed offset that does not change
`s`. It gives him a natural choice: play the baby to win. Leave it out of the spike so the measurement
stays clean.

### What is saved

The record is an optional field with no version bump, the same pattern as `holT` and `sights`:

```
save.games = { memory: { s: 0.15, n: 3, w: 0, l: 0, d: 0, last: [1,0,1,1] } }
```

- `sanitize()` keeps only the known game ids and numbers, clamped. A save from before has none and
  starts at the defaults. A newer game's unknown id is kept, not dropped (as tricks are).
- `last` holds the last four results, used for the pairs rule and the losing-streak rule.
- **The transfer link does not carry it during the lab.** The link list in `encodeSave` is append only,
  and a lab must not change the released format. At release, append one entry at the end of the list,
  `[game id, ⌊s·100⌋, n]`. An older game reads a list without it as before.
- **Not per dinosaur.** It is his level, not the dinosaur's.

---

## 4. The feature flag

- **The flag lives in the save, but only works in a test slot.** A new optional field
  `save.labs = ['games']`, kept by `sanitize`, is read only when `SLOT` is set (`src/engine/slot.js`:
  `?try=<id>` or `?slot=<name>`). The test is `labOn('games') = !!SLOT && save.labs?.includes('games')`.
  In the child's real park `SLOT` is null, so the game cannot appear, even if a file or a hand-edited
  save carried `labs`.
- **A scenario.** `games-memory` goes in `dev/scenarios.json`: a valley with three dinosaurs (a baby, a
  kid, a grown-up), the close-up open, and `"labs": ["games"]`. It opens with `/?try=games-memory` or
  the QR code on `dev/scenarios.html`.
- **Testing with his own park.** Also accept `?labs=games` in the address, but only together with
  `slot`. Then the owner can open the nephew's transfer link into a slot of its own:
  `/?slot=games&labs=games#s=<link>`. That plays a **copy** of the nephew's own dinosaurs, and the real
  park is never touched (the slot keeps its own save and photos).
- **Keep the address.** After the first open, bookmark or add to the home screen the `?slot=…` address.
  Opening `?try=` again resets the slot, and with it the skill learned.
- **Checks.**
  - `tools/save-compat.mjs`: a save with `labs` in the real slot shows no cards picture, and the
    released link list is unchanged.
  - A new section in the full suite (`node tools/smoke.mjs games`): open the scenario, open the
    close-up, deal, play a game through with scripted taps, check the pay and `save.games`.
  - The quick smoke gets nothing.
  - A fast node script, `tools/opponent-sim.mjs`, plays the opponent against simulated children:
    a random tapper, a child who remembers 30 % and a child who remembers 70 %. It prints where `s`
    settles and the win rate after 20 games. It should land at 60–70 % for each child. If they are
    cheap enough, run it in `npm run check`.

**What the owner should play-test** (two sessions, a week apart, on the tablet and on the phone):

1. Does he find the cards in the close-up himself the second time?
2. Does he get the turns? Count his taps during the dinosaur's turn: they should be few after the
   second game.
3. Does he understand "two the same, keep them" without a grown-up explaining?
4. After a loss: a smile and "again", or does he quit? After a win: is he proud?
5. How many rounds in a row? Does he finish them? How does he stop (the door, wandering off)?
6. Does the dinosaur look obviously dumb when it misses on purpose? (The grown-ups panel or
   `game.games.stats` shows wins, losses and `s`; after about 10 games it should be 55–75 %.)
7. Do the cards fit, and is a mis-tap or a palm harmless, on the phone held sideways?
8. Does he still look after the park (wishes, presents), or does the game swallow it?
9. **The deciding one:** would he come back to it the next day without being reminded?

---

## 5. The smallest first spike

**Memory only, 3–5 pairs, in the close-up, behind the lab flag.** Left out:

- species moves (everyone flips with its nose);
- the dinosaur bringing the box;
- the gift box;
- tic-tac-toe;
- link support;
- the size offsets;
- new voice lines (the counting and the names already exist).

**Rough cost:** about 700–900 new lines, 3–4 working days for an agent, plus the owner's two play
tests.

| Part | Files | Size |
| --- | --- | --- |
| The opponent and the skill model, pure and testable in node (like `tricks.js`) | new `src/dino/opponent.js`, new `tools/opponent-sim.mjs` | ~150 + 80 lines, ½ day |
| The board: cards as flat meshes with portrait textures, laid out in screen space; flip, fly to a pile; turns; the nose-flip; idle and end beats | new `src/scenes/memory.js` | ~450 lines, 2 days |
| The close-up hands over: tap reactions, tricks and catch pause; the camera's wider shot with the dinosaur sitting; ending the game on the door, a face, night or a present | `src/scenes/visit.js` (`frame`, `_release`, taps), `src/game.js` (`closeVisit`, the 45 s idle, night) | ~60 lines |
| The cards picture in the play pocket, only when `labOn('games')`; the pocket folds during a game | `src/ui/hud.js` (`PLAY_ICON`, `_fillTray('play')`, `_use`), `src/ui/icons.js` (a two-cards picture) | ~40 lines |
| No wish and no game of their own while a game runs | `src/dino/wishes.js`, `src/dino/together.js` (`canStart`: "the stage is someone else's") | ~10 lines |
| The coach hand on his first turns | `src/ui/coach.js` (a cue with an in-memory count) | ~25 lines |
| The flag and the save | `src/engine/save.js` (`sanitize`: `labs`, `games`), `src/engine/slot.js` or `src/main.js` (`?labs` only with a slot), `labOn()` | ~40 lines |
| The scenario | `dev/scenarios.json` (`games-memory`) | 1 entry |
| Offline and tests | `sw.js` `CORE` (the new files), `tools/save-compat.mjs`, a `games` section in `tools/smoke.mjs` (full suite only) | ~120 lines, ½–1 day |
| Notes | `notes/state.md` (a line saying the lab exists and only works in a test slot), `notes/game-loop.md` (this design, short), `notes/architecture.md` (the flag) | |

**Risks to check early in the spike:**

- **Very tall dinosaurs.** The Brachiosaurus and the Diplodocus need to reach cards at their feet. Pass
  already has the Brachiosaurus bend down to the ball, so check that framing first.
- **Busy screens.** On a 740×360 phone with the faces column and the rail, check that 5 pairs still
  give cards of at least 60 px.
- **Monkey testing.** `node tools/monkey.mjs` mashing the board must never leave a game half dealt or a
  card stuck face up.

---

## 6. Open questions for the owner

Each has a recommended answer. The spike is built on that answer unless he says otherwise.

1. **Where does it live?** → In the close-up's play pocket. Later perhaps also a dinosaur that brings
   the box, never as a wish.
2. **What does a game pay?** → Like play: at most one star (the free-star clock) and 1 growth point for
   that dinosaur, win or lose. Nothing extra for winning, nothing for a game he leaves.
3. **Real rules, including "a pair = go again"?** → Yes, real rules, as he asked.
4. **How often should he win?** → About two games in three (up 0.05, down 0.10). Never a perfect
   dinosaur.
5. **May he pick an easier opponent (the baby forgets more)?** → Yes, but after the spike, so the first
   measurement is clean.
6. **What is on the cards?** → His own dinosaurs' faces, with the name spoken at a pair. Foods fill in
   while he has few species.
7. **Peekaboo was turned down. Does that also rule out hide and seek?** → Ask. If not, it becomes a
   game the dinosaurs play themselves (#21) that he joins as the seeker: a separate `idea`.
8. **A limit on rounds in one close-up?** → None in the lab. Count them in the play test and decide then.
9. **May the lab run on a copy of the nephew's own park** (`?slot=games&labs=games#s=<link>`)? → Yes.
   His real park is never touched.
10. **When it is good enough, how does it arrive?** → A "box of games" gift box on the ladder that puts
    the cards in the close-up's play pocket, with the hand. Tic-tac-toe comes only if memory passes the
    play tests.

---

### Sources (brief)

- Memory games from age 2, 24 thick tiles: Ravensburger *My first memory*
  (ravensburger.us, target.com listings).
- Adults only a little ahead of children at Concentration: allpsych.com, "Do Children Beat Adults at
  the Game of Concentration?".
- Tic-tac-toe at 3 (turns and the goal), blocking at about 4–6: University of Northern Iowa Regents'
  Center for Early Developmental Education; The Genius of Play (ages 4+).
- Connect four sold for 6 and up (Hasbro); usable at pre-K with a grown-up (UNI Regents' Center,
  "Connect Four").
- Go fish for small children (cards face up, fewer penalties): University of Waterloo Children's
  Communication Lab; Bicycle rules.
- Children of 2–4 think they are hidden when their eyes are covered: Russell, Gee & Bullard 2012 (ERIC
  EJ979383); Moll et al. 2015 (USC).
- Dynamic difficulty adjustment keeps a player between boredom and overwhelm; a children's learning app
  aims for about 65–85 % success; no agreed win rate for duels: Wikipedia, "Dynamic game difficulty
  balancing"; arXiv 2406.04794 (young children in playful learning games).
