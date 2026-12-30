// Spot the difference's paintings (#171; the owner's play test 2: "the diversity in the differences is too small; far more
// diversity in the paintings, not always the same paintings, else it becomes boring; keep him engaged"). A painting is a
// little scene drawn flat from parts, from a seeded recipe: a place (the park's six themes: their sky, hills, ground and
// plants), a time of day (morning, day, evening, night with the moon and stars), the weather (clouds, a rainbow, snow), a
// layout (the horizon high or low, a path or none, things scattered, never the same grid) and many kinds of things:
// trees, pines, palms, bushes, rocks, flowers, mushrooms, a pond with a duck, a nest with eggs, an egg, a ball, a present,
// a sandcastle, a bucket, a beach umbrella, shells, a snowman, an igloo, a cactus, butterflies, birds, a kite, balloons,
// a hot-air balloon, clouds, the sun or the moon; and two to four dinosaurs of any kind in a pose (posed 3-D models
// rendered flat: his own in what he gave them to wear, the others plain, babies and grown-ups).
//
// The differences (`deal`): something missing (or added: the same to a child), a different colour (a big clear change,
// never a shade), a different thing (a flower becomes a mushroom, a dinosaur another kind, the sun the moon), a hat on a
// dinosaur or a snowman or not, a dinosaur (a duck, a bird) facing the other way, big and small, a number of things (3 eggs
// and 2), a thing moved. Each has a difficulty (kind + size of the thing); a rung of the ladder allows up to some
// difficulty and keeps most of them easy. Every difference's hit circle (round what changes, at least 0.13 of the
// picture's short side) keeps clear of every other one, nothing is drawn over a difference, and they are spread across
// the picture (one per third first). All of this is checked on a square picture: a wider or taller one only spreads the
// things further apart (sizes go with the short side, places with the width and the height).
import * as THREE from '../../three.js';
import { THEMES, THEME_IDS } from '../../world/world.js';
import { DinoModel, PICTURE } from '../../dino/model.js';
import { applyOutfit } from '../../dino/outfits.js';
import { seeded } from './jigsaw-pic.js';

export const RECENT = 10; // paintings remembered (the record): none of these comes back
export const MIN_R = 0.13; // a hit circle's radius at least, in the picture's short side (64 px across on a small phone)
export const MIN_PX = 32; // …and never under this many px
export const GAP = 0.04; // between two hit circles (short sides): a finger never counts for two

/**
 * The ladder (his level, skill.js; #194, the levels work #189: notes/games/pt3/levels.md 3.3), one field per knob:
 *   n         how many differences
 *   kinds     the kinds of difference it may use (KIND_D)
 *   maxD      the hardest allowed (kind + size of the thing: KIND_D + SIZE_D)
 *   small     how many may be about small things (at most), minSmall (at least)
 *   easy      how many of them stay easy (difficulty ≤ 1)
 *   fill      how many other things fill the painting
 *   dinos     the dinosaurs in it: this many, or one more (half the time)
 *   hit       the hit circle's size (× today's: smaller only on the new rungs at the top; never under MIN_PX px)
 * Rungs 1–7 are the ladder of before #194 (its rungs 0–6, knob for knob: an old level keeps its difficulty, OLD_TO_NEW),
 * rung 0 is new below it (two big ones), rungs 8–12 new above it (a grown-up's).
 */
const OLD_KINDS = ['gone', 'colour', 'hat', 'swap', 'size', 'flip', 'count', 'moved'];
const SHADE = [...OLD_KINDS, 'shade'], DETAIL = [...SHADE, 'detail'];
export const RUNGS = [
  { n: 2, kinds: OLD_KINDS, maxD: 0, small: 0, minSmall: 0, easy: 2, fill: 6, dinos: 2, hit: 1 },
  { n: 3, kinds: OLD_KINDS, maxD: 0, small: 0, minSmall: 0, easy: 3, fill: 7, dinos: 2, hit: 1 },
  { n: 3, kinds: OLD_KINDS, maxD: 1, small: 0, minSmall: 0, easy: 3, fill: 8, dinos: 2, hit: 1 },
  { n: 4, kinds: OLD_KINDS, maxD: 2, small: 1, minSmall: 0, easy: 3, fill: 8, dinos: 3, hit: 1 },
  { n: 4, kinds: OLD_KINDS, maxD: 2, small: 1, minSmall: 1, easy: 2, fill: 9, dinos: 3, hit: 1 },
  { n: 5, kinds: OLD_KINDS, maxD: 3, small: 2, minSmall: 1, easy: 2, fill: 9, dinos: 3, hit: 1 },
  { n: 5, kinds: OLD_KINDS, maxD: 4, small: 2, minSmall: 1, easy: 2, fill: 10, dinos: 3, hit: 1 },
  { n: 6, kinds: OLD_KINDS, maxD: 4, small: 3, minSmall: 2, easy: 2, fill: 10, dinos: 3, hit: 1 },
  { n: 7, kinds: OLD_KINDS, maxD: 4, small: 3, minSmall: 2, easy: 2, fill: 12, dinos: 3, hit: 0.9 },
  { n: 7, kinds: SHADE, maxD: 5, small: 3, minSmall: 2, easy: 1, fill: 12, dinos: 3, hit: 0.9 },
  { n: 8, kinds: SHADE, maxD: 5, small: 4, minSmall: 4, easy: 1, fill: 12, dinos: 3, hit: 0.85 },
  { n: 8, kinds: DETAIL, maxD: 6, small: 4, minSmall: 4, easy: 1, fill: 13, dinos: 3, hit: 0.85 },
  { n: 10, kinds: DETAIL, maxD: 6, small: 7, minSmall: 6, easy: 0, fill: 14, dinos: 3, hit: 0.75 },
];
/** The rung an old record's level means (the ladder before #194 had rungs 0–6: one below them now). */
export const OLD_TO_NEW = [1, 2, 3, 4, 5, 6, 7];
// how hard a kind of difference is, and the size of the thing it is on (a missing tree is easier than a missing flower)
const KIND_D = { gone: 0, colour: 0, hat: 1, swap: 1, size: 1, flip: 2, count: 2, moved: 3, shade: 4, detail: 4 };
const SIZE_D = { big: 0, mid: 1, small: 2 };

const C = { red: '#ff4a4a', orange: '#ff9a2a', yellow: '#ffd83a', green: '#3fae4a', blue: '#3a8cff', purple: '#a35cff', pink: '#ff7ac0', white: '#ffffff', grey: '#9aa3ab', brown: '#a0703a' };
const ALL_PLACES = THEME_IDS;
/**
 * The things: h (height, short sides), ar (width ÷ height), layer (sky: behind; ground; air: in front), size class,
 * the differences it can take, colours (the first is its usual one), what it can turn into, where it is found, weight.
 */
const K = {
  tree: { h: 0.44, ar: 0.78, size: 'big', diffs: ['gone', 'colour', 'swap', 'size', 'count', 'shade'], col: [C.green, '#ff8a3d', '#ff8ac8', '#ffd23d'], swap: ['pine', 'palm'], places: ['valley', 'jungle', 'island', 'beach', 'desert'], w: 3 },
  pine: { h: 0.46, ar: 0.6, size: 'big', diffs: ['gone', 'swap', 'size'], swap: ['tree'], places: ['snow', 'valley', 'jungle'], w: 3 },
  palm: { h: 0.48, ar: 0.8, size: 'big', diffs: ['gone', 'swap', 'size'], swap: ['tree'], places: ['beach', 'island', 'desert', 'jungle'], w: 3 },
  bush: { h: 0.15, ar: 1.5, size: 'mid', diffs: ['gone', 'colour', 'swap', 'size', 'shade', 'detail'], col: [C.green, '#e0563a', '#f0b030'], swap: ['rock'], places: ALL_PLACES, w: 2 },
  rock: { h: 0.12, ar: 1.5, size: 'mid', diffs: ['gone', 'colour', 'swap', 'size', 'shade', 'detail'], col: [C.grey, C.purple, C.blue, '#ff8f8f'], swap: ['bush'], places: ALL_PLACES, w: 2 },
  flower: { h: 0.12, ar: 0.62, size: 'small', diffs: ['gone', 'colour', 'swap', 'moved', 'shade'], col: [C.red, C.yellow, C.purple, C.blue, C.orange], swap: ['mushroom'], places: ['valley', 'jungle', 'island', 'snow', 'desert'], w: 2 },
  flowers: { h: 0.11, ar: 1.5, size: 'mid', diffs: ['gone', 'colour', 'count', 'shade'], col: [C.pink, C.yellow, C.purple, C.blue, C.red], places: ['valley', 'jungle', 'island'], w: 2 },
  mushroom: { h: 0.12, ar: 0.9, size: 'small', diffs: ['gone', 'colour', 'swap', 'moved', 'shade'], col: [C.red, C.blue, C.yellow, C.purple], swap: ['flower'], places: ['valley', 'jungle', 'snow'], w: 2 },
  nest: { h: 0.1, ar: 1.6, size: 'mid', diffs: ['gone', 'colour', 'count', 'shade'], col: ['#fff3d6', '#7cc8ff', '#ff9ad0', C.yellow], places: ALL_PLACES, w: 1, unique: true },
  egg: { h: 0.13, ar: 0.75, size: 'mid', diffs: ['gone', 'colour', 'swap', 'size', 'moved', 'shade', 'detail'], col: ['#fff3d6', '#7cc8ff', '#ff9ad0', '#8ee07a'], swap: ['ball'], places: ALL_PLACES, w: 1 },
  pond: { h: 0.16, ar: 2.3, size: 'mid', diffs: ['gone', 'colour', 'flip', 'shade'], col: [C.yellow, C.pink, C.white, '#6ad05a'], places: ['valley', 'jungle', 'island'], w: 1, unique: true },
  ball: { h: 0.09, ar: 1, size: 'small', diffs: ['gone', 'colour', 'swap', 'moved', 'shade', 'detail'], col: [C.red, C.blue, C.yellow, C.green], swap: ['egg', 'present'], places: ALL_PLACES, w: 1 },
  present: { h: 0.1, ar: 1, size: 'small', diffs: ['gone', 'colour', 'swap', 'moved', 'shade', 'detail'], col: [C.red, C.blue, '#6ad05a', C.purple], swap: ['ball'], places: ALL_PLACES, w: 1 },
  castle: { h: 0.18, ar: 1.05, size: 'big', diffs: ['gone', 'size', 'count'], places: ['beach', 'island', 'desert'], w: 2, unique: true },
  bucket: { h: 0.09, ar: 0.9, size: 'small', diffs: ['gone', 'colour', 'swap', 'moved', 'shade'], col: [C.red, C.blue, C.yellow, C.green], swap: ['ball'], places: ['beach', 'island'], w: 1 },
  umbrella: { h: 0.3, ar: 0.95, size: 'big', diffs: ['gone', 'colour', 'size', 'shade'], col: [C.red, C.blue, C.yellow, C.green], places: ['beach', 'island'], w: 2 },
  shell: { h: 0.06, ar: 1.2, size: 'small', diffs: ['gone', 'colour', 'moved'], col: ['#ffb7a0', C.purple, C.yellow, C.blue], places: ['beach', 'island'], w: 1 },
  snowman: { h: 0.28, ar: 0.6, size: 'big', diffs: ['gone', 'size', 'hat'], places: ['snow'], w: 3 },
  igloo: { h: 0.16, ar: 1.55, size: 'big', diffs: ['gone', 'size'], places: ['snow'], w: 1, unique: true },
  cactus: { h: 0.26, ar: 0.72, size: 'big', diffs: ['gone', 'size', 'count', 'detail'], places: ['desert'], w: 3 },
  butterfly: { h: 0.07, ar: 1.3, lift: 0.12, size: 'small', diffs: ['gone', 'colour', 'moved', 'shade'], col: [C.pink, C.yellow, C.blue, C.orange], places: ['valley', 'jungle', 'island', 'desert'], w: 1, day: true },
  dino: { h: 0.27, ar: 1.35, size: 'big', diffs: ['gone', 'hat', 'flip', 'swap', 'size'], places: ALL_PLACES, w: 0 },
  sun: { layer: 'sky', h: 0.17, ar: 1, size: 'big', diffs: ['gone', 'colour', 'swap', 'shade', 'detail'], col: [C.yellow, C.orange, C.pink], swap: ['moon'], places: ALL_PLACES, w: 0, unique: true, day: true },
  moon: { layer: 'sky', h: 0.15, ar: 1, size: 'big', diffs: ['gone', 'swap'], swap: ['sun'], places: ALL_PLACES, w: 0, unique: true, night: true },
  cloud: { layer: 'sky', h: 0.11, ar: 2.1, size: 'mid', diffs: ['gone', 'size'], places: ALL_PLACES, w: 0 },
  kite: { layer: 'air', h: 0.18, ar: 0.65, size: 'mid', diffs: ['gone', 'colour', 'swap', 'moved', 'shade', 'detail'], col: [C.red, C.blue, C.yellow, C.purple], swap: ['balloons'], places: ['valley', 'beach', 'island', 'desert'], w: 1, day: true, unique: true },
  balloons: { layer: 'air', h: 0.25, ar: 0.62, size: 'mid', diffs: ['gone', 'colour', 'count', 'swap', 'shade', 'detail'], col: [C.red, C.blue, C.yellow, C.green, C.purple], swap: ['kite'], places: ALL_PLACES, w: 1, unique: true },
  bird: { layer: 'air', h: 0.07, ar: 1.3, size: 'small', diffs: ['gone', 'colour', 'flip', 'moved', 'shade'], col: [C.red, C.blue, C.yellow, C.orange], places: ALL_PLACES, w: 1, day: true },
  hotair: { layer: 'air', h: 0.24, ar: 0.75, size: 'big', diffs: ['gone', 'colour', 'size', 'shade', 'detail'], col: [C.red, C.blue, C.purple, C.orange], places: ALL_PLACES, w: 1, unique: true },
};
export const THINGS = Object.keys(K);
const HATS = ['party', 'crown', 'tophat', 'wizard', 'santahat', 'sombrero', 'toadstool', 'firehelmet']; // (tall or wide and bright: they show at a painting's size, on any dinosaur, on snow too)
const HAT_BIG = 2.6, HAT_MIN = 0.3, HAT_SEEN = 0.09; // (a hat drawn this much bigger than it is worn, and at least this share of the dinosaur's size: a long neck's small head wore a dot)
// ('sleep' lies in a wicker basket with "z z Z" over its head: lying with its legs tucked under, drawn flat without the
// park's ground, a T. rex or a Brachiosaurus looked as if it had no legs; the owner, play test 3: "sleep is good for the
// diversity, but make sure they look sleeping and not dead without legs: put them in a basket with zzz")
const POSES = ['happy', 'roar', 'sit', 'bow', 'eat', 'walk', 'trumpet', 'stomp', 'situp', 'look', 'paw', 'sleep'];
const TIMES = ['day', 'day', 'day', 'morning', 'evening', 'night'];
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

// ------------------------------------------------------------------ geometry
// A thing's place has two parts: a share of the picture (u of the width, a of the height) and an offset and size in
// short sides (U = min(W, H)): its middle is at (u·W + ox·U, a·H + oy·U), its half-size (hw·U, hh·U). The layout keeps
// every picture between 1.3 high : 1 and 1.7 wide : 1 (ASPECT), and the recipe checks the worst shape in that range for
// every pair of things (exactly: one of the ends, or where they line up), so no picture shape can make two hit circles
// overlap or put something over a difference.
export const ASPECT = { wide: 1.7, tall: 1.3 }; // (wider was mostly empty ground: things keep the short side's size)
/** A thing's place (see above). hz: the horizon (a share of H). */
function geo(it, hz) {
  const k = K[it.k], layer = k.layer ?? 'ground';
  if (layer === 'ground') {
    const p = 0.7 + 0.3 * it.v, h = it.s * p, w = h * it.ar, lift = (k.lift ?? 0) * p;
    return { u: it.u, a: hz + 0.04 + it.v * (0.93 - hz), ox: it.dx ?? 0, oy: -lift - h / 2, hw: w / 2, hh: h / 2, o: 1 + it.v };
  }
  const h = it.s, w = h * it.ar;
  return { u: it.u, a: hz * it.y, ox: it.dx ?? 0, oy: 0, hw: w / 2, hh: h / 2, o: layer === 'sky' ? 0 : 3 };
}
/** The part of a thing a difference changes (the pond: only its duck). */
function part(it, hz) {
  const q = geo(it, hz);
  if (it.k !== 'pond') return q;
  const dh = q.hh * 2 * 0.62, dx = q.ox - q.hw + q.hw * 2 * 0.68, top = q.oy - q.hh;
  return { ...q, ox: dx, hw: dh * 0.62, oy: top + dh * 0.54, hh: dh * 0.54 };
}
/** Two places of one thing (the same u and a: a thing's other version only moves, grows or turns into another). */
function union(qs) {
  if (qs.length === 1) return qs[0];
  const x0 = Math.min(...qs.map((q) => q.ox - q.hw)), x1 = Math.max(...qs.map((q) => q.ox + q.hw)), y0 = Math.min(...qs.map((q) => q.oy - q.hh)), y1 = Math.max(...qs.map((q) => q.oy + q.hh));
  return { ...qs[0], ox: (x0 + x1) / 2, oy: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, o: Math.max(...qs.map((q) => q.o)) };
}
/** A place in px. */
function px(q, W, H) {
  const U = Math.min(W, H), cx = q.u * W + q.ox * U, cy = q.a * H + q.oy * U;
  return { x0: cx - q.hw * U, x1: cx + q.hw * U, y0: cy - q.hh * U, y1: cy + q.hh * U, cx, cy };
}
/** A thing's box in px: { x0, x1, y0, y1 }. */
export function box(it, W, H, hz) { return px(geo(it, hz), W, H); }
/** What a difference changes, in both pictures (a place). */
const changeOf = (dif, it, hz) => union([it, dif.alt].filter(Boolean).map((x) => part(x, hz)));
/**
 * A hit circle's radius (short sides) round a change, at a rung's hit size k (#194: smaller on the top rungs; 1 below them,
 * where it is MIN_R or the circle round the change, as before): both shrink by k, but never under the change's own
 * half-size (a tap on the thing itself always counts). The differences are placed so these circles keep GAP between them
 * (circlesClear), on every picture shape; in px the circle is never under MIN_PX (spot).
 */
const hitRadius = (q, k = 1) => Math.max(MIN_R * k, Math.hypot(q.hw, q.hh) * 0.95 * k, Math.max(q.hw, q.hh) * 0.95);
/** A difference's hit circle (x, y, r) and its found ring (tight round the change: it never covers a neighbour still to find). */
export function spot(dif, scene, W, H) {
  const U = Math.min(W, H), q = changeOf(dif, scene.items[dif.i], scene.hz), b = px(q, W, H), half = Math.hypot(q.hw, q.hh) * U;
  return { x: b.cx, y: b.cy, r: Math.max(MIN_PX, hitRadius(q, scene.hit ?? 1) * U), ring: Math.max(14, half * 0.8 + 3) };
}
/**
 * The smallest gap between two places' middles over every allowed picture shape: { dx, dy } at that shape (in short
 * sides), for the widest and the tallest family (H = 1, W in 1…ASPECT.wide; W = 1, H in 1…ASPECT.tall). → [[|dx|, |dy|], …] candidates.
 */
function apart(p, q) {
  const du = p.u - q.u, dox = p.ox - q.ox, da = p.a - q.a, doy = p.oy - q.oy, out = [];
  const at = (lo, hi, k, c) => [lo, hi, ...(k ? [-c / k] : [])].filter((t) => t >= lo && t <= hi).map((t) => Math.abs(k * t + c));
  for (const dx of at(1, ASPECT.wide, du, dox)) out.push([dx, Math.abs(da + doy)]);
  for (const dy of at(1, ASPECT.tall, da, doy)) out.push([Math.abs(du + dox), dy]);
  return out;
}
const circlesClear = (p, q, k = 1) => apart(p, q).every(([dx, dy]) => Math.hypot(dx, dy) >= hitRadius(p, k) + hitRadius(q, k) + GAP);
const boxesClear = (p, q, m = 0.012) => apart(p, q).every(([dx, dy]) => dx >= p.hw + q.hw + m || dy >= p.hh + q.hh + m);
const inside = (q) => { const b = px(q, 1, 1); return b.x0 >= 0.01 && b.x1 <= 0.99 && b.y0 >= 0.01 && b.y1 <= 0.99; };
/** The drawing order: the sky, then the ground from the back, then the air (o), at the place's depth. */
const order = (q) => q.o;

// ------------------------------------------------------------------ the recipe
/**
 * A new painting and its differences for `rung` (pure). pool: [{ sp, seed, stage, outfit, own }] (every kind; his own first,
 * in what he gave them); recent: the last paintings' sigs (never again, and not the last one's place).
 * → { sig, seed, place, time, weather, hz, path, items: [thing…], diffs: [{ i, kind, side, alt, d, small }] }
 */
export function deal(rung, pool, recent = [], rnd = Math.random) {
  const last = recent[recent.length - 1]?.split(':')[0];
  // the place first, evenly and never the last one's; then paintings there until one works. (Drawing whole paintings and
  // keeping the first that worked favoured the places with the most things that can carry a difference: the snow came
  // twice as often as the others on the higher rungs, and after 40 tries the last one's place came back, #205.)
  const left = THEME_IDS.filter((p) => p !== last), places = [];
  while (left.length) places.push(left.splice(Math.floor(rnd() * left.length), 1)[0]);
  for (const place of places) {
    for (let k = 0; k < 60; k++) {
      const s = make(rung, pool, Math.floor(rnd() * 2 ** 31), place);
      if (s && !recent.includes(s.sig)) return s;
    }
  }
  // (nothing anywhere on this rung: a lower rung's painting, and it says so: the table counts its rings from the painting)
  for (let k = 0; ; k++) { const r = Math.max(0, rung - 1 - Math.floor(k / 20)), s = make(r, pool, Math.floor(rnd() * 2 ** 31)); if (s) { s.rung = r; return s; } }
}

function make(rung, pool, seed, at = null) {
  const R = RUNGS[Math.max(0, Math.min(RUNGS.length - 1, rung | 0))], rnd = seeded(seed), F = (a, b) => a + rnd() * (b - a);
  const p0 = pick(rnd, THEME_IDS), place = at ?? p0, time = pick(rnd, TIMES), night = time === 'night'; // (the draw is made either way: a seed paints the same picture)
  let weather = pick(rnd, ['clear', 'clouds', 'clouds', 'rainbow']);
  if (place === 'snow' && rnd() < 0.5) weather = 'snow';
  if (night && weather === 'rainbow') weather = 'clear';
  const hz = F(0.3, 0.4), sc = { seed, place, time, weather, hz, path: rnd() < 0.4 && place !== 'beach' ? F(0.2, 0.8) : null, items: [], diffs: [], hit: R.hit ?? 1 };
  const can = (k) => K[k].places.includes(place) && !(K[k].day && night) && !(K[k].night && !night);
  const kinds = THINGS.filter(can);
  // the dinosaurs: two to four (more on the higher rungs), one of his own half of the time; babies and grown-ups
  const own = pool.filter((p) => p.own), others = pool.filter((p) => !p.own);
  const nd = Math.min(pool.length, R.dinos + (rnd() < 0.5 ? 1 : 0)), cast = [];
  if (own.length && rnd() < 0.6) cast.push(pick(rnd, own));
  for (let t = 0; cast.length < nd && t < 60; t++) { const p = pick(rnd, rnd() < 0.25 && own.length ? own : others.length ? others : pool); if (!cast.some((c) => c.sp === p.sp)) cast.push(p); }
  // (asleep in its basket it takes its hat off, and a balloon or wings: they make its picture taller (a balloon two or
  // three times, wings half again), and the basket's front then hid most of a low head; never a hat difference on a
  // sleeper either: second and fourth reviews of play test 3)
  const TALL_NECK = ['balloon', 'wings'];
  const bedOutfit = (o) => (o && (o.hat || TALL_NECK.includes(o.neck)) ? { ...o, hat: null, neck: TALL_NECK.includes(o.neck) ? null : o.neck ?? null } : o);
  const dinos = cast.map((p) => { const d = { sp: p.sp, seed: p.own ? p.seed : 1 + Math.floor(rnd() * 6), stage: p.own ? (p.stage ?? 2) : rnd() < 0.3 ? 0 : 2, outfit: p.own ? p.outfit ?? null : null, own: !!p.own, pose: pick(rnd, POSES) }; if (d.pose === 'sleep') d.outfit = bedOutfit(d.outfit); return d; });
  const spare = pool.filter((p) => !cast.some((c) => c.sp === p.sp)); // (a dinosaur can turn into one of these)
  const thing = (k) => {
    const d = K[k], it = { k, s: d.h * F(0.92, 1.08), ar: d.ar, seed: Math.floor(rnd() * 2 ** 31), u: 0.5, v: 0.5, y: 0.5 };
    if (d.col) it.col = d.col[k === 'tree' || k === 'bush' || k === 'rock' || k === 'nest' || k === 'egg' || k === 'sun' ? 0 : Math.floor(rnd() * d.col.length)];
    if (k === 'tree') it.n = rnd() < 0.4 ? 5 : 0; // (apples)
    if (k === 'flowers') it.n = rnd() < 0.5 ? 3 : 4;
    if (k === 'nest') it.n = 3;
    if (k === 'balloons') it.n = 3;
    if (k === 'castle') it.n = 3; // (towers)
    if (k === 'cactus') it.n = 2; // (arms)
    if (k === 'snowman') it.hat = rnd() < 0.5;
    if (k === 'pond') it.duck = true;
    if (['dino', 'pond', 'bird', 'butterfly'].includes(k)) it.flip = rnd() < 0.5;
    if (k === 'dino') { it.d = dinos.shift(); if (it.d.stage === 0) it.s = 0.17 * F(0.95, 1.05); }
    return it;
  };
  // the change a difference makes to a thing (the other picture's version of it; null: not there)
  const alter = (it, kind) => {
    const a = { ...it };
    if (kind === 'gone') return it.k === 'pond' ? { ...a, duck: false } : null;
    if (kind === 'colour') { const cs = K[it.k].col.filter((c) => c !== it.col); a.col = pick(rnd, cs); return a; }
    if (kind === 'swap') {
      if (it.k === 'dino') { const p = pick(rnd, spare); a.d = { ...it.d, sp: p.sp, seed: p.own ? p.seed : 1 + Math.floor(rnd() * 6), outfit: p.own ? (it.d.pose === 'sleep' ? bedOutfit(p.outfit ?? null) : p.outfit ?? null) : null, own: !!p.own }; return a; }
      const k2 = pick(rnd, K[it.k].swap.filter(can)), d2 = K[k2];
      Object.assign(a, { k: k2, ar: d2.ar, col: d2.col ? (d2.col.includes(it.col) ? it.col : k2 === 'sun' || k2 === 'tree' ? d2.col[0] : d2.col[Math.floor(rnd() * d2.col.length)]) : undefined });
      if (k2 === 'balloons') a.n = 3;
      return a;
    }
    if (kind === 'hat') { if (it.k === 'snowman') a.hat = !it.hat; else { const o = it.d.outfit ?? {}; a.d = { ...it.d, outfit: o.hat ? { ...o, hat: null } : { ...o, hat: pick(rnd, HATS) } }; } return a; }
    if (kind === 'flip') { a.flip = !it.flip; return a; }
    if (kind === 'size') { a.s = it.s * 0.6; return a; }
    if (kind === 'count') { a.n = it.k === 'tree' ? 2 : it.n - 1; return a; }
    if (kind === 'moved') return a; // (placed below)
    if (kind === 'shade') { a.col = shade(it.col); a.col0 = it.col; return a; } // (the same colour, lighter or darker: col0, the colour it was, for what goes by it: the balloons' others)
    if (kind === 'detail') { a.det = true; return a; } // (a small part of it: berries, a stripe, a second ribbon, a smile: DRAW)
    return a;
  };
  const wants = (k, kind) => kind !== 'swap' || (k === 'dino' ? spare.length > 0 : K[k].swap.some(can)); // (a palm never turns into a tree in the snow)

  // 1. the differences: a kind each (a new kind while there are new ones), on a thing that can take it
  const used = new Set(), placed = [], diffItems = [];
  let small = 0, dinoDiffs = 0;
  const strips = (R.n === 2 ? [0, 2] : [0, 1, 2]).sort(() => rnd() - 0.5); // (two: the outer thirds, so they are not side by side)
  for (let j = 0; j < R.n; j++) {
    const maxD = j < R.easy ? Math.min(1, R.maxD) : R.maxD, mustSmall = R.minSmall - small >= R.n - j;
    const opts = [];
    for (const k of kinds) {
      if (K[k].unique && sc.items.some((it) => it.k === k)) continue;
      if (k === 'dino' && (!dinos.length || dinoDiffs >= 2)) continue;
      for (const kind of K[k].diffs) {
        if (!R.kinds.includes(kind) || !wants(k, kind)) continue;
        if (k === 'dino' && kind === 'hat' && dinos[0]?.pose === 'sleep') continue; // (asleep: no hat, above)
        const size = k === 'dino' ? (dinos[0]?.stage === 0 ? 'mid' : 'big') : K[k].size;
        if (kind === 'moved' && size === 'big') continue;
        const d = KIND_D[kind] + SIZE_D[size];
        if (d > maxD || (size === 'small' && small >= R.small) || (mustSmall && size !== 'small')) continue;
        opts.push({ k, kind, d, size });
      }
    }
    if (!opts.length) return null;
    const fresh = opts.filter((o) => !used.has(o.kind)), from = fresh.length ? fresh : opts;
    const kind = pick(rnd, [...new Set(from.map((o) => o.kind))]), o = pick(rnd, from.filter((x) => x.kind === kind));
    const it = thing(o.k), alt = alter(it, o.kind);
    const dif = { i: sc.items.length, kind: o.kind, side: rnd() < 0.5 ? 0 : 1, alt, d: o.d, small: o.size === 'small' };
    if (!placeDiff(sc, it, dif, j < 6 ? strips[j % 3] : null, placed, rnd)) return null; // (two a third, then anywhere: the top rungs' 7 to 10)
    sc.items.push(it); sc.diffs.push(dif); diffItems.push(it);
    used.add(o.kind); if (o.size === 'small') small++; if (o.k === 'dino') dinoDiffs++;
  }
  // 2. the rest of the painting: the other dinosaurs, a big plant or two, the sun or the moon, clouds, things of the place
  const fill = [];
  for (let i = dinos.length; i > 0; i--) fill.push('dino');
  const big = kinds.filter((k) => ['tree', 'pine', 'palm', 'cactus', 'umbrella', 'snowman'].includes(k));
  for (let i = 0; i < 1 + (rnd() < 0.6 ? 1 : 0); i++) if (big.length) fill.push(pick(rnd, big));
  const lamp = night ? 'moon' : 'sun';
  if (!sc.items.some((it) => it.k === 'sun' || it.k === 'moon') && !sc.diffs.some((d) => d.alt?.k === 'sun' || d.alt?.k === 'moon')) fill.push(lamp);
  for (let i = 0, n = weather === 'clouds' ? 3 : 1 + (rnd() < 0.5 ? 1 : 0); i < n; i++) fill.push('cloud');
  const bag = kinds.filter((k) => K[k].w > 0).flatMap((k) => Array(K[k].w).fill(k));
  for (let t = 0; fill.length < R.fill + cast.length && t < 40; t++) fill.push(pick(rnd, bag));
  for (const k of fill) {
    if (K[k].unique && (sc.items.some((it) => it.k === k) || sc.diffs.some((d) => d.alt?.k === k))) continue;
    const it = thing(k);
    if (placeFill(sc, it, placed, rnd)) sc.items.push(it);
  }
  if (pool.length && sc.items.filter((it) => it.k === 'dino').length < 2) return null; // (an empty pool: a painting without dinosaurs, when they cannot be drawn, drawn() above)
  const things = [...new Set(sc.items.map((it) => it.k))].sort();
  sc.things = things;
  sc.sig = `${place}:${time}:${sc.items.filter((it) => it.k === 'dino').map((it) => it.d.sp).sort().join('+')}:${things.join('.')}`;
  return sc;
}

const RANGE = { ground: null, sky: [0.22, 0.62], air: [0.35, 1.0] };
/** Where a thing could go: u across, v deep (ground) or y high (sky, air: a share of the horizon's height). */
function spotFor(it, strip, rnd) {
  const layer = K[it.k].layer ?? 'ground', hw = (it.s * it.ar) / 2 + 0.012;
  const lo = strip == null ? hw : Math.max(hw, strip / 3), hi = strip == null ? 1 - hw : Math.min(1 - hw, (strip + 1) / 3);
  it.u = lo + rnd() * Math.max(0, hi - lo);
  if (layer === 'ground') it.v = it.k === 'dino' || K[it.k].size === 'small' ? 0.25 + rnd() * 0.75 : rnd();
  else { const [a, b] = RANGE[layer]; it.y = a + rnd() * (b - a); }
}
function placeDiff(sc, it, dif, strip, placed, rnd) {
  for (let t = 0, n = sc.hit < 1 ? 300 : 80; t < n; t++) { // (the top rungs' 7 to 10 fill a picture: more places tried for each, #194)
    spotFor(it, strip, rnd);
    if (dif.alt) {
      for (const k of ['u', 'v', 'y']) dif.alt[k] = it[k];
      if (dif.kind === 'moved') { // (a step to one side: in short sides, so it is the same step on every picture shape)
        const w = it.s * it.ar * (K[it.k].layer ? 1 : 0.7 + 0.3 * it.v), dir = rnd() < 0.5 ? -1 : 1;
        dif.alt.dx = dir * (w + 0.04);
        if (!inside(geo(dif.alt, sc.hz))) dif.alt.dx = -dif.alt.dx;
      }
    }
    const qs = [it, dif.alt].filter(Boolean).map((x) => geo(x, sc.hz));
    if (!qs.every(inside)) continue;
    const me = { it, dif, cb: changeOf(dif, it, sc.hz), qs, o: Math.max(...qs.map(order)) };
    if (placed.every((p) => (!p.dif || circlesClear(me.cb, p.cb, sc.hit)) && clear(me, p))) { placed.push(me); return true; }
  }
  return false;
}
function placeFill(sc, it, placed, rnd) {
  for (let t = 0; t < 40; t++) {
    spotFor(it, null, rnd);
    const q = geo(it, sc.hz);
    if (!inside(q)) continue;
    const me = { it, qs: [q], o: order(q) };
    if (placed.every((p) => clear(me, p))) { placed.push(me); return true; }
  }
  return false;
}
/** Two things may share the painting: nothing drawn in front of a difference touches what it changes; others overlap a little at most. */
function clear(a, b) {
  for (const [p, q] of [[a, b], [b, a]]) {
    if (!p.dif) continue;
    if (q.dif || q.o >= p.o) { if (!q.qs.every((x) => boxesClear(x, p.cb))) return false; } // (a filler behind a difference may peek out from behind it…)
  }
  if (a.dif && b.dif) return true;
  const cover = (x, y) => { const X = px(x, 1, 1), Y = px(y, 1, 1); return Math.max(0, Math.min(X.x1, Y.x1) - Math.max(X.x0, Y.x0)) * Math.max(0, Math.min(X.y1, Y.y1) - Math.max(X.y0, Y.y0)); };
  const d = a.dif ? a : b.dif ? b : null, f = d === a ? b : a;
  if (d) return f.qs.every((x) => cover(x, d.cb) <= 0.15 * Math.min(x.hw * x.hh, d.cb.hw * d.cb.hh) * 4); // (…but only a little: what changes stays clear)
  for (const x of a.qs) for (const y of b.qs) if (cover(x, y) > 0.25 * Math.min(x.hw * x.hh, y.hw * y.hh) * 4) return false; // (on a square picture: how it looks)
  return true;
}

// ------------------------------------------------------------------ the dinosaurs: posed 3-D models, rendered flat
const sprites = new Map();
/**
 * One dinosaur in its pose, in one or more outfits (a hat on or off), all framed alike (the same camera and crop), so the
 * two pictures differ only by what changed. → [canvas…] (one per outfit) or null (not drawn: in neither picture; not
 * kept, so the next painting with it tries again).
 */
function dinoSprites(icons, d, outfits) {
  const key = `${d.sp}:${d.seed}:${d.stage}:${d.pose}|${outfits.map((o) => (o ? Object.entries(o).filter(([, v]) => v).sort().join(',') : '')).join('|')}`;
  if (sprites.has(key)) return sprites.get(key);
  let out = null;
  try {
    // a hat that is a difference must be plain to see: it changes at least HAT_SEEN of the picture's box, else bigger again
    const hats = outfits.map((o) => !!o?.hat), plain = hats.indexOf(false);
    for (let k = 0, grow = 1; k < 5; k++, grow *= 1.3) {
      out = render(icons, d, outfits, grow, key);
      if (!out || plain < 0 || !hats.some(Boolean) || k === 4) break;
      const seen = changed(out[plain], out[1 - plain]);
      if (seen >= HAT_SEEN) break;
    }
  } catch (e) { console.warn('spot the difference: a dinosaur not drawn', e); out = null; }
  if (sprites.size > 30) sprites.delete(sprites.keys().next().value);
  if (out) sprites.set(key, out);
  return out;
}
/**
 * The renders of one dinosaur's outfits (a pair: one camera for both), each through the icons' stale-picture guard (#183,
 * as the icons' own `_cached` and who is it's side views do): a picture with the same pixels as the last one drawn, which
 * was something else, is a stale copy (a tablet's GPU that silently drew nothing: the play test of 27 Dec 2026), and a
 * stale copy of the plain dinosaur would hide a hat difference. A failed one is drawn once more; failed twice, the whole
 * pair is null (one picture of a pair alone would be a wrong difference).
 */
function render(icons, d, outfits, grow, key) {
  const models = outfits.map((o) => {
    const m = new DinoModel(d.sp, { seed: d.seed }, d.stage, PICTURE);
    if (o && Object.values(o).some(Boolean)) applyOutfit(m, o);
    m.blinkT = 99;
    m.group.rotation.y = d.pose === 'walk' ? 1.35 : 1.0;
    for (let i = 0; i < 90; i++) m.labUpdate(d.pose, i / 60, 1 / 60);
    const hat = o?.hat ? m.attachments?.[0] : null;
    if (hat) {
      const big = (b) => { const v = b.getSize(new THREE.Vector3()); return Math.max(v.x, v.y, v.z); };
      hat.visible = false; m.group.updateMatrixWorld(true);
      const body = big(new THREE.Box3().setFromObject(m.group));
      hat.visible = true; hat.scale.multiplyScalar(HAT_BIG * grow); m.group.updateMatrixWorld(true);
      const now = big(new THREE.Box3().setFromObject(hat));
      if (now < HAT_MIN * grow * body) hat.scale.multiplyScalar((HAT_MIN * grow * body) / now);
    }
    m.group.updateMatrixWorld(true);
    return m;
  });
  const pts = [];
  for (const m of models) { const b = new THREE.Box3().setFromObject(m.group); for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); }
  icons._init(); const R = icons.renderer, n0 = icons.size; R.setSize(360, 360, false); // (drawn at the size asked, not the icons' 192 px stretched: review 2)
  const shot = (m, look) => {
    for (let k = 0; k < 2; k++) {
      icons.failed = false; icons._key = look;
      let c; try { c = icons.snapshot(m.group, { dir: [0.2, 0.18, 1], margin: 1.02, size: 360, pts }); } finally { icons._key = null; }
      if (!icons.failed) return c;
    }
    return null;
  };
  let cvs; try { cvs = models.map((m, i) => { const c = shot(m, `spot:${key}#${i}${outfits[i]?.hat ? '@' + grow.toFixed(3) : ''}`); m.dispose(); return c; }); } finally { R.setSize(n0, n0, false); }
  return cvs.every(Boolean) ? crop(cvs) : null;
}
/** How much of the picture's box b differs from a (a share; a thin long neck's box is mostly empty, so its hat must be bigger). */
function changed(a, b) {
  const w = a.width, h = a.height, A = a.getContext('2d').getImageData(0, 0, w, h).data, B = b.getContext('2d').getImageData(0, 0, w, h).data;
  let n = 0;
  for (let i = 0; i < A.length; i += 8) if (Math.abs(A[i + 3] - B[i + 3]) + Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 80) n++;
  return n / (A.length / 8);
}
/** The drawn part of several renders, the same crop for all. */
function crop(cvs) {
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (const cv of cvs) {
    const { width: w, height: h } = cv, d = cv.getContext('2d').getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  return cvs.map((cv) => { const c = document.createElement('canvas'); c.width = x1 - x0 + 2; c.height = y1 - y0 + 2; c.getContext('2d').drawImage(cv, x0, y0, c.width, c.height, 0, 0, c.width, c.height); return c; });
}
/** Render the dinosaurs of a painting (both pictures) before drawing it. */
/**
 * Every dinosaur of the painting was drawn, both of a hat's or a swap's pair too. A render that failed twice (a tablet's
 * GPU drawing nothing, #183) leaves a dinosaur out of both pictures: as a difference it was invisible and still had its
 * circle to tap (the review of #196). The game then deals a painting without dinosaurs.
 */
export function drawn(scene) {
  return scene.items.every((it, i) => {
    if (it.k !== 'dino') return true;
    const sp = scene.sprites?.[i], d = scene.diffs.find((x) => x.i === i);
    return !!sp?.[0] && (!d?.alt?.d || (d.alt.d.sp === it.d.sp && d.alt.d.outfit === it.d.outfit) || !!sp[1]);
  });
}

export function prepare(scene, icons) {
  scene.sprites = scene.items.map((it, i) => {
    if (it.k !== 'dino') return null;
    const dif = scene.diffs.find((d) => d.i === i), alt = dif?.alt;
    const vs = [it.d];
    if (alt?.d && (alt.d.sp !== it.d.sp || alt.d.outfit !== it.d.outfit)) vs.push(alt.d);
    if (vs.length === 2 && vs[0].sp !== vs[1].sp) return [dinoSprites(icons, vs[0], [vs[0].outfit])?.[0], dinoSprites(icons, vs[1], [vs[1].outfit])?.[0]];
    return dinoSprites(icons, it.d, vs.map((v) => v.outfit)) ?? [null];
  });
}

// ------------------------------------------------------------------ colours
const hex = (h) => '#' + h.toString(16).padStart(6, '0');
const rgb = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const TINT = { day: null, morning: ['#ffc9a0', 0.1], evening: ['#ff8a50', 0.16], night: ['#1c2a5c', 0.3] };
const darker = (c, t = 0.25) => mix(c, '#000000', t), lighter = (c, t = 0.35) => mix(c, '#ffffff', t);
/**
 * A shade of colour c (#194, the top rungs' `shade`): the same colour, lighter or darker; a light one darker, a dark one
 * lighter, and at least 90 apart in r + g + b (a grown-up sees it side by side; the browser's pixel step: a clear change
 * in its circle, at night's tint too).
 */
function shade(c) {
  const C0 = rgb(c), lum = (0.3 * C0[0] + 0.59 * C0[1] + 0.11 * C0[2]) / 255, apart = (x) => rgb(x).reduce((n, v, i) => n + Math.abs(v - C0[i]), 0);
  const dark = darker(c, 0.32), light = lighter(c, 0.45), [a, o] = lum > 0.6 ? [dark, light] : [light, dark];
  return apart(a) >= 90 || apart(a) >= apart(o) ? a : o;
}

// ------------------------------------------------------------------ the painting
/** Draw picture `side` (0 or 1) of a painting on a canvas of W × H css px. */
export function draw(cv, W, H, scene, side, dpr = 1) {
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const Th = THEMES[scene.place] ?? THEMES.valley, tint = TINT[scene.time], U = Math.min(W, H), hy = scene.hz * H;
  const c = (h) => { const x = typeof h === 'number' ? hex(h) : h; return tint ? mix(x, tint[0], tint[1]) : x; };
  const rnd = seeded(scene.seed ^ 0x5bd1e995), R = (a, b) => a + rnd() * (b - a), night = scene.time === 'night';
  // the sky
  const sky = g.createLinearGradient(0, 0, 0, hy);
  const top = { day: hex(Th.sky[0]), morning: mix(hex(Th.sky[0]), '#9db8ff', 0.4), evening: '#5b6cc4', night: '#101a44' }[scene.time];
  const low = { day: hex(Th.sky[1]), morning: '#ffd8b8', evening: '#ffb27a', night: '#34467e' }[scene.time];
  sky.addColorStop(0, top); sky.addColorStop(1, low);
  g.fillStyle = sky; g.fillRect(0, 0, W, hy + 4);
  if (night) for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,250,210,${R(0.5, 1)})`; star(g, R(0, W), R(0, hy * 0.92), U * R(0.004, 0.013)); }
  // far mountains (a volcano with smoke in some places)
  const peaks = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < peaks; i++) {
    const x = ((i + R(0.1, 0.9)) / peaks) * W, h = hy * R(0.25, 0.45), w = U * R(0.25, 0.4);
    g.fillStyle = c(i % 2 ? Th.far[0] : Th.far[1]);
    g.beginPath(); g.moveTo(x - w, hy + 2); g.quadraticCurveTo(x - w * 0.2, hy - h * 1.1, x, hy - h); g.quadraticCurveTo(x + w * 0.2, hy - h * 1.1, x + w, hy + 2); g.fill();
    if (scene.place === 'snow' || h > hy * 0.4) { g.fillStyle = c('#ffffff'); g.beginPath(); g.moveTo(x - w * 0.2, hy - h * 0.82); g.quadraticCurveTo(x, hy - h * 1.06, x + w * 0.2, hy - h * 0.82); g.quadraticCurveTo(x, hy - h * 0.74, x - w * 0.2, hy - h * 0.82); g.fill(); }
  }
  // hills
  for (const [k, y0, a] of [[1, hy - H * 0.015, 0.025], [0, hy + H * 0.012, 0.02]]) {
    g.fillStyle = c(Th.hills[k]); g.beginPath(); g.moveTo(0, H);
    const ph = R(0, 6), f = R(1.5, 3);
    for (let x = 0; x <= W; x += W / 40) g.lineTo(x, y0 - Math.sin((x / W) * Math.PI * f + ph) * H * a - H * a);
    g.lineTo(W, H); g.fill();
  }
  if (scene.weather === 'rainbow') { // a rainbow, its feet on the hills (never a difference)
    const cx = R(0.3, 0.7) * W, rr = Math.min(W * 0.4, hy * 0.95);
    g.lineWidth = U * 0.018; g.globalAlpha = 0.7;
    ['#ff5a5a', '#ffa64a', '#ffe14a', '#6ad05a', '#4ab0ff', '#8a6aff'].forEach((k, i) => { g.strokeStyle = k; g.beginPath(); g.arc(cx, hy, rr - i * U * 0.018, Math.PI, 0); g.stroke(); });
    g.globalAlpha = 1;
  }
  if (Th.water) { // the sea at the horizon
    g.fillStyle = c('#3fb6d8'); g.fillRect(0, hy - H * 0.005, W, H * 0.045);
    g.strokeStyle = c('#bfefff'); g.lineWidth = Math.max(1, U * 0.004);
    for (let i = 0; i < 10; i++) { const x = R(0, W), y = hy + R(0.005, 0.03) * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + U * 0.015, y - U * 0.008, x + U * 0.03, y); g.stroke(); }
  }
  // the ground
  const gy = hy + H * (Th.water ? 0.035 : 0.012);
  const gr = g.createLinearGradient(0, gy, 0, H); gr.addColorStop(0, c(Th.ground[2])); gr.addColorStop(1, c(Th.ground[1]));
  g.fillStyle = gr; g.fillRect(0, gy, W, H - gy);
  if (scene.path != null) { // a path from the front to the back
    const x0 = scene.path * W, x1 = (0.3 + scene.path * 0.4) * W;
    g.fillStyle = c(scene.place === 'snow' ? '#dfe9f5' : scene.place === 'jungle' ? '#a8865a' : '#e3c98f');
    g.beginPath(); g.moveTo(x0 - U * 0.14, H); g.bezierCurveTo(x0 - U * 0.1, H * 0.8, x1 - U * 0.08, gy + (H - gy) * 0.4, x1 - U * 0.015, gy);
    g.lineTo(x1 + U * 0.015, gy); g.bezierCurveTo(x1 + U * 0.08, gy + (H - gy) * 0.4, x0 + U * 0.1, H * 0.8, x0 + U * 0.14, H); g.fill();
  }
  for (let i = 0; i < 90; i++) { // tufts, everywhere
    const x = R(0, W), y = R(gy + H * 0.01, H), s = U * 0.005 * (1 + ((y - gy) / H) * 2.5);
    g.strokeStyle = c(rnd() < 0.5 ? (Th.snowfall ? Th.pine : Th.grass[0]) : Th.ground[1]); g.lineWidth = Math.max(1, s * 0.6); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 1.4, y - s * 2.4); g.moveTo(x, y); g.lineTo(x, y - s * 3); g.moveTo(x + s, y); g.lineTo(x + s * 1.4, y - s * 2.4); g.stroke();
  }
  // the things: this picture's version of each, the sky first, then the ground from the back, then the air
  const mine = scene.items.map((it, i) => { const d = scene.diffs.find((x) => x.i === i); return d && d.side === side ? d.alt : it; });
  const list = mine.map((it, i) => (it ? { it, i, b: box(it, W, H, scene.hz), o: order(geo(it, scene.hz)) } : null)).filter(Boolean).sort((p, q) => p.o - q.o || p.i - q.i);
  const P = { c, night, Th, U, place: scene.place, tint };
  for (const { it, i, b } of list) {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    const pr = { ...P, rnd: seeded(it.seed) };
    if (it.k === 'dino') {
      const sp = scene.sprites?.[i], alt = scene.diffs.find((d) => d.i === i)?.alt;
      const pic = sp && (sp.length > 1 && it === alt ? sp[1] : sp[0]);
      dino(g, b, it, pic, pr);
    } else DRAW[it.k](g, b, it, pr);
    g.restore();
  }
  // fireflies at night, snow falling: over everything, the same in both pictures
  if (night) { g.fillStyle = '#fff59a'; for (let i = 0; i < 14; i++) { g.globalAlpha = R(0.5, 1); g.beginPath(); g.arc(R(0, W), R(hy, H), U * R(0.004, 0.007), 0, 7); g.fill(); } g.globalAlpha = 1; }
  if (scene.weather === 'snow') { g.fillStyle = '#ffffff'; for (let i = 0; i < 50; i++) { g.globalAlpha = R(0.6, 0.95); g.beginPath(); g.arc(R(0, W), R(0, H), U * R(0.003, 0.007), 0, 7); g.fill(); } g.globalAlpha = 1; }
}

function star(g, x, y, r) {
  if (r < U3) { g.beginPath(); g.arc(x, y, r * 0.6, 0, 7); g.fill(); return; }
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.fill();
}
const U3 = 3;
const blob = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); g.fill(); };
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2); g.fill(); };

function dino(g, b, it, pic, P) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
  g.fillStyle = 'rgba(0,0,0,0.16)'; ell(g, cx, b.y1 - h * 0.04, w * 0.38, h * 0.05);
  if (!pic) return;
  const k = Math.min(h / pic.height, w / pic.width), pw = pic.width * k, ph = pic.height * k;
  let src = pic;
  if (P.tint) { src = document.createElement('canvas'); src.width = pic.width; src.height = pic.height; const q = src.getContext('2d'); q.drawImage(pic, 0, 0); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = P.tint[1] * 0.8; q.fillStyle = P.tint[0]; q.fillRect(0, 0, src.width, src.height); }
  // (a low basket under its body and tail, its head end over the rim: a lying head is low, and a basket as high as 42 % of
  // the picture hid it and a hat with it, review pt3 #5)
  const bed = it.d?.pose === 'sleep', bw = pw * 0.9, bh = ph * 0.28, bx = -pw * 0.1;
  g.translate(cx, b.y1); if (it.flip) g.scale(-1, 1);
  if (bed) { g.translate(bx, 0); basket(g, bw, bh, P, true); g.translate(-bx, 0); } // (its back rim, behind it)
  g.drawImage(src, -pw / 2, -ph, pw, ph);
  if (!bed) return;
  g.translate(bx, 0); basket(g, bw, bh, P, false); g.translate(-bx, 0); // (the front, over its tucked-in legs)
  // "z z Z" rising from its head's end (it faces the right before a flip): three letters, each bigger, white with a dark rim
  const dir = it.flip ? -1 : 1;
  if (it.flip) g.scale(-1, 1); // (unflipped again: the letters read the right way round)
  for (let i = 0; i < 3; i++) {
    const s = Math.max(9, ph * (0.18 + i * 0.08)), x = dir * (pw * (0.24 + i * 0.1)), y = -ph * (0.66 + i * 0.2); // (in its own box, nearly: a tap on them is a tap on it)
    g.font = `900 ${s}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = Math.max(2, s * 0.16); g.strokeStyle = 'rgba(40,40,90,0.85)'; g.strokeText('Z', x, y);
    g.fillStyle = '#ffffff'; g.fillText('Z', x, y);
  }
}

/** A wicker basket bw wide and bh high standing on y = 0 (x centred): its back rim (`back`) or its front with the weave. */
function basket(g, bw, bh, P, back) {
  const w = bw / 2, rimY = -bh, ry = bh * 0.2;
  if (back) { g.fillStyle = P.c('#8a5a2a'); ell(g, 0, rimY, w, ry); g.fillStyle = P.c('#6e4520'); ell(g, 0, rimY + ry * 0.15, w * 0.9, ry * 0.7); return; }
  const body = () => { g.beginPath(); g.moveTo(-w, rimY); g.lineTo(-w * 0.86, -bh * 0.08); g.quadraticCurveTo(0, bh * 0.1, w * 0.86, -bh * 0.08); g.lineTo(w, rimY); g.quadraticCurveTo(0, rimY + ry * 2, -w, rimY); g.closePath(); };
  body(); g.fillStyle = P.c('#c98b4a'); g.fill();
  g.save(); body(); g.clip();
  g.strokeStyle = P.c('#9a6330'); g.lineWidth = Math.max(1, bh * 0.05);
  for (let k = 1; k < 4; k++) { const y = rimY + (bh * k) / 4; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + ry * (1.2 - k * 0.2), w, y); g.stroke(); } // (the weave's rows)
  for (let k = -6; k <= 6; k++) { const x = (k / 6) * w * 0.95; g.beginPath(); g.moveTo(x, rimY); g.lineTo(x * 0.9, 0); g.stroke(); } // (its ribs)
  g.restore();
  g.strokeStyle = P.c('#e2ad6a'); g.lineWidth = Math.max(2, bh * 0.12); // (the rim, a thick plait)
  g.beginPath(); g.moveTo(-w, rimY); g.quadraticCurveTo(0, rimY + ry * 2, w, rimY); g.stroke();
}

// every other thing, drawn in its box (b: x0, x1, y0, y1)
const DRAW = {
  tree(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, top = b.y0;
    g.fillStyle = P.c(P.Th.bark); g.fillRect(cx - w * 0.08, top + h * 0.5, w * 0.16, h * 0.5);
    const leaf = P.c(it.col);
    for (const [dx, dy, r, t] of [[-0.24, 0.42, 0.25, 0.12], [0.24, 0.42, 0.25, 0.12], [0, 0.3, 0.3, 0], [0, 0.5, 0.26, 0.06]]) { g.fillStyle = darker(leaf, t); blob(g, cx + dx * w, top + dy * h, r * w); }
    g.fillStyle = '#ffffff30'; blob(g, cx - w * 0.12, top + h * 0.2, w * 0.09);
    for (let i = 0; i < (it.n ?? 0); i++) { const [dx, dy] = [[-0.25, 0.4], [0.22, 0.34], [0.02, 0.18], [-0.05, 0.55], [0.3, 0.55]][i]; g.fillStyle = P.c('#ff2e3a'); blob(g, cx + dx * w, top + dy * h, w * 0.07); g.fillStyle = '#ffffff70'; blob(g, cx + dx * w - w * 0.025, top + dy * h - w * 0.025, w * 0.022); }
  },
  pine(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
    g.fillStyle = P.c(P.Th.bark); g.fillRect(cx - w * 0.07, b.y1 - h * 0.14, w * 0.14, h * 0.14);
    for (let i = 0; i < 3; i++) {
      const yy = b.y1 - h * (0.1 + i * 0.24), hw = w * (0.5 - i * 0.12);
      g.fillStyle = P.c(i % 2 ? P.Th.pine : P.Th.pineDark ?? P.Th.pine); g.beginPath(); g.moveTo(cx - hw, yy); g.lineTo(cx, yy - h * 0.4); g.lineTo(cx + hw, yy); g.closePath(); g.fill();
      if (P.place === 'snow') { g.fillStyle = P.c('#ffffff'); g.beginPath(); g.moveTo(cx - hw * 0.4, yy - h * 0.24); g.lineTo(cx, yy - h * 0.4); g.lineTo(cx + hw * 0.4, yy - h * 0.24); g.closePath(); g.fill(); }
    }
  },
  palm(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, lean = (P.rnd() - 0.5) * w * 0.12, tx = cx + lean, ty = b.y0 + h * 0.22;
    g.strokeStyle = P.c(P.Th.bark); g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(cx, b.y1); g.quadraticCurveTo(cx + lean * 0.2, b.y1 - h * 0.5, tx, ty); g.stroke();
    g.fillStyle = P.c(P.Th.leaf);
    for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; ell(g, tx + Math.cos(a) * w * 0.25, ty + Math.sin(a) * h * 0.08 + h * 0.04, w * 0.25, h * 0.045, a); }
    g.fillStyle = P.c('#7a4a2a'); for (const d of [-1, 1]) blob(g, tx + d * w * 0.05, ty + h * 0.06, w * 0.045);
  },
  bush(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, leaf = P.c(it.col);
    for (const [dx, dy, r, t] of [[-0.25, 0.62, 0.3, 0.12], [0.25, 0.62, 0.3, 0.12], [0, 0.45, 0.42, 0], [0, 0.7, 0.3, 0.05]]) { g.fillStyle = darker(leaf, t); blob(g, cx + dx * w, b.y0 + dy * h, r * h); }
    g.fillStyle = '#ffffff40'; for (let i = 0; i < 5; i++) blob(g, cx + (P.rnd() - 0.5) * w * 0.6, b.y0 + h * (0.35 + P.rnd() * 0.4), h * 0.05);
    if (it.det) for (const [dx, dy] of [[-0.3, 0.58], [-0.1, 0.36], [0.12, 0.62], [0.3, 0.44], [0.02, 0.8]]) { g.fillStyle = P.c('#3d4bd6'); blob(g, cx + dx * w, b.y0 + dy * h, h * 0.085); g.fillStyle = '#ffffff90'; blob(g, cx + dx * w - h * 0.03, b.y0 + dy * h - h * 0.03, h * 0.028); } // (a detail: blue berries)
  },
  rock(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, col = P.c(it.col);
    const shape = () => { g.beginPath(); g.moveTo(b.x0, b.y1); g.quadraticCurveTo(b.x0, b.y0 + h * 0.1, cx - w * 0.05, b.y0); g.quadraticCurveTo(b.x1, b.y0, b.x1, b.y1); g.closePath(); };
    g.fillStyle = col; shape(); g.fill();
    if (it.det) { g.save(); shape(); g.clip(); g.fillStyle = lighter(col, 0.55); g.fillRect(b.x0, b.y0 + h * 0.42, w, h * 0.2); g.restore(); } // (a detail: a stripe of paler stone)
    g.fillStyle = darker(col, 0.2); g.beginPath(); g.moveTo(cx + w * 0.1, b.y1); g.quadraticCurveTo(b.x1 - w * 0.05, b.y0 + h * 0.3, b.x1, b.y1); g.fill();
    g.fillStyle = '#ffffff50'; ell(g, cx - w * 0.15, b.y0 + h * 0.35, w * 0.12, h * 0.1, -0.3);
  },
  flower(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, fy = b.y0 + h * 0.3;
    g.strokeStyle = P.c('#2f8a3a'); g.lineWidth = Math.max(1.5, w * 0.12); g.beginPath(); g.moveTo(cx, b.y1); g.lineTo(cx, fy); g.stroke();
    g.fillStyle = P.c('#3fae4a'); ell(g, cx + w * 0.2, b.y1 - h * 0.25, w * 0.22, h * 0.06, -0.5);
    flower(g, cx, fy, h * 0.17, P.c(it.col), P.c('#fff3a0'));
  },
  flowers(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, n = it.n ?? 3, slots = [0.17, 0.39, 0.61, 0.83];
    for (let i = 0; i < n; i++) {
      const x = b.x0 + w * (n === 2 ? [0.3, 0.7][i] : n === 3 ? [0.2, 0.5, 0.8][i] : slots[i]), fy = b.y0 + h * (i % 2 ? 0.38 : 0.28);
      g.strokeStyle = P.c('#2f8a3a'); g.lineWidth = Math.max(1.5, h * 0.06); g.beginPath(); g.moveTo(x, b.y1); g.lineTo(x, fy); g.stroke();
      flower(g, x, fy, h * 0.15, P.c(it.col), P.c('#fff3a0'));
    }
  },
  mushroom(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cap = P.c(it.col);
    g.fillStyle = P.c('#fff3dc'); g.fillRect(cx - w * 0.14, b.y0 + h * 0.45, w * 0.28, h * 0.55);
    g.fillStyle = cap; g.beginPath(); g.ellipse(cx, b.y0 + h * 0.52, w * 0.5, h * 0.5, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; for (const [dx, dy, r] of [[-0.22, 0.3, 0.08], [0.15, 0.18, 0.09], [0.28, 0.38, 0.06], [-0.02, 0.38, 0.06]]) blob(g, cx + dx * w, b.y0 + dy * h, r * w);
  },
  nest(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, n = it.n ?? 3, ew = w * 0.13;
    const xs = n >= 3 ? [-0.25, 0, 0.25] : n === 2 ? [-0.13, 0.13] : [0];
    for (const dx of xs.slice(0, n)) { g.fillStyle = P.c(it.col); g.strokeStyle = '#00000025'; g.lineWidth = 1; g.beginPath(); g.ellipse(cx + dx * w, b.y0 + h * 0.42, ew, h * 0.4, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#ffffff70'; blob(g, cx + dx * w - ew * 0.35, b.y0 + h * 0.3, ew * 0.25); }
    g.fillStyle = P.c('#a0703a'); g.beginPath(); g.ellipse(cx, b.y1 - h * 0.28, w * 0.5, h * 0.28, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = P.c('#6e4a22'); g.lineWidth = Math.max(1, h * 0.05); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(b.x0 + w * (0.08 + i * 0.18), b.y1 - h * 0.45); g.lineTo(b.x0 + w * (0.2 + i * 0.18), b.y1 - h * 0.1); g.stroke(); }
  },
  egg(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
    g.fillStyle = P.c(it.col); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, w * 0.06);
    g.beginPath(); g.ellipse(cx, b.y0 + h * 0.52, w * 0.44, h * 0.46, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    if (it.det) { g.save(); g.beginPath(); g.ellipse(cx, b.y0 + h * 0.52, w * 0.44, h * 0.46, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = darker(P.c(it.col), 0.4); g.fillRect(b.x0, b.y0 + h * 0.46, w, h * 0.17); g.restore(); } // (a detail: a band round it)
    g.fillStyle = '#00000026'; for (const [x, y, r] of [[-0.12, 0.35, 0.09], [0.15, 0.5, 0.08], [-0.05, 0.7, 0.07]]) blob(g, cx + x * w, b.y0 + y * h, r * w);
  },
  pond(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, wy = b.y1 - h * 0.25;
    g.fillStyle = P.c('#4ab8e0'); ell(g, cx, wy, w * 0.5, h * 0.25);
    g.fillStyle = P.c('#9be2ff'); ell(g, cx - w * 0.2, wy - h * 0.06, w * 0.15, h * 0.04);
    g.fillStyle = P.c('#5ab84a'); g.beginPath(); g.arc(cx - w * 0.3, wy + h * 0.05, h * 0.09, 0.4, Math.PI * 2 - 0.4); g.lineTo(cx - w * 0.3, wy + h * 0.05); g.fill();
    if (!it.duck) return;
    const dh = h * 0.62, dx = b.x0 + w * 0.68, dy = b.y0 + dh, f = it.flip ? -1 : 1, col = P.c(it.col);
    g.translate(dx, dy); g.scale(f, 1);
    g.fillStyle = col; ell(g, 0, -dh * 0.25, dh * 0.5, dh * 0.25); blob(g, dh * 0.3, -dh * 0.68, dh * 0.22);
    g.fillStyle = darker(col, 0.15); ell(g, -dh * 0.08, -dh * 0.3, dh * 0.25, dh * 0.12, -0.2);
    g.fillStyle = P.c('#ff8a2a'); ell(g, dh * 0.55, -dh * 0.64, dh * 0.13, dh * 0.06);
    g.fillStyle = '#222'; blob(g, dh * 0.36, -dh * 0.74, dh * 0.045);
  },
  ball(g, b, it, P) {
    const w = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = w * 0.48, col = P.c(it.col);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? P.c('#ffffff') : col; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); g.fill(); }
    if (it.det) { g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip(); g.fillStyle = P.c(it.col === C.yellow ? C.blue : C.yellow); g.fillRect(cx - r, cy - r * 0.2, r * 2, r * 0.4); g.restore(); } // (a detail: a stripe round it)
    g.fillStyle = '#ffffff70'; blob(g, cx - r * 0.35, cy - r * 0.35, r * 0.2);
  },
  present(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, col = P.c(it.col);
    g.fillStyle = col; g.fillRect(b.x0 + w * 0.08, b.y0 + h * 0.3, w * 0.84, h * 0.7);
    g.fillStyle = darker(col, 0.15); g.fillRect(b.x0 + w * 0.02, b.y0 + h * 0.24, w * 0.96, h * 0.18);
    g.fillStyle = P.c('#ffd83a'); g.fillRect(cx - w * 0.08, b.y0 + h * 0.24, w * 0.16, h * 0.76);
    if (it.det) g.fillRect(b.x0 + w * 0.08, b.y0 + h * 0.56, w * 0.84, h * 0.18); // (a detail: the ribbon both ways)
    ell(g, cx - w * 0.16, b.y0 + h * 0.14, w * 0.16, h * 0.1, 0.4); ell(g, cx + w * 0.16, b.y0 + h * 0.14, w * 0.16, h * 0.1, -0.4);
  },
  castle(g, b, it, P) { // (the middle tower is the tall one with the flag: one tower fewer is a clear change)
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, sand = P.c('#e8c47a'), n = it.n ?? 3;
    g.fillStyle = sand; g.fillRect(b.x0 + w * 0.06, b.y1 - h * 0.4, w * 0.88, h * 0.4);
    const towers = [[0.04, 0.62], [0.74, 0.62], ...(n >= 3 ? [[0.38, 0.86]] : [])];
    for (const [x, th] of towers) {
      g.fillStyle = sand; g.fillRect(b.x0 + w * x, b.y1 - h * th, w * 0.22, h * th);
      g.fillStyle = darker(sand, 0.1); for (let k = 0; k < 3; k++) g.fillRect(b.x0 + w * (x + k * 0.08), b.y1 - h * (th + 0.06), w * 0.06, h * 0.07);
      g.fillStyle = darker(sand, 0.3); g.fillRect(b.x0 + w * (x + 0.08), b.y1 - h * (th - 0.12), w * 0.06, h * 0.1);
    }
    g.fillStyle = darker(sand, 0.25); g.beginPath(); g.arc(cx, b.y1 - h * 0.12, w * 0.09, Math.PI, 0); g.lineTo(cx + w * 0.09, b.y1); g.lineTo(cx - w * 0.09, b.y1); g.fill();
    if (n < 3) return;
    g.strokeStyle = P.c('#7a5a3a'); g.lineWidth = Math.max(1, w * 0.025); g.beginPath(); g.moveTo(cx, b.y1 - h * 0.9); g.lineTo(cx, b.y0 + h * 0.01); g.stroke();
    g.fillStyle = P.c('#ff4a5a'); g.beginPath(); g.moveTo(cx, b.y0 + h * 0.01); g.lineTo(cx + w * 0.22, b.y0 + h * 0.05); g.lineTo(cx, b.y0 + h * 0.09); g.fill();
  },
  bucket(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, col = P.c(it.col);
    g.strokeStyle = darker(col, 0.2); g.lineWidth = Math.max(1, w * 0.06); g.beginPath(); g.arc((b.x0 + b.x1) / 2, b.y0 + h * 0.35, w * 0.36, Math.PI, 0); g.stroke();
    g.fillStyle = col; g.beginPath(); g.moveTo(b.x0 + w * 0.08, b.y0 + h * 0.35); g.lineTo(b.x1 - w * 0.08, b.y0 + h * 0.35); g.lineTo(b.x1 - w * 0.2, b.y1); g.lineTo(b.x0 + w * 0.2, b.y1); g.closePath(); g.fill();
    g.fillStyle = '#ffffff60'; g.fillRect(b.x0 + w * 0.1, b.y0 + h * 0.42, w * 0.8, h * 0.1);
  },
  umbrella(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = b.y0 + h * 0.42, col = P.c(it.col);
    g.strokeStyle = P.c('#8a6a4a'); g.lineWidth = Math.max(1.5, w * 0.035); g.beginPath(); g.moveTo(cx, b.y0 + h * 0.1); g.lineTo(cx + w * 0.04, b.y1); g.stroke();
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? P.c('#ffffff') : col; g.beginPath(); g.moveTo(cx, cy); g.ellipse(cx, cy, w * 0.5, h * 0.38, 0, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6); g.closePath(); g.fill(); }
    g.fillStyle = col; for (let i = 0; i < 6; i++) { const x = b.x0 + w * (i + 0.5) / 6; g.beginPath(); g.ellipse(x, cy, w / 12, h * 0.035, 0, 0, Math.PI); g.fill(); }
  },
  shell(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, col = P.c(it.col);
    g.fillStyle = col; g.beginPath(); g.moveTo(cx, b.y1); g.arc(cx, b.y1, w * 0.5, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = darker(col, 0.25); g.lineWidth = Math.max(1, w * 0.04); for (let i = 1; i < 5; i++) { const a = Math.PI + (i * Math.PI) / 5; g.beginPath(); g.moveTo(cx, b.y1); g.lineTo(cx + Math.cos(a) * w * 0.48, b.y1 + Math.sin(a) * h * 0.95); g.stroke(); }
  },
  snowman(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, white = P.c('#ffffff');
    g.fillStyle = white; g.strokeStyle = '#00000018'; g.lineWidth = 1;
    for (const [dy, r] of [[0.8, 0.2], [0.52, 0.15], [0.3, 0.11]]) { g.beginPath(); g.arc(cx, b.y0 + dy * h, r * h, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.fillStyle = P.c('#ff8a2a'); g.beginPath(); g.moveTo(cx, b.y0 + h * 0.29); g.lineTo(cx + w * 0.35, b.y0 + h * 0.31); g.lineTo(cx, b.y0 + h * 0.33); g.fill();
    g.fillStyle = '#333'; for (const d of [-0.1, 0.1]) blob(g, cx + d * w, b.y0 + h * 0.26, h * 0.015); for (const dy of [0.47, 0.55]) blob(g, cx, b.y0 + dy * h, h * 0.016);
    g.fillStyle = P.c('#ff4a5a'); g.fillRect(cx - w * 0.3, b.y0 + h * 0.39, w * 0.6, h * 0.04);
    if (it.hat) { g.fillStyle = '#2a2a33'; g.fillRect(cx - w * 0.34, b.y0 + h * 0.18, w * 0.68, h * 0.035); g.fillRect(cx - w * 0.2, b.y0 + h * 0.02, w * 0.4, h * 0.17); g.fillStyle = P.c('#ff4a5a'); g.fillRect(cx - w * 0.2, b.y0 + h * 0.14, w * 0.4, h * 0.03); }
  },
  igloo(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
    g.fillStyle = P.c('#f4fbff'); g.beginPath(); g.ellipse(cx, b.y1, w * 0.5, h, 0, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = P.c('#b8d4ea'); g.lineWidth = Math.max(1, h * 0.03);
    for (const t of [0.35, 0.65]) { g.beginPath(); g.ellipse(cx, b.y1, w * 0.5 * Math.sqrt(1 - t * t) + 0.5, 0.5 + h * (1 - t) * 0.0, 0, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(b.x0 + w * 0.5 * (1 - Math.sqrt(1 - t * t)), b.y1 - h * t); g.lineTo(b.x1 - w * 0.5 * (1 - Math.sqrt(1 - t * t)), b.y1 - h * t); g.stroke(); }
    g.fillStyle = P.c('#3a4a6a'); g.beginPath(); g.ellipse(cx + w * 0.18, b.y1, w * 0.12, h * 0.42, 0, Math.PI, 0); g.closePath(); g.fill();
  },
  cactus(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, col = P.c('#4fa84a'), n = it.n ?? 2;
    g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = w * 0.26;
    g.beginPath(); g.moveTo(cx, b.y1 - w * 0.05); g.lineTo(cx, b.y0 + w * 0.2); g.stroke();
    g.lineWidth = w * 0.17;
    if (n >= 1) { g.beginPath(); g.moveTo(cx, b.y0 + h * 0.6); g.lineTo(b.x0 + w * 0.14, b.y0 + h * 0.6); g.lineTo(b.x0 + w * 0.14, b.y0 + h * 0.32); g.stroke(); }
    if (n >= 2) { g.beginPath(); g.moveTo(cx, b.y0 + h * 0.48); g.lineTo(b.x1 - w * 0.14, b.y0 + h * 0.48); g.lineTo(b.x1 - w * 0.14, b.y0 + h * 0.22); g.stroke(); }
    g.fillStyle = P.c('#ff6ab0'); flower(g, cx, b.y0 + w * 0.12, w * 0.07, P.c('#ff6ab0'), P.c('#ffe066'));
    if (it.det) flower(g, n >= 2 ? b.x1 - w * 0.14 : b.x0 + w * 0.14, b.y0 + h * (n >= 2 ? 0.22 : 0.32) - w * 0.04, w * 0.08, P.c('#ffd83a'), P.c('#ff8a2a')); // (a detail: a flower on an arm)
  },
  butterfly(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, col = P.c(it.col);
    g.fillStyle = col; for (const d of [-1, 1]) { ell(g, cx + d * w * 0.24, cy - h * 0.15, w * 0.24, h * 0.32, d * 0.5); ell(g, cx + d * w * 0.18, cy + h * 0.25, w * 0.15, h * 0.22, -d * 0.4); }
    g.fillStyle = '#ffffff80'; for (const d of [-1, 1]) blob(g, cx + d * w * 0.26, cy - h * 0.2, w * 0.06);
    g.fillStyle = '#333'; g.fillRect(cx - w * 0.03, cy - h * 0.38, w * 0.06, h * 0.8);
  },
  sun(g, b, it, P) {
    const w = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, col = P.c(it.col);
    g.strokeStyle = col; g.lineWidth = Math.max(2, w * 0.06);
    for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; g.beginPath(); g.moveTo(cx + Math.cos(a) * w * 0.36, cy + Math.sin(a) * w * 0.36); g.lineTo(cx + Math.cos(a) * w * 0.47, cy + Math.sin(a) * w * 0.47); g.stroke(); }
    g.fillStyle = col; blob(g, cx, cy, w * 0.28);
    g.fillStyle = '#ffffff50'; blob(g, cx - w * 0.08, cy - w * 0.08, w * 0.08);
    if (it.det) { // (a detail: a smiling face)
      g.fillStyle = P.c('#ff7a7a'); for (const d of [-1, 1]) blob(g, cx + d * w * 0.15, cy + w * 0.05, w * 0.05);
      g.fillStyle = P.c('#7a3a0a'); for (const d of [-1, 1]) blob(g, cx + d * w * 0.09, cy - w * 0.05, w * 0.045);
      g.strokeStyle = P.c('#7a3a0a'); g.lineWidth = Math.max(1.5, w * 0.05); g.beginPath(); g.arc(cx, cy + w * 0.01, w * 0.14, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    }
  },
  moon(g, b, it, P) {
    const w = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = w * 0.45;
    // a crescent: the outer circle's left half and an inner curve back up
    g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, true);
    g.bezierCurveTo(cx - r * 0.75, cy + r * 0.75, cx - r * 0.75, cy - r * 0.75, cx, cy - r); g.closePath(); g.fill();
    g.fillStyle = '#e6d48a'; blob(g, cx - r * 0.62, cy - r * 0.1, r * 0.1); blob(g, cx - r * 0.5, cy + r * 0.4, r * 0.07);
  },
  cloud(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    g.fillStyle = P.night ? '#6a75a0' : P.tint ? mix('#ffffff', P.tint[0], P.tint[1] * 0.6) : '#ffffff';
    for (const [dx, dy, r] of [[-0.28, 0.12, 0.36], [0, -0.08, 0.48], [0.28, 0.12, 0.36], [0, 0.2, 0.3]]) blob(g, cx + dx * w, cy + dy * h, r * h);
  },
  kite(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, ky = b.y0 + h * 0.3, col = P.c(it.col), c2 = lighter(col, 0.5);
    const pts = [[0, -h * 0.3], [w * 0.5, 0], [0, h * 0.32], [-w * 0.5, 0]];
    for (let a = 0; a < 4; a++) { g.fillStyle = a % 2 ? c2 : col; g.beginPath(); g.moveTo(cx, ky); g.lineTo(cx + pts[a][0], ky + pts[a][1]); g.lineTo(cx + pts[(a + 1) % 4][0], ky + pts[(a + 1) % 4][1]); g.fill(); }
    if (it.det) { g.strokeStyle = P.c('#ffffff'); g.lineWidth = Math.max(2, h * 0.07); g.beginPath(); g.moveTo(cx - w * 0.46, ky); g.lineTo(cx + w * 0.46, ky); g.stroke(); } // (a detail: a stripe across)
    g.strokeStyle = '#ffffffcc'; g.lineWidth = Math.max(1, w * 0.03); g.beginPath(); g.moveTo(cx, ky + h * 0.32); g.quadraticCurveTo(cx + w * 0.3, ky + h * 0.5, cx, b.y1); g.stroke();
    g.fillStyle = col; for (const t of [0.72, 0.86]) { ell(g, cx + w * 0.12 * (t > 0.8 ? -1 : 1), b.y0 + h * t, w * 0.1, h * 0.03, 0.5); }
  },
  balloons(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, n = it.n ?? 3, others = [C.yellow, C.blue, C.pink, C.green].filter((x) => x !== (it.col0 ?? it.col)); // (col0: its colour before a shade: the others stay)
    const at = [[-0.22, 0.26, others[0]], [0.24, 0.24, others[1]], [0, 0.18, it.col]];
    const show = n >= 3 ? at : n === 2 ? [at[0], at[2]] : [at[2]];
    g.strokeStyle = '#ffffffcc'; g.lineWidth = Math.max(1, w * 0.02);
    for (const [dx, dy] of show) { g.beginPath(); g.moveTo(cx + dx * w, b.y0 + dy * h + h * 0.14); g.lineTo(cx, b.y1); g.stroke(); }
    for (const [dx, dy, col] of show) { g.fillStyle = P.c(col); ell(g, cx + dx * w, b.y0 + dy * h, w * 0.26, h * 0.15); g.fillStyle = '#ffffff70'; blob(g, cx + dx * w - w * 0.08, b.y0 + dy * h - h * 0.05, w * 0.06); }
    if (it.det) { const y = b.y0 + 0.18 * h; g.save(); g.beginPath(); g.ellipse(cx, y, w * 0.26, h * 0.15, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = P.c(it.col === C.yellow ? C.white : C.yellow); g.fillRect(cx - w * 0.26, y - h * 0.04, w * 0.52, h * 0.08); g.restore(); } // (a detail: a stripe on the top one)
  },
  bird(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, col = P.c(it.col);
    g.translate(cx, cy); g.scale(it.flip ? -1 : 1, 1);
    g.fillStyle = col; ell(g, -w * 0.05, h * 0.05, w * 0.32, h * 0.36); blob(g, w * 0.25, -h * 0.15, h * 0.26);
    g.fillStyle = darker(col, 0.2); ell(g, -w * 0.1, -h * 0.1, w * 0.2, h * 0.16, -0.5);
    g.fillStyle = P.c('#ff9a2a'); g.beginPath(); g.moveTo(w * 0.38, -h * 0.2); g.lineTo(w * 0.5, -h * 0.1); g.lineTo(w * 0.38, -h * 0.02); g.fill();
    g.fillStyle = '#222'; blob(g, w * 0.3, -h * 0.2, h * 0.06);
  },
  hotair(g, b, it, P) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, col = P.c(it.col), cy = b.y0 + h * 0.36;
    g.strokeStyle = '#7a5a3a'; g.lineWidth = Math.max(1, w * 0.02); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * w * 0.3, cy + h * 0.2); g.lineTo(cx + d * w * 0.12, b.y1 - h * 0.12); g.stroke(); }
    g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, w * 0.5, h * 0.36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = P.c('#ffffff'); g.beginPath(); g.ellipse(cx, cy, w * 0.18, h * 0.36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, w * 0.06, h * 0.36, 0, 0, Math.PI * 2); g.fill();
    if (it.det) { g.save(); g.beginPath(); g.ellipse(cx, cy, w * 0.5, h * 0.36, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = P.c('#ffffff'); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * w * 0.34, cy, w * 0.06, h * 0.36, 0, 0, Math.PI * 2); g.fill(); } g.restore(); } // (a detail: two stripes more)
    g.fillStyle = P.c('#a0703a'); g.fillRect(cx - w * 0.14, b.y1 - h * 0.13, w * 0.28, h * 0.13);
  },
};
function flower(g, x, y, r, col, mid) {
  g.fillStyle = col;
  for (let k = 0; k < 5; k++) { const a = (k * 2 * Math.PI) / 5 - Math.PI / 2; blob(g, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, r * 0.75); }
  g.fillStyle = mid; blob(g, x, y, r * 0.55);
}
