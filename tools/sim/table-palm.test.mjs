// A palm or a whole hand on the games table makes no move (#193, review pt3 T3): two to five fingers landing within about
// 60 ms on a game's things (cards, squares, columns, pictures, stones, a painting) turn, set, drop, pick, sing and find
// nothing, whether they rest a while or lift at once; a single tap still makes its move, and as it lifts (it feels
// immediate). Until #193 the first finger acted on its pointerdown, before the second one had landed (the palm was only
// known from the second finger). Every game that makes a move from a tap: memory, tic-tac-toe, connect four, who is it,
// copy the song, spot the difference. (The jigsaw's drag and the dig's sand follow the finger at once by design: a hand
// that drags or digs is play.)
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const W = await import('../../src/scenes/games/whois.js');
const D = await import('../../src/scenes/games/whois-deal.js');

/** A lab park at the games table, the T. rex seated. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map(); // (node draws no pictures: one blank picture per call, kept)
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  await H.untilAsync(() => G.table.state.all.length > 2, 10);
  return H;
}

/** A finger on an element, at the middle of its own box (node lays nothing out: its style's box, else 0, 0). */
const at = (el) => { const s = el.style; return { clientX: (parseFloat(s.left) || 0) + (parseFloat(s.width) || 0) / 2 + 1, clientY: (parseFloat(s.top) || 0) + (parseFloat(s.height) || 0) / 2 + 1 }; };
const ev = (H, type, el, id) => (el.isConnected ? el : H.win.document.body).dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: id === 81, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, ...at(el) }));

/**
 * A whole hand: n fingers land on these elements, one every `gap` ms (within about 60 ms in all), rest `hold` s and lift.
 * The game runs between the fingers, as on a tablet (a frame comes between two of them now and then).
 */
function hand(H, els, n, gap, hold) {
  const { G, clock } = H;
  for (let k = 0; k < n; k++) { ev(H, 'pointerdown', els[k % els.length], 81 + k); clock.t += gap; if (k % 2) G.step(0); }
  H.step(hold);
  for (let k = 0; k < n; k++) ev(H, 'pointerup', els[k % els.length], 81 + k);
}
/** One finger: down, 80 ms, up. */
function tap(H, el) { ev(H, 'pointerdown', el, 91); H.clock.t += 80; ev(H, 'pointerup', el, 91); }

// each game: how to start it at his turn, the things a hand lands on, and a count that grows with every move he makes
const GAMES = {
  memory: { things: (T) => T.g.cards.filter((c, i) => !T.g.gone[i] && !c.classList.contains('up')), moves: (T) => T.g.cards.filter((c) => c.classList.contains('up')).length + T.g.gone.filter(Boolean).length },
  ttt: { things: (T) => T.g.cells.filter((_, i) => T.g.b[i] == null), moves: (T) => T.g.b.filter((x) => x != null).length },
  connect4: { things: (T) => T.g.cols, moves: (T) => T.g.moves },
  whois: { before: () => W.forceNext((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' })), ready: (T) => T.g?.cur?.on, things: (T) => T.g.cur.cards, moves: (T) => T.g.cur.sig.wrong + (T.g.cur.done ? 1 : 0) },
  song: { ready: (T) => T.g?.phase === 'his', things: (T) => T.g.stones, moves: (T) => T.g.taps },
  spotdiff: { things: (T) => T.g.pics, moves: (T) => T.g.found + T.g.misses },
};

const rows = [];
for (const seed of seeds()) for (const [id, K] of Object.entries(GAMES)) {
  const H = await lab(seed), r = { seed, id };
  if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
  const { G, until } = H, T = G.table;
  K.before?.();
  T.palmUntil = 0; T.downs = [];
  T.start(id);
  // his turn, the things there (memory, tic-tac-toe and connect four: he starts, or the dinosaur's first move comes first)
  const ready = () => T.kind === id && T.turn === 0 && !T.busy && (K.ready?.(T) ?? true);
  if (!until(ready, 30)) { rows.push({ ...r, stuck: T.state }); continue; }
  const m0 = K.moves(T), things = K.things(T);
  // a whole hand: 2 to 5 fingers (by seed and game), 15 ms apart (60 ms at most); once resting 1.2 s (longer than the
  // table's 0.4 s of nothing after a palm: connect four's counter, held from the first finger, dropped after it, the
  // review of #201), once lifted at once
  const n = 2 + ((seed + Object.keys(GAMES).indexOf(id)) % 4);
  hand(H, things, n, 60 / Math.max(1, n - 1), 1.2);
  H.step(0.6);
  r.rest = K.moves(T) - m0;
  until(ready, 10); T.palmUntil = 0; // (the palm's 0.4 s of nothing is over)
  const m1 = K.moves(T);
  hand(H, K.things(T), n, 60 / Math.max(1, n - 1), 0.03);
  H.step(0.6);
  r.quick = K.moves(T) - m1;
  r.n = n;
  // then one finger: its move, as it lifts
  until(ready, 10); T.palmUntil = 0; T.downs = [];
  const m2 = K.moves(T);
  tap(H, K.things(T)[0]);
  r.tap = K.moves(T) - m2;
  r.ok = r.rest === 0 && r.quick === 0 && r.tap === 1;
  rows.push(r);
}
check('the games table: a whole hand (2 to 5 fingers landing within 60 ms, resting 1.2 s or lifted at once) makes no move in memory, tic-tac-toe, connect four, who is it, copy the song or spot the difference; one finger makes its move as it lifts',
  rows.length === seeds().length * 6 && rows.every((x) => x.ok), rows.filter((x) => !x.ok).length ? rows : rows.map(({ seed, id, n, ok }) => ({ seed, id, n, ok })));

// Connect four: a finger resting on a column (a hand on the tablet's edge), then a tap of his on another column a second
// later: his tap is the one that counts (the counter drops there), and the resting finger's lift adds nothing. Before, the
// resting finger made every other tap dead and silent, and its lift dropped the counter where he no longer was (the
// review of #201).
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await lab(seed), r = { seed };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until } = H, T = G.table;
    T.palmUntil = 0; T.downs = [];
    T.start('connect4');
    const ready = () => T.kind === 'connect4' && T.turn === 0 && !T.busy;
    if (!until(ready, 30)) { rows.push({ ...r, stuck: true }); continue; }
    const cols = T.g.cols, a = 1, b = 5, m0 = T.g.moves, mine0 = T.g.b.filter((x) => x === 0).length;
    ev(H, 'pointerdown', cols[a], 71); H.step(1);
    r.ghost = T.g.hold?.c ?? null;
    tap(H, cols[b]); H.step(0.6);
    r.moves = T.g.moves - m0;
    r.inB = T.g.b.some((x, i) => x === 0 && i % 7 === b);
    r.mine = T.g.b.filter((x) => x === 0).length - mine0;
    until(() => T.turn === 0 && !T.busy, 15);
    const m1 = T.g.moves;
    ev(H, 'pointerup', cols[a], 71); H.step(0.6);
    r.late = T.g.moves - m1;
    r.ok = r.ghost === a && r.mine === 1 && r.inB && r.late === 0;
    rows.push(r);
  }
  check('connect four: a finger resting on one column does not make his other taps dead: a tap on another column drops his counter there, and the resting finger\'s lift drops nothing more',
    rows.length === seeds().length && rows.every((x) => x.ok), rows);
}

// A hand whose heel lands off the table's pieces (on the friend, beside the board: the table's root lets those touches
// through to the park) is still a palm: the first finger on a card, square, column, picture or stone makes no move (the
// second review of #193: the palm filter only heard the table's own pieces).
{
  const rows = [];
  for (const seed of seeds()) for (const [id, K] of Object.entries(GAMES)) {
    const H = await lab(seed), r = { seed, id };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until } = H, T = G.table;
    K.before?.();
    T.palmUntil = 0; T.downs = [];
    T.start(id);
    const ready = () => T.kind === id && T.turn === 0 && !T.busy && (K.ready?.(T) ?? true);
    if (!until(ready, 30)) { rows.push({ ...r, stuck: true }); continue; }
    const m0 = K.moves(T), el = K.things(T)[0], off = H.win.document.body;
    ev(H, 'pointerdown', el, 81); H.clock.t += 20; ev(H, 'pointerdown', off, 82);
    H.step(0.1);
    ev(H, 'pointerup', el, 81); ev(H, 'pointerup', off, 82);
    H.step(0.6);
    r.moves = K.moves(T) - m0;
    rows.push(r);
  }
  check('the games table: a hand whose heel lands off the table\'s pieces (beside the board, on the friend) is a palm too: no move in any game',
    rows.length === seeds().length * Object.keys(GAMES).length && rows.every((x) => !x.missing && !x.stuck && x.moves === 0), rows);
}

// two fingers of one hand that landed 20 ms apart, their handlers run 200 ms apart (a long frame on a slow tablet between
// them): still a palm, by the events' own times (#210: by the handlers' times the first finger made its move)
{
  const rows = [];
  for (const seed of seeds()) for (const [id, K] of Object.entries(GAMES)) {
    const H = await lab(seed), r = { seed, id };
    if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
    const { G, until } = H, T = G.table;
    K.before?.();
    T.palmUntil = 0; T.downs = [];
    T.start(id);
    const ready = () => T.kind === id && T.turn === 0 && !T.busy && (K.ready?.(T) ?? true);
    if (!until(ready, 30)) { rows.push({ ...r, stuck: true }); continue; }
    const m0 = K.moves(T), [a, b = a] = K.things(T);
    const mk = (el, pid) => new H.win.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: pid, isPrimary: pid === 81, pointerType: 'touch', button: 0, buttons: 1, ...at(el) });
    // (the first finger heard; a long frame starts 5 ms later (its move is not due yet: GRACE) and takes 200 ms; the second
    // finger lands 20 ms after the first, during it, and is heard when it is over)
    const e1 = mk(a, 81); a.dispatchEvent(e1); H.clock.t += 5; G.step(0); H.clock.t += 15;
    const e2 = mk(b, 82); H.clock.t += 185; (b.isConnected ? b : H.win.document.body).dispatchEvent(e2);
    r.gap = Math.round(e2.timeStamp - e1.timeStamp);
    H.step(0.1);
    ev(H, 'pointerup', a, 81); ev(H, 'pointerup', b, 82);
    H.step(0.6);
    r.moves = K.moves(T) - m0;
    rows.push(r);
  }
  check('the games table: two fingers of a hand that landed 20 ms apart but were heard 200 ms apart (a long frame between them) are a palm by their own times: no move in any game',
    rows.length === seeds().length * Object.keys(GAMES).length && rows.every((x) => !x.missing && !x.stuck && x.gap === 20 && x.moves === 0), rows);
}
