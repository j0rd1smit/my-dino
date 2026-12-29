// Touching (play test with parents, December 2026: #130 food, #131 petting, #132 holding still; was the browser module
// tools/smoke-touch.mjs, #184). Food let go beside a dinosaur that wishes for it is eaten and its wish pays once; let go
// far from everybody it lies on the grass and can be picked up again; a quick second tap on the food picture keeps it in
// the hand; taps alone answer "stroke me" (and a short stroke does too); a tap on one that wishes for a toy shows what it
// wants and pays no petting star; a walking dinosaur that is touched stops at once, turns to him and stays while the
// finger is on it; a fern let go on refused meat is a drop. The park is dev/scenarios.json "play-together" (a grown-up
// T. rex, a kid Triceratops and a baby Stegosaurus). A picture dragged out of the pocket and let go over the park is the
// HUD's `game.useItem(id, x, y)` (ui/hud.js _endDrag): called here at the finger's point. That the real finger gets there
// (the pocket's picture, the browser's hit test, touch events) is still the browser's (smoke-touch.mjs).
import { makeGame, hushConsole } from './harness.mjs';
import { toyGame } from './lib-toys.mjs';
import { check } from './t.mjs';
hushConsole();
const SEEDS = +process.env.SEEDS || 10;
const rows = new Map(); // check name → { n, bad }
const note = (name, ok, info) => { const r = rows.get(name) ?? { n: 0, bad: [] }; rows.set(name, r); r.n++; if (!ok) r.bad.push(info); };

for (let seed = 1; seed <= SEEDS; seed++) {
  const { G, clock, step, until, ev, xy, K } = await toyGame(makeGame, { scenario: 'play-together', seed });
  const I = G.items, W = G.wishes, by = K.by, B = G.world.bounds, V = G.actors[0].pos.constructor;
  const iw = window.innerWidth, ih = window.innerHeight;
  // a wish's bubble takes a finger before the body under it (a tap on it is "show me"): these steps are about the body
  G.fx.bubbleAt = () => null;
  /** A quiet stage, only `sp` moving: the others frozen at the back; nobody was touched lately. */
  const quiet = (sp) => {
    K.quiet(); G.hud.closeTray?.(); let k = 0;
    for (const a of G.actors) { a.cool = {}; a.cud = 0; a.touchedAt = -1e9; a.stillT = 0; a.frozen = a.data.sp !== sp; if (a.frozen) a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); }
  };
  /** A point on its body where the game's own picking gives the touch to it. */
  const onBody = (a) => { const c = a.centre(new V()); for (const dy of [0, 0.15, -0.1, 0.3]) { const [x, y] = xy(c.clone().setY(c.y + dy)); if (G._pickActor(G._ray(x, y)) === a) return [x, y]; } return null; };
  /** Beside it, not on it: sideways from its chest just past its outline, a little further; the game still gives it the food. */
  const beside = (a, id) => {
    const [cx, cy0] = xy(a.centre(new V()));
    for (const dy of [0, 20, -20, 40]) for (const s of [-1, 1]) {
      const cy = cy0 + dy; let x = cx; while (Math.abs(x - cx) < iw / 3 && G._pickActor(G._ray(x, cy)) === a) x += s * 4;
      x += s * 24; if (!G._pickActor(G._ray(x, cy)) && G._ground(G._ray(x, cy)) && G._feedTarget(id, x, cy) === a) return [x, cy];
    }
    return null;
  };
  /** A spot on the grass far from everybody (nobody would get food let go there). */
  const far = (id) => {
    for (let y = ih * 0.9; y > ih * 0.4; y -= 20) for (let x = iw * 0.08; x < iw * 0.92; x += 20) {
      const r = G._ray(x, y); if (G._ground(r) && !G._pickActor(r) && !I.pick(r) && !G.decor.pick(r) && !G._feedTarget(id, x, y)) return [x, y];
    }
    return null;
  };
  /** One finger's tap; the clock moves a little between its events, as a finger's does. */
  const tap = (p, id = 61) => { ev('pointerdown', ...p, id); clock.t += 30; ev('pointerup', ...p, id); clock.t += 30; };
  const yawOff = (a) => { const c = G.camera.position, y = Math.atan2(c.x - a.pos.x, c.z - a.pos.z); let d = (y - a.heading) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
  const wishPays = () => K.pays.length === 1 && K.pays[0][1] === 'wish';

  // 1. #130: food let go beside (not on) the hungry one: it eats it, and its wish pays once
  {
    quiet('triceratops');
    const a = by('triceratops'); a.pos.set(-B.rx * 0.3, 0, B.rz * 0.15); a.heading = 1.2; a.data.needs.food = 0.3;
    const w = W.start(a, 'food'); w.actT = 1e9;
    step(2.5); // (as the browser's 300 ms for the pocket to pop open, at fast=8: the camera has settled since the start)
    const to = beside(a, w.item);
    if (to) G.useItem(w.item, ...to);
    const put = { to, foods: I.foods.map((f) => [f.type, f.forActor?.data.sp ?? null]), held: G.held?.id ?? null };
    const ate = !!to && until(() => !W.of(a) && a.state !== 'eat', 30);
    step(1);
    note('food let go beside, not on, the dinosaur that wishes for it (dragged out of the pocket): it eats it, and the wish pays once (#130)',
      ate && put.foods.some((f) => f[0] === w.item && f[1] === 'triceratops') && W.done === K.done0 + 1 && G.save.stars === K.stars0 + 1 && wishPays(), { seed, put, pays: K.pays });
  }
  // 2. #130: let go far from everybody it lies on the grass, and a touch on it takes it back in the hand
  {
    quiet('triceratops'); by('triceratops').frozen = true; // (nobody walks over to eat it meanwhile)
    const to = far('fern');
    if (to) G.useItem('fern', ...to);
    until(() => I.foods.some((f) => f.landed), 10);
    const lies = I.foods.length === 1 && I.foods[0].type === 'fern' && !I.foods[0].forActor && !G.held;
    const f = I.foods[0], at = f ? xy(f.pos.clone().setY(0.12)) : null;
    if (at) tap(at);
    note('…let go far from everybody it lies on the grass, nobody is given it, and a touch on it takes it back in the hand',
      !!to && lies && G.held?.id === 'fern' && !I.foods.some((x) => !x.gone), { seed, to, at, lies, held: G.held?.id ?? null });
    // a quick second tap on the picture (a small finger's double tap) keeps it in the hand; one a moment later puts it down
    const lying = () => I.foods.filter((x) => !x.gone).length;
    const before = { lying: lying(), mode: G.mode, held: G.held?.id ?? null };
    G._clearHeld(); G.hold('fern'); clock.t += 120; G.hold('fern');
    const kept = G.held?.id === 'fern';
    clock.t += 1000; G.hold('fern');
    const after = { lying: lying(), held: G.held?.id ?? null, mode: G.mode };
    note('…a quick second tap on the food picture keeps it in the hand; the same picture a moment later puts it down',
      before.lying === 0 && kept && !after.held && after.lying === 1, { seed, before, kept, after });
  }
  // 3. #131: taps alone answer "stroke me", once; a short stroke does too
  {
    quiet('stegosaurus');
    const a = by('stegosaurus'), w = W.start(a, 'cuddle'); w.actT = 1e9;
    const at = onBody(a);
    if (at) { tap(at); tap(at); tap(at); } // (three taps in one breath: none of them is a stroke; the third calls the double tap's close-up off)
    step(1.2);
    note('taps alone (no stroke) on the one that wishes for a cuddle answer the wish: one star, no tap star, it stays in the park (#131)',
      !!at && !W.of(a) && W.done === K.done0 + 1 && wishPays() && G.mode === 'play', { seed, at, pays: K.pays, mode: G.mode, wish: W.of(a)?.kind ?? null, cud: a.cud });
    quiet('stegosaurus');
    W.start(a, 'cuddle').actT = 1e9;
    for (let i = 0; i < 4; i++) a.pet(0.26);
    note('…and so does a stroke of about a second', !W.of(a) && wishPays(), { seed, pays: K.pays });
    // a tap on one that wishes for the ball: it shows what it wants (a hop), not a trick; the tap's free-play star stays (design)
    quiet('stegosaurus');
    W.start(a, 'play', 'ball').actT = 1e9;
    const at2 = onBody(a);
    if (at2) tap(at2);
    const shows = { wish: W.of(a)?.kind ?? null, emote: a.emoteName };
    const at3 = onBody(a); if (at3) { tap(at3); tap(at3); }
    step(0.6);
    note('…a tap on one that wishes for a toy shows what it wants (a hop), its wish stays; three quick taps on it pay no petting star',
      !!at2 && !!at3 && shows.wish === 'play' && shows.emote === 'hop' && W.of(a)?.kind === 'play' && !K.pays.some((p) => p[1] === 'pet'), { seed, shows, pays: K.pays, mode: G.mode });
    if (G.mode === 'visit') G.closeVisit();
  }
  // 5. #132: a walking dinosaur that is touched stops within half a second, turns three-quarters to him and stays there
  {
    quiet('triceratops');
    const a = by('triceratops'); a.pos.set(-B.rx * 0.45, 0, B.rz * 0.1); a.heading = Math.PI / 2; a.goTo(new V(B.rx * 0.6, 0, -B.rz * 0.2));
    const walking = until(() => a.speed > 0.3, 10);
    const at = onBody(a);
    let ok1 = false, faced = 9, stayed = 9, after = 9, stopped = null;
    if (walking && at) {
      ev('pointerdown', ...at); const p0 = a.pos.clone();
      step(0.5);
      stopped = { st: a.state, speed: +a.speed.toFixed(2), target: !!a.target };
      ok1 = a.speed < 0.08 && !a.target && a.state !== 'walk';
      for (let i = 0; i <= 20; i++) { ev('pointermove', at[0] + (i % 8) * 3, at[1]); step(0.06); } // (the finger moves slowly over it a while: a stroke)
      faced = yawOff(a); stayed = a.pos.distanceTo(p0);
      ev('pointerup', ...at);
      step(1.2);
      after = a.pos.distanceTo(p0);
    }
    note('a walking dinosaur that is touched stops within half a second, turns to him (three-quarters) and stays while the finger is on it and a moment after (#132)',
      walking && !!at && ok1 && faced < 0.75 && stayed < 0.35 && after < 0.35, { seed, walking, at, stopped, faced: +faced.toFixed(2), stayed: +stayed.toFixed(2), after: +after.toFixed(2) });
  }
  // 6. #155 (a parent): a plant eater said no to meat; a fern let go right on the meat lying beside its mouth is a drop (it
  // gets the fern), never a touch that picks the meat up again. (The T. rex stands awake at the back here, so the meat
  // stays where it is: with nobody awake who eats it the bird would take it)
  {
    quiet('triceratops');
    const a = by('triceratops'); a.pos.set(-B.rx * 0.3, 0, B.rz * 0.15); a.heading = 1.2; a.data.needs.food = 0.3;
    G.give('meat', a);
    const meat = I.foods.at(-1);
    const no = until(() => a.refused.has(meat.uid) && meat.landed && a.state !== 'refuse', 20);
    meat.waitT = 0;
    const at = meat.gone || meat.bird ? null : xy(meat.pos.clone().setY(0.12));
    if (at) G.useItem('fern', ...at);
    const put = { held: G.held?.id ?? null, meat: { gone: meat.gone, bird: !!meat.bird }, foods: I.foods.filter((f) => !f.gone).map((f) => [f.type, f.forActor?.data.sp ?? null, !!f.bird]) };
    const ate = !!at && until(() => a.state === 'eat' && a.food?.type === 'fern', 20);
    note('…a plant eater said no to meat (a meat eater about, so it stays): a fern let go right on the meat is a drop, it eats the fern, and the meat is not picked up again (#155)',
      no && !!at && ate && !put.held && !put.meat.gone && put.foods.some((f) => f[0] === 'fern'), { seed, no, at, put });
  }
}
for (const [name, r] of rows) check(`${name} (${r.n} seeds)`, r.n === SEEDS && !r.bad.length, { bad: r.bad.slice(0, 2) });
