# Hide and seek (#176): the lab's first version

**Status (29 Dec 2026): a lab game, only at the games table in a test slot (`/?try=games`); reworked after the owner's
play test 3 (#190: he is the seeker, nobody counts, everybody hides, a strip of faces at the top).** The spike re-runs
with `tools/hide-spike.mjs` (screenshots and every measurement). Code: `src/scenes/games/hide.js` (the plugin and the game:
its phases, the hiders, his taps, the hints, the row, leaving) and `src/scenes/games/hide-spots.js` (the spots, the
props, the measuring and the placement rule: `parkSpots`, `boxSpot`, `inView`, `xRect`, `stripRect`, `covered`, `measure`,
`headShows`, `placeBehind`, `gatherSpots`, …; split out for #181, re-exported by hide.js, which the tests import).
Tests: `tools/sim/hide.test.mjs` (the rules in node on 8 parks, pixels drawn in software by `tools/sim/lib-hide.mjs`;
every check fails on a mutant of its rule, 10 seeds green) and `tools/smoke-games-hide.mjs` (only what needs a real
page: the strip's layout, a real mouse click, the peek on the GPU, the ✕).

## How it plays
- The games table has a picture of a big bush with a tail sticking out and a dinosaur peeking over it. A tap closes the
  table; the park plays the game in a mode of its own (`'hide'`): only the red ✕ shows; wishes, presents, visitors, the
  dinosaurs' own games, squabbles, weather wait (every one of them waits for mode `'play'`).
- The camera jumps to the park's own overview at once (no glide from the table's close-up: the spots are chosen for this view).
- The hide-and-seek props grow out of the ground (a little bounce). Everybody comes to the front in a row (centred, its
  gaps shrunk to fit inside the fence: four grown-ups reached past it) and giggles. **He is the seeker** (owner's play
  test 3: one staying behind to count felt wrong): the screen goes dark and a voice counts one … five (the number clips)
  in the dark. **Everybody hides**, the one he played with too, every round.
- **The dark** (owner: "the hiding is heard, not seen"): the screen fades to 94 % dark for 4.4 s; he hears feet
  running off (soft thumps), then a rustle and a flutter per hider, and a giggle. Behind the dark each hider finds its
  spot (the measuring below, one hider a frame, the biggest first: it needs the big covers) and lies down there.
- Light back: a twinkle ("ready or not!"). The hiders are gone; a bit of each sticks out.
- **The strip at the top** (owner's play test 3: "no idea how many rounds or who is left"): three dots for the rounds
  (this one a ring, done ones filled) and a round face for every hider, grey until found, then in colour with a pop.
  No touch (pointer-events none), clear of the ✕ and the full-screen button. **Nobody hides under it**: a spot whose
  foot or top would be under it is not used, nor a place where more than a tenth of what shows of the hider (its own
  pixels, measured with the strip as a mask: `measure(…, mask)`) is under it, or where its head comes up under it at
  the peek (`stripRect`: its own rectangle in a page, its CSS sizes in node; the review found a peeking grown T. rex's
  head 84–97 % under the faces on a 667 × 375 phone; the re-review a box a quarter under it that showed mostly there).
  The peek is measured as it plays (`_peekUnderX`): its head turned up to him and the long peek's wave or nod, over a
  whole swing. Every box of a dinosaur is measured as it is posed now (`bodyBox`): three.js keeps a skinned mesh's box
  from the first time it is measured, whatever the pose was then, so until the review of #190 (30 Dec 2026) every
  "under the ✕" check of a hider, the game's and the node tests' alike, measured a stale box that only its eyes and
  outfit moved.
  Four grown-ups on a phone then find fewer covers and some show more than his rung asks (the easy side).
- **Nobody gets stuck** (owner's play test 3: "stuck behind rocks"): one walking or running somewhere that has not come
  0.25 m nearer in 1.5 s hops there with a puff and does what it was going to do (`_unstick`; an emote that holds it
  still on purpose is not being stuck; it stops dead where it lands, no slide).
- **A whole hand finds one at most** (#183): fingers landing within 150 ms of each other (as at the games table) are a
  palm; the first finger counts, the others answer with a soft boop and find nobody, no wrong spot (heard on the window
  before the game hands the finger to `tap()`; each finger used to be a tap and find its hider).
- **His taps** (every tap answers): on a hider's visible bit, or anywhere on the picture of the spot it is behind:
  **found** — it stands up with a hop and a chirp ("boo!"), stars and sparkles, a giggle, then runs home to its place in
  the row; its face in the strip lights up. **The first one found helps him look** (the helper): it looks where he taps,
  says "ooh" at each later find, and takes the counter's old part in the hint ladder below.
  **On one he found already** (a double tap on a find, or one walking home): it is glad (a happy chirp); it is no wrong
  spot and changes nothing (review: a double tap counted as a wrong spot). On a spot with nobody: it wiggles (a prop rocks; the scenery cannot move, so leaves puff out), butterflies or a little
  bird (a tweet and notes) come out, and **the hider nearest to that spot giggles and lifts its tail** (a "warmer",
  pt2/emotions.md 3; it used to be one at random). On the grass: a small ripple, the helper looks there, and the nearest
  hider lifts its tail too (its giggle at most every 1.5 s). A raised tail comes down while it peeks (its peek was
  measured under the ✕ with the tail down: #210).
- **Stuck: the hint ladder** (owner's play test 2: "a graceful fallback in case he cannot find one, e.g. some hints,
  peeking out or something"; pt2/emotions.md 3; wave 2, 28 Dec 2026). Aimed at **the hardest-hidden one** (the smallest
  share showing; it stays the one until found) **of those whose peek he can see** (any else: the fourth review found a
  triceratops behind a fern whose head never came over it, and the hints went on it while the others waited; a peek he
  cannot see is not counted as a hint), timed from the last find, each step louder than the one before, no words:
  | step | at (rung 1; plus the rung's `hint`, the ladder below) | the hider | the helper (the first one found) |
  | --- | --- | --- | --- |
  | rustle | 8 s | its cover wiggles (a prop rocks; scenery puffs leaves), shh-shh-shh | looks there |
  | giggle | 15 s | a giggle, its tail goes up over the cover and wags (2.5 s) | turns to it and sniffs (no step: below) |
  | peek | 22 s | its head comes up over the cover, looks at him with wide smiling eyes, "peekaboo", and ducks back with a giggle; the cover wiggles (`peekout`, 1.8 s) | |
  | long peek | 30 s | the same, longer, with a wave (a head bob for the four-legged) and a sparkle over its head (`peekwave`, 3 s) | walks to beside its cover, on a side where it stands in front of no hidden one (`_blocks`, checked where its walk really ends: inside the fence), and sniffs at it; no such side: it sniffs where it is |
  | pops up | 38 s | it stands up, "boo!", and runs home: found, helped | |
  Rung 3: 17, 24, 31, 39, 47 s. Then the ladder starts again for the next one. **His first game in his park** (#191, the
  first-game lesson; `this.teach`: not in the lab, `rec.rounds` 0, `gHide` not learned (a park moved by the link carries
  `learn` but not its games' records)): in round 1 the ladder starts lower, `LESSON_LADDER`
  2 and 4 s (the rustle, then the giggle and the tail), aimed at the hider that shows most of those a tap can find (one
  standing in front of another takes its taps); 8 s after the last find (`TEACH_AT`) the coach's hand (skill `gHide`, mode
  `hide`) taps the bit of it that shows (`_bit`: of its hit spheres the one farthest out of its cover's picture, else its
  cover half way up, always a point where `tap` would find it: `_finds`), again while he looks, until he finds one or the
  peeks start (they are the ladder's own hints and count, as ever). Round 2 and every later game: the ladder as above.
  The lesson counts each finished game (`_end`; a game he leaves does not), learned after two; the hand and the early
  rustle and giggle are never hints, but a game in which he found the hider the hand showed (`h.taught`, set when it
  shows) holds his level (`S.shown` → `noUp`: it showed him the answer; `notes/games/pt3/release.md`, "Section 3 as
  built"). While the ✕ is not learned it breathes during the game. Checked: `tools/sim/hide-lesson.test.mjs`. The counter's sniff walk of the first
  version is the giggle's sniff and the long peek's walk (not a ladder of its own beside this one). **A step straight
  towards the hider** (emotions.md's sketch, and the first version) **put the counter in front of it**: measured every
  frame of the peek that followed, a tenth of its head showed with the counter there and nearly half without.
  "In front of" counts the room above a hider for its peek: as high as its peek was measured to reach where it lies
  (`_peekFit` keeps the top of its box over the whole swing, `peek.y1`; #210: the old guess, 0.3 of its height over the
  crouched box, kept 2.16 m free above a grown brachiosaurus whose peek reaches 2.64 m; the swing's sampled boxes miss up
  to 7 cm of its top, so the room is 5% more: `_peekRoom`; node part 12 checks every frame, and that the room is no more
  than 1.15 of the real top: it was 1.03–1.07). No node check tells this from the old guess (0.3 of its height over its
  box): going back to the guess changes no check's outcome on the whole file (#210's review, a mutant survived).
  With no free side (all four would stand in front of a hider still hidden: `sniffBlocked`) it sniffs where it stands,
  as it stands, its head turned to the hider (#210: turned round, a grown brachiosaurus took 0.08 more of another's
  share). **The found ones' row** at the front lies low where it would stand in front of a hider still hidden: one found,
  once it has set off home (`h.left`) and stands still (in the row, or the helper where its walk ends), lies down while
  `_blocks` (the helper's rule, with its standing height) says it would hide one, and gets up once that one is found
  (#212: a T-rex standing in the row hid the last hider whole, 0.19 of it showing before; a brachiosaurus took 0.1 of a
  stegosaurus's 0.2; 2 of 32 node parks, both caught by the rule, which also lays down about a fifth of the finds that
  would have done no harm). Never during its "boo!" at its hiding place: the first version asked the rule there too, and
  a found brachiosaurus lay flat behind its cover all through its hop (4 of 30 finds in a review's probe), the find's
  answer to his tap a second late. While it walks the rule is not asked, and where a walk ends it is asked at once, not
  half a second later. Node part 6: after each find every hider still hidden keeps at least 0.6 of what showed (six
  parks, the worst 0.88); none lies during its boo (its pose, in the second after the find); with every found one's
  decision made afresh that frame, each at rest lies (its pose) exactly when `_blocks` says so (none laid down for
  nothing, none left down once that one is found); at most 0.6 of the finds lie (6 of 15). The ✕, the idle or the time
  ending the game while a found one says "boo!" at its cover or runs home: it walks in as one that came out (`cameOut`,
  room looked for), not as the row, and stops running home (part 10).
  Found in the second before the helper sets off: it does not go (it would sniff an empty cover).
  A hider with no cover at all (a park with no spot, never seen) lies in plain sight and its rustle is only the
  helper's look; a cover still wiggling when night ends the game gets its own size and lean back.
- **The peek really shows** (owner: "a peek must lift the head over the cover"): behind the dark, at the place it lies, the
  hider is also posed at the top of its peek and measured (`headShows`: the dinosaur's own pixels in a circle round its
  head, not behind anything, against those it has there alone; at least 35 %, and a place counts as one whose peek
  shows only from 45 %, `PEEK_SURE`). Its crouch at the top of the peek is the
  least of 0.45, 0.25, 0 that shows half of the head (a crouch that shows enough before one that shows a little more of
  it but not enough) (a margin: in the real peek the head turns to the camera and a
  little less shows; a fit at 0.39 measured 0.33 live on a phone, in the full suite of 29 Dec 2026) (`h.peek.top`, played through `a.peekTop` in emotes.js); a place where the
  risen hider would reach under the ✕ or the full-screen button is not used; one where even standing does not show the
  head is used only when no other place is about as good. (In the first runs every hider's head showed at 0.45; a
  grown-up's lying head was hidden, k 0, and at the top of the peek k 0.5–1.)
- **All found**: once they are all home, everyone cheers (hops, confetti, a music-box twinkle), and **everybody hides
  again**, with new spots. **Three rounds make a game** (owner's play test 2: "it seems to go
  on forever"): after the third, a bigger party and everyone goes back to playing. Five minutes in all also ends it kindly.
- **Leaving**: the red ✕, or 2½ minutes without a tap: whoever is still hidden stands up, waves and giggles, the ones
  already home wave, and after about 2 s everything is as before (the dinosaurs free and walking back inside the fence, the props gone,
  mode `'play'`). Night ends it at once. One that hid outside the fence first walks back in, still the game's,
  and the game lets go once they are there (after the longest walk at its own pace, a boo-boo's slower one too (0.62,
  `Actor._move`; #210's second review), and 1.5 s, 5 to 10 s: `_walkIn`; #210: one 5.8 m out
  let go at 5 s, still walking beside another, and they shoved apart; #183: let go far out, the fence slid it in at up to
  18 times walking speed). Its walk ends on the line it would come back in to once let go (`Actor.inside`, comeBackIn's:
  its body's width and a step inside the fence; it arrives within 0.1 m of it, comeBackIn walks on only above 0.3: #210,
  before it walked to just inside the fence, stopped, and walked on again when let go; node part 10),
  at a bit with room round it (`_roomy`: 24 tries along the fence, 0.4 m apart, and with none free the one with most room of all
  it tried (the first only when that is the roomiest); #210, a node park had two walk to spots 0.15 m apart; checking the spot really walked to: two walked to the same bit and, let go,
  shoved apart at 3½ times walking speed; the node tests on one park, and the review of #190 that the first fix checked
  a spot on the line 2.5 m out that nobody walked to). Room is looked for only for one that must walk in, beside its spot
  along the fence; one already standing where it may (the row at the front after a ✕ while they count) stays put: the
  personal-space circles are wider than the row's gaps, and two of three walked 0.4–1.6 m aside (node part 13; with four
  grown-ups on an upright screen, measured against comeBackIn's line, the outer two walked, one 1.8 m aside: #210's
  review). Let go, one of the row that near the fence steps in once on its own (comeBackIn). One that came out from its
  cover at the end is no row: standing where it may but outside the line it comes back in to, it walks in with room
  looked for (`cameOut`; #210's review: two hidden just inside the fence were left to comeBackIn and shoved apart at 3
  times walking speed; `leave()` marks them found first, so the first fix, "placed and not found", never held: node part 10's
  sixth row).

## His level: the shared rule (wave 2, 28 Dec 2026)
**Everybody hides, every round** (owner's play test 2: "sometimes not all dinos hide, that feels strange"; since play
test 3 the one he played with too). His rung sets how much of a hider shows, how many spots a round wants, how long the
hint ladder waits and, at the top, whether they hide in the back of the place too. The longer ladder (#189 step 6,
`hide-spots.js` RUNGS; `notes/games/pt3/levels.md` 3.5), with each rung's T and E a hider:
| rung | share showing | spots (props at most) | first hint | back | T s | E | first ladder |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 0.30 (half a body) | 10 (6) | 6 s | | 10 | 2 | new |
| 1 | 0.22 | 10 (6) | 8 s | | 10 | 2 | 0 |
| 2 | 0.18 | 10 (6) | 11 s | | 14 | 2.5 | 1 |
| 3 | 0.14 | 10 (6) | 14 s | | 18 | 3 | 2 |
| 4 | 0.14 | **12 (8)** | 14 s | | 20 | 3.25 | new |
| 5 | 0.11 | 12 (8) | 17 s | | 22 | 3.5 | 3 |
| 6 | 0.09 | 12 (8) | 20 s | | 26 | 4 | 4 |
| 7 | 0.09 | 12 (8) | **30 s** | | 28 | 4.25 | new |
| 8 | 0.07 | 12 (8) | 30 s | | 30 | 4.5 | new |
| 9 | 0.07 | **14 (8)** | 30 s | | 32 | 4.75 | new |
| 10 | 0.05 (a tail tip, a crest) | 14 (8) | 30 s | | 34 | 5 | new |
| 11 | 0.05 | 14 (8) | **45 s** | **yes** | 36 | 5.25 | new |

- The hint ladder: rung 1's 8, 15, 22, 30, 38 s plus the rung's `hint` (−2 at the floor, 3 s a rung up to 6, 22 from 7,
  37 at the top). Its lesson round keeps `LESSON_LADDER`.
- Spots: the place's real ones first, then props. The picture has room for about nine across (`crowds`), and one
  placing finds 3 to 6 props, so a rung that wants more than 10 keeps the best of 3 placings, props further back than
  3.4 m behind the fence allowed only when the front has no room left. In the lab's valley that is one spot more a
  round (7.9 → 8.7), not the two to four the table names: the place has no more room; in the five places of a full
  park (the scenario `everything`, seed 3) rung 4 adds 0.4 (the beach) to 2.5 (the desert). Rung 9's 14 differs from 12
  only where a place has more real spots (the desert: 7.0 props at rung 4, 7.8 at 10).
- The back of the place (rung 11): scenery up to 7 m behind the fence counts (4.5 below), props up to 5.4 m. In a full
  park it adds a bush or a rock behind in the valley, the snow and the jungle (none on the beach or in the desert).
- T and E keep each rung as hard as the first ladder's rung it came from (`HARD` in `hide.js`: 10 + 4 h, 2 + h/2, h the
  first ladder's rung, a new rung between two as far between, the new floor as the old floor: no stricter for an easier
  game).
- A record of the first ladder (no `v`) maps through `OLD_TO_NEW` [1, 2, 3, 5, 6] (`skill.js` clean); one never
  played (`n` 0) at the old floor starts on the new floor. Its own record's `level` (from before the shared rule: a
  first-ladder rung, 0–4) maps through the same table on the first open, read only once he has played a game
  (`rounds` > 0: a new player's record says level 0 too) and starts on rung 0 otherwise.

The first round of a game plays a rung easier (a warm-up). Hide and seek is a park game, not a table game, so it uses
`src/dino/skill.js` itself (`HideSeek.begin`: `pick`; `_end`: `adapt`; both with `SPEC`), with the same record as the
table's games alone (`save.games.lv.hide`; an old save's `save.games.hide.level` is where he starts). **His level moves
once a game** (three rounds), never per round, from the game's own signals (skill.md 2.4):
- `t` the active seconds seeking (a gap without a tap counts at most 15 s), against T_HIDER(rung) s a hider (the table
  above; the warm-up round ×0.8); `err` the wrong spots tapped, against E_HIDER(rung) a hider; `right` the hiders he
  found himself.
- `hints`: **only the two peeks count** (a peek, a long peek; a hider that popped up had both: it counts two). The rustle
  and the giggle are small nudges that come before T at every rung; counted, nearly no game could move him up. Any peek in
  a game: it cannot move him up (the shared rule). `pops` the hiders that popped up (logged).
- `noUp` (elimination, skill.md 2.4): a hider found after he had tapped 70 % of the round's spots is real play (a
  three-year-old searching one by one) but says nothing about seeing a tail: the game cannot move him up (`skill.js`
  `score`, one line).
- Random: the shared rule's `randomTapping` (rate, precision at chance — chance is the hiders over the spots —, taps while
  not seeking, a fast first tap after the light), or this game's own: most taps on the bare grass in a fast burst (> 6
  in 3 s, > 60 % of the taps). Random never moves him up.
- Why it ended: `'finished'` (three rounds), `'x'`, `'sweep'` (2½ minutes without a tap; a minute until play test 3), `'long'` (five minutes in all: since the check of the games after #238, the round the time runs out in is the last, the ones still hidden pop up one after another as helped finds (`pops`), and the big party plays before the park; still `'long'`, not done, also when it was round 3: `_timeUp`. A round begun as the time ran out (its count or dark) gets `MIN_SEEK` 15 s of search first; the time run out in a round's party, or within `NEXT_T` of it (the next round would start after the five minutes), plays the big party with no next round (`_allFound`). His level reads the round of the time up (`upAt`) and the ones found that are not its pops (`upPop`: one he finds himself during the pops counts), and `Eso` the effort then: the review of 21cdacc, where the pops had turned a struggle into 'tired' with a cap),
  `'night'`. How (`skill.js` `ending`, #216, `pt2/skill.md` 2.5): the sweep and the night are "called away" (nothing
  moves; until 30 Dec 2026 a sweep after a hint read as too hard); struggling just before (a peek with no find after
  it, a burst of wrong spots after a find, or no find for 30 s, in the last 30 s of active time) makes a leave
  "too hard" (−0.7), and so does giving up on a wrong spot (the ✕ within 10 s of it, no find since) past the first 10 s
  when not doing well or for the second game in a row today at that rung (`skill.js` gaveUp, tooHard). A search is
  wrong spots, so both count against what the game expects, E_HIDER(rung) empty covers a hider (the table above; the review of
  537a271 and of 858cfa6): stuck is the empty covers since his last find, in the last 30 s, three or more beyond one
  hider's (`struggling(…, per)`: a burst after a find; a pop-up is no find of his); not doing well is more wrong spots
  than it expects for the hiders found so far, popped up ones too, and the one he seeks (`sig.Eso`: `S.Ef` plus
  `E_HIDER(rungNow)` while one is hidden).
  Before, a child with an empty cover before each find read struggling and too hard. The five-minute cap is no leave of
  his: it never carries the quit sign (`skill.js` quitSign: the ✕ only; else two capped games, each with a wrong spot
  near the end, moved a child doing well down). Left
  early (within 10 s, or fewer than two taps that count) or bored says nothing. Peeks shown while he taps (under 15 s since his
  last tap) count; peeks from an untouched stretch (15 s or more) count only once he searches again (a find, a wrong spot, the
  grass; a tap on one found already is no search): the ✕ after such a stretch, or the last one popping up and ending the
  game while he is away, counts none of them (the reviews of #216, B2, P3, P6).
- **Played well** (#214, `hide.js` `well`): at least half the hiders found himself (not popped up) at 4 taps a find at
  most (a tap on one found already makes it glad: no search, not counted; the review of #214, B4). Below it: never up, and `sig.star` false. Hide and seek pays no star yet (below), so today it only holds the level;
  the pop-ups are not "the friend's step" (#211 1c), but a game where one popped up never moves him up (`noUp`, as the
  friend's step: its peeks may have been hidden behind a fern, so no hint held it; one moved him up a whole rung, the
  pre-push review of #216, P8); down still when he struggled. An owner question (the coordinator's report, 30 Dec 2026).
- The last game's signals: `game.table.lastSig` (and `HideSeek.lastSig`), as for the table's games.
A little one far away shows more than that (see "never fewer pixels" below).

## The spike: spots and how much shows (owner: "it stands or falls with how the hiding looks and the number of spots")

### What can hide a dinosaur
- **The scenery** (`world.occluders`): bushes, rocks, ferns, big leaves (jungle), tree ferns. Not palms or conifers:
  a trunk is thin and a conifer's lowest branches start at about 0.3 of its height (1–2 m), so a dinosaur behind one
  shows its legs and body. Only what is in the picture (not under the ✕, not off an edge), not more than 4.5 m behind
  the fence (further back a lying baby is a few pixels), and not itself hidden behind a tree (`world.blocked`). In every
  place the scenery gives only **2–4** such spots in a tablet's view (about 7 on a phone, which sees more of the back).
- **Decorations and big toys** he put out (`Decor.list`, the trampoline, sandpit, seesaw, ball pit, big ball, pins, hoop):
  any that stands 0.55 m or more (their bounding box). The lab's scenario park has none; not measured yet in a real park.
  (The tent is 1.08 m tall and 0.8 m wide: a baby fits; the leaf pile is lower.)
- **Hide-and-seek-only props** (only while the game runs, in the place's own colours, built from the scenery's own
  pieces in `world/props.js`): a **big bush** (1.4 m), **boulders** (1.45 m), **tall grass** (1.3 m) and a **hollow log**
  (0.86 m, its ends open). They fill up to 10 spots (at least 3, at most 6 props), behind the paddock and at its sides,
  spread out, never in the middle at the front (where they count and come back to), and never so close behind another
  spot that its hider would lie in the way.

**Spots per place** (tablet 1180 × 820, the spike's run): valley 4 real + 4 props, beach 4 + 5, snow 3 + 6, desert 2 + 6,
jungle 3 + 6, island 4 + 4 → **8–9 spots** everywhere. Phone (844 × 390), valley: 7 real + 3 props = 10. (The prop
placement has a little chance in it, so a round may get one more or one fewer.) Screenshots with the spots numbered (blue: the place's own, pink: props):
`spots-<place>-tablet.png`, `spots-valley-phone.png`.

### The placement rule
1. **Lie down** (the sleep pose, `pose.crouch = 1`, eyes open). Standing behind a spot, a grown-up showed 0.5–0.9 of
   itself; lying in the middle behind it 0.06–0.4 — and a baby standing or lying in the middle was often entirely hidden
   (0 – unfair at three).
2. **Right behind the spot as the camera sees it**: along the flat line from the camera through the spot, its foot's
   radius + the dinosaur's half depth + 0.1 m further.
3. **Turned sideways** (its length across the view), facing left or right at random.
4. **Slide along its own length** until about the wanted share shows: 9 steps from its tail out on one side to its head
   out on the other (the spot's half-width + half its length each way), then 4 halvings between the two steps where the
   share crosses the aim. So a tail, a head, horns or a sail sticks out; a long neck over a bush is a feature.
5. **Never fewer pixels than 0.05 % of the screen** (about 22 × 22 px on a tablet), counted inside the picture less its
   outer 3 % each side (`INNER`: a sliver at the edge comes and goes with the camera's sway; #210's review: placed again
   after a turn, six of nine hiders went back behind the same cover and stayed a sliver): a baby far away shows a bigger share
   (up to 0.6) rather than a few pixels. A spot that cannot get between 0.04 and 0.45 (or that larger share) is not used
   for that dinosaur; the game tries the 6 spots that suit its size best (a little one prefers near ones) and takes the
   one closest to the aim.
- **Measured**: the dinosaur drawn white, everything else black (then everything else away) into a 256-px-wide target,
  pixels counted (`measure()`). "Everything else" is what the eye cannot see through (`seeThrough`, shared with the node
  tests' software pixels): at least three quarters opaque, drawn with depth, not a glow. It was 0.95 until the owner's
  play test of 31 Dec 2026, and the rainbow decoration's bands (0.9, nearly 7 m wide, 3.2 m behind the back fence) were
  glass: on rung 0 a dinosaur behind a bush beyond the fence lay all but hidden behind them (3 px) while the game
  measured a third of it showing (`hide.test.mjs` part 16). The weather's own rainbow does not come out while hide and
  seek is on (it would stand there 14 s). Share = visible / visible-when-alone, both **where it lies now** (until 29 Dec every
  slide was divided by its size at the first one: a brachiosaurus slid along showed up to 1.4 × the measured share).
  About 7 ms a draw in software WebGL; a hider costs about 15 draws, done behind the dark. Its peek is tried at each
  spot that could win (`_peekFit`: up to 3 heights, each a swing of 16 posed boxes, `bodyBox`, ~0.4 ms each): 18–93
  boxes, 7–39 ms a placing. **Accepted while he seeks** (#210 item 8): a hider placed again after the screen turned
  (`_resized`) is placed in one frame, one hider a frame, twice at most each: a stutter of that frame right after a turn,
  when the picture jumps anyway; spreading it over frames would leave the hider in sight or under the ✕ meanwhile.
- **What does not count as cover** (found by the node tests on ten seeds, 29 Dec 2026): the park's passing creatures
  (`Sights.movers()`: a turtle crawling in front when a hider was placed left it showing half as much later); the ones
  still waiting in the row (hidden for the length of the one call that places a hider, so never drawn so). It is placed
  **on the ground** (the giggle's hop before the dark is cleared first: measured a hop high, it showed about 0.6 of
  that), and once everybody is placed each one is measured again: one a later hider lies in front of, showing less
  than 0.75 of its share, is placed again (a few a round at most: `_recheck`). Other dinosaurs do count as cover, so one
  placed behind a hider that is then placed again shows more (#210, a node park: a T. rex at 0.17 showed 0.22 once the
  brachiosaurus in front had moved): showing more than 1.25 of its share, it keeps its place when that is still within
  0.06 of what his rung asks, or when this round's re-placements (one per hider) are used up, and its record becomes what
  shows (the helper helps the hardest one by that record); far more, it is placed again. Lost after a turn (below) comes
  first: one under the ✕ that shows more is placed again all the same (#210's review: it kept its place, and a tap on its
  tail would have hit the ✕).

### Measurements (valley, tablet: the 16 species, baby and grown-up, in each of the 8 spots)
Median share that shows; "ok" = the rule found a placement between 0.04 and 0.45 (or the pixel minimum).
valley: 8 spots (4 real: bush, bush, rock, fern; props: bush, log, boulders, grass)
| spot | stage | n | standing, centred | lying, centred | the rule (level 0, aim 0.20) | ok | the rule (level 2, aim 0.12) | ok |
|---|---|---|---|---|---|---|---|---|
| bush | baby | 32 | 0.03 | 0.00 | 0.44 | 94 % | 0.44 | 94 % |
| bush | grown-up | 32 | 0.52 | 0.26 | 0.20 | 100 % | 0.16 | 100 % |
| rock | baby | 16 | 0.17 | 0.00 | 0.52 | 94 % | 0.52 | 94 % |
| rock | grown-up | 16 | 0.63 | 0.39 | 0.20 | 100 % | 0.20 | 100 % |
| fern | baby | 16 | 0.94 | 0.81 | 0.45 | 94 % | 0.45 | 94 % |
| fern | grown-up | 16 | 0.81 | 0.69 | 0.20 | 100 % | 0.13 | 100 % |
| prop bush | baby | 16 | 0.21 | 0.00 | 0.23 | 100 % | 0.23 | 100 % |
| prop bush | grown-up | 16 | 0.84 | 0.28 | 0.20 | 100 % | 0.12 | 100 % |
| prop log | baby | 16 | 0.34 | 0.00 | 0.25 | 100 % | 0.25 | 100 % |
| prop log | grown-up | 16 | 0.91 | 0.40 | 0.33 | 81 % | 0.33 | 81 % |
| prop boulders | baby | 16 | 0.00 | 0.00 | 0.36 | 94 % | 0.36 | 94 % |
| prop boulders | grown-up | 16 | 0.49 | 0.06 | 0.20 | 100 % | 0.13 | 100 % |
| prop grass | baby | 16 | 0.37 | 0.04 | 0.35 | 100 % | 0.35 | 100 % |

| species | baby: spots ok (L0) | grown-up: spots ok (L0) | baby median share | grown-up median share |
|---|---|---|---|---|
| trex | 8/8 | 7/8 | 0.27 | 0.21 |
| triceratops | 8/8 | 7/8 | 0.33 | 0.20 |
| stegosaurus | 8/8 | 6/8 | 0.34 | 0.20 |
| brachiosaurus | 8/8 | 8/8 | 0.20 | 0.32 |
| ankylosaurus | 8/8 | 8/8 | 0.53 | 0.20 |
| parasaurolophus | 8/8 | 8/8 | 0.44 | 0.20 |
| velociraptor | 3/8 | 8/8 | 0.59 | 0.21 |
| spinosaurus | 8/8 | 7/8 | 0.29 | 0.21 |
| pachycephalosaurus | 8/8 | 8/8 | 0.59 | 0.20 |
| iguanodon | 8/8 | 8/8 | 0.28 | 0.21 |
| allosaurus | 8/8 | 8/8 | 0.35 | 0.20 |
| styracosaurus | 8/8 | 8/8 | 0.39 | 0.21 |
| diplodocus | 8/8 | 8/8 | 0.30 | 0.20 |
| corythosaurus | 8/8 | 8/8 | 0.42 | 0.20 |
| dilophosaurus | 8/8 | 8/8 | 0.56 | 0.20 |
| therizinosaurus | 8/8 | 8/8 | 0.44 | 0.20 |

**Phone** (844 × 390, its camera looks down more steeply, about 36° against 18°): low or see-through spots hide less.
valley: 10 spots (7 real: rock, bush, fern, fern, bush, rock, fern; props: boulders, grass, log)
| spot | stage | n | standing, centred | lying, centred | the rule (level 0, aim 0.20) | ok | the rule (level 2, aim 0.12) | ok |
|---|---|---|---|---|---|---|---|---|
| rock | baby | 32 | 0.09 | 0.00 | 0.52 | 81 % | 0.52 | 81 % |
| rock | grown-up | 32 | 0.70 | 0.37 | 0.20 | 100 % | 0.16 | 100 % |
| bush | baby | 32 | 0.09 | 0.00 | 0.57 | 78 % | 0.57 | 78 % |
| bush | grown-up | 32 | 0.64 | 0.24 | 0.26 | 88 % | 0.26 | 88 % |
| fern | baby | 48 | 0.94 | 0.80 | 0.53 | 35 % | 0.53 | 35 % |
| fern | grown-up | 48 | 0.79 | 0.80 | 0.20 | 52 % | 0.15 | 52 % |
| prop boulders | baby | 16 | 0.06 | 0.00 | 0.33 | 94 % | 0.33 | 94 % |
| prop boulders | grown-up | 16 | 0.73 | 0.21 | 0.21 | 94 % | 0.21 | 94 % |
| prop grass | baby | 16 | 0.60 | 0.19 | 0.47 | 81 % | 0.47 | 81 % |
| prop grass | grown-up | 16 | 0.94 | 0.75 | 0.75 | 6 % | 0.75 | 6 % |
| prop log | baby | 16 | 0.56 | 0.08 | 0.32 | 94 % | 0.32 | 94 % |

**The other places** (tablet, 6 species × baby and grown-up × every spot): grown-ups ok in 85–100 % of the spots (beach 89,
snow 100, desert 98, jungle 94, island 85), babies 74–89 %. Valley: tablet 96 % / 96 %, phone 65 % / 69 % (the game
picks among the spots that work, so a hider always finds one; the phone just has fewer good ones for a big hider).

**What it shows** (screenshots `hidden-<place>-<species>-<baby|grown>-<tablet|phone>.png`: three of the same kind
hidden at once by the level-0 rule): a T. rex's head and back over a bush or a log, a Triceratops' horns and frill, a
Spinosaurus' sail, a Brachiosaurus' neck, a Diplodocus' head round a boulder, tails out of the snow. **The weak case: the
smallest babies** (a baby Velociraptor, 0.73 m): a tail tip of 20–30 px; only 3 of 8 spots reach the pixel minimum.

## What was cut (first lab version)
- No hand-only tutorial yet; no star (the table's capped star is for table games; easy to add: `T._payStar` logic).
- The scenery cannot wiggle (one merged mesh): leaves puff out of it instead.
- No "he hides" (the owner dropped it). No binoculars in the far meadow.
- The game's own sounds are the existing effects (thump, sand, flutter, tweet): no new synthesised rustle.
- Decorations and toys as spots are coded but not measured in a real park (the lab scenario has none).

## For the owner's play test
- The hint ladder (wave 2): do the steps come at the right pace (8, 15, 22, 30, 38 s at the start)? Does the peek read
  as "here I am!" on a phone, where a far, small hider's peek is small (the long peek's sparkle helps)? The helper often
  finds no side of the cover where it would hide nobody and then sniffs from where it stands: enough?
- Only the two peeks count as hints for his level (the rustle and the giggle do not): right?
- Is about a fifth showing right for the first rounds (a grown T. rex's head and back), and an eighth later?
- Are 8–10 spots enough, and do the props (bush, boulders, tall grass, hollow log) look like they belong in the park,
  or is it odd that they grow out of the ground at the start?
- The dark: 4.4 s at 94 % while the voice counts to five (the shapes are faintly visible). Darker? Longer?
- Rounds go on by themselves (everybody hides again). Should a round end at the table instead?
- Babies: a little one far away shows half of itself; the smallest still show only a tail tip. Bigger props near the front
  for babies?

## Hooks outside the game's own file (minimal)
- `src/scenes/games/index.js`: the import and `GAMES = [connect4, hide]`. `sw.js`: both files in the offline list.
- `src/scenes/table.js` `start(k)`: a plugin with `park: true` closes the table and calls `plugin.play(G, actor, rec)`.
- `src/game.js`: `this.parkGame` (null, or the running park game: set exactly while the mode is `'hide'`, by `begin()`
  and `_release()`); `step` calls `parkGame.update(dt)`; `_down` hands the finger to `parkGame.tap(ray, x, y)` while there
  is one (#181: it asked for the mode's name); `setNight` calls `parkGame.leave(true)`, the one place night ends it (the
  game's own `G.night` check in `update` never fired after that and went, #181). `pickActor` and `groundAt` are the
  public names it uses of `_pickActor` and `_ground`.
- `src/world/world.js` `cutToBase()`: the camera on the park's own view at once, its glide stopped (`_snapCam`).
- `src/ui/hud.js` `xPress`: the ✕ also works while a park game runs (`parkGame.leave()`).
- Its timed steps (`_after`) are its own list, run in `update`, not `Game.after` (#181: there they ran at the start of the
  step, before the dinosaurs move, one step earlier, and the node tests' numbers changed).
- The mode's styles (only the ✕ shows; the dark overlay) are in the plugin's own `css`.

## The red ✕ (owner's play test 2)
(Wave 2: a hider risen to its peek is checked too: `_peekFit`, and a smoke step on a phone with every hider peeking.)
He liked hiders at the very edge of the screen, but none may lie under the ✕ (top right). `inView` keeps spots out of
the ✕'s rectangle (it used to guard the top *left*, where the ✕ was before #133), and `_hide` skips a place where the
outline of the hider's box on the screen reaches under the ✕ or its middle is off the picture (`covered()`; the smoke
checks every hider). The outline, not one corner (31 Dec 2026): a box seen from above can reach under the full-screen
button with no single corner there, and a nightly caught a peek doing it on a phone (`hide-spots.js` `underX`, the
peek's `_peekUnderX` the same; `hide.test.mjs` part 15 sweeps that corner).
With no spot that hides it the hider lies down in plain sight in front of a free spot, or where it stands: the first of
those not under the ✕ (#183: this way out had no ✕ check). The long peek with a wave (the ladder's fourth step) is
checked in node every frame against the ✕ as css/style.css places it (part 12; also with a ✕ three times its size,
since nobody hides near the real one in the test parks).
**The screen turning mid-round** (#201, review pt3 H1: the spots were chosen for the camera's shape at hide time): when
the world's view changes size the camera snaps to the new park view (`_snapCam`, as at the start, no 1.3 s glide) and
every hider still hidden is measured again (`_resized` → `_recheck`, one a frame): one now covered (under the ✕ or the
strip, middle off the picture) or showing only a sliver at the picture's edge is placed again behind a spot (twice at
most per hider per change), also while he seeks (the picture jumped anyway). Before, in node: a tablet turned upright
left a hider's middle at −1.04 (off the left edge), a phone turned upright two at −1.86 and −2.12 with nothing of them
showing; he could not find them but by the hints. `tools/sim/hide.test.mjs` part 9. "Only a sliver": less than 0.65
of the least a place may show (rule 5) lies inside the picture less its outer 3 % each side (`INNER`; the strip and the
✕ at the top have their own rule, `covered()`, which counts one whose middle is off the picture as lost too). The rule
used to be "nothing shows" (#210, a node park: 82 px when measured, none 2.5 s later), then half of the least share
(#210's review: a small hider that shows a little less is no sliver, and moving it while he seeks is a cost). 0.65 is
that half with room for the camera's sway (±0.12 m across, ±0.06 m up), which moves what shows of a small one against
its cover and across the edge by about 0.15 of the least share: in the case traced (#210's second and third reviews,
seed 8, a tablet turned upright) one kept at 0.50 showed 0.37–0.53 over the next 2.5 s, all of it inside the edges.
That case first looked like a sliver behind the rim: what stands round the rim (`sights._settle`) settled for the new
size up to 0.5 s after the turn, when its every-0.5 s check came round, and the hider measured 1.24 at its recheck,
0.50 six frames later. Now `_resized` asks the rim to settle at once (`sights.relayout()`), before anybody is measured
again (node part 9 checks the order), and the recheck sees the true 0.50; the 0.65 places it again.
**Decorations and toys as cover** (#210's third review): on a turn the decorations slide to their new places over about
1.5 s (`decor.update` eases them), and the hiders were measured while they still slid; each spot also kept the place it
had when the round began. Behind a decoration, 6 of 6 hiders were kept or placed while it still moved and showed
0.32–0.99 of themselves 2.5 s later (their records about 0.19), and the rustle wiggled a cover far away. Now `_resized`
puts the decorations where they stop (`decor.layout(true)`), takes every decoration's and toy's spot again from its box
(`boxSpot`, the box rule `parkSpots` uses; its in-view filter is not asked again, so a spot the turn took out of view
stays a spot, and its hider, lost, is placed again), and counts a hider whose cover moved more than 0.2 m as lost, so it
is placed again behind the cover where it now stands (node part 9, three parks with seven decorations, one hider behind
a decoration in each, measured a fifth of a second after the turn for the slide and 2.5 s after it for the rest: its
decoration already still, its spot within 0.3 m of it, the hider showing at least 0.6 times its record and at most 1.5
times (or 0.06 more)).
A turn the browser reports as several sizes (iOS late, the address bar) runs `_resized` once for each: each resets the
two re-placements, but only a lost hider is placed again. A turn gives two or three sizes; a window dragged to a new size
on a computer gives many, and a hider lost at each could be placed again at each (never by itself: only while the size
changes).
Lost comes before "shows more" in the dark; and one whose two re-placements are used up keeps its place and its record,
not what shows of the sliver, which says nothing of how hard it is (#210's second review: the ladder and the helper took
it for an easy one).
In the placing (rule 5) only the pixel floor counts inside `INNER` (`pin`); the share itself (`f`, the aim, `SHOW_MIN`,
the "shows more" rule) counts everything that shows. So a place where the floor's pixels lie only in the outer band is
not fair, and one placed again goes where its floor shows. A turn while they gather or count needs nothing more: the
camera snaps to the new view and they are placed in the dark for that picture; a spot whose middle is off the new
picture scores worse (+1), and the placing skips any place where the hider's own middle would be off it (`covered()`).
Node part 9 turns four screens while they count and checks the outcome; it passes without the `INNER` floor too, so
part 6's "cover at the picture's edge" is what tests that floor (a prop moved to the picture's edge, every hider placed
by it). No park has a sliver after a turn since the node parks changed, so part 9 also checks the rule with a measure
that says so (one with 0.7 of the least share stays, one with 0.6 is placed again).
