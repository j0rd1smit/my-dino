// "Who is it?" (games/whois.js): what a game deals and how his level moves. Pure (no page, no game): the rounds, the
// look-alike tables and the per-round signals live here so a sim can play them (tools/whois-sim.mjs, in npm run check)
// and wave 2 can move the level onto the shared skill rule (src/dino/skill.js) by swapping moveLevel() alone.
// Design: notes/games/pt2/who-is-it.md (§2 the ladder, §3 the safeguard, §5 the signals); what was built: notes/games/whois.md.
import { SPECIES_IDS } from '../../dino/species.js';

/** Who looks like whom (the families), and the part that tells them apart (where the telling detail is). */
export const FAMILY = {
  brachiosaurus: 'necks', diplodocus: 'necks',
  triceratops: 'horns', styracosaurus: 'horns',
  stegosaurus: 'armour', ankylosaurus: 'armour',
  trex: 'meat', allosaurus: 'meat', spinosaurus: 'meat',
  parasaurolophus: 'crests', corythosaurus: 'crests', iguanodon: 'crests',
  velociraptor: 'small', dilophosaurus: 'small', therizinosaurus: 'small',
  pachycephalosaurus: 'dome',
};
export const KEY = {
  triceratops: 'head', styracosaurus: 'head', parasaurolophus: 'head', corythosaurus: 'head', pachycephalosaurus: 'head',
  allosaurus: 'head', dilophosaurus: 'head', trex: 'head', brachiosaurus: 'neck', diplodocus: 'neck',
  stegosaurus: 'back', spinosaurus: 'back', ankylosaurus: 'tail', therizinosaurus: 'arms', iguanodon: 'arms', velociraptor: 'head', // (the sickle claw was the design's pick: 15 bone samples in the dig, a few pixels in a shadow; the head and its crest read)
};
/** Pairs whose telling detail is SMALL (brow horns, two thin crests, helmet or dome in a shadow): only at the top level. */
const CLOSE = [['trex', 'allosaurus'], ['velociraptor', 'dilophosaurus'], ['corythosaurus', 'pachycephalosaurus'], ['allosaurus', 'dilophosaurus'], ['iguanodon', 'pachycephalosaurus']];
export const close = (a, b) => a !== b && CLOSE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
/** Near: the same family (the telling detail is big: the tube or the helmet, the sail or the big head). */
export const near = (a, b) => a !== b && FAMILY[a] === FAMILY[b] && !close(a, b);
export const far = (a, b) => a !== b && FAMILY[a] !== FAMILY[b] && !close(a, b);

/** What the friend acts out for each family (a hint that narrows the choice: strong at level 0, weak at level 4). */
export const CHARADE = { meat: 'roar', horns: 'huff', necks: 'stretch', armour: 'swish', crests: 'honk', dome: 'bonk', small: 'hops' };
export const charadeOf = (sp) => (sp === 'therizinosaurus' ? 'wave' : CHARADE[FAMILY[sp]] ?? 'hops');

/**
 * The ladder: each step makes exactly one thing harder (who-is-it.md §2.2).
 *   n       choices        near / close: look-alikes among them      rounds: quick rounds + the dig (always last)
 *   kinds   the quick clues this level may deal (never the same twice in a row; the newest first)
 *   cover   how much a bush covers (0.25 never the key part; 0.5 some of it, never all)
 *   dig     the dig round (its choices are dealt one level easier): tilt (degrees, ±), missing (share of the bones),
 *           upside (on its back) / boulder (over a part that does not tell), keepKey (of the key part's bones may go)
 */
export const LEVELS = [
  { n: 3, near: 0, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: { tilt: 8 } },
  { n: 3, near: 1, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: { tilt: 15 } },
  { n: 3, near: 1, close: 0, rounds: 3, kinds: ['bush', 'shadow'], cover: 0.25, dig: { tilt: 12, missing: 0.15 } },
  { n: 3, near: 1, close: 0, rounds: 3, kinds: ['baby', 'peek', 'mirror', 'bush'], cover: 0.25, dig: { tilt: 35 } },
  { n: 3, near: 2, close: 0, rounds: 3, kinds: ['close', 'peekTail', 'bush', 'baby'], cover: 0.5, dig: { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 } },
  { n: 4, near: 2, close: 0, rounds: 4, kinds: ['close', 'peekTail', 'bush', 'baby', 'mirror'], cover: 0.5, dig: { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 } },
  { n: 4, near: 1, close: 1, rounds: 4, kinds: ['close', 'peekTail', 'bush', 'baby', 'mirror'], cover: 0.5, dig: { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 } },
];
export const MAX_LEVEL = LEVELS.length - 1;
/** Clue kinds that hide a lot: never in the same round as a close pair (too hard: the detail child must still see it). */
const HEAVY = ['bush', 'peekTail', 'close'];

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lvl = (level) => LEVELS[Math.max(0, Math.min(MAX_LEVEL, level | 0))];

/** The other choices for target sp at a level (species ids): look-alikes as the level says, the rest far apart. */
export function pickOthers(sp, level, rnd) {
  const L = lvl(level), others = shuffle(SPECIES_IDS.filter((s) => s !== sp), rnd), pick = [];
  const fits = (s) => !pick.includes(s);
  if (L.close) for (const s of others) if (pick.length < L.close && close(s, sp)) pick.push(s);
  for (const s of others) if (pick.length < L.close + L.near && near(s, sp) && fits(s)) pick.push(s);
  // (a family of two, or the dome: no second look-alike; the rest is far, and far from each other at level 0)
  for (const s of others) if (pick.length < L.n - 1 && fits(s) && far(s, sp) && pick.every((p) => far(p, s))) pick.push(s);
  for (const s of others) if (pick.length < L.n - 1 && fits(s) && far(s, sp)) pick.push(s); // (never short)
  return pick;
}

/**
 * A game's rounds: [{ kind, target: pic, choices: [pic …] (the target among them), ob: {…} }]. own: his kinds as pictures
 * [[sp, seed, stage, outfit] …] (the one at the table first). The mystery is one of his own in about half the rounds.
 * The dig is the last round. Pictures: his own wear what he gave them; the other kinds are [sp, 1, 2, null].
 * prev: the last game's targets (not again first).
 */
export function deal(level, own, rnd, prev = []) {
  const L = lvl(level), mine = new Map(own.map((p) => [p[0], p]));
  const pic = (sp) => mine.get(sp) ?? [sp, 1, 2, null];
  const ownSp = shuffle([...mine.keys()], rnd), rest = shuffle(SPECIES_IDS.filter((s) => !mine.has(s)), rnd);
  const targets = [];
  for (let i = 0; i < L.rounds; i++) {
    const wantOwn = ownSp.length && (i === 0 ? rnd() < 0.6 : rnd() < 0.5);
    const from = (wantOwn ? ownSp : rest).filter((s) => !targets.includes(s) && !(i === 0 && prev.includes(s)));
    const alt = [...ownSp, ...rest].filter((s) => !targets.includes(s));
    targets.push((from.length ? from : alt)[0]);
  }
  let last = null;
  return targets.map((sp, i) => {
    const dig = i === L.rounds - 1;
    const choiceLv = dig ? Math.max(0, (level | 0) - 1) : level; // (a skeleton is harder than a shadow: one level easier)
    const others = pickOthers(sp, choiceLv, rnd);
    const hasClose = others.some((s) => close(s, sp));
    const choices = shuffle([sp, ...others], rnd).map(pic);
    if (dig) {
      const D = lvl(level).dig, ob = { tilt: (rnd() < 0.5 ? -1 : 1) * D.tilt * (0.6 + 0.4 * rnd()), missing: D.missing ?? 0, keepKey: D.keepKey ?? 0 };
      if (D.odd) { if (rnd() < 0.5) ob.upside = true; else ob.boulder = true; ob.tilt *= 0.5; }
      return { kind: 'dig', target: pic(sp), choices, ob, key: KEY[sp] };
    }
    // the quick clue: from what the level allows, never the same kind twice in a row, the level's newest kind first
    let kinds = L.kinds.filter((k) => k !== last && !(hasClose && HEAVY.includes(k)));
    if (!kinds.length) kinds = ['shadow'];
    const kind = i === 0 ? kinds[0] : kinds[Math.floor(rnd() * kinds.length)];
    last = kind;
    const ob = {};
    if (kind === 'bush') { ob.cover = L.cover || 0.25; ob.flip = level >= 4 && rnd() < 0.4; }
    if (kind === 'mirror') ob.flip = true;
    const tgt = kind === 'baby' ? [sp, pic(sp)[1], 0, null] : pic(sp);
    return { kind, target: tgt, choices, ob, key: KEY[sp] };
  });
}

// ------------------------------------------------------------------ the signals and his level (who-is-it.md §5)
export const RUSH = 0.7; // s: a wrong pick this soon after the choices came is rushing (not scored)
export const SLOW = 10; // s: a right pick this late counts at most half towards a level up

/**
 * One round's signals → its score (or null: not scored). r: { kind, first (right on the first try), wrong (wrong picks),
 * fast (the first pick within RUSH s of the choices), rushed (that first fast pick was wrong), asked (he tapped the friend
 * for help), charade (it acted out on its own), nudged (the table's 20 s nudge), t (s from the choices to the right pick) }.
 */
export function scoreRound(r) {
  if (r.rushed) return null; // (rushing, not a lack of skill: not scored; the next look is longer instead)
  let s = r.wrong === 0 ? 1 : r.wrong === 1 ? 0.25 : 0;
  if (r.charade || r.nudged) s = Math.min(s, 0); // (it was shown)
  if (r.asked) s = Math.min(s, 0.25);
  if (r.t > SLOW) s = Math.min(s, 0.5);
  if (r.kind === 'dig') s = Math.min(s, 0.75); // (its choices were dealt one level easier: it can hold him, not lift him)
  return s;
}

/**
 * Move his level after a game (rec: { level, recent: [scores], quitClean, calm }; rounds: the played rounds' signals). Up one
 * after a clean game (at least 3 scored rounds, each right first time), or when the scored rounds at this level (the last
 * 6) average ≥ 0.75 with at least 5 of them (most right over two games); down one when the last 4 average ≤ 0.45. A new
 * level starts a fresh `recent`. A game with a rushed round never moves him up, and fast right picks are not scored in it
 * nor within 6 rounds after a rushed one (a random tapper is right one time in three, fast: those are guesses; a
 * confident child who never rushes a wrong one keeps his fast right picks). rec.calm counts the rounds since. Left in the middle: with ≥ 2 wrong picks one down (too hard); with none, twice
 * in a row, one up (bored); otherwise nothing. Returns the change (-1, 0, +1).
 */
export function moveLevel(rec, rounds, { left = false } = {}) {
  const wrong = rounds.reduce((n, r) => n + (r.wrong ?? 0), 0), rushedGame = rounds.some((r) => r.rushed);
  const set = (d) => { const to = Math.max(0, Math.min(MAX_LEVEL, rec.level + d)); if (to === rec.level) return 0; rec.level = to; rec.recent = []; return d; };
  if (left) {
    if (wrong >= 2) { rec.quitClean = 0; return set(-1); }
    if (wrong === 0 && rounds.length) { rec.quitClean = (rec.quitClean | 0) + 1; if (rec.quitClean >= 2) { rec.quitClean = 0; return set(1); } }
    return 0;
  }
  rec.quitClean = 0;
  const game = [];
  for (const r of rounds) {
    rec.calm = r.rushed ? 0 : Math.min(99, (rec.calm ?? 6) + 1); // (rounds since he last rushed a wrong one)
    if (!r.done || (r.fast && (rushedGame || rec.calm < 6))) continue;
    const s = scoreRound(r); if (s != null) { rec.recent.push(s); game.push(s); }
  }
  rec.recent = rec.recent.slice(-6);
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const n = rec.recent.length, a = n ? avg(rec.recent) : 0, clean = game.length >= 3 && game.every((x) => x >= 0.75);
  if (!rushedGame && (clean || (n >= 5 && a >= 0.75))) return set(1); // (a clean game; or most right over two games)
  const last4 = rec.recent.slice(-4);
  if (last4.length >= 3 && avg(last4) <= 0.45) return set(-1);
  return 0;
}
