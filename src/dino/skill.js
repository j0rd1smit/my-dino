// His level in the games he plays alone (the games lab, play test 2: notes/games/pt2/skill.md). Pure: no DOM, no three.js,
// so tools/skill-sim.mjs plays it against simulated children in node.
//
// Each game keeps a hand-ordered LADDER of rungs (a rung is a whole set of knobs: stones and tune length, pieces and ghost
// picture, …). This only decides which rung: his level is a running average of the level each game says he is at; it
// listens a lot at first and less later (a one-number Kalman filter), a little lower after days away, and a game he
// tapped at random never moves it up. The opponent games (memory, tic-tac-toe, connect four) have their ladder
// (dino/ladder.js): this is for the "together" games.
//
//   pick(rec, spec, today, rnd) → { rung, explore }        before a game (a gallop of up to 3 rungs after clean fast games, a
//                                                          free fall after a struggle: #189, notes/games/pt3/levels.md 2.5)
//   ending(sig, spec)            → 'finished' | 'helped' | …  how it ended (#216): the one place every game's cases are decided
//   playedWell(sig, spec, ctx)   → true | false             a star and growth only for a game played well (#214)
//   adapt(rec, sig, spec)        → { y, rated, star, how }  after it (finished, left or swept)
//
// spec (a game's `skill` in games/index.js): { top, max?, T(rung), E(rung), chance?(rung), stuck?, sweep?, pause?(rung),
// well?(sig, ctx), v?, OLD_TO_NEW? }: its last rung (max: the ladder's own, where top is the screen's: the jigsaw), the expected ACTIVE seconds at a rung, the mistakes allowed at a rung, what a blind tap
// would hit (for random tapping), the seconds without progress before a hint (or a function of the rung), the seconds untouched before the game is put
// away, the seconds a step of his may take at a rung without it being a pause (#216), its "played well" number (#214), its
// ladder's version and where an older version's rungs went (#189: clean, remap).
// sig (the table collects it, table.js _sigEnd): { rung, explore, done, t, active, err, hints, acts, progress, left,
// struggle, quit, random, helped?, behind?, noUp?, good?, Eso?, quitBefore?, cut?, failed? } (struggle: struggling(), quit: gaveUp(), on his
// events; Eso: a game's own expected mistakes so far, mistakes(); quitBefore: quitAt()).
import { pageParams } from '../engine/params.js';

export const DEF = { sd0: 1.2, sdMin: 0.5, sdMax: 1.2, R: 0.7, span: 2.5, upDamp: 0.9, explore: 0.2, drift: 0.04, warm: 0.1, warmMax: 1 };
// The longer ladders (#189, notes/games/pt3/levels.md 2.5): a grown-up crawled up one rung a game, and once sure (sd at its
// minimum) the level moved less than a rung a game even when every game was too easy. So:
//   a gallop: after a clean fast game (its y at least CLEAN) the next game may be up to 2 rungs above the last, after two in
//     a row 3 (GALLOP); never more;
//   unsure again: two such games in a row set sd back to sd0, so the level listens to the next games;
//   a free fall: after a game that ended "struggled" or with two hints (FALL_HINTS) the next may drop as far as the level says.
// A game that says nothing (the wrong game, called away) leaves the run and the fall as they were; any other game ends a run.
export const CLEAN = 0.6, GALLOP = [1, 2, 3], FALL_HINTS = 2;
/** How far above the last game the next may go, after `run` clean fast games in a row. */
export const upTo = (run) => GALLOP[Math.max(0, Math.min(GALLOP.length - 1, run | 0))];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => (Number.isFinite(v) ? v : d);

/** A new record (at rung `start`). */
export function fresh(start = 0) { return { lv: start, sd: DEF.sd0, day: null, n: 0, ys: [], ex: false, cap: null, capDay: null, last: null, quit: null, run: 0, fall: false }; }

/**
 * Where a level of an older ladder lands on the next one (#189, notes/games/pt3/levels.md 4 step 6): map[r] is the new rung
 * of old rung r. A level plays the rung it rounds to, so it lands as far from that rung's new place as it was from the
 * old one (3.4 with old 3 → new 6: 6.4; 3.6 with old 4 → new 9: 8.6): he plays exactly the game he played before, never
 * one of the new rungs above it (a level spread evenly between two new places did: the review of step 6, A2); past the
 * old top, as far past the old top's new place. No map: the level as it is.
 */
export function remap(x, map) {
  if (!Array.isArray(map) || !map.length || !Number.isFinite(x)) return x;
  const n = map.length - 1, v = Math.max(0, x), i = Math.min(n, Math.round(v));
  return map[i] + (v - i);
}

/**
 * A tidy record from whatever a save holds (an old or broken one starts fresh; a known level keeps it, a little unsure).
 * spec (the game's): a ladder that grew (#189) names its version `v` and, for each older version, where its rungs went in
 * the next one (OLD_TO_NEW[v]: a list, old rung → new rung). A record carries the version it was made on (none: 1); one
 * from an older ladder walks up through the tables, its level, last rung, cap and quit rung alike, so a known level keeps
 * its difficulty; a missing table stops the walk there, the record keeping the version it reached (not this one: a copy
 * that has the table maps it later; tools/save-compat.mjs checks every game's spec has them all). An older record never
 * played (n 0: made when a game opened, he left at once) at its floor starts fresh at `start` instead, so he sees the new
 * floor (the review of #194; one with no count, as a transfer link makes it, is mapped). start: the first rung of a new
 * record, on the game's ladder as it is now.
 */
export function clean(raw, start = 0, spec = null) {
  const to = Number.isInteger(spec?.v) && spec.v > 1 ? spec.v : null;
  if (!raw || typeof raw !== 'object') { const f = fresh(start); if (to) f.v = to; return f; }
  const a = fresh(start);
  const known = Number.isFinite(raw.lv); // (none or broken: `start`, a rung of this ladder already, never mapped again: the review of step 6, B5)
  a.lv = clamp(num(raw.lv, start), 0, 99);
  a.sd = clamp(num(raw.sd, 0.8), DEF.sdMin, DEF.sdMax);
  a.day = Number.isFinite(raw.day) ? raw.day : null;
  a.n = Math.max(0, Math.floor(num(raw.n, 0)));
  a.ys = Array.isArray(raw.ys) ? raw.ys.filter(Number.isFinite).slice(-5) : [];
  a.ex = !!raw.ex;
  a.cap = Number.isFinite(raw.cap) ? raw.cap : null;
  a.capDay = Number.isFinite(raw.capDay) ? raw.capDay : null;
  a.last = Number.isFinite(raw.last) ? raw.last : null;
  a.quit = Number.isInteger(raw.quit) && raw.quit >= 0 ? raw.quit : null; // (the rung of his last game of this kind when it ended with the quit sign today: quitAt; anything else, none)
  a.run = Number.isFinite(raw.run) ? clamp(Math.floor(raw.run), 0, 99) : 0; // (clean fast games in a row: the gallop)
  a.fall = raw.fall === true; // (the last game that said something was a struggle: the next may drop freely)
  const from = Number.isInteger(raw.v) && raw.v >= 1 ? raw.v : 1;
  if (to && from < to && raw.n === 0 && a.lv < 0.5) { const f = fresh(start); f.v = to; return f; } // (never played, at the old floor: the new floor, or where `start` says)
  let at = from;
  if (to && from < to) {
    for (; at < to; at++) {
      const map = spec.OLD_TO_NEW?.[at];
      if (!Array.isArray(map) || !map.length) break; // (no table for it: left on the version it reached, review of #189 step 5)
      // (the rung the older ladder's pick would deal next, without the explore: his level within a rung of his last game,
      // or 1–3 above after clean fast games, the free fall, the cap; its new place is his first game here. His last rung
      // is set so this ladder's pick deals exactly that, not his level and last rung mapped each on its own: an explore
      // that went so-so (3.4 after rung 4) dealt new 8 where old 3 went to 6, the review of the step 6 fixes, 3. Only
      // until his first game here, which sets it again; so it may be below 0)
      let d = null;
      // (not the cap: it may have run out by today, which clean does not know; the new pick applies it, mapped, while it holds)
      if (known && a.last != null) d = clamp(clamp(Math.round(a.lv), a.fall ? 0 : a.last - 1, a.last + upTo(a.run)), 0, map.length - 1);
      if (known) a.lv = clamp(+remap(a.lv, map).toFixed(3), 0, 99);
      for (const k of ['cap', 'quit']) if (a[k] != null) a[k] = Math.round(remap(a[k], map));
      if (a.last != null && d == null) a.last = Math.round(remap(a.last, map));
      else if (a.last != null) { const m = Math.round(remap(d, map)), r = Math.round(a.lv); a.last = r > m ? m - upTo(a.run) : r < m && !a.fall ? m + 1 : m; }
    }
  }
  if (at > 1) a.v = at; // (the version it is on now: this ladder's, the one it reached, or a newer copy's, kept as it is)
  return a;
}

/**
 * The local day number (days since 1970 on his clock): days away move the record. A test page's ?date=YYYY-MM-DD names
 * the day instead (as the holidays read it, src/holidays.js), so days away can be played on a clock the test sets
 * (#184 step 5); read when asked, not when the module loads (node plays many pages in one process).
 */
export function today(now = null) {
  if (now == null) {
    const v = pageParams().get('date');
    const m = v && /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
    now = m ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() : Date.now();
  }
  return Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000);
}

/** Days away: less sure (sd grows) and a little easier to start (a warm-up), once per new day. */
export function decay(a, day) {
  if (a.day != null && day > a.day) {
    const d = day - a.day;
    a.sd = Math.min(DEF.sdMax, Math.sqrt(a.sd * a.sd + DEF.drift * d));
    a.lv = Math.max(0, a.lv - Math.min(DEF.warmMax, DEF.warm * d));
  }
  // a "too long" cap is forgotten three days after it was set, played in between or not (review 1 B: a child playing
  // every day kept it for ever); a cap from before capDay existed goes at the first new day
  if (a.cap != null && (a.capDay == null ? a.day != null && day > a.day : day - a.capDay >= 3 || day < a.capDay)) { a.cap = null; a.capDay = null; } // (day < capDay: a clock put back)
  if (day !== a.day) a.quit = null; // (the back-to-back rule is for one sitting: a new day starts without it, #216)
  a.day = day;
  return a;
}

/**
 * The rung to play: his level, a touch conservative; now and then one up (only when sure and doing well). Never more than
 * one rung above the last game, or 2 and 3 after one and two clean fast games in a row (the gallop); never more than one
 * below, unless the last game was a struggle (the free fall: as far down as his level says).
 */
export function pick(a, spec, day, rnd = Math.random) {
  decay(a, day);
  const up = upTo(a.run), max = spec.max ?? spec.top, top = Math.min(max, spec.top);
  let base = clamp(Math.round(a.lv), 0, max);
  if (a.last != null) base = clamp(base, a.fall ? 0 : a.last - 1, a.last + up);
  if (a.cap != null) base = Math.min(base, a.cap);
  const y2 = a.ys.slice(-2);
  const can = a.sd <= 0.8 && y2.length === 2 && y2.every((y) => y >= 0.15) && !a.ex && base < top && (a.cap == null || base < a.cap);
  const explore = can && rnd() < DEF.explore;
  a.ex = explore;
  const rung = clamp(a.last != null ? Math.min(base + (explore ? 1 : 0), a.last + up) : base, 0, max);
  // (a screen smaller than his rung (the jigsaw's board, spec.top below the ladder's own spec.max) deals the most it
  // plays; his last rung stays the one his level gave, so the next game on a bigger board is his again, not a crawl up
  // from the small one: the review of step 6, A1)
  a.last = rung;
  const dealt = Math.min(rung, top);
  return { rung: dealt, explore: dealt > base, cut: dealt < rung };
}

// How a game ended (#216, #211; pt2/skill.md 2.5). Guesses, with their reasons there (the owner: "just make a reasonable guess"):
export const QUICK = 10; // s of active play: left sooner, it was the wrong game (picked by mistake, not now)
export const LONG = 30; // s of active play (and at least half the game's expected time): a long try
export const QUIT = 10; // s: left this soon after a wrong answer, none right since: he gave up on it (gaveUp; tooHard says when it counts)
export const TIRED = 0.6; // done this share or more, not stuck: tired (the game is long for him), not too hard
export const PAUSE_X = 2; // a hint for a pause (the idle nudge) counts once the pause is this many times the game's own; who is it's act-out comes then (#219)

/**
 * How the game ended, decided once for every game (the games alone here, in adapt; the turn games in the table's _level):
 *   'finished'   played to the end: his level moves on how it went
 *   'helped'     finished, but the friend did a step with him (the hint ladder's last rung, #192): never up (#211 1c);
 *                'struggled' when he was stuck before its step (tooHard then: sig.helpStruggled) or at the end (owner, #219 1b)
 *   'away'       called away: put away untouched (the sweep) or the night came: no change
 *   'struggled'  stuck when he left (a hint, three wrong, no step for 30 s: struggling()), or gave up on a mistake while
 *                not doing well (gaveUp, tooHard), or a long try with hints and little done, or a turn game left while
 *                behind: a step down, also with fewer than two steps (a turn game's staircase moves on its result: a
 *                loss when he was behind, nothing when not, ladder.js end)
 *   'wrong'      the wrong game: left within QUICK s or before his second step: no change (a turn game: QUICK s of the
 *                game's time, sig.span, the dinosaur's turns too; his own turns alone are seconds, #216's review D3)
 *   'tired'      left near the end, not stuck: no change, but not longer for three days (the cap)
 *   'bored'      played a while, not stuck, left: no change (it was not too hard)
 */
export function ending(sig, spec = {}) {
  if (sig.left === 'sweep' || sig.left === 'night') return 'away';
  // (the friend's step: never up; stuck before it, or still stuck when it finished the game, a step down: #219 1b)
  // (a game that ended by itself without him doing it, sig.failed: the song's kind end after three misses of a tune, too
  // hard; as "finished" its quick wrong taps earned the speed bonus and held him on that rung all day: the review of step 6, B1)
  if (sig.done && sig.failed) return 'struggled';
  if (sig.done) return !sig.helped ? 'finished' : sig.helpStruggled || tooHard(sig, spec) ? 'struggled' : 'helped';
  const acts = sig.acts ?? 0, prog = sig.progress ?? 0;
  if (tooHard(sig, spec)) return 'struggled';
  if (acts < 2 || playT(sig) < QUICK) return 'wrong';
  if (sig.behind) return 'struggled'; // (a turn game left while it was ahead: a child who drops the games he is losing would only report wins)
  return prog >= TIRED ? 'tired' : 'bored';
}

/**
 * The quit sign of a game: he left it (the ✕: a game that ended by itself, its last answer wrong, is no giving up: the
 * song's kind end, hide and seek's last pop-up or its five-minute cap, the friend's last step), right after a mistake
 * (sig.quit: gaveUp), past the wrong game's QUICK s.
 */
export const quitSign = (sig) => !sig.done && sig.left === 'x' && !!sig.quit && playT(sig) >= QUICK;

/** The seconds he played a game: a turn game's whole span (the friend's turns too, D3), else the time he was active. */
export const playT = (sig) => (sig.turns ? sig.span ?? sig.active ?? sig.t ?? 0 : sig.active ?? sig.t ?? 0);

/**
 * More mistakes so far than the game allows for how far he got (#216: not doing well)? The level rule's own model: the
 * mistakes allowed at the rung (spec.E) for the steps done and the one he is on (sig.unit: the share one step adds,
 * E × min(1, progress + unit)), or a game's own expected mistakes so far (sig.Eso: hide and seek's empty covers for the
 * hiders found and the one he seeks). E is the score's worst-accuracy line, lenient on purpose: one game should not
 * move down a child who is merely average (E / 2 is the neutral point; the review of 858cfa6). Counting only the steps
 * done, one slip right after his first right step was "too hard" in who is it and the jigsaw at every rung (the same review).
 */
export function mistakes(sig, spec = {}) {
  const so = Number.isFinite(sig.Eso) ? sig.Eso : (spec?.E ? spec.E(sig.rung) : 0) * Math.min(1, (sig.progress ?? 0) + (sig.unit ?? 0));
  return (sig.err ?? 0) > so + 1e-6; // (1e-6: the song's thirds, 3 × 1/3)
}

/** Did his last game of this kind, today, at this rung end with the quit sign (rec.quit, set by adapt)? The back-to-back rule. */
export const quitAt = (a, rung) => a?.quit != null && a.quit === rung;

/**
 * Would leaving now say "too hard" (#216)? Stuck (struggling()) after two steps or a long try; or gave up on a mistake
 * (quitSign) after two steps while not doing well (more mistakes than the game allows for how far he got: mistakes()),
 * or for the second game of this kind in a row, today, at this rung (sig.quitBefore: quitAt); or a long try with a hint
 * and little done. Also asked at the friend's step (#219 1b: a game it helped finish can still move him down; no quit
 * there: it is no leave).
 */
export function tooHard(sig, spec = {}) {
  const active = sig.active ?? sig.t ?? 0, acts = sig.acts ?? 0, prog = sig.progress ?? 0; // (active: the real seconds, where a game scaled t: who is it's digs)
  const long = active >= Math.max(LONG, 0.5 * (spec?.T ? spec.T(sig.rung) : 0));
  // (gave up on a mistake: the quitter, who would never move down, the tests' review of #216, B. Not in the first QUICK s,
  // the owner's wrong game (#216); for a child doing well whose last tap missed only when his last game of this kind
  // ended so too: one slip is tired, a pattern is too hard (the focused review of e04a133; the coordinator's decision:
  // without it the quitter stayed at a rung he quits, tools/skill-sim.mjs criterion 5). "Doing well" is the game's own
  // expected mistakes since the review of 537a271: under 60 % done caught any song before its third tune, and as many
  // misses as finds is ordinary play in hide and seek)
  const quit = quitSign(sig) && (mistakes(sig, spec) || !!sig.quitBefore);
  // (a quick leave while stuck is "too hard": else a child who gives up fast on a game too hard for him would never move
  // down, tools/skill-sim.mjs "quits when frustrated", #183)
  if ((sig.struggle || quit) && (acts >= 2 || long)) return true;
  return (sig.hints ?? 0) >= 1 && long && prog < 0.5; // (minutes with the hints and one piece placed: #216)
}

/**
 * Did he give up on a mistake (skill.md 2.1)? His last answer was wrong, at most QUIT s ago, none right since (one who
 * mis-tapped and played on made a right step since). Only a sign: tooHard says when it counts. ev, now: as struggling().
 */
export function gaveUp(ev, now) {
  let w = ev.length - 1; while (w >= 0 && ev[w].k !== 'right' && ev[w].k !== 'step' && ev[w].k !== 'wrong') w--;
  return w >= 0 && ev[w].k === 'wrong' && now - ev[w].t <= QUIT;
}

/** Does a pause of `waited` s on his turn make a pause's hint count (#216)? Only when clearly longer than the game's own. */
export const pauseCounts = (waited, spec, rung) => waited > PAUSE_X * (spec?.pause?.(rung) ?? 0);

/** His own steps in a game: his right and wrong ones, his moves, and the song's wrong tries at a tune (not in `acts`). */
export const ownSteps = (sig) => (sig.acts ?? 0) + (sig.tries ?? 0);
/** His own steps that got somewhere: the right ones, or a turn game's moves (each one his go, right or not). */
export const goodSteps = (sig) => (sig.turns ? sig.acts ?? 0 : sig.right ?? 0);

/**
 * A game wish (#217) asks him to play that game, and a reasonable try does it (the owner, #239: "If he at least reasonably
 * tried he gets a star"), played well or not, never tapped at random:
 * - the game finished with two steps of his own;
 * - the song's kind end (three misses of a tune end it): two steps and a tune copied (its progress), or LONG s of the
 *   game (its tunes played to him again and again: a first-timer who gets none right); three stones mashed in about ten
 *   seconds are no try, also with a right note by luck (one stone in three: the review of c1e4a60; the song ignores the
 *   tapping-along signs, so its random check cannot see a mash; a flat QUICK s bar dropped a child who copied two tunes
 *   instead: the reviews of 8fda496 and da5910b);
 * - finished with the friend's steps: a step of his own that got somewhere (`goodSteps`: a right one, or a turn game's
 *   move) and QUICK s of play (one find of two in spot the difference with the friend's help is a try, as it is played
 *   well, #214 decision 4; one wrong tap and the friend's steps for the rest is none; the friend's steps alone finished
 *   memory and who is it for a child who touched nothing: 53d4cef's review);
 * - hide and seek's five minutes run out, with two steps (finds or covers) and QUICK s;
 * - most of the game played (TIRED: `share`, a turn game's own measure of it, else its progress), with two steps and QUICK
 *   s, then the ✕: 'tired', the level rule's long try.
 * Anything else is no try (left early, walked away, mashed through, or the pops or the friend's steps alone): the wish goes
 * with no star ("maybe he does not like the game"). Table._payEnd, HideSeek._end.
 */
export function triedWish(sig) {
  if (!sig || sig.random) return false;
  const own = ownSteps(sig), some = own >= 2 && playT(sig) >= QUICK;
  if (sig.done && sig.helped) return goodSteps(sig) >= 1 && playT(sig) >= QUICK;
  if (sig.done && sig.failed) return own >= 2 && ((sig.progress ?? 0) > 0 || (sig.span ?? playT(sig)) >= LONG);
  if (sig.done) return own >= 2;
  return some && (sig.left === 'long' || (sig.left === 'x' && (sig.share ?? sig.progress ?? 0) >= TIRED));
}

/**
 * Played well (#214): finished, not tapped at random, and the game's own number past its threshold (spec.well(sig, ctx)
 * → { v, ok }; a game without one: finished and not random). Sets sig.well (the number) and sig.good. Below it the party
 * still plays, but no star, no growth, and his level never moves up.
 */
export function playedWell(sig, spec, ctx = null) {
  const W = sig.done ? spec?.well?.(sig, ctx) : null;
  if (W) sig.well = Number.isFinite(W.v) ? +W.v.toFixed(2) : W.v;
  // (and a game the friend's steps finished with no step of his that got somewhere: he did not play it, the review of
  // 53d4cef; one right step of his counts, as the friend may help finish a game, #214 decision 4: the reviews of 8fda496
  // and da5910b)
  sig.good = !!sig.done && !sig.random && !(sig.helped && goodSteps({ turns: sig.turns, acts: sig.acts ?? 1, right: sig.right ?? 1 }) < 1) && (!W || !!W.ok);
  return sig.good;
}

/** What one game says about his level: y in [-1, 1] (+ too easy, − too hard) and a weight w in [0, 1]. */
export function score(sig, spec) {
  const how = ending(sig, spec);
  if (how === 'struggled') return { y: -0.7, w: 1, how }; // (too hard)
  if (how === 'tired') return { y: 0, w: 0, tired: true, how };
  if (how !== 'finished') return { y: 0, w: 0, how }; // (the wrong game, bored, called away, the friend's step: nothing)
  const speed = clamp(Math.log2(spec.T(sig.rung) / Math.max(1, sig.t ?? 0)), -1, 1);
  const acc = clamp(1 - (2 * (sig.err ?? 0)) / Math.max(0.5, spec.E(sig.rung)), -1, 1);
  let y = 0.3 * speed + 0.5 * acc - 0.35 * Math.min(2, sig.hints ?? 0);
  if (sig.hints > 0) y = Math.min(y, 0); // (a game he needed help with never moves up)
  if (sig.noUp) y = Math.min(y, 0); // (a game's own reason it cannot move him up: hide and seek found by tapping every spot in turn)
  return { y: clamp(y, -1, 1), w: 1, how };
}

/** A game ended (or was left): the record moves. Returns whether it pays a star (played well: not random, #180, #214). */
export function adapt(a, sig, spec) {
  if (sig.quitBefore === undefined) sig.quitBefore = quitAt(a, sig.rung); // (the table sets it before its own ending())
  let { y, w, tired, how } = score(sig, spec);
  // (the quit sign of this game, with its rung, for the next one (tooHard); the wrong game, a game he was called away
  // from and one tapped at random say nothing, so they leave it as it was; any other game without the sign clears it)
  if (how !== 'wrong' && how !== 'away' && !sig.random) a.quit = quitSign(sig) ? sig.rung : null;
  const rated = !sig.random;
  if (sig.random) { y = Math.min(0, y); w *= 0.5; } // (random tapping never levels him up; a half step down: maybe he does not get it)
  if (sig.good === false) y = Math.min(0, y); // (a game not played well never moves him up, #214)
  let k = ((a.sd * a.sd) / (a.sd * a.sd + DEF.R * DEF.R)) * w;
  let e = sig.rung + DEF.span * y;
  // (a game that may not move him up does not, also at a rung above his level, an explore: there y = 0 still pulls
  // towards the rung; the review of #214, B3)
  if ((sig.random || sig.good === false || (sig.hints ?? 0) > 0 || sig.noUp || sig.helped) && e > a.lv) e = a.lv;
  if (e > a.lv) k *= DEF.upDamp; // (up slower than down: too hard costs a toddler more than too easy)
  if (sig.explore && y < 0) k *= 0.5; // (a peek one rung up that went badly costs little)
  // (a game the screen made smaller than his rung (sig.cut: the jigsaw on a phone, turned or with the address bar in):
  // one that went well says nothing of his level above it, so it never moves him down; one that went badly moves him
  // down from his level as far as it went badly, not towards the small rung (a game a little slow there took a level of
  // 10.2 to 8 or 5.5: the third review, 1); and the record is clamped by the ladder's own top, not the screen's: a turned
  // phone wiped a rung-10 level to 4.49 for good, the review of step 6, A1. Nor does it set a cap (tired of a small
  // puzzle; a cap at its rung dealt that small one on a big board for three days and dragged the level down), nor move
  // the gallop, his sureness or his last scores: a trivially clean small game would arm the gallop and make the next
  // full game count three times as much (the review of the step 6 fixes, 1, 2, 4)
  const cut = !!sig.cut;
  if (cut && e < a.lv) e = y >= 0 ? a.lv : Math.max(e, a.lv + DEF.span * y);
  a.lv = clamp(a.lv + k * (e - a.lv), 0, (spec.max ?? spec.top) + 0.49);
  if (w && !cut) a.sd = Math.max(DEF.sdMin, Math.sqrt(1 - k) * a.sd);
  if (tired && !cut) { a.cap = sig.rung; a.capDay = a.day; } // (left tired: not longer than this for three days)
  // (the gallop and the free fall, for the next pick; a game that says nothing leaves them. Two clean fast games in a row:
  // he is better than we thought, so the level listens again)
  if (how !== 'wrong' && how !== 'away') {
    if (!cut) a.run = y >= CLEAN ? a.run + 1 : 0; // (y: never above 0 for a random game, one not played well, with a hint or noUp)
    a.fall = how === 'struggled' || (sig.hints ?? 0) >= FALL_HINTS;
    if (a.run >= 2 && !cut) a.sd = Math.max(a.sd, DEF.sd0);
  }
  a.lv = +a.lv.toFixed(3); a.sd = +a.sd.toFixed(3); // (short in the save: review 1 A)
  if (w && !cut) a.ys = [...a.ys, +y.toFixed(3)].slice(-5);
  a.n++;
  return { y, rated, how, star: !!sig.done && rated && sig.good !== false };
}

/**
 * Random tapping (#180, skill.md 2.2): at least two of
 *   1. more than 3 taps a second over some 3 s of his turn;
 *   2. right ÷ (right + wrong) ≤ chance + 0.15 over at least 6 answers;
 *   3. at least 4 taps while it was not his turn;
 *   4. the median time from "his turn" to his tap under 0.6 s (at least 3 of them).
 * taps: [{ t (s), ready (his turn) }], reacts: [s], chance: what a blind tap would hit (null: unknown, rule 2 is off).
 * A palm is filtered before (it never counts as taps). Returns { random, why: [the rules that held] }.
 */
export function randomTapping({ taps = [], right = 0, wrong = 0, chance = null, reacts = [] } = {}) {
  const why = [];
  const mine = taps.filter((x) => x.ready).map((x) => x.t).sort((p, q) => p - q);
  for (let i = 0, j = 0; i < mine.length; i++) { while (mine[i] - mine[j] > 3) j++; if (i - j + 1 > 9) { why.push('rate'); break; } }
  const n = right + wrong;
  if (chance != null && n >= 6 && right / n <= chance + 0.15) why.push('chance');
  if (taps.filter((x) => !x.ready).length >= 4) why.push('early');
  if (reacts.length >= 3) { const s = [...reacts].sort((p, q) => p - q); if (s[Math.floor(s.length / 2)] < 0.6) why.push('fast'); }
  return { random: why.length >= 2, why };
}

/**
 * Was he struggling just before he left (skill.md 2.1)? A hint with no right step after it, three wrong answers, or no
 * right one for 30 s, all within the last 30 s. per: the wrong answers a game expects for one right step (hide and
 * seek's empty covers a hider, where a search is wrong covers): then the wrong ones since his last right step, in the
 * 30 s, three or more beyond per (a burst after a find; the review of 858cfa6: crediting every find in the 30 s made it
 * need 7 to 11 empty covers, so it practically never came). ev: [{ t, k: 'right' | 'step' | 'wrong' | 'hint' | 'nudge' }], now and start in the
 * same clock (s). A 'nudge' (a pause's hint) is here only when it counted: his pause was clearly longer than a step takes
 * and he came back, or his next step took it (#216): a sign of struggling like any hint. One he played on from (a right
 * step after it) is not: active time stops in a long pause, so an early look stayed "recent" (the review of #216, B5).
 */
export function struggling(ev, now, start = 0, per = 0) {
  const ok = (e) => e.k === 'right' || e.k === 'step'; // ('step': his move in a turn game, the table's placed())
  const recent = ev.filter((e) => now - e.t <= 30);
  let last = ev.length - 1; while (last >= 0 && !ok(ev[last])) last--;
  if (ev.some((e, i) => i > last && now - e.t <= 30 && (e.k === 'hint' || e.k === 'nudge'))) return true;
  const wrong = per > 0 ? ev.filter((e, i) => i > last && now - e.t <= 30 && e.k === 'wrong').length : recent.filter((e) => e.k === 'wrong').length;
  if (wrong >= 3 + per) return true;
  const lastRight = ev.filter(ok).reduce((m, e) => Math.max(m, e.t), start);
  return now - lastRight >= 30 && ev.some((e) => e.k !== 'nudge'); // (only the idle nudge: he did nothing, not "stuck")
}
