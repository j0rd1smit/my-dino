// Smoke steps for the four species after the first ten (December 2026): the Allosaurus (clap, the chew bone), the
// Styracosaurus (the crown that lights up, the scratching stump), the Diplodocus (the tail swish, the leaf pile) and the
// Corythosaurus (the trumpet, the blossom tree). Part of the full suite (tools/smoke.mjs calls species3Steps after species2),
// and it runs alone too:
//   node tools/smoke-species3.mjs            (BASE=http://localhost:8243 for another server)
// It opens pages of its own (the "four-more" scenario in its test slot; an old save in a fresh context). Every wait is on
// the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait } from './smoke-lib.mjs';

export const SPECIES3 = ['allosaurus', 'styracosaurus', 'diplodocus', 'corythosaurus'];
const OWN = { allosaurus: 'clap', styracosaurus: 'crown', diplodocus: 'swish', corythosaurus: 'trumpet' };
const FAV = { allosaurus: 'bone', styracosaurus: 'stump', diplodocus: 'leafpile', corythosaurus: 'blossom' };

/** ctx: { browser, base, check }. */
export async function species3Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const wait = (js, ms = 60000) => until(js, ms).then(() => true, () => false);
  await tp.goto(base + '/?try=four-more&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 4 && game.mode === "play"');
  // (a stage of its own: no gift box, no wishes, no ouches, no games; the dinosaurs stand where they are)
  await state(`(game._checkMeter = () => {}, game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)),
    game.together && (game.together.off = true), game.learning && (game.learning.nextAt = 1e9),
    window.__s3 = Object.fromEntries(${JSON.stringify(SPECIES3)}.map((sp) => [sp, game.actors.find((a) => a.data.sp === sp)])),
    game.actors.forEach((a) => { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.cool.fav = 1e4; }), 1)`);

  // all four built at every stage: in the triangle budget, dressed, their own trick first in what they learn, a voice each
  const built = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES, SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit } = await import('./src/dino/outfits.js');
    const out = { order: SPECIES_IDS.slice(10, 14), bad: [], tris: {} }; // (the four right after the first ten: two more follow them, smoke-species4)
    for (const sp of ${JSON.stringify(SPECIES3)}) for (const st of [0, 1, 2]) {
      const m = new DinoModel(sp, { seed: 5 }, st);
      for (let i = 0; i < 3; i++) m.update(1 / 30);
      let tris = 0; m.group.traverse((c) => { if (c.isMesh && c.geometry?.index && !c.userData.outfit) tris = Math.max(tris, c.geometry.index.count / 3); });
      out.tris[sp + st] = tris;
      if (tris > 6500 || tris < 2000) out.bad.push(sp + st + ' triangles ' + tris);
      applyOutfit(m, { hat: 'party', eyes: 'glasses', neck: 'scarf' }); m.update(1 / 30);
      if (!m.attachments.length) out.bad.push(sp + st + ' outfit');
      m.dispose();
    }
    out.learns = ${JSON.stringify(SPECIES3)}.map((sp) => SPECIES[sp].learns[0]);
    out.voices = ${JSON.stringify(SPECIES3)}.map((sp) => SPECIES[sp].voice);
    out.favs = ${JSON.stringify(SPECIES3)}.map((sp) => SPECIES[sp].favourite);
    return out;
  })()`);
  check('December 2026: the Allosaurus, Styracosaurus, Diplodocus and Corythosaurus come after the first ten, built at every stage in the triangle budget, dressed, each with its own trick, favourite thing and voice',
    built.order.join() === SPECIES3.join() && !built.bad.length && built.learns.join() === Object.values(OWN).join() && built.favs.join() === Object.values(FAV).join()
      && built.voices.join() === 'growl,bellow,rumble,toot' && !errs.length, JSON.stringify({ ...built, page: errs }));

  // each one's own trick in the close-up, and what it does: the Allosaurus' hands meet (clap clap), the Styracosaurus'
  // crown lights up, the Diplodocus' tail swings far to the side (a soft whoosh, never a crack), notes come out of the
  // Corythosaurus' crest
  const trick = (sp, kind) => state(`new Promise((ok) => {
    const a = window.__s3.${sp}, G = game, v = G.visit, m = a.model, V = G.camera.position.constructor, rec = { hands: 1e9, glow: 0, swing: 0, notes: 0, whoosh: 0, crack: 0 };
    const hands = () => { const f = m.legs.filter((l) => l.kind === 'fore').map((l) => l.footBone.getWorldPosition(new V())); return f.length === 2 ? f[0].distanceTo(f[1]) : 1e9; };
    const tip = () => m.group.worldToLocal(m.tail[m.tail.length - 1].getWorldPosition(new V())).x;
    const go = () => {
      const notes = G.fx.notes, sfx = G.audio.sfx;
      G.fx.notes = (...r) => { rec.notes++; return notes.apply(G.fx, r); };
      G.audio.sfx = function (n, ...r) { if (n === 'whoosh') rec.whoosh++; if (n === 'crack') rec.crack++; return sfx.call(this, n, ...r); };
      const x0 = tip(), h0 = hands();
      if (!v.trick(${JSON.stringify(kind)})) { G.fx.notes = notes; G.audio.sfx = sfx; return ok({ ...rec, refused: true }); }
      const t0 = G.time, i = setInterval(() => {
        rec.hands = Math.min(rec.hands, hands()); rec.glow = Math.max(rec.glow, m.hardMat.emissiveIntensity ?? 0);
        rec.swing = Math.max(rec.swing, Math.abs(tip() - x0) / (m.dims.length || 1));
        if (!v.trickNow || G.time > t0 + 12) { clearInterval(i); G.fx.notes = notes; G.audio.sfx = sfx;
          const r = (x) => +x.toFixed(2); ok({ ...rec, hands: r(rec.hands / Math.max(1e-3, hands())) /* (of the hands' gap at rest, after it) */, h0: r(h0), glow: r(rec.glow), swing: r(rec.swing), secs: r(G.time - t0), glowAfter: r(m.hardMat.emissiveIntensity ?? 0) }); }
      }, 40); };
    let closing = false;
    const tq = G.time, j = setInterval(() => {
      if (G.mode === 'visit' && v.actor === a) { clearInterval(j); setTimeout(go, 600); }
      else if (G.mode === 'visit' && !closing) { closing = true; G.closeVisit(); }
      else if (G.mode === 'play') { closing = false; G.openVisit(a); }
      if (G.time > tq + 30) { clearInterval(j); ok({ ...rec, refused: 'no close-up' }); }
    }, 50);
  })`);
  // (the hands themselves are measured on a model of its own, frame by frame: in the page a slow frame can step over a clap)
  const hands = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { trickPose, CLAPS } = await import('./src/dino/tricks.js'), out = {};
    for (const st of [0, 1, 2]) {
      const m = new DinoModel('allosaurus', { seed: 5 }, st), V = m.group.position.constructor, gap = () => { const f = m.legs.filter((l) => l.kind === 'fore').map((l) => l.footBone.getWorldPosition(new V())); return f[0].distanceTo(f[1]); };
      let apart = 0, shut = 1e9;
      for (let i = 0; i <= 150; i++) { const t = i / 60, P = m.pose; for (const k in P) P[k] = 0; trickPose(P, 'clap', t, {}); m.update(1 / 60); m.group.updateMatrixWorld(true);
        if (Math.abs(t - 0.2) < 0.01) apart = gap(); if (CLAPS.some((c) => Math.abs(t - c) < 0.01)) shut = Math.min(shut, gap()); }
      out[st] = +(shut / apart).toFixed(2); m.dispose();
    }
    return out;
  })()`);
  const clap = await trick('allosaurus', 'clap'), crown = await trick('styracosaurus', 'crown');
  const swish = await trick('diplodocus', 'swish'), trumpet = await trick('corythosaurus', 'trumpet');
  check('…in the close-up the Allosaurus claps (its hands meet), the Styracosaurus\' crown lights up (and goes out again), the Diplodocus swishes its tail far to the side (whoosh, no crack), notes come out of the Corythosaurus\' crest',
    [clap, crown, swish, trumpet].every((r) => !r.refused && r.secs > 2.5) && Object.values(hands).every((k) => k < 0.6) && crown.glow > 0.4 && crown.glowAfter < 0.05
      && swish.swing > 0.12 && swish.whoosh >= 2 && !swish.crack && trumpet.notes >= 3 && !errs.length, JSON.stringify({ hands, clap, crown, swish, trumpet, page: errs }));
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"');

  // their favourite things: the Allosaurus picks up its bone and gnaws it lying down (and puts it back), the Styracosaurus
  // rubs its side on the stump (it wobbles), the Diplodocus' tail sends the leaves flying, the Corythosaurus shakes the
  // blossom and sneezes. Nothing is left behind.
  const fav = (sp, id) => state(`new Promise((ok) => {
    const a = window.__s3.${sp}, G = game, it = G.decor.list.find((o) => o.id === '${id}'), v0 = G.favourites.visits;
    // (a statue near the thing or on the way blocked the walk now and then: the Allosaurus, left lying where it gnawed its
    // bone, stood at the stump; #168. Each of the others stands still on the free spot farthest from the thing, the way
    // there and each other)
    const keep = [it.pos.clone(), it.pos.clone().setZ(it.pos.z + 1.25), it.pos.clone().setZ(it.pos.z + 2.5)];
    for (const o of G.actors) if (o !== a) {
      o.stop(); o.setState('idle'); o.idleFor = 1e4; o.cool.fav = 1e4;
      let best = null, bd = -1;
      for (let x = -8; x <= 8; x += 1) for (let z = -6; z <= 6; z += 1) {
        const p = o.pos.clone().set(x, 0, z); G.world.clamp(p, o.radius + 0.4);
        const d = Math.min(...keep.map((k) => Math.hypot(k.x - p.x, k.z - p.z)));
        if (d > bd) { bd = d; best = p; }
      }
      o.pos.copy(best); keep.push(best.clone());
    }
    // (it starts 2.5 m in front of its thing: this step is about the act, not the way there; a friend standing still as a
    // statue on the straight line made the walk give up after 16 s, as it is meant to, and the next try is a minute later)
    a.stop(); a.setState('idle'); a.pos.set(it.pos.x, 0, it.pos.z + 2.5); G.world.clamp(a.pos, a.radius + 0.2); a.favNow = true; a.cool.fav = 0;
    const burst = G.fx.burst, seen = { fav: false, bone: false, held: false, crouch: 0, wob: 0, swish: 0, leaves: 0, shake: 0, achoo: false };
    G.fx.burst = function (kind, p, n, o) { if (a.state === 'fav' && kind === 'crumb') seen.leaves += n; return burst.call(this, kind, p, n, o); }; // (bark, leaves, petals)
    const went = G.favourites.go(a), t0 = G.time;
    const i = setInterval(() => {
      if (a.state === 'fav') { seen.fav = true; seen.wob = Math.max(seen.wob, it.wob); seen.crouch = Math.max(seen.crouch, a.model.pose.crouch ?? 0); seen.swish = Math.max(seen.swish, Math.abs(a.model.pose.swish ?? 0)); seen.shake = Math.max(seen.shake, it.obj.userData.shake ?? 0); }
      if (a.fav?.bone) seen.bone = true;
      if (it.obj.userData.held) seen.held = true;
      if (a.emote && a.emoteName === 'achoo') seen.achoo = true;
      if (a.state !== seen.st) { seen.st = a.state; (seen.trace ??= []).push([+(G.time - t0).toFixed(1), a.state, +a.pos.x.toFixed(1), +a.pos.z.toFixed(1), a.frozen ? 'frozen' : '']); }
      seen.last = [a.state, +a.pos.x.toFixed(2), +a.pos.z.toFixed(2), a.fav?.spot ? [+a.fav.spot.x.toFixed(2), +a.fav.spot.z.toFixed(2)] : null, [+it.pos.x.toFixed(2), +it.pos.z.toFixed(2)]]; // (where it got stuck, if it did)
      if (G.favourites.visits > v0 || G.time > t0 + 60) { clearInterval(i); G.fx.burst = burst; let props = 0; G.scene.traverse((o) => { if (o.userData?.own) props++; });
        a.cool.fav = 1e4; const r = (x) => +x.toFixed(2);
        ok({ went: !!went, ...seen, wob: r(seen.wob), crouch: r(seen.crouch), swish: r(seen.swish), shake: r(seen.shake), done: G.favourites.visits > v0, props, heldAfter: !!it.obj.userData.held, secs: r(G.time - t0) }); }
    }, 50);
  })`);
  const bone = await fav('allosaurus', 'bone'), stump = await fav('styracosaurus', 'stump');
  const leaves = await fav('diplodocus', 'leafpile'), blossom = await fav('corythosaurus', 'blossom');
  check('…at its chew bone the Allosaurus picks it up and gnaws it lying down, then puts it back (nothing left behind)',
    bone.went && bone.done && bone.bone && bone.held && bone.crouch > 0.8 && !bone.heldAfter && bone.props === 0 && !errs.length, JSON.stringify({ bone, page: errs }));
  check('…the Styracosaurus rubs its side on the stump (it wobbles, bark flies); the Diplodocus swishes its tail through the leaf pile (leaves fly); the Corythosaurus shakes its blossom tree (petals fall) and sneezes',
    [stump, leaves, blossom].every((r) => r.went && r.done && r.props === 0) && stump.wob > 0.1 && stump.leaves > 0 && leaves.swish > 0.6 && leaves.leaves >= 30 && blossom.shake > 0.5 && blossom.leaves >= 20 && blossom.achoo && !errs.length,
    JSON.stringify({ stump, leaves, blossom, page: errs }));

  // the seesaw: the two of the four that are most alike in size ride it together, and their feet stay out of the grass
  const ride = await state(`new Promise(async (ok) => {
    const G = game, T = G.together, { seesawSimilar } = await import('./src/dino/together.js'), A = Object.values(window.__s3);
    let pair = null; for (let i = 0; i < A.length && !pair; i++) for (let j = i + 1; j < A.length && !pair; j++) if (seesawSimilar(A[i], A[j])) pair = [A[i], A[j]];
    if (!pair) return ok({ pair: null });
    T.off = false; T.K = 1; for (const a of A) { a.stop(); a.setState(pair.includes(a) ? 'idle' : 'sleep'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; }
    let g = null; const st0 = T.start.bind(T); T.start = (...r) => { const x = st0(...r); if (x?.kind === 'seesaw') g = x; return x; };
    G.useItem('seesaw');
    const t0 = G.time, rec = { sat: 0, feet: 1e9 };
    const i = setInterval(() => {
      const s = G.items.seesaw ?? G.items.seesaws?.[0];
      if (s?.ride) for (const r of s.ride) if (r && !r.on) { rec.sat = Math.max(rec.sat, s.ride.filter((q) => q && !q.on).length); const lo = r.a.model.boneWorld('hips', new (G.camera.position.constructor)()).y; rec.feet = Math.min(rec.feet, lo); }
      const rides = g?.log?.filter((x) => x === 'ride').length ?? 0;
      if ((g && (g.done || rides >= 2)) || G.time > t0 + 120) { clearInterval(i); T.start = st0; T.end?.('test'); T.off = true; for (const a of A) a.setState('idle');
        ok({ pair: pair.map((a) => a.data.sp), started: !!g, rides, sat: rec.sat, hipsLow: +rec.feet.toFixed(2), secs: +(G.time - t0).toFixed(1) }); }
    }, 100);
  })`);
  check('…two of them ride the seesaw together, both seated in a tub (their hips above the grass)',
    ride.pair && ride.started && ride.rides >= 1 && ride.sat === 2 && ride.hipsLow > 0.05 && !errs.length, JSON.stringify({ ride, page: errs }));
  await ctx.close();

  // an old save with the first ten, all grown up: it opens with nobody lost, and a nest is due again, with only the four new ones in it
  const old = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const op = await old.newPage();
  const oerrs = [];
  op.on('pageerror', (e) => oerrs.push(e.message));
  const ten = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus', 'pachycephalosaurus', 'iguanodon'];
  const areas = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach', 'snow', 'snow'];
  const save = { v: 5, area: 'valley', intro: 9, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'].map((k) => [k, true])),
    unlocked: ['look', 'roarrock', 'ferns', 'beach', 'snow'], stars: 0, rewards: 3, wishes: 12, playT: 900, settings: { ouch: false, poop: false },
    dinos: ten.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: 120 + i, area: areas[i], tricks: ['jump'] })) };
  await op.addInitScript((s) => { if (!localStorage.getItem('my-dino-save-v1')) localStorage.setItem('my-dino-save-v1', s); }, JSON.stringify(save));
  await op.goto(base + '/?autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await gameWait(op, 'window.game && game.started && game.actors.length', 60000, 100);
  const opened = await op.evaluate(async () => {
    const later = (await import('./src/dino/species.js')).SPECIES_IDS.slice(10); // (these four and the two after them, smoke-species4)
    game.wishes.off = true; game._checkMeter = () => {};
    const choices = new Set(); for (let i = 0; i < 40; i++) game._eggChoices().forEach((s) => choices.add(s));
    const r = { dinos: game.save.dinos.map((d) => d.sp).join(), due: game._eggDue(), choices: [...choices].sort().join(), later: later.slice().sort().join() };
    const a = game.addDino('diplodocus', 11); // (as if hatched from that nest)
    r.baby = !!a && a.stage === 0 && game.actors.includes(a);
    return r;
  });
  check('…an old save with the first ten grown up opens with nobody lost; a nest is due again, with only the later species to hatch, these four among them (a baby Diplodocus hatches)',
    opened.dinos === ten.join() && opened.due && opened.choices === opened.later && SPECIES3.every((sp) => opened.later.includes(sp)) && opened.baby && !oerrs.length, JSON.stringify({ ...opened, page: oerrs }));
  await old.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-species3.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed = true; }; // (V=1: the numbers of a pass too)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await species3Steps({ browser, base, check });
  console.log(`species 3: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
