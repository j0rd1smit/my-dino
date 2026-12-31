// The shared level rule of the games he plays alone (src/dino/skill.js) against simulated children (notes/games/pt2/skill.md
// section 4). Pure and seeded, about a second; part of `npm run check`: it exits non-zero when a pass criterion fails.
//   node tools/skill-sim.mjs        (V=1: every child's numbers; SEED=k: other children of the same kinds, 7 the default)
// Honest limit: the simulated child is built from the same ideas as the score (slower and more mistakes when it is too
// hard), so this proves the rule is stable, fast and hard to game, not that a game's T and E fit a real child: those come
// from the owner's play tests.
import * as S from '../src/dino/skill.js';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// (each simulated child its own stream, from SEED and its place in KIDS: a change to one child's games does not redraw
// the others; the review of 858cfa6, where one shared stream moved the quitter's numbers by a few points with any change
// before it)
const SEED = +(process.env.SEED ?? 7);
let R = rng(SEED);
const gauss = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
const poisson = (l) => { let k = 0, p = Math.exp(-l), s = p; const u = R(); while (u > s && k < 50) { k++; p *= l / k; s += p; } return k; };
const lg = (x) => 1 / (1 + Math.exp(-x));
const pc = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

let failed = 0;
const check = (name, ok, extra = '') => { if (!ok || process.env.V) console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${extra}`); if (!ok) failed++; };

// ---------------------------------------------------------------- 1. the pieces, one by one
{
  const a = S.fresh();
  check('a new record starts at rung 0, unsure', a.lv === 0 && a.sd === S.DEF.sd0 && a.last == null);
  const c = S.clean({ lv: 3.2, sd: 'x', ys: [0.2, 'a', 0.4], cap: 2 });
  check('clean() keeps a known level (a little unsure) and drops junk', c.lv === 3.2 && c.sd === 0.8 && c.ys.length === 2 && c.cap === 2, JSON.stringify(c));
  check('clean() of nothing or junk is a fresh record', S.clean(null).lv === 0 && S.clean('x').sd === S.DEF.sd0);
  const d = S.clean({ lv: 3, sd: 0.5, day: 100, cap: 3 }); S.decay(d, 114);
  check('two weeks away: one rung lower, less sure, the tired cap forgotten', Math.abs(d.lv - 2) < 1e-9 && d.sd > 0.5 && d.cap == null && d.day === 114, JSON.stringify(d));
  const spec = { top: 6, T: () => 30, E: () => 3 };
  check('nothing played and left: no information', S.score({ done: false, acts: 1, t: 60 }, spec).w === 0 && S.score({ done: false, acts: 9, t: 60, left: 'night' }, spec).w === 0);
  check('left within 10 s of play, not stuck: no information; stuck: too hard (#183)', S.score({ done: false, acts: 6, t: 8 }, spec).w === 0 && S.score({ done: false, acts: 6, t: 8, struggle: true }, spec).y === -0.7);
  // how it ended (#216): the wrong game, bored, called away and the friend's step change nothing; a long try with hints and
  // little done is too hard, also with one step; a game that scaled its t (who is it's digs): the real seconds count
  const E = (sig) => S.ending(sig, spec);
  check('how a game ended (#216): the wrong game, bored, called away (the sweep, the night), the friend\'s step (not stuck): no change; struggled: down',
    E({ done: false, acts: 1, t: 4 }) === 'wrong' && E({ done: false, acts: 6, t: 8 }) === 'wrong' && E({ done: false, acts: 6, t: 40 }) === 'bored' && S.score({ done: false, acts: 6, t: 40 }, spec).w === 0
    && E({ done: false, acts: 9, t: 60, struggle: true, left: 'sweep' }) === 'away' && E({ done: false, acts: 9, t: 60, struggle: true, left: 'night' }) === 'away'
    && E({ done: true, helped: true, rung: 1, t: 10 }) === 'helped' && S.score({ done: true, helped: true, rung: 1, t: 10, err: 0, hints: 0 }, spec).w === 0
    && E({ done: false, acts: 1, t: 50, hints: 2, progress: 0.1 }) === 'struggled' && E({ done: false, acts: 1, t: 50, hints: 2, progress: 0.6 }) !== 'struggled' && E({ done: false, acts: 1, t: 20, hints: 2, progress: 0.1 }) === 'wrong'
    && E({ done: false, acts: 6, t: 8, active: 18 }) === 'bored' && E({ done: false, acts: 6, t: 30, behind: true }) === 'struggled' && E({ done: false, acts: 1, t: 30, behind: true }) === 'wrong');
  // (each threshold just under and just over: QUICK 10 s, LONG 30 s, PAUSE_X 2; a long try is also half the game's T: a
  // jigsaw of 150 s is not long at 60 s; a turn game's "wrong game" counts its own seconds, the dinosaur's turns too, D3)
  const long = { top: 6, T: () => 150, E: () => 3 };
  check('the thresholds (#216): QUICK 10 s (9.5 the wrong game, 10.5 bored), LONG 30 s (stuck after one step: 29 s the wrong game, 31 s struggled), half of T (60 s of a 150 s game with a hint and little done: bored), PAUSE_X 2 (a 10 s pause: 19.5 s no, 20.5 s counts)',
    E({ done: false, acts: 3, active: 9.5 }) === 'wrong' && E({ done: false, acts: 3, active: 10.5 }) === 'bored'
    && E({ done: false, acts: 1, active: 29, struggle: true }) === 'wrong' && E({ done: false, acts: 1, active: 31, struggle: true }) === 'struggled'
    && S.ending({ done: false, acts: 3, active: 60, hints: 1, progress: 0.1 }, long) === 'bored' && S.ending({ done: false, acts: 3, active: 80, hints: 1, progress: 0.1 }, long) === 'struggled'
    && !S.pauseCounts(19.5, { pause: () => 10 }, 0) && S.pauseCounts(20.5, { pause: () => 10 }, 0));
  check('a turn game left behind (#216, D3): the wrong game by the game\'s seconds, the dinosaur\'s turns too (his own 6 s of 30: a loss; 8 s in all: the wrong game)',
    E({ done: false, turns: true, acts: 4, active: 6, span: 30, behind: true }) === 'struggled' && E({ done: false, turns: true, acts: 4, active: 6, span: 8, behind: true }) === 'wrong');
  check('the friend\'s step (#211 1c, #219 1b): a game it helped finish never moves him up; stuck before its step or at the end: a step down',
    E({ done: true, helped: true, acts: 5, active: 40 }) === 'helped' && E({ done: true, helped: true, helpStruggled: true, acts: 5, active: 40 }) === 'struggled'
    && E({ done: true, helped: true, struggle: true, acts: 5, active: 150 }) === 'struggled' && S.score({ done: true, helped: true, rung: 1, t: 10, err: 0, hints: 0 }, spec).w === 0);
  // (a child for whom rung 4 is too hard, who finishes every game only with the friend's step after 150 s, 3 hints and 3
  // misses, stuck at the end: before #219 1b each game moved nothing and he stayed at rung 4 for good)
  const hp = S.clean({ lv: 4, sd: 0.6, last: 4, ys: [], n: 9, day: 100 }), hpr = [];
  for (let k = 0; k < 10; k++) { const p = S.pick(hp, spec, 100, () => 0.99); hpr.push(p.rung); S.adapt(hp, { rung: p.rung, done: true, t: 150, active: 150, err: 3, hints: 3, acts: 5, progress: 1, left: 'finished', struggle: true, helped: true }, spec); }
  check('a child the friend\'s step finishes every game for, stuck each time (#219 1b): he steps down, a rung at a time, instead of staying at rung 4', hpr[0] === 4 && hpr.at(-1) <= 1 && hpr.every((r, i) => i === 0 || r <= hpr[i - 1]), JSON.stringify(hpr));
  const ex = (o) => { const a = S.clean({ lv: 2.3, sd: 0.7, last: 2 }); S.adapt(a, { done: true, rung: 3, explore: true, t: 15, active: 15, err: 0, hints: 0, acts: 4, ...o }, spec); return a.lv; };
  check('a game that may not move him up does not, also one rung above his level (an explore; the review of #214, B3): not played well, random, a hint, noUp',
    ex({ good: false }) <= 2.3 && ex({ random: true }) <= 2.3 && ex({ hints: 1 }) <= 2.3 && ex({ noUp: true }) <= 2.3 && ex({ err: 3, good: false }) <= 2.3 && ex({}) > 2.6, JSON.stringify([ex({ good: false }), ex({ random: true }), ex({}), ex({ err: 3, good: false })]));
  check('left while struggling: too hard; left late, not stuck: tired (no change, the length capped)', S.score({ done: false, acts: 9, t: 60, struggle: true }, spec).y === -0.7 && S.score({ done: false, acts: 9, t: 60, progress: 0.8 }, spec).tired && S.score({ done: false, acts: 9, t: 60, progress: 0.8 }, spec).w === 0);
  check('a pause counts only when clearly longer than the game\'s own (#216)', !S.pauseCounts(20, { pause: () => 14 }, 0) && S.pauseCounts(29, { pause: () => 14 }, 0) && S.pauseCounts(0.1, {}, 0));
  const pw = (sig, W) => S.playedWell(sig, { well: W && (() => W) });
  check('played well (#214): finished, not random, past the game\'s own threshold', pw({ done: true }) && !pw({ done: false }) && !pw({ done: true, random: true }) && !pw({ done: true }, { v: 5, ok: false }) && pw({ done: true }, { v: 1, ok: true }));
  const ng = S.clean({ lv: 2, sd: 0.6, last: 2 }), rg = S.adapt(ng, { done: true, rung: 2, t: 5, err: 0, hints: 0, good: false }, spec);
  // (its y is held at 0 too: a fast clean game's y in his record would open the next explore, pick's "two good games")
  check('a game not played well never moves him up and pays no star (#214), nor counts as a good game for an explore', ng.lv <= 2 && !rg.star && rg.y <= 0 && ng.ys.at(-1) <= 0, JSON.stringify({ lv: ng.lv, rg, ys: ng.ys }));
  const fast = S.score({ done: true, rung: 2, t: 10, err: 0, hints: 0 }, spec), helped = S.score({ done: true, rung: 2, t: 10, err: 0, hints: 1 }, spec);
  check('fast and clean scores up; a game with a hint never above 0', fast.y > 0.6 && helped.y <= 0, JSON.stringify({ fast, helped }));
  const r = S.clean({ lv: 2, sd: 0.6, last: 2 }), before = r.lv, res = S.adapt(r, { done: true, rung: 2, t: 10, err: 0, hints: 0, random: true }, spec);
  check('a random game never moves him up and pays no star', r.lv <= before && !res.star && !res.rated, JSON.stringify({ lv: r.lv, res }));
  const taps = Array.from({ length: 14 }, (_, i) => ({ t: i * 0.2, ready: true })).concat([{ t: 5, ready: false }, { t: 5.1, ready: false }, { t: 5.2, ready: false }, { t: 5.3, ready: false }]);
  const mash = S.randomTapping({ taps, right: 2, wrong: 10, chance: 0.25, reacts: [0.2, 0.3, 0.25] });
  const calm = S.randomTapping({ taps: Array.from({ length: 12 }, (_, i) => ({ t: i * 1.5, ready: true })), right: 10, wrong: 2, chance: 0.25, reacts: [1.2, 0.9, 1.6] });
  const one = S.randomTapping({ taps: Array.from({ length: 14 }, (_, i) => ({ t: i * 0.2, ready: true })), right: 10, wrong: 2, chance: 0.25 });
  check('random tapping: a mash (fast, at chance, while it was not his turn) is flagged; a child who looks is not; one sign alone is not enough', mash.random && !calm.random && !one.random, JSON.stringify({ mash, calm, one }));
  check('struggling: a hint with no right step after it, or three wrong in the last 30 s, or no right for 30 s; a hint he played on from (a right step after it, his move in a turn game) is not (B5); one wrong answer is not',
    S.struggling([{ t: 50, k: 'hint' }], 60) && S.struggling([{ t: 55, k: 'wrong' }, { t: 56, k: 'wrong' }, { t: 57, k: 'wrong' }], 60) && S.struggling([{ t: 10, k: 'right' }, { t: 41, k: 'wrong' }], 45) && !S.struggling([{ t: 50, k: 'right' }, { t: 55, k: 'wrong' }], 60)
    && !S.struggling([{ t: 20, k: 'nudge' }, { t: 22, k: 'right' }, { t: 25, k: 'right' }], 28) && S.struggling([{ t: 20, k: 'right' }, { t: 22, k: 'nudge' }], 28) && !S.struggling([{ t: 20, k: 'hint' }, { t: 22, k: 'step' }], 28));
  // (gave up on a mistake, #216 and its reviews: E 3 here, so 1.5 mistakes allowed at half done, none before he got anywhere)
  const G = (o) => E({ rung: 2, done: false, left: 'x', acts: 4, active: 12, quit: true, err: 1, right: 3, progress: 0.5, ...o });
  check('gave up on a mistake (the reviews of #216, B, of e04a133 and of 537a271): his last answer wrong, at most QUIT (10) s before, none right since; too hard only when he left (the ✕), past QUICK (9.5 s: the wrong game, 10.5 s: struggled), after two steps (one wrong tap his only step: the wrong game), and with more mistakes than the game allows for how far he got (E × progress for the steps done and the one he is on, at most E, or its own Eso: at half done 1 is not, 2 is; before he got anywhere 1 is, with a third of the game as the step he is on 1 is not and 2 are); a game that ended by itself (finished, the cap), the ✕ during its finale or a sweep: no sign',
    S.QUIT === 10 && S.gaveUp([{ t: 50, k: 'right' }, { t: 55, k: 'wrong' }], 65) && !S.gaveUp([{ t: 50, k: 'right' }, { t: 55, k: 'wrong' }], 66)
    && !S.gaveUp([{ t: 50, k: 'right' }, { t: 55, k: 'wrong' }, { t: 57, k: 'right' }], 60) && S.gaveUp([{ t: 50, k: 'right' }, { t: 55, k: 'wrong' }, { t: 56, k: 'nudge' }], 60) && !S.gaveUp([{ t: 55, k: 'right' }], 60)
    && G({ acts: 2, active: 9.5, progress: 0, right: 1 }) === 'wrong' && G({ acts: 2, active: 10.5, progress: 0, right: 1 }) === 'struggled'
    && G({ acts: 1, right: 0, progress: 0 }) === 'wrong'
    && G({}) === 'bored' && G({ err: 2 }) === 'struggled' && G({ progress: 0.7, err: 2 }) === 'tired' && G({ progress: 0.7, err: 3 }) === 'struggled'
    && G({ progress: 0, err: 1, right: 1 }) === 'struggled' && G({ progress: 0.2, err: 1 }) === 'struggled' && G({ progress: 0.34, err: 1 }) === 'bored' && G({ progress: 0, unit: 1 / 3, err: 1, right: 1 }) === 'bored' && G({ progress: 0, unit: 1 / 3, err: 2, right: 1 }) === 'struggled' && G({ progress: 0.9, unit: 0.5, err: 3 }) === 'tired' && G({ progress: 0.9, unit: 0.5, err: 4 }) === 'struggled'
    && G({ err: 2, Eso: 2 }) === 'bored' && G({ err: 3, Eso: 2 }) === 'struggled'
    && G({ err: 2, left: 'long' }) === 'bored' && G({ err: 2, left: 'sweep' }) === 'away' && !S.quitSign({ done: true, left: 'finished', quit: true, active: 40 }) && !S.quitSign({ done: true, left: 'x', quit: true, active: 40 })
    && G({ err: 2, quit: false }) === 'bored');
  // (one slip is tired, a pattern too hard: the record's quit is the rung of a game that ended with the sign, today; every
  // game that says something sets it anew; the wrong game, one he was called away from and one tapped at random keep it)
  const W = (o) => ({ rung: 4, done: false, left: 'x', acts: 4, active: 20, t: 20, quit: true, err: 1, right: 3, progress: 0.8, ...o });
  const seq = (a, sigs) => sigs.map((o) => { const sg = W(o); if (o.day) S.decay(a, o.day); const r = S.adapt(a, sg, spec); return `${r.how}${a.quit != null ? a.quit : ''}`; }).join();
  const b2b = { twice: seq(S.fresh(4), [{}, {}]), between: seq(S.fresh(4), [{}, { done: true, left: 'finished', quit: false, progress: 1, err: 0, right: 5 }, {}]),
    wrong: seq(S.fresh(4), [{}, { active: 4, t: 4, acts: 2 }, {}]), away: seq(S.fresh(4), [{}, { left: 'sweep', quit: false }, {}]), random: seq(S.fresh(4), [{}, { random: true, quit: false }, {}]),
    rung: seq(S.fresh(4), [{}, { rung: 3 }]), day: seq(S.fresh(4), [{ day: 100 }, { day: 101 }]), sameDay: seq(S.fresh(4), [{ day: 100 }, { day: 100 }]),
    kind: seq(S.fresh(4), [{ done: true, left: 'finished', progress: 1, err: 3 }, {}]), cap: seq(S.fresh(4), [{ left: 'long' }, {}]),
    saved: [S.clean({ lv: 4, quit: 4 }).quit, S.clean({ lv: 4, quit: true }).quit, S.clean({ lv: 4, quit: '4' }).quit, S.clean({ lv: 4, quit: 2.5 }).quit, S.clean({ lv: 4, quit: -1 }).quit, S.clean({ lv: 4 }).quit, S.fresh(4).quit] };
  check('one slip is tired, a pattern too hard (the back-to-back rule, #216): a good game left on a mistake is tired, the same game next is struggled; only at the same rung and the same day; a finished game between clears it; the wrong game, one he was called away from or one tapped at random between keeps it; a game that ended by itself (the song\'s kind end, the cap) sets nothing; the saved field is a rung or nothing',
    b2b.twice === 'tired4,struggled4' && b2b.between === 'tired4,finished,tired4' && b2b.wrong === 'tired4,wrong4,struggled4' && b2b.away === 'tired4,away4,struggled4' && b2b.random === 'tired4,tired4,struggled4'
    && b2b.rung === 'tired4,tired3' && b2b.day === 'tired4,tired4' && b2b.sameDay === 'tired4,struggled4' && b2b.kind === 'finished,tired4' && b2b.cap === 'tired,tired4'
    && b2b.saved.join() === '4,,,,,,', JSON.stringify(b2b));
  // (hide and seek: a search is wrong covers; three wrong count when they are the empty covers since his last find, in
  // the last 30 s, three or more beyond one hider's, per; the review of 858cfa6)
  const ev2 = (seq) => { let t = 30; return seq.split('').map((c) => ({ t: (t += 2), k: c === 'f' ? 'right' : 'wrong' })); };
  const hs = (seq, per) => S.struggling(ev2(seq), 30 + 2 * seq.length + 1, 0, per);
  const hz = { search: hs('wwfwwfwwfww', 3), burst5: hs('wfwwwww', 3), burst6: hs('wfwwwwww', 3), shared: hs('wwfwwfww', 0), old: hs('wwwwwwfww', 3) };
  check('struggling with a game\'s expected wrong answers (hide and seek, the reviews of 537a271 and 858cfa6): a search of two empty covers a find is not stuck (3 a hider allowed); a burst after a find is: six since it, not five; with none allowed, three wrong in 30 s are; the covers before his last find do not count',
    !hz.search && !hz.burst5 && hz.burst6 && hz.shared && !hz.old, JSON.stringify(hz));
  // (the longer ladders, #189, levels.md 2.5: the gallop, unsure again, the free fall, rung by rung)
  const P = (o, rnd = () => 0.99) => S.pick(S.clean({ lv: 9, sd: 0.6, last: 3, ...o }), { top: 13 }, 0, rnd);
  const gal = [0, 1, 2, 3, 9].map((run) => P({ run }).rung), fell = [P({ lv: 0.6, fall: true }).rung, P({ lv: 0.6 }).rung, P({ lv: 0.6, fall: true, cap: 2 }).rung, P({ lv: 5.4, fall: true }).rung];
  const exp = [P({ lv: 4.2, run: 1, ys: [0.7, 0.7] }, () => 0), P({ lv: 5.2, run: 1, ys: [0.7, 0.7] }, () => 0)];
  check('the gallop (#189): his level far above the last rung, the next game is one rung up, 2 after one clean fast game, 3 after two in a row, never more; an explore stays within it',
    gal.join() === '4,5,6,6,6' && exp[0].rung === 5 && exp[0].explore && exp[1].rung === 5 && !exp[1].explore, JSON.stringify({ gal, exp }));
  check('the free fall (#189): his level far below the last rung, after a struggle the next game drops as far as the level says (a tired cap does not lift it; the way up stays one rung), else one rung', fell.join() === '1,2,1,4', JSON.stringify(fell));
  const run = (sigs) => { const a = S.clean({ lv: 2, sd: 0.5, last: 2, day: 100 }); return sigs.map((o) => { S.adapt(a, { rung: 2, done: true, t: 10, active: 10, err: 0, hints: 0, acts: 6, progress: 1, left: 'finished', ...o }, spec); return `${a.run}${a.fall ? 'f' : ''}${a.sd === S.DEF.sd0 ? 'u' : ''}`; }).join(); };
  const runs = { clean: run([{}, {}, {}]), edge: run([{ t: 22.7 }, { t: 24.9 }]), hint: run([{}, { hints: 1 }]), slow: run([{}, { t: 40 }]), err: run([{}, { err: 1 }]), random: run([{}, { random: true }]), notWell: run([{}, { good: false }]),
    wrong: run([{}, { done: false, left: 'x', t: 4, active: 4, acts: 1 }, {}]), away: run([{}, { done: false, left: 'sweep', t: 40, active: 40 }, {}]),
    struggled: run([{ done: false, left: 'x', t: 40, active: 40, struggle: true, progress: 0.3 }, {}]), hints2: run([{ hints: 2, t: 40 }, { hints: 1, t: 40 }]),
    fallKept: run([{ done: false, left: 'x', t: 40, active: 40, struggle: true, progress: 0.3 }, { done: false, left: 'sweep', t: 40, active: 40 }]) };
  check('the gallop\'s run and the fall in the record (#189): a clean fast game counts one (y ≥ 0.6: 0.62 does, 0.58 does not), two in a row make the level unsure again (sd back to sd0); a hint, a slow game, a mistake, a random one or one not played well end the run; the wrong game and one he was called away from keep the run and the fall; a struggle or two hints mark a fall, the next game that says something clears it',
    runs.clean === '1,2u,3u' && runs.edge === '1,0' && runs.hint === '1,0' && runs.slow === '1,0' && runs.err === '1,0' && runs.random === '1,0' && runs.notWell === '1,0' && runs.wrong === '1,1,2u' && runs.away === '1,1,2u'
    && runs.struggled === '0f,1' && runs.hints2 === '0f,0' && runs.fallKept === '0f,0f'
    && S.clean({ run: 2, fall: true }).run === 2 && S.clean({ run: 2, fall: true }).fall && S.clean({ run: 'x', fall: 1 }).run === 0 && !S.clean({ run: 'x', fall: 1 }).fall && S.fresh().run === 0 && !S.fresh().fall, JSON.stringify(runs));
  // a game the screen cut smaller (#189 step 6, sig.cut: the jigsaw's board below his rung; spec.top the screen's, spec.max
  // the ladder's own): pick deals the screen's top and says so, his last rung stays his level's; played well a cut game
  // never moves him down, played badly it does (y < 0); left tired it sets no cap; it leaves his sureness, last scores and
  // gallop; a full game's record is clamped by the ladder's top, not the screen's (the reviews of step 6 and its fixes)
  {
    const js = { top: 4, max: 14, T: () => 30, E: () => 3 };
    const rec = () => S.clean({ lv: 10.2, sd: 0.6, last: 10, run: 1, ys: [0.3, 0.4], n: 8 });
    const p = rec(), dealt = S.pick(p, js, null, () => 0.99);
    const good = rec(), gy = S.adapt(good, { done: true, rung: 4, t: 5, err: 0, hints: 0, cut: true }, js).y;
    const bad = rec(), by = S.adapt(bad, { done: true, rung: 4, t: 120, err: 6, hints: 1, cut: true }, js).y;
    // (a little slow there, one slip: a little down from his level, not towards the small rung (it took 10.2 to 8 at this
    // sureness, 5.5 at sd 1.2: the third review of the step 6 fixes, 1); unsure, four such games in a row)
    const slight = rec(), sy = S.adapt(slight, { done: true, rung: 4, t: 45, err: 1, hints: 0, cut: true }, js).y;
    const unsure = S.clean({ lv: 10.2, sd: 1.2, last: 10, n: 8 }); for (let i = 0; i < 4; i++) S.adapt(unsure, { done: true, rung: 4, t: 45, err: 1, hints: 0, cut: true }, js);
    const tired = rec(); S.adapt(tired, { done: false, left: 'x', rung: 4, t: 200, active: 200, acts: 9, progress: 0.7, cut: true }, js);
    const tiredFull = rec(); S.adapt(tiredFull, { done: false, left: 'x', rung: 10, t: 200, active: 200, acts: 9, progress: 0.7 }, js);
    const full = rec(); S.adapt(full, { done: true, rung: 10, t: 5, err: 0, hints: 0 }, js);
    const o = { dealt, last: p.last, good, gy, bad, by, slight: [sy, slight.lv], unsure: unsure.lv, tired, tiredFull: tiredFull.cap, full: full.lv };
    check('a game the screen cut smaller: dealt at the screen\'s top (cut), his last rung his level\'s; played well it never moves him down nor touches his sureness, scores or gallop; played badly it moves him down, from his level as far as it went badly (a little slow: a little); tired, no cap; a full game\'s level past the screen\'s top',
      dealt.rung === 4 && dealt.cut && p.last === 10 && gy > 0 && good.lv >= 10.2 && good.sd === 0.6 && good.run === 1 && good.ys.join() === '0.3,0.4'
      && by < 0 && bad.lv < 10 && sy < 0 && sy > -0.1 && slight.lv > 10.1 && unsure.lv > 9.8 && tired.cap == null && tired.lv === 10.2 && tiredFull.cap === 10 && full.lv > 10.49, JSON.stringify(o));
  }
  const day = S.today(Date.UTC(2026, 11, 28, 12));
  check('today() is a whole local day number', Number.isInteger(day) && day > 20000 && S.today(Date.UTC(2026, 11, 29, 12)) === day + 1);
}

// ---------------------------------------------------------------- 2. simulated children (a song-like ladder of 9 rungs)
const SPEC9 = { top: 8, T: (L) => 20 + 8 * L, E: (L) => 2 + 0.5 * L };
// (the longer ladders of #189: 14 rungs from a 3-year-old's first game to a grown-up's, notes/games/pt3/levels.md 2.5)
const SPEC14 = { top: 13, T: (L) => 20 + 6 * L, E: (L) => 2 + 0.4 * L };
let SPEC = SPEC9;

/**
 * One game of a child of ability th (rungs) at rung L. A grown-up (kid.adult) rarely walks away from a hard one, and far
 * below his level is much faster than T (levels-solosim.mjs's model).
 */
function play(kid, L, explore, th) {
  const d = L - th;
  if (kid.random || (kid.mixed && R() < 0.33)) return { rung: L, explore, done: true, t: SPEC.T(L) * 0.4, err: SPEC.E(L) * 3, hints: 0, acts: 20, random: R() < 0.9, progress: 1 };
  const slow = kid.slow ?? 1, care = kid.care ?? 1, quick = kid.adult ? Math.min(0, d + 1.5) * 0.25 : 0;
  const hints = (R() < lg(1.6 * (d - 0.8)) ? 1 : 0) + (R() < lg(1.6 * (d - 1.8)) ? 1 : 0);
  const quitP = kid.quitter ? lg(2.2 * (d - 0.3)) * 0.8 : lg(2 * (d - 1.6)) * (kid.adult ? 0.15 : 0.5);
  // (a leave from frustration is the ✕ right after a mistake, when he made one: the game's gaveUp (sig.quit), which counts
  // only past QUICK s and when he was not doing well (more mistakes than E × min(1, progress + unit), the steps done and the one he is on: skill.js mistakes), or for the
  // second such game in a row at a rung (quitAt; the real game in tools/sim/level-rule.test.mjs "the quitter"). Stuck by
  // the other signs as before: a hint, or too hard (d > 0.5). The 3 % that leave for other reasons are bored unless it
  // was too hard, which since #216 changes nothing)
  const fed = R() < quitP;
  if (fed || R() < 0.03) {
    const progress = 0.2 + 0.7 * R(), err = poisson((SPEC.E(L) / 2) * care * Math.exp(0.6 * d) * progress), right = Math.max(1, Math.round(6 * progress));
    return { rung: L, explore, done: false, left: 'x', acts: 6, progress, unit: 1 / 6, t: SPEC.T(L) * slow * progress, struggle: hints > 0 || d > 0.5, quit: fed && err > 0, err, right, random: R() < 0.03 }; // (t: the play time so far, which the score needs since #183)
  }
  return { rung: L, explore, done: true, t: SPEC.T(L) * slow * Math.exp(0.35 * d + quick + 0.3 * gauss()), err: poisson((SPEC.E(L) / 2) * care * Math.exp(0.6 * d)), hints, acts: 10, random: R() < 0.03, progress: 1 };
}

const KIDS = [
  { id: 'keen (ability 4)', th: () => 4, days: 10, perDay: 3, steady: true },
  { id: 'weak (ability 0.5)', th: () => 0.5, days: 10, perDay: 3, steady: true },
  { id: 'random tapper', th: () => 0, random: true, days: 10, perDay: 3 },
  { id: 'a third of games random (ability 2)', th: () => 2, mixed: true, days: 10, perDay: 3, steady: true },
  { id: 'improver (0.5 → 5 over 15 days)', th: (day) => Math.min(5, 0.5 + 0.3 * day), days: 15, perDay: 3, improver: true },
  { id: 'quits when frustrated (ability 2)', th: () => 2, quitter: true, days: 10, perDay: 3, steady: true },
  { id: 'slow and careful (ability 3)', th: () => 3, slow: 1.6, care: 0.5, days: 10, perDay: 3, steady: true },
  { id: 'fast and sloppy (ability 3)', th: () => 3, slow: 0.6, care: 2, days: 10, perDay: 3, steady: true },
  { id: 'comeback (ability 3, 14 days away)', th: () => 3, days: 10, perDay: 3, gapAt: 7, gap: 14, steady: true },
  // (on a 14-rung ladder, #189: the children as before, and the grown-ups the gallop is for; 30 games each)
  { id: '14 rungs: toddler (ability 0.5)', long: true, th: () => 0.5, days: 10, perDay: 3, steady: true },
  { id: '14 rungs: child (ability 3)', long: true, th: () => 3, days: 10, perDay: 3, steady: true },
  { id: '14 rungs: child (ability 6)', long: true, th: () => 6, days: 10, perDay: 3, six: true },
  { id: '14 rungs: adult (ability 11)', long: true, th: () => 11, days: 10, perDay: 3, adult: true, slow: 0.8 },
  { id: '14 rungs: sharp adult (ability 13)', long: true, th: () => 13, days: 10, perDay: 3, adult: true, slow: 0.7 },
];

// (criterion 5's coarse alarm on three leaves in a row of any kind: the mean over seeds 1–20 of unchanged code, 14.5 %, plus
// three sd at 3000 runs (0.6 points, between seeds and as a binomial alike), rounded up; skill.md "The quitter")
const LEAVE3 = 0.165;
const RUNS = 300, QUIT_RUNS = 3000; // (the quitter 3000 times: criterion 5's numbers are a few per cent, 300 runs gave ±2 points)
for (const [i, kid] of KIDS.entries()) {
  R = rng(SEED * 1000 + i + 1);
  SPEC = kid.long ? SPEC14 : SPEC9;
  const runs = kid.quitter ? QUIT_RUNS : RUNS;
  // (6: up: at most the gallop allows (1, then 2 and 3 after one and two clean fast games in a row; jump: the most), a bigger
  // step up (bad); down: more than one rung only after a struggle (bad if not), and after one as far as his level says
  // (bad if held back: falls counts the free falls seen, so a check that never met one says so))
  const o = { reach: [], within: 0, wN: 0, hard: 0, bias: 0, quitLate: 0, gamesLate: 0, games: 0, ex: 0, ex2: 0, jump: 0, up: 0, down: 0, gallop: 0, falls: 0, bad: [], tops: [], stars: 0, lag: [], back: [], leave3: 0, seen3: 0 };
  for (let run = 0; run < runs; run++) {
    const a = S.fresh();
    let reach = 99, prev = null, g = 0, top = 0, prevEx = false, inRow = 0, had3 = false, seenRow = 0, hadSeen3 = false, seenAt = null, run = 0, fall = false;
    for (let dd = 0; dd < kid.days; dd++) {
      const day = 1000 + dd + (kid.gapAt != null && dd >= kid.gapAt ? kid.gap : 0), th = kid.th(dd);
      for (let k = 0; k < kid.perDay; k++, g++) {
        const pre = S.clean(a); S.decay(pre, day); // (the record as pick sees it: its level, cap and last rung)
        const { rung: L, explore: ex } = S.pick(a, SPEC, day, R);
        if (pre.last != null) {
          const up = run >= 2 ? 3 : run >= 1 ? 2 : 1, want = Math.min(Math.max(0, Math.min(SPEC.top, Math.round(pre.lv))), pre.last + up, pre.cap ?? 99);
          if (L - pre.last > up) o.bad.push(`up ${pre.last}→${L} after ${run} clean`);
          if (L < pre.last - 1 && !fall) o.bad.push(`down ${pre.last}→${L} with no struggle`);
          if (fall && want < pre.last - 1) { o.falls++; if (L !== want) o.bad.push(`a fall held back ${pre.last}→${L}, the level says ${want}`); }
          if (L - pre.last > 1) o.gallop++;
          o.up = Math.max(o.up, L - pre.last); o.down = Math.max(o.down, pre.last - L);
        }
        // (criterion 5: a leave with a sign counts towards the row when the rung he plays next is not lower)
        if (seenAt != null) { seenRow = L >= seenAt ? seenRow + 1 : 0; if (seenRow >= 3) hadSeen3 = true; seenAt = null; }
        const s = play(kid, L, ex, th), r = S.adapt(a, s, SPEC);
        // (6's own count, from how each game went, not the record's: clean fast is a rated game with y ≥ 0.6; a fall, a
        // game that ended "struggled" or with two hints; a game that says nothing (the wrong game, called away) keeps both)
        if (r.how !== 'wrong' && r.how !== 'away') { run = r.rated && r.y >= 0.6 ? run + 1 : 0; fall = r.how === 'struggled' || (s.hints ?? 0) >= 2; }
        if (r.star) o.stars++;
        if (ex) { o.ex++; if (prevEx) o.ex2++; } prevEx = ex;
        if (prev != null) o.jump = Math.max(o.jump, Math.abs(L - prev)); prev = L; top = Math.max(top, L);
        if (!kid.random && reach > 90 && Math.abs(L - th) <= 1) reach = g + 1;
        if (!kid.random && g >= 5) { o.wN++; if (Math.abs(L - th) <= 1) o.within++; if (L - th > 1.5) o.hard++; o.bias += L - th; }
        if (g >= 5) { o.gamesLate++; if (!s.done) o.quitLate++; }
        inRow = s.done ? 0 : inRow + 1; if (inRow >= 3) had3 = true;
        // (criterion 5: leaves with a sign of struggle the game can see (a hint, the 30 s rule: struggle; gave up on a
        // mistake: the quit sign, quitSign) after which the rung he plays next is not lower (above); a leave with no sign is
        // "bored" by the owner's rule (#216), which no rule can tell from boredom; it, or a game played to the end, ends the row)
        if (!s.done && (s.struggle || S.quitSign(s))) seenAt = L; else seenRow = 0;
        o.games++;
        if (kid.improver && dd >= 3) o.lag.push(th - L);
        if (kid.gapAt != null && dd === kid.gapAt && k === 0) o.back.push(L - th);
      }
    }
    o.reach.push(reach); o.tops.push(top); if (had3) o.leave3++; if (hadSeen3) o.seen3++;
  }
  const within = o.within / Math.max(1, o.wN), hard = o.hard / Math.max(1, o.wN), bias = o.bias / Math.max(1, o.wN);
  const info = JSON.stringify({ reach: [pc(o.reach, 0.5), pc(o.reach, 0.9)], within: +within.toFixed(2), hard: +hard.toFixed(2), bias: +bias.toFixed(2), top: [pc(o.tops, 0.5), Math.max(...o.tops)],
    stars: +(o.stars / o.games).toFixed(2), explore: +(o.ex / o.games).toFixed(3), jump: o.jump, quit: +(o.quitLate / o.gamesLate).toFixed(2), lag: o.lag.length ? +mean(o.lag).toFixed(2) : null, back: o.back.length ? +mean(o.back).toFixed(2) : null });
  if (kid.random) {
    check(`${kid.id}: the median run never leaves rung 0, no run above rung 1; at most 15 % of his games pay a star (3)`, pc(o.tops, 0.5) === 0 && Math.max(...o.tops) <= 1 && o.stars / o.games <= 0.15, info);
  } else {
    if (kid.steady) {
      check(`${kid.id}: within ±1 rung of him by game 6 (median) and 10 (one run in ten) (1)`, pc(o.reach, 0.5) <= 6 && pc(o.reach, 0.9) <= 10, info);
      check(`${kid.id}: games 6+: ≥ 85 % within ±1, ≤ 10 % too hard, on average between 0.8 below him and at him (2, 7)`, within >= 0.85 && hard <= 0.1 && bias <= 0 && bias >= -0.8, info);
    }
    // (the long ladder's older child and grown-ups, #189, levels.md 2.5: the gallop finds a grown-up in about 12 games, was 17)
    if (kid.six) check(`${kid.id}: within ±1 rung of him by game 8 (median) and 12 (one run in ten); games 6+: ≥ 85 % within ±1, ≤ 10 % too hard (8)`, pc(o.reach, 0.5) <= 8 && pc(o.reach, 0.9) <= 12 && within >= 0.85 && hard <= 0.1, info);
    if (kid.adult) check(`${kid.id}: within ±1 rung of him by game ${kid.th() > 12 ? 14 : 12} (median); games 6+: ≤ 10 % too hard (8)`, pc(o.reach, 0.5) <= (kid.th() > 12 ? 14 : 12) && hard <= 0.1, info);
    if (kid.improver) check(`${kid.id}: from day 4 on average at most 1.5 rungs behind him (4)`, mean(o.lag) <= 1.5, info);
    // (5: three leaves in a row, each with a sign of struggle the game can see, his level not coming down, in at most one
    // run in ten; all three leaves in a row, signs or not, printed beside it: a leave with no sign is boredom by the
    // owner's rule, #216: notes/games/pt2/skill.md "The quitter")
    if (kid.quitter) check(`${kid.id}: leaves at most 25 % of games after game 5; three leaves in a row, each with a sign of struggle the game can see and the next game at a rung no lower, in at most one run in ten; three leaves in a row of any kind in at most ${(100 * LEAVE3).toFixed(1)} % of runs (5; a coarse alarm: ${(100 * o.leave3 / runs).toFixed(1)} %)`,
      o.quitLate / o.gamesLate <= 0.25 && o.seen3 / runs <= 0.1 && o.leave3 / runs <= LEAVE3, `${info} seen3 ${(o.seen3 / runs).toFixed(4)} leave3 ${(o.leave3 / runs).toFixed(4)}`);
    if (kid.gapAt != null) check(`${kid.id}: the first game back is easier, by at most 1.5 rungs`, mean(o.back) < 0 && mean(o.back) >= -1.5, info);
  }
  check(`${kid.id}: never more than 3 rungs up from one game to the next, 2 only after a clean fast game and 3 after two in a row; more than one down only after a struggle, and then as far as his level says; exploring at most 25 % of games, never two in a row (6)`,
    o.up <= 3 && !o.bad.length && o.ex / o.games <= 0.25 && o.ex2 === 0, `${info} up ${o.up} down ${o.down} gallops ${o.gallop} falls ${o.falls}${o.bad.length ? ` bad ${o.bad.length}: ${o.bad.slice(0, 3).join('; ')}` : ''}`);
}

console.log(failed ? `skill-sim: ${failed} check(s) FAILED` : 'skill-sim: ok – the level rule finds every simulated child\'s level, a random tapper stays at the bottom without stars');
process.exit(failed ? 1 : 0);
