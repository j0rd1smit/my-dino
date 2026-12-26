// Smoke steps for the gift ladder's longer end (rungs 61–71, December 2026): five outfits (duck hat, superhero mask,
// balloon, umbrella hat, clown nose), two toys (the lawn sprinkler, the hula hoop) and four decorations (rocket, slide,
// crystals, cactus). Part of the full suite (tools/smoke.mjs calls giftsSteps as the section "gifts"), and it runs alone:
//   node tools/smoke-gifts.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "play-together" scenario: a grown-up T. rex, a kid Triceratops and a baby Stegosaurus,
// in its test slot). Every wait is on the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const GIFT_OUTFITS = { duckhat: 'hat', mask: 'eyes', balloon: 'neck', umbrellahat: 'hat', clownnose: 'eyes' };
export const GIFT_TOYS = ['sprinkler', 'hulahoop'];
export const GIFT_DECOR = ['rocket', 'slide', 'crystals', 'cactus'];

/** ctx: { browser, base, check }. */
export async function giftsSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); // (CPU=4: as on a slow machine)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 30000) => gameWait(tp, js, ms, 100);
  const wait = (js, ms = 30000) => until(js, ms).then(() => true, () => false);
  await tp.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games,favourites&nosw=1&still=0', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length && game.mode === "play"', 60000);
  // (a stage of its own: no gift box, no wishes, no ouches, nobody plays by itself)
  await state(`(() => {
    const G = game, I = G.items;
    G._checkMeter = () => {}; G.save.settings.ouch = false; G.wishes.off = true; [...G.wishes.list].forEach((w) => G.wishes._end(w, false, true));
    G.save.unlocked.push(...${JSON.stringify([...Object.keys(GIFT_OUTFITS), ...GIFT_TOYS, ...GIFT_DECOR])});
    G.decor.load([]); G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
    window.__g = {
      quiet() { I.clear(); I.drumT = I.kiteT = I.bigT = I.sandT = I.hoopT = 1e9; G.freeStarT = 0; G.idle = 0;
        for (const a of G.actors) { a.frozen = false; a.data.ouch = null; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.play = 0; a.cool.fav = 1e9; a.cool.tramp = 1e9; }
        return 1; },
      by(sp) { return G.actors.find((a) => a.data.sp === sp); },
      at(fx, fz) { const B = G.world.bounds; return new G.camera.position.constructor(fx * B.rx, 0, fz * B.rz); },
      // the others stand still at the back corners (frozen: not free for anything)
      only(...sp) { const B = G.world.bounds; let k = 0; for (const a of G.actors) { a.frozen = !sp.includes(a.data.sp); if (a.frozen) { a.stop(); a.setState('idle'); a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } } return 1; },
      // a tap through the game's own touch at a world point (Game._down picks what is there)
      tap(p) { const c = p.clone().project(G.camera), x = (c.x * 0.5 + 0.5) * innerWidth, y = (-c.y * 0.5 + 0.5) * innerHeight;
        const ev = (t) => G.canvas.dispatchEvent(new PointerEvent(t, { pointerId: 81, clientX: x, clientY: y, bubbles: true, isPrimary: true, pointerType: 'touch' }));
        const it = I.pick(G._ray(x, y)); ev('pointerdown'); ev('pointerup'); return it?.kind ?? null; },
    };
    return 1;
  })()`);

  // every new outfit on every species at every stage (baby, kid, grown-up), and on the dinosaurs here; its picture is not empty
  const fit = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit, OUTFITS } = await import('./src/dino/outfits.js');
    const O = ${JSON.stringify(GIFT_OUTFITS)}, bad = [], V = game.camera.position.constructor;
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
          if (id === 'balloon' && !m.floaters.length) throw new Error('no balloon that floats');
          if (id === 'umbrellahat' && !m.spinners?.length && !m.swingers.length) throw new Error('nothing that turns');
          n++;
        } catch (e) { bad.push(sp + st + '/' + id + ': ' + e.message); }
      }
      m.dispose();
    }
    for (const a of game.actors) { const before = { ...a.data.outfit }; for (const [id, slot] of Object.entries(O)) { try { a.data.outfit = { ...before, [slot]: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { bad.push('here ' + a.data.sp + '/' + id + ': ' + e.message); } } a.data.outfit = before; applyOutfit(a.model, before); }
    const blank = Object.keys(O).filter((id) => { const c = game.icons.outfit(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    return { n, species: SPECIES_IDS.length, bad, owned: Object.keys(O).every((id) => game.outfitsOwned.includes(id)), blank };
  })()`);
  check('longer ladder: five new outfits on every species at every stage (baby, kid, grown-up) and on the dinosaurs here, each with a picture', fit.n === 5 * fit.species * 3 && fit.species >= 10 && !fit.bad.length && fit.owned && !fit.blank.length && !errs.length, JSON.stringify({ ...fit, page: errs }));

  // the balloon floats up on its string whichever way the head points (it is turned to the world's up every frame)
  const up = await state(`(async () => {
    const { applyOutfit } = await import('./src/dino/outfits.js');
    const a = __g.by('trex'), before = { ...a.data.outfit }, V = game.camera.position.constructor;
    a.data.outfit = { ...before, neck: 'balloon' }; applyOutfit(a.model, a.data.outfit);
    const ups = [];
    for (const pitch of [0, 0.6, -0.5]) { a.model.B.head.rotation.x = pitch; a.model.update(1 / 30); a.model.group.updateMatrixWorld(true); const f = a.model.floaters[0], q = f.getWorldQuaternion(new f.quaternion.constructor()); ups.push(+new V(0, 1, 0).applyQuaternion(q).y.toFixed(2)); }
    a.data.outfit = before; applyOutfit(a.model, before);
    return ups;
  })()`);
  check('…the balloon floats straight up on its string, also when the head looks up or down', up.every((y) => y > 0.9), JSON.stringify(up));

  // the toys have their pictures in the toy pocket
  const pics = await state(`${JSON.stringify(GIFT_TOYS)}.filter((id) => { const c = game.icons.item(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; })`);
  const owned = await state(`${JSON.stringify(GIFT_TOYS)}.every((id) => game.toysOwned.includes(id))`);
  check('…the lawn sprinkler and the hula hoop are in the toy pocket, each with a picture', !pics.length && owned, JSON.stringify({ blank: pics, owned }));

  // the sprinkler: out of the pocket it drops in and sprays; the dinosaurs near it run through the water, giggle, and it pays
  // one star (the free-play clock); a tap later sprays again and they come again (no second star within 30 s)
  await state('(__g.quiet(), window.__st = game.save.stars, game.useItem("sprinkler", null, null), window.__s = game.items.sprinklers[0], 1)');
  const ran = await wait('game.items.sprinkled >= 2', 30000);
  const sp1 = await state('({ on: __s.sprayT > 0, sprays: __s.sprays, runs: game.items.sprinkleRuns, wet: game.items.sprinkled, stars: game.save.stars - __st, out: game.items.isOut("sprinkler") })');
  check('the sprinkler drops in and sprays round; the dinosaurs near it run through the water (and he gets a star)', ran && sp1.sprays === 1 && sp1.runs >= 2 && sp1.stars === 1 && sp1.out, JSON.stringify(sp1));
  await wait('game.actors.every((a) => a.state !== "sprinkle") && __s.sprayT <= 0', 30000);
  await state('(window.__w0 = game.items.sprinkled, window.__st = game.save.stars, 1)');
  const hit = await state('__g.tap(__s.pos.clone().setY(0.3))');
  const again = await wait('game.items.sprinkled > window.__w0', 20000);
  const sp2 = await state('({ hit: ' + JSON.stringify(hit) + ', sprays: __s.sprays, stars: game.save.stars - __st })');
  check('…a tap on it: it sprays again and they come running through again (no second star so soon)', hit === 'sprinkler' && again && sp2.sprays === 2 && sp2.stars === 0, JSON.stringify(sp2));
  // a wish for it: bringing it pays the wish
  await wait('game.actors.every((a) => a.state !== "sprinkle")', 30000);
  const wish = await state(`(() => { __g.quiet(); const a = __g.by('triceratops'); game.wishes.off = false; window.__ww = game.wishes.start(a, 'play', 'sprinkler'); game.wishes.off = true; window.__st = game.save.stars; game.useItem('sprinkler'); return !!window.__ww; })()`);
  const paid = await wait('!game.wishes.of(__g.by("triceratops"))', 30000);
  const wst = await state('game.save.stars - __st');
  check('…a dinosaur that wished for the sprinkler runs through it when he brings it, and the wish pays', wish && paid && wst >= 1, JSON.stringify({ wish, paid, stars: wst }));

  // the hula hoop: it drops onto the grass and the nearest free one comes and spins it (one star); it drops round its feet
  await wait('game.actors.every((a) => a.state !== "sprinkle")', 30000);
  await state('(__g.quiet(), window.__st = game.save.stars, game.useItem("hulahoop", null, null), window.__h = game.items.hoops[0], 1)');
  const spun = await wait('__h.phase === "worn" && __h.user?.state === "hoop"', 30000);
  const hp1 = await state('({ who: __h.user?.data.sp, stars: game.save.stars - __st, k: +__h.pose.k.toFixed(2) })');
  await advance(tp, 1);
  const high = await state('+(__h.pose.p.y).toFixed(2)');
  const dropped = await wait('__h.phase === "lie" && game.actors.every((a) => a.state !== "hoop")', 20000);
  check('the hula hoop drops onto the grass, somebody steps in and spins it round its middle (a star), and it drops round its feet', spun && hp1.stars === 1 && high > 0.25 && dropped, JSON.stringify({ spun, ...hp1, high, dropped }));
  // a tap with nobody free: it spins on the grass by itself and falls flat; with somebody free, a tap calls it (no star so soon)
  await state('(__g.only(), window.__solo = game.items.hoopSolos ?? 0, 1)');
  const tapH = await state('__g.tap(__h.pos.clone().setY(0.1))');
  const solo = await wait('(game.items.hoopSolos ?? 0) > window.__solo && __h.phase === "solo"', 5000);
  const flat = await wait('__h.phase === "lie"', 15000);
  await state('(__g.only("triceratops"), window.__st = game.save.stars, window.__sp = game.items.hoopSpins, game.freeStarT = 10, 1)');
  const tapH2 = await state('__g.tap(__h.pos.clone().setY(0.1))');
  const came = await wait('game.items.hoopSpins > window.__sp && __h.user === __g.by("triceratops")', 20000);
  check('…a tap with nobody free spins it on the grass by itself; with somebody free a tap calls that one to spin it', tapH === 'hulahoop' && solo && flat && tapH2 === 'hulahoop' && came, JSON.stringify({ tapH, solo, flat, tapH2, came }));
  await state('__g.only("trex", "triceratops", "stegosaurus")');

  // the toy cap counts them, and at night they are tidied away
  await wait('__h.phase === "lie"', 20000);
  await state('(game.useItem("sprinkler"), 1)');
  await wait('game.items.sprinklers[0]?.landed', 10000);
  const capped = await state('({ out: game.items.toysOut().map((t) => t.type) })');
  // carried like the drum (it lands there quietly: no spray, nothing paid), tidied into the toy box like the kite
  const moved = await state(`(() => { const I = game.items, s = I.sprinklers[0], h = I.hoops[0], st = game.save.stars, r = {};
    r.grab = I.grabToy(s); I.carryToy(s, s.pos.clone().setX(s.pos.x * 0.5)); r.moved = I.releaseToy(s); r.grabH = I.grabToy(h); I.carryToy(h, h.pos, true); I.releaseToy(h); r.away = h.gone && !I.isOut('hulahoop'); window.__mv = { s, st }; return r; })()`);
  const landed = await wait('__mv.s.landed', 10000);
  const quiet = await state('({ spray: __mv.s.sprayT, stars: game.save.stars - __mv.st })');
  check('…the sprinkler is carried like the drum and lands quietly (no spray, no star); the hoop is tidied into the toy box', moved.grab && moved.moved && moved.grabH && moved.away && landed && quiet.spray <= 0 && quiet.stars === 0, JSON.stringify({ ...moved, landed, ...quiet }));
  await state('(game.setNight(true), 1)');
  await wait('game.night', 20000);
  const night = await state('({ s: game.items.sprinklers.length, h: game.items.hoops.length, busy: game.actors.filter((a) => ["sprinkle", "tohoop", "hoop"].includes(a.state)).length })');
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.mode === "play"', 30000);
  check('…both count as toys out in the park, and the night tidies them away', capped.out.includes('sprinkler') && capped.out.includes('hulahoop') && !night.s && !night.h && !night.busy, JSON.stringify({ ...capped, night }));

  // the four decorations: out from the places pocket, each with a picture; each tap answers, and no tap pays a star
  const placed = await state(`(() => {
    __g.quiet();
    const B = game.world.bounds, D = ${JSON.stringify(GIFT_DECOR)}, spots = { rocket: [-0.45, -0.5], slide: [0.4, -0.5], crystals: [-0.6, 0.3], cactus: [0.6, 0.3] }, bad = [];
    for (const id of D) { try { const [u, v] = spots[id], p = new game.camera.position.constructor(u * B.rx, 0, v * B.rz).project(game.camera); game.usePlace(id, (p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight); } catch (e) { bad.push(id + ': ' + e.message); } }
    const blank = D.filter((id) => { const c = game.icons.decor(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    window.__d = Object.fromEntries(D.map((id) => [id, game.decor.list.find((o) => o.id === id)]));
    return { bad, out: D.filter((id) => game.decor.has(id)), owned: D.every((id) => game.decorOwned.includes(id)), saved: D.every((id) => game.here.decor.some((d) => d.id === id)), blank };
  })()`);
  check('…four new decorations go out from the places pocket, are saved, each with a picture', !placed.bad.length && placed.out.length === 4 && placed.owned && placed.saved && !placed.blank.length, JSON.stringify(placed));
  const poke = (id) => state(`(() => { const it = __d.${id}, p = it.pos.clone().setY(it.obj.userData.pickY ?? 0.5).project(game.camera), x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
    const hit = game.decor.pick(game._ray(x, y)) === it, st = game.save.stars; game.decor.poke(it); window.__paid = (window.__paid ?? 0) + game.save.stars - st; return hit; })()`);
  const u = (js) => state(`(() => { const R = __d.rocket.obj.userData, C = __d.crystals.obj.userData, K = __d.cactus.obj.userData, S = __d.slide.obj.userData; return ${js}; })()`);
  const d0 = await u('({ l: R.launches, c: C.chimes, b: K.blooms })');
  const hits = [await poke('rocket'), await poke('crystals'), await poke('cactus')];
  await advance(tp, 0.6);
  const mid = await u('({ h: +R.height().toFixed(2), g: +C.glow().toFixed(2) })');
  await advance(tp, 4);
  const d1 = await u('({ l: R.launches, c: C.chimes, b: K.blooms, h: +R.height().toFixed(2) })'), paid0 = await state('window.__paid ?? 0');
  check('…a tap launches the rocket (up, and down on its parachute), chimes and lights the crystals, opens the cactus flower; no star',
    hits.every(Boolean) && d1.l === d0.l + 1 && d1.c === d0.c + 1 && d1.b === d0.b + 1 && mid.h > 0.8 && d1.h < 0.05 && mid.g > 0.3 && paid0 === 0, JSON.stringify({ hits, d0, mid, d1, paid: paid0 }));
  // the slide: a tap calls a small free one (the kid or the baby), who climbs up and slides down; no grown-up free and no
  // small one: the ball rolls down by itself
  await state('(__g.quiet(), __g.only("triceratops", "stegosaurus"), window.__r0 = game.favourites.rides ?? 0, 1)');
  const hitS = await poke('slide');
  const rode = await wait('(game.favourites.rides ?? 0) > window.__r0', 30000);
  await wait('game.actors.every((a) => a.state !== "fav")', 20000);
  await state('(__g.only(), window.__ro = __d.slide.obj.userData.rolls, 1)');
  await poke('slide');
  const rolled = await wait('__d.slide.obj.userData.rolls > window.__ro', 10000);
  const slidePaid = await state('window.__paid ?? 0');
  check('…a tap on the slide: a small one climbs up and slides down; with nobody free the ball rolls down it; no star', hitS && rode && rolled && slidePaid === 0, JSON.stringify({ hitS, rode, rolled, paid: slidePaid }));

  // at night the crystals glow softly; no error anywhere
  await state('(game.setNight(true), 1)');
  await wait('game.night && game.world.night > 0.95', 30000);
  await advance(tp, 1);
  const glow = await u('+C.glow().toFixed(2)');
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.mode === "play"', 30000);
  check('…at night the crystals glow softly; no page errors', glow > 0.15 && !errs.length, JSON.stringify({ glow, page: errs }));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-gifts.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await giftsSteps({ browser, base, check });
  console.log(`gifts: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
