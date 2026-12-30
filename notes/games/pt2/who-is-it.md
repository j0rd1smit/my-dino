# "Who is it?": merging Whose shadow and the Fossil dig (design brainstorm, 28 Dec 2026)

Brainstorm for the owner's play test 2, section D (and the companion part of A). Nothing in the project was edited.
Sources read: notes/games/README.md, playtest-2.md, shadow.md, fossil.md, src/scenes/games/shadow.js, fossil.js, index.js,
src/ui/icons.js (`dino()`), src/dino/species.js (16 species, voices), src/dino/emotes.js, src/engine/audio.js
(`voice`, `voiceVia`), table.js (`pics`, `tapScene`), and the screenshots in games-lab/shadow and games-lab/fossil.

---------------------------------------------------------------------------------------------------------------------

## 0. Why the shadow game is too easy (the cause to fix)

Look at `shadow/start-tablet.png`: the coloured Triceratops on the sun disc and its shadow card are **the same picture**.
`icons.dino(sp, seed, stage, true)` is the colour portrait filled slate blue: the same 3/4 view, the same crop, the same
pose. The child is not recognising a dinosaur; he is matching two identical outlines, which is easy even when the other
cards show a look-alike. Adding look-alikes (level 1–3 today) does not help much while the answer's exact outline is on
screen.

So the fix is not only "more look-alikes". It is: **the clue and the answer must never be the same picture.** The clue
shows the dinosaur in another way (side on, as a skeleton, a baby, half hidden, turned), so he has to use what he knows
about the dinosaur (the frill, the plates, the crest, the long neck). A three-year-old who knows every name is very good
at exactly that, and it is what makes the game feel clever to him.

Second cause: the direction. Today there is one answer in colour and 3–4 mystery shadows. Flip it: **one mystery, and
the answers are 3 colour dinosaurs he knows** (his own first, in the outfits he gave them). One mystery is easy to make
harder in many ways (hide it, turn it, bury it); three or four obscured shadows at once would be a mess. And "Who is
hiding there?" is the oldest toddler game there is (peekaboo).

The fossil dig has the opposite problem: the clue is great, but there is no question. Smearing to 70 % ends with the
answer handed over. It needs the same thing: a choice of three, after looking.

Both games want the same core: **a mystery dinosaur, a few colour dinosaurs to choose from, and a choice that is only
possible after looking.** That is the case for merging.

---------------------------------------------------------------------------------------------------------------------

## 1. Merge or keep separate: three options

### Option A: one game, "Who is it?", with clue kinds as rounds  (RECOMMENDED)
One menu picture. A game is 3 rounds (4 at the top). Each round shows one mystery clue in a frame on the table and three
colour dinosaurs below it (four at the top levels). The clue kind changes from round to round:

- **round 1 and 2: a quick clue** (5–15 s each): a shadow (side on), a shadow behind a bush, a dinosaur peeking out from
  behind a rock, a baby's shadow, a close-up;
- **round 3: the dig** (25–40 s), always last: the big one. Smear the sand, the choices appear once enough bone shows, he
  picks, the sand blows away and the living dinosaur hops in (the dig's ending as it is now).

The arc is good for a toddler: two quick wins to warm up, then the long, satisfying dig as the finale with the best
reward. About 1.5–2 minutes a game, inside the "a game of a minute or two" rule.

Why I recommend it:
- It is literally the owner's two asks at once: "guess which of the 3 dinos it belongs to" for the skeleton, and "a few
  different versions" for the shadow. Each gets more interesting from the other: the shadow rounds teach "look at the
  shape, think who it is"; the dig uses that, and the dig gives the shadow game a climax it never had.
- Variety inside one game keeps it fresh without a new menu picture (the menu has 9 pictures already; for a child who
  cannot read, fewer and richer is better).
- A new clue kind can unlock later as a surprise ("today there is a bush!") without touching the menu: that fits the
  owner's "one game at a time" release plan well (the game arrives with shadows and the dig, peeking and close-ups come
  later).
- One answer row, one level, one set of look-alike tables, one companion script: less code than two games.

Risk: a game with a dig in it is longer than today's shadow game. If the owner finds it too long, Option B is a flag away
(see the build sketch: the round kinds are data).

### Option B: two games, one engine
Keep two menu pictures: **"Whose shadow?"** (4 quick rounds: shadow, bush, peek, close-up) and **"Fossil dig"** (one
dig, then the guess). Both use the same deal (who is the mystery, which choices), the same answer row, the same
companion script and **one shared level**, so getting better at shadows makes the next dig harder too.
- For: each game has one clear verb (tap vs smear); a short shadow game for a short attention span.
- Against: the dig alone is one round, so one wrong pick decides the whole game's signal; the shadow game stays a tap
  game without a climax; two menu pictures for one idea.
- Good fallback if A plays too long.

### Option C: the shadow disappears into the dig
Every round is a dig; "shadows" come back as a dig variant (a dark imprint in the rock instead of bones).
- Against: three digs is 1.5–2 minutes of smearing every game, and the quick "I know it!" moments are gone. Not
  recommended.

**Recommendation: A.** Build it so the list of round kinds per game is data (`deal()` returns `[{kind, …}]`), so that if
the owner prefers B after playing, it is two menu entries with a fixed kind filter, not a rewrite.

---------------------------------------------------------------------------------------------------------------------

## 2. The difficulty ladder

### 2.1 The building blocks

**The answers (choices)** are the colour 3/4 portraits we have: `T.pics()` gives his own species first (his seed, his
stage, **his outfit**), then the others. They never change style: he learns "the answers are always here, in colour".

**The clue is never that picture.** The clue sources:
- *Side view*: a new `icons.dinoSide(sp, seed, stage, silhouette)`: the same `DinoModel` snapshot as `dino()`, but turned
  side on (`rotation.y = π/2`, head to the right) and the **whole** animal fitted (no trim: the tail and feet are in).
  Silhouette = filled dark, colour = as it is. About 25 lines next to `dino()`, cached the same way. Because the choices
  are 3/4 front halves and the clue is a full side view, the outline never matches pixel for pixel.
- *Skeleton*: fossil.js's `drawSkeleton()` (already side on, every species, a new species free).
- *Stage*: `DinoModel` takes a stage, so a **baby** (stage 0) side view is free: big head, short legs, the same horns and
  plates. "It's a baby Triceratops!" is a lovely harder round.

**The species families** (who looks like whom), from species.js and the skeleton sheet:

| Family | Species | The detail that tells them apart |
| --- | --- | --- |
| long necks | brachiosaurus, diplodocus | neck up and tall front vs neck level and a whip tail |
| horned faces | triceratops, styracosaurus | three horns vs one nose horn and a spiky frill |
| armour | stegosaurus, ankylosaurus | plates and tail spikes vs flat armour and a club |
| big meat-eaters | trex, allosaurus, spinosaurus | big head, tiny arms / brow horns, longer arms / the sail |
| crests | parasaurolophus, corythosaurus, iguanodon | the long tube / the round helmet / no crest, thumb spikes |
| small two-legged | velociraptor, dilophosaurus, therizinosaurus | small, sickle claw / two thin crests / pot belly, long claws |
| (odd one) | pachycephalosaurus | the dome |

Three distances between a pair:
- **far**: different families (a long neck, a horned face, an armoured one). A child who knows the body plan gets it.
- **near**: the same family, but the telling detail is big: brachio–diplo, stego–anky, trex–spino, trice–styraco,
  parasaur–corytho, iguanodon–corytho, therizino–raptor.
- **close**: the telling detail is small: trex–allosaurus (brow horns, arms), velociraptor–dilophosaurus (crests),
  corythosaurus–pachycephalosaurus (helmet vs dome look alike in a shadow), allosaurus–dilophosaurus,
  iguanodon–pachycephalosaurus.

(Today's `LOOK` table in shadow.js mixes near and close; split it into these two.)

Skeletons are harder than shadows (no body outline; the plain two-legged ones all look alike, see `fossil/sheet2.png`),
so **a dig round deals its choices one level easier** than the level says.

**The key part** of each species: where its telling detail is. One small table:
head (triceratops, styracosaurus, parasaurolophus, corythosaurus, pachycephalosaurus, allosaurus, dilophosaurus, trex),
neck (brachiosaurus, diplodocus), back (stegosaurus, spinosaurus), tail (ankylosaurus, plus stegosaurus' spikes),
arms (therizinosaurus, iguanodon's thumb), feet (velociraptor's sickle claw). Rules use it: an easy cover never hides
the key part; a hard cover hides some of it but never all of it; missing bones are never all from the key part. On a side
view picture the key part is a rough region (head = the right third, tail = the left third, back/neck = the top middle);
on a skeleton it is exact (tag each drawing command with its part in `skeleton()`).

**The obscurers** (each cheap, each one at a time):
| Obscurer | On a quick clue | On a dig |
| --- | --- | --- |
| cover | a bush, a rock or a big leaf in front (spotdiff.js already paints rocks and trees in 2-D) | a boulder in the rock that cannot be dug (painted over, its samples left out of the count) |
| pose | mirrored (head left), a baby | tilted ±15°, ±35°, **on its back with the legs up** (funny, and the companion flops on its back too: the `tickle` emote) |
| crop | a close-up of the key part only ("whose head is this?"), or of a non-key part | up to 40 % of the tail off the edge (exists); later the head off the edge |
| missing | – | 15 %, then 25 % of the bones gone ("an old broken fossil"); never the whole key part |
| peek | the dinosaur slides out from behind a rock bit by bit (head first, or **tail first**: the key part comes last) | – |

Not used: mixing in bones of another species (a toddler would no longer see one skeleton), fog or blur (it just looks
broken on a tablet; covering reads as "hiding", blur reads as "my eyes").

### 2.2 The ladder: one new thing per step

The rule: **each step makes exactly one thing harder.** The level settles where he gets about two in three right first
time (see 5). "Random" is the first-try chance of tapping without looking.

| Lv | Choices | Clue for the quick rounds | Dig round (choices one level easier) | Random | Can a 3-year-old? / not trivial? |
| --- | --- | --- | --- | --- | --- |
| 0 | 3, all **far** | full side-view shadow, grown | flat, tilt ±8°, everything there | 33 % | Yes: "the one with the long neck". Not trivial: the outline is a different view from the answers, so he looks at the shape, not at pixels. This is the warm-up; ~90 % first-try is fine here. |
| 1 | 3, **one near** look-alike | full shadow | tilt ±15° | 33 % | Yes, if he looks at the detail (helmet vs tube). A child who only sees "a duckbill" is at 50 % on those rounds: the first level where looking matters. |
| 2 | 3, one near | **light cover**: a bush or leaf over ~25 %, never the key part | 15 % of the bones missing (not key) | 33 % | Yes: the telling part is in plain sight, the rest is hidden. Feels like hide and seek. |
| 3 | 3, one near | **pose**: mirrored, or a **baby's** shadow; or the **peek** (head first) | tilt ±35° | 33 % | Yes: babies have the same horns and plates. Mirroring barely slows a toddler; the baby is the real step. |
| 4 | 3, **two near** (a whole family: all three crests, or trex–allo–spino) | **heavy cover**: ~50 %, part of the key hidden; **peek tail first**; or a **close-up** of the key part | on its back, or a boulder over a non-key part; 25 % missing (a little of the key) | 33 % | Hard but fair: there is always enough of the telling part. "Body plan only" gives 33 %; looking gives ~100 %. |
| 5 | **4**: the family + one far | as level 4 | as level 4 | 25 % | Four pictures in a row are still easy to scan; one more distractor makes guessing worse. |
| 6 | 4, with a **close** pair | as level 4, but never a close pair *and* a heavy cover in the same round | as level 4 | 25 % | The expert level: T. rex or Allosaurus? Only a child who knows the brow horns. He reaches it only if he keeps getting it right. |

Variety inside a level: every round draws its clue kind from what the level allows (never the same kind twice in a row),
and the mystery is his own species in about half the rounds (his names, his favourites), the rest from all 16.

How to test each step (for the owner's play test and for a sim in `npm run check`):
- a **random tapper** must stay near the random column and drift down to level 0;
- a **body-plan child** (knows the family, never the detail) must be at ~100 % on level 0 and ≤ 50–60 % on levels 1–4: if a
  level gives a body-plan child more, that level is trivial;
- a **detail child** (knows every telling detail, but loses it when the key part is fully hidden) must be at ≥ 90 % on
  every level: if not, a cover is hiding too much (that is the "can a 3-year-old still do it" check).
`deal()` is pure, so these three children can play it in a sim like `tools/opponent-sim.mjs`, using the family and key
tables. On the real screen, a sheet of every species' side silhouette, baby silhouette and each obscurer (like
`fossil/sheet2.png`) checks that the telling detail is visible at card size.

### 2.3 How the reveal works
- **Right**: the chosen portrait hops up to the clue; the clue turns into the real thing: a shadow fills in with colour
  (the side-view silhouette crossfades to the side view in colour: the same `dinoSide` picture, so it fits exactly), the
  bush or rock slides away, the peeker comes all the way out and hops; a skeleton: the sand blows off, the bones glow,
  the living dinosaur hops in beside it (the dig's ending, kept). A chime, its name is said, the companion cheers, a little
  picture goes into the ring of rounds (kept from shadow.js).
- If the mystery is **the companion's own species**: "It's me!": it spins and hops (the `spin` and `hop` emotes) and says
  its own call. A three-year-old will love that his dinosaur was hiding in the picture.
- **Wrong**: see 3.

---------------------------------------------------------------------------------------------------------------------

## 3. The safeguard against random guessing (never a buzzer, never a fail)

1. **No choices before looking.** The choices are not on the table until the clue has been looked at:
   - quick clue: the clue comes in first (the shadow slides out from behind the frame, the peeker starts to peek), the
     companion looks at it; after **1.2 s** (more after rushing, below) the choices pop in one by one, 0.25 s apart;
   - dig: three empty **waiting slots** sit below the sand from the start, faint; they **fill up with light as he digs**
     (the gate made visible, no numbers), and the portraits pop into them when **≥ 35 % of the bone shows and ≥ 40 % of
     the key part**, or ≥ 55 % of the bone in any case. The first sparkle ("dig here") goes on the key part, not on
     the biggest buried part, so his first digging is the informative digging;
   - peek: the choices come once the first peek is all the way out.
   Reaching the gate does not end the digging: he can keep smearing (it is fun) and gets a clearer look; nothing is
   decided for him. The sand only blows away on the right pick.
2. **A wrong pick costs a little time and gives a little more to look at.**
   - the wrong dinosaur shakes its head, "not me!" (its own `no` voice through `audio.voice`, a big CSS head-shake), its
     name is said, and it steps back (dimmed, out of this round);
   - for 1.2 s nothing can be picked (the others stop breathing; a tap then only wiggles, `T.nope`);
   - the clue gets a little easier: the bush slides aside a bit, the peeker comes a bit further out, the close-up zooms
     out, in the dig a sparkle on the key part. So a wrong pick is followed by a better look, not by a second blind tap.
   - nice to have: the wrong dinosaur's own side-view shadow pops up small beside the mystery for 1.5 s, so he sees the
     two do not match ("that one has plates, this one has none"). Cheap once `dinoSide` exists.
3. **The round always ends well.** With 3 choices he is right in at most 3 taps. The level only counts the first try
   (5), so mashing gets him through but not up.
4. **Rushing is slowed, not punished.** A wrong tap within 0.7 s of the choices appearing does not count for the level;
   instead the next gate is 0.5 s longer (up to 3 s), and the choices come in one at a time with their names said, so his
   eyes go over each one.

---------------------------------------------------------------------------------------------------------------------

## 4. A real job for the companion

The dinosaur at the table becomes **the helper who knows who it is** (and the reason why he plays with a dinosaur at all:
it is his digging buddy). All of this uses what exists: the emotes, `audio.voice`/`voiceVia`, `T.lookAt`, `tapScene`.

1. **It calls; the mystery answers.** At the start of each round the companion calls (`say('call')`), and the mystery
   answers from behind the clue with **its species' voice, muffled** (`audio.voiceVia(voice, stage, { lowpass })`: "a voice
   heard through something", made for the hollow log). Atmosphere and a light hint at once. Note: several look-alikes
   share a voice preset (roar: trex and spinosaurus; bellow: both horned faces; rumble: both long necks; grunt: stego and
   anky), so the sound helps at level 0 and gives nothing away between look-alikes later. Exactly the strength a hint
   should have.
2. **Charades: it acts the mystery out.** When he hesitates (8 s after the choices came; 12 s from level 3), or **at any
   time when he taps the companion** (a tap on it is now a hello; in this game it was "help me" until #215: now a pat, as everywhere), it acts out the
   mystery's family:
   - big meat-eaters: `roar`; horned faces: `huff` (a stamp and a head-down charge); long necks: a **neck stretch** (new
     emote, ~10 lines: head up high, slow sway); armour: a **tail swish** (new, ~10 lines, or `playbow` with the tail up);
     crests: a honk (`say('call')` with the head up); dome: `bonk`; small two-legged ones: quick `hop`s; therizinosaurus:
     `wave` with the long claws.
   - At level 0 that gives it away (fine: he waited 8 s); from level 1 it narrows three to two; at level 4 it says only
     "a crested one". The hint gets weaker exactly as the levels get harder, with no extra rule.
3. **It digs along.** In the dig round, every ~5 s while he is digging, its paw scoops away one patch near the key part:
   a print-shaped hole (`T.footSvg()` shape as the brush, `dab()` as it is), a scratch sound, its head bobbing down
   (`sniff`). It never digs alone (only while he digs) and never past the gate by itself. When he is stuck (the table's
   nudge, 20 s) it digs one big pawful right on the key part.
4. **It looks where he should look.** After a wrong pick it looks at the dimmed dinosaur, then back at the clue, and tilts
   its head (`peek`): "look again". It never shakes its head at him (that would read as a scolding).
5. **It finds the answer with him.** On the right pick it cheers, and the found dinosaur's call gets an answer from the
   companion (call and response). When the mystery was its own species: "It's me!" (spin, hop).
6. **The last help** (the table's nudge, 20 s): it sniffs and looks at the right portrait, which wiggles (as today's
   nudge on the right shadow).

---------------------------------------------------------------------------------------------------------------------

## 5. What the game tells us about his skill, and how the level moves

Signals per round (all measured, logged in `state()` for the tests and the owner):
| Signal | Meaning | Use |
| --- | --- | --- |
| right on the first try, no help | he knows it | score 1 |
| right after one wrong | half knew it, or slipped | score 0.25 |
| right after two wrongs, or after the charade/nudge | did not know it | score 0 |
| wrong within 0.7 s of the choices | rushing, not a lack of skill | not scored; longer gate next round |
| time from choices to the right pick | < 4 s confident; > 10 s hard even when right | a round > 10 s does not count towards a level up |
| tapping the companion for help | asked for help | the round scores at most 0.25 |
| dig: how far past the gate he dug before picking | needed more information | logged only (not used at first) |
| left in the middle with ≥ 2 wrong picks in this game | too hard | one level down |
| left in the middle with no wrong picks, twice in a row | bored | one level up |
| left otherwise | unknown (tired, dinner) | nothing |
| picked this game again straight after | it is fun | logged for the owner only |

The level (one number, 0–6, `save.games.whois = { level, recent: [last 6 scores], played }`):
- **up** one when the last 6 scored rounds average ≥ 0.75 (and at least 3 of them at this level);
- **down** one when the last 4 average ≤ 0.45;
- a new level clears `recent` (a fresh start at the new difficulty).
A random tapper averages 0.42 with 3 choices and 0.31 with 4, so he drifts to level 0 (right: he is not looking yet). A
child right two in three times first try sits at about 0.7 and stays; at three in four he climbs. Settles at roughly
65–75 % first-try, the same "he wins about two in three" feeling as the opponents.

Starting level for the lab: the higher of today's `shadow.level` and `floor(fossil.n / 2) - 1`, so the owner does not start
from scratch (lab records only: no migration of the child's save is involved).

---------------------------------------------------------------------------------------------------------------------

## 6. Build sketch

**New** `src/scenes/games/whois.js` (~400–450 lines), replacing `shadow.js` and the game half of `fossil.js`:
- `deal(level, own, rnd)` (pure, ~80 lines): the rounds `[{ kind, target: [sp, seed, stage], choices: [...], ob: { cover,
  flip, rot, baby, crop, missing, boulder } }]` from the family, distance and key tables. Reuses shadow.js's `deal`
  structure (own species first, shuffle).
- the answer row (~90 lines): shadow.js's `layout()` (row, or 2 × 2) and `tap()` turned round: the cards hold colour
  portraits (with outfits: `T.pics()` already gives them), `found`/`fade`/`wiggle` classes kept (and not the class `right`:
  shadow.md's lesson about the HUD).
- three **clue** objects with one small interface `{ el, ready(), easier(), reveal(done), tick(dt), stop() }`:
  - `shadowClue` (~60 lines): a `dinoSide` silhouette in the sunny frame; cover/flip/crop/baby by CSS transforms and a
    2-D bush or rock painted in front (spotdiff.js's rock and tree painters); reveal = crossfade to the colour side view;
  - `peekClue` (~50 lines): the colour side view in an overflow-hidden frame behind a rock, sliding out (CSS);
  - `digClue` (~150 lines): fossil.js's `start` (pointers, palm-friendly brushing), `build`, `dab`, `measure`, `buriedSpot`,
    `puff`, `placeSniff`, `reveal`, moved as they are; plus the gate on the key part, the waiting slots and the
    companion's paw.
- the companion script (~40 lines): call, charade map, look-again, "it's me".

**Moved**, not rewritten: `src/scenes/games/fossil-draw.js` with `skeleton()`, `drawSkeleton()`, `paintBed()`,
`paintSand()`, `brushSprite()` (~400 lines today; the review already asked to split fossil.js). Edits there:
- tag each pushed command with its `part` (head, neck, back, tail, legs, arms, extra): ~20 small edits, needed for the
  key-part gate, missing bones and the boulder;
- `drawSkeleton(…, { drop, rot })`: leave out a share of non-key commands; any rotation (fit the rotated bounds into the
  box: the code turns about the box's middle already, it only needs a smaller scale).

**Small additions elsewhere:**
- `icons.dinoSide(sp, seed, stage, silhouette)` in src/ui/icons.js (~25 lines, a copy of `dino()` with a side-on turn and
  no trim). Pre-warm the next round's pictures during the 2 s reveal (a snapshot costs ~50–100 ms in software WebGL).
- two emotes in src/dino/emotes.js (~20 lines): `stretch` (long neck), `swish` (tail).
- `tools/smoke-games-whois.mjs` (~120 lines): each clue kind starts; no choices before the gate; a wrong tap dims and
  locks for 1.2 s; the right tap advances; a synthetic smear opens the dig's gate; a game of 3 rounds ends in the party.
- a sim in `npm run check` (~80 lines): the random, body-plan and detail children of 2.2 against `deal()`.
- `index.js`: one import instead of two; `sw.js` offline list; `notes/games/` (a `whois.md` replacing shadow.md and
  fossil.md's game parts; the skeleton drawing notes stay).

**Size:** about +450 new lines, −200 (shadow.js) and fossil.js split in two. A day's work for the first playable version;
phase it:
1. Flip the shadow game (one mystery side-view shadow, three colour answers, the gate, the wrong-pick rules, levels 0–3).
   This alone fixes "far too easy" and can be played the same day.
2. The dig as round 3 (the gate on the key part, the waiting slots, choices, the reveal on the right pick).
3. The companion's jobs (call/answer, charades, digging along).
4. The harder obscurers (peek, close-up, baby, on its back, missing bones, boulder) and levels 4–6.

**Risks:**
- **Side views that do not read.** Some species may look odd exactly side on (the far legs hidden, a frill seen edge on
  becomes a line). Make a sheet of all 16 side silhouettes (grown and baby) before committing; fall back to a 3/4 view
  turned the *other* way (head left, `rotation.y ≈ 2.2`) if side on fails for a species.
- **Room on a phone.** The dig with a row of choices under it is tight on a landscape phone (the board is short). Lay the
  choices in a column beside the patch when the board is wide (w/h > 1.4), under it otherwise; reserve the space from the
  start (the waiting slots) so the sand canvas never resizes in the middle of a dig.
- **Length.** The dig's level ladder today makes it *longer* (a bigger skeleton, deeper sand), not harder. Drop that:
  difficulty is now about thinking (look-alikes, obscurers), and the dig's effort stays constant at about 25–40 s.
- **Upside down and the hop-in.** The living dinosaur is placed by the skull today; with rotation, place it by the patch
  edge.
- **Two hands.** The patch takes many pointers (digging); the answer row must keep the table's palm filter (`T.touched()`)
  so a hand resting on the cards while digging does not pick.
- **Too hard at the top.** Never stack a close pair with a heavy cover (written into `deal()`, checked by the detail
  child in the sim).

---------------------------------------------------------------------------------------------------------------------

## Questions for the owner
1. One game with the dig as the last round (A), or two games on one engine (B)?
2. Should a wrong pick show the wrong dinosaur's own shadow next to the mystery (a teaching moment), or is the head-shake
   enough?
3. The companion acting out the mystery: on its own after 8 s, only when he taps it, or both (proposed: both)?
4. Is "on its back, legs in the air" funny or confusing for him (proposed: try it at level 4)?
