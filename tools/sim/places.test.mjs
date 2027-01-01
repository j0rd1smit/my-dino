// The places in node (#144): a dinosaur never has no place to live. The places are gifts on the star ladder, but a
// nest that fits nowhere opens the next place by itself (Game._eggArea), and a loaded park opens one for whoever does
// not fit (fitAreas). The browser's places section (tools/smoke-places.mjs) twinned; what stays there needs the page:
// the windows' columns on a sideways phone, the park framed beside them, and the island's window picture.
// 1. a full valley: the next nest opens the beach (dev/scenarios.json "valley-full"), it waits there, it hatches there;
// 2. a gift box waiting in the only place with room: the nest opens the next place instead (one present per area);
// 3. every place full or with a box waiting: the nest waits (nobody is homeless), and comes once a box is opened;
// 4. a park of the current format with five in one place (a link, a file): the next place opens, nobody is lost;
// 5. (#143) the gift ladder's order: a new game gets it as written, an old park never three toys in a row;
// 7. a newer game's decoration stays in the save; 8. the volcano island: the sea, a near volcano, its sights.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, tapEl, reloadFrom } from './lib-story.mjs';
import { SPECIES } from '../../src/dino/species.js';
import { UNLOCK_ORDER as L, FIRST_LADDER as F, nextLadder, parkSeed, parkSteps } from '../../src/ladder.js';
import { TOY_IDS } from '../../src/world/items.js';
import { SIGHTS } from '../../src/world/sights.js';
import { makePuddle } from '../../src/world/decor.js';

hushConsole();
const OPEN = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'whistle'].map((k) => [k, true]));
// (nothing asks for anything, nobody gets a bump or a pile, no favourite thing of its own accord: only nests)
const calm = (G) => { G.favourites.pay = () => false; G.save.settings.ouch = false; G.save.settings.poop = false; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true); };
const where = (G) => ({ area: G.save.area, owned: [...G.areasOwned], lives: Object.fromEntries(G.areasOwned.map((id) => [id, G.livesIn(id).length])),
  pending: Object.fromEntries(Object.entries(G.save.areas).map(([k, A]) => [k, A?.pending?.kind ?? null])), present: G.present ? [G.present.kind, G.present.prop.landed] : null,
  wins: [...G.hud.areasEl.querySelectorAll('.win')].map((w) => w.dataset.area + (w.classList.contains('nest') ? ':nest' : '') + (w.classList.contains('cur') ? '*' : '')), travelling: !!G.travelling, rewards: !!G.rewards.active });
const roomOk = (G) => G.areasOwned.every((id) => G.livesIn(id).length + (G.save.areas[id]?.pending?.kind === 'egg' ? 1 : 0) <= 4);
const tapWin = (H, id) => { const w = H.G.hud.areasEl.querySelector(`.win[data-area="${id}"]`); if (w) tapEl(H, w); return !!w; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const go = (H, id) => { H.G.goToArea(id); return H.until(() => H.G.save.area === id && !H.G.travelling, 60); };

const R = { one: [], two: [], three: [], four: [], nest: [], five: [], again: [], kept: [], isl: [], err: [] };
// (a group that throws is a failing row, not a crash: a mutant that breaks a step early must fail a check, #184)
const group = async (seed, name, fn) => { try { await fn(); } catch (e) { R.err.push({ seed, name, err: String(e?.stack ?? e).slice(0, 300) }); } };
for (const seed of seeds()) {
  // 1. a full valley (four, the youngest about to be a kid) and no beach yet: the nest opens the beach and waits there
  await group(seed, 'one', async () => {
    // (its first four steps its own: its own first hat and toy, #236; the written ones in the scenario)
    const own = (s) => { const mine = parkSteps(parkSeed(s.dinos)).slice(0, 4).flat(), w = L.slice(0, 4); s.unlocked = [...mine, ...s.unlocked.filter((u) => !w.includes(u) && !mine.includes(u))]; };
    const H = await makeGame({ scenario: 'valley-full', seed, edit: own }), G = H.G;
    H.until(() => G.started && G.mode === 'play' && G.actors.length === 4, 60);
    calm(G);
    // (one point more makes the youngest a kid; a later baby grows at BABY_RATE, so it starts just under 20)
    const before = { owned: [...G.areasOwned], next: G._nextUnlock() };
    const a = G.actors.reduce((m, x) => (x.data.xp < m.data.xp ? x : m)); a.data.xp = 19.95; G.reward(a, 'test', 1, 0);
    const sent = H.until(() => !G.growShow && G.save.areas.beach?.pending?.kind === 'egg', 90);
    H.step(0.8); // (the nest flies into its window)
    const one = where(G), next = nextLadder(G.save.unlocked, parkSeed(G.save.dinos)); // (the ladder's own next in the park's order: a park of four gets memory first, the games' track, #191)
    R.one.push({ seed, sent, before, one, next, beach: G.save.unlocked.includes('beach') });
    const tapped = tapWin(H, 'beach');
    H.until(() => G.save.area === 'beach' && !G.travelling, 20);
    const landed = H.until(() => G.present?.kind === 'egg' && G.present.prop.landed, 30);
    G.openPresent();
    const hatched = H.until(() => !G.rewards.active && G.save.dinos.length === 5, 90);
    const two = where(G);
    R.two.push({ seed, tapped, landed, hatched, two, room: roomOk(G) });

    // 2. back in the full valley; a gift box waits in the beach (one present per area): the next nest opens the snow
    go(H, 'valley');
    G.save.stars = 0; G._updateMeter(); G.save.areas.beach.pending = { kind: 'gift', sp: [] };
    const d = G.save.dinos.find((x) => x.area === 'beach'); d.xp = 25; G.persist(); G._checkMeter(); // (time stands still in the beach: it grew in the save)
    const snow = H.until(() => G.save.areas.snow?.pending?.kind === 'egg', 20);
    H.step(0.8);
    R.three.push({ seed, snow, three: where(G), room: roomOk(G) });
  });

  // 3. every place full or with a box waiting: no nest anywhere (nobody homeless); it comes once a box is opened
  await group(seed, 'full', async () => {
    const fav = Object.keys(SPECIES).map((sp) => SPECIES[sp].favourite).filter(Boolean);
    const sp9 = Object.keys(SPECIES).slice(0, 9), home = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach', 'snow'];
    const save = { v: 5, open: OPEN, unlocked: ['look', 'cowboy', 'flowerbed', 'trampoline', 'beach', 'snow', 'desert', 'jungle', 'island', ...fav], intro: 9, wishes: 60, stars: 0, rewards: 7,
      area: 'valley', settings: { ouch: false, poop: false },
      areas: { valley: { decor: [], pending: null }, beach: { decor: [], pending: null }, snow: { decor: [], pending: { kind: 'gift', sp: [] } }, desert: { decor: [], pending: { kind: 'gift', sp: [] } }, jungle: { decor: [], pending: { kind: 'gift', sp: [] } }, island: { decor: [], pending: { kind: 'gift', sp: [] } } },
      dinos: sp9.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: 150, area: home[i] })) };
    const H = await makeGame({ save, seed }), G = H.G;
    H.until(() => G.started && G.mode === 'play' && G.actors.length > 0, 60);
    calm(G);
    const as = (patch) => { const s = JSON.parse(JSON.stringify(G.save)); patch(s); return G._eggArea.call(Object.assign(Object.create(G), { save: s })); };
    const pure = { due: G._eggDue(), none: as(() => {}), snowFree: as((s) => { s.areas.snow.pending = null; }), inSnow: as((s) => { s.area = 'snow'; }),
      // (two places with room: the one he stands in, though another comes first in the row)
      here: as((s) => { s.areas.snow.pending = null; s.areas.desert.pending = null; s.area = 'desert'; }) };
    G._checkMeter();
    H.step(4);
    R.four.push({ seed, pure, four: where(G), room: roomOk(G) });
    tapWin(H, 'snow');
    H.until(() => G.save.area === 'snow' && !G.travelling, 20);
    const box = H.until(() => G.present?.kind === 'gift' && G.present.prop.landed, 30);
    G.openPresent();
    H.until(() => !G.rewards.active && G.mode === 'play', 120);
    const nest = H.until(() => G.save.area === 'snow' && G.here.pending?.kind === 'egg', 90); // (the box held memory, the first game: the next moment waits a minute, or until the table opens, #191)
    R.nest.push({ seed, box, nest, room: roomOk(G), at: where(G) });
  });

  // 4. a park of the current format with five in one place (a link or a file written so): the beach opens for the fifth
  await group(seed, 'five', async () => {
    const sp5 = Object.keys(SPECIES).slice(0, 5);
    const save = { v: 5, open: OPEN, unlocked: ['look'], intro: 9, wishes: 30, stars: 0, rewards: 1, area: 'valley', settings: { ouch: false, poop: false },
      dinos: sp5.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: i === 4 ? 3 : 90, area: 'valley' })) };
    let H = await makeGame({ save, seed }), G = H.G;
    H.until(() => G.started && G.mode === 'play' && G.actors.length > 0, 60);
    calm(G);
    H.step(0.8); // (the windows and the nest settle)
    const five = where(G);
    R.five.push({ seed, five, actors: G.actors.length, newest: G.livesIn('valley').some((d) => d.id === 5) });
    H = await reloadFrom(H, { seed }); G = H.G;
    H.until(() => G.started && G.actors.length > 0, 60);
    R.again.push({ seed, ok: same(where(G).lives, five.lives) && same(where(G).owned, five.owned), again: where(G) });
  });

  // 7. a decoration this copy cannot build (a newer game's) is kept in the save through a trip, never dropped (review 26
  //    Dec 2026); 8. the volcano island (the sixth place): the sea and a volcano in one place, the volcano near and big
  //    (the binoculars' volcano and its lava sit on it), dark volcanic sand, its own puddle; every sight of the sea and of
  //    the volcano can be found there (the geyser cannot: not by the water). Its window picture is the browser's.
  await group(seed, 'island', async () => {
    const H = await makeGame({ scenario: 'everything', seed, params: 'calm=weather,games&still=0&lang=en' }), G = H.G;
    H.until(() => G.started && G.mode === 'play', 60);
    G.applyUnlock('island'); for (const d of G.save.dinos) if (d.area === 'island') d.area = 'valley'; G.save.dinos[0].area = G.save.dinos[1].area = 'island';
    const there = go(H, 'island') && H.until(() => G.actors.length === 2, 10);
    go(H, 'valley');
    G.save.areas.island.decor.push({ id: 'notyetadecor', u: 0.4, v: 0.5 });
    go(H, 'island'); go(H, 'valley');
    R.kept.push({ seed, there, kept: G.save.areas.island.decor.filter((d) => d.id === 'notyetadecor').length });
    go(H, 'island'); H.step(1); // (the sights rebuild for a new place in their own step: a trip in node can end without one)
    const W = G.world, T = W.theme, S = G.sights, V = W.volcanoTop;
    while (S.arriveNext()); // (every later sight has come)
    const fits = Object.keys(SIGHTS).filter((id) => S._fits(id, false));
    let puddle = false; try { const p = makePuddle('island'); puddle = p.children.length > 0; } catch { /* (fails below) */ }
    const g = T.ground[0], lum = ((g >> 16) & 255) * 0.3 + ((g >> 8) & 255) * 0.59 + (g & 255) * 0.11;
    R.isl.push({ seed, theme: W.themeId, water: !!W.water, volcano: !!V && V.z > -60 && V.y > 21, lava: !!S.lava, atVolcano: !!S.all().find((s) => s.id === 'volcano' && s.pos === V),
      sea: ['plesiosaur', 'mosasaur', 'rhamphorhynchus', 'deinosuchus', 'turtle'].every((id) => fits.includes(id)), hot: ['volcano', 'lava'].every((id) => fits.includes(id)), geyser: fits.includes('geyser'), n: fits.length,
      puddle, lum: Math.round(lum) });
  });
}

check('a full valley (#144): the next nest opens the beach by itself and waits in its window; nobody moves, and the gift ladder skips the beach',
  R.one.every((r) => r.sent && r.before.owned.join() === 'valley' && r.one.owned.join() === 'valley,beach' && r.one.lives.valley === 4 && r.one.wins.includes('beach:nest') && r.beach && r.next !== 'beach' && ['shades', 'pinwheel'].includes(r.next)), R.one);
check('…a tap on its window goes there, the nest lands and hatches: the baby lives in the beach, every place within its room',
  R.two.every((r) => r.tapped && r.landed && r.hatched && r.two.area === 'beach' && r.two.lives.beach === 1 && r.two.lives.valley === 4 && r.room), R.two);
check('…a gift box waiting in the only place with room: the nest opens the snow instead, and the box stays where it was',
  R.three.every((r) => r.snow && r.three.owned.join() === 'valley,beach,snow' && r.three.pending.beach === 'gift' && r.three.wins.includes('snow:nest') && r.room), R.three);
check('every place full or with a gift box waiting: the nest waits (no place is lost, nobody is homeless); a box opened, or he stands in its place, and it fits',
  R.four.every((r) => r.pure.due === true && r.pure.none === null && r.pure.snowFree === 'snow' && r.pure.inSnow === 'snow' && r.pure.here === 'desert' && !Object.values(r.four.pending).includes('egg') && r.four.owned.length === 6 && r.room), R.four);
check('…he goes to the snow and opens its box: then the nest comes, there', R.nest.every((r) => r.box && r.nest && r.room), R.nest);
check('a loaded park with five in one place: four here (the newest baby among them), the fifth lives in the beach that opened, two windows',
  R.five.every((r) => r.five.owned.join() === 'valley,beach' && r.five.lives.valley === 4 && r.five.lives.beach === 1 && r.five.wins.length === 2 && r.actors === 4 && r.newest), R.five);
check('…and a reload (the save as stored, in a new game) keeps it', R.again.every((r) => r.ok), R.again);
{
  // 5. the gift ladder's order (#143), the written order (asked with only `unlocked`: no dinosaur, no seed; a park's own
  //    order: ladder-steps.test.mjs and save-compat): a new game gets the ladder as it stands; a park from before the
  //    reorder catches up on the toys it missed, but never three toys in a row (Game._nextUnlock)
  const H = await makeGame({ seed: 1 }), G = H.G;
  const next = (unlocked) => G._nextUnlock.call({ save: { unlocked } });
  const order = { fresh: L.every((u, k) => next(L.slice(0, k)) === u) && next([...L]) === null, early: next(F.slice(0, 10)), streak: next([...F, 'sandpit', 'drum']),
    onlyToys: next([...L.filter((u) => !['seesaw', 'bigball', 'kite', 'frisbee'].includes(u)), 'kite', 'frisbee']) }; // (only toys left: the next toy all the same)
  // (the first missing outfit, decoration or place of the written order: no seed, no dinosaur)
  const firstNonToy = L.find((u) => ![...F, 'sandpit', 'drum'].includes(u) && !TOY_IDS.includes(u));
  check('the written gift ladder: a new game gets it in order; an old park gets the toys it missed, never a third toy in a row',
    order.fresh && order.early === 'sandpit' && order.streak === firstNonToy && order.onlyToys === 'seesaw', { ...order, firstNonToy });
}
check('…a decoration this copy does not know (a newer game\'s) stays in the save through two trips', R.kept.every((r) => r.there && r.kept === 1), R.kept);
check('…the volcano island: the sea and a volcano near and big (the binoculars\' volcano and its lava on it), every sight of the sea and the volcano can be found there and not the geyser, dark sand that is not black, its own puddle',
  R.isl.every((i) => i.theme === 'island' && i.water && i.volcano && i.lava && i.atVolcano && i.sea && i.hot && !i.geyser && i.n >= 8 && i.puddle && i.lum > 70 && i.lum < 140), R.isl);
check('…no group of steps threw', !R.err.length, R.err);
