# Games with the dinosaurs (#157): the lab, and the release (#191)

**Status (30 Dec 2026): released, one game at a time** (#191; the rule and its numbers: `notes/game-loop.md`, "The
games"; what was decided and what is left: `pt3/release.md`). In his own park the games come in gift boxes: memory (and
the table's button) in the first box once the park has two dinosaurs, then one game every 15 minutes of play and two
other gifts, in the owner's order: memory, who is it, hide and seek, tic-tac-toe, jigsaw, spot the difference, copy the
song, connect four. The table's menu shows the games he has, in the order they came (`Table.games()`).
**The lab stays**: in a test slot, `/?try=games` (dev/scenarios.json, id `games`), or a copy of a real park with
`?slot=<name>&labs=games#s=<link>`, the menu has every game at once. `Game.labOn('games')` is false whenever there is no
slot, so a save or an address asking for the lab outside a slot gets only his own games (`tools/sim/games-release.test.mjs`;
without a game, no button: `table-ownpark.test.mjs`). Scenarios of the release: `games-first`, `games-catchup`, `his-park`.
**Phase 2** (#191, #217): every game's first-game lesson in his own park (`pt3/release.md`, "Section 3 as built"), the
game wishes and the cap on growth ([rewards.md](rewards.md), "What was built"), and each game's own prize after ten
games of that kind played well (#217 decision 3: `src/prizes.js`, the box `src/ui/prize.js`; rewards.md "What was built:
the games' prizes"). His levels travel in the transfer link since #189 step 4, his mark since #224, the counts toward
the prizes since #217 (the link's last element: babies, levels, mark, counts; `save.js` linkExtra).

## What is built
- **The games table** (`src/scenes/table.js`): a scene of its own, mode `table`. The park's buttons go (only the red ✕
  stays). The dinosaur stands big in a column on the left (30 % of the width), chest up, its head near the top (the camera
  aims at where its head will be once it faces the camera); the wooden table fills the rest, top to bottom: its badge and
  pile beside the board on its side, his under the ✕. (First version: the dinosaur at the top, the table at the bottom;
  the owner's play test: "a lot of space is used by the sky".)
  - Screens review (28 Dec 2026, every phone, tablet and desktop size): on a 4:3 tablet the column is 34 % (less empty
    grass); held upright, a tablet stacks it: the dinosaur in a band across the top third, the table below (phones are
    landscape only). Cards stop at 140 px and the tic-tac-toe board at 640 px (a desktop). His badge starts 16 px under the
    ✕'s real bottom edge. The head is framed from its standing height at 38 % of the box with 12 % room above (it peeks,
    cheers, hops). Picking another dinosaur jumps straight to it behind a short white flash, already facing him (a glide
    across the park left the column empty for 7–8 s). The others watch from outside its column (behind the table is fine):
    `gatherAudience(star, far, seen)`; until now they forgot their spots at once at the table (actor.js think).
  - **Games he plays alone** (`turns: false`; play test 2, `pt2/table-ux.md`): no opponent on the screen: no badges, no
    piles, no "won" glow; the board runs from the friend's column to the ✕; the friend's column narrows to 22 % (26 % on
    4:3; the upright band 26 %), the camera re-aimed behind the same white flash (`_reframe`), the audience gathered again.
    A plugin keeps the wide column with `wideFriend: true` (the song's dance, later). The end: confetti from the board and
    from the friend's column edge (`_endTogether`). `T.solo` says which layout is on.
  - **The full-screen button under the ✕** (owner's play test 2: "I miss the full screen enter and exit button in these
    sub views"), at the table and in hide and seek: the park's own button (a tap enters, a hold leaves; hidden where
    `canFullscreen()` is false). CSS only (`#hud:is([data-mode=table],[data-mode=hide]) .top .right`: a column, ✕ first);
    the table's layout reads both buttons (`_btnRect`: the board and his badge start clear of them), and hide and
    seek's `xRect` (`hide-spots.js`: the hiders' keep-out corner) reaches down to the button's bottom too.
- **One way in: the park.** A purple button beside the binoculars; the last partner (else the selected one, else the
  nearest) sits down at once. **No choosing step** (owner's play test 2: "why do we have to pick a dino?"): the friend is
  whoever is at the table; the faces of the others sit in a small strip at the bottom of the friend's own column (an
  upright band's bottom-left corner), on the menu only, at most two rows (the current one always among them); a tap
  swaps who stands there. The current face has a white ring: the one yellow glow on the menu is the "again" game. (A picture in the close-up's play pocket was tried
  and dropped by the owner: "an odd menu fit alongside the tricks; park to menu is good enough".)
- **Choosing a game:** a grid of big pictures that fills the table (`_layoutMenu`: the column count that gives the
  biggest squares, 240 px at most; 9 games: about 107 px on a phone, 186 px on a tablet; never a scroll, checked ≥ 72 px on
  a phone), always in the same order: the games against the dinosaur first (memory, tic-tac-toe, then the lab's
  `turns: true` games), then the ones he plays alone, then the park's (hide and seek), each kind in `games/index.js`
  order (`kindOf`; nothing is hard-coded, a new game joins its kind). The one just played glows in place.
- **Memory** (`src/scenes/games/memory.js`): dinosaurs on the cards (his own first, **in the outfits he gave them**: owner, 28 Dec 2026; the kinds he has not hatched are plain; `icons.dino(…, outfit)`, then the other species), **5 to 15 pairs**, from his rung
  (`memory-bot.js` `MEM_RUNGS`: 5 pairs at the floor, 15 from rung 12; owner: 3–6 was "far too little to make it remotely
  interesting"). The grid is the one that gives the biggest cards (15 pairs on a phone: cards about 50 px wide). At rungs
  0–1 they **take turns** (a pair does not play again, for either: no draws with 5 pairs); from rung 2 a pair is another
  go. A pair's name is said; the piles grow into columns; at the end his pairs are counted out loud.
  - **The turn and the rule, seen** (#234; owner, 31 Dec 2026, who kept take turns but found it unclear: "it needs to be
    clear that is the way we are playing at this level and that [we] play differently from level 3 onwards … whose turn
    it is and if you can go again or not"). Whose turn: the badge of whose turn it is keeps its still white ring, the
    other's sits back (smaller, faded); when the turn passes a white ring flies from one badge to the other (`_fly`,
    every turn game: tic-tac-toe and connect four too). As a turn game starts (#235, owner, 1 Jan 2027) the ring comes
    from the middle of the board to whoever begins (`.gstart`, its own class: a `.gfly` is "the turn passed"; it takes
    itself away after 0.8 s); memory's rule sign comes once it has landed (`RULE_IN`, 0.5 s: they met in the board's
    middle). "Your turn!" stays memory's alone (#235: the other games' levels do not change how turns work). After a pair, a sign on the finder's badge (`T.sign`): ⇄ at
    rungs 0–1, the cards stop breathing (`.passing`) and the turn passes 0.9 s later ("Your turn!" when its pair hands
    it to him); ↻ from rung 2, and the finder goes on. His go again: "Again!" once the pair's name is said
    (`T.sayAfter`: every time while he learns it, then a game's first; dropped when he has already turned a card); its
    own go again: the sign only, nothing said (a spoken "again!" in its turn asked him to tap). The rule big on the
    board as a game starts (`T.rule`, 2.2 s), the first memory game since the page opened and whenever the rule changed
    (up to rung 2, or back down; it counts as seen once it stayed up 1.2 s, so a child who taps at once sees it next game
    too): its first move waits until the sign has gone (it covers the board's middle), his first card takes it away. Not over the lesson's slow pair (the first thing he sees in his first game): that pair shows no
    sign and says only its name, the cards are mixed, and the rule sign comes at the real game's start, after the ring
    to him, as at any start (#238; until then its pair showed ⇄ and "Your turn!" at a take-turns rung). His first two go-agains are the lesson (coach skill `gAgain`, learned when he turns a card
    in two of them; the friend's card and a palm do not count): the sign bigger and longer, the hand on a face-down card
    0.6 s into his go again and once more about 9 s in (a `move` cue: the next step of his pair, not held back by the 3 s
    between hands; both before the hint ladder's 20 s). The checks:
    `tools/sim/memory-turns.test.mjs` (the start ring too: all three turn games, both starters, none in a game played
    together); where they show on a phone and a tablet: `smoke-games.mjs` ("memory's turns").
- **Tic-tac-toe** (`src/scenes/games/ttt.js`): his mark against its own footprints (three toes; round for the six round-footed species).
- **His mark:** a tap on his badge goes round binoculars (the default, owner 28 Dec), an apple, a heart, a star and a flower (saved, `save.games.mark`; on the
  board too). It shows in both games. **It locks once his first piece is on the board** (play test 2: connect four's mix
  of marks; `T.locked`, set by his first card or square, by `pass()` at the end of his turn, or by a game's
  `T.placed()`): a tap then only bounces the badge, until the menu.
- **Turn and turn about** who starts (owner: "I should sometimes also be able to start"; it used to be the loser).
- **The dinosaur plays:** it thinks (a tilted head, "hmm" in its own voice every other turn), looks at the card it picks, its footprint comes onto the card's
  corner, it watches the card he turns, giggles only at a card it just saw. His turn the cards breathe; its turn the board
  dims.
- **Its feelings** (owner, 28 Dec 2026: "they should not always be happy for him if he wins … sad for a few seconds makes
  sense"; emotions review the same day). The table celebrates him (confetti, twinkle, his pile counted); the dinosaur
  shows its own feeling, short, always ending warm and facing him, never sadder over several losses, never a reaction
  when it blocks him:
  - he wins: `sad` (6.6 s, play test 2: "the sad on losing is cut short"): a look at his pile, a droop with "aww", a slow
    "no, no", a sigh, still sad as its eyes come up to him (a three-quarter face: straight on, the snout hid the sad lids),
    then it shakes it off and is a good sport (a nod, a paw up, two hearts) after 5 s; the end waits 7 s, and the menu
    after it tilts its head hopefully instead of hopping. The 3rd loss in a row: a comic `swoon` ("you got me!") and the
    good sport (never sadder);
  - a draw: `huff` (a funny stamp, a double head shake), a giggle, a cheer;
  - it wins: `glad` (a small yay, an impressed nod at his pile, hearts for him), never a gloat;
  - **during the game** (play test 2: "they should show more throughout the game … sweat and be nervous"), through one
    table call, `feel(kind, elm)`, which holds the caps (one reaction a move, 1.5 s at most, the gulp's sound twice a
    game, moods silent): in tic-tac-toe and connect four its move that leaves him a win → `gulp` and the **nervous**
    mood (worried eyes, a fidget, a sweat drop at its temple now and then, its eyes darting between that square or column
    and him on the lower 60 % of its ladder, `ladder.js` `TELL`); it can win next → **eager** (smiling, a little bounce, one look at its
    square); he blocks its line → `foiled` ("oh!", a hmpf, a nod for him); he misses his win → `phew` (a deflated sigh,
    never a smile). Its turn: `think` ("hmm" every other turn, a glance at another square first). Memory: `aha` when it
    remembers a card, a gulp and nervous when its miss showed him a pair he just saw, eager in a close finish; his pair:
    `ooh` (with a short `envy` first on a streak); its miss: `oops`, a grunt or a giggle in turn; its pair: a hop.
    Moods end the moment he moves. All of it: `pt2/emotions.md` ("What was built").
  Still open (nice to have): small life while he thinks, a goodbye wave, nods while his pile is counted.
- **Every tap answers:** a card or square that cannot be used now wiggles; during its turn it holds up a paw; a tap on the
  dinosaur is a hello. **A palm or a whole hand makes no move** (#193, review pt3 T3; two fingers within 150 ms are a palm,
  heard anywhere on the screen while the table is open, also a heel on the friend or beside the board; a finger resting
  on the table blocks nothing: in connect four his newest finger decides, and a hand resting there drops nothing). A tap that makes a move goes through `T.tap(e, fn)`: it acts when its
  finger lifts, or 90 ms after it landed (`GRACE`) if the finger stays down, unless more fingers land first; then none of
  them acts (a whole hand lands within about 60 ms). Memory, tic-tac-toe, connect four, who is it's pictures, the song's
  stones and spot the difference's paintings use it. *Why this one* (the issue offered a hold or an undo): a hold is one
  rule in one place for every game, a quick tap still acts the moment it lifts (so it feels immediate; only a finger held
  down waits up to 90 ms), and nothing is shown and taken back; an undo would need its own undo in every game (a card
  turned back, a counter lifted out, a head shake and a name said unsaid). What must follow the finger at once does not
  wait: the jigsaw's drag (a hand on a piece at most lifts it and puts it down where it was) and the dig's sand (a hand
  digs: play). Checked in node: `tools/sim/table-palm.test.mjs`.
- **Hints: one ladder for every game** (#192, review pt3 T2, W3, S2: every hint came once, then silence; a child who
  tapped wrong got one hint in five minutes and the game never ended). In `table.js` (`_ladder`, `_rung`, `LADDER`). It
  starts when his turn has gone **20 s untouched**, or **40 s of his active time without a step** (`STUCK`; a game's
  `skill.stuck` instead: spot the difference 35 s, the jigsaw 45 s), and climbs while nothing moves, on a clock of his
  turn (touched or not; the friend's turn and busy moments do not count):
  1. at once: the thing to do **glows** (a ring of light over it, `.ghalo`, 3.6 s) and wiggles; the friend looks at it;
  2. 15 s later: the same, and the friend **peeks** at it (its head tilt);
  3. 20 s later: **the friend shows** it: its footprints walk from its side of the table to the thing (`.gfoot`), and its
     footprint stays on it a moment;
  4. 25 s later: **the friend does the step with him**: memory turns a pair for him (its footprint on each card), tic-tac-toe
     sets his mark on the square it showed (his win, else its block, else the middle), who is it picks the right picture
     with him (in the dig it digs the telling part open and the pictures come). A game gives this with `help(T)`; without
     one its ladder stops at 3.
  What it shows comes from the game (`nudge(T, rung)`; memory: a card to turn, the same one all the way, and with one
  card up its partner; tic-tac-toe: a square, the same one all the way, and rung 4 sets his mark there; the second review
  of #192: the partner was not shown, and the mark went to another square). **A step ends it** (`T.right()`, his card or
  mark, a turn changing, the dig's gate: `T.stepped()`, which also forgets what it showed),
  and the next stuck stretch starts it again from 1: a child who taps wrong gets the ladder again and again, and in a game
  with a last rung **the game always ends**. **Never nagged:** after a ladder he never touched (`_nudged`), nothing more
  until he touches (a new turn does not start one); the sweep puts the game away at 150 s untouched (the jigsaw's 240 s).
  So a child who never touches gets 20, 35, 55, 80 s (the friend's step), then nothing. **Each rung is a hint** (`T.hint`;
  untouched ones as 'nudge' with what they showed, **the pause rule**, #216: they count once his pause is twice the game's
  own pause per step, `skill.pause`, or when his next step is the right one on what it showed (he took it); another step
  drops them; the friend's step drops them too; a hint from an untouched stretch counts only once a step of his follows
  it, none if the game ends first: `pt2/skill.md` 2.5): a game he needed help with never moves
  him up (`skill.js`: any hint holds y ≤ 0). **A game the friend's step helped finish never moves him up** (owner, #211
  1c, #219 1b): the step may still win it for him; when he was stuck at the step or at the end it moves him down, as a
  leave while stuck would. **The first-time hands are never hints** (#211 2b).
  The jigsaw keeps its own ladder after the first rung (`ladder: 1`: the walk every 25 s, a tap on the walked piece puts it
  in, `jigsaw.md`). Spot the difference, copy the song and connect four have their own last rung too (`help`, #192): the
  friend's footprint comes onto the difference and it is found with him, onto the next stone and the note sounds, onto the
  column that helps (`connect4.js` `C.hint`: his four, its block, a safe middle) and his counter drops. The friend's step
  is never his own for the first-time hands (a song tune it helped with teaches no hand, nor a difference it found).
  A turn game the step won for him (his winning mark, counter or pair was the friend's step: `Table.friendLast`, cleared
  when the dinosaur's turn starts) ends as one played together (`_endTogether`: confetti for both, the friend cheers, its
  losses in a row unchanged, no "again?" tilt at the menu, the game's own end in full: memory's count of his pairs, `P.endT`); it was sad that "it lost" a game it had just won for him (the
  check of the games for moments that confuse, after #238). Still counted as his win, held (helped).
  Checked in node: `tools/sim/table-ladder.test.mjs`, `tools/sim/table-help.test.mjs`.
- **The opponents** (#189, `pt3/levels.md` sections 1, 2, 8): a bot per game that **knows the rules at every rung**
  (`src/dino/memory-bot.js`, `ttt-bot.js`, `c4-bot.js`, pure: it never misses a pair face up in its last turn or the
  endgame, never a win in one at tic-tac-toe, never its straight-up or row win at connect four (its diagonals at rungs
  0–5 now and then, on purpose), always stops his tower and his early rows; the easy rungs lose by kind levers, not by
  silly moves) on a ladder of rungs (memory 0–13, tic-tac-toe 0–9, connect four 0–12; the top a fair fight for the
  strongest grown-up model, owner's answer 5). The table plays it through the plugin's `think`: memory shows the bot's
  mind every card turned, his and its own, with the turn; connect four's search is a generator stepped once a frame from
  the start of its turn (8 ms a slice), and at the top rung a search still running after its "hmm" shows the thinking
  face again. Tic-tac-toe's rungs that look to the end of the game (0–1 steer away from a draw, 8–9 play perfectly)
  work it out once and remember it; the empty board's answers are kept in the code (`OPENING`) and the rest is done
  ahead in slices from the frame loop (`ready`, about half a ms a frame) from the moment a game opens and after every
  move, for its next move, which waits for it: no frame does a whole search (it did, 15–35 ms the first time, before the
  review of #189 step 4). **His rung** is `src/dino/ladder.js` (pure, from the sketch's finder), one level per save (owner's answer
  4): a win climbs half a step (a rung more when it was clean: no blunder of his, a moment for one, in memory most of the
  pairs his), a loss steps down a whole step (and **a rung more after a loss in a row**: the owner's rule, a run of losses
  stays short), a draw nothing. The step starts at 2 rungs, shrinks ×0.6 each time the result turns, never below 0.5,
  and grows ×1.5 after three wins in a row. His blunders come from the bots' `blunders`, on his own moves (not the
  friend's step); the move that wins him the game is no moment for one (it ends the game, so every win would have had
  one: the review of #189 step 4 found 41–74 % of the toddler's wins clean by it alone), nor memory's last two cards. A game he leaves while behind counts as a loss once he has played (2 steps of his own, not the
  friend's, and 10 s of the game, its turns too: before that it was the wrong game). A game left early or ahead, put
  away untouched, ended by the night, or finished with the friend's step is counted (won, lost, left) and turns who
  starts, but his level holds (#216, #211 1c: the table's `_level`, `endGame(…, { hold })`); one the friend's step
  helped finish while he was stuck (`pt2/skill.md` 2.5 "struggled", #219 1b) moves it by its result, unless he won (a
  win with the friend's help never moves it up); a game tapped at random likewise (`sig.random`: won, it holds; lost, a
  loss; `skill.md`'s "random tapping (no step up)", which `_level` missed until the integration's pre-push reviews:
  mashing moved the rung 0 → 1, `level-rule.test` "turns"). Checked in node:
  `tools/sim/ladder.test.mjs` (the rule by hand, and 30-game parks of every player model: a first-time toddler wins
  his first game 75 / 92 / 94 % at memory / tic-tac-toe / connect four (memory's first game as the table plays it: the
  lesson's pair, then the cards mixed and the real game his to begin, #238), every child settles at 59–69 % of his points,
  loses his first game by game 2–6 and wins at most 4–6 in a row (medians), memory's games lost with no pair of his own
  0.5–1.6 %, a child at connect four who sees a line 3 times in 10 loses four in a row in 3 % of parks, 19 % without the
  rung more), `tools/sim/games-bots.test.mjs` (the bots through the real table), `tools/sim/opponents.test.mjs` (the bots'
  bands). The bot that came before (`opponent.js`, one skill `s` a game) is kept for the sketches as
  `pt3/levels-old.mjs`.
- **Stars, capped:** a finished game, win or lose, **played well** (#214, `pt2/skill.md` 2.6: not at random, and each
  game's own number) pays a star and a little growth (also when the ✕ ends its finale), but only 3 stars until he takes care of
  a dinosaur again (a wish done resets it: `save.games.stars`, wishes.js `_pay`). Before: a star per 30 s like free play
  (the stars waited while he played and came as a shower of presents on the way out, "unearned"), then none plus a short
  boost to the park's stars afterwards; the owner dropped the boost (28 Dec 2026).
- **A prize after ten** (#217 decision 3, [rewards.md](rewards.md)): the 10th game of a kind played well ends with that
  game's own prize in a gift box on the board (one tap, or it opens by itself), once ever, at most one a visit, no star or
  growth of its own: memory a star medal, who is it a magnifying glass, hide and seek a peekaboo bush, tic-tac-toe a crown
  of noughts and crosses, the jigsaw a jigsaw-piece rug, spot the difference big round spectacles, copy the song a bell
  tree, connect four a four-in-a-row tower. Wearables go on the friend, decorations to the places pocket.
- **Saved:** `save.games = { memory, ttt, connect4, with, mark, stars, lv }` and `save.labs`, kept by sanitize's
  keepUnknown (no version change). A game against the dinosaur keeps `{ v: 2, lo: { lv, step, dir, wins }, t, last,
  streak, won, lost, tied, left, childFirst }` (`ladder.js` `clean`, run by `cleanGames` on every load); an older record
  (`{ s, step, pairs, … }`) starts again at the floor with its counts kept (no `s` maps to a rung of the same strength:
  found again in 2–5 games). The transfer link carries his rung in every game and twoBabies (`architecture.md`).

## The lab's own games (28 Dec 2026)

The owner wants a first version of every game he picked, in the lab, to play-test before any goes further: "build me the
initial version such that I can play test them in dev and give feedback on how they play" (owner, 28 Dec 2026).

- **Every game is a module of its own** in `src/scenes/games/<id>.js`, with the interface written at the top of
  `src/scenes/games/index.js` (what a game gives and gets: its picture, start, layout, the dinosaur's turn, the result, a
  nudge, its record). The table does the rest: whose turn, the badges and piles, the hint ladder and the sweep, its
  feelings at the end, the star (capped), the menu. A game can be dropped by removing one import. Memory and tic-tac-toe
  (`memory.js`, `ttt.js`; moved out of `table.js` in #181, the same code and the same order of random draws) come with the
  table: `table.js` imports them (its `GAMES`, first in the menu); the lab's own are listed in `index.js` and load when the
  table first opens. What they needed of the table joined the interface: `glance`, `hisTurn`, `how` (the first-time
  hand), `endT`, the table in `endGame`, and `T.feel`, `T.next`, `T.sides`, `T.palm`, `T.lad.el`, `T.toPile`,
  `T.pileSize`, `T.moveNo`. Their styles stay in `css/style.css` (`.gcard`, `.gcell`, `.gline`); their state is `T.g`
  (memory: the deal plus `cards`, `up`, `seenAt`, `cardPics`; tic-tac-toe: `b`, `cells`, `lines`) and `T.state.lab`
  (`faces`, `gone`, `score`; `board`). Tests watch their steps through the module's object (`memory.settle`,
  `memory.flip`, `ttt.mark`). The hooks are optional and found by name, so a renamed or dropped one switches its
  behaviour off silently: `tools/sim/table-hooks.test.mjs` watches each from the outside (the glance before its move in
  both games, eager in memory's close finish, the count of his pairs and the end that waits for it, his blunders handed
  to the ladder); each check fails on its hook dropped or renamed on either side (11 mutants, 30 Dec 2026).
- `turns: true` games (connect four) end in a winner like memory. `turns: false` games are played *together*: he plays,
  the dinosaur watches, helps and cheers, and the end is a party for both (no loser).
- Tests: `tools/smoke-games-<id>.mjs` (its `steps`), run by the games section after the table's own steps;
  `GAME=<id> node tools/smoke-games.mjs` runs one game's. `labPage()` there opens the table with a game started.
- More than two games: the menu's pictures get smaller (three or four in a row; five and more wrap).

| Game | Issue | State |
| --- | --- | --- |
| Who is it? | #172, #170 | built (`whois.js`, play test 2): **replaces whose shadow and the fossil dig.** One mystery clue (side on: a shadow, behind a bush, peeking out, a baby, a close-up; never the choices' picture) and 3–4 colour pictures that come only after looking; 3 rounds, the dig last (the pictures pop in once enough bone shows); a wrong pick shakes its head, says its name and dims; the friend calls, acts the mystery out when he hesitates (a tap on it is a pat, never a hint: #215) and digs along; rungs 0–6 on the shared level rule (wave 2), the table's row of rings. Notes: `whois.md` |
| Jigsaw | #174 | built (`jigsaw.js`, pictures `jigsaw-pic.js`): a different scene every game (1–3 dinosaurs of any kind posed, a place, time of day, weather, props; the last ten never again), 4/9/16/25/36 real jigsaw pieces (knobs and holes), the frame in a corner and one piece per cell round it, a hint after 45 s without a piece placed (the table's progress clock); a phone caps it where pieces would be under 44 px. On the shared level rule (wave 2): 8 rungs, the ghost picture in the frame fading as the half step between sizes. Notes: `jigsaw.md` |
| Copy the song | #173 | built (`song.js`): 4, 6, 8 or 9 singing stones (each its own colour, note and picture), three tunes that grow a note each, on the shared level rule (8 rungs); the dots of the shared row show the tune and his picks; a wrong note: wah-wah, a big head shake, "listen!", the replay (slower), but only a try until he has copied a tune (#195); the first tunes show how (the coach's hand on the first stone, skill `song`); the end: the dinosaur dances to his tune. Notes: `song.md` |
| Spot the difference | #171 | built (`spotdiff.js`, paintings `spotdiff-pic.js`): a different painting every game (six places, four times of day, weather, 29 kinds of thing, 2–4 posed dinosaurs, his own in their outfits; the last ten never again), 3–6 differences of eight kinds (missing, colour, another thing, a hat, facing the other way, big/small, a number, moved), never overlapping nor covered, on the shared level rule (7 rungs); the first time the coach's hand taps on one after 5 s of looking (skill `spot`, learned after two found, #196); random tapping pays no star (its darts, #194). Notes: `spotdiff.md` |
| Connect four | #177, #201 | built (`connect4.js`): 7 × 6, the whole column is the button, the rules in `src/dino/connect4.js`, its moves `src/dino/c4-bot.js` (13 rungs, the opponents above; #189). A child who takes his four and blocks with chance 0.3 (`ladder.test.mjs`, 400 parks of 30 games) wins 72 % of his first three games and 67 % of games 11–30, and loses 4 in a row in 5 % of parks (the rung more after a loss in a row: without it 26 %; connect four has almost no draws to break a run). Before #189 (28 Dec): the bot of the `s` staircase, a child tapping at random won about half at s 0. #201 (review pt3 C1, C2): one strong colour a side, **his yellow `#ffd21f`, its crimson `#cc1f4a`** (the two creams were ΔE ≈ 8; now ΔE 98, and 64 / 92 seen with deuteranopia / protanopia, Machado 2009; light against dark too), the mark stays inside as a picture; a four in a row gets a white line through it, its counters a white ring, the rest fades. On his turn the open columns **breathe** (as memory's cards; not while a counter falls, on its turn or at the end); his **finger down shows a ghost** of his counter over the column under it, following the finger, and the counter **drops where the finger lifts** (a lift on a full column wiggles it; a cancelled touch or a palm drops nothing; a second finger while one holds is ignored, and a hold whose lift was lost frees after a quiet second, as the jigsaw's drag). The idle nudge wiggles the column that helps (`hint`: his four, else blocking its four, else a middle one that does not hand it a four), not a random one |
| Hide and seek | #176 | built (`hide.js`, its spots and measuring `hide-spots.js`, played in the park: mode 'hide', `game.parkGame`): dark, they hide behind scenery and props that grow for the game, a bit sticking out; the spike's measurements in `hide.md` (`tools/hide-spike.mjs`). Wave 2: the hint ladder (a rustle, a giggle and the tail, a peek that is measured to show the head, a long peek with a wave, a pop-up), a wrong tap's "warmer", the shared level rule (once a game) |

Menu order: roughly the easiest first (who is it, jigsaw, song, spot the difference, connect four, hide and seek), after
memory and tic-tac-toe (whose shadow and the fossil dig were the first two until play test 2 merged them). Reviews of 28 Dec 2026 (structure and break): fixed (memory hid `T.pics`, the
jigsaw's window listeners, the lab loaded in every child's game, records swapped mid-game, the nudge once per game, a tap
during the shadow party, hide and seek alone in a place); left for later then, all done since (#181): memory and
tic-tac-toe as plugins (`memory.js`, `ttt.js`), connect four's opponent checked in node (now `ladder.test.mjs`),
`hide.js` split (the spots, the props, the measuring and the placement rule are `hide-spots.js`; hide.js keeps the game
and re-exports them), fossil.js split (the drawing is `fossil-draw.js`, the game became who is it); small shared helpers
and the owner's question below.

## His level and signals in the games he plays alone (`src/dino/skill.js`, play test 2)
The shared level rule of `pt2/skill.md` (from its sketch), for the `turns: false` games; the opponent games have their
own (`ladder.js`, above). Pure: `pick(rec, spec, today, rnd)` before a game, `adapt(rec, sig, spec)` after it,
`randomTapping({ taps, right, wrong, chance, reacts })` (at least two of: > 3 taps a second over 3 s, right at chance + 0.15
over ≥ 6 answers, ≥ 4 taps while it was not his turn, a median reaction under 0.6 s), `struggling(ev, now)` (a hint, three
wrong, or no right for 30 s, in the last 30 s of active time), `clean`, `today`, `decay` (days away: less sure, a warm-up
lower). `tools/skill-sim.mjs` (in `npm run check` and the games section, under a second) checks it piece by piece and
against nine simulated children with the pass criteria of skill.md section 4; it exits non-zero on a failure.

**How a game uses it** (wave 2 converts the games; converted: copy the song (`song.md`), who is it (`whois.md` "His level"), spot the difference (`spotdiff.md`), the jigsaw (`jigsaw.md`); hide and seek, a park game, calls `skill.js` itself: `hide.md`):
1. Report what only the game knows: `T.right()` (a piece placed, a right note, a difference found), `T.wrong()` (a wrong
   stone, a puff on nothing: never shown as a failure, only counted), `T.progress(done, total)`, and `T.hint()` for a
   hint of its own (hide and seek's ladder; the table's hint ladder counts each rung itself). `T.progress` in a game alone draws the
   **one shared row of rings** at the top of the board (`.gprog`: done ones filled, the next breathing; the board gets the
   room below it): drop the game's own row when switching. `T.progress(done, total, { colors, frac })` (optional, added
   for the song): `colors` a colour per ring when filled (else gold), `frac` the share of the whole game done for his
   signals when the row counts something smaller (the song's row is the notes of one tune; `frac` is tunes done ÷ 3).
2. Give the module a `skill` ladder: `{ top, T(rung), E(rung), chance?(rung), stuck?, sweep?, start? }` (the last rung, the
   expected **active** seconds at a rung, the mistakes allowed, what a blind tap hits, seconds without a `T.right()` before
   the table's hint ladder starts — the jigsaw's 45 s; 40 s without —, seconds untouched before the sweep, the first rung). Read the rung in
   `start(T, rec)` from `T.rung` (and `T.explore`) instead of a level of its own; drop its own `endGame` level moves.
3. The table does the rest: active time (his turn, not busy; a gap counts at most 15 s), taps and reaction times, hints,
   why he left (`'x'`, `'sweep'`, `'night'`, `'finished'`), how it ended (`skill.js` `ending`: finished, helped, called
   away, the wrong game, struggled, tired, bored; one rule for every game, applied in the table's `_level`, #181, #216:
   `pt2/skill.md` 2.5), the record in `save.games.lv[id]` (kept by keepUnknown), and **a game not played well pays no
   star and no growth** (the party still plays; never a level up): tapped at random, or below the game's own number
   (`skill.well`, #214, `pt2/skill.md` 2.6). Optional `skill.pause(rung)`: the seconds a step's look takes at a rung (the
   pause rule). Checked in node: `tools/sim/level-rule.test.mjs` (every ending, the pause rule, the friend's step, the ✕
   in the finale, slow and fast random tappers in spot the difference, the song, memory and tic-tac-toe), and the games' own files.
   `T.state.lastSig` shows the last game's signals (for tests and the owner's calibration).
4. Optional, for what the table cannot know (added for who is it, wave 2): `skill.start` may be a function of
   `save.games` (the first rung from an older record); `skill.signs(T)` returns a game's own signs of random play (each
   counts as one more of the "two of": who is it's rushed picks; spot the difference's darts, #194: puffs on nothing
   less than 1.5 s after his last tap and far from it); a surface he smears carries `data-smear` (its touches are
   never counted as taps: the dig). A game whose look comes before the answers keeps `T.busy` on during the look, so his
   active time and the reaction time start when the answers are there. A tap on the friend is always the table's pat
   (a giggle or a wave), never a game's move or hint (#215; the `tapDino` hook went with who is it's "help me").
5. **Seen from outside** (#228, #229, 31 Dec 2026): `src/scenes/games/levels.js` is the one place that knows where each
   game keeps his level (the games alone: `save.games.lv[id]`, read through `skill.js clean`, so an older ladder's level
   reads as the game reads it; the games against the dinosaur: `save.games[id].lo.lv`), each ladder's length and what a
   rung is in words (from the rung data itself: pairs, pieces, differences, stones, how much of a hider shows, how the
   dinosaur blocks or how far it looks ahead). The grown-ups page lists them; `dev/scenarios.html` sets them for a try.
   **A new game, or a game's ladder changed:** add it to levels.js's `G` and its words (`lv_…`, `lvn_<id>` in
   engine/i18n.js); `tools/sim/levels.test.mjs` checks every game's top against the game's own and words for every rung.
Not built yet (skill.md): the dev panel and log, "played again at once", the opponent games' random flag on the
ladder (a game they tap at random pays no star, but its win still raises his rung).

## Documents
- [design.md](design.md): the first design (fit, games ranked, the opponent, the flag). [critique.md](critique.md): its critique.
- [review-ux.md](review-ux.md), [review-design.md](review-design.md): the UX and game-design reviews of the first build.
  Their "fix now" points are in; the rest is below.
- `sim/`: the critic's simulations.
- [rewards.md](rewards.md): what the games pay, stars and growth together (#217: decided; the cap and the game wishes built
  with the release, the prizes after ten games the same day).

## Release plan (owner, 28 Dec 2026, after the first play test of the lab; built 30 Dec 2026, #191)
- **Nothing goes into the real game until the owner has tried it in the lab** (owner, 28 Dec 2026), each game on its own.
  (30 Dec 2026: "all are ready enough for the 1st release".)
- **One game at a time, like the places:** the table arrives with its first game around the start of the third dinosaur;
  the later games are spread through the unlock tree, a little on the early side, the easy ones first and the hard ones
  later (owner, 28 Dec 2026). **Built** (#191) as a second track beside the gift ladder, on the play clock: the first
  game in the first box once the park has two dinosaurs, then every 15 minutes of play and two other gifts
  (`notes/game-loop.md`, "The games").
- **A tutorial for each step**, with the hint engine's hands and no words: the park button beckons the first time (a hand
  on it, as for the binoculars); at the table a hand on the game picture; the first few games of each kind show how to
  play (memory: the dinosaur turns two cards first, slowly, then a hand on a card; tic-tac-toe: a hand on a free square,
  and on the third square of his two in a row the first times). Fades out after a few games of each kind.
  **Built so far**: the button's arrival hand and the hand on a new game's picture at the menu (#191: coach skills
  `table`, learned after two openings, and `gamePick`, after two games started from the menu; the new picture twinkles
  until picked); (#196) who is it's dig (coach skill `dig`: the friend's pawful, then the hand rubs the sand), and
  memory and tic-tac-toe (their `how(T)`, `games/memory.js` and `games/ttt.js`: on his turn the hand taps a card, or a square, in the middle of the board
  about a second after the turn opens and again calmly while it waits; coach skills `card` and `square`, learned once he
  has done it himself twice: memory's two cards of his first turn, tic-tac-toe's first two marks; the friend's help, the
  hint ladder's last rung, never counts; the hand goes when his turn does). The hint ladder (above) comes on top, after
  its 20 s, as in every game. Checked in node: `tools/sim/table-first.test.mjs`. The song, the jigsaw and spot the
  difference: their own (#196). **Phase 2** (#191): his first memory the dinosaur goes first and shows a pair, the card
  hand 3 s into his turn and on his second card; the hand on the third square of his two in a row, connect four's middle
  column and fourth column, who is it's first round, hide and seek's first round, the jigsaw's glide again; a new game's
  picture gets its hand even with `gamePick` learned; a game in which he took what a hand showed (who is it, hide and
  seek, tic-tac-toe, connect four) holds his level (`Table.shown`); while the ✕ is not learned it breathes at the menu and
  in hide and seek, and a hand shows it after 10 s on the menu without a pick, once the menu's own lesson hands are
  done (one lesson at a time) (`pt3/release.md`, "Section 3 as built";
  `tools/sim/games-lessons.test.mjs`, `games-lessons-lab.test.mjs`, `hide-lesson.test.mjs`).
- **Stars: a short boost, capped.** After a finished game, care in the park earns stars faster for a few minutes; the extra
  stars from boosts are capped, so playing many games never ends in a shower of presents (owner: "limit the number of
  stars he can get from it"). (Became the cap, #180, and with #217 a cap on growth too and the game wishes: rewards.md.)
- **Not only two-player games** (owner: "we should not overfit on 2 player games"). Games he plays alone with the dinosaurs
  watching, cheering or helping (a sniff at the right spot after a while: nothing to fail). Candidates, best first for a
  three-year-old who knows every dinosaur's name:
  - *Fossil dig*: brush sand away (smearing, like the sponge) to uncover a skeleton; the dinosaur it belongs to comes
    running and says its name. Fits the theme best; no way to fail.
  - *Spot the difference* (the owner's idea): the park twice, side by side, three to five changes (a hat, a missing tree,
    another colour); tap them; the dinosaurs sniff at one when he is stuck.
  - *Whose shadow?*: three silhouettes (the album's mystery cards exist), one dinosaur steps out; tap its shadow. Or "where
    is the Stegosaurus?" said aloud, tap it among three.
  - *Copy the song*: the stepping stones (they exist) sing a short tune lit up, he taps it back; the dinosaurs dance.
  - *Jigsaw*: his own dinosaur's picture in 4, 9, 16, 25, then 36 pieces (owner); done, it comes alive and roars.
  - *Big to small*: line up three or four dinosaurs by size (he knows which is the biggest).
  - *Hide and seek* stays a park game (#21), not a table game: a proposal on #176. He only seeks (owner): the screen goes
    dark, he hears them hide, they are gone. First a spike on how the hiding looks and how many spots each place has.
  - Issues: #170 fossil dig, #171 spot the difference, #172 whose shadow, #173 copy the song, #174 jigsaw, #175 big to
    small, #176 hide and seek, #177 connect four, #178 the level finder (the owner's bandit question). Owner, 28 Dec: likes
    copy the song, whose shadow, spot the difference and connect four; the fossil dig to be judged when seen.

## Open, for the owner's play test
- ~~Where it comes on the unlock tree, when released~~: decided 30 Dec 2026 (between the second and the third dinosaur,
  then about every 15–30 minutes; #191, above).
- Tic-tac-toe: counted plainly he wins about 40–46 %, draws 27–43 %, loses 18–29 % (the sim counts a draw half).
- Known: right after the table opens the camera glides for about three seconds, and the watching dinosaurs can still be
  walking out of the picture.
- Before a third game: split table.js into one object per game (deal, tap, dino move, over, result, layout, picture).
  Done in #181: every game is a plugin (`src/scenes/games/`). Hide and seek is not a table game (it belongs in the park,
  like the games they play themselves, #21).

## Play test 3 (29 Dec 2026)
The owner's feedback, grouped, and the plan: `notes/games/playtest-3.md` (issues #186–#191).

## Play test 2: the plan (28 Dec 2026)
The owner's feedback: `notes/games/playtest-2.md`. Four specialists brainstormed it (their proposals, kept:
`notes/games/pt2/`): **who-is-it.md** (the shadow and fossil games), **table-ux.md** (the table for games he plays
alone), **emotions.md** (the dinosaur's feelings), **skill.md** (his level from what he does, with a working sketch and
simulator: `adapt-sketch.mjs`, `adapt-sim-sketch.mjs`).

**Decisions taken for the lab** (all lab only, easy to undo after his next play test):
- **Whose shadow and the fossil dig become one game, "Who is it?"** (who-is-it.md option A): one mystery clue and 3–4
  colour pictures to choose from (never the same picture as the clue, which is why the shadow game was "far too easy").
  Three rounds: quick clues (a shadow, a shadow behind a bush, peeking out, a baby's shadow, a close-up) and the dig
  (play test 3: one to all rounds are digs, at random rounds; it was the finale). The choices appear only after looking (the dig: enough bone uncovered). A wrong pick: that dinosaur
  shakes its head, its name is said, it dims; never a buzzer. The friend at the table acts the mystery out as a hint
  (roar, stamp, a long neck, a tail swish). Levels 0–6 add one difficulty at a time: look-alikes, a cover, mirrored, a
  baby, a whole family to choose from, 4 choices, close pairs; the dig: turned, a boulder, bones missing. The round kinds
  are data, so two games (option B) stay a menu entry away. **Built in wave 1** (`whois.md`; its level rule was tuned
  with simulated children, `tools/whois-sim.mjs`); **in wave 2 moved onto the shared level rule and the table for games
  alone** (its rushing rule kept as a sign of random play; the sim now runs through skill.js).
- **Games he plays alone have no opponent on screen** (table-ux.md): no badges, no piles, no "won" glow; the board takes
  the room; the friend stays in a narrower column and helps. No choosing a dinosaur for them; the faces move into a
  small strip under the friend, on the menu only (to choose who to play against). The menu becomes a grid of big
  pictures. **The full-screen button shows under the ✕** at the table and in hide and seek. His mark locks once his
  first piece is down (the connect-four bug can no longer happen).
- **Feelings** (emotions.md; wave 1 built, 28 Dec 2026, see "What is built" above): a longer, clearer sad when he wins (6 s: droop, "aww", a slow "no, no", a sigh, then a good
  sport) and no "again?" hop right after it; in tic-tac-toe and connect four it gets **nervous** (a sweat drop, eyes
  darting) when he can win next move and **eager** when it can; small reactions (a gulp at its mistake, "foiled" when
  he blocks it, "phew" when he misses his win); never more than one a move.
- **His level** (skill.md): one small shared rule for the games he plays alone (a level that moves after each game from
  how fast, how many mistakes, how many hints; big steps at first, small later; a little lower after days away; leaving
  only means "too hard" when he was struggling just before). **Random tapping never moves his level up** and, in the
  lab, pays no star and no growth (the party still plays; #180 stays open for the real game). The opponent games keep
  their own ladder of rungs (`dino/ladder.js`, the opponents above).
- **Copy the song**: 4, then 6, 8, 9 stones on higher levels; a row of dots shows the tune's length and how far he is;
  a wrong note: a soft comic "wah-wah", a big head shake, then "listen!" (a look and a paw at the first stone) before the
  replay; done: the dinosaur dances to his tune. **Built** (wave 2, 28 Dec 2026: `song.md`).
- **Jigsaw**: a different picture every game (any species, pose, stage, outfit, place, time of day; many), real jigsaw
  pieces with knobs and holes, the frame in a corner and the pieces laid out round it without overlap, and a hint
  after 45 s without a piece placed (the friend's footprints walk to a piece's place, the place glows). **Built** (wave 1 (d), 28 Dec 2026; the walk is the second hint, 25 s after the first: `jigsaw.md`). Wave 2: on the shared level rule (8 rungs: 4, 9, 9, 16, 16, 25, 25, 36 pieces, the second of each size with a faint ghost picture; the 45 s hint is the table's progress clock; a 4-minute sweep since play test 3, 90 s before).
- **Spot the difference**: far more varied paintings (more scenes, things and kinds of difference) and the tight rings
  (done, 71ef0c4). **Built** (wave 2, 28 Dec 2026: `spotdiff.md`; on the shared level rule, its own level and row of stars gone).
- **Hide and seek**: everybody hides, 3 rounds, the pop-up fallback, never under the ✕ (done, d44a1c9); the hint
  ladder (its bush rustles → a giggle and the tail → it peeks and ducks back → a longer peek with a wave → it pops up)
  and the shared level rule, once a game (wave 2, 28 Dec 2026: `hide.md`).

**Order** (builders in their own worktrees, at most four at a time; each with its own smoke steps; then a fresh
adversarial review of the lot before the owner plays again):
1. Wave 1, side by side: (a) the table for games alone + the full-screen button + the mark lock + the shared signals
   and level rule (table.js, css, a new `src/dino/skill.js`); (b) feelings (emotes.js, fx, audio, connect four, the
   table's end); (c) "Who is it?" (a new game replacing shadow.js and fossil.js); (d) the jigsaw.
2. Wave 2, on top: copy the song; spot the difference's paintings; the hide-and-seek hint ladder; each game on the
   shared level rule.
3. Review, the full suite, push; the owner plays.
