// Shared by the node tests of the gift ladder's later rungs (gifts-*.test.mjs, block3-*.test.mjs; #184): the browser
// steps were tools/smoke-gifts.mjs, smoke-gifts3.mjs and smoke-block3.mjs, which keep only what needs a browser (the
// pictures in the pockets, a phone's layout). Here: a park of its own (the stage the browser steps set up by hand), a tap
// through the game's own touch, a poke at a decoration, and the page's errors.
import { makeGame } from './harness.mjs';

// the gifts of each block (as in the browser modules)
export const GIFT_OUTFITS = { duckhat: 'hat', mask: 'eyes', balloon: 'neck', umbrellahat: 'hat', clownnose: 'eyes' };
export const GIFT_TOYS = ['sprinkler', 'hulahoop'];
export const GIFT_DECOR = ['rocket', 'slide', 'crystals', 'cactus'];
export const GIFT_OUTFITS2 = { backpack: 'neck', toadstool: 'hat', moustache: 'eyes', fairylights: 'neck', hardhat: 'hat' };
export const GIFT_TOYS2 = ['bowling', 'ballpit'];
export const GIFT_DECOR2 = ['hotairballoon', 'conch', 'carousel', 'lighthouse', 'digger'];
export const GIFT_OUTFITS3 = { skigoggles: 'eyes', tutu: 'neck', knight: 'hat' };
export const GIFT_DECOR3 = ['treasure', 'snowglobe'];
export const WAVE3 = ['skigoggles', 'island', 'tutu', 'treasure', 'knight', 'snowglobe'];
export const BLOCK3_OUTFITS = { beanie: 'hat', snorkel: 'eyes', firehelmet: 'hat', sombrero: 'hat', swimring: 'neck', unicorn: 'hat' };
export const BLOCK3_DECOR = ['sunflowers', 'fountain', 'train', 'minivolcano'];

/** The seeds a test loops over: SEEDS=10 (how many, default `n`) and SEED=1 (the first). */
export const seeds = (n = 3) => Array.from({ length: +process.env.SEEDS || n }, (_, i) => (+process.env.SEED || 1) + i);

/**
 * The page's errors (console.error, but not the icons that cannot render in node). Call once per file: it wraps
 * console.error for good (hushConsole's job too).
 */
export function pageErrors() {
  const errs = [], e0 = console.error;
  console.error = (...x) => { if (/icon render failed/.test(String(x[0]))) return; errs.push(x.map((v) => (v?.stack ?? String(v)).split('\n')[0]).join(' ')); e0(...x); };
  console.warn = () => {};
  return errs;
}

/**
 * A park for the gift steps: a scenario (play-together: a grown-up T. rex, a kid Triceratops and a baby Stegosaurus), its
 * gifts unlocked, no decorations, and the stage the browser steps set by hand: no gift box, no wishes, no ouches, no games
 * of their own, nobody plays by itself. Returns the harness's game, the steps' own helpers, and `before`: what the
 * wardrobe and the pockets held before the unlock (outfits, toys, decor).
 */
export async function giftPark({ scenario = 'play-together', seed = 1, unlock = [], params = 'calm=weather,games,favourites&still=0' } = {}) {
  const H = await makeGame({ scenario, seed, params });
  const { G } = H, I = G.items;
  H.settle();
  G._checkMeter = () => {}; G.save.settings.ouch = false; G.wishes.off = true; [...G.wishes.list].forEach((w) => G.wishes._end(w, false, true));
  const before = { outfits: [...G.outfitsOwned], toys: [...G.toysOwned], decor: [...G.decorOwned] }; // (what the pockets held before `unlock`)
  G.save.unlocked.push(...unlock);
  G.decor.load([]); G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  H.step(0.5); // (a moment of play first, as on the page: the camera only takes its place in a step, and a spot aimed before that was nowhere)
  const V = G.camera.position.constructor;
  // (every wish that ends is written down: { w, paid } where paid means he did it, and the wish paid its star)
  const ends = [], end0 = G.wishes._end;
  G.wishes._end = function (w, byChild, silent) { ends.push({ w, paid: !!byChild }); return end0.call(this, w, byChild, silent); };
  const g = {
    ends,
    /** A wish of this one for this toy (wishes stay off otherwise); returns it. wishPaid(w): it ended paid (he brought the toy). */
    wish(sp, item) { G.wishes.off = false; const w = G.wishes.start(g.by(sp), 'play', item); G.wishes.off = true; return w; },
    paid: 0,
    wishPaid: (w) => ends.some((e) => e.w === w && e.paid),
    /** Nothing out, nobody frozen or busy, no free star waiting, nobody off to play by itself. */
    quiet() {
      I.clear(); I.drumT = I.kiteT = I.bigT = I.sandT = I.hoopT = 1e9; G.freeStarT = 0; G.idle = 0;
      for (const a of G.actors) { a.frozen = false; a.data.ouch = null; a.stop(); if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; a.setState('idle'); a.idleFor = 30; a.cool.play = 0; a.cool.fav = 1e9; a.cool.tramp = 1e9; }
    },
    by: (sp) => G.actors.find((a) => a.data.sp === sp),
    /**
     * Only these are free; the others stand still at the back corners (frozen: not free for anything). Then a few frames,
     * as the page draws between two of the browser's calls: their models stand where they were put (a tap aimed at once
     * found the one that had just played there, in its old place).
     */
    only(...sp) { const B = G.world.bounds; let k = 0; for (const a of G.actors) { a.frozen = !sp.includes(a.data.sp); if (a.frozen) { a.stop(); a.setState('idle'); a.pos.set((k++ ? 1 : -1) * B.rx * 0.85, 0, -B.rz * 0.85); } } H.step(0.05); },
    /** The screen point of a world point. */
    screen: (p) => H.xy(p),
    /** A tap through the game's own touch at a world point (Game's pointer handlers pick what is there); returns what Items.pick saw there. */
    tap(p) {
      const [x, y] = H.xy(p), it = I.pick(G._ray(x, y));
      H.ev('pointerdown', x, y, 81); H.ev('pointerup', x, y, 81);
      return it?.kind ?? null;
    },
    /** A park spot (fractions of the park's half-width and half-depth). */
    at: (fx, fz) => { const B = G.world.bounds; return new V(fx * B.rx, 0, fz * B.rz); },
    /** Put decorations out from the places pocket, each dropped at its spot (fractions of the park) as a finger would; returns { bad, items, off: those not where the finger let go }. */
    place(spots) {
      const bad = [], items = {}, off = [];
      for (const [id, [u, v]] of Object.entries(spots)) {
        try { const [x, y] = H.xy(g.at(u, v)); G.usePlace(id, x, y); } catch (e) { bad.push(id + ': ' + e.message); }
        const it = items[id] = G.decor.list.find((o) => o.id === id);
        if (it && Math.hypot(it.u - u, it.v - v) > 0.02) off.push([id, r2(it.u), r2(it.v)]); // (it stands where the finger let go)
      }
      return { bad, items, off };
    },
    /**
     * A dinosaur standing in front of world point p (seen from the camera) steps aside, as a child's finger would find the
     * thing behind it: 2.2 m away from `from` (the thing's foot), or round it where the fence stops that (near the fence
     * the straight way out was clamped back in front of it). Returns who moved.
     */
    aside(p, from = p) {
      const moved = [];
      for (let k = 0; k < 6; k++) {
        const ray = G._ray(...H.xy(p)), a = G._pickActor(ray); if (!a) break;
        moved.push(a.data.sp);
        const d = a.pos.clone().sub(from).setY(0); if (d.lengthSq() < 0.01) d.set(1, 0, 0);
        d.setLength(2.2);
        for (let i = 0; i < 8; i++) {
          a.pos.copy(G.world.clamp(from.clone().setY(0).add(d.clone().applyAxisAngle(new V(0, 1, 0), (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.8)), a.radius));
          a.model.group.position.copy(a.pos); a.model.group.updateMatrixWorld(true);
          if (G._pickActor(ray, [a]) !== a) break;
        }
      }
      return moved;
    },
    /**
     * A tap on a decoration: a dinosaur standing in front of it is moved aside first (as a child's finger would find it),
     * then the touch's own pick must find it; then it is poked. Returns whether the pick found it; stars paid add up in g.paid.
     */
    poke(it) {
      const p = it.pos.clone().setY(it.obj.userData.pickY ?? 0.5);
      g.aside(p, it.pos);
      const hit = G.decor.pick(G._ray(...H.xy(p))) === it, st = G.save.stars;
      G.decor.poke(it);
      g.paid += G.save.stars - st;
      return hit;
    },
  };
  return { ...H, I, V, g, before };
}

/** A round number for the reports. */
export const r2 = (x) => (x == null ? x : +(+x).toFixed(2));

const SRC = new URL('../../src/', import.meta.url);
/** The game's own modules (the same instances the game uses; after a game is made: they need its page). */
export const gameModule = (p) => import(new URL(p, SRC).href);

/**
 * Every outfit of O ({ id: slot }) on every species at every stage (baby, kid, grown-up; each model built once, every
 * outfit tried on it): in the catalogue under its slot, something on, every part a number, and `extra(id, model)` (throws
 * what is wrong). Then on the dinosaurs of `G` (their own models), put back as they were. Returns { n, species, bad }.
 */
export async function fitOutfits(G, O, extra = () => {}) {
  const { DinoModel } = await gameModule('dino/model.js'), { SPECIES_IDS } = await gameModule('dino/species.js'), { applyOutfit, OUTFITS } = await gameModule('dino/outfits.js');
  const V = G.camera.position.constructor, bad = [];
  let n = 0;
  for (const sp of SPECIES_IDS) for (const st of [0, 1, 2]) {
    const m = new DinoModel(sp, { seed: 5 }, st);
    for (const [id, slot] of Object.entries(O)) {
      try {
        if (OUTFITS[id]?.slot !== slot) throw new Error('not in the catalogue as ' + slot);
        applyOutfit(m, { hat: null, eyes: null, neck: null, [slot]: id });
        for (let i = 0; i < 3; i++) m.update(1 / 30);
        m.group.updateMatrixWorld(true);
        let ok = m.attachments.length > 0;
        for (const a of m.attachments) a.traverse((c) => { if (c.isMesh) { const p = c.getWorldPosition(new V()); if (!Number.isFinite(p.x + p.y + p.z)) ok = false; } });
        if (!ok) throw new Error('nothing on it, or not a number');
        extra(id, m);
        n++;
      } catch (e) { bad.push(sp + st + '/' + id + ': ' + e.message); }
    }
    m.dispose();
  }
  for (const a of G.actors) {
    const before = { ...a.data.outfit };
    for (const [id, slot] of Object.entries(O)) { try { a.data.outfit = { ...before, [slot]: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { bad.push('here ' + a.data.sp + '/' + id + ': ' + e.message); } }
    a.data.outfit = before; applyOutfit(a.model, before);
  }
  return { n, species: SPECIES_IDS.length, bad };
}
