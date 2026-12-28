# The games table for single-player and two-player games: a UX proposal (play test 2, sections A and E)

Author: the UX brainstorm agent (toddler touch games). 28 Dec 2026. This is a design proposal only. No project file was
changed. The mock screenshots come from the real game with the page patched in the browser
(`brainstorm/ux/mock.cjs`): they are real pixels, not drawings.

## What the owner said (A, E)
- Single-player games (shadow, fossil, jigsaw, song, spot the difference) look as if he plays against someone: the
  dinosaur's badge and pile sit on one side and his badge (mark) on the other. "That does not feel right."
- "Why do we have to pick a dino for those games?" "Does the player icon need to be there? No purpose."
- The friend at the table "has little purpose except encouragement".
- "I miss the full screen enter and exit button in these sub views."
- Jigsaw: "a little too little room for the pieces on the table".

## How the screen works today (measured, `brainstorm/ux/shot.cjs`)
| | phone 844×390 | tablet 1180×820 | upright 820×1180 |
| --- | --- | --- | --- |
| the dinosaur's column or band | 0–253 (30 %) | 0–401 (34 %, a 4:3-ish screen) | band 0–401 (34 %) |
| its badge and pile (`.gside.it`) | 259–343 (84 wide) | 407–525 (118) | 6–88, from y 431 |
| board | 349–747 × 10–381 (**398 × 371**) | 531–1050 × 21–800 (519 × 779) | 94–726 × 431–1151 |
| his badge and pile (`.gside.me`) | 754–838, from y 74 | 1056–1174, from y 117 | 732–814, from y 431 |
| ✕ | 786–836 × 8–58 | 1084–1164 × 16–96 | 724–804 × 16–96 |
| menu: game pictures | 9 pictures at **74 px** (rows of 6+3) under a faces row of 62 px | 156 px | 156 px |

The layout is the same for every game. In a `turns: false` game both badges stay. His badge shows his mark, which no
single-player game uses. Its badge shows the dinosaur's face beside the board, like an opponent's name on a scoreboard.
Both badges are lit at the end (`_endTogether` adds `won` to both, with confetti from both), which looks like two
players finishing a match. Together the two side columns take **180 px of the phone's 591 px table (30 %)**, and that
room is what the jigsaw is missing.

Today's screenshots: `games-lab/brainstorm/ux/{menu,shadow,jigsaw,song,spotdiff,fossil}-{phone,tablet,upright}.png`.

---

## 1. Two screens: "together" and "against"

### The principle
Show who plays against whom only when someone plays against him. The table chooses its layout from the game's own
flag (`turns`), so a game module never has to.

| | **against** (memory, tic-tac-toe, connect four) | **together** (shadow, fossil, jigsaw, song, spot the difference) |
| --- | --- | --- |
| the friend's 3-D column | 30 % (34 % on 4:3), as now: its face is feedback in a match (owner B: sweat and nerves need a big face) | **22 %** (26 % on 4:3; upright band 26 %): a friend watching beside the table |
| its badge and pile | stay | **gone** |
| his badge (mark) | stays (his pieces carry it) | **gone** |
| board | between the badges | **the whole table** from the column to the ✕ gutter |
| progress (rounds, differences, notes) | the piles | a row of rings at the top of the board (as shadow and spot-the-difference already draw; make it one table helper, see 6) |
| the end | a winner's glow on a badge | confetti from the board and from the friend's column edge. The friend cheers, or dances in song. No badge glows |
| the ✕ gutter on the right | his badge column | the ✕, with the full-screen button under it (see 4) |

Why the column narrows rather than goes away:
- The friend is the hint-giver (it looks and peeks when he is stuck), the audience, and in song the singer and dancer
  (the owner asked it to dance to his tune and to shake its head at a wrong note). A toddler plays *with his pet*.
  Without it the table is a worksheet.
- `_box()` already drives the camera framing (`frame()`), the audience's keep-out area and `_lookAt`, so a narrower
  column costs almost nothing. A picture-in-picture bubble would need a second camera. Rejected.
- The owner's "little purpose" is answered by giving the friend jobs, not by deleting it. That is for the game-design
  agents, but the UX hook is below (6, "the friend shows the way").

A game may ask for the big column (`friend: 'big'` in its module): song, while the friend dances. Default: small.

### Phone 844×390 (landscape only)
Together (mock: `brainstorm/ux/mock-{jigsaw,song,spotdiff}-phone.png`):
```
x 0               186|192 198                                         776 786      836 844
y 0 ┌───────────────┬┬──┬──────────────────────────────────────────────┬──┬─[ ✕ 50 ]──┬┐ 8–58
    │               ││  │ ( o  o  o )  progress row, ≤ 36 px tall      │  │ [ ⛶ 44 ]   ││ 64–108
    │  the friend   ││  │                                              │  │            ││
    │  3-D, 22 %    ││  │   board 198–776 × 10–380  =  578 × 370       │  │   gutter   ││
    │  (head at     ││  │   (today 398 × 371: +45 % area)              │  │   58 px    ││
    │   38 % high)  ││  │                                              │  │            ││
390 └───────────────┴┴──┴──────────────────────────────────────────────┴──┴────────────┴┘
          table edge 6 px                                     pad 10
```
Against: as today, except that the full-screen button sits under the ✕, so his badge starts at y ≈ 120 (today 74).
His pile column shrinks from 306 to about 260 px tall. `_pileStep` already shrinks the step to fit.

### Tablet 1180×820 (landscape)
Together (mock: `mock-{jigsaw,shadow}-tablet.png`):
```
x 0                    260|266 287                                         1063 1084       1164 1180
y 0 ┌─────────────────────┬┬────┬──────────────────────────────────────────────┬──┬─[ ✕ 80 ]─┬─┐ 16–96
    │                     ││    │  progress row                                │  │ [ ⛶ 48 ] │ │ 108–156
    │  the friend 22 %    ││    │                                              │  │          │ │
    │  (26 % = 307 px on  ││    │   board 287–1063 × 21–799  =  776 × 778      │  │  gutter  │ │
    │   a 4:3 1024×768)   ││    │   (today 519 × 779: +50 %)                   │  │  ~117    │ │
820 └─────────────────────┴┴────┴──────────────────────────────────────────────┴──┴──────────┴─┘
```

### Tablet upright 820×1180
The ✕ and the full-screen button are over the 3-D band, so the table needs no gutter (mock: `mock-jigsaw-upright.png`):
```
y 0    ┌───────────────────────────────────────────────┬─[ ✕ 80 ]─┐ x 724–804, y 16–96
       │   the friend's band, 0–307 (26 %, today 34 %) │ [ ⛶ 48 ] │ x 740–788, y 108–156
  307  ├═══════════════════════════════════════════════╧══════════┤ table edge
       │  board 36–791 × 337–1150  =  755 × 814                    │
       │  (today 632 × 720 between the two badges: +35 %)          │
 1180  └───────────────────────────────────────────────────────────┘
```

Changing column width between the menu (30 %) and a together game (22 %) moves the camera. Do the re-frame behind the
same 0.5 s white flash used for switching dinosaurs (`seat()`: `frame()`, `W.cut()`, `.gfade.on`). Recompute the
audience's keep-out box from the new `_box()`.

## 2. Choosing a dinosaur

**Recommendation: no choosing step for anyone. The friend is whoever is at the table. The faces become a small "swap"
strip in the friend's own column, shown on the menu only.**

- Single-player games use whoever is seated: the last partner, else the selected one, else the nearest (`_partner`,
  unchanged). Nothing to pick. The owner's "why do we have to pick" is answered by the strip no longer sitting on top
  of the games, where it read as step 1 of 2.
- Two-player games still let him say who he wants to play against. That choice is real: the opponent's face and its
  feelings are the game. A tap on a face swaps who stands there (the same white flash).
- Where: the bottom of the dinosaur's column, landscape (phone: 3 faces of 64 px with 8 px gaps = 208 px, inside the
  253 px column at y 316–380). On an upright tablet: the band's bottom-left corner. Mock:
  `mock-menu-phone.png`, `mock-menu-upright.png`. The faces sit next to the dinosaur they replace, so the link "this
  one stands here" is spatial and needs no words. Hidden during a game, as now.
- More dinosaurs in the place than fit (2 rows): show the most recent partners first, then the nearest. Never a scroll.
- **Decouple content from the friend.** Today the jigsaw picture, the fossil's first skeleton and the shadow game's
  order follow whoever is at the table, which makes the choice matter for single-player games. Let those games pick
  their own varied content: all his dinosaurs in their outfits, and poses (owner E: "every time a different image").
  Then which friend sits there only changes who cheers.
- Rejected: faces only for two-player games (a two-step menu: game, then who). It adds a step and a choice for the most
  common path. Rejected: no faces at all, the one selected in the park plays. A three-year-old will not discover that.

## 3. The game menu: nine or more pictures, both kinds in one menu

- **One menu, one fixed order, grouped by kind**: the first row holds the "against" games (memory, tic-tac-toe,
  connect four: move connect four up from 8th), the rows below the "together" games, then hide and seek last (it leaves
  the table). A child who cannot read finds a game by its place and its picture. He does not need to know the kind in
  advance: within a second the dinosaur takes a turn or does not. The grouping helps the parent, and the "against"
  pictures already show both marks (his binoculars and its footprints), while together pictures show none. Keep that
  as the rule for new pictures.
- **Fill the table, never wrap below a minimum**: a grid sized to the free area (`mock.cjs` does it in 6 lines):
  | screen | 9 games | 12 games | 16 games |
  | --- | --- | --- | --- |
  | phone, menu area 513 × 370 (faces in the column) | 3 × 3 at **102 px** (today 74) | 4 × 3 at ~108 px | 4 × 4 at ~84 px |
  | tablet, 641 × 779 | 3 × 3 at 188 px (cap 200) | 3 × 4 at ~180 px | 4 × 4 at ~150 px |
  | upright, 761 × 720 | 3 × 3 at 188 px | 4 × 3 at ~176 px | 4 × 4 at ~165 px |
  Minimum 72 px on a phone. Never a scroll, never a second page.
- With the release plan (one game at a time), he sees 1 to 3 pictures for a long while. The same grid makes those big
  (cap 240 px).
- **Only one yellow glow on the menu**: today the current face *and* the "again" game both glow yellow (two "go here"
  signals). The current face gets a plain white ring (the dinosaur standing above it already says who is here). Yellow
  stays only for "again".
- Optional, cheap: give each game's tile its own background colour instead of the same blue. A toddler recognises by
  colour first.

## 4. The full-screen button at the table and in hide and seek

The existing rule (notes/state.md, architecture "The full-screen button and the gear", `hud.js` 108–113): a grey
`.round.tiny.full` (44–48 px, opacity .7) beside the gear, top right in the park. **A tap goes into full screen
(`quick: () => !isFullscreen()`). Leaving needs a hold** until the ring (2.4× the button, filling from the bottom
through the left) is full. A short tap in full screen shows the `hold_hint` tip. It is hidden wherever the ✕ is
(visit, look, table, hide: `#hud[data-mode=…] .full { … hidden }`), and that hiding is the "missing" button.

**Proposal: wherever the ✕ owns the corner and the right edge is free (table, hide and seek), the full-screen button
shows directly under the ✕**, with the same button, icon swap, tap-to-enter and hold-to-exit. CSS only, roughly:
```css
#hud:is([data-mode="table"],[data-mode="hide"]) .full { opacity: .7; visibility: visible; pointer-events: auto; }
#hud:is([data-mode="table"],[data-mode="hide"]) .gear { display: none; }            /* (not just invisible: it held a slot) */
#hud:is([data-mode="table"],[data-mode="hide"]) .top .right { flex-direction: column-reverse; align-items: center; } /* ✕ first, then ⛶ */
```
(Also remove `.full` from the existing hide lists in style.css line 588 and hide.js line 653.)
- Positions: phone ✕ 786–836 × 8–58, ⛶ 789–833 × 64–108; tablet ✕ 1084–1164 × 16–96, ⛶ 1100–1148 × 108–156.
- Why under the ✕ and not left of it as in the park: the table already keeps a right gutter as wide as the ✕, so under
  it costs no board space. Left of it would cut into the board's top-right corner (phone: 736–780), where the
  spot-the-difference picture, jigsaw pieces and progress rings live. In hide and seek it keeps the top edge free for
  hiding spots.
- Toddler safety holds: a child's stray tap can only *enter* full screen (harmless, even wanted). Leaving needs the
  hold. The ✕ keeps its clean-tap rule. The full-screen button is small, grey and not red, so it is not a second ✕.
- Table layout: read the bottom of the full-screen button, not only the ✕ (`xTop` in `layout()` from the union of
  `hud.xBtn` and `hud.fullBtn` rects), so his badge in two-player games starts under it. Where `canFullscreen()` is false
  (iPhone) the button is hidden and nothing else moves.
- **Hide and seek** (owner C: spots at the screen edge must not be under buttons): its keep-out area must include the
  full-screen button's rectangle as well as the ✕ (+16 px).
- Not proposed now: the close-up and binoculars keep their current rule. Their right edge has the rail of tiles under
  the top row, so "under the ✕" would collide with a tile. If the owner wants it there too: left of the ✕ in the top
  row.

## 5. The jigsaw's room for loose pieces

Today (`jigsaw.js arrange()`): the pile gets about the frame's area × 1.15, and `scatter()` jitters pieces in a grid
whose cells are about one piece. So the pieces nearly tile the pile, overlap, and on a phone sit in a 140 px strip
squeezed between the frame and his badge (`jigsaw-phone.png`: 25 pieces in 140 × 371). Knobbed pieces (owner E) are
about 1.4× wider in their box, which would make it much worse.

**Fix (three parts):**
1. **The together layout** (1): the board grows from 398 to 578 px wide on the phone, 519 to 776 on the tablet.
2. **The frame goes in a corner, and the pieces lie in the L-shaped rest of the table, on a grid of cells 1.3 pieces
   wide, one piece per cell, never overlapping at the start.** The frame goes top-left (next to the friend; upright:
   top centre). Choose the biggest frame F (≤ 620 px) for which the free cells, those not touching the frame plus a
   12 px margin, are at least n. Jitter each piece only inside its cell's slack and rotate it ±6°. About 15 lines in
   place of `arrange` + `scatter` (the mock does exactly this).
3. Keep `MIN_PIECE` 44 px (a phone then still plays 5 × 5). With knobs, make the touch area the piece's whole box,
   knobs included (about 1.4p, so about 62 px at 44).

Measured in the mock (the frame and pieces at his level):
| screen | board | pieces | frame | piece | free cells |
| --- | --- | --- | --- | --- | --- |
| phone | 575 × 371 | 5 × 5 | 240 | **48 px** (today 50, overlapping) | 25 / 25 |
| tablet | 777 × 779 | 6 × 6 | 444 | **74 px** | 39 / 36 |
| upright | 755 × 814 | 6 × 6 | 414 | 69 px | 42 / 36 |
Screenshots: `mock-jigsaw-phone.png`, `mock-jigsaw-tablet.png`, `mock-jigsaw-upright.png`. On the phone, 5 × 5 fits
only with the narrower column: at 30 % the same rule gives 4 × 4 (or 1.2-piece cells).

Two small additions that keep the table tidy:
- A loose piece dropped *on the frame* but not near its home slides off to the nearest free cell (a soft "whoosh", no
  failure sound). Wrong pieces then never lie on the frame, covering the faint picture and other slots.
- A loose piece dropped on another loose piece nudges to the nearest free cell, so pieces never stack and hide each
  other.

## 6. Other things on the table that do not fit a toddler

- **His mark changes mid-game** (and the owner's connect-four "mess of icons" bug lives here). For a toddler, his pieces
  changing picture halfway also breaks "these are mine". Proposal: the badge cycles his mark only **before his first
  piece is on the board**. After that a tap makes it bounce and giggle (every tap answers) but keeps the mark. This
  removes the whole class of redraw bugs (`markChanged`).
- **One progress row for all together games**: a table helper (`T.progress(n)`, `T.progressStep()`) drawing the rings
  at the top of the board, the same look and place in every game: shadow rounds, spot-the-difference finds, song notes
  (owner G asks for "how many items, how far along"). Today each game draws its own.
- **The friend shows the way** (the hook for "little purpose"): when the table's nudge fires, little footprints walk
  from the friend's column edge across the table to the hinted thing, then it wiggles. The friend visibly *helps*.
  Without it, a wiggle somewhere looks unrelated to the 3-D dinosaur's peek. It works for every together game through
  `nudge(T)`'s returned element, with no game changes.
- **The together end**: confetti from the board and the friend's column edge, not from two badges. The board's own
  "done" glow (jigsaw frame, fossil skeleton) is the trophy.
- **Targets**: menu pictures on the phone are 74 px today (102 px proposed). Jigsaw pieces of 44 px are below the
  64 px the other games use for taps. Acceptable for a drag with the knob-inclusive hit box, but do not go lower.
- **The column during together games is a target too**: a tap on the friend is a hello (`tapScene`). Keep it. It is
  the one thing to touch that is never wrong.
- Two-player screens keep their badges, but the full-screen button now sits between the ✕ and his badge on the
  right. Check on a 740 × 320 phone (browser bars), where his pile column is shortest: about 190 px.

## Ranked by value / effort

| # | change | value | effort |
| --- | --- | --- | --- |
| 1 | Together games: no badges, no piles, the board takes the table; the end confetti from board and friend | high (the owner's main point) | low: a `solo` class on `.gtable`, one branch in `layout()`, `_endTogether` |
| 2 | Full-screen button under the ✕ at the table and in hide and seek (tap enters, hold leaves); layout and hide spots avoid it | high (asked) | low: CSS plus the union rect in `layout()` and hide's keep-out |
| 3 | Jigsaw: frame in a corner, loose pieces on non-overlapping cells of 1.3p in the L around it; drops on the frame slide off | high | low–medium (~15 + 10 lines in jigsaw.js) |
| 4 | His mark locked after his first piece (bounce instead) | medium (kills a bug class) | low |
| 5 | Narrow friend column (22 % / 26 %) for together games, re-framed behind the white flash; `friend: 'big'` for song | medium (phone jigsaw 5 × 5 needs it) | low–medium (`_box()` by kind, a re-frame on start/end) |
| 6 | Menu: the faces as a swap strip in the friend's column; the games as a grid that fills the table (102 px on a phone) | medium–high | medium |
| 7 | Together games choose their own content (not the friend's species) | medium (also owner E variety) | low per game (game agents) |
| 8 | Menu order grouped: against games first row (connect four up); one yellow glow only | low–medium | trivial |
| 9 | One shared progress-ring row (`T.progress`) | medium | medium |
| 10 | Footprints from the friend to the hint | medium | medium |
| 11 | Per-game tile colours | low | trivial |

1 and 2 are a single short change and answer most of section A. 3 answers E's room. 5 and 6 are the second step.

## Files
- Today: `(scratchpad, not kept) {menu,shadow,jigsaw,song,spotdiff,fossil,park}-{phone,tablet,upright}.png`
- Mock of the proposal (the real game, the page patched in the browser; the full-screen button sits one slot lower in the
  mock because the invisible gear still held a slot, which `display: none` fixes):
  `(scratchpad, not kept) mock-{menu,jigsaw,shadow,song,spotdiff}-{phone,tablet,upright}.png`
- Scripts: `(scratchpad, not kept) shot.cjs` (today),
  `notes/games/pt2/table-ux-mock.cjs` (the proposal, including the jigsaw L-layout
  algorithm and the menu grid, ready to port).
