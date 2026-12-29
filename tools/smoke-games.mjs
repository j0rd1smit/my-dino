// Smoke steps for the games table (#157, a LAB: memory and tic-tac-toe with a dinosaur, only in a test slot). Part of the
// full suite (tools/smoke.mjs, section "games"), and it runs alone too:
//   node tools/smoke-games.mjs            (BASE=http://localhost:8243 for another server)
// It opens the "games" scenario (its test slot) and, in a fresh context, the child's own park with a save that lists the
// lab (it must not show there). Every wait is on the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gameWait, timedOut, timedCheck, finishRun } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function gamesSteps({ browser, base, check }) {
  // 0. the shared level rule of the games he plays alone (dino/skill.js), page-free: its unit checks and simulated children
  const sim = spawnSync(process.execPath, [fileURLToPath(new URL('./skill-sim.mjs', import.meta.url))], { encoding: 'utf8' });
  check('games lab: the shared level rule (dino/skill.js) passes its unit checks and finds every simulated child\'s level; a random tapper stays at the bottom without stars (tools/skill-sim.mjs)',
    sim.status === 0, (sim.stdout + sim.stderr).split('\n').filter((l) => /FAIL|Error/.test(l)).join(' | '));
  // 1. the child's own park (no slot), with a save that lists the lab: nothing of it shows
  const own = await browser.newContext({ viewport: { width: 1000, height: 640 } });
  const op = await own.newPage();
  const save = { v: 7, area: 'valley', intro: 9, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'].map((k) => [k, true])),
    unlocked: ['look'], stars: 0, rewards: 3, wishes: 12, playT: 900, settings: { ouch: false, poop: false }, labs: ['games'],
    dinos: [{ id: 1, sp: 'trex', seed: 4, xp: 130, area: 'valley' }] };
  await op.addInitScript((s) => { if (!localStorage.getItem('my-dino-save-v1')) localStorage.setItem('my-dino-save-v1', s); }, JSON.stringify(save));
  await op.goto(base + '/?autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&labs=games', { waitUntil: 'load' });
  await gameWait(op, 'window.game && game.started && game.mode === "play" && game.actors.length === 1', 60000, 100);
  const real = await op.evaluate(`(() => { game.openVisit(game.actors[0]); game.hud.openPocket('play'); const ids = [...game.hud.pocket.querySelectorAll('.item')].map((b) => b.dataset.id);
    return { lab: game.labOn('games'), btn: !game.hud.gamesBtn.hidden, pocket: ids.includes('games'), open: game.openTable(null, 'park'), kept: JSON.stringify(game.save.labs) }; })()`);
  check('games lab: the child\'s own park never shows it (no button, nothing in the pocket, it does not open), even with a save and an address that ask for it; the save keeps the field',
    !real.lab && !real.btn && !real.pocket && !real.open && real.kept === '["games"]', JSON.stringify(real));
  await own.close();

  // 2. the scenario: the button in the park, the table, who plays, a game
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const tap = (sel) => state(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 })); return true; })()`);
  await tp.goto(base + '/?try=games&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.mode === "play" && game.actors.length === 3');
  await state(`(game._checkMeter = () => {}, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.together && (game.together.off = true), game.learning && (game.learning.nextAt = 1e9), 1)`);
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

  // memory: his first turn misses (two different cards), then the dinosaur plays; after that he finds every pair he can
  await tap('.ggame[data-game="memory"]');
  await until(`${T('kind')} === 'memory' && ${T('turn')} === 0 && !${T('busy')}`, 10000);
  const mem = { dino: 0, taps: 0, stars: await state('game.save.stars') };
  await state(`(() => { const T = game.table, f = T._dinoCards.bind(T); window.__dino = 0; T._dinoCards = () => { window.__dino++; f(); }; })()`);
  const deal = await state(`game.table.state`);
  const miss = [0, deal.faces.findIndex((f) => f !== deal.faces[0])];
  // (a finger resting on the table, put down a moment before, blocks nothing: UX review 27 Dec 2026)
  await state(`document.querySelector('.gboard').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 31 }))`);
  await tp.waitForTimeout(250);
  for (const i of miss) { await tap(`.gcard[data-i="${i}"]`); mem.taps++; }
  mem.resting = await state(`document.querySelectorAll('.gcard.up').length`);
  for (let k = 0; k < 60; k++) {
    const s = await state(`game.table.state`);
    if (s.phase !== 'memory') break;
    if (s.turn === 1 || s.busy) { if (s.turn === 1) mem.dino++; await until(`${T('phase')} !== 'memory' || (${T('turn')} === 0 && !${T('busy')})`, 30000); continue; }
    const left = s.faces.map((f, i) => [f, i]).filter(([, i]) => !s.gone[i]);
    const [f, a] = left[0], b = left.find(([g, j]) => g === f && j !== a)[1];
    await tap(`.gcard[data-i="${a}"]`); await tap(`.gcard[data-i="${b}"]`); mem.taps += 2;
    await until(`${T('phase')} !== 'memory' || ${T('busy')} || ${T('gone')}[${a}]`, 10000);
  }
  await until(`${T('phase')} === 'menu'`, 20000);
  mem.dino = await state('window.__dino');
  mem.cards = deal.faces.length; mem.starsAfter = await state('game.save.stars');
  const felt = await state(`game.table.state.felt`), memSlots = felt.filter((f) => f.kind !== 'eager').map((f) => f.move);
  check('games lab · memory: its reactions go through the table\'s feel() (its turn thinks; a miss, a pair: one reaction a move at most)', felt.length >= 2 && new Set(memSlots).size === memSlots.length, JSON.stringify(felt));
  const m1 = await state(`({ s: game.table.state, again: document.querySelector('.ggame')?.dataset.game, againCls: document.querySelector('.ggame')?.classList.contains('again'), piles: [...document.querySelectorAll('.gside .pile')].map((p) => p.childElementCount) })`);
  const rec = m1.s.games.memory;
  check('games lab: memory is played to the end with real rules (5 pairs to start; his miss passes the turn, the dinosaur turns two cards, a pair is another go; a finger resting on the table blocks nothing); one star for it; the record moves by the result (and the dinosaur starts the next), and the game he played glows in its place at the table',
    rec && mem.dino >= 1 && mem.resting === 2 && mem.cards === 10 && mem.starsAfter === mem.stars + 1 && rec.won + rec.lost + rec.tied === 1 && m1.s.last?.game === 'memory' && Math.abs(rec.s - Math.max(0.02, 0.2 + (m1.s.last.r > 0 ? 0.15 : m1.s.last.r < 0 ? -0.3 : 0))) < 1e-6 && rec.childFirst === false && m1.again === 'memory' && m1.againCls && !errs.length,
    JSON.stringify({ mem, rec, last: m1.s.last, again: m1.again, page: errs }));

  // stars: a finished game pays one, three at most until he takes care of a dinosaur (a wish done)
  const cap = JSON.parse(await state(`(() => {
    const T = game.table, got = [], S = game.save.games; S.stars = null; // (the memory game above used one)
    for (let k = 0; k < 4; k++) { const s0 = game.save.stars; T.itLost = 0; T.kind = 'memory'; T.g = { score: [1, 0], faces: [], gone: [], s: 0.2 }; T.root.dataset.phase = 'memory'; T._end(); got.push(game.save.stars - s0); }
    const left = S.stars; game.wishes._pay(game.table.actor, 'love');
    return JSON.stringify({ got, left, after: S.stars });
  })()`));
  await until(`${T('phase')} === 'menu'`, 20000);
  check('games lab: a finished game pays a star, three at most until he takes care of a dinosaur again (a wish done)', JSON.stringify(cap.got) === '[1,1,1,0]' && cap.left === 0 && cap.after == null, JSON.stringify(cap));

  // its feelings at the end (play test 2: "the sad on losing is cut short"; "too happy even if they lose"): he won → sad,
  // at least 5 s before anything happy (its smile), all of it before the menu, and the menu after it has no hop (a hopeful
  // head tilt); a draw → a huff; it won → glad (never a gloat); the 3rd loss in a row → a comic swoon, then the good sport
  const feel = {};
  await until(`game.table.waits.length === 0`, 20000); // (the star steps above ended four games at once: all their menus have come)
  await state(`(game.table.itLost = 0, 1)`);
  for (const [name, score] of [['won', [3, 1]], ['draw', [2, 2]], ['lost', [1, 3]]]) {
    feel[name] = JSON.parse(await state(`(() => { const T = game.table, A = T.actor; T.kind = 'memory'; T.g = { score: ${JSON.stringify(score)}, faces: [], gone: [], s: 0.2 }; T.root.dataset.phase = 'memory';
      const t0 = game.time; window.__smile = null; window.__sadTo = 0; window.__menuEmote = null;
      window.__fw = game.every(() => { const d = game.time - t0; if (__smile == null && A.model.pose.lidL > 0.3) __smile = d; if (A.emote && A.emoteName === 'sad') __sadTo = d; if (__menuEmote == null && T.root.dataset.phase === 'menu') __menuEmote = A.emoteName; });
      T._end(); return JSON.stringify({ emote: A.emoteName, t0 }); })()`));
    await until(`${T('phase')} === 'menu'`, 20000);
    Object.assign(feel[name], await state(`(game.unwatch(__fw), { menuAfter: +(game.time - ${feel[name].t0}).toFixed(1), smile: __smile == null ? null : +__smile.toFixed(2), sadTo: +__sadTo.toFixed(1), menuEmote: __menuEmote })`));
  }
  check('games lab: its feelings at the end: when he wins it is sad (a droop, a slow "no, no", a sigh) for at least 5 s before anything happy, then a good sport, all before the menu, and the menu after it does not hop (a hopeful tilt); a draw is a funny huff; when it wins it is glad (and the menu hops "again?")',
    feel.won.emote === 'sad' && feel.won.smile >= 5 && feel.won.sadTo >= 6 && feel.won.menuAfter >= 6.6 && feel.won.menuAfter < 8.5 && feel.won.menuEmote === 'peek'
      && feel.draw.emote === 'huff' && feel.lost.emote === 'glad' && feel.lost.menuEmote === 'hop', JSON.stringify(feel));
  const swoon = JSON.parse(await state(`(() => { const T = game.table, A = T.actor; T.itLost = 2; T.kind = 'memory'; T.g = { score: [3, 1], faces: [], gone: [], s: 0.2 }; T.root.dataset.phase = 'memory'; T._end(); return JSON.stringify({ emote: A.emoteName, t0: game.time, run: T.itLost }); })()`));
  await until(`game.time > ${swoon.t0} + 1.9`, 10000);
  swoon.then = await state(`game.table.actor.emoteName`);
  await until(`${T('phase')} === 'menu'`, 20000);
  swoon.menuAfter = +(await state(`game.time - ${swoon.t0}`)).toFixed(1);
  check('games lab: the 3rd loss in a row is a comic swoon ("you got me!"), never sadder, then the good sport', swoon.emote === 'swoon' && swoon.run === 3 && swoon.then === 'sad' && swoon.menuAfter >= 4 && swoon.menuAfter < 6, JSON.stringify(swoon));
  const { EMOTES } = await import('../src/dino/emotes.js');
  const long = ['think', 'aha', 'gulp', 'phew', 'foiled', 'ooh', 'oops', 'giggle', 'hop', 'tilt', 'headshake', 'headshake2', 'listen'].filter((k) => !EMOTES[k] || EMOTES[k].dur > 1.5);
  check('games lab: its reactions in the middle of a game are 1.5 s at most (the end is the only long feeling)', !long.length && EMOTES.envy.dur <= 0.6, JSON.stringify(long));
  // the pieces for wave 2 (copy the song, hide and seek) play without an error: each emote for a moment, the new sounds and voices
  const w2 = [];
  for (const k of ['headshake', 'headshake2', 'listen', 'groove', 'dance', 'peekout', 'peekwave']) {
    await state(`(() => { const A = game.table.actor; A.play(${JSON.stringify(k)}, true); A._beatT = 0; A._beatSide = -1; game.audio.sfx('wahwah'); game.audio.sfx('ready'); for (const v of ['hmm', 'gulp', 'sigh']) A.say(v); })()`);
    await state(`game.time`).then((t) => until(`game.time > ${t} + 0.6`, 5000));
    w2.push(await state(`game.table.actor.emoteName`));
  }
  check('games lab: the feelings for wave 2 play (headshake, listen, groove, dance, a hider\'s peek; the wah-wah, ding-ding, hmm, gulp and sigh)', w2.join() === 'headshake,headshake2,listen,groove,dance,peekout,peekwave' && !errs.length, JSON.stringify({ w2, page: errs }));
  await until(`!game.table.actor.emote`, 10000);

  // tic-tac-toe: he takes his win when he has one, blocks the dinosaur's, else the first free square
  await tap('.ggame[data-game="ttt"]');
  await until(`${T('kind')} === 'ttt'`, 10000);
  let mark = null;
  for (let k = 0; k < 30; k++) {
    await until(`${T('phase')} !== 'ttt' || (${T('turn')} === 0 && !${T('busy')})`, 30000);
    const s = await state(`game.table.state`);
    if (s.phase !== 'ttt') break;
    const pickSq = await state(`(async () => { const O = await import('./src/dino/opponent.js'), b = game.table.g.b; const w = O.finishing(b, 0), k = O.finishing(b, 1); return w >= 0 ? w : k >= 0 ? k : b.findIndex((x) => x == null); })()`);
    // his badge before his first piece: the next mark; after it the mark is locked (a tap only bounces the badge)
    if (!mark) { await tap('.gside.me .who'); mark = await state(`({ mark: game.save.games.mark, cells: [...document.querySelectorAll('.gcell.me')].length })`); }
    await tap(`.gcell[data-i="${pickSq}"]`);
    if (!mark.locked) { await tap('.gside.me .who'); mark.locked = await state(`({ mark: game.save.games.mark, bump: document.querySelector('.gside.me .who').classList.contains('bump'), cells: [...document.querySelectorAll('.gcell.me')].length })`); }
  }
  await until(`${T('phase')} === 'menu'`, 20000);
  const t1 = await state(`game.table.state`);
  const marks = await state(`({ saved: game.save.games.mark, badge: !!document.querySelector('.gside.me .who canvas') })`);
  await state(`(game.table.palmUntil = 0, game.table._nextMark(), 1)`); // (at the menu it is free again)
  const free = await state(`game.save.games.mark`);
  check('games lab: tic-tac-toe is played to the end (his mark, its footprints, turn about); a tap on his badge changes his mark (binoculars first, then an apple, saved) until his first piece is on the board, then it only bounces (free again at the menu); the record moves',
    t1.games.ttt && t1.games.ttt.won + t1.games.ttt.lost + t1.games.ttt.tied === 1 && t1.last?.game === 'ttt' && mark?.mark === 'apple' && mark.cells === 0 && mark.locked?.mark === 'apple' && mark.locked.bump && mark.locked.cells >= 1 && marks.saved === 'apple' && free === 'heart' && !errs.length,
    JSON.stringify({ ttt: t1.games.ttt, last: t1.last, mark, marks, free, page: errs }));
  await state(`(game.save.games.mark = 'apple', 1)`);

  // its feelings during tic-tac-toe (play test 2): its move leaves his win open → a gulp, a sweat drop and the nervous
  // mood, its eyes darting between that square and him; his move ends it (he misses: phew); one reaction a move at most.
  // (He starts; it plays its easiest with a fixed die: 0 → it 8, 1 → it 4, and his win at 2 stays open.)
  await state(`(() => { const T = game.table; game.save.games.ttt.childFirst = true; T.rnd = () => 0.99; T.palmUntil = 0; T.start('ttt'); T.g.s = 0.1; })()`);
  const nerv = { sweat0: await state('game.fx.sweats ?? 0'), looks: [] };
  const hisTurn = `${T('phase')} !== 'ttt' || (${T('turn')} === 0 && !${T('busy')})`;
  for (const i of [0, 1]) { await until(hisTurn, 30000); await tap(`.gcell[data-i="${i}"]`); await until(`${T('turn')} === 1 || ${T('phase')} !== 'ttt'`, 10000); }
  await until(hisTurn, 30000);
  nerv.board = await state(T('board')); nerv.mood = await state(T('mood'));
  await state(`(() => { const T = game.table, A = T.actor, c = T.cells[2]; window.__lk = { dart: 0, him: 0 }; window.__lw = game.every(() => { const t = A.lookTarget; if (!t) return; if (t === game.camera.position) __lk.him++; else __lk.dart++; }); })()`);
  await until(`game.fx.sweats > ${nerv.sweat0}`, 6000).catch(timedOut());
  await state(`game.time`).then((t) => until(`game.time > ${t} + 2`, 6000));
  nerv.sweats = await state(`game.fx.sweats - ${nerv.sweat0}`); nerv.look = await state(`(game.unwatch(__lw), __lk)`);
  await tap('.gcell[data-i="5"]'); // (he misses his win)
  nerv.after = await state(T('mood'));
  await until(`${T('turn')} === 1 || ${T('phase')} !== 'ttt'`, 10000);
  await until(hisTurn, 30000);
  nerv.again = await state(T('mood'));
  await tap('.gcell[data-i="2"]'); // (now he takes it)
  await until(`${T('phase')} === 'end'`, 10000);
  nerv.felt = await state(T('felt')); nerv.end = await state(`game.table.actor.emoteName`);
  await state(`(game.table.rnd = Math.random, 1)`);
  const slots = nerv.felt.filter((f) => f.kind !== 'eager').map((f) => f.move);
  check('games lab · tic-tac-toe: its move leaves his win open → nervous (a gulp, a sweat drop, its eyes darting between that square and him); his move ends it (a miss: phew); one reaction a move at most; his win: sad',
    JSON.stringify(nerv.board) === '[0,0,null,null,1,null,null,null,1]' && nerv.mood === 'nervous' && nerv.sweats >= 1 && nerv.look.dart > 0 && nerv.look.him > 0 && nerv.after === null
      && nerv.again === 'nervous' && nerv.felt.some((f) => f.kind === 'phew') && nerv.felt.filter((f) => f.kind === 'nervous').length === 2 && new Set(slots).size === slots.length && nerv.end === 'sad' && !errs.length,
    JSON.stringify({ ...nerv, page: errs }));
  await until(`${T('phase')} === 'menu'`, 20000);

  // the red cross in the middle of a game: back to the park, the camera too; the dinosaur free again
  await tap('.ggame[data-game="memory"]');
  await until(`${T('kind')} === 'memory'`, 10000);
  await state(`game.hud.xPress()`);
  await until(`game.mode === 'play'`, 10000);
  const out = await state(`({ cam: game.world.camFocus?.owner ?? null, frozen: game.actors.some((a) => a.frozen), el: !!document.querySelector('.gtable'), left: game.save.games.memory.left })`);
  check('games lab: the red cross leaves the table in the middle of a game: back in the park (the camera and the dinosaur let go), nothing left on the screen',
    !out.cam && !out.frozen && !out.el && out.left === 1, JSON.stringify(out));

  // the close-up's play pocket has no games (that door was tried and dropped: owner, play test of 27 Dec 2026)
  await state(`game.openVisit(game.actors.find((a) => a.data.id === 2))`);
  await until(`game.mode === 'visit'`, 10000);
  const pocket = await state(`(game.hud.openPocket('play'), [...game.hud.pocket.querySelectorAll('.item')].map((b) => b.dataset.id))`);
  check('games lab: the close-up\'s play pocket has no games (the park button is the one way in)', pocket.length > 0 && !pocket.includes('games'), JSON.stringify({ pocket }));

  // night falls at the table: it closes; the table does not open at night
  await state(`game.closeVisit()`);
  await state(`game.openTable(null, 'park')`);
  await until(`game.mode === 'table'`, 10000);
  await state(`game.setNight(true)`);
  await until(`game.mode === 'play'`, 10000);
  const night = await state(`({ el: !!document.querySelector('.gtable'), again: game.openTable(null, 'park') })`);
  check('games lab: night closes the table, and it does not open at night', !night.el && night.again === false && !errs.length, JSON.stringify({ night, page: errs }));
  await ctx.close();
  // every lab game starts after memory in the same page (memory's own picture list once hid the table's pics(): structure review)
  {
    const { ctx: c2, state: st2, until: un2, errs: e2 } = await labPage({ browser, base });
    await un2(`game.table.state.all.length > 2`, 20000);
    const ids = await st2(`game.table.state.all.filter((k) => !['memory', 'ttt'].includes(k))`);
    const got = {};
    // his dinosaur's card wears what he gave it; a kind he has not hatched is plain (owner, 28 Dec 2026)
    const dressed = await st2(`(() => { const T = game.table, a = T.actor; a.data.outfit = { ...(a.data.outfit ?? {}), hat: 'party' }; T.palmUntil = 0; T.start('memory');
      const k = T.cardPics.findIndex((p) => p[0] === a.data.sp), j = T.cardPics.findIndex((p) => !game.save.dinos.some((d) => d.sp === p[0]));
      const card = (f) => document.querySelector('.gcard[data-i="' + T.g.faces.indexOf(f) + '"] .front canvas').toDataURL();
      const plain = (p) => { const c = game.icons.dino(p[0], p[1], p[2]), d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d.toDataURL(); };
      return { mine: k >= 0 && card(k) !== plain(T.cardPics[k]), wear: T.cardPics[k]?.[3]?.hat ?? null, other: j < 0 || (card(j) === plain(T.cardPics[j]) && !T.cardPics[j][3]) }; })()`);
    check('games lab · memory: his own dinosaur\'s card wears its outfit (a party hat); a kind he has not hatched yet is plain', dressed.mine && dressed.wear === 'party' && dressed.other, JSON.stringify(dressed));
    for (const id of ids) {
      if (await st2(`!!game.table.constructor && game.mode !== 'table'`)) break; // (a park game closed the table: the last one)
      await st2(`(game.table.showMenu(), game.table.palmUntil = 0, game.table.start(${JSON.stringify(id)}), 1)`);
      await un2(`game.table.state.kind === ${JSON.stringify(id)} || game.mode !== 'table'`, 10000).catch(timedOut());
      got[id] = await st2(`game.mode !== 'table' ? 'park' : game.table.state.kind === ${JSON.stringify(id)} && !!game.table.state.lab`);
    }
    check('games lab: after a game of memory every lab game still starts in the same page (none stuck, no page errors)', ids.length >= 1 && Object.values(got).every(Boolean) && !e2.length, JSON.stringify({ got, page: e2 }));
    await c2.close();
  }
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
    const { ctx, state, until, tap, errs } = await labPage({ browser, base, w, h });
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
    if (dev === 'tablet') { // his signals and the shared level rule (dino/skill.js), through a stand-in skill spec on a game alone
      const K = JSON.stringify(solo);
      const begin = `(game.table.showMenu(), game.table.palmUntil = 0, game.table.start(${K}), 1)`;
      // (the stand-in spec goes on the game's module for this page only: set while a game is on, it counts from the next start)
      await state(`(game.table.showMenu(), game.table.palmUntil = 0, game.table.start(${K}), game.table.plugin.skill = { top: 4, T: () => 30, E: () => 3, chance: () => 0.25, stuck: 2 }, game.save.games.lv = {}, game.save.games.stars = null, 1)`);
      await state(begin);
      await until(`game.table.state.kind === ${K} && game.table.state.turn === 0 && !game.table.state.busy`, 10000);
      // (b0: the board before; a game that draws the row itself from its start, like who is it, has its board below it already)
      const p0 = await state(`(() => { const T = game.table; const b0 = T.board.getBoundingClientRect().top; T.right(); T.wrong(); T.progress(1, 3);
        const box = ${BOX}, rings = [...document.querySelectorAll('.gprog > i')]; return { rung: T.state.rung, rec: !!game.save.games.lv[${K}], rings: rings.length, on: rings.filter((r) => r.classList.contains('on')).length, row: box(document.querySelector('.gprog')), b0: Math.round(b0), b1: Math.round(T.board.getBoundingClientRect().top), sig: T.state.sig }; })()`);
      await state('window.__t0 = game.time');
      await until(`game.table.state.sig?.hints >= 1 || game.time > __t0 + 12`, 20000);
      const stuck = await state(`game.table.state.sig`);
      check('games lab · the table: a game alone reports right, wrong and progress (one shared row of rings at the top of the board, the board below it); a game with a skill spec gets its rung from the shared rule; no progress for a while gives a hint (the progress clock)',
        p0.rung === 0 && p0.rec && p0.rings === 3 && p0.on === 1 && p0.row && p0.b1 >= p0.row[3] && (p0.b1 > p0.b0 || p0.b0 >= p0.row[3]) && p0.sig.right === 1 && p0.sig.wrong === 1 && stuck.hints >= 1 && !errs.length, JSON.stringify({ p0, stuck, page: errs }));
      // finished calmly: his level moves, a star; then a mash (fast taps at chance): the party, but no star, never up
      await state(begin);
      await until(`game.table.state.kind === ${K}`, 10000);
      const calm = await state(`(() => { const T = game.table, s0 = game.save.stars; for (let i = 0; i < 3; i++) T.right(); T.progress(3, 3); T.finish(); return { s0, stars: game.save.stars, sig: T.state.lastSig, lv: game.save.games.lv[${K}].lv }; })()`);
      await until(`game.table.state.phase === 'menu'`, 20000);
      await state(begin);
      await until(`game.table.state.kind === ${K}`, 10000);
      const mash = await state(`(() => { const T = game.table, s0 = game.save.stars, lv0 = game.save.games.lv[${K}].lv; T.busy = false; T.turn = 0;
        for (let i = 0; i < 14; i++) T.board.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5 }));
        T.right(); for (let i = 0; i < 8; i++) T.wrong(); T.finish(); return { s0, stars: game.save.stars, sig: T.state.lastSig, lv0, lv: game.save.games.lv[${K}].lv, phase: T.state.phase }; })()`);
      check('games lab · the table: a game alone finished calmly moves his level and pays a star; tapped at random it still ends in the party but pays no star and never moves him up',
        calm.sig?.done && calm.sig.left === 'finished' && !calm.sig.random && calm.stars === calm.s0 + 1 && calm.lv > 0 && mash.sig?.random && mash.phase === 'end' && mash.stars === mash.s0 && mash.lv <= mash.lv0, JSON.stringify({ calm, mash }));
      await until(`game.table.state.phase === 'menu'`, 20000);
      // why he left: the idle sweep, the ✕
      await state(begin);
      await until(`game.table.state.kind === ${K}`, 10000);
      await state(`(game.table.idle = 999, 1)`);
      await until(`game.table.state.phase === 'menu'`, 10000);
      const sweep = await state(`game.table.state.lastSig?.left`);
      await state(begin);
      await until(`game.table.state.kind === ${K}`, 10000);
      await state(`(game.table.right(), game.table.right(), game.hud.xPress(), 1)`);
      const x = await state(`game.table.lastSig?.left`);
      check('games lab · the table: why he left is measured: the idle sweep, the ✕', sweep === 'sweep' && x === 'x', JSON.stringify({ sweep, x }));
    }
    if (dev === 'phone') { // hide and seek in the park: the same button under the ✕; no hider lies under either
      await state(`(game.table.palmUntil = 0, game.table.start('hide'), 1)`);
      await until(`game.mode === 'hide' && game.parkGame?.phase === 'seek'`, 40000);
      const hs = await state(`(async () => { const box = ${BOX}, P = game.parkGame, f = box(game.hud.fullBtn), x = box(game.hud.xBtn), THREE = await import('./src/three.js'), r = game.canvas.getBoundingClientRect();
        const on = (a, q) => { const B = new THREE.Box3().setFromObject(a.model.group), m = 8; let hit = false; // (any corner of its box on the screen inside the button, with a margin)
          const pts = []; for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).project(game.camera); pts.push([r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]); }
          const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
          hit = q && x1 > q[0] - m && x0 < q[2] + m && y1 > q[1] - m && y0 < q[3] + m; return hit; };
        return { x, full: f, op: +getComputedStyle(game.hud.fullBtn).opacity, hiders: P.hiders.map((h) => ({ id: h.a.data.id, underFull: on(h.a, f), underX: on(h.a, x) })), covered: P.state().hiders.some((h) => h.covered) }; })()`);
      check('games lab · hide and seek: the full-screen button shows under the ✕ in the park too, and no hider lies under the ✕ or the button',
        under(hs.full, hs.x) && hs.op > 0.5 && hs.hiders.length >= 2 && hs.hiders.every((h) => !h.underFull && !h.underX) && !hs.covered && !errs.length, JSON.stringify({ ...hs, page: errs }));
    }
    await ctx.close();
  }
}

/**
 * A page at the games table in the lab's test slot (the T-rex seated), with a game started when one is named:
 * { ctx, tp, state, until, tap, errs }. tap(selector) puts a finger on the element's middle (down and up).
 */
export async function labPage({ browser, base, game = null, w = 1000, h = 640, before = null }) {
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
  await state(`(game.openTable(game.actors.find((a) => a.data.id === 1), 'park'), 1)`);
  await until(`game.mode === 'table' && game.table.state.phase === 'menu' && game.table.state.actor === 1`, 20000);
  await until(`game.table.state.all.length > 2`, 20000); // (the lab's own games load when the table first opens)
  if (game) { await until(`game.table.state.all.includes(${JSON.stringify(game)})`, 10000); if (before) await state(before); await state(`(game.table.palmUntil = 0, game.table.start(${JSON.stringify(game)}), 1)`); }
  return { ctx, tp, state, until, tap, errs };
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
