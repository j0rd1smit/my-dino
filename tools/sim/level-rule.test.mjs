// How a game at the games table ends, and what it pays, in node (#181 one place for the level, #216 how it ended, #211
// the friend's step and the first-time hands, #214 a star only for a game played well): the table's _level, with
// src/dino/skill.js `ending` and `playedWell`. Spot the difference (a game alone), copy the song (its own "played well"),
// tic-tac-toe and memory (the turn games' staircase, dino/opponent.js `hold`). Who is it's act-out under the pause rule
// is in whois-rules.test.mjs, hide and seek's in hide.test.mjs, the pure cases in tools/skill-sim.mjs.
//   node --import ./tools/sim/register.mjs tools/sim/level-rule.test.mjs      (SEEDS=10: ten parks a case; V=1: every row;
//   ONLY=ended,pause,friend,spot,song,turns,memory: those sections)
import { makeGame, hushConsole, seeds } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const SEEDS = seeds();
const r2 = (x) => (x == null ? x : +(+x).toFixed(2));
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));
const on = (k) => !process.env.ONLY || process.env.ONLY.split(',').includes(k);

/** The lab's park, quiet, the table open with the T. rex at its menu. lv: save.games.lv before it opens. */
async function labTable(seed, { lv = null, w = 1180, h = 820 } = {}) {
  const H = await makeGame({ scenario: 'games', seed, w, h, params: PARAMS, edit: lv ? (s) => { s.games = { ...(s.games ?? {}), lv }; } : null });
  const { G } = H;
  G._checkMeter = () => {}; G.wishes.off = true; G.together.off = true;
  for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle();
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  const T = G.table;
  if (!(await H.untilAsync(() => T.root?.dataset.phase === 'menu' && T.actor?.data.id === 1 && ['spotdiff', 'song'].every((k) => T.state.all.includes(k)), 20))) return null;
  G.save.learn ??= {}; G.save.learn.spot = 9; G.save.learn.song = 9; G.save.learn.card = 9; G.save.learn.square = 9; // (no first-time hands here)
  T.palmUntil = 0;
  return { ...H, T };
}
const sure = (r) => ({ lv: r, sd: 0.5, last: r, ys: [], n: 9 });
const phase = (T) => T.root?.dataset.phase;
const lab = (T) => T.state.lab;
/** A finger down and up on an element (at x, y). */
function press(H, e, x = 0, y = 0, id = 7) {
  const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  e.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  (e.isConnected ? e : H.win.document.body).dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 }));
}
/** Spot the difference: a finger on picture p at (x, y) of its own px. */
const at = (H, p, x, y) => { const e = H.T.root.querySelector(`.sdpic[data-p="${p}"]`); if (e) press(H, e, x, y); return !!e; };
/** A finger on the board beside the pictures: a touch, no step (he is busy, not finding). */
const beside = (H) => press(H, H.T.board, 1, 1);
/** A point of the picture outside every hit circle. */
const free = (T, k = 0) => { const L = lab(T); let i = 0; for (let y = 8; y < L.H; y += 12) for (let x = 8; x < L.W; x += 12) if (L.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 6) && i++ >= k) return [x, y]; return [4, 4]; };
const findOne = (H) => { const d = lab(H.T).diffs.find((q) => !q.found); return d ? at(H, 1, d.x, d.y) : false; };
const xPress = (H) => H.G.hud.xPress();
const lvOf = (G, k) => G.save.games.lv?.[k] ?? null;
async function spot(seed, rung) {
  const H = await labTable(seed, { lv: { spotdiff: sure(rung) } });
  if (!H) return null;
  H.G.save.games.stars = null;
  H.T.start('spotdiff');
  return H.until(() => lab(H.T)?.W > 0 && !H.T.busy, 5) ? H : null;
}

// ------------------------------------------------------------------ 1. how it ended (#216): spot the difference
if (on('ended')) {
  const rows = { wrong: [], bored: [], sweep: [], night: [], stuck: [], stuck1: [], hinted: [] };
  for (const seed of SEEDS) {
    // the wrong game: a puff and the ✕ within a few seconds
    let H = await spot(seed, 2);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(2); at(H, 0, ...free(H.T)); H.step(1.5); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.wrong.push({ seed, ok: s?.how === 'wrong' && s.left === 'x' && lv.lv === lv0.lv && lv.sd === lv0.sd, how: s?.how, t: s?.t, acts: s?.acts, lv0: lv0.lv, lv: lv?.lv });
    } else rows.wrong.push({ seed, ok: false, missing: 'game' });
    // bored: two found, 7 s apart, a few seconds more, then the ✕ (not stuck: no hint, a find 7 s ago)
    H = await spot(seed, 4);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 2; k++) { H.step(7); findOne(H); }
      H.step(7); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.bored.push({ seed, ok: s?.how === 'bored' && s.right === 2 && !s.struggle && s.hints === 0 && lv.lv === lv0.lv && lv.sd === lv0.sd, how: s?.how, t: s?.t, struggle: s?.struggle, hints: s?.hints, lv0: lv0.lv, lv: lv?.lv });
    } else rows.bored.push({ seed, ok: false, missing: 'game' });
    // called away: one found, then nobody touches it until it is put away (the nudges and the friend's step meanwhile
    // were for nobody: no hints); and the night in the middle of a game
    H = await spot(seed, 2);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); findOne(H);
      H.until(() => phase(H.T) === 'menu', 200);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.sweep.push({ seed, ok: s?.left === 'sweep' && s.how === 'away' && s.hints === 0 && lv.lv === lv0.lv, how: s?.how, left: s?.left, hints: s?.hints, helped: s?.helped, lv0: lv0.lv, lv: lv?.lv });
    } else rows.sweep.push({ seed, ok: false, missing: 'game' });
    H = await spot(seed, 2);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); at(H, 0, ...free(H.T)); H.step(3); at(H, 0, ...free(H.T, 3)); H.step(3); at(H, 0, ...free(H.T, 6)); H.step(8); // (three puffs: stuck, as far as the rule can see)
      H.G.setNight(true); H.step(0.2);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.night.push({ seed, ok: s?.left === 'night' && s.how === 'away' && lv.lv === lv0.lv, how: s?.how, left: s?.left, lv0: lv0.lv, lv: lv?.lv });
    } else rows.night.push({ seed, ok: false, missing: 'game' });
    // struggled with no step at all: he keeps touching the board (beside the pictures) for a minute, finds nothing, the
    // hints come (35 s, 50 s), and he leaves: too hard, a step down, though he made fewer than two steps
    H = await spot(seed, 2);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 13; k++) { beside(H); H.step(5); }
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.stuck.push({ seed, ok: s?.how === 'struggled' && s.acts === 0 && s.hints >= 2 && s.active >= 30 && lv.lv < lv0.lv - 0.1, how: s?.how, acts: s?.acts, hints: s?.hints, active: s?.active, lv0: lv0.lv, lv: lv?.lv });
    } else rows.stuck.push({ seed, ok: false, missing: 'game' });
    // the same without a hint yet: a puff, then half a minute of touching the board with nothing found (stuck: no right
    // for 30 s), and the ✕ at 33 s, before the first hint at 35 s: one step, a long try, stuck: down
    H = await spot(seed, 2);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(1); at(H, 0, ...free(H.T)); for (let k = 0; k < 8; k++) { H.step(4); beside(H); } H.step(1);
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.stuck1.push({ seed, ok: s?.how === 'struggled' && s.acts === 1 && s.hints === 0 && s.struggle && s.active >= 30 && lv.lv < lv0.lv - 0.1, how: s?.how, acts: s?.acts, hints: s?.hints, struggle: s?.struggle, active: s?.active, lv0: lv0.lv, lv: lv?.lv });
    } else rows.stuck1.push({ seed, ok: false, missing: 'game' });
    // a long try with a hint and little done, not stuck at the end: at rung 4 (5 differences, 65 s expected) the first
    // hint at 35 s, two found after it (40 s, 48 s), then the ✕ at 72 s: two of five in over a minute, with a hint: down
    H = await spot(seed, 4);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 8; k++) { beside(H); H.step(4.5); } H.until(() => (H.T._sig?.hints ?? 0) >= 1, 8);
      H.step(4); findOne(H); H.step(8); findOne(H); for (let k = 0; k < 5; k++) { H.step(4.5); beside(H); }
      H.until(() => (H.T._sig?.active ?? 0) >= 72, 10); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.hinted.push({ seed, ok: s?.how === 'struggled' && !s.struggle && s.right === 2 && s.hints === 1 && s.active >= 60 && lv.lv < lv0.lv - 0.1, how: s?.how, struggle: s?.struggle, right: s?.right, hints: s?.hints, active: s?.active, lv0: lv0.lv, lv: lv?.lv });
    } else rows.hinted.push({ seed, ok: false, missing: 'game' });
  }
  check('how a game ended (#216): the wrong game (a puff and the ✕ within a few seconds): his level stays', rows.wrong.every((r) => r.ok), show(rows.wrong));
  check('how a game ended (#216): bored (two found, not stuck, then the ✕): his level stays (it was not too hard)', rows.bored.every((r) => r.ok), show(rows.bored));
  check('how a game ended (#216): called away (put away untouched after 150 s; the nudges and the friend\'s step in that stretch were for nobody, no hints): his level stays', rows.sweep.every((r) => r.ok), show(rows.sweep));
  check('how a game ended (#216): called away by the night, also after three puffs: his level stays', rows.night.every((r) => r.ok), show(rows.night));
  check('how a game ended (#216): struggled (a minute of touching the board, nothing found, the hints, then the ✕): a step down, though he made no step', rows.stuck.every((r) => r.ok), show(rows.stuck));
  check('how a game ended (#216): struggled with a hint and little done (two of five in over a minute, the hint at 35 s; not stuck in the last 30 s): a step down', rows.hinted.every((r) => r.ok), show(rows.hinted));
  check('how a game ended (#216): struggled before the first hint (a puff, half a minute of touching the board, nothing found, then the ✕): a step down, though he made one step', rows.stuck1.every((r) => r.ok), show(rows.stuck1));
}

// ------------------------------------------------------------------ 2. the pause rule (#216): spot the difference at its top rung
// (a difference is about 14 s at rung 6: the 20 s nudge comes, but counts only past 28 s of his pause)
if (on('pause')) {
  const rows = [];
  for (const seed of SEEDS) for (const wait of [24, 31]) {
    const H = await spot(seed, 6);
    if (!H) { rows.push({ seed, wait, ok: false, missing: 'game' }); continue; }
    const lv0 = lvOf(H.G, 'spotdiff').lv;
    let nudges = 0;
    for (let k = 0; k < 8 && phase(H.T) === 'spotdiff' && !H.T.g?.over; k++) { const n0 = H.T.g.nudges; H.step(wait); nudges += H.T.g.nudges - n0; findOne(H); H.step(0.5); }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv, paid = H.G.save.games.stars === 2;
    const ok = wait < 28 ? s?.done && nudges >= 6 && s.hints === 0 && s.y > 0 && lv > lv0 && paid : s?.done && s.hints >= 6 && s.y <= 0 && lv <= lv0 && paid;
    rows.push({ seed, wait, ok, nudges, hints: s?.hints, y: s?.y, t: s?.t, lv0, lv: r2(lv), paid });
  }
  check('the pause rule (#216): at spot the difference\'s top rung the 20 s nudge counts only past twice a difference\'s time (28 s): looking 24 s before each find is no hint (his level goes up); 31 s is (it does not)', rows.every((r) => r.ok), show(rows));
}

// ------------------------------------------------------------------ 3. the friend's step (#211 1c) and the ✕ in the finale (#214)
if (on('friend')) {
  const helped = [], fin = [], finBad = [];
  for (const seed of SEEDS) {
    // untouched until the friend finds one with him (the ladder's last rung, 80 s), then he finds the rest: it is his
    // game (the party, the star: played well), but his level does not move, up or down, though it had the hints
    let H = await spot(seed, 2);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.until(() => H.T.g?.found >= 1, 100);
      const byFriend = H.T.g?.found === 1;
      H.step(1); for (let k = 0; k < 6 && !H.T.g?.over; k++) { findOne(H); H.step(1.2); }
      H.until(() => phase(H.T) === 'menu', 20);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      helped.push({ seed, ok: byFriend && s?.done && s.helped && s.how === 'helped' && s.hints >= 3 && s.y === 0 && lv.lv === lv0.lv && lv.sd === lv0.sd && H.G.save.games.stars === 2, byFriend, how: s?.how, hints: s?.hints, y: s?.y, lv0: lv0.lv, lv: lv?.lv, stars: H.G.save.games.stars });
    } else helped.push({ seed, ok: false, missing: 'game' });
    // all found cleanly and the ✕ during the last cheer: a finished game played well, its star paid, his level moved
    H = await spot(seed, 0);
    if (H) {
      const lv0 = lvOf(H.G, 'spotdiff').lv;
      for (let k = 0; k < 6 && !H.T.g?.over; k++) { H.step(3); findOne(H); }
      H.step(0.5); const over = !!H.T.g?.over && phase(H.T) === 'spotdiff';
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv;
      fin.push({ seed, ok: over && s?.done && s.left === 'x' && s.good && H.G.save.games.stars === 2 && lv > lv0 && H.G.save.games.spotdiff?.played === 1, over, done: s?.done, good: s?.good, stars: H.G.save.games.stars, lv0, lv: r2(lv) });
    } else fin.push({ seed, ok: false, missing: 'game' });
    // the same with 4 taps a difference (three puffs first): finished, but not played well: no star
    H = await spot(seed, 0);
    if (H) {
      for (let k = 0; k < 6 && !H.T.g?.over; k++) { for (let j = 0; j < 3; j++) { H.step(2.5); at(H, 0, ...free(H.T, j * 4 + k)); } H.step(2.5); findOne(H); }
      H.step(0.5); const over = !!H.T.g?.over && phase(H.T) === 'spotdiff';
      xPress(H);
      const s = H.T.lastSig;
      finBad.push({ seed, ok: over && s?.done && s.good === false && s.well === 4 && H.G.save.games.stars == null, over, well: s?.well, random: s?.random, stars: H.G.save.games.stars });
    } else finBad.push({ seed, ok: false, missing: 'game' });
  }
  check('the friend\'s step (#211 1c): a game it helped finish is his (the party, the star) but moves his level neither up nor down', helped.every((r) => r.ok), show(helped));
  check('the ✕ during the finale (#214): everything found, played well: a finished game, its star paid and his level moved', fin.every((r) => r.ok), show(fin));
  check('the ✕ during the finale (#214): everything found with 4 taps a difference (more than 3): finished, not played well, no star', finBad.every((r) => r.ok), show(finBad));
}

// ------------------------------------------------------------------ 4. played well (#214): random tapping without a star
if (on('spot')) {
  // spot the difference: a slow random tapper (a tap every 2 to 3 s anywhere on either picture: no darts, so not "random"
  // by the table's signs) never moves up; the star only in a game where luck kept him at 3 taps a difference or fewer
  const sd = [];
  for (const seed of SEEDS) for (const rung of [0, 4]) {
    const H = await spot(seed, rung);
    if (!H) { sd.push({ seed, rung, ok: false, missing: 'game' }); continue; }
    const L = lab(H.T), lv0 = lvOf(H.G, 'spotdiff').lv, t0 = H.G.time;
    let z = 11 + seed * 7919 + rung * 13; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    while (phase(H.T) === 'spotdiff' && !H.T.g?.over && H.G.time - t0 < 200) { at(H, rnd() < 0.5 ? 0 : 1, rnd() * L.W, rnd() * L.H); H.step(2 + rnd()); }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv, paid = H.G.save.games.stars === 2;
    sd.push({ seed, rung, ok: !!s && lv <= lv0 + 1e-9 && paid === !!s.star && (!paid || s.well <= 3), done: s?.done, how: s?.how, well: s?.well, random: s?.random, why: s?.why, paid, lv0, lv: r2(lv) });
  }
  const paid = sd.filter((r) => r.paid).length;
  check(`played well (#214), spot the difference: a slow random tapper never moves up; a star only for a game luck kept at 3 taps a difference or fewer (${paid} of ${sd.length} games; before, every one)`,
    sd.every((r) => r.ok) && paid <= Math.ceil(sd.length / 3), show(sd));
}
if (on('song')) {
  // copy the song: a random tapper (fast, and slow: a stone every 1.5 to 2.5 s, also while it sings), a first-timer and
  // one who knows the song: no star and never up; a child who copies every tune: the star, up
  const song = [];
  const stone = (H, i) => { const e = H.T.root.querySelector(`.sstone[data-i="${i}"]`); if (e) press(H, e); };
  for (const seed of SEEDS) for (const who of ['fast', 'slow', 'slow-new', 'good']) {
    const H = await labTable(seed, { w: 844, h: 390, lv: { song: sure(0) } });
    if (!H) { song.push({ seed, who, ok: false, missing: 'table' }); continue; }
    const { G, T } = H;
    if (who === 'slow-new') delete G.save.learn.song; // (a first-timer: his wrong notes are tries until he copies one)
    G.save.games.stars = null;
    T.start('song'); H.step(0.1);
    const lv0 = lvOf(G, 'song').lv, t0 = G.time;
    let z = 5 + seed * 104729 + who.length; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    while (phase(T) === 'song' && G.time - t0 < 400) {
      const g = T.g, n = g?.stones?.length ?? 4;
      if (who === 'good') { if (g.phase === 'his' && !T.busy) { for (const i of [...g.tune]) { stone(H, i); H.step(0.4); } } else H.step(0.2); continue; }
      stone(H, Math.floor(rnd() * n));
      H.step(who === 'fast' ? 0.25 + rnd() * 0.2 : 1.5 + rnd());
    }
    H.until(() => phase(T) === 'menu', 30);
    const s = T.lastSig, lv = lvOf(G, 'song').lv, paid = G.save.games.stars === 2;
    // (random: never up; a star only in a game luck carried: a first tune of 2 copied by chance and half his notes right after it)
    const ok = who === 'good' ? s?.done && s.good && paid && lv > lv0 : !!s && lv <= lv0 + 1e-9 && paid === !!s.good && (!paid || (s.well >= 0.5 && T.state.last?.game === 'song'));
    song.push({ seed, who, ok, done: s?.done, how: T.state.last?.game === 'song' ? s?.how : null, well: s?.well, random: s?.random, why: s?.why, paid, lv0, lv: r2(lv), secs: r2(G.time - t0) });
  }
  const rs = song.filter((r) => r.who !== 'good'), lucky = rs.filter((r) => r.paid).length;
  check(`played well (#214), copy the song: random taps (fast, slow, a first-timer's slow ones) never move him up and pay no star (no tune copied: the kind end; one copied by luck: then less than half his notes right), but in a game luck carried (${lucky} of ${rs.length}; at most one in ten); a child who copies every tune: the star, his level up`,
    song.every((r) => r.ok) && lucky <= Math.ceil(rs.length / 10), show(song));
}

// ------------------------------------------------------------------ 5. the turn games: the staircase holds (#216, #211), no star for a mash (#214)
if (on('turns')) {
  const rows = [];
  const cellsOf = (T) => [...T.root.querySelectorAll('.gcell')];
  const hisTurn = (T) => T.kind === 'ttt' && T.turn === 0 && !T.busy;
  const freeCell = (T) => cellsOf(T).find((_, i) => T.g.b[i] == null);
  for (const seed of SEEDS) {
    // the wrong game: the ✕ before his first mark; called away: put away untouched (the friend's step set a mark meanwhile)
    for (const how of ['wrong', 'away']) {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how, ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      T.start('ttt');
      H.until(() => hisTurn(T), 20);
      const m0 = { ...G.save.games.ttt };
      if (how === 'wrong') { H.step(2); xPress(H); } else H.until(() => phase(T) === 'menu' || !T.kind, 220);
      const s = T.lastSig, m = G.save.games.ttt;
      rows.push({ seed, how, ok: s?.how === how && m.s === m0.s && m.step === m0.step && m.left === m0.left + 1 && m.childFirst === !m0.childFirst, sig: s?.how, s0: m0.s, s: m.s, left: m.left });
    }
    // the friend's step: untouched until it sets his mark (80 s), then he plays on to the end: the result counts (won,
    // lost or tied), his level does not move
    {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how: 'helped', ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      G.save.games.stars = null;
      T.start('ttt');
      H.until(() => hisTurn(T), 20);
      const m0 = { ...G.save.games.ttt }, n0 = (m0.won | 0) + (m0.lost | 0) + (m0.tied | 0);
      H.until(() => !hisTurn(T), 100);
      for (let k = 0; k < 12 && T.kind === 'ttt' && phase(T) === 'ttt'; k++) { H.until(() => hisTurn(T) || phase(T) !== 'ttt', 15); if (!hisTurn(T)) break; H.step(1.2); press(H, freeCell(T)); H.step(0.5); }
      H.until(() => phase(T) === 'menu', 20);
      const s = T.lastSig, m = G.save.games.ttt, n = (m.won | 0) + (m.lost | 0) + (m.tied | 0);
      rows.push({ seed, how: 'helped', ok: s?.done && s.helped && s.how === 'helped' && m.s === m0.s && m.step === m0.step && n === n0 + 1 && G.save.games.stars === 2, sig: s?.how, helped: s?.helped, s0: m0.s, s: m.s, n0, n, stars: G.save.games.stars });
    }
    // memory mashed through (a card every 0.15 s, all through its turns too: the table's signs, random) pays no star; a calm
    // game (a card a second and a half into his turn) pays one
    for (const how of ['mash', 'calm']) {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how, ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      G.save.games.stars = null;
      T.start('memory');
      // (the calm one remembers every card: his first a card still down, his second its pair)
      const pick = () => { const g = T.g, up = g.up[0], i = up == null ? g.cards.findIndex((_, j) => !g.gone[j]) : g.faces.findIndex((f, j) => j !== up && !g.gone[j] && f === g.faces[up]); return g.cards[i]; };
      let z = 3 + seed * 7907; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
      for (let k = 0; k < 2000 && phase(T) === 'memory'; k++) {
        if (how === 'mash') { const d = T.g.cards.filter((_, i) => !T.g.gone[i]); if (d.length) press(H, d[Math.floor(rnd() * d.length)]); H.step(0.15); continue; }
        if (!H.until(() => phase(T) !== 'memory' || (T.turn === 0 && !T.busy), 20) || phase(T) !== 'memory') break;
        H.step(1.5); const c = pick(); if (c) press(H, c); H.step(0.3);
      }
      H.until(() => phase(T) === 'menu', 30);
      const s = T.lastSig, paid = G.save.games.stars === 2;
      rows.push({ seed, how, ok: s?.done && (how === 'mash' ? s.random && !paid : !s.random && paid), random: s?.random, why: s?.why, paid });
    }
  }
  check('the turn games (#216, #211): tic-tac-toe left before his first mark (the wrong game), put away untouched (called away), or finished with the friend\'s step: the game is counted, who starts turns, but the staircase does not move',
    rows.filter((r) => r.how !== 'mash' && r.how !== 'calm').every((r) => r.ok), show(rows.filter((r) => r.how !== 'mash' && r.how !== 'calm')));
  const mc = rows.filter((r) => r.how === 'mash' || r.how === 'calm');
  check('the turn games (#214): memory mashed through (a card every 0.15 s, its turns too) is random play: the party, no star; a calm game pays its star',
    mc.every((r) => r.ok), show(mc));
}
if (on('memory')) {
  // memory left while behind: after a few seconds and one card, the wrong game (nothing moves); after his cards and some
  // play, too hard for now (a loss, as before)
  const rows = [];
  for (const seed of SEEDS) for (const late of [false, true]) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, late, ok: false, missing: 'table' }); continue; }
    const { G, T } = H;
    T.start('memory');
    H.until(() => T.kind === 'memory' && T.turn === 0 && !T.busy, 30);
    const m0 = { ...G.save.games.memory };
    const down = () => T.g.cards.filter((_, i) => !T.g.gone[i] && !T.g.up.includes(i));
    let turned = 0;
    for (let k = 0; k < (late ? 6 : 1); k++) { H.until(() => T.turn === 0 && !T.busy, 20); H.step(late ? 3 : 1); const c = down()[0]; if (c) { press(H, c); turned++; } H.step(1.5); }
    H.until(() => T.turn === 0 && !T.busy, 20);
    T.g.score = [0, 1]; // (behind: it has a pair more)
    xPress(H);
    const s = T.lastSig, m = G.save.games.memory;
    const ok = late ? s?.how === 'struggled' && s.behind && m.s < m0.s && m.lost === m0.lost + 1 : s?.how === 'wrong' && m.s === m0.s && m.lost === m0.lost;
    rows.push({ seed, late, ok, how: s?.how, acts: s?.acts, active: s?.active, turned, s0: m0.s, s: m.s, lost0: m0.lost, lost: m.lost });
  }
  check('the turn games (#216): memory left while behind: within a few seconds after one card, the wrong game (nothing moves); after six cards and some play, a loss (too hard for now, as before)', rows.every((r) => r.ok), show(rows));
}
