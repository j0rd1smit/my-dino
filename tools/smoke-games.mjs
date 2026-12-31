// Smoke steps for the games table (#157, a LAB: memory and tic-tac-toe with a dinosaur, only in a test slot). Part of the
// full suite (tools/smoke.mjs, section "games"), and it runs alone too:
//   node tools/smoke-games.mjs            (BASE=http://localhost:8243 for another server)
// It opens the "games" scenario (its test slot) and, in a fresh context, the child's own park with a save that lists the
// lab (it must not show there). Every wait is on the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { gameWait, timedCheck, finishRun } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function gamesSteps({ browser, base, check }) {
  // (#184: the rules of the table and its games are in node: tools/sim/table-lab, table-ownpark, memory-play, table-ttt and
  // connect4-play. What stays here is what only a page has: the park's buttons hiding by CSS, the head where the camera
  // draws it, the dressed card's pixels, the sounds, and the layout below.)
  // 2. the scenario: the button in the park, the table, who plays, a game
  const { ctx, tp, state, until, tap, errs } = await labOpen({ browser, base });
  const T = (k) => `game.table.state.${k}`;
  await state(`(game.hud.gamesBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), game.hud.gamesBtn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })), 1)`);
  await until(`game.mode === 'table' && ${T('phase')} === 'menu'`, 10000);
  const pick = await state(`({ faces: document.querySelectorAll('.gface').length, games: document.querySelectorAll('.ggame').length, bar: getComputedStyle(game.hud.bar).visibility, actor: game.table.state.actor })`);
  if (pick.actor !== 1) await tap('.gface[data-id="1"]');
  await until(`${T('actor')} === 1 && game.world.camFocus?.owner === 'table'`, 10000);
  await state('window.__t0 = game.time');
  await until('game.time > __t0 + 2', 10000); // (it turns to face him first)
  const seated = await state(`(() => { const a = game.actors.find((x) => x.data.id === 1), v = a.model.boneWorld('head', a.pos.clone()).project(game.camera); return { games: document.querySelectorAll('.ggame').length, frozen: a.frozen, x: +v.x.toFixed(2), y: +v.y.toFixed(2) }; })()`);
  check('games lab: the button beside the binoculars opens the table (the park\'s buttons go) with somebody seated at once and the two games; the faces swap who plays (its head in its own column on the left, where the framing can put it: a broken camera puts it elsewhere; the room it keeps for a hop, a droop and a turn is checked in node: table-frame.test.mjs; the table fills the rest)',
    pick.faces === 3 && pick.games >= 2 && pick.actor != null && pick.bar === 'hidden' && seated.games >= pick.games && seated.frozen && seated.x < -0.25 && seated.x > -0.95 && seated.y > -0.3 && seated.y < 0.45, JSON.stringify({ pick, seated }));

  // his dinosaur's card wears what he gave it; a kind he has not hatched is plain (owner, 28 Dec 2026): the drawn cards
  await state(`(game.table.showMenu(), 1)`);
  const dressed = await state(`(() => { const T = game.table, a = T.actor; a.data.outfit = { ...(a.data.outfit ?? {}), hat: 'party' }; T.palmUntil = 0; T.start('memory');
    const k = T.g.cardPics.findIndex((p) => p[0] === a.data.sp), j = T.g.cardPics.findIndex((p) => !game.save.dinos.some((d) => d.sp === p[0]));
    const card = (f) => document.querySelector('.gcard[data-i="' + T.g.faces.indexOf(f) + '"] .front canvas').toDataURL();
    const plain = (p) => { const c = game.icons.dino(p[0], p[1], p[2]), d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d.toDataURL(); };
    return { mine: k >= 0 && card(k) !== plain(T.g.cardPics[k]), wear: T.g.cardPics[k]?.[3]?.hat ?? null, other: j < 0 || (card(j) === plain(T.g.cardPics[j]) && !T.g.cardPics[j][3]) }; })()`);
  check('games lab · memory: his own dinosaur\'s card wears its outfit (a party hat); a kind he has not hatched yet is plain (the drawn cards)', dressed.mine && dressed.wear === 'party' && dressed.other, JSON.stringify(dressed));
  // the pieces for wave 2 (copy the song, hide and seek): the new sounds and voices play in a page without an error (the
  // emotes themselves: node)
  await state(`game.hud.xPress()`);
  await until(`game.mode === 'play'`, 10000);
  await state(`(game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
  await until(`game.mode === 'table' && ${T('phase')} === 'menu'`, 10000);
  for (const k of ['headshake', 'listen', 'groove']) {
    await state(`(() => { const A = game.table.actor; A.play(${JSON.stringify(k)}, true); game.audio.sfx('wahwah'); game.audio.sfx('ready'); for (const v of ['hmm', 'gulp', 'sigh']) A.say(v); })()`);
    await state(`game.time`).then((t) => until(`game.time > ${t} + 0.6`, 5000));
  }
  check('games lab: the sounds for wave 2 play in a page (the wah-wah, ding-ding, hmm, gulp and sigh) without an error', !errs.length, JSON.stringify({ page: errs }));
  await ctx.close();
  await tableUxSteps({ browser, base, check });
  // the lab's own games (src/scenes/games/): each has its steps in tools/smoke-games-<id>.mjs
  const src = readFileSync(new URL('../src/scenes/games/index.js', import.meta.url), 'utf8');
  const ids = [...src.match(/const GAMES = \[([^\]]*)\]/)[1].matchAll(/([A-Za-z0-9_]+)/g)].map((m) => src.match(new RegExp(`import ${m[1]} from '\\./([a-z0-9]+)\\.js'`))?.[1] ?? m[1]);
  for (const id of ids.filter((x) => !process.env.GAME || process.env.GAME === x)) {
    const f = new URL(`./smoke-games-${id}.mjs`, import.meta.url);
    if (!existsSync(f)) { check(`games lab: ${id} has its smoke steps (tools/smoke-games-${id}.mjs)`, false); continue; }
    await (await import(f.href)).steps({ browser, base, check, labPage });
  }
}

/**
 * The table for games he plays alone, the menu grid and the faces strip (play test 2: notes/games/pt2/table-ux.md), on a
 * phone and on a tablet.
 */
async function tableUxSteps({ browser, base, check }) {
  // (a page-free look at a box: [left, top, right, bottom] or null when it does not show)
  const BOX = `((e) => { if (!e || !e.isConnected) return null; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.closest('[hidden]')) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null; })`;
  for (const [w, h, dev] of [[844, 390, 'phone'], [1180, 820, 'tablet']]) {
    const { ctx, tp, state, until, tap, errs } = await labPage({ browser, base, w, h });
    // the menu: a grid of big pictures in a fixed order (the games against it first, the park's last), no scroll, one glow
    await state(`(game.table.showMenu('memory'), 1)`);
    const menu = await state(`(() => { const box = ${BOX}, T = game.table, g = [...document.querySelectorAll('.ggame')].map((b) => ({ id: b.dataset.game, b: box(b) })), m = document.querySelector('.gmenu'), x = box(game.hud.xBtn), f = [...document.querySelectorAll('.gface')].map(box).filter(Boolean);
      const P = (id) => T.state.kinds[id];
      return { n: g.length, all: T.state.all, kinds: T.state.all.map(P), min: Math.min(...g.map((e) => Math.min(e.b[2] - e.b[0], e.b[3] - e.b[1]))), out: g.filter((e) => e.b[0] < 0 || e.b[1] < 0 || e.b[3] > innerHeight + 1 || e.b[2] > (x ? x[0] : innerWidth)).map((e) => e.id),
        onFaces: g.filter((e) => f.some((q) => q[0] < e.b[2] && q[2] > e.b[0] && q[1] < e.b[3] && q[3] > e.b[1])).map((e) => e.id), scroll: m.scrollHeight > m.clientHeight + 1 || document.scrollingElement.scrollTop > 0,
        glow: document.querySelectorAll('.ggame.again').length, curYellow: /255, 213, 61/.test(getComputedStyle(document.querySelector('.gface.cur')).boxShadow), faces: f.length, facesRight: Math.max(...f.map((q) => q[2])), col: innerWidth * T._box().x1 }; })()`);
    const order = menu.kinds.every((k, i) => i === 0 || k >= menu.kinds[i - 1]);
    check(`games lab · the table (${dev}): the menu is a grid of big pictures (each ≥ 72 px), the games against it first and the park's last, no scroll, nothing under the ✕ or the faces, one glow only (the again game)`,
      menu.n === menu.all.length && menu.n >= 8 && menu.min >= 72 && !menu.out.length && !menu.onFaces.length && !menu.scroll && order && menu.kinds[0] === 0 && menu.glow === 1 && !menu.curYellow && !errs.length, JSON.stringify({ ...menu, page: errs }));
    // the faces: a small strip at the bottom of the friend's own column; a tap swaps who stands there; gone during a game
    const sw = await state(`(() => { const b = document.querySelector('.gface:not(.cur)'); return b ? +b.dataset.id : null; })()`);
    await tap(`.gface[data-id="${sw}"]`);
    await until(`game.table.state.actor === ${sw}`, 10000);
    check(`games lab · the table (${dev}): the faces sit in a strip at the bottom of the friend's own column (no choosing step); a tap on one swaps the friend`,
      menu.faces === 3 && menu.facesRight <= menu.col + 1 && sw != null, JSON.stringify({ faces: menu.faces, right: menu.facesRight, col: menu.col, sw }));
    // a game he plays alone: no badges, no piles; the board takes the table, the friend's column narrower (the camera follows)
    const solo = menu.all.find((id) => menu.kinds[menu.all.indexOf(id)] === 1 && id !== 'jigsaw') ?? menu.all.find((id) => menu.kinds[menu.all.indexOf(id)] === 1);
    const lay = async (k) => { await state(`(game.table.showMenu(), game.table.palmUntil = 0, game.table.start(${JSON.stringify(k)}), 1)`); await until(`game.table.state.kind === ${JSON.stringify(k)}`, 10000);
      await state('window.__t0 = game.time'); await until('game.time > __t0 + 1.5', 10000);
      return state(`(() => { const box = ${BOX}, T = game.table, a = T.actor, v = a.model.boneWorld('head', a.pos.clone()).project(game.camera);
        return { board: box(T.board), it: box(T.theirs), me: box(T.mine), full: box(game.hud.fullBtn), piles: [...document.querySelectorAll('.gside .pile')].filter((p) => box(p)).length, x: box(game.hud.xBtn), col: T._box().x1, head: +v.x.toFixed(2), faces: !!box(document.querySelector('.gfaces')) }; })()`); };
    const two = await lay('ttt'), one = await lay(solo);
    const wider = one.board && two.board && (one.board[2] - one.board[0]) > (two.board[2] - two.board[0]) * 1.3;
    check(`games lab · the table (${dev}): a game he plays alone (${solo}) shows no badges and no piles; its board is wider than a two-player game's and runs from the friend's narrower column to the ✕; the camera keeps the friend in its column`,
      !one.it && !one.me && !one.piles && two.it && two.me && wider && one.board[0] < w * one.col + 40 && one.board[2] <= one.x[0] && one.col < two.col && one.head < 2 * one.col - 1 && one.head > -0.98 && !one.faces && !errs.length, JSON.stringify({ two, one, page: errs }));
    // the full-screen button: under the ✕, at the menu and in both kinds of game, clear of the board and of his badge
    const fs = await state(`(() => { const box = ${BOX}; return { x: box(game.hud.xBtn), full: box(game.hud.fullBtn), op: +getComputedStyle(game.hud.fullBtn).opacity }; })()`);
    const under = (f, x) => f && x && f[1] >= x[3] - 1 && Math.abs((f[0] + f[2]) / 2 - (x[0] + x[2]) / 2) < 4 && f[3] - f[1] >= 40;
    check(`games lab · the table (${dev}): the full-screen button shows under the ✕ (as in the park: a tap enters, a hold leaves), clear of the board (alone) and of his badge (against it)`,
      under(fs.full, fs.x) && fs.op > 0.5 && one.board[2] <= fs.full[0] && two.me[1] >= fs.full[3] && JSON.stringify(two.full) === JSON.stringify(fs.full), JSON.stringify({ fs, one: one.board, me: two.me }));
    // the together end: confetti from the board and the friend, no badge lights up
    await state(`(game.table.finish(), 1)`);
    const end = await state(`({ phase: game.table.state.phase, won: document.querySelectorAll('.gside.won').length, conf: document.querySelectorAll('.gconf').length })`);
    check(`games lab · the table (${dev}): the end of a game alone is a party from the board and the friend (confetti), no badge glows as if somebody won`, end.phase === 'end' && end.won === 0 && end.conf >= 40, JSON.stringify(end));
    await until(`game.table.state.phase === 'menu'`, 20000);
    const back = await state(`(() => { const T = game.table, a = T.actor, v = a.model.boneWorld('head', a.pos.clone()).project(game.camera); return { col: T._box().x1, head: +v.x.toFixed(2) }; })()`);
    check(`games lab · the table (${dev}): back at the menu the friend's column is wide again`, back.col === two.col && back.head > -0.95 && back.head < 2 * back.col - 1, JSON.stringify(back));
    // memory's turns, seen (owner, 31 Dec 2026; what happens when: node, memory-turns.test): the rule big on the board as the
    // game starts; whose turn it is (the other badge smaller and faded); his pair at rung 2: the again sign over his badge,
    // on the screen; his miss: the ring flies and stops on its badge, now the bright one
    {
      await state(`(() => { const S = game.save; S.games.memory = { v: 2, lo: { lv: 2, step: 1, dir: 0, wins: 0 }, won: 3, lost: 1, tied: 0, left: 0, childFirst: true }; const T = game.table; T.lastRule = null; T.showMenu(); T.palmUntil = 0; T.start('memory'); window.__t0 = game.time; return 1; })()`);
      await until(`game.time > __t0 + 0.8 && game.table.turn === 0 && !game.table.busy`, 10000);
      // (CSS moves only when the page draws a frame, notes/learnings.md: the badges' fade and the ring's flight finished by
      // hand, a sign set to the middle of its time, where it stands at full size)
      const AT = `((e, f) => { if (e) for (const a of e.getAnimations()) if (f == null) a.finish(); else a.currentTime = a.effect.getTiming().duration * f; return e; })`;
      const WHO = `((T, k) => { const e = ${AT}(T[k].querySelector('.who')), r = e.getBoundingClientRect(); return { c: [r.left + r.width / 2, r.top + r.height / 2], w: r.width, op: +getComputedStyle(e).opacity }; })`;
      const start = await state(`(() => { const box = ${BOX}, T = game.table, who = ${WHO}; return { rule: box(${AT}(document.querySelector('.grule'), 0.5)), k: document.querySelector('.grule')?.dataset.k ?? null, board: box(T.board), me: who(T, 'mine'), it: who(T, 'theirs') }; })()`);
      const [a, b] = await state(`(() => { const g = game.table.g, L = g.faces.map((f, i) => [f, i]); const [f, a] = L[0]; return [a, L.find(([x, j]) => x === f && j !== a)[1]]; })()`);
      await tap(`.gcard[data-i="${a}"]`); await tap(`.gcard[data-i="${b}"]`);
      await until(`!!document.querySelector('.gsign') && !game.table.busy`, 10000);
      const again = await state(`(() => { const box = ${BOX}, T = game.table, who = ${WHO}, s = box(${AT}(document.querySelector('.gsign'), 0.5)); return { s, k: document.querySelector('.gsign')?.dataset.k ?? null, me: who(T, 'mine') }; })()`);
      // his go again misses: the turn passes, the ring flies to its badge
      const miss = await state(`(() => { const g = game.table.g, L = g.faces.map((f, i) => i).filter((i) => !g.gone[i]); return [L[0], L.find((j) => g.faces[j] !== g.faces[L[0]])]; })()`);
      await tap(`.gcard[data-i="${miss[0]}"]`); await tap(`.gcard[data-i="${miss[1]}"]`);
      await until(`!!document.querySelector('.gfly') && game.table.turn === 1`, 10000);
      const flew = await state(`(() => { const T = game.table, who = ${WHO}, f = ${AT}(document.querySelector('.gfly')).getBoundingClientRect(); return { f: [f.left + f.width / 2, f.top + f.height / 2], fw: f.width, me: who(T, 'mine'), it: who(T, 'theirs') }; })()`);
      const near = (p, q, px = 4) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= px, inScreen = (r) => r && r[0] >= 0 && r[1] >= 0 && r[2] <= w && r[3] <= h;
      const sc = again.s && [(again.s[0] + again.s[2]) / 2, (again.s[1] + again.s[3]) / 2];
      check(`games lab · memory's turns (${dev}): the rule sign big in the board as the game starts; the other's badge smaller and faded; his pair at rung 2: the again sign over his badge, on the screen; his miss: the ring flies to its badge, which is the bright one now`,
        start.k === 'again' && start.rule && start.board && start.rule[0] >= start.board[0] && start.rule[2] <= start.board[2] && start.rule[2] - start.rule[0] >= 90
          && start.it.op < 0.6 && start.it.w < start.me.w * 0.9 && start.me.op > 0.95
          && again.k === 'again' && inScreen(again.s) && near(sc, again.me.c) && again.s[2] - again.s[0] >= again.me.w * 0.85
          && near(flew.f, flew.it.c) && flew.it.op > 0.95 && flew.me.op < 0.6 && !errs.length,
        JSON.stringify({ start, again, flew, page: errs }));
      await state(`(game.table.showMenu(), 1)`);
    }
    // a game's prize (#217): at the end of a game its box lands on the board, on top and in full, clear of the ✕; a real tap
    // opens it, its picture shows, and the friend wears it (when it comes and what cuts it short: node, game-prize.test)
    {
      const K = JSON.stringify(solo);
      await state(`(game.table.showMenu(), game.table.palmUntil = 0, game.table.start(${K}), 1)`);
      await until(`game.table.state.kind === ${K}`, 10000);
      await state(`(() => { const S = game.save; S.games.well = { memory: 9 }; S.unlocked = S.unlocked.filter((x) => x !== 'starmedal'); game.table.prized = null;
        // (memory's tenth decided, then this game's end shows it: the end's own count, if it counts, hands it on)
        const pre = game.wonGame('memory'), own = game.wonGame; game.wonGame = () => pre; game.table.prize = pre; game.table.finish(); game.wonGame = own; window.__t0 = game.time; return 1; })()`);
      await until(`game.time > __t0 + 1.5 && !!document.querySelector('.prizebox')`, 10000);
      const box = await state(`(() => { const box = ${BOX}, e = document.querySelector('.prizebox'), b = box(e), B = box(game.table.board), x = box(game.hud.xBtn), svg = box(e.querySelector('svg'));
        const top = document.elementFromPoint((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); return { b, B, x, svg, step: game.prizeBox.state?.step, onTop: !!top?.closest('.prizebox'), phase: game.table.state.phase }; })()`);
      const [cx, cy] = [(box.b[0] + box.b[2]) / 2, (box.b[1] + box.b[3]) / 2];
      await tp.mouse.click(cx, cy);
      const open = await state(`({ step: game.prizeBox.state?.step, t: +(game.time - __t0).toFixed(1), pic: (() => { const c = document.querySelector('.prizebox .ppic canvas'); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n / (d.length / 4); })() })`);
      await state('window.__t1 = game.time'); await until('game.time > __t1 + 2.4', 10000);
      const worn = await state(`(() => { const a = game.table.actor; return { neck: a.data.outfit.neck, parts: a.model.attachments.length, box: !!document.querySelector('.prizebox'), state: game.prizeBox.state }; })()`);
      await until(`game.table.state.phase === 'menu'`, 20000);
      const size = box.b ? Math.min(box.b[2] - box.b[0], box.b[3] - box.b[1]) : 0;
      check(`games lab · the table (${dev}): a game's prize comes in a box that lands on the board (≥ 96 px, in full, on top, clear of the ✕) at the game's end; a real tap opens it, its picture shows, and the friend wears it (the star medal); then the menu`,
        box.step === 'box' && box.phase === 'end' && size >= 96 && box.b[0] >= box.B[0] - 1 && box.b[2] <= box.B[2] + 1 && box.b[1] >= 0 && box.b[3] <= h && (!box.x || box.b[2] <= box.x[0] || box.b[3] <= box.x[1]) && box.svg && box.onTop
          && open.step === 'open' && open.t < 1.2 + 4 && open.pic > 0.05 && worn.neck === 'starmedal' && worn.parts > 0 && !worn.box && !worn.state && !errs.length, JSON.stringify({ box, size, open, worn, page: errs }));
    }
    if (dev === 'tablet') { // a game alone's row of rings: at the top of the board, the board below it (its rules: node, table-lab)
      const K = JSON.stringify(solo);
      await state(`(game.table.showMenu(), game.table.palmUntil = 0, game.table.start(${K}), 1)`);
      await until(`game.table.state.kind === ${K} && game.table.state.turn === 0 && !game.table.state.busy`, 10000);
      // (b0: the board before; a game that draws the row itself from its start, like who is it, has its board below it already)
      const p0 = await state(`(() => { const T = game.table; const b0 = T.board.getBoundingClientRect().top; T.right(); T.wrong(); T.progress(1, 3);
        const box = ${BOX}, rings = [...document.querySelectorAll('.gprog > i')]; return { rings: rings.length, on: rings.filter((r) => r.classList.contains('on')).length, row: box(document.querySelector('.gprog')), b0: Math.round(b0), b1: Math.round(T.board.getBoundingClientRect().top) }; })()`);
      check('games lab · the table: a game alone shows its progress as one shared row of rings at the top of the board, the board below it',
        p0.rings === 3 && p0.on === 1 && p0.row && p0.b1 >= p0.row[3] && (p0.b1 > p0.b0 || p0.b0 >= p0.row[3]) && !errs.length, JSON.stringify({ p0, page: errs }));
    }
    if (dev === 'phone') { // hide and seek in the park: the same button under the ✕; no hider lies under either
      await state(`(game.table.palmUntil = 0, game.table.start('hide'), 1)`);
      await until(`game.mode === 'hide' && game.parkGame?.phase === 'seek'`, 40000);
      const hs = await state(`(async () => { const box = ${BOX}, P = game.parkGame, f = box(game.hud.fullBtn), x = box(game.hud.xBtn), THREE = await import('./src/three.js'), r = game.canvas.getBoundingClientRect();
        const on = (a, q) => { const B = new THREE.Box3().setFromObject(a.model.group), m = 8; let hit = false; // (any corner of its box on the screen inside the button, with a margin)
          const pts = []; for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).project(game.camera); pts.push([r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]); }
          const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
          hit = q && x1 > q[0] - m && x0 < q[2] + m && y1 > q[1] - m && y0 < q[3] + m; return hit; };
        const HS = await import('./src/scenes/games/hide-spots.js'), V3 = THREE.Vector3; // (why each one counts as covered, if one does: #233, seen once)
        const why = (a) => { const b = HS.bodyBox(a.model.group), st = HS.stripRect(game); let mx = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < 8; i++) { const v = HS.ndc(game, i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); mx += v.x; if (v.z < 1) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } }
          const head = a.model.boneWorld('head', new V3()).project(game.camera), m = HS.measure(game, a.model.group, 128, null, st), all = HS.measure(game, a.model.group);
          return { box: [x0, y0, x1, y1].map((q) => +q.toFixed(2)), mx: +(mx / 8).toFixed(2), st: st && [st.x0, st.y0, st.x1].map((q) => +q.toFixed(2)), headInStrip: HS.inStrip(st, head), stripVis: m.vis, stripMasked: m.masked, f: +(all.vis / Math.max(1, all.total)).toFixed(2), px: all.vis }; };
        return { x, full: f, op: +getComputedStyle(game.hud.fullBtn).opacity, hiders: P.hiders.map((h) => ({ id: h.a.data.id, underFull: on(h.a, f), underX: on(h.a, x), covered: HS.covered(game, h.a), spot: h.spot?.kind, src: h.spot?.src, placeF: h.place?.f, plain: h.place?.plain, pos: [+h.a.pos.x.toFixed(1), +h.a.pos.z.toFixed(1)], why: why(h.a) })), covered: P.state().hiders.some((h) => h.covered) }; })()`);
      check('games lab · hide and seek: the full-screen button shows under the ✕ in the park too, and no hider lies under the ✕ or the button',
        under(hs.full, hs.x) && hs.op > 0.5 && hs.hiders.length >= 2 && hs.hiders.every((h) => !h.underFull && !h.underX) && !hs.covered && !errs.length, JSON.stringify({ ...hs, page: errs }));
    }
    await ctx.close();
  }
}

/**
 * A calm page in the lab's test slot (the "games" scenario), still in the park: { ctx, tp, state, until, tap, errs }.
 * tap(selector) puts a finger on the element's middle (down and up). gamesSteps opens the table from here by its button.
 */
export async function labOpen({ browser, base, w = 1000, h = 640 }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const tap = (sel) => state(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false;
    const r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); return true; })()`);
  await tp.goto(base + '/?try=games&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.mode === "play" && game.actors.length === 3');
  await state(`(game._checkMeter = () => {}, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.together && (game.together.off = true), game.learning && (game.learning.nextAt = 1e9), 1)`);
  return { ctx, tp, state, until, tap, errs };
}

/**
 * A page at the games table in the lab's test slot (the friend with id 1 seated: the scenario's T. rex), with a game
 * started when one is named: labOpen's { ctx, tp, state, until, tap, errs }.
 */
export async function labPage({ browser, base, game = null, w = 1000, h = 640, before = null }) {
  const P = await labOpen({ browser, base, w, h }), { state, until } = P;
  await state(`(game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
  await until(`game.mode === 'table' && game.table.state.phase === 'menu' && game.table.state.actor === 1`, 20000);
  await until(`game.table.state.all.length > 2`, 20000); // (the lab's own games load when the table first opens)
  if (game) { await until(`game.table.state.all.includes(${JSON.stringify(game)})`, 10000); if (before) await state(before); await state(`(game.table.palmUntil = 0, game.table.start(${JSON.stringify(game)}), 1)`); }
  return P;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const base = process.env.BASE || 'http://localhost:8123';
  let failed = false;
  const check = timedCheck((name, ok, extra, s) => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra} [${s.toFixed(1)} s]`); if (!ok) failed = true; });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const T0 = Date.now();
  await gamesSteps({ browser, base, check });
  console.log(`games: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await finishRun('games');
  await browser.close();
  process.exit(failed ? 1 : 0);
}
