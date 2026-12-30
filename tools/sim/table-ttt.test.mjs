// Tic-tac-toe at the games table in node (#157, the games lab; #184 wave 2, ported from tools/smoke-games.mjs): played
// to the end through the squares and his badge on the page (his mark changes until his first piece is down, then only
// bounces), and its feelings during a game (play test 2: nervous when its move leaves his win open, phew when he misses
// it, sad when he wins). A new lab park per seed and per part.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const TB = await import('../../src/dino/ttt-bot.js');
const finishing = (b, who) => TB.wins(b, who)[0]?.i ?? -1;
const TTT = (await import('../../src/scenes/games/ttt.js')).default; // (tic-tac-toe's own steps, #181: watched below, put back after the game)

/** A lab park at the games table, the T. rex seated (the browser's labPage); tap(el): a finger down and up on an element. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, win, clock, step } = H;
  // (the page's test flags, as main.js applies them, unless the harness did: no shower, no game of their own)
  // (node draws no pictures: a portrait that comes out empty is not kept by the game's icon cache, and the next call builds
  // the dinosaur again, some 40 ms each. Kept here per game: the same blank picture, at once; nothing a check reads)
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
  return { ...H, ev, tap, T: ok ? G.table : null };
}

// ------------------------------------------------------------------- 1. a game to the end; his mark
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, step, until, tap, T } = L, r = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    const badge = () => T.mine.querySelector('.who'), mine = () => T.root.querySelectorAll('.gcell.me').length;
    tap(T.menu.querySelector('.ggame[data-game="ttt"]'));
    r.started = T.state.kind === 'ttt';
    const moves = [], mk = TTT.mark;
    TTT.mark = (T2, i, who) => { moves.push(who); return mk(T2, i, who); };
    for (let k = 0; k < 30; k++) {
      if (!until(() => T.state.phase !== 'ttt' || (T.state.turn === 0 && !T.state.busy), 30)) { r.stuck = T.state; break; }
      if (T.state.phase !== 'ttt') break;
      // he takes his win when he has one, blocks the dinosaur's, else the first free square
      const b = T.g.b, w = finishing(b, 0), x = finishing(b, 1), sq = w >= 0 ? w : x >= 0 ? x : b.findIndex((v) => v == null);
      // his badge before his first piece: the next mark; after it the mark is locked (a tap only bounces the badge)
      if (!r.mark) { tap(badge()); r.mark = { mark: G.save.games.mark, cells: mine() }; }
      tap(T.g.cells[sq]);
      if (!r.locked) { badge().classList.remove('bump'); tap(badge()); r.locked = { mark: G.save.games.mark, bump: badge().classList.contains('bump'), cells: mine() }; }
    }
    // (the board at the end, before the menu clears it: his pieces wear his mark, its pieces its footprints)
    until(() => T.state.phase !== 'ttt', 10);
    r.his = T.g && { ...T.g.his };
    const me = [...T.root.querySelectorAll('.gcell.me')], it = [...T.root.querySelectorAll('.gcell.it')];
    r.pieces = { me: me.length, it: it.length, ok: me.length >= 2 && it.length >= 1 && me.every((c) => c.querySelector('canvas') && !c.querySelector('svg')) && it.every((c) => c.querySelector('svg') && !c.querySelector('canvas')) };
    until(() => T.state.phase === 'menu', 20);
    TTT.mark = mk;
    const s = T.state;
    r.ttt = s.games.ttt; r.last = s.last;
    r.saved = G.save.games.mark; r.badge = !!T.mine.querySelector('.who canvas');
    r.turnAbout = moves.length >= 5 && moves.every((w, i) => i === 0 || w !== moves[i - 1]) && moves[0] === 0;
    T.palmUntil = 0; T._nextMark(); // (at the menu it is free again: his badge there is hidden by CSS, so the call itself)
    r.free = G.save.games.mark;
    rows.push(r);
  }
  check('games lab: tic-tac-toe is played to the end at the floor (his mark, its footprints, turn about); a tap on his badge changes his mark (binoculars first, then an apple, saved) until his first piece is on the board, then it only bounces (free again at the menu); his level moves by the ladder\'s rule (he takes his wins and blocks: no blunder counted)',
    rows.every((r) => r.started && !r.stuck && r.turnAbout && r.pieces.ok && r.ttt && r.ttt.v === 2 && r.ttt.won + r.ttt.lost + r.ttt.tied === 1 && r.last?.game === 'ttt' && r.last.rung === 0 && r.ttt.last === 0
      && r.ttt.lo.lv === (r.last.r > 0 ? (r.his.bl === 0 && r.his.dec >= 1 ? 2 : 1) : 0) && r.his.bl === 0 // (he takes his win and blocks: no blunder) && r.mark?.mark === 'apple' && r.mark.cells === 0
      && r.locked?.mark === 'apple' && r.locked.bump && r.locked.cells >= 1 && r.saved === 'apple' && r.badge && r.free === 'heart'), rows);
}

// ------------------------------------------------------------------- 2. its feelings during a game
// its move leaves his win open → a gulp, a sweat drop and the nervous mood, its eyes darting between that square and him;
// his move ends it (he misses: phew); one reaction a move at most. (He starts; its moves are scripted through the
// plugin's think: 0 → it 8, 1 → it 4, and his win at 2 stays open; 5 → it 3.)
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, step, until, tap, T } = L;
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    G.save.games.ttt = { ...(G.save.games.ttt ?? {}), childFirst: true };
    const n = { seed }, A = T.actor;
    // one reaction a move: a second one asked for in the same move does not play (the first one wins; asked of the table
    // directly, on a board of its own: in a game of tic-tac-toe as it is played no move asks for two)
    T.palmUntil = 0; T.start('ttt');
    n.slot = { first: T.feel('oops'), second: T.feel('giggle'), log: T.state.felt.map((x) => x.kind) };
    T.showMenu(); step(1.5);
    const think = TTT.think, script = [8, 4, 3];
    TTT.think = () => script.shift();
    T.palmUntil = 0; T.start('ttt');
    n.sweat0 = G.fx.sweats ?? 0;
    const hisTurn = () => T.state.phase !== 'ttt' || (T.state.turn === 0 && !T.state.busy);
    for (const i of [0, 1]) { until(hisTurn, 30); tap(T.g.cells[i]); until(() => T.state.turn === 1 || T.state.phase !== 'ttt', 10); }
    until(hisTurn, 30);
    n.board = T.state.lab.board; n.mood = T.state.mood;
    // where it looks, every frame for 2 s: at him (the camera) or away (the square); its gulp, and the sweat drop the gulp
    // flicks off in its first second (the nervous mood drips its own later, from 1.6 s)
    n.look = { dart: 0, him: 0 }; n.gulp = false;
    const t0 = G.time;
    until(() => {
      const t = A.lookTarget; if (t) { if (t === G.camera.position) n.look.him++; else n.look.dart++; }
      if (A.emote && A.emoteName === 'gulp') n.gulp = true;
      if (n.early == null && G.time > t0 + 1) n.early = (G.fx.sweats ?? 0) - n.sweat0;
      return G.time > t0 + 2 && (G.fx.sweats ?? 0) > n.sweat0;
    }, 6);
    n.sweats = (G.fx.sweats ?? 0) - n.sweat0;
    tap(T.g.cells[5]); // (he misses his win)
    n.after = T.state.mood;
    until(() => T.state.turn === 1 || T.state.phase !== 'ttt', 10);
    until(hisTurn, 30);
    n.again = T.state.mood;
    tap(T.g.cells[2]); // (now he takes it)
    until(() => T.state.phase === 'end', 10);
    n.felt = T.state.felt.map((x) => [x.kind, x.move]); n.end = T.actor.emoteName;
    TTT.think = think;
    const slots = T.state.felt.filter((x) => x.kind !== 'eager').map((x) => x.move);
    n.ok = n.slot.first === true && n.slot.second === false && n.slot.log.join() === 'oops'
      && JSON.stringify(n.board) === '[0,0,null,null,1,null,null,null,1]' && n.mood === 'nervous' && n.gulp && n.early >= 1 && n.sweats >= 1 && n.look.dart > 0 && n.look.him > 0 && n.after === null
      && n.again === 'nervous' && T.state.felt.some((x) => x.kind === 'phew') && T.state.felt.filter((x) => x.kind === 'nervous').length === 2 && new Set(slots).size === slots.length && n.end === 'sad';
    rows.push(n);
  }
  check('games lab · tic-tac-toe: its move leaves his win open → nervous (a gulp, a sweat drop, its eyes darting between that square and him); his move ends it (a miss: phew); one reaction a move at most (a second one asked for in a move does not play); his win: sad',
    rows.every((n) => n.ok), rows);
}
