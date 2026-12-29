// Smoke steps for #144: a dinosaur never has no place to live. The places (beach, snow, desert) are gifts on the star
// ladder, but a nest that fits nowhere opens the next place by itself (Game._eggArea), and a loaded park opens one for
// whoever does not fit (fitAreas). Part of the full suite (tools/smoke.mjs calls placesSteps), in pages of its own;
// it runs alone too:
//   node tools/smoke-places.mjs            (BASE=http://localhost:8244 for another server)
// 1. a full valley: the next nest opens the beach (dev/scenarios.json "valley-full"), it waits there, it hatches there;
// 2. a gift box waiting in the only place with room: the nest opens the next place instead (one present per area);
// 3. every place full or with a box waiting: the nest waits (nobody is homeless), and comes once a box is opened;
// 4. a park of the current format with five in one place (a link, a file): the next place opens, nobody is lost;
// 5. (#143) the gift ladder's order: a new game gets it as written, an old park never three toys in a row;
// 6. six places on sideways phones (844×390, 667×375): two columns of windows, the park framed beside them; a tablet one;
// 7. a newer game's decoration stays in the save; 8. the volcano island: the sea, a near volcano, its sights.
// Every wait is on the game's own state, never on the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { SPECIES } from '../src/dino/species.js';
import { gameWait, advance, soft, timedOut } from './smoke-lib.mjs';

const OPEN = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'whistle'].map((k) => [k, true]));
const SLOT = 'my-dino-save-v1';

/** ctx: { browser, base, check }. */
export async function placesSteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const wait = soft((js, ms = 60000) => gameWait(tp, js, ms, 100));
  const gameSeconds = async (sec) => { await state('(window.__plT = game.time, 1)'); await wait(`game.time > window.__plT + ${sec}`, 90000); };
  // (nothing asks for anything, nobody gets a bump or a pile, no favourite thing of its own accord: only nests)
  const calm = '(game.favourites.pay = () => false, game.save.settings.ouch = false, game.save.settings.poop = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), 1)';
  const where = `JSON.stringify({ area: game.save.area, owned: game.areasOwned, lives: Object.fromEntries(game.areasOwned.map((id) => [id, game.livesIn(id).length])),
    pending: Object.fromEntries(Object.entries(game.save.areas).map(([k, A]) => [k, A?.pending?.kind ?? null])), present: game.present ? [game.present.kind, game.present.prop.landed] : null,
    wins: [...document.querySelectorAll('.areas .win')].map((w) => w.dataset.area + (w.classList.contains('nest') ? ':nest' : '') + (w.classList.contains('cur') ? '*' : '')), travelling: !!game.travelling, rewards: !!game.rewards.active })`;
  const roomOk = 'game.areasOwned.every((id) => game.livesIn(id).length + (game.save.areas[id]?.pending?.kind === "egg" ? 1 : 0) <= 4)';
  const tapWin = async (id) => { const [x, y] = await state(`(() => { const r = document.querySelector('.areas .win[data-area="${id}"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); await tp.mouse.click(x, y); };
  /** Open a park from a save object (in this page's own storage), as a link or a file would leave it. */
  const openPark = async (save) => {
    await tp.goto(base + '/about/', { waitUntil: 'load' });
    await state(`(localStorage.clear(), localStorage.setItem(${JSON.stringify(SLOT)}, ${JSON.stringify(JSON.stringify(save))}), 1)`);
    await tp.goto(base + '/?autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
    await wait('window.game && game.started && game.mode === "play" && game.actors.length > 0');
    await state(calm);
  };

  // 1. a full valley (four, the youngest about to be a kid) and no beach yet: the nest opens the beach and waits there
  await tp.goto(base + '/?try=valley-full&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4', { waitUntil: 'load' });
  await wait('window.game && game.started && game.mode === "play" && game.actors.length === 4');
  await state(calm);
  // (one point more makes the youngest a kid; a later baby grows at BABY_RATE, so it starts just under 20)
  const before = await state('JSON.stringify({ owned: game.areasOwned, next: game._nextUnlock() })');
  await state('(() => { const a = game.actors.reduce((m, x) => (x.data.xp < m.data.xp ? x : m)); a.data.xp = 19.95; game.reward(a, "test", 1, 0); return 1; })()');
  const sent = await wait('!game.growShow && game.save.areas.beach?.pending?.kind === "egg"', 90000);
  await tp.waitForTimeout(800); // (the nest flies into its window)
  const one = JSON.parse(await state(where));
  const next = await state('game._nextUnlock()');
  check('a full valley (#144): the next nest opens the beach by itself and waits in its window; nobody moves, and the gift ladder skips the beach',
    sent && JSON.parse(before).owned.join() === 'valley' && one.owned.join() === 'valley,beach' && one.lives.valley === 4 && one.wins.includes('beach:nest')
    && await state('game.save.unlocked.includes("beach")') && next !== 'beach' && next === 'shades', JSON.stringify({ before, one, next }));
  await tapWin('beach');
  await wait('game.save.area === "beach" && !game.travelling', 20000);
  const landed = await wait('game.present && game.present.kind === "egg" && game.present.prop.landed', 30000);
  await state('game.openPresent()');
  const hatched = await wait('!game.rewards.active && game.save.dinos.length === 5', 90000);
  const two = JSON.parse(await state(where));
  check('…a tap on its window goes there, the nest lands and hatches: the baby lives in the beach, every place within its room',
    landed && hatched && two.area === 'beach' && two.lives.beach === 1 && two.lives.valley === 4 && await state(roomOk), JSON.stringify(two));

  // 2. back in the full valley; a gift box waits in the beach (one present per area): the next nest opens the snow
  await state('(game.goToArea("valley"), 1)');
  await wait('game.save.area === "valley" && !game.travelling', 20000);
  await state('(() => { game.save.stars = 0; game._updateMeter(); game.save.areas.beach.pending = { kind: "gift", sp: [] }; const d = game.save.dinos.find((x) => x.area === "beach"); d.xp = 25; game.persist(); game._checkMeter(); return 1; })()'); // (time stands still in the beach: it grew in the save)
  const snow = await wait('game.save.areas.snow?.pending?.kind === "egg"', 20000);
  await tp.waitForTimeout(800); // (the nest flies into its window, on the clock)
  const three = JSON.parse(await state(where));
  check('…a gift box waiting in the only place with room: the nest opens the snow instead, and the box stays where it was',
    snow && three.owned.join() === 'valley,beach,snow' && three.pending.beach === 'gift' && three.wins.includes('snow:nest') && await state(roomOk), JSON.stringify(three));

  // 3. every place full or with a box waiting: no nest anywhere (nobody homeless); it comes once a box is opened
  const fav = Object.keys(SPECIES).map((sp) => SPECIES[sp].favourite).filter(Boolean);
  const sp9 = Object.keys(SPECIES).slice(0, 9), home = ['valley', 'valley', 'valley', 'valley', 'beach', 'beach', 'beach', 'beach', 'snow'];
  await openPark({ v: 5, open: OPEN, unlocked: ['look', 'cowboy', 'flowerbed', 'trampoline', 'beach', 'snow', 'desert', 'jungle', 'island', ...fav], intro: 9, wishes: 60, stars: 0, rewards: 7,
    area: 'valley', settings: { ouch: false, poop: false },
    areas: { valley: { decor: [], pending: null }, beach: { decor: [], pending: null }, snow: { decor: [], pending: { kind: 'gift', sp: [] } }, desert: { decor: [], pending: { kind: 'gift', sp: [] } }, jungle: { decor: [], pending: { kind: 'gift', sp: [] } }, island: { decor: [], pending: { kind: 'gift', sp: [] } } },
    dinos: sp9.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: 150, area: home[i] })) });
  const pure = await state(`(() => { const as = (patch) => { const save = JSON.parse(JSON.stringify(game.save)); patch(save); return game._eggArea.call(Object.assign(Object.create(game), { save })); };
    return { due: game._eggDue(), none: as(() => {}), snowFree: as((s) => { s.areas.snow.pending = null; }), inSnow: as((s) => { s.area = 'snow'; }) }; })()`);
  await state('game._checkMeter()');
  await gameSeconds(4);
  const four = JSON.parse(await state(where));
  check('every place full or with a gift box waiting: the nest waits (no place is lost, nobody is homeless); a box opened, or he stands in its place, and it fits',
    pure.due === true && pure.none === null && pure.snowFree === 'snow' && pure.inSnow === 'snow' && !Object.values(four.pending).includes('egg') && four.owned.length === 6 && await state(roomOk),
    JSON.stringify({ pure, four }));
  await tapWin('snow');
  await wait('game.save.area === "snow" && !game.travelling', 20000);
  const box = await wait('game.present && game.present.kind === "gift" && game.present.prop.landed', 30000);
  await state('game.openPresent()');
  await wait('!game.rewards.active && game.mode === "play"', 120000);
  const nest = await wait('game.save.area === "snow" && game.here.pending?.kind === "egg"', 30000);
  check('…he goes to the snow and opens its box: then the nest comes, there', box && nest && await state(roomOk), await state(where));

  // 4. a park of the current format with five in one place (a link or a file written so): the beach opens for the fifth
  const sp5 = Object.keys(SPECIES).slice(0, 5);
  await openPark({ v: 5, open: OPEN, unlocked: ['look'], intro: 9, wishes: 30, stars: 0, rewards: 1, area: 'valley', settings: { ouch: false, poop: false },
    dinos: sp5.map((sp, i) => ({ id: i + 1, sp, seed: i + 3, xp: i === 4 ? 3 : 90, area: 'valley' })) });
  await tp.waitForTimeout(800); // (wall clock: the windows and the nest settle)
  const five = JSON.parse(await state(where));
  check('a loaded park with five in one place: four here (the newest baby among them), the fifth lives in the beach that opened, two windows',
    five.owned.join() === 'valley,beach' && five.lives.valley === 4 && five.lives.beach === 1 && five.wins.length === 2 && await state('game.actors.length === 4 && game.livesIn("valley").some((d) => d.id === 5)'),
    JSON.stringify(five));
  await state('game.persist()');
  await tp.reload({ waitUntil: 'load' });
  await wait('window.game && game.started && game.actors.length > 0');
  const again = JSON.parse(await state(where));
  check('…and a reload keeps it; no page errors', same(again.lives, five.lives) && same(again.owned, five.owned) && !errs.length, JSON.stringify({ again, errs }));
  // 5. the gift ladder's order (#143): a new game gets the ladder as it stands; a park from before the reorder catches up on
  //    the toys it missed, but never three toys in a row (Game._nextUnlock)
  const order = await state(`import('./src/ladder.js').then(({ UNLOCK_ORDER: L, FIRST_LADDER: F }) => {
    const next = (unlocked) => game._nextUnlock.call({ save: { unlocked } });
    const fresh = L.every((u, k) => next(L.slice(0, k)) === u) && next([...L]) === null;
    return { fresh, early: next(F.slice(0, 10)), streak: next([...F, 'sandpit', 'drum']), onlyToys: next([...L.filter((u) => !['seesaw', 'bigball', 'kite', 'frisbee'].includes(u)), 'kite', 'frisbee']) }; // (only toys left: the next toy all the same)
  })`);
  check('the gift ladder: a new game gets it in order; an old park gets the toys it missed, never a third toy in a row',
    order.fresh && order.early === 'sandpit' && order.streak === 'cape' && order.onlyToys === 'seesaw', JSON.stringify(order));
  await ctx.close();

  // 6. (#114) six places (the volcano island, December 2026) on a phone held sideways (844×390, and a small one, 667×375):
  //    the windows need a second column, every one at least 50 px, and the park is framed right of it (hud.leftInset →
  //    world.js _layout): no window over the park's left rim; on a tablet one column, no inset
  for (const [w, h, two] of [[844, 390, true], [667, 375, true], [1024, 768, false]]) {
    const pc = await browser.newContext({ viewport: { width: w, height: h } });
    const pp = await pc.newPage();
    pp.on('pageerror', (e) => errs.push(e.message));
    await pp.goto(base + '/?try=everything&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&lang=en', { waitUntil: 'load' });
    await gameWait(pp, 'window.game && game.started && game.mode === "play"', 60000, 100);
    await pp.evaluate(() => { game.applyUnlock('island'); for (const d of game.save.dinos) if (d.area === 'island') d.area = 'valley'; game.save.dinos[0].area = game.save.dinos[1].area = 'island'; game.goToArea('island'); });
    await gameWait(pp, 'game.save.area === "island" && !game.travelling && game.actors.length === 2', 60000, 100).catch(timedOut());
    await gameWait(pp, 'game.world.view.left === game.hud.leftInset', 10000, 100).catch(timedOut());
    const r = JSON.parse(await pp.evaluate(`(() => {
      const wins = [...document.querySelectorAll('.areas .win')].map((e) => e.getBoundingClientRect());
      const right = Math.max(...wins.map((b) => b.right)), cols = new Set(wins.map((b) => Math.round(b.left))).size, bottom = Math.max(...wins.map((b) => b.bottom));
      const W = game.world, b = W.bounds, c = W._cam, v = new (c.position.constructor)(), door = game.hud.door.getBoundingClientRect();
      let rim = Infinity; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + (i / 12) * Math.PI; v.set(Math.cos(a) * b.rx, 0, Math.sin(a) * b.rz).project(c); rim = Math.min(rim, (v.x + 1) / 2 * innerWidth); }
      return JSON.stringify({ n: wins.length, cols, right: Math.round(right), rim: Math.round(rim), left: W.view.left, size: Math.round(Math.min(...wins.map((b) => Math.min(b.width, b.height)))), bottom: Math.round(bottom), door: Math.round(door.height ? door.top : innerHeight) });
    })()`));
    check(two ? `…six places on a phone held sideways (${w}×${h}): a second column of windows, none under 50 px, the park framed right of it` : '…six places on a tablet: one column, the park framed as before',
      r.n === 6 && r.bottom <= r.door && (two ? r.cols === 2 && r.left > 0 && r.rim >= r.right - 4 && r.size >= 50 : r.cols === 1 && r.left === 0), JSON.stringify(r));
    if (!two) { // 7. a decoration this copy cannot build (a newer game's) is kept in the save through a trip, never dropped (review 26 Dec 2026)
      await pp.evaluate(() => game.goToArea('valley'));
      await gameWait(pp, 'game.save.area === "valley" && !game.travelling', 60000, 100).catch(timedOut());
      await pp.evaluate(() => { game.save.areas.island.decor.push({ id: 'notyetadecor', u: 0.4, v: 0.5 }); game.goToArea('island'); });
      await gameWait(pp, 'game.save.area === "island" && !game.travelling', 60000, 100).catch(timedOut());
      await pp.evaluate(() => game.goToArea('valley'));
      await gameWait(pp, 'game.save.area === "valley" && !game.travelling', 60000, 100).catch(timedOut());
      const kept = await pp.evaluate(() => game.save.areas.island.decor.filter((d) => d.id === 'notyetadecor').length);
      check('…a decoration this copy does not know (a newer game\'s) stays in the save through two trips', kept === 1, String(kept));
      // 8. the volcano island (the sixth place, December 2026): the sea and a volcano in one place, the volcano near and big
      //    (the binoculars' volcano and its lava sit on it), dark volcanic sand, its own window painting and puddle; every
      //    sight of the sea and of the volcano can be found there (the geyser cannot: not by the water)
      await pp.evaluate(() => game.goToArea('island'));
      await gameWait(pp, 'game.save.area === "island" && !game.travelling', 60000, 100).catch(timedOut());
      const isl = await pp.evaluate(async () => {
        const { SIGHTS } = await import('./src/world/sights.js'), { makePuddle } = await import('./src/world/decor.js');
        const W = game.world, T = W.theme, S = game.sights, V = W.volcanoTop;
        while (S.arriveNext()); // (every later sight has come)
        const fits = Object.keys(SIGHTS).filter((id) => S._fits(id, false));
        const c = game.icons.theme('island'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ink++;
        let puddle = false; try { const p = makePuddle('island'); puddle = p.children.length > 0; } catch { /* (fails below) */ }
        const g = T.ground[0], lum = ((g >> 16) & 255) * 0.3 + ((g >> 8) & 255) * 0.59 + (g & 255) * 0.11;
        return { theme: W.themeId, water: !!W.water, volcano: !!V && V.z > -60 && V.y > 21, lava: !!S.lava, atVolcano: !!S.all().find((s) => s.id === 'volcano' && s.pos === V),
          sea: ['plesiosaur', 'mosasaur', 'rhamphorhynchus', 'deinosuchus', 'turtle'].every((id) => fits.includes(id)), hot: ['volcano', 'lava'].every((id) => fits.includes(id)), geyser: fits.includes('geyser'), n: fits.length,
          ink: ink / (c.width * c.height), puddle, lum: Math.round(lum) };
      });
      check('…the volcano island: the sea and a volcano near and big (the binoculars\' volcano and its lava on it), every sight of the sea and the volcano can be found there and not the geyser, dark sand that is not black, its own picture and puddle',
        isl.theme === 'island' && isl.water && isl.volcano && isl.lava && isl.atVolcano && isl.sea && isl.hot && !isl.geyser && isl.n >= 8 && isl.ink > 0.3 && isl.puddle && isl.lum > 70 && isl.lum < 140 && !errs.length, JSON.stringify({ ...isl, errs }));
    }
    await pc.close();
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ------------------------------------------------------------------ alone: node tools/smoke-places.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  const T0 = Date.now();
  await placesSteps({ browser, base, check });
  console.log(`places: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
