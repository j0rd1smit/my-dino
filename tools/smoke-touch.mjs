// Smoke steps for touching (play test with parents, December 2026: #130 food, #131 petting, #132 holding still).
// A food picture dragged out of the pocket with a real finger (touch events through the browser) and let go beside a
// dinosaur that wishes for it is eaten and its wish pays once; let go far from everybody it lies on the grass and can be
// picked up again; a quick second tap on the food picture keeps it in the hand; taps alone answer "stroke me" (and a short
// stroke does too); a tap on one that wishes for something else pays no star; a finger on a dinosaur's body beats the ball
// at its feet; a walking dinosaur that is touched stops at once, turns to him and stays while the finger is on it.
// Part of the full suite (tools/smoke.mjs calls runTouch in a page of its own), and it runs alone too:
//   node tools/smoke-touch.mjs          (BASE=http://localhost:8244 for another server)
// The park is dev/scenarios.json "play-together": a grown-up T. rex, a kid Triceratops and a baby Stegosaurus.
// Every wait is on the game's own clock or state, never the wall clock alone.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance } from './smoke-lib.mjs';

/** ctx: { page, state, until, check, cdp }. */
export async function touchSteps({ page, state, until, check, cdp }) {
  const wait = (js, ms = 30000) => until(js, ms).then(() => true, () => false);
  await state('(game._checkMeter = () => {}, game.save.settings.ouch = false, 1)');
  await wait('!game.presentFlying', 20000);
  await state('(game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  await state(`(() => {
    const G = game, V = G.actors[0].pos.constructor;
    // a wish's bubble takes a finger before the body under it (a tap on it is "show me"); it pops in and bobs, so a
    // spot picked on the body could be under it a moment later. These steps are about the body: bubbles take no finger
    G.fx.bubbleAt = () => null;
    window.__t = {
      // a quiet stage: no game, no wish, nothing lying about, everybody awake and standing about (the others frozen at the back)
      quiet(sp) {
        G._visitDue = null; G.together.end('test'); G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
        G.wishes.off = true; G.squabble?.cancel(); G.items.clear(); G._clearHeld(); G.hud.closeTray();
        for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
        const B = G.world.bounds; let k = 0;
        for (const a of G.actors) { a.data.ouch = null; a.mud = null; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.stop(); a.setState('idle'); a.idleFor = 30; a.cool = {}; a.cud = 0; a.touchedAt = -1e9; a.stillT = 0;
          a.frozen = a.data.sp !== sp; if (a.frozen) a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); }
        G.freeStarT = 0; G.idle = 0; window.__pays = []; window.__st = G.save.stars; window.__done = G.wishes.done;
        return 1;
      },
      by(sp) { return G.actors.find((a) => a.data.sp === sp); },
      xy(p) { const c = p.clone().project(G.camera); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; },
      onPark(x, y) { return document.elementFromPoint(x, y) === G.canvas; },
      // a point on its body where the game's own picking gives the touch to it
      onBody(a) { const c = a.centre(new V()); for (const dy of [0, 0.15, -0.1, 0.3]) { const [x, y] = this.xy(c.clone().setY(c.y + dy)); if (this.onPark(x, y) && G._pickActor(G._ray(x, y)) === a) return [x, y]; } return null; },
      // beside it, not on it: sideways from its chest just past its outline, a little further; the game still gives it the food
      beside(a, id) { const [cx, cy0] = this.xy(a.centre(new V()));
        for (const dy of [0, 20, -20, 40]) for (const s of [-1, 1]) { const cy = cy0 + dy; let x = cx; while (Math.abs(x - cx) < innerWidth / 3 && G._pickActor(G._ray(x, cy)) === a) x += s * 4;
          x += s * 24; if (this.onPark(x, cy) && !G._pickActor(G._ray(x, cy)) && G._ground(G._ray(x, cy)) && G._feedTarget(id, x, cy) === a) return [x, cy]; }
        return null; },
      // a spot on the grass far from everybody (nobody would get food let go there)
      far(id) { for (let y = innerHeight * 0.9; y > innerHeight * 0.4; y -= 20) for (let x = innerWidth * 0.08; x < innerWidth * 0.92; x += 20) {
        const r = G._ray(x, y); if (this.onPark(x, y) && G._ground(r) && !G._pickActor(r) && !G.items.pick(r) && !G.decor.pick(r) && !G._feedTarget(id, x, y)) return [x, y]; } return null; },
      ev(type, [x, y], id = 61) { G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: true, pointerType: 'touch', buttons: type === 'pointerup' ? 0 : 1 })); },
      tap(p, id = 61) { this.ev('pointerdown', p, id); this.ev('pointerup', p, id); },
      yawOff(a) { const c = G.camera.position, y = Math.atan2(c.x - a.pos.x, c.z - a.pos.z); let d = (y - a.heading) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); },
    };
    const rw = G.reward.bind(G); G.reward = (a, kind, xp, stars, ...r) => { window.__pays.push([a.data.sp, kind, stars]); return rw(a, kind, xp, stars, ...r); };
    return 1;
  })()`);

  // a real finger (touch events through the browser): down on the picture, along a line, up at the end
  const drag = async (from, to, n = 10) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1], id: 7 }] });
    for (let i = 1; i <= n; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * i / n, y: from[1] + (to[1] - from[1]) * i / n, id: 7 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const picture = (id) => state(`(() => { if (game.hud.open !== 'food') game.hud._cat('food'); const r = game.hud.pocket.querySelector('.item[data-id="${id}"]')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);

  // 1. #130: a drag out of the pocket let go beside (not on) the hungry one: it eats it, and its wish pays once
  {
    await state('__t.quiet("triceratops")');
    // (it stands in the open, left of the middle: never behind a button or the pocket)
    const id = await state('(() => { const a = __t.by("triceratops"), B = game.world.bounds; a.pos.set(-B.rx * 0.3, 0, B.rz * 0.15); a.heading = 1.2; a.data.needs.food = 0.3; const w = game.wishes.start(a, "food"); w.actT = 1e9; return w.item; })()');
    const from = await picture(id);
    await state('new Promise((ok) => setTimeout(() => ok(1), 300))'); // (the pocket pops open)
    const to = await state(`__t.beside(__t.by("triceratops"), ${JSON.stringify(id)})`);
    if (to && from) await drag(from, to);
    const put = await state(`JSON.stringify({ to: ${JSON.stringify(to)}, foods: game.items.foods.map((f) => [f.type, f.forActor?.data.sp ?? null]), held: game.held?.id ?? null })`);
    const ate = await wait('!game.wishes.of(__t.by("triceratops")) && __t.by("triceratops").state !== "eat"');
    await state('new Promise((ok) => setTimeout(() => ok(1), 500))');
    const pays = await state('JSON.stringify(window.__pays)');
    check('a food dragged out of the pocket (a real finger) and let go beside, not on, the dinosaur that wishes for it: it eats it, and the wish pays once (#130)',
      !!to && ate && await state('game.wishes.done === window.__done + 1 && game.save.stars === window.__st + 1 && window.__pays.length === 1 && window.__pays[0][1] === "wish"'), `${put} pays ${pays}`);
  }
  // 2. #130: let go far from everybody it lies on the grass, and a touch on it takes it back in the hand
  {
    await state('__t.quiet("triceratops")');
    await state('(__t.by("triceratops").frozen = true, 1)'); // (nobody walks over to eat it meanwhile)
    const from = await picture('fern');
    await state('new Promise((ok) => setTimeout(() => ok(1), 300))');
    const to = await state('__t.far("fern")');
    if (to && from) await drag(from, to);
    await wait('game.items.foods.some((f) => f.landed)', 10000);
    const lies = await state('game.items.foods.length === 1 && game.items.foods[0].type === "fern" && !game.items.foods[0].forActor && !game.held');
    const at = await state('(() => { const f = game.items.foods[0]; return f ? __t.xy(f.pos.clone().setY(0.12)) : null; })()');
    if (at) await state(`(__t.tap(${JSON.stringify(at)}), 1)`);
    check('…let go far from everybody it lies on the grass, nobody is given it, and a touch on it takes it back in the hand',
      !!to && lies && await state('game.held?.id === "fern" && !game.items.foods.some((f) => !f.gone)'), JSON.stringify({ to, at, lies }));
    // a quick second tap on the picture (a small finger's double tap) keeps it in the hand; one a moment later puts it down
    // (the fern taken back is gone but stays in the list until the next step: count the ones that are not gone; a slow machine may run no frame between two evaluates – nightly 22 Dec 2026)
    const lying = '(game.items.foods.filter((f) => !f.gone).length)';
    const before = await state(`({ lying: ${lying}, mode: game.mode, held: game.held?.id ?? null })`);
    await state('(game._clearHeld(), game.hold("fern"), game.hold("fern"), 1)');
    const kept = await state('game.held?.id === "fern"');
    await state('(game.held && (game.held.at -= 1000), game.hold("fern"), 1)');
    const after = await state(`({ lying: ${lying}, held: game.held?.id ?? null, mode: game.mode })`);
    check('…a quick second tap on the food picture keeps it in the hand; the same picture a moment later puts it down',
      before.lying === 0 && kept && !after.held && after.lying === 1, JSON.stringify({ before, kept, after }));
  }
  // 3. #131: taps alone answer "stroke me", once; a short stroke does too
  {
    await state('__t.quiet("stegosaurus")');
    await state('(() => { const a = __t.by("stegosaurus"); const w = game.wishes.start(a, "cuddle"); w.actT = 1e9; return 1; })()');
    const at = await state('__t.onBody(__t.by("stegosaurus"))');
    // (three taps in one breath: no frame in between, so none of them is a stroke; the third calls the double tap's close-up off)
    if (at) await state(`(__t.tap(${JSON.stringify(at)}), __t.tap(${JSON.stringify(at)}), __t.tap(${JSON.stringify(at)}), 1)`);
    await state('new Promise((ok) => setTimeout(() => ok(1), 600))');
    check('taps alone (no stroke) on the one that wishes for a cuddle answer the wish: one star, no tap star, it stays in the park (#131)',
      !!at && await state('!game.wishes.of(__t.by("stegosaurus")) && game.wishes.done === window.__done + 1 && window.__pays.length === 1 && window.__pays[0][1] === "wish" && game.mode === "play"'), await state('JSON.stringify({ pays: window.__pays, mode: game.mode, wish: game.wishes.of(__t.by("stegosaurus"))?.kind ?? null, cud: __t.by("stegosaurus").cud })'));
    await state('(() => { __t.quiet("stegosaurus"); const a = __t.by("stegosaurus"); game.wishes.start(a, "cuddle").actT = 1e9; for (let i = 0; i < 4; i++) a.pet(0.26); return 1; })()');
    check('…and so does a stroke of about a second', await state('!game.wishes.of(__t.by("stegosaurus")) && window.__pays.length === 1 && window.__pays[0][1] === "wish"'), await state('JSON.stringify(window.__pays)'));
    // a tap on one that wishes for the ball: it shows what it wants (a hop), not a trick; the tap's free-play star stays (design)
    await state('(() => { __t.quiet("stegosaurus"); game.wishes.start(__t.by("stegosaurus"), "play", "ball").actT = 1e9; return 1; })()');
    const at2 = await state('__t.onBody(__t.by("stegosaurus"))');
    if (at2) await state(`(__t.tap(${JSON.stringify(at2)}), 1)`);
    check('…a tap on one that wishes for a toy shows what it wants (a hop), its wish stays; three quick taps on it pay no petting star', !!at2 && await state('game.wishes.of(__t.by("stegosaurus"))?.kind === "play" && __t.by("stegosaurus").emoteName === "hop" && (__t.tap(__t.onBody(__t.by("stegosaurus"))), __t.tap(__t.onBody(__t.by("stegosaurus"))), !window.__pays.some((p) => p[1] === "pet"))'), await state('JSON.stringify({ pays: window.__pays, emote: __t.by("stegosaurus").emoteName })'));
  }
  // 4. a finger on its body beats the ball lying at its feet (a critic: "stroke me" with the ball there threw the ball)
  {
    await state('__t.quiet("stegosaurus")');
    const hit = await state(`(() => { const a = __t.by("stegosaurus"); game.wishes.start(a, "cuddle").actT = 1e9;
      const b = game.items.spawnBall(); const c = game.camera.position, dx = c.x - a.pos.x, dz = c.z - a.pos.z, n = Math.hypot(dx, dz), s = a.radius + 0.1; // (at its feet, beside its chest: the ball's generous reach covers the chest)
      b.pos.set(a.pos.x + dx / n * 0.25 + dz / n * s, b.radius, a.pos.z + dz / n * 0.25 - dx / n * s); b.vel.set(0, 0, 0);
      game.items.update(0);
      // (a spot on its body and off the ball's own picture: where the ball itself is under the finger the ball takes it,
      // as it should; seen when the park's layout put the ball in front of the chest from the camera)
      const V = a.pos.constructor, ce = a.centre(new V()), own = b.radius * 1.6 + 0.05;
      for (const dy of [0, 0.15, -0.1, 0.3, 0.45]) { const [x, y] = __t.xy(ce.clone().setY(ce.y + dy)); const r = game._ray(x, y);
        if (__t.onPark(x, y) && game._pickActor(r) === a && game._ray(x, y).distanceToPoint(b.pos.clone().setY(Math.max(b.pos.y, 0.12))) > own) {
          // (the finger goes down in this same frame: a frame between the aim and the touch let the dinosaur or the ball
          // shift on a loaded machine, and the touch went to the ball; the full suite of 29 Dec)
          const ballFirst = game.items.pick(r)?.kind === 'ball';
          __t.ev('pointerdown', [x, y]);
          return { at: [x, y], ballFirst, kind: [...game.pointers.values()].map((P) => P.kind).join() }; } }
      return null; })()`);
    const at = hit?.at ?? null, ballFirst = hit?.ballFirst ?? null, kind = hit?.kind ?? null;
    if (at) await state(`(__t.ev('pointerup', ${JSON.stringify(at)}), 1)`);
    check('…a finger on the body of the one that wishes for a cuddle, with the ball at its feet, is for the dinosaur, not the ball', !!at && kind === 'dino' && await state('!game.items.balls[0].thrown'), JSON.stringify({ at, ballFirst, kind }));
  }
  // 5. #132: a walking dinosaur that is touched stops within half a second, turns three-quarters to him and stays there
  {
    await state('__t.quiet("triceratops")');
    await state(`(() => { const a = __t.by("triceratops"), B = game.world.bounds; a.pos.set(-B.rx * 0.45, 0, B.rz * 0.1); a.heading = Math.PI / 2; a.goTo(new a.pos.constructor(B.rx * 0.6, 0, -B.rz * 0.2)); return 1; })()`);
    await wait('__t.by("triceratops").speed > 0.3', 10000);
    const at = await state('__t.onBody(__t.by("triceratops"))');
    if (at) await state(`(__t.ev('pointerdown', ${JSON.stringify(at)}), window.__t0 = game.time, window.__p0 = __t.by("triceratops").pos.clone(), 1)`);
    await until('game.time > window.__t0 + 0.5', 10000);
    const stopped = await state('JSON.stringify({ st: __t.by("triceratops").state, speed: +__t.by("triceratops").speed.toFixed(2), target: !!__t.by("triceratops").target })');
    const ok1 = await state('(() => { const a = __t.by("triceratops"); return a.speed < 0.08 && !a.target && a.state !== "walk"; })()');
    // the finger moves slowly over it for a while (a stroke): it stays put and faces him
    if (at) await state(`new Promise((ok) => { let i = 0; const s = setInterval(() => { __t.ev('pointermove', [${at[0]} + (i % 8) * 3, ${at[1]}]); if (++i > 20) { clearInterval(s); ok(1); } }, 60); })`);
    await until('game.time > window.__t0 + 1.6', 10000);
    const faced = await state('__t.yawOff(__t.by("triceratops"))');
    const stayed = await state('__t.by("triceratops").pos.distanceTo(window.__p0)');
    if (at) await state(`(__t.ev('pointerup', ${JSON.stringify(at)}), window.__t1 = game.time, 1)`);
    await until('game.time > window.__t1 + 1.2', 10000);
    const after = await state('__t.by("triceratops").pos.distanceTo(window.__p0)');
    check('a walking dinosaur that is touched stops within half a second, turns to him (three-quarters) and stays while the finger is on it and a moment after (#132)',
      !!at && ok1 && faced < 0.75 && stayed < 0.35 && after < 0.35, JSON.stringify({ stopped, faced: +faced.toFixed(2), stayed: +stayed.toFixed(2), after: +after.toFixed(2) }));
  }
  // 6. #155 (a parent): a plant eater said no to meat; a fern dragged out of the pocket and let go right on the meat lying
  // beside its mouth is a drop (it gets the fern), never a touch that picks the meat up again. (The T. rex stands awake at
  // the back here, so the meat stays where it is: with nobody awake who eats it the bird would take it, smoke.mjs story)
  {
    await state('__t.quiet("triceratops")');
    await state('(() => { const a = __t.by("triceratops"), B = game.world.bounds; a.pos.set(-B.rx * 0.3, 0, B.rz * 0.15); a.heading = 1.2; a.data.needs.food = 0.3; game.give("meat", a); window.__meat = game.items.foods.at(-1); return 1; })()');
    const no = await wait('__t.by("triceratops").refused.has(window.__meat.uid) && window.__meat.landed && __t.by("triceratops").state !== "refuse"', 20000);
    await state('(window.__meat.waitT = 0, 1)');
    const at = await state('window.__meat.gone || window.__meat.bird ? null : __t.xy(window.__meat.pos.clone().setY(0.12))');
    const from = await picture('fern');
    await state('new Promise((ok) => setTimeout(() => ok(1), 300))');
    if (at && from) await drag(from, at);
    const put = await state('JSON.stringify({ held: game.held?.id ?? null, foods: game.items.foods.filter((f) => !f.gone).map((f) => [f.type, f.forActor?.data.sp ?? null, !!f.bird]) })');
    const ate = await wait('__t.by("triceratops").state === "eat" && __t.by("triceratops").food?.type === "fern"', 20000);
    check('…a plant eater said no to meat (a meat eater about, so it stays): a fern let go right on the meat is a drop, it eats the fern, and the meat is not picked up again (#155)',
      no && !!at && ate && !JSON.parse(put).held, `${JSON.stringify({ no, at })} ${put}`);
  }
  await state('(game.actors.forEach((a) => { a.frozen = false; }), game.wishes.off = false, 1)');
}

export async function runTouch({ browser, base, check, errors }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const page = await ctx.newPage();
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  let last = '';
  page.on('pageerror', (e) => errors.push(`${e.message} (touch, after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  if (+process.env.CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  await page.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play"', 30000);
  await touchSteps({ page, state, until, cdp, check: (name, ok, extra) => { last = name; check(name, ok, extra); } });
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-touch.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const req = createRequire(import.meta.url);
  let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node-tools/')('playwright'); }
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok && !process.env.V ? '' : extra}`); if (!ok) failed++; };
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  for (let run = 1; run <= (+process.env.RUNS || 1); run++) {
    const T0 = Date.now();
    await runTouch({ browser, base, check, errors });
    check('no page errors', errors.length === 0, errors.join('\n'));
    errors.length = 0;
    console.log(`touch run ${run}: ${((Date.now() - T0) / 1000).toFixed(0)} s, ${failed} failed so far`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
