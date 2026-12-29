// Plays every simulated player against every rung of the three proposed opponents and keeps each game's outcome:
// { r (1 his win, 0 draw, -1 loss), bl (his blunders: a win in one or a needed block missed; memory: a pair face up in the
// last two turns missed, or the endgame), dec (his decisions: moves where a win or a block was there; memory: such chances),
// mine (memory: his pairs ÷ all) }. The level-finder sims draw games from these (fast, and exactly the models' play).
//   node levels-tables.mjs  → $TMPDIR/my-dino-levels-tables.json (about two minutes)
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as M from './levels-mem.mjs';
import * as T from './levels-ttt.mjs';
import * as C from './levels-c4.mjs';
import { KIDS as MK, game as memGame } from './levels-memsim.mjs';
import { KIDS as TK, game as tttGame } from './levels-tttsim.mjs';
import { KIDS as CK, game as c4Game } from './levels-c4sim.mjs';

const R = M.rng(2027), out = { memory: {}, ttt: {}, connect4: {} };
const N = +(process.env.N ?? 300);
const t0 = Date.now();

for (const [name, P] of Object.entries(MK)) {
  out.memory[name] = M.MEM_RUNGS.map((B) => Array.from({ length: N }, (_, i) => {
    const g = memGame(P, { kind: 'new', P: B }, B.pairs, i % 2 === 0, R);
    return { r: g.r, bl: g.hb.n1x + g.hb.n2, dec: g.hb.n1xo + g.hb.n2o, mine: +(g.score[0] / B.pairs).toFixed(2) };
  }));
}
console.log('memory', ((Date.now() - t0) / 1000).toFixed(0), 's');
for (const [name, P] of Object.entries(TK)) {
  out.ttt[name] = T.TTT_RUNGS.map((B) => Array.from({ length: N }, (_, i) => {
    const g = tttGame(P, { P: B }, i % 2 === 0, R), h = g.bl.his;
    return { r: g.r, bl: h.filter((m) => (m.win && !m.took) || (!m.win && m.threat && !m.blocked)).length, dec: h.filter((m) => m.win || m.threat).length };
  }));
}
console.log('ttt', ((Date.now() - t0) / 1000).toFixed(0), 's');
for (const [name, P] of Object.entries(CK)) {
  if (name === 'strong adult') continue; // (an engine, not a person: only for the top rungs' table in c4sim)
  const strong = name.includes('adult');
  const rows = [];
  C.C4_RUNGS.forEach((B, k) => {
    const n = k >= 9 ? (strong ? 40 : 0) : k >= 8 ? Math.min(N, 120) : N;
    if (!n) { rows.push(rows[8]); return; } // (children lose every game from rung 8 on: rung 8's games stand in)
    rows.push(Array.from({ length: n }, (_, i) => {
      const g = c4Game(P, { P: B }, i % 2 === 0, R), h = g.his;
      return { r: g.r, bl: h.filter((m) => (m.win && !m.took) || (!m.win && m.threat && !m.blocked)).length, dec: h.filter((m) => m.win || m.threat).length };
    }));
  });
  out.connect4[name] = rows;
  console.log('connect4', name, ((Date.now() - t0) / 1000).toFixed(0), 's');
}
writeFileSync(process.env.TABLES ?? join(tmpdir(), 'my-dino-levels-tables.json'), JSON.stringify(out)); // (1.6 MB: not in the repo)
// a summary: his points (a draw half), his blunders per game and per decision, by rung
for (const g of Object.keys(out)) {
  console.log(`\n${g}: his points % by rung (blunders per decision %)`);
  for (const [name, rows] of Object.entries(out[g])) console.log(name.padEnd(18), rows.map((a) => { const p = a.reduce((s, x) => s + (x.r > 0 ? 1 : x.r === 0 ? 0.5 : 0), 0) / a.length, b = a.reduce((s, x) => s + x.bl, 0) / Math.max(1, a.reduce((s, x) => s + x.dec, 0)); return `${String(Math.round(100 * p)).padStart(3)}(${String(Math.round(100 * b)).padStart(2)})`; }).join(' '));
}
