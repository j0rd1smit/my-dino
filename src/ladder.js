// The gift ladder: what the gift boxes hand out, in order. THE place to make the game last longer.
//
// WHY THIS ORDER (owner, 19 December 2026, #143): "ordered by when it is nice to unlock it for the gameplay, not by
// when somebody thought of it". This replaced an earlier "toys come last" (the big ball, the sandpit and the seesaw
// were the last three gifts). So:
// - toys change play the most: they come early and spread out, one about every 7 rungs (4, 8, 13, 20, 27, 34, 41,
//   48, 55; three inside the first hour of keen play), never two side by side. The strongest for a toddler first:
//   the sandpit and the drum need nobody (every tap answers), the seesaw works alone (he is the other rider); the toys
//   that want a pair of one size (tug rope) or are the ball again (stick, frisbee) come later;
// - places come when they are nice to have (#144): the beach (5) well before the fifth dinosaur, the snow (18) once
//   the family fills two places, the desert (45) late and scenic, after every species. A nest that fits nowhere opens
//   the next place by itself (Game._eggArea), so a place on the ladder is a nicety, never a requirement;
// - outfits and decorations fill the rungs in between (in the order they were added).
// `npm run check` (tools/save-compat.mjs) checks the shape: rung 1 the binoculars, 2 a hat, 3 a decoration (each opens
// a button), places in AREA_IDS order, at most 12 rungs between two toys and never three toys in a row.
//
// Changing it needs no save migration (notes/game-loop.md, "Making it last longer"):
// - a gift may go anywhere, also into the middle: a park keeps what it has and gets the first id it has not got
//   (Game._nextUnlock; a park that had everything, `allDone`, simply gets gift boxes again). Star prices go by the
//   number of boxes opened, not by the rung, so a reorder changes no price;
// - append every new id at the END of LINK_IDS in engine/save.js (that list is the link's number table: never reorder
//   it; `npm run check` says so if you forget);
// - every later gift costs the last of STAR_STEPS (game.js), so each one adds a steady few minutes.
// The test scenario "everything" (dev/scenarios.json) unlocks the whole ladder with "*": nothing to update there.

/**
 * Gift boxes hand these out in this order (outfits, places, decorations and toys, mixed).
 * The first three open a button each: `look` is the child's own binoculars (and with them the
 * dinosaurs' pair in the dress-up box, #48: two gifts that looked alike confused a child), the first hat
 * brings dress-up, the first decoration brings the place tray (notes/game-loop.md).
 * The species' favourite things (the pond among them) are not in here: those are earned by
 * a dinosaur growing up (dino/favourites.js).
 */
export const UNLOCK_ORDER = [
  'look', 'cowboy', 'flowerbed', 'trampoline', 'beach', 'shades', 'pinwheel', 'sandpit', 'scarf', 'crown',
  'mushrooms', 'flower', 'drum', 'medal', 'tophat', 'sandcastle', 'stars', 'snow', 'snowman', 'seesaw',
  'cap', 'flowers', 'rainbow', 'propeller', 'pirate', 'cape', 'bigball', 'lanterns', 'chef', 'fossil',
  'hearts', 'swing', 'viking', 'stick', 'waterfall', 'wings', 'hedge', 'wizard', 'birdbath', 'bellcollar',
  'kite', 'windmill', 'bunnyears', 'tent', 'desert', 'headphones', 'bowtie', 'tugrope', 'perch', 'beanie',
  'sunflowers', 'snorkel', 'fountain', 'firehelmet', 'frisbee', 'sombrero', 'train', 'swimring', 'minivolcano', 'unicorn',
];

/**
 * The first ladder's 24 gifts, as they were before the reorder (#143). NEVER CHANGE: a save from before `allDone`
 * existed counts as "everything was unlocked" when it has these (Game.start: then its pile of stars pays one box,
 * not fifty in a row, #112).
 */
export const FIRST_LADDER = [
  'look', 'cowboy', 'flowerbed', 'trampoline', 'beach', 'shades', 'pinwheel', 'scarf', 'crown', 'stick', 'mushrooms', 'snow',
  'flower', 'medal', 'tophat', 'sandcastle', 'desert', 'stars', 'snowman', 'cap', 'flowers', 'rainbow', 'propeller', 'pirate',
];

/** A scenario's unlock list: "*" stands for the whole ladder (dev/scenarios.json), the rest as written. */
export const expandLadder = (list) => (Array.isArray(list) && list.includes('*') ? [...new Set([...UNLOCK_ORDER, ...list.filter((u) => u !== '*')])] : list);
