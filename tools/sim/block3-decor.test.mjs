// The gift ladder's third block (#106, #184; the browser steps were in tools/smoke-block3.mjs, which keeps their
// pictures and a phone's layout): four decorations, the sunflowers, the fountain, the toy train and the little volcano. They
// go out from the places pocket where a finger drops them and are saved; the sunflowers watch a dinosaur going by, the
// train goes round and toots, the fountain spouts, the volcano puffs; no tap pays a star; at night the sunflowers sleep and
// the train rests. The "everything" park, on several seeds (SEEDS=10 for ten).
import { check } from './t.mjs';
import { giftPark, pageErrors, seeds, r2, BLOCK3_OUTFITS, BLOCK3_DECOR } from './lib-gifts.mjs';
const errs = pageErrors();
const R = {};
const put = (name, seed, ok, info) => (R[name] ??= []).push({ seed, ok: !!ok, info });
const before = (await giftPark({ seed: seeds(1)[0] })).G.decorOwned; // (a park that never had them: play-together)

async function block3(seed) {
  const P = await giftPark({ scenario: 'everything', seed, unlock: [...Object.keys(BLOCK3_OUTFITS), ...BLOCK3_DECOR], params: 'calm=weather,games&still=0' });
  const { G, g, until, step } = P, B = G.world.bounds;
  // the four: put out from the pocket, each where a finger would drop it
  const pl = g.place({ sunflowers: [-0.45, -0.55], fountain: [0.45, -0.55], train: [-0.55, 0.3], minivolcano: [0.55, 0.3] }), D = pl.items;
  // (the dinosaurs stand still far from them: the steps move them about)
  G.actors.forEach((a, i) => { a.stop(); a.pos.set((i % 2 ? 0.25 : -0.25) * B.rx, 0, (0.1 + 0.12 * i) * B.rz); a.setState('idle'); a.idleFor = 1e4; });
  const placed = { bad: pl.bad, off: pl.off, out: BLOCK3_DECOR.filter((id) => G.decor.has(id)).length, owned: BLOCK3_DECOR.every((id) => G.decorOwned.includes(id)) && !BLOCK3_DECOR.some((id) => before.includes(id)), saved: BLOCK3_DECOR.every((id) => G.here.decor.some((d) => d.id === id)) };
  put('decor', seed, !placed.bad.length && !placed.off.length && placed.out === 4 && placed.owned && placed.saved, placed);

  // the sunflowers turn their heads to watch a dinosaur on one side, then on the other (game time)
  let watcher = null;
  const lookAt = (side) => {
    const it = D.sunflowers, a = G.actors.find((x) => !x.asleep) ?? G.actors[0], o = it.obj;
    const s = new P.V(side * 1.8, 0, 0.6).applyAxisAngle(new P.V(0, 1, 0), o.rotation.y);
    for (const x of G.actors) if (x !== a) { x.pos.x = Math.sign(x.pos.x || 1) * B.rx * 0.12; x.pos.z = -B.rz * 0.1; } // (the others in the middle, away from them all)
    a.stop(); a.pos.set(it.pos.x + s.x, 0, it.pos.z + s.z); a.setState('idle'); a.idleFor = 1e4; watcher = a;
  };
  const yaws = () => D.sunflowers.obj.userData.heads.map((h) => r2(h.y));
  lookAt(1); step(4); const right = yaws();
  lookAt(-1); step(4); const left = yaws();
  put('sunflowers', seed, right.every((y) => y > 0.3) && left.every((y) => y < -0.3), { right, left });

  // the train goes round; a dinosaur coming by gets a toot (now and then); a tap: a toot and a quick lap; it never pays a star
  const T = D.train.obj.userData;
  const lap0 = T.laps(); step(2); const lap1 = T.laps();
  watcher.pos.set(D.train.pos.x + 1.4, 0, D.train.pos.z + 0.4); const toots0 = T.toots;
  const tooted = until(() => T.toots > toots0, 30);
  watcher.pos.set(0, 0, 0); // (away again)
  const t0 = T.toots, lapT0 = T.laps();
  const hitTrain = g.poke(D.train);
  step(2);
  const t1 = T.toots, lapT1 = T.laps();
  put('train', seed, lap1 > lap0 && tooted && hitTrain && t1 === t0 + 1 && (lapT1 - lapT0) > (lap1 - lap0), { lap0: r2(lap0), lap1: r2(lap1), tooted, hitTrain, t0, t1, quick: +(lapT1 - lapT0).toFixed(3), slow: +(lap1 - lap0).toFixed(3) });

  // the fountain spouts high when tapped and settles; the little volcano puffs by itself, and more when tapped
  const F = D.fountain.obj.userData, Vo = D.minivolcano.obj.userData;
  const p0 = Vo.puffs, calm = F.spout();
  const hitF = g.poke(D.fountain);
  step(0.3); // (a moment: the spout goes up at once and comes down over 2½ s)
  const high = F.spout();
  const hitV = g.poke(D.minivolcano);
  step(0.3);
  const p1 = Vo.puffs;
  const byItself = until(() => Vo.puffs > p1, 25);
  const low = F.spout();
  const hitS = g.poke(D.sunflowers);
  put('fountain', seed, hitF && hitV && hitS && calm === 0 && high > 0.4 && low < high && p1 >= p0 + 1 && byItself && g.paid === 0, { hitF, hitV, hitS, calm, high: r2(high), low: r2(low), p0, p1, byItself, paid: g.paid });

  // at night the sunflowers hang their heads asleep and the train rests
  G.setNight(true);
  const dark = until(() => G.night && G.world.night > 0.95, 60);
  step(3);
  const n0 = T.laps();
  step(2);
  const night = { dark, heads: D.sunflowers.obj.userData.heads.map((h) => r2(h.p)), still: +(T.laps() - n0).toFixed(4) };
  G.setNight(false);
  const morning = until(() => !G.night && G.mode === 'play', 60);
  put('night', seed, dark && night.heads.every((p) => p > 0.6) && night.still < 0.01 && morning, { ...night, morning });
}

const S = seeds(3);
for (const seed of S) await block3(seed);
const NAMES = {
  decor: 'third block (#106): four new decorations go out from the places pocket where a finger drops them, are saved, and are in the pocket once unlocked (not before)',
  sunflowers: '…the sunflowers turn their heads to watch a dinosaur going by, one side and then the other',
  train: '…the toy train goes round, toots at a dinosaur coming by, and a tap is a toot and a quicker lap',
  fountain: '…the fountain spouts high when tapped and settles again; the little volcano puffs by itself and when tapped; no tap pays a star',
  night: '…at night the sunflowers hang their heads asleep and the train rests',
};
for (const [k, name] of Object.entries(NAMES)) {
  const rs = R[k] ?? [], bad = rs.filter((x) => !x.ok);
  check(`${name} (${rs.length} seeds)`, rs.length === S.length && !bad.length && !errs.length, { bad: bad.slice(0, 3), errs: errs.slice(0, 3) });
}
