// The friend at the games table (#188): its face is big enough to read and never cut at rest, and its head stays in its
// box (the column on the left, or a tablet's band across the top: all four edges) through a cheer, a hop and the 6.6 s of
// sad when he wins, the moments the games are about (reviews of play test 3: framed only at rest, a raptor's head left
// the picture at every cheer; with room only above, a sad Brachiosaurus's head sank behind the table; a sad Diplodocus's
// long neck swung its head out of the column, and more so after its glance at his pile; a crest tipped out of it). The
// species the reviews found worst, on a phone held sideways, a tablet sideways (1280 × 800: the narrowest column) and a
// tablet held upright. (Most faces take about 40 % of the column, less in a tablet's short band: notes/games/playtest-3.md.
// The smallest are a baby raptor's small head, held back by the camera's gap to its snout, and a grown Stegosaurus or
// Brachiosaurus in a tablet's band (about 15 %), held back by the room for a hop and a droop. Hence the floor of 14 %.)
// Who is it plays three more (#200): its armour mime, a swish (the whole body swung: a grown Diplodocus or Stegosaurus kept
// none of its head in the column on a phone), and its sniff at the dig (the head dipped behind the table) stay in like the
// others; its "found it!", a spin, is a whole turn, so its head may leave for a moment of it but is back by its end.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { readFileSync } from 'node:fs';
hushConsole();
const THREE = await import('../../src/three.js');
const { expandLadder } = await import('../../src/ladder.js');
const sc = JSON.parse(readFileSync(new URL('../../dev/scenarios.json', import.meta.url), 'utf8')).find((x) => x.id === 'games');
const rows = [];
for (const [w, h] of [[844, 390], [1280, 800], [820, 1180]]) for (const [sp, xp] of [['velociraptor', 5], ['stegosaurus', 130], ['dilophosaurus', 130], ['diplodocus', 5], ['diplodocus', 130], ['brachiosaurus', 130], ['spinosaurus', 130]]) {
  const save = JSON.parse(JSON.stringify(sc.save));
  save.dinos = [{ id: 1, sp, seed: 3, xp, area: 'valley' }];
  save.unlocked = expandLadder(save.unlocked);
  const H = await makeGame({ save, seed: 1, w, h, params: 'calm=weather,games&still=0&slot=try&labs=games' });
  const { G, step } = H; H.settle(); G._checkMeter = () => {}; G.wishes.off = true; step(0.5);
  const a = G.actors[0];
  if (!G.openTable(a, 'park')) { rows.push({ sp, w, err: 'no table' }); continue; }
  step(2.5); G.table.frame(); step(0.5);
  const B = G.table._box(), bw = B.x1 - B.x0, bh = B.y1 - B.y0, cam = G.camera;
  const m = a.model, g = m.built.geometry, mesh = m.mesh, v = new THREE.Vector3();
  const I = g.attributes.skinIndex, Wt = g.attributes.skinWeight, hd = [m.built.B.head, m.built.B.jaw], head = [];
  for (let i = 0; i < g.attributes.position.count; i++) { let ww = 0; for (let k = 0; k < 4; k++) if (hd.includes(I.getComponent(i, k))) ww += Wt.getComponent(i, k); if (ww >= 0.6) head.push(i); }
  const look = () => {
    mesh.updateMatrixWorld(true); mesh.skeleton?.update?.(); cam.updateMatrixWorld(true);
    let inn = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, near = 1e9;
    for (const i of head) {
      mesh.getVertexPosition(i, v); mesh.localToWorld(v); near = Math.min(near, v.distanceTo(cam.position)); v.project(cam);
      const x = (v.x + 1) / 2, y = (1 - v.y) / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (y >= B.y0 - 0.005 && y <= B.y1 + 0.005 && x >= B.x0 - 0.005 && x <= B.x1 + 0.005) inn++;
    }
    return { share: inn / head.length, face: Math.max((x1 - x0) / bw, (y1 - y0) / bh), cut: x0 < B.x0 - 0.001 || x1 > B.x1 + 0.001 || y0 < B.y0 - 0.001 || y1 > B.y1, near };
  };
  const rest = look();
  let worst = 1, near = rest.near;
  // (sad as the game plays it when he wins, table.js _end: a glance at his pile, sad, and its face back to him at 1 s; the
  // pile's place on the screen given by hand: node lays nothing out)
  const T = G.table, px = (q) => parseFloat(q) || 0;
  T.layout(); const mr = { left: px(T.mine.style.left), width: px(T.mine.style.width) }; T.mine.getBoundingClientRect = () => ({ ...mr, top: 0, height: 10 });
  for (const em of ['cheer', 'hop', 'sad', 'swish', 'sniff']) {
    if (em === 'sad') T._glancePile();
    a.play(em, true);
    for (let f = 0; f < (em === 'sad' ? 420 : 150); f++) { if (em === 'sad' && f === 60) T._lookAtHim(); step(1 / 60); if (f % 2) continue; const L = look(); worst = Math.min(worst, L.share); near = Math.min(near, L.near); }
    step(0.6);
  }
  // (the spin: its 1 s and a frame or two, then its head in the column for the next half second)
  a.play('spin', true); step(1.05);
  let spin = 1; for (let f = 0; f < 30; f++) { spin = Math.min(spin, look().share); step(1 / 60); }
  rows.push({ sp: `${sp}/${a.stage}`, w, face: +rest.face.toFixed(2), cut: rest.cut, worst: +worst.toFixed(2), spin: +spin.toFixed(2), near: +near.toFixed(2) });
}
const bad = rows.filter((r) => r.err || r.cut || r.face < 0.14 || r.face > 0.66 || r.worst < 0.85 || r.spin < 0.85 || r.near < 0.6);
check(`the games table: the friend's face is 14 % to two thirds of its box and never cut at rest, its head stays in its box (85 % or more) through a cheer, a hop, sad (after a glance at his pile, as when he wins), who is it's swish and sniff, and is back in it by the end of a spin, and the camera stays clear of it (${rows.length} friends, three screens)`,
  rows.length === 21 && !bad.length, { bad, rows });
