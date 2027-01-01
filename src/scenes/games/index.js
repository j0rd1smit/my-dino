// The games table's lab games (#157, a LAB: only in a test slot). Every game is a module of its own in this folder, so
// each can be built, tried and dropped alone. The owner plays each one in the lab before anything goes into the real game
// (owner, 28 Dec 2026). Memory and tic-tac-toe (memory.js, ttt.js, #181) are modules of the same kind, but they come with
// the table itself (scenes/table.js imports them: its GAMES, always first in the menu, their records save.games.memory and
// .ttt); the ones listed here load when the table first opens.
//
// Add a game: write src/scenes/games/<id>.js (below), import it here and put it in GAMES (the order is the order of the
// pictures at the table: it never changes), add the file to the offline list (sw.js), and its smoke steps in tools/smoke-games-<id>.mjs
// (export async function steps(ctx); the games section runs every such file).
//
// A game module default-exports:
//   id         its name (as in LAB_GAMES)
//   css        its own styles (a string, put in the page once; prefix every rule with .gtable .g-<id>)
//   turns      true: him and the dinosaur in turn, a winner (result +1 he won, -1 it won, 0 a draw);
//              false: together (he plays, the dinosaur watches, helps and cheers; result +1 when done, never a loser)
//   pic(T)     its picture in the menu: a 192 × 192 canvas (draw it; no words)
//   start(T, rec)   build the board in T.board (DOM) and return the game's state (it becomes T.g). rec: its record in the
//              save (T.rec, a small plain object it keeps itself: its level, …; clean(rec) tidies one from an old save)
//   clean(rec) optional: a tidy record from whatever the save holds (undefined at first)
//   layout(T, w, h)  lay the pieces out in T.board (w × h px, already placed beside the badges); a game with piles (memory)
//              sizes them from here: T.pileSize(cw, n)
//   dinoTurn(T)  turns: the dinosaur moves (T.after(s, fn), T.lookAt(el) for its look); then T.pass() or T.finish()
//   glance(T)  optional (turns): the things it may glance at as its turn starts (the table looks at one of them at random a
//              moment before its move: it weighs them up; memory's cards, tic-tac-toe's free squares)
//   hisTurn(T) optional (turns): his turn starts (memory: a close finish makes it eager)
//   tells(rung) optional (turns): whether its looks give a square away at that rung (the eye flick when it can win, the
//              nervous darts when he can: T.feel); without it they always do. The three against the dinosaur: the lower
//              60 % of their ladder (dino/ladder.js TELL)
//   result(T)  null while it goes on; else the result (see turns). A game against the dinosaur may give the score so far
//              instead (memory): a game he leaves while behind then counts as a loss (endGame's left); such a game also
//   over(T)    says whether it is decided (the ✕ between its last move and its end is a finished game: table _sigEnd)
//   share(T)   optional (turns, which report no progress): how much of the game is behind them, 0–1 (memory's pairs
//              taken): most of it played and then left is a try for a game wish (dino/skill.js triedWish)
//   nudge(T, rung) the table's hint ladder (#192: his turn untouched for 20 s, or stuck), rungs 1 to 3: the element to show
//              (the table makes it glow and wiggle, the friend looks; at 2 peeks; at 3 its footprints walk there), or null
//   help(T)    optional, the ladder's last rung: the friend does the next step with him (true when it did). Without it the
//              ladder stops at rung 3. ladder: n (optional) gives only rungs up to n (the jigsaw: 1; its own ladder does the rest)
//   tick(T, dt)  optional, every frame while it is played
//   how(T)     optional, every frame while it is on the table, its end included: its first-time hand (#196; memory's card,
//              tic-tac-toe's square: the coach's hand on his move while it is his turn, gone when it is not)
//   end(T, r)  optional: something of its own at the end (counting out loud, a song); returns the extra seconds it needs
//   endT(T)    optional (turns): how long its end shows before the menu, its feeling aside (else 3.6 s; memory: longer while
//              his pairs are counted out loud)
//   endGame(rec, r, {left, hold}, T)  optional: its own counts, and a turn game's level by the result (left: he walked away
//              in the middle; hold: the table's level rule says this ending moves nothing, dino/skill.js `ending`; T the
//              table: memory, tic-tac-toe and connect four read the rung the game was played at and his blunders, T.g.rung
//              and T.g.his, for dino/ladder.js `end`). Called once a game, from the table's _level (#181)
//   markChanged(T)  optional: he tapped his badge for another mark; redraw his pieces already on the board (only before his
//              first piece is down: then the mark locks, T.locked; T.placed() locks it at once, pass() at the end of his turn)
//   stop(T)    optional: the game is put away (ended, left, the table closed): remove what it put outside T.board
//              (listeners on the window, …). Prefer T.after to timers of its own: those are dropped by the table.
//   state(T)   a plain object for the tests (T.state.lab)
//   wideFriend optional (turns: false): keep the friend's wide column (a game alone gets a narrower one, the board the room)
//   skill      optional (turns: false): its ladder for the shared level rule (src/dino/skill.js; notes/games/README.md,
//              "His level"): { top, T(rung), E(rung), chance?(rung), stuck?, sweep?, start? }. The table picks the rung
//              before start (T.rung) and moves his record after the end or a leave (save.games.lv[id]). start may be a
//              function of save.games (the first rung from an older record); signs?(T) a game's own signs of random play
//              (names; each counts as one more of skill.js's "two of"); pause(rung) the seconds a step may take before a
//              pause's hint counts (#216); well(sig, T) → { v, ok } its "played well" number and threshold (#214: below it,
//              no star, no growth, never a level up; notes/games/README.md). A surface he smears (the dig's sand) carries
//              data-smear: its touches are play, never counted as taps.
// What the table gives it (T): T.game, T.actor (the dinosaur), T.board, T.mine / T.theirs (the badges with their piles),
// T.rnd(), T.after(s, fn) (dropped when the game ends), T.lookAt(el), T.lookAtHim(), T.point(el, then) (its footprint on it), T.nope(el) (a tap that cannot do
// anything now: it wiggles), T.tap(e, fn) (a tap of his that makes a move, from its pointerdown: fn acts at its lift or
// 90 ms later, never when more fingers land with it: a palm, #193), T.touched() (a drag or a smear that must follow the
// finger at once: the idle clock starts again; false while a palm rests on the table),
// T.turn (0 his, 1 its), T.busy, T.pass() (the other's turn), T.finish() (the end: the feelings, the star, the menu),
// T.myMarkPic() (his mark, a canvas), T.footSvg() (its footprint), T.footUrl() (the same as a picture's address), T.pics(n) (n pictures of dinosaurs, his own first),
// T.dinoPic(sp, seed, stage) (a picture of one), T.rec (its record). A finger moving on the table resets the idle clock
// by itself: a game need not touch T.idle.
// For the games against the dinosaur (#181, memory and tic-tac-toe): T.feel(kind, el, delay) (its feelings during a game:
// table.js feel(); one reaction a move, T.moveNo, which a game with more moves to a turn counts up itself: memory's pair
// is another go), T.next() (whose turn it is now, the game having set T.turn itself), T.sides(turn) (the badges show
// whose turn, without a new one), T.palm() (a palm rests on the table), T.lad.el (what the hint ladder shows now: its
// rungs show the same thing all the way up), T.toPile(who, el) (a thing of the board flies to his (0) or its (1) pile
// beside the board, which grows into a column; the end counts his), T.sign(who, k, big) (a rule's sign on a badge for
// a moment: 'again' a loop arrow, 'swap' two arrows; #234), T.rule(k) (the same, big on the board), T.sayAfter(text,
// still) (a line once the voice is free, dropped when still() is false: after a pair's name).
// His signals (every game; the table measures active time, taps and why he left by itself): T.right() a right step,
// T.wrong() a wrong one (only counted, never shown as failing), T.hint() a hint of its own (the table's ladder counts
// each rung itself), T.stepped() a step made that is not a right one (the dig open: the ladder starts again), T.progress(done, total, { colors?, frac? }) how far (in a game alone it draws the one shared row of rings at the
// top of the board; colors: a colour per filled ring; frac: the game's share done, when the row counts something smaller),
// T.placed() his piece is on the board (his mark locks), T.rung / T.explore (the rung to play, with a skill spec),
// T.solo (no opponent on the screen).
// Rules (CLAUDE.md, notes/games/README.md): no words; big targets; every tap answers; short (a game of a minute or two);
// the dinosaur goes easy and finds his level; its feelings show (the table plays them at the end).

import whois from './whois.js';
import jigsaw from './jigsaw.js';
import song from './song.js';
import spotdiff from './spotdiff.js';
import connect4 from './connect4.js';
import hide from './hide.js';

// (one import per game, in the order of the pictures at the table: roughly the easiest first, as the owner wants them unlocked)
const GAMES = [whois, jigsaw, song, spotdiff, connect4, hide];

export const LAB_GAMES = GAMES.map((m) => m.id);
export const PLUGINS = Object.fromEntries(GAMES.map((m) => [m.id, m]));
for (const m of GAMES) {
  if (!m.css || typeof document === 'undefined' || document.getElementById(`gcss-${m.id}`)) continue;
  const s = document.createElement('style'); s.id = `gcss-${m.id}`; s.textContent = m.css; document.head.append(s);
}
