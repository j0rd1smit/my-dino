// "Who is it?" played by simulated children through the SHARED level rule (src/dino/skill.js, the table's pick/adapt and
// its random-tapping signs) with the game's own ladder, skill spec and rushing sign (src/scenes/games/whois-deal.js).
// 300 runs × 30 games (3 a day) per child; in npm run check, about a second. It checks what the design asks
// (notes/games/pt2/who-is-it.md §2.2, §5; notes/games/whois.md):
//   - a random tapper (fast, mashing, or slow) never climbs: he stays at the bottom; a masher gets no stars, a quiet fast
//     one few;
//   - a "body-plan" child (knows the family, never the detail) is right first time on the rungs with no look-alike (0–2
//     since #189), and at most ~65 % from the first with one (a rung that gives him more is trivial); he does not reach the top;
//   - a "detail" child (knows every telling detail: a grown-up) climbs to the top, in about 18 games;
//   - a child who finds each rung a bit harder settles in the middle; one who knows them all and taps at once (never
//     wrongly) climbs and keeps his stars (fast alone is not random).
// The table's signals are modelled as table.js measures them: active time only while the pictures are there (the look is
// busy) plus the digging; each pick a tap of his turn; the first pick's reaction time from the last picture; taps during
// the look or the found one's shine are taps while it was not his turn; the dig's sand is never taps; the game's adjust
// (a game with more digs scaled to one dig's time, a wrong pick never up) and its played well (#214).
// Since #189 also the ladder itself (15 rungs, the first ladder's rungs where OLD_TO_NEW puts them, the floor as easy as
// before, the dig's new knobs) and the layout of 2 to 6 pictures.
import * as SK from '../src/dino/skill.js';
import { deal, FAMILY, MAX_LEVEL, SKILL, RUSH, rushSigns, calmAfter, LEVELS, OLD_TO_NEW, near, close, far } from '../src/scenes/games/whois-deal.js';
import { arrange, digArgs } from '../src/scenes/games/whois.js';

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const OWN = [['trex', 4, 2, null], ['triceratops', 2, 1, null], ['brachiosaurus', 3, 2, null]];
const GATE = 1.2, POP = 0.5, LOCK = 1.2, SHINE = 2.2, DIG_SHINE = 4.2, DIG_T = 20; // (as whois.js; DIG_T: what a dig adds to a game's time, its adjust)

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
  // (the game's own adjust, whois.js: a game with more digs is scaled to a one-dig game's time, and a wrong pick never moves him up)
  const k = rounds.filter((x) => x.kind === 'dig').length, one = SKILL.T(rung), t = k > 1 ? active * one / (one + DIG_T * (k - 1)) : active;
  const sig = { rung, explore, done: true, t: +t.toFixed(1), active: +active.toFixed(1), err: wrong, right, hints: 0, acts: right + wrong, progress: 1, left: 'finished', struggle: false, random: why.length >= 2, why, noUp: wrong > 0 };
  SK.playedWell(sig, SKILL, { g: { log } }); // (as the table does, with itself as the context: its game's rounds)
  return { sig, log, first };
}

let failed = false;
const ok = (name, cond, extra) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); if (!cond) failed = true; };
const RUNS = 300, GAMES = 30;
const res = {};
for (const [name, child] of Object.entries(CHILDREN)) {
  const finals = [], tops = [], reach = [], first = Array.from({ length: MAX_LEVEL + 1 }, () => [0, 0]);
  let stars = 0, games = 0, randoms = 0;
  for (let run = 0; run < RUNS; run++) {
    const rnd = mulberry(run * 7919 + name.length), a = SK.fresh(SKILL.start({}));
    let calm = 6, top = 0, rung = 0, at = Infinity;
    for (let gm = 0; gm < GAMES; gm++) {
      const p = SK.pick(a, SKILL, 1000 + Math.floor(gm / 3), rnd);
      rung = p.rung; top = Math.max(top, rung); if (rung === MAX_LEVEL && at === Infinity) at = gm + 1;
      const { sig, log, first: f } = playGame(child, rung, p.explore, rnd, calm);
      calm = calmAfter(log, calm);
      const r = SK.adapt(a, sig, SKILL);
      stars += r.star; games++; randoms += sig.random;
      first[rung][0] += f[0]; first[rung][1] += f[1];
    }
    finals.push(SK.pick(SK.clean(JSON.parse(JSON.stringify(a))), SKILL, 1000 + Math.floor((GAMES - 1) / 3), () => 1).rung); // (the rung his next game that day would get, without exploring)
    tops.push(top); reach.push(at);
  }
  finals.sort((x, y) => x - y); tops.sort((x, y) => x - y); reach.sort((x, y) => x - y);
  res[name] = { median: finals[RUNS >> 1], p90: finals[Math.floor(RUNS * 0.9)], top: tops[Math.floor(RUNS * 0.9)], stars: +(stars / games).toFixed(2), random: +(randoms / games).toFixed(2),
    reach: reach[RUNS >> 1], reach90: reach[Math.floor(RUNS * 0.9)], first: first.map(([x, n]) => (n ? +(x / n).toFixed(2) : null)) };
}
const r = res;
// (a quiet random tapper, one tap 0.2–1 s after the pictures and nothing else, shows two signs in about four games of
// five: measured 28 Dec 2026, a star in 21 % of his games; he never climbs, which is what matters most)
ok('a random tapper (fast, one tap a pick) never climbs and gets a star in at most 25 % of games', r.randomFast.p90 === 0 && r.randomFast.top <= 1 && r.randomFast.stars <= 0.25, JSON.stringify(r.randomFast));
ok('a masher (taps during the looks too) never climbs and gets a star in at most 5 % of games', r.masher.p90 === 0 && r.masher.top <= 1 && r.masher.stars <= 0.05, JSON.stringify(r.masher));
// (#189: the floor has 2 pictures, where a blind pick is right half the time: one wrong pick is played well there, not a
// rushed one; a slow random picker is paid in half his games, 37 % at the first ladder's floor of 3 pictures)
ok('a random tapper (slow) stays at the bottom (rung 0, 1 at most for one in ten), and gets a star in at most 55 % of games', r.randomSlow.median === 0 && r.randomSlow.p90 <= 1 && r.randomSlow.stars <= 0.55, JSON.stringify(r.randomSlow));
// (the rungs with no look-alike among the pictures: 0–2 since #189)
const plain = LEVELS.map((L, i) => (L.near || L.close ? -1 : i)).filter((i) => i >= 0), lastPlain = Math.max(...plain);
ok(`a body-plan child: right first time on the rungs with no look-alike (0–${lastPlain}: quick rounds), at most 65 % from rung ${lastPlain + 1} on (no rung is trivial); he does not reach the top`,
  plain.every((i) => r.bodyPlan.first[i] === 1) && r.bodyPlan.first.slice(lastPlain + 1).every((f) => f == null || f <= 0.65) && r.bodyPlan.p90 < MAX_LEVEL, JSON.stringify(r.bodyPlan));
// (#189: a grown-up who knows every telling detail; the ladder's 15 rungs in about 18 games, 6 days of 3, with the gallop)
ok('a detail child climbs to the top, with his stars, by his 20th game (median; 24th for nine in ten)', r.detail.median === MAX_LEVEL && r.detail.stars >= 0.95 && r.detail.reach <= 20 && r.detail.reach90 <= 24, JSON.stringify(r.detail));
ok('a child who finds each rung a bit harder settles in the middle', r.harder.median >= 1 && r.harder.median <= MAX_LEVEL - 2, JSON.stringify(r.harder));
ok('a child who knows them all and taps at once (never a wrong one) still climbs to the top and keeps his stars (fast alone is not random)', r.quick.median === MAX_LEVEL && r.quick.stars >= 0.95, JSON.stringify(r.quick));
// the pieces: the rushing sign, the calm count, the first rung from older records, the spec
const R0 = { rushed: false, fast: false, done: true };
ok('rushing sign: a rushed round; a fast pick soon after one; never for calm fast picks',
  rushSigns([{ ...R0, rushed: true }]).length === 1 && rushSigns([{ ...R0, fast: true }], 2).length === 1 && rushSigns([{ ...R0, fast: true }, { ...R0, fast: true }], 6).length === 0
    && calmAfter([{ ...R0, rushed: true }, R0], 6) === 1 && calmAfter([R0, R0], 6) === 8, '');
ok('the first rung of an old lab save: the higher of wave 1\'s level, whose shadow\'s and the fossil digs / 2 − 1, on the first ladder, mapped onto this one (#189: 0 → 1, 2 → 5, 3 → 6, 6 → 11); a save with none: the floor',
  SKILL.start({}) === 0 && SKILL.start({ shadow: { level: 0 } }) === 1 && SKILL.start({ shadow: { level: 2 } }) === 5 && SKILL.start({ fossil: { n: 9 } }) === 6 && SKILL.start({ whois: { level: 9 } }) === 11 && SKILL.start({ whois: { level: 0 } }) === 1, '');
ok('the spec: a blind tapper hits 2/3 with 2 pictures, 1/2 with 3, 2/5 with 4, 2/7 with 6; longer games and more mistakes allowed at 4 rounds (E stays 3 with 5 and 6 pictures)',
  SKILL.chance(0) === 2 / 3 && SKILL.chance(1) === 0.5 && SKILL.chance(10) === 0.4 && SKILL.chance(MAX_LEVEL) === 2 / 7 && SKILL.E(0) === 2 && SKILL.E(10) === 3 && SKILL.E(MAX_LEVEL) === 3
    && LEVELS.every((L, i) => i === 0 || SKILL.T(i) >= SKILL.T(i - 1)) && SKILL.T(MAX_LEVEL) > SKILL.T(0), '');
// the ladder itself (#189, notes/games/pt3/levels.md 3.1): 15 rungs; the floor at least as easy as the first ladder's
// (2 pictures, far apart, a plain shadow, the dig whole, upright, in the middle); each rung of the first ladder is where
// OLD_TO_NEW puts it, as it was (its pictures, rounds, clues, bushes and dig, the dig's pictures those it dealt), only with
// the new rungs' knobs below it (the dig's place, a kid's skeleton); each rung one knob more than the one below
{
  const OLD = [ // (the first ladder, whois-deal.js until #189)
    { n: 3, near: 0, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: { tilt: 8 } },
    { n: 3, near: 1, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: { tilt: 15 } },
    { n: 3, near: 1, close: 0, rounds: 3, kinds: ['bush', 'shadow'], cover: 0.25, dig: { tilt: 12, missing: 0.15 } },
    { n: 3, near: 1, close: 0, rounds: 3, kinds: ['baby', 'peek', 'mirror', 'bush'], cover: 0.25, dig: { tilt: 35 } },
    { n: 3, near: 2, close: 0, rounds: 3, kinds: ['close', 'peekTail', 'bush', 'baby'], cover: 0.5, dig: { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 } },
    { n: 4, near: 2, close: 0, rounds: 4, kinds: ['close', 'peekTail', 'bush', 'baby', 'mirror'], cover: 0.5, dig: { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 } },
    { n: 4, near: 1, close: 1, rounds: 4, kinds: ['close', 'peekTail', 'bush', 'baby', 'mirror'], cover: 0.5, dig: { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 } },
  ];
  const pics = (L) => `${L.n},${L.near},${L.close}`, strip = (L) => { const { dig: { choices, place, stage, ...dig }, bushFlip, ...rest } = L; return JSON.stringify({ ...rest, dig }); };
  const map = OLD_TO_NEW[1], bad = [];
  OLD.forEach((O, i) => {
    const N = LEVELS[map[i]];
    if (strip(N) !== JSON.stringify(O)) bad.push(`first ladder ${i} → ${map[i]}: ${strip(N)}`);
    if (pics(LEVELS[N.dig.choices]) !== pics(OLD[Math.max(0, i - 1)])) bad.push(`${map[i]}'s dig pictures`);
    if (!!N.bushFlip !== i >= 4) bad.push(`${map[i]}'s bush flip`);
  });
  const L0 = LEVELS[0], d0 = deal(0, OWN, mulberry(3), [], { digs: 3 });
  const floor = L0.n === 2 && !L0.near && !L0.close && L0.kinds.join() === 'shadow' && !L0.cover && L0.dig.tilt === 0 && !L0.dig.missing && !L0.dig.place && L0.dig.stage == null
    && d0.every((R) => R.choices.length === 2 && R.ob.tilt === 0 && !R.ob.missing && R.ob.dx == null && !R.ob.mirror && R.ob.stage == null && R.choices.every((p) => p[0] === R.target[0] || far(p[0], R.target[0])));
  const knobs = (L) => [L.n, L.near, L.close, L.rounds, L.kinds.join(), L.cover, !!L.bushFlip, JSON.stringify(L.dig)];
  const steps = LEVELS.slice(1).map((L, i) => knobs(L).filter((k, j) => k !== knobs(LEVELS[i])[j]).length);
  // (the place and stage knobs dealt: from rung 2 a dig anywhere in the patch, scaled, either way round; a kid's skeleton 7–11, a baby's 12–14)
  const dealt = LEVELS.map((_, r) => deal(r, OWN, mulberry(50 + r), [], { digs: 3 }).filter((R) => R.kind === 'dig').map((R) => R.ob));
  const place = dealt.every((obs, r) => obs.every((ob) => (r >= 2 ? Math.abs(ob.dx) <= 0.12 && Math.abs(ob.dy) <= 0.12 && ob.scale >= 0.85 && ob.scale <= 1 && typeof ob.mirror === 'boolean' : ob.dx == null && ob.mirror == null)))
    && dealt.slice(2).flat().some((ob) => ob.mirror) && dealt.slice(2).flat().some((ob) => !ob.mirror);
  const stage = dealt.every((obs, r) => obs.every((ob) => ob.stage === (r >= 12 ? 0 : r >= 7 ? 1 : undefined)));
  // (the dig's box in the patch, on a wide patch and a narrow one: build() fits the bones into it; a bush may stand either
  // side only where the first ladder's rung 4 and up let it, rungs 9 and up)
  // (its size: the deal's scale, and a kid's skeleton 0.88 of a grown-up's, a baby's 0.75)
  const sized = [0.85, 0.9, 1].every((scale) => [[undefined, 1], [2, 1], [1, 0.88], [0, 0.75]].every(([stage, k]) => { const [, , bw, bh] = digArgs(600, 300, { ob: { scale, stage }, key: 'head' }).box; return Math.abs(bw - 600 * 0.84 * scale * k) < 1e-6 && Math.abs(bh - 300 * 0.8 * scale * k) < 1e-6; }));
  const boxIn = sized && dealt.flat().every((ob) => [[600, 300], [300, 300], [700, 260]].every(([w, h]) => { const [x, y, bw, bh] = digArgs(w, h, { ob, key: 'head' }).box; return x >= -1e-9 && y >= -1e-9 && x + bw <= w + 1e-9 && y + bh <= h + 1e-9; }));
  const bushes = LEVELS.map((_, r) => Array.from({ length: 30 }, (_, k) => deal(r, OWN, mulberry(900 + r * 31 + k))).flat().filter((R) => R.kind === 'bush'));
  const flip = bushes.every((b, r) => LEVELS[r].bushFlip || b.every((R) => !R.ob.flip)) && bushes.slice(9).flat().some((R) => R.ob.flip) && bushes.slice(4, 9).flat().length > 20;
  ok('the ladder (#189): 15 rungs; the floor at least as easy as before (2 pictures far apart, a plain shadow, the dig whole, upright, in the middle); each rung of the first ladder where OLD_TO_NEW puts it, as it was but for the new knobs below it; the dig anywhere in the patch (never out of it) and either way round from rung 2, a kid\'s skeleton from 7, a baby\'s from 12; a bush either side from 9 as before; the top 6 pictures; never two knobs at once where the design adds one (rungs 2, 4, 7, 8, 12)',
    LEVELS.length === 15 && !bad.length && floor && place && stage && boxIn && flip && LEVELS[14].n === 6 && LEVELS[13].n === 5 && LEVELS[13].close === 2 && [2, 4, 7, 8, 12].every((r) => steps[r - 1] <= 2) && steps.every((k) => k >= 1),
    JSON.stringify({ bad, floor, place, stage, boxIn, flip, steps }));
}
// the layout of 2 to 6 pictures (#189: 2 at the floor, 5 and 6 at the top) on the boards of a phone (both ways), a small
// tablet and a big one: the pictures and the clue inside the board, none over another; with 5 and 6 pictures at least
// 72 px on a phone, 100 on a tablet (the browser's floor for 3 and 4 is 72 and 120: these are a grown-up's rungs). An
// upright phone: two rows of three, not a row of 48 px pictures
{
  const bad = [], sizes = [];
  for (const [w, h] of [[600, 280], [520, 300], [760, 420], [1000, 560], [340, 520], [780, 870]]) {
    for (let n = 2; n <= 6; n++) for (const dig of [false, true]) {
      const A = arrange(w, h, n, 2, dig), boxes = [...Array(n).keys()].map((i) => [...A.cards(i), A.c, A.c]), clue = [A.fx, A.fy, A.fw, A.fh];
      const over = (p, q) => p[0] < q[0] + q[2] - 0.5 && q[0] < p[0] + p[2] - 0.5 && p[1] < q[1] + q[3] - 0.5 && q[1] < p[1] + p[3] - 0.5;
      const inside = (q) => q[0] >= -0.5 && q[1] >= -0.5 && q[0] + q[2] <= w + 0.5 && q[1] + q[3] <= h + 0.5;
      if (![...boxes, clue].every(inside) || boxes.some((b, i) => over(b, clue) || boxes.some((o, j) => j > i && over(b, o)))) bad.push(`${w}×${h} ${n}${dig ? ' dig' : ''}`);
      if (n >= 5 && A.c < (Math.min(w, h) < 450 ? 72 : 100)) bad.push(`${w}×${h} ${n}: ${A.c.toFixed(0)} px`);
      const lines = Object.values(Object.groupBy(boxes, (q) => Math.round(q[1]))); // (a row of pictures under the clue is centred, a short last row too)
      if (lines.length > 1 && boxes.every((q) => q[1] > A.fy + A.fh - 1) && lines.some((l) => Math.abs((l[0][0] + l.at(-1)[0] + A.c) / 2 - w / 2) > 1)) bad.push(`${w}×${h} ${n}: a row off centre`);
      if (n === 6 && !dig) sizes.push(`${w}×${h}: ${A.c.toFixed(0)}`);
    }
  }
  ok(`the layout of 2–6 pictures: inside the board, none over another or the clue, two rows under it each centred; 5 and 6 at least 72 px on a phone, 100 on a tablet (6 pictures: ${sizes.join(', ')} px)`, !bad.length, JSON.stringify(bad));
}
console.log(`whois-sim: ${failed ? 'FAILED' : 'ok'}`);
process.exit(failed ? 1 : 0);
