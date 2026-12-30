// Shared kit for the first-game lessons' checks (#191; tools/sim/games-lessons.test.mjs, games-lessons-lab.test.mjs,
// game-wish.test.mjs): a park at the games table, the board's boxes (node lays nothing out), a finger on an element.
import { makeGame } from './harness.mjs';
const W = await import('../../src/scenes/games/whois.js'), D = await import('../../src/scenes/games/whois-deal.js');

/**
 * His park (his-park: three dinosaurs; here with every table game, nothing played, the menu's and the button's hands
 * learned), or with scenario 'games' the games lab (lab-only files: games-lessons-lab.test.mjs), at the table with the
 * T. rex; the coach clean.
 */
export async function table(seed, { scenario = 'his-park', learn = { table: 2, gamePick: 2 }, edit = null } = {}) {
  const lab = scenario === 'games';
  const H = await makeGame(lab ? { scenario, seed, w: 1000, h: 640, params: 'try=games&calm=weather,games&still=0' }
    : { scenario, seed, w: 1000, h: 640, edit: (s) => { for (const g of ['tictactoe', 'jigsaw', 'fourrow']) if (!s.unlocked.includes(g)) s.unlocked.push(g); s.learn = { ...learn }; s.games = {}; s.fresh = []; edit?.(s); } });
  const { G, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map(); // (node draws no pictures: one blank picture per call, kept)
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  if (!(await H.untilAsync(() => G.table.root?.querySelector('.ggame') && G.table.state.all.length > 2, 10))) return null;
  if (lab) G.save.learn = {};
  G.coach.ready();
  return H;
}
/** Node lays nothing out: each of the board's things its box from its style, as the page draws it (shown in full). */
export function boxes(T) {
  for (const e of T.root.querySelectorAll('.gcard, .gcell, .wcard, .c4col, .ggame')) {
    if (e._boxed) continue;
    e._boxed = true;
    e.getBoundingClientRect = () => { const s = e.style, x = parseFloat(s.left) || 0, y = parseFloat(s.top) || 0, w = parseFloat(s.width) || 100, h = parseFloat(s.height) || 100; return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y }; };
    e.style.opacity = '1';
  }
}
/** A finger on an element: down, 80 ms, up (on the window too: connect four's column hears its lift there). */
export const press = (H, e, id = 41) => {
  const o = { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, clientX: 1, clientY: 1 };
  e.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  (e.isConnected ? e : H.win.document.body).dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 }));
};
export const ready = (T, k) => T.kind === k && T.turn === 0 && !T.busy;
/** Who is it with its dig last (the quick rounds first, in order). */
export const quickFirst = () => W.forceNext((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' }));
export const right = (T) => T.g.cur?.cards.find((b) => b.dataset.sp === T.g.cur.R.target[0]);
/** The table's signals say no hint was counted (none waiting either): the lessons are not hints (#211). */
export const noHint = (T) => (T._sig?.hints ?? 0) === 0 && !(T._sig?.pend?.length) && !(T._sig?.ev ?? []).some((e) => e.k === 'hint' || e.k === 'nudge');
