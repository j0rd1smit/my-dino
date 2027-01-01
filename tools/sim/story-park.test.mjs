// The story's park, its middle (#184 wave 2, job J2): tools/smoke.mjs `section('story')` lines 440–823 (piles and the
// shovel, the plaster, the trampoline, the stick, zoom and night, decorations, presents, the nest and the second hatch,
// the audience, the favourite thing, the binoculars). Each group of checks opens the game in the state it needs (a new
// game with the baby hatched, or a save of its own) instead of playing the story up to it; every seed is its own park
// (its own species). One node check per browser check, with its claim; `ONLY=gift,look` runs only those groups.
// What stays in the browser: layout and rectangles (693: where the faces, the tiles and the open pocket stand in a
// close-up, #92), a real reload (631, 641: here `reloadFrom`, the game saved as on leaving and a new game made from that
// text, which is weaker: no page thrown away, no boot from storage), real fingers on drawn buttons (the binoculars' big
// button is tapped as an element), and where the toy box really is (the HUD's inset is fixed at 100 px in node).
// Two twins are stricter than their browser step: the close-up button is drawn again while everybody really sleeps
// (the browser's night lasts 1 s, when they are still on their way to bed), and the one watching a close-up starts right
// beside the star, in the picture (left where it was, a watcher that never moved passed).
import { newGame, makeGame, hushConsole, seeds, tap, tapEl, reloadFrom, r2 } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();

const rows = new Map(); // check name → { n, bad }
const note = (name, ok, info) => { const r = rows.get(name) ?? { n: 0, bad: [], seen: [] }; rows.set(name, r); r.n++; if (!ok) r.bad.push(info); else if (r.seen.length < 2) r.seen.push(info); };
const mod = (p) => import(new URL('../../' + p, import.meta.url).href);
const f2 = (v) => [r2(v.x), r2(v.z)];

/** The story's `calm`: nothing in the hand, no pile, no gesture running, the dinosaur idle. */
function calm(H, i = 0) {
  const { G } = H, a = G.actors[i];
  G._clearHeld?.(); G.hud.closeTray(); G.items.clearPoops(); a.poopT = 0; a.stop();
  if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30;
}
/** A screen point where the game's own picking gives the touch to this pile (and to nothing in front of it), or null. */
function onPile(H, p) {
  const { G } = H, [x, y] = H.xy(p.pos.clone().setY(0.2)), ray = G._ray(x, y);
  if (x < 20 || x > innerWidth - 20 || y < 80 || y > innerHeight - 140) return null;
  if (G.items.pick(ray)?.item !== p || G._pickActor(ray) || (G.present && ray.distanceSqToPoint(G.present.pos.clone().setY(0.5)) < 0.81)) return null;
  return [x, y];
}
/** A pile put where a tap reaches it and nothing else (the story's spots, then a grid over the park). */
function reachablePile(H) {
  const { G } = H, B = G.world.bounds, grid = [];
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) grid.push([i * B.rx * 0.22, j * B.rz * 0.25]);
  for (const [x, z] of [[0.9, 0.5], [-0.9, 0.6], [0.2, 0.8], [1.3, 0.1], [-1.3, 0.1], [0, 0.3], ...grid]) {
    const p = G.items.spawnPoop(G.actors[0].pos.clone().set(x, 0, z)), at = p && onPile(H, p);
    if (at) return { p, at };
    G.items.clearPoops();
  }
  return null;
}

const { SPECIES_IDS } = await mod('src/dino/species.js');
/**
 * The story's park after the second hatch, as a save: a kid (the first baby, grown once; its species by the seed, so ten
 * seeds see ten favourite things) and a baby, the buttons the story has by then (the hat from the first box: dress-up,
 * the album with two dinosaurs), the balloons.
 */
function twoSave(seed) {
  const n = SPECIES_IDS.length, A = SPECIES_IDS[(seed - 1) % n], B = SPECIES_IDS[(seed + 6) % n];
  return {
    v: 5, area: 'valley', intro: 9, open: { food: true, toys: true, visit: true, night: true, look: true, dress: true, album: true }, unlocked: ['look', 'cowboy'],
    stars: 0, rewards: 1, wishes: 12, playT: 600, areas: { valley: { decor: [{ id: 'balloons', u: 0.21, v: -1.24 }], pending: null } },
    dinos: [{ id: 1, sp: A, seed: 10 + seed, xp: 30, area: 'valley' }, { id: 2, sp: B, seed: 30 + seed, xp: 2, area: 'valley' }],
  };
}

// ONLY=piles,gift runs only those groups (piles plaster tramp night decor gift nest audience fav look)
const ONLY = process.env.ONLY?.split(','), on = (g) => !ONLY || ONLY.includes(g);
for (const seed of seeds()) {
  // ---- piles (smoke.mjs 440–475): a new game with the baby hatched
  if (on('piles')) {
    const H = await newGame({ seed }), { G, until } = H, a = G.actors[0];
    G.save.playT = -1e9;
    calm(H);
    const early = (G.save.wishes = 0, G.canPoop(a)), later = (G.save.wishes = 9, G.canPoop(a));
    note('no piles in the first minutes of a new game (none after no wish, one may come after nine)', early === false && later === true, { seed, early, later, sp: a.data.sp });
    calm(H);
    G._checkMeter = () => {}; // (no present out of the meter meanwhile: the stars are counted exactly)
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.wishes.off = true;
    const asked0 = G.wishes.asked, got = reachablePile(H), asked1 = G.wishes.asked;
    note('…a pile counts as one of the things asked', !!got && asked0 === 0 && asked1 === 1 && G.items.poops.length === 1, { seed, asked0, asked1, got: !!got });
    const st = G.save.stars, fl = G.save.flowers ?? 0;
    if (got) tap(H, ...got.at);
    const scooped = until(() => G.save.flowers === fl + 1 && G.items.poops.length === 0, 10);
    note('a tap on a pile: the shovel takes it away and a flower grows (and a star)', !!got && scooped && G.save.stars === st + 1 && G.items.flowers.length === fl + 1, { seed, scooped, stars: G.save.stars - st, flowers: G.items.flowers.length });
    // nobody cleans it up: the dung beetle rolls it away, and that earns nothing
    G.items.spawnPoop(a.pos.clone().set(0.9, 0, 0.5)).age = 1e4;
    const beetle = until(() => G.items.poops[0]?.phase === 'beetle', 2);
    if (beetle) G.items.poops[0].t = 40;
    const gone = until(() => G.items.poops.length === 0, 5);
    note('a pile nobody cleans up is rolled away by a dung beetle (no flower, no star)', beetle && gone && G.save.flowers === fl + 1 && G.save.stars === st + 1, { seed, beetle, gone, flowers: G.save.flowers, stars: G.save.stars - st });
  }

  // ---- a small ouch and the plaster (smoke.mjs 476–492): the baby, its close-up button open (as by then in the story)
  if (on('plaster')) {
    const H = await newGame({ seed }), { G, until } = H, a = G.actors[0];
    Object.assign(G.save.open, { toys: true, visit: true, night: true }); G.save.playT = -1e9; G.hud.refreshVisit();
    H.quiet(a);
    const hurt = a.hurt('bump'), need = a.needsCare, cand = G.visitCandidate() === a;
    const want = G.hud.cats.visit.classList.contains('want');
    note('a bump asks for a plaster (the close-up button beckons, for that one)', hurt && need === 'plaster' && cand && want, { seed, hurt, need, cand, want });
    G.hud._cat('visit');
    const care = G.hud.tray.querySelectorAll('.item.care').length;
    note('…the visit has plaster and medicine ready', G.mode === 'visit' && care === 2, { seed, mode: G.mode, care });
    const xp0 = a.data.xp;
    G.visit.treat('medicine');
    const cured = until(() => !G.visit.cure, 15);
    note('…medicine is not what a bump needs', cured && a.data.ouch === 'bump' && a.data.xp === xp0, { seed, cured, ouch: a.data.ouch, xp: a.data.xp - xp0 });
    G.visit.treat('plaster');
    const healed = until(() => !a.data.ouch, 15);
    const after = { healed, plaster: a.data.plaster, xp: a.data.xp - xp0, obj: !!a.model.careObj, care: G.hud.tray.querySelectorAll('.item.care').length };
    note('…a plaster makes it better (it wears it, grows a little, and the care pictures go)', healed && after.plaster > 0 && after.xp > 0 && after.obj && after.care === 0, { seed, ...after });
  }

  // ---- the trampoline and the stick (smoke.mjs 493–535): the baby kept a baby, the park its own
  if (on('tramp')) {
    const H = await newGame({ seed }), { G, until, step } = H, a = G.actors[0];
    Object.assign(G.save.open, { toys: true, visit: true, night: true }); G.save.playT = -1e9;
    H.quiet(a); a.frozen = false; G.director.holdUntil = 0;
    const cap = () => { a.data.xp = Math.min(a.data.xp, 4); }; // (a baby until the presents: all this play would grow it)
    const states = [];
    const s0 = G.step.bind(G);
    G.step = (dt) => { s0(dt); cap(); if (states.at(-1) !== a.state) states.push(a.state); };
    a.setState('idle'); a.idleFor = 0; a.cool = {};
    G.wishes.off = true;
    G.useItem('trampoline');
    const bounced = until(() => a.state === 'bounce' || (a.cool.tramp ?? 0) > 0, 30);
    note('the trampoline is bounced on', bounced && states.includes('bounce'), { seed, bounced, states: states.join(' ') });
    const off = until(() => (a.cool.tramp ?? 0) > 0 && a.state !== 'hopoff', 15);
    note('…and it hops off over the rim, not walking through it (#69)', off && states.join(' ').includes('bounce hopoff'), { seed, off, states: states.join(' ') });
    // walking across the park, the trampoline is in the way: round it, or hopping across where there is no room (#69)
    {
      const t = G.items.tramps[0], V = a.pos.constructor;
      a.cool.tramp = 1e9;
      let deep = 0, hops = 0, legs = 0, again = 0, cb = null;
      const leg = () => { const s = legs % 2 ? 1 : -1; cb = () => { a.setState('idle'); a.idleFor = 1e9; legs++; if (legs < 3) leg(); }; a.goTo(new V(t.pos.x - s * 2.6, 0, t.pos.z + 0.05), { run: legs > 0, then: cb }); };
      a.stop(); a.pos.set(t.pos.x + 2.6, 0, t.pos.z); a.setState('idle'); a.idleFor = 1e9; leg();
      for (let i = 0; i < 30 * 60 && legs < 3; i++) {
        step(1 / 60);
        const into = t.radius + a.radius * 0.7 - a.distTo(t.pos);
        if (into > 0.05) { if (a.hopY > 0.05) hops++; else deep = Math.max(deep, into); }
        if (legs < 3 && a.onArrive !== cb && again < 6) { again++; leg(); } // (a leg something else took over is started again: #85)
      }
      note('…and to everybody else it is in the way: walking across, round it or hopping over it (#69)', legs === 3 && deep === 0, { seed, legs, deep: r2(deep), hops, again, tramp: f2(t.pos), bounds: [r2(G.world.bounds.rx), r2(G.world.bounds.rz)] });
      // a gift box right beside the mat leaves no way round on that side: the other side, or a hop across (#104)
      const keep = t.pos.clone();
      t.pos.set(Math.max(-0.6, Math.min(0.6, t.pos.x)), 0, t.pos.z > 0 ? 0.5 : -0.5);
      const o = { pos: new V(t.pos.x - 0.4, 0, t.pos.z + (t.pos.z > 0 ? -1.15 : 1.15)), radius: 0.55, test: true };
      G.obstacles.push(o);
      a.stop(); a.pos.copy(a._reachable(new V(t.pos.x - 2.6, 0, t.pos.z))); a.setState('idle'); a.idleFor = 1e9;
      let arrived = false; const t0 = G.time;
      a.goTo(new V(t.pos.x + 2.6, 0, t.pos.z + 0.05), { then: () => { arrived = true; a.setState('idle'); a.idleFor = 1e9; } });
      until(() => arrived, 12);
      const secs = r2(G.time - t0);
      G.obstacles.splice(G.obstacles.indexOf(o), 1); t.pos.copy(keep);
      note('…and with a gift box right beside it, it still gets past (#104)', arrived && secs < 9, { seed, arrived, secs, at: f2(a.pos), state: a.state });
      a.cool.tramp = 0;
    }
    // the stick: thrown, fetched and brought back
    G.items.clear(); a.stop(); a.setState('idle'); a.idleFor = 0; a.cool.play = 0;
    G.useItem('stick');
    const home = until(() => G.items.sticks[0]?.home === true, 40);
    note('the stick is fetched and brought back', home && !G.items.sticks[0].carrier && (a.cool.play ?? 0) > 0, { seed, home, carrier: !!G.items.sticks[0]?.carrier, cool: a.cool.play, state: a.state });
    G.items.clear();
    G.step = s0;
  }

  // ---- zoom and the night (smoke.mjs 537–551)
  if (on('night')) {
    const H = await newGame({ seed }), { G, until, win } = H, a = G.actors[0];
    Object.assign(G.save.open, { toys: true, visit: true, night: true }); G.save.playT = -1e9;
    H.quiet(a); a.frozen = false;
    until(() => !G.world.camFocus, 5);
    G.canvas.dispatchEvent(new win.WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 512, clientY: 420, deltaY: -400 }));
    H.step(0.5);
    const zoom = G.world.zoom;
    note('the view can be zoomed (the wheel; a pinch is the same zoomBy)', zoom > 1.2, { seed, zoom: r2(zoom) });
    G.setNight(true);
    const slept = until(() => a.state === 'sleep', 30);
    note('dinosaur sleeps at night, and the night brings back the overview', slept && G.world.zoom === 1, { seed, slept, zoom: G.world.zoom });
    const inBed = () => { const b = G.beds.spot(a); return !!b && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < Math.max(0.4, a.radius * 0.6); };
    const bed = until(inBed, 15);
    note('…in its own bed', bed, { seed, at: f2(a.pos), bed: G.beds.spot(a) && f2(G.beds.spot(a).pos) });
    G.setNight(false);
    const woke = until(() => a.state !== 'sleep', 30);
    note('dinosaur wakes in the morning', woke && !G.night, { seed, woke, state: a.state });
  }

  // ---- decorations (smoke.mjs 553–620): a new game's park, a finger on the drawn park (pointer events on its canvas,
  // aimed with the game's own picking). The toy box at the bottom is the HUD's inset, fixed at 100 px in node: where the
  // box really is on a screen stays the browser's (smoke-touch.mjs, the toy box on a tablet and two phones).
  if (on('decor')) {
    const H = await newGame({ seed }), { G, until, step, ev, clock } = H, a = G.actors[0];
    Object.assign(G.save.open, { toys: true, visit: true, night: true }); G.save.playT = -1e9;
    const start = { balloons: G.decor.has('balloons'), nest: G.decor.has('nest') };
    note('park starts with balloons (and no nest)', start.balloons && !start.nest, { seed, ...start, list: G.decor.list.map((d) => d.id) });
    H.quiet(a); a.frozen = false;
    G.usePlace('nest'); // (a picture of the place pocket tapped)
    note('a decoration can be put in the park', G.decor.count('nest') === 1 && G.here.decor.some((d) => d.id === 'nest'), { seed, nests: G.decor.count('nest') });
    G.usePlace('nest'); G.usePlace('nest'); G.usePlace('nest');
    note('…up to three of a kind (a fourth: the oldest hops over)', G.decor.count('nest') === 3 && G.here.decor.filter((d) => d.id === 'nest').length === 3, { seed, nests: G.decor.count('nest') });
    G.decor.poke(G.decor.list[0]); G.hud.closeTray(); G.world.resetZoom(); step(2);
    until(() => !G.world.camFocus, 5);
    // a spot on a nest that the game itself gives to that nest: nothing in front of it (a toy, a present, a dinosaur)
    const onNest = (any = false) => {
      const far = (d) => Math.hypot(d.u, d.v) > 0.7;
      for (const it of G.decor.list.filter((d) => d.id === 'nest' && (any || far(d))).sort((p, q) => far(q) - far(p))) for (const [ox, oy] of [[0, 0], [0, -24], [26, 0], [-26, 0], [0, 22], [40, -18], [-40, -18]]) {
        const [x0, y0] = H.xy(it.pos.clone().setY(0.4)), x = x0 + ox, y = y0 + oy;
        if (x < 20 || x > innerWidth - 20 || y < 70 || y > innerHeight - 150) continue;
        const ray = G._ray(x, y);
        if (G.items.pick(ray) || (G.present && ray.distanceSqToPoint(G.present.pos.clone().setY(0.5)) < 0.81) || G._pickActor(ray) || G.visitors.pick(ray)) continue;
        if (G.decor.pick(ray) === it) return [x, y, it];
      }
      return null;
    };
    const carry = () => G.hud.root.dataset.carry ?? null;
    // drag one nest to the middle of the park
    const n1 = onNest();
    let picked = null, moved = null;
    if (n1) {
      const [x, y] = n1;
      ev('pointerdown', x, y, 71);
      for (let k = 1; k <= 8; k++) { ev('pointermove', x + (512 - x) * k / 8, y + (430 - y) * k / 8, 71); clock.t += 16; step(1 / 60); }
      step(0.3);
      picked = carry();
      ev('pointerup', 512, 430, 71); step(0.2);
      moved = G.decor.list.filter((d) => d.id === 'nest').map((d) => Math.hypot(d.u, d.v)).sort((p, q) => p - q)[0];
    }
    note('a decoration is picked up by dragging', !!n1 && picked === '1', { seed, found: !!n1, carry: picked });
    note('…and stays where it was put (the middle of the park)', !!n1 && moved < 0.6 && G.here.decor.some((d) => d.id === 'nest' && Math.hypot(d.u, d.v) < 0.6), { seed, moved: r2(moved) });
    // another one onto the toy box: tidied away
    const n2 = onNest(true);
    let over = null, carried = null;
    if (n2) {
      const [x, y] = n2;
      ev('pointerdown', x, y, 72);
      for (let k = 1; k <= 4; k++) { ev('pointermove', x + 10 * k, y + 15 * k, 72); clock.t += 16; step(1 / 60); }
      carried = carry();
      for (let k = 1; k <= 8; k++) { ev('pointermove', x + 40 + (512 - x - 40) * k / 8, y + 60 + (740 - y - 60) * k / 8, 72); clock.t += 16; step(1 / 60); }
      step(0.2);
      over = carry();
      ev('pointerup', 512, 740, 72); step(0.3);
    }
    const tidy = G.decor.count('nest') === 2 && G.here.decor.filter((d) => d.id === 'nest').length === 2 && !carry();
    note('…or tidied away into the toy box (carried over it, let go)', !!n2 && carried === '1' && over === 'over' && tidy, { seed, found: !!n2, carried, over, nests: G.decor.count('nest'), carry: carry() });
  }

  // ---- the first gift box (smoke.mjs 622–654): the baby (kept a baby), the binoculars brought by the play clock (as in
  // the story: then the first box is a hat). The page reloaded twice, as far as node can (reloadFrom: the game saved as on
  // leaving, a new game from that stored text; a real reload stays the browser's, smoke.mjs 631 and 641).
  if (on('gift')) {
    const H = await newGame({ seed }), { G, until } = H;
    Object.assign(G.save.open, { toys: true, visit: true, night: true }); G.save.playT = 250;
    const look = until(() => G.opened('look') && G.arrivals.length === 0, 30) && G.save.unlocked.includes('look');
    G.save.playT = -1e9;
    G.actors[0].data.xp = Math.min(G.actors[0].data.xp, 4);
    G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    until(() => !G.presentFlying && !G.rewards.active, 10);
    const need = G.starsNeeded, before = { present: !!G.present, pending: !!G.here.pending, unlocked: [...G.save.unlocked] };
    G.save.stars = need + 1; G._checkMeter();
    const paid = { need, left: G.save.stars, pending: G.here.pending?.kind ?? null, flying: !!G.presentFlying };
    note('the stars are paid when the present leaves the meter', look && !before.present && !before.pending && paid.pending === 'gift' && paid.left === 1 && paid.flying, { seed, look, before, paid });
    const landed = until(() => G.present?.prop.landed, 15);
    // … and it is still there after closing and opening the game
    const H2 = await reloadFrom(H, { seed }), G2 = H2.G;
    G2.wishes.off = true;
    const back = H2.until(() => G2.present?.prop.landed, 20);
    note('an unopened present survives a reload (as far as node reloads) – and stars buy gift boxes, never eggs', landed && G.present.kind === 'gift' && back && G2.present.kind === 'gift' && G2.here.pending?.kind === 'gift' && G2.save.stars === 1,
      { seed, landed, back, kind: G2.present?.kind, pending: G2.here.pending, stars: G2.save.stars, stage: G2.actors[0].stage });
    const un0 = G2.save.unlocked.length;
    G2.actors[0].data.xp = Math.min(G2.actors[0].data.xp, 4);
    G2.openPresent();
    note('present opens a reward scene', G2.rewards.active && !G2.present, { seed, active: G2.rewards.active, phase: G2.rewards.phase });
    const kept = { pending: G2.here.pending?.kind ?? null, unlocked: G2.save.unlocked.length - un0 };
    // a reload in the middle of the gift scene must not lose the box (its stars are already spent)
    const H3 = await reloadFrom(H2, { seed }), G3 = H3.G;
    G3.wishes.off = true;
    const again = H3.until(() => G3.present?.prop.landed, 20);
    note('a reload while the gift box opens brings the same box back (as far as node reloads)', kept.pending === 'gift' && again && G3.present.kind === 'gift' && G3.save.unlocked.length === un0, { seed, kept, again, kind: G3.present?.kind, unlocked: G3.save.unlocked.length - un0 });
    G3.actors[0].data.xp = Math.min(G3.actors[0].data.xp, 4);
    G3.openPresent();
    const during = [];
    const done = H3.until(() => { during.push(G3.here.pending?.kind ?? null); return !G3.rewards.active; }, 90);
    note('reward scene finishes by itself, with something new in the toy box', done && G3.save.unlocked.length === un0 + 1, { seed, done, phase: G3.rewards.phase, unlocked: G3.save.unlocked.slice(un0) });
    note('…and only then is the saved present cleared', done && during.length > 1 && during.slice(0, -1).every((k) => k === 'gift') && G3.here.pending === null, { seed, done, during: [...new Set(during)], pending: G3.here.pending });
    G3.hud.closeTray();
    H3.until(() => G3.mode === 'play' && G3.arrivals.length === 0, 20);
    const first = { unlocked: G3.save.unlocked, dress: !G3.hud.cats.dress.hidden, place: !G3.hud.cats.place.hidden, album: !G3.hud.albumBtn.hidden };
    const { OUTFITS } = await mod('src/dino/outfits.js'), { parkOrder, parkSeed } = await mod('src/ladder.js');
    const hat = parkOrder(parkSeed(G3.save.dinos))[1]; // (his park's own first hat: any hat of the ladder, #236)
    note('the first gift box (the binoculars came by the clock) is a hat, his park\'s own: dress-up arrives', OUTFITS[hat]?.slot === 'hat' && first.unlocked.includes(hat) && first.dress && !first.place && !first.album, { seed, hat, ...first });
    const { UNLOCK_ORDER } = await mod('src/game.js');
    note('his binoculars and the dinosaurs\' pair are one thing: no second binoculars gift (#48)', G3.save.unlocked.includes('look') && G3.outfitsOwned.includes('binocs') && !UNLOCK_ORDER.includes('binocs'), { seed, owned: G3.outfitsOwned });
  }

  // ---- the nest and the second dinosaur (smoke.mjs 656–678): the baby grows up to a kid
  if (on('nest')) {
    const H = await newGame({ seed }), { G, until, step } = H, a = G.actors[0];
    Object.assign(G.save.open, { toys: true, visit: true, night: true, look: true, dress: true }); G.save.unlocked.push('look', 'cowboy'); G.save.rewards = 1; G.save.playT = -1e9;
    G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.save.stars = 2; G._updateMeter(); // (a few stars in the meter, not enough for a box: none of them goes on the nest)
    note('no nest while the baby is still a baby', G._eggDue() === false && a.stage === 0, { seed, due: G._eggDue(), stage: a.stage });
    const st = G.save.stars;
    a.data.xp = 19; G.reward(a, 'test', 1, 0);
    const grew = until(() => a.stage === 1 && !G.growShow, 90);
    const nest = grew && until(() => G.present?.kind === 'egg' && G.present.prop.landed, 30);
    note('the baby has grown: a nest of eggs arrives (no stars involved)', nest && G.save.stars === st && G.here.pending?.kind === 'egg', { seed, grew, nest, stars: G.save.stars - st, pending: G.here.pending });
    G.openPresent();
    const hatched = until(() => !G.rewards.active && G.actors.length === 2, 90);
    note('…and a second dinosaur hatches', hatched && G.actors[1].stage === 0 && G._eggDue() === false, { seed, hatched, n: G.actors.length, phase: G.rewards.phase });
    {
      const { LATE_EGG } = await mod('src/game.js'), sps = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'spinosaurus', 'ankylosaurus', 'trex', 'trex'];
      const due = (xps) => G._eggDue.call({ save: { dinos: xps.map((xp, i) => ({ sp: i ? sps[i - 1] : 'trex', xp })), areas: {} } });
      const kid = 30, big = 200;
      const r = [due([big, big, big, kid]), due([big, big, big, big, big, big, big, kid]), due([big, big, big, big, big, big, big, big]), due([big, big, big, big, big, big, big, 0])];
      note('from the ninth egg on, a nest waits until the youngest is all grown up (#111)', r.join() === 'true,false,true,false' && LATE_EGG === 8, { seed, r, LATE_EGG });
    }
    until(() => G.arrivals.length === 0, 30);
    note('with two dinosaurs comes the album (and no megaphone: #52)', !G.hud.albumBtn.hidden && !G.hud.cats.call && !G.save.open.call, { seed, album: !G.hud.albumBtn.hidden, call: !!G.hud.cats.call });
    // the close-up button always shows a face, also when it became visible while everybody slept (#42)
    // (the browser lets the night run 1 s, when they are mostly still on their way to bed: here everybody is asleep when
    // the button is drawn again, the case #42 is about, and it must show a face then and in the morning)
    G.setNight(true);
    const slept = until(() => G.actors.every((x) => x.asleep), 60);
    const door = G.hud.cats.visit;
    door.querySelector('canvas')?.remove(); delete door.dataset.who; G.hud.refreshVisit();
    const atNight = !!door.querySelector('canvas');
    G.setNight(false);
    until(() => G.actors.every((x) => !x.asleep), 30);
    until(() => !G.here.pending || !!G.present, 60);
    note('the close-up button shows a face after a night (drawn while everybody slept, #42)', slept && atNight && !door.hidden && !!door.querySelector('canvas'), { seed, slept, atNight, hidden: door.hidden, who: door.dataset.who });
  }

  // ---- one-on-one: the others walk out of the picture and sit down to watch (smoke.mjs 680–714): a kid and a baby.
  // (Where the faces and the tiles stand on the screen, 693, is layout: the browser's.)
  if (on('audience')) {
    const H = await makeGame({ save: twoSave(seed), seed }), { G, until } = H;
    G.save.settings.ouch = false; G.wishes.off = true;
    const [s, o] = G.actors;
    until(() => !G.rewards.active && !G.growShow && G.arrivals.length === 0 && G.actors.every((x) => !x.asleep && !x.script), 20);
    G.director.hold(1e9); G.present = null; G.here.pending = null;
    G.squabble?.cancel(); for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.actors.forEach((x) => { x.data.ouch = false; }); G.items.clear();
    // (the other one stands right beside the star, where the close-up's camera sees it: it has to walk out of the picture.
    // Left where it was, it is often out of the tight close-up anyway, and a watcher that never moved passed)
    const side = s.pos.x > 0 ? -1 : 1;
    o.stop(); o.pos.set(s.pos.x + side * (s.sepR + o.sepR + 0.5), 0, s.pos.z + 0.2); o.setState('idle'); o.idleFor = 30;
    G.select(s, true); G.hud._cat('visit');
    const sat = until(() => { G.idle = 0; return G.mode === 'visit' && o.watching === s && o.state === 'sit'; }, 60);
    const faces = G.hud.faces.querySelectorAll('.face').length, cur = G.hud.faces.querySelectorAll('.face.cur').length;
    note('…the close-up shows both faces; the one here has the ring (#52)', G.mode === 'visit' && G.visit.actor === s && faces === 2 && cur === 1, { seed, mode: G.mode, faces, cur });
    const v = o.pos.clone().setY(o.model.dims.height * o.model.scale * 0.5).project(G.camera);
    const off = Math.abs(v.x) > 1 || Math.abs(v.y) > 1, behind = o.pos.distanceTo(G.camera.position) > s.pos.distanceTo(G.camera.position) + s.sepR;
    note('in a close-up the other one walks out of the picture and sits to watch', sat && (off || behind), { seed, sat, off, behind, v: [r2(v.x), r2(v.y)], state: o.state });
    G.hud.closeTray();
    const up = [G.mode, !!o.watching, o.state]; // (read in the same step: a moment later an idle one may sit down by itself)
    note('…and gets up again when the close-up ends', up[0] === 'play' && !up[1] && up[2] !== 'sit', { seed, up });
  }

  // ---- its favourite thing (smoke.mjs 716–771): a kid (its species by the seed) and a baby; the kid grows up
  if (on('fav')) {
    const H = await makeGame({ save: twoSave(seed), seed }), { G, until, step } = H, a = G.actors[0], b = G.actors[1];
    G.save.settings.ouch = false; G.wishes.off = true;
    until(() => !G.rewards.active && !G.growShow && G.arrivals.length === 0, 20);
    const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js'), { favouriteOf } = await mod('src/dino/favourites.js');
    const F = SPECIES[a.data.sp].favourite;
    G.items.clear(); G.save.stars = 0; G._updateMeter(); G.director.holdUntil = 0;
    const every = SPECIES_IDS.every((sp) => !!favouriteOf(sp)) && new Set(SPECIES_IDS.map(favouriteOf)).size === SPECIES_IDS.length;
    note('every species has a favourite thing, and a kid is not owed it yet', every && a.stage === 1 && G.favourites.owed().length === 0 && !G.decorOwned.includes(F), { seed, sp: a.data.sp, F, owed: G.favourites.owed().map((x) => x.id) });
    const rw = G.save.rewards;
    a.data.xp = 79; G.reward(a, 'test', 1, 0);
    const grown = until(() => a.stage === 2 && !G.growShow, 90);
    const landed = grown && until(() => G.present?.prop.landed, 30);
    const P = G.present;
    note('the kid has grown up: a big present with its favourite thing in it (no stars involved)', landed && P.kind === 'gift' && P.id === F && P.prop.big === true && G.here.pending?.id === F && G.save.stars === 0 && G.save.rewards === rw,
      { seed, grown, landed, kind: P?.kind, id: P?.id, big: P?.prop.big, pending: G.here.pending, stars: G.save.stars, rewards: G.save.rewards - rw });
    G.openPresent();
    const opened = until(() => !G.rewards.active, 90);
    note('…opening it puts the thing in the park and in the toy box', opened && G.here.pending === null && G.save.unlocked.includes(F) && G.decorOwned.includes(F) && G.decor.has(F) && G.here.decor.some((d) => d.id === F) && G.favourites.owed().length === 0,
      { seed, opened, pending: G.here.pending, unlocked: G.save.unlocked.includes(F), park: G.decor.has(F) });
    until(() => G.mode === 'play', 20);
    // … and the dinosaur walks over by itself and does its act there (the others do not)
    const FV = G.favourites, tried = [], v0 = FV._visit;
    FV._visit = function (x, it, def) { const ok = v0.call(this, x, it, def); tried.push({ sp: x.data.sp, it: it.id, ok, t: r2(G.time) }); return ok; };
    if (!a.fav && FV.visits === 0) { a.favNow = true; a.cool.fav = Math.min(a.cool.fav ?? 0, 0); }
    const went = until(() => FV.visits === 1, 180);
    FV._visit = v0;
    until(() => !a.fav && a.state !== 'fav', 30);
    note('the dinosaur goes to its favourite thing by itself and uses it', went && a.cool.fav > 20 && G.decor.list.every((d) => !d.user) && FV.thing(b) === null && Number.isFinite(a.pos.x), { seed, went, tried: tried.slice(0, 4), cool: r2(a.cool.fav), state: a.state });
    { // a nest (or a gift box) right where it would stand: it stands on another side of its thing, not walks at the nest for 16 s (#126)
      for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
      a.stop(); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0; FV.go(a);
      const s1 = a.fav?.spot?.clone(), thing = a.fav?.it;
      let r = { s1: null };
      if (s1) {
        const onIt = Math.hypot(s1.x - thing.pos.x, s1.z - thing.pos.z) < 0.5; // (a thing it stands on – the mud, a log – has no other side)
        FV._end(a.fav); a.fav = null; a.stop(); a.setState('idle'); a.idleFor = 1e9;
        if (onIt) r = { s1: f2(s1), onIt: thing.id, went: true };
        else {
          const nest = { pos: s1.clone(), radius: 0.8, test: true }, v1 = FV.visits;
          G.obstacles.push(nest);
          a.favNow = true; a.cool.fav = 0;
          const g2 = FV.go(a), s2 = a.fav?.spot;
          if (!g2 && !a.fav) r = { s1: f2(s1), noSpot: true, went: true }; // (every side taken, as near the fence: it does not go now, never into the nest)
          else {
            const clear = !!s2 && Math.hypot(s2.x - s1.x, s2.z - s1.z) > 0.8 + a.radius * 0.6; // (on the ground: a spot up on its thing has a height)
            r = { s1: f2(s1), s2: s2 && f2(s2), clear, went: clear && until(() => FV.visits > v1, 60) };
          }
          G.obstacles.splice(G.obstacles.indexOf(nest), 1);
        }
      }
      a.cool.fav = 1e9;
      note('…with a nest where it would stand, it stands on another side and still uses it (#126)', !!r.s1 && r.went, { seed, ...r, state: a.state });
      until(() => !a.fav && a.state !== 'fav', 30);
    }
    // tidied away, it sometimes wishes for it: the picture of the thing, and putting it back is the wish done
    for (const it of G.decor.list.filter((d) => d.id === F)) G.decor.remove(it);
    G._decorChanged(); a.stop(); a.setState('idle'); a.idleFor = 30;
    const W = G.wishes;
    for (const w of [...W.list]) W._end(w, false, true);
    const was = G.save.open.place; G.save.open.place = false; const closed = W._place(a); G.save.open.place = was || true;
    // (its picture: the decoration's own icon. In node a picture is never drawn, so never cached: the one the wish got is
    // the one icons.decor(F) made for it, recorded)
    const pics = [], d0 = G.icons.decor;
    G.icons.decor = function (id) { const pic = d0.call(this, id); pics.push([id, pic]); return pic; };
    const st = G.save.stars, xp = a.data.xp, w = W.start(a, 'place'); if (w) w.actT = 1e9;
    G.icons.decor = d0;
    const pic = pics.find(([id]) => id === F)?.[1];
    note('tidied away, it can wish for it (and only once the place tray is open)', closed === null && !!w && w.item === F && !!pic && w.icon === pic && W._place(b) === null, { seed, closed, item: w?.item, F, pics: pics.map(([id]) => id), other: W._place(b) });
    G.usePlace('nest');
    note('…another decoration is not it', W.list.length === 1 && G.save.stars === st, { seed, wishes: W.list.length, stars: G.save.stars - st });
    G.usePlace(F);
    note('…putting it back in the park is the wish done: a star and growth', W.list.length === 0 && G.save.stars === st + 1 && a.data.xp === xp + 2 && G.decor.has(F), { seed, wishes: W.list.length, stars: G.save.stars - st, xp: a.data.xp - xp });
  }

  // ---- the binoculars (smoke.mjs 773–823): the view narrows, a finger looks around, what rests in the middle is named.
  // The big button is tapped as an element (its place on the screen is the browser's).
  if (on('look')) {
    const H = await makeGame({ save: twoSave(seed), seed }), { G, until, step, ev, clock } = H;
    G.save.settings.ouch = false; G.wishes.off = true;
    until(() => !G.rewards.active && !G.growShow && G.arrivals.length === 0, 20);
    G.director.hold(1e9); G._checkMeter = () => {};
    const L = G.lookout, root = G.hud.root;
    const up = G.openLook();
    note('binoculars come up', up && G.mode === 'look' && !!G.world.binoc && root.dataset.mode === 'look', { seed, up, mode: G.mode, hud: root.dataset.mode });
    const narrow = until(() => G.camera.fov < 20, 10);
    // (nothing counts as seen while the finger slides: else the glass may steady on a thing near the middle)
    const vis = L._visible; L._visible = () => false;
    const yaw0 = G.world.binoc.yaw; let ymax = yaw0;
    ev('pointerdown', 600, 380, 81); step(1 / 60);
    for (let k = 1; k <= 6; k++) { ev('pointermove', 600 - 220 * k / 6, 380 - 50 * k / 6, 81); clock.t += 25; step(1 / 60); ymax = Math.max(ymax, G.world.binoc.yaw); }
    for (let k = 0; k < 9; k++) { step(1 / 60); ymax = Math.max(ymax, G.world.binoc.yaw); } // (the finger rests a moment)
    note('…a finger slides the view', narrow && ymax > yaw0 + 0.02, { seed, narrow, yaw0: +yaw0.toFixed(3), max: +ymax.toFixed(3) });
    ev('pointerup', 380, 330, 81); step(1 / 60);
    L._visible = vis;
    const name = () => G.hud.root.querySelector('.banner b')?.textContent ?? G.hud.bannerName.textContent;
    const aimAt = (id, fov, s = G.sights.all().find((x) => x.id === id)) => {
      const v = s.pos.clone().sub(G.camera.position), B = G.world.binoc;
      B.yaw = Math.atan2(v.x, -v.z); B.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); B.fov = fov; L.idle = -1.5; L.aim = null; G.idle = 0; // (idle < 0: as if a finger had just steered there)
    };
    aimAt('pteranodon', 14);
    const ptero = until(() => L.said.has('pteranodon'), 20);
    note('…the Pteranodon in the sky is found and named', ptero && name() === 'Pteranodon', { seed, ptero, name: name() });
    const all = G.sights.all(), levels = [all.length, ...[1, 2, 3].map((l) => all.filter((s) => s.level === l).length)];
    note('…there are easy, medium and hard things to find', levels[0] >= 8 && levels[1] >= 3 && levels[2] >= 3 && levels[3] >= 2, { seed, levels });
    L.paid.set('nest', G.time); aimAt('nest', 9); // (paid: no star for it)
    const nest = until(() => L.said.has('nest'), 20);
    note('…the nest on the far rock is found, named and remembered', nest && ['Pteranodon nest', 'Nest van de Pteranodon'].includes(name()) && G.save.found.includes('nest'), { seed, nest, name: name(), found: [...G.save.found] });
    // what a tree hides is not found (issue #25): a make-believe dragonfly right behind a trunk, then lifted clear of it
    const W = G.world, cam = W.camBase; let p = null, n = 0;
    for (const o of W.occluders) {
      if (p || !['conifer', 'palm'].includes(o.kind) || o.z > -5) continue;
      const d = Math.hypot(o.x - cam.x, o.z - cam.z), q = cam.clone().set(o.x + ((o.x - cam.x) / d) * 1.2, 1.2, o.z + ((o.z - cam.z) / d) * 1.2);
      if (!L._visible({ id: 'probe' + n++, pos: q, r: 0.45 })) p = q;
    }
    note('…a tree can hide things', !!p, { seed, probes: n });
    // (with no hiding place both checks below fail too, rather than go missing)
    const fake = { id: 'dragonfly', pos: p ?? W.camBase.clone(), r: 0.45, level: 1 };
    G.sights.all = () => [fake]; L.said.delete('dragonfly'); L.paid.set('dragonfly', G.time);
    aimAt('dragonfly', 9);
    const t0 = G.time; until(() => G.time > t0 + 3, 4);
    note('…a dragonfly behind a tree is not found', !!p && !L.said.has('dragonfly') && G.mode === 'look', { seed, p: !!p, said: L.said.has('dragonfly'), mode: G.mode });
    fake.pos.y = 14; L.seen.clear();
    aimAt('dragonfly', 9);
    const open = !!p && until(() => L.said.has('dragonfly'), 20);
    note('…and is found once it is in the open', open, { seed, open });
    delete G.sights.all;
    // the big button puts them down
    G.idle = 0; clock.t += 300;
    tapEl(H, G.hud.lookExit);
    step(0.1);
    note('…and they are put down again (the big button)', G.mode === 'play' && !G.world.binoc, { seed, mode: G.mode, binoc: !!G.world.binoc });
  }
}

for (const [name, r] of rows) check(`${name} (${r.n} parks)`, !r.bad.length, r.bad.length ? { bad: r.bad.slice(0, 3) } : { seen: r.seen });
process.exit(process.exitCode ?? 0);
