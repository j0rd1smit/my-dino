// Smoke steps for the coach, the one owner of the pointing hand (#133, src/ui/coach.js): the hand shows a new
// button once it has popped in (not at scale 0), one cue at a time, the most important first, re-aimed at a
// dinosaur that walks, never on something covered or during a big moment; an ignored hand comes back further
// apart, a learned one never again, a mash counts once, and the grown-ups can bring them all back. Part of the full suite
// (tools/smoke.mjs calls coachSteps), in a page of its own (dev/scenarios.json "baby-grows"); it runs alone too:
//   node tools/smoke-coach.mjs              (BASE=http://localhost:8135 for another server)
// The game is stepped inside the page (game time), the hand's shows are read from `game.coach.log` (recorded,
// not sampled); only the pop-in of a button runs on the wall clock (a CSS animation). Also feeding (#134: the glide,
// the palm, 15 s for a learner, a tap on a bubble shows where; #150 the gift box first) and the red ✕ (#137).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function coachSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = (js, ms = 30000) => gameWait(tp, js, ms, 100).then(() => true, () => false);
  // game seconds, stepped in the page (the coach runs in Game.step)
  const run = (sec, until = 'false') => state(`(() => { for (let i = 0; i < ${sec} * 20; i++) { game.step(0.05); if (${until}) return +game.time.toFixed(2); } return null; })()`);
  // nothing asks for anything, nothing of its own accord; the hand's log starts empty
  // (and nothing learned yet: the scenario's park is old enough for the floor of format 6 to have learned feeding)
  const calm = `(game._checkMeter = () => {}, game._grow = (a) => { a.growing = false; }, game.actors.forEach((a) => { a.growing = false; a.data.xp = [0, 20, 80][a.stage] ?? a.data.xp; }), /* (xp at the start of its stage: past the next one, the game starts a grow-up every second that the stub never ends, #40, and a growing one has no bubble and no wish) */ game._eggDue = () => false, game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false,
    game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.hud.foldPocket(), game.held = null, game.hud.setHeld(null), game.items.clear(),
    game.hud.fresh.clear(), game.save.learn = {}, game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, game.idle = 0, 1)`;
  const shows = (skill) => state(`game.coach.log.filter((e) => e.skill === '${skill}').map((e) => e.t)`);
  const hand = `(() => { const h = game.hud.hand; return h && h.classList.contains('show') ? { x: parseFloat(h.style.left), y: parseFloat(h.style.top) } : null; })()`;

  await tp.goto(base + '/?try=baby-grows&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=1', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 1', 60000);
  await state('(game.openAll(), 1)'); // (every button in place, nothing waiting to pop in: the steps below choose what arrives)
  await state(calm);

  // 1. a new button: the hand comes once it has popped in (it used to be measured at scale 0 and never shown),
  //    the pop class comes off and the button glows until it is pressed
  await state(`(() => { delete game.save.open.place; game.hud.refreshOpen(); window.__w = []; const b = game.hud.cats.place;
    const probe = () => { const L = game.coach.log.find((e) => e.key === 'arrive:place'); window.__w.push([b.getBoundingClientRect().width, b.offsetWidth, !!L]); if (!L && window.__w.length < 400) requestAnimationFrame(probe); };
    game.openUp('place'); game.arriveT = 0; requestAnimationFrame(probe); return 1; })()`);
  const arrived = await wait('game.coach.log.some((e) => e.key === "arrive:place")', 15000);
  const a1 = await state(`(() => { const b = game.hud.cats.place, r = b.getBoundingClientRect(), L = game.coach.log.find((e) => e.key === 'arrive:place');
    const early = window.__w.filter(([w, ow, shown]) => shown && w < ow * 0.8).length;
    return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round), early, cls: b.className }; })()`);
  await wait('!game.hud.cats.place.classList.contains("arrive")', 5000);
  const glow = await state('getComputedStyle(game.hud.cats.place).animationName');
  check('coach: a new button gets the hand once it has popped in (not at scale 0), from the left at its tile; then it glows (the pop class comes off)',
    arrived && a1.L?.gesture === 'side' && Math.abs(a1.L.x - a1.r[0]) < 10 && a1.L.y > a1.r[1] && a1.L.y < a1.r[3] && !a1.early && glow === 'want', JSON.stringify({ arrived, a1, glow }));

  // 2. one at a time, the most important first: a present's cue wins over a tile's, and two never overlap
  await state(calm);
  await run(1);
  const two = await state(`(() => { const C = game.coach;
    C.offer('feed', { key: 'feed:tile', ...game.hud.btnCue(game.hud.cats.food), prio: 60, ttl: 5, gaps: [0] });
    const first = C.showing?.key;
    C.offer('present', { key: 'present:t', at: { x: 400, y: 400 }, prio: 100, ttl: 8, gaps: [0] });
    const still = C.showing?.key;
    return { first, still }; })()`);
  await run(8);
  const order = await state('game.coach.log.map((e) => e.key)');
  check('coach: one hand at a time: a cue on screen is not taken over, the next one waits for it to end',
    two.first === 'feed:tile' && two.still === 'feed:tile' && order.join() === 'feed:tile,present:t', JSON.stringify({ two, order }));

  // 3. re-aimed every frame: the hand stays on a dinosaur that walks across the park
  await state(calm);
  const walk = await state(`(() => { const a = game.actors[0], V = a.pos.constructor; a.goTo(new V(-a.pos.x || 2, 0, a.pos.z), {});
    game.coach.offer('pet', { key: 'pet:t', at: { actor: a }, gesture: 'rub', secs: 3, ttl: 2, gaps: [0] });
    const out = []; for (let i = 0; i < 50; i++) { game.step(0.05); const h = game.hud.hand, p = a.centre(new V()).project(game.camera);
      if (game.coach.showing) out.push(Math.hypot(parseFloat(h.style.left) - (p.x * 0.5 + 0.5) * innerWidth, parseFloat(h.style.top) - (-p.y * 0.5 + 0.5) * innerHeight)); }
    return { n: out.length, max: Math.round(Math.max(...out)), moved: a.state }; })()`);
  check('coach: the hand follows a dinosaur that walks (re-aimed every frame)', walk.n >= 40 && walk.max < 60, JSON.stringify(walk));

  // 4. never on something covered: the food tile behind an open sheet, a dinosaur behind the open pocket
  await state(calm);
  const covered = await state(`(() => { const C = game.coach, H = game.hud; H.openAlbum();
    C.offer('feed', { key: 'feed:sheet', ...H.btnCue(H.cats.food), ttl: 0.5, gaps: [0] }); for (let i = 0; i < 6; i++) game.step(0.05);
    const underSheet = C.log.some((e) => e.key === 'feed:sheet'); C.hide(); H.closeOverlay();
    H.openPocket('toys'); const r = H.pocket.getBoundingClientRect();
    C.offer('poop', { key: 'poop:pocket', at: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, ttl: 0.5, gaps: [0] }); // (a plain point: drawn wherever)
    const plain = C.showing?.key; C.hide();
    const ray = game._ray(r.left + r.width / 2, r.top + r.height / 2), g = game._ground(ray, false); // a spot in the world behind the pocket's middle
    C.ready(); C.offer('poop', { key: 'poop:world', at: { world: g }, ttl: 0.5, gaps: [0] }); for (let i = 0; i < 6; i++) game.step(0.05);
    const behind = C.log.some((e) => e.key === 'poop:world'); H.foldPocket();
    return { underSheet, plain, behind, g: !!g }; })()`);
  check('coach: never a hand on something covered (a button under the album, a spot behind the open pocket)', !covered.underSheet && covered.plain === 'poop:pocket' && covered.g && !covered.behind, JSON.stringify(covered));

  // 5. a big moment: no hand during a growing-up show, and one on screen goes
  await state(calm);
  const big = await state(`(() => { const C = game.coach; C.offer('pet', { key: 'pet:big', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 3, gaps: [0] });
    const before = C.showing?.key, gs = game._growStep; game._growStep = () => {}; game.growShow = { fake: true }; game.step(0.05); const during = C.showing?.key ?? null;
    C.offer('pet', { key: 'pet:big2', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 3, gaps: [0] }); for (let i = 0; i < 10; i++) game.step(0.05);
    const still = C.showing?.key ?? null; game.growShow = null; game._growStep = gs; return { before, during, still }; })()`);
  check('coach: never during a big moment (a growing-up show): the hand goes and nothing new comes', big.before === 'pet:big' && big.during === null && big.still === null, JSON.stringify(big));

  // 6. ignored, it comes back, calmer each time: a food wish nobody answers for 45 s (the hand on the food tile)
  await state(calm);
  const t0 = await state(`(game.wishes.start(game.actors[0], 'food'), game.coach.clock)`);
  await run(45, '!game.wishes.list.length');
  const fed = await shows('feed'), gaps = fed.slice(1).map((t, i) => +(t - fed[i]).toFixed(1));
  check('coach: a hand he ignores comes back, further apart each time (soon, then calmer)', fed.length >= 3 && fed[0] - t0 < 3 && gaps.every((g, i) => i === 0 || g >= gaps[i - 1]), JSON.stringify({ t0, fed, gaps }));

  // 7. a mash counts once; done three times (2 s apart): learned, and no hand for it any more, the tile still wiggles
  await state(calm);
  const mash = await state(`(() => { const a = game.actors[0]; for (let i = 0; i < 5; i++) { game.give('meat', a); game.step(0.05); } return game.save.learn.feed ?? 0; })()`);
  await run(2); await state(`(game.give('meat', game.actors[0]), 1)`); await run(2); await state(`(game.give('meat', game.actors[0]), 1)`);
  const learned = await state('game.save.learn.feed ?? 0');
  await state('(game.items.foods.slice().forEach((f) => f.remove?.()), game.coach.log.length = 0, game.wishes.start(game.actors[0], "food"), 1)');
  await run(30, '!game.wishes.list.length');
  const after = await shows('feed');
  check('coach: a mash of five gives counts once; three gives and feeding is learned: no hand for a food wish any more', mash === 1 && learned === 3 && !after.length, JSON.stringify({ mash, learned, after }));

  // 8. the grown-ups' "show the hints again": everything is new, the next food wish gets its hand again
  await state('(game.wishes.quiet(game.actors[0]), game.coach.forget(), game.coach.log.length = 0, game.wishes.start(game.actors[0], "food"), 1)');
  const forgot = await state('Object.keys(game.save.learn).length');
  await run(6, 'game.coach.log.some((e) => e.skill === "feed")');
  const again = await shows('feed');
  check('coach: "show the hints again" forgets what he learned, and the hand comes again', forgot === 0 && again.length >= 1, JSON.stringify({ forgot, again }));

  // 9. a finger on the screen: no new hand while it is down, nor in the second after
  await state(calm);
  await state(`(game.coach.finger = true, game.coach.offer('pet', { key: 'pet:f', at: { actor: game.actors[0] }, gesture: 'rub', ttl: 9, gaps: [0] }), 1)`);
  await run(2);
  const whileDown = (await shows('pet')).length;
  await state('(game.coach.finger = false, game.coach.liftAt = game.coach.clock, 1)');
  await run(0.5); const soon = (await shows('pet')).length;
  await run(1.5); const later = (await shows('pet')).length;
  check('coach: no new hand while his finger is on the screen, nor in the second after he lets go', whileDown === 0 && soon === 0 && later === 1, JSON.stringify({ whileDown, soon, later }));

  // a tap on __A's bubble where it is drawn in this very frame (it moves with its dinosaur)
  const tapBubble = () => state(`(() => { for (let i = 0; i < 200; i++) { const b = game.fx.bubbles.find((x) => x.actor === __A && x.sr);
      if (b) { game._down({ clientX: b.sx, clientY: b.sy, pointerId: 62 }); game._up({ clientX: b.sx, clientY: b.sy, pointerId: 62 }); return [b.sx, b.sy]; }
      game.step(0.05); }
    return { none: { asleep: __A.asleep, script: !!__A.script, st: __A.state, growing: __A.growing, w: game.wishes.list.map((w) => [w.kind, +w.age.toFixed(1)]), m: [game.mode, game.rewards.active, !!game.growShow, game.night] } }; })()`);
  // ---- feeding (#134): the food pocket rings the wished food and the hand glides from it to the hungry one; food in the
  //      hand lies on a palm, waits 15 s for a learner (8 s after), the hand glides from it; a tap on a bubble is "show me"
  const scr = (w) => `(() => { const p = ${w}.clone().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()`;
  await state(calm);
  await state('(window.__A = game.actors[0], window.__food = __A.spec.likes[0], window.__st = game.save.stars, __A.stop(), __A.setState("idle"), __A.idleFor = 30, game.wishes.start(__A, "food", __food), game.hud.openPocket("food"), 1)');
  await run(4, 'game.coach.log.some((e) => e.skill === "feed" && e.gesture === "glide")');
  const glide = await state(`(() => { const L = game.coach.log.find((e) => e.skill === 'feed' && e.gesture === 'glide'), it = document.querySelector('.pocket .item.want'), r = it?.getBoundingClientRect(), first = document.querySelector('.pocket .item');
    const a = ${scr('__A.centre(new game.camera.position.constructor())')}; return { L, want: it?.dataset.id, first: first === it, r: r && [r.left, r.top, r.right, r.bottom].map(Math.round), a: a.map(Math.round), food: __food }; })()`);
  check('feeding (#134): in the open food pocket the wished food is ringed and first; the hand presses it and glides to the hungry one',
    !!glide.L && glide.want === glide.food && glide.first && glide.L.fx >= glide.r[0] && glide.L.fx <= glide.r[2] && glide.L.fy >= glide.r[1] && glide.L.fy <= glide.r[3] && Math.hypot(glide.L.x - glide.a[0], glide.L.y - glide.a[1]) < 160, JSON.stringify(glide));
  // food in the hand: on a palm, the hand glides from it within a second, it stays 15 s for a learner, the asker's bubble bounces
  await state('(game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, window.__bumps = 0, window.__bf = window.__bf ?? game.fx.bump.bind(game.fx), game.fx.bump = (a) => { window.__bumps++; window.__bf(a); }, window.__ends = [], window.__e0 = window.__e0 ?? game.wishes._end.bind(game.wishes), game.wishes._end = (w, by, q) => { window.__ends.push([w.kind, by, q, +game.time.toFixed(1), new Error().stack.split(String.fromCharCode(10)).slice(2, 5).map((l) => l.trim()).join(" < ")]); return window.__e0(w, by, q); }, game.hold(__food), 1)');
  const onPalm = await state('!!document.querySelector(".heldfood svg") && !!document.querySelector(".heldfood canvas")');
  const tHeld = await run(1.5, 'game.coach.log.some((e) => e.key === "feed:held")');
  const heldL = await state(`(() => { const L = game.coach.log.find((e) => e.key === 'feed:held'), r = document.querySelector('.heldfood canvas').getBoundingClientRect(); return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; })()`);
  await run(11);
  const kept = await state('({ held: game.held?.id ?? null, t: +(game.held?.t ?? 0).toFixed(1), bumps: window.__bumps })');
  check('…food in the hand lies on a palm; the hand glides from it to the hungry one within a second; a learner has 15 s (still held at 12 s) and the asker\'s bubble bounces',
    onPalm && tHeld != null && heldL.L?.gesture === 'glide' && heldL.L.fx >= heldL.r[0] - 4 && heldL.L.fx <= heldL.r[2] + 4 && kept.held === glide.food && kept.bumps >= 5, JSON.stringify({ onPalm, tHeld, heldL, kept, w: await state('game.wishes.list.map((w) => [w.kind, +w.age.toFixed(1), +w.ttl.toFixed(1)])'), ends: await state('window.__ends') }));
  await state('(game.fx.bump = window.__bf, game.wishes._end = window.__e0, game._clearHeld(), game.save.learn.feed = 3, game.hold(__food), 1)');
  const dropT = await run(10, '!game.held');
  check('…once he knows how (fed three times) it is put down after 8 s', dropT != null && await state('game.items.foods.length >= 1'), JSON.stringify({ dropT }));
  // a tap on the bubble: the food pocket opens with the wished food ringed, and the hand comes at once; nothing is paid
  await state(calm);
  await state('(game.items.clear(), __A.stop(), __A.setState("idle"), __A.idleFor = 30, window.__st = game.save.stars, game.wishes.start(__A, "food", __food), game.wishes.of(__A).actT = 1e9, 1)');
  await run(6, 'game.fx.bubbles.some((x) => x.actor === __A && x.sr) && !__A.busy');
  const bAt = await tapBubble();
  await tp.waitForTimeout(200); // (wall clock: the bubble's tap is answered on the next frames)
  const tShow = await run(3, 'game.coach.log.some((e) => e.skill === "feed")');
  const showMe = await state('({ open: game.hud.open, want: document.querySelector(".pocket .item.want")?.dataset.id ?? null, wish: game.wishes.of(__A)?.kind ?? null, stars: game.save.stars - window.__st, L: game.coach.log.find((e) => e.skill === "feed") ?? null })');
  check('…a tap on a hungry one\'s bubble opens the food pocket with that food ringed, and the hand comes at once (no star, the wish still open)',
    Array.isArray(bAt) && showMe.open === 'food' && showMe.want === glide.food && showMe.wish === 'food' && showMe.stars === 0 && tShow != null && tShow - (await state('game.time')) < 3.1, JSON.stringify({ bAt, showMe, tShow, why: await state('({ script: __A.script ? Object.keys(__A.script) : null, st: __A.state, busy: __A.busy, asleep: __A.asleep, ouch: !!__A.data.ouch, w: game.wishes.list.map((w) => [w.kind, +w.age.toFixed(1), +w.ttl.toFixed(1)]), b: game.fx.bubbles.map((b) => [b.time, b.sr, b.s.visible]), m: [game.mode, game.night, game.rewards.active, !!game.growShow] })') }));
  // …on a teeth wish: its close-up opens with the toothbrush's pocket (that is not his door)
  await state(calm);
  await state('(game.hud.foldPocket(), __A.stop(), __A.setState("idle"), __A.idleFor = 30, window.__door = game.save.learn.door ?? 0, game.wishes.start(__A, "teeth"), game.wishes.of(__A).actT = 1e9, 1)');
  await run(6, 'game.fx.bubbles.some((x) => x.actor === __A && x.sr) && !__A.busy');
  const tAt = await tapBubble();
  await wait('game.mode === "visit"', 3000);
  const teeth = await state('({ mode: game.mode, open: game.hud.open, door: (game.save.learn.door ?? 0) - window.__door })');
  check('…on a teeth wish its close-up opens, the care pocket open (and it does not count as finding the door)', Array.isArray(tAt) && teeth.mode === 'visit' && teeth.open === 'care' && teeth.door === 0, JSON.stringify({ tAt, teeth }));
  await state('(game.closeVisit(), 1)'); await wait('game.mode === "play"', 3000);
  // a gift box waiting comes first: a tap on a bubble wobbles the box, opens no pocket; a soap bubble in front of the box does not take its tap (#150)
  await state(calm);
  await state('(window.__op = 0, window.__opf = game.openPresent, game.openPresent = () => { window.__op++; }, __A.stop(), __A.setState("idle"), __A.idleFor = 30, game.wishes.start(__A, "food", __food), game.wishes.of(__A).actT = 1e9, game.here.pending = { kind: "gift", sp: [] }, game._landPresent(game.here.pending, false, __A.pos.clone().setX(__A.pos.x + 2.2)), 1)');
  await run(4, 'game.present?.prop.landed');
  await run(15, 'game.fx.bubbles.some((x) => x.actor === __A && x.sr)'); // (it may go and look at the box first: its bubble rests meanwhile)
  const pAt = await tapBubble();
  await tp.waitForTimeout(150); // (wall clock: as above)
  const boxFirst = await state('({ open: game.hud.open, wob: +(game.present?.prop.wob ?? 0).toFixed(2), op: window.__op })');
  const soap = await state(`(() => { const P = game.present, box = P.pos.clone().setY(0.5), cam = game.camera.position;
    game.items.spawnBubbles(P.pos, 3); const b = game.items.bubbles[game.items.bubbles.length - 1]; b.pos.lerpVectors(cam, box, 0.85); b.mesh?.position.copy(b.pos); b.group?.position.copy(b.pos);
    const [x, y] = ${scr('box')}, hit = game.items.pick(game._ray(x, y))?.kind ?? null;
    game._down({ clientX: x, clientY: y, pointerId: 77 }); game._up({ clientX: x, clientY: y, pointerId: 77 });
    return { hit, op: window.__op }; })()`);
  check('…with a gift box waiting, a tap on a bubble only wobbles the box (no pocket); a soap bubble floating in front of the box does not take the tap meant for it (#150)',
    Array.isArray(pAt) && boxFirst.open === null && boxFirst.wob > 0 && boxFirst.op === 0 && soap.op === 1, JSON.stringify({ pAt, boxFirst, soap }));
  await state('(game.openPresent = window.__opf, game._presentAway(), game.here.pending = null, game.present = null, game.items.clear(), 1)');
  // another pocket left open: after 4 s untouched it folds and the hand shows the food tile; while he uses it, it stays
  await state(calm);
  await state('(game.hud.openPocket("toys"), __A.stop(), __A.setState("idle"), __A.idleFor = 30, game.wishes.start(__A, "food", __food), 1)');
  await run(3);
  const using = await state('({ open: game.hud.open, L: game.coach.log.filter((e) => e.skill === "feed").length })');
  await run(3, 'game.coach.log.some((e) => e.skill === "feed")');
  const folded = await state('({ open: game.hud.open, L: game.coach.log.find((e) => e.skill === "feed") ?? null })');
  check('…another pocket open: it stays while it is fresh, after 4 s untouched it folds and the hand shows the food tile',
    using.open === 'toys' && using.L === 0 && folded.open === null && folded.L?.gesture === 'side', JSON.stringify({ using, folded }));
  await state(calm);

  // ---- the close-up (#135): a tap on one with a close-up wish opens it (not counted as the door); stroking is shown in
  //      the first close-ups; the door gets a hand for a close-up wish until he has used it three times; the wished
  //      picture's pocket comes back when another was left alone; a sleepy wish rests in the close-up
  const tapOn = (who) => state(`(() => { const c = ${scr(who + '.centre(new game.camera.position.constructor())')}; game._down({ clientX: c[0], clientY: c[1], pointerId: 61 }); game._up({ clientX: c[0], clientY: c[1], pointerId: 61 }); return game.mode; })()`);
  await state(calm);
  await state('(__A.stop(), __A.setState("idle"), __A.idleFor = 30, window.__door = game.save.learn.door ?? 0, game.wishes.start(__A, "teeth"), game.wishes.of(__A).actT = 1e9, 1)');
  await run(6, 'game.fx.bubbles.some((x) => x.actor === __A && x.sr) && !__A.busy');
  await tapOn('__A');
  await run(1);
  const tapIn = await state('({ mode: game.mode, open: game.hud.open, want: document.querySelector(".pocket .item.want")?.dataset.id ?? null, door: (game.save.learn.door ?? 0) - window.__door })');
  check('the close-up (#135): a tap on one that wants its teeth brushed opens its close-up with the toothbrush ringed (not counted as the door)',
    tapIn.mode === 'visit' && tapIn.open === 'care' && tapIn.want === 'brush' && tapIn.door === 0, JSON.stringify(tapIn));
  await state('(game.closeVisit(), 1)'); await wait('game.mode === "play"', 3000);
  // the door: a trick wish in the park → the hand on the door; three openings later no more
  await state(calm);
  await state('(__A.stop(), __A.setState("idle"), __A.idleFor = 30, game.wishes.start(__A, "trick"), 1)');
  await run(4, 'game.coach.log.some((e) => e.skill === "door")');
  const doorL = await state(`(() => { const L = game.coach.log.find((e) => e.skill === 'door'), r = game.hud.door.getBoundingClientRect(); return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; })()`);
  await state('(game.save.learn.door = 3, game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, 1)');
  await run(4);
  const doorAfter = await state('game.coach.log.filter((e) => e.skill === "door").length');
  check('…a trick wish in the park: the hand shows the door; once he has opened it three times, no more',
    !!doorL.L && doorL.L.x >= doorL.r[0] && doorL.L.x <= doorL.r[2] && doorAfter === 0, JSON.stringify({ doorL, doorAfter }));
  // the first close-ups: nothing asked, no touch → the stroking hand on it after 3 s; opening it by the door counts
  await state(calm);
  await state('(window.__door = game.save.learn.door ?? 0, game.openVisit(__A), game.idle = 0, 1)');
  await wait('game.mode === "visit"', 3000);
  const tPet = await run(6, '(game.idle += 0.05, game.coach.log.some((e) => e.key === "pet:visit"))');
  const pet = await state('({ L: game.coach.log.find((e) => e.key === "pet:visit") ?? null, door: (game.save.learn.door ?? 0) - window.__door })');
  check('…in the first close-ups, with nothing asked and no touch, the stroking hand comes after about 3 s; the door counted once',
    tPet != null && pet.L?.gesture === 'rub' && pet.door === 1, JSON.stringify({ tPet, pet }));
  // a trick wish in the close-up with another pocket left open: after 6 s untouched the play pocket opens and the hand is on the ringed trick
  await state('(game.coach.hide(), game.coach.ready(), game.coach.log.length = 0, game.wishes.start(__A, "trick"), game.hud.openPocket("care"), 1)');
  await run(3);
  const stays = await state('game.hud.open');
  await run(6, 'game.coach.log.some((e) => e.skill === "pick")');
  const pickV = await state('({ open: game.hud.open, want: document.querySelector(".pocket .item.want")?.dataset.id ?? null, item: game.wishes.of(__A)?.item, L: game.coach.log.find((e) => e.skill === "pick") ?? null })');
  check('…a trick wish in the close-up: the pocket he has open stays while it is fresh; left alone 6 s, the play pocket opens and the hand shows the ringed trick',
    stays === 'care' && pickV.open === 'play' && pickV.want === pickV.item && !!pickV.L, JSON.stringify({ stays, pickV }));
  // a sleepy wish rests in the close-up (no bubble, its time stands still) and is back in the park
  await state('(game.coach.hide(), [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.wishes.start(__A, "sleepy"), 1)');
  await run(2);
  const rest = await state('({ b: game.fx.bubbles.some((x) => x.actor === __A && x.time > 1e5 && x.age < x.time - 0.25), age: +game.wishes.of(__A).age.toFixed(2) })');
  await state('(game.closeVisit(), 1)'); await wait('game.mode === "play"', 3000);
  await run(5, 'game.fx.bubbles.some((x) => x.actor === __A && x.time > 1e5 && x.sr > 0)'); // (the camera flies back to the whole park first)
  const back = await state('({ b: game.fx.bubbles.some((x) => x.actor === __A && x.time > 1e5 && x.sr > 0), age: +(game.wishes.of(__A)?.age ?? -1).toFixed(2) })');
  check('…a sleepy wish (the moon is in the park) rests in the close-up: no bubble, its time stands still; back in the park it asks again',
    !rest.b && rest.age === 0 && back.b && back.age > 0 && back.age < 5, JSON.stringify({ rest, back, why: await state('({ asleep: __A.asleep, script: __A.script ? Object.keys(__A.script).join() : null, st: __A.state, growing: __A.growing, ouch: !!__A.data.ouch, mode: game.mode, rw: game.rewards.active, gs: !!game.growShow, night: game.night, w: game.wishes.list.map((w) => [w.kind, +w.age.toFixed(2)]) })') }));
  await state(calm);

  // ---- the binoculars (#136): a later sight brings the hand to the button; inside, the hand slides from the thing that
  //      shows itself into the ring (the move that finds it), at most three times a look, until he has slid the view in two looks
  await state(calm);
  await state('(game.save.learn.look = 0, game.coach.quietNext = 1e9, game.hud.sightArrived(), 1)'); // (no quiet-moment beckon now: it may pick this very button, and the sight's hand then waits for it)
  const tLook = await run(3, 'game.coach.log.some((e) => e.key === "look:sight")');
  const lookL = await state(`(() => { const L = game.coach.log.find((e) => e.key === 'look:sight'), r = game.hud.lookBtn.getBoundingClientRect(); return { L, r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; })()`);
  const lookWhy = tLook != null ? null : await state(`(() => { const C = game.coach, H = game.hud; return { mode: game.mode, hidden: H.lookBtn.hidden, learned: C.learned('look'), learn: game.save.learn.look, cur: C.cur?.key ?? null, offers: [...C.offers.keys()], blocked: C._blocked(), big: C._big(), still: !!game.still, overlay: !H.overlay.classList.contains('hidden'), carry: H.root.dataset.carry ?? null, night: game.night, finger: C.finger, sess: C.sess.look ?? 0, keys: [...C.keys.entries()].map(([k, K]) => [k, K.shows]), log: C.log.slice(-4) }; })()`);
  check('the binoculars (#136): a new sight to find brings the hand to the binoculars button', tLook != null && lookL.L.x >= lookL.r[0] && lookL.L.x <= lookL.r[2], JSON.stringify({ tLook, lookL, lookWhy }));
  await state(calm);
  await state('(window.__found = game.save.found.slice(), game.save.found = [], game.save.learn.lookFind = 0, game.save.learn.lookPan = 0, game.openLook(), 1)');
  await wait('game.mode === "look"', 3000);
  const tSw = await run(8, '(window.__h = game.lookout.hintTarget(), game.coach.log.some((e) => e.skill === "lookPan"))'); // (the comet moves: where it was in the frame the hand came)
  const sw = await state(`(() => { const L = game.coach.log.find((e) => e.skill === 'lookPan'), h = window.__h, r = game.hud.glass.querySelector('.aim').getBoundingClientRect(); return { L, h: h && [Math.round(h.x), Math.round(h.y)], ring: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] }; })()`);
  check('…inside, the first looks: the hand slides from the thing that shows itself into the ring in the middle',
    tSw != null && sw.L.gesture === 'swipe' && !!sw.h && Math.hypot(sw.L.fx - sw.h[0], sw.L.fy - sw.h[1]) < 40 && Math.hypot(sw.L.x - sw.ring[0], sw.L.y - sw.ring[1]) < 20, JSON.stringify({ tSw, sw }));
  await run(30);
  const perLook = await state('game.coach.log.filter((e) => e.skill === "lookPan").length');
  // two looks in which he slides the view a quarter of the glass: learned, the third look has no slide hand
  for (let i = 0; i < 2; i++) { await state('(game.closeLook(), 1)'); await run(2); await state('(game.openLook(), game.lookout.panned = 1, game.lookout._pannedSome(), 1)'); await run(0.5); }
  await state('(game.closeLook(), game.coach.log.length = 0, 1)'); await run(2); await state('(game.openLook(), game.coach.ready(), 1)');
  await run(10);
  const third = await state('({ pan: game.save.learn.lookPan, shows: game.coach.log.filter((e) => e.skill === "lookPan").length })');
  check('…at most three times a look; slid in two looks, the slide hand is learned and does not come again', perLook >= 1 && perLook <= 3 && third.pan === 2 && third.shows === 0, JSON.stringify({ perLook, third }));
  await state('(game.closeLook(), game.save.found = window.__found, 1)'); await wait('game.mode === "play"', 3000);
  await state(calm);

  // ---- a hand belongs to the screen it was made for (owner's play test: "the petting hand while I had my binoculars on"):
  //      the cuddle's hand is due while his finger is on the binoculars button; in the binoculars it never comes, and a
  //      hand on screen in the park goes the moment the binoculars open
  {
    await state(calm);
    await state('(__A.stop(), __A.setState("idle"), game.wishes.start(__A, "cuddle").actT = 1e9, game.coach.finger = true, 1)');
    await run(0.3);
    const due = await state('[...game.coach.offers.keys()].some((k) => k.startsWith("pet:"))');
    const tL = await state('(game.openLook(), game.coach.finger = false, game.coach.liftAt = game.coach.clock, game.coach.clock)');
    await run(5);
    const inLook = await state(`({ mode: game.mode, pet: game.coach.log.filter((e) => e.skill === 'pet' && e.t >= ${tL}).length })`);
    await state('(game.closeLook(), 1)'); await wait('game.mode === "play"', 3000);
    await state('(game.coach.ready(), game.coach.keys.clear(), 1)');
    const onScreen = await run(6, 'game.coach.showing?.skill === "pet"');
    await state('(game.openLook(), 1)'); await run(0.1);
    const gone = await state('({ mode: game.mode, showing: game.coach.showing?.skill ?? null })');
    check('coach: a hand belongs to its screen: the cuddle\'s hand, due as he taps the binoculars, does not come in them; one on screen goes as they open',
      due && inLook.mode === 'look' && inLook.pet === 0 && onScreen != null && gone.mode === 'look' && gone.showing !== 'pet', JSON.stringify({ due, inLook, onScreen, gone }));
    await state('(game.closeLook(), 1)'); await wait('game.mode === "play"', 3000);
    await state(calm);
  }

  // ---- one new thing at a time (#142, design §7: the crowded minute 2–3): a gift box waits and has had its hand; a new
  //      button pops in and the hungry one asks for food: no hand for either while the box waits (the button glows),
  //      only the box's again; the box gone, the new button's hand comes first, then the food's
  await state(calm);
  await state('(delete game.save.open.place, game.hud.refreshOpen(), __A.stop(), __A.setState("idle"), __A.idleFor = 60, game.here.pending = { kind: "gift", sp: [] }, window.__r = game._ray(innerWidth * 0.42, innerHeight * 0.62), game._landPresent(game.here.pending, false, __r.at(-__r.origin.y / __r.direction.y, __A.pos.clone())), 1)'); // (in the middle of the park, on screen)
  await run(4, 'game.present?.prop.landed');
  const tBox = await run(6, 'game.coach.log.some((e) => e.key === "present")');
  await state('(game.openUp("place"), game.arriveT = 0, game.wishes.start(__A, "food", __food), game.wishes.of(__A).actT = 1e9, 1)');
  await run(1);
  await wait('!game.hud.cats.place.classList.contains("arrive")', 8000);
  await run(25);
  const held = await state(`(() => { const C = game.coach, o = C.offers.get('present');
    return { keys: C.log.map((e) => e.key), glow: game.hud.cats.place.classList.contains('fresh'), wish: game.wishes.of(__A)?.kind ?? null,
      why: { focus: C._focus(), sess: C.sess.present ?? 0, n: C.n('present'), offer: !!o, blocked: !!o && C._blocked(o), aim: !!o && !!C._aim(o), mode: o?.mode } }; })()`);
  await state('(game._presentAway(), game.here.pending = null, game.present = null, 1)');
  // (what the coach saw, step by step, whenever it changed: the glow's age, the thing being taught, the cue on screen, the
  // button's offer (blocked, aimed). #158: the glow went on the wall clock after a minute, before the coach's minute of
  // play was over, and the food's hand came in its place)
  await state(`(window.__dbg = [], window.__dk = null, window.__dw = game.every(() => { const C = game.coach, f = game.hud.fresh.get('place'), o = C.offers.get('arrive:place');
    const e = [f ? 'fresh' : 'gone', C._focus(), C.cur?.key ?? '-', o ? [C._blocked(o), !!C._aim(o)] : 'no offer'], k = JSON.stringify(e);
    if (k !== window.__dk) { window.__dk = k; window.__dbg.push([+C.clock.toFixed(2), f ? +(C.clock - (f.t0 ?? NaN)).toFixed(1) : null, ...e]); } }), 1)`);
  await run(12, 'game.coach.log.filter((e) => e.key === "arrive:place").length >= 2'); // (it is being taught now: the food waits for it too)
  const dbg = await state('(game.unwatch(window.__dw), window.__dbg)');
  const t1 = await state('game.coach.log.length');
  await state('(game.hud.cats.place.classList.remove("fresh"), game.coach.done("place"), 1)'); // (what his press does: the glow goes, it counts)
  await run(10, 'game.coach.log.some((e) => e.skill === "feed")');
  const afterBox = await state('game.coach.log.map((e) => e.key)');
  const nextKeys = afterBox.slice(held.keys.length);
  check('coach: one new thing at a time: while the gift box waits (its hand shown), a new button and a food wish get no hand (the button glows); the box gone, the button\'s hand (the food still waits); pressed, the food\'s',
    tBox != null && held.keys.length >= 2 && held.keys.every((k) => k === 'present') && held.glow && held.wish === 'food' && nextKeys[0] === 'arrive:place'
      && afterBox.slice(held.keys.length, t1).every((k) => k === 'arrive:place') && afterBox.slice(t1).some((k) => k.startsWith('feed:')),
    JSON.stringify({ tBox, held, nextKeys, t1, dbg }));
  await state(calm);

  // ---- the way out (#137): a red ✕ top right in the close-up and the binoculars; a clean tap only
  const xRect = `(() => { const r = (e) => { const b = e?.getBoundingClientRect(); return b && b.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; }, H = game.hud;
    return { x: r(H.xBtn), meter: r(H.meter), ledge: r(H.ledge), pocket: H.pocket.classList.contains('hidden') ? null : r(H.pocket), gear: getComputedStyle(H.gearBtn).display, full: getComputedStyle(H.fullBtn).display,
      vis: getComputedStyle(H.xBtn).visibility, op: +getComputedStyle(H.xBtn.parentNode).opacity, bg: getComputedStyle(H.xBtn).backgroundColor, W: innerWidth, H: innerHeight }; })()`;
  const apart = (a, b) => !a || !b || a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
  const xOk = (g, min) => g.x && g.x[2] >= g.W - 110 && g.x[1] <= 110 && g.x[2] - g.x[0] >= min && apart(g.x, g.meter) && apart(g.x, g.ledge) && apart(g.x, g.pocket) && g.vis === 'visible' && g.op === 1;
  const xTap = async () => { const g = await state(xRect); await tp.mouse.click((g.x[0] + g.x[2]) / 2, (g.x[1] + g.x[3]) / 2); await tp.waitForTimeout(300); }; // (wall clock: the button answers on the next frames, a page animation)
  const palm = `(() => { const b = game.hud.xBtn, r = b.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'touch' };
    b.dispatchEvent(new PointerEvent('pointerdown', { ...o, pointerId: 31 })); b.dispatchEvent(new PointerEvent('pointerdown', { ...o, pointerId: 32, clientX: o.clientX + 20 }));
    b.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerId: 32 })); b.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerId: 31 })); return game.mode; })()`;
  await state(calm);
  await state('(game.openVisit(game.actors[0]), 1)');
  await wait('game.mode === "visit"', 5000); await tp.waitForTimeout(700); // (the close-up's pockets and faces settle)
  const inVisit = await state(xRect), palmVisit = await state(palm);
  await xTap();
  const outVisit = await state('({ mode: game.mode, frozen: game.actors.some((a) => a.frozen || a.watching), learn: game.save.learn.close ?? 0 })');
  check('the ✕ (#137): in the close-up, red, top right, at least 64 px, clear of the meter, the rail and the pocket; the gear and full screen make way',
    xOk(inVisit, 64) && inVisit.gear === 'none' && inVisit.full === 'none' && /232, 69, 60/.test(inVisit.bg), JSON.stringify(inVisit));
  check('…a palm on it (two fingers) does not leave; a clean tap goes back to the park, and counts for its hand', palmVisit === 'visit' && outVisit.mode === 'play' && !outVisit.frozen && outVisit.learn === 1, JSON.stringify({ palmVisit, outVisit }));
  await state(calm);
  await state('(game.openLook(), 1)');
  await wait('game.mode === "look"', 5000); await tp.waitForTimeout(500); // (wall clock: the binoculars' buttons settle, page animations)
  const inLook = await state(xRect), palmLook = await state(palm);
  await xTap();
  check('…in the binoculars too (the other top buttons hidden), and a clean tap puts them down', xOk(inLook, 64) && palmLook === 'look' && await state('game.mode') === 'play', JSON.stringify({ inLook, palmLook }));
  const park = await state(xRect);
  check('…and not in the park (the gear is back)', !park.x && park.gear !== 'none', JSON.stringify(park));
  // the way out shown (owner's play test: "I didn't get a hint for exiting the binoculars, sleep after a while, the
  // close-up"): 10 s without a touch and nothing asked there, the hand shows the ✕ (in the night: the sun); before the
  // slide and stroking hands of those screens. Only the ✕ counts as learning it (not the door out of a close-up).
  {
    const exitFirst = async (open, skill) => {
      await state(calm);
      await state(`(game.save.learn.close = 0, game.save.learn.sun = 0, ${open}, game.coach.ready(), game.coach.log.length = 0, game.idle = 0, window.__ex = game.coach.clock, 1)`);
      await run(16, `game.coach.log.some((e) => e.skill === '${skill}')`);
      return state(`(() => { const L = game.coach.log.find((e) => e.skill === '${skill}'); return L ? { ...L, after: +(L.t - window.__ex).toFixed(1), mode: game.mode, night: game.night } : { none: game.coach.log.map((e) => e.key), mode: game.mode, idle: game.idle, offers: [...game.coach.offers.keys()], learned: game.coach.learned('${skill}'), why: (() => { const C = game.coach, o = [...C.offers.values()].find((c) => c.skill === '${skill}'); if (!o) return null; const r = game.hud.xBtn.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { blocked: C._blocked(o), due: C._due(o), aim: C._aim(o), at: e && (e.className || e.tagName), xr: [r.left, r.top, r.width] }; })() }; })()`);
    };
    const lk = await exitFirst('game.openLook()', 'close');
    const xl = await state(xRect);
    await state('(game.closeLook(), 1)'); await wait('game.mode === "play"', 3000);
    check('…the binoculars untouched for 10 s: the hand shows the ✕ (not later than 12 s)', !!lk?.t && lk.mode === 'look' && lk.after >= 10 && lk.after <= 12.5 && lk.x >= xl.x[0] - 2 && lk.x <= xl.x[2] + 2, JSON.stringify({ lk, x: xl.x }));
    const vc = await exitFirst('game.openVisit(game.actors[0])', 'close');
    const xr = await state(xRect);
    check('…the close-up untouched for 10 s, nothing asked: the hand shows the ✕ (not later than 12 s)', !!vc?.t && vc.mode === 'visit' && vc.after >= 10 && vc.after <= 12.5 && vc.x >= xr.x[0] - 2 && vc.x <= xr.x[2] + 2, JSON.stringify({ vc, x: xr.x }));
    const door = await state('(() => { game.hud._cat("visit"); return { mode: game.mode, close: game.save.learn.close ?? 0 }; })()'); // (out by the door)
    await wait('game.mode === "play"', 3000);
    await state('(game.openVisit(game.actors[0]), 1)'); await run(1);
    const viaX = await state('(game.hud.xPress(), game.save.learn.close ?? 0)');
    await wait('game.mode === "play"', 3000);
    check('…the door out of a close-up does not count as knowing the ✕; the ✕ does', door.mode === 'play' && door.close === 0 && viaX === 1, JSON.stringify({ door, viaX }));
    const nt = await exitFirst('game.setNight(true)', 'sun');
    const sr = await state('(() => { const b = game.hud.cats.sleep.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })()');
    await state('(game.setNight(false), 1)'); await run(2);
    check('…the night, everybody asleep and no touch for 10 s: the hand shows the sun (the way to the morning)', !!nt?.t && nt.night && nt.after >= 10 && nt.after <= 14 && nt.x >= sr[0] - 40 && nt.x <= sr[2] + 2 && nt.y >= sr[1] && nt.y <= sr[3], JSON.stringify({ nt, sr }));
  }
  // the album's ✕ looks the same
  await state('(game.hud.openAlbum(), 1)');
  const albumX = await state('getComputedStyle(document.querySelector(".overlay.album .close")).backgroundColor');
  await state('(game.hud.closeOverlay(), 1)');
  check('…the album\'s ✕ is the same red', /232, 69, 60/.test(albumX), albumX);
  // pockets have no ✕: a tap on its own tile folds it, and so does a touch on the park
  await state(calm);
  const tileAt = await state('(() => { game.hud.openPocket("toys"); const r = game.hud.cats.toys.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  await tp.waitForTimeout(300); await tp.mouse.click(...tileAt); await tp.waitForTimeout(300); // (wall clock: the pocket opens, a page animation) (and answers the tap)
  const byTile = await state('game.hud.open');
  await state('(game.hud.openPocket("toys"), 1)'); await tp.waitForTimeout(300); // (wall clock: the pocket opens)
  await tp.mouse.click(380, 150); await tp.waitForTimeout(300); // (wall clock: the tap on the park is answered)
  const byPark = await state('game.hud.open');
  check('a pocket (no ✕) folds when its own tile is tapped again, and on a touch on the park', byTile === null && byPark === null, JSON.stringify({ byTile, byPark }));
  // the grown-ups' pages close by themselves: the panel after a minute untouched, the parents' page after a minute and a half
  const sheets = await state(`(() => { const H = game.hud, now = performance.now(), out = {};
    H.openParents(); H.sheetAt = now - 59000; H.update(0.05); out.panel59 = !H.overlay.classList.contains('hidden'); H.sheetAt = now - 61000; H.update(0.05); out.panel61 = !H.overlay.classList.contains('hidden');
    H.openGuide(); H.sheetAt = now - 61000; H.update(0.05); out.guide61 = !H.overlay.classList.contains('hidden'); H.sheetAt = now - 91000; H.update(0.05); out.guide91 = !H.overlay.classList.contains('hidden');
    return out; })()`);
  check('the grown-ups\' panel closes after a minute untouched, the parents\' page after a minute and a half', sheets.panel59 && !sheets.panel61 && sheets.guide61 && !sheets.guide91, JSON.stringify(sheets));

  // ---- a fresh review of the hints (#142): four ways a needed hand never came
  // a pile's hand (a chore that clears by itself) does not hold back a new thing: the moon arrives with the first sleepy wish
  await state(calm);
  await state('(game.closeVisit?.(), window.__A = game.actors[0], __A.stop?.(), __A.setState("idle"), __A.idleFor = 999, 1)');
  await wait('game.mode === "play"', 5000);
  await state(`(() => { const r = game._ray(innerWidth * 0.55, innerHeight * 0.65); window.__P = game.items.spawnPoop(r.at(-r.origin.y / r.direction.y, __A.pos.clone())); return !!window.__P; })()`);
  const tPile = await run(12, 'game.coach.log.some((e) => e.skill === "poop")');
  await state('(delete game.save.open.night, game.hud.refreshOpen(), game.openUp("night"), game.arriveT = 0, game.wishes.off = false, game.wishes.start(__A, "sleepy"), game.wishes.of(__A) && (game.wishes.of(__A).actT = 1e9), game.wishes.off = true, 1)');
  await run(1); await wait('!game.hud.cats.sleep.classList.contains("arrive")', 8000); // (popping in: real time)
  const tMoon = await run(30, 'game.coach.log.some((e) => e.skill === "moon")');
  check('…a pile\'s hand does not hold back the moon: it comes with the first sleepy wish while the pile still lies there (review of #142)', tPile != null && tMoon != null && await state('__P.phase === "sit"'),
    JSON.stringify({ tPile, tMoon, log: await state('game.coach.log.map((e) => [e.t, e.key])') }));

  // a gift box being taught holds a new thing back for at most HOLD (25 s), not for as long as it waits
  await state(calm);
  await state('(__A.stop(), __A.setState("idle"), __A.idleFor = 90, game.here.pending = { kind: "gift", sp: [] }, window.__r = game._ray(innerWidth * 0.42, innerHeight * 0.62), game._landPresent(game.here.pending, false, __r.at(-__r.origin.y / __r.direction.y, __A.pos.clone())), 1)');
  await run(4, 'game.present?.prop.landed');
  const tBox2 = await run(6, 'game.coach.log.some((e) => e.key === "present")');
  const tAsk = await state('(game.wishes.start(__A, "food", __food), game.wishes.of(__A).actT = 1e9, +game.time.toFixed(2))');
  const tFood = await run(40, 'game.coach.log.some((e) => e.skill === "feed")');
  check('…a box that waits holds the food\'s hand back for at most about 25 s (review of #142)', tBox2 != null && tFood != null && tFood - tAsk >= 20 && tFood - tAsk <= 34 && await state('!!game.present'),
    JSON.stringify({ tBox2, tAsk, tFood, keys: await state('game.coach.log.map((e) => e.key)') }));
  await state('(game._presentAway(), game.here.pending = null, game.present = null, 1)');

  // the per-visit caps start again when he comes back after a long time away (a tablet left open for days)
  const away = await state(`(() => { window.__same = 1; game.coach.sess.feed = 15; game.hiddenAt = Date.now() - 11 * 60e3; document.dispatchEvent(new Event('visibilitychange')); return { same: window.__same, feed: game.coach.sess.feed ?? 0 }; })()`);
  const short = await state(`(() => { game.coach.sess.feed = 15; game.hiddenAt = Date.now() - 60e3; document.dispatchEvent(new Event('visibilitychange')); return game.coach.sess.feed ?? 0; })()`);
  check('…back after ten minutes away, the hands that rested (15 shows) may come again; after one minute they still rest', away.same === 1 && away.feed === 0 && short === 15, JSON.stringify({ away, short }));

  // the sponge in the hand and nothing happens: a hand shows where to rub, as for the brush
  await state(calm);
  await state('(game.mud.dirty(__A), game.wishes.off = false, game.wishes.start(__A, "wash"), game.wishes.off = true, game.openVisit(__A, "door"), 1)');
  await run(2);
  await state('(game.coach.ready(), game.coach.log.length = 0, game.save.learn.pick = 3, game.visit.sponge(), game.idle = 0, 1)');
  const tSponge = await run(8, 'game.coach.log.some((e) => e.skill === "scrub")');
  check('…the sponge in his hand and nothing happens: after a moment a hand rubs on the dinosaur (review of #142)', tSponge != null && await state('!!game.visit.wash'),
    JSON.stringify({ tSponge, wash: await state('game.visit.wash?.phase ?? null'), log: await state('game.coach.log.map((e) => e.key)') }));
  await state('(game.visit.wash && game.visit._dropSponge(true), game.closeVisit(), 1)');
  await wait('game.mode === "play"', 5000);

  // at night, a child who keeps tapping the sleeping park still gets the sun's hand (between his taps)
  await state(calm);
  await state('(game.setNight(true), 1)');
  const asleep = await run(40, 'game.night && game.actors.every((a) => a.asleep || a.removed)');
  await state('(game.coach.ready(), game.coach.log.length = 0, game.idle = 0, 1)');
  let tSun = null;
  for (let i = 0; i < 12 && tSun == null; i++) { tSun = await run(5, 'game.coach.log.some((e) => e.skill === "sun")'); await state('(game.idle = 0, 1)'); }
  check('…at night, tapping the sleeping park every 5 s: the sun\'s hand still comes (review of #142)', asleep != null && tSun != null, JSON.stringify({ asleep, tSun }));
  await state('(game.setNight(false), 1)');

  check('coach: no page errors', !errs.length, errs.join('\n'));
  await ctx.close();

  // a phone held sideways (844 × 390): the ✕ is smaller and still clear of the meter and the rail
  const pctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const pp = await pctx.newPage();
  await pp.goto(base + '/?try=baby-grows&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=1', { waitUntil: 'load' });
  await gameWait(pp, 'window.game && game.started && game.mode === "play" && game.actors.length === 1', 60000, 100);
  await pp.evaluate('(game.openAll(), game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.openVisit(game.actors[0]), 1)');
  await pp.waitForTimeout(800); // (wall clock: the close-up's pockets and faces settle, page animations)
  const phone = await pp.evaluate(xRect);
  if (process.env.SHOTS) { await pp.screenshot({ path: process.env.SHOTS + '/x-844.png' }); }
  check('the ✕ on a phone held sideways: 50–64 px, top right, clear of the meter and the rail', xOk(phone, 50) && phone.x[2] - phone.x[0] <= 64, JSON.stringify(phone));
  await pctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-coach.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await coachSteps({ browser, base, check });
  console.log(`coach: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
