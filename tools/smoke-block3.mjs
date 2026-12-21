// Smoke steps for the gift ladder's third block (#106): six outfits (beanie, snorkel, fire helmet, sombrero, swim ring,
// unicorn horn) and four decorations (sunflowers, fountain, toy train, little volcano). Part of the full suite (tools/smoke.mjs
// calls block3Steps after the test scenarios), and it runs alone too:
//   node tools/smoke-block3.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "everything" scenario, in its test slot). Every wait is on the game's own clock
// (game.time), never on the wall clock; the outfit checks drive the models by hand, in one go.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const BLOCK3_OUTFITS = { beanie: 'hat', snorkel: 'eyes', firehelmet: 'hat', sombrero: 'hat', swimring: 'neck', unicorn: 'hat' };
export const BLOCK3_DECOR = ['sunflowers', 'fountain', 'train', 'minivolcano'];

/** ctx: { browser, base, check }. */
export async function block3Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); // (CPU=4: as on a slow machine)
  // (as in the full suite: no games of their own, no shower of its own)
  await tp.addInitScript(() => { const i = setInterval(() => { const G = window.game; if (!G?.together || G.__b3Off) return; G.__b3Off = true; G.together.off = true; const W = G.weather, s = W.start.bind(W); W.start = (why) => (why === 'test' ? s(why) : false); clearInterval(i); }, 20); });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const wait = (js, ms = 60000) => until(js, ms).then(() => true, () => false);
  const gameSeconds = async (sec) => { await state('(window.__b3T = game.time, 1)'); await until(`game.time > window.__b3T + ${sec}`, 90000); };
  await tp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length && game.mode === "play"');
  // (a stage of its own: no gift box, no wishes, no ouches; the dinosaurs of the scene stand where the steps put them)
  await state(`(game._checkMeter = () => {}, game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)),
    game.save.unlocked.push(...${JSON.stringify([...Object.keys(BLOCK3_OUTFITS), ...BLOCK3_DECOR])}), game.decor.load([]), 1)`);

  // every new outfit on every species at every stage (baby, kid, grown-up), and on the dinosaurs here; its picture is not empty
  const fit = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit, OUTFITS } = await import('./src/dino/outfits.js');
    const O = ${JSON.stringify(BLOCK3_OUTFITS)}, bad = [], V = game.camera.position.constructor;
    let n = 0;
    for (const sp of SPECIES_IDS) for (const st of [0, 1, 2]) {
      const m = new DinoModel(sp, { seed: 5 }, st);
      for (const [id, slot] of Object.entries(O)) {
        try {
          if (OUTFITS[id]?.slot !== slot) throw new Error('not in the catalogue as ' + slot);
          applyOutfit(m, { hat: null, eyes: null, neck: null, [slot]: id });
          for (let i = 0; i < 3; i++) m.update(1 / 30);
          m.group.updateMatrixWorld(true);
          let ok = m.attachments.length > 0;
          for (const a of m.attachments) a.traverse((c) => { if (c.isMesh) { const p = c.getWorldPosition(new V()); if (!Number.isFinite(p.x + p.y + p.z)) ok = false; } });
          if (!ok) throw new Error('nothing on it, or not a number');
          if (id === 'snorkel' && !m.blower) throw new Error('no snorkel top');
          if ((id === 'beanie' || id === 'sombrero') && !m.swingers.length) throw new Error('nothing that bobs');
          n++;
        } catch (e) { bad.push(sp + st + '/' + id + ': ' + e.message); }
      }
      m.dispose();
    }
    for (const a of game.actors) { const before = { ...a.data.outfit }; for (const [id, slot] of Object.entries(O)) { try { a.data.outfit = { ...before, [slot]: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { bad.push('here ' + a.data.sp + '/' + id + ': ' + e.message); } } a.data.outfit = before; applyOutfit(a.model, before); }
    const blank = Object.keys(O).filter((id) => { const c = game.icons.outfit(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    return { n, species: SPECIES_IDS.length, bad, owned: Object.keys(O).every((id) => game.outfitsOwned.includes(id)), blank };
  })()`);
  check('third block (#106): six new outfits on every species at every stage (baby, kid, grown-up) and on the dinosaurs here, each with a picture', fit.n === 6 * fit.species * 3 && fit.species >= 10 && !fit.bad.length && fit.owned && !fit.blank.length && !errs.length, JSON.stringify({ ...fit, page: errs }));

  // the snorkel: now and then it blows bubbles out of the top of its tube (one dinosaur, driven by hand, in one go)
  const blub = await state(`(async () => {
    const { applyOutfit } = await import('./src/dino/outfits.js');
    const a = game.actors.find((x) => !x.asleep && !x.frozen), before = { ...a.data.outfit }, fx = game.fx;
    a.data.outfit = { hat: null, eyes: 'snorkel', neck: null }; applyOutfit(a.model, a.data.outfit);
    const burst = fx.burst, seen = [];
    fx.burst = function (kind, pos, n, o) { if (kind === 'bubble') seen.push(pos.y); return burst.call(this, kind, pos, n, o); };
    a.stop(); a.setState('idle'); a.idleFor = 30; a.play('blub', true);
    for (let i = 0; i < 80; i++) a.update(1 / 30);
    fx.burst = burst;
    const top = a.model.blower.getWorldPosition(a.pos.clone()).y, head = a.model.B.head.getWorldPosition(a.pos.clone()).y;
    a.data.outfit = before; applyOutfit(a.model, before);
    return { sp: a.data.sp, bubbles: seen.length, above: seen.length > 0 && Math.min(...seen) > head, top: +top.toFixed(2), head: +head.toFixed(2) };
  })()`);
  check('…the snorkel blows bubbles out of the top of its tube, above the head', blub.bubbles >= 3 && blub.above, JSON.stringify(blub));

  // the four decorations: put out from the pocket (each where a finger would drop it), each with a picture; nothing paid for a tap
  const placed = await state(`(() => {
    const B = game.world.bounds, D = ${JSON.stringify(BLOCK3_DECOR)}, spots = { sunflowers: [-0.45, -0.55], fountain: [0.45, -0.55], train: [-0.55, 0.3], minivolcano: [0.55, 0.3] }, bad = [];
    for (const id of D) { try { const [u, v] = spots[id], p = new game.camera.position.constructor(u * B.rx, 0, v * B.rz).project(game.camera); game.usePlace(id, (p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight); } catch (e) { bad.push(id + ': ' + e.message); } }
    const blank = D.filter((id) => { const c = game.icons.decor(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    // the dinosaurs stand still far from them (the steps move them about)
    game.actors.forEach((a, i) => { a.stop(); a.pos.set((i % 2 ? 0.25 : -0.25) * B.rx, 0, (0.1 + 0.12 * i) * B.rz); a.setState('idle'); a.idleFor = 1e4; });
    window.__b3 = { D: Object.fromEntries(D.map((id) => [id, game.decor.list.find((o) => o.id === id)])) };
    return { bad, out: D.filter((id) => game.decor.has(id)), owned: D.every((id) => game.decorOwned.includes(id)), saved: D.every((id) => game.here.decor.some((d) => d.id === id)), blank };
  })()`);
  check('…four new decorations go out from the places pocket, are saved, each with a picture', !placed.bad.length && placed.out.length === 4 && placed.owned && placed.saved && !placed.blank.length, JSON.stringify(placed));

  // the sunflowers turn their heads to watch a dinosaur on one side, then on the other (game time)
  const lookAt = (side) => state(`(() => {
    const it = window.__b3.D.sunflowers, a = game.actors.find((x) => !x.asleep) ?? game.actors[0], o = it.obj;
    const s = new game.camera.position.constructor(${side} * 1.8, 0, 0.6).applyAxisAngle(new game.camera.up.constructor(0, 1, 0), o.rotation.y);
    for (const x of game.actors) if (x !== a) { x.pos.x = Math.sign(x.pos.x || 1) * game.world.bounds.rx * 0.12; x.pos.z = -game.world.bounds.rz * 0.1; } // (the others in the middle, away from them all)
    a.stop(); a.pos.set(it.pos.x + s.x, 0, it.pos.z + s.z); a.setState('idle'); a.idleFor = 1e4; window.__b3.watcher = a; return a.data.sp;
  })()`);
  const yaws = () => state('window.__b3.D.sunflowers.obj.userData.heads.map((h) => +h.y.toFixed(2))');
  await lookAt(1); await gameSeconds(4); const right = await yaws();
  await lookAt(-1); await gameSeconds(4); const left = await yaws();
  check('…the sunflowers turn their heads to watch a dinosaur going by, one side and then the other', right.every((y) => y > 0.3) && left.every((y) => y < -0.3), JSON.stringify({ right, left }));

  // the train goes round; a dinosaur coming by gets a toot (now and then); a tap: a toot and a quick lap; it never pays a star
  const tr = (js) => state(`(() => { const o = window.__b3.D.train.obj; return ${js}; })()`);
  const lap0 = await tr('o.userData.laps()');
  await gameSeconds(2);
  const lap1 = await tr('o.userData.laps()');
  await state('(() => { const it = window.__b3.D.train, a = window.__b3.watcher; a.pos.set(it.pos.x + 1.4, 0, it.pos.z + 0.4); window.__b3.toots = it.obj.userData.toots; return 1; })()');
  const tooted = await wait('game.time > window.__b3T + 30 || window.__b3.D.train.obj.userData.toots > window.__b3.toots', 90000).then(() => tr('o.userData.toots > window.__b3.toots'));
  await state('(() => { const a = window.__b3.watcher; a.pos.set(0, 0, 0); return 1; })()'); // (away again)
  // (a tap through the game's own touch: the ray from the screen point of the decoration picks it)
  const tap = async (id) => state(`(() => { const it = window.__b3.D.${id}, p = it.pos.clone().setY(it.obj.userData.pickY ?? 0.5).project(game.camera), x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
    const hit = game.decor.pick(game._ray(x, y)) === it, st = game.save.stars; game.decor.poke(it); window.__b3.paid = (window.__b3.paid ?? 0) + game.save.stars - st; return hit; })()`);
  const t0 = await tr('o.userData.toots'), lapT0 = await tr('o.userData.laps()');
  const hitTrain = await tap('train');
  await gameSeconds(2);
  const t1 = await tr('o.userData.toots'), lapT1 = await tr('o.userData.laps()');
  check('…the toy train goes round, toots at a dinosaur coming by, and a tap is a toot and a quicker lap', lap1 > lap0 && tooted && hitTrain && t1 === t0 + 1 && (lapT1 - lapT0) > (lap1 - lap0), JSON.stringify({ lap0, lap1, tooted, hitTrain, t0, t1, quick: +(lapT1 - lapT0).toFixed(3), slow: +(lap1 - lap0).toFixed(3) }));

  // the fountain spouts high when tapped and settles; the little volcano puffs by itself, and more when tapped
  const p0 = await state('window.__b3.D.minivolcano.obj.userData.puffs'), calm = await state('window.__b3.D.fountain.obj.userData.spout()');
  const hitF = await tap('fountain');
  await gameSeconds(0.3); // (a moment: the spout goes up at once and comes down over 2½ s)
  const high = await state('window.__b3.D.fountain.obj.userData.spout()');
  const hitV = await tap('minivolcano');
  await gameSeconds(0.3);
  const p1 = await state('window.__b3.D.minivolcano.obj.userData.puffs');
  const byItself = await wait('(window.__b3.p1 ??= window.__b3.D.minivolcano.obj.userData.puffs, game.time > window.__b3T + 25 || window.__b3.D.minivolcano.obj.userData.puffs > window.__b3.p1)', 90000)
    .then(() => state('window.__b3.D.minivolcano.obj.userData.puffs > window.__b3.p1'));
  const low = await state('window.__b3.D.fountain.obj.userData.spout()');
  const hitS = await tap('sunflowers');
  const stars = await state('(window.__b3.paid ?? 0) === 0');
  check('…the fountain spouts high when tapped and settles again; the little volcano puffs by itself and when tapped; no tap pays a star',
    hitF && hitV && hitS && calm === 0 && high > 0.4 && low < high && p1 >= p0 + 1 && byItself && stars, JSON.stringify({ hitF, hitV, hitS, calm, high: +high.toFixed(2), low: +low.toFixed(2), p0, p1, byItself, stars }));

  // on a phone held sideways, a decoration that picks its own spot stands where he sees it: not under the windows down
  // the left, the rail down the right or the buttons top right (UX review); one he drags stays where he lets go
  await tp.setViewportSize({ width: 844, height: 390 });
  await wait('game.world.view.width === 844 && game.world.view.height === 390', 20000);
  await gameSeconds(0.5);
  const seen = await state(`(() => {
    const G = game, D = G.decor, B = G.world.bounds, cam = G.world.overviewCam, c = G.hud.screenCover(), V = cam.position.constructor, W = G.world.view;
    const px = (x, y, z) => { const p = new V(x, y, z).project(cam); return [Math.round((p.x * 0.5 + 0.5) * W.width), Math.round((-p.y * 0.5 + 0.5) * W.height)]; };
    const ids = ['windmill', 'snowman', 'tent', 'hedge', 'perch', 'lanterns'], added = [], bad = [];
    for (const id of ids) {
      const it = D.add(id); added.push(it);
      const h = it.size?.h ?? 1, a = px(it.pos.x, 0, it.pos.z), t = px(it.pos.x, h, it.pos.z);
      for (const [x, y] of [a, t]) if (x < c.left || x > c.right || (x > c.topX && y < c.topY)) bad.push([id, x, y]);
    }
    // dragged under the windows on the left: it stays there
    const it = added[1], g = new V(-B.rx * 1.2, 0, -0.2 * B.rz);
    D.grab(it); D.carry(it, g); D.release(it);
    const stays = Math.abs(it.pos.x - g.x) < 0.05 && Math.abs(it.pos.z - g.z) < 0.05;
    for (const o of added) D.remove(o);
    return { cover: { l: Math.round(c.left), r: Math.round(c.right), tx: Math.round(c.topX), ty: Math.round(c.topY) }, bad, stays, n: D.list.length };
  })()`);
  await tp.setViewportSize({ width: 1180, height: 820 });
  await wait('game.world.view.width === 1180', 20000);
  check('…on a phone a new decoration stands where he sees it, not under the buttons at the edges; one he drags stays put', !seen.bad.length && seen.stays && seen.n === 4, JSON.stringify(seen));

  // at night the sunflowers hang their heads asleep and the train rests; no error anywhere
  await state('(game.setNight(true), 1)');
  await wait('game.night && game.world.night > 0.95', 60000);
  await gameSeconds(3);
  const n0 = await tr('o.userData.laps()');
  await gameSeconds(2);
  const night = await state(`({ heads: window.__b3.D.sunflowers.obj.userData.heads.map((h) => +h.p.toFixed(2)), still: +(window.__b3.D.train.obj.userData.laps() - ${n0}).toFixed(4) })`);
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.mode === "play"', 60000);
  check('…at night the sunflowers hang their heads asleep and the train rests; no page errors', night.heads.every((p) => p > 0.6) && night.still < 0.01 && !errs.length, JSON.stringify({ ...night, page: errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-block3.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await block3Steps({ browser, base, check });
  console.log(`block 3: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
