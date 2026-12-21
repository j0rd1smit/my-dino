# Design

## Audience

A 3-year-old boy who loves dinosaurs and knows their names. He cannot read, taps imprecisely
(often with several fingers or a resting palm), has a short attention span and delights in
cause-and-effect. An adult is usually nearby but should not be needed.

Inspirations named by his uncle: Nintendogs, Tamagotchi, Zoo Tycoon.

## Pillars

1. **Every touch does something delightful.** Tap the ground, a dino, an egg, the sky —
   something reacts with motion and sound within 100 ms.
2. **Nothing can go wrong.** No death, no sickness, no sad spiral, no timers, no "wrong"
   answers. Needs only ever make a dino *ask* for something (thought bubble with a picture).
   Coming back after a week = happy, slightly hungry dinos. Wrong food = a funny head shake.
3. **Real dinosaurs.** Proportions, posture and features follow real animals so he
   recognises them (and learns), but eyes are enlarged and expressive so feelings are readable.
   Dinosaurs are always friendly with each other — meat eaters eat steaks from the tray, never friends.
4. **No reading.** Pictures, motion and sound only. Words (species names, facts) are *spoken*
   by a **recorded voice** (every line made in advance with a Piper voice, the same on every
   device, #140; English *cori*, Dutch *Nathalie*) and shown big for adults. A language without a
   recorded voice would use the device's best installed voice; with none we stay silent rather
   than let another language's voice read it.
5. **Collect and grow.** Eggs → hatch → baby → kid → adult. Caring earns stars; a full star
   meter delivers a new egg or a gift box (hat, toy, scenery) to open.

## Core loop

> **Being replaced.** The loop below is version 1. Version 2 (wishes, giving a thing to one
> dinosaur, eggs from growing, buttons that arrive one by one) is described in
> [game-loop.md](game-loop.md) and wins wherever the two disagree.

```
care for dinos (feed / pet / play / dress / sleep)
        │  each action → hearts + a star flies to the meter + growth points for that dino
        ▼
star meter full → a present drops into the park → tap it
        │   egg:  3 eggs appear → pick one → tap-tap-tap → it hatches (a species not yet owned)
        │   gift: tap-tap → a new hat / glasses / scarf, or a new place to live
        ▼
more dinos that play with each other → more to care for → …
```

The very first thing in a new game is the egg scene, so play starts with a baby of his own.

## Interactions (all work with a sloppy finger)

| Gesture | Result |
| --- | --- |
| A finger comes down on a dino | It answers at once (#131): a happy squint and a little lean into the hand. If it was only standing or strolling about it stops, turns three-quarters to him (the head beside the body, a big target) and stays put while the finger is on it and 1.5 s after (#132): no wandering, no wish walk, no game of its own, no following another finger. One eating, playing, in a game, on its way to the whistle or to bed carries on (their own touch rules) |
| Tap a dino | It reacts (hop, roar, spin, giggle…), is selected, its name is shown; it is **spoken only the first time** that dinosaur is touched in a visit (owner, #37: "plays too often"). A tap on the name banner says the name and a fact again |
| Tap a dino whose wish lives in the close-up | It hurts, wash me, brush my teeth, a trick, a hat (#135): its close-up opens with that pocket open (as an ouch and a wash already did). Not counted as finding the door, so the door is still taught. Food, a toy, sleepy, a decoration: a tap stays a hello (those are answered from the park); a cuddle wish is answered by the touch itself |
| Double-tap a dino | Its close-up opens (#93, owner's play-test). An extra way in: the door stays the way, and one tap is still a hello. Not before the close-up has arrived, not on one asleep or in a squabble, not while a present waits. Not a long press: holding a dinosaur is petting. Only a deliberate double tap (#100, owner): the first tap comes after a calm moment (no tap on it in the 600 ms before) and no other finger comes down within 400 ms of the second tap (it opens 0.4 s after it; a pending one more than 3 s overdue, after a hidden page or a phone turned upright, is dropped (not tighter: one slow frame can take 0.7 s)). In a close-up a tap on another dinosaur gets a pop and a wave back (no wave while it walks out of the picture: an emote would stop it there); only the faces switch (#99). A toddler's tap-tap-tap stays a row of hellos; mashing put 60 % of a monkey run's touches in close-ups |
| Rub or hold a dino | Petting: eyes close, purr, hearts. It counts as a stroke once the finger has moved 16 px or stayed 0.25 s (wall clock, or 0.3 s of game time: a slow tablet's game clock crawls) |
| Pat a dino (a tap within 1.6 s of the last touch on it, or any tap on one that wishes for a cuddle) | Petting too (#131): a nuzzle, a purr and hearts instead of a new hello trick. Strokes and pats fill one cuddle meter per dinosaur: a second of stroking or three pats pay it, once (the cuddle wish, or else a petting star on its 50 s and the shared 30 s clocks); 3 s without a touch empties it. A tap on one that wishes for something else (food, a toy …) shows what it wants instead of a trick (critic, December 2026, who saw a tap on a ball-wisher earn a star: "rewarded for the wrong thing"); the tap's free-play star stays (the 30 s shared clock, by design; taking it away put the casual child's second dinosaur 3–6 minutes later in `tools/pace.mjs`); pats on it count for nothing then |
| Tap the ground | A ripple; the nearest free dino walks over to look |
| Hold / drag on the ground | All dinos run after the finger |
| Tap a food in the tray, then touch a dinosaur (or drag the food onto it, or beside it) | The food is for that dinosaur: it eats, or sniffs, shakes its head and thinks of what it does eat. "Beside" is forgiving and measured on the screen (#130): within 9 % of the screen height plus 0.4 × how tall the dinosaur looks, from the line through its feet, chest and head; the one wishing for that food comes first, then one that eats it; one that does not eat it only when the food lands right under its nose. Nobody near: the food lies on the grass for whoever likes it, and a touch on it takes it back in the hand. Food he put down himself (dropped, dragged, tapped onto the grass, or given to one that said no) that the one wishing for it eats within 25 s is his wish done. A quick second tap on the same food picture (under 0.6 s) keeps it in the hand; the food put down by itself (the picture again later, or 6 s of nothing) lands under the nose of the one wishing for exactly that food, for it |
| Tap a thought bubble | "Show me" (#134): the bubble pops, the dinosaur acts its wish once, and the place that helps opens: the pocket with the thing ringed (and the hand on it), or the close-up for teeth, a trick, a hat or a wash; a cuddle brings the stroking hand, a sleepy one wiggles the moon. Nothing is done for him and nothing is paid. A gift box waiting comes first (it wobbles). With food in his hand: the food is for that one |
| Tap ball / bubbles / music | Ball to chase and kick (tap it to kick it yourself), bubbles to pop, a dance party |
| Tap the moon | Night falls, everyone yawns and sleeps; the only button left is the sun |
| A shout (microphone, opt-in by a grown-up) | All dinos come running to the front |
| Tap the party hat (in the close-up) | Dress-up: the hats' pocket of the one in the close-up; a face at the top switches dino |
| Tap the landscape picture | Change the place (valley, beach, snow, desert) and put decorations in the park or take them out (each has its own fixed spot – nothing to aim). Tap a decoration in the park and it does its trick |
| Tap the book | Album: every species; owned ones show what they eat and how grown they are, the others are mystery silhouettes. A tap on a card is always a looking tap (name and fact); cards of dinosaurs in other areas show that place (a tap: its little place picture hops). The album only looks: calling is the whistle's |
| Tap the whistle (beside the door) | Everybody here comes running to the front; the faces of who lives in another place pop up beside it, each on its place's picture. A tap on a face: it comes running in from the left (no room here: he goes to it). Comes with the second place (notes/game-loop.md, "Areas") |
| Tap the name banner | The name and a fact are spoken (and shown, for whoever reads along) |

## Decisions worth remembering

- **One dinosaur per species.** Collecting "all the names" is the goal; duplicates would
  only crowd the park. More species = more content (see roadmap).
- **Needs never punish.** `food / fun / love` drift down slowly and only produce thought
  bubbles (plus a wiggle of the helpful button). Being away lowers them a little, never
  below "would like something".
- **Wrong food is funny, not wrong.** The dino sniffs, shakes its head and shows a bubble
  of what it likes – that is the diet lesson.
- **Presents are physical.** The reward drops into the park and waits; the star meter
  bounces too. Tapping either opens it. Reward scenes also advance by themselves if nobody
  taps, so nothing can get stuck.
- **The paddock grows with the family** (camera closer for one baby, wider for a herd).
- **Three rooms, pockets above a ledge (#52, December 2026).** (Where the controls stand was
  changed by #92, below: the rooms, the tiles, the pockets and the reasons here all still hold.) The bottom is [door] [wooden
  ledge of tiles] [moon]. The park's ledge: food · toys · places. The door (the face of the
  dinosaur it goes to) leads to one dinosaur, whose ledge is eat · play · clean & heal ·
  dress up, with every awake dinosaur's face at the top (a tap moves there); the same door
  goes back. A tile opens a **pocket** above itself: nothing on the ledge ever moves, a
  tile that has not arrived yet is an empty socket in the wood. A pocket never grows rows:
  a handful of pictures and a box that tips out the next handful. A tap on the tile again,
  a touch on the park, or 25 s folds it (in the park; a close-up keeps its pocket). The door
  shows where it goes: a dinosaur's face in the park, the park in the close-up. In the close-up the pocket of what it wants is
  open already (two taps for a wish, as in the park). The watering can is not in the bar:
  it stands beside the drooping flowers, one tap and it waters them. There is no megaphone
  (the owner agreed to drop it): a finger still leads them, a shout still calls them.
  Why: the old single bar of categories with trays that replaced it had grown to eight
  buttons and three kinds of "back" (review in December 2026, sketches approved).
- **The controls stand on the edges; the middle is the dinosaurs' (#92, December 2026).** The
  owner, play-testing on a phone held sideways: the menus "might not be in the most logical
  location, since a lot of gameplay happens in the middle, and that is exactly the place they
  block, but few on the edges. So maybe putting them on the right edge might be better?" They did: the play pocket (a row of five tiles
  above the ledge) covered the dinosaur's legs and body, the faces along the top sat on its head
  and sail, while a third of the screen on each side was empty lawn. Now: **left = who, right =
  what.** Bottom left the door; in the close-up the faces go down the left edge between the star
  meter and the door (more than fit: a second column). Up the right edge a wooden **rail** of the
  same tiles (the moon under it in the park); a tile's **pocket opens beside it, to the left of
  the rail**, two pictures wide and up to three high (five and the box), its tip pointing at its
  tile, level with it where the screen allows. The close-up puts its dinosaur a little left of
  the middle (the middle of what the faces, the rail and an open pocket leave), so its head is
  never beside the pictures, and with the faces gone from the top the picture no longer has to
  move down under them: a tall one stands bigger. The park never reaches under the rail: where it
  would, it is framed in the band left of it (a phone with a family of grown-ups: no change, the
  height decides there; a phone with a young family: the park is up to a tenth narrower; a tablet
  or a laptop, where the width decides: the camera stands about an eighth further back). Everything else of #52 stays: the tiles, the sockets, the pockets with a box,
  the door that goes in and out, nothing on the rail moves.
  Why the right edge: a phone held sideways is short and wide, so height is what the park and the
  close-up need and width is what there is to spare; the edges are under the thumbs of a phone held
  in two hands (the rail within about a centimetre of the edge, the pocket within four); nothing is
  left over the middle but the name, which comes and goes. Compared in the real game at 844×390,
  740×360 and 1180×820 (sheets in the #92 report): **A, the rail** (chosen); **B, the ledge in the
  bottom right corner with its pocket rising above it** against the right edge (as good in the
  close-up, and closer to what he knew, but the leftmost tile is five centimetres from the edge and
  the ledge still takes the bottom band); **C, the ledge in the corner with the pocket as a drawer
  along the bottom** (nothing ever above the bottom band, but the pictures ended up far from the
  tile that opened them, out in the middle of the bottom edge, and barely fitted a 740 px phone).
  Also turned down: the faces in a row beside the star meter (they reach the middle again with
  four or five dinosaurs, and meet the name).
- **A photo is of somebody, and goes where he looks at them (#19, December 2026).** The owner:
  "fix this as you see fit, but fix it." The camera lives in the close-up (he dresses a
  dinosaur up there) where the binoculars are in the park; a tap is "Cheese!", a look into the
  lens, a click, a soft flash (at most one in 1.6 s: no flashing), and the print flies into the
  album book, where it fills that dinosaur's card. One photo per dinosaur, a new one replaces it:
  storage stays bounded and nothing piles up. Grown-ups save or share photos from their panel.
  Turned down: a camera in the park with its own photo page (a new screen, unbounded storage),
  and automatic photos at big moments (not his). No star for a photo. Sketches: the #19 report.
- **Phones: the same picture, smaller; sideways where the browser lets us (#70, December 2026).**
  The owner: "the dinos are relatively too big for my screen, so there was too little room on the
  field … maybe we can force landscape mode on phones?" On a phone the park of three grown-ups
  filled the screen (36 % of the height sideways, 44 % of the width upright; a tablet with four is
  at about 23 % / 27 %). Now on a phone the camera steps back until the biggest dinosaur is no
  bigger in the picture than on a tablet, looks down a little more (more lawn per centimetre),
  and the park takes all the lawn the trees leave: room for three and a thrown ball. The smallest
  ones stay easy to touch (their touch area does not shrink below about 44 px) and easy to see
  (the camera stops stepping back for a very long one where the smallest would get too small to see). Held upright
  the camera does not look down more, and a long neck may take a bit more of the narrow width.
  Tablets and laptops look as before (a screen counts as a phone by its short side: a 600 px
  tablet or a very short laptop window gets a little of the phone framing). The buttons may be 50 px on a phone held sideways (#61).
  **Held upright.** A web page can only lock the screen's orientation in full screen, and only
  some browsers allow either: Chrome on Android does, an iPhone does neither (Safari has no full
  screen for a page and no lock; the home-screen app ignores the manifest's orientation). So:
  on a phone, the tap on the start screen (the tap that starts the sound anyway) asks for full
  screen held sideways. Where that works the picture turns, he turns the phone, and the
  browser's bars that a small hand taps by mistake are gone. Where it does not, nothing happens
  and he (or a grown-up) turns the phone. **Phones are played sideways only (owner, December 2026,
  #84: the upright park "makes the UX not look that good")**: held upright, a phone shows a picture
  instead of the park, a phone with a little dinosaur lying on its side turning until the dinosaur
  stands (no words, nothing to fail; a tap on it asks for full screen sideways where the browser can).
  The game waits behind it like a hidden tab (saved, quiet, time standing still) and goes on from the
  same moment when the phone is turned. This replaces the earlier rule "never a turn-your-phone
  screen": that rule was about a *message* he cannot read; a picture that shows what to do, with the
  game safe behind it, is not one. Tablets keep both ways. Leaving full screen (the system's back
  gesture) is the parent's choice: the game does not ask again until the next start. A switch in
  the grown-ups panel ("Phone: full screen, sideways", only shown on a phone whose browser can go
  full screen) turns it off.
- **A present is the thing to do (#66).** A gift box or nest never lands in a close-up (it waits
  and drops in when he is back in the park), and while one flies in or waits unopened the
  close-up door steps aside. Before, a box could land right between the camera and the dinosaur
  of a close-up, where it could not be opened.
- **Bubbles stay with their dinosaur (#67).** A thought bubble or a badge is always beside its
  dinosaur's head on the screen, whatever the camera does; never smaller than a picture a child
  can make out on a phone, never more than about a fifth of the screen in a close-up. And the
  close-up never puts its dinosaur's face behind the name along the top (a short
  screen): the picture moves down under it. (The faces were along the top too until #92.)
- **Night hides the bar except the sun**: night is for cuddling sleepers, and there is
  exactly one way forward in the bar. (The star meter, binoculars, album and gear stay: the
  binoculars have night sights. Corrected after the menu review, December 2026.)
- **Microphone is opt-in** in the grown-ups panel (the permission prompt needs reading). It
  only measures loudness; nothing needs it.
- **Speech is recorded, not left to the device** (owner, December 2026: a 2019 tablet's Dutch
  voice was unintelligible; "letting this be up to device specs is too big of a risk"). The
  device voice is only the fallback for a language without a chosen recorded voice. There is a
  switch for it, and the sound switch silences it too.

## Toddler-UX rules

- Touch targets ≥ 64 px on tablets, ≥ 50 px on phones (owner on #61: smaller is fine on a phone "as long as there is enough room for the game view"; the park comes first there, #70); generous hit areas on 3-D things (spheres, not exact meshes, and never smaller than about 44 px on the screen).
- One level of menus only: a ledge of tiles, each opens one pocket of pictures (#52), all on the edges of the screen (#92).
- No double-tap, long-press, pinch or precise drag is ever *required*.
- Multi-touch and palm rests must never break anything.
- A way out takes a clean tap (one finger, short, nothing else touching, #137): a palm in a corner
  must not end what he is doing.
- Parent-only things (language, transfer, reset) sit behind a hold-to-open gate. One exception:
  the language can also be switched by two small flags in a corner of the start screen (#53),
  because a wrong language should be fixable before the game starts; a stray tap there only
  switches the words, nothing is lost and nothing starts. The second exception: full screen
  on / off (owner, December 2026: "too hidden in the settings menu"), a small grey button top
  left on the start screen and top right in the park. In the park a plain tap goes **into** full
  screen (owner, December 2026: "i don't think we need a long press to enter only to exit"): a
  child who taps it by accident only gets a bigger picture. Leaving it needs a **hold** (the ring
  grows like the gear's, turns yellow when held long enough, and it switches off letting go); a
  tap in full screen does nothing. On the start screen a plain tap switches it both ways
  (owner, #91: a grown-up starts the game anyway, and a hold there gave no feedback).
- No external links, no ads, no purchases, nothing that leaves the page.
- Browser gestures are disabled (zoom, pull-to-refresh, text selection, context menu).

## Safety / emotional rules

- Dinosaurs never die, never get badly hurt or really ill, and are never frightened.
- **Small bad feelings are part of life** (owner, December 2026: "fine if they fight a
  little or get slightly angry in a kid-friendly way … also fine if they get hurt a little,
  they can get a bandage and my nephew can heal them"). So, rarely and mildly:
  - *A squabble.* Two dinosaurs get cross: storm-cloud badges over their heads, stamping
    and snorting, a gentle head bump (stars, "bonk"), then they sulk back to back and peek
    over their shoulders. After a few seconds they say sorry and nuzzle. **A child who
    touches one of them makes peace at once** and gets stars for it. A giant and a baby only
    stamp at each other (no bump).
  - *A small ouch.* Sometimes the bump leaves a sore spot (a pink bump on the snout), or
    somebody catches the sniffles (sneezes). The dinosaur mopes, comes to the front and
    shows a thought bubble with what would help. Touching it opens the close-up visit,
    where the food tray has turned into **a plaster and a bottle of syrup**; the one that
    helps beckons. Plaster on the bump / spoon to the mouth → sparkles, a cheer, three
    stars, and the plaster stays on the snout for a couple of minutes like a medal. The
    other remedy gets the same gentle "no" as food it does not eat.
  - The limits: at most one ouch in the whole park, never in a child's first minutes, at
    least five minutes apart, **nothing ever gets worse**, and an ouch nobody treats is gone
    after about three minutes or a night's sleep. The one who bumped is sorry straight away.
  - Grown-ups can switch all of it off (panel: "Squabbles and small ouches").
- Cross = brow down + cloud; sad/sore = brow up, tail low, slow walk, a tear. A three-year-old
  must be able to tell the two apart without sound.
- Carnivores are goofy and gentle. Roars are playful and volume-limited.
- Neglect has no penalty. Needs bottom out at "would like some food", never lower.
- Night is cosy (fireflies, moon, lullaby), not dark-scary.
- No flashing, no sudden loud sounds. Master volume is capped.

## Educational hooks

- Realistic silhouettes and features; correct diets (herbivore / carnivore / fish-eater).
- Species name spoken at hatch and on the info card, in English or Dutch.
- One spoken fun fact per species; babies look like babies.

## Decorations ("customise the room")

- Nine decorations (balloons, nest, flower bed, mushrooms, pond, pinwheel, snowman,
  sandcastle, rainbow). The nest stands in a new park from the start, balloons are in the
  tray, the rest come out of gift boxes and are put in the park automatically when unwrapped.
- The place button opens one tray with the places and the decorations. A tap on a
  decoration picture puts it in the park (pop + stars) or takes it out (puff). Each one has
  its own spot, so there is no placing, rotating or overlapping to get wrong.
- Every decoration does something when tapped (balloons bob and squeak, pond splashes,
  pinwheel spins, snowman wobbles…), and dinosaurs wander over now and then to sniff one
  and set it off themselves.

## Hints without words

- **The rule (#133, owner's play test, December 2026: "the tutorials are unclear"):** a big
  pointing hand shows the thing to do. It repeats, calmly, while its reason is on screen (a
  wish open, a pile lying there, a new button glowing): soon the first time (1.5 s), then
  further apart (8, 15, 25, 40 s). It stops for good once the child has **done** the thing
  himself two or three times (what he did is counted, never what was shown; a mash counts
  once). One hand at a time, the most important first; at most 15 s of hand in any minute
  and 15 shows of one thing per visit (then it is not working, and it rests). Never in a big
  moment (a present's scene, growing up, a trip), never under a sheet, never while his finger
  is on the screen, never at something covered or still popping in. **One new thing at a time**
  (the crowded minute 2–3 of the play test: box, moon and binoculars at once): while something
  the hand has shown is not learned and its reason is still there, the hand shows nothing he has
  never done; the new thing glows and waits its turn, but never more than 25 s for one thing being
  taught, and a chore that clears by itself (a pile, thirsty flowers) holds nothing back (review of
  #142: a pile kept the moon's hand away for a whole sleepy wish). The quiet beckons stay
  for ever (the wiggling tile, the glow, the ringed picture): they are how a child who has
  learned remembers. The grown-ups' panel has "Show the hints again" (a new child, a play test).
  Code: `src/ui/coach.js` (architecture.md, "The pointing hand").
- What it teaches (skill · how many times he must do it · what counts as done):
  `present` 2 (opens a box or nest) · `feed` 3 (gives food to a dinosaur) · `pick` 3 (takes a
  ringed picture out of a pocket) · `toys` 2 (takes a toy out) · `place` 2 (puts a decoration
  out) · `moon` 2 / `sun` 2 (the night and the morning button) · `pet` 3 (strokes one to the
  purr) · `door` 3 (opens a close-up by the door or a double tap; a tap on a sore one that
  opens it for him does not count) · `scrub` 2 (finishes brushing or a wash) · `poop` 2 ·
  `water` 2 · `seesaw` 2 (pushes the empty tub) · `whistle` 2 · `callFace` 2 · `area` 2
  (travels by a window) · `nest` 3 (travels to a waiting nest) · `album` 1 · `ptero` /
  `plesio` 1 (taps it) · `look`, `lookPan`, `lookFind`, `close` (the binoculars and the ✕:
  with #136 and #137). The harder and less natural the move, the 3 (owner: "2 or 3 times or so").
- A new button pops in, then the hand shows it, again now and then while it glows (until it
  is pressed, a minute at most). In a quiet moment (nothing asked, nothing to do, 30 s without
  a hand) the door, the binoculars or the album is shown once, calmly: buttons no wish needs
  were the ones never found.
- An old park (save format 5) opens without a flood of hands: its old counters and what the
  park shows (wishes answered, presents opened, piles scooped, sights found) count as learned.
- Growing up is shown in a short close-up so it is not missed.
- Feeding only earns a star when the dinosaur was actually hungry; a full dinosaur shakes
  its head. Otherwise the fastest way to presents is to pour food on the floor.
- No dead ends: every screen goes back to the park by itself. Reward scenes auto-advance,
  the album closes after 20 s without a touch (dress-up after 45 s), and a tap next to a
  sheet closes it too. The grown-ups' panel closes after a minute untouched, the parents' page
  after a minute and a half (a phone left on it is the park again when the child picks it up).
- **A red ✕, top right, where they looked for it (#137).** Play-testers "wanted to exit a menu,
  looked for a red cross in the top right corner but could not find it". The close-up (dress-up and
  every pocket in it included) and the binoculars now have one: round, red (#e8453c), thick white
  cross, 64–80 px (50–64 px on a phone), the last button of the top row, so the corner is its own;
  the gear and full screen step aside there (they are a tap away in the park). The album's ✕ got
  the same red. It breathes while the `close` skill is not learned (only the ✕ counts, not the door
  back or the binoculars' own button), and after 10 s of no touch (in the binoculars, or a close-up
  with nothing asked) the hand shows it, before the slide and stroking hands; at night, everybody
  asleep, 10 s of no touch bring the hand to the sun (owner's play test: "I didn't get a hint for
  exiting … simply pointing at the exit after no interaction for a while"). **A clean tap only**: one finger, let go within
  0.9 s and 24 px, no other finger on the screen (nor one held on the park), so a palm
  resting in the corner does not throw him out. The old ways out all stay (the door back, the
  binoculars' own button, the 45 s / 40 s timeouts).

  | screen | ✕? | why |
  | --- | --- | --- |
  | close-up, binoculars | yes, top right | the screens they could not leave |
  | album | yes (its own, now red) | unchanged place |
  | grown-ups' panel, parents' page | their own | adults; plus the timeouts above |
  | gift / egg / nest scene, growing up, a trip | no | every touch moves it on and it ends by itself; a ✕ would let a palm skip the egg or the box |
  | night | no | the big sun is the one way on; the hand shows it |
  | pockets, the whistle's faces | no | see below |

  Pockets have no ✕ because they are not screens: the park is still there, any touch on it folds
  the pocket and a tap on its own tile folds it, and a ✕ for each would sit mid-screen, not in the
  top-right corner where they look (owner: overrule this if children are seen hunting for one).

### The hint inventory (December 2026, #133)

Every hint as surveyed on 21 December 2026 and what it became. Hand = the pointing hand; beckon =
a wiggle, glow, ring or twinkle without a hand. Rows marked *(later)* are designed and come with the
issue named.

| # | Teaches | Before | Now (skill · stop) |
| --- | --- | --- | --- |
| H1 | a new button is here | hand once, never counted, skipped for the door and the hats; **never drawn** (measured at scale 0); a 30-s glow that never played | arrival cue of the button's skill after the pop, again while it glows (≤ 60 s); the glow plays until pressed |
| H2 | the tile that helps a wish | wiggle every act; hand while loose counters < 3; none while any pocket is open | wiggle unchanged; `feed` / `toys` / `moon` / `place` / `door` cue · learned; in its own open pocket the hand shows the ringed picture (`pick`; food: the glide); another park pocket left alone 4 s folds first |
| — | the close-up: finding it, and inside it | the door wiggled; no hand inside | `door` for a close-up wish or a sore one (3); a tap on that dinosaur opens it; inside `pick` (its pocket opens again after 6 s), `pet` (a cuddle wish; nothing asked: 3 s in), `scrub`, `close` (#135) |
| H3 | give the held food to that one | tap on the dinosaur, `give < 4`; dropped after 6 s | `feed`: a glide from the ringed food in the open pocket, or from the food on its palm, to the asker (#134); held 15 s for a learner · learned at 3 |
| H4 | stroke me | rub, park only, `cuddle < 3` | `pet` · learned at 3 (park and close-up strokes count) |
| H5 | open the present | hand every 2.2 s, `present < 2` | `present`, 1–20 s apart, at the middle of the box · learned at 2 |
| H6 | open the present before the close-up | hand at the present | the same `present` cue, now (a tap on a sore one asks for it) |
| H7–H8 | scoop the pile, water with the can | every 7–8 s, `< 2` (water counted twice) | `poop`, `water` (counted once) · learned at 2 |
| H9–H10 | brush, push the seesaw | counted when shown | `scrub`, `seesaw` · learned at 2 done |
| H11 | a visitor can be tapped | once ever, shown | once a visit until he has tapped it |
| H12–H15 | a new window, a waiting nest, the whistle, a face | various counters of shows | `area` 2, `nest` 3, `whistle` 2, `callFace` 2 · done |
| — | the ringed picture in an open pocket | nothing | `pick` · 3 |
| — | the sun; quiet moments (door, binoculars, album) | nothing | `sun` · 2; one calm suggestion per quiet moment |
| — | the way out | nothing | the red ✕ (#137); `close` after 10 s untouched (album 10 s), first among that screen's hands · learned at 3 uses of the ✕ itself; the night's way out: `sun` after 10 s untouched, everybody asleep |
| — | the binoculars, and inside them | the help while `tips.seek < 3` | `look` (the button: arrival, a new sight, quiet moments) · 2; `lookPan`: a swipe from the comet (#138) into the ring, ≤ 3 a look · 2 looks slid; `lookFind` ends the comet · 3 (#136) |
| B1–B21 | wiggles, rings, twinkles, flights, the glow of the camera, the sun's breath | as they were | unchanged (the beckons stay for ever) |
| S1–S11 | reward scenes, growing up, bubbles, voice | as they were | unchanged; "Who is it for?" while `feed` is not learned; a tap on a bubble is "show me" (#134) |

## Owner play-test, December 2026 (what changed and why)

The owner played the first live version and reported what a three-year-old would stumble
over. Decisions that came out of it:

- **Presents come out of the star meter.** "The relationship to the stars is hard to follow."
  When the meter is full it bulges, turns into the present and the present flies in an arc
  from the meter into the park. The stars are paid at that moment (the meter is empty again),
  so cause and effect are one continuous movement. The waiting present is stored in the save
  (`save.pending`) so it survives closing the game.
- **Egg presents are a nest with three eggs.** "I get an egg, tap it, it disappears and three
  new ones appear – odd." Now the present *is* the nest; the same three eggs hop out of it
  to be chosen, and the two that were not chosen hop back in before the nest leaves. Gift
  boxes likewise: the box that stood in the park hops to the front and is opened there.
  Never swap one object for another behind a puff of smoke.
- **Growing up is a show.** "He will miss it." Everybody makes room and watches, the camera
  comes close, a voice says "Look! X is growing!", the dinosaur swells in three pulses and
  pops out bigger with confetti, then "X is bigger now!" / "X is all grown up!".
- **Slower.** "He gets things too quickly and will be overwhelmed." Presents need 4, 7, 10 …
  24 stars (was 3 … 10), the same kind of care earns a star less often per dinosaur, and
  growing takes twice as much care (20 / 80 xp). Old saves are rescaled so nobody shrinks.
- **Phones with the address bar showing.** Everything is sized from the visible part of the
  screen (`--vmin`, `--app-h`), not from CSS `vmin` / `100vh`.
- A new park starts with balloons instead of the egg nest decoration: a nest of eggs now
  means "present".
- **Zoom is the player's.** "Sometimes too close, sometimes too far." Two fingers pinch
  (or the mouse wheel) zoom between 0.8× and 3.2×, two fingers dragging slide the view. A
  pinch only starts when the fingers really move apart or together, so two hands patting two
  dinosaurs do not zoom. A zoomed-in view goes along with the dinosaur touched last, and if
  nobody is in the picture for a few seconds it drifts to the nearest one: a toddler cannot
  get lost in an empty corner. Presents and bedtime bring back the overview, and so does the
  end of every close-up, reward or growing-up show, and turning the phone (#65): the way back is
  always the whole park as it fits the screen now.
- **Everybody has a bed.** "They fall asleep just where they stand." At night a straw bed
  pops up for each dinosaur – as big as its owner, cushion in its owner's colour, the same
  place every night – and each one yawns, walks to its own bed and lies down there. In the
  morning the beds are tidied away, so they never take play space.
- **No heaps of dinosaurs.** Personal space is two circles per animal (shoulders, hips), so
  long bodies stay out of each other; idle dinosaurs standing in somebody's way walk to a free
  spot; a call lines everybody up side by side across the front; following a finger ends in
  a ring of noses around the finger instead of bodies on top of it.
- **Bubbles are a chase.** "The bubbles have little impact on them." Bubbles now hang about
  at nose height for a quarter of a minute; every free dinosaur picks its own bubble, runs
  after it and pops it with a jump (`chase` state + `pounce` emote).
- **A visit with one dinosaur.** "Zoom in on a specific one and feed it, give it a belly rub,
  pet it." The bar has a button that shows the *face of the dinosaur it goes to* (the one
  touched last) with a heart. It brings the camera right up to that animal: stroking the
  head makes it purr and close its eyes, rubbing the body makes it flop down and wriggle,
  taps do tricks (a tap on the nose can make it sneeze), and the food pictures hand food
  straight to its mouth (wrong food: sniff, head shake, thought bubble with the right food).
  The faces (at the top until #92, down the left edge since) go to another dinosaur (arrows until #52); the same door (or 45 s of nothing) goes back. While any
  close-up is on screen the strip between camera and star is kept free of other dinosaurs
  (`game.zone`).
- **More toys that change what they do**, handed out by gift boxes so they do not all come
  at once: a trampoline (they queue up, bounce five times, big ones shake the ground) and a
  stick (one runs for it, carries it back in its mouth and drops it at the child's side;
  tap the stick to throw it again).
- **Decorations go where you put them, and there can be several.** Tap a picture in the
  place tray: one more appears on the rim. Drag the picture into the park, or drag a
  decoration that already stands there: it goes where the finger lets go, anywhere in or
  around the paddock; dinosaurs walk around it. While one is carried, the buttons make way
  for a toy box: let go over it and the decoration is tidied away. Three of a kind at most;
  a fourth tap moves the oldest. (Save format 3; old parks keep their decorations in place.)
- **The big toys go where you put them too (#127, owner's play test: "toys take up a lot of space").**
  The seesaw, the sandpit, the trampoline and the drum are dragged and put away exactly like a
  decoration: the same drag, the same toy box, the same puff (nothing new to learn). The touch
  that starts the drag is still a tap on the toy (decorations do their trick the same way). The
  loose toys are left out on purpose: a drag on the ball, the frisbee or the big ball already
  means "throw", and the stick, the kite and the tug rope are carried off by the dinosaurs and
  go home by themselves. The owner then asked for the kite and the tug rope to be put away "to
  clean up" (not moved about): the same drag works on them while nobody plays with them. No
  pointing hand teaches the drag, for toys or decorations (owner: "not critical enough gameplay
  to teach it via a tutorial"). Toys stay unsaved (owner: cleared as before).

- **Binoculars** (the nephew loves them). A blue button top right, next to the album. The
  picture narrows to two round windows (one big one on an upright phone) and shows the park
  as field glasses would from where the child stands: a finger slides the view, two fingers
  or the wheel zoom. Whatever rests in the middle for a moment is *found*: its name is spoken
  and shown, it sparkles, the little ring in the middle pings; a dinosaur that is being
  watched turns and waves. **Fourteen things to find, from easy to hard** (owner, December
  2026: "more … and a range in how hard they are to find; the dragonfly is easy, so a good
  intro"; 10–20 in the end, added a few at a time). *Easy* = big or moving, in the open: the
  **Pteranodon** circling over the trees, the **giant dragonfly** by the bushes, the
  **volcano** (valley and desert), the **moon** (night), a **turtle** plodding behind the
  park. *Medium* = smaller, further, in a tree, or it comes and goes: **long-necks** walking
  over the far hill, the **Pteranodon nest** with a chick on a tall rock, **Archaeopteryx**
  on a dead tree, a **lizard** on a stone, a **plesiosaur** coming up for air in the lagoon
  (beach only). *Hard* = tiny and still, or only there now and then: a **snail** on a log, an
  **ammonite** in a boulder, a **little mammal** that looks out of its burrow (more often at
  night: it is a night animal), a **shooting star** (night, always through the same patch of
  sky so he can wait for it). All things a child and a parent can talk about, true to the
  Mesozoic where that is possible; nothing hunts anything. The small ones live just behind the
  fence, so the park is a little livelier without binoculars too. Day and night show
  different things, and so do the places (no turtle, lizard or snail in the snow).
  **Hard means hard to notice, not hard to aim**: every sight is found the same way, and
  **what is hidden is not found** (a tree, a decoration or a dinosaur in front of it: wait,
  or look again later). **The finding is his** (owner play-test: "the auto find finds everything within
  10 s … he won't feel in control"): the glass does not pull towards anything until it has
  been found; after that it holds on (the thing walks or flies on). With hands off for ten
  seconds the view starts to *drift*, under one degree a second, towards the nearest thing
  not seen yet – a nudge for a child who is stuck, far too slow to do the looking for him –
  and rests there for a while. The drift shows easy things first, then medium ones, and
  **never the hard ones**: those are his own to discover, or for a grown-up to point out
  ("can you find the snail?"). In practice the drift reaches one thing, sometimes two, before
  the binoculars are put down after 40 s of nothing. What he has found is remembered in the
  save, so a page of finds can be made later (not built: the screen must not get fuller). Never a dead end: the big binoculars button, or 40 s of
  nothing, puts them down. Stars only for what the child found by steering, and each thing
  only once every three minutes – looking must not become a star tap.
  **Handling** (owner play test with grown-ups, December 2026, #138: "hard to control because it
  was slow"): the picture goes along with the finger one to one, at once; a flick glides on and
  slows down, so a quick swipe crosses a good part of the park; a **tap turns the view to where he
  tapped** (a small child taps at what he sees: it comes to the middle and is found). The edges
  give a little and spring back. Helpers (catching, holding, the drift, the first-look help) only
  move the glass when no finger is on it. Tilting the tablet to look around is a separate idea (#139).
  **Showing how** (#136, owner: "they did not understand they had to look for stuff"): in the first
  looks the pointing hand presses on the comet that marks an easy thing and slides it into the ring
  in the middle, the very move that finds it (with one-to-one sliding). The finding is still his:
  the hand shows the move and never moves the glass. At most three times a look, until he has slid
  the view in two looks; the button gets its hand until he has opened them twice.
  **The first looks** (same play test, #136: "they did not understand they had to look for
  stuff"): until he has found three things himself, an easy thing shows itself a moment after the
  binoculars come up – a little comet of stars flies from the middle of the glass to it and circles
  it in a pulsing ring, or waits at the edge of the glass on its side, darting towards it ("this
  way"). Tapping the comet turns the view to it; a swipe towards it is helped home, gently, only
  over the last stretch (owner's play test: one slide that found it by itself "undermines the
  tutorial"): the way there is his to slide; then the find
  is celebrated more than usual (the comet bursts, a ta-da, a shower of stars). No words, nothing
  to get wrong: ignoring the comet is fine, and the help stops by itself after three own finds.
- A pair of **binoculars on a strap** is the second gift outfit (neck slot).
