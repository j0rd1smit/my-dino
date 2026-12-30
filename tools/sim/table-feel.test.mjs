// The friend's feelings at the games table, the rules #183 found broken (review of the table and feelings):
// - one reaction never cuts another: after he blocks its line in tic-tac-toe its `foiled` plays whole (the thinking face
//   cut its start, its next move's gulp cut its closing nod);
// - the 3rd loss in a row's swoon goes on into the sad's good sport, never back into the full droop (it snapped into it);
// - the caps quiet the older reactions too: the `ooh` after a hushed `envy` is silent (it said its chirp: `a.say`);
// - a nervous mood drops 3 sweat drops at most, the gulp's own included (it could drop 4; a fork's gulp drops 2);
// - after a game he plays alone the menu's "again?" is a hop: the head tilt is for after its loss (it tilted every time).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const { EMOTES } = await import('../../src/dino/emotes.js');

/** A lab park at the games table, the T. rex seated; every reaction it plays and every sound it says is logged. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map(); // (node draws no pictures: one blank picture per call, kept)
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const A = G.actors.find((a) => a.data.id === 1);
  if (!G.openTable(A, 'park')) return null;
  await H.untilAsync(() => G.table.state.all.length > 2, 10);
  const plays = [], says = [], drops = [], play = A.play.bind(A), say = A.say.bind(A), sweat = G.fx.sweat.bind(G.fx);
  A.play = (name, force) => { plays.push({ name, t: G.time }); return play(name, force); };
  A.say = (kind, delay) => { says.push({ kind, t: G.time }); return say(kind, delay); };
  G.fx.sweat = (a, n = 1, side) => { if (a === A) drops.push({ n, t: G.time }); return sweat(a, n, side); };
  return { ...H, T: G.table, A, plays, says, drops };
}
const tapCell = (H, T, i) => { const c = T.g.cells[i]; T.palmUntil = 0; T.downs = []; for (const type of ['pointerdown', 'pointerup']) { c.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 51, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 })); if (type === 'pointerdown') H.clock.t += 80; } };
/** A tic-tac-toe game at his turn with this board (0 his, 1 its), the friend still (no reaction playing). */
function ttt(L, b) {
  const { T, A, until } = L;
  T.start('ttt');
  if (!until(() => T.kind === 'ttt' && T.turn === 0 && !T.busy && !A.emote, 30)) return false;
  for (let i = 0; i < 9; i++) T.g.b[i] = b[i];
  return true;
}

const cut = [], swoon = [], hush = [], sweat = [], menu = [];
for (const seed of seeds()) {
  // ------------------------------------------------ he blocks its line: its foiled plays whole, nothing cuts it
  // (his block also makes him a fork, 5 and 6: whatever it plays next, he can win, so its move brings a gulp)
  {
    const L = await lab(seed), r = { seed };
    if (!L || !ttt(L, [1, 1, null, null, 0, null, null, null, 0])) { cut.push({ ...r, missing: 'the game' }); continue; }
    const { G, T, plays, step } = L, t0 = G.time, n0 = plays.length;
    tapCell(L, T, 2); step(5);
    const p = plays.slice(n0).map((x) => ({ name: x.name, t: +(x.t - t0).toFixed(2) }));
    const f = p.findIndex((x) => x.name === 'foiled');
    // (a reaction is cut when the next one starts before its time is up)
    const cuts = p.slice(0, -1).filter((x, i) => p[i + 1].t - x.t < (EMOTES[x.name]?.dur ?? 0) - 0.05).map((x) => x.name);
    Object.assign(r, { plays: p, cuts });
    r.ok = f >= 0 && p.some((x) => x.name === 'gulp') && !cuts.length && (f === p.length - 1 || p[f + 1].t - p[f].t >= EMOTES.foiled.dur - 0.05);
    cut.push(r);
  }
  // ------------------------------------------------ the 3rd loss in a row: the swoon, then the good sport (no droop)
  {
    const L = await lab(seed), r = { seed };
    if (!L || !ttt(L, [0, 0, null, 1, 1, null, null, null, null])) { swoon.push({ ...r, missing: 'the game' }); continue; }
    const { T, A, until, step } = L;
    T.itLost = 2; T.itLostBy = A.data.id;
    tapCell(L, T, 2);
    r.swoon = until(() => A.emoteName === 'swoon' && A.emote, 3);
    r.sad = until(() => A.emoteName === 'sad' && A.emote, 3);
    let crouch = 0, brow = 0;
    for (let f = 0; f < 60; f++) { step(1 / 60); crouch = Math.max(crouch, A.model.pose.crouch ?? 0); brow = Math.min(brow, A.model.pose.brow ?? 0); }
    Object.assign(r, { crouch: +crouch.toFixed(2), brow: +brow.toFixed(2) });
    r.ok = r.swoon && r.sad && crouch < 0.03 && brow > -0.3;
    swoon.push(r);
  }
  // ------------------------------------------------ an envy hushed by the caps: its ooh is silent too
  {
    const L = await lab(seed), r = { seed };
    if (!L) { hush.push({ ...r, missing: 'the game' }); continue; }
    const { G, T, says, step, until } = L;
    T.start('memory');
    until(() => T.kind === 'memory' && T.turn === 0 && !T.busy, 30);
    T.moveNo++; T.feel('envy'); step(2);
    const n1 = says.length; T.moveNo++; T.feel('envy'); step(2); // (the same reaction within 6 s: hushed)
    const log = T.felt.log.filter((x) => x.kind === 'envy');
    Object.assign(r, { hushed: log.map((x) => x.hush), first: says.slice(0, n1).map((x) => x.kind), second: says.slice(n1).map((x) => x.kind) });
    r.ok = log.length === 2 && !log[0].hush && log[1].hush && r.first.includes('chirp') && !r.second.length;
    hush.push(r);
  }
  // ------------------------------------------------ nervous: 3 sweat drops at most, the gulp's included (one square and a fork)
  {
    const L = await lab(seed), r = { seed, rows: [] };
    if (!L || !ttt(L, Array(9).fill(null))) { sweat.push({ ...r, missing: 'the game' }); continue; }
    const { G, T, drops, step } = L;
    for (const els of [[T.g.cells[4]], [T.g.cells[0], T.g.cells[8]]]) {
      const n0 = drops.length; T.moveNo++; T.feel('nervous', els); step(14);
      const d = drops.slice(n0);
      r.rows.push({ els: els.length, drops: d.reduce((a, x) => a + x.n, 0), at: d.map((x) => +(x.t - d[0].t).toFixed(1)) });
      T._mood(null); step(0.5);
    }
    r.ok = r.rows.every((x) => x.drops >= 2 && x.drops <= 3 && x.at.every((t, i) => i === 0 || t - x.at[i - 1] >= 2.4));
    sweat.push(r);
  }
  // ------------------------------------------------ the menu after a game alone hops; after its loss it tilts its head
  {
    const L = await lab(seed), r = { seed };
    if (!L) { menu.push({ ...r, missing: 'the game' }); continue; }
    const { T, A, plays, until } = L;
    T.start('whois');
    until(() => T.kind === 'whois' && T.g?.cur, 10);
    T.g.over = true; T.finish(); // (a finished game alone: 1, for both)
    const n0 = plays.length;
    until(() => T.state.phase === 'menu', 20);
    r.alone = plays.slice(n0).map((x) => x.name).at(-1);
    if (!ttt(L, [0, 0, null, 1, 1, null, null, null, null])) { menu.push({ ...r, missing: 'tic-tac-toe' }); continue; }
    T.itLost = 0; tapCell(L, T, 2);
    const n1 = plays.length;
    until(() => T.state.phase === 'menu', 20);
    r.lost = plays.slice(n1).map((x) => x.name).at(-1);
    r.ok = r.alone === 'hop' && r.lost === 'peek';
    menu.push(r);
  }
}
const all = (rows) => rows.length === seeds().length && rows.every((x) => x.ok);
check('the games table: he blocks its line in tic-tac-toe, and its foiled plays whole: no reaction cuts another (the thinking face and its next move wait for it)', all(cut), cut);
check('the games table: the 3rd loss in a row is the swoon and then the good sport, never back into the full sad droop', all(swoon), swoon);
check('the games table: the caps quiet the ooh after a hushed envy too (it goes through voice())', all(hush), hush);
check('the games table: a nervous mood drops 3 sweat drops at most, 2.5 s apart or more, the gulp\'s own included (one square, and a fork)', all(sweat), sweat);
check('the games table: after a game he plays alone the menu\'s "again?" is a hop; the hopeful head tilt only after its loss', all(menu), menu);
