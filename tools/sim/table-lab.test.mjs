// The games table itself in node (#157, the games lab; #184 wave 2, ported from tools/smoke-games.mjs): the button
// beside the binoculars opens it with somebody seated and the faces swap who plays; the red cross, the close-up's pocket
// and night; the star cap; its feelings at the end and in the middle of a game; every lab game starts after memory; the
// menu's order and its one glow; a game alone (the narrower column, the party at the end); his signals and the shared
// level rule. Each part opens its own lab park (the "games" scenario, its test slot) at the table: no part leans on what
// another left. What stays in the browser: the park's buttons actually hidden (CSS), the menu grid, the faces strip, the
// boards' sizes and the full-screen button (layout), the sounds of wave 2, a card's picture (pixels).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';
const SEEDS = seeds();
/** PART=2,4 runs only those parts (a mutant's run). */
const ON = (k) => !process.env.PART || process.env.PART.split(',').includes(String(k));

/**
 * A lab park with the browser steps' setup (labPage in tools/smoke-games.mjs): the page's test flags (calm=weather,games:
 * no shower, no game of their own), no meter, no wish, no learning moment. open(): the table with the T. rex seated
 * (id 1), the lab's own games loaded. tap(el): a finger down and up on an element of the page.
 */
async function lab(seed, { w = 1000, h = 640, edit = null } = {}) {
  const H = await makeGame({ scenario: 'games', seed, w, h, edit, params: PARAMS });
  const { G, win, clock, step } = H;
  // (main.js applies the test flags in a page; a harness that does not yet would leave a shower or a game of their own
  // free to start: applied here once, unless the harness did)
  // (node draws no pictures: a portrait that comes out empty is not kept by the game's icon cache, and the next call builds
  // the dinosaur again, some 40 ms each. Kept here per game: the same blank picture, at once; nothing a check reads)
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const ev = (type, el, id = 7, xy = {}) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, ...xy }));
  const tap = (el, id = 7) => { if (!el) return false; ev('pointerdown', el, id); clock.t += 80; ev('pointerup', el, id); return true; };
  const open = async (id = 1) => {
    if (!G.openTable(G.actors.find((a) => a.data.id === id) ?? null, 'park')) return null;
    await H.untilAsync(() => G.table.state.all.length > 2, 10); // (the lab's own games: in the game they load when the table first opens; node's harness loads them before the first game (#210: the same park whatever ran before), so that lazy load is the browser's, tools/smoke-games.mjs)
    G.table.palmUntil = 0;
    return G.table;
  };
  return { ...H, G, ev, tap, open };
}
/** Where the friend's head is in the picture (NDC: -1 … 1). */
const headAt = (G, a) => { const v = a.model.boneWorld('head', a.pos.clone()).project(G.camera); return { x: +v.x.toFixed(2), y: +v.y.toFixed(2) }; };
/** A game against the dinosaur started at the table, with nothing of its start still waiting (its first turn). */
const begin = (T, k) => { T.palmUntil = 0; T.start(k); T.waits.length = 0; };

// ------------------------------------------------------------------- 1. the button, the faces, the red cross, night
if (ON(1)) {
  const rows = [];
  for (const seed of SEEDS) {
    const L = await lab(seed), { G, step, until, tap } = L, T = G.table, r = { seed };
    tap(G.hud.gamesBtn);
    r.mode = G.mode; r.phase = T.state.phase; r.actor = T.state.actor; r.hudMode = G.hud.root.dataset.mode;
    r.faces = T.root?.querySelectorAll('.gface').length ?? 0; r.games = T.root?.querySelectorAll('.ggame').length ?? 0;
    await L.untilAsync(() => T.state.all.length > 2, 10);
    const other = [...(T.root?.querySelectorAll('.gface:not(.cur)') ?? [])][0], to = other ? +other.dataset.id : null, was = T.actor;
    T.palmUntil = 0; tap(other);
    r.swapped = to != null && T.state.actor === to && T.actor.frozen && !!was && !was.frozen;
    r.cam = G.world.camFocus?.owner ?? null;
    step(2); // (it turns to face him first)
    r.seated = T.actor ? headAt(G, T.actor) : null; r.games2 = T.root?.querySelectorAll('.ggame').length ?? 0;
    r.ok = r.mode === 'table' && r.phase === 'menu' && r.actor != null && r.hudMode === 'table' && r.faces === 3 && r.games >= 2 && r.swapped && r.cam === 'table'
      && r.games2 >= r.games && r.seated.x < -0.25 && r.seated.x > -0.95 && r.seated.y > -0.3 && r.seated.y < 0.45;
    // the red cross in the middle of a game (a finger on the ✕, as on the page)
    begin(T, 'memory'); step(0.5);
    const kind = T.state.kind;
    tap(G.hud.xBtn); step(0.3);
    r.x = { kind, mode: G.mode, cam: G.world.camFocus?.owner ?? null, frozen: G.actors.filter((a) => a.frozen).map((a) => a.data.id), el: !!L.win.document.querySelector('.gtable'), left: G.save.games?.memory?.left };
    r.xOk = kind === 'memory' && r.x.mode === 'play' && !r.x.cam && !r.x.frozen.length && !r.x.el && r.x.left === 1;
    // the close-up's play pocket
    G.openVisit(G.actors.find((a) => a.data.id === 2)); step(0.3);
    const opened = G.mode === 'visit' && G.hud.openPocket('play');
    r.pocket = opened ? [...G.hud.pocket.querySelectorAll('.item')].map((b) => b.dataset.id) : null;
    G.closeVisit(); step(0.5);
    // night falls at the table
    const at = G.openTable(null, 'park'); step(0.3);
    const before = G.mode;
    G.setNight(true); step(0.3);
    r.night = { at, before, mode: G.mode, el: !!L.win.document.querySelector('.gtable'), again: G.openTable(null, 'park') };
    r.nightOk = r.night.at && r.night.before === 'table' && r.night.mode === 'play' && !r.night.el && r.night.again === false && G.mode === 'play';
    rows.push(r);
  }
  check('games lab: the button beside the binoculars opens the table (the park\'s buttons go: the hud\'s mode is the table\'s; that they hide is CSS, a browser step) with somebody seated at once and the games; the faces swap who plays (the new one frozen at the table, the old one free); after 2 s its head is in its own column on the left (where the framing puts it: a broken camera puts it elsewhere)',
    rows.every((r) => r.ok), rows.map(({ seed, mode, phase, actor, hudMode, faces, games, games2, swapped, cam, seated, ok }) => ({ seed, ok, mode, phase, actor, hudMode, faces, games, games2, swapped, cam, seated })));
  check('games lab: the red cross leaves the table in the middle of a game: back in the park (the camera and the dinosaur let go), nothing left on the screen, the game counted as left',
    rows.every((r) => r.xOk), rows.map((r) => ({ seed: r.seed, ...r.x })));
  check('games lab: the close-up\'s play pocket has no games (the park button is the one way in)',
    rows.every((r) => r.pocket?.length > 0 && !r.pocket.includes('games')), rows.map((r) => ({ seed: r.seed, pocket: r.pocket })));
  check('games lab: night closes the table, and it does not open at night',
    rows.every((r) => r.nightOk), rows.map((r) => ({ seed: r.seed, ...r.night })));
}

// ------------------------------------------------------------------- 2. the star cap, its feelings at the end
if (ON(2)) {
  const L = await lab(SEEDS[0]), { G, step } = L, T = await L.open();
  let cap = null;
  if (T) {
    const got = [], S = G.save.games;
    for (let k = 0; k < 4; k++) { begin(T, 'memory'); S.stars = k ? S.stars : null; const s0 = G.save.stars; T.itLost = 0; T.g = { score: [1, 0], faces: [], gone: [], s: 0.2 }; T._end(); got.push(G.save.stars - s0); }
    const left = S.stars; G.wishes._pay(T.actor, 'love');
    cap = { got, left, after: S.stars };
  }
  check('games lab: a finished game pays a star, three at most until he takes care of a dinosaur again (a wish done)',
    JSON.stringify(cap?.got) === '[1,1,1,0]' && cap.left === 0 && cap.after == null, cap);
}
if (ON(2)) {
  // he won → sad, at least 5 s before anything happy (its smile), all of it before the menu, and the menu after it has no
  // hop (a hopeful head tilt); a draw → a huff; it won → glad (never a gloat), and the menu hops "again?"
  const rows = [];
  for (const seed of SEEDS) {
    const L = await lab(seed), { G, step, until } = L, T = await L.open(), feel = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    until(() => !T.actor.emote, 10);
    for (const [name, score] of [['won', [3, 1]], ['draw', [2, 2]], ['lost', [1, 3]]]) {
      begin(T, 'memory'); step(0.1);
      T.itLost = 0; T.g = { score, faces: [], gone: [], s: 0.2 };
      const A = T.actor, t0 = G.time; let smile = null, sadTo = 0, menuEmote = null, menuAfter = null;
      T._end();
      const emote = A.emoteName;
      // (sampled every frame: until() asks before each step)
      until(() => {
        const d = G.time - t0;
        if (smile == null && A.model.pose.lidL > 0.3) smile = +d.toFixed(2);
        if (A.emote && A.emoteName === 'sad') sadTo = +d.toFixed(2);
        if (T.root.dataset.phase === 'menu') { menuEmote = A.emoteName; menuAfter = +d.toFixed(2); }
        return menuAfter != null || (name === 'draw' && d > 0.2); // (a draw: only its huff is asked about)
      }, 12);
      feel[name] = { emote, smile, sadTo, menuAfter, menuEmote };
    }
    // the 3rd loss in a row: a comic swoon, then the good sport
    begin(T, 'memory'); step(0.1);
    T.itLost = 2; T.g = { score: [3, 1], faces: [], gone: [], s: 0.2 };
    const t0 = G.time; T._end();
    const sw = { emote: T.actor.emoteName, run: T.itLost };
    until(() => G.time > t0 + 1.9, 3); sw.then = T.actor.emoteName;
    until(() => T.root.dataset.phase === 'menu', 20); sw.menuAfter = +(G.time - t0).toFixed(1);
    feel.swoon = sw;
    rows.push(feel);
  }
  check('games lab: its feelings at the end: when he wins it is sad (a droop, a slow "no, no", a sigh) for at least 5 s before anything happy, then a good sport, all before the menu, and the menu after it does not hop (a hopeful tilt); a draw is a funny huff; when it wins it is glad (and the menu hops "again?")',
    rows.every((f) => f.won?.emote === 'sad' && f.won.smile >= 5 && f.won.sadTo >= 6 && f.won.menuAfter >= 6.6 && f.won.menuAfter < 8.5 && f.won.menuEmote === 'peek'
      && f.draw.emote === 'huff' && f.lost.emote === 'glad' && f.lost.menuEmote === 'hop'), rows);
  check('games lab: the 3rd loss in a row is a comic swoon ("you got me!"), never sadder, then the good sport',
    rows.every((f) => f.swoon?.emote === 'swoon' && f.swoon.run === 3 && f.swoon.then === 'sad' && f.swoon.menuAfter >= 4 && f.swoon.menuAfter < 6), rows.map((f) => ({ seed: f.seed, ...f.swoon })));
}
if (ON(2)) {
  const { EMOTES } = await import('../../src/dino/emotes.js');
  const long = ['think', 'aha', 'gulp', 'phew', 'foiled', 'ooh', 'oops', 'giggle', 'hop', 'tilt', 'headshake', 'headshake2', 'listen'].filter((k) => !EMOTES[k] || EMOTES[k].dur > 1.5);
  check('games lab: its reactions in the middle of a game are 1.5 s at most (the end is the only long feeling)', !long.length && EMOTES.envy.dur <= 0.6, { long, envy: EMOTES.envy?.dur });
  // the pieces for wave 2 (copy the song, hide and seek): each emote for a moment (their sounds and voices: a browser step,
  // node has no sound)
  const L = await lab(SEEDS[0]), { G, step } = L, T = await L.open(), w2 = [];
  for (const k of ['headshake', 'headshake2', 'listen', 'groove', 'dance', 'peekout', 'peekwave']) {
    const A = T.actor; A.play(k, true); A._beatT = 0; A._beatSide = -1; for (const v of ['hmm', 'gulp', 'sigh']) A.say(v);
    step(0.6); w2.push(A.emoteName);
  }
  check('games lab: the feelings for wave 2 play (headshake, listen, groove, dance, a hider\'s peek: each still on 0.6 s in)', w2.join() === 'headshake,headshake2,listen,groove,dance,peekout,peekwave', w2);
}

// ------------------------------------------------------------------- 3. every lab game starts after memory; the menu
if (ON(3)) {
  const rows = [];
  for (const seed of SEEDS) {
    const L = await lab(seed), { G, step } = L, T = await L.open(), r = { seed, got: {} };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    begin(T, 'memory'); step(0.5);
    r.memory = T.state.kind;
    const ids = T.state.all.filter((k) => !['memory', 'ttt'].includes(k));
    r.ids = ids.length;
    for (const id of ids) {
      if (G.mode !== 'table') break; // (a park game closed the table: the last one)
      try { T.showMenu(); T.palmUntil = 0; T.start(id); } catch (e) { r.got[id] = `threw: ${String(e.message).slice(0, 80)}`; continue; }
      await L.untilAsync(() => T.state.kind === id || G.mode !== 'table', 10);
      r.got[id] = G.mode !== 'table' ? 'park' : T.state.kind === id && !!T.state.lab;
    }
    r.ok = r.memory === 'memory' && ids.length >= 5 && Object.keys(r.got).length === ids.length && Object.values(r.got).every((v) => v === true || v === 'park') && r.got.hide === 'park';
    rows.push(r);
  }
  check('games lab: after a game of memory every lab game still starts in the same page (none stuck, none throws; hide and seek leaves for the park)',
    rows.every((r) => r.ok), rows);
}
if (ON(3)) {
  const rows = [];
  for (const seed of SEEDS) {
    const L = await lab(seed), { G, step } = L, T = await L.open(), r = { seed };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    T.showMenu('memory');
    const S = T.state, btns = [...T.root.querySelectorAll('.ggame')];
    r.n = btns.length; r.all = S.all.length; r.kinds = S.all.map((k) => S.kinds[k]);
    r.order = r.kinds.every((k, i) => i === 0 || k >= r.kinds[i - 1]) && btns.map((b) => b.dataset.game).join() === S.all.join();
    r.glow = [...T.root.querySelectorAll('.ggame.again')].map((b) => b.dataset.game);
    rows.push(r);
  }
  check('games lab · the table: the menu has every game in a fixed order (the games against it first and the park\'s last; its grid, sizes and place are a browser step), and one glow only (the again game)',
    rows.every((r) => r.n === r.all && r.n >= 8 && r.order && r.kinds[0] === 0 && r.kinds.at(-1) === 2 && r.glow.join() === 'memory'), rows);
}

// ------------------------------------------------------------------- 4. a game alone: the narrower column, the party
// (on a phone and a tablet held sideways, as the browser's steps: a tablet's 4:3 has columns of its own)
if (ON(4)) {
  const rows = [];
  for (const seed of SEEDS) for (const [w, h, dev] of [[844, 390, 'phone'], [1180, 820, 'tablet']]) {
    const L = await lab(seed, { w, h }), { G, step, until } = L, T = await L.open(), r = { seed, dev };
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    const S = T.state, solo = S.all.find((id) => S.kinds[id] === 1 && id !== 'jigsaw');
    r.solo = solo;
    const lay = async (k) => {
      T.showMenu(); T.palmUntil = 0; T.start(k);
      await L.untilAsync(() => T.state.kind === k, 10); step(1.5);
      return { col: T._box().x1, solo: T.state.solo, cls: T.root.classList.contains('solo'), head: headAt(G, T.actor).x, cam: G.world.camFocus?.owner };
    };
    r.two = await lay('ttt'); T.waits.length = 0; r.one = await lay(solo);
    T.finish();
    r.end = { phase: T.state.phase, won: T.root.querySelectorAll('.gside.won').length, conf: T.root.querySelectorAll('.gconf').length };
    until(() => T.state.phase === 'menu', 20);
    r.back = { col: T._box().x1, head: headAt(G, T.actor).x, solo: T.root.classList.contains('solo') };
    r.back.moved = +Math.abs(r.back.head - r.two.head).toFixed(2); // (the camera framed it for the wide column again: its head where it was in a game against it, -0.7; in the narrow one -0.78)
    rows.push(r);
  }
  check('games lab · the table (phone, tablet): a game he plays alone (who is it) is marked alone (its badges and piles hidden by that: CSS, a browser step) and the friend\'s column narrows; the camera keeps the friend in its column',
    rows.every((r) => r.one && !r.two.solo && !r.two.cls && r.one.solo && r.one.cls && r.one.col < r.two.col && r.one.head < 2 * r.one.col - 1 && r.one.head > -0.98 && r.one.cam === 'table'), rows.map(({ seed, dev, solo, two, one }) => ({ seed, dev, solo, two, one })));
  check('games lab · the table (phone, tablet): the end of a game alone is a party from the board and the friend (confetti), no badge glows as if somebody won',
    rows.every((r) => r.end?.phase === 'end' && r.end.won === 0 && r.end.conf >= 40), rows.map((r) => ({ seed: r.seed, dev: r.dev, ...r.end })));
  check('games lab · the table (phone, tablet): back at the menu the friend\'s column is wide again (its head in it, where it was in a game against it: the camera framed the wide column again)',
    rows.every((r) => r.back && r.back.col === r.two.col && !r.back.solo && r.back.head > -0.95 && r.back.head < 2 * r.back.col - 1 && r.back.moved <= 0.03), rows.map((r) => ({ seed: r.seed, dev: r.dev, two: r.two?.col, ...r.back })));
}

// ------------------------------------------------------------------- 5. his signals and the shared level rule
// (a stand-in skill spec on a game alone, put on the game's module for this part only and put back after: the modules are
// shared by every game this file makes)
if (ON(5)) {
  const rows = [];
  for (const seed of SEEDS) {
    const L = await lab(seed, { w: 1180, h: 820 }), { G, step, until, ev } = L, T = await L.open(), r = { seed }; // (the tablet, as the browser's step)
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    const K = T.state.all.find((id) => T.state.kinds[id] === 1 && id !== 'jigsaw');
    const P = (await import('../../src/scenes/games/index.js')).PLUGINS[K], keep = P.skill;
    try {
      P.skill = { top: 4, T: () => 30, E: () => 3, chance: () => 0.25, stuck: 2 };
      G.save.games.lv = {}; G.save.games.stars = null;
      const start = async () => { T.showMenu(); T.palmUntil = 0; T.start(K); await L.untilAsync(() => T.state.kind === K, 10); };
      // (who is it: a quick round first; a dig's gate is a step too, and the friend's first pawful can open it: #192)
      if (K === 'whois') { const W = await import('../../src/scenes/games/whois.js'), D = await import('../../src/scenes/games/whois-deal.js'); W.forceNext((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' })); }
      await start();
      until(() => T.state.turn === 0 && !T.state.busy, 10);
      T.right(); T.wrong(); T.progress(1, 3);
      const rings = [...T.root.querySelectorAll('.gprog > i')];
      r.p0 = { rung: T.state.rung, rec: !!G.save.games.lv[K], rings: rings.length, on: rings.filter((x) => x.classList.contains('on')).length, sig: T.state.sig };
      const t0 = G.time; until(() => T.state.sig?.hints >= 1 || G.time > t0 + 12, 13);
      r.stuck = T.state.sig;
      // finished calmly: his level moves, a star
      T.showMenu(); await start();
      const s0 = G.save.stars;
      for (let i = 0; i < 3; i++) T.right();
      T.progress(3, 3); T.finish();
      r.calm = { s0, stars: G.save.stars, sig: T.state.lastSig, lv: G.save.games.lv[K]?.lv };
      until(() => T.state.phase === 'menu', 20);
      // a mash (fast taps at chance): the party, but no star, never up (the taps on the board away from any picture he
      // points at: node has no rectangles, every one is at 0, 0)
      await start();
      const m0 = G.save.stars, lv0 = G.save.games.lv[K]?.lv;
      T.busy = false; T.turn = 0;
      for (let i = 0; i < 14; i++) ev('pointerdown', T.board, 5, { clientX: -50, clientY: -50 });
      T.right(); for (let i = 0; i < 8; i++) T.wrong(); T.finish();
      r.mash = { s0: m0, stars: G.save.stars, sig: T.state.lastSig, lv0, lv: G.save.games.lv[K]?.lv, phase: T.state.phase };
      until(() => T.state.phase === 'menu', 20);
      // …and a lucky mash: fast taps, some while it was not his turn, every answer right and quick (a calm game like it
      // would move him up: the random rule alone keeps him down; the browser's mash above moves down on its wrong answers)
      await start();
      const l0 = G.save.stars, lw0 = G.save.games.lv[K]?.lv;
      T.busy = true; for (let i = 0; i < 4; i++) ev('pointerdown', T.board, 5, { clientX: -50, clientY: -50 });
      T.busy = false; T.turn = 0;
      for (let i = 0; i < 14; i++) ev('pointerdown', T.board, 5, { clientX: -50, clientY: -50 });
      for (let i = 0; i < 3; i++) T.right();
      T.progress(3, 3); T.finish();
      r.lucky = { s0: l0, stars: G.save.stars, sig: T.state.lastSig, lv0: lw0, lv: G.save.games.lv[K]?.lv, phase: T.state.phase };
      until(() => T.state.phase === 'menu', 20);
      // why he left: the idle sweep, the ✕
      await start();
      T.idle = 999; until(() => T.state.phase === 'menu', 10);
      r.sweep = T.state.lastSig?.left;
      await start();
      T.right(); T.right(); G.hud.xPress();
      r.x = T.lastSig?.left;
    } finally { P.skill = keep; }
    rows.push(r);
  }
  check('games lab · the table: a game alone reports right, wrong and progress (one shared row of rings: 3, one on; where it sits on the board is a browser step); a game with a skill spec gets its rung from the shared rule; no progress for a while gives a hint (the progress clock: about its 2 s after the last right step, before any hint of the game\'s own)',
    rows.every((r) => r.p0?.rung === 0 && r.p0.rec && r.p0.rings === 3 && r.p0.on === 1 && r.p0.sig?.right === 1 && r.p0.sig.wrong === 1 && r.stuck?.hints >= 1 && r.stuck.active <= 3), rows.map(({ seed, p0, stuck }) => ({ seed, p0, stuck })));
  check('games lab · the table: a game alone finished calmly moves his level and pays a star; tapped at random it still ends in the party but pays no star and never moves him up (a mash at chance, and a lucky one: every answer right)',
    rows.every(({ calm, mash, lucky }) => calm?.sig?.done && calm.sig.left === 'finished' && !calm.sig.random && calm.stars === calm.s0 + 1 && calm.lv > 0
      && [mash, lucky].every((m) => m?.sig?.random && m.phase === 'end' && m.stars === m.s0 && m.lv <= m.lv0)),
    rows.map(({ seed, calm, mash, lucky }) => ({ seed, calm: calm && { ...calm, sig: calm.sig && { done: calm.sig.done, left: calm.sig.left, random: calm.sig.random } }, ...Object.fromEntries([['mash', mash], ['lucky', lucky]].map(([k, m]) => [k, m && { ...m, sig: m.sig && { random: m.sig.random, why: m.sig.why } }])) })));
  check('games lab · the table: why he left is measured: the idle sweep, the ✕', rows.every((r) => r.sweep === 'sweep' && r.x === 'x'), rows.map(({ seed, sweep, x }) => ({ seed, sweep, x })));
}
