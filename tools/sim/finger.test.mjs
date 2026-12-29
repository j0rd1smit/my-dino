// The finger floor in node (#70): on a phone the dinosaurs are drawn small, the finger is not, so every hit sphere of a
// dinosaur reaches at least 22 px from its middle on the screen (Game._pickActor). The browser's "the smallest one is
// easy to touch" (tools/smoke.mjs, old line 1676) could not fail: at its framing the spheres are about 33 px and the
// floor never binds. With today's framings it barely binds anywhere (a baby at the far back corner of the park on the
// smallest phone held sideways: 21 px of its own), so the rule is tested on a probe: one tiny hit sphere at the back of
// the park, seen through the game's real camera on that phone, picked by the game's own `_pickActor`.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, newGame } from './lib-story.mjs';
import * as THREE from '../../src/three.js';

hushConsole();
const W = 568, Hh = 320; // (the smallest phone held sideways)
const rows = [];
for (const seed of seeds()) {
  const H = await newGame({ seed, w: W, h: Hh }), G = H.G, B = G.world.bounds;
  G.world.resetZoom(); H.step(1);
  G.camera.updateMatrixWorld(true);
  const c = new THREE.Vector3(B.rx * 0.5, 0.3, -B.rz * 0.9), r = 0.02; // (a sphere 4 cm across: drawn a few px)
  const probe = { model: { hitSpheres: () => [{ x: c.x, y: c.y, z: c.z, r }] } };
  const perPx = (2 * Math.tan((G.camera.fov * Math.PI) / 360)) / innerHeight, dist = c.distanceTo(G.camera.position);
  const own = (r * 1.15 + 0.12) / (perPx * dist); // (what the sphere reaches without the floor, in px)
  const p = c.clone().project(G.camera), x0 = (p.x + 1) / 2 * innerWidth, y0 = (1 - p.y) / 2 * innerHeight;
  const at = (dx, dy) => {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x0 + dx) / innerWidth) * 2 - 1, -((y0 + dy) / innerHeight) * 2 + 1), G.camera);
    return G._pickActor(ray.ray, [probe]) === probe;
  };
  rows.push({ seed, own: +own.toFixed(1), on: at(0, 0), right15: at(15, 0), up15: at(0, -15), right30: at(30, 0), down30: at(0, 30) });
}
check('the finger floor (#70): a hit sphere drawn a few px across on the smallest phone still takes a tap 15 px from its middle (each way), and not one 30 px away',
  rows.every((r) => r.own < 10 && r.on && r.right15 && r.up15 && !r.right30 && !r.down30), rows);
