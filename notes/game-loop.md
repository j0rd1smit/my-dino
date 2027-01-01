# Game loop v2 — "the dinosaurs ask, he works it out"

Written December 2026 after the owner's second round of feedback. This is the direction for
the core loop. Where it disagrees with `design.md`, this file wins. What is built and what
is not is in [state.md](state.md); the work itself is in the issue tracker (see
[roadmap.md](roadmap.md)).

## Why change it

The owner, about his nephew:

> I really do like that the game design is safe for a 3 year old. If he does not understand
> what he needs to do, nothing really goes wrong. […] I'm worried you underestimate his
> ability to find links and solutions a bit. And as a result this game loop could get boring
> quickly. 3 year olds are really good in following rules they have seen before in real
> life. For example now you can just pour food on the ground and the dino finds the correct
> one themselves. He has seen that the right food goes in the right feeder of the right
> pets. That is something he understands and thus can apply.

Version 1 was built so that nothing could be done wrong, and ended up with nothing to
*work out*: every button made every dinosaur happy. Safe, and boring after a day.

## The five rules of v2

1. **A dinosaur asks, with a picture. He works out what it means and does it for *that*
   dinosaur.** That small "aha" is the game. Everything else is a toy.
2. **Every task is a rule he knows from real life.** Hungry → its own food. Muddy → a wash.
   Poop → clean it up. Droopy plant → water. Bump → plaster. Tired → bed. Cross → make up.
   We do not invent game logic he has to be taught; we borrow logic he is proud to know.
3. **Still nothing can go wrong.** A wrong try is a funny "no" that shows the answer. A task
   nobody does sorts itself out after a while (without a reward). Nothing gets worse, ever.
4. **Never more than two things asked at once**, and quiet stretches in between. One thing
   at a time while he has a single dinosaur. If he wants something to do there is always one
   within half a minute; if he just wants to throw the ball, nobody nags.
5. **New things arrive one at a time, at the moment they make sense.** What play needs comes
   early and free. What is special — a new dinosaur above all — is earned by caring.

## Wishes

A *wish* is one dinosaur wanting one thing: a thought bubble that stays over its head, and
the animal acts it out (rubs its tummy, yawns, scratches a muddy flank).

| Wish | The picture | What he does | If he does nothing |
| --- | --- | --- | --- |
| hungry | its food | takes that food and gives it to *that* dinosaur (on it, beside it, or put down on the grass and eaten by it within 25 s: #130; the right food put down by itself goes to it) | it finds a snack by itself |
| cuddle | a hand stroking a happy head (a heart was read as "love", not as "stroke me") | strokes it (park or close-up) about a second, or pats it three times (#131: parents tapped; strokes and pats fill one meter, `Actor.cuddle`) | it nuzzles a friend |
| play | any toy in the box that is not already out (ball, bubbles, music, stick, trampoline, frisbee, drum, kite, tug rope, big ball, sandpit, seesaw, sprinkler, hula hoop, bowling pins, ball pit) | gives it that toy (takes it out of the pocket; the music: the dance) | it plays alone |
| sleepy | a moon | makes it night; its star comes **in the morning**, when it wakes up (#62) | everybody dozes off at dusk |
| teeth (sometimes, after a meal he gave) | a toothbrush; the close-up button beckons with one | close-up, the toothbrush, rubs | the bubble goes (it peeks) |
| trick (now and then, once tricks have been seen) | the trick's picture (paw, sitting dino, round arrow, a mouth with sound waves, or one it learned: jump, flop, roll; #108); the close-up button beckons with it | close-up, that picture (or its gesture) | ends after its time like any wish |
| sore (bump, sniffles) | plaster / syrup | close-up, the right remedy | gone after a few minutes |
| cross (squabble) | storm clouds over two of them, a snack between them | touches one of them, or (cleverer, a star) gives the other one a snack too | they make up alone, one eats it |
| muddy (after a roll in a rain puddle or its own mud) | a sponge | close-up: the sponge from the tray, every touch scrubs a patch off; clean = a star (the sponge stays in the close-up once washing has come, #72: on a clean one it only makes bubbles, no star, and goes back by itself after four spots) | the mud dries and drops off (about 3 min) |
| poop | — (it lies there) | taps it: a shovel carries it to the flower row at the back, a flower grows, a star | a dung beetle rolls it away |
| thirsty plant (not one of the things asked, #73) | droopy flowers (a bed, or the poop-flower row; on a phone only a bed) and a watering can beside them (#52) | taps the can, or the flowers: they stand up, a star | after 1½ min a shower comes and waters them (no star) |
| outfit | a hat, glasses or neck piece it is not wearing | dresses it in exactly that piece | it forgets |
| favourite place | its favourite thing (the pond, the tall tree …) | puts that decoration in the park | it forgets |

The director (`src/dino/wishes.js`; built for hungry, cuddle, play, sleepy, outfit, favourite place and wash — how it works in code: `architecture.md`, "Wishes and giving"):

- at most **1 wish while there is one dinosaur, 2 from then on** (a squabble, an ouch, a
  pile of poop or drooping flowers counts as one);
- the next wish comes 15–35 s after the last one ended; the first one of a session after
  about 8 s (2½ s in a brand-new game, and 6–10 s between the three first wishes);
- a wish lasts about 90 s, then the dinosaur helps itself: no star, no sad face;
- the youngest dinosaur asks most often (babies need more care; it is also how the next egg
  is earned);
- only kinds he has met are used, and a new kind is introduced alone (see the schedule).

**Giving.** One verb for everything in the tray: *take it, give it to somebody.* A tap on a
picture puts the thing "in his hand" (it lies on a drawn open palm with a soft light behind it,
beside the pocket, so it reads as "in my hand" and not as a plant in the park; everybody who
wants it looks up and the hungry one's bubble bounces every 1½ s); a tap on a dinosaur, or on
its bubble, gives it to that one. Dragging the picture onto a dinosaur does the same in one
move. A tap on the ground puts it on the ground like before. Held without a second tap, it drops
in front after **15 s while he is still learning who gets it, 8 s once he has fed three times**
(#134: a critic waited, it dropped after 6 s, and he concluded "tap the food and it eats"):
never stuck.

**Showing how (#134).** The owner: they "had a bit of trouble understanding they needed to click
on the food and then where to drop it". In the open food pocket the food a park wish asks for is
first and ringed, and the hand **presses it and glides along a low arc to the hungry one**: the
whole move in one picture, right for both ways (a drag, or tap then tap). With food in his hand
the hand glides from the palm to the one that wants it (0.6 s after he took it, then 3, 5, 8 s
apart; these follow his hand, so they are not counted in the 15 s of hand a minute). Feeding is
learned after three feeds (a tap or drag onto it, or food he put down that the hungry one ate).

**A bubble is a "show me" button (#134).** The first thing a toddler taps is the bubble ("I want
THAT"). A tap on it pops it with a bounce, the dinosaur turns to him and acts the wish once, and
he is shown *where*, never helped further: food, a toy or a decoration opens its pocket with the
thing ringed (and the hand comes at once); teeth, a trick, a hat or a wash opens its close-up with
the right pocket; a cuddle brings the stroking hand; a sleepy one wiggles the moon (the bubble
never makes night for him). No star, nothing counted. While a gift box waits, the box wobbles
instead (the box first). With food in his hand a tap on a hungry one's bubble gives it to that one.

- Right thing, right dinosaur: it is delighted, the wish is done, **a star and growth for
  that dinosaur**.
- Wrong food: sniff, head shake, and its bubble shows what it does eat. The food stays on
  the ground for whoever likes it.
- Food on the ground still gets eaten by whoever is hungry and likes it. That fills the
  tummy but earns no star: the star is for working out who gets what.
- Food that was refused stays where it is for a few seconds and **can be picked up again**
  (a touch puts it back in his hand), so a wrong try is followed by a second try, not by the
  game solving it for him. *Unless nobody awake in this place eats it* (#155, a parent: meat for
  the only dinosaur, a plant eater; she loved the "no", then every touch near it picked the
  meat up again and there was no way to give anything else): then a little bird takes it,
  about 3 s after the "no", after 15 s lying there, or when he touches it (during the "no": once it
  is over). It flies in from off the screen and out of it. A meat eater asleep does not count: its nap
  would leave the trap in place, and food is never scarce. A wrong
  try costs nothing and leaves nothing behind. Considered and not chosen: a cap tied to the
  number of dinosaurs (the cap was not the problem), a bin (one more thing to learn), and
  dragging lying food about (a drag from the pocket onto it was already a drop; the bird
  makes the rest unnecessary).
- Toys are not held: a toy lands in the park at once (with the dinosaur that asked for it, if
  one did). What he works out there is *which* toy.

**Said out loud.** The owner: two taps are fine "as long as you introduce it correctly with
the right visual feedback, or maybe spoken text". So the voice says *"Who is it for?"* the
first three times he takes a food, *"<name> likes that!"* when a hungry wish is answered and
*"<name> does not eat that."* at a refusal. The pictures still carry everything with the
sound off.

**Poop** (owner: "yes I like it please add. The family is fine with it"). 22–45 s after a
meal a dinosaur may sit down and leave a pile (never at night, never more than two, never
before his fourth wish). It counts as one of the things being asked. A tap is the whole
job: the shovel flies it to the flower row, a flower pops up (the row is his record, 14
at most, saved) and a star. The others sniff it and shake their heads. Nobody is ever dirty
or sad about it; after 2½ minutes a dung beetle rolls it away. A switch for grown-ups.

**The empty bowl** (built, then removed, #81). Once he had fed a species right three times
by hand, its hungry bubble showed an empty bowl instead of the food: now he had to *know* that
a T. rex eats meat. The owner, playing an old save, could not read the bowl himself (its three
"empty" lines read as steam: hot soup, which the game does not have). Decision: a hungry
dinosaur always shows its food, like every other wish; knowing what it eats is learned from
the pictures, not tested. The old `save.know` counter is no longer kept (old saves and links
with it still open).

## Rewards: three currencies, three meanings

One star meter paying for everything made a new dinosaur feel like any other present.

| What | Earned by | Feels like |
| --- | --- | --- |
| **Growing** (per dinosaur) | caring for *that* dinosaur: its wishes, playing with it | "I made it big" |
| **A new egg** | the baby growing to a kid (with two babies either one, #186; from the ninth egg on: every dinosaur grown up, #111) | "my baby is big, now there is room for a new one" |
| **Its favourite thing** | a dinosaur becoming adult: the decoration that species loves | "it is grown up and gets its own place" |
| **Stars → gift boxes** | everything else: wishes, finds with the binoculars, making peace, free play (slowly) | pocket money: hats, toys, decorations, places |
| **A holiday box** (24 Dec 2026) | a few minutes of play around one of 20 holidays through the year (Dutch ones, Christmas, Easter, Halloween, the Sugar Feast, Divali) | "it is Christmas in my park too": a nice extra |

So the chain of dinosaurs is: hatch → care → it grows → a nest arrives beside the proud
dinosaur → pick an egg → a new baby to care for. One baby at a time (two when he leaves one small for long: below).

**Two babies when one stays small** (#186, play test 3; the owner, 29 December 2026: his nephew "was stuck and could
not get a new dino because he did not understand he had to focus on the baby. But he wanted a new other dino"). The
baby's bottle proposed for it (`games/pt3/economy.md`, Part 1) he turned down (30 December): "I prefer it much more if
we could have 2 babies: maybe he likes the next one more and takes more care of it? Then you get the next egg if any of
them grows to the next stage", and as the last resort "just let it grow in the background". Built (`eggRule` and
`_babyStep` in src/game.js; the numbers are guesses, constants with a comment there):
- **A second nest** when the park's only baby has been a baby for `SECOND_BABY` = **45 minutes of park play**
  (`save.playT`: not the close-up, the games table, the night or time standing still), counted from its hatch
  (`babyAt` on the dinosaur). It goes where any nest goes (`_eggArea`; with no other place yet it opens the next one,
  as any nest does), and only while a species is left and a nest has somewhere to go: with every place full or a box
  waiting in it nothing changes (the gift boxes keep coming).
- **Then the park keeps two babies** (`save.twoBabies`, set when that second nest is sent, `_checkMeter`): the first of
  them to grow to a kid brings the next nest at once, beside it like any nest, so there are two babies again. Never
  three. A child who raises each baby within 45 minutes never sees any of it. A park that just has two babies at once
  (an old save from before the egg rule: tools/fixtures v1 and v2) is not one that keeps two: it keeps the one-baby
  rule, a nest once neither is a baby (the review of #186 found the flag first turned on there by itself). With two babies both get the baby's larger share
  of the wishes (it went to the youngest only, so the baby he had let wait asked like a kid; wishes.js `_next`).
- **Growing by itself, the last resort**: a baby that has been one for `BABY_GROWS` = **90 minutes of play** gets a
  point every `BABY_DRIP` = 3 minutes of play (not times `BABY_RATE`; no stars): from nothing a kid an hour later, with
  the usual growing-up show. A baby in another place grows that way too (the play clock is the park's), but only up to
  the edge of a kid (`BABY_EDGE`): it becomes one where he is, so he sees its show, and the nest follows it there, in
  the order he knows. Its window beckons while it waits there (`Game.atKidEdge`, ui/hud.js `_beckon`), also when a
  baby lives here (two babies). (Grown up out of sight, its show would be seen by nobody, and the nest would land here with
  nobody having grown.) The same during a trip (`travelling`: the old place's dinosaurs are there until the swap), and
  no trip starts while somebody here is about to grow up (`STAGE.travel` waits for `growing`: a window tapped in the
  second or two before the show does nothing; the show plays here and the nest lands beside it, #220), and while the
  trip's window opens (the half second before the swap) a baby fed here stops just short of a kid too (`_addXp`: its
  last bite then would cross with nobody left to see it; he feeds it again at home). Its
  show, like every growing-up show, waits while the album or the grown-ups' page is open (`STAGE.grow` has `sheet`:
  the album keeps the play clock running). Nothing grows past the baby stage by itself: a kid nobody cares for still
  holds the late eggs.
- **The late eggs** (from the ninth egg on, `LATE_EGG`: every dinosaur all grown up): no second baby; only the growing
  by itself, so they keep their slow pace. A second nest at seven dinosaurs is an ordinary eighth egg.
- **His park**, a save from before: a baby without `babyAt` starts its clock when this version first opens the park
  (`sanitize`), never at its old hatch (`eggAt`): nothing comes at once, the second nest 45 minutes of play later. Only
  a real number within 0 … `playT` is kept as a clock (anything else would start it long ago). A reload keeps both
  clocks (and its points). A transfer link carries `twoBabies` (true only, since #189: its last element, with the games'
  levels, #191 answer 7) but not `babyAt`: the clocks start again where it opens, as `eggAt`'s does, and a park that
  kept two babies keeps that rhythm there (a nest owed by "keeps two" waits for the second-nest clock, 45 minutes from
  the open: nothing is lost). A link from before carries neither, so such a park goes back to one baby's rhythm there
  until a second-baby nest comes again. An older copy of the game keeps both fields and plays such a park by its own rule (no nest
  while anybody is a baby). No new save version (architecture.md, "Save format").
- Checked in node: `tools/sim/babies.test.mjs` (every rule above, his park and every old fixture played, reloads, a
  trip, a window tapped just before a show, food during the window, the album; 30 mutants, 29 caught: the one left is where a second nest lands when an old proud one is
  remembered, a look).
- The older race of the same kind (a baby that grew from his care, and a trip started in the 1.4 s before its show:
  the show was lost until he came back, its nest landed in the new place) is closed by the same wait and the cap during
  the window (#220; the review of the first fix found the last bite in the window). An odd
  `playT` (not a finite number) is read as 0: an Infinity made every baby's clock Infinity and its growth NaN.
- Not built: "me too" (the baby asking for what the big one just got: economy.md F; the owner: not now), the bottle.
- **Pace** (pace.mjs's children run in node, 30 December 2026, 2 seeds each): from a new game over 180 minutes, the
  keen, casual and ignoring child never meet the second nest or the growing by itself (the longest a baby stayed a baby:
  21, 32 and 26 minutes of play); from his park (four in the valley, the youngest a baby) over 75 minutes neither. Only
  a child who answers every wish but never a baby's (and never taps one) gets the second nest, at 45 minutes, and then
  two babies: the dead end of economy.md, Part 1, now ends there.

**Favourite things** (built, issue #12; owner: "it might be nice if specific dinos want
specific features in the environment, e.g. one that likes a water pool where they can fish
or bathe", and: ideas that "give more personality to them and something to watch even if he
decides not to press anything"). The second growth step pays too: right after the
growing-up show a **big blue present** lands beside the new grown-up, and in it is the thing
its species loves. It is an ordinary decoration from then on (in the place tray, movable,
can be tidied away), except that it always stands *inside* the park, where the dinosaurs
can reach it.

| Species | Its thing | What it does there |
| --- | --- | --- |
| Spinosaurus | pond | wades in, a fish jumps, it catches and eats it |
| Brachiosaurus | tall tree | eats the leaves at its own height: the baby the lowest, the grown-up the top |
| Triceratops | fern patch | nose in, a rummage, three mouthfuls |
| Stegosaurus | sunny rock | lies on it and basks, stretches, hops off |
| Ankylosaurus | mud puddle | wallows from side to side, shakes itself |
| T. rex | roar rock | jumps on, roars, an echo answers |
| Velociraptor | tall grass | hides, peeks, pounces out (at a friend if one is near) |
| Parasaurolophus | hollow log | toots into one end, the notes come out of the other |
| Pachycephalosaurus (#111) | round wobble-stone (a squat granite boulder with a band of moss) | dome down, a wiggle, little steps, a gentle bonk: the stone rocks, boing boing, sparkles off its top; a happy head wag, a giggle (never a friend or the child, no stars at its head) |
| Iguanodon (#111) | heap of monkey-puzzle cones | a cone rolls to its feet, a front foot up high, a stamp: the cone cracks open, it munches the nuts |
| Allosaurus (December 2026) | giant chew bone | picks it up, lies down like a dog and gnaws it, tail thumping, a purr; puts it back and stretches |
| Styracosaurus (December 2026) | scratching stump | its flank against the bark, rubs back and forth like a bear, eyes shut, bark flakes; a shake |
| Diplodocus (December 2026) | leaf pile | back to the pile, a look over its shoulder, three swishes of its tail: the leaves fly; a giggle, a hop |
| Corythosaurus (December 2026) | blossom tree | sniffs the flowers, a nudge, petals shower down, a tickle … a happy sneeze, a giggle |
| Dilophosaurus (December 2026, the second wave) | singing stepping stones | a wiggle at one end, then it hops from stone to stone; each lights up and sings a note, one higher each; the whole row once more and a trill (a tap sings one stone) |
| Therizinosaurus (December 2026, the second wave) | springy fruit tree | a long arm up, a claw hooks the branch down to its mouth, munch munch (a little less hungry), it lets go: boing, the leaves shiver; hearts |

- **Any size uses it.** The thing is earned by the first grown-up of a species, but a baby
  of that species (there is one dinosaur per species, so: the same animal in an old park,
  or after a transfer) uses it just the same.
- **Something to watch, nothing to do.** About once a minute at most, never while it has a
  wish, an ouch or a squabble, a dinosaur walks to its thing by itself. No star for it: the
  act is the reward (a star would make it a machine). A tap on a dinosaur that is busy there
  gives a heart and lets it finish. The others only come and sniff, like at any decoration.
- **Putting the thing in the park calls its dinosaur**: it comes within a few seconds. So
  the present, and the place tray, show at once what the thing is for.
- **The wish.** With the thing tidied away its dinosaur now and then wishes for it (the
  picture of the thing; about one wish in five, never two such wishes in a row); putting it
  back is the wish done. Only once the place tray is open.
- **One present at a time.** A favourite thing waits for a gift box or a nest that already
  stands in the park. The one that just grew up goes first; a nest that is due goes before
  things owed from earlier. A park from before this existed is paid its grown-ups' things
  one at a time, with a pause of ¾ minute after each, so every thing gets its moment.
- **The pond** was a gift-box decoration before. It no longer is (favourite things are
  their own currency: 24 things are left in the boxes; the dinosaurs' binoculars come with his own, #48). A park that already has the pond
  keeps it; a Spinosaurus that grows up there gets no second one, it simply uses it.
- Nothing is ever broken by it, the leaves and ferns stay. The Ankylosaurus does come out of
  its mud puddle muddy (as everybody does from a rain puddle, #9): happy, and washed with the
  sponge or dry and clean again in three minutes.

**Pace** (owner, December 2026: "10–15 minutes is long for a play session, I rather think
0–5"; "maybe the 2nd you get slightly faster and 3rd slower and the 4th even slower …
because the interaction between two is nice and if you have to wait too long for it he
might quit before seeing it"). So:

- a session is **three to five minutes** and must hold at least one event (a gift box, a
  button, a growth, an egg);
- growth points count ×1.5 for the first baby, ×0.8 for the second, ×0.6 for the third and
  ×0.5 from the fourth on (`BABY_RATE`, only while it is a baby): the second dinosaur should
  hatch in the **second or third short session**, later ones take a few sessions each;
- gift boxes cost 3, 5, 7, 9 … stars (`STAR_STEPS`): the first one (binoculars) in the
  first session.
- the pointing hand (#133, `tools/pace.mjs` prints "hand seconds per minute"): at most **12 s a
  minute in the first five minutes** and **4 s a minute after minute 15** for the keen and the
  casual child (they learn, and the hands stop); never more than **15 s in any minute** (the
  coach's budget), also for the ignoring child, who never learns and keeps getting calm hands on
  wishes (that is fine: capped). A skill shown 15 times in one visit without being done rests until
  the next visit (a reload, or the page back after ten minutes hidden: `coach.newVisit`, review of
  #142: a tablet left open for days had them resting for ever).

**Measured** (`node tools/pace.mjs 30 2`, 15 December 2026, on the merged game: park cap (#5),
rain, mud and watering (#9, #10), catch, teeth and tricks (#44–#46), fetch (#50). The bot now
also answers toothbrush and trick wishes in the close-up, washes, waters, scoops and treats
ouches, each with the same chance and delay as any wish; two runs per child; minutes of play,
so "session 2" starts at minute 4 or 5):

| | keen (answers every wish) | casual (half, slowly) | ignoring (never) |
| --- | --- | --- | --- |
| first gift box (binoculars) | 0.6–0.7 | 2.2 | 1.5–1.8 |
| second dinosaur | 2.6–2.7 | 4.9–5.4 | 4.0–4.7 |
| third dinosaur | 8.9–9.0 | 16.5–16.7 | 14.7–16.4 |
| fourth dinosaur | 18.6–19.4 | 27.3 – later | 29.5 – later |
| gift boxes in 30 min | 9 | 6–7 | 5–6 |
| longest stretch with nothing new | 4.6–5.2 | 4.7–6.2 | 5.9–6.2 |

The keen child is where it was. The casual child got slower than in the measurement before
(same day, on the #9/#10 branch alone: first gift box 1.1–1.5, second dinosaur 2.7–2.8, third
10.3–13.2). Not yet explained; the likely cause is that the merged game asks for more kinds
of things (a toothbrush often right after a meal, a trick, a wash, flowers, piles) and a wish
the casual child lets run out holds one of the two "asked" places for its whole life. Two
runs per child, so partly noise. Still inside the targets (second dinosaur in the second
session, something new within about six minutes), but the casual child's margin is gone.
How often the toothbrush is asked for is one of the owner's questions in #57.

**Re-measured** 16 December 2026 for #62/#64/#75 (the sleepy star paid in the morning, time
standing still after a minute without a touch, change-overs at the start and every five
minutes; the children now call `game.touched()` whenever they act). Before → after, same day,
two runs each:

| | keen | casual | ignoring |
| --- | --- | --- | --- |
| first gift box | 0.58–0.59 → 0.57 | 1.07–1.34 → 1.09–1.37 | 1.49–1.56 → 1.35–1.97 |
| second dinosaur | 2.3–2.4 → 2.4 | 4.1–4.2 → 2.7–2.8 | 3.2–4.7 → 3.8–4.6 |
| third dinosaur | 8.8–9.2 → 7.7–8.8 | 11.3–16.2 → 9.5–12.3 | 12.5 → 12.2–13.3 |
| fourth dinosaur | 18.9–20.1 → 17.8–18.4 | 21.1 – later → 23.4–24.7 | 23.7–29.0 → 24.6–25.6 |
| gift boxes in 30 min | 9 → 9–10 | 6–7 → 7 | 6 → 6 |
| longest stretch with nothing new | 4.4–5.1 → 4.9–5.5 | 4.7–7.8 → 4.7–6.6 | 4.8–5.5 → 6.7–6.9 |
| seconds time stood still | – → 0 | – → 0 | – → 0 |

Within the noise of two runs: for a child who plays nothing changed (time never stood still for
any of the three; the ignoring child taps every 4–8 s). The ignoring child's longest quiet
stretch came out longer in both runs (6.7–6.9 minutes, mid-game); worth watching in the next
measurement, it may be noise.

**Re-measured after the review**, same day, now in sessions of five minutes (`SESSION=5`, each
opening with its change-over), two runs each; before = the branch before the review fixes
(whole-park change-overs, no "came home" hold), after = one-dinosaur change-overs, the 90 s
hold, growing up before the nest, the hatch that waits for a touch:

| tablet (park of 4) | keen | casual | ignoring |
| --- | --- | --- | --- |
| second dinosaur | 2.9–3.0 → 2.5–2.6 | 2.9–4.4 → 2.8–4.5 | 4.0–4.2 → 4.2–4.8 |
| third dinosaur | 11.0–13.1 → 8.9–9.6 | 11.8–14.5 → 9.8–11.2 | 11.2–14.6 → 14.7–14.8 |
| fourth dinosaur | 23.9–24.4 → 19.6–20.4 | 24.1–26.6 → 22.3–27.2 | 22.9–25.8 → 26.1–28.1 |
| longest stretch with nothing new | 3.7–4.3 → 4.1–4.8 | 4.6–5.2 → 4.7–5.1 | 6.4–6.6 → 4.8–7.0 |

| phone (park of 3, `ROOM=3`) | keen | casual | ignoring |
| --- | --- | --- | --- |
| fourth dinosaur (park full) | 18.5–21.4 → 17.1–18.0 | 20.2 → 24.6 – later | 26.1–28.1 → 27.0 – later |
| hellos / goodbyes at the gate in 30 min | 3–5 / 4–5 → 4–5 / 5–7 | 2–3 / 2–4 → 0–2 / 0–3 | 1 / 1–2 → 0 / 0–1 |

Within the noise of two runs. Time never stood still for any child. A family stays at most
the park's size for the first 20 minutes or so, so session change-overs only start to move
dinosaurs late in these runs; the parade the review found (a complete family of 8) is outside
them (a smoke step and the review's script cover it: one hello and one goodbye now).
**Watering no longer counts as asked (#73), measured 16 December 2026** (`node tools/pace.mjs
30 2`, before and after, same machine, busy with other runs; two runs per child):

| | keen before → after | casual before → after | ignoring before → after |
| --- | --- | --- | --- |
| second dinosaur | 2.2–2.4 → 2.5–2.8 | 2.7–2.9 → 2.7–3.6 | 4.1–5.3 → 4.0–5.0 |
| third dinosaur | 9.0–9.9 → 10.0–11.5 | 11.5–14.0 → 10.9–11.0 | 12.7–16.0 → 11.9–14.6 |
| fourth dinosaur | 19.7–20.3 → 18.4–23.3 | 22.2–27.1 → 22.1–22.7 | 23.7–26.7 → 25.3–27.6 |
| gift boxes in 30 min | 9 → 9 | 6–7 → 7 | 6 → 6 |
| longest stretch with nothing new | 3.7–4.3 → 3.8–4.7 | 5.6–6.4 → 6.3–7.7 | 5.5–6.6 → 5.5–6.9 |

Within the noise of two runs: freeing the "asked" place did not make the game measurably
quicker (the casual child's third and fourth dinosaur came a little sooner and more evenly; the
keen child, who waters at once, is unchanged). So #58's guess that watering cost the keen child
2–4 minutes is not borne out by this bot. With `ROOM=3` (a phone's park) the same: fourth
dinosaur 17.9–28.2 before, 17.6–27.9 after. (The phone's "no thirsty flower row" is not in
these numbers: the bot plays on a desktop-sized page. In the after runs the sponge arriving,
#72, still counted as an event, so their "longest stretch" may be a little flattered; pace.mjs
no longer counts it.)

So: the two dinosaurs meet in the first or second short session; each later baby takes
longer (2 → 6 → 10 minutes for a keen child), as the owner asked. A child who answers wishes
gets something new in every 4-minute stretch; a child who ignores every bubble is never
stuck, but has had one stretch of about six minutes with nothing new (mid-game, between the
fourth and fifth gift box). Re-measure after changing `BABY_RATE`, `STAR_STEPS`, `FREE_STAR`,
xp per act or the wish timing.


**Until everything is unlocked, measured 16 December 2026** (`node tools/pace.mjs 300 1`, two
runs for the keen and casual child, one for the ignoring one; minutes of play in 5-minute
sessions; the owner asked for the number in the README):

| | keen | casual | ignoring |
| --- | --- | --- | --- |
| every species hatched (8) | 78–83 | 107 | 88 |
| every gift unlocked (24) | 109–113 | 161–168 | 220 |
| every dinosaur grown up | 133–146 | 170–180 | 168 |
| 5-minute sessions with nothing new, of 60 | 14–16 | 26–29 | 36 |

Late in the game it gets quiet: once everybody has hatched, a gift box is all that is left
to arrive, and after the last gift no more boxes come (stars keep counting).

**Measured again with the first block of milestone 4** (34 gifts, 17 December 2026, `node tools/pace.mjs 300 1 keen`,
one run): gift box 24 at 127 min, box 34 and "every gift unlocked" at **227 min**, every dinosaur grown up 175,
every species 69; 27 of 60 five-minute sessions with nothing new (nearly all after minute 227: then nothing comes).
So about 3¾ hours for a keen child. The frisbee and the drum (#107) make 36 gifts (about 12 minutes more).
Measured again with 36 gifts and the play-together games (#21) and learned tricks (#108) in (`node tools/pace.mjs 300 1`,
one run each): keen: box 36 / every gift at **221 min**, every dinosaur grown up 180, every species 74; casual: box 29
at 283 min, every species 104; ignoring: box 24 at 286 min. Five-minute sessions without an event, of 60: 23 / 24 / 31.
pace.mjs does not count a learned trick as an event yet. The second block (#106: wizard hat, bird bath, bell collar,
kite, windmill, bunny ears, tent, headphones, bow tie) makes **45 gifts**. Measured (`node tools/pace.mjs 420 1 keen`, 18 December 2026, one run): box 24 at 123 min,
box 36 at 262, box 45 / every gift at **376 min** (6¼ h); every species 76, every dinosaur grown up 286; learned
tricks 1–10 at 116, 157, 181, 182, 225, 287, 302, 306, 315, 353. Five-minute sessions without an event: 36 of 84
(43 %), longest stretch 45 min: late gift boxes come every 7–10 minutes, so a 5-minute window often misses one.
The sights channel (#109) is meant to fill those gaps; the aim is ≤ 15 % (#112).
The perch (#110) and the third block (#106, #107: beanie, sunflowers, snorkel, tug rope, fountain, fire
helmet, sombrero, train, swim ring, little volcano, unicorn horn) make **57 gifts**. Measured (`node tools/pace.mjs
600 1 keen`, 18 December 2026, one run, with the later sights): box 24 at 115 min, box 45 at 376, box 57 / every gift
at **505 min** (8½ h); every species 75, every dinosaur grown up 199; sights 1–9 at 163–498. Five-minute sessions
without an event: 55 of 120, but 19 of those are the 95 minutes after the last gift; before it about 36 of 101
(36 %). Late gift boxes come every 5–17 minutes.

With the **two new species** (#111, ten in all) and the late-egg rule (`LATE_EGG`: from the ninth egg on the
youngest must be grown up), `pace.mjs 720 1 keen` (18 December 2026, one run): dinosaur 8 at 74 min, 8 grown up at
213, **the ninth hatches at 218 and the tenth at 256**, every dinosaur grown up **328** (5½ h), box 24 at 132, box
45 at 305, box 57 / every gift at **392**, learned tricks up to 14 (the last at 436), sight 9 at 500. More
dinosaurs make more wishes and so more stars: the gifts came sooner than in the eight-species runs (420 and 505),
so single runs vary by about 1½ hours. Five-minute sessions without an event: 79 of 144, of which 44 are after
the last sight (minute 500); before it 35 of 100. After about 8⅓ hours nothing new arrives: the next content
should land between hours 6½ and 10 (#112).

With **fourteen species** (the four after the first ten, 26 December 2026, together with the late-egg wait
`EGG_GAP_FROM`), `BASE=… node tools/pace.mjs 900 1 keen` (one run): dinosaur 8 at 80 min, the ninth at 204, the tenth
at 296, **the eleventh at 368, the twelfth at 496, the thirteenth at 705, the fourteenth at 784** (13 h); box 60 /
every gift at 376; learned tricks up to 21 (the last at 795). A new species can come out of any egg (three of the
species not yet in the park are offered), so a new one may hatch early: in this run the Styracosaurus was the second
dinosaur. The gaps between the late eggs are the youngest's growing up (the twelfth stayed a kid for 194 minutes):
longest stretch without an event 164 min, 99 five-minute sessions without one.

**The last two toys** (December 2026: the big ball and the sandpit, rungs 58 and 59, appended after the unicorn horn:
"toys come last", once everything else is his) make **59 gifts**. `BASE=… node tools/pace.mjs 600 1` (18 December
2026, one run each): keen: every dinosaur grown up 372, box 57 at 381, **the big ball at 386, the sandpit at 392**
(every gift 393), every species 238; casual: every dinosaur grown up 473, box 57 at 591, the big ball at 598, the
sandpit not within 600 minutes; ignoring: box 45 at 590 (grown up 446). In these runs both toys come after every
dinosaur has grown up, but that is the ladder's order and the pace, not a rule in the code: a child who earns
stars fast with few dinosaurs could open them earlier. Five-minute sessions without an event: 49 / 43 / 55 of 120;
longest stretch 92 / 23 / 21 min (keen: after its last gift). Time stood still: 0 s.

**The seesaw** (December 2026, rung 60, after the sandpit) makes **60 gifts**. `node tools/pace.mjs 600 1 <profile>`
(19 December 2026, the three profiles side by side, one run each): keen: every species 213, every dinosaur grown up
259, box 57 at 372, the big ball 377, the sandpit 384, **the seesaw 389** (every gift 390), sights 1–9 at 180–507,
learned tricks up to 14 (the last at 308); casual: every species 296, every dinosaur grown up 388, box 59 at 595 (the
seesaw not within 600 minutes); ignoring: every species 319, grown up 455, box 46 at 594. Five-minute sessions
without an event: 48 / 41 / 52 of 120; longest stretch 93 / 20 / 20 min (keen: the 118 minutes after its last gift
hold only three sights). Time stood still: 0 s. So for a keen child the seesaw adds about a gift's worth (5 minutes)
at the end; the keen run was faster than the 57-gift runs before the last three toys (392 – 505) because its
dinosaurs grew up sooner (259 against 328 – 372): single runs vary by more than one new gift adds. The gap to 10 hours
is still about 3½ hours of new things (#112).

**The ladder ordered by gameplay** (#143, 21 December 2026: toys at rungs 4, 8, 13, 20, 27, 34, 41, 48, 55, places at
5, 18, 45; "The gift ladder's order" below). One run per child, before (the old order, `pace.mjs 420 1 keen` and
`600 1 casual` on 1dcd973) → after (`pace.mjs 600 1 keen`, `600 1 casual`):

| | keen before → after | casual before → after |
| --- | --- | --- |
| toys arrive (minutes) | 5, 33, 205, 209, 235, 307, 361, 368, 379 → **6, 21, 51**, 92, 147, 198, 240, 283, 340 | 12, 56, 353, 363, 397, 492, 562, 572, 583 → **13, 43, 88**, 147, 231, 298, 353, 418, 499 |
| places: beach, snow, desert | 10, 45, 75 → 9, 81, 262 | 19, 76, 126 → 19, 127, 387 |
| fifth / eighth / tenth dinosaur | 42 / 76 / 203 → 35 / 68 / 200 | 49 / 102 / 292 → 58 / 108 / 292 |
| every dinosaur grown up | 266 → 260 | 384 → 368 |
| box 24 / 45 / every gift | 132 / 274 / 380 → 123 / 262 / **369** | 220 / 441 / 584 → 202 / 386 / **541** |
| 5-minute windows without an event before the last gift | 10 of 73 → 14 of 73 (to minute 365) | 37 of 116 → 35 of 116 (to minute 580) |

The pace did not move beyond the noise of single runs (the boxes cost the same; the dinosaurs grew a little sooner
in both "after" runs, so the boxes came a little sooner too). What moved is what was asked: the first three toys now
arrive inside the first hour for a keen child (before: two, then none for 2¾ hours) and inside an hour and a half for
the casual one, and no stretch between two toys is longer than about an hour (57 minutes, keen) or an hour and a half (84, casual). The keen
child's empty windows went from 10 to 14 of 73: nothing in the reorder adds or removes an event, so it is the run
(tricks and growing came at other times). Time stood still: 0 s.

**Making it last longer** (owner, December 2026: "10 h is the final goal … future content will make it happen …
make sure the pace is easier to extend in the future with minimal migration"). Everything that paces the late game
grows by adding, and none of it needs a save migration:
- **A gift**: put its id in a step of `STEPS` in `src/ladder.js` **where it is nice to get** (owner, 19 December 2026,
  #143: the ladder is ordered by gameplay value; 1 January 2027: in steps, each park its own order inside a step; see
  "The gift ladder's order" below): a hat or a decoration into the step of its stretch (`npm run check` says when a step
  gets too big or too one-sided), a toy as a step of its own. Append it at the end of `LINK_IDS` in
  `src/engine/save.js` (`npm run check` names any id that is missing there; that list is the link's number table and is
  never reordered). A gift in the middle is safe: a park gets the first gift of its order it has not got
  (`Game._nextUnlock`), and star prices go by the number of boxes opened, not by the rung. Every later gift costs the
  last of `STAR_STEPS` (20 stars, about 5–10 minutes of keen play) up to box 60, then a little more (the ramp, below). A park that had everything (`allDone`) gets gift
  boxes again. `npm run check` checks the ladder's shape (below). `FIRST_LADDER` (the first ladder's 24, for a save
  from before `allDone`) never changes. The "everything" scenario unlocks the whole ladder with `"*"`; `PINNED` in
  save-compat.mjs may lag behind.
- **A species**: add it at the end of `SPECIES` (the egg order); from the ninth egg on a nest waits until
  every dinosaur is grown up (`LATE_EGG`), so each late species adds roughly its whole growing-up time. Add it,
  grown up, to the "everything" scenario with its favourite thing (`npm run check` says so if you forget).
- **A later sight**: append to `LATER_SIGHTS` and give it a time at the end of `SIGHT_DUE` (append only; the gaps grow:
  the second five are 50, 55, 60, 65, 70 minutes apart); without one, each further one comes 45 minutes after the
  last planned time. A live park already past every due time gets the new ones `SIGHT_GAP` (30) minutes apart,
  each in a quiet moment, the first 30 minutes after its last arrival.
- Old saves keep what they have; unknown ids in a save or a link travel as plain names (`keepUnknown`, `toNum`).
Then run `node tools/pace.mjs 600 1 keen` and add the numbers here and in the README.

**The late price ramp** (owner, 26 December 2026: "at the end of the tree … increase the unlock windows slowly, making
it take slowly a bit longer to unlock things. Not a grind, but he gets the game now so he will be more efficient at the
end and we will want there to be a carrot to keep playing"). `boxPrice(rewards, owned)` in `src/ladder.js`: the usual
steps (3, 5 … 20), 20 stars up to box 60 (the old ladder's end: no park alive then pays more than before), then one star
more every 4 boxes, at most 30. Measured late-game rate (a pacing sub-agent, 25 minutes from the "everything" scenario):
3.4 stars a minute for the keen child, 1.9 for the casual one, so a box every 5.9 → 8.8 minutes (keen) or 10.5 → 15.8
(casual). Chance of a box in a 5-minute session at the top: 57 % / 32 % (before: 85 % / 48 %), so the ramp only ships
together with new things that arrive by themselves (species, sights), never alone. It goes by the smaller of boxes
opened and ladder gifts owned: an old park's `rewards` also counts the dance-party boxes of an early version. Never raise
the price of a box number a live park has reached (`npm run check` pins boxes 1–62); a gentler ramp or a later top is fine.

**The longer ladder** (owner, 26 December 2026: "he will run out of things to unlock"). Rungs 61–72 were appended
after the seesaw, alternating dress-up, decorations and two toys, so every box past 60 is a new thing (and each costs
the ramp's price): 61 **duck hat**, 62 **sprinkler** (toy), 63 **rocket**, 64 **superhero mask**, 65 **the jungle** (the
fifth place, "Areas"), 66 **slide**, 67 **balloon**, 68 **crystals**, 69 **hula hoop** (toy), 70 **umbrella hat**, 71
**cactus**, 72 **clown nose**. The two toys are 7 rungs after the frisbee and after each other (the shape rules hold); both are things that need nobody and
cannot fail (the sprinkler sprays whoever runs through, the hoop spins by itself when nobody is free), so they suit a
late park of any size. A park that had everything (`allDone`) simply gets boxes again; nothing to migrate.

**Its second wave** (December 2026), rungs 73–84 after the clown nose, the same rhythm: 73 **hot-air balloon**, 74
**backpack**, 75 **conch**, 76 **bowling pins** (toy), 77 **toadstool**, 78 **carousel**, 79 **moustache**, 80
**lighthouse**, 81 **fairy lights**, 82 **hard hat**, 83 **ball pit** (toy), 84 **digger**. The toys are again 7 rungs
apart (after the hula hoop at 69), and again need nobody and cannot fail: the pins fall over by themselves when nobody
is free, the balls fly up anyway. Five decorations whose tap is a little show (rise, peek, spin, sweep, scoop), two of
them with something at night (the lighthouse's beam, the fairy lights' twinkle).

**Its third wave** (December 2026), rungs 85–90 after the digger: 85 **ski goggles**, 86 **the volcano island** (the
sixth place), 87 **tutu**, 88 **treasure chest**, 89 **knight's helmet**, 90 **snow globe**. No toy: the ball pit (83)
is still the last, so the next toy can come by rung 95 (the shape rule: at most 12 rungs between toys). Both
decorations are a tap's little show (a lid that pops open on coins, snow that swirls and settles) and pay nothing. The
island comes second so a park that already has five places and a family of twelve or more gets room soon; it is the
first place with both the sea and the volcano, so it is also where the most sights can be found.

Measured with all of it (`node tools/pace.mjs 780 1 keen`, one run, 26 December 2026: 72 gifts, 14 species, 5 places,
14 later sights): gift box 60 at 355 min, the jungle (box 65) at 390, box 72 and "every gift unlocked" at **473**;
dinosaur 11 hatched at 418, 12 at 542, 13 at 711 (the 14th not within 780); later sights 10–13 at 557, 611, 682 and
757 (session clock). Late boxes came 5–13 minutes apart. Longest stretch without an event 53 min (after the last gift);
68 of 156 five-minute sessions without one, nearly all after the last gift. So the next things to add are more
rungs past 72 (the ramp keeps each a little dearer), not slower eggs.

With the second wave (84 gifts; one run, 27 December 2026, same command): gift box 60 at 344 min, the jungle at 377,
box 72 at 423, box 84 and "every gift unlocked" at **565** (9½ hours). Boxes 73–84 came 10–17 minutes apart (the ramp:
they cost 23–26 stars). Dinosaurs 12, 13 and 14 hatched at about 470, 603 and 683 ("every species hatched" at 683);
later sights 10–13 at 570, 626, 697 and 760. Longest stretch without an event 63 min, 57 of 156 five-minute sessions
without one, again nearly all after the last gift. One run is noisy (box 72 came 50 minutes earlier than the run
before), but the shape holds: every gift twelve more boxes later is about 1½–2 more hours of play.

With the third wave (90 gifts, 6 places; one run, 27 December 2026, same command): box 60 at 370 min, box 72 at 462,
box 84 at 561, the island (box 86) at 581, box 90 and "every gift unlocked" at **628** (10½ hours, about an hour after box 84). Dinosaurs 12, 13
and 14 hatched at 478, 573 and 652; later sights 10–13 at 565, 618, 683 and 748. Longest stretch without an event
46 min (was 63), 48 of 156 five-minute sessions without one (was 57).

Measured again on 30 December 2026 (the same 90 gifts, one run, `node tools/pace.mjs 700 1 keen`): box 60 at 341, box 72
at 436, box 84 at 551, the island at 568, box 90 and "every gift unlocked" at **603** (10 hours); dinosaur 14 hatched at
567; later sights 10–12 at 572, 629 and 691. Longest stretch without an event 63 min, 37 five-minute sessions without one
(all after the last gift). Two runs, 603 and 628 minutes: the 10-hour target of #112 is reached, and #112 is closed. More content
makes it longer still: whether it should is the owner's call.

**Standing toys keep out of each other** (review, 26 December 2026). A toy out of the pocket or put down by hand keeps
off the sandpit, seesaw, sprinkler, hoop, pins and ball pit as well as the decorations (`Items._standing`, only when a
toy itself is placed: dinosaurs still run into them). In a big park they never overlap now (40 tries, before 14–28); a
park of three dinosaurs is too small to hold four toys apart every time. The dinosaur that comes for the pins or the
pit stands on a clear spot round it (`_approach`: it could get stuck against a decoration). A swishing tail now winds up away from the pins and sweeps back
through them as they fall. A decoration that finds its own spot tries 26 along the rim (it was 13 for a park of 16).

**The late eggs wait a while too** (same day). From the eleventh egg on a nest also waits 45, 55, 65 … (at most 90)
minutes of play (`playT`) after the last hatch (`EGG_GAP_FROM`, `save.eggAt`, set by `addDino`; optional, no version). A
save without it gets its first new egg at once. Not chosen: a stricter growing-up or trick rule (time stands still in the
other places, and only a baby makes its window wiggle: the eggs could stall with nothing pointing at why).

**A newer game's save** (#117, v7): from format 7 a save that holds a species, an egg or a place this copy does not know
is played but not written (`fromNewer` in save.js; architecture.md, "Saves must outlive versions"), so adding species and places needs
no new save version. Format 7 itself changes nothing in the save: it only stops the copies from before that guard,
which would have dropped the new dinosaurs.

**The gift ladder's order** (owner, 19 December 2026, #143: "ordered by when it is nice to unlock it for the gameplay";
this replaced "toys come last", when the big ball, the sandpit and the seesaw were the last three gifts and no toy came
between the stick, rung 10, and the frisbee, rung 35: 2¾ hours of keen play):
- **Toys change play the most**: they come early and spread out, at rungs 4, 8, 13, 20, 27, 34, 41, 48 and 55 (about
  50 minutes apart for a keen child after the first hour; three in the first hour). Which toy where, by what it needs:
  the trampoline (4) and the **sandpit** (8, every tap throws sand and turns up a find: it needs nobody, nothing can
  fail; flat, so it fits a park of three) and the **drum** (13, tap, boom, they dance) work with anybody; the
  **seesaw** (20) works alone (he is the other rider) and with 7–8 dinosaurs pairs are common; the **big ball** (27)
  is best with many to pass to; the **stick** (34) is the ball again, so mid-game; the **kite** (41) is a spectacle for
  the long late game; the **tug rope** (48) wants a same-eater pair of one size, plenty once everybody is grown up; the
  **frisbee** (55) is the stick that flies; the longer ladder adds the **sprinkler** (62), the **hula hoop** (69), the **bowling pins** (76) and the **ball pit** (83). No toy needs two dinosaurs: each toy for two has a solo game that also pays
  its wish.
- **Places come when they are nice to have** (#144): the beach (5; since the steps 5–7) half an hour before the fifth
  dinosaur even for a slower child, the snow (18; now 14–19) once the family fills two places, the desert (45; now
  42–47) late and scenic, after every species.
  A place is never *needed* from the ladder: a nest that fits nowhere opens the next place itself ("Areas").
- **Outfits and decorations** fill the rungs between (in the order they were added; the owner: "filler").
- **Rules** (`npm run check`, `tools/save-compat.mjs`): rung 1 the binoculars, 2 a hat, 3 the flower bed (each opens its
  button: "When things arrive"); the places in `AREA_IDS` order; at most 12 rungs between two toys and never three
  toys in a row.
- **Steps, and every park its own order** (owner, 1 January 2027: "The gift ladder is currently deterministic … that
  might not be so much fun on replays … steps in the ladder: a gift randomly selects an unreceived gift from the step
  … everything in that step is given, we move on to the next step … the save does not need to know about it"). A game
  designer and an adversarial reviewer checked the idea first; both said build it, in this shape:
  - `STEPS` (30 steps) holds the ladder; `UNLOCK_ORDER` is `STEPS.flat()`, the written order, still the flat list that
    prices, `hasAll`, `"*"` and the checks count. The binoculars, the cowboy hat, the flower bed and **every toy** are
    steps of their own, at the rungs above (the same for every park: the buttons open as before, the place button's
    picture is the flower bed he owns, on a phone the flower bed is the only thing that gets thirsty, and the toys keep
    their spacing). The hats, decorations and places between two toys form one step, so they come in another order in
    every park: 71 of the 90 gifts move, each only inside its stretch. Taking turns (below) fixes which *kind* comes
    where in a step that has more of one kind (four hats and two park things: the park things always its 2nd and 4th
    gift), so a gift alone of its kind there always has the same place in it (the shades and the ski goggles in the
    middle of their three, the mushrooms 2nd of their four); which hat and which park thing vary. In a step with as
    many of each, a coin of the park's random picks the kind that starts. The places now come at: the beach rung 5–7, the
    snow 14–19, the desert 42–47, the jungle 63–68, the volcano island 84–86 (the last stretch is split so the island
    still comes soon). The cape and the paper lanterns swapped stretches, so each stretch has hats and park things at
    most 2 apart in number.
  - **Whose order**: `parkOrder(seed)` from the seed of the park's first dinosaur (`parkSeed`: the lowest id; it is in
    every save and in the transfer link, and never changes). Inside a step its hats and its park things are each
    shuffled (a small seeded random of the seed and the step's own gifts) and dealt **taking turns**, the kind there
    are more of first, a coin of the same random with as many of each (so a new park never gets three hats or three park things in a row; a plain shuffle of the old
    stretches gave 4–5 of one kind in a row in 84 % of parks. A park halfway through a step when the steps came can
    get three park things once, as it finishes that step). No seed (no dinosaur yet, or a test that asks the ladder alone): the written
    order. A new park, another child's tablet, a fresh start: another order; the same park on another device: the same.
  - **Why the whole order and not "a random missing gift of the step"**: the adversarial review found that a pick that
    counted his gifts changed a box while it waited (a nest opens a place, a game or a holiday thing arrives, the page
    reloads during the reveal: a different gift). A fixed order per park changes only when he gets that very gift.
    `tools/save-compat.mjs` checks it: for 400 seeds every order keeps every rule here; for 60 seeds, at every rung, a
    waiting box keeps its gift whatever else arrives; the order is the same in a fresh process (a reload in the node
    tests keeps the loaded modules, so only a second process sees a page's clock or count slipping in: the review of
    the steps); and `tools/sim/ladder-steps.test.mjs` plays it in the game (and a reload mid-reveal).
  - **The save needs nothing**: the box's gift is decided when it opens (`Game._nextUnlock`), from `unlocked` and the
    dinosaurs' seeds. A park halfway through a stretch when this came (every park alive then: they got the written
    order) gets the rest of that stretch in its own order; editing the steps later (adding, moving, splitting) is as
    safe as adding a gift was, and needs no migration. Each step is shuffled by its own gifts, not by where it stands:
    an edit gives the step it touches a new order in every park and leaves the others as they were (save-compat
    checks it for a step taken out, one put in and a gift added, and at the digger's step, which has no toy after
    it, a gift taken out and a step put in after it; the focused review found that step's neighbour reordered while a step's first kind hung on the gift before
    it).
  - **More that varies** (the designer's questions, #236; owner, 1 January 2027: "let similar toys swap"; the games:
    "let some swap as you suggested but indeed some require roughly fixed order"; the places: "there can be swapped if
    needed", the nest opens one anyway when the dinosaurs need room; the first hat: "that can be any hat"; and "this
    randomness is nice to have: if it becomes too complicated it is ok if it is not done in certain places"). In
    `parkSteps(seed)` (src/ladder.js), before a step is shuffled:
    - **toys trade rungs inside a group** (`TOY_SWAPS`): the trampoline and the sandpit (both need nobody: either can
      be his first toy), the drum and the seesaw (each works alone too), the big ball and the stick (fetch and pass),
      the kite and the tug rope (a bigger family; each has a solo game), and the sprinkler, the hula hoop, the bowling
      pins and the ball pit (any order). The frisbee stays alone after the stick. The rungs stay, so the toys keep their
      spacing and never come two side by side;
    - **the first hat is any hat of the ladder**: the one with the highest number of the park's random (a random of the
      seed and the hat's own id, so a hat added to the ladder changes only the parks it wins); the cowboy hat then takes
      that hat's place in its step. Any hat opens dress-up (`applyUnlock` goes by the kind), and nothing in the game
      asks for the cowboy hat or the trampoline by name (the trampoline's own code runs only when one is out);
    - each swap is a random of the seed and its own group's ids, like a step's, so an edit of the ladder changes only
      what it touches (save-compat checks it, with the first hat);
    - **the places** needed nothing more: each stays in its stretch, in the order of the areas.
  - **The games** come in steps too (`GAME_STEPS`, `parkGames(seed)`): memory first (it brings the table and teaches
    taking turns), then who is it and hide and seek in either order, tic-tac-toe, then the jigsaw, spot the difference
    and copy the song in any order, connect four last (tic-tac-toe before it: the same rule on a bigger board). 12
    orders. The parents' page lists the games in the written order (a list to look up, not the order they came).
- **A park from before the reorder** goes on with the first gift of the new order it has not got, so a mid-game park
  first catches up on the toys it missed (the sandpit, the drum, the seesaw, the big ball); `_nextUnlock` never gives a
  third toy in a row (after two toys the first missing outfit, decoration or place comes first), so they come two at
  a time. A new game never needs that rule. It gets the rest of the step it is in first, in its own order (above).
  Nor does a toy come straight after the other toy of its group (TOY_SWAPS, #236): a park from before the swaps that
  has the toy of a rung its own order gives the other finds that one first missing; it would come at once, two toys back
  to back and then 13 rungs without one (the review of #236 found it in about half the parks just after rungs 4, 13, 27
  and 41). One thing of the ladder comes between, never a place. "His last gift" here is his last ladder gift that is not
  a place (a game, a prize, a favourite, a holiday thing or a place a nest opened do not count), so what a waiting box
  holds still changes only when he gets that very gift (the focused review of the fix found a first version that looked
  at whatever came last). save-compat checks it after every toy of the written order for 406 seeds, the waiting box for
  parks of the written order too, and parks just after each toy whose first game came a moment before (with memory
  coming first, the old runs hid two toys back to back).

**The games** (#191, owner, 30 December 2026: "it should be released between the 2nd and 3rd dino and then roughly every
15–30 m"; "memory" first; then "who is it, hide and seek, tic-tac-toe, jigsaw, spot the difference, copy the song, connect
four"; all eight in the first release; "if possible incrementally" for a park that was already playing; "assume he has
been playing 4 h+ and has multiple dinos"). The eight table games are **a second track beside the gift ladder, not rungs
in it**: each comes in an ordinary gift box, paid with stars like any box (the box's price goes by its number, as
before: a game counts as a gift, `giftCount`), but *when* is the play clock's and the park's:
- **the first game, memory, and with it the table's button**, is in the first gift box that opens once the park has two
  dinosaurs (`GAME_DINOS`), a park that was already playing too (its next box);
- **every next one** is due once **15 minutes of play** (`GAME_EVERY`, `save.playT`) have passed since the last game came
  (`save.gameAt`), **and** at least **two other gifts** (`GAME_GAP`) came after it (the order of `save.unlocked`) while any
  other gift is still missing. It rides the next box. With nothing else left, only the play clock: the meter waits full
  (its stars stop at one box's price meanwhile, so a later version never pays a row of boxes) until the next is due.
- The order: memory, who is it, hide and seek, tic-tac-toe, jigsaw, spot the difference, copy the song, connect four
  (`GAME_ORDER` in `src/ladder.js`, the written order; since #236 each park its own inside the steps of `GAME_STEPS`, above; the gift ids `memory whois hideseek tictactoe jigsaw spotdiff song fourrow`, mapped to
  the table's own ids by `GAME_GIFTS`). The rule is one pure function, `nextGift(unlocked, { dinos, playT, gameAt, seed })`,
  which `Game._nextUnlock`, `tools/pace.mjs` and the checks (`tools/save-compat.mjs`) all ask.
- **Old parks need no migration.** A park from before has no game and no `gameAt`: its next box after the second
  dinosaur (for his park: the next box) is memory and the table; then the same rule. A park with everything of its day
  (`allDone`) gets its kept stars cut to one box at its first start, memory in it, then one box each time a game is due
  and none between; `allDone` is true only once every game is in too (`hasAll`).
- **What arrives with a game**: the box's reveal shows the game's menu picture on a tile (drawn with one of his
  dinosaurs), it flies to the games button; the first time the button pops in with the pointing hand (`openUp('games')`,
  coach skill `table`, learned once he has opened the table twice), a later game pops and glows it again (the hand only
  while `table` is not learned). The button and the game's picture at the table twinkle until he has picked it (`save.fresh`);
  at the table's menu a hand on the new game's picture until he has started two games from the menu (`gamePick`). Then
  the next moment (a nest, a box, a big present) waits a minute in that place, or until he opens the table
  (`director.holdFor('games', 60, area)`): a nest landing now would put the table to sleep under the hand (#187). In
  another place a nest waiting there lands as ever; back here the rest of the minute holds again.
- **Measured** (`SIM=1 node tools/pace.mjs 240 2`, the children in node, 30 December 2026; minutes of the session clock).
  The first game always lands between the second and the third dinosaur; the gaps are 16–22 minutes for the keen child,
  17–30 for the casual one, 17–34 for one who ignores the wishes (the watcher's are 34–49: hands off, time stands still):

  | | keen 1 | keen 2 | casual 1 | casual 2 | ignoring 1 | ignoring 2 | watcher 1 | watcher 2 |
  | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
  | 2nd dinosaur | 2.7 | 3.2 | 2.9 | 3.2 | 5.2 | 3.4 | 2.5 | 2.7 |
  | memory | 3.4 | 3.4 | 3.3 | 3.5 | 6.5 | 4.4 | 2.7 | 9.0 |
  | 3rd dinosaur | 11.4 | 9.4 | 9.8 | 12.0 | 14.1 | 12.0 | 19.1 | 18.6 |
  | who is it | 22.7 | 22.4 | 28.0 | 24.0 | 28.8 | 25.9 | 41.0 | 43.2 |
  | hide and seek | 43.4 | 40.6 | 49.2 | 43.4 | 46.2 | 42.5 | 80.7 | 89.3 |
  | tic-tac-toe | 60.2 | 59.8 | 66.4 | 72.3 | 69.6 | 65.8 | 114.3 | 137.1 |
  | jigsaw | 76.3 | 77.5 | 96.0 | 96.8 | 103.1 | 99.7 | 161.6 | 186.0 |
  | spot the difference | 94.0 | 99.7 | 112.6 | 112.7 | 125.6 | 122.4 | 203.3 | 235.3 |
  | copy the song | 110.8 | 117.6 | 133.8 | 131.1 | 156.8 | 144.4 | – | – |
  | connect four | 126.8 | 139.6 | 157.4 | 148.3 | 187.8 | 167.2 | – | – |

  Memory is the second gift box for every child but one (the first box, the binoculars, comes before the second
  dinosaur; the watcher's second run hatched its second after its second box, so memory was its third), so the hat
  and its dress-up button move one box later. The children never open the table (pace.mjs does not), so the table's
  own time is not in these minutes: at the table the play clock stands still, which spaces the games further.
  A park that was already playing (`SIM=1 FROM=… node tools/pace.mjs 90 1 keen,casual,ignoring`): the "games-catchup"
  scenario (14 gifts, four dinosaurs) gets memory in its first box (0.4–0.8 minutes), then who is it at 18 / 27 / 18,
  hide and seek at 35 / 54 / 54, tic-tac-toe at 53 / 80 / 76, the jigsaw at 69 (keen); save-v6 (everything of its day,
  640 stars) memory at 0.4–0.8, who is it at 17 / 29 / 37, hide and seek at 35 / 54 / 70, tic-tac-toe at 55 / 78, the
  jigsaw at 74 (keen): one at a time, 16–36 minutes apart, never a row. ("Other gifts" are any: a grown-up's favourite
  thing and a holiday thing count too, so the ignoring child's who is it came after one gift box and a big present.)
- **First-game lessons** (phase 2, #191; `notes/games/pt3/release.md`, "Section 3 as built"): in his own park each game's
  first games show how with the pointing hand, through the coach (learned after two finished games, or two turns or
  pieces of his own), never a hint for his level, never while the game's own hint ladder is on, none in the lab. His
  first memory the dinosaur goes first and shows a pair.
- **Game wishes** (#217, `notes/games/rewards.md`, "What was built"): a dinosaur asks for a game he has (`Wishes._can
  ('game')`: at most one per 10 minutes of park play, `GAME_WISH_GAP`; not in a visit's first 2 minutes, a visit
  starting again after ten minutes away; not at night, with a box or a nest waiting or on the way elsewhere, nor in the
  lab; never the game asked for last; then one wish pick in ten, never over a sleepy one). Its bubble opens the table
  with it seated and that game glowing; that game played with a reasonable try is the wish done (a star and 2 growth for
  it, the cap refilled), instead of the game's own star: his own play (two steps at least; `QUICK` s where the friend's
  steps or the time ended it), finished, hide's five minutes run out, or most of it played and then left; not at random,
  played well or not (#239, `SK.triedWish`). Left early, walked away, mashed, or finished by the friend's help while he
  touched nothing: the wish goes with no star. Free games pay a star **and a growth point** three times
  (`GAME_STARS`), then nothing until a wish is done. Time at the table runs no egg clock (every egg clock is
  `save.playT`, park play only; `tools/sim/game-wish.test.mjs`: two hours at the table, every clock as it was), but the
  growth is real: 3 points a refill for the friend (×`BABY_RATE` for a baby) and a game wish's 2, and any wish done
  refills the cap. Growth brings a baby to a kid, and that brings the next egg (#186), so games can bring an egg a
  little closer: a few growth points per wish answered. (Corrected after the review of phase 2: this said "never brings
  an egg closer".) Measured, with the bot playing free games too: no egg came measurably sooner (below).
- **Measured with game wishes and free games** (`SIM=1 node tools/pace.mjs 240 2`, 30 December 2026, after the review of
  phase 2). The bot answers a game wish it takes on by opening the table from the bubble, 60–120 s there, then the game's
  end as a stub; a child who answers wishes also opens the table himself when its button arrives and one table visit in
  three after that (one game, paid as a game played well: `Table._payStar`, the cap). "Before": the same code with the
  bot playing no free games.

  | | keen 1 | keen 2 | casual 1 | casual 2 | ignoring 1 | ignoring 2 | watcher 1 | watcher 2 |
  | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
  | game wishes asked / answered | 13 / 12 | 10 / 10 | 10 / 4 | 10 / 2 | 10 / 0 | 8 / 0 | 6 / 4 | 5 / 4 |
  | free games (table visits he started) | 7 | 6 | 3 | 2 | 0 | 0 | 3 | 3 |
  | 2nd dinosaur | 2.7 | 3.2 | 2.9 | 3.2 | 5.2 | 3.4 | 2.5 | 2.7 |
  | memory | 3.4 | 3.4 | 3.3 | 3.5 | 6.5 | 4.4 | 2.7 | 9.0 |
  | 3rd dinosaur | 13.8 | 11.5 | 12.9 | 10.2 | 13.3 | 12.9 | 27.5 | 25.5 |
  | 3rd dinosaur, before | 10.6 | 10.0 | 11.2 | 15.1 | 13.3 | 12.9 | 26.3 | 26.7 |
  | 5th dinosaur | 40.3 | 44.3 | 47.1 | 48.9 | 45.5 | 40.0 | 124.2 | 107.1 |
  | 5th dinosaur, before | 42.4 | 36.9 | 51.1 | 48.6 | 45.5 | 40.0 | 101.2 | 123.3 |
  | 8th dinosaur | 73.0 | 86.0 | 107.0 | 99.3 | 105.9 | 95.1 | – | – |
  | 8th dinosaur, before | 81.2 | 79.9 | 109.8 | 97.2 | 105.9 | 95.1 | 229.5 | – |
  | connect four | 156.1 | 159.5 | 158.1 | 171.1 | 185.2 | 162.3 | – | – |

  Up to memory every number is the same (none can come before the first game); the ignoring child never opens the table
  and its runs are the same throughout. For the others the eggs moved both ways by a few minutes (the third dinosaur
  1.5–3.2 minutes later for the keen child, 4.9 sooner and 1.7 later for the casual one): the friend's growth from a
  game is a few points, and the minutes at the table are minutes without care in the park, which grows the babies more.
  No egg came sooner beyond noise. (The first measurement of phase 2, before its review, without free games: the third
  dinosaur at 10.0–15.1 minutes for the keen and casual children, 12.9–13.3 for the ignoring one and 26.3–26.7 for the
  watcher; phase 1's 9.4–12.0, 12.0–14.1 and 18.6–19.1: the watcher's runs drifted most, it answers its first game wish
  at 19 minutes and the table's time stands outside the play clock.) The first game wish came 7–15 minutes into the
  game for the keen child (53 for one casual run), then one every 13–29 minutes, now and then longer: 2.5–3.3 an hour,
  1.3–1.5 for the watcher. The games themselves came 16–33 minutes apart (the watcher 40–63); the pointing hand stayed
  within its budget (the busiest minute 7.6 s).
- Left for later (release.md): the prizes after ten games of a kind (#217, decision 3); his mark in the transfer link
  (his levels travel in it since #189 step 4, decision 7).

**The sights channel** (#109). Fourteen later binocular sights arrive on the play clock (`save.playT`:
only play mode counts; not night, not time standing still, not a reward, a growing-up show or a
present on the way). The first at 150 minutes, then gaps that grow from 32 to 45 minutes, so the
ninth comes near minute 471 (hour 8); the second five (owner, 26 December 2026: "more binocular things to see …
especially if you add new scenes") keep growing the gap, 50 to 70 minutes, so the fourteenth is due near minute 771
(hour 13): Microraptor (the jungle), Mosasaurus and Rhamphorhynchus (the beach), Pachyrhinosaurus (the snow),
Dimetrodon (every place but the snow). Most of them live in one place, so they also give a reason to visit the others. One is held back while something else new happened in the
last 4 minutes (a gift box, an egg or a new dinosaur, growing up, a trick, a present on the way)
and comes once it is quiet; two never come closer than 30 minutes. It asks nothing of him: the
binoculars twinkle until he finds it, and the first find pays a star like any first find. It is
the place, not the hour, that decides which comes next: the first one that fits where he is and
when (a crocodile is not offered in the snow). A thing he found before pays only on the 30 s
free-play clock, so panning between two sights is no star farm (#112 §4). pace.mjs prints
"sight N arrived".
Measured (`node tools/pace.mjs 330 1 keen`, one run, 18 December 2026): sights 1–5 at 167, 212, 244,
278 and 318 minutes of the session clock (it counts nights too, so it runs ahead of `playT`); the last gift
box (45) at 311, so the sights are what keeps arriving after it; 16 of 66 five-minute sessions without an event.

**The target** (owner, December 2026, #112): about **10 hours** of focused, optimal play (the
keen child) until everything is unlocked. Grow toward it by adding things that arrive over
time (milestone 4: gifts, toys, tricks, sights, visitors, species), never by slowing the stars
or growing, and keep the "sessions with nothing new" number from rising. A save that kept stars
while everything was unlocked (`save.allDone`; a save from before that flag counts when it has the first
ladder's 24 things) starts with at most one box's worth once a newer version brings new gifts
(`Game.start`): one box, then the usual pace, not fifty in a row. Any other park keeps every star (stars
earned while a box waits unopened are his). Spotting a
dinosaur with the binoculars pays like any other free play (under the 30 s clock, `FREE_STAR`), so
looking round cannot pay more than answering wishes. Re-measure after each
piece of milestone 4 and update this table.

The ball is a park game (#68): after a throw the dinosaur sometimes plays on with it by itself
(a kick, a nose push, a pounce, bouncing it on its nose, a friend joining) and then brings it back
or leaves it. Something to watch, never something to wait for: a new throw (a flick on the ball
while it lies or rolls; not while a small head noses it home) ends the game at once. What it pays:
the player one play star at its first move (36 s cool-down per dinosaur; with a ball wish the
wish pays instead, and the bring-back can then add a free-play star), a friend who joins its
own play star. All of it goes through the park-wide free-play clock below, so throwing again
and again earns no more than other free play (review: 3.5 minutes of nonstop throwing, 6–7
stars, the same as the clock allows).

Free play (tapping, petting, the ball, bubbles) keeps earning a star now and then, so a child
who ignores every bubble still gets presents, but **at most one star per 30 s for the whole
park** (`FREE_STAR`). Before that clock (measured the same day) free play paid as much as
wishes: 12 gift boxes in 30 minutes for a child who never answered a wish, against 11–12 for
a keen one, and five dinosaurs with the bubbles made 14 stars a minute. Answering wishes is
now clearly the quicker way (9 boxes against 6), which is what the loop is for.

**Measured with the areas** (17 December 2026, `node tools/pace.mjs 30 2`, sessions of five
minutes; the children now also travel: they follow a beckoning window and now and then go to
another place by themselves, 4–6 trips in 30 minutes). Before = the far meadow (table above):

| | keen | casual | ignoring |
| --- | --- | --- | --- |
| second dinosaur | 2.1–2.5 | 2.2–5.8 | 4.0–4.3 |
| third dinosaur | 8.6–10.0 | 10.0–14.2 | 12.9–16.6 |
| fourth dinosaur | 18.4–23.3 → 19.4–24.2 | 22.1–22.7 → 27.6 – later | 25.3–27.6 → 28.9–29.2 |
| the second area opens (the beach's gift box) | 10.1–10.8 | 16.1–16.9 | 20.6–20.9 |
| longest stretch with nothing new | 5.1–5.8 | 6.9–8.2 | 4.7–6.7 |
| seconds time stood still | 0 | 0 | 0 |

Two runs per child, so partly noise. The fourth dinosaur may come a little later for the casual
and the ignoring child: a trip to an empty place is time away from the baby, whose growing
makes the next egg. Within the targets (second dinosaur in the second session, something new
within about six minutes, apart from one casual run's 8.2-minute stretch). Watch in the play-test.

**The whole game with the areas** (`node tools/pace.mjs 300 1`, one run per child, 17 December
2026): every species hatched 64 / 107 / 110 min (keen / casual / ignoring), every gift 131 / 219 /
298, every dinosaur grown up 154 / 269 / 241; 63 / 89 / 146 trips. Before the areas (README of
16 December): everything in 2¼–2½ / about 3 / nearly 4 hours. The difference is mostly growing:
with time standing still elsewhere, a dinosaur only grows while he is in its place, and the
children spread their time over up to four places. That is the owner's design and it makes the
game last longer (#101 asked for that); the hatching of the species, which drives the early
game, did not slow down. One run each, so noisy.

## Holiday gifts (owner, 24 December 2026)

"Decoration and costumes for specific holidays that you unlock by playing the week before or after the holiday, e.g. a
santa hat for Christmas … like RuneScape does it. It should fit in with the normal reward loops, and should not miss
anything if you don't play around those times; but if you do you get a nice extra." (`src/holidays.js`)

And the same day: "I would like something for every Dutch holiday through the year as well … common or uncommon."

- **When**: around each holiday, local date: a couple of days before and a few after (`win: [before, after]` per row),
  a week before Christmas and Easter (Palm Sunday is in it), two weeks before Sinterklaas (from his arrival). In a
  window, after 2.5 minutes of the day's play (the play clock: it stands still when nobody touches the screen), **a box
  in the holiday's colours drops in from the sky**, the way the big blue present for growing up does. At most one a day.
- **One holiday at a time** (owner, 24 Dec 2026: "we don't want conflicting events at the same time"). Every day
  belongs to exactly one holiday (`holidaysAt`, first of the list): a holiday's own day and the day after it are its own
  first; otherwise the nearer day; a holiday still coming beats one that is over (the next one's run-up takes over from
  the last one's tail); two on the very same day take turns, day by day (Pentecost on Mother's Day in 2035, the Feast of
  the Sacrifice on Liberation Day in 2028). A day never brings another holiday's things. Measured over 2026–2060: no
  holiday ever loses its turn, three times in 35 years one gets a single day (Liberation Day or Ascension in a crowded
  early May), and a child who plays every day gets all 26 things every year (the smoke test plays 2027; check-outfits
  checks each holiday has a day of its own per thing, every year to 2040). Luilak is no row of its own: it is the Saturday
  before Pentecost, so Pentecost's window starts that day and brings its saucepan helmet.
  The director decides the moment, like every present (never at night, in a close-up, under the album…), after a nest
  that is due and before an ordinary gift box.
- **Kept for good**: what comes out of a holiday box is his for ever, like every gift (in `save.unlocked`, carried by the
  transfer link). A box that has landed waits, through reloads, until he opens it, also after the holiday is over.
- **What, through the year** (one or two things each; hats where a hat says the holiday, decorations otherwise):
  New Year (1 Jan) oliebollen on a dish and the orange bobble hat of the New Year's dive · Three Kings (6 Jan) a golden
  star on a pole, the children's star-singing · Carnival (Sunday before Ash Wednesday, the south) a red-yellow-green
  jester's cap with bells · Valentine's Day heart boppers · Easter a fluffy chick (not bunny ears: on the ladder already;
  not an egg: a toddler takes it for a dino egg) and a Palm Sunday stick with a bread rooster (Palmpasen, the east) ·
  King's Day (27 Apr, the 26th when the 27th is a Sunday) a puffy orange crown · Liberation Day (5 May) a waving Dutch
  flag · Mother's Day (2nd Sunday of May) a bucket of tulips · Ascension (Easter + 39, early out, dauwtrappen) a picnic ·
  Pentecost a Pinksterkroon with little bells (not eggs), and for Luilak the Saturday before (North Holland: waking the
  lie-abeds with pots and pans) a saucepan helmet · Father's Day (3rd Sunday of June) a dad's tie · Keti Koti (1 July, the festival of freedom)
  bright bunting · Prinsjesdag (3rd Tuesday of September, the day of the hats) a fancy hat with a flower and a feather ·
  Animal Day (4 Oct) a cake with a bone · Halloween a friendly pumpkin lantern · Sint-Maarten (11 Nov) a paper lantern
  with a moon · Sinterklaas (5 Dec) his mitre and a clog with a carrot for his horse · Christmas a Santa hat and a tree ·
  the Sugar Feast and the Feast of the Sacrifice (they move: worked out from the lunar year) a crescent-moon lantern and a
  stand of sweets · Divali (a table of published dates to 2035, then the new moon) little clay lamps on a rangoli.
- **Choices made on purpose**: nothing scary and no Zwarte Piet (Sinterklaas brings his own mitre and the clog);
  **4 May, Remembrance Day, is a quiet day**: no box at all (Liberation Day's window starts on the 5th; Keti Koti's
  on the 1st, the evening before being remembrance); the feasts of the big Muslim and Hindustani communities are in, as
  something festive (a lantern, sweets, lamps), never as clothes from someone's culture; no birthday (it would need a
  date entered by a parent, i.e. reading).
- **It fits the loop and never takes anything away**: no stars are paid and no rung of the gift ladder is used, so the
  ladder, the prices and the pace stay as they are (the pace tool sees no holidays), and nothing in the game ever needs a
  holiday thing. A thing only comes into a pocket he already has (a hat once dress-up is open, a decoration once the
  place tray is), so a holiday never opens a button early; a park that is too young gets it next year.
- **Missing it costs nothing for good**: each holiday's things come back every year until he has them all, in order.
  Once he has them, that holiday brings no box (no empty boxes, as with the ladder).
- **Adding a holiday or a thing**: a row in `HOLIDAYS`; outfits or decorations only; append the ids at the end of
  LINK_IDS. `npm run check` (check-outfits) fails when a thing is neither, is missing from LINK_IDS, does not build, or
  when a holiday has no proper day in a year up to 2040.


**Food that is not food (#156).** The oliebollen, the pet cake, the sweets, the picnic and the shoe with a carrot look
like things to eat, so a child puts one down and waits. The owner chose: dinosaurs come and sniff them, happily, and
never eat them. Put down, the nearest one standing or sitting about comes over; carried somewhere new, the same, but
not again for 25 s after the last sniff; passing within 6 m, a free one goes over now and then (not within 25 s of
the last sniff). Only a free one: never one with a wish (hearts are "you did it": a hungry one sniffing pretend food
with hearts reads as fed), never one on its way to food, a plaster or a call, never at night or in a big moment. A long sniff, two hearts, a hop. Not chosen: eating them (a
decoration that disappears is a gift lost) or ignoring them (the reviewer's worry: "the dinosaurs don't want it").
## Toys, and the toy cap (#107)

The owner (#101): "I like more toys that release incrementally … I really want them to have more
things to do. But we do have to put a hard limit on the number of items in the field … They should
also release incrementally." So new toys come one at a time as gifts (rungs of `UNLOCK_ORDER`), and
the park never holds more than a few of them.

- **The cap: 3 toys lying in the park at once** (the ball counts), **at most 2 of them big standing
  ones** (the trampoline, the drum). Bubbles and the music are moments, not things, and do not count.
- **One too many: the new one lands first**, and about 0.6 s after it has landed the toy left
  **untouched longest** (its `idle` clock: no throw, no bounce, no beat, nobody using it) **goes home**:
  it hops, and its picture flies in an arc into the toys tile, which pops (the same verb as a
  decoration in a full park, #115). Never a puff (that means "gone"): it is still in the pocket, one tap
  brings it back. Cause first, then its consequence.
- **Never one in use or wished for**: carried, chased, thrown, in the air, rolling, a dinosaur on it or
  on its way to it, a beat still going, under a finger, or the picture in a wish bubble. If every
  other one is in use the park holds one more for a while, and the first one to be free goes home.
- A tap on a toy that is already out does what it did (throws the stick or the frisbee again, moves
  the trampoline or the drum) and sends nothing home.
- **Tidying up by itself goes home too**: a ball nobody touched for 90 s, any other toy after 120 s
  (it used to puff away).
- In the toy pocket the toys that are out have the yellow "on" fill, like a worn hat (for a grown-up;
  a child loses nothing by it).

**The frisbee** (flicked like the ball): taken out of the pocket it is thrown at once from the
child's side, gliding into the park, and a dinosaur runs after it (the one that wished for it
first). It floats while it is fast (about 1–1.5 s in the air, a metre up) and slides a little where
it lands; a dinosaur that reaches it in the air catches it with a jump, and brings it back to the
front in its mouth, held up by the rim. There a flick (any way, any length; a tap is a short throw)
sends it off again, a little further than the same flick sends the ball. Every throw is fetched.

**The drum**: it drops into the park with a beat. A tap on it (or a dinosaur that runs into it, or
one that comes to play it now and then: one in 40–80 s, never one with a wish) is a beat: the drum
squashes and booms (boom, boom, tak, twice), a ring and notes go out, and **the dinosaurs near it
(4.5 m) dance**; if nobody is near, the nearest free one dances where it stands, so a tap always
does something. Every tap is a boom at once; the pattern does not pile up under a drum roll. Only
those standing about, sitting or strolling dance (never one on its way to its food, playing, or in a
squabble). Its free-play star is the dance's (36 s cool-down per dinosaur, the park-wide 30 s clock).

**The tug rope** (a gift, rung 48): a thick knotted rope (blue and yellow bands, a red knot in the
middle, a knobbly knot at each end). Taken out it drops onto the grass with a small bounce, inside the park
and never on top of a thing (it hops aside if something is put down on it). It is the prop of **tug of
war** (see *They play together*): two free dinosaurs of about the same size come for it. With nobody to
tug with the nearest free one comes alone and shakes it like a puppy (head shakes, hops, a giggling growl),
lets go after a few seconds and cheers, so the rope always does something. A tap on the lying rope does the
same as bringing it. It pays like the kite: once, for bringing or tapping it (`reward('play', 1, 36)`, within
30 s, not when a wish was just done by it); a game they start with the rope lying there pays nothing. It is
a toy for the cap; in a tug it is in use, so never the one sent home.

Both can be wished for (a play wish): bringing it out pays the wish (the frisbee's throw; the drum
dropping in, or a tap on the drum).

**Every toy can be wished for** (owner, December 2026: "yes if not already present, apply to all toys"):
`WISH_TOYS` in `wishes.js` lists all eleven, and `_toys()` leaves out any toy that is lying in the park
(`items.isOut`) and the bubbles while they float. The director never starts a wish for a toy that is out (nothing
left: no play wish); a wish asked by name (the first play wish is the ball, before the pocket opens; tests) is as asked. Every one is fulfilled the same way: taking it
out of the pocket (`Game.useItem` → `wishes.brought`, paid at the toy's own moment or 7 s later); the music
pays its wisher through the dance (`party(fan)`). The big ball, the tug rope and the sandpit pay the wish the moment
somebody is called to play (`Items._granted`): the wisher's cheer is cut short so it is free to play (together.js
leaves dinosaurs with a wish alone), it is the one that plays, and the toy's own pay is off for 30 s: one star.

**The big ball** (a gift, rung 27; December 2026): a striped beach ball, radius 0.55 (`BIGBALL_R`),
light and bouncy (its own flight, `bigStep`: high bounces, slow roll). Too big for a mouth: never carried or
fetched. Brought (beside the one that wished for it) or flicked (a tap is a short push), it bounces in, and once
it is down two free dinosaurs play **pass** with it (*They play together*); if only one is free it plays alone
with the ball-play moves (kick, nose, pounce: `startBallPlay(a, b, { big: true })`). Pay: once, at the first
pass (or the solo kick) within 30 s of his bringing or flicking it (`reward('play', 1, 36)`; brought for a wish:
the wish instead, paid when it is called), then
nothing for 30 s (`paidAt`): flicking it again and again is no star farm. A game they start themselves pays
nothing, and now and then (one in 40–80 s) a free dinosaur plays with it alone, unpaid. Not a big standing toy;
it counts for the cap.

**The sandpit** (a gift, rung 8): a red toy frame of sand, 2.6 m across (a grown-up digs at it and an Ankylosaurus
bathes in it; the bright frame shows it on the beach and in the desert too), flat (walkable, like the rope). Every
tap on it or up to 0.4 m beside it answers: darker sand flies up at the finger with a ring and a soft scoop (one
scoop sound per 0.12 s when mashed); at most once per 1.5 s a find pops up (duck, bone, shell, sea star; never an
egg: an egg means a new dinosaur), twice life size, holds 0.4 m up facing him for 1.2 s and sinks; bringing it
always calls a digger (the wisher first), sometimes with a friend (one coin flip per dig). The Brachiosaurus digs
with its eat-pose reach; the Ankylosaurus may take a sand bath (lying across the picture, sunk 0.1 m, its mud
wallow in sand colours, no mud; a tap on it is a tap on the sandpit: sand and a wriggle, never its close-up).
Pay: once for the first dig he caused (a tap or bringing it), then nothing for 30 s; taps while one digs give
sand, no pay. At night it stays out (the only toy that does, and it is not tidied away at night): a tap is a soft
puff, nobody comes, nothing turns up. It never lies under a thing
(hops aside), puddles keep off it, rain darkens it. Not a big standing toy; it counts for the cap.

**The seesaw** (a gift, rung 20; December 2026). How it plays: he
brings it (or taps it) and two free ones of about the same size (`seesawSimilar`, looser than tug of war's `similar`:
any kind of eater (`SEESAW_MIXED_EATERS` on, owner 21 December 2026), within one stage, bodies within 2.2×, no head-height rule) ride it,
four to six rides, balance, hop off, cheer. With nobody to pair it waits up to 3 s, but only if two could come free soon
(`couldSeesaw`: not asleep, sore, muddy, wishing, eating, away or growing; a tap while it waits changes nothing, so a
mashing hand cannot keep putting it off), then one rides alone (asked again for up to 4 s if nobody was free that very
moment, so his tap is never lost) and **he is the other rider**: every tap on the seesaw is a push
(the empty end goes down, up goes the rider), which is the point of the toy for a park with one dinosaur or a
Brachiosaurus nobody matches. Nothing can fail: every tap answers (the empty end bobs with a boing, stars at the
finger; one boing per 0.12 s when mashed), a push while it is moving keeps the rider up a little longer, and a lone
rider that gets nothing for 7 s (10 s if he never tapped) hops off happy. Pay: once for the first ride he caused (a
pair's first ride, or the first push of a lone rider), then nothing for 30 s (`byChild`/`paidAt`, like the big ball);
a tap on a rider is a tap (the usual tap pay); a ride they start themselves (the director, `WEIGHT.seesaw`) pays
nothing; a wish for it pays the wish when it calls its riders (the wisher rides, with a friend or alone), and nothing
else. A big standing toy for the cap (never sent home while ridden); the night, a close-up, a stroke that goes on (a
press under 1.5 s is a big push, like a tap on the rider) or the whistle take the riders off at once (the whistle's
call stands: they come to him). The drum was chosen over the other #101 ideas (kite, tug rope,
slide, seesaw) because it is a small standing thing (the trampoline's pushback in #112: a one-baby
park is ~3 m deep), reuses the dance, and is the most direct cause and effect: tap, boom, they dance.

**The sprinkler and the hula hoop** (gifts, rungs 62 and 68 of the longer ladder; December 2026; `src/world/gifttoys.js`,
mixed into `Items`). **The sprinkler** is a small standing toy (carried and put away like the drum, not a big one for
the cap): out of the pocket it drops in and sprays round for 6 s (a hiss, two arcs of drops, rings on the grass); every
tap sprays again. Up to three free dinosaurs near it (within 6.5 m; the one that wished for it from anywhere) run to its
near edge, beside it, then through the water: hops, giggles, a splash of drops, and out the far side they shake
themselves dry and cheer. It needs nobody: the spray is the answer. Pay like the drum: each runner that gets wet after
he set it off pays `reward('play', 1, 36)`, so the free-play clock makes it one star per 30 s; a wisher running through
pays its wish. Put down by his finger it lands quietly (no spray, no pay). **The hula hoop** lies flat on the grass
(tidied away like the kite, never while somebody spins it or is on its way): the nearest free dinosaur (the wisher
first) steps into it and spins it round its middle for about 4 s, hips wiggling with it (the ring sized to its body,
turning round the spine; on a Brachiosaurus, whose neck stands well above its hips, round the neck), giggling; then it
drops round its feet, a hop and a cheer. A tap while it spins is a faster spin and a giggle; a tap with nobody free
makes it spin on the grass by itself like a coin and fall flat. Pays once for what he did (brought or tapped, within
30 s), like the kite; a dinosaur that takes it for a spin by itself now and then (`goHoop`) pays nothing. Both count for
the toy cap, go home when untouched, and the night puts them away.

**The bowling pins and the ball pit** (gifts, rungs 76 and 83, the longer ladder's second wave; December 2026;
`src/world/gifttoys2.js`, mixed into `Items` like the first two). Both are small standing toys, carried and put away
like the drum (not big ones for the cap). **The pins**: five big soft pins in a triangle. Out of the pocket (or a tap
on them standing) the nearest free dinosaur (the wisher first) runs to a spot by them and knocks them over in its own
way: a head push (Triceratops, Styracosaurus, Pachycephalosaurus), a tail swish (the long tails; it turns its back
first), the Ankylosaurus its club; the others either. Clatter, stars, a cheer; three seconds later the pins hop back up.
With nobody free the tapped pin wobbles and topples by itself; a tap on fallen pins stands them up at once (every tap
answers). Pays like the drum and the seesaw: `reward('play', 1, 36)` for a knock he caused (one star per 30 s), a
wisher's knock pays its wish. **The ball pit**: a blow-up ring full of balls, flat (a tap on it anywhere or a hand's
width round it, or on the one in it). Every tap throws balls up. A baby or a kid (never a grown-up unless it wished:
then any size, a grown-up only sits in it to its tummy) runs to the rim, dives in, is hidden under the balls (sunk
below the ground through the balls) for a second, pops its head out giggling, and after a couple of seconds climbs out
over the rim towards him; a tap on it while it is in pops it up at once, giggling. Nobody small free: only the balls.
Pays once for what he did, like the kite and the hoop. Neither has a "by itself" game yet (no `goBowl` / `goPit`).
: what waits

**The night is for sleeping** (#62, owner after his first bedtime on a phone: "even before my
Dino was in his bed we got a star and as a result new eggs; this messed up the sleeping. Maybe
the sleep star should be given after waking up"). The moon answers a sleepy wish, but its star
(and its growth) is paid when that dinosaur wakes up in the morning: the hearts, the cheer and
the star flying to the meter are its "good morning". Nothing that wakes the park happens at
night: no gift box or nest lands, no growing-up show, no hatch. A full meter, a nest that is
due and a dinosaur that has grown enough all wait for the sun, and come one after the other
in the morning: first it wakes and its star flies, then it grows up, then the nest or present
lands (beside it). The moon waits too: during a growing-up show, a present's scene or while a gift box is still
flying out of the meter it only yawns. **A present never stands in the park at night** (#128, owner: he pressed the
moon as a box arrived, and it stood there all night and did nothing at a tap). Until then a box already standing
"slept" (no sparkle, a tap got a z z z), which looks exactly like a broken box to a three-year-old. Now the moon puts a
gift box, a nest or a big present that stands in the park, or is still dropping in from the sky, out of sight with a
soft puff (as the toys go at night: `Game._presentAway`); it stays in the area's `pending` in the save (a reload at
night loses nothing, and nothing lands then) and the morning's `_checkMeter` drops it in from the sky again (a nest or
a big present lands at the usual spot, not beside its dinosaur), where it opens as always. Not chosen: refusing the
night while a box stands (the moon would yawn until he opens it: the night button looks broken instead).

**The sun waits until everybody sleeps** (his mother, 26 December 2026: "he lets the dino sleep too little, he rushes
the sleep part … disable the wake-up button until there is at least a z z z"). At night the sun button is dim
(`Game.sunReady`, the `sleepy` class in ui/hud.js) until every dinosaur in the place lies in its bed and has shown its
first z z z (`actor.zzzAt` ≥ `game.nightAt`), and 2½ s more (`SUN_AFTER`); then it bounces awake (`sunup`) and wakes
the park as before. It is never a dead button: a press while it is dim nods it sleepily and the dinosaurs already in
bed snore with a z z z ("shh, they sleep"). A place with nobody in it: ready after 2½ s. Whatever happens (a dinosaur
that never reaches its bed) it is ready 40 s into the night (`SUN_LATEST`). A reload at night counts from the load.
The sun's hint hand (coach) waits for it too. Measured: about 12 s of game time with three dinosaurs, from the moon to
a sun that can be pressed. `pace.mjs`'s child presses it only once it is ready.

**Time stands still while nobody plays** (#64, owner: "if I walk away the game keeps moving:
I suddenly have a grown dino and a new egg while I was not there"). After a minute without a
touch (or a shout), the clocks that make progress stop: nobody grows or earns a star, no new
wish, pile, squabble, cold, thirsty flower bed or shower starts, nobody gets hungrier, no
button arrives by the clock, the day does not get later, no present or nest
lands. The park keeps
living: they wander, sit, nap, visit their favourite things; a wish he left runs out as
usual (so the park gets quieter, not busier). The first touch starts it all again, and
whatever waited (a full meter) comes. A finger that stays down and moves (a long stroke,
rubbing, a drag) is playing too. A wish he completed is paid in full even then. A present's
scene goes on by itself (an egg chosen, a crack) only while he touched in the last 20 s: one
tap on a nest and walking away is not a hatch without him (lead's decision after the
review). A hidden tab already pauses everything. A child who
plays touches far more often than once a minute, so the pace did not change ("Re-measured" under Pace, above).

## They play together: games while he watches (#21)

The owner: "i still really like this that they are playing and interacting more with each other
to keep it lively when you are just watching." The first slice is built (`src/dino/together.js`):
**tag** and **follow the leader**, and joining with a tap. The second slice adds **tug of war**
(with the tug rope, below). The third adds **pass** with the big ball (December 2026, below).

**When a game comes.** The first about a minute to a minute and a half after the park opens
(and after a reload, or arriving in another area), then every one and a half to two and a half
minutes after the last one ended. One question decides it, `together.canStart()`, which
returns the reason it may not (for tests and for whoever tunes it):
- **the stage is someone else's**: another mode (close-up, reward, binoculars), night,
  travelling, a growing-up show, a present waiting or flying in, a squabble;
- **a wish is fresh**: a wish, a sore dinosaur or a pile younger than **30 s** holds a game
  back; an older one does not (owner: an ignored wish must not stop the park from living),
  and a wish that is **due** (its gap nearly over) also holds it back, so a game never steals
  the moment a wish would come;
- **he is choosing**: food in his hand, a pocket open, the whistle's faces out, a page open;
- **rain**;
- **nobody there**: after **five minutes without a touch** no new game starts (owner). Before
  that games come while nobody touches, though time stands still after one minute (#64): a
  game is the park living, not progress. After five minutes the park quietens down;
- **fewer than two free** dinosaurs.
A blocked game asks again 5 s later; no pair that can play, 10 s later. A dinosaur with a fresh
wish (under `OLD_WISH`, 30 s), a sleepy or a wash wish, a bump, food or a ball never plays. **One
whose wish is older may** (#206, the owner, 30 Dec 2026): its bubble comes along and the wish's
time stands still while it plays (`Together.wishFree`, wishes.js), so the wish is still there for
him after the game; food in his hand ends the game softly as before, so it can be fed. Before,
with **only two dinosaurs** a game came only between wishes.

**How often he sees one** (#154, `node tools/pace.mjs 30 2`, which counts every game that starts, and a fourth child,
the *watcher*: keen for 3 minutes, then hands off for 5, again and again; 29 Dec 2026). Games in 30 minutes: keen 7–8
(one every 4 minutes: the target was 3–4), casual 4–6, ignoring 1–2 (its wishes keep its dinosaurs busy), watcher 6–10.
While the watcher's hands are off: one every 2–2¾ minutes (target 2–3), and the first one after he lets go 0–140 s in 14
of 19 stretches (target about 2½ minutes); in the other five it came after 160–300 s or not in the 5 minutes. What held
them back then (seconds, three watchers' 30 minutes): a gift box waiting unopened (0–321 s a run: "never during a gift",
#66), fewer than two free dinosaurs (89–302 s: with two or three, one with a wish, even an old one, could not play), a fresh
wish (70–141 s); the rest was the wait between games. Tuning `FIRST`/`EVERY` cannot help those two, so the owner chose
(#206): a box left unopened for 3 minutes opens by itself, and a dinosaur whose wish is older than half a minute may play.
After it (30 Dec 2026, eight watchers' 30 minutes, `pace.mjs 30 3 watcher` and `30 2 watcher`): 7–10 games in 30
minutes; while his hands are off 1.1–1.7 games per 5 minutes, 127–223 s apart, the first one after he lets go within
140 s in 17 of 24 full stretches. A waiting box held a game back in 2 of the 8 runs (239 s each: the 3 minutes and its
scene), a fresh wish 35–189 s, fewer than two free 98–308 s; `pace.mjs` now says why the others were not free then: a
muddy one (a wash wish waits for him) and one busy with something of its own, never an old wish. The rest is the wait
between games.

**While a game runs no new wish starts** (wishes.js waits), no squabble or cold. Wishes and
games take turns: a game is at most about 45 s (tag) or 50 s (follow), and the next wish comes
after it.

**Anything he does wins.** Food, a toy (he brings it: the game ends and they come for it), the
whistle, a finger on the ground, a stroke on a player, a double tap (its close-up), a present,
growing up, the night: the game ends at once, kindly (the one left over cheers or hops, never
a sad face). A ball he throws is fetched by one who is not playing if there is one, so the
game can go on; else by a player, which ends it.

**What pays.** Watching pays nothing (a game is never progress by the clock). **Joining pays
exactly a tap**: the same `reward('tap', 1, 60)`, so the same minute cool-down and the same
free-star clock as tapping a dinosaur that is not playing; a game never pays more than the park
around it. A game played to its end gives each player a little fun (+0.1), as a ball would.
Nothing of a game is saved: a reload is a quiet park, the next game a minute away.

**Tug of war** (second slice). Only while the tug rope is out, and only two **of about the same
size** (`similar()`: at most one stage apart, length within 1.6×, head height within 2.2×): never a
grown-up T. rex with a baby, so a big carnivore never stands over a little one pulling. They stand
facing each other along a free straight line (checked against fences, the trampoline, decorations),
mouths far enough apart that the rope shows between them. Beats: *grab* (walk to the ends, bite),
*pull* (to and fro, little hops, dust, goofy growls; the red knot wobbles), *last* (one gives a big
playful tug and the other hops forward), *end* (both let go, tumble back and sit, giggle, then turn to
him and cheer). Nobody loses: no winner is shown and both get the same ending. **He joins with a tap**
on a player: its side gets a big heave with a cheer and the other heaves back, so the game goes on; a
tap on the red knot does the same for the side being pulled (in the happy ending: hearts, the ending is
never cut off). It cannot fail. Pay: a tap pays as a tap; the rope pays once when he brought or tapped it
(as the kite), at the first pull, also when the director starts that tug within 30 s and nobody came; a
tug with nothing of his pays nothing. The director weighs tug highest (`WEIGHT`) whenever the rope lies
there, so he sees it. When there is only room for the tug a little way from the rope (by a fence), the
rope hops there first, so it never stretches. While a game holds the rope, nothing put down on it moves
it (it would let go), so the toy cap can never send it home mid-tug.
After the UX review: pairs are the same kind of eater too (`similar()`: hunters with hunters, plant-eaters with
plant-eaters; a T. rex tugging a Triceratops read as the famous fight), the voices are mostly giggles and the eyes
wide, a slow press on a player joins for 1.5 s (`Romp.touched` 'pet') before it counts as a stroke that ends the
game, a rope he brings waits up to 3 s for a pair (`Items._ropeCall`, `tugWait`), and watchers keep their own
radius further off the tug field.
**Pass** (third slice, with the big ball). Any two free dinosaurs near the still ball (the two nearest; the
one that wished for it first): unlike tug a grown-up may play with a baby, and then the big one only trots
(`unequal()`, mouth shut). Beats: *come* (both to the ball), *line* (the other waits on a spot 3.6 m beyond its
own mouth on the far side of the ball from the kicker, crouched and wiggling, so the kicker at the ball only turns
to it: at most 0.8 s, never walking round the ball; a kicker that cannot reach the ball in 9 s ends the game with
the cheer), *bump* (a lofted bump up to ~0.7 m, one big bounce, rolling to the other, which steps 1 m forward to
meet it; a wind-up, then a head-butt on two
legs, a dome bonk for the Pachycephalosaurus, a nose bump on four legs, the Brachiosaurus reaching down as it
eats; a boing and stars), *roll* (the other stops it with its nose: a heart), and so on, four to six passes, then
*end* (both cheer, hearts). A tap on a player joins (paid as a tap; one more pass); his flick on the ball keeps
the game going (whoever is nearer gets it when it comes down). Pay: the first pass of a game he started (brought
or flicked the ball in the last 30 s) pays once; a game the director starts pays nothing, even after a flick
(`passPay` needs the game's own `opts.byChild`). The director weighs
pass like tug (`WEIGHT.pass = 5`) whenever the ball lies still; cap 40 s. The spot is scored so both players
stay a metre inside the screen strip no button covers (`hud.screenCover`), across the picture, near its middle. Rain holds back the director's games but
not his flick. The night puts the ball away; a close-up, food, the whistle end the game kindly as any other.

**Who may play** (also for tag and follow): no wish, no ouch, **no mud**, not in a close-up, and
nothing in his hand: **something picked up in his hand ends a running game** (kindly: it is his turn).

**Toddler rules.** A tap anywhere on a player is a join (no target to hit); taps are
debounced per player (one join per 0.8 s), so mashing gives one hop at a time; a game always
ends (a cap per game, an end beat of at most 6 s). Unequal pairs (a grown-up and a baby, or a
much bigger one) play gently: the big one runs first so the little one is "it" first, and a
big one only trots, mouth shut.

## When things arrive (the release schedule)

The first minute used to show eleven buttons. Now the bar grows with him. A button appears
with a pop and the pointing hand exactly when its reason is on screen.

| Moment | Arrives | Why then | At the latest |
| --- | --- | --- | --- |
| start | the egg scene, then a park with his baby and the **food** button; after 2½ s the first wish: hungry | one button, one bubble: the picture in the bubble is the picture on the button | at once |
| after the first meal | wish: play → the **toy** button (ball, bubbles) | food and stroking alone get boring fast | 40 s of play |
| after that | wish: stroke me → the **close-up** button; the hand shows the stroking | | 80 s |
| late in the day | wish: sleepy → the **moon** | the first day ends, the first morning starts | 2½ min |
| first gift box (3 stars) | **binoculars** (his favourite): the looking button | early, because he loves them | 4 min |
| second gift box | a hat → the **dress-up** button | | 7 min |
| third gift box | a decoration → the **place** button | | 10 min |
| the baby is a kid | **a nest with eggs**; with the second dinosaur come the **album** and squabbles (the megaphone is gone: #52; the **whistle** comes with the second place, "Areas") | things that need two | |
| after his fourth wish | poop; **thirsty flowers** (a bed or the flower row; on a phone only a bed); with the close-up also **rain showers** (a puddle: mud → a wash; from the first mud on the sponge stays in the close-up, #72) | something new once the basics sit; each comes now and then, never two care tasks over the limit (thirsty flowers do not count, #73) | |
| a dinosaur is grown up | **its favourite thing** (a big present): pond, tall tree, fern patch, sunny rock, mud puddle, roar rock, tall grass, hollow log, wobble-stone, cone heap; it opens the **place** button if that was not there yet | it is grown up and gets its own place | |
| with its decoration | washing (the Ankylosaurus' mud puddle makes it muddy), watering (a flower bed can droop) | the thing brings its task | |
| later gift boxes | a toy about every seventh box (trampoline, sandpit, drum, seesaw, big ball, stick, kite, tug rope, frisbee: "The gift ladder's order"), the places, hats and decorations between | | |
| the first gift box once the park has two dinosaurs | **memory**, the first game, and the **games button** (the purple table beside the binoculars; the hand shows it) | between the second and the third dinosaur (owner, 30 Dec 2026); "The games" above | |
| 15 minutes of play and two gift boxes after a game | the **next game** in the next gift box (who is it, hide and seek, tic-tac-toe, jigsaw, spot the difference, copy the song, connect four): the games button pops and glows again, the new picture twinkles at the table | about every 15–30 minutes (owner) | |
| after about 2½ hours of play | **a new thing to find with the binoculars**, one at a time (fourteen, #109; the last five December 2026): the binoculars pop and twinkle until it is found; one that lives elsewhere comes when he plays there | the late game, when the gift boxes thin out, still brings something new; nothing he must do | `SIGHT_DUE` on `playT`: 150, 182, 217, 255, 295, 337, 381, 426, 471, then 521, 576, 636, 701, 771 min |

**Never stuck** (owner: "the progress path is a bit too linear now. That is dangerous in
case he does not get a step he will be stuck … there should always be multiple points to
guard against this"). Three guards: an intro wish gives up after 40 s and the next one
comes anyway; every button has a latest time on the play clock (`save.playT`, the column on
the right) after which it simply arrives; and stars from free play fill the meter without
any wish. The very first version started with no buttons at all, which was "confusing and
hard to get you need to pet": hence the food button from the first second. The eggs have guards of
their own (#186, "Two babies"): a second baby after 45 minutes of play, a baby growing by itself after 90.

A save that already has progress simply has everything open.

## Areas (the "PC box", replaced the far meadow in December 2026)

The owner, after two play-tests of the far meadow (#5, #59, #75, #87): "The current solution
feels too much like leaving and losing them. And the interface of recalling and sending away is
too complex for a 3 year old (it is hard to explain using only icons)". His idea, from Pokémon's
PC boxes: **each area holds a fixed number of dinosaurs; a new area means room for more, in
another place; he switches between areas and sees the ones he left there; time stands still in
the areas he is not in; a dinosaur can move to an area with room ("maybe with the call
option")**. Brainstormed by four sub-agents (toddler game design, pre-reader UX, save
architecture, wild variations); the choice:

- **The places are the areas**: valley, beach, snow, desert, jungle (in that order; the jungle came with the longer ladder, 26 December 2026, #114). The valley is his
  from the start; a place opens with its gift box (`beach`, `snow`, `desert` are rungs 5–7, 14–19 and 42–47 of
  `UNLOCK_ORDER`, placed where a place is nice to have: #144, "The gift ladder's order"), or when a nest
  fits nowhere (below). The ladder is a nicety, never a requirement. The place tile no longer switches the scenery; each area has its own scenery, its
  own decorations (the places pocket puts them in the area he is in) and its own waiting present.
- **Four dinosaurs per area, on every screen** (`AREA_ROOM`). It was 4 on phones and tablets
  and 5 on a big screen (#94); a fixed number makes a save mean the same on every device (a
  park moved by link to a phone must not overflow). The big screen keeps its bigger paddock.
  Eight species fill two areas; the other two are room for later (more species, #101) and for
  spreading the family out.
- **Room for everybody** (owner, 19 December 2026, #144: "there must never be a case where a dinosaur has no place to
  live"; his decision: keep both, the ladder gives places as nice gifts and the nest opens one whenever a dinosaur
  needs it). The room is `AREA_ROOM × AREA_IDS.length` = 4 × 4 = **16 dinosaurs**. A nest goes where he is if there is
  room, else to a place he has with room and no present waiting, else **the next place opens for it** (`_eggArea`; the
  ladder then skips that place's gift box). A park loaded from a link or a file that has too many in one place gets
  the next place opened for them (`fitAreas`). Because a nest is due only while a species is missing, S species need
  at most S − 1 dinosaurs and the nest: `npm run check` fails when there are more species than 16 (a 17th needs a new
  place first, #114; past 16 `fitAreas` would put one over the limit), and prints a note past 12 (no spare place).
  The one case where a nest waits: every place he has is full or (if he is not in it) has a present waiting. Nobody is
  homeless then, the nest comes once he opens one of those boxes; nothing points at those windows. With the desert at
  rung 45 (after every species in the measured runs) that needs a child who leaves boxes unopened in two places.
  Checked by `tools/smoke-places.mjs` (full suite).
- **Nobody ever leaves by itself.** No gate, no goodbyes, no change-overs, no choosing who
  goes. Every dinosaur stays in its area until he moves it.
- **Time stands still in the other areas.** Only the area he is in is built (actors); the
  others are just the save. Nothing grows or gets hungrier there; the hours-away catch-up
  (`_catchUp`) lowers the needs of the area he comes back to only. Leaving an area heals any
  ouch (nothing waits sad for him) and ends its wishes. Coming back: everybody turns to him,
  hops and shows a heart ("you're back!").
- **The windows** (UX brainstorm, variation A): a round window for every area he has, down the
  left edge of the park (under the star meter, above the door: the same column as the
  close-up's faces; the close-up has no windows). Each shows its place painted and the faces of
  who lives there; the one he is in has the yellow ring. Hidden while he has only one area, in
  the close-up, the binoculars and at night (the album sleeps at night too: nobody travels in
  the dark).
  - **A tap on another window goes there**: the window opens over the whole screen (a growing
    circle with that place in it), the swap happens behind it, and it clears to the new place
    with its dinosaurs greeting him (about a second). A clean tap only: pressed and let go on
    the same window; a hand smearing down the edge goes nowhere. Not in the middle of a big
    moment (a reward scene, growing up, a present flying in). During the trip the screen takes
    no touch, and a palm (several fingers) on the windows travels nowhere.
  - **A tap on the window he is in**: its dinosaurs hop (a button never does nothing).
- **A nest that does not fit** (the area he is in is full): it flies from the star meter into the
  window of the first area with room (opening the next place if none has room), and waits
  there; that window shows the nest and beckons (the "wanted" glow) until he goes there. There
  it lands like any nest. The hand points at that window when the nest flies in, and
  again about every half minute while it waits, until he has found a waiting nest three times
  (owner, after the areas: "maybe also those hand pointers as a reminder or at least the first few
  times. he really needs to learn that"; the coach's `nest` skill, learned once he has gone to a waiting nest three times). A nest never goes to an area where a gift box waits (one present per area);
  if every place is full or waiting, it comes once a box is opened. A new place opened by a gift
  box pops its window in, and the hand shows it (the coach's `area` skill, until he has opened a place's window twice). A nest keeps a place in its area (its baby will live there): nobody can
  be called into that place meanwhile.
- **The baby must not be forgotten**: the eggs come from raising the baby (one baby at a time; two, #186: "Two babies").
  A baby in another place grows by itself (after 90 minutes) only to the edge of a kid: it grows up once he is there.
  When the baby lives in another area and there is none here, that area's window gives a short
  wiggle now and then (every 14 s), as a waiting nest's does.
- **Moving a dinosaur: the whistle** (owner, after the areas: the album's call took "a seq of 2
  button" presses, too much for a three-year-old; "a wistle button for calling them … the dinos in
  the current place will come to the front and dino not yet there will arrive"; a game designer, a
  UX designer and a critic each drew it up, the critic merged them). A round **whistle** right of
  the door, only in the park by day. **A tap** whistles and everybody here runs to the front,
  so it always does something (while its faces are up, a tap folds them instead; during a reward
  or a grow-up show it only pops: everybody is watching). When somebody lives in another place, a **row of their faces**
  pops up beside it, along the bottom up to the moon, one by one with a far-away chirp (the first
  six; more would be a din), shrinking down to 48 px to stay in one row: each
  face on the painting of its place, grouped by place in the windows' order, never this place's
  (the whistle already brought those). A baby's face glows. **One clean tap on a face** (one
  finger, let go on the same face; a palm or a slide calls nobody, but the face still pops and
  chirps): the row folds, and
  - **room here**: "Rex, come here!", Rex's window wiggles and Rex comes running in **from the
    left**, under the windows, cheers, hearts;
  - **no room here**: he goes to Rex (Rex's place opens out of the face, as from a window), and
    there everybody is whistled to the front, Rex hops and his name is said. A face never does
    nothing, also when every place is full late in the game.
  The row folds on a face, a tap on the park, the door, a tile, the album, a trip, the night, a
  close-up, a
  big moment, 12 s without a touch, or a second tap on the whistle (not one within a second: a
  mashing finger does not open and close it in one go). To move one *away*, he goes to the other
  place and whistles it over from there. **The album only looks** now: a tap on a card says its
  name and a fact, chirps, and an away card's little place picture hops ("there it lives").
  - **When it comes**: the first time he has two places and somebody lives where he is not,
    right after a trip (or on opening an older park); it pops in with the hand like every new
    button. A nest or gift waiting in that place comes first (he was just shown the way to it):
    the whistle arrives once that is opened, and no whistle hand or wiggle shows over a present. Not with the second dinosaur: in one place it would only be a "come here" toy (that is
    why the megaphone went, #52).
  - **Teaching it, without words**: the hand on the whistle 2 s after a trip into a place with room
    while somebody lives elsewhere (the coach's `whistle` skill), and on the first face once the row
    has popped up (`callFace`); each stops once he has done it twice (counted when he does it, not
    when the hand showed). A place with nobody in it:
    the whistle wiggles every 10 s. The baby elsewhere: its window wiggles (as before) and its face
    glows in the row; no third reminder.
- **The windows when there are more places** (owner: "how this menu scale in case we end-up with
  more than 4 locations"): they shrink to stay in one column between the star meter and the
  door (down to 50 px; a 844×390 phone fits four at about 54 px) and past that go on in a second
  column beside the first. Every place keeps its window in the same order, always: the column
  is his map. A second column would need the camera to keep the park right of it (a `leftInset`
  like the rail's `rightInset`). **Built with the fifth place** (26 December 2026): `hud.leftInset` is the width of two
  columns when the windows need them (worked out from the number of places and the column's room, which always keeps the
  door's place, so it does not change at night or in an empty place), and `world.js _layout` frames the park right of
  it, the same way it frames it left of the rail. A 844×390 phone holds four windows in one column (50 px); five go 4 + 1
  and the park moves about 60 px right. A tablet holds five in one column. `tools/smoke-places.mjs` step 6 checks both.
- **Presents**: the star meter is shared; a gift box lands where he is, and waits in that area if
  he leaves before opening it (it does not block the meter elsewhere). A favourite-thing present
  comes for a grown-up of the area he is in, so its thing is there with it.
- **What went** (owner: "things that are no longer needed should be removed"): the far meadow
  and its sightings in the binoculars, the gate and its clear way through the scenery (#88,
  #89), the choosing of who goes (`keep.js`, #59, #87), the change-overs at the start of a
  session, every five minutes and in the morning (#75), the tap that keeps one waving goodbye,
  the screen-dependent room (`roomFor`, `?room`, `?change`), the place tile in the places
  pocket. The lane through the trees towards the long-necks' hill stays (the binoculars use it).
- **Risks to watch in the play-test**: does he connect a window with a place (UX review: the
  faces in it are about 25 px on a phone)? Does a child who stays in the valley leave the baby
  in the beach and stall the eggs (the beckoning should bring him)? Accidental trips with a
  hand on the left edge (only a clean tap travels)?

## One-on-one (Nintendogs)

The close-up is where he is alone with one dinosaur, and the others sit at the side and watch
(#43). Built: stroking, tummy rub, tricks, feeding by hand, plaster and syrup, **catch** (a tap
throws the ball, its snout bumps it back, the voice counts; #45), **brushing teeth** after a
meal (#44), **tricks on a picture** – paw, sit, spin, speak (#46, #71; also a tap on the chest, a stroke
down over it, a circle drawn anywhere; speak by its picture only), **washing** a muddy dinosaur with a sponge (#9),
and **tricks learned as it grows** (#108, below).
And a **camera** (#19): a photo of the dinosaur in the close-up goes on its album card (design.md). Turned down by the owner: peekaboo. Later: **copy me** (he taps a rhythm, it
stamps it back).

**Finding it and learning in it (#135).** The owner: they "had trouble finding the 1 on 1 menu and
then exiting it". The door gets the hand when it arrives and while a close-up wish (teeth, a trick,
a hat, a wash) or a sore one waits, until he has opened the close-up by the door three times; a tap
on a dinosaur whose wish lives there (or on its bubble) is a second way in, which does not count as
the door. Inside, the coach keeps teaching: the ringed picture of what it asks for (its pocket opens
again if he left another one alone for 6 s), stroking for a cuddle wish and, in the first close-ups,
3 s in when nothing is asked, where to rub with the brush or the sponge (2.5 s after it is in his hand and
nothing happens), and the red ✕ after 10 s without a touch.
A sleepy or decoration wish cannot be answered there: it rests (no bubble, its time stands still)
and asks again in the park.

### Tricks learned as it grows (#108)

Owner: "More tricks, learned one at a time as a dinosaur grows (roll over, play dead, jump, wave):
yeah good idea i like it". Growing up should bring something new to *do* with a dinosaur, not only a
bigger one. Rules, and why:

- **Nothing is ever lost and nothing has to be earned back**: a baby has its four tricks from the egg;
  a learned trick stays for good (old saves too: a kid or grown-up from before gets the jump).
- **Jump comes with becoming a kid**, shown at the end of the growing-up show: the show is already the
  moment he watches, so the new trick is seen at once and tied to "it got bigger".
- **After growing up, care teaches the rest, one at a time** (flop, then roll where the species can):
  `d.learn` counts care points earned *after* it became a grown-up (30, 40, 50 for the 1st, 2nd, 3rd).
  Not total xp: an old grown-up with hundreds of xp would learn everything in the first minute, and a
  long-loved dinosaur would have nothing left to discover. A pace of a few play sessions per trick.
- **Learning is a moment without words**: a wobbly try by itself, then it gets it (sparkles, confetti,
  the others cheer). It waits until the dinosaur stands idle (never in the middle of a wish, a meal,
  sleep or another trick), at most one a minute. The new picture is the first in the play pocket with
  a twinkle until he has done it once (in the park it flies to the close-up door): the way to find it
  is to see it, not to read it. No greyed "still to learn" pictures: a child cannot do anything with them.
- **Flop, not "play dead"**: lying down must read as pretending and enjoying it (happy squint, tail tip
  wagging, a peeking eye, a giggle, up again), never hurt or limp. "Wave" was dropped: the paw already is one.
- **Realism**: a 5–40 t grown-up does not leave the ground; its jump is a stomp. A roll only where the
  body allows it (no plates, sail, long neck or toothy head upside down). Per species: dino-builder.md.

## What v2 scraps

- Pouring food on the ground as the way to earn stars.
- Eggs from the star meter.
- All buttons from the first second.
- The three drifting needs as the only source of bubbles (they stay as the "tummy", but the
  wish director decides who asks and when).

## Open questions for the owner

Tracked as `needs-owner` issues. The loop above is built on the recommended answer to each,
and each can be turned back.
