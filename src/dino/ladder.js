// His level in the games against the dinosaur: memory, tic-tac-toe, connect four (#189; design: notes/games/pt3/levels.md
// §2 and §4 step 4, the sketch `finder()` in levels-finder.mjs). Pure: no DOM, no three.js. One level per save (owner,
// answer 4 of levels.md §6: his grandfather plays on his own device).
//
// His level is a rung of the game's ladder (memory-bot.js MEM_RUNGS, ttt-bot.js TTT_RUNGS, c4-bot.js C4_RUNGS), found by
// the staircase the table had before, counted in rungs: his win +½ step, his loss −1 step, a draw nothing, so it settles
// where he wins about two in three. The step starts at 2 rungs, shrinks ×0.6 each time the result turns (a win after a
// loss or the other way round), never below ½, and grows ×1.5 after three wins in a row (he got better; at most 2). A
// clean win (no blunder, with at least one moment where he could have made one; memory: most of the pairs too) climbs one
// rung more while the step is 1 or more, so a grown-up finds his level in a few games.
// A loss after a loss steps one whole rung further down (`down2`): connect four almost never ends in a draw, and memory's
// take-turns rungs never do, so nothing else breaks a run of losses (levels.md §4 step 4; the owner's rule, play test
// 27 Dec 2026: not always winning before he loses sometimes, nor the other way round; numbers in levels.md §8.6).
//
// Which endings count is the table's level rule (dino/skill.js `ending`, scenes/table.js `_level`): `hold` (the friend's
// step won it, called away, the wrong game, bored, tired) moves nothing; a game he left (`left`) moves it only as a loss,
// when he was behind. Every game is counted (won, lost, tied, left) and who starts turns, whatever moved.
//
//   fresh()                              a new record: the floor, a 2-rung step
//   clean(raw, top)                      a tidy record from whatever a save holds (an old { s, … } record starts fresh)
//   rung(rec, top)                       the rung to play
//   end(rec, game, rung, now, { top, down2 })  a game ended; game { r, bl, dec, big, left, hold }
//   ladder(id)                           the same, bound to one game's top and steps (LADDERS); tells(rung): whether its
//                                        looks give its squares away (TELL)
//
// The record (save.games.memory | ttt | connect4): { v: 2, lo: { lv, step, dir, wins }, t, last, streak, won, lost,
// tied, left, childFirst }. lo: his level and the staircase (the sketch's two levels by sitting had a `hi` too: not
// built, one level per save); t: when the last game ended (ms); last: the rung it was played at; streak: his losses in a
// row (games that moved it).

export const STEP0 = 2, STEP_MIN = 0.5, SHRINK = 0.6, REGROW = 1.5;
/**
 * Its tells (notes/games/pt2/emotions.md: nervous, its eyes darting to the square or column he can win with; eager, a
 * flick to its own): on the lower 60 % of its ladder only (memory rungs 0–7, tic-tac-toe 0–5, connect four 0–7; the
 * children's levels); above, the face alone. The help fades as he grows, and the fair fight at the top gives nothing away.
 */
export const TELL = 0.6;
/** Each game's top rung (its ladder's length − 1; tools/sim/ladder.test.mjs checks them against the bots). */
export const TOPS = { memory: 13, ttt: 9, connect4: 12 };
/** Rungs further down for a loss after a loss (a run of losses is short: levels.md §8.6). */
export const DOWN2 = { memory: 1, ttt: 1, connect4: 1 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const int = (x, lo, hi, d) => (isNum(x) ? clamp(Math.round(x), lo, hi) : d);

/** A new record: the floor, a 2-rung step, he starts the first game. */
export function fresh() {
  return { v: 2, lo: { lv: 0, step: STEP0, dir: 0, wins: 0 }, t: null, last: null, streak: 0, won: 0, lost: 0, tied: 0, left: 0, childFirst: true };
}

/**
 * A tidy record from whatever a save holds: odd values (NaN, a string, a list, out of range) become the floor's or are
 * pulled into range; a record from before the ladder (`{ s, step, pairs, … }`, no v 2) starts fresh: today's bot at a
 * given s is far weaker than any rung, so no s maps to a rung of the same strength (levels.md §4 step 4). Its counts and
 * who starts next carry over (they mean the same).
 */
export function clean(raw, top = 99) {
  const m = fresh();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return m;
  for (const k of ['won', 'lost', 'tied', 'left']) m[k] = int(raw[k], 0, 1e6, 0);
  m.childFirst = raw.childFirst !== false;
  const L = raw.lo;
  if (raw.v !== 2 || !L || typeof L !== 'object' || Array.isArray(L)) return m;
  m.lo.lv = isNum(L.lv) ? clamp(L.lv, 0, top) : 0;
  m.lo.step = isNum(L.step) ? clamp(L.step, STEP_MIN, STEP0) : STEP0;
  m.lo.dir = L.dir === 1 || L.dir === -1 ? L.dir : 0;
  m.lo.wins = int(L.wins, 0, 2, 0);
  m.t = isNum(raw.t) ? raw.t : null;
  m.last = int(raw.last, 0, top, null);
  m.streak = int(raw.streak, 0, 99, 0);
  return m;
}

/** The rung to play: his level, rounded. */
export const rung = (rec, top = 99) => (isNum(rec?.lo?.lv) ? clamp(Math.round(rec.lo.lv), 0, top) : 0);

/**
 * A game ended at `rung`: the record moves. game: { r: 1 he won | 0 a draw | −1 it won (the score so far for a game he
 * left), bl: his blunders (a win in one or a needed block missed; memory: a pair face up in the last two turns, or the
 * endgame), dec: the moments he could have made one, big: memory, most of the pairs his (≥ 70 %), left: he walked away
 * before the end, hold: the level rule says this ending moves nothing }. now: the time (ms) for `t`.
 */
export function end(rec, g, rungNo, now = null, { top = 99, down2 = 0 } = {}) {
  const r = Math.sign(+g?.r || 0), L = (rec.lo = { ...rec.lo }); // (a new lo: a copy of the record taken before stays as it was)
  rec.childFirst = !rec.childFirst; // (turn and turn about who starts: owner, "I should sometimes also be able to start")
  rec.t = isNum(now) ? now : rec.t;
  rec.last = rungNo;
  const count = () => { if (r > 0) rec.won++; else if (r < 0) rec.lost++; else rec.tied++; };
  if (g?.hold) { if (g.left) rec.left++; else count(); return rec; } // (held: counted, no step)
  if (g?.left) { rec.left++; if (r >= 0) return rec; } // (left while not behind: no step; behind: a loss)
  count();
  if (r !== 0) {
    if (L.dir && L.dir !== r) L.step = Math.max(STEP_MIN, L.step * SHRINK); // (the result turned: closer to his level)
    L.wins = r > 0 ? L.wins + 1 : 0;
    if (L.wins >= 3) { L.step = Math.min(STEP0, L.step * REGROW); L.wins = 0; } // (three wins in a row: he got better, look again)
    L.dir = r;
  }
  const cleanWin = r > 0 && (g.bl ?? 0) === 0 && (g.dec ?? 0) >= 1 && g.big !== false;
  if (r > 0) { L.lv += L.step / 2 + (cleanWin && L.step >= 1 ? 1 : 0); rec.streak = 0; }
  else if (r < 0) { L.lv -= L.step + (rec.streak >= 1 ? down2 : 0); rec.streak++; }
  else rec.streak = 0;
  L.lv = +clamp(L.lv, 0, top).toFixed(3);
  L.step = +L.step.toFixed(3);
  return rec;
}

/** One game's ladder: its top and steps bound (memory, ttt, connect4). */
export function ladder(id) {
  const top = TOPS[id] ?? 99, down2 = DOWN2[id] ?? 0;
  return { id, top, down2, fresh, clean: (raw) => clean(raw, top), rung: (rec) => rung(rec, top), end: (rec, g, r, now) => end(rec, g, r, now, { top, down2 }), tells: (r) => (+r || 0) < TELL * top };
}
export const LADDERS = Object.fromEntries(Object.keys(TOPS).map((k) => [k, ladder(k)]));
