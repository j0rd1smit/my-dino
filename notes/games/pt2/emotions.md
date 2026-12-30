# The dinosaur's feelings in the games: a proposal (brainstorm, play test 2, sections B, C, G)

**Built, wave 1 (28 Dec 2026):** priorities 1, 2, 6 and 7, and the pieces wave 2 needs for 3–5 (see "What was built"
at the end: where the build differs from the sketches below, and why).

Author: character animation and emotion design. Written against the code as of 28 Dec 2026
(`src/dino/emotes.js`, `src/scenes/table.js`, `src/scenes/games/{connect4,song,hide}.js`, `src/dino/{opponent,connect4}.js`,
`src/engine/audio.js`, `src/world/fx.js`, `src/dino/actor.js`).

## 0. What the code does today, and why it reads as "too happy" and "cut short"

Facts from the code that drive the proposal:

- **Only the head and chest are in the picture at the table** (the comment above `lose` says so). Tail channels
  (`tailWag`, `tailLift`) are not seen there. So every feeling at the table has to be in `brow`, `lidU`/`lidL`, `jaw`,
  `lookPitch`/`lookYaw`, `headTilt`, `shake`, `nod`, `squash`, a little `crouch` and `bodyRoll`, plus particles at the
  head and the voice. The head dips at most about 0.25 (a Triceratops' frill hides its eyes further down).
- **`lose` is 4.4 s, but the sad part is only about 2.2 s.** The droop ramps in from u 0.08 to 0.2 (0.35–0.9 s) and is
  gone by u 0.56–0.64 (2.5–2.8 s). At 2.6 s it already giggles, at 3.3 s hearts and a happy sound. Then the end screen
  stops at 5.0 s and **`showMenu(last)` plays `hop` at once** ("again?"). So he sees roughly 2 s of sad and then about
  3 s of giggle, hearts, hop. That is the "cut short" and the "too happy even if they lose".
- **Nothing happens during the game except for pairs and misses.** In tic-tac-toe the dinosaur plays `peek` after his
  mark and nothing after its own. In connect four there is no reaction during the game at all. There is no "thinking",
  no "uh-oh, you can win", and no "you blocked me". The README already lists these as still open: a thinking face,
  "foiled", a goodbye wave, a comic flop after three losses, nods while his pile is counted.
- **Its turn** begins with `say('sniff')` (three short sniffs as "hmm") and a look at the target, and that is all.
- **`shake` is a fixed 2 Hz wobble** (`model.js`: `C.shake * sin(t*13) * 0.4` rad of yaw). It cannot do a slow sad
  "no", and its peak is 0.4 rad. **An emote can add `P.lookYaw`**: the pose is reset every frame, the emote ticks, and
  `_look` *adds* the look on top (`P.lookYaw += …`). So a big or slow head shake can be keyed straight onto `lookYaw`.
- **A `dance` emote exists already** (4.2 s, two bounces a second: `hopY = max(0, sin(t·4π))`, a period of 0.5 s,
  body roll, head tilt, arms, a note particle every 0.7 s). `bop` exists too (3.2 s of head bopping, no sound). So a
  song gap of **0.5 s per note lands one note on every bounce** of the existing dance.
- **Particles:** `hearts`, `stars`, `sparkle`, `puff`, `notes`, `confetti`, `drops` (blue crumbs), `tears` (a blue drop
  sprite with a white outline, `TEX.tear`). No sweat yet. The notes say "no tears": tears mean it is hurt.
- **Voices:** `aww` (soft falling whine), `uhoh`, `hmpf`, `grr`, `no` (two syllables, down), `giggle`, `chirp`,
  `happy`, `purr`, `sniff`, `ow`. No sigh, no gulp, no "hmm".
- `say()` drops a voice within 0.25 s of the last one (`sayCool`), so two voices in one moment must be 0.3 s apart.
- **Hide and seek hints today:** at 14 s without a find, then every 10 s (`HINT_AFTER`, `HINT_EVERY`): the counter
  sniffs and walks a step towards a hider, and the hider's tail wags. From the 2nd hint the hider giggles. At hint 4
  (`POP_AFTER = 3`) it pops out by itself (`_found`, `helped`). A hider lies with `P.crouch = 1`, so a peek is a
  partial un-crouch.
- **Copy the song, wrong note:** the wrong stone sings its own note, `peek` (a head tilt) at 0.5 s, and the replay
  starts at 1.3 s. There is no sound of its own and no "listen!".

## Principles (the toddler rules, applied to feelings)

1. **One clear feeling per moment, readable in silhouette and from the face alone.** Exaggerate: make it 1.5–2 times
   what an adult would do. Hold the key pose (the "hold" is what makes it read) for at least 0.6 s for a quick
   feeling and 2.5 s or more for the big end feelings.
2. **Pose first, sound second, particle third.** A child who isn't looking hears it. A child who looks sees it without
   the sound. The particle is the label ("sweat", "hearts", "notes").
3. **Feelings are about the board, never about him.** It is nervous about the square or column, glad about its line,
   sad about his pile. It never looks at him as if he did something wrong.
4. **Everything ends warm, facing him** (the existing rule), but **sad gets its full time first**. Warmth is the
   ending, not the middle.
5. **Never gloating, never hurt.** No roar at him, no tears, no buzzer, no red, no long sulk turned away from him.
6. **Feelings inform play.** Nervous means "look, you can win here", and eager means "careful, it can win". This is
   the owner's "good feedback for the player to pay attention".

## 1. The feelings map for a two-player game

The **engine** for this: a small *mood layer* (a held feeling while the other player thinks) plus short *emotes* (a
moment). The table decides which moment it is. Plugins (connect four) report moments through one table call
(`T.feel(kind, elm)`), so the caps live in one place (see "Rules").

### 1a. Moment by moment

| Moment | What he sees (pose, sound, particle) | Length | Detection |
| --- | --- | --- | --- |
| **Its turn: thinking** | `think`: head tilt 0.25, eyes up and to the side (`lookPitch −0.12`), a slight concentrating brow (`brow 0.25`), a closed mouth that "chews" (`jaw 0.04 + 0.03·sin`). Its look goes to 1–2 candidate squares or columns before the chosen one (the table moves `lookTarget`). A soft "hmm" (new voice `hmm`) every other turn; the other turns are silent. | 0.6–1.2 s (longer when it has to block or has a real choice) | Its turn (`_next` with turn 1). Connect four: `C.move` already knows the candidates (`winning(b,1)`, `winning(b,0)`, `safe`). |
| **"Aha, I remember!"** (memory) | `aha`: eyes pop wide (`lidU 0`), brows up (`brow −0.4`), a quick double nod, a small sparkle over the head, a short `chirp`. Then it turns the second card briskly. | 0.7 s | `O.secondCard` picked the partner from `know` (it remembered). |
| **Not sure** (memory) | The `think` tilt held, a slower point at the second card (0.9 s instead of 0.6). | +0.3 s | `secondCard` guessed (no partner in `know`). |
| **His good move** | Memory: `ooh` (exists), with `envy` first on a streak (exists). Tic-tac-toe and connect four, when **he blocks its line**: `foiled`, an "oh!" with the jaw dropping, brows up and eyes wide, then a comic `hmpf` and a double head shake, then a nod for him ("good one"). | 1.3 s | Tic-tac-toe: before his move `w = finishing(b,1)`, and his mark lands on `w`. Connect four: `w = winning(b,1)` before his drop and his column `=== w`. |
| **His threat** (he makes two in a row and a gap, or three in a row) | `ooh` "oh!" (wide eyes) and then straight into `think` on its turn. Most of the time it will block, so the reaction stays short. | 0.6 s | After his move: `finishing(b,0) >= 0`, or connect four `winning(b,0) >= 0`. |
| **Its mistake: "he can win next move"** | `gulp` (eyes wide, a swallow dip, a gulp sound, **one sweat drop flicked off the top of the head**), then the **`nervous` mood** for his whole turn: wide worried eyes (`brow −0.7`, `lidU 0`), a small fast fidget (`bodyRoll ±0.05` at 3 Hz, a little `squash` bob), the head **darting** between the dangerous square or column and him (the table moves the look target every 0.8 s), and another sweat drop every 2.5 s (3 at most). Silent after the gulp. | Until he moves | Its move is done and `finishing(b,0) >= 0` (tic-tac-toe) or `winning(b,0) >= 0` (connect four). Connect four also: its piece made a landing for him right on top (that is the same test after its move). |
| **…he takes it (he wins)** | The nervous mood ends into the end's `lose` (below). | | |
| **…he misses it** | `phew`: an exhale puff from the mouth, shoulders sink (`squash −0.05`, `crouch 0.1`), lids soften (`lidU 0.4`), a new `sigh` voice at low gain. **No smile, no hop** (it must never look pleased that he failed). | 0.9 s | He moved, and the square or column from before was not his move. |
| **It can win next move** | The **`eager` mood** while he thinks: smiling eyes (`lidL 0.55`), mouth a little open (`jaw 0.18`), a tiny bounce (`hopY` 6 % of the hop height at 2.5 Hz), it leans in (`lookPitch +0.1` at the board). On the lower rungs its eyes flick once to its winning square or column (a tell: the child learns to look there); on the upper 40 % of its ladder no flick, only the face (rule 5). | Until he moves | His turn, and `finishing(b,1) >= 0` or `winning(b,1) >= 0`. When **both** sides can win, `nervous` wins (it is the more useful signal for him). |
| **It is about to win (its move wins)** | A 0.4 s "ooh!" hold before it drops (`lidU 0`, `jaw 0.3`, `squash −0.04`), then the drop. Never a look at him first. | +0.4 s | Its chosen move `=== finishing(b,1)` or `winning(b,1)`. |
| **Its miss** (memory) | `oops`, `giggle` or `hmpf` in turn (exists). Plus, when it **showed him a pair**: `gulp` and the `nervous` mood on his turn, eyes on the card it just showed. | 1.0 s, then the mood | See "Memory" below. |
| **He wins** | **`sad`** (new `lose`, 6.0 s, the timeline below), then warm. | 6.0 s | `_end`, r > 0. |
| **It wins** | `glad`: a small "yay" (a little hop, `jaw 0.4`, `lidL 0.7`), at once a turn to **his** pile with an impressed nod ("you did well too"), a nuzzle and hearts for him. No look-at-me hold, no second hop. | 2.6 s | `_end`, r < 0. |
| **A draw** | `huff`, `giggle`, `cheer` (exists). Add: both badges shine (exists). Optional: a "paw up" at the end as a high five. | 3.8 s | r === 0. |
| **A long game** | See "the long game" below: small *life* (glances, blinks, a stretch) so it is not a statue, and **never a yawn** during a game (a yawn means "this is boring", and it is already used for the 45 s sweep). | | Memory: more than 10 turns; connect four: more than 20 moves; or 60 s played. |

### 1b. The sad when he wins: `sad` (it replaces `lose`)

The owner: "the sad on losing is cut short". The fix is not "sadder": it is **longer and clearer, then warm**.
That means a 2.8 s readable sad block (instead of 2.2 s that is already dissolving), the giggle removed from the
middle, and the menu's "again?" hop moved away from right after it.

| Time (6.0 s total) | Beat | Channels, sound and particles |
| --- | --- | --- |
| 0.0–0.5 | **The look:** it looks at his pile (the table's `_lookAt(this.mine)` as now). Eyes widen for a moment ("oh…"). | `lidU 0`, `brow −0.3`, `jaw 0.15` |
| 0.5–1.1 | **The droop:** the head sinks, brows tilt sad, lids get heavy, the shoulders sink. | `brow −1`, `lidU 0.4`, `lookPitch +0.22`, `crouch 0.22`, `jaw 0.04` (mouth closed); `aww` at 0.6 s |
| 1.1–2.3 | **A slow "no, no"** (the hold, the most readable part): two slow sweeps of the head, sad face held. | `lookYaw = 0.28·sin(2π·0.8·t)`, so 2 sweeps in 1.2 s (slow, not the 2 Hz `shake`); `headTilt 0.12` with the sway |
| 2.3–3.3 | **The sigh:** a breath in (`squash +0.04`), then out (`squash −0.06`, the chest deflates). | new `sigh` voice at 2.5 s; `puff` from the mouth (2, grey, 0.3) at 2.7 s |
| 3.3–3.9 | **Still sad, eyes come up to him** (the table's `_lookAtHim()` at 3.4 s instead of 2.9 s). The brows stay sad: "you won…". | `brow −0.8`, `lidU 0.3`, `lookPitch` easing to 0 |
| 3.9–4.4 | **Shake it off:** a little shiver of the head and chest, like `shiver` but short, and the face clears. | `wiggle 0.8`, `shake 0.3`, brow and lids ramp to 0; a small `hmpf` (a good-natured "oh well") |
| 4.4–5.2 | **Good sport:** a smile, two nods for him, a paw up (free-armed kinds only, as now). | `lidL 0.7`, `jaw 0.3`, `nod 1`, `paw 0.8` (arm kinds); `happy` at low gain |
| 5.0 | **Hearts for him** | `hearts(2)` |
| 5.2–6.0 | settle, facing him | everything eases to 0 |

- The table's end time for r > 0 goes from 5.0 s to **6.6 s** (`Math.max(…, r > 0 ? 6.6 : …)`). Memory with many
  pairs already lasts longer (0.5 + n·0.75 s of counting). There, while his pile is counted, it **nods once at every
  number** after the sad (from 4.4 s): impressed, not sad on every number.
- **The menu after a loss must not hop.** `showMenu(last)` plays `hop` ("again?"). After r > 0, play `peek` (a hopeful
  head tilt) instead, and keep `hop` for after its win or a draw.
- **Several losses in a row: not sadder** (the existing rule). For the **3rd loss in a row** use a comic variant,
  `swoon`: "you got me!", the head thrown back with eyes shut (`lookPitch −0.4`, `lidU 1`, `jaw 0.5`, `squash −0.06`) for
  0.8 s, a pop back up with a giggle, then the same good-sport ending. It is the README's "comic flop", but head-only so
  it stays in frame.
- **Sound:** `aww` (0.6 s, falling) and then `sigh` (new, breathy, falling) are the only two sad sounds. Then `hmpf`
  (light), then `happy`. No crying sound.

### 1c. Memory specifics

- **"He knows a pair it showed"** (its miss gave a pair away). After its miss with cards a, b: for x in [a, b], let p
  be the partner (`faces[p] === faces[x]`, p ≠ x, `!gone[p]`). The child "knows" it if `seenAt[p] >= 0`, and to keep it
  rare and fair, only when **p was face up in the last 3 turns** (`seenAt[p] >= turnNo − 3`: a toddler remembers that
  much). Then, after the `oops` and before the cards turn back: `gulp`, and on his turn the `nervous` mood with its look
  darting between **x** (the card it just showed) and him. If he turns x and p, this is `envy` and then `ooh` (exists).
  If he misses, `phew`.
- **The close finish:** 2 or fewer pairs left and `|score[0] − score[1]| <= 1`: the `eager` mood on both turns (excited
  anticipation, not fear): wide smiling eyes and a little bounce.
- **His streak of 3 or more:** the 3rd `envy` becomes `flabber` (the jaw drops, eyes very wide, a slow head shake on
  `lookYaw`, then `ooh`): comic disbelief. At most once a game.

### 1d. Connect four and tic-tac-toe specifics

- The **detection is one or two lines** after each move, in the plugin (connect four) and in `_mark` (tic-tac-toe):
  ```js
  // after ITS move (who === 1), the game not over:
  const his = C.winning(g.b, 0), its = C.winning(g.b, 1);   // ttt: O.finishing(b, 0) / O.finishing(b, 1)
  if (his >= 0) T.feel('nervous', g.cols[his]); else if (its >= 0) T.feel('eager', g.cols[its]); else T.feel('calm');
  // before HIS move, remember the threat; after it:
  if (prevIts >= 0 && c === prevIts) T.feel('foiled');      // he blocked it
  else if (prevHis >= 0 && c !== prevHis) T.feel('phew');   // he missed his win (and it gets another chance)
  ```
- **A fork** (he has two winning squares or columns after its move; count them with a loop over `open(b)`): the
  `gulp` is bigger (two drops at once) and the dart goes between both. Rare and memorable.
- **Its own blocks** stay unreactive (the README rule "never a reaction when it blocks him"): no gloat. The `nervous`
  mood simply ends; a quiet `phew` is allowed *only* if he had a real chance and missed it, never when it blocked.

### 1e. The long game: keep it alive, not nagging

- **Micro-life while he thinks** (his turn, no mood, no emote, more than 4 s since anything happened): every 5–8 s
  (random), one of: a glance at the board's centre (not at a meaningful square: no false tells) and back to him; a slow
  blink and smile (`lidU 0.6` for 0.3 s); a small chest breath (`squash` 0.03 over 2 s). Silent.
- **After 60 s of play** (once a game): `stretch`, the neck rolling round (`headTilt` and `lookPitch` on a circle,
  1.4 s), a contented hum. It says "this is cosy", not "this is long".
- **Never `yawn` mid-game.** The table's 45 s sweep keeps its yawn (that one *means* "put away").

### 1f. Rules for not overdoing it

1. **One reaction per move.** When several fire, the strongest wins: end > nervous/gulp > foiled > eager > ooh/envy >
   oops > peek > micro-life.
2. **Mid-game reactions are 1.5 s or less** and never hold up his turn: his board is live as soon as its move has
   landed; the reaction plays over his turn.
3. **At most one voice per move.** The `gulp` sound **at most twice a game** (the third and later gulps are silent, with
   pose and drop only). `hmm` every other turn. `foiled` with sound at most twice a game, silent after that.
4. **Moods are silent after they start.** At most 1 sweat drop per 2.5 s and 3 per mood. A mood ends the instant he
   touches the board (whatever he does).
5. **Tells are graded by rung:** the eye flick to a square (eager, nervous) on the lower 60 % of its ladder (`tells(rung)`, `ladder.js` `TELL`: memory rungs 0–7, tic-tac-toe 0–5, connect four 0–7); above, the face only. So
   the help fades as he grows, like the opponent, and the fair fight at the top gives nothing away. (It read the old
   skill `s` until the review of #189 step 4 found that no game sets it any more: it told at every rung.)
6. **No "phew" smile.** Relief is a deflate and a sigh, never a happy face at his miss.
7. **Cooldown for the same emote:** the same mid-game emote not twice within 6 s (`foiled`, `gulp`, `envy`): the second
   time it drops to its silent pose-only version.
8. **The end is the only long feeling** (sad 6 s, glad 2.6 s, draw 3.8 s), and the end screen waits for it.
9. **A palm or a tap on the dinosaur during a mood:** the hello wave as now, and the mood comes back after it.
10. **Measure it:** a smoke recorder counts emotes per minute per game. Target: at most about 1 reaction per 4 s on
    average in tic-tac-toe and connect four, and none longer than 1.5 s before the end.

## 2. Copy the song

### 2a. The wrong note (today: `peek` at 0.5 s and the replay at 1.3 s; owner: "not clear enough")

A three-part beat: **"Oops!" (sound) → "No-no-no!" (big head shake) → "Listen! Here it comes!" (attention pull)**.
About 2.4 s before the replay (it was 1.3 s).

| Time | What | How |
| --- | --- | --- |
| 0.0 | His stone sings (it is his note) and **wobbles** (`gnope`, like a "no" wiggle) and **dims** for 0.4 s. | CSS: `.sstone.miss` (a wiggle and `filter: brightness(.7)`) |
| 0.1 | **A soft comic "wah-wah"**: a new sfx `wahwah`, two falling triangle slides (`_tone(t, 520, 390, 0.22)`, `_tone(t+0.24, 440, 260, 0.34)`, gain 0.16). Friendly, the opposite of a buzzer, a sound every cartoon child knows. | `audio.js` `sfx('wahwah')` |
| 0.25–1.45 | **`headshake`** (new, 1.2 s): an exaggerated "no-no-no": three big swings of the head on `lookYaw` (±0.6 rad, much bigger than `shake`'s 0.4), the head tilting against each swing, the chest rolling along, eyes squeezed (`lidU 0.45`), mouth open "nuh-uh" (`jaw 0.25`), brows up (`brow −0.5`); a little puff flies off at the end of each swing. Voice `no` at 0.3 s. It looks at the stones, not at him. | emote, below |
| 1.45–2.25 | **`listen`** (new, 0.8 s): it straightens, eyes pop wide (`lidU 0`, `brow −0.5`), it looks at **him** for 0.3 s, then turns its head to the **first stone of the tune** (the table's `lookAt`), and the paw goes up (arm kinds: `paw 0.6`; others: `nod`). A bright two-bell "ding-ding!" (new sfx `ready`: `_bell(t, 1047)` and `_bell(t+0.14, 1397)`). | emote and sfx |
| 1.8–2.2 | **The stones say "here it comes"**: all stones shimmer once, left to right (`.sstone.ready`: a quick white ring pulse, 0.08 s stagger, no sound of their own). The first stone of the tune glows a moment longer. | CSS in `song.js` |
| 2.4 | The replay starts (slower, as now). The dinosaur's look follows each stone (as now). | `T.after(2.4, () => play(T))` |

- **Repeated misses:** the second wrong note in the same tune drops the `headshake` to two swings (0.8 s). The third
  (the kind ending) has no headshake: straight to `listen` and then the party. It never escalates into more "no".
- **Mid-tune feedback:** a right note is now silent apart from the stone. Add a tiny `nod` from the dinosaur on every
  right note (a "yes" to match the "no"; `nod` for 0.25 s, a pose pulse, no emote needed). His right notes then read
  as "yes, yes, yes".

### 2b. The reward dance on his tune

**A dance exists and is in sync already.** `dance` (4.2 s) bounces twice a second (one bounce every 0.5 s). Play **his
completed tune** (the last and longest one, 4–7 notes) on the stones at **0.5 s a note**, from the moment the dance
starts, twice through (or once and then the run up all four stones), with a soft `drumhit` on every other note. Each
note then lands on a bounce, with no new animation code. The stones light as they sing (`sing()`), and the dinosaur's
look follows them (`lookAt`), so it dances *to* them.

What it takes:
1. **A hook for the end:** `_endTogether` plays `cheer`, then `hop` at 1.3 s, and `song.end()` adds the run up. Add an
   optional `P.endFeel?.(T)` that returns true when the plugin performs the end itself (song: the dance). The table
   still does the confetti, the badges and the star.
2. In `song.js` `end()`: `T.actor.play('dance', true)`, then `tune.forEach((n, k) => T.after(k * 0.5, () => sing(T, n,
   0.35)))` and the same again after `tune.length * 0.5`. Return about 4.4 s as `extra`, so the menu waits.
3. Optional and nicer (`groove`, below): a dance that **answers each note**, a bounce and a lean towards the stone that
   sings (left stone: lean left), driven by `a._beatT` and `a._beatSide`, which `sing()` sets. It is about 20 lines; do
   it after the plain `dance` has been tried.
4. **Between tunes** (tune 1 and 2 done): keep the short `cheer` or `hop`, but let the stones **echo his tune fast**
   (0.22 s a note) under it, "that was your song!" (0.22 × 5 ≈ 1.1 s, which fits the existing 2.3 s pause).

## 3. Hide and seek: the hint ladder when he can't find one

Today: hints at 14, 24, 34 s (a counter sniff and step, a tail wag, a giggle from the 2nd), and a pop out at 44 s.
That is slow for a 3-year-old in a darkish park, and a wagging tail lying flat behind a bush is hard to see. A
ladder that gets **louder and more visible** each rung, timed from the last find (`findT`), aimed at **one** hider:
the one with the smallest visible share (`place.f`), which is the hardest one. Each rung repeats nothing from the one
before; it only adds.

| Rung | findT (level 0) | What happens | How |
| --- | --- | --- | --- |
| 0 | 0–8 s | Nothing extra: hiders lie low, their tails twitch slowly (as now, `tailWag 0.18`). | |
| 1 **rustle** | 8 s | Its spot **wiggles** (`_wiggle(spot)`: the prop sways, or leaves puff for scenery) with a rustle (`sand`). The counter turns its head towards it (`lookAt`, no walk). | existing `_wiggle` |
| 2 **giggle and tail** | 15 s | A **giggle** from it and its **tail lifts and wags** above the cover for 2.5 s (`tailLift 1`, `tailWag 1`; a long tail rises into view). The counter sniffs one step towards it (the current `_hint`). | `h.wag = 2.5` plus a new `h.lift` |
| 3 **peek** | 22 s | It **peeks out**: the head comes up over the cover (`crouch` 1 → 0.45, which takes about 0.3 s at RATE 3.2) and turns to the camera, eyes wide and smiling (`lidL 0.6`), a "peekaboo" `chirp`, a held 1.2 s, then it **ducks back** with a giggle and the spot wiggles. | `h.peek = 1.8` read in `_pose` (below) |
| 4 **peek and wave** | 30 s | It peeks again, longer (3 s), **waves** (`armWave 1` on two-legged kinds, a head bob for the others) and a **sparkle** pops over its head (`fx.sparkle(bubbleAnchor, 6)`, so it can be seen at the screen's edge). The counter walks most of the way and sniffs right at it. | `h.peek = 3`, `h.wave = true` |
| 5 **pops up** | 38 s | It stands up, "boo!" (`chirp`), a hop and runs to the counter: `_found(h)` with `helped = true` (as now). The round goes on with the others, and the ladder starts again for the next one. | existing |

- **Timings by level:** rung times plus 3 s for each level (level 3: 17, 24, 31, 39, 47 s), so the hard rounds stay
  hard but never endless.
- **Wrong taps help a little** (they show he is trying): from rung 2 on, a wrong tap makes **the unfound hider nearest
  to the tap** giggle and wag (a "warmer"), instead of a random one (`_wrong` picks at random today).
- **Sound from the right side:** if `audio.voice` gets an optional pan (a `StereoPannerNode` from the hider's screen x,
  ±0.6), "the giggle comes from over there" works for a child who can't see it yet. It is small and lifts every rung
  that has a sound.
- **The hider's peek pose** (in `_pose`, before the emotes):
  ```js
  if (h.peek > 0) { // peeking over its spot: the head comes up, looks at him, then ducks back
    h.peek -= dt; const k = bump(1 - h.peek / h.peekDur, 0, 1) > 0.15 ? 1 : 0; // (up, a hold, down; crouch's RATE smooths it)
    P.crouch = 1 - 0.55 * k; P.lidL = 0.6 * k; P.lidU = 0; P.jaw = 0.25 * k; P.armWave = h.wave ? k : 0; P.tailWag = 1;
    if (k) a.lookTarget = G.camera.position, a.lookTime = 0.2;
  }
  ```
- **Graceful exit (exists):** a minute without a tap (`IDLE_END`) or 5 minutes in all (`GAME_MAX`): everyone comes out
  and waves. Keep it. With the ladder, a round should rarely last over 40 s per hider.

## 4. New emotes and moods (small and reusable), sketched in emotes.js style

Moods are **held feelings** (no duration; the table sets `a.mood = 'nervous' | 'eager' | null`), applied in
`actor.update` right after `poseHook` and **before** emotes (like `D.ouch`), so a short emote plays on top of them.
They live beside `EMOTES` as `MOODS`. Everything else is an ordinary emote. Each one works with the table's head-only
framing (no tail needed); tail values are included for the park.

New helpers: `fx.sweat(actor)` (one drop flicked off the top of the head, outwards, never sliding down the face:
distinct from tears), new voices `hmm`, `gulp` and `sigh`, new sfx `wahwah` and `ready`.

```js
// fx.js: a nervous sweat drop, flicked off the top-side of the head (never down the cheek: that would read as a tear)
sweat(a, n = 1) {
  const p = a.bubbleAnchor(); p.y -= a.model.dims.headLen * 0.25 * a.model.scale;
  this.burst('tear', p, n, { speed: 0.9, up: 1.0, gravity: -6, life: 0.7, size: 0.14 * Math.max(0.6, a.model.scale), spread: 0.06 });
}
```

```js
// audio.js voice(): 'hmm' (thinking, mouth shut), 'gulp', 'sigh' (all soft, in its own voice)
case 'hmm': this._vocal({ ...base, f: base.f * 0.9, dur: 0.45, gain: 0.14, rough: 0, noise: 0.05, wave: 'triangle', glide: [[0, 1], [0.5, 1.08], [1, 0.98]], formants: [[300, 3, 1]] }, t); break;
case 'gulp': this._vocal({ ...base, dur: 0.12, gain: 0.2, rough: 0, noise: 0.1, glide: [[0, 1.4], [1, 0.8]] }, t); this._noise(t + 0.12, 0.03, 1200, 2, 0.06, 'bandpass'); break;
case 'sigh': this._noise(t, 0.12, 900, 0.8, 0.05); this._vocal({ ...base, dur: 0.7, gain: 0.12, rough: 0, noise: 0.7, noiseLP: 1400, glide: [[0, 1.15], [1, 0.75]] }, t + 0.1); break;
// sfx(): 'wahwah' (a soft comic "oops", never a buzzer), 'ready' (a bright "ding-ding": listen!)
case 'wahwah': this._tone(t, 520, 390, 0.22, 0.16 * g, 'triangle'); this._tone(t + 0.24, 440, 260, 0.34, 0.16 * g, 'triangle'); break;
case 'ready': this._bell(t, 1047, 0.4, 0.13 * g); this._bell(t + 0.14, 1397, 0.5, 0.13 * g); break;
```

```js
// ---- held feelings (the table sets a.mood; actor.update calls MOODS[a.mood]?.(a, P, G.time, dt) before the emotes)
export const MOODS = {
  nervous(a, P, t, dt) { // he can win next move: wide worried eyes, a small fast fidget, a drop now and then (the table darts its look)
    P.brow = -0.7; P.lidU = 0; P.lidL = 0.12; P.jaw = 0.03;
    P.bodyRoll = 0.05 * Math.sin(t * 19); P.squash = 0.025 * Math.sin(t * 13);
    P.tailWag = 0.6; P.tailLift = -0.2;
    a._swT = (a._swT ?? 1.2) - dt;
    if (a._swT < 0 && (a._swN ?? 0) < 3) { a._swT = 2.5; a._swN = (a._swN ?? 0) + 1; a.game.fx.sweat(a); }
  },
  eager(a, P, t) { // it can win next move: smiling eyes, mouth a little open, can't keep still
    P.lidL = 0.55; P.jaw = 0.18; P.brow = -0.2; P.lookPitch = 0.1;
    a.hopY = Math.max(0, Math.sin(t * 16)) * a.hopHeight * 0.06; P.tailWag = 1;
  },
};
```

```js
think: { // its turn: head tilted, eyes up to the side, a concentrating brow, a closed mouth that chews ("hmm")
  dur: 1.0,
  start(a) { if ((a._thinkN = (a._thinkN ?? 0) + 1) % 2) a.say('hmm'); },
  tick(a, u) {
    const P = a.model.pose, on = bump(u, 0, 1) > 0.2 ? 1 : 0;
    P.headTilt = 0.25 * on; P.lookPitch = -0.12 * on; P.brow = 0.25 * on; P.lidU = 0.2 * on; P.jaw = 0.04 + 0.03 * Math.sin(u * 30);
  },
},

aha: { // memory: it remembers where the partner is: eyes pop, brows up, a quick double nod, a sparkle
  dur: 0.7,
  start(a) { a.say('chirp'); a.game.fx.sparkle(a.bubbleAnchor(), 5, 0.3); },
  tick(a, u) {
    const P = a.model.pose, pop = bump(u, 0, 0.5);
    P.lidU = 0; P.brow = -0.4 * pop; P.jaw = 0.3 * pop; P.squash = -0.05 * pop; P.nod = ramp(u, 0.3, 0.4) * (1 - ramp(u, 0.85, 1));
  },
},

gulp: { // its mistake, and he can win next: eyes wide, a swallow, a sweat drop
  dur: 0.8,
  start(a) { a._ph = 0; a._swN = 0; },
  tick(a, u) {
    const P = a.model.pose;
    if (a._ph === 0 && u > 0.3) { a._ph = 1; a.say('gulp'); a.game.fx.sweat(a); }
    P.lidU = 0; P.brow = -0.8; P.jaw = 0.02; P.lookPitch = 0.06;
    P.squash = -0.07 * bump(u, 0.25, 0.45) + 0.03 * bump(u, 0.45, 0.7); // (the swallow: down, and back)
  },
},

phew: { // he missed his chance: a breath out, shoulders sink (never a smile at his miss)
  dur: 0.9,
  start(a) { a.say('sigh'); a.game.fx.puff(a.mouthPos(), 2, 0xdfe6ee, 0.3); },
  tick(a, u) { const P = a.model.pose, on = bump(u, 0, 1); P.squash = -0.05 * on; P.crouch = 0.1 * on; P.lidU = 0.4 * on; P.brow = -0.3 * on; },
},

foiled: { // he blocked its line: "oh!" … a comic hmpf and double shake … a nod for him ("good one")
  dur: 1.3,
  start(a) { a._ph = 0; },
  tick(a, u) {
    const P = a.model.pose, oh = bump(u, 0, 0.4), hm = bump(u, 0.35, 0.75), nod = ramp(u, 0.75, 0.82) * (1 - ramp(u, 0.95, 1));
    if (a._ph === 0 && u > 0.38) { a._ph = 1; a.say('hmpf'); }
    P.jaw = 0.45 * oh + 0.1 * hm; P.lidU = 0; P.brow = -0.6 * oh + 0.6 * hm; P.squash = -0.05 * oh;
    P.shake = hm * 0.45; P.lidL = 0.6 * nod; P.nod = nod;
  },
},

headshake: { // copy the song, a wrong note: an exaggerated "no-no-no" (big swings on lookYaw, much more than shake)
  dur: 1.2,
  start(a) { a._ph = 0; a.say('no', 0.05); },
  tick(a, u) {
    const P = a.model.pose, env = bump(u, 0, 1) > 0.1 ? 1 : 0, sw = Math.sin(u * TAU * 3); // (3 swings)
    P.lookYaw = 0.6 * sw * env; P.headTilt = -0.2 * sw * env; P.bodyRoll = 0.06 * sw * env;
    P.lidU = 0.45; P.jaw = 0.25; P.brow = -0.5;
    const k = Math.floor(u * 6); // a little puff off the head at the end of each swing
    if (k > a._ph && k % 2 === 1) { a._ph = k; a.game.fx.puff(a.bubbleAnchor(), 1, 0xffffff, 0.25); }
  },
},

listen: { // "listen! here it comes again": up straight, eyes wide, a look at him, then at the stones, paw up, "ding-ding"
  dur: 0.8,
  start(a) { a.game.audio.sfx('ready'); },
  tick(a, u) {
    const P = a.model.pose, up = ramp(u, 0, 0.2);
    P.lidU = 0; P.brow = -0.5 * up; P.squash = -0.04 * up; P.jaw = 0.2 * up;
    P.paw = a.model.pawPose?.leg === 'arm' ? 0.6 * bump(u, 0.2, 1) : 0; P.nod = a.model.pawPose?.leg === 'arm' ? 0 : bump(u, 0.3, 0.6);
  },
},

sad: { // he won (replaces lose): a look … the droop and "aww" … a slow "no, no" … a sigh … eyes to him … shake it off … good sport
  dur: 6.0,
  start(a) { a._ph = 0; },
  tick(a, u) {
    const P = a.model.pose, T = u * 6.0;
    const droop = ramp(T, 0.5, 1.1) * (1 - ramp(T, 3.9, 4.4)), glad = ramp(T, 4.4, 4.8) * (1 - ramp(T, 5.6, 6.0));
    if (a._ph === 0 && T > 0.6) { a._ph = 1; a.say('aww'); }
    if (a._ph === 1 && T > 2.5) { a._ph = 2; a.say('sigh'); a.game.fx.puff(a.mouthPos(), 2, 0xdfe6ee, 0.3); }
    if (a._ph === 2 && T > 4.0) { a._ph = 3; a.say('hmpf'); }
    if (a._ph === 3 && T > 5.0) { a._ph = 4; a.game.fx.hearts(a.bubbleAnchor(), 2); a.say('happy', 0.15); }
    P.lidU = 0.4 * droop; P.brow = T < 0.5 ? -0.3 : -1 * droop; P.jaw = T < 0.5 ? 0.15 : 0.04 * droop + 0.3 * glad;
    P.lookPitch = 0.22 * droop * (1 - ramp(T, 3.3, 3.9)); P.crouch = 0.22 * droop;
    P.lookYaw = T > 1.1 && T < 2.3 ? 0.28 * Math.sin((T - 1.1) * TAU * 0.83) : 0; // (two slow sweeps: "no, no")
    P.squash = 0.04 * bump(T, 2.3, 2.6) - 0.06 * bump(T, 2.6, 3.3); // (the sigh: in … and out)
    P.wiggle = 0.8 * bump(T, 3.9, 4.4); P.shake = 0.3 * bump(T, 3.9, 4.4); // (shaking it off)
    P.lidL = 0.7 * glad; P.nod = glad; P.paw = a.model.pawPose?.leg === 'arm' ? 0.8 * glad : 0;
    P.tailLift = -0.6 * droop + 0.5 * glad; P.tailWag = glad;
  },
},

glad: { // it won: a small yay … then at once to his pile, an impressed nod, and to him: a nuzzle and hearts (never a gloat)
  dur: 2.6,
  start(a) { a._ph = 0; a.say('happy'); },
  tick(a, u) {
    const P = a.model.pose;
    a.hopY = u < 0.3 ? Math.abs(Math.sin(u / 0.3 * Math.PI)) * a.hopHeight * 0.5 : 0;
    if (a._ph === 0 && u > 0.6) { a._ph = 1; a.say('purr'); a.game.fx.hearts(a.bubbleAnchor(), 2); }
    P.lidL = 0.7; P.jaw = 0.4 * bump(u, 0, 0.35) + 0.15; P.nod = bump(u, 0.35, 0.6);
    P.headTilt = 0.3 * bump(u, 0.6, 1); P.lidU = 0.5 * bump(u, 0.6, 1); P.tailWag = 1;
  },
}, // (the table: look at his pile at 0.3 s, at him at 1.4 s)

swoon: { // the 3rd loss in a row: "you got me!", the head thrown back, eyes shut … pops back up giggling (then the sad's good-sport end)
  dur: 1.6,
  start(a) { a._ph = 0; a.say('aww'); },
  tick(a, u) {
    const P = a.model.pose, back = bump(u, 0, 0.6);
    if (a._ph === 0 && u > 0.65) { a._ph = 1; a.say('giggle'); }
    P.lookPitch = -0.4 * back; P.lidU = back; P.jaw = 0.5 * back; P.squash = -0.06 * back; P.wiggle = bump(u, 0.65, 1);
  },
},

groove: { // (optional) dancing to his tune: a bounce on every note and a lean towards the stone that sang (song.js sets a._beatT = 0, a._beatSide = ±1)
  dur: 4.4,
  tick(a, u, dt) {
    const P = a.model.pose, b = (a._beatT = (a._beatT ?? 9) + dt), k = Math.exp(-b * 7), s = a._beatSide ?? 1;
    a.hopY = k * a.hopHeight * 0.4; P.squash = b < 0.08 ? -0.06 : 0.04 * k;
    P.bodyRoll = 0.14 * s * k; P.headTilt = 0.3 * s * k; P.armWave = 0.7; P.lidL = 0.7; P.jaw = 0.35; P.tailWag = 1; P.wiggle = 0.4;
    if (b > 0.6) { const t = u * 4.4 * TAU; P.bodyRoll = 0.08 * Math.sin(t); P.headTilt = 0.15 * Math.sin(t + 0.8); } // (between notes: a sway)
    a._noteT = (a._noteT ?? 0) - dt; if (a._noteT < 0) { a._noteT = 0.9; a.game.fx.notes(a.bubbleAnchor(), 1); }
  },
},
```

Small table-side helpers (all in `table.js`, one place for the caps):
- `feel(kind, elm)`: sets or clears `a.mood`, plays the starting emote (`gulp` before `nervous`), applies the caps
  (sound counts per game, cooldowns, priority), and runs the **look dart** for `nervous` and `eager`: alternate
  `lookTarget` between `elm` and the camera every 0.8 s (head turns at RATE 7 read better than eyes alone), skipping
  the flick on the upper rungs (rule 5). Clears on his next touch (`touched()`; memory's and tic-tac-toe's taps, `tapCard` and `tapCell` in `src/scenes/games/`).
- `_think(cands, chosen)`: plays `think`, looks at one or two candidates for 0.35 s each, then at the chosen one.
- In `_end`: `sad` (or `swoon` and then `sad` from its 5.0 s mark on the 3rd loss in a row (the sketch said 4.4: #183)), `glad` and the existing
  draw. The end time for r > 0 becomes 6.6 s. After a sad end, `showMenu` plays `peek`, not `hop`.

Things to check when building:
- `lookYaw` from an emote is **added** to the look (`_look` uses `+=`), so a head shake works while it looks at a
  stone. The model clamps the sum (`lookYaw` ±1.5, `lookPitch` ±0.9), so a 0.6 swing on top of a look stays in range.
- `crouch` at RATE 3.2 smooths the hide peek: about 0.3 s up, which is good. A ducking back that is faster would be
  funnier, so consider a one-off higher rate.
- `sayCool` is 0.25 s: the `sad` voices are more than 1 s apart, and `gulp` comes 0.3 s into its emote. Fine.
- The Triceratops' frill: keep `lookPitch` at 0.22 or less in every new head-down pose (`sad` and `phew` do).
- `MOODS` must yield to `D.ouch` and to sleep, and be cleared on `_release`, `seat`, `showMenu` and `close`.

## 5. Priorities: the most clarity for the least work

| # | What | Work | Why first |
| --- | --- | --- | --- |
| 1 | **`sad` (6 s) instead of `lose`; end time 6.6 s; no `hop` on the menu after a loss; new `sigh` voice** | small: one emote, two numbers, one voice | It is the owner's exact complaint ("cut short", "too happy when they lose"). |
| 2 | **Nervous when he can win next move** (tic-tac-toe and connect four): `gulp`, the `nervous` mood, `fx.sweat`, the look dart; detection with `finishing(b,0)` and `winning(b,0)` after its move | small to medium: about 60 lines, the `feel()` helper | It is the owner's own example, and it makes him a better player ("pay attention"). |
| 3 | **Song, wrong note:** `wahwah`, `headshake`, `listen` and `ready`, the stone shimmer, replay at 2.4 s | small | The owner's explicit G point, and all of it is local to `song.js` and three new pieces. |
| 4 | **Song, the reward dance:** the existing `dance` and his tune at 0.5 s a note; an `endFeel` hook in `_endTogether` | small | It reuses existing code, with no new animation. |
| 5 | **Hide and seek hint ladder:** rungs at 8/15/22/30/38 s, the peek pose in `_pose`, the wave and sparkle, "warmer" wrong taps | medium | The owner's C point; it removes "he can't find it" frustration. |
| 6 | `foiled`, `eager` (it can win next), `glad` (it won, with the nod at his pile), `phew` | medium | It makes the game "alive throughout"; `eager` and `foiled` teach blocking. |
| 7 | `think` and candidate glances, memory's `aha`, memory's "gave a pair away" nervous, the close-finish `eager` | medium | Flavour and readable turns; memory gets its tension. |
| 8 | Micro-life on his turn, the 60 s `stretch`, `swoon` on the 3rd loss, `flabber` on his streak, nods while his pile is counted | small each | Polish; it prevents the statue look in long games. |
| 9 | Stereo pan for voices (hide giggles from the right side); `groove` (a dance that answers each note) | medium | Nice; after the rest has been play-tested. |

**Tests to add** (full suite, not the quick smoke): after its move leaves his win open, the dinosaur's `mood` is
`nervous` and at least one `sweat` burst fired; after he wins, `sad` plays and the menu does not appear before 6.6 s;
a wrong note plays `headshake` and then `listen` before the replay; the song's end plays `dance`; hide and seek with
nobody tapping reaches rung 3 (a peek: the hider's `crouch` goes below 0.6) before it pops up. Also an "emotes per
minute" recorder for the caps.

## What was built (wave 1, 28 Dec 2026)

In the code: `src/dino/emotes.js` (the emotes and `MOODS`), `actor.setMood()` (actor.js ticks the mood after the scene's
pose, before the emotes), `fx.sweat()` (fx.js, its own `sweat` picture), the voices `hmm`, `gulp`, `sigh` and the sounds
`wahwah`, `ready` (audio.js), and the table's `feel(kind, elm, delay)` (table.js), which every game calls.

- **The end.** `sad` (6.6 s) replaces `lose`: 0.5 s "oh…" at his pile, the droop and "aww", a slow "no, no" (two sweeps on
  `lookYaw`), a sigh with a small puff, still sad as its eyes come up, then it shakes it off (4.5–5.0 s) and is a good
  sport from 5.0 s (smile, nods, a paw, hearts). So the sad lasts **5 s before anything happy** (the brief asked for that;
  the sketch had 3.9 s). The end waits 7.0 s (`SAD_END`). The menu after his win plays `peek` (a hopeful tilt), never
  `hop`; after a game he plays alone (who is it, the song, the jigsaw, spot the difference: they end in 1 for both, no
  loser) it hops (#183: it tilted its head as if it had lost). The **3rd loss in a row** (and the 6th …: `itLost % 3`, at
  this table) is `swoon` and then the sad from 5.0 s (its good sport: the swoon's giggling pop-up is the shake-off;
  joined at 4.4 s it snapped back into the full droop for a moment, #183), 3.2 s in all (the end waits 4.6 s). It won: `glad` (a look at his pile at 0.3 s, at him at 1.4 s).
- **Differences from the sketch, found in screenshots** (phone 844×390 and tablet 1180×820, T. rex):
  - *Straight at him with the head down, the sad face was all snout* (the eyes went out of view). The sad now looks at
    his pile for 1 s and then at him, with its head **turned 0.4 rad and dipped 0.14**: a three-quarter face shows the
    sad lids best.
  - *The sigh's puff (3 × 0.35) hid its eyes*: 2 × 0.2.
  - *A drop flicked off the top of the head left the picture*: at the table the head fills its column on a phone, and a
    drop beside it flies under the table's panel or off the screen. `fx.sweat` puts it **over the eye on one side, in
    front of the head**, sized by the eye (so it is the same on every kind and stage); it pops out, rises a little and
    slides away outwards. It reads as the comic sweat drop at the temple, never as a tear.
- **Moods** (`nervous`, `eager`) are held while he thinks, silent, and end the moment he moves (tic-tac-toe `_mark`,
  connect four's `drop`, memory's first card). Nervous: worried brows, wide eyes, a small fast fidget and tremble, a
  sweat drop at 1.6 s and then every 2.5 s, 3 at most with the gulp's own drop (or a fork's two) counted, the next 2.5 s
  after it (it could make 4 before #183); the table darts its look between the
  danger (every square or column of a fork) and him every 0.8 s on the lower 60 % of its ladder (`tells(rung)`, `ladder.js` `TELL`: memory rungs 0–7, tic-tac-toe 0–5, connect four 0–7); above, the face alone. Eager: one flick of its eyes to its own winning square.
- **Reactions**, all through `feel()`: `gulp` (+ nervous; two drops for a fork), `foiled`, `phew`, `aha` (memory, it
  remembered: then the partner briskly; a guess waits 0.25 s longer), memory's `gave` (its miss showed him a pair whose
  partner was face up in the last 3 turns: the gulp and nervous on the card it showed; his miss then is `phew`), the
  close-finish `eager` in memory (≤ 2 pairs left, the score within one: on his turn), and memory's existing ones (`ooh`,
  `envy`, `oops`, `giggle`, `hmpf`, `hop`, and `tilt`, a 1.2 s `peek` for his miss). `think` plays at the start of its
  turn ("hmm" every other turn), with a glance at another square or card first (tic-tac-toe, memory); it takes no slot
  and is skipped while another emote plays. **One reaction never cuts another** (#183): `feel()` keeps when its reaction
  is over (`felt.until`, delay included), and its turn's thinking face, glance and move wait for it; after he blocks its
  line the delayed `foiled` cut the thinking face that played at once, and its move's `gulp` then cut the foiled's
  closing nod. So its move comes up to 1.6 s later after a foiled or a phew. After his tic-tac-toe move without a reaction there is none (the old `peek`
  went: the thinking face follows at once).
- **The caps, in `feel()`**: one reaction a move (`moveNo` counts every hand-over, `_next`, and every memory turn; a
  delayed reaction takes its slot when it is called, not when it plays); every reaction 1.5 s at most (checked in the
  suite); the gulp's and foiled's sound twice a game, then silent; the same gulp, foiled or envy within 6 s silent; a
  silent one is the same pose without its voice (`a.hush` before `play`, a one-shot that `play` turns into
  `emoteHush`; the emotes' sounds go through `voice()`, the older ones the table plays too: `hop`, `giggle`, `ooh`, `oops`,
  and the `ooh` after an `envy` is as quiet as the envy: #183). Checked in node: `tools/sim/table-feel.test.mjs`.
- **For wave 2** (the song wired `wahwah`, `headshake`, `headshake2`, `listen`, `ready` and `groove`, and added a 0.4 s
  `yes` nod for a right note: `../song.md`)**:** `headshake` (3 swings, 1.2 s) and `headshake2` (2 swings, 0.8 s), keyed on `lookYaw` as
  a square wave (the pose's smoothing at RATE 7 turns a 1.0 target into about ±0.6 rad); `listen` (0.8 s: up straight,
  eyes wide, a paw up or a nod, `sfx('ready')` itself; the game moves the look: him, then the first stone); `groove`
  (4.4 s, a bounce and a lean on every note: the game sets `a._beatT = 0`, `a._beatSide = ±1`); the existing `dance`
  fits a tune at 0.5 s a note (two bounces a second, checked in its code); `peekout` (1.8 s) and `peekwave` (3 s, a wave
  or a head bob and a sparkle) for hide and seek's hiders: the emote lifts `crouch` from 1 to 0.45 over the scene's own
  pose, looks at the camera, chirps and ducks back with a giggle; `sfx('wahwah')`, `sfx('ready')`, voices `hmm`,
  `gulp`, `sigh` (synthesised in each one's own voice: no clips).
- **Not built** (priority 8–9 and small bits): micro-life on his turn, the 60 s `stretch`, `flabber`, nods while his
  pile is counted, the 0.4 s "ooh" before its winning move, candidate glances in connect four, stereo pan.

