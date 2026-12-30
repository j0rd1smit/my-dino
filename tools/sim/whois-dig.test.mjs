// Who is it?: the digs come at random rounds and in a random number (owner's play test 3: "always 2 shadows first and
// then 1 dig: this should be random … not just a random location also a random amount, sometimes 1/3 sometimes 2/3").
// (The dig's rules are in tools/sim/whois-rules.test.mjs, with the sand rebuilt from the drawing; the real sand's pixels stay a
// browser step, tools/smoke-games-whois.mjs.)
import { check } from './t.mjs';
const D = await import('../../src/scenes/games/whois-deal.js');
let r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
const at = new Set(), counts = {}, firstKinds = new Set();
for (let i = 0; i < 200; i++) {
  const g = D.deal(0, [], rnd), k = g.filter((x) => x.kind === 'dig').length;
  g.forEach((x, j) => x.kind === 'dig' && at.add(j));
  const q = D.deal(6, [], rnd).find((x) => x.kind !== 'dig'); if (q) firstKinds.add(q.kind); // (rung 6, the first ladder's 3: baby, peek, mirror, bush)
  counts[k] = (counts[k] ?? 0) + 1;
}
const four = D.deal(11, [], rnd).length; // (rung 11, the first ladder's 6: 4 rounds)
check(`who is it: wherever the digs fall, a game's first quick clue is its level's newest kind (rung 6, 200 games: ${[...firstKinds].join(', ')})`,
  firstKinds.size === 1 && firstKinds.has('baby'));
check(`who is it: the digs come at any round and in any number, one to all (200 deals at level 0: digs per game ${JSON.stringify(counts)}, at rounds ${[...at].sort().join(', ')})`,
  [0, 1, 2].every((j) => at.has(j)) && counts[1] > 30 && counts[2] > 30 && counts[3] > 30 && !counts[0] && four === 4);
const one = D.deal(2, [], rnd, [], { digs: 1, at: 'last' }), first = D.deal(2, [], rnd, [], { digs: 1, at: 'first' });
check('who is it: a test can still deal one dig, last or first', one.filter((x) => x.kind === 'dig').length === 1 && one.at(-1).kind === 'dig' && first[0].kind === 'dig' && first.filter((x) => x.kind === 'dig').length === 1);
