// levels.md §2.5. The shared level rule of the solo games (src/dino/skill.js) on LONGER ladders (14 rungs: a 3-year-old's first game to an
// adult's challenge), today's rule against the proposed changes, for children, adults and a household. Pure, seeded, ~5 s.
// The simulated player is skill-sim.mjs's (slower, more mistakes, more hints and leaving when it is too hard).
//   node solosim.mjs
import * as S from '../../../src/dino/skill.js';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(11);
const gauss = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
const poisson = (l) => { let k = 0, p = Math.exp(-l), s = p; const u = R(); while (u > s && k < 50) { k++; p *= l / k; s += p; } return k; };
const lg = (x) => 1 / (1 + Math.exp(-x));
const pc = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const TOP = 13, SPEC = { top: TOP, T: (L) => 20 + 6 * L, E: (L) => 2 + 0.4 * L };
function play(L, explore, th, who) {
  const d = L - th, slow = who.slow ?? 1;
  const hints = (R() < lg(1.6 * (d - 0.8)) ? 1 : 0) + (R() < lg(1.6 * (d - 1.8)) ? 1 : 0);
  const quitP = lg(2 * (d - 1.6)) * (who.adult ? 0.15 : 0.5); // (a grown-up rarely walks away from a hard one)
  if (R() < quitP || R() < 0.03) return { rung: L, explore, done: false, acts: 6, progress: 0.2 + 0.7 * R(), struggle: hints > 0 || d > 0.5 };
  const fast = Math.min(0, d + 1.5) * 0.25; // (far below his level a grown-up is much faster than T)
  return { rung: L, explore, done: true, t: SPEC.T(L) * slow * Math.exp(0.35 * d + fast + 0.3 * gauss()), err: poisson((SPEC.E(L) / 2) * Math.exp(0.6 * d)), hints, acts: 10, progress: 1 };
}

// ------------------------------------------------------------------ rules
const todayRule = { name: 'today (skill.js as it is)', fresh: () => S.fresh(), pick: (a, day) => S.pick(a, SPEC, day, R).rung, end: (a, s) => S.adapt(a, s, SPEC) };

/**
 * Proposed: skill.js with
 *  1. a gallop: after a clean fast game (y ≥ 0.6) the next may be up to 2 rungs higher, after two in a row 3;
 *  2. a free fall: a game left while struggling, or with two hints, may drop as far as the level says (not one rung);
 *  3. two levels as the opponent games (`home` and `hi`): a sitting (games < 20 min apart) starts at `home`; two clean
 *     fast games to open it move it to `hi` (if known, less one); the sitting's games then move only `hi`. A struggled
 *     game at `hi` → back to `home`. `hi` is made the first time a sitting climbs 3 rungs or more above where it began.
 */
function proposed({ gallop = true, fall = true, two = false, reopen = true, startCap = false } = {}) {
  return {
    name: `proposed (${[gallop && 'gallop', reopen && 'unsure again after two clean fast games', fall && 'free fall', two && 'two levels by sitting', startCap && 'a sitting starts at most one rung above the last sitting\'s start'].filter(Boolean).join(', ')})`,
    fresh: () => ({ home: S.fresh(), hi: null, cur: 'home', t: -1e9, S: null, run: 0 }),
    pick(m, day, now) {
      if (now - m.t > 20) {
        if (two && m.S && !m.S.up && m.home.lv - m.S.s0 >= 3 && m.home.n >= 6) { m.hi = { ...m.home, ys: [...m.home.ys] }; m.home = { ...m.S.at, ys: [...m.S.at.ys], sd: Math.max(m.S.at.sd, 0.8), last: null }; }
        m.cur = 'home'; m.S = { s0: m.home.lv, at: { ...m.home, ys: [...m.home.ys] }, n: 0, ok: 0, up: false };
        m.home.last = null; // (a new sitting: no "one rung from the last game")
        if (startCap) { const st = Math.min(Math.round(m.home.lv), (m.start ?? 0) + 1); m.start = st; m.home.last = st; m.capStart = st; }
      }
      const a = m[m.cur];
      S.decay(a, day);
      let base = clamp(Math.round(a.lv), 0, TOP);
      const up = gallop ? (m.run >= 2 ? 3 : m.run >= 1 ? 2 : 1) : 1;
      if (a.last != null) base = clamp(base, fall && m.fell ? -99 : a.last - 1, a.last + up);
      if (m.capStart != null) { base = Math.min(base, m.capStart); m.capStart = null; }
      if (a.cap != null) base = Math.min(base, a.cap);
      a.last = base;
      return base;
    },
    end(m, s, now) {
      m.t = now;
      const a = m[m.cur], r = S.adapt(a, s, SPEC), y = r.y;
      const clean = s.done && y >= 0.6;
      m.run = clean ? m.run + 1 : 0;
      if (reopen && m.run >= 2) a.sd = Math.max(a.sd, S.DEF.sd0); // (two clean fast games in a row: he is better than we thought; listen again)
      m.fell = !s.done && s.struggle || (s.hints ?? 0) >= 2;
      const T = m.S; T.n++; if (T.n <= 2 && clean) T.ok++;
      if (m.cur === 'hi' && m.fell) { m.cur = 'home'; m.home.last = null; m.run = 0; return; }
      if (two && m.cur === 'home' && T.n === 2 && T.ok === 2 && m.hi && m.hi.lv - m.home.lv >= 2) {
        m.home = { ...T.at, ys: [...T.at.ys] }; m.cur = 'hi'; T.up = true; m.hi.lv = Math.max(0, m.hi.lv - 1); m.hi.last = null;
      }
    },
  };
}

// ------------------------------------------------------------------ scenarios
const WHO = { 'toddler (0.5)': { th: 0.5 }, 'child (3)': { th: 3 }, 'child (6)': { th: 6 }, 'adult (11)': { th: 11, adult: true, slow: 0.8 }, 'sharp adult (13)': { th: 13, adult: true, slow: 0.7 } };
function alone(rule, who, runs = 400) {
  const W = WHO[who], o = { reach: [], within: 0, n: 0, hard: 0 };
  for (let run = 0; run < runs; run++) {
    const m = rule.fresh(); let reach = 99;
    for (let g = 0; g < 30; g++) {
      const day = 1000 + Math.floor(g / 3), now = day * 1440 + (g % 3) * 4;
      const L = rule.pick(m, day, now), s = play(L, false, W.th, W);
      rule.end(m, s, now);
      if (reach > 90 && Math.abs(L - W.th) <= 1) reach = g + 1;
      if (g >= 5) { o.n++; if (Math.abs(L - W.th) <= 1) o.within++; if (L - W.th > 1.5) o.hard++; }
    }
    o.reach.push(reach);
  }
  return `${who.padEnd(17)} by game ${pc(o.reach, 0.5)} (1 in 10: ${pc(o.reach, 0.9)}) | games 6–30 within ±1 ${Math.round(100 * o.within / o.n)} %, too hard ${Math.round(100 * o.hard / o.n)} %`;
}
function household(rule, kid, adult, runs = 300) {
  const K = WHO[kid], A = WHO[adult], o = { kidHard: 0, kidN: 0, after: 0, afterN: 0, adW: 0, adN: 0 };
  for (let run = 0; run < runs; run++) {
    const m = rule.fresh();
    for (let d = 0; d < 24; d++) {
      let now = (1000 + d) * 1440; const day = 1000 + d;
      const plan = d % 3 === 2 ? (R() < 0.5 ? ['a', 'a', 'a', 'k*', 'k'] : ['a', 'a', 'a', 'gap', 'k', 'k']) : ['k', 'k', 'k'];
      for (const p of plan) {
        if (p === 'gap') { now += 120; continue; }
        now += 4;
        const W = p === 'a' ? A : K, L = rule.pick(m, day, now), s = play(L, false, W.th, W);
        rule.end(m, s, now);
        if (p === 'a') { o.adN++; if (Math.abs(L - W.th) <= 1) o.adW++; }
        else { o.kidN++; if (L - W.th > 1.5) o.kidHard++; if (p === 'k*') { o.afterN++; if (L - W.th > 1.5) o.after++; } }
      }
    }
  }
  return `household ${kid} + ${adult}: child's games too hard ${Math.round(100 * o.kidHard / o.kidN)} % (right after a hand-over ${Math.round(100 * o.after / o.afterN)} %) | grown-up within ±1 ${Math.round(100 * o.adW / o.adN)} %`;
}

for (const rule of [todayRule, proposed(), proposed({ two: true }), proposed({ startCap: true })]) {
  console.log(`-- ${rule.name}`);
  for (const w of Object.keys(WHO)) console.log('  ' + alone(rule, w));
  for (const [k, a] of [['child (3)', 'adult (11)'], ['toddler (0.5)', 'sharp adult (13)']]) console.log('  ' + household(rule, k, a));
}
