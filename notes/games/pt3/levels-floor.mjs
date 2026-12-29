// The memory floor with the toddler house rule "always take turns" (a pair does not give another turn, for both players).
import * as M from './levels-mem.mjs';
import { KIDS } from './levels-memsim.mjs';
const R = M.rng(13), N = 4000;
function game(kidP, P, pairs, hisFirst, alt) {
  const g = M.deal(pairs, R), n = g.faces.length, kid = { M: M.mind(n), P: kidP }, dino = { M: M.mind(n), P };
  const bl = { turns: 0, n1: 0, n1o: 0, n1x: 0, n1xo: 0, n2: 0, n2o: 0, n3: 0, n4: 0 };
  let who = hisFirst ? 0 : 1, guard = 0;
  while (!M.over(g) && guard++ < 2000) {
    const [a, b] = who === 0 ? M.turn(g, [kid, dino], R, { bot: false, bl: { ...bl } }) : M.turn(g, [dino, kid], R, { bot: true, bl });
    const pair = M.settle(g, who, a, b);
    if (alt || !pair) who = 1 - who;
  }
  return Math.sign(g.score[0] - g.score[1]);
}
for (const pairs of [3, 4, 5, 6]) for (const alt of [false, true]) {
  const out = [];
  for (const k of ['no memory', 'toddler (3)', 'older toddler (4)', 'child (6)', 'adult']) { let p = 0; for (let i = 0; i < N; i++) { const r = game(KIDS[k], { ...M.MEM_RUNGS[0], pairs }, pairs, i % 2 === 0, alt); p += r > 0 ? 1 : r === 0 ? 0.5 : 0; } out.push(`${k} ${Math.round(100 * p / N)}`); }
  console.log(`${pairs} pairs, ${alt ? 'always take turns' : 'a pair plays again '}:`, out.join(' | '));
}
console.log('-- always take turns, with the stronger bots of the ladder');
for (const [r, pairs] of [[2, 6], [3, 6], [4, 8], [6, 8], [8, 10]]) {
  const out = [];
  for (const k of ['no memory', 'toddler (3)', 'older toddler (4)', 'child (6)', 'adult']) { let p = 0; for (let i = 0; i < N; i++) { const res = game(KIDS[k], { ...M.MEM_RUNGS[r], pairs }, pairs, i % 2 === 0, true); p += res > 0 ? 1 : res === 0 ? 0.5 : 0; } out.push(`${k} ${Math.round(100 * p / N)}`); }
  console.log(`rung ${r} bot, ${pairs} pairs, always take turns:`, out.join(' | '));
}
