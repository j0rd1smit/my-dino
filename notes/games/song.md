# Copy the song (#173)

**Status: a lab game, only at the games table in a test slot (`/?try=games`).** Code: `src/scenes/games/song.js`;
its rules are node tests: `tools/sim/song-table.test.mjs`; what needs a page (the stones on a real phone's board, the hand
drawn on the first stone): `tools/smoke-games-song.mjs` (`GAME=song node tools/smoke-games.mjs`, on a phone 844 × 390).
First version 28 Dec 2026; reworked the same day after the owner's play test 2 (`playtest-2.md` section G; the
brainstorms `pt2/emotions.md` §2 and `pt2/skill.md` §2.4 and §3.1).

## How it plays
- Played *together* (`turns: false`): he copies, the dinosaur at the table listens along, nods, and cheers. No loser.
- **Singing stones on the table: 3, 4, 6, 8 or 9** (his level, below; 3 since #189). Each has its own colour, note and picture (for
  colour-blind eyes too; no letters), low to high in rainbow order, one pentatonic scale over two octaves so no two
  clash: red heart G4, orange sun A4, yellow star C5, green leaf D5, teal drop E5, blue moon G5, purple flower A5, pink
  cloud C6, white diamond D6. Three are red, yellow and blue (far apart in colour and in pitch: G4, C5, G5); four are
  the park's stepping-stone colours (red, yellow, green, blue); six add orange and purple; eight teal and pink; nine the
  white one. The notes go through `sfx('note', { f })`.
- Layout: the grid that gives the biggest stones (at most 210 px): 3 in a gentle zig-zag row (a column on an upright
  phone), 4 in a gentle zig-zag row or 2 × 2, 6 in 3 × 2 or
  2 × 3, 8 in 4 × 2 or 2 × 4, 9 in 3 × 3; low notes on the left and the bottom row. On a phone (844 × 390) 9 stones are
  about 94 px, 8 about 100 px; on a tablet 9 are about 178 px. Checked ≥ 64 px and inside the board for every rung.
- **The dots** (owner: "visual feedback of how many items are in the sequence, how far along you are and which you
  pick"): the table's one shared row (`T.progress`), one dot a note of the tune. While the stones sing, each dot fills in
  the colour of its stone (he sees the length before his turn); at his turn they empty and the first breathes; each tap
  fills the next one in the colour of the stone he picked (right or wrong). The row grows a dot with each tune.
- **His turn, seen** (#235, owner, 1 Jan 2027): from the end of the tune until his copy is right or a note is wrong,
  **every stone breathes** (the gentle brightening of memory's cards and connect four's columns: `tick`, class
  `breathe`). All of them, never only the right one (that would give the answer away: the idle hint's glow is for that);
  a stone that is lit, glows, wiggles or dims shows that instead (CSS). None while the stones sing, after a wrong note
  ("listen!" and the replay) or while the dinosaur cheers. Checked in `tools/sim/song-table.test.mjs` ("his turn, seen").
- **The first tunes show how** (#195, the play-test-3 review G1: no "now you"): until he has copied two tunes (the coach's
  skill `song`, `save.learn.song`, as who is it's dig), his turn opens with the pointing hand tapping the first stone of
  the tune (at once, then 5, 8, 12, 16 s after the last show while he waits; `ui/coach.js` SKILLS). It goes when he taps
  a stone; each tune he copies counts once (`coach.done('song')`). After two it never comes again. (#191: when the song
  comes in a gift box later, the menu's one hand on its twinkling picture is this skill's too, `NEW_GAME_SKILL`: none
  once `song` is learned.)
- His turn: each tap lights and sings that stone. A right note: the dinosaur gives a small nod (`yes`, 0.4 s, new in
  emotes.js). Right all the way: a twinkle, a cheer or a hop, the stones echo his tune fast (0.22 s a note: "that was
  your song!"), and the stones play **the same tune with one note more**.
- **A wrong note** (owner: "not clear enough … the dino should shake its head excessively and then something to pull
  his attention to show here it comes again"; emotions.md 2a): the stone wobbles and dims; 0.1 s a soft comic
  `wahwah` (never a buzzer); 0.25 s `headshake` (three big swings, its own "no"); 1.45 s `listen` (eyes wide, a paw up
  or a nod, `ready`'s ding-ding) with a look at him and, 0.3 s later, at the first stone of the tune; the stones shimmer
  once low to high and the first one glows a moment longer; 2.4 s the tune again, 35 % slower (the first note 0.25 s
  later). The second miss of the same tune: `headshake2` (two swings), the replay at 2.0 s. The third: no head shake (it
  never escalates), a curious `tilt`, and the game ends kindly (the same party). Nothing is lost: same tune, same dots.
- **Before he has copied a tune in this game, while he is still learning the song, a wrong note is a try, not a miss**
  (#195: a first-timer who tapped around was out after three misses in about 20 s, 4 games in 6 with no tune copied):
  the same wah-wah, head shake (`headshake2` from the second), "listen!" and replay (each replay no slower than the
  second), never the kind ending. At most `TRIES` (8) of them; and none once he knows the song (`coach.learned('song')`):
  the review of the merge saw a rung too hard for a child who knows it go on with no end (11 head shakes in 94 s). A try
  is counted apart (`T.wrong('try')`): only for the random-tapping hit rate, never against his level (counted as errors,
  two tries held a learner two rungs down after six games: the second review). The kind ending comes after three wrong
  notes of one tune, tries and misses (`g.replays`): after the 8 tries the next miss ends it (8 head shakes and a tilt
  at most; counting only the misses made it 11, the third review); `g.tries` counts the tries, and the song's own mash
  sign counts them as answers. The kind ending never moves his level up and counts as three misses (`skill.adjust`):
  with only that one miss counted, a first-timer wrong at every note went up a rung in three games (the fourth review).
- While the tune plays (and in the first frame before it), a tap boops softly and **its stone glows softly** (a white
  ring that grows and fades, 0.55 s, on `::after` so it never takes a singing stone's light; #195, review G2: "a toddler
  tapping along thinks the stones are broken"): nothing that reads as wrong. The table counts it as "not his turn"
  (`T.busy`), which the song ignores as a random sign on its own (a keen child taps along).
- **The end** (owner: "as reward the dino does a dance on his music"; emotions.md 2b): after the table's cheer and hop
  (2.25 s) the dinosaur `groove`s while the stones play his whole last tune at 0.5 s a note, a bounce and a lean
  towards each stone as it sings (`a._beatT = 0`, `a._beatSide` from the stone's side of the board), then a run up all
  the stones. Only for a game he copied and did not tap at random (then only the run up); a kind ending gets the run up.
  The song keeps the friend's **wide column** (`wideFriend: true`): its feelings are half this game (the head shake,
  the listen, the dance), and on a phone the dinosaur's face then fills its column; 9 stones still fit.
- Idle on his turn (the table's 20 s): the stone he should tap next glows and wiggles; the dinosaur peeks at it (a hint
  for his signals). The table's sweep (2½ minutes untouched) puts the game away.
- A game is 3 tunes, about 30–60 s.

## His level: the shared rule (`src/dino/skill.js`; README "His level and signals")
- `skill` spec: 14 rungs since #189 (levels.md 3.4), `top: 13`, `LADDER` a list of objects `{ stones, first, gap,
  listen }`; the 3 tunes of a game are `first` long, +1, +2 (skill.md 3.1: when the stones go up, the tune gets one
  note shorter):

  | rung | stones | first tune | gap | | T | first ladder |
  | --- | --- | --- | --- | --- | --- | --- |
  | 0 | 3 | 2 | 0.62 s | | 12.2 s | new |
  | 1 | 4 | 2 | | | 12.6 s | 0 |
  | 2 | 4 | 3 | | | 15.3 s | 1 |
  | 3 | 6 | 2 | | | 14.4 s | 2 |
  | 4 | 6 | 3 | | | 17.7 s | 3 |
  | 5 | 8 | 3 | | | 20.1 s | 4 |
  | 6 | 8 | 4 | | | 24.0 s | 5 |
  | 7 | 9 | 4 | | | 25.5 s | 6 |
  | 8 | 9 | 5 | | | 29.7 s | 7 |
  | 9 | 9 | 6 | | | 33.9 s | new |
  | 10 | 9 | 7 | | | 38.1 s | new |
  | 11 | 9 | 7 | **0.5 s** | | 38.1 s | new |
  | 12 | 9 | 8 | 0.5 s | | 42.3 s | new |
  | 13 | 9 | 8 | 0.5 s | **listen only** | 55.8 s | new |

  A first-ladder record maps on (`LADDER_V` 2, `OLD_TO_NEW` { 1: [1 … 8] }): the same stones and tune as before.
  **Listen only**: the stones sing the tune unlit, the dinosaur looks at none of them, the dots fill in white, and
  after a wrong note neither the look nor the glow on the first stone comes; his own taps light as ever (the pitch alone
  tells which stone: for grown-ups). Before each new tune the stones run up once, low to high, each lit as it sings
  (0.2 s apart, then a 0.6 s rest; not before a replay): without it only perfect pitch could name the tune's first note
  (the review of #189 step 6). The fast rungs sing 0.5 s a note (replays still 35 % slower each). A tune missed three
  times (the kind end) counts as a struggle, so a player who fails there comes down a rung within two games.
- `T(rung)` = Σ over the 3 tunes of (1.5 + p·length) s, p = 0.85 / 0.9 / 1.1 / 1.3 / 1.4 s a note at 3 / 4 / 6 / 8 / 9
  stones, + 0.5 s listening only (his turns only: the tune playing is busy time, so the fast rungs' p is the same). `E`
  = 3 mistakes (a wrong note, which is a replay). `chance` = 1 / stones. At the floor's 3 stones a child who taps a
  stone a second at random on his turn stays on rung 0 and is paid seldom (node, 10 parks: 1 star in 30 games; none at
  4 stones).
- The game reports `T.right()` per right note, `T.wrong()` per wrong one, and `T.progress(done, len, { colors, frac })`
  with `frac` = tunes done ÷ 3 (leaving during the third tune after two copied = tired, skill.md). Its own level moves
  are gone; `save.games.song` keeps only `played` (games he finished: since #210 not one he left; an old `level` is dropped), the level is `save.games.lv.song`.
- A game of random fast taps (the node check copies the first tune, then taps a random stone every 0.2 s of game time)
  is flagged by the table (taps while the tune plays and too fast to look): the party plays, no star, never a level up.
  **Played well** (#214, `WELL_AFTER`): a tune copied, then at least half his notes right; no tune copied (the kind end)
  pays no star. #214 asked for "one or more rounds copied"; that alone would pay a random tapper in about 44 % of games
  (a first tune of 2 in 4 stones comes by luck within the 8 tries), so the rule adds what luck cannot keep up: half his
  notes right after that first tune (a child who copied one and plays on carefully is paid; the review of #214 kept it). A slow random tapper (a stone every 1.5–2.5 s: not flagged) copies a first tune by luck in about 44 % of
  games (18 % once the song is learned) and then hits about one note in four: about 4 % of games paid, none moved up
  (`tools/sim/level-rule.test.mjs`). Only his notes after the first copied tune count: 8 tries while learning, then one
  wrong note in each later tune, is 7 of 9, played well (with the tries it would be 9 of 19). The idle nudge always counts
  here (`skill.pause` 2.4–2.9 s: the nudge's wait is no pause, #216): a wrong stone after it does not drop it. Both
  checked in `tools/sim/song-table.test.mjs` (13; the tests' review of #216, A4, A6).
  A clean game levels up. A mash from the very start ends kindly after its 8 tries and one miss (counted as three).

## Shared files touched (small, delimited)
- `table.js` `progress(done, total, opts)`: optional `colors` and `frac` (README "His level and signals").
- `css/style.css` `.gprog > i.on`: `background: var(--c, #ffd53d)` (a ring's own colour).
- `engine/audio.js` `note`: an optional `o.f` frequency (the park's stones keep `n` 0 … 5).
- `dino/emotes.js`: `yes` (a 0.4 s nod).
- `ui/coach.js` SKILLS and `engine/save.js` SKILL_IDS: `song` (#195; append only: the transfer link carries the counts in
  that order).

## Not done (yet)
- The review's other ideas for a first-timer (G1): a tune made one note shorter after two misses; the friend tapping
  along with him. And G2's "shh, listen" ear tilt from the friend when he taps while it sings. The top for an adult (G3:
  an open-ended tune, a faster tempo) is the levels work (#189).
- The dinosaur modelling slowing down after random taps (skill.md 2.3: a mash during the tune makes it cover its ears).
- No rhythm: every note is the same length. Not a park game on his own stepping stones.
- The lean direction of `groove` was not checked by eye on every species (it follows the stone's side of the board).

## What to look at in the play test
- Is the wrong-note beat (2.4 s) clear now, and not too long? Does the head shake read on a phone, where the head turns
  partly out of its column?
- Do the coloured dots help him see "how long" and "which I picked"? On a phone they are small (about 22 px).
- The stone count going up (4 → 6 at rung 3): does he cope with more stones and a shorter tune at once? Are 3 stones at
  the floor obvious enough to win at once (#189)?
- The end dance: long enough, too long (the menu comes about 8–10 s after his last note)?
- Are the pictures in the stones helpful or distracting? Are orange/red and teal/blue/green distinct enough for him?
