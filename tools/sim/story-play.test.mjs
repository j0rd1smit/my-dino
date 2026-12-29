// The story's long play in node (#184 wave 2, job J3): ball play, squabbles, a rain shower and the wash, the garden,
// the album and the grown-ups' panel (tools/smoke.mjs lines 833–1023 and 1046). The saves the story loads after them
// (an old park, a growing-up show cut off, learned tricks) are tools/sim/story-play-saves.test.mjs. Each group opens its
// own game in the state it needs (dev/scenarios.json "play-together": a grown-up T. rex, a Triceratops kid and a
// Stegosaurus baby), not by playing the story up to it. Each check line covers every seed (SEEDS=10 for ten; V=1 prints
// what each saw); a group that throws fails, and so does a check a seed never reached.
//
// What stays in the browser (tools/smoke.mjs): the cloud band's rectangle across the top of the screen (918), the QR
// code's pixels on a real canvas (1015; the quick smoke also opens the panel with it), version.json from the server
// (1017), and a real click on the watering can where it is drawn, after its pop-in (974). Weaker here than in the browser:
// the ball picture's drag out of the pocket has no layout (what lies under the finger is the canvas: the real finger on a
// pocket picture is tools/smoke-touch.mjs's), and a touch on a page element is dispatched on the element itself.
import { makeGame, hushConsole, seeds, tap, tapEl, r2 } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const { dinoText } = await import('../../src/engine/i18n.js');
const SV = await import('../../src/engine/save.js');
const { makePuddle } = await import('../../src/world/decor.js');

const results = new Map(); // check name → [{ seed, ok, info }]
let seed = 0;
const note = (name, ok, info) => { if (!results.has(name)) results.set(name, []); results.get(name).push({ seed, ok: !!ok, info }); };
const by = (G, sp) => G.actors.find((a) => a.data.sp === sp);
/** One group of checks on this seed's own game; an error in it is a failure of its own (and the rest still run). */
async function group(fn) { try { await fn(); } catch (e) { note(`${fn.name}: ran without an error`, false, { err: String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ') }); } }
const f2 = (v) => v && [r2(v.x), r2(v.z)];

/** A screen point on `a` that the game's own picking gives to `a` (aim and touch in the same step), or null. */
function spotOn(H, a) {
  const { G } = H, V = a.pos.constructor;
  const pts = [a.centre(new V()), ...a.model.hitSpheres().map((s) => new V(s.x, s.y, s.z))];
  for (const q of pts) {
    const [x0, y0] = H.xy(q);
    for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, 12]]) if (G._pickActor(G._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy];
  }
  return null;
}
/** A real tap on dinosaur a (aimed and touched in the same step). Returns whether a spot on it was found. */
function tapActor(H, a, id = 61) { const p = spotOn(H, a); if (!p) return false; tap(H, p[0], p[1], id); return true; }

/** Everybody idle, standing about, nobody frozen; the game's own wishes, games and moments held (harness quiet). */
function calm(H) { H.quiet(); for (const a of H.G.actors) { a.frozen = false; a.cool.fav = 1e9; } H.G.garden.dryT = 1e9; }

/**
 * Every picture the game's icons give is marked with what it shows (`__key`, e.g. "item:sponge"). In node a picture
 * drawn from a 3-D model never renders, so it is not kept and each ask draws a new one: the browser's "the bubble's
 * picture is the sponge's" (the same object) is asked by what it shows.
 */
function tagIcons(G) {
  const I = G.icons, c0 = I._cached;
  I._cached = function (key, make, look) { const pic = c0.call(this, key, make, look); if (pic && typeof pic === 'object') pic.__key = key; return pic; };
}

/**
 * The story's park: "play-together", quiet. No shower comes by itself (the browser's ?calm=weather, which the harness
 * does not apply: a test's own start('test') always comes) and no flower wilts by itself.
 */
async function park(opts = {}) {
  const H = await makeGame({ scenario: 'play-together', seed, ...opts });
  const W = H.G.weather, start = W.start.bind(W);
  W.start = (why) => (why === 'test' ? start(why) : false);
  tagIcons(H.G);
  calm(H);
  return H;
}
/**
 * Is this puddle the one of that place (its colours, not only its label)? Its vertex colours against a puddle made for
 * the place: node has no pixels, but a puddle is coloured in its vertices.
 */
function looksLike(obj, theme) {
  const cols = (o) => { const out = []; o.traverse((c) => { const C = c.geometry?.attributes?.color; if (C) out.push(C.array); }); return out; };
  const a = cols(obj), b = cols(makePuddle(theme));
  return a.length > 0 && a.length === b.length && a.every((x, i) => x.length === b[i].length && x.every((v, k) => Math.abs(v - b[i][k]) < 1e-6));
}
/** How many raindrops are on the screen now, and in each quarter of it (the camera's own projection: game maths). */
function rainOn(G) {
  const W = G.weather, p = W.rain.geometry.attributes.position, v = new (G.camera.position.constructor)(), q = [0, 0, 0, 0];
  G.camera.updateMatrixWorld();
  let on = 0;
  for (let i = 0; i < W.n; i++) { v.fromBufferAttribute(p, i).project(G.camera); if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1) { on++; q[(v.x > 0 ? 1 : 0) + (v.y > 0 ? 2 : 0)]++; } }
  return { on, n: W.n, q };
}

/**
 * A picture of a pocket dragged out over the park, as a finger does it: down on the picture, six moves up the screen,
 * let go. Node has no layout: what lies under the finger is the canvas (the park) once it has left the picture
 * (document.elementFromPoint, which the pocket asks; where the picture and the park are drawn is the browser's).
 */
function dragOut(H, btn, steps = [[5, -40]], n = 6, id = 62) {
  const W = H.win, D = W.document, efp = D.elementFromPoint;
  const px = 500, py = 700;
  D.elementFromPoint = (x, y) => (x === px && y === py ? btn : H.G.canvas);
  const o = (x, y, b) => ({ bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: b });
  try {
    btn.dispatchEvent(new W.PointerEvent('pointerdown', o(px, py, 1)));
    let x = px, y = py;
    for (let i = 1; i <= n; i++) { H.clock.t += 16; const [dx, dy] = steps[(i - 1) % steps.length]; x += dx; y += dy; btn.dispatchEvent(new W.PointerEvent('pointermove', o(x, y, 1))); }
    H.clock.t += 16;
    btn.dispatchEvent(new W.PointerEvent('pointerup', o(x, y, 0)));
  } finally { D.elementFromPoint = efp; }
}

// ---------------------------------------------------------------------------------------------------------- ball play
// (smoke.mjs 833–858) the ball picture dragged out of the close-up's play row is a throw into the park; after the
// chase the dinosaur plays on with it by itself, or with a friend
async function ballPlay() {
  const H = await park(), { G, until } = H, rex = by(G, 'trex');
  G.ballChoice = { moves: ['kick', 'nose', 'pounce', 'juggle'], end: 'leave', cap: 90 };
  G.openVisit(rex);
  until(() => G.mode === 'visit' && G.visit.actor === rex, 10);
  G.hud.openPocket('play');
  const btn = G.hud.tray.querySelector('.item.play[data-id=catch]');
  if (btn) dragOut(H, btn);
  const thrown = { btn: !!btn, mode: G.mode, claimed: G.items.balls[0]?.claimedBy === rex, st: rex.state };
  note('ball play: the ball picture dragged out of the close-up throws the ball into the park, and it runs after it (smoke 847)',
    thrown.btn && thrown.mode === 'play' && thrown.claimed && thrown.st === 'fetchball', thrown);
  // (the ball out of the park is measured only while it is free: bounced on a nose it goes where the head is, #95)
  let out = 0, log = null, total = 0;
  const watch = () => { const B = G.items.balls[0]; if (B && !B.puppet) out = Math.max(out, (B.pos.x / G.world.bounds.rx) ** 2 + (B.pos.z / G.world.bounds.rz) ** 2); if (rex.bp) { log = rex.bp.log; total = rex.bp.total; } };
  const played = until(() => (watch(), rex.state === 'ballplay'), 30) && until(() => (watch(), rex.state !== 'ballplay'), 120);
  const B = G.items.balls[0];
  const solo = { played, moves: log, total: r2(total), out: r2(out), st: rex.state, claimed: !!B?.claimedBy };
  note('…it plays on by itself: a kick, a nose push, a pounce and the ball bounced on its nose, then it leaves the ball and trots off (smoke 853)',
    played && ['kick', 'nose', 'pounce', 'juggled', 'end'].every((m) => log?.includes(m)) && B && !B.claimedBy && rex.state !== 'carry' && out < 1.05, solo);

  // a friend comes to play (the friend is kept near and free while the ball is fetched: a friend is only called from 9 m;
  // the baby stands still at the back, so the friend is the kid, as the story's second dinosaur was)
  const lay = (G.items.balls[0]?.pos ?? rex.pos).clone().setY(0); // (where the ball was left lying)
  calm(H); const tri = by(G, 'triceratops'), steg = by(G, 'stegosaurus');
  steg.frozen = true; steg.pos.set(G.world.bounds.rx * 0.85, 0, -G.world.bounds.rz * 0.85);
  G.ballChoice = { moves: ['friend'], end: 'bring', passes: 2 };
  const mate = [];
  const keep = () => {
    const s = tri.state; if (mate.at(-1) !== s) mate.push(s);
    if (rex.state === 'fetchball' && s !== 'ballmate') {
      const b = G.items.balls[0];
      if (tri.emote) { tri.emote.end?.(tri); tri.emote = null; tri.emoteQueue.length = 0; }
      if (b && tri.distTo(b.pos) > 6) { tri.stop(); tri.pos.set(b.pos.x + (b.pos.x > 0 ? -3 : 3), 0, b.pos.z); G.world.clamp(tri.pos, 1); tri.setState('idle'); tri.idleFor = 30; }
    }
  };
  G.items.spawnBall(lay); G.items.balls[0].pos.y = G.items.balls[0].radius;
  G.items.throwBall(0, -1, 5, 3, rex);
  const carried = until(() => (keep(), rex.state === 'carry'), 120);
  const friend = { carried, mate, st: rex.state, tri: tri.state };
  note('…or a friend comes to play: they kick it to each other, then it brings the ball back (smoke 857)',
    carried && mate.includes('ballmate') && tri.state !== 'ballmate' && rex.state === 'carry', friend);
  G.ballChoice = null;
}

// ---------------------------------------------------------------------------------------------------------- squabbles
// (smoke.mjs 860–902) two dinosaurs squabble: storm clouds, then a touch from the child makes them friends again; a
// squabble about a snack, and a second snack as the clever way out
/** The two close together in the open middle, facing each other (by a fence a big one first turns round). */
function tiffPlace(a, b) { a.pos.set(-(a.sepR + b.sepR + 1.5) / 2, 0, 0.3); b.pos.set(a.pos.x + a.sepR + b.sepR + 1.5, 0, 0.3); a.facePoint(b.pos); b.facePoint(a.pos); }

async function squabbles() {
  const H = await park(), { G, until } = H;
  const a = by(G, 'trex'), b = by(G, 'triceratops'), steg = by(G, 'stegosaurus');
  steg.frozen = true; steg.pos.set(G.world.bounds.rx * 0.85, 0, -G.world.bounds.rz * 0.85);
  // (no present takes the peace star: the check counts stars)
  tiffPlace(a, b);
  let st0 = G.save.stars;
  const S = G.startSquabble(a, b);
  note('two dinosaurs can squabble (smoke 873)', !!S && a.state === 'tiff' && b.state === 'tiff', { S: !!S, st: [a.state, b.state] });
  const seen = [];
  const cross = until(() => { const s = G.squabble; if (s && seen.at(-1) !== s.phase) seen.push(s.phase); return !s || (['grumble', 'bonk', 'sulk'].includes(s.phase) && G.fx.badges.length > 0); }, 30);
  const ph = G.squabble?.phase ?? null;
  const touched = cross && !!G.squabble && tapActor(H, a);
  const peace = { seen, at: ph, touched, now: G.squabble?.phase ?? null, helper: G.squabble?.helper?.data.sp ?? null };
  note('…a touch makes peace (a real tap on one of them, while the clouds are up) (smoke 881)', touched && peace.now === 'makeup' && G.squabble?.helper === a, peace);
  const over = until(() => !G.squabble, 30);
  const friends = { over, st: [a, b].map((x) => [x.state, !!x.script, !!x.data.ouch]), stars: G.save.stars - st0 };
  note('…and they are friends again, and a star for helping (smoke 883)', over && [a, b].every((x) => !x.script && x.state !== 'tiff' && !x.data.ouch) && G.save.stars > st0, friends);

  // a squabble about something: one snack drops between them; a second snack is the clever way out (a star, both eat)
  until(() => [a, b].every((x) => !x.busy && !x.asleep && !x.script), 20);
  calm(H); steg.frozen = true; G.items.clear();
  tiffPlace(a, b);
  st0 = G.save.stars;
  const about = a.spec.likes[0], snack2 = b.spec.likes[0];
  const S2 = G.startSquabble(a, b, { about });
  note('two dinosaurs can squabble about a snack (smoke 891)', !!S2 && S2.about === about, { about });
  const met = until(() => G.squabble && ['grumble', 'bonk', 'sulk'].includes(G.squabble.phase), 30);
  const f = G.squabble?.food;
  // (nobody takes it: once it has landed nobody's own food finder picks it, the baby's neither, and it is still there a few
  // seconds into the squabble. The story asked only the first one's finder at once, before the snack had landed: a snack
  // that anybody could take passed it)
  const down = !!f && until(() => f.landed || f.gone || !G.squabble, 5);
  const finders = () => G.actors.filter((x) => G.items.findFood(x) === f).map((x) => x.data.sp);
  const took0 = finders(), t0 = G.time;
  until(() => !G.squabble || G.squabble.phase === 'makeup' || G.time > t0 + 3, 4);
  const took1 = finders();
  const untaken = met && down && f.landed && !f.gone && !f.claimedBy && f.contested === G.squabble && !took0.length && !took1.length;
  note('…the snack drops between them and nobody takes it (once it has landed nobody\'s food finder picks it, a few seconds on it is still there) (smoke 893)', untaken,
    { met, food: !!f, landed: f?.landed, gone: f?.gone, claimed: !!f?.claimedBy, contested: f?.contested === G.squabble, took0, took1, phase: G.squabble?.phase ?? null });
  G.give(snack2, b);
  const clever = !!G.squabble && G.squabble.clever === true && G.squabble.phase === 'makeup';
  note('…a second snack settles it at once (smoke 895)', clever, { sq: !!G.squabble, clever: G.squabble?.clever, phase: G.squabble?.phase });
  const ended = until(() => !G.squabble, 30);
  note('…a star for the clever way, and each gets one (smoke 899)', ended && G.save.stars === st0 + 1, { ended, stars: G.save.stars - st0, foods: G.items.foods.filter((x) => !x.gone).map((x) => [x.type, x.forActor && G.actors.indexOf(x.forActor)]) });
  const eaten = until(() => G.items.foods.filter((x) => !x.gone).length === 0, 40);
  note('…and both snacks are eaten (smoke 902)', eaten, { foods: G.items.foods.filter((x) => !x.gone).map((x) => [x.type, x.forActor && G.actors.indexOf(x.forActor), !!x.claimedBy, f2(x.pos)]), act: [a, b].map((x) => [x.data.sp, x.state, r2(x.data.needs.food)]) });
}

// ------------------------------------------------------------------------------------------- a rain shower, the wash
// (smoke.mjs 905–957) a puddle on the lawn, a dinosaur wallows in it and comes out muddy; the sponge in the close-up
// washes it (a star); on a clean one it soaps. (The park opens with washing not come yet: the mud brings it, #72.)
async function rain() {
  const H = await park({ edit: (s) => { s.open.wash = false; } }), { G, until } = H, W = G.weather;
  const started = W.start('test');
  note('a rain shower comes over: the clouds come down and it grows dark (smoke 915)', started && !W.band.hidden && G.world.gloomTarget === 1, { started, band: !W.band.hidden, gloom: G.world.gloomTarget });
  const raining = until(() => W.raining && W.shower.t > 1.5, 30);
  const r = raining ? rainOn(G) : null;
  // (the half of smoke 918 that node can see: the drops on the picture; the cloud band's rectangle across the top is the browser's)
  note('…it rains over the whole picture: over half the drops on the screen, in every quarter of it, and the cloud band on (smoke 918, without the band\'s rectangle)',
    raining && W.rain.visible && r.on > r.n * 0.5 && r.q.every((k) => k > r.on * 0.08) && W.band.classList.contains('on'), r);
  const puddled = until(() => W.puddles.length > 0 && W.puddles[0].pop > 0.85, 90);
  note('…and leaves a puddle on the lawn, in the colours of the place (its place\'s mesh and colours) (smoke 920)', puddled && W.puddles.every((p) => !!p.obj.parent && Number.isFinite(p.pos.x) && p.obj.userData.theme === G.world.themeId && looksLike(p.obj, G.world.themeId) && !looksLike(p.obj, 'snow')),
    { puddled, puddles: W.puddles.map((p) => [p.obj.userData.theme, !!p.obj.parent, looksLike(p.obj, G.world.themeId), f2(p.pos)]), theme: G.world.themeId });
  // (one goes and wallows when it is next at a loose end; here the nearest is sent, as the story's fallback does: the
  // dice of the favourites fixed, the wallow and what it leaves are what is checked)
  let a = null;
  const muddy = until(() => {
    if (G.actors.some((x) => !!x.mud)) return true;
    W.puddles.forEach((x) => { x.age = Math.min(x.age, 20); });
    const p = W.puddles.find((x) => !x.user && x.pop > 0.85);
    if (!p || G.actors.some((x) => x.fav)) return false;
    a = G.actors.filter((x) => !x.mud && !x.asleep && !x.frozen && !x.script).sort((x, y) => x.distTo(p.pos) - y.distTo(p.pos))[0];
    if (!a) return false;
    a.stop(); a.setState('idle'); a.cool.puddle = 0; p.rolled.delete(a.id);
    const r0 = Math.random; Math.random = () => 0.5; try { G.favourites._puddle(a); } finally { Math.random = r0; }
    return false;
  }, 120);
  a = G.actors.find((x) => !!x.mud) ?? a;
  note('a dinosaur rolls in it and comes out muddy (and not unhappy) (smoke 928)', muddy && a.mud.on.length >= 4 && a.model.mudObjs.filter(Boolean).length === a.mud.on.length && !a.data.ouch,
    { muddy, sp: a?.data.sp, on: a?.mud?.on.length, objs: a?.model.mudObjs?.filter(Boolean).length, ouch: a?.data.ouch ?? null });
  const over = until(() => !W.shower, 90);
  note('…the clouds move on, the sun comes back (smoke 930)', over && W.band.hidden && !W.rain.visible && G.world.gloomTarget === 0, { over, band: W.band.hidden, rain: W.rain.visible, gloom: G.world.gloomTarget });
  if (!a?.mud) return;
  // it wishes for a wash: the close-up has the sponge, and touches scrub the patches off
  until(() => !a.busy && !a.script, 30);
  a.stop(); a.setState('idle'); a.idleFor = 30;
  let st0 = G.save.stars, xp0 = a.data.xp;
  const w = G.wishes.start(a, 'wash'); if (w) w.actT = 1e9;
  note('…and wishes for a wash (the sponge in its bubble) (smoke 934)', G.wishes.of(a)?.kind === 'wash' && G.wishes.of(a).icon?.__key === 'item:sponge', { wish: G.wishes.of(a)?.kind ?? null, icon: G.wishes.of(a)?.icon?.__key });
  G.select(a, true); G.hud._cat('visit');
  const sponge = () => G.hud.tray.querySelector('.item[data-id="sponge"]');
  const open = until(() => G.mode === 'visit' && G.visit.actor === a && !!sponge(), 10);
  if (open) tapEl(H, sponge());
  note('…the close-up tray has the sponge, and a touch on it brings it into the hand (smoke 940)', open && !!G.visit.wash, { open, mode: G.mode, wash: !!G.visit.wash });
  // touches anywhere scrub, one patch after another (the next waits its turn): real taps on the dinosaur here
  const clean = until(() => { if (a.mud && G.visit.wash?.phase === 'hand') { H.clock.t += 300; tapActor(H, a); } return !a.mud; }, 120);
  note('…rubbing washes it clean: a star and growth (smoke 943)', clean && a.model.mudObjs.length === 0 && !G.wishes.of(a) && G.save.stars > st0 && a.data.xp > xp0 && !G.visit.wash,
    { clean, objs: a.model.mudObjs.length, wish: G.wishes.of(a)?.kind ?? null, stars: G.save.stars - st0, xp: r2(a.data.xp - xp0), wash: !!G.visit.wash });
  // no shower starts in a close-up (owner on #58)
  note('…no shower starts in a close-up (smoke 945)', G.mode === 'visit' && W.start('test') === false && !W.shower, { mode: G.mode, shower: !!W.shower });
  // washing has come: the sponge stays in the close-up, muddy or not (#72); on a clean one it soaps: bubbles, a wiggle, no star
  if (G.hud.open !== 'care') G.hud.openPocket('care');
  note('…the sponge stays in the close-up once washing has come (the mud brought it, #72) (smoke 948)', G.save.open.wash === true && !a.mud && !!sponge(), { wash: G.save.open.wash, pocket: G.hud.open, sponge: !!sponge() });
  st0 = G.save.stars; xp0 = a.data.xp;
  const soaps0 = G.visit.soaps ?? 0;
  G.visit.sponge();
  const soaped = until(() => { if (G.visit.wash?.phase === 'hand') G.visit.scrub(); return (G.visit.soaps ?? 0) > soaps0; }, 30);
  note('…on a clean dinosaur it makes bubbles and a happy wiggle, and no star (smoke 951)', soaped && !a.mud && G.save.stars === st0 && a.data.xp === xp0 && !!G.visit.wash,
    { soaped, stars: G.save.stars - st0, xp: a.data.xp - xp0, wash: G.visit.wash?.phase ?? null });
  // (he keeps touching: after a few spots it shakes the foam off and the sponge goes back, so his touches are strokes again)
  const back = until(() => { if (G.visit.wash?.phase === 'hand') G.visit.scrub(); return !G.visit.wash; }, 30);
  note('…after a few spots it shakes itself and the sponge goes back by itself (four soaps, no star) (smoke 954)', back && G.visit.soaps - soaps0 === 4 && G.save.stars === st0 && !!sponge(),
    { back, soaps: G.visit.soaps - soaps0, stars: G.save.stars - st0 });
}

// ----------------------------------------------------------------------------------------------------------- the garden
// (smoke.mjs 958–985) a flower bed hangs its heads: the watering can, touched, waters it (a star); nobody waters them,
// then the next shower does (no star)
async function garden() {
  const H = await park(), { G, until } = H, Gd = G.garden, V = G.camera.position.constructor;
  const bed = G.decor.add('flowerbed', new V(0.6, 0, G.world.bounds.rz * 0.35));
  until(() => bed.pop > 0.95, 10);
  if (Gd.thirsty) { Gd._droop(Gd.thirsty, 0); Gd.thirsty = null; }
  const asked = G.wishes.asked;
  const wilted = Gd.wilt({ kind: 'bed', it: bed });
  note('flowers can droop (and that is not one of the things asked, #73) (smoke 964)', wilted && bed.obj.userData.droop === 1 && G.wishes.asked === asked, { wilted, droop: bed.obj.userData.droop, asked: [asked, G.wishes.asked] });
  // on a phone only a flower bed gets thirsty, never the row of little flowers at the back (#73)
  {
    const I = G.items, fl = I.flowers;
    I.flowers = [fl[0] ?? {}, fl[1] ?? {}, fl[2] ?? {}];
    let wide, phone;
    try { wide = Gd.targets().map((T) => T.kind); Object.defineProperty(G, 'smallScreen', { value: true, configurable: true }); phone = Gd.targets().map((T) => T.kind); } finally { delete G.smallScreen; I.flowers = fl; }
    note('…on a phone the flower row is never thirsty, a bed still is (smoke 966)', wide.includes('row') && wide.includes('bed') && !phone.includes('row') && phone.includes('bed'), { wide, phone });
  }
  const can = G.hud.can;
  const shows = until(() => !can.hidden, 5);
  // (beside the flowers: where the game puts it, from the bed's point on the screen; its drawn size is the browser's,
  // node takes the 80 px the game falls back on)
  const [bx, by] = H.xy(bed.pos.clone().setY(0.35)), cx = parseFloat(can.style.left), cy = parseFloat(can.style.top);
  const off = Math.hypot(cx - bx, cy - by);
  note('…the watering can comes up beside the flowers while they droop (smoke 968)', shows && !can.classList.contains('hidden') && off < 120, { hidden: can.hidden, bed: [Math.round(bx), Math.round(by)], can: [cx, cy], off: Math.round(off) });
  let st0 = G.save.stars;
  H.clock.t += 300; tapEl(H, can);
  note('…one touch on it: it flies over and pours (smoke 974)', !!Gd.pour, { pour: !!Gd.pour, thirsty: !!Gd.thirsty, mode: G.mode });
  const watered = until(() => !Gd.thirsty && !Gd.pour, 60);
  note('…the flowers stand up, and a star, and the can goes (smoke 976)', watered && Gd.waterings === 1 && bed.obj.userData.droop === 0 && G.save.stars === st0 + 1 && !G.held && can.hidden,
    { watered, waterings: Gd.waterings, droop: bed.obj.userData.droop, stars: G.save.stars - st0, can: can.hidden });
  // nobody waters them: the rain does (no star)
  Gd.dryT = 1e9;
  st0 = G.save.stars;
  Gd.wilt({ kind: 'bed', it: bed });
  const rains = !!Gd.thirsty && G.weather.start('test');
  note('the next shower waters thirsty flowers too (smoke 980)', rains, { thirsty: !!Gd.thirsty, shower: !!G.weather.shower });
  const up = until(() => !Gd.thirsty, 90);
  note('…they stand up again, and no star for that (smoke 982)', up && bed.obj.userData.droop === 0 && Gd.waterings === 1 && G.save.stars === st0, { up, droop: bed.obj.userData.droop, waterings: Gd.waterings, stars: G.save.stars - st0 });
}

// --------------------------------------------------------------------------------- a running shower and the close-up
// (smoke.mjs 986–1005) a shower that is already running goes on in a close-up, raining in its picture too (owner on
// #58, #74); the puddle goes with the place: slush in the snow
async function showerCloseUp() {
  const H = await park(), { G, until } = H, W = G.weather;
  const started = W.start('test');
  note('a running shower… (smoke 989)', started, { started });
  until(() => W.raining, 30);
  // (the shower is held in its rain while the close-up opens and two seconds go by)
  const a = G.actors.find((x) => !x.asleep && !x.busy);
  G.openVisit(a);
  until(() => { W.shower.t = Math.min(W.shower.t, 2); return G.mode === 'visit'; }, 10);
  const t0 = G.time;
  until(() => { W.shower.t = Math.min(W.shower.t, 4); return G.time > t0 + 2; }, 30);
  const r = rainOn(G);
  note('…goes on in a close-up, with the rain in front of it (smoke 998)', G.mode === 'visit' && !!W.shower && W.rain.visible && !W.band.hidden && r.on > r.n * 0.4,
    { mode: G.mode, ph: W.shower?.phase ?? null, rain: W.rain.visible, band: !W.band.hidden, ...r });
  if (!W.puddles.length) W._puddle();
  G.world.setTheme('snow');
  const slush = until(() => W.puddles.length > 0 && W.puddles.every((p) => p.obj.userData.theme === 'snow' && !!p.obj.parent && looksLike(p.obj, 'snow') && !looksLike(p.obj, 'valley')), 10);
  note('…a puddle in another place turns into that place\'s puddle: slush in the snow (its mesh and colours) (#74) (smoke 1002)', slush, { puddles: W.puddles.map((p) => [p.obj.userData.theme, !!p.obj.parent, looksLike(p.obj, 'snow'), !looksLike(p.obj, 'valley')]) });
}

// -------------------------------------------------------------------------------------- the album and the grown-ups
// (smoke.mjs 1007–1018, 1037–1047) the album and the grown-ups' panel build without errors; a park that replaces this one
// is kept aside, and the panel brings it back. (version.json, 1017, comes from the server: the browser's.)
async function albumAndPanel() {
  const H = await park(), { G, untilAsync } = H, D = H.win.document;
  G.hud.openAlbum();
  const have = D.querySelector('.overlay .card.have'), unknown = D.querySelector('.overlay .card.unknown');
  if (have) tapEl(H, have);
  const name = D.querySelector('.overlay .title b')?.textContent ?? '';
  note('album: a touch on a card names the dinosaur (smoke 1011)', !!have && name.length > 2 && name === dinoText(have.dataset.sp).name, { sp: have?.dataset.sp, name });
  H.clock.t += 300; if (unknown) tapEl(H, unknown);
  const name2 = D.querySelector('.overlay .title b')?.textContent ?? '';
  note('…and one not met yet says its name too (an egg; its picture stays a shadow) (the story touches it with no check)', !!unknown && name2 === dinoText(unknown.dataset.sp).name && !!unknown.querySelector('.egg'), { sp: unknown?.dataset.sp, name2 });
  G.hud.openParents();
  // (the link is compressed first, a moment later: real promises; what the canvas shows is the browser's)
  const qr = await untilAsync(() => !!D.querySelector('.qr canvas'), 5);
  const c = D.querySelector('.qr canvas');
  note('the grown-ups\' panel builds the transfer QR code (a canvas of the code\'s size) (smoke 1015, without its pixels)', qr && c.width >= 100 && c.width === c.height, { qr, w: c?.width });
  G.hud.closeOverlay();
  // a park that takes this one's place (a link, a file, start over) keeps it aside, and a grown-up can bring it back
  G.persist();
  const here = G.save.dinos.length, persist = G.persist;
  G.persist = () => {};
  SV.storeSave(SV.sanitize({ v: 4, dinos: [{ id: 1, sp: 'trex', seed: 1, xp: 0 }] }), { replace: true });
  const kept = SV.replacedSave()?.save.dinos.length === here;
  G.hud.openParents();
  const back = [...D.querySelectorAll('.overlay button')].find((b) => b.textContent === 'Bring back the previous park' || b.textContent === 'Vorig park terughalen');
  const reload = H.win.location.reload; let reloaded = 0; try { H.win.location.reload = () => { reloaded++; }; } catch { /* fixed */ }
  if (back) back.dispatchEvent(new H.win.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  try { H.win.location.reload = reload; } catch { /* fixed */ }
  G.hud.closeOverlay();
  const stored = JSON.parse(H.win.localStorage.getItem('my-dino-save-v1') ?? 'null');
  const res = { here, kept, button: !!back, reloaded, restored: stored?.dinos.length, aside: SV.replacedSave()?.save.dinos.length };
  G.persist = persist;
  note('…a park that replaces this one keeps it aside, and the grown-ups\' panel\'s button brings it back (smoke 1046)', kept && !!back && stored?.dinos.length === here && res.aside === 1, res);
}

const SEEDS = seeds();
for (seed of SEEDS) {
  await group(albumAndPanel);
  await group(ballPlay);
  await group(squabbles);
  await group(rain);
  await group(garden);
  await group(showerCloseUp);
}
for (const [name, rs] of results) {
  const bad = rs.filter((r) => !r.ok);
  // (every check on every seed: a group that threw, or a seed that never reached a check, fails it)
  check(`${name} (${rs.length} seeds)`, rs.length === SEEDS.length && !bad.length, bad.length ? bad.slice(0, 2).map((r) => ({ seed: r.seed, ...r.info })) : process.env.V ? rs.map((r) => ({ seed: r.seed, ...r.info })) : '');
}
process.exit();
