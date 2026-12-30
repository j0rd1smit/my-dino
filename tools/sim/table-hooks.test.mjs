// The table's hooks into memory and tic-tac-toe (#181 moved both out of scenes/table.js into plugins, games/memory.js and
// games/ttt.js, reached through optional hooks: `plugin.glance?.(T)`, `plugin.hisTurn?.(T)`, `P.endT`, `P.end`, and the
// table handed to `endGame` for the skill a game was played at). A hook renamed or dropped on either side turns its
// behaviour off without an error, and a review showed each one survived every other node test. Each check here watches
// one of them from the outside, as a child or a parent at the table would notice it:
// - its turn, in both games: before its move it glances at the board (its head turns to the board once, then again to
//   the card or square it takes);
// - memory's end: his pairs are counted out loud, one number each, and the end waits for the whole count (15 pairs: the
//   count runs past the 7 s its sad needs) before the menu comes;
// - memory, a close finish (two pairs left, the score within one, its miss showed him nothing new): his turn starts and
//   the friend is eager; his move ends it;
// - memory: his level decides the deal (its rung's pairs), and the table hands the game to endGame (the rung it was
//   played at and his blunders): the same win climbs a rung more when it was clean (no blunder), so the next game deals
//   more cards.
// One lab park per seed; the games one after another at its table.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const TB = await import('../../src/dino/ttt-bot.js');
const MB = await import('../../src/dino/memory-bot.js');
const LD = await import('../../src/dino/ladder.js');
const finishing = (b, who) => TB.wins(b, who)[0]?.i ?? -1;
const { t } = await import('../../src/engine/i18n.js');

/** A lab park at the games table, the T. rex seated (the browser's labPage); tap(el): a finger down and up on an element. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, win, clock, step } = H;
  // (node draws no pictures: one blank picture per call, kept per game; nothing a check reads)
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const ev = (type, el, id = 7) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const tap = (el, id = 7) => { if (!el) return false; ev('pointerdown', el, id); clock.t += 80; ev('pointerup', el, id); return true; };
  const ok = G.openTable(G.actors.find((a) => a.data.id === 1), 'park');
  if (ok) await H.untilAsync(() => G.table.state.all.length > 2, 10);
  if (ok) G.table.palmUntil = 0;
  // everything said out loud (the pair's name, the count at the end), with its game time
  const said = [], say = G.speech.say.bind(G.speech);
  G.speech.say = (text, o) => { said.push({ text, t: G.time }); return say(text, o); };
  return { ...H, ev, tap, said, T: ok ? G.table : null };
}

/** His record for a game before it starts (the rest a fresh one): his level (lv, step), who starts. */
const setRec = (L, k, { lv = 0, step = 2 } = {}) => { const m = LD.fresh(); m.lo = { ...m.lo, lv, step }; L.G.save.games[k] = { ...m, childFirst: true }; };
/** He taps a game's picture at the menu; true once that game is on. */
function open(L, k) {
  const { T, tap, step, until } = L;
  until(() => T.state.phase === 'menu', 30);
  step(0.5); T.palmUntil = 0;
  tap(T.menu.querySelector(`.ggame[data-game="${k}"]`));
  step(0.3); // (the finger that started it is long gone: two landing together would be a palm)
  return T.state.kind === k;
}
/** The cards still on the board: [face, index]. */
const down = (T) => T.g.faces.map((f, i) => [f, i]).filter(([, i]) => !T.g.gone[i]);
/** His two cards: the first pair left, or a miss (the first card left and one that differs). */
function cards(L, pair) {
  const { T, tap, until } = L, left = down(T);
  const [f, a] = left[0], b = (pair ? left.find(([g, j]) => g === f && j !== a) : left.find(([g]) => g !== f))?.[1];
  if (b == null) return false;
  tap(T.g.cards[a]); tap(T.g.cards[b]);
  until(() => T.state.phase !== 'memory' || T.state.busy, 5);
  return true;
}

/**
 * Where the friend looks during its turns: every new look at the board (a lookTarget that is not him, the camera), from
 * the moment its turn starts to the moment its first piece shows (memory: a card turned up; tic-tac-toe: its footprint
 * on a square). piece(): its pieces shown so far; free(): the cards or squares it could take. frame() is called every frame
 * (in the waits' conditions).
 */
function looks(L, piece, free) {
  const { G, T } = L, A = T.actor, cam = G.camera.position, W = { turns: [] };
  let prev = T.turn, last = A.lookTarget, cur = null;
  W.frame = () => {
    const tgt = A.lookTarget;
    if (tgt !== last) { last = tgt; if (cur && tgt && tgt !== cam) cur.looks.push(+(G.time - cur.t0).toFixed(2)); }
    if (T.kind && T.turn === 1 && prev !== 1 && T.root.dataset.phase !== 'end') cur = { t0: G.time, free: free(), n0: piece(), looks: [] };
    prev = T.kind ? T.turn : null;
    if (cur && piece() > cur.n0) { W.turns.push({ free: cur.free, looks: cur.looks, move: +(G.time - cur.t0).toFixed(2) }); cur = null; }
  };
  return W;
}
/** A turn of its with a choice glanced first: two looks at the board before its move, the first a moment before the second. */
const glanced = (x) => x.free < 2 || (x.looks.length >= 2 && x.looks[1] - x.looks[0] >= 0.3 && x.looks[1] <= x.move);

const glance = { memory: [], ttt: [] }, count = [], eager = [], eased = [];
for (const seed of seeds()) {
  const L = await lab(seed), { G, T, step, until, tap, said } = L;
  if (!T) { for (const rows of [glance.memory, glance.ttt, count, eager, eased]) rows.push({ seed, missing: 'table' }); continue; }

  // ------------------------------------------------- memory, 15 pairs: he misses twice (its turns), then finds every pair
  {
    const r = { seed };
    setRec(L, 'memory', { lv: MB.MEM_RUNGS.findIndex((R) => R.pairs === 15) });
    r.started = open(L, 'memory');
    r.cards = T.g?.faces.length ?? null; // (15 pairs: the rung that deals them)
    const W = looks(L, () => (T.kind === 'memory' && T.turn === 1 && T.g ? T.board.querySelectorAll('.gcard.up').length : 0), () => down(T).length);
    let misses = 2, tEnd = null, K = null;
    const watch = () => { W.frame(); if (tEnd == null && T.state.phase === 'end') { tEnd = G.time; K = T.g.score[0]; } };
    for (let k = 0; k < 60 && r.started; k++) {
      if (!until(() => { watch(); return T.state.phase !== 'memory' || (T.state.turn === 0 && !T.state.busy); }, 60)) { r.stuck = true; break; }
      if (T.state.phase !== 'memory') break;
      cards(L, misses-- <= 0);
    }
    until(() => { watch(); return T.state.phase === 'menu'; }, 40);
    const tMenu = G.time, counted = said.filter((x) => tEnd != null && x.t >= tEnd && x.t <= tMenu);
    r.K = K; r.end = tEnd == null ? null : +(tMenu - tEnd).toFixed(2);
    r.counted = counted.map((x) => x.text); r.lastCount = counted.length ? +(counted.at(-1).t - tEnd).toFixed(2) : null;
    r.want = Array.from({ length: K ?? 0 }, (_, n) => t('n' + ((n % 10) + 1)));
    // (a long count: past the 7 s its sad needs, so the end's length is the game's own, endT)
    r.ok = r.started && r.cards === 30 && !r.stuck && K >= 10 && r.counted.join() === r.want.join() && r.end - r.lastCount >= 0.5;
    count.push(r);
    glance.memory.push({ seed, turns: W.turns, ok: W.turns.length >= 2 && W.turns.every(glanced) });
  }

  // ------------------------------------------------- tic-tac-toe: he takes his win, else blocks, else the first free square
  {
    setRec(L, 'ttt');
    const started = open(L, 'ttt'), W = looks(L, () => (T.kind === 'ttt' && T.g ? T.board.querySelectorAll('.gcell.it').length : 0), () => T.g.b.filter((v) => v == null).length);
    let stuck = false;
    for (let k = 0; k < 10 && started; k++) {
      if (!until(() => { W.frame(); return T.state.phase !== 'ttt' || (T.state.turn === 0 && !T.state.busy); }, 30)) { stuck = true; break; }
      if (T.state.phase !== 'ttt') break;
      const b = T.g.b, w = finishing(b, 0), x = finishing(b, 1);
      tap(T.g.cells[w >= 0 ? w : x >= 0 ? x : b.findIndex((v) => v == null)]);
      until(() => { W.frame(); return T.state.turn === 1 || T.state.phase !== 'ttt'; }, 5);
    }
    until(() => T.state.phase === 'menu', 30);
    glance.ttt.push({ seed, turns: W.turns, ok: started && !stuck && W.turns.filter((x) => x.free >= 2).length >= 1 && W.turns.every(glanced) });
  }

  // ------------------------------------------------- memory, a close finish: two pairs left, 2–1 to him
  // (the game as it stands two pairs from the end, its mind empty; he misses, so it has just seen one card of each pair
  // left: it takes a pair (its first card one it has not seen, the second its partner, face up in the last turn: the
  // never-rule), no miss, no gulp, no nervous; 2–2, and at the floor (take turns) the turn passes: his turn starts with
  // the last pair, the score within one)
  {
    const r = { seed }, rnd = T.rnd;
    setRec(L, 'memory');
    r.started = open(L, 'memory');
    if (r.started && until(() => T.state.turn === 0 && !T.state.busy, 10)) {
      const g = T.g, keep = [...new Set(g.faces)].slice(0, 2), gone = g.faces.map((f, i) => [f, i]).filter(([f]) => !keep.includes(f));
      const its = [...new Set(gone.map(([f]) => f))][2]; // (two of the three pairs gone are his, one is its)
      for (const [f, i] of gone) { g.gone[i] = true; g.cards[i].classList.add('piled'); (f === its ? T.theirs : T.mine).querySelector('.pile').append(g.cards[i]); }
      g.score = [2, 1]; g.seenAt = g.faces.map(() => -9);
      T.layout();
      const left = down(T).map(([, i]) => i), x = Math.max(...left), y = Math.max(...left.filter((i) => g.faces[i] !== g.faces[x]));
      tap(g.cards[x]); tap(g.cards[y]);
      r.itsTurn = until(() => T.state.turn === 1, 10);
      r.hisTurn = until(() => T.state.turn === 0 && !T.state.busy, 15);
      r.left = down(T).length; r.score = [...g.score]; r.mood = T.state.mood;
      r.gave = T.state.felt.some((f) => f.kind === 'gave');
      cards(L, true); // (his move: the eager mood ends)
      r.after = T.state.mood;
    }
    T.rnd = rnd;
    for (let k = 0; k < 6 && T.state.phase === 'memory'; k++) if (until(() => T.state.phase !== 'memory' || (T.state.turn === 0 && !T.state.busy), 20) && T.state.phase === 'memory') cards(L, true);
    r.ok = r.started && r.itsTurn && r.hisTurn && r.left === 2 && r.score?.join() === '2,2' && !r.gave && r.mood === 'eager' && r.after === null;
    eager.push(r);
  }

  // ------------------------------------------------- memory: his rung deals; the same win climbs more when clean
  // (a record at rung 3, a step of 1 rung: he finds every pair; his blunders as the game counted them, set at its start to
  // one, or to none with one moment for one: a win climbs ½ a rung, a clean win 1½, so the next game deals rung 4's or
  // rung 5's cards. The table hands endGame the game: the rung it was played at, his blunders.)
  {
    const r = { seed };
    for (const [name, his] of [['blunder', { bl: 1, dec: 1 }], ['clean', { bl: 0, dec: 1 }]]) {
      setRec(L, 'memory', { lv: 3, step: 1 });
      const q = { started: open(L, 'memory') };
      q.cards = T.g?.faces.length; q.rung = T.g?.rung;
      if (q.started) T.g.his = { ...his };
      for (let k = 0; k < 10 && q.started; k++) {
        if (!until(() => T.state.phase !== 'memory' || (T.state.turn === 0 && !T.state.busy), 30)) { q.stuck = true; break; }
        if (T.state.phase !== 'memory') break;
        cards(L, true);
      }
      until(() => T.state.phase === 'menu', 30);
      q.last = T.state.last; q.lv = G.save.games.memory.lo.lv;
      q.next = open(L, 'memory') ? T.board.querySelectorAll('.gcard').length : null; // (the next game: how many cards he sees)
      T.showMenu();
      r[name] = q;
    }
    const P = (k) => 2 * MB.MEM_RUNGS[k].pairs;
    r.ok = ['blunder', 'clean'].every((k) => r[k].started && !r[k].stuck && r[k].rung === 3 && r[k].cards === P(3) && r[k].last?.r === 1 && r[k].last.rung === 3)
      && r.blunder.lv === 3.5 && r.blunder.next === P(4) && r.clean.lv === 4.5 && r.clean.next === P(5) && P(5) > P(4);
    eased.push(r);
  }
}
const all = (rows) => rows.length === seeds().length && rows.every((x) => x.ok);
check('games lab · its turn: before its move it glances at the board, then at the card it takes (memory: every turn of its with a choice; the table asks the game\'s glance)', all(glance.memory), glance.memory);
check('games lab · its turn: before its move it glances at the board, then at the square it takes (tic-tac-toe: every turn of its with a choice)', all(glance.ttt), glance.ttt);
check('games lab · memory\'s end: his pairs are counted out loud, one number each (a long count: 10 or more), and the end waits for the whole count before the menu (the game\'s own end and endT)', all(count), count);
check('games lab · memory: a close finish (two pairs left, the score within one) makes the friend eager as his turn starts; his move ends it (the table calls the game\'s hisTurn)', all(eager), eager);
check('games lab · memory: his rung decides the deal; a win with a blunder climbs ½ a rung and a clean one 1½ (the table hands the game to endGame: the rung it was played at, his blunders), so the next game deals that rung\'s cards', all(eased), eased);
