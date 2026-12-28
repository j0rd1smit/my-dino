// A sketch of the shared level finder (design proposal, not project code). Pure: no DOM, no three.js.
// rec: { lv, sd, day, n, ys, ex, cap }   lv: his level in rungs (a float); sd: how unsure we are (rungs).
export const DEF = { sd0: 1.2, sdMin: 0.5, sdMax: 1.2, R: 0.7, span: 2.5, upDamp: 0.9, explore: 0.2, drift: 0.04, warm: 0.1, warmMax: 1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function fresh(start = 0) { return { lv: start, sd: DEF.sd0, day: null, n: 0, ys: [], ex: false, cap: null, last: null }; }

/** Days away: less sure (sd grows) and a little easier to start (a warm-up), once per new day. */
export function decay(a, today) {
  if (a.day != null && today > a.day) {
    const d = today - a.day;
    a.sd = Math.min(DEF.sdMax, Math.sqrt(a.sd * a.sd + DEF.drift * d));
    a.lv = Math.max(0, a.lv - Math.min(DEF.warmMax, DEF.warm * d));
    if (d >= 3) a.cap = null; // (a "too long" cap is forgotten after a few days)
  }
  a.day = today;
  return a;
}

/** The rung to play: his level, a touch conservative; now and then one up (only when sure and doing well). */
export function pick(a, spec, today, rnd) {
  decay(a, today);
  let base = clamp(Math.round(a.lv), 0, spec.top);
  if (a.last != null) base = clamp(base, a.last - 1, a.last + 1); // (never more than one rung from the last game)
  if (a.cap != null) base = Math.min(base, a.cap);
  const y2 = a.ys.slice(-2);
  const can = a.sd <= 0.8 && y2.length === 2 && y2.every((y) => y >= 0.15) && !a.ex && base < spec.top && (a.cap == null || base < a.cap);
  const explore = can && rnd() < DEF.explore;
  a.ex = explore;
  const rung = a.last != null ? Math.min(base + (explore ? 1 : 0), a.last + 1) : base;
  a.last = rung;
  return { rung, explore: rung > base };
}

/** What a game says about his level: y in [-1, 1] (+ too easy, − too hard) and a weight w in [0, 1]. */
export function score(sig, spec) {
  if (!sig.done) {
    if (sig.acts < 2 || sig.left === 'night') return { y: 0, w: 0 }; // (nothing played yet: not interested now, or bedtime: no information)
    if (sig.struggle) return { y: -0.7, w: 1 }; // left while stuck: too hard
    if (sig.progress >= 0.6) return { y: -0.15, w: 1, tired: true }; // left near the end, not stuck: tired (too long)
    return { y: -0.35, w: 1 };
  }
  const speed = clamp(Math.log2(spec.T(sig.rung) / Math.max(1, sig.t)), -1, 1);
  const acc = clamp(1 - (2 * sig.err) / spec.E(sig.rung), -1, 1);
  let y = 0.3 * speed + 0.5 * acc - 0.35 * Math.min(2, sig.hints);
  if (sig.hints > 0) y = Math.min(y, 0); // (a game he needed help with never moves up)
  return { y: clamp(y, -1, 1), w: 1 };
}

/** A game ended (or was left): the record moves. Returns what the table should do (star or not). */
export function adapt(a, sig, spec) {
  let { y, w, tired } = score(sig, spec);
  const rated = !sig.random;
  if (sig.random) { y = Math.min(0, y); w *= 0.5; } // (#180: random tapping never levels him up)
  let k = (a.sd * a.sd) / (a.sd * a.sd + DEF.R * DEF.R) * w;
  const e = sig.rung + DEF.span * y;
  if (e > a.lv) k *= DEF.upDamp; // (up slower than down: too hard costs a toddler more than too easy)
  if (sig.explore && y < 0) k *= 0.5; // (a peek one rung up that went badly costs little)
  a.lv = clamp(a.lv + k * (e - a.lv), 0, spec.top + 0.49);
  if (w) a.sd = Math.max(DEF.sdMin, Math.sqrt(1 - k) * a.sd);
  if (tired) a.cap = sig.rung; // (left tired: not longer than this for a few days)
  if (w) a.ys = [...a.ys, y].slice(-5);
  a.n++;
  return { y, rated, star: !!sig.done && rated };
}
