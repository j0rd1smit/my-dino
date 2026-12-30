// His level in the games he plays alone (the games lab, play test 2: notes/games/pt2/skill.md). Pure: no DOM, no three.js,
// so tools/skill-sim.mjs plays it against simulated children in node.
//
// Each game keeps a hand-ordered LADDER of rungs (a rung is a whole set of knobs: stones and tune length, pieces and ghost
// picture, …). This only decides which rung: his level is a running average of the level each game says he is at; it
// listens a lot at first and less later (a one-number Kalman filter), a little lower after days away, and a game he
// tapped at random never moves it up. The opponent games (memory, tic-tac-toe, connect four) keep their staircase
// (dino/opponent.js): this is for the "together" games.
//
//   pick(rec, spec, today, rnd) → { rung, explore }   before a game
//   adapt(rec, sig, spec)        → { y, rated, star }  after it (finished, left or swept)
//
// spec (a game's `skill` in games/index.js): { top, T(rung), E(rung), chance?(rung), stuck?, sweep? }: its last rung, the
// expected ACTIVE seconds at a rung, the mistakes allowed at a rung, what a blind tap would hit (for random tapping), the
// seconds without progress before a hint, the seconds untouched before the game is put away.
// sig (the table collects it, table.js _signals): { rung, explore, done, t, err, hints, acts, progress, left, struggle,
// random, noUp? }.

export const DEF = { sd0: 1.2, sdMin: 0.5, sdMax: 1.2, R: 0.7, span: 2.5, upDamp: 0.9, explore: 0.2, drift: 0.04, warm: 0.1, warmMax: 1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => (Number.isFinite(v) ? v : d);

/** A new record (at rung `start`). */
export function fresh(start = 0) { return { lv: start, sd: DEF.sd0, day: null, n: 0, ys: [], ex: false, cap: null, capDay: null, last: null }; }

/** A tidy record from whatever a save holds (an old or broken one starts fresh; a known level keeps it, a little unsure). */
export function clean(raw, start = 0) {
  if (!raw || typeof raw !== 'object') return fresh(start);
  const a = fresh(start);
  a.lv = clamp(num(raw.lv, start), 0, 99);
  a.sd = clamp(num(raw.sd, 0.8), DEF.sdMin, DEF.sdMax);
  a.day = Number.isFinite(raw.day) ? raw.day : null;
  a.n = Math.max(0, Math.floor(num(raw.n, 0)));
  a.ys = Array.isArray(raw.ys) ? raw.ys.filter(Number.isFinite).slice(-5) : [];
  a.ex = !!raw.ex;
  a.cap = Number.isFinite(raw.cap) ? raw.cap : null;
  a.capDay = Number.isFinite(raw.capDay) ? raw.capDay : null;
  a.last = Number.isFinite(raw.last) ? raw.last : null;
  return a;
}

/**
 * The local day number (days since 1970 on his clock): days away move the record. A test page's ?date=YYYY-MM-DD names
 * the day instead (as the holidays read it, src/holidays.js), so days away can be played on a clock the test sets
 * (#184 step 5); read when asked, not when the module loads (node plays many pages in one process).
 */
export function today(now = null) {
  if (now == null) {
    const v = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('date');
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
  a.day = day;
  return a;
}

/** The rung to play: his level, a touch conservative; now and then one up (only when sure and doing well). */
export function pick(a, spec, day, rnd = Math.random) {
  decay(a, day);
  let base = clamp(Math.round(a.lv), 0, spec.top);
  if (a.last != null) base = clamp(base, a.last - 1, a.last + 1); // (never more than one rung from the last game)
  if (a.cap != null) base = Math.min(base, a.cap);
  const y2 = a.ys.slice(-2);
  const can = a.sd <= 0.8 && y2.length === 2 && y2.every((y) => y >= 0.15) && !a.ex && base < spec.top && (a.cap == null || base < a.cap);
  const explore = can && rnd() < DEF.explore;
  a.ex = explore;
  const rung = clamp(a.last != null ? Math.min(base + (explore ? 1 : 0), a.last + 1) : base, 0, spec.top);
  a.last = rung;
  return { rung, explore: rung > base };
}

/** What one game says about his level: y in [-1, 1] (+ too easy, − too hard) and a weight w in [0, 1]. */
export function score(sig, spec) {
  if (!sig.done) {
    // (nothing played yet, or under 10 s of play and not stuck: not interested now, or picked by mistake; bedtime: no
    // information. pt2/skill.md "left early, nothing done", #183. A quick leave while stuck is "too hard", below: else a
    // child who gives up fast on a game too hard for him would never move down, tools/skill-sim.mjs "quits when frustrated")
    if ((sig.acts ?? 0) < 2 || ((sig.active ?? sig.t ?? 0) < 10 && !sig.struggle) || sig.left === 'night') return { y: 0, w: 0 }; // (active: the real seconds, where a game scaled t: who is it's digs)
    if (sig.struggle) return { y: -0.7, w: 1 }; // left while stuck: too hard
    if ((sig.progress ?? 0) >= 0.6) return { y: -0.15, w: 1, tired: true }; // left near the end, not stuck: tired (too long)
    return { y: -0.35, w: 1 };
  }
  const speed = clamp(Math.log2(spec.T(sig.rung) / Math.max(1, sig.t ?? 0)), -1, 1);
  const acc = clamp(1 - (2 * (sig.err ?? 0)) / Math.max(0.5, spec.E(sig.rung)), -1, 1);
  let y = 0.3 * speed + 0.5 * acc - 0.35 * Math.min(2, sig.hints ?? 0);
  if (sig.hints > 0) y = Math.min(y, 0); // (a game he needed help with never moves up)
  if (sig.noUp) y = Math.min(y, 0); // (a game's own reason it cannot move him up: hide and seek found by tapping every spot in turn)
  return { y: clamp(y, -1, 1), w: 1 };
}

/** A game ended (or was left): the record moves. Returns whether it pays a star (not for random tapping, #180). */
export function adapt(a, sig, spec) {
  let { y, w, tired } = score(sig, spec);
  const rated = !sig.random;
  if (sig.random) { y = Math.min(0, y); w *= 0.5; } // (random tapping never levels him up; a half step down: maybe he does not get it)
  let k = ((a.sd * a.sd) / (a.sd * a.sd + DEF.R * DEF.R)) * w;
  const e = sig.rung + DEF.span * y;
  if (e > a.lv) k *= DEF.upDamp; // (up slower than down: too hard costs a toddler more than too easy)
  if (sig.explore && y < 0) k *= 0.5; // (a peek one rung up that went badly costs little)
  a.lv = clamp(a.lv + k * (e - a.lv), 0, spec.top + 0.49);
  if (w) a.sd = Math.max(DEF.sdMin, Math.sqrt(1 - k) * a.sd);
  if (tired) { a.cap = sig.rung; a.capDay = a.day; } // (left tired: not longer than this for three days)
  a.lv = +a.lv.toFixed(3); a.sd = +a.sd.toFixed(3); // (short in the save: review 1 A)
  if (w) a.ys = [...a.ys, +y.toFixed(3)].slice(-5);
  a.n++;
  return { y, rated, star: !!sig.done && rated };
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
 * Was he struggling just before he left (skill.md 2.1)? A hint, three wrong answers, or no right one for 30 s, all within
 * the last 30 s. ev: [{ t, k: 'right' | 'wrong' | 'hint' }], now and start in the same clock (s).
 */
export function struggling(ev, now, start = 0) {
  const recent = ev.filter((e) => now - e.t <= 30);
  if (recent.some((e) => e.k === 'hint')) return true;
  if (recent.filter((e) => e.k === 'wrong').length >= 3) return true;
  const lastRight = ev.filter((e) => e.k === 'right').reduce((m, e) => Math.max(m, e.t), start);
  return now - lastRight >= 30 && ev.some((e) => e.k !== 'nudge'); // (only the idle nudge: he did nothing, not "stuck")
}
