# Copy the song (#173): the first lab version (28 Dec 2026)

**Status: a lab game, only at the games table in a test slot (`/?try=games`).** Code: `src/scenes/games/song.js`;
smoke steps: `tools/smoke-games-song.mjs` (`GAME=song node tools/smoke-games.mjs`).

## How it plays
- Played *together* (`turns: false`): he copies, the dinosaur at the table listens along and cheers. No loser.
- Four big round stones on the table, in the colours of the park's singing stepping stones (red, yellow, green, blue:
  decor.js `stones`), each with that stone's own note (audio.js `note`, n 0, 2, 3, 4 of the same pentatonic scale).
  On a wide board they lie in a gentle zig-zag row, otherwise 2 × 2: whichever gives the bigger stones (at most 210 px;
  on a phone in landscape about 140 px, on a tablet about 210 px).
- The stones play a tune: each lights up (bigger, a white ring and a glow), sings its note and a little ♪ floats up; the
  dinosaur looks at each stone as it sings (and a note floats over its head at the first).
- Then it is his turn: each tap lights and sings that stone, and the dinosaur looks at it.
  - Right all the way: one of the three dots above the stones turns gold, a twinkle, the dinosaur cheers (or hops), and
    the stones play **the same tune with one note more** (Simon-style: it grows, so he only has to remember the new note).
  - A wrong note: it still sings (it is his note), no buzzer; the dinosaur tilts its head (`peek`), and the stones play
    the same tune again, **35 % slower each replay**. Nothing is lost: same tune, same dots.
  - While the tune plays, a tap on a stone gives only a very soft boop and does nothing.
- **A game is 3 tunes.** When a tune has been played again twice and he misses once more (three tries), the game ends
  kindly anyway: the same party as a finished game (the table's `_endTogether`: confetti from both sides, the dinosaur
  cheers and hops), then a happy run up all four stones.
- Idle on his turn (the table's 20 s): the stone he should tap next glows (pulses a white ring and its colour) and
  wiggles; the dinosaur peeks at it. The table's 45 s sweep puts the game away as for any game.
- A game takes about 30–60 s.

## Difficulty
- His level is the first tune's length: **2 → 5** (`save.games.song = { level, played }`).
- All three tunes copied: level + 1 (so the first tune of the next game is one note longer; the third tune of a game is
  level + 2 notes, up to 7).
- The game ended kindly before even the first tune was copied: level − 1 (never below 2). Ended kindly after one or two
  tunes: the level stays. Leaving in the middle changes nothing.
- A tune never has the same stone twice in a row (easier to follow for a three-year-old; Simon allows it).

## Cut from this first version
- The dinosaur does not dance the long `dance` emote between tunes (4.2 s is too long a wait); it cheers or hops. The
  big party at the end is the table's.
- No tempo or rhythm: every note is the same length (a real rhythm would be a later step).
- Not a park game on his own stepping stones (the issue's other idea): only at the table.

## What to look at in the play test
- Is 2 notes the right start, and 3 tunes a good length for a game? Is the "one more note" growth too fast?
- Is the tune too fast the first time (0.62 s between notes)? Slower replays: noticeable enough?
- Does he understand that it is his turn after the tune (nothing but the stones going quiet and the dinosaur looking at
  him tells him)? A hint hand or the dinosaur's nod might be needed in the tutorial.
- Is a wrong note's "play it again" clear enough without any sound of its own, or does he think nothing happened?
- The ending after three misses: does it feel like a party or like being stopped?
- Colours: four is enough for him? (Two of the park's five stones, orange, are left out: the orange and the red were
  too close side by side.)

## Open questions
- Should the level also come down after two kind endings in a row at the same level (now only when not even the first
  tune was copied)?
- A fifth stone at a higher level?
