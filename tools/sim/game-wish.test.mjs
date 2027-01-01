// Game wishes and the games' cap (#217, notes/games/rewards.md, notes/games/pt3/economy.md R1 "What to test (with the
// release)"), in his own park (his-park: three dinosaurs, memory, who is it and hide and seek). A dinosaur asks for a game
// he has, at most once per 10 minutes of park play, never in a visit's first 2 minutes (a visit starts again after ten
// minutes away), at night, with a box flying or waiting, on the way elsewhere, with a nest waiting, before the games
// button or in the games lab, one wish pick in 10 when it may (never over a sleepy wish), never the game asked for last;
// a tap on its bubble opens the table with that dinosaur seated and that game glowing; the wish rests at the table and in
// the asker's close-up; finished and played well, the wish is done (a star and 2 growth for the one that asked, the cap
// refilled) instead of the game's own star; played through badly but not at random, a try: done too (#239), also most of
// it played and then left, the ✕ just after its last move, hide and seek's five minutes run out with finds of his own;
// left early, walked away, mashed through at random, or finished by the friend's steps (or the pops) while he touched
// nothing: nothing, and the wish goes (maybe he does not like the game); another game: the wish runs on in the park. Free games pay a star and a growth point three times, then nothing (growth too) until a wish is done;
// two hours at the table bring no egg closer (every egg clock is park play).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { boxes, press, quickFirst, right } from './lib-lessons.mjs';
import { useSoftPixels } from './lib-hide.mjs';
hushConsole();
await useSoftPixels();
const { GAME_WISH_GAP, GAME_WISH_IN } = await import('../../src/dino/wishes.js');
const { stageForXp } = await import('../../src/dino/growth.js');
const SK = await import('../../src/dino/skill.js');
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));
const r2 = (x) => +(+x).toFixed(2);
const ON = (k) => !process.env.PART || process.env.PART.split(',').includes(String(k));
const BABY_RATE = [1.5, 0.8, 0.6, 0.5]; // (src/game.js: a baby's growth, by how many came before it)

/** His park, the game's own wishes off (a test asks by hand), everything that could come in between switched off. */
async function park(seed) {
  const H = await makeGame({ scenario: 'his-park', seed, w: 1000, h: 640, edit: (s) => { s.games = {}; s.fresh = []; s.learn = { table: 2, gamePick: 2, card: 2, gWhois: 2, gHide: 2 }; } });
  const { G } = H;
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  H.step(0.5); G.coach.ready();
  return H;
}
const dino = (G, id) => G.actors.find((a) => a.data.id === id);
const xps = (G) => Object.fromEntries(G.actors.map((a) => [a.data.id, a.data.xp]));
/** What one growth point is worth for this dinosaur now (G.reward: a baby's rate). */
const rate = (G, a) => (stageForXp(a.data.xp ?? 0) === 0 ? BABY_RATE[Math.min(3, G.save.dinos.filter((d) => d.id < a.data.id).length)] : 1);
/** Dinosaur a asks for game k, by hand (the wish never acts by itself meanwhile); its picture made first, as the park does. */
function ask(H, a, k) {
  const { G } = H, W = G.wishes;
  for (const x of [...W.list]) W._end(x, false, true);
  a.stop(); a.pos.set(0, 0, -0.2); a.setState('idle'); a.idleFor = 30;
  const w = W.start(a, 'game', k); if (w) w.actT = 1e9;
  return w;
}
/** A finger on its bubble (where the page draws it): "show me". Returns whether the bubble was there to tap. */
function tapBubble(H, a) {
  const { G } = H;
  if (!H.until(() => G.fx.bubbles.some((b) => b.actor === a && b.sr > 0), 4)) { G.wishes.showMe(a); return false; }
  const b = G.fx.bubbles.find((q) => q.actor === a && q.sr > 0);
  H.ev('pointerdown', b.sx, b.sy, 51); H.clock.t += 80; H.ev('pointerup', b.sx, b.sy, 51);
  return true;
}
const atMenu = async (H) => (await H.untilAsync(() => H.G.table.root?.querySelector('.ggame') && H.G.table.root.dataset.phase === 'menu', 10)) && (boxes(H.G.table), true);
/** Who is it played through, the right picture each round (the dig opened by the friend's pawful); `bad`: that many rounds a wrong picture first (not played well, #214, yet no random tapping). */
function whoisThrough(H, bad = 0, stop = null) {
  const { G, until, step } = H, T = G.table;
  for (let k = 0; k < 8; k++) {
    until(() => T.kind !== 'whois' || T.g.over || !T.g.cur?.done, 10);
    if (T.kind !== 'whois' || T.g.over) break;
    if (stop?.()) return 'stopped';
    const c = T.g.cur;
    if (c.dig && !c.on) until(() => !T.busy && T.plugin.help(T), 10);
    if (!until(() => T.g.cur === c && c.on && T.g.clock >= c.lockUntil, 20)) break;
    // (bad: a look first, then a wrong picture: a wrong pick, not a rushed one, whois-deal.js RUSH)
    if (bad-- > 0) { step(2); const no = c.cards.find((b) => b.dataset.sp !== c.R.target[0]); boxes(T); T.palmUntil = 0; press(H, no); step(2); until(() => T.g.cur === c && !T.busy && T.g.clock >= c.lockUntil, 10); }
    boxes(T); T.palmUntil = 0; press(H, right(T)); step(0.3);
    until(() => T.g.cur !== c || T.g.over, 10);
  }
  return until(() => T.root?.dataset.phase === 'menu', 30);
}
const whoisGame = (H, bad = 0, stop = null) => { quickFirst(); H.G.table.palmUntil = 0; H.G.table.start('whois'); return whoisThrough(H, bad, stop); };
/** A finger on the table beside the board (not on a piece): the table is not put away, yet nothing is played. */
const touchBeside = (H) => { const R = H.G.table.root, e = (t) => R.dispatchEvent(new H.win.PointerEvent(t, { bubbles: true, clientX: 4, clientY: 4, pointerId: 33, pointerType: 'touch', buttons: t === 'pointerup' ? 0 : 1 })); e('pointerdown'); H.clock.t += 80; e('pointerup'); };
/** Memory with a card a second and a half into each of his turns, remembering every card (a calm game), or mashed (a card every 0.15 s, its turns too). */
function memoryGame(H, how) {
  const { G } = H, T = G.table, phase = () => T.root?.dataset.phase;
  T.palmUntil = 0; T.start('memory'); boxes(T);
  const pick = () => { const g = T.g, up = g.up[0], i = up == null ? g.cards.findIndex((_, j) => !g.gone[j]) : g.faces.findIndex((f, j) => j !== up && !g.gone[j] && f === g.faces[up]); return g.cards[i]; };
  let z = 7; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 2000 && phase() === 'memory'; k++) {
    if (how === 'mash') { const d = T.g.cards.filter((_, i) => !T.g.gone[i]); if (d.length) { T.palmUntil = 0; press(H, d[Math.floor(rnd() * d.length)]); } H.step(0.15); continue; }
    if (!H.until(() => phase() !== 'memory' || (T.turn === 0 && !T.busy), 20) || phase() !== 'memory') break;
    H.step(1.5); const c = pick(); if (c) { T.palmUntil = 0; press(H, c); } H.step(0.3);
  }
  return H.until(() => phase() === 'menu', 30);
}

// ---------------------------------------------------------------------------------------------------- 1. when one may come
if (ON(1)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, a = dino(G, 2), r = { seed };
    for (let i = 0; i < 5; i++) { W._games(); H.step(1.1); } // (the bubbles' pictures, one a call)
    W.sessT = GAME_WISH_IN + 60; S.games.wishAt = null;
    r.can = W._can('game');
    W.sessT = GAME_WISH_IN - 5; r.early = W._can('game'); W.sessT = GAME_WISH_IN + 60;
    G.night = true; r.night = W._can('game'); G.night = false;
    const P = G.present; G.present = { box: true }; r.box = W._can('game'); G.present = P;
    G.presentFlying = true; r.flying = W._can('game'); G.presentFlying = null;
    G.travelling = true; r.away = W._can('game'); G.travelling = false;
    G.here.pending = { kind: 'egg', sp: ['triceratops'] }; r.nest = W._can('game'); G.here.pending = null;
    const ob = S.open.games; delete S.open.games; r.noButton = W._can('game'); S.open.games = ob;
    // back after ten minutes away: a new visit, its first 2 minutes again (after one minute: the same visit)
    try { H.win.location.reload = () => {}; } catch { /* (the page's own) */ }
    G.hiddenAt = Date.now() - 60e3; H.win.document.dispatchEvent(new H.win.Event('visibilitychange')); r.short = W._can('game');
    G.hiddenAt = Date.now() - 11 * 60e3; H.win.document.dispatchEvent(new H.win.Event('visibilitychange')); r.resumed = W._can('game'); W.sessT = GAME_WISH_IN + 60;
    const L = G.labOn; G.labOn = (k) => k === 'games' || L.call(G, k); r.lab = W._can('game'); G.labOn = L;
    // one starts: its game, its picture in the bubble; the next waits GAME_WISH_GAP of play
    const w = ask(H, a, null);
    r.kind = w?.kind; r.item = w?.item; r.pic = !!w?.icon && w.icon === W.pics.get(w.item)?.pic; r.at = S.games.wishAt === S.playT;
    W._end(w, false, true);
    S.playT += GAME_WISH_GAP - 1; r.soon = W._can('game');
    S.playT += 2; r.later = W._can('game');
    // one wish pick in ten: a low die gives a game wish, a high one not
    const R = Math.random, pickWith = (v) => { for (const x of [...W.list]) W._end(x, false, true); for (const d of G.actors) d.wishAt = -1e9; S.games.wishAt = null; Math.random = () => v; const q = W._next(); Math.random = R; const k = q?.kind; if (q) W._end(q, false, true); return k; };
    r.low = pickWith(0.05); r.high = pickWith(0.5);
    // a sleepy wish that may come comes (the game wish never takes its place)
    const sl = [W.dayT, W.slept]; W.dayT = 300; W.slept = false; r.sleepy = pickWith(0.05); [W.dayT, W.slept] = sl;
    // not the same game twice in a row (he has three)
    const ks = []; for (let i = 0; i < 6; i++) { S.games.wishAt = null; const q = ask(H, a, null); ks.push(q?.item); if (q) W._end(q, false, true); }
    r.ks = ks.join(' '); r.twice = ks.some((k, i) => i > 0 && k === ks[i - 1]);
    // (the die on the middle one, and that one asked last: another)
    const all = W._games(), R1 = Math.random; S.games.wishAt = null; S.games.wishK = all[1]; Math.random = () => 0.5;
    const q2 = ask(H, a, null); Math.random = R1; r.mid = { last: all[1], got: q2?.item }; if (q2) W._end(q2, false, true);
    // the only picture ready is the game asked for last (a page's first minute: one picture a call): no game wish this time
    W.pics = undefined; W._games(); H.step(1.1); const one = W._games();
    S.games.wishK = one[0]; S.games.wishAt = null;
    r.only = { ready: one.join(' '), can: W._can('game'), pick: pickWith(0.05) };
    r.ok = r.can && !r.early && !r.night && !r.box && !r.flying && !r.away && !r.nest && !r.noButton && r.short && !r.resumed && !r.lab && r.kind === 'game' && G.table.games().includes(r.item) && r.pic && r.at && !r.soon && r.later
      && r.low === 'game' && r.high !== 'game' && r.sleepy === 'sleepy' && !r.twice && all.length === 3 && r.mid.got && r.mid.got !== r.mid.last && one.length === 1 && !r.only.can && r.only.pick !== 'game';
    rows.push(r);
  }
  check('game wishes (#217): one may come in his park after 2 minutes of the visit (again after ten minutes away), with a game picture in its bubble; never at night, with a box flying or waiting, on the way elsewhere, with a nest waiting here, before the games button, or in the games lab; the next not within 10 minutes of play; one wish pick in ten, never over a sleepy wish; never the same game twice in a row (with only that one ready: none)',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 2. the bubble, the table, the pay
if (ON(2)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 3), r = { seed };
    S.games.stars = 0; // (the cap spent on free games: a wish pays all the same)
    const w = ask(H, a, 'whois'), x0 = xps(G), s0 = S.stars, n0 = S.wishes ?? 0, k = rate(G, a);
    r.bubble = tapBubble(H, a);
    r.menu = await atMenu(H);
    r.mode = G.mode; r.seated = T.actor === a;
    r.asks = [...T.root.querySelectorAll('.ggame.ask')].map((e) => e.dataset.game).join(' '); r.again = T.root.querySelectorAll('.ggame.again').length;
    // it rests at the table: half a minute at the menu, the wish as it was
    const age = w.age; H.until(() => { T.idle = 0; return false; }, 30);
    r.rests = W.of(a) === w && w.age === age;
    r.fin = whoisGame(H); r.star = T.lastSig?.star;
    const x1 = xps(G);
    r.stars = S.stars - s0; r.grew = r2(x1[3] - x0[3]); r.want = r2(2 * k); r.others = x1[1] === x0[1] && x1[2] === x0[2];
    r.cap = S.games.stars; r.gone = !W.of(a); r.wishes = (S.wishes ?? 0) - n0;
    // the next game, no wish now: the cap is full again, its own star
    const s1 = S.stars; whoisGame(H); r.next = S.stars - s1;
    // the games button answers a game wish too: another one asks (memory); the button, not its bubble: that one sits down, its game glows
    G.closeTable(); H.until(() => G.mode === 'play', 5); H.step(1);
    const b = dino(G, 2); ask(H, b, 'memory'); G.save.games.with = 2; // (the last one he played with: never the button's random pick)
    G.hud.gamesBtn.hidden = false; G.openTable(null, 'park'); await atMenu(H);
    r.button = { seated: T.actor === b, asks: [...T.root.querySelectorAll('.ggame.ask')].map((e) => e.dataset.game).join(' ') };
    r.ok = r.bubble && r.menu && r.mode === 'table' && r.seated && r.asks === 'whois' && r.again === 0 && r.rests && r.fin && r.star && r.stars === 1 && r.grew === r.want && r.others && r.cap === null && r.gone && r.wishes === 1 && r.next === 1
      && r.button.seated && r.button.asks === 'memory';
    rows.push(r);
  }
  check('a game wish: a tap on its bubble opens the table with that dinosaur seated and its game glowing (no other); the wish rests there; finished, played well: exactly a star and 2 growth for it (a baby\'s rate), nobody else, the cap refilled (the cap was spent: paid all the same), the wish done; the next game pays its own star; the games button seats one that asks for a game, its game glowing',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 3. no try, a try (#239)
// A game wish asks him to play that game (the owner, #239: "If he at least reasonably tried he gets a star. If he didn't
// play it, got bored or something, it should go away. Maybe he does not like the game"). Left a few seconds in: nothing
// paid and the wish gone (no bubble back in the park); asked again, mashed through (random play): nothing, gone; who is
// it asked, played through with wrong picks (not played well, #214, not random): the wish done, a star and 2 growth; a
// calm memory asked: done
if (ON(3)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 2), r = { seed };
    const x0 = xps(G), s0 = S.stars, paid = () => ({ stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), gone: !W.of(a) });
    ask(H, a, 'memory');
    tapBubble(H, a); await atMenu(H);
    T.palmUntil = 0; T.start('memory'); H.step(5);
    G.hud.xPress(); r.menu = H.until(() => !T.kind, 3); // (the game left: its menu, or the park)
    if (G.mode === 'table') G.closeTable(); H.until(() => G.mode === 'play', 5); H.step(1);
    r.left = { ...paid(), mode: G.mode, bubble: G.fx.bubbles.some((b) => b.actor === a) };
    // asked again: memory mashed through (random play): the party, nothing paid, the wish gone
    ask(H, a, 'memory'); tapBubble(H, a); await atMenu(H);
    r.seated = T.actor === a;
    r.mashed = memoryGame(H, 'mash'); r.random = !!T.lastSig?.random;
    r.mash = paid();
    // who is it asked: two wrong pictures on the way, through to the end: not played well, yet a try: the wish done
    const ww = ask(H, a, 'whois'); r.asked = ww?.item; tapBubble(H, a); await atMenu(H); const e1 = 2 * rate(G, a);
    r.whois = whoisGame(H, 2); const sw = T.lastSig; r.sw = { done: sw?.done, good: sw?.good, random: sw?.random, err: sw?.err, why: sw?.why, right: sw?.right, well: sw?.well };
    r.tried = paid();
    // a calm memory asked: paid
    ask(H, a, 'memory'); tapBubble(H, a); await atMenu(H); const e2 = 2 * rate(G, a);
    r.calm = memoryGame(H, 'calm');
    r.paid = paid();
    r.ok = r.menu && r.left.stars === 0 && r.left.xp === 0 && r.left.gone && r.left.mode === 'play' && !r.left.bubble && r.seated && r.mashed && r.random && r.mash.stars === 0 && r.mash.xp === 0 && r.mash.gone
      && r.asked === 'whois' && r.whois && r.sw.done && r.sw.good === false && !r.sw.random && r.tried.stars === 1 && r.tried.xp === r2(e1) && r.tried.gone
      && r.calm && r.paid.stars === 2 && r.paid.xp === r2(e1 + e2) && r.paid.gone;
    rows.push(r);
  }
  check('a game wish is a game he plays with a reasonable try (#239): left a few seconds in, nothing paid and the wish gone (no bubble back in the park); mashed through at random, nothing and gone; played through with wrong picks (not played well, not random), the wish done (a star and 2 growth); a calm game, done',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 4. hide and seek asked for
if (ON(4)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 2), r = { seed };
    const w = ask(H, a, 'hide'), x0 = xps(G), s0 = S.stars;
    const P = () => G.parkGame, tap = ([x, y]) => { H.ev('pointerdown', x, y); H.ev('pointerup', x, y); };
    const paid = () => ({ stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), wish: W.of(a) === w });
    const start = async () => { tapBubble(H, a); await atMenu(H); T.palmUntil = 0; T.start('hide'); return H.until(() => P()?.phase === 'seek', 60); };
    // (each round: a tap on a hider a tap finds, 0.6 s apart, as a child who sees them; one nobody can find yet: a second's wait.
    // Played badly: first a dozen taps on the bare grass, slowly (not random tapping: more than 4 taps a find, hide.js well))
    const finds = (g, h, x, y) => g._finds(h, x, y);
    const point = (g, h) => { const s = H.spotOn(h.a); if (s && finds(g, h, ...s)) return s; const b = g._bit(h); return b ? [b.x, b.y] : null; };
    const grass = (g) => { for (let y = 600; y > 200; y -= 37) for (let x = 60; x < 940; x += 43) if (!g._spotAt(x, y) && !G.pickActor(G._ray(x, y), G.actors)) return [x, y]; return null; };
    const play = (bad) => {
      for (let round = 1; round <= 3; round++) {
        if (!H.until(() => P()?.round === round && P().phase === 'seek', 60)) break;
        H.step(1);
        if (bad) for (let i = 0; i < 12 && P()?.phase === 'seek'; i++) { const p = grass(P()); if (p) tap(p); H.step(0.7); }
        for (let i = 0; i < 90 && P()?.round === round && P().phase === 'seek'; i++) {
          const g = P(), p = g.hiders.filter((q) => !q.found).map((h) => point(g, h)).find(Boolean);
          if (p) { tap(p); H.step(0.6); } else H.step(1);
        }
      }
      return H.until(() => !P(), 60);
    };
    // left in round 1 (the ✕): nothing, the wish gone (#239: no try)
    r.seek = await start(); H.step(2); G.hud.xPress(); H.until(() => !P(), 30); H.step(1);
    r.left = { ...paid(), gone: !W.of(a), done: T.lastSig?.done };
    // asked again, played through badly (not played well, not random): a try, the wish done (#239)
    const w2 = ask(H, a, 'hide'), e1 = 2 * rate(G, a);
    await start(); r.asks = [...(T.root?.querySelectorAll('.ggame.ask') ?? [])].length;
    r.badEnd = play(true); H.step(1);
    r.bad = { stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), gone: !W.of(a), done: T.lastSig?.done, star: T.lastSig?.star, well: T.lastSig?.well, random: T.lastSig?.random, wish: T.lastSig?.wish, w2: !!w2 };
    // asked again, played through well: the wish done
    const w3 = ask(H, a, 'hide'), e2 = 2 * rate(G, a); r.w3 = !!w3;
    tapBubble(H, a); await atMenu(H);
    r.asks = [...(T.root?.querySelectorAll('.ggame.ask') ?? [])].map((e) => e.dataset.game).join(' ');
    T.palmUntil = 0; T.start('hide');
    r.end = play(false);
    const s = T.lastSig; r.done = s?.done; r.star = s?.star; r.sigWish = s?.wish;
    r.stars = S.stars - s0; r.grew = r2(xps(G)[2] - x0[2]); r.gone = !W.of(a); r.wishW = w.kind;
    r.ok = r.seek && r.left.done === false && r.left.stars === 0 && r.left.xp === 0 && r.left.gone && r.badEnd && r.bad.w2 && r.bad.done && r.bad.star === false && !r.bad.random && r.bad.stars === 1 && r.bad.xp === r2(e1) && r.bad.gone && r.bad.wish === true
      && r.w3 && r.asks === 'hide' && r.end && r.done && r.star && r.sigWish === true && r.stars === 2 && r.grew === r2(e1 + e2) && r.gone;
    rows.push(r);
  }
  check('a game wish for hide and seek: left in round 1, nothing and the wish gone (#239); asked again, played through badly (a dozen taps on the grass each round: not played well, not random), a try: the wish done (a star and 2 growth); the table glows it; asked again, played through in the park, well: the wish done',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 5. the cap
if (ON(5)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 1), b = dino(G, 3), r = { seed };
    S.games.stars = null;
    G.openTable(a, 'park'); await atMenu(H);
    r.seated = T.actor === a;
    const pays = [];
    for (let i = 0; i < 4; i++) { const s0 = S.stars, x0 = xps(G); whoisGame(H); const x1 = xps(G); pays.push(`${S.stars - s0}/${r2(x1[1] - x0[1])}/${r2(x1[2] + x1[3] - x0[2] - x0[3])}`); }
    r.pays = pays.join(' ');
    // a wish done in the park (a cuddle): the cap is full again
    G.closeTable(); H.until(() => G.mode === 'play', 5);
    const w = W.start(b, 'cuddle'); r.cuddle = !!w && W.did(b, 'cuddle'); r.refilled = S.games.stars === null;
    G.openTable(a, 'park'); await atMenu(H);
    const s0 = S.stars, x0 = xps(G)[1]; whoisGame(H); r.after = `${S.stars - s0}/${r2(xps(G)[1] - x0)}`;
    r.ok = r.seated && r.pays === '1/1/0 1/1/0 1/1/0 0/0/0' && r.cuddle && r.refilled && r.after === '1/1';
    rows.push(r);
  }
  check('the cap (#217): free games played well pay a star and a growth point to the friend three times, the fourth nothing (no star, no growth); a wish done in the park refills it',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 6. two hours at the table
if (ON(6)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, S = G.save, T = G.table, a = dino(G, 1), r = { seed };
    S.games.stars = null;
    const clocks = () => ({ playT: S.playT, eggAt: S.eggAt ?? null, growAt: S.growAt ?? null, babyAt: S.dinos.map((d) => d.babyAt ?? null).join(','), sessT: G.wishes.sessT, dayT: G.wishes.dayT });
    const c0 = clocks(), x0 = xps(G), s0 = S.stars, t0 = G.time;
    G.openTable(a, 'park'); await atMenu(H);
    let games = 0;
    for (let i = 0; i < 6; i++) games += whoisGame(H) ? 1 : 0;
    // and the rest of two hours at the menu, touched now and then (the table never closes by itself)
    while (G.time - t0 < 7200) { T.idle = 0; G.step(1); H.clock.t += 1000; }
    r.mode = G.mode; r.games = games;
    const c1 = clocks(), x1 = xps(G);
    r.clocks = JSON.stringify(c0) === JSON.stringify(c1) ? 'same' : { c0, c1 };
    r.grew = r2(Object.keys(x1).reduce((s, k) => s + (x1[k] - x0[k]), 0)); r.stars = S.stars - s0; r.present = !!G.present;
    r.ok = r.mode === 'table' && games === 6 && r.clocks === 'same' && r.grew === 3 && r.stars === 3 && !r.present;
    rows.push(r);
  }
  check('two hours at the table (six games played well, the rest at the menu): every egg clock as it was (park play, the babies\' clocks, the visit\'s), 3 growth and 3 stars in all, no box',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 7. another game
if (ON(7)) {
  // a dinosaur asks for memory; at the table he plays who is it, well: that game pays its own star (the cap), the wish
  // runs on; then memory, well: the wish done
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 2), r = { seed };
    S.games.stars = null;
    const w = ask(H, a, 'memory'), x0 = xps(G), s0 = S.stars;
    tapBubble(H, a); await atMenu(H);
    r.seated = T.actor === a;
    r.fin = whoisGame(H); r.star = T.lastSig?.star;
    r.other = { stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), cap: S.games.stars, wish: W.of(a) === w };
    r.calm = memoryGame(H, 'calm');
    r.paid = { stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), cap: S.games.stars, wish: !W.of(a) };
    const k = rate(G, a);
    r.ok = r.seated && r.fin && r.star && r.other.stars === 1 && r.other.xp === r2(k) && r.other.cap === 2 && r.other.wish && r.calm && r.paid.stars === 2 && r.paid.xp === r2(3 * k) && r.paid.cap === null && r.paid.wish;
    rows.push(r);
  }
  check('a game wish for memory, and he plays who is it, well: that game pays its own star (one from the cap), the wish runs on; then memory, well: the wish done (the cap refilled)',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 8. in its close-up
if (ON(8)) {
  // a game wish cannot be answered in the asker's close-up (no games button there): it rests there, no bubble, its time
  // standing still (#135, as a sleepy wish); back in the park it runs on
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, a = dino(G, 2), r = { seed };
    const w = ask(H, a, 'memory');
    H.step(2); const age0 = w.age;
    G.select?.(a, true); r.open = G.openVisit(a); H.step(20);
    r.visit = { mode: G.mode, age: r2(w.age - age0), bubble: G.fx.bubbles.some((b) => b.actor === a && b.sr > 0), wish: W.of(a) === w };
    G.closeVisit(); H.until(() => G.mode === 'play', 5); const age1 = w.age; H.step(5);
    r.park = { age: r2(w.age - age1), wish: W.of(a) === w };
    r.ok = r.open && r.visit.mode === 'visit' && r.visit.age === 0 && !r.visit.bubble && r.visit.wish && r.park.age > 4 && r.park.wish;
    rows.push(r);
  }
  check('a game wish in the asker\'s close-up: it rests there (no bubble, its time standing still); back in the park it runs on',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 9. the edges of a try
// (the review of 53d4cef) A try needs his own play: memory he never touched, the friend's steps finishing it (a finger
// beside the board every 10 s keeps the table from being put away): the party, yet no try (nothing paid, the wish gone)
// and not played well (no free star either, #214); walked away (the table put away): gone; the ✕ in the moment between
// the last pair and the game's end: a finished game, the wish done; who is it asked, two of its three rounds played and
// then the ✕ (most of it played: 'tired'): the wish done
if (ON(9)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 2), r = { seed };
    const x0 = xps(G), s0 = S.stars, paid = () => ({ stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), gone: !W.of(a) });
    const phase = () => T.root?.dataset.phase;
    // memory untouched: the friend's steps finish it
    ask(H, a, 'memory'); tapBubble(H, a); await atMenu(H);
    T.palmUntil = 0; T.start('memory'); boxes(T);
    for (let k = 0; k < 90 && phase() === 'memory'; k++) { H.step(10); if (phase() === 'memory') touchBeside(H); }
    r.helpedEnd = H.until(() => phase() === 'menu', 30);
    const sh = T.lastSig; r.sh = { done: sh?.done, helped: sh?.helped, acts: sh?.acts, good: sh?.good, random: sh?.random, left: sh?.left };
    r.untouched = paid();
    // walked away: the table puts the game away
    ask(H, a, 'memory'); tapBubble(H, a); await atMenu(H);
    T.palmUntil = 0; T.start('memory'); H.step(3); T.idle = 1e3; // (as long past SWEEP without a touch)
    r.swept = H.until(() => T.kind !== 'memory', 5); r.sweepLeft = T.lastSig?.left;
    r.away = paid();
    // the ✕ between the last pair and the game's end
    ask(H, a, 'memory'); tapBubble(H, a); await atMenu(H); const e1 = 2 * rate(G, a);
    T.palmUntil = 0; T.start('memory'); boxes(T);
    const over = () => !!T.g?.gone.every(Boolean);
    const pick = () => { const g = T.g, up = g.up[0], i = up == null ? g.cards.findIndex((_, j) => !g.gone[j]) : g.faces.findIndex((f, j) => j !== up && !g.gone[j] && f === g.faces[up]); return g.cards[i]; };
    for (let k = 0; k < 200 && phase() === 'memory' && !over(); k++) {
      if (!H.until(() => phase() !== 'memory' || over() || (T.turn === 0 && !T.busy), 20) || phase() !== 'memory' || over()) break;
      H.step(1.5); const c = pick(); if (c) { T.palmUntil = 0; press(H, c); } H.until(() => over() || T.turn !== 0 || T.busy, 0.5);
    }
    H.until(() => over() || phase() !== 'memory', 20);
    r.xAt = phase(); r.over = over(); G.hud.xPress(); H.until(() => !T.kind, 3);
    const sx = T.lastSig; r.sx = { done: sx?.done, left: sx?.left, random: sx?.random };
    r.xLast = paid();
    // who is it: two of its three rounds, then the ✕
    ask(H, a, 'whois'); tapBubble(H, a); await atMenu(H); const e2 = 2 * rate(G, a);
    // (a look of 6 s at each round, as a child who thinks: the level rule's QUICK s of play, skill.js)
    r.part = whoisGame(H, 0, () => { if (T._sig?.total && T._sig.done / T._sig.total >= 0.6) return true; H.step(6); return false; });
    r.partAt = T._sig ? r2(T._sig.done / T._sig.total) : null; G.hud.xPress(); H.until(() => !T.kind, 3);
    const sp = T.lastSig; r.sp = { done: sp?.done, left: sp?.left, progress: sp?.progress, how: sp?.how, acts: sp?.acts, active: sp?.active, random: sp?.random };
    r.tired = paid();
    // memory, most of its pairs taken (his and the friend's: a turn game reports no progress, its `share` does), then the ✕
    ask(H, a, 'memory'); tapBubble(H, a); await atMenu(H); const e3 = 2 * rate(G, a);
    T.palmUntil = 0; T.start('memory'); boxes(T);
    const share = () => (T.g ? T.g.gone.filter(Boolean).length / T.g.gone.length : 0);
    for (let k = 0; k < 200 && phase() === 'memory' && share() < 0.6; k++) {
      if (!H.until(() => phase() !== 'memory' || share() >= 0.6 || (T.turn === 0 && !T.busy), 20) || phase() !== 'memory' || share() >= 0.6) break;
      H.step(3); const c = pick(); if (c) { T.palmUntil = 0; press(H, c); } H.until(() => share() >= 0.6 || T.turn !== 0 || T.busy, 0.5);
    }
    r.mShare = r2(share()); r.mOver = over(); G.hud.xPress(); H.until(() => !T.kind, 3);
    const sm = T.lastSig; r.sm = { done: sm?.done, share: sm?.share, progress: sm?.progress, acts: sm?.acts, span: sm?.span, random: sm?.random };
    r.mTired = paid();
    r.ok = r.mShare >= 0.6 && !r.mOver && !r.sm.done && r.sm.share === r.mShare && !r.sm.random && r.mTired.stars === 3 && r.mTired.xp === r2(e1 + e2 + e3) && r.mTired.gone
      && r.helpedEnd && r.sh.done && r.sh.helped && r.sh.acts < 2 && r.sh.good === false && r.untouched.stars === 0 && r.untouched.xp === 0 && r.untouched.gone
      && r.swept && r.sweepLeft === 'sweep' && r.away.stars === 0 && r.away.gone
      && r.xAt === 'memory' && r.over && r.sx.done && r.sx.left === 'x' && !r.sx.random && r.xLast.stars === 1 && r.xLast.xp === r2(e1) && r.xLast.gone
      && r.part === 'stopped' && r.partAt >= 0.6 && r.partAt < 1 && !r.sp.done && r.sp.left === 'x' && r.sp.how === 'tired' && r.tired.stars === 2 && r.tired.xp === r2(e1 + e2) && r.tired.gone;
    rows.push(r);
  }
  check('a try is his own play (the review of 53d4cef): memory finished by the friend\'s steps while he touched nothing, no try (nothing, the wish gone) and not played well; walked away, gone; the ✕ between the last pair and the end, a finished game: done; who is it, two of three rounds and the ✕ (tired): done; memory, most pairs taken and the ✕: done',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 10. hide's five minutes
// Hide and seek asked for: the five minutes run out while he seeks (the pops end it, 'long'): with two finds of his own a
// try, the wish done; untouched (the hint ladder's pops found them all), no try, the wish gone; another that asked for it
// and hid in a game he played with the first (everybody hides): its wish done
if (ON(10)) {
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), { G } = H, W = G.wishes, S = G.save, T = G.table, a = dino(G, 2), r = { seed };
    const x0 = xps(G), s0 = S.stars, paid = () => ({ stars: S.stars - s0, xp: r2(xps(G)[2] - x0[2]), gone: !W.of(a) });
    const P = () => G.parkGame, tap = ([x, y]) => { H.ev('pointerdown', x, y); H.clock.t += 80; H.ev('pointerup', x, y); };
    const point = (g, h) => { const s = H.spotOn(h.a); if (s && g._finds(h, ...s)) return s; const b = g._bit(h); return b ? [b.x, b.y] : null; };
    const start = async () => { tapBubble(H, a); await atMenu(H); T.palmUntil = 0; T.start('hide'); return H.until(() => P()?.phase === 'seek', 60); };
    // two finds of his own, then the time is up
    ask(H, a, 'hide'); const e1 = 2 * rate(G, a);
    r.seek = await start(); H.step(1);
    let finds = 0;
    for (let i = 0; i < 90 && finds < 2 && P()?.phase === 'seek'; i++) {
      const g = P(), f0 = g.hiders.filter((q) => q.found).length, p = g.hiders.filter((q) => !q.found).map((h) => point(g, h)).find(Boolean);
      if (p) { tap(p); H.step(0.6); if (P()?.hiders.filter((q) => q.found).length > f0) finds++; } else H.step(1);
    }
    r.finds = finds;
    // (at least the round's 15 s of search, hide.js MIN_SEEK; the round may have ended with his finds: the next one)
    H.until(() => P()?.phase === 'seek' && P().t > 15.2, 60); if (P()) P().played = 299.9;
    r.end1 = H.until(() => !P(), 60); H.step(1);
    const s1 = T.lastSig; r.s1 = { left: s1?.left, acts: s1?.acts, random: s1?.random, wish: s1?.wish };
    r.tried = paid();
    // untouched: the time up, every hider popped up
    ask(H, a, 'hide');
    r.seek2 = await start();
    H.until(() => P()?.phase === 'seek' && P().t > 15.2, 60); if (P()) P().played = 299.9;
    r.end2 = H.until(() => !P(), 60); H.step(1);
    const s2 = T.lastSig; r.s2 = { left: s2?.left, acts: s2?.acts, random: s2?.random, wish: s2?.wish };
    r.none = paid();
    // another one asked, the table opened with the first: it hides too, so he played it with it
    const b = dino(G, 3); ask(H, b, 'hide'); const e3 = 2 * rate(G, b), xb = xps(G)[3], sb = S.stars;
    r.opened = G.openTable(a); await atMenu(H); T.palmUntil = 0; T.start('hide'); r.seek3 = H.until(() => P()?.phase === 'seek', 60);
    r.bHides = !!P()?.hiders.some((h) => h.a === b); r.friend3 = P()?.friend === a; H.step(1);
    let f3 = 0;
    for (let i = 0; i < 90 && f3 < 2 && P()?.phase === 'seek'; i++) {
      const g = P(), k0 = g.hiders.filter((q) => q.found).length, p = g.hiders.filter((q) => !q.found).map((h) => point(g, h)).find(Boolean);
      if (p) { tap(p); H.step(0.6); if (P()?.hiders.filter((q) => q.found).length > k0) f3++; } else H.step(1);
    }
    H.until(() => P()?.phase === 'seek' && P().t > 15.2, 60); if (P()) P().played = 299.9;
    r.end3 = H.until(() => !P(), 60); H.step(1);
    r.other = { stars: S.stars - sb, xp: r2(xps(G)[3] - xb), gone: !W.of(b), wish: T.lastSig?.wish };
    // …and left in round 1 with the ✕: its wish goes too (no try), nothing paid
    ask(H, b, 'hide'); const xb2 = xps(G)[3], sb2 = S.stars;
    G.openTable(a); await atMenu(H); T.palmUntil = 0; T.start('hide'); r.seek4 = H.until(() => P()?.phase === 'seek', 60);
    H.step(2); G.hud.xPress(); r.end4 = H.until(() => !P(), 30); H.step(1);
    r.otherLeft = { stars: S.stars - sb2, xp: r2(xps(G)[3] - xb2), gone: !W.of(b), wish: T.lastSig?.wish };
    r.ok = r.seek4 && r.end4 && r.otherLeft.stars === 0 && r.otherLeft.xp === 0 && r.otherLeft.gone && r.otherLeft.wish === false
      && r.opened && r.seek3 && r.bHides && r.friend3 && r.end3 && r.other.stars === 1 && r.other.xp === r2(e3) && r.other.gone && r.other.wish === true
      && r.seek && r.finds === 2 && r.end1 && r.s1.left === 'long' && r.s1.acts >= 2 && !r.s1.random && r.s1.wish === true && r.tried.stars === 1 && r.tried.xp === r2(e1) && r.tried.gone
      && r.seek2 && r.end2 && r.s2.left === 'long' && r.s2.acts === 0 && r.s2.wish === false && r.none.stars === 1 && r.none.xp === r2(e1) && r.none.gone;
    rows.push(r);
  }
  check('hide and seek asked for, the five minutes run out while he seeks: with two finds of his own a try (the wish done); untouched (the pops found them all), no try (the wish gone); one that hid in it, asked while he played with another: its wish done, and gone when he left in round 1',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 11. the rule's cases
// SK.triedWish and the played-well gate on the games' signals, the cases of the reviews of 53d4cef and 8fda496 (the
// numbers from their probes): what a try is, game by game
if (ON(11)) {
  const cases = [
    ['the song\'s kind end at a toddler\'s pace: two tunes copied, the third missed three times', { done: true, failed: true, acts: 8, tries: 0, right: 7, progress: 0.67, active: 9.1, span: 36 }, true],
    ['the song\'s kind end for a first-timer: eight tries and a miss, no note right', { done: true, failed: true, acts: 1, tries: 8, right: 0, progress: 0, active: 9, span: 46 }, true],
    ['the song\'s kind end mashed: three wrong stones in ten seconds', { done: true, failed: true, acts: 3, tries: 0, right: 0, progress: 0, active: 2, span: 10 }, false],
    ['the song\'s kind end mashed, a right note by luck (one stone in three)', { done: true, failed: true, acts: 4, tries: 0, right: 1, progress: 0, active: 3, span: 13 }, false],
    ['spot the difference, one of two found by him, the friend the other', { done: true, helped: true, acts: 1, right: 1, active: 70 }, true],
    ['the friend\'s steps, his one step a wrong one', { done: true, helped: true, acts: 1, right: 0, active: 70 }, false],
    ['memory with the friend\'s steps, one go of his (a pair missed)', { done: true, helped: true, turns: true, acts: 2, right: 0, span: 150 }, true],
    ['the friend\'s steps, one step of his in 4 s of play', { done: true, helped: true, acts: 1, right: 1, active: 4 }, false],
    ['memory finished by the friend\'s steps, untouched', { done: true, helped: true, acts: 0, turns: true, span: 200, active: 15 }, false],
    ['who is it finished by the ladder, untouched', { done: true, helped: true, acts: 0, active: 30 }, false],
    ['finished by him, quickly', { done: true, acts: 3, active: 5 }, true],
    ['finished at random', { done: true, acts: 20, active: 30, random: true }, false],
    ['hide and seek\'s five minutes, untouched', { left: 'long', acts: 0, active: 20 }, false],
    ['hide and seek\'s five minutes, two finds of his', { left: 'long', acts: 2, active: 60 }, true],
    ['memory, three of four pairs taken, then the ✕', { left: 'x', acts: 10, turns: true, span: 120, progress: 0, share: 0.75 }, true],
    ['memory, a third of its pairs taken, then the ✕', { left: 'x', acts: 6, turns: true, span: 60, progress: 0, share: 0.33 }, false],
    ['who is it, two of three rounds, then the ✕', { left: 'x', acts: 2, active: 14, progress: 0.67 }, true],
    ['who is it, two of three rounds in 6 s, then the ✕', { left: 'x', acts: 2, active: 6, progress: 0.67 }, false],
    ['walked away at nine tenths', { left: 'sweep', acts: 12, active: 90, progress: 0.9 }, false],
    ['the night at nine tenths', { left: 'night', acts: 12, active: 90, progress: 0.9 }, false],
  ];
  const rows = cases.map(([what, sig, want]) => ({ what, want, got: SK.triedWish(sig) })).map((r) => ({ ...r, ok: r.got === r.want }));
  check('a try, case by case (the reviews of 53d4cef and 8fda496): the song\'s kind end is his try (a tune copied, or the tunes played to him again and again) unless mashed in seconds (a lucky note too), one find of his with the friend\'s help is a try (one wrong tap is not), untouched is none, most of a memory\'s pairs then the ✕ is a try',
    rows.every((x) => x.ok), show(rows));
  // played well (#214): a game the friend's steps finished with none of his own is not; one of his own is (decision 4)
  const good = (sig) => SK.playedWell({ ...sig }, null);
  const pw = [
    { what: 'helped, one find of his', got: good({ done: true, helped: true, acts: 1, right: 1 }), want: true },
    { what: 'helped, untouched', got: good({ done: true, helped: true, acts: 0, right: 0 }), want: false },
    { what: 'helped, one wrong pick of his, the right ones the friend\'s', got: good({ done: true, helped: true, acts: 1, right: 0 }), want: false },
    { what: 'a turn game helped, moves of his', got: good({ done: true, helped: true, turns: true, acts: 3, right: 0 }), want: true },
    { what: 'by him', got: good({ done: true, acts: 4 }), want: true },
  ].map((r) => ({ ...r, ok: r.got === r.want }));
  check('played well is his own: a game the friend\'s steps finished while he touched nothing is not played well (no free star, no prize count); one right step of his with the friend\'s help is (one wrong one is not)',
    pw.every((x) => x.ok), show(pw));
}
