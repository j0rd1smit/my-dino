// Smoke steps for the holiday gifts (src/holidays.js): the calendar, the box that comes the week round a holiday (outside
// the ladder, no stars), what is in it, a reload while it waits, the transfer link, and what stays away (a second box the
// same day, a closed pocket, a thing he has, a day outside the windows). Part of the full suite (tools/smoke.mjs), and it
// runs alone too:
//   node tools/smoke-holiday.mjs            (BASE=http://localhost:8243 for another server)
// It opens a page of its own (the "everything" scenario, in its test slot) on a day it names (?date=2026-12-24): a test
// page has no holidays otherwise. Every wait is on the game's own clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { browser, base, check }. */
export async function holidaySteps({ browser, base, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const tp = await ctx.newPage();
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(tp)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const errs = [];
  tp.on('pageerror', (e) => errs.push(e.message));
  tp.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  const state = (js) => tp.evaluate(js);
  const until = (js, ms = 60000) => gameWait(tp, js, ms, 100);
  const wait = (js, ms = 60000) => until(js, ms).then(() => true, () => false);
  const flags = '&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4&date=2026-12-24';
  const quiet = `(game.save.settings.ouch = false, game.wishes.off = true, [...game.wishes.list].forEach((w) => game.wishes._end(w, false, true)), 1)`;
  await tp.goto(base + '/?try=everything' + flags, { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length && game.mode === "play" && !game.present');
  await state(quiet);

  // the calendar: Easter moves, Christmas' week crosses New Year, a test page is on the day it names
  const cal = await state(`import('./src/holidays.js').then((H) => {
    const at = (y, m, d) => H.holidayAt(new Date(y, m - 1, d))?.key ?? null;
    return { easter: [2026, 2027, 2028].map((y) => H.ymd(H.easter(y))), today: H.ymd(H.today()),
      keys: [at(2026, 12, 17), at(2026, 12, 18), at(2027, 1, 1), at(2027, 1, 2), at(2027, 3, 30), at(2026, 10, 31), at(2026, 8, 10), at(2026, 7, 1)] };
  })`);
  check('holidays: Easter is worked out for every year, Christmas starts a week before, New Year takes over on its own days, the test page is on its ?date',
    cal.easter.join() === '2026-04-05,2027-03-28,2028-04-16' && cal.keys.join() === ',christmas2026,newyear2027,newyear2027,easter2027,halloween2026,,ketikoti2026' && cal.today === '2026-12-24', JSON.stringify(cal));

  // no box before a few minutes of the day's play; then one in the holiday's colours, with the Santa hat, and no stars paid
  const first = await state(`(() => {
    const S = game.save;
    S.unlocked = S.unlocked.filter((u) => u !== 'santahat' && u !== 'xmastree');
    for (const A of Object.values(S.areas)) if (A) A.pending = null;
    S.holT = { d: '2026-12-24', at: S.playT, got: false };
    const free = game.director.why('moment'); // ('': nothing holds a moment back, so "no box" below means the rule, not a busy stage)
    game._checkMeter();
    const early = !!game.present || !!game.here.pending;
    S.holT.at = S.playT - 160;
    const stars = S.stars, rewards = S.rewards;
    game._checkMeter();
    const P = game.present, box = P?.prop.group.children[0]?.material.color.getHex();
    return { free, early, id: P?.id ?? null, pending: game.here.pending?.id ?? null, box, got: S.holT.got, paid: S.stars !== stars || S.rewards !== rewards, size: P?.prop.size };
  })()`);
  check('…a holiday box comes after a few minutes of the day\'s play (not before), green with the Santa hat inside, and costs no stars (also with the whole ladder unlocked)',
    first.free === '' && !first.early && first.id === 'santahat' && first.pending === 'santahat' && first.box === 0x2fa84f && first.got && !first.paid && first.size === 1.2, JSON.stringify(first));

  // it waits in the save: a reload brings the same box back
  await until('game.present && game.present.prop.landed', 30000);
  await state('(game.persist(), 1)');
  await tp.goto(base + '/?slot=try' + flags, { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length && game.mode === "play"');
  await state(quiet);
  const back = await wait('game.present && game.present.prop.landed && game.present.id === "santahat"', 60000);
  check('…a reload while it waits brings the same holiday box back', back, JSON.stringify(await state('({ id: game.present?.id, pending: game.here.pending, holT: game.save.holT })')));

  // opened: the hat goes onto a dinosaur, into the dress-up box; the same day no second box comes
  await state('(game.openPresent(), 1)');
  await until('game.rewards.active', 20000);
  for (let i = 0; i < 6 && await state('game.rewards.active && game.rewards.phase !== "show"'); i++) { await state("(game.rewards._knock(), 1)"); await advance(tp, 0.6); }
  const done = await wait('!game.rewards.active && game.mode === "play"', 60000);
  const after = await state(`(() => {
    const S = game.save, worn = game.actors.filter((a) => a.data.outfit.hat === 'santahat').length;
    S.holT.at = S.playT - 600; const free = game.director.why('moment'); game._checkMeter();
    return { free, done: ${done}, unlocked: S.unlocked.includes('santahat'), owned: game.outfitsOwned.includes('santahat'), worn, again: !!game.present || !!game.here.pending };
  })()`);
  check('…opened, the Santa hat is on a dinosaur and in the dress-up box; the same day brings no second holiday box',
    after.free === '' && after.done && after.unlocked && after.owned && after.worn === 1 && !after.again, JSON.stringify(after));

  // the rules, day by day: the next day the tree; never into a closed pocket, never a thing he has, nothing outside the windows
  const rules = await state(`import('./src/holidays.js').then((H) => {
    const mk = (o) => ({ playT: 1000, unlocked: [], areas: {}, ...o });
    const day = (y, m, d) => new Date(y, m - 1, d), open = () => true;
    const due = (save, d, pocket = open) => { H.holidayDue(save, pocket, d); save.playT += 200; return H.holidayDue(save, pocket, d); };
    return {
      nextDay: due(mk({ unlocked: ['santahat'], holT: { d: '2026-12-24', at: 0, got: true } }), day(2026, 12, 25)),
      closed: due(mk({}), day(2026, 12, 25), (id) => id !== 'santahat' && id !== 'xmastree'),
      treeOnly: due(mk({}), day(2026, 12, 25), (id) => id === 'xmastree'),
      allHis: due(mk({ unlocked: ['santahat', 'xmastree'] }), day(2026, 12, 25)),
      waiting: due(mk({ areas: { beach: { pending: { kind: 'holiday', sp: [], id: 'santahat' } } } }), day(2026, 12, 25)),
      summer: due(mk({}), day(2026, 8, 10)),
      easter: due(mk({}), day(2027, 3, 30)),
      halloween: due(mk({}), day(2027, 11, 3)),
      nextYear: due(mk({}), day(2027, 12, 20)),
    };
  })`);
  check('…day by day: the next day the tree; never into a pocket he has not got, never what he has or what already waits elsewhere; nothing in summer; Easter a chick, Halloween a pumpkin; missed things come the next year',
    rules.nextDay === 'xmastree' && rules.closed === null && rules.treeOnly === 'xmastree' && rules.allHis === null && rules.waiting === 'xmastree' && rules.summer === null
    && rules.easter === 'chickhat' && rules.halloween === 'pumpkin' && rules.nextYear === 'santahat', JSON.stringify(rules));

  // the Dutch year (owner, 24 Dec 2026: "something for every Dutch holiday", and "no conflicting events at the same
  // time"): every day belongs to one holiday only; 4 May (Remembrance Day) is quiet; days that move (King's Day on a Sunday, Mother's
  // Day, Prinsjesdag, the Sugar Feast, Divali); and a child who plays every day of a year gets every holiday thing, one a day
  const year = await state(`import('./src/holidays.js').then((H) => {
    const mk = (o) => ({ playT: 1000, unlocked: [], areas: {}, ...o });
    const day = (y, m, d) => new Date(y, m - 1, d), open = () => true, D = (id, y) => H.ymd([H.HOLIDAYS.find((h) => h.id === id).day(y)].flat()[0]);
    const due = (save, d) => { H.holidayDue(save, open, d); save.playT += 200; return H.holidayDue(save, open, d); };
    const S = { playT: 0, unlocked: [], areas: {} };
    let days = 0;
    for (let t = day(2027, 1, 1); t < day(2028, 1, 1); t = day(t.getFullYear(), t.getMonth() + 1, t.getDate() + 1)) {
      const id = due(S, t);
      if (id) { S.holT.got = true; S.unlocked.push(id); days++; }
    }
    return {
      newYear: due(mk({}), day(2027, 1, 1)), notXmas: due(mk({ unlocked: ['oliebollen', 'newyearhat'] }), day(2027, 1, 1)), xmasTail: due(mk({}), day(2026, 12, 29)),
      owners: [day(2027, 5, 5), day(2027, 5, 6), day(2027, 5, 8), day(2035, 5, 13), day(2035, 5, 14)].map((d) => H.holidayAt(d)?.h.id ?? null),
      quiet: due(mk({}), day(2027, 5, 4)), liberation: due(mk({}), day(2027, 5, 5)), stMartin: due(mk({}), day(2027, 11, 11)), sint: due(mk({}), day(2027, 11, 22)),
      divali: due(mk({}), day(2027, 10, 29)), eid: due(mk({}), day(2028, 2, 26)),
      dates: [D('kingsday', 2025), D('kingsday', 2027), D('mothersday', 2027), D('fathersday', 2027), D('prinsjesdag', 2027), D('carnival', 2027), D('pentecost', 2027), D('divali', 2028)],
      all: H.HOLIDAY_ITEMS.every((x) => S.unlocked.includes(x)), n: H.HOLIDAY_ITEMS.length, days,
    };
  })`);
  check('…the Dutch year: one holiday a day, never another one\'s things (two on the same day take turns); nothing on 4 May; every moving day lands right; a year of daily play brings every holiday thing, one a day',
    year.newYear === 'oliebollen' && year.notXmas === null && year.xmasTail === 'santahat'
    && year.owners.join() === 'liberation,ascension,mothersday,mothersday,pentecost' && year.quiet === null && year.liberation === 'dutchflag' && year.stMartin === 'lampion' && year.sint === 'mitre'
    && year.divali === 'diyas' && year.eid === 'crescentlantern'
    && year.dates.join() === '2025-04-26,2027-04-27,2027-05-09,2027-06-20,2027-09-21,2027-02-07,2027-05-16,2028-10-17'
    && year.all && year.days === year.n, JSON.stringify(year));

  // a holiday box whose thing he has by now (another device, a link) is empty: it does not land, and no stars come out of it
  const empty = await state(`(() => {
    const S = game.save, stars = S.stars, rewards = S.rewards;
    const P = game.here.pending = { kind: 'holiday', sp: [], id: 'santahat' };
    game._landPresent(P, false);
    const owned = !!game.present || !!game.here.pending;
    const Q = game.here.pending = { kind: 'holiday', sp: [], id: 'snowglobe' }; // (a thing of a later version this copy does not know)
    game._landPresent(Q, false);
    return { landed: owned || !!game.present, pending: !!game.here.pending, stars: S.stars - stars, rewards: S.rewards - rewards };
  })()`);
  check('…a holiday box whose thing he already has (or one this copy does not know) does not land, and pays out no stars', !empty.landed && !empty.pending && !empty.stars && !empty.rewards, JSON.stringify(empty));

  // the transfer link carries the holiday things and a waiting holiday box; nonsense in the save is dropped
  const link = await state(`import('./src/engine/save.js').then(async (M) => {
    const s = M.sanitize(JSON.parse(JSON.stringify(game.save)));
    s.areas.beach = { decor: [], pending: { kind: 'holiday', sp: [], id: 'xmastree' } };
    const m = await M.decodeSave(await M.encodeSave(s));
    const junk = M.sanitize({ ...s, holT: { d: 'yesterday', at: 5 }, areas: { valley: { decor: [], pending: { kind: 'holiday', sp: [], id: 'Space ship!' } } } });
    const kept = M.sanitize({ ...s, holT: { d: '2026-12-24', at: 1e9, got: true } });
    return { hat: m.unlocked.includes('santahat'), box: m.areas.beach?.pending?.id, junkT: 'holT' in junk, junkBox: junk.areas.valley.pending?.id ?? null, kept: kept.holT };
  })`);
  check('…the transfer link carries the holiday things and a waiting holiday box; a broken day record or an unknown thing in a box is dropped',
    link.hat && link.box === 'xmastree' && !link.junkT && link.junkBox === null && link.kept?.got === true && link.kept.at <= (await state('game.save.playT')) + 1, JSON.stringify(link));

  // every holiday decoration stands in the park and answers a tap, every holiday outfit goes on; the tree, the pumpkin and
  // the lanterns light up at night
  const NEW = ['oliebollen', 'kingstar', 'palmstick', 'dutchflag', 'tulips', 'picnic', 'pentecostcrown', 'bunting', 'petcake', 'lampion', 'shoe', 'crescentlantern', 'sweets', 'diyas'];
  const GLOW = ['xmastree', 'pumpkin', 'kingstar', 'lampion', 'crescentlantern', 'diyas'];
  const placed = await state(`import('./src/dino/outfits.js').then(({ OUTFITS, applyOutfit }) => {
    const D = game.decor; for (const it of [...D.list]) D.remove(it);
    window.__hol = {}; let n = 0;
    for (const id of ['xmastree', 'pumpkin', ...${JSON.stringify(NEW)}]) { const it = D.add(id); if (it) { window.__hol[id] = it; D.poke(it); n++; } }
    const a = game.actors[0], o = a.data.outfit, was = { ...o }; let worn = 0;
    for (const id of ['newyearhat', 'jesterhat', 'heartboppers', 'orangecrown', 'panhat', 'fancyhat', 'mitre', 'tie']) { o[OUTFITS[id].slot] = id; applyOutfit(a.model, o); worn += o[OUTFITS[id].slot] === id ? 1 : 0; }
    Object.assign(o, was); applyOutfit(a.model, o);
    return { n, worn };
  })`);
  await state('(game.setNight(true), 1)');
  const night = await wait('game.night && game.world.night > 0.95', 60000);
  await advance(tp, 1);
  const glow = await state(`(() => { const glows = (o) => { let m = 0; o.traverse((x) => { if (x.material?.emissiveIntensity) m = Math.max(m, x.material.emissiveIntensity); }); return m; };
    return Object.fromEntries(${JSON.stringify(GLOW)}.map((id) => [id, +glows(window.__hol[id].obj).toFixed(2)])); })()`);
  await state('(game.setNight(false), Object.values(window.__hol).forEach((it) => game.decor.remove(it)), 1)');
  check('…every holiday decoration stands in the park and answers a tap, every holiday outfit goes on; the tree, the pumpkin and the lanterns light up at night; no page errors',
    placed.n === NEW.length + 2 && placed.worn === 8 && night && GLOW.every((id) => glow[id] > 0.5) && !errs.length, JSON.stringify({ placed, glow, page: errs }));

  // #156: the oliebollen put down look like food: somebody comes over for a long, happy sniff (a heart), and nobody eats
  // them (a child who puts them down waits for something to happen)
  await state(`(() => { const G = game; G.together.end('test'); G.together.off = true; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.items.clear(); for (const it of [...G.decor.list]) G.decor.remove(it);
    for (const a of G.actors) { if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; if (a.asleep) a.wake?.(); a.stop(); a.setState('idle'); a.idleFor = 30; }
    window.__hearts = 0; const h = G.fx.hearts.bind(G.fx); G.fx.hearts = (...r) => { window.__hearts++; return h(...r); };
    window.__ob = G.decor.add('oliebollen', new G.actors[0].pos.constructor(0, 0, G.world.bounds.rz * 0.3));
    window.__came = G.actors.find((a) => a.target) ?? null; return 1; })()`);
  const came = await state('window.__came ? window.__came.data.sp : null');
  const sniffed = await wait('window.__hearts > 0 && window.__came && window.__came.distTo(window.__ob.pos) < window.__ob.solid + window.__came.reach + 1.2', 30000);
  await advance(tp, 4);
  const treat = await state('({ came: window.__came?.data.sp ?? null, hearts: window.__hearts, still: game.decor.list.includes(window.__ob), foods: game.items.foods.length, eating: game.actors.some((a) => a.state === "eat") })');
  await state('(game.together.off = false, game.wishes.off = false, game.decor.remove(window.__ob), 1)');
  check('…oliebollen put down look like food: somebody comes over for a happy sniff (a heart), nobody eats them and they stay (#156)',
    !!came && sniffed && treat.still && !treat.foods && !treat.eating, JSON.stringify(treat));
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-holiday.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const T0 = Date.now();
  await holidaySteps({ browser, base, check });
  console.log(`holiday: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
