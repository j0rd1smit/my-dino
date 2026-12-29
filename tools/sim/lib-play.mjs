// Shared kit for the node tests of the games they play together with a toy (tools/sim/tug.test.mjs, seesaw.test.mjs;
// ported from the browser's tools/smoke-tug.mjs and smoke-seesaw.mjs, #184 step 4). On a game from tools/sim/harness.mjs:
// the page's own test flags (calm=weather,games, and game.every), the quiet stage those browser steps used, every pay and
// every game started recorded, the park's dinosaurs by name, a tap where the game's own picking puts it, and waits that
// print WAIT-TIMEOUT (which fails the run, tools/sim/run.mjs) when what must come never does.
//   const K = await playKit(await makeGame({ scenario: 'play-together', seed }), seed, ['tugrope']);
const SRC = new URL('../../src/', import.meta.url);

/** The seeds a test file plays (SEEDS=10 for the nightly's ten; default `n`). */
export const seeds = (n = 3) => Array.from({ length: Math.max(1, Number(process.env.SEEDS) || n) }, (_, i) => i + 1);

/** unlock: the toys the test brings (in his pocket, as the browser steps put them there). */
export async function playKit(H, seed = null, unlock = []) {
  const { G, until, ev, xy } = H, T = G.together, I = G.items;
  const V = G.actors[0].pos.constructor;
  // (what main.js does to the page right after the Game is built: ?calm=weather,games, and with ?fixed=1 game.every. The
  // module reads the address when it first loads, so it is imported here, after the harness set the page up)
  const { applyTestFlags } = await import(new URL('engine/testflags.js', SRC).href);
  applyTestFlags(G);
  // (what the browser steps did on opening the park: no meter, no ouch, the first-session hand long done, no gift lying there)
  G._checkMeter = () => {};
  G.save.settings.ouch = false; G.save.playT = -1e9;
  for (const t of unlock) if (!G.save.unlocked.includes(t)) G.save.unlocked.push(t);
  until(() => !G.presentFlying, 20);
  G.present = null; if (G.here) G.here.pending = null; G.obstacles = G.obstacles.filter((o) => !o.present);
  if (G.learning) G.learning.nextAt = 1e9;
  until(() => !G.learning?.show, 30);

  const K = { G, H, T, I, V, seed, pays: [], games: [], stars0: 0, xp0: [] };
  // every pay through the game's reward path, recorded
  const rw = G.reward.bind(G);
  G.reward = (a, kind, xp, stars, ...r) => { K.pays.push([a.data.sp, kind, stars]); return rw(a, kind, xp, stars, ...r); };
  // every game started, kept (it is gone from Together once it ends)
  const st0 = T.start.bind(T);
  T.start = (...r) => { const g = st0(...r); if (g) K.games.push(g); return g; };
  K.last = (kind) => [...K.games].reverse().find((g) => g.kind === kind) ?? null;

  /**
   * A quiet stage: no game, no wish, nothing lying about (unless keepToys), nothing in his hand, everybody awake standing
   * about, nobody plays or digs by itself; the pays, the stars and the growing counted from here.
   */
  K.quiet = ({ keepToys = false } = {}) => {
    G._visitDue = null; T.end('test'); T.off = true; T.K = 1; if (G.learning) G.learning.nextAt = 1e9;
    G.wishes.off = true; G.squabble?.cancel(); if (!keepToys) I.clear(); G._clearHeld?.();
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    for (const a of G.actors) {
      if (a.removed) continue;
      a.data.ouch = null; a.frozen = false; a.mud = null;
      if (a.asleep) continue;
      a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0;
      a.setState('idle'); a.idleFor = 30; a.cool.fav = 1e9; a.cool.play = 0; a.cool.tap = 0;
    }
    I.bigT = I.sandT = 1e9; I.sandFriend = false; I.sandBath = false;
    G.freeStarT = 0; G.idle = 0;
    K.count();
  };
  /** Count the pays, the stars and the growing from now. */
  K.count = () => { K.pays.length = 0; K.stars0 = G.save.stars; K.xp0 = G.actors.map((a) => a.data.xp); };
  K.stars = () => G.save.stars - K.stars0;
  K.xp = () => G.actors.reduce((s, a, k) => s + a.data.xp - (K.xp0[k] ?? a.data.xp), 0);
  K.paid = (kind) => K.pays.filter((p) => p[1] === kind).length;

  K.by = (sp) => G.actors.find((a) => a.data.sp === sp);
  K.free = (...sp) => sp.every((s) => T.free(K.by(s)));
  /** The others stand still at the back, out of the way (frozen: not free, nobody to play with). */
  K.only = (...sp) => {
    const B = G.world.bounds; let k = 0;
    for (const a of G.actors) { a.frozen = !sp.includes(a.data.sp); if (a.frozen) { a.stop(); a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } }
  };

  /**
   * Step until f() holds, at most `sec` game seconds. A wait for what must come (`what` given) prints WAIT-TIMEOUT when it
   * runs out, as the browser's waits do: the run fails even if no check reads the answer. Returns whether it holds.
   */
  K.wait = (f, sec, what = null) => {
    const ok = until(f, sec);
    if (!ok && what) console.log(`WAIT-TIMEOUT ${what} (seed ${seed ?? '?'}, ${sec} game s)`);
    return ok;
  };

  /** A tap at screen point p (down and up in the same moment), on the park, as a finger would. */
  K.tap = (p, id = 81) => { ev('pointerdown', p[0], p[1], id); ev('pointerup', p[0], p[1], id); return true; };
  /**
   * A screen point where the game's own picking gives a touch to dinosaur `a`, with no toy in the way (centre first, then
   * its hit spheres, each with a few nudges). null: none. (The browser's version also asked `elementFromPoint` that no
   * button covers it: layout, which node has none of.)
   */
  K.reach = (a, nudges = [[0, 0], [0, -14], [12, 0], [-12, 0], [0, 12]], noItem = true) => {
    const pts = [a.centre(new V()), ...a.model.hitSpheres().map((s) => new V(s.x, s.y, s.z))];
    for (const q of pts) {
      const [x0, y0] = xy(q);
      for (const [dx, dy] of nudges) { const ray = G._ray(x0 + dx, y0 + dy); if ((!noItem || !I.pick(ray)) && G._pickActor(ray) === a) return [x0 + dx, y0 + dy]; }
    }
    return null;
  };
  return K;
}
