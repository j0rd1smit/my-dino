// Connect four: today's dinosaur (src/dino/connect4.js move) and the proposed ladder (c4.mjs) against simulated players.
//   N=400 node c4sim.mjs [rungs…]
import * as OLD from '../../../src/dino/connect4.js';
import * as C from './levels-c4.mjs';

export const KIDS = {
  'random': { random: true },
  'toddler (3)': { win: { v: 0.5, h: 0.3, d: 0.1 }, block: { v: 0.3, h: 0.15, d: 0.05 }, stack: 0.35, mid: 0.2 },
  'older toddler (4)': { win: { v: 0.85, h: 0.6, d: 0.3 }, block: { v: 0.6, h: 0.4, d: 0.15 }, stack: 0.2, mid: 0.3 },
  'child (6)': { win: { v: 1, h: 0.95, d: 0.7 }, block: { v: 0.95, h: 0.8, d: 0.4 }, safe: 0.3, mid: 0.5 },
  'adult': { win: { v: 1, h: 1, d: 0.95 }, block: { v: 1, h: 1, d: 0.85 }, safe: 0.85, depth1: 0.7, mid: 0.5 },
  'sharp adult': { depth: 4, noise: 3 },
  'strong adult': { depth: 6, noise: 1 },
};

export function game(kid, bot, hisFirst, rnd, stat) {
  const b = C.fresh();
  let who = hisFirst ? 0 : 1, res = 0, moves = 0;
  const his = [];
  while (true) {
    if (C.full(b)) break;
    let c;
    if (who === 0) {
      const w = C.wins(b, 0), k = C.wins(b, 1);
      c = C.move(b, kid, rnd, 0);
      his.push({ win: w.length > 0, took: w.some((x) => x.c === c), threat: k.length > 0, blocked: k.length === 1 && k[0].c === c });
    } else {
      const w = C.wins(b, 1), t0 = performance.now();
      c = bot.P ? C.move(b, bot.P, rnd, 1) : OLD.move(b, bot.s, rnd);
      const dt = performance.now() - t0;
      if (stat) { stat.ms = Math.max(stat.ms, dt); stat.sum += dt; stat.n++; if (w.length) { stat.wc++; if (!w.some((x) => x.c === c)) { stat.wm++; if (w.some((x) => x.k !== 'd')) stat.wmVH++; } } }
    }
    const r = C.landing(b, c); b[r * C.COLS + c] = who; moves++;
    if (C.fourAt(b, r, c)) { res = who === 0 ? 1 : -1; break; }
    who = 1 - who;
  }
  return { r: res, moves, his };
}

export function cell(kid, bot, N, rnd) {
  let w = 0, d = 0, l = 0;
  const stat = { ms: 0, sum: 0, n: 0, wc: 0, wm: 0, wmVH: 0 };
  for (let n = 0; n < N; n++) { const g = game(kid, bot, n % 2 === 0, rnd, stat); if (g.r > 0) w++; else if (g.r < 0) l++; else d++; }
  return { win: w / N, draw: d / N, lose: l / N, pts: (w + d / 2) / N, stat };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +(process.env.N ?? 400), R = C.rng(4), names = Object.keys(KIDS);
  const only = process.argv.slice(2).map(Number);
  const p = (x) => String(Math.round(100 * x)).padStart(3);
  const row = (name, bot) => {
    const c = names.map((n) => cell(KIDS[n], bot, N, R));
    const st = c.reduce((s, x) => ({ ms: Math.max(s.ms, x.stat.ms), sum: s.sum + x.stat.sum, n: s.n + x.stat.n, wc: s.wc + x.stat.wc, wm: s.wm + x.stat.wm, wmVH: s.wmVH + x.stat.wmVH }), { ms: 0, sum: 0, n: 0, wc: 0, wm: 0, wmVH: 0 });
    console.log(`${name.padEnd(10)} | ${c.map((x) => `${p(x.win)}/${p(x.lose)}`).join(' | ')} | own win missed ${p(st.wm / Math.max(1, st.wc))} % (straight/row ${p(st.wmVH / Math.max(1, st.wc))} %) | think ${(st.sum / st.n).toFixed(1)} ms avg, ${st.ms.toFixed(0)} max`);
  };
  console.log(`his won/lost % | ${names.join(' | ')}`);
  if (!only.length) { console.log('TODAY (connect4.js)'); for (const s of [0, 0.1, 0.3, 0.5, 0.8, 1]) row(`s=${s}`, { s }); }
  console.log('PROPOSED (c4.mjs C4_RUNGS)');
  C.C4_RUNGS.forEach((P, i) => { if (!only.length || only.includes(i)) row(`rung ${i}`, { P }); });
}
