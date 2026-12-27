// Toddler test: mashes the screen with random taps, smears, long presses and
// whole-hand (multi-touch) presses, then checks that the game is still healthy.
// Needs the dev server (npm start) running.
//   node tools/monkey.mjs [actions=400] [seed=1] [width=1180] [height=820] [setup.js]
// setup.js (optional) is evaluated in the page first and the page is reloaded,
// e.g. a script that writes a save with many dinosaurs to localStorage. AFTER (env) is evaluated
// once the game runs, before the first touch.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [, , nArg = '400', seedArg = '1', w = '1180', h = '820', setup = ''] = process.argv;
const N = +nArg, W = +w, H = +h;
let seed = +seedArg >>> 0;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const base = process.env.BASE || 'http://localhost:8123';
const url = base + '/?autostart=1&q=1&nosw=1&fast=4' + (process.env.CARE ? `&care=${process.env.CARE}` : '') + (process.env.GAMES ? `&games=${process.env.GAMES}` : ''); // CARE=N: squabbles and ouches N times as often; GAMES=N: their games (#21)

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + '\n' + (e.stack ?? '').split('\n').slice(1, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
page.on('dialog', (d) => d.dismiss().catch(() => {}));
page.on('crash', () => errors.push('the page crashed'));
let done = false;
page.on('close', () => { if (!done) errors.push('the page was closed'); });
page.on('framenavigated', (f) => { if (f === page.mainFrame() && process.env.VERBOSE) console.log('navigated', f.url()); });
let last = '';

await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction('window.game && window.game.started', null, { timeout: 60000 });
if (setup) {
  await page.evaluate(readFileSync(setup, 'utf8'));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.game && window.game.started', null, { timeout: 60000 });
}

if (process.env.AFTER) await page.evaluate(process.env.AFTER); // AFTER='game.addDino("velociraptor", 9)': something to start before the mashing (a full park: #59)
const family = await page.evaluate('game.save.dinos.length'); // (the ones in the other areas count too: nobody may be lost)
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: Math.round(p[0]), y: Math.round(p[1]), id: i, radiusX: 12, radiusY: 12, force: 1 })) });
const pt = () => {
  // half of the touches go where the fun is: the park and the bottom bar
  const r = rnd();
  if (r < 0.3) return [rnd() * W, H - 20 - rnd() * 90];
  if (r < 0.4) return [rnd() * W, rnd() * 90];
  return [rnd() * W, rnd() * H];
};
const sleep = (ms) => page.waitForTimeout(ms);

const counts = {}, where = {};
for (let i = 0; i < N; i++) {
  const r = rnd();
  const kind = r < 0.45 ? 'tap' : r < 0.65 ? 'smear' : r < 0.78 ? 'hand' : r < 0.9 ? 'hold' : 'double';
  counts[kind] = (counts[kind] ?? 0) + 1;
  last = `#${i} ${kind}`;
  const ui = await page.evaluate('(document.querySelector(".overlay").classList.contains("hidden") ? "" : document.querySelector(".overlay").className.replace("overlay ", "")) || game.mode').catch(() => '?');
  where[ui] = (where[ui] ?? 0) + 1;
  if (process.env.VERBOSE) console.log(last, await page.evaluate('game.mode + " " + (game.hud.open ?? "") + " " + document.querySelector(".overlay").className').catch(() => '?'));
  try {
  if (kind === 'tap') { const p = pt(); await touch('touchStart', [p]); await sleep(30 + rnd() * 80); await touch('touchEnd', []); }
  else if (kind === 'double') { const p = pt(); for (let k = 0; k < 3; k++) { await touch('touchStart', [p]); await sleep(25); await touch('touchEnd', []); await sleep(25); } }
  else if (kind === 'smear') {
    const a = pt(), b = pt();
    await touch('touchStart', [a]);
    for (let k = 1; k <= 8; k++) { await touch('touchMove', [[a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8]]); await sleep(25); }
    await touch('touchEnd', []);
  } else if (kind === 'hand') { // a whole hand: 3–5 fingers down, wiggle, lift one by one
    const c = pt(), n = 3 + Math.floor(rnd() * 3);
    let pts = Array.from({ length: n }, () => [c[0] + (rnd() - 0.5) * 220, c[1] + (rnd() - 0.5) * 160].map((v, j) => Math.max(2, Math.min((j ? H : W) - 2, v))));
    await touch('touchStart', pts);
    for (let k = 0; k < 5; k++) { pts = pts.map((p) => [Math.max(2, Math.min(W - 2, p[0] + (rnd() - 0.5) * 60)), Math.max(2, Math.min(H - 2, p[1] + (rnd() - 0.5) * 60))]); await touch('touchMove', pts); await sleep(40); }
    while (pts.length > 1) { pts.pop(); await touch('touchMove', pts); await sleep(20); }
    await touch('touchEnd', []);
  } else { const p = pt(); await touch('touchStart', [p]); await sleep(500 + rnd() * 1400); await touch('touchEnd', []); }
  await sleep(40 + rnd() * 160);
  // the pointing hand is the coach's (#133): never a hand on screen while it shows nothing (a hand at nothing)
  if (await page.evaluate('!!(game.hud.hand?.classList.contains("show") && !game.coach?.showing)').catch(() => false)) errors.push(`${last}: a pointing hand on screen while the coach shows nothing`);
  } catch (e) { errors.push(`${last}: ${e.message.split('\n')[0]}`); }
  if (errors.length) { console.log(`stopped after ${i + 1} actions`); break; }
}

if (page.isClosed()) { console.log('PROBLEMS\n  ' + errors.join('\n  ')); await browser.close(); process.exit(1); }
// let scenes that are running finish, then look at the state of the game
await sleep(1500);
const health = await page.evaluate(() => {
  const g = window.game, bad = [];
  const b = g.world.bounds;
  for (const a of g.actors) {
    const p = a.pos;
    if (![p.x, p.y, p.z, a.heading ?? 0].every(Number.isFinite)) bad.push(`${a.data.sp}: position is not a number`);
    else if ((p.x / (b.rx + 4)) ** 2 + (p.z / (b.rz + 4)) ** 2 > 1) bad.push(`${a.data.sp}: far outside the park (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    for (const [k, v] of Object.entries(a.data.needs)) if (!(v >= 0 && v <= 1)) bad.push(`${a.data.sp}: need ${k} = ${v}`);
  }
  if (!['intro', 'play', 'dress', 'visit', 'look', 'reward'].includes(g.mode)) bad.push('mode ' + g.mode);
  try { JSON.parse(JSON.stringify(g.save)); } catch (e) { bad.push('save does not serialise'); }
  for (const id of ['valley', 'beach', 'snow', 'desert', 'jungle', 'island']) if (g.roomIn(id) < 0) bad.push(`${id}: more dinosaurs than an area holds`);
  if (g.actors.some((a) => a.data.area !== g.save.area)) bad.push('a dinosaur of another area is in the park');
  return { bad, mode: g.mode, dinos: g.actors.length, family: g.save.dinos.length, area: g.save.area, away: g.save.dinos.filter((d) => d.area !== g.save.area).length, stars: g.save.stars, rewards: g.save.rewards, night: g.night, decor: g.here.decor.length, overlay: !document.querySelector('.overlay').classList.contains('hidden') };
});
// whatever state the mashing left behind, the game must come back to normal play
const back = await page.evaluate(async () => {
  const g = window.game;
  g.hud.closeOverlay?.(); g.hud.closeTray?.();
  const t0 = performance.now();
  while (g.mode !== 'play' && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 250));
  return g.mode;
});
await page.screenshot({ path: process.env.SHOT || '/dev/null' }).catch(() => {});
done = true;
await browser.close();

console.log('actions', JSON.stringify(counts));
console.log('screens', JSON.stringify(where), '(how many touches landed in each screen)');
console.log('state  ', JSON.stringify(health));
const problems = [...errors, ...health.bad, ...(health.family < family ? [`the family shrank from ${family} to ${health.family}`] : []), ...(back === 'play' ? [] : [`stuck in mode "${back}"`])];
if (problems.length) { console.log('PROBLEMS\n  ' + problems.join('\n  ')); process.exit(1); }
console.log('ok – no errors, everybody is still in the park');
