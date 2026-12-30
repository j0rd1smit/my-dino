// The games lab plays the games as they are (#191): none of the first-game lessons that change a game come there (the
// table's `teach`: his own park only). Memory: he starts, no show of a pair; who is it: no hand in the first round;
// tic-tac-toe and connect four: no line hands; the menu: no hand on a new picture (the ✕'s after 10 s comes as in his
// park: no menu lesson there to wait for). (Their own lab hands, memory's card and tic-tac-toe's square, the jigsaw's
// glide, are table-first.test.mjs's and jigsaw-lab.test.mjs's.) A file of its own: a test slot is read once a process,
// when its module loads (games-lessons.test.mjs plays his park).
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { table, boxes, ready, quickFirst } from './lib-lessons.mjs';
hushConsole();
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));

const rows = [];
for (const seed of seeds()) {
  const H = await table(seed, { scenario: 'games' }), r = { seed };
  if (!H) { rows.push({ ...r, missing: 'lab' }); continue; }
  const { G, until } = H, T = G.table, C = G.coach, hand = (k, sec) => until(() => C.cur?.skill === k, sec);
  r.teach = T.teach;
  T.palmUntil = 0; T.start('memory');
  r.memory = T.turn === 0 && !T.g.demo;
  T._leaveGame('x'); T.showMenu(); quickFirst(); T.palmUntil = 0; T.start('whois');
  until(() => T.g.cur?.on, 15); boxes(T);
  r.whois = hand('gWhois', 9);
  T._leaveGame('x'); T.showMenu(); G.save.learn.square = 2; T.palmUntil = 0; T.start('ttt'); boxes(T);
  until(() => ready(T, 'ttt'), 20); Object.assign(T.g.b, { 0: 0, 1: 0, 4: 1, 8: 1 });
  r.ttt = hand('gTtt', 6);
  T._leaveGame('x'); T.showMenu(); T.palmUntil = 0; T.start('connect4'); boxes(T);
  until(() => ready(T, 'connect4'), 20);
  r.four = hand('gFour', 4);
  T._leaveGame('x'); G.save.fresh = ['tictactoe']; G.save.learn.gamePick = 2; T.showMenu(); boxes(T);
  r.menu = until(() => C.cur?.key?.startsWith('new:'), 4);
  // the way out at its menu as in his park (the ✕ not learned: a hand after 10 s untouched), not held back by the menu's
  // lessons (none here): a picture never picked, a new one on it whose lesson he has not had
  const x = G.hud.xBtn; x.getBoundingClientRect = () => ({ left: 904, top: 16, width: 80, height: 80, right: 984, bottom: 96, x: 904, y: 16 }); x.style.opacity = '1';
  until(() => !C.cur, 5); delete G.save.learn.gamePick; delete G.save.learn.square; T.showMenu(); boxes(T); const t0 = G.time, n0 = C.log.length;
  r.out = until(() => C.cur?.key === 'close:table', 13) ? +(G.time - t0).toFixed(1) : null; r.hands = C.log.slice(n0).map((l) => l.skill);
  r.ok = !r.teach && r.memory && !r.whois && !r.ttt && !r.four && !r.menu && r.out >= 9.9 && r.out <= 11.5 && r.hands.join() === 'close';
  rows.push(r);
}
check('the games lab: no first-game lesson that changes a game (memory: he starts, no pair shown; no hand in who is it\'s first round, no line hand in tic-tac-toe or connect four, no hand on a new picture); the ✕\'s hand at its menu after 10 s, as in his park, and no other',
  rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
