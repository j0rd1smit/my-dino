// "Who is it?" (src/scenes/games/whois-deal.js) played by simulated children, 30 games each, many runs (in npm run check).
// Checks the ladder does what the design asks (notes/games/pt2/who-is-it.md §2.2, §5):
//   - a random tapper (fast or slow) never climbs: he stays at the bottom;
//   - a "body-plan" child (knows the family, never the detail) is right first time on level 0, and at most ~60 % from
//     level 1 on (a level that gives him more is trivial);
//   - a "detail" child (knows every telling detail) climbs to the top;
//   - a child who finds each level a bit harder settles in the middle; one who knows them all and taps at once climbs.
import { deal, moveLevel, scoreRound, FAMILY, MAX_LEVEL } from '../src/scenes/games/whois-deal.js';

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const OWN = [['trex', 4, 2, null], ['triceratops', 2, 1, null], ['brachiosaurus', 3, 2, null]];

/** One round played by a child: returns its signals. pick(choices, target, tried, rnd) → index; t: seconds to the first pick. */
function play(R, child, rnd, level) {
  const sp = R.target[0], ch = R.choices.map((p) => p[0]), tried = new Set(), t = child.t(rnd), sig = { kind: R.kind, wrong: 0, fast: t < 0.7, rushed: false, t, done: true };
  for (let k = 0; k < ch.length; k++) {
    const i = child.pick(ch, sp, tried, rnd, level);
    if (ch[i] === sp) break;
    tried.add(i); sig.wrong++;
    if (k === 0 && sig.t < 0.7) sig.rushed = true;
  }
  sig.first = sig.wrong === 0;
  return sig;
}
const anyLeft = (ch, tried, rnd) => { const left = ch.map((_, i) => i).filter((i) => !tried.has(i)); return left[Math.floor(rnd() * left.length)]; };
const CHILDREN = {
  randomFast: { t: (r) => 0.2 + r() * 0.8, pick: (ch, sp, tried, r) => anyLeft(ch, tried, r) },
  randomSlow: { t: (r) => 1 + r() * 3, pick: (ch, sp, tried, r) => anyLeft(ch, tried, r) },
  bodyPlan: { t: () => 3, pick: (ch, sp, tried, r) => { const fam = ch.map((s, i) => i).filter((i) => !tried.has(i) && FAMILY[ch[i]] === FAMILY[sp]); return fam.length ? fam[Math.floor(r() * fam.length)] : anyLeft(ch, tried, r); } },
  detail: { t: () => 2.5, pick: (ch, sp) => ch.indexOf(sp) },
  // (right first time 85 % at level 0, 6 points less a level: he should settle where he gets about two in three)
  harder: { t: () => 3, pick: (ch, sp, tried, r, lv) => (tried.size ? anyLeft(ch, tried, r) : r() < 0.85 - 0.06 * lv ? ch.indexOf(sp) : anyLeft(ch, new Set([ch.indexOf(sp)]), r)) },
  // (a child who knows them all but taps the moment the pictures come: never rushes a wrong one)
  quick: { t: () => 0.4, pick: (ch, sp) => ch.indexOf(sp) },
};

let failed = false;
const ok = (name, cond, extra) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); if (!cond) failed = true; };
const RUNS = 300, GAMES = 30;
const res = {};
for (const [name, child] of Object.entries(CHILDREN)) {
  const finals = [], first = Array.from({ length: MAX_LEVEL + 1 }, () => [0, 0]);
  for (let run = 0; run < RUNS; run++) {
    const rnd = mulberry(run * 7919 + name.length), rec = { level: 0, recent: [], quitClean: 0 };
    for (let gm = 0; gm < GAMES; gm++) {
      const rounds = deal(rec.level, OWN, rnd), log = [];
      for (const R of rounds) { const s = play(R, child, rnd, rec.level); log.push(s); if (R.kind !== 'dig') { first[rec.level][0] += s.first; first[rec.level][1]++; } }
      moveLevel(rec, log);
    }
    finals.push(rec.level);
  }
  finals.sort((a, b) => a - b);
  res[name] = { median: finals[RUNS >> 1], p90: finals[Math.floor(RUNS * 0.9)], p10: finals[Math.floor(RUNS * 0.1)], first: first.map(([a, n]) => (n ? +(a / n).toFixed(2) : null)) };
}
const r = res;
ok('a random tapper (fast: rushing is not scored) never climbs', r.randomFast.p90 === 0, JSON.stringify(r.randomFast));
ok('a random tapper (slow) stays at the bottom (level 0, 1 at most for one in ten)', r.randomSlow.median === 0 && r.randomSlow.p90 <= 1, JSON.stringify(r.randomSlow));
ok('a body-plan child: right first time on level 0 (quick rounds), at most 65 % from level 1 on (no level is trivial); he does not reach the top', r.bodyPlan.first[0] === 1 && r.bodyPlan.first.slice(1).every((f) => f == null || f <= 0.65) && r.bodyPlan.p90 < MAX_LEVEL, JSON.stringify(r.bodyPlan));
ok('a detail child climbs to the top', r.detail.median === MAX_LEVEL, JSON.stringify(r.detail));
ok('a child who finds each level a bit harder settles in the middle', r.harder.median >= 1 && r.harder.median <= MAX_LEVEL - 2, JSON.stringify(r.harder));
ok('a child who knows them all and taps at once (never a wrong one) still climbs to the top', r.quick.median === MAX_LEVEL, JSON.stringify(r.quick));
// (a scored round is never above 1 or below 0; rushing is never scored)
ok('scores', scoreRound({ wrong: 0, t: 2 }) === 1 && scoreRound({ wrong: 1, t: 2 }) === 0.25 && scoreRound({ wrong: 0, rushed: true }) === null && scoreRound({ wrong: 0, t: 12 }) === 0.5 && scoreRound({ wrong: 0, asked: true, t: 2 }) === 0.25 && scoreRound({ kind: 'dig', wrong: 0, t: 2 }) === 0.75, '');
console.log(`whois-sim: ${failed ? 'FAILED' : 'ok'}`);
process.exit(failed ? 1 : 0);
