// Hide and seek's first-game lesson (#191, notes/games/pt3/release.md 3, notes/games/hide.md): his first game in his own
// park, round 1, the hint ladder starts lower and on the hider that shows most (its cover rustles at 2 s, a giggle and its
// tail up at 4 s), and 8 s after the last find the coach's hand taps the bit of it that shows, until he finds one or the
// peeks start (the game's own hints, which count: one thing pointing at a time). The hand and the early rustle and giggle
// are never hints for his level (#211), but a game in which he found the one the hand showed holds his level (it showed
// him the answer: noUp, Table.shown); round 2 and every later game are as ever; learned after two finished games, never
// by a game he leaves; none in a park whose lesson came along by the link (its games' records do not). While the ✕ is not
// learned it breathes during the game. The games lab plays it as it is (hide.test.mjs's ladder times: rung 1, 11 s and on). Pixels in software: tools/sim/lib-hide.mjs.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { useSoftPixels } from './lib-hide.mjs';
hushConsole();
await useSoftPixels();
const show = (rows) => (process.env.V ? rows : rows.filter((r) => !r.ok));
const r1 = (x) => (x == null ? x : +(+x).toFixed(1));
const P = (G) => G.parkGame;
/** The floor's first hint, the ladder as ever (not the lesson's): 8 s plus rung 0's `hint` (6 s since the longer ladder, #189). */
const { RUNGS } = await import('../../src/scenes/games/hide-spots.js'), FLOOR_RUSTLE = 8 + RUNGS[0].hint;

/** His park (three dinosaurs, hide and seek unlocked, never played), everything that could come in between switched off. */
async function park(seed, { edit = null } = {}) {
  const H = await makeGame({ scenario: 'his-park', seed, w: 1024, h: 768, edit: (s) => { s.games = {}; s.fresh = []; s.learn = { table: 2, gamePick: 2 }; edit?.(s); } });
  const { G, step } = H;
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  H.settle(); step(0.5); G.coach.ready();
  return H;
}
/** From the table's picture to the moment he may seek (null if it never gets there); `before`: just before the start. */
async function begin(H, before = null) {
  const { G } = H, a = G.actors.find((x) => x.data.id === 1);
  if (G.mode !== 'table' && !G.openTable(a, 'park')) return null;
  if (!(await H.untilAsync(() => G.table.state?.all?.includes('hide') && G.table.state.phase === 'menu', 20))) return null;
  before?.(); G.table.palmUntil = 0; G.table.start('hide');
  return H.until(() => P(G)?.phase === 'seek', 60) ? P(G) : null;
}
/** A screen point that finds h (the game's own picking), or null. */
const finds = (H, h, [x, y]) => { const { G } = H, g = P(G), open = g.hiders.filter((q) => !q.found).map((q) => q.a); const hit = G._pickActor(G._ray(x, y), open); return hit ? hit === h.a : g._spotAt(x, y) === h.spot; };
const tapPoint = (H, h) => {
  const s = H.spotOn(h.a); if (s && finds(H, h, s)) return s;
  for (const k of [0.5, 0.3, 0.7, 0.15, 0.85]) { const p = H.xy(h.spot.pos.clone().setY(h.spot.h * k)); if (finds(H, h, p)) return p; }
  return null;
};
const tap = (H, [x, y]) => { H.ev('pointerdown', x, y); H.ev('pointerup', x, y); };
/** Every hider of this round found by a tap, 0.6 s apart. */
const findAll = (H) => { for (let k = 0; k < 8; k++) { const g = P(H.G); if (g?.phase !== 'seek') break; const open = g.hiders.filter((x) => !x.found); if (!open.length) break; const p = open.map((h) => tapPoint(H, h)).find(Boolean); if (p) tap(H, p); H.step(0.6); } };
/** A game played through: every round found (or as far as taps find them), to the end. */
const playThrough = (H) => { for (let r = 1; r <= 3; r++) { if (!H.until(() => P(H.G)?.round === r && P(H.G).phase === 'seek', 40)) break; H.step(1); findAll(H); } return H.until(() => !P(H.G), 60); };

// ---------------------------------------------------------------------------------------------------- 1. the lesson's round
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), r = { seed };
    const g = await begin(H, () => H.G.hud.xBtn.classList.remove('learn')); // (the game's own breath, not the menu's carried over)
    if (!g) { rows.push({ ...r, missing: 'seek' }); continue; }
    const { G, until } = H, C = G.coach;
    r.lesson = g.lesson; r.breathes = G.hud.xBtn.classList.contains('learn'); const lv0 = g.lv?.lv;
    const most = g.hiders.filter((h) => h.place).reduce((m, h) => ((h.place.f ?? 0) > (m.place.f ?? 0) ? h : m));
    // the rustle at 2 s, the giggle at 4 s, on the one that shows most; the hand at 8 s on a bit of it a tap finds
    const t0 = g.findT;
    r.hand = until(() => C.cur?.skill === 'gHide', 10) ? r1(g.findT - t0) : null;
    r.lad = g.ladder.map((x) => `${x.k}@${x.t}`); r.aim = g.ladder.every((x) => x.id === most.a.data.id);
    const p = C.cur?.at?.(); r.point = !!p && finds(H, most, [p.x, p.y]);
    const h0 = g.sig.hints;
    if (p) tap(H, [p.x, p.y]); H.step(0.3);
    r.found = most.found && !most.helped; r.gone = C.cur?.skill !== 'gHide'; r.hints = g.sig.hints - h0;
    // the next one this round: the ladder from the find, low again, the hand again 8 s after it (a new key)
    const open = g.hiders.filter((h) => !h.found); // (findT: the time since the last find)
    r.again = open.length ? (until(() => C.cur?.skill === 'gHide' || P(G)?.round !== 1, 10) && C.cur?.skill === 'gHide' ? r1(g.findT) : null) : 'none';
    findAll(H);
    // round 2: as ever (the rustle at 6 s at the floor, no hand)
    until(() => g.round === 2 && g.phase === 'seek', 40);
    const n = g.ladder.length;
    r.r2hand = until(() => C.cur?.skill === 'gHide', 12); r.r2 = g.ladder.slice(n).map((x) => `${x.k}@${x.t}`);
    // the rest played through: the game holds his level (he found the one the hand showed)
    findAll(H); if (until(() => g.round === 3 && g.phase === 'seek', 40)) { H.step(1); findAll(H); }
    r.end = until(() => !P(G), 60); const s = G.table.lastSig;
    r.held = { done: s?.done, shown: s?.shown, noUp: s?.noUp, y: s?.y, lv0, lv: s?.lv };
    r.ok = r.breathes && r.end && r.held.done && r.held.shown === true && r.held.noUp && r.held.y <= 0 && r.held.lv <= r1(lv0) && r.lesson && r.lad[0]?.startsWith('rustle@2') && r.lad[1]?.startsWith('giggle@4') && r.lad.length === 2 && r.aim && r.hand >= 7.9 && r.hand <= 8.6 && r.point && r.found && r.gone && r.hints === 0
      && (r.again === 'none' || (r.again >= 7.9 && r.again <= 8.6)) && !r.r2hand && r.r2.length === 1 && r.r2[0].startsWith(`rustle@${FLOOR_RUSTLE}`);
    rows.push(r);
  }
  check('hide and seek, his first game in his park, round 1: the ladder lower on the one that shows most (a rustle at 2 s, a giggle and its tail at 4 s), the hand 8 s in on a bit of it a tap finds; his tap finds it (his own find, no hint) and the hand goes; again 8 s after that find; round 2 as ever (a rustle at 6 s at the floor, no hand); that game holds his level; the ✕ breathes (not learned)',
    rows.length === seeds().length && rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 2. a child who never taps
{
  // round 1 untouched: the hand while he looks, never once the peeks start (they are the game's hints: they count, as
  // ever); the hiders pop up by themselves and the round ends; the game goes on
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), r = { seed };
    const g = await begin(H);
    if (!g) { rows.push({ ...r, missing: 'seek' }); continue; }
    const { G, until } = H, C = G.coach, seen = { hand: 0, clash: 0 };
    r.ended = until(() => { if (C.cur?.skill === 'gHide') { seen.hand++; if (g.step > 2 && !g.target?.found) seen.clash++; } return g.round !== 1; }, 240);
    r.seen = seen; r.pops = g.sig.pops; r.hints = g.sig.hints; r.n = G.save.learn.gHide ?? 0;
    r.ok = r.ended && seen.hand > 0 && seen.clash === 0 && r.pops > 0 && r.n === 0;
    rows.push(r);
  }
  check('hide and seek, round 1 of his first game untouched: the hand while he looks, never once the peeks start; the hiders pop up by themselves and the next round comes; nothing learned',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 3. learned after two
{
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed), r = { seed }, { G } = H;
    // a game he leaves (the ✕ in round 1): it never counts
    let g = await begin(H);
    if (!g) { rows.push({ ...r, missing: 'seek' }); continue; }
    H.step(2); G.hud.xPress(); r.left = H.until(() => !P(G), 30); r.n0 = G.save.learn.gHide ?? 0; H.step(2);
    // a lesson game in which he finds them all himself before the hand's 8 s: it does not hold his level (the hand showed nothing)
    g = await begin(H); r.lesson1 = g?.lesson; const t1 = G.coach.clock;
    r.fin1 = playThrough(H); r.n1 = G.save.learn.gHide ?? 0;
    r.first = { hands: G.coach.log.filter((x) => x.skill === 'gHide' && x.t >= t1).length, pops: G.table.lastSig?.pops, shown: G.table.lastSig?.shown, noUp: G.table.lastSig?.noUp };
    H.step(2);
    g = await begin(H);
    r.lesson2 = g?.lesson; const n = g?.ladder.length ?? 0;
    r.hand2 = H.until(() => G.coach.cur?.skill === 'gHide', 12); r.r1 = g?.ladder.slice(n).map((x) => `${x.k}@${x.t}`);
    r.fin2 = playThrough(H); r.n2 = G.save.learn.gHide ?? 0; r.learned = G.coach.learned('gHide'); r.shown2 = G.table.lastSig?.shown;
    r.ok = r.left && r.n0 === 0 && r.shown2 === false && r.fin1 && r.n1 === 1 && r.lesson1 === true && r.first.hands === 0 && r.first.pops === 0 && r.first.shown === false && r.lesson2 === false && !r.hand2 && r.r1?.[0]?.startsWith(`rustle@${FLOOR_RUSTLE}`) && r.fin2 && r.n2 === 2 && r.learned;
    rows.push(r);
  }
  check('hide and seek: a game he leaves does not count for the lesson, a finished game does (all found by him before the hand: it does not hold his level); the second game has none (its round 1 as ever: a rustle at 6 s at the floor, no hand) and does not hold his level; after two it is learned',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 4. a park moved by the link
{
  // the lesson learned on another tablet (`learn` travels with the link, the games' records do not): his first hide and
  // seek in this park has no lesson (the ladder as ever, a rustle at 6 s at the floor; no hand)
  const rows = [];
  for (const seed of seeds()) {
    const H = await park(seed, { edit: (s) => { s.learn.gHide = 2; } }), r = { seed };
    const g = await begin(H);
    if (!g) { rows.push({ ...r, missing: 'seek' }); continue; }
    r.lesson = g.lesson; r.teach = g.teach;
    r.hand = H.until(() => H.G.coach.cur?.skill === 'gHide' || g.ladder.length > 0, 12) && H.G.coach.cur?.skill === 'gHide';
    r.lad = g.ladder.map((x) => `${x.k}@${x.t}`);
    r.ok = r.lesson === false && r.teach === false && !r.hand && r.lad[0]?.startsWith(`rustle@${FLOOR_RUSTLE}`);
    rows.push(r);
  }
  check('hide and seek in a park moved by the link with its lesson learned: no lesson (a rustle at 6 s at the floor, no hand)',
    rows.every((x) => x.ok), show(rows));
}

// ---------------------------------------------------------------------------------------------------- 5. one a tap can find
{
  // (seeds 36 and 49: the one that shows most cannot be found by a tap from where he looks, another one in front of it; 44
  // and 45 until the floor showed more, #189: a seed's places change with the rung)
  // the lesson aims at the one that shows most among those a tap finds: the ladder and the hand on it, his tap there finds it
  const rows = [];
  for (const seed of [36, 49]) {
    const H = await park(seed), r = { seed };
    const g = await begin(H);
    if (!g) { rows.push({ ...r, missing: 'seek' }); continue; }
    const { G, until } = H, C = G.coach;
    const by = g.hiders.filter((h) => h.place).sort((p, q) => (q.place.f ?? 0) - (p.place.f ?? 0));
    r.top = !!g._bit(by[0]);
    r.hand = until(() => C.cur?.skill === 'gHide', 10);
    const t = g.target; r.aim = t ? by.indexOf(t) : null; r.lad = g.ladder.every((x) => x.id === t?.a.data.id);
    const p = C.cur?.at?.(); r.point = !!p && !!t && finds(H, t, [p.x, p.y]);
    if (p) tap(H, [p.x, p.y]); H.step(0.3);
    r.found = !!t?.found;
    r.ok = !r.top && r.hand && r.aim > 0 && r.lad && r.point && r.found;
    rows.push(r);
  }
  check('hide and seek\'s lesson, when the one that shows most cannot be found by a tap: it aims at the one that shows most among those a tap finds (the ladder and the hand), and his tap there finds it',
    rows.every((x) => x.ok), show(rows));
}
