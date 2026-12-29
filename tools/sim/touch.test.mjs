// A finger on a dinosaur's body is for the dinosaur, not the ball at its feet (#130 review; the browser step in
// tools/smoke-touch.mjs, "4.", failed once on 29 Dec when aim and touch were two page calls apart: #185). Here: 60
// placements, the ball on either side of its chest, aimed and touched in the same frame.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
hushConsole();
const { G, step, ev, xy, quiet, settle } = await makeGame({ scenario: 'play-together', seed: 1 });
settle();
const a = G.actors.find((x) => x.data.sp === 'stegosaurus');
const B = G.world.bounds;
let aimed = 0;
const wrong = [];
for (let k = 0; k < 60; k++) {
  quiet(a);
  G.actors.filter((x) => x !== a).forEach((x, i) => x.pos.set((i ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85)); // (the others out of the way, at the back)
  a.pos.set((Math.random() - 0.5) * B.rx * 1.2, 0, (Math.random() - 0.5) * B.rz * 1.2); a.heading = Math.random() * 6.28;
  step(0.3);
  G.wishes.start(a, 'cuddle').actT = 1e9;
  const b = G.items.spawnBall(), c = G.camera.position, dx = c.x - a.pos.x, dz = c.z - a.pos.z, n = Math.hypot(dx, dz), s = a.radius + 0.1, side = k % 2 ? 1 : -1;
  b.pos.set(a.pos.x + dx / n * 0.25 + side * dz / n * s, b.radius, a.pos.z + dz / n * 0.25 - side * dx / n * s); b.vel.set(0, 0, 0);
  G.items.update(0);
  const ce = a.centre(new a.pos.constructor()), own = b.radius * 1.6 + 0.05;
  for (const dy of [0, 0.15, -0.1, 0.3, 0.45]) {
    const [x, y] = xy(ce.clone().setY(ce.y + dy)), r = G._ray(x, y);
    if (G._pickActor(r) !== a || r.distanceToPoint(b.pos.clone().setY(Math.max(b.pos.y, 0.12))) <= own) continue; // (on its body, off the ball's own picture)
    ev('pointerdown', x, y);
    const kind = [...G.pointers.values()].map((P) => P.kind).join();
    ev('pointerup', x, y);
    aimed++;
    if (kind !== 'dino' || b.thrown) wrong.push({ k, kind, thrown: !!b.thrown });
    break;
  }
  G.items.clear(); step(0.3);
}
check('a finger on the body of one that wishes for a cuddle is for the dinosaur, never the ball at its feet (60 placements, both sides)', aimed >= 40 && !wrong.length, { aimed, wrong: wrong.slice(0, 4) });
