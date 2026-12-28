// "Who is it?" played by simulated children through the SHARED level rule (src/dino/skill.js, the table's pick/adapt and
// its random-tapping signs) with the game's own ladder, skill spec and rushing sign (src/scenes/games/whois-deal.js).
// 300 runs × 30 games (3 a day) per child; in npm run check, about a second. It checks what the design asks
// (notes/games/pt2/who-is-it.md §2.2, §5; notes/games/whois.md):
//   - a random tapper (fast, mashing, or slow) never climbs: he stays at the bottom; a masher gets no stars, a quiet fast
//     one few;
//   - a "body-plan" child (knows the family, never the detail) is right first time on rung 0, and at most ~65 % from rung 1
//     on (a rung that gives him more is trivial); he does not reach the top;
//   - a "detail" child (knows every telling detail) climbs to the top;
//   - a child who finds each rung a bit harder settles in the middle; one who knows them all and taps at once (never
//     wrongly) climbs and keeps his stars (fast alone is not random).
// The table's signals are modelled as table.js measures them: active time only while the pictures are there (the look is
// busy) plus the digging; each pick a tap of his turn; the first pick's reaction time from the last picture; taps during
// the look or the found one's shine are taps while it was not his turn; the dig's sand is never taps.
import * as SK from '../src/dino/skill.js';
import { deal, FAMILY, MAX_LEVEL, SKILL, RUSH, rushSigns, calmAfter } from '../src/scenes/games/whois-deal.js';

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const OWN = [['trex', 4, 2, null], ['triceratops', 2, 1, null], ['brachiosaurus', 3, 2, null]];
const GATE = 1.2, POP = 0.5, LOCK = 1.2, SHINE = 2.2, DIG_SHINE = 4.2; // (as whois.js)

const anyLeft = (ch, tried, rnd) => { const left = ch.map((_, i) => i).filter((i) => !tried.has(i)); return left[Math.floor(rnd() * left.length)]; };
// t(rnd): seconds from the last picture to a pick; mash: taps a second while it is not his turn (the look, the shine)
const CHILDREN = {
  randomFast: { t: (r) => 0.2 + r() * 0.8, pick: (ch, sp, tried, r) => anyLeft(ch, tried, r) },
  masher: { t: (r) => 0.1 + r() * 0.4, mash: 3, pick: (ch, sp, tried, r) => anyLeft(ch, tried, r) },
  randomSlow: { t: (r) => 1 + r() * 3, pick: (ch, sp, tried, r) => anyLeft(ch, tried, r) },
  bodyPlan: { t: () => 3, pick: (ch, sp, tried, r) => { const fam = ch.map((s, i) => i).filter((i) => !tried.has(i) && FAMILY[ch[i]] === FAMILY[sp]); return fam.length ? fam[Math.floor(r() * fam.length)] : anyLeft(ch, tried, r); } },
  detail: { t: () => 2.5, pick: (ch, sp) => ch.indexOf(sp) },
  // (right first time 85 % at rung 0, 6 points less a rung: he should settle where he gets about two in three)
  harder: { t: () => 3, pick: (ch, sp, tried, r, lv) => (tried.size ? anyLeft(ch, tried, r) : r() < 0.85 - 0.06 * lv ? ch.indexOf(sp) : anyLeft(ch, new Set([ch.indexOf(sp)]), r)) },
  // (a child who knows them all but taps the moment the pictures come: never rushes a wrong one)
  quick: { t: () => 0.4, pick: (ch, sp) => ch.indexOf(sp) },
};

/** One game at a rung: the table's signals (as table.js _sigEnd builds them) and the rounds' log (as whois.js keeps it). */
function playGame(child, rung, explore, rnd, calm0) {
  const rounds = deal(rung, OWN, rnd), log = [], taps = [], reacts = [];
  let clock = 0, active = 0, right = 0, wrong = 0, extra = 0, first = [0, 0];
  const busy = (s) => { if (child.mash) for (let k = 0; k < child.mash * s; k++) taps.push({ t: clock + k / child.mash, ready: false }); clock += s; };
  for (const R of rounds) {
    const sp = R.target[0], ch = R.choices.map((p) => p[0]), tried = new Set(), sig = { kind: R.kind, wrong: 0, fast: false, rushed: false, done: true };
    if (R.kind === 'dig') { const d = 15 + rnd() * 10; clock += d; active += d; busy(POP); } // (digging: active, never taps)
    else busy(GATE + extra + POP);
    for (let k = 0; k < ch.length; k++) {
      const t = k ? (child.t2 ?? child.t)(rnd) + 0.3 : child.t(rnd);
      clock += t; active += t; taps.push({ t: clock, ready: true });
      if (!k) { reacts.push(t); sig.fast = t < RUSH; }
      const i = child.pick(ch, sp, tried, rnd, rung);
      if (ch[i] === sp) { right++; break; }
      tried.add(i); wrong++; sig.wrong++;
      if (!k && t < RUSH) { sig.rushed = true; extra = Math.min(1.8, extra + 0.5); }
      clock += LOCK; active += LOCK;
    }
    if (!sig.rushed) extra = Math.max(0, extra - 0.25);
    sig.first = sig.wrong === 0;
    if (R.kind !== 'dig') { first[0] += sig.first; first[1]++; }
    log.push(sig);
    busy(R.kind === 'dig' ? DIG_SHINE : SHINE);
  }
  const rt = SK.randomTapping({ taps, right, wrong, reacts, chance: SKILL.chance(rung) });
  const why = [...rt.why, ...rushSigns(log, calm0)];
  const sig = { rung, explore, done: true, t: +active.toFixed(1), err: wrong, right, hints: 0, acts: right + wrong, progress: 1, left: 'finished', struggle: false, random: why.length >= 2, why };
  return { sig, log, first };
}

let failed = false;
const ok = (name, cond, extra) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); if (!cond) failed = true; };
const RUNS = 300, GAMES = 30;
const res = {};
for (const [name, child] of Object.entries(CHILDREN)) {
  const finals = [], tops = [], first = Array.from({ length: MAX_LEVEL + 1 }, () => [0, 0]);
  let stars = 0, games = 0, randoms = 0;
  for (let run = 0; run < RUNS; run++) {
    const rnd = mulberry(run * 7919 + name.length), a = SK.fresh(SKILL.start({}));
    let calm = 6, top = 0, rung = 0;
    for (let gm = 0; gm < GAMES; gm++) {
      const p = SK.pick(a, SKILL, 1000 + Math.floor(gm / 3), rnd);
      rung = p.rung; top = Math.max(top, rung);
      const { sig, log, first: f } = playGame(child, rung, p.explore, rnd, calm);
      calm = calmAfter(log, calm);
      const r = SK.adapt(a, sig, SKILL);
      stars += r.star; games++; randoms += sig.random;
      first[rung][0] += f[0]; first[rung][1] += f[1];
    }
    finals.push(SK.pick(SK.clean(JSON.parse(JSON.stringify(a))), SKILL, 1000 + Math.floor((GAMES - 1) / 3), () => 1).rung); // (the rung his next game that day would get, without exploring)
    tops.push(top);
  }
  finals.sort((x, y) => x - y); tops.sort((x, y) => x - y);
  res[name] = { median: finals[RUNS >> 1], p90: finals[Math.floor(RUNS * 0.9)], top: tops[Math.floor(RUNS * 0.9)], stars: +(stars / games).toFixed(2), random: +(randoms / games).toFixed(2),
    first: first.map(([x, n]) => (n ? +(x / n).toFixed(2) : null)) };
}
const r = res;
// (a quiet random tapper, one tap 0.2–1 s after the pictures and nothing else, shows two signs in about four games of
// five: measured 28 Dec 2026, a star in 21 % of his games; he never climbs, which is what matters most)
ok('a random tapper (fast, one tap a pick) never climbs and gets a star in at most 25 % of games', r.randomFast.p90 === 0 && r.randomFast.top <= 1 && r.randomFast.stars <= 0.25, JSON.stringify(r.randomFast));
ok('a masher (taps during the looks too) never climbs and gets a star in at most 5 % of games', r.masher.p90 === 0 && r.masher.top <= 1 && r.masher.stars <= 0.05, JSON.stringify(r.masher));
ok('a random tapper (slow) stays at the bottom (rung 0, 1 at most for one in ten)', r.randomSlow.median === 0 && r.randomSlow.p90 <= 1, JSON.stringify(r.randomSlow));
ok('a body-plan child: right first time on rung 0 (quick rounds), at most 65 % from rung 1 on (no rung is trivial); he does not reach the top',
  r.bodyPlan.first[0] === 1 && r.bodyPlan.first.slice(1).every((f) => f == null || f <= 0.65) && r.bodyPlan.p90 < MAX_LEVEL, JSON.stringify(r.bodyPlan));
ok('a detail child climbs to the top, with his stars', r.detail.median === MAX_LEVEL && r.detail.stars >= 0.95, JSON.stringify(r.detail));
ok('a child who finds each rung a bit harder settles in the middle', r.harder.median >= 1 && r.harder.median <= MAX_LEVEL - 2, JSON.stringify(r.harder));
ok('a child who knows them all and taps at once (never a wrong one) still climbs to the top and keeps his stars (fast alone is not random)', r.quick.median === MAX_LEVEL && r.quick.stars >= 0.95, JSON.stringify(r.quick));
// the pieces: the rushing sign, the calm count, the first rung from older records, the spec
const R0 = { rushed: false, fast: false, done: true };
ok('rushing sign: a rushed round; a fast pick soon after one; never for calm fast picks',
  rushSigns([{ ...R0, rushed: true }]).length === 1 && rushSigns([{ ...R0, fast: true }], 2).length === 1 && rushSigns([{ ...R0, fast: true }, { ...R0, fast: true }], 6).length === 0
    && calmAfter([{ ...R0, rushed: true }, R0], 6) === 1 && calmAfter([R0, R0], 6) === 8, '');
ok('the first rung of an old lab save: the higher of wave 1\'s level, whose shadow\'s and the fossil digs / 2 − 1',
  SKILL.start({}) === 0 && SKILL.start({ shadow: { level: 2 } }) === 2 && SKILL.start({ fossil: { n: 9 } }) === 3 && SKILL.start({ whois: { level: 9 } }) === MAX_LEVEL, '');
ok('the spec: a blind tapper hits 1/2 with 3 pictures, 2/5 with 4; longer games and more mistakes allowed at 4 rounds',
  SKILL.chance(0) === 0.5 && SKILL.chance(MAX_LEVEL) === 0.4 && SKILL.E(0) === 2 && SKILL.E(MAX_LEVEL) === 3 && SKILL.T(MAX_LEVEL) > SKILL.T(0), '');
console.log(`whois-sim: ${failed ? 'FAILED' : 'ok'}`);
process.exit(failed ? 1 : 0);
