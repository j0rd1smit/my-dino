// Shared kit for the toy and touch node tests (tools/sim/toysaway.test.mjs, toys2.test.mjs, touch-*.test.mjs): the same
// helpers the browser modules (tools/smoke-toysaway.mjs, smoke-toys2.mjs, smoke-touch.mjs) built in the page, here on the
// harness (tools/sim/harness.mjs). A drag is fed one step at a time, every wait is game time. What node cannot see stays
// in the browser: whether a button lies over a point (elementFromPoint), where the toy box or a pocket picture is drawn.
//   const H = await makeGame({ scenario: 'seesaw', seed }), K = toyKit(H);
//   K.quiet(); K.only('triceratops'); const d = K.drag(toy, K.box());

/** The kit for one game made by makeGame. */
export function toyKit(H) {
  const { G, step, ev, xy, until } = H;
  const I = G.items, T = G.together, V = G.actors[0].pos.constructor;
  const W = () => window.innerWidth, Hh = () => window.innerHeight;
  const K = {
    pays: [], ends: [], dry: false, stars0: G.save.stars, done0: G.wishes.done,
    /**
     * A quiet stage: no game, no wish, nothing lying about (unless keepToys), everybody awake and standing about, nobody
     * plays by itself. (The browser modules' own quiet(); the harness's quiet() also freezes everybody else.)
     */
    quiet(keepToys = false) {
      G._visitDue = null; T.end('test'); T.off = true; T.K = 1; if (G.learning) G.learning.nextAt = 1e9;
      G._checkMeter = () => {}; G.save.settings.ouch = false; G.director.hold?.(1e9);
      G.wishes.off = true; G.squabble?.cancel(); if (!keepToys) I.clear(); G._clearHeld?.();
      for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
      for (const a of G.actors) {
        if (a.removed) continue; a.data.ouch = null; a.frozen = false; a.mud = null; if (a.asleep) continue;
        a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30;
        a.cool.fav = 1e9; a.cool.play = 0; a.cool.tap = 0; a.cool.tramp = 1e9;
      }
      I.bigT = I.sandT = I.drumT = 1e9; I.sandFriend = false; I.sandBath = false; I.kiteT = 1e9;
      G.freeStarT = 0; G.idle = 0;
      K.pays.length = 0; K.stars0 = G.save.stars; K.done0 = G.wishes.done;
      return K;
    },
    by(sp) { return G.actors.find((a) => a.data.sp === sp); },
    /** Only these move; the others stand still at the back corners, out of the way. */
    only(...sp) { const B = G.world.bounds; let k = 0; for (const a of G.actors) { a.frozen = !sp.includes(a.data.sp); if (a.frozen) { a.stop(); a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } } return K; },
    free() { for (const a of G.actors) a.frozen = false; return K; },
    /** A point of the park by its share of the bounds. */
    at(fx, fz) { const B = G.world.bounds; return new V(fx * B.rx, 0, fz * B.rz); },
    /** A spot on the lawn as far as can be from everybody, inside the park, and nobody between it and him. */
    open() {
      const B = G.world.bounds; let best = null, bd = -1;
      for (let i = 0; i < 60; i++) {
        const p = G.world.clamp(new V((Math.random() - 0.5) * B.rx * 1.2, 0, (Math.random() - 0.4) * B.rz), 1.2);
        const d = Math.min(...G.actors.map((a) => a.distTo(p) - a.radius - (a.pos.z > p.z && Math.abs(a.pos.x - p.x) < 2 ? 3 : 0)));
        if (d > bd) { bd = d; best = p; }
      }
      return best;
    },
    /** Where a finger lands on this point (null: off the screen). Node has no layout: a button over it is the browser's. */
    screen(p) { const [x, y] = xy(p); return x >= 0 && x <= W() && y >= 0 && y <= Hh() ? [x, y] : null; },
    /** A point on the screen where the game gives the touch to this toy (Game._down's own rule: no dinosaur in front). */
    reach(t, flat = null) {
      const ps = [];
      if (t.type === 'seesaw') { ps.push(t.pos.clone().setY(0.35)); for (let k = -2; k <= 2; k++) { const w = new V(); t.plank.localToWorld(w.set(k / 4 * 2 * t.D.d, 0, 0)); ps.push(w); } }
      else if (t.type === 'kite' && t.phase !== 'lie') ps.push(t.k.clone());
      else {
        const r = t.type === 'sandpit' ? 0.55 : t.type === 'kite' || t.type === 'tugrope' ? 0.25 : t.type === 'trampoline' ? 0.35 : t.type === 'drum' ? 0.12 : t.type === 'bigball' ? 0.15 : 0.1;
        const y = t.type === 'sandpit' || t.type === 'kite' || t.type === 'tugrope' ? 0.1 : t.type === 'drum' ? 0.3 : t.type === 'ball' || t.type === 'bigball' ? t.pos.y : 0.2;
        for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) ps.push(new V(t.pos.x + i * r, y, t.pos.z + k * r)); // (a grid over it: a digger or a bouncer may cover the middle)
        ps.sort((a, b) => Math.hypot(a.x - t.pos.x, a.z - t.pos.z) - Math.hypot(b.x - t.pos.x, b.z - t.pos.z));
      }
      const fl = flat ?? (t.type === 'sandpit' ? 0.5 : 0);
      for (const q of ps) {
        const p = K.screen(q); if (!p) continue;
        const ray = G._ray(p[0], p[1]), it = I.pick(ray); if (it?.item !== t) continue;
        if (G._pickActor(ray) && G.pickDist < it.t + fl) continue;
        return p;
      }
      return null;
    },
    /** Where a finger reaches this dinosaur now (the game's own picking says it is this one), or null. */
    reachActor(a) {
      const pts = [a.centre(a.pos.clone()), ...a.model.hitSpheres().map((s) => new V(s.x, s.y, s.z))];
      for (const q of pts) {
        const p = K.screen(q); if (!p) continue;
        for (const [dx, dy] of [[0, 0], [0, -14], [12, 0], [-12, 0], [0, 12]]) if (G._pickActor(G._ray(p[0] + dx, p[1] + dy)) === a) return [p[0] + dx, p[1] + dy];
      }
      return null;
    },
    carry() { return G.hud.root.dataset.carry ?? '-'; },
    /** Over the toy box: in the strip the buttons leave (the game's rule: below innerHeight − bottomInset). */
    box() { return [W() / 2, Hh() - Math.min(40, G.hud.bottomInset * 0.4)]; },
    tap(p, id = 91) { ev('pointerdown', p[0], p[1], id); ev('pointerup', p[0], p[1], id); return true; },
    /**
     * A finger on the toy, slid to `to` over a dozen moves (a few game frames each), held there a few more; up = let go.
     * What happened, recorded: where it went down, what the game made of the finger, the toy box's state on every move
     * (and what onDown() said just after the finger went down).
     */
    drag(t, to, up = true, id = 71, onDown = null) {
      let from = K.reach(t);
      for (let i = 0; i < 300 && !from; i++) { step(1 / 60); from = K.reach(t); } // (somebody in front of it: a moment later; the browser's 40 frames were about 5 game seconds)
      const R = { from, carry: [], kind: null };
      if (!from) { R.why = K.dump(); return R; }
      ev('pointerdown', ...from, id);
      R.kind = [...G.pointers.values()].map((P) => P.kind).join();
      R.pays0 = K.pays.length; R.danced0 = I.danced ?? 0; // (the touch itself is a tap on the toy, answered as always: what the move does is counted from here)
      if (onDown) R.down = onDown();
      for (let i = 1; i <= 12; i++) { ev('pointermove', from[0] + (to[0] - from[0]) * i / 12, from[1] + (to[1] - from[1]) * i / 12, id); step(2 / 60); R.carry.push(K.carry()); }
      step(4 / 60);
      R.last = K.carry(); R.held = !!t.held;
      if (up) ev('pointerup', ...to, id);
      return R;
    },
    /** Step until f() holds, at most `sec` game seconds. */
    wait: (f, sec) => until(f, sec),
    f(v) { return [+v.x.toFixed(2), +v.z.toFixed(2)]; },
    dump() {
      return JSON.stringify({ mode: G.mode, night: G.night, carry: K.carry(), pointers: [...G.pointers.values()].map((P) => P.kind),
        toys: I.toysOut().map((t) => [t.type, K.f(t.pos), t.landed, !!t.held]), putAways: I.putAways ?? 0, moved: I.moved ?? 0,
        actors: G.actors.map((a) => [a.data.sp, a.state, !!a.script, !!a.perch, a.toy?.type ?? null, a.frozen, K.f(a.pos)]), pays: K.pays });
    },
  };
  // every pay through the game's reward path, recorded (dry: recorded only, nobody grows)
  const rw = G.reward.bind(G);
  G.reward = (a, kind, xp, stars, ...r) => { K.pays.push([a.data.sp, kind, stars]); return K.dry ? undefined : rw(a, kind, xp, stars, ...r); };
  const e0 = G.wishes._end.bind(G.wishes);
  G.wishes._end = (w, by, silent) => { K.ends.push([w.kind, w.item, !!by]); return e0(w, by, silent); };
  return K;
}

/** A game opened on a scenario with these toys in the toy box, the gift box gone, at rest for a test. */
export async function toyGame(makeGame, { scenario, seed = 1, toys = [], params } = {}) {
  const H = await makeGame({ scenario, seed, ...(params ? { params } : {}) });
  const { G } = H;
  G._checkMeter = () => {}; G.save.settings.ouch = false; G.save.playT = -1e9;
  for (const u of toys) if (!G.save.unlocked.includes(u)) G.save.unlocked.push(u);
  H.settle(); G.obstacles = G.obstacles.filter((o) => !o.present);
  return { ...H, K: toyKit(H) };
}
