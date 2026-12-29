// The four species after the first ten (December 2026): the Allosaurus (clap, the chew bone), the Styracosaurus (the crown
// that lights up, the scratching stump), the Diplodocus (the tail swish, the leaf pile) and the Corythosaurus (the trumpet,
// the blossom tree). The logic of tools/smoke-species3.mjs (#184): the "four-more" scenario, sampled on every game step,
// over a few seeds (SEEDS=10). What stays in the browser: that they are drawn in a real page without an error.
import { makeGame, hushConsole, seeds, errors, mod, stage, trick, favourite, props, builtModels, oldSave, r2, parks } from './lib-species.mjs';
import { check } from './t.mjs';
hushConsole();
const errs = errors();
const SPECIES3 = ['allosaurus', 'styracosaurus', 'diplodocus', 'corythosaurus'];
const OWN = { allosaurus: 'clap', styracosaurus: 'crown', diplodocus: 'swish', corythosaurus: 'trumpet' };
const FAV = { allosaurus: 'bone', styracosaurus: 'stump', diplodocus: 'leafpile', corythosaurus: 'blossom' };

// ---- the models (no randomness: one game for the page they need)
let hands;
{
  await makeGame({ scenario: 'four-more', seed: 1 });
  const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js'), { applyOutfit } = await mod('src/dino/outfits.js');
  const built = await builtModels(SPECIES3, {
    min: 2000, max: 6500,
    dress: (m, n, out) => { applyOutfit(m, { hat: 'party', eyes: 'glasses', neck: 'scarf' }); m.update(1 / 30); if (!m.attachments.length) out.bad.push(n + ' outfit'); },
  });
  const order = SPECIES_IDS.slice(10, 14), learns = SPECIES3.map((sp) => SPECIES[sp].learns[0]), voices = SPECIES3.map((sp) => SPECIES[sp].voice), favs = SPECIES3.map((sp) => SPECIES[sp].favourite);
  check('December 2026: the Allosaurus, Styracosaurus, Diplodocus and Corythosaurus come after the first ten, built at every stage in the triangle budget, dressed, each with its own trick, favourite thing and voice',
    order.join() === SPECIES3.join() && !built.bad.length && learns.join() === Object.values(OWN).join() && favs.join() === Object.values(FAV).join() && voices.join() === 'growl,bellow,rumble,toot' && !errs.length,
    { order, ...built, learns, voices, favs, errs });

  // the Allosaurus' hands, measured on a model of its own at the claps (the gap at the claps against the gap before them)
  const { DinoModel } = await mod('src/dino/model.js'), { trickPose, CLAPS } = await mod('src/dino/tricks.js');
  hands = {};
  for (const st of [0, 1, 2]) {
    const m = new DinoModel('allosaurus', { seed: 5 }, st), V = m.group.position.constructor, gap = () => { const f = m.legs.filter((l) => l.kind === 'fore').map((l) => l.footBone.getWorldPosition(new V())); return f[0].distanceTo(f[1]); };
    let apart = 0, shut = 1e9;
    for (let i = 0; i <= 150; i++) { const t = i / 60, P = m.pose; for (const k in P) P[k] = 0; trickPose(P, 'clap', t, {}); m.update(1 / 60); m.group.updateMatrixWorld(true);
      if (Math.abs(t - 0.2) < 0.01) apart = gap(); if (CLAPS.some((c) => Math.abs(t - c) < 0.01)) shut = Math.min(shut, gap()); }
    hands[st] = r2(shut / apart); m.dispose();
  }
}

// ---- the park: each seed its own game, the steps in the browser's order
const R = { tricks: [], bone: [], others: [], seesaw: [] };
const { seesawSimilar } = await mod('src/dino/together.js');
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'four-more', seed }), { G, step, until, settle } = H;
  settle(); step(0.5);
  stage(G);
  const S3 = Object.fromEntries(SPECIES3.map((sp) => [sp, G.actors.find((a) => a.data.sp === sp)]));
  const V = G.camera.position.constructor;

  // each one's own trick in the close-up, and what it does: the Allosaurus' hands meet (clap clap), the Styracosaurus' crown
  // lights up, the Diplodocus' tail swings far to the side (a soft whoosh, never a crack), notes come out of the
  // Corythosaurus' crest (the sounds and the notes as the game asks for them)
  const show = (a, kind) => {
    const m = a.model, rec = { hands: 1e9, glow: 0, lo: 1e9, hi: -1e9, notes: 0, whoosh: 0, crack: 0 };
    const gap = () => { const f = m.legs.filter((l) => l.kind === 'fore').map((l) => l.footBone.getWorldPosition(new V())); return f.length === 2 ? f[0].distanceTo(f[1]) : 1e9; };
    const tip = () => m.group.worldToLocal(m.tail[m.tail.length - 1].getWorldPosition(new V())).x;
    const notes = G.fx.notes, sfx = G.audio.sfx;
    let h0 = 0;
    const r = trick(H, a, kind, () => {
      const x = tip() / (m.dims.length || 1);
      rec.hands = Math.min(rec.hands, gap()); rec.glow = Math.max(rec.glow, m.hardMat.emissiveIntensity ?? 0); rec.lo = Math.min(rec.lo, x); rec.hi = Math.max(rec.hi, x);
    }, () => { // (from the trick's start)
      G.fx.notes = (...q) => { rec.notes++; return notes.apply(G.fx, q); };
      G.audio.sfx = function (n, ...q) { if (n === 'whoosh') rec.whoosh++; if (n === 'crack') rec.crack++; return sfx.call(this, n, ...q); };
      h0 = gap();
    });
    G.fx.notes = notes; G.audio.sfx = sfx;
    const { lo, hi, ...rest } = rec;
    return { kind, ...r, ...rest, hands: r2(rec.hands / Math.max(1e-3, gap())) /* (of the hands' gap at rest, after it) */, h0: r2(h0), glow: r2(rec.glow), swing: r2(hi - lo), glowAfter: r2(m.hardMat.emissiveIntensity ?? 0) };
  };
  {
    const clap = show(S3.allosaurus, 'clap'), crown = show(S3.styracosaurus, 'crown'), swish = show(S3.diplodocus, 'swish'), trumpet = show(S3.corythosaurus, 'trumpet');
    // (two measures stricter than the browser's, where a frame every 40 ms could step over a clap: the hands meet in the
    // close-up too, under 0.6 of their gap at rest (0.25 here); and the tail tip sweeps from side to side over a third of
    // the body's length (0.43–0.47; 0.20 with the swish switched off, which the browser's 0.12 from the start let pass, as
    // the tail wags anyway)
    R.tricks.push({ seed, ok: [clap, crown, swish, trumpet].every((x) => !x.refused && x.secs > 2.5) && clap.hands < 0.6 && crown.glow > 0.4 && crown.glowAfter < 0.05
      && swish.swing > 0.33 && swish.whoosh >= 2 && !swish.crack && trumpet.notes >= 3, clap, crown, swish, trumpet });
    G.closeVisit(); until(() => G.mode === 'play', 10);
  }

  // their favourite things: the Allosaurus picks up its bone and gnaws it lying down (and puts it back), the Styracosaurus
  // rubs its side on the stump (it wobbles), the Diplodocus' tail sends the leaves flying, the Corythosaurus shakes the
  // blossom and sneezes. Nothing is left behind.
  const fav = (a, id) => {
    const it = G.decor.list.find((o) => o.id === id);
    // (each of the others stands still on the free spot farthest from the thing, the way there and each other: a statue
    // on the way blocked the walk now and then, #168)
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
    // (it starts 2.5 m in front of its thing: this is about the act, not the way there)
    a.stop(); a.setState('idle'); a.pos.set(it.pos.x, 0, it.pos.z + 2.5); G.world.clamp(a.pos, a.radius + 0.2);
    const burst = G.fx.burst, seen = { fav: false, bone: false, held: false, crouch: 0, wob: 0, swish: 0, leaves: 0, shake: 0, achoo: false };
    G.fx.burst = function (kind, p, n, o) { if (a.state === 'fav' && kind === 'crumb') seen.leaves += n; return burst.call(this, kind, p, n, o); }; // (bark, leaves, petals)
    const r = favourite(H, a, id, () => {
      if (a.state === 'fav') { seen.fav = true; seen.wob = Math.max(seen.wob, it.wob); if (it.obj.userData.held && !seen.back) seen.crouch = Math.max(seen.crouch, a.model.pose.crouch ?? 0); seen.swish = Math.max(seen.swish, Math.abs(a.model.pose.swish ?? 0)); seen.shake = Math.max(seen.shake, it.obj.userData.shake ?? 0); }
      if (a.fav?.bone) seen.bone = true;
      if (seen.back && (a.fav?.bone || it.obj.userData.held)) seen.again = true; // (picked up again once put back)
      if (it.obj.userData.held) seen.held = true; else if (seen.held) seen.back = true; // (put back: the first time)
      if (a.emote && a.emoteName === 'achoo') seen.achoo = true;
    });
    G.fx.burst = burst;
    return { ...r, ...seen, wob: r2(seen.wob), crouch: r2(seen.crouch), swish: r2(seen.swish), shake: r2(seen.shake), props: props(G), heldAfter: !!it.obj.userData.held };
  };
  {
    const bone = fav(S3.allosaurus, 'bone'), stump = fav(S3.styracosaurus, 'stump'), leaves = fav(S3.diplodocus, 'leafpile'), blossom = fav(S3.corythosaurus, 'blossom');
    // (crouch: lying down while it holds the bone, until it first puts it back; the browser's read it all along, and the
    // stretch after it, a crouch of 0.98, let a gnaw half lying down pass. Once put back it stays there: before 29 Dec
    // 2026 the act picked it up again one frame later and carried it through the stretch, found by this port)
    R.bone.push({ seed, ok: bone.went && bone.done && bone.bone && bone.held && bone.back && !bone.again && bone.crouch > 0.8 && !bone.heldAfter && bone.props === 0, bone });
    R.others.push({ seed, ok: [stump, leaves, blossom].every((x) => x.went && x.done && x.props === 0) && stump.wob > 0.1 && stump.leaves > 0 && leaves.swish > 0.6 && leaves.leaves >= 30
      && blossom.shake > 0.5 && blossom.leaves >= 20 && blossom.achoo, stump, leaves, blossom });
  }

  // the seesaw: the two of the four that are most alike in size ride it together, and their hips stay out of the grass
  {
    const T = G.together, A = Object.values(S3);
    let pair = null; for (let i = 0; i < A.length && !pair; i++) for (let j = i + 1; j < A.length && !pair; j++) if (seesawSimilar(A[i], A[j])) pair = [A[i], A[j]];
    if (!pair) R.seesaw.push({ seed, ok: false, pair: null });
    else {
      T.off = false; T.K = 1; for (const a of A) { a.stop(); a.setState(pair.includes(a) ? 'idle' : 'sleep'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; }
      let g = null; const st0 = T.start.bind(T); T.start = (...q) => { const x = st0(...q); if (x?.kind === 'seesaw') g = x; return x; };
      G.useItem('seesaw');
      const t0 = G.time, rec = { sat: 0, hips: 1e9 };
      until(() => {
        const s = G.items.seesaw ?? G.items.seesaws?.[0];
        if (s?.ride) for (const q of s.ride) if (q && !q.on) { rec.sat = Math.max(rec.sat, s.ride.filter((z) => z && !z.on).length); rec.hips = Math.min(rec.hips, q.a.model.boneWorld('hips', new V()).y); }
        const rides = g?.log?.filter((x) => x === 'ride').length ?? 0;
        return g && (g.done || rides >= 2);
      }, 120);
      const rides = g?.log?.filter((x) => x === 'ride').length ?? 0;
      T.start = st0; T.end?.('test'); T.off = true; for (const a of A) a.setState('idle');
      R.seesaw.push({ seed, ok: !!g && rides >= 1 && rec.sat === 2 && rec.hips > 0.05, pair: pair.map((a) => a.data.sp), started: !!g, rides, sat: rec.sat, hipsLow: r2(rec.hips), secs: r2(G.time - t0) });
    }
  }
}
const bad = (k) => R[k].filter((x) => !x.ok);
if (process.env.V) console.log(JSON.stringify({ hands, ...R })); // (V=1: the numbers of a pass too)
check(`…in the close-up the Allosaurus claps (its hands meet), the Styracosaurus' crown lights up (and goes out again), the Diplodocus swishes its tail far to the side (whoosh, no crack), notes come out of the Corythosaurus' crest (${parks(R.tricks.length)})`,
  !bad('tricks').length && Object.values(hands).every((k) => k < 0.6) && !errs.length, { hands, bad: bad('tricks').slice(0, 2), errs });
check(`…at its chew bone the Allosaurus picks it up and gnaws it lying down, then puts it back and leaves it there (nothing left behind) (${parks(R.bone.length)})`, !bad('bone').length && !errs.length, { bad: bad('bone').slice(0, 2), errs });
check(`…the Styracosaurus rubs its side on the stump (it wobbles, bark flies); the Diplodocus swishes its tail through the leaf pile (leaves fly); the Corythosaurus shakes its blossom tree (petals fall) and sneezes (${parks(R.others.length)})`,
  !bad('others').length && !errs.length, { bad: bad('others').slice(0, 2), errs });
check(`…two of them ride the seesaw together, both seated in a tub (their hips above the grass) (${parks(R.seesaw.length)})`, !bad('seesaw').length && !errs.length, { bad: bad('seesaw').slice(0, 2), errs });

// ---- an old save with the first ten, all grown up: it opens with nobody lost, and a nest is due again, with only the later
// species in it (these four among them; a baby Diplodocus hatches)
{
  const ten = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus', 'pachycephalosaurus', 'iguanodon'];
  const areas = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach', 'snow', 'snow'];
  const out = [];
  for (const seed of seeds(1)) { // (one park by default: its only dice are the nest's choices, drawn 30–40 times)
    const { G, step } = await makeGame({ save: oldSave({ v: 5, sps: ten, areas, unlocked: ['look', 'roarrock', 'ferns', 'beach', 'snow'], xp: 120 }), seed });
    step(0.5);
    const later = (await mod('src/dino/species.js')).SPECIES_IDS.slice(10); // (these four and the two after them)
    G.wishes.off = true; G._checkMeter = () => {};
    const choices = new Set(); for (let i = 0; i < 40; i++) G._eggChoices().forEach((s) => choices.add(s));
    const r = { seed, dinos: G.save.dinos.map((d) => d.sp).join(), due: G._eggDue(), choices: [...choices].sort().join(), later: later.slice().sort().join() };
    const a = G.addDino('diplodocus', 11); // (as if hatched from that nest)
    step(0.5);
    r.baby = !!a && a.stage === 0 && G.actors.includes(a);
    r.ok = r.dinos === ten.join() && r.due && r.choices === r.later && SPECIES3.every((sp) => r.later.includes(sp)) && r.baby;
    out.push(r);
  }
  check(`…an old save with the first ten grown up opens with nobody lost; a nest is due again, with only the later species to hatch, these four among them (a baby Diplodocus hatches) (${parks(out.length)})`,
    out.every((r) => r.ok) && !errs.length, { bad: out.filter((r) => !r.ok).slice(0, 2), errs });
}
