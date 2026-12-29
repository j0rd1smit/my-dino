// The toys of #107 in node: the browser's toys section (tools/smoke.mjs `section('toys')`), on the scenario that owns
// everything, on several seeds. The toy cap (one too many: the one untouched longest goes home, into the toys tile, no
// puff; never one in use, wished for or still sounding), the frisbee (a flick throws it, a dinosaur brings it back) and
// the drum (a tap makes a beat, the ones near it dance).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, r2 } from './lib-story.mjs';

hushConsole();
const rows = { cap: [], used: [], sound: [], fris: [], drum: [] };

for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'everything', seed, params: 'calm=weather,games&still=0' });
  const { G, step, until, ev } = H, I = G.items;
  G._checkMeter = () => {}; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  H.settle();
  for (const a of G.actors) { a.data.ouch = null; a.frozen = true; } // (nobody takes a toy while the cap is checked)
  for (const id of ['frisbee', 'drum']) if (!G.save.unlocked.includes(id)) G.save.unlocked.push(id);
  I.clear();
  // (the log of what went home and what puffed: a puff means "gone", a toy going home never puffs)
  const homeLog = [], puffs = [], flies = [], home = I.goHome.bind(I), puff = G.fx.puff.bind(G.fx), fly = G.hud.flyHome.bind(G.hud);
  I.goHome = (t) => { homeLog.push({ type: t.type, at: G.time, drumLanded: !!I.drums[0]?.landed, frisLanded: !!I.frisbees[0] && !I._air(I.frisbees[0]) }); return home(t); };
  G.fx.puff = (p, ...r) => { puffs.push([p.x, p.z]); return puff(p, ...r); };
  G.hud.flyHome = (...r) => { flies.push(r[3] ?? 'place'); return fly(...r); };
  G.useItem('ball'); G.useItem('trampoline'); G.useItem('stick');
  until(() => I.balls[0] && !I._air(I.balls[0]) && I.balls[0].vel.length() < 0.3 && I.tramps[0]?.landed && !I.sticks[0]?.flying, 30);

  // 1. one toy too many (the drum): the trampoline, untouched longest, goes home after the drum has landed
  {
    const t = I.tramps[0], tp0 = [t.pos.x, t.pos.z], h0 = I.homed, n0 = I.toysOut().length;
    I.balls[0].idle = 50; t.idle = 80; I.sticks[0].idle = 20;
    homeLog.length = 0; puffs.length = 0; flies.length = 0;
    G.useItem('drum');
    until(() => I.homed > h0 && flies.length > 0, 12); step(0.5);
    rows.cap.push({ seed, n0, n: I.toysOut().length, out: I.toysOut().map((x) => x.type).sort().join(' '), homed: I.homed - h0, home: homeLog[0]?.type ?? null, drumLanded: homeLog[0]?.drumLanded ?? null, fly: flies[0] ?? null,
      puffNear: puffs.filter((p) => Math.hypot(p[0] - tp0[0], p[1] - tp0[1]) < 1).length });
  }

  // 2. never one wished for (the stick) or still sounding (the drum), nor the frisbee in the air: the ball goes
  if (!I.balls[0] || !I.sticks[0] || !I.drums[0]) rows.used.push({ seed, missing: I.toysOut().map((x) => x.type).join(' ') }); // (the first step sent the wrong one home)
  else {
    const a = G.actors[0], h0 = I.homed, b = I.balls[0];
    b.vel.set(0, 0, 0); b.pos.y = b.radius; b.idle = 40; I.sticks[0].idle = 90; I.drums[0].idle = 100; I.drums[0].beatT = 30;
    G.wishes.start(a, 'play', 'stick').actT = 1e9;
    homeLog.length = 0;
    G.useItem('frisbee');
    until(() => I.homed > h0, 12); step(0.5);
    rows.used.push({ seed, n: I.toysOut().length, out: I.toysOut().map((x) => x.type).sort().join(' '), home: homeLog.map((h) => h.type).join(' '), frisLanded: homeLog[0]?.frisLanded ?? null });
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  }

  // 2b. the drum still sounding when it is the only one free to go (the others wished for): nothing goes home while it
  // sounds (its idle clock alone would not keep it: it stands at 0 while it sounds, and the only free one goes whatever its
  // clock says); once the wishes end the one untouched longest goes, and the drum stays
  if (!I.sticks[0] || !I.drums[0] || !I.frisbees[0]) rows.sound.push({ seed, missing: I.toysOut().map((x) => x.type).join(' ') });
  else {
    const h0 = I.homed;
    G.wishes.start(G.actors[0], 'play', 'stick').actT = 1e9; G.wishes.start(G.actors[1], 'play', 'frisbee').actT = 1e9;
    I.drums[0].beatT = 30; I.sticks[0].idle = 90; I.frisbees[0].idle = 10;
    homeLog.length = 0;
    G.useItem('ball');
    until(() => I.balls[0] && !I._air(I.balls[0]), 6); step(4);
    const held = { homed: I.homed - h0, out: I.toysOut().map((x) => x.type).sort().join(' '), beat: I.drums[0] ? I.drums[0].beatT > 0 : 'gone home' };
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    until(() => I.homed > h0, 8); step(0.5);
    rows.sound.push({ seed, ...held, after: homeLog.map((h) => h.type).join(' '), drum: !!I.drums[0] });
    for (const x of [...I.balls]) x.remove(); // (not in the way of the frisbee's flick or the drum's tap)
  }

  // 3. the frisbee lying at the front: a flick up the screen throws it; it glides away, a dinosaur catches it and
  // brings it back to the front
  if (!I.frisbees[0]) rows.fris.push({ seed, missing: 'frisbee' });
  else {
    const f = I.frisbees[0], B = G.world.bounds;
    for (const s of [...I.sticks]) s.remove(); // (no stick to fetch first)
    f.thrown = false; f.claimedBy = null; f.vel.set(0, 0, 0); f.pos.set(0, 0.04, B.rz * 0.45); f.waitT = 0;
    for (const a of G.actors) { a.frozen = false; a.stop(); a.setState('idle'); a.idleFor = 1e9; a.cool.tramp = 1e9; }
    step(0.2);
    const [x, y] = H.xy(f.pos), onIt = I.pick(G._ray(x, y))?.kind ?? null;
    const R = { far: 0, top: 0, carriers: [] }, p0 = f.pos.clone();
    // (a long flick, a move every frame: a short one is a short throw)
    ev('pointerdown', x, y);
    for (let i = 1; i <= 6; i++) { H.clock.t += 16; step(1 / 60); ev('pointermove', x, y - i * 60); }
    H.clock.t += 16; ev('pointerup', x, y - 360);
    const thrown = { thrown: f.thrown, by: f.claimedBy?.data.sp ?? null };
    const t0 = G.time;
    let back = false;
    until(() => {
      R.far = Math.max(R.far, Math.hypot(f.pos.x - p0.x, f.pos.z - p0.z));
      if (f.thrown && !f.carrier) R.top = Math.max(R.top, f.pos.y);
      if (f.carrier && !R.carriers.includes(f.carrier.data.sp)) R.carriers.push(f.carrier.data.sp);
      if (R.carriers.length > 0 && !f.thrown && !f.carrier && f.pos.y < 0.06) back = true; // (back once is back: one may pick it up again a moment later)
      return back;
    }, 75);
    rows.fris.push({ seed, onIt, ...thrown, back, far: r2(R.far), top: r2(R.top), carriers: R.carriers, z: r2(f.pos.z), rz: r2(B.rz), t: r2(G.time - t0) });
  }

  // 4. the drum: a tap on it makes a beat, and the dinosaurs near it dance
  if (!I.drums[0]) rows.drum.push({ seed, missing: 'drum' });
  else {
    const d = I.drums[0];
    for (const f of [...I.frisbees]) f.remove();
    G.actors.forEach((a, k) => { a.stop(); a.emote?.end?.(a); a.emote = null; a.emoteQueue.length = 0; a.pos.set(d.pos.x + (k - 1) * 1.6, 0, d.pos.z - 1.8); a._place?.(); a.setState('idle'); a.idleFor = 1e9; });
    const dn = I.danced ?? 0; d.beatT = 0;
    step(0.2);
    const [x, y] = H.xy(d.pos.clone().setY(0.3)), r = G._ray(x, y);
    const on = { it: I.pick(r)?.kind ?? null, actor: G._pickActor(r)?.data.sp ?? null };
    ev('pointerdown', x, y); H.clock.t += 80; ev('pointerup', x, y);
    until(() => (I.danced ?? 0) - dn >= 2, 10);
    rows.drum.push({ seed, ...on, danced: (I.danced ?? 0) - dn, dancing: G.actors.filter((a) => a.emoteName === 'dance' && a.emote).length });
  }
}

check('toys: one toy too many (the drum), the toy untouched longest (the trampoline) goes home after the drum has landed, into the toys tile, no puff; 3 toys stay (#107)',
  rows.cap.every((c) => c.n0 === 3 && c.n === 3 && c.homed === 1 && c.home === 'trampoline' && c.drumLanded && c.out === 'ball drum stick' && c.fly === 'toys' && c.puffNear === 0), rows.cap);
check('…never one that is wished for (the stick) or still sounding (the drum): the ball goes, once the frisbee has landed',
  rows.used.every((u) => u.n === 3 && u.home === 'ball' && u.frisLanded && u.out === 'drum frisbee stick'), rows.used);
check('…nor one still sounding (the drum), even when it is the only one free to go: the park holds one more until another is free',
  rows.sound.every((u) => u.homed === 0 && u.beat && u.out === 'ball drum frisbee stick' && u.after === 'stick' && u.drum), rows.sound);
check('toys: a flick on the frisbee throws it; it glides away, a dinosaur catches it and brings it back to the front (#107)',
  rows.fris.every((f) => f.onIt === 'frisbee' && f.thrown && !!f.by && f.back && f.far > f.rz * 0.6 && f.top > 0.5 && f.z > f.rz * 0.3), rows.fris);
check('toys: a tap on the drum makes a beat and the dinosaurs near it dance (#107)',
  rows.drum.every((d) => d.it === 'drum' && d.danced >= 2 && d.dancing >= 2), rows.drum);
