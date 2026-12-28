# Whose shadow? (#172): the lab's first version (28 Dec 2026)

A game at the games table, only in the lab (`/?try=games`, the fourth picture: a dinosaur over two shadows). Played
**together** (`turns: false`): he plays, the dinosaur at the table watches, helps when he is stuck and cheers; the end
is the table's party for both. Code: `src/scenes/games/shadow.js` (its rounds come from the pure `deal()` in the same
file); test: `tools/smoke-games-shadow.mjs`.

## How it plays
- A round: one dinosaur big, in colour, on a sunny disc; under it 3 (later 4) dark shadows on light cards (the album's
  mystery-card silhouette, `icons.dino(sp, seed, stage, true)`).
- **The right shadow:** it fills in with colour and glows, a chime, the name is said, the dinosaur at the table cheers,
  the other shadows fade, and a little picture of the dinosaur goes into one of the rings above (how many rounds are left,
  without numbers). After 2 s the next round pops in.
- **Another shadow:** it turns round (a half-turn) and shows who it really is, says that one's name, and after 1.5 s turns
  back. No buzzer, nothing lost; the round goes on. Tapped again while it shows, it only wiggles. On his second wrong
  shadow in a round the dinosaur peeks ("hmm").
- **Stuck** (20 s untouched, the table's nudge): the right shadow wiggles and the dinosaur looks at it. 45 s: the table
  puts the game away, as for every game.
- A game is 3 rounds (4 at the top level); his own kinds come first as the dinosaurs to find (with his seed and stage,
  so a baby is found as a baby), then other kinds.

## Difficulty (the record `save.games.shadow = { level, played }`)
| Level | Shadows | Look-alikes among them | Rounds |
| --- | --- | --- | --- |
| 0 | 3 | none (also none between the other two) | 3 |
| 1 | 3 | 1 | 3 |
| 2 | 4 | 1 | 3 |
| 3 | 4 | up to 3 | 4 |

Look-alikes (`LOOK` in shadow.js): the two long necks, the two horned ones, the three duckbills (with Iguanodon), the big
meat-eaters, the small ones, the two armoured ones, Spinosaurus–Allosaurus, Pachycephalosaurus–Iguanodon.
A finished game with at most one wrong shadow: a level up. More wrong shadows than rounds (a child tapping at random makes
about one per round): a level down. A game he walks away from changes nothing.

## Cut / not done
- The "Where is …?" variant of the issue (the voice says a name, he taps the dinosaur) is not built.
- No tutorial hand; nothing new in the voice (only the species names, which exist in both languages).
- The menu picture uses the seated dinosaur and another kind's shadow.

## For the owner's play test
- Is the shadow colour (the album's slate blue on a light card) dark enough to read as a shadow?
- Is 3 rounds the right length, and are the steps up right (does level 2 come too soon)?
- A baby of his own kind next to grown-up shadows: the proportions differ, which may give it away (or help).
- Should a wrong shadow also make the dinosaur do something (now only a peek on the second wrong one)?

## Learned while building
- **`#hud[data-mode="table"] .right > :not(.xbtn)` hides the children of ANY element with the class `right`** inside the
  HUD while the table is open (the rule is meant for the HUD's top-right buttons). The found shadow first used the class
  `right` and its picture vanished. A game's own classes need their own names (`found`, not `right`).
- The menu with four games ran off the table on a 4:3 tablet (four × 22vmin plus gaps is wider than the table). The
  menu is now a size container (`container-type: inline-size`) and the pictures of three or four games are at most 21cqw.
