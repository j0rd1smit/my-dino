// Two babies (#186): a second nest when the park's only baby stays a baby for SECOND_BABY minutes of park play, then
// the park keeps two and either one growing up brings the next nest; never three; not from the ninth egg on; a baby that
// stays a baby for BABY_GROWS minutes grows by itself (one point every BABY_DRIP s of play), with its growing-up show; his
// park (an old save) starts both clocks when this version first opens it, and a reload keeps them. notes/game-loop.md
// "Two babies". The long stretches of play run on ?care=60 (a game second is a minute of the play clock, save.playT,
// the clock the rules read); the idle check runs on the real clock.
import { makeGame, hushConsole, seeds, r2, reloadFrom } from './lib-story.mjs';
import { check } from './t.mjs';

hushConsole();
const mod = (p) => import(new URL('../../' + p, import.meta.url).href);
const { eggRule, SECOND_BABY, BABY_GROWS, BABY_DRIP, LATE_EGG } = await mod('src/game.js');
const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js');
const { AREA_IDS } = await mod('src/engine/save.js');
const { stageForXp, XP_KID } = await mod('src/dino/growth.js');

const FAST = 'calm=weather,games,ouch,piles,favourites,wishes&still=0&care=60';
const OPEN = { food: true, toys: true, visit: true, night: true, look: true, dress: true, album: true, place: true, whistle: true };
const FAVS = SPECIES_IDS.map((s) => SPECIES[s].favourite);
const isBaby = (d) => stageForXp(d.xp ?? 0) === 0;
const babies = (G) => G.save.dinos.filter(isBaby);
const nestAt = (G) => AREA_IDS.find((id) => G.save.areas[id]?.pending?.kind === 'egg') ?? null;
const min = (G, t0) => r2((G.save.playT - t0) / 60);

/** A park of the live format. dinos: [species, xp, area, extra] in hatching order. */
function park(dinos, { playT = 30000, eggAt = 600, places = ['beach'], areas = {}, ...more } = {}) {
  return {
    v: 7, area: 'valley', intro: 9, open: OPEN, unlocked: ['look', 'cowboy', ...places, ...FAVS], stars: 0, rewards: 6, wishes: 80, playT, eggAt,
    settings: { ouch: false, poop: false }, nextId: dinos.length + 1,
    areas: { valley: { decor: [], pending: null }, ...Object.fromEntries(places.map((p) => [p, { decor: [], pending: null }])), ...areas },
    dinos: dinos.map(([sp, xp, area = 'valley', x = {}], i) => ({ id: i + 1, sp, seed: 7 + i, xp, area, ...x })), ...more,
  };
}

/** Nothing in the way (no holiday box: it is the date's, not the rule's), and a watch on the babies: the most babies and nests at once, every step (never more than two, #186). */
function watch(H, most = 0) {
  const G = H.G;
  G._holidayGift = () => false;
  H.most = most;
  G.every(() => { H.most = Math.max(H.most, babies(G).length + AREA_IDS.filter((id) => G.save.areas[id]?.pending?.kind === 'egg').length); });
  return H;
}

/** A game of that park, watched. */
async function open(save, seed, params = FAST) {
  const H = await makeGame({ save, seed, params }), { G, until } = H;
  until(() => G.started && G.mode === 'play' && !G.rewards.active, 30);
  return watch(H);
}

/** Play on (care=60: a game second is a minute) until the play clock has gone `m` minutes past t0, or f() holds. */
const playTo = (H, t0, m, f = () => false) => H.until(() => f() || H.G.save.playT >= t0 + m * 60, m + 30);

/** Go to that place (the window's way, on the game's clock). */
function goTo(H, id) {
  const { G, until } = H;
  if (G.save.area === id) return true;
  until(() => G.canTravel(id), 30);
  G.goToArea(id);
  return until(() => G.save.area === id && !G.travelling && G.mode === 'play', 30);
}

/** The nest that waits: go to its place, it lands, he opens it, an egg hatches. True when the new baby is in the park. */
function hatch(H) {
  const { G, until } = H, id = nestAt(G), n = G.save.dinos.length;
  if (!id || !goTo(H, id)) return false;
  if (!until(() => G.present?.kind === 'egg' && G.present.prop.landed, 60)) return false;
  G.openPresent();
  return until(() => !G.rewards.active && G.save.dinos.length === n + 1 && G.mode === 'play', 120);
}

/** He raises this baby (its care, through reward): it grows to a kid and its show plays. */
function raise(H, d) {
  const { G, until } = H;
  if (!goTo(H, d.area)) return false;
  const a = G.actors.find((x) => x.data === d);
  d.xp = Math.max(d.xp, XP_KID - 0.1); G.reward(a, 'test', 2, 0);
  return until(() => a.stage === 1 && !G.growShow, 60);
}

const R = { his: [], care: [], idle: [], room: [], late: [], away: [], asks: [] };

for (const seed of seeds()) {
  // ---- his park (owner, 30 Dec 2026): four in the valley, the youngest a baby that hatched long ago (eggAt), the beach
  // his and empty; a save of the live version: no babyAt, no twoBabies. The clocks start when this version opens it.
  {
    const r = { seed }; R.his.push(r);
    let H = await open(park([['trex', 100], ['triceratops', 45], ['stegosaurus', 30], ['velociraptor', 4]]), seed);
    let G = H.G;
    const t0 = G.save.playT, B = () => G.save.dinos[3];
    r.load = { babyAt: B().babyAt === t0, eggAt: G.save.eggAt, rule: eggRule(G.save), two: !!G.save.twoBabies };
    playTo(H, t0, 5);
    r.at5 = { nest: nestAt(G), rule: eggRule(G.save) };
    playTo(H, t0, 30);
    // (the page reloaded half way: the clock goes on from where it was, it does not start again)
    H = watch(await reloadFrom(H, { seed, params: FAST }), H.most); G = H.G;
    r.reload = { playT: r2((G.save.playT - t0) / 60), babyAt: B().babyAt === t0 };
    playTo(H, t0, 44.5);
    r.at44 = { nest: nestAt(G), rule: eggRule(G.save), baby: isBaby(B()) };
    playTo(H, t0, 50, () => !!nestAt(G));
    r.nest = { at: min(G, t0), where: nestAt(G), baby: isBaby(B()), here: G.save.area };
    // the second baby hatches (in the beach: the valley is full); from now on the park keeps two
    r.hatch2 = hatch(H) && babies(G).length === 2;
    H.step(0.1);
    r.two = !!G.save.twoBabies;
    // either one growing up brings the next nest at once: first the older (his valley baby), then the newest
    const grow = (d) => {
      const ok = raise(H, d), at = G.time, nest = H.until(() => !!nestAt(G) || !!G.present, 15) && nestAt(G);
      return { ok, nest: !!nest, secs: r2(G.time - at), babies: babies(G).length };
    };
    r.first = grow(B());
    r.hatch3 = hatch(H) && babies(G).length === 2;
    r.second = grow(G.save.dinos.at(-1));
    r.hatch4 = hatch(H) && babies(G).length === 2;
    // two babies, the older one a baby for long past SECOND_BABY: no third (until one of them grows)
    const t1 = G.save.playT, oldest = () => (G.save.playT - Math.min(...babies(G).map((d) => d.babyAt))) / 60;
    goTo(H, 'valley');
    playTo(H, t1, 60, () => !!nestAt(G) || oldest() >= SECOND_BABY + 5);
    r.three = { nest: nestAt(G), rule: eggRule(G.save), babies: babies(G).length, oldest: r2(oldest()) };
    // a reload with two babies: the park still keeps two, so one growing up brings the next nest at once
    H = watch(await reloadFrom(H, { seed, params: FAST }), H.most); G = H.G;
    r.reload2 = { two: !!G.save.twoBabies, babies: babies(G).length };
    r.third = grow(babies(G)[0]);
    r.most = H.most;
    r.ok = r.load.babyAt && r.load.rule === '' && !r.load.two && !r.at5.nest && r.reload.babyAt && r.reload.playT >= 29.9 && r.reload.playT <= 30.1
      && !r.at44.nest && r.at44.rule === '' && r.at44.baby && r.nest.where === 'beach' && r.nest.at >= SECOND_BABY && r.nest.at <= SECOND_BABY + 1 && r.nest.baby;
    r.ok2 = r.hatch2 && r.two && r.first.ok && r.first.nest && r.first.secs < 12 && r.hatch3 && r.second.ok && r.second.nest && r.second.secs < 12 && r.hatch4;
    r.ok3 = !r.three.nest && r.three.rule === '' && r.three.babies === 2 && r.three.oldest > SECOND_BABY && r.three.oldest < BABY_GROWS && r.reload2.two && r.reload2.babies === 2
      && r.third.ok && r.third.nest && r.third.secs < 12 && r.most === 2;
  }

  // ---- he raises the baby in time: the usual nest beside it, one baby again, and the new baby's clock starts at its hatch
  {
    const r = { seed }; R.care.push(r);
    const H = await open(park([['trex', 100], ['triceratops', 45], ['stegosaurus', 0]], { playT: 3000 }), seed), G = H.G;
    const t0 = G.save.playT, d = G.save.dinos[2];
    playTo(H, t0, 20);
    r.before = { nest: nestAt(G), rule: eggRule(G.save) };
    const grew = raise(H, d), a = G.actors.find((x) => x.data === d), at = G.time;
    const landed = H.until(() => G.present?.kind === 'egg' && G.present.prop.landed, 15);
    r.nest = { grew, landed, rule: G.present?.kind === 'egg' ? 'landed' : eggRule(G.save), secs: r2(G.time - at), near: landed ? r2(Math.hypot(G.present.pos.x - a.pos.x, G.present.pos.z - a.pos.z)) : null };
    r.hatch = hatch(H);
    H.step(0.1);
    const t1 = G.save.playT, nb = G.save.dinos.at(-1);
    r.after = { babies: babies(G).length, two: !!G.save.twoBabies, clock: nb.babyAt === t1 || Math.abs(nb.babyAt - t1) < 30 };
    playTo(H, t1, 44.5);
    r.at44 = { nest: nestAt(G), rule: eggRule(G.save) };
    playTo(H, t1, 50, () => !!nestAt(G));
    r.later = { at: min(G, t1), nest: nestAt(G), most: H.most };
    r.ok = !r.before.nest && r.before.rule === '' && r.nest.grew && r.nest.landed && r.nest.secs < 12 && r.nest.near < 3 && r.hatch && r.after.babies === 1 && !r.after.two && r.after.clock
      && !r.at44.nest && r.at44.rule === '' && r.later.nest === 'beach' && r.later.at >= SECOND_BABY && r.later.at <= SECOND_BABY + 1 && r.later.most <= 2;
  }

  // ---- nobody touching: time stands still (#64), and so do the babies' clocks; he touches again and it comes (real clock)
  {
    const r = { seed }; R.idle.push(r);
    const save = park([['trex', 100], ['triceratops', 45], ['stegosaurus', 3, 'valley', { babyAt: 3000 - 43.5 * 60 }]], { playT: 3000 });
    const H = await open(save, seed, 'calm=weather,games,ouch,piles,favourites,wishes&still=60'), G = H.G;
    G.touched();
    const p0 = G.save.playT;
    H.step(200); // (200 s with no touch: the clock runs for the first 60 only)
    r.idle = { ran: r2(G.save.playT - p0), still: G.still, nest: nestAt(G), rule: eggRule(G.save) };
    let n = 0;
    while (!nestAt(G) && n++ < 12) { G.touched(); H.step(10); }
    r.back = { nest: nestAt(G), secs: n * 10, ran: r2(G.save.playT - p0) };
    r.ok = r.idle.ran <= 62 && r.idle.still && !r.idle.nest && r.idle.rule === '' && r.back.nest === 'valley' && r.back.ran >= 90 && r.back.ran <= 112;
  }

  // ---- no room for a second nest (every place he has is full or has a box waiting, none left to open): no nest, and the
  // gift boxes still come; a box opened elsewhere makes room and the nest goes there
  {
    const r = { seed }; R.room.push(r);
    const box = { decor: [], pending: { kind: 'gift', sp: [] } };
    const others = AREA_IDS.filter((id) => id !== 'valley');
    const save = park([['trex', 100], ['triceratops', 45], ['stegosaurus', 30], ['velociraptor', 4, 'valley', { babyAt: 30000 - 50 * 60 }]],
      { places: others, areas: Object.fromEntries(others.map((id) => [id, JSON.parse(JSON.stringify(box))])) });
    const H = await open(save, seed), G = H.G;
    H.step(3);
    r.full = { rule: eggRule(G.save), nest: nestAt(G) };
    G.save.stars = G.starsNeeded; G._updateMeter();
    r.gift = H.until(() => G.present?.kind === 'gift' && G.present.prop.landed, 30);
    G.openPresent();
    r.opened = H.until(() => !G.rewards.active && G.mode === 'play' && !G.here.pending, 60);
    r.still = { rule: eggRule(G.save), nest: nestAt(G) };
    G.save.areas.snow.pending = null; // (as if he opened the box waiting there)
    r.made = { rule: eggRule(G.save), nest: H.until(() => !!nestAt(G), 15) && nestAt(G) };
    r.ok = r.full.rule === '' && !r.full.nest && r.gift && r.opened && r.still.rule === '' && !r.still.nest && r.made.rule === 'second' && r.made.nest === 'snow';
  }

  // ---- the late eggs (LATE_EGG dinosaurs): no second baby there; the baby grows by itself from BABY_GROWS minutes on, a
  // point every BABY_DRIP s of play (not times BABY_RATE), to a kid about an hour later, with its show, no stars; a reload
  // in between keeps its clock and its points
  {
    const r = { seed }; R.late.push(r);
    const save = park([['trex', 100], ['triceratops', 100], ['stegosaurus', 100], ['brachiosaurus', 100, 'beach'], ['ankylosaurus', 100, 'beach'],
      ['parasaurolophus', 100, 'beach'], ['spinosaurus', 100, 'beach'], ['velociraptor', 0]], { playT: 50000 });
    let H = await open(save, seed), G = H.G;
    const t0 = G.save.playT, B = () => G.save.dinos[7], stars = G.save.stars;
    playTo(H, t0, 46);
    r.at46 = { nest: nestAt(G), rule: eggRule(G.save), xp: r2(B().xp) };
    playTo(H, t0, BABY_GROWS - 0.5);
    r.at89 = { xp: r2(B().xp) };
    playTo(H, t0, BABY_GROWS + 30);
    H = watch(await reloadFrom(H, { seed, params: FAST }), H.most); G = H.G;
    r.at120 = { xp: r2(B().xp), babyAt: B().babyAt === t0 };
    playTo(H, t0, BABY_GROWS + 70, () => !isBaby(B()));
    const at = min(G, t0);
    // (the tablet closed right as it became a kid, before its show: the show comes after the reload, #40)
    H = watch(await reloadFrom(H, { seed, params: FAST }), H.most); G = H.G;
    let a = G.actors.find((x) => x.data === B()), show = false;
    r.reload = { stage: a?.stage, saveStage: stageForXp(B().xp) };
    G.every(() => { if (G.growShow?.actor?.data === B()) show = true; });
    H.until(() => show && !G.growShow && a?.stage === 1, 30);
    r.kid = { at, show, stage: a?.stage, shown: B().shown, stars: G.save.stars - stars, nest: nestAt(G), rule: eggRule(G.save), two: !!G.save.twoBabies };
    const want = BABY_GROWS + XP_KID * BABY_DRIP / 60; // (from nothing: 90 + 60 minutes)
    r.ok = !r.at46.nest && r.at46.rule === '' && r.at46.xp === 0 && r.at89.xp === 0 && r.at120.babyAt && Math.abs(r.at120.xp - 30 * 60 / BABY_DRIP) < 0.3
      && r.kid.at >= want && r.kid.at <= want + 0.5 && r.reload.stage === 0 && r.reload.saveStage === 1 && r.kid.show && r.kid.stage === 1 && r.kid.shown === 1 && r.kid.stars === 0
      && !r.kid.nest && r.kid.rule === '' && !r.kid.two;
  }

  // ---- a baby in another place grows by itself too (the play clock is the park's), but only up to the edge of a kid: it
  // becomes one where he is, so he sees its show, and the nest follows it
  {
    const r = { seed }; R.away.push(r);
    const save = park([['trex', 100], ['triceratops', 100], ['stegosaurus', 100], ['brachiosaurus', 100], ['ankylosaurus', 100, 'beach'],
      ['parasaurolophus', 100, 'beach'], ['spinosaurus', 100, 'beach'], ['velociraptor', 0, 'beach']], { playT: 50000 });
    const H = await open(save, seed), G = H.G;
    const t0 = G.save.playT, B = () => G.save.dinos[7];
    playTo(H, t0, BABY_GROWS + 65);
    r.there = { xp: r2(B().xp), baby: isBaby(B()), show: !!G.growShow };
    let show = false;
    G.every(() => { if (G.growShow?.actor?.data === B()) show = true; });
    const went = goTo(H, 'beach'), at = G.time;
    H.until(() => !isBaby(B()) && show && !G.growShow, 30);
    const a = G.actors.find((x) => x.data === B());
    r.here = { went, show, secs: r2(G.time - at), stage: a?.stage, xp: r2(B().xp) };
    r.ok = r.there.baby && r.there.xp >= XP_KID - 0.02 && !r.there.show && r.here.went && r.here.show && r.here.stage === 1 && r.here.secs < 12;
  }

  // ---- with two babies both ask the most (a baby's extra share went to the youngest only: the older baby, the one he
  // let wait, asked like a kid). Who the director picks, 300 times: the two babies about as often, the grown-up seldom
  {
    const r = { seed }; R.asks.push(r);
    const H = await open(park([['trex', 100], ['triceratops', 0], ['stegosaurus', 0]], { twoBabies: true }), seed), G = H.G, W = G.wishes;
    const n = { 1: 0, 2: 0, 3: 0 };
    for (let k = 0; k < 300; k++) {
      for (const w of [...W.list]) W._end(w, false, true);
      for (const a of G.actors) { a.wishAt = -1e9; a.stop(); a.setState('idle'); }
      const w = W._next(); if (w) n[w.actor.data.id]++;
    }
    r.n = n; r.ratio = r2(n[2] / Math.max(1, n[3]));
    r.ok = r.ratio > 0.75 && r.ratio < 1.33 && n[1] < n[2] / 2 && n[1] + n[2] + n[3] > 250;
  }
}

if (process.env.V) console.log(JSON.stringify(R));
const bad = (k, f = 'ok') => R[k].filter((x) => !x[f]);
const parks = (n) => `${n} park${n === 1 ? '' : 's'}`;
check(`his park, an old save (four in the valley, the baby hatched long ago): the clock starts when this version opens it, not at the old hatch (no nest at once), and a reload half way keeps it; the second nest comes after ${SECOND_BABY} minutes of play, not before, while the first is still a baby (in the beach: the valley is full) (${parks(R.his.length)})`,
  !bad('his').length, bad('his').slice(0, 2));
check(`…the second baby hatches and the park keeps two from now on: either one growing up brings the next nest at once (the older, then the newest) (${parks(R.his.length)})`,
  !bad('his', 'ok2').length, bad('his', 'ok2').slice(0, 2));
check(`…never three: with two babies, one a baby for long past ${SECOND_BABY} minutes, no nest; at no step more than two babies and nests together; after a reload the park still keeps two (one growing up: the nest at once) (${parks(R.his.length)})`,
  !bad('his', 'ok3').length, bad('his', 'ok3').slice(0, 2));
check(`a baby he raises within ${SECOND_BABY} minutes: the usual nest beside it, then one baby again (no "two babies"), and the next second nest counts from the new baby's hatch (${parks(R.care.length)})`,
  !bad('care').length, bad('care').slice(0, 2));
check(`nobody touching (time stands still after a minute, #64): the second nest's clock stands still too; he plays again and it comes (${parks(R.idle.length)})`,
  !bad('idle').length, bad('idle').slice(0, 2));
check(`no room for a second nest (every place full or a box waiting there): none, and the gift boxes still come; a box opened elsewhere makes room and it goes there (${parks(R.room.length)})`,
  !bad('room').length, bad('room').slice(0, 2));
check(`the late eggs (${LATE_EGG} dinosaurs): no second baby; the baby grows by itself from ${BABY_GROWS} minutes of play on, one point every ${BABY_DRIP} s, a kid an hour later with its show, no stars; a reload keeps its clock and points, and one right as it becomes a kid still shows the growing up (${parks(R.late.length)})`,
  !bad('late').length, bad('late').slice(0, 2));
check(`…a baby in another place grows by itself up to the edge of a kid and becomes one when he goes there, with its show (${parks(R.away.length)})`,
  !bad('away').length, bad('away').slice(0, 2));
check(`with two babies both ask the most: the older baby about as often as the newest, the grown-up seldom (${parks(R.asks.length)})`,
  !bad('asks').length, bad('asks').slice(0, 2));
