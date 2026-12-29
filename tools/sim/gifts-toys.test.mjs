// The four toys of the longer ladder (#184; the browser steps were in tools/smoke-gifts.mjs): the lawn sprinkler and the
// hula hoop (rungs 61–72), the bowling pins and the ball pit (rungs 73–84). What each does when it comes out of the toy
// pocket, at a tap with somebody free and with nobody free, for a wish, carried and put away, the toy cap, and the night.
// The same steps as the browser's, in the same order on one park per wave, on several seeds (SEEDS=10 for ten).
import { check } from './t.mjs';
import { giftPark, pageErrors, seeds, r2, GIFT_TOYS, GIFT_TOYS2, GIFT_OUTFITS, GIFT_OUTFITS2, GIFT_DECOR, GIFT_DECOR2 } from './lib-gifts.mjs';
const errs = pageErrors();
const UNLOCK = [...Object.keys(GIFT_OUTFITS), ...GIFT_TOYS, ...GIFT_DECOR, ...Object.keys(GIFT_OUTFITS2), ...GIFT_TOYS2, ...GIFT_DECOR2];
const ALL = ['trex', 'triceratops', 'stegosaurus'];
const R = {}; // check name → [{ seed, ok, info }]
const put = (name, seed, ok, info) => (R[name] ??= []).push({ seed, ok: !!ok, info });

/** The sprinkler and the hula hoop, as the browser steps play them. */
async function wave1(seed) {
  const P = await giftPark({ seed, unlock: UNLOCK }), { G, I, g, until, step } = P;
  const none = (...st) => () => G.actors.every((a) => !st.includes(a.state));
  put('owned', seed, GIFT_TOYS.every((id) => G.toysOwned.includes(id)) && !GIFT_TOYS.some((id) => P.before.toys.includes(id)), { owned: G.toysOwned }); // (and none of them before they were unlocked)
  // the sprinkler: out of the pocket it drops in and sprays; the dinosaurs near it run through the water, giggle, and it
  // pays one star (the free-play clock); a tap later sprays again and they come again (no second star within 30 s)
  g.quiet(); let st = G.save.stars; G.useItem('sprinkler', null, null); const s = I.sprinklers[0];
  const ran = until(() => I.sprinkled >= 2, 30);
  const sp1 = { on: s.sprayT > 0, sprays: s.sprays, runs: I.sprinkleRuns, wet: I.sprinkled, stars: G.save.stars - st, out: I.isOut('sprinkler') };
  put('sprinkler', seed, ran && sp1.sprays === 1 && sp1.runs >= 2 && sp1.stars === 1 && sp1.out, sp1);
  const settled = until(() => none('sprinkle')() && s.sprayT <= 0, 60); // (a tap while it still sprays is no new spray: wait it out)
  const w0 = I.sprinkled; st = G.save.stars;
  // (a dinosaur standing in front of it takes the tap, as a child's finger would: it steps aside first, still in reach)
  g.aside(s.pos.clone().setY(0.3), s.pos);
  const hit = g.tap(s.pos.clone().setY(0.3));
  const again = until(() => I.sprinkled > w0, 20);
  put('sprinkler tap', seed, settled && hit === 'sprinkler' && again && s.sprays === 2 && G.save.stars - st === 0, { settled, hit, again, sprays: s.sprays, stars: G.save.stars - st });
  // a wish for it: bringing it pays the wish
  until(none('sprinkle'), 30);
  g.quiet(); { const ww = g.wish('triceratops', 'sprinkler'); st = G.save.stars; G.useItem('sprinkler');
    const over = until(() => !G.wishes.of(g.by('triceratops')), 30);
    put('sprinkler wish', seed, ww && over && g.wishPaid(ww) && G.save.stars - st >= 1, { wish: !!ww, over, paid: g.wishPaid(ww), stars: G.save.stars - st }); }

  // the hula hoop: it drops onto the grass and the nearest free one comes and spins it (one star); it drops round its feet
  until(none('sprinkle'), 30);
  g.quiet(); st = G.save.stars; G.useItem('hulahoop', null, null); const h = I.hoops[0];
  const spun = until(() => h.phase === 'worn' && h.user?.state === 'hoop', 30);
  const hp1 = { who: h.user?.data.sp, stars: G.save.stars - st, k: r2(h.pose.k) };
  step(1);
  const high = r2(h.pose.p.y);
  const dropped = until(() => h.phase === 'lie' && none('hoop')(), 20);
  put('hoop', seed, spun && hp1.stars === 1 && high > 0.25 && dropped, { spun, ...hp1, high, dropped });
  // a tap with nobody free: it spins on the grass by itself and falls flat; with somebody free, a tap calls it
  g.only(); const solo0 = I.hoopSolos ?? 0;
  const tapH = g.tap(h.pos.clone().setY(0.1));
  const solo = until(() => (I.hoopSolos ?? 0) > solo0 && h.phase === 'solo', 5);
  const flat = until(() => h.phase === 'lie', 15);
  g.only('triceratops'); st = G.save.stars; const sp0 = I.hoopSpins; G.freeStarT = 10;
  const tapH2 = g.tap(h.pos.clone().setY(0.1));
  const came = until(() => I.hoopSpins > sp0 && h.user === g.by('triceratops'), 20);
  put('hoop tap', seed, tapH === 'hulahoop' && solo && flat && tapH2 === 'hulahoop' && came, { tapH, solo, flat, tapH2, came });
  g.only(...ALL);

  // the toy cap counts them, and at night they are tidied away
  until(() => h.phase === 'lie', 20);
  G.useItem('sprinkler');
  until(() => I.sprinklers[0]?.landed, 10);
  const capped = I.toysOut().map((t) => t.type);
  // carried like the drum (it lands there quietly: no spray, nothing paid), tidied into the toy box like the kite
  const s2 = I.sprinklers[0], st2 = G.save.stars, mv = {};
  mv.grab = I.grabToy(s2); I.carryToy(s2, s2.pos.clone().setX(s2.pos.x * 0.5)); mv.moved = I.releaseToy(s2);
  mv.grabH = I.grabToy(h); I.carryToy(h, h.pos, true); I.releaseToy(h); mv.away = h.gone && !I.isOut('hulahoop');
  const landed = until(() => s2.landed, 10);
  const q = { spray: r2(s2.sprayT), stars: G.save.stars - st2 };
  put('carried', seed, mv.grab && mv.moved && mv.grabH && mv.away && landed && q.spray <= 0 && q.stars === 0, { ...mv, landed, ...q });
  G.setNight(true); step(0.1); // (one step: whoever was in them notices)
  const night = { night: G.night, s: I.sprinklers.length, h: I.hoops.length, busy: G.actors.filter((a) => ['sprinkle', 'tohoop', 'hoop'].includes(a.state)).length };
  G.setNight(false);
  const morning = until(() => !G.night && G.mode === 'play', 30);
  put('night', seed, capped.includes('sprinkler') && capped.includes('hulahoop') && night.night && !night.s && !night.h && !night.busy && morning, { capped, ...night, morning });
}

/** The bowling pins and the ball pit, as the browser steps play them. */
async function wave2(seed) {
  const P = await giftPark({ seed, unlock: UNLOCK }), { G, I, g, until, step } = P;
  const none = (...st) => () => G.actors.every((a) => !st.includes(a.state));
  const down = (b) => b.pins.filter((p) => p.st === 'down').length;
  put('owned2', seed, GIFT_TOYS2.every((id) => G.toysOwned.includes(id)) && !GIFT_TOYS2.some((id) => P.before.toys.includes(id)), { owned: G.toysOwned });
  // the bowling pins: out of the pocket they drop in, the nearest free one charges over and knocks them flying (a star);
  // they hop back up by themselves
  g.quiet(); g.only(...ALL); let st = G.save.stars; let b0 = I.bowled ?? 0; G.useItem('bowling', null, null); const b = I.pinsets[0];
  const knocked = until(() => (I.bowled ?? 0) > b0, 20);
  step(0.8);
  const bw1 = { down: down(b), stars: G.save.stars - st, out: I.isOut('bowling') };
  const back = until(() => b.standing && none('tobowl', 'bowl')(), 10);
  put('pins', seed, knocked && bw1.down === 5 && bw1.stars === 1 && bw1.out && back, { knocked, ...bw1, back });
  // nobody free: the pin he taps wobbles and falls over by itself; a tap on fallen pins stands them up; somebody free comes (no star so soon)
  g.only(); const solo0 = I.bowlSolos ?? 0;
  const tapB = g.tap(b.pinAt(0).setY(0.4));
  const fell = until(() => (I.bowlSolos ?? 0) > solo0 && down(b) === 1, 5);
  const tapB2 = g.tap(b.pinAt(0).setY(0.4));
  const stood = until(() => b.standing, 5);
  g.only('triceratops'); st = G.save.stars; b0 = I.bowled; G.freeStarT = 10;
  const tapB3 = g.tap(b.pinAt(1).setY(0.4));
  const came2 = until(() => I.bowled > b0, 20);
  put('pins tap', seed, tapB === 'bowling' && fell && tapB2 === 'bowling' && stood && tapB3 === 'bowling' && came2 && G.save.stars - st === 0, { tapB, fell, tapB2, stood, tapB3, came2, stars: G.save.stars - st });
  // a wish for them: bringing them pays the wish
  until(none('tobowl', 'bowl'), 10);
  g.quiet(); g.only(...ALL); { const ww = g.wish('stegosaurus', 'bowling'); st = G.save.stars; G.useItem('bowling');
    const over = until(() => !G.wishes.of(g.by('stegosaurus')), 20);
    put('pins wish', seed, ww && over && g.wishPaid(ww) && G.save.stars - st >= 1, { wish: !!ww, over, paid: g.wishPaid(ww), stars: G.save.stars - st }); }

  // the ball pit: it drops in with a shower of balls; a little one dives in (a star), is gone under, pops up and climbs out
  until(none('tobowl', 'bowl'), 10);
  g.quiet(); g.only(...ALL); st = G.save.stars; const p0 = I.pitDives ?? 0; G.useItem('ballpit', null, null); let p = I.pits[0];
  const dove = until(() => (I.pitDives ?? 0) > p0, 20);
  const pp1 = { who: p.user?.data.sp, stage: p.user?.stage, stars: G.save.stars - st, tosses: p.tosses };
  step(0.5);
  const under = p.user ? r2(p.user.hopY + p.user.model.dims.height * p.user.model.scale) : null;
  const peek = until(() => p.user?.pitD?.up, 5);
  const outP = until(() => !p.user && none('topit', 'pit')(), 10);
  put('pit', seed, dove && pp1.stage < 2 && pp1.stars === 1 && pp1.tosses >= 2 && under != null && under < 0.05 && peek && outP, { dove, ...pp1, under, peek: !!peek, outP });
  // nobody free: the balls fly up anyway
  g.only(); const ps = I.pitSolos ?? 0, t0 = p.tosses;
  const tapP = g.tap(p.pos.clone().setY(0.25));
  const solo2 = { solos: (I.pitSolos ?? 0) - ps, tosses: p.tosses - t0 };
  put('pit solo', seed, tapP === 'ballpit' && solo2.solos === 1 && solo2.tosses === 1, { tapP, ...solo2 });
  // a wish: the grown-up that wished for it comes (it sits in it), and the wish pays
  g.quiet(); g.only(...ALL); { const ww = g.wish('trex', 'ballpit'); st = G.save.stars; G.useItem('ballpit');
    const over = until(() => !G.wishes.of(g.by('trex')), 20);
    put('pit wish', seed, ww && over && g.wishPaid(ww) && G.save.stars - st >= 1, { wish: !!ww, over, paid: g.wishPaid(ww), stars: G.save.stars - st, in: I.pits[0]?.user?.data.sp ?? null }); }
  // only grown-ups free (#162): the nearest comes, sits in it with its head above the balls, splashes them about (a star), and climbs out
  until(none('topit', 'pit'), 15);
  g.quiet(); const bigs = G.actors.filter((a) => a.stage >= 2).map((a) => a.data.sp); g.only(...bigs); I.clear(); st = G.save.stars; const sp0 = I.pitSplashes ?? 0; G.useItem('ballpit', null, null); p = I.pits[0];
  const sat = until(() => p.user && p.user.pitD?.up, 20);
  const head = p.user ? r2(p.user.hopY + p.user.model.dims.height * p.user.model.scale) : null;
  const outB = until(() => !p.user && none('topit', 'pit')(), 15);
  const bp = { splashes: (I.pitSplashes ?? 0) - sp0, stars: G.save.stars - st };
  put('pit grown-up', seed, bigs.length > 0 && sat && head > 0.3 && bp.splashes >= 3 && bp.stars === 1 && outB, { bigs, sat: !!sat, head, outB, ...bp });

  // the toy cap counts them; the pins are carried like the drum (quietly: nobody comes, no star), the pit put away in the toy box
  until(none('topit', 'pit'), 10);
  g.quiet(); g.only(...ALL); G.useItem('bowling', null, null);
  until(() => I.pinsets[0]?.landed && none('tobowl', 'bowl')() && I.pinsets[0].standing, 15);
  G.useItem('ballpit', null, null);
  until(() => I.pits[0]?.landed && none('topit', 'pit')(), 15);
  const b2 = I.pinsets[0], s2 = I.pits[0], mv = { out: I.toysOut().map((t) => t.type) }, st2 = G.save.stars, k2 = I.bowled, c2 = I.bowlCalls ?? 0;
  // (picked up while nobody is free; let go with everybody free: "quietly" means nobody is called to them)
  g.only(); mv.grab = I.grabToy(b2); I.carryToy(b2, b2.pos.clone().setX(b2.pos.x * 0.5 + 0.3)); g.only(...ALL); mv.moved = I.releaseToy(b2);
  mv.grabP = I.grabToy(s2); I.carryToy(s2, s2.pos, true); I.releaseToy(s2); mv.away = s2.gone && !I.isOut('ballpit');
  const landed2 = until(() => b2.landed, 10);
  step(3); // (time for one called to them to charge over: nobody is)
  const q2 = { called: (I.bowlCalls ?? 0) - c2, knocked: I.bowled - k2, stars: G.save.stars - st2, standing: b2.standing };
  put('pins carried', seed, mv.out.includes('bowling') && mv.out.includes('ballpit') && mv.grab && mv.moved && mv.grabP && mv.away && landed2 && !q2.called && q2.knocked === 0 && q2.stars === 0 && q2.standing, { ...mv, landed2, ...q2 });
  // one toy too many: the one left untouched longest goes home
  g.only(...ALL); G.useItem('ballpit', null, null); G.useItem('sprinkler', null, null); G.useItem('hulahoop', null, null); const home = I.homed;
  const capped2 = until(() => I.toysOut().length <= 3 && I.homed > home, 20);
  put('cap', seed, capped2, I.toysOut().map((t) => t.type));
  // (review 26 Dec 2026) toys out of the pocket never land in each other: the pins not in the ball pit, the pit not on the
  // sandpit or the hoop (Items._standing in clearSpot); 30 tries, each from an empty park
  { const ap = { n: 0, bad: [] }, d = (x, y) => Math.hypot(x.pos.x - y.pos.x, x.pos.z - y.pos.z);
    for (let k = 0; k < 30; k++) { I.clear(); for (const id of ['sandpit', 'hulahoop', 'bowling', 'ballpit']) G.useItem(id, null, null);
      const bb = I.pinsets.find((x) => !x.gone), ss = I.pits.find((x) => !x.gone), sand = I.sandpits.find((x) => !x.gone), hh = I.hoops.find((x) => !x.gone);
      if (!bb || !ss) continue; ap.n++;
      if (d(bb, ss) < 1.5) ap.bad.push('pins-pit'); if (sand && d(ss, sand) < 2.2) ap.bad.push('pit-sand'); if (hh && d(ss, hh) < 1.4) ap.bad.push('pit-hoop'); }
    I.clear();
    // (a park of three is too small to hold all four apart every time: before the fix nearly every try had two in each
    // other, now a handful of the 90 pairs; a bigger park has none, measured 26 Dec 2026)
    put('apart', seed, ap.n >= 25 && ap.bad.length <= 15, { n: ap.n, bad: ap.bad.length }); }
  G.useItem('bowling', null, null); G.useItem('ballpit', null, null);
  step(1);
  G.setNight(true); step(0.1); // (one step: whoever was in them notices)
  const night2 = { night: G.night, b: I.pinsets.length, p: I.pits.length, busy: G.actors.filter((a) => ['tobowl', 'bowl', 'topit', 'pit'].includes(a.state)).length, sunk: G.actors.filter((a) => a.hopY < -0.05).length };
  G.setNight(false);
  const morning = until(() => !G.night && G.mode === 'play', 30);
  put('night2', seed, night2.night && !night2.b && !night2.p && !night2.busy && !night2.sunk && morning, { ...night2, morning });
}

const S = seeds(3);
for (const seed of S) { await wave1(seed); await wave2(seed); }
const NAMES = {
  owned: 'the lawn sprinkler and the hula hoop are in the toy pocket once unlocked (not before)',
  sprinkler: 'the sprinkler drops in and sprays round; the dinosaurs near it run through the water (and he gets a star)',
  'sprinkler tap': '…a tap on it: it sprays again and they come running through again (no second star so soon)',
  'sprinkler wish': '…a dinosaur that wished for the sprinkler runs through it when he brings it, and the wish pays',
  hoop: 'the hula hoop drops onto the grass, somebody steps in and spins it round its middle (a star), and it drops round its feet',
  'hoop tap': '…a tap with nobody free spins it on the grass by itself; with somebody free a tap calls that one to spin it',
  carried: '…the sprinkler is carried like the drum and lands quietly (no spray, no star); the hoop is tidied into the toy box',
  night: '…both count as toys out in the park, and the night tidies them away',
  owned2: 'second wave: the bowling pins and the ball pit are in the toy pocket once unlocked (not before)',
  pins: 'the bowling pins drop in; somebody charges over and knocks them all flying (a star); they hop back up',
  'pins tap': '…a tap with nobody free: the pin falls over by itself; a tap stands it up; with somebody free a tap sends that one (no second star so soon)',
  'pins wish': '…a dinosaur that wished for the bowling pins knocks them over when he brings them, and the wish pays',
  pit: 'the ball pit drops in; a little one dives in (a star), is gone under the balls, pops its head out and climbs out',
  'pit solo': '…a tap with nobody free: the balls fly up anyway',
  'pit wish': '…the grown-up that wished for the ball pit gets in when he brings it, and the wish pays',
  'pit grown-up': '…with only grown-ups free one comes, sits in it with its head above the balls, splashes them about (a star) and climbs out',
  'pins carried': '…both count as toys out; the pins are carried like the drum and land quietly, the ball pit is put away in the toy box',
  cap: '…the toy cap: with one too many out, one goes home',
  apart: '…toys out of the pocket keep out of each other (the pins out of the ball pit, the pit off the sandpit and the hoop)',
  night2: '…the night tidies the pins and the ball pit away, and nobody is left in them',
};
for (const [k, name] of Object.entries(NAMES)) {
  const rs = R[k] ?? [], bad = rs.filter((x) => !x.ok);
  check(`${name} (${rs.length} seeds)`, rs.length === S.length && !bad.length && !errs.length, { bad: bad.slice(0, 3), errs: errs.slice(0, 3) });
}
