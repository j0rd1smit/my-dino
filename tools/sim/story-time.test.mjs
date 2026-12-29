// The story's bedtime, time standing still and the grown-ups' hold (#184 wave 2, job J4): the rules of tools/smoke.mjs
// `section('story')` lines ~1452–1528 and ~1630–1646, in node. Each group opens its own park from the story's inline
// save (copied here), on the story's 1024 × 768 page, and every check line covers all seeds (SEEDS=10 for ten; V=1
// prints what each seed saw). The hold's ring runs on requestAnimationFrame, which happy-dom runs between the test's
// awaits; the press itself is timed by performance.now, the test's clock.
// What stays in the browser: the ring's look (twice the gear's size, its opacity), a phone held upright (the picture of
// a turning phone over the park), the full-screen button (a real browser's full screen).
import { makeGame, hushConsole, seeds, tapEl } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();

const ALL = () => Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
/** smoke.mjs ~1454: one baby Triceratops just short of growing up, nine wishes done, two stars in the meter. */
const one = () => ({ v: 4, open: ALL(), unlocked: ['look'], intro: 9, wishes: 9, stars: 2, rewards: 0, settings: { ouch: false, poop: false }, dinos: [{ id: 1, sp: 'triceratops', seed: 5, xp: 19.2, in: true }] });
/** smoke.mjs ~1489: a T. rex kid and a baby Triceratops, flowers, piles and ouches on, a quarter of an hour of play. */
const two = () => ({ v: 4, open: ALL(), unlocked: ['look'], intro: 9, wishes: 9, flowers: 5, stars: 0, rewards: 0, playT: 900, dayT: 30, settings: { ouch: true, poop: true },
  dinos: [['trex', 30], ['triceratops', 5]].map(([x, xp], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true })) });

// ---- results: one line per check, over all seeds
const R = new Map();
let seed = 0;
const note = (name, ok, info) => { if (!R.has(name)) R.set(name, []); R.get(name).push({ seed, ok: !!ok, info }); };
const wall = (ms) => new Promise((r) => setTimeout(r, ms)); // (the page's requestAnimationFrame gets its turn)

// ---- bedtime (smoke.mjs ~1452–1483): the moon answers a sleepy wish, but its star comes when it wakes up, in the
// morning; at night nothing lands that would wake the park: a full meter and a grown baby wait for the sun
async function bedtime() {
  const H = await makeGame({ save: one(), seed }), { G, step, until } = H, a = G.actors[0], cls = G.hud.cats.sleep.classList;
  const bed = () => ({ night: G.night, stars: G.save.stars, need: G.starsNeeded, wishes: G.save.wishes, sleepy: G.save.sleepy, xp: +a.data.xp.toFixed(2), stage: a.stage, growing: !!a.growing, show: !!G.growShow, present: G.present ? [G.present.kind, G.present.prop.landed] : null, flying: !!G.presentFlying, pending: G.here.pending, state: a.state, cls: G.hud.cats.sleep.className });
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  const w0 = G.save.wishes;
  G.wishes.start(a, 'sleepy').actT = 1e9;
  tapEl(H, G.hud.moon);
  note('the moon answers a sleepy wish: night, and no star yet (it is not even in its bed)', G.night && !G.wishes.list.length && G.save.sleepy === 1 && G.save.stars === 2 && G.save.wishes === w0, bed());
  // (his mother, 26 December 2026: "he rushes the sleep part": the sun cannot wake the park before everybody's z z z)
  step(0.3); tapEl(H, G.hud.moon); step(0.05);
  note('…the sun pressed at once does not wake it: it stays night, the sun is sleepy and only nods', G.night && !G.sunReady && cls.contains('sleepy') && cls.contains('shh'), bed());
  until(() => a.asleep, 30);
  let woke = null; // (the moment the sun may wake the park: was it in its bed with its z z z by then?)
  until(() => { if (G.sunReady && !woke) woke = { asleep: a.asleep, zzz: a.zzzAt >= G.nightAt, since: +(G.time - a.zzzAt).toFixed(2) }; return G.sunReady && !cls.contains('sleepy'); }, 30);
  note('…once it lies in its bed with its z z z the sun wakes up (a bounce)', G.night && a.zzzAt >= G.nightAt && cls.contains('sunup') && woke?.asleep && woke.zzz, { woke, ...bed() });
  // a star from somewhere else fills the meter, and the baby has grown big enough: both wait
  G.save.stars = G.starsNeeded; G._checkMeter(); G.reward(a, 'test', 1, 0);
  step(8.5);
  note('…at night nothing lands: no present for a full meter, no growing-up show, and still no star for the wish',
    G.night && !G.present && !G.presentFlying && G.here.pending === null && !G.growShow && a.stage === 0 && a.growing && G.save.stars === G.starsNeeded && G.save.wishes === w0 && a.asleep, bed());
  // (the order in the morning: the growing-up show first, then the nest; and the moon only yawns during the show)
  const order = [], g = G._grow.bind(G), l = G._landPresent.bind(G);
  G._grow = (x) => { const was = !!G.growShow; g(x); if (!was && G.growShow) { G.setNight(true); order.push(G.night ? 'grow+night' : 'grow'); } };
  G._landPresent = (...x) => { order.push(G.growShow || G.actors.some((o) => o.growing) ? 'land during the growing' : 'land'); return l(...x); };
  tapEl(H, G.hud.moon);
  until(() => !G.night && G.save.wishes === w0 + 1, 30);
  note('…the sun: it wakes up and now its star flies (the wish is paid in the morning)', !G.night && G.save.wishes === w0 + 1 && G.save.sleepy === null && G.save.stars > G.starsNeeded, bed());
  until(() => a.stage === 1 && !G.growShow && G.present?.kind === 'egg' && G.present.prop.landed, 90);
  note('…and what waited comes in the morning, one after the other: it grows up (the moon yawns meanwhile), then the nest', a.stage === 1 && G.here.pending?.kind === 'egg' && order.join() === 'grow,land', { order, ...bed() });
  delete G._grow; delete G._landPresent;
}

// ---- time stands still while nobody plays (smoke.mjs ~1487–1528, #64): after a minute without a touch nothing grows,
// hatches, arrives or is wished for (the park keeps living: they wander); the first touch starts it all again
async function still() {
  const H = await makeGame({ save: two(), seed }), { G, step, until, ev } = H;
  G.stillAfter = 60; G.untouched = 0; // (the page's flags switch it off for the other steps)
  step(30);
  const early = G.still;
  step(31);
  note('a minute without a touch: time stands still', !early && G.still, { early, untouched: Math.round(G.untouched) });
  // every clock that makes progress is due now: a wish, a pile, thirsty flowers, a squabble, a full meter, a ball to kick about
  const made = { n: 0 };
  for (const [o, f] of [[G.wishes, 'start'], [G.items, 'spawnPoop'], [G.garden, 'wilt'], [G, 'startSquabble']]) { const fn = o[f].bind(o); o[f] = (...x) => { const r = fn(...x); if (r) made.n++; return r; }; }
  const due = () => {
    const W = G.wishes; for (const w of [...W.list]) W._end(w, false, true); W.gap = 0;
    made.n = 0; for (const a of G.actors) { a.wishAt = -1e9; a.poopT = 1; a.poopTries = 0; } G.garden.dryT = 1; G.tiffT = 1; G.coldT = 1; G.ouchCool = 0;
    G.save.stars = G.starsNeeded; G._checkMeter(); if (!G.items.balls?.length) G.items.spawnBall();
  };
  const snap = () => JSON.stringify({ xp: G.save.dinos.map((d) => +d.xp.toFixed(3)), stars: G.save.stars, rewards: G.save.rewards, pending: G.here.pending, present: !!G.present || !!G.presentFlying, dinos: G.save.dinos.length, made: made.n, piles: G.items.poops.length, playT: Math.round(G.save.playT), dayT: Math.round(G.save.dayT), food: G.actors.map((a) => +a.data.needs.food.toFixed(3)), ouch: G.actors.filter((a) => a.data.ouch).length, show: !!G.growShow, arrivals: G.arrivals.length });
  due();
  const s0 = snap();
  // (how far each one got from where it stood, recorded at every step of the four minutes: where they stand at the end says
  // little, they wander about a park of a few metres and come back near the start now and then, #163)
  const p0 = G.actors.map((a) => [a.pos.x, a.pos.z]), far = p0.map(() => 0);
  until(() => { G.actors.forEach((a, k) => { far[k] = Math.max(far[k], Math.hypot(a.pos.x - p0[k][0], a.pos.z - p0[k][1])); }); return false; }, 240);
  const s1 = snap();
  note('…four minutes later nothing grew, hatched, arrived or was wished for, nobody got hungrier', s0 === s1 && G.still, { s0, s1 });
  note('…and the park kept living: each of them wandered about (more than 1.5 m from where it stood)', far.length === 2 && far.every((d) => d > 1.5), { far: far.map((d) => +d.toFixed(2)), who: G.actors.map((a) => [a.data.sp, a.state, a.asleep, a.frozen]) });
  // one real touch, on the lawn
  const lawn = [[512, 430], [400, 470], [620, 470], [512, 520]].find(([x, y]) => { const r = G._ray(x, y); return !G._pickActor(r) && !G.items.pick(r) && !G.decor.pick(r) && G._ground(r); }) ?? [512, 430];
  ev('pointerdown', ...lawn, 51); H.clock.t += 80; ev('pointerup', ...lawn, 51);
  due();
  step(20);
  note('…one touch and it runs again: a wish, the clocks, and the full meter turns into a present', !G.still && made.n > 0 && (G.presentFlying || !!G.present) && Math.round(G.save.playT) > JSON.parse(s1).playT, { still: G.still, made: made.n, present: !!G.present, flying: !!G.presentFlying, playT: Math.round(G.save.playT), was: JSON.parse(s1).playT });
  // a finger that does not lift (a long stroke, rubbing, a drag) is playing too
  ev('pointerdown', ...lawn, 52);
  for (let i = 0; i < 4; i++) { step(20); ev('pointermove', lawn[0] + (i % 2 ? 12 : -12), lawn[1] + 4, 52); }
  note('…a finger that stays down and moves for 80 s: time keeps running', !G.still, { untouched: Math.round(G.untouched) });
  ev('pointerup', lawn[0], lawn[1] + 4, 52);
}

// ---- a grown-up's hold (smoke.mjs ~1630–1646, owner 23 Dec 2026): a ring fills while the gear is held and the page
// opens the moment it is full, the finger still down; let go early and the ring runs back, with a hint in words for the
// grown-up; a finger that slides away lets go
async function hold() {
  const H = await makeGame({ save: two(), seed }), { G, step } = H, b = G.hud.gearBtn, W = H.win;
  G.hud.closeOverlay();
  const g = [960, 40]; // (the gear's place: node has no layout, the hold only measures how far the finger moves)
  const ev = (type, x, y) => b.dispatchEvent(new W.PointerEvent(type, { pointerId: 71, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true, pointerType: 'touch', buttons: type === 'pointerup' ? 0 : 1 }));
  const ring = () => ({ holding: b.classList.contains('holding'), fill: +Number(b.querySelector('.hold .fill')?.style.strokeDashoffset || 100).toFixed(0), open: !G.hud.overlay.classList.contains('hidden'), tip: G.hud.tip.classList.contains('hidden') ? null : G.hud.tip.textContent });
  /** The game and the page's frames go on for `sec`. */
  const go = async (sec) => { for (let i = 0; i < Math.round(sec / 0.1); i++) { step(0.1); await wall(1); } };
  ev('pointerdown', ...g); await go(0.5);
  const mid = ring(); ev('pointerup', ...g); await go(0.5);
  const early = ring();
  note('the grown-ups\' gear: held, a ring fills round it; let go early, the ring runs back, nothing opens, a hint in words (its size: the browser)',
    mid.holding && mid.fill < 95 && mid.fill > 5 && !mid.open && !early.holding && early.fill >= 99 && !early.open && /ring/.test(early.tip ?? ''), { mid, early });
  // (the finger goes down and slides away; then the same finger held still until the ring is full)
  ev('pointerdown', ...g); ev('pointermove', g[0] - 80, g[1] + 40); await go(1.6);
  const slid = ring(); ev('pointerup', g[0] - 80, g[1] + 40); await go(0.3);
  ev('pointerdown', ...g); await go(1.6);
  const full = ring(); ev('pointerup', ...g);
  note('…a finger that slides away lets go; held until the ring is full, the page opens while the finger is still down', !slid.open && full.open, { slid, full });
  G.hud.closeOverlay();
}

for (seed of seeds()) {
  for (const [name, part] of [['bedtime', bedtime], ['time standing still', still], ['the hold', hold]]) {
    try { await part(); } catch (e) { note(`${name} ran to its end`, false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); }
  }
}
const n = seeds().length;
for (const [name, rs] of R) check(name, rs.length === n && rs.every((r) => r.ok), rs.filter((r) => !r.ok || process.env.V).map((r) => ({ seed: r.seed, ok: r.ok, ...(typeof r.info === 'object' ? r.info : { info: r.info }) })));
process.exit(process.exitCode ?? 0);
