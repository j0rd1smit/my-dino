// The level finder for the opponent games (memory, tic-tac-toe, connect four), today's staircase against the proposed
// one (one level, or two by sitting), on the proposed ladders. Games are drawn from tables.json (each a real simulated game: his result, his blunders, his
// decisions), so the finder sees what the table would see. Pure; ~10 s. First: node levels-tables.mjs (2 min).
//   node levels-finder.mjs [memory|ttt|connect4]
import { readFileSync } from 'node:fs';
import { rng } from './levels-mem.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const TABLES = process.env.TABLES ?? join(tmpdir(), 'my-dino-levels-tables.json'); // (made by levels-tables.mjs)
const TAB = JSON.parse(readFileSync(TABLES));
const pts = (r) => (r > 0 ? 1 : r === 0 ? 0.5 : 0);

/** His expected points per rung, smoothed to never rise with the rung (pool adjacent violators: the sims are noisy). */
export function points(game, who) {
  const p = TAB[game][who].map((a) => a.reduce((s, x) => s + pts(x.r), 0) / a.length);
  const blocks = p.map((v) => ({ v, n: 1 }));
  for (let i = 0; i < blocks.length - 1;) { if (blocks[i].v < blocks[i + 1].v) { const a = blocks[i], b = blocks[i + 1]; blocks.splice(i, 2, { v: (a.v * a.n + b.v * b.n) / (a.n + b.n), n: a.n + b.n }); i = Math.max(0, i - 1); } else i++; }
  return blocks.flatMap((b) => Array(b.n).fill(b.v));
}
/** The rung where a player scores about two in three (a draw half): his level on this ladder (interpolated, smoothed). */
export function level(game, who) {
  const p = points(game, who);
  if (p[0] < 2 / 3) return 0;
  for (let k = 1; k < p.length; k++) if (p[k] < 2 / 3) return k - 1 + (p[k - 1] - 2 / 3) / (p[k - 1] - p[k]);
  return p.length - 1;
}
// pace (an ASSUMPTION, to be measured in the next play test): his median seconds a move this game, log-normal per player
export const PACE = { 'no memory': [1.5, 0.6], random: [1.5, 0.6], 'toddler (3)': [3.5, 0.45], 'older toddler (4)': [2.8, 0.45], 'child (6)': [2.0, 0.45], adult: [1.3, 0.3], 'sharp adult': [1.2, 0.3] };
const gauss = (R) => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
const draw = (game, who, rung, R) => {
  const a = TAB[game][who][rung], g = { ...a[Math.floor(R() * a.length)] };
  if (game === 'memory') g.big = g.mine >= 0.7;
  const [med, sd] = PACE[who]; g.pace = med * Math.exp(sd * gauss(R)); g.fast = g.pace < 1.6;
  return g;
};

// ------------------------------------------------------------------ today's rule, stretched over the new ladder
export const today = (top, start) => ({
  name: 'today (opponent.js, s over the ladder)',
  fresh: () => ({ s: start, step: 0.3, dir: 0, wins: 0, streak: 0 }),
  rung: (m) => Math.round(Math.max(0.02, m.streak >= 2 ? m.s - 0.15 : m.s) * top),
  end(m, g) {
    const r = g.r;
    if (r !== 0) { if (m.dir && m.dir !== r) m.step = Math.max(0.1, m.step * 0.6); m.wins = r > 0 ? m.wins + 1 : 0; if (m.wins >= 3) { m.step = Math.min(0.3, m.step * 1.5); m.wins = 0; } m.dir = r; }
    if (r > 0) { m.s += m.step / 2; m.streak = 0; } else if (r < 0) { m.s -= m.step; m.streak++; } else m.streak = 0;
    m.s = Math.max(0.02, Math.min(1, m.s));
  },
});

// ------------------------------------------------------------------ the proposed rule (levels.md §2)
// Pure. fresh(), rung(rec, now), end(rec, game, rung, now); game: { r: 1 | 0 | -1, bl, dec, big?, fast? }.
// open: 99 is the one-level rule (no two players).
//
// One level for the child (`lo`), one for a grown-up (`hi`), each the staircase of today in rungs: his win +½ step, his
// loss −1 step, a draw nothing; the step starts at 2 rungs, ×0.6 when the result turns, at least ½, ×1.5 after three wins
// in a row (at most 2). A CLEAN win (no blunder; memory: most of the pairs too) climbs one rung more while the step is
// still ≥ 1. Never more than 3 rungs above the game before.
// A sitting is games less than 20 minutes apart; every sitting starts at the child's level. Its first `open` games
// decide whose sitting it is: all of them a grown-up's game (a clean win; with `pace`, also at a grown-up's pace) →
// a grown-up's sitting: the next game is at the grown-up's level (a new one starts 3 rungs above the child's) and the
// sitting's games move only that level (the opening games are taken back from the child's). At the grown-up's level a
// loss with a blunder (with `pace`: and slow) means the child took over: the child's level for the rest of the sitting.
export function finder(top, opt = {}) {
  const O = { step0: 2, stepMin: 0.5, sitting: 20, cap: 3, open: 2, pace: false, head: 3, merge: 3, ...opt };
  const clamp = (v) => Math.max(0, Math.min(top, v));
  const lad = (lv = 0, step = O.step0) => ({ lv, step, dir: 0, wins: 0 });
  const stair = (L, g, clean) => {
    const r = g.r;
    if (r !== 0) { if (L.dir && L.dir !== r) L.step = Math.max(O.stepMin, L.step * 0.6); L.wins = r > 0 ? L.wins + 1 : 0; if (L.wins >= 3) { L.step = Math.min(O.step0, L.step * 1.5); L.wins = 0; } L.dir = r; }
    if (r > 0) L.lv += L.step / 2 + (clean && L.step >= 1 ? 1 : 0); else if (r < 0) L.lv -= L.step;
    L.lv = clamp(L.lv);
  };
  return {
    name: `proposed (two levels; a sitting opened by ${O.open} clean win(s)${O.pace ? ' at a grown-up\'s pace' : ''} is a grown-up's)`,
    fresh: () => ({ lo: lad(), hi: null, cur: 'lo', t: -1e9, S: null, last: null, grownRun: 0 }),
    rung(m, now) {
      if (now - m.t > O.sitting) {
        if (m.S) { m.grownRun = m.S.grown && m.cur === 'hi' ? m.grownRun + 1 : 0; } // (sittings in a row that were a grown-up's to the end)
        if (m.hi && m.grownRun >= O.merge) { m.lo = { ...m.hi, lv: clamp(m.hi.lv - 1) }; m.hi = null; m.grownRun = 0; } // (only a grown-up plays here)
        m.cur = 'lo'; m.S = { n: 0, ok: 0, loAt: { ...m.lo }, grown: false }; m.last = null;
      }
      let r = Math.round(m[m.cur].lv);
      if (m.last != null) r = Math.min(r, m.last + O.cap);
      return clamp(r);
    },
    end(m, g, rung, now) {
      m.t = now; m.last = rung;
      const S = m.S, clean = g.r > 0 && g.bl === 0 && (g.big ?? true), grownGame = clean && (!O.pace || g.fast);
      S.n++;
      if (m.cur === 'hi') {
        if (g.r < 0 && g.bl >= 1 && (!O.pace || !g.fast)) { m.cur = 'lo'; m.last = null; return; } // (the child took over)
        stair(m.hi, g, clean);
        return;
      }
      stair(m.lo, g, clean);
      if (!S.grown && S.n <= O.open) {
        S.ok += grownGame ? 1 : 0;
        if (S.n === O.open && S.ok === O.open) {
          S.grown = true; m.lo = { ...S.loAt }; // (the opening games were the grown-up's: the child's level as it was)
          m.hi ??= { ...lad(clamp(m.lo.lv + O.head)) };
          if (m.hi.lv < m.lo.lv + 1) m.hi.lv = clamp(m.lo.lv + 1);
          m.cur = 'hi'; m.last = null;
        }
      }
    },
  };
}

// ------------------------------------------------------------------ scenarios
const pc = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);

/** One player alone, `games` games (3 a sitting). */
export function alone(game, who, rule, { runs = 400, games = 30, seed = 1 } = {}) {
  const R = rng(seed), L = level(game, who), P = points(game, who), o = { reach: [], within: 0, wN: 0, hard: 0, maxOver: [], late: [], first5: [] };
  for (let run = 0; run < runs; run++) {
    const m = rule.fresh(); let reach = 99, mo = -99, late = 0, lateN = 0, f5 = 0;
    for (let k = 0; k < games; k++) {
      const now = Math.floor(k / 3) * 600 + (k % 3) * 3; // (minutes: a sitting of three, sittings far apart)
      const rung = rule.rung(m, now), g = draw(game, who, rung, R);
      rule.end(m, g, rung, now);
      if (reach > 90 && Math.abs(rung - L) <= 1) reach = k + 1;
      mo = Math.max(mo, rung - L);
      if (k >= 5) { o.wN++; if (Math.abs(rung - L) <= 1) o.within++; if (P[rung] < 0.35) o.hard++; }
      if (k >= 10) { late += pts(g.r); lateN++; }
      if (k < 5) f5 += pts(g.r);
    }
    o.reach.push(reach); o.maxOver.push(mo); o.late.push(late / lateN); o.first5.push(f5 / 5);
  }
  return { level: +L.toFixed(1), reach: [pc(o.reach, 0.5), pc(o.reach, 0.9)], within: +(o.within / o.wN).toFixed(2), hard: +(o.hard / o.wN).toFixed(2), over90: +pc(o.maxOver, 0.9).toFixed(1), late: +mean(o.late).toFixed(2), first5: +mean(o.first5).toFixed(2) };
}

/**
 * A household: the child plays a sitting of 2–3 games most days; every third day the grown-up plays a sitting of 3, and
 * half the time hands the tablet straight to the child afterwards (the same sitting: the hard case).
 */
export function household(game, kid, adult, rule, { runs = 300, days = 24, seed = 2 } = {}) {
  const R = rng(seed), Lk = level(game, kid), La = level(game, adult), Pk = points(game, kid);
  const o = { kidHigh: 0, kidN: 0, kidPts: 0, adWithin: 0, adN: 0, adPts: 0, adReach: [], kidAfter: 0, kidAfterN: 0 };
  for (let run = 0; run < runs; run++) {
    const m = rule.fresh(); let t = 0;
    for (let d = 0; d < days; d++) {
      t = d * 1440;
      const plan = [];
      const kidN = 2 + (R() < 0.5 ? 1 : 0);
      const dad = d % 3 === 2;
      if (dad) { const handover = R() < 0.5; if (R() < 0.5 || handover) { plan.push(...Array(3).fill('a')); if (handover) plan.push(...Array(kidN).fill('k*')); else plan.push('gap', ...Array(kidN).fill('k')); } else plan.push(...Array(kidN).fill('k'), 'gap', ...Array(3).fill('a')); }
      else plan.push(...Array(kidN).fill('k'));
      let reach = 99, ak = 0;
      for (const p of plan) {
        if (p === 'gap') { t += 120; continue; }
        t += 4;
        const isKid = p !== 'a', who = isKid ? kid : adult, L = isKid ? Lk : La;
        const rung = rule.rung(m, t), g = draw(game, who, rung, R);
        rule.end(m, g, rung, t);
        if (isKid) { o.kidN++; o.kidPts += pts(g.r); if (Pk[rung] < 0.35) o.kidHigh++; if (p === 'k*') { o.kidAfterN++; if (Pk[rung] < 0.35) o.kidAfter++; } }
        else { ak++; o.adN++; o.adPts += pts(g.r); if (Math.abs(rung - L) <= 1) o.adWithin++; if (reach > 90 && Math.abs(rung - L) <= 1) reach = ak; }
      }
      if (dad && d >= 6) o.adReach.push(reach);
    }
  }
  return { kid: +Lk.toFixed(1), adult: +La.toFixed(1), kidTooHigh: +(o.kidHigh / o.kidN).toFixed(3), kidAfterHandover: +(o.kidAfter / Math.max(1, o.kidAfterN)).toFixed(2), kidPts: +(o.kidPts / o.kidN).toFixed(2), adWithin: +(o.adWithin / o.adN).toFixed(2), adPts: +(o.adPts / o.adN).toFixed(2), adReachMedian: pc(o.adReach, 0.5), adReach90: pc(o.adReach, 0.9) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const games = process.argv[2] ? [process.argv[2]] : ['memory', 'ttt', 'connect4'];
  const START = { memory: 0.2, ttt: 0.1, connect4: 0 };
  for (const game of games) {
    const top = TAB[game].adult.length - 1;
    const rules = [today(top, START[game]), finder(top, { open: 99 }), finder(top, { open: 2 }), finder(top, { open: 1, pace: true })];
    console.log(`\n=== ${game} (rungs 0–${top})`);
    for (const rule of rules) {
      console.log(`-- ${rule.name}`);
      for (const who of Object.keys(TAB[game])) {
        if (who === 'no memory' || who === 'random') continue;
        const a = alone(game, who, rule);
        console.log(`  ${who.padEnd(18)} level ${String(a.level).padStart(4)} | at his level (±1) by game ${a.reach[0]} (1 in 10: ${a.reach[1]}) | games 6–30 within ±1 ${Math.round(100 * a.within)} %, too hard (his points < 35 %) ${Math.round(100 * a.hard)} % | his points: first 5 ${Math.round(100 * a.first5)} %, games 11–30 ${Math.round(100 * a.late)} %`);
      }
      for (const [kid, adult] of [['older toddler (4)', 'adult'], ['toddler (3)', 'sharp adult'], ['child (6)', 'adult']]) {
        const h = household(game, kid, adult, rule);
        console.log(`  household ${kid} + ${adult}: child's games too hard ${Math.round(1000 * h.kidTooHigh) / 10} % (right after a hand-over ${Math.round(100 * h.kidAfterHandover)} %), his points ${Math.round(100 * h.kidPts)} % | grown-up within ±1 ${Math.round(100 * h.adWithin)} % of his games, points ${Math.round(100 * h.adPts)} %`);
      }
    }
  }
}
