# The procedural dinosaurs

There are no model files. A species is ~60 lines of numbers in `src/dino/species.js`;
`build.js` turns them into a skinned mesh, `skin.js` paints it, `model.js` rigs and animates it.

## Looking at them: the lab (`dev/lab.html`)

- `?s=trex&stage=2&seed=7` one species; `&views=90,45,0,-140` = turn angles (90 = side view).
- `?all=1&stage=0` every species in a row at true relative size; `&rot=90` turns them.
- `?grid=1&pose=sleep` every species in a grid, all drawn the same length (orthographic):
  the quickest way to judge one pose or one change on all eight. `&cols=4 &rot=60 &ids=a,b`.
- `&pose=walk|run|roar|sleep|lie|sit|eat|look|happy|turn|cross|sad|ouch|sleepy|paw|situp|roll|bow|flop|jump|stomp &t=1.3`
  freezes a canned pose at time t (no blinking); `paw`, `situp`, `roll`, `bow`, `flop` are the
  close-up's tricks at their peak, `jump` in the air, `stomp` a heavy grown-up's front up (#108).
- `&trick=paw|sit|roll|bow|jump|flop &t=1.5` plays a trick's timeline (dino/tricks.js) and freezes it at t
  (`&learn=1`: the learning version, a wobbly try of 1.4 s first);
  `&paw={"ang":120}` / `&sit={"pitch":0.9}` / `&roll={"lift":0.9}` (JSON) is merged over every species'
  `spec.paw` / `spec.sit` / `spec.roll`: the quick way to compare versions side by side (#83).
- `&game=1` looks from the game's camera (front, ~20° above, game grass colour);
  `&pitch=18` sets the camera elevation; `&face=1&views=50` is a close-up of the head;
  `&outfit=party,glasses,scarf` dresses them (hat, eyes, neck).
- `window.labReady` is set when the first frame is on screen (screenshot scripts wait for it).
- `dev/seesaw-lab.html` (feasibility spike for a seesaw, branch `seesaw-spike`): every species sitting in a round padded
  tub on a tilted plank (`?grid=1&stage=2`, `&rot=-35`, `&norm=0`; `?pair=trex:2,velociraptor:1`, `-` = empty seat).
  The seat pose is the sit-up body at pitch 1.35 (Stegosaurus 1.6) plus model.js `seat` (`model.seatAt`: hind feet hang
  over the front rim, front feet rest on it, the tail goes over the back rim; `floorY` keeps the low end's feet on the
  grass). The tub is sized from the posed mesh (`seatFor` in seesaw-lab.js); `window.seatInfo` has clipping counts.
  In the game (December 2026) the seat is its own solved variant: `model.seatUp` (the sit-up solver at pitch 1.35, or
  `spec.seat`, the Stegosaurus `{ pitch: 1.6 }`) blended in by `P.seat`, not `sitUp` plus an override; `seatAt.gy0/gy`
  give the grass in the rider's own space and each hind leg's floor is worked out at its own hip (a tilted tub puts one
  foot lower than the other). `seatSize(sp, stage)` in world/seesaw.js measures the tub from that pose (and the handle:
  `handY`/`handW` from the fore shoulder and its reach to the rim). Since the UX review: the rim is `SEE.lip` (0.6) of
  the hip height so the thighs show; the fore feet rest on a small red handle at the front of the tub (`seatAt.handY/
  handZ`, the bar capped at h + 0.35 r: on a T. rex an uncapped bar was a tall red frame); the rider is turned
  `SEE.turn` (32°) towards the middle with its head still turned to him. The knees stay parallel (`seatAt.splay`,
  `SEE.splay` = 0): the leg IK works in the y-z plane only, so a 25° splay swung the leg on the plank's side along the
  plank (it looked like it was kicking the board); spreading would need an IK that solves in the leg's own swung plane. How each species
  looks in it (December 2026 screenshots): the T. rex, Triceratops, Pachycephalosaurus, Iguanodon, Ankylosaurus and the
  babies read well; the Brachiosaurus is a tall column with its head far up (fine, cartoonish); the Stegosaurus and
  Spinosaurus sit very upright with their plates/sail to the back, so from the front they are a tall green/purple shape
  with long legs (readable, the oddest two); the Velociraptor perches on a small tub with its tail standing up behind.

Always judge three ways: close up (side, three-quarter, front), at game size
(`?all=1&game=1`, a head is ~60 px) and from the game camera. Most problems only show in
the last two. `dev/review.html` draws the full sheets for a review (see `model-review.md`).

## Conventions

- Dino-local axes: **+Z forward, +Y up, +X left**. Units are "design units", multiplied by
  `spec.scale` and by `WORLD_SCALE` (model.js, 0.72) to get metres in the park.
- All bones are axis-aligned in the rest pose, rotation order `YXZ`. Pitch = rotation about X:
  **positive rot.x tips the forward part down**. A forward leg swing is negative rot.x; a
  tail lift is positive rot.x on tail bones.
- Mesh groups: `0` skin (painted texture + scale bump; vertex colours multiply the texture),
  `1` hard parts (horns, claws, teeth, plates, feathers, scutes; vertex colours only).
- Two `sstep` helpers with different argument order: build.js `sstep(a, b, x)`, model.js
  `sstep(x, a, b)` (three's smoothstep). Mixing them up gives silent nonsense.

## Spec → mesh (`build.js`)

1. **Body tube**: `spec.spine` is a list of stations `[z, y, halfWidth, halfHeightUp, halfHeightDown?]`
   from tail tip to neck end. A Catmull-Rom spline through them is lofted with superellipse
   rings (`spec.sq` = squareness). `spec.hip` / `spec.chest` are station indices; bones are
   spread over tail / spine / neck (`spec.bones`). Skin weights blend between the two nearest
   bones by position along the spline. Torsos are deliberately wide (half-width ≈ 0.75–1 ×
   half-height): seen from the front-above game camera a thin body is just a striped stick.
2. **Head**: `spec.head.st` stations from skull back to snout tip, split into skull and lower
   jaw at the mouth line (`head.mouth`). The mouth is closed all round so nothing shows
   through an open mouth: palate, floor with a rounded pink tongue, a **throat** wall at the
   back and **cheek** webs between the jaws (`mouth.cheek` = how far forward they reach).
   `mouth.hook` + `mouth.jawEnd` give a hooked beak (Triceratops). Teeth (`head.teeth`) are
   few, blunt pegs set inside the lip; plant-eaters have none. `head.jawOpen` caps the gape
   (default 0.56 rad ≈ 32°).
3. **Limbs**: `spec.hind` / `spec.fore` = joint position, segment lengths and rest angles,
   radii, foot type (`toes` or `stump`). Each limb is a tube with its own bones; theropod
   hind legs have three segments (thigh, shin, metatarsus). `foot.sickle` raises the inner
   toe with a big curved claw; `fore.wing` puts a row of feathers along a free forearm;
   `fore.fold` = how a free arm folds when lying down.
4. **Extras** (`spec.extras`, each documented above its function in build.js): `horns`,
   `lumps` (skin-coloured brow ridges), `frill` (solid shield sweeping back over the neck,
   coloured rim and spots), `plates` (thin flat kites), `tailSpikes`, `club`, `armor`
   (keeled scutes in rows, or `spiky` cones), `sail` (optional colour `bands`), `crest`
   (tube; `color` makes it bright, `taper` lets it grow out of the forehead), `fins`,
   `quills`, `feathers` (rows of flat feathers), `fan` (tail fan), `plume` (head tuft).
   They address the spine by station index (`f0`, `f1`). Feathers and plates are flat and
   double-sided: one smoothing part per face, or the normals cancel out.
   `dome` (#111, the Pachycephalosaurus): a thick, broad, fairly flat ellipsoid of bone on the skull
   (`t` along the head, `y` up, `r` its radii, about as wide as the head). It is drawn with the
   **skin** material and mapped onto the head's own texture as seen from above (`DOME_V` in
   build.js; skin.js paints the bone into the top strip of the head, which the dome hides): so
   its lower half is the head's pink, matte and pebbly, and only the top is bone, a darker ochre
   (`color`, 0xc9925e) with freckles and pits (`freckle`), fading out from `cap[0]` to `cap[1]`
   of its radius. At the back corners of the skull a few **blunt** knobs of uneven size
   (`knobs`: `n` a side, `sizes`, the arc `a0`/`a1` × π where π is straight back, `col` → `tip`,
   dome ochre going rose-brown), and two skin-coloured bumps on the nose (`nose`). History: a
   pale smooth dome read as an egg on its head; a tan one with a pale ring of knobs still read as
   an egg (asleep, in front of the curled body) or a bald scalp with a pearl headband (a tiara
   under the crown); mapped by the angle from its top, the texture smeared into rings (a
   cinnamon bun). A baby's skull poked through a dome that was too low (the baby's dome is raised
   and flattened in `applyAge`). A hat sits on top of the dome (`crown()` in build.js).
   `foot.thumb` (#111, the Iguanodon): an ivory spike with a darker tip (`col`, `tip`, `fade`) on
   the inner front of the wrist (`at` along the forearm, `in`, `fwd`), skinned to the last bone of
   the limb only (so it moves with the hand), standing **up and a little forward** at rest
   (`dir [0.15, 1, 0.6]`), `len`, `r`. Two spikes pointing in and up crossed into a white X between
   the front feet: from the game camera, crossed bones on the grass. It shrinks to a nub on a baby.
   `spike()` takes `fade` (> 1: the tip colour only near the tip).
   December 2026 (the four after the first ten): a **horn** takes its own `col` and `tip` colours,
   `blunt` (a rounded end: the Allosaurus' orange brow horns, which must read as a soft ridge, never
   as devil horns) and `fade`. A **frill** takes `spikes` (the Styracosaurus' crown): `{ at, sizes,
   len, r, up, col, tip, fade }`, `at` a list of fractions of the frill's span (0 = the top
   middle; every other one is mirrored), each spike grown from the rim outward along the frill and
   `up` towards the sky, named `spike` (so check-outfits keeps hats out of it). A **crest** takes
   `grow` (how big it is on a baby, default 0.26): the Corythosaurus' helmet stays at 0.62, so the
   baby already has its round crest.
   December 2026 (the second wave): **fins** (until then unused) is a thin pair of upright plates on
   the head: `{ t, x, y, y1, len, h, lean, color, base, rim, rimW, outline, name, grow }`, `outline` a
   list of [along, up] points (−0.5 … 0.5, 0 … 1) for the shape, `y1` the foot's height at the front end
   (so it follows the snout down), `rim`/`rimW` a coloured edge (the Dilophosaurus' white rims) and
   `grow` the size on a baby (default 0.45; its crests 0.7, so a baby has them). Named `plate` so
   check-outfits keeps hats out of them. A hand's `clawBaby` is how long its claws are on a baby
   (default 0.8): the Therizinosaurus' stay 1.1, so even a baby has its long claws. A `feathers` row
   with `low: true` is short fluff: the cape lies over it (otherwise the cape gets a slit for it, and
   its side rows left only two thin strips of cape, out of sight).
5. **Derived data** returned for the rig: `dims` (length, height, hipY, chin, bodyR, front, …),
   `legs`, `eyes`, `chains`, `rest` (profiles the pose solvers need), and `anchors` for
   outfits (`hat`, `glasses`, `neck`, `back`). `spec.scarfAt` moves the neck anchor
   (Triceratops: under the frill; Ankylosaurus: right behind the head), `head.hatT` /
   `head.hatS` place and size the hat (`head.hatLift`, `spec.ringAt`, `spec.ringGrow`: "Keeping hats and the swim ring
   out of horns" below); a hat sits on top of a tube crest automatically.

`node tools/check-geometry.mjs [species]` prints triangle counts and the signed volume per
part. Negative = inside-out winding for closed parts; open sheets (palate, cheeks, teeth,
feathers) can be negative or ~0 and mean nothing. Budget: 4–6 thousand triangles a dinosaur.

## Colours and skin (`skin.js`)

**One signature colour per species**, saturated, spread round the hue wheel, away from the
grass green and the sand of the themes, always with a pale belly. At game size colour is
what tells them apart, so do not add a second palette that drifts towards a neighbour:

| species | colour | extra |
|---|---|---|
| T. rex | terracotta red | dark stripes |
| Triceratops | sandy orange | frill with red rim and spots |
| Stegosaurus | teal | yellow → orange plates |
| Brachiosaurus | slate blue | |
| Ankylosaurus | warm brown | cream scutes |
| Parasaurolophus | golden yellow | magenta crest |
| Velociraptor | ginger over white | blue-tipped wing and tail feathers |
| Spinosaurus | blue-violet | orange / red banded sail |
| Pachycephalosaurus | rose pink | dome: the head's pink below, freckled ochre top; rose-brown knobs at the back corners |
| Iguanodon | plum purple | pale lilac stripes, ivory thumb spikes with dark tips, a light horn beak |
| Allosaurus | charcoal | bright yellow stripes, cream belly, blunt orange brow horns |
| Styracosaurus | raspberry red | dark spots, gold-rimmed frill with six cream spikes tipped gold |
| Diplodocus | warm grey | bands, a row of little orange spines down its back |
| Corythosaurus | turquoise | dark stripes, a helmet crest from turquoise to red-orange |
| Dilophosaurus | bright chartreuse | dark stripes, cream belly, two thin red crests with white rims (no frill: that is a film's) |
| Therizinosaurus | cream-ochre | fluff, russet head and neck feathers, a pale beak, dark claws |

A 512×256 canvas per individual: back → flank → belly gradient from the palette (shifted
only a little by the individual's `seed`, so every individual keeps the species colour),
then a pattern (`stripes`, `spots`, `blotches`, `bands`, `none`), speckles, beak / nostril /
eye shadow. `skin.bellyStart` / `bellyEnd` place the pale belly. `uv` maps around and along
the body; `uv1` carries a tiling Voronoi scale bump. Limbs sample the flank colour only
(a limb that reached into the belly colour looked like a plaster on the shoulder).

## Babies (`applyAge`)

`applyAge(spec, age)` morphs the adult spec (age 1) towards a hatchling (age 0): bigger head
and eyes, shorter snout, neck and tail, chubbier body and legs, and scale ×0.5. Stages:
0 baby (age 0), 1 kid (0.5), 2 adult (1). Growing = rebuild the model at the next stage
(`Actor.growTo`).

The signature feature must still tell the species on a baby: frill, plates, sail, armour
and feathers stay large. Only what really grew late is small: horns are stubs, the
Parasaurolophus crest is a low bump, the Ankylosaurus club a tiny knob.

## Rig and animation (`model.js`)

`update(dt)` each frame (no allocations: buffers are made in `_prepareRig`):

1. Smooth every pose channel towards its target (`RATE` table = responsiveness).
2. **Gait** from `speed` and `turn`: stride frequency and length, duty factor, foot paths
   with lift; hips bob and sway. Feet are planted with 2-bone IK (theropods solve a third,
   controlled metatarsus segment). Quadrupeds trot (diagonal pairs). `gait.runUp: [v0, v1]`
   makes a quadruped rear up and run on its hind legs above that speed (Parasaurolophus).
3. **Spine**: a small sagittal FK chain hips → spine → chest → neck → head adds `bodyPitch`,
   breathing, `sit`, and the two **solved poses** below.
4. **Look-at**: `lookYaw` / `lookPitch` are shared out over neck and head bones; `eyeLook`
   turns the eyeballs.
5. **Tail**: travelling wave plus `tailWag` and `tailLift`. `spec.tailStiff` stiffens the
   rear part (raptor, Ankylosaurus), `spec.tailLiftK` scales `tailLift` (the Ankylosaurus
   club stays low when it roars).
6. **Face**: blink timer, eyelids, `jaw`. The lids are half-spheres in the face colour with
   a **dark rim**: a shut eye is a dark curved lash line, not a skin-coloured bulge.
   `brow` slants the upper lid (cross / sad). Eyes are big on purpose (bigger still on
   babies); the lower lid rises to meet the upper one when the eye shuts.
7. Squash and stretch (`squash`), `wiggle`, `shake`, `nod`, `armWave`.

### Solved poses: lying and eating

Both are solved **once when the model is built** (`_solveLie`, `_solveEat`), because one
formula never fitted eight body plans; `update` only blends towards the stored angles.

- **Lying** (`pose.crouch = 1`; sleeping adds `lidU = 1`): the body pitches until belly
  touches the ground under hips and shoulders, the neck is laid down joint by joint like a
  rope and curled to one side until the chin rests on the ground (checked through the real
  bone matrices), the tail lies down and curls round the same side (the side depends on the
  seed), legs fold under, free arms fold against the chest, breathing gets slow and deep.
  Tune per species with `spec.lie = { yaw, head, tail, level, sink, flat, chest, joint, ground, roll }`.
  `roll` (radians, #111) lays the head on its cheek, the top of the head towards the body, so the
  face (the shut eye) looks up at the camera: the Pachycephalosaurus (−1.1), whose dome in front of
  the curled body was an egg from above. The head is settled on the ground through its sides
  (`rest.headSide`, the dome's too) as well as its chin. A stiff tail (`tailStiff`) is not stiff
  lying down: its curl is spread evenly and update() blends the stiffness away × (1 − lie); curled
  only near the hips, the stiff rest of the Pachycephalosaurus tail stuck up like a spike.
- **Eating** (`pose.headDown = 1`): the mouth must reach the ground where actor.js puts the
  food **without the head tucking under the chest**. The snout never points further down
  than `nose` degrees; a grid search over body pitch, lean-back and how the bend is shared
  along the neck finds the pose, so short-necked animals dip their shoulders (front legs
  bend) and Brachiosaurus lowers its neck in one even arc. Tune with
  `spec.eat = { nose, body, crouch, lean, joint }`.

If a species' proportions change, look at `?grid=1&pose=sleep` and `?grid=1&pose=eat`
(adult and `&stage=0`) before anything else.

Emotes (`emotes.js`) and actor states only ever write targets, e.g. happy =
`tailWag 1, lidL 0.6, jaw 0.35`. Emotion must read from far away: tail, eyelids, mouth,
hops and thought bubbles carry it.

## Tricks (#83)

The close-up's body tricks were too small to notice ("the owner barely notices them"). Since #83
each is **a bit over the top**, designed per species, with a start (a little bounce or a hop), a
held peak (about 2½ s) with a ring of sparkles when it is reached, and a finish (it lets go with a
hop; the star comes at the end). The test for every choice: *could a three-year-old tell from
across the room, with the sound off, that this is "give a paw" and this is "sit", and that they
are different?* Versions were compared in the real close-up camera (it sees the dinosaur nearly
from the front, its right side a little, the head turned to the child), not only in the lab:
the lab's side views flattered poses that the close-up hides behind a head or a frill.

Pose channels (model.js), solved once per build in `_solveTricks` from the spec:

- `paw` with `spec.paw = { leg, side, ang, reach, out, foot, lean, rear, sink, tuck, arm, other }`:
  one limb (`leg`: `fore` = a front foot, `arm` = a free arm, `hind` = a hind foot) of the right
  side (`side: -1`, the one the camera sees) goes `ang` degrees up from hanging straight down and
  `out` radians out sideways (out is what makes it visible: straight forward it ends in front of the
  chest, behind the head or inside the belly); `rear` tips the body up, `tuck` takes the other front
  foot off the ground too (standing up on its hind legs), `lean` rolls the body away from the paw.
  A free arm uses `arm: [raise, elbow, out]`.
- `sitUp` with `spec.sit = { pitch, back, neck, head, beg, tail, slide, sink, rump }`: the body tips
  up by `pitch` round the hips and drops until the rump touches the ground; the head stays level and
  looks up proud; `beg` lifts the front feet (not used: it looked like a paw). The everyday `sit`
  (watchers, sulking, the tummy rub) is unchanged and smaller.
- `roll` with `spec.roll = { ang, wide, head, side }`: rolled over onto its back round the long axis
  (away from the camera, so the pale belly faces the child), lifted so it rests on its back, legs
  pedalling in the air, the head turned back by `head` so the face stays nearly upright.
  `roll.lift` (#111, the Pachycephalosaurus 0.9, with `head 1.0`): the neck curls towards the belly so
  the head is held up off the grass, the right way up; on its back with the head turned only part
  way, its dome sank into the ground, upside down, the mouth open.
- `bow` uses existing channels (`bodyPitch` = −`spec.bow` (0.55), `tailLift`, `lookPitch`): chest
  down, tail up high, eyes on the child.

`spec.tricks` names a species' two body tricks (default `['paw', 'sit']`); spin and speak are for
everyone. `trickFor(spec, kind)` turns a trick it does not do into the one it does instead (a paw
for a T. rex is its bow), so a wish, a chest tap or a test can never ask for the impossible.

| species | its first trick (chest tap) | sit | why |
|---|---|---|---|
| T. rex | **bow** (instead of a paw) | sits up like a teddy, body upright (pitch 1.0), tail flat behind, tiny arms up | its arms are too short to see; a hind foot lifted forward disappears under the belly in the close-up (tried at 45–100°). A bow is the opposite silhouette of the sit (tail up, head down vs. head up, tail down). Rolling over was clearer still but looked like a dead T. rex with its toothy head upside down |
| Triceratops | **paw**: stands up on its hind legs, one front foot straight up beside the frill (`ang 160, out 0.7, rear 0.6, tuck 1`) | a dog's sit: rump down, front legs straight, chest up (0.95) | on four legs a raised front foot hides behind the frill (tried 95–150°, out 0.25–1.2) |
| Stegosaurus | **paw**: stands up tall, one front foot up (`rear 0.85`) | dog's sit (1.0) | short front legs: same as the Triceratops |
| Brachiosaurus | **paw** on four legs: the near front leg high up and out (`ang 150, out 0.6`) | rump down, neck straight up (0.75) | its column legs are big enough without rearing; rearing a long neck leaves the picture |
| Ankylosaurus | **roll over** (instead of a paw) | sits up like a bear, belly out (0.95) | legs far too short for a paw to show, and standing up looked like its sit; on its back with four stubby legs pedalling is unmistakable and very funny |
| Parasaurolophus | **paw**: stands up on its hind legs (as it does to run), one arm up by the crest | sits on its haunches (0.95), tail along the ground | |
| Velociraptor | **paw**: the feathered arm held out wide, like a wing to shake (`arm [2.0, −0.3, 1.6], rear 0.5`) | sits upright (1.0) | raised straight up the arm vanished behind the neck; out to the side the blue-tipped feathers show. A bow (tail fan up) was clearer still: an option for the owner |
| Spinosaurus | **paw**: a big clawed hand up beside the head (`arm [2.8, 0.4, 1.2], rear 0.45`) | sits upright (0.9), sail high | arms long enough; a hind foot hid under the belly |
| Pachycephalosaurus | **bow** (deep, 0.65: it shows the child its dome) | sits up like a teddy (0.95) | arms far too small for a paw |
| Iguanodon | **paw** = thumbs up: stands up, one hand held out low at the shoulder (`ang 35, out 0.8, rear 0.85, tuck 1`) and **twisted** (`twist −1.1`) so the thumb spike points at the sky | sits on its haunches (0.95) | see "The thumb" below |
| Allosaurus | **paw**: its long arm held out (`arm [2.5, 0.3, 1.2], rear 0.4, lean 0.25`) | sits up (1.0) | unlike the T. rex its arms are long enough |
| Styracosaurus | **paw** as the Triceratops | dog's sit | built from the Triceratops |
| Diplodocus | **paw** as the Brachiosaurus | rump down (0.7) | built from the Brachiosaurus |
| Corythosaurus | **paw** as the Parasaurolophus | on its haunches | built from the Parasaurolophus |
| Dilophosaurus | **paw**: its small arm held out (`arm [2.3, 0.25, 1.25], rear 0.4, lean 0.25`) | sits up (1.0) | a slim theropod |
| Therizinosaurus | **paw**: its long arm out to the side, low (`arm [1.15, 0.15, 1.15]`, `other 0.15`) | sits (0.55) | held high the claws read as a threat or a wave |

**The Iguanodon's thumb** (#111). A spike that points along the arm (down when the arm hangs) can
never point up with the arm raised high: lifted beside the head it pointed down past the mouth
and read as a **tusk**; in front of the face as a nose horn. The first version pointed the spike
*inwards* (`dir [1, 0.7, 0.3]`): in the paw that worked, but standing and walking the two spikes
crossed into a white X between the front feet (crossed bones on the grass, from the game camera).
Since the review the spike stands **up and a little forward** at the wrist (`dir [0.15, 1, 0.6]`),
which points *back along* the forearm: so the hand is held out **low**, at the shoulder (`ang 35`),
the hand below the elbow, and the forearm is turned round its own length (`spec.paw.twist −1.1`,
radians: model.js turns `bones[1]` about its own axis with rotation order XYZ, so the twist happens
before the elbow bends). The spike then points ≥ 0.92 straight up at every stage in the paw and
≥ 0.91 in the two thumbs up, ≥ 1.1 head lengths from the mouth on a grown-up (probed numerically:
the spike's base and tip through the bone matrices; the full suite checks it, smoke-species2).
More forward in `dir` gives the twist more to turn (an inward lean made it worse). Raising the
hand higher would point this spike down again.

The close-up steps back for every trick but spin (`Visit._wide`) and accounts for how much taller
the pose is (`sitUp.tall`, `pawPose.tall`, `jumpPose.tall`, estimated from the solved pose); at the peak it frames
again on the pose itself (a sitting Ankylosaurus is twice as tall: its head left the top of a phone
held sideways). Sheets: `dev/lab.html?grid=1&trick=sit&t=2.2&rot=30&pitch=15` (and `&stage=0`).

### Learned tricks: jump and flop (#108)

A kid learns to **jump** (shown at the end of its growing-up show), a grown-up learns **flop** (a
gentle "play dead") and, where it can, **roll over**, one at a time (game-loop.md "Tricks learned
as it grows"). New channels (model.js `RATE`): `jump` (−1 crouch … +1 in the air), `rear` (a heavy
grown-up's stomp: front up), `flop` (lying on its side), `wink` (the camera-side eye only:
`setLids(upper, lower, brow, wink)` opens the right eye (side −1) by `wink`, so it peeks).

- **jump** (`trickPose` with `P.jump`): crouch (0.2–0.62 s), off the ground (0.62–1.3 s, hop
  1.15 × its hop height, clearly bigger than the hop that ends a trick), legs tucked
  (`jumpPose.tuck`), arms and tail up, a squash on landing. Babies do not jump (they do not know it).
- **stomp** (`spec.jump = { stomp: true, rear }`, grown-ups only: `jumpPose.stomp` is false for a
  kid, which jumps like everyone): a 5–40 t animal never has all four feet off the ground. Instead
  the front comes up by `rear` (the body pitches up round the hips, front feet lifted in front of
  it, head up proud), held, and comes down with a squash, a dust ring, a drum thump and a small
  camera shake. Triceratops 0.35, Stegosaurus 0.4, Brachiosaurus 0.22 (its neck already goes up),
  Ankylosaurus 0.5 (at 0.3 the short-legged tank barely moved).
- **flop** (`spec.flop = { flat, ang, head, splay, fold }`): it lies down onto its side, the same
  way it rolls over (`rollPose.side`: belly to the child), `ang` 84°, the head turned back by
  `head` so the face stays upright, legs folded (`fold`), tail tip still wagging a little (the wag
  is damped towards the hips and droops: a wag round the vertical axis of a body on its side swung
  the tail up into the air). Eyes shut with a happy squint, mouth closed; at 2.2 s the camera-side
  eye pops open (`wink`), a giggle (jaw) and it jumps back up. Never limp or upside down: it must
  read as "pretending, and enjoying it", not hurt. `flat: true` (the big four-legged ones) is a
  **pancake** instead: belly down, legs splayed out sideways (`splay`), the neck curled to its right
  (to the child) — on its side a Triceratops showed its frill edge, a Stegosaurus its plates.
- **roll** for the ones that learn it: the existing `spec.roll` (#83).

| species | kid | grown-up jump | learns (in order) | not, and why |
|---|---|---|---|---|
| T. rex | jump | jump | flop (on its side) | roll: a toothy head upside down (#83). Its calm teeth show with the mouth closed (part of the model) |
| Triceratops | jump | stomp (0.35) | flop (pancake), roll | |
| Stegosaurus | jump | stomp (0.4) | flop (pancake) | roll: it would lie on its plates |
| Brachiosaurus | jump | stomp (0.22) | flop (pancake, neck curled to the child) | roll: the neck goes into the ground |
| Ankylosaurus | jump | stomp (0.5) | flop (pancake) | roll is already its own trick |
| Parasaurolophus | jump | jump | flop (on its side), roll | |
| Velociraptor | jump | jump | flop (on its side) | roll: on its back the S-neck puts the head into the ground (lab, `&trick=roll&s=velociraptor`); the side flop is borderline "a bird lying down", kept because the head stays up and the eye peeks |
| Spinosaurus | jump | jump | flop (on its side, the sail lies out like a fan) | roll: the sail would go into the ground |
| Pachycephalosaurus | jump | jump | **bonk**, roll | |
| Iguanodon | jump | jump | **thumbs**, flop (on its side) | |
| Allosaurus | jump | jump | **clap**, flop | |
| Styracosaurus | jump | stomp (0.35) | **crown**, flop (pancake) | roll: the spikes would go into the ground |
| Diplodocus | jump | stomp (0.25) | **swish**, flop (pancake) | roll: the neck goes into the ground |
| Corythosaurus | jump | jump | **trumpet**, flop, roll | |
| Dilophosaurus | jump | jump | **crests**, flop | roll: the crests would go into the ground |
| Therizinosaurus | jump | jump | **tummy**, flop | roll: the long claws and the pot belly |

**Own tricks** (#111): the two species after the first eight each learn a trick of their own first.
- **bonk** (Pachycephalosaurus, `trickPose` 'bonk', 4.6 s): a ball pops up on the grass in front of
  the dome and rolls up to it (a prop, `a.trickBall`, never the park's ball: learn.js `bonkBall`, the
  same in the close-up and the park); eyes on it, head down so the dome is in front, a wiggle of the
  bottom; a little lunge and at `BONK_HIT` (1.3 s) a gentle bonk: the ball flies up in a high, slow
  arc to one side, bounces twice and goes with a sparkle; it watches it, giggles, hops. Never a
  friend or the child, and no stars at its head (stars round a head read as "seeing stars", it hurt):
  the boing is a sparkle at the ball, and in the park's stone act the sparkles come off the top of the stone. The ball mesh is 1 m
  round: scale it by `BALL_R` (the first version filled the close-up with a giant beach ball).
- **thumbs** (Iguanodon, the `thumbs` channel, 4.4 s): the paw's stance with both hands at once (both
  twisted), a sparkle at each thumb, a proud call, a little pump of the hands, a hop.
- December 2026, the four after the first ten (TRICKS is append-only: the ids are in saves):
  - **clap** (Allosaurus, the `clap` / `clapIn` channels, 4.2 s): it leans in (bodyPitch 0.28), both
    free arms come up and in (`CLAP` in model.js: raise, elbow, open, shut) and the hands meet in
    front of the chest at each of `CLAPS` (0.95, 1.4, 1.85, 2.3 s; `clapIn` a third of a second in and out, `shut`
    1.1 so the wrists come to under a third of their resting gap: smoke-species3 measures it frame by frame): a soft tap and a sparkle between
    them; a giggle. Tuning history: raised less than ~1.6 rad the hands met at the belly, out of
    sight; more than ~2.2 they went into the chest; with the head tipped up the teeth showed too
    much (it looks level now).
  - **crown** (Styracosaurus, 4.6 s): a shallow bow (bodyPitch −0.3, nose only a little down: the
    Pachycephalosaurus' deep bow hid this face), so the spiked frill faces the child; the `glow` channel
    tints the hard parts (not the claws, teeth or mouth: `dullMat`) towards `spec.glow` (a warm orange, `hardMat.color`) and lights them
    (`hardMat.emissive`), with a chime, a happy shake; then it goes out. Emissive alone washed the cream
    spikes out to white: nobody saw a glow.
  - **swish** (Diplodocus, the `swish` channel, 4.4 s): a look over the shoulder, then the tail
    swings far to one side, back across and to rest (the channel adds to the tail bones' follow,
    more towards the tip); soft whooshes with a sparkle off the tail tip. Never a crack: the owner's
    brief, a whip crack would startle.
  - **trumpet** (Corythosaurus, 4.4 s): head up, three notes out of the crest at `TOOTS` (its own
    voice, pitch 0.9 → 1.06 → 1.26, the last long), music notes from the hat anchor (the crest top).
- December 2026, the second wave (the two after the first fourteen):
  - **crests** (Dilophosaurus, the `shuffle` and `glow` channels, 4.6 s): a side-to-side head bob
    (`lookYaw` and `headTilt` follow a sine), a two-step shuffle (`shuffle` −1 … 1 rolls the hips and lifts the
    other foot), and its crests flash on each of `DANCE` (0.9 … 3.1 s): `glow` pulses, a soft tap, a sparkle at
    the hat anchor and a `note` going up the scale; a proud hop. The glow tints only the hard parts that may light
    up (`hardMat`: horns, spikes, crests, plates, a sail); claws, teeth and the mouth are a group of their own
    (meshbuilder.js `DULL`, model.js `dullMat`) and stay as they are (#166: they flashed too).
  - **tummy** (Therizinosaurus, the `scratch`, `rub` and `thump` channels plus `sitUp`, 5 s): it sits up, both
    arms come in so the long claws lie on its own lower tummy (`SCRATCH` in model.js: raise −0.45, elbow 0.9, in
    0.55) and rub in turn; its camera-side foot thumps at `THUMPS` like a happy dog's, a puff of dust; blissful
    lids, a giggle. Tuning history: arms raised with the claws up read as monster claws (a threat); arms stuck
    straight out read as a zombie. Low on the tummy is the only pose that reads as a scratch; smoke-species4
    checks the hands stay well under the head (under three quarters of its height) at every age.
- Their ball play: `spec.ballBonk` turns the Pachycephalosaurus' kick into a bonk (ballplay.js: head
  down, a wiggle, two little steps, the kick with a boing, a hop).

`spec.learns` lists what a grown-up learns, in order (default `['flop', 'roll']`, minus its own
tricks, at most three). A species' own big trick (the realism notes' "headbutt", "show off the
crest" …) was meant as a third: none of the first eight has a cheap one yet, so each learns one or two
(the Pachycephalosaurus and the Iguanodon do: bonk and thumbs, above; so do the four after the first ten and the two after them).
Sheets: `dev/lab.html?grid=1&trick=flop&t=2.6&game=1`, `&trick=jump&t=1.0` (`&stage=1` for kids),
`&pose=stomp&stage=2`; the full smoke test checks a jump leaves the ground, a stomp keeps the hind
feet down, a flop lies on its side (or belly down) with one eye open, a roll is onto its back.

## Adding a species

1. Copy the closest species in `species.js`, change the spine stations, head, limbs, extras
   and palette; add `diet`, `likes` (food ids it eats), `voice` (a preset in audio.js).
   Give it its own colour (table above) and one exaggerated signature feature.
2. Check adult and baby in the lab, all poses (grid and game camera); run `check-geometry.mjs`.
3. Add its name and three true, friendly facts to `i18n.js` (EN and NL).
   Give it `spec.paw` / `spec.sit` (or another first trick in `spec.tricks`) and look at the
   tricks in the real close-up (see "Tricks" above): the full smoke test checks they are big.
   Decide what it learns as it grows (`spec.learns`, `spec.jump`, `spec.flop`: "Learned tricks").
4. Nothing else is needed: eggs, album, thumbnails and outfits pick it up automatically.
   Hats fit through `head.hatT` (where on the skull the hat sits) if the default looks off; `npm run check`
   (`tools/check-outfits.mjs`) fails if a hat or the swim ring goes through its horns, frill, plates or spikes (parts named `spike`, `frill*`, `plate`, `scute`, `sail`).

## Outfits (`outfits.js`)

Built procedurally at "unit head" size and fitted with the anchors from build.js, so every
piece fits every species. Three slots: `hat`, `eyes`, `neck`. The cape and the wings (#106) use the
neck slot and are fitted to the body surface (`anchors.body`, from build.js): they skin to the
dinosaur's own bones, so the cape bends when it lies, sleeps or sits up, and they keep clear of plates,
sails, feathers and armour by themselves (a slit for the plates and the sail, lifted over armour).
The backpack (December 2026) is the third body piece: a rounded box with a pocket on `anchors.body.at` between the
hips and the chest, with flat strap ribbons laid along the body surface (`ribbon(pts, ns)`: a strip through surface
points, lifted along their normals). `backBumps`/`clearance` decide: a gap along the spine (plates, sail, mane) splits it
into two smaller packs, one on each side (panniers); low armour only lifts it a little (the scutes hide under it,
`lift * 0.25`). The fairy lights' bulbs share one material per colour (`bulbMats`); `outfitGlow(night, t)`, called by
Game.update, sets their glow for every garland at once (`outfitGlowNow()` for tests). The moustache is a `FACE` piece:
two variable-radius tubes (`fatTube`) laid along the upper lip from `anchors.nose`, sampled against the head's own
sections (`hatAt`) so it hugs every snout, each ending in an upward curl.
Anything with `userData.flap` flutters (model.js); anything with `userData.swing = { axis, rest, k, ph }`
dangles: it sways a little standing and swings once a step walking (the bell, the bunny ears, the wizard hat's
floppy tip: put the part that moves in its own pivot group, its origin where it hangs from). A hat builder gets the
head it sits on (`headFit` in outfits.js, in the hat's own units: half-width, the heights of the axis, top and chin,
where the eye is, and `crownY(z)`, the top of the skull or a crest further along), for pieces that reach down the
sides (the headphones: the cups go behind the eye, the band over a crest). The balloon (`userData.float`) is turned to the world's up every
frame (model.js), leaning `back`/`out` by what `balloonLean` found when it was put on (#159): the least lean at which
its string and balloon clear the head and the worn hat (rest pose, a gap of 0.12 head lengths), and where the head sits
over the knot (its chin no lower than 0.15 head under it) also seen from the front, where a string behind the head reads
as going through it; check-outfits fails if such a head is not cleared with the widest hats. Neck pieces that must hang down or face
the front whatever the neck does use `neckFrame(a)`: the standing dinosaur's down and forward in the neck's frame
(the bell hangs straight down from a Brachiosaurus's upright neck; the bow tie faces the front, swept back a little
so the side view shows a face, not an edge). `dev/pocket.html?px=96&ids=…` shows pocket pictures
at the size the pocket draws them. `applyOutfit(model, outfit)`
re-attaches after a rebuild (growth). Face pieces other than glasses (`FACE` in outfits.js: the snorkel) get the
eyes and `faceFrame(model)` (the head's up and forward from the hat anchor, the eyes' half span, how far the skull top
is over them); a part tagged `userData.blow` becomes `model.blower` (the snorkel's top: the `blub` emote's bubbles
come out there). To add one: a builder function + an entry in
`OUTFITS` (+ `UNLOCK_ORDER` in ladder.js and the end of `LINK_IDS` if it should come out of a gift box).
After reshaping a head or neck, check `?grid=1&outfit=party,glasses,scarf` at all stages.

### Keeping hats and the swim ring out of horns, frills and plates (`fit.js`, UX review, December 2026)

A hat or a fat neck piece is placed per species and stage by measuring, not by hand-tuned numbers alone:

- `fit.js` `hardPoints(built)` samples the surface of the parts a piece must not go through (`spike`, `frill`,
  `frillBack`, `frillRim`, `plate`, `scute`, `sail`; limb claws are named `claw` and do not count).
  `pieceShape(obj)` turns a built piece into a small cylinder grid (24 sectors × height bins, the inner and outer
  radius in each), and `countClashes` counts the hard points inside it at a spot.
- **Hats** (`fitHat` in outfits.js): from the species' `head.hatT` the hat may slide along the skull (back, or
  forward no further than just behind the eye), lift a little (up to `head.hatLift` hat units, default 0.1; the
  Triceratops 0.3, halved on a baby) and tip (±0.3 / 0.6 rad), and it shrinks only as much as it must
  (binary search over sizes). Spots are tried cheapest first: moving, lifting and tipping all cost.
  **Visible beats perfectly clear** (owner, after the first fix: the fire helmet on a grown Triceratops was a red
  speck): a hat whose clean fit is under 65 % of the size it wants (`visibleHat`) perches on top of the species'
  `head.hatPerch` parts (Triceratops: `['frill', 'frillBack']`, the crest of the frill, already under 70 %; a hat
  there reads funny and clear; never a `brow` piece: the unicorn horn stays on the forehead), or, with no perch,
  keeps at least 70 % of its size where the least pokes through it (`touch`: a Stegosaurus baby's brim touches its
  first plate). A hat also
  has a **minimum size on screen**: `min` × body length (default 0.065, the sombrero 0.085), up to 1.8 × its own
  size, so a sombrero on a grown Brachiosaurus or Stegosaurus is not a coin. `fitted` hats (the headphones)
  keep their size and only slide; if nowhere is clean they stay at the default spot.
- **Fat neck pieces** (`fat: true`, the swim ring; `fitNeck`): a species may move it with `ringAt` (the same scale as
  `scarfAt`: 0–1 along the neck; **above 1 round the skull** at head t = f − 1; **below 0 round the body** behind
  the chest) and widen it with `ringGrow`. Triceratops: `ringAt -0.75` (round its middle, behind the frill, like a
  dog's); Stegosaurus `1.28, ringGrow 1.2` (round the back of the head: its plates start right behind it; it hides
  a little of the eye from straight beside, which is the price); Ankylosaurus `-0.3, ringGrow 1.2` (round the middle,
  loose over the armour, clear of the cheek horns). Thin neck pieces stay at `scarfAt`; a solver that moved them
  too made rings huge or sent them to odd spots, because the scutes and plates are rooted in the neck itself.
- **Seen, not only clear** (#129, owner on a tablet: the bow and the binoculars on a baby T. rex were worn and
  invisible). A baby's head is 1.5× and its neck 0.72× (applyAge), so on the baby and kid T. rex the head's back and
  throat swallowed the neck at `scarfAt` 0.72, and what hangs at the throat was inside the head. `fit.js` now also
  knows the skin: `skinTris` (every part but the hard ones and the mouth's inner sheets; each part is a closed body,
  they overlap) and `underSkin(p, dir)` (per part: the first of its triangles a ray meets faces away = inside it).
  `fitNeck` takes a quick look (`neckPeek`: 8 points round the band, 8 where the bow, medal and binoculars hang, one
  ray each, no piece built) and, if the band or the hanging part is under the skin, slides the piece down the neck
  towards the chest 0.06 at a time (at most 0.6, not below 0.1) to the first spot where it shows and has no more hard
  points in it than at `scarfAt`; every thin piece looks at the same points, so they all sit at the same spot. Only
  along the neck: a ring round the skull or the body (`ringAt` > 1 or < 0) stays. Slid today: baby T. rex 0.30, kid
  0.24, grown 0.06; baby Pachycephalosaurus 0.24 (kid 0.18, grown 0.06); baby Velociraptor and Parasaurolophus 0.12;
  baby Iguanodon 0.06 (`check-outfits -v` prints `slid`). `neckShows` (the thorough measure: the built piece's
  vertices, two rays each) is what the check uses. Not covered: being *behind* something (a baby Triceratops's bow
  was outside the skin but behind its frill from the side: see the bib); a hard part is not skin.
- **A bib on a frilled one** (#145): on a species with a `frill` extra (or a `spec.bibAt`), thin neck pieces leave the
  neck: `fitNeck` builds them round the head at t = `BIB_T` 0.27 (between the frill at 0.16 and the brow horns at
  0.36), on the head bone, upright (tan = the model's +z, the section's height divided by the head's slope so the
  ring still hugs it), and `ringAroundNeck` draws only the band's lower arc (`BIB_ARC` 0.95 π, ends rounded off): a
  strap under the throat, with the bow, bell, medal or binoculars hanging straight down in front of the frill. A
  full ring there read as a headband over the brow; at 1.2 π the ends stood up beside the eyes. The flowers follow
  the arc. No slide (the throat is the spot); the swim ring keeps `ringAt`. Seen now 62–86 % band, 75–100 % hanging.
- **`spec.neckGrow`** (`{ pieceId: factor }`, #145): a piece a size bigger on a grown-up (it lerps to 1 for a baby in
  `applyAge`; `pieceSize` multiplies). T. rex `binocs: 1.35`: sized by its thin neck they were small on the big body.
- **Glasses** lie on the face: the bridge goes from each lens's inner edge over the top of the snout a lens ahead of
  the eyes (`glassesBridge`: the head's section from `hatAt`, round-topped), not over the top of the skull, which on
  side-facing eyes and a big baby head read as headphones (#129). Lenses are 1.32 eye radii, 0.62 out of the eye.
  The pocket's picture (no built head) keeps the old arch.
- A fit is cached per species and stage (keyed by body length, head length and height): the first one on a
  Triceratops costs ≈ 40–110 ms on a desktop, later ones nothing.
- `node tools/check-outfits.mjs` (part of `npm run check`, ≈ 10 s, no browser) builds every species at every stage
  and fails if a hat is under 55 % of the size it wants (too small to see), a hat clashes (a `touch` hat: more than
  30 hard points inside it), a fat neck piece clashes, a neck piece's band is less than 25 % or what hangs on it less
  than 50 % outside the skin, or a pair of glasses rises more than 1.1 eye radii over the skull (run on the old code
  it listed the baby T. rex's bow, medal and binoculars at 0 % and the old arch at 1.2–1.5); `-v` prints each piece's size, PERCH, shift, lift, tilt
  and clash count. **A new species with horns, a frill, plates or
  spikes**: run it; if it fails, set `head.hatT` / `head.hatLift` / `head.hatPerch` / `ringAt` / `ringGrow` in its spec (nothing in
  outfits.js names a species). Known and accepted: the headphones and the thin neck pieces still touch the side
  horns, the frill or the scutes on Triceratops, Ankylosaurus and Stegosaurus (reported by `-v`, not failed).

Neck pieces take their size from `pieceSize(anchor)`: the *thin* side of the neck (the smaller
of half-width and half-height), and never more than 0.3 × the head length. Only the ring
itself follows the real neck section. Sizing from the half-width alone made the scarf a tyre
on the Ankylosaurus (neck twice as wide as high) and a horse collar on the Triceratops (neck
nearly as big as the body). The flower necklace spaces its flowers by distance along the
ring, so a wide neck gets more of them.
