// Two babies (#186): a second nest when the park's only baby stays a baby for SECOND_BABY minutes of park play, then
// the park keeps two and either one growing up brings the next nest; never three; not from the ninth egg on; a baby that
// stays a baby for BABY_GROWS minutes grows by itself (one point every BABY_DRIP s of play), with its growing-up show; his
// park (an old save) starts both clocks when this version first opens it, and a reload keeps them. notes/game-loop.md
// "Two babies". The long stretches of play run on ?care=60 (a game second is a minute of the play clock, save.playT,
// the clock the rules read); the idle check runs on the real clock.
import { readFileSync, readdirSync } from 'node:fs';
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
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A park of the live format. dinos: [species, xp, area, extra] in hatching order. */
function park(dinos, { playT = 30000, eggAt = 600, places = ['beach'], areas = {}, ...more } = {}) {
  return {
    v: 7, area: 'valley', intro: 9, open: OPEN, unlocked: ['look', 'cowboy', ...places, ...FAVS], stars: 0, rewards: 6, wishes: 80, playT, eggAt,
    settings: { ouch: false, poop: false }, nextId: dinos.length + 1,
    areas: { valley: { decor: [], pending: null }, ...Object.fromEntries(places.map((p) => [p, { decor: [], pending: null }])), ...areas },
    dinos: dinos.map(([sp, xp, area = 'valley', x = {}], i) => ({ id: i + 1, sp, seed: 7 + i, xp, area, ...x })), ...more,
  };
}

/**
 * The pictures kept, as a page keeps them (ui/icons.js `_cached`). Node draws no pixels, so every render came out empty,
 * counted as failed, and was built again at each ask, twice (the second go): over half of this file's time went into
 * the same dinosaurs' pictures, the close-up button's at every wish and the places' windows' at every refresh. Here a
 * render counts as good and its blank canvas is kept. Pictures' models draw no random numbers (PICTURE), so the parks
 * are the same (every value the checks read, V=1, the same as before).
 */
function keepPictures(G) {
  const snap = G.icons.snapshot;
  G.icons.snapshot = function (...a) { const c = snap.apply(this, a); this.failed = false; return c; };
}

/** Nothing in the way (no holiday box: it is the date's, not the rule's), and a watch on the babies: the most babies and nests at once, every step (never more than two, #186). */
function watch(H, most = 0) {
  const G = H.G;
  keepPictures(G);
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

/** The nest's distance from this dinosaur the moment it comes into the park (it is aimed in front of the one that grew up; the
 * dinosaur may walk on while it flies in). Read with `aim.at`. */
function aim(H, d) {
  const G = H.G, r = { at: null };
  G.every(() => { if (r.at == null && G.present?.kind === 'egg') { const a = G.actors.find((x) => x.data === d); r.at = a ? r2(Math.hypot(G.present.pos.x - a.pos.x, G.present.pos.z - a.pos.z)) : -1; } });
  return r;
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

const FIXTURES = new URL('../fixtures/', import.meta.url);
const OLD = readdirSync(FIXTURES).filter((f) => /^save-v\d+\.json$/.test(f)).sort();
const R = { his: [], care: [], idle: [], room: [], opens: [], old: [], late: [], away: [], follow: [], trip: [], pretrip: [], iris: [], album: [], asks: [] };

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
    r.back = { nest: nestAt(G), secs: n * 10, ran: r2(G.save.playT - p0), two: G.save.twoBabies === true }; // (a second nest that lands where he is sets the flag too)
    r.ok = r.idle.ran <= 62 && r.idle.still && !r.idle.nest && r.idle.rule === '' && r.back.nest === 'valley' && r.back.ran >= 90 && r.back.ran <= 112 && r.back.two;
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
    G.director.let('games'); // (the box held memory, the first game: the next moment waits a minute or until he opens the table, #191)
    r.still = { rule: eggRule(G.save), nest: nestAt(G) };
    G.save.areas.snow.pending = null; // (as if he opened the box waiting there)
    r.made = { rule: eggRule(G.save), nest: H.until(() => !!nestAt(G), 15) && nestAt(G) };
    r.ok = r.full.rule === '' && !r.full.nest && r.gift && r.opened && r.still.rule === '' && !r.still.nest && r.made.rule === 'second' && r.made.nest === 'snow';
  }

  // ---- no other place yet (his first park: four in the valley, the valley full): the second nest opens the beach for itself,
  // as any nest does (review of #186: nestRoom's "a place still to open")
  {
    const r = { seed }; R.opens.push(r);
    const save = park([['trex', 100], ['triceratops', 45], ['stegosaurus', 30], ['velociraptor', 4, 'valley', { babyAt: 30000 - 44 * 60 }]], { places: [] });
    const H = await open(save, seed), G = H.G, t0 = G.save.playT;
    r.before = { owned: G.areasOwned.slice(), rule: eggRule(G.save) };
    playTo(H, t0, 3, () => !!nestAt(G));
    r.nest = { at: r2(min(G, t0)), where: nestAt(G), owned: G.areasOwned.slice(), two: !!G.save.twoBabies };
    r.ok = same(r.before.owned, ['valley']) && r.before.rule === '' && r.nest.where === 'beach' && r.nest.at >= 0.9 && r.nest.at <= 3.5 && r.nest.owned.includes('beach') && r.nest.two;
  }

  // ---- every old save (tools/fixtures, versions 1 to 6) once the game runs, not only once loaded (review of #186): none
  // turns into a park that keeps two babies by itself (v1 and v2 already have two babies, v2 a nest too); they keep the
  // one-baby rule, so v1's two babies bring a nest only once neither is a baby any more. In the run's first park only (a
  // quarter of this file's time at every seed): the fixtures are the cases, the rule reads only the save's clocks and
  // flag, and another seed only walks the dinosaurs elsewhere (each fixture's clocks as loaded: tools/save-compat.mjs)
  for (const file of seed === seeds()[0] ? OLD : []) {
    const r = { seed, file }; R.old.push(r);
    const H = await open(JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8')), seed), G = H.G;
    const n0 = babies(G).length, nest0 = nestAt(G), v1 = file === 'save-v1.json';
    // (v2 was saved at night: the morning comes; the stars an old park saved bring gift boxes, which he opens: the rule is about eggs)
    if (G.night) { G.setNight(false); H.step(2); }
    G.save.stars = 0; G._updateMeter();
    const gifts = () => {
      for (let k = 0; k < 6 && H.until(() => G.present && G.present.kind !== 'egg' && G.present.prop.landed, 4); k++) {
        G.openPresent(); H.until(() => !G.rewards.active && G.mode === 'play', 60);
      }
    };
    gifts();
    let two = false; // (the flag is set only when a second baby's nest is sent: it is the sign of one)
    G.every(() => { two ||= !!G.save.twoBabies; });
    if (v1) { // (two babies at once, both clocks fresh: the first grows up, no nest; the second too, the nest)
      const [b1, b2] = babies(G), nest = () => !!nestAt(G) || G.present?.kind === 'egg';
      const wait = (sec) => { // (a nest within sec; a gift box that lands meanwhile he opens, it would hold the nest back)
        for (const end = G.time + sec; G.time < end && !nest();) {
          if (H.until(() => nest() || (G.present && G.present.kind !== 'egg' && G.present.prop.landed), end - G.time) && !nest()) gifts();
        }
        return nest();
      };
      r.one = raise(H, b1) && !wait(15);
      r.both = raise(H, b2) && wait(30);
    }
    const t0 = G.save.playT;
    playTo(H, t0, SECOND_BABY - 5);
    r.played = { babies: n0, nest0, nest: nestAt(G), two, mins: r2(min(G, t0)) };
    r.ok = !two && r.played.mins >= SECOND_BABY - 5.5 && (v1 ? n0 === 2 && r.one && r.both : n0 < 2 || nestAt(G) === nest0);
  }

  // ---- the late eggs (LATE_EGG dinosaurs): no second baby there; the baby grows by itself from BABY_GROWS minutes on, a
  // point every BABY_DRIP s of play (not times BABY_RATE), to a kid about an hour later, with its show, no stars; a reload
  // in between keeps its clock and its points. (The baby hatched 84 minutes before the park opens: long past SECOND_BABY,
  // so a second nest would come at once, and just short of BABY_GROWS. Its first 84 minutes are not played: nothing
  // happens to it in them, the rule reads only its clock.)
  {
    const r = { seed }; R.late.push(r);
    const save = park([['trex', 100], ['triceratops', 100], ['stegosaurus', 100], ['brachiosaurus', 100, 'beach'], ['ankylosaurus', 100, 'beach'],
      ['parasaurolophus', 100, 'beach'], ['spinosaurus', 100, 'beach'], ['velociraptor', 0, 'valley', { babyAt: 50000 - 84 * 60 }]], { playT: 50000 });
    let H = await open(save, seed), G = H.G;
    const t0 = G.save.dinos[7].babyAt, B = () => G.save.dinos[7], stars = G.save.stars;
    r.born = { ago: min(G, t0) };
    playTo(H, t0, 88); // (4 minutes of play after it opens: a second nest would be there by then)
    r.at88 = { nest: nestAt(G), rule: eggRule(G.save), xp: r2(B().xp) };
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
    r.ok = Math.abs(r.born.ago - 84) < 0.5 && !r.at88.nest && r.at88.rule === '' && r.at88.xp === 0 && r.at89.xp === 0 && r.at120.babyAt && Math.abs(r.at120.xp - 30 * 60 / BABY_DRIP) < 0.3
      && r.kid.at >= want && r.kid.at <= want + 0.5 && r.reload.stage === 0 && r.reload.saveStage === 1 && r.kid.show && r.kid.stage === 1 && r.kid.shown === 1 && r.kid.stars === 0
      && !r.kid.nest && r.kid.rule === '' && !r.kid.two;
  }

  // ---- a baby in another place grows by itself too (the play clock is the park's), but only up to the edge of a kid: it
  // becomes one where he is, so he sees its show, and the nest follows it. (It opens 147 minutes old, a point short of a
  // kid, as it would be by then: it reaches the edge in 3 minutes of play and waits there 7 more.)
  {
    const r = { seed }; R.away.push(r);
    const save = park([['trex', 100], ['triceratops', 100], ['stegosaurus', 100], ['brachiosaurus', 100], ['ankylosaurus', 100, 'beach'],
      ['parasaurolophus', 100, 'beach'], ['spinosaurus', 100, 'beach'], ['velociraptor', XP_KID - 1, 'beach', { babyAt: 50000 - 147 * 60 }]], { playT: 50000 });
    const H = await open(save, seed), G = H.G;
    const t0 = G.save.playT, B = () => G.save.dinos[7];
    let shows = 0; G.every(() => { if (G.growShow) shows++; });
    playTo(H, t0, 10);
    r.there = { xp: r2(B().xp), baby: isBaby(B()), show: !!G.growShow, shows };
    let show = false;
    G.every(() => { if (G.growShow?.actor?.data === B()) show = true; });
    const went = goTo(H, 'beach'), at = G.time;
    H.until(() => !isBaby(B()) && show && !G.growShow, 30);
    const a = G.actors.find((x) => x.data === B());
    r.here = { went, show, secs: r2(G.time - at), stage: a?.stage, xp: r2(B().xp) };
    r.ok = r.there.baby && r.there.xp >= XP_KID - 0.02 && !r.there.show && !r.there.shows && r.here.went && r.here.show && r.here.stage === 1 && r.here.secs < 12;
  }

  // ---- the nest follows a baby that grew up elsewhere (a park that keeps two babies, review of #186): the older baby lives
  // in the beach, he plays in the valley with the young one; no nest until he goes there, then the show, then the nest beside it
  {
    const r = { seed }; R.follow.push(r);
    const save = park([['trex', 100], ['triceratops', 45], ['stegosaurus', 3, 'valley', { babyAt: 30000 - 5 * 60 }], ['velociraptor', 19.5, 'beach', { babyAt: 30000 - 100 * 60 }]],
      { twoBabies: true });
    const H = await open(save, seed), G = H.G, t0 = G.save.playT, B = () => G.save.dinos[3];
    const win = () => [...G.hud.areasEl.children].find((w) => w.dataset.area === 'beach');
    playTo(H, t0, 5);
    r.called0 = win()?.classList.contains('call') ?? null; // (not yet: the window has not had its turn, or the baby is short of the edge)
    const called = H.until(() => win()?.classList.contains('call'), 20); // (a window beckons every 14 s: its baby waits at the edge of a kid, though a baby lives here too)
    r.there = { xp: r2(B().xp), baby: isBaby(B()), nest: nestAt(G), present: !!G.present, called };
    let show = false;
    G.every(() => { if (G.growShow?.actor?.data === B()) show = true; });
    const went = goTo(H, 'beach'), near = aim(H, B());
    H.until(() => show && !G.growShow, 30);
    const a = G.actors.find((x) => x.data === B()), landed = H.until(() => G.present?.kind === 'egg' && G.present.prop.landed, 15);
    r.here = { went, show, stage: a?.stage, landed, where: nestAt(G), near: near.at };
    r.ok = r.there.baby && r.there.xp >= XP_KID - 0.02 && !r.there.nest && !r.there.present && r.there.called === true && r.here.went && r.here.show && r.here.stage === 1
      && r.here.landed && r.here.where === 'beach' && r.here.near >= 0 && r.here.near < 2.5;
  }

  // ---- a trip starts the moment the baby here would become a kid (review of #186: the old place's dinosaurs are there until
  // the swap): it waits, like a baby elsewhere, and grows up when he comes back, with its show and the nest beside it
  {
    const r = { seed }; R.trip.push(r);
    const save = park([['trex', 100], ['triceratops', 45], ['velociraptor', 10], ['stegosaurus', 3, 'beach']], { twoBabies: true });
    const H = await open(save, seed), G = H.G, B = () => G.save.dinos[2];
    let shows = 0, crossed = null;
    G.every(() => { if (G.growShow?.actor?.data === B() && !shows) shows = 1; if (G.travelling && !isBaby(B())) crossed ??= G.save.area; });
    B().babyAt = G.save.playT - 100 * 60; B().xp = XP_KID - 0.002; // (the next step would make it a kid)
    r.left = G.goToArea('beach');
    H.until(() => G.save.area === 'beach' && !G.travelling && G.mode === 'play', 30);
    H.step(5);
    r.away = { baby: isBaby(B()), crossed, shows, nest: nestAt(G), present: G.present?.kind ?? null };
    const back = goTo(H, 'valley'), near = aim(H, B());
    H.until(() => shows && !G.growShow, 30);
    const a = G.actors.find((x) => x.data === B()), landed = H.until(() => G.present?.kind === 'egg' && G.present.prop.landed, 15);
    r.back = { back, shows, stage: a?.stage, landed, where: nestAt(G), near: near.at };
    r.ok = r.left && r.away.baby && !r.away.crossed && !r.away.shows && !r.away.nest && !r.away.present && r.back.back && r.back.shows && r.back.stage === 1
      && r.back.landed && r.back.where === 'valley' && r.back.near >= 0 && r.back.near < 2.5;
  }

  // ---- a trip asked for just after the baby here became a kid, before its show (the show waits a moment for the baby, and
  // longer while it eats: review of da85fae, #220): the window does nothing until the show has played here, and the nest
  // lands beside it here. Both ways a baby crosses: growing by itself, and food (his care, through reward)
  for (const how of ['drip', 'food']) {
    const r = { seed, how }; R.pretrip.push(r);
    const save = park([['trex', 100], ['triceratops', 45], ['stegosaurus', XP_KID - 0.002, 'valley', { babyAt: 30000 - 100 * 60 }]]);
    const H = await open(save, seed), G = H.G, B = () => G.save.dinos[2], a = G.actors.find((x) => x.data === B());
    let showAt = null; G.every(() => { if (G.growShow?.actor === a && showAt == null) showAt = G.save.area; });
    if (how === 'food') { B().babyAt = G.save.playT; G.reward(a, 'test', 2, 0); } // (a fresh baby: only the food can make it a kid)
    const crossed = H.until(() => a.growing || a.stage === 1, 10);
    r.tries = [];
    for (let k = 0; k < 4 && !G.growShow; k++) { r.tries.push(G.goToArea('beach')); H.step(0.3); } // (the window, tapped and tapped again)
    const near = aim(H, B());
    H.until(() => showAt && !G.growShow, 30);
    const landed = H.until(() => G.present?.kind === 'egg' && G.present.prop.landed, 15);
    r.got = { crossed, showAt, area: G.save.area, landed, where: nestAt(G) ?? (G.present?.kind === 'egg' ? G.save.area : null), near: near.at, after: goTo(H, 'beach') };
    r.ok = crossed && r.tries.length > 0 && !r.tries.some(Boolean) && r.got.showAt === 'valley' && r.got.landed && r.got.near >= 0 && r.got.near < 2.5 && r.got.after;
  }

  // ---- food that lands during the trip's window (its last bite in the half second before the places swap; review of
  // 5e2340c): the baby stops just short of a kid, as one in another place does; no show nowhere, no nest in the new place.
  // Back home, the next bite makes it a kid, with its show and the nest beside it
  {
    const r = { seed }; R.iris.push(r);
    const save = park([['trex', 100], ['triceratops', 45], ['stegosaurus', XP_KID - 0.01, 'valley', { babyAt: 30000 }]], { playT: 30000 });
    const H = await open(save, seed), G = H.G, B = () => G.save.dinos[2];
    let shows = 0; G.every(() => { if (G.growShow?.actor?.data === B()) shows++; });
    r.left = G.goToArea('beach');
    const a = G.actors.find((x) => x.data === B());
    r.during = G.travelling; G.reward(a, 'test', 2, 0); // (the last bite, while the window opens)
    r.edge = { baby: isBaby(B()), growing: !!a.growing };
    H.until(() => G.save.area === 'beach' && !G.travelling && G.mode === 'play', 30);
    H.step(5);
    r.away = { baby: isBaby(B()), shows, nest: nestAt(G), present: G.present?.kind ?? null };
    r.back = goTo(H, 'valley');
    const b = G.actors.find((x) => x.data === B()), near = aim(H, B());
    G.reward(b, 'test', 2, 0); // (he feeds it again)
    H.until(() => shows && !G.growShow, 30);
    const landed = H.until(() => G.present?.kind === 'egg' && G.present.prop.landed, 15);
    r.home = { stage: b.stage, landed, where: G.present?.kind === 'egg' ? G.save.area : nestAt(G), near: near.at };
    r.ok = r.left && r.during && r.edge.baby && !r.edge.growing && r.away.baby && !r.away.shows && !r.away.nest && !r.away.present && r.back
      && r.home.stage === 1 && r.home.landed && r.home.where === 'valley' && r.home.near >= 0 && r.home.near < 2.5;
  }

  // ---- the album open while a baby grows by itself (review of #186: the album keeps the park's play clock running): no
  // growing-up show under it; it plays once the album closes
  {
    const r = { seed }; R.album.push(r);
    const save = park([['trex', 100], ['triceratops', 100], ['stegosaurus', 100], ['brachiosaurus', 100, 'beach'], ['ankylosaurus', 100, 'beach'],
      ['parasaurolophus', 100, 'beach'], ['spinosaurus', 100, 'beach'], ['velociraptor', 19.5, 'valley', { babyAt: 50000 - 100 * 60 }]], { playT: 50000 });
    const H = await open(save, seed), G = H.G, B = () => G.save.dinos[7], U = G.hud;
    let under = false;
    G.every(() => { under ||= !!G.growShow && U.albumOpen; });
    U.openAlbum();
    H.step(15);
    r.open = { album: !!U.albumOpen, xp: r2(B().xp), under, show: !!G.growShow };
    U.closeOverlay();
    const at = G.time;
    H.until(() => !!G.growShow, 10);
    r.closed = { show: !!G.growShow, secs: r2(G.time - at) };
    H.until(() => !G.growShow, 20);
    r.kid = { stage: G.actors.find((x) => x.data === B())?.stage, under };
    r.ok = r.open.album && r.open.xp >= XP_KID && !r.open.under && !r.open.show && r.closed.show && r.closed.secs < 4 && r.kid.stage === 1 && !r.kid.under;
  }

  // ---- with two babies both ask the most (a baby's extra share went to the youngest only: the older baby, the one he
  // let wait, asked like a kid). Who the director picks, 4000 times: the two babies as often (within 10 %: a share one
  // point smaller, review of #186, gives 0.8), the grown-up seldom
  {
    const r = { seed }; R.asks.push(r);
    const H = await open(park([['trex', 100], ['triceratops', 0], ['stegosaurus', 0]], { twoBabies: true }), seed), G = H.G, W = G.wishes;
    const n = { 1: 0, 2: 0, 3: 0 };
    for (let k = 0; k < 4000; k++) {
      for (const w of [...W.list]) W._end(w, false, true);
      for (const a of G.actors) { a.wishAt = -1e9; a.stop(); a.setState('idle'); }
      const w = W._next(); if (w) n[w.actor.data.id]++;
    }
    r.n = n; r.ratio = r2(n[2] / Math.max(1, n[3]));
    r.ok = r.ratio > 0.9 && r.ratio < 1.11 && n[1] < n[2] / 2 && n[1] + n[2] + n[3] > 3500;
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
check(`no other place yet (the valley full): the second nest opens the beach for itself (${parks(R.opens.length)})`,
  !bad('opens').length, bad('opens').slice(0, 2));
check(`every old save (${OLD.join(', ')}), played ${SECOND_BABY - 5} minutes: none becomes a park that keeps two babies by itself (two babies at once in an old park are not a second baby), no extra nest; v1's two babies bring a nest only once both are kids (the one-baby rule) (${parks(R.old.length / OLD.length)})`,
  !bad('old').length, bad('old').slice(0, 2));
check(`the late eggs (${LATE_EGG} dinosaurs): no second baby; the baby grows by itself from ${BABY_GROWS} minutes of play on, one point every ${BABY_DRIP} s, a kid an hour later with its show, no stars; a reload keeps its clock and points, and one right as it becomes a kid still shows the growing up (${parks(R.late.length)})`,
  !bad('late').length, bad('late').slice(0, 2));
check(`…a baby in another place grows by itself up to the edge of a kid and becomes one when he goes there, with its show (${parks(R.away.length)})`,
  !bad('away').length, bad('away').slice(0, 2));
check(`…and the nest follows it there: none while he is elsewhere (its window beckons, though a baby lives here too), then the show, then the nest beside it (a park that keeps two babies) (${parks(R.follow.length)})`,
  !bad('follow').length, bad('follow').slice(0, 2));
check(`a trip that starts as the baby here would become a kid: it waits (no show nowhere, no nest in the new place) and grows up when he comes back, the nest beside it (${parks(R.trip.length)})`,
  !bad('trip').length, bad('trip').slice(0, 2));
check(`a window tapped just after the baby here became a kid, by itself or from food, before its show (#220): the trip waits, the show plays here and the nest lands beside it; then the window works (${parks(R.pretrip.length / 2)})`,
  !bad('pretrip').length, bad('pretrip').slice(0, 2));
check(`food that lands while the trip's window opens (the last bite before the places swap): the baby stays just short of a kid, no show nowhere, no nest in the new place; back home the next bite grows it up, the nest beside it (${parks(R.iris.length)})`,
  !bad('iris').length, bad('iris').slice(0, 2));
check(`the album open while a baby grows by itself: no growing-up show under it, it plays when the album closes (${parks(R.album.length)})`,
  !bad('album').length, bad('album').slice(0, 2));
check(`with two babies both ask the most: the older baby about as often as the newest, the grown-up seldom (${parks(R.asks.length)})`,
  !bad('asks').length, bad('asks').slice(0, 2));
