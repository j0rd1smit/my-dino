// The story's first part on a fresh game (was tools/smoke.mjs `section('story')`, its lines 86–437; #184 wave 2): the
// first buttons and wishes one at a time; food from the tray, the wrong food, the bird that takes food nobody eats (#155),
// where a "no" lands (#148), the food a wish shows (#81), food on the ground, a wish nobody fulfils, food left in the hand;
// a cuddle; dress-up and a hat wish (#49, #52); bubbles; the close-up's hand-feeding and a picture given during a short
// animation (#77); catch (#45, one ball one size #63); the fetch out of the close-up and in the park (#50, #68); brushing
// teeth (#44); the tricks (#46, #71, #83) and the close-up's end.
// Each group opens its own fresh game (the egg chosen and cracked: lib-story.mjs `newGame`; the close-ups with the buttons
// the story had by then, `park`), every seed of `seeds()`; a check passes only when it holds on every seed (V=1: what each
// saw). In the close-up groups the meter is held (no present, which shuts the close-up, #66: the presents are the story's
// later part) and the baby is kept a baby, as the story does.
// What stays in the browser: the boot, the egg taps on the page and the hatch, a food picture taken out of the drawn tray
// by a real finger and given with a touch on the dinosaur (the end-to-end feed), the service worker; pictures and sound.
import { newGame, hushConsole, seeds, tap, xy, shown, nextWish, wish, r2 } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();
const { BALL_R } = await import('../../src/world/items.js');

const rows = new Map(); // check name → { n, bad, seen }
const note = (name, ok, info) => { const r = rows.get(name) ?? { n: 0, bad: [], seen: [] }; rows.set(name, r); r.n++; if (!ok) r.bad.push(info); r.seen.push(info); };
const SEEDS = seeds();
const FOODS = ['fern', 'fruit', 'meat', 'fish'];
/**
 * The game's pictures kept, also the ones node cannot draw (no WebGL: every 3-D picture fails and is drawn again at the
 * next ask, a new canvas each time), so that "the bubble shows THAT picture" can be checked as the browser does: by identity.
 */
const keepIcons = (G) => { G.icons._cached = function (key, make) { if (!this.cache.has(key)) { this.failed = false; this.cache.set(key, make()); } return this.cache.get(key); }; };
/** Dinosaur a back where wish() puts it: idle in the middle, a little back (a walk or a "no" moved it). */
const still = (a) => { a.stop(); a.pos.set(0, 0, -0.2); a.setState('idle'); a.idleFor = 30; };
const endWishes = (G) => { for (const w of [...G.wishes.list]) G.wishes._end(w, false, true); };
/** The tray's pictures, as the story prints them ("catch brush paw! sit …", ! = it beckons). */
const row = (G) => [...G.hud.tray.querySelectorAll('.item')].map((x) => x.dataset.id + (x.className.includes('want') ? '!' : '')).join(' ');
const has = (G, sel) => !!G.hud.tray.querySelector(sel);

/**
 * A fresh game with the buttons the story had by now (food, toys, the close-up, the moon, the binoculars), no wishes of its
 * own (the story asks for them by hand), the meter held, and the baby kept a baby (xp ≤ 15, as the story's `__xpCap`).
 */
async function park(seed) {
  const H = await newGame({ seed }), { G } = H, a = G.actors[0];
  keepIcons(G);
  G.save.playT = -1e9; G.wishes.off = true; endWishes(G);
  for (const k of ['food', 'toys', 'visit', 'night', 'look']) G.save.open[k] = true;
  G.arrivals.length = 0; G.hud.refreshOpen();
  G._checkMeter = () => {};
  const step0 = G.step, hooks = new Set();
  G.step = function (dt) { step0.call(this, dt); a.data.xp = Math.min(a.data.xp, 15); for (const f of hooks) f(); };
  a.stop(); a.pos.set(0, 0, -0.2); a.setState('idle'); a.idleFor = 1;
  /** fn after every step of the game (the browser's `game.every`); returns the unwatch. */
  const every = (fn) => { hooks.add(fn); return () => hooks.delete(fn); };
  return { H, G, a, W: G.wishes, I: G.items, V: G.visit, step: H.step, until: H.until, every };
}
/** A screen point on the ball in the park that the game gives to the ball (no bubble in front, not a dinosaur's body), or null. */
function ballSpot(H, b) {
  const { G } = H, [x0, y0] = xy(H, b.pos);
  for (const [dx, dy] of [[0, 0], [0, 6], [-6, 0], [6, 0], [0, -6], [-8, 8], [8, 8]]) {
    const x = x0 + dx, y = y0 + dy, ray = G._ray(x, y);
    if (G.items.pick(ray)?.item !== b || G.fx.bubbleAt(x, y)) continue;
    if (G._pickActor(ray) && ray.distanceToPoint(b.pos.clone().setY(Math.max(b.pos.y, 0.12))) > BALL_R * 1.6) continue;
    return [x, y];
  }
  return null;
}
/** A finger down at (x, y), moved by (dx, dy) n times a frame apart, and lifted: a flick. */
function flick(H, x, y, dx, dy, n, id = 41) {
  H.ev('pointerdown', x, y, id);
  for (let i = 1; i <= n; i++) { H.step(1 / 60); H.ev('pointermove', x + i * dx, y + i * dy, id); }
  H.ev('pointerup', x + n * dx, y + n * dy, id);
}

// ---- the park: the first buttons, food, wishes
for (const seed of SEEDS) {
  // ---- the first buttons, one at a time, each with the wish that brings it (smoke.mjs 109–124)
  {
    const H = await newGame({ seed }), { G, until } = H, W = G.wishes;
    G.save.playT = -1e9; // (buttons also arrive by the clock: off, so that the order can be checked, and checked by itself below)
    const came = until(() => W.list.length === 1 && G.arrivals.length === 0, 30);
    const first = { came, shown: shown(G), max: W.max, asked: W.asked, kind: W.list[0]?.kind };
    note('a new game starts with the food button, and the baby is hungry',
      came && first.shown === 'food' && first.max === 1 && first.asked === 1 && first.kind === 'food', { seed, first });
    const play = { kind: nextWish(H), shown: shown(G) };
    note('the next wish is play and brings the toy box', play.kind === 'play' && play.shown === 'food toys', { seed, play });
    const cuddle = { kind: nextWish(H), shown: shown(G), pet: W.list[0]?.icon === G.icon('pet'), heart: W.list[0]?.icon === G.icon('heart') };
    note('then a cuddle – a stroking hand, not a heart – with the close-up button', cuddle.kind === 'cuddle' && cuddle.shown === 'food toys visit' && cuddle.pet && !cuddle.heart, { seed, cuddle });
    W.dayT = 200; W.sessT = 100; // (never sleepy in the first minute of a visit)
    const sleepy = { kind: nextWish(H), shown: shown(G) };
    note('and after a while it gets sleepy: the moon', sleepy.kind === 'sleepy' && sleepy.shown === 'food toys visit sleep', { seed, sleepy });
    // nobody gets stuck on a step: the clock brings the buttons too (four minutes of play: the binoculars)
    G.save.playT = 250;
    const look = until(() => G.opened('look') && G.arrivals.length === 0, 30);
    note('the clock brings a button that was not earned (the binoculars after four minutes)',
      look && shown(G) === 'food toys visit sleep look' && G.save.unlocked.includes('look'), { seed, look, shown: shown(G), unlocked: G.save.unlocked });
  }

  // ---- food: the wrong food, the bird that takes it, food picked up again, where a "no" lands (smoke.mjs 144–205)
  {
    const H = await newGame({ seed }), { G, until, step } = H, W = G.wishes, a = G.actors[0], I = G.items;
    keepIcons(G);
    const bad = FOODS.find((f) => !a.spec.likes.includes(f)), good = a.spec.likes[0];
    const lying = () => I.foods.filter((f) => !f.gone).length;
    // the wrong food, given to it: a "no", nothing earned, and the wish stays
    let { before } = wish(H, 'food');
    I.clear(); G.hold(bad); G.give(bad, a);
    const no = until(() => a.refused.size > 0 && I.foods.every((f) => !f.forActor) && a.state === 'idle', 30); // (sniffed, said no, and let go of it)
    note('food it does not eat is refused', no && a.data.xp === before.xp && G.save.stars === before.stars && !!W.of(a) && I.foods.every((f) => !f.forActor),
      { seed, sp: a.data.sp, bad, no, xp: [before.xp, a.data.xp], stars: [before.stars, G.save.stars], wish: W.of(a)?.kind });
    // …nobody here eats it: a little bird comes and takes it a little after the "no" (#155)
    {
      const only = G.actors.filter((x) => !x.removed && !x.outside).every((x) => !x.spec.likes.includes(bad));
      const rf = I.foods.find((f) => !f.gone), at = G.time;
      let birdAt = null;
      const gone = !!rf && until(() => { if (rf.bird && birdAt == null) birdAt = G.time; return rf.gone; }, 30);
      const took = { only, rf: !!rf, bird: birdAt != null, secs: r2(birdAt - at), gone, lying: lying() };
      note('…nobody here eats it: a bird comes and takes it away a little after the "no" (#155)', only && took.bird && took.secs <= 6 && took.gone && took.lying === 0, { seed, took });
    }
    // a touch on food nobody here eats tidies it away at once (the bird), it does not go back in the hand
    {
      still(a); I.clear(); const rf = I.spawnFood(bad, G._inFrontOf(a, 2.2)); rf.waitT = 30;
      until(() => rf.landed, 10);
      const [mx, my] = xy(H, rf.pos.clone().setY(0.15));
      const aim = I.pick(G._ray(mx, my))?.item === rf && !G.fx.bubbleAt(mx, my); // (the finger is on the food: what the game picks there, and no thought bubble in front)
      tap(H, mx, my);
      const tidied = { aim, bird: !!rf.bird || rf.gone, held: G.held?.id ?? null };
      note('…a touch on food nobody here eats tidies it away (the bird takes it): it does not go back in the hand (#155)', aim && tidied.bird && !tidied.held, { seed, tidied });
      until(() => rf.gone, 30);
    }
    // food somebody here eats can still be picked up from the ground again, for somebody else
    {
      still(a); I.clear(); const gf = I.spawnFood(good, G._inFrontOf(a, 2.2)); gf.waitT = 30; // (waitT: nobody goes for it meanwhile)
      until(() => gf.landed, 10);
      const [fx, fy] = xy(H, gf.pos.clone().setY(0.15));
      const aim = I.pick(G._ray(fx, fy))?.item === gf && !G.fx.bubbleAt(fx, fy);
      tap(H, fx, fy);
      step(1 / 60); // (a taken food leaves the list on the next frame)
      const picked = { aim, held: G.held?.id ?? null, lying: lying() };
      note('…food somebody here eats can be picked up again from the ground', aim && picked.held === good && picked.lying === 0, { seed, picked });
      G._clearHeld();
    }
    // …it lands beside its mouth, sized to it, and never hides the head shake (#148): every frame of the "no" in the park and
    // in the close-up is recorded (a frame of the shake counts as hidden when its mouth is over, under or in the middle of the
    // food on the screen)
    {
      wish(H, 'food');
      const V = a.pos.constructor, R = { park: [0, 0], visit: [0, 0] };
      const box = (m) => { // (its width on the screen)
        const B = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox); m.updateMatrixWorld(true); let x0 = 9, x1 = -9;
        for (let i = 0; i < 8; i++) { const p = new V(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).applyMatrix4(m.matrixWorld).project(G.camera); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); }
        return [x0, x1];
      };
      const step0 = G.step;
      G.step = function (dt) {
        step0.call(this, dt); G.camera.updateMatrixWorld(); const mouth = a.mouthPos(new V()).project(G.camera);
        const f = G.mode === 'visit' ? (G.visit.food?.phase === 'no' && G.visit.food.t > 0.6 ? G.visit.food.mesh : null) : a.emote && a.emoteName === 'shakeNo' ? I.foods.find((x) => !x.gone)?.mesh : null;
        if (!f) return;
        const [x0, x1] = box(f), r = R[G.mode === 'visit' ? 'visit' : 'park'];
        r[0]++; if (Math.abs(mouth.x - (x0 + x1) / 2) < (x1 - x0) * 0.3) r[1]++;
      };
      I.clear(); G.give(bad, a); const nf = I.foods.at(-1);
      until(() => a.refused.size > 0 && I.foods.every((f) => !f.forActor) && a.state === 'idle', 30);
      const park = { frames: [...R.park], scale: r2(nf.mesh.scale.x), head: r2(a.model.dims.headLen * a.model.scale), d: r2(a.distTo(nf.pos)), reach: r2(a.reach) };
      I.clear(); G.openVisit(a);
      const open = until(() => G.mode === 'visit' && G.visit.actor === a, 10);
      G.visit.feed(bad);
      until(() => !G.visit.food, 10);
      const visit = { open, frames: [...R.visit] };
      G.step = step0; G.closeVisit();
      until(() => G.mode === 'play', 10);
      note('…it lands beside its mouth, sized to it, and never covers its head while it shakes it: in the park and in the close-up (#148)',
        park.frames[0] > 5 && park.frames[1] === 0 && park.scale <= Math.max(0.3, park.head) + 0.01 && park.d < park.reach + 1.5 && open && visit.frames[0] > 5 && visit.frames[1] === 0, { seed, sp: a.data.sp, park, visit });
    }
  }

  // ---- a hungry wish shows its food; the wrong food is refused with the right food's picture, the right one is a star
  // (the empty bowl was too hard, #81); food on the ground; a wish nobody fulfils; food in the hand (smoke.mjs 207–233)
  {
    const H = await newGame({ seed }), { G, until } = H, W = G.wishes, a = G.actors[0], I = G.items;
    keepIcons(G);
    const bad = FOODS.find((f) => !a.spec.likes.includes(f));
    G._checkMeter = () => {}; // (no present: the stars are counted here)
    let { before } = wish(H, 'food');
    const w0 = W.list[0], item = w0.item;
    note('a hungry wish shows the food it wants (no empty bowl, #81)', w0.icon === G.icon(item) && !('hidden' in w0) && !W.reveal, { seed, item, hidden: 'hidden' in w0, reveal: W.reveal });
    G.hold(bad); G.give(bad, a);
    const no = until(() => I.foods.every((f) => !f.forActor) && a.state === 'idle' && a.refused.size > 0, 30);
    const stays = W.list[0];
    note('…the wrong food: it says no, and still wishes for the same food', no && stays?.kind === 'food' && stays.item === item && stays.icon === G.icon(item) && G.save.stars === before.stars,
      { seed, no, stays: stays && [stays.kind, stays.item] });
    I.clear(); G.hold(item); G.give(item, a);
    const done0 = W.done, ate = until(() => !W.of(a), 30);
    // (and growth, and a wish done: the rule half of the browser's end-to-end feed, smoke.mjs 142)
    note('…and the right food is a star', ate && G.save.stars === before.stars + 1 && a.data.xp > before.xp && W.done === done0 + 1 && !('know' in G.save),
      { seed, ate, stars: [before.stars, G.save.stars], xp: [before.xp, a.data.xp], done: W.done - done0 });

    // food poured on the ground still fills the tummy, but the star is for giving it to the right one: found by itself
    // (nobody gave it, nobody put it down a moment ago), with and without a wish for it
    const found = (wished) => {
      I.clear();
      const { before } = wished ? wish(H, 'food', a.spec.likes[0]) : wish(H, 'cuddle');
      if (!wished) { for (const w of [...W.list]) W._end(w, false, true); a.data.needs.food = 0.35; } // (as hungry as a food wish makes it)
      a.idleFor = 0;
      const f = I.spawnFood(a.spec.likes[0], G._inFrontOf(a, 1.2)); f.putAt = -1e9;
      let eaten = false;
      const done = until(() => { if (a.state === 'eat' && a.food === f) eaten = true; return f.gone && a.state !== 'eat'; }, 40);
      return { wished, done, eaten, stars: G.save.stars - before.stars, food: r2(a.data.needs.food), wish: W.of(a)?.kind ?? null, xp: r2(a.data.xp - before.xp) };
    };
    const ground = [found(false), found(true)];
    note('food on the ground is eaten without a star', ground.every((g) => g.done && g.eaten && g.stars === 0 && g.food > 0.7 && !g.wish), { seed, ground });

    // a wish nobody fulfils goes away by itself, without a star
    ({ before } = wish(H, 'cuddle'));
    W.list[0].ttl = 0.3; a.idleFor = 30;
    const away = until(() => W.list.length === 0, 10);
    note('an ignored wish goes away without a star', away && G.save.stars === before.stars, { seed, away, stars: [before.stars, G.save.stars] });
    // food in the hand never stays there
    I.clear(); G.hold('fern');
    const inHand = !!G.held && !!H.win.document.querySelector('.heldfood'), t0 = G.time;
    const down = until(() => !G.held && I.foods.length === 1, 30);
    const put = { inHand, down, secs: r2(G.time - t0), el: !!H.win.document.querySelector('.heldfood') };
    note('food in the hand is put down by itself after a moment', inHand && down && put.secs > 3 && !put.el, { seed, put });
    I.clear(); G.hud.closeTray();
    delete G._checkMeter;

    // cuddle: stroking the one that asked
    ({ before } = wish(H, 'cuddle'));
    for (let i = 0; i < 4; i++) a.pet(0.5);
    note('stroking the one that asked for a cuddle is a wish done', !W.of(a) && G.save.stars === before.stars + 1, { seed, wish: W.of(a)?.kind, stars: [before.stars, G.save.stars] });
  }
}

// ---- the close-ups
for (const seed of SEEDS) {
  // ---- dress-up, and a wish for a hat (smoke.mjs 241–263)
  {
    const { H, G, a, W, step } = await park(seed);
    a.tap(); G.useItem('ball'); G.useItem('bubbles'); G.useItem('music'); // (tap, toys: the story's busy park)
    step(3);
    G.save.open.dress = true; G.hud.refreshOpen(); G.hud._cat('dress');
    const open = [G.mode, G.hud.open, G.visit.actor === a].join();
    note('dress-up opens: the close-up, with the hats\' pocket open (#52)', open === 'visit,dress,true', { seed, open });
    G.wear('party');
    const worn = a.data.outfit.hat;
    note('outfit is worn', worn === 'party' && a.model.attachments.length > 0, { seed, worn, attached: a.model.attachments.length });
    G.wear('party');
    note('…a second tap on it shows it off and keeps it on (#49)', a.data.outfit.hat === 'party', { seed, hat: a.data.outfit.hat });
    G.wear('none');
    note('…only "nothing" takes it off', a.data.outfit.hat === null, { seed, hat: a.data.outfit.hat });
    G.wear('party');
    G.hud.closeTray();
    // a wish for a certain piece: never one it wears (asked 30 times), another piece does nothing for it, that piece is a star
    endWishes(G); G.save.open.dress = true;
    const worn2 = Object.values(a.data.outfit).filter(Boolean), asked = [];
    for (let i = 0; i < 30; i++) { const w = W.start(a, 'outfit'); asked.push(w ? [w.item, w.icon === G.icons.outfit(w.item)] : null); endWishes(G); }
    const w = W.start(a, 'outfit'), wd = W.done;
    note('a dinosaur can wish for a hat it is not wearing', !!w && asked.every((x) => x && !worn2.includes(x[0]) && x[1]) && w.icon === G.icons.outfit(w.item),
      { seed, worn: worn2, asked: [...new Set(asked.map((x) => x?.[0]))] });
    const piece = w.item, other = G.outfitsOwned.find((id) => id !== piece && id !== 'party');
    G.openDress(); G.wear(other);
    const inDress = G.mode === 'visit' && G.visit.actor === a;
    note('…another piece is not it', inDress && !!other && W.of(a)?.kind === 'outfit' && W.done === wd, { seed, inDress, piece, other, wish: W.of(a)?.kind });
    G.wear(piece);
    note('…that very piece is the wish done', W.of(a)?.kind !== 'outfit' && W.done === wd + 1, { seed, piece, done: W.done - wd });
    G.closeDress(); G.hud.closeTray();
    void H;
  }

  // ---- bubbles are chased and popped; the close-up feeds by hand; a picture during a short animation waits (#77)
  // (smoke.mjs 265–289)
  {
    const { G, a, W, I, V, until, step } = await park(seed);
    // (no cold during the chase: one with an ouch is "not up to playing" and only sits and mopes, #119)
    G.ouchCool = 1e9; a.heal(false); I.clear(); a.setState('idle'); a.idleFor = 0;
    G.useItem('bubbles');
    const n = I.bubbles.length, all = [...I.bubbles];
    const chased = until(() => a.state === 'chase' || a.emoteName === 'pounce', 20);
    const popped = until(() => all.some((b) => b.gone && b.age <= b.life), 30); // (popped by its nose, not gone by itself at the end of its life)
    note('bubbles are chased and popped', n > 0 && chased && popped, { seed, n, chased, popped });
    I.clear();
    G.hud._cat('visit');
    note('a visit opens', G.mode === 'visit' && V.actor === a && a.frozen, { seed, mode: G.mode, frozen: a.frozen });
    a.data.needs.food = 0.2;
    let xp = a.data.xp;
    V.feed(a.spec.likes[0]);
    const fed = until(() => !V.food && a.data.needs.food > 0.5, 10);
    note('hand-feeding fills the tummy', fed && a.data.xp > xp, { seed, fed, xp: [xp, a.data.xp] });
    // the brush during a bite: given in the same step that sees the bite
    a.data.needs.food = 0.2; xp = a.data.xp;
    V.feed(a.spec.likes[0]);
    let lb = null;
    until(() => V.food?.phase === 'bite' && (lb = (V.takeBrush(), { later: V.later?.fn ?? null, brush: !!V.brush })), 10);
    note('a picture during a short animation is remembered, not lost (#77): the toothbrush while it eats', lb?.later === 'takeBrush' && !lb.brush, { seed, lb });
    let bites = 0, early = false;
    until(() => { if (V.food) bites = V.food.bites; if (V.brush && V.food) early = true; return !V.food && !V.later; }, 10); // (the bite ends, the next frame takes the brush)
    step(1 / 60);
    note('…and done right after the last bite (the bite was not cut off)', !!V.brush && !early && bites >= 2 && a.data.needs.food > 0.5, { seed, brush: !!V.brush, early, bites, food: r2(a.data.needs.food) });
    // a trick picture while the catch ball is in the air: done once the ball is back in the hand
    V._dropBrush(false); G.hud.openPocket('play'); G.hud._use('catch');
    const busy = V._ballBusy();
    G.hud._use('paw');
    const waits = { busy, later: V.later?.fn ?? null, now: V.trickNow?.kind ?? null };
    note('…a trick picture while the catch ball is in the air', busy && waits.later === 'trick' && !waits.now, { seed, waits });
    const first = V.plays().filter((k) => k !== 'catch' && k !== 'brush')[0]; // (the paw, or what this species does instead: #83)
    const drops = [], d0 = V._dropBall;
    V._dropBall = function (...x) { if (this.ball) drops.push([this.ball.phase, this.ball.n]); return d0.apply(this, x); }; // (the trick puts the ball away: where was it then?)
    const did = until(() => V.trickNow?.kind === first, 10);
    V._dropBall = d0;
    note('…is done once the ball is back in the hand', did && drops.length === 1 && drops[0][0] === 'hand' && drops[0][1] === 1 && !V.ball && V.later === null, { seed, did, first, drops, ball: !!V.ball });
    until(() => !V.trickNow, 20);
    void W;
  }

  // ---- catch (#45): the play pocket has the ball; it goes to the snout and comes back, counted; any touch throws it
  // again; one ball, one size (#63); five in a row is a ball wish done (smoke.mjs 290–301)
  {
    const { H, G, a, W, V, until, every } = await park(seed);
    G.hud._cat('visit');
    const inVisit = G.mode === 'visit' && V.actor === a;
    G.hud.openPocket('play');
    note('the close-up has a play pocket with the ball', inVisit && G.hud.open === 'play' && V.plays().includes('catch') && !!G.hud.tray.querySelector('.item.play[data-id=catch]'), { seed, inVisit, open: G.hud.open, row: row(G) });
    // (its size, every step from the first bump on: the first toss pops it out of the box)
    const sizes = new Set(), off = every(() => { if (V.ball && V.ball.n >= 1) sizes.add(V.ball.mesh.scale.x.toFixed(6)); });
    G.hud._use('catch');
    const one = until(() => V.ball?.n === 1 && V.ball.phase === 'hand', 30);
    // a touch beside the dinosaur throws it again, and so does a touch on the dinosaur
    let beside = null, on = null;
    for (const [x, y] of [[820, 260], [900, 200], [150, 250], [120, 600]]) if (!G._pickActor(G._ray(x, y)) && !G._onBallDisc({ x, y })) { beside = [x, y]; break; }
    if (one && beside) tap(H, ...beside, 63);
    const two = one && until(() => V.ball?.n === 2 && V.ball.phase === 'hand', 30);
    on = H.spotOn(a);
    if (two && on && !G._onBallDisc({ x: on[0], y: on[1] })) tap(H, ...on, 64); else on = null;
    const three = !!on && until(() => V.ball?.n === 3 && V.ball.phase === 'hand', 30);
    note('catch: the snout bumps the ball back and a touch anywhere throws it again', one && two && three, { seed, one, two, three, beside, on });
    off();
    note('…one ball, one size (#63): the catch ball is the park ball, not shrunk near the camera', sizes.size === 1 && Math.abs(+[...sizes][0] - BALL_R) < 1e-6, { seed, sizes: [...sizes].slice(0, 5), R: BALL_R });
    endWishes(G); W.start(a, 'play', 'ball');
    if (V.ball) V.ball.n = 4;
    const wd = W.done;
    V.toss();
    const five = until(() => V.ball?.n === 5, 30);
    note('…five in a row fulfils a wish for the ball', five && W.done === wd + 1 && !W.of(a), { seed, five, done: W.done - wd, wish: W.of(a)?.kind });
  }

  // ---- fetch (#50, #68): from the ball in the close-up's hand, a big flick up the screen throws far: the close-up ends
  // and it runs after the ball, brings it back to the front, one size all the way (smoke.mjs 302–322)
  {
    const { H, G, a, I, V, until, every } = await park(seed);
    G.ballChoice = 'bring'; // (straight back with it: what it may do instead is tested with two dinosaurs elsewhere, #68)
    G.hud._cat('visit'); G.hud.openPocket('play'); G.hud._use('catch');
    const inHand = until(() => V.ball?.phase === 'hand' && V.ball.n >= 1, 30);
    // (what it does from here is recorded as it happens: near the back fence the ball lands a metre away and it has it back
    // in under a second)
    const fx = [], fsz = new Set(), set0 = a.setState;
    a.setState = function (st, ...r) { if (fx.at(-1)?.[0] !== st) fx.push([st, G.mode, I.balls[0]?.claimedBy === a]); return set0.call(this, st, ...r); };
    const off = every(() => { const b = I.balls[0]; if (b && G.mode === 'play') fsz.add(b.mesh.scale.x.toFixed(4)); });
    // (the finger goes down where the ball is at that very moment, #102)
    if (inHand) { const [x, y] = xy(H, V.ball.mesh.position); flick(H, x, y, -20, -90, 4); }
    const fetched = inHand && until(() => fx.some(([st, m, mine]) => st === 'fetchball' && m === 'play' && mine), 5);
    note('fetch: a big flick in the close-up throws far, the close-up ends and it runs after the ball', fetched && G.mode === 'play', { seed, inHand, fetched, mode: G.mode, seen: fx });
    const home = fetched && until(() => I.balls[0] && !I.balls[0].thrown && !I.balls[0].carrier && a.state !== 'carry', 60);
    off(); delete a.setState;
    const fst = fx.map((q) => q[0]), b = I.balls[0];
    const rest = home && until(() => b.pos.y < b.radius + 0.05 && b.vel.length() < 0.3, 8); // (dropped: let it land and roll)
    note('…one size all the way: thrown, rolling, carried (or pushed with the nose) and dropped (#63)', home && fsz.size === 1 && Math.abs(+[...fsz][0] - BALL_R) < 1e-4 && fst.includes('carry'), { seed, home, sizes: [...fsz], states: fst });
    note('…and brings it back to the front', rest && b.pos.z > G.world.bounds.rz * 0.3, { seed, rest, z: r2(b?.pos.z), rz: r2(G.world.bounds.rz), st: a.state });
  }

  // ---- in the park: a flick on the ball throws it the way the finger went, and a ball wish is done when it comes back
  // (smoke.mjs 323–341: there the ball the fetch brought back; here a ball put down at the front, lying still)
  {
    const { H, G, a, W, I, until, every } = await park(seed);
    // (as the fetch leaves it: lying at the front, `waitT` as a ball just brought back has it, Ball.drop; he holds the
    // dinosaur meanwhile, or it goes and kicks it)
    a.frozen = true;
    const b = I.spawnBall(new (a.pos.constructor)(0.4, 0, G.world.bounds.rz * 0.4));
    until(() => b.pos.y < b.radius + 0.02 && b.vel.length() < 0.05, 20);
    b.pos.set(0.4, b.radius, G.world.bounds.rz * 0.4); b.vel.set(0, 0, 0); b.waitT = 15; a.frozen = false;
    until(() => b.idle > 0.3, 5);
    // (no pile under the ball, and it stands still, not beside the ball: its body in front of it takes the touch, by the
    // rule for a ball at its feet; its wish does not walk it to the ball, actT, where it would help itself to it: no star)
    I.clearPoops(); a.poopT = 0; a.stop(); a.setState('idle'); a.idleFor = 30; endWishes(G); W.start(a, 'play', 'ball').actT = 60;
    const wd = W.done;
    if (a.distTo(b.pos) < 1.4) a.pos.set(b.pos.x + (b.pos.x > 0 ? -1.5 : 1.5), 0, b.pos.z);
    // (the finger goes down where the game itself gives the touch to the ball: its thought bubble is drawn in front of
    // everything and takes a touch, "show me", #134; a low wide one beside the ball can have it over the ball)
    let spot = ballSpot(H, b);
    if (!spot) { a.pos.set(b.pos.x + (b.pos.x > 0 ? -2.6 : 2.6), 0, b.pos.z - 0.6); spot = ballSpot(H, b); }
    const p0 = b.pos.clone(); let far = 0;
    const off = every(() => { far = Math.max(far, Math.hypot(b.pos.x - p0.x, b.pos.z - p0.z)); });
    if (spot) flick(H, ...spot, 0, -80, 6, 42); // (a long flick up the screen: a short one is a short throw)
    const thrown = { aim: !!spot, thrown: b.thrown, by: b.claimedBy === a, st: a.state };
    note('…a flick on the ball in the park throws it, and the one that wished for it runs after it', thrown.aim && thrown.thrown && thrown.by, { seed, thrown });
    const back = thrown.thrown && until(() => !b.thrown && !b.carrier && a.state !== 'carry', 60);
    off();
    note('…it flies away into the park, comes back, and the wish is done', back && far > G.world.bounds.rz * 0.6 && W.done === wd + 1, { seed, back, far: r2(far), depth: r2(2 * G.world.bounds.rz), done: W.done - wd });
  }

  // ---- brushing teeth (#44): a toothbrush wish beckons the close-up; rubbing with the brush foams, then a sparkling grin
  // (smoke.mjs 342–357)
  {
    const { G, a, W, V, step } = await park(seed);
    a.stop(); a.setState('idle'); endWishes(G); W.start(a, 'teeth');
    const wd = W.done;
    note('teeth: a toothbrush wish makes the close-up button beckon, for that dinosaur', G.hud.cats.visit.classList.contains('want') && G.visitCandidate() === a,
      { seed, want: G.hud.cats.visit.classList.contains('want'), cand: G.visitCandidate()?.data.sp });
    G.hud._cat('visit');
    note('…in the close-up the clean & heal pocket is open and its toothbrush beckons', G.mode === 'visit' && G.hud.open === 'care' && !!G.hud.tray.querySelector('.item.want[data-id=brush]'),
      { seed, mode: G.mode, open: G.hud.open, row: G.mode === 'visit' ? row(G) : null });
    G.hud._use('brush');
    const had = !!V.brush; let foam = 0;
    for (let i = 0; i < 600 && V.brush; i++) { V.rubbing(2, 0.05); step(0.05); foam = Math.max(foam, V.brush?.foam ?? foam); }
    note('…rubbing with the brush: foam, a sparkling grin, and the wish is done', had && !V.brush && foam > 0.9 && V.grinT > 0 && W.done === wd + 1, { seed, had, foam: r2(foam), grin: r2(V.grinT), done: W.done - wd });
  }
}

// ---- the tricks (#46, #71, #83) in the close-up (smoke.mjs 358–437)
for (const seed of SEEDS) {
  const { G, a, W, V, until, step } = await park(seed);
  G.hud._cat('visit');
  const inVisit = G.mode === 'visit' && V.actor === a;

  // tricks (#46): the pictures always work; a trick wish is done by its picture; a loop or a stroke down does them too
  W.start(a, 'trick', 'sit');
  let wd = W.done;
  G.hud.refreshTray?.();
  {
    const k = V.plays().filter((x) => x !== 'catch' && x !== 'brush');
    const ok = inVisit && G.hud.open === 'play' && k.length >= 4 && k.slice(1, 4).join() === 'sit,spin,speak' && ['paw', 'bow', 'roll'].includes(k[0]) && k.slice(4).every((x) => a.data.tricks.includes(x))
      && k.every((x) => has(G, `.item.play[data-id=${x}]`)) && has(G, '.item.play.want[data-id=sit]');
    note('tricks: the play pocket opens by itself, it has its own tricks (paw or bow or roll, sit, spin and speak), and the wished one beckons', ok, { seed, sp: a.data.sp, inVisit, open: G.hud.open, k, row: row(G) });
  }
  G.hud._use('paw');
  const paw = V.trickNow?.kind;
  G.hud._use('sit');
  note('…another picture during a trick switches to it', !!paw && paw !== 'sit' && V.trickNow?.kind === 'sit', { seed, paw, now: V.trickNow?.kind });
  const sat = until(() => !V.trickNow, 30);
  note('…the sit is done and so is the wish', sat && W.done === wd + 1 && !W.of(a), { seed, sat, done: W.done - wd });
  {
    const g = (pts, onDino) => { const Hh = innerHeight, P = { kind: onDino ? 'dino' : null, actor: onDino ? V.actor : null, t0: performance.now() - 500, path: pts.map(([x, y]) => ({ x: x * Hh, y: y * Hh })) }; const r = G._trickGesture(P); const k = V.trickNow?.kind ?? null; V.trickNow = null; return r ? k : null; };
    const loop = Array.from({ length: 30 }, (_, i) => [0.5 + 0.15 * Math.cos(i / 29 * 7), 0.5 + 0.15 * Math.sin(i / 29 * 7)]);
    const down = Array.from({ length: 8 }, (_, i) => [0.5, 0.3 + i * 0.04]);
    const rub = Array.from({ length: 30 }, (_, i) => [0.5 + (i % 2 ? 0.05 : -0.05), 0.5 + 0.005 * i]);
    const up = [...down].reverse();
    const got = { loop: g(loop, false), down: g(down, true), up: g(up, true), rub: g(rub, true), downOff: g(down, false), upOff: g(up, false), loopOn: g(loop, true) };
    note('…a circle drawn anywhere is a spin, a stroke down over it a sit; a stroke up over it is petting, not a trick (speak has no gesture, #71); a rub, a stroke elsewhere or circles stroked on it neither',
      got.loop === 'spin' && got.down === 'sit' && got.up === null && got.rub === null && got.downOff === null && got.upOff === null && got.loopOn === null, { seed, got });
  }
  // speak (#71): its picture makes it call out (its own voice, sound waves), and a wish for it is done that way
  endWishes(G); W.start(a, 'trick', 'speak'); wd = W.done;
  let waves = 0, voice = [];
  const c0 = G.fx.calls, v0 = G.audio.voice;
  G.fx.calls = function (...x) { waves++; return c0.apply(this, x); };
  G.audio.voice = function (...x) { voice.push(x[2]); return v0.apply(this, x); };
  note('…speak: a mouth with sound waves in the play pocket, and it beckons for its wish', has(G, '.item.play.want[data-id=speak]'), { seed, row: row(G) });
  G.hud._use('speak');
  const called = until(() => V.trickNow?.kind === 'speak' && V.trickNow.called, 10);
  const spoke = called && until(() => !V.trickNow, 20);
  G.fx.calls = c0; G.audio.voice = v0;
  note('…it calls out loudly, sound waves roll out of its mouth, and the wish is done', spoke && waves >= 3 && voice.includes('call') && W.done === wd + 1, { seed, called, waves, voice, done: W.done - wd });
  // a trick takes its time: held long enough to be seen (#83)
  {
    V.trick('paw');
    const kind = V.trickNow?.kind, t0 = G.time, over = until(() => !V.trickNow, 30);
    note('…a trick takes its time (paw 4.4 s of game time, held long enough to be seen: #83)', !!kind && over && G.time - t0 > 4, { seed, kind, secs: r2(G.time - t0) });
  }
  // the camera steps back for a trick, calmly (owner, #83: "as long as it does not shake or move too fast"): a spring that
  // sets off gently, no faster than 4.5 m/s of game time (the old ease: 6–8 m/s in the first frame) and never back and
  // forth. (Sampled every step of 1/60 s: the browser sampled each drawn frame at fast=8, a few steps apart; the spring is
  // exact for any step, so this is its true speed.)
  {
    const settled = until(() => !V.trickNow && G.world._camV.length() < 0.01, 20);
    const Wd = G.world, p0 = Wd.camPos.clone(), t0 = G.time;
    let last = { p: p0.clone(), t: t0 }, prev = null, vmax = 0, rev = 0;
    V.trick('sit');
    until(() => {
      const p = Wd.camPos.clone(), t = G.time;
      if (t > last.t) { const v = p.clone().sub(last.p).divideScalar(t - last.t); vmax = Math.max(vmax, v.length()); if (prev && v.length() > 0.05 && prev.length() > 0.05 && v.dot(prev) < 0) rev++; prev = v; }
      last = { p, t };
      return !V.trickNow && t - t0 >= 1;
    }, 20);
    const calm = { settled, vmax: r2(vmax), rev, moved: r2(Wd.camPos.distanceTo(p0)) };
    note('…and the camera steps back for it calmly: no faster than 4.5 m/s, never back and forth (#83)', settled && calm.vmax > 0.2 && calm.vmax < 4.5 && calm.rev === 0, { seed, calm });
  }
  // a species that does another trick: its wish, its picture and the chest tap are that trick, never a paw it cannot give
  // (G.idle = 0: a close-up nobody touches for 45 s of game time closes by itself; a child's tap on the chest is a touch)
  {
    G.idle = 0; endWishes(G);
    const spec = a.spec;
    a.spec = { ...a.spec, tricks: ['roll', 'sit'] };
    W.start(a, 'trick', 'paw'); wd = W.done; G.hud.openPocket('play');
    const w = W.of(a);
    note('…a species that rolls over instead: a wish for a paw becomes its own trick, its picture is in the bubble, the play pocket has it (no paw) and it beckons',
      w?.item === 'roll' && w.icon === G.icon('roll') && !has(G, '.item.play[data-id=paw]') && has(G, '.item.play.want[data-id=roll]'), { seed, w: w?.item, row: row(G) });
    G.idle = 0;
    let rolled = false;
    const did0 = W.did;
    W.did = function (x, k, i) { const r = did0.call(this, x, k, i); if (k === 'trick' && i === 'roll' && r) rolled = true; return r; };
    V.tap(1);
    const rolls = until(() => V.trickNow?.kind === 'roll', 10);
    const over = rolls && until(() => !V.trickNow, 20);
    note('…a tap on its chest rolls it over, and that is the wish done', over && rolled && W.done === wd + 1, { seed, rolls, over, rolled, done: W.done - wd });
    W.did = did0; a.spec = spec;
  }
  G.hud.closeTray(); G.hud.closeTray();
  until(() => !G.growShow, 60); // (a trick wish can be the one that makes it grow up: that show freezes it and zooms in, rightly)
  note('…and the visit ends', G.mode === 'play' && !a.frozen && !G.zone, { seed, mode: G.mode, frozen: a.frozen, zone: !!G.zone });
  void step;
}

// #83: the tricks are big, every species its own. Measured on a model of every species (baby and grown-up) at the trick's
// peak: the paw goes up more than a leg's length, sitting drops the hips and tips the body up with the head held high; the
// T. rex bows (tail up, head down), the Ankylosaurus rolls onto its back. (No randomness: once, not per seed.)
{
  const { DinoModel } = await import('../../src/dino/model.js'), { SPECIES_IDS, SPECIES } = await import('../../src/dino/species.js'), { tricksOf } = await import('../../src/dino/tricks.js');
  const bad = [], V3 = (await import('../../src/three.js')).Vector3;
  for (const id of SPECIES_IDS) for (const st of [0, 2]) {
    const m = new DinoModel(id, { seed: 3 }, st), w = (b) => b.getWorldPosition(new V3());
    const settle = (set) => { for (const k in m.pose) m.pose[k] = 0; set(m.pose); for (let i = 0; i < 150; i++) m.update(1 / 60); m.group.updateMatrixWorld(true); };
    settle(() => {});
    const P = m.pawPose, L = m.legs.find((l) => l.kind === (P.leg === 'arm' ? 'fore' : P.leg) && l.side === P.side), len = L.L.reduce((x, y) => x + y, 0) * m.scale;
    const r = { foot: w(L.footBone).y, hip: w(m.B.hips).y, head: w(m.B.head).y, tail: w(m.tail[m.tail.length - 1]).y, ch: w(m.B.chest), hp: w(m.B.hips) };
    const tilt = (c, h) => Math.atan2(c.y - h.y, Math.hypot(c.x - h.x, c.z - h.z));
    const kinds = tricksOf(SPECIES[id]), n = id + st;
    if (kinds.includes('paw')) { settle((Q) => { Q.paw = 1; }); const up = (w(L.footBone).y - r.foot) / len; if (up < 1) bad.push(n + ' paw up ' + up.toFixed(2)); }
    settle((Q) => { Q.sitUp = 1; });
    const drop = (r.hip - w(m.B.hips).y) / r.hip, tip = tilt(w(m.B.chest), w(m.B.hips)) - tilt(r.ch, r.hp), head = w(m.B.head).y / r.head;
    if (drop < 0.4 || tip < 0.6 || head < 0.75) bad.push(n + ' sit ' + [drop, tip, head].map((x) => x.toFixed(2)));
    if (kinds.includes('roll')) { settle((Q) => { Q.roll = 1; }); const up = new V3(0, 1, 0).applyQuaternion(m.inner.getWorldQuaternion(m.inner.quaternion.clone())).y; if (up > -0.5) bad.push(n + ' roll ' + up.toFixed(2)); }
    if (kinds.includes('bow')) { settle((Q) => { Q.bodyPitch = -(SPECIES[id].bow ?? 0.55); Q.tailLift = 1; }); const tail = (w(m.tail[m.tail.length - 1]).y - r.tail) / r.hip, hd = (r.head - w(m.B.head).y) / r.hip; if (tail < 0.4 || hd < 0.3) bad.push(n + ' bow ' + [tail, hd].map((x) => x.toFixed(2))); }
    if (kinds.includes('paw') === (kinds.includes('bow') || kinds.includes('roll'))) bad.push(n + ' has ' + kinds);
    m.dispose();
  }
  check(`…the tricks are big (#83): a paw goes up more than a leg's length, a sit drops the hips and tips the body up, head high; the T. rex bows, the Ankylosaurus rolls over (${SPECIES_IDS.length} species × 2 stages)`, !bad.length, { bad });
}

for (const [name, r] of rows) check(`${name} (${r.n} seeds)`, r.n === SEEDS.length && !r.bad.length, r.bad.length ? { bad: r.bad.slice(0, 2) } : { seen: r.seen }); // (V=1: what every seed saw)
