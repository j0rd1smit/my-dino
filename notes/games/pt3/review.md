# Play test 3: adversarial review of the games' hints and playability (29 Dec 2026)

A fresh reviewer tried to break the nine games in the games lab (`/?try=games`), playing as the child, before they move
into the real game. It covers memory and tic-tac-toe (`src/scenes/table.js`), connect four, who is it, jigsaw, copy the
song, spot the difference and hide and seek.

**What it checks against:**
- The toddler rules: nothing may need reading, precise touches, or failing. The owner's exception for these games:
  losing is allowed, but never a dead end and never a punishment.
- The owner's wish for a wide range, from a 3-year-old to his father.

**The code under review:**
- HEAD `910fb65`, plus the coordinator's in-progress working-tree fixes for play test 3.
- The working tree includes: sweep 150 s, menu 90 s, a random partner, a random number of digs at random rounds, the
  jigsaw's white rim, linger and 240 s sweep, no sleeping pose in spot the difference, and the coach's "dig" hand.
- Where a finding depends on one of these, it says so.

**How it was checked:**
- **verified**: run in the node harness (`tools/sim/harness.mjs`, scripts below), or seen in a headless screenshot
  (`tools/shot.mjs`).
- **code**: read in the code only.
- happy-dom has no layout and a stub 2-D canvas, so nothing that depends on the dig's pixels was measured in node.

**Severity:**
- **blocker**: a child stuck, a crash, or a lost save.
- **major**: confusing, unfair, or nagging.
- **minor**: everything else.

**The scripts:**
- The node scripts live in `/tmp/claude-0/s/731410968978/scratchpad/pt3-review/` (scratch: may be cleared).
- Each is run as `node --import ./tools/sim/register.mjs <script>` from the repo root.
- They all use one helper, `lib.mjs`, below. The core of each check is quoted with its finding, so it can be rebuilt.

```js
// lib.mjs: a table in the 'games' scenario (slot=try, or labOn('games') is false), with taps that carry a pointerId
import { makeGame, hushConsole } from '../tools/sim/harness.mjs'; hushConsole();
export async function table(seed = 1) {
  const H = await makeGame({ scenario: 'games', seed, params: 'calm=weather,games&still=0&slot=try' }), { G, step } = H;
  G._checkMeter = () => {}; G.wishes.off = true; step(0.5); G.openTable(null, 'park'); step(0.3);
  await new Promise((r) => setTimeout(r, 100)); step(0.3);
  const ev = (type, el, x, y, id, b) => el.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true,
    clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: b }));
  const down = (el, x = 0, y = 0, id = 7) => ev('pointerdown', el, x, y, id, 1), up = (el, x = 0, y = 0, id = 7) => ev('pointerup', el, x, y, id, 0);
  const tap = (el, x, y, id) => { down(el, x, y, id); H.clock.t += 40; up(el, x, y, id); };
  return { ...H, T: G.table, down, up, tap };
}
```

---

## The table: shared by every game

### T1. The idle clock runs on through the dinosaur's turn, so a nudge fires the moment his turn opens (major, verified)
**What happens:**
- `T.idle` is reset only by his touches (`table.js:141`, `touched()` at `:393`).
- The nudge's latch `_nudged` is cleared on every frame that is not his turn (`table.js:914`,
  `} else this._nudged = false;`).
- So after a long turn by the dinosaur (memory at 15 pairs: streaks of several pairs), his idle clock already reads 20–30 s
  when his turn opens. The 20 s nudge (`:912`) fires in the very first frame of his turn, on a child who never waited.
- The same happens after any `busy` stretch. In who is it's dig, the nudge's paw opens the gate and the pictures pop in
  (busy); when busy ends, a second nudge wiggles the right picture straight away, which gives the answer away for free.
- At the old 45 s sweep, a long dinosaur streak could even sweep the game away. At 150 s it cannot, but the instant
  nudges remain.

**Reproduce** (`mem-idle.mjs`): memory, `save.games.memory = { s: 1, pairs: 15, … }`. A keen child taps a random free card
1 s after each turn opens. Wrap `T._nudge` to log `T.idle`.
- Over 10 games, his idle clock read up to **30.4 s** as his turn opened.
- **4 nudges** fired at the start of his turn, on a child who never waited more than about 1 s.

**Fix:** set `this.idle = 0` and `this._nudged = false` when his turn opens (in `_next()` when turn becomes 0) and on the
falling edge of `busy`. Count idle only while it is his turn and not busy (`if (turn === 0 && !busy) this.idle += dt`).

### T2. A stuck child gets one short hint, then silence (major, verified)
**The two hint clocks each fire once:**
- The idle nudge (`table.js:912`) fires once per untouched stretch.
- The progress hint (`table.js:847`, `!s.stuckHint`) fires once per right step.

**What a stuck child gets:**
- A child who sits and looks gets one wiggle of about 0.5 s (who is it) or one glow of 2.4 s (spot the difference) at
  20 s. Then nothing for over two minutes, until the sweep at 150 s puts the game away.
- A child who keeps touching but cannot find the next step gets a single hint and then never another. The game never ends
  either, because his touches keep resetting the sweep.

**Reproduce** (`spot-stuck.mjs`): spot the difference, rung 0. Wrap the plugin's `nudge` to log the time.
- (a) He never touches: one hint at 20 s, then nothing; the game is put away at 150 s.
- (b) He taps a wrong place every 3 s: one hint at 35 s, then **no other hint in 5 minutes**, and the game is still
  running.

**Fix:** one shared hint ladder in the table. Each step re-arms the clocks, and the ladder escalates instead of going quiet:
1. At 20 s: the friend looks, and the target breathes.
2. About 15 s later: it glows, and the friend points or walks there.
3. About 20 s later: the friend does it with him (it turns the card, places the piece, digs the spot). In a game that
   counts, this is a "helped" step.

The progress clock should re-arm every `stuck` seconds, not once per right step.

### T3. A palm (two fingers together) makes a move (major, verified)
**What happens:**
- `PALM_MS` is meant to make "two fingers down this close together: neither counts" (`table.js:42`).
- But `palmUntil` is set only when the second finger lands (`table.js:139`). The first finger's pointerdown has already
  gone to the card or cell and acted.
- `notes/games/README.md` claims a palm does nothing. That is not true.

**Reproduce** (`palm.mjs`):
- Tic-tac-toe, child first. `down(cells[0], id 21)`, then 50 ms later `down(cells[8], id 22)`, then lift both. His mark
  stands on square 0 (`board [0,null,…]`).
- Memory: the same on `cards[0]` and `cards[1]`. Card 0 turns over (`up [0]`).
- The same path (`T.touched()` is true for the first finger) applies to connect four's columns and who is it's pictures.

**Fix:** commit a tap only on pointerup, or after `PALM_MS` with no second finger down. Before that, give feedback only
(press-in). Correct the README's claim.

### T4. The close-up of the friend is inconsistent between species and sizes (major, verified)
This is the owner's "sometimes awfully close, sometimes normal".

**The cause:** `frame()` sizes the shot from the body's height and from `headLen * s * 1.8` (`table.js:232`). It knows
neither the head's real width (frill, crest, dome) nor where the face sits on a long neck.

**Measured** (`closeup.mjs`: the head's projected width as a share of the friend's column, landscape phone 844 × 390):

| Species | Stage 0 | Stage 1 | Stage 2 |
| --- | --- | --- | --- |
| Triceratops | 55 % | 94 % | **108 %** (the frill is cut) |
| Pachycephalosaurus | | | 74 % |
| T. rex | | | ≈ 63 % |
| Brachiosaurus | 51–63 % | | |

The Brachiosaurus's face also sits high, at 29–41 % of the column's height.

**Screenshots:**
- `tri-phone.png`: a Triceratops at stage 1 at memory. The face fills the column, and the frill is cut on both sides.
- `brachio-phone.png` and `brachio-sad-*.png`: a baby Brachiosaurus is a small face at the top-left corner, and the neck
  fills the column.
- `c4-phone.png`: a Brachiosaurus at connect four, where only one eye and part of the head show, cut by the board.

Feelings are hard to read in both extremes.

**Fix:**
- Frame from the head's bounding box: project the head bone's skinned vertices, or a per-species `faceBox` in `dims`, so
  that it includes the frill or crest.
- Aim at the face, not the chest, and clamp the face to about 45–60 % of the column's width.
- Add a dev sheet of every species × stage at the table on phone and tablet sizes, checked once.

### T5. A finished picture that lingers goes away under a finger held still (minor, code, working tree)
- `_endTogether` lingers while `this.idle < LINGER` (5 s).
- A finger held still on the picture sends no pointermove, so the jigsaw's finished picture leaves after 5 s even while
  he is pressing on it.

**Fix:** also linger while any finger is down (`this.downs.length`).

### T6. The random partner ignores the dinosaur he just tapped (minor, code, working tree)
- The new `_partner()` dropped `G.selected`.
- A child who tapped a dinosaur in the park and then the table button gets a random other one, not the one he chose.

**Fix:** use `G.selected` if it is here, else pick at random among those who are not the last partner.

### T7. A reload, the ✕ and night (minor, code)
- **A reload mid-game** loses the game silently, with no level move. That is acceptable.
- **The ✕ during the finale** counts as finished. That is fine.
- **Night** cannot fall at the table or in hide mode, because `setNight` is only reached from the moon button. No race
  was found.

---

## Memory

### M1. The dinosaur forgets cards it has just seen, worse than a blind guess at low skill (major, verified)
**Reproduce** (`mem-end.mjs`): a pure `opponent.js` run. With 2 pairs left and every card seen, the dinosaur's turn
**misses** this often:

| Skill `s` | 0.02 | 0.2 | 0.4 | 0.6 | 0.8 | 1.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Misses | 97 % | 72 % | 44 % | 21 % | 5 % | 0 % |

- With 3 pairs left the numbers are about the same.
- A blind random pick misses 67 % (with 2 pairs left), so below s ≈ 0.3 it plays worse than chance.
- This is the owner's "two pairs left, it had seen all, and still got it wrong".

**The cause:**
- `secondCard` deliberately throws away the known match with chance 1 − s (`opponent.js:100`:
  `if (rnd() > skillNow(g)) pool = miss`).
- Recall is re-rolled for each card on every turn, with no weight for how recently it was seen (`opponent.js:77`).
- Together these make visible "deliberate" misses on cards the child watched it turn one turn ago.

**Fix:**
- Make misses look honest. Forget *old* cards (recall weighted by how many turns ago a card was seen), and never avoid a
  match it knows.
- Set an endgame floor: with ≤ 3 pairs left, it remembers the last 2 turns' cards.
- Tune the level with "how many turns it remembers" instead of "chance to throw".

### M2. The nudge wiggles a random card (minor, code)
- This reads as "your turn" and is fine for that.
- There is no first-time showing of how to turn two cards. The tutorial in `notes/games/README.md:174` is not built.

### M3. Card sizes are fine (no problem)
At 15 pairs on a 740 × 360 phone a card is 49 × 63 px (`sizes.mjs`), above the 44 px floor.

---

## Tic-tac-toe

### X1. The top is too weak for an adult (major for the range, code)
**At the top skill** (`tttMove`, `opponent.js:163–177`, s = 1):
- It takes its own win 90 % of the time and blocks 85 %.
- It takes the middle when free, else a random free square.
- It has no fork defence and no corner reply, so an adult wins almost every game with corner, opposite corner.

**At the bottom** (s = 0.1), it takes its win 36 % and blocks 22 %, which is fine.

**Fix:** add rungs above s = 1 that play perfectly (minimax on 9 squares is trivial), so a strong player draws every game.
Win is 100 %, block 100 %, plus fork making and fork blocking. Let the staircase climb into them only after a streak of
wins and draws.

### X2. The nudge may wiggle a losing square (minor, code)
It wiggles a random free cell. That is fine as "your turn", but it can point at a losing square.

---

## Connect four

### C1. His counters and the dinosaur's look almost the same (major, code plus screenshot)
- The counters are `#fff7d6` (his) and `#fff0e0` (its): two near-identical creams (`src/scenes/games/connect4.js:141–142`),
  told apart only by the small picture inside.
- In `c4-phone.png` a line of four is hard to see at a glance, which also matters for seeing the dinosaur's threat.

**Fix:** give each side one strong colour (his colour / its colour, also as a ring), and draw a bold line through a won
row.

### C2. Turn cues are weak (minor, code)
- On his turn the columns do not breathe. Only memory's cards (`gcard`) and tic-tac-toe's squares (`gcell`) do.
- The cues are the dimmed board on its turn and the badge glow.
- The nudge wiggles a random column.

**Fix:** columns breathe at his turn, and a ghost counter hovers above the column under his finger.

### C3. The top is far from adult-strong (major for the range, code)
- At s = 1 (`connect4.js:44–58`) it wins 90 % and blocks 85 %.
- It looks ahead one move, and only with chance s. It prefers the middle 60 % of the time, else random.
- An adult beats it routinely. The owner's father is not served.

**Fix:** rungs above 1 with a real search, for example 4–6 ply minimax with threat counting, a few hundred lines at most,
reached only after a run of wins.

### C4. Touch targets are fine (no problem)
The column is 49 px wide on a 740 × 360 phone and 56 px on 844 × 390, the full height of the board (`sizes.mjs`).

---

## Who is it?

### W1. The dig does not show how to dig (major, code; partly fixed in the working tree, verified in a browser)
**At HEAD:**
- The first dig only sparkles the telling part at 1.2 s, and the friend peeks at it (`whois.js:228`). That shows
  *where*, not *how*.
- The friend digs along only while his finger is down (`whois.js:253`).
- A single tap dabs at strength 0.21 with a soft brush (`whois.js:195`, `:303`). On sand that is barely visible, so
  tapping looks like nothing happens.
- The first real demonstration was the paw at the 20 s nudge.

**In the working tree:**
- The coach's rubbing hand ('dig', learned after two digs) and a friend's pawful at 2.4 s were added.
- `dig-first.png` (1180 × 820, the dig dealt first) shows the hand rubbing over the sand on every check in the first
  5 s at the table. The coach's `_blocked` does not stop it in table mode.

**Not seen:** the 2.4 s pawful's dug patch did not show in the screenshot taken about 6 s after the start. Check that it
actually digs (the timer is tagged with the game kind, and the clue may restart).

**Remaining fixes:**
- Make the first dab of each touch strong (about 0.5) with a puff of sand, so a tap visibly does something.
- Put the hand over the telling part rather than the middle.

### W2. A child who points at the clue and picks fast is taken for a random tapper (major, verified)
**What happens:**
- During the look (1.2 s) the table is `busy` (`whois.js:402`), so any touch counts as "a tap while it was not his turn".
- A child who knows the dinosaurs naturally points at the mystery ("that's a stego!") and then picks quickly.
- Two touches on the clue in each of two quick rounds make 4 early taps, which sets the `early` sign. A median reaction
  under 0.6 s sets `fast`. Two signs make `random`: no star, and the level does not move.

**Reproduce** (`whois-keen.mjs`): level 2. In each quick round he taps the clue picture twice while it is looked at, then
taps the right picture `react` s after they are all in.

| React | Result |
| --- | --- |
| 0.4 s | seed 3: `random=true why=early,fast star=false y=0`. The other seeds: `why=fast`, star paid. |
| 0.8 s and 1.5 s | seed 3 still gets `early`, but one sign alone is harmless. |

A keen child who does not touch the clue is never flagged (`whois-keen2.mjs`: 0/8).

**Fix:** a touch on the clue itself is looking, not a pick, so do not count it as early. Count only taps on the choice
slots or the empty board during the look.

### W3. The hints come once and briefly (major, code; the cross-game T2)
- The charade comes once per round, at 8 or 12 s of hesitation (`whois.js:485`, `:610`).
- The idle nudge wiggles the right picture for 0.45 s, once (`whois.js:598`).
- Then nothing until the sweep.

**Fix:** the shared ladder in T2. Its last step is the friend walking to the right picture and nuzzling it.

### W4. The skeleton is always in the same place and the same way round (minor, code)
- The dig's skeleton is always centred in the patch at about 84 % × 80 %. Only the harder levels tilt it, and it is never
  mirrored (`fossil-draw.js:309` flips only for "on its back").
- So the telling part is always in the same place. This is the owner's "always in the same location". With up to all
  rounds as digs now (working tree, `whois-deal.js:89–91`), it gets repetitive faster.

**Fix:** a random mirror (head left or right), a random offset of ±10 % inside the patch, a random scale of 0.8–1, and the
baby, small and big skeleton (stage) as a ladder step.

### W5. A slow random guesser keeps his star (minor, verified; acceptable)
**Reproduce** (`whois-rand2.mjs`, 48 games): he waits 1.5–3 s, then picks a random picture that is not dimmed.
- Flagged as random: 0/48. Star paid: 48/48.
- His level does go down, though, so he lands on the easy rungs. Instant random tappers are always flagged.

**Fix:** none needed, beyond counting `chance` on the first pick of each round only.

### W6. Many digs make a game long (minor, code, working tree)
- With 1 to all rounds as digs, a 4-round game with 4 digs is about 2 minutes, at 25–35 s per dig.
- `SKILL.T` assumes one dig. The comment says `adjust` scales it.

**Fix:** check that a long all-dig game does not read as "slow" to the level rule, and consider capping digs at
`rounds − 1` at the bottom rungs.

---

## Jigsaw

### J1. A child who taps but never drags is stuck for good (blocker, verified)
**What happens** (rung 0, 4 pieces of 142 px, snap 64 px):
- The hint ladder: at 20 s idle the slot glows, then at 45 s the friend's footprints walk the piece towards its place.
- But the walk stops at `keep = max(0.6 p, d · 0.25)` (`jigsaw.js:312`), **0.96 of a piece** from its place. That is
  outside the snap (`g.snap · p`, 0.45 of a piece, `jigsaw.js:250`).
- A tap on the hinted piece (a press and a lift) is a drop where it lies. The piece is on the frame but not on its place,
  so it counts as a mistake (`jigsaw.js:258`) and **slides away** to a free cell 2.25 pieces off (`:259`).
- Later hints do not move the piece again once it is within `keep + 4` px.

**Reproduce** (`jig-tap.mjs`): start the jigsaw, wait for `g.hint === 2`, then every 3 s `tap(g.hintX.el, …)` for 3
minutes.
- Result: **0/4 placed, 10 hints, 59 frame misses, the game still running, no sweep** (he is touching).
- His only way out is the ✕.

**Fix:**
- The ladder's last step puts the piece in, a helped piece, with the friend nudging it home.
- A tap on a hinted piece within 1 piece of its place snaps it in.
- A tap that does not move the piece is never a mistake and never sends it off the frame.
- The first time, show the drag with the coach's 'glide' gesture from the piece to its place.

### J2. Snapping needs precision on a phone, and a near miss is punished (major, verified by computing)
**Measured** (`jig-phone.mjs`, from the rung's plan): piece size and snap distance by rung.

| Screen | 2 × 2 | 3 × 3 | 4 × 4 | 5 × 5 |
| --- | --- | --- | --- | --- |
| 844 × 390 | 97 px, snap 44 | 70 px, snap 28 | 57 px, snap 23 / 20 | 45 px, snap 16 |
| 740 × 360 | 84 px, snap 38 | 64 px, snap 26 | 52 px, snap 21 / 18 (stays 4 × 4) | |
| 1180 × 820 (tablet) | 166 px, snap 75 | 119 px, snap 48 | 97 px, snap 39 / 34 | 75 px, snap 26 (6 × 6: 67 px, snap 23) |

**What goes wrong:**
- A drop has to land within 16–23 px of its place at the mid rungs on a phone.
- A near miss that lands on the frame counts as a mistake and slides the piece back out (`jigsaw.js:258–259`), which is a
  small punishment for nearly right.

**Fix:**
- Make the snap at least max(0.45 p, 30 px).
- A piece dropped on the frame within one piece of its place goes in.
- Any other drop on the frame stays where it was dropped (no slide, no mistake), unless it covers another piece.

### J3. A piece that is sliding cannot be grabbed (minor, code)
A grab on a sliding piece is ignored, with no answer (`jigsaw.js:204`).

**Fix:** let it be caught mid-slide.

### J4. A resize re-plans the puzzle (minor, code)
A resize or rotation re-plans the layout. On a phone this can briefly give pieces under `MIN_PIECE` until the next plan.
Not reproduced.

---

## Copy the song

### G1. A first-timer who explores is out in 20 seconds (major, verified)
**What happens:**
- There is no showing of "now you copy it". At his turn the dots empty and the first dot breathes; the first stone glows
  only after a miss or after 20 s untouched.
- A 3-year-old who taps stones to explore misses three times, and the game ends "kindly" (`song.js:133`, `REPLAYS`).

**Reproduce** (`song-explore.mjs`): he taps a random stone 2 s after each of his turns opens, 6 seeds.
- In 4 of 6 games it ended after **19–22 s with 0 tunes copied**. The other two lasted 39–46 s with 1 tune.
- The party is the same, but nothing was learned, and the level goes down from a rung that was right.

**Fix:**
- In the first games, the friend plays the tune and then *taps along* with him: the next stone glows at his turn (follow
  the light) until he has copied two tunes alone.
- After two misses on a tune, make it shorter by one note before ending.
- End after three misses only once he has copied one before.

### G2. A tap while the tune plays gets almost no answer (minor, code)
- It gets a boop at gain 0.12 and nothing to see (`song.js:157`).
- A toddler tapping along thinks the stones are broken.

**Fix:** the tapped stone shimmers faintly, and the friend gives a "shh, listen" ear-tilt the first times.

### G3. The top is easy for an adult (minor for the range, code)
The top is 9 stones and tunes of 5–7 notes. Simon goes much further.

**Fix:** an open-ended top, where the tune keeps growing until a miss and the tempo rises a step every few notes.

---

## Spot the difference

### S1. Random tapping wins, and is paid a star (major, verified)
**Reproduce** (`spot-rand.mjs`): 6 seeds × rungs 0, 3 and 6. He taps 1–2 times a second at random points on either
picture.
- **Every game finished**, in 7–90 s and typically 10–30 s, including the top rung's 6 differences.
- **It was never flagged as random**, and a star was paid every time.

**Why the random-tap signs never fire:**
- Only `chance` can hold.
- `rate` needs more than 3 taps a second.
- `early` and `fast` cannot fire, because it is always his turn.

**Why random taps hit so often:**
- The hit circles cover 30–40 % of a picture (`CHANCE`, `spotdiff.js:71`; `MIN_R = 0.13`, `spotdiff-pic.js:26`).
- A tap on a ring already found counts as neither right nor wrong (`spotdiff.js:32`).

**Fix:**
- Make a flurry of misses (for example ≥ 6 misses for each find) a sign on its own for this game.
- Shrink the circles at the higher rungs (the 64 px floor only matters at rung 0).
- After 3 misses in 2 s, the pictures "blink" closed for a breath, as a playful pause and not a punishment.

### S2. A stuck child gets one hint per difference (major, verified; the cross-game T2)
See T2 (`spot-stuck.mjs`):
- Still: one glow at 20 s, then nothing until 150 s.
- Tapping wrong: one glow at 35 s, then nothing for 5 minutes.

The glow lasts only 2.4 s.

### S3. No first-time showing (minor, code)
There is no first-time showing of "the two pictures are different; tap where". The first hint comes at 20 s untouched or
35 s of looking (`spotdiff.js:83`).

**Fix:** in the first game, the friend points at the first difference after about 5 s: it glows on both pictures at once.

---

## Hide and seek (in the park)

### H1. Rotating the tablet can put a hider off screen (minor, code)
- Hiding spots and hiders are chosen for the camera's aspect at hide time.
- Rotating a tablet mid-round can put a hider off screen or under the ✕.
- The ladder's last step, where the hider pops out, still ends the round, so it is never a dead end.

**Fix:** re-check the spots on resize, and move off-screen hiders to the nearest on-screen spot.

### H2. The owner's known points (not re-reported)
- One dinosaur stays behind and looks like the seeker.
- Found dinosaurs get stuck behind rocks on their way home (`goTo` home can stop outside the fence; the next hide
  teleports them).
- There is no visible count of rounds or of hiders left.

The code read agrees with all three. **Fix:** walk home via the free path, and teleport if not home after 5 s.

---

## Cross-game problems

1. **Hints fire once, then stop** (T2, W3, S2; in the jigsaw, the last step falls short, J1). No game has a ladder that
   ends with the friend doing the step *with* him. A frozen child gets 0.5–2.4 s of hint in 150 s, and a touching child
   stuck on a step gets one hint and then nothing, forever.
2. **The idle clock and the nudge latch ignore turns** (T1). Nudges fire on a keen child the moment his turn opens, and
   who is it gives its answer away after the gate.
3. **A palm acts** (T3). The first finger of every palm makes a move in memory, tic-tac-toe, connect four and who is it.
4. **The random-tap rule fits few games.**
   - It misses games where it is always his turn and the hit area is large (spot the difference, S1).
   - It flags a keen child who points at the clue (W2).
   - `rate > 3/s` is above a toddler's random tapping (1–2 taps a second).
5. **First-time showing is mostly missing.**
   - Only the dig now has a hand (working tree).
   - Not built: song "now you" (G1), jigsaw drag (J1), spot the difference "tap where" (S3), memory and tic-tac-toe.
   - The README's plan ("a tutorial for each step", `notes/games/README.md:174`) is not built.
6. **The tops are too low for an adult.** Tic-tac-toe (X1), connect four (C3), copy the song (G3) and spot the difference
   (S1: random tapping finishes the top) cannot challenge the owner's father. Who is it, jigsaw and memory at s = 1 are
   closer.
7. **Framing of the friend** (T4) depends on species and stage, so feelings are unreadable at both extremes.
8. **The notes have drifted from the code:**
   - `notes/games/README.md:77`: "a palm … does nothing" (false).
   - `notes/games/whois.md:43`: "45 s: the table puts the game away" (now 150 s).
   - `notes/games/whois.md:62`: the heading "The dig (round 3)" (now random rounds).
   - `notes/games/README.md:246`: the jigsaw's "90 s sweep" (now 240 s).

---

## Top 10

1. **J1 blocker:** in the jigsaw, a child who taps but never drags is stuck forever. Hint 2 leaves the piece 0.96 of a
   piece off, and a tap sends it away (0/4 after 3 minutes, verified).
2. **T2 major:** every hint fires once. A frozen child gets one glow in 150 s, and a touching stuck child gets one hint
   and then nothing, forever (verified).
3. **S1 major:** spot the difference is won by random tapping at every rung, never flagged, with a star paid (verified).
4. **M1 major:** the memory dinosaur misses a pair it has seen 72 % of the time at s 0.2, worse than a blind guess,
   because it deliberately throws the match (`opponent.js:100`) (verified).
5. **T1 major:** the idle clock runs through the dinosaur's turn, so nudges fire the moment his turn opens, and in the dig
   the answer wiggles right after the gate (verified).
6. **G1 major:** copy the song ends kindly after about 20 s for a first-timer who explores. There is no "now you" demo
   (4 of 6 games had 0 tunes, verified).
7. **T4 major:** the close-up is inconsistent. The Triceratops head is 94–108 % of the column, and a Brachiosaurus is an
   eye or a small face on a neck (verified, screenshots).
8. **T3 major:** a palm's first finger makes a move in memory, tic-tac-toe, connect four and who is it. The notes say it
   does nothing (verified).
9. **W2 major:** who is it flags a keen child who points at the clue and picks fast as random: no star, no level up
   (verified).
10. **X1/C3 major (range):** tic-tac-toe and connect four top out at 90 % win and 85 % block with no lookahead. An adult
    beats them every game, so the father is not served (code).
