// Put down by hand (#237, the owner, 1 January 2027: "if I drag and drop food from the menu it first shows it under my
// cursor but when I release it drops from the sky … for drag and drop I expect it to appear under my released cursor").
// A picture dragged out of a menu and let go over the park is the HUD's `game.useItem(id, x, y)` (ui/hud.js _endDrag:
// called here at the finger's point). Food and every toy that drops in start a hand's height over the spot under the
// finger (Items.byHand, HAND_Y) and are down at once; a tap in the menu (no point) still drops them in from high up. Food
// given to a dinosaur (let go on it, or from his hand) is in front of it at once too. The stick and the frisbee are
// thrown (fetch) and bubbles float up: not in here.
import { makeGame, hushConsole } from './harness.mjs';
import { toyGame } from './lib-toys.mjs';
import { check } from './t.mjs';
hushConsole();
const { HAND_Y, FOOD_IDS } = await import('../../src/world/items.js');

const TOYS = ['ball', 'trampoline', 'drum', 'kite', 'tugrope', 'bigball', 'sandpit', 'seesaw', 'sprinkler', 'hulahoop', 'bowling', 'ballpit'];
const LIST = { ball: 'balls', trampoline: 'tramps', drum: 'drums', kite: 'kites', tugrope: 'ropes', bigball: 'bigballs', sandpit: 'sandpits', seesaw: 'seesaws', sprinkler: 'sprinklers', hulahoop: 'hoops', bowling: 'pinsets', ballpit: 'pits' };
const SEEDS = +process.env.SEEDS || 3;
const rows = [];

for (let seed = 1; seed <= SEEDS; seed++) {
  const { G, step, xy, K } = await toyGame(makeGame, { scenario: 'play-together', seed, toys: TOYS });
  const I = G.items, B = G.world.bounds, V = G.actors[0].pos.constructor;
  const thing = (id) => (FOOD_IDS.includes(id) ? I.foods[I.foods.length - 1] : I[LIST[id]][0]);
  // how high it is, and is it down (on the grass, or in its first bounce there)
  const height = (o) => (o.k ? o.k.y : o.type === 'ball' || o.type === 'bigball' ? o.pos.y - o.radius : o.y);
  const down = (o) => (o.k ? o.phase !== 'drop' : o.type === 'ball' || o.type === 'bigball' ? o.pos.y <= o.radius + 0.08 : ['sandpit', 'seesaw', 'hulahoop', 'tugrope'].includes(o.type) ? o.phase !== 'drop' : o.landed);
  /** A spot on the open grass in front, away from everybody (food let go there is for nobody): its screen point. */
  const open = (id) => {
    for (const [fx, fz] of [[0, 0.45], [-0.35, 0.4], [0.35, 0.4], [0, 0.2], [-0.4, 0.15], [0.4, 0.15]]) {
      const p = new V(B.rx * fx, 0, B.rz * fz);
      if (G.actors.some((a) => a.pos.distanceTo(p) < 3)) continue;
      const [x, y] = xy(p), g = G._ground(G._ray(x, y));
      if (g && !G._pickActor(G._ray(x, y)) && (!FOOD_IDS.includes(id) || !G._feedTarget(id, x, y, g))) return { x, y, g };
    }
    return null;
  };
  /** Put it down (at the finger's point, or by a tap: null), and read where it starts and how long it takes to be down. */
  /** Nothing about, everybody still at the back. */
  const clear = () => { K.quiet(); let k = 0; for (const a of G.actors) { a.frozen = true; a.pos.set((k++ % 2 ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } step(0.2); };
  const put = (id, at) => {
    clear();
    if (at) at.g = G._ground(G._ray(at.x, at.y)); // (the grass under the finger as it lets go)
    G.useItem(id, at?.x ?? null, at?.y ?? null);
    const o = thing(id);
    if (!o) return { id, err: 'nothing came' };
    const h0 = height(o);
    let t = 0; while (!down(o) && t < 4) { step(1 / 30); t += 1 / 30; }
    const r = { id, h0: +h0.toFixed(2), t: +t.toFixed(2) };
    if (at) r.off = +Math.hypot(o.pos.x - at.g.x, o.pos.z - at.g.z).toFixed(2);
    for (const a of G.actors) a.frozen = false;
    return r;
  };
  for (const id of [FOOD_IDS[0], ...TOYS]) {
    clear(); const at = open(id);
    if (!at) { rows.push({ seed, id, err: 'no open spot' }); continue; }
    rows.push({ seed, how: 'drag', ...put(id, at) });
    rows.push({ seed, how: 'tap', ...put(id, null) });
  }
  // food given to a dinosaur (let go on it): in front of it at once
  K.quiet(); const a = G.actors.find((x) => !x.asleep);
  G.give(FOOD_IDS.find((f) => a.spec.likes.includes(f)) ?? FOOD_IDS[0], a);
  const f = I.foods[I.foods.length - 1];
  rows.push({ seed, how: 'give', id: f?.type, h0: f ? +f.y.toFixed(2) : null });
}

const drags = rows.filter((r) => r.how === 'drag'), taps = rows.filter((r) => r.how === 'tap'), gives = rows.filter((r) => r.how === 'give');
const bad = rows.filter((r) => r.err).concat(
  drags.filter((r) => !(r.h0 <= HAND_Y + (r.id === 'kite' ? 0.51 : 0.01)) || !(r.t <= (r.id === 'kite' ? 1.8 : 0.7)) || !(r.off <= 1.6)),
  taps.filter((r) => !(r.h0 >= 2.4)),
  gives.filter((r) => !(r.h0 <= HAND_Y + 0.01)));
check(`put down by hand (#237): food and each toy that drops in, let go over the park, start a hand's height over the spot under the finger (at most ${HAND_Y} m; the kite's sail half a metre more) and are down within 0.7 s (the kite floats down, 1.8 s), where the finger was (1.6 m: a toy that does not fit there moves over); a tap in the menu still drops them from 2.4 m or more; food given to a dinosaur starts low too (${SEEDS} parks, ${1 + TOYS.length} things)`,
  !bad.length && drags.length === SEEDS * (1 + TOYS.length) && taps.length === drags.length && gives.length === SEEDS, { bad: bad.slice(0, 8), rows: rows.slice(0, 28) });
