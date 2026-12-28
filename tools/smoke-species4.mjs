// Smoke steps for the two species after the first fourteen (December 2026, the second wave): the Dilophosaurus (the crest
// dance, the singing stepping stones) and the Therizinosaurus (the tummy scratch, the springy fruit tree). Part of the full
// suite (tools/smoke.mjs calls species4Steps after species3), and it runs alone too:
//   node tools/smoke-species4.mjs            (BASE=http://localhost:8243 for another server)
// It opens pages of its own (the "two-more" scenario in its test slot; an old save in a fresh context). Every wait is on
// the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait } from './smoke-lib.mjs';

export const SPECIES4 = ['dilophosaurus', 'therizinosaurus'];
const OWN = { dilophosaurus: 'crests', therizinosaurus: 'tummy' };
const FAV = { dilophosaurus: 'stones', therizinosaurus: 'fruittree' };

/** ctx: { browser, base, check }. */
export async function species4Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  await tp.goto(base + '/?try=two-more&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 2 && game.mode === "play"');
  // (a stage of its own: no gift box, no wishes, no ouches, no games; the dinosaurs stand where they are)
  await state(`(game._checkMeter = () => {}, game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)),
    game.together && (game.together.off = true), game.learning && (game.learning.nextAt = 1e9),
    window.__s4 = Object.fromEntries(${JSON.stringify(SPECIES4)}.map((sp) => [sp, game.actors.find((a) => a.data.sp === sp)])),
    game.actors.forEach((a) => { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.cool.fav = 1e4; }), 1)`);

  // both built at every stage: in the triangle budget, dressed (a hat, glasses and every kind of neck piece: the cape, the
  // backpack and the balloon too), their own trick first in what they learn, a voice and a favourite thing each
  const built = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES, SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit } = await import('./src/dino/outfits.js');
    const out = { order: SPECIES_IDS.slice(14, 16), bad: [], tris: {} };
    for (const sp of ${JSON.stringify(SPECIES4)}) for (const st of [0, 1, 2]) {
      const m = new DinoModel(sp, { seed: 5 }, st);
      for (let i = 0; i < 3; i++) m.update(1 / 30);
      let tris = 0; m.group.traverse((c) => { if (c.isMesh && c.geometry?.index && !c.userData.outfit) tris = Math.max(tris, c.geometry.index.count / 3); });
      out.tris[sp + st] = tris;
      if (tris > 6500 || tris < 2000) out.bad.push(sp + st + ' triangles ' + tris);
      for (const neck of ['scarf', 'cape', 'backpack', 'balloon']) {
        applyOutfit(m, { hat: 'party', eyes: 'glasses', neck }); m.update(1 / 30);
        if (m.attachments.length < 3) out.bad.push(sp + st + ' outfit with ' + neck + ': ' + m.attachments.length);
      }
      m.dispose();
    }
    out.learns = ${JSON.stringify(SPECIES4)}.map((sp) => SPECIES[sp].learns[0]);
    out.voices = ${JSON.stringify(SPECIES4)}.map((sp) => SPECIES[sp].voice);
    out.favs = ${JSON.stringify(SPECIES4)}.map((sp) => SPECIES[sp].favourite);
    return out;
  })()`);
  check('December 2026, the second wave: the Dilophosaurus and the Therizinosaurus come after the first fourteen, built at every stage in the triangle budget, dressed (hat, glasses, scarf, cape, backpack, balloon), each with its own trick, favourite thing and voice',
    built.order.join() === SPECIES4.join() && !built.bad.length && built.learns.join() === Object.values(OWN).join() && built.favs.join() === Object.values(FAV).join()
      && built.voices.join() === 'trill,chuff' && !errs.length, JSON.stringify({ ...built, page: errs }));

  // each one's own trick in the close-up: the Dilophosaurus' crests flash on the beat while it bobs and shuffles; the
  // Therizinosaurus sits, its claws rub its tummy, a foot thumps (thump thump)
  const trick = (sp, kind) => state(`new Promise((ok) => {
    const a = window.__s4.${sp}, G = game, v = G.visit, m = a.model, rec = { glow: 0, shuffle: 0, scratch: 0, rub: 0, thump: 0, sitUp: 0, thumps: 0, notes: 0 };
    const go = () => {
      const sfx = G.audio.sfx;
      G.audio.sfx = function (n, ...r) { if (n === 'thump') rec.thumps++; if (n === 'note') rec.notes++; return sfx.call(this, n, ...r); };
      if (!v.trick(${JSON.stringify(kind)})) { G.audio.sfx = sfx; return ok({ ...rec, refused: true }); }
      const t0 = G.time, i = setInterval(() => {
        const P = m.pose; rec.glow = Math.max(rec.glow, m.hardMat.emissiveIntensity ?? 0);
        for (const k of ['shuffle', 'scratch', 'thump', 'sitUp']) rec[k] = Math.max(rec[k], Math.abs(P[k] ?? 0));
        rec.rub = Math.max(rec.rub, Math.abs(P.rub ?? 0));
        if (!v.trickNow || G.time > t0 + 12) { clearInterval(i); G.audio.sfx = sfx;
          const r = (x) => +x.toFixed(2); ok({ ...rec, glow: r(rec.glow), shuffle: r(rec.shuffle), scratch: r(rec.scratch), rub: r(rec.rub), thump: r(rec.thump), sitUp: r(rec.sitUp), secs: r(G.time - t0), glowAfter: r(m.hardMat.emissiveIntensity ?? 0) }); }
      }, 40); };
    let closing = false;
    const tq = G.time, j = setInterval(() => {
      if (G.mode === 'visit' && v.actor === a) { clearInterval(j); setTimeout(go, 600); }
      else if (G.mode === 'visit' && !closing) { closing = true; G.closeVisit(); }
      else if (G.mode === 'play') { closing = false; G.openVisit(a); }
      if (G.time > tq + 30) { clearInterval(j); ok({ ...rec, refused: 'no close-up' }); }
    }, 50);
  })`);
  // (the claws on the tummy are measured on a model of its own, frame by frame: the hands come close to the belly, never up by the head)
  const claws = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { trickPose } = await import('./src/dino/tricks.js'), out = {};
    for (const st of [0, 1, 2]) {
      const m = new DinoModel('therizinosaurus', { seed: 5 }, st), V = m.group.position.constructor;
      let hand = 0, head = 0;
      for (let i = 0; i <= 180; i++) { const t = i / 60, P = m.pose; for (const k in P) P[k] = 0; trickPose(P, 'tummy', t, {}); m.update(1 / 60); m.group.updateMatrixWorld(true);
        if (Math.abs(t - 2.5) < 0.01) { hand = Math.max(...m.legs.filter((l) => l.kind === 'fore').map((l) => l.footBone.getWorldPosition(new V()).y)); head = m.B.head.getWorldPosition(new V()).y; } }
      out[st] = +(hand / head).toFixed(2); m.dispose();
    }
    return out;
  })()`);
  const crests = await trick('dilophosaurus', 'crests'), tummy = await trick('therizinosaurus', 'tummy');
  check('…in the close-up the Dilophosaurus does its crest dance (it shuffles, its crests flash and go out again, notes on the beat); the Therizinosaurus sits and scratches its tummy (claws low on the belly, never raised), a foot thumping',
    [crests, tummy].every((r) => !r.refused && r.secs > 3) && crests.glow > 0.3 && crests.glowAfter < 0.05 && crests.shuffle > 0.5 && crests.notes >= 4
      && tummy.scratch > 0.8 && tummy.rub > 0.5 && tummy.thump > 0.5 && tummy.thumps >= 4 && Object.values(claws).every((k) => k < 0.75) && !errs.length,
    JSON.stringify({ crests, tummy, claws, page: errs }));
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"');

  // their favourite things, by themselves: the Dilophosaurus hops along its five stepping stones, each lights up and sings
  // a note going up; the Therizinosaurus hooks the springy branch down, munches the fruit, lets go: the branch boings back
  const fav = (sp, id) => state(`new Promise((ok) => {
    const a = window.__s4.${sp}, G = game, it = G.decor.list.find((o) => o.id === '${id}'), S = it.obj.userData, v0 = G.favourites.visits, food0 = a.data.needs.food;
    for (const o of G.actors) if (o !== a) { o.stop(); o.setState('idle'); o.idleFor = 1e4; o.cool.fav = 1e4; }
    a.stop(); a.setState('idle'); a.pos.set(it.pos.x, 0, it.pos.z + 2.5); G.world.clamp(a.pos, a.radius + 0.2); a.favNow = true; a.cool.fav = 0;
    const sfx = G.audio.sfx, seen = { fav: false, notes: [], lit: 0, hop: 0, pull: 0, boing: 0, munch: 0 };
    G.audio.sfx = function (n, o, ...r) { if (a.state === 'fav') { if (n === 'note') seen.notes.push(o?.n); if (n === 'bigboing' || n === 'boing') seen.boing++; if (n === 'munch') seen.munch++; } return sfx.call(this, n, o, ...r); };
    const went = G.favourites.go(a), t0 = G.time;
    const i = setInterval(() => {
      if (a.state === 'fav') { seen.fav = true; seen.hop = Math.max(seen.hop, a.hopY ?? 0); seen.pull = Math.max(seen.pull, S.pull ?? 0); if (S.lit) for (let k = 0; k < 5; k++) seen.lit = Math.max(seen.lit, S.lit(k)); }
      if (a.state !== seen.st) { seen.st = a.state; (seen.trace ??= []).push([+(G.time - t0).toFixed(1), a.state, +a.pos.x.toFixed(1), +a.pos.z.toFixed(1)]); }
      if (G.favourites.visits > v0 || G.time > t0 + 60) { clearInterval(i); G.audio.sfx = sfx; let props = 0; G.scene.traverse((o) => { if (o.userData?.own) props++; });
        a.cool.fav = 1e4; const r = (x) => +x.toFixed(2);
        ok({ went: !!went, ...seen, hop: r(seen.hop), pull: r(seen.pull), lit: r(seen.lit), done: G.favourites.visits > v0, props, pullAfter: S.pull ?? null, fed: r(a.data.needs.food - food0), secs: r(G.time - t0) }); }
    }, 40);
  })`);
  await state('(Object.values(window.__s4).forEach((a) => { a.data.needs.food = 0.5; }), 1)');
  const stones = await fav('dilophosaurus', 'stones'), tree = await fav('therizinosaurus', 'fruittree');
  const up = stones.notes.slice(0, 5); // (the five landings, one stone each: a rising run either way along the row, then the whole row once more)
  check('…by itself the Dilophosaurus hops along its stepping stones: each lights up and sings, the notes going up stone by stone (nothing left behind)',
    stones.went && stones.done && stones.hop > 0.05 && stones.lit > 0.5 && stones.notes.length >= 10 && new Set(up).size === 5 && stones.props === 0 && !errs.length, JSON.stringify({ stones, page: errs }));
  check('…by itself the Therizinosaurus hooks down the branch of its fruit tree, munches, lets go and the branch boings back (and it is a little less hungry)',
    tree.went && tree.done && tree.pull > 0.15 && tree.munch >= 2 && tree.boing >= 1 && tree.pullAfter == null && tree.fed > 0.08 && tree.props === 0 && !errs.length, JSON.stringify({ tree, page: errs }));

  // a tap: on a stepping stone it sings that stone (the stone under the finger), on the fruit tree its branch boings
  const tap = await state(`new Promise(async (ok) => {
    const { stoneXZ, STONES } = await import('./src/world/decor.js');
    const G = game, st = G.decor.list.find((o) => o.id === 'stones'), tr = G.decor.list.find((o) => o.id === 'fruittree'), V = G.camera.position.constructor;
    for (const a of G.actors) { a.stop(); a.setState('idle'); a.idleFor = 1e4; }
    const sfx = G.audio.sfx, rec = { notes: [], boing: 0, lit: [], swing: 0 };
    const tick = tr.obj.userData.tick; // (the swing's peak from every frame of the tree itself: a 30 ms wall-clock sample missed it on a slow CPU, full suite 27 Dec 2026)
    tr.obj.userData.tick = (o, ...r) => { tick(o, ...r); if (rec.tree) rec.swing = Math.max(rec.swing, Math.abs(o.children[1]?.rotation.z ?? 0)); };
    G.audio.sfx = function (n, o, ...r) { if (n === 'note') rec.notes.push(o?.n); if (n === 'boing' || n === 'bigboing') rec.boing++; return sfx.call(this, n, o, ...r); };
    const scr = (p) => { const c = p.clone().project(G.camera); return [(c.x * 0.5 + 0.5) * innerWidth, (-c.y * 0.5 + 0.5) * innerHeight]; };
    const r = st.obj.rotation.y, [lx, lz] = stoneXZ(STONES.n - 1), s4 = new V(st.pos.x + Math.cos(r) * lx + Math.sin(r) * lz, 0.06, st.pos.z - Math.sin(r) * lx + Math.cos(r) * lz); // (the last stone of the row)
    const [x, y] = scr(s4), ray = G._ray(x, y), hit = G.decor.pick(ray);
    rec.picked = hit?.id ?? null;
    if (hit) G.decor.poke(hit, ray);
    const t0 = G.time, i = setInterval(() => {
      // (#167) a finger drags over the stones (a pick, no tap), then a nose pokes them: the whole row sings, not that one stone
      if (G.time > t0 + 1.2 && rec.nose == null) { rec.litTap = [...rec.lit]; rec.n = STONES.n; const n0 = rec.notes.length; G.decor.pick(ray); G.decor.poke(st); rec.nose = rec.notes.length - n0; }
      for (let k = 0; k < 5; k++) if (st.obj.userData.lit(k) > 0.3 && !rec.lit.includes(k)) rec.lit.push(k);
      if (G.time > t0 + 0.6 && !rec.tree) { rec.tree = true; const [tx, ty] = scr(tr.pos.clone().setY(1.3)), h = G.decor.pick(G._ray(tx, ty)); rec.pickedTree = h?.id ?? null; if (h) G.decor.poke(h); }
      if (G.time > t0 + 2) { clearInterval(i); G.audio.sfx = sfx; tr.obj.userData.tick = tick; rec.swing = +rec.swing.toFixed(2); ok(rec); }
    }, 30);
  })`);
  check('…a tap on a stepping stone sings that one stone (it lights up), a nose after a drag over them the whole row (#167), a tap on the fruit tree makes its branch boing',
    tap.picked === 'stones' && tap.litTap?.length === 1 && tap.notes[0] === tap.litTap[0] && tap.nose === tap.n && tap.notes.length === 1 + tap.n && tap.pickedTree === 'fruittree' && tap.boing >= 1 && tap.swing > 0.05 && !errs.length,
    JSON.stringify({ tap, page: errs }));

  // (review 27 Dec 2026) the fruit tree turns its branch into the park wherever it stands (it pointed at the fence on the
  // right half, and the Therizinosaurus munched thin air); a toy put down on the stepping stones lands off them
  const turn = await state(`(() => {
    const D = game.decor, it = D.list.find((x) => x.id === 'fruittree'), st = D.list.find((x) => x.id === 'stones'), B = game.world.bounds, V = game.camera.position.constructor, bad = [];
    const keep = it.pos.clone();
    for (const [u, v] of [[0.7, -0.2], [-0.7, -0.2], [0.5, 0.4], [-0.5, 0.4], [0, -0.7], [0.75, 0.1]]) {
      it.pos.set(u * B.rx, 0, v * B.rz); D._turn(it);
      const ry = it.obj.rotation.y, ax = new V(Math.cos(ry), 0, -Math.sin(ry)), inward = new V(-it.pos.x, 0, -it.pos.z).normalize();
      if (ax.dot(inward) < 0.7) bad.push([u, v, +ax.dot(inward).toFixed(2)]);
    }
    it.pos.copy(keep); D._turn(it);
    const ry = st.obj.rotation.y, cs = Math.cos(ry), sn = Math.sin(ry), mids = st.obj.userData.spots.map(([x, z]) => [st.pos.x + cs * x + sn * z, st.pos.z - sn * x + cs * z]);
    const mid = mids[2], near = (p) => Math.min(...mids.map(([x, z]) => Math.hypot(p.x - x, p.z - z)));
    game.items.spawnTrampoline(new V(mid[0], 0, mid[1])); const tr = near(game.items.tramps[0].pos); game.items.clear();
    game.items.spawnHoop?.(new V(mid[0], 0, mid[1])); const ho = game.items.hoops?.[0] ? near(game.items.hoops[0].pos) : null; game.items.clear();
    return { bad, tr: +tr.toFixed(2), ho: ho && +ho.toFixed(2) };
  })()`);
  check('…the fruit tree holds its branch out into the park wherever it stands; a toy put down on the stepping stones lands off them', !turn.bad.length && turn.tr > 0.9 && (turn.ho == null || turn.ho > 0.6), JSON.stringify(turn));

  const life = await state(`new Promise((ok) => {
    const G = game, A = Object.values(window.__s4), rec = { ate: [], slept: [] };
    for (const a of A) { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.data.needs.food = 0.3; }
    G.give(A[0].spec.likes[0], A[0]); G.give(A[1].spec.likes[0], A[1]);
    const t0 = G.time, i = setInterval(() => {
      for (const a of A) if (a.state === 'eat' && !rec.ate.includes(a.data.sp)) rec.ate.push(a.data.sp);
      if (rec.ate.length === 2 && !rec.night && A.every((a) => a.state !== 'eat')) { rec.night = true; rec.food = A.map((a) => +a.data.needs.food.toFixed(2)); G.setNight(true); } // (both done eating: then night)
      if (rec.night) for (const a of A) if (a.asleep && !rec.slept.includes(a.data.sp)) rec.slept.push(a.data.sp);
      if ((rec.slept.length === 2) || G.time > t0 + 60) { clearInterval(i); G.setNight(false); ok(rec); }
    }, 50);
  })`);
  check('…both eat what they like, and fall asleep at night',
    life.ate.length === 2 && life.slept.length === 2 && life.food?.every((f) => f > 0.4) && !errs.length, JSON.stringify({ life, page: errs }));
  await ctx.close();

  // an old save with the first fourteen, all grown up (all four places full): it opens with nobody lost, and a nest is due
  // again, with only the two new ones in it; a baby of each hatches (in the jungle, where there is room)
  const old = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const op = await old.newPage();
  const oerrs = [];
  op.on('pageerror', (e) => oerrs.push(e.message));
  const fourteen = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus', 'pachycephalosaurus', 'iguanodon', 'allosaurus', 'styracosaurus', 'diplodocus', 'corythosaurus'];
  const areas = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach', 'snow', 'snow', 'snow', 'snow', 'desert', 'desert'];
  const save = { v: 7, area: 'valley', intro: 9, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'].map((k) => [k, true])),
    unlocked: ['look', 'roarrock', 'ferns', 'beach', 'snow', 'desert', 'jungle'], stars: 0, rewards: 3, wishes: 12, playT: 900, settings: { ouch: false, poop: false },
    dinos: fourteen.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: 120 + i, area: areas[i], tricks: ['jump'] })) };
  await op.addInitScript((s) => { if (!localStorage.getItem('my-dino-save-v1')) localStorage.setItem('my-dino-save-v1', s); }, JSON.stringify(save));
  await op.goto(base + '/?autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await gameWait(op, 'window.game && game.started && game.actors.length', 60000, 100);
  const opened = await op.evaluate(() => {
    game.wishes.off = true; game._checkMeter = () => {};
    const choices = new Set(); for (let i = 0; i < 30; i++) game._eggChoices().forEach((s) => choices.add(s));
    const r = { dinos: game.save.dinos.map((d) => d.sp).join(), due: game._eggDue(), choices: [...choices].sort().join() };
    const a = game.addDino('dilophosaurus', 15), b = game.addDino('therizinosaurus', 16); // (as if hatched from that nest)
    r.babies = [a, b].map((x) => !!x && x.stage === 0 && game.save.dinos.includes(x.data));
    return r;
  });
  check('…an old save with the first fourteen grown up opens with nobody lost; a nest is due again, with only the two new ones to hatch (a baby of each hatches)',
    opened.dinos === fourteen.join() && opened.due && opened.choices === [...SPECIES4].sort().join() && opened.babies.every(Boolean) && !oerrs.length, JSON.stringify({ ...opened, page: oerrs }));
  await old.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-species4.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed = true; }; // (V=1: the numbers of a pass too)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await species4Steps({ browser, base, check });
  console.log(`species 4: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
