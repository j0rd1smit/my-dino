// The decorations of the gift ladder's later rungs and the third wave's place on the ladder (#184; the browser steps were
// in tools/smoke-gifts.mjs and smoke-gifts3.mjs, which keep only their pictures): the longer ladder's rocket, slide,
// crystals and cactus, then the hot-air balloon, conch, carousel, lighthouse and digger; the third wave's treasure chest
// and snow globe. Each goes out from the places pocket where a finger drops it and is saved; a tap through the touch's own
// pick answers (never a star); some do something at night. On several seeds (SEEDS=10 for ten).
import { check } from './t.mjs';
import { giftPark, pageErrors, seeds, r2, gameModule, GIFT_DECOR, GIFT_DECOR2, GIFT_DECOR3, WAVE3, GIFT_OUTFITS, GIFT_TOYS, GIFT_OUTFITS2, GIFT_TOYS2, GIFT_OUTFITS3 } from './lib-gifts.mjs';
const errs = pageErrors();
const UNLOCK = [...Object.keys(GIFT_OUTFITS), ...GIFT_TOYS, ...GIFT_DECOR, ...Object.keys(GIFT_OUTFITS2), ...GIFT_TOYS2, ...GIFT_DECOR2, ...Object.keys(GIFT_OUTFITS3), ...GIFT_DECOR3];
const R = {};
const put = (name, seed, ok, info) => (R[name] ??= []).push({ seed, ok: !!ok, info });
/** Out from the places pocket: every one there, where the finger let go, in the pocket (and not before it was unlocked), in the save. */
const outOk = (G, D, placed, before) => ({ bad: placed.bad, off: placed.off, out: D.filter((id) => G.decor.has(id)).length, owned: D.every((id) => G.decorOwned.includes(id)) && !D.some((id) => before.includes(id)) /* (not before they were unlocked) */, saved: D.every((id) => G.here.decor.some((d) => d.id === id)) });
const okOut = (o, n) => !o.bad.length && !o.off.length && o.out === n && o.owned && o.saved;

async function wave(seed) {
  const P = await giftPark({ seed, unlock: UNLOCK }), { G, g, until, step } = P;
  // ---------------------------------------------------------------- the longer ladder's four (smoke-gifts.mjs)
  g.quiet();
  const p1 = g.place({ rocket: [-0.45, -0.5], slide: [0.4, -0.5], crystals: [-0.6, 0.3], cactus: [0.6, 0.3] }), d = p1.items, o1 = outOk(G, GIFT_DECOR, p1, P.before.decor);
  put('decor', seed, okOut(o1, 4), o1);
  const R1 = d.rocket.obj.userData, C = d.crystals.obj.userData, K = d.cactus.obj.userData, S = d.slide.obj.userData;
  const d0 = { l: R1.launches, c: C.chimes, b: K.blooms };
  const hits = [g.poke(d.rocket), g.poke(d.crystals), g.poke(d.cactus)];
  step(0.6);
  const mid = { h: r2(R1.height()), g: r2(C.glow()) };
  step(4);
  const d1 = { l: R1.launches, c: C.chimes, b: K.blooms, h: r2(R1.height()) };
  put('taps', seed, hits.every(Boolean) && d1.l === d0.l + 1 && d1.c === d0.c + 1 && d1.b === d0.b + 1 && mid.h > 0.8 && d1.h < 0.05 && mid.g > 0.3 && g.paid === 0, { hits, d0, mid, d1, paid: g.paid });
  // the slide: a tap calls a small free one (the kid or the baby), who climbs up and slides down; no grown-up free and no
  // small one: the ball rolls down by itself
  g.quiet(); g.only('triceratops', 'stegosaurus'); const r0 = G.favourites.rides ?? 0;
  const hitS = g.poke(d.slide);
  const rode = until(() => (G.favourites.rides ?? 0) > r0, 30);
  until(() => G.actors.every((a) => a.state !== 'fav'), 20);
  g.only(); const ro = S.rolls;
  g.poke(d.slide);
  const rolled = until(() => S.rolls > ro, 10);
  put('slide', seed, hitS && rode && rolled && g.paid === 0, { hitS, rode, rolled, paid: g.paid });
  // at night the crystals glow softly
  G.setNight(true);
  const dark = until(() => G.night && G.world.night > 0.95, 30);
  step(1);
  const glow = r2(C.glow());
  G.setNight(false);
  const morning = until(() => !G.night && G.mode === 'play', 30);
  put('crystals', seed, dark && glow > 0.15 && morning, { dark, glow, morning });

  // ---------------------------------------------------------------- its second wave's five (smoke-gifts.mjs)
  g.quiet(); G.decor.load([]); g.paid = 0;
  const p2 = g.place({ hotairballoon: [-0.5, -0.75], conch: [0.55, 0.25], carousel: [0.05, -0.55], lighthouse: [0.6, -0.55], digger: [-0.55, 0.25] }), e = p2.items, o2 = outOk(G, GIFT_DECOR2, p2, P.before.decor);
  put('decor2', seed, okOut(o2, 5), o2);
  const H = e.hotairballoon.obj.userData, Co = e.conch.obj.userData, Ca = e.carousel.obj.userData, L = e.lighthouse.obj.userData, Dg = e.digger.obj.userData;
  const e0 = { r: H.rises, p: Co.peeks, s: Ca.spins, w: L.sweeps, d: Dg.scoops, h: r2(H.height()) };
  const hits2 = GIFT_DECOR2.map((id) => g.poke(e[id]));
  step(0.4);
  const beam = r2(L.beam());
  step(1.2);
  const e1 = { h: r2(H.height()), out: r2(Co.out()), speed: r2(Ca.speed()), busy: Dg.busy() };
  step(7);
  const e2 = { r: H.rises, p: Co.peeks, s: Ca.spins, w: L.sweeps, d: Dg.scoops, h: r2(H.height()), out: r2(Co.out()), speed: r2(Ca.speed()), busy: Dg.busy(), beam: L.beam() };
  put('taps2', seed, hits2.every(Boolean) && e2.r === e0.r + 1 && e2.p === e0.p + 1 && e2.s === e0.s + 1 && e2.w === e0.w + 1 && e2.d === e0.d + 1 && e1.h > e0.h + 0.4 && e2.h < e0.h + 0.15
    && e1.out > 0.8 && e2.out < 0.1 && e1.speed > 1 && e2.speed < 0.2 && e1.busy && !e2.busy && beam > 0.3 && e2.beam === 0 && g.paid === 0, { hits2, e0, beam, e1, e2, paid: g.paid });
  // at night the lighthouse's lamp glows and its beam turns
  G.setNight(true);
  const dark2 = until(() => G.night && G.world.night > 0.95, 30);
  step(1);
  const lamp = { lamp: r2(L.glow()), beam: r2(L.beam()) };
  G.setNight(false);
  const morning2 = until(() => !G.night && G.mode === 'play', 30);
  put('lighthouse', seed, dark2 && lamp.lamp > 1 && lamp.beam > 0.3 && morning2, { dark2, ...lamp, morning2 });

  // ---------------------------------------------------------------- the third wave's two (smoke-gifts3.mjs)
  const heard = [], sfx = G.audio.sfx.bind(G.audio); G.audio.sfx = (n, o) => { heard.push(n); return sfx(n, o); }; // (the sounds asked for are written down)
  g.quiet(); G.decor.load([]);
  const p3 = g.place({ treasure: [-0.5, -0.45], snowglobe: [0.5, -0.45] }), f = p3.items, o3 = outOk(G, GIFT_DECOR3, p3, P.before.decor);
  put('decor3', seed, okOut(o3, 2), o3);
  const T = f.treasure.obj.userData, Sg = f.snowglobe.obj.userData;
  g.paid = 0; heard.length = 0;
  const f0 = { o: T.opens, s: Sg.swirls, lid: r2(T.lid()), up: r2(Sg.up()) };
  const hits3 = [g.poke(f.treasure), g.poke(f.snowglobe)];
  step(0.8);
  const f1 = { lid: r2(T.lid()), up: r2(Sg.up()) };
  step(9);
  const f2 = { o: T.opens, s: Sg.swirls, lid: r2(T.lid()), up: r2(Sg.up()) };
  put('taps3', seed, hits3.every(Boolean) && f2.o === f0.o + 1 && f2.s === f0.s + 1 && f0.lid < 0.05 && f1.lid > 0.8 && f2.lid < 0.05 && f0.up === 0 && f1.up > 0.4 && f2.up === 0 && g.paid === 0
    && ['creak', 'coins', 'twinkle'].every((n) => heard.includes(n)), { hits3, f0, f1, f2, paid: g.paid, heard: [...new Set(heard)] });
  // tapped again and again (a toddler's drum roll): every tap answers, nothing breaks, the lid never goes through the box
  { const o = T.opens, s = Sg.swirls; let lid = 0;
    for (let i = 0; i < 6; i++) { G.decor.poke(f.treasure); G.decor.poke(f.snowglobe); step(0.15); lid = Math.max(lid, T.lid()); }
    const roll = { o: T.opens - o, s: Sg.swirls - s, lid: r2(lid) };
    put('roll', seed, roll.o >= 1 && roll.s === 6 && roll.lid > 0.5 && roll.lid <= 1.01, roll); }
}

const SEEDS = seeds(3);
for (const seed of SEEDS) await wave(seed);
const { UNLOCK_ORDER, nextLadder } = await gameModule('ladder.js');
const NAMES = {
  decor: 'longer ladder: four new decorations go out from the places pocket where a finger drops them, are saved, and are in the pocket once unlocked (not before)',
  taps: '…a tap launches the rocket (up, and down on its parachute), chimes and lights the crystals, opens the cactus flower; no star',
  slide: '…a tap on the slide: a small one climbs up and slides down; with nobody free the ball rolls down it; no star',
  crystals: '…at night the crystals glow softly',
  decor2: 'second wave: five new decorations go out from the places pocket, are saved, and are in the pocket once unlocked (not before)',
  taps2: '…a tap: the hot-air balloon rises and comes back down, the crab peeks out of the conch, the carousel goes round, the lighthouse sweeps its beam, the digger scoops; no star',
  lighthouse: '…at night the lighthouse lamp glows and its beam turns',
  decor3: 'third wave: the treasure chest and the snow globe go out from the places pocket, are saved, and are in the pocket once unlocked (not before)',
  taps3: '…a tap: the chest\'s lid pops open (a creak and a jingle of coins) and shuts again; the snow swirls up in the globe (a music box) and settles; no star',
  roll: '…tapped again and again, each keeps answering, and nothing breaks',
};
for (const [k, name] of Object.entries(NAMES)) {
  const rs = R[k] ?? [], bad = rs.filter((x) => !x.ok);
  check(`${name} (${rs.length} seeds)`, rs.length === SEEDS.length && !bad.length && !errs.length, { bad: bad.slice(0, 3), errs: errs.slice(0, 3) });
}

// the ladder: the six come after the digger in this order (the written order: what a park with no dinosaur gets, the
// game asked with only `unlocked`); a park that had everything up to the digger gets the ski goggles and the island in
// its next two boxes, in its own order (the rest of their step, owner 1 Jan 2027), the island opening its window
// (a pure rule: Game._nextUnlock; a park's own order in the game: ladder-steps.test.mjs)
{
  const { Game } = await gameModule('game.js');
  const at = UNLOCK_ORDER.indexOf('digger'), next = (unlocked) => Game.prototype._nextUnlock.call({ save: { unlocked } });
  const lad = { tail: UNLOCK_ORDER.slice(at + 1, at + 7), first: next(UNLOCK_ORDER.slice(0, at + 1)), second: next([...UNLOCK_ORDER.slice(0, at + 1), 'skigoggles']) };
  check('…on the written ladder after the digger: ski goggles, the volcano island, tutu, treasure chest, knight\'s helmet, snow globe', JSON.stringify(lad.tail) === JSON.stringify(WAVE3) && lad.first === 'skigoggles' && lad.second === 'island', lad);
  // (seeds 1 and 4: the two orders of that step)
  const own = [1, 4].map((seed) => { const U = UNLOCK_ORDER.slice(0, at + 1), a = nextLadder(U, seed); return [a, nextLadder([...U, a], seed), nextLadder([...U, 'skigoggles', 'island'], seed)]; });
  check('…a park of its own: the ski goggles and the island in its next two boxes, either first, then the last step', own.every((o) => [o[0], o[1]].sort().join() === 'island,skigoggles' && WAVE3.slice(2).includes(o[2])) && own[0][0] !== own[1][0], own);
}
