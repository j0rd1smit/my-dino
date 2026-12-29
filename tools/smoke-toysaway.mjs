// Smoke steps for moving the big toys and putting them away like decorations (#127): a finger that moves with the seesaw,
// the sandpit, the trampoline or the drum under it carries it, and over the toy box it is put away (still in the toy
// pocket). Whoever plays with it stops kindly (riders hop off, a digger or a bouncer goes off happy), it lands off things
// that stand in the park (another toy, the fence), the move pays nothing, the night takes a carried toy out of the hand,
// a wish for a toy that was put away is answered by bringing it again, the kite and the tug rope lying unused can be tidied
// into the toy box (never while somebody plays with them), and a loose toy (the ball) is still thrown.
// Part of the full suite (tools/smoke.mjs calls runToysAway in a page of its own), and it runs alone too:
//   node tools/smoke-toysaway.mjs        (BASE=http://localhost:8244 for another server; RUNS=3 for three pages in a row)
// The park is dev/scenarios.json "seesaw": a grown-up Triceratops and Stegosaurus (a pair) and a grown-up Brachiosaurus.
// The game's own games are off at boot; the drags are synthetic pointer paths fed one frame at a time, and every wait is
// on the game's own clock, never the wall clock.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gameWait, advance, soft } from './smoke-lib.mjs';

/** ctx: { page, state, until, check }. */
export async function toysAwaySteps({ state, until, check }) {
  const wait = soft((js, ms = 60000) => until(js, ms));
  await state('(game._checkMeter = () => {}, ["seesaw", "sandpit", "trampoline", "drum"].forEach((u) => game.save.unlocked.includes(u) || game.save.unlocked.push(u)), 1)');
  await wait('!game.presentFlying', 20000);
  await state('(game.present = null, game.here.pending = null, game.obstacles = game.obstacles.filter((o) => !o.present), 1)');
  await state(`(() => {
    const G = game, T = G.together, I = G.items, V = G.actors[0].pos.constructor;
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    window.__ta = {
      // a quiet stage: no game, no wish, nothing lying about, everybody awake and standing about, nobody plays by itself
      quiet(keepToys = false) {
        G._visitDue = null; T.end('test'); T.off = true; T.K = 1; if (G.learning) G.learning.nextAt = 1e9;
        G.wishes.off = true; G.squabble?.cancel(); if (!keepToys) I.clear(); G._clearHeld?.();
        for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
        for (const a of G.actors) { if (a.removed) continue; a.data.ouch = null; a.frozen = false; a.mud = null; if (a.asleep) continue; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; a.cool.tap = 0; a.cool.tramp = 1e9; }
        I.bigT = I.sandT = I.drumT = 1e9; I.sandFriend = false; I.sandBath = false; I.kiteT = 1e9;
        G.freeStarT = 0; G.idle = 0;
        window.__pays = []; window.__st = G.save.stars;
        return 1;
      },
      by(sp) { return G.actors.find((a) => a.data.sp === sp); },
      // the others stand still at the back corners, out of the way
      only(...sp) { const B = G.world.bounds; let k = 0; for (const a of G.actors) { a.frozen = !sp.includes(a.data.sp); if (a.frozen) { a.stop(); a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } } return 1; },
      free() { for (const a of G.actors) a.frozen = false; return 1; },
      at(fx, fz) { const B = G.world.bounds; return new V(fx * B.rx, 0, fz * B.rz); },
      screen(p) { const c = p.clone().project(G.camera), x = (c.x + 1) / 2 * innerWidth, y = (1 - c.y) / 2 * innerHeight; return document.elementFromPoint(x, y) === G.canvas ? [x, y] : null; },
      // a point on the screen where the game gives the touch to this toy (Game._down's own rule: no dinosaur in front)
      reach(t) {
        const ps = [];
        if (t.type === 'seesaw') { ps.push(t.pos.clone().setY(0.35)); for (let k = -2; k <= 2; k++) { const w = new V(); t.plank.localToWorld(w.set(k / 4 * 2 * t.D.d, 0, 0)); ps.push(w); } }
        else if (t.type === 'kite' && t.phase !== 'lie') ps.push(t.k.clone());
        else { const r = t.type === 'sandpit' ? 0.55 : t.type === 'kite' || t.type === 'tugrope' ? 0.25 : t.type === 'trampoline' ? 0.35 : t.type === 'drum' ? 0.12 : 0.1, y = t.type === 'sandpit' || t.type === 'kite' || t.type === 'tugrope' ? 0.1 : t.type === 'drum' ? 0.3 : t.type === 'ball' ? t.pos.y : 0.2;
          for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) ps.push(new V(t.pos.x + i * r, y, t.pos.z + k * r)); // (a grid over it: a digger or a bouncer may cover the middle)
          ps.sort((a, b) => Math.hypot(a.x - t.pos.x, a.z - t.pos.z) - Math.hypot(b.x - t.pos.x, b.z - t.pos.z)); }
        for (const q of ps) {
          const p = this.screen(q); if (!p) continue;
          const ray = G._ray(p[0], p[1]), it = I.pick(ray); if (it?.item !== t) continue;
          if (G._pickActor(ray) && G.pickDist < it.t + (t.type === 'sandpit' ? 0.5 : 0)) continue;
          return p;
        }
        return null;
      },
      ev(type, x, y, id = 71) { G.canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: true, pointerType: 'touch' })); },
      // a finger on the toy, slid to (x, y) over a dozen frames, held there a few more; up = let go. What happened, recorded.
      async drag(t, to, up = true) {
        let from = this.reach(t);
        for (let i = 0; i < 40 && !from; i++) { await frame(); from = this.reach(t); } // (somebody walking in front of it: a moment later)
        const R = { from, carry: [], kind: null };
        if (!from) R.why = this.dump() + ' covered: ' + JSON.stringify(this.covered(t));
        if (!from) return R;
        this.ev('pointerdown', ...from);
        R.kind = [...G.pointers.values()].map((P) => P.kind).join();
        R.pays0 = window.__pays.length; R.danced0 = I.danced ?? 0; // (the touch itself is a tap on the toy, answered as always – a beat, a push: what the move does is counted from here)
        for (let i = 1; i <= 12; i++) { this.ev('pointermove', from[0] + (to[0] - from[0]) * i / 12, from[1] + (to[1] - from[1]) * i / 12); await frame(); await frame(); R.carry.push(document.getElementById('hud').dataset.carry ?? '-'); }
        for (let i = 0; i < 4; i++) await frame();
        R.last = document.getElementById('hud').dataset.carry ?? '-';
        R.held = !!t.held;
        if (up) this.ev('pointerup', ...to);
        return R;
      },
      // (for a failure line: what takes a touch on the toy's middle – an element over the canvas, or a dinosaur in front)
      covered(t) { const c = t.pos.clone().setY(0.2).project(G.camera), x = (c.x + 1) / 2 * innerWidth, y = (1 - c.y) / 2 * innerHeight, el = document.elementFromPoint(x, y);
        if (el !== G.canvas) return { el: el ? (el.id || el.className || el.tagName) : null }; const ray = G._ray(x, y), a = G._pickActor(ray); return { pick: I.pick(ray)?.kind ?? null, actor: a ? a.data.sp : null }; },
      box() { return [innerWidth / 2, innerHeight - Math.min(40, G.hud.bottomInset * 0.4)]; }, // (over the toy box: in the strip the buttons leave)
      f(v) { return [+v.x.toFixed(2), +v.z.toFixed(2)]; },
      dump() { return JSON.stringify({ mode: G.mode, night: G.night, carry: document.getElementById('hud').dataset.carry ?? '-', pointers: [...G.pointers.values()].map((P) => P.kind),
        toys: I.toysOut().map((t) => [t.type, this.f(t.pos), t.landed, !!t.held]), putAways: I.putAways ?? 0, moved: I.moved ?? 0,
        actors: G.actors.map((a) => [a.data.sp, a.state, !!a.script, !!a.perch, a.toy?.type ?? null, a.frozen, this.f(a.pos)]), pays: window.__pays }); },
    };
    const rw = G.reward.bind(G); G.reward = (a, kind, xp, stars, ...r) => { window.__pays.push([a.data.sp, kind, stars]); return rw(a, kind, xp, stars, ...r); };
    const e0 = G.wishes._end.bind(G.wishes); window.__ends = []; G.wishes._end = (w, by, silent) => { window.__ends.push([w.kind, w.item, !!by]); return e0(w, by, silent); };
    return 1;
  })()`);
  const dump = () => state('__ta.dump()');

  // 1. the seesaw, ridden by the pair: dragged across the park it is carried (the toy box shows), the riders hop off and are
  // free, it lands at the new spot, and the move pays nothing (the touch that starts it is a tap, answered and paid as a tap)
  await state('(__ta.quiet(), __ta.only("triceratops", "stegosaurus"), game.useItem("seesaw", null, null, true), 1)');
  const riding = await wait('(() => { const s = game.items.seesaws[0]; return s && s.ride.every((r) => r && !r.on); })()', 60000);
  // (their first ride pays the bringing: wait for it, or it lands in the middle of the move and counts as paid by it)
  await wait('(game.together.game?.rides ?? 0) >= 1 || (game.together.game?.log ?? []).includes("paid")', 30000);
  await state('(window.__pays = [], window.__t0 = game.time, 1)');
  const to1 = await state('(() => { const s = game.items.seesaws[0], p = __ta.at(s.pos.x > 0 ? -0.35 : 0.35, 0.25); return __ta.screen(p) ?? __ta.screen(__ta.at(0, 0.3)); })()');
  const d1 = riding ? await state(`(async () => { const s = game.items.seesaws[0]; window.__p0 = s.pos.clone(); return __ta.drag(s, ${JSON.stringify(to1)}); })()`) : {};
  const off = await wait('(() => { const s = game.items.seesaws[0]; return s && s.landed && game.time - window.__t0 > 2 && ["triceratops", "stegosaurus"].every((x) => { const a = __ta.by(x); return !a.perch && a.state !== "game" && !a.script; }); })()', 20000);
  const r1 = await state(`(() => { const s = game.items.seesaws[0]; return { moved: s ? +s.pos.distanceTo(window.__p0).toFixed(2) : null, landed: s?.landed, riders: s?.ride.map((r) => !!r), pays: window.__pays.slice(${d1.pays0 ?? 0}) }; })()`);
  check('a big toy is carried like a decoration (#127): the ridden seesaw is picked up by a drag, the toy box shows',
    riding && d1.kind === 'toy' && d1.carry?.includes('1') && d1.held, JSON.stringify(d1) + (riding ? '' : await dump()));
  check('…its riders hop off and are free, it lands where the finger let go, and moving it pays nothing',
    off && r1.moved > 1.2 && r1.landed && !r1.riders.some(Boolean) && r1.pays.length === 0, JSON.stringify(r1) + (off ? '' : await dump()));

  // 2. …and dragged onto the toy box it is put away: gone from the park, still in the toy pocket; a wish for it then is
  // answered by taking it out again (never a wish that cannot be answered)
  await wait('(() => { const s = game.items.seesaws[0]; return s && s.landed && !s.held; })()', 10000);
  const d2 = await state('(async () => __ta.drag(game.items.seesaws[0], __ta.box()))()');
  const gone = await wait('!game.items.isOut("seesaw") && !document.getElementById("hud").dataset.carry', 10000);
  const r2 = await state('({ putAways: game.items.putAways ?? 0, owned: game.toysOwned.includes("seesaw"), cap: game.items.homed })');
  check('…dragged onto the toy box it is put away: gone from the park, its picture still in the toy pocket',
    d2.last === 'over' && gone && r2.putAways === 1 && r2.owned, JSON.stringify({ d2, r2 }) + (gone ? '' : await dump()));
  await state('(__ta.quiet(), __ta.only("triceratops", "stegosaurus"), game.wishes.off = false, window.__ends = [], game.wishes.start(__ta.by("triceratops"), "play", "seesaw"), 1)');
  const wished = await state('game.wishes.of(__ta.by("triceratops"))?.item === "seesaw"');
  await state('game.useItem("seesaw")');
  const paid = await wait('window.__ends.some((e) => e[0] === "play" && e[1] === "seesaw" && e[2])', 30000);
  check('…a wish for the seesaw after it was put away is answered by taking it out again', wished && paid, JSON.stringify(await state('window.__ends')) + (paid ? '' : await dump()));

  // 3. the sandpit, somebody digging in it: carried off, the digger stops (happy, free), the sandpit lands at the new spot
  await state('(__ta.quiet(), game.wishes.off = true, __ta.only("triceratops"), window.__sp = game.items.spawnSand(__ta.at(-0.3, 0.1)), 1)');
  await wait('window.__sp.landed', 20000);
  await state('(game.items.tapSand(window.__sp), 1)');
  const digging = await wait('__ta.by("triceratops").state === "dig"', 30000);
  await state('(window.__pays = [], window.__t0 = game.time, window.__p0 = window.__sp.pos.clone(), 1)');
  const to3 = await state('__ta.screen(__ta.at(0.35, 0.2))');
  const d3 = digging ? await state(`(async () => __ta.drag(window.__sp, ${JSON.stringify(to3)}))()`) : {};
  const done3 = await wait('window.__sp.landed && game.time - window.__t0 > 2', 20000);
  const r3 = await state('(() => { const a = __ta.by("triceratops"), s = window.__sp; return { st: a.state, toy: a.toy?.type ?? null, diggers: s.diggers.length, moved: +s.pos.distanceTo(window.__p0).toFixed(2), finds: s.finds.length, gone: s.gone }; })()');
  check('the sandpit with somebody digging in it is carried off: the digger stops and is free, the sandpit lands at the new spot',
    digging && d3.held && done3 && !['dig', 'tosand'].includes(r3.st) && !r3.toy && r3.diggers === 0 && r3.moved > 1.2 && !r3.gone, JSON.stringify({ d3, r3 }) + (done3 ? '' : await dump()));

  // 4. the trampoline, somebody bouncing on it: carried onto the sandpit, the bouncer gets off, and the two never stay on top of
  // each other (the sandpit hops aside)
  await state('(__ta.quiet(true), __ta.only("stegosaurus"), window.__tr = game.items.spawnTrampoline(__ta.at(-0.35, -0.2)), 1)');
  await wait('window.__tr.landed', 20000);
  await state('(__ta.by("stegosaurus")._goBounce(window.__tr), 1)');
  const bouncing = await wait('__ta.by("stegosaurus").state === "bounce"', 30000);
  await state('(window.__t0 = game.time, 1)');
  const to4 = await state('__ta.screen(window.__sp.pos.clone().setY(0.1))');
  const d4 = bouncing ? await state(`(async () => __ta.drag(window.__tr, ${JSON.stringify(to4)}))()`) : {};
  const apart = await wait('(() => { const t = window.__tr, s = window.__sp; return t.landed && s.landed && game.time - window.__t0 > 3 && !s._under(); })()', 30000);
  const r4 = await state('(() => { const a = __ta.by("stegosaurus"), t = window.__tr, s = window.__sp; return { st: a.state, toy: a.toy?.type ?? null, user: !!t.user, hop: a.hopY, d: +Math.hypot(t.pos.x - s.pos.x, t.pos.z - s.pos.z).toFixed(2) }; })()');
  check('the trampoline with somebody bouncing on it is carried onto the sandpit: the bouncer gets off and is free, and the two end apart',
    bouncing && d4.held && apart && !['bounce', 'tobounce', 'hopoff'].includes(r4.st) && !r4.toy && !r4.user, JSON.stringify({ d4, r4 }) + (apart ? '' : await dump()));

  // 5. the drum: let go over a dinosaur it lands, and the dinosaur steps out of it; let go beyond the fence it lands inside the
  // park; put down it gives a soft boom: nobody dances and nothing is paid (the touch that picks it up is a beat, as any tap)
  await state('(__ta.quiet(), __ta.only("triceratops"), window.__dr = game.items.spawnDrum(__ta.at(0.3, -0.1)), 1)'); // (the others at the back corners: nobody big stands in front of it)
  await wait('window.__dr.landed && window.__dr.beatT <= 0', 20000);
  await state('(__ta.quiet(true), window.__pays = [], window.__t0 = game.time, 1)');
  const to5 = await state('(() => { const a = __ta.by("triceratops"); a.pos.copy(__ta.at(-0.2, 0.2)); return __ta.screen(a.pos.clone().setY(0.05)); })()');
  const d5 = await state(`(async () => __ta.drag(window.__dr, ${JSON.stringify(to5)}))()`);
  const stepped = await wait('(() => { const d = window.__dr, a = __ta.by("triceratops"); return d.landed && game.time - window.__t0 > 3 && a.distTo(d.pos) >= d.radius + a.radius * 0.6 - 0.05; })()', 30000);
  const r5 = await state(`(() => { const d = window.__dr, a = __ta.by("triceratops"); return { d: +a.distTo(d.pos).toFixed(2), need: +(d.radius + a.radius * 0.6).toFixed(2), danced: (game.items.danced ?? 0) - ${d5.danced0}, pays: window.__pays.length - ${d5.pays0} }; })()`);
  check('the drum let go over a dinosaur: it lands, the dinosaur steps out of it, nobody dances and nothing is paid', d5.held && stepped && r5.danced === 0 && r5.pays === 0, JSON.stringify({ d5, r5 }) + (stepped ? '' : await dump()));
  await state('(__ta.only(), 1)'); // (everybody to the back corners: the triceratops, walking off after it stepped out, once stood in front of the drum again and the finger found no clear spot on it, full suite 29 Dec)
  const to5b = await state('[6, innerHeight * 0.45]'); // (the far left edge of the screen: beyond the fence)
  const d5b = await state(`(async () => __ta.drag(window.__dr, ${JSON.stringify(to5b)}))()`);
  const inside = await wait('(() => { const d = window.__dr, q = d.pos.clone(); return d.landed && game.world.clamp(q, 0.4).distanceTo(d.pos) < 0.01; })()', 20000);
  check('…let go beyond the fence it lands inside the park', d5b.held && inside, JSON.stringify(d5b) + (inside ? '' : await dump()));

  // 6. the night falls while the drum is in his hand: it goes with the other toys, the toy box goes, nothing is stuck
  // (taken out again in the middle: by the fence it may stand under the buttons; the others to the back corners first: a grown
  // Brachiosaurus standing behind the middle holds its head out over the drum, and a touch there is its own – full run 22 Dec 2026)
  await state('(__ta.only("triceratops"), window.__dr = game.items.spawnDrum(__ta.at(0, -0.1)), 1)');
  await wait('window.__dr.landed && window.__dr.beatT <= 0', 20000);
  const d6 = await state(`(async () => __ta.drag(window.__dr, __ta.screen(__ta.at(0, 0.2)), false))()`);
  await state('(game.setNight(true), 1)');
  const night = await wait('window.__dr.gone && !document.getElementById("hud").dataset.carry', 10000);
  await state('(__ta.ev("pointerup", innerWidth / 2, innerHeight / 2), 1)');
  check('the night falls while a toy is carried: it goes with the other toys and the toy box goes', d6.held && night && await state('game.pointers.size === 0'), JSON.stringify(d6) + (night ? '' : await dump()));
  await state('(game.setNight(false), 1)');
  await wait('!game.night', 10000);
  await state('__ta.free()');

  // 7. the kite and the tug rope lying unused (owner on #127: "you should be able to remove them to clean up"): a drag takes
  // it to the toy box and it is put away; whoever his touch sent for it turns back; let go elsewhere, it just lies there
  await state('(__ta.quiet(), __ta.only(), window.__k = game.items.spawnKite(__ta.at(-0.2, 0.15)), 1)'); // (nobody free: nobody runs with it as it lands)
  await wait('window.__k.phase === "lie"', 20000);
  await state('(window.__k.wantRun = false, __ta.only("triceratops"), 1)');
  await wait('!game.items.playing(window.__k)', 10000);
  const d7 = await state('(async () => __ta.drag(window.__k, __ta.box()))()');
  const kGone = await wait('window.__k.gone && !document.getElementById("hud").dataset.carry', 10000);
  const r7 = await state('(() => { const a = __ta.by("triceratops"); return { st: a.state, toy: a.toy?.type ?? null, putAways: game.items.putAways, kites: game.items.kites.length }; })()');
  check('the kite lying in the park is tidied away to the toy box like a decoration; the one his touch sent for it turns back',
    d7.kind === 'toy' && d7.last === 'over' && kGone && r7.st !== 'tokite' && !r7.toy && r7.putAways === 2, JSON.stringify({ d7, r7 }) + (kGone ? '' : await dump()));
  await state('(__ta.quiet(), __ta.only(), window.__r = game.items.spawnRope(__ta.at(0.25, 0.1)), 1)');
  await wait('window.__r.phase === "lie" && !game.items.playing(window.__r)', 20000); // (it may wait 3 s for a pair to come free first: in play)
  await state('(window.__r.wantPlay = false, window.__p0 = window.__r.pos.clone(), 1)');
  const d8 = await state('(async () => __ta.drag(window.__r, __ta.screen(__ta.at(-0.25, 0.25))))()');
  const lies = await wait('window.__r.phase === "lie" && !window.__r.held', 10000);
  const moved8 = await state('+window.__r.pos.distanceTo(window.__p0).toFixed(2)');
  const d8b = lies ? await state('(async () => __ta.drag(window.__r, __ta.box()))()') : {};
  const rGone = await wait('window.__r.gone && !document.getElementById("hud").dataset.carry', 10000);
  check('…the tug rope too: let go elsewhere it just lies down there, over the toy box it is put away',
    d8.held && lies && moved8 > 1 && d8b.last === 'over' && rGone, JSON.stringify({ d8, moved8, d8b }) + (rGone ? '' : await dump()));
  // …but not while somebody plays with it: a drag on the kite in the air is only a tap (a roll), and it flies on
  await state('(__ta.quiet(), __ta.only(), window.__k = game.items.spawnKite(__ta.at(0, 0.1)), 1)');
  await wait('window.__k.phase === "lie"', 20000);
  await state('(__ta.only("stegosaurus"), game.items._kiteRun(window.__k), 1)');
  const flying = await wait('window.__k.phase === "fly" && game.time - (window.__kt ??= game.time) > 0', 30000);
  const d9 = flying ? await state('(async () => __ta.drag(window.__k, __ta.box()))()') : {};
  const r9 = await state('({ gone: window.__k.gone, held: !!window.__k.held, phase: window.__k.phase })');
  check('…but not while somebody plays with it: a drag on the flying kite carries nothing, and it flies on',
    flying && !!d9.from && !d9.held && !d9.carry.includes('1') && !d9.carry.includes('over') && !r9.gone, JSON.stringify({ d9, r9 }) + (flying ? '' : await dump()));

  // 8. a loose toy that is thrown is not carried: a drag on the ball still throws it
  await state('(__ta.quiet(), __ta.only(), window.__b = game.items.spawnBall(__ta.at(0, 0.3)), 1)'); // (everybody stands at the back: nobody dribbles it away first)
  await wait('window.__b.pos.y < window.__b.radius + 0.05 && window.__b.vel.length() < 0.2', 20000);
  const d10 = await state(`(async () => { const b = window.__b, p = __ta.reach(b); if (!p) return { reach: null, dump: __ta.dump() }; __ta.ev('pointerdown', ...p, 72); const R = { kind: [...game.pointers.values()].map((P) => P.kind).join() };
    for (let i = 1; i <= 6; i++) { __ta.ev('pointermove', p[0], p[1] - i * 25, 72); await new Promise((ok) => requestAnimationFrame(() => ok())); } R.carry = document.getElementById('hud').dataset.carry ?? '-'; __ta.ev('pointerup', p[0], p[1] - 150, 72); R.thrown = !!b.thrown; return R; })()`);
  check('…a loose toy is not: a drag on the ball still throws it', d10 && d10.kind === 'ball' && d10.carry === '-' && d10.thrown, JSON.stringify(d10));
}

/** The full suite's call: a page of its own on the seesaw park (tools/smoke.mjs). */
export async function runToysAway({ browser, base, check, errors }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  // (as in the full suite: no games of their own, no shower of its own: calm=weather,games in the address, src/engine/testflags.js)
  let last = '';
  page.on('pageerror', (e) => errors.push(`${e.message} (toysaway, after "${last}"; ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 60000) => gameWait(page, js, ms, 100);
  await page.goto(base + '/?try=seesaw&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1', { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3', 30000);
  await state('(game.save.settings.ouch = false, game.save.playT = -1e9, 1)');
  await until('game.mode === "play" && game.actors.every((a) => !a.frozen)', 30000);
  await toysAwaySteps({ page, state, until, check: (name, ok, extra) => { last = name; check(name, ok, extra); } });
  await ctx.close();
}

// ------------------------------------------------------------------ alone: node tools/smoke-toysaway.mjs
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const req = createRequire(import.meta.url);
  let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node-tools/')('playwright'); }
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  const errors = [];
  let failed = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${ok ? '' : extra}`); if (!ok) failed++; };
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  for (let run = 1; run <= (+process.env.RUNS || 1); run++) {
    const T0 = Date.now();
    await runToysAway({ browser, base, check, errors });
    check('no page errors', errors.length === 0, errors.join('\n'));
    errors.length = 0;
    console.log(`toysaway run ${run}: ${((Date.now() - T0) / 1000).toFixed(0)} s, ${failed} failed so far`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
