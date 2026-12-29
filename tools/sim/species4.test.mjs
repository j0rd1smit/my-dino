// The two species after the first fourteen (December 2026, the second wave): the Dilophosaurus (the crest dance, the
// singing stepping stones) and the Therizinosaurus (the tummy scratch, the springy fruit tree). The logic of
// tools/smoke-species4.mjs (#184): the "two-more" scenario, sampled on every game step, over a few seeds (SEEDS=10).
// What stays in the browser: that they are drawn in a real page without an error.
import { makeGame, hushConsole, seeds, errors, mod, stage, trick, favourite, props, builtModels, oldSave, r2, parks } from './lib-species.mjs';
import { check } from './t.mjs';
hushConsole();
const errs = errors();
const SPECIES4 = ['dilophosaurus', 'therizinosaurus'];
const OWN = { dilophosaurus: 'crests', therizinosaurus: 'tummy' };
const FAV = { dilophosaurus: 'stones', therizinosaurus: 'fruittree' };

// ---- the models (no randomness: one game for the page they need)
let claws;
{
  await makeGame({ scenario: 'two-more', seed: 1 });
  const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js'), { applyOutfit } = await mod('src/dino/outfits.js');
  // dressed: a hat, glasses and every kind of neck piece (the cape, the backpack and the balloon too)
  const built = await builtModels(SPECIES4, {
    min: 2000, max: 6500,
    dress: (m, n, out) => { for (const neck of ['scarf', 'cape', 'backpack', 'balloon']) { applyOutfit(m, { hat: 'party', eyes: 'glasses', neck }); m.update(1 / 30); if (m.attachments.length < 3) out.bad.push(n + ' outfit with ' + neck + ': ' + m.attachments.length); } },
  });
  const order = SPECIES_IDS.slice(14, 16), learns = SPECIES4.map((sp) => SPECIES[sp].learns[0]), voices = SPECIES4.map((sp) => SPECIES[sp].voice), favs = SPECIES4.map((sp) => SPECIES[sp].favourite);
  check('December 2026, the second wave: the Dilophosaurus and the Therizinosaurus come after the first fourteen, built at every stage in the triangle budget, dressed (hat, glasses, scarf, cape, backpack, balloon), each with its own trick, favourite thing and voice',
    order.join() === SPECIES4.join() && !built.bad.length && learns.join() === Object.values(OWN).join() && favs.join() === Object.values(FAV).join() && voices.join() === 'trill,chuff' && !errs.length,
    { order, ...built, learns, voices, favs, errs });

  // the claws on the tummy, measured on a model of its own: at the scratch the hands are low on the belly, never up by the head
  const { DinoModel } = await mod('src/dino/model.js'), { trickPose } = await mod('src/dino/tricks.js');
  claws = {};
  for (const st of [0, 1, 2]) {
    const m = new DinoModel('therizinosaurus', { seed: 5 }, st), V = m.group.position.constructor;
    let hand = 0, head = 0;
    for (let i = 0; i <= 180; i++) { const t = i / 60, P = m.pose; for (const k in P) P[k] = 0; trickPose(P, 'tummy', t, {}); m.update(1 / 60); m.group.updateMatrixWorld(true);
      if (Math.abs(t - 2.5) < 0.01) { hand = Math.max(...m.legs.filter((l) => l.kind === 'fore').map((l) => l.footBone.getWorldPosition(new V()).y)); head = m.B.head.getWorldPosition(new V()).y; } }
    claws[st] = r2(hand / head); m.dispose();
  }
}

// ---- the park: each seed its own game, the steps in the browser's order
const R = { tricks: [], stones: [], tree: [], tap: [], turn: [], life: [] };
const { stoneXZ, STONES } = await mod('src/world/decor.js');
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'two-more', seed }), { G, step, until, settle, xy } = H;
  settle(); step(0.5);
  stage(G);
  const S4 = Object.fromEntries(SPECIES4.map((sp) => [sp, G.actors.find((a) => a.data.sp === sp)]));
  const V = G.camera.position.constructor;

  // each one's own trick in the close-up: the Dilophosaurus' crests flash on the beat while it bobs and shuffles; the
  // Therizinosaurus sits, its claws rub its tummy, a foot thumps (thump thump: the sounds as the game asks for them)
  const show = (a, kind) => {
    const m = a.model, rec = { glow: 0, shuffle: 0, scratch: 0, rub: 0, thump: 0, sitUp: 0, thumps: 0, notes: 0 }, sfx = G.audio.sfx;
    const r = trick(H, a, kind, () => {
      const P = m.pose; rec.glow = Math.max(rec.glow, m.hardMat.emissiveIntensity ?? 0);
      for (const k of ['shuffle', 'scratch', 'thump', 'sitUp', 'rub']) rec[k] = Math.max(rec[k], Math.abs(P[k] ?? 0));
    }, () => { G.audio.sfx = function (n, ...q) { if (n === 'thump') rec.thumps++; if (n === 'note') rec.notes++; return sfx.call(this, n, ...q); }; });
    G.audio.sfx = sfx;
    return { kind, ...r, ...Object.fromEntries(Object.entries(rec).map(([k, x]) => [k, r2(x)])), glowAfter: r2(m.hardMat.emissiveIntensity ?? 0) };
  };
  {
    const crests = show(S4.dilophosaurus, 'crests'), tummy = show(S4.therizinosaurus, 'tummy');
    R.tricks.push({ seed, ok: [crests, tummy].every((x) => !x.refused && x.secs > 3) && crests.glow > 0.3 && crests.glowAfter < 0.05 && crests.shuffle > 0.5 && crests.notes >= 4
      && tummy.scratch > 0.8 && tummy.rub > 0.5 && tummy.thump > 0.5 && tummy.thumps >= 4, crests, tummy });
    G.closeVisit(); until(() => G.mode === 'play', 10);
  }

  // their favourite things, by themselves: the Dilophosaurus hops along its five stepping stones, each lights up and sings
  // a note going up; the Therizinosaurus hooks the springy branch down, munches the fruit, lets go: the branch boings back
  const fav = (a, id) => {
    const it = G.decor.list.find((o) => o.id === id), S = it.obj.userData, food0 = a.data.needs.food;
    for (const o of G.actors) if (o !== a) { o.stop(); o.setState('idle'); o.idleFor = 1e4; o.cool.fav = 1e4; }
    a.stop(); a.setState('idle'); a.pos.set(it.pos.x, 0, it.pos.z + 2.5); G.world.clamp(a.pos, a.radius + 0.2);
    const sfx = G.audio.sfx, seen = { fav: false, notes: [], lit: 0, hop: 0, pull: 0, boing: 0, munch: 0 };
    G.audio.sfx = function (n, o, ...q) { if (a.state === 'fav') { if (n === 'note') seen.notes.push(o?.n); if (n === 'bigboing' || n === 'boing') seen.boing++; if (n === 'munch') seen.munch++; } return sfx.call(this, n, o, ...q); };
    const r = favourite(H, a, id, () => {
      if (a.state === 'fav') { seen.fav = true; seen.hop = Math.max(seen.hop, a.hopY ?? 0); seen.pull = Math.max(seen.pull, S.pull ?? 0); if (S.lit) for (let k = 0; k < 5; k++) seen.lit = Math.max(seen.lit, S.lit(k)); }
    });
    G.audio.sfx = sfx;
    return { ...r, ...seen, hop: r2(seen.hop), pull: r2(seen.pull), lit: r2(seen.lit), props: props(G), pullAfter: S.pull ?? null, fed: r2(a.data.needs.food - food0) };
  };
  {
    for (const a of Object.values(S4)) a.data.needs.food = 0.5;
    const stones = fav(S4.dilophosaurus, 'stones'), tree = fav(S4.therizinosaurus, 'fruittree');
    const up = stones.notes.slice(0, 5); // (the five landings, one stone each: a rising run either way along the row, then the whole row once more)
    R.stones.push({ seed, ok: stones.went && stones.done && stones.hop > 0.05 && stones.lit > 0.5 && stones.notes.length >= 10 && new Set(up).size === 5 && stones.props === 0, stones });
    R.tree.push({ seed, ok: tree.went && tree.done && tree.pull > 0.15 && tree.munch >= 2 && tree.boing >= 1 && tree.pullAfter == null && tree.fed > 0.08 && tree.props === 0, tree });
  }

  // a tap: on a stepping stone it sings that stone (the stone under the finger, through the game's own ray and picking), on
  // the fruit tree its branch boings; (#167) a finger dragged over the stones (a pick, no tap), then a nose poking them: the
  // whole row sings, not that one stone
  {
    const st = G.decor.list.find((o) => o.id === 'stones'), tr = G.decor.list.find((o) => o.id === 'fruittree');
    for (const a of G.actors) { a.stop(); a.setState('idle'); a.idleFor = 1e4; }
    const sfx = G.audio.sfx, rec = { notes: [], boing: 0, lit: [], swing: 0 };
    const tick = tr.obj.userData.tick; // (the swing's peak from every frame of the tree itself)
    tr.obj.userData.tick = (o, ...q) => { tick(o, ...q); if (rec.tree) rec.swing = Math.max(rec.swing, Math.abs(o.children[1]?.rotation.z ?? 0)); };
    G.audio.sfx = function (n, o, ...q) { if (n === 'note') rec.notes.push(o?.n); if (n === 'boing' || n === 'bigboing') rec.boing++; return sfx.call(this, n, o, ...q); };
    const ry = st.obj.rotation.y, [lx, lz] = stoneXZ(STONES.n - 1), s4 = new V(st.pos.x + Math.cos(ry) * lx + Math.sin(ry) * lz, 0.06, st.pos.z - Math.sin(ry) * lx + Math.cos(ry) * lz); // (the last stone of the row)
    const [x, y] = xy(s4), ray = G._ray(x, y), hit = G.decor.pick(ray);
    rec.picked = hit?.id ?? null;
    if (hit) G.decor.poke(hit, ray);
    const t0 = G.time;
    until(() => {
      if (G.time > t0 + 1.2 && rec.nose == null) { rec.litTap = [...rec.lit]; rec.n = STONES.n; const n0 = rec.notes.length; G.decor.pick(ray); G.decor.poke(st); rec.nose = rec.notes.length - n0; }
      for (let k = 0; k < 5; k++) if (st.obj.userData.lit(k) > 0.3 && !rec.lit.includes(k)) rec.lit.push(k);
      if (G.time > t0 + 0.6 && !rec.tree) { rec.tree = true; const [tx, ty] = xy(tr.pos.clone().setY(1.3)), h = G.decor.pick(G._ray(tx, ty)); rec.pickedTree = h?.id ?? null; if (h) G.decor.poke(h); }
      return G.time > t0 + 2;
    }, 3);
    G.audio.sfx = sfx; tr.obj.userData.tick = tick; rec.swing = r2(rec.swing);
    R.tap.push({ seed, ok: rec.picked === 'stones' && rec.litTap?.length === 1 && rec.notes[0] === rec.litTap[0] && rec.nose === rec.n && rec.notes.length === 1 + rec.n && rec.pickedTree === 'fruittree' && rec.boing >= 1 && rec.swing > 0.05, ...rec });
  }

  // (review 27 Dec 2026) the fruit tree turns its branch into the park wherever it stands (it pointed at the fence on the
  // right half, and the Therizinosaurus munched thin air); a toy put down on the stepping stones lands off them
  {
    const D = G.decor, it = D.list.find((q) => q.id === 'fruittree'), st = D.list.find((q) => q.id === 'stones'), B = G.world.bounds, bad = [];
    const keep = it.pos.clone();
    for (const [u, v] of [[0.7, -0.2], [-0.7, -0.2], [0.5, 0.4], [-0.5, 0.4], [0, -0.7], [0.75, 0.1]]) {
      it.pos.set(u * B.rx, 0, v * B.rz); D._turn(it);
      const ry = it.obj.rotation.y, ax = new V(Math.cos(ry), 0, -Math.sin(ry)), inward = new V(-it.pos.x, 0, -it.pos.z).normalize();
      if (ax.dot(inward) < 0.7) bad.push([u, v, r2(ax.dot(inward))]);
    }
    it.pos.copy(keep); D._turn(it);
    const ry = st.obj.rotation.y, cs = Math.cos(ry), sn = Math.sin(ry), mids = st.obj.userData.spots.map(([x, z]) => [st.pos.x + cs * x + sn * z, st.pos.z - sn * x + cs * z]);
    const mid = mids[2], near = (p) => Math.min(...mids.map(([x, z]) => Math.hypot(p.x - x, p.z - z)));
    G.items.spawnTrampoline(new V(mid[0], 0, mid[1])); const tr = near(G.items.tramps[0].pos); G.items.clear();
    G.items.spawnHoop?.(new V(mid[0], 0, mid[1])); const ho = G.items.hoops?.[0] ? near(G.items.hoops[0].pos) : null; G.items.clear();
    R.turn.push({ seed, ok: !bad.length && tr > 0.9 && (ho == null || ho > 0.6), bad, tr: r2(tr), ho: ho && r2(ho) });
  }

  // both eat what they like, and fall asleep at night (night once both are done eating)
  {
    const A = Object.values(S4), rec = { ate: [], slept: [] };
    for (const a of A) { a.stop(); a.setState('idle'); a.idleFor = 1e4; a.data.needs.food = 0.3; }
    G.give(A[0].spec.likes[0], A[0]); G.give(A[1].spec.likes[0], A[1]);
    until(() => {
      for (const a of A) if (a.state === 'eat' && !rec.ate.includes(a.data.sp)) rec.ate.push(a.data.sp);
      if (rec.ate.length === 2 && !rec.night && A.every((a) => a.state !== 'eat')) { rec.night = true; rec.food = A.map((a) => r2(a.data.needs.food)); G.setNight(true); }
      if (rec.night) for (const a of A) if (a.asleep && !rec.slept.includes(a.data.sp)) rec.slept.push(a.data.sp);
      return rec.slept.length === 2;
    }, 60);
    G.setNight(false);
    R.life.push({ seed, ok: rec.ate.length === 2 && rec.slept.length === 2 && rec.food?.every((f) => f > 0.4), ...rec });
  }
}
const bad = (k) => R[k].filter((x) => !x.ok);
if (process.env.V) console.log(JSON.stringify({ claws, ...R })); // (V=1: the numbers of a pass too)
check(`…in the close-up the Dilophosaurus does its crest dance (it shuffles, its crests flash and go out again, notes on the beat); the Therizinosaurus sits and scratches its tummy (claws low on the belly, never raised), a foot thumping (${parks(R.tricks.length)})`,
  !bad('tricks').length && Object.values(claws).every((k) => k < 0.75) && !errs.length, { claws, bad: bad('tricks').slice(0, 2), errs });
check(`…by itself the Dilophosaurus hops along its stepping stones: each lights up and sings, the notes going up stone by stone (nothing left behind) (${parks(R.stones.length)})`, !bad('stones').length && !errs.length, { bad: bad('stones').slice(0, 2), errs });
check(`…by itself the Therizinosaurus hooks down the branch of its fruit tree, munches, lets go and the branch boings back (and it is a little less hungry) (${parks(R.tree.length)})`, !bad('tree').length && !errs.length, { bad: bad('tree').slice(0, 2), errs });
check(`…a tap on a stepping stone sings that one stone (it lights up), a nose after a drag over them the whole row (#167), a tap on the fruit tree makes its branch boing (${parks(R.tap.length)})`, !bad('tap').length && !errs.length, { bad: bad('tap').slice(0, 2), errs });
check(`…the fruit tree holds its branch out into the park wherever it stands; a toy put down on the stepping stones lands off them (${parks(R.turn.length)})`, !bad('turn').length && !errs.length, { bad: bad('turn').slice(0, 2), errs });
check(`…both eat what they like, and fall asleep at night (${parks(R.life.length)})`, !bad('life').length && !errs.length, { bad: bad('life').slice(0, 2), errs });

// ---- an old save with the first fourteen, all grown up (all four places full): it opens with nobody lost, and a nest is
// due again, with only the two new ones in it; a baby of each hatches (in the jungle, where there is room)
{
  const fourteen = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus', 'pachycephalosaurus', 'iguanodon', 'allosaurus', 'styracosaurus', 'diplodocus', 'corythosaurus'];
  const areas = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach', 'snow', 'snow', 'snow', 'snow', 'desert', 'desert'];
  const out = [];
  for (const seed of seeds(1)) { // (one park by default: its only dice are the nest's choices, drawn 30–40 times)
    const { G, step } = await makeGame({ save: oldSave({ v: 7, sps: fourteen, areas, unlocked: ['look', 'roarrock', 'ferns', 'beach', 'snow', 'desert', 'jungle'], xp: 120 }), seed });
    step(0.5);
    G.wishes.off = true; G._checkMeter = () => {};
    const choices = new Set(); for (let i = 0; i < 30; i++) G._eggChoices().forEach((s) => choices.add(s));
    const r = { seed, dinos: G.save.dinos.map((d) => d.sp).join(), due: G._eggDue(), choices: [...choices].sort().join() };
    const a = G.addDino('dilophosaurus', 15), b = G.addDino('therizinosaurus', 16); // (as if hatched from that nest)
    step(0.5);
    r.babies = [a, b].map((x) => !!x && x.stage === 0 && G.save.dinos.includes(x.data));
    r.ok = r.dinos === fourteen.join() && r.due && r.choices === [...SPECIES4].sort().join() && r.babies.every(Boolean);
    out.push(r);
  }
  check(`…an old save with the first fourteen grown up opens with nobody lost; a nest is due again, with only the two new ones to hatch (a baby of each hatches) (${parks(out.length)})`,
    out.every((r) => r.ok) && !errs.length, { bad: out.filter((r) => !r.ok).slice(0, 2), errs });
}
