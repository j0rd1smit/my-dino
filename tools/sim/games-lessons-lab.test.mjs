// The games lab plays the games as they are (#191): none of the first-game lessons that change a game come there (the
// table's `teach`: his own park only). Memory: he starts, no show of a pair; who is it: no hand in the first round;
// tic-tac-toe and connect four: no line hands; the menu: no hand on a new picture. (Their own lab hands, memory's card
// and tic-tac-toe's square, the jigsaw's glide, are table-first.test.mjs's and jigsaw-lab.test.mjs's.) A file of its own:
// a test slot is read once a process, when its module loads (games-lessons.test.mjs plays his park).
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
  r.ok = !r.teach && r.memory && !r.whois && !r.ttt && !r.four && !r.menu;
  rows.push(r);
}
check('the games lab: no first-game lesson that changes a game (memory: he starts, no pair shown; no hand in who is it\'s first round, no line hand in tic-tac-toe or connect four, no hand on a new picture)',
  rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
