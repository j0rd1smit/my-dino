// Tic-tac-toe: today's dinosaur (opponent.js tttMove) and the proposed ladder (ttt.mjs) against simulated players.
import * as O from '../../../src/dino/opponent.js';
import * as T from './levels-ttt.mjs';

// Players (assumptions): win / winD his chance to see his own row-or-column / diagonal win; block / blockD the same for
// its lines; mid: takes the middle; near: plays next to his own; fork / guard: makes a fork / avoids letting it fork.
export const KIDS = {
  'random': { win: 0, winD: 0, block: 0, blockD: 0 },
  'toddler (3)': { win: 0.45, winD: 0.2, block: 0.25, blockD: 0.1, near: 0.3 },
  'older toddler (4)': { win: 0.75, winD: 0.45, block: 0.5, blockD: 0.25, mid: 0.3, near: 0.3 },
  'child (6)': { win: 0.97, winD: 0.85, block: 0.85, blockD: 0.6, mid: 0.6 },
  'adult': { win: 1, winD: 1, block: 1, blockD: 0.97, mid: 0.7, fork: 0.6, guard: 0.5 },
  'sharp adult': { perfect: true, noise: 0.03 },
};

/** One game; bot: { P } (proposed) or { s } (today's). Returns his result and the bot's blunders. */
export function game(kid, bot, hisFirst, rnd) {
  const b = Array(9).fill(null), bl = { winChances: 0, winMissed: 0, blockChances: 0, blockMissed: 0, moves: 0, his: [] };
  let who = hisFirst ? 0 : 1;
  while (!T.over(b)) {
    let i;
    if (who === 0) {
      // his move quality (for the level finder): a win there and taken, a line of its to block and blocked, a move that hands it a win
      const w = T.wins(b, 0), k = T.wins(b, 1);
      i = kid.perfect && !(kid.noise && rnd() < kid.noise) ? T.move(b, { perfect: true }, rnd, 0) : T.move(b, kid.perfect ? { win: 1, block: 1, blockD: 1 } : kid, rnd, 0);
      b[i] = 0;
      bl.his.push({ win: w.length > 0, took: w.some((x) => x.i === i), threat: k.length > 0, blocked: k.length > 0 && k.every((x) => x.i === i || b[x.i] != null) });
      b[i] = null;
    } else {
      const w = T.wins(b, 1), k = T.wins(b, 0);
      i = bot.P ? T.move(b, bot.P, rnd, 1) : O.tttMove(b, bot.s, rnd);
      bl.moves++;
      if (w.length) { bl.winChances++; if (!w.some((x) => x.i === i)) bl.winMissed++; }
      else if (k.length) { bl.blockChances++; if (!k.some((x) => x.i === i)) bl.blockMissed++; }
    }
    b[i] = who; who = 1 - who;
  }
  return { r: T.result(b), bl };
}

export function cell(kid, bot, N, rnd) {
  let w = 0, d = 0, l = 0, wm = 0, wc = 0, bm = 0, bc = 0;
  for (let n = 0; n < N; n++) {
    const g = game(kid, bot, n % 2 === 0, rnd);
    if (g.r > 0) w++; else if (g.r < 0) l++; else d++;
    wm += g.bl.winMissed; wc += g.bl.winChances; bm += g.bl.blockMissed; bc += g.bl.blockChances;
  }
  return { win: w / N, draw: d / N, lose: l / N, pts: (w + d / 2) / N, winMissed: wm / Math.max(1, wc), wmGame: wm / N, blockMissed: bm / Math.max(1, bc) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +(process.env.N ?? 3000), R = T.rng(3), names = Object.keys(KIDS);
  const p = (x) => String(Math.round(100 * x)).padStart(3);
  const row = (name, bot) => {
    const c = names.map((n) => cell(KIDS[n], bot, N, R));
    console.log(`${name.padEnd(14)} | ${c.map((x) => `${p(x.win)}/${p(x.draw)}/${p(x.lose)}`).join(' | ')} | its own win missed: ${p(c.reduce((s, x) => s + x.winMissed, 0) / c.length)} % of chances (${(c.reduce((s, x) => s + x.wmGame, 0) / c.length).toFixed(2)} a game), his line not blocked ${p(c.reduce((s, x) => s + x.blockMissed, 0) / c.length)} %`);
  };
  console.log(`his won/drawn/lost % | ${names.join(' | ')}`);
  console.log('TODAY (opponent.js)');
  for (const s of [0.02, 0.1, 0.3, 0.5, 0.7, 1]) row(`s=${s}`, { s });
  console.log('PROPOSED (ttt.mjs TTT_RUNGS)');
  T.TTT_RUNGS.forEach((P, i) => row(`rung ${i}`, { P }));
}
