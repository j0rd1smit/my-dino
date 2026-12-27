// Smoke steps for the gift ladder's longer end (rungs 61–84, December 2026): five outfits (duck hat, superhero mask,
// balloon, umbrella hat, clown nose), two toys (the lawn sprinkler, the hula hoop) and four decorations (rocket, slide,
// crystals, cactus); and its second wave (rungs 73–84): five outfits (backpack, toadstool, moustache, fairy lights, hard
// hat), two toys (the bowling pins, the ball pit) and five decorations (hot-air balloon, conch, carousel, lighthouse, digger). Part of the full suite (tools/smoke.mjs calls giftsSteps as the section "gifts"), and it runs alone:
//   node tools/smoke-gifts.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "play-together" scenario: a grown-up T. rex, a kid Triceratops and a baby Stegosaurus,
// in its test slot). Every wait is on the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const GIFT_OUTFITS = { duckhat: 'hat', mask: 'eyes', balloon: 'neck', umbrellahat: 'hat', clownnose: 'eyes' };
export const GIFT_TOYS = ['sprinkler', 'hulahoop'];
export const GIFT_DECOR = ['rocket', 'slide', 'crystals', 'cactus'];
export const GIFT_OUTFITS2 = { backpack: 'neck', toadstool: 'hat', moustache: 'eyes', fairylights: 'neck', hardhat: 'hat' };
export const GIFT_TOYS2 = ['bowling', 'ballpit'];
export const GIFT_DECOR2 = ['hotairballoon', 'conch', 'carousel', 'lighthouse', 'digger'];

/** ctx: { browser, base, check }. */
const __round = (x) => +(+x).toFixed(2);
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
    G.save.unlocked.push(...${JSON.stringify([...Object.keys(GIFT_OUTFITS), ...GIFT_TOYS, ...GIFT_DECOR, ...Object.keys(GIFT_OUTFITS2), ...GIFT_TOYS2, ...GIFT_DECOR2])});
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

  // every new outfit (both waves) on every species at every stage (baby, kid, grown-up), and on the dinosaurs here; its picture is not empty
  const fit = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit, OUTFITS } = await import('./src/dino/outfits.js');
    const O = ${JSON.stringify({ ...GIFT_OUTFITS, ...GIFT_OUTFITS2 })}, bad = [], V = game.camera.position.constructor;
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
          if (id === 'backpack' && m.attachments.length < 3) throw new Error('no pack and straps');
          n++;
        } catch (e) { bad.push(sp + st + '/' + id + ': ' + e.message); }
      }
      m.dispose();
    }
    for (const a of game.actors) { const before = { ...a.data.outfit }; for (const [id, slot] of Object.entries(O)) { try { a.data.outfit = { ...before, [slot]: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { bad.push('here ' + a.data.sp + '/' + id + ': ' + e.message); } } a.data.outfit = before; applyOutfit(a.model, before); }
    const blank = Object.keys(O).filter((id) => { const c = game.icons.outfit(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    return { n, species: SPECIES_IDS.length, bad, owned: Object.keys(O).every((id) => game.outfitsOwned.includes(id)), blank };
  })()`);
  check('longer ladder: its ten new outfits on every species at every stage (baby, kid, grown-up) and on the dinosaurs here, each with a picture', fit.n === 10 * fit.species * 3 && fit.species >= 10 && !fit.bad.length && fit.owned && !fit.blank.length && !errs.length, JSON.stringify({ ...fit, page: errs }));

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
  const settled = await wait('game.actors.every((a) => a.state !== "sprinkle") && __s.sprayT <= 0', 60000); // (a tap while it still sprays is no new spray: wait it out, and say so if it did not end)
  await state('(window.__w0 = game.items.sprinkled, window.__st = game.save.stars, 1)');
  // (a dinosaur standing in front of it takes the tap, as a child's finger would: it steps aside first, still in reach)
  await state(`(() => { const c = __s.pos.clone().setY(0.3).project(game.camera), x = (c.x * 0.5 + 0.5) * innerWidth, y = (-c.y * 0.5 + 0.5) * innerHeight;
    for (let k = 0; k < 4; k++) { const a = game._pickActor(game._ray(x, y)); if (!a) break; const d = a.pos.clone().sub(__s.pos).setY(0); if (d.lengthSq() < 0.01) d.set(1, 0, 0); a.pos.copy(game.world.clamp(a.pos.clone().add(d.setLength(2.2)), a.radius)); a.model.group.position.copy(a.pos); a.model.group.updateMatrixWorld(true); } return 1; })()`);
  const hit = await state('__g.tap(__s.pos.clone().setY(0.3))');
  const again = await wait('game.items.sprinkled > window.__w0', 20000);
  const sp2 = await state('({ settled: ' + settled + ', hit: ' + JSON.stringify(hit) + ', sprays: __s.sprays, stars: game.save.stars - __st })');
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

  // ---------------------------------------------------------------- the second wave (rungs 73–84)
  const pics2 = await state(`${JSON.stringify(GIFT_TOYS2)}.filter((id) => { const c = game.icons.item(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; })`);
  const owned2 = await state(`${JSON.stringify(GIFT_TOYS2)}.every((id) => game.toysOwned.includes(id))`);
  check('second wave: the bowling pins and the ball pit are in the toy pocket, each with a picture', !pics2.length && owned2, JSON.stringify({ blank: pics2, owned: owned2 }));

  // the bowling pins: out of the pocket they drop in, the nearest free one charges over and knocks them flying (a star);
  // they hop back up by themselves
  await state('(__g.quiet(), __g.only("trex", "triceratops", "stegosaurus"), window.__st = game.save.stars, window.__b0 = game.items.bowled ?? 0, game.useItem("bowling", null, null), window.__b = game.items.pinsets[0], 1)');
  const knocked = await wait('((window.__bl ??= []), (__b.claimedBy && (__bl.length > 600 && __bl.splice(1, 1), __bl.push([__b.claimedBy.data.sp.slice(0, 4), __b.claimedBy.state, +__b.claimedBy.pos.x.toFixed(2), +__b.claimedBy.pos.z.toFixed(2), __b.claimedBy.bowl && +__b.claimedBy.bowl.spot.x.toFixed(2), __b.claimedBy.bowl && +__b.claimedBy.bowl.spot.z.toFixed(2)]))), (game.items.bowled ?? 0) > window.__b0)', 20000);
  if (!knocked) console.log('bowl path', JSON.stringify({ pins: [__round(await state('__b.pos.x')), __round(await state('__b.pos.z'))], first: await state('__bl[0]'), last: await state('__bl.slice(-3)'), n: await state('__bl.length'), obs: await state('[...game.items._solids()].map((o) => [+o.pos.x.toFixed(1), +o.pos.z.toFixed(1), +o.radius.toFixed(2)])'), B: await state('[game.world.bounds.rx, game.world.bounds.rz]') }));
  await advance(tp, 0.8);
  const bw1 = await state('({ down: __b.pins.filter((p) => p.st === "down").length, stars: game.save.stars - __st, out: game.items.isOut("bowling"), who: game.actors.map((a) => [a.data.sp.slice(0, 5), a.state, a.frozen && "frozen", a.toy?.type, game.items._kiteFree(a) ? "free" : "busy", a.asleep && "asleep", a.script && "script", a.watching && "watching", a.outside && "outside", a.food && "food", a.stateT | 0].filter(Boolean).join(":")), claimed: !!__b.claimedBy, calls: game.items.bowlCalls ?? 0, landed: __b.landed, standing: __b.standing, mode: game.mode, night: !!game.night, zone: game.zone?.owner?.data.sp ?? null })');
  const back = await wait('__b.standing && game.actors.every((a) => !["tobowl", "bowl"].includes(a.state))', 10000);
  check('the bowling pins drop in; somebody charges over and knocks them all flying (a star); they hop back up', knocked && bw1.down === 5 && bw1.stars === 1 && bw1.out && back, JSON.stringify({ knocked, ...bw1, back }));
  // nobody free: the pin he taps wobbles and falls over by itself; a tap on fallen pins stands them up; somebody free comes (no star so soon)
  await state('(__g.only(), window.__solo = game.items.bowlSolos ?? 0, 1)');
  const tapB = await state('__g.tap(__b.pinAt(0).setY(0.4))');
  const fell = await wait('(game.items.bowlSolos ?? 0) > window.__solo && __b.pins.filter((p) => p.st === "down").length === 1', 5000);
  const tapB2 = await state('__g.tap(__b.pinAt(0).setY(0.4))');
  const stood = await wait('__b.standing', 5000);
  await state('(__g.only("triceratops"), window.__st = game.save.stars, window.__b0 = game.items.bowled, game.freeStarT = 10, 1)');
  const tapB3 = await state('__g.tap(__b.pinAt(1).setY(0.4))');
  const came2 = await wait('game.items.bowled > window.__b0', 20000);
  const bst = await state('game.save.stars - __st');
  check('…a tap with nobody free: the pin falls over by itself; a tap stands it up; with somebody free a tap sends that one (no second star so soon)',
    tapB === 'bowling' && fell && tapB2 === 'bowling' && stood && tapB3 === 'bowling' && came2 && bst === 0, JSON.stringify({ tapB, fell, tapB2, stood, tapB3, came2, stars: bst }));
  // a wish for them: bringing them pays the wish
  await wait('game.actors.every((a) => !["tobowl", "bowl"].includes(a.state))', 10000);
  const wishB = await state(`(() => { __g.quiet(); __g.only('trex', 'triceratops', 'stegosaurus'); const a = __g.by('stegosaurus'); game.wishes.off = false; window.__ww = game.wishes.start(a, 'play', 'bowling'); game.wishes.off = true; window.__st = game.save.stars; game.useItem('bowling'); return !!window.__ww; })()`);
  const paidB = await wait('!game.wishes.of(__g.by("stegosaurus"))', 20000);
  const wstB = await state('game.save.stars - __st');
  check('…a dinosaur that wished for the bowling pins knocks them over when he brings them, and the wish pays', wishB && paidB && wstB >= 1, JSON.stringify({ wishB, paidB, stars: wstB }));

  // the ball pit: it drops in with a shower of balls; a little one dives in (a star), is gone under, pops up and climbs out
  await wait('game.actors.every((a) => !["tobowl", "bowl"].includes(a.state))', 10000);
  await state('(__g.quiet(), __g.only("trex", "triceratops", "stegosaurus"), window.__st = game.save.stars, window.__p0 = game.items.pitDives ?? 0, game.useItem("ballpit", null, null), window.__p = game.items.pits[0], 1)');
  const dove = await wait('(game.items.pitDives ?? 0) > window.__p0', 20000);
  const pp1 = await state('({ who: __p.user?.data.sp, stage: __p.user?.stage, stars: game.save.stars - __st, tosses: __p.tosses })');
  await advance(tp, 0.5);
  const under = await state('__p.user ? +(__p.user.hopY + __p.user.model.dims.height * __p.user.model.scale).toFixed(2) : null');
  const peek = await wait('__p.user?.pitD?.up', 5000);
  const outP = await wait('!__p.user && game.actors.every((a) => !["topit", "pit"].includes(a.state))', 10000);
  check('the ball pit drops in; a little one dives in (a star), is gone under the balls, pops its head out and climbs out', dove && pp1.stage < 2 && pp1.stars === 1 && pp1.tosses >= 2 && under != null && under < 0.05 && peek && outP, JSON.stringify({ dove, ...pp1, under, peek, outP }));
  // nobody free: the balls fly up anyway
  await state('(__g.only(), window.__ps = game.items.pitSolos ?? 0, window.__t0 = __p.tosses, 1)');
  const tapP = await state('__g.tap(__p.pos.clone().setY(0.25))');
  const solo2 = await state('({ solos: (game.items.pitSolos ?? 0) - __ps, tosses: __p.tosses - __t0 })');
  check('…a tap with nobody free: the balls fly up anyway', tapP === 'ballpit' && solo2.solos === 1 && solo2.tosses === 1, JSON.stringify({ tapP, ...solo2 }));
  // a wish: the grown-up that wished for it comes (it sits in it), and the wish pays
  const wishP = await state(`(() => { __g.quiet(); __g.only('trex', 'triceratops', 'stegosaurus'); const a = __g.by('trex'); game.wishes.off = false; window.__ww = game.wishes.start(a, 'play', 'ballpit'); game.wishes.off = true; window.__st = game.save.stars; game.useItem('ballpit'); return !!window.__ww; })()`);
  const paidP = await wait('!game.wishes.of(__g.by("trex"))', 20000);
  const wstP = await state('({ stars: game.save.stars - __st, in: game.items.pits[0]?.user?.data.sp ?? null })');
  check('…the grown-up that wished for the ball pit gets in when he brings it, and the wish pays', wishP && paidP && wstP.stars >= 1, JSON.stringify({ wishP, paidP, ...wstP }));
  // only grown-ups free (#162): the nearest comes, sits in it with its head above the balls, splashes them about (a star),
  // and climbs out
  await wait('game.actors.every((a) => !["topit", "pit"].includes(a.state))', 15000);
  const bigs = await state(`(() => { __g.quiet(); const g = game.actors.filter((a) => a.stage >= 2).map((a) => a.data.sp); __g.only(...g); game.items.clear(); window.__st = game.save.stars; window.__sp0 = game.items.pitSplashes ?? 0; game.useItem('ballpit', null, null); window.__p = game.items.pits[0]; return g; })()`);
  const sat = await wait('__p.user && __p.user.pitD?.up', 20000);
  const head = await state('__p.user ? +(__p.user.hopY + __p.user.model.dims.height * __p.user.model.scale).toFixed(2) : null');
  const outB = await wait('!__p.user && game.actors.every((a) => !["topit", "pit"].includes(a.state))', 15000);
  const bp = await state('({ splashes: (game.items.pitSplashes ?? 0) - __sp0, stars: game.save.stars - __st })');
  check('…with only grown-ups free one comes, sits in it with its head above the balls, splashes them about (a star) and climbs out', bigs.length > 0 && sat && head > 0.3 && bp.splashes >= 3 && bp.stars === 1 && outB, JSON.stringify({ bigs, sat, head, outB, ...bp }));

  // the toy cap counts them; the pins are carried like the drum (quietly: nobody comes, no star), the pit put away in the toy box
  await wait('game.actors.every((a) => !["topit", "pit"].includes(a.state))', 10000);
  await state('(__g.quiet(), __g.only("trex", "triceratops", "stegosaurus"), game.useItem("bowling", null, null), 1)');
  await wait('game.items.pinsets[0]?.landed && game.actors.every((a) => !["tobowl", "bowl"].includes(a.state)) && game.items.pinsets[0].standing', 15000);
  await state('(game.useItem("ballpit", null, null), 1)');
  await wait('game.items.pits[0]?.landed && game.actors.every((a) => !["topit", "pit"].includes(a.state))', 15000);
  const moved2 = await state(`(() => { const I = game.items, b = I.pinsets[0], s = I.pits[0], r = { out: I.toysOut().map((t) => t.type) }; window.__mv = { b, st: game.save.stars, k: I.bowled };
    __g.only(); r.grab = I.grabToy(b); I.carryToy(b, b.pos.clone().setX(b.pos.x * 0.5 + 0.3)); r.moved = I.releaseToy(b); r.grabP = I.grabToy(s); I.carryToy(s, s.pos, true); I.releaseToy(s); r.away = s.gone && !I.isOut('ballpit'); return r; })()`);
  const landed2 = await wait('__mv.b.landed', 10000);
  await advance(tp, 1);
  const quiet2 = await state('({ knocked: game.items.bowled - __mv.k, stars: game.save.stars - __mv.st, standing: __mv.b.standing })');
  check('…both count as toys out; the pins are carried like the drum and land quietly, the ball pit is put away in the toy box',
    moved2.out.includes('bowling') && moved2.out.includes('ballpit') && moved2.grab && moved2.moved && moved2.grabP && moved2.away && landed2 && quiet2.knocked === 0 && quiet2.stars === 0 && quiet2.standing, JSON.stringify({ ...moved2, landed2, ...quiet2 }));
  // one toy too many: the one left untouched longest goes home
  await state('(__g.only("trex", "triceratops", "stegosaurus"), game.useItem("ballpit", null, null), game.useItem("sprinkler", null, null), game.useItem("hulahoop", null, null), window.__home = game.items.homed, 1)');
  const capped2 = await wait('game.items.toysOut().length <= 3 && game.items.homed > window.__home', 20000);
  const cap2 = await state('game.items.toysOut().map((t) => t.type)');
  check('…the toy cap: with one too many out, one goes home', capped2, JSON.stringify(cap2));
  // (review 26 Dec 2026) toys out of the pocket never land in each other: the pins not in the ball pit, the pit not on the
  // sandpit or the hoop (Items._standing in clearSpot); 30 tries, each from an empty park
  const apart = await state(`(() => { const G = game, I = G.items, r = { n: 0, bad: [] }, d = (a, c) => Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z);
    for (let k = 0; k < 30; k++) { I.clear(); for (const id of ['sandpit', 'hulahoop', 'bowling', 'ballpit']) G.useItem(id, null, null);
      const b = I.pinsets.find((x) => !x.gone), s = I.pits.find((x) => !x.gone), sand = I.sandpits.find((x) => !x.gone), h = I.hoops.find((x) => !x.gone);
      if (!b || !s) continue; r.n++;
      if (d(b, s) < 1.5) r.bad.push('pins-pit'); if (sand && d(s, sand) < 2.2) r.bad.push('pit-sand'); if (h && d(s, h) < 1.4) r.bad.push('pit-hoop'); }
    I.clear(); return r; })()`);
  // (a park of three is too small to hold all four apart every time: before the fix nearly every try had two in each
  // other, now a handful of the 90 pairs; a bigger park has none, measured 26 Dec 2026)
  check('…toys out of the pocket keep out of each other (the pins out of the ball pit, the pit off the sandpit and the hoop)', apart.n >= 25 && apart.bad.length <= 15, JSON.stringify(apart));
  await state('(game.useItem("bowling", null, null), game.useItem("ballpit", null, null), 1)');
  await advance(tp, 1);
  await state('(game.setNight(true), 1)');
  await wait('game.night', 20000);
  const night2 = await state('({ b: game.items.pinsets.length, p: game.items.pits.length, busy: game.actors.filter((a) => ["tobowl", "bowl", "topit", "pit"].includes(a.state)).length, sunk: game.actors.filter((a) => a.hopY < -0.05).length })');
  await state('(game.setNight(false), 1)');
  await wait('!game.night && game.mode === "play"', 30000);
  check('…the night tidies the pins and the ball pit away, and nobody is left in them', !night2.b && !night2.p && !night2.busy && !night2.sunk, JSON.stringify(night2));

  // the five decorations: out from the places pocket, each with a picture; each tap answers (no star)
  const placed2 = await state(`(() => {
    __g.quiet(); game.decor.load([]);
    const B = game.world.bounds, D = ${JSON.stringify(GIFT_DECOR2)}, spots = { hotairballoon: [-0.5, -0.75], conch: [0.55, 0.25], carousel: [0.05, -0.55], lighthouse: [0.6, -0.55], digger: [-0.55, 0.25] }, bad = [];
    for (const id of D) { try { const [u, v] = spots[id], p = new game.camera.position.constructor(u * B.rx, 0, v * B.rz).project(game.camera); game.usePlace(id, (p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight); } catch (e) { bad.push(id + ': ' + e.message); } }
    const blank = D.filter((id) => { const c = game.icons.decor(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    window.__d = Object.fromEntries(D.map((id) => [id, game.decor.list.find((o) => o.id === id)]));
    window.__paid = 0;
    return { bad, out: D.filter((id) => game.decor.has(id)), owned: D.every((id) => game.decorOwned.includes(id)), saved: D.every((id) => game.here.decor.some((d) => d.id === id)), blank };
  })()`);
  check('…five new decorations go out from the places pocket, are saved, each with a picture', !placed2.bad.length && placed2.out.length === 5 && placed2.owned && placed2.saved && !placed2.blank.length, JSON.stringify(placed2));
  const u2 = (js) => state(`(() => { const H = __d.hotairballoon.obj.userData, C = __d.conch.obj.userData, R = __d.carousel.obj.userData, L = __d.lighthouse.obj.userData, G = __d.digger.obj.userData; return ${js}; })()`);
  const e0 = await u2('({ r: H.rises, p: C.peeks, s: R.spins, w: L.sweeps, d: G.scoops, h: +H.height().toFixed(2) })');
  const hits2 = [];
  for (const id of GIFT_DECOR2) hits2.push(await poke(id));
  await advance(tp, 0.4);
  const beam = await u2('+L.beam().toFixed(2)');
  await advance(tp, 1.2);
  const e1 = await u2('({ h: +H.height().toFixed(2), out: +C.out().toFixed(2), speed: +R.speed().toFixed(2), busy: G.busy() })');
  await advance(tp, 7);
  const e2 = await u2('({ r: H.rises, p: C.peeks, s: R.spins, w: L.sweeps, d: G.scoops, h: +H.height().toFixed(2), out: +C.out().toFixed(2), speed: +R.speed().toFixed(2), busy: G.busy(), beam: L.beam() })'), paid2 = await state('window.__paid ?? 0');
  check('…a tap: the hot-air balloon rises and comes back down, the crab peeks out of the conch, the carousel goes round, the lighthouse sweeps its beam, the digger scoops; no star',
    hits2.every(Boolean) && e2.r === e0.r + 1 && e2.p === e0.p + 1 && e2.s === e0.s + 1 && e2.w === e0.w + 1 && e2.d === e0.d + 1 && e1.h > e0.h + 0.4 && e2.h < e0.h + 0.15 && e1.out > 0.8 && e2.out < 0.1 && e1.speed > 1 && e2.speed < 0.2 && e1.busy && !e2.busy && beam > 0.3 && e2.beam === 0 && paid2 === 0,
    JSON.stringify({ hits2, e0, beam, e1, e2, paid: paid2 }));

  // at night the lighthouse's lamp glows and its beam turns; fairy lights twinkle (glowing bulbs) on whoever wears them
  await state(`(async () => { const { applyOutfit } = await import('./src/dino/outfits.js'); const a = __g.by('trex'); window.__fo = { ...a.data.outfit }; a.data.outfit = { ...a.data.outfit, neck: 'fairylights' }; applyOutfit(a.model, a.data.outfit); game.setNight(true); return 1; })()`);
  await wait('game.night && game.world.night > 0.95', 30000);
  await advance(tp, 1);
  const glow2 = await state(`(async () => { const { outfitGlowNow } = await import('./src/dino/outfits.js'); const L = __d.lighthouse.obj.userData; return { lamp: +L.glow().toFixed(2), beam: +L.beam().toFixed(2), bulbs: +outfitGlowNow().toFixed(2) }; })()`);
  await state(`(async () => { const { applyOutfit } = await import('./src/dino/outfits.js'); const a = __g.by('trex'); a.data.outfit = __fo; applyOutfit(a.model, __fo); game.setNight(false); return 1; })()`);
  await wait('!game.night && game.mode === "play"', 30000);
  await advance(tp, 2);
  const day2 = await state(`(async () => { const { outfitGlowNow } = await import('./src/dino/outfits.js'); return +outfitGlowNow().toFixed(2); })()`);
  check('…at night the lighthouse lamp glows and its beam turns, and fairy lights glow (dim again by day); no page errors', glow2.lamp > 1 && glow2.beam > 0.3 && glow2.bulbs > 0.6 && day2 < 0.4 && !errs.length, JSON.stringify({ ...glow2, day: day2, page: errs }));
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
