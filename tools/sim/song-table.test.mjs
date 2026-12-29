// Copy the song at the games table (#173, the games lab; play test 2), in node: the game rules of
// tools/smoke-games-song.mjs (#184 wave 3), on a phone (844 × 390) as there. What the game decides is logic: the tune and
// its notes, whose turn it is, the row of dots and their colours, the wrong note's order of feelings (from its own log,
// on the game's clock), the ladder, his signals and level, the star. What stays in the browser: the sound itself, and
// the real rectangles (the board here has no ✕ beside it, so the stones' sizes below are the game's own numbers on a
// board a little wider than a real phone's).
// The browser opened its park with ?calm=weather,games, which only main.js applies (applyTestFlags): here each park gets
// it too, so no shower and no game of the dinosaurs starts by itself, and the lab page's quiet (no meter, no wishes).
import { makeGame, hushConsole, seeds } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const SEEDS = seeds();

let applyTestFlags = null;
/**
 * The lab's park (the browser's labPage): the test flags, no meter, no wishes, no games of their own, no tricks to learn;
 * the table open with the T. rex (id 1) at its menu, the lab's games loaded, every call of the shared row recorded
 * (T.prog: [done, total, colours, the game's phase]). → the harness handles and T, or null (said why).
 */
async function labTable(seed, { w = 844, h = 390 } = {}) {
  const H = await makeGame({ scenario: 'games', seed, w, h, params: PARAMS });
  const { G } = H;
  applyTestFlags ??= (await import('../../src/engine/testflags.js')).applyTestFlags;
  applyTestFlags(G);
  G._checkMeter = () => {}; G.wishes.off = true; G.together.off = true;
  for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle();
  if (!G.calm?.weather || !G.calm?.games) { console.log(`FAIL  the lab's park is calm (seed ${seed}: ${JSON.stringify(G.calm)})`); process.exitCode = 1; }
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) { console.log(`WAIT-TIMEOUT the games table opens (seed ${seed}, mode ${G.mode})`); return null; }
  const T = G.table;
  if (!(await H.untilAsync(() => T.root?.dataset.phase === 'menu' && T.actor?.data.id === 1 && T.state.all.includes('song'), 20))) return null;
  const prog = [], f = T.progress;
  T.progress = function (d, t, o) { prog.push([d, t, [...(o?.colors ?? [])], T.g?.phase ?? null]); return f.call(this, d, t, o); };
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
/** A game of the song at a rung of the shared ladder (the level rule picks round(lv) for a sure record with no history). */
function startAt(H, lv) {
  const { G, T } = H;
  if (T.kind) T.showMenu(); // (a game on the table: put away first; at the menu already, nothing to do)
  G.save.games.lv = { ...(G.save.games.lv || {}), song: { lv, sd: 0.5 } };
  G.save.games.stars = null;
  T.palmUntil = 0; T.start('song');
  H.step(1 / 60);
}
/** His turn (the tune sung, the table not busy) or the end. */
const his = (H, sec = 30) => H.until(() => phase(H.T) === 'end' || (H.T.g?.phase === 'his' && !H.T.busy), sec);
/** He copies the tune: each stone of it, a moment apart. */
function playTune(H, gap = 0.3) { for (const i of [...(H.T.g?.tune ?? [])]) { tapStone(H, i); H.step(gap); } }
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
    const during = { pos: g.pos, picked: g.picked.length, taps: T.state.sig?.taps };
    if (!his(H)) { rows.push({ seed, missing: 'his turn' }); continue; }
    const l = lab(T), st = colours(T), r = rings(T), want = l.tune.map((i) => st[i]);
    const sung = prog.filter((p) => p[3] === 'tune'), full = sung.find((p) => p[0] === l.tune.length && p[1] === l.tune.length && p[2].length === l.tune.length);
    // (each time a stone sings, the dots so far are the colours of the stones sung so far)
    const filling = sung.filter((p) => p[0] > 0).every((p) => p[2].length === p[0] && p[2].every((c, k) => c === want[k]));
    const row = { seed, rung: l.rung, stones: l.stones, tune: l.tune, full: full?.[2] ?? null, want, filling, rings: r, during };
    // left alone on his turn: the stone he should tap next glows
    const t0 = H.G.time;
    H.until(() => T._nudged === true, 40);
    row.hint = { hint: [...T.root.querySelectorAll('.sstone.hint')].map((e) => +e.dataset.i), want: g.tune[g.pos], after: +(H.G.time - t0).toFixed(1), phase: g.phase };
    rows.push(row);
  }
  check('copy the song: rung 0 (4 stones, 2 notes); the row of dots shows the tune\'s length and fills in the stones\' colours while the dinosaur sings; empty for his turn (the first breathing); a tap during the tune does nothing',
    rows.every((x) => !x.missing && x.rung === 0 && x.stones === 4 && x.tune.length === 2 && JSON.stringify(x.full) === JSON.stringify(x.want) && x.filling
      && x.rings.length === 2 && x.rings.every((q) => !q.on) && x.rings[0].next && x.during.pos === 0 && x.during.picked === 0 && x.during.taps >= 1),
    rows.map((x) => ({ ...x, hint: undefined })));
  check('copy the song: left alone on his turn, the next stone to tap glows',
    rows.every((x) => !x.missing && x.hint.hint.length === 1 && x.hint.hint[0] === x.hint.want && x.hint.after >= 19.5 && x.hint.after <= 21), rows.map((x) => ({ seed: x.seed, missing: x.missing, ...x.hint })));
}

// ------------------------------------------------------------------ 3, 4. a right note, then three wrong ones in one tune
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, 0);
    if (!his(H)) { rows.push({ seed, missing: 'his turn' }); continue; }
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
    row.again = { tune: [...g.tune], pos: g.pos, tunesDone: g.tunesDone };
    // the second miss of the tune: a shorter head shake (twice), "listen!" and the replay; the third: no head shake, the end, kindly
    const t0 = G.time;
    tapStone(H, (tune[0] + 1) % 4);
    if (!his(H) || phase(T) === 'end') { row.missing = 'his turn after the second replay'; continue; }
    row.s2 = seq(g.log, t0);
    tapStone(H, (tune[0] + 2) % 4);
    if (!H.until(() => phase(T) === 'end', 30)) { row.missing = 'the end'; continue; }
    const third = g.log.filter((e) => e.t > (row.s2.replay?.t ?? t0)).map((e) => e.k);
    row.kind = { last: T.state.last, how: g.how, misses: g.misses, result: T.root.dataset.result, third };
  }
  check('copy the song: a right note fills its dot in its stone\'s colour and the dinosaur nods; a wrong note fills one too, then wah-wah, the big head shake, "listen!" and only after it the same tune again (nothing lost)',
    rows.every((x) => x.yes && x.miss && x.s1 && x.again && x.yes.pos === 1 && x.yes.emote === 'yes' && x.yes.rings[0].on && x.yes.rings[0].c === x.yes.want && !x.yes.rings[1].on
      && x.miss.phase === 'again' && x.miss.replays === 1 && x.miss.rings[1].on && x.miss.rings[1].c === x.miss.want
      && inOrder(x.s1) && x.s1.shake.k === 'headshake' && x.s1.shake.emote === 'headshake' && x.s1.listen.emote === 'listen'
      && JSON.stringify(x.again.tune) === JSON.stringify(x.tune) && x.again.pos === 0 && x.again.tunesDone === 0),
    rows.map((x) => ({ seed: x.seed, missing: x.missing, tune: x.tune, yes: x.yes, miss: x.miss, s1: x.s1, again: x.again })));
  check('copy the song: the second wrong note shakes its head twice (headshake2), then listen and the replay; the third has no head shake and ends the game kindly (the party, no loser)',
    rows.every((x) => x.s2 && x.kind && inOrder(x.s2) && x.s2.shake.k === 'headshake2' && x.kind.how === 'kind' && x.kind.misses === 3 && x.kind.result === 'together' && x.kind.last?.r === 1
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
    startAt(H, 2);
    const stars0 = G.save.stars;
    for (let k = 0; k < 3; k++) { if (!his(H) || phase(T) === 'end') break; playTune(H); H.until(() => T.g?.phase !== 'his' || phase(T) === 'end', 10); }
    if (!H.until(() => phase(T) === 'end', 30)) { rows.push({ seed, missing: 'the end' }); continue; }
    const g = T.g;
    H.until(() => phase(T) !== 'end' || g.log.filter((e) => e.k === 'beat').length >= g.tune.length, 30);
    const beats = g.log.filter((e) => e.k === 'beat').map((e) => e.i), dance = g.log.find((e) => e.k === 'dance'), sig = T.state.lastSig;
    rows.push({ seed, how: g.how, stones: g.stones.length, tune: [...g.tune], beats, dance, sig: sig && { done: sig.done, random: sig.random, why: sig.why, err: sig.err, y: sig.y, t: sig.t }, lv: G.save.games.lv.song.lv, stars: G.save.stars - stars0 });
  }
  check('copy the song: a clean game (rung 2: 6 stones, tunes of 2, 3, 4) ends with the dinosaur dancing (groove) on every note of his whole tune; it pays a star and his level goes up',
    rows.every((x) => !x.missing && x.how === 'all' && x.stones === 6 && x.tune.length === 4 && x.dance?.emote === 'groove' && JSON.stringify(x.beats) === JSON.stringify(x.tune)
      && x.sig?.done && !x.sig.random && x.sig.err === 0 && x.sig.y > 0 && x.lv > 2 && x.stars === 1), rows);
}

// ------------------------------------------------------------------ 6. the ladder
// (4, 6, 8, 9 stones; when the stones go up the tune gets one note shorter; each its own colour and picture. The stones'
// sizes are the game's own on node's board, a little wider than a real phone's: the real ≥ 64 px stays in the browser)
{
  const want = [[4, 2], [4, 3], [6, 2], [6, 3], [8, 3], [8, 4], [9, 4], [9, 5]];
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
      rungs.push({ rung: T.state.rung, game: T.g.rung, n: st.length, len: T.g.tune.length, min: Math.round(Math.min(...st.map((s) => s.w))),
        out: st.filter((s) => s.x < -0.5 || s.y < -0.5 || s.x + s.w > bw + 0.5 || s.y + s.w > bh + 0.5).length, cols: new Set(st.map((s) => s.c)).size, syms: new Set(st.map((s) => s.sym)).size });
    }
    rows.push({ seed, rungs });
  }
  check('copy the song: the ladder has 4, 6, 8 and 9 stones (the tune one note shorter as they go up); every stone (as the game lays them on a phone\'s board) is ≥ 64 px and inside the board, each its own colour and picture',
    rows.every((x) => !x.missing && x.rungs.every((q, r) => !q.missing && q.rung === r && q.game === r && q.n === want[r][0] && q.len === want[r][1] && q.min >= 64 && !q.out && q.cols === q.n && q.syms === q.n)), rows);
}

// ------------------------------------------------------------------ 7. random fast taps through a game
// (every 0.2 s of game time, on any stone, the tune playing or not: it ends in the party, but pays no star and never moves
// him up. The stars games may pay are reset first, so an honest game here would pay one)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, 1);
    const stars0 = G.save.stars, lv0 = G.save.games.lv.song.lv;
    let z = 99 + seed * 131, n = 0, taps = 0;
    const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    const ended = H.until(() => {
      if (++n % 12 === 0) { const s = T.root.querySelectorAll('.sstone'); if (s.length) { tapStone(H, +s[Math.floor(rnd() * s.length)].dataset.i); taps++; } }
      return phase(T) === 'end';
    }, 90);
    const sig = T.state.lastSig;
    rows.push({ seed, ended, taps, how: T.g?.how, result: T.root.dataset.result, random: sig?.random, why: sig?.why, done: sig?.done, lv0, lv: G.save.games.lv.song.lv, stars: G.save.stars - stars0, left: G.save.games.stars });
  }
  check('copy the song: random fast taps through a game: the party still plays, but no star and no level up (taps while the tune plays count as not his turn)',
    rows.every((x) => !x.missing && x.ended && x.result === 'together' && x.random === true && x.stars === 0 && x.left === null && x.lv <= x.lv0), rows);
}

// ------------------------------------------------------------------ 8. a keen child: taps along while it sings, then copies every tune quickly
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    startAt(H, 1);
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
