// The opponent games' finder, compact: each option set (JSON list; {"today":1} is today's rule) against every single
// player and two households of levels-finder.mjs.   node levels-compare.mjs '[{"today":1},{"open":99},{"open":2}]'
import { readFileSync } from 'node:fs';
import { alone, household, today, finder as stairs, TABLES } from './levels-finder.mjs';
const TAB = JSON.parse(readFileSync(TABLES));
const opts = JSON.parse(process.argv[2] ?? '[{}]');
for (const game of (process.env.GAMES ?? 'memory,ttt,connect4').split(',')) {
  const top = TAB[game].adult.length - 1;
  for (const o of opts) {
    const rule = o.today ? today(top, { memory: 0.2, ttt: 0.1, connect4: 0 }[game]) : stairs(top, o);
    const cells = ['toddler (3)', 'older toddler (4)', 'child (6)', 'adult', 'sharp adult'].map((w) => { const a = alone(game, w, rule, { runs: 300 }); return `${w.split(' ')[0].slice(0, 7)} L${a.level} reach ${a.reach.join('/')} in±1 ${Math.round(100 * a.within)} hard ${Math.round(100 * a.hard)} pts ${Math.round(100 * a.late)}`; });
    const hh = [['older toddler (4)', 'adult'], ['toddler (3)', 'sharp adult']].map(([k, a]) => { const h = household(game, k, a, rule, { runs: 200 }); return `HH ${k.split(' ')[0]}+${a.split(' ')[0]}: kid hard ${Math.round(1000 * h.kidTooHigh) / 10}% (handover ${Math.round(100 * h.kidAfterHandover)}%) kidPts ${Math.round(100 * h.kidPts)} | adult in±1 ${Math.round(100 * h.adWithin)}% reach ${h.adReachMedian}/${h.adReach90}`; });
    console.log(game, JSON.stringify(o), '\n   ', cells.join(' | '), '\n   ', hh.join(' || '));
  }
}
