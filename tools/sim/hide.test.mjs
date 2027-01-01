// Hide and seek (#176; reworked after the owner's play test 3, #190: he is the seeker and everybody hides, a strip of the
// rounds and the hiders' faces, nobody stuck on its way; #199: the browser steps were flaky on frame timing). The game's
// rules on several seeds, its pixels drawn in software (tools/sim/lib-hide.mjs). The browser keeps what needs the real
// pixels and the page (tools/smoke-games-hide.mjs): the peek really shows on the GPU, a risen hider clear of the ✕ on a
// phone, the strip drawn at the top, and one game end to end through real taps.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { useSoftPixels, softMeasure, softBuf } from './lib-hide.mjs';
import { resize } from './lib-story.mjs';
import * as THREE from '../../src/three.js';
import * as SK from '../../src/dino/skill.js';
// (a dinosaur's box as it is posed now: three keeps a skinned mesh's box from its first measuring, whatever the pose was
// then, and every box here measured that stale one: the review of #190)
const freshBox = (o) => { o.traverse((m) => { if (m.isSkinnedMesh) m.boundingBox = null; }); return new THREE.Box3().setFromObject(o); };
hushConsole();
// (the games lab is loaded before any game: tools/sim/harness.mjs, and tools/sim/same-park.test.mjs for why)
const M = await useSoftPixels();
// (the game's own rungs: the share of a hider that shows; the least share of the screen a hider shows; the picture less its edges)
const { SHOW, PX_MIN, INNER, RUNGS: RUNGS_ } = await import('../../src/scenes/games/hide-spots.js');
// SEED=k plays every park k seeds further on (the 10-seed proof: notes/testing.md); PART=2,5 runs only those parts.
// @seeds-by-offset: with SEEDS=10 (the nightly) tools/sim/run.mjs runs this file again at SEED=10, 20 and 30.
const BASE = +(process.env.SEED ?? 0), ON = (k) => !process.env.PART || process.env.PART.split(',').includes(String(k));

/** His hide-and-seek record at rung r of this ladder (v: #189), sure of it (the next game plays exactly that rung). */
const setRung = (G, r) => {
  G.save.games = G.save.games && typeof G.save.games === 'object' ? G.save.games : {};
  G.save.games.lv = G.save.games.lv && typeof G.save.games.lv === 'object' ? G.save.games.lv : {};
  G.save.games.lv.hide = { lv: r, sd: 0.8, last: r, ys: [], n: 5, day: null, v: 2 };
};
/** The first ladder's rung r, where it went (hide-spots.js OLD_TO_NEW, #189): the checks below were written on it. */
const OLD = (r) => [1, 2, 3, 5, 6][r];
const lvRec = (G) => JSON.parse(JSON.stringify(G.save.games.lv.hide));

// (node's blank pictures are kept, each drawn once: harness.mjs makeGame's pictures 'keep', #226)

/** A park with the games lab on, everything that could come in between switched off. */
async function park({ seed = 1, scenario = 'games', w = 1024, h = 768, four = false } = {}) {
  const edit = four ? (s) => { s.dinos.push({ id: 4, sp: 'stegosaurus', seed: 7, xp: 130, area: s.dinos[0].area, tricks: [] }); s.dinos.forEach((d) => { d.xp = 130; }); } : null; // (four grown-ups: the widest row)
  const H = await makeGame({ scenario, seed: seed + BASE, edit, w, h, params: 'try=games&calm=weather,games&still=0' });
  const { G, step } = H;
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.together) G.together.off = true;
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle(); step(0.5);
  return H;
}

const here = (G) => G.actors.filter((a) => !a.removed && !a.asleep && a.data.area === G.save.area);
const inFence = (G, p, slack = 0.05) => G.world.clamp(p.clone(), 0).distanceTo(p) < slack;
const P = (G) => G.parkGame;
/** Under the ✕ as the game asks it (hide-spots.js underX): the outline of the projected corners in front of the camera, not one corner. */
const outlineUnder = (vs, xr) => { const f = vs.filter((v) => v.z < 1); return f.length > 0 && Math.max(...f.map((v) => v.x)) > xr.x0 && Math.max(...f.map((v) => v.y)) > xr.y0; };
/** They find their places the biggest first (it needs the big covers): each no taller than the one before. */
const bigFirst = (order) => order.length > 0 && order.every((h, i) => i === 0 || h.a.model.dims.height * h.a.model.scale <= order[i - 1].a.model.dims.height * order[i - 1].a.model.scale + 1e-9);
/** The row at the front: centred where they gather, and nobody standing in another (neighbours at least their two radii apart). */
const rowFits = (row) => {
  const xs = row.map((r) => r.x), mid = xs.reduce((m, x) => m + x, 0) / xs.length, by = [...row].sort((p, q) => p.x - q.x);
  return Math.abs(mid - row[0].home) < 0.3 && by.every((r, i) => i === 0 || r.x - by[i - 1].x >= 0.9 * (r.r + by[i - 1].r));
};
/** The strip on the page (where the page's CSS finds it, under the HUD): three dots, this round's a ring, a grey face per hider. */
const stripOk = (G, ids) => {
  const e = G.hud.root.ownerDocument.querySelector('.hidehud');
  if (!e?.isConnected) return false;
  const dots = [...e.querySelectorAll('.hdots i')].map((d) => d.className), faces = [...e.querySelectorAll('.hface')];
  return JSON.stringify(dots) === '["now","",""]' && JSON.stringify(faces.map((f) => +f.dataset.id).sort()) === JSON.stringify(ids) && faces.every((f) => !f.classList.contains('found') && f.querySelector('canvas'));
};

/**
 * Starts it from the table's picture with `friend` and follows it until he may seek: what was said and when, the phases,
 * where the row at the front stood. Returns that, or null if it never got there.
 */
async function start(H, friend = null, at = null) { // (at: { phase, fn }: fn(g) once, the first frame of that phase)
  const { G, step, untilAsync } = H;
  const a = friend ?? here(G)[0];
  if (G.mode !== 'table' && !G.openTable(a, 'park')) return null;
  if (!(await untilAsync(() => G.table.state?.all?.includes('hide') && G.table.state.phase === 'menu', 20))) return null;
  const said = [], say = G.speech.say.bind(G.speech);
  G.speech.say = (word, o) => { said.push({ t: +G.time.toFixed(2), word, dark: !!P(G)?._dark?.classList.contains('on') }); return say(word, o); };
  G.table.palmUntil = 0; G.table.start('hide');
  const seen = { phases: [], row: null, begin: null, darkWhileHiding: true, order: [] };
  for (let i = 0; i < 60 * 40; i++) {
    step(1 / 60);
    const g = P(G); if (!g) break;
    if (!seen.begin) seen.begin = { mode: G.mode, hud: G.hud.root.dataset.mode, moment: G.director.why('moment'), visitor: G.director.why('visitor'), table: !!G.hud.root.ownerDocument.querySelector('.gtable') };
    if (g.phase !== seen.phases.at(-1)) { seen.phases.push(g.phase); if (at && g.phase === at.phase) at.fn(g); }
    if (g.phase === 'count' && !seen.row) seen.row = g.hiders.map((h, k) => { const p = g._homeAt(k), a = h.a; // (gathered: where each one stands, and its place in the row)
      return { id: a.data.id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: a.radius, home: g.home.x, at: +Math.hypot(a.pos.x - p.x, a.pos.z - p.z).toFixed(2), inside: inFence(G, p) && inFence(G, a.pos) }; });
    if (g.phase === 'dark' && !g._dark.classList.contains('on')) seen.darkWhileHiding = false;
    if (g.phase === 'dark') for (const h of g.hiders) if (h.place && !seen.order.includes(h)) seen.order.push(h); // (the order they find their places in)
    if (g.phase === 'seek') break;
  }
  G.speech.say = say;
  seen.said = said.filter((x) => /^(one|two|three|four|five)!?$/i.test(String(x.word).trim()) || /^n[1-5]$/.test(x.word));
  return P(G)?.phase === 'seek' ? seen : null;
}

/** A finger on the park at a world point, through the game's own pointer path. */
const tapAt = (H, p) => { const [x, y] = H.xy(p); H.ev('pointerdown', x, y); H.ev('pointerup', x, y); return [x, y]; };
/** A tap on a hider (its body where the game's picking gives it to it, else its spot). */
/** A screen point where the game itself would find h: on what shows of it, or on its spot with no other hider in front
 * (a hider standing before another one's cover takes the tap: the game is right, a test that aims past it is not). */
const tapPoint = (H, h) => {
  const { G } = H, g = P(G), open = g.hiders.filter((x) => !x.found).map((x) => x.a);
  const finds = ([x, y]) => { const hit = G._pickActor(G._ray(x, y), open); return hit ? hit === h.a : g._spotAt(x, y) === h.spot; };
  const s = H.spotOn(h.a); if (s && finds(s)) return s;
  for (const k of [0.5, 0.3, 0.7, 0.15, 0.85]) { const p = H.xy(h.spot.pos.clone().setY(h.spot.h * k)); if (finds(p)) return p; }
  return null;
};
/** A tap that finds h (false, and no tap, when no point on the screen would). */
const tapHider = (H, h) => {
  const p = tapPoint(H, h); if (!p) return false;
  H.ev('pointerdown', p[0], p[1]); H.ev('pointerup', p[0], p[1]); return true;
};
/** Every hider of this round found by a tap, 0.6 s apart (a child who sees them). */
const findAll = (H) => { const { G, step } = H; for (let k = 0; k < 8; k++) { const g = P(G); if (g?.phase !== 'seek') break; const open = g.hiders.filter((x) => !x.found); if (!open.length) break;
  if (!open.some((h) => tapHider(H, h))) tapAt(H, open[0].spot.pos.clone().setY(open[0].spot.h * 0.5)); step(0.6); } }; // (one in front of another's cover first)
/** What must be gone when it ends: frozen, lying or hidden dinosaurs, props, the dark, the strip, the mode. */
const clean = (G) => {
  const props = []; G.scene.traverse((o) => { if (o.userData?.kind && o.userData?.mesh) props.push(o.userData.kind); });
  const doc = G.hud.root.ownerDocument;
  return { mode: G.mode, park: !!G.parkGame, frozen: G.actors.filter((a) => a.frozen || a.poseHook).map((a) => a.data.id), lying: G.actors.filter((a) => a.model.pose.crouch > 0.5 && !a.asleep).map((a) => a.data.id),
    hidden: G.actors.filter((a) => !a.model.group.visible || !a.model.group.parent).map((a) => a.data.id), props, dark: !!doc.querySelector('.hidedark'), strip: !!doc.querySelector('.hidehud'),
    cam: G.world.camFocus?.owner ?? null, hud: G.hud.root.dataset.mode, moment: G.director.why('moment'), peekTop: G.actors.filter((a) => a.peekTop != null).length };
};
const isClean = (c) => c.mode === 'play' && !c.park && !c.frozen.length && !c.lying.length && !c.hidden.length && !c.props.length && !c.dark && !c.strip && !c.peekTop;

// ---------------------------------------------------------------------------------------------- 1. the start, many parks
if (ON(1)) {
  const rows = [];
  const runs = [[1], [2], [3], [4], [5], [1, true], [2, true], [3, true, 844, 390]]; // (seed, four grown-ups, a phone)
  for (const [seed, four, w, h] of runs) {
    const scenario = four ? 'games+4' : 'games';
    const H = await park({ seed, four, w, h }), G = H.G;
    setRung(G, OLD(2));
    const friend = here(G)[0], n = here(G).length;
    const seen = await start(H, friend);
    if (!seen) { rows.push({ seed, scenario, failed: 'never seeking', mode: G.mode, phase: P(G)?.phase }); continue; }
    const s = P(G).state(), ids = s.hiders.map((x) => x.id).sort();
    // what shows now, the light back on, against what the game measured when it put each one there (a hider still a
    // hop high when it was placed showed little more than half of it: the hop before the dark)
    const shows = P(G).hiders.map((h) => { const r = M.measure(G, h.a.model.group); return +(r.vis / Math.max(1, r.total) / Math.max(1e-6, h.place.f)).toFixed(2); });
    const words = seen.said.map((x) => x.word);
    rows.push({
      seed, scenario, w: w ?? 1024, n, ok: true,
      all: s.hiders.length === n && s.hiders.some((x) => x.id === friend.data.id) && !('counter' in s),
      begin: seen.begin.hud === 'hide' && seen.begin.moment === 'mode' && seen.begin.visitor === 'mode' && !seen.begin.table,
      voice: words.length === 5 && seen.said.every((x) => x.dark), dark: seen.darkWhileHiding && !s.dark,
      phases: seen.phases.join('>'),
      row: !!seen.row && seen.row.every((r) => r.inside && r.at < 0.6) && rowFits(seen.row),
      strip: stripOk(G, ids),
      // (shows ≥ 0.75: the game's own line for placing one again, _recheck; the camera sways a little between: one at 0.79 on 80 parks)
      placed: s.hiders.every((x) => x.ok && x.f >= 0.04 && x.f <= 0.6 && !x.covered && x.peek) && shows.every((k) => k >= 0.75 && k <= 1.25) && bigFirst(seen.order), shows, moved: s.moved, peeks: s.hiders.filter((x) => x.peek?.shows).length,
      why: s.hiders.map((x) => [x.ok ? 1 : 0, x.covered ? 'cov' : '', x.peek ? 1 : 0, +x.f.toFixed(2)]), big: bigFirst(seen.order),
      off: s.hiders.map((x) => Math.abs(x.f - s.show)), // (how far from what his rung asks: each park's middle one, and all of them)
      spots: s.props >= 3 && s.spots.length >= s.hiders.length + 3, nSpots: `${s.spots.length}/${s.props}`, rung: s.rung === OLD(2) && s.rungNow === OLD(2) - 1 && s.show === SHOW[OLD(2) - 1],
      f: s.hiders.map((x) => x.f), rowAt: seen.row?.map((r) => r.x),
    });
  }
  const bad = (k) => rows.filter((r) => !r[k]).map((r) => ({ seed: r.seed, scenario: r.scenario, w: r.w, [k]: r[k], failed: r.failed, why: k === 'placed' ? r.why : undefined, big: k === 'placed' ? r.big : undefined }));
  const mid = (xs) => { const q = [...xs].sort((x, y) => x - y); return q.length ? q[Math.floor(q.length / 2)] : 1; };
  // (his rung sets the share: a place a little off is fine, a park of them is not; review: a share fixed at 0.4 passed every
  // check. Four grown-ups on a phone, the strip kept clear, find fewer good covers: two of four at 0.44 and 0.32 for 0.18,
  // showing more, the easy side; at least half of each park's hiders get about what is asked)
  // Four on a phone may show more than asked, never less (hide.md: the easy side; a park after #210 had three of four at
  // 0.33–0.40 for 0.18): none harder than asked, one about right
  for (const r of rows) {
    const phone4 = r.scenario === 'games+4' && r.w < 900;
    r.near = !!r.off && (phone4 ? r.f.every((f) => f >= SHOW[OLD(2) - 1] - 0.06) && r.off.some((o) => o <= 0.06) : r.off.filter((o) => o <= 0.06).length >= r.off.length / 2);
  }
  const offAll = +mid(rows.flatMap((r) => r.off ?? [1])).toFixed(3);
  check('hide and seek: from the table\'s picture it plays in the park (no moments or visitors meanwhile, the table gone) and everybody hides, the one he played with too (8 parks, 3 and 4 dinosaurs, a phone among them)',
    rows.every((r) => r.ok && r.all && r.begin), { bad: [...bad('ok'), ...bad('all'), ...bad('begin')] });
  check('hide and seek: they gather in a row at the front, centred, inside the fence and none standing in another (four grown-ups too), then the screen goes dark and a voice counts one to five in the dark',
    rows.every((r) => r.ok && r.row && r.voice && r.dark && r.phases === 'gather>count>dark>seek'), { bad: [...bad('row'), ...bad('voice'), ...bad('dark')], phases: rows.map((r) => r.phases), rows: rows.map((r) => r.rowAt) });
  check('hide and seek: the light comes back: every hider behind a spot with a bit showing (what the game measured when it put it there; placed the biggest first), about what his rung asks (rung 2, the warm-up round a rung easier: 0.18), none under the ✕, a peek tried for each; at least 3 props and 3 more spots than hiders (the rule of the game itself)',
    rows.every((r) => r.ok && r.placed && r.spots && r.rung && r.near) && offAll <= 0.03, { offAll, bad: [...bad('placed'), ...bad('spots'), ...bad('rung'), ...bad('near')], spots: rows.map((r) => r.nSpots), f: rows.map((r) => r.f), shows: rows.map((r) => r.shows), moved: rows.map((r) => r.moved), peeks: rows.map((r) => `${r.peeks}/${r.n}`) });
  check('hide and seek: at the top, three dots for the rounds (this one a ring) and a grey face for each hider',
    rows.every((r) => r.ok && r.strip), { bad: bad('strip') });
}

// ----------------------------------------------------------------------- 2. one game: wrong spot, helper, ladder, rounds
if (ON(2)) {
  const H = await park({ seed: 1 }), { G, step } = H;
  setRung(G, OLD(2));
  const seen = await start(H);
  const g = P(G), rec0 = lvRec(G);
  // a wrong spot, the one farthest on the screen from every hider: it wiggles, nobody is found, the nearest hider giggles and lifts its tail
  const hp = g.hiders.map((h) => H.xy(h.a.centre()));
  let far = null, fd = -1;
  for (const s of g.spots) { if (g.hiders.some((h) => h.spot === s)) continue; const p = H.xy(s.pos.clone().setY(s.h * 0.5)), d = Math.min(...hp.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))); if (d > fd) { fd = d; far = s; } }
  const nearest = g.hiders.reduce((m, h) => (Math.hypot(h.a.pos.x - far.pos.x, h.a.pos.z - far.pos.z) < Math.hypot(m.a.pos.x - far.pos.x, m.a.pos.z - far.pos.z) ? h : m)).a.data.id;
  tapAt(H, far.pos.clone().setY(far.h * 0.5));
  step(0.6);
  const s2 = g.state(), lift = g.hiders.find((h) => h.a.data.id === nearest).lift ?? 0;
  check('hide and seek: a tap on a wrong spot answers (it wiggles) and finds nobody; the hider nearest to it giggles and lifts its tail (a "warmer")',
    !!seen && s2.wrong === 1 && s2.found === 0 && s2.phase === 'seek' && s2.warm?.id === nearest && lift > 0, { wrong: s2.wrong, found: s2.found, warm: s2.warm, nearest, lift });

  // the first one he finds helps: it runs home to the middle of the row, its face lights up, the others stay grey
  const first = [...g.hiders].sort((p, q) => q.place.f - p.place.f).find((h) => tapPoint(H, h)); // (the one that shows most, of those a finger can reach)
  const tapped = tapHider(H, first);
  step(0.2);
  const s3 = g.state();
  const set = H.until(() => !!first.a.target, 3), back = set && H.until(() => !first.a.target, 10); step(0.3); // (it sets off home 1.1 s after the find)
  const home0 = g._homeAt(0), atHome = Math.hypot(first.a.pos.x - home0.x, first.a.pos.z - home0.z);
  // a tap on the grass: the helper looks there
  let grass = null; // (a point the game itself calls bare grass: no spot's picture, no dinosaur under the finger)
  for (let gx = -3; gx <= 3 && !grass; gx += 0.5) for (let gz = -3; gz <= 1 && !grass; gz += 0.5) {
    const p = new first.a.pos.constructor(gx, 0, gz), [x, y] = H.xy(p);
    if (!g._spotAt(x, y) && !G._pickActor(G._ray(x, y))) grass = p;
  }
  if (grass) tapAt(H, grass);
  const look = grass && first.a.lookTarget ? Math.hypot(first.a.lookTarget.x - grass.x, first.a.lookTarget.z - grass.z) : null; // (in the same frame: a walk that sets off looks where it goes)
  check('hide and seek: the first one he finds helps him look: it runs home to the middle of the row, its face in the strip lights up and the others stay grey; it looks where he taps the grass',
    tapped && s3.found === 1 && s3.helper === first.a.data.id && s3.hud.faces.find((f) => f.id === first.a.data.id).found && s3.hud.faces.filter((f) => f.found).length === 1 && atHome < 0.6 && look != null && look < 0.8,
    { found: s3.found, helper: s3.helper, faces: s3.hud.faces, atHome: +atHome.toFixed(2), look, set, back, sp: first.a.data.sp, at: [+first.a.pos.x.toFixed(2), +first.a.pos.z.toFixed(2)], home: [+home0.x.toFixed(2), +home0.z.toFixed(2)], state: first.a.state, emote: first.a.emoteName, grass: grass && [grass.x, grass.z], phase: g.phase });

  // the ladder for the hardest-hidden one left, timed from the last find (rung 1 this round: 11, 18, 25, 33, 41 s): a
  // rustle, a giggle with its tail up, a peek, a longer peek with a wave, then it pops up by itself (a helped find). The
  // helper sniffs and walks to beside its cover without hiding it; during the peeks its head shows (drawn in software).
  const open = g.hiders.filter((h) => !h.found), aim = open.reduce((m, h) => (h.place.f < m.place.f ? h : m));
  const pk = [], hd0 = Math.hypot(first.a.pos.x - aim.spot.pos.x, first.a.pos.z - aim.spot.pos.z);
  const up = g.update.bind(g), headY = () => aim.a.model.boneWorld('head', aim.a.pos.clone()).y, lowY = headY(), tall = aim.a.model.dims.height * aim.a.model.scale;
  g.update = (dt) => { up(dt); if (!aim.found && /^peek/.test(aim.a.emoteName) && aim.a.emote) pk.push({ e: aim.a.emoteName, k: M.headShows(G, aim.a).k, y: headY() }); };
  H.until(() => g.ladder.length >= 4, 60); step(5);
  const helperAt = g.sniffTo ? Math.hypot(first.a.pos.x - g.sniffTo.x, first.a.pos.z - g.sniffTo.z) : null, hd1 = Math.hypot(first.a.pos.x - aim.spot.pos.x, first.a.pos.z - aim.spot.pos.z);
  const r = M.measure(G, aim.a.model.group), visNow = r.vis / Math.max(1, r.total);
  H.until(() => g.ladder.length >= 5, 30); step(0.2);
  g.update = up;
  const lad = g.state(), want = [11, 18, 25, 33, 41];
  const steps = lad.ladder.slice(0, 5);
  check('hide and seek: stuck, the hint ladder comes in order and on time from the last find (rung 1: 11, 18, 25, 33, 41 s), all aimed at the hardest-hidden one: a rustle, a giggle, a peek, a peek with a wave, then it pops up by itself (a helped find: two hints, one pop)',
    JSON.stringify(steps.map((x) => x.k)) === JSON.stringify(['rustle', 'giggle', 'peek', 'peekwave', 'pop']) && steps.every((x, i) => Math.abs(x.t - want[i]) < 0.2 && x.id === aim.a.data.id)
      && lad.helped && aim.found && lad.sig.hints === 2 && lad.sig.pops === 1, { aim: aim.a.data.id, steps, sig: lad.sig });
  const rise = (e) => +((Math.max(-Infinity, ...pk.filter((x) => x.e === e).map((x) => x.y)) - lowY) / tall).toFixed(2);
  check('hide and seek: during the ladder the helper sniffs and walks to beside the cover (nowhere free: it sniffs where it stands) without hiding the hider (at least 0.6 of what showed still shows); in the peek and in the peek with a wave its head comes up and shows',
    ((g.sniffTo && helperAt != null && (helperAt < 0.8 || hd1 < hd0 - 0.4)) || (!g.sniffTo && g.sniffBlocked === 4 && Math.abs(hd1 - hd0) < 0.3)) && visNow >= 0.6 * aim.place.f && pk.some((x) => x.e === 'peekout' && x.k >= 0.35) && pk.some((x) => x.e === 'peekwave' && x.k >= 0.35)
      && rise('peekout') >= 0.06 && rise('peekwave') >= 0.06, // (risen: 0.13–0.52 of its height on ten seeds; a peek that stays lying, 0.01–0.02)
    { sniffTo: !!g.sniffTo, blocked: g.sniffBlocked, helperAt, hd0: +hd0.toFixed(2), hd1: +hd1.toFixed(2), visNow: +visNow.toFixed(3), f: aim.place.f, rise: [rise('peekout'), rise('peekwave')], top: aim.peek?.top, peekout: Math.max(0, ...pk.filter((x) => x.e === 'peekout').map((x) => x.k)), peekwave: Math.max(0, ...pk.filter((x) => x.e === 'peekwave').map((x) => x.k)) });

  // the rest found: everyone cheers, then everybody hides again at his rung; the level does not move between rounds
  step(0.6); findAll(H);
  H.until(() => g.phase === 'cheer', 15); step(0.2);
  const cheer = g.state();
  H.until(() => g.round === 2 && g.phase === 'seek', 30);
  const s4 = g.state(), rec1 = lvRec(G);
  check('hide and seek: all found, everyone cheers (the first dot filled); then everybody hides again at his rung (0.14 showing), the strip on its second dot, every face grey; his level has not moved (once a game, at its end)',
    cheer.phase === 'cheer' && cheer.hud.dots[0] === 'done' && s4.round === 2 && s4.hiders.length === here(G).length && s4.rungNow === OLD(2) && s4.show === SHOW[OLD(2)] && s4.hiders.every((x) => !x.covered && x.ok)
      && JSON.stringify(s4.hud.dots) === '["done","now",""]' && s4.hud.faces.every((f) => !f.found) && s4.helper === null && rec1.n === rec0.n && rec1.lv === rec0.lv,
    { cheer: cheer.hud, s4: { round: s4.round, rungNow: s4.rungNow, show: s4.show, hud: s4.hud, helper: s4.helper }, rec0, rec1 });

  // rounds 2 and 3: a party, it ends by itself and leaves nothing behind; his level moved once, at the end, not up (a pop)
  step(1); findAll(H);
  H.until(() => g.round === 3 && g.phase === 'seek', 30);
  const rec2 = lvRec(G);
  step(1); findAll(H);
  H.until(() => G.mode === 'play' && !G.parkGame, 30); step(0.6); // (its bushes sink back into the ground: half a second)
  const end3 = clean(G), rec3 = lvRec(G), sig3 = G.table.lastSig;
  const n = here(G).length;
  check('hide and seek: after three rounds it ends by itself with a party and leaves nothing behind (no frozen, lying or hidden dinosaur, no prop, no dark, no strip); his level moved once, at the end, and not up (one popped up)',
    isClean(end3) && rec2.n === rec0.n && rec3.n === rec0.n + 1 && rec3.lv <= rec0.lv + 1e-9 && sig3?.game === 'hide' && sig3.done && sig3.rounds === 3 && sig3.pops === 1 && sig3.hints === 2 && sig3.right === 3 * n - 1 && sig3.err >= 1 && sig3.y <= 0 && G.save.games.hide.rounds === 3,
    { end3, rec0, rec2, rec3, sig3 });
  check('hide and seek: nobody had to hop in a game with nothing in the way (no stuck walk home or gather)', (g.unstuck ?? 0) === 0, { unstuck: g.unstuck });
}

// --------------------------------------------------------------------------------------------- 3. how the level moves
if (ON(3)) {
  // a clean, fast game: every hider tapped a second after the light, nothing wrong: up (once)
  const H = await park({ seed: 2 }), { G, step } = H;
  setRung(G, OLD(1));
  await start(H);
  for (let r = 1; r <= 3; r++) { H.until(() => P(G)?.round === r && P(G).phase === 'seek', 30); step(1); findAll(H); }
  H.until(() => G.mode === 'play' && !G.parkGame, 30);
  const up = G.table.lastSig, recUp = lvRec(G);
  check('hide and seek: a clean, fast game moves his level up (once); played well (#214: one tap a hider)', up?.done && up.err === 0 && up.hints === 0 && up.pops === 0 && !up.random && up.y > 0.3 && recUp.lv > OLD(1) + 0.3 && recUp.n === 6 && up.good && up.well <= 1.5 && up.star, { up, recUp });

  // a keen child who taps while they count, finds every hider cleanly and presses the ✕ during the last party: finished, up, no cap
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(1));
  G.openTable(here(G)[0], 'park');
  await H.untilAsync(() => G.table.state?.phase === 'menu', 20);
  G.table.palmUntil = 0; G.table.start('hide');
  H.until(() => ['count', 'dark'].includes(P(G)?.phase), 20);
  for (let k = 0; k < 5; k++) { H.ev('pointerdown', 512, 460); H.ev('pointerup', 512, 460); step(0.3); }
  for (let r = 1; r <= 3; r++) { H.until(() => P(G)?.round === r && P(G).phase === 'seek', 30); step(1); findAll(H); }
  H.until(() => P(G)?.phase === 'cheer', 15); step(1.2);
  G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
  H.until(() => G.mode === 'play' && !G.parkGame, 15);
  const kx = G.table.lastSig, recKx = lvRec(G);
  check('hide and seek: taps while they count are a keen child, not random; the ✕ during the last party ends a finished game: his level goes up and no "too long" cap',
    kx?.done && kx.left === 'finished' && !kx.random && !kx.why.includes('early') && kx.y > 0.3 && recKx.lv > OLD(1) && recKx.cap == null, { kx, recKx });

  // taps on every spot at once, every round (a toddler mashing them all): the game finishes, but his level never goes up
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(1));
  await start(H);
  for (let r = 1; r <= 3; r++) {
    H.until(() => P(G)?.round === r && P(G).phase === 'seek', 30);
    // (the empty ones first: a mash finds them late, the case the rule is for. In another order all may be found within the
    // first few taps, which the game cannot tell from a lucky searcher: a node park after #210, 9 found with 7 wrong)
    const full = new Set(P(G).hiders.map((h) => h.spot));
    for (const s of [...P(G).spots].sort((p, q) => full.has(p) - full.has(q))) { const [x, y] = H.xy(s.pos.clone().setY(s.h * 0.5)); H.ev('pointerdown', x, y); H.ev('pointerup', x, y); }
    step(0.6); findAll(H);
  }
  H.until(() => G.mode === 'play' && !G.parkGame, 30);
  const mash = G.table.lastSig, recM = lvRec(G);
  // (err: at least one wrong spot a round shows it was a mash; a hider lying in front of an empty spot takes that spot's tap)
  check('hide and seek: taps on every spot, every round: the game ends, but his level does not go up (found by tapping everything, or at random)',
    mash?.done && mash.err >= 3 && (mash.random || mash.elim) && mash.y <= 0 && recM.lv <= OLD(1) + 1e-9, { mash, recM });

  // a slow random tapper (#214): a tap every 2 to 3 s anywhere on the park while he seeks, three rounds (the hiders he does
  // not hit pop up by themselves): not played well (too many taps a find, or most found by the ladder), never up
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(1));
  await start(H);
  let z = 17 + BASE * 31; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  const vw = G.canvas.clientWidth || 1024, vh = G.canvas.clientHeight || 768;
  for (let k = 0; k < 400 && P(G); k++) {
    if (P(G).phase === 'seek') { const x = 40 + rnd() * (vw - 80), y = 120 + rnd() * (vh - 200); H.ev('pointerdown', x, y); H.ev('pointerup', x, y); }
    step(2 + rnd());
  }
  H.until(() => G.mode === 'play' && !G.parkGame, 30);
  const slow = G.table.lastSig, recS = lvRec(G);
  check('hide and seek: a slow random tapper (a tap every 2 to 3 s anywhere, three rounds): not played well (#214: too many taps a find, or most popped up), no star, his level does not go up',
    slow?.left && !slow.good && !slow.star && slow.y <= 0 && recS.lv <= OLD(1) + 1e-9, { slow, recS });

  // its own number (#214), case by case: half the hiders found by him at most 4 taps a find; one who found 2 of 6 himself
  // with a tap each (the rest popped up) did not; taps on ones found already (glad, no search: `again`) are not counted
  const { well: W } = await import('../../src/scenes/games/hide.js');
  const wl = { few: W({ right: 2, hiders: 6, taps: 2 }), half: W({ right: 3, hiders: 6, taps: 3 }), many: W({ right: 6, hiders: 6, taps: 30 }), glad: W({ right: 6, hiders: 6, taps: 30, again: 9 }), none: W({ right: 0, hiders: 6, taps: 0 }) };
  check('hide and seek, played well (#214): at least half the hiders found by him (2 of 6, the rest popped up: no), at most 4 taps a find (30 for 6: no); his taps on ones already found are not counted (30 with 9 of them: yes)',
    !wl.few.ok && wl.half.ok && !wl.many.ok && wl.glad.ok && !wl.none.ok, wl);
}

// ----------------------------------------------------------------------------------------- 4. the ways it ends early
if (ON(4)) {
  const H = await park({ seed: 3 }), { G, step } = H;
  // the red cross in the middle of a round: the hiders come out and wave, then everything is as before
  setRung(G, OLD(1));
  await start(H);
  const g = P(G);
  G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
  const out = g.phase;
  H.until(() => G.mode === 'play' && !G.parkGame, 15); step(0.6); // (its bushes sink back into the ground)
  const after = clean(G);
  step(10);
  const back = G.actors.every((a) => inFence(G, a.pos, 0.3)), sigX = G.table.lastSig;
  check('hide and seek: the red cross ends it kindly (the hiders come out first); after it nothing is left, the camera free, moments may come again; they walk back inside the fence; left early, it says nothing about his level',
    out === 'out' && isClean(after) && after.hud === 'play' && !after.cam && after.moment !== 'mode' && back && sigX.left === 'x' && sigX.y === 0, { out, after, back, sigX });

  // night falls in the middle: it ends at once; 2½ minutes without a tap while stuck: it ends kindly and the next game is easier
  await start(H);
  // (a cover wiggling when night falls: it keeps its own size and lean, re-review)
  const gN = P(G), wsp = gN?.spots.find((x) => x.obj && !(x.wig > 0)), wo = wsp?.obj, w0 = wo && { x: wo.scale.x, y: wo.scale.y, z: wo.scale.z, rz: wo.rotation.z };
  if (wsp) { gN._wiggle(wsp); H.step(0.15); }
  const tN = G.time;
  G.setNight(true);
  H.until(() => G.mode === 'play' && !G.parkGame, 10);
  const night = { ...clean(G), after: +(G.time - tN).toFixed(2), wig: wo ? +Math.max(Math.abs(wo.scale.x - w0.x), Math.abs(wo.scale.y - w0.y), Math.abs(wo.scale.z - w0.z), Math.abs(wo.rotation.z - w0.rz)).toFixed(4) : null }; // (at once: the frame night falls)
  G.setNight(false);
  H.until(() => !G.night, 10);
  setRung(G, OLD(2));
  await start(H);
  const g2 = P(G);
  const empty = () => g2.spots.find((s) => !g2.hiders.some((h) => h.spot === s));
  for (let k = 0; k < 6; k++) g2._wrong(empty()); g2.step = 2; g2.findT = 999; // (six wrong spots: stuck, as the rule sees it: three beyond the 2.5 a hider takes at the warm-up rung)
  H.until(() => g2.ladder.some((x) => x.k === 'peek'), 10);
  g2.idle += 149; // (2½ minutes without a tap: the last second on the game's clock)
  H.until(() => G.mode === 'play' && !G.parkGame, 15); step(0.6); // (its bushes sink back into the ground)
  const idle = clean(G), recI = lvRec(G), sigI = G.table.lastSig;
  // (#216: put away untouched is "called away", also when he was stuck just before: nothing changes)
  check('hide and seek: night ends it at once (a cover in mid-wiggle back as it was); 2½ minutes without a tap end it kindly (called away: his level stays, also stuck just before, #216); both leave nothing behind',
    isClean(night) && night.after <= 0.1 && night.wig === 0 && isClean(idle) && sigI.left === 'sweep' && sigI.struggle && sigI.how === 'away' && sigI.y === 0 && recI.lv === OLD(2), { night, idle, sigI, recI });

  // called away without the sweep: a calm round, then a minute untouched in the second (the hiders' own ladder rustles,
  // peeks and pops meanwhile), then the ✕ with no tap first: the peeks were for nobody, not hints; not stuck: bored, his
  // level stays (the review of #216, B2)
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(1));
  await start(H);
  H.until(() => P(G)?.round === 1 && P(G).phase === 'seek', 40); step(1); findAll(H);
  H.until(() => P(G)?.round === 2 && P(G).phase === 'seek', 30);
  const live0 = P(G)?.sig.hints ?? 0;
  step(60);
  const live = (P(G)?.sig.hints ?? 0) - live0;
  G.hud.xPress();
  H.until(() => G.mode === 'play' && !G.parkGame, 20);
  const sigA = G.table.lastSig, recA = lvRec(G);
  check('hide and seek: a minute untouched in the second round (its peeks shown to nobody), then the ✕: no hints counted, not stuck: bored, his level stays (#216)',
    live >= 1 && sigA.left === 'x' && sigA.hints === 0 && !sigA.struggle && sigA.how === 'bored' && recA.lv === OLD(1), { live, sigA, recA });

  // away while the last one of a round peeks (25 s and more untouched), then back: a search (he finds it) makes its peeks
  // count, a tap that is no search (on one found already: it is glad) does not; then the ✕ (the coordinator's rule after
  // the review of #216, P6). Busy tapping the found ones every 4 s while it peeks: he was there, its peeks count (busy). And away in the last round while the last one pops up and ends the game: the peeks were for
  // nobody, the pop is the game's own helped find: his level does not move (P3, P8; before: down, or up a full rung)
  const ret = {};
  for (const how of ['find', 'glad', 'busy']) {
    H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
    setRung(G, OLD(1));
    await start(H);
    H.until(() => P(G)?.round === 1 && P(G).phase === 'seek', 40); step(1); findAll(H);
    H.until(() => P(G)?.round === 2 && P(G).phase === 'seek', 30); step(1);
    const g = P(G);
    for (let k = 0; k < 8 && g.hiders.filter((x) => !x.found).length > 1; k++) { const h = g.hiders.find((x) => !x.found && tapPoint(H, x)); if (!h) break; tapHider(H, h); step(0.6); }
    const last = g.hiders.find((x) => !x.found), h0 = g.sig.hints;
    // (a tap on a found one, where no hider still hidden is: it is glad, no search)
    const glad = () => {
      const a = g.hiders.find((x) => x.found)?.a, c = a && a.centre(new a.pos.constructor()), [x0, y0] = c ? H.xy(c) : [0, 0], still = g.hiders.filter((y) => !y.found);
      let pt = null;
      for (let dy = -40; dy <= 24 && !pt && a; dy += 8) for (let dx = -40; dx <= 40; dx += 8) { const x = x0 + dx, y = y0 + dy, ray = G._ray(x, y), sp = g._spotAt(x, y); if (G._pickActor(ray, [a]) === a && !G._pickActor(ray, still.map((q) => q.a)) && !still.some((q) => q.spot && q.spot === sp)) { pt = [x, y]; break; } }
      const a0 = g.sig.again; if (pt) { H.ev('pointerdown', pt[0], pt[1]); H.ev('pointerup', pt[0], pt[1]); }
      return g.sig.again === a0 + 1;
    };
    let busy = true;
    if (how === 'busy') for (let k = 0; k < 12 && g.sig.hints === h0 && !last?.found; k++) { step(4); busy &&= glad(); }
    else H.until(() => g.sig.hints > h0 || last?.found, 45);
    const r = { live: g.sig.hints - h0, popped: !!last?.found };
    if (how === 'find') r.tap = !last.found && tapHider(H, last);
    else { step(1); r.tap = glad() && busy; }
    step(1.5);
    G.hud.xPress();
    H.until(() => G.mode === 'play' && !G.parkGame, 20);
    const sg = G.table.lastSig;
    Object.assign(r, { hints: sg?.hints, how: sg?.how, left: sg?.left });
    r.ok = r.live >= 1 && !r.popped && r.tap && sg?.left === 'x' && (how === 'glad' ? sg.hints === 0 : sg.hints >= 1);
    ret[how] = r;
  }
  check('hide and seek: back from a stretch away while one peeked: a search (he finds it) makes its peeks count; a tap that is no search (on one found already) does not, and the ✕ drops them (P6); tapping the found ones all along while it peeks, he was there: they count',
    ret.find?.ok && ret.glad?.ok && ret.busy?.ok, ret);
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(2));
  await start(H);
  for (let r = 1; r <= 3; r++) {
    H.until(() => P(G)?.round === r && P(G).phase === 'seek', 40); step(1);
    const g = P(G);
    for (let k = 0; k < 8 && g.hiders.filter((x) => !x.found).length > (r < 3 ? 0 : 1); k++) { const h = g.hiders.find((x) => !x.found && tapPoint(H, x)); if (!h) break; tapHider(H, h); step(0.6); }
  }
  const gP = P(G), h3 = gP?.sig.hints;
  H.until(() => G.mode === 'play' && !G.parkGame, 200);
  const sigP = G.table.lastSig, recP = lvRec(G);
  check('hide and seek: away in the last round while the last one peeks and pops up by itself, ending the game: its peeks were for nobody (no hints), the pop never moves him up: his level stays (P3, P8)',
    sigP?.done && sigP.left === 'finished' && sigP.pops >= 1 && sigP.hints === 0 && sigP.noUp && sigP.y <= 0 && recP.lv === OLD(2), { h3, sigP, recP });
  // the five-minute cap with 7 of 9 found and one wrong cover 4 s before it: a child doing well whose last tap missed did
  // not give up on it: tired (near the end), not "too hard" (the focused review of e04a133: it read struggled, a step down).
  // The cap ends the game, he did not leave it: no quit sign, also after a game of his that ended with one (the
  // back-to-back rule, #216: else two such games in a row moved him down)
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(2)); Object.assign(G.save.games.lv.hide, { quit: OLD(2), day: SK.today() });
  await start(H);
  for (let r = 1; r <= 3; r++) {
    H.until(() => P(G)?.round === r && P(G).phase === 'seek', 40); step(1);
    const g = P(G);
    for (let k = 0; k < 8 && g.hiders.filter((x) => !x.found).length > (r < 3 ? 0 : 2); k++) { const h = g.hiders.find((x) => !x.found && tapPoint(H, x)); if (!h) break; tapHider(H, h); step(0.6); }
  }
  if (P(G)) H.until(() => P(G).t > 12, 20); // (the wrong cover 4 s before the cap: the round's search past MIN_SEEK by then)
  const gC = P(G), foundC = gC?.hiders.filter((x) => x.found).length, emptyC = gC?.spots.find((sp) => !gC.hiders.some((h) => h.spot === sp && !h.found));
  if (gC) { gC.played = 296; gC._wrong(emptyC); }
  H.until(() => G.mode === 'play' && !G.parkGame, 30);
  const sigC = G.table.lastSig, recC = lvRec(G);
  check('hide and seek: the five-minute cap with 7 of 9 found and a wrong cover 4 s before it, after a game that ended with the quit sign: the cap is no leave of his (no quit sign), tired: his level stays',
    foundC === 1 && sigC?.left === 'long' && !sigC.done && sigC.err >= 1 && sigC.quit && sigC.quitBefore && sigC.how === 'tired' && recC.lv === OLD(2) && recC.quit == null, { foundC, sigC, recC });

  // the five minutes running out in the middle of a search (the check of the games for moments that confuse, after #238:
  // it cut in, all still hidden stood up and walked off with the rest, no party: it read as the game breaking). Round 2,
  // one found: the round he is in is the last; the ones still hidden pop up one after another ("boo!", a helped find, in
  // turn: never all at once), no hint or hand meanwhile, no next round; the game's big party plays (all home, the cheer),
  // and then back to the park, as the time's ending: 'long', not done, the pops counted. And the round's bushes: at the
  // start of round 2 the first round's sink back into the ground (still there a moment, smaller), gone half a second later
  H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
  setRung(G, OLD(2));
  await start(H);
  const tu = { sink: null };
  H.until(() => P(G)?.round === 1 && P(G).phase === 'seek', 40); step(1);
  { const g1 = P(G), old = [...g1.props], s0 = old.map((o) => o.scale.y); findAll(H);
    H.until(() => P(G)?.round === 2, 30);
    const at0 = old.map((o) => !!o.parent), sc0 = old.map((o, i) => o.scale.y / s0[i]); step(0.25);
    const at1 = old.map((o) => !!o.parent), sc1 = old.map((o, i) => o.scale.y / s0[i]); step(0.4);
    tu.sink = { n: old.length, there: at0.every(Boolean) && at1.every(Boolean), smaller: sc1.every((x, i) => x < sc0[i] && x < 0.9), gone: old.every((o) => !o.parent) }; }
  H.until(() => P(G)?.round === 2 && P(G).phase === 'seek', 30); step(1);
  { const g = P(G), h1 = g.hiders.find((x) => !x.found && tapPoint(H, x)); if (h1) { tapHider(H, h1); step(0.6); }
    H.until(() => g.t > 15.2, 30); // (past the search a round always gets, MIN_SEEK: the time runs out mid-search)
    const left0 = g.hiders.filter((x) => !x.found), pops = [], lad0 = g.ladder.length, rounds = new Set([g.round]), n = g.hiders.length;
    g.played = 299.9; const t0 = G.time;
    for (let k = 0; k < 200 && G.parkGame === g && g.phase !== 'out'; k++) {
      step(0.1); rounds.add(g.round);
      for (const h of left0) if (h.found && !pops.some((p) => p.h === h)) pops.push({ h, t: +(G.time - t0).toFixed(1), helped: h.helped });
      if (g.phase === 'cheer') tu.cheer ??= +(G.time - t0).toFixed(1);
    }
    H.until(() => G.mode === 'play' && !G.parkGame, 30); step(0.6);
    const sg = G.table.lastSig, gaps = pops.slice(1).map((p, i) => +(p.t - pops[i].t).toFixed(1));
    Object.assign(tu, { left: left0.length, popped: pops.length, helped: pops.every((p) => p.helped), first: pops[0]?.t, gaps, rounds: [...rounds], ladder: g.ladder.length - lad0, sig: { left: sg?.left, done: sg?.done, pops: sg?.pops, rounds: sg?.rounds, progress: sg?.progress }, clean: isClean(clean(G)) });
    tu.want = +((1 + (n - left0.length) / n) / 3).toFixed(2); // (his level from where he was: round 2, the found ones then; not the pops' full round)
    tu.ok = tu.left >= 1 && tu.popped === tu.left && tu.helped && tu.first <= 1 && tu.gaps.every((x) => x >= 0.5) && tu.rounds.join() === '2' && tu.ladder === 0 && tu.cheer > 0
      && sg?.left === 'long' && !sg.done && sg.pops === tu.left && sg.rounds === 2 && Math.abs(sg.progress - tu.want) < 0.011 && tu.clean && tu.sink.n >= 3 && tu.sink.there && tu.sink.smaller && tu.sink.gone;
  }
  check('hide and seek: the five minutes running out mid-search: the ones still hidden pop up one after another (helped finds), no hint and no next round, the big party, then the park (\'long\', not done, the pops counted; his level from where he was when it ran out, the pops not his); and a new round\'s start: the last round\'s bushes sink back into the ground, gone half a second later',
    tu.ok, tu);

  // the five minutes running out between rounds (the review of 21cdacc): in a round's party, no next round (it counted to
  // five, then everyone popped up at the light: no search at all), the big party, 'long' from a whole round; in the next
  // round's count or dark, a search of its own first (MIN_SEEK, 15 s), then the pops
  const br = {};
  for (const when of ['home', 'count', 'x', 'tap']) { // (x: the ✕ during the pops, the time's ending: 'long', never his quitting; tap: one he finds during the pops is his)
    H.until(() => G.mode === 'play' && !G.parkGame, 30); H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
    setRung(G, OLD(2));
    await start(H);
    H.until(() => P(G)?.round === 1 && P(G).phase === 'seek', 40); step(1);
    const g = P(G), rounds = new Set(); findAll(H);
    let xAt = null, mine = null;
    if (when === 'home') { const af = g._allFound.bind(g); g._allFound = () => { g.played = 298; return af(); }; } // (its party begins 2 s before the five minutes: the next round would start after them)
    H.until(() => g.phase === (when === 'home' ? 'home' : 'count') || G.parkGame !== g, 40);
    if (when === 'x' || when === 'tap') {
      H.until(() => g.phase === 'seek' && g.t > 15.2, 60); g.played = 299.9; H.until(() => g.timeUp, 2);
      const n = g.hiders.length, f0 = g.hiders.filter((h) => h.found).length, left = n - f0;
      if (when === 'x') { H.until(() => g.hiders.some((h) => h.upPop), 5); const X = G.hud.xBtn, ev = (t) => X.dispatchEvent(new H.win.PointerEvent(t, { bubbles: true, pointerId: 7 })); ev('pointerdown'); ev('pointerup'); xAt = { out: g.phase === 'out', pops: g.sig.pops, left }; }
      else { const h = [...g.hiders].reverse().find((x) => !x.found && tapPoint(H, x)); if (h) tapHider(H, h); mine = { tapped: !!h && h.found && !h.upPop, want: +((1 + (f0 + 1) / n) / 3).toFixed(2), left }; }
    } else if (when === 'count') g.played = 299.5;
    let seekAt = null, upAt = null, cheer = false;
    for (let k = 0; k < 900 && G.parkGame === g && g.phase !== 'out'; k++) {
      step(0.1); rounds.add(g.round);
      if (g.phase === 'seek' && seekAt == null) seekAt = G.time;
      if (g.timeUp && upAt == null) upAt = G.time;
      if (g.phase === 'cheer' && (when === 'home' || g.round === 2)) cheer = true;
    }
    H.until(() => G.mode === 'play' && !G.parkGame, 30); step(0.6);
    const sg = G.table.lastSig;
    br[when] = { xAt, mine, rounds: [...rounds], search: seekAt != null && upAt != null ? +(upAt - seekAt).toFixed(1) : null, cheer, sig: { left: sg?.left, done: sg?.done, rounds: sg?.rounds, progress: sg?.progress, quit: sg?.quit }, clean: isClean(clean(G)) };
  }
  br.ok = br.home.rounds.join() === '1' && br.home.cheer && br.home.sig.left === 'long' && !br.home.sig.done && br.home.sig.rounds === 1 && Math.abs(br.home.sig.progress - 0.33) < 0.011 && br.home.clean
    && br.count.rounds.join() === '2' && br.count.search >= 15 && br.count.search <= 16.5 && br.count.cheer && br.count.sig.left === 'long' && !br.count.sig.done && br.count.clean
    && br.x.xAt?.out && br.x.xAt.pops < br.x.xAt.left && br.x.sig.left === 'long' && !br.x.sig.done && br.x.clean
    && br.tap.mine?.tapped && br.tap.mine.left >= 2 && br.tap.sig.left === 'long' && Math.abs(br.tap.sig.progress - br.tap.mine.want) < 0.011 && br.tap.clean;
  check('hide and seek: the five minutes running out between rounds: in a round\'s party (or so near it that the next round would start after them) no next round (the big party, then the park, \'long\' from a whole round); in the next round\'s count, that round still gets 15 s of search before the ones hidden pop up; the ✕ during the pops ends it at once, as the time\'s ending (\'long\'), not his quitting; one he finds himself during the pops counts for his level',
    br.ok, br);

  // how a search ends (the reviews of 537a271 and 858cfa6): a search is empty covers, so the game counts them against
  // what it expects, 2 + rung/2 a hider (rung 2: 2.5 in the warm-up round, 3 after). Not doing well: more than that for
  // the hiders found (found or popped up) and the one he seeks (sig.Eso). Stuck: the empty covers since his last find, in
  // the last 30 s, 3 or more beyond one hider's. Each row is a scenario (rounds played, empty covers before each find,
  // finds in the last round, empty covers after, a pop-up first); its found count and empty covers are checked before
  // its outcome (a row that did not play as meant says so: want). The empty covers are tapped where no hider can take
  // the tap (on its cover, in front of none)
  const coverTap = (g) => {
    const all = g.hiders.map((x) => x.a);
    for (const sp of g.spots) {
      if (g.hiders.some((h) => h.spot === sp)) continue;
      for (const k of [0.5, 0.3, 0.7, 0.15, 0.85]) {
        const [x, y] = H.xy(sp.pos.clone().setY(sp.h * k));
        if (G._pickActor(G._ray(x, y), all) || g._spotAt(x, y) !== sp) continue;
        const w0 = g.sig.wrong; H.ev('pointerdown', x, y); H.ev('pointerup', x, y); if (g.sig.wrong > w0) return true;
      }
    }
    return false;
  };
  const rows = [
    // a search as the game expects, left at 7 of 9 just after an empty cover: tired (before 537a271's review: stuck and too hard)
    { row: 'calm', R: 3, per: 2, k: 1, after: 1, found: 7, err: 15, how: 'tired', stuck: false, old: true },
    // one found, one empty cover after: within the 2.5 for that hider and the one he seeks (by E × progress, the steps done only, it was more)
    { row: 'early', R: 1, per: 1, k: 1, after: 1, found: 1, err: 2, how: 'bored', stuck: false },
    // the review of 858cfa6: one empty cover, a find, two more, the ✕ (it counted the found one only: struggled)
    { row: 'one find, two after', R: 1, per: 1, k: 1, after: 2, found: 1, err: 3, how: 'bored', stuck: false },
    // more than it expects for the found one and the one he seeks, not stuck: the quit sign, struggled
    { row: 'quitter', R: 1, per: 2, k: 1, after: 4, found: 1, err: 6, how: 'struggled', stuck: false },
    // a burst of six after a find: stuck (3 beyond the 2.5 of one hider), struggled
    { row: 'burst', R: 1, per: 1, k: 1, after: 6, found: 1, err: 7, how: 'struggled', stuck: true },
    // one popped up by itself first, then four empty covers: the pop-up is a hider found too (Eso 5): bored
    { row: 'pop', R: 1, pop: true, per: 0, k: 0, after: 4, found: 1, err: 4, how: 'bored', stuck: false, Eso: 5 },
    // the warm-up round counts its own rung (rungNow 1: 2.5 a hider): two found, eight empty covers, more than 7.5: struggled
    { row: 'warm-up rung', R: 1, per: 3, k: 2, after: 2, found: 2, err: 8, how: 'struggled', stuck: false, Eso: 7.5 },
  ];
  const ends = [];
  for (const w of rows) {
    H.until(() => G.actors.every((a) => inFence(G, a.pos, 0.3)), 20); step(6);
    setRung(G, OLD(2));
    await start(H);
    let g = null;
    for (let r = 1; r <= w.R; r++) {
      H.until(() => P(G)?.round === r && P(G).phase === 'seek', 40); step(1);
      g = P(G);
      if (w.pop && r === w.R) { g.helped = true; g.sig.pops++; g._found(g.hiders.find((x) => !x.found), true); step(3); } // (as the ladder's last step pops one up: hide.js _ladder)
      const want = r < w.R ? g.hiders.length : w.k;
      for (let f = 0; f < want && g.phase === 'seek'; f++) {
        for (let j = 0; j < w.per; j++) { coverTap(g); step(4); }
        const h = g.hiders.find((x) => !x.found && tapPoint(H, x)); if (!h) break; tapHider(H, h); step(g.hiders.every((x) => x.found) ? 1.5 : 4);
      }
    }
    for (let j = 0; j < w.after; j++) { step(w.pop ? 3 : 2); coverTap(g); }
    step(3); G.hud.xPress();
    H.until(() => G.mode === 'play' && !G.parkGame, 30);
    const s = G.table.lastSig, rec = lvRec(G), old = !!g && SK.struggling(g.sig.ev.filter((e) => !e.st), g.sig.active); // (old: three wrong in 30 s with no covers allowed)
    const found = (s?.right ?? 0) + (s?.pops ?? 0), played = found === w.found && s?.err === w.err && (!w.pop || s.pops === 1);
    const ok = played && s.how === w.how && s.quit && !!s.struggle === w.stuck && (w.how === 'struggled' ? rec.lv < OLD(2) : rec.lv === OLD(2)) && (w.Eso == null || s.Eso === w.Eso) && (w.old == null || old === w.old)
      && (w.row !== 'early' || s.err > s.E * s.progress);
    ends.push({ row: w.row, ok, want: played ? undefined : `the scenario did not play as meant: ${w.found} found and ${w.err} empty covers wanted`, how: s?.how, found, pops: s?.pops, err: s?.err, Eso: s?.Eso, E: s?.E, progress: s?.progress, quit: s?.quit, struggle: s?.struggle, old, t: s?.t, lv: rec.lv });
  }
  check('hide and seek, how a search ends (the reviews of 537a271 and 858cfa6): a search as the game expects, left at 7 of 9: tired; one found and one or two empty covers after: bored; one found and four after: struggled; six after a find: stuck, struggled; a pop-up counts as found (four covers after it: bored); the warm-up round counts its own rung (two found, eight covers: struggled)',
    ends.every((r) => r.ok), ends);
}

// ----------------------------------------------------------------------------------- 5. nobody stuck on its way (#190)
if (ON(5)) {
  const H = await park({ seed: 4 }), { G, step } = H;
  setRung(G, OLD(1));
  await start(H);
  const g = P(G), h = g.hiders.find((x) => tapPoint(H, x)), a = h.a;
  // held on its way home (as behind a rock): every frame back where it was
  tapHider(H, h);
  H.until(() => !!a.target, 3);
  const held = a.pos.clone(), t0 = G.time, home = a.target.clone();
  let hopAt = null;
  // (turned sideways the moment it hops, as one going round a rock: home it must turn to him, not keep the way it ran;
  // held with its own heading, so it runs at full speed into the hop: no slide on after it)
  const side = Math.atan2(G.camera.position.x - held.x, G.camera.position.z - held.z) + Math.PI / 2;
  for (let i = 0; i < 60 * 4 && hopAt == null; i++) { a.pos.x = held.x; a.pos.z = held.z; step(1 / 60); if ((g.unstuck ?? 0) > 0) { hopAt = G.time - t0; a.heading = side; } }
  const right = Math.hypot(a.pos.x - home.x, a.pos.z - home.z);
  step(0.3);
  const there = Math.hypot(a.pos.x - home.x, a.pos.z - home.z);
  step(1); // (turned to the camera by then)
  const cam = G.camera.position, turn = Math.abs(Math.atan2(Math.sin(a.heading - Math.atan2(cam.x - a.pos.x, cam.z - a.pos.z)), Math.cos(a.heading - Math.atan2(cam.x - a.pos.x, cam.z - a.pos.z))));
  check('hide and seek: one held on its way home (as behind a rock) hops home within 2 s, instead of staying stuck, and faces him there',
    hopAt != null && hopAt < 2 && there < 0.4 && !a.target && turn < 0.6, { turn: +turn.toFixed(2), hopAt, right: +right.toFixed(2), there: +there.toFixed(2), target: !!a.target, home: [+home.x.toFixed(2), +home.z.toFixed(2)], slot: g._homeAt(0), pos: [+a.pos.x.toFixed(2), +a.pos.z.toFixed(2)], emote: a.emoteName, others: g.hiders.filter((x) => x !== h).map((x) => [+x.a.pos.x.toFixed(2), +x.a.pos.z.toFixed(2)]) });

  // but one that stands still on purpose (playing a trick, a hop, a giggle) with a place to go is not stuck
  const b = g.hiders.find((x) => !x.found).a, n0 = g.unstuck ?? 0;
  const keep = b.pos.clone();
  b.goTo(keep.clone().setX(keep.x + 2), { run: false }); b.play('cheer', true);
  const emo = []; for (let i = 0; i < 60 * 1.8; i++) { if (b.emote) { emo.push(1); b.emoteT = Math.min(b.emoteT, 0.1); } step(1 / 60); } // (its emote kept going for 1.8 s)
  check('hide and seek: one held still by its own emote, with somewhere to go, does not hop (an emote is not being stuck)', (g.unstuck ?? 0) === n0 && emo.length > 90, { unstuck: g.unstuck, n0, frames: emo.length });
}

// ---------------------------------------------------------------------------------- 6. the measuring, set up on purpose
// (what the outcome check in part 1 finds only where a park happens to put a turtle, a long slide or the row in the way)
if (ON(6)) {
  const H = await park({ seed: 2, four: true }), { G } = H;
  setRung(G, OLD(2));
  await start(H);
  const g = P(G), share = (a) => { const r = M.measure(G, a.model.group); return r.vis / Math.max(1, r.total); };
  // a turtle (one of the park's passing creatures) right in front of a hider: no cover for the game's measure, while the
  // picture itself (drawn without that rule) shows it really is in the way
  const h = [...g.hiders].sort((p, q) => q.place.f - p.place.f)[0], a = h.a, T = G.sights.turtle;
  const keep = { p: T.position.clone(), s: T.scale.clone(), v: T.visible }, c = a.centre(), cam = G.camera.position;
  const before = share(a), raw0 = softMeasure(G, a.model.group);
  T.visible = true; T.scale.setScalar(12); T.position.lerpVectors(c, cam, 0.25); T.updateMatrixWorld(true); // (on the line from the camera to it)
  const after = share(a), raw1 = softMeasure(G, a.model.group);
  T.position.copy(keep.p); T.scale.copy(keep.s); T.visible = keep.v; T.updateMatrixWorld(true);
  check('hide and seek: a passing creature (a turtle, here put right in front of a hider) is no cover: what the game measures does not change, though the picture shows it in the way',
    raw1.vis < raw0.vis * 0.8 && Math.abs(after - before) < 1e-9, { before: +before.toFixed(3), after: +after.toFixed(3), raw: [raw0.vis, raw1.vis] });

  // a grown-up brachiosaurus placed behind every spot: the share it was put there for is what shows where it lies (slid
  // along its cover it is a different size on the screen than where it started)
  const b = g.hiders.find((x) => x.a.data.sp === 'brachiosaurus').a;
  const body = { model: b.model, set: (x, z, hd) => { b.pos.set(x, 0, z); b.heading = hd; b.faceTo = null; b.target = null; b.hopY = 0; b.lunge = 0; b._place(); } };
  const rows = [];
  for (const s of g.spots) {
    const r = M.placeBehind(G, body, s, { show: SHOW[OLD(2)] });
    if (!r) continue;
    b.model.group.updateMatrixWorld(true);
    rows.push({ spot: s.kind, slide: +r.slide.toFixed(2), f: +r.f.toFixed(3), now: +share(b).toFixed(3) });
  }
  check('hide and seek: placed behind any spot (a grown brachiosaurus, the longest slide), the share it was put there for is the share that shows where it lies',
    rows.length >= 4 && rows.every((x) => Math.abs(x.f - x.now) < 0.01), { rows });


  // the ones still in the row are out of the way while one is placed (standing in front of a spot, they made it look
  // better hidden than it was once they had gone): none is drawn in any measuring of it, all are back after
  const o = g.hiders.find((x) => x.a !== b && x.place), bh = g.hiders.find((x) => x.a === b), keepB = bh.place, seen = [];
  bh.place = null; b._place(); // (its place unset: as if it still stood in the row)
  M.setMeasure((G2, t, w, pr, mk) => { seen.push(b.model.group.visible); return softMeasure(G2, t, w, pr, mk); });
  try { g._hide(o); } finally { M.setMeasure(softMeasure); }
  const back = b.model.group.visible;
  bh.place = keepB;
  // (and the one placed is measured on the ground: still a hop high from a giggle before the dark, every spot was
  // measured too high and it showed half of that once down; a rule check, as the second measuring now hides most of it)
  const hopSeen = [];
  o.a.hopY = 0.6; o.a.lunge = 0.3;
  M.setMeasure((G2, t, w, pr, mk) => { if (t === o.a.model.group) hopSeen.push(+o.a.hopY.toFixed(3)); return softMeasure(G2, t, w, pr, mk); });
  try { g._hide(o); } finally { M.setMeasure(softMeasure); }
  check('hide and seek: a hider still up in a hop is measured on the ground, where it will lie, at every place tried',
    hopSeen.length > 5 && hopSeen.every((y) => y === 0), { measures: hopSeen.length, high: hopSeen.filter((y) => y !== 0).length });
  check('hide and seek: the ones still waiting in the row are not drawn while a hider is placed (no cover then, gone once they hide), and are back after',
    seen.length > 5 && seen.every((v) => !v) && back, { measures: seen.length, drawn: seen.filter(Boolean).length, back });

  // once everybody is placed each is measured again: one that something now lies in front of (here: its share as if it
  // had been measured at twice what shows) finds a new place, behind the dark, before the light comes back
  const q = g.hiders.find((x) => x.place && x.a !== b), real = share(q.a), was = q.place;
  q.place.f = real * 2; for (const x of g.hiders) x.checked = false; g.moved = 0;
  g.phase = 'dark'; g.t = 99; g._dark.classList.add('on');
  H.until(() => g.phase === 'seek', 5);
  // (a frame of tail wag between the light and this measure: a relative margin; more is fine: another one moved again
  // may have stood in front of it.) Either it got a new place (its record no longer the doubled one), or another one
  // placed again first had stood in front of it, and it now shows what its record says where it lies (#213: at SEED=40
  // the one moved was in front of it, and its share went from 0.18 to 0.33 of its 0.37: rightly left there)
  const qNew = q.place !== was, qNow = share(q.a);
  check('hide and seek: once all are placed each is measured again, and one that shows much less than it was put there for is placed again before the light (or shows what it was put there for once one in front of it has moved)',
    g.moved >= 1 && q.place && qNow > 0.85 * q.place.f && (qNew ? Math.abs(q.place.f - 2 * real) > 0.3 * real : qNow > 1.5 * real) && g.phase === 'seek', { moved: g.moved, qNew, f: q.place && +q.place.f.toFixed(3), now: +qNow.toFixed(3), real: +real.toFixed(3) });

  // the helper's long-peek walk, for every hider still hidden: where it really ends up (inside the fence: goTo moves a
  // point beyond it in, and that point was never checked: review, a hider's share 0.209 → 0.014) it hides none of them
  {
    const hc = g.hiders.find((x) => !x.found); g._found(hc);
    H.until(() => !hc.a.target && g.helper === hc.a, 10);
    for (let i = 0; i < 20; i++) { g.findT = 0; H.step(0.1); } // (settled in the row: turned to him, its giggle done; where the row stands is not the sniff's doing)
    const c = hc.a, rows2 = [];
    // (the rule itself, so "nowhere free" cannot be every answer: re-review): a spot between the camera and a hider still
    // hidden blocks, one behind all of them does not
    const V3 = G.camera.position.constructor, q0 = g.hiders.find((x) => !x.found), camP = G.camera.position, far = Math.max(...g.hiders.filter((x) => !x.found).map((x) => Math.hypot(x.a.pos.x - camP.x, x.a.pos.z - camP.z)));
    const dq = new V3(q0.a.pos.x - camP.x, 0, q0.a.pos.z - camP.z).normalize();
    const rule = { front: g._blocks(c, new V3(q0.a.pos.x - dq.x * 2, 0, q0.a.pos.z - dq.z * 2)), behind: g._blocks(c, new V3(camP.x + dq.x * (far + 4), 0, camP.z + dq.z * (far + 4))) };
    for (const t of g.hiders.filter((x) => !x.found)) {
      const others = g.hiders.filter((x) => !x.found), was = others.map((x) => share(x.a));
      g._sniff(t, true); const to = g.sniffTo;
      for (let i = 0; i < 90 && (i < 12 || c.target); i++) { g.findT = 0; H.step(0.1); } // (no hint of the ladder meanwhile)
      const now = others.map((x) => share(x.a));
      rows2.push({ id: t.a.data.id, to: !!to, blocked: g.sniffBlocked, at: to ? +Math.hypot(c.pos.x - to.x, c.pos.z - to.z).toFixed(2) : null, worst: +Math.min(...now.map((v, i) => (was[i] > 0.02 ? v / was[i] : 1))).toFixed(2) });
    }
    check('hide and seek: wherever the helper walks to sniff at a hider\'s cover (or sniffs where it stands: nowhere free), it hides none of the ones still hidden (each keeps at least 0.6 of what showed)',
      rows2.length >= 2 && rows2.every((r) => r.worst >= 0.6 && (r.to ? r.at < 0.8 : r.blocked === 4)) && rule.front && !rule.behind, { rows: rows2, rule });

    // nowhere free on purpose (every place beside the cover would stand in front of one): it sniffs where it stands, as it
    // stands, side-on to the hider here: its body not turned (turned round, a long one stood across another one's cover;
    // #210, a node park), its head to the hider
    {
      const t = g.hiders.find((x) => !x.found), keepB = g._blocks, p0 = c.pos.clone();
      c.faceTo = null; c.heading = Math.atan2(t.a.pos.x - c.pos.x, t.a.pos.z - c.pos.z) + Math.PI / 2; c._place?.();
      const h0 = c.heading;
      g._blocks = () => true;
      try { g._sniff(t, true); for (let i = 0; i < 20; i++) { g.findT = 0; H.step(0.1); } } finally { g._blocks = keepB; }
      const d = c.heading - h0, r = { to: !!g.sniffTo, blocked: g.sniffBlocked, turn: +Math.abs(Math.atan2(Math.sin(d), Math.cos(d))).toFixed(2), moved: +c.pos.distanceTo(p0).toFixed(2) };
      check('hide and seek: with nowhere free beside a cover the helper sniffs where it stands, as it stands (no whole-body turn: a long one turned round stood across another one\'s cover, #210)',
        !r.to && r.blocked === 4 && r.turn < 0.15 && r.moved < 0.2, r);
    }
  }

  // a double tap on a find: the second tap is no wrong spot (the found one is glad); every tap answers, also at home
  {
    // (the tap on its cover: a tap on its body finds it too, but once it runs home a second tap there may land on the
    // cover of another one behind it, and find that one: no wrong spot either, but no double tap)
    const open = g.hiders.filter((x) => !x.found), behind = (x, p) => G._pickActor(G._ray(p[0], p[1]), open.filter((y) => y !== x).map((y) => y.a));
    const cand = open.map((x) => [x, tapPoint(H, x)]).filter(([x, p]) => p && g._spotAt(p[0], p[1]) === x.spot && !behind(x, p));
    // (no such cover on this park: the second tap goes on the found one itself, where it runs by then)
    const [t, pt] = cand[0] ?? (() => { const x = open.find((y) => tapPoint(H, y)); return [x, x && tapPoint(H, x)]; })();
    const w0 = g.wrong, s0 = g.sig.wrong, a0 = g.again ?? 0, sa0 = g.sig.again, tp0 = new Set(g.tapped);
    let sfx = 0; const sf = G.audio.sfx.bind(G.audio); G.audio.sfx = (...x) => { sfx++; return sf(...x); };
    // (and on the found one: a point where only it is, no hider still hidden and no cover of one: there a find beats a
    // glad one, as it should; a park after #210 had its body only over another one's cover, and the tap found that one)
    const gladAt = (a) => {
      const c = a.centre(new a.pos.constructor()), [x0, y0] = H.xy(c), still = g.hiders.filter((y) => !y.found);
      for (let dy = -40; dy <= 24; dy += 8) for (let dx = -40; dx <= 40; dx += 8) {
        const x = x0 + dx, y = y0 + dy, ray = G._ray(x, y), s = g._spotAt(x, y);
        if (G._pickActor(ray, [a]) === a && !G._pickActor(ray, still.map((q) => q.a)) && !still.some((q) => q.spot && q.spot === s)) return [x, y];
      }
      return null;
    };
    if (pt) { H.ev('pointerdown', pt[0], pt[1]); H.ev('pointerup', pt[0], pt[1]); H.step(0.15); const p2 = cand.length ? pt : gladAt(t.a) ?? pt; H.ev('pointerdown', p2[0], p2[1]); H.ev('pointerup', p2[0], p2[1]); H.step(0.1); }
    const res = { pt: !!pt, found: t.found, wrong: g.wrong - w0, sigWrong: g.sig.wrong - s0, again: (g.again ?? 0) - a0, sigAgain: g.sig.again - sa0, tapped: g.tapped.size - tp0.size };
    const ph = g.phase; g.phase = 'home'; const n0 = sfx; H.ev('pointerdown', 20, 700); H.ev('pointerup', 20, 700); res.homeAnswers = sfx > n0; g.phase = ph;
    G.audio.sfx = sf;
    res.cands = cand.length;
    check('hide and seek: a double tap on a find counts no wrong spot (the found one is glad; for "played well" it is no search either, #214), and a tap while they go home or cheer still answers',
      res.pt && res.found && res.wrong === 0 && res.sigWrong === 0 && res.again >= 1 && res.sigAgain === res.again && res.homeAnswers, res);
  }

  // a wiggle (a rustle, a wrong spot) leaves the thing as it was: a toy's own size and lean (the big ball is drawn at
  // 0.55: a wiggle set it to 1 for good, review)
  {
    const sp = g.spots.find((x) => x.obj && !(x.wig > 0)); // (not wiggling now: one mid-wiggle goes back to what it was when that began)
    const o = sp.obj, k0 = { x: o.scale.x, y: o.scale.y, z: o.scale.z, rz: o.rotation.z };
    o.scale.set(0.55, 0.6, 0.65); o.rotation.z = 0.2; // (as a toy of its own size might be)
    g._wiggle(sp); for (let i = 0; i < 12; i++) H.step(0.1);
    const after = { x: +o.scale.x.toFixed(3), y: +o.scale.y.toFixed(3), z: +o.scale.z.toFixed(3), rz: +o.rotation.z.toFixed(3) };
    o.scale.set(k0.x, k0.y, k0.z); o.rotation.z = k0.rz;
    check('hide and seek: a wiggle leaves the thing it wiggled its own size and lean (a toy drawn smaller stays that size)',
      after.x === 0.55 && after.y === 0.6 && after.z === 0.65 && after.rz === 0.2, after);
  }

  // no spot at all (never seen: a park has 7 or more): a hider is still placed, in plain sight, and nothing throws
  {
    const keepS = g.spots, t = g.hiders.find((x) => !x.found); let err = null;
    g.spots = [];
    try { t.place = null; t.spot = null; g._hide(t); } catch (e) { err = String(e).slice(0, 120); }
    const placed = !!t.place && t.spot === null;
    // (and the hint ladder for it: a rustle with no cover, a giggle, the peeks; re-review: the rustle read its spot)
    const keepT = g.target, keepStep = g.step, keepF = g.findT;
    try { g.target = t; for (let k = 0; k < 4; k++) { g.step = k; g.findT = 999; g._ladder(); H.step(0.05); } H.step(3); } catch (e) { err ??= 'ladder: ' + String(e).slice(0, 120); }
    g.target = keepT; g.step = keepStep; g.findT = keepF;
    g.spots = keepS;
    check('hide and seek: with no spot at all a hider still finds a place (where it stands, in plain sight), and nothing throws, its hint ladder neither',
      !err && placed, { err, placed });
  }

  // no spot that hides it (every place behind the one spot under the ✕, made here to reach across the right of the screen):
  // the way out, in plain sight, is never under the ✕ either (#183: it lay down in front of that spot, under the ✕)
  {
    const keepS = g.spots, t = g.hiders.find((x) => !x.found) ?? g.hiders[0], a = t.a, xb = G.hud.xBtn, keepR = xb.getBoundingClientRect, W = innerWidth, Hh = innerHeight;
    const sp = keepS.find((s) => s.pos.clone().project(G.camera).x > 0.3);
    xb.getBoundingClientRect = () => ({ left: W * 0.45, right: W, top: 0, bottom: Hh, width: W * 0.55, height: Hh, x: W * 0.45, y: 0 });
    // (where it stands: on the left, clear of that ✕ whatever its size)
    let stand = null;
    for (const [fx, fy] of [[0.12, 0.62], [0.1, 0.75], [0.2, 0.7], [0.08, 0.85], [0.25, 0.8]]) {
      const q = G._ground(G._ray(W * fx, Hh * fy), false); if (!q) continue;
      a.pos.set(q.x, 0, q.z); a._place(); a.model.group.updateMatrixWorld(true);
      if (!M.covered(G, a)) { stand = q; break; }
    }
    let res = { sp: !!sp, stand: !!stand };
    if (sp && stand) {
      g.spots = [sp]; t.place = null; t.spot = null;
      a.pos.set(stand.x, 0, stand.z); a._place(); a.model.group.updateMatrixWorld(true);
      const before = M.covered(G, a);
      let err = null; try { g._hide(t); } catch (e) { err = String(e).slice(0, 120); }
      res = { ...res, err, before, placed: !!t.place, under: M.covered(G, a), sp: sp.kind ?? true };
      g.spots = keepS;
    }
    xb.getBoundingClientRect = keepR;
    check('hide and seek: with no spot that hides it (every place behind the one spot lies under the ✕), the hider lies down in plain sight, but not under the ✕',
      res.sp && res.stand && !res.err && res.before === false && res.placed && res.under === false, res);
  }
  // a cover at the picture's edge (#210's review: placed again after a turn, six of nine went back behind the same cover and
  // stayed a sliver): no park has one, so one of this round's props is moved there, its middle 0.95 to 1.02 of the way
  // out either side, and every hider is placed by it (last in this part: they stay moved). Wherever one is placed and
  // called fine (ok), what shows of it lies inside the picture less its edges (INNER), measured afresh; some are fine
  {
    const C = G.camera, right = new THREE.Vector3().setFromMatrixColumn(C.matrixWorld, 0).setY(0).normalize(), g = P(G);
    const s0 = g.spots.find((x) => x.src === 'prop' && x.obj), keep = { pos: s0.pos.clone(), at: s0.obj.position.clone() }, edge = [];
    for (const X of [0.95, 0.99, 1.02, -0.95, -0.99, -1.02]) {
      let lo = -40, hi = 40; // (along the camera's right at the prop's own depth, until its middle is at X)
      for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, v = keep.pos.clone().addScaledVector(right, m).setY(s0.h * 0.5).project(C); if (v.x < X) lo = m; else hi = m; }
      s0.pos.copy(keep.pos).addScaledVector(right, lo); s0.obj.position.copy(keep.at).addScaledVector(right, lo); s0.obj.updateMatrixWorld(true);
      for (const h of g.hiders) for (const side of [1, -1]) {
        const a = h.a, body = { model: a.model, set: (x, z, hd) => { a.pos.set(x, 0, z); a.heading = hd; a.faceTo = null; a.target = null; a.hopY = 0; a.lunge = 0; a._place(); } };
        const r = M.placeBehind(G, body, s0, { show: SHOW[OLD(2)], side });
        if (!r) continue;
        a.model.group.updateMatrixWorld(true);
        const m = M.measure(G, a.model.group, 256, null, INNER); // (as the game measures: the passing creatures are no cover)
        edge.push({ X, sp: a.data.sp, side, ok: r.ok, f: +r.f.toFixed(3), inner: +(m.masked / m.px / PX_MIN).toFixed(2), all: +(m.vis / m.px / PX_MIN).toFixed(2) });
      }
    }
    s0.pos.copy(keep.pos); s0.obj.position.copy(keep.at); s0.obj.updateMatrixWorld(true);
    check('hide and seek: placed by a cover at the picture\'s edge, a hider called placed shows enough of itself inside the picture\'s edges (not a sliver in the band the camera\'s sway takes in and out of sight)',
      edge.filter((x) => x.ok).length >= 4 && edge.every((x) => !x.ok || x.inner >= 0.85), { bad: edge.filter((x) => x.ok && x.inner < 0.85), n: edge.length, ok: edge.filter((x) => x.ok).length, low: edge.filter((x) => x.ok).sort((p, q) => p.inner - q.inner).slice(0, 4) });
  }

  // the found ones in the row at the front hide none of the ones still hidden (#212: a T-rex standing in the row hid the
  // last hider whole, 0.19 of it showing before; a brachiosaurus took 0.1 of a stegosaurus's 0.2): after each find, once
  // the found one is at rest, every hider still hidden keeps at least 0.6 of what showed before; one that would stand in
  // front of one lies down there (and gets up once that one is found)
  {
    const shareOf = (G, a) => { const r = M.measure(G, a.model.group, 256); return r.vis / Math.max(1, r.total); };
    const rowsF = [];
    for (const [seed, four] of [[1], [2], [3], [1, true], [2, true], [3, true]]) {
      const H = await park({ seed, four }), { G, step } = H; setRung(G, OLD(2));
      if (!(await start(H))) { rowsF.push({ seed, four, failed: true }); continue; }
      const g = P(G), r = { seed, four: !!four, finds: [] };
      for (let k = 0; k < 4; k++) {
        const open = g.hiders.filter((x) => !x.found); if (open.length < 2) break;
        for (let i = 0; i < 10; i++) { g.findT = 0; step(0.1); } // (no hint of the ladder meanwhile: nobody walks to a cover)
        const before = open.map((x) => shareOf(G, x.a)), t = open[0];
        g._found(t);
        let boo = 0; // (its "boo!" at its hiding place, the second before it sets off home: up on its feet, never lying)
        for (let i = 0; i < 80 && (i < 20 || t.a.target); i++) { g.findT = 0; step(0.1); if (i < 10 && t.a.model.pose.crouch > 0.5) boo++; } // (home to the row, at rest)
        for (let i = 0; i < 10; i++) { g.findT = 0; step(0.1); }
        const rest = open.slice(1), worst = Math.min(...rest.map((x) => { const b = before[open.indexOf(x)]; return b > 0.02 ? shareOf(G, x.a) / b : 1; }));
        // every found one at rest lies down just while it would stand in front of one still hidden: the rule asked afresh
        // agrees with what it does (one laid down for nothing, or never let up once that one is found, does not)
        for (const x of g.hiders) if (x.found) x.lowT = 0; step(1 / 60); // (FIX: every one decides afresh this frame: no race with its 0.5 s timer)
        const odd = g.hiders.filter((x) => x.found && x.left && !x.a.target && (x.a.model.pose.crouch === 1) !== g._blocks(x.a, x.a.pos)).map((x) => x.a.data.sp);
        r.finds.push({ who: t.a.data.sp, low: !!t.low, left: !!t.left, crouch: +t.a.model.pose.crouch.toFixed(2), worst: +worst.toFixed(2), boo, odd, lying: g.hiders.filter((x) => x.found && x.low).length });
      }
      rowsF.push(r);
    }
    const all = rowsF.flatMap((r) => r.finds ?? []);
    check('hide and seek: the found ones in the row at the front hide none of the ones still hidden (each keeps at least 0.6 of what showed before the find; one that would stand in front of one lies down there, and only that one, and gets up again; never during its "boo!" at its hiding place; #212)',
      rowsF.every((r) => !r.failed) && all.length >= 10 && all.every((f) => f.worst >= 0.6) && all.some((f) => f.low && f.crouch === 1)
        && all.every((f) => f.boo === 0 && f.odd.length === 0) && all.filter((f) => f.crouch === 1).length <= 0.6 * all.length && all.every((f) => f.left),
      { bad: all.filter((f) => f.worst < 0.6 || f.boo || f.odd.length), low: all.filter((f) => f.low).length, of: all.length, rows: rowsF.map((r) => r.failed ? r : `${r.seed}${r.four ? '+4' : ''}: ` + r.finds.map((f) => `${f.who}${f.low ? '↓' : ''} ${f.worst}`).join(', ')) });
  }
}

// 7. the strip at the top on phones (review: a peeking grown T. rex's head 84–97 % under the faces on a 667 × 375 phone):
// of what shows of each hider, lying and risen to its peek, next to nothing is under the strip's dots and faces, and no
// peeking head. The strip's circles from its CSS sizes, not from the game's own rule (stripRect).
if (ON(7)) {
  const rows7 = [];
  for (const [seed, w, h] of [[2, 667, 375], [3, 667, 375], [3, 844, 390]]) {
    const H = await park({ seed, four: true, w, h }), { G } = H;
    setRung(G, OLD(2));
    if (!(await start(H))) { rows7.push({ seed, w, failed: true }); continue; }
    const g = P(G), n = g.hiders.length, F = h <= 500 ? 36 : 46, D = h <= 500 ? 11 : 13, sw = n * F + (n - 1) * 6, circ = [];
    for (let i = 0; i < 3; i++) circ.push({ x: w / 2 - (3 * D + 18) / 2 + i * (D + 9) + D / 2, y: 8 + D / 2, r: D / 2 });
    for (let i = 0; i < n; i++) circ.push({ x: w / 2 - sw / 2 + i * (F + 6) + F / 2, y: 8 + D + 5 + F / 2, r: F / 2 });
    const inC = (x, y) => circ.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r);
    const under = (a) => { const { own, w: bw, h: bh } = softBuf(G, a.model.group, 512); let vis = 0, cov = 0;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (own[y * bw + x]) { vis++; if (inC((x + 0.5) / bw * w, (1 - (y + 0.5) / bh) * h)) cov++; }
      return vis ? cov / vis : 0; };
    for (const x of g.hiders) {
      const m = x.a.model, lying = under(x.a);
      for (const k in m.pose) m.pose[k] = 0; m.pose.crouch = x.peek?.top ?? 0.45; m.snap(); m.update(0.016); m.group.updateMatrixWorld(true);
      const [hx, hy] = H.xy(m.boneWorld('head', x.a.pos.clone())), peek = under(x.a), head = inC(hx, hy);
      for (const k in m.pose) m.pose[k] = 0; m.pose.crouch = 1; m.snap(); m.update(0.016); m.group.updateMatrixWorld(true);
      rows7.push({ seed, w, sp: x.a.data.sp, lying: +lying.toFixed(2), peek: +peek.toFixed(2), head });
    }
  }
  // a park built to show the strip's pixel rule (re-review): a grown stegosaurus side on, its top at the strip's right
  // edge, its box about a sixth under the strip, its head out of it; two walls hide all of it but what lies under the
  // strip. Its box says "hardly under it" (the old rule: a quarter), what shows is all there: it counts as covered.
  {
    const H = await park({ seed: 2, four: true, w: 667, h: 375 }), { G } = H;
    setRung(G, OLD(2));
    const B = { ok: !!(await start(H)) };
    if (B.ok) {
      const g = P(G), st = M.stripRect(G), a = g.hiders.find((x) => x.a.data.sp === 'stegosaurus')?.a, C = G.camera;
      const fw = new THREE.Vector3(); C.getWorldDirection(fw); fw.y = 0; fw.normalize();
      const rt = new THREE.Vector3(-fw.z, 0, fw.x); // (to the right on the picture)
      const box = () => { a.model.group.updateMatrixWorld(true); const bb = freshBox(a.model.group), vs = [];
        for (let i = 0; i < 8; i++) vs.push(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(C));
        return { x0: Math.min(...vs.map((v) => v.x)), x1: Math.max(...vs.map((v) => v.x)), y0: Math.min(...vs.map((v) => v.y)), y1: Math.max(...vs.map((v) => v.y)) }; };
      const D = 7, side = Math.atan2(-fw.x, -fw.z) + Math.PI / 2;
      let hd = side;
      const at = (sx, up) => { a.pos.set(C.position.x + fw.x * D + rt.x * sx, 0, C.position.z + fw.z * D + rt.z * sx); a.heading = hd; a.faceTo = null; a.target = null; a.hopY = up; a._place(); return box(); };
      const lift = (sx) => { let lo = -2, hi = 30; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; const b2 = at(sx, m); if ((b2.y1 - st.y0) / (b2.y1 - b2.y0) < 0.5) lo = m; else hi = m; } return lo; };
      const slide = () => { let lo = -40, hi = 40; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; const b2 = at(m, up); if ((st.x1 - b2.x0) / (b2.x1 - b2.x0) > 0.35) lo = m; else hi = m; } return lo; };
      let up = lift(0), sx = slide(); up = lift(sx); sx = slide();
      if (a.model.boneWorld('head', new THREE.Vector3()).project(C).x < st.x1) { hd = side + Math.PI; up = lift(sx); sx = slide(); up = lift(sx); sx = slide(); }
      const bx = at(sx, up);
      // the walls, halfway there, facing the camera: one below the strip, one right of it
      const db = D * 0.5, th = Math.tan(THREE.MathUtils.degToRad(C.fov / 2)), ty = st.y0 * db * th, tx = st.x1 * db * th * C.aspect, big = 4 * db * th * C.aspect;
      const mat = new THREE.MeshBasicMaterial({ color: 0x336633 }), q = new THREE.Quaternion(); C.getWorldQuaternion(q);
      const w1 = new THREE.Mesh(new THREE.PlaneGeometry(big, big), mat), w2 = new THREE.Mesh(new THREE.PlaneGeometry(big, big), mat);
      w1.position.copy(C.localToWorld(new THREE.Vector3(0, ty - big / 2, -db))); w2.position.copy(C.localToWorld(new THREE.Vector3(tx + big / 2, 0, -db * 0.99)));
      for (const w of [w1, w2]) { w.quaternion.copy(q); G.scene.add(w); }
      G.scene.updateMatrixWorld(true);
      const r = M.measure(G, a.model.group, 128, null, st), head = a.model.boneWorld('head', new THREE.Vector3()).project(C);
      // (the kit's own drawing, on a known picture: with a third wall over all of it nothing of it shows)
      const w3 = new THREE.Mesh(new THREE.PlaneGeometry(big * 2, big * 2), mat); w3.quaternion.copy(q); w3.position.copy(C.localToWorld(new THREE.Vector3(0, 0, -db * 0.98))); G.scene.add(w3); G.scene.updateMatrixWorld(true);
      B.allHidden = M.measure(G, a.model.group, 128).vis; G.scene.remove(w3);
      const over = Math.max(0, Math.min(bx.x1, st.x1) - Math.max(bx.x0, st.x0)) * Math.max(0, bx.y1 - Math.max(bx.y0, st.y0)) / ((bx.x1 - bx.x0) * (bx.y1 - bx.y0));
      Object.assign(B, { sx: +sx.toFixed(2), up: +up.toFixed(2), over: +over.toFixed(2), headIn: M.inStrip ? M.inStrip(st, head) : head.x < st.x1 && head.y > st.y0, shows: r.vis, under: r.vis ? +(r.masked / r.vis).toFixed(2) : null, covered: M.covered(G, a) });
      for (const w of [w1, w2]) G.scene.remove(w);
    }
    check('hide and seek on a phone: a hider whose box is hardly under the strip but shows only there counts as covered (what shows decides, not its box; a park built for it)',
      B.ok && B.over < 0.25 && !B.headIn && B.shows > 5 && B.under > 0.5 && B.covered === true && B.allHidden === 0, B);
  }
  check('hide and seek on a phone: nobody hides under the strip at the top: of what shows, lying and risen to its peek, at most a tenth is under its dots and faces, and no peeking head (four grown-ups, two phones)',
    rows7.length >= 8 && rows7.every((r) => !r.failed && r.lying <= 0.1 && r.peek <= 0.1 && !r.head), { bad: rows7.filter((r) => r.failed || r.lying > 0.1 || r.peek > 0.1 || r.head) });
}

// ------------------------------------------------------------------- 8. the fixes of the last review (29 Dec 2026, 4th)
if (ON(8)) {
  const H = await park({ seed: 1 }), { G, step } = H;
  setRung(G, OLD(2));
  const ok = !!(await start(H));
  const g = P(G), V3 = G.camera.position.constructor;

  // (a) the ✕ in node: the rectangle css/style.css gives it (no layout here), and a hider standing there is under it
  const xr = ok ? M.xRect(G) : null, vm = Math.min(1024, 768) / 100, cl = (a, v, b) => Math.min(b, Math.max(a, v));
  const xb = cl(64, 10 * vm, 80), pad = cl(8, 2 * vm, 18), gap = cl(6, 1.8 * vm, 16), tiny = cl(44, 6.4 * vm, 48);
  const full = !G.hud.fullBtn.hidden; // (no full screen in node: the button is hidden, the ✕ alone)
  const want = { x0: ((1024 - pad - xb - 24) / 1024) * 2 - 1, y0: 1 - ((full ? pad + xb + gap + tiny : pad + xb) + 24) / 768 * 2 };
  let under = null;
  if (xr) {
    const a = g.hiders[0].a, C = G.camera, keep = a.pos.clone(), hd = a.heading;
    // (12 m out, its middle about two thirds of the way to the right edge, lifted until its top is in the ✕'s rows: under the ✕
    // with its middle on the picture, so only the ✕ rule can say so)
    const p = C.localToWorld(new V3(Math.tan(THREE.MathUtils.degToRad(C.fov / 2)) * C.aspect * 0.65 * 12, 0, -12)); p.y = 0;
    const box = () => { a.model.group.updateMatrixWorld(true); const bb = freshBox(a.model.group), vs = [];
      for (let i = 0; i < 8; i++) vs.push(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(C));
      return { mx: vs.reduce((m, v) => m + v.x, 0) / 8, x1: Math.max(...vs.map((v) => v.x)), y1: Math.max(...vs.map((v) => v.y)) }; };
    let up = 0, b2 = null;
    for (; up < 40; up += 0.25) { a.pos.copy(p); a.heading = 0; a.hopY = up; a._place(); b2 = box(); if (b2.y1 > xr.y0 + 0.05) break; }
    under = { covered: M.covered(G, a), up, mx: +b2.mx.toFixed(2), x1: +b2.x1.toFixed(2), y1: +b2.y1.toFixed(2) };
    a.pos.copy(keep); a.heading = hd; a.hopY = 0; a._place();
  }
  check('hide and seek in node: the ✕ has the place css/style.css gives it (no layout here), and one standing in that corner is under it (review: "nobody under the ✕" checked nothing in node)',
    !!xr && Math.abs(xr.x0 - want.x0) < 1e-6 && Math.abs(xr.y0 - want.y0) < 1e-6 && under?.covered === true && Math.abs(under.mx) < 0.92 && under.x1 > xr.x0 && under.y1 > xr.y0, { xr, want, full, under });

  // (b) the hints go to one whose peek he can see, and a peek he cannot see is no hint
  const open = g.hiders.filter((h) => !h.found && h.place);
  const B = { ok: ok && open.length >= 2 };
  if (B.ok) {
    const [p, q] = open, keep = open.map((h) => ({ h, f: h.place.f, shows: h.peek?.shows }));
    p.place.f = 0.05; p.peek.shows = false; q.place.f = 0.2; q.peek.shows = true;
    for (const h of open.slice(2)) { h.place.f = 0.9; h.peek.shows = true; }
    g.target = null; B.aim = g._aim() === q ? 'seen' : g._aim() === p ? 'unseen' : 'other';
    const hint = (h) => { g.target = h; g.step = 2; g.findT = 1e9; const n = g.sig.hints; g._ladder(); return g.sig.hints - n; };
    B.unseen = hint(p); B.seen = hint(q);
    for (const k of keep) { k.h.place.f = k.f; k.h.peek.shows = k.shows; }
    g.target = null;
  }
  check('hide and seek: the hints go to one whose peek he can see (the one that shows least of those), and a peek he could not see does not count as a hint (review: a fern hid every peek)',
    B.ok && B.aim === 'seen' && B.unseen === 0 && B.seen === 1, B);

  // (c) the crouch kept is one whose peek shows, before one that shows a little more but not enough
  const hz = g.hiders.find((h) => !h.found && h.place && h.peek?.shows);
  const C2 = { ok: !!hz };
  if (hz) {
    const ks = { 0.45: 0.42, 0.25: 0.46, 0: 0.3 }, a = hz.a;
    M.setMeasure((G2, t, w, pr, mk) => {
      if (pr && t === a.model.group) { const k = ks[String(+a.model.pose.crouch.toFixed(2))] ?? 0; return { vis: 100, total: 100, px: 100, near: Math.round(k * 50), nearAll: 50, masked: 0 }; }
      if (mk) return { vis: 100, total: 100, px: 100, near: 0, nearAll: 0, masked: 0 };
      return softMeasure(G2, t, w, pr, mk);
    });
    try { const f = g._peekFit(a); Object.assign(C2, { top: f.top, shows: f.shows, k: f.k }); } finally { M.setMeasure(softMeasure); }
  }
  check('hide and seek: of the crouches at the top of its peek, one whose head shows enough is kept over one that shows a little more but not enough (review: a 0.42 kept over a 0.46)',
    C2.ok && C2.top === 0.25 && C2.shows === true, C2);

  // (d) found while the helper was about to walk to its cover: the helper does not go and sniff an empty cover
  const D = { ok: false };
  const first = g.hiders.find((h) => !h.found); g._found(first);
  H.until(() => g.helper === first.a && !first.a.target, 10);
  for (const h of g.hiders.filter((x) => !x.found)) {
    g._sniff(h, true);
    if (!g.sniffTo) continue;
    const to = g.sniffTo.clone(); g._found(h); step(1.6);
    const c = g.helper, at = c.target ? Math.hypot(c.target.x - to.x, c.target.z - to.z) : null;
    Object.assign(D, { ok: true, id: h.a.data.id, walked: at != null && at < 0.5 });
    break;
  }
  check('hide and seek: one found just as the helper was about to walk to its cover: the helper does not go and sniff the empty cover (review)',
    D.ok && !D.walked, D);
}

// ------------------------------------------------------------------- 9. the screen turns mid-round (#201, review pt3 H1)
// A tablet turned upright (and a window made wide) while he seeks: every hider still hidden is measured again for the new
// picture, and one off it or under the ✕ is placed again behind a spot in view. Checked without the game's own rule
// (covered): each one's box middle on the picture, no corner of its box under the ✕ as css/style.css places it at the new
// size (node has no layout), and some of it showing (its own pixels, drawn in software); then he can still find them all.
if (ON(9)) {
  const rows = [];
  const cssX = (w, h) => { const vm = Math.min(w, h) / 100, cl = (a, v, b) => Math.min(b, Math.max(a, v)), phone = h <= 500 || w <= 500, xb = phone ? cl(50, 10 * vm, 64) : cl(64, 10 * vm, 80), pad = cl(8, 2 * vm, 18);
    return { x0: ((w - pad - xb - 24) / w) * 2 - 1, y0: 1 - ((pad + xb + 24) / h) * 2 }; }; // (the full-screen button is hidden in node: the ✕ alone)
  // every hider still hidden, as the new picture shows it (not the game's own rule): its box middle, its box's corners and
  // the ✕, and what shows of it inside the picture's edges in software pixels
  const look = (G, w2, h2) => { const xr = cssX(w2, h2), C = G.camera; return P(G).hiders.filter((x) => !x.found).map((x) => {
      const bb = freshBox(x.a.model.group), vs = [];
      for (let i = 0; i < 8; i++) vs.push(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(C));
      const mx = vs.reduce((m, v) => m + v.x, 0) / 8, my = vs.reduce((m, v) => m + v.y, 0) / 8;
      const m = M.measure(G, x.a.model.group, 256, null, INNER); // (as the game measures, the passing creatures no cover; what shows inside the picture less its edges: a sliver at the edge comes and goes with the camera's sway)
      return { id: x.a.data.id, mx: +mx.toFixed(2), my: +my.toFixed(2), underX: outlineUnder(vs, xr), vis: m.vis, inner: +(m.masked / m.px / PX_MIN).toFixed(2), placed: !!x.place };
    }); };
  // (inner: the game keeps one with 0.65 of the least a place shows inside the edges, as it measured it the frame the
  // screen turned; the camera's sway moves it by about 0.15 of that: one kept at 0.50 measured 0.37–0.53 over 2.5 s,
  // seed 8, #210's second and third reviews)
  const fine = (x) => x.placed && Math.abs(x.mx) < 0.95 && Math.abs(x.my) < 0.95 && !x.underX && x.vis > 0 && x.inner >= 0.45;
  for (const [seed, w, h, w2, h2, four] of [[1, 1024, 768, 768, 1024], [2, 1024, 768, 768, 1024], [3, 1180, 820, 820, 1180, true], [4, 820, 1180, 1180, 820], [5, 1024, 768, 768, 1024, true], [1, 844, 390, 390, 844], [2, 844, 390, 390, 844, true], [3, 390, 844, 844, 390]]) {
    const H = await park({ seed, w, h, four }), { G, step } = H;
    setRung(G, OLD(2));
    const r = { seed, size: `${w}x${h}→${w2}x${h2}` };
    if (!(await start(H))) { rows.push({ ...r, failed: true }); continue; }
    const g = P(G);
    g.moved = g.hiders.length; // (this round's re-placements used up, as after a busy hiding: the turned screen's own rule must do it)
    resize(H, w2, h2);
    step(2.5); // (the camera on the new view, as it would have settled by itself; one hider a frame measured again)
    r.hiders = look(G, w2, h2);
    r.redone = g.hiders.filter((x) => x.redo > 0).length; r.phase = g.phase;
    const C = G.camera;
    // (a finger at the new size: the harness's own world-to-screen still has the first one)
    const xy = (v) => { const c = v.clone().project(C); return [(c.x + 1) / 2 * w2, (1 - c.y) / 2 * h2]; };
    const spotOn = (a) => { const [x0, y0] = xy(a.centre(new THREE.Vector3())); for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, -28], [0, 12]]) if (G._pickActor(G._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy]; return null; };
    findAll({ ...H, xy, spotOn });
    r.after = H.until(() => P(G)?.phase !== 'seek', 10) ? P(G)?.phase : 'seek';
    r.ok = r.hiders.length >= 3 && r.hiders.every(fine) /* (the game keeps the middle within 0.92 of its own box; a margin for this one's) */ && r.phase === 'seek' && ['home', 'cheer'].includes(r.after);
    rows.push(r);
  }
  check('hide and seek: the screen turns while he seeks (a tablet or a phone upright, or back, four grown-ups too): every hider still hidden ends up on the picture, none under the ✕ (as css/style.css places it at the new size), some of each showing inside the picture\'s edges, and he can still find them all',
    rows.every((r) => r.ok), { bad: rows.filter((r) => !r.ok), redone: rows.map((r) => r.redone) });

  // the rim's things (sights._settle) settle for the new size before a hider is measured again: they settled up to 0.5 s
  // later, and one measured before stood a sliver behind them (#210's second review: 1.24 of the least a place shows inside
  // the edges at its recheck, 0.50 six frames later, never placed again)
  {
    const H = await park({ seed: 2 }), { G, step } = H; setRung(G, OLD(2));
    const R = { started: !!(await start(H)) }, log = [];
    if (R.started) {
      const g = P(G), S = G.sights, set0 = S._settle, rc0 = g._recheck;
      S._settle = function (...x) { log.push('settle'); return set0.apply(this, x); };
      g._recheck = function (...x) { const h = this.hiders.find((y) => y.place && !y.checked && !y.found); if (h) log.push('recheck'); return rc0.apply(this, x); };
      try { resize(H, 768, 1024); step(0.5); } finally { S._settle = set0; g._recheck = rc0; }
      R.order = log.slice(0, 4); R.settles = log.filter((x) => x === 'settle').length; R.rechecks = log.filter((x) => x === 'recheck').length;
    }
    check('hide and seek: the screen turns while he seeks: what stands round the rim settles for the new size before any hider is measured again (#210\'s second review)',
      R.started && R.order?.[0] === 'settle' && R.settles === 1 && R.rechecks >= 2, R);
  }

  // decorations as cover (#210's third review): on a turn they slide to their new places over 1.5 s, and the hiders were
  // measured again while they still slid: one behind a decoration showed 0.32–0.99 of itself 2.5 s later (its record
  // about 0.19), and its rustle wiggled a cover far away. Now they stand where they stop at once, their covers move with
  // them, and one whose cover moved is placed again: 2.5 s after the turn each shows about what its record says
  {
    const DEC = [['hedge', 0.85, -0.2], ['tent', -0.85, -0.3], ['snowman', 0.5, -0.75], ['windmill', -0.5, -0.8], ['lighthouse', 0, -0.95], ['sandcastle', 0.95, 0.3], ['fountain', -0.95, 0.35]];
    const edit = (sv) => { sv.unlocked = [...(sv.unlocked ?? []), ...DEC.map(([id]) => id)]; sv.areas = { valley: { decor: DEC.map(([id, u, v]) => ({ id, u, v })), pending: null } }; };
    const rowsD = [];
    for (const seed of [1, 2, 3]) {
      const H = await makeGame({ scenario: 'games', seed: seed + BASE, edit, w: 1024, h: 768, params: 'try=games&calm=weather,games&still=0' }), { G, step } = H;
      G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
      if (G.together) G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
      H.settle(); step(0.5); setRung(G, OLD(2));
      if (!(await start(H))) { rowsD.push({ seed, failed: true }); continue; }
      const g = P(G), behind = g.hiders.filter((x) => !x.found && x.spot?.src === 'decor');
      resize(H, 768, 1024); step(0.2);
      // (a fifth of a second after the turn: each decoration already where it stops, not easing there (the slide ends by
      // itself well before 2.5 s, so measured then it says nothing))
      const decOf = (x) => (x.spot?.obj ? G.decor.list.find((it) => it.obj === x.spot.obj) : null);
      const slid = new Map(behind.map((x) => { const d = decOf(x); return [x, d ? +d.obj.position.distanceTo(d.pos).toFixed(2) : null]; }));
      step(2.3);
      for (const x of behind) {
        const m = M.measure(G, x.a.model.group, 256), now = m.vis / Math.max(1, m.total), d = decOf(x);
        rowsD.push({ seed, sp: x.a.data.sp, placed: !!x.place, f: x.place ? +x.place.f.toFixed(3) : null, now: +now.toFixed(3), slide: slid.get(x), spot: x.spot ? +Math.hypot(x.spot.pos.x - (d?.pos.x ?? x.spot.pos.x), x.spot.pos.z - (d?.pos.z ?? x.spot.pos.z)).toFixed(2) : null });
      }
    }
    // (shows about what its record says: not more, and not hidden whole by a placing gone wrong (0.6: the camera's sway
    // moves a share kept at 0.50 between 0.37 and 0.53); its spot where its decoration stands now)
    const okD = (r) => r.placed && r.now <= Math.max(1.5 * r.f, r.f + 0.06) && r.now >= 0.6 * r.f && (r.slide == null || r.slide < 0.05) && (r.spot == null || r.spot < 0.3);
    check('hide and seek: the screen turns while he seeks in a park with decorations: one hidden behind a decoration ends up hidden as its record says (its cover where it stops, not on its slide there; #210\'s third review)',
      rowsD.filter((r) => !r.failed).length >= 2 && rowsD.every((r) => !r.failed && okD(r)), { bad: rowsD.filter((r) => r.failed || !okD(r)), rows: rowsD });
  }

  // and turned while they count (#210's review): the spots were found for the old picture, and nobody is placed yet
  {
    const rows2 = [];
    for (const [seed, w, h, w2, h2, four] of [[1, 1024, 768, 768, 1024], [3, 1180, 820, 820, 1180, true], [4, 820, 1180, 1180, 820], [2, 844, 390, 390, 844]]) {
      const H = await park({ seed, w, h, four }), { G } = H;
      setRung(G, OLD(2));
      const r = { seed, size: `${w}x${h}→${w2}x${h2}`, started: !!(await start(H, null, { phase: 'count', fn: () => resize(H, w2, h2) })) };
      if (r.started) { H.step(0.5); r.hiders = look(G, w2, h2); r.ok = r.hiders.length >= 3 && r.hiders.every(fine); }
      rows2.push(r);
    }
    check('hide and seek: the screen turns while they count: every hider ends up on the new picture, none under the ✕, some of each showing inside its edges',
      rows2.every((r) => r.ok), { bad: rows2.filter((r) => !r.ok) });
  }

  // the sliver rule on its own (#210): after a turn, a hider of which only a sliver in the picture's outer band shows (the
  // camera's sway takes it in and out of sight: a park had 82 px when measured, none 2.5 s later) counts as lost and is
  // placed again; the others stay. No park has one since node's object ids stopped drawing the game's random numbers, so
  // its measure says so here: the one that shows most, its pixels inside the band none, once
  {
    const H = await park({ seed: 1 }), { G, step } = H;
    setRung(G, OLD(2));
    const s = { started: !!(await start(H)) };
    if (s.started) {
      const g = P(G); g.moved = g.hiders.length;
      resize(H, 768, 1024); step(2.5);
      const open = g.hiders.filter((x) => !x.found), vis = open.map((x) => softMeasure(G, x.a.model.group).vis), ti = vis.indexOf(Math.max(...vis)), t = open[ti], spot0 = t.spot;
      for (const x of g.hiders) x.redo = 0; // (a turn starts its count afresh, as _resized does: the turn above may have used both)
      s.was = open.map((x) => x.redo ?? 0); s.vis = vis[ti];
      // (and another with 0.7 of the least a place may show inside the edges: it stays, #210's review: one that shows a
      // little less is no sliver; and a third with 0.6: under 0.65, which the camera's sway would take below half of it,
      // placed again, #210's third review)
      const u = open.find((x) => x !== t), v = open.find((x) => x !== t && x !== u); s.half = u ? open.indexOf(u) : -1; s.band = v ? open.indexOf(v) : -1;
      let n = 0, nv = 0;
      M.setMeasure((G2, o, w, probe, mask) => {
        const r = softMeasure(G2, o, w, probe, mask);
        if (mask?.x0 !== -0.94) return r;
        if (o === t.a.model.group && !n++) return { ...r, masked: 0 };
        if (u && o === u.a.model.group) return { ...r, masked: 0.7 * PX_MIN * r.px };
        if (v && o === v.a.model.group && !nv++) return { ...r, masked: 0.6 * PX_MIN * r.px };
        return r;
      });
      try { g.recheck = true; g.turned = true; for (const x of open) x.checked = false; step(1); } finally { M.setMeasure(softMeasure); }
      Object.assign(s, { asked: n, redo: open.map((x) => x.redo ?? 0), ti, placed: !!t.place, spot: t.spot === spot0 ? 'the same' : 'another', phase: g.phase });
    }
    check('hide and seek: after a turn, one of which only a sliver at the picture\'s edge shows (where the camera\'s sway takes it in and out of sight) is placed again; the others stay (also one with 0.7 of the least a place shows inside the edges; one with 0.6 is placed again)',
      s.started && s.vis > 0 && s.asked >= 1 && s.placed && s.phase === 'seek' && s.half >= 0 && s.band >= 0 && s.redo.every((k, i) => k === s.was[i] + (i === s.ti || i === s.band ? 1 : 0)), s);
    // and lost beats "shows more" (#210's review): a turn in the dark, the round's re-placements used up, one that shows
    // far more than its record but only a sliver inside the edges is placed again, its record not just made what shows
    if (s.started) {
      const g = P(G), open = g.hiders.filter((x) => !x.found), t = open[s.ti];
      for (const x of g.hiders) x.redo = 0; // (a turn starts its count afresh, as _resized does: the turn above may have used both)
      const redo0 = 0;
      let n = 0;
      M.setMeasure((G2, o, w, probe, mask) => { const r = softMeasure(G2, o, w, probe, mask); return o === t.a.model.group && mask?.x0 === -0.94 && !n++ ? { ...r, vis: Math.round(r.total * 0.9), masked: 0 } : r; });
      // (the dark's own frames, as update() runs them but without the light: one placed a frame, else one measured again)
      try { g.phase = 'dark'; g.turned = true; g.moved = g.hiders.length; for (const x of open) x.checked = false; for (let k = 0; k < 60; k++) { const u = open.find((x) => !x.place); if (u) g._hide(u); else if (!g._recheck()) break; } } finally { M.setMeasure(softMeasure); }
      const L = { asked: n, redo: (t.redo ?? 0) - redo0, kept: t.place?.f > 0.8 };
      // (and with its two re-placements used up: it keeps its place and its record, not what shows of the sliver, #210's
      // second review: the ladder and the helper took it for an easy one)
      if (t.place) {
        const f0 = t.place.f, spot0 = t.spot; t.redo = 2; let n2 = 0;
        M.setMeasure((G2, o, w, probe, mask) => { const r = softMeasure(G2, o, w, probe, mask); return o === t.a.model.group && mask?.x0 === -0.94 && !n2++ ? { ...r, vis: Math.round(r.total * 0.9), masked: 0 } : r; });
        try { g.phase = 'dark'; g.turned = true; for (const x of open) x.checked = false; for (let k = 0; k < 60; k++) { const u = open.find((x) => !x.place); if (u) g._hide(u); else if (!g._recheck()) break; } } finally { M.setMeasure(softMeasure); }
        Object.assign(L, { capped: { asked: n2, same: t.spot === spot0, f: t.place?.f, f0, redo: t.redo } });
      }
      g.phase = 'seek';
      check('hide and seek: one lost after a turn in the dark is placed again even when it shows far more than its record (lost comes first); with its re-placements used up it keeps its place and its record',
        L.asked >= 1 && L.redo === 1 && !L.kept && !!L.capped && L.capped.asked >= 1 && L.capped.same && L.capped.f === L.capped.f0 && L.capped.redo === 2, L);
    }
  }
}

// ------------------------------------------------------------------- 10. back inside the fence at walking pace (#183)
// The ✕ mid-round: whoever hid outside the fence walks back in. One hidden farther out than the fence lets a dinosaur
// come back from (WATCH_OUT) was let go out there and the fence slid it in, at 4½ times walking speed (18 in one park).
// From the ✕ to 3 s after the game let them go: nobody is pushed more than 1.5 times its walking speed (its move less
// what its legs did, heading × speed, as vectors; a hop when stuck aside is left out). Two walking in side by side, or
// two freed ones crossing, nudge each other up to 1.1–1.4 (the park's personal space); the shove of two walked in to
// the same bit of fence (no room check) was 2.6–3.3 for the whole 3 s. (The full file's parks vary a little with the
// machine's load: the harness's file loads resolve on the wall clock. 1.5 held in every run.)
if (ON(10)) {
  const rows = [];
  // (and one hidden far out, whatever the parks give: one hider moved 7.2 m behind the back fence before the ✕, further
  // than it walks in 5 s; the parks had one 5.8 m out until node's object ids stopped sharing the game's random numbers,
  // #210, and then none past 2.6)
  // (and two still hidden just inside the back fence, 0.35 m apart: where they may stand (Actor._reachable keeps 0.6 of
  // its radius from the fence), outside the line they come back in to (its radius and 0.6 m): they walk in with room
  // looked for, not each stepped in by comeBackIn on its own once let go, #210's review)
  let r0stood = null;
  for (const [seed, far, pair] of [[1], [2], [3], [5], [2, true], [3, false, true]]) {
    const H = await park({ seed }), { G, step } = H;
    setRung(G, OLD(1));
    if (!(await start(H))) { rows.push({ seed, failed: true }); continue; }
    const g = P(G);
    if (far) { const b = g.hiders.find((x) => !x.found).a; b.pos.set(b.pos.x * 0.5, 0, -(G.world.bounds.rz + 7.2)); step(0.1); }
    const two = pair ? g.hiders.filter((x) => !x.found && x.place).slice(0, 2).map((x) => x.a) : [];
    if (pair) { two.forEach((b, i) => b.pos.set(i * 0.35, 0, -(G.world.bounds.rz - b.radius * 0.8 - 0.3))); step(0.1); }
    const hs = [...g.touched], last = hs.map((a) => a.pos.clone());
    if (pair) r0stood = two.map((b) => +((b._reachable(b.pos.clone(), 'walk')).distanceTo(b.pos)).toFixed(2) + '/' + +b.inside().distanceTo(b.pos).toFixed(2)); // (may stand there / from its line)
    const r = { seed, stood: r0stood, far: !!far, out: hs.map((a) => +G.world.clamp(a.pos.clone(), 0).distanceTo(a.pos).toFixed(1)), max: hs.map(() => 0), slide: hs.map(() => 0) };
    G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    let gone = null; const walked = new Set();
    for (let k = 0; k < 60 * 30 && (gone == null || k < gone + 60 * 3); k++) {
      const u0 = g.unstuck ?? 0, still = hs.map((a) => !a.target); step(1 / 60);
      for (const a of g.walking ?? []) walked.add(a); // (the ones the walk-in walks in; one that stood where it may stand stays, and may step in once let go)
      // (let go: none that had walked in (or stood) walks on again (comeBackIn): the walk-in went to its line, #210; and none
      // is let go on its way: the walk-in waits for the longest walk, #210, where one 5.8 m out let go at 5 s, still walking
      // beside another, and they shoved apart)
      if (gone == null && !G.parkGame) { gone = k; r.again = hs.filter((a, i) => walked.has(a) && !a.removed && still[i] && a.target).length; r.walked = walked.size;
        r.early = hs.filter((a, i) => walked.has(a) && !a.removed && !still[i] && a.target).length; // (walking before that frame and after it: the last one to get there stops in it)
        // (and the ones that got there stand right on it: comeBackIn walks on above 0.3 m, and they stopped at 0.17–0.295, the review)
        r.edge = +Math.max(0, ...[...walked].filter((a, i) => !a.removed && still[hs.indexOf(a)]).map((a) => a.inside().distanceTo(a.pos))).toFixed(2); }
      const hop = (g.unstuck ?? 0) !== u0;
      // (a slide or a shove: moving faster than its own legs carry it, a.speed; once let go it may trot on its own legs, as
      // one did 5 s after on SEED=10, which the old measure of plain speed called a slide)
      hs.forEach((a, i) => { // (the push: its move this frame less what its legs did, heading × speed, as vectors: a sideways shove on a walker counts; the fourth review)
        const sp = a.speed ?? 0, px = (a.pos.x - last[i].x) * 60 - Math.sin(a.heading) * sp, pz = (a.pos.z - last[i].z) * 60 - Math.cos(a.heading) * sp;
        const v = a.pos.distanceTo(last[i]) * 60 / a.walkSpeed, sl = Math.hypot(px, pz) / a.walkSpeed; last[i].copy(a.pos);
        if (!hop) { r.max[i] = Math.max(r.max[i], +v.toFixed(2)); r.slide[i] = Math.max(r.slide[i], +sl.toFixed(2)); }
      });
    }
    r.let = gone != null; r.inside = hs.every((a) => inFence(G, a.pos, 0.3));
    if (pair) r.pair = { n: two.length, walked: two.filter((a) => walked.has(a)).length, stood: r.stood, line: two.map((a) => +a.inside().distanceTo(a.pos).toFixed(2)) };
    r.ok = r.let && r.inside && r.slide.every((v) => v <= 1.5) && r.again === 0 && r.early === 0 && r.edge <= 0.15 && (!pair || (r.pair.n === 2 && r.pair.walked === 2));
    rows.push(r);
  }
  check('hide and seek: the ✕ mid-round: whoever hid outside the fence walks back in on its own legs (none slides or is shoved: never pushed more than 1.5 times its walking speed, also one hidden far out) to where it comes back in to, right onto that line (within 0.15 m), so none walks on again when let go (#210), and all are inside the fence after',
    rows.every((r) => r.ok) && rows.some((r) => r.out.some((d) => d > 7)), { bad: rows.filter((r) => !r.ok), far: rows.map((r) => r.out), pair: rows.map((r) => r.pair).filter(Boolean) }); // (one far out in every run: the fifth row's, moved there)

  // nowhere free along the line (its room made too big for any spot, and another one walking to the first spot tried): it
  // walks in where there is most room, not to that first spot (#210: two walked in 0.15 m apart and were shoved apart)
  {
    const H = await park({ seed: 3 }), { G } = H; setRung(G, OLD(1));
    const started = !!(await start(H)), g = P(G), [a, o] = G.actors.filter((x) => !x.removed), W = G.world.bounds, V3 = a.pos.constructor;
    const p = a.inside?.(new V3(0, 0, W.rz + 2)) ?? G.world.clamp(new V3(0, 0, W.rz + 2), a.radius + 0.6), first = a._reachable?.(p.clone(), 'walk') ?? p;
    // (the tries the game makes, along the fence from p; room as _roomy has it: the least, over the others, of how far over
    // how far their personal spaces reach together)
    const room = (q) => Math.min(...G.actors.filter((x) => x !== a && !x.removed).map((x) => { const t = x.target ?? x.pos; return Math.hypot(q.x - t.x, q.z - t.z) / (a.sepR + a.sepOff + x.sepR + x.sepOff); }));
    const to = (q) => a._reachable?.(q, 'walk') ?? q, line = (q) => a.inside?.(q) ?? G.world.clamp(q.clone(), a.radius + 0.6), l = Math.hypot(p.x, p.z) || 1;
    const tries = [first]; for (let i = 1; i <= 24; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; tries.push(to(line(new V3(p.x - p.z / l * k, 0, p.z + p.x / l * k)))); }
    const o2 = G.actors.find((x) => !x.removed && x !== a && x !== o);
    const keep = { sepR: a.sepR, tgt: o.target, tgt2: o2?.target };
    const pick = (t2) => { // (another walks to the first spot; a third, if t2, to the last one tried: then the roomiest is not the last)
      a.sepR = 40; o.target = first.clone(); if (o2) o2.target = t2 ? t2.clone() : keep.tgt2;
      try { const got = g._roomy(a, p); return { got, mine: room(got), most: Math.max(...tries.map(room)), last: room(tries.at(-1)) }; } finally { a.sepR = keep.sepR; o.target = keep.tgt; if (o2) o2.target = keep.tgt2; }
    };
    const A = pick(null), B = o2 ? pick(tries.at(-1)) : null;
    const R = { started, from: +Math.hypot(A.got.x - first.x, A.got.z - first.z).toFixed(2), inside: G.world.clamp(A.got.clone(), 0).distanceTo(A.got) < 0.05, room: +A.mine.toFixed(4), most: +A.most.toFixed(4),
      third: B && { room: +B.mine.toFixed(4), most: +B.most.toFixed(4), last: +B.last.toFixed(4), inside: G.world.clamp(B.got.clone(), 0).distanceTo(B.got) < 0.05 } };
    check('hide and seek: walking back in with nowhere free along the fence, it goes where there is most room of all it tries, not to the spot another one walks to (nor to the last one tried, where a third walks)',
      R.started && R.from >= 2 && R.inside && A.mine >= A.most - 1e-9 && !!B && B.mine >= B.most - 1e-9 && B.last < B.most - 0.01 && R.third.inside, R);
  }

  // a baby with a boo-boo hidden far out walks slower (Actor._move: 0.62): the walk-in waits for it too, it is not let go
  // on its way (#210's second review: the wait counted its walk at its full pace); and the ✕ in the frame between a
  // re-placement's two (its place given up, the new one not yet chosen: in the dark one a frame) finds it hidden, not home
  {
    const H = await park({ seed: 2 }), { G, step } = H; setRung(G, OLD(1));
    const R = { started: !!(await start(H)) };
    if (R.started) {
      const g = P(G), b = g.hiders.find((x) => !x.found && x.place).a, rz = G.world.bounds.rz;
      b.data.ouch = 'bump'; b.pos.set(0, 0, -(rz + 6)); step(0.1);
      const from = b.pos.clone();
      G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
      let k = 0; for (; k < 60 * 14 && G.parkGame; k++) { step(1 / 60); if (!R.walking && (g.walking ?? []).includes(b)) { R.walking = true; R.cap = +(g.walkCap ?? 0).toFixed(2); } }
      R.let = +(k / 60).toFixed(2); R.slow = !!b.data.ouch; R.dist = +from.distanceTo(b.pos).toFixed(2);
      R.atLine = +(b.inside?.() ?? b.pos).distanceTo(b.pos).toFixed(2); R.still = !b.target;
    }
    check('hide and seek: the ✕ with a baby with a boo-boo hidden far out: the walk-in waits for its slower walk; it gets to its line before the game lets go (#210\'s second review)',
      R.started && R.walking && R.slow && R.dist > 3 && R.atLine <= 0.15 && R.still, R);
  }
  {
    const H = await park({ seed: 3 }), { G } = H; setRung(G, OLD(1));
    const R = { started: !!(await start(H)) };
    if (R.started) {
      const g = P(G), h = g.hiders.find((x) => !x.found && x.place);
      h.place = null; h.spot = null; h.peek = null; // (as _recheck gives it up; the same frame or the next places it again)
      g.leave(false, 'x');
      R.cameOut = !!h.cameOut; R.found = !!h.found;
    }
    check('hide and seek: the ✕ in the frame where a hider\'s place was given up and not yet chosen again: it counts as hidden (comes out from where it is), not as already home (#210\'s second review)',
      R.started && R.cameOut && R.found, R);
  }
  // the ✕ in the second a found one says "boo!" at its cover, and while one runs home: neither is the row (a review of
  // #212: the one at its cover was taken for the row and let go with no room looked for; the one running home ran on)
  {
    const R = [];
    for (const [seed, wait] of [[1, 0.4], [2, 0.4], [1, 1.6], [2, 1.6]]) {
      const H = await park({ seed }), { G, step } = H; setRung(G, OLD(1));
      const r = { seed, wait, started: !!(await start(H)) };
      if (r.started) {
        const g = P(G), h = g.hiders.find((x) => !x.found && x.place), row = g.hiders.filter((x) => x !== h);
        g._found(h); step(wait); r.walkingHome = !!h.a.target; r.left = !!h.left;
        g.leave(false, 'x');
        r.cameOut = !!h.cameOut; r.stopped = !h.a.target;
        let k = 0; for (; k < 60 * 14 && G.parkGame; k++) step(1 / 60);
        r.done = !G.parkGame; r.others = row.filter((x) => x.cameOut).length === row.filter((x) => !x.found || x.hid).length;
      }
      R.push(r);
    }
    check('hide and seek: the ✕ during a found one\'s "boo!" at its cover, or while it runs home: it comes in from where it is like one that came out (not the row), stops running home, and the game lets everybody go',
      R.every((r) => r.started && r.cameOut && r.stopped && r.done) && R.some((r) => !r.left) && R.some((r) => r.left && r.walkingHome), R);
  }
}

// ------------------------------------------------------------------- 11. a whole hand on the park (#183)
// Five fingers landing together (on every hider still hidden, then on the grass): the first finger may find one, the
// others find nobody and are no wrong spot (before, each finger was a tap and found its hider). Half a second later one
// finger finds again.
if (ON(11)) {
  const rows = [];
  for (const seed of [1, 2, 3]) {
    const H = await park({ seed }), { G, step } = H;
    setRung(G, OLD(1));
    if (!(await start(H))) { rows.push({ seed, failed: true }); continue; }
    const g = P(G), open = g.hiders.filter((x) => !x.found), pts = open.map((h) => tapPoint(H, h)).filter(Boolean);
    const f0 = g.found, w0 = g.wrong, n0 = g.sig.taps.length;
    [...pts, [20, 700], [40, 690]].slice(0, 5).forEach(([x, y], k) => H.ev('pointerdown', x, y, 21 + k));
    [...pts, [20, 700], [40, 690]].slice(0, 5).forEach(([x, y], k) => H.ev('pointerup', x, y, 21 + k));
    const r = { seed, aimed: pts.length, palm: g.found - f0, wrong: g.wrong - w0, taps: g.sig.taps.length - n0 }; // (a palm's fingers are no taps for the random-tapping signs either: the review of #190)
    step(0.6);
    const h = g.hiders.find((x) => !x.found && tapPoint(H, x));
    r.after = h ? (tapHider(H, h), h.found) : null;
    r.ok = r.aimed >= 2 && r.palm <= 1 && r.wrong === 0 && r.taps <= 1 && r.after === true;
    rows.push(r);
  }
  check('hide and seek: a whole hand on the park (five fingers together, on every hider still hidden): the first finger may find one, the others nobody, no wrong spot and no tap for the signs; a finger half a second later finds again',
    rows.every((r) => r.ok), rows);
}

// ------------------------------------------------------------------- 12. the long peek with a wave (#183)
// The ladder's fourth step (a longer peek with a wave, an arm or a nod up) was never checked against the ✕ (the browser
// step plays the short peek). Every hider plays it, every frame: no corner of its box under the ✕, as css/style.css places
// it at that size (no layout in node), on two phones and a tablet, four grown-ups. On the test parks nobody hides near
// the real ✕, so three parks play with one three times its size (the game's own rule and this check alike); with every ✕
// check of the placing and the peek taken out (one mutant of all three: one alone changes nothing, the others still hold)
// this fails.
if (ON(12)) {
  const rows = [];
  const cssX = (w, h) => { const vm = Math.min(w, h) / 100, cl = (a, v, b) => Math.min(b, Math.max(a, v)), phone = h <= 500 || w <= 500, xb = phone ? cl(50, 10 * vm, 64) : cl(64, 10 * vm, 80), pad = cl(8, 2 * vm, 18);
    return { x0: ((w - pad - xb - 24) / w) * 2 - 1, y0: 1 - ((pad + xb + 24) / h) * 2 }; };
  for (const [seed, w, h, big] of [[2, 667, 375], [3, 844, 390], [1, 1024, 768], [1, 1024, 768, true], [2, 844, 390, true], [3, 1024, 768, true]]) {
    const H = await park({ seed, four: true, w, h }), { G, step } = H;
    setRung(G, OLD(2));
    // (big: a ✕ three times its size, for the game and this check alike: on the test parks nobody hides near the real one,
    // so a peek that reached under it would never show; this one they must hide and peek around)
    const xbig = big && { left: w * 0.62, right: w, top: 0, bottom: h * 0.42, width: w * 0.38, height: h * 0.42 };
    if (big) { const b = G.hud.xBtn; b.getBoundingClientRect = () => ({ ...xbig, x: xbig.left, y: 0 }); G.hud.root.getBoundingClientRect = () => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 }); }
    if (!(await start(H))) { rows.push({ seed, w, failed: true }); continue; }
    const g = P(G), xr = big ? { x0: ((xbig.left - 24) / w) * 2 - 1, y0: 1 - ((xbig.bottom + 24) / h) * 2 } : cssX(w, h), C = G.camera, open = g.hiders.filter((x) => !x.found);
    const r = { seed, w, big: !!big, hiders: open.map((x) => ({ id: x.a.data.id, sp: x.a.data.sp, n: 0, under: 0 })) };
    open.forEach((x) => { x.a.peekTop = x.peek?.top ?? null; x.lift = 2.5; x.wag = 2.5; x.a.play('peekwave', true); }); // (its tail up just before, as after a giggle or a warmer: it comes down for the peek, #210)
    for (let k = 0; k < 60 * 4; k++) {
      step(1 / 60);
      open.forEach((x, i) => {
        if (x.a.emoteName !== 'peekwave' || !x.a.emote) return;
        const o = r.hiders[i]; o.n++; o.lift = Math.max(o.lift ?? 0, x.a.model.pose.tailLift ?? 0);
        const bb = freshBox(x.a.model.group); o.top = Math.max(o.top ?? 0, bb.max.y); o.room = g._peekRoom(x) ?? 0; // (how high it came, and the room the helper's walk keeps free above it: _blocks, #210)
        const vs = []; for (let j = 0; j < 8; j++) { const v = new THREE.Vector3(j & 1 ? bb.max.x : bb.min.x, j & 2 ? bb.max.y : bb.min.y, j & 4 ? bb.max.z : bb.min.z).project(C); o.x1 = Math.max(o.x1 ?? -9, +v.x.toFixed(2)); o.y1 = Math.max(o.y1 ?? -9, +v.y.toFixed(2)); vs.push(v); } if (outlineUnder(vs, xr)) o.under++;
      });
    }
    for (const o of r.hiders) { o.top = +(o.top ?? 0).toFixed(2); o.room = +o.room.toFixed(2); }
    r.ok = r.hiders.length >= 3 && r.hiders.every((o) => o.n > 30 && o.under === 0 && o.lift === 0 && o.top <= o.room && o.room <= o.top * 1.15); r.xr = xr; // (the room kept free above it: what it reached, not much more; 1.03–1.07 of it)
    rows.push(r);
  }
  check('hide and seek: the long peek with a wave (the ladder\'s fourth step), every frame of it, on two phones and a tablet with four grown-ups: no hider reaches under the ✕ (as css/style.css places it; and one three times its size), and a tail raised just before comes down for it (the peek is measured with it down, #210); it never comes higher than the room kept free above it (_blocks: what _peekFit measured, #210)',
    rows.every((r) => r.ok), { bad: rows.filter((r) => !r.ok), rooms: rows.flatMap((r) => r.hiders.map((o) => [o.top, o.room])) });
}

// ------------------------------------------------------------------ 13. the ✕ while they count: nobody walks
// (the walk-in looks for room only for one that must walk in: with the step along the fence for everybody, the row at
// the front, inside the fence and closer than the personal-space circles, counted as crowded and two of three walked
// 0.4–1.6 m aside before the game let them go: the review of the fourth review)
if (ON(13)) {
  const rows = [];
  // (also on upright screens with four grown-ups: the row is wide there, its outer two near the fence: #210's review)
  for (const [seed, four, w, h] of [[1], [2], [3], [5], [1, true, 390, 844], [2, true, 600, 960], [3, true, 390, 844], [5, true, 600, 960]]) {
    const H = await park({ seed, four, w, h }), { G, step } = H;
    setRung(G, OLD(1));
    const a0 = here(G)[0];
    G.openTable(a0, 'park');
    if (!(await H.untilAsync(() => G.table.state?.all?.includes('hide') && G.table.state.phase === 'menu', 20))) { rows.push({ seed, failed: 'menu' }); continue; }
    G.table.palmUntil = 0; G.table.start('hide');
    let g = null;
    for (let i = 0; i < 60 * 40; i++) { step(1 / 60); g = P(G); if (g?.phase === 'count') break; }
    if (g?.phase !== 'count') { rows.push({ seed, failed: 'count', phase: g?.phase }); continue; }
    const hs = [...g.touched], at = hs.map((a) => a.pos.clone());
    G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); G.hud.xBtn.dispatchEvent(new H.win.PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    const t0 = G.time; let rel = null, walked = false;
    for (let k = 0; k < 60 * 6 && rel == null; k++) { step(1 / 60); if (g.walking?.length) walked = true; if (!G.parkGame) rel = +(G.time - t0).toFixed(2); }
    rows.push({ seed, w, four: !!four, rel, walked, moved: hs.map((a, i) => +a.pos.distanceTo(at[i]).toFixed(2)) });
  }
  check('hide and seek: the ✕ while they still count (all inside the fence, in the row at the front; also four grown-ups on upright screens): nobody walks aside, the game lets them go as its walk-in starts (under 2.5 s), and nobody moved more than 0.3 m',
    rows.every((r) => !r.failed && r.rel != null && r.rel < 2.5 && !r.walked && r.moved.every((m) => m <= 0.3)), rows);
}

// --------------------------------------------------------------------------------------------- 14. the longer ladder (#189)
// Every rung played to its end by a child who finds every hider a second after the light: three rounds, the party, a
// star he would earn (res.star), his level not down; each round as the rung says: the share showing (its warm-up round a
// rung easier), its props (3 to 6, up to 8 from rung 4); the spots a rung wants (10, 12 from rung 4, 14 from 9: the
// place's real ones, then props), as the place has room: the picture has room for about nine across, one placing finds 3
// to 6 props, so from rung 4 the best of a few placings is kept (about one spot more a round), props further back only
// then, and at the top the scenery behind counts too; the hint ladder's start
// (6 s at the floor, 8 + 3 s a rung up to rung 6, 10 s later from 7, 45 s at the top).
// A save from before the shared rule (its own level 3, the first ladder's) starts on rung 5; a new player on rung 0; a
// first-ladder record (no version) of rung 3 opens on rung 5.
if (ON(14)) {
  const { RUNGS } = await import('../../src/scenes/games/hide-spots.js');
  const rows = [];
  const H = await park({ seed: 2 }), { G, step } = H;
  for (let r = 0; r < RUNGS.length; r++) {
    setRung(G, r); G.save.games.hide = { level: null, rounds: 3 }; // (not his first game: no lesson)
    const seen = [];
    await start(H, null, null);
    const row = { r, rounds: [] };
    for (let k = 1; k <= 3; k++) {
      if (!H.until(() => P(G)?.round === k && P(G).phase === 'seek', 40)) { row.missing = `round ${k}`; break; }
      const g = P(G), R = RUNGS[g.rungNow], props = g.props.length, real = g.spots.length - props;
      const fs = g.hiders.map((h) => h.place?.f).filter((f) => f != null);
      row.rounds.push({ rungNow: g.rungNow, show: g.show, f: fs.reduce((a, b) => a + b, 0) / Math.max(1, fs.length), spots: g.spots.length, props, real, want: R.spots, max: R.props,
        ok: g.rungNow === (k === 1 ? Math.max(0, r - 1) : r) && g.show === R.show && props >= 3 && props <= R.props });
      step(1); findAll(H);
    }
    H.until(() => G.mode === 'play' && !G.parkGame, 40);
    const sig = G.table.lastSig, rec = lvRec(G);
    rows.push({ ...row, ok: !row.missing && row.rounds.length === 3 && row.rounds.every((x) => x.ok) && sig?.done && sig.err === 0 && !sig.random && sig.star && rec.lv >= r - 1e-9, star: sig?.star, err: sig?.err, lv: +rec.lv.toFixed(2) });
    seen.length = 0;
  }
  // the spots each rung's round would get in this place, as it stands at the light (the camera on the park's view)
  const { gatherSpots } = await import('../../src/scenes/games/hide-spots.js');
  setRung(G, 1); G.save.games.hide = { level: null, rounds: 3 };
  await start(H); H.until(() => P(G)?.phase === 'seek', 40);
  const B = G.world.bounds, room = RUNGS.map((R, r) => { // (20 rounds' spots each)
    let z = 7 + r; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647), q = [];
    for (let k = 0; k < 20; k++) { const { real, props } = gatherSpots(G, rnd, R); q.push({ real: real.length, props: props.length, deep: props.filter((s) => s.pos.z < -(B.rz + 3.4)).length, far: real.filter((s) => s.pos.z < -(B.rz + 4.5)).length }); }
    const avg = (f) => +(q.reduce((a, x) => a + f(x), 0) / q.length).toFixed(2);
    return { r, real: avg((x) => x.real), props: avg((x) => x.props), front: avg((x) => x.props - x.deep), n: avg((x) => x.real + x.props), most: Math.max(...q.map((x) => x.props)), fewest: Math.min(...q.map((x) => x.props)), deep: avg((x) => x.deep), far: avg((x) => x.far) }; });
  P(G)?.leave?.(); H.until(() => G.mode === 'play', 20);
  const lo = room.slice(0, 4), hi = room.slice(4), mean = (a, k = 'n') => a.reduce((s, x) => s + x[k], 0) / a.length;
  const roomOk = room.every((x) => x.most <= RUNGS[x.r].props && x.fewest >= 3 && (x.r >= 4 || x.deep === 0) && (RUNGS[x.r].back || x.far === 0)) && mean(hi) >= mean(lo) + 0.7 && mean(hi, 'front') >= mean(lo, 'front') - 0.4;
  // the back of the place (the top rung): a park with scenery behind the fence (the 'everything' scenario's valley, seed
  // 3: a bush 4.5–7 m behind it) offers it as a spot only at the top; below, as before, nothing that far back
  const HB = await makeGame({ scenario: 'everything', seed: 3, w: 1024, h: 768, params: 'try=games&calm=weather,games&still=0', edit: (sv) => { sv.area = 'valley'; for (const d of sv.dinos) d.area = 'valley'; sv.dinos = sv.dinos.slice(0, 3); } });
  { const GB = HB.G; GB._checkMeter = () => {}; GB.wishes.off = true; for (const x of [...GB.wishes.list]) GB.wishes._end(x, false, true); if (GB.together) GB.together.off = true; if (GB.learning) GB.learning.nextAt = 1e9; HB.settle(); HB.step(0.5); }
  setRung(HB.G, 1); HB.G.save.games.hide = { level: null, rounds: 3 };
  await start(HB); HB.until(() => P(HB.G)?.phase === 'seek', 40);
  const BB = HB.G.world.bounds, far = RUNGS.map((R) => gatherSpots(HB.G, Math.random, R).real.filter((q) => q.pos.z < -(BB.rz + 4.5)).length);
  P(HB.G)?.leave?.(); HB.until(() => HB.G.mode === 'play', 20);
  // T and E a hider: each old rung where it went as hard as before (10 + 4 r s, 2 + r/2), the new floor no stricter, never easier up the ladder
  const { T_HIDER, E_HIDER } = await import('../../src/scenes/games/hide.js');
  const te = RUNGS.map((_, r) => [T_HIDER(r), E_HIDER(r)]);
  const teOk = [0, 1, 2, 3, 4].every((k) => T_HIDER(OLD(k)) === 10 + 4 * k && E_HIDER(OLD(k)) === 2 + k / 2) && T_HIDER(0) >= 10 && E_HIDER(0) >= 2
    && te.every(([t, e], r) => r === 0 || (t >= te[r - 1][0] && e >= te[r - 1][1])) && te.every(([t, e], r) => r < 2 || t > te[r - 1][0]);
  // the hint ladder's start by rung: its first step, timed from the round's start (nothing found), at rungs 0, 6, 7, 11
  // (one park, a game after another, as part 4 plays them; until #226 a park each)
  const hints = [];
  const H2 = await park({ seed: 3 }), G2 = H2.G;
  for (const r of [0, 6, 7, 11]) {
    H2.until(() => G2.actors.every((a) => inFence(G2, a.pos, 0.3)), 20); H2.step(6);
    setRung(G2, r); G2.save.games.hide = { level: null, rounds: 3 };
    await start(H2);
    H2.until(() => P(G2)?.phase === 'seek', 40);
    const g = P(G2); g.round = 2; g.rungNow = r; // (as in a round after the warm-up: the rung itself)
    H2.until(() => g.ladder.length >= 1 || G2.mode !== 'hide', 80);
    hints.push({ r, at: g.ladder[0]?.t, want: { 0: 6, 6: 20, 7: 30, 11: 45 }[r] });
    g.leave?.(); H2.until(() => G2.mode === 'play', 20);
  }
  // where he starts: a save of the first ladder's own level, a new player, an unversioned record. His rung is chosen as the
  // game begins (hide.js begin: the record cleaned, then picked), so each game is read and left on its first frame, all in
  // one park (until #226 a park each, every game played to the seek: its hiding measured for nothing)
  const starts = [];
  const H3 = await park({ seed: 4 }), G3 = H3.G;
  for (const [name, games, want] of [['level 3, before the shared rule', { hide: { level: 3, rounds: 4 } }, 5], ['a new player', {}, 0], ['a first-ladder record of 3', { hide: { level: 0, rounds: 4 }, lv: { hide: { lv: 3, sd: 0.8, last: 3, ys: [], n: 5 } } }, 5],
    ['level 0 with games played', { hide: { level: 0, rounds: 3 } }, 1], ['opened once on the first ladder, never played', { hide: { level: 0, rounds: 0 }, lv: { hide: { lv: 0, sd: 0.8, day: null, n: 0, ys: [], last: null } } }, 0]]) {
    G3.save.games = JSON.parse(JSON.stringify(games));
    if (!G3.openTable(here(G3)[0], 'park') || !(await H3.untilAsync(() => G3.table.state?.all?.includes('hide') && G3.table.state.phase === 'menu', 20))) { starts.push({ name, want, failed: `no table (mode ${G3.mode})` }); continue; }
    G3.table.palmUntil = 0; G3.table.start('hide'); H3.step(1 / 60);
    const g = P(G3);
    starts.push({ name, rung: g?.rung, want, v: G3.save.games.lv?.hide?.v, level: G3.save.games.hide?.level, phase: g?.phase });
    g?.leave?.(); H3.until(() => G3.mode === 'play', 20);
  }
  // (the floor shows more than the first ladder's floor did: what the game measured when it put them there, the rounds at rung 0 against those at 1)
  const fAt = (k) => { const q = rows.flatMap((x) => x.rounds).filter((x) => x.rungNow === k); return q.reduce((a, x) => a + x.f, 0) / Math.max(1, q.length); };
  check(`hide and seek: at the floor more of each hider shows than at the first ladder's floor (measured as placed: ${fAt(0).toFixed(2)} at rung 0, ${fAt(1).toFixed(2)} at 1, ${fAt(10).toFixed(2)} at 10)`,
    fAt(0) >= fAt(1) + 0.04 && fAt(10) < fAt(1), [0, 1, 10].map(fAt));
  check(`hide and seek: a child who finds every hider plays every rung to its end, a star earned (${RUNGS.length} rungs); each round shows what the rung says (its warm-up a rung easier), 3 props or more, at most 6, 8 from rung 4 (spots a round: ${rows.slice(0, 12).map((x) => `${x.r}: ${x.rounds.map((q) => q.spots).join('/')}`).join(', ')})`,
    rows.every((x) => x.ok), rows.filter((x) => !x.ok));
  check(`hide and seek: the spots by rung, as this place has room (a round on average: ${room.map((x) => `${x.r}: ${x.n}`).join(', ')}): more from rung 4 (${mean(lo).toFixed(1)} below it, ${mean(hi).toFixed(1)} from it: a few placings, the most props kept, further back only when the front is full: ${mean(lo, 'front').toFixed(1)} and ${mean(hi, 'front').toFixed(1)} props at the front), never more props than the rung allows, none further back below rung 4, the scenery behind only at the top`,
    roomOk, room);
  check(`hide and seek: the back of the place only at the top (scenery further than 4.5 m behind the fence offered as a spot, by rung: ${far.join(' ')})`,
    far.at(-1) >= 1 && far.slice(0, -1).every((n) => n === 0), far);
  check(`hide and seek: T and E a hider keep each old rung where it went as hard as before, the floor no stricter, growing up the ladder (${te.map(([t, e]) => `${t}/${e}`).join(' ')})`, teOk, te);
  check(`hide and seek: the hint ladder starts by rung (${hints.map((x) => `${x.r}: ${x.at} s`).join(', ')}): 6 s at the floor, 20 at rung 6, 10 s later at 7, 45 at the top`,
    hints.every((x) => x.at != null && Math.abs(x.at - x.want) < 0.5), hints);
  check('hide and seek: a save of its own level 3 from before the shared rule starts on rung 5, a new player on rung 0, a first-ladder record of rung 3 opens on rung 5 (the record on this ladder); its own level 0 with games played on rung 1, a game opened once on the first ladder and never played on the new floor',
    starts.every((x) => x.rung === x.want && x.v === 2), starts);
}

// ------------------------------------------------------------------ 15. under the ✕: the box's outline, not one corner
// On a phone with the full-screen button (the ✕'s zone taller), a box near that corner can reach under it with no single
// corner there: its right-most corner low and near, its top-most far and to the left (a peek under the full-screen button:
// the nightly of 31 Dec 2026). Swept round that corner: every such pose is covered for the game (where it puts a hider),
// and the peek's own check (_peekUnderX, every swing of the peek it samples) says under exactly when one of the boxes it
// measured reaches there. A park of its own, the last part (a park makes the page's globals its own).
if (ON(15)) {
  const H = await park({ seed: 1 + BASE, w: 844, h: 390 }), { G } = H;
  const ok = !!(await start(H)), g = P(G), V3 = G.camera.position.constructor;
  G.hud.fullBtn.hidden = false;
  const xp = M.xRect(G), C = G.camera, t = Math.tan(THREE.MathUtils.degToRad(C.fov / 2)), a = g?.hiders[0]?.a;
  const box = () => { a.model.group.updateMatrixWorld(true); const bb = freshBox(a.model.group), vs = [];
    for (let i = 0; i < 8; i++) vs.push(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(C));
    return vs; };
  const corner = (vs) => vs.some((v) => v.z < 1 && v.x > xp.x0 && v.y > xp.y0);
  const S = { outline: 0, noCorner: 0, missed: [] }, K = { calls: 0, under: 0, noCorner: 0, wrong: [] };
  const sf = THREE.Box3.prototype.setFromObject;
  if (ok && a && xp) {
    const keep = a.pos.clone(), hd = a.heading, hop = a.hopY;
    for (const d of [6, 9, 12, 16, 22]) for (const sx of [0.55, 0.7, 0.85, 1]) for (const k of [0, 2, 4, 6]) for (let up = 0; up < 24; up += 0.5) {
      const q = C.localToWorld(new V3(t * C.aspect * sx * d, 0, -d)); q.y = 0;
      a.pos.copy(q); a.heading = (k / 8) * Math.PI * 2; a.hopY = up; a._place();
      const vs = box();
      if (outlineUnder(vs, xp)) { S.outline++; if (!corner(vs)) { S.noCorner++; if (!M.covered(G, a)) S.missed.push({ d, sx, k, up }); } }
      if (up % 2 || k % 4) continue; // (the peek's check: a coarser grid, it samples 16 poses a call)
      for (const top of [0.45, 0]) {
        const seen = [];
        THREE.Box3.prototype.setFromObject = function (o, p) { const r = sf.call(this, o, p); if (o === a.model.group) seen.push(r.clone()); return r; };
        let said; try { said = g._peekUnderX(a, top); } finally { THREE.Box3.prototype.setFromObject = sf; }
        const proj = seen.map((bb) => { const v = []; for (let i = 0; i < 8; i++) v.push(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(C)); return v; });
        const want = proj.some((v) => outlineUnder(v, xp));
        K.calls++; if (want) K.under++; if (want && !proj.some(corner)) K.noCorner++;
        if (said !== want) K.wrong.push({ d, sx, k, up, top, said, want });
      }
    }
    a.pos.copy(keep); a.heading = hd; a.hopY = hop; a._place();
  }
  const nS = S.missed.length, nK = K.wrong.length; S.missed = S.missed.slice(0, 4); K.wrong = K.wrong.slice(0, 4);
  check('hide and seek: under the ✕ is the box\'s outline on the screen, not one corner: swept round that corner on a phone with the full-screen button, every pose that reaches it with no single corner there is covered where a hider is put, and the peek\'s own check says under exactly when a box it measured reaches there',
    ok && !!xp && S.noCorner > 0 && nS === 0 && K.calls > 50 && K.noCorner > 0 && nK === 0, { ok, S: { ...S, nMissed: nS }, K: { ...K, nWrong: nK } });
}

// ------------------------------------------------------------------ 16. the rainbow is cover
// The owner's play test of 31 Dec 2026: on the easiest rung a dinosaur lay behind a bush beyond the back fence with the
// rainbow decoration in front of it, all but hidden, while the game measured a third of it showing: its bands (0.9
// opaque, nearly 7 m wide) counted as glass (hide-spots.js seeThrough). Two parks where that happened (the rung-0 rounds
// put a Stegosaurus there that showed 3 and 6 px with the bands drawn): every hider shows its rung's share with the
// bands made fully solid, as the eye sees them. And the weather's own rainbow, which stands there for 14 s after a
// shower, does not come out while hide and seek is on (it does once the game is over).
if (ON(16)) {
  const rows = [];
  for (const seed of [5, 6]) {
    const H = await park({ seed: seed + BASE, scenario: 'everything' }), { G } = H;
    G.decor.add('rainbow');
    setRung(G, 0);
    let outBefore = null; // (one weather rainbow out as the game begins: it goes)
    if (seed === 5) { const own = G.decor.list.find((d) => d.id === 'rainbow'); G.decor.list.splice(G.decor.list.indexOf(own), 1); G.weather._sunshine(); G.decor.list.push(own); outBefore = !!G.weather.rainbow; }
    const ok = !!(await start(H)), g = P(G), bands = [];
    for (const d of G.decor.list) if (d.id === 'rainbow') d.obj.traverse((o) => { if (o.isMesh && o.material.transparent) bands.push(o.material); }); // (its six bands; its clouds are solid)
    const r = { seed, ok, bands: bands.length, hiders: [], outBefore, goneAtStart: outBefore ? !G.weather.rainbow : null };
    for (const h of g?.hiders ?? []) {
      for (const m of bands) m.transparent = false; // (drawn as the eye sees it: not something to see through)
      const m = M.measure(G, h.a.model.group);
      for (const b of bands) b.transparent = true;
      r.hiders.push({ id: h.a.data.id, spot: h.spot?.kind, z: +h.a.pos.z.toFixed(1), f: +(m.vis / Math.max(1, m.total)).toFixed(2), px: m.vis });
    }
    // (the decoration put away first: with one standing, the weather only makes it sparkle)
    G.decor.list.filter((d) => d.id === 'rainbow').forEach((d) => G.decor._goHome(d));
    const own = G.decor.list.some((d) => d.id === 'rainbow');
    let duringGame = 'no game';
    if (g) { G.weather._sunshine(); duringGame = !!G.weather.rainbow; }
    g?.leave(true); H.step(0.5);
    G.weather._sunshine(); r.weather = { own, duringGame, after: !!G.weather.rainbow, parkGame: !!G.parkGame };
    rows.push(r);
  }
  // (and no decoration has a big part that looks solid to the eye yet counts as glass: drawn with depth, between 0.4
  // opaque and the rule's line; a new one like the rainbow would hide hiders again. The snowglobe's dome, 0.16 and
  // without depth, is glass; the lighthouse's beam adds light)
  const { makeDecor, DECOR_IDS } = await import('../../src/world/decor.js'), { SOLID, seeThrough } = await import('../../src/scenes/games/hide-spots.js');
  const glassy = [], sz = new THREE.Vector3();
  for (const id of DECOR_IDS) makeDecor(id).traverse((o) => {
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!seeThrough(m) || m.depthWrite === false || m.blending === THREE.AdditiveBlending || (m.opacity ?? 1) < 0.4) return;
    new THREE.Box3().setFromObject(o).getSize(sz);
    if (Math.max(sz.x, sz.y, sz.z) > 0.5) glassy.push({ id, opacity: m.opacity, size: +Math.max(sz.x, sz.y, sz.z).toFixed(2) });
  });
  rows.push({ glassy, SOLID });
  const least = 0.6 * RUNGS_[0].show;
  check(`hide and seek: the rainbow decoration is cover, not glass: on the easiest rung, with its bands drawn as the eye sees them, every hider still shows at least ${least.toFixed(2)} of itself (owner's play test, 31 Dec 2026); no weather rainbow comes out while the game is on (one does after) and one that is out goes when it begins; no decoration has a big part that looks solid yet counts as glass`,
    rows.length === 3 && rows.slice(0, 2).every((r) => r.ok && r.bands === 6 && r.hiders.length >= 3 && r.hiders.every((h) => h.f >= least) && r.weather.own === false && r.weather.duringGame === false && r.weather.after === true)
      && rows[0].outBefore === true && rows[0].goneAtStart === true && rows[2].glassy.length === 0, rows);
}
