// The games table after play test 3's second review: the dinosaur he just tapped sits down (Game.openTable cleared the
// selection before the table read it: review pt3 #6), and a finger lifted after the table closed under it is not held
// for ever (a finished jigsaw then stayed a minute: review pt3 #1).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
hushConsole();
const seated = [];
for (const seed of [1, 2, 3, 4]) {
  const { G, step, settle } = await makeGame({ scenario: 'games', seed, params: 'try=games&calm=weather,games&still=0' });
  settle(); step(1);
  const here = G.actors.filter((x) => !x.removed && !x.asleep && x.data.area === G.save.area);
  const pick = here.find((a) => a.data.id !== G.save.games?.with) ?? here[0];
  G.select(pick, false); step(0.1);
  G.openTable(null, 'park'); step(0.2);
  seated.push(G.table.actor === pick);
}
check('the games table: the dinosaur he just tapped is the one that sits down (4 parks)', seated.every(Boolean), { seated });

const H = await makeGame({ scenario: 'games', seed: 1, params: 'try=games&calm=weather,games&still=0' }), { G, step, win } = H;
G._checkMeter = () => {}; G.wishes.off = true; step(0.5);
const opened = G.openTable(null, 'park');
if (!opened) { console.log(`FAIL  the games table opens (it did not: mode ${G.mode}, night ${G.night}, stage taken by "${G.director.why('table')}", lab ${G.labOn('games')})`); process.exit(1); }
step(0.3);
await H.untilAsync(() => G.table.root?.querySelector('[data-game="hide"]'), 20);
const T = G.table, ev = (type, el, id) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
T.palmUntil = 0;
ev('pointerdown', T.menu.querySelector('[data-game="hide"]'), 31); step(0.2);
const started = G.mode === 'hide' || !!G.parkGame;
ev('pointerup', win.document.getElementById('stage') ?? win.document.body, 31); step(0.2); // (lifted over the park: the table is gone)
const lifted = !T.held.has(31);
G.parkGame?.leave?.(true); step(3);
G.openTable(null, 'park'); step(0.3);
check('the games table: a finger that started a park game from the menu and lifted over the park is not held any more, and the table opens again with no finger held',
  started && lifted && T.held.size === 0 && G.mode === 'table', { started, lifted, held: [...T.held], mode: G.mode });

// and with the table still open: a finger down on the table that lifts off it (over the park, outside the table) is let go
// (heard on the window; with only the table's own listeners it stayed held, and every finished jigsaw stayed a minute:
// review pt3 #1, second review 2)
await H.untilAsync(() => T.state?.phase === 'menu' || T.menu?.isConnected, 10);
T.palmUntil = 0;
ev('pointerdown', T.board, 41); step(0.2);
const down = T.held.has(41);
ev('pointerup', win.document.getElementById('stage') ?? win.document.body, 41); step(0.2);
check('the games table: a finger lifted off the table while it stays open is not held any more',
  down && !T.held.has(41) && G.mode === 'table', { down, held: [...T.held], mode: G.mode, inside: T.root.contains(win.document.getElementById('stage')) });
