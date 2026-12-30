// The games' prizes (#217 decision 3; src/prizes.js, ui/prize.js; notes/games/rewards.md "What was built"), in his own
// park with every table game (lib-lessons table()). Each game played well counts (save.games.well: the pay's gate,
// finished, not tapped at random); a game tapped at random or left does not. The tenth brings that game's prize, once
// ever: in a box on the board that opens with a tap or by itself, a wearable onto the friend he played with (and into the
// dress-up box), a decoration to the places pocket; no star and no growth of its own. It is his the moment it is decided
// (stored at once: a reload before the box opens loses nothing). A second ten gives nothing; at most one in a visit (one
// owed waits for its next game played well in a later visit); only into a pocket he has. Hide and seek's comes over the
// park. Cut short (the ✕, night, another friend), the wearable goes on at once. The ✕ during the finale counts as finished.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { table, boxes, press, quickFirst, right } from './lib-lessons.mjs';
import { useSoftPixels } from './lib-hide.mjs';
import { spy } from './lib-story.mjs';
hushConsole();
await useSoftPixels();
const { PRIZES, PRIZE_AT } = await import('../../src/prizes.js');
const { PRIZE_LAND, PRIZE_SELF, PRIZE_SHOW } = await import('../../src/ui/prize.js');
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));
check('the owner\'s number: a game\'s prize after ten of it played well (#217 decision 3: "after 10 games of that kind played well (not the third)")', PRIZE_AT === 10, PRIZE_AT);
const ON = (k) => !process.env.PART || process.env.PART.split(',').includes(String(k));

/** His park at the table with the T. rex (id 1), the counts set (well: { game: n }) and the save edited further. */
async function park(seed, well = {}, edit = null) {
  const H = await table(seed, { learn: { table: 2, gamePick: 2, card: 2, gWhois: 2, gHide: 2, gTtt: 2, gJigsaw: 2, gC4: 2 }, edit: (s) => { s.games = { well: { ...well } }; edit?.(s); } });
  return H;
}
const dino = (G, id) => G.actors.find((a) => a.data.id === id);
const W = (G, k) => G.save.games.well?.[k] ?? 0;
/** What the page stored, read as a reload reads it (no persist first: what was stored when it was decided). */
const stored = (H) => { const S = H.win.localStorage; for (let i = 0; i < S.length; i++) { const k = S.key(i); if (/^my-dino-save-v1/.test(k)) return JSON.parse(S.getItem(k)); } return null; };
const atMenu = async (H) => (await H.untilAsync(() => H.G.table.root?.querySelector('.ggame') && H.G.table.root.dataset.phase === 'menu', 15)) && (boxes(H.G.table), true);
/** The table's phase and the prize's box, every step until fn() (a watch for a menu showing under a box still there). */
function watch(H, fn, sec) {
  const { G } = H, seen = { under: false, boxEl: false, steps: [] };
  const ok = H.until(() => {
    const st = G.prizeBox.state?.step ?? null;
    if (st && G.table.root?.dataset.phase === 'menu') seen.under = true;
    if (G.hud.root.querySelector('.prizebox')) seen.boxEl = true;
    if (seen.steps.at(-1) !== st) seen.steps.push(st);
    return fn();
  }, sec);
  return { ok, ...seen };
}
/** Memory played calmly to its end (every card remembered, a card 1.5 s into each of his turns), or mashed (a card every 0.15 s); stops at its end. */
function memory(H, how = 'calm') {
  const { G } = H, T = G.table, phase = () => T.root?.dataset.phase;
  T.palmUntil = 0; T.start('memory'); boxes(T);
  const pick = () => { const g = T.g, up = g.up[0], i = up == null ? g.cards.findIndex((_, j) => !g.gone[j]) : g.faces.findIndex((f, j) => j !== up && !g.gone[j] && f === g.faces[up]); return g.cards[i]; };
  let z = 7; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 2000 && phase() === 'memory'; k++) {
    if (how === 'mash') { const d = T.g.cards.filter((_, i) => !T.g.gone[i]); if (d.length) { T.palmUntil = 0; press(H, d[Math.floor(rnd() * d.length)]); } H.step(0.15); continue; }
    if (!H.until(() => phase() !== 'memory' || (T.turn === 0 && !T.busy), 20) || phase() !== 'memory') break;
    H.step(1.5); const c = pick(); if (c) { T.palmUntil = 0; press(H, c); } H.step(0.3);
  }
  return phase() === 'end';
}
/** Who is it played through, the right picture each round; `last`: stop right after the last right pick (its finale). */
function whois(H, last = false) {
  const { G, until, step } = H, T = G.table;
  quickFirst(); T.palmUntil = 0; T.start('whois');
  for (let k = 0; k < 8; k++) {
    until(() => T.kind !== 'whois' || T.g.over || !T.g.cur?.done, 10);
    if (T.kind !== 'whois' || T.g.over) break;
    const c = T.g.cur;
    if (c.dig && !c.on) until(() => !T.busy && T.plugin.help(T), 10);
    if (!until(() => T.g.cur === c && c.on && T.g.clock >= c.lockUntil, 20)) break;
    boxes(T); T.palmUntil = 0; press(H, right(T)); step(0.3);
    if (last && T.g.at === T.g.rounds.length - 1) return T.kind === 'whois' && !T.g.over;
    until(() => T.g.cur !== c || T.g.over, 10);
  }
  return T.root?.dataset.phase === 'end' || until(() => T.root?.dataset.phase === 'end', 10);
}
/** Back to the table's menu after a game: its end runs out (a prize's box done first). */
const menuAgain = (H) => watch(H, () => H.G.table.root?.dataset.phase === 'menu', 90);

// ---------------------------------------------------------------------------------------------------- 1. what counts
if (ON(1)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed, { whois: PRIZE_AT - 2 }), { G } = H, T = G.table, r = { seed };
    r.calm = memory(H); r.sig = { done: T.lastSig?.done, star: T.lastSig?.star }; r.n1 = W(G, 'memory'); menuAgain(H);
    r.mash = memory(H, 'mash'); r.random = T.lastSig?.random; r.n2 = W(G, 'memory'); menuAgain(H);
    // left in the middle (the ✕): the table closes, nothing counts
    T.palmUntil = 0; T.start('memory'); boxes(T); H.until(() => T.turn === 0 && !T.busy, 20); H.step(1.5); press(H, T.g.cards[0]); H.step(1);
    G.hud.xPress(); r.closed = G.mode !== 'table'; r.n3 = W(G, 'memory'); r.leftDone = T.lastSig?.done;
    G.openTable(dino(G, 1), 'park'); await atMenu(H);
    r.who = whois(H); r.w1 = W(G, 'whois'); menuAgain(H); // (its ninth: not yet)
    r.box = G.prizeBox.state; r.prizes = Object.values(PRIZES).filter((p) => G.save.unlocked.includes(p));
    r.ok = r.calm && r.sig.done && r.sig.star && r.n1 === 1 && r.mash && r.random && r.n2 === 1 && r.closed && r.n3 === 1 && r.leftDone === false && r.who && r.w1 === PRIZE_AT - 1 && !r.box && !r.prizes.length;
    rows.push(r); H.close();
  }
  check('a game played well counts towards its prize (memory: 1; who is it: its ninth); a game tapped at random, or left in the middle, does not; no prize before the tenth', rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 2. the tenth
if (ON(2)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed, { memory: PRIZE_AT - 1 }), { G } = H, T = G.table, S = G.save, a = dino(G, 1), r = { seed };
    const rw = spy(G, 'reward'), gx = spy(G, '_addXp'), stars0 = S.stars, before = a.data.outfit.neck ?? null;
    r.played = memory(H); r.result = T.root?.dataset.result; const pl = spy(a, 'play');
    r.n = W(G, 'memory'); r.his = S.unlocked.includes('starmedal'); r.fresh = (S.fresh ?? []).includes('starmedal');
    const disk = stored(H); r.stored = !!disk?.unlocked?.includes('starmedal') && disk?.games?.well?.memory === PRIZE_AT; // (stored when decided)
    r.wait = G.prizeBox.state?.step; r.worn0 = a.data.outfit.neck ?? null;
    H.step(PRIZE_LAND + 0.1); r.landed = G.prizeBox.state?.step; r.el = !!G.hud.root.querySelector('.prizebox .pbox');
    H.step(PRIZE_SELF - 0.3); r.waits = G.prizeBox.state?.step; // (still waiting for a tap)
    H.step(0.5); r.self = G.prizeBox.state?.step; r.pic = !!G.hud.root.querySelector('.prizebox .ppic');
    const m = menuAgain(H);
    // (worn; the dress-up tile twinkles, new in there; the box gone)
    r.under = m.under; r.worn = a.data.outfit.neck; r.owned = G.outfitsOwned.includes('starmedal'); r.tile = G.hud.cats.dress.classList.contains('new'); r.gone = !G.hud.root.querySelector('.prizebox:not([data-step="gone"])');
    r.rewards = rw.calls.map((c) => c[1]).join(' '); r.stars = S.stars - stars0; rw.off();
    // (its own end plays on: the box makes the friend neither cheer (over its sad, when he won) nor spin over the menu)
    r.plays = [...new Set(pl.calls.map((c) => c[0]))].join(' '); pl.off();
    // (no growth of its own: every growth in the game and its prize's show is the game's own pay, one call in its reward)
    r.grew = gx.calls.length; gx.off();
    // a second ten (in a later visit: one a visit would hide it): nothing new
    G.closeTable(); G.openTable(a, 'park'); await atMenu(H);
    S.games.well.memory = 2 * PRIZE_AT - 1;
    const u0 = S.unlocked.length;
    r.again = memory(H); r.n2 = W(G, 'memory'); H.step(PRIZE_LAND + 0.5); r.box2 = G.prizeBox.state; r.u = S.unlocked.length - u0;
    r.ok = r.played && r.n === PRIZE_AT && r.his && r.fresh && r.stored && r.wait === 'wait' && r.worn0 === before && r.landed === 'box' && r.el && r.waits === 'box' && r.self === 'open' && r.pic
      && m.ok && !r.under && r.worn === 'starmedal' && r.owned && r.tile && r.gone && r.rewards === 'game' && r.stars === 1 && r.grew === 1 && !/\bspin\b/.test(r.plays) && (r.result !== 'me' || !/\bcheer\b/.test(r.plays)) && r.again && r.n2 === 2 * PRIZE_AT && !r.box2 && r.u === 0;
    rows.push(r);
    // a reload keeps the count and the prize
    const H2 = await makeGame({ save: stored(H), seed, w: 1000, h: 640 });
    r.reload = { n: H2.G.save.games.well?.memory, his: H2.G.save.unlocked.includes('starmedal'), worn: dino(H2.G, 1)?.data.outfit.neck };
    r.ok &&= r.reload.n === 2 * PRIZE_AT && r.reload.his && r.reload.worn === 'starmedal';
    H.close(); H2.close();
  }
  // (the cheer is checked on a game he won, the friend sad: at least one seed's)
  if (!rows.some((x) => x.result === 'me')) rows.push({ ok: false, why: 'no seed where he won: the no-cheer-over-its-sad check did not run' });
  check('the tenth memory game played well: the star medal is his at once (stored before its box shows), in a box on the board that waits for a tap and opens by itself; the friend wears it, it is in the dress-up box; the menu waits for the box; no star or growth of its own (only the game\'s own); a second ten gives nothing; a reload keeps the count and the prize',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 3. one a visit; a tap opens it; a pocket closed
if (ON(3)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed, { memory: PRIZE_AT - 1, whois: PRIZE_AT - 1 }), { G } = H, T = G.table, S = G.save, a = dino(G, 1), r = { seed };
    memory(H); r.first = S.unlocked.includes('starmedal');
    // a finger on the box opens it at once
    H.step(PRIZE_LAND + 0.1); const el = G.hud.root.querySelector('.prizebox');
    if (el) press(H, el);
    r.tap = G.prizeBox.state?.step; H.step(PRIZE_SHOW + 0.2); r.neck = a.data.outfit.neck;
    menuAgain(H);
    r.who = whois(H); r.w = W(G, 'whois'); r.same = S.unlocked.includes('magnifier'); H.step(PRIZE_LAND + 0.3); r.box = G.prizeBox.state; menuAgain(H);
    G.closeTable(); G.openTable(a, 'park'); await atMenu(H);
    whois(H); r.w2 = W(G, 'whois'); r.later = S.unlocked.includes('magnifier');
    // untouched: who is it's end is short (3.6 s), and its menu waits for the box all the same
    const m = menuAgain(H); r.under = m.under; r.steps = m.steps.map((x) => x ?? '-').join(' '); r.eyes = a.data.outfit.eyes;
    // a pocket he does not have yet: the count goes on, the prize waits for the next game once it is open
    S.games.well.memory = 2 * PRIZE_AT; S.unlocked = S.unlocked.filter((x) => x !== 'starmedal'); S.open.dress = false;
    G.closeTable(); G.openTable(a, 'park'); await atMenu(H);
    memory(H); r.closed = { n: W(G, 'memory'), his: S.unlocked.includes('starmedal') }; menuAgain(H);
    S.open.dress = true;
    memory(H); r.open = { n: W(G, 'memory'), his: S.unlocked.includes('starmedal') };
    r.ok = r.first && r.tap === 'open' && r.neck === 'starmedal' && r.who && r.w === PRIZE_AT && !r.same && !r.box && r.w2 === PRIZE_AT + 1 && r.later && m.ok && !r.under && r.steps === 'wait box open -' && r.eyes === 'magnifier'
      && r.closed.n === 2 * PRIZE_AT + 1 && !r.closed.his && r.open.n === 2 * PRIZE_AT + 2 && r.open.his;
    rows.push(r); H.close();
  }
  check('at most one prize a visit: who is it\'s tenth in the same visit as memory\'s brings nothing yet, its next game played well in a later visit brings the magnifying glass (the menu after its short end waits for the box); a finger on the box opens it at once; a prize whose pocket he has not got waits (the count goes on) and comes with the next game once it is open',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 4. cut short
if (ON(4)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed, { memory: PRIZE_AT - 1, whois: PRIZE_AT - 1 }), { G } = H, S = G.save, a = dino(G, 1), r = { seed };
    // the ✕ while its box shows: the table closes, the friend wears it now, the box is gone
    memory(H); H.step(PRIZE_LAND + 0.3); r.box = G.prizeBox.state?.step; const sfx = spy(G.audio, 'sfx'); G.hud.xPress(); H.step(0.2);
    r.x = { mode: G.mode, worn: a.data.outfit.neck, el: !!G.hud.root.querySelector('.prizebox'), box: G.prizeBox.state, shown: sfx.calls.some((c) => c[0] === 'dress') }; sfx.off(); // (put on in front of him in the park: its sparkle and sound)
    // the ✕ during who is it's finale (its last picture found): a finished game, it counts and brings its prize; the park shows it
    G.openTable(a, 'park'); await atMenu(H);
    r.fin = whois(H, true); G.hud.xPress(); H.step(0.3);
    r.f = { n: W(G, 'whois'), his: S.unlocked.includes('magnifier'), worn: a.data.outfit.eyes, mode: G.mode, el: !!G.hud.root.querySelector('.prizebox') };
    // a decoration (connect four's tower) whose box the ✕ cuts short, while it waits to land, as a box, open: its picture
    // flies to the places tile once the park shows, once (the review of #217: it never flew)
    r.deco = [];
    for (const [step, t] of [['wait', 0.3], ['box', PRIZE_LAND + 0.3], ['open', PRIZE_LAND + 0.3]]) {
      G.openTable(a, 'park'); await atMenu(H);
      if (!S.unlocked.includes('fourtower')) S.unlocked.push('fourtower');
      G.prizeBox.show('fourtower', a, 'table'); H.step(t); if (step === 'open') G.prizeBox.open();
      const st = G.prizeBox.state?.step, fl = spy(G.hud, 'flyNew');
      G.hud.xPress(); H.step(1.5);
      r.deco.push({ step: st, mode: G.mode, flew: fl.calls.map((c) => c[0]).join(), box: G.prizeBox.state }); fl.off();
    }
    // the table opened over a decoration's box in the park (after hide and seek): given there, its flight when the park shows
    G.prizeBox.show('fourtower', a, 'park'); H.step(PRIZE_LAND + 0.3); const pk = G.prizeBox.state?.step;
    G.openTable(a, 'park'); await atMenu(H); const fl2 = spy(G.hud, 'flyNew'); G.closeTable(); H.step(1.5);
    r.over = { pk, flew: fl2.calls.map((c) => c[0]).join() }; fl2.off();
    // the ✕ and the table again at once (before the flight's 0.6 s): no picture flies across the table (its tile is hidden there)
    const modes = [], f0 = G.hud.flyNew; G.hud.flyNew = function (...x) { modes.push(G.mode); return f0.apply(this, x); };
    G.openTable(a, 'park'); await atMenu(H); G.prizeBox.show('fourtower', a, 'table'); H.step(PRIZE_LAND + 0.3);
    G.hud.xPress(); H.step(0.2); r.again = G.openTable(a, 'park'); H.step(1.5); G.closeTable(); H.step(1.5);
    G.hud.flyNew = f0; r.flyModes = modes.join();
    r.ok = r.box === 'box' && r.x.mode === 'play' && r.x.worn === 'starmedal' && !r.x.el && !r.x.box && r.x.shown && r.fin && r.f.n === PRIZE_AT && r.f.his && r.f.worn === 'magnifier' && r.f.mode === 'play' && !r.f.el
      && r.deco.map((d) => d.step).join() === 'wait,box,open' && r.deco.every((d) => d.mode === 'play' && d.flew === 'fourtower' && !d.box) && r.over.pk === 'box' && r.over.flew === 'fourtower' && r.again && !/table/.test(r.flyModes);
    rows.push(r); H.close();
  }
  check('cut short, nothing is lost: the ✕ while the box shows puts the medal on the friend at once; the ✕ during the finale of the tenth who is it counts it and puts the magnifying glass on; a decoration cut short (waiting, a box, open; the table opening over it) flies to its tile once the park shows',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 5. night
if (ON(5)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const r = { seed };
    { // night falls while a box shows over the park (hide and seek's): given at once, no box over the night
      const H = await park(seed, { whois: PRIZE_AT - 1 }), { G } = H, a = dino(G, 1);
      G.closeTable(); const id = G.wonGame('whois'); G.prizeBox.show(id, a, 'park'); H.step(PRIZE_LAND + 0.3); r.pbox = G.prizeBox.state?.step;
      G.setNight(true); H.step(0.5);
      r.pnight = { on: G.night, worn: a.data.outfit.eyes, el: !!G.hud.root.querySelector('.prizebox'), state: G.prizeBox.state };
      H.close();
    }
    { // night falls while the box shows: the table closes, the friend wears it
      const H = await park(seed, { memory: PRIZE_AT - 1 }), { G } = H, a = dino(G, 1);
      memory(H); H.step(PRIZE_LAND + 0.3); r.box2 = G.prizeBox.state?.step;
      G.setNight(true); H.step(0.5);
      r.night = { on: G.night, mode: G.mode, worn: a.data.outfit.neck, el: !!G.hud.root.querySelector('.prizebox'), state: G.prizeBox.state };
      H.close();
    }
    r.ok = r.pbox === 'box' && r.pnight.on && r.pnight.worn === 'magnifier' && !r.pnight.el && !r.pnight.state && r.box2 === 'box' && r.night.on && r.night.mode === 'play' && r.night.worn === 'starmedal' && !r.night.el && !r.night.state;
    rows.push(r);
  }
  check('night falling while the box shows, on the board or over the park: the friend wears it at once (the table closes), no box left over the night', rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 6. hide and seek: a decoration, over the park
if (ON(6)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed, { hide: PRIZE_AT - 1 }), { G } = H, T = G.table, S = G.save, r = { seed };
    const P = () => G.parkGame, tap = ([x, y]) => { H.ev('pointerdown', x, y); H.ev('pointerup', x, y); };
    const point = (g, h) => { const s = H.spotOn(h.a); if (s && g._finds(h, ...s)) return s; const b = g._bit(h); return b ? [b.x, b.y] : null; };
    const fly = spy(G.hud, 'flyNew');
    T.palmUntil = 0; T.start('hide');
    for (let round = 1; round <= 3; round++) {
      if (!H.until(() => P()?.round === round && P().phase === 'seek', 60)) break;
      H.step(1);
      for (let i = 0; i < 90 && P()?.round === round && P().phase === 'seek'; i++) { const g = P(), p = g.hiders.filter((q) => !q.found).map((h) => point(g, h)).find(Boolean); if (p) { tap(p); H.step(0.6); } else H.step(1); }
    }
    H.until(() => S.unlocked.includes('peekbush') || !P(), 60); r.his = S.unlocked.includes('peekbush'); r.during = !!P(); r.n = W(G, 'hide');
    r.fresh = (S.fresh ?? []).includes('peekbush'); r.owned = G.decorOwned.includes('peekbush');
    const m = watch(H, () => !P() && !G.prizeBox.state && G.prizeBox.toFly == null, 60);
    r.steps = m.steps.map((x) => x ?? '-').join(' '); r.el = m.boxEl; r.mode = G.mode; H.step(2);
    r.flew = fly.calls.some((c) => c[0] === 'peekbush'); r.tile = G.hud.cats.place?.classList.contains('new'); fly.off();
    r.inPark = G.decor.has('peekbush'); // (not put in the park by itself: it waits in the places pocket)
    r.ok = r.his && r.n === PRIZE_AT && r.fresh && r.owned && r.steps === '- wait box open -' && r.el && r.mode === 'play' && r.flew && r.tile && !r.inPark;
    H.close();
    // a decoration won at the table (connect four's tower, its decision and box as the table's end makes them): it opens on
    // the board, and its picture flies to the places tile once the table closes and the park shows
    const H2 = await park(seed, { connect4: PRIZE_AT - 1, jigsaw: PRIZE_AT - 1 }), G2 = H2.G, fly2 = spy(G2.hud, 'flyNew');
    G2.persist(); G2.saveT = 0; G2.dirty = false; // (the last write a moment ago: the next waits 2 s, or 20)
    const id = G2.wonGame('connect4'), disk = stored(H2); G2.prizeBox.show(id, dino(G2, 1), 'table');
    r.stored = !!disk?.unlocked?.includes('fourtower') && disk.games?.well?.connect4 === PRIZE_AT; // (stored the moment it is decided)
    H2.step(PRIZE_LAND + PRIZE_SELF + PRIZE_SHOW + 0.5);
    r.table = { id, owned: G2.decorOwned.includes('fourtower'), wait: G2.prizeBox.toFly, flewAt: fly2.calls.length };
    G2.closeTable(); H2.step(1.5);
    r.table.flew = fly2.calls.some((c) => c[0] === 'fourtower'); r.table.after = G2.prizeBox.toFly; r.table.tile = G2.hud.cats.place?.classList.contains('new'); fly2.off();
    // a box over the park (hide and seek's), and he opens the table at once: given now, not shown over the table
    G2.save.fresh = []; G2.hud.refreshNew(); G2.table.prized = null; // (another visit's: one a visit)
    const id2 = G2.wonGame('jigsaw'); G2.prizeBox.show(id2, dino(G2, 1), 'park'); H2.step(PRIZE_LAND + 0.2);
    r.park = { id: id2, el: !!G2.hud.root.querySelector('.prizebox') };
    G2.openTable(dino(G2, 1), 'park'); H2.step(0.3);
    r.park.open = G2.mode; r.park.after = !!G2.hud.root.querySelector('.prizebox'); r.park.state = G2.prizeBox.state; r.park.fly = G2.prizeBox.toFly;
    G2.closeTable(); H2.step(0.3); r.park.tile = G2.hud.cats.place?.classList.contains('new');
    r.ok &&= r.stored && r.table.id === 'fourtower' && r.table.owned && r.table.wait === 'fourtower' && r.table.flewAt === 0 && r.table.flew && r.table.after == null && r.table.tile
      && r.park.id === 'puzzlerug' && r.park.el && r.park.open === 'table' && !r.park.after && !r.park.state && r.park.fly === 'puzzlerug' && r.park.tile; // (its picture flies once the park shows again: the review of #217)
    rows.push(r); H2.close();
  }
  check('the tenth hide and seek played well: the peekaboo bush is his, its box over the park once all are let go (it opens by itself), its picture flies to the places pocket, which twinkles; it is not put in the park by itself; a decoration won at the table is stored the moment it is decided and flies there once the table closes; a box over the park is given at once when he opens the table (its picture flies when the park shows again)',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 8. the finished picture
// The jigsaw's finished picture stays a while after the game (`linger`, play test 3: "I want to look a little longer at
// the image"): a prize's box over it does not use that time up. Once the box is gone the picture is there, untouched,
// for its whole LINGER (5 s) before the menu (the review of #217: the box used it up, the menu came at once).
if (ON(8)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed, { jigsaw: PRIZE_AT }), { G } = H, T = G.table, r = { seed };
    T.palmUntil = 0; T.start('jigsaw'); H.until(() => T.kind === 'jigsaw' && T.g && !T.busy, 10);
    T.prize = G.wonGame('jigsaw'); r.id = T.prize;
    T._endTogether(T.plugin, null, { star: false });
    r.boxed = H.until(() => G.prizeBox.state?.step === 'box', 5);
    H.until(() => !G.prizeBox.state, 20); const t0 = G.time;
    r.menu = H.until(() => T.root?.dataset.phase === 'menu', 30); r.after = +(G.time - t0).toFixed(1);
    r.ok = r.id === 'puzzlerug' && r.boxed && r.menu && r.after >= 4.5 && r.after <= 7; // (its look, then the menu: not held on)
    rows.push(r); H.close();
  }
  check('the jigsaw\'s finished picture under a prize\'s box: once the box is gone it stays its whole look (5 s untouched) before the menu', rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 7. the decorations in the park
if (ON(7)) {
  const rows = [];
  for (const seed of seeds(2)) {
    const H = await park(seed), { G } = H, r = { seed };
    G.closeTable(); H.quiet(); // (no curious nose pokes them meanwhile)
    const sfx = spy(G.audio, 'sfx'), it = {};
    for (const id of ['peekbush', 'puzzlerug', 'belltree', 'fourtower']) it[id] = G.decor.add(id);
    H.step(2);
    for (const [id, x] of Object.entries(it)) {
      const U = x.obj.userData, top = { peekbush: 0, puzzlerug: 0, belltree: 0, fourtower: 0 };
      const n0 = sfx.calls.length;
      G.decor.poke(x);
      for (let i = 0; i < 40; i++) { H.step(0.05); top.peekbush = Math.max(top.peekbush, U.up?.() ? 1 : 0); top.puzzlerug = Math.max(top.puzzlerug, U.hop?.() ?? 0); top.belltree = Math.max(top.belltree, U.swing?.() ?? 0); top.fourtower = Math.max(top.fourtower, U.glow?.() ?? 0); }
      r[id] = { n: U.pops ?? U.hops ?? U.rings ?? U.drops, top: +top[id].toFixed(2), sounds: sfx.calls.slice(n0).map((c) => c[0] + (c[1]?.n != null ? c[1].n : '')).join(' ') };
      H.step(2); // (each settles again: the next one's tap)
    }
    sfx.off();
    r.ok = r.peekbush.n === 1 && r.peekbush.top === 1 && /pop/.test(r.peekbush.sounds) && r.puzzlerug.n === 1 && r.puzzlerug.top > 0.1 && /tap/.test(r.puzzlerug.sounds)
      && r.belltree.n === 1 && r.belltree.top > 0.2 && /note0 note1 note2 note3 note4/.test(r.belltree.sounds) && r.fourtower.n === 1 && r.fourtower.top > 0.5 && /twinkle/.test(r.fourtower.sounds);
    rows.push(r); H.close();
  }
  check('the prize decorations answer a tap in the park: the bush\'s little dinosaur pops up (a pop), the rug\'s pieces hop (clicks), the bell tree\'s bells swing and ring five notes up the scale, a counter drops into the tower and its four flash (a twinkle)',
    rows.every((x) => x.ok), show(rows));
}
