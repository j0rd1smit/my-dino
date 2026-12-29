// Memory: today's dinosaur (src/dino/opponent.js) and the proposed ladder (mem.mjs) against simulated players.
//   node memsim.mjs            win rates per rung, the never-rules broken per game
import * as O from '../../../src/dino/opponent.js';
import * as M from './levels-mem.mjs';

// Players (assumptions, not measurements): pr = chance a card he sees goes into memory at all; span = turns it is sure;
// fade = chance an older one is kept one more turn; slip = reaches for the neighbour of an old one; track = picks a card
// nobody turned yet when he knows nothing (a toddler taps any face-down card).
export const KIDS = {
  'no memory':        { pr: 0, span: 0, fade: 0, slip: 0, track: 0.2, first: 1 },
  'toddler (3)':      { pr: 0.6, span: 1, fade: 0.45, slip: 0.4, track: 0.4, first: 0.8 },
  'older toddler (4)': { pr: 0.75, span: 2, fade: 0.55, slip: 0.3, track: 0.6, first: 0.9 },
  'child (6)':        { pr: 0.9, span: 3, fade: 0.7, slip: 0.2, track: 0.85, first: 1 },
  'adult':            { pr: 0.97, span: 5, fade: 0.88, slip: 0.08, track: 1, first: 1 },
  'sharp adult':      { pr: 0.99, span: 10, fade: 0.95, slip: 0.02, track: 1, first: 1 },
};

/** One game. bot: { kind: 'new', P } or { kind: 'old', s }. Returns his result (1, 0, -1), the score, blunders of both. */
export function game(kidP, bot, pairs, hisFirst, rnd) {
  const g = M.deal(pairs, rnd), n = g.faces.length;
  const kid = { M: M.mind(n), P: kidP }, dino = { M: M.mind(n), P: bot.P ?? { span: 0, fade: 0 } };
  const bl = { turns: 0, n1: 0, n1o: 0, n1x: 0, n1xo: 0, n2: 0, n2o: 0, n3: 0, n4: 0 }, hb = { turns: 0, n1: 0, n1o: 0, n1x: 0, n1xo: 0, n2: 0, n2o: 0, n3: 0, n4: 0 };
  let who = hisFirst ? 0 : 1, guard = 0;
  while (!M.over(g) && guard++ < 2000) {
    let a, b;
    if (who === 0) {
      [a, b] = M.turn(g, [kid, dino], rnd, { bot: false, bl: hb });
    } else if (bot.kind === 'new') {
      [a, b] = M.turn(g, [dino, kid], rnd, { bot: true, bl });
    } else { // today's opponent, on the same board
      const o = { faces: g.faces, gone: g.gone, seen: g.seenAt.map((t) => t >= 0), score: g.score, s: bot.s };
      const know = O.recall(o, rnd); a = O.firstCard(o, know, rnd); o.seen[a] = true;
      M.look(kid.M, kid.P, a, g.turn, rnd);
      b = O.secondCard(o, know, a, rnd).b;
      M.blunders(g, a, b, bl);
      M.look(kid.M, kid.P, b, g.turn, rnd);
    }
    if (!M.settle(g, who, a, b)) who = 1 - who;
  }
  return { r: Math.sign(g.score[0] - g.score[1]), score: [...g.score], bl, hb };
}

export function table(kidNames, bots, N, seed = 1) {
  const R = M.rng(seed), rows = [];
  for (const bot of bots) {
    const row = { bot: bot.name, pairs: bot.pairs, cells: {} };
    let blAll = { turns: 0, n1: 0, n1o: 0, n1x: 0, n1xo: 0, n2: 0, n2o: 0, n3: 0, n4: 0 }, games = 0;
    for (const k of kidNames) {
      let w = 0, d = 0, l = 0, share = 0;
      for (let i = 0; i < N; i++) {
        const res = game(KIDS[k], bot, bot.pairs, i % 2 === 0, R);
        if (res.r > 0) w++; else if (res.r < 0) l++; else d++;
        share += res.score[0] / bot.pairs;
        for (const key in blAll) blAll[key] += res.bl[key];
        games++;
      }
      row.cells[k] = { win: w / N, draw: d / N, lose: l / N, pts: (w + d / 2) / N, share: share / N };
    }
    row.bl = { n1: blAll.n1 / games, n1rate: blAll.n1 / Math.max(1, blAll.n1o), n1x: blAll.n1x / games, n1xrate: blAll.n1x / Math.max(1, blAll.n1xo), n2: blAll.n2 / games, n2rate: blAll.n2 / Math.max(1, blAll.n2o), n3: blAll.n3 / games, n4: blAll.n4 / games };
    rows.push(row);
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +(process.env.N ?? 2000);
  const names = Object.keys(KIDS);
  const pct = (x) => `${Math.round(100 * x)}`.padStart(3);
  const show = (title, rows) => {
    console.log(`\n${title}\n${'bot'.padEnd(22)}${'pairs'.padStart(5)} | ${names.map((n) => n.slice(0, 13).padStart(13)).join(' ')} | just-seen pair missed /game (of chances), endgame missed, wrong known card, same pair again`);
    for (const r of rows) console.log(`${r.bot.padEnd(22)}${String(r.pairs).padStart(5)} | ${names.map((n) => `${pct(r.cells[n].win)}/${pct(r.cells[n].draw)}`.padStart(13)).join(' ')} | ${r.bl.n1.toFixed(2)} (${pct(r.bl.n1rate)} %), ${r.bl.n2.toFixed(2)} (${pct(r.bl.n2rate)} %), ${r.bl.n3.toFixed(2)}, ${r.bl.n4.toFixed(2)}`);
  };
  console.log('cells: his wins % / draws %');
  show('TODAY (opponent.js): skill s, pairs', [0.02, 0.2, 0.5, 0.8, 1].flatMap((s) => [5, 10, 15].map((p) => ({ name: `today s=${s}`, kind: 'old', s, pairs: p }))).map((b) => table(names, [b], N)[0]));
  show('PROPOSED ladder (mem.mjs MEM_RUNGS)', M.MEM_RUNGS.map((P, i) => table(names, [{ name: `rung ${i}`, kind: 'new', P, pairs: P.pairs }], N, 10 + i)[0]));
}
