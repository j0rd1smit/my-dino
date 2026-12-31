// Who is it? at the games table (#184 wave 3): the game rules of tools/smoke-games-whois.mjs, in node, each check (or
// group of checks) in a game of its own, opened in the state it needs. Its design: notes/games/whois.md. What stays in the
// browser: the pictures themselves (the clue never one of the choices' pictures, a side view wider than tall: node draws
// nothing), the layout on three screens (the clue and the pictures on the board, under the row of rings, clear of the ✕),
// and the sand's pixels as drawn (here the bone samples come from the skeleton's drawing commands, `bones` below, where
// build() reads them from the drawn bones in a page). Taps land inside their element's box (`tapOn`): at (0, 0) a tap
// falls in every zero-sized rectangle of node, the mystery's `[data-look]` too, and the table then never counts it.
// Found here and fixed (#204): on some first digs the friend's opening pawful alone uncovered 12 % of the bone or more,
// and the hand that shows how to rub never came (whois.js tick: only while less than 12 % showed; now also while he has
// not dug at all).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-story.mjs';
hushConsole();

const GAME = 'try=games&calm=weather,games&still=0';
const GATE = 1.2; // (whois.js: a quick clue is looked at this long before its pictures come)
let W, D, F, dinoText, charadeOf;

/** His who-is-it record at rung r, sure of it (the next game plays exactly that rung: no explore without two good games), on this ladder (v: #189). */
const setRung = (G, r) => {
  G.save.games = G.save.games && typeof G.save.games === 'object' ? G.save.games : {};
  G.save.games.lv = G.save.games.lv && typeof G.save.games.lv === 'object' ? G.save.games.lv : {};
  G.save.games.lv.whois = { lv: r, sd: 0.8, last: r, ys: [], n: 5, day: null, v: D?.LADDER_V ?? 2 };
};

// ------------------------------------------------------------------ the bone samples (node draws no pixels)
// build() reads the bones' places from the drawn skeleton's pixels (getImageData: nothing in node, so a dig would open at
// its first stroke). Here they come from the same drawing commands (fossil-draw.js skeleton(), placed by drawSkeleton's own
// transform), tested point by point: the same grid, the telling part's commands for the key mask, the boulder's bones out.
const segD = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1e-12, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)); return [Math.hypot(px - ax - t * vx, py - ay - t * vy), t]; };
const inPoly = (x, y, pts) => { let w = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) w ^= 1; } return !!w; };
function inCmd(c, x, y) {
  if (c.k === 'ell') { const dx = x - c.x, dy = y - c.y, r = c.rot ?? 0, co = Math.cos(r), si = Math.sin(r), u = (dx * co + dy * si) / c.rx, v = (-dx * si + dy * co) / c.ry; return u * u + v * v <= 1; }
  if (c.k === 'cap' || c.k === 'bone') {
    const r1 = c.r, r2 = c.r2 ?? c.r, [d, t] = segD(x, y, ...c.a, ...c.b);
    if (d <= r1 + (r2 - r1) * t || Math.hypot(x - c.a[0], y - c.a[1]) <= r1 || Math.hypot(x - c.b[0], y - c.b[1]) <= r2) return true;
    if (c.k !== 'bone') return false;
    const [ax, ay] = c.a, [bx, by] = c.b, l = Math.hypot(bx - ax, by - ay) || 1e-6, ux = (bx - ax) / l, uy = (by - ay) / l, k = Math.min(c.r * 0.6, l * 0.15);
    for (const [qx, qy] of [[ax + ux * k, ay + uy * k], [bx - ux * k, by - uy * k]]) for (const sd of [1, -1]) if (Math.hypot(x - (qx - uy * sd * c.r * 0.62), y - (qy + ux * sd * c.r * 0.62)) <= c.r * 0.78) return true;
    return false;
  }
  if (c.k === 'rib') { let p = c.p0; for (let i = 1; i <= 16; i++) { const t = i / 16, q = [(1 - t) ** 2 * c.p0[0] + 2 * (1 - t) * t * c.p1[0] + t * t * c.p2[0], (1 - t) ** 2 * c.p0[1] + 2 * (1 - t) * t * c.p1[1] + t * t * c.p2[1]]; if (segD(x, y, ...p, ...q)[0] <= c.w / 2) return true; p = q; } return false; }
  if (c.k === 'line') { for (let i = 1; i < c.pts.length; i++) if (segD(x, y, ...c.pts[i - 1], ...c.pts[i])[0] <= c.w / 2) return true; return false; }
  return inPoly(x, y, c.pts);
}
/** A command's box in its own units (to skip the far ones fast). */
function boxOf(c) {
  const b = [1e9, 1e9, -1e9, -1e9], add = (x, y, r = 0) => { b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], y - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], y + r); };
  if (c.k === 'ell') add(c.x, c.y, Math.max(c.rx, c.ry));
  else if (c.k === 'cap' || c.k === 'bone') { const r = c.k === 'bone' ? c.r * 1.6 : Math.max(c.r, c.r2 ?? c.r); add(...c.a, r); add(...c.b, r); }
  else if (c.k === 'rib') { add(...c.p0, c.w); add(...c.p1, c.w); add(...c.p2, c.w); }
  else for (const q of c.pts) add(...q, c.w ?? 0);
  return b;
}
/**
 * One layer drawn in order, as drawCmds does it (a hole, `cut`, takes out what came before it), onto the sample grid: each
 * command only over the grid points in its own box. pts: the grid's points in the commands' units ([u, v] pairs).
 */
function paintLayer(cmds, pts, grid, xf) {
  const on = new Uint8Array(pts.length / 2), [a, b, c, d, e, f] = xf, { step, cols, rows } = grid;
  for (const q of cmds) {
    const [x0, y0, x1, y1] = boxOf(q), cs = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
    const i0 = Math.max(0, Math.floor(Math.min(...cs.map((p) => p[0])) / step) - 1), i1 = Math.min(cols - 1, Math.ceil(Math.max(...cs.map((p) => p[0])) / step) + 1);
    const j0 = Math.max(0, Math.floor(Math.min(...cs.map((p) => p[1])) / step) - 1), j1 = Math.min(rows - 1, Math.ceil(Math.max(...cs.map((p) => p[1])) / step) + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * cols + i; if (on[k] === (q.cut ? 1 : 0) && inCmd(q, pts[2 * k], pts[2 * k + 1])) on[k] = q.cut ? 0 : 1; }
  }
  return on;
}

/** The dig's bone samples put in as build() would have read them from a page (the patch's sand all on). */
function bones(c) {
  const d = c.dig, R = c.R, ob = R.ob, [sp] = R.target, Wd = d.W, Hd = d.H;
  if (ob.missing) return { missing: 'bones left out at random (ob.missing): not the skeleton the game drew' };
  // (the box build() draws in: its place in the patch, #189; either way round and the stage's skeleton from the deal itself,
  // so a drawing that dropped them is not the skeleton counted here)
  const A = W.digArgs(Wd, Hd, R), o = { ...A.o, mirror: !!ob.mirror, stage: ob.stage ?? 2 };
  const sk = F.drawSkeleton(sp, Wd, Hd, A.box, { ...o, drop: 0, rnd: () => 0.5 });
  if (Math.hypot(sk.head[0] - d.head[0], sk.head[1] - d.head[1]) > 0.01) return { missing: 'not the transform the game drew with' };
  const S = F.skeleton(sp, o.stage), [a, b, cc, dd, e, f] = sk.xf, det = a * dd - b * cc;
  const keyCmds = [...S.back, ...S.front].filter((q) => q.part === R.key || (R.key === 'legs' && q.part === 'feet'));
  // (build()'s grid: a sample every `step` px, read at its pixel)
  const step = Math.max(4, Math.round(Math.min(Wd, Hd) / 90)), cols = Math.ceil((Wd - step / 2) / step), rows = Math.ceil((Hd - step / 2) / step), pts = new Float64Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const X = Math.floor(step / 2 + i * step) + 0.5, Y = Math.floor(step / 2 + j * step) + 0.5, k = j * cols + i;
    pts[2 * k] = (dd * (X - e) - cc * (Y - f)) / det; pts[2 * k + 1] = (-b * (X - e) + a * (Y - f)) / det;
  }
  const grid = { step, cols, rows }, back = paintLayer(S.back, pts, grid, sk.xf), front = paintLayer(S.front, pts, grid, sk.xf), keyM = paintLayer(keyCmds, pts, grid, sk.xf);
  const px = [], py = [], key = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * cols + i; if (back[k] || front[k]) { px.push(step / 2 + i * step); py.push(step / 2 + j * step); key.push(keyM[k]); } }
  if (d.boulder) { const [qx, qy, r] = d.boulder; for (let i = px.length - 1; i >= 0; i--) if (Math.hypot(px[i] - qx, py[i] - qy) < r * 0.95) { px.splice(i, 1); py.splice(i, 1); key.splice(i, 1); } }
  d.px = Float32Array.from(px); d.py = Float32Array.from(py); d.key = Uint8Array.from(key); d.keyN = key.reduce((s, k) => s + k, 0);
  d.sand = new Float32Array(px.length).fill(1);
  d.buckets = Array.from({ length: d.cols * d.rows }, () => []);
  for (let i = 0; i < px.length; i++) d.buckets[Math.min(d.rows - 1, Math.floor(py[i] / d.cell)) * d.cols + Math.min(d.cols - 1, Math.floor(px[i] / d.cell))].push(i);
  // (where a finger lands on the sand: the patch's own box, as a page lays it out; node lays nothing out)
  d.sandC.getBoundingClientRect = () => ({ left: 0, top: 0, width: d.lay.w, height: d.lay.h, right: d.lay.w, bottom: d.lay.h, x: 0, y: 0 });
  d._node = { pts: px.length, keyN: d.keyN };
  return d._node;
}
/** Enough to look at: 35 % of the bone and 40 % of the telling part, or 55 % of the bone (notes/games/whois.md). */
const gateOk = (o) => (o.frac >= 0.35 && o.key >= 0.4) || o.frac >= 0.55;
/** What shows of the bones, counted here (a sample shows under less than 0.3 of its sand: notes/games/whois.md). */
const shows = (d) => { let n = 0, k = 0; for (let i = 0; i < d.sand.length; i++) if (d.sand[i] < 0.3) { n++; if (d.key[i]) k++; } return { frac: n / Math.max(1, d.sand.length), key: d.keyN ? k / d.keyN : n / Math.max(1, d.sand.length) }; };

// ------------------------------------------------------------------ a game at the table
/**
 * The pictures kept, as a page keeps them (ui/icons.js `_cached`). Node draws no pixels, so every render came out empty,
 * counted as failed, and was built again at each ask, twice (the second go): 45 % of this file's time went into building
 * the same dinosaurs' models for pictures nobody sees. Here a render counts as good: the blank canvas is kept, and a clue's
 * side view keeps the places node measured for it (whois-pics.js), the ones every ask got before. Pictures' models draw
 * no random numbers (PICTURE), so the parks are the same.
 */
function keepPictures(G) {
  const snap = G.icons.snapshot;
  G.icons.snapshot = function (...a) { const c = snap.apply(this, a); this.failed = false; return c; };
}

/**
 * The games lab's park (as the browser's labPage opens it), quiet; a game of who is it started from the table's menu
 * picture with `deal` ('last' | 'first': one dig there) or `rounds` (forced). Every step it watches the game's promise:
 * never a choice on the table before the look (1.2 s), never a dig's pictures before enough bone shows.
 */
async function open({ seed, rung = null, deal = 'last', rounds = null, friend = null, w = 1024, h = 768 } = {}) {
  const H = await makeGame({ scenario: 'games', seed, w, h, params: GAME });
  const { G, step } = H;
  keepPictures(G);
  W ??= await import('../../src/scenes/games/whois.js'); D ??= await import('../../src/scenes/games/whois-deal.js');
  F ??= await import('../../src/scenes/games/fossil-draw.js'); dinoText ??= (await import('../../src/engine/i18n.js')).dinoText; charadeOf ??= D.charadeOf;
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.together) G.together.off = true;
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle(); step(0.5);
  if (rung != null) setRung(G, rung);
  const K = { H, G, seed, said: [], noes: [], bad: [], gates: [], digs: [], shown: [] };
  const say = G.speech.say.bind(G.speech); G.speech.say = (t, o) => { K.said.push(t); return say(t, o); };
  const voice = G.audio.voice.bind(G.audio); G.audio.voice = (...a) => { if (a[2] === 'no') K.noes.push(a[0]); return voice(...a); };
  const step0 = G.step.bind(G);
  G.step = (dt) => {
    step0(dt);
    const T = G.table, g = T?.g, c = g?.cur;
    if (!c || T.kind !== 'whois') return;
    K.inject(c);
    const n = c.cards.filter((b) => b.classList.contains('in')).length;
    if (c.dig?._node && !n && c._ownAt == null && gateOk(shows(c.dig))) c._ownAt = g.clock; // (when enough bone showed, by this test's own count)
    if (n && !c._seen) { // (the moment the first picture came)
      c._seen = true;
      const own = c.dig?._node ? shows(c.dig) : null;
      K.gates.push({ at: g.at, kind: c.R.kind, look: +(g.clock - c.t0).toFixed(2), sig: { ...c.sig }, own, late: c._ownAt != null ? +(g.clock - c._ownAt).toFixed(2) : null });
      if (c.R.kind !== 'dig' && g.clock - c.t0 < GATE - 0.05) K.bad.push(`round ${g.at}: a picture after ${(g.clock - c.t0).toFixed(2)} s of looking`);
      if (c.dig && !(c.sig.gateFrac >= 0.35 && c.sig.gateKey >= 0.4) && !(c.sig.gateFrac >= 0.55)) K.bad.push(`round ${g.at}: the dig's pictures at ${c.sig.gateFrac} of the bone`);
      if (own && !gateOk(own)) K.bad.push(`round ${g.at}: the dig's pictures with ${own.frac.toFixed(2)} of the bone showing (${own.key.toFixed(2)} of the telling part)`);
    }
    for (const [i, b] of c.cards.entries()) if (b.classList.contains('in') && !b._in) { b._in = true; K.shown.push({ at: g.at, i, t: +g.clock.toFixed(2) }); }
  };
  /** The bone samples into a dig the moment it is built (before any stroke or pawful). */
  K.inject = (c = G.table.g?.cur) => { if (c?.dig?.ready && !c.dig._node) K.digs.push(bones(c)); };
  K.cur = () => G.table.g?.cur ?? null;
  K.lab = () => G.table.state.lab;
  /** The table open (the friend given, or the table's own pick) and who is it started from its menu picture. */
  K.start = async () => {
    if (G.mode !== 'table' && !G.openTable(friend, 'park')) return false;
    if (!(await H.untilAsync(() => G.table.state?.all?.includes('whois') && G.table.state.phase === 'menu' && G.table.menu.querySelector('[data-game="whois"]'), 20))) return false;
    W.forceNext(rounds ?? ((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: deal })));
    const T = G.table; T.palmUntil = 0; T.downs = [];
    K.tap(T.menu.querySelector('[data-game="whois"]'), 70);
    K.inject();
    return G.table.kind === 'whois';
  };
  return K;
}

/** A finger on an element of the table: down and up where its own box lies (node lays out nothing: its style's box). */
function tapOn(K, el, id = 62) {
  const { H } = K, s = el.style, x = (parseFloat(s.left) || 0) + (parseFloat(s.width) || 0) / 2 + 1, y = (parseFloat(s.top) || 0) + (parseFloat(s.height) || 0) / 2 + 1;
  const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  el.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  (el.isConnected ? el : H.win.document.body).dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 })); // (a picture gone under the finger: the page still hears it lift)
}
const addKit = (K) => {
  K.tap = (el, id) => tapOn(K, el, id);
  K.card = (i) => { const T = K.G.table; T.palmUntil = 0; T.downs = []; K.tap(K.cur().cards[i]); };
  K.unlocked = (sec = 10) => K.H.until(() => !(K.cur()?.lockUntil > K.G.table.g.clock), sec);
  /**
   * Two fingers smear across the patch, one each way along two of its 8 rows (stroke k: rows 2k and 2k + 1 of the pass
   * k / 4, every other pass half a row lower), as the browser step's passes do four at a time.
   */
  K.stroke = (k) => {
    const c = K.cur(), d = c?.dig, e = c?.clue.el; if (!d?.lay || !e?.isConnected) return false;
    K.inject(c);
    const fw = d.lay.w, fh = d.lay.h, ev = (t, id, x, y) => e.dispatchEvent(new K.H.win.PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, clientX: x * fw, clientY: y * fh, pointerType: 'touch', isPrimary: false, buttons: t === 'pointerup' ? 0 : 1 }));
    const rows = 8, j = (k % 4) * 2, off = Math.floor(k / 4) % 2 ? 0.5 / rows : 0, ya = (j + 0.5) / rows + off, yb = (j + 1.5) / rows + off;
    ev('pointerdown', 20 + j, 0, ya); ev('pointerdown', 21 + j, 1, yb);
    for (let x = 0; x <= 1.0001; x += 0.025) { ev('pointermove', 20 + j, x, ya); ev('pointermove', 21 + j, 1 - x, yb); }
    ev('pointerup', 20 + j, 1, ya); ev('pointerup', 21 + j, 0, yb);
    return true;
  };
  /** The browser step's pass: the whole patch, four strokes at once. */
  K.pass = (k) => { for (let i = 0; i < 4; i++) K.stroke(k * 4 + i); };
  /** He digs until the pictures come: a stroke, 0.3 s (it counts a few times a second); what showed, and the slots' light. */
  K.dig = () => {
    const fr = [], fill = [];
    for (let k = 0; k < 64; k++) {
      const c = K.cur(); if (!c?.dig || c.on || c.done) break;
      K.stroke(k); K.H.step(0.3);
      fr.push(+c.dig.frac.toFixed(3)); fill.push(c.cards.map((b) => +(b.style.getPropertyValue('--fill') || 0)));
    }
    K.H.until(() => K.cur()?.on, 10);
    return { fr, fill };
  };
  /** The round's right picture, after a look of `look` s once they are all there (a child who looks, then knows). */
  K.right = (look = 0.8) => { const c = K.cur(); K.H.step(look); K.card(c.R.choices.findIndex((p) => p[0] === c.R.target[0])); };
  K.wrongIdx = () => { const c = K.cur(); return c.R.choices.findIndex((p) => p[0] !== c.R.target[0] && !c.cards[c.R.choices.indexOf(p)].classList.contains('fade')); };
  /** Until round k's pictures are all there (a dig: dug open first). */
  K.ready = (k, sec = 30) => {
    if (!K.H.until(() => K.G.table.g?.at === k && K.cur() && (K.cur().on || K.cur().dig?.ready) && !K.cur().done, sec)) return false;
    if (K.cur().dig && !K.cur().on) K.dig();
    return K.H.until(() => K.cur()?.on, 10);
  };
  return K;
};
const game = async (o) => addKit(await open(o));
const name = (sp) => dinoText(sp).say;
const ringsOf = (G) => { const r = [...G.hud.root.ownerDocument.querySelectorAll('.gprog > i')]; return { n: r.length, on: r.filter((x) => x.classList.contains('on')).length, own: G.hud.root.ownerDocument.querySelectorAll('.g-whois .wring').length }; };
const row = (seed, o) => ({ seed, ...o });
/** What a check prints: the parks that failed (V=1: every park). */
const report = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));

// ============================================================================ 1. the start
{
  const rows = [];
  for (const seed of seeds()) {
    const K = await game({ seed });
    const { G } = K;
    if (!(await K.start())) { rows.push(row(seed, { missing: 'no game of who is it started', mode: G.mode })); continue; }
    const s0 = K.lab(), T = G.table, c = K.cur(), rg = ringsOf(G);
    const clue = [...c.clue.el.querySelectorAll('canvas')].map((x) => x.className), cards = c.cards.map((b) => !!b.querySelector('.in canvas'));
    rows.push(row(seed, {
      ok: T.state.all.includes('whois') && !T.state.all.includes('shadow') && !T.state.all.includes('fossil') && T.rung === 0 && s0.level === 0 && !!G.save.games.lv?.whois
        && s0.rounds === 3 && s0.kinds[2] === 'dig' && s0.kinds.slice(0, 2).every((k) => k !== 'dig') && s0.choices.length === 2 && s0.choices.includes(s0.target)
        && clue.includes('sil') && cards.every(Boolean) && rg.n === 3 && rg.on === 0 && rg.own === 0,
      menu: T.state.all, rung: T.rung, level: s0.level, kinds: s0.kinds, choices: s0.choices, target: s0.target, clue, rg }));
  }
  check(`who is it: in the menu instead of whose shadow and the fossil dig; its rung comes from the shared level rule (rung 0 for a new save): 3 rounds, the dig last; 2 colour pictures (the floor since #189); the clue a side view of its own (its pixels: the browser); the rounds are the table's one row of rings, no row of its own (${rows.length} parks)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ 2. a wrong pick
{
  const rows = [];
  for (const seed of seeds()) {
    const K = await game({ seed });
    const { G, H } = K;
    if (!(await K.start()) || !K.ready(0)) { rows.push(row(seed, { missing: 'round 1 never showed its pictures' })); continue; }
    H.step(0.9); // (he looks: not rushing)
    const c = K.cur(), wi = K.wrongIdx(), ri = c.R.choices.findIndex((p) => p[0] === c.R.target[0]), wsp = c.R.choices[wi][0];
    K.said.length = 0; K.noes.length = 0;
    K.card(wi);
    const after = { s: K.lab(), no: c.cards[wi].classList.contains('no'), noes: [...K.noes] };
    H.step(0.1);
    K.card(ri); // (during the lock: only a wiggle)
    const locked = { s: K.lab(), wig: c.cards[ri].classList.contains('wiggle') };
    K.unlocked();
    H.until(() => K.said.length > 0, 10);
    const said = [...K.said];
    K.card(ri);
    const right = { s: K.lab(), found: c.cards[ri].classList.contains('found'), rev: c.clue.el.classList.contains('rev'), sig: G.table.state.sig, rg: ringsOf(G) };
    rows.push(row(seed, {
      ok: after.no && after.s.faded.includes(wsp) && after.noes.length === 1 && after.s.locked > 0.8 && !after.s.done && locked.wig && !locked.s.done && locked.s.log[0].wrong === 1
        && said.includes(name(wsp)) && right.s.done && right.found && right.rev && right.s.log[0].first === false && !right.s.log[0].rushed && right.sig.wrong === 1 && right.sig.right === 1 && right.rg.on === 1,
      after: { faded: after.s.faded, locked: after.s.locked, no: after.no, noes: after.noes }, locked: { wig: locked.wig, done: locked.s.done, log: locked.s.log[0] }, said, right: { log: right.s.log[0], found: right.found, rev: right.rev, sig: right.sig, rg: right.rg } }));
  }
  check(`who is it: a wrong pick shakes its head (a "no" in its own voice), says its name and dims; a tap in the next 1.2 s only wiggles; then the right one finishes the round (and the clue shows who it was); the table counted one wrong and one right, and the first ring fills (${rows.length} parks)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ 3. the dig (at rung 1, the first ladder's floor: 3 pictures)
{
  const rows = [];
  for (const seed of seeds()) {
    const K = await game({ seed, rung: 1 });
    const { G, H } = K;
    if (!(await K.start()) || !K.ready(0)) { rows.push(row(seed, { missing: 'round 1 never showed its pictures' })); continue; }
    K.right(); if (!K.ready(1)) { rows.push(row(seed, { missing: 'round 2 never showed its pictures' })); continue; }
    K.right();
    if (!H.until(() => G.table.g?.at === 2 && K.cur()?.dig?.ready, 30)) { rows.push(row(seed, { missing: 'no dig in round 3' })); continue; }
    const c = K.cur(), d = c.dig, sample = K.digs.at(-1);
    if (!sample || sample.missing) { rows.push(row(seed, { missing: sample?.missing ?? 'no bone samples' })); continue; }
    const doc = G.hud.root.ownerDocument;
    H.step(0.5);
    const d0 = { slots: doc.querySelectorAll('.wcard.slot').length, shown: doc.querySelectorAll('.wcard.in').length, on: c.on };
    const { fr, fill } = K.dig();
    const gate = K.gates.find((x) => x.at === 2);
    const grew = fill.every((f, i) => f.every((v, j) => !i || v >= fill[i - 1][j])) && fill.some((f) => f[0] > 0 && f[0] < 1) && fill.every((f) => f.every((v) => v === f[0]));
    K.right(0.9);
    H.until(() => !!doc.querySelector('.fdino.in') || G.table.state.phase !== 'whois', 20);
    const hop = { dino: !!doc.querySelector('.fdino.in canvas'), glow: !!doc.querySelector('.fbones.glow'), gone: !!doc.querySelector('.fsand.gone') };
    H.until(() => G.table.state.phase === 'end', 20);
    const end = { last: G.table.state.last, result: G.table.root?.dataset.result };
    rows.push(row(seed, {
      ok: d0.slots === 3 && d0.shown === 0 && !d0.on && fr.length >= 2 && fr[0] < 0.35 && fr.every((f, i) => !i || f >= fr[i - 1]) && grew && !!gate
        && gateOk({ frac: gate.sig.gateFrac, key: gate.sig.gateKey }) && gate.late != null && gate.late <= 0.6 && hop.dino && hop.glow && hop.gone && end.result === 'together' && end.last?.game === 'whois' && end.last.r === 1 && !K.bad.length,
      sample, d0, fr, fill: fill.map((f) => f[0]), gate: gate && { sig: { frac: gate.sig.gateFrac, key: gate.sig.gateKey }, own: gate.own, late: gate.late }, hop, end, bad: K.bad }));
  }
  check(`who is it: the dig is the last round: waiting slots that fill with light, the pictures pop in only once enough bone (and of the telling part) shows; the right pick blows the sand away and the dinosaur hops in (${rows.length} parks; the bones from the skeleton's drawing, its pixels: the browser)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ 4. random fast taps
{
  const rows = [];
  for (const seed of seeds()) {
    // (the dig first, dug and picked after a look; then two quick rounds rushed: a wrong pick the very step the pictures
    // are all there, then mashing. The second rushed round's look comes after the first rush: longer, one by one)
    const K = await game({ seed, rung: 1, deal: 'first' }); // (rung 1, the first ladder's floor: 3 pictures, two wrong to rush)
    const { G, H } = K;
    if (!(await K.start()) || !K.ready(0)) { rows.push(row(seed, { missing: 'the dig never showed its pictures' })); continue; }
    const st0 = G.save.stars;
    K.right(0.9);
    const rush = (k) => {
      if (!H.until(() => G.table.g?.at === k, 30)) return null;
      K.said.length = 0; // (from the round's start: what is said while its pictures come)
      if (!H.until(() => K.cur()?.on && !K.cur().done, 30)) return null;
      const c = K.cur(), named = c.R.choices.filter((p) => K.said.includes(name(p[0]))).length;
      K.card(K.wrongIdx()); // (at once: the very step they are all there)
      for (let j = 0; j < 3; j++) { H.step(0.05); K.card(j); } // (mashing: wiggles during the lock)
      K.unlocked();
      for (let j = 0; j < 3 && !c.done; j++) if (!c.cards[j].classList.contains('fade')) { K.card(j); H.step(0.05); K.unlocked(); }
      return { log: { ...c.sig }, extra: G.table.g.extra, named };
    };
    const r1 = rush(1);
    const r2 = rush(2);
    if (!r1 || !r2) { rows.push(row(seed, { missing: 'a quick round never showed its pictures', r1, r2 })); continue; }
    const g1 = K.gates.find((x) => x.at === 1), g2 = K.gates.find((x) => x.at === 2), t2 = K.shown.filter((x) => x.at === 2).map((x) => x.t);
    H.until(() => G.table.state.phase === 'end', 20);
    const end = { last: G.table.state.last, sig: G.table.state.lastSig, rec: { ...G.save.games.whois }, lv: { ...G.save.games.lv.whois }, stars: G.save.stars, result: G.table.root?.dataset.result };
    rows.push(row(seed, {
      ok: r1.log.rushed && r2.log.rushed && r1.extra >= 0.5 && !!g1 && !!g2 && g2.look >= g1.look + 0.45 && t2.length === 3 && t2.every((t, i) => !i || t - t2[i - 1] >= 0.85) && r1.named === 0 && r2.named === 3
        && end.result === 'together' && end.sig?.random && end.sig.why.includes('fast') && end.sig.why.includes('rush') && end.sig.done && end.stars === st0 && end.lv.lv < 1 // (from rung 1: down, not up)
       
        && end.rec.played === 1 && end.rec.calm === 0 && !K.bad.length,
      r1: r1.log, r2: r2.log, extra: r1.extra, looks: [g1?.look, g2?.look], t2, named: [r1.named, r2.named], end, bad: K.bad }));
  }
  check(`who is it: random fast taps (two rounds rushed: a wrong pick the moment the pictures come, then mashing): the next look is longer and the pictures then come one by one, each with its name; the table sees it as tapped at random (fast first picks and the rushing sign): the party plays, but no star, and his rung does not move up (${rows.length} parks)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ 5. a clean game
{
  const rows = [];
  for (const seed of seeds()) {
    const K = await game({ seed });
    const { G, H } = K;
    if (!(await K.start())) { rows.push(row(seed, { missing: 'no game' })); continue; }
    const sB = { rung: G.table.rung, stars: G.save.stars };
    let k = 0;
    for (; k < 3; k++) { if (!K.ready(k)) break; K.right(0.8); }
    if (k < 3) { rows.push(row(seed, { missing: `round ${k + 1} never showed its pictures` })); continue; }
    H.until(() => G.table.state.phase === 'end', 30);
    const endB = { rec: { ...G.save.games.whois }, sig: G.table.state.lastSig, lv: { ...G.save.games.lv.whois }, stars: G.save.stars };
    H.until(() => G.table.state.phase === 'menu', 20);
    W.forceNext((lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' }));
    G.table.palmUntil = 0; G.table.downs = [];
    K.tap(G.table.menu.querySelector('[data-game="whois"]'), 70);
    H.until(() => K.cur()?.on, 20);
    const sC = { rung: G.table.rung, level: K.lab()?.level };
    rows.push(row(seed, {
      ok: sB.rung === 0 && endB.sig?.done && !endB.sig.random && endB.sig.err === 0 && endB.sig.y > 0 && endB.stars === sB.stars + 1 && endB.lv.lv >= 0.5 && sC.rung === 1 && sC.level === 1
        && endB.rec.played === 1 && !K.bad.length,
      sB, endB, sC, bad: K.bad }));
  }
  check(`who is it: a clean game (every picture right first time, after a look) is not random, pays a star and moves him up: the next game is dealt one rung higher (${rows.length} parks)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ the friend picks with him (#210)
// The hint ladder's last rung: the friend's footprint picks the right picture with him. The round is done and the ladder
// ends, but the pick is not his right answer (it raised the hit rate the random-tapping sign reads; spot the difference
// and the song had the same, table-help).
{
  const rows = [];
  for (const seed of seeds()) {
    const K = await game({ seed, rung: 1 });
    const { G, H } = K, T = G.table;
    if (!(await K.start()) || !K.ready(0)) { rows.push(row(seed, { missing: 'round 1 never showed its pictures' })); continue; }
    const c = K.cur(), r0 = T._sig?.right ?? 0, at0 = T.g.at;
    const gave = H.until(() => T.plugin.help(T), 10);
    // (the ladder on and the progress clock long stopped, as when the friend comes: its pick ends the one and restarts the other)
    if (T.lad) { T.lad.on = true; T.lad.n = 3; } if (T._sig) { T._sig.lastRight = -99; T._sig.stuckHint = true; }
    H.until(() => c.done, 5);
    const r = { gave, done: !!c.done, right: (T._sig?.right ?? 0) - r0, helped: !!c.sig.helped, lad: !!T.lad, ladder: !!T.lad?.on, clock: T._sig?.lastRight > -99 && !T._sig?.stuckHint }; // (lad: a ladder there to end; without one "it ends" says nothing, the review of #210)
    H.until(() => T.g?.at === at0 + 1, 10);
    r.next = T.g?.at === at0 + 1;
    rows.push(row(seed, { ok: r.gave && r.done && r.right === 0 && r.helped && r.next && r.lad && !r.ladder && r.clock, ...r }));
  }
  check(`who is it: the friend picks the right picture with him (the ladder's last rung): the round is done, the hint ladder ends and the progress clock starts again, and the next round comes, but it is not one of his right answers (#210) (${rows.length} parks)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ the act-out and his look (#216, #219)
// The act-out comes at twice a round's look and pick (SKILL.pause: 7.5 s with 3 pictures, so 15 s; owner, #219 2b). A
// child who looks 12 s before he picks the right one, every round, never sees it: no hint, the game is his. One who taps
// the table at 13 s (a touch, no pick), sees the act-out at 15 s and then picks the right one: the act-out showed him the
// answer, his pick took it, so it counts as help (the review of #216, B1), though his pause since the touch is short.
{
  const rows = [];
  const touch = (T, H) => { const o = { bubbles: true, cancelable: true, clientX: 2, clientY: 2, pointerId: 11, isPrimary: true, pointerType: 'touch', button: 0 }; T.board.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 })); H.clock.t += 80; T.board.dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 })); };
  // (and at rung 10, 4 pictures: a round's look 9 s, the act-out at 18 s; a look of 16 s never sees it: the tests' review A4)
  for (const seed of seeds()) for (const [who, rung] of [['looks', 1], ['takes', 1], ['looks', 10], ['takes', 10]]) {
    const K = await game({ seed, rung });
    const at0 = rung === 10 ? 18 : 15, n = rung === 10 ? 4 : 3;
    const { G, H } = K, T = G.table;
    if (!(await K.start())) { rows.push(row(seed, { who, rung, missing: 'the game' })); continue; }
    let acts = 0, rounds = 0, at = [];
    for (let k = 0; k < n; k++) {
      if (!K.ready(k)) break;
      const c = K.cur(), n0 = T.g.charades ?? 0;
      if (who === 'looks') H.until(() => T.g.clock - c.shownAt >= at0 - 3, at0);
      else { H.until(() => T.g.clock - c.shownAt >= at0 - 2, at0); touch(T, H); H.until(() => (T.g.charades ?? 0) > n0, 4); at.push(+(T.g.clock - c.shownAt).toFixed(1)); H.step(1); }
      acts += (T.g.charades ?? 0) - n0;
      K.card(c.R.choices.findIndex((p) => p[0] === c.R.target[0]));
      H.until(() => c.done, 5); rounds++;
    }
    H.until(() => T.state.phase === 'end' || T.state.phase === 'menu', 20);
    const s = T.lastSig;
    const ok = rounds === n && s?.done && s.rung === rung && s.err === 0 && s.how === 'finished' && s.good && (who === 'looks' ? acts === 0 && s.hints === 0 && (rung > 1 || s.y > 0) : acts === n && at.every((x) => x >= at0 - 0.1 && x < at0 + 1) && s.hints === n && s.y <= 0);
    rows.push(row(seed, { ok, who, rung, rounds, acts, at, hints: s?.hints, how: s?.how, y: s?.y, good: s?.good }));
  }
  check(`who is it: the act-out comes at twice a round's look (15 s with 3 pictures, 18 s with 4, #219): a child who looks 3 s less before each pick never sees it, no hint (at level 1 his level goes up); one who touches the table 2 s before it and picks the right one just after the act-out took its help: a hint each round, never up (#216's review B1) (${rows.length} games)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// The friend's pick drops the act-out waiting for him (the tests' review of #216, D): round 1 he touches the table every
// 4 s and picks nothing (the act-out shows the answer and waits: his pauses are short), until the friend picks with him;
// round 2 he looks 16 s and picks the right one: one hint for round 2 (its act-out), not round 1's too
{
  const rows = [];
  const touch = (T, H) => { const o = { bubbles: true, cancelable: true, clientX: 2, clientY: 2, pointerId: 11, isPrimary: true, pointerType: 'touch', button: 0 }; T.board.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 })); H.clock.t += 80; T.board.dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 })); };
  for (const seed of seeds()) {
    const K = await game({ seed, rung: 1 });
    const { G, H } = K, T = G.table;
    if (!(await K.start()) || !K.ready(0)) { rows.push(row(seed, { missing: 'the game' })); continue; }
    const c = K.cur();
    for (let k = 0; k < 30 && !c.done; k++) { H.step(4); if (!c.done && !T.busy) touch(T, H); }
    const friend = !!T._sig?.helped && c.done, pend = T._sig?.pend.length ?? -1;
    if (!K.ready(1)) { rows.push(row(seed, { friend, missing: 'round 2' })); continue; }
    const c2 = K.cur(), h1 = T._sig.hints;
    H.until(() => T.g.clock - c2.shownAt >= 16, 18);
    K.card(c2.R.choices.findIndex((p) => p[0] === c2.R.target[0]));
    H.until(() => c2.done, 5);
    const h2 = T._sig?.hints;
    rows.push(row(seed, { ok: friend && pend === 0 && h2 - h1 === 1, friend, pend, h1, h2 }));
  }
  check(`who is it: the friend's pick drops a pause's hint still waiting for him (an act-out while he only touched the table): his next round's long look counts its own act-out only (${rows.length} games)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ played well (#214)
// Who is it's own number: at most 2 wrong picks in a game of 3 rounds (3 in 4). A random picker among 3 pictures stays
// within it in about a third of games; a child who looks gets most first picks right. 3 wrong picks: the party, no star.
{
  const rows = [];
  for (const seed of seeds()) for (const wrong of [2, 3]) {
    const K = await game({ seed, rung: 1 });
    const { G, H } = K, T = G.table;
    if (!(await K.start())) { rows.push(row(seed, { wrong, missing: 'the game' })); continue; }
    G.save.games.stars = null;
    let rounds = 0;
    for (let k = 0; k < 3; k++) {
      if (!K.ready(k)) break;
      const c = K.cur(); H.step(2);
      if (k < wrong) { K.card(K.wrongIdx()); K.unlocked(); H.step(1); }
      K.card(c.R.choices.findIndex((p) => p[0] === c.R.target[0]));
      H.until(() => c.done, 5); rounds++;
    }
    H.until(() => T.state.phase === 'menu', 30);
    const s = T.lastSig, paid = G.save.games.stars === 2;
    rows.push(row(seed, { ok: rounds === 3 && s?.done && s.err === wrong && !s.random && (wrong <= 2 ? s.good && paid : s.good === false && !paid), wrong, rounds, err: s?.err, random: s?.random, good: s?.good, paid }));
  }
  check(`who is it: played well (#214): a game of 3 rounds with 2 wrong picks pays its star; with 3 (a random picker's game) the party plays, no star (${rows.length / 2} parks)`,
    rows.length && rows.every((r) => r.ok), report(rows));
  // (a game of 4 rounds, rung 10 and up since #189, allows one more: 3 wrong picks played well, 4 not; the floor's 2
  // pictures one, and not a rushed one; its rule, case by case)
  D ??= await import('../../src/scenes/games/whois-deal.js');
  const S = D.SKILL, w = (rung, err, log) => S.well({ rung, err }, log && { g: { log } }).ok, four = D.LEVELS.map((L, r) => (L.rounds === 4 ? r : -1)).filter((r) => r >= 0);
  const floor = [w(0, 1, [{ rushed: false }]), w(0, 2), w(0, 1, [{ rushed: false }, { rushed: true }]), w(0, 0)];
  check('who is it: played well (#214) in a game of 4 rounds (rung 10 and up): 3 wrong picks are within it, 4 are not; in 3 rounds 2 are, 3 are not; at the floor (2 pictures) 1 is, 2 are not, nor 1 with a rushed round',
    four.join() === '10,11,12,13,14' && four.every((r) => w(r, 3) && !w(r, 4)) && w(1, 2) && !w(1, 3) && w(9, 2) && !w(9, 3) && floor.join() === 'true,false,false,true', { four, r10: [w(10, 3), w(10, 4)], r1: [w(1, 2), w(1, 3)], floor });
}

// A slow random picker (a random picture still there, 2–3 s after they come; again after a wrong one) plays ten games in
// a row from a new record: a game with a wrong pick never moves him up (the review of #216, P5: one game in four moved
// him up, one wrong pick +0.38), so his level stays near the floor
{
  const rows = [];
  for (const seed of seeds()) {
    const K = await game({ seed });
    const { G, H } = K, T = G.table;
    // (his own mulberry32, not a minstd stream: with 2 pictures at the floor, #189, seed 3's minstd picks fell on the right
    // picture in 12 of 13 rounds, a lucky streak that is no random picker)
    let z = 7 + seed * 7919; const rnd = () => { z = (z + 0x6d2b79f5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const lvs = [], ups = [];
    for (let n = 0; n < 10; n++) {
      if (!(await K.start())) break;
      const lv0 = G.save.games.lv.whois?.lv ?? 0;
      // (the game's own rounds: a wait for a fourth round in a game of three ran its 30 s at the menu after every game)
      for (let k = 0, nR = T.g.rounds.length; k < nR; k++) {
        if (!K.ready(k)) break;
        const c = K.cur();
        for (let tries = 0; tries < 5 && !c.done; tries++) {
          H.step(2 + rnd());
          const open = c.cards.map((b, i) => [b, i]).filter(([b]) => !b.classList.contains('fade'));
          K.card(open[Math.floor(rnd() * open.length)][1]); K.unlocked(); H.step(0.2);
        }
        H.until(() => c.done, 5);
      }
      H.until(() => T.state.phase === 'menu', 30);
      const s = T.lastSig, lv = G.save.games.lv.whois.lv;
      lvs.push(+lv.toFixed(2));
      if (lv > lv0 + 1e-9) ups.push({ n, err: s?.err });
    }
    rows.push(row(seed, { ok: lvs.length === 10 && Math.max(...lvs) < 2 && ups.every((u) => u.err === 0), lvs, ups }));
  }
  // (a lucky game, all three first picks right, is one a child who looks plays too: it may move him up; seed 1 has three)
  const end = rows.reduce((a, r) => a + (r.lvs?.at(-1) ?? 9), 0) / Math.max(1, rows.length);
  check(`who is it: a slow random picker's ten games in a row from a new record: only a game with no wrong pick moves him up; his level stays under rung 2 after every game and ends under rung 1 on average (${rows.length} parks; ${rows.reduce((a, r) => a + (r.ups?.length ?? 0), 0)} games up; end ${end.toFixed(2)}, max ${Math.max(...rows.flatMap((r) => r.lvs ?? [0]))})`,
    rows.length && rows.every((r) => r.ok) && end < 1, report(rows));
}

// ============================================================================ 6–8. the friend helps; he leaves
{
  const rows = { act: [], nudge: [], left: [] };
  for (const seed of seeds()) {
    const K = await game({ seed, rung: 1 });
    const { G, H } = K, T = G.table;
    if (!(await K.start()) || !K.ready(0)) { rows.act.push(row(seed, { missing: 'round 1 never showed its pictures' })); continue; }
    const c = K.cur(), c0 = K.lab(), act = charadeOf(c0.target), want = { honk: 'ooh', hops: 'hop' }[act] ?? act;
    // (he hesitates: no finger anywhere)
    H.until(() => (T.g.charades ?? 0) > 0, 30);
    const auto = { charades: T.g.charades, emote: T.actor.emoteName, since: +(T.g.clock - c.shownAt).toFixed(2), log: { ...c.sig } };
    // (a pat in the middle of the act-out: the clue plays on, no giggle over it; review of #181)
    H.step(0.3);
    const mid = H.spotOn(T.actor);
    if (mid) { H.ev('pointerdown', mid[0], mid[1], 8); H.clock.t += 80; H.ev('pointerup', mid[0], mid[1], 8); }
    H.step(0.2);
    auto.during = T.actor.emoteName;
    H.step(2.1);
    // (a real finger on the friend in the 3-D picture, where the game's own picking finds it: game.js hands it to the
    // table. It is a pat, never a hint: #215, the owner)
    const at = H.spotOn(T.actor), hints0 = T.state.sig.hints, wave0 = T.waveT;
    if (at) { H.ev('pointerdown', at[0], at[1], 9); H.clock.t += 80; H.ev('pointerup', at[0], at[1], 9); }
    H.step(0.3);
    const pat = { charades: T.g.charades, hints: T.state.sig.hints, hints0, patted: T.waveT > wave0, own: Object.prototype.hasOwnProperty.call(T, 'tapScene') };
    rows.act.push(row(seed, {
      // (#219: the act-out comes at twice a round's look, 2 × 7.5 s at level 1, and counts then: his look is that long)
      ok: c0.level === 1 && auto.charades === 1 && auto.since >= 14.9 && auto.since < 16 && auto.emote === want && auto.during === want && auto.log.charade && !!at && pat.charades === 1 && pat.hints === hints0 && hints0 === 1 && pat.patted && !pat.own,
      act, auto, at, pat }));
    // stuck: 20 s of his turn without a touch
    const quiet = H.until(() => T._nudged === true || !!c.cards.find((b) => b.classList.contains('wiggle')) || T.g.clock - c.shownAt >= 18.5, 20) && T.g.clock - c.shownAt < 18.5;
    const early = { nudged: !!T._nudged, wiggle: c.cards.filter((b) => b.classList.contains('wiggle')).map((b) => b.dataset.sp), since: +(T.g.clock - c.shownAt).toFixed(2) };
    H.until(() => T._nudged === true, 40);
    const nudge = { el: c.cards.find((b) => b.classList.contains('wiggle'))?.dataset.sp ?? null, sig: c.sig.nudged, since: +(T.g.clock - c.shownAt).toFixed(2), hints: T.state.sig.hints };
    // (by then his look is past 15 s: the act-out counts, and the nudge: two hints, #216)
    rows.nudge.push(row(seed, { ok: !quiet && nudge.el === c.R.target[0] && nudge.sig && nudge.since >= 19.9 && nudge.since < 21.5 && nudge.hints === 2, early, nudge, target: c.R.target[0] }));
    // (he then picks the two wrong ones, and leaves: two answers, so the leaving counts; no right pick after the help, so he
    // was stuck when he left, B5)
    const lv0 = G.save.games.lv.whois.lv, played0 = G.save.games.whois.played;
    K.card(K.wrongIdx()); K.unlocked(); H.step(0.5);
    K.card(K.wrongIdx()); K.unlocked(); H.step(0.5);
    const at1 = T.g?.at === 0 && !c.done ? 1 : -1;
    G.hud.xPress();
    H.until(() => G.mode === 'play', 10);
    const left = { mode: G.mode, sig: T.lastSig, lv: G.save.games.lv.whois.lv, played: G.save.games.whois.played };
    rows.left.push(row(seed, {
      ok: at1 === 1 && left.mode === 'play' && left.sig?.left === 'x' && left.sig.acts === 2 && left.sig.struggle && left.sig.hints >= 2 && left.lv < lv0 && left.played === played0,
      at1, lv0, played0, left }));
  }
  check(`who is it: when he hesitates the friend acts the mystery out (15 s after the pictures came: twice a round's look, #219), and his look being that long it is a hint (#216); a finger on the friend is a pat (it giggles), never another act-out or a hint (#215), and a pat during the act-out does not cut it short (${rows.act.length} parks)`,
    rows.act.length && rows.act.every((r) => r.ok), report(rows.act));
  check(`who is it: stuck for 20 s, the right picture wiggles (the friend helps), and not before; by then the act-out and the nudge are two hints (a look past twice a round's, #216) (${rows.nudge.length} parks)`,
    rows.nudge.length && rows.nudge.every((r) => r.ok), report(rows.nudge));
  check(`who is it: left with the ✕ just after it had to help him (the act-out, the nudge, then two wrong picks and no right one): the shared rule reads it as too hard, his level goes down; no game counted (${rows.left.length} parks)`,
    rows.left.length && rows.left.every((r) => r.ok), report(rows.left));
}

// ============================================================================ 9. "it's me!"
{
  const rows = [];
  for (const seed of seeds()) {
    const trex = ['trex', 4, 2, null], steg = ['stegosaurus', 1, 2, null], brach = ['brachiosaurus', 1, 2, null], tri = ['triceratops', 1, 2, null];
    const rounds = [{ kind: 'shadow', target: trex, choices: [steg, trex, brach], ob: {}, key: 'head' }, { kind: 'shadow', target: steg, choices: [tri, brach, steg], ob: {}, key: 'back' }];
    const H0 = await game({ seed, rounds });
    const { G, H } = H0;
    const friend = G.actors.find((a) => a.data.sp === 'trex');
    if (!G.openTable(friend, 'park') || !(await H0.start()) || G.table.actor !== friend || !H0.ready(0)) { rows.push(row(seed, { missing: 'no game with the T. rex', friend: G.table.actor?.data.sp })); continue; }
    const seen = (sec) => { const em = new Set(); H.until(() => { if (friend.emoteName) em.add(friend.emoteName); return false; }, sec); return [...em]; };
    H0.card(1);
    const me = seen(1.2);
    if (!H0.ready(1)) { rows.push(row(seed, { missing: 'round 2 never showed its pictures', me })); continue; }
    H0.card(2);
    const other = seen(1.4);
    rows.push(row(seed, { ok: me.includes('spin') && !other.includes('spin') && other.includes('cheer'), me, other }));
  }
  check(`who is it: "it's me!" (a spin) when the mystery is the friend's own kind, a cheer when it is another (${rows.length} parks; the layout on three screens: the browser)`,
    rows.length && rows.every((r) => r.ok), report(rows));
}

// ============================================================================ 10–11. the first dig shows how; a dig the friend opened alone
{
  const rows = { first: [], alone: [] };
  // (and one park more whose first dig is a Pachycephalosaurus: its pawful alone uncovers more than 12 % of the bone, the
  // case of #204, which seeds 1–3 do not deal: 0.134 of the bone in park 2)
  const pachy = (lv, own, rnd) => {
    const rs = D.deal(lv, own, rnd, [], { digs: 1, at: 'first' }), r = rs.find((x) => x.kind === 'dig'), P = ['pachycephalosaurus', 1, 2, null];
    if (r && r.target[0] !== P[0]) { const old = r.target; r.choices = r.choices.filter((x) => x[0] !== P[0]).map((x) => (x === old ? P : x)); if (!r.choices.includes(P)) r.choices[0] = P; r.target = P; }
    return rs;
  };
  for (const { seed, rounds } of [...seeds().map((seed) => ({ seed, rounds: null })), { seed: 2, rounds: pachy }]) {
    for (const alone of rounds ? [false] : [false, true]) {
      const K = await game({ seed, deal: 'first', rounds });
      const { G, H } = K, list = alone ? rows.alone : rows.first;
      if (G.save.learn) delete G.save.learn.dig;
      G.coach.ready();
      if (!(await K.start()) || !H.until(() => K.cur()?.dig?.ready && K.cur().dig._node, 5)) { list.push(row(seed, { missing: 'no dig' })); continue; }
      const c = K.cur(), d = c.dig, e = c.clue.el;
      if (K.digs.at(-1)?.missing) { list.push(row(seed, { missing: K.digs.at(-1).missing })); continue; }
      // (the hand's target as a page lays it out and draws it: its box on the board, fully shown; node has neither)
      const box = () => { const s = e.style, x = parseFloat(s.left) || 0, y = parseFloat(s.top) || 0, w = parseFloat(s.width) || 0, h = parseFloat(s.height) || 0; return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y }; };
      e.getBoundingClientRect = box; e.style.opacity = '1';
      const learned0 = G.coach.learned('dig');
      if (alone) {
        // he never touches the sand: the friend's big pawfuls when he is stuck (the table's nudge) dig it open
        // (and from the moment the pictures start to come, no rub hand over the open patch for 4 s: the review of #204 found
        // one coming up to 2 s after they were all there, from an offer still waiting)
        let n = 0, late = null;
        for (; n < 40 && !c.opening && !c.on; n++) { G.table.plugin.nudge(G.table); H.step(0.4); }
        const t1 = G.table.g.clock;
        H.until(() => { if (late == null && (c.opening || c.on) && G.coach.cur?.key === 'dig') late = +(G.table.g.clock - t1).toFixed(2); return G.table.g.clock - t1 >= 4; }, 6);
        H.until(() => c.on, 5);
        list.push(row(seed, { ok: !learned0 && c.on && d.digs === 0 && late == null && (G.save.learn?.dig ?? 0) === 0 && !G.coach.learned('dig') && !K.bad.length, n, on: c.on, digs: d.digs, late, learn: G.save.learn?.dig ?? 0, gate: K.gates[0], bad: K.bad }));
        continue;
      }
      // (the friend's pawful comes 1.6 s in; the hand from 2.8 s, while little shows or he has not dug yet: whois.js tick)
      let hand = null;
      H.until(() => { if (G.coach.cur?.key === 'dig') hand = { t: +G.table.g.clock.toFixed(2), frac: +d.frac.toFixed(3) }; return !!hand || G.table.g.clock >= 2.6; }, 5);
      const paw = +d.frac.toFixed(3);
      H.until(() => { if (G.coach.cur?.key === 'dig') hand = { t: +G.table.g.clock.toFixed(2), frac: +d.frac.toFixed(3) }; return !!hand; }, 10);
      const showing = G.coach.cur?.key === 'dig', down = { bubbles: true, cancelable: true, pointerId: 9, clientX: d.lay.w / 2, clientY: d.lay.h / 2, pointerType: 'touch', buttons: 1 };
      e.dispatchEvent(new K.H.win.PointerEvent('pointerdown', down));
      const gone = G.coach.cur?.key !== 'dig';
      // (a stroke across the sand, then he digs on until the pictures come: the lesson counts once)
      for (let x = 0.5; x <= 0.9; x += 0.05) e.dispatchEvent(new K.H.win.PointerEvent('pointermove', { ...down, clientX: d.lay.w * x }));
      e.dispatchEvent(new K.H.win.PointerEvent('pointerup', { ...down, clientX: d.lay.w * 0.9, buttons: 0 }));
      const digs = d.digs;
      for (let k = 0; k < 16 && !c.on; k++) { K.pass(k); H.step(0.4); }
      H.until(() => c.on, 10);
      const learn1 = G.save.learn?.dig ?? 0;
      // (#204: where the friend's pawful alone uncovers 12 % of the bone or more the hand came never; it must come in
      // every park now, and those parks are counted: they are the ones that tested the fix)
      const bug = paw >= 0.12;
      list.push(row(seed, { ok: !learned0 && paw > 0 && !!hand && hand.t <= 8 && showing && gone && digs > 0 && c.on && learn1 === 1 && !K.bad.length, bug, learned0, paw, hand, showing, gone, digs, learn1, gate: K.gates[0], bad: K.bad }));
    }
  }
  const big = rows.first.filter((r) => r.bug).length;
  check(`who is it: the first dig shows how: the friend digs a big pawful off the sand, the hand rubs the sand while he does not dig and goes when he digs; the gate after his own strokes counts once for the lesson (${rows.first.length} parks; in ${big} the pawful alone uncovered 12 % or more, #204; the hand on the patch as drawn: the browser)`,
    rows.first.length && rows.first.every((r) => r.ok) && big >= 1, report(rows.first));
  check(`who is it: a dig the friend opened alone (he never touched the sand) shows the pictures but does not count for the lesson, and no rub hand comes over the open patch once the pictures come (${rows.alone.length} parks)`,
    rows.alone.length && rows.alone.every((r) => r.ok), report(rows.alone));
}

// ============================================================================ 12. every rung, to its end (#189)
// A child who knows them plays a game on every rung of the ladder (one park each): he digs the dig open and picks the
// right picture after a look, every round; the game ends with the party and a star, on that rung. The dig's knobs are
// the rung's own (its place in the patch, either way round, a kid's or a baby's skeleton, on its back or under a
// boulder) but for its missing bones (this test counts the bones from the drawing, which leaves them out at random): the
// pictures still come only once enough bone shows, and the bones lie in the patch.
{
  const rows = [];
  D ??= await import('../../src/scenes/games/whois-deal.js');
  for (let rung = 0; rung <= D.MAX_LEVEL; rung++) {
    const seed = 1 + (rung % 3), whole = (lv, own, rnd) => D.deal(lv, own, rnd, [], { digs: 1, at: 'last' }).map((R) => (R.kind === 'dig' ? { ...R, ob: { ...R.ob, missing: 0 } } : R));
    const K = await game({ seed, rung, rounds: whole }), { G, H } = K, T = G.table;
    if (!(await K.start())) { rows.push(row(seed, { rung, missing: 'the game' })); continue; }
    const L = D.LEVELS[rung], got = [];
    for (let k = 0; k < L.rounds; k++) {
      if (!K.ready(k)) break;
      const c = K.cur(); got.push({ kind: c.R.kind, n: c.cards.length, ob: c.R.kind === 'dig' ? { ...c.R.ob, tilt: Math.round(c.R.ob.tilt) } : undefined });
      K.right(0.9); H.until(() => c.done, 5);
    }
    H.until(() => T.state.phase === 'end', 20);
    const sig = T.lastSig, sample = K.digs.at(-1), d = K.gates.find((x) => x.kind === 'dig');
    const inPatch = sample && !sample.missing && sample.pts > 150;
    rows.push(row(seed, {
      rung,
      ok: got.length === L.rounds && got.every((x) => x.n === (x.kind === 'dig' ? D.LEVELS[L.dig.choices].n : L.n)) && got.at(-1).kind === 'dig' && sig?.rung === rung && sig.done && sig.err === 0 && !sig.random && sig.star
        && T.root?.dataset.result === 'together' && !!d?.own && gateOk(d.own) && inPatch && !K.bad.length
        && (rung >= 2 ? got.at(-1).ob.scale >= 0.85 && typeof got.at(-1).ob.mirror === 'boolean' : got.at(-1).ob.dx == null) && got.at(-1).ob.stage === (rung >= 12 ? 0 : rung >= 7 ? 1 : undefined),
      got: got.map((x) => x.kind + x.n), dig: got.at(-1)?.ob, sig: sig && { rung: sig.rung, done: sig.done, err: sig.err, star: sig.star, random: sig.random }, sample, gate: d && { own: d.own, late: d.late }, bad: K.bad }));
  }
  const mirrored = rows.filter((r) => r.dig?.mirror).length;
  check(`who is it: a child who knows them plays every rung to its end: each round's pictures (2 at the floor, 6 at the top; the dig those of its choices rung), the dig open once enough bone shows (anywhere in the patch and either way round from rung 2, a kid's skeleton from 7, a baby's from 12), his star (${rows.length} rungs, ${mirrored} digs the other way round)`,
    rows.length === D.MAX_LEVEL + 1 && rows.every((r) => r.ok) && mirrored >= 2 && mirrored <= rows.length - 4, report(rows));
}
// (the drawing itself: either way round is the same bones turned about the box's middle, head to the left; a kid's and a
// baby's skeleton are the body at that age, the skull a bigger share of it and the tail a smaller one, as the bodies grow)
{
  F ??= await import('../../src/scenes/games/fossil-draw.js');
  const box = [60, 40, 400, 220], cx = box[0] + box[2] / 2, bad = [];
  const ext = (cmds) => { let x0 = Infinity, x1 = -Infinity; const at = (x) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); };
    for (const q of cmds) { if (q.k === 'ell') { at(q.x - q.rx); at(q.x + q.rx); } else if (q.pts) q.pts.forEach((p) => at(p[0])); else for (const p of [q.a, q.b, q.p0, q.p1, q.p2]) if (p) at(p[0]); } return x1 - x0; };
  const share = (sp, st, part) => { const S = F.skeleton(sp, st), all = [...S.back, ...S.front]; return ext(all.filter((q) => q.part === part)) / ext(all); };
  for (const sp of ['trex', 'stegosaurus', 'triceratops', 'brachiosaurus']) {
    const a = F.drawSkeleton(sp, 520, 300, box, { tilt: 0.2, key: 'head', rnd: () => 0.5 }), m = F.drawSkeleton(sp, 520, 300, box, { tilt: 0.2, key: 'head', mirror: true, rnd: () => 0.5 });
    if (Math.abs(a.head[0] + m.head[0] - 2 * cx) > 0.01 || Math.abs(a.head[1] - m.head[1]) > 0.01 || m.head[0] > cx === a.head[0] > cx) bad.push(`${sp} mirrored: ${a.head} / ${m.head}`);
    const head = [0, 1, 2].map((st) => share(sp, st, 'head')), tail = [0, 1, 2].map((st) => share(sp, st, 'tail'));
    if (!(head[0] > head[1] && head[1] > head[2] && tail[0] < tail[2])) bad.push(`${sp} ages: head ${head.map((x) => x.toFixed(3))}, tail ${tail.map((x) => x.toFixed(3))}`);
    if (JSON.stringify(F.skeleton(sp)) !== JSON.stringify(F.skeleton(sp, 2))) bad.push(`${sp}: a grown-up's skeleton changed`);
  }
  check(`who is it: the dig's drawing either way round is the same skeleton turned about the box's middle (the skull the other side); a kid's and a baby's skeleton have a bigger skull and a shorter tail for their size, a grown-up's is as it was (4 species)`, !bad.length, bad);
}
// (a park from before the longer ladder: his record of the first ladder's rung 3, no version, opens on rung 6 at the
// table, the record mapped and marked; the save fixture's every field: tools/save-compat.mjs)
{
  const rows = [];
  for (const seed of seeds(1)) {
    const K = await game({ seed }), { G } = K;
    setRung(G, 3); delete G.save.games.lv.whois.v; // (as a park before it kept it)
    const ok0 = await K.start(), s = G.table.state.lab, rec = G.save.games.lv.whois;
    rows.push(row(seed, { ok: ok0 && G.table.rung === 6 && s?.level === 6 && rec.v === D.LADDER_V && rec.lv === 6 && rec.last === 6, rung: G.table.rung, level: s?.level, rec }));
  }
  check(`who is it: a level of the first ladder (rung 3, no version) opens on rung 6 at the table, the record mapped onto the longer ladder (#189)`, rows.every((r) => r.ok), report(rows));
}
