// The short "boot and play" smoke: the deploy gate in CI (the full tools/smoke.mjs runs locally and nightly).
// Protects "main is always playable": it boots, hatches, feeds, opens every button and page,
// opens an old save, survives a reload, and starts from the start screen. Fails fast.
//   BASE=http://localhost:8123 node tools/quick-smoke.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { gameWait } from './smoke-lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const T0 = Date.now();
const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
await (await import('./smoke-lib.mjs')).sameCheckout(base); // (not another worktree's server on the port)
// (still=0: the steps poke the game from the console, which is no touch: #64. seed=1&fixed=1: the same park every run,
// and the waits below in game time, so a slow runner cannot race the game: #184 step 6, test flags only in a dev build #218)
const query = '?autostart=1&q=1&fast=8&nosw=1&still=0&seed=1&fixed=1';
const errors = [];
let lastCheck = '(start)', stepT = Date.now();
const browser = await chromium.launch({
  ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
if (+process.env.CPU > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
// no game of their own accord (#21: a tag in the middle of a step pulls its dinosaurs away)
await page.addInitScript(() => { const i = setInterval(() => { const T = window.game?.together; if (!T) return; T.off = true; clearInterval(i); }, 20); });
page.on('pageerror', (e) => errors.push(`${e.message} (after "${lastCheck}")`));
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
const state = (js) => page.evaluate(js);
const DUMP = '(() => { const G = window.game; if (!G) return "no game"; return JSON.stringify({ mode: G.mode, night: G.night, wishes: G.wishes?.list?.map((w) => w.kind), held: G.held?.id ?? null, actors: G.actors.map((a) => ({ sp: a.data.sp, state: a.state, stage: a.stage })) }); })()';
const fail = async (name, extra = '') => {
  console.log(`FAIL ${name} ${extra}\n  ${await state(DUMP).catch((x) => String(x))}`);
  if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  await browser.close(); process.exit(1);
};
const check = async (name, ok, extra = '') => {
  const s = ((Date.now() - stepT) / 1000).toFixed(1); stepT = Date.now();
  lastCheck = name;
  if (!ok || errors.length) return fail(name, extra);
  console.log(`  ok  ${name} (${s} s)`);
};
// a short wait per step: a healthy step takes seconds, a broken one should not cost a minute. In game time when the page
// runs ?fixed=1 (smoke-lib gameWait: the game is stepped until it holds, ms × fast game seconds at most); a condition on
// the page itself, or a page without the flag (the start screen), is polled on the wall clock.
const until = (js, ms = 20000) => gameWait(page, js, ms, 100).catch(() => fail(`timed out waiting for: ${js}`));

// 1. a new game boots, an egg is chosen and hatches
await page.goto(base + '/' + query, { waitUntil: 'load' });
await until('window.game && window.game.started', 30000);
await check('game boots and starts', true);
await state('(game.save.settings.ouch = false, 1)');
await until('game.rewards.phase === "choose"');
await page.mouse.click(512, 400);
// (read at once, before the game steps on: an egg left alone chooses itself after 14 s and cracks itself, so a later
// wait would pass without the taps: review of #218)
await check('a tap chooses an egg', await state('game.rewards.phase') === 'crack');
for (let i = 0; i < 3; i++) { await page.mouse.click(512, 400); await page.waitForTimeout(250); }
await check('…three taps crack it open', await state('(game.rewards.chosen?.level ?? 0) >= 3 || game.rewards.phase !== "crack"'));
await until('game.actors.length === 1 && game.mode === "play"', 30000);
await check('…and a baby hatches', true, `(${await state('game.actors[0].data.sp')})`);

// 2. the core loop: it is hungry, food from the tray, a touch on it, a star
await until('game.wishes.list.length === 1 && game.wishes.list[0].kind === "food" && game.arrivals.length === 0');
const food = await state('(() => { const a = game.actors[0], w = game.wishes.list[0]; w.actT = 1e9; a.stop(); a.setState("idle"); a.idleFor = 30; window.__st = game.save.stars; return w.item; })()');
await state('game.hud._cat("food")');
await page.waitForFunction(`(() => { const b = game.hud.tray.querySelector('.item[data-id="${food}"]'); return b && b.getAnimations().every((x) => x.playState !== 'running' || x.animationName === 'want'); })()`, null, { timeout: 10000 }).catch(() => {});
const at = await state(`(() => { const r = game.hud.tray.querySelector('.item[data-id="${food}"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
await page.mouse.click(...at);
await check('a food picture is taken in the hand', await state('game.held?.id') === food);
const on = await state('(() => { window.__feed = game.coach.n("feed"); const p = game.actors[0].centre().project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; })()');
await page.mouse.click(...on);
// (at once: food left in the hand drops by itself after 15 s and is eaten from the ground, so a later wait would pass
// without the touch on the dinosaur: review of #218. And given, not dropped: a touch on the grass empties the hand too
// and the food lands there, but only a giving counts as his lesson "feed": Game.give, review of #206)
await check('…a touch on the dinosaur gives it (at once: the hand is empty, and it was a giving)', await state('!game.held && game.coach.n("feed") === window.__feed + 1'), await state('JSON.stringify({ held: game.held?.id ?? null, feed: game.coach.n("feed") - window.__feed })'));
await until('!game.wishes.of(game.actors[0]) && game.save.stars === window.__st + 1');
await check('…given to the dinosaur, it eats: the wish is done and a star', true);

// 3. an old park opens in the browser too (format 3: three dinosaurs and an unopened gift box)
const old = readFileSync(new URL('./fixtures/save-v3.json', import.meta.url), 'utf8');
await state(`(game.persist = () => {}, localStorage.setItem('my-dino-save-v1', ${JSON.stringify(old)}), 1)`);
// (straight to the page that opens it: a page in between saved the park in today's format on leaving, so the "old" park
// was a new one by then; the stored format is read as the page starts: review of #218)
await page.addInitScript(() => { try { window.__v0 = JSON.parse(localStorage.getItem('my-dino-save-v1') ?? 'null')?.v ?? null; } catch { window.__v0 = 'bad'; } });
await page.goto(base + '/' + query + '&open=1', { waitUntil: 'load' });
await until('window.game && window.game.started', 30000);
await state('(game.wishes.off = true, game.save.settings.ouch = false, game.calmDown?.(), 1)');
await until('game.present && game.present.prop.landed');
await check('an old park opens with its dinosaurs and its gift box', await state('window.__v0 === 3 && game.actors.length === 3 && game.present.kind === "gift"'), await state('JSON.stringify({ v0: window.__v0, n: game.actors.length })'));

// 4. every button and page opens and closes without an error (with ?open=1 every button is there)
const cats = await state('Object.keys(game.hud.cats)');
for (const k of cats) { await state(`(game.hud._cat(${JSON.stringify(k)}), 1)`); await page.waitForTimeout(150); await state('(game.hud.closeTray?.(), game.hud.closeOverlay?.(), game.closeVisit?.(), game.lookout?.active && game.lookout.close?.(), 1)'); await until('game.mode === "play"', 10000); }
await check(`every button opens and closes (${cats.join(' ')})`, true);
await state('(game.night && game.setNight(false), 1)'); await until('!game.night', 10000); // (the sleep button made it night, and the album sleeps at night)
await state('(game.hud.openAlbum(), 1)'); await page.waitForTimeout(300);
await check('the album opens', await state('!!document.querySelector(".overlay .card")'));
await state('(game.hud.closeOverlay(), game.hud.openParents(), 1)');
await page.waitForSelector('.qr canvas', { timeout: 15000 }).catch(() => {});
await check('the grown-ups panel opens with its transfer code', await state('!!document.querySelector(".qr canvas")'));
await state('(game.hud.closeOverlay(), 1)');

// 5. progress survives a reload
await state('game.persist()');
const n = await state('game.save.dinos.length');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started', 30000);
await check('progress survives a reload', await state('game.save.dinos.length') === n);

// 6. the start screen (no autostart): a tap starts the game
await page.goto(base + '/?q=1&nosw=1', { waitUntil: 'load' });
await until('window.game && !game.started', 30000);
await page.mouse.click(512, 300);
await until('game.started');
await check('from the start screen a tap starts the game', true);

await check('no page errors', errors.length === 0);
console.log(`quick smoke: ${((Date.now() - T0) / 1000).toFixed(0)} s`);
await browser.close();
