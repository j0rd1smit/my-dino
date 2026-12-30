// The hint ladder's last rung in spot the difference, copy the song and connect four (#192): 80 s untouched on his turn
// the friend does one step with him, as it does in memory, tic-tac-toe and who is it: its footprint comes onto the thing
// the ladder showed and it happens (a difference found, the next note of the tune sung, his counter dropped in the column
// that helps). Each is a hint for the level rule, and the friend's step never counts as his for the first-time hands
// (the coach's 'spot' and 'song' are not counted). Before, the ladder stopped at its third rung in these three games.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const r1 = (x) => Math.round(x * 10) / 10;

async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1180, h: 820, params: PARAMS });
  const { G, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  if (!(await H.untilAsync(() => ['spotdiff', 'song', 'connect4'].every((k) => G.table.state.all.includes(k)), 20))) return null;
  const T = G.table, rungs = [], give = T._give.bind(T);
  T._give = (n) => { const ok = give(n); if (ok) rungs.push({ t: G.time, n }); return ok; };
  G.save.learn ??= {}; delete G.save.learn.spot; delete G.save.learn.song;
  return { ...H, T, rungs };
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
};
const rows = [];
for (const seed of seeds()) {
  for (const [k, P] of Object.entries(GAMES)) {
    const L = await lab(seed), r = { seed, k };
    if (!L) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, T, rungs, until } = L;
    T.palmUntil = 0; T.start(k);
    if (!until(() => T.kind === k && P.ready(T), 30)) { rows.push({ ...r, missing: 'his turn' }); continue; }
    const t0 = G.time, n0 = rungs.length, far0 = P.far(T), h0 = T._sig?.hints ?? 0;
    // untouched until the fourth rung, then a little longer for the footprint
    until(() => rungs.length - n0 >= 4, 100);
    const at4 = rungs.length - n0 >= 4 ? G.time : null;
    until(() => P.far(T) > far0, 3);
    r.rungs = rungs.slice(n0).map((x) => [r1(x.t - t0), x.n]);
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
      && r.learn.spot === 0 && r.learn.song === 0 && (k !== 'song' || (r.taps === 0 && r.copied)) && r.on;
    rows.push(r);
  }
}
check('the hint ladder\'s last rung in spot the difference, copy the song and connect four: 80 s untouched on his turn the friend does one step with him (a difference found, the next note sung, his counter dropped), each rung a hint, and never counted as his own for the first-time hands (a song tune the friend helped with, the rest copied by him, teaches no hand)',
  rows.every((x) => !x.missing && x.ok), rows);
