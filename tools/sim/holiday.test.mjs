// The holiday gifts (src/holidays.js) in node: the calendar, the box that comes the week round a holiday (outside the
// ladder, no stars), what is in it, a reload while it waits, the transfer link, and what stays away (a second box the
// same day, a closed pocket, a thing he has, a day outside the windows). The browser's holiday section
// (tools/smoke-holiday.mjs, gone by the deletion rule), on the scenario that owns everything, on the day it names
// (?date=2026-12-24: a test page has no holidays otherwise). The reload is `reloadFrom` (the save as stored, in a new
// game): weaker than a real reload of the page, which the story keeps.
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, reloadFrom } from './lib-story.mjs';
import * as SAVE from '../../src/engine/save.js';
import { OUTFITS, applyOutfit } from '../../src/dino/outfits.js';
import { UNLOCK_ORDER } from '../../src/ladder.js';

hushConsole();
const PARAMS = 'calm=weather,games&still=0&date=2026-12-24';
// (src/holidays.js reads the page's address once, when it is first loaded: in node that is the first game's, so a game
// on the test's date comes first and the module is loaded after it, the game's own copy)
const H0 = await makeGame({ scenario: 'everything', seed: 1, params: PARAMS });
const HOL = await import('../../src/holidays.js');
const quiet = (G) => { G.save.settings.ouch = false; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true); };
const ready = (H, more = () => true) => H.until(() => H.G.started && H.G.actors.length && H.G.mode === 'play' && more(), 60);

// 0. the calendar and the rules day by day (no park needed)
{
  const at = (y, m, d) => HOL.holidayAt(new Date(y, m - 1, d))?.key ?? null;
  const cal = { easter: [2026, 2027, 2028].map((y) => HOL.ymd(HOL.easter(y))),
    keys: [at(2026, 12, 17), at(2026, 12, 18), at(2027, 1, 1), at(2027, 1, 2), at(2027, 3, 30), at(2026, 10, 31), at(2026, 8, 10), at(2026, 7, 1)] };
  ready(H0); // (the game on the page's ?date: today is that day)
  cal.today = HOL.ymd(HOL.today());
  check('holidays: Easter is worked out for every year, Christmas starts a week before, New Year takes over on its own days, the test page is on its ?date',
    cal.easter.join() === '2026-04-05,2027-03-28,2028-04-16' && cal.keys.join() === ',christmas2026,newyear2027,newyear2027,easter2027,halloween2026,,ketikoti2026' && cal.today === '2026-12-24', cal);
}
{
  const mk = (o) => ({ playT: 1000, unlocked: [], areas: {}, ...o });
  const day = (y, m, d) => new Date(y, m - 1, d), open = () => true;
  const due = (save, d, pocket = open) => { HOL.holidayDue(save, pocket, d); save.playT += 200; return HOL.holidayDue(save, pocket, d); };
  const rules = {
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
  check('…day by day: the next day the tree; never into a pocket he has not got, never what he has or what already waits elsewhere; nothing in summer; Easter a chick, Halloween a pumpkin; missed things come the next year',
    rules.nextDay === 'xmastree' && rules.closed === null && rules.treeOnly === 'xmastree' && rules.allHis === null && rules.waiting === 'xmastree' && rules.summer === null
    && rules.easter === 'chickhat' && rules.halloween === 'pumpkin' && rules.nextYear === 'santahat', rules);

  // the Dutch year (owner, 24 Dec 2026: "something for every Dutch holiday", and "no conflicting events at the same
  // time"): every day belongs to one holiday only; 4 May (Remembrance Day) is quiet; days that move; and a child who
  // plays every day of a year gets every holiday thing, one a day
  const D = (id, y) => HOL.ymd([HOL.HOLIDAYS.find((h) => h.id === id).day(y)].flat()[0]);
  const S = { playT: 0, unlocked: [], areas: {} };
  let days = 0;
  for (let t = day(2027, 1, 1); t < day(2028, 1, 1); t = day(t.getFullYear(), t.getMonth() + 1, t.getDate() + 1)) {
    const id = due(S, t);
    if (id) { S.holT.got = true; S.unlocked.push(id); days++; }
  }
  const year = {
    newYear: due(mk({}), day(2027, 1, 1)), notXmas: due(mk({ unlocked: ['oliebollen', 'newyearhat'] }), day(2027, 1, 1)), xmasTail: due(mk({}), day(2026, 12, 29)),
    owners: [day(2027, 5, 5), day(2027, 5, 6), day(2027, 5, 8), day(2035, 5, 13), day(2035, 5, 14)].map((d) => HOL.holidayAt(d)?.h.id ?? null),
    quiet: due(mk({}), day(2027, 5, 4)), liberation: due(mk({}), day(2027, 5, 5)), stMartin: due(mk({}), day(2027, 11, 11)), sint: due(mk({}), day(2027, 11, 22)),
    divali: due(mk({}), day(2027, 10, 29)), eid: due(mk({}), day(2028, 2, 26)),
    dates: [D('kingsday', 2025), D('kingsday', 2027), D('mothersday', 2027), D('fathersday', 2027), D('prinsjesdag', 2027), D('carnival', 2027), D('pentecost', 2027), D('divali', 2028)],
    all: HOL.HOLIDAY_ITEMS.every((x) => S.unlocked.includes(x)), n: HOL.HOLIDAY_ITEMS.length, days,
  };
  check('…the Dutch year: one holiday a day, never another one\'s things (two on the same day take turns); nothing on 4 May; every moving day lands right; a year of daily play brings every holiday thing, one a day',
    year.newYear === 'oliebollen' && year.notXmas === null && year.xmasTail === 'santahat'
    && year.owners.join() === 'liberation,ascension,mothersday,mothersday,pentecost' && year.quiet === null && year.liberation === 'dutchflag' && year.stMartin === 'lampion' && year.sint === 'mitre'
    && year.divali === 'diyas' && year.eid === 'crescentlantern'
    && year.dates.join() === '2025-04-26,2027-04-27,2027-05-09,2027-06-20,2027-09-21,2027-02-07,2027-05-16,2028-10-17'
    && year.all && year.days === year.n, year);
}

const NEW = ['oliebollen', 'kingstar', 'palmstick', 'dutchflag', 'tulips', 'picnic', 'pentecostcrown', 'bunting', 'petcake', 'lampion', 'shoe', 'crescentlantern', 'sweets', 'diyas'];
const GLOW = ['xmastree', 'pumpkin', 'kingstar', 'lampion', 'crescentlantern', 'diyas'];
const R = { first: [], back: [], after: [], empty: [], link: [], placed: [], treat: [] };
for (const seed of seeds()) {
  let H = await makeGame({ scenario: 'everything', seed, params: PARAMS }), G = H.G;
  ready(H, () => !H.G.present);
  quiet(G);

  // 1. no box before a few minutes of the day's play; then one in the holiday's colours, with the Santa hat, and no
  // stars paid
  {
    const S = G.save;
    S.unlocked = S.unlocked.filter((u) => u !== 'santahat' && u !== 'xmastree');
    for (const A of Object.values(S.areas)) if (A) A.pending = null;
    S.holT = { d: '2026-12-24', at: S.playT, got: false };
    const free = G.director.why('moment'); // ('': nothing holds a moment back, so "no box" below means the rule, not a busy stage)
    G._checkMeter();
    const early = !!G.present || !!G.here.pending;
    S.holT.at = S.playT - 160;
    const stars = S.stars, rewards = S.rewards;
    G._checkMeter();
    const P = G.present, box = P?.prop.group.children[0]?.material.color.getHex();
    R.first.push({ seed, free, early, id: P?.id ?? null, pending: G.here.pending?.id ?? null, box, got: S.holT.got, paid: S.stars !== stars || S.rewards !== rewards, size: P?.prop.size });
  }

  // 2. it waits in the save: a reload brings the same box back
  {
    H.until(() => !!G.present?.prop?.landed, 30);
    H = await reloadFrom(H, { seed, params: PARAMS }); G = H.G;
    ready(H); quiet(G);
    const back = H.until(() => !!G.present?.prop?.landed && G.present.id === 'santahat', 60);
    R.back.push({ seed, back, id: G.present?.id ?? null, pending: G.here.pending });
  }

  // 3. opened: the hat goes onto a dinosaur, into the dress-up box; the same day no second box comes
  {
    G.openPresent();
    H.until(() => G.rewards.active, 20);
    for (let i = 0; i < 6 && G.rewards.active && G.rewards.phase !== 'show'; i++) { G.rewards._knock(); H.step(0.6); }
    const done = H.until(() => !G.rewards.active && G.mode === 'play', 60);
    const S = G.save, worn = G.actors.filter((a) => a.data.outfit.hat === 'santahat').length;
    S.holT.at = S.playT - 600; const free = G.director.why('moment'); G._checkMeter();
    R.after.push({ seed, free, done, unlocked: S.unlocked.includes('santahat'), owned: G.outfitsOwned.includes('santahat'), worn, again: !!G.present || !!G.here.pending });
  }

  // 4. a holiday box whose thing he has by now (another device, a link) is empty: it does not land, no stars come out
  {
    const S = G.save, stars = S.stars, rewards = S.rewards;
    const rung = UNLOCK_ORDER[UNLOCK_ORDER.length - 1], had = S.unlocked.includes(rung);
    S.unlocked = S.unlocked.filter((u) => u !== rung); // (a rung of the ladder still to come: an empty box is not a ladder gift)
    const P = G.here.pending = { kind: 'holiday', sp: [], id: 'santahat' };
    G._landPresent(P, false);
    const owned = !!G.present || !!G.here.pending;
    const Q = G.here.pending = { kind: 'holiday', sp: [], id: 'snowglobe' }; // (a thing of a later version this copy does not know)
    G._landPresent(Q, false);
    R.empty.push({ seed, landed: owned || !!G.present, pending: !!G.here.pending, stars: S.stars - stars, rewards: S.rewards - rewards, rung: S.unlocked.includes(rung) });
    if (had && !S.unlocked.includes(rung)) S.unlocked.push(rung);
  }

  // 5. the transfer link carries the holiday things and a waiting holiday box; nonsense in the save is dropped
  {
    const s = SAVE.sanitize(JSON.parse(JSON.stringify(G.save)));
    s.areas.beach = { decor: [], pending: { kind: 'holiday', sp: [], id: 'xmastree' } };
    const m = await SAVE.decodeSave(await SAVE.encodeSave(s));
    const junk = SAVE.sanitize({ ...s, holT: { d: 'yesterday', at: 5 }, areas: { valley: { decor: [], pending: { kind: 'holiday', sp: [], id: 'Space ship!' } } } });
    const kept = SAVE.sanitize({ ...s, holT: { d: '2026-12-24', at: 1e9, got: true } });
    R.link.push({ seed, hat: m.unlocked.includes('santahat'), box: m.areas.beach?.pending?.id, junkT: 'holT' in junk, junkBox: junk.areas.valley.pending?.id ?? null, kept: kept.holT, playT: G.save.playT });
  }

  // 6. every holiday decoration stands in the park and answers a tap, every holiday outfit goes on; the tree, the
  // pumpkin and the lanterns light up at night
  {
    // (the park holds MAX_DECOR = 10: a fuller batch would push the first ones out before night, so they go in by
    // batches, each checked in the park; the ones that glow are the last batch, standing when it gets dark)
    const Dc = G.decor, ALL = ['xmastree', 'pumpkin', ...NEW], rest = ALL.filter((id) => !GLOW.includes(id));
    const hol = {}; let n = 0;
    for (const batch of [rest.slice(0, 8), rest.slice(8), GLOW]) {
      for (const it of [...Dc.list]) Dc.remove(it);
      for (const id of batch) { const it = Dc.add(id); if (it) { hol[id] = it; Dc.poke(it); } }
      n += batch.filter((id) => hol[id] && Dc.list.includes(hol[id])).length;
    }
    const a = G.actors[0], o = a.data.outfit, was = { ...o }; let worn = 0;
    for (const id of ['newyearhat', 'jesterhat', 'heartboppers', 'orangecrown', 'panhat', 'fancyhat', 'mitre', 'tie']) { o[OUTFITS[id].slot] = id; applyOutfit(a.model, o); worn += o[OUTFITS[id].slot] === id ? 1 : 0; }
    Object.assign(o, was); applyOutfit(a.model, o);
    // (the light a part gives off: its intensity times its emissive colour; a material's intensity is 1 by default, also
    // with a black emissive, so the intensity alone finds a "glow" in every decoration, by day too)
    const glows = (ob) => { let m = 0; ob.traverse((x) => { const M = x.material, E = M?.emissive; if (E && M.emissiveIntensity) m = Math.max(m, M.emissiveIntensity * Math.max(E.r, E.g, E.b)); }); return m; };
    const read = () => Object.fromEntries(GLOW.map((id) => [id, hol[id] ? +glows(hol[id].obj).toFixed(2) : null]));
    H.step(3); // (the poke's flash fades first: it would light them by day too)
    const day = read();
    G.setNight(true);
    const night = H.until(() => G.night && G.world.night > 0.95, 60);
    H.step(1);
    const glow = read();
    G.setNight(false); for (const it of [...Dc.list]) Dc.remove(it);
    H.until(() => !G.night, 10);
    R.placed.push({ seed, n, worn, night, day, glow });
  }

  // 7. #156: the oliebollen put down look like food: somebody comes over for a long, happy sniff (a heart), and nobody
  // eats them (a child who puts them down waits for something to happen)
  {
    G.together.end('test'); G.together.off = true; G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.items.clear(); for (const it of [...G.decor.list]) G.decor.remove(it);
    for (const a of G.actors) { if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; if (a.asleep) a.wake?.(); a.stop(); a.setState('idle'); a.idleFor = 30; }
    let hearts = 0; const h = G.fx.hearts.bind(G.fx); G.fx.hearts = (...r) => { hearts++; return h(...r); };
    const ob = G.decor.add('oliebollen', new G.actors[0].pos.constructor(0, 0, G.world.bounds.rz * 0.3));
    const came = G.actors.find((a) => a.target) ?? null;
    const sniffed = !!came && H.until(() => hearts > 0 && came.distTo(ob.pos) < ob.solid + came.reach + 1.2, 30);
    H.step(4);
    R.treat.push({ seed, came: came?.data.sp ?? null, sniffed, hearts, still: G.decor.list.includes(ob), foods: G.items.foods.length, eating: G.actors.some((a) => a.state === 'eat') });
  }
}

check('…a holiday box comes after a few minutes of the day\'s play (not before), green with the Santa hat inside, and costs no stars (also with the whole ladder unlocked)',
  R.first.every((f) => f.free === '' && !f.early && f.id === 'santahat' && f.pending === 'santahat' && f.box === 0x2fa84f && f.got && !f.paid && f.size === 1.2), R.first);
check('…a reload (the save as stored, in a new game) while it waits brings the same holiday box back', R.back.every((b) => b.back), R.back);
check('…opened, the Santa hat is on a dinosaur and in the dress-up box; the same day brings no second holiday box',
  R.after.every((a) => a.free === '' && a.done && a.unlocked && a.owned && a.worn === 1 && !a.again), R.after);
check('…a holiday box whose thing he already has (or one this copy does not know) does not land, and pays out no stars',
  R.empty.every((e) => !e.landed && !e.pending && !e.stars && !e.rewards && !e.rung), R.empty);
check('…the transfer link carries the holiday things and a waiting holiday box; a broken day record or an unknown thing in a box is dropped',
  R.link.every((l) => l.hat && l.box === 'xmastree' && !l.junkT && l.junkBox === null && l.kept?.got === true && l.kept.at <= l.playT + 1), R.link);
check('…every holiday decoration stands in the park and takes a poke, every holiday outfit goes on; the tree, the pumpkin and the lanterns light up at night (clearly brighter than by day)',
  R.placed.every((p) => p.n === NEW.length + 2 && p.worn === 8 && p.night && GLOW.every((id) => p.glow[id] > 0.5 && p.glow[id] > p.day[id] + 0.3)), R.placed);
check('…oliebollen put down look like food: somebody comes over for a happy sniff (a heart), nobody eats them and they stay (#156)',
  R.treat.every((t) => !!t.came && t.sniffed && t.still && !t.foods && !t.eating), R.treat);
