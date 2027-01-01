# Economy (play test 3): the egg dead end, and what the games pay

A design proposal for the owner and the builder (29 Dec 2026), for #186 (the egg fallback) and the reward part of #191
(the release). **Part 1 was replaced** (30 Dec 2026): the owner turned the bottle down and asked for two babies, with
growing in the background as the last resort; that is what was built (game-loop.md, "Two babies when one stays small";
`eggRule` and `_babyStep` in src/game.js; `tools/sim/babies.test.mjs`). Part 1's measurements ("Measured: who gets
stuck") and the appendix still explain the problem; its bottle, "me too" and their build and test plans are kept as the
record, not built. Part 2 moved to #217. Where each game sits on the ladder is `release.md`; how hard each game gets is
`levels.md`. The numbers come from the real game run in node (how: the appendix).

## The recommendation, in short

**1. The egg dead end (his park, now).** *Replaced, not built: see the note at the top.* Two small pieces, built
together, the first one alone if time is short:

- **The baby's bottle (the guarantee).** If the dinosaur the nest waits for has not grown for **45 minutes of park
  play**, the next full star meter does not send a gift box: it sends **a bottle for the baby**, which lands beside it.
  He opens it like any present, the baby drinks, grows up in the usual show, and the nest lands next to it as always.
  Paid with the stars he earned (the owner's "via stars"), one per growing step, never a second baby. From the ninth egg
  on (where the youngest must be grown up) a second step: a **feast basket** after **240 minutes** as a kid.
  His park gets it about **10 minutes of play** after the update (not at the first touch).
- **"Me too!" (so he rarely needs it).** When the baby's last two wishes ran out because he was busy with the big ones,
  then the next time he feeds or strokes a big one, the baby trots over and asks for the same ("me too!"), right where
  his attention is. It never adds a third thing asked, and a child who already looks after the baby never sees it.

**2. What the games pay.** **Games become something the dinosaurs ask for.** A dinosaur now and then wishes for a game
(the bubble shows the game's picture); playing it with that dinosaur is the wish done: a star and growth for *it*, like
any wish. Games he starts himself keep today's small capped pay (3 games' worth until he cares for a dinosaur again),
with the cap now covering growth too. Optional on top, the owner's "special gifts only from games": **one prize per
game** (a crown, a medal …), nine things in all, for the third game of each kind he really played.

## Part 1. The egg dead end

### What the game does today

- A nest comes only when nobody in the family is a baby any more (`Game._eggDue`, src/game.js:809). From the ninth egg
  on **every** dinosaur must be grown up (the code checks all of them, not only the youngest as the notes say: see
  "Found on the way"). From the eleventh egg the nest also waits 45–90 minutes after the last hatch (`EGG_GAP_FROM`).
- A dinosaur grows only from what happens to **it** (`Game.reward`, src/game.js:657): a wish done (2 points), a tap
  (1, once a minute), stroking (1, once per 50 s), playing with a toy (1–2), waking up in the morning (3), food it finds
  on the grass (1), making peace (1–2). A baby's points are multiplied by `BABY_RATE` (src/game.js:60): ×1.5, ×0.8,
  ×0.6, then **×0.5 from the fourth dinosaur on**. A kid needs 20 points: his fourth baby needs **40 points of its own**.
- The youngest is weighted most when the director picks who asks (src/dino/wishes.js:157). But a wish he does not
  answer holds its place for 90 s (`WISH_TIME`), and that dinosaur waits 20 s more before it may ask again, while the
  big ones' wishes he answers in seconds come round fast. So **"the youngest asks most often" only holds for a child who
  answers it.** For a child who answers the big ones, the baby gets about a quarter of the wishes (38 of 164 in two hours
  of the simulation), and all of them run out.
- Nothing points at the baby: the hand stops for good once feeding and stroking are learned (#133), a baby bubble looks
  like any other, and the only baby cue is its window wiggling when it lives in another place (ui/hud.js:809). Time
  stands still in the places he is not in, so a baby that lives elsewhere does not grow at all.
- Growth from free play does exist (taps, toys, food on the grass, the night), so a child who taps around at random is
  never stuck. A child who plays only with the big ones gets almost none of it.

### Measured: who gets stuck

His park as a fixture: four dinosaurs in the valley (a grown-up, two kids, the youngest just hatched, 0 points), the
beach owned and empty. Minutes of play until the nest for the fifth egg, three seeds each, no trips between places:

| The child | Nest after (minutes) | The baby's growth came from |
| --- | --- | --- |
| keen (answers every wish) | 14, 16, 16 | its wishes, taps, the night |
| casual (half the wishes, slowly; taps and plays) | 16, 17, 18 | toys, taps, strokes |
| ignoring (never a wish; taps at random, pours food, throws the ball) | 16, 18, 19 | toys, taps, strokes, food on the grass |
| **only the big ones**: answers all their wishes, taps only them, brings toys | 38, 44, **> 120** (19.5 of 20) | toys the others asked for, which it joined |
| only the big ones, and now and then pours food on the grass | 25, 29, 30 | toys, food on the grass |
| only the big ones, half their wishes | 36, 36, 39 | toys, food on the grass |
| **only the big ones, no toys** (feeds, strokes, close-ups) | **> 120, > 120, > 120** | almost nothing: 4.5, 6 and 10.5 of 20 points after two hours, so **4 to 8 hours** |

That last row is the dead end the owner saw: a keen child who loves his big dinosaurs. The rule ("care for the baby
and it grows") is never visible to him, and nothing he does reaches the baby. Late in the game the same happens: in a
park of eight (seven grown-ups in the valley and the beach, the eighth just hatched), the ninth nest comes after 90–101
minutes for the keen child, 98–116 for the casual one and 93–114 for the ignoring one, but for the big-ones child the
eighth is still a baby at 145 minutes and has 27–29 of its 80 points after five hours (about ten hours in all).

### The options

| Option | Never stuck? | "My baby is big, now there is room" | Farm-proof | His old save | Late eggs | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **A. The baby asks more, the hand points at it** | No: still his choice | Best: he learns the rule | Yes | Nothing to migrate | Same | Helps, cannot guarantee. A hand on a choice (not a move) is nagging. Its gentle form is "me too" (F) |
| **B. The baby grows from the family's care** (a share of every point the big ones earn, after 20 min as a baby) | Yes, if he cares for anyone here | Weakened: it grows "by itself", no moment | Yes | Nothing | Needs its own share rule | Works quietly (measured: 26–38 min for the big-ones children, keen unchanged) but teaches nothing and hides the moment. The second choice |
| **C. A nest after N minutes, whatever the baby** | Yes | **Broken**: a nest beside a baby, two babies at once, the next nest waits behind a baby that never grows | Yes | Clock start | Breaks the late rule | No |
| **D. A nest from the star meter** (the owner's first idea, literally) | Yes | Broken the same way; v2 scrapped "eggs from the star meter" on purpose | Needs a price | Clock start | Same | No, but its "via stars" is kept in E |
| **E. The baby's bottle from the star meter** (after 45 min without growing) | **Yes** | **Kept**: the baby grows up first, then the nest, in the order he knows | Yes: once per growing step, after 45 min, costs a box of stars | One optional field, a 10-minute start rule | Same rule for the stage the nest needs | **Recommended** |
| **F. "Me too!"** (the baby copies the big one, only once its wishes went unanswered) | No | Best: the baby asks inside his attention | Yes | Nothing | Same | **Recommended with E** |
| G. The big ones bring the baby along (it tags along to the close-up, sits in front) | No | Good | Yes | Nothing | Same | Folded into F (the baby walks over to him); a full "tag along" is a lot of animation for little more |
| H. The baby grows with time in the park (a slow drip per minute) | Only in its own place | Weak | Yes | Nothing | Same | B without the care; no |

**Why E and F together.** F makes the stuck case rarer by putting the baby's wish where his eyes already are; E makes
sure it ends. Measured, F alone is not enough: with "me too" and a child who answers half of the baby's "me too" wishes
(an assumption: we do not know his real rate), the big-ones-no-toys child got the nest after 46 minutes in one run
(no trips) and after 95–114 minutes in three runs with trips to the empty beach; without it, never within two hours.
With E at 45 minutes, every big-ones child got the nest after 41–52 minutes. The keen, casual and ignoring children are
untouched by both (F never started for them: 0–1 times in 20 minutes; E needs 45 minutes, they need 14–19, up to about
30 with trips).

### E. The baby's bottle (the guarantee)

**What he sees.** The star meter fills as always, but the box that flies out is the baby's: a soft box in the baby's
own colour that lands beside the baby (as a nest lands beside the proud one). The baby hops and looks at it. A tap opens
it (the present scene he knows): a big baby bottle pops up, the baby trots over and drinks, glug glug, hearts, and the
growing-up show plays at once ("Look! Velociraptor is growing!"). Then the nest lands beside it, exactly as when he raises the baby
himself. Nothing to fail, nothing to read. For the late step (kid to grown-up) the same, with a big basket of its own
food (a feast) instead of the bottle.

**The rules.**
- **Due** when all of these hold: a nest is possible (a species is left, no nest waiting anywhere), the nest waits only
  for growing (not for `EGG_GAP` or room), and the one it waits for has not grown a stage for **45 minutes of park play**
  (a baby) or **240 minutes** (a kid, from the ninth egg on). "The one it waits for": among the dinosaurs below the stage
  the nest needs, the one with the fewest points (ties: the youngest). In practice the youngest.
- **Paid with stars**: it comes out of a **full meter**, takes the box's stars (`starsNeeded`) and does **not** count as
  a gift box (`save.rewards` stays, so the ladder's prices do not move; the next gift comes one box later, once). Free
  play alone fills a meter in at most about 10 minutes of park play (one star per 30 s), so the meter is never the new
  dead end. In a park with everything unlocked (`allDone`) it comes from the kept stars.
- **One step**: it gives exactly the points to the next stage (20 or 80), never more. Then its clock starts again.
- **Where**: beside the one it is for, in the place it lives. If that is another place, the box waits there (one present
  per place, as a nest does), flies into that window, and the window beckons and gets the hand (the `nest` skill's cue).
  If he moves that dinosaur with the whistle while its box waits, the box moves with it.
- **The clock** is `save.playT` (park play: not the close-up, not the games table, not nights, not a minute without a
  touch). For a child who loves the close-up or the table, 45 minutes on it is about an hour on the screen, which is the
  owner's "1 h". Games therefore never bring the bottle sooner.
- **Never at night**, never in a big moment, never under a sheet: it is a present, so the director already handles it
  (`free('moment')`, the night puts it away and the morning lands it again).

**Numbers.** 45 minutes is 2.4 times what the keen, casual and ignoring children need in his park (14–19) and about 1.5
times the slowest run with trips between places (24–30). 240 minutes for the late step is well above the 75–95 minutes
measured for the normal children from kid to grown-up in a park of eight, and above the 194 minutes one keen pace run
showed for the twelfth dinosaur (game-loop.md). **Check both with pace.mjs before shipping** (below); raise them if any
normal child ever gets a bottle. For the big-ones child the fifth egg then comes after 45–52 minutes instead of 2–8 hours,
and a late egg after at most about 5 hours instead of 10 or more.

**His park (the old save).** A new optional field `growAt` (the `playT` at which the clock started). A save without it
starts the clock so that the bottle is due after **10 more minutes of park play**: `growAt = max(eggAt ?? 0, playT −
35 min)`. So if his baby hatched recently (after 26 Dec, `eggAt` is in his save), it gets its full 45 minutes; if it has
waited longer, or the save has no `eggAt`, the bottle comes in his second or third short session after the update, never
at the first touch. A park from a transfer link (which carries neither field) gets the same 10-minute rule. Nothing else
in an old save changes: no stars, no points, no version bump.

**Why it cannot be farmed.** It is a floor, not a source: once per stage per dinosaur, only after 45 (240) minutes in
which that dinosaur did not grow, and it costs a box of stars. A child who cares for the baby never sees it.

### F. "Me too!" (the prevention)

- **When**: the baby (the youngest, still a baby, in this place) has had **two wishes in a row run out** unanswered,
  and then he answers a big one's **food or cuddle** wish (the two most common, both direct). Not more than once a
  minute; never at night, in a big moment, while it sleeps, plays a game of their own or has an ouch.
- **What**: 1–2 s later the baby's waiting wish, if it has one, quietly gives way (no "oh well", no bubble pop), the
  baby trots to beside the one he just fed or stroked, faces him, and asks for the same kind: its own food (a baby
  T. rex wants meat even if the Triceratops had ferns) or a stroke. It counts as the baby's one wish, so never more than
  two things are asked. Answering it is an ordinary wish: a star and growth for the baby.
- **The gate matters**: without it (tried first) the keen child's nest came 15 % sooner (11–13 minutes instead of
  14–16), a change to the owner's pace. With it, keen, casual and ignoring never saw one in their runs.
- No hand: he knows how to feed and stroke; what he lacks is a reason to look at the baby, and the baby walking up to
  him is that reason.

### Found on the way

- **The late-egg rule checks every dinosaur, the notes say the youngest.** `_eggDue` returns false while *any*
  dinosaur is below the stage (src/game.js:811–812). From the ninth egg on, a kid that lives in a place he never visits
  (time stands still there) holds every later nest back, and nothing points at it (its window only wiggles for a baby).
  The bottle covers it (it goes to the one the nest waits for, in its place, and that window beckons), but the notes
  (game-loop.md "Rewards", state.md) should say "every dinosaur" or the code should say "the youngest": an owner
  question, cheap either way.
- **`eggAt` is not carried by the transfer link** (`encodeSave` in save.js keeps intro, playT, wishes and flowers, not `eggAt`). Harmless today
  (a late park from a link gets its next egg sooner); the new `growAt` follows the same pattern on purpose.

### What to build (#186)

1. **src/game.js**
   - `export const BOTTLE_AFTER = [45, 240]` (minutes of `playT` without growing, for the step to kid and to grown-up)
     and `BOTTLE_GRACE = 10` (an old save's start).
   - `_growWait()`: the dinosaur (save record) the nest waits for, or null: null when a nest is pending anywhere, no
     species is left, or `_eggDue()` would only be false because of `EGG_GAP` (keep the gap test as a separate helper
     so both can call it).
   - `_bottleDue()`: `_growWait()` and `playT − save.growAt ≥ BOTTLE_AFTER[stage] × 60` and no `grow` present waiting.
   - `_checkMeter`: after the `_eggDue` block and before `_holidayGift`, when `_bottleDue()` and the meter is full:
     take the stars (no `rewards++`), `pending = { kind: 'grow', sp: [its species], id: String(its id) }` in its area,
     land beside it (the nest's `clearSpot(_inFrontOf(…))` path) or `hud.sendNest`-style into its window. Before the
     `allDone` early return.
   - Opening a `grow` present (`openPresent` / the reward scene): the prop shows the bottle (stage 0) or the feast
     (stage 1); the dinosaur walks to it, a drink/eat emote of 2–3 s with hearts, then
     `D.xp = threshold` through `reward(actor, 'grow', exact, 0)` so `_grow` runs the show; the nest follows by the
     existing `growProud` path.
   - `growAt`: set to `playT` in `addDino` (beside `eggAt`) and at the end of a growing-up show of the one the nest
     waits for (`_growStep`, where `growProud` is set). In `start()`: if missing, `growAt = max(eggAt ?? 0, playT −
     (BOTTLE_AFTER[0] − BOTTLE_GRACE) × 60)`, clamped at 0, then persist.
   - The whistle (`callHere`) moves a waiting `grow` present with its dinosaur (as `fitAreas` moves a nest).
2. **src/dino/wishes.js** ("me too"): count the youngest baby's unanswered wishes in a row (reset when one is answered,
   not counted when its wish gave way for "me too"); in `_pay`, when an older one's food or cuddle wish is paid and that
   count is ≥ 2 and the last "me too" is a minute ago, `G.after(1.5, …)`: end the baby's waiting wish silently, walk it
   to a free spot beside the paid one (`_freeSpot` near it), `start(baby, kind)` with `w.metoo = true` (the tests read it).
3. **src/engine/save.js**: `sanitize` keeps `growAt` like `eggAt` (finite, 0 … playT); `pending()` accepts kind
   `'grow'` with its `id` (a dinosaur id as a short string) and its `sp`; `fromNewer` treats a pending kind this copy
   does not know as a newer game's save (played, not written), so a later kind never gets dropped by this copy.
4. **The look**: a `grow` box in the baby's colour (world/presents or wherever `makeGift` lives); a bottle and a feast
   basket prop; the drink emote (emotes.js; the eat pose with the bottle tipped). No new words; the growing-up line is
   the existing one.
5. **LINK_IDS / i18n**: `'grow'` appended to `LINK_IDS` if the link writes the pending kind by name (`npm run check`
   says so). No new strings.
6. **Notes**: state.md (the bottle, "me too"; the late-egg wording), game-loop.md ("Rewards", "Never stuck": a fourth
   guard), architecture.md (the save field and the present kind).

### What to test (#186)

Node first (`tools/sim/`, the harness; each its own seed):

- `egg-bottle.test.mjs`
  - **His park, old save** (four in the valley, the youngest 0 points, no `growAt`, no `eggAt`): after load `growAt` is
    `playT − 35 min`; 9 minutes of play touching only the big ones: no `grow` present; by 10 minutes and a full meter:
    a `grow` present beside the baby; open it: the baby is a kid with exactly 20 points, the growing-up show ran, then a
    nest is pending. `save.rewards` did not change; the stars went down by one box.
  - **Not too soon**: a fresh hatch (`growAt = playT`), the meter kept full: nothing at 44 minutes, the box at 45.
  - **Care wins**: the keen bot on the same park: the nest comes, no `grow` present ever (run 3 seeds).
  - **Another place**: the baby in the beach, he plays in the valley: the box waits in the beach's `pending`, never in
    the valley; the beach window beckons; going there lands it beside the baby.
  - **Night and reload**: due at night: nothing; in the morning it lands. A reload with it waiting keeps it; a reload
    in the middle of the drink shows the growing up again (#40's rule).
  - **Late**: eight dinosaurs, the eighth a kid for 239 minutes: nothing; at 240 a feast; it becomes grown-up (80); the
    ninth nest follows. With the `EGG_GAP` still running (eleven dinosaurs): no box while the gap holds the nest.
  - **Never twice**: after the bottle `growAt` is reset; a grown-up never gets one; with every species hatched, none.
  - **Stars**: the box comes only from a full meter; `allDone` with stars kept: it comes.
- `metoo.test.mjs`: the baby's two wishes run out; he feeds the T. rex (`give`): within 3 s the baby has a food wish for
  its own food, `metoo` set, standing near the T. rex; the asked count never passes the max; not a second time within a
  minute; never when its last wish was answered; never at night.
- `save-compat.mjs` / sanitize: a save with `growAt` and a `grow` pending round-trips; a save with an unknown pending
  kind is `fromNewer`; a link drops `growAt` and the new park starts with the 10-minute rule.

Pace (`tools/pace.mjs`, browser; or better its port to the node harness, see the appendix):
- add a profile **`bigones`**: answers every wish except the youngest's, taps and strokes only the others, never brings
  a toy (`skip: 'youngest'`, `toys: false`), and an answer chance for "me too" wishes (`metoo: 0.5`);
- add marks "bottle N" and print who got one;
- `node tools/pace.mjs 30 2` and `600 1`: **no bottle for keen, casual or ignoring** (else raise `BOTTLE_AFTER`), the
  usual milestones within noise; `bigones` from his park (`FROM=` a fixture, as release.md proposes): fifth nest ≤ 55
  minutes.

### Risks

- **A child who never touches the baby still waits 45 minutes** (9 short sessions). That is the price of keeping the
  rule meaningful; 30 is the lowest safe number (the slowest normal run with trips was 30). Owner's call.
- **Two copies of the game** (an old cached copy plays a save with a `grow` box waiting): the old copy drops the box,
  and its stars are lost once; the bottle comes again (it is a state). Rare; the `fromNewer` line prevents it from now on.
- **"Me too" could read as the baby being jealous.** Make it happy (a hop, a chirp, its bubble), never a cross face.
- The 240-minute late floor is a guess from one late fixture and one pace note; measure it.

## Part 2. What the games pay

### Today, in the lab

A finished game, win or lose, pays its friend **1 growth point** (×`BABY_RATE` for a baby) and **a star while the cap
allows**: 3 stars, then none until he does a wish for any dinosaur (`_payStar`, src/scenes/table.js; the cap is reset
in `Wishes._pay`, wishes.js:334). A game tapped at random pays nothing (#180, lab only). Growth is not capped. The table
does not count on `playT` (wishes and the play clock only run in the park). The boost to the park's stars after a game
was tried and dropped by the owner (28 Dec).

### What the owner asked

Earn something; tied to caring; no pile of presents waiting after a game session; not all dinosaurs growing at once;
maybe special gifts only from games; never "you earn nothing here". And from Part 1: a game must not become the way
round caring for the baby.

### Four designs

**R1. Games are something they ask for (a game wish).** Now and then a dinosaur wishes for a game: the bubble shows the
game's own menu picture. He works it out like any wish: the games button, or a tap on the bubble ("show me": the table
opens with that dinosaur at it and that game glowing in the menu). Playing that game with it to the end is the wish
done: hearts, **a star and 2 growth for that dinosaur**, and the games' star cap refills (it is caring). Not answered: it
runs out after 90 s like any wish, no sad face.
- *Feels like*: "Rex wants to play memory with me!" The same pride as feeding the right food.
- *Capped by* the wish director: at most one game wish per 10 minutes of park play, 1 in 10 picks when allowed, never in
  the first 2 minutes of a visit, never with a present waiting, never at night or when the table cannot open (#187).
  About 3–6 an hour at most.
- *Part 1*: the youngest asks most, so a child who loves games is led to play with the baby; a game the baby asked for
  is care for the baby, so it should grow it (2 points ×0.5: 20 such games to a kid, slower than food, never a shortcut).
- *Cost*: a new wish kind (wishes.js), its icon, the table's end calling `wishes.did(friend, 'game', id)`, show-me opening
  the table. A hook for `release.md`: a newly arrived game can introduce itself as its first wish.

**R2. One prize per game (special gifts only from games).** The third game of a kind he really played (finished, not
random, any friend, any result) ends with a small box on the table: that game's own prize, given to the friend. Ideas: a
crown (tic-tac-toe), a medal on a ribbon (memory), a big four-in-a-row tower (connect four), a magnifying glass (who is
it), a jigsaw-piece rug (jigsaw), a little bell tree (copy the song), big round spectacles (spot the difference), a
peekaboo bush (hide and seek). Hats and glasses go on the friend at once (and into the dress-up box); decorations fly to
the places tile.
- *Feels like*: "I won a crown!" A trophy he can see in the park, worn by the friend he played with.
- *Capped by* construction: one per game, nine things ever, at most one per visit to the table, no stars involved, off
  the ladder (like the holiday things: `LINK_IDS`, outfits or decorations only).
- *Part 1*: none (no growth, no stars).
- *Cost*: nine models (outfits/decorations, as for a ladder rung), a counter per game in `save.games`, a box at the end.

**R3. The friend's growth only, capped.** No stars from games at all; every played game gives its friend 1 growth, at
most a few a day.
- *Feels like*: almost nothing. Growth is slow and invisible until a stage; a three-year-old will not connect it.
- *Capped by* a daily cap per dinosaur.
- *Part 1*: safe.
- Simple, but it is the "you earn nothing here" the owner does not want. Not recommended alone.

**R4. A capped star boost for care afterwards** (the release plan's first idea). After a game, the friend's next wishes
pay double stars for a few minutes, capped.
- *Feels like*: nothing he can see; the extra stars arrive later, from something else.
- Already tried and dropped by the owner (28 Dec). Not recommended.

(Also looked at and left as later ideas: the friend learns a trick from a game, e.g. a dance from copy the song, which
is lovely but needs a pose per species per trick; a game sticker on the friend's album card, which is cheap but the album
is seldom opened by him.)

### Recommendation

**R1 as the main pay, today's small cap for the rest, and R2 if the owner wants the "special gifts".**

| A game … | Pays |
| --- | --- |
| a dinosaur asked for (R1), played to its end | its wish: a star and 2 growth for that dinosaur; the cap refills |
| he chose himself, played to its end | while the cap allows: a star and 1 growth for the friend (3 games, then only the party until he cares for a dinosaur in the park) |
| tapped at random (#180) | the party only |
| the third of its kind he really played (R2) | that game's prize, once |

The one change to today's free games: **the cap covers growth too** (#180's option c), so an hour at the table grows
nobody by more than 3 points, and "all his dinos grow" cannot happen. Everything a game pays beyond that comes through a
dinosaur asking, which is the caring loop itself, so the games are not disconnected from it. No presents pile up: games
add at most a handful of stars an hour, and a prize comes at most once per game kind.

**With Part 1**: the bottle's clock is park play, so time at the table never brings it closer; the bottle needs a full
meter, and the table pays at most 3 stars before he cares again, so games alone never reach it. A game the baby asks for
does grow the baby, on purpose: that is caring for the baby, in the form he likes.

### What to build (with the release, #191)

(30 Dec 2026: items 1, 2 and 4 built with the release, #191 phase 2, as `notes/games/rewards.md` "What was built" says;
item 3 became the prizes after ten games of a kind, decided on #217, and was built the same day: `save.games.well`, not
`won` (the memory record has a `won` of its own), counted on the pay's gate (played well, #214) rather than "finished,
not random", ten not three, at most one a visit, the counts carried by the link too: rewards.md "What was built: the
games' prizes".)

1. **src/dino/wishes.js**: kind `'game'` (item: a game id he has; `_can('game')`: the table can open, a game owned, 10
   minutes of `playT` since the last game wish, 2 minutes into the visit, no present); the icon from the game's menu
   picture; `showMe` for `'game'`: `G.openTable(a, 'wish')` with the asked game marked; the wish rests at the table
   (it already does: bubbles and ages only run in the park and the close-up).
2. **src/scenes/table.js**: `openTable(a, 'wish')` seats the wisher (not the random friend); the menu glows the asked
   game; at a finished, not random end: if the friend's wish is that game, `wishes.did(friend, 'game', kind)` pays it
   (and `_payStar` is skipped); else `_payStar`, whose growth now also needs the cap (`left > 0 ? 1 : 0` for xp too).
3. **R2, if chosen**: `save.games.won = { [game]: n }` (finished, not random), kept by `cleanGames`; at n = 3 the prize
   box at the end; the prizes as outfits or decorations off the ladder, appended to `LINK_IDS`.
4. **tools/pace.mjs**: the bot answers a game wish by opening the table and finishing a game after 60–120 s (or a stub
   that calls the end), so the pace counts them.

### What to test (with the release)

(Built: `tools/sim/game-wish.test.mjs` covers the first three; R2: `tools/sim/game-prize.test.mjs`, with ten games
played well; pace: `notes/game-loop.md`.)

- Node: a game wish starts only when its rules allow (never two within 10 minutes of play, never at night, never with a
  box waiting); a tap on its bubble opens the table with that dinosaur and that game glowing; finishing it pays exactly
  one star and 2 growth to that dinosaur and refills the cap; leaving early pays nothing (and since #239 the wish goes:
  a reasonable try does it, played well or not; no try takes it away, `notes/games/rewards.md`).
- Node: free games: the 4th finished game in a row without a wish pays no star and no growth; a wish done refills it;
  a random game pays nothing (already in the lab's tests: keep them).
- Node: the bottle is not brought closer by table time (two hours at the table: `growAt` clock unchanged).
- R2: the third played game of a kind gives its prize once; a random game does not count; a reload keeps the count.
- Pace: with the games released, `pace.mjs 600 1`: gift boxes within noise of before (games add few stars), no bottle
  for the normal children.

## The owner's decisions

Answered 30 December 2026 (issue #186): 1–3, no bottle: two babies, and growing in the background without a bottle as the
last resort (built: game-loop.md, "Two babies when one stays small"); 4, "me too" not now; 5, the late eggs keep the code's
rule (every dinosaur grown up); 6, moved to #217. The questions as they were asked:

1. **The bottle**: yes to the idea (the baby grows up first, then the nest), and paid with stars from the meter (as
   proposed) or as a free present (simpler; the ladder is then not delayed by one box)?
2. **Its numbers**: 45 minutes of park play (your "1 h"; 30 is the lowest safe value) and 240 for the late step; and
   for his park, the bottle about 10 minutes of play after the update?
3. **Hand it over or not**: the baby drinks from the box (proposed: nothing to fail), or he puts the bottle in the baby's
   mouth with the giving move (more "I looked after it", one more thing that can go to the wrong dinosaur)?
4. **"Me too"**: build it with the bottle, or the bottle alone first?
5. **The late-egg rule**: every dinosaur grown up (the code) or the youngest (the notes)?
6. **Games**: R1 (game wishes) as the main pay? The cap covering growth too (#180 c)? And R2, nine prizes only from
   games: yes, and which prizes?

## Appendix: how the numbers were made

The pace bot of `tools/pace.mjs` (keen, casual, ignoring, with its exact delays and chances) was ported to the node
harness (`tools/sim/harness.mjs`: the real game, no browser, seeded), with three more children that skip the youngest
(answers all the big ones' wishes / also pours food / half of them / never brings a toy) and the proposals monkey-patched
in (the bottle at N minutes from a full meter; "me too" with and without the gate, answered with a chance of 0.5 or 0.3;
a share of the big ones' growth). Two fixtures: his park (four in the valley, the youngest at 0, the beach owned and
empty) and a late park (eight in two places, the eighth just hatched). Up to 120 (late: 300) minutes, 2–3 seeds each;
two hours of play take one to two minutes in node. Some runs had the bot's trips between places, as pace.mjs has them
(they slow the baby, because time stands still for it while he is in the empty beach): the table above has none, the
"me too" numbers with trips say so. The script was a scratch file (session scratchpad `pt3-economy/eggsim.mjs`, not
kept); its port is worth making for real: `tools/sim/pace.mjs` would run `pace.mjs`'s profiles with no browser in a
fraction of the time (#184), and take a fixture save, which an old park like his needs.

Limits: the "big ones" children are a model of what the owner described, not of the nephew himself; how often he would
answer a "me too" wish is a guess (0.5 and 0.3 were tried); 2–3 seeds per row, so the spread is wide.
