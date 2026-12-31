// Smoke test: plays the first minutes of the game in headless Chromium and
// fails on any page error. Needs the dev server (npm start) running.
//   npm test
//   SW=1 npm test    ← with the service worker in control (on the dev server: the published site ignores the test
//                     flags the suite needs, #218; check the live site with version.json and its params.js instead)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { togetherSteps } from './smoke-together.mjs';
import { runTug } from './smoke-tug.mjs';
import { runToys2 } from './smoke-toys2.mjs';
import { runTouch } from './smoke-touch.mjs';
import { binocSteps } from './smoke-binoc.mjs';
import { runVisitors } from './smoke-visitors.mjs';
import { block3Steps } from './smoke-block3.mjs';
import { giftsSteps } from './smoke-gifts.mjs';
import { gifts3Steps } from './smoke-gifts3.mjs';
import { species2Steps } from './smoke-species2.mjs';
import { species3Steps } from './smoke-species3.mjs';
import { species4Steps } from './smoke-species4.mjs';
import { gamesSteps } from './smoke-games.mjs';
import { timerSteps } from './smoke-timers.mjs';
import { recordSaid, runVoice } from './smoke-voice.mjs';
import { placesSteps } from './smoke-places.mjs';
import { coachSteps } from './smoke-coach.mjs';
import { gameWait, advance, sections, timedOut, timedCheck, finishRun, sameCheckout } from './smoke-lib.mjs';
/** One album card a species (the album shows every species, met or not). */
const N_SPECIES = (await import('../src/dino/species.js')).SPECIES_IDS.length;

const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
await sameCheckout(base); // (not another worktree's server on the port)
// (still=0: time does not stand still after a minute without a touch, #64 – most steps poke the game from the
// console, not with a finger. The step about it switches it on again.)
const query = `?autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0${process.env.SW === '1' ? '' : '&nosw=1'}`;
const url = base + '/' + query;
// a remote site may only be reachable through the machine's proxy; Chromium does not read the environment
const proxy = /\/\/(localhost|127\.0\.0\.1)/.test(base) ? null : process.env.HTTPS_PROXY || process.env.https_proxy;
const errors = [];
let failed = false;
let lastCheck = '(start)';
// (each line ends with the check's seconds, setup included: #184)
const check = timedCheck((name, ok, extra, s) => { lastCheck = name; console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${extra}${extra ? ' ' : ''}[${s.toFixed(1)} s]`); if (!ok) failed = true; });

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  ...(proxy ? { proxy: { server: proxy } } : {}),
  ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}), // (CI: the runner's own Chrome, no browser download)
});
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
// every line the voice is asked to say while this park plays: each must have its recorded clip (tools/smoke-voice.mjs, #140)
const said = [];
await recordSaid(page, said);
// (calm=weather,games in the query, src/engine/testflags.js: no shower of its own accord – the first comes a few minutes
// in, at test speed in the middle of the stick or the bed, and everybody goes splashing – the rain checks start theirs
// with start("test"); and no game of their own (#21: a tag in the middle of a step pulls its dinosaurs away) – the steps
// about games start theirs by hand, tools/smoke-together.mjs)
page.on('pageerror', (e) => errors.push(`${e.message} (after "${lastCheck}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < ')})`));
// CPU=4 npm test  ← run as if on a machine four times slower (CI-only failures can be reproduced this way)
if (+process.env.CPU > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
const state = (js) => page.evaluate(js);
// what the park looked like when a wait ran out (so a failure in CI can be understood from its log)
const DUMP = `(() => { const G = window.game; if (!G) return 'no game'; const f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)]; const t = G.items.tramps[0], s = G.items.sticks[0];
  return JSON.stringify({ mode: G.mode, night: G.night, together: G.together?.game ? [G.together.game.kind, G.together.game.beat] : G.together?.off ? 'off' : null, bounds: [+G.world.bounds.rx.toFixed(2), +G.world.bounds.rz.toFixed(2)], present: G.present ? f(G.present.pos) : null, area: G.save?.area, travelling: !!G.travelling, blocked: [G.rewards?.active && 'rewards', G.growShow && 'grow', G.presentFlying && 'flying', G.hud?.calling && 'calling', G.hud?.open && 'pocket:' + G.hud.open, +(G.idle ?? 0).toFixed(1)].filter(Boolean), pointers: [...(G.pointers?.values() ?? [])].map((p) => Math.round(performance.now() - p.down)),
    actors: G.actors.map((a) => ({ sp: a.data.sp, stage: a.stage, state: a.state, t: +a.stateT.toFixed(1), emote: a.emote ? a.emoteName : null, pos: f(a.pos), target: a.target ? f(a.target) : null, frozen: a.frozen, r: +a.radius.toFixed(2), cool: a.cool, ouch: a.data.ouch ?? null, wish: G.wishes.of(a)?.kind ?? null, toy: a.toy?.type ?? (a.toy ? 'bubble?' : null) })), bubbles: G.items.bubbles.map((b) => [b.gone ? 'gone' : +b.age.toFixed(1), b.claimedBy?.data.sp ?? null]),
    tramp: t ? { pos: f(t.pos), landed: t.landed, user: !!t.user } : null, stick: s ? { pos: f(s.pos), flying: !!s.flying, carrier: !!s.carrier, home: !!s.home } : null,
    piles: G.items.poops.map((p) => [p.phase, +p.age.toFixed(1), ...f(p.pos)]), flowers: G.save.flowers, held: G.held?.id ?? null,
    obstacles: (G.obstacles ?? []).map((o) => [...f(o.pos), o.radius]), decor: G.decor.list.map((d) => [d.id, ...f(d.pos), d.solid]) }); })()`;
const until = async (js, ms = 60000) => {
  try { return await gameWait(page, js, ms, 200); } catch (e) {
    console.log(`TIMEOUT waiting for: ${js}`);
    for (let i = 0; i < 3; i++) { console.log('  ' + await page.evaluate(DUMP).catch((x) => String(x))); await page.waitForTimeout(600); } // (wall clock: three looks a moment apart, for the log)
    throw e;
  }
};

// sections (#60): a failure ends its section, not the run; `node tools/smoke.mjs tug toys2` runs only those (the story
// is one section: chapters in order, each opening the park it needs). Seconds per section are printed.
const section = sections(check, process.argv.slice(2), browser);
const T0 = Date.now(); let lapT = T0;
const lap = (name) => { const t = Date.now(); console.log(`--- story: ${name} ${((t - lapT) / 1000).toFixed(0)} s`); lapT = t; };
await section('story', async () => {
// The story (#184 wave 2): what of a child's park needs a real page. It used to play one park from the first egg and check
// everything on the way; its game rules are node tests now (tools/sim/story-*.test.mjs and finger.test.mjs, each failing
// on a mutant of its rule). What stays here is what node cannot see: the boot, a child's fingers on what is drawn, layout
// and rectangles, CSS, pixels, real reloads, the transfer link, the service worker, full screen, a phone held upright, the
// start screen; and the steps that have no node twin yet (the binoculars' handling, the games together).
// Each chapter opens the park it needs (a new game, a save of its own put in localStorage before the page loads, or a
// scenario of dev/scenarios.json) instead of playing up to it. Every wait is on the game's clock, except where a comment
// says it is about the page.
const xy = (js) => state(`(() => { const r = (${js}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const onActor = (i = 0) => state(`(() => { const p = game.actors[${i}].centre().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()`);
const all = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
/** A save of its own in the child's slot, then the game opened on it at w × h (the page left first, so that it really loads). */
const openSave = async (save, w = 1024, h = 768) => {
  await state(`(window.game && (game.persist = () => {}), localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(save))}), localStorage.removeItem('my-dino-photos'), 1)`);
  await page.goto('about:blank');
  await page.setViewportSize({ width: w, height: h });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
};
/** A scenario of dev/scenarios.json, in its own save slot (the child's park is not touched). */
const openTry = (id) => page.goto(`${base}/?try=${id}&${query.slice(1)}`, { waitUntil: 'load' });
/** No running page animation (a pop-in, a slide) on these elements: their rectangles are read after it (the page's own clock). */
const settled = (js) => `(${js}).every((e) => !e.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.effect?.getComputedTiming?.().iterations !== Infinity))`;

// ---- a new game, with a child's fingers: the boot, the egg chosen and cracked by taps on the page, food taken out of the
// drawn tray and given with a touch on the dinosaur (the first buttons and wishes, and every rule of food: story-start)
await page.goto(url, { waitUntil: 'load' });
await until('window.game && window.game.started');
check('game boots and starts', true, `(${await page.evaluate('location.href.split("?")[0]')})`);
if (process.env.SW === '1') {
  await page.evaluate('navigator.serviceWorker.ready.then(() => 1)');
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started');
  check('service worker is in control', await state('!!navigator.serviceWorker.controller'));
}
// squabbles and ouches come when they like: off here
await state('(game.save.settings.ouch = false, 1)');
// first run: eggs to choose from (how many: node), a tap chooses one, three more crack it
await until('game.rewards.phase === "choose"');
check('egg choice appears', await state('game.rewards.eggs.length > 0'));
await page.mouse.click(512, 400);
await until('game.rewards.phase === "crack"');
for (let i = 0; i < 3; i++) { await page.mouse.click(512, 400); await page.waitForTimeout(250); } // (wall clock: a child's taps, a moment apart)
await until('game.actors.length === 1 && game.mode === "play"');
const sp = await state('game.actors[0].data.sp');
check('a baby hatched', !!sp, `(${sp})`);
// hungry (a new game's first wish): its food out of the tray, then a touch on the dinosaur → it eats, the wish is done
// (it stands still meanwhile, and no other wish comes)
await until('game.wishes.list.length === 1 && game.arrivals.length === 0');
const food = await state(`(() => { const W = game.wishes, a = game.actors[0]; W.off = true; for (const w of [...W.list]) W._end(w, false, true);
  a.stop(); a.pos.set(0, 0, -0.2); a.setState('idle'); a.idleFor = 30; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0;
  window.__st = game.save.stars; window.__wd = game.wishes.done; const w = W.start(a, 'food'); w.actT = 1e9; return w.item; })()`);
await state('game.hud._cat("food")');
await page.waitForTimeout(400); // (wall clock: the tray slides open, a page animation)
await page.mouse.click(...await xy(`game.hud.tray.querySelector('.item[data-id="${food}"]')`));
check('a food picture is taken in the hand', await state('game.held?.id') === food && await state('!!document.querySelector(".heldfood")'));
await page.mouse.click(...await onActor());
check('…a touch on the dinosaur gives it to that one', await state('!game.held && game.items.foods.some((f) => f.forActor === game.actors[0])'));
await until('!game.wishes.of(game.actors[0]) && game.wishes.done > window.__wd');
check('…it eats: the wish is done, and a star (how many, and the growth: node)', await state('game.save.stars > window.__st'), `(${await state('JSON.stringify({ stars: game.save.stars - window.__st, done: game.wishes.done - window.__wd })')})`);

// ---- the same park through a real reload (the page thrown away, the game booted from localStorage): a gift box waiting in
// the park, and the park itself (that stars buy gift boxes, never eggs, and a reload in the gift scene: story-park)
await state('(() => { game.usePlace("nest"); game.save.stars = game.starsNeeded + 1; game._checkMeter(); return 1; })()');
await until('game.present && game.present.prop.landed');
const kept = await state('(game.persist(), JSON.stringify({ dinos: game.save.dinos.map((d) => [d.id, d.sp, d.seed]), xp: game.save.dinos.map((d) => d.xp) }))');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started');
await state('(game.wishes.off = true, 1)');
await until('game.present && game.present.prop.landed');
check('an unopened present survives a reload', await state('game.present.kind === "gift" && game.here.pending?.kind === "gift"'), `(${await state('JSON.stringify({ kind: game.present.kind, pending: game.here.pending })')})`);
{ const was = JSON.parse(kept), now = JSON.parse(await state('JSON.stringify({ dinos: game.save.dinos.map((d) => [d.id, d.sp, d.seed]), xp: game.save.dinos.map((d) => d.xp) })'));
  check('progress survives a reload', JSON.stringify(now.dinos) === JSON.stringify(was.dinos) && now.xp.every((x, i) => x >= was.xp[i]) && await state('game.actors.length === 1 && game.decor.has("nest")'), JSON.stringify({ was, now })); }
// the grown-ups' panel: the transfer code drawn on a real canvas, and the version read from the server (version.json)
// (held open: with ?fixed=1 its minute untouched is on the game's clock, hud._now, about 8–15 s of a page at ?fast=8, and
// the two waits below are on the wall clock, up to 15 s each; the step closes it itself)
await state('(game.hud.openParents(), game.hud.sheetAt = Infinity, 1)');
await page.waitForSelector('.qr canvas', { timeout: 15000 }).catch(timedOut('.qr canvas')); // (made a moment later: the link is compressed first)
const qr = await state(`(() => { const c = document.querySelector('.qr canvas'); if (!c) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let ink = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) ink++; return { w: c.width, ink: +(ink / (c.width * c.height)).toFixed(2) }; })()`);
check('transfer QR code is drawn', !!qr && qr.w > 100 && qr.ink > 0.15 && qr.ink < 0.7, JSON.stringify(qr)); // (its dark cells, on white)
await gameWait(page, 'document.querySelector(".version")?.textContent', 15000).catch(timedOut());
check('version is shown to grown-ups', !!(await state('document.querySelector(".version")?.textContent')), `(${await state('document.querySelector(".version")?.textContent')})`);
await state('(game.hud.closeOverlay(), 1)');
// two copies of the game on one device (two tabs; the installed app and a browser tab): one that is behind never writes
// over the newer park, it reloads and shows it (save review: an old tab wrote over the newer park 20 s later)
// (the transfer link of this park is taken first, with two later sights in it: it is opened below)
const sights = await state('(game.sights.arriveNext(), game.sights.arriveNext(), game.save.sights.join())');
const link = await state('import("./src/engine/save.js").then((m) => m.transferLink(game.save))');
const before = await state('game.save.dinos.length');
await Promise.all([page.waitForEvent('load', { timeout: 30000 }), state(`(() => { const s = JSON.parse(localStorage.getItem('my-dino-save-v1')); s.w = 'elsewhere'; s.wishes = 7777; localStorage.setItem('my-dino-save-v1', JSON.stringify(s)); game.persist(); return 1; })()`).catch(() => 0)]).catch(timedOut('the reload of the copy behind'));
await until('window.game && window.game.started');
check('…another copy of the game saved a newer park: this one does not write over it, it reloads and shows it', await state('game.save.wishes >= 7777 && game.actors.length') === before, `(${await state('JSON.stringify({ wishes: game.save.wishes, n: game.actors.length })')})`);
await state('(game.persist = () => {}, localStorage.clear())');
// (the address differs from this page's only in its #… part: the page answers the new hash with a reload of its own
// (main.js, hashchange), so wait for that load, not for the old page's game: the reload would come in the middle of a step)
await Promise.all([page.waitForEvent('load', { timeout: 30000 }), page.goto(link.replace('#', query + '#'), { waitUntil: 'load' })]);
await until('window.game && window.game.started');
check('transfer link restores the park', await state('game.actors.length') === before && await state('game.decor.has("nest")') && await state(`game.save.sights.join() === ${JSON.stringify(sights)}`), `(${sights})`);
lap('a new game, its reloads and the transfer link');

// ---- the binoculars' handling (#138, #136): logic with no node twin yet, in a park of its own (dev/scenarios.json
// "new-sight": a grown T. rex and a Triceratops kid; tools/smoke-binoc.mjs). The later sights (#109) are all game rules:
// tools/sim/sights.test.mjs.
await openTry('new-sight');
await until('window.game && game.started && game.actors.length === 2', 30000);
// (no later sight arrives while the binoculars are handled: the sights' steps set the play clock themselves)
await state('(game.save.settings.ouch = false, game.wishes.off = true, game._checkMeter = () => {}, game.save.playT = -1e9, 1)');
await until('game.mode === "play"', 30000);
await binocSteps({ page, state, until, check });
lap('binoculars');

// ---- two dinosaurs (a T. rex kid and a Triceratops baby) on the page's 1024 × 768
{
  const two = { v: 4, open: all, unlocked: ['look'], intro: 9, wishes: 9, flowers: 5, stars: 0, rewards: 0, playT: 900, dayT: 30, settings: { ouch: false, poop: false },
    dinos: [['trex', 30], ['triceratops', 5]].map(([x, xp], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true })) };
  await openSave(two);
  await state('(game.wishes.off = true, game._checkMeter = () => {}, 1)'); // (no present: none lands meanwhile, and a close-up waits for one, #66)
  // #92: in a close-up the controls stand on the edges: the faces down the left, the tiles down the right, the open pocket
  // beside them, and none of it over the dinosaur's head where the close-up camera is going (the faces, the ring, the other
  // one walking off to watch: story-park)
  await until('game.mode === "play" && game.actors.every((a) => !a.busy && !a.script && !a.frozen)');
  await state('(game.select(game.actors[0], true), game.openVisit(game.actors[0]), 1)');
  await until('game.mode === "visit" && game.visit.actor === game.actors[0] && game.world.camPos.distanceTo(game.world.camFocus.pos) < 0.05', 20000);
  await state('(game.idle = 0, game.hud.openPocket("play"), 1)');
  await until(settled('[game.hud.faces, game.hud.ledge, game.hud.pocket]'), 10000); // (the page's own pop-ins and slides: its clock)
  check('…the faces are on the left edge, the tiles on the right edge, the open pocket beside them, and none of it covers the head (#92)', await state(`(() => {
    const F = game.world.camFocus, a = game.visit.actor, c = game.camera.clone(); c.fov = game.world.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(F.pos); c.lookAt(F.look); c.updateMatrixWorld();
    const p = a.model.boneWorld('head', new (game.camera.position.constructor)()).project(c), x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight;
    const R = [game.hud.faces, game.hud.ledge, game.hud.pocket].map((e) => e.getBoundingClientRect()), near = (r) => x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20;
    const box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round);
    window.__lay = { head: [Math.round(x), Math.round(y)], faces: box(R[0]), rail: box(R[1]), pocket: box(R[2]) };
    return R[0].width > 0 && R[0].right < innerWidth * 0.2 && R[1].left > innerWidth * 0.8 && R[2].width > 0 && R[2].right <= R[1].left && !R.some(near);
  })()`), await state('JSON.stringify(window.__lay)'));
  await state('(game.hud.closeTray(), game.mode === "visit" && game.closeVisit(), 1)');
  await until('game.mode === "play"');
  // (the double tap and the two-finger pat are the browser's on purpose: the real page's pointer events and their timing)
  // a double tap on a dinosaur in the park opens its close-up (#93); one tap is still just a hello
  {
    // (a present the play so far has earned may stand in the park: it is opened first, it is not what is checked here)
    await until('game.mode === "play" && !game.presentFlying && !game.growShow && !game.rewards.active', 60000);
    if (await state('!!game.present')) { await until('game.present.prop.landed', 20000); await state('(game.touched(), game.openPresent(), 1)'); await until('(game.touched(), !game.rewards.active && game.mode === "play")', 90000); }
    await state('(game._checkMeter = () => {}, 1)'); // (held for this step: a present coming down mid-tap would take the tap; restored below) // (touched: the steps before switched on "time stands still", and the gift scene goes on by itself only while he plays)
    await until('game.mode === "play" && !game.present && !game.presentFlying && !game.growShow && !game.rewards.active && game.actors.some((a) => !a.asleep && !a.script && !a.frozen)', 60000);
    // (everybody stands still, and the touch goes where the game's own picking says it reaches that one: another one
    // in front of it, or its middle on screen falling between its legs, made this step fail now and then, #89 helper)
    await state('(window.__la2 = game.learning?.nextAt ?? 0, game.learning && (game.learning.nextAt = 1e9), 1)'); // (no trick is learned meanwhile, #108: a learning moment freezes the one tapped)
    await until('!game.learning?.show', 30000).catch(timedOut());
    const sp = await state('(() => { window.__wo2 = game.wishes.off; game.wishes.off = true; game.hud.closeTray(); for (const x of game.actors) if (!x.frozen && !x.script) { x.stop(); x.setState(x.asleep ? x.state : "idle"); x.idleFor = 60; } const free = (x) => !x.asleep && !x.script && !x.frozen, onPark = (x) => { const c = x.centre().project(game.camera); return document.elementFromPoint((c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight) === game.canvas; }; const a = game.actors.find((x) => free(x) && onPark(x)) ?? game.actors.find(free); a.data.ouch = null; game.wishes.quiet(a); return a.data.sp; })()'); // (its ouch and a wish it already had go too: a wash, teeth, trick or hat wish turns one tap into the close-up (#135), the full suite of 29 Dec) // (one not standing behind a button)
    const who = `game.actors.find((x) => x.data.sp === ${JSON.stringify(sp)})`;
    await advance(page, 0.5);
    // (the rhythms that must not open it, one tap, a pat with two fingers, tap-tap-tap, a double tap straight after a tap and
    // 3 taps a second, are node's: tools/sim/doubletap.test.mjs, 8 seeds × 6 rhythms on an exact clock; here they raced the
    // page's frames on a busy machine, #197. One real double tap stays: the page's own pointer events, end to end.)
    // (the taps are fired inside the page on a clock that is moved on by hand (performance.now plus an offset that only grows): in software WebGL a frame
    // can take 700 ms, so taps timed with setTimeout or the mouse land far apart)
    // (who opens a close-up during these taps, and from where: printed with the result. A bump from a squabble meanwhile is a
    // way in of its own, a tap on a sore one goes straight to the close-up: cleared before each rhythm, it is not what is tested)
    await state(`(() => { window.__arm = []; let v = game._visitDue; Object.defineProperty(game, '_visitDue', { configurable: true, get: () => v, set: (x) => { if (x) window.__arm.push({ at: Math.round(performance.now()), last: game._dinoTap && { t: Math.round(game._dinoTap.t), calm: game._dinoTap.calm, sp: game._dinoTap.a?.data.sp }, by: new Error().stack.split('\\n').slice(2, 4).map((l) => l.trim()).join(' < ') }); else if (v) { const a = v.a; window.__arm.push({ cleared: Math.round(performance.now()), due: Math.round(v.at), sp: a?.data.sp, mode: game.mode, held: !!game.held, asleep: !!a?.asleep, script: a?.script ? (a.script.soft ? 'soft' : 'hard') : null, removed: !!a?.removed, by: new Error().stack.split('\\n').slice(2, 4).map((l) => l.trim()).join(' < ') }); } v = x; } }); return 1; })()`); // (and when it is called off or opened, and in what state: an armed one that never opened, #125)
    await state('(window.__ov = [], window.__ov0 ??= game.openVisit, game.openVisit = function (x) { window.__ov.push([x?.data.sp ?? null, game.mode, new Error().stack.split("\\n").slice(2, 5).map((l) => l.trim().replace(/^at /, "").replace(/https?:[^)]*\\/src\\//, "")).join(" < ")]); return window.__ov0.call(this, x); }, 1)');
    const taps = async (gaps) => { await state(`(() => { game.squabble?.cancel(); const I = game.items; for (const b of I.bubbles) { b.gone = true; game.scene.remove(b.sprite); } I.bubbles = []; I.clearPoops(); for (const f of I.foods) f.consume(); I.foods = []; game._clearHeld?.(); /* (a bubble, a pile or food in front of it takes the first tap, and the next two were a fresh double tap) */ for (const x of game.actors) { x.data.ouch = null; const w = game.wishes.of(x); if (w) game.wishes._end(w, false, true); } const el = game.canvas, [x, y] = ${JSON.stringify(at)}, real = window.__pn ??= performance.now.bind(performance);
      performance.now = () => real() + (window.__off ?? 0); const wait = (ms) => { window.__off = (window.__off ?? 0) + ms; };
      const ev = (type) => el.dispatchEvent(new PointerEvent(type, { pointerId: 31, clientX: x, clientY: y, bubbles: true, isPrimary: true, pointerType: 'touch' }));
      ev('pointerdown'); wait(40); ev('pointerup'); for (const g of ${JSON.stringify(gaps)}) { wait(g); ev('pointerdown'); wait(40); ev('pointerup'); } wait(400); return 1; })()`); await page.waitForTimeout(1200); return state('game.mode'); }; // (wall clock: the taps above are timed on the clock, and so is the answer)
    // (aim at the dinosaur now, and the others hold still until the double tap has landed: a Triceratops walked in between
    // the aim and the tap once, #125)
    await state(`(() => { const w = ${who}; window.__held = game.actors.filter((a) => a !== w && !a.frozen); window.__held.forEach((a) => { a.frozen = true; }); return 1; })()`);
    const at = await state(`(() => { const a = ${who}, c = a.centre().project(game.camera), x0 = (c.x + 1) / 2 * innerWidth, y0 = (1 - c.y) / 2 * innerHeight;
      for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, -28], [0, 12], [20, -20], [-20, -20]]) if (document.elementFromPoint(x0 + dx, y0 + dy) === game.canvas && game._pickActor(game._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy];
      return [x0, y0]; })()`);
    await taps([120]); // (a real double tap, on the same clock: two mouse clicks 120 ms apart arrived more than 450 ms apart on a busy machine)
    await until('game.mode === "visit"', 8000).catch(timedOut());
    const opened = await state('JSON.stringify(window.__ov)');
    await state('((window.__held ?? []).forEach((a) => { a.frozen = false; }), window.__held = null, 1)');
    await state('(game.openVisit = window.__ov0, game.learning && (game.learning.nextAt = window.__la2), 1)');
    check('a real double tap on a dinosaur opens its close-up (#98; one tap, a pat with two fingers and tap-tap-tap do not: node, doubletap.test.mjs)', await state(`game.mode === "visit" && game.visit.actor === ${who}`), JSON.stringify({ mode: await state('game.mode'), sp, at, with: await state('game.visit.actor ? [game.visit.actor.data.sp, game.actors.indexOf(game.visit.actor), game.actors.filter((x) => x.data.sp === "trex").length] : null'), opened: await state('JSON.stringify(window.__ov)'), armed: await state('JSON.stringify(window.__arm)'), why: await state(`({ wish: game.wishes.of(${who})?.kind ?? null, ouch: ${who}.data.ouch ?? null, present: !!game.present, pf: !!game.presentFlying, rw: game.rewards.active, gs: !!game.growShow, night: game.night, visit: game.save.open.visit, under: document.elementFromPoint(${at[0]}, ${at[1]})?.className?.baseVal ?? document.elementFromPoint(${at[0]}, ${at[1]})?.className })`) }));
    await state('(game.closeVisit(), game.wishes.off = window.__wo2, delete game._checkMeter, 1)');
    await until('game.mode === "play"');
  }

  // full screen on and off (owner, December 2026): a button in the park; a tap switches it on (owner, after the areas:
  // "i don't think we need a long press to enter only to exit"), and only a press held for about a second switches it off
  // (a tap then does nothing but a hint); on the start screen a plain tap both ways (#91)
  {
    const fs = () => state('!!document.fullscreenElement');
    const at = await state('(() => { const r = game.hud.fullBtn.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })()');
    if (at) {
      await page.mouse.click(...at);
      const on = await gameWait(page, '!!document.fullscreenElement', 5000).then(() => true, () => false);
      await page.mouse.click(...at); await page.waitForTimeout(600); // (wall clock: the page leaves full screen)
      const stays = await fs();
      // (wall clock: a long press is timed on the clock, engine/screen.js holdToAct, 1.3 s; it switches off while the finger is still down)
      // (the browser takes a moment to leave full screen once asked – about 0.8 s headless: the finger stays down until it has, up to 4 s)
      await page.mouse.move(...at); await page.mouse.down();
      const offHeld = await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 4000, polling: 100 }).then(() => true, () => false); await page.mouse.up();
      const off = await gameWait(page, '!document.fullscreenElement', 5000).then(() => true, () => false);
      check('full screen: a tap on its button switches it on; a tap does not switch it off, a long press does (when its ring is full, before the finger lifts)', on && stays && off && offHeld, JSON.stringify({ on, stays, off, offHeld }));
    } else check('full screen: the park has its button', false, '(no button)');
  }

  // a grown-up's hold (owner, 23 Dec 2026: "not clear when you pressed long enough … my thumb covers the entire button"): a
  // ring well outside the gear, twice its size, fills while it is held (the hold itself – the ring running back when let go
  // early, the hint in words, a finger that slides away, the page opening the moment it is full: story-time). On the wall
  // clock: the press and the ring are the page's own.
  const g = await state('(() => { game.hud.closeOverlay(); const r = game.hud.gearBtn.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; })()');
  // (the ring's fade-in is a 0.15 s CSS transition on the page's animation clock, which moves only when the page draws a
  // frame: CI's software WebGL draws one about a second apart, and every full CI run of 30 Dec 2026 read opacity 0 (once
  // 0.74), also after waiting 1 s. So the fade is finished here by hand (the Web Animations API) and what is read is
  // where the page's own style puts the ring while it is held; the fill is the page's own timer, not a CSS animation)
  await page.mouse.move(g[0], g[1]); await page.mouse.down(); await page.waitForTimeout(200);
  const mid = await state(`(() => { const b = game.hud.gearBtn, h = b.querySelector('.hold'); h.getAnimations().forEach((a) => a.finish()); const r = h.getBoundingClientRect(); return { holding: b.classList.contains('holding'), seen: +getComputedStyle(h).opacity, wide: +(r.width / ${g[2]}).toFixed(2), open: !game.hud.overlay.classList.contains('hidden') }; })()`);
  await page.mouse.up(); await page.waitForTimeout(500); // (the ring runs back)
  check('the grown-ups\' gear: held, a ring twice its size fills round it, in plain sight (the hold itself: node)', mid.holding && mid.wide > 2 && mid.seen > 0.9 && !mid.open, JSON.stringify(mid));
  await state('(game.hud.closeOverlay(), 1)');
}
lap('two dinosaurs');

// ---- they play together (#21): tag, follow the leader, joining with a tap, and everything that lets go of a game: logic
// with no node twin yet, in a park of its own (dev/scenarios.json "play-together"; tools/smoke-together.mjs)
await openTry('play-together');
await until('window.game && game.started && game.actors.length === 3', 30000);
await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
await until('game.mode === "play" && game.actors.every((a) => !a.frozen)', 30000);
await togetherSteps({ page, state, until, check });
lap('games together');

// ---- a shower on a tablet (1180 × 820): the clouds hang across the top of the screen, and a wish is always seen below them
// (review of #74: on a tablet a Brachiosaurus' bubble used to vanish behind them), in the park and in a close-up; then the
// watering can, touched where it is drawn (the rain over the picture, puddles, the wash and the garden: story-play)
{
  const three = { v: 4, wishes: 9, intro: 9, open: { food: true, visit: true, toys: true }, settings: { ouch: false, poop: false },
    dinos: [['triceratops', 30], ['brachiosaurus', 40], ['ankylosaurus', 10]].map(([sp, xp], i) => ({ id: i + 1, sp, seed: i + 3, xp, in: true })) };
  await openSave(three, 1180, 820);
  await until('game.actors.length === 3');
  await state('(game.persist = () => {}, game.wishes.off = true, game.weather.rainT = 1e9, game.garden.dryT = 1e9, 1)');
  await until('game.mode === "play" && game.actors.every((a) => !a.busy && !a.script)');
  // (each bubble: the top of its circle and its bottom on the screen, against the bottom of the cloud band)
  const seen = (only) => `(() => { const cam = game.camera, e = cam.matrixWorld.elements, up = new (cam.position.constructor)(e[4], e[5], e[6]), band = game.weather.band.getBoundingClientRect().bottom;
    const px = (v) => [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
    const bs = game.fx.bubbles.filter((b) => b.age > 0.4 && (!${only} || b.actor === game.visit.actor)).map((b) => { const s = b.s.scale.y, t = px(b.s.position.clone().addScaledVector(up, s * 0.46).project(cam)), o = px(b.s.position.clone().addScaledVector(up, -s * 0.5).project(cam));
      return { sp: b.actor.data.sp, top: Math.round(t[1]), bottom: Math.round(o[1]), x: Math.round(t[0]) }; });
    window.__seen = { band: Math.round(band), mode: game.mode, bs };
    return bs.length === (${only} ? 1 : 3) && bs.every((b) => b.top >= band - 1 && b.bottom - b.top > 20 && b.bottom <= innerHeight && b.x > 0 && b.x < innerWidth); })()`;
  await state('(() => { for (const a of game.actors) { const w = game.wishes.start(a, "food"); if (w) { w.ttl = 1e9; w.actT = 1e9; } } return game.weather.start("test"); })()');
  await until('game.weather.raining && game.weather.slide === 1 && game.fx.bubbles.length === 3', 60000); // (slide: the band's own clock, not a CSS transition)
  await state('(game.weather.shower.t = 0, 1)'); // (the shower holds while this is looked at)
  check('a rain shower: clouds across the top of the screen (#74; the rain over the whole picture: node)', await state('(() => { const W = game.weather, r = W.band.getBoundingClientRect(); window.__band = [r.left, r.right, r.height].map(Math.round); return W.band.classList.contains("on") && r.left <= 0 && r.right >= innerWidth && r.height > innerHeight * 0.08; })()'), await state('JSON.stringify(window.__band)'));
  check('a wish is always seen: in a shower every bubble keeps below the clouds, a Brachiosaurus\' too (review of #74)', await state(seen(false)), await state('JSON.stringify(window.__seen)'));
  await state('(game.weather.shower.t = 0, game.openVisit(game.actors.find((a) => a.data.sp === "brachiosaurus")), 1)');
  await until('(game.weather.shower && (game.weather.shower.t = Math.min(game.weather.shower.t, 2)), game.mode === "visit" && game.weather.lift > 0.95)', 60000);
  await until('(game.weather.shower.t = Math.min(game.weather.shower.t, 2), game.fx.bubbles.length === 3 && game.fx.bubbles.every((b) => b.age > 0.4))', 20000);
  check('…and in its close-up', await state(seen(true)), await state('JSON.stringify(window.__seen)'));
  await state('(game.closeVisit(), game.weather.clear(), game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), 1)');
  await until('game.mode === "play" && !game.weather.shower');
  // a flower bed hangs its heads: the watering can comes up beside it; one touch on it where it is drawn, after its pop-in
  // (a touch in its first moments finds nothing to hit; CI was that quick)
  await state('(window.__bed = game.decor.add("flowerbed", new (game.camera.position.constructor)(0.6, 0, game.world.bounds.rz * 0.35)), game._decorChanged(), 1)');
  await until('window.__bed.pop > 0.95');
  await state('(game.garden.thirsty && (game.garden._droop(game.garden.thirsty, 0), game.garden.thirsty = null), game.garden.wilt({ kind: "bed", it: window.__bed }), 1)');
  await until('!game.hud.can.hidden', 20000); // (the page's own: a button shown)
  await until('game.hud.can.getAnimations().every((a) => a.animationName !== "arrive" || a.playState === "finished")', 10000);
  const [cx, cy] = await xy('game.hud.can');
  await page.mouse.click(cx, cy);
  check('the watering can beside the thirsty flowers: one touch on it, where it is drawn, and it flies over and pours', await state('!!game.garden.pour'), await state(`JSON.stringify({ at: [${Math.round(cx)}, ${Math.round(cy)}], el: document.elementFromPoint(${cx}, ${cy})?.className ?? null, thirsty: !!game.garden.thirsty, mode: game.mode })`));
}
lap('a shower on a tablet');

// ---- places on a phone held sideways (844 × 390): a park of seven from before the areas, four in the valley and three in
// the beach that opened for them. What is on the screen: the windows down the left edge, the whistle beside the door, the
// hand at a window, four windows in one column, the CSS that hides them at night; and a real reload in another place (who
// lives where, the trips, the whistle's calls, the nest's window and the album's look: story-areas)
{
  const sps = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor'];
  const xps = [120, 90, 60, 40, 25, 85, 30]; // (nobody is a baby, and one species is left: a nest is due as soon as there is room for it)
  const seven = { v: 4, open: all, unlocked: ['look', 'roarrock', 'ferns', 'log'], intro: 9, theme: 'valley', settings: { ouch: false, poop: false },
    dinos: sps.map((x, i) => ({ id: i + 1, sp: x, seed: i + 3, xp: xps[i], in: true, since: 1000 + i })) };
  await openSave(seven, 844, 390);
  await state('(game.wishes.off = true, game._checkMeter = () => {}, 1)'); // (the nest comes when this chapter wants it)
  const where = 'JSON.stringify({ area: game.save.area, park: game.actors.map((a) => a.data.sp), lives: game.save.dinos.map((d) => d.sp + ":" + d.area), wins: [...document.querySelectorAll(".areas .win")].map((w) => w.dataset.area + (w.classList.contains("cur") ? "*" : "")), travelling: !!game.travelling })';
  // (an older park: the whistle arrives a second after it opens, Game._whistleDue)
  await until('game.save.open.whistle === true && game.arrivals.length === 0', 20000);
  await until(settled('[document.querySelector(".areas"), game.hud.whistle]'), 10000); // (their pop-ins: the page's clock)
  check('a window for each area down the left edge, each at least 50 px (which, and the one he is in: node)', await state('(() => { const w = [...document.querySelectorAll(".areas .win")]; return w.length === 2 && w.every((x) => x.getBoundingClientRect().width >= 50 && x.getBoundingClientRect().left < 120); })()'), await state(where));
  check('the whistle stands beside the door (that it has come: node)', await state('(() => { const r = game.hud.whistle.getBoundingClientRect(); return r.width > 0 && r.left > game.hud.door.getBoundingClientRect().right; })()'), await state('JSON.stringify([game.hud.whistle.getBoundingClientRect(), game.hud.door.getBoundingClientRect()].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)))'));
  // the whistle is the park's, by day: not at night, not in a close-up (the way the room is drawn)
  const hid = await state(`(() => { const R = game.hud.root, n = R.dataset.night, m = R.dataset.mode, out = {};
    R.dataset.night = '1'; out.night = getComputedStyle(game.hud.whistle).display; R.dataset.night = n;
    R.dataset.mode = 'visit'; out.visit = getComputedStyle(game.hud.whistle).display; R.dataset.mode = m; out.day = getComputedStyle(game.hud.whistle).display; return out; })()`);
  check('…the whistle sleeps at night and is not in a close-up', hid.night === 'none' && hid.visit === 'none' && hid.day !== 'none', JSON.stringify(hid));
  // the nest: the valley is full, the beach has room: the nest waits in the beach's window, and the hand points at that
  // window where it is drawn (owner, after the areas: it keeps reminding until he has found a waiting nest three times)
  await state('(game.save.stars = 0, game._updateMeter(), delete game._checkMeter, game._checkMeter(), 1)'); // (an empty meter: this is about the nest, not a gift box)
  await until('game.save.areas.beach?.pending?.kind === "egg"', 10000);
  await gameWait(page, "document.querySelector('.areas .win[data-area=beach]')?.classList.contains('nest')", 5000).catch(timedOut()); // (it flies into the window first)
  const remind = await state(`(() => { const C = game.coach; C.hide(); C.ready(); delete game.save.learn.nest; game.save.learn.whistle = 2; C.log.length = 0; // (he has blown the whistle before: its own hand, new here, would come first)
    for (let i = 0; i < 400 && !C.log.some((e) => e.skill === 'nest'); i++) game.step(0.05); // (20 s: another hand that ranks higher may come first, then the gap between hands)
    const L = C.log.find((e) => e.skill === 'nest'), w = document.querySelector(".areas .win[data-area=beach]").getBoundingClientRect();
    return { shown: !!L, key: L?.key, at: L && [Math.round(L.x), Math.round(L.y)], win: [w.left, w.top, w.right, w.bottom].map(Math.round), near: !!L && L.x > w.left && L.x < w.right && L.y > w.top && L.y < w.bottom, before: C.log.filter((e) => e.skill !== 'nest').map((e) => e.skill), open: game.hud.open, present: !!game.present, free: game.director.free('coach') }; })()`);
  check('a nest waiting in another place\'s window: the hand points at that window, where it is drawn (when and how often: node)', remind.shown && remind.near, JSON.stringify(remind));
  // four places on a phone held sideways: the windows shrink to stay in one column above the door (owner: "how this menu scale")
  await state('(game._checkMeter = () => {}, game.applyUnlock("snow"), 1)');
  await gameWait(page, "document.querySelectorAll('.areas .win').length === 3", 5000).catch(timedOut());
  await state('(game.applyUnlock("desert"), 1)');
  // (the fourth window pops in with a page animation: read the sizes once no window animates any more, not after a fixed
  // 1.2 s: on a slow CI runner the new one was still mid-bounce, 86 px and shifted left, nightly 24 Dec 2026)
  await page.waitForFunction(() => { const w = [...document.querySelectorAll('.areas .win')]; return w.length === 4 && !w.some((x) => x.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)); }, null, { timeout: 15000 }).catch(timedOut('four windows'));
  const col = await state(`(() => { const w = [...document.querySelectorAll(".areas .win")].map((x) => x.getBoundingClientRect()), d = game.hud.door.getBoundingClientRect();
    return { n: w.length, sizes: w.map((r) => Math.round(r.width)), lefts: [...new Set(w.map((r) => Math.round(r.left)))], bottom: Math.round(Math.max(...w.map((r) => r.bottom))), door: Math.round(d.top) }; })()`);
  check('…four places on a phone: four windows of at least 50 px in one column, above the door', col.n === 4 && col.sizes.every((x) => x >= 50) && Math.max(...col.lefts) - Math.min(...col.lefts) <= 2 && col.bottom <= col.door, JSON.stringify(col));
  // a trip to the beach, where a grown-up learns a trick, then a real reload: the game opens in the place he was in, with
  // whoever lives there, and the tricks are kept, twinkle and all (the learning itself: story-play-saves)
  await state('(game.goToArea("beach"), 1)');
  await until('game.save.area === "beach" && !game.travelling && !document.querySelector(".iris-shield")', 20000); // (the trip ends on the game's clock under ?fixed=1: 1.12 s, hud.iris)
  // (a grown-up there learns what it has left to learn, at most two: the T. rex has one, flop)
  const learnt = await state(`import("./src/dino/tricks.js").then((T) => { const a = game.actors.find((x) => x.stage === 2 && !x.removed); if (!a) return null;
    game.learning.nextAt = 1e9; game.reward(a, 'test', 70, 0); const kinds = T.learnsOf(a.spec).slice(0, 2); for (const k of kinds) game.learning.learned(a, k);
    game.persist(); return { id: a.data.id, sp: a.data.sp, kinds, tricks: T.knownTricks(a.spec, a.data).join(), trickNew: a.data.trickNew, learn: a.data.learn }; })`);
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started');
  check('a reload opens in the area he was in, with its dinosaurs', await state('game.save.area === "beach" && game.world.themeId === "beach" && game.actors.length === game.livesIn("beach").length && game.actors.length >= 3 && game.save.dinos.length === 7'), await state(where));
  const back = await state(`import("./src/dino/tricks.js").then((T) => { const a = game.actors.find((x) => x.data.id === ${learnt?.id ?? -1}); return a && { tricks: T.knownTricks(a.spec, a.data).join(), trickNew: a.data.trickNew, learn: a.data.learn }; })`);
  check('…a reload keeps every trick it learned, and the twinkle', !!learnt && !!back && learnt.kinds.length > 0 && learnt.kinds.every((k) => back.tricks.split(',').includes(k)) && back.tricks === learnt.tricks && back.trickNew === learnt.kinds.at(-1) && back.learn >= 70, JSON.stringify({ learnt, back }));
  // night: the windows and the album's button sleep (CSS; that nobody travels in the dark and an open album closes: node)
  await state('(game.wishes.off = true, game.setNight(true), 1)'); await advance(page, 1);
  const dark = await state('({ wins: getComputedStyle(document.querySelector(".areas")).display, album: getComputedStyle(game.hud.albumBtn).display })');
  check('at night the windows are gone', dark.wins === 'none', JSON.stringify(dark));
  check('at night the album\'s button is gone', dark.album === 'none', JSON.stringify(dark));
  await state('(game.setNight(false), 1)'); await advance(page, 1);
  const day = await state('({ wins: getComputedStyle(document.querySelector(".areas")).display, album: getComputedStyle(game.hud.albumBtn).display })');
  check('…in the morning they are back', day.wins !== 'none', JSON.stringify(day));
  check('…in the morning the album\'s button is back', day.album !== 'none', JSON.stringify(day));
}
lap('places on a phone');

// ---- the camera in the close-up (#19), on a phone held sideways: a real tap takes a photo (a JPEG) of the dinosaur there,
// the album opens over the close-up with it in that dinosaur's card, it survives a reload, and the save always wins the
// storage (one at a time, the grown-ups' panel, a photo of another dinosaur: story-areas)
{
  const three = { v: 4, open: all, unlocked: ['look', 'cowboy'], intro: 9,
    settings: { ouch: false, poop: false }, dinos: [['trex', 60, 'cowboy'], ['triceratops', 30, null], ['stegosaurus', 10, null]].map(([x, xp, hat], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true, since: 1000 + i, outfit: { hat, eyes: null, neck: null } })) };
  await openSave(three, 844, 390);
  await state('(game.wishes.off = true, 1)');
  check('the camera is not in the park', await state('getComputedStyle(game.hud.camBtn).display === "none"'));
  await state('(game.openVisit(game.actors.find((a) => a.data.sp === "trex")), 1)');
  await until('game.mode === "visit" && getComputedStyle(game.hud.camBtn).display !== "none" && !game.hud.camBtn.getAnimations().some((a) => a.playState === "running" && a.animationName === "arrive")', 10000);
  check('…in the close-up the camera is there, and the album book too (their CSS; that the camera beckons: node)', await state('getComputedStyle(game.hud.camBtn).display !== "none" && getComputedStyle(game.hud.albumBtn).display !== "none"'));
  const press = async (sel) => page.mouse.click(...await state(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`)); // (a beckoning button never stands still for page.click)
  await state('(() => { window.__prints = 0; const o = game.hud.photoTaken.bind(game.hud); game.hud.photoTaken = (s, d) => { window.__prints++; window.__shot = s; return o(s, d); }; })()');
  await press('.round.camera');
  await until('window.__prints === 1', 10000);
  const shot = '(async () => { (await import("./src/engine/photos.js")).flushPhotos(); /* (written a moment after the click: here at once) */ return JSON.stringify((() => { const s = JSON.parse(localStorage.getItem("my-dino-photos") || "null"); const p = s?.p?.["1"]; return { kept: Object.keys(s?.p ?? {}), sp: p?.sp, kb: p ? Math.round(p.src.length / 1024) : 0, jpeg: !!p?.src.startsWith("data:image/jpeg;base64,"), print: !!document.querySelector(".print"), soft: game.hud.flashEl.classList.contains("soft") }; })()); })()';
  const got = JSON.parse(await state(shot));
  check('…a tap takes a photo of that dinosaur: a soft flash, the print flies to the album, and the photo is kept (a JPEG of a few dozen KB)', got.kept.join() === '1' && got.sp === 'trex' && got.jpeg && got.kb > 3 && got.kb < 150 && got.print && got.soft, JSON.stringify(got));
  await page.waitForTimeout(300); // (wall clock: the camera's flash, a page animation)
  await press('.round.album');
  await until(`document.querySelectorAll(".overlay .card").length === ${N_SPECIES}`, 10000);
  check('…the album opens over the close-up, and the photo fills the T. rex card', await state('game.mode === "visit" && game.hud.albumOpen && document.querySelectorAll(".overlay .card.photo").length === 1 && document.querySelector(".overlay .card.photo").dataset.sp === "trex" && document.querySelector(".overlay .card.photo img").src === window.__shot'));
  await state('(game.hud.closeOverlay(), game.closeVisit(), game.persist(), 1)');
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started');
  await state('(game.hud.openAlbum(), 1)');
  await until(`document.querySelectorAll(".overlay .card").length === ${N_SPECIES}`, 10000);
  check('…the photo survives a reload', await state('document.querySelector(".overlay .card.photo")?.dataset.sp === "trex"'));
  await state('(game.hud.closeOverlay(), 1)');
  // the save always wins the storage (review of #19): fill the device's storage to the brim, then the save grows; it
  // must still be written (the photo makes way, and is still shown this visit); and a new photo does not take the last room
  const full = await state(`(async () => {
    const P = await import('./src/engine/photos.js'), S = await import('./src/engine/save.js');
    P.flushPhotos();
    const had = !!localStorage.getItem('my-dino-photos');
    let n = 0; const fill = []; // (chunks of shrinking size until nothing more fits)
    for (let size = 1 << 21; size >= 256; size >>= 1) { for (;;) { try { localStorage.setItem('smoke-fill-' + n, 'x'.repeat(size)); fill.push('smoke-fill-' + n++); } catch { break; } } }
    game.save.pad = 'y'.repeat(5000); // (a save that has grown, by less than the photo frees)
    const wrote = S.storeSave(game.save);
    const stored = JSON.parse(localStorage.getItem('my-dino-save-v1')).pad?.length === 5000;
    const shown = !!P.photoOf(game.save.dinos[0]), slot = !!localStorage.getItem('my-dino-photos');
    delete game.save.pad;
    // a new photo while the storage is full: shown, but not written (no room left for the save to grow)
    P.storePhoto(game.save.dinos[1], 'data:image/jpeg;base64,' + 'B'.repeat(3000), 5000); P.flushPhotos();
    const second = !!P.photoOf(game.save.dinos[1]) && !(localStorage.getItem('my-dino-photos') ?? '').includes('BBBB');
    for (const k of fill) localStorage.removeItem(k);
    S.storeSave(game.save);
    return { had, wrote, stored, shown, slot, second };
  })()`);
  check('…storage full: the save is still written (the photo made way, and is still shown this visit); a new photo does not take the last room', full.had && full.wrote && full.stored && full.shown && !full.slot && full.second, JSON.stringify(full));
  await state('import("./src/engine/photos.js").then((m) => (m.clearPhotos(), 1))');
}
await page.setViewportSize({ width: 1024, height: 768 });
lap('the camera');

// phones are played sideways (#84): held upright, a picture of a phone turning covers the park (no words) and the
// game waits behind it; turned sideways it goes on from the same moment. (A phone of its own: a touch screen.)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, screen: { width: 390, height: 844 } });
  const ph = await ctx.newPage();
  const errs = []; ph.on('pageerror', (e) => errs.push(e.message));
  await ph.goto(url, { waitUntil: 'load', timeout: 90000 }); // (a fresh context loads every module again: 30 s ran out once on a busy CI runner, nightly 24 Dec 2026)
  await gameWait(ph, 'window.game && game.started', 30000);
  await ph.waitForTimeout(1500); // (wall clock on purpose: the park must not move on while the phone is held upright)
  const up = await ph.evaluate(() => ({ shown: !document.getElementById('turn').hidden, words: document.getElementById('turn').textContent.trim().length, t0: game.time }));
  await ph.waitForTimeout(1500); // (wall clock on purpose: as above)
  const t1 = await ph.evaluate(() => game.time);
  check('a phone held upright: a picture of a phone turning covers the park (no words), and time stands still', up.shown && up.words === 0 && t1 === up.t0, JSON.stringify({ ...up, t1 }));
  await ph.setViewportSize({ width: 844, height: 390 });
  const went = await gameWait(ph, 'document.getElementById("turn").hidden && game.time > ' + up.t0, 15000).then(() => true, () => false);
  check('…turned sideways: the picture goes and the park goes on from the same moment', went && errs.length === 0, JSON.stringify({ errs, t: await ph.evaluate(() => game.time), turned: await ph.evaluate(() => game.turned) }));
  await ctx.close();
}

// ---- phones (#70): a park of three grown-ups on a phone held sideways is no longer three big animals in a small field: the
// biggest takes no more than about a third of the width and the park takes the lawn that leaves, with the real insets;
// a turn at night; a wish bubble and a badge in a close-up under the real name band; a bubble's tail as drawn; the door's
// CSS while a present waits (the steeper look, the tablet, the long one and the baby, the way back, the binoculars and the
// close-up turned with the phone, the presents and the close-up door: story-phone; the finger's floor: finger.test.mjs)
{
  const three = { v: 4, open: all, unlocked: ['look', 'roarrock', 'sunrock'], intro: 9, // (the grown-ups have their favourite things)
    settings: { ouch: false, poop: false }, dinos: [['trex', 120], ['triceratops', 25], ['stegosaurus', 90]].map(([x, xp], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true, since: 1000 + i })) };
  await openSave(three, 844, 390);
  await until('game.actors.length === 3');
  await state('(game.wishes.off = true, game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), 1)');
  // (a present waiting is the thing to do, and no close-up opens meanwhile (#66): a grown-up's favourite thing can be one)
  const noPresent = async () => { // (opened and its reward scene over; a grow-up show over too)
    await until('!game.growShow', 90000);
    if (await state('!!game.present || !!game.presentFlying')) { await until('game.present && game.present.prop.landed', 20000); await state('game.openPresent()'); await until('!game.rewards.active && game.mode === "play"', 90000); }
  };
  await advance(page, 6); await noPresent();
  // (measured with the park's own camera, wherever the eased one is right now)
  const frame = `(() => { const W = game.world, c = game.camera.clone(); c.fov = W.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(W.camBase); c.lookAt(W.camLook); c.updateMatrixWorld();
    const big = game.actors.reduce((m, a) => Math.max(m, a.model.dims.length * a.model.scale), 0), p = (x) => W.camLook.clone().setY(0).setX(x).project(c).x;
    return { rx: +W.bounds.rx.toFixed(2), rz: +W.bounds.rz.toFixed(2), wide: +((p(big / 2) - p(-big / 2)) / 2).toFixed(2), pitch: +Math.atan2(W.camBase.y - W.camLook.y, W.camBase.z - W.camLook.z).toFixed(2) }; })()`;
  const f = await state(frame);
  check('a phone held sideways: three grown-ups leave room to play (the biggest is at most a third of the width, the park takes the lawn; the steeper look: node)', f.wide <= 0.31 && f.rx >= 7.5, JSON.stringify(f));
  // at night only the sun shows: the ledge's height is worked out from the tile size, so a turn at night does not hide the park under the ledge in the morning
  await page.setViewportSize({ width: 390, height: 844 }); await until('game.world.view.width === 390');
  await state('game.setNight(true)');
  await page.setViewportSize({ width: 844, height: 390 }); await until('game.world.view.width === 844');
  await state('game.setNight(false)');
  await page.waitForTimeout(900); // (wall clock: the ledge comes back, page layout)
  const ins = await state('JSON.stringify({ used: game.world.view.inset, now: game.hud.bottomInset })');
  check('a turn at night: in the morning the park sits above the ledge as it is now', Math.abs(JSON.parse(ins).used - JSON.parse(ins).now) <= 1, ins);

  // a thought bubble stays with its dinosaur whatever the camera does (#67), at a size that fits a phone
  const bub = `(() => { const a = game.visit.actor, b = game.fx.bubbles.find((x) => x.actor === a); if (!b) return null; const h = a.bubbleAnchor().project(game.camera), s = b.s.position.clone().project(game.camera);
    const W = innerWidth, H = innerHeight, px = (v) => [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H], [hx, hy] = px(h), [sx, sy] = px(s);
    const perM = H / (2 * game.camera.position.distanceTo(b.s.position) * Math.tan(game.camera.fov * Math.PI / 360)); return { d: Math.round(Math.hypot(sx - hx, sy - hy)), size: Math.round(b.s.scale.x * perM), short: Math.min(W, H) }; })()`;
  await noPresent(); // (one may have come meanwhile: it comes first, #66)
  await state('(game.save.stars = 0, 1)');
  await state('(() => { const a = game.actors.find((x) => !x.asleep); game.wishes.off = false; game.wishes.start(a, "cuddle"); game.wishes.off = true; game.select(a, false); game.openVisit(a); })()'); // (a wish the close-up answers: a sleepy one rests there, without its bubble, #135)
  await page.waitForTimeout(300); // (wall clock: half way, the camera still on its way to the close-up)
  const mid = await state(bub);
  await until('game.mode === "visit" && game.world.camPos.distanceTo(game.world.camFocus.pos) < 0.05', 20000);
  await page.waitForTimeout(300); // (a few frames for the bubble to be placed where the camera now is)
  const end = await state(bub);
  check('in a close-up the wish bubble stays beside the head, while the camera moves and after (#67)', mid && end && mid.d < 0.45 * mid.short && end.d < 0.45 * end.short && end.size <= 0.25 * end.short && end.size >= 50, JSON.stringify({ mid, end }));
  await state('game.closeVisit()');
  { // a badge (the cross cloud of a squabble; the heart over one he kept is hidden in a close-up by Keep) in the T. rex's close-up on a short screen: beside its head, not on its eyes (#82)
    await noPresent();
    // (the tallest one awake: its head is the one that comes under the faces; who is in the park by now depends on the presents
    // opened so far, and the night a few steps back may still have some asleep)
    await until('game.actors.some((x) => !x.asleep && !x.removed && x.stage === 2)', 30000);
    const opened = await state('(() => { const a = game.actors.filter((x) => !x.asleep && !x.removed).reduce((m, x) => (x.model.dims.height * x.model.scale > m.model.dims.height * m.model.scale ? x : m)); game.wishes.list.forEach((w) => game.wishes._end(w, false, true)); game.select(a, false); const ok = game.openVisit(a) && game.visit.actor === a; game.fx.badge(a, "cloud", 1e6); return ok && a.data.sp; })()');
    await until('game.mode === "visit" && game.world.camPos.distanceTo(game.world.camFocus.pos) < 0.05', 20000);
    await page.waitForTimeout(300); // (a few frames for the badge to be placed where the camera now is)
    const bd = await state(`(() => { const a = game.visit.actor, b = game.fx.badges.find((x) => x.actor === a && x.kind === 'cloud'), W = innerWidth, H = innerHeight; if (!b) return null;
      const px = (v) => { const p = v.clone().project(game.camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }, [hx, hy] = px(a.model.boneWorld('head', a.pos.clone())), [ax, ay] = px(a.bubbleAnchor()), [bx, by] = px(b.s.position);
      const S = b.s.scale.x * H / (2 * game.camera.position.distanceTo(b.s.position) * Math.tan(game.camera.fov * Math.PI / 360));
      return { head: [Math.round(hx), Math.round(hy)], above: [Math.round(ax), Math.round(ay)], badge: [Math.round(bx), Math.round(by)], size: Math.round(S), top: Math.round(game.fx.topPx()) }; })()`);
    // (on neither the head bone nor the point just above the head, where the badge hangs when there is room: so it is above the head, or beside it)
    const clear = (p) => Math.abs(bd.badge[0] - p[0]) > bd.size * 0.5 || Math.abs(bd.badge[1] - p[1]) > bd.size * 0.5;
    check('…a badge in a close-up on a short screen sits beside the head, not on its eyes (#82)', opened && bd && clear(bd.head) && clear(bd.above), JSON.stringify({ sp: opened, ...bd }));
    await state('(game.fx.clearBadge(game.visit.actor, "cloud"), game.closeVisit(), 1)');
  }
  { // a bubble on the left of a head (the head near the right edge): the tail is drawn on the other side, the picture in it is not mirrored (#82)
    await until('!game.world.camFocus', 10000);
    await state(`(() => { const a = game.actors.find((x) => !x.asleep); window.__ba = a; a.stop(); a.setState('idle'); a.idleFor = 30; a.frozen = true; a.pos.set(game.world.bounds.rx * 0.8, 0, 0); window.__bb = game.fx.bubble(a, game.icon('meadow'), 30); })()`);
    const ok = await until('window.__bb.drawn === -1', 5000).then(() => true, () => false);
    const bb = await state(`(() => { const b = window.__bb, cv = b.tex.image, g = cv.getContext('2d'), s = cv.width, A = (u, v) => g.getImageData(Math.round(u * s), Math.round(v * s), 1, 1).data[3];
      return { drawn: b.drawn, repeat: b.tex.repeat.x, tailRight: A(0.7, 0.86), tailLeft: A(0.3, 0.86) }; })()`);
    await state('(game.fx.clearBubble(window.__ba), window.__ba.frozen = false, 1)'); // (it stood still for the check)
    check('…a bubble left of a head: the tail on the other side, the picture the right way round (#82)', ok && bb.repeat === 1 && bb.tailRight > 200 && bb.tailLeft === 0, JSON.stringify(bb));
  }

  // a present on its way or waiting is the thing to do (#66): while it waits in the park the close-up door is hidden
  await state('(game.save.stars = game.starsNeeded, game._checkMeter(), 1)');
  await until('game.present && game.present.prop.landed && game.hud.door.classList.contains("away")', 20000);
  check('a present waits in the park: the close-up door is hidden meanwhile (that it does not open: node)', await state('getComputedStyle(game.hud.door).visibility === "hidden"'));
  await state('(game.present && game.openPresent(), 1)');
  await until('!game.rewards.active && game.mode === "play"', 90000);
}
await page.setViewportSize({ width: 1024, height: 768 });
lap('phones');

// the start screen (no autostart): the page for parents opens, closes, and does not start the game
await page.goto(base + '/' + query.replace('autostart=1&', ''), { waitUntil: 'load' });
await until('window.game && !document.getElementById("about").hidden');
{ // (#91: on the start screen the full-screen button is a plain tap, and it does not start the game)
  const at = await state('(() => { const b = document.querySelector("#start .full"); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()');
  if (at) {
    await page.mouse.click(...at);
    const on = await gameWait(page, '!!document.fullscreenElement', 5000).then(() => true, () => false);
    await page.mouse.click(...at);
    const off = await gameWait(page, '!document.fullscreenElement', 5000).then(() => true, () => false);
    check('start screen: a tap on the full-screen button switches it on, another off, and the game does not start', on && off && await state('!game.started'), JSON.stringify({ on, off }));
  } else check('start screen: it has a full-screen button', false);
}
await page.click('#about');
await page.waitForTimeout(500); // (wall clock: the about page opens)
check('start screen: the page for parents opens (and the game has not started)', await state('!!document.querySelector(".sheet.pg .pg-badge") && !game.started'));
check('…with every picture drawn', await state('document.querySelectorAll(".pg-tile").length === 11 && document.querySelectorAll(".pg-step").length === 3 && [...document.querySelectorAll(".sheet.pg canvas")].every((c) => c.width > 0)'));
await page.click('.sheet.pg .close');
await until('!document.querySelector(".sheet") && !document.getElementById("start").classList.contains("reading")').catch(timedOut()); // (the sheet slides away: slow on a slow machine)
check('…and closes back to the start screen, still not started', await state('!document.querySelector(".sheet") && !game.started && !document.getElementById("start").classList.contains("reading")'));
{ // two little flags in the corner switch the language right there, are saved like the grown-ups panel does, and never start the game (#53)
  const words = 'JSON.stringify({ lang: document.documentElement.lang, title: document.title, h1: document.getElementById("title").textContent, saved: game.save.settings.lang, pressed: [...document.querySelectorAll("#langs .flag")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.lang), started: game.started })';
  await state('(game.save.settings.lang = "en", game.applySettings(), 1)');
  await page.click('#langs .flag[data-lang="nl"]');
  await page.waitForTimeout(400); // (wall clock: the page's words change)
  check('start screen: the Dutch flag switches to Dutch at once (and the game has not started)', await state(`(() => { const w = JSON.parse(${words}); return w.lang === "nl" && w.title === "Mijn Dino" && w.h1 === "Mijn Dino" && w.saved === "nl" && w.pressed.join() === "nl" && !w.started && !document.getElementById("start").classList.contains("gone"); })()`), await state(words));
  await page.reload({ waitUntil: 'load' });
  await until('window.game && !document.getElementById("langs").hidden');
  check('…a reload keeps Dutch', await state(`(() => { const w = JSON.parse(${words}); return w.lang === "nl" && w.h1 === "Mijn Dino" && w.saved === "nl" && w.pressed.join() === "nl" && !w.started; })()`), await state(words));
  await page.click('#langs .flag[data-lang="en"]');
  await page.waitForTimeout(400); // (wall clock: the page's words change)
  check('…the English flag switches back (the long English title too), still not started', await state(`(() => { const w = JSON.parse(${words}); return w.lang === "en" && w.title.startsWith("My Dino –") && w.h1 === "My Dino" && w.saved === "en" && w.pressed.join() === "en" && !w.started; })()`), await state(words));
}
await page.mouse.click(512, 300);
await until('game.started');
check('…a tap then starts the game', true);
lap('the start screen');
});
await page.close(); // (its park keeps drawing otherwise: the pages after this one get the machine to themselves)

// test scenarios (dev/scenarios.html): ?try=<id> opens a ready-made park in a save slot of its own; the child's park is never touched
await section('scenarios', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  const errs = []; tp.on('pageerror', (e) => errs.push(e.message));
  await tp.goto(base + '/?autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started', 60000);
  const park = () => tp.evaluate(() => { const s = JSON.parse(localStorage.getItem('my-dino-save-v1') || 'null'); return s && JSON.stringify({ d: s.dinos, a: s.area, st: s.stars, u: s.unlocked }); }); // (not t / w: the page that closes saves once more)
  await tp.evaluate(() => game.persist());
  const own = await park();
  await tp.goto(base + '/?try=call-over&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length', 60000);
  const got = await tp.evaluate(() => JSON.stringify({ area: game.save.area, here: game.actors.length, all: game.save.dinos.length, url: location.search, mark: document.querySelector('.slotmark')?.textContent ?? null }));
  const g = JSON.parse(got);
  check('a test scenario opens its park in a slot of its own, with a small "test" label', g.area === 'beach' && g.here === 2 && g.all === 6 && /slot=try/.test(g.url) && !/try=/.test(g.url.replace('slot=try', '')) && !!g.mark, got);
  await tp.evaluate(() => game.persist());
  check('…and the child\'s own park is untouched', !!own && await park() === own);
  await tp.reload({ waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started', 60000);
  check('…a reload plays on in the test slot', await tp.evaluate(() => game.save.dinos.length === 6 && game.save.area === 'beach') && errs.length === 0, JSON.stringify(errs));
  // (a try link with an empty or odd ?slot= plays in the try slot too: it once replaced his park and his photos, the review of #228)
  await tp.goto(base + '/?try=games&slot=&lv=jigsaw.8&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started', 60000);
  const odd = await tp.evaluate(() => ({ url: location.search, mark: document.querySelector('.slotmark')?.textContent ?? null, jig: game.save.games?.lv?.jigsaw?.lv ?? null }));
  await tp.evaluate(() => game.persist());
  check('…a try link with an empty ?slot= plays in the test slot too (its levels with it), and his own park is still untouched',
    /slot=try/.test(odd.url) && /try/.test(odd.mark ?? '') && odd.jig === 7 && await park() === own, JSON.stringify(odd));
  // his levels in a try (#228): the scenarios page's pickers put &lv= on every link, the game writes those levels into the
  // try slot's save and drops the parameter; the grown-ups page (#229) shows them, laid out on a phone held sideways
  // (what the levels are and do: tools/sim/levels.test.mjs)
  {
    const dp = await ctx.newPage(); const derr = []; dp.on('pageerror', (e) => derr.push(e.message));
    await dp.goto(base + '/dev/scenarios.html', { waitUntil: 'load' });
    await dp.waitForSelector('#pick select', { timeout: 30000 });
    const pick = await dp.evaluate(() => { const s = [...document.querySelectorAll('#pick select')]; return { n: s.length, opts: s.map((x) => x.options.length) }; });
    await dp.selectOption('#pick label:nth-child(5) select', '8'); // (the fifth game he gets: the jigsaw)
    const link = await dp.evaluate(() => ({ go: document.querySelector('article a.go')?.href ?? '', hash: location.hash }));
    check('the scenarios page: a level picker for each of the 8 games (every level of its ladder); a pick goes into every link',
      pick.n === 8 && pick.opts.every((k) => k >= 11) && /&lv=jigsaw\.8$/.test(link.go) && link.hash === '#lv=jigsaw.8' && derr.length === 0, JSON.stringify({ pick, link, derr }));
    await dp.close();
  }
  const phone = await browser.newContext({ viewport: { width: 844, height: 390 } }), pp = await phone.newPage();
  const perr = []; pp.on('pageerror', (e) => perr.push(e.message));
  await pp.goto(base + '/?try=games&lv=jigsaw.8,memory.3&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(pp, 'window.game && game.started', 60000);
  await pp.evaluate(() => game.hud.openParents());
  await gameWait(pp, 'document.querySelectorAll(".levels .lvrow").length > 0', 30000, 100);
  const lv = await pp.evaluate(() => {
    const rows = [...document.querySelectorAll('.levels .lvrow')], sheet = document.querySelector('.overlay.parents .sheet').getBoundingClientRect();
    const out = rows.filter((r) => { const b = r.getBoundingClientRect(); return b.left < sheet.left - 1 || b.right > sheet.right + 1 || r.scrollWidth > r.clientWidth + 1; }).map((r) => r.dataset.game);
    const jig = rows.find((r) => r.dataset.game === 'jigsaw'), bar = jig?.querySelector('.lvbar'), fill = bar?.querySelector('i');
    return { url: location.search, n: rows.length, out, of: jig?.querySelector('.lvof')?.textContent, share: fill && bar ? +(fill.getBoundingClientRect().width / bar.getBoundingClientRect().width).toFixed(3) : null, rec: game.save.games?.lv?.jigsaw?.lv ?? null };
  });
  check('a try link with levels: the game plays them (the jigsaw at level 8) and drops &lv= from the address; the grown-ups page on a sideways phone lists the 8 games inside the page, the jigsaw "Level 8 of 15" with its bar 8/15 full',
    lv.rec === 7 && !/lv=/.test(lv.url) && /slot=try/.test(lv.url) && lv.n === 8 && !lv.out.length && lv.of === 'Level 8 of 15' && Math.abs(lv.share - 8 / 15) < 0.01 && perr.length === 0, JSON.stringify({ lv, perr }));
  await phone.close();
  // everything unlocked (its game rules are node tests: tools/sim/everything.test.mjs). What needs the page: the
  // dress-up pocket's first handful, whose size comes from the layout, and the bell collar's tinkle, which is the audio's
  await tp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length', 60000);
  await gameWait(tp, 'game.mode === "visit" || (game.openVisit(game.actors.find((x) => !x.asleep) ?? null), false)', 60000, 500); // (tries until somebody is awake)
  const nothing = await tp.evaluate(() => { const H = game.hud; H.openPocket('dress'); const ids = [...H.pocket.querySelectorAll('.item')].map((b) => b.dataset.id); return { ids, N: H._pocketN() }; });
  check('everything unlocked: in a full dress-up pocket "nothing" is the last picture of the first handful, then the box', nothing.ids.length === nothing.N + 1 && nothing.ids[nothing.N - 1] === 'none' && nothing.ids[nothing.N] === '#box', JSON.stringify(nothing));
  await tp.evaluate(() => game.closeVisit());
  // (the bell collar, #106: however many dinosaurs wearing it walk, at most one tinkle every 0.7 s; asked forty times at once)
  const bell = await tp.evaluate(() => { const A = game.audio, n0 = A.jingles ?? 0; for (let i = 0; i < 40; i++) A.sfx('jingle'); return { ready: !!A.ready, played: (A.jingles ?? 0) - n0 }; });
  check('…the bell collar\'s tinkle: asked forty times at once, it rings once at most (the audio is on)', bell.ready && bell.played <= 1 && bell.played >= 0 && errs.length === 0, JSON.stringify({ bell, errs }));
  await ctx.close();
});

// the visitors (#110): the perch's picture and a real click on the Pteranodon (their rules: tools/sim/visitors.test.mjs)
await section('visitors', () => runVisitors({ browser, base, check }));
// the gift ladder's third block (#106): the pictures in the pockets, a new decoration's place on a phone (what they do: tools/sim/block3-*.test.mjs)
await section('block3', () => block3Steps({ browser, base, check }));
await section('gifts', () => giftsSteps({ browser, base, check })); // (rungs 61–84: tools/smoke-gifts.mjs)
await section('gifts3', () => gifts3Steps({ browser, base, check })); // (rungs 85–90: tools/smoke-gifts3.mjs; the island's own steps are in places)
// (the second five later sights, December 2026, were the section 'sights2': all game rules, now tools/sim/sights.test.mjs)
// (the holiday gifts: tools/sim/holiday.test.mjs, all of it game logic; the real reload is the story's)
// the species after the first eight (#111 and December 2026): drawn in a real page, dressed, no page error (their logic: tools/sim/species*.test.mjs)
await section('species2', () => species2Steps({ browser, base, check }));
await section('species3', () => species3Steps({ browser, base, check }));
await section('species4', () => species4Steps({ browser, base, check }));
await section('games', () => gamesSteps({ browser, base, check })); // (#157, a lab: only in a test slot)
// a gift box at bedtime (#128): the night puts a box, a nest or a big present out of sight, it lands again in the morning (a page of its own)
// a box at bedtime (#128): in node, tools/sim/nightbox.test.mjs
// the director (#78): when the stage is free, and moments from the save: in node, tools/sim/director.test.mjs
await section('timers', () => timerSteps({ browser, base, check })); // a picture that failed to draw is not kept (the timers and the camera's owner, #80: tools/sim/timers.test.mjs)
// six places on a sideways phone and a tablet, the island's window picture (what the places do, #144: tools/sim/places.test.mjs)
await section('places', () => placesSteps({ browser, base, check }));
await section('coach', () => coachSteps({ browser, base, check })); // the pointing hand: one owner, ready buttons only, re-aimed, never covered (#133)

// a close-up's audience on a phone held sideways (#99): they may wait outside the fence (never in the trees), a tap on
// one of them is a wave (only the faces switch the close-up), and afterwards everybody is back inside; and the tent
// (#106): all game rules, node tests now (tools/sim/audience-tent.test.mjs)

// toys (#107): the toy cap (one toy too many: the one left untouched longest goes home into the toys tile, never one in
// use, wished for or still sounding, never with a puff), the frisbee (a flick throws it, a dinosaur catches it and brings
// it back) and the drum (a tap: the dinosaurs near it dance). In node, tools/sim/toys-cap.test.mjs; the browser section
// went by the deletion rule (notes/testing.md)

// the kite (#107): brought, a free dinosaur takes the string and runs a loop with it high up, then puts it down on the grass;
// it pays once, for the bringing (a dinosaur taking it for a run by itself pays nothing); a tap on it lying sends one off
// again, and the runner lets go the moment it is called away (the whistle): the kite comes down, nobody is left holding it.
// In node, tools/sim/kite.test.mjs (brought, by itself, a tap on one standing on it, the whistle, held
// off the spool: #202); its browser section went by the deletion rule (notes/testing.md)

// the tug rope and tug of war (#107, #21): in a page of its own (tools/smoke-tug.mjs)
await section('tug', () => runTug({ browser, base, check, errors }));
// the last two toys (the big ball and its game of pass, the sandpit) and the toy-wish rule: in a page of its own (tools/smoke-toys2.mjs)
await section('toys2', () => runToys2({ browser, base, check, errors }));
// (the seesaw and the big toys put away (#127) have no browser steps left: tools/sim/seesaw.test.mjs, toysaway.test.mjs)
// touching (play test with parents, #130–#132): what is left for a real finger (tools/smoke-touch.mjs; the rules: tools/sim/touch*.test.mjs)
await section('touch', () => runTouch({ browser, base, check, errors }));

// the tent (#106): a baby crawls in, turns round and peeks its head out of the door, then hops out again; a tap on the tent
// while it peeks is a "boo!" (it comes out giggling at once). Never stuck inside, never one in a game or asleep

// the recorded voice (#140): every line said above has its clip; clips play, stop and keep quiet as they should (tools/smoke-voice.mjs)
await section('voice', () => runVoice({ browser, base, check, said }));

section.report();
check('no page errors', errors.length === 0, errors.length ? '\n   ' + errors.join('\n   ') : '');
await finishRun('smoke');
await browser.close();
process.exit(failed ? 1 : 0);
