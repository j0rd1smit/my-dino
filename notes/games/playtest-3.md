# Games lab, the owner's play test 3 (29 Dec 2026), and bringing the games into the real game

The owner played the games batch of play test 2 (`/?try=games`, version 49201b0) and sent two messages: feedback on the
games, and questions about releasing them into the real game. "More feedback will follow." Grouped below (his words in
quotes); the plan is at the end.

## I. In the real game, now (his nephew's own park)
1. **The egg dead end.** "My nephew was stuck and could not get a new dino because he did not understand he had to focus
   on the baby. But he wanted a new other dino. Maybe there should be a fallback for this in case you did not earn an egg
   in 1 h of play time you can earn it via stars? Brainstorm a bit about it and solve it."
   (Today a nest comes only when the youngest grows from baby to kid, and growing comes only from caring for *that*
   dinosaur: `Game._eggDue`, game-loop.md "Rewards". Four dinosaurs means he has done it three times; the fourth baby
   stalls when he plays with the older ones.)
2. **A button that cannot open but does not look it.** "I could not open the game menu while there were eggs, but it was
   not greyed out. Could be the same for other buttons."
3. **The close-up is sometimes far too close.** "Sometimes the close up of the dinos in the game are awfully close such
   that it is hard to read their emotions. Sometimes they are normal; it is inconsistent. Seems like a bug."

## II. The opponents know the rules (memory, tic-tac-toe, connect four)
- "The memory bot can be awfully bad: there were just 2 pairs left and it had seen all and it still made a mistake. It
  should not be so bad that my nephew gets the feeling they let him win. I know it is a tricky balance. Same applies to
  the other games as well. Make it look like they at least know the game's rules and try to win a little."
- "Connect 4 and tic-tac-toe should fit a wide range of players, also really good ones if they have proven themselves. My
  father plays this game as well and the level finder should also have something for him."

## III. A wider ladder in every game
- "For all games I would like the spectrum between easy and hard to be larger, so that there are more levels to pick
  from. So that we can also find a good level for an adult playing the game as well as 3-year-olds and so on."

## IV. Who is it?
- "When you see the sand for the first time in the fossil game it is not clear you need to wipe. Make sure there is a good
  tutorial there."
- "I do like that it is relatively hard and the dinos in the options at least look like each other."
- "What I don't like is that the order seems fixed: always 2 shadows first and then 1 dig. This should be random." And
  (later the same day): "not just a random location, also a random amount: sometimes 1/3, sometimes 2/3 and so on"
- "The fossil also always seems to be in the same location; that makes it boring and predictable. More diversity, e.g.
  random translations and rotations and missing bones and so on. There already seems to be some for the harder modes, but
  I would like the spectrum between easy and hard to be larger so there are more levels to pick from."
- "Maybe you can get more diversity by varying between the baby, small and larger versions?"
- "I had a Triceratops with its head hidden behind a rock so I could not guess it correctly, but after my mistake it moved
  away slightly from it and I could. That is great. Maybe al…" (the message breaks off here).

## V. Jigsaw
- "I like the jigsaw, but with the background image and the corner pieces it becomes too easy for the smaller puzzles.
  But I do think it is a good knob to turn to make the game easier and harder. Maybe square pieces for the smaller
  puzzles with the background, then no background but jigsaw pieces, and so on."
- "The difference between the background and the real pieces is too little; it is sometimes too hard to see where a
  piece is, especially on a phone with lots of light like outside."
- "The hints are useful and well done."
- "Maybe I want to look a little longer at the image. If I press, it should not go yet."

## VI. Hide and seek
- "One dino still stays behind. Is that the seeker? That is not what I want: the player is the seeker, not the dino."
- "Some dinos got stuck behind some rocks during the game and could not go to the middle."
- "There is no round counter or missing-dino counter visible on the screen."

## VII. Spot the difference
- "One of the images looked like the dino had no legs; it looked bad. I think it was sleeping."

## VIII. The table
- "The auto exits are slightly too fast. They should only trigger on really long periods without interaction."
- "I think the dino it picks by default to play with should be random, so that it spreads the playing around if he does
  not choose."

## IX. Into the real game (the release)
- "How to bring this retroactively into his game? The games should fit nicely in the ladder for a first-time player but
  also for someone who was already playing (I think my nephew has 4 dinos now). It would be nice if both still receive
  the games incrementally. They should still appear relatively early on in a normal game, and in the case of my nephew he
  should not unlock them all in one go simply because he was already playing. Can you come up with a good solution? Also
  the tutorials should make sense for that backwards-compatible release."
- "Not sure yet where these games should fit in the gift ladder. They are not filler; they should come in the first 20 to
  60 %, I think."
- "Not sure yet what to do with the reward. He does need to earn something for playing these games, but it should not be
  disconnected from the caring part. We don't want a ton of gifts waiting for him when he finishes playing games, or
  that suddenly all his dinos grow. Maybe special gifts only from games. But it also should not feel like you don't earn
  anything from this. Not sure; maybe put a brainstorm on it."
- "We should do a new adversarial review of the hints and playability of the games."

## The plan (29 Dec 2026)
1. **Now:** this note, the issues (#186 the egg fallback, #187 the button that cannot open, #188 the close-up, #189
   opponents and levels, #190 the fixes per game, #191 the release), and four sub-agents side by side (proposals in `notes/games/pt3/`):
   - *economy*: the egg fallback for his park (I.1, first: it is the real game) and what a game pays (IX, rewards);
     one agent for both, because both touch the same currencies;
   - *release*: where each game comes on the gift ladder (20–60 %), how a park that is already far along gets them one
     at a time, and the tutorials for that release;
   - *levels*: a far wider ladder in every game (III), opponents that know the rules at every level and are strong at
     the top (II), and a level finder that also finds an adult's level;
   - *review*: a fresh adversarial review of the hints and the playability of every game (IX).
2. **Meanwhile, the fixes that need no decision** (lab only): hide and seek (everybody hides, nobody stuck behind a rock,
   a counter of the rounds and of who is still hidden), the legless sleeper in spot the difference, who is it (the round
   kinds in a random order, a tutorial for the first dig), the jigsaw (pieces that stand out from the frame, a longer
   look at the finished picture), the table (the sweep only after a long time untouched, a random friend), the button
   that cannot open (I.2), and finding out which close-up was too close (I.3).
3. **Then build from the proposals**, the egg fallback first and on its own (the real game: full suite, a review, a
   push), then the games in waves (builders in worktrees, at most four), each with node checks first.
4. **The release** after his next play test, from the release proposal and his decisions on the rewards and the ladder.

## Done so far (29 Dec 2026, lab only unless said)
- The table: the sweep after 2½ minutes untouched (was 45 s; the jigsaw 4 minutes, was 90 s), the menu closes after 90 s
  (was 30 s); hide and seek ends after 2½ minutes without a tap (was 1); 5 minutes in all stays (the owner: "I think 5 was fine here"). A friend at random
  sits down, never the last one when there are others (was: the last partner every time).
- Buttons that cannot open now rest, dimmed (#187): the games button while a present or a nest stands in the park, the
  binoculars during a big moment, the album at night; a tap wobbles it and points the hand at the present.
- Spot the difference: a sleeping dinosaur lies in a low wicker basket under its body and tail, its head over the rim,
  with "z z Z" by its head (lying flat it looked legless; the owner: "sleep is good for the diversity … put them in a
  basket with zzz"; a first basket 42 % high hid a lying head and a hat on it: second review).
- Jigsaw: loose pieces have a solid white rim and the frame's faint picture is grey (they stand out, also outdoors); the
  finished picture stays while he touches it and for 5 s after (a minute at most).
- Who is it: one to all rounds are digs, at random rounds (a game's time is scaled to one dig for his level); the first
  digs show how (the friend digs a big pawful, then the hand rubs the sand until he digs; learned after two digs: coach
  skill `dig`). Pointing at the mystery picture is looking, never counted as an early tap (review W2).
- The close-up at the table (#188): the friend's face, frill, crest and dome included, never takes more than 60 % of its
  column and is never cut, and it aims at 40 %, measured as the camera sees it (a frill or a beak leans towards the
  camera). Before: 13–93 %, a grown Triceratops's frill cut. **And its head stays in the picture when it cheers or hops**
  (the second review: framed at rest only, a raptor's head left the picture at every cheer, the moments the games are
  about): at the table the friend hops half as high (`TABLE_HOP`; a cheer still reads: arms, mouth, tail), and the
  camera keeps room in its box above its eyes for that hop (`RISE`, measured: its head rises up to 0.74 hop heights at
  the table), **below its jaw for sad** when he wins a turn game (`SINK`: its head sinks up to 0.28 of its height for
  6.6 s; a bonk 0.21), and **at both sides for a turn**: its head turned 30° to the cards, and sad's "no, no", which now
  shakes mostly by tilting (its turn went from 0.85 to 0.27 rad: a long neck carried its head out of the column) and is
  framed as the model shares a turn out (the head at its joint, the neck round its base) with its head tipped sideways
  0.44 rad (a crest leans out). When he wins it glances at his pile only part of the way in a column (`PILE_GLANCE`:
  looking there fully, then sad, a grown Stegosaurus kept 40 % of its head in a phone's column for a second; upright,
  with the width, all the way). Where its head sits in
  the box follows that room (a third to 62 % down; the fixed 46 %/58 % left no room below). Measured in its box for 16
  species × baby and grown, through a cheer, a hop and sad: a landscape phone 0.18–0.61 (median 0.39, 17 of 32 at
  40–60 %), a tablet 0.22–0.60 (median 0.38), a 1280 × 800 tablet (the narrowest column) 0.23–0.61 (median 0.40), a
  tablet upright 0.14–0.63 (median 0.35); the head stays at least 97 % in on a phone, 98 % upright and 85 % on a
  sideways tablet, the game's own win sequence included (glance, sad, its face back to him). (Fourth and fifth reviews:
  with room only above, a sad Brachiosaurus's head sank behind the table on an upright tablet, 0–9 % in; a sad
  Diplodocus's head swung out of a phone's column, 4 %; the bonk of a Pachycephalosaurus kept 63–79 %, now 100 %.) The
  smallest faces: a baby raptor (the camera stays 1.05 m from its snout: the near plane; at 0.9 m a baby's cheer came to
  0.42 m) and a grown Stegosaurus or Brachiosaurus in a tablet's short band (about 15 %: the room for a hop and a
  droop). **Who is it's own reactions (#200):** its armour mime, a swish, swung the whole body ±0.38 rad (a grown
  Diplodocus or Stegosaurus kept none of its head in a phone's column, a Parasaurolophus 15–34 %); at the table it swings
  a quarter of that (`TABLE_SWISH`, `a.swishK`; up to 0.3 kept every head in) and its tail sweeps on its own instead (the
  Diplodocus trick's `swish` pose; the tail is mostly under the table's edge in the close-up, so the mime reads from
  "hmpf", the raised brow and the small sway). Its sniff at the dig dipped a long neck's head behind the table (0–77 %
  in for 17 of 24); at the table it dips 0.4 of that (`TABLE_DIP`, `a.dipK`; up to 0.5 kept every head in). Its "found
  it!", a spin, stays whole: a whole turn reads as joy, its head leaves the column for a moment of it and is back by its
  end (measured: 77 % or more in on the frame it ends, 85 % a frame later, for all). The rest the table plays (the
  feelings, the song's, the other mimes) keep 85 % in, except a grown Diplodocus's roar on an upright tablet (81 %: its
  head shake; the meat-eaters' mime and the jigsaw's roar). Node test: `tools/sim/table-frame.test.mjs` (7 friends ×
  three screens, in the box, through a cheer, a hop, sad as the game plays it, the swish and the sniff, and back in it
  after a spin; fails on the framing before, on the full glance, without the tilt, on the whole swish and sniff and on a
  spin that ends turned away). **For the next play test:** does the armour mime still read at the table (if not, another
  gesture for it there)? **And:** does the sad friend still read as sad? Its "no, no" is smaller now (a tilt more
  than a turn); the drooped brows and lids, the crouch, the tail, "aww" and the sigh are as before. And on a phone does
  its shorter glance (about 15° of head turn, was about 30°) still read as looking at his pile?
  An upright phone (the review's 390×844, where the menu's face strip covered part of a face) never shows the table:
  phones show the turn-me picture (#84); only a narrow desktop window can.
- From the review (`pt3/review.md`): a tap that does not move a jigsaw piece is never a mistake, and a tap or a near drop
  puts in the piece the friend walked over (J1: a child who taps but never drags was stuck for good); a drop snaps within
  at least 30 px (J2, part); the 20 s nudge counts only his own turn, not the dinosaur's (T1); a finished picture stays
  under a finger held still (T5); a dinosaur he has just tapped is the one that sits down (T6).
- From the second review (before the push): a finger lifted after the table closed under it is not held for ever (a
  finished jigsaw stayed a minute); the mystery picture lets taps through, so "looking" is found by its place; the dig
  lesson counts only his own strokes; a tap on a resting button reads the stage as it is now, and its wobble ends; any
  tap on the walked jigsaw piece puts it in.
- From the third review (of those fixes): the face framing above (its head left the picture at a cheer); a dig the
  friend opened alone, after nine stuck pawfuls, no longer teaches the lesson (a browser step proves it, with and without
  the guard); a finger lifted off the open table is let go (node test, proven against the code without the listener); a
  resting button's wobble also ends when it is cancelled; asleep in its basket a dinosaur takes its hat off (a hat made
  its picture taller and the basket hid a low head), and no hat difference lands on a sleeper (node test).
- From the fourth and fifth reviews: the framing through sad and a turn (above); a sleeper also takes off a balloon or wings (two or
  three times, and half again, as tall), its glasses and scarf stay (node test); a resting button that stops resting
  drops its wobble. The full suite then found two checks that still described the old framing (the friend's head "high"
  in its column; a jigsaw hole sampled at one point, where the piece's white rim sometimes fell) and a toy race (the
  triceratops walked back in front of the drum before the finger came, #198): fixed in the tests. The hide-and-seek
  steps are flaky on main (two of five runs, different checks: #199); the rework (#190) gets node tests on many seeds.
