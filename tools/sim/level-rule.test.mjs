// How a game at the games table ends, and what it pays, in node (#181 one place for the level, #216 how it ended, #211
// the friend's step and the first-time hands, #214 a star only for a game played well): the table's _level, with
// src/dino/skill.js `ending` and `playedWell`. Spot the difference (a game alone), copy the song (its own "played well"),
// tic-tac-toe and memory (the turn games' ladder, dino/ladder.js `hold`). Who is it's act-out under the pause rule
// is in whois-rules.test.mjs, hide and seek's in hide.test.mjs, the pure cases in tools/skill-sim.mjs.
//   node --import ./tools/sim/register.mjs tools/sim/level-rule.test.mjs      (SEEDS=5: five deals a case; V=1: every row;
//   ONLY=ended,pause,friend,spot,quit,slip,song,turns,memory: those sections; FRESH=1: a new park for every case, as
//   before #226, to compare: labTable)
import { makeGame, hushConsole, seeds } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const SEEDS = seeds();
const r2 = (x) => (x == null ? x : +(+x).toFixed(2));
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));
let part = null; // (the section whose cases are playing: its cases share a park, labTable)
const on = (k) => { part = k; return !process.env.ONLY || process.env.ONLY.split(',').includes(k); };
// (the game's own skill.js, the same module the pages load: today's day number for a record saved today)
const SK = await import(new URL('../../src/dino/skill.js', import.meta.url).href);
let SAVE = null; // (engine/save.js, loaded after the first park: its imports read the test slot from the page's address once)

// (node's blank pictures are kept, each drawn once: harness.mjs makeGame's pictures 'keep', #226)

/** The table at its menu with the T. rex (opened again after the ✕ closed it); false: it cannot open (the night). */
async function atMenu(H) {
  const { G } = H, T = G.table, rex = G.actors.find((a) => a.data.id === 1);
  if (G.mode !== 'table' && !G.openTable(rex, 'park')) return false;
  if (T.kind) T.showMenu(); // (a game still on: put away, as a new park has none)
  return T.actor === rex && H.untilAsync(() => T.root?.dataset.phase === 'menu' && ['spotdiff', 'song'].every((k) => T.state.all.includes(k)), 20);
}
/** The dice of a case: mulberry32 (the harness's kind) on a number from its part, seed and place in that part. */
const dice = (key) => {
  let a = 2166136261; for (const c of key) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

/**
 * The lab's park, quiet, the table open with the T. rex at its menu. lv: save.games.lv as the park loads it.
 * One park a section (#226): making and opening one was most of this file's time (about 0.3 s, for some 400 cases at the
 * nightly's 5 seeds), and a case is one game at the table. Each case still starts as on a park of its own: the table at
 * its menu, the save's game records as that park had them (with the case's `lv`, read by the save's own cleaner as a
 * load reads it), the first-time hands learned, nothing on the table from the case before (its signals, its result, a
 * prize, the palm), and the table's own dice, from the case's section, seed and number there: the seed is the deal (the
 * painting, the tunes, the cards, the dinosaur's moves), and a case deals the same game whatever ran before it. The
 * park around the table is the first case's seed's, and goes on with its own dice. (Checked on 31 Dec 2026: four games
 * and half a minute played on every park before its first case, and FRESH=1, a park of its own for every case made with
 * its seed: the same rows but for memory's seconds rounded the other way, 48.15 s and 29.55 s, whole frames, a hair either
 * side of the tie on a later clock.) After the night (it closes the table) the next case makes a park.
 */
let park = null; const cases = {};
async function labTable(seed, { lv = null, w = 1180, h = 820 } = {}) {
  const key = `${part} ${w}x${h}`;
  if (park && (park.key !== key || process.env.FRESH || !(await atMenu(park.H)))) { await park.H.close(); park = null; } // (harness.mjs close)
  if (!park) {
    const H = await makeGame({ scenario: 'games', seed, w, h, params: PARAMS });
    SAVE ??= await import(new URL('../../src/engine/save.js', import.meta.url).href);
    const { G } = H;
    G._checkMeter = () => {}; G.wishes.off = true; G.together.off = true;
    for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
    if (G.learning) G.learning.nextAt = 1e9;
    H.settle();
    if (!(await atMenu(H))) { await H.close(); return null; }
    park = { key, H, save: JSON.stringify(G.save) }; // (as a new park is at its menu, before any case)
  }
  const { H } = park, { G } = H, T = G.table, s0 = JSON.parse(park.save);
  if (lv) s0.games = { ...(s0.games ?? {}), lv };
  const s = SAVE.sanitize(SAVE.migrate(s0));
  G.save.games = s.games ?? {}; G.save.learn = { ...s.learn, spot: 9, song: 9, card: 9, square: 9 }; // (no first-time hands here)
  T.palmUntil = 0; T.prized = null; T.prize = null; T.lastSig = null; T.last = null;
  const n = cases[`${part} ${seed}`] = (cases[`${part} ${seed}`] ?? 0) + 1;
  T.rnd = dice(`${part} ${seed} ${n}`); // (the table's own: its deals and its moves; the park goes on with its own)
  return { ...H, T };
}
const sure = (r) => ({ lv: r, sd: 0.5, last: r, ys: [], n: 9 });
/**
 * A turn game's record above the floor (rung 3, a step of 1: a loss would move it down, so "nothing moves" is checked
 * where something would; at the floor a loss stays at 0), set before it starts. still(m, m0): his level and its
 * staircase as they were.
 */
const lift = (G, k) => { G.save.games[k] = { v: 2, lo: { lv: 3, step: 1, dir: 0, wins: 0 }, t: null, last: null, streak: 0, won: 2, lost: 1, tied: 0, left: 0, childFirst: true }; };
const still = (m, m0) => JSON.stringify(m.lo) === JSON.stringify(m0.lo) && m.streak === m0.streak;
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
/** A find that is not the one the nudge lights (that is the first still to find: spotdiff.js nudge): the last still to find. */
const findOther = (H) => { const d = lab(H.T).diffs.filter((q) => !q.found).at(-1); return d ? at(H, 1, d.x, d.y) : false; };
const xPress = (H) => H.G.hud.xPress();
const lvOf = (G, k) => G.save.games.lv?.[k] ?? null;
// (spot the difference's ladder grew below and above in #194: its rungs 1–7 are the old 0–6, so the cases here moved one
// rung up and play the same paintings with the same numbers. Its records carry the ladder's version, else they are read
// as the old ladder's and mapped)
const SPOT_V = (await import(new URL('../../src/scenes/games/spotdiff.js', import.meta.url).href)).default.skill.v;
/** Spot the difference started at `rung` (his record sure there; rec: a record of its own instead; of this ladder). */
async function spot(seed, rung, rec = null) {
  const H = await labTable(seed, { lv: { spotdiff: { v: SPOT_V, ...(rec ?? sure(rung)) } } });
  if (!H) return null;
  H.G.save.games.stars = null;
  H.T.start('spotdiff');
  return H.until(() => lab(H.T)?.W > 0 && !H.T.busy, 5) ? H : null;
}

// ------------------------------------------------------------------ 1. how it ended (#216): spot the difference
if (on('ended')) {
  const rows = { wrong: [], bored: [], sweep: [], night: [], stuck: [], stuck1: [], hinted: [], unseen: [], tired: [], back: [] };
  for (const seed of SEEDS) {
    // the wrong game: a puff and the ✕ within a few seconds
    let H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(2); at(H, 0, ...free(H.T)); H.step(1.5); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.wrong.push({ seed, ok: s?.how === 'wrong' && s.left === 'x' && lv.lv === lv0.lv && lv.sd === lv0.sd, how: s?.how, t: s?.t, acts: s?.acts, lv0: lv0.lv, lv: lv?.lv });
    } else rows.wrong.push({ seed, ok: false, missing: 'game' });
    // bored: two found, 7 s apart, a few seconds more, then the ✕ (not stuck: no hint, a find 7 s ago)
    H = await spot(seed, 5);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 2; k++) { H.step(7); findOne(H); }
      H.step(7); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.bored.push({ seed, ok: s?.how === 'bored' && s.right === 2 && !s.struggle && s.hints === 0 && lv.lv === lv0.lv && lv.sd === lv0.sd, how: s?.how, t: s?.t, struggle: s?.struggle, hints: s?.hints, lv0: lv0.lv, lv: lv?.lv });
    } else rows.bored.push({ seed, ok: false, missing: 'game' });
    // called away: one found, then nobody touches it until it is put away (the nudges and the friend's step meanwhile
    // were for nobody: no hints); and the night in the middle of a game (last: it closes the table, labTable)
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); findOne(H);
      H.until(() => phase(H.T) === 'menu', 200);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.sweep.push({ seed, ok: s?.left === 'sweep' && s.how === 'away' && s.hints === 0 && lv.lv === lv0.lv, how: s?.how, left: s?.left, hints: s?.hints, helped: s?.helped, lv0: lv0.lv, lv: lv?.lv });
    } else rows.sweep.push({ seed, ok: false, missing: 'game' });
    // bored, a pause he never came back from: two found, then 25 s untouched (the nudge came at 20 s and its pause counts at
    // rung 3), then the ✕: the nudge was for nobody, so he was not stuck (the review of #216, T5): his level stays
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); findOne(H); H.step(3); findOne(H); H.step(25);
      const live = H.T._sig?.hints;
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.unseen.push({ seed, ok: live >= 1 && s?.how === 'bored' && s.hints === 0 && lv.lv === lv0.lv, live, how: s?.how, hints: s?.hints, struggle: s?.struggle, lv0: lv0.lv, lv: lv?.lv });
    } else rows.unseen.push({ seed, ok: false, missing: 'game' });
    // away and back without a step: two found, 100 s untouched (the nudges, the friend finds one with him at 80 s), one
    // touch on the board, then the ✕: the hints of the stretch never had a step of his after them, so they are dropped
    // (P6): three of four done, not stuck: tired, his level stays (before: struggled, a step down)
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); findOne(H); H.step(3); findOne(H); H.step(100);
      const live = H.T._sig?.hints, helped = H.T._sig?.helped;
      beside(H); H.step(2); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.back.push({ seed, ok: live >= 3 && helped && s?.hints === 0 && !s.struggle && s.how === 'tired' && lv.lv === lv0.lv, live, helped, how: s?.how, hints: s?.hints, struggle: s?.struggle, lv0: lv0.lv, lv: lv?.lv });
    } else rows.back.push({ seed, ok: false, missing: 'game' });
    // tired: three of four found (a find every 4 s), then the ✕: not stuck, near the end: his level stays, but the next
    // games are not longer than this one for a while (the cap)
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') }, n = lab(H.T).diffs.length;
      for (let k = 0; k < 3; k++) { H.step(4); findOne(H); }
      H.step(2); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.tired.push({ seed, ok: n === 4 && s?.how === 'tired' && lv.lv === lv0.lv && lv.cap === 3, n, how: s?.how, progress: s?.progress, lv0: lv0.lv, lv: lv?.lv, cap: lv?.cap });
    } else rows.tired.push({ seed, ok: false, missing: 'game' });
    // struggled with no step at all: he keeps touching the board (beside the pictures) for a minute, finds nothing, the
    // hints come (35 s, 50 s), and he leaves: too hard, a step down, though he made fewer than two steps
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 13; k++) { beside(H); H.step(5); }
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.stuck.push({ seed, ok: s?.how === 'struggled' && s.acts === 0 && s.hints >= 2 && s.active >= 30 && lv.lv < lv0.lv - 0.1, how: s?.how, acts: s?.acts, hints: s?.hints, active: s?.active, lv0: lv0.lv, lv: lv?.lv });
    } else rows.stuck.push({ seed, ok: false, missing: 'game' });
    // the same without a hint yet: a puff, then half a minute of touching the board with nothing found (stuck: no right
    // for 30 s), and the ✕ at 33 s, before the first hint at 35 s: one step, a long try, stuck: down
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(1); at(H, 0, ...free(H.T)); for (let k = 0; k < 8; k++) { H.step(4); beside(H); } H.step(1);
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.stuck1.push({ seed, ok: s?.how === 'struggled' && s.acts === 1 && s.hints === 0 && s.struggle && s.active >= 30 && lv.lv < lv0.lv - 0.1, how: s?.how, acts: s?.acts, hints: s?.hints, struggle: s?.struggle, active: s?.active, lv0: lv0.lv, lv: lv?.lv });
    } else rows.stuck1.push({ seed, ok: false, missing: 'game' });
    // a long try with a hint and little done, not stuck at the end: at rung 5 (5 differences, 65 s expected) the first
    // hint at 35 s, two found after it (40 s, 48 s), then the ✕ at 72 s: two of five in over a minute, with a hint: down
    H = await spot(seed, 5);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 8; k++) { beside(H); H.step(4.5); } H.until(() => (H.T._sig?.hints ?? 0) >= 1, 8);
      H.step(4); findOne(H); H.step(8); findOne(H); for (let k = 0; k < 5; k++) { H.step(4.5); beside(H); }
      H.until(() => (H.T._sig?.active ?? 0) >= 72, 10); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.hinted.push({ seed, ok: s?.how === 'struggled' && !s.struggle && s.right === 2 && s.hints === 1 && s.active >= 60 && lv.lv < lv0.lv - 0.1, how: s?.how, struggle: s?.struggle, right: s?.right, hints: s?.hints, active: s?.active, lv0: lv0.lv, lv: lv?.lv });
    } else rows.hinted.push({ seed, ok: false, missing: 'game' });
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); at(H, 0, ...free(H.T)); H.step(3); at(H, 0, ...free(H.T, 3)); H.step(3); at(H, 0, ...free(H.T, 6)); H.step(8); // (three puffs: stuck, as far as the rule can see)
      H.G.setNight(true); H.step(0.2);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.night.push({ seed, ok: s?.left === 'night' && s.how === 'away' && lv.lv === lv0.lv, how: s?.how, left: s?.left, lv0: lv0.lv, lv: lv?.lv });
    } else rows.night.push({ seed, ok: false, missing: 'game' });
  }
  check('how a game ended (#216): the wrong game (a puff and the ✕ within a few seconds): his level stays', rows.wrong.every((r) => r.ok), show(rows.wrong));
  check('how a game ended (#216): bored (two found, not stuck, then the ✕): his level stays (it was not too hard)', rows.bored.every((r) => r.ok), show(rows.bored));
  check('how a game ended (#216): bored after a pause he never came back from (two found, 25 s untouched, the nudge for nobody, then the ✕): his level stays', rows.unseen.every((r) => r.ok), show(rows.unseen));
  check('how a game ended (#216): tired (three of four found, not stuck, then the ✕): his level stays, its length capped', rows.tired.every((r) => r.ok), show(rows.tired));
  check('how a game ended (#216): back from a minute and a half away (its nudges, the friend\'s find), one touch beside the pictures, then the ✕: no step of his after those hints, so none count: tired, his level stays', rows.back.every((r) => r.ok), show(rows.back));
  check('how a game ended (#216): called away (put away untouched after 150 s; the nudges and the friend\'s step in that stretch were for nobody, no hints): his level stays', rows.sweep.every((r) => r.ok), show(rows.sweep));
  check('how a game ended (#216): called away by the night, also after three puffs: his level stays', rows.night.every((r) => r.ok), show(rows.night));
  check('how a game ended (#216): struggled (a minute of touching the board, nothing found, the hints, then the ✕): a step down, though he made no step', rows.stuck.every((r) => r.ok), show(rows.stuck));
  check('how a game ended (#216): struggled with a hint and little done (two of five in over a minute, the hint at 35 s; not stuck in the last 30 s): a step down', rows.hinted.every((r) => r.ok), show(rows.hinted));
  check('how a game ended (#216): struggled before the first hint (a puff, half a minute of touching the board, nothing found, then the ✕): a step down, though he made one step', rows.stuck1.every((r) => r.ok), show(rows.stuck1));
}

// ------------------------------------------------------------------ 2. the pause rule (#216): spot the difference at rung 7
// (6 differences, the top until #194: a difference is about 14 s there: the 20 s nudge comes, lighting the first difference still to find; it counts past
// 28 s of his pause, or when his next find is the one it lit (he took it: the review's B1); a find of another drops it)
if (on('pause')) {
  const rows = [];
  for (const seed of SEEDS) for (const [how, wait] of [['other', 24], ['other', 31], ['lit', 22]]) {
    const H = await spot(seed, 7);
    if (!H) { rows.push({ seed, how, wait, ok: false, missing: 'game' }); continue; }
    const lv0 = lvOf(H.G, 'spotdiff').lv;
    let nudges = 0;
    for (let k = 0; k < 8 && phase(H.T) === 'spotdiff' && !H.T.g?.over; k++) {
      const n0 = H.T.g.nudges, left = lab(H.T).diffs.filter((q) => !q.found).length;
      H.step(how === 'other' && left === 1 ? 15 : wait); nudges += H.T.g.nudges - n0; // (the last one: before the nudge, there is no other to find)
      if (how === 'lit') findOne(H); else findOther(H);
      H.step(0.5);
    }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv, paid = H.G.save.games.stars === 2;
    const ok = how === 'other' && wait < 28 ? s?.done && nudges >= 5 && s.hints === 0 && s.y > 0 && lv > lv0 && paid : s?.done && s.hints >= 5 && s.y <= 0 && lv <= lv0 && paid;
    rows.push({ seed, how, wait, ok, nudges, hints: s?.hints, y: s?.y, t: s?.t, lv0, lv: r2(lv), paid });
  }
  check('the pause rule (#216): at spot the difference\'s rung 7 (6 differences) the 20 s nudge lights a difference; looking 24 s and finding another is no hint (his level goes up); 31 s is (past twice a difference\'s 14 s); 22 s and finding the lit one took the hint (the review\'s B1; never up)', rows.every((r) => r.ok), show(rows));
  // one long look among quick finds: 24 s then another found (the nudge dropped), 31 s (it counts), then a find every 3 s:
  // one hint, not two (a hint dropped by his step never comes back at the next long pause)
  const one = [];
  for (const seed of SEEDS) {
    const H = await spot(seed, 7);
    if (!H) { one.push({ seed, ok: false, missing: 'game' }); continue; }
    H.step(24); findOther(H); H.step(0.5); H.step(31); findOther(H);
    for (let k = 0; k < 6 && !H.T.g?.over; k++) { H.step(3); findOne(H); }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig;
    one.push({ seed, ok: s?.done && s.hints === 1 && s.how === 'finished', hints: s?.hints, how: s?.how });
  }
  check('the pause rule (#216): a nudge his find of another difference dropped does not come back at his next long pause: 24 s, then 31 s, then quick finds: one hint', one.every((r) => r.ok), show(one));
  // 22 s untouched (the nudge lights a difference and waits: under twice a difference's look), then a puff on nothing,
  // then the lit difference and quick finds: his puff was another step, so the nudge was dropped: no hint (pt2/skill.md 2.5
  // "any other step drops it"; the tests' review of #216, A1: nothing checked it)
  const puff = [];
  for (const seed of SEEDS) {
    const H = await spot(seed, 7);
    if (!H) { puff.push({ seed, ok: false, missing: 'game' }); continue; }
    H.step(22); const nudged = H.T.g.nudges, pend = H.T._sig?.pend.length;
    at(H, 0, ...free(H.T)); H.step(1); findOne(H);
    for (let k = 0; k < 8 && !H.T.g?.over; k++) { H.step(3); findOne(H); }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig;
    puff.push({ seed, ok: nudged >= 1 && pend === 1 && s?.done && s.err === 1 && s.hints === 0, nudged, pend, err: s?.err, hints: s?.hints });
  }
  check('the pause rule (#216): 22 s untouched (the nudge lights a difference and waits), a puff on nothing, then the lit one: the puff dropped the nudge, no hint', puff.every((r) => r.ok), show(puff));
  // one long look (31 s: the nudge counts), then three quick finds and the ✕: the hint is in the last 30 s, but he found
  // three after it: not stuck when he left, so not "struggled" (the review of #216, B5)
  const after = [];
  for (const seed of SEEDS) {
    const H = await spot(seed, 7);
    if (!H) { after.push({ seed, ok: false, missing: 'game' }); continue; }
    const lv0 = lvOf(H.G, 'spotdiff').lv;
    H.step(31); findOne(H);
    for (let k = 0; k < 3; k++) { H.step(3); findOne(H); }
    H.step(1); xPress(H);
    const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv;
    after.push({ seed, ok: s?.hints === 1 && s.right === 4 && !s.struggle && s.how !== 'struggled' && lv === lv0, hints: s?.hints, right: s?.right, struggle: s?.struggle, how: s?.how, lv0, lv });
  }
  check('struggling (#216): a hint he played on from (31 s, then three quick finds, then the ✕) is no sign of being stuck: not struggled, his level stays', after.every((r) => r.ok), show(after));
}

// ------------------------------------------------------------------ 3. the friend's step (#211 1c) and the ✕ in the finale (#214)
if (on('friend')) {
  const helped = [], fin = [], finBad = [];
  for (const seed of SEEDS) {
    // untouched until the friend finds one with him (the ladder's last rung, 80 s), then he finds the rest quickly: it is
    // his game (the party, the star: played well), and not too hard (he was not stuck: never touched, then quick), so his
    // level does not move. His record at 3.4 (rung 3): a rule that read it as finished with its hints would move him down
    // towards 2, one that let it count as his own up (#211 1c, #219 1b)
    let H = await spot(seed, 3, { lv: 3.4, sd: 0.8, last: 3, ys: [], n: 9 });
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.until(() => H.T.g?.found >= 1, 100);
      const byFriend = H.T.g?.found === 1;
      H.step(1); for (let k = 0; k < 6 && !H.T.g?.over; k++) { findOne(H); H.step(1.2); }
      H.until(() => phase(H.T) === 'menu', 20);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      helped.push({ seed, how0: 'clean', ok: byFriend && s?.rung === 3 && s?.done && s.helped && s.how === 'helped' && s.hints >= 3 && s.y === 0 && lv.lv === lv0.lv && H.G.save.games.stars === 2, byFriend, how: s?.how, hints: s?.hints, y: s?.y, lv0: lv0.lv, lv: lv?.lv, stars: H.G.save.games.stars });
    } else helped.push({ seed, how0: 'clean', ok: false, missing: 'game' });
    // stuck a minute and a half (touching the board, finding nothing, the hints), the friend finds one with him, then he
    // finds the rest: the party and the star (one tap a find), but the struggle before the step moves him down (#219 1b)
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      for (let k = 0; k < 40 && !(H.T.g?.found >= 1); k++) { beside(H); H.step(4); }
      const byFriend = H.T.g?.found === 1, t = r2(H.T._sig?.active);
      H.step(1); for (let k = 0; k < 6 && !H.T.g?.over; k++) { findOne(H); H.step(1.2); }
      H.until(() => phase(H.T) === 'menu', 20);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      helped.push({ seed, how0: 'stuck', ok: byFriend && s?.done && s.helped && s.helpStruggled && s.how === 'struggled' && s.y === -0.7 && lv.lv < lv0.lv - 0.1 && H.G.save.games.stars === 2, byFriend, t, how: s?.how, hints: s?.hints, y: s?.y, lv0: lv0.lv, lv: lv?.lv, stars: H.G.save.games.stars });
    } else helped.push({ seed, how0: 'stuck', ok: false, missing: 'game' });
    // two found, then away (untouched until the friend finds one with him), then back to find the rest quickly: the hints
    // and the step came while he was not there, so he was not stuck at it: helped, nothing moves (#219 1b, B2)
    H = await spot(seed, 3);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); findOne(H); H.step(3); findOne(H);
      H.until(() => H.T.g?.found >= 3, 100);
      const byFriend = H.T._sig?.helped && H.T.g?.found === 3, mid = H.T._sig?.helpStruggled;
      H.step(1); for (let k = 0; k < 6 && !H.T.g?.over; k++) { findOne(H); H.step(1.2); }
      H.until(() => phase(H.T) === 'menu', 20);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      helped.push({ seed, how0: 'away', ok: byFriend && !mid && s?.done && s.helped && s.how === 'helped' && lv.lv === lv0.lv, byFriend, mid, how: s?.how, hints: s?.hints, lv0: lv0.lv, lv: lv?.lv });
    } else helped.push({ seed, how0: 'away', ok: false, missing: 'game' });
    // the same, later and longer: two of five found in 26 s, touching the board until 34 s, then away; the friend finds one
    // with him (its hints came while he was gone: none counts at its step, so not "too hard" then, though the try was long
    // and under half done), and back he finds the rest: helped, nothing moves (the reviews of #216: B2, the tests' A2)
    H = await spot(seed, 5);
    if (H) {
      const lv0 = { ...lvOf(H.G, 'spotdiff') }, n = lab(H.T).diffs.length;
      H.step(12); findOne(H); H.step(14); findOne(H);
      for (let k = 0; k < 4; k++) { H.step(2); beside(H); }
      H.until(() => H.T._sig?.helped, 120);
      const byFriend = !!H.T._sig?.helped, mid = H.T._sig?.helpStruggled, act = r2(H.T._sig?.active);
      H.step(2); for (let k = 0; k < 8 && !H.T.g?.over; k++) { findOne(H); H.step(1.2); }
      H.until(() => phase(H.T) === 'menu', 20);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      helped.push({ seed, how0: 'away4', ok: n === 5 && byFriend && act >= 40 && !mid && s?.done && s.helped && s.how === 'helped' && lv.lv === lv0.lv, n, byFriend, mid, act, how: s?.how, hints: s?.hints, lv0: lv0.lv, lv: lv?.lv });
    } else helped.push({ seed, how0: 'away4', ok: false, missing: 'game' });
    // all but one found quickly, then away: the friend's step finds the last one at 80 s and the game ends while he is
    // away: the hints of that stretch were for nobody, so not stuck: helped, nothing moves (P1; before: struggled)
    for (const rung of [0, 3]) {
      H = await spot(seed, rung, { lv: rung + 0.4, sd: 0.8, last: rung, ys: [], n: 9 });
      if (!H) { helped.push({ seed, how0: `gone${rung}`, ok: false, missing: 'game' }); continue; }
      const lv0 = { ...lvOf(H.G, 'spotdiff') }, n = lab(H.T).diffs.length;
      for (let k = 0; k < n - 1; k++) { H.step(3); findOne(H); }
      H.until(() => phase(H.T) === 'menu', 230);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      helped.push({ seed, how0: `gone${rung}`, ok: s?.done && s.helped && s.left === 'finished' && s.hints === 0 && s.how === 'helped' && lv.lv === lv0.lv, how: s?.how, hints: s?.hints, struggle: s?.struggle, lv0: lv0.lv, lv: lv?.lv });
    }
    // all found cleanly and the ✕ during the last cheer: a finished game played well, its star paid, his level moved (on
    // the bottom rung, two big ones, #194)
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
    H = await spot(seed, 1);
    if (H) {
      for (let k = 0; k < 6 && !H.T.g?.over; k++) { for (let j = 0; j < 3; j++) { H.step(2.5); at(H, 0, ...free(H.T, j * 10 + k)); } H.step(2.5); findOne(H); } // (j * 10: 120 px apart, three new spots; a pat is within 48 px, spotdiff.js PAT)
      H.step(0.5); const over = !!H.T.g?.over && phase(H.T) === 'spotdiff';
      xPress(H);
      const s = H.T.lastSig;
      finBad.push({ seed, ok: over && s?.done && s.good === false && s.well === 4 && H.G.save.games.stars == null, over, well: s?.well, random: s?.random, stars: H.G.save.games.stars });
    } else finBad.push({ seed, ok: false, missing: 'game' });
  }
  check('the friend\'s step (#211 1c, #219 1b): a game it helped finish is his (the party, the star) and never moves him up; not stuck before it (never touched, away after two finds, or away when it found the last one), nothing moves; stuck a minute and a half before it, a step down', helped.every((r) => r.ok), show(helped));
  check('the ✕ during the finale (#214): everything found, played well: a finished game, its star paid and his level moved', fin.every((r) => r.ok), show(fin));
  check('the ✕ during the finale (#214): everything found with 4 taps a difference (more than 3): finished, not played well, no star', finBad.every((r) => r.ok), show(finBad));
}

// ------------------------------------------------------------------ 4. played well (#214): random tapping without a star
if (on('spot')) {
  // spot the difference: a slow random tapper (a tap every 2 to 3 s anywhere on either picture: no darts, so not "random"
  // by the table's signs) never moves up; the star only in a game where luck kept him at 3 taps a difference or fewer
  const sd = [];
  for (const seed of SEEDS) for (const rung of [1, 5]) {
    const H = await spot(seed, rung);
    if (!H) { sd.push({ seed, rung, ok: false, missing: 'game' }); continue; }
    const L = lab(H.T), lv0 = lvOf(H.G, 'spotdiff').lv, t0 = H.G.time;
    let z = 11 + seed * 7919 + (rung - 1) * 13; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    while (phase(H.T) === 'spotdiff' && !H.T.g?.over && H.G.time - t0 < 200) { at(H, rnd() < 0.5 ? 0 : 1, rnd() * L.W, rnd() * L.H); H.step(2 + rnd()); }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv, paid = H.G.save.games.stars === 2;
    sd.push({ seed, rung, ok: !!s && lv <= lv0 + 1e-9 && paid === !!s.star && (!paid || s.well <= 3), done: s?.done, how: s?.how, well: s?.well, random: s?.random, why: s?.why, paid, lv0, lv: r2(lv) });
  }
  // a fast random tapper (a tap every 0.3 to 0.6 s anywhere: darts, so random by the table's signs): the party, no star,
  // never up
  const fast = [];
  for (const seed of SEEDS) for (const rung of [1, 5]) {
    const H = await spot(seed, rung);
    if (!H) { fast.push({ seed, rung, ok: false, missing: 'game' }); continue; }
    const L = lab(H.T), lv0 = lvOf(H.G, 'spotdiff').lv, t0 = H.G.time;
    let z = 29 + seed * 7919 + (rung - 1) * 13; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    while (phase(H.T) === 'spotdiff' && !H.T.g?.over && H.G.time - t0 < 200) { at(H, rnd() < 0.5 ? 0 : 1, rnd() * L.W, rnd() * L.H); H.step(0.3 + 0.3 * rnd()); }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff').lv;
    fast.push({ seed, rung, ok: !!s?.done && s.random && !s.star && H.G.save.games.stars == null && lv <= lv0 + 1e-9, done: s?.done, random: s?.random, why: s?.why, lv0, lv: r2(lv) });
  }
  check('played well (#214), spot the difference: a fast random tapper (darts) is random play: the party, no star, never up', fast.every((r) => r.ok), show(fast));
  // a careful child who taps each difference he found three times more (its ring bumps: the game's answer, no search):
  // one tap a find, played well, the star (the review of #214, B4: the bumps counted as taps, 4 a find, no star)
  const bump = [];
  for (const seed of SEEDS) {
    const H = await spot(seed, 5);
    if (!H) { bump.push({ seed, ok: false, missing: 'game' }); continue; }
    let bumps = 0;
    for (let k = 0; k < 8 && !H.T.g?.over; k++) {
      H.step(4); findOne(H);
      for (let j = 0; j < 3 && !H.T.g?.over; j++) { H.step(0.8); const d = lab(H.T).diffs.filter((q) => q.found).at(-1); if (d && at(H, 1, d.x, d.y)) bumps++; }
    }
    H.until(() => phase(H.T) === 'menu', 20);
    const s = H.T.lastSig;
    bump.push({ seed, ok: s?.done && bumps >= 9 && s.well === 1 && s.good && H.G.save.games.stars === 2, bumps, well: s?.well, good: s?.good, stars: H.G.save.games.stars });
  }
  check('played well (#214), spot the difference: taps on a difference found already (its ring bumps) are no search: three after each find, still one tap a find, played well, the star', bump.every((r) => r.ok), show(bump));
  const paid = sd.filter((r) => r.paid).length;
  check(`played well (#214), spot the difference: a slow random tapper never moves up; a star only for a game luck kept at 3 taps a difference or fewer (${paid} of ${sd.length} games; before, every one)`,
    sd.every((r) => r.ok) && paid <= Math.ceil(sd.length / 3), show(sd));
}
// ------------------------------------------------------------------ 4b. the quitter (#183; the review of #216, B)
// A child for whom the game is too hard and who gives up: a find, then a puff or two, and the ✕ a few seconds after the
// last puff (13–17 s in), three games in a row. Not stuck by the long signs (no hint yet, no three puffs, no 30 s without
// a find), but he left soon after a mistake, past the wrong game's 10 s and not doing well: too hard, his level comes down
// (else he would never move down). Not the quitter (the focused review of e04a133): the same within 10 s is the wrong
// game (the owner's rule wins); a child doing well whose last tap was a puff is tired
if (on('quit')) {
  const rows = [];
  for (const seed of SEEDS) {
    const rec = { lv: 5.4, sd: 0.5, last: 5, ys: [], n: 9, v: SPOT_V }, lvs = [], hows = [], ts = [];
    for (let k = 0; k < 3; k++) {
      const H = await spot(seed, null, rec); // (the next game on the same park, with dice of its own: another painting, labTable)
      if (!H) break;
      H.step(6); findOne(H);
      for (let j = 0; j <= k % 2; j++) { H.step(4); at(H, 0, ...free(H.T, j)); }
      H.step(3); xPress(H);
      const s = H.T.lastSig;
      hows.push(s?.how); ts.push(s?.t); Object.assign(rec, lvOf(H.G, 'spotdiff')); lvs.push(r2(rec.lv));
    }
    // (a find and one or two puffs are within what rung 5 allows for the found one and the one he is on (5 × 2/5): the
    // first is bored, but it marks the rung; the second and the third are the second in a row at that rung: struggled)
    rows.push({ seed, ok: lvs.length === 3 && hows.join() === 'bored,struggled,struggled' && ts.every((t) => t >= 12 && t <= 20) && lvs[2] <= 5.4 - 0.5, hows, ts, lvs });
    // within 10 s (4.5 s): a find and a puff, or two puffs, then the ✕: the wrong game, nothing moves
    for (const how of ['find,puff', 'puff,puff']) {
      const H = await spot(seed, 3);
      if (!H) { rows.push({ seed, how, ok: false, missing: 'game' }); continue; }
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(1.5); if (how === 'find,puff') findOne(H); else at(H, 0, ...free(H.T, 1));
      H.step(1.5); at(H, 0, ...free(H.T)); H.step(1.5); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.push({ seed, how, ok: s?.how === 'wrong' && s.t < 10 && s.quit && lv.lv === lv0.lv && lv.sd === lv0.sd, got: s?.how, t: s?.t, quit: s?.quit, lv0: lv0.lv, lv: lv?.lv });
    }
    // doing well: a find every 3 s, all but one found, a puff, the ✕ 3 s later: tired (his level stays), not too hard
    for (const rung of [3, 5]) {
      const H = await spot(seed, rung);
      if (!H) { rows.push({ seed, how: `well${rung}`, ok: false, missing: 'game' }); continue; }
      const lv0 = { ...lvOf(H.G, 'spotdiff') }, n = lab(H.T).diffs.length;
      for (let k = 0; k < n - 1; k++) { H.step(3); findOne(H); }
      H.step(2); at(H, 0, ...free(H.T)); H.step(3); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.push({ seed, how: `well${rung}`, ok: s?.how === 'tired' && s.quit && s.right === n - 1 && lv.lv === lv0.lv, got: s?.how, n, right: s?.right, quit: s?.quit, lv0: lv0.lv, lv: lv?.lv });
    }
    // not him: a puff, then a find (he played on), the ✕ 3 s later; or a puff and the ✕ 11 s later (more than QUIT):
    // not stuck, bored, his level stays
    for (const how of ['on', 'later']) {
      const H = await spot(seed, 5);
      if (!H) { rows.push({ seed, how, ok: false, missing: 'game' }); continue; }
      const lv0 = { ...lvOf(H.G, 'spotdiff') };
      H.step(3); findOne(H); H.step(2); at(H, 0, ...free(H.T));
      if (how === 'on') { H.step(3); findOne(H); H.step(3); } else H.step(11);
      xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      rows.push({ seed, how, ok: s?.how === 'bored' && !s.struggle && lv.lv === lv0.lv, got: s?.how, t: s?.t, struggle: s?.struggle, lv0: lv0.lv, lv: lv?.lv });
    }
  }
  // one slip is tired, a pattern too hard (the back-to-back rule, skill.js tooHard): the well game above twice in a row,
  // its record carried as a reload carries it (JSON, the save's cleaner, the table's own): the second one is too hard and
  // his level comes down; with a finished game between them both are tired (back to back only); the wrong game or one he
  // was called away from between them says nothing (the first one's sign stays); a save whose record says quit: 5 (the
  // rung) today makes the first well game the second of the pattern; another rung, yesterday, or an odd value do not
  const twice = [];
  const well = (H) => { const n = lab(H.T).diffs.length; for (let k = 0; k < n - 1; k++) { H.step(3); findOne(H); } H.step(2); at(H, 0, ...free(H.T)); H.step(3); xPress(H); };
  const clean = (H) => { for (let k = 0; k < 12 && !H.T.g?.over; k++) { H.step(3); findOne(H); } H.until(() => phase(H.T) === 'menu', 20); };
  const wrong = (H) => { H.step(1.5); at(H, 0, ...free(H.T, 1)); H.step(1.5); at(H, 0, ...free(H.T)); H.step(1.5); xPress(H); };
  const away = (H) => { H.step(3); findOne(H); H.until(() => phase(H.T) === 'menu', 200); };
  const want = { 'well,well': ['tired', 'struggled'], 'well,clean,well': ['tired', 'finished', 'tired'], 'well,wrong,well': ['tired', 'wrong', 'struggled'], 'well,away,well': ['tired', 'away', 'struggled'],
    '5:well': ['struggled'], '4:well': ['tired'], 'yday:well': ['tired'], 'true:well': ['tired'], 'yes:well': ['tired'] };
  for (const seed of SEEDS) for (const [seq, exp] of Object.entries(want)) {
    const [odd, games] = seq.includes(':') ? seq.split(':') : [null, seq];
    const day = SK.today();
    let rec = { ...sure(5), ...(odd ? { day: odd === 'yday' ? day - 1 : day, quit: { 5: 5, 4: 4, yday: 5, true: true }[odd] ?? odd } : {}) };
    const hows = [], quits = [], lvs = [r2(rec.lv)];
    for (const [k, g] of games.split(',').entries()) {
      const H = await spot(seed, null, rec); // (the next game on the same park, with dice of its own: another painting, labTable)
      if (!H) break;
      ({ well, clean, wrong, away })[g](H);
      const s = H.T.lastSig;
      rec = JSON.parse(JSON.stringify(lvOf(H.G, 'spotdiff')));
      hows.push(s?.how); quits.push(rec.quit); lvs.push(r2(rec.lv));
    }
    const down = hows.map((h, i) => (h === 'struggled' ? lvs[i + 1] < lvs[i] - 0.3 : lvs[i + 1] >= lvs[i] - 0.1 - 1e-9)); // (0.1: a day away's warm-up, yday)
    twice.push({ seed, seq, ok: hows.join() === exp.join() && down.every(Boolean) && quits.at(-1) === 5, hows, quits, lvs });
  }
  check('one slip is tired, a pattern too hard (the back-to-back rule, #216): the well game with a puff at the end twice in a row (the record carried as a reload carries it): tired, then too hard and his level lower; with a finished game between: tired, finished, tired; with the wrong game or one he was called away from between: its sign stays (too hard); a saved quit at this rung today counts, at another rung, yesterday or an odd value (true, \'yes\') not',
    twice.every((r) => r.ok), show(twice));
  check('the quitter (#183): a find, a puff or two, the ✕ a few seconds later (12–20 s in), three games at a rung too hard: each is "too hard" (gave up on a mistake: nothing right since, not doing well), his level half a rung lower or more by the third; not so a puff he played on from (a find since) or one 11 s before the ✕ (bored), the same within 10 s (the wrong game), or a child who found all but one (tired): his level stays',
    rows.every((r) => r.ok), show(rows));
}
if (on('slip')) {
  // "not doing well" is the game's own expected mistakes (the reviews of 537a271 and 858cfa6): more than the game allows
  // for the steps done and the one he is on, spec.E(rung) × min(1, progress + unit) (skill.js mistakes). Pure, on each
  // game's real spec and rungs: one right step (a round, a piece, a difference, a tune, a hider), then one slip in the
  // step he is on and the ✕ 3 s later, 14 s in: never "too hard" (before 858cfa6's review: who is it and the jigsaw at
  // every rung); one mistake more than it allows for those two steps: too hard
  const table = [];
  {
    const spec = {}, size = {};
    for (const g of ['whois', 'jigsaw', 'spotdiff', 'song']) spec[g] = (await import(new URL(`../../src/scenes/games/${g}.js`, import.meta.url).href)).default.skill;
    const { LEVELS } = await import(new URL('../../src/scenes/games/whois-deal.js', import.meta.url).href);
    const { RUNGS } = await import(new URL('../../src/scenes/games/spotdiff-pic.js', import.meta.url).href);
    const JR = (await import(new URL('../../src/scenes/games/jigsaw.js', import.meta.url).href)).RUNGS;
    // (steps in a game at rung r: who is it its rounds; the jigsaw its pieces, side²; spot the difference its
    // differences; the song its three tunes, the share of one its unit)
    size.whois = (r) => LEVELS[r].rounds; size.jigsaw = (r) => JR[r].side ** 2; size.spotdiff = (r) => RUNGS[r].n; size.song = () => 3;
    const base = { done: false, left: 'x', active: 14, t: 14, quit: true, struggle: false, hints: 0 };
    for (const [g, sp] of Object.entries(spec)) for (let r = 0; r <= sp.top; r++) {
      const n = size[g](r), E = sp.E(r), unit = 1 / n, allow = E * Math.min(1, 2 / n);
      const slip = SK.ending({ ...base, rung: r, acts: 2, right: 1, err: 1, progress: 1 / n, unit }, sp);
      const quitter = SK.ending({ ...base, rung: r, acts: 1 + Math.floor(allow + 1e-9) + 1, right: 1, err: Math.floor(allow + 1e-9) + 1, progress: 1 / n, unit }, sp);
      table.push({ g, r, n, E, ok: Number.isInteger(n) && slip !== 'struggled' && quitter === 'struggled', slip, quitter });
    }
    // hide and seek: its own count, E_HIDER(rung) empty covers a hider found and the one he seeks (hide.js, sig.Eso; its
    // 12 rungs since #189)
    const { E_HIDER } = await import(new URL('../../src/scenes/games/hide.js', import.meta.url).href), { RUNGS: HR } = await import(new URL('../../src/scenes/games/hide-spots.js', import.meta.url).href);
    for (let r = 0; r < HR.length; r++) {
      const eh = E_HIDER(r), Eso = 2 * eh, sp = { top: HR.length - 1, T: () => 60, E: () => 27 };
      const slip = SK.ending({ ...base, rung: r, acts: 2, right: 1, err: 1, progress: 1 / 9, Eso }, sp);
      const quitter = SK.ending({ ...base, rung: r, acts: 2 + Math.floor(Eso), right: 1, err: Math.floor(Eso) + 1, progress: 1 / 9, Eso }, sp);
      table.push({ g: 'hide', r, Eso, ok: slip !== 'struggled' && quitter === 'struggled', slip, quitter });
    }
  }
  check('not doing well (the review of 858cfa6): in who is it, the jigsaw, spot the difference, copy the song and hide and seek, at every rung, one right step then one slip and the ✕: never "too hard"; one mistake more than the game allows for those two steps: too hard',
    table.every((r) => r.ok), show(table));
  // the real games. Spot the difference at rung 3 (E 4, four differences): one found, then one or two puffs (the two
  // steps allow 2): bored; none found and two puffs (the first step allows 1): struggled; one puff his only step after
  // 11 s: the wrong game (the owner's "before his first real step", #216). Copy the song at rung 3 (E 3, a tune a step):
  // in the first tune a right note and one miss: bored, two misses: struggled; in the second tune two misses: bored (two
  // tunes allow 2); its kind end after the third miss ended by itself: no quit sign, so the next good game with one slip
  // at the same rung is tired, not the second of a pattern. Each row's scenario (found, mistakes) is checked before its
  // outcome: a row that did not play as meant says so (want)
  const rows = [];
  const row = (r, want, ok) => rows.push({ ...r, ok: want.every(Boolean) && ok, want: want.every(Boolean) ? undefined : 'the scenario did not play as meant' });
  for (const seed of SEEDS) {
    for (const [f, p] of [[1, 1], [1, 2], [0, 2]]) {
      const how = `spot ${f} found, ${p} puffs`;
      const H = await spot(seed, 3);
      if (!H) { rows.push({ seed, how, ok: false, missing: 'game' }); continue; }
      const lv0 = { ...lvOf(H.G, 'spotdiff') }, n = lab(H.T).diffs.length, E = H.T.plugin.skill.E(H.T.rung), over = p > E * Math.min(1, (f + 1) / n);
      if (f) { H.step(5); findOne(H); } else H.step(2);
      for (let j = 0; j < p; j++) { H.step(3 + (f ? 0 : 1.5)); at(H, 0, ...free(H.T, j)); }
      H.step(3); xPress(H);
      const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
      row({ seed, how, got: s?.how, n, E, right: s?.right, err: s?.err, t: s?.t, lv0: lv0.lv, lv: lv?.lv }, [s?.right === f, s?.err === p, n === 4, s?.t >= 10, s?.quit, !s?.struggle, over === !f],
        s.how === (over ? 'struggled' : 'bored') && (over ? lv.lv < lv0.lv : lv.lv === lv0.lv));
    }
    {
      const H = await spot(seed, 3);
      if (!H) { rows.push({ seed, how: 'one tap', ok: false, missing: 'game' }); } else {
        const lv0 = { ...lvOf(H.G, 'spotdiff') };
        H.step(11); at(H, 0, ...free(H.T)); H.step(1.5); xPress(H);
        const s = H.T.lastSig, lv = lvOf(H.G, 'spotdiff');
        row({ seed, how: 'one tap', got: s?.how, t: s?.t, acts: s?.acts, lv0: lv0.lv, lv: lv?.lv }, [s?.acts === 1, s?.err === 1, s?.t >= 10, s?.quit], s.how === 'wrong' && lv.lv === lv0.lv);
      }
    }
  }
  for (const seed of SEEDS) { // (the song on a phone: its own park, labTable)
    const stone = (H, i) => { const e = H.T.root.querySelector(`.sstone[data-i="${i}"]`); if (e) press(H, e); return !!e; };
    const his = (H) => H.until(() => H.T.g?.phase === 'his' && !H.T.busy, 30);
    const copy = (H) => { his(H); for (const i of [...H.T.g.tune]) { H.step(2.5); stone(H, i); } H.step(0.2); };
    const miss = (H) => { his(H); const g = H.T.g; H.step(2); stone(H, (g.tune[g.pos] + 1) % g.stones.length); };
    const song = async (sd, rec) => { const H = await labTable(sd, { w: 844, h: 390, lv: { song: rec } }); if (!H) return null; H.G.save.games.stars = null; H.T.start('song'); H.step(0.1); return H; };
    for (const [tunes, m] of [[0, 1], [0, 2], [1, 2]]) {
      const how = `song ${tunes} tunes, ${m} misses`, over = m > 3 * Math.min(1, (tunes + 1) / 3);
      const H = await song(seed, sure(3));
      if (!H) { rows.push({ seed, how, ok: false, missing: 'table' }); continue; }
      const lv0 = lvOf(H.G, 'song').lv;
      if (tunes) copy(H);
      // (his turn is the active time, not the tune it plays: a few seconds before each note, and the ✕ in his turn after
      // the replay, 10 s at least)
      his(H); H.step(5); stone(H, H.T.g.tune[0]); for (let j = 0; j < m; j++) { his(H); H.step(4); const g = H.T.g; stone(H, (g.tune[g.pos] + 1) % g.stones.length); }
      his(H); H.step(2); H.G.hud.xPress();
      const s = H.T.lastSig, lv = lvOf(H.G, 'song').lv;
      row({ seed, how, got: s?.how, err: s?.err, progress: r2(s?.progress), unit: r2(s?.unit), t: s?.t, lv0, lv: r2(lv) }, [s?.err === m, r2(s?.progress) === r2(tunes / 3), r2(s?.unit) === 0.33, s?.t >= 10, s?.quit, over === (tunes === 0 && m === 2)],
        s.how === (over ? 'struggled' : 'bored') && (over ? lv < lv0 : lv === lv0));
    }
    {
      let H = await song(seed, sure(3));
      if (!H) { rows.push({ seed, how: 'kind', ok: false, missing: 'table' }); continue; }
      const kLv0 = lvOf(H.G, 'song').lv;
      copy(H); miss(H); miss(H); miss(H);
      H.until(() => phase(H.T) === 'menu', 30);
      const k = H.T.lastSig, rec = JSON.parse(JSON.stringify(lvOf(H.G, 'song')));
      // (the kind end is a struggle (the review of #189 step 6): his level goes down and the next game would come a rung
      // lower; the claim here is its quit sign, so the next game is put at the same rung, his record otherwise as it was)
      const kLv = rec.lv; Object.assign(rec, { lv: k?.rung, last: k?.rung, fall: false, ys: [] });
      H = await song(seed, rec); // (with dice of its own: labTable)
      if (!H) { rows.push({ seed, how: 'kind', ok: false, missing: 'table' }); continue; }
      copy(H); copy(H); miss(H); H.step(2); H.G.hud.xPress();
      const s = H.T.lastSig, lv = lvOf(H.G, 'song').lv;
      row({ seed, how: 'kind', kind: { done: k?.done, how: k?.how, quit: k?.quit, err: k?.err, rung: k?.rung, lv: [kLv0, kLv] }, recQuit: rec.quit, next: { how: s?.how, rung: s?.rung, quitBefore: s?.quitBefore, progress: r2(s?.progress), err: s?.err }, lv0: rec.lv, lv },
        [k?.done, k?.quit, k?.err === 3, s?.rung === k?.rung, s?.quit, s?.err === 1, r2(s?.progress) === 0.67], k?.how === 'struggled' && kLv < kLv0 && rec.quit == null && !s.quitBefore && s.how === 'tired' && lv === rec.lv);
    }
  }
  check('not doing well, in the real games (the reviews of 537a271 and 858cfa6): spot the difference at rung 3, one found and one or two puffs, the ✕: bored; none found and two puffs: struggled; one puff his only step after 11 s: the wrong game. Copy the song at rung 3: a right note and one miss in the first tune: bored, two: struggled; two misses in the second tune: bored; its kind end (the third miss) is a struggle (his level down: the review of #189 step 6) and sets no quit sign, so a good game after it at the same rung with one slip at two thirds is tired',
    rows.every((r) => r.ok), show(rows));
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
    // memory while behind (a pair down: its result is a loss, so a rule that let these count would step the staircase
    // down): the ✕ a few seconds in (the wrong game); put away untouched by the sweep (the friend's step turned a pair with
    // him meanwhile: not his); the night a few cards in (called away). The game is counted as left, who starts turns, the
    // staircase does not move (#216; the review's T2). (The night last: it closes the table, labTable)
    const behind = async (how) => {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how, ok: false, missing: 'table' }); return; }
      const { G, T } = H;
      lift(G, 'memory');
      T.start('memory');
      H.until(() => T.kind === 'memory' && T.turn === 0 && !T.busy, 30);
      const m0 = { ...G.save.games.memory }, down = () => T.g.cards.filter((_, i) => !T.g.gone[i] && !T.g.up.includes(i));
      if (how === 'wrong') { H.step(2); T.g.score = [0, 1]; xPress(H); }
      else if (how === 'sweep') { for (let k = 0; k < 2400 && T.kind === 'memory'; k++) { if (T.g) T.g.score = [0, 1]; H.step(0.1); } }
      else {
        for (let k = 0; k < 4; k++) { H.until(() => T.turn === 0 && !T.busy, 20); H.step(2); const c = down()[0]; if (c) press(H, c); H.step(1.5); }
        H.until(() => T.turn === 0 && !T.busy, 20); T.g.score = [0, 1]; G.setNight(true); H.step(0.2);
      }
      const s = T.lastSig, m = G.save.games.memory, want = { wrong: 'wrong', sweep: 'away', night: 'away' }[how];
      rows.push({ seed, how, ok: s?.how === want && s.behind && still(m, m0) && m.lost === m0.lost && m.left === m0.left + 1 && m.childFirst === !m0.childFirst, sig: s?.how, left: s?.left, behind: s?.behind, lo0: m0.lo, lo: m.lo, lost0: m0.lost, lost: m.lost });
    };
    await behind('wrong'); await behind('sweep');
    // the friend's step: tic-tac-toe untouched until it sets his mark (80 s), then he plays on to the end: the result
    // counts (won, lost or tied), who starts turns, his level does not move (not stuck: a minute untouched is not a try)
    {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how: 'helped', ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      G.save.games.stars = null;
      lift(G, 'ttt');
      T.start('ttt');
      H.until(() => hisTurn(T), 20);
      const m0 = { ...G.save.games.ttt }, n0 = (m0.won | 0) + (m0.lost | 0) + (m0.tied | 0);
      H.until(() => !hisTurn(T), 100);
      for (let k = 0; k < 12 && T.kind === 'ttt' && phase(T) === 'ttt'; k++) { H.until(() => hisTurn(T) || phase(T) !== 'ttt', 15); if (!hisTurn(T)) break; H.step(1.2); press(H, freeCell(T)); H.step(0.5); }
      H.until(() => phase(T) === 'menu', 20);
      const s = T.lastSig, m = G.save.games.ttt, n = (m.won | 0) + (m.lost | 0) + (m.tied | 0);
      rows.push({ seed, how: 'helped', ok: s?.done && s.helped && s.how === 'helped' && still(m, m0) && n === n0 + 1 && m.childFirst === !m0.childFirst && G.save.games.stars === 2, sig: s?.how, helped: s?.helped, lo0: m0.lo, lo: m.lo, n0, n, first0: m0.childFirst, first: m.childFirst, stars: G.save.games.stars });
    }
    // the ✕ between the last move and the end (shown 1 s later): a finished game with its result, not a game left (table
    // _sigEnd: tic-tac-toe's result is no longer null; the review of 8fda496)
    {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how: 'xLast', ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      lift(G, 'ttt');
      T.start('ttt');
      const res = () => (T.kind === 'ttt' && T.g ? T.plugin.result(T) : null);
      H.until(() => hisTurn(T), 20);
      const m0 = { ...G.save.games.ttt }, n0 = (m0.won | 0) + (m0.lost | 0) + (m0.tied | 0);
      for (let k = 0; k < 12 && phase(T) === 'ttt' && res() == null; k++) { H.until(() => hisTurn(T) || res() != null || phase(T) !== 'ttt', 15); if (!hisTurn(T) || res() != null) break; H.step(1.2); press(H, freeCell(T)); H.until(() => !hisTurn(T), 2); }
      H.until(() => res() != null || phase(T) !== 'ttt', 15);
      const at = phase(T), r = res();
      xPress(H); H.until(() => !T.kind || phase(T) === 'menu', 5);
      const s = T.lastSig, m = G.save.games.ttt, n = (m.won | 0) + (m.lost | 0) + (m.tied | 0);
      rows.push({ seed, how: 'xLast', ok: at === 'ttt' && r != null && !!s?.done && s.left === 'x' && n === n0 + 1 && (m.left | 0) === (m0.left | 0), at, r, done: s?.done, left: s?.left, n0, n });
    }
    // the friend's step in a game he was stuck in (#219 1b), as the table's _level sees its end: won with its help, the
    // staircase holds (never up); lost, it steps down (a loss). The signals set as a stuck game's at the step
    for (const r of [1, -1]) {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how: `stuck${r}`, ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      lift(G, 'ttt');
      T.start('ttt');
      H.until(() => hisTurn(T), 20);
      const m0 = { ...G.save.games.ttt };
      Object.assign(T._sig, { helped: true, helpStruggled: true });
      const s = T._level('finished', r), m = G.save.games.ttt;
      const ok = s?.how === 'struggled' && m.childFirst === !m0.childFirst && (r > 0 ? still(m, m0) && m.won === m0.won + 1 : m.lo.lv === m0.lo.lv - m0.lo.step && m.lost === m0.lost + 1);
      rows.push({ seed, how: `stuck${r}`, ok, sig: s?.how, lo0: m0.lo, lo: m.lo, won: m.won, lost: m.lost });
      T._stopPlugin?.();
    }
    // a game tapped at random (its signs: taps through the dinosaur's turns and fast reactions, as the table counts them):
    // won, his level holds (a random tapper never moves up, skill.md; the reviews of the integration found mashing at the
    // table moved the rung 0 → 1); lost, it steps down as any loss (skill.js's half step down for a game alone). Counted,
    // who starts turns, both ways
    for (const r of [1, -1]) {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, how: `random${r}`, ok: false, missing: 'table' }); continue; }
      const { G, T } = H;
      lift(G, 'ttt');
      T.start('ttt');
      H.until(() => hisTurn(T), 20);
      const m0 = { ...G.save.games.ttt };
      Object.assign(T._sig, { taps: [0.5, 1, 1.5, 2].map((t) => ({ t, ready: false })), reacts: [0.2, 0.25, 0.3] });
      const s = T._level('finished', r), m = G.save.games.ttt;
      const ok = s?.random === true && s.how === 'finished' && m.childFirst === !m0.childFirst && (r > 0 ? still(m, m0) && m.won === m0.won + 1 : m.lo.lv === m0.lo.lv - m0.lo.step && m.lost === m0.lost + 1);
      rows.push({ seed, how: `random${r}`, ok, sig: s?.how, random: s?.random, why: s?.why, lo0: m0.lo, lo: m.lo, won: m.won, lost: m.lost });
      T._stopPlugin?.();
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
    await behind('night');
  }
  check('the turn games (#216, #211, #219): memory left behind a pair within a few seconds (the wrong game), put away by the sweep or the night while behind (called away), tic-tac-toe finished with the friend\'s step: the game is counted, who starts turns, but the staircase does not move; one he was stuck in before the step: won, it holds (never up), lost, a loss; one tapped at random: won, it holds (never up), lost, a loss; the ✕ between its last move and its end: finished, with its result',
    rows.filter((r) => r.how !== 'mash' && r.how !== 'calm').every((r) => r.ok), show(rows.filter((r) => r.how !== 'mash' && r.how !== 'calm')));
  const mc = rows.filter((r) => r.how === 'mash' || r.how === 'calm');
  check('the turn games (#214): memory mashed through (a card every 0.15 s, its turns too) is random play: the party, no star; a calm game pays its star',
    mc.every((r) => r.ok), show(mc));
}
if (on('memory')) {
  // memory left while behind: after a few seconds and one card, the wrong game (nothing moves); after his cards and some
  // play, too hard for now (a loss, as before); a quick player (six cards, each half a second into his turn: under 10 s of
  // his own, over 10 s with its turns) also: the wrong game is the game's seconds, the dinosaur's turns too (the review's D3)
  const rows = [];
  for (const seed of SEEDS) for (const how of ['soon', 'late', 'quick']) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, how, ok: false, missing: 'table' }); continue; }
    const { G, T } = H;
    lift(G, 'memory');
    T.start('memory');
    H.until(() => T.kind === 'memory' && T.turn === 0 && !T.busy, 30);
    const m0 = { ...G.save.games.memory };
    const down = () => T.g.cards.filter((_, i) => !T.g.gone[i] && !T.g.up.includes(i));
    let turned = 0;
    for (let k = 0; k < (how === 'soon' ? 1 : 6); k++) { H.until(() => T.turn === 0 && !T.busy, 20); H.step({ soon: 1, late: 3, quick: 0.5 }[how]); const c = down()[0]; if (c) { press(H, c); turned++; } H.step(how === 'quick' ? 0.3 : 1.5); }
    H.until(() => T.turn === 0 && !T.busy, 20);
    T.g.score = [0, 1]; // (behind: it has a pair more)
    xPress(H);
    const s = T.lastSig, m = G.save.games.memory;
    const lost = s?.how === 'struggled' && s.behind && m.lo.lv === m0.lo.lv - m0.lo.step && m.lost === m0.lost + 1;
    const ok = how === 'soon' ? s?.how === 'wrong' && still(m, m0) && m.lost === m0.lost : how === 'late' ? lost : lost && s.active < 10 && s.span >= 10;
    rows.push({ seed, how, ok, sig: s?.how, acts: s?.acts, active: s?.active, span: s?.span, turned, lo0: m0.lo, lo: m.lo, lost0: m0.lost, lost: m.lost });
  }
  check('the turn games (#216): memory left while behind: within a few seconds after one card, the wrong game (nothing moves); after six cards and some play, a loss (too hard for now, as before); six quick cards (his own seconds under 10, the game\'s with its turns over): a loss too (the review\'s D3)', rows.every((r) => r.ok), show(rows));
  // never touched: the friend's step turns a pair with him (80 s), then the ✕ while behind: under two steps of his own,
  // the wrong game (its cards are not his: the review of #216)
  const own = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { own.push({ seed, ok: false, missing: 'table' }); continue; }
    const { G, T } = H;
    lift(G, 'memory');
    T.start('memory');
    H.until(() => T.kind === 'memory' && T.turn === 0 && !T.busy, 30);
    const m0 = { ...G.save.games.memory };
    const helped = H.until(() => T._sig?.helped, 120);
    H.until(() => T.turn === 0 && !T.busy, 10); H.step(2);
    T.g.score = [T.g.score[0], T.g.score[0] + 1];
    xPress(H);
    const s = T.lastSig, m = G.save.games.memory;
    own.push({ seed, ok: helped && s?.how === 'wrong' && s.acts === 0 && still(m, m0) && m.lost === m0.lost, helped, how: s?.how, acts: s?.acts, lo0: m0.lo, lo: m.lo });
  }
  check('the turn games (#216): memory never touched, the friend\'s step turned a pair with him, the ✕ while behind: its cards are not his steps, so the wrong game: nothing moves', own.every((r) => r.ok), show(own));
}
