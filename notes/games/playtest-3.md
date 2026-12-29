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
- "What I don't like is that the order seems fixed: always 2 shadows first and then 1 dig. This should be random."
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
