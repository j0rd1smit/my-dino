// The hint ladder's last rung in spot the difference, copy the song and connect four (#192): 80 s untouched on his turn
// the friend does one step with him, as it does in memory, tic-tac-toe and who is it: its footprint comes onto the thing
// the ladder showed and it happens (a difference found, the next note of the tune sung, his counter dropped in the column
// that helps). Each is a hint for the level rule, and the friend's step never counts as his for the first-time hands
// (the coach's 'spot' and 'song' are not counted). Before, the ladder stopped at its third rung in these three games.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { press } from './lib-lessons.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const r1 = (x) => Math.round(x * 10) / 10;

async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1180, h: 820, params: PARAMS });
  const { G, step } = H;
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  if (!(await H.untilAsync(() => ['spotdiff', 'song', 'connect4', 'ttt'].every((k) => G.table.state.all.includes(k)), 20))) return null;
  const T = G.table, rungs = [], give = T._give.bind(T), point = T.point.bind(T), pointed = [];
  T._give = (n) => { const ok = give(n); if (ok) rungs.push({ t: G.time, n, el: T.lad?.el ?? null }); return ok; };
  T.point = (c, ...a) => { pointed.push(c); return point(c, ...a); }; // (where the friend's footprint goes)
  G.save.learn ??= {}; delete G.save.learn.spot; delete G.save.learn.song;
  return { ...H, T, rungs, pointed };
}

/** A finger on stone i of the song: down, then up 80 ms later (the table's tap waits for the lift). */
function tapStone(H, i, id = 7) {
  const e = H.T.root.querySelector(`.sstone[data-i="${i}"]`);
  if (!e) return false;
  const o = { bubbles: true, cancelable: true, clientX: 0, clientY: 0, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  e.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  e.dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 }));
  return true;
}

const GAMES = {
  // (what one step is in each game: how far he is)
  spotdiff: { ready: (T) => T.g && !T.busy && T.g.lay, far: (T) => T.g.found },
  song: { ready: (T) => T.g?.phase === 'his' && !T.busy, far: (T) => T.g.pos + T.g.tunesDone * 100 },
  connect4: { ready: (T) => T.turn === 0 && !T.busy && T.g?.b, far: (T) => T.g.b.filter((x) => x === 0).length },
  ttt: { ready: (T) => T.turn === 0 && !T.busy && T.g?.b, far: (T) => T.g.b.filter((x) => x === 0).length },
};
const rows = [];
for (const seed of seeds()) {
  for (const [k, P] of Object.entries(GAMES)) {
    const L = await lab(seed), r = { seed, k };
    if (!L) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, T, rungs, pointed, until } = L;
    T.palmUntil = 0; T.start(k);
    if (!until(() => T.kind === k && P.ready(T), 30)) { rows.push({ ...r, missing: 'his turn' }); continue; }
    const t0 = G.time, n0 = rungs.length, far0 = P.far(T), h0 = T._sig?.hints ?? 0, right0 = T._sig?.right ?? 0, moves0 = T._sig?.moves ?? 0, p0 = pointed.length, b0 = k === 'connect4' ? [...T.g.b] : null;
    // untouched until the fourth rung, then a little longer for the footprint
    until(() => rungs.length - n0 >= 4, 100);
    const at4 = rungs.length - n0 >= 4 ? G.time : null;
    until(() => P.far(T) > far0, 3);
    r.rungs = rungs.slice(n0).map((x) => [r1(x.t - t0), x.n]);
    // (the friend's step is where the ladder pointed: its footprint on the thing the third rung showed, and that thing is what
    // happened: the difference found, the column his counter dropped in; and it is not his right answer, #210)
    const shown = rungs.slice(n0).find((x) => x.n === 3)?.el ?? null, foot = pointed.slice(p0)[0] ?? null;
    r.right = (T._sig?.right ?? 0) - right0;
    r.moves = (T._sig?.moves ?? 0) - moves0; // (a turn game's mark or counter the friend set with him is not his own step: the review of #216)
    if (k === 'spotdiff') { const d = T.g.scene.diffs.find((x) => x.hints.includes(shown)); r.target = !!shown && foot === shown && !!d?.found && T.g.found === far0 + 1; }
    else if (k === 'connect4') { const i = T.g.b.findIndex((x, j) => x === 0 && b0[j] == null); r.target = !!shown && foot === shown && i >= 0 && i % 7 === +shown.dataset.c; }
    else r.target = !!foot;
    r.step = P.far(T) - far0; r.after = at4 == null ? null : r1(G.time - at4);
    r.hints = (T._sig?.hints ?? 0) - h0;
    r.learn = { spot: G.save.learn?.spot ?? 0, song: G.save.learn?.song ?? 0 };
    r.taps = k === 'song' ? T.g.taps : null;
    if (k === 'song') { // (he copies the rest of that tune himself: a tune the friend helped with is still not one he learned from)
      const g = T.g, done0 = g.tunesDone;
      for (let n = 0; n < 12 && g.tunesDone === done0; n++) {
        if (!until(() => g.phase === 'his' && !T.busy, 10) || g.tunesDone !== done0) break;
        tapStone(L, g.tune[g.pos]); L.step(0.3);
      }
      r.copied = g.tunesDone > done0; r.learn.song = G.save.learn?.song ?? 0;
    }
    r.busy = T.busy; r.on = T.kind === k;
    r.ok = r.rungs.length >= 4 && r.rungs[3][1] === 4 && r.rungs[3][0] >= 79.9 && r.rungs[3][0] <= 81 && r.step >= 1 && r.after <= 2 && r.hints >= 4
      && r.learn.spot === 0 && r.learn.song === 0 && (k !== 'song' || (r.taps === 0 && r.copied)) && r.on && r.target && (k === 'connect4' || k === 'ttt' || r.right === 0) && r.moves === 0;
    rows.push(r);
  }
}
check('the hint ladder\'s last rung in spot the difference, copy the song, connect four and tic-tac-toe: 80 s untouched on his turn the friend does one step with him (the difference the ladder showed found, the next note sung, his counter dropped in the column it showed, his mark set), each rung a hint, never one of his right answers (#210) nor his own step in a turn game (the review of #216), and never counted as his own for the first-time hands (a song tune the friend helped with, the rest copied by him, teaches no hand)',
  rows.every((x) => !x.missing && x.ok), rows);

// a game the friend's step won for him (the check of the games for moments that confuse, after #238): he had been away,
// its footprint set his winning mark, and the friend was sad that "it lost". Now it ends as a game played together: the
// confetti of both, the friend cheers (never sad, never the swoon), its losses in a row stay as they were and the menu
// after it has no "again?" head tilt; still counted as his win, and held (helped: his level does not move up, #219). His
// own winning move, the friend's step never in it, still ends as his win over it (sad), and so does one after a step of
// the friend's earlier in that game (its own move came between). Memory too: the friend's pair the last one (together),
// or its pair and then the dinosaur's turn taking the last (the game ends on its move, his win on pairs: his own)
{
  const rows = [];
  const games = [['ttt', ['friend', 'own', 'earlier']], ['connect4', ['friend', 'own', 'earlier']], ['memory', ['friend', 'earlier']]];
  for (const [k, hows] of games) for (const seed of seeds()) for (const how of hows) {
    const L = await lab(seed), r = { k, seed, how };
    if (!L) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, T, step, until } = L;
    T.palmUntil = 0; T.start(k);
    until(() => T.kind === k && T.turn === 0 && !T.busy && (k === 'memory' || T.g?.b), 30);
    if (k === 'memory') { // (one pair left for the friend's step, or two: its pair, then the dinosaur's turn takes the last; he leads)
      const g = T.g, fs = [...new Set(g.faces)], kept = fs.slice(0, how === 'friend' ? 1 : 2);
      g.rung = 0; g.faces.forEach((f, i) => { if (!kept.includes(f)) g.gone[i] = true; }); g.score[0] = fs.length - kept.length; g.score[1] = 0;
    } else if (how === 'earlier') { // (the friend's step first, on an open board; then its move; then his own win, set up by hand)
      until(() => T.turn === 1, 100); until(() => T.kind === k && T.turn === 0 && !T.busy, 30);
    }
    if (k === 'ttt') T.g.b = [0, 0, null, null, 1, null, null, null, 1];
    else if (k === 'connect4') { const b = T.g.b; b.fill(null); for (const c of [0, 1, 2]) b[c] = 0; for (const c of [5, 6]) b[c] = 1; b[12] = 1; }
    const emotes = [], A = T.actor, play = A.play.bind(A), lost0 = T.itLost ?? 0, won0 = T.rec.won;
    A.play = (n, ...a) => { emotes.push([n, T.root?.dataset.phase]); return play(n, ...a); }; // (what it plays, and when: the game, its end, the menu)
    if (how !== 'friend' && k !== 'memory') { const e = T.plugin.nudge(T); T.palmUntil = 0; press(L, e); step(0.3); }
    until(() => T.root?.dataset.phase === 'end', 100);
    const e0 = G.time; r.endT = +(T.plugin.endT?.(T) ?? 0).toFixed(2); // (a game's own end: memory counts his pairs, the review of 21cdacc)
    r.result = T.root?.dataset.result; r.helped = !!T.lastSig?.helped; r.won = T.rec.won - won0; r.lost = (T.itLost ?? 0) - lost0;
    until(() => T.root?.dataset.phase !== 'end', 20); r.endDur = +(G.time - e0).toFixed(2); step(0.5); // (and the menu after it)
    const at = (ph) => [...new Set(emotes.filter((e) => (ph === 'menu' ? e[1] !== 'end' && e[1] !== k : e[1] === ph)).map((e) => e[0]))];
    r.end = at('end'); r.menu = at('menu'); r.menuPhase = T.root?.dataset.phase;
    const sad = r.end.includes('sad') || r.end.includes('swoon');
    r.ok = r.won === 1 && r.endDur >= r.endT - 0.15 && (how === 'friend' ? r.result === 'together' && r.helped && !sad && r.end.includes('cheer') && r.lost === 0 && !r.menu.includes('peek') && r.menu.includes('hop')
      : r.result === 'me' && sad && r.lost === 1 && (how === 'own' ? !r.helped : r.helped));
    rows.push(r);
    await L.close?.();
  }
  check('a game the friend\'s step (the hint ladder\'s last rung) won for him ends as one played together: confetti for both, the friend cheers (never sad), its losses in a row unchanged, no "again?" tilt at the menu; counted as his win, held (helped), the game\'s own end in full (memory\'s count of his pairs); his own winning move, also after a step of the friend\'s earlier in the game (memory: its pair, then the dinosaur\'s turn ends the game), is still his win over it (tic-tac-toe, connect four)',
    rows.every((x) => !x.missing && x.ok), rows);
}
