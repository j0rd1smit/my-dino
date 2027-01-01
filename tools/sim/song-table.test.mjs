// Copy the song at the games table (#173, the games lab; play test 2), in node: the game rules of
// tools/smoke-games-song.mjs (#184 wave 3), on a phone (844 × 390) as there. What the game decides is logic: the tune and
// its notes, whose turn it is, the row of dots and their colours, the wrong note's order of feelings (from its own log,
// on the game's clock), the ladder, his signals and level, the star. What stays in the browser: the sound itself, and
// the real rectangles (the board here has no ✕ beside it, so the stones' sizes below are the game's own numbers on a
// board a little wider than a real phone's).
// #195 (play test 3's review, G1 and G2): the first tunes show how (the coach's hand on the first stone, learned after two
// tunes copied), a wrong note before the first tune is copied is a try and never a miss (a first-timer who explored was
// out in 20 s), and a tap while the stones sing glows softly. The hand's target here is the stone's box as the game lays
// it out (`boxes`: node has no rectangles); that the hand is drawn there is the browser's.
// The browser opened its park with ?calm=weather,games: the harness applies the test flags from PARAMS once, as main.js
// does, so no shower and no game of the dinosaurs starts by itself; here the lab page's quiet too (no meter, no wishes).
//   node --import ./tools/sim/register.mjs tools/sim/song-table.test.mjs      (SEEDS=5: five deals a check; V=1: every row;
//   FRESH=1: a new park for every check, as before #226, to compare: labTable)
import { makeGame, hushConsole, seeds } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const SEEDS = seeds();
/** The first ladder's rung r, where it went (song.js OLD_TO_NEW, #189: 3 stones came below it): the checks below that play 4 stones were written on it. */
const OLD = (r) => r + 1;

/** The table at its menu with the T. rex (opened again after the ✕ closed it); false: it cannot open (said why for a new park: seed). */
async function atMenu(H, seed = null) {
  const { G } = H, T = G.table, rex = G.actors.find((a) => a.data.id === 1);
  if (G.mode !== 'table' && !G.openTable(rex, 'park')) { if (seed != null) console.log(`WAIT-TIMEOUT the games table opens (seed ${seed}, mode ${G.mode})`); return false; }
  if (T.kind) T.showMenu(); // (a game still on: put away, as a new park has none)
  return T.actor === rex && H.untilAsync(() => T.root?.dataset.phase === 'menu' && T.state.all.includes('song'), 20);
}
/** The table's dice for a check: mulberry32 (the harness's kind) on a number from its seed and its place. */
const dice = (key) => {
  let a = 2166136261; for (const c of key) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

/**
 * The lab's park (the browser's labPage): the test flags, no meter, no wishes, no games of their own, no tricks to learn;
 * the table open with the T. rex (id 1) at its menu, the lab's games loaded, every call of the shared row recorded
 * (prog: [done, total, colours, the game's phase]). → the harness handles, T and prog, or null (said why).
 * One park for the file (#226): making and opening one took about 0.3 s, and this file made 16 a seed, for checks that
 * are each a game or a few at the table. Each check still starts as on a park of its own: the table at its menu, the
 * save's game records and first-time hands as that park had them (nothing played, the song's hand not learned), the
 * coach's hands as new (none on screen or waiting, none shown this visit), the row's log empty, the dinosaur's own look,
 * nothing on the table from the check before (its signals, its result, a prize, the palm), and the table's own dice,
 * from the check's seed and its number there: the seed is the deal (the tunes), the same whatever ran before. The park
 * around the table is the first check's seed's, and goes on with its own dice. (Checked on 31 Dec 2026 against FRESH=1,
 * a park of its own for every check made with its seed: the same rows but for the game log's times, on the park's clock,
 * and two lengths rounded the other way: 28.65 s and 15.55 s, whole frames, a hair either side of the tie on a later clock.)
 * (Node's blank pictures are kept, each drawn once: harness.mjs makeGame's pictures 'keep', #226.)
 */
let SAVE = null; // (engine/save.js, loaded after the first park: its imports read the test slot from the page's address once)
let P = null; const checks = {};
async function labTable(seed, { w = 844, h = 390 } = {}) {
  const key = `${w}x${h}`;
  if (P && (P.key !== key || process.env.FRESH || !(await atMenu(P.H)))) { await P.H.close(); P = null; } // (harness.mjs close)
  if (!P) {
    const H = await makeGame({ scenario: 'games', seed, w, h, params: PARAMS });
    SAVE ??= await import(new URL('../../src/engine/save.js', import.meta.url).href);
    const { G } = H;
    G._checkMeter = () => {}; G.wishes.off = true; G.together.off = true;
    for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
    if (G.learning) G.learning.nextAt = 1e9;
    H.settle();
    if (!G.calm?.weather || !G.calm?.games) { console.log(`FAIL  the lab's park is calm (seed ${seed}: ${JSON.stringify(G.calm)})`); process.exitCode = 1; }
    if (!(await atMenu(H, seed))) { await H.close(); return null; }
    const T = G.table, prog = [], f = T.progress;
    T.progress = function (d, t, o) { prog.push([d, t, [...(o?.colors ?? [])], T.g?.phase ?? null]); return f.call(this, d, t, o); };
    P = { key, H, prog, look: T.lookAt, save: JSON.stringify(G.save) }; // (as a new park is at its menu, before any check)
  }
  const { H, prog } = P, { G } = H, T = G.table, C = G.coach, s = SAVE.sanitize(SAVE.migrate(JSON.parse(P.save)));
  G.save.games = s.games ?? {}; G.save.learn = s.learn ?? {};
  if (C.cur) C._end();
  C.offers.clear(); C.ready(); C.log.length = 0; // (the coach's log keeps its last 200: full, a check's slice from its length would be empty; the review of #226)
  T.lookAt = P.look; T.palmUntil = 0; T.prized = null; T.prize = null; T.lastSig = null; T.last = null; prog.length = 0;
  const n = checks[`${seed} ${key}`] = (checks[`${seed} ${key}`] ?? 0) + 1;
  T.rnd = dice(`${seed} ${key} ${n}`); // (the table's own: its tunes; the park goes on with its own)
  return { ...H, T, prog };
}

/** A tap on stone i (pressed and lifted, one finger). */
function tapStone(H, i, id = 7) {
  const e = H.T.root.querySelector(`.sstone[data-i="${i}"]`);
  if (!e) return false;
  const o = { bubbles: true, cancelable: true, clientX: 0, clientY: 0, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  e.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  e.dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 }));
  return true;
}
const phase = (T) => T.root?.dataset.phase;
/** A game of the song at a rung of the shared ladder (the level rule picks round(lv) for a sure record with no history; v: this ladder's, #189). */
function startAt(H, lv) {
  const { G, T } = H;
  if (T.kind) T.showMenu(); // (a game on the table: put away first; at the menu already, nothing to do)
  G.save.games.lv = { ...(G.save.games.lv || {}), song: { lv, sd: 0.5, v: 2 } };
  G.save.games.stars = null;
  T.palmUntil = 0; T.start('song');
  H.step(1 / 60);
}
/** His turn (the tune sung, the table not busy) or the end. */
const his = (H, sec = 30) => H.until(() => phase(H.T) === 'end' || (H.T.g?.phase === 'his' && !H.T.busy), sec);
/** He copies the tune: each stone of it, a moment apart. */
function playTune(H, gap = 0.3) { for (const i of [...(H.T.g?.tune ?? [])]) { tapStone(H, i); H.step(gap); } }
/** He copies the tune in play now (his turn first), then waits for the next turn: the game's misses count from here on. */
function copyFirst(H) { if (!his(H) || phase(H.T) === 'end') return false; playTune(H); return H.until(() => phase(H.T) === 'end' || (H.T.g?.tunesDone >= 1 && H.T.g.phase === 'tune'), 10); }
/** The stones' boxes as a page lays them out (node has none): what the coach's hand aims at. */
function boxes(T) {
  T.layout();
  for (const e of T.root.querySelectorAll('.sstone')) {
    const st = e.style, x = parseFloat(st.left) || 0, y = parseFloat(st.top) || 0, w = parseFloat(st.width) || 0;
    e.getBoundingClientRect = () => ({ left: x, top: y, width: w, height: w, right: x + w, bottom: y + w, x, y });
    e.style.opacity = '1';
  }
}
/** Where the hand taps on stone i (the middle of its box, as the coach aims at { el, dy: 0.5 }). */
const mid = (T, i) => { const r = T.root.querySelector(`.sstone[data-i="${i}"]`).getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; };
/** The hand's shows of the song since game time t0 (the coach's own log: where it pointed). */
const hands = (G, c0) => G.coach.log.slice(c0).filter((e) => e.skill === 'song');
const rings = (T) => [...T.root.querySelectorAll('.gprog > i')].map((r) => ({ on: r.classList.contains('on'), next: r.classList.contains('next'), c: r.style.getPropertyValue('--c') }));
const colours = (T) => [...T.root.querySelectorAll('.sstone')].map((s) => s.style.getPropertyValue('--c'));
const lab = (T) => T.state.lab;
/** The first miss, wah-wah, head shake, "listen!" and replay in the game's log from game time `from`. */
const seq = (log, from) => { const after = log.filter((e) => e.t >= from), find = (k) => after.find((e) => e.k === k); return { miss: find('miss'), wah: find('wahwah'), shake: find('headshake') ?? find('headshake2'), listen: find('listen'), replay: find('replay') }; };
const inOrder = (s) => !!(s.miss && s.wah && s.shake && s.listen && s.replay && s.miss.t <= s.wah.t && s.wah.t < s.shake.t && s.shake.t < s.listen.t && s.listen.t + 0.5 < s.replay.t);

// ------------------------------------------------------------------ 1, 2. the dots while it sings; a tap during the tune; the hint
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { T, prog } = H;
    startAt(H, 0);
    if (!H.until(() => T.g?.phase === 'tune' && T.busy, 10)) { rows.push({ seed, missing: 'the tune' }); continue; }
    const g = T.g;
    tapStone(H, 0);
    const during = { pos: g.pos, picked: g.picked.length, taps: T.state.sig?.taps, soft: T.root.querySelector('.sstone[data-i="0"]').classList.contains('soft'),
      logged: g.log.some((e) => e.k === 'soft' && e.i === 0), misses: g.misses, tries: g.tries, wrong: T._sig?.wrong, phase: g.phase };
    if (!his(H)) { rows.push({ seed, missing: 'his turn' }); continue; }
    const l = lab(T), st = colours(T), r = rings(T), want = l.tune.map((i) => st[i]);
    const sung = prog.filter((p) => p[3] === 'tune'), full = sung.find((p) => p[0] === l.tune.length && p[1] === l.tune.length && p[2].length === l.tune.length);
    // (each time a stone sings, the dots so far are the colours of the stones sung so far)
    const filling = sung.filter((p) => p[0] > 0).every((p) => p[2].length === p[0] && p[2].every((c, k) => c === want[k]));
    const row = { seed, rung: l.rung, stones: l.stones, cols: st, tune: l.tune, full: full?.[2] ?? null, want, filling, rings: r, during };
    // left alone on his turn: the stone he should tap next glows
    const t0 = H.G.time;
    H.until(() => T._nudged === true, 40);
    row.hint = { hint: [...T.root.querySelectorAll('.sstone.hint')].map((e) => +e.dataset.i), want: g.tune[g.pos], after: +(H.G.time - t0).toFixed(1), phase: g.phase };
    rows.push(row);
  }
  check('copy the song: rung 0 (3 stones, red, yellow and blue, far apart in colour and pitch; 2 notes: #189); the row of dots shows the tune\'s length and fills in the stones\' colours while the dinosaur sings; empty for his turn (the first breathing); a tap during the tune plays no note and fills no dot',
    rows.every((x) => !x.missing && x.rung === 0 && x.stones === 3 && JSON.stringify(x.cols) === JSON.stringify(['#ff5a4e', '#ffd84a', '#5ab0ff']) && x.tune.length === 2 && JSON.stringify(x.full) === JSON.stringify(x.want) && x.filling
      && x.rings.length === 2 && x.rings.every((q) => !q.on) && x.rings[0].next && x.during.pos === 0 && x.during.picked === 0 && x.during.taps >= 1),
    rows.map((x) => ({ ...x, hint: undefined })));
  check('copy the song: a tap while the stones sing glows softly on that stone (#195) and is no miss nor a try, nothing changes in the tune',
    rows.every((x) => !x.missing && x.during.soft && x.during.logged && x.during.misses === 0 && x.during.tries === 0 && x.during.wrong === 0 && x.during.phase === 'tune'),
    rows.map((x) => ({ seed: x.seed, missing: x.missing, during: x.during })));
  check('copy the song: left alone on his turn, the next stone to tap glows',
    rows.every((x) => !x.missing && x.hint.hint.length === 1 && x.hint.hint[0] === x.hint.want && x.hint.after >= 19.5 && x.hint.after <= 21), rows.map((x) => ({ seed: x.seed, missing: x.missing, ...x.hint })));
}

// ------------------------------------------------------------------ 2b. his turn, seen: every stone breathes (#235)
// (owner, 1 Jan 2027: as memory's cards and connect four's columns do; all of them, never only the right one; none while
// the stones sing, after a wrong note, nor while the dinosaur cheers)
{
  const rows = [];
  // (the stones with the class, and the ones that show it: a lit, glowing, wiggling, dimmed, shimmering or first stone
  // shows that instead, CSS)
  const OWN = ['lit', 'hint', 'wiggle', 'miss', 'first', 'ready'];
  const breathing = (T) => [...T.root.querySelectorAll('.sstone')].filter((e) => e.classList.contains('breathe')).length;
  const shows = (T) => [...T.root.querySelectorAll('.sstone')].filter((e) => e.classList.contains('breathe') && !OWN.some((c) => e.classList.contains(c))).length;
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { T } = H;
    startAt(H, OLD(0));
    if (!copyFirst(H)) { rows.push({ seed, missing: 'the first tune' }); continue; } // (the second tune: a wrong note is a miss and plays it again)
    H.until(() => T.g.phase === 'tune' && T.busy, 10); H.step(0.3);
    const g = T.g, n = g.stones.length, row = { seed, n, tune: [...g.tune], singing: breathing(T) };
    rows.push(row);
    if (row.tune.length < 3) { row.missing = 'a tune of 3'; continue; }
    if (!his(H) || phase(T) === 'end') { row.missing = 'his turn'; continue; }
    H.step(1 / 60);
    row.his = shows(T);
    // the friend's help (the hint ladder's last rung): its paw on the stone, his taps meanwhile are not his turn
    row.help = { ok: T.plugin.help(T) }; H.step(1 / 60); row.help.n = breathing(T);
    H.until(() => g.phase !== 'his' || (!T.busy && g.pos === 1), 10); H.step(1 / 60);
    row.help.after = { n: breathing(T), phase: g.phase, pos: g.pos }; // (its note's stone is lit a moment: the class)
    if (g.phase !== 'his' || g.pos !== 1) { row.missing = 'his turn after the help'; continue; }
    // (and it is his turn again: its note's light gone, he taps the tune's next note)
    H.step(0.5);
    tapStone(H, g.tune[1]); H.step(1 / 60);
    row.afterRight = { n: breathing(T), shown: shows(T), phase: g.phase, pos: g.pos };
    tapStone(H, (g.tune[2] + 1) % n); H.step(1 / 60);
    row.afterWrong = { n: breathing(T), phase: g.phase };
    if (!his(H) || phase(T) === 'end') { row.missing = 'his turn after the replay'; continue; }
    H.step(1 / 60);
    row.again = shows(T);
    for (const i of [...g.tune]) { tapStone(H, i); H.step(0.05); }
    row.party = { n: breathing(T), phase: g.phase };
  }
  check('copy the song: his turn, seen (#235): every stone breathes while it is his turn, all of them (never only the right one), also after a right note; none while the stones sing, after a wrong note, nor while the dinosaur cheers',
    rows.length && rows.every((x) => !x.missing && x.singing === 0 && x.his === x.n && x.n >= 4 && x.help.ok && x.help.n === 0 && x.help.after.n === x.n
      && x.afterRight.n === x.n && x.afterRight.shown >= x.n - 1 && x.afterRight.phase === 'his' && x.afterRight.pos === 2
      && x.afterWrong.n === 0 && x.afterWrong.phase === 'again' && x.again === x.n && x.party.n === 0 && x.party.phase === 'party'), rows);
  // nine stones (rungs 7 on): after a wrong note (a try here, the first tune) every stone shows its breathing again, the
  // top one too (the review of #235: the shimmer before the replay left `ready` on the ninth, and it stopped breathing)
  const nine = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { nine.push({ seed, missing: 'table' }); continue; }
    const { T } = H;
    startAt(H, 7);
    if (!his(H) || phase(T) === 'end') { nine.push({ seed, missing: 'his turn' }); continue; }
    const g = T.g, n = g.stones.length;
    tapStone(H, (g.tune[0] + 1) % n);
    const wrong = g.phase;
    if (!his(H) || phase(T) === 'end') { nine.push({ seed, missing: 'his turn after the replay' }); continue; }
    H.step(1 / 60);
    nine.push({ seed, n, wrong, shown: shows(T), ready: [...T.root.querySelectorAll('.sstone.ready')].map((e) => +e.dataset.i) });
  }
  check('…nine stones: after a wrong note every stone breathes again at his turn, the top one too (nothing left shimmering)',
    nine.length && nine.every((x) => !x.missing && x.n === 9 && x.wrong === 'again' && x.shown === 9 && !x.ready.length), nine);
}

// ------------------------------------------------------------------ 3, 4. a right note, then three wrong ones in one tune
// (the second tune: before the first is copied a wrong note is a try, not a miss, #195, below)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, OLD(0));
    if (!copyFirst(H) || !his(H) || phase(T) === 'end') { rows.push({ seed, missing: 'his turn on the second tune' }); continue; }
    const g = T.g, tune = [...g.tune], st = colours(T), row = { seed, tune };
    rows.push(row);
    // a right note: its dot fills in that stone's colour, a nod
    tapStone(H, tune[0]);
    row.yes = { emote: g.log.find((e) => e.k === 'yes')?.emote, rings: rings(T), pos: g.pos, want: st[tune[0]] };
    // a wrong note: a dot fills (its colour), then wah-wah, the big head shake, "listen!", and only then the same tune again
    const bad = (tune[1] + 1) % 4;
    H.step(0.3); tapStone(H, bad);
    row.miss = { phase: g.phase, replays: g.replays, rings: rings(T), want: st[bad] };
    if (!his(H) || phase(T) === 'end') { row.missing = 'his turn after the replay'; continue; }
    row.s1 = seq(g.log, 0);
    row.again = { tune: [...g.tune], pos: g.pos, tunesDone: g.tunesDone, misses: g.misses, wrong: T._sig?.wrong };
    // the second miss of the tune: a shorter head shake (twice), "listen!" and the replay; the third: no head shake, the end, kindly
    const t0 = G.time;
    tapStone(H, (tune[0] + 1) % 4);
    if (!his(H) || phase(T) === 'end') { row.missing = 'his turn after the second replay'; continue; }
    row.s2 = seq(g.log, t0 - 0.01); // (the log's times are rounded to 0.01 s: the miss can read a hair before t0)
    tapStone(H, (tune[0] + 2) % 4);
    if (!H.until(() => phase(T) === 'end', 30)) { row.missing = 'the end'; continue; }
    const third = g.log.filter((e) => e.t > (row.s2.replay?.t ?? t0)).map((e) => e.k);
    row.kind = { last: T.state.last, how: g.how, misses: g.misses, result: T.root.dataset.result, third };
  }
  check('copy the song: a right note fills its dot in its stone\'s colour and the dinosaur nods; a wrong note fills one too, then wah-wah, the big head shake, "listen!" and only after it the same tune again (nothing lost)',
    rows.every((x) => x.yes && x.miss && x.s1 && x.again && x.yes.pos === 1 && x.yes.emote === 'yes' && x.yes.rings[0].on && x.yes.rings[0].c === x.yes.want && !x.yes.rings[1].on
      && x.miss.phase === 'again' && x.miss.replays === 1 && x.miss.rings[1].on && x.miss.rings[1].c === x.miss.want
      && inOrder(x.s1) && x.s1.shake.k === 'headshake' && x.s1.shake.emote === 'headshake' && x.s1.listen.emote === 'listen'
      && JSON.stringify(x.again.tune) === JSON.stringify(x.tune) && x.again.pos === 0 && x.again.tunesDone === 1 && x.again.misses === 1 && x.again.wrong === 1),
    rows.map((x) => ({ seed: x.seed, missing: x.missing, tune: x.tune, yes: x.yes, miss: x.miss, s1: x.s1, again: x.again })));
  check('copy the song: the second wrong note shakes its head twice (headshake2), then listen and the replay; the third has no head shake and ends the game kindly (the party, no loser)',
    rows.every((x) => !x.missing && x.s2 && x.kind && inOrder(x.s2) && x.s2.shake.k === 'headshake2' && x.kind.how === 'kind' && x.kind.misses === 3 && x.kind.result === 'together' && x.kind.last?.r === 1
      && x.kind.third.includes('wahwah') && !x.kind.third.some((k) => /headshake|listen/.test(k))),
    rows.map((x) => ({ seed: x.seed, missing: x.missing, s2: x.s2, kind: x.kind })));
}

// ------------------------------------------------------------------ 5. a clean game: every tune copied; the dance; a star; a level up
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, OLD(2));
    const stars0 = G.save.stars;
    for (let k = 0; k < 3; k++) { if (!his(H) || phase(T) === 'end') break; playTune(H); H.until(() => T.g?.phase !== 'his' || phase(T) === 'end', 10); }
    if (!H.until(() => phase(T) === 'end', 30)) { rows.push({ seed, missing: 'the end' }); continue; }
    const g = T.g;
    H.until(() => phase(T) !== 'end' || g.log.filter((e) => e.k === 'beat').length >= g.tune.length, 30);
    const beats = g.log.filter((e) => e.k === 'beat').map((e) => e.i), dance = g.log.find((e) => e.k === 'dance'), sig = T.state.lastSig;
    rows.push({ seed, how: g.how, stones: g.stones.length, tune: [...g.tune], beats, dance, sig: sig && { done: sig.done, random: sig.random, why: sig.why, err: sig.err, y: sig.y, t: sig.t }, lv: G.save.games.lv.song.lv, stars: G.save.stars - stars0 });
  }
  check('copy the song: a clean game (rung 3: 6 stones, tunes of 2, 3, 4) ends with the dinosaur dancing (groove) on every note of his whole tune; it pays a star and his level goes up',
    rows.every((x) => !x.missing && x.how === 'all' && x.stones === 6 && x.tune.length === 4 && x.dance?.emote === 'groove' && JSON.stringify(x.beats) === JSON.stringify(x.tune)
      && x.sig?.done && !x.sig.random && x.sig.err === 0 && x.sig.y > 0 && x.lv > 2 && x.stars === 1), rows);
}

// ------------------------------------------------------------------ 6. the ladder
// (3, 4, 6, 8, 9 stones; when the stones go up the tune gets one note shorter; then longer tunes, faster, and the last
// listen only (#189); each its own colour and picture. The stones' sizes are the game's own on node's board, a little
// wider than a real phone's: the real ≥ 64 px stays in the browser)
{
  const want = [[3, 2], [4, 2], [4, 3], [6, 2], [6, 3], [8, 3], [8, 4], [9, 4], [9, 5], [9, 6], [9, 7], [9, 7, 0.5], [9, 8, 0.5], [9, 8, 0.5, true]];
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { T } = H, rungs = [];
    for (let r = 0; r < want.length; r++) {
      startAt(H, r);
      if (!H.until(() => T.g?.stones?.length > 0, 10)) { rungs.push({ r, missing: true }); continue; }
      T.layout();
      const bw = parseFloat(T.board.style.width), bh = parseFloat(T.board.style.height);
      const st = [...T.root.querySelectorAll('.sstone')].map((s) => ({ x: parseFloat(s.style.left), y: parseFloat(s.style.top), w: parseFloat(s.style.width), c: s.style.getPropertyValue('--c'), sym: s.dataset.sym }));
      rungs.push({ rung: T.state.rung, game: T.g.rung, n: st.length, len: T.g.tune.length, min: Math.round(Math.min(...st.map((s) => s.w))), gap: T.g.gap, listen: T.g.listen,
        out: st.filter((s) => s.x < -0.5 || s.y < -0.5 || s.x + s.w > bw + 0.5 || s.y + s.w > bh + 0.5).length, cols: new Set(st.map((s) => s.c)).size, syms: new Set(st.map((s) => s.sym)).size });
    }
    rows.push({ seed, rungs });
  }
  check('copy the song: the ladder has 3, 4, 6, 8 and 9 stones (the tune one note shorter as they go up), then tunes of 6 to 8 at 9 stones, faster (0.5 s a note) and listen only at the top (#189); every stone (as the game lays them on a phone\'s board) is ≥ 64 px and inside the board, each its own colour and picture',
    rows.every((x) => !x.missing && x.rungs.every((q, r) => !q.missing && q.rung === r && q.game === r && q.n === want[r][0] && q.len === want[r][1] && q.gap === (want[r][2] ?? 0.62) && q.listen === !!want[r][3] && q.min >= 64 && !q.out && q.cols === q.n && q.syms === q.n)), rows);
}

// ------------------------------------------------------------------ 7. random fast taps through a game
// (every 0.2 s of game time, on any stone, the tune playing or not: it ends in the party, but pays no star and never moves
// him up. The stars games may pay are reset first, so an honest game here would pay one. He copies the first tune first:
// before that a wrong note is only a try and the game goes on, #195, so a mash from the start ends only when he leaves)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, OLD(1));
    const stars0 = G.save.stars, lv0 = G.save.games.lv.song.lv;
    if (!copyFirst(H)) { rows.push({ seed, missing: 'the first tune copied' }); continue; }
    let z = 99 + seed * 131, n = 0, taps = 0;
    const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    const ended = H.until(() => {
      if (++n % 12 === 0) { const s = T.root.querySelectorAll('.sstone'); if (s.length) { tapStone(H, +s[Math.floor(rnd() * s.length)].dataset.i); taps++; } }
      return phase(T) === 'end';
    }, 90);
    const sig = T.state.lastSig;
    rows.push({ seed, ended, taps, how: T.g?.how, result: T.root.dataset.result, random: sig?.random, why: sig?.why, done: sig?.done, lv0, lv: G.save.games.lv.song.lv, stars: G.save.stars - stars0, left: G.save.games.stars });
  }
  check('copy the song: random fast taps through a game (after the first tune): the party still plays, but no star and no level up (taps while the tune plays count as not his turn)',
    rows.every((x) => !x.missing && x.ended && x.how === 'kind' && x.result === 'together' && x.random === true && x.stars === 0 && x.left === null && x.lv <= x.lv0), rows);
}

// ------------------------------------------------------------------ 8. a keen child: taps along while it sings, then copies every tune quickly
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, OLD(1));
    const stars0 = G.save.stars, lv0 = G.save.games.lv.song.lv;
    let along = 0;
    for (let k = 0; k < 3; k++) {
      H.until(() => phase(T) === 'end' || (T.g?.phase === 'tune' && T.busy), 20);
      if (phase(T) === 'end') break;
      tapStone(H, 0); H.step(0.1); tapStone(H, 1); along += 2;
      if (!his(H) || phase(T) === 'end') break;
      playTune(H);
    }
    const ended = H.until(() => phase(T) === 'end', 40);
    const sig = T.state.lastSig;
    rows.push({ seed, ended, along, how: T.g?.how, sig: sig && { done: sig.done, random: sig.random, why: sig.why, err: sig.err, y: sig.y }, lv0, lv: G.save.games.lv.song.lv, stars: G.save.stars - stars0 });
  }
  check('copy the song: a keen child who taps along while it sings and copies every tune quickly is not random play: a star, his level up',
    rows.every((x) => !x.missing && x.ended && x.along === 6 && x.how === 'all' && x.sig && !x.sig.random && x.sig.done && x.sig.err === 0 && x.stars === 1 && x.lv > x.lv0), rows);
}

// ------------------------------------------------------------------ 9. a first-timer who taps around (#195)
// (the review's song-explore: 2 s after each of his turns opens he taps a stone, here never the right one, the worst case;
// before #195 three wrong notes ended the game kindly after about 20 s. Fresh: he has never copied a tune, so the hand comes)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    if (G.save.learn) delete G.save.learn.song;
    G.coach.ready();
    startAt(H, OLD(0));
    const t0 = G.time, c0 = G.coach.log.length, turns = [], shows = [];
    while (G.time - t0 < 30 && phase(T) === 'song') {
      if (!his(H, 15) || phase(T) !== 'song') break;
      const g = T.g, open = G.time;
      boxes(T);
      H.until(() => phase(T) !== 'song' || G.time - open >= 2, 3);
      if (phase(T) !== 'song' || g.phase !== 'his') break;
      const shown = hands(G, c0).filter((e) => e.t >= G.coach.clock - (G.time - open) - 0.01);
      turns.push({ at: +(open - t0).toFixed(1), first: g.tune[0], hand: shown.map((e) => [e.x, e.y]), want: mid(T, g.tune[0]), after: shown.length ? +(shown[0].t - (G.coach.clock - (G.time - open))).toFixed(2) : null });
      tapStone(H, (g.tune[0] + 1 + (turns.length % 3)) % 4); // (a stone, never the first of the tune)
    }
    const g = T.g;
    rows.push({ seed, t: +(G.time - t0).toFixed(1), phase: phase(T), tunesDone: g?.tunesDone, misses: g?.misses, tries: g?.tries, wrong: T._sig?.wrong, stries: T._sig?.tries, how: g?.how ?? null, turns,
      learn: G.save.learn?.song ?? 0 });
  }
  check('copy the song: a first-timer who taps the wrong stone at every turn for 30 s is still playing (his tries are not misses: no game over, nothing counted against his level; each counts only for the table\'s random-tapping hit rate, the reviews of #195), and every one of his turns opened with the hand on the first stone of the tune',
    rows.every((x) => !x.missing && x.t >= 30 && x.phase === 'song' && x.how == null && x.tunesDone === 0 && x.misses === 0 && x.wrong === 0 && x.stries === x.tries && x.tries >= 4 && x.learn === 0
      && x.turns.length >= 5 && x.turns.every((u) => u.hand.length >= 1 && u.hand.every(([hx, hy]) => hx === u.want[0] && hy === u.want[1]) && u.after <= 0.2)), rows);
}

// ------------------------------------------------------------------ 10. his tries before the first copy do not count; his misses after it do (#195)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { T } = H;
    startAt(H, OLD(1));
    const row = { seed };
    rows.push(row);
    for (let k = 0; k < 4; k++) { if (!his(H) || phase(T) !== 'song') break; tapStone(H, (T.g.tune[0] + 1) % 4); }
    const g = T.g;
    row.before = { tries: g.tries, misses: g.misses, wrong: T._sig?.wrong, stries: T._sig?.tries, replays: g.replays, phase: phase(T), how: g.how ?? null };
    if (!copyFirst(H) || !his(H) || phase(T) !== 'song') { row.missing = 'the second tune'; continue; }
    tapStone(H, (g.tune[0] + 1) % 4);
    row.after = { tries: g.tries, misses: g.misses, wrong: T._sig?.wrong, tunesDone: g.tunesDone };
    if (!H.until(() => phase(T) === 'end' || (g.phase === 'his' && !T.busy), 20) || phase(T) === 'end') { row.missing = 'his turn after the miss'; continue; }
    tapStone(H, (g.tune[0] + 1) % 4); his(H); tapStone(H, (g.tune[0] + 1) % 4);
    H.until(() => phase(T) === 'end', 20);
    row.end = { how: g.how, misses: g.misses, err: T.state.lastSig?.err, tries: T.state.lastSig?.tries, random: T.state.lastSig?.random };
  }
  check('copy the song: four wrong notes before the first tune is copied are tries (the tune again each time, never the end; never against his level, only for the random-tapping hit rate); once a tune is copied a wrong note is a miss again, and the third ends the game kindly',
    rows.every((x) => !x.missing && x.before.tries === 4 && x.before.misses === 0 && x.before.wrong === 0 && x.before.stries === 4 && x.before.replays === 4 && x.before.phase === 'song' && x.before.how == null
      && x.after.tunesDone === 1 && x.after.tries === 4 && x.after.misses === 1 && x.after.wrong === 1 && x.end.how === 'kind' && x.end.misses === 3 && x.end.err === 3 && x.end.tries === 4), rows);
}

// ------------------------------------------------------------------ 11. the hand is learned after two tunes copied, then no more (#195, #196)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    if (G.save.learn) delete G.save.learn.song;
    G.coach.ready();
    startAt(H, OLD(0));
    const row = { seed, turns: [] };
    rows.push(row);
    // three tunes: at each turn he waits 6 s (the hand comes at once: 2.6 s, then again 5 s after it), then copies the tune
    for (let k = 0; k < 3; k++) {
      const c0 = G.coach.log.length; // (before his turn opens: from the second turn on, the stones' boxes are there and the hand comes in its first frame)
      if (!his(H) || phase(T) !== 'song') { row.missing = `turn ${k}`; break; }
      boxes(T);
      const want = mid(T, T.g.tune[0]);
      H.step(6);
      row.turns.push({ learn: G.save.learn?.song ?? 0, hand: hands(G, c0).map((e) => [e.x, e.y]), want });
      playTune(H);
      H.until(() => phase(T) === 'end' || T.g?.phase !== 'his', 10);
    }
    if (row.missing) continue;
    row.learn = G.save.learn?.song ?? 0;
    // the next game: no hand at his turn
    if (!H.until(() => phase(T) === 'end', 20)) { row.missing = 'the end'; continue; }
    startAt(H, OLD(0));
    if (!his(H) || phase(T) !== 'song') { row.missing = 'the next game'; continue; }
    const c1 = G.coach.log.length;
    H.step(6);
    row.next = hands(G, c1).length;
  }
  check('copy the song: until he has copied two tunes the hand taps the first stone at his turn; after two (the coach\'s skill learned) it never comes again, in that game nor the next',
    rows.every((x) => !x.missing && x.turns.length === 3 && x.turns[0].learn === 0 && x.turns[1].learn === 1 && x.turns[2].learn === 2 && x.learn === 3
      && x.turns.slice(0, 2).every((u) => u.hand.length >= 1 && u.hand.every(([hx, hy]) => hx === u.want[0] && hy === u.want[1])) && x.turns[2].hand.length === 0 && x.next === 0), rows);
}

// ------------------------------------------------------------------ 12. tries are for learning, and few (the #195 merge's review)
// (a child who knows the song, on a rung too hard for him, wrong at every turn: before, tries went on with no end, 11
// head shakes in 94 s; now his wrong notes are misses and the third ends the game kindly. A first-timer who is wrong at
// every turn: his tries stop at 8, and the game then ends kindly too)
{
  const rows = [];
  for (const seed of SEEDS) {
    for (const knows of [true, false]) {
      const H = await labTable(seed);
      if (!H) { rows.push({ seed, knows, missing: 'table' }); continue; }
      const { G, T } = H;
      G.save.learn ??= {};
      if (knows) G.save.learn.song = 2; else delete G.save.learn.song;
      startAt(H, OLD(knows ? 4 : 0));
      const t0 = G.time, lv0 = G.save.games.lv.song.lv;
      while (G.time - t0 < 150 && phase(T) === 'song') {
        if (!his(H, 20) || phase(T) !== 'song') break;
        const g = T.g;
        tapStone(H, (g.tune[g.pos] + 1) % g.stones.length); // (always the wrong stone)
      }
      H.until(() => phase(T) === 'end', 10);
      const g = T.g;
      rows.push({ seed, knows, t: +(G.time - t0).toFixed(1), phase: phase(T), how: g?.how ?? null, tries: g?.tries, misses: g?.misses, why: T.state.lastSig?.why ?? null, err: T.state.lastSig?.err, lv0, lv: G.save.games.lv.song.lv, shakes: (g?.log ?? []).filter((x) => /headshake/.test(JSON.stringify(x))).length });
    }
  }
  check('copy the song: a child who knows the song, wrong at every turn on a rung too hard for him, ends kindly after three misses (no tries); a first-timer wrong at every turn has 8 tries, then his next miss ends the game kindly (8 head shakes and a tilt at most, never 11: the third review); the kind end never moves his level up and counts as three misses (for a first-timer it went up: the fourth review); only the misses count against his level, all of them for the hit-rate sign',
    rows.every((x) => !x.missing && x.phase === 'end' && x.how === 'kind' && x.err === 3 && x.lv <= x.lv0 && (x.knows ? x.misses === 3 && x.tries === 0 && x.t < 60 && x.lv < x.lv0 && x.shakes === 2 : x.misses === 1 && x.tries === 8 && x.shakes === 8 && x.why?.includes('chance'))), rows);
}

// ------------------------------------------------------------------ 13. played well counts his notes after the first copy; the idle nudge always counts (#214, #216)
// (the tests' review of #216, A4 and A6: neither rule had a check). A first-timer: 8 tries on the first tune (learning),
// then he copies it; each later tune one wrong note, then copied: 7 of his 9 notes after the first copy are right, played
// well (counting the tries too it would be 9 of 19, no star). And left alone on his turn until the table's nudge, then a
// wrong stone: the nudge counted already (the song's pause per note is short: twice it is far under the nudge's 15 s), so
// his other step does not drop it
{
  const rows = [], nudge = [];
  for (const seed of SEEDS) {
    let H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    let { G, T } = H;
    G.save.learn ??= {}; delete G.save.learn.song;
    startAt(H, OLD(0));
    for (let k = 0; k < 8; k++) { if (!his(H) || phase(T) !== 'song') break; tapStone(H, (T.g.tune[0] + 1) % T.g.stones.length); }
    const tries = T.g.tries;
    const copied = copyFirst(H);
    for (let k = 0; k < 2 && copied; k++) {
      const done0 = T.g.tunesDone;
      if (!his(H) || phase(T) !== 'song') break;
      tapStone(H, (T.g.tune[0] + 1) % T.g.stones.length);
      if (!his(H) || phase(T) !== 'song') break;
      playTune(H);
      H.until(() => phase(T) === 'end' || T.g.tunesDone > done0, 10);
    }
    H.until(() => phase(T) === 'end', 20);
    const s = T.state.lastSig;
    rows.push({ seed, ok: tries === 8 && copied && s?.done && s.err === 2 && s.well > 0.7 && s.good && !s.random, tries, copied, done: s?.done, err: s?.err, well: s?.well, good: s?.good, random: s?.random, why: s?.why });
    H = await labTable(seed);
    if (!H) { nudge.push({ seed, missing: 'table' }); continue; }
    ({ G, T } = H);
    G.save.learn ??= {}; G.save.learn.song = 2;
    startAt(H, OLD(0));
    if (!his(H) || phase(T) !== 'song') { nudge.push({ seed, missing: 'his turn' }); continue; }
    const h0 = T._sig.hints, t0 = G.time;
    H.until(() => T._sig.hints > h0 || T._sig.pend.length > 0, 40);
    const at = +(G.time - t0).toFixed(1), counted = T._sig.hints - h0;
    H.step(0.5); tapStone(H, (T.g.tune[T.g.pos] + 1) % T.g.stones.length); H.step(0.2);
    nudge.push({ seed, ok: counted === 1 && T._sig.hints - h0 === 1 && T._sig.pend.length === 0, at, counted, hints: T._sig.hints - h0 });
  }
  check('copy the song: played well counts only his notes after the first tune he copied: 8 tries while learning, then a wrong note in each later tune, is played well (7 of 9)',
    rows.every((x) => !x.missing && x.ok), rows);
  check('copy the song: left alone on his turn, the table\'s nudge counts as a hint at once (twice the song\'s pause per note is far less than its wait), and a wrong stone after it does not drop it',
    nudge.every((x) => !x.missing && x.ok), nudge);
}

// ------------------------------------------------------------------ the longer ladder (#189)
// Every rung played to its end by a child who copies every tune (the listen-only one too: he knows the stones' notes):
// the party, his star; the fast rungs sing 0.5 s a note (from the tune's first note to his turn: the tune's notes and
// 0.15 s); the listen-only rung's tune lights no stone, the dinosaur looks at none, the dots fill white, and after a wrong
// note the first stone neither glows nor gets a look; his own taps light as ever. A first-ladder record (no version) of
// rung 3 opens on rung 4 (6 stones, a first tune of 3). A game's expected time grows with the tune at the same stones
// and with listening only (more stones and a shorter tune can be quicker: the first ladder's steps too); the floor's is
// no longer than the first ladder's (4 stones, 12.6 s).
{
  const S = (await import('../../src/scenes/games/song.js')).default.skill;
  const rows = [], dark = [], old = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    let looks = 0; const look = T.lookAt; T.lookAt = function (...a) { looks++; return look.apply(this, a); };
    for (let r = 0; r <= S.top; r++) {
      startAt(H, r);
      const stars0 = G.save.stars, row = { seed, r };
      if (!his(H) || phase(T) === 'end') { rows.push({ ...row, missing: 'his turn' }); continue; }
      const g = T.g, tl = g.log.find((e) => e.k === 'tune'), hl = g.log.find((e) => e.k === 'his');
      row.wait = +(hl.t - tl.t).toFixed(2); row.want = +(g.tune.length * g.gap + 0.15).toFixed(2); row.gap = g.gap;
      for (let k = 0; k < 3; k++) { if (k && (!his(H) || phase(T) === 'end')) break; playTune(H); H.until(() => T.g?.phase !== 'his' || phase(T) === 'end', 10); }
      const ended = H.until(() => phase(T) === 'end', 30), sig = T.state.lastSig;
      rows.push({ ...row, ok: ended && g.how === 'all' && sig?.done && sig.err === 0 && !sig.random && G.save.stars - stars0 === 1 && Math.abs(row.wait - row.want) < 0.05, how: g.how, err: sig?.err, random: sig?.random, stars: G.save.stars - stars0 });
    }
    // the listen-only rung: the tune, his first note right, a wrong one, the replay
    startAt(H, S.top);
    if (!H.until(() => T.g?.phase === 'tune' && T.busy, 10)) { dark.push({ seed, missing: 'the tune' }); continue; }
    const g = T.g, lit = new Set(), first = new Set(), l0 = looks, cols = new Set(), p0 = H.prog.length;
    const watch = () => { for (const e of T.root.querySelectorAll('.sstone.lit')) lit.add(+e.dataset.i); for (const e of T.root.querySelectorAll('.sstone.first')) first.add(+e.dataset.i); return phase(T) === 'end' || (g.phase === 'his' && !T.busy); };
    H.until(() => g.log.some((e) => e.k === 'tune'), 10); lit.clear(); first.clear(); // (from the tune's first note: the run up before it lights each stone once, the check below)
    H.until(watch, 30);
    for (const p of H.prog.slice(p0)) for (const c of p[2]) cols.add(c);
    const tune = { lit: [...lit], looks: looks - l0, cols: [...cols] };
    tapStone(H, g.tune[0]); const mine = T.root.querySelector(`.sstone[data-i="${g.tune[0]}"]`).classList.contains('lit');
    H.step(0.3); lit.clear(); const bad = (g.tune[1] + 1) % g.stones.length;
    tapStone(H, bad); const l1 = looks; // (his tap: the dinosaur looks at the stone he tapped, as on every rung)
    H.step(0.7); lit.clear(); // (his wrong stone's own light gone)
    H.until(watch, 30);
    dark.push({ seed, listen: g.listen, tune, mine, again: { lit: [...lit], first: [...first], looks: looks - l1, replays: g.replays }, ok: g.listen && !tune.lit.length && !tune.looks && tune.cols.length === 1 && tune.cols[0] === '#fff' && mine && !lit.size && !first.size && looks === l1 && g.replays === 1 });
    // a first-ladder record (no version) of rung 3
    T.showMenu(); G.save.games.lv = { ...(G.save.games.lv || {}), song: { lv: 3, sd: 0.5, last: 3 } };
    T.palmUntil = 0; T.start('song'); H.step(1 / 60);
    old.push({ seed, rung: T.state.rung, stones: T.g?.stones?.length, first: T.g?.tune?.length, rec: { lv: G.save.games.lv.song.lv, v: G.save.games.lv.song.v } });
  }
  const t = Array.from({ length: S.top + 1 }, (_, r) => S.T(r)), n = Array.from({ length: S.top + 1 }, (_, r) => 1 / S.chance(r));
  check(`copy the song: a child who copies every tune plays every rung to its end with his star (${S.top + 1} rungs); the fast rungs sing 0.5 s a note (${rows.filter((x) => x.seed === SEEDS[0] && x.gap < 0.62).map((x) => `${x.r}: ${x.wait} s`).join(', ')}); a game's expected time grows with the tune at the same stones and with listening only, the floor's no longer than the first ladder's (${t[0].toFixed(1)} s)`,
    rows.length === SEEDS.length * (S.top + 1) && rows.every((x) => x.ok) && t.every((v, r) => !r || n[r] !== n[r - 1] || v >= t[r - 1]) && t[S.top] > t[S.top - 1] && t[0] <= 12.6, rows.filter((x) => !x.ok));
  check('copy the song: the listen-only rung: its tune lights no stone, the dinosaur looks at none, the dots fill white; after a wrong note the replay lights none and the first stone gets no glow and no look; his own taps light as ever',
    dark.length === SEEDS.length && dark.every((x) => x.ok), dark.filter((x) => !x.ok));
  check('copy the song: a record of the first ladder (no version) at rung 3 opens on rung 4 (6 stones, a first tune of 3), the record on this ladder',
    old.length === SEEDS.length && old.every((x) => x.rung === 4 && x.stones === 6 && x.first === 3 && x.rec.v === 2), old);
}

// ------------------------------------------------------------------ the floor's 3 stones and a random picker (#189)
// (a blind tap is right one time in three at the floor, one in four on the first ladder's: a child who taps one stone a
// second at random on his turn, three games in a row from the floor, stays there and is paid seldom: measured on 10
// parks, 1 star in 30 games, and none at 4 stones)
{
  const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H, rnd = mul(seed * 7919 + 13); // (his own dice, apart from the park's: two seeded streams can line up)
    G.save.learn ??= {}; G.save.learn.song = 2;
    for (let game = 0; game < 3; game++) {
      if (game === 0) startAt(H, 0); else { T.showMenu(); G.save.games.stars = null; T.palmUntil = 0; T.start('song'); H.step(1 / 60); }
      const r0 = T.state.rung, stars0 = G.save.stars;
      let n = 0;
      const ended = H.until(() => { if (phase(T) === 'end') return true; if (T.g?.phase === 'his' && !T.busy && ++n % 60 === 0) tapStone(H, Math.floor(rnd() * T.g.stones.length)); return false; }, 240);
      H.until(() => phase(T) !== 'end', 20);
      rows.push({ seed, game, r0, ended, star: G.save.stars - stars0, lv: +G.save.games.lv.song.lv.toFixed(2) });
    }
  }
  const paid = rows.filter((x) => x.star > 0).length;
  check(`copy the song: at the floor's 3 stones, a child who taps a stone a second at random on his turn stays on rung 0 for three games, paid in ${paid} of ${rows.length} (at most a quarter)`,
    rows.every((x) => !x.missing && x.ended && x.r0 === 0 && x.lv < 0.5) && paid <= rows.length / 4, rows);
}

// ------------------------------------------------------------------ a quick fail climbs down; the run up before a listen-only tune (the review of #189 step 6)
// B1: a player who misses a tune three times (the kind end) a few seconds into each try, game after game, at the top. As
// a "finished" game his quick wrong taps earned the speed bonus: y −0.2, his level stayed above 12.5, every game rung 13
// all day. The kind end is a struggle now: by his third game he plays a rung lower. B2: on the listen-only rung each new
// tune comes after the stones run up once, low to high, each lit as it sings (the notes to name, heard where they lie);
// then the tune, none lit. Not on the rung below (the tune lit).
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H, r = { seed, games: [] };
    G.save.learn ??= {}; G.save.learn.song = 2;
    G.save.games.lv = { ...(G.save.games.lv || {}), song: { lv: 13.3, sd: 0.5, v: 2, last: 13, n: 20, ys: [0.7, 0.7] } };
    for (let game = 0; game < 3; game++) {
      if (T.kind) T.showMenu();
      G.save.games.stars = null; T.palmUntil = 0; T.start('song'); H.step(1 / 60);
      const rung = T.state.rung, stars0 = G.save.stars;
      for (let k = 0; k < 4; k++) {
        if (!his(H) || phase(T) === 'end') break;
        H.step(4);
        const g = T.g; tapStone(H, (g.tune[g.pos] + 1) % g.stones.length);
      }
      const ended = H.until(() => phase(T) === 'end', 30), sig = T.lastSig;
      r.games.push({ rung, ended, kind: T.g?.how === 'kind', how: sig?.how, star: G.save.stars - stars0, lv: G.save.games.lv.song.lv });
      H.until(() => phase(T) !== 'end', 20);
    }
    // the run up: at rung 13 the stones light once each, low to high, before the tune's first note; none while it plays
    const lit = (at) => {
      startAt(H, at);
      const seen = [], t0 = G.time;
      for (let i = 0; i < 400 && !(T.g?.phase === 'his' && !T.busy); i++) {
        H.step(0.05);
        for (const e of T.root.querySelectorAll('.sstone.lit')) { const i2 = +e.dataset.i; if (!seen.some((x) => x.i === i2 && G.time - x.t < 0.3)) seen.push({ i: i2, t: G.time }); }
      }
      const tune = T.g?.log.find((e) => e.k === 'tune'), run = T.g?.log.find((e) => e.k === 'run');
      return { n: T.g?.stones.length, listen: T.g?.listen, seen: seen.map((x) => x.i), afterTune: tune ? seen.filter((x) => x.t >= tune.t - 0.01).length : null, run: !!run, tune: !!tune, t0 };
    };
    r.top = lit(13); r.below = lit(12);
    // (a grown-up who taps along the run up, each lit stone, before every tune, then copies the tune: no mashing, his
    // star; the run's taps are not his turn, and 27 of them were the game's own "mash" sign: the review of the fixes, 5)
    {
      startAt(H, 13); const stars0 = G.save.stars;
      for (let k = 0; k < 3 && phase(T) !== 'end'; k++) {
        const n0 = T.g.playN;
        H.until(() => T.g?.log.some((e) => e.k === 'run' && e.t >= G.time - 0.3) || phase(T) === 'end', 15);
        for (let i = 0; i < T.g.stones.length; i++) { tapStone(H, i); H.step(0.2); }
        if (!his(H) || phase(T) === 'end') break;
        playTune(H); H.until(() => T.g?.playN !== n0 || phase(T) === 'end', 15);
      }
      const ended = H.until(() => phase(T) === 'end', 30), sig = T.lastSig;
      r.along = { ended, how: T.g?.how, random: sig?.random, why: sig?.why, star: G.save.stars - stars0 };
    }
    // (the sign itself: 15 taps not on his turn and no answers are a mash, unless they fell in a run up; tapping each lit
    // stone once along the runs never reaches the mash's three taps an answer, so the game above cannot show the filter)
    {
      const S2 = (await import('../../src/scenes/games/song.js')).default.skill, taps = Array.from({ length: 15 }, (_, i) => ({ t: 1 + i * 0.5, ready: false }));
      r.sign = { inRun: S2.signs({ g: { runs: [[0.5, 9]], tries: 0 } }, { taps, right: 0, wrong: 0 }), outside: S2.signs({ g: { runs: [], tries: 0 } }, { taps, right: 0, wrong: 0 }) };
    }
    r.ok = r.games.length === 3 && r.games.every((x) => x.ended && x.kind && x.how === 'struggled' && x.star === 0) && r.games[0].rung === 13 && r.games[2].rung < 13
      && r.games[1].lv < r.games[0].lv && r.games[2].lv < r.games[1].lv
      && r.top.listen && r.top.run && r.top.tune && r.top.seen.join() === [...Array(r.top.n).keys()].join() && r.top.afterTune === 0
      && !r.below.listen && !r.below.run && r.below.tune && r.below.afterTune > 0
      && r.along.ended && r.along.how === 'all' && !r.along.random && r.along.star === 1 && r.sign.inRun.length === 0 && r.sign.outside.join() === 'early,mash';
    rows.push(r);
  }
  check('copy the song: a tune missed three times (the kind end) is a struggle: at the top, missing fast game after game, he plays a rung lower by his third game (it held him on rung 13 all day); on the listen-only rung the stones run up once, low to high, each lit, before the tune, none lit while it plays (not on the rung below), and tapping along the run up is no mashing (his star; the song\'s mash sign leaves out taps in a run up)',
    rows.every((x) => !x.missing && x.ok), rows.filter((x) => !x.ok));
}
