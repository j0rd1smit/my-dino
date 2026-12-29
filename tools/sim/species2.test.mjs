// The two species after the first eight (#111): the Pachycephalosaurus (a round dome, the bonk) and the Iguanodon (the
// thumb spikes, two thumbs up), with their favourite things (the round stone, the heap of cones). The logic of
// tools/smoke-species2.mjs (#184): the "new-species" scenario, sampled on every game step, over a few seeds (SEEDS=10).
// What stays in the browser: that they are drawn in a real page without an error.
import { makeGame, hushConsole, seeds, errors, mod, stage, trick, favourite, props, builtModels, oldSave, r2, parks } from './lib-species.mjs';
import { check } from './t.mjs';
hushConsole();
const errs = errors();
const SPECIES2 = ['pachycephalosaurus', 'iguanodon'];

// ---- the models (no randomness: one game for the page they need)
{
  await makeGame({ scenario: 'new-species', seed: 1 });
  const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js'), { applyOutfit } = await mod('src/dino/outfits.js'), { trickPose } = await mod('src/dino/tricks.js');
  const { DinoModel } = await mod('src/dino/model.js');
  const built = await builtModels(SPECIES2, {
    min: 2000, max: 6000,
    each: (sp, st, m, out) => {
      if (SPECIES[sp].head.teeth) out.bad.push(sp + ' has teeth');
      const H = m.built.anchors.hat, dome = SPECIES[sp].extras?.find((e) => e.type === 'dome');
      if (sp === 'pachycephalosaurus' && !(dome && H.crown(0) > H.top)) out.bad.push(sp + st + ' hat not on the dome');
      if (sp === 'iguanodon' && !SPECIES[sp].fore?.foot?.thumb) out.bad.push('no thumb');
    },
    dress: (m, n, out) => { applyOutfit(m, { hat: 'party', eyes: 'glasses', neck: 'scarf' }); m.update(1 / 30); m.group.updateMatrixWorld(true); if (!m.attachments.length) out.bad.push(n + ' outfit'); },
  });
  const order = SPECIES_IDS.slice(8, 10), voices = SPECIES2.map((sp) => SPECIES[sp].voice);
  check('#111: the Pachycephalosaurus and the Iguanodon come after the first eight, built at every stage in the triangle budget, no teeth, dressed (the hat on the dome)',
    order.join() === SPECIES2.join() && !built.bad.length && voices.join() === 'hoot,moo' && !errs.length, { order, ...built, voices, errs });

  // the thumb spikes (#111 review): standing they stand up at the wrists like little horns, never crossing into a white X
  // between the front feet; in the paw (the camera-side hand) and the two thumbs up they point at the sky. Measured through
  // the bones: the spike's base and tip (the hard vertices skinned to the forearm alone), in the dinosaur's frame.
  const spikes = { bad: [], up: {} };
  for (const st of [0, 1, 2]) for (const [pose, t] of [['stand', 0.5], ['paw', 1.6], ['thumbs', 1.6]]) {
    const m = new DinoModel('iguanodon', { seed: 5 }, st);
    for (let i = 0; i < Math.round(t * 60); i++) { const P = m.pose; for (const k in P) P[k] = 0; if (pose !== 'stand') trickPose(P, pose, i / 60, {}); m.update(1 / 60); }
    m.group.updateMatrixWorld(true);
    const g = m.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, V = m.group.position.constructor, hard = new Set();
    for (const gr of g.groups) if (gr.materialIndex >= 1) for (let i = gr.start; i < gr.start + gr.count; i++) hard.add(g.index.getX(i));
    const at = (i) => m.group.worldToLocal(m.mesh.localToWorld(m.mesh.getVertexPosition(i, new V())));
    const sp = m.legs.filter((L) => L.kind === 'fore').map((L) => {
      const bi = m.bones.indexOf(L.bones[L.bones.length - 1]), vs = [...hard].filter((i) => si.getX(i) === bi && sw.getX(i) > 0.99);
      const rest = vs.map((i) => new V().fromBufferAttribute(g.attributes.position, i)), mid = rest.reduce((a, q) => a.add(q), new V()).multiplyScalar(1 / rest.length);
      let k = 0; rest.forEach((q, j) => { if (q.distanceTo(mid) > rest[k].distanceTo(mid)) k = j; });
      const tip = at(vs[k]), base = vs.map(at).reduce((a, q) => a.add(q), new V()).multiplyScalar(1 / vs.length);
      return { side: L.side, tip, dir: tip.clone().sub(base).normalize() };
    });
    spikes.up[pose + st] = sp.map((q) => r2(q.dir.y));
    if (sp.length !== 2) spikes.bad.push(pose + st + ' spikes ' + sp.length);
    else if (pose === 'stand' && !sp.every((q) => q.dir.y > 0.6 && Math.sign(q.tip.x) === Math.sign(q.side))) spikes.bad.push('stand' + st + ' crossed or not up');
    else if (pose === 'paw' && !(sp.find((q) => q.side === m.pawPose.side).dir.y > 0.8)) spikes.bad.push('paw' + st + ' not at the sky');
    else if (pose === 'thumbs' && !sp.every((q) => q.dir.y > 0.8)) spikes.bad.push('thumbs' + st + ' not at the sky');
    m.dispose();
  }
  check('…the Iguanodon\'s thumb spikes stand up at its wrists (never crossed), and point at the sky in the paw and the two thumbs up', !spikes.bad.length && !errs.length, { ...spikes, errs });
}

// ---- the park: each seed its own game, the steps in the browser's order
const R = { walk: [], pachy: [], igu: [], fav: [], ball: [] };
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'new-species', seed }), { G, step, until, settle } = H;
  settle(); step(0.5);
  stage(G);
  const P = G.actors.find((a) => a.data.sp === 'pachycephalosaurus' && a.stage === 2), I = G.actors.find((a) => a.data.sp === 'iguanodon' && a.stage === 2);
  const V = G.camera.position.constructor;

  // they walk: each of the four sets off to a spot 2 m away and covers most of it, walking (where it ends up does not
  // matter: a friend in the way is walked round)
  {
    const list = G.actors.map((a) => { const p = G.world.clamp(new V(a.pos.x > 0 ? a.pos.x - 2.2 : a.pos.x + 2.2, 0, a.pos.z), 1); a.goTo(p, { then: () => { a.setState('idle'); a.idleFor = 1e4; } }); return { a, from: a.pos.clone(), far: 0, walk: false }; });
    const t0 = G.time;
    const done = until(() => { for (const r of list) { r.far = Math.max(r.far, r.a.pos.distanceTo(r.from)); if (r.a.state === 'walk' || r.a.state === 'run') r.walk = true; } return list.every((r) => r.far > 1.2 && r.walk); }, 40);
    R.walk.push({ seed, done, moved: list.map((r) => r2(r.far)), walk: list.map((r) => r.walk), secs: r2(G.time - t0) });
  }

  // the close-up: the Pachycephalosaurus' bow and sit, its bonk (a ball pops up, the dome sends it up high, it goes again);
  // the Iguanodon's paw and two thumbs up (both front feet up high)
  const show = (a, kind) => {
    const rec = { up: 0, ball: false, hipsDown: 0, feet: 0 }, y0 = a.model.boneWorld('hips', new V()).y;
    const fore = () => a.model.legs.filter((l) => l.kind === 'fore' || l.kind === 'arm');
    const r = trick(H, a, kind, () => {
      const B = a.trickBall; if (B) { rec.ball = true; rec.up = Math.max(rec.up, B.mesh.position.y); }
      rec.hipsDown = Math.max(rec.hipsDown, y0 - a.model.boneWorld('hips', new V()).y);
      rec.feet = Math.max(rec.feet, Math.min(...fore().map((l) => l.footBone.getWorldPosition(new V()).y)));
    });
    return { kind, ...r, ball: rec.ball, up: r2(rec.up), hipsDown: r2(rec.hipsDown), feet: r2(rec.feet), left: !!a.trickBall };
  };
  {
    const bow = show(P, 'bow'), sit = show(P, 'sit'), bonk = show(P, 'bonk'), Ht = P.model.dims.height * P.model.scale;
    R.pachy.push({ seed, ok: !bow.refused && bow.secs > 2 && sit.hipsDown > 0.1 && bonk.ball && bonk.up > Ht && !bonk.left, bow, sit, bonk, H: r2(Ht), tricks: P.data.tricks });
    const paw = show(I, 'paw'), thumbs = show(I, 'thumbs'), legLen = r2(I.model.restHipY * I.model.scale);
    // (both front feet: the lower of the two goes up near a leg's length; the browser's 0.6 of it let a thumbs up with one
    // hand pass, as the Iguanodon stands tall for it: 0.81 m against 1.17 m for a grown-up, the leg 1.2 m)
    R.igu.push({ seed, ok: !paw.refused && paw.secs > 2 && thumbs.feet > Math.max(0.3, legLen * 0.85), paw, thumbs, legLen });
    G.closeVisit(); until(() => G.mode === 'play', 10);
  }

  // their favourite things: the Pachycephalosaurus bonks its stone (it rocks), the Iguanodon stamps a cone open and eats the
  // nuts (the cone goes)
  {
    const fav = (a, id) => {
      const it = G.decor.list.find((o) => o.id === id), r0 = it.obj.userData.rocks ?? 0, food0 = a.data.needs.food, seen = { fav: false, cone: false };
      a.stop(); a.setState('idle');
      const r = favourite(H, a, id, () => { if (a.state === 'fav') seen.fav = true; if (a.fav?.cone) { seen.cone = true; if (a.fav.cone !== seen.last) { seen.last = a.fav.cone; seen.cones = (seen.cones ?? 0) + 1; } } }, 45);
      delete seen.last;
      return { ...r, ...seen, rocks: (it.obj.userData.rocks ?? 0) - r0, ate: r2(a.data.needs.food - food0), props: props(G) };
    };
    const stone = fav(P, 'bonkstone'), cones = fav(I, 'cones');
    R.fav.push({ seed, ok: stone.went && stone.done && stone.rocks >= 1 && cones.went && cones.done && cones.cone && cones.cones === 1 && cones.ate > 0 && cones.props === 0, stone, cones });
    // (one cone an act: before 29 Dec 2026 a second came up, tiny, the frame after the first was eaten, with its pop)
  }

  // the ball thrown to the Pachycephalosaurus: its kick is a bonk with the dome (in the open, a little left of the middle: a
  // ball that rolled against the fence is given up after 12 s, by design, and that is not what this is about)
  {
    const a = P; G.ballChoice = { moves: ['kick'], end: 'leave', cap: 60 };
    for (const o of G.actors) if (o !== a) { o.stop(); o.setState('sleep'); }
    a.stop(); a.setState('idle'); a.idleFor = 30; a.pos.set(-1, 0, 0.6); G.world.clamp(a.pos, a.radius + 0.3);
    G.items.spawnBall(new V(a.pos.x + 1.2, 0, a.pos.z + 0.4)); const b = G.items.balls[0];
    G.items.throwBall(0, -1, 2, 1, a);
    const t0 = G.time, rec = { bonk: false, log: null, up: 0 };
    until(() => { if (a.bp?.phase === 'bonk') rec.bonk = true; if (a.bp) rec.log = a.bp.log; if (rec.bonk) rec.up = Math.max(rec.up, b.pos.y); return rec.log && a.state !== 'ballplay' && a.state !== 'fetchball'; }, 60);
    G.ballChoice = null; for (const o of G.actors) if (o !== a) o.setState('idle');
    R.ball.push({ seed, ok: rec.bonk && rec.log?.includes('kick') && rec.up > 0.32, /* (off the grass: the ball is 0.22 m round) */ ...rec, log: rec.log && [...rec.log], up: r2(rec.up), st: a.state, secs: r2(G.time - t0) });
  }
}
const bad = (k) => R[k].filter((x) => !(x.ok ?? x.done));
if (process.env.V) console.log(JSON.stringify(R)); // (V=1: the numbers of a pass too)
check(`…they walk across the park, babies and grown-ups (${parks(R.walk.length)})`, !bad('walk').length && !errs.length, { bad: bad('walk').slice(0, 2), errs });
check(`…in the close-up the Pachycephalosaurus bows, sits, and bonks a ball up high with its dome (the ball goes again afterwards) (${parks(R.pachy.length)})`, !bad('pachy').length && !errs.length, { bad: bad('pachy').slice(0, 2), errs });
check(`…the Iguanodon gives a paw and two thumbs up: both front feet up high at once (${parks(R.igu.length)})`, !bad('igu').length && !errs.length, { bad: bad('igu').slice(0, 2), errs });
check(`…the Pachycephalosaurus goes to its round stone and bonks it: the stone rocks; the Iguanodon cracks a cone with a stamp and eats the nuts (one cone, nothing left behind) (${parks(R.fav.length)})`, !bad('fav').length && !errs.length, { bad: bad('fav').slice(0, 2), errs });
check(`…a ball thrown to the Pachycephalosaurus: it lowers its dome and bonks it away (${parks(R.ball.length)})`, !bad('ball').length && !errs.length, { bad: bad('ball').slice(0, 2), errs });

// ---- an old save with the first eight, all grown up: it opens with nobody lost, and a nest is due again, with only the
// later species in it (the two of #111 among them)
{
  const eight = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus'];
  const areas = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach'];
  const out = [];
  for (const seed of seeds(1)) { // (one park by default: its only dice are the nest's choices, drawn 30–40 times)
    const { G, step } = await makeGame({ save: oldSave({ v: 5, sps: eight, areas, unlocked: ['look', 'roarrock', 'ferns'], xp: 90 }), seed });
    step(0.5);
    const later = (await mod('src/dino/species.js')).SPECIES_IDS.slice(8); // (the two of #111 and the four after them)
    G.wishes.off = true; G._checkMeter = () => {};
    const choices = new Set(); for (let i = 0; i < 40; i++) G._eggChoices().forEach((s) => choices.add(s));
    const r = { seed, dinos: G.save.dinos.map((d) => d.sp).join(), due: G._eggDue(), choices: [...choices].sort().join(), later: later.slice().sort().join() };
    const a = G.addDino('iguanodon', 9); // (as if hatched from that nest)
    step(0.5);
    r.baby = !!a && a.stage === 0 && G.actors.includes(a);
    r.ok = r.dinos === eight.join() && r.due && r.choices === r.later && r.later.includes('iguanodon') && r.later.includes('pachycephalosaurus') && r.baby;
    out.push(r);
  }
  check(`…an old save with the first eight grown up opens with nobody lost; a nest is due again, with only the later species to hatch (the two of #111 among them) (${parks(out.length)})`,
    out.every((r) => r.ok) && !errs.length, { bad: out.filter((r) => !r.ok).slice(0, 2), errs });
}
