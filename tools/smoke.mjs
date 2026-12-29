// Smoke test: plays the first minutes of the game in headless Chromium and
// fails on any page error. Needs the dev server (npm start) running.
//   npm test
//   BASE=https://example.github.io/my-dino SW=1 npm test    ← the published site, with its service worker
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { togetherSteps } from './smoke-together.mjs';
import { runTug } from './smoke-tug.mjs';
import { runToys2 } from './smoke-toys2.mjs';
import { runSeesaw } from './smoke-seesaw.mjs';
import { runToysAway } from './smoke-toysaway.mjs';
import { runTouch } from './smoke-touch.mjs';
import { sightSteps, laterSightSteps } from './smoke-sights.mjs';
import { binocSteps } from './smoke-binoc.mjs';
import { runVisitors } from './smoke-visitors.mjs';
import { block3Steps } from './smoke-block3.mjs';
import { giftsSteps } from './smoke-gifts.mjs';
import { gifts3Steps } from './smoke-gifts3.mjs';
import { holidaySteps } from './smoke-holiday.mjs';
import { species2Steps } from './smoke-species2.mjs';
import { species3Steps } from './smoke-species3.mjs';
import { species4Steps } from './smoke-species4.mjs';
import { gamesSteps } from './smoke-games.mjs';
import { nightBoxSteps } from './smoke-nightbox.mjs';
import { directorSteps } from './smoke-director.mjs';
import { timerSteps } from './smoke-timers.mjs';
import { recordSaid, runVoice } from './smoke-voice.mjs';
import { placesSteps } from './smoke-places.mjs';
import { coachSteps } from './smoke-coach.mjs';
import { gameWait, advance, sections, timedOut, timedCheck, finishRun } from './smoke-lib.mjs';
/** One album card a species (the album shows every species, met or not). */
const N_SPECIES = (await import('../src/dino/species.js')).SPECIES_IDS.length;

const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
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
// is one section: its steps play one park in order). Seconds per section are printed.
const section = sections(check, process.argv.slice(2), browser);
const T0 = Date.now(); let lapT = T0;
const lap = (name) => { const t = Date.now(); console.log(`--- story: ${name} ${((t - lapT) / 1000).toFixed(0)} s`); lapT = t; };
await section('story', async () => {
await page.goto(url, { waitUntil: 'load' });
await until('window.game && window.game.started');
check('game boots and starts', true, `(${await page.evaluate('location.href.split("?")[0]')})`);
if (process.env.SW === '1') {
  await page.evaluate('navigator.serviceWorker.ready.then(() => 1)');
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started');
  check('service worker is in control', await state('!!navigator.serviceWorker.controller'));
}

// squabbles and ouches come when they like: off for this test, which asks for them by hand further down
await state('(game.save.settings.ouch = false, 1)');

// first run: three eggs, choose one, crack it
await until('game.rewards.phase === "choose"');
check('egg choice appears', await state('game.rewards.eggs.length') === 3);
await page.mouse.click(512, 400);
await until('game.rewards.phase === "crack"');
for (let i = 0; i < 3; i++) { await page.mouse.click(512, 400); await page.waitForTimeout(250); } // (wall clock: a child's taps, a moment apart)
await until('game.actors.length === 1 && game.mode === "play"');
const sp = await state('game.actors[0].data.sp');
check('a baby hatched', !!sp, `(${sp})`);

// a new game has one button, the food, and the baby asks for something at once: it is hungry
// (buttons also arrive by the clock; that is switched off here so that the order can be checked, and checked by itself below)
await state('(game.save.playT = -1e9, 1)');
const shown = () => state('[...["food", "toys", "visit", "sleep", "place"].filter((k) => !game.hud.cats[k].hidden), ...(game.hud.lookBtn.hidden ? [] : ["look"]), ...(game.hud.albumBtn.hidden ? [] : ["album"])].join(" ")');
await until('game.wishes.list.length === 1 && game.arrivals.length === 0');
check('a new game starts with the food button, and the baby is hungry', await shown() === 'food' && await state('game.wishes.max === 1 && game.wishes.asked === 1 && game.wishes.list[0].kind === "food"'));
// then, one at a time: play (the toy box), a cuddle (the close-up button) – and later the moon
const nextWish = async () => { await state('(game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), game.wishes.gap = 0, game.actors[0].wishAt = -1e9, 1)'); await until('game.wishes.list.length === 1'); await until('game.arrivals.length === 0'); return state('game.wishes.list[0].kind'); };
check('the next wish is play and brings the toy box', await nextWish() === 'play' && await shown() === 'food toys');
check('then a cuddle – a stroking hand, not a heart – with the close-up button', await nextWish() === 'cuddle' && await shown() === 'food toys visit' && await state('game.wishes.list[0].icon === game.icon("pet")'));
await state('(game.wishes.dayT = 200, game.wishes.sessT = 100, 1)'); // (never sleepy in the first minute of a visit)
check('and after a while it gets sleepy: the moon', await nextWish() === 'sleepy' && await shown() === 'food toys visit sleep');
// nobody gets stuck on a step: the clock brings the buttons too
await state('(game.save.playT = 250, 1)');
await until('game.opened("look") && game.arrivals.length === 0');
check('the clock brings a button that was not earned (the binoculars after four minutes)', await shown() === 'food toys visit sleep look' && await state('game.save.unlocked.includes("look")'));
await state('(game.save.playT = -1e9, 1)');
// (from here on the test asks for wishes by hand)
const wish = (kind, item = null) => state(`(() => { const W = game.wishes, a = game.actors[0]; W.off = true; for (const w of [...W.list]) W._end(w, false, true);
  a.stop(); a.pos.set(0, 0, -0.2); a.setState('idle'); a.idleFor = 30; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0;
  window.__st = game.save.stars; window.__xp = a.data.xp; const w = W.start(a, ${JSON.stringify(kind)}, ${JSON.stringify(item)}); w.actT = 1e9; return w.item; })()`);
const xy = (js) => state(`(() => { const r = (${js}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const onActor = (i = 0) => state(`(() => { const p = game.actors[${i}].centre().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()`);

// hungry: take its food from the tray, then touch the dinosaur → it eats, the wish is done, a star and growth
const food = await wish('food');
await state('game.hud._cat("food")');
await page.waitForTimeout(400); // (wall clock: the tray slides open, a page animation)
await page.mouse.click(...await xy(`game.hud.tray.querySelector('.item[data-id="${food}"]')`));
check('a food picture is taken in the hand', await state('game.held?.id') === food && await state('!!document.querySelector(".heldfood")'));
await page.mouse.click(...await onActor());
check('…a touch on the dinosaur gives it to that one', await state('!game.held && game.items.foods.some((f) => f.forActor === game.actors[0])'));
await until('!game.wishes.of(game.actors[0]) && game.actors[0].data.xp >= window.__xp + 2');
check('…the wish is done: a star and growth', await state('game.save.stars === window.__st + 1 && game.wishes.done === 1'));

// the wrong food, given to it: a "no", nothing earned, and the wish stays
await wish('food');
const bad = await state('["fern", "fruit", "meat", "fish"].find((f) => !game.actors[0].spec.likes.includes(f))');
await state(`(game.items.clear(), game.hold(${JSON.stringify(bad)}), game.give(${JSON.stringify(bad)}, game.actors[0]))`);
await until('game.actors[0].refused.size > 0 && game.items.foods.every((f) => !f.forActor) && game.actors[0].state === "idle"'); // (sniffed, said no, and let go of it)
check('food it does not eat is refused', await state('game.actors[0].data.xp === window.__xp && game.save.stars === window.__st && !!game.wishes.of(game.actors[0]) && game.items.foods.every((f) => !f.forActor)'));
{ // …nobody here eats it: a little bird comes and takes it a little after the "no" (#155: a parent gave meat to the only
  // dinosaur, a plant eater, liked its "no", and then could not give food again: every touch picked the meat up again)
  const only = await state(`game.actors.filter((a) => !a.removed && !a.outside).every((a) => !a.spec.likes.includes(${JSON.stringify(bad)}))`);
  await state('(window.__rf = game.items.foods.find((f) => !f.gone), window.__rfAt = game.time, 1)');
  await until('!window.__rf || window.__rf.bird || window.__rf.gone', 30000).catch(timedOut()); // (the bird flies a few seconds before the food is gone)
  const bird = await state('!!window.__rf?.bird'), secs = await state('Math.round(game.time - window.__rfAt)');
  await until('!window.__rf || window.__rf.gone', 15000).catch(timedOut());
  const took = await state(`({ bird: ${bird}, secs: ${secs}, gone: !window.__rf || window.__rf.gone, lying: game.items.foods.filter((f) => !f.gone).length })`);
  check('…nobody here eats it: a bird comes and takes it away a little after the "no" (#155)', only && took.bird && took.secs <= 6 && took.gone && took.lying === 0, JSON.stringify({ only, ...took })); // (secs: the bird's own rule, not the 15 s one)
  // a touch on food nobody here eats tidies it away at once (the bird), it does not go back in the hand
  await state(`(game.items.clear(), window.__rf = game.items.spawnFood(${JSON.stringify(bad)}, game._inFrontOf(game.actors[0], 2.2)), window.__rf.waitT = 30, 1)`);
  await until('window.__rf.landed');
  const [mx, my] = await state('(() => { const p = window.__rf.pos.clone().setY(0.15).project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()');
  await page.mouse.click(mx, my);
  const tidied = await state('({ bird: !!window.__rf.bird || window.__rf.gone, held: game.held?.id ?? null })');
  check('…a touch on food nobody here eats tidies it away (the bird takes it): it does not go back in the hand (#155)', tidied.bird && !tidied.held, JSON.stringify(tidied));
  await until('window.__rf.gone', 30000).catch(timedOut());
  // food somebody here eats can still be picked up from the ground again, for somebody else
  const good = await state('game.actors[0].spec.likes[0]');
  await state(`(game.items.clear(), window.__gf = game.items.spawnFood(${JSON.stringify(good)}, game._inFrontOf(game.actors[0], 2.2)), window.__gf.waitT = 30, 1)`); // (waitT: nobody goes for it meanwhile)
  await until('window.__gf.landed');
  const [fx, fy] = await state('(() => { const p = window.__gf.pos.clone().setY(0.15).project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()');
  const under = await state(`(() => { const e = document.elementFromPoint(${fx}, ${fy}); return e === game.canvas ? 'canvas' : e ? e.tagName + '.' + e.className : 'nothing'; })()`);
  await page.mouse.click(fx, fy);
  const picked = await state('game.held?.id') === good && await state('game.items.foods.filter((f) => !f.gone).length') === 0; // (a taken food leaves the list on the next frame)
  check('…food somebody here eats can be picked up again from the ground', picked, picked ? '' : `(touched ${under} at ${Math.round(fx)},${Math.round(fy)}; ${await state('JSON.stringify({ mode: game.mode, held: game.held, foods: game.items.foods.map((f) => ({ landed: f.landed, claimed: !!f.claimedBy, age: +f.age.toFixed(1) })) })')})`);
  await state('(game._clearHeld(), 1)');
}
{ // …it lands beside its mouth, sized to it, and never hides the head shake (#148: a drumstick as big as a baby landed
  // between the camera and its head, and in the close-up it waited right under the mouth): every frame of the "no" in the
  // park and in the close-up is recorded
  await wish('food');
  await state(`(() => { const G = game, a = G.actors[0], V = a.pos.constructor; window.__hide = { park: [0, 0], visit: [0, 0] };
    const box = (m) => { const B = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox); m.updateMatrixWorld(true); let x0 = 9, x1 = -9; // (its width on the screen)
      for (let i = 0; i < 8; i++) { const p = new V(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).applyMatrix4(m.matrixWorld).project(G.camera); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); }
      return [x0, x1]; };
    const step0 = G.step.bind(G);
    // (a frame of the shake counts as hidden when its mouth is over, under or in the middle of the food on the screen)
    G.step = (dt) => { step0(dt); const R = window.__hide; if (!R) return; G.camera.updateMatrixWorld(); const mouth = a.mouthPos(new V()).project(G.camera);
      const f = G.mode === 'visit' ? (G.visit.food?.phase === 'no' && G.visit.food.t > 0.6 ? G.visit.food.mesh : null) : a.emote && a.emoteName === 'shakeNo' ? G.items.foods.find((x) => !x.gone)?.mesh : null;
      if (!f) return; const [x0, x1] = box(f), r = R[G.mode === 'visit' ? 'visit' : 'park'];
      r[0]++; if (Math.abs(mouth.x - (x0 + x1) / 2) < (x1 - x0) * 0.3) r[1]++; };
    window.__unhide = () => { G.step = step0; };
    G.items.clear(); G.give(${JSON.stringify(bad)}, a); window.__nf = G.items.foods.at(-1);
    return 1; })()`);
  await until('game.actors[0].refused.size > 0 && game.items.foods.every((f) => !f.forActor) && game.actors[0].state === "idle"');
  const park = await state('({ frames: window.__hide.park, scale: +window.__nf.mesh.scale.x.toFixed(2), head: +(game.actors[0].model.dims.headLen * game.actors[0].model.scale).toFixed(2), d: +(game.actors[0].distTo(window.__nf.pos)).toFixed(2), reach: +game.actors[0].reach.toFixed(2) })');
  await state('(game.items.clear(), game.openVisit(game.actors[0]), 1)');
  await until('game.mode === "visit" && game.visit.actor');
  await state(`(game.visit.feed(${JSON.stringify(bad)}), 1)`);
  await until('!game.visit.food');
  const visit = await state('({ frames: window.__hide.visit })');
  await state('(window.__unhide(), window.__hide = null, game.closeVisit(), 1)');
  await until('game.mode === "play"');
  check('…it lands beside its mouth, sized to it, and never covers its head while it shakes it: in the park and in the close-up (#148)',
    park.frames[0] > 5 && park.frames[1] === 0 && park.scale <= Math.max(0.3, park.head) + 0.01 && park.d < park.reach + 1.5 && visit.frames[0] > 5 && visit.frames[1] === 0, JSON.stringify({ park, visit }));
}

// a hungry wish always shows its food, also for a species he has fed many times (the empty bowl was too hard, #81);
// the wrong food is refused with the right food's picture, the right one is a star
await state('(game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), game.items.clear(), game._checkMeter = () => {}, 1)');
await wish('food');
check('a hungry wish shows the food it wants (no empty bowl, #81)', await state('game.wishes.list[0].icon === game.icon(game.wishes.list[0].item) && !("hidden" in game.wishes.list[0]) && !game.wishes.reveal'));
await state(`(game.hold(${JSON.stringify(bad)}), game.give(${JSON.stringify(bad)}, game.actors[0]))`);
await until('game.items.foods.every((f) => !f.forActor) && game.actors[0].state === "idle"');
check('…the wrong food: it says no, and still wishes for the same food', await state('game.wishes.list[0]?.kind === "food" && game.wishes.list[0].icon === game.icon(game.wishes.list[0].item)'));
await state('(game.items.clear(), game.hold(game.wishes.list[0].item), game.give(game.wishes.list[0].item, game.actors[0]))');
await until('!game.wishes.of(game.actors[0])');
check('…and the right food is a star', await state('game.save.stars === window.__st + 1 && !("know" in game.save)'));
await state('(delete game._checkMeter, game.save.stars = window.__st, game.actors[0].data.xp = window.__xp, game._updateMeter(), 1)');

// food poured on the ground still fills the tummy, but the star is for giving it to the right one
await state('(game.items.clear(), game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.useItem(game.actors[0].spec.likes[0]))');
await until('!game.wishes.of(game.actors[0])');
check('food on the ground is eaten without a star', await state('game.save.stars === window.__st && game.actors[0].data.needs.food > 0.7'));

// a wish nobody fulfils goes away by itself; food in the hand never stays there
await wish('cuddle');
await state('(game.wishes.list[0].ttl = 0.3, game.actors[0].idleFor = 30, 1)');
await until('game.wishes.list.length === 0');
check('an ignored wish goes away without a star', await state('game.save.stars === window.__st'));
await state('(game.items.clear(), game.hold("fern"), 1)');
await until('!game.held && game.items.foods.length === 1');
check('food in the hand is put down by itself after a moment', await state('!document.querySelector(".heldfood")'));
await state('(game.items.clear(), game.hud.closeTray(), 1)');

// cuddle: stroking the one that asked
await wish('cuddle');
await state('(() => { for (let i = 0; i < 4; i++) game.actors[0].pet(0.5); })()');
check('stroking the one that asked for a cuddle is a wish done', await state('!game.wishes.of(game.actors[0]) && game.save.stars === window.__st + 1'));
await state('(game.actors[0].setState("idle"), game.actors[0].idleFor = 0.5, game.save.stars = 0, game._updateMeter(), 1)'); // (no present yet: the next steps want the park to themselves)

// tap, toys, dress-up, night and day
await state('(game.actors[0].tap(), game.useItem("ball"), game.useItem("bubbles"), game.useItem("music"))');
await advance(page, 3);
check('dress-up opens: the close-up, with the hats\' pocket open (#52)', await state('(game.save.open.dress = true, game.hud.refreshOpen(), game.hud._cat("dress"), [game.mode, game.hud.open, game.visit.actor === game.actors[0]].join())') === 'visit,dress,true');
await state('game.wear("party")');
check('outfit is worn', await state('game.actors[0].data.outfit.hat') === 'party');
await state('game.wear("party")');
check('…a second tap on it shows it off and keeps it on (#49)', await state('game.actors[0].data.outfit.hat') === 'party');
await state('game.wear("none")');
check('…only "nothing" takes it off', await state('game.actors[0].data.outfit.hat') === null);
await state('game.wear("party")');
await state('game.hud.closeTray()');
// a wish for a certain piece: another piece does nothing for it, that piece is a star
await state('(game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), game.save.open.dress = true, window.__st2 = game.save.stars, window.__wd = game.wishes.done, game.wishes.off = true, 1)');
check('a dinosaur can wish for a hat it is not wearing', await state('(() => { const w = game.wishes.start(game.actors[0], "outfit"); return !!w && w.item !== "party" && w.icon === game.icons.outfit(w.item); })()'));
const piece = await state('game.wishes.list[0].item'), other = await state('game.outfitsOwned.find((id) => id !== game.wishes.list[0].item && id !== "party")');
await state(`(game.openDress(), game.wear(${JSON.stringify(other)}), 1)`);
check('…another piece is not it', await state('game.wishes.of(game.actors[0])?.kind === "outfit"'));
await state(`(game.wear(${JSON.stringify(piece)}), 1)`);
check('…that very piece is the wish done', await state('game.wishes.of(game.actors[0])?.kind !== "outfit" && game.wishes.done === window.__wd + 1'), `(${piece})`);
await state('(game.closeDress(), game.hud.closeTray(), game.save.stars = 0, game.actors[0].data.xp = Math.min(game.actors[0].data.xp, 4), game._updateMeter(), 1)');
// (it must stay a baby until the presents further down – a grown baby brings a nest instead of the gift box – but its xp may still rise for the checks in between)
await state('(window.__xpCap = game.every(() => { const a = game.actors[0]; if (a) a.data.xp = Math.min(a.data.xp, 15); }), 1)');

// bubbles are chased and popped; a visit feeds one dinosaur by hand
// (no cold during the chase: one with an ouch is "not up to playing" and only sits and mopes, #119; it may have caught one already)
await state('(window.__oc = game.ouchCool, game.ouchCool = 1e9, game.actors[0].heal(false), game.items.clear(), game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.useItem("bubbles"), window.__n = game.items.bubbles.length)');
await until('game.actors[0].state === "chase" || game.actors[0].emoteName === "pounce"');
await until('game.items.bubbles.length < window.__n');
await state('(game.ouchCool = window.__oc, 1)');
check('bubbles are chased and popped', true);
await state('game.items.clear()');
check('a visit opens', await state('(game.hud._cat("visit"), game.mode)') === 'visit' && await state('game.visit.actor === game.actors[0] && game.actors[0].frozen'));
await state('(game.actors[0].data.needs.food = 0.2, window.__xp = game.actors[0].data.xp, game.visit.feed(game.actors[0].spec.likes[0]))');
await until('!game.visit.food && game.actors[0].data.needs.food > 0.5');
check('hand-feeding fills the tummy', await state('game.actors[0].data.xp > window.__xp'));
// a picture given during a short animation waits for it and is done right after (#77): the brush during a bite, a trick while the ball flies
await state('(game.actors[0].data.needs.food = 0.2, game.visit.feed(game.actors[0].spec.likes[0]), 1)');
// (the brush is given in the same look that sees the bite: at test speed a bite can be over between two looks)
await until('game.visit.food?.phase === "bite" && (window.__lb = (game.visit.takeBrush(), game.visit.later?.fn === "takeBrush" && !game.visit.brush), true)', 10000);
check('a picture during a short animation is remembered, not lost (#77): the toothbrush while it eats', await state('window.__lb'));
await until('!game.visit.food && !game.visit.later', 10000); // (the bite ends, the next frame takes the brush)
check('…and done right after the last bite (the bite was not cut off)', await state('!!game.visit.brush && game.actors[0].data.needs.food > 0.5'));
await state('(game.visit._dropBrush(false), game.hud.openPocket("play"), game.hud._use("catch"), 1)');
check('…a trick picture while the catch ball is in the air', await state('game.visit._ballBusy() && (game.hud._use("paw"), game.visit.later?.fn === "trick" && !game.visit.trickNow)'));
await until('game.visit.trickNow?.kind === game.visit.plays().filter((k) => k !== "catch" && k !== "brush")[0]', 10000); // (the paw, or what this species does instead: #83)
check('…is done once the ball is back in the hand', await state('!game.visit.ball && game.visit.later === null'));
await until('!game.visit.trickNow', 20000);
// catch (#45): the play row has the ball; it goes to the snout and comes back, counted; any touch throws it again
check('the close-up has a play pocket with the ball', await state('(game.hud.openPocket("play"), game.visit.plays().includes("catch") && !!game.hud.tray.querySelector(".item.play[data-id=catch]"))'));
await state('(game.hud._use("catch"), 1)');
await until('game.visit.ball?.n === 1 && game.visit.ball.phase === "hand"', 30000);
await page.mouse.click(820, 260);
await until('game.visit.ball?.n === 2 && game.visit.ball.phase === "hand"', 30000);
check('catch: the snout bumps the ball back and a touch anywhere throws it again', true);
await state('import("./src/world/items.js").then((m) => (window.__R = m.BALL_R, 1))');
check('…one ball, one size (#63): the catch ball is the park ball, not shrunk near the camera', await state('Math.abs(game.visit.ball.mesh.scale.x - window.__R) < 1e-6'), `(${await state('game.visit.ball.mesh.scale.x.toFixed(3) + " / " + window.__R')})`);
await state('(() => { const a = game.actors[0]; for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.wishes.start(a, "play", "ball"); game.visit.ball.n = 4; window.__wd = game.wishes.done; return game.visit.toss(); })()');
await until('game.visit.ball?.n === 5', 30000);
check('…five in a row fulfils a wish for the ball', await state('game.wishes.done === window.__wd + 1 && !game.wishes.of(game.actors[0])'));
// fetch (#50): a big flick up the screen in the close-up throws far: the close-up ends and this dinosaur runs after it
await state('(game.ballChoice = "bring", 1)'); // (straight back with it: what it may do instead is tested with two dinosaurs, below – #68)
await until('game.visit.ball?.phase === "hand"', 30000);
// (what it does from here is recorded as it happens: near the back fence the ball lands a metre away and it has it
// back in under a second of game time, too quick for a look now and then)
await state('(() => { const a = game.actors[0]; window.__fx = []; window.__fsz = new Set(); a.setState = function (s, ...r) { if (window.__fx.at(-1)?.[0] !== s) window.__fx.push([s, game.mode, game.items.balls[0]?.claimedBy === a]); return Object.getPrototypeOf(a).setState.call(this, s, ...r); }; window.__fsi = game.every(() => { const b = game.items.balls[0]; if (b && game.mode === "play") window.__fsz.add(b.mesh.scale.x.toFixed(4)); }); return 1; })()');
// (from the ball in the hand: a swipe that starts on the dinosaur strokes it. The finger goes down where the ball is at
// that very moment, inside the page: read first and pressed a call later, a slow machine had the held ball move away
// from under the finger, and the swipe became a stroke, #102)
await state(`new Promise((ok) => { const el = game.canvas, p = game.visit.ball.mesh.position.clone().project(game.camera), x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
  const ev = (type, i) => el.dispatchEvent(new PointerEvent(type, { pointerId: 41, clientX: x - i * 20, clientY: y - i * 90, bubbles: true, isPrimary: true, pointerType: 'touch' }));
  ev('pointerdown', 0); let i = 0; const t = setInterval(() => { ev('pointermove', ++i); if (i === 4) { clearInterval(t); ev('pointerup', 4); ok(1); } }, 16); })`);
// (it sets off a frame or two after the finger lifts)
const fetched = 'window.__fx.some(([s, m, mine]) => s === "fetchball" && m === "play" && mine)';
await gameWait(page, fetched, 5000, 50).catch(timedOut());
check('fetch: a big flick in the close-up throws far, the close-up ends and it runs after the ball', await state(fetched), `(${await state('JSON.stringify({ mode: game.mode, sp: game.actors[0].data.sp, seen: window.__fx, claimed: !!game.items.balls[0]?.claimedBy, vball: game.visit.ball?.phase ?? null })')})`);
await until('game.items.balls[0] && !game.items.balls[0].thrown && !game.items.balls[0].carrier && game.actors[0].state !== "carry"', 60000);
await state('(() => { game.unwatch(window.__fsi); window.__fst = window.__fx.map((x) => x[0]); delete game.actors[0].setState; return 1; })()');
await until('game.items.balls[0].pos.y < game.items.balls[0].radius + 0.05 && game.items.balls[0].vel.length() < 0.3', 8000); // (dropped: let it land and roll)
check('…one size all the way: thrown, rolling, carried (or pushed with the nose) and dropped (#63)', await state('[...window.__fsz].every((x) => Math.abs(x - window.__R) < 1e-4) && window.__fst.includes("carry")'), `(${await state('JSON.stringify({ sizes: [...window.__fsz], states: window.__fst })')})`);
check('…and brings it back to the front', await state('game.items.balls[0].pos.z > game.world.bounds.rz * 0.3'), `(z ${await state('game.items.balls[0].pos.z.toFixed(2) + " of " + game.world.bounds.rz.toFixed(2) + " " + JSON.stringify({ st: game.actors[0].state, prev: window.__fst, n: game.actors.length, mode: game.mode, ball: [game.items.balls[0].pos.x.toFixed(2), game.items.balls[0].pos.y.toFixed(2)], dino: [game.actors[0].pos.x.toFixed(2), game.actors[0].pos.z.toFixed(2)], frozen: game.actors[0].frozen, asleep: game.actors[0].asleep, night: game.night })')})`);
{ // in the park: a flick on the ball throws it the way the finger went, and a ball wish is done when it comes back
  await state('(() => { const a = game.actors[0]; a.stop(); a.setState("idle"); a.idleFor = 30; for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.wishes.start(a, "play", "ball"); window.__wd = game.wishes.done; const b = game.items.balls[0]; if (b.pos.z > game.world.bounds.rz * 0.6) b.pos.z = game.world.bounds.rz * 0.4; return 1; })()');
  await until('game.items.balls[0].idle > 0.3');
  await state('(() => { const a = game.actors[0]; game.items.clearPoops(); a.poopT = 0; a.stop(); a.setState("idle"); a.idleFor = 30; for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.wishes.start(a, "play", "ball").actT = 60; window.__wd = game.wishes.done; const b = game.items.balls[0]; if (a.distTo(b.pos) < 1.4) a.pos.set(b.pos.x + (b.pos.x > 0 ? -1.5 : 1.5), 0, b.pos.z); return 1; })()'); // (not beside the ball: its body in front of it on the screen takes the touch, by the rule for a ball at its feet; failed once under load, #60) (no pile under the ball, and it stands still: a ball-wisher that walks to the ball by itself and kicks it helped itself, no star (seen when the flick came 3 s late); now: a wish at test speed lives ~15 s, and a ball just brought back waits 15 s before it counts as lying still)
  await state('(window.__we = [], window.__we0 ??= game.wishes._end, game.wishes._end = function (w, c, s) { if (w.actor === game.actors[0]) window.__we.push([w.kind, w.item, !!c, !!s, +w.age.toFixed(1), +w.ttl.toFixed(1), !!w.given, new Error().stack.split("\\n").slice(2, 6).map((l) => l.trim().replace(/\\(.*\\//, "(")).join(" < ")]); return window.__we0.call(this, w, c, s); }, 1)'); // (what ended its wish: told if the check fails)
  const [bx, by] = await state('(() => { const p = game.items.balls[0].pos.clone().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()');
  await state('(() => { window.__p0 = game.items.balls[0].pos.clone(); window.__far = 0; const i = game.every(() => { const b = game.items.balls[0]; if (!b) return game.unwatch(i); window.__far = Math.max(window.__far, Math.hypot(b.pos.x - window.__p0.x, b.pos.z - window.__p0.z)); }); setTimeout(() => game.unwatch(i), 60000); return 1; })()');
  const what = await state(`JSON.stringify({ mode: game.mode, held: game.held?.id ?? null, item: game.items.pick(game._ray(${bx}, ${by}))?.kind ?? null, el: document.elementFromPoint(${bx}, ${by})?.id || document.elementFromPoint(${bx}, ${by})?.className, open: game.hud.open })`);
  await page.mouse.move(bx, by); await page.mouse.down();
  const downKind = await state('[...game.pointers.values()].map((P) => P.kind).join()'); // (who took the touch: the ball, or a dinosaur in front of it)
  for (let i = 1; i <= 6; i++) await page.mouse.move(bx, by - i * 80); // (a long flick: a short one is a short throw)
  await page.mouse.up();
  const afterFlick = await state('JSON.stringify(game.wishes.list.map((w) => [w.kind, w.item, +w.age.toFixed(1), !!w.given, w.actor === game.actors[0]]))');
  check('…a flick on the ball in the park throws it, and the one that wished for it runs after it', await state('game.items.balls[0].thrown && game.items.balls[0].claimedBy === game.actors[0]'), `(at ${Math.round(bx)},${Math.round(by)} ${what} down: ${downKind} → ${await state('JSON.stringify({ thrown: game.items.balls[0].thrown, by: game.items.balls[0].claimedBy?.data.sp ?? null, st: game.actors[0].state })')})`);
  await until('!game.items.balls[0].thrown && !game.items.balls[0].carrier && game.actors[0].state !== "carry"', 60000);
  check('…it flies away into the park, comes back, and the wish is done', await state('window.__far > game.world.bounds.rz * 0.6 && /* (how far depends on how fast the browser delivers the finger) */ game.wishes.done >= window.__wd + 1') /* (≥: at test speed a second ball wish can come and be done during the same fetch) */, `(${await state('window.__far.toFixed(1) + " m away in a park " + (2 * game.world.bounds.rz).toFixed(1) + " m deep; wishes done: " + (game.wishes.done - window.__wd) + "; ended: " + JSON.stringify(window.__we) + "; wishes now: " + JSON.stringify(game.wishes.list.map((w) => [w.kind, w.item, w.actor === game.actors[0]]))')}; just after the flick: ${afterFlick})`);
  await state('(game.wishes._end = window.__we0, game.ballChoice = null, 1)');
  await state('(game.items.clear(), 1)');
}
// brushing teeth (#44): a toothbrush wish beckons the close-up; rubbing with the brush foams, then a sparkling grin
await state('(() => { const a = game.actors[0]; a.stop(); a.setState("idle"); for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.wishes.start(a, "teeth"); window.__wd = game.wishes.done; return 1; })()');
check('teeth: a toothbrush wish makes the close-up button beckon, for that dinosaur', await state('game.hud.cats.visit.classList.contains("want") && game.visitCandidate() === game.actors[0]'));
// (a present the ball play earned is put aside, with its place in the save so it does not land again: no close-up while
// one waits, #66; it comes back where the presents are tested, as the one "the play so far may already have earned")
// (and the meter holds its stars until the close-ups below are done: a second present set off right after the first was
// put aside, and no close-up opened)
await state('(game._checkMeter = () => {}, 1)'); // (held first: between the wait and the next call another one set off)
await until('!game.presentFlying', 20000); await state('(window.__gift = [game.present, game.here.pending], game.present = null, game.here.pending = null, 1)');
await until('!game.rewards.active && !game.growShow', 60000);
await state('(game.hud._cat("visit"), 1)');
if (await state('game.mode !== "visit" || game.hud.open !== "care"')) console.log('   (teeth close-up: ' + await state('JSON.stringify({ mode: game.mode, open: game.hud.open, rw: game.rewards.active, gs: !!game.growShow, p: !!game.present, pf: !!game.presentFlying, door: game.hud.doorActor?.data.sp ?? null, cand: game.visitCandidate()?.data.sp ?? null, asleep: game.actors[0].asleep, n: game.actors.length })') + ')');
check('…in the close-up the clean & heal pocket is open and its toothbrush beckons', await state('game.mode === "visit" && game.hud.open === "care" && !!game.hud.tray.querySelector(".item.want[data-id=brush]")'));
await state('(game.hud._use("brush"), 1)');
await state('new Promise((ok) => { const i = setInterval(() => { game.visit.rubbing(2, 0.05); if (!game.visit.brush) { clearInterval(i); ok(1); } }, 50); setTimeout(() => { clearInterval(i); ok(0); }, 30000); })');
check('…rubbing with the brush: foam, a sparkling grin, and the wish is done', await state('!game.visit.brush && game.visit.grinT > 0 && game.wishes.done === window.__wd + 1'));
// tricks (#46): the pictures always work; a trick wish is done by its picture; a loop or a stroke down does them too
await state('(() => { const a = game.actors[0]; game.wishes.start(a, "trick", "sit"); window.__wd = game.wishes.done; game.hud.refreshTray?.(); return 1; })()');
check('tricks: the play pocket opens by itself, it has its own tricks (paw or bow or roll, sit, spin and speak), and the wished one beckons', await state('(() => { const k = game.visit.plays().filter((x) => x !== "catch" && x !== "brush"); return k.length >= 4 && k.slice(1, 4).join() === "sit,spin,speak" && ["paw", "bow", "roll"].includes(k[0]) && k.slice(4).every((x) => game.visit.actor.data.tricks.includes(x)) && k.every((x) => game.hud.tray.querySelector(`.item.play[data-id=${x}]`)); })() && !!game.hud.tray.querySelector(".item.play.want[data-id=sit]")'), `(${await state('[...game.hud.tray.querySelectorAll(".item")].map((x) => x.dataset.id + (x.className.includes("want") ? "!" : "")).join(" ")')})`);
await state('(game.hud._use("paw"), 1)');
await state('(game.hud._use("sit"), 1)');
check('…another picture during a trick switches to it', await state('game.visit.trickNow?.kind === "sit"'));
await until('!game.visit.trickNow', 30000);
check('…the sit is done and so is the wish', await state('game.wishes.done === window.__wd + 1'));
{
  const g = (pts, onDino) => state(`(() => { const H = innerHeight, P = { kind: ${onDino} ? "dino" : null, actor: ${onDino} ? game.visit.actor : null, t0: performance.now() - 500, path: ${JSON.stringify(pts)}.map(([x, y]) => ({ x: x * H, y: y * H })) }; const r = game._trickGesture(P); const k = game.visit.trickNow?.kind ?? null; game.visit.trickNow = null; return r ? k : null; })()`);
  const loop = Array.from({ length: 30 }, (_, i) => [0.5 + 0.15 * Math.cos(i / 29 * 7), 0.5 + 0.15 * Math.sin(i / 29 * 7)]);
  const down = Array.from({ length: 8 }, (_, i) => [0.5, 0.3 + i * 0.04]);
  const rub = Array.from({ length: 30 }, (_, i) => [0.5 + (i % 2 ? 0.05 : -0.05), 0.5 + 0.005 * i]);
  const up = [...down].reverse();
  check('…a circle drawn anywhere is a spin, a stroke down over it a sit; a stroke up over it is petting, not a trick (speak has no gesture, #71); a rub, a stroke elsewhere or circles stroked on it neither', await g(loop, false) === 'spin' && await g(down, true) === 'sit' && await g(up, true) === null && await g(rub, true) === null && await g(down, false) === null && await g(up, false) === null && await g(loop, true) === null);
  // speak (#71): its picture makes it call out (its own voice, sound waves), and a wish for it is done that way
  await state('(() => { const a = game.actors[0]; for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.wishes.start(a, "trick", "speak"); window.__wd = game.wishes.done; window.__calls = 0; window.__c0 ??= game.fx.calls; game.fx.calls = function (...x) { window.__calls++; return window.__c0.apply(this, x); }; return 1; })()');
  check('…speak: a mouth with sound waves in the play pocket, and it beckons for its wish', await state('!!game.hud.tray.querySelector(".item.play.want[data-id=speak]")'));
  await state('(game.hud._use("speak"), 1)');
  await until('game.visit.trickNow?.kind === "speak" && game.visit.trickNow.called', 10000);
  await until('!game.visit.trickNow', 20000);
  check('…it calls out loudly, sound waves roll out of its mouth, and the wish is done', await state('window.__calls >= 3 && game.wishes.done === window.__wd + 1'), `(${await state('window.__calls + " waves"')})`);
  await state('(game.fx.calls = window.__c0, 1)');
  check('…a trick takes its time (paw 4.4 s of game time, held long enough to be seen: #83)', await state('new Promise((ok) => { game.visit.trick("paw"); const t0 = game.time; const i = setInterval(() => { if (!game.visit.trickNow) { clearInterval(i); ok(game.time - t0 > 4); } }, 50); setTimeout(() => { clearInterval(i); ok(false); }, 30000); })'));
  // the camera steps back for a trick, calmly (owner, #83: "as long as it does not shake or move too fast"): a spring
  // that sets off gently, no faster than 4.5 m/s of game time (the old ease: 6–8 m/s in the first frame) and never back and forth
  await until('!game.visit.trickNow && game.world._camV.length() < 0.01', 20000);
  const calm = await state(`new Promise((ok) => { const W = game.world, s = []; let last = null, prev = null, vmax = 0, rev = 0;
    const tick = () => { const p = W.camPos.clone(), t = game.time;
      if (last && t > last.t) { const v = p.clone().sub(last.p).divideScalar(t - last.t); vmax = Math.max(vmax, v.length()); if (prev && v.length() > 0.05 && prev.length() > 0.05 && v.dot(prev) < 0) rev++; prev = v; }
      last = { p, t }; if (game.visit.trickNow || t - t0 < 1) requestAnimationFrame(tick); else ok({ vmax: +vmax.toFixed(2), rev, moved: +p.distanceTo(p0).toFixed(2) }); };
    const p0 = W.camPos.clone(), t0 = game.time; game.visit.trick("sit"); requestAnimationFrame(tick); })`);
  check('…and the camera steps back for it calmly: no faster than 4.5 m/s, never back and forth (#83)', calm.vmax > 0.2 && calm.vmax < 4.5 && calm.rev === 0, JSON.stringify(calm));
  // #83: the tricks are big, every species its own. Measured on a model of every species (baby and grown-up) at the
  // trick's peak: the paw goes up more than a leg's length, sitting drops the hips and tips the body up with the head
  // held high; the T. rex bows (tail up, head down), the Ankylosaurus rolls onto its back
  const big = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES_IDS, SPECIES } = await import('./src/dino/species.js'), { tricksOf } = await import('./src/dino/tricks.js');
    const bad = [], V = game.camera.position.constructor;
    for (const id of SPECIES_IDS) for (const st of [0, 2]) {
      const m = new DinoModel(id, { seed: 3 }, st), w = (b) => b.getWorldPosition(new V());
      const settle = (set) => { for (const k in m.pose) m.pose[k] = 0; set(m.pose); for (let i = 0; i < 150; i++) m.update(1 / 60); m.group.updateMatrixWorld(true); };
      settle(() => {});
      const W = m.pawPose, L = m.legs.find((l) => l.kind === (W.leg === 'arm' ? 'fore' : W.leg) && l.side === W.side), len = L.L.reduce((x, y) => x + y, 0) * m.scale;
      const r = { foot: w(L.footBone).y, hip: w(m.B.hips).y, head: w(m.B.head).y, tail: w(m.tail[m.tail.length - 1]).y, ch: w(m.B.chest), hp: w(m.B.hips) };
      const tilt = (c, h) => Math.atan2(c.y - h.y, Math.hypot(c.x - h.x, c.z - h.z));
      const kinds = tricksOf(SPECIES[id]), n = id + st;
      if (kinds.includes('paw')) { settle((P) => { P.paw = 1; }); const up = (w(L.footBone).y - r.foot) / len; if (up < 1) bad.push(n + ' paw up ' + up.toFixed(2)); }
      settle((P) => { P.sitUp = 1; });
      const drop = (r.hip - w(m.B.hips).y) / r.hip, tip = tilt(w(m.B.chest), w(m.B.hips)) - tilt(r.ch, r.hp), head = w(m.B.head).y / r.head;
      if (drop < 0.4 || tip < 0.6 || head < 0.75) bad.push(n + ' sit ' + [drop, tip, head].map((x) => x.toFixed(2)));
      if (kinds.includes('roll')) { settle((P) => { P.roll = 1; }); const up = new V(0, 1, 0).applyQuaternion(m.inner.getWorldQuaternion(m.inner.quaternion.clone())).y; if (up > -0.5) bad.push(n + ' roll ' + up.toFixed(2)); }
      if (kinds.includes('bow')) { settle((P) => { P.bodyPitch = -(SPECIES[id].bow ?? 0.55); P.tailLift = 1; }); const tail = (w(m.tail[m.tail.length - 1]).y - r.tail) / r.hip, hd = (r.head - w(m.B.head).y) / r.hip; if (tail < 0.4 || hd < 0.3) bad.push(n + ' bow ' + [tail, hd].map((x) => x.toFixed(2))); }
      if (kinds.includes('paw') === (kinds.includes('bow') || kinds.includes('roll'))) bad.push(n + ' has ' + kinds);
      m.dispose();
    }
    return bad.join('; ');
  })()`);
  check('…the tricks are big (#83): a paw goes up more than a leg\'s length, a sit drops the hips and tips the body up, head high; the T. rex bows, the Ankylosaurus rolls over', big === '', `(${big})`);
  // a species that does another trick: its wish, its picture and the chest tap are that trick, never a paw it cannot give
  // (game.idle = 0 here too: the check of every species' poses above is long, and the close-up nobody touched for 45 s of
  // game time closed by itself before the chest tap below)
  await state('(() => { game.idle = 0; const a = game.actors[0]; for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); window.__spec = a.spec; a.spec = { ...a.spec, tricks: ["roll", "sit"] }; game.wishes.start(a, "trick", "paw"); window.__wd = game.wishes.done; game.hud.openPocket("play"); return 1; })()');
  check('…a species that rolls over instead: a wish for a paw becomes its own trick, its picture is in the bubble, the play pocket has it (no paw) and it beckons',
    await state('(() => { const a = game.actors[0], w = game.wishes.of(a); return w?.item === "roll" && w.icon === game.icon("roll") && !game.hud.tray.querySelector(".item.play[data-id=paw]") && !!game.hud.tray.querySelector(".item.play.want[data-id=roll]"); })()'),
    `(${await state('JSON.stringify({ w: game.wishes.of(game.actors[0])?.item, row: [...game.hud.tray.querySelectorAll(".item")].map((x) => x.dataset.id + (x.className.includes("want") ? "!" : "")).join(" ") })')})`);
  // (what counts is that the roll did this wish: another wish done meanwhile also moved the count, and the step failed now and then)
  // (game.idle = 0: the steps above take a long while without a real touch, and a close-up nobody touches for 45 s
  // closes by itself, mid-roll; a child's tap on the chest is a touch)
  await state('(() => { game.idle = 0; window.__rolled = false; window.__did0 = game.wishes.did; game.wishes.did = function (a, k, i) { const r = window.__did0.call(this, a, k, i); if (k === "trick" && i === "roll" && r) window.__rolled = true; return r; }; game.visit.tap(1); return 1; })()');
  await until('game.visit.trickNow?.kind === "roll"', 10000);
  await until('!game.visit.trickNow', 20000);
  check('…a tap on its chest rolls it over, and that is the wish done', await state('window.__rolled && game.wishes.done > window.__wd'), `(${await state('JSON.stringify({ rolled: window.__rolled, done: game.wishes.done - window.__wd, wishes: game.wishes.list.map((w) => w.kind + ":" + w.item) })')})`);
  await state('(game.wishes.did = window.__did0, 1)');
  await state('(game.actors[0].spec = window.__spec, 1)');
}
await state('game.hud.closeTray()');
await state('game.hud.closeTray()');
await until('!game.growShow', 60000); // (a trick wish can be the one that makes it grow up: that show freezes it and zooms in, rightly)
check('…and the visit ends', await state('game.mode === "play" && !game.actors[0].frozen && !game.zone'), await state('JSON.stringify({ mode: game.mode, open: game.hud.open, frozen: game.actors[0].frozen, zone: !!game.zone, st: game.actors[0].state, emote: game.actors[0].emote?.name ?? null, wish: game.wishes.list.map((w) => w.kind), mud: !!game.actors[0].mud, rain: !!game.weather?.raining, n: game.actors.length })'));
await state('(delete game._checkMeter, 1)'); // (the meter again: held since the teeth close-up)

// a little pile: one tap, the shovel takes it to the flower row, a flower grows there and a star flies off
// (a quiet stage first: no pile it made by itself, nothing in the hand, no gesture running – a gesture makes it "busy")
const calm = '(() => { const a = game.actors[0]; game._clearHeld?.(); game.hud.closeTray(); game.items.clearPoops(); a.poopT = 0; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState("idle"); a.idleFor = 30; return 1; })()';
await state(calm);
check('no piles in the first minutes of a new game', await state('(game.save.wishes = 0, game.canPoop(game.actors[0]))') === false && await state('(game.save.wishes = 9, game.canPoop(game.actors[0]))') === true, `(${await state('JSON.stringify({ mode: game.mode, night: game.night, state: game.actors[0].state, busy: !!game.actors[0].busy, piles: game.items.poops.length })')})`);
{
  await state(calm);
  // the camera may still be flying back from the close-up (slow on CI): aim only once it stands still
  await until(`new Promise((ok) => { const c = game.camera.position.clone(); setTimeout(() => ok(!game.world.camFocus && !game.zone && game.camera.position.distanceTo(c) < 0.002), 400); })`);
  // put the pile where a touch reaches it and nothing else (a dinosaur, a present) is in front of it
  // (the meter does not spend stars on a present meanwhile: the checks count them exactly; a run saw −4)
  const spot = await state(`(() => { game._checkMeter = () => {}; window.__st = game.save.stars;
    // (a handful of easy spots first, then a grid over the park: the dinosaurs may stand on any of them)
    const B = game.world.bounds, grid = [];
    for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) grid.push([i * B.rx * 0.22, j * B.rz * 0.25]);
    for (const [x, z] of [[0.9, 0.5], [-0.9, 0.6], [0.2, 0.8], [1.3, 0.1], [-1.3, 0.1], [0, 0.3], ...grid]) {
      const p = game.items.spawnPoop(game.actors[0].pos.clone().set(x, 0, z));
      const q = p.pos.clone().setY(0.2).project(game.camera), sx = (q.x * 0.5 + 0.5) * innerWidth, sy = (-q.y * 0.5 + 0.5) * innerHeight;
      const ray = game._ray(sx, sy);
      if (sx > 20 && sx < innerWidth - 20 && sy > 80 && sy < innerHeight - 140 && game.items.pick(ray)?.item === p && !game._pickActor(ray) && !(game.present && ray.distanceSqToPoint(game.present.pos.clone().setY(0.5)) < 0.81)) return [sx, sy];
      game.items.clearPoops();
    } return null; })()`);
  check('…a pile counts as one of the things asked', !!spot && await state('game.wishes.asked >= 1 && game.items.poops.length === 1'));
  await page.mouse.click(...spot);
  if (!await gameWait(page, 'game.items.poops[0]?.phase !== "sit"', 5000, 100).then(() => true, () => false)) {
    console.log('   (the touch did not reach the pile: ' + await state(`JSON.stringify({ at: (() => { const e = document.elementFromPoint(${spot[0]}, ${spot[1]}); return e === game.canvas ? 'canvas' : e ? e.tagName + '.' + e.className : null; })(), mode: game.mode, held: game.held, pile: game.items.poops.map((p) => [p.phase, +p.age.toFixed(1)]), pick: game.items.pick(game._ray(${spot[0]}, ${spot[1]}))?.kind ?? null, rewards: game.rewards.active, grow: !!game.growShow })`) + ')');
    await page.mouse.click(...spot);
  }
  await until('game.save.flowers === 1 && game.items.poops.length === 0');
  check('a tap on a pile: the shovel takes it away and a flower grows', await state('game.save.stars === window.__st + 1 && game.items.flowers.length === 1'));
  await state('(game.items.spawnPoop(game.actors[0].pos.clone().set(0.9, 0, 0.5)).age = 1e4, 1)');
  await until('game.items.poops[0]?.phase === "beetle"');
  await state('(game.items.poops[0].t = 40, 1)');
  await until('game.items.poops.length === 0');
  check('a pile nobody cleans up is rolled away by a dung beetle', await state('game.save.flowers === 1 && game.save.stars === window.__st + 1'), `(${await state('JSON.stringify({ flowers: game.save.flowers, stars: game.save.stars - window.__st, states: game.actors.map((a) => a.state), ball: game.items.balls.length })')})`);
  await state('(delete game._checkMeter, game.save.stars = 0, game._updateMeter(), 1)');
}
await state('(game.actors[0].data.xp = Math.min(game.actors[0].data.xp, 4), 1)'); // (the first baby grows fast: keep it a baby until the test asks it to grow)
// a small ouch: the dinosaur asks for a plaster, the close-up has it, and the wrong thing is gently refused
// (a present the play so far has earned is put aside meanwhile: while one waits there is no close-up, #66; it is followed below)
await until('!game.presentFlying', 10000);
await state('(window.__present = game.present, game.present = null, game.director.hold(1e9), 1)'); // (the director would land it again from the save: held, #78)
check('a bump asks for a plaster', await state('(game.actors[0].hurt("bump"), game.actors[0].needsCare)') === 'plaster' && await state('game.visitCandidate() === game.actors[0] && game.hud.cats.visit.classList.contains("want")'));
await state('(game.hud._cat("visit"), 1)');
check('…the visit has plaster and medicine ready', await state('game.mode === "visit" && game.hud.tray.querySelectorAll(".item.care").length') === 2);
await state('(window.__xp = game.actors[0].data.xp, game.visit.treat("medicine"))');
await until('!game.visit.cure');
check('…medicine is not what a bump needs', await state('game.actors[0].data.ouch') === 'bump');
await state('game.visit.treat("plaster")');
await until('!game.actors[0].data.ouch');
check('…a plaster makes it better', await state('game.actors[0].data.plaster > 0 && game.actors[0].data.xp > window.__xp && !!game.actors[0].model.careObj && game.hud.tray.querySelectorAll(".item.care").length === 0'));
await state('game.hud.closeTray()');
await state('(game.present = game.present ?? window.__present ?? null, window.__present = null, game.director.holdUntil = 0, 1)');

await state('(game.unwatch(window.__xpCap), game.actors[0].data.xp = Math.min(game.actors[0].data.xp, 4), window.__xpCap = game.every(() => { const a = game.actors[0]; if (a) a.data.xp = Math.min(a.data.xp, 4); }), 1)'); // (a baby until the presents below: all the play in between would grow it, and then the present waiting is a nest of eggs, not a gift box)
// new toys: trampoline and fetching stick (they come out of gift boxes)
await state('(window.__tst = [], window.__tsi = game.every(() => { const s = game.actors[0].state; if (window.__tst.at(-1) !== s) window.__tst.push(s); }), game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.actors[0].cool = {}, game.useItem("trampoline"))');
await until('game.actors[0].state === "bounce" || (game.actors[0].cool.tramp ?? 0) > 0'); // (a bounce is over in a blink at test speed)
check('the trampoline is bounced on', true);
await until('(game.actors[0].cool.tramp ?? 0) > 0 && game.actors[0].state !== "hopoff"', 15000);
await state('(game.unwatch(window.__tsi), 1)');
check('…and it hops off over the rim, not walking through it (#69)', await state('window.__tst.join(" ").includes("bounce hopoff")'), `(${await state('window.__tst.join(" ")')})`);
{ // walking across the park, the trampoline is in the way: round it, never through it (#69)
  // (round it where there is room; a small park may leave none: then it hops across the mat, never walks through it)
  const across = await state(`new Promise((ok) => { const a = game.actors[0], t = game.items.tramps[0], V = a.pos.constructor; a.cool.tramp = 1e9; let deep = 0, legs = 0, hops = 0;
    // (a leg something else interrupted (a walk given up after 14 s, a friend, an emote) is started again and counted: #85)
    let cb = null, again = [], who = '';
    // (who took it over: the last goTo / stop that was not ours, as a short call stack, for the log)
    let oa = a.onArrive;
    Object.defineProperty(a, 'onArrive', { configurable: true, get: () => oa, set: (v) => { if (oa === cb && v !== cb) who = (new Error().stack || '').split('\\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/https?:[^)]*\\/src\\//, '')).join(' < '); oa = v; } });
    const leg = () => { const s = legs % 2 ? 1 : -1; cb = () => { a.setState('idle'); a.idleFor = 1e9; if (++legs < 3) leg(); else { clearInterval(i); done(); } }; a.goTo(new V(t.pos.x - s * 2.6, 0, t.pos.z + 0.05), { run: legs > 0, then: cb }); };
    const done = () => { game.wishes.off = window.__wo; delete a.onArrive; a.onArrive = oa; ok({ legs, deep, hops, again }); };
    window.__wo = game.wishes.off; game.wishes.off = true;
    a.stop(); a.pos.set(t.pos.x + 2.6, 0, t.pos.z); a.setState('idle'); a.idleFor = 1e9; leg();
    const i = setInterval(() => { const into = t.radius + a.radius * 0.7 - a.distTo(t.pos); if (into > 0.05) { if (a.hopY > 0.05) hops++; else deep = Math.max(deep, into); }
      if (legs < 3 && a.onArrive !== cb && again.length < 6) { again.push(legs + ':' + a.state + (a.emoteName ? '/' + a.emoteName : '') + ' at ' + [a.pos.x, a.pos.z].map((v) => v.toFixed(2)) + ' tramp ' + [t.pos.x, t.pos.z].map((v) => v.toFixed(2)) + ' bounds ' + [game.world.bounds.rx, game.world.bounds.rz].map((v) => v.toFixed(2)) + ' obstacles ' + game.obstacles.map((o) => [o.x ?? o.pos?.x, o.z ?? o.pos?.z, o.r ?? o.radius].map((v) => (+v).toFixed(1)).join('/')).join(' ') + ' by ' + who); leg(); } }, 20);
    setTimeout(() => { clearInterval(i); done(); }, 30000); })`);
  check('…and to everybody else it is in the way: walking across, round it or hopping over it (#69)', across.legs === 3 && across.deep === 0, `(${JSON.stringify(across)}: legs walked of 3, metres walked into it, samples hopping over it, legs started again after something else took over)`);
  { // a gift box right beside the mat leaves no way round on that side: the other side, or a hop across (#104)
    const past = await state(`new Promise((ok) => { const a = game.actors[0], t = game.items.tramps[0], V = a.pos.constructor, o = { pos: new V(t.pos.x - 0.4, 0, t.pos.z + (t.pos.z > 0 ? -1.15 : 1.15)), radius: 0.55, test: true };
      const keep = t.pos.clone(); t.pos.set(Math.max(-0.6, Math.min(0.6, t.pos.x)), 0, t.pos.z > 0 ? 0.5 : -0.5); o.pos.set(t.pos.x - 0.4, 0, t.pos.z + (t.pos.z > 0 ? -1.15 : 1.15));
      game.obstacles.push(o); const wo = game.wishes.off; game.wishes.off = true;
      a.stop(); a.pos.copy(a._reachable(new V(t.pos.x - 2.6, 0, t.pos.z))); a.setState('idle'); a.idleFor = 1e9;
      let arrived = false; const t0 = game.time;
      a.goTo(new V(t.pos.x + 2.6, 0, t.pos.z + 0.05), { then: () => { arrived = true; a.setState('idle'); a.idleFor = 1e9; } });
      const i = setInterval(() => { if (!arrived && game.time - t0 < 12) return; clearInterval(i);
        game.obstacles.splice(game.obstacles.indexOf(o), 1); game.wishes.off = wo; t.pos.copy(keep);
        ok({ arrived, secs: +(game.time - t0).toFixed(1), at: [a.pos.x, a.pos.z].map((v) => +v.toFixed(2)), state: a.state }); }, 20); })`);
    check('…and with a gift box right beside it, it still gets past (#104)', past.arrived && past.secs < 9, `(${JSON.stringify(past)})`);
  }
  await state('(game.actors[0].cool.tramp = 0, 1)');
}
await state('(game.items.clear(), game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.useItem("stick"))');
await until('game.items.sticks[0]?.home === true'); // (carrying takes a blink at test speed: only the result is checked)
check('the stick is fetched and brought back', await state('!game.items.sticks[0].carrier && (game.actors[0].cool.play ?? 0) > 0'));
await state('game.items.clear()');

// zoom: the wheel (or a pinch) comes closer, and night brings back the overview
await page.mouse.move(512, 420); await page.mouse.wheel(0, -400);
await gameWait(page, "game.world.zoom > 1.2", 3000).catch(timedOut());
check('the view can be zoomed', await state('game.world.zoom > 1.2'), `(×${await state('game.world.zoom.toFixed(2)')})`);
await state('game.setNight(true)');
await until('game.actors[0].state === "sleep"');
check('dinosaur sleeps at night', await state('game.world.zoom === 1'));
// (a sleeper is drawn to its bed, which may still be settling: what counts is that it ends up there)
const inBed = '(() => { const a = game.actors[0], b = game.beds.spot(a); return !!b && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < Math.max(0.4, a.radius * 0.6); })()'; // (a big one beside a waiting present lies down at the edge of its bed)
if (!await state(inBed)) console.log('   (not in bed yet: ' + await state('(() => { const a = game.actors[0], b = game.beds.spot(a); return JSON.stringify({ a: [a.pos.x, a.pos.z], bed: b && [b.pos.x, b.pos.z], state: a.state, t: a.stateT }); })()') + ')');
await until(inBed, 15000);
check('…in its own bed', true);
await state('game.setNight(false)');
await until('game.actors[0].state !== "sleep"');
check('dinosaur wakes in the morning', true);

// decorations: balloons are there from the start; more can be added, moved with a finger and tidied away
check('park starts with balloons', await state('game.decor.has("balloons") && !game.decor.has("nest")'));
const thumbs = await state('(game.hud._cat("place"), game.hud.tray.querySelectorAll(".item").length)');
await state('game.usePlace("nest")');
check('a decoration can be put in the park', await state('game.decor.count("nest") === 1 && game.here.decor.some((d) => d.id === "nest")'), `(${thumbs} pictures in the tray)`);
await state('(game.usePlace("nest"), game.usePlace("nest"), game.usePlace("nest"))');
check('…up to three of a kind', await state('game.decor.count("nest")') === 3);
await state('(game.decor.poke(game.decor.list[0]), game.hud.closeTray(), game.world.resetZoom(), 1)'); await advance(page, 2);
{ // drag one nest to the middle of the park, then another one onto the toy box
  // A touch goes to whatever is in front: a ball, a waiting present, a dinosaur. So look for a
  // spot on a nest that the game itself would give to that nest (and wait if there is none yet).
  // (any: the one already in the middle may be taken too, as the last choice: the others can stand right behind it, seen under load)
  const freeNest = async (any = false) => {
    for (let n = 0; n < 60; n++) {
      // (a present the play has earned lands in the middle at the front, in front of the back nests – since #62 the morning
      // brings one that waited: it is moved to the side, the drag is what is checked here)
      const hit = await state(`(() => {
        const far = (d) => Math.hypot(d.u, d.v) > 0.7;
        for (const it of game.decor.list.filter((d) => d.id === 'nest' && (${any} || far(d))).sort((a, b) => far(b) - far(a))) for (const [ox, oy] of [[0, 0], [0, -24], [26, 0], [-26, 0], [0, 22], [40, -18], [-40, -18]]) {
          const p = it.pos.clone().setY(0.4).project(game.camera);
          const x = (p.x * 0.5 + 0.5) * innerWidth + ox, y = (-p.y * 0.5 + 0.5) * innerHeight + oy;
          if (x < 20 || x > innerWidth - 20 || y < 70 || y > innerHeight - 150) continue;
          if (document.elementFromPoint(x, y) !== game.canvas) continue; // (a button of the rail or a window in front: seen once the gate no longer kept the decorations off its way)
          const ray = game._ray(x, y);
          if (game.items.pick(ray) || (game.present && ray.distanceSqToPoint(game.present.pos.clone().setY(0.5)) < 0.81) || game._pickActor(ray)) continue;
          if (game.decor.pick(ray) === it) { for (const a of game.actors) if (!a.frozen && !a.script) { a.stop(); a.setState('idle'); a.idleFor = 30; } return [x, y, it.u, it.v]; } // (and nobody walks in front of it before the touch lands: 30 s of game time, 4 was half a second with ?fast=8 and too short under load)
        }
        return null; })()`);
      if (hit) return hit;
      // (half way: the dinosaurs step aside to the front corners (the nests are at the back, where a big one in a back corner still hides one); what is checked here is the drag, not the crowd. Seen twice: #59 merge)
      // (and a present that landed in front of the nests moves to a front corner: seen under load, when the play so far had earned one;
      // again every few tries: a change-over can walk a new one in, in front of the nests, after the first step aside)
      if (n >= 30 && n % 8 === 6) await state(`(() => { const B = game.world.bounds; game.actors.forEach((a, i) => { if (a.frozen || a.script) return; a.stop(); a.pos.set((i % 2 ? 1 : -1) * B.rx * 0.9, a.pos.y, B.rz * 0.9); a.setState('idle'); a.idleFor = 30; });
        const P = game.present; if (P) { P.pos.set(B.rx * 0.85, 0, Math.sign(game.camera.position.z) * B.rz * 0.85); P.prop.group.position.x = P.pos.x; P.prop.group.position.z = P.pos.z; } })()`);
      await advance(page, 0.5);
    }
    const why = await state(`JSON.stringify(game.decor.list.filter((d) => d.id === 'nest').map((it) => { const p = it.pos.clone().setY(0.4).project(game.camera), x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight, ray = game._ray(x, y); return { uv: [+it.u.toFixed(2), +it.v.toFixed(2)], xy: [Math.round(x), Math.round(y)], item: !!game.items.pick(ray), present: game.present ? [+game.present.pos.x.toFixed(2), +game.present.pos.z.toFixed(2), +ray.distanceSqToPoint(game.present.pos.clone().setY(0.5)).toFixed(2)] : null, actor: game._pickActor(ray)?.data.sp ?? null, decor: game.decor.pick(ray)?.id ?? null }; }))`);
    throw new Error('no nest can be touched: something stands in front of every one of them ' + why);
  };
  // (aim only once the camera stands still: it glides back from a zoom or a close-up)
  await until(`new Promise((ok) => { const c = game.camera.position.clone(); setTimeout(() => ok(!game.world.camFocus && game.camera.position.distanceTo(c) < 0.002), 400); })`);
  const [x, y, u0, v0] = await freeNest();
  const before = await state(`JSON.stringify({ mode: game.mode, rw: game.rewards.active, open: game.hud.open, held: !!game.held, pick: game.decor.pick(game._ray(${x}, ${y}))?.id ?? null, at: [${Math.round(x)}, ${Math.round(y)}] })`);
  await page.mouse.move(x, y); await page.mouse.down();
  const down = await state('JSON.stringify([...game.pointers.values()].map((P) => P.kind ?? "-"))');
  await page.mouse.move(512, 430, { steps: 8 }); await page.waitForTimeout(300); // (wall clock: the finger rests a moment; the game times a press by the clock (Game._stroking))
  check('a decoration is picked up by dragging', await state('document.getElementById("hud").dataset.carry === "1"'), `(${before} down: ${down} el: ${await state(`document.elementFromPoint(${x}, ${y})?.id || document.elementFromPoint(${x}, ${y})?.className`)})`);
  await page.mouse.up(); await page.waitForTimeout(200); // (wall clock: the finger is lifted, the drop is read on the next frames)
  const moved = await state('game.decor.list.filter((d) => d.id === "nest").map((d) => Math.hypot(d.u, d.v)).sort()[0]');
  check('…and stays where it was put', moved < 0.6 && await state('game.here.decor.some((d) => d.id === "nest" && Math.hypot(d.u, d.v) < 0.6)'), `(${u0.toFixed(2)}, ${v0.toFixed(2)} → ${moved.toFixed(2)} from the middle)`);
  // (a dinosaur may walk in front between finding the nest and touching it: then try again)
  let x2, y2, carried = false, tries = 0, kinds = [];
  for (; tries < 4 && !carried; tries++) {
    [x2, y2] = await freeNest(true);
    await page.mouse.move(x2, y2); await page.mouse.down();
    kinds.push(await state('[...game.pointers.values()].map((P) => P.kind ?? "-").join()'));
    await page.mouse.move(x2 + 40, y2 + 60, { steps: 4 });
    carried = await gameWait(page, '!!document.getElementById("hud").dataset.carry', 3000, 100).then(() => true, () => false);
    if (!carried) { await page.mouse.up(); await page.waitForTimeout(400); } // (wall clock: as above)
  }
  await page.mouse.move(512, 740, { steps: 8 });
  // (on a slow machine the frame that notices "over the toy box" can be a while: wait for it, do not guess)
  const over = await gameWait(page, 'document.getElementById("hud").dataset.carry === "over"', 8000, 100).then(() => true, () => false);
  await page.mouse.up();
  const tidy = 'game.decor.count("nest") === 2 && game.here.decor.filter((d) => d.id === "nest").length === 2 && !document.getElementById("hud").dataset.carry';
  await gameWait(page, tidy, 8000, 100).catch(timedOut());
  check('…or tidied away into the toy box', await state(tidy), `(over the box: ${over}, nests: ${await state('game.decor.count("nest")')}, carry: ${await state('document.getElementById("hud").dataset.carry ?? "-"')}, picked from ${Math.round(x2)},${Math.round(y2)}, carried: ${carried} after ${tries} tries, under the finger: ${kinds.join(' | ')})`);
}

await state('(game.unwatch(window.__xpCap), game.actors[0].data.xp = Math.min(game.actors[0].data.xp, 4), 1)');
// a full star meter turns into a gift box that flies into the park; opening it starts a reward scene
// (the play so far may already have earned one: then that present is the one we follow)
await state('(() => { const [p, pend] = window.__gift ?? []; if (p && !game.present && !game.presentFlying && !game.here.pending) { game.present = p; game.here.pending = pend; } else p?.prop.group.removeFromParent(); window.__gift = null; return 1; })()');
const paid = await state('(() => { if (game.present || game.presentFlying || game.here.pending) return { already: true, pending: !!game.here.pending }; const need = game.starsNeeded; game.save.stars = need + 1; game._checkMeter(); return { left: game.save.stars, need, pending: !!game.here.pending }; })()');
check('the stars are paid when the present leaves the meter', paid.pending && (paid.already || paid.left === 1), paid.already ? '(earned by playing)' : `(${paid.need} stars)`);
await until('game.present && game.present.prop.landed');
// … and it is still there after closing and opening the game
await state('game.persist()');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started');
await state('(game.wishes.off = true, 1)');
await until('game.present && game.present.prop.landed');
check('an unopened present survives a reload – and stars buy gift boxes, never eggs', await state('game.present.kind') === 'gift', `(${await state('JSON.stringify({ kind: game.present.kind, stage: game.actors[0].stage, xp: game.actors[0].data.xp, pending: game.here.pending })')})`);
const unBefore = await state('game.save.unlocked.length');
await state('game.openPresent()');
check('present opens a reward scene', await state('game.rewards.active'));
// a reload in the middle of the gift scene must not lose the box (its stars are already spent)
await state('game.persist()');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started');
await state('(game.wishes.off = true, 1)');
await until('game.present && game.present.prop.landed');
check('a reload while the gift box opens brings the same box back', await state(`game.present.kind === "gift" && game.save.unlocked.length === ${unBefore}`));
await state('game.openPresent()');
await until('!game.rewards.active', 90000);
check('reward scene finishes by itself, with something new in the toy box', await state(`game.save.unlocked.length === ${unBefore} + 1`));
check('…and only then is the saved present cleared', await state('game.here.pending === null'));
await state('(game.hud.closeTray(), 1)');
await until('game.mode === "play" && game.arrivals.length === 0');
{ const first = await state('({ unlocked: game.save.unlocked, dress: !game.hud.cats.dress.hidden, place: !game.hud.cats.place.hidden, album: !game.hud.albumBtn.hidden, open: Object.keys(game.save.open ?? {}).filter((k) => game.save.open[k]), playT: Math.round(game.save.playT ?? 0) })');
  check('the first gift box (the binoculars came by the clock in this run) is a hat: dress-up arrives', first.unlocked.includes('cowboy') && first.dress && !first.place && !first.album, JSON.stringify(first)); }
check('his binoculars and the dinosaurs\' pair are one thing: no second binoculars gift (#48)', await state('import("./src/game.js").then((m) => game.save.unlocked.includes("look") && game.outfitsOwned.includes("binocs") && !m.UNLOCK_ORDER.includes("binocs"))'));

// a new dinosaur is earned by raising the baby: when it has grown, a nest of eggs arrives (no stars involved)
check('no nest while the baby is still a baby', await state('game._eggDue() === false && game.actors[0].stage === 0'));
await state('(() => { const a = game.actors[0]; window.__st = game.save.stars; a.data.xp = 19; game.reward(a, "test", 1, 0); })()');
await until('game.actors[0].stage === 1 && !game.growShow', 90000);
await until('game.present && game.present.kind === "egg" && game.present.prop.landed');
check('the baby has grown: a nest of eggs arrives', await state('game.save.stars === window.__st && game.here.pending.kind === "egg"'));
await state('game.openPresent()');
await until('!game.rewards.active && game.actors.length === 2', 90000);
check('…and a second dinosaur hatches', await state('game.actors[1].stage === 0 && game._eggDue() === false'));
// from the ninth egg on, the youngest has to be all grown up, not just a kid (#111); a family of 8 with a species left
check('from the ninth egg on, a nest waits until the youngest is all grown up (#111)', await state(`import("./src/game.js").then((m) => {
  const due = (xps) => game._eggDue.call({ save: { dinos: xps.map((xp, i) => ({ sp: i ? ["trex", "triceratops", "stegosaurus", "brachiosaurus", "spinosaurus", "ankylosaurus", "trex", "trex"][i - 1] : "trex", xp })), areas: {} } });
  const kid = 30, big = 200;
  return due([big, big, big, kid]) === true && due([big, big, big, big, big, big, big, kid]) === false && due([big, big, big, big, big, big, big, big]) === true && due([big, big, big, big, big, big, big, 0]) === false && m.LATE_EGG === 8;
})`));
await until('game.arrivals.length === 0');
check('with two dinosaurs comes the album (and no megaphone: #52)', await state('!game.hud.albumBtn.hidden && !game.hud.cats.call && !game.save.open.call'));
// the close-up button always shows a face, also when it became visible while everybody slept (#42)
await state('(game.setNight(true), 1)'); await advance(page, 1);
await state('(game.hud.cats.visit.querySelector("canvas")?.remove(), delete game.hud.cats.visit.dataset.who, game.hud.refreshVisit(), game.setNight(false), 1)');
await until('game.actors.every((a) => !a.asleep)');
await until('!game.here.pending || !!game.present', 60000); // (a present the night put out of sight lands again first, #128: not in the middle of the close-ups below)
check('the close-up button shows a face after a night', await state('!game.hud.cats.visit.hidden && !!game.hud.cats.visit.querySelector("canvas")'));

// one-on-one: in a close-up the others walk out of the picture and sit down to watch (#43)
await until('!game.rewards.active && !game.growShow && !game.actors.some((a) => a.growing) && game.actors.every((a) => !a.asleep && !a.script && !a.state.startsWith("wake"))', 60000); // (no close-up during a grow-up show; and all up after the night, none on a walk of its own: one still in bed or on a script is not asked to watch, Game.gatherAudience)
const visitWhy = await state('JSON.stringify({ open: game.hud.open, mode: game.mode, rw: game.rewards.active, gs: !!game.growShow, pf: !!game.presentFlying, cand: game.visitCandidate()?.data.sp ?? null })');
await state('(window.__cv = [], window.__cv0 ??= game.closeVisit, game.closeVisit = function () { window.__cv.push([+game.idle.toFixed(1), new Error().stack.split("\\n").slice(2, 6).map((l) => l.trim().replace(/\\(.*\\//, "(")).join(" < ")]); return window.__cv0.call(this); }, 1)'); // (who ends it: told if the wait below runs out)
// (no wish, ouch or squabble that would give the close-up to the other one, or keep it out of the audience: seen under load)
await until('!game.presentFlying', 20000); await state('(window.__present = game.present, game.present = null, game.director.hold(1e9), 1)'); // (a present waiting is put aside: no close-up while one waits, #66; the director would land it again: held until the favourite thing, #78)
await state('(game.squabble?.cancel(), [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), game.actors.forEach((a) => { a.data.ouch = false; }), game.items.clear(), game.select(game.actors[0], true), game.hud._cat("visit"), 1)');
if (await state('game.mode !== "visit"')) console.log('the close-up did not open:', visitWhy, '→', await state('JSON.stringify({ open: game.hud.open, mode: game.mode })'));
// (game.idle held at 0: this step is about the audience, not the close-up's own time-out, which ended it first under load, #103)
await until('(game.idle = 0, game.mode === "visit" && game.actors[1].watching === game.actors[0] && game.actors[1].state === "sit")', 60000).catch(async (e) => { console.log('the close-up was ended by:', await state('JSON.stringify(window.__cv)'), 'star:', await state('game.visit.actor?.data.sp ?? null'), 'other:', await state('(() => { const o = game.actors[1]; return JSON.stringify({ st: o.state, watching: o.watching?.data.sp ?? null, spot: o.watchSpot ? [+o.watchSpot.x.toFixed(1), +o.watchSpot.z.toFixed(1)] : null, script: !!o.script, busy: !!o.busy, asleep: o.asleep, emote: o.emote?.name ?? null }); })()')); throw e; });
await state('(game.closeVisit = window.__cv0, 1)');
check('…the close-up shows both faces (down the left edge, #92); the one here has the ring (#52)', await state('game.hud.faces.querySelectorAll(".face").length === 2 && game.hud.faces.querySelectorAll(".face.cur").length === 1'));
// #92: the controls stand on the edges, and with a pocket open none of them is over the dinosaur's head (seen where the close-up camera is going)
check('…the faces are on the left edge, the tiles on the right edge, the open pocket beside them, and none of it covers the head (#92)', await state(`(() => {
  game.hud.openPocket('play');
  const F = game.world.camFocus, a = game.visit.actor, c = game.camera.clone(); c.fov = game.world.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(F.pos); c.lookAt(F.look); c.updateMatrixWorld();
  const p = a.model.boneWorld('head', new (game.camera.position.constructor)()).project(c), x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight;
  const R = [game.hud.faces, game.hud.ledge, game.hud.pocket].map((e) => e.getBoundingClientRect()), near = (r) => x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20;
  const box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round);
  window.__lay = { head: [Math.round(x), Math.round(y)], faces: box(R[0]), rail: box(R[1]), pocket: box(R[2]) };
  return R[0].width > 0 && R[0].right < innerWidth * 0.2 && R[1].left > innerWidth * 0.8 && R[2].width > 0 && R[2].right <= R[1].left && !R.some(near);
})()`), await state('JSON.stringify(window.__lay)'));
{
  const where = await state(`(() => {
    const s = game.actors[0], o = game.actors[1], v = o.pos.clone().setY(o.model.dims.height * o.model.scale * 0.5).project(game.camera);
    const off = Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
    const behind = o.pos.distanceTo(game.camera.position) > s.pos.distanceTo(game.camera.position) + s.sepR;
    return (off || behind) + " " + v.x.toFixed(2) + "," + v.y.toFixed(2);
  })()`);
  check('in a close-up the other one walks out of the picture and sits to watch', where.startsWith('true'), `(${where})`);
}
// (read in the same tick: a frame later an idle dinosaur may sit down again by itself, as it sometimes does)
const up = await state('(game.hud.closeTray(), JSON.stringify([game.mode, !!game.actors[1].watching, game.actors[1].state]))');
await until('game.mode === "play"');
check('…and gets up again when the close-up ends', ((m, w, st) => m === 'play' && !w && st !== 'sit')(...JSON.parse(up)), `(${up})`);

// its favourite thing: a dinosaur that grows up gets the decoration its species loves as a big present (no stars involved)
{
  const fav = await state('import("./src/dino/species.js").then((m) => m.SPECIES[game.actors[0].data.sp].favourite)');
  const F = JSON.stringify(fav);
  await state('(game.items.clear(), game.save.stars = 0, game._updateMeter(), game.director.holdUntil = 0, 1)');
  check('every species has a favourite thing, and a kid is not owed it yet', await state('Promise.all([import("./src/dino/species.js"), import("./src/dino/favourites.js")]).then(([s, f]) => s.SPECIES_IDS.every((sp) => !!f.favouriteOf(sp)) && new Set(s.SPECIES_IDS.map(f.favouriteOf)).size === s.SPECIES_IDS.length)') && await state(`game.favourites.owed().length === 0 && !game.decorOwned.includes(${F})`), `(${fav})`);
  await state('(() => { const a = game.actors[0]; window.__rw = game.save.rewards; a.data.xp = 79; game.reward(a, "test", 1, 0); })()');
  await until('game.actors[0].stage === 2 && !game.growShow', 90000);
  await until('game.present && game.present.prop.landed');
  check('the kid has grown up: a big present with its favourite thing in it', await state(`game.present.kind === "gift" && game.present.id === ${F} && game.present.prop.big === true && game.here.pending.id === ${F} && game.save.stars === 0 && game.save.rewards === window.__rw`));
  await state('game.openPresent()');
  await until('!game.rewards.active', 90000);
  check('…opening it puts the thing in the park and in the toy box', await state(`game.here.pending === null && game.save.unlocked.includes(${F}) && game.decorOwned.includes(${F}) && game.decor.has(${F}) && game.here.decor.some((d) => d.id === ${F}) && game.favourites.owed().length === 0`));
  await until('game.mode === "play"');
  // … and the dinosaur walks over by itself and does its act there (the others do not)
  // (now, not "about once a minute": on CI's software drawing a game minute is several real ones)
  // (wishes wait meanwhile: a new wish takes it off its way, and every toy can be wished for now; each try is recorded
  // with how it ended, so a visit that never ends says why, #126)
  await state(`(() => { const a = game.actors[0], F = game.favourites; window.__wo = game.wishes.off; game.wishes.off = true; window.__fv = [];
    F.__v0 ??= F._visit; F._visit = function (x, it, def) { const ok = F.__v0.call(this, x, it, def); window.__fv.push({ sp: x.data.sp, it: it.id, at: [+it.pos.x.toFixed(2), +it.pos.z.toFixed(2)], spot: x.fav?.spot && [+x.fav.spot.x.toFixed(2), +x.fav.spot.z.toFixed(2)], from: [+x.pos.x.toFixed(2), +x.pos.z.toFixed(2)], t: +game.time.toFixed(1) }); return ok; };
    if (a.fav || F.visits > 0) return; a.favNow = true; a.cool.fav = Math.min(a.cool.fav ?? 0, 0); for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); })()`);
  await until('game.favourites.visits === 1', 180000).catch(async (e) => { console.log('  favourite visits tried: ' + await state('JSON.stringify(window.__fv)')); throw e; });
  await state('(game.wishes.off = window.__wo, game.favourites._visit = game.favourites.__v0, 1)');
  await until('!game.actors[0].fav && game.actors[0].state !== "fav"');
  check('the dinosaur goes to its favourite thing by itself and uses it', await state(`game.actors[0].cool.fav > 20 && game.decor.list.every((d) => !d.user) && game.favourites.thing(game.actors[1]) === null && Number.isFinite(game.actors[0].pos.x)`));
  { // a nest (or a gift box) right where it would stand: it stands on another side of its thing, not walks at the nest for 16 s (#126)
    const moved = await state(`(() => { const a = game.actors[0], F = game.favourites, V = a.pos.constructor; window.__wo = game.wishes.off; game.wishes.off = true;
      for (const w of [...game.wishes.list]) game.wishes._end(w, false, true);
      a.stop(); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0; F.go(a); const s1 = a.fav?.spot?.clone(), thing = a.fav?.it;
      if (!s1) return { s1: null };
      // (a thing it stands on – the mud, a log – has no other side: a nest cannot be on its spot without being on the thing)
      const onIt = Math.hypot(s1.x - thing.pos.x, s1.z - thing.pos.z) < 0.5; // (standOn puts it up to 0.45 m from the middle; standing beside is 0.6 m or more)
      F._end(a.fav); a.fav = null; a.stop(); a.setState('idle'); a.idleFor = 1e9;
      if (onIt) return { s1: [s1.x, s1.z].map((v) => +v.toFixed(2)), onIt: thing.id, clear: true };
      window.__nest = { pos: s1.clone(), radius: 0.8, test: true }; game.obstacles.push(window.__nest); window.__fv0 = F.visits;
      a.favNow = true; a.cool.fav = 0; const g2 = F.go(a), s2 = a.fav?.spot;
      // (every side taken, as near the fence: it does not go now, never into the nest; it tries again later)
      if (!g2 && !a.fav) return { s1: [s1.x, s1.z].map((v) => +v.toFixed(2)), noSpot: true, clear: true, state: a.state };
      return { s1: [s1.x, s1.z].map((v) => +v.toFixed(2)), s2: s2 && [s2.x, s2.z].map((v) => +v.toFixed(2)), clear: !!s2 && s2.distanceTo(s1) > 0.8 + a.radius * 0.6 }; })()`);
    const went = moved.onIt || moved.noSpot ? true : moved.clear && await gameWait(page, 'game.favourites.visits > window.__fv0', 60000, 100).then(() => true, () => false);
    await state('(window.__nest && game.obstacles.includes(window.__nest) && game.obstacles.splice(game.obstacles.indexOf(window.__nest), 1), window.__nest = null, game.wishes.off = window.__wo, game.actors[0].cool.fav = 1e9, 1)');
    check('…with a nest where it would stand, it stands on another side and still uses it (#126)', went, `(${JSON.stringify(moved)}, state ${await state('game.actors[0].state')})`);
    await until('!game.actors[0].fav && game.actors[0].state !== "fav"');
  }
  // tidied away, it sometimes wishes for it: the picture of the thing, and putting it back is the wish done
  await state(`(() => { for (const it of game.decor.list.filter((d) => d.id === ${F})) game.decor.remove(it); game._decorChanged(); const a = game.actors[0]; a.stop(); a.setState('idle'); a.idleFor = 30; })()`);
  check('tidied away, it can wish for it (and only once the place tray is open)', await state(`(() => { const W = game.wishes, a = game.actors[0]; for (const w of [...W.list]) W._end(w, false, true);
    const was = game.save.open.place; game.save.open.place = false; const closed = W._place(a); game.save.open.place = was || true;
    window.__st = game.save.stars; window.__xp = a.data.xp; const w = W.start(a, 'place'); if (w) w.actT = 1e9;
    return closed === null && !!w && w.item === ${F} && w.icon === game.icons.decor(${F}) && W._place(game.actors[1]) === null; })()`));
  await state('(game.usePlace("nest"), 1)');
  check('…another decoration is not it', await state('game.wishes.list.length === 1 && game.save.stars === window.__st'));
  await state(`(game.usePlace(${F}), 1)`);
  check('…putting it back in the park is the wish done: a star and growth', await state(`game.wishes.list.length === 0 && game.save.stars === window.__st + 1 && game.actors[0].data.xp === window.__xp + 2 && game.decor.has(${F})`));
  await state('(game.actors.forEach((a) => { a.favNow = false; a.cool.fav = 1e9; }), game.save.stars = 0, game._updateMeter(), 1)'); // (the next steps want the park to themselves)
}

// binoculars: the view narrows, a finger looks around, and what rests in the middle is named
check('binoculars come up', await state('(game.openLook(), game.mode)') === 'look' && await state('!!game.world.binoc && document.getElementById("hud").dataset.mode === "look"'));
await until('game.camera.fov < 20');
// (nothing counts as seen while the finger slides: in software drawing one frame can take longer than the 0.35 s after
// which the glass steadies on what is near the middle, and that turned the view back against the finger; restored below)
await state('(window.__vis = game.lookout._visible, game.lookout._visible = () => false, 1)');
const yaw0 = await state('game.world.binoc.yaw');
// (the furthest it went while sliding: a finger that then rests lets the glass steady on what is near the middle, by design)
await state('(window.__ymax = game.world.binoc.yaw, window.__yi = game.every(() => { window.__ymax = Math.max(window.__ymax, game.world.binoc?.yaw ?? -9); }), 1)');
const under = await state('(() => { const e = document.elementFromPoint(600, 380); return (e?.id || String(e?.className?.baseVal ?? e?.className ?? e?.tagName)).slice(0, 40); })()');
await page.mouse.move(600, 380); await page.mouse.down();
const kinds = await state('JSON.stringify({ ptr: [...game.pointers.values()].map((P) => P.kind ?? "-"), mode: game.mode, rw: game.rewards.active })');
await page.mouse.move(380, 330, { steps: 6 }); await page.waitForTimeout(150); // (wall clock: the finger rests; a flick is measured on the clock)
check('…a finger slides the view', await state('(game.unwatch(window.__yi), window.__ymax)') > yaw0 + 0.02, `(yaw ${yaw0.toFixed(3)} → max ${(await state('window.__ymax')).toFixed(3)}, now ${(await state('game.world.binoc.yaw')).toFixed(3)}; under the finger: ${under}, ${kinds})`); // (while it is down: let go, and the glass may hold on to a dinosaur)
await page.mouse.up();
await state('(game.lookout._visible = window.__vis, 1)');
await state(`(() => { const s = game.sights.all().find((x) => x.id === 'pteranodon'), v = s.pos.clone().sub(game.camera.position), B = game.world.binoc;
  B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = 14; game.lookout.idle = -1.5; game.lookout.aim = null; game.idle = 0; })()`); // (idle < 0: as if a finger had just steered there – the glass must not pull back to the dinosaur it was holding)
await until('game.lookout.said.has("pteranodon")', 20000);
check('…the Pteranodon in the sky is found and named', await state('document.querySelector(".banner b").textContent') === 'Pteranodon');
{ // more to find (issue #17): easy, medium and hard things, and what he found is remembered
  const levels = await state('(() => { const a = game.sights.all(); return [a.length, ...[1, 2, 3].map((l) => a.filter((s) => s.level === l).length)]; })()');
  check('…there are easy, medium and hard things to find', levels[0] >= 8 && levels[1] >= 3 && levels[2] >= 3 && levels[3] >= 2, JSON.stringify(levels));
  const aimAt = (id) => `(() => { const s = game.sights.all().find((x) => x.id === '${id}'), v = s.pos.clone().sub(game.camera.position), B = game.world.binoc, L = game.lookout;
    B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = 9; L.idle = -1.5; L.aim = null; L.paid.set('${id}', game.time); game.idle = 0; })()`; // (paid: no star for it, the star meter of this run stays as it was)
  await state(aimAt('nest'));
  await until('game.lookout.said.has("nest")', 20000);
  check('…the nest on the far rock is found, named and remembered', ['Pteranodon nest', 'Nest van de Pteranodon'].includes(await state('document.querySelector(".banner b").textContent')) && await state('game.save.found.includes("nest")'));
  // what a tree hides is not found (issue #25): a make-believe dragonfly right behind a trunk, then lifted clear of it
  check('…a tree can hide things', await state(`(() => { const W = game.world, cam = W.camBase, L = game.lookout; let p = null, n = 0;
    for (const o of W.occluders) { if (p || !['conifer', 'palm'].includes(o.kind) || o.z > -5) continue;
      const d = Math.hypot(o.x - cam.x, o.z - cam.z), q = cam.clone().set(o.x + ((o.x - cam.x) / d) * 1.2, 1.2, o.z + ((o.z - cam.z) / d) * 1.2);
      if (!L._visible({ id: 'probe' + n++, pos: q, r: 0.45 })) p = q; }
    if (!p) return false;
    window.__fake = { id: 'dragonfly', pos: p, r: 0.45, level: 1 };
    game.sights.all = () => [window.__fake]; L.said.delete('dragonfly'); return true; })()`));
  await state(aimAt('dragonfly'));
  await state('(window.__t = game.time, 1)');
  await until('game.time > window.__t + 3');
  check('…a dragonfly behind a tree is not found', await state('!game.lookout.said.has("dragonfly") && game.mode === "look"'));
  await state('(window.__fake.pos.y = 14, game.lookout.seen.clear(), 1)');
  await state(aimAt('dragonfly'));
  await until('game.lookout.said.has("dragonfly")', 20000);
  check('…and is found once it is in the open', true);
  await state('(delete game.sights.all, 1)');
}
{ // the big button puts them down (it breathes, so aim at its middle rather than wait for it to hold still)
  const [bx, by] = await state('(() => { game.idle = 0; const r = game.hud.lookExit.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  await page.mouse.click(bx, by);
}
check('…and they are put down again', await state('game.mode === "play" && !game.world.binoc'));
await until('Math.abs(game.camera.fov - game.world.baseFov) < 1');
// the binoculars' handling (#138: slide, flick, tap) and their first looks (#136: an easy thing shows itself) (tools/smoke-binoc.mjs)
lap('up to the binoculars');
await binocSteps({ page, state, until, check });
// the later sights (#109): they arrive one at a time on the play clock (tools/smoke-sights.mjs)
lap('binoculars');
await sightSteps({ page, state, until, check });

lap('sights');
// ball play (#68): the ball picture dragged out of the close-up's play row is a throw into the park; after the chase the
// dinosaur may play on with it by itself (a kick, a nose push, a pounce, bouncing it on its nose) or with a friend
// (a gift box waiting (stars from the binoculars' finds can fill the meter) keeps the close-up shut: opened first)
await state('(game.present && game.openPresent(), 1)');
await until('!game.present && !game.presentFlying && !game.rewards.active', 90000);
await until('game.actors.length === 2 && game.mode === "play" && game.actors.every((a) => !a.frozen && !a.asleep)');
await state('(() => { for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.items.clear(); for (const a of game.actors) { a.stop(); a.setState("idle"); a.idleFor = 30; } game.ballChoice = { moves: ["kick", "nose", "pounce", "juggle"], end: "leave", cap: 90 }; game.openVisit(game.actors[0]); return 1; })()');
await until('game.mode === "visit" && game.visit.actor === game.actors[0]');
{
  const [px, py] = await state('(game.hud.openPocket("play"), (() => { const r = game.hud.tray.querySelector(".item.play[data-id=catch]").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())');
  await page.mouse.move(px, py); await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(px + i * 5, py - i * 40);
  await page.mouse.up();
}
check('ball play: the ball picture dragged out of the close-up throws the ball into the park, and it runs after it', await state('game.mode === "play" && game.items.balls[0]?.claimedBy === game.actors[0] && game.actors[0].state === "fetchball"'), `(${await state('JSON.stringify({ mode: game.mode, st: game.actors[0].state })')})`);
// (the ball out of the park is measured only while it is free: bounced on a nose it goes where the head is, and a
// head at the rim held it a little past it, #95)
await state('(() => { const a = game.actors[0]; window.__bpo = 0; window.__bpl = null; window.__bpi = game.every(() => { const B = game.items.balls[0]; if (!B) return; if (!B.puppet) window.__bpo = Math.max(window.__bpo, (B.pos.x / game.world.bounds.rx) ** 2 + (B.pos.z / game.world.bounds.rz) ** 2); if (a.bp) { window.__bpl = a.bp.log; window.__bpt = a.bp.total; } }); return 1; })()'); // (its log, kept: every move in it, however short)
await until('game.actors[0].state === "ballplay"', 30000);
await until('game.actors[0].state !== "ballplay"', 120000);
check('…it plays on by itself: a kick, a nose push, a pounce and the ball bounced on its nose, then it leaves the ball and trots off', await state('["kick", "nose", "pounce", "juggled", "end"].every((m) => window.__bpl?.includes(m)) && !game.items.balls[0].claimedBy && game.actors[0].state !== "carry" && window.__bpo < 1.05'), `(${await state('JSON.stringify({ moves: window.__bpl, total: +(window.__bpt ?? 0).toFixed(1), out: +window.__bpo.toFixed(2), st: game.actors[0].state, claimed: !!game.items.balls[0].claimedBy })')})`);
// (the friend is kept near and free while the ball is fetched: a friend is only called from 9 m, and not in the middle of a little gesture; seen once in a big park)
await state('(() => { game.unwatch(window.__bpi); for (const a of game.actors) { a.stop(); a.setState("idle"); a.idleFor = 30; } game.ballChoice = { moves: ["friend"], end: "bring", passes: 2 }; window.__mate = []; window.__mi = game.every(() => { const f = game.actors[1], s = f.state; if (window.__mate.at(-1) !== s) window.__mate.push(s); if (game.actors[0].state === "fetchball" && s !== "ballmate") { const B = game.items.balls[0]; if (f.emote) { f.emote.end?.(f); f.emote = null; f.emoteQueue.length = 0; } if (B && f.distTo(B.pos) > 6) { f.stop(); f.pos.set(B.pos.x + (B.pos.x > 0 ? -3 : 3), 0, B.pos.z); game.world.clamp(f.pos, 1); f.setState("idle"); f.idleFor = 30; } } }); game.items.throwBall(0, -1, 5, 3, game.actors[0]); return 1; })()');
await until('game.actors[0].state === "carry"', 120000).catch(timedOut());
check('…or a friend comes to play: they kick it to each other, then it brings the ball back', await state('window.__mate.includes("ballmate") && game.actors[1].state !== "ballmate" && game.actors[0].state === "carry"'), `(${await state('JSON.stringify({ mate: window.__mate, st: game.actors[0].state })')})`);
await state('(game.unwatch(window.__mi), game.ballChoice = null, game.items.clear(), 1)');

// two dinosaurs squabble: storm clouds, then a touch from the child makes them friends again
await until('game.actors.length === 2 && game.mode === "play" && game.actors.every((a) => !a.frozen && !a.asleep)');
await state('(game.actors.forEach((a) => { a.stop(); a.setState("idle"); a.idleFor = 30; }), game._checkMeter = () => {}, window.__st = game.save.stars, 1)'); // (no present takes the peace star: the check counts stars; un-stubbed after the snack squabble)
// (close together, in the open middle, facing each other: by a fence a big one first turns round and circles its spot,
// seen 8 of the 12 s it has to meet on a fast machine and over them on a loaded one, nightly-like run 24 Dec 2026)
const tiffPlace = '(() => { const [a, b] = game.actors; a.pos.set(-(a.sepR + b.sepR + 1.5) / 2, 0, 0.3); b.pos.set(a.pos.x + a.sepR + b.sepR + 1.5, 0, 0.3); a.facePoint(b.pos); b.facePoint(a.pos); return 1; })()';
// (close together: in a big park a slow machine can spend the whole meeting time walking over)
await state(tiffPlace);
// (at eight steps a frame on a slow machine a whole squabble can pass between two looks: real speed for this bit)
// (who takes one out of its tiff, with where from: printed when a squabble ends before its time)
const tiffSpy = '(() => { window.__tiffOut = []; for (const a of game.actors.slice(0, 2)) { if (a.__ss0) a.setState = a.__ss0; const s0 = a.__ss0 = a.setState; a.setState = function (s, ...r) { if (this.state === "tiff" && s !== "tiff" && window.__tiffOut.length < 6) window.__tiffOut.push(this.data.sp + " → " + s + " @" + game.time.toFixed(1) + ": " + new Error().stack.split("\\n").slice(2, 5).map((l) => l.trim().replace(/^at /, "").replace(/\\(?https?:[^)]*\\/(src\\/[^)]*)\\)?/, "($1)")).join(" < ")); return s0.call(this, s, ...r); }; } return 1; })()';
const tiffOut = async () => JSON.stringify(await state('window.__tiffOut')) + ' ' + (await state('JSON.stringify(game.actors.slice(0, 2).map((a) => [a.data.sp, a.stage, a.state, +a.stillT.toFixed(2), !!a.script]))'));
await state(tiffSpy);
check('two dinosaurs can squabble', await state('(window.__fast = game.fast, game.fast = 1, !!game.startSquabble(game.actors[0], game.actors[1])) && game.actors.every((a) => a.state === "tiff")'));
const tiff = await state(`new Promise((done) => { const t0 = Date.now(), seen = []; const i = setInterval(() => {
  const s = game.squabble;
  if (s && seen[seen.length - 1] !== s.phase) seen.push(s.phase);
  if (!s || Date.now() - t0 > 60000) { clearInterval(i); done('over before a touch; phases seen: ' + seen.join(', ')); }
  else if (['grumble', 'bonk', 'sulk'].includes(s.phase) && game.fx.badges.length) { clearInterval(i); const ph = s.phase; game.actors[0].tap(); done(ph + ' → ' + s.phase); }
}, 20); })`);
await state('(game.fast = window.__fast, 1)');
check('…a touch makes peace', / → makeup$/.test(tiff), `(${tiff}${/ → makeup$/.test(tiff) ? '' : '; ' + await tiffOut()})`);
await until('!game.squabble');
check('…and they are friends again', await state('game.actors.every((a) => !a.script && a.state !== "tiff" && !a.data.ouch) && game.save.stars > window.__st'), `(${await state('JSON.stringify({ st: game.actors.map((a) => [a.state, !!a.script, !!a.data.ouch]), stars: game.save.stars - window.__st, presents: game.save.presents ?? null })')})`);
// a squabble about something: one snack drops between them; a second snack is the clever way out (a star, both eat)
await until('game.actors.every((a) => !a.busy && !a.asleep && !a.script)');
// (the meter does not spend stars on a present during this bit: the check counts them exactly; the ball branch's run saw −4)
await state('(game.items.clear(), game.actors.forEach((a) => { a.stop(); a.setState("idle"); a.idleFor = 30; }), game._checkMeter = () => {}, window.__st = game.save.stars, window.__fast = game.fast, game.fast = 1, 1)');
await state(tiffPlace); // (close together, as above: seen 4.4 m apart and the squabble ran out while they walked over; #59 merge)
const about = await state('game.actors[0].spec.likes[0]'), snack2 = await state('game.actors[1].spec.likes[0]');
await state(tiffSpy);
check('two dinosaurs can squabble about a snack', !!await state(`!!game.startSquabble(game.actors[0], game.actors[1], { about: ${JSON.stringify(about)} })`));
await until('game.squabble && ["grumble", "bonk", "sulk"].includes(game.squabble.phase)').catch(async (e) => { console.log('  out of the tiff: ' + await tiffOut()); throw e; });
check('…the snack drops between them and nobody takes it', await state('(() => { const f = game.squabble.food; return !!f && !f.gone && f.contested === game.squabble && game.items.findFood(game.actors[0]) !== f; })()'));
await state(`(game.give(${JSON.stringify(snack2)}, game.actors[1]), 1)`);
check('…a second snack settles it at once', await state('!!game.squabble && game.squabble.clever === true && game.squabble.phase === "makeup"'));
// (the making up itself may run at test speed again: on CI's software drawing 20 s of real time at speed 1 was too little)
await state('(game.fast = window.__fast, 1)');
await until('!game.squabble', 60000);
check('…a star for the clever way, and each gets one', await state('game.save.stars === window.__st + 1'), `(stars +${await state('game.save.stars - window.__st')}; foods: ${await state('JSON.stringify(game.items.foods.filter((f) => !f.gone).map((f) => [f.type, f.forActor && game.actors.indexOf(f.forActor)]))')})`);
await state('(delete game._checkMeter, game._checkMeter(), 1)');
await until('game.items.foods.filter((f) => !f.gone).length === 0', 30000).catch(timedOut());
check('…and both snacks are eaten', await state('game.items.foods.filter((f) => !f.gone).length === 0'), await state('JSON.stringify({mode: game.mode, night: game.night, fast: game.fast, bounds: [game.world.bounds.rx, game.world.bounds.rz], foods: game.items.foods.filter((f) => !f.gone).map((f) => [f.type, f.forActor && game.actors.indexOf(f.forActor), !!f.claimedBy, f.waitT, +f.pos.x.toFixed(2), +f.pos.z.toFixed(2)]), act: game.actors.map((a) => [a.data.sp, +a.pos.x.toFixed(2), +a.pos.z.toFixed(2), a.target && [+a.target.x.toFixed(2), +a.target.z.toFixed(2)], a.state, !!a.busy, a.asleep, a.frozen, !!a.script, a.data.needs.food.toFixed(2), !!a.food, a.data.ouch ?? null])})'));

// they play together (#21): tag and follow the leader, joining with a tap, and everything that lets go of a game
await until('game.actors.length === 2 && game.mode === "play" && game.actors.every((a) => !a.frozen && !a.asleep)');
lap('up to the games together');
await togetherSteps({ page, state, until, check });

lap('games together');
// a rain shower (#9, #10): a puddle on the lawn, a dinosaur wallows in it and comes out muddy; the sponge in the
// close-up washes it (a star). Drooping flowers: the watering can, touched on the bed, waters them (a star);
// nobody waters them, then the next shower does (no star).
await until('game.mode === "play" && game.actors.every((a) => !a.busy && !a.asleep && !a.script)');
await state('(game.items.clear(), game.actors.forEach((a) => { a.cool.fav = 1e9; }), 1)');
check('a rain shower comes over', await state('game.weather.start("test")') && await state('!game.weather.band.hidden && game.world.gloomTarget === 1'));
// (#74: not one low cloud over the park any more: clouds across the top of the screen, rain over the whole picture)
await until('game.weather.raining && game.weather.shower.t > 1.5', 30000);
check('…it rains over the whole picture, under clouds across the top of the screen (#74)', await state(`(() => { const W = game.weather, p = W.rain.geometry.attributes.position, v = new (game.camera.position.constructor)(), q = [0, 0, 0, 0]; let on = 0; for (let i = 0; i < W.n; i++) { v.fromBufferAttribute(p, i).project(game.camera); if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1) { on++; q[(v.x > 0 ? 1 : 0) + (v.y > 0 ? 2 : 0)]++; } } const r = W.band.getBoundingClientRect(); window.__rain = { on, n: W.n, q, band: [r.left, r.right, r.height] }; return W.rain.visible && on > W.n * 0.5 && q.every((k) => k > on * 0.08) && W.band.classList.contains('on') && r.left <= 0 && r.right >= innerWidth && r.height > innerHeight * 0.08; })()`), await state('JSON.stringify(window.__rain)'));
await until('game.weather.puddles.length > 0 && game.weather.puddles[0].pop > 0.85', 90000);
check('…and leaves a puddle on the lawn, in the colours of the place (#74)', await state('game.weather.puddles.every((p) => !!p.obj.parent && Number.isFinite(p.pos.x) && p.obj.userData.theme === game.world.themeId)'));
// (one goes and wallows when it is next at a loose end: no waiting for its turn here)
await until('(game.actors.forEach((a) => { if (!a.mud) a.cool.puddle = Math.min(a.cool.puddle ?? 0, 0); }), game.actors.some((a) => !!a.mud))', 20000).catch(timedOut());
// (nobody went by itself yet: the dice and its other plans decide when; send the nearest one, the wallow is what is checked)
// (the puddle is kept fresh while we wait, and made again if it dried up: nightly 25 Dec 2026 waited past PUDDLE_TIME)
await until('game.actors.some((a) => !!a.mud) || (() => { const W = game.weather; W.puddles.forEach((x) => { x.age = Math.min(x.age, 20); }); if (!W.puddles.length) { W._puddle(); return false; } const p = game.weather.puddles.find((x) => !x.user && x.pop > 0.85); if (!p || game.actors.some((a) => a.fav)) return false; const a = game.actors.filter((x) => !x.mud && !x.asleep && !x.frozen && !x.script).sort((x, y) => x.distTo(p.pos) - y.distTo(p.pos))[0]; if (!a) return false; a.stop(); a.setState("idle"); a.cool.puddle = 0; p.rolled.delete(a.id); const r = Math.random; Math.random = () => 0.5; try { game.favourites._puddle(a); } finally { Math.random = r; } return false; })()', 120000).catch(async (e) => { console.log('puddles:', await state('JSON.stringify(game.weather.puddles.map((p) => ({ pos: [p.pos.x.toFixed(2), p.pos.z.toFixed(2)], pop: p.pop.toFixed(2), age: p.age.toFixed(0), user: p.user?.data.sp ?? null, rolled: [...p.rolled] })))')); throw e; });
{
  const muddy = await state('game.actors.findIndex((a) => !!a.mud)');
  check('a dinosaur rolls in it and comes out muddy (and not unhappy)', await state(`(() => { const a = game.actors[${muddy}]; return a.mud.on.length >= 4 && a.model.mudObjs.filter(Boolean).length === a.mud.on.length && !a.data.ouch; })()`), `(${await state(`game.actors[${muddy}].data.sp`)})`);
  await until('!game.weather.shower', 90000);
  check('…the clouds move on, the sun comes back', await state('game.weather.band.hidden && !game.weather.rain.visible && game.world.gloomTarget === 0'));
  // it wishes for a wash: the close-up has the sponge, and touches scrub the patches off
  await until(`!game.actors[${muddy}].busy && !game.actors[${muddy}].script`);
  await state(`(() => { const a = game.actors[${muddy}]; a.stop(); a.setState('idle'); a.idleFor = 30; window.__st = game.save.stars; window.__xp = a.data.xp; const w = game.wishes.start(a, 'wash'); if (w) w.actT = 1e9; return 1; })()`);
  check('…and wishes for a wash (the sponge in its bubble)', await state(`game.wishes.of(game.actors[${muddy}])?.kind === 'wash' && game.wishes.of(game.actors[${muddy}]).icon === game.icon('sponge')`));
  await until('!game.presentFlying', 20000); await state('(game.present = null, game.director.hold(1e9), 1)'); // (no close-up while a present waits, #66: not what this checks; the director would land it again: held, #78)
  await state(`(game.select(game.actors[${muddy}], true), game.hud._cat('visit'), 1)`);
  await until(`game.mode === 'visit' && game.visit.actor === game.actors[${muddy}] && !!game.hud.tray.querySelector('.item[data-id="sponge"]')`);
  const [sx, sy] = await state(`(() => { const r = game.hud.tray.querySelector('.item[data-id="sponge"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  await page.mouse.click(sx, sy);
  check('…the close-up tray has the sponge, and it comes into the hand', await state('!!game.visit.wash'));
  // touches anywhere scrub, one patch after another (the next waits its turn)
  await until(`(() => { const a = game.actors[${muddy}]; if (a.mud) game.visit.scrub(); return !a.mud; })()`, 120000);
  check('…rubbing washes it clean: a star and growth', await state(`!game.actors[${muddy}].mud && game.actors[${muddy}].model.mudObjs.length === 0 && !game.wishes.of(game.actors[${muddy}]) && game.save.stars > window.__st && game.actors[${muddy}].data.xp > window.__xp && !game.visit.wash`), `(stars +${await state('game.save.stars - window.__st')})`);
  // no shower starts in a close-up (owner on #58)
  check('…no shower starts in a close-up', await state('game.mode === "visit" && game.weather.start("test") === false && !game.weather.shower'));
  // washing has come: the sponge stays in the close-up, muddy or not (#72); on a clean one it soaps: bubbles, a wiggle, no star
  await state('(game.hud.open !== "care" && game.hud.openPocket("care"), 1)');
  check('…the sponge stays in the close-up once washing has come (#72)', await state(`game.save.open.wash === true && !game.actors[${muddy}].mud && !!game.hud.tray.querySelector('.item[data-id="sponge"]')`));
  await state('(window.__st = game.save.stars, window.__xp = game.visit.actor.data.xp, window.__soaps = game.visit.soaps ?? 0, game.visit.sponge(), 1)');
  await until('(game.visit.wash?.phase === "hand" && game.visit.scrub(), (game.visit.soaps ?? 0) > window.__soaps)', 30000);
  check('…on a clean dinosaur it makes bubbles and a happy wiggle, and no star', await state(`!game.visit.actor.mud && game.save.stars === window.__st && game.visit.actor.data.xp === window.__xp && !!game.visit.wash`), await state('JSON.stringify({ stars: game.save.stars - window.__st, xp: game.visit.actor.data.xp - window.__xp, wash: game.visit.wash?.phase ?? null })'));
  // (he keeps touching: after a few spots it shakes the foam off and the sponge goes back, so his touches are strokes again – review of #72)
  await until('(game.visit.wash?.phase === "hand" && game.visit.scrub(), !game.visit.wash)', 30000);
  check('…after a few spots it shakes itself and the sponge goes back by itself', await state(`!game.visit.wash && game.visit.soaps - window.__soaps === 4 && game.save.stars === window.__st && !!game.hud.tray.querySelector('.item[data-id="sponge"]')`), await state('JSON.stringify({ soaps: game.visit.soaps - window.__soaps, wash: !!game.visit.wash })'));
  await state('(game.hud.closeTray(), game.mode === "visit" && game.closeVisit(), game.director.holdUntil = 0, 1)');
  await until('game.mode === "play"');
}
{
  // a flower bed hangs its heads: the watering can, touched on the bed, waters it
  await state('(window.__bed = game.decor.add("flowerbed", new (game.camera.position.constructor)(0.6, 0, game.world.bounds.rz * 0.35)), 1)');
  await until('window.__bed.pop > 0.95');
  // (counted before and after the wilt in one go: between two calls a wish or a poop of its own can start at 8× speed)
  // (and the garden's own clock may have wilted something already: one thirsty thing at a time, so that is watered first, quietly)
  check('flowers can droop (and that is not one of the things asked, #73)', await state('(window.__asked = game.wishes.asked, game.garden.thirsty && (game.garden._droop(game.garden.thirsty, 0), game.garden.thirsty = null), game.garden.wilt({ kind: "bed", it: window.__bed }) && window.__bed.obj.userData.droop === 1 && game.wishes.asked === window.__asked)'), await state('JSON.stringify({ asked: game.wishes.asked, before: window.__asked, thirsty: game.garden.thirsty?.kind ?? null, droop: window.__bed.obj.userData.droop })'));
  // on a phone only a flower bed gets thirsty, never the row of little flowers at the back (#73)
  check('…on a phone the flower row is never thirsty, a bed still is', await state(`(() => { const I = game.items, fl = I.flowers; I.flowers = [fl[0] ?? {}, fl[1] ?? {}, fl[2] ?? {}]; try { const wide = game.garden.targets().map((T) => T.kind); Object.defineProperty(game, 'smallScreen', { value: true, configurable: true }); const phone = game.garden.targets().map((T) => T.kind); return wide.includes('row') && wide.includes('bed') && !phone.includes('row') && phone.includes('bed'); } finally { delete game.smallScreen; I.flowers = fl; } })()`));
  await until('!game.hud.can.hidden');
  check('…the watering can stands beside the flowers (#52)', true);
  // (it pops in from nothing: a touch in its first moments finds nothing to hit; CI was that quick)
  await until('game.hud.can.getAnimations().every((a) => a.animationName !== "arrive" || a.playState === "finished")', 10000);
  await state('(window.__st = game.save.stars, 1)');
  const [cx, cy] = await state(`(() => { const r = game.hud.can.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  await page.mouse.click(cx, cy);
  check('…one touch on it: it flies over and pours', await state('!!game.garden.pour'), await state(`JSON.stringify({ at: [${Math.round(cx)}, ${Math.round(cy)}], el: document.elementFromPoint(${cx}, ${cy})?.className ?? null, thirsty: !!game.garden.thirsty, mode: game.mode })`));
  await until('!game.garden.thirsty && !game.garden.pour', 60000);
  check('…the flowers stand up, and a star', await state('game.garden.waterings === 1 && window.__bed.obj.userData.droop === 0 && game.save.stars === window.__st + 1 && !game.held && game.hud.can.hidden'), `(stars +${await state('game.save.stars - window.__st')})`);
  // nobody waters them: the rain does (no star)
  await until('!game.weather.shower');
  await state('(window.__st = game.save.stars, game.garden.wilt({ kind: "bed", it: window.__bed }), 1)');
  check('the next shower waters thirsty flowers too (no star for that)', await state('!!game.garden.thirsty && game.weather.start("test")'));
  await until('!game.garden.thirsty', 90000);
  check('…they stand up again', await state('window.__bed.obj.userData.droop === 0 && game.garden.waterings === 1 && game.save.stars === window.__st'));
  await until('!game.weather.shower', 90000);
  await state('(game.decor.remove(window.__bed), game._decorChanged?.(), game.weather.clear(), 1)');
}
{
  // a shower that is already running goes on in a close-up, raining in its picture too (owner on #58, #74)
  await until('game.mode === "play" && !game.weather.shower && game.actors.some((a) => !a.asleep && !a.busy)');
  check('a running shower…', await state('game.weather.start("test")'));
  await until('game.weather.raining');
  // (the shower is held in its rain while the close-up opens and two seconds go by: on a slow machine it could end first – review of #74)
  // (a present that earlier play earned waits in the park: no close-up while one waits (#66); it is put aside and given back after)
  await until('!game.presentFlying', 20000); await state('(window.__rainGift = [game.present, game.here.pending], game.present = null, game.here.pending = null, 1)');
  await state('(game.openVisit(game.actors.find((a) => !a.asleep && !a.busy)), 1)');
  await until('(game.weather.shower.t = Math.min(game.weather.shower.t, 2), game.mode === "visit")');
  await state('(window.__t0 = game.time, 1)');
  await until('(game.weather.shower.t = Math.min(game.weather.shower.t, 4), game.time > window.__t0 + 2)', 30000);
  check('…goes on in a close-up, with the rain in front of it', await state(`game.mode === 'visit' && !!game.weather.shower && game.weather.rain.visible && !game.weather.band.hidden && (() => { const W = game.weather, p = W.rain.geometry.attributes.position, v = new (game.camera.position.constructor)(); let on = 0; for (let i = 0; i < W.n; i++) { v.fromBufferAttribute(p, i).project(game.camera); if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1) on++; } return on > W.n * 0.4; })()`), await state('JSON.stringify({ mode: game.mode, ph: game.weather.shower?.phase ?? null, t: game.weather.shower?.t ?? null })'));
  // the puddle goes with the place: slush in the snow
  await state('(game.weather.puddles.length || game.weather._puddle(), game.world.setTheme("snow"), 1)');
  await until('game.weather.puddles.length > 0 && game.weather.puddles.every((p) => p.obj.userData.theme === "snow" && !!p.obj.parent)', 10000);
  check('…a puddle in another place turns into that place\'s puddle (#74)', true);
  await state('(game.world.setTheme(game.save.area), game.closeVisit(), game.weather.clear(), 1)');
  await until('game.mode === "play" && game.weather.puddles.length === 0');
  await state('(() => { const [p, pend] = window.__rainGift ?? []; if (p && !game.present && !game.presentFlying && !game.here.pending) { game.present = p; game.here.pending = pend; } window.__rainGift = null; return 1; })()');
}

// album and grown-ups panel build without errors
await state('(game.hud.openAlbum(), 1)'); await page.waitForTimeout(900); // (wall clock: the album builds its pages and fades in)
await page.click('.overlay .card.have');
check('album card names the dinosaur', (await state('document.querySelector(".overlay .title b").textContent')).length > 2);
await page.click('.overlay .card.unknown');
await state('(game.hud.openParents(), 1)');
await page.waitForSelector('.qr canvas', { timeout: 15000 }).catch(() => {}); // (made a moment later: the link is compressed first)
check('transfer QR code is drawn', await state('!!document.querySelector(".qr canvas")'));
await gameWait(page, 'document.querySelector(".version")?.textContent', 15000).catch(timedOut());
check('version is shown to grown-ups', !!(await state('document.querySelector(".version")?.textContent')), `(${await state('document.querySelector(".version")?.textContent')})`);
await state('(game.hud.closeOverlay(), 1)');

// save survives a reload, and a transfer link round-trips
const link = await state('import("./src/engine/save.js").then((m) => m.transferLink(game.save))');
await state('game.persist()');
const before = await state('game.save.dinos.length');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started');
check('progress survives a reload', await state('game.actors.length') === before && await state('game.decor.has("nest")'));
check('…and so do the later sights that arrived and were found (#109)', await state('game.save.sights.join() === "quetzalcoatlus,geyser" && game.save.found.includes("geyser") && !game.hud.lookBtn.classList.contains("new")'), await state('JSON.stringify([game.save.sights, game.save.found])'));
// two copies of the game on one device (two tabs; the installed app and a browser tab): one that is behind never writes
// over the newer park, it reloads and shows it (save review: an old tab wrote over the newer park 20 s later)
await Promise.all([page.waitForEvent('load', { timeout: 30000 }), state(`(() => { const s = JSON.parse(localStorage.getItem('my-dino-save-v1')); s.w = 'elsewhere'; s.wishes = 7777; localStorage.setItem('my-dino-save-v1', JSON.stringify(s)); game.persist(); return 1; })()`).catch(() => 0)]).catch(() => {});
await until('window.game && window.game.started');
check('…another copy of the game saved a newer park: this one does not write over it, it reloads and shows it', await state('game.save.wishes >= 7777 && game.actors.length') === before, `(${await state('JSON.stringify({ wishes: game.save.wishes, n: game.actors.length })')})`);
await state('(game.persist = () => {}, localStorage.clear())');
// (the address differs from this page's only in its #… part: the page answers the new hash with a reload of its own
// (main.js, hashchange), so wait for that load, not for the old page's game: the reload would come in the middle of a step)
await Promise.all([page.waitForEvent('load', { timeout: 30000 }), page.goto(link.replace('#', query + '#'), { waitUntil: 'load' })]);
await until('window.game && window.game.started');
check('transfer link restores the park', await state('game.actors.length') === before && await state('game.decor.has("nest")') && await state('game.save.sights.join() === "quetzalcoatlus,geyser"'));
{ // a park that takes this one's place (a link, a file, start over) keeps it aside, and a grown-up can bring it back
  const back = await state(`import('./src/engine/save.js').then((m) => { const here = game.save.dinos.length; game.persist = () => {};
    m.storeSave(m.sanitize({ v: 4, dinos: [{ id: 1, sp: 'trex', seed: 1, xp: 0 }] }), { replace: true });
    const kept = m.replacedSave()?.save.dinos.length === here;
    game.hud.openParents(); const button = [...document.querySelectorAll('.overlay button, button')].some((b) => b.textContent === ${JSON.stringify('Bring back the previous park')} || b.textContent === ${JSON.stringify('Vorig park terughalen')}); game.hud.closeOverlay();
    const restored = m.restoreReplaced() && JSON.parse(localStorage.getItem('my-dino-save-v1')).dinos.length === here;
    delete game.persist; return { here, kept, button, restored }; })`);
  check('…a park that replaces this one keeps it aside, and the grown-ups\' panel brings it back', back.kept && back.button && back.restored, JSON.stringify(back));
}

// a wish is always seen, rain or not (review of #74): on a tablet a Brachiosaurus' bubble used to vanish behind the
// rain clouds at the top of the screen. While they hang there, every bubble keeps below them, in the park and in a close-up.
{
  await page.setViewportSize({ width: 1180, height: 820 });
  const three = { v: 4, wishes: 9, intro: 9, open: { food: true, visit: true, toys: true }, settings: { ouch: false, poop: false },
    dinos: [['triceratops', 30], ['brachiosaurus', 40], ['ankylosaurus', 10]].map(([sp, xp], i) => ({ id: i + 1, sp, seed: i + 3, xp, in: true })) };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(three))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started && game.actors.length === 3');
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
  await until('game.weather.raining && game.weather.slide === 1 && game.fx.bubbles.length === 3', 60000);
  await state('(game.weather.shower.t = 0, 1)'); // (the shower holds while this is looked at)
  check('a wish is always seen: in a shower every bubble keeps below the clouds, a Brachiosaurus\' too (review of #74)', await state(seen(false)), await state('JSON.stringify(window.__seen)'));
  await state('(game.weather.shower.t = 0, game.openVisit(game.actors.find((a) => a.data.sp === "brachiosaurus")), 1)');
  await until('(game.weather.shower && (game.weather.shower.t = Math.min(game.weather.shower.t, 2)), game.mode === "visit" && game.weather.lift > 0.95)', 60000);
  await until('(game.weather.shower.t = Math.min(game.weather.shower.t, 2), game.fx.bubbles.length === 3 && game.fx.bubbles.every((b) => b.age > 0.4))', 20000);
  check('…and in its close-up', await state(seen(true)), await state('JSON.stringify(window.__seen)'));
  await state('(game.closeVisit(), game.weather.clear(), 1)');
  await page.setViewportSize({ width: 1024, height: 768 });
}

// an old park (format 3) with a grown-up from before favourite things existed, and an unopened gift box:
// the box is still there, and once it has been opened the grown-up gets the thing it never had
{
  const old = readFileSync(new URL('./fixtures/save-v3.json', import.meta.url), 'utf8');
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(old)}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' }); // (leave the page: the address differs only in its #… part otherwise)
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  await state('(game.wishes.off = true, game.save.settings.ouch = false, game.calmDown(), 1)');
  await until('game.present && game.present.prop.landed');
  check('an old park keeps its unopened gift box', await state('game.actors.length === 3 && game.present.kind === "gift" && !game.present.id && !game.present.prop.big'));
  await state('game.openPresent()');
  await until('!game.rewards.active', 90000);
  await until('game.present && game.present.prop.landed && !!game.present.id', 90000);
  check('…and then its grown-up gets the favourite thing it never had', await state('game.present.id === "ferns" && game.here.pending.id === "ferns" && game.present.prop.big === true'), `(${await state('game.present.id')})`);
  await state('game.persist()');
}

// areas (notes/game-loop.md, "Areas"; owner: "the Pokémon PC box"): every place holds four dinosaurs, on every
// screen; a park from before the areas keeps everybody (the ones that do not fit live in the next place). The
// windows down the left edge show who lives where and take him there; the area he leaves stands still; the whistle
// calls everybody here to the front and shows who lives elsewhere: a face calls that one (no room here: he goes to it);
// the album only looks; a nest that does not fit waits in the next area's window
{
  await page.setViewportSize({ width: 844, height: 390 });
  const all = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
  const sp = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor'];
  const xp = [120, 90, 60, 40, 25, 85, 30]; // (nobody is a baby, and one species is left: a nest is due as soon as there is room for it)
  // a v4 park: seven in the park (no room limit on its screen any more), only the valley
  const seven = { v: 4, open: all, unlocked: ['look', 'roarrock', 'ferns', 'log'], intro: 9, theme: 'valley', settings: { ouch: false, poop: false },
    dinos: sp.map((x, i) => ({ id: i + 1, sp: x, seed: i + 3, xp: xp[i], in: true, since: 1000 + i })) };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(seven))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  await state('(game.wishes.off = true, game._checkMeter = () => {}, 1)'); // (the nest comes later, when this step wants it)
  const where = 'JSON.stringify({ area: game.save.area, park: game.actors.map((a) => a.data.sp), lives: game.save.dinos.map((d) => d.sp + ":" + d.area), wins: [...document.querySelectorAll(".areas .win")].map((w) => w.dataset.area + (w.classList.contains("cur") ? "*" : "")), travelling: !!game.travelling })';
  check('a park of seven from before the areas: four in the valley, three in the beach that opened for them, nobody lost',
    await state('game.save.dinos.length === 7 && game.actors.length === 4 && game.livesIn("valley").length === 4 && game.livesIn("beach").length === 3 && game.areasOwned.join() === "valley,beach"'), await state(where));
  check('…a window for each area down the left edge, the one he is in marked', await state('(() => { const w = [...document.querySelectorAll(".areas .win")]; return w.length === 2 && w[0].classList.contains("cur") && w.every((x) => x.getBoundingClientRect().width >= 50 && x.getBoundingClientRect().left < 120); })()'), await state(where));
  // the album: the three in the beach show it; this area is full, so a look at one brings no come-here button
  await state('(game.hud.openAlbum(), 1)'); await page.waitForTimeout(500); // (wall clock: the album fades in)
  check('…the album shows who lives in another place', await state('[...document.querySelectorAll(".overlay .card.out")].map((c) => c.dataset.area).join() === "beach,beach,beach"'));
  const out = await state('(() => { const r = document.querySelector(".overlay .card.out").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  await page.mouse.click(...out); await page.waitForTimeout(400); // (wall clock: the card opens, a page animation)
  check('…a look at one: its name, and nobody moves (the album only looks; calling is the whistle\'s)', await state('game.hud.albumOpen && !document.querySelector(".overlay .round.home") && !!document.querySelector(".overlay .title b").textContent && game.livesIn("beach").length === 3 && game.actors.length === 4'));
  await state('(game.hud.closeOverlay(), 1)'); await page.waitForTimeout(300); // (wall clock: the album fades out)
  // a smear down the edge (pressed on one window, let go elsewhere) goes nowhere; a clean tap on the window he is in: they hop
  const win = (id) => state(`(() => { const r = document.querySelector('.areas .win[data-area="${id}"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const [bx, by] = await win('beach'), [vx, vy] = await win('valley');
  await page.mouse.move(bx, by); await page.mouse.down(); await page.mouse.move(vx, vy, { steps: 4 }); await page.mouse.up();
  await page.mouse.move(vx, vy); await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(600); // (wall clock: a moment for a trip to start if it wrongly would; the windows time taps by the clock)
  check('…a smear over the windows and a tap on his own window go nowhere', await state('game.save.area === "valley" && !game.travelling && game.actors.length === 4'), await state(where));
  // a clean tap on the beach window: there he goes; the valley stands still meanwhile
  await page.mouse.click(bx, by);
  await until('game.save.area === "beach" && !game.travelling', 20000);
  const before = await state('JSON.stringify(game.livesIn("valley").map((d) => [d.xp, d.needs.food]))'); // (read once there: the valley lives on until the window has closed over it)
  check('a tap on another window goes there: its place, its three dinosaurs, its window marked', await state('game.world.themeId === "beach" && game.actors.length === 3 && game.actors.every((a) => a.data.area === "beach") && document.querySelector(".areas .win.cur").dataset.area === "beach"'), await state(where));
  await state('(() => { for (const a of game.actors) game.reward(a, "pet", 3, 0); for (let i = 0; i < 200; i++) game.step(0.05); return 1; })()'); // (growth here, no stars: Actor.reward's third argument is a cool-down and paid a star, which now and then filled the meter)
  check('…the valley stood still while he was away (nobody grew, nobody got hungrier)', await state('JSON.stringify(game.livesIn("valley").map((d) => [d.xp, d.needs.food]))') === before);
  // the whistle (owner, after the areas): it has arrived (somebody lives elsewhere); a tap calls everybody here to the
  // front and shows the faces of who lives elsewhere, never of this place
  const wb = () => state('(() => { const r = game.hud.whistle.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()');
  const wAt = await wb();
  check('the whistle has arrived beside the door (two places, somebody elsewhere)', !!wAt && await state('game.save.open.whistle === true && !game.hud.whistle.hidden && game.hud.whistle.getBoundingClientRect().left > game.hud.door.getBoundingClientRect().right'));
  await state('(window.__called = 0, window.__ca = game.callAll.bind(game), game.callAll = (m) => { window.__called++; window.__ca(m); }, 1)');
  // (a mashing finger: the second tap comes straight after, with nothing in between; then a look)
  await page.mouse.click(...wAt); await page.waitForTimeout(120); await page.mouse.click(...wAt); await page.waitForTimeout(500); // (wall clock: the whistle times its taps by the clock (hud.js _callDown)) (and the row has popped in)
  const faces = () => state('[...document.querySelectorAll(".callrow .face")].map((f) => f.dataset.area).join()');
  check('…a tap: everybody here is called to the front, and the faces of the four in the valley pop up beside it', await state('window.__called === 1 && game.hud.calling') && await faces() === 'valley,valley,valley,valley', await faces());
  check('…a second tap straight after (a mashing finger) leaves it open', await state('game.hud.calling'));
  await page.waitForTimeout(1100); await page.mouse.click(...wAt); await page.waitForTimeout(300); // (wall clock: past the whistle's 900 ms double-tap window) (the row answers)
  check('…a tap a moment later folds it, like every button', await state('!game.hud.calling'));
  // two fingers on a face (a palm): nobody comes
  await page.waitForTimeout(400); await page.mouse.click(...wAt); await page.waitForTimeout(600); // (wall clock: a new touch, apart from the last) (the faces answer)
  const fAt = await state('(() => { const f = document.querySelector(".callrow .face"); window.__calledSp = f.dataset.sp; const r = f.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  await state(`new Promise((ok) => { const f = document.querySelector(".callrow .face"), [x, y] = ${JSON.stringify(fAt)}, ev = (type, id) => f.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }));
    ev('pointerdown', 31); ev('pointerdown', 32); setTimeout(() => { ev('pointerup', 31); ev('pointerup', 32); setTimeout(ok, 300); }, 100); })`);
  check('…two fingers on a face call nobody', await state('game.livesIn("beach").length === 3 && game.hud.calling'));
  // here is room for one: a clean tap on a face, and that one comes running in from the left
  await page.mouse.click(...fAt); await page.waitForTimeout(400); // (wall clock: the face's tap is answered on the clock)
  check('…a tap on a face: the row folds, it lives here now and runs in from the left, its face moves to this window', await state('(() => { const d = game.save.dinos.find((x) => x.sp === window.__calledSp), a = game.actors.find((o) => o.data === d); return !game.hud.calling && d.area === "beach" && !!a && a.pos.x < 0 && game.livesIn("valley").length === 3 && game.roomIn("beach") === 0; })()'), await state(where));
  await state('(game.callAll = window.__ca, 1)');
  // the beach is full now: a face takes him to it instead, and there it comes to the front
  await page.waitForTimeout(500); await page.mouse.click(...wAt); // (wall clock: a new touch, apart from the last)
  await until('game.hud.calling && document.querySelectorAll(".callrow .face").length === 3', 5000); await page.waitForTimeout(500); // (the faces have popped in)
  // (and stand still: on a slow runner the tap measured mid pop-in landed beside the face, on the park, #121: nightly 50463428751's trace "down::true")
  await until('(() => { const f = document.querySelector(".callrow .face"); if (!f || f.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.effect?.getComputedTiming?.().iterations !== Infinity)) return false; const r = f.getBoundingClientRect(), k = r.left + "," + r.top + "," + r.width; const same = window.__fk === k; window.__fk = k; return same; })()', 5000);
  // (and the row must still be open when the finger comes: it folds after 12 game seconds without a touch (hud.js), and at
  // fast=8 the wall-clock waits for its pop-in above come close to that on a runner that draws quickly. A child's eyes on the row: the
  // idle clock starts here, as his finger would start it; the trace says how long it had run just before the tap, #121)
  const gAt = await state('(() => { window.__idle0 = game.idle; game.idle = 0; const f = document.querySelector(".callrow .face"); window.__goSp = f.dataset.sp; const r = f.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; window.__onFace = f.contains(document.elementFromPoint(x, y)); return [x, y]; })()');
  // (what the tap did, for the log if it goes nowhere: nightly 50257170175 stayed in the beach, #121)
  await state(`(window.__fw = null, window.__cf = game.comeForward.bind(game), game.comeForward = (d) => { window.__fw = d.sp; window.__cf(d); },
    window.__trace = [], window.__cface = game.hud.callFace.bind(game.hud), game.hud.callFace = (d, f) => { window.__trace.push("face:" + d.sp); window.__cface(d, f); },
    window.__gta = game.goToArea.bind(game), game.goToArea = (...x) => { const ok = window.__gta(...x); window.__trace.push("go:" + x[0] + ":" + ok + (ok ? "" : ":" + JSON.stringify([game.mode, game.night, game.rewards.active, !!game.growShow, !!game.presentFlying, game.travelling]))); return ok; },
    document.addEventListener("pointerdown", (e) => window.__trace.push("down:" + (e.target.className?.baseVal ?? e.target.className) + ":" + game.hud.calling), { capture: true, once: true }), window.__trace.push("idle:" + window.__idle0.toFixed(1) + "/" + game.idle.toFixed(1)), 1)`);
  await page.mouse.click(...gAt);
  await until('game.save.area === "valley" && !game.travelling', 20000).catch(timedOut());
  check('…a face in a full place goes to its place', await state('game.save.area === "valley" && !game.travelling'), await state('JSON.stringify({ trace: window.__trace, calling: game.hud.calling, onFace: window.__onFace })'));
  await state('(game.hud.callFace = window.__cface, game.goToArea = window.__gta, 1)');
  check('…in a full place a face takes him to it instead, and there it is called to the front', await state('window.__fw === window.__goSp && game.actors.some((a) => a.data.sp === window.__goSp)'), await state(where));
  await state('(game.comeForward = window.__cf, 1)');
  await page.mouse.click(...await win('beach'));
  await until('game.save.area === "beach" && !game.travelling', 20000);
  // the nest: the beach is full now, the valley has room: the nest waits in the valley's window, which beckons
  await state('(game.save.stars = 0, game._updateMeter(), delete game._checkMeter, game._checkMeter(), 1)'); // (an empty meter: this is about the nest, not a gift box)
  await until('game.save.areas.valley?.pending?.kind === "egg"', 10000);
  await gameWait(page, "document.querySelector('.areas .win[data-area=valley]')?.classList.contains('nest')", 5000).catch(timedOut());
  check('a nest that does not fit here waits in the window of the area with room (it beckons)', await state('!game.present && document.querySelector(".areas .win[data-area=valley]").classList.contains("nest") && !game.here.pending'), await state('JSON.stringify(game.save.areas)'));
  // (owner, after the areas: the hand keeps reminding while it waits, until he has found a waiting nest three times: the coach, #133)
  const remind = await state(`(() => { const C = game.coach; C.hide(); C.ready(); delete game.save.learn.nest; window.__nest = 0; C.log.length = 0;
    for (let i = 0; i < 400 && !C.log.some((e) => e.skill === 'nest'); i++) game.step(0.05); // (20 s: another hand that ranks higher may come first, then the gap between hands)
    const L = C.log.find((e) => e.skill === 'nest'), w = document.querySelector(".areas .win[data-area=valley]").getBoundingClientRect();
    return { shown: !!L, key: L?.key, near: !!L && L.x > w.left && L.x < w.right && L.y > w.top && L.y < w.bottom, before: C.log.filter((e) => e.skill !== 'nest').map((e) => e.skill), open: game.hud.open, present: !!game.present }; })()`);
  check('…while it waits, the hand points at that window (again now and then, until he has found a waiting nest three times)', remind.shown && remind.key === 'nest:valley' && remind.near, JSON.stringify(remind));
  await page.mouse.click(...await win('valley'));
  await until('game.save.area === "valley" && !game.travelling', 20000);
  await until('game.present && game.present.kind === "egg" && game.present.prop.landed', 20000);
  check('…there it lands in the park, and the window stops beckoning (a waiting nest found: counted, the reminders end after three)', await state('!document.querySelector(".areas .win.nest") && game.save.learn.nest === 1'));
  // a gift box that holds a place: a new area, its window pops in
  await state('(game.applyUnlock("snow"), 1)'); await gameWait(page, "document.querySelectorAll('.areas .win').length === 3", 5000).catch(timedOut());
  check('a gift box with a new place in it: a third window pops in (an empty area, ready for dinosaurs)', await state('document.querySelectorAll(".areas .win").length === 3 && !!document.querySelector(".areas .win[data-area=snow]") && game.areasOwned.includes("snow")'));
  // four places on a phone held sideways: the windows shrink to stay in one column above the door (owner: "how this menu scale")
  await state('(game.applyUnlock("desert"), 1)');
  // (the fourth window pops in with a page animation: read the sizes once no window animates any more, not after a fixed
  // 1.2 s: on a slow CI runner the new one was still mid-bounce, 86 px and shifted left, nightly 24 Dec 2026)
  await page.waitForFunction(() => { const w = [...document.querySelectorAll('.areas .win')]; return w.length === 4 && !w.some((x) => x.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)); }, null, { timeout: 15000 }).catch(() => {});
  const col = await state(`(() => { const w = [...document.querySelectorAll(".areas .win")].map((x) => x.getBoundingClientRect()), d = game.hud.door.getBoundingClientRect();
    return { n: w.length, sizes: w.map((r) => Math.round(r.width)), lefts: [...new Set(w.map((r) => Math.round(r.left)))], bottom: Math.round(Math.max(...w.map((r) => r.bottom))), door: Math.round(d.top) }; })()`);
  check('…four places on a phone: four windows of at least 50 px in one column, above the door', col.n === 4 && col.sizes.every((x) => x >= 50) && Math.max(...col.lefts) - Math.min(...col.lefts) <= 2 && col.bottom <= col.door, JSON.stringify(col));
  // the whistle is the park's, by day: not at night, not in a close-up (the way the room is drawn)
  const hid = await state(`(() => { const R = game.hud.root, n = R.dataset.night, m = R.dataset.mode, out = {};
    R.dataset.night = '1'; out.night = getComputedStyle(game.hud.whistle).display; R.dataset.night = n;
    R.dataset.mode = 'visit'; out.visit = getComputedStyle(game.hud.whistle).display; R.dataset.mode = m; out.day = getComputedStyle(game.hud.whistle).display; return out; })()`);
  check('…the whistle sleeps at night and is not in a close-up', hid.night === 'none' && hid.visit === 'none' && hid.day !== 'none', JSON.stringify(hid));
  // one present per area: a nest never goes where a gift box waits (review: it replaced a paid-for box)
  check('…a nest never goes to an area where a gift box waits', await state('(() => { const A = game.save.areas.snow; A.pending = { kind: "gift", sp: [] }; const no = !game._nestFits("snow"); A.pending = null; return no && game._nestFits("snow"); })()'));
  // the trip takes no touch meanwhile: a shield over the screen, and the album (and every big moment) waits
  // (the meter held: a gift box flying in from a full meter would rightly hold the trip back)
  await state('(game._checkMeter = () => {}, game.goToArea("beach"), 1)');
  check('…during a trip the screen takes no touch, and nothing else starts', await state('!!document.querySelector(".iris-shield") && (game.hud.openAlbum(), !game.hud.albumOpen) && game.openVisit() === false'));
  await until('game.save.area === "beach" && !game.travelling && !document.querySelector(".iris-shield")', 20000);
  await state('(game.goToArea("valley"), 1)');
  await until('game.save.area === "valley" && !game.travelling', 20000);
  await state('(delete game._checkMeter, 1)');
  // a reload opens where he was
  await state('(game.persist(), 1)');
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  check('a reload opens in the area he was in, with its dinosaurs', await state('game.save.area === "valley" && game.world.themeId === "valley" && game.actors.length === 3 && game.save.dinos.length === 7'), await state(where));
  // night: the windows sleep with the album (nobody travels in the dark)
  await state('(game.wishes.off = true, game.setNight(true), 1)'); await advance(page, 1);
  check('at night the windows are gone and nobody travels', await state('getComputedStyle(document.querySelector(".areas")).display === "none" && game.goToArea("beach") === false && game.save.area === "valley"'));
  await state('(game.setNight(false), 1)'); await advance(page, 1);
  check('…in the morning they are back', await state('getComputedStyle(document.querySelector(".areas")).display !== "none"'));
  await page.setViewportSize({ width: 1024, height: 768 });
}

// the album sleeps at night (owner, December 2026; it replaced the asleep cards of #54): its button goes, an open
// album closes, and it does not open until the morning
{
  await page.setViewportSize({ width: 844, height: 390 });
  await state('(game.wishes.off = true, game.hud.openAlbum(), 1)'); await page.waitForTimeout(600); // (wall clock: the album fades in)
  await state('(game.setNight(true), 1)'); await advance(page, 1);
  check('at night the album closes, and its button is gone', await state('!game.hud.albumOpen && getComputedStyle(game.hud.albumBtn).display === "none"'));
  await until('game.actors.every((a) => a.asleep)', 60000);
  await state('(game.hud.openAlbum(), 1)'); await page.waitForTimeout(400); // (wall clock: the album would be fading in now if it opened)
  check('…and it does not open at night, so nobody is called over in the dark', await state('!game.hud.albumOpen'));
  await state('(game.setNight(false), 1)'); await advance(page, 1);
  check('…in the morning the button is back', await state('getComputedStyle(game.hud.albumBtn).display !== "none"'));
  await page.setViewportSize({ width: 1024, height: 768 });
}

// a growing-up show that a reload cut off is played again (#40): the save says what size he has seen ("shown"); a
// save without it (older ones) means he has seen it as it is
{
  const two = { v: 4, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true])), unlocked: ['look'], intro: 9,
    settings: { ouch: false, poop: false }, dinos: [{ id: 1, sp: 'triceratops', seed: 3, xp: 30, in: true, since: 1000, shown: 0 }, { id: 2, sp: 'trex', seed: 4, xp: 30, in: true, since: 1000 }] };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(two))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  await state('(game.wishes.off = true, window.__gs = [], window.__gsi = game.every(() => { if (game.growShow) window.__gs.push(game.growShow.actor.data.sp); }), 1)');
  const tri = 'game.actors.find((a) => a.data.sp === "triceratops")', rex = 'game.actors.find((a) => a.data.sp === "trex")';
  check('a reload in the middle of growing up: it comes back at the size he saw (a baby), the other one as it is', await state(`${tri}.stage === 0 && ${rex}.stage === 1`));
  await until(`${tri}.stage === 1 && !game.growShow && !${tri}.growing`, 90000);
  check('…and its growing-up show is played again; the save now knows he has seen it', await state(`(game.unwatch(window.__gsi), window.__gs.includes("triceratops") && !window.__gs.includes("trex") && game.save.dinos.find((d) => d.sp === "triceratops").shown === 1)`), await state('JSON.stringify([...new Set(window.__gs)])'));
}


// tricks learned as it grows (#108): a baby has its four; a kid learns to jump and shows it at the end of its growing-up
// show; care after growing up teaches a grown-up more, one at a time (in the close-up or in the park), its picture first in
// the play pocket with a twinkle until it is done once; a trick wish can ask for a learned one; nothing is lost on a
// reload, and a park from before (no tricks in its save) gives its kids and grown-ups the jump
{
  const park = { v: 5, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true])), unlocked: ['look'], intro: 9, wishes: 30,
    area: 'valley', settings: { ouch: false, poop: false }, // (written as an older game wrote it: no tricks, no learn)
    dinos: [{ id: 1, sp: 'trex', seed: 4, xp: 18, area: 'valley' }, { id: 2, sp: 'parasaurolophus', seed: 5, xp: 100, area: 'valley' }, { id: 3, sp: 'triceratops', seed: 6, xp: 30, area: 'valley' }] };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(park))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started && game.actors.length === 3');
  await state('(game.wishes.off = true, game._checkMeter = () => {}, game.weather.rainT = 1e9, 1)'); // (no wish, box or nest gets in the way here)
  const A = (sp) => `game.actors.find((a) => a.data.sp === "${sp}")`, rex = A('trex'), para = A('parasaurolophus'), tri = A('triceratops');
  const knows = (a) => `import("./src/dino/tricks.js").then((m) => m.knownTricks(${a}.spec, ${a}.data).join())`;
  check('tricks (#108): a park from before keeps every trick – the baby its four, the kid and the grown-up the jump too', await state(knows(rex)) === 'bow,sit,spin,speak'
    && await state(knows(tri)) === 'paw,sit,spin,speak,jump' && await state(knows(para)) === 'paw,sit,spin,speak,jump' && await state(`${para}.data.learn === 0`),
    `(${await state(knows(rex))} | ${await state(knows(tri))} | ${await state(knows(para))})`);
  await until('game.mode === "play" && game.actors.every((a) => !a.busy && !a.script)', 30000);
  await state(`(game.openVisit(${rex}), 1)`);
  await until(`game.mode === "visit" && game.visit.actor === ${rex}`);
  await state('(game.hud.openPocket("play"), 1)');
  check('…a baby has its four tricks in the play pocket, no more', await state('[...game.hud.tray.querySelectorAll(".item.play")].map((b) => b.dataset.id).filter((x) => x !== "catch").sort().join()') === 'bow,sit,speak,spin');
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"');
  // the kid's show: it grows, everybody looks … and at the end it jumps (all four feet off the ground), and knows it from now on
  // (how high it went, read every step: at test speed the whole jump can fall between two drawn frames)
  await state(`(() => { const a = ${rex}, place = a._place; window.__hop = 0; a._place = function () { if (game.growShow?.trick > 0) window.__hop = Math.max(window.__hop, this.hopY / this.hopHeight); return place.call(this); }; game.reward(a, "test", 3, 0); return 1; })()`);
  await until(`${rex}.stage === 1 && !game.growShow && !${rex}.growing`, 90000);
  check('…a kid learns to jump: it jumps at the end of its growing-up show, and the jump is new (a twinkle) until it is done',
    await state(`(delete ${rex}._place, window.__hop > 0.8 && ${rex}.data.tricks.includes("jump") && ${rex}.data.trickNew === "jump" && !${rex}.frozen && !${rex}.poseHook)`),
    `(hop ${(await state('window.__hop')).toFixed(2)} × its hop height, ${await state(`JSON.stringify(${rex}.data.tricks)`)}, new: ${await state(`${rex}.data.trickNew`)})`);
  // care after growing up: 30 points teach the first trick. In the close-up it tries by itself, gets it, and its picture is first in the play pocket, twinkling
  await state(`(game.reward(${para}, "test", 30, 0), 1)`);
  check('…care after growing up counts towards the next trick (not the xp it had: an old grown-up does not learn everything at once)', await state(`${para}.data.learn === 30 && ${para}.data.xp === 130`));
  await state(`(game.idle = 0, game.openVisit(${para}), 1)`);
  await until(`game.mode === "visit" && game.visit.actor === ${para}`);
  await until('(game.idle = 0, game.visit.trickNow?.learn === true && game.visit.trickNow.kind === "flop")', 30000);
  check('…a grown-up learns its next trick in the close-up: it has a go by itself first (flop, the gentle "play dead")', await state('game.visit.trickNow.t < 0.5'));
  await until(`(game.idle = 0, ${para}.data.tricks.includes("flop"))`, 30000);
  const row = () => state('JSON.stringify([...game.hud.tray.querySelectorAll(".item")].map((b) => b.dataset.id + (b.classList.contains("new") ? "*" : "") + (b.classList.contains("want") ? "!" : "")))');
  check('…once it has it: its picture is the first in the play pocket, with the twinkle', await state('game.hud.open === "play" && game.hud.tray.querySelector(".item")?.dataset.id === "flop" && game.hud.tray.querySelector(".item").classList.contains("new") && game.hud.cats.play.classList.contains("new")'), `(${await row()})`);
  await until('(game.idle = 0, !game.visit.trickNow)', 30000);
  await state('(game.hud._use("flop"), 1)');
  check('…its picture does it, and then it is not new any more', await state(`game.visit.trickNow?.kind === "flop" && !game.visit.trickNow.learn && !${para}.data.trickNew && !game.hud.tray.querySelector(".item.new") && !game.hud.cats.play.classList.contains("new")`), `(${await row()})`);
  await until('(game.idle = 0, !game.visit.trickNow)', 30000);
  // a trick wish can ask for a learned trick: its picture in the bubble, first in the pocket and beckoning; its picture is the wish done
  await state(`(() => { window.__wd = game.wishes.done; const w = game.wishes.start(${para}, "trick", "flop"); window.__w = w && [w.item, w.icon === game.icon("flop")]; return 1; })()`);
  check('…a trick wish for a learned trick: its picture is in the bubble, first in the play pocket, and beckons', await state('JSON.stringify(window.__w)') === '["flop",true]' && await state('game.hud.tray.querySelector(".item")?.dataset.id === "flop" && game.hud.tray.querySelector(".item").classList.contains("want")'), `(${await row()})`);
  await state('(game.idle = 0, game.hud._use("flop"), 1)');
  await until('(game.idle = 0, !game.visit.trickNow)', 30000);
  check('…and doing it is the wish done', await state('game.wishes.done === window.__wd + 1'));
  // the next trick (40 points more) comes in the park: it stops, has a go, gets it, and its picture flies to the door
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"');
  await state(`(game.learning.nextAt = 0, game.reward(${para}, "test", 40, 0), 1)`);
  await until(`${para}.frozen && game.learning.show?.actor === ${para}`, 60000);
  check('…the next one it learns in the park: roll over (it learns them one at a time)', await state('game.learning.show.kind === "roll" && game.learning.show.learn'));
  await until(`${para}.data.tricks.includes("roll") && !game.learning.show && !${para}.frozen`, 60000);
  check('…it got it: it knows it from now on, and it is new', await state(`${para}.data.trickNew === "roll" && game.learning.due(${para}) === null`));
  // nothing is lost on a reload
  await state('(delete game.persist, game.persist(), 1)');
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started && game.actors.length === 3');
  check('…a reload keeps every trick it learned, and the twinkle', await state(knows(para)) === 'paw,sit,spin,speak,jump,flop,roll' && await state(knows(rex)) === 'bow,sit,spin,speak,jump' && await state(`${para}.data.trickNew === "roll" && ${para}.data.learn >= 70`),
    `(${await state(knows(para))} | ${await state(knows(rex))})`);
  // a trick it learned and he never does stops twinkling after three openings, like a new gift; from then on its close-up
  // no longer opens on the play pocket by itself (#116)
  {
    const opens = [];
    await state('(window.__cm116 = game._checkMeter, game._checkMeter = () => {}, 1)'); // (no gift box meanwhile: a box on its way holds the close-up back, #66)
    await until('!game.presentFlying && !game.rewards.active');
    await state('(window.__pr116 = [game.present, game.here.pending], game.present && game.scene.remove(game.present.prop.group), game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
    for (let i = 0; i < 5; i++) {
      const opened = await state(`(() => { for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); game.idle = 0; return game.openVisit(${para}); })()`);
      if (!opened) { opens.push('not opened: ' + await state('JSON.stringify({ mode: game.mode, present: !!game.present, flying: !!game.presentFlying, grow: !!game.growShow, rw: !!game.rewards.active, trip: !!game.travelling })')); break; }
      await until(`game.mode === "visit" && game.visit.actor === ${para}`);
      opens.push(await state(`[game.hud.open ?? "", ${para}.data.trickNew ?? ""].join(":")`));
      await state('(game.hud.closeTray(), game.closeVisit(), 1)');
      await until('game.mode === "play"');
    }
    await state('(game._checkMeter = window.__cm116, (() => { const [pr, pd] = window.__pr116; if (pd) game.here.pending = pd; })(), 1)'); // (the box that waited comes again with the next look at the meter)
    check('…a learned trick he never does twinkles in three openings, then not any more, and the close-up stops opening on it (#116)',
      opens.slice(0, 3).every((o) => o === 'play:roll') && opens[3] === 'play:' && !opens[4].startsWith('play') && opens[4].endsWith(':'), JSON.stringify(opens));
  }
  // every new pose is big enough to see, on every species (measured on the models): a jump leaves the ground (a kid always; a
  // heavy grown-up stomps instead: its front goes up and its hind feet stay down); a flop lies it on its side (a big one
  // belly down, legs splayed) with one eye open; a roll puts the ones that learn it on their back
  const poses = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES_IDS, SPECIES } = await import('./src/dino/species.js'), T = await import('./src/dino/tricks.js');
    const bad = [], V = game.camera.position.constructor;
    for (const id of SPECIES_IDS) for (const st of [1, 2]) {
      const m = new DinoModel(id, { seed: 3 }, st), w = (b) => b.getWorldPosition(new V());
      const settle = (set) => { for (const k in m.pose) m.pose[k] = 0; set(m.pose); for (let i = 0; i < 150; i++) m.update(1 / 60); m.group.updateMatrixWorld(true); };
      settle(() => {});
      const ch0 = w(m.B.chest).y, hip0 = w(m.B.hips).y, n = id + st, learns = T.learnsOf(SPECIES[id]), hind = m.legs.filter((l) => l.kind === 'hind'), feet0 = hind.map((l) => w(l.footBone).y);
      if (m.jumpPose.stomp) { settle((P) => { P.rear = 1; }); const up = (w(m.B.chest).y - ch0) / hip0, down = hind.every((l, i) => Math.abs(w(l.footBone).y - feet0[i]) < 0.05 * hip0); if (up < 0.12 || !down) bad.push(n + ' stomp ' + up.toFixed(2) + (down ? '' : ' hind feet up')); }
      else if (!T.trickPose({}, 'jump', 0.96)) bad.push(n + ' jump');
      if (m.jumpPose.stomp !== (st === 2 && !!SPECIES[id].jump?.stomp)) bad.push(n + ' stomps?'); // (a kid always jumps)
      if (learns.includes('flop')) {
        settle((P) => { P.flop = 1; P.lidU = 1; P.wink = 1; });
        const up = new V(0, 1, 0).applyQuaternion(m.inner.getWorldQuaternion(m.inner.quaternion.clone())).y, eyes = m.eyes.map((e) => e.upper.rotation.x);
        const flat = m.flopPose.flat ? (hip0 - w(m.B.hips).y) / hip0 > 0.3 : up < 0.3;
        const wink = m.eyes.find((e) => e.side < 0).upper.rotation.x < m.eyes.find((e) => e.side > 0).upper.rotation.x - 0.5;
        if (!flat || !wink) bad.push(n + ' flop ' + [up.toFixed(2), eyes.map((x) => x.toFixed(2))]);
      }
      if (learns.includes('roll')) { settle((P) => { P.roll = 1; }); const up = new V(0, 1, 0).applyQuaternion(m.inner.getWorldQuaternion(m.inner.quaternion.clone())).y; if (up > -0.5) bad.push(n + ' roll ' + up.toFixed(2)); }
      m.dispose();
    }
    return bad.join('; ');
  })()`);
  check('…the new tricks are big (#108): a jump leaves the ground, a heavy grown-up stomps (front up, hind feet down), a flop lies on its side (a big one belly down) and peeks with one eye, a roll is onto its back', poses === '', `(${poses})`);
}

// the camera in the close-up (#19): a tap takes a photo of the dinosaur there; it flies into the album, where it fills
// that dinosaur's card; one at a time; it survives a reload; grown-ups find it in their panel
{
  await page.setViewportSize({ width: 844, height: 390 });
  const three = { v: 4, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true])), unlocked: ['look', 'cowboy'], intro: 9,
    settings: { ouch: false, poop: false }, dinos: [['trex', 60, 'cowboy'], ['triceratops', 30, null], ['stegosaurus', 10, null]].map(([x, xp, hat], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true, since: 1000 + i, outfit: { hat, eyes: null, neck: null } })) };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(three))}), localStorage.removeItem('my-dino-photos'), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  await state('(game.wishes.off = true, 1)');
  check('the camera is not in the park', await state('getComputedStyle(game.hud.camBtn).display === "none"'));
  await state('(game.openVisit(game.actors.find((a) => a.data.sp === "trex")), 1)');
  await until('game.mode === "visit" && getComputedStyle(game.hud.camBtn).display !== "none" && !game.hud.camBtn.getAnimations().some((a) => a.playState === "running" && a.animationName === "arrive")', 10000);
  check('…in the close-up the camera is there (beckoning: never pressed yet), and the album book too', await state('game.hud.camBtn.classList.contains("fresh") && getComputedStyle(game.hud.albumBtn).display !== "none"'));
  const press = async (sel) => page.mouse.click(...await state(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`)); // (a beckoning button never stands still for page.click)
  await state('(() => { window.__prints = 0; const o = game.hud.photoTaken.bind(game.hud); game.hud.photoTaken = (s, d) => { window.__prints++; window.__shot = s; return o(s, d); }; })()');
  await press('.round.camera');
  await until('window.__prints === 1', 10000);
  const shot = '(async () => { (await import("./src/engine/photos.js")).flushPhotos(); /* (written a moment after the click: here at once) */ return JSON.stringify((() => { const s = JSON.parse(localStorage.getItem("my-dino-photos") || "null"); const p = s?.p?.["1"]; return { kept: Object.keys(s?.p ?? {}), sp: p?.sp, kb: p ? Math.round(p.src.length / 1024) : 0, jpeg: !!p?.src.startsWith("data:image/jpeg;base64,"), print: !!document.querySelector(".print"), soft: game.hud.flashEl.classList.contains("soft") }; })()); })()';
  const got = JSON.parse(await state(shot));
  check('…a tap takes a photo of that dinosaur: a soft flash, the print flies to the album, and the photo is kept (a JPEG of a few dozen KB)', got.kept.join() === '1' && got.sp === 'trex' && got.jpeg && got.kb > 3 && got.kb < 150 && got.print && got.soft, JSON.stringify(got));
  await state('(game.photoAt = performance.now(), 1)'); // (the first photo "just now": the wait for it and the check above can take longer than the 1.6 s under load, CPU=4)
  await press('.round.camera');
  await page.waitForTimeout(300); // (wall clock: the camera's flash, a page animation; a second press within 250 ms is no press)
  check('…a second tap straight after does not take another (one at a time: no flicker of flashes)', await state('window.__prints === 1 && !game.hud.camBtn.classList.contains("fresh")'));
  await press('.round.album');
  await until(`document.querySelectorAll(".overlay .card").length === ${N_SPECIES}`, 10000);
  check('…the album opens over the close-up, and the photo fills the T. rex card', await state('game.mode === "visit" && game.hud.albumOpen && document.querySelectorAll(".overlay .card.photo").length === 1 && document.querySelector(".overlay .card.photo").dataset.sp === "trex" && document.querySelector(".overlay .card.photo img").src === window.__shot'));
  await state('(game.hud.closeOverlay(), game.closeVisit(), game.persist(), 1)');
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started');
  await state('(game.hud.openAlbum(), 1)');
  await until(`document.querySelectorAll(".overlay .card").length === ${N_SPECIES}`, 10000);
  check('…the photo survives a reload', await state('document.querySelector(".overlay .card.photo")?.dataset.sp === "trex"'));
  await state('(game.hud.openParents(), 1)');
  check('…grown-ups find it in their panel (a tap saves or shares it)', await state('document.querySelectorAll(".photos .shot img").length === 1'));
  await state('(game.hud.closeOverlay(), 1)');
  check('…a photo of a dinosaur that is not this one (another species, or another seed: a new game whose ids start at 1 again) is never shown', await state('import("./src/engine/photos.js").then((m) => m.photoOf({ ...game.save.dinos[0], sp: "triceratops" }) === null && m.photoOf({ ...game.save.dinos[0], seed: game.save.dinos[0].seed + 1 }) === null && m.photoOf(game.save.dinos[0])?.startsWith("data:image/jpeg"))'));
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
  await page.setViewportSize({ width: 1024, height: 768 });
}

// bedtime (#62): the moon answers a sleepy wish, but its star comes when it wakes up, in the morning; at night nothing
// lands that would wake the park (a gift box, a nest, a growing-up show): a full meter and a grown baby wait for the sun
{
  const all = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
  const one = { v: 4, open: all, unlocked: ['look'], intro: 9, wishes: 9, stars: 2, rewards: 0, settings: { ouch: false, poop: false }, dinos: [{ id: 1, sp: 'triceratops', seed: 5, xp: 19.2, in: true }] };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(one))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  const bed = 'JSON.stringify({ night: game.night, stars: game.save.stars, need: game.starsNeeded, wishes: game.save.wishes, sleepy: game.save.sleepy, xp: +game.actors[0].data.xp.toFixed(2), stage: game.actors[0].stage, growing: !!game.actors[0].growing, show: !!game.growShow, present: game.present ? [game.present.kind, game.present.prop.landed] : null, flying: !!game.presentFlying, pending: game.here.pending, state: game.actors[0].state })';
  await state('(game.wishes.off = true, game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), window.__w = game.save.wishes, game.wishes.start(game.actors[0], "sleepy").actT = 1e9, 1)');
  await page.mouse.click(...await xy('game.hud.cats.sleep'));
  check('the moon answers a sleepy wish: night, and no star yet (it is not even in its bed)', await state('game.night && !game.wishes.list.length && game.save.sleepy === 1 && game.save.stars === 2 && game.save.wishes === window.__w'), await state(bed));
  // (his mother, 26 December 2026: "he rushes the sleep part": the sun cannot wake the park before everybody's z z z)
  await page.mouse.click(...await xy('game.hud.cats.sleep'));
  check('…the sun pressed at once does not wake it: it stays night, the sun is sleepy and only nods', await state('game.night && !game.sunReady && game.hud.cats.sleep.classList.contains("sleepy") && game.hud.cats.sleep.classList.contains("shh")'), await state(bed));
  await until('game.actors[0].asleep', 30000);
  await until('game.sunReady && !game.hud.cats.sleep.classList.contains("sleepy")', 30000);
  check('…once it lies in its bed with its z z z the sun wakes up (a bounce)', await state('game.night && game.actors[0].zzzAt >= game.nightAt && game.hud.cats.sleep.classList.contains("sunup")'), await state(bed));
  // a star from somewhere else fills the meter, and the baby has grown big enough: both wait
  await state('(() => { game.save.stars = game.starsNeeded; game._checkMeter(); const a = game.actors[0]; game.reward(a, "test", 1, 0); window.__t0 = game.time; })()');
  await until('game.time - window.__t0 > 8');
  check('…at night nothing lands: no present for a full meter, no growing-up show, and still no star for the wish', await state('game.night && !game.present && !game.presentFlying && game.here.pending === null && !game.growShow && game.actors[0].stage === 0 && game.actors[0].growing && game.save.stars === game.starsNeeded && game.save.wishes === window.__w && game.actors[0].asleep'), await state(bed));
  // (the order in the morning: the growing-up show first, then the nest; and the moon only yawns during the show)
  await state(`(() => { window.__order = []; const g = game._grow.bind(game), l = game._landPresent.bind(game);
    game._grow = (a) => { const was = !!game.growShow; g(a); if (!was && game.growShow) { game.setNight(true); window.__order.push(game.night ? 'grow+night' : 'grow'); } };
    game._landPresent = (...x) => { window.__order.push(game.growShow || game.actors.some((a) => a.growing) ? 'land during the growing' : 'land'); return l(...x); }; return 1; })()`);
  await page.mouse.click(...await xy('game.hud.cats.sleep'));
  await until('!game.night && game.save.wishes === window.__w + 1', 30000);
  check('…the sun: it wakes up and now its star flies (the wish is paid in the morning)', await state('game.save.sleepy === null && game.save.stars > game.starsNeeded'), await state(bed));
  await until('game.actors[0].stage === 1 && !game.growShow && game.present && game.present.kind === "egg" && game.present.prop.landed', 90000);
  check('…and what waited comes in the morning, one after the other: it grows up (the moon yawns meanwhile), then the nest', await state('game.here.pending?.kind === "egg" && window.__order.join() === "grow,land"'), `${await state('window.__order.join()')} ${await state(bed)}`);
  await state('(delete game._grow, delete game._landPresent, 1)');
}

// time stands still while nobody plays (#64): after a minute without a touch nothing grows, hatches, arrives or is
// wished for (the park keeps living: they wander); the first touch starts it all again
{
  const all = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
  const two = { v: 4, open: all, unlocked: ['look'], intro: 9, wishes: 9, flowers: 5, stars: 0, rewards: 0, playT: 900, dayT: 30, settings: { ouch: true, poop: true },
    dinos: [['trex', 30], ['triceratops', 5]].map(([x, xp], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true })) };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(two))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started');
  // (game time stepped inside the page: the same on every machine)
  const advance = (sec) => state(`(() => { for (let i = 0; i < ${sec} * 20; i++) game.step(0.05); return game.time; })()`);
  await state('(game.stillAfter = 60, game.untouched = 0, 1)'); // (the URL switched it off for the other steps)
  await advance(30);
  const early = await state('game.still');
  await advance(31);
  check('a minute without a touch: time stands still', !early && await state('game.still'));
  // every clock that makes progress is due now: a wish, a pile, thirsty flowers, a squabble, a full meter, a ball to kick about
  const due = `(() => { const G = game, W = G.wishes; for (const w of [...W.list]) W._end(w, false, true); W.gap = 0;
    if (!window.__counting) { window.__counting = true; for (const [o, f] of [[W, 'start'], [G.items, 'spawnPoop'], [G.garden, 'wilt'], [G, 'startSquabble']]) { const g = o[f].bind(o); o[f] = (...x) => { const r = g(...x); if (r) window.__made = (window.__made ?? 0) + 1; return r; }; } }
    window.__made = 0; for (const a of G.actors) { a.wishAt = -1e9; a.poopT = 1; a.poopTries = 0; } G.garden.dryT = 1; G.tiffT = 1; G.coldT = 1; G.ouchCool = 0;
    G.save.stars = G.starsNeeded; G._checkMeter(); if (!G.items.balls?.length) G.items.spawnBall(); return 1; })()`;
  const snap = 'JSON.stringify({ xp: game.save.dinos.map((d) => +d.xp.toFixed(3)), stars: game.save.stars, rewards: game.save.rewards, pending: game.here.pending, present: !!game.present || !!game.presentFlying, dinos: game.save.dinos.length, made: window.__made, piles: game.items.poops.length, playT: Math.round(game.save.playT), dayT: Math.round(game.save.dayT), food: game.actors.map((a) => +a.data.needs.food.toFixed(3)), ouch: game.actors.filter((a) => a.data.ouch).length, show: !!game.growShow, arrivals: game.arrivals.length })';
  await state(due);
  const s0 = await state(snap);
  // (how far each one got from where it stood, recorded after every step of the four minutes: where they stand at the end
  // says little, they wander about a park of a few metres and come back near the start now and then. Read only at the
  // start and the end, both were back within 0.5 m once in a while (end 0.83 m and 0.3 m after walking 4 m away, #163))
  const far = await state(`(() => { const p0 = game.actors.map((a) => [a.pos.x, a.pos.z]), far = p0.map(() => 0);
    for (let i = 0; i < 240 * 20; i++) { game.step(0.05); game.actors.forEach((a, k) => { far[k] = Math.max(far[k], Math.hypot(a.pos.x - p0[k][0], a.pos.z - p0[k][1])); }); }
    return far.map((d) => +d.toFixed(2)); })()`);
  const s1 = await state(snap);
  check('…four minutes later nothing grew, hatched, arrived or was wished for, nobody got hungrier', s0 === s1 && await state('game.still'), `(${s0} → ${s1})`);
  check('…and the park kept living: each of them wandered about (more than 1.5 m from where it stood)', far.length === 2 && far.every((d) => d > 1.5), `(${JSON.stringify(far)} m) ` + (far.every((d) => d > 1.5) ? '' : JSON.stringify(await state('game.actors.map((a) => [a.data.sp, a.state, a.stateT | 0, a.asleep, a.frozen, a.script && 1, a.outside, +a.pos.x.toFixed(2), +a.pos.z.toFixed(2), a.idleFor && +a.idleFor.toFixed(1)])'))));
  // one real touch, on the lawn
  const lawn = await state('(() => { for (const [x, y] of [[512, 430], [400, 470], [620, 470], [512, 520]]) { const r = game._ray(x, y); if (!game._pickActor(r) && !game.items.pick(r) && !game.decor.pick(r) && game._ground(r)) return [x, y]; } return [512, 430]; })()');
  await page.mouse.click(...lawn);
  await state(due);
  await advance(20);
  check('…one touch and it runs again: a wish, the clocks, and the full meter turns into a present', await state('!game.still && window.__made > 0 && (game.presentFlying || !!game.present) && Math.round(game.save.playT) > JSON.parse(' + JSON.stringify(s1) + ').playT'), await state(snap));
  // a finger that does not lift (a long stroke, rubbing, a drag) is playing too
  await page.mouse.move(...lawn); await page.mouse.down();
  for (let i = 0; i < 4; i++) { await advance(20); await page.mouse.move(lawn[0] + (i % 2 ? 12 : -12), lawn[1] + 4); }
  check('…a finger that stays down and moves for 80 s: time keeps running', !await state('game.still'), `(${await state('Math.round(game.untouched)')} s since the last touch)`);
  await page.mouse.up();
}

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
  let at = await state(`(() => { const a = ${who}, c = a.centre().project(game.camera), x0 = (c.x + 1) / 2 * innerWidth, y0 = (1 - c.y) / 2 * innerHeight;
    for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, -28], [0, 12], [20, -20], [-20, -20]]) if (document.elementFromPoint(x0 + dx, y0 + dy) === game.canvas && game._pickActor(game._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy]; // (on the park itself: not on a button in front of it, such as the whistle)
    return [x0, y0]; })()`);
  // (two fingers on it at once, as a flat hand pats: one pat, not a double tap, #98)
  const pat = await state(`new Promise((ok) => { const el = game.canvas, [x, y] = ${JSON.stringify(at)}, ev = (type, id) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: id === 21, pointerType: 'touch' }));
    ev('pointerdown', 21); ev('pointerdown', 22); setTimeout(() => { ev('pointerup', 21); setTimeout(() => { ev('pointerup', 22); setTimeout(() => ok(game.mode), 400); }, 60); }, 120); })`);
  await page.waitForTimeout(700); // (wall clock: a double tap opens the close-up 0.4 s later, on the clock (Game._visitDue))
  await page.mouse.click(...at); await page.waitForTimeout(700); // (wall clock: as above)
  const one = await state('game.mode');
  // (a toddler's tap-tap-tap is a row of hellos, and so is a double tap straight after a tap: #100. The taps are fired inside
  // the page on a clock that is moved on by hand (performance.now plus an offset that only grows): in software WebGL a frame
  // can take 700 ms, so taps timed with setTimeout or the mouse land far apart)
  // (who opens a close-up during these taps, and from where: printed with the result. A bump from a squabble meanwhile is a
  // way in of its own, a tap on a sore one goes straight to the close-up: cleared before each rhythm, it is not what is tested)
  await state(`(() => { window.__arm = []; let v = game._visitDue; Object.defineProperty(game, '_visitDue', { configurable: true, get: () => v, set: (x) => { if (x) window.__arm.push({ at: Math.round(performance.now()), last: game._dinoTap && { t: Math.round(game._dinoTap.t), calm: game._dinoTap.calm, sp: game._dinoTap.a?.data.sp }, by: new Error().stack.split('\\n').slice(2, 4).map((l) => l.trim()).join(' < ') }); else if (v) { const a = v.a; window.__arm.push({ cleared: Math.round(performance.now()), due: Math.round(v.at), sp: a?.data.sp, mode: game.mode, held: !!game.held, asleep: !!a?.asleep, script: a?.script ? (a.script.soft ? 'soft' : 'hard') : null, removed: !!a?.removed, by: new Error().stack.split('\\n').slice(2, 4).map((l) => l.trim()).join(' < ') }); } v = x; } }); return 1; })()`); // (and when it is called off or opened, and in what state: an armed one that never opened, #125)
  await state('(window.__ov = [], window.__ov0 ??= game.openVisit, game.openVisit = function (x) { window.__ov.push([x?.data.sp ?? null, game.mode, new Error().stack.split("\\n").slice(2, 5).map((l) => l.trim().replace(/^at /, "").replace(/https?:[^)]*\\/src\\//, "")).join(" < ")]); return window.__ov0.call(this, x); }, 1)');
  const taps = async (gaps) => { await state(`(() => { game.squabble?.cancel(); const I = game.items; for (const b of I.bubbles) { b.gone = true; game.scene.remove(b.sprite); } I.bubbles = []; I.clearPoops(); for (const f of I.foods) f.consume(); I.foods = []; game._clearHeld?.(); /* (a bubble, a pile or food in front of it takes the first tap, and the next two were a fresh double tap) */ for (const x of game.actors) { x.data.ouch = null; const w = game.wishes.of(x); if (w) game.wishes._end(w, false, true); } const el = game.canvas, [x, y] = ${JSON.stringify(at)}, real = window.__pn ??= performance.now.bind(performance);
    performance.now = () => real() + (window.__off ?? 0); const wait = (ms) => { window.__off = (window.__off ?? 0) + ms; };
    const ev = (type) => el.dispatchEvent(new PointerEvent(type, { pointerId: 31, clientX: x, clientY: y, bubbles: true, isPrimary: true, pointerType: 'touch' }));
    ev('pointerdown'); wait(40); ev('pointerup'); for (const g of ${JSON.stringify(gaps)}) { wait(g); ev('pointerdown'); wait(40); ev('pointerup'); } wait(400); return 1; })()`); await page.waitForTimeout(1200); return state('game.mode'); }; // (wall clock: the taps above are timed on the clock, and so is the answer)
  const mash = await taps([80, 80]); await page.waitForTimeout(700); // (wall clock: apart from the next taps)
  const soon = await taps([460, 80]); await page.waitForTimeout(700); // (wall clock: apart from the next taps)
  const drum = await taps([293, 293]); await page.waitForTimeout(700); // (a steady 3 taps a second: the review's case)
  // (aim again at the dinosaur, now: another may have walked in front of it during the rhythms above; and the others hold
  // still until the double tap has landed: a Triceratops walked in between the aim and the tap once, #125)
  await state(`(() => { const w = ${who}; window.__held = game.actors.filter((a) => a !== w && !a.frozen); window.__held.forEach((a) => { a.frozen = true; }); return 1; })()`);
  at = await state(`(() => { const a = ${who}, c = a.centre().project(game.camera), x0 = (c.x + 1) / 2 * innerWidth, y0 = (1 - c.y) / 2 * innerHeight;
    for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, -28], [0, 12], [20, -20], [-20, -20]]) if (document.elementFromPoint(x0 + dx, y0 + dy) === game.canvas && game._pickActor(game._ray(x0 + dx, y0 + dy)) === a) return [x0 + dx, y0 + dy];
    return [x0, y0]; })()`);
  await taps([120]); // (a real double tap, on the same clock: two mouse clicks 120 ms apart arrived more than 450 ms apart on a busy machine)
  await until('game.mode === "visit"', 8000).catch(timedOut());
  const opened = await state('JSON.stringify(window.__ov)');
  await state('((window.__held ?? []).forEach((a) => { a.frozen = false; }), window.__held = null, 1)');
  await state('(game.openVisit = window.__ov0, game.learning && (game.learning.nextAt = window.__la2), 1)');
  check('tap-tap-tap on a dinosaur stays a hello (also at 3 taps a second), and so does a double tap straight after a tap (#100)', mash === 'play' && soon === 'play' && drum === 'play', JSON.stringify({ mash, soon, drum, opened, armed: await state('JSON.stringify(window.__arm)') }));
  check('a double tap on a dinosaur opens its close-up; one tap does not, nor a pat with two fingers (#98)', pat === 'play' && one === 'play' && await state(`game.mode === "visit" && game.visit.actor === ${who}`), JSON.stringify({ pat, one, mode: await state('game.mode'), sp, at, with: await state('game.visit.actor ? [game.visit.actor.data.sp, game.actors.indexOf(game.visit.actor), game.actors.filter((x) => x.data.sp === "trex").length] : null'), opened: await state('JSON.stringify(window.__ov)'), armed: await state('JSON.stringify(window.__arm)'), why: await state(`({ wish: game.wishes.of(${who})?.kind ?? null, ouch: ${who}.data.ouch ?? null, present: !!game.present, pf: !!game.presentFlying, rw: game.rewards.active, gs: !!game.growShow, night: game.night, visit: game.save.open.visit, under: document.elementFromPoint(${at[0]}, ${at[1]})?.className?.baseVal ?? document.elementFromPoint(${at[0]}, ${at[1]})?.className })`) }));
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
// ring well outside the gear fills while it is held and the page opens the moment it is full, the finger still down;
// let go early and the ring runs back, with a hint in words for the grown-up; a finger that slides away lets go
{
  const g = await state('(() => { game.hud.closeOverlay(); const r = game.hud.gearBtn.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; })()');
  const ring = () => state(`(() => { const b = game.hud.gearBtn, h = b.querySelector('.hold'), r = h.getBoundingClientRect(); return { holding: b.classList.contains('holding'), seen: getComputedStyle(h).opacity, wide: +(r.width / ${g[2]}).toFixed(2), fill: +Number(h.querySelector('.fill').style.strokeDashoffset || 100).toFixed(0), open: !game.hud.overlay.classList.contains('hidden'), tip: game.hud.tip.classList.contains('hidden') ? null : game.hud.tip.textContent }; })()`);
  // (all on the wall clock: the ring is the page's own animation)
  await page.mouse.move(g[0], g[1]); await page.mouse.down(); await page.waitForTimeout(500);
  const mid = await ring(); await page.mouse.up(); await page.waitForTimeout(500);
  const early = await ring();
  // (the finger goes down and slides away in one page task: no frame between them can fill the ring first. With a real
  // 400 ms wait and a mouse move, a full-suite run at CPU=4 drew one frame over a second long and the ring was full before
  // the slide arrived: the page opened, 24 Dec 2026)
  await state(`(() => { const b = game.hud.gearBtn, ev = (type, x, y) => b.dispatchEvent(new PointerEvent(type, { pointerId: 71, clientX: x, clientY: y, bubbles: true, isPrimary: true, pointerType: 'touch', buttons: 1 }));
    ev('pointerdown', ${g[0]}, ${g[1]}); ev('pointermove', ${g[0] - 80}, ${g[1] + 40}); return 1; })()`);
  await page.waitForTimeout(1600);
  const slid = await ring(); await state(`(game.hud.gearBtn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 71, clientX: ${g[0] - 80}, clientY: ${g[1] + 40}, bubbles: true, pointerType: 'touch' })), 1)`);
  await page.mouse.move(g[0], g[1]); await page.waitForTimeout(300);
  await page.mouse.down(); await page.waitForTimeout(1600);
  const full = await ring(); await page.mouse.up();
  check('the grown-ups\' gear: held, a ring twice its size fills round it; let go early, the ring runs back, nothing opens, a hint in words', mid.holding && mid.wide > 2 && mid.fill < 95 && mid.fill > 5 && !mid.open && !early.holding && !early.open && /ring/.test(early.tip ?? ''), JSON.stringify({ mid, early }));
  check('…a finger that slides away lets go; held until the ring is full, the page opens while the finger is still down', !slid.open && full.open, JSON.stringify({ slid, full }));
  await state('(game.hud.closeOverlay(), 1)');
}

// phones (#70): a park of three grown-ups on a phone held sideways is no longer three big animals in a small
// field: the camera steps back until the biggest takes no more than about a third of the width, and the park
// takes the lawn that leaves; the smallest can still be touched (a ball of at least 22 px)
{
  await page.setViewportSize({ width: 844, height: 390 });
  const three = { v: 4, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true])), unlocked: ['look', 'roarrock', 'sunrock'], intro: 9, // (the grown-ups have their favourite things)
    settings: { ouch: false, poop: false }, dinos: [['trex', 120], ['triceratops', 25], ['stegosaurus', 90]].map(([x, xp], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true, since: 1000 + i })) };
  await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(JSON.stringify(three))}), 1)`);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(url, { waitUntil: 'load' });
  await until('window.game && window.game.started && game.actors.length === 3');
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
  check('a phone held sideways: three grown-ups leave room to play (the biggest is at most a third of the width, the park takes the lawn)', f.wide <= 0.31 && f.rx >= 7.5 && f.pitch > 0.5, JSON.stringify(f));
  const small = await state(`(() => { const a = game.actors.find((x) => x.data.sp === "triceratops"); game.world._overview(game.world.camPos, game.world.camLookCur); game.camera.position.copy(game.world.camPos); game.camera.lookAt(game.world.camLookCur); game.camera.updateMatrixWorld();
    const p = a.centre().project(game.camera), x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight; const all = game.actors; game.actors = [a]; const near = game._pickActor(game._ray(x + 16, y)) === a; game.actors = all; return { near, sp: a.data.sp }; })()`); // (on its own: another may stand in front of it just now)
  check('…and the smallest one is still easy to touch (16 px beside it is on it)', small.near, JSON.stringify(small));
  await page.setViewportSize({ width: 1180, height: 820 });
  await until('game.world.view.width === 1180');
  const t = await state(frame);
  check('…on a tablet the park is framed as before (the steeper look is for phones only)', t.pitch < 0.4, JSON.stringify(t));
  // (camera review: upright, a Brachiosaurus's length sent the camera 45 m back and the baby was 10 × 18 px.
  // The floor wins over the size limits; the park itself must still fit the screen, which then decides)
  await page.setViewportSize({ width: 844, height: 390 });
  await until('game.world.view.width === 844 && game.world.view.height === 390');
  const tiny = await state(`(() => { const W = game.world, out = {};
    for (const m of [0, undefined]) { W.tune = m === undefined ? null : { minPx: m }; W.setHerd(30, 1.5, 14, 0.45);
      const c = game.camera.clone(); c.fov = W.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(W.camBase); c.lookAt(W.camLook); c.updateMatrixWorld();
      out[m === 0 ? 'off' : 'on'] = Math.round((W.camLook.clone().setY(0.45).project(c).y - W.camLook.clone().setY(0).project(c).y) / 2 * innerHeight); }
    W.tune = null; game._herdChanged(); return out; })()`);
  check('…a very long grown-up and a baby: the camera stops stepping back for the long one where the baby would get too small to see', tiny.on >= 25 && tiny.on > 3 * tiny.off, JSON.stringify(tiny));

  // the way back (#65): whatever moved the camera, the way back is the whole park for the screen as it is now
  await page.setViewportSize({ width: 844, height: 390 });
  await until('game.world.view.width === 844');
  await page.mouse.move(420, 200); await page.mouse.wheel(0, -400); await advance(page, 1);
  const z0 = await state('game.world.zoom');
  const zWhy = z0 > 1.2 ? '' : ' ' + await state('JSON.stringify({ can: game._canZoom(), mode: game.mode, rw: game.rewards.active, gs: !!game.growShow, focus: !!game.world.camFocus, el: document.elementFromPoint(420, 200)?.id || document.elementFromPoint(420, 200)?.className })');
  await page.setViewportSize({ width: 390, height: 844 }); await until('game.world.view.width === 390');
  await page.setViewportSize({ width: 844, height: 390 }); await until('game.world.view.width === 844');
  check('turning the phone upright and back: a zoom ends, the camera goes to the park\'s own view for the screen', z0 > 1.2 && await state('game.world.zoom === 1 && game.world.pan.length() === 0 && !game.world.camFocus'), `(zoom was ${z0.toFixed(2)})${zWhy}`);
  await noPresent();
  { // the binoculars, turned with the phone, aim again: from the new standpoint, with the field of view for the new shape (#82)
    // (the glass may not hold on to a find or drift meanwhile: lookout.on off while the screen turns; the aim is set by resize())
    const aim = '(() => { const W = game.world, B = W.binoc, d = W.camLook.clone().sub(W.camBase); return B && { fov: +B.fov.toFixed(1), pitch: +B.pitch.toFixed(2), want: +Math.atan2(d.y, Math.hypot(d.x, d.z)).toFixed(2) }; })()';
    const opened = await state('(game.openLook(), game.lookout.on = false, game.world.binoc.pitch = -0.7, game.mode)');
    await page.setViewportSize({ width: 390, height: 844 }); await until('game.world.view.width === 390');
    const up = await state(aim);
    await state('(game.world.binoc.pitch = -0.7, 1)');
    await page.setViewportSize({ width: 844, height: 390 }); await until('game.world.view.width === 844');
    const side = await state(aim);
    await state('(game.lookout.on = true, game.closeLook(), 1)');
    check('the binoculars turned with the phone aim again for the new shape: wider upright, from the new standpoint (#82)', opened === 'look' && up?.fov === 24 && Math.abs(up.pitch - up.want) < 0.05 && side?.fov === 13 && Math.abs(side.pitch - side.want) < 0.05, JSON.stringify({ opened, up, side }));
  }
  const a0 = await state('(() => { const a = game.actors.find((x) => !x.asleep); game.select(a, false); return game.openVisit(a) && game.mode === "visit"; })()');
  if (!a0) console.log('   (the close-up did not open: ' + await state('JSON.stringify({ mode: game.mode, p: !!game.present, pf: !!game.presentFlying, rw: game.rewards.active, gs: !!game.growShow })') + ')');
  const fo = await state('JSON.stringify(game.world.camFocus?.pos ?? null)');
  await page.setViewportSize({ width: 390, height: 844 }); await until('game.world.view.width === 390');
  const turned = await state(`(() => { const F = game.world.camFocus, a = game.visit.actor, c = game.camera.clone(); c.fov = game.world.baseFov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.copy(F.pos); c.lookAt(F.look); c.updateMatrixWorld(); const p = a.centre().project(c); return { moved: JSON.stringify(F.pos) !== ${JSON.stringify(fo)}, x: +p.x.toFixed(2), y: +p.y.toFixed(2) }; })()`);
  check('…a close-up turned with the phone frames its dinosaur again for the new shape', a0 && turned.moved && Math.abs(turned.x) < 0.6 && Math.abs(turned.y) < 0.8, JSON.stringify(turned));
  await page.mouse.move(195, 400); await page.mouse.wheel(0, -400); // (the wheel does nothing in a close-up)
  await state('game.closeVisit()');
  check('…and closing it lands on the whole park', await state('game.mode === "play" && !game.world.camFocus && game.world.zoom === 1'));
  // at night only the sun shows: the ledge's height is worked out from the tile size, so a turn at night does not hide the park under the ledge in the morning
  await state('game.setNight(true)');
  await page.setViewportSize({ width: 844, height: 390 }); await until('game.world.view.width === 844');
  await state('game.setNight(false)');
  await page.waitForTimeout(900); // (wall clock: the ledge comes back, page layout)
  const ins = await state('JSON.stringify({ used: game.world.view.inset, now: game.hud.bottomInset })');
  check('…a turn at night: in the morning the park sits above the ledge as it is now', Math.abs(JSON.parse(ins).used - JSON.parse(ins).now) <= 1, ins);
  // something that owned the camera ends some other way: the park takes the camera back
  await state('(game._closeUp(game.actors[0]), 1)');
  await until('!game.world.camFocus', 5000);
  check('…a close-up nobody owns any more is undone', true);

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

  // a present on its way or waiting is the thing to do: no close-up meanwhile, and one never lands in a close-up (#66)
  await state('(game.save.stars = game.starsNeeded, game._checkMeter(), 1)');
  check('a present flies in: the close-up door steps aside and does not open', await state('game.presentFlying && game.openVisit() === false && game.mode === "play"'), await state('JSON.stringify({ flying: !!game.presentFlying, present: !!game.present, mode: game.mode, stars: game.save.stars, need: game.starsNeeded, pending: game.here.pending, gs: !!game.growShow, rw: game.rewards.active })'));
  await until('game.present && game.present.prop.landed && game.hud.door.classList.contains("away")', 20000);
  check('…while it waits in the park the door stays away', await state('game.openVisit() === false && getComputedStyle(game.hud.door).visibility === "hidden"'));
  await state('game.openPresent()');
  await until('!game.rewards.active && game.mode === "play"', 90000);
  await gameWait(page, "!game.hud.door.classList.contains('away')", 5000).catch(timedOut());
  check('…opened: the door is back', await state('!game.hud.door.classList.contains("away") && !game.present'));
  await state('(game.openVisit(), game.here.pending = { kind: "gift", sp: [] }, game._presentArrived(game.here.pending, game._presentSpot()), 1)'); // (as if it had set off just before the door was tapped)
  check('…a gift that arrives during a close-up waits in the save', await state('game.mode === "visit" && !game.present && !!game.here.pending'));
  await state('game.closeVisit()');
  await until('game.present', 10000);
  check('…and lands when he is back in the park', await state('game.mode === "play" && !!game.present'));
  { // growing up does not wait for a present (he may leave it for ever); a box in the show's picture hops aside (#82)
    await until('game.present.prop.landed', 10000);
    const grower = await state(`(() => { const a = game.actors.find((x) => x.stage < 2 && !x.asleep) ?? game.actors.find((x) => !x.asleep), P = game.present.pos; a.stop(); a.setState('idle'); a.idleFor = 30;
      if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.pos.set(P.x, 0, P.z - 2.2); a.data.xp = Math.max(a.data.xp, a.stage < 1 ? 20 : 80); if (a.stage >= 2) a.stage = 1; a.growing = true; game._grow(a); return a.data.sp; })()`);
    await until('game.growShow', 10000);
    const zone = await state(`(() => { const Z = game.zone, P = game.present; if (!Z || !P) return { zone: !!Z, present: !!P }; const p = P.pos, ex = Z.b.x - Z.a.x, ez = Z.b.z - Z.a.z, el = ex * ex + ez * ez;
      const u = Math.max(0, Math.min(1, ((p.x - Z.a.x) * ex + (p.z - Z.a.z) * ez) / el)); return { d: +Math.hypot(p.x - Z.a.x - ex * u, p.z - Z.a.z - ez * u).toFixed(2), r: +Z.r.toFixed(2), box: [+P.prop.group.position.x.toFixed(2), +P.prop.group.position.z.toFixed(2)], at: [+p.x.toFixed(2), +p.z.toFixed(2)] }; })()`);
    check('a growing-up show while a present waits: the box hops out of the picture\'s way and keeps waiting (#82)', zone.d >= zone.r + 0.55 && zone.box[0] === zone.at[0] && zone.box[1] === zone.at[1], JSON.stringify({ grower, ...zone }));
    await until('!game.growShow', 30000);
  }
  await page.setViewportSize({ width: 1024, height: 768 });
}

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
check('…with every picture drawn', await state('document.querySelectorAll(".pg-tile").length === 10 && document.querySelectorAll(".pg-step").length === 3 && [...document.querySelectorAll(".sheet.pg canvas")].every((c) => c.width > 0)'));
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
await state('(game.hud.openParents(), 1)'); await page.waitForTimeout(300); // (wall clock: the grown-ups' page opens)
await page.click('.pg-enter'); await page.waitForTimeout(300); // (wall clock: the card's page opens)
check('grown-ups panel: the card at the top opens the same page', await state('!!document.querySelector(".sheet.pg .pg-earn")'));
await state('(game.hud.closeOverlay(), 1)');

lap('the rest');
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
  // everything unlocked: no gift box at all (never one with nothing in it); the stars stay in the meter, for whatever a later version adds
  await tp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length', 60000);
  // the gifts of milestone 4's first block (#106): every outfit on every dinosaur here (each slot, then a frame), and every decoration
  // put out, by day and by night (the lanterns glow), with no error
  const block = await tp.evaluate(async () => {
    const { applyOutfit } = await import('/src/dino/outfits.js'), errs = [], O = { cape: 'neck', chef: 'hat', hearts: 'eyes', viking: 'hat', wings: 'neck' };
    for (const a of game.actors) for (const [id, slot] of Object.entries(O)) { try { a.data.outfit[slot] = id; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { errs.push(`${a.data.sp}/${id}: ${e.message}`); } }
    const D = ['lanterns', 'fossil', 'swing', 'waterfall', 'hedge'];
    for (const id of D) { try { game.decor.add(id); } catch (e) { errs.push(`${id}: ${e.message}`); } }
    for (const it of game.decor.list) if (D.includes(it.id)) game.decor.poke?.(it);
    return { errs, out: D.filter((id) => game.decor.has(id)).length, unlocked: ['cape', 'lanterns', 'chef', 'fossil', 'hearts', 'swing', 'viking', 'waterfall', 'wings', 'hedge'].every((id) => game.save.unlocked.includes(id)) };
  });
  await tp.evaluate(() => game.setNight(true));
  const night = await gameWait(tp, 'game.night && game.world.night > 0.9', 60000, 200).then(() => true, () => false); // (the lanterns lit)
  await tp.evaluate(() => game.setNight(false));
  await gameWait(tp, '!game.night && game.actors.some((a) => !a.asleep && a.state !== "sleep" && a.state !== "drowsy")', 60000, 200);
  check('the first block of new gifts (#106): five outfits on every dinosaur, five decorations out and tapped, by day and night, no error', block.errs.length === 0 && block.out === 5 && block.unlocked && night && errs.length === 0, JSON.stringify({ ...block, night, page: errs }));
  // the second block's outfits (#106): each on every dinosaur here (with a frame); the bell collar rings as it walks in the park (the
  // game asks once a step, the sound plays at most one every 0.7 s), never standing in a close-up; the headphones' head bop nods.
  // The game's own clock is held: the steps drive one dinosaur by hand, in one go (no frame of the game in between).
  const block2 = await tp.evaluate(async () => {
    const { applyOutfit } = await import('/src/dino/outfits.js'), errs = [], O = { wizard: 'hat', bellcollar: 'neck', bunnyears: 'hat', headphones: 'hat', bowtie: 'neck' };
    const before = game.actors.map((a) => ({ ...a.data.outfit }));
    for (const a of game.actors) for (const [id, slot] of Object.entries(O)) { try { a.data.outfit[slot] = id; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { errs.push(`${a.data.sp}/${id}: ${e.message}`); } }
    game.actors.forEach((a, i) => { a.data.outfit = before[i]; applyOutfit(a.model, a.data.outfit); });
    const a = game.actors.find((x) => !x.asleep && !x.frozen), A = game.audio, asked = [], sfx = A.sfx;
    a.data.outfit = { hat: null, eyes: null, neck: 'bellcollar' }; applyOutfit(a.model, a.data.outfit);
    A.sfx = function (n, o) { if (n === 'jingle') asked.push(game.mode); return sfx.call(this, n, o); };
    const played0 = A.jingles ?? 0, t0 = performance.now();
    const b = game.world.bounds, far = a.pos.clone().set(-Math.sign(a.pos.x || 1) * b.rx * 0.6, 0, -Math.sign(a.pos.z || 1) * b.rz * 0.5);
    a.stop(); a.goTo(far, { run: true });
    let walked = 0;
    for (let i = 0; i < 150 && a.target; i++) { a.update(1 / 30); walked = Math.max(walked, a.speed); }
    const walking = asked.length, wall = (performance.now() - t0) / 1000, played = (A.jingles ?? 0) - played0;
    a.stop(); a.setState('idle'); a.idleFor = 30;
    const shown = game.openVisit(a);
    for (let i = 0; i < 60; i++) a.update(1 / 30);
    const closeUp = asked.length - walking;
    if (game.mode === 'visit') game.closeVisit();
    A.sfx = sfx;
    a.data.outfit = { hat: 'headphones', eyes: null, neck: null }; applyOutfit(a.model, a.data.outfit);
    a.play('bop', true);
    let nod = 0;
    for (let i = 0; i < 40; i++) { a.update(1 / 30); nod = Math.max(nod, a.model.cur.nod); }
    a.data.outfit = before[game.actors.indexOf(a)]; applyOutfit(a.model, a.data.outfit);
    return { errs, walked: +walked.toFixed(2), walking, played, wall: +wall.toFixed(2), shown, closeUp, nod: +nod.toFixed(2) };
  });
  check('the second block\'s outfits (#106): on every dinosaur; the bell rings as it walks, softly rate-limited, not in a close-up; the headphones bop',
    block2.errs.length === 0 && block2.walking >= 3 && block2.played <= 1 + block2.wall / 0.7 && block2.shown && block2.closeUp === 0 && block2.nod > 0.5 && errs.length === 0, JSON.stringify({ ...block2, page: errs }));
  // neck wear that shows (#145): on a Triceratops a bow hangs from its throat in front of the frill like a bib (it moves with
  // the head; before, it sat on the neck under the frill, 0.12 head lengths behind the head joint), and a grown T. rex's
  // binoculars are a size bigger (0.66 head lengths across before, about 0.8 now)
  const bib = await tp.evaluate(async () => {
    const { applyOutfit } = await import('/src/dino/outfits.js'), THREE = await import('/src/three.js'), out = {};
    const tri = game.actors.find((a) => a.data.sp === 'triceratops'), rex = game.actors.find((a) => a.data.sp === 'trex');
    const keep = [tri, rex].map((a) => ({ ...a.data.outfit }));
    // (standing still with its head up: measured against the head while it grazed, the bow was "behind" it, 0.09, seen once)
    for (const a of [tri, rex]) { a.stop(); a.setState('idle'); a.idleFor = 30; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; }
    await game.advanceUntil(() => false, 2);
    const wear = (a, id) => { a.data.outfit = { hat: null, eyes: null, neck: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); a.model.group.updateMatrixWorld(true); return a.model.attachments[0]; };
    const local = (a, p) => a.model.group.worldToLocal(p.clone()); // (in the dinosaur's own frame: +z its snout)
    { const p = wear(tri, 'bow'), c = local(tri, new THREE.Box3().setFromObject(p).getCenter(new THREE.Vector3())), head = local(tri, tri.model.boneWorld('head', new THREE.Vector3()));
      out.tri = { onHead: p.parent === tri.model.bones[tri.model.built.anchors.neckAt(1.5).bone], ahead: +((c.z - head.z) / (tri.model.dims.headLen * tri.model.scale)).toFixed(2) }; }
    { const p = wear(rex, 'binocs'), b = new THREE.Box3(); p.traverse((m) => { if (m.isMesh && !m.userData.ring) b.expandByObject(m); });
      out.rex = { size: +(b.getSize(new THREE.Vector3()).length() / (rex.model.dims.headLen * rex.model.scale)).toFixed(2), stage: rex.stage }; }
    [tri, rex].forEach((a, i) => { a.data.outfit = keep[i]; applyOutfit(a.model, a.data.outfit); });
    return out;
  });
  check('neck wear shows (#145): a Triceratops wears a bow under its chin in front of the frill, like a bib; a grown T. rex\'s binoculars are a size bigger',
    bib.tri.onHead && bib.tri.ahead > 0.1 && bib.rex.stage === 2 && bib.rex.size > 0.72, JSON.stringify(bib));
  // the gift ladder's second block (#106): the bird bath (birds come and go, a grown-up drinks), the windmill (a poke spins
  // it fast) and the tent (a baby crawls in and peeks out: see the tent step), put out, tapped, by day and night, no error
  const block2d = await tp.evaluate(() => {
    const errs = [], D = ['birdbath', 'windmill', 'tent'], W = () => game.decor.list.find((o) => o.id === 'windmill');
    for (const id of D) { try { game.decor.add(id); } catch (e) { errs.push(`${id}: ${e.message}`); } }
    const r0 = W()?.obj.children.find((c) => c.name === 'sails')?.rotation.z ?? null;
    for (const it of game.decor.list) if (D.includes(it.id)) { try { game.decor.poke(it); } catch (e) { errs.push(`poke ${it.id}: ${e.message}`); } }
    window.__w0 = { r0, t: game.time };
    // a grown-up stops by the bird bath for a drink (asked now and then by itself; here at once)
    const F = game.favourites, bath = game.decor.list.find((o) => o.id === 'birdbath');
    for (const a of game.actors) { a.data.ouch = null; a.stop(); a.setState('idle'); }
    const a = game.actors.find((x) => F._dropBy(x, bath)); window.__v0 = F.visits; window.__drinker = a ?? null;
    return { errs, out: D.filter((id) => game.decor.has(id)).length, drinker: a?.data.sp ?? null };
  });
  const drank = await gameWait(tp, '(window.__drinker && !window.__drinker.fav && game.favourites.visits > window.__v0) || game.time > window.__w0.t + 40', 240000, 200)
    .then(() => tp.evaluate(() => game.favourites.visits > window.__v0 && !!window.__drinker && window.__drinker.state !== 'fav'), () => false);
  const spun = await tp.evaluate(() => { const s = game.decor.list.find((o) => o.id === 'windmill')?.obj.children.find((c) => c.name === 'sails'); return s ? Math.abs(s.rotation.z - window.__w0.r0) : 0; });
  await tp.evaluate(() => game.setNight(true));
  const night2 = await gameWait(tp, 'game.night && game.world.night > 0.9', 60000, 200).then(() => true, () => false);
  const birdsAway = await gameWait(tp, '(() => { const b = game.decor.list.find((o) => o.id === "birdbath"); return !b || !b.obj.userData.birds || b.obj.userData.birds.every((x) => x.st === "away"); })()', 60000, 200).then(() => true, () => false);
  await tp.evaluate(() => game.setNight(false));
  await gameWait(tp, '!game.night && game.actors.some((a) => !a.asleep && a.state !== "sleep" && a.state !== "drowsy")', 60000, 200);
  check('the second block of gifts (#106): bird bath, windmill and tent out and tapped (the sails spin), a grown-up drinks at the bird bath, by day and night (the birds have gone to bed), no error',
    block2d.errs.length === 0 && block2d.out === 3 && !!block2d.drinker && drank && spun > 3 && night2 && birdsAway && errs.length === 0, JSON.stringify({ ...block2d, drank, spun: +spun.toFixed(1), night2, birdsAway, page: errs }));
  // a full park (MAX_DECOR, 10 decorations) and a new kind: a copy of the kind with the most copies goes home (its picture flies into the
  // decorations tile), never the only one of somebody's favourite thing, and never silently (#115)
  await tp.evaluate(() => { game.wishes.off = true; for (const w of [...game.wishes.list]) game.wishes._end(w, false, true); }); // (no "where is my pond?" wish in front of the pocket: review)
  const home = await tp.evaluate(() => {
    const D = game.decor, F = game.favourites, ids = ['balloons', 'nest', 'flowerbed', 'mushrooms', 'pond', 'pinwheel', 'snowman', 'sandcastle', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log'];
    const fav = ids.find((id) => F.wanted(id)), others = ids.filter((id) => !F.wanted(id)), fresh = others.pop();
    const arr = fav ? [{ id: fav, u: 0, v: -0.6 }] : [];
    for (let k = 0; arr.length < 10 && k < 40; k++) { const id = others[k < 6 ? Math.floor(k / 3) : 2 + ((k - 6) % (others.length - 2))]; if (id) arr.push({ id, u: ((arr.length % 6) - 2.5) * 0.25, v: -0.9 + Math.floor(arr.length / 6) * 0.4 }); }
    D.load(arr);
    const favIt = D.list.find((o) => o.id === fav) ?? null, victim = D.list.find((o) => o.id === others[0]), h0 = D.homed ?? 0;
    D.add(fresh);
    return { n0: arr.length, n: D.list.length, fav: fav ?? null, favKept: !favIt || D.list.includes(favIt), victimGone: !D.list.includes(victim), homed: (D.homed ?? 0) - h0, fly: !!game.hud.layer.querySelector('.fly canvas'), fresh: D.has(fresh) };
  });
  check('a full park and a new decoration: one of the three of a kind goes home, its picture flies into the tile, a favourite thing stays (#115)', home.n0 === 10 && home.n === 10 && home.favKept && home.victimGone && home.homed === 1 && home.fly && home.fresh, JSON.stringify(home));
  // an older save with 16 out (the cap was 16 until 28 Dec 2026, #167): it opens with 10, a favourite thing among them
  const old16 = await tp.evaluate(() => {
    const D = game.decor, F = game.favourites, ids = ['balloons', 'nest', 'flowerbed', 'mushrooms', 'pond', 'pinwheel', 'snowman', 'sandcastle', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log', 'stump'];
    const fav = ids.find((id) => F.wanted(id)) ?? null, arr = ids.map((id, i) => ({ id, u: ((i % 8) - 3.5) * 0.25, v: -0.9 + Math.floor(i / 8) * 0.4 }));
    if (fav) arr.unshift(arr.splice(arr.findIndex((d) => d.id === fav), 1)[0]); // (the favourite first, the oldest of all: only the favourite rule keeps it)
    D.load(arr);
    return { n: D.list.length, fav, favKept: !fav || D.has(fav) };
  });
  check('an older save with 16 decorations out opens with 10 (the rest wait in the pocket), a favourite thing stays', old16.n === 10 && old16.favKept, JSON.stringify(old16));
  // something new (#106): first in its pocket with a twinkle, and its tile twinkles too, until he has used it; "nothing" in the
  // dress-up pocket always sits at the end of the first handful
  const fresh = await tp.evaluate(() => {
    const H = game.hud; game.save.fresh = ['log']; H.refreshNew(); H.foldPocket?.();
    const tile0 = H.cats.place.classList.contains('new');
    H.openPocket('place');
    const first = H.pocket.querySelector('.item'), out = { tile0, first: first?.dataset.id, firstNew: first?.classList.contains('new') };
    H._use('log'); H.refreshTray();
    Object.assign(out, { after: [...game.save.fresh], tile1: H.cats.place.classList.contains('new'), stillNew: !!H.pocket.querySelector('.item.new') });
    H.foldPocket?.();
    return out;
  });
  check('…a new thing is first in its pocket with a twinkle on it and on its tile, and loses it once used', fresh.tile0 && fresh.first === 'log' && fresh.firstNew && !fresh.after.includes('log') && !fresh.tile1 && !fresh.stillNew, JSON.stringify(fresh));
  await gameWait(tp, 'game.mode === "visit" || (game.openVisit(game.actors.find((x) => !x.asleep) ?? null), false)', 60000, 500); // (tries until somebody is awake)
  const nothing = await tp.evaluate(() => { const H = game.hud; H.openPocket('dress'); const ids = [...H.pocket.querySelectorAll('.item')].map((b) => b.dataset.id); return { ids, N: H._pocketN() }; });
  check('…in a full dress-up pocket "nothing" is the last picture of the first handful, then the box', nothing.ids.length === nothing.N + 1 && nothing.ids[nothing.N - 1] === 'none' && nothing.ids[nothing.N] === '#box', JSON.stringify(nothing));
  await tp.evaluate(() => game.closeVisit());
  const st0 = await tp.evaluate(() => (game.wishes.off = true, game.save.stars = game.starsNeeded * 2, game._checkMeter(), game.save.stars));
  await advance(tp, 10);
  const none = await tp.evaluate(() => ({ present: !!game.present, flying: !!game.presentFlying, pending: game.here.pending, stars: game.save.stars }));
  // an old save's dance-party box, here and waiting in another place: it never lands, its stars come back
  await tp.evaluate(() => { game.save.areas.valley.pending = { kind: 'party', sp: [] }; game.save.areas.beach.pending = { kind: 'gift', sp: [] }; game.save.stars = 0; game.save.rewards = 30; game.persist(); });
  await tp.reload({ waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length', 60000);
  await advance(tp, 10);
  const old = await tp.evaluate(() => ({ present: !!game.present, pend: Object.values(game.save.areas).filter((A) => A?.pending).length, stars: game.save.stars, rewards: game.save.rewards, need: game.starsNeeded }));
  check('with everything unlocked a full meter sends no gift box (never an empty one) and keeps its stars; an old empty box never lands and gives its stars back', !none.present && !none.flying && none.pending === null && none.stars === st0 && !old.present && old.pend === 0 && old.rewards === 28 && old.stars === 2 * old.need /* (everything still unlocked: the stars are kept, #112) */, JSON.stringify({ st0, none, old }));
  // a newer version brings one more thing to an old save that kept a big pile of stars: one gift box, then the usual pace (no flood, #112)
  await tp.evaluate(() => { game.save.unlocked = game.save.unlocked.filter((u) => u !== 'pirate'); game.save.stars = 1000; game.persist(); });
  await tp.reload({ waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length', 60000);
  await gameWait(tp, 'game.present || game.presentFlying || game.time > 8', 60000, 200); // (game time: the meter looks 2.5 s after the start)
  const back = await tp.evaluate(() => ({ box: !!game.present || !!game.presentFlying || !!game.here.pending, stars: game.save.stars, need: game.starsNeeded }));
  check('…an old save with 1,000 stars and one new thing gets one gift box, not a flood of them', back.box && back.stars < back.need, JSON.stringify(back));
  await ctx.close();
});

// visitors from the air and the water (#110): a Pteranodon on the perch, a plesiosaur in the pond (tools/smoke-visitors.mjs,
// in a park of its own: it also switches areas and reloads)
await section('visitors', () => runVisitors({ browser, base, check }));
// the gift ladder's third block (#106): six outfits on every species and stage, four decorations that do their thing (a page of its own)
await section('block3', () => block3Steps({ browser, base, check }));
await section('gifts', () => giftsSteps({ browser, base, check })); // (rungs 61–84: tools/smoke-gifts.mjs)
await section('gifts3', () => gifts3Steps({ browser, base, check })); // (rungs 85–90: tools/smoke-gifts3.mjs; the island's own steps are in places)
// the second five later sights (December 2026): on the clock, where they live, found and paid (a page of its own: tools/smoke-sights.mjs)
await section('sights2', () => laterSightSteps({ browser, base, check }));
await section('holiday', () => holidaySteps({ browser, base, check }));
// the two species after the first eight (#111): built, walking, their tricks, their favourite things, an old save (own pages)
await section('species2', () => species2Steps({ browser, base, check }));
// the four species after the first ten (December 2026): built, their own tricks, their favourite things, the seesaw, an old save (own pages)
await section('species3', () => species3Steps({ browser, base, check }));
await section('species4', () => species4Steps({ browser, base, check }));
await section('games', () => gamesSteps({ browser, base, check })); // (#157, a lab: only in a test slot)
// a gift box at bedtime (#128): the night puts a box, a nest or a big present out of sight, it lands again in the morning (a page of its own)
await section('nightbox', () => nightBoxSteps({ browser, base, check }));
await section('director', () => directorSteps({ browser, base, check })); // the director: when the stage is free, and moments from the save (#78)
await section('timers', () => timerSteps({ browser, base, check })); // owned timers and the camera's owner (#80)
// a dinosaur never has no place (#144): a full place opens the next one for the nest, a box waiting there makes it skip that
// place, a nest with nowhere to go waits until a box is opened, a loaded park of five in one place (pages of their own)
await section('places', () => placesSteps({ browser, base, check }));
await section('coach', () => coachSteps({ browser, base, check })); // the pointing hand: one owner, ready buttons only, re-aimed, never covered (#133)

// a close-up's audience on a phone held sideways (#99): they may wait outside the fence (never in the trees), a tap on
// one of them is a wave (only the faces switch the close-up), and afterwards everybody is back inside
await section('audience', async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const tp = await ctx.newPage();
  const errs = []; tp.on('pageerror', (e) => errs.push(e.message));
  await tp.goto(base + '/?try=valley-full&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length === 4', 60000);
  await tp.evaluate(() => { game._checkMeter = () => {}; game.wishes.off = true; [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)); for (const a of game.actors) a.data.ouch = null; game.select(game.actors[0], true); game.hud._cat('visit'); });
  await gameWait(tp, 'game.mode === "visit"', 20000);
  const g0 = await tp.evaluate(() => game.time);
  await gameWait(tp, `(game.idle = 0, game.time - ${g0} > 8)`, 120000, 300); // (8 s of game time: they are on their way or sitting)
  const spots = await tp.evaluate(() => game.actors.slice(1).map((o) => ({ sp: o.data.sp, w: !!o.watching, spot: o.watchSpot ? [o.watchSpot.x, o.watchSpot.z] : null, pos: [o.pos.x, o.pos.z] })));
  const inTrees = (x, z) => (x * x) / (9.0 * 9.0) + ((z + 0.5) * (z + 0.5)) / (5.9 * 5.9) > 1; // (the scenery ring starts at 1.06 × (9.4, 6.2) round z = -0.5: World.build; a metre less for the leaves and a body)
  check('in a close-up on a sideways phone the others watch, never from in the trees (#99)', spots.every((s) => s.w && !(s.spot && inTrees(...s.spot)) && !inTrees(...s.pos)), JSON.stringify(spots));
  // a tap on a watcher: through the game's own touch handling, a finger that went down on it and lifted (where it stands
  // on the screen does not matter here: on a phone it is often out of the picture, which is the point)
  // (one that has got to its spot: one still on its way out of the picture does not wave, by design: game.js _up)
  await gameWait(tp, '(game.idle = 0, game.actors.some((x) => x !== game.visit.actor && x.watching && !x.asleep && x.state !== "walk" && x.state !== "called"))', 120000, 300).catch(timedOut());
  const wave = await tp.evaluate(() => {
    const s = game.visit.actor, o = game.actors.find((x) => x !== s && x.watching && !x.asleep && x.state !== 'walk' && x.state !== 'called');
    if (!o) return { none: true };
    o.emote?.end?.(o); o.emote = null; o.emoteName = null; o.emoteQueue.length = 0;
    const now = performance.now();
    game.pointers.set(77, { x: 0, y: 0, t: 0, moved: 0, kind: 'dino', actor: o, petted: false, rippleT: 0, down: now, path: [{ x: 0, y: 0 }], t0: now });
    game._up({ pointerId: 77, clientX: 0, clientY: 0 });
    return { star: game.visit.actor === s, mode: game.mode, waved: o.emoteName === 'wave' };
  });
  check('…a tap on a watcher gets a wave, and the close-up stays with its star (#99)', wave.star && wave.mode === 'visit' && wave.waved, JSON.stringify(wave));
  await tp.evaluate(() => game.closeVisit());
  await gameWait(tp, 'game.mode === "play"', 20000);
  const back = await gameWait(tp, 'game.actors.every((o) => !o.watching && game.world.clamp(o.pos.clone(), o.radius * 0.5).distanceTo(o.pos) < 0.1)', 120000, 300).then(() => true, () => false);
  check('…and when the close-up ends everybody is back inside the fence', back && errs.length === 0, back ? JSON.stringify(errs) : await tp.evaluate(() => JSON.stringify(game.actors.map((o) => [o.data.sp, o.state, +o.pos.x.toFixed(1), +o.pos.z.toFixed(1), +(o.outside ?? 0).toFixed(1)]))));
  await ctx.close();
});

// toys (#107): the toy cap (one toy too many: the one left untouched longest goes home into the toys tile, never one in
// use or wished for, never with a puff), the frisbee (a flick throws it, a dinosaur catches it and brings it back) and
// the drum (a tap: the dinosaurs near it dance)
await section('toys', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  const errs = []; tp.on('pageerror', (e) => errs.push(e.message));
  await tp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length >= 2 && game.mode === "play"', 60000);
  await tp.evaluate(() => {
    game._checkMeter = () => {}; game.wishes.off = true; [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true));
    for (const a of game.actors) { a.data.ouch = null; a.frozen = true; } // (nobody takes a toy while the cap is checked)
    for (const id of ['frisbee', 'drum']) if (!game.save.unlocked.includes(id)) game.save.unlocked.push(id);
    game.items.clear();
    // (the log of what went home and what puffed: a puff means "gone", a toy going home never puffs)
    const I = game.items, home = I.goHome.bind(I), puff = game.fx.puff.bind(game.fx), fly = game.hud.flyHome.bind(game.hud);
    window.__home = []; window.__puffs = []; window.__fly = [];
    I.goHome = (t) => { window.__home.push({ type: t.type, at: game.time, drumLanded: !!I.drums[0]?.landed, frisLanded: !!I.frisbees[0] && !I._air(I.frisbees[0]) }); return home(t); };
    game.fx.puff = (p, ...r) => { window.__puffs.push([p.x, p.z]); return puff(p, ...r); };
    game.hud.flyHome = (...r) => { window.__fly.push(r[3] ?? 'place'); return fly(...r); };
    game.useItem('ball'); game.useItem('trampoline'); game.useItem('stick');
  });
  await gameWait(tp, '(() => { const I = game.items; return I.balls[0] && !I._air(I.balls[0]) && I.balls[0].vel.length() < 0.3 && I.tramps[0]?.landed && !I.sticks[0]?.flying; })()', 90000, 100);
  // one toy too many: the drum. The trampoline was left untouched longest, so it goes home (after the drum has landed)
  const cap = await tp.evaluate(() => new Promise((ok) => {
    const I = game.items, t = I.tramps[0], tp0 = [t.pos.x, t.pos.z], h0 = I.homed, n0 = I.toysOut().length;
    I.balls[0].idle = 50; t.idle = 80; I.sticks[0].idle = 20;
    window.__home.length = 0; window.__puffs.length = 0; window.__fly.length = 0;
    game.useItem('drum');
    const t0 = game.time, i = setInterval(() => { if ((I.homed > h0 && window.__fly.length) || game.time - t0 > 12) { clearInterval(i); setTimeout(() => ok({ n0, n: I.toysOut().length, out: I.toysOut().map((x) => x.type).sort().join(' '), homed: I.homed - h0, home: window.__home, fly: window.__fly, puffNear: window.__puffs.filter(([x, z]) => Math.hypot(x - tp0[0], z - tp0[1]) < 1).length, flyEl: !!game.hud.layer.querySelector('.fly canvas') }), 0); } }, 30);
  }));
  check('toys: one toy too many (the drum), the toy untouched longest (the trampoline) goes home after the drum has landed, into the toys tile, no puff; 3 toys stay (#107)',
    cap.n0 === 3 && cap.n === 3 && cap.homed === 1 && cap.home[0]?.type === 'trampoline' && cap.home[0].drumLanded && cap.out === 'ball drum stick' && cap.fly[0] === 'toys' && cap.puffNear === 0, JSON.stringify(cap));
  // never one in use or wished for: the stick is the oldest now but a dinosaur wishes for it, the drum still sounds (a beat going),
  // the frisbee is new and in the air: the ball goes
  const used = await tp.evaluate(() => new Promise((ok) => {
    const I = game.items, a = game.actors[0], h0 = I.homed, b = I.balls[0];
    b.vel.set(0, 0, 0); b.pos.y = b.radius; b.idle = 40; I.sticks[0].idle = 90; I.drums[0].idle = 100; I.drums[0].beatT = 30;
    game.wishes.start(a, 'play', 'stick').actT = 1e9;
    window.__home.length = 0;
    game.useItem('frisbee');
    const t0 = game.time, i = setInterval(() => { if (I.homed > h0 || game.time - t0 > 12) { clearInterval(i); ok({ n: I.toysOut().length, out: I.toysOut().map((x) => x.type).sort().join(' '), home: window.__home, ball: I.balls[0] && { use: I._inUse(I.balls[0]), idle: +I.balls[0].idle.toFixed(1), v: +I.balls[0].vel.length().toFixed(2), y: +I.balls[0].pos.y.toFixed(2), by: game.actors.filter((x) => x.toy === I.balls[0]).map((x) => x.state) } }); I.drums[0] && (I.drums[0].beatT = 0); } }, 30);
  }));
  await tp.evaluate(() => { game.wishes.list.forEach((w) => game.wishes._end(w, false, true)); });
  check('…never one that is wished for (the stick) or still sounding (the drum): the ball goes, once the frisbee has landed', used.n === 3 && used.home.length === 1 && used.home[0].type === 'ball' && used.home[0].frisLanded && used.out === 'drum frisbee stick', JSON.stringify(used));
  // the frisbee: lying at the front, a flick up the screen throws it; it glides, a dinosaur catches it and brings it back
  await tp.evaluate(() => {
    const I = game.items, f = I.frisbees[0], B = game.world.bounds;
    for (const s of I.sticks) s.remove(); // (no stick to fetch first)
    f.thrown = false; f.claimedBy = null; f.vel.set(0, 0, 0); f.pos.set(0, 0.04, B.rz * 0.45); f.waitT = 0;
    for (const a of game.actors) { a.frozen = false; a.stop(); a.setState('idle'); a.idleFor = 1e9; a.cool.tramp = 1e9; }
  });
  await tp.waitForTimeout(300); // (a few frames: the frisbee lies still where it was put)
  const [fx, fy] = await tp.evaluate(() => { const p = game.items.frisbees[0].pos.clone().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; });
  const onIt = await tp.evaluate(([x, y]) => game.items.pick(game._ray(x, y))?.kind ?? null, [fx, fy]);
  await tp.evaluate(() => { const f = game.items.frisbees[0]; window.__fr = { p0: f.pos.clone(), far: 0, top: 0, carriers: [] }; window.__fri = game.every(() => { const R = window.__fr; R.far = Math.max(R.far, Math.hypot(f.pos.x - R.p0.x, f.pos.z - R.p0.z)); if (f.thrown && !f.carrier) R.top = Math.max(R.top, f.pos.y); if (f.carrier && !R.carriers.includes(f.carrier.data.sp)) R.carriers.push(f.carrier.data.sp); }); });
  await tp.mouse.move(fx, fy); await tp.mouse.down();
  for (let i = 1; i <= 6; i++) await tp.mouse.move(fx, fy - i * 60); // (a long flick: a short one is a short throw)
  await tp.mouse.up();
  const thrown = await tp.evaluate(() => { const f = game.items.frisbees[0]; return { thrown: f.thrown, by: f.claimedBy?.data.sp ?? null }; });
  await tp.evaluate(() => { window.__frt = game.time; });
  const back = await gameWait(tp, '(() => { const f = game.items.frisbees[0]; if (window.__fr.carriers.length > 0 && !f.thrown && !f.carrier && f.pos.y < 0.06) window.__frBack = true; return window.__frBack || game.time > window.__frt + 75; })()', 360000, 100) // (75 s of game time: a busy machine is slow in wall-clock seconds; 45 s was too short now and then, with the carrier a few steps from the front)
    .then(() => tp.evaluate(() => !!window.__frBack), () => false); // (back once is back: a dinosaur may pick it up again a moment later)
  const fr = await tp.evaluate(() => { game.unwatch(window.__fri); const f = game.items.frisbees[0]; return { ...window.__fr, p0: undefined, z: +f.pos.z.toFixed(2), rz: +game.world.bounds.rz.toFixed(2), t: +(game.time - window.__frt).toFixed(1), carrier: f.carrier && [f.carrier.data.sp, f.carrier.state, f.carrier.emoteName, !!f.carrier.target] }; });
  check('toys: a flick on the frisbee throws it; it glides away, a dinosaur catches it and brings it back to the front (#107)', onIt === 'frisbee' && thrown.thrown && !!thrown.by && back && fr.far > fr.rz * 0.6 && fr.top > 0.5 && fr.z > fr.rz * 0.3, JSON.stringify({ onIt, thrown, back, fr }));
  // the drum: a tap on it makes a beat, and the dinosaurs near it dance
  const dz = await tp.evaluate(() => {
    const I = game.items, d = I.drums[0];
    for (const f of I.frisbees) f.remove();
    game.actors.forEach((a, k) => { a.stop(); a.emote?.end?.(a); a.emote = null; a.emoteQueue.length = 0; a.pos.set(d.pos.x + (k - 1) * 1.6, 0, d.pos.z - 1.8); a.setState('idle'); a.idleFor = 1e9; });
    window.__dn = I.danced ?? 0; d.beatT = 0;
    const p = d.pos.clone().setY(0.3).project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight];
  });
  await advance(tp, 0.2); // (a few steps in game time: the dinosaurs' bodies are drawn where they now stand, not still in front of the drum where the frisbee was brought; a slow machine may draw no frame between two evaluates – nightly 22 Dec 2026)
  const onDrum = await tp.evaluate(([x, y]) => { const r = game._ray(x, y), a = game._pickActor(r); return { it: game.items.pick(r)?.kind ?? null, actor: a ? a.data.sp : null, mode: game.mode, held: game.held?.id ?? null }; }, dz);
  await tp.mouse.click(...dz);
  await gameWait(tp, '(game.items.danced ?? 0) - window.__dn >= 2', 10000).catch(timedOut());
  const drum = await tp.evaluate(() => ({ danced: (game.items.danced ?? 0) - window.__dn, dancing: game.actors.filter((a) => a.emoteName === 'dance' && a.emote).length, n: game.actors.length, hit: +game.items.drums[0].hit.toFixed(2) }));
  check('toys: a tap on the drum makes a beat and the dinosaurs near it dance (#107)', onDrum.it === 'drum' && drum.danced >= 2 && drum.dancing >= 2 && errs.length === 0, JSON.stringify({ onDrum, drum, errs }));
  await ctx.close();
});

// the kite (#107): brought, a free dinosaur takes the string and runs a loop with it high up, then puts it down on the grass;
// it pays once, for the bringing (a dinosaur taking it for a run by itself pays nothing); a tap on it lying sends one off
// again, and the runner lets go the moment it is called away (the whistle): the kite comes down, nobody is left holding it
await section('kite', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  const errs = []; tp.on('pageerror', (e) => errs.push(e.message));
  await tp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.length >= 2 && game.mode === "play"', 60000);
  await tp.evaluate(() => {
    game._checkMeter = () => {}; game.wishes.off = true; [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true));
    for (const a of game.actors) a.data.ouch = null;
    if (!game.save.unlocked.includes('kite')) game.save.unlocked.push('kite');
    game.items.clear();
    const rw = game.reward.bind(game); window.__pays = [];
    game.reward = (a, kind, ...r) => { window.__pays.push([a.data.sp, kind, game.items.kites[0]?.phase ?? null]); return rw(a, kind, ...r); };
    window.__kt = { top: 0, runners: [] };
    window.__kti = game.every(() => { const k = game.items.kites[0], R = window.__kt; if (!k) return; if (k.phase === 'fly') R.top = Math.max(R.top, k.k.y); if (k.carrier && !R.runners.includes(k.carrier.data.sp)) R.runners.push(k.carrier.data.sp); });
    game.useItem('kite'); window.__k0 = game.time;
  });
  const flew = await gameWait(tp, '(() => { const k = game.items.kites[0]; return (k && k.phase === "lie" && !k.carrier && !k.claimedBy && game.items.kiteFlights >= 1) || game.time > window.__k0 + 45; })()', 240000, 100)
    .then(() => tp.evaluate(() => ({ ...window.__kt, top: +window.__kt.top.toFixed(2), flights: game.items.kiteFlights, phase: game.items.kites[0]?.phase, pays: window.__pays.filter((p) => p[1] === 'play'), holding: game.actors.filter((a) => a.state === 'kite' || a.state === 'tokite' || a.toy === game.items.kites[0]).length })), () => null);
  check('toys: the kite brought, a dinosaur runs a loop with it high on its string and puts it down on the grass; paid once, for the bringing (#107)',
    !!flew && flew.flights === 1 && flew.runners.length === 1 && flew.top > 1.5 && flew.phase === 'lie' && flew.holding === 0 && flew.pays.length === 1 && flew.pays[0][0] === flew.runners[0], JSON.stringify(flew));
  // by itself (a dinosaur finds the kite lying there and takes it for a run): a flight, and nothing paid
  const self = await tp.evaluate(() => {
    const I = game.items, a = game.actors.find((x) => I._kiteFree(x)); window.__pays.length = 0;
    if (!a) return { a: null };
    I.kiteT = 0; const r = Math.random; Math.random = () => 0; let ok; try { ok = I.goKite(a); } finally { Math.random = r; }
    window.__f0 = I.kiteFlights; window.__k0 = game.time;
    return { a: a.data.sp, ok };
  });
  // (the flight is stepped here, in game time: under load 45 game seconds took longer than four minutes, #123)
  const selfDone = await tp.evaluate(() => {
    const over = () => { const k = game.items.kites[0]; return (game.items.kiteFlights > window.__f0 && k.phase === 'lie' && !k.carrier) || game.time > window.__k0 + 45; };
    for (let i = 0; i < 2000 && !over(); i++) game.step(0.05);
    return { flights: game.items.kiteFlights - window.__f0, pays: window.__pays.filter((p) => p[1] === 'play').length, t: +(game.time - window.__k0).toFixed(1) };
  }).catch(() => null);
  check('…a dinosaur flying it by itself pays nothing (#107)', self.ok && !!selfDone && selfDone.flights === 1 && selfDone.pays === 0, JSON.stringify({ self, selfDone }));
  // a dinosaur standing on the lying kite takes the tap meant for it, not the kite under it (review of #110: the runner
  // puts the kite down under its own body, and a stroke there sent it off again)
  const onTop = await tp.evaluate(() => {
    const k = game.items.kites[0], hgt = (x) => x.model.dims.height * x.model.scale, a = game.actors.filter((x) => !x.asleep && !x.frozen && !x.toy).sort((p, q) => hgt(p) - hgt(q))[0]; // (the smallest: the kite's sail is surely behind it)
    if (!a || k.phase !== 'lie') return { a: !!a, phase: k.phase };
    game.items.kiteT = game.time + 1e6; a.stop(); a.setState('idle'); a.idleFor = 60; a.pos.set(k.pos.x, 0, k.pos.z); a._place?.();
    k.byAt = -1; k.wob = 0;
    const c = a.pos.clone().setY(a.model.dims.height * a.model.scale * 0.5).project(game.camera);
    const x = (c.x * 0.5 + 0.5) * innerWidth, y = (-c.y * 0.5 + 0.5) * innerHeight, ray = game._ray(x, y);
    return { x, y, sp: a.data.sp, actor: game._pickActor(ray)?.data.sp ?? null, item: game.items.pick(ray)?.kind ?? null };
  }).catch((e) => ({ err: e.message }));
  if (onTop.x != null) await tp.mouse.click(onTop.x, onTop.y);
  const topAfter = await tp.evaluate(() => { const k = game.items.kites[0]; return { byAt: k.byAt, claimed: !!k.claimedBy, phase: k.phase }; });
  check('…a dinosaur standing on the lying kite takes a tap on it; the kite under it does not (review of #110)',
    !!onTop.actor && onTop.item === 'kite' && topAfter.byAt === -1 && !topAfter.claimed, JSON.stringify({ onTop, topAfter }));
  // a tap on the lying kite sends a dinosaur off with it; the whistle calls it away mid-run: it lets go and the kite comes down
  const kz = await tp.evaluate(() => {
    game.items.kiteT = game.time + 1e6; window.__pays.length = 0; for (const a of game.actors) a.cool.play = 0; /* (the first run's cool-down: a dinosaur pays for play once a while) */
    const p = game.items.kites[0].pos.clone().setY(0.1).project(game.camera), x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
    // (nobody on it or just behind it: a dinosaur there takes the tap; they wait off to the side, and the nearest free one runs)
    const k = game.items.kites[0], b = game.world.bounds, side = -Math.sign(k.pos.x || 1);
    game.actors.forEach((a, i) => { if (a.removed || a.asleep || a.distTo(k.pos) > 3) return; a.stop(); a.pos.set(side * (0.75 - 0.12 * i) * b.rx, 0, (0.55 - 0.25 * i) * b.rz); a._place?.(); a.setState('idle'); a.idleFor = 0.5; });
    return [x, y];
  });
  const onKite = await tp.evaluate(([x, y]) => game.items.pick(game._ray(x, y))?.kind ?? null, kz);
  await tp.mouse.click(...kz);
  await tp.evaluate(() => { window.__k0 = game.time; });
  const up = await gameWait(tp, '(() => { const k = game.items.kites[0]; return (k.phase === "fly" && k.carrier && k.carrier.stateT > 1) || game.time > window.__k0 + 30; })()', 240000, 50)
    .then(() => tp.evaluate(() => { const k = game.items.kites[0]; window.__runner = k.carrier; return k.phase === 'fly' && !!k.carrier; }), () => false);
  await tp.evaluate(() => { game.callAll(); window.__k0 = game.time; });
  const let_ = await gameWait(tp, '(() => { const k = game.items.kites[0]; return k.phase === "lie" || game.time > window.__k0 + 10; })()', 120000, 50)
    .then(() => tp.evaluate(() => { const k = game.items.kites[0], a = window.__runner; return { phase: k.phase, carrier: !!k.carrier, runner: a?.state, toy: !!a?.toy, pays: window.__pays.filter((p) => p[1] === 'play').length, t: +(game.time - window.__k0).toFixed(1) }; }), () => null);
  await tp.evaluate(() => game.unwatch(window.__kti));
  check('…a tap on the lying kite sends a dinosaur off with it (paid); called away by the whistle it lets go, and the kite comes down (#107)',
    onKite === 'kite' && up && !!let_ && let_.phase === 'lie' && !let_.carrier && let_.runner !== 'kite' && !let_.toy && let_.pays === 1 && errs.length === 0, JSON.stringify({ onKite, up, let_, errs }));
  await ctx.close();
});

// the tug rope and tug of war (#107, #21): in a page of its own (tools/smoke-tug.mjs)
await section('tug', () => runTug({ browser, base, check, errors }));
// the last two toys (the big ball and its game of pass, the sandpit) and the toy-wish rule: in a page of its own (tools/smoke-toys2.mjs)
await section('toys2', () => runToys2({ browser, base, check, errors }));
// the seesaw (a pair rides it, or one alone with him as the other rider): in a page of its own (tools/smoke-seesaw.mjs)
await section('seesaw', () => runSeesaw({ browser, base, check, errors }));
// the big toys moved and put away like decorations (#127): in a page of its own (tools/smoke-toysaway.mjs)
await section('toysaway', () => runToysAway({ browser, base, check, errors }));
// touching (play test with parents, #130–#132): food let go beside a dinosaur, pats, a dinosaur that holds still
await section('touch', () => runTouch({ browser, base, check, errors }));

// the tent (#106): a baby crawls in, turns round and peeks its head out of the door, then hops out again; a tap on the tent
// while it peeks is a "boo!" (it comes out giggling at once). Never stuck inside, never one in a game or asleep
await section('tent', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  const errs = []; tp.on('pageerror', (e) => errs.push(e.message));
  await tp.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0', { waitUntil: 'load' });
  await gameWait(tp, 'window.game && game.started && game.actors.some((a) => a.stage === 0) && game.mode === "play"', 60000);
  const tent = await tp.evaluate(() => {
    game._checkMeter = () => {}; game.wishes.off = true; [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true));
    game.decor.load([]);
    const it = game.decor.add('tent'), baby = game.actors.find((a) => a.stage === 0), F = game.favourites;
    for (const a of game.actors) { a.data.ouch = null; if (a !== baby) a.frozen = true; }
    baby.stop(); baby.setState('idle');
    window.__baby = baby; window.__v0 = F.visits; window.__t0 = game.time; window.__in = 0;
    window.__ti = game.every(() => { if (baby.fav && baby.fav.t > 1.2 && baby.fav.t < 1.8) window.__in++; });
    return { ok: F._dropBy(baby, it), sp: baby.data.sp };
  });
  // the first visit plays to its end by itself
  const peeked = await gameWait(tp, '(window.__baby.fav && window.__baby.fav.t > 3) || game.time > window.__t0 + 40', 240000, 50).then(() => tp.evaluate(() => !!window.__baby.fav), () => false);
  const whole = await gameWait(tp, '(game.favourites.visits > window.__v0 && !window.__baby.fav) || game.time > window.__t0 + 60', 240000, 100)
    .then(() => tp.evaluate(() => ({ visits: game.favourites.visits - window.__v0, state: window.__baby.state, hidden: window.__in > 0, open: game.decor.list[0].obj.userData.open ?? 0 })), () => null);
  // again, and a tap on the tent while it peeks: out it comes, at once
  await tp.evaluate(() => { const b = window.__baby; b.stop(); b.setState('idle'); b.cool.dropBy = 0; window.__ok2 = game.favourites._dropBy(b, game.decor.list[0]); window.__t0 = game.time; });
  await gameWait(tp, '(window.__baby.fav && window.__baby.fav.t > 2.6) || game.time > window.__t0 + 40', 240000, 50);
  await tp.evaluate(() => { game.decor.poke(game.decor.list[0]); window.__t1 = game.time; });
  const boo = await gameWait(tp, '!window.__baby.fav || game.time > window.__t1 + 10', 120000, 50)
    .then(() => tp.evaluate(() => ({ ok2: window.__ok2, out: !window.__baby.fav, t: +(game.time - window.__t1).toFixed(1), state: window.__baby.state })), () => null);
  await tp.evaluate(() => game.unwatch(window.__ti));
  check('the tent (#106): a baby crawls in, peeks out of the door and hops out again; a tap on the tent while it peeks brings it out at once',
    tent.ok && peeked && !!whole && whole.visits === 1 && whole.state !== 'fav' && whole.hidden && whole.open === 0 && !!boo && boo.ok2 && boo.out && boo.t < 2 && errs.length === 0, JSON.stringify({ tent, peeked, whole, boo, errs }));
  await ctx.close();
});

// the recorded voice (#140): every line said above has its clip; clips play, stop and keep quiet as they should (tools/smoke-voice.mjs)
await section('voice', () => runVoice({ browser, base, check, said }));

section.report();
check('no page errors', errors.length === 0, errors.length ? '\n   ' + errors.join('\n   ') : '');
await finishRun('smoke');
await browser.close();
process.exit(failed ? 1 : 0);
