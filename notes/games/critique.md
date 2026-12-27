# Critique of "Games with the dinosaurs (#157)"

Reviewed against the code on `main` (visit.js, hud.js, game.js, coach.js, learn.js, together.js, wishes.js,
save.js, slot.js, main.js, sw.js, manifest) and the notes. I checked the opponent numbers with a small
simulation (`sim/sim.mjs` and `sim/lever.mjs` next to this file; the child and the dinosaur re-roll their
memory of every seen card each turn, real rules, the child starts half the games). Most important first.

**1. The dinosaur cannot go easy enough, so the adaptive loop fails for an ordinary 3-year-old.** With 3
pairs, memory is mostly luck, and the dinosaur also learns from every card *he* turns up. The design says
"at `s = 0.15` he wins his first game almost surely". In the simulation he wins 27 % of the time if he taps
at random, 49 % if he remembers 30 % of the cards, and 72 % if he remembers 70 %. Even at the floor
(`s = 0.05`, p = 0.235) the weak child wins only 31–54 %. So `s` sinks to the floor and stays there, with
no lever left: over 20 adaptive games the 30 % child wins 49 % and loses about 5 of his first 10. *Why it
matters:* this is "rewarded for the wrong thing" turned upside down. The owner asked for "go easy", and the
first play tests would show mostly losses. *Change:*
- Let p go to 0 (`p = 0.7·s`).
- Give the easy dinosaur a real lever that keeps the rules real. When `s` is low and it guesses an unseen
  card, the game (which knows the faces) has it pick a non-matching card with chance `1 − s`. Every card
  stays where it was dealt. The dinosaur just guesses badly, as a grown-up does.
- Let the loser of the last game start.

With that lever the same three children win 60 %, 78 % and 91 % at `s = 0.15`, and every child can reach
67 % somewhere between 0.05 and 0.9. Put this in `tools/opponent-sim.mjs` and make it pass before any UI
is built.

**2. The pairs rule ratchets up on noise, and quitting games pushes `s` up.** "3 wins of the last 4 → one
more pair" fires about 60 % of the time at the 67 % target. `last` is never reset, so the next game fires it
again. In the simulation the good child is at 5 pairs after 20 games 85 % of the time, and so is the
30 % child 44 % of the time, while he wins under half his games. Separately, a game he leaves "does not
move `s`". A child who drops games he is losing therefore only reports wins, and `s` climbs. *Change:*
- After any change to the number of pairs, clear `last`.
- Add a pair only when he wins at `s ≥ 0.5` (he beat a real opponent). Pairs are length, not difficulty.
- A game left while he was behind counts as a loss for `s`, with no pay and nothing shown.
- Seed `opponent-sim` (fixed seeds, exact expected numbers). A random 60–70 % band in `npm run check`
  would be a flaky gate, which CLAUDE.md treats as a bug.

**3. The lab cannot measure its own deciding question.** Question 9 and the first stop criterion ("opens
the cards by himself", "comes back the next day without being reminded") need the game in the park he
actually opens. The lab lives only in `?slot=…`:
- The manifest's `start_url` is `./`. On Android, "add to home screen" from a slot address installs or
  opens the real park.
- On iOS a home-screen app keeps its storage apart from Safari, so the slot copy is not there.
- The slot is also a **copy**: an egg hatched or a gift opened during the test is missing from his real
  park the next day, which a 3-year-old will notice.

*Change:* say plainly that the lab measures only supervised sessions that a grown-up opens from a link.
Rewrite the stop criteria to what such a session can show (finishes games, turn-taking, reaction to a
loss, opens the cards again within the session). Either drop "next day" or ask the owner for a per-device
switch on the nephew's tablet, which is his call because it puts the lab in the real park. Use one flag
mechanism, not two: `SLOT` plus `labs` from the scenario or the address. Give the owner a way to delete a
test slot afterwards. It shares the origin's localStorage, and a full store drops the real park's photos.

**4. Existing close-up systems would break the game, and they are missing from the plan.**
- **The exit cue.** `coach.js` shows the red ✕ hand after `EXIT_IDLE = 10` s without a touch in a close-up
  with nothing asked. `G.idle` keeps running while the dinosaur plays a streak of pairs (5 s a turn,
  "go again"). So the hand would point him *out* in the middle of the game.
- **Trick learning.** `learn.js` teaches a trick in the close-up whenever no pocket other than play is
  open and `V._busy()` is false. The design folds the pocket during the game, so a learning moment
  (`V.trick(k, {learn: true})`) could take over the dinosaur during its turn.
- **Other buttons.** The camera (a "Cheese!" pose), the album, the binoculars and the door's hand all stay
  live.
- **The idle close.** The 45 s close and the 45 s "sweep" are the same clock and fire in the same frame.

*Change:* add one guard, `G.visit.game` ("the stage is taken"). Check it in the coach exit cue, the close-up
cues, `learn.js`, the camera button and the wish beckoning, and reset `G.idle` on the dinosaur's own moves.
Add `coach.js` and `learn.js` to the file list. Drop the `together.js canStart` change: it already returns
`'mode'` outside the park.

**5. The pay call in the design pays a star every game.** `reward(actor, 'game', 1, 1)` is
`Game.reward(actor, kind, xp, stars)`. It **bypasses** the free-star clock, which lives in
`Actor.reward(kind, xp, coolTime)`. That is a star per 45 s game, faster than the park pays. *Change:* use
`a.reward('game', 1, 60)`, the way catch does (visit.js:531).

**6. Touch rules.**
- *"Only a clean one-finger tap flips a card"* takes the ways-out rule (#137) and applies it to the game's
  main action. A hand resting on a phone held sideways would silently swallow his real taps, and he would
  think the card is broken. Use first-touch-wins on a card and ignore the other touches.
- *The faces column sits right next to the board,* so one stray tap ends a 60 s game with nothing.
  During a game, hide the faces and the rail and keep only the door/✕. That also wins about 120 px for
  bigger cards.
- *The cards picture has no fixed place.* A grown-up with jump, flop and roll already fills a phone's
  pocket (catch + 7 tricks > 6), so the cards land on page 2 behind the box. That is three levels deep,
  with no hand and no twinkle. Fix it as the second picture on page 1, give it the "new" twinkle
  (`fresh`) until it has been played once, and draw it as two square memory tiles (one face up), not
  playing cards.

**7. The spike is too dear for a "maybe it does not fit" question, and the estimate is low.** The costly,
risky part is the 3-D cards on the grass, each flipped by the dinosaur's nose, for 16 species from a baby
to a Brachiosaurus whose head would cross the camera and cover the board. Add the framing in `frame()`,
smoke steps in software WebGL, and this repo's history of tests racing the game: 700–900 lines in 3–4
days is optimistic, and 5–7 is more honest. *Change:* make the spike screen-space cards (DOM or an
overlay) along the bottom. The dinosaur leans and looks towards the card, and it flips on a snout "boop"
beat. That answers every deciding question at about half the cost. Do the nose on the grass only if
memory passes.

**8. Pacing and what he sees.** Keep the dinosaur's turn under 3 s, because a streak of "go again" makes
him wait 10–15 s. Show the dinosaur's two mismatched cards for about 2 s. That is his only chance to learn
where they are, and 1.2 s is short for a 3-year-old. Choose card faces that look clearly different
(colour and outline): at 60–70 px, two long-necks or two crested ones look alike. The design does not say
who starts a game of memory; see point 1.

**9. "Silly misses" read as fake if forgetting is flat.** With a flat p of 0.31, the dinosaur forgets a
card that was flipped a few seconds ago as often as one from the start. Grown-ups will see it play dumb.
*Change:* make recall depend on how recently a card was seen (recent cards more often, old cards fade).
Giggle only on a clear blunder (a card turned up in the last turn), not on every miss. A 3-year-old will
not find it condescending; the giggle makes it a joke he is part of.

**10. Smaller points.**
- The fit argument and the "do not build" criteria are fair. The entry point is the right one (no new
  button, he chooses his opponent, there is already a way out).
- Saves: `games` is an optional field, and `keepUnknown` keeps it in older copies of the game, so it is
  backwards compatible. The flag cannot reach the real park, because `SLOT` is null there and a
  file or link import lands in the real slot, where `labOn` is false.
- The link entry for release should be a list per game, not one `[id, s, n]`.
- The research claim "small children hold their own" is about 5–7-year-olds; drop it.

## Verdict

**Build it with these changes.**
- Must-haves before any UI work: the opponent fix and a seeded simulation (1, 2), the honest play-test
  scope (3), the close-up guard (4) and the pay call (5).
- Build the spike with screen-space cards (7), then decide on the 3-D version after the play tests.
