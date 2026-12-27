// Smoke steps for the gift ladder's third wave (rungs 85–90, December 2026): three outfits (ski goggles, a tutu, a
// knight's helmet), two decorations (a treasure chest, a snow globe) and the volcano island (the sixth place, whose own
// steps are in tools/smoke-places.mjs). Part of the full suite (tools/smoke.mjs calls gifts3Steps as the section
// "gifts3"), and it runs alone:
//   node tools/smoke-gifts3.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "play-together" scenario: a grown-up T. rex, a kid Triceratops and a baby Stegosaurus,
// in its test slot). Every wait is on the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const GIFT_OUTFITS3 = { skigoggles: 'eyes', tutu: 'neck', knight: 'hat' };
export const GIFT_DECOR3 = ['treasure', 'snowglobe'];
export const WAVE3 = ['skigoggles', 'island', 'tutu', 'treasure', 'knight', 'snowglobe'];

/** ctx: { browser, base, check }. */
export async function gifts3Steps({ browser, base, check }) {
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
  // (a stage of its own: no gift box, no wishes, no ouches, nobody plays by itself; the sounds asked for are written down)
  await state(`(() => {
    const G = game;
    G._checkMeter = () => {}; G.save.settings.ouch = false; G.wishes.off = true; [...G.wishes.list].forEach((w) => G.wishes._end(w, false, true));
    G.save.unlocked.push(...${JSON.stringify([...Object.keys(GIFT_OUTFITS3), ...GIFT_DECOR3])});
    G.decor.load([]); G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
    window.__sfx = []; const sfx = G.audio.sfx.bind(G.audio); G.audio.sfx = (n, o) => { window.__sfx.push(n); return sfx(n, o); };
    window.__g = {
      quiet() { G.items.clear(); G.freeStarT = 0; G.idle = 0;
        for (const a of G.actors) { a.frozen = false; a.data.ouch = null; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.play = 0; a.cool.fav = 1e9; a.cool.tramp = 1e9; }
        return 1; },
      by(sp) { return G.actors.find((a) => a.data.sp === sp); },
    };
    return 1;
  })()`);

  // the three outfits on every species at every stage (baby, kid, grown-up), and on the dinosaurs here; each has a picture.
  // The tutu is skinned to the dinosaur's own bones (it sways with the hips), the knight's plume swings as it walks.
  const fit = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit, OUTFITS } = await import('./src/dino/outfits.js');
    const O = ${JSON.stringify(GIFT_OUTFITS3)}, bad = [], V = game.camera.position.constructor;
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
          if (id === 'tutu') {
            const t = m.attachments[0];
            if (!t.isSkinnedMesh || t.skeleton !== m.mesh.skeleton) throw new Error('not skinned to its bones');
            const P = t.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (!Number.isFinite(P.getX(i) + P.getY(i) + P.getZ(i))) throw new Error('a frill is not a number');
          }
          if (id === 'knight' && !m.swingers.length) throw new Error('no plume that sways');
          n++;
        } catch (e) { bad.push(sp + st + '/' + id + ': ' + e.message); }
      }
      m.dispose();
    }
    for (const a of game.actors) { const before = { ...a.data.outfit }; for (const [id, slot] of Object.entries(O)) { try { a.data.outfit = { ...before, [slot]: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { bad.push('here ' + a.data.sp + '/' + id + ': ' + e.message); } } a.data.outfit = before; applyOutfit(a.model, before); }
    const blank = Object.keys(O).filter((id) => { const c = game.icons.outfit(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    return { n, species: SPECIES_IDS.length, bad, owned: Object.keys(O).every((id) => game.outfitsOwned.includes(id)), blank };
  })()`);
  check('third wave: ski goggles, a tutu (skinned to its bones) and a knight\'s helmet (its plume sways) on every species at every stage and on the dinosaurs here, each with a picture',
    fit.n === 3 * fit.species * 3 && fit.species >= 14 && !fit.bad.length && fit.owned && !fit.blank.length && !errs.length, JSON.stringify({ ...fit, page: errs }));

  // the tutu goes along with the hips: the T. rex walks, and its frills move with its body (they are no rigid ring left behind)
  const sway = await state(`(async () => {
    const { applyOutfit } = await import('./src/dino/outfits.js');
    const a = __g.by('trex'), before = { ...a.data.outfit }, V = game.camera.position.constructor;
    a.data.outfit = { ...before, neck: 'tutu' }; applyOutfit(a.model, a.data.outfit);
    const t = a.model.attachments[0], hip = () => a.model.boneWorld('hips', new V());
    const mid = () => { t.updateMatrixWorld(true); t.skeleton.update(); const P = t.geometry.attributes.position, v = new V(), c = new V(); const k = Math.max(1, Math.floor(P.count / 40)); let n = 0; for (let i = 0; i < P.count; i += k) { t.getVertexPosition(i, v); t.localToWorld(v); c.add(v); n++; } return c.divideScalar(n); };
    a.model.group.updateMatrixWorld(true);
    const d0 = mid().sub(hip()).length();
    a.model.group.position.x += 1; a.model.group.rotation.y += 0.8; a.model.update(1 / 30); a.model.group.updateMatrixWorld(true);
    const d1 = mid().sub(hip()).length();
    a.data.outfit = before; applyOutfit(a.model, before); a.model.group.position.x -= 1; a.model.group.rotation.y -= 0.8;
    return { d0: +d0.toFixed(3), d1: +d1.toFixed(3), size: +(a.model.dims.length * a.model.scale).toFixed(2) };
  })()`);
  check('…the tutu stays round the hips when the dinosaur moves and turns', Math.abs(sway.d1 - sway.d0) < sway.size * 0.05 && sway.d0 < sway.size * 0.25, JSON.stringify(sway));

  // the two decorations: out from the places pocket, each with a picture; each tap answers (no star)
  const placed = await state(`(() => {
    __g.quiet(); game.decor.load([]);
    const B = game.world.bounds, D = ${JSON.stringify(GIFT_DECOR3)}, spots = { treasure: [-0.5, -0.45], snowglobe: [0.5, -0.45] }, bad = [];
    for (const id of D) { try { const [u, v] = spots[id], p = new game.camera.position.constructor(u * B.rx, 0, v * B.rz).project(game.camera); game.usePlace(id, (p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight); } catch (e) { bad.push(id + ': ' + e.message); } }
    const blank = D.filter((id) => { const c = game.icons.decor(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k < c.width * c.height * 0.05; });
    window.__d = Object.fromEntries(D.map((id) => [id, game.decor.list.find((o) => o.id === id)]));
    return { bad, out: D.filter((id) => game.decor.has(id)), owned: D.every((id) => game.decorOwned.includes(id)), saved: D.every((id) => game.here.decor.some((d) => d.id === id)), blank };
  })()`);
  check('…the treasure chest and the snow globe go out from the places pocket, are saved, each with a picture', !placed.bad.length && placed.out.length === 2 && placed.owned && placed.saved && !placed.blank.length, JSON.stringify(placed));
  // a tap through the touch's own pick (a dinosaur in front of it is moved aside first, as a child's finger would find it)
  const poke = (id) => state(`(() => { const it = __d.${id}, at = () => { const p = it.pos.clone().setY(it.obj.userData.pickY ?? 0.5).project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; };
    for (let k = 0; k < 4; k++) { const a = game._pickActor(game._ray(...at())); if (!a) break; const d = a.pos.clone().sub(it.pos).setY(0); if (d.lengthSq() < 0.01) d.set(1, 0, 0); a.pos.copy(game.world.clamp(a.pos.clone().add(d.setLength(2.2)), a.radius)); a.model.group.position.copy(a.pos); a.model.group.updateMatrixWorld(true); }
    const hit = game.decor.pick(game._ray(...at())) === it, st = game.save.stars; game.decor.poke(it); window.__paid = (window.__paid ?? 0) + game.save.stars - st; return hit; })()`);
  const u = (js) => state(`(() => { const T = __d.treasure.obj.userData, S = __d.snowglobe.obj.userData; return ${js}; })()`);
  await state('(window.__paid = 0, window.__sfx.length = 0, 1)');
  const e0 = await u('({ o: T.opens, s: S.swirls, lid: +T.lid().toFixed(2), up: +S.up().toFixed(2) })');
  const hits = [await poke('treasure'), await poke('snowglobe')];
  await advance(tp, 0.8);
  const e1 = await u('({ lid: +T.lid().toFixed(2), up: +S.up().toFixed(2) })');
  await advance(tp, 9);
  const e2 = await u('({ o: T.opens, s: S.swirls, lid: +T.lid().toFixed(2), up: +S.up().toFixed(2) })'), paid = await state('window.__paid'), heard = await state('window.__sfx');
  check('…a tap: the chest\'s lid pops open (a creak and a jingle of coins) and shuts again; the snow swirls up in the globe (a music box) and settles; no star',
    hits.every(Boolean) && e2.o === e0.o + 1 && e2.s === e0.s + 1 && e0.lid < 0.05 && e1.lid > 0.8 && e2.lid < 0.05 && e0.up === 0 && e1.up > 0.4 && e2.up === 0 && paid === 0 && ['creak', 'coins', 'twinkle'].every((n) => heard.includes(n)),
    JSON.stringify({ hits, e0, e1, e2, paid, heard }));
  // tapped again and again (a toddler's drum roll): every tap answers, nothing breaks, the lid never goes through the box
  const roll = await state(`(async () => { const T = __d.treasure.obj.userData, S = __d.snowglobe.obj.userData, o = T.opens, s = S.swirls; let lid = 0; for (let i = 0; i < 6; i++) { game.decor.poke(__d.treasure); game.decor.poke(__d.snowglobe); await game.advanceUntil(() => false, 0.15); lid = Math.max(lid, T.lid()); } return { o: T.opens - o, s: S.swirls - s, lid: +lid.toFixed(2) }; })()`);
  check('…tapped again and again, each keeps answering, and nothing breaks', roll.o >= 1 && roll.s === 6 && roll.lid > 0.5 && roll.lid <= 1.01 && !errs.length, JSON.stringify({ roll, page: errs }));

  // the ladder: the six come after the digger in this order; a park that had everything up to the digger gets the ski
  // goggles in its next box, and then the island, which opens its window
  const lad = await state(`import('./src/ladder.js').then(({ UNLOCK_ORDER: L }) => {
    const at = L.indexOf('digger'), next = (unlocked) => game._nextUnlock.call({ save: { unlocked } });
    return { tail: L.slice(at + 1, at + 7), first: next(L.slice(0, at + 1)), second: next([...L.slice(0, at + 1), 'skigoggles']) };
  })`);
  check('…on the ladder after the digger: ski goggles, the volcano island, tutu, treasure chest, knight\'s helmet, snow globe', JSON.stringify(lad.tail) === JSON.stringify(WAVE3) && lad.first === 'skigoggles' && lad.second === 'island', JSON.stringify(lad));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-gifts3.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await gifts3Steps({ browser, base, check });
  console.log(`gifts3: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
