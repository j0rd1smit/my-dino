# Hide and seek (#176): the lab's first version

**Status (28 Dec 2026): a lab game, only at the games table in a test slot (`/?try=games`).** The spike re-runs with
`tools/hide-spike.mjs` (screenshots and every measurement). Code:
`src/scenes/games/hide.js` (the plugin, the spots, the measuring and the game); test: `tools/smoke-games-hide.mjs`.

## How it plays
- The games table has a picture of a big bush with a tail sticking out and a dinosaur peeking over it. A tap closes the
  table; the park plays the game in a mode of its own (`'hide'`): only the red ✕ shows; wishes, presents, visitors, the
  dinosaurs' own games, squabbles, weather wait (every one of them waits for mode `'play'`).
- The camera jumps to the park's own overview at once (no glide from the table's close-up: the spots are chosen for this view).
- The hide-and-seek props grow out of the ground (a little bounce). Everybody comes to the front; the one he played with
  stands in the middle facing him, covers its eyes (eyes shut, head down, a paw up) and counts out loud, one … five (the
  number clips), nodding at each. Dinosaurs not hiding this round sit beside it and cover their eyes too.
- **The dark** (owner: "the hiding is heard, not seen"): the screen fades to 94 % dark for about 3 s; he hears feet
  running off (soft thumps), then a rustle and a flutter per hider, and a giggle. Behind the dark each hider finds its
  spot (the measuring below, one hider a frame) and lies down there.
- Light back: the counter peeks at him ("ready?"). The hiders are gone; a bit of each sticks out.
- **His taps** (every tap answers): on a hider's visible bit, or anywhere on the picture of the spot it is behind:
  **found** — it stands up with a hop and a chirp ("boo!"), stars and sparkles, a giggle, then runs back to the counter.
  On a spot with nobody: it wiggles (a prop rocks; the scenery cannot move, so leaves puff out), butterflies or a little
  bird (a tweet and notes) come out, and a hider somewhere else giggles and wags its tail. On the grass: a small ripple,
  and the counter looks there.
- **Stuck** (14 s without a find, then every 10 s): the counter sniffs and walks a few steps towards a hider (further
  each time); the hider's tail wags; from the second hint the hider giggles. No words. **After three hints it pops up by
  itself** and waves (owner's play test 2: "a graceful fallback in case he cannot find one"); that round does not move
  his level up.
- **All found**: once they are back with the counter, everyone cheers (hops, confetti, a music-box twinkle). His level
  goes up and **the next one counts** (the first hider), with new spots. **Three rounds make a game** (owner's play test
  2: "it seems to go on forever"): after the third, a bigger party and everyone goes back to playing. Five minutes in all
  also ends it kindly.
- **Leaving**: the red ✕, or 60 s without a tap: whoever is still hidden stands up, waves and giggles, the counter
  waves, and after about 2 s everything is as before (the dinosaurs free and walking back inside the fence, the props gone,
  mode `'play'`). Night ends it at once. Walking away with someone still hidden makes the next game a level easier.

## Difficulty (`save.games.hide = { level, rounds }`)
**Everybody but the counter hides, every round** (owner's play test 2: "sometimes not all dinos hide, that feels
strange"). The level only sets how much of a hider shows:
| level | share of a hider that shows |
| --- | --- |
| 0 | about 0.20 |
| 1 | 0.16 |
| 2 | 0.12 |
| 3 | 0.10 |
All found by himself: +1 (up to 3). A minute without a tap while someone is still hidden: −1.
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
5. **Never fewer pixels than 0.05 % of the screen** (about 22 × 22 px on a tablet): a baby far away shows a bigger share
   (up to 0.6) rather than a few pixels. A spot that cannot get between 0.04 and 0.45 (or that larger share) is not used
   for that dinosaur; the game tries the 4 spots that suit its size best (a little one prefers near ones) and takes the
   one closest to the aim.
- **Measured**: the dinosaur drawn white, everything else black (then everything else away) into a 256-px-wide target,
  pixels counted (`measure()`): share = visible / visible-when-alone. About 7 ms a draw in software WebGL; a hider costs
  about 15 draws, done behind the dark.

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
- Is about a fifth showing right for the first rounds (a grown T. rex's head and back), and an eighth later?
- Are 8–10 spots enough, and do the props (bush, boulders, tall grass, hollow log) look like they belong in the park,
  or is it odd that they grow out of the ground at the start?
- The dark: 3 s at 94 % (the shapes are faintly visible). Darker? Longer?
- Rounds go on by themselves (the one found first counts next). Should a round end at the table instead?
- Babies: a little one far away shows half of itself; the smallest still show only a tail tip. Bigger props near the front
  for babies?

## Hooks outside the game's own file (minimal)
- `src/scenes/games/index.js`: the import and `GAMES = [connect4, hide]`. `sw.js`: the file in the offline list.
- `src/scenes/table.js` `start(k)`: a plugin with `park: true` closes the table and calls `plugin.play(G, actor, rec)`.
- `src/game.js`: `this.parkGame` (null, or the running park game); `step` calls `parkGame.update(dt)`; `_down` in mode
  `'hide'` hands the finger to `parkGame.tap(ray, x, y)`; `setNight` calls `parkGame.leave(true)`.
- `src/ui/hud.js` `xPress`: the ✕ also works in mode `'hide'` (`parkGame.leave()`).
- The mode's styles (only the ✕ shows; the dark overlay) are in the plugin's own `css`.

## The red ✕ (owner's play test 2)
He liked hiders at the very edge of the screen, but none may lie under the ✕ (top right). `inView` keeps spots out of
the ✕'s rectangle (it used to guard the top *left*, where the ✕ was before #133), and `_hide` skips a place where any
corner of the hider's box lands under the ✕ or its middle is off the picture (`covered()`; the smoke checks every hider).
