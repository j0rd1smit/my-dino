// The hide-and-seek spike (#176, notes/games/hide.md): the spots of each place, and how much of each species shows behind
// each spot with the placement rule of src/scenes/games/hide.js. Server running (npm start); writes screenshots and a JSON
// of every measurement into OUT (default /tmp/hide-spike).
//   OUT=/tmp/x BASE=http://localhost:8123 node tools/hide-spike.mjs [w h tag] [places,comma,separated] [quick]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = process.env.OUT || '/tmp/hide-spike';
const BASE = process.env.BASE || 'http://localhost:8123';
fs.mkdirSync(OUT, { recursive: true });
const W = +(process.argv[2] || 1180), H = +(process.argv[3] || 820), TAG = process.argv[4] || 'tablet';
const PLACES = (process.argv[5] || 'valley').split(',');
const QUICK = process.argv[6] === 'quick';
await (async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await p.goto(BASE + '/?try=games&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0');
  await p.waitForFunction('window.game && game.started && game.mode === "play" && game.actors.length === 3', null, { timeout: 90000 });
  await p.evaluate(() => { game._checkMeter = () => {}; game.wishes.off = true; game.together.off = true; if (game.present) { game.present.obj?.removeFromParent?.(); } });
  const all = {};
  for (const place of PLACES) {
    const res = await p.evaluate(async ({ place, QUICK }) => {
      const H = await import('/src/scenes/games/hide.js');
      const { DinoModel } = await import('/src/dino/model.js');
      const { SPECIES_IDS } = await import('/src/dino/species.js');
      const G = game;
      G.world.setTheme(place);
      G.world.resetZoom();
      for (const a of G.actors) a.model.group.visible = false;
      for (const o of G.scene.children) if (o.userData?.isPresent) o.visible = false;
      if (G.present?.mesh) G.present.mesh.visible = false;
      if (G.present?.obj) G.present.obj.visible = false;
      await new Promise((r) => setTimeout(r, 600));
      // (the camera eases: put it where it is going)
      G.world.camPos.copy(G.world.camBase); G.world.camLookCur.copy(G.world.camLook); G.world.update(0.016); G.camera.updateMatrixWorld();
      window.__props?.forEach((o) => o.removeFromParent());
      const { real, props } = H.gatherSpots(G, (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })());
      window.__props = [];
      for (const s of props) {
        const o = H.makeProp(s.kind, place, window.__props.length + 1);
        const d = (() => { const c = G.camera.position, dx = s.pos.x - c.x, dz = s.pos.z - c.z, l = Math.hypot(dx, dz); return { x: dx / l, z: dz / l }; })();
        o.position.copy(s.pos); o.rotation.y = Math.atan2(d.x, d.z);
        G.scene.add(o); s.obj = o; window.__props.push(o);
      }
      const spots = [...real, ...props];
      window.__spots = spots;
      const list = spots.map((s, i) => ({ i, kind: s.kind, src: s.src, x: +s.pos.x.toFixed(1), z: +s.pos.z.toFixed(1), h: +s.h.toFixed(2), r: +s.r.toFixed(2) }));
      const rows = [];
      const sps = QUICK ? ['trex', 'triceratops', 'brachiosaurus', 'ankylosaurus', 'velociraptor', 'diplodocus'] : SPECIES_IDS;
      const t0 = performance.now();
      for (const sp of sps) for (const st of [0, 2]) {
        const m = new DinoModel(sp, { seed: 3 }, st);
        G.scene.add(m.group);
        const body = { model: m, set: (x, z, hd) => { m.group.position.set(x, 0, z); m.group.rotation.y = hd; m.group.updateMatrixWorld(true); } };
        for (const s of spots) {
          const stand = H.placeBehind(G, body, s, { show: 0.2, crouch: 0, samples: 1 });
          const lie = H.placeBehind(G, body, s, { show: 0.2, crouch: 1, samples: 1 });
          const r0 = H.placeBehind(G, body, s, { show: 0.2, crouch: 1, samples: QUICK ? 7 : 9 });
          const r2 = H.placeBehind(G, body, s, { show: 0.12, crouch: 1, samples: QUICK ? 7 : 9 });
          rows.push({ sp, st, spot: s === undefined ? -1 : spots.indexOf(s), stand: +stand.f.toFixed(3), lie: +lie.f.toFixed(3), f0: +r0.f.toFixed(3), px0: +(r0.px * 1e4).toFixed(1), ok0: r0.ok, f2: +r2.f.toFixed(3), ok2: r2.ok, px2: +(r2.px * 1e4).toFixed(1) });
        }
        G.scene.remove(m.group); m.dispose();
      }
      return { list, rows, ms: Math.round(performance.now() - t0) };
    }, { place, QUICK });
    all[place] = res;
    console.log(place, 'spots', res.list.length, 'real', res.list.filter((s) => s.src !== 'prop').length, 'ms', res.ms);
    // the spots, numbered, for the owner
    await p.evaluate(() => {
      document.querySelectorAll('.spotlbl').forEach((e) => e.remove());
      game.hud.root.style.visibility = 'hidden';
      for (const [i, s] of window.__spots.entries()) {
        const v = s.pos.clone().setY(s.h + 0.15).project(game.camera);
        const e = document.createElement('div'); e.className = 'spotlbl'; e.textContent = i;
        Object.assign(e.style, { position: 'fixed', left: `${(v.x + 1) / 2 * innerWidth - 13}px`, top: `${(1 - v.y) / 2 * innerHeight - 26}px`, width: '26px', height: '26px', borderRadius: '13px', background: s.src === 'prop' ? '#ff4fa0' : '#2f8fff', color: '#fff', font: 'bold 16px sans-serif', textAlign: 'center', lineHeight: '26px', zIndex: 99 });
        document.body.append(e);
      }
    });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${OUT}/spots-${place}-${TAG}.png` });
    await p.evaluate(() => document.querySelectorAll('.spotlbl').forEach((e) => e.remove()));
    // several species in several spots: three of a kind hidden at once (the level-0 rule), as the game would place them
    const shots = QUICK ? [['trex', 2], ['brachiosaurus', 2], ['velociraptor', 0]] : [['trex', 2], ['trex', 0], ['triceratops', 2], ['brachiosaurus', 2], ['brachiosaurus', 0], ['ankylosaurus', 2], ['stegosaurus', 0], ['parasaurolophus', 2], ['diplodocus', 2], ['velociraptor', 0], ['spinosaurus', 2], ['pachycephalosaurus', 0]];
    for (const [sp, st] of shots) {
      const info = await p.evaluate(async ({ sp, st }) => {
        const H = await import('/src/scenes/games/hide.js');
        const { DinoModel } = await import('/src/dino/model.js');
        const G = game, spots = window.__spots;
        (window.__shown ?? []).forEach((m) => { G.scene.remove(m.group); m.dispose(); });
        window.__shown = [];
        // three spots that fit it best (as the game picks)
        const out = [];
        const tries = spots.map((s, i) => ({ s, i }));
        const placed = [];
        for (const { s, i } of tries) {
          const m = new DinoModel(sp, { seed: 3 + i }, st);
          G.scene.add(m.group);
          const body = { model: m, set: (x, z, hd) => { m.group.position.set(x, 0, z); m.group.rotation.y = hd; m.group.updateMatrixWorld(true); } };
          const r = H.placeBehind(G, body, s, { show: 0.2, side: i % 2 ? 1 : -1 });
          placed.push({ m, r, i, s });
          m.group.visible = false;
        }
        const good = placed.filter((x) => x.r.ok).sort((a, b) => Math.abs(a.r.f - 0.2) - Math.abs(b.r.f - 0.2));
        // spread: pick three different spots far apart on screen
        const pick = [];
        for (const g of good) { if (pick.length >= 3) break; if (pick.every((q) => Math.hypot(q.s.pos.x - g.s.pos.x, q.s.pos.z - g.s.pos.z) > 2.5)) pick.push(g); }
        for (const x of placed) { if (pick.includes(x)) { x.m.group.visible = true; window.__shown.push(x.m); } else { G.scene.remove(x.m.group); x.m.dispose(); } }
        // put them back where the rule said (the later measurements moved nothing, but be sure)
        for (const x of pick) { x.m.group.position.set(x.r.x, 0, x.r.z); x.m.group.rotation.y = x.r.heading; }
        return pick.map((x) => ({ spot: x.i, kind: x.s.kind, f: +x.r.f.toFixed(2) }));
      }, { sp, st });
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${OUT}/hidden-${place}-${sp}-${st ? 'grown' : 'baby'}-${TAG}.png` });
      console.log('  shot', sp, st, JSON.stringify(info));
    }
    await p.evaluate(() => { (window.__shown ?? []).forEach((m) => { game.scene.remove(m.group); m.dispose(); }); window.__shown = []; });
  }
  fs.writeFileSync(`${OUT}/spike-${TAG}-${PLACES.join('_')}${QUICK ? '-quick' : ''}.json`, JSON.stringify(all));
  await b.close();
})();
