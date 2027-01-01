// The gift ladder: what the gift boxes hand out, step by step (STEPS; each park its own order inside a step,
// `parkOrder`). THE place to make the game last longer.
//
// WHY THIS ORDER (owner, 19 December 2026, #143): "ordered by when it is nice to unlock it for the gameplay, not by
// when somebody thought of it". This replaced an earlier "toys come last" (the big ball, the sandpit and the seesaw
// were the last three gifts). So:
// - toys change play the most: they come early and spread out, one about every 7 rungs (4, 8, 13, 20, 27, 34, 41,
//   48, 55; three inside the first hour of keen play), never two side by side. The strongest for a toddler first:
//   the sandpit and the drum need nobody (every tap answers), the seesaw works alone (he is the other rider); the toys
//   that want a pair of one size (tug rope) or are the ball again (stick, frisbee) come later. (Since #236, 1 Jan 2027,
//   each park fills a group's rungs in its own order, TOY_SWAPS below: the tug rope can come at 41 and the stick at 27;
//   each has a game alone too);
// - places come when they are nice to have (#144): the beach (rung 5–7) well before the fifth dinosaur, the snow
//   (14–19) once the family fills two places, the desert (42–47) late and scenic, after every species. A nest that fits
//   nowhere opens the next place by itself (Game._eggArea), so a place on the ladder is a nicety, never a requirement;
// - outfits and decorations fill the steps in between, in each park's own order (owner, 1 January 2027).
// `npm run check` (tools/save-compat.mjs) checks the shape: the binoculars, a hat and the flower bed first, each alone
// (each opens a button), a toy a step of its own, places in AREA_IDS order, at most 12 rungs between two toys and never
// three toys in a row, and all of that for the orders of 400 parks.
//
// Changing it needs no save migration (notes/game-loop.md, "Making it last longer"):
// - a gift may go into any step, also in the middle: a park keeps what it has and gets the first gift of its order it
//   has not got (Game._nextUnlock; a park that had everything, `allDone`, simply gets gift boxes again). Star prices go
//   by the number of boxes opened, not by the rung, so a reorder changes no price. Each step is shuffled by its own
//   gifts: editing a step gives that step a new order in every park (a park halfway through it gets the rest in the
//   new order), the other steps keep theirs;
// - append every new id at the END of LINK_IDS in engine/save.js (that list is the link's number table: never reorder
//   it; `npm run check` says so if you forget);
// - every later gift costs the last of STAR_STEPS (20 stars) up to box 60, then a little more (`boxPrice` below): each one adds a few minutes.
// The test scenario "everything" (dev/scenarios.json) unlocks the whole ladder with "*": nothing to update there.
import { TOY_IDS } from './world/items.js';
import { OUTFITS } from './dino/outfits.js';
import { isPrize } from './prizes.js';

/**
 * Gift boxes hand these out step by step (owner, 1 Jan 2027: "steps in the ladder: a gift randomly selects an unreceived
 * gift from the step … when everything in that step is given we move on to the next step"). Every park gets its own order
 * inside each step (`parkOrder`, from its first dinosaur's seed: a new park, another child, a fresh start each get another
 * one), and the steps come in this order, so what must come first still does:
 * - the first three open a button each: `look` is the child's own binoculars (and with them the dinosaurs' pair in the
 *   dress-up box, #48), the first hat brings dress-up (which hat: each park its own, FIRST_HAT), the flower bed the place tray
 *   (its button's picture, ui/hud.js; on a phone the only thing that can get thirsty, world/garden.js);
 * - every toy is a step of its own, at the rungs #143 gave (spread out, never two side by side; which toy of its group
 *   fills a rung: each park its own, TOY_SWAPS);
 * - the steps between two toys hold the hats, decorations and places of that stretch (at most one place in a step, the
 *   places in AREA_IDS order, at most 7 gifts, hats and park things at most 2 apart in number: `parkOrder` lets a hat and
 *   a thing for the park take turns, never three of a kind in a row). The design and its checks: notes/game-loop.md,
 *   "The gift ladder's order"; tools/save-compat.mjs checks every rule above.
 * The species' favourite things (the pond among them) are not in here: those are earned by a dinosaur growing up
 * (dino/favourites.js). The games are a track of their own (GAME_STEPS below), in steps too.
 */
export const STEPS = [
  ['look'], ['cowboy'], ['flowerbed'], ['trampoline'],
  ['beach', 'shades', 'pinwheel'], ['sandpit'],
  ['scarf', 'crown', 'mushrooms', 'flower'], ['drum'],
  ['medal', 'tophat', 'sandcastle', 'stars', 'snow', 'snowman'], ['seesaw'],
  ['cap', 'flowers', 'rainbow', 'propeller', 'pirate', 'lanterns'], ['bigball'],
  ['cape', 'chef', 'fossil', 'hearts', 'swing', 'viking'], ['stick'],
  ['waterfall', 'wings', 'hedge', 'wizard', 'birdbath', 'bellcollar'], ['kite'],
  ['windmill', 'bunnyears', 'tent', 'desert', 'headphones', 'bowtie'], ['tugrope'],
  ['perch', 'beanie', 'sunflowers', 'snorkel', 'fountain', 'firehelmet'], ['frisbee'],
  ['sombrero', 'train', 'swimring', 'minivolcano', 'unicorn', 'duckhat'], ['sprinkler'],
  // the longer ladder (owner, 26 December 2026: "he will run out of things to unlock"); boxes from 61 on cost a little
  // more (boxPrice). The jungle (the fifth place) after the first toy and hat, for the new species' babies
  ['rocket', 'mask', 'jungle', 'slide', 'balloon', 'crystals'], ['hulahoop'],
  ['umbrellahat', 'cactus', 'clownnose', 'hotairballoon', 'backpack', 'conch'], ['bowling'],
  ['toadstool', 'carousel', 'moustache', 'lighthouse', 'fairylights', 'hardhat'], ['ballpit'],
  // the third wave (December 2026): the volcano island (the sixth place) soon, in a short step of its own; no toy (the
  // ball pit is the last: the next toy may come by rung 95)
  ['digger', 'skigoggles', 'island'], ['tutu', 'treasure', 'knight', 'snowglobe'],
];

/**
 * Every gift of the ladder, the steps one after the other: the written order (a park with no dinosaur yet, and every
 * check that asks the ladder alone, get this one). A flat list of ids: prices, `hasAll`, "*" in a scenario and the
 * checks count it and look things up in it; the steps are only for the order.
 */
export const UNLOCK_ORDER = STEPS.flat();

/**
 * Toys that trade rungs (owner, 1 January 2027, #236: "let similar toys swap"): each park fills a group's rungs with the
 * group's toys in its own order; the rungs stay (spread out, never two side by side). Alike in what they need (the
 * designer's pools): the trampoline and the sandpit need nobody; the drum and the seesaw work alone too (he is the
 * other rider); the big ball and the stick are fetch and pass; the kite and the tug rope are for a bigger, grown-up
 * family (each has a solo game); the longer ladder's four all need nobody. The frisbee stays alone, after the stick.
 */
export const TOY_SWAPS = [['trampoline', 'sandpit'], ['drum', 'seesaw'], ['bigball', 'stick'], ['kite', 'tugrope'], ['sprinkler', 'hulahoop', 'bowling', 'ballpit']];
/** The written first hat (rung 2, it brings dress-up): a park's own first hat is any hat of the ladder (owner, #236: "that
 *  can be any hat"); this one then takes that hat's place in its step. */
export const FIRST_HAT = 'cowboy';

/** The places after the valley (save.js AREA_IDS without its first; a nest can open one off the ladder). Here, not
 *  imported: ladder.js imports nothing that reads the page (save.js pulls in the test slot, read once as it loads: a
 *  node test that imports this first then lost its ?slot=). save-compat checks it against AREA_IDS. */
export const PLACES = ['beach', 'snow', 'desert', 'jungle', 'island'];

/** What kind of gift (the steps let a hat and a thing for the park take turns): 'toy', 'outfit' or 'park' (a decoration or a place). */
export const giftKind = (id) => (TOY_IDS.includes(id) ? 'toy' : OUTFITS[id] ? 'outfit' : 'park');

/** The seed of a park's order: its first dinosaur's (the lowest id; the first in the list if two share one), or null. */
export function parkSeed(dinos) {
  let best = null;
  for (const d of Array.isArray(dinos) ? dinos : []) if (d && Number.isFinite(d.id) && Number.isFinite(d.seed) && (!best || d.id < best.id)) best = d;
  return best ? best.seed >>> 0 : null;
}

// a small seeded random (mulberry32) and a shuffle with it: the same seed and the same steps, the same order, on every
// device and after every reload (save-compat checks it in a fresh process)
const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffled = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const orders = new Map();
/**
 * A park's steps: the steps with its swaps (parkSteps; swapsOf: id → the id that takes its rung): each group of TOY_SWAPS in its own order, and the first hat with any
 * hat of the ladder (FIRST_HAT takes that hat's rung). Each from a random of the seed and the group's own ids (like a
 * step's), so an edit of the steps changes no swap but one that touches it. A group with an id the steps do not hold is
 * left as written (an edited ladder of the checks).
 */
export function parkSteps(seed, steps = STEPS) {
  if (seed == null || !Number.isFinite(seed)) return steps;
  const sub = swapsOf(seed >>> 0, steps);
  return steps.map((st) => st.map((u) => sub.get(u) ?? u));
}
function swapsOf(key, steps) {
  const all = new Set(steps.flat()), sub = new Map();
  for (const g of TOY_SWAPS) {
    if (!g.every((u) => all.has(u))) continue;
    const mixed = shuffled(g, rng((key ^ textHash('toys ' + g.join())) >>> 0));
    g.forEach((u, i) => sub.set(u, mixed[i]));
  }
  // (the hat whose own number for this park is highest: a hat added to or taken from the ladder changes no park's first
  // hat but the few it wins or was)
  let h = null, best = -1;
  for (const u of all) if (OUTFITS[u]?.slot === 'hat') { const v = rng((key ^ textHash('first hat ' + u)) >>> 0)(); if (v > best) { best = v; h = u; } }
  if (all.has(FIRST_HAT) && h && h !== FIRST_HAT) { sub.set(FIRST_HAT, h); sub.set(h, FIRST_HAT); }
  return sub;
}

/** A number from a text (FNV-1a): a step's own key, so a step keeps its order when another step is added or moved. */
const textHash = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return h >>> 0; };

/**
 * A park's whole gift order (a permutation of UNLOCK_ORDER), from its seed (parkSeed); no seed: the written order.
 * The steps come in their order. Inside a step of more than one gift, its hats and its park things (decorations and
 * places) are each shuffled with a random of the seed and the step's own gifts, then dealt taking turns, a hat, a park
 * thing, a hat …, so never three of a kind in a row. Which kind starts: the one the step has more of; with as many of
 * each, a coin of the same random. So a step's order is its own: nothing of the step before goes in (an edit of one
 * step leaves every other step's order as it was: the focused review of the steps). Nothing of the park but the seed
 * goes in, so the next gift never changes while a box waits, nor at a reload during its reveal (the review
 * of the idea: an order that counted what came changed a waiting box when a nest opened a place), and the save stores
 * nothing new.
 */
export function parkOrder(seed, steps = STEPS) {
  if (seed == null || !Number.isFinite(seed)) return steps === STEPS ? UNLOCK_ORDER : steps.flat();
  const key = seed >>> 0, mine = steps === STEPS; // (other steps: the checks' edited ladders, not kept)
  if (mine && orders.has(key)) return orders.get(key);
  const mixed = parkSteps(key, steps), out = [];
  for (const [k, written] of steps.entries()) {
    const step = mixed[k];
    if (step.length < 2) { out.push(...step); continue; }
    const r = rng((key ^ textHash(written.join())) >>> 0); // (the step as written: the swaps do not reshuffle it)
    const O = shuffled(step.filter((u) => giftKind(u) === 'outfit'), r), P = shuffled(step.filter((u) => giftKind(u) !== 'outfit'), r);
    let kind = O.length !== P.length ? (O.length > P.length ? 'outfit' : 'park') : r() < 0.5 ? 'outfit' : 'park';
    while (O.length || P.length) {
      const from = (kind === 'outfit' && O.length) || !P.length ? O : P;
      out.push(from.shift());
      kind = from === O ? 'park' : 'outfit';
    }
  }
  if (!mine) return out;
  if (orders.size > 32) orders.clear();
  orders.set(key, out);
  return out;
}

/**
 * The first ladder's 24 gifts, as they were before the reorder (#143). NEVER CHANGE: a save from before `allDone`
 * existed counts as "everything was unlocked" when it has these (Game.start: then its pile of stars pays one box,
 * not fifty in a row, #112).
 */
export const FIRST_LADDER = [
  'look', 'cowboy', 'flowerbed', 'trampoline', 'beach', 'shades', 'pinwheel', 'scarf', 'crown', 'stick', 'mushrooms', 'snow',
  'flower', 'medal', 'tophat', 'sandcastle', 'desert', 'stars', 'snowman', 'cap', 'flowers', 'rainbow', 'propeller', 'pirate',
];

/**
 * What the next gift box costs, in stars (owner, 26 December 2026: "at the end of the tree … increase the unlock windows
 * slowly … not a grind, but he gets the game now so he will be more efficient at the end"). The first boxes follow
 * STAR_STEPS (3, 5, 7 … 20), then 20 each up to box 60 (the end of the ladder before the longer one, so no park alive
 * then pays more than it did), then one star more every RAMP_EVERY boxes, up to RAMP_TOP (≈ 6 → 9 minutes of keen
 * play a box). `rewards` = boxes opened; `owned` = gifts of the ladder he has. The price goes by the smaller of the two:
 * an old park's `rewards` also counts the dance-party boxes of an early version, which would otherwise make it jump.
 * Both are counts, so putting a gift in the middle of the ladder changes no price. NEVER raise the price of a box
 * number a live park has already reached (save-compat pins it); a gentler ramp or a higher top for later boxes is fine.
 */
export const STAR_STEPS = [3, 5, 7, 9, 11, 13, 15, 16, 18, 20];
export const RAMP_FROM = 60, RAMP_EVERY = 4, RAMP_TOP = 30;
export const boxPrice = (rewards, owned = rewards) => {
  const n = Math.max(0, Math.min(rewards, owned));
  if (rewards < STAR_STEPS.length) return STAR_STEPS[Math.max(0, rewards)];
  return Math.min(RAMP_TOP, STAR_STEPS[STAR_STEPS.length - 1] + Math.floor(Math.max(0, n - RAMP_FROM) / RAMP_EVERY));
};

// THE GAMES (#191, owner 30 Dec 2026): a second track beside the gift ladder, not rungs in it. Each game still comes in
// an ordinary gift box, paid with stars like any box (the reveal shows its picture), but WHEN is set by the park and the
// play clock, not by a rung (notes/game-loop.md, "The games"):
// - the first game (memory, and with it the table's button) comes in the first gift box that opens once the park has
//   GAME_DINOS dinosaurs: between the second and the third dinosaur, also in a park that was already playing (its next box);
// - every next one is due once GAME_EVERY minutes of play (`save.playT`) have passed since the last game came
//   (`save.gameAt`, a playT; a save without it waits for nothing) AND at least GAME_GAP other gifts came after the last
//   game (`save.unlocked` is in the order things came), while any other gift is still missing; it rides the next box.
//   With nothing else left (`allDone` before the release), only the play clock: the meter waits full until a game is due.
// Pure (`nextGift`): Game._nextUnlock, tools/pace.mjs and the checks (tools/save-compat.mjs) all ask this one function.

/** The games in the order they arrive, in steps like the ladder's (owner, 30 Dec 2026: memory first, then who is it,
 *  hide and seek, tic-tac-toe, jigsaw, spot the difference, copy the song, connect four; 1 Jan 2027, #236: some swap). Gift ids: lower-case letters only (`save.fresh` carries
 *  them), never an outfit's, a toy's, a place's … (save-compat checks); appended to LINK_IDS. Taking one out later is
 *  fine: its id stays in `unlocked`, the table skips it, and it no longer counts as a game here. */
export const GAME_STEPS = [['memory'], ['whois', 'hideseek'], ['tictactoe'], ['jigsaw', 'spotdiff', 'song'], ['fourrow']];
/** The games in the written order (GAME_STEPS one after the other): what a park with no dinosaur gets, the checks' list. */
export const GAME_ORDER = GAME_STEPS.flat();
/**
 * A park's own order of the games (owner, 1 January 2027, #236: "let some swap as you suggested but indeed some require
 * roughly fixed order"): GAME_STEPS in their order, each shuffled by a random of the seed and its own games. Memory
 * stays first (it brings the table and teaches taking turns), tic-tac-toe before connect four (the same rule on a bigger
 * board), connect four last (the owner's choice); who is it and hide and seek swap, and the jigsaw, spot the difference
 * and copy the song come in any order. No seed: the written order.
 */
export function parkGames(seed) {
  if (seed == null || !Number.isFinite(seed)) return GAME_ORDER;
  const key = seed >>> 0;
  return GAME_STEPS.flatMap((st) => (st.length < 2 ? st : shuffled(st, rng((key ^ textHash('games ' + st.join())) >>> 0))));
}
/** A game gift → the table's own id for it (src/scenes/table.js, src/scenes/games/). */
export const GAME_GIFTS = { memory: 'memory', whois: 'whois', hideseek: 'hide', tictactoe: 'ttt', jigsaw: 'jigsaw', spotdiff: 'spotdiff', song: 'song', fourrow: 'connect4' };
/** The first game comes once the park has this many dinosaurs (hatched): between the second and the third (answer 1). */
export const GAME_DINOS = 2;
/** Minutes of play at least between two games (answer 1: "roughly every 15–30 m"). */
export const GAME_EVERY = 15;
/** Other gifts at least between two games while any other gift is still missing (answer 6). */
export const GAME_GAP = 2;
export const isGame = (id) => GAME_ORDER.includes(id);

/**
 * The gift ladder's own next gift (null: he has every one): the first of the park's order (`parkOrder(seed)`; no seed:
 * the written order) he has not got; but never a third toy in a row (#143): when his last two gifts were toys
 * (`unlocked` is in the order they came) the first missing outfit, decoration or place comes first; and never a toy
 * right after the other toy of its group (TOY_SWAPS, #236: a park from before the swaps). A new park never
 * needs that (every toy is a step of its own, never two side by side); a park from before the reorder catches up on the
 * toys it missed two at a time. A park halfway through a step (an old one, or the step had a gift added) gets the rest
 * of that step first, in its own order.
 */
export function nextLadder(unlocked, seed = null) {
  const U = Array.isArray(unlocked) ? unlocked.filter((u) => !isPrize(u)) : [], missing = parkOrder(seed).filter((u) => !U.includes(u));  // (a game's prize is no gift: the toy rule looks past it, src/prizes.js)
  if (!missing.length) return null;
  const toy = (u) => TOY_IDS.includes(u);
  if (toy(missing[0]) && U.length >= 2 && toy(U[U.length - 1]) && toy(U[U.length - 2])) return missing.find((u) => !toy(u)) ?? missing[0];
  // (nor a toy straight after the other toy of its group: a park from before the swaps has the toy of a rung its own
  // order gives the other; that one is then its first missing gift, and came at once, two toys back to back: the review
  // of #236. One thing of the ladder comes between. Its last ladder gift and the one between are never a place, and
  // nothing off the ladder counts: so what a waiting box holds changes only when he gets that very gift, not when a nest
  // opens a place or a game, a prize, a favourite or a holiday thing arrives: the focused review of the fix)
  const mine = U.filter((u) => UNLOCK_ORDER.includes(u) && !PLACES.includes(u)), last = mine[mine.length - 1];
  if (toy(missing[0]) && toy(last) && TOY_SWAPS.some((g) => g.includes(last) && g.includes(missing[0]))) return missing.find((u) => !toy(u) && !PLACES.includes(u)) ?? missing.find((u) => !toy(u)) ?? missing[0];
  return missing[0];
}
/** The next game he has not got (the park's order, `parkGames(seed)`), or null. */
export const nextGame = (unlocked, seed = null) => parkGames(seed).find((g) => !(unlocked ?? []).includes(g)) ?? null;

/**
 * Is a game due now? (The park: `dinos` hatched, `playT` seconds of play, `gameAt` the playT the last game came at, or
 * null.) The first: once the park has GAME_DINOS. Every next one: GAME_EVERY minutes of play after the last, and GAME_GAP
 * other gifts after it while the ladder still has some (`giftsLeft`).
 */
export function gameDue(unlocked, { dinos = 0, playT = 0, gameAt = null } = {}, giftsLeft = true) {
  const U = Array.isArray(unlocked) ? unlocked.filter((u) => !isPrize(u)) : []; // (a game's prize is no gift between two games: src/prizes.js)
  let last = -1;
  for (let i = U.length - 1; i >= 0; i--) if (isGame(U[i])) { last = i; break; }
  if (last < 0) return dinos >= GAME_DINOS;
  if (typeof gameAt === 'number' && Number.isFinite(gameAt) && !((playT ?? 0) - gameAt >= GAME_EVERY * 60)) return false; // (written so that a NaN play clock waits)
  return !giftsLeft || U.length - 1 - last >= GAME_GAP;
}

/**
 * What the next gift box holds: a game when one is due (gameDue), else the ladder's next gift; null when there is nothing
 * to give now (the meter then waits full: Game._checkMeter). `park`: { dinos, playT, gameAt, seed } (seed: parkSeed of
 * its dinosaurs, its own order; none: no game, the written ladder alone, as the tests that ask the ladder by itself call it).
 */
export function nextGift(unlocked, park = {}) {
  const U = Array.isArray(unlocked) ? unlocked : [], gift = nextLadder(U, park?.seed ?? null), game = nextGame(U, park?.seed ?? null);
  if (game && gameDue(U, park, !!gift)) return game;
  return gift;
}

/** The gifts of his that count for the price of a box (boxPrice's `owned`): the ladder's and the games' (a game's box is a
 *  box like any: the price goes by the count, never down because a game came, #191). */
export const giftCount = (unlocked) => (unlocked ?? []).filter((u) => UNLOCK_ORDER.includes(u) || isGame(u)).length;

/** Has he got everything there is, the gift ladder and every game? (`save.allDone`: Game.start, Game._checkMeter, #112.) */
export const hasAll = (unlocked) => [...UNLOCK_ORDER, ...GAME_ORDER].every((u) => (unlocked ?? []).includes(u));

/** A scenario's unlock list: "*" stands for the whole ladder and every game (dev/scenarios.json), the rest as written. */
export const expandLadder = (list) => (Array.isArray(list) && list.includes('*') ? [...new Set([...UNLOCK_ORDER, ...GAME_ORDER, ...list.filter((u) => u !== '*')])] : list);
