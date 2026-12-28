// Simulated children against the sketch (adapt.mjs) and against a naive rule like today's (+1 on a clean finish).
import * as A from './adapt-sketch.mjs';
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(7);
const gauss = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
const poisson = (l) => { let k = 0, p = Math.exp(-l), s = p, u = R(); while (u > s && k < 50) { k++; p *= l / k; s += p; } return k; };
const lg = (x) => 1 / (1 + Math.exp(-x));
// a game with 9 rungs (song-like): expected active seconds and the allowed mistakes per rung
const SPEC = { top: 8, T: (L) => 20 + 8 * L, E: (L) => 2 + 0.5 * L };

/** One game of a child of ability th (rungs) at rung L. */
function play(kid, L, explore, th) {
  const d = L - th;
  if (kid.random || (kid.mixed && R() < 0.33)) return { rung: L, explore, done: true, t: SPEC.T(L) * 0.4, err: SPEC.E(L) * 3, hints: 0, acts: 20, random: R() < 0.9, progress: 1 };
  const slow = kid.slow ?? 1, care = kid.care ?? 1;
  const hints = (R() < lg(1.6 * (d - 0.8)) ? 1 : 0) + (R() < lg(1.6 * (d - 1.8)) ? 1 : 0);
  const quitP = kid.quitter ? lg(2.2 * (d - 0.3)) * 0.8 : lg(2 * (d - 1.6)) * 0.5;
  if (R() < quitP || R() < 0.03) { const struggle = hints > 0 || d > 0.5; return { rung: L, explore, done: false, acts: 6, progress: 0.2 + 0.7 * R(), struggle, random: R() < 0.03 }; }
  return { rung: L, explore, done: true, t: SPEC.T(L) * slow * Math.exp(0.35 * d + 0.3 * gauss()), err: poisson((SPEC.E(L) / 2) * care * Math.exp(0.6 * d)), hints, acts: 10, random: R() < 0.03, progress: 1 };
}

/** The naive rule (as the lab games do now): finished without a hint +1, two hints −1, left twice −1. */
function naive() { return { L: 0, left: 0 }; }
function naiveMove(n, s) {
  if (!s.done) { if (++n.left >= 2) { n.L = Math.max(0, n.L - 1); n.left = 0; } return; }
  n.left = 0; if (!s.hints) n.L = Math.min(SPEC.top, n.L + 1); else if (s.hints >= 2) n.L = Math.max(0, n.L - 1);
}

const KIDS = [
  { id: 'keen (th 4)', th: () => 4, days: 10, perDay: 3 },
  { id: 'weak (th 0.5)', th: () => 0.5, days: 10, perDay: 3 },
  { id: 'random tapper', th: () => 0, random: true, days: 10, perDay: 3 },
  { id: 'mixed (a third random, th 2)', th: () => 2, mixed: true, days: 10, perDay: 3 },
  { id: 'improver (0.5 → 5 over 15 days)', th: (day) => Math.min(5, 0.5 + 0.3 * day), days: 15, perDay: 3 },
  { id: 'quits when frustrated (th 2)', th: () => 2, quitter: true, days: 10, perDay: 3 },
  { id: 'slow and careful (th 3)', th: () => 3, slow: 1.6, care: 0.5, days: 10, perDay: 3 },
  { id: 'fast and sloppy (th 3)', th: () => 3, slow: 0.6, care: 2, days: 10, perDay: 3 },
  { id: 'comeback (th 3, 14 days away)', th: () => 3, days: 10, perDay: 3, gapAt: 7, gap: 14 },
];

const pc = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
let bad = 0;
for (const kid of KIDS) {
  const out = { adapt: { reach: [], within: 0, wN: 0, hard: 0, bias: 0, quit: 0, games: 0, ex: 0, jump: 0, top: 0, stars: 0, lag: [], back: [] }, naive: { reach: [], within: 0, wN: 0, hard: 0, bias: 0, quit: 0, games: 0, jump: 0, top: 0, lag: [], back: [] } };
  for (let run = 0; run < 300; run++) {
    const a = A.fresh(), n = naive();
    for (const who of ['adapt', 'naive']) {
      const o = out[who]; let reach = 99, prev = 0, g = 0, top = 0, day = 0;
      for (let dd = 0; dd < kid.days; dd++) {
        day = dd + (kid.gapAt != null && dd >= kid.gapAt ? kid.gap : 0);
        const th = kid.th(dd);
        for (let k = 0; k < kid.perDay; k++, g++) {
          let L, ex = false;
          if (who === 'adapt') ({ rung: L, explore: ex } = A.pick(a, SPEC, day, R)); else L = n.L;
          const s = play(kid, L, ex, th);
          if (who === 'adapt') { const r = A.adapt(a, s, SPEC); if (r.star) o.stars++; if (ex) o.ex++; } else naiveMove(n, s);
          if (g > 0) o.jump = Math.max(o.jump, Math.abs(L - prev)); prev = L; top = Math.max(top, L);
          if (!kid.random && reach > 90 && Math.abs(L - th) <= 1) reach = g + 1;
          if (!kid.random && g >= 5) { o.wN++; if (Math.abs(L - th) <= 1) o.within++; if (L - th > 1.5) o.hard++; o.bias += L - th; }
          if (!s.done) o.quit++; o.games++;
          if (kid.days === 15 && dd >= 3) o.lag.push(th - L);
          if (kid.gapAt != null && dd === kid.gapAt && k === 0) o.back.push(L - th);
        }
      }
      o.reach.push(reach); o.top = Math.max(o.top, top); o.topMed = (o.topMed ?? []); o.topMed.push(top);
    }
  }
  for (const who of ['adapt', 'naive']) {
    const o = out[who];
    const parts = [kid.random ? `highest rung (median ${pc(o.topMed, 0.5)}, worst ${o.top})` : `reaches ±1 of his level in game ${pc(o.reach, 0.5)} (median) ${pc(o.reach, 0.9)} (1 in 10)`,
      !kid.random && `games 6+: ${(100 * o.within / o.wN).toFixed(0)} % within ±1, ${(100 * o.hard / o.wN).toFixed(0)} % too hard, mean ${(o.bias / o.wN).toFixed(2)} rungs from him`,
      `left ${(100 * o.quit / o.games).toFixed(0)} %`, who === 'adapt' && `explore ${(100 * o.ex / o.games).toFixed(0)} %`, `biggest jump ${o.jump}`,
      o.lag.length && `lag behind him ${(o.lag.reduce((x, y) => x + y, 0) / o.lag.length).toFixed(2)} rungs`, o.back.length && `first game back ${(o.back.reduce((x, y) => x + y, 0) / o.back.length).toFixed(2)} rungs from him`,
      kid.random && who === 'adapt' && `stars ${(o.stars / 300).toFixed(1)} per 30 games`].filter(Boolean);
    let ok = true;
    if (who === 'adapt') {
      if (kid.random) ok = pc(o.topMed, 0.5) <= 1 && o.top <= 2;
      else ok = pc(o.reach, 0.5) <= 6 && o.hard / o.wN <= 0.12 && o.jump <= 1 && o.ex / o.games <= 0.25 && (kid.days !== 15 || o.lag.reduce((x, y) => x + y, 0) / o.lag.length <= 1.5) && (!kid.quitter || o.quit / o.games <= 0.25);
      if (!ok) bad++;
    }
    console.log(`${who === 'adapt' ? (ok ? 'ok  ' : 'FAIL') : '    '} ${who.padEnd(5)} ${kid.id}: ${parts.join(', ')}`);
  }
}
console.log(bad ? `adapt-sim: ${bad} outside the band` : 'adapt-sim: ok');
