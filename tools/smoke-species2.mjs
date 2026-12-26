// Smoke steps for the two species after the first eight (#111): the Pachycephalosaurus (a round dome, the bonk) and the
// Iguanodon (the thumb spikes, two thumbs up), with their favourite things (the round stone, the heap of cones). Part of the
// full suite (tools/smoke.mjs calls species2Steps after the third block), and it runs alone too:
//   node tools/smoke-species2.mjs            (BASE=http://localhost:8243 for another server)
// It opens pages of its own (the "new-species" scenario in its test slot; an old save in a fresh context). Every wait is on
// the game's own clock (game.time), never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

export const SPECIES2 = ['pachycephalosaurus', 'iguanodon'];

/** ctx: { browser, base, check }. */
export async function species2Steps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); // (CPU=4: as on a slow machine)
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const wait = (js, ms = 60000) => until(js, ms).then(() => true, () => false);
  await tp.goto(base + '/?try=new-species&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 4 && game.mode === "play"');
  // (a stage of its own: no gift box, no wishes, no ouches; the dinosaurs stand where the steps put them)
  await state(`(game._checkMeter = () => {}, game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)),
    window.__s2 = { P: game.actors.find((a) => a.data.sp === 'pachycephalosaurus' && a.stage === 2), I: game.actors.find((a) => a.data.sp === 'iguanodon' && a.stage === 2) },
    game.actors.forEach((a) => { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.cool.fav = 1e4; }), 1)`);

  // both built at every stage: in the triangle budget, plant-eaters without teeth, a dome with the hat on top of it, a thumb spike on each hand
  const built = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { SPECIES, SPECIES_IDS } = await import('./src/dino/species.js'), { applyOutfit } = await import('./src/dino/outfits.js');
    const out = { order: SPECIES_IDS.slice(8, 10), bad: [] }; // (the two right after the first eight: four more follow them, smoke-species3)
    for (const sp of ${JSON.stringify(SPECIES2)}) for (const st of [0, 1, 2]) {
      const m = new DinoModel(sp, { seed: 5 }, st);
      for (let i = 0; i < 3; i++) m.update(1 / 30);
      let tris = 0; m.group.traverse((c) => { if (c.isMesh && c.geometry?.index && !c.userData.outfit) tris = Math.max(tris, c.geometry.index.count / 3); });
      if (tris > 6000 || tris < 2000) out.bad.push(sp + st + ' triangles ' + tris);
      if (SPECIES[sp].head.teeth) out.bad.push(sp + ' has teeth');
      const H = m.built.anchors.hat, dome = SPECIES[sp].extras?.find((e) => e.type === 'dome');
      if (sp === 'pachycephalosaurus' && !(dome && H.crown(0) > H.top)) out.bad.push(sp + st + ' hat not on the dome');
      if (sp === 'iguanodon' && !SPECIES[sp].fore?.foot?.thumb) out.bad.push('no thumb');
      applyOutfit(m, { hat: 'party', eyes: 'glasses', neck: 'scarf' }); m.update(1 / 30);
      m.group.updateMatrixWorld(true);
      if (!m.attachments.length) out.bad.push(sp + st + ' outfit');
      m.dispose();
    }
    out.voices = ${JSON.stringify(SPECIES2)}.map((sp) => SPECIES[sp].voice);
    return out;
  })()`);
  check('#111: the Pachycephalosaurus and the Iguanodon come after the first eight, built at every stage in the triangle budget, no teeth, dressed (the hat on the dome)',
    built.order.join() === SPECIES2.join() && !built.bad.length && built.voices.join() === 'hoot,moo' && !errs.length, JSON.stringify({ ...built, page: errs }));

  // the Iguanodon's thumb spikes (#111 review): standing they stand up at the wrists like little horns, never crossing into a
  // white X between the front feet; in the paw (the camera-side hand) and the two thumbs up they point at the sky. Measured
  // through the bones: the spike's base and tip (the hard vertices skinned to the forearm alone), in the dinosaur's frame.
  const spikes = await state(`(async () => {
    const { DinoModel } = await import('./src/dino/model.js'), { trickPose } = await import('./src/dino/tricks.js');
    const out = { bad: [], up: {} };
    for (const st of [0, 1, 2]) for (const [pose, t] of [['stand', 0.5], ['paw', 1.6], ['thumbs', 1.6]]) {
      const m = new DinoModel('iguanodon', { seed: 5 }, st);
      for (let i = 0; i < Math.round(t * 60); i++) { const P = m.pose; for (const k in P) P[k] = 0; if (pose !== 'stand') trickPose(P, pose, i / 60, {}); m.update(1 / 60); }
      m.group.updateMatrixWorld(true);
      const g = m.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, V = m.group.position.constructor, hard = new Set();
      for (const gr of g.groups) if (gr.materialIndex === 1) for (let i = gr.start; i < gr.start + gr.count; i++) hard.add(g.index.getX(i));
      const at = (i) => m.group.worldToLocal(m.mesh.localToWorld(m.mesh.getVertexPosition(i, new V())));
      const spikes = m.legs.filter((L) => L.kind === 'fore').map((L) => {
        const bi = m.bones.indexOf(L.bones[L.bones.length - 1]), vs = [...hard].filter((i) => si.getX(i) === bi && sw.getX(i) > 0.99);
        const rest = vs.map((i) => new V().fromBufferAttribute(g.attributes.position, i)), mid = rest.reduce((a, q) => a.add(q), new V()).multiplyScalar(1 / rest.length);
        let k = 0; rest.forEach((q, j) => { if (q.distanceTo(mid) > rest[k].distanceTo(mid)) k = j; });
        const tip = at(vs[k]), base = vs.map(at).reduce((a, q) => a.add(q), new V()).multiplyScalar(1 / vs.length);
        return { side: L.side, tip, dir: tip.clone().sub(base).normalize() };
      });
      const r = (x) => +x.toFixed(2);
      out.up[pose + st] = spikes.map((q) => r(q.dir.y));
      if (spikes.length !== 2) out.bad.push(pose + st + ' spikes ' + spikes.length);
      else if (pose === 'stand' && !spikes.every((q) => q.dir.y > 0.6 && Math.sign(q.tip.x) === Math.sign(q.side))) out.bad.push('stand' + st + ' crossed or not up');
      else if (pose === 'paw' && !(spikes.find((q) => q.side === m.pawPose.side).dir.y > 0.8)) out.bad.push('paw' + st + ' not at the sky');
      else if (pose === 'thumbs' && !spikes.every((q) => q.dir.y > 0.8)) out.bad.push('thumbs' + st + ' not at the sky');
      m.dispose();
    }
    return out;
  })()`);
  check('…the Iguanodon\'s thumb spikes stand up at its wrists (never crossed), and point at the sky in the paw and the two thumbs up',
    !spikes.bad.length && !errs.length, JSON.stringify({ ...spikes, page: errs }));

  // they walk: each of the four sets off to a spot 2 m away and covers most of it, walking (game time; where it ends up
  // does not matter: a friend in the way is walked round)
  const walked = await state(`new Promise((ok) => {
    const V = game.camera.position.constructor, list = game.actors.map((a) => { const p = game.world.clamp(new V(a.pos.x > 0 ? a.pos.x - 2.2 : a.pos.x + 2.2, 0, a.pos.z), 1); a.goTo(p, { then: () => { a.setState('idle'); a.idleFor = 1e4; } }); return { a, from: a.pos.clone(), far: 0, walk: false }; });
    const t0 = game.time, i = setInterval(() => {
      for (const r of list) { r.far = Math.max(r.far, r.a.pos.distanceTo(r.from)); if (r.a.state === 'walk' || r.a.state === 'run') r.walk = true; }
      const done = list.every((r) => r.far > 1.2 && r.walk);
      if (done || game.time > t0 + 40) { clearInterval(i); ok({ done, moved: list.map((r) => +r.far.toFixed(1)), walk: list.map((r) => r.walk), secs: +(game.time - t0).toFixed(1) }); }
    }, 100);
  })`);
  check('…they walk across the park, babies and grown-ups', walked.done, JSON.stringify(walked));

  // the close-up: the Pachycephalosaurus' bow and sit, its bonk (a ball pops up, the dome sends it up high, it goes again);
  // the Iguanodon's paw and two thumbs up (both front feet up high, a sparkle at each)
  const trick = (who, kind) => state(`new Promise((ok) => {
    const a = window.__s2.${who}, G = game, v = G.visit, rec = { up: 0, ball: false, hipsDown: 0, feet: 0 };
    const leg = a.model.legs.find((l) => l.kind === 'fore' || l.kind === 'arm'), y0 = a.model.boneWorld('hips', new (G.camera.position.constructor)()).y;
    const go = () => { if (!v.trick(${JSON.stringify(kind)})) return ok({ ...rec, refused: true }); const t0 = G.time;
      const i = setInterval(() => {
        const B = a.trickBall; if (B) { rec.ball = true; rec.up = Math.max(rec.up, B.mesh.position.y); }
        rec.hipsDown = Math.max(rec.hipsDown, y0 - a.model.boneWorld('hips', new (G.camera.position.constructor)()).y);
        const feet = a.model.legs.filter((l) => l.kind === 'fore' || l.kind === 'arm').map((l) => l.footBone.getWorldPosition(new (G.camera.position.constructor)()).y);
        rec.feet = Math.max(rec.feet, Math.min(...feet));
        if (!v.trickNow || G.time > t0 + 12) { clearInterval(i); ok({ ...rec, secs: +(G.time - t0).toFixed(1), left: !!a.trickBall, kind: ${JSON.stringify(kind)} }); }
      }, 50); };
    // (another one's close-up: closed first; then this one's, and a moment to settle)
    let closing = false;
    const tq = G.time, j = setInterval(() => {
      if (G.mode === 'visit' && v.actor === a) { clearInterval(j); setTimeout(go, 600); }
      else if (G.mode === 'visit' && !closing) { closing = true; G.closeVisit(); }
      else if (G.mode === 'play') { closing = false; G.openVisit(a); }
      if (G.time > tq + 30) { clearInterval(j); ok({ ...rec, refused: 'no close-up' }); }
    }, 50);
  })`);
  const known = await state('JSON.stringify([window.__s2.P, window.__s2.I].map((a) => a.data.tricks))');
  const bow = await trick('P', 'bow'), sit = await trick('P', 'sit'), bonk = await trick('P', 'bonk');
  const H = await state('window.__s2.P.model.dims.height * window.__s2.P.model.scale');
  check('…in the close-up the Pachycephalosaurus bows, sits, and bonks a ball up high with its dome (the ball goes again afterwards)',
    !bow.refused && bow.secs > 2 && sit.hipsDown > 0.1 && bonk.ball && bonk.up > H && !bonk.left && !errs.length, JSON.stringify({ known, bow, sit, bonk, H: +H.toFixed(2), page: errs }));
  const paw = await trick('I', 'paw'), thumbs = await trick('I', 'thumbs');
  const legLen = await state('(() => { const a = window.__s2.I, s = a.model.scale; return +(a.model.restHipY * s).toFixed(2); })()');
  check('…the Iguanodon gives a paw and two thumbs up: both front feet up high at once',
    !paw.refused && paw.secs > 2 && thumbs.feet > Math.max(0.3, legLen * 0.6) && !errs.length, JSON.stringify({ paw, thumbs, legLen, page: errs }));
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"');

  // their favourite things: the Pachycephalosaurus bonks its stone (it rocks), the Iguanodon stamps a cone open and eats the nuts (the cone goes)
  const fav = (who, id) => state(`new Promise((ok) => {
    const a = window.__s2.${who}, G = game, it = G.decor.list.find((o) => o.id === '${id}'), v0 = G.favourites.visits, r0 = it.obj.userData.rocks ?? 0, food0 = a.data.needs.food;
    a.stop(); a.setState('idle'); a.favNow = true; a.cool.fav = 0;
    const went = G.favourites.go(a), t0 = G.time, seen = { fav: false, cone: false };
    const i = setInterval(() => {
      if (a.state === 'fav') seen.fav = true;
      if (a.fav?.cone) seen.cone = true;
      if (G.favourites.visits > v0 || G.time > t0 + 45) { clearInterval(i); let props = 0; G.scene.traverse((o) => { if (o.userData?.own) props++; });
        a.cool.fav = 1e4; ok({ went, ...seen, done: G.favourites.visits > v0, rocks: (it.obj.userData.rocks ?? 0) - r0, ate: +(a.data.needs.food - food0).toFixed(2), props, secs: +(G.time - t0).toFixed(1) }); }
    }, 100);
  })`);
  const stone = await fav('P', 'bonkstone'), cones = await fav('I', 'cones');
  check('…the Pachycephalosaurus goes to its round stone and bonks it: the stone rocks; the Iguanodon cracks a cone with a stamp and eats the nuts (nothing left behind)',
    stone.went && stone.done && stone.rocks >= 1 && cones.went && cones.done && cones.cone && cones.ate > 0 && cones.props === 0 && !errs.length, JSON.stringify({ stone, cones, page: errs }));

  // the ball thrown to the Pachycephalosaurus: its kick is a bonk with the dome
  const ball = await state(`new Promise((ok) => {
    const a = window.__s2.P, G = game; G.ballChoice = { moves: ['kick'], end: 'leave', cap: 60 };
    for (const o of G.actors) if (o !== a) { o.stop(); o.setState('sleep'); }
    // (in the open, a little left of the middle: a ball that rolled against the fence is given up after 12 s, by design,
    // and that is not what this step is about; seen once after the gift-ladder reorder, the bonk never came)
    a.stop(); a.setState('idle'); a.idleFor = 30; a.pos.set(-1, 0, 0.6); G.world.clamp(a.pos, a.radius + 0.3);
    const V = G.camera.position.constructor; G.items.spawnBall(new V(a.pos.x + 1.2, 0, a.pos.z + 0.4)); const b = G.items.balls[0];
    G.items.throwBall(0, -1, 2, 1, a);
    const t0 = G.time, rec = { bonk: false, log: null, up: 0 };
    const i = setInterval(() => { if (a.bp?.phase === 'bonk') rec.bonk = true; if (a.bp) rec.log = a.bp.log; if (rec.bonk) rec.up = Math.max(rec.up, b.pos.y);
      if ((rec.log && a.state !== 'ballplay' && a.state !== 'fetchball') || G.time > t0 + 60) { clearInterval(i); G.ballChoice = null; for (const o of G.actors) if (o !== a) o.setState('idle'); ok({ ...rec, up: +rec.up.toFixed(2), st: a.state, secs: +(G.time - t0).toFixed(1) }); } }, 50);
  })`);
  check('…a ball thrown to the Pachycephalosaurus: it lowers its dome and bonks it away', ball.bonk && ball.log?.includes('kick') && ball.up > 0.32 && /* (off the grass: the ball is 0.22 m round) */ !errs.length, JSON.stringify({ ...ball, page: errs }));
  await ctx.close();

  // an old save with the first eight, all grown up: it opens with nobody lost, and a nest is due again, with only the two new ones in it
  const old = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const op = await old.newPage();
  const oerrs = [];
  op.on('pageerror', (e) => oerrs.push(e.message));
  const eight = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus'];
  const areas = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach'];
  const save = { v: 5, area: 'valley', intro: 9, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'].map((k) => [k, true])),
    unlocked: ['look', 'roarrock', 'ferns'], stars: 0, rewards: 3, wishes: 12, playT: 900, settings: { ouch: false, poop: false },
    dinos: eight.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: 90 + i, area: areas[i], tricks: ['jump'] })) };
  await op.addInitScript((s) => { if (!localStorage.getItem('my-dino-save-v1')) localStorage.setItem('my-dino-save-v1', s); }, JSON.stringify(save));
  await op.goto(base + '/?autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await gameWait(op, 'window.game && game.started && game.actors.length', 60000, 100);
  const opened = await op.evaluate(async () => {
    const later = (await import('./src/dino/species.js')).SPECIES_IDS.slice(8); // (the two of #111 and the four after them)
    game.wishes.off = true; game._checkMeter = () => {};
    const choices = new Set(); for (let i = 0; i < 40; i++) game._eggChoices().forEach((s) => choices.add(s));
    const r = { dinos: game.save.dinos.map((d) => d.sp).join(), due: game._eggDue(), choices: [...choices].sort().join(), later: later.slice().sort().join() };
    const a = game.addDino('iguanodon', 9); // (as if hatched from that nest)
    r.baby = !!a && a.stage === 0 && game.actors.includes(a);
    return r;
  });
  check('…an old save with the first eight grown up opens with nobody lost; a nest is due again, with only the later species to hatch (the two of #111 among them)',
    opened.dinos === eight.join() && opened.due && opened.choices === opened.later && opened.later.includes('iguanodon') && opened.later.includes('pachycephalosaurus') && opened.baby && !oerrs.length, JSON.stringify({ ...opened, page: oerrs }));
  await old.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-species2.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await species2Steps({ browser, base, check });
  console.log(`species 2: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
